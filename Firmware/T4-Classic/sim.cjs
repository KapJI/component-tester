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
// Damaged EEPROM: a space as prefix ("470 F", "302 V"), a space in "Vth", or no end of "Vf"
if(fixtures==="unit")mem.memory[sym.Prefix_table+2]=0x20;
if(fixtures==="prefix")mem.memory[sym.Prefix_table+4]=0x20;
if(fixtures==="vth")mem.memory[sym.Vth_str+1]=0x20;
if(fixtures==="label")mem.memory[sym.Vf_str+2]=0x2d;
const LOSS="U_loss_str" in sym; // built with SW_C_VLOSS
const SMALL=flash.toString('latin1',sym.SmallChars,flash.indexOf(0,sym.SmallChars));
const COMMA=SMALL.includes(","); // built with UI_COMMA
// Captured text of each fixture. Digits, units and symbols are font codes.
const [P1,P2,P3,OHM,MICRO]=["\b","\t","\n","\x04","\x05"];
const RES="-\x06\x07-",CAP="-\x03-",AK="-\x01-",KA="-\x02-";
const CAPS=[P3+CAP+P1,"470nF","ESR 0.37"+OHM];
const PINS=P1+P2+P3+"=";
const EXPECTED={
 r:[P2+RES+P1,"3833"+OHM],r13:[P3+RES+P1,"3833"+OHM],r23:[P3+RES+P2,"3833"+OHM],
 l:[P2+RES+P1,"34"+OHM+" 330"+MICRO+"H"],
 norm:[P2+RES+P1,"3750"+OHM,"E24 5% 3.6k"+OHM,"       3.9k"+OHM], // with SW_R_E24_5_T
 cap:CAPS,leak:[...CAPS,"I_l 11nA"],
 glyph:[P3+CAP+P1,"470\x80F","ESR 0.37"+OHM],
 loss:[...CAPS,"I_l 11nA",...LOSS?["V_l 1.2%"]:[]],
 unit:[P3+CAP+P1,"470 F","ESR 0.37"+OHM],
 prefix:[P2+AK+P1,"Vf 302 V (140)","I_R 1030nA","C 7pF"],label:[P2+AK+P1,"Vf-Iceo 302mV (1","I_R 1030nA","C 7pF"],
 "loss-only":[...CAPS,"V_l 1.2%"], // with SW_C_VLOSS
 ecap:[P3+CAP+P1,"12.11"+MICRO+"F","ESR 1.39"+OHM,"I_l 3.63"+MICRO+"A"],
 esr:[P3+CAP+P1,"12.11"+MICRO+"F","ESR 12.34"+OHM,"I_l 3.63"+MICRO+"A"],
 discharge:[...CAPS.slice(0,2),"I_l 11nA",...LOSS?["V_l 1.2%"]:[]],
 battery:[],residual:[],none:[],
 diode:[P2+AK+P1,"Vf 668mV ","C 7pF"],reverse:[P1+AK+P3,"Vf 668mV ","C 7pF"],
 schottky:[P2+AK+P1,"Vf 302mV (140)","I_R 1030nA","C 7pF"],
 dual:[P1+KA+P2+KA+P1,"Vf 3390mV ","788mV"],
 npn:["BJT NPN",P1+P2+P3+"=CBE","hFE 214 e","Vbe 663mV","Cbe 19pF"],
 pnp:["BJT PNP",P1+P2+P3+"=CBE","hFE 132 e","Vbe 663mV","Iceo 24nA","Cbe 19pF"],
 npnd:["BJT NPN",PINS+"BCE E\x01C","hFE 1234 e","Vbe 554mV","Iceo 350nA","Cbe 180pF"],
 clamp:["BJT NPN",PINS+"BCE","hFE 214 e","Vbe 609mV","Cbe 19pF","B\x01C 412mV"],
 nmos:["MOSFET N-ch enh.",PINS+"GDS S\x01D","Vth 3210mV","Cgs 2100pF","Rds 0.02"+OHM,"\x01 Vf 512mV"],
 pmos:["MOSFET P-ch enh.",PINS+"GDS D\x01S","Vth -3050mV","Cgs 890pF","Rds 0.17"+OHM,"\x01 Vf 604mV"],
 depl:["MOSFET N-ch dep.",PINS+"GDS S\x01D","\x01 Vf 590mV","Idss 12.34mA","V_GS(off) "," -2300mV"],
 idss:["MOSFET N-ch dep.",PINS+"GDS S\x01D","\x01 Vf 590mV","Idss 12.34mA"],
 jfet:["JFET N-ch",PINS+"Gxx","Idss 5120"+MICRO+"A","V_GS(off) "," -1840mV"],
 symfet:["JFET N-ch",PINS+"Gxx x\x01x","\x01 Vf 640mV","Idss 5120"+MICRO+"A","V_GS(off) "," -1840mV"],
 vth:["MOSFET N-ch enh.",PINS+"GDS S\x01D","V h 3210mV","Cgs 2100pF","Rds 0.02"+OHM,"\x01 Vf 512mV"],
 igbt:["IGBT N-ch enh.",PINS+"GCE E\x01C","Vth 5210mV","Cgs 2300pF","\x01 Vf 731mV"],
 scr:["SCR",PINS+"GAC","V_GT 712mV"],triac:["Triac",PINS+"G21","V_GT 865mV"],
 put:["PUT",PINS+"GAC","VT 634mV","Vf 812mV"],ujt:["UJT",PINS+"E21","R_BB 6810"+OHM],
};
// Components with three pins: type, subtype and symbol, three voltages, h_FE,
// current, capacitance in pF, and the anode, cathode and voltage of a diode
const SEMIS={
 npnd:[30,1,0,[0,0,0],1234,[350,-9],180,[2,1,663]],
 clamp:[30,1,0,[0,0,0],214,[0,0],19,[0,1,412]],
 nmos:[31,21,2,[2,3210,0],0,[0,0],2100,[2,1,512]],pmos:[31,22,3,[17,-3050,0],0,[0,0],890,[1,2,604]],
 depl:[31,25,4,[0,0,-2300],0,[12340,-6],0,[2,1,590]],
 idss:[31,25,4,[0,0,0],0,[12340,-6],0,[2,1,590]],jfet:[31,105,6,[0,0,-1840],0,[5120,-6],0],
 symfet:[31,105,6,[0,0,-1840],0,[5120,-6],0,[2,1,640]],vth:[31,21,2,[2,3210,0],0,[0,0],2100,[2,1,512]],
 igbt:[32,5,8,[0,5210,0],0,[0,0],2300,[2,1,731]],
 scr:[34,0,10,[712,0,0],0,[0,0],0],triac:[33,0,11,[865,0,0],0,[0,0],0],
 put:[35,0,12,[812,634,0],0,[0,0],0],ujt:[36,0,13,[0,0,0],0,[0,0],0],
};
// Lines of the RCL monitor, which is started from the menu in "monitor" mode.
const MONITOR={r:["3833"+OHM],l:["34"+OHM+" 330"+MICRO+"H"],cap:["470nF 0.37"+OHM],none:["-"],
 battery:["Battery?",P3+": 765mV"]};
const u16=n=>[n&255,n>>8&255],u32=n=>[...u16(n),...u16(n>>16)];
const write=(name,...v)=>d.set(v,sym[name]);
const LOW=["schottky","prefix","label"].includes(fixtures); // low forward voltage
const NPN=fixtures==="npn",rev=fixtures==="reverse",double=fixtures==="dual";
function sample(){
 if(fixtures in SEMIS){
  const [found,type,symbol,volts,hfe,current,pF,diode]=SEMIS[fixtures];
  write('Check',found,type,0,0,0,diode?3:0,0,0,0,symbol);
  write('Semi',0,1,2,0,0,0,1,...volts.flatMap(u16),...u32(hfe),...u32(current[0]),current[1],...u32(pF),-12);
  write('AltSemi',0,1,2,...u16(volts[0]),...u16(volts[1]));
  write('Resistors',1,2,0,...u32(6810));
  write('Diodes',0,2,...u16(663),...u16(500),...diode?[...diode.slice(0,2),...u16(diode[2]),...u16(400)]:[]);
  return;
 }
 switch(fixtures){
 case 'r':case 'r23':case 'r13':case 'l':case 'norm':
 write('Check',10,0,0,0,1,0);write('Resistors',fixtures=='r23'?1:0,fixtures=='r23'||fixtures=='r13'?2:1,0,...u32({l:34,norm:3750}[fixtures]??3833));break;
 case 'cap':case 'loss-only':case 'unit':case 'glyph':case 'ecap':case 'esr':case 'leak':case 'loss':case 'discharge':
 write('Check',11,0,0,0,0,0);if(fixtures==='ecap'||fixtures==='esr'){write('Caps',2,0,-8,...u32(1211),...u32(1211),...u16(363),-8);break}
 write('Caps',2,0,-9,...u32(470),...u32(470),...u16(['cap','glyph','unit','loss-only'].includes(fixtures)?0:11),-9);
 if(LOSS)d.set(u16(["loss","loss-only","discharge"].includes(fixtures)?12:0),sym.Caps+14);break;
 case 'dual':case 'diode':case 'reverse':case 'schottky':case 'prefix':case 'label':
 write('Check',20,0,0,0,0,double?2:1);write('Diodes',rev?0:1,rev?2:0,...u16(double?3390:LOW?302:668),...u16(LOW?140:435),0,1,...u16(788),...u16(517));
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
 r:"a0a6eb361c9e8031ecd906a4fd5405100dde8f15f0e32884d6d55c6f330e8091",
 r13:"13876bd50376d1a18b005434e8ad79c59a2e28c3b10c3a6ddf9a2bd5730fbe67",
 r23:"90a9e4a0fce690aff8d4253b3346e329dc587623bd0ac84aa77f3b71861d53b0",
 cap:"1897784224e17caaa7fbd57bf95d13dd8ca268149c5ddf36bbff5871eb582179",
 glyph:"b38929d0cd932f978ae87656427d36c325f802a89582d919a93057607c229fe7", // like cap with a gap instead of the "n"
 leak:"6987ff425be6e3199aac6bfb3e84d93c610689524e8dbe511b0b1f9ca39752a8",
 diode:"603f816adb85516f3e640debb71af4881fcd181be1bd22a59ebe877ff8f9eec1",
 schottky:"b2fde331cb607981154467a67d21907c517d9cf7f4d596e1a837d3d10993caa7",
 reverse:"5b82bfda8b4fd0fc363cb7ae65acc1bfc528b9771956c909415fcfb106028623",
 npn:"6d92ceeeb657fc810e4d225e49abd0f6ccfaec7ad11ee35ca8432d5a3adde832",
 pnp:"905a026a107bbda5afdd8e4bb6c1a153a48f1f4198aa593f4d87582086be1081",
 dual:"f183338944effb23118803b2ec767e4937fa637c2d55d70283fe0c4cc96a6f46",
 l:"c1e830489a5b90899ef8fdbfe0109088d6f8898dc21694f3407006257a95855a",
 none:"2d43b0bcd8236cc35d4b323a92150c5d5438ee8168d049eb9ed0b86aa28ec502",
 esr:"8324c85ee4043c97dfef6978916f845d5a51ec421e576e47355eb0cf57512826",
 ecap:"de7aa8bf277c141640714d771f19025de4c2509e3ded34ba4eed464be212c60d",
 npnd:"e5ee335c021a51bb68b970129db722ad6144a1727b38f305468c70eabe3c0fec",
 clamp:"437fb6c49316f714311ee3de86cc6f224cb934f6b1a2c4db342c6f088e24187f",
 nmos:"0b1f3304a3a64f7e517e20d33a41417f56094173ac19faedd2efc7418ecff917",
 pmos:"512375a2c934abd8cbb93a5a9b7056c45d35a13bac1e4984987ad0eeb17a5a6d",
 depl:"5cb9402dac0284e2162dd61f95aad87e14be5a94673a315ebe37b7ab18637775",
 idss:"a8753c7450fa6804c38e8155ba4d290f84942ebe524a4b0be5f77b5070c2f199",
 jfet:"36f29427012ec01e442884a853eb537132204dd0a4c51948bdccfee476179dbc",
 symfet:"07000e047b360ca339465d05b484a4c2e9c519d6d5e1862ed618e9cdbcbec305",
 vth:"d9bf480ff7b4e5ba9300700afeec499a79981593782ab9b01161d78704a499a4",
 igbt:"5f44b1546e962d1572ab8e855d5aec6882c4059c888bbb5eb451da2679e5d412",
 scr:"f06c88d820d98e84b50a0ccbcf3e16dc54199d1cf81463f2afcf1d2d1918c346",
 triac:"5f8e095aeebf2ddd3659017bf529ee64f773bee593bfca8df63ef6c6166c92f6",
 put:"01fd74f2e9ecb88b33e1d8992dbff9ba281e734e74c57c814bd78203fe1a0787",
 ujt:"cd4f870458b3ed3987e1839933904ade3f098cfc60e7f0dc8fb3eea472d40407",
 // with a failed discharge
 discharge:"46e4c782501c64b0561eec5db6e15ffa4b93137a4a37c757c1ed467bd5ad96e5",
 battery:"45ebb34770a8f1f8f6bdb7ab0bc169d86efbbca7867b3771e42a627e5d3c3c2d",
 residual:"45ebb34770a8f1f8f6bdb7ab0bc169d86efbbca7867b3771e42a627e5d3c3c2d",
 // a fourth value is only shown with SW_C_VLOSS
 loss:"6987ff425be6e3199aac6bfb3e84d93c610689524e8dbe511b0b1f9ca39752a8",
 "monitor-r":"03360b17592ff79d2e62124a04e5c0da809d86418c9081dfc0288571a1abab04",
 "monitor-l":"81df76407c3fc4a210dcd3f14ee09db1aa21c19dc45fea7217b964ebde5a6253",
 "monitor-cap":"7a7fc1dd4d7d6008211fe08ee718e4dc3b24ba472376b970cdc9a2680e0c1a77",
 "monitor-battery":"08148682fb7aafb4e7453e38cb99d396d47ff476fc506aa15ee171a0fe8cb13b",
 "monitor-none":"bd188146383cde898a4d1d223438629ba0dc57b4520ebccc62f0b625cc9a86fc",
 "probing-comma":"0bf49a7dc33a43d755fc5aa172ea2ef5fc0705892d28a0c3d8ae31172da7345c",
 "cap-comma":"58f60a4204ed00b3d4a85aae2238f4618d7c5b64a47cc35b73a228d639c28d32",
 "ecap-comma":"86dd16f13680e3ce3851532a2ed28e9d5aa6fb56d0965f21dbcdc2dd9e41def7",
 prefix:"c14fe8224e7e800372cde3a090a399e5c3ecab5307ae025109533594c68af5f2",
 label:"f231668d26ff0ae10e83326c3a85ceb4f4390d17167e34c741591efa5e9af255",
 unit:"b38929d0cd932f978ae87656427d36c325f802a89582d919a93057607c229fe7",
 "loss-only":"d4a49bf3b1cb92dcc5174824b760c5e5873dbc072cd5b8ee01a383e0b9e17d11",
 norm:"2eeff5617e87364dbd7a7369700de4e1817cec68aae4ef28aa2e34e724eddb55",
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
 if(!runs)checkScreen("probing"+probing+(COMMA?"-comma":""));else if(runs===1&&!start&&f==='MeasureCap'&&[0,10].includes(d[sym.Check])){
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
entry('GetLeakageCurrent',()=>{d.set([...u32(LOW?1030:0),-9],sym.Semi+17);skip()});
entry('MeasureESR',()=>{if(fixtures==='discharge'){failed();skip(65535)}else skip({ecap:139,esr:1234}[fixtures]??37)});
entry('smallIndex',()=>assert(fixtures==="glyph"||SMALL.includes(String.fromCharCode(d[24])),"No 6x8 character "+d[24]));
let captured; // before it's prepared for the card
entry('T4_Finish',()=>{if(runs)drawn??="";captured=Buffer.from(d.slice(sym.lines,sym.lines+8*17)).toString('latin1')});
entry('LCD_CharPos',()=>{if(drawn!==null)drawn+="|"});
entry('LCD_Char',()=>{if(drawn!==null)drawn+=String.fromCharCode(d[24])});
entry('MainMenu',()=>{menu=true});
entry('TestKey',()=>{
 if(!runs)return;
 if(!start){start=cpu.cycles;const hash=screenshot(fixtures);
 // more lines than fit on a card, and errors, are shown as text
 const text=["discharge","battery","residual","norm","prefix","label","vth"].includes(fixtures)||fixtures==="loss"&&LOSS;
 assert.equal(d[sym.cardShown],text?0:1);
 assert.equal(d[sym.Cfg]&1,mode==="continuous"?0:1);
 const ink=(x,y)=>!!(display[(y>>3)*132+x]&(1<<(y&7)));
 if(!text)assert.ok(display[0]===255&&display[127]===255);
 if(!text)for(let y=10;y<64;y++)assert(!ink(127,y),"Line "+y+" is cut off");
 // rows between the main value, two lines of other values and the symbol
 for(const y of {schottky:[25,34,43],esr:[27,36,45]}[fixtures]??[])
   for(let x=0;x<128;x++)assert(!ink(x,y),"No gap in line "+y);
 // boxes around the used pins only, connected to the component
 if(["r","r13","r23","cap","ecap","esr","leak","diode","reverse","l"].includes(fixtures)){
   const left=fixtures==="r23"?1:0,right=["r","l","diode"].includes(fixtures)?1:2;
   for(let i=0;i<3;i++){
     const used=i===left||i===right;
     assert.equal(ink(4+i*55,63),used);assert.equal(ink(9+i*55,54),used);assert.equal(ink(9+i*55,53),used);
   }
   if(left===0&&right===2&&!fixtures.startsWith("r"))for(let i=57;i<=70;i++)assert(!ink(i,55));
   if(fixtures==="diode"||fixtures==="reverse"){
      const c=right===2?64:36;
      assert(ink(c+5,47)&&ink(c-5,47));
      assert.equal(ink(c-4,49),fixtures==="reverse");
      assert.equal(ink(c+4,49),fixtures==="diode");
   }
 }
 let rows=Array.from({length:8},(_,i)=>captured.slice(i*17,i*17+16)).map(s=>
  (fixtures==="norm"?s.replace(/^\0+(?=[^\0])/,s=>" ".repeat(s.length)):s).split('\0')[0]);
 // only the battery status of the probing screen is left if discharging fails
 rows=["battery","residual"].includes(fixtures)?[]:rows.filter(Boolean);
 console.log(fixtures,rows,d[sym.cardShown],start/8e6);
 assert.deepEqual(rows,EXPECTED[fixtures].map(s=>COMMA?s.replace(".",","):s));
 if(text){
   console.log(drawn);
   for(const row of rows)assert(drawn.includes(row),row);
   if(!["loss","norm","prefix","label","vth"].includes(fixtures))for(const row of ["Battery?",P3+": 765mV"])assert(drawn.includes(row),row);
 }
 const screen=fixtures+(LOSS&&["loss","discharge"].includes(fixtures)?"-vloss":"")+(COMMA?"-comma":"");
 assert(Object.hasOwn(SCREENS,screen),"No expected hash for "+screen+", its screen has "+hash);
 assert.equal(hash,SCREENS[screen],fixtures+".pgm has changed");}
});
if(mode==="monitor"){
 let grid=[],x=1,y=1,keys=0,running=false,rounds=0;
 const row=n=>Array.from(grid[n]||[],c=>c||" ").join("").replace(/^ +| +$/g,"");
 entry('LCD_Clear',()=>{grid=[];x=y=1});
 entry('LCD_ClearLine',()=>{const n=d[24]||y;grid[n]=(grid[n]||[]).slice(0,d[24]?0:x)});
 entry('T4_Begin',()=>{grid.length=2}); // the card replaces all but the title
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
