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
if(mode==="erased")mem.memory.fill(255);
// check only the probing screens: "battery-none", "battery-voltage" or "battery-external"
const probing=mode.startsWith("battery-")?mode.slice(7):"";
if(probing==="-external")adc.channelValues[5]=0;
if(fixtures==="glyph")mem.memory[sym.Prefix_table+2]=0x80; // damaged "n", there is no bitmap for 0x80
const LOSS="U_loss_str" in sym; // built with SW_C_VLOSS
// Captured text of each fixture. Digits, units and symbols are font codes.
const [P1,P2,P3,OHM,MICRO]=["\b","\t","\n","\x04","\x05"];
const RES="-\x06\x07-",CAP="-\x03-",AK="-\x01-",KA="-\x02-";
const CAPS=[P3+CAP+P1,"470nF","ESR 0.37"+OHM];
const EXPECTED={
 r:[P2+RES+P1,"3833"+OHM],r13:[P3+RES+P1,"3833"+OHM],r23:[P3+RES+P2,"3833"+OHM],
 l:[P2+RES+P1,"34"+OHM+" 330"+MICRO+"H"],
 cap:CAPS,leak:[...CAPS,"I_l 11nA"],
 glyph:[P3+CAP+P1,"470\x80F","ESR 0.37"+OHM],
 loss:[...CAPS,"I_l 11nA",...LOSS?["V_l 1.2%"]:[]],
 discharge:[...CAPS.slice(0,2),"I_l 11nA",...LOSS?["V_l 1.2%"]:[]],
 battery:[],residual:[],none:[],
 diode:[P2+AK+P1,"Vf 668mV ","C 7pF"],reverse:[P1+AK+P3,"Vf 668mV ","C 7pF"],
 schottky:[P2+AK+P1,"Vf 302mV (140)","I_R 1030nA","C 7pF"],
 dual:[P1+KA+P2+KA+P1,"Vf 3390mV ","788mV"],
 npn:["BJT NPN",P1+P2+P3+"=CBE","hFE 214 e","Vbe 663mV","Cbe 19pF"],
 pnp:["BJT PNP",P1+P2+P3+"=CBE","hFE 132 e","Vbe 663mV","Iceo 24nA","Cbe 19pF"],
};
// Lines of the RCL monitor, which is started from the menu in "monitor" mode.
const MONITOR={r:["3833"+OHM],l:["34"+OHM+" 330"+MICRO+"H"],cap:["470nF 0.37"+OHM],none:["-"],
 battery:["Battery?",P3+": 765mV"]};
const u16=n=>[n&255,n>>8],u32=n=>[...u16(n),...u16(n>>16)];
const write=(name,...v)=>d.set(v,sym[name]);
const NPN=fixtures==="npn",rev=fixtures==="reverse",double=fixtures==="dual";
function sample(){
 switch(fixtures){
 case 'r':case 'r23':case 'r13':case 'l':
 write('Check',10,0,0,0,1,0);write('Resistors',fixtures=='r23'?1:0,fixtures=='r23'||fixtures=='r13'?2:1,0,...u32(fixtures=="l"?34:3833));break;
 case 'cap':case 'glyph':case 'leak':case 'loss':case 'discharge':
 write('Check',11,0,0,0,0,0);write('Caps',2,0,-9,...u32(470),...u32(470),...u16(['cap','glyph'].includes(fixtures)?0:11),-9);
 if(LOSS)d.set(u16(["loss","discharge"].includes(fixtures)?12:0),sym.Caps+14);break;
 case 'dual':case 'diode':case 'reverse':case 'schottky':
 write('Check',20,0,0,0,0,double?2:1);write('Diodes',rev?0:1,rev?2:0,...u16(double?3390:fixtures==="schottky"?302:668),...u16(fixtures==="schottky"?140:435),0,1,...u16(788),...u16(517));
 write('Caps',0,1,-12,...u32(7)); break;
 case 'npn':case 'pnp':
 write('Check',30,NPN?1:2,0,0,0,2,0,0,0,NPN?0:1);
 write('Semi',1,0,2,0,0,0,1,0,0,0,0,0,0,...u32(NPN?214:132),...u32(NPN?0:24),-9,...u32(19),-12);
 write('Diodes',NPN?1:2,NPN?2:1,...u16(714),...u16(561),NPN?1:0,NPN?0:1,...u16(695),...u16(566));break;
 case 'residual':case 'battery':break; // set by a failed discharge
 case "none":write('Check',0,0,0,0,0,0);break;
 default:throw Error("Unknown fixture " + fixtures);
 }
}
// SHA-256 of the 128 x 64 pixels. Look at the PGM file before changing one.
const SCREENS={
 boot:"0525ae2eccb8b37359906dcf16e1f179d7db4f90a08cadec2952cb360088926c",
 probing:"d67b90894b5d4bf8231544f010b1ca6258aec7e766f64fec391bc9352e1d0cd9",
 "probing-none":"4a9ae5bcc4ff16f1abb4a3b52718bc9958f23ac8a692f90456258a357507b808",
 "probing-cap-none":"e694dfe092684c627c58f654b71d0eb9498c308bb25a39d09cc82a366ac1298c",
 "probing-voltage":"96784c192c9e4c4b53af7b38fd9750ed50b3ae578f5a66c6e3b5a85e209a70e1",
 "probing-cap-voltage":"40513734935cbfe39c2c1fe38b90d53373aede533712463fdf8a1aaa745d19a8",
 "probing-external":"c0a57cfa153992a7616cfaa4e03390553009f878b8a69d5afe5846cddc72d4f5",
 "probing-cap-external":"f9f6014debc0fa30a35903eeea5c55ac4e38f72e54cd9f9056f66e289093777f",
 "probing-cap":"7f66106073fc02de6e8f4682fd1aa6df4c111507d9086fc3ca705b8e9df7b5ea",
 r:"b7901c25bce57fd0faab3f479e5ee81022f0784f89359adf5284033d00caba92",
 r13:"615785b23063f06a784a8036b7bd9508b90e3c001bb67b8fa335b9a96221ad69",
 r23:"78da41a2a90534dee8e137c8306810c165562534ccf61ea8f0090f3f0a3634b5",
 cap:"e90ea1b1cfe467fd4bf4c07a6027c90ad18e479c96f7faef85f55da6b613899b",
 glyph:"61da7ecdedc30571e4381330dd665781f81c0f96608d5fe29ac5a5dc63189071", // like cap with a gap instead of the "n"
 leak:"9584c35bed2d18f7e09cc4c3c9f236243051210a437446a95df02c760b41072b",
 diode:"037c40a431e239be38b7be1e8c71db6e1806a3aab7060c610c0ee742b590c7b7",
 schottky:"d2ca5208d18d479dbb61c1e5e97662a2389bab7832ab2d445d9082cfb3857921",
 reverse:"693c227e50c25e0a78589e41e4229772a5c81c0fff5e8562de6afd5402230740",
 npn:"8456e22ce2bbd7f2e78f0bb834c9b7e355f4ba5490b64969f547606f144bbdfc",
 pnp:"b5a3a471f1cb5fc67b3f30d6e8564a6e0cb95f44e643f5a1e82441d167ab3b58",
 dual:"c66639b3f294c5e5505dc2ed3edd87b0e526f4a2a7015536eb71f33c22d16ade",
 l:"756789b7a28547bc46b93eb604a572aa2ed5d9fb9d070063c07ea60baae62eb0",
 none:"2d43b0bcd8236cc35d4b323a92150c5d5438ee8168d049eb9ed0b86aa28ec502",
 // with a failed discharge
 discharge:"46e4c782501c64b0561eec5db6e15ffa4b93137a4a37c757c1ed467bd5ad96e5",
 battery:"45ebb34770a8f1f8f6bdb7ab0bc169d86efbbca7867b3771e42a627e5d3c3c2d",
 residual:"45ebb34770a8f1f8f6bdb7ab0bc169d86efbbca7867b3771e42a627e5d3c3c2d",
 // a fourth value is only shown with SW_C_VLOSS
 loss:"9584c35bed2d18f7e09cc4c3c9f236243051210a437446a95df02c760b41072b",
 "monitor-r":"8dc8222a50f7fdf6af30bdabfa341b6d3e533190d030250e190a701fa0d07a71",
 "monitor-l":"dd00b0efb5f68ba53df005980a49d7501f353fc48f69a69be11dd75ff9f6ec42",
 "monitor-cap":"a433471405ed09b066423f28ff6bbde67c5424d700712790897bbcd58b6ccdfb",
 "monitor-battery":"cc015b3ae2fc808c28cfe7f954e7bec2b7ebf3626b0613661c2c3b92fcc23dcf",
 "monitor-none":"86c3e88dd58b6435cfd213597d4191f91417ed7385cfc6fd2e4a95bad0f19356",
 "loss-vloss":"95dbbd16718e5184bf9cffdd56897eccc2c5ca91fdf6800f0896bb8b13d97343",
 "discharge-vloss":"2cb60365f47a5c799eef1bd9d7c9db16115436826338f673ebcab16f258d81bb",
};
let released=false,start=0,off=0,runs=0;
function screenshot(name){
 let pic=Buffer.alloc(128*64);
 for(let y=0;y<64;y++)for(let x=0;x<128;x++)pic[y*128+x]=display[(y>>3)*132+x]&(1<<(y%8))?0:255;
 const hash=crypto.createHash('sha256').update(pic).digest('hex');
 fs.writeFileSync(name+'.pgm',Buffer.concat([Buffer.from('P5\n128 64\n255\n'),pic]));
 return hash;
}
function checkScreen(name){
 const hash=screenshot(name);
 assert.equal(hash,SCREENS[name],name+".pgm has changed");
}
let hooks=new Map();
function entry(name,fn){assert(sym[name],name);hooks.set(sym[name]/2,fn)}
function skip(value){cpu.pc=RET/2;if(value!==undefined){d[24]=value&255;d[25]=value>>8}}
for (let f of ['CheckProbes','MeasureCap'])entry(f,()=>{
 // the first run shows the battery, then a note while looking for capacitors
 if(!runs)checkScreen("probing"+probing);else if(runs===1&&!start&&f==='MeasureCap'&&[0,10].includes(d[sym.Check])){
  checkScreen("probing-cap"+probing);
  if(probing){console.log("Probing screens OK:",mode);process.exit()}
 }
 skip()});
let drawn=null,menu=false; // text written after the result screen is chosen
const failed=()=>write('Check',1,1,...d.slice(sym.Check+2,sym.Check+6),2,...u16(765)); // probe 3
entry('DischargeProbes',()=>{if(fixtures==='battery'&&!runs){failed();runs++;drawn=""}skip()});
// 1 Ohm and a possible PUT (35) are found before discharging fails
if(fixtures==='residual')entry('CheckProbes',()=>{
 write('Check',0,0,0,35,1,0);write('Resistors',1,0,-2,...u32(100));failed();drawn="";skip()});
entry('SemiPinDesignators',()=>{sample();runs++});
entry('MeasureInductor',()=>{write("Inductor",-6,...u32(330));skip(fixtures=='l'?1:0)});
entry('GetLeakageCurrent',()=>{d.set([...u32(fixtures=="schottky"?1030:0),-9],sym.Semi+17);skip()});
entry('MeasureESR',()=>{if(fixtures==='discharge'){failed();skip(65535)}else skip(37)});
let captured; // before it's prepared for the card
entry('T4_Finish',()=>{if(runs)drawn??="";captured=Buffer.from(d.slice(sym.lines,sym.lines+8*17)).toString('latin1')});
entry('LCD_CharPos',()=>{if(drawn!==null)drawn+="|"});
entry('LCD_Char',()=>{if(drawn!==null)drawn+=String.fromCharCode(d[24])});
entry('MainMenu',()=>{menu=true});
entry('TestKey',()=>{
 if(!runs)return;
 if(!start){start=cpu.cycles;const hash=screenshot(fixtures);
 // more lines than fit on a card, and errors, are shown as text
 const text=["discharge","battery","residual"].includes(fixtures)||fixtures==="loss"&&LOSS;
 assert.equal(d[sym.cardShown],text?0:1);
 assert.equal(d[sym.Cfg]&1,mode==="continuous"?0:1);
 const ink=(x,y)=>!!(display[(y>>3)*132+x]&(1<<(y&7)));
 if(!text)assert.ok(display[0]===255&&display[127]===255);
 if(!text)for(let y=10;y<64;y++)assert(!ink(127,y),"Line "+y+" is cut off");
 if(["r","r13","r23","cap","diode","reverse","l"].includes(fixtures)){
   const left=fixtures==="r23"?1:0,right=["r13","r23","cap","reverse"].includes(fixtures)?2:1;
   for(let i=0;i<3;i++)assert.equal(ink(9+i*55,53),i===left||i===right);
   if(left===0&&right===2)for(let i=57;i<=70;i++)assert(!ink(i,53));
   if(fixtures==="diode"||fixtures==="reverse"){
      const c=right===2?64:36;
      assert(ink(c+5,39)&&ink(c-5,39));
      assert.equal(ink(c-4,41),fixtures==="reverse");
      assert.equal(ink(c+4,41),fixtures==="diode");
   }
 }
 let rows=Array.from({length:8},(_,i)=>captured.slice(i*17,i*17+16).split('\0')[0]);
 // only the battery status of the probing screen is left if discharging fails
 rows=["battery","residual"].includes(fixtures)?[]:rows.filter(Boolean);
 console.log(fixtures,rows,d[sym.cardShown],start/8e6);
 assert.deepEqual(rows,EXPECTED[fixtures]);
 if(text){
   console.log(drawn);
   for(const row of rows)assert(drawn.includes(row),row);
   if(fixtures!=="loss")for(const row of ["Battery?",P3+": 765mV"])assert(drawn.includes(row),row);
 }
 const screen=fixtures+(LOSS&&["loss","discharge"].includes(fixtures)?"-vloss":"");
 assert(Object.hasOwn(SCREENS,screen),"No expected hash for "+screen+", its screen has "+hash);
 assert.equal(hash,SCREENS[screen],fixtures+".pgm has changed");}
});
if(mode==="monitor"){
 let grid=[],x=1,y=1,keys=0,running=false,rounds=0;
 const row=n=>Array.from(grid[n]||[],c=>c||" ").join("").replace(/^ +| +$/g,"");
 entry('LCD_Clear',()=>{grid=[];x=y=1});
 entry('LCD_ClearLine',()=>{const n=d[24]||y;grid[n]=(grid[n]||[]).slice(0,d[24]?0:x)});
 const pos=hooks.get(sym.LCD_CharPos/2),char=hooks.get(sym.LCD_Char/2);
 entry('LCD_CharPos',()=>{pos();x=d[24];y=d[22]});
 entry('LCD_Char',()=>{char();(grid[y]??=[])[x++]=String.fromCharCode(d[24])});
 entry('CheckResistor',()=>{if(running&&fixtures!=="cap")sample();skip()});
 entry('MeasureCap',()=>{
  if(running&&fixtures==="cap")sample();
  if(running&&fixtures==="battery"&&rounds<2)failed(); // the battery is removed later
  skip()});
 entry('Monitor_RCL',()=>{running=true});
 const result=hooks.get(sym.TestKey/2);
 entry('TestKey',()=>{
  if(!menu)return result();
  if(rounds>2){assert.equal(row(1).slice(-1),":");done=true;return} // back in the menu
  if(!running){ // choose the monitor
   const item=[2,3,4,5,6,7,8].map(row).find(t=>t[0]==="*");
   assert(item&&keys++<40,"RCL Monitor is in the menu");
   return skip(item.slice(1).trim()==="RCL Monitor"?2:1);
  }
  if((d[24]|d[25]<<8)===5000)return skip(0); // it shows the probes first
  const screen=fixtures==="battery"&&rounds===2?"none":fixtures;
  const hash=screenshot("monitor-"+screen);
  assert.deepEqual([1,2,3].map(row).filter(Boolean),["RCL Monitor",...MONITOR[screen]]);
  assert.equal(hash,SCREENS["monitor-"+screen],"monitor-"+screen+".pgm has changed");
  skip(++rounds>2?3:0); // two short presses end the monitor
 });
}
let ticks=0,wakes=0,pressed=false,done=false;
entry('MilliSleep',()=>{if(!start && d[24]+256*d[25]===1500)checkScreen("boot");if(start && d[24]===5&&d[25]===0)ticks++});
entry('__vector_7',()=>{if(start && (d[0x53]&14)===6)wakes++});
entry("PowerOff",()=>off=cpu.cycles);
const release=mode=="continuous"?5600000:800000;
const end=mode=="timeout"?560000000:80000000;
while(cpu.cycles<end){
 if(!released&&cpu.cycles>release){p.setPin(7,true);released=true}
 if(start&&(mode==="menu"||mode==="monitor")&&!menu){ // two presses of 50 ms, 100 ms apart
   const ms=(cpu.cycles-start)/8000-1000;
   p.setPin(7,!(ms>=0&&ms<50||ms>=150&&ms<200));
 }
 if(menu&&mode==="menu"||mode==="monitor"&&done)break;
 if(start&&mode==="tap"&&!pressed&&cpu.cycles>start+8000000){p.setPin(7,false);pressed=true}
 if(pressed&&!done&&cpu.cycles>start+8800000){p.setPin(7,true);done=true}
 hooks.get(cpu.pc)?.();
 if(mode==='erased'&&!off&&cpu.cycles>8e6&&!(d[0x2b]&64))off=cpu.cycles; // PD6 is low
 if(start&&mode=='card'||runs>1||off)break;
 a.avrInstruction(cpu);cpu.tick();
}
if(mode==="erased"){
 assert(off>32e6&&!runs);console.log("Turned off after",off/8e6,"s without probing");process.exit();
}
assert(start>0);assert.deepEqual(cmd.slice(0,13),[64,160,192,162,47,248,0,39,129,11,172,0,175]);
if(mode=='timeout'){const seconds=(off-start+16384*wakes)/8e6;
console.log({runs,ticks,wakes,seconds});
assert(off&&runs===1&&ticks===12000&&Math.abs(seconds-60)<2);
while((d[0x2b]&64)&&cpu.cycles<off+24000000){a.avrInstruction(cpu);cpu.tick()}
assert.equal(d[0x2b]&64,0);}
if(mode==="monitor"){assert(done);console.log("Monitor OK:",...MONITOR[fixtures])}
if(mode==="menu"){assert(menu&&runs===1);console.log("Menu OK")}
if(mode=='continuous'){console.log({runs});assert(runs>1)}

if(mode==="tap"){assert(pressed&&done&&runs===2);console.log("Manual re-test OK")}
