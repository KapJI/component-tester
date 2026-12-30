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
// One wrong bit of an ADC channel. With it the probes would seem to be discharged.
if(mode==="damaged")mem.memory[sym.Channel_table]^=1;
// check only the probing screens: "battery-none", "battery-voltage" or "battery-external"
const probing=mode.startsWith("battery-")?mode.slice(7):"";
if(probing==="-external")adc.channelValues[5]=0;
const LOW_VOLTAGE=1.0719; // about 4.6 V, as with only a USBasp
if(mode==="low")adc.channelValues[5]=LOW_VOLTAGE;
// After the check at startup, which would refuse it.
const damageText=()=>{
 if(fixtures==="glyph")mem.memory[sym.Prefix_table+2]=0x80; // damaged "n", there is no bitmap for 0x80
 // Damaged EEPROM: a space as prefix ("470 F", "302 V"), a space in "Vth", or no end of "Vf"
 if(fixtures==="unit")mem.memory[sym.Prefix_table+2]=0x20;
 if(fixtures==="prefix")mem.memory[sym.Prefix_table+4]=0x20;
 if(fixtures==="vth")mem.memory[sym.Vth_str+1]=0x20;
 if(fixtures==="label")mem.memory[sym.Vf_str+2]=0x2d;
};
const LOSS="U_loss_str" in sym; // built with SW_C_VLOSS
const SMALL=flash.toString('latin1',sym.SmallChars,flash.indexOf(0,sym.SmallChars));
const LASTLINE=/^#define UI_BATTERY_LASTLINE\b/m.test(fs.readFileSync("config.h","latin1"));
const CONFIG=fs.readFileSync("config.h","latin1");
const COMMA=/^#define UI_COMMA\b/m.test(CONFIG),PAGES=/^#define UI_TEST_PAGEMODE\b/m.test(CONFIG);
const CENTERED=/^#define UI_CENTER_ALIGN\b/m.test(CONFIG);
assert(SMALL.includes(COMMA?",":"."),"The font has the decimal character of config.h");
// Expected text with the decimal character of config.h
const decimal=s=>COMMA?s.replace(/\.(?=\d)/g,","):s;
// The digits of the large values: Terminus Bold with UI_TERMINUS_VALUES, or another option
// of config.h. Without any, the dots of the small font are doubled.
const DIGITS="BigFont" in sym?"terminus":"BigDigits" in sym?"rounded":
 /^#define UI_COMPACT_VALUES\b/m.test(CONFIG)?"compact":"doubled";
const BOTH="NV_Language" in sym; // built with UI_ENGLISH_RUSSIAN, the language is in the EEPROM
const RUSSIAN=BOTH?process.env.T4_LANGUAGE==="ru":ee[sym.DischargeFailed_str]>=0xc0;
if(BOTH&&mode!=="erased")mem.memory[sym.NV_Language]=RUSSIAN?1:255; // an invalid value is English
// check.sh sets the language of the build
if(process.env.T4_LANGUAGE)assert.equal(RUSSIAN?"ru":"en",process.env.T4_LANGUAGE,"Language of the firmware");
// The codes of russian letters in Windows-1251, as captured characters
const win=s=>s.replace(/[А-я]/g,c=>String.fromCharCode(c.charCodeAt(0)-0x410+0xc0)).replace(/ё/g,"\xb8");
const BATTERY=RUSSIAN?win("Батарея?"):"Battery?";
// Captured text of each fixture. Digits, units and symbols are font codes.
const [P1,P2,P3,OHM,MICRO]=["\b","\t","\n","\x04","\x05"];
const RES="-\x06\x07-",CAP="-\x03-",AK="-\x01-",KA="-\x02-";
const CAPS=[P3+CAP+P1,"470nF","ESR 0.37"+OHM];
const PINS=P1+P2+P3+"=";
const EXPECTED={
 r:[P2+RES+P1,"3833"+OHM],r13:[P3+RES+P1,"3833"+OHM],r23:[P3+RES+P2,"3833"+OHM],
 l:[P2+RES+P1,"34.0"+OHM+" 331.2"+MICRO+"H"],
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
 wide:[P2+AK+P1,"Vf 302mV (140)","I_R 12.34"+MICRO+"A","C 12.34nF"], // as wide as the display
 dual:[P2+KA+P1+KA+P2,"Vf 788mV ","3390mV"], // a Zener diode, in the order of CheckProbes()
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
 scr:[RUSSIAN?win("Тиристор"):"SCR",PINS+"GAC","V_GT 712mV"],
 triac:[RUSSIAN?win("Симистор"):"Triac",PINS+"G21","V_GT 865mV"],
 put:["PUT",PINS+"GAC","VT 634mV","Vf 812mV"],ujt:["UJT",PINS+"E21","R_BB 6810"+OHM],
};
// Two or three resistors as pin A, pin B, scale and value, like resistor.c finds
// them. A third one is the other two in series. Then the total, the readings of the
// left and of the right one, and the position of the pointer in percent. Without
// these, it's shown as text.
const POTS={
 pot:[[[1,0,-1,33120],[2,0,-1,100520],[2,1,-1,67400]],["10.05k","3312","6740"],33],
 // the pins at the ends in the other order, from the first pin, below 10 ohms on the left
 pot1:[[[2,0,-1,47000],[1,0,-2,950]],["4710","9.50","4700"],0],
 pot3:[[[2,1,-2,2],[2,0,-1,99990],[1,0,-1,99990]],["9999","9999","0.02"],100],
 // wide values, the percentage is on the other side from here
 "pot-wide":[[[1,0,-1,123400000],[2,1,-1,27650000]],["15.11M","12.34M","2765k"],82],
 "pot-round":[[[1,0,-1,5000010],[2,1,-1,35000060]],["4000k","500.0k","3500k"],13], // just above 12.5 %
 "pot-low":[[[1,0,-2,152],[2,1,-2,345],[2,0,-2,498]],["4.97","1.52","3.45"],31],
 "pot-delta":[[[1,0,-1,66670],[2,0,-1,66670],[2,1,-1,66670]]], // three equal resistors
 "pot-twice":[[[1,0,-1,33120],[1,0,-1,67400]]],
 "pot-zero":[[[1,0,-2,0],[2,1,-2,0]]],
};
const POT=POTS[fixtures];
if(POT)EXPECTED[fixtures]=(POT[1]||[]).map(v=>v+OHM);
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
const TITLE=RUSSIAN?win("RCL-монитор"):"RCL Monitor";
const MONITOR={r:["3833"+OHM],l:["34.0"+OHM+" 331.2"+MICRO+"H"],cap:["470nF 0.37"+OHM],none:["-"],
 battery:[BATTERY,P3+": 765mV"]};
const u16=n=>[n&255,n>>8&255],u32=n=>[...u16(n),...u16(n>>16)];
const write=(name,...v)=>d.set(v,sym[name]);
const LOW=["schottky","wide","prefix","label"].includes(fixtures); // low forward voltage
const NPN=fixtures==="npn",rev=fixtures==="reverse",double=fixtures==="dual";
function sample(){
 if(fixtures in SEMIS){
  const [found,type,symbol,volts,hfe,current,pF,diode]=SEMIS[fixtures];
  write('Check',found,type,0,0,0,diode?3:0,0,0,0,symbol);
  write('Semi',0,1,2,0,0,0,1,...volts.flatMap(u16),...u32(hfe),...u32(current[0]),current[1],...u32(pF),-12);
  write('AltSemi',0,1,2,...u16(volts[0]),...u16(volts[1]));
  write('Resistors',1,2,-1,...u32(68100));
  write('Diodes',0,2,...u16(663),...u16(500),...diode?[...diode.slice(0,2),...u16(diode[2]),...u16(400)]:[]);
  return;
 }
 if(POT){
  write('Check',10,0,0,0,POT[0].length,0);
  write('Resistors',...POT[0].flatMap(([a,b,scale,value])=>[a,b,scale,...u32(value)]));
  if(!POT[1])drawn="";
  return;
 }
 switch(fixtures){
 // like resistor.c, in 0.1 Ohm from 10 Ohm
 case 'r':case 'r23':case 'r13':case 'l':case 'norm':
 write('Check',10,0,0,0,1,0);write('Resistors',fixtures=='r23'?1:0,fixtures=='r23'||fixtures=='r13'?2:1,-1,...u32({l:340,norm:37500}[fixtures]??38330));break;
 case 'cap':case 'loss-only':case 'unit':case 'glyph':case 'ecap':case 'esr':case 'leak':case 'loss':case 'discharge':
 write('Check',11,0,0,0,0,0);if(fixtures==='ecap'||fixtures==='esr'){write('Caps',2,0,-8,...u32(1211),...u32(1211),...u16(363),-8);break}
 write('Caps',2,0,-9,...u32(470),...u32(470),...u16(['cap','glyph','unit','loss-only'].includes(fixtures)?0:11),-9);
 if(LOSS)d.set(u16(["loss","loss-only","discharge"].includes(fixtures)?12:0),sym.Caps+14);break;
 case 'dual':case 'diode':case 'reverse':case 'schottky':case 'wide':case 'prefix':case 'label':
 write('Check',20,0,0,0,0,double?2:1);write('Diodes',...double?[0,1,...u16(788),...u16(517),1,0,...u16(3390),...u16(2210)]:
  [rev?0:1,rev?2:0,...u16(LOW?302:668),...u16(LOW?140:435)]);
 write('Caps',0,1,...fixtures==='wide'?[-11,...u32(1234)]:[-12,...u32(7)]); break;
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
 boot:"b6ea9a57703248e638f6495cc788c3c514788e70ab521168863a56ce749ae1a2",
 probing:"1133ee0d68525644209c2466ba26a550cc4a7ff6044250a2d0a95418cee32326",
 "probing-none":"4cce736095e36d9d609006eec2fc1a15fee49433add4c4faa6018ed665ebe467",
 "probing-cap-none":"bf9da33b6663ebe025891865d8ed051c7a95af49300c932e9bcd41d323e38354",
 "probing-external":"7d46f74714633b2e6b1fc943d7ec69c53e5b7a007d3ed6b14f4865e8ab47c00e",
 "probing-cap-external":"a40045828fddc0691889fb88890ce3c481beda7ae855b4fc8f21da50cab4e7a1",
 low:"c86786ca03390c972a3d0f7bdace21e6b1178bd86e339de74555a13930232493",
 "low-comma":"c66528e8d9c56e62a38b8fad566cf31079dcf1351bd63c5ed1b0dfeecdc39620",
 "probing-cap":"1c4f786eebe884bbe5fd2201963851ceecc8aa8adde77694ae117df77c5d1c41",
 r:"8f07bd9ad9776f243ab07b7c0d2fda81753844f61ccda372ad90ba7df4e4fe1a",
 r13:"99859bb643bde005c54639fdeb06b68ecc6c807b3444233af81a5b8148152c8c",
 r23:"31d4351673d3ba94dfae6d15e4d13e866834fe2ea0548814d164d07c9d3d4840",
 cap:"9d43e68ebc08cb9590d302d81c906caafacd9b1c9547b46a69a28b1e52aea191",
 glyph:"6709e72288edfb3b10b80b767e307f73f69ffc165886625fef5b938615826e3f", // like cap with a gap instead of the "n"
 "glyph-comma":"c0372aa8185a6a465d03177f058476237b1f539671ce4d1d97e9e3b96c857b27",
 leak:"d03da2dce397a7ae3f6d72fbd964b086b9bb4c27f13c3d8344697469b7482259",
 "leak-comma":"49b158fa37abe3d410308b3c994bb6cec039e19bdd1452ec80b4c0bf6027c262",
 diode:"41087cd47c16ef57e2975003ef86df4b00370992d21cae9eedd41ff9806b001e",
 schottky:"4722f40e7651c4a9cf024badded7a4a11df9756886b89aabac7e8bf6b76f85d2",
 wide:"b536a1917728ba50fceba656f283fee88d422a80746b72c39b5908f41f865bbd",
 "wide-comma":"1c94cebb23275a00a84050105050df9cfe8033115dcedafcba531dac924ce407",
 reverse:"fed08a027196afeef342735faac7e52777e600afa091433fbf530e25c3522bd1",
 npn:"1bc3df4881f986b8b000e6c6c610dd6dc2003e9378aff2b1f7e8e6ac70aace5f",
 pnp:"7aa648f7b3b8cf7c9756efa8139e5cf79da7d9792ad36b9f27d4384557d025b1",
 dual:"bd8e310ab4509ee32df02a5824a9d629de94cd229a221633c5731af2003cd5ab",
 l:"7f248010c962dd2279ebb699f6d5c548603670f480c9f5e701e47ac25b5b2879",
 "l-comma":"e8d6b0e1ecf625b5c9909bfd58882baf443df2af23689f32208284d02dc6d972",
 pot:"f28301f354aa51355b9699c7c768d96ce17b2d0a84b6c85bc0e6db8ffc8e8aec",
 "pot-comma":"e571580ecf4c5d1b4b0e3471ff8487552352b0bce604a7a55a43bc2496a2ee6a",
 pot1:"107f968c9030094d4376d165f149367223e1ef288cc6b3d1fc5a60e97c2eb5f3",
 "pot1-comma":"923fa2cbd98d1dec0009e83bc9bf57d48ca9dd8c33e17727b7b079b345e6ad66",
 pot3:"d9fd69a742c560ecd05c20e005d1e1a16e04b7adb8b2d935619ca6edf78c468c",
 "pot3-comma":"50d73ac912182e3cbac5c6740fd2f364ff7c7843b7010e771a2e77b9a569a1a7",
 "pot-wide":"afc76716307e7f3858d15dcd7e26b068b65289e8f245dd6141bbc0d48435e9de",
 "pot-wide-comma":"601b385d3a7538a7714b99112ea5af3de8c86b62aac43c2ed222eefa9d09fef4",
 "pot-round":"5b364b0bde1d46de454763c4a96e4fe7200a2ba57234ea14f7b84de6407b10b1",
 "pot-round-comma":"8b06c15e4b979fc2bae3ee0e68714f9b76f0183f9540d8361200f31552ae3ffb",
 "pot-low":"ba2cb28ade9a2df3ceaf886d119721e98eef382c7d7d777d2735233e444fd475",
 "pot-low-comma":"514149e8540d65f5c255bfdfcea21abe24867f5c5383fc05dd1c79cd13edf25c",
 "pot-delta":"10d871e0df5e008d8f675a00ad53f5ca0e1241210c7811ed55152466106b9434",
 "pot-twice":"bc2fe9d090efa896ba4f1bb5791637ffec0ab86ad8218e23f7a969d3b2385c7e",
 "pot-zero":"e59a0b584b4546e889e23e13ac931de0aa6af947c54d9d1c1f9b46e4695cc6a6",
 "pot-zero-comma":"ceacb9b2230e907784db0074f1605479b530f2f8b8db488e59af4f41430444d1",
 none:"dd2f716e1574ccb023124cabd881dde4711856fb04c88f413ed8167386944c7b",
 "none-continuous":"34471e04c1098e254fd274a74994d27ce2ef73eee30ecca80590779051f017fc",
 esr:"34fc37c16d552fd71f377dc854ae8c6d0b666e20851a2dea97a2ac29a01884ca",
 "esr-comma":"2e49bfa5f925093d5e6fc3e63ecf65021d7e422842f7ad4ebfce82ac607b5b97",
 ecap:"145f0e7c3c8b7b4d019d7b9dfef1904d296a6c6c8a7f168a7cb522eb112576d3",
 npnd:"52720cf632675f1ba1e8527335e87829309548ffe18260016fbed9f4c8da8890",
 clamp:"8f46d9647f9e0b6c3ac70bed7209c226961f1d052a93bed4d3baddb077698a1f",
 nmos:"9e90f135032625abddcda42acf9f3121e8ba768edaaa4d7775929302880174f9",
 "nmos-comma":"3d24b7c4e7ea7af138d14327d0d3654cb271bac986da3882c416ad5c01a242e0",
 pmos:"b6b7d06f7a476b35f30c5af0708ec225fc24336c494a1c3fe772b4036e53a967",
 "pmos-comma":"2e9b1117e3f1dfc6d531f6960338c8086337b3c90bae383a2377b42f2feac645",
 depl:"dd31af6bdc5f6ca7f12b01b08f796c81b4752d1c204bbe541e8667432c25e8aa",
 "depl-comma":"d0caf72812ed63b8b778a36f4824e02f5f86929136a176c48b69aa73c79634f8",
 idss:"3f90e8a671344a8479295f9ca2df1287af8fcf82989283ff99b1b87ec3467664",
 "idss-comma":"7a08f2adbf3d9a9607a28df9d86130e59c4fa1a5cec0bc46adeed75a76ce72a9",
 jfet:"355a65a60638dc708c85fd8b65d13cd03ef6c9316a2a4e4deaace2402d739527",
 symfet:"54d8d8d0428197f22c2f0b3ffc518580aff03eff081d314bff19a7eac1aef797",
 vth:"7ef40ba638ed57b04efa5cd5a140abcfe893a133d5285e652039f5ff6cc60109",
 "vth-comma":"5f80148b5f034ea197f382f0af68a5814571fe5e8c80de47a3d22b1ff89705d2",
 igbt:"8edeb820a93a572a5f93bd63c104976162c726d4f01ee5c5bf74e65aebeaa47b",
 scr:"afdd907a2b7ea92457ac2d7408a9621fb56e593a598dabb733a9aeee1c84f4d8",
 triac:"c0a1f8a05630fb78a18d983aa5ac2f7bfb986babb5b150cbc82e245c97e81535",
 put:"57c67498dd645b0726fdf6bae61bee74c978a818af925c99c2750c3290d5e017",
 ujt:"44b39a1bf0031672f29d0806f970120a79eba860d4d55671373f6ff62ce11aea",
 // with a failed discharge
 discharge:"2e6402375b458e03e26434ce793f16991f4b254d882285ef55d4724f699ec17f",
 battery:"891692cd95f679c8465f8eda346938e6075f2797202f9ee78452d5bc0c851fcc",
 residual:"891692cd95f679c8465f8eda346938e6075f2797202f9ee78452d5bc0c851fcc",
 // a fourth value is only shown with SW_C_VLOSS
 loss:"d03da2dce397a7ae3f6d72fbd964b086b9bb4c27f13c3d8344697469b7482259",
 "loss-comma":"49b158fa37abe3d410308b3c994bb6cec039e19bdd1452ec80b4c0bf6027c262",
 "monitor-r":"87ec2d1d5ea77b75658b56a3e3ab0c04722039c467be4bb8e7ce38229bf0e951",
 "monitor-l":"c3f559161d46495590068d8c8e455560d80dc3c787483118011ad93461ba85a0",
 "monitor-l-comma":"4e02d11c2249085e9f6c9cd4bcc27878cd2598e9be88ecc565368c092c1fdb55",
 "monitor-cap":"befdf1e7487e1e860abdd6f854925f2a92e3796e4227f1fb01d4376e0f5be157",
 "monitor-cap-comma":"3fda18dd7e121ace0927c75b18fad7d726684ecf0b67a8d4b4e524ec9c00e3e0",
 "monitor-battery":"eb0a70354fc9691a2d9fad690414c9bb012fadd4ef06ee89407262e5adb721d6",
 "monitor-none":"d6c379c72cf933a268a2846f8d6aeadf95c02551ba8909ea1c4ec68a4fe1d7a7",
 "probing-comma":"7aa15019dc2363a89d2eadbccd2db3d1c5d95c74ccc448dbf597eb243c8d887b",
 "probing-cap-comma":"0e78b35e450e66a416d7a4081caebd05c284f3333103d1d297c3263487cfc715",
 "cap-comma":"c38cd3b17756a79f74485e281751fb5a9ce716812074f90064c119735c27bc35",
 "ecap-comma":"91c23c271af614e5e03ab045976e8adf5b3cd8c419509e9e1e8a824e56bc2179",
 // the first menu
 erased:"0cb05a6c12bb596414c327132f5539f7faa8e9ba4245bfb608bb7075fbdd6c86",
 menu:"9f2702e5e90b90a2691d8e04dbdc16336b6f94b101787854a898040df627024c",
 "selftest-t1":"a368b1327a38e4aaf1f3be38be71152b1f6324b76bba5dedcc83a4d3d1a4dc5c",
 "selftest-t2":"366d815421e5c684526773f858e5a017fdcfd4d7155e3390c2b661ef8b697b93",
 "selftest-t3":"a52d12b6a4e7594e71b667276689aa62cf261d503c2622c6f5e4f54692a949d4",
 "selftest-t5":"dc7b10a9ee4a5db5df6e9b1bd7d22da474c8eec4a0a326ef3249e828a5d0103b",
 "selftest-t6":"f675965de751306da9e5fb7d6a9cc37cbbae7f663a6efedb83239560e108ce7e",
 "adjust-a2":"86fc36a2b3b72c8f365d8108584c24bfda977f9bbfcc174b27fbe15acf58095b",
 "adjust-a4":"8b0d5205cbc07f2d69cff593227b315d70a2eadf1385cf83b43e87de04792218",
 "adjust-a5":"ee50e193231ab032990b6acdfd844027c2f642d7f449934fa2633661cc23eb49",
 "adjust-a6":"f35d9f461a43957426e42baeddcec8f96daf5adb53af1159ddfd77352579f623",
 "adjust-a2-comma":"a5abbbfef21d07438bcff436dbf2e6456b00daac815c27c38fd7cf1c4de2a4ef",
 "adjust-disconnect-ru":"eee29381a2504aedea17525c83ed1c8fd9a3aac0788e37a026430adadb36e2b4",
 "adjust-connect-ru":"f3004b3fa9008cd4c3a4624f2e5ddeb287b864ab503ea4b3e17216a719eb8670",
 "adjust-values":"4c0cad99d103800ab1838cc6f986cb58dcf8847239522bc2b54413a40bdcf225",
 "adjust-values-comma":"02a63a5978a4f75d111f0b20d2c23b1eec1707552f8a918153342cd876046b94",
 "adjust-values-pairs":"2ab4f1c66adbd1ced37b1ab73a9468897010d841acd97d5e5adee4bd370d68db", // with offsets for each pair
 "adjust-values-pairs-comma":"184b3d43161286f262cb3350e9eba959ac3476b12ef87f67fd2f7c07f743d4cc",
 "adjust-disconnect":"8c83585e338af00eb3bb57709f44216bf1e0afb1fd5dde97e69279e7337192c6",
 "adjust-connect":"2541b36e29e6a18abfb1bf7442e6b93cb4ce6b08d39c8e6a8efbac15ab667342",
 // without UI_CENTER_ALIGN
 "adjust-connect-left":"1511d046e822fc02250e0e26ac984667df96cf2886d03711a666fa06d3efe66b",
 "adjust-connect-left-ru":"c8758726274197f8a33ae58afaadc22416f0e61ac8bc7ff25de855cd55d609bf",
 "adjust-disconnect-left":"0ff5d1a58199490550fe859faa6ed954b601df761346101270bcb1c6b1c00605",
 "adjust-disconnect-left-ru":"34d3df5f5710152439ef038faeb5d8fdc3a92724b48809d8ca2b7cead031fe39",
 "pwm-frequency":"8fda28e73ac7e0c4f6b44919ec8ec0ebab621be45af557d08e54cd04000a5ab9",
 "pwm-frequency-comma":"1d35bbefe2b6866f973089f52e883919eef309925466038e2a0a935d211ca638",
 "pwm-pins":"36c11b93f6a5a0ba02983306680319b331c5abc0dd0031ddbcbcdcbb565a86cc",
 pwm:"b79bba4f516887ebd0739add0fc89d4a9b9b5cd1c23deddfd23dcb3794879cec",
 "ir-pins":"932113ec704ceb3a6bb1bf5a437e413a884021a856b1e8fec763202f02def056",
 ir:"448159f0b872b40c3b19dcd4657e00f7fa05650d5991d5e5a857f75e029cd871",
 "opto-start":"7c4904d4e8ed51bf83787ecc52bb7789e951ab248ca0e0159761021a9f977c58",
 opto:"3b0df7b7305dd8863d167a23b625a102a2905d897bb0f209e4f9b9f5f1bf6120",
 "opto-comma":"5971b39538593ffe2e7351665b7333a19d749e8efee08846076ac58bcce29290",
 "opto-none":"b122fe2cc08ad16a305cd18bb5ab090ff9cceccca4004827a305e213207b4301",
 // screens with russian text
 "low-ru":"cee6cdc072e32220a37c1f0922522010a0b5b681e2679605b14853d55052583c",
 "low-comma-ru":"c7098d7cf1e57bcf0a706ff970f036972e84ac531a9a474637c9004ab0271078",
 "probing-ru":"81cf085c297af3f3a2fc976eba5565b3ec2edbc8c4265143f5e810c4b1e12c69",
 "probing-cap-ru":"a7ae414891fde2ebe694857c96b660ac9df8dbd2cb5dcae96af9328376ab8dec",
 "probing-comma-ru":"f3e725320c592db95e866fd04d733dac8a52a6cdaeadc2ecbfef6f0ede5f12b9",
 "probing-cap-comma-ru":"7eef5c18b7fe334bdfd66340fd310b3064e02f93ed9dc0138476134396c4bd33",
 "probing-none-ru":"eb8eda502bea6eb351aedc94ed2a11608e41f9d617fa9ecef9efd782b828c3c5",
 "probing-cap-none-ru":"fe54b0f13eec3f6c618e5efc7ebdd1f04240a594c0b815b4000c783d91447100",
 "probing-external-ru":"9945091322a461e04de6f748926247739b826fba619e2ac45173d1d83e21de4f",
 "probing-cap-external-ru":"684d53ccbb1b757319d40059fca6784bc6e7d9deb47e993d4a2e66df074e64f7",
 "r-ru":"79341d2127417078cfcdea4532b5885559a395998f335a01d95bcfff6b61e9de",
 "r13-ru":"8a62341c44899e8d6a38a5b81e43342b133da50c1d89d92f7c19a4f9b7ecbe23",
 "r23-ru":"c0ef266e578cf697c4adf763c77881c1f77051fa20c4692b76f3c8f7e003bb7d",
 "cap-ru":"f82d01de05adac37061035afd7cb614fbb29445c397a8073213c267b75aafe57",
 "cap-comma-ru":"a4d83d5c3f412a0a3b1e2c0920e6dc566a8654ce8f43628bc58e3b0c853b8bc3",
 "glyph-ru":"0e9046fe176b00836f78df4dfd891bbe2f7267b171cd3f6ecffddb44d63a326b",
 "glyph-comma-ru":"d2dbcf4fa62ca6f4ff79b4bd8b4b69fe676687c9b30b9d1a1fa70bc9098d1e7d",
 "leak-ru":"cb9e25d1730a6df7d69c5ed576394c5eee0a1f854329612885dbef1650672b9a",
 "leak-comma-ru":"5408ab5f05d9b23c18d0cf8579146f8533673461a3178c107a9f1b3f4ffab379",
 "diode-ru":"d44b3f7ebb066b35104848a41ad82fa2920b0818b5d05c1ac419315b21e0fcbd",
 "schottky-ru":"2d9bf0dfa914569c847728221726cb392b10d71c0cfede469941406b80e5057b",
 "wide-ru":"6362d933541dd79306be5a9bbdea90dce044b643385b92838b3739c615747440",
 "wide-comma-ru":"b61a71cca021e96f4b43f6221467d2ea9f031979581afbae10012e29b483ca48",
 "reverse-ru":"eebc897d8c5c500d48fe4282f9914baefefc7c8dadc2b2e9b3c0d7abc2f6cfa3",
 "dual-ru":"0b68567f674323f2a31e37f62d205381d8f99f263f5ddb6491dace944fcc5bfc",
 "l-ru":"19fe0aed4e7a6b532bd1e809808cc898daf25d2e32a462e886610b29460c5250",
 "l-comma-ru":"f2298d59ef46472d2089213544d561755949c6eda28a6199c6d7c94abcdcd0a3",
 "pot-ru":"6d597464558f40adea88edf10a5819d155da1cd3ae964bee7f171c04dfb3ebe8",
 "pot-comma-ru":"c252c583beacbd1d61a65098862bb952316ba242a14026a1ebebebcda9e985ad",
 "pot1-ru":"3a52d9c4ed160475d864225c2bdbf71f388f0d4211a5acb1448643e4cb983d8d",
 "pot1-comma-ru":"265de208d89c0659c8ee30932dc0e4b5c150163083a559a29733d628ca07236f",
 "pot3-ru":"a5d693036f842214a1cc34c1652e18c1e31d3c8a50701b13f358b773bf812827",
 "pot3-comma-ru":"57bdea18d991d9873d05637d080e07d23e242e5e558b51829114aae5a22ec060",
 "pot-wide-ru":"eab00167a65396705b11140c10a9a2722bf70c5e6bf2b313770b8c9fb84da905",
 "pot-wide-comma-ru":"f10bfc998e1d9b61983515e17a9033b157c73efd37e6d82c493d2807611c9fab",
 "pot-round-ru":"0ea62ad3b26cf70bec96fa31cb6a9dcc017fdafdffb6cf506c7e20c95857a160",
 "pot-round-comma-ru":"43a16faf0b8fe7612bef0a1a5690964fc88a3970fc306aae70a56962b902f18d",
 "pot-low-ru":"802a2965f8f34e1ccbaf8afc3fb785ce5fd4717b1799a255f25e74840af778b9",
 "pot-low-comma-ru":"e9d40c69e380f0e2def44298387a086f6a08724b0ddb110468c4ff5c8b7ee053",
 "none-ru":"9598867bb677fbaded227241c1fa1f0bdec9ce57514f4e61c7805f22d352c0db",
 "none-continuous-ru":"50c0f69d6a1a0bf14287b91f835a71019ded4567673a3077307c0ab9e8443e72",
 "esr-ru":"b59b88fb8fd2e30f7a90197a1e13efc0928e92861ae061b304bffe708c1d7871",
 "esr-comma-ru":"cff27dc2bd600de209ed4261d1ada4e331b4849ddd60e3bff15211dd84783558",
 "ecap-ru":"245e84b58c90327a6c4b8c92a084ae7e5a18def010996c188044ca9a43773c7d",
 "ecap-comma-ru":"85c855b749b0583d1934ae4c5c4196e1572acdfd946f0e5f297de096650ca90f",
 "jfet-ru":"78ed9f0938696f33055b6aa0fe6b9f48a00dc7bac632f09b71ef4b5eebe1da09",
 "symfet-ru":"b7d630c57030f00ff769b9e3bde83834db9d3c5c21e32a791c3e4fa94a9e1185",
 "scr-ru":"6832a6dbf89488378403892ad9a4d1416d1ce31e203048ae8f1231536db0cc0a",
 "triac-ru":"ba7e87e7d0fd32380a1fda46333661cd73227b599b7452efedb5889735b760a5",
 "discharge-ru":"c06318be5744601c971a54f5b0201cc5d70262e2922963a746e701fa49e790d0",
 "battery-ru":"2e620f44bd6e2f430729a432f859e254daab630e3b597be0562e1474b68a1b1d",
 "residual-ru":"2e620f44bd6e2f430729a432f859e254daab630e3b597be0562e1474b68a1b1d",
 "loss-ru":"cb9e25d1730a6df7d69c5ed576394c5eee0a1f854329612885dbef1650672b9a",
 "loss-comma-ru":"5408ab5f05d9b23c18d0cf8579146f8533673461a3178c107a9f1b3f4ffab379",
 "monitor-r-ru":"4291051e67c87bb66ae7b4094091e32916a02ac18b36dab5c97b00c634c4dbc5",
 "monitor-l-ru":"263ea98efac41e79c04852808b2ebcd5e08a97392dc35656fb00d01f10d42342",
 "monitor-l-comma-ru":"c680caccee01b49891ec4c9de8230b24959656adbb0d34989bcdae9400ad1bf4",
 "monitor-cap-ru":"29752e887d81e094512102ed925045536e3f5e3608d78e82db086d81b8b4569e",
 "monitor-cap-comma-ru":"e761cf600c816183328423d6351f187d63155bc6aba6993e74afe88c1ed26753",
 "monitor-battery-ru":"10f90e6386e1964410a1d7b8b070279311d05f5ed8bb5de252eb5a00b40ab218",
 "monitor-none-ru":"ceffad2cdc3761ef1be82fd3700d09573c84259f7f3837984746722f63fe36d8",
 "erased-ru":"e7c29a3284d9f84928ef5d38c4bace0b4a51fb28823324f5b4d83d1c406372ad",
 "pwm-frequency-ru":"d4f5ecc9e5f79ef65d0e083f7d4d360bb7e71ff869e7bb98896c0d3088544282",
 "pwm-frequency-comma-ru":"299072df475fce16e57c64803e0e1a8d7e28fc6eea50c36826adf34ae4f243f3",
 "pwm-pins-ru":"f299d0309adb5233f37cf7a0e4ff28a57e605519d9b947c6f4b8a0648eaba0d9",
 "pwm-ru":"9e8db6b891ab348d4d957fc1123ce1f9fa8ee3f43febe8fc93476453302b8662",
 "ir-pins-ru":"b5ad9d3f914fe3fd2706966cee44adcc8dc7b26c770af240dc2018f1afd89baf",
 "ir-ru":"7e0009898fdc6c0b0d2e0dad7cfb5786dfb49b9ab379d9961301e89b56f81686",
 "opto-start-ru":"9d64bba470fd5e14a8b1ab57f762c9ef5bf63642d602ee94b7ad145439b14d86",
 "opto-ru":"0dd1be657bf785aa1a7ac97af3909c6618df25cb9bd73aaf5a39ead8440170f0",
 "opto-comma-ru":"2643b70bdb0face6948e564990535a5c2e99f16605164d4007dec8436acbbc61",
 "opto-none-ru":"a6a281a6cf935f665a24a4ded106e78d4d80aa4c53d15d6defd40c0a414aab83",
 language:"d3bfa047c75c7656991f6c457602f154141fa8262d1bfdd2998fc17f60db96f7",
 "language-ru":"26e2972b12a797d973e5e4559ee6ce4e0be4f7a4f8ace11e6a3e7b9fb2d6ecdf",
 "menu-ru":"77919918c3b5c678828c303c64ed700762e149d29e148928f56078a93ddc14b4",
 "unit-ru":"0e9046fe176b00836f78df4dfd891bbe2f7267b171cd3f6ecffddb44d63a326b",
 "unit-comma-ru":"d2dbcf4fa62ca6f4ff79b4bd8b4b69fe676687c9b30b9d1a1fa70bc9098d1e7d",
 prefix:"3b839556f7a9170b59d0d7511e6e3da177bb879734c438b71b88357bf139dcbb",
 label:"212fc56e6c17eb0829446a7b4d041a8c107bec313747885bc972cdde73349408",
 unit:"6709e72288edfb3b10b80b767e307f73f69ffc165886625fef5b938615826e3f",
 "unit-comma":"c0372aa8185a6a465d03177f058476237b1f539671ce4d1d97e9e3b96c857b27",
 "loss-only":"26863bf3c88f62fd2f226d7caabef4c11ebf942f0b166c9a8eaef020d1a04ff5",
 "loss-only-comma":"03ddc845280010f9360963676e247391e07a1b0f102c6493fb206ca6ec5b048f",
 norm:"fd528ceddf4fbc609381d48e752f8b867dd21c11a95a8677c939ba87a9c0985f",
 "norm-comma":"52b13ba7d3a9c36a4ba5e30108760638b58f3553104ac24d55edfdcac12d2385",
 "loss-vloss":"2f2fbe3d5265a9644b4f8d8447e62e567714d9b773388a9f7d43554712b1386f",
 "loss-vloss-comma":"08889ee5748f2bb85b97d97004ec34c2b67d7247fe6e307230c72cb20e46aa34",
 "discharge-vloss":"a61f3d972a3945722e1ba1571c1af9515d26b6a6997d5e4409bb163bee89cded",
 "discharge-vloss-comma":"e676b762ac8d0a801c84f89be33be2fcc63aa23a6ee8eebbe6394d11a96edbac",
 "loss-only-ru":"04b5415def07c71d9ed5c832ef4c91663361c918da5fe623f2f4cb3fe95f65a2",
 "loss-only-comma-ru":"742b7d41bda89c62a7a6710ef7e80ca8dff6beb62fc4fccf8334a1d4ea8d3e44",
 "discharge-vloss-ru":"5b8466f55c8af2035bc6b7f8afeee95d6663a4917d7b217ec78aa0a16ca1520c",
 "discharge-vloss-comma-ru":"36074730da60ecfd84f2f5703d3bca96a6c6f34a1370e5ef41b988bd947586fa",
};
// The screens with large values, which are different with the other digits.
const OTHER_DIGITS={
rounded:{
 r:"1d5b1eeb37114893aa5cf308ed844c23d4cf270c99ee53fcbd905b8d76db0a67",
 r13:"a7799e4a80bc12ca1c9de110850b904eb382031c25f83fb2df289c0f89d09695",
 r23:"2aeb60605dfa6fa88aa3d25ef457b56fca6888f3f4645eabf328afec1209fb2f",
 cap:"79333224e73db8211c31b0e51c9a3d1a75f454b8d587adf29d7a230b95244212",
 glyph:"5461ac5a75381d48738b0e270b735b1ed91131642e117885d79fc4f36b405f3e",
 "glyph-comma":"db3a45e005e5beee10fcf33b625ae36bda92cef280156ceda58acd6777b377d8",
 leak:"2d42f1e18757da0e2793a6a80712729e2770fbdfa8b5d1e0289f387235a2297f",
 "leak-comma":"a6c7c6b9933ad9af672a1d35a885bdbb8646a68c85d63a43df6065850c8ec22c",
 diode:"52621c68fe2a085bbd10c3d705fa6fc98665fb6e9ad9b75a852e89e3a294612a",
 schottky:"0bafef36ab759eacbc86b5b5b1ecc4b7a3e0433e141353e9147b173d14236a3b",
 wide:"085310ee57992e54e6537167d59b780601b8ba5f61d803555c8c1046b3735383",
 "wide-comma":"a7ab68efb23e6264672e5c424778ad7075d3103420395e7145a68b2ba64f7c40",
 reverse:"1562c400ce3201b4313c703ab324f651dcad0750118f14dfc4c1fd8980335f5d",
 npn:"f9ad9a6b29622adbdb13318851a536041003814fc127ff6002f4c636697dd38c",
 pnp:"75435b52a55e48122f8afb9b70967853ef62bcd4bcaaedf9c3592f32f2742215",
 dual:"3160c509ab916703c48dadb6ada2213cc2ec1833e7a92869886482a36021d797",
 l:"cc6847191e4942e55b386c3e974cd992d5160d92647bb226d4a74d8c6108246b",
 "l-comma":"4db3ce9c1be3f2264b5717794a89bf626f5c0e737628b039428522abe68b5142",
 pot:"925fe7ca9bff8e983caac58e0dc295b4aa0ab9a4525fbb5ec9650e26a0eec35e",
 "pot-comma":"e52a05f833465a7fcd2d4d70ac672b5a7f49c12421ab7a49323d90f4dd4b064e",
 pot1:"d00b711a0851228c24ca2c3bd0f20046a1438242257e1f00f3d9cfa00eee59fd",
 "pot1-comma":"20a9fb3bada7e10028e3e5ba8f9f7dbb7921d9b0dd45c1523ec6ce804154ae73",
 pot3:"152d841d24caa9c95961eb3485921b79d327ce190fdc906cd80a54578c535582",
 "pot3-comma":"be94f8273e6d6b7919e87623f8560f9581449a04c89b43a78b0419941e356618",
 "pot-wide":"2fa1207cb22f01c7aa34539f4fc0e34817dbff2f44e0b42567d342aacc0ea296",
 "pot-wide-comma":"ccaee8d386e82ee008e4ac3934ef6a21b02be4032ee0cfe5357ec8e93bf7c3db",
 "pot-round":"1f15b4f3ddc05002820e4b230d9f8019f1b444bb8bd4a14477f06b811c2a3e36",
 "pot-round-comma":"e1016f5433327c90e842ac9c283951e638d989d038ea02fb750223829dcdb3de",
 "pot-low":"51b97f44d1cf9adf7310407d3c3b27650fb281669fd856494ae03d3644d2b680",
 "pot-low-comma":"2704fb2a3beaa917baafaa7837ccbeeaecbd3db9f8dad020fda5396cdd7ffff1",
 esr:"a1ec94f560ba37141bb5978c337b34540d9bb6a83531c635ceb3febe2cf202bf",
 "esr-comma":"ae53c85fdc5b67e9b376ebab127144548b942b445c128fe296fd1045403d2b60",
 ecap:"1bfe567a8c300796c4b1e8134272d14bb51c7a56e0e859cb247cb8510484806a",
 npnd:"7f52d6f05f2e8a9a7db14b94167633c4ae81be73edef806e5bf196acebb35974",
 clamp:"479eb1c54db9bbe3b8edc588eff2bbe6b830d91640b440a0ce4de2e8d4b5dc91",
 nmos:"7c7f92f6d7a65bc558f8a1a05c6e0149b5a3077d81b0248a7813a3a4743733ed",
 "nmos-comma":"a9406d6f4403fc8933998e502650f792d0cf8c18240039dd7dfcefe4cff92f1c",
 pmos:"ec8027238dd6913dc281eb067d7db8a11f634f42942ed6d56e796a2cb13ec1a6",
 "pmos-comma":"9de96e90c565446f6078ad901a88fd8557d821757ae8e394680cf01388ca53bf",
 depl:"895c44459643920b4040a4706358095d4ee37cc7177dd641e3783bb2ca14135e",
 "depl-comma":"7e5dfc71ec5eee8ed0bbd8c4b4843eaaca964d3ebca09467fdc8292e1dde61d6",
 idss:"e2face146bf154a7065e10dfcdefe5eef1f601b8c87629e4fd8b4f0cc38195b7",
 "idss-comma":"a5cb574084d441a8cffd93b12f3e17929a595f9ba58c0fa55d5808e421793e5b",
 jfet:"4bc4daf19634f177626266c8e39c1f85d7d91e7109193811b08af993f0788d93",
 symfet:"4821073721a0cd290f0c1fb34b259699ad5849ad44a7f462922a89c3dd63b0e9",
 igbt:"edb8249ef5b2b3f1b7a543f9c8be2b2fdadac931d033618d75c7614cc0afca2a",
 scr:"12d053a3967b340850ddb2408e45e6181f53196343a24773aa553879dfafb5cb",
 triac:"dbcd1a3152aeeb16a10451e967e22ce715a05dc71318097ca4098241ac862dec",
 put:"4d3f90491d69061dccccf5a5e118a699ba8a33d93507d0dca344857e52b4073a",
 ujt:"2145975811988433c766929020029a8ce050fb550d6efe1782fefe94c2447261",
 loss:"2d42f1e18757da0e2793a6a80712729e2770fbdfa8b5d1e0289f387235a2297f",
 "loss-comma":"a6c7c6b9933ad9af672a1d35a885bdbb8646a68c85d63a43df6065850c8ec22c",
 "monitor-r":"f33a2229f2306e2eb3042ba017576f6f0835373d6189cc8e4f14725eb65749ae",
 "monitor-l":"016ebb0e828930ebe0bb8c4399bb57a40c8f8f5dcc93903bbbf93d959541a188",
 "monitor-l-comma":"f578361be7349133abefbe8be51dc68ca98aca3e84a39fd075dc459892d46bee",
 "monitor-cap":"966145e77dbc470c4b283de99466ac14c90371245a8ebea87074f6ae774c58cd",
 "monitor-cap-comma":"28f42033828461857d3b95b1e62b99c0e0fed98a3bf6016027b7627c5a286cc7",
 "monitor-none":"891c6b4cd74c788b4b5965de47811de488fa9d6d93b0749ad7cef256359e1e80",
 "cap-comma":"2e8ba51da6cabb374660756dcc3576a60bdb4274f6fffb8ae7e945ec2dd4d5b8",
 "ecap-comma":"12cbe6b850d071e1bc8467ee6edc9411a7b55a0a092930e4e79c094bcd7cdff5",
 "r-ru":"1b36f4eb43d898a53bd5d7aeca1b49415c976ae191176e059c1dbbc9a47c510f",
 "r13-ru":"ab2d9c0bf9f2f4228746d949eaa9143eb98241d085a4a2f185fd989d28cdec7c",
 "r23-ru":"9722a8f90eca3d29c4b4516c1ec85d1985ef596d8baa543e7f6777f3f5d9d376",
 "cap-ru":"037300b7b09b331a2910b00d53a1f688e9d4dc56d8575021cf09d9acc6a206d6",
 "cap-comma-ru":"59fc422c91330a3cce7f0033591b10405f4ee18c3fe72f15e71768f8405e39c3",
 "glyph-ru":"b9c37e09a8d45f3bbf4fbf7fa00d49f9a7abee58e7a28e0de9457db66a0f00c1",
 "glyph-comma-ru":"a3b0371e3d34cd64eddcce2db28293b763726fc918b4294cb9c0e8346aec3b53",
 "leak-ru":"e4ae3c84ef5ede2a1c0daf6ede3294e90a08e81f2bec8400d27225566d2faa84",
 "leak-comma-ru":"d52c7b4ddac94746d8ba168cdcb02ef692895c7aa6a291fea396ffca21ef2bfb",
 "diode-ru":"a6bd4e5dc33eaec96af6d88835e9f5133bd70959e7a179dd51daae6573a9a025",
 "schottky-ru":"f749fceb27939ba8863942a89d4a1492f547ee271e1c8c11769e80c10966ad4f",
 "wide-ru":"d61b38eaff614b91207ffcc84b6e6855b194beb492862c951ebe5ebf7a5eff9d",
 "wide-comma-ru":"f728a8e658be977e182992613bd7b765f6e002e78c94c0bd467edf56b039a904",
 "reverse-ru":"e8b3276a31f77d9065588f257f3f4b0d315fe2be8b58813023794574f872cbe4",
 "dual-ru":"d42dac3151c1817352ed18172283035218b35b164e2fae166b26758f375a6261",
 "l-ru":"d91dde687b5e9924880aa735ab5d230235e8a095acea40b03e900225e1b5d985",
 "l-comma-ru":"ad571eb32153e278f26196c10c6e962ff7c04c2092b421379e5fba49f614c0a1",
 "pot-ru":"c83c8d0725a97a4928a764fdcc4ac8d9cc45311f4e999a0adfbf4a8b81643022",
 "pot-comma-ru":"f4511f0c812bee4f11add562c5fff54cec068b649529d68b9164dde8932d1268",
 "pot1-ru":"57e3c0271c0f695fb9a595ec747860a705a80736109cb453ccae716a9be94742",
 "pot1-comma-ru":"35cd7886ee52c6451ab3498822317c3f859752f16ae03adc8c4884392047d83e",
 "pot3-ru":"b65d7a7a625ca8948d13a55c00d1ba9ee6bca6b9740c25d26eb31d37fce671cd",
 "pot3-comma-ru":"ad18d844e8e748791bb7941718c3bab021abc349842a7a6393b2925f85b6af54",
 "pot-wide-ru":"5bb1a0e08140303e07307ef3a446917ce73ba4b6b291a3ae603759251278fc27",
 "pot-wide-comma-ru":"86f07b0b31e59785e8f497b7785d81936119370b51cd32658413ed6d25f84e2a",
 "pot-round-ru":"e157076e067222a0f60fd6c70baca01fcacbfd324c2539cd334be89ca9b6beba",
 "pot-round-comma-ru":"cfd9ea1df8283263425e9bd11894cc95f855975f965241cbc9d0f0976a04fad7",
 "pot-low-ru":"fb10d41a6875b2bb6658b2cae4f2bf5e3b85b5013eb9e5b64fc487c0e2c77467",
 "pot-low-comma-ru":"3dd879af0d8743436b86e5dd8a98bc17125f9870a4022ffb2d72df34b630f096",
 "esr-ru":"d2fcc1e911cd8eedac87377b53e138be419944f9d8a2a606fbc37e4623412c7b",
 "esr-comma-ru":"a8bc5ed3809b355f80b22574d7440925707697fdd76d9a44f65fddebea118cec",
 "ecap-ru":"c36e2a6ac70f47b4d3e9705125ebedf23e56ecbeb6866f9069b4d440235e274b",
 "ecap-comma-ru":"c5a0c06288301eb5d6d3d14af7f03e08c135990df68fd27807b6f230aebb9a53",
 "jfet-ru":"c6570fa5a771e4e819d75435dbee278a5b5a5da886c634d698e2712f371e1e4b",
 "symfet-ru":"534e95ca1dc924e1cf010726d46980f9da0a5a8ddc092283b1b3044744b9c7e5",
 "scr-ru":"3324bd9401a7cb95c2afa0f89750d90e2ca264d70b12194aed297ba61c161a91",
 "triac-ru":"e746d152815a82ccd7562d231f83bfd9620ea8dc9a5be658f0aee30adb688f51",
 "loss-ru":"e4ae3c84ef5ede2a1c0daf6ede3294e90a08e81f2bec8400d27225566d2faa84",
 "loss-comma-ru":"d52c7b4ddac94746d8ba168cdcb02ef692895c7aa6a291fea396ffca21ef2bfb",
 "monitor-r-ru":"7e39c3232e6bfe4887b23c4ea8e602c67c9047871399a91b53fd0d266e92a27d",
 "monitor-l-ru":"a0f83bbdc3a3b4d513004e1e48ff159b27337a280635f0f6a5a71b0b7a33c33f",
 "monitor-l-comma-ru":"30a7c853814c15d2f7e29d4255ba6e42bf8d6447886e9b2e01d7fa504f94a5dd",
 "monitor-cap-ru":"b4ff5c8f3ed79fc340266ff34beeddcf4cbb0b9f2268ac0b40f3b23c70276466",
 "monitor-cap-comma-ru":"c91d898e02290df1c357bf395ef595d1aee3e8d996d2455a9451722309912c86",
 "monitor-none-ru":"6aa5f467d549d71ea9720ae3a819bca25478be48605b56942cdf60458f060317",
 "unit-ru":"b9c37e09a8d45f3bbf4fbf7fa00d49f9a7abee58e7a28e0de9457db66a0f00c1",
 "unit-comma-ru":"a3b0371e3d34cd64eddcce2db28293b763726fc918b4294cb9c0e8346aec3b53",
 unit:"5461ac5a75381d48738b0e270b735b1ed91131642e117885d79fc4f36b405f3e",
 "unit-comma":"db3a45e005e5beee10fcf33b625ae36bda92cef280156ceda58acd6777b377d8",
 "loss-only":"afd80c1c5252b0f6232e2c35fc7ba1d035d7647b5f81157ffaa1c5fd7dbd58ca",
 "loss-only-comma":"d0c3cb3c213eac20bb928611a786d7007820ec1ddef3c05afb055c4534226cfa",
 "loss-only-ru":"c54a075551e46a5db5ba4972f2ed488ac0b8bdc455af7c09415c8064f9ab8cea",
 "loss-only-comma-ru":"f1be0e0d4cebf877f14633722fa1d0003427d3c38f03020c8d33df7230e9fbbe",
},
compact:{
 r:"e8f3d2b4b63e0bd8f5666b03d7071bb85728fa5034ee4c0070883b2ef7dbc4a0",
 r13:"e31b5f7ca43687a3a73e0d8877cf832172d2d4ffffe5ab4d318cc52b14d6a358",
 r23:"f6f341853fd4f1a0443e143f1f79b324b402076180e1221d2d8c881428c29bf1",
 cap:"9f069f0fd48fa87dd2b719485ce8cdb510ca253a80ec567b01ebec69426184d0",
 glyph:"74e3bcbf9b34bba50de43205c9fb22f4f5e82ce79d04fe6e9793945cfb6ebbb7",
 "glyph-comma":"e0f8527ca24d176cb97dd0df81aa08353ecb85d09b27683d843cf50f31a63a3e",
 leak:"7d9bf567de975873aeb8cf810609b8ff784b7ead5b7e66c5221f6fe2d3d136da",
 "leak-comma":"e470590053cb913bece04301ba6d0d2c98c07eff94f53b39a9e7355fc70ccbfb",
 diode:"b44d08a54394dfad855d0b0eac7074146cf48ecb27e52910eb721b3663ce24ae",
 schottky:"e14b7c254f5f86885a8d1e71c1a89e7fb37bb583eafc8cce1c44bd9045e765d1",
 wide:"9bac6d8795c4bf457f5096aa64240c7b309d3dec3d11d45c0a9daad6900f3174",
 "wide-comma":"c188d96257a16f8b24e9fcab474a1569573077c5ac8c90df172a59cc8492d395",
 reverse:"8d155e0100d841f2d8ebeb7de6677ec683285f9a6dfd588b92bdc11be328769c",
 npn:"2fa8d1b352c69fc3680cf8b741d1a6e1b263986bf7440c96f53ed89b39db97ec",
 pnp:"d778530a3f2add1dbb503a467e947154b2eb1c5a26a423860471d973904722a2",
 dual:"aa6d002fcb396c296e4b1fe2f9d6357195fea3b4ef3af1836a57a72b47460f25",
 l:"03cedf19032bf3ed6dd666c9d588a4ab82e4f2e2ee379fea39c70497c99497ce",
 "l-comma":"8489815decbef5594b073d131c64179b81323c577fa906cb1881f100d6281762",
 pot:"7b4f55ad62bf671926203b37d4e178717380a6e98ab66ae2e49299b38f4ae5b8",
 "pot-comma":"3acc9445962afdd3abad4d08ae7297e306d6d23db37a7f35f4dbb413bc2edcae",
 pot1:"84cf7eb209bd0c3fbb7900368a30ccecc339bae78ee8f103c669f84f54428f5c",
 "pot1-comma":"4f16f767c3e10e9a7f258be8dc091b4ae11887b749147b72baef3e428f4806d5",
 pot3:"35b2e44a16a441940080b535c9e85bbb4694336abafcf69aafd2e29a53974154",
 "pot3-comma":"f6f2d324a81f8f84f95f6eb99fb9f138a98e0ddfdd7e39f2a9e219880289e925",
 "pot-wide":"c81e880827b12be40a2a030fb5bd65741b8e8c595029bd475029a6c754c19cfa",
 "pot-wide-comma":"6be461b6f4a68fb81d5868f7feef875ce687617e1a2d01e564421ee17d87281e",
 "pot-round":"965f7007044fd6f5e8de980696a298d13b0f7f58ef93804c3d9e66005725435a",
 "pot-round-comma":"7b499be925c32f6e32fc0bc55f1e8c4fd402eb2b8e4d76df7e01853751cc4a7a",
 "pot-low":"33a7e1d9f512299fa5c73011261c5c359f080f8c380c0268266b4a8fefeb5938",
 "pot-low-comma":"20215c66a7895e6d7b6df8ba32b44ddcfb3cdb449dec8d93ff55248e959969be",
 esr:"d808a90edf0d0dc173e1ca3132ada5fbf7144d331890f24b0bb587aad4407a4c",
 "esr-comma":"4439bff2e2ec1a89c4d7b85459a4bd80dee49f461996f41a0a0a019055cee624",
 ecap:"75110a13275fd8494b315643b6e784bcc174ebf520aa78fdda2db3419ba51e81",
 npnd:"4bee6d6e9cf788bf6d31540a1949a6d96f04e2d797ac3b949c53f0076ccd16cb",
 clamp:"0183b09560afcef8d188ffac3e0b5464be19c6611cd783e715933e0df0c70036",
 nmos:"abb667d5cdb1d72ae5d04cae8f06072cda951945c67562c31f033f9e4bb23df9",
 "nmos-comma":"b5baffe6b8b5c0eeffbc08968132c6a913f500e11f50b892899c2567b1146d70",
 pmos:"a4f9ef70bdc2ab889df8246d66f48ccbe85e2eb12e688f8f122e8e89be2da6a9",
 "pmos-comma":"b5edd2091f95a1a6e3215d6d94359b4f5d39d2ef1ad7900f63c80b064eadaeed",
 depl:"b8195293aa0adae310fdc2ba97b00928b0251dea959bcf34b90377befe400bd3",
 "depl-comma":"c9cda6bb0f07b897649c982cfb11b693225afc76f6200999e0ca8a38d5d7886f",
 idss:"75bd398dbb0c088c3efc7baaaa579ee59eae7bba3198664a330598a513da4d70",
 "idss-comma":"5cf410ec95970ca69c3fdcceca7f5aa6dc6b365b80c1460b644582bfd253fcd4",
 jfet:"ee9d3254211778710f5858e8081af45095910a8da3c211e4ed5e21aef67bdb4a",
 symfet:"c105ea25558c99653203c4b6b35ed10e928f99a37a2cc81902e85dc67cb289ee",
 igbt:"ea1feb932e0745c3eb7fb00e86737db28dcdb6cd6b1d7db18f7d1f95ed11a914",
 scr:"cbad02cb47f110e8b214cdfcf1a608ae1baca1a26f17ba40dbadbb5bc85b0d20",
 triac:"c927cb4a69df4a4b2ba38d16439fc2f5e8ec3347c39c28db398bb576b2084228",
 put:"0d35428552b5234f5c9112bdcafb0098a9b86804f4bf9f38301cad494c319ce7",
 ujt:"f2e325930ac53476422a23aab76532dcef4eccb798d3c6771f9d9f0c724c4fea",
 loss:"7d9bf567de975873aeb8cf810609b8ff784b7ead5b7e66c5221f6fe2d3d136da",
 "loss-comma":"e470590053cb913bece04301ba6d0d2c98c07eff94f53b39a9e7355fc70ccbfb",
 "monitor-r":"1e75de0e44bc6c2b4d44f5f5454621bbf097bed98fd666f269c3baa7c3b5bf21",
 "monitor-l":"7f572e5b880f236fc674b9e3c233ca3cc9be1b17af1f81de5fb471f48f7fe379",
 "monitor-l-comma":"7262b5b9e3e57c21edeeb57ddc911d701f413c1ebe4ba8893a440b259b44d17e",
 "monitor-cap":"f260bd3a6eeedb09e09245a016119e94356a3153e4aa78dd4420a7948577f6db",
 "monitor-cap-comma":"be68d6eab78b2e3a048594a4bafba83783fdd9bf59638eb00897b7a39c7804f1",
 "monitor-none":"891c6b4cd74c788b4b5965de47811de488fa9d6d93b0749ad7cef256359e1e80",
 "cap-comma":"0a374c72b8fd993415f7b24ed6807592af92e1eb423b37166b543a1dbe807970",
 "ecap-comma":"7cd0f50e6c6f49bf107650c583787b853950301387e5ea8f72a78312888d85d2",
 "r-ru":"d10615800f430e4a3beefe8a272f516331e43cab421d582673e65f25547ce9ef",
 "r13-ru":"39909fb941de3c0a78ca2c688e9b0c6c8e995a3a0c8d6d8f252324be13404277",
 "r23-ru":"e4d5eaea3dab66908d8d20b741a270f1a7c88fead41529202dd82b1c2dbd8622",
 "cap-ru":"510df7f8d87283fbdbcea45d07485d606cc12054d3745c0300f88f4bbe8c72ee",
 "cap-comma-ru":"bff7cd84dccfe1d59d9f6dc657d5fae71de5874d6f29487d76f1547a236e9b67",
 "glyph-ru":"7b77f3264a17a211e885e33e4ab6e75ec595ef3494fe33deec117016cdbf51af",
 "glyph-comma-ru":"135d768b46916df8fce365bf4b89894efbfe10dcfb99a80f4120106be3060491",
 "leak-ru":"a9a7196b89a26c06ec24f34dd739420453b3a49995ff7a377d10dc0d7618b182",
 "leak-comma-ru":"c56bb390390f67ec2f1fec49d2f8d162ba702676c94266a0b8a53bd1f3817512",
 "diode-ru":"7ec376510f44bed8962eb30a2983fdc87b05f05bc2f7a5537119a0265041aa69",
 "schottky-ru":"9ab9beee774c610da4ade6d7fd7c895a1c884fb31ca5c12f2ed632aa7f05ee6e",
 "wide-ru":"18dc690d15e19c7d29aef0451ea8b929d0f7f36dce98800b1828824ec865abdb",
 "wide-comma-ru":"0b170c9a51f3e09dd98a88dee962a4559b0d3f443d846fb45a7dab7d86d64b15",
 "reverse-ru":"ad65bfbf8279268dc70c6216ae889d225d02d0176c824cb9bbbaf961eae3e568",
 "dual-ru":"7d404bc6c61ddb2bf36cc1ba8ba3f71fbc808f3155bb936ab5f0f5a433f3a7f2",
 "l-ru":"627b1265adb226cc97d06b77a0355cbde2253ba214888b60efe40c1ea75182b7",
 "l-comma-ru":"3378ceb89dfef0faf65a159f4095de66d8ded9acfa53dad5a315e619af8852ff",
 "pot-ru":"e4451602c47524b0657275109b6d158714fa5c88bb2c2f63930c806ea06fd101",
 "pot-comma-ru":"a4289e0b1cff11b71f04586d2e4a64b3f7e87d8b64ff73fa2e197acb92ac1ee9",
 "pot1-ru":"a643ebd3363e12566aec997b03069d59751d19ffa3779239bd1097cc5a098dfb",
 "pot1-comma-ru":"69cffccda2c2d560458c9e30b718233345644e79786f8b6fa3b3c41c97b7bab1",
 "pot3-ru":"1f36a8d1bbd79d5f4a84e5e55b84eac163b247e8902960c0d881b477c185826a",
 "pot3-comma-ru":"b7476a71b06a4092b6204c89a71ebf38ddfea11e9aad56af3daa71a87280cab3",
 "pot-wide-ru":"dd42fa4b44d5fabcbaa3ff42a2c6de67f06d0846b3f848d1539ef147132cc8ef",
 "pot-wide-comma-ru":"f88023ba1aff577167361cdabff996ab199bbecb0d27b238c3c1cae64fd0badf",
 "pot-round-ru":"b70a59fb806d95329f03a2b614f3af7904e13cde4dfbb493859ad7ba7e116e5c",
 "pot-round-comma-ru":"ba7de79d7f881a3b1e3c9bd2635b94e866bdff72170294aeb35e1ac394e432aa",
 "pot-low-ru":"ad35fabecf48e9ec683e00ca1fbe0ebdb100cb09001570cfa8f156f3108220f4",
 "pot-low-comma-ru":"b8b2235dbdcd92a13d94ebd4455afff2a937496538ca72dddbf574a901f56a46",
 "esr-ru":"1fff79c1fce7ba7ae2d10f4b8baf5590b0893c3a04d2412bc0bda55f220ba966",
 "esr-comma-ru":"e16abfa07937a0ba85e608dee0fba614d8d459404d3374568a1c7e1405d24538",
 "ecap-ru":"e607522e30d406fb9099671654830a52008bf8285005a0ea0c1bd764fe8c6791",
 "ecap-comma-ru":"09e03342da6d1ab3aa78789996eaff877e14e75e879c5bfdf6d5c2a58824c113",
 "jfet-ru":"d6c4d59417c14a9f0d0ad3904a632c7caf0387bd9f03f30786dc02b79a3c6c08",
 "symfet-ru":"2eaebd45a7f250c2d02bb238e3caf6fe6265a9153084ea1fe1cffe37e27c7294",
 "scr-ru":"e0817a36b5a7b0e1896f3b39918ad543ba1ee3a313e761132a5399e92d4a02c8",
 "triac-ru":"916515fa23007080ad154dc5ddaf6bfd46b365c3d5071400b69fa92d23092f00",
 "loss-ru":"a9a7196b89a26c06ec24f34dd739420453b3a49995ff7a377d10dc0d7618b182",
 "loss-comma-ru":"c56bb390390f67ec2f1fec49d2f8d162ba702676c94266a0b8a53bd1f3817512",
 "monitor-r-ru":"c90cc78f38d366c782225398a0f2a9aaca76b00e49e15a6ea9dc199b03b8aefc",
 "monitor-l-ru":"62a7aeba0da1a0d09f2afe7fdb4cd7082a06e8981a747ad5d2472d7fd07db1e9",
 "monitor-l-comma-ru":"1dd4a4bfcaefd560d29c7d2fb08aca212dab87b81813dc8b484093c6777913fc",
 "monitor-cap-ru":"7871c7f494988ed5165b6b9acce785fa6edad7594aee4a06df66ec59720ff6db",
 "monitor-cap-comma-ru":"8c808270e955c721e616d5a868fd3832f41837fea13199a9d95f20db86e6b457",
 "monitor-none-ru":"6aa5f467d549d71ea9720ae3a819bca25478be48605b56942cdf60458f060317",
 "unit-ru":"7b77f3264a17a211e885e33e4ab6e75ec595ef3494fe33deec117016cdbf51af",
 "unit-comma-ru":"135d768b46916df8fce365bf4b89894efbfe10dcfb99a80f4120106be3060491",
 unit:"74e3bcbf9b34bba50de43205c9fb22f4f5e82ce79d04fe6e9793945cfb6ebbb7",
 "unit-comma":"e0f8527ca24d176cb97dd0df81aa08353ecb85d09b27683d843cf50f31a63a3e",
 "loss-only":"ebd8affa95ee9b429a64c8e3f5d07fb9ec6bc39a1587d41be0852dbb3711d640",
 "loss-only-comma":"8af30540c535f6d886a64eb3326f8c5f856943361701f8ffb22899bb570e5d5e",
 "loss-only-ru":"4023ebbc4a95292e4e46a63b4d02ea2030dbd75970b3abd5c0ca86a170a5d054",
 "loss-only-comma-ru":"054333c3322ad2c740f2aadd45f7e0d854486f117c92d2b19e0a7ec438fa4a18",
},
doubled:{
 r:"464ef116b5b567f8a0d00478397c5c5206320d7f0b23722e00d3d9a8a4d4abd8",
 r13:"27ea43ae024881ec5cfbcac8a3d25611545246bfceaf13e0d2b92846d4ff8b99",
 r23:"516c28552ddbac71e9689b45c1a3f399fd6d22bf8fe2319afdcf706d19754056",
 cap:"b438e635e39b44b440ee803ecc81668371d8985f9ffa010341267eaf1355b2c2",
 glyph:"717332ce87f8e61a16f8ee8f02e247cb7cde8caba27a779eb653f4045d39d8a7",
 "glyph-comma":"e9dcc856f747e3e6d0cb7db92071d770c20652b1a2bc2eed60228e61d3df867c",
 leak:"8186df3b9ccd3e9dd18df417f507f49eb2587cd5bcdfcc13cfe2d0290ccecf24",
 "leak-comma":"53f6e7ec760acff40f1384af013d0f8ed7fb99ed04fee5d014e782877da024ac",
 diode:"c90248fe63298e7532d36ddda47d9b20fc2b8e5f9acd6eb175d7c3f51d739a6a",
 schottky:"fb02eac3215e12ab102192d47372c1b18e57c74d20cf0ddb027d114aa35ea372",
 wide:"0d59de0211fde030e9fc80a93132781f44d3441325eeb08c01e9e877018ab46f",
 "wide-comma":"3c3777bdd8c5dd90284dfdeb3618843e25d73674b85edd08da9df7fe43011497",
 reverse:"203c79a3c654e0d0c6fc179a33c0208b2b1f3bf5d4ba3939104ddaac4d131bb0",
 npn:"0c9be340cc82a1474cccc1f070e054e0191c6c483cff1c83c183ec5809104fbc",
 pnp:"3f74608e1b0b71f66813f0d0db708fba039c5af732b851fa1cd17e6b46e07bd8",
 dual:"99e95d3277d100a2c8fd1469e1c4bd9f51f98e78a5e08812bc51e82191e881f7",
 l:"4a2e94f9ab1b9a22b5ec0e7a2e03489677d015ecc9fea34acb0a2210cb0faeac",
 "l-comma":"560c624a9635714c185f69cce1135889a59929fa64b3b83420c804f4a01ef2b1",
 pot:"8acdf77c947c50c7631bae1f5b0ff179ac1e2f77f234665211fd29cffb787c48",
 "pot-comma":"a8ae9ba119fb3260c03722f315c6ab7e15eafdb74b43bc9f500c42f1903f8fbf",
 pot1:"b568249272ff091afdef1a4f01a60d9394b9f9e4bf714d8f76e4d7f6df431ce9",
 "pot1-comma":"d11c652a2285c3c107eb4b77e8f7df922d36f0bca2d413f1a8a9d8a5ee60da0c",
 pot3:"3aae1e045b604989f8e35b64760d48ac9d6a186070ec3eb99ed3b9a90695d368",
 "pot3-comma":"54053c17a4152f7a6c92cdf3b64a0bb45e32545c43d5b6420e0fc3ef3bd5609c",
 "pot-wide":"07a9afe3e037545e7df2cf78ba60de24a9b4f8afb26686b5fc8c50d7cf135657",
 "pot-wide-comma":"acae73481c27191f1a98d00d492bdfec5b1e733ebbc4632fd1d8c00cc9169da5",
 "pot-round":"b349c8ee321cfa8c08662c0e0382108d7ce9c7d56195e12abab866f2548b1c16",
 "pot-round-comma":"128ced75d656a8ba8a04a7c0d9d64aeba58e69cdea8b58901078df82d71e4d79",
 "pot-low":"0330101da32cc27323743a896bda93381eff91f65a91d158a73a7852d8c7ea2b",
 "pot-low-comma":"42c6770405dfe0b74e54a45cba2e98baa22343b0ed059f49a8b0bff383ab777e",
 esr:"5d4d6141d11a0a38fd96a3fa1a9a3ecfbecd6420cb81d702c762b7a3db0a4e1f",
 "esr-comma":"094762201742553eca2c57d1f947e0c2bfa71c62a941b82b559faf5b520df1c6",
 ecap:"c12dcd63e74231101381c2cf1adae57549722284e92107714b58b838e972077e",
 npnd:"7a23fd5315c98d751ad5e245d8f34f1b8f5c85769f61c851e9f0618938fac688",
 clamp:"ba57c9950c5937e4699037a4c8e0e76e477e25e30fe75dfaf0495a9752434677",
 nmos:"1aedc31546838eab37cda45b10c3815b74b98c346e8f18ef48ec69fd2381b641",
 "nmos-comma":"12596233186718d89799e1331dfd2f3395fdb8166edc3e4ee0ee57691bb3f266",
 pmos:"d229911e64ea9f41ac95307e667f39ff1646270adb4c22ce1ed30de57c3b5d81",
 "pmos-comma":"c32773e665c3fc465757142e94a5e506f31458736407414a98f40f011be3d7a0",
 depl:"71786b551419698e18b453444281381a5cce7b9eb545f723e3ccac35037dc4b3",
 "depl-comma":"1a6973eba80ca181b0db4b6bc829a6ed19ba954526736a3fd8934909558ff2c3",
 idss:"d8022a814c45af1984a7f5f4e6cf7a1ce3b6ed7b8fe5fe3785191397c93ee630",
 "idss-comma":"409fde2042ee120da071be7f397a70c42fa6aa3141cc220c2d4c8182d4f36141",
 jfet:"55a9f9caa4d816779e6f03a4ed296653385af3ac40ffe823311c872d14a247d2",
 symfet:"eacd7e11733e49e32868986065c60a98f40043ae65600402a32a62579c4be7b3",
 igbt:"9c9d9dbf6279626e47bfd503673355e05cdf0e4cea8c1d370a8f6c077aab01d9",
 scr:"000fe3054b01730a11cd6de6b7defacdb80bf7af45922a2bb2c460e57e77b724",
 triac:"32f4de98ce07ec48b1cfd0bb81bc8d80bcbf726212539b231d7a70b262226e02",
 put:"121ca5d08ea233ffa6f62f1470ad709d4f11d6e031d427b8d08638d085326be4",
 ujt:"422321c76de22e332e205be67862ea16ca48dca76145b93fa33c15d2e21a0023",
 loss:"8186df3b9ccd3e9dd18df417f507f49eb2587cd5bcdfcc13cfe2d0290ccecf24",
 "loss-comma":"53f6e7ec760acff40f1384af013d0f8ed7fb99ed04fee5d014e782877da024ac",
 "monitor-r":"2235df4aacbe2508dbc8307c6adb9460122a788efe51f1ffd003f86e7dcf711f",
 "monitor-l":"bfcc2b5157aa9aa69e1ca2974591549688e82590db9d7291abcf62ee6c06ad5f",
 "monitor-l-comma":"1c3dae8a8ece80ca38dab338f4582b59dbba914ec1752e40356a2afd918db550",
 "monitor-cap":"65ec895b6096bf0f1a446c897d14d717f653bf56a4783281baaafdef4fedffc7",
 "monitor-cap-comma":"427317bb3ad2b173764809a4e517f0487ea52057b216a723654976a9e9cb9740",
 "monitor-none":"d5934dc8269f66f299ddd5c694549ddeff90afc9dc74392feaa7dff68abd703a",
 "cap-comma":"5593edbe787eeede05e2e1060c3c898d97a2c5a678a91b7550c8707b7a708db8",
 "ecap-comma":"05fdf99e02f9f101d9370a560bbed6ac620ecda0431317cd3b6936977d48e81f",
 "r-ru":"971df3ea0d1b03b36f9d76c33e9bda287f625abba4d989db743ef1a2e0194982",
 "r13-ru":"530ba473f63bfe42e14081f3fb821344357f7510cc2d6475d333d773be9c03c2",
 "r23-ru":"fb8fb55fef2550d8b70f722922a57bb939e3f193b0fc792a6339a0d27ed4b301",
 "cap-ru":"46197330501bae2e5ea85f57679483c8e157321d91b59a0849a3a4f1aadb2eb3",
 "cap-comma-ru":"b62119aa3cd950839fe101a8f99791415398b8b217b7280d5f03fcd805eac515",
 "glyph-ru":"802cd8dd0432c348bb017a841dcc7361dfaa2174725f626e034719d7f2b83c22",
 "glyph-comma-ru":"6f0d25128d984b01f16c204289d1c4c57d9967144c5c770722657c9b865d9682",
 "leak-ru":"6d50b14933c151f04762dd604bce9e9e0f5a3adbf2ca9d524ee11a487df2512f",
 "leak-comma-ru":"15791900b367fb3b960aaac0110c6a616b4adcd210bfe825a07cbc8c4de2103c",
 "diode-ru":"ecea37006867207e42a3f0053c62d9f33c73b420e4dea5f45abaacd9e2aa9add",
 "schottky-ru":"044fb9e6b11c1d0bd653e893588760097e75f9e73ab5d015969227de6999593e",
 "wide-ru":"387ed85133b60f6cd4bb2760daf36abfc87dd487ad1479d65c9aa8117527080b",
 "wide-comma-ru":"469daa6ddbc2dbb5146df54536e4217850930a33bb453485ede1c8b3032b62bf",
 "reverse-ru":"fc5b99d2300a32042822ae6bef12d7511f1b277d4c7f9df0b24a335c59c8a366",
 "dual-ru":"a3fc72fcd2a229673e995e43363f962683d113382f11db3fd3431c90a573934f",
 "l-ru":"4c63d5e2b0082911723c27915295ba43d087ef8b731f57397aa7024f804d0dbb",
 "l-comma-ru":"ea5f1cef5bf8f5181e2bc4dff5f2aebd8cfbebe2d1725eb02009008a3f5afc2b",
 "pot-ru":"d032e84ce3241a897d7bc3591a443c267def49bf0996ded18e2ead4372899550",
 "pot-comma-ru":"3224799e8208ebb6d734683fdf5dec68cea6c3beb56c4fe5ebd2e7d045806ecd",
 "pot1-ru":"17ca6780c0bb2ac03d07e666dd6b60bab5f6d812ffb570dc5c10a5b11bb93df0",
 "pot1-comma-ru":"8819cf7e2b2cf81d4e40794875308df122a98906750b53c3cdcac5d75a950954",
 "pot3-ru":"5871b53d3c7205c8771fd439bac72e6979455d2ae534e70cae880c1bc8338048",
 "pot3-comma-ru":"f3de1f1768677b8db6578a10e8cd865445ab5c81031ca359472a71f3c35d85ca",
 "pot-wide-ru":"585d9e479327316f2e230e466689338cbba75299f9737194510b5ed0db5620f8",
 "pot-wide-comma-ru":"d0e5df18ad47ee057f6cb4a0dae6be2017df70dd879860ee26fe3213d531b04a",
 "pot-round-ru":"60ddb7652739eee6253161be3c4c64e8209eb7275ac3f8ca753c192d8df28450",
 "pot-round-comma-ru":"19b81d8dc6e399c221d2fa85dd123648979fde6d831be3dfcedb665d1a01853f",
 "pot-low-ru":"b7c88fe4044561f57666f6c095febec00062d2b96736876afe01746495030c15",
 "pot-low-comma-ru":"992a3298c776a18ad169f90f3762b6a5a42a40cf03fcd62550125895a51870d7",
 "esr-ru":"93c05ad57b2eb58a307747762774c0bd1479e0c32461e949c211a68e7272e7f3",
 "esr-comma-ru":"615d5814c4dc0a6e62d51294d7d2c3ce6e35d9f3daae962ec8d53d5cd6a804da",
 "ecap-ru":"5570bda2551c562f9faa065d625736d0f2d83a14832d8a562ab5b821ed183e5e",
 "ecap-comma-ru":"3a4ec92561eaa2c2ecff46e80b77f8cd45f500efa7145041a016e58fff60173d",
 "jfet-ru":"56a0fa3747458c90b09bb4b451a5f705e0498deae67631d4bfaf84d2dc078856",
 "symfet-ru":"0a58654840649bd8fa91fa4adf9d134e4d57e6153472ffc3692672e216412c00",
 "scr-ru":"2a62cb6a17b4a4e0b93bf5d55352d8f5dda2750363c748b5493b4ce7e28bdb16",
 "triac-ru":"9ffd9b169f211a08122e1700b652295207ff4acfed1955a4739095f257ffdd44",
 "loss-ru":"6d50b14933c151f04762dd604bce9e9e0f5a3adbf2ca9d524ee11a487df2512f",
 "loss-comma-ru":"15791900b367fb3b960aaac0110c6a616b4adcd210bfe825a07cbc8c4de2103c",
 "monitor-r-ru":"2fc9c10dcba5bf7b12c6a64f58a20cbaee416281eac450540aef7d72865715a0",
 "monitor-l-ru":"4fcb38a65b3a5bd0197103eb701f7a1de7fb70f166d963b1d517d7b6e6375bef",
 "monitor-l-comma-ru":"bceb22804b7f54e40d6e147ea41fc1c648e948f397592f6ddc2e604052b41f66",
 "monitor-cap-ru":"f36232c27551c65541092884168a1e8c4d6e066a3a057d01ae98f24c78dacc90",
 "monitor-cap-comma-ru":"9282b9363a2985a3a0297da79bdd7245467a4a4a6f3a274484e8b240443a5deb",
 "monitor-none-ru":"7cf06e6bef64ab550a21e2bcba6f1138743ba9c446d16a9d1ac54c342b296d47",
 "unit-ru":"802cd8dd0432c348bb017a841dcc7361dfaa2174725f626e034719d7f2b83c22",
 "unit-comma-ru":"6f0d25128d984b01f16c204289d1c4c57d9967144c5c770722657c9b865d9682",
 unit:"717332ce87f8e61a16f8ee8f02e247cb7cde8caba27a779eb653f4045d39d8a7",
 "unit-comma":"e9dcc856f747e3e6d0cb7db92071d770c20652b1a2bc2eed60228e61d3df867c",
 "loss-only":"632c5620dc87f4aaeb15746e9123b36a1a1641960bf710a43c8ae63f68933a55",
 "loss-only-comma":"a6fc4ea19358b00362dda9e36a47450c7ba4a47bcf333258b93c2ac9a8d061b4",
 "loss-only-ru":"8e250b40c0a7d92995bce12611e782233c476872303d058ca23dd973a66b3ed2",
 "loss-only-comma-ru":"d81f44007b37bb325e18e92222b8eb2b937e49e7ede72fe94d0dfb0c0a535067",
},
};
for(const [digits,screens] of Object.entries(OTHER_DIGITS))
 assert.deepEqual(Object.keys(screens),Object.keys(OTHER_DIGITS.rounded),"other screens for the "+digits+" digits");
Object.assign(SCREENS,OTHER_DIGITS[DIGITS]);
let released=false,start=0,off=0,runs=0;
// The battery is low from the start or, with "drained", once a result is shown.
// Other modes check the screens before that.
const DRAINED=mode==="drained",LOW_BATTERY=DRAINED||mode==="low";
function screenshot(name){
 let pic=Buffer.alloc(128*64);
 for(let y=0;y<64;y++)for(let x=0;x<128;x++)pic[y*128+x]=display[(y>>3)*132+x]&(1<<(y%8))?0:255;
 fs.writeFileSync(name+'.pgm',Buffer.concat([Buffer.from('P5\n128 64\n255\n'),pic]));
 // Remove the expected label pixel by pixel. Any difference still changes the hash.
 if(name==="boot"){
  const label=fs.readFileSync("build-version.inc","ascii").match(/"([^"]+)"/)[1];
  assert(label.length<=16);
  const font=sym.FontData+(/^#define UI_BATTERY\b/m.test(CONFIG)?16:12)*8;
  for(let i=0;i<label.length;i++)for(let x=0;x<7;x++){
   const bits=flash[font+(label.charCodeAt(i)-32)*7+x];
   for(let y=0;y<8;y++)if(bits&(1<<y))pic[(50+y)*128+65-4*label.length+8*i+x]^=255;
  }
 }
 return crypto.createHash('sha256').update(pic).digest('hex');
}
// Adjustment, started from the menu in "adjust" mode, and what it asks for
const ADJUST=RUSSIAN?win("Корректировка"):"Adjustment";
const SHORT=(RUSSIAN?["Замкните","Разомкните","контакты 1-2-3!"].map(win):["Create","Remove","Short Circuit!"]);
// Screens without a decimal point are the same with UI_COMMA.
const comma=name=>name+(COMMA&&Object.hasOwn(SCREENS,name+"-comma")?"-comma":"");
// Screens without russian text are the same as in English.
const language=(name,russian=RUSSIAN)=>name+(russian&&Object.hasOwn(SCREENS,name+"-ru")?"-ru":"");
function checkScreen(name,russian){
 const hash=screenshot(name);
 assert.equal(hash,SCREENS[language(comma(name),russian)],name+".pgm has changed");
}
// Functions to call at an address of the program, which is counted in words.
// It's looked up for every instruction, and an array is faster than a Map.
const hooks=new Array(0x4000).fill(null);
const address=name=>{const i=sym[name]/2;assert(i>0&&i in hooks,name);return i};
function entry(name,fn){hooks[address(name)]=fn}
function skip(value){cpu.pc=RET/2;if(value!==undefined){d[24]=value&255;d[25]=value>>8}}
for (let f of ['CheckProbes','MeasureCap'])entry(f,()=>{
 // the first run shows the battery, then a note while looking for capacitors
 if(LOW_BATTERY)return skip();
 // with the voltage it's the usual screen
 const battery=probing==="-voltage"?"":probing||(LASTLINE?"-none":"");
 if(!runs)checkScreen("probing"+battery);else if(runs===1&&!start&&f==='MeasureCap'&&[0,10].includes(d[sym.Check])){
  checkScreen("probing-cap"+battery);
  if(probing){console.log("Probing screens OK:",mode);process.exit()}
 }
 skip()});
let copied=""; // what UI_SERIAL_COPY sends
if("Display_Serial_On" in sym){
 entry('Display_Serial_On',()=>{copied=""});
 entry('Serial_Char',()=>{copied+=String.fromCharCode(d[24])});
 entry('Serial_NewLine',()=>{copied+="\n"});
}
let drawn=null,menu=false; // text written after the result screen is chosen
const failed=()=>write('Check',1,1,...d.slice(sym.Check+2,sym.Check+6),2,...u16(765)); // probe 3
entry('DischargeProbes',()=>{if(fixtures==='battery'&&!runs){failed();runs++;drawn=""}skip()});
// 1 Ohm and a possible PUT (35) are found before discharging fails
if(fixtures==='residual')entry('CheckProbes',()=>{
 write('Check',0,0,0,35,1,0);write('Resistors',1,0,-2,...u32(100));failed();drawn="";skip()});
entry('SemiPinDesignators',()=>{sample();runs++});
entry('MeasureInductor',()=>{write("Inductor",-7,...u32(3312));skip(fixtures=='l'?1:0)});
entry('GetLeakageCurrent',()=>{d.set(fixtures==='wide'?[...u32(1234),-8]:[...u32(LOW?1030:0),-9],sym.Semi+17);skip()});
entry('MeasureESR',()=>{if(fixtures==='discharge'){failed();skip(65535)}else skip({ecap:139,esr:1234}[fixtures]??37)});
entry(DIGITS==='terminus'?'charIndex':'smallIndex',()=>{const list=DIGITS==='terminus'?d[22]|d[23]<<8:sym.SmallChars;
 assert(["glyph","unit"].includes(fixtures)||flash.subarray(list,flash.indexOf(0,list)).includes(d[24]),"No bitmap for character "+d[24])});
// In continuous mode without a component, the tester turns off after CYCLE_MAX attempts.
// It says so on the last one by asking for TEST. With 255 it never turns off.
const setting=name=>+fs.readFileSync("config.h","latin1").match(RegExp("^#define "+name+" +(\\d+)","m"))[1];
const CYCLE_MAX=setting("CYCLE_MAX"),CYCLES=fixtures==="none"&&mode==="continuous";
const LAST=!CYCLES?1:CYCLE_MAX===255?7:Math.max(CYCLE_MAX,1); // it stops after one more
const retry=()=>mode==="continuous"&&(CYCLE_MAX===255||runs<CYCLE_MAX);
const noneScreen=()=>"none"+(retry()?"-continuous":"");
let captured; // before it's prepared for the card
entry('T4_Finish',()=>{if(runs)drawn??="";captured=Buffer.from(d.slice(sym.lines,sym.lines+8*17)).toString('latin1')});
entry('LCD_CharPos',()=>{if(drawn!==null)drawn+="|"});
entry('LCD_Char',()=>{if(drawn!==null)drawn+=String.fromCharCode(d[24])});
entry('MainMenu',()=>{menu=true});
entry('TestKey',()=>{
 if(!runs)return;
 if(DRAINED&&!start){start=cpu.cycles;adc.channelValues[5]=LOW_VOLTAGE}
 if(LOW_BATTERY)return;
 if(!start){start=cpu.cycles;const hash=screenshot(fixtures);
 // more lines than fit on a card, and errors, are shown as text
 const text=["discharge","battery","residual","norm","prefix","label","vth"].includes(fixtures)||fixtures==="loss"&&LOSS||POT&&!POT[1];
 assert.equal(d[sym.cardShown],text?0:1);
 assert.equal(d[sym.Cfg]&1,["continuous","defaults"].includes(mode)?0:1);
 const ink=(x,y)=>!!(display[(y>>3)*132+x]&(1<<(y&7)));
 if(!text)assert.equal(display[0]===255&&display[127]===255,fixtures!=="none"); // title bar
 if(fixtures==="none"){ // symbol, text, button, line and how to open the menu
   const columns=y=>Array.from({length:128},(_,x)=>x).filter(x=>ink(x,y));
   const range=(from,to)=>Array.from({length:to-from+1},(_,i)=>from+i);
   assert.deepEqual(columns(9).filter(x=>x<51||x>76),[...range(37,50),...range(77,90)]);
   assert.deepEqual(columns(34),retry()?[]:RUSSIAN?range(78,113):range(70,105));
   assert.deepEqual(columns(49),range(36,91));
   assert(columns(58).length>0);
 }
 if(!text)for(let y=10;y<64;y++)assert(!ink(127,y),"Line "+y+" is cut off");
 // rows between the main value, two lines of other values and the symbol
 for(const y of {schottky:[25,34,43],wide:[25,34,43],esr:[27,36,45]}[fixtures]??[])
   for(let x=0;x<128;x++)assert(!ink(x,y),"No gap in line "+y);
 if(POT&&!text){ // a pointer below the end of the filled part of the bar
   const x=19+(POT[2]*233>>8);
   for(let i=17;i<=111;i++){
     assert.equal(ink(i,50),i===x);
     assert.equal(ink(i,45),i===17||i===111||i>18&&i<=x);
   }
 }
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
 // only the battery status of the probing screen is left if discharging fails, or if
 // a result such as three resistors doesn't use a card
 rows=["battery","residual"].includes(fixtures)||POT&&text?[]:rows.filter(Boolean);
 console.log(fixtures,rows,d[sym.cardShown],start/8e6);
 assert.deepEqual(rows,EXPECTED[fixtures].map(decimal));
 if(POT||fixtures==="r"){
  // the resistors it uses: the two smaller ones of three
  const all=POT?POT[0].map(([a,b,scale,value])=>value*10**scale):[0];
  const found=all.map((_,i)=>i).filter(i=>all.length<3||i!==all.indexOf(Math.max(...all)));
  // UI_SERIAL_COMMANDS has pointers to them for the remote commands.
  if("Info" in sym){
   assert.equal(d[sym.Info],found.length);
   assert.deepEqual([3,5].map(i=>d[sym.Info+i]|d[sym.Info+i+1]<<8),[0,1].map(i=>i in found?sym.Resistors+7*found[i]:0));
  }
  // UI_SERIAL_COPY sends the pins and both readings in the order of these resistors.
  if("Display_Serial_On" in sym&&POT?.[1]){
   const [r1,r2]=found.map(i=>POT[0][i].slice(0,2)),pin=r1.find(p=>r2.includes(p));
   const [a,b]=[r1,r2].map(r=>r[0]+r[1]-pin),readings=rows.slice(1);
   if(a>b)readings.reverse();
   assert.equal(copied,"\n"+[a,pin,b].map(p=>[P1,P2,P3][p]).join(RES)+"\n"+readings.join(" ")+"\n");
  }
 }
 if(text){
   console.log(drawn);
   for(const row of rows)assert(drawn.includes(row),row);
   if(POT)for(const row of {"pot-delta":[P1+RES+P3+RES+P2,"6667"+OHM+" 6667"+OHM],
     "pot-twice":[P1+RES+P2+RES+P1,"3312"+OHM+" 6740"+OHM],"pot-zero":["0.00"+OHM+" 0.00"+OHM]}[fixtures].map(decimal))assert(drawn.includes(row),row);
   else if(!["loss","norm","prefix","label","vth"].includes(fixtures))for(const row of [BATTERY,P3+": 765mV"])assert(drawn.includes(row),row);
 }
 const screen=language(CYCLES?noneScreen():comma(fixtures+(LOSS&&["loss","discharge"].includes(fixtures)?"-vloss":"")));
 assert(Object.hasOwn(SCREENS,screen),"No expected hash for "+screen+", its screen has "+hash);
 assert.equal(hash,SCREENS[screen],fixtures+".pgm has changed");
 }else if(CYCLES)checkScreen(noneScreen());
});
const TOOL=["monitor","adjust","language","esr-tool","pwm","ir","opto","selftest"].includes(mode); // from the menu
if(TOOL){
 let grid=[],x=1,y=1,keys=0,running=false,rounds=0;
 const row=n=>Array.from(grid[n]||[],c=>c||" ").join("").replace(/^ +| +$/g,"");
 entry('LCD_Clear',()=>{grid=[];x=y=1});
 entry('LCD_ClearLine',()=>{const n=d[24]||y;grid[n]=(grid[n]||[]).slice(0,d[24]?0:x)});
 entry('T4_Begin',()=>{grid.length=2}); // the card replaces all but the title
 const pos=hooks[address('LCD_CharPos')],char=hooks[address('LCD_Char')];
 entry('LCD_CharPos',()=>{pos();x=d[24];y=d[22]});
 entry('LCD_Char',()=>{char();(grid[y]??=[])[x++]=String.fromCharCode(d[24])});
 const rows=()=>[1,2,3,4,5,6,7,8].map(row).filter(Boolean);
 // A title and three values with their positions: labels start in column 2 of the lines
 // 3, 5 and 7, the last digits are in column 10 and the units start in column 11.
 // With UI_TEST_PAGEMODE the old title is only shown once, and all measurements of a
 // step stay below it, in millivolts, picofarads or hundredths of an ohm.
 let page=[];
 const checkValues=(title,values)=>{
  const lines=[1,2,3,4,5,6,7,8].map(n=>Array.from(grid[n]||[],c=>c||" ").join("").slice(1).trimEnd());
  if(PAGES){
   const old={T2:"T2 +Rl- 12 13 23",T3:"T3 +Rh- 12 13 23",A2:"A2 R0 12 13 23",A6:"A6 C0 12 13 23"}[title.slice(0,2)]||title;
   const plain=t=>{const n=t.split(" ")[1];return n==="150.0"?"15.00k":n.includes(".")?String(Math.round(n*100)):n};
   if(page[0]!==old)page=[old];
   page.push(values.map(plain).join(" "));
   assert.deepEqual(lines,[...page,...Array(8-page.length).fill("")].map(decimal));
   return;
  }
  const value=t=>{const [label,number,unit]=t.split(" ");return " "+label.padEnd(3)+number.padStart(6)+(unit||"")};
  assert.deepEqual(lines,[title,"",value(values[0]),"",value(values[1]),"",value(values[2]),""].map(decimal));
 };
 const item={adjust:ADJUST,monitor:TITLE,language:RUSSIAN?win("Язык"):"Language","esr-tool":"ESR",
  pwm:RUSSIAN?win("ШИМ"):"PWM",ir:RUSSIAN?win("ИК-приёмник"):"IR detector",opto:RUSSIAN?win("Оптрон"):"Opto Coupler",
  selftest:RUSSIAN?win("Самопроверка"):"Test"}[mode];
 const markedItem=()=>[2,3,4,5,6,7,8].map(row).find(t=>t[0]==="*");
 // Builds with other tools have other items.
 const checkMenu=russian=>{if(sym.Monitor_RCL&&!sym.ESR_Tool)checkScreen("menu",russian)};
 // Choose an item of the main menu. Returns false once it's running.
 const choose=()=>{
  if(running)return false;
  const marked=markedItem();
  if(!keys++)checkMenu();
  assert(marked&&keys<=40,item+" is in the menu");
  skip(marked.slice(1).trim()===item?2:1);
  return true;
 };
 entry('CheckResistor',()=>{if(running&&fixtures!=="cap")sample();skip()});
 entry('MeasureCap',()=>{
  if(running&&fixtures==="cap")sample();
  if(running&&fixtures==="battery"&&rounds<2)failed(); // the battery is removed later
  skip()});
 if(mode==="monitor")entry('Monitor_RCL',()=>{running=true});
 const result=hooks[address('TestKey')];
 entry('TestKey',()=>{
  if(!menu)return result();
  if(rounds>2){assert.equal(row(1).slice(-1),":");done=true;return} // back in the menu
  if(choose())return;
  if((d[24]|d[25]<<8)===5000)return skip(0); // it shows the probes first
  const screen=fixtures==="battery"&&rounds===2?"none":fixtures;
  const hash=screenshot("monitor-"+screen);
  assert.deepEqual([1,2,3].map(row).filter(Boolean),[TITLE,...MONITOR[screen].map(decimal)]);
  assert.equal(hash,SCREENS[language(comma("monitor-"+screen))],"monitor-"+screen+".pgm has changed");
  skip(++rounds>2?3:0); // two short presses end the monitor
 });
 if(mode==="esr-tool"){
  entry('ESR_Tool',()=>{running=true});
  entry('TestKey',()=>{if(!menu)result();else if(!choose())skip(1)});
  entry('MeasureCap',()=>{
   if(!running)return skip();
   assert.deepEqual([1,2].map(row),["ESR",RUSSIAN?win("Тестирование..."):"Probing..."]);
   done=true;
  });
 }
 if(mode==="language"){
  const before=Uint8Array.from(mem.memory);
  const list=["English",win("Русский")];
  let russian=RUSSIAN,chosen=0; // choose the same language first, then the other one
  entry('TestKey',()=>{
   if(!menu)return result();
   if(row(1)===(russian?win("Язык:"):"Language:")){
    const marked=markedItem();
    assert.deepEqual(rows().slice(1).map(t=>t.replace("*","")),list);
    if(marked==="*English")checkScreen("language",russian);
    const next=chosen?!RUSSIAN:RUSSIAN,found=marked==="*"+list[+next];
    if(found){russian=next;chosen++;keys=0}
    return skip(found?2:1);
   }
   if(chosen&&!keys){ // the main menu is shown again
    assert.equal(row(1),russian?win("Режим:"):"Select:");
    checkMenu(russian);
    before[sym.NV_Language]=+russian;
    assert.deepEqual(mem.memory,before); // the calibration is the same
    if(chosen===2)return done=true;
   }
   choose();
  });
 }
 const [portB,portC]=ports;
 if(mode==="pwm"){
  // Choose 1 kHz, then one short press, two long ones and two short ones.
  let ratio=0;
  const HERTZ=RUSSIAN?win("Гц"):"Hz";
  const steps=[1,2,2,3],ratios=[50,55,50,45];
  entry('PWM_Tool',()=>{running=true;assert.equal(d[24]|d[25]<<8,1000)});
  entry('ShortedProbes',()=>skip(0));
  entry('TestKey',()=>{
   if(!menu)return result();
   if(!running&&row(1)===item+":"){
    const chosen=markedItem()==="*1000"+HERTZ;
    if(chosen)checkScreen("pwm-frequency");
    return skip(chosen?2:1);
   }
   if(choose())return;
   if((d[24]|d[25]<<8)===5000){checkScreen("pwm-pins");return skip(0)}
   assert.deepEqual([1,2].map(row),[item+" 1000"+HERTZ,ratios[ratio]+"%"]);
   if(!ratio)checkScreen("pwm");
   // The timer drives probe 2 through 680 ohms, 1 and 3 are ground.
   const top=d[0x88]|d[0x89]<<8;
   assert.equal(8e6/2/top,1000);assert.equal(d[0x8a]|d[0x8b]<<8,top*ratios[ratio]/100);
   assert.deepEqual([d[0x24],d[0x27],d[0x28]],[4,5,0]);
   // It runs without prescaler in phase correct mode up to OCR1A, with OC1B as output.
   assert.deepEqual([d[0x80],d[0x81]],[0x23,0x11]);
   if(ratio===3)done=true;
   skip(steps[ratio++]);
  });
 }
 if(mode==="opto"){
  // Optocouplers with a transistor: LED from 1 to 2, emitter at 2, collector at 3.
  // ctr: current of the output / current of the LED, sat: lowest voltage of the output,
  // on, off: delays in us until the output is on and off, times: those on the screen,
  // If: expected current of the LED in uA. It's about 5 mA until the output is saturated,
  // between a CTR of 96 and 97 %, and then gets lower, so that no current gets high.
  // Each loop run is 0.875 us, up to about 220 us. "leaky" still conducts when the
  // times are measured. With a low CTR the collector's voltage doesn't get low enough
  // for a digital input, so there are no times. The two relays need 3 mA or stay on
  // after their LED went dark. They have no valid CTR. The last one isn't connected.
  const fast={ctr:0.9,If:5170,sat:0.2,on:3,off:18,times:["t_on 3.5","t_off 18.3"]};
  const PARTS=[fast,{...fast,on:400,times:[]},{...fast,off:400,times:["t_on 3.5"]},
   {...fast,leaky:true,times:[]},{...fast,ctr:0.4,If:5240,times:[]},
   {...fast,ctr:0.96},{...fast,ctr:0.97,If:1840},{...fast,ctr:1.3,If:1655},{...fast,ctr:3,If:1090},
   {...fast,ctr:6,If:685},{...fast,ctr:20,If:247,sat:1},
   {...fast,ctr:1000,sat:0,min:3,relay:true},{...fast,ctr:1000,sat:0,stays:true,relay:true},null];
  const VCC=sym.Cfg+8,BANDGAP=sym.Cfg+6; // see common.h
  let round=-1,dark=0,light=false,on=false,stored=0,high=true,change=null,part;
  const word=ad=>d[ad]|d[ad+1]<<8;
  const lit=()=>!!(d[0x25]&d[0x24]&1);
  // Voltages at the probes and the highest current of a pin in mA, from the pins,
  // their resistance, the 680 ohm resistors at PB0, PB2 and PB4 and the part.
  const circuit=()=>{
   const vcc=word(VCC)/1000,LED=1.184,pins=[];
   const pin=(k,ddr,port,r)=>{if(ddr)pins.push([k,port?vcc:0,(r+(port?22:20))/1000])};
   for(let k=0;k<3;k++){
    pin(k,d[0x27]>>k&1,d[0x28]>>k&1,0);
    pin(k,d[0x24]>>2*k&1,d[0x25]>>2*k&1,680);
   }
   const nodes=(led,out)=>[-led,led+out,-out].map((I,k)=>{
    let g=1e-6;
    for(const [n,u,r] of pins)if(n===k){g+=1/r;I+=u/r}
    return I/g});
   const solve=high=>{ // the highest current for which high() is true
    let a=0,b=300;
    for(let n=0;n<40;n++){const m=(a+b)/2;high(m)?a=m:b=m}
    return a};
   const output=led=>{
    if(!on||lit()&&!part.stays&&led<(part.min||0))return 0;
    const most=solve(I=>{const v=nodes(led,I);return v[2]-v[1]>part.sat});
    return part.stays?most:Math.min(most,lit()?led*part.ctr:stored)}; // the charge keeps it on
   const led=solve(I=>{const v=nodes(I,output(I));return v[0]-v[1]>LED});
   const out=output(led),v=nodes(led,out);
   return {v,led,out,worst:Math.max(0,...pins.map(([k,u,r])=>Math.abs(v[k]-u)/r))};
  };
  // Set the digital input at the collector: low below 2.0 V and high above 2.5 V, as
  // in the firmware's comments. Two 680 ohm resistors limit the current of a pin,
  // also while the pins change.
  const update=()=>{
   if(!running||!part)return;
   const {v,out,worst}=circuit();
   assert(worst<14.5,`${worst.toFixed(1)} mA through a pin, CTR ${part.ctr}`);
   if(on&&lit())stored=out;
   if(high?v[2]<2:v[2]>2.5){high=!high;portC.setPin(2,high)}
  };
  portC.setPin(2,high);
  portC.addListener(update);
  portB.addListener(()=>{
   if(running&&part&&lit()!==light){
    light=lit();
    if(change)cpu.clearClockEvent(change);
    change=cpu.addClockEvent(()=>{change=null;on=light;update()},part[light?"on":"off"]*8);
   }
   update();
  });
  entry('OptoCoupler_Tool',()=>{running=true});
  entry('Check_LED',()=>{
   if(part&&d[24]===0&&d[22]===1){write('Diodes',0,1,...u16(1184),...u16(1010));d[sym.Check+5]=1}
   skip()});
  const read=()=>{ // with the steps of the 10-bit ADC and its two references
   const v=circuit().v[d[24]]*1000,step=word(v<1000?BANDGAP:VCC)/1024;
   return Math.floor(Math.floor(v/step)*step)};
  entry('ReadU_5ms',()=>{
   if(!running)return;
   if(change)cpu.clearClockEvent(change);
   change=null;on=lit();update(); // after 5 ms
   if(!lit())dark++; // the third time before measuring the times
   skip(part.leaky&&dark===3&&!lit()?3000:read());
  });
  entry('ReadU',()=>{if(running)skip(read())});
  entry('TestKey',()=>{
   if(!menu)return result();
   if(choose())return;
   if(round<0)checkScreen("opto-start");
   else if(!part)checkScreen("opto-none");
   else{
    if(!round)checkScreen("opto");
    if(process.env.SHOW)console.log(round,JSON.stringify(rows()));
    assert.deepEqual(rows().filter(t=>t.startsWith("t_")),part.times.map(t=>decimal(t)+MICRO+"s"));
    assert.equal(rows().length,(part.relay?3:5)+part.times.length); // the other values are still there
    const [ctr,led]=["CTR","If"].map(name=>rows().find(t=>t.startsWith(name+" "))?.match(/\d+/)[0]);
    if(part.relay)assert.deepEqual([ctr,led],[undefined,undefined]);
    else{
     // the screen shows whole percents, a step of the ADC is 4.9 mV, and If flows through 702 ohm
     const real=part.ctr*100;
     assert(Math.abs(ctr-real)<1+real*(0.01+4.9/(led*0.702)),`CTR ${ctr} %, If ${led}`);
     assert(Math.abs(led-part.If)<10,`CTR ${ctr} %, If ${led}`); // a step of the ADC is 7 uA
    }
    assert(!lit(),"The LED is off");
   }
   if(!part&&round>=0)done=true;
   part=PARTS[++round];dark=0;light=on=false;stored=0;skip(done?3:1);
  });
 }
 if(mode==="ir"){
  // A receiver is connected. It gets a code of the NEC protocol, 04:08, and the
  // signal for a button that is still held. Then TEST ends the tool.
  let waiting=true;
  const DATA=2; // probe 3
  const signal=[[1,50000],[0,9000],[1,4500]]; // level and microseconds
  for(const byte of [0x04,0xfb,0x08,0xf7])for(let i=0;i<8;i++)signal.push([0,560],[1,byte>>i&1?1690:560]);
  signal.push([0,560],[1,250000],[0,9000],[1,2250],[0,560],[1,250000]);
  const send=i=>{
   if(i===signal.length){checkScreen("ir");p.setPin(7,false);cpu.addClockEvent(()=>p.setPin(7,true),800000);return}
   portC.setPin(DATA,!!signal[i][0]);cpu.addClockEvent(()=>send(i+1),signal[i][1]*8);
  };
  portC.setPin(DATA,false);
  entry('IR_Detector',()=>{running=true});
  entry('ShortedProbes',()=>skip(0));
  entry('TestKey',()=>{
   if(!menu)return result();
   if(choose())return;
   if(!waiting)return done=true; // back in the menu
   assert.equal(d[24]|d[25]<<8,100); // it waits for the receiver
   // 1 is ground, 2 is 5 V through 680 ohms, 3 has only the pull-down of 470 kOhm
   assert.deepEqual([d[0x24],d[0x25],d[0x27],d[0x28]],[0x24,4,1,0]);
   checkScreen("ir-pins");waiting=false;send(0);skip(0);
  });
 }
 if(mode==="selftest"){
  // The first run is stopped before the probes are connected. The second one is
  // complete: five measurements in T1, then a short press goes on after each one.
  // In the third one, the 680 ohm resistor of probe 1 has a bad contact at first.
  // A long press stops it in T2.
  let shorted=0,starts=0,prompts=0,steps=[];
  const RL=[680,681,679.5],RH=[470,469.6,470.8]; // ohm and kOhm, different for each probe
  const VCC=sym.Cfg+8; // see common.h
  // Voltage of a probe in mV, from the pins, their resistors and the connected probes
  const voltage=probe=>{
   const vcc=d[VCC]|d[VCC+1]<<8;let g=0,current=0;
   const add=(r,u)=>{g+=1/r;current+=u/r};
   for(let k=0;k<3;k++){
    if(!shorted&&k!==probe)continue;
    if(d[0x27]>>k&1)add(20,d[0x28]>>k&1?vcc:0);
    for(const [bit,r] of [[2*k,k===0&&starts===3&&steps.length===2?1e6:RL[k]],[2*k+1,RH[k]*1000]])
     if(d[0x24]>>bit&1){const high=d[0x25]>>bit&1;add(r+(high?22:20),high?vcc:0)}
    add(shorted?1e9:1e9/(k+1),2000); // a little leakage
   }
   return Math.round(current/g)};
  const T2=["T2 680"+OHM,"1-2 3 mV","1-3 0 mV","2-3 -2 mV"],T3=["T3 470k"+OHM,"1-2 -1 mV","1-3 2 mV","2-3 3 mV"];
  const T5=["T5 Rh-","1 1 mV","2 2 mV","3 3 mV"],T6=["T6 Rh+","1 5010 mV","2 5008 mV","3 5007 mV"];
  const BAD=["T2 680"+OHM,"1-2 -2497 mV","1-3 -2497 mV","2-3 -2 mV"];
  const RUNS=[[],[[0,0],[0,0],[0,0],[0,0],[0,0],[T2,1],[T3,1],[T5,1],[T6,1]],[[0,1],[BAD,0],[T2,2]]]; // screens and keys
  entry('SelfTest',()=>{running=true;shorted=0;steps=RUNS[starts++]});
  entry('ShortedProbes',()=>skip(shorted));
  entry('ReadU_20ms',()=>{
   if(!running)return;
   // A single probe is measured itself. A pair is measured at the third probe, which has
   // no current and so no voltage across its contact.
   const driven=[0,1,2].filter(k=>d[0x24]>>2*k&3);
   assert.equal(driven.length,shorted?2:1);
   assert.equal(d[24],shorted?3-driven[0]-driven[1]:driven[0],"ADC channel, driven probes: "+driven);
   skip(voltage(d[24]));
  });
  entry('TestKey',()=>{
   if(!menu)return result();
   const time=d[24]|d[25]<<8;
   if(row(1)===(RUSSIAN?win("Режим:"):"Select:")){
    if(running){running=false;keys=0;assert.equal(steps.length,0)}
    if(starts<RUNS.length)return choose();
    assert.equal(prompts,4);return done=true;
   }
   if(time===100){ // it waits until the probes are connected or disconnected
    assert.deepEqual(rows(),[SHORT[+(shorted===3)],SHORT[2]]);
    prompts++;
    if(starts===1)return skip(1);
    shorted=shorted?0:3;return skip(0);
   }
   assert.equal(time,1000);
   assert(steps.length,"The self-test goes on: "+rows());
   const [screen,key]=steps.shift();
   if(screen)checkValues(screen[0],screen.slice(1));
   else{
    page=PAGES&&page[0]==="T1 Vref"?[...page,"1101mV"]:["T1 Vref","1101mV"];
    assert.deepEqual(rows(),page);
   }
   if(screen!==BAD&&!PAGES)checkScreen("selftest-"+row(1).slice(0,2).toLowerCase());
   skip(key);
  });
 }
 if(mode==="adjust"){
  // The first run has invalid values, so it fails. The second one is fine.
  let shorted=0,asked=0,starts=0,count=0; // result of ShortedProbes, prompts, runs, measurements
  // Values of the probes or pairs, whose average is 0.2 ohm, 40 pF, 140 mV and 168 mV
  const EXPECTED={A2:["A2 R0","1-2 0.19 "+OHM,"1-3 0.20 "+OHM,"2-3 0.21 "+OHM],A4:["A4 Ri-","1 139 mV","2 140 mV","3 141 mV"],
   A5:["A5 Ri+","1 167 mV","2 168 mV","3 169 mV"],A6:["A6 C0","1-2 39 pF","1-3 40 pF","2-3 41 pF"]};
  // the first measurement of A2 and the second one of A6
  const INVALID={A2:["A2 R0","1-2 -","1-3 2.34 "+OHM,"2-3 150.0 "+OHM],A6:["A6 C0","1-2 39 pF","1-3 -","2-3 -"]};
  const invalid=()=>starts===1&&count==={A2:0,A6:1}[row(1).slice(0,2)];
  const COMP_ERROR=1; // see common.h
  const steps=new Set();
  entry('SelfAdjustment',()=>{running=true;starts++;shorted=asked=0});
  entry('ShortedProbes',()=>skip(shorted));
  // -1 for the probes 1 and 2, 0 for 1 and 3, 1 for 2 and 3, in any order
  const pair=(a,b)=>{assert(a!==b);return a+b-2};
  entry('SmallResistor',()=>{
   if(!running)return;
   const n=pair(d[sym.Probes],d[sym.Probes+1]);
   if(!invalid())return skip(20+n); // 0.2 ohm
   d[sym.Check]=n<0?COMP_ERROR:0;skip([0,234,15000][n+1]);
  });
  entry('ReadU_5ms',()=>{
   if(!running)return;
   const k=d[24],low=row(1).startsWith("A4"); // the pin of the probe and its 680 ohm resistor
   assert.deepEqual([d[0x27],d[0x28]&7,d[0x24],d[0x25]&63],low?[1<<k,0,1<<2*k,1<<2*k]:[1<<k,1<<k,1<<2*k,0]);
   skip(low?139+k:d[sym.Cfg+8]+256*d[sym.Cfg+9]-167-k);
  });
  entry('MeasureCap',()=>{
   if(running){
    const n=pair(d[24],d[22]),c=u32(invalid()&&n===0?101:40+n); // more than 100 pF
    if(invalid()&&n===1)d[sym.Check]=COMP_ERROR;
    d.set([d[24],d[22],-12,...c,...c],sym.Caps+d[20]*(LOSS?16:14));
   }
   skip()});
  entry('TestKey',()=>{
   if(!menu)return result();
   if(choose())return;
   const time=d[24]|d[25]<<8;
   if(time===100){ // it waits until the probes are connected or disconnected
    assert(asked<2);assert.deepEqual(rows(),[SHORT[asked],SHORT[2]]);
    checkScreen(["adjust-connect","adjust-disconnect"][asked++]+(CENTERED?"":"-left"));
    shorted=shorted?0:3;
    count=0;
   }else if(time===1000){ // each measurement
    const step=row(1).slice(0,2),values=invalid()?INVALID[step]:EXPECTED[step];
    checkValues(values[0],values.slice(1));
    if(values===EXPECTED[step]&&!PAGES)checkScreen("adjust-"+step.toLowerCase());
    steps.add(step);
    if(++count===5)count=0;
   }
   else if(starts===1){
    assert.deepEqual(rows(),[RUSSIAN?win("Ошибка!"):"Error!"]);
    running=false;keys=0;steps.clear();
   }
   else{ // the new values
    assert.deepEqual([...steps],["A2","A4","A5","A6"]);assert.equal(asked,2);
    const pairs=Math.abs(sym.NV_Adjust_1-sym.NV_Adjust_2)===17; // an offset for each pair
    checkScreen("adjust-values"+(pairs?"-pairs":""));
    done=true;
   }
   skip(0);
  });
 }
}
let ticks=0,wakes=0,pressed=false,done=false,defaults=false,loaded=false;
entry('ManageAdjustmentStorage',()=>{loaded=true;damageText()});
entry('SetAdjustmentDefaults',()=>{defaults=true});
entry('MilliSleep',()=>{if(!start && d[24]+256*d[25]===1500)checkScreen("boot");if(start && d[24]===5&&d[25]===0)ticks++;
 if(LOW_BATTERY&&d[24]+256*d[25]===3000){checkScreen("low");done=true}});
entry('__vector_7',()=>{if(start && (d[0x53]&14)===6)wakes++});
entry("PowerOff",()=>off=cpu.cycles);
// "damaged" and "defaults" hold TEST for more than 2 s
const release={continuous:5600000,damaged:20000000,defaults:20000000}[mode]??800000;
// The battery is checked about 10 s after the result.
// In continuous mode, CYCLE_DELAY in milliseconds is most of the time of an attempt.
const end=mode==="continuous"?40000000+LAST*(8000*setting("CYCLE_DELAY")+8000000):{timeout:560000000,drained:240000000}[mode]??80000000;
// This loop runs for every instruction, so the mode is only checked once.
const MENU=mode==="menu",TAP=mode==="tap",HOLD=mode==="hold",REFUSED=["erased","damaged"].includes(mode),ONCE=["card","defaults"].includes(mode);
// With remote commands, it waits for TEST or a command before it starts probing.
const COMMANDS="Info" in sym;
while(cpu.cycles<end){
 if(COMMANDS&&released)p.setPin(7,cpu.cycles<24e6||cpu.cycles>24.8e6);
 if(!released&&cpu.cycles>release){p.setPin(7,true);released=true}
 if(start&&(MENU||TOOL)&&!menu){ // two presses of 50 ms, 100 ms apart
   const ms=(cpu.cycles-start)/8000-1000;
   p.setPin(7,!(ms>=0&&ms<50||ms>=150&&ms<200));
 }
 if(menu&&MENU||TOOL&&done)break;
 if(start&&(TAP||HOLD)&&!pressed&&cpu.cycles>start+8000000){p.setPin(7,false);pressed=true}
 if(pressed&&!done&&cpu.cycles>start+(HOLD?12000000:8800000)){p.setPin(7,true);done=true}
 const hook=hooks[cpu.pc];
 if(hook)hook();
 if(REFUSED&&!off&&cpu.cycles>8e6&&!(d[0x2b]&64))off=cpu.cycles; // PD6 is low
 if(start&&ONCE||runs>LAST||off)break;
 a.avrInstruction(cpu);cpu.tick();
}
if(REFUSED){
 assert(off>32e6&&!runs&&!defaults&&!loaded);checkScreen("erased",!BOTH&&RUSSIAN);console.log("Turned off after",off/8e6,"s without probing");process.exit();
}
if(LOW_BATTERY){
 // with UI_BATTERY_LASTLINE the first check is after probing
 assert(done&&off);assert.equal(runs,DRAINED||LASTLINE?1:0);assert.equal(start>0,DRAINED);
 console.log("Turned off with a low battery");process.exit();
}
assert(start>0);assert.deepEqual(cmd.slice(0,13),[64,160,192,162,47,248,0,39,129,11,172,0,175]);
const checkPowerOff=()=>{ // PD6 goes low
 while((d[0x2b]&64)&&cpu.cycles<off+24000000){a.avrInstruction(cpu);cpu.tick()}
 assert.equal(d[0x2b]&64,0);
};
if(mode=='timeout'){const seconds=(off-start+16384*wakes)/8e6;
console.log({runs,ticks,wakes,seconds});
assert(off&&runs===1&&ticks===12000&&Math.abs(seconds-60)<2);
checkPowerOff();}
if(mode==="monitor"){assert(done);console.log("Monitor OK:",...MONITOR[fixtures].map(decimal))}
if(mode==="defaults"){assert(defaults&&!loaded);console.log("Started with the default calibration")}
if(mode==="language"){assert(done);console.log("Language OK")}
if(["pwm","ir","opto","selftest"].includes(mode)){assert(done);console.log("Tool OK:",mode)}
if(mode==="esr-tool"){assert(done);console.log("ESR tool OK")}
if(mode==="adjust"){assert(done);console.log("Adjustment OK")}
if(mode==="menu"){assert(menu&&runs===1);console.log("Menu OK")}
if(mode=='continuous'){
 console.log({runs,off});
 if(CYCLES&&CYCLE_MAX<255){assert(off);assert.equal(runs,LAST);checkPowerOff()}
 else assert(!off&&runs>LAST);
}

if(mode==="tap"){assert(pressed&&done&&runs===2);console.log("Manual re-test OK")}
if(mode==="hold"){assert(pressed&&off&&runs===1);console.log("Turned off with TEST")}
