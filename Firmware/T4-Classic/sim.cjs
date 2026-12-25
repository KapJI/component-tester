/*
 * SPDX-License-Identifier: EUPL-1.2
 * Copyright (c) 2026 Ruslan Sayfutdinov
 */

const fs=require('fs'),a=require('avr8js'),assert=require('node:assert/strict'),crypto=require('node:crypto');
const flash=fs.readFileSync("flash.bin"),ee=fs.readFileSync("eeprom.bin");
assert(flash.length<=32768&&ee.length<=1024);
const prog=new Uint16Array(16384).fill(0xffff);new Uint8Array(prog.buffer).set(flash);
const cpu=new a.CPU(prog,2048),mem=new a.EEPROMMemoryBackend(1024);
mem.memory.set(ee);new a.AVREEPROM(cpu,mem);
for(const t of [a.timer0Config,a.timer1Config,a.timer2Config]) new a.AVRTimer(cpu,t);
const ports=['B','C','D'].map(p=>new a.AVRIOPort(cpu,a['port'+p+'Config']));
const adc=new a.AVRADC(cpu,a.adcConfig);adc.channelValues[4]=2.495;adc.channelValues[5]=2.16;
const p=ports[2];p.setPin(7,false);
let bits=0,byte=0,row=0,col=0,cmd=[],display=new Uint8Array(132*8);
p.addListener((v,old)=>{
 if((v&0x25)==5&&!(old&4)){
    byte=(byte<<1)|((v>>3)&1); if(++bits<8)return;bits=0;
    if(v&2){display[row*132+col]=byte;col=(col+1)%132}
    else{cmd.push(byte);
      if((byte&0xf8)==0xb0)row=byte&7;
      if((byte&0xf0)==0x10)col=(col&15)|((byte&15)<<4);
      if((byte&0xf0)==0)col=(col&240)|byte;
    }
    byte=0;
 }
});
const sym=Object.fromEntries([...fs.readFileSync('symbols','utf8').matchAll(/^(\w+) \w (\w+)$/gm)].map(([,ad,name])=>[name,parseInt(ad,16)&65535]));
const RET=parseInt(fs.readFileSync("dis","utf8").match(/^ +([a-f0-9]+):\s+08 95\s+ret/m)[1],16);
const d=cpu.data, fixtures=process.argv[2]||"r",mode=process.argv[3]||"card";
const u16=n=>[n&255,n>>8],u32=n=>[...u16(n),...u16(n>>16)];
const write=(name,...v)=>d.set(v,sym[name]);
const NPN=fixtures==="npn",rev=fixtures==="reverse",double=fixtures==="dual";
function sample(){
 switch(fixtures){
 case 'r':case 'r23':case 'r13':case 'l':
 write('Check',10,0,0,0,1,0);write('Resistors',fixtures=='r23'?1:0,fixtures=='r23'||fixtures=='r13'?2:1,0,...u32(fixtures=="l"?34:3833));break;
 case 'cap':case 'leak':
 write('Check',11,0,0,0,0,0);write('Caps',2,0,-9,...u32(470),...u32(470),...u16(fixtures==='leak'?11:0),-9);break;
 case 'dual':case 'diode':case 'reverse':case 'schottky':
 write('Check',20,0,0,0,0,double?2:1);write('Diodes',rev?0:1,rev?2:0,...u16(double?3390:fixtures==="schottky"?302:668),...u16(fixtures==="schottky"?140:435),0,1,...u16(788),...u16(517));
 write('Caps',0,1,-12,...u32(7)); break;
 case 'npn':case 'pnp':
 write('Check',30,NPN?1:2,0,0,0,2,0,0,0,NPN?0:1);
 write('Semi',1,0,2,0,0,0,1,0,0,0,0,0,0,...u32(NPN?214:132),...u32(NPN?0:24),-9,...u32(19),-12);
 write('Diodes',NPN?1:2,NPN?2:1,...u16(714),...u16(561),NPN?1:0,NPN?0:1,...u16(695),...u16(566));break;
 case "none":write('Check',0,0,0,0,0,0);break;
 default:throw Error("Unknown fixture " + fixtures);
 }
}
// SHA-256 of the 128 x 64 pixels. Look at the PGM file before changing one.
const SCREENS={
 r:"0f4a7a832c96f26226b6f31ed4cbb850bf5368c7442fab2fe32e686e0d6abdf7",
 r13:"37302bf4f25a24f133df5dd74ce12d6b351d86471bf172c63b6e84de1f70dfd0",
 r23:"16cfacc7d73c6b682a4ebdc45bc43fe65696d6757bdc86f01eabbef6ccf81249",
 cap:"773933657252b5354cee0cf4525aa51572806a45a959e1caa84ab35e85030e3d",
 leak:"eaac9d6db4ffef871177ad147a449b3e4343751d33f020fc9d9b45045ede90c5",
 diode:"2020aaee976e7d347badb24ee4c7dbb2aaf61a5333b40030ba42c12edc7475dc",
 schottky:"6d1093e25b464e527807bd4131d052fb3124df0f6ee7558d6084d10f284b8846",
 reverse:"9384b80ae218025306eb839273026a26f302a333c8528d657cb3aca635cf3bb1",
 npn:"1f58b0c810708304ac0ee6c3f01a44c7f2b5f4795c6b1ef8dd1cc34305420a65",
 pnp:"c736e1a4632bee1f7ccdefc131b55a3aac4645f596dce0102c7e7dea96f39020",
 dual:"5b5e811292e89998f91ab14b4ea6c2d67a25660c5ac7b6f763649c6290cfdad6",
 l:"270ff34b339030e616744224483497aaf4663883e637e5786ef083ba336d79d4",
 none:"c32395ae58f206317fec9a72985f8dd08ee89b6f37fada34725c6857d14a06e7",
};
let released=false,start=0,off=0,runs=0;
function screenshot(name){
 let pic=Buffer.alloc(128*64);
 for(let y=0;y<64;y++)for(let x=0;x<128;x++)pic[y*128+x]=display[(y>>3)*132+x]&(1<<(y%8))?0:255;
 const hash=crypto.createHash('sha256').update(pic).digest('hex');
 fs.writeFileSync(name+'.pgm',Buffer.concat([Buffer.from('P5\n128 64\n255\n'),pic]));
 return hash;
}
let hooks=new Map();
function entry(name,fn){assert(sym[name],name);hooks.set(sym[name]/2,fn)}
function skip(value){cpu.pc=RET/2;if(value!==undefined){d[24]=value&255;d[25]=value>>8}}
for (let f of ['CheckProbes','CheckAlternatives','MeasureCap','DischargeProbes'])entry(f,()=>skip());
entry('SemiPinDesignators',()=>{sample();runs++});
entry('MeasureInductor',()=>{write("Inductor",-6,...u32(330));skip(fixtures=='l'?1:0)});
entry('GetLeakageCurrent',()=>{d.set([...u32(fixtures=="schottky"?1030:0),-9],sym.Semi+17);skip()});
entry('MeasureESR',()=>skip(37));
entry('TestKey',()=>{
 if(!runs)return;
 if(!start){start=cpu.cycles;const hash=screenshot(fixtures);
 assert.equal(d[sym.cardShown],1);
 assert.equal(d[sym.Cfg]&1,mode==="continuous"?0:1);
 assert.ok(display[0]===255&&display[127]===255);
 const ink=(x,y)=>!!(display[(y>>3)*132+x]&(1<<(y&7)));
 if(["r","r13","r23","cap","diode","reverse","l"].includes(fixtures)){
   const left=fixtures==="r23"?1:0,right=["r13","r23","cap","reverse"].includes(fixtures)?2:1;
   for(let i=0;i<3;i++)assert.equal(ink(9+i*55,47),i===left||i===right);
   if(left===0&&right===2)for(let i=57;i<=70;i++)assert(!ink(i,47));
   if(fixtures==="diode"||fixtures==="reverse"){
      const c=right===2?64:36;
      assert(ink(c+5,34)&&ink(c-5,34));
      assert.equal(ink(c-4,36),fixtures==="reverse");
      assert.equal(ink(c+4,36),fixtures==="diode");
   }
 }
 let rows=Array.from({length:8},(_,i)=>Buffer.from(d.slice(sym.lines+i*17,sym.lines+i*17+16)).toString('latin1').split('\0')[0]);
 console.log(fixtures,rows.filter(Boolean),d[sym.cardShown],start/8e6);
 assert(Object.hasOwn(SCREENS,fixtures),"No expected hash for "+fixtures+", its screen has "+hash);
 assert.equal(hash,SCREENS[fixtures],fixtures+".pgm has changed");}
});
let ticks=0,wakes=0,pressed=false,done=false;
entry('MilliSleep',()=>{if(!start && d[24]+256*d[25]===1500)screenshot("boot");if(start && d[24]===5&&d[25]===0)ticks++});
entry('__vector_7',()=>{if(start && (d[0x53]&14)===6)wakes++});
entry("PowerOff",()=>off=cpu.cycles);
const release=mode=="continuous"?5600000:800000;
const end=mode=="timeout"?560000000:80000000;
while(cpu.cycles<end){
 if(!released&&cpu.cycles>release){p.setPin(7,true);released=true}
 if(start&&mode==="tap"&&!pressed&&cpu.cycles>start+8000000){p.setPin(7,false);pressed=true}
 if(pressed&&!done&&cpu.cycles>start+8800000){p.setPin(7,true);done=true}
 hooks.get(cpu.pc)?.();
 if(start&&mode=='card'||runs>1||off)break;
 a.avrInstruction(cpu);cpu.tick();
}
assert(start>0);assert.deepEqual(cmd.slice(0,13),[64,160,192,162,47,248,0,39,129,11,172,0,175]);
if(mode=='timeout'){const seconds=(off-start+16384*wakes)/8e6;
console.log({runs,ticks,wakes,seconds});
assert(off&&runs===1&&ticks===12000&&Math.abs(seconds-60)<2);
while((d[0x2b]&64)&&cpu.cycles<off+24000000){a.avrInstruction(cpu);cpu.tick()}
assert.equal(d[0x2b]&64,0);}
if(mode=='continuous'){console.log({runs});assert(runs>1)}

if(mode==="tap"){assert(pressed&&done&&runs===2);console.log("Manual re-test OK")}
