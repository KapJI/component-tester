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
const d=cpu.data, fixtures=process.argv[2]||"r",CONTINUOUS=process.argv[3]==="profiles-continuous",mode=CONTINUOUS?"profiles":process.argv[3]||"card";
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
 // Damaged EEPROM: a space as prefix ("470.0 F", "302 V"), a space in "Vth", or no end of "Vf"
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
// Captured text of each fixture. Digits, units and symbols are font codes.
const [P1,P2,P3,OHM,MICRO]=["\b","\t","\n","\x04","\x05"];
const RES="-\x06\x07-",CAP="-\x03-",AK="-\x01-",KA="-\x02-";
const CAPS=[P1+CAP+P3,"470.0nF","ESR 0.37"+OHM];
const LARGE=[P1+CAP+P3,"470.2"+MICRO+"F","ESR 0.37"+OHM,"I_l 2351nA"]; // only large ones have a leakage
const PINS=P1+P2+P3+"=";
const EXPECTED={
 r:[P1+RES+P2,"3833"+OHM],r13:[P1+RES+P3,"3833"+OHM],r23:[P2+RES+P3,"3833"+OHM],
 l:[P1+RES+P2,"34.0"+OHM+" 331.2"+MICRO+"H"],
 norm:[P1+RES+P2,"3750"+OHM,"E24 5% 3.6k"+OHM,"       3.9k"+OHM], // with SW_R_E24_5_T
 cap:CAPS,leak:LARGE,
 glyph:[P1+CAP+P3,"470.0\x80F","ESR 0.37"+OHM],
 loss:[...LARGE,...LOSS?["V_l 1.2%"]:[]],
 unit:[P1+CAP+P3,"470.0 F","ESR 0.37"+OHM],
 prefix:[P2+AK+P1,"Vf 302 V (140)","I_R 51nA","C 7pF"],label:[P2+AK+P1,"Vf-Iceo 302mV (1","I_R 51nA","C 7pF"],
 "loss-only":[...CAPS,"V_l 1.2%"], // with SW_C_VLOSS
 ecap:[P1+CAP+P3,"12.11"+MICRO+"F","ESR 1.39"+OHM,"I_l 3.63"+MICRO+"A"],
 esr:[P1+CAP+P3,"12.11"+MICRO+"F","ESR 12.34"+OHM,"I_l 3.63"+MICRO+"A"],
 discharge:[...LARGE.slice(0,2),LARGE[3],...LOSS?["V_l 1.2%"]:[]],
 battery:[],residual:[],none:[],
 diode:[P2+AK+P1,"Vf 668mV ","C 7pF"],reverse:[P1+AK+P3,"Vf 668mV ","C 7pF"],
 schottky:[P2+AK+P1,"Vf 302mV (140)","I_R 51nA","C 7pF"],
 wide:[P2+AK+P1,"Vf 302mV (140)","I_R 4680nA","C 12.34nF"], // almost as wide as the display
 dual:[P2+KA+P1+KA+P2,"Vf 788mV ","3390mV"], // a Zener diode, in the order of CheckProbes()
 npn:["BJT NPN",P1+P2+P3+"=CBE","hFE 214 e","Vbe 663mV","Cbe 19pF"],
 pnp:["BJT PNP",P1+P2+P3+"=CBE","hFE 132 e","Vbe 663mV","Iceo 25nA","Cbe 19pF"],
 npnd:["BJT NPN",PINS+"BCE E\x01C","hFE 1234 c","Vbe 554mV","Iceo 351nA","Cbe 180pF"],
 clamp:["BJT NPN",PINS+"BCE","hFE 214 e","Vbe 609mV","Cbe 19pF","B\x01C 412mV"],
 nmos:["MOSFET N-ch enh.",PINS+"GDS S\x01D","Vth 3210mV","Cgs 2100pF","Rds 0.02"+OHM,"\x01 Vf 512mV"],
 pmos:["MOSFET P-ch enh.",PINS+"GDS D\x01S","Vth -3050mV","Cgs 890pF","Rds 0.17"+OHM,"\x01 Vf 604mV"],
 depl:["MOSFET N-ch dep.",PINS+"GDS S\x01D","\x01 Vf 590mV","Idss 6410"+MICRO+"A","V_GS(off) "," -2300mV"],
 idss:["MOSFET N-ch dep.",PINS+"GDS S\x01D","\x01 Vf 590mV","Idss 6410"+MICRO+"A"],
 jfet:["JFET N-ch",PINS+"Gxx","Idss 5120"+MICRO+"A","V_GS(off) "," -1840mV"],
 "jfet-diode":["JFET N-ch",PINS+"GDS S\x01D","\x01 Vf 640mV","Idss 5120"+MICRO+"A","V_GS(off) "," -1840mV"],
 vth:["MOSFET N-ch enh.",PINS+"GDS S\x01D","V h 3210mV","Cgs 2100pF","Rds 0.02"+OHM,"\x01 Vf 512mV"],
 igbt:["IGBT N-ch enh.",PINS+"GCE E\x01C","Vth 4209mV","Cgs 2300pF","\x01 Vf 731mV"],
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
 pot3:[[[1,0,-1,99990],[2,0,-1,99991],[2,1,-2,2]],["9999","9999","0.02"],100],
 // wide values, the percentage is on the other side from here
 "pot-wide":[[[1,0,-1,123400000],[2,1,-1,27650000]],["15.11M","12.34M","2765k"],82],
 "pot-round":[[[1,0,-1,5000010],[2,1,-1,35000060]],["4000k","500.0k","3500k"],13], // just above 12.5 %
 "pot-low":[[[1,0,-2,152],[2,1,-2,345],[2,0,-2,498]],["4.97","1.52","3.45"],31],
 "pot-delta":[[[1,0,-1,66670],[2,0,-1,66670],[2,1,-1,66670]]], // three equal resistors
 "pot-twice":[[[1,0,-1,33120],[0,1,-1,67400],[2,0,-1,100520]]],
 "pot-zero":[[[1,0,-2,0],[2,0,-2,0],[2,1,-2,0]]],
};
const POT=POTS[fixtures];
if(POT)EXPECTED[fixtures]=(POT[1]||[]).map(v=>v+OHM);
// Components with three pins: type, subtype and symbol, three voltages, h_FE,
// current, capacitance in pF, and the anode, cathode and voltage of a diode
const SEMIS={
 npnd:[30,1,0,[0,0,0],1234,[351,-9],180,[2,1,663]],
 clamp:[30,1,0,[0,0,0],214,[0,0],19,[0,1,412]],
 nmos:[31,21,2,[2,3210,0],0,[0,0],2100,[2,1,512]],pmos:[31,22,3,[17,-3050,0],0,[0,0],890,[1,2,604]],
 depl:[31,25,4,[0,0,-2300],0,[6410,-6],0,[2,1,590]],
 idss:[31,25,4,[0,0,0],0,[6410,-6],0,[2,1,590]],jfet:[31,105,6,[0,0,-1840],0,[5120,-6],0],
 "jfet-diode":[31,41,6,[0,0,-1840],0,[5120,-6],0,[2,1,640]],vth:[31,21,2,[2,3210,0],0,[0,0],2100,[2,1,512]],
 igbt:[32,5,8,[0,4209,0],0,[0,0],2300,[2,1,731]],
 scr:[34,0,10,[712,0,0],0,[0,0],0],triac:[33,0,11,[865,0,0],0,[0,0],0],
 put:[35,0,12,[812,634,0],0,[0,0],0],ujt:[36,0,13,[0,0,0],0,[0,0],0],
};
// Values of the RCL monitor, which is started from the menu in "monitor" mode.
const TITLE=RUSSIAN?win("RCL-монитор"):"RCL Monitor";
const MONITOR={r:["3833"+OHM],l:["34.0"+OHM+" 331.2"+MICRO+"H"],cap:["470.0nF 0.37"+OHM],none:["-"],
 battery:["765mV"]};
const u16=n=>[n&255,n>>8&255],u32=n=>[...u16(n),...u16(n>>16)];
const write=(name,...v)=>d.set(v,sym[name]);
const LOW=["schottky","wide","prefix","label"].includes(fixtures); // low forward voltage
const NPN=fixtures==="npn",rev=fixtures==="reverse",double=fixtures==="dual";
function sample(monitor){ // the RCL Monitor measures pins 1 and 3
 if(fixtures in SEMIS){
  const [found,type,symbol,volts,hfe,current,pF,diode]=SEMIS[fixtures];
  write('Check',found,type,0,0,0,diode?3:0,0,0,0,symbol);
  // A common emitter circuit can't measure an h_FE above about 750.
  write('Semi',0,1,2,0,0,0,hfe>750?2:1,...volts.flatMap(u16),...u32(hfe),...u32(current[0]),current[1],...u32(pF),-12);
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
 write('Check',10,0,0,0,1,0);write('Resistors',monitor||fixtures=='r23'||fixtures=='r13'?2:1,fixtures=='r23'?1:0,-1,...u32({l:340,norm:37500}[fixtures]??38330));break;
 case 'cap':case 'loss-only':case 'unit':case 'glyph':case 'ecap':case 'esr':case 'leak':case 'loss':case 'discharge':
 write('Check',11,0,0,0,0,0);if(fixtures==='ecap'||fixtures==='esr'){write('Caps',0,2,-9,...u32(12109),...u32(12594),...u16(363),-8);break}
 // like cap.c: in pF without a leakage below about 4.7 uF, otherwise in nF
 if(['cap','glyph','unit','loss-only'].includes(fixtures))write('Caps',0,2,-12,...u32(470000),...u32(470043),0,0,-9);
 else write('Caps',0,2,-9,...u32(470201),...u32(512520),...u16(2351),-9);
 if(LOSS)d.set(u16(["loss","loss-only","discharge"].includes(fixtures)?12:0),sym.Caps+14);break;
 case 'dual':case 'diode':case 'reverse':case 'schottky':case 'wide':case 'prefix':case 'label':
 write('Check',20,0,0,0,0,double?2:1);write('Diodes',...double?[0,1,...u16(788),...u16(517),1,0,...u16(3390),...u16(2210)]:
  [rev?0:1,rev?2:0,...u16(LOW?302:668),...u16(LOW?140:435)]);
 write('Caps',0,1,-12,...u32(fixtures==='wide'?12340:7)); break;
 case 'npn':case 'pnp':
 write('Check',30,NPN?1:2,0,0,0,2,0,0,0,NPN?0:1);
 write('Semi',1,0,2,0,0,0,1,0,0,0,0,0,0,...u32(NPN?214:132),...u32(NPN?0:25),-9,...u32(19),-12);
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
 low:"a53e0046f308dfac30c4732300855157497404fa1821729363d689ccd780623b",
 "low-comma":"35e5d7d0f502c811a2b1ad65b101fa085edd87d7a2b9919d325baf48e1a246bb",
 "probing-cap":"1c4f786eebe884bbe5fd2201963851ceecc8aa8adde77694ae117df77c5d1c41",
 r:"8f07bd9ad9776f243ab07b7c0d2fda81753844f61ccda372ad90ba7df4e4fe1a",
 r13:"99859bb643bde005c54639fdeb06b68ecc6c807b3444233af81a5b8148152c8c",
 r23:"31d4351673d3ba94dfae6d15e4d13e866834fe2ea0548814d164d07c9d3d4840",
 cap:"9f7b43a103bcba5a95419122d55f5a4e3f80152ac0ee522a191ef5e5f54b6ea7",
 glyph:"ffe08916a6de7ddac32a47f14d8bb1b327534c9e30a6c8392fe31a82a7819609", // like cap with a gap instead of the "n"
 "glyph-comma":"4fb78d3dbd59fddab09b13ca9053e55af12f2bb0bb59353b3f7cbdf69d4a5e12",
 leak:"07b478721692e9ace119301dc0ec18e0d493a4370ae61663e5407de173c6a952",
 "leak-comma":"16c5279bf067d49b49b26da7d3fb63bda95810864472c84de985e5fc955b67d1",
 diode:"41087cd47c16ef57e2975003ef86df4b00370992d21cae9eedd41ff9806b001e",
 schottky:"ae1920baaf0c8abca7714efe4afda5961c3922591c3f1504c1894e47ab31b1fc",
 wide:"4b1cfd5b17dd50531bd2d74d4347b1dbca50d0c23d2a0055c6864221fbc4050b",
 "wide-comma":"60753c594e56d0d334ea1b314ee0adc302372f8ac12ed1637f6d8de8c60e4292",
 reverse:"fed08a027196afeef342735faac7e52777e600afa091433fbf530e25c3522bd1",
 npn:"1bc3df4881f986b8b000e6c6c610dd6dc2003e9378aff2b1f7e8e6ac70aace5f",
 pnp:"10f3cc96588c70740392e36f69b29ed414cc55b4b7c26cd560bb24b1cdc1d541",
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
 "pot-delta":"548589bdda69ed982ef30144265e0dbb2a3daade8622f8ec269659541058000e",
 "pot-twice":"5bed968b774a3e57e9729d46d0214fdd87dcb96d9734cd860d54ae15ae11e79d",
 "pot-zero":"b3999b4350f6ad25508356619a6df136ca4b0938daa03bda1b8abf9c29e84636",
 "pot-zero-comma":"bd4300ceb897e00e53cdc14e713635834e9ae807b4447f6cc6d701bb9d8aea15",
 none:"dd2f716e1574ccb023124cabd881dde4711856fb04c88f413ed8167386944c7b",
 "none-continuous":"34471e04c1098e254fd274a74994d27ce2ef73eee30ecca80590779051f017fc",
 esr:"34fc37c16d552fd71f377dc854ae8c6d0b666e20851a2dea97a2ac29a01884ca",
 "esr-comma":"2e49bfa5f925093d5e6fc3e63ecf65021d7e422842f7ad4ebfce82ac607b5b97",
 ecap:"145f0e7c3c8b7b4d019d7b9dfef1904d296a6c6c8a7f168a7cb522eb112576d3",
 npnd:"ab359f2e8eeb3acffdce2b7d628002fd54d4fd9387c6f69e7722609ba7592662",
 clamp:"8f46d9647f9e0b6c3ac70bed7209c226961f1d052a93bed4d3baddb077698a1f",
 nmos:"9e90f135032625abddcda42acf9f3121e8ba768edaaa4d7775929302880174f9",
 "nmos-comma":"3d24b7c4e7ea7af138d14327d0d3654cb271bac986da3882c416ad5c01a242e0",
 pmos:"b6b7d06f7a476b35f30c5af0708ec225fc24336c494a1c3fe772b4036e53a967",
 "pmos-comma":"2e9b1117e3f1dfc6d531f6960338c8086337b3c90bae383a2377b42f2feac645",
 depl:"160a5b24d4e2f220fae27a7cd8ffc8d62d8bb32193cf5631916f7520d8a81efd",
 idss:"d8e192983b740c573ba3da4a621b119f56c60b63fb3a94fa0a87763a825b723a",
 jfet:"355a65a60638dc708c85fd8b65d13cd03ef6c9316a2a4e4deaace2402d739527",
 "jfet-diode":"9d7748c02552f79b36b1006740afc838741ad5695aec1aa660169bf86ea48a1d",
 vth:"307f1012e142e94f7138f2698d24e0a61d2cf33eb1686ba7e909355aae7c094f",
 "vth-comma":"855eb4b7010399a318ae89a4f2588ecdfd9a5b418d175d55a582f4892d68340c",
 igbt:"999216683cf2f457a34aa21ebd65b676c2617e0044f835ab4c581d6211a25507",
 scr:"afdd907a2b7ea92457ac2d7408a9621fb56e593a598dabb733a9aeee1c84f4d8",
 triac:"c0a1f8a05630fb78a18d983aa5ac2f7bfb986babb5b150cbc82e245c97e81535",
 put:"57c67498dd645b0726fdf6bae61bee74c978a818af925c99c2750c3290d5e017",
 ujt:"44b39a1bf0031672f29d0806f970120a79eba860d4d55671373f6ff62ce11aea",
 // with a failed discharge, also in the RCL monitor
 discharge:"e73b07fe900bf927f8fa250c9ee8cdc61784ee206bfc7a1d1f6ab36bdffb3865",
 "discharge-lastline":"c9396d8cce6dd7456547ab4e437f83e61a4f702d64e086dceb83e67b1805944d",
 // a fourth value is only shown with SW_C_VLOSS
 loss:"07b478721692e9ace119301dc0ec18e0d493a4370ae61663e5407de173c6a952",
 "loss-comma":"16c5279bf067d49b49b26da7d3fb63bda95810864472c84de985e5fc955b67d1",
 "monitor-r":"87ec2d1d5ea77b75658b56a3e3ab0c04722039c467be4bb8e7ce38229bf0e951",
 "monitor-l":"c3f559161d46495590068d8c8e455560d80dc3c787483118011ad93461ba85a0",
 "monitor-l-comma":"4e02d11c2249085e9f6c9cd4bcc27878cd2598e9be88ecc565368c092c1fdb55",
 "monitor-cap":"ba07ff80672143e319ec934d332858865c1b2a91e116b1a7ffe8a516f9553b4a",
 "monitor-cap-comma":"300a14ae8d96138ec2fbbfb4fc33e59622fca7af1c08bd12dc5ed2979a568bad",
 "monitor-none":"d6c379c72cf933a268a2846f8d6aeadf95c02551ba8909ea1c4ec68a4fe1d7a7",
 "probing-comma":"7aa15019dc2363a89d2eadbccd2db3d1c5d95c74ccc448dbf597eb243c8d887b",
 "probing-cap-comma":"0e78b35e450e66a416d7a4081caebd05c284f3333103d1d297c3263487cfc715",
 "cap-comma":"0c8b253cd7da681f470a206e95153f65409f99ea57be7f7a64a4a8479c80605b",
 "ecap-comma":"91c23c271af614e5e03ab045976e8adf5b3cd8c419509e9e1e8a824e56bc2179",
 // the first menu
 erased:"00ef6ff9cb053a4c0562438197737dbdf018d08ad5bff7474caedc93242bc0bf",
 menu:"2a39f28c641fe500d3d782a4ff6ca79caa5624e25d0e5f4a349218c41c95f809",
 "adjust-menu":"b8fbb85214ba3c54de03e327045761a538915e506a0ba061ed744a4f15f01c4f",
 "adjust-menu-ru":"1c401474ce5f02e03b7c12202f24325b7dc8570e586a49ea1c781bd7c9d026fb",
 save:"71e9a83bd1a8932bfc209c71c5f75202c4979620c2b58846f25fb5de9ee03c46",
 "save-ru":"f87053eacaf0ce46a56221130bae0543430a8984a96b91a7e8fa7ac1ffbddb71",
 load:"a14cb89ecf0e3ba1a3663a46ae1b333453bb642df6c56e2db54ccf081171ee92",
 "load-ru":"16094bd900e5a498254b07e68783ae02d44cbfaad4b3829170cd55baed9e99cf",
 "selftest-t1":"bba0aa458f4a9fe7186c40833ebe41e7e33f5cb013501ecc9df259e503d2e33b",
 "selftest-t2":"2eac35a5116701d9ccac399a4e090326e2667bb38a582890dae84481c697326b",
 "selftest-t3":"adc7cda73f0b80f53c98226bc3bd30939270a7b2eb0675b70c6a723a22700548",
 "selftest-t5":"aab5cd992a766189394c228653faba8f9b1d822da0f8fd371750cedd594c9fe6",
 "selftest-t6":"a11394eb846c2998d3107d5aa69295303fd6f311dc99f56ed501180ba0b9d92c",
 "adjust-a2":"395972d6fbc64c05bceb02e547538c2f066a159dbe2ec00f8ce47303365f4f12",
 "adjust-a4":"6efbc5ac7107f248b4bc2908d8e79834721039a9341cbf30162785b65c18f10d",
 "adjust-a5":"4ebf57764ef292b963cc93196b9657f917e1ac23e9bf5e0e94ed29d710a39526",
 "adjust-a6":"3bb2ddd7400835bc1e3a411c1d6122b8e5772b4a33810387d7cb2aa9924294a3",
 "adjust-a2-comma":"2bb1a821cc866e2f4c4c965adc1daad9298b02036249426c017d78c46371c998",
 "adjust-disconnect-ru":"ee7e3f4dad0474a2f0c48e5b69eecbfeba3abd69da7d8819fc724bad26d3a639",
 "adjust-connect-ru":"d77a30b2efdefa904fdd2c1eee769782a78ac240d68b116ed7763aad6ecd7661",
 "adjust-values":"457494aab38c29044a05ab754212376deae52abc285575aeff311b1798dd9fab",
 "adjust-values-comma":"414e95836a730a3362f98ff58ad6ad3261f8193ea678efd01e56dfb67e045782",
 "adjust-values-pairs":"3851dcbfb7aa84340d8a01b380405b2f904dad926aea51bc410286cfe8416ea4", // with offsets for each pair
 "adjust-values-pairs-comma":"9a6af0690bceda143dbd4743c2ec8af4f4bad1634cb35f82d878f76370bdc49e",
 "adjust-disconnect":"c5fc6d2958b286522b1429f4573a44b4c850ccab6b10d219dbc7ed08815b9479",
 "adjust-connect":"adad4fc72e5d4c2b19a9daa6e7b86dd53f578659d123734826ba56a7871095c8",
 // without UI_CENTER_ALIGN
 "adjust-connect-left":"6f7a61fa5c13fb13ed97fdac388921384e87372584c54a104cf9c778f8b49ed2",
 "adjust-connect-left-ru":"5bd61c25a570ec2d499d94eb7c312252dfb780a78916515c10478adb3e6262de",
 "adjust-disconnect-left":"60d44d5807ab468656c008d96b59b8ebcdae52ba9f5c6fb0597973515dfb1b66",
 "adjust-disconnect-left-ru":"09e0dfcd84e102182c26be380bdf122bc57eaedef455bdbaba2a03613e422940",
 "pwm-frequency":"a5a1d50526469636a5b30f121ac3a89283522d649e4df125d4d08db6396a66b8",
 "pwm-frequency-comma":"3660fc3198f65a7fd3d56e00908d4450994f8c374c7b1f5c38d19eea0bd0effd",
 "pwm-pins":"19688fa862918aaf3f41a30a07776c9f5f697c9fb4a4729ae5fa0aa61a044846",
 pwm:"b85ca0976beba3459517a9a0184365e3d5173df7fa3e198665d6d51ee1eede45",
 "ir-pins":"736b1e91a2a42cccc5c0059929744048bb813073b826add593582e01480de2b8",
 ir:"ccfa18929ff0cad1615f829b4ffbaca1e531c741503e614d961de87209938e02",
 "ir-kaseikyo":"181ebc41ff64de6a041ec35d99b5b3fe9d04af424a91d056cb3c4cace61bd25f",
 "opto-start":"8858a74c66b5d24367bfe98e803387ab3a7c6becd10943e60494fd45d3627715",
 opto:"8093f533460d70e5f43ccc3ab82f153b5f3b3ec83fa7a8d001104b3e4fd8c202",
 "opto-comma":"7735ff457516a7b94cf37788716324ac1254c6935c599ec2219becbea41c8624",
 "opto-none":"b47c43d66803c3777e474a06932704a9bac3d81a8a16cba79fae498944ab674e",
 // screens with russian text
 "low-ru":"51c17644ec77b8f19e69977bc1fe8b6ca86dfc408a5052d2310e7da0bcda9f0e",
 "low-comma-ru":"c993d5d31fd51ceb38e4947363a93d3ae834a4481fc7bc062bb9e69742d3edb6",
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
 "cap-ru":"85ce52b5f7861ce2f2ae783d305973255452649d4c9c7386fe300234719e8647",
 "cap-comma-ru":"b5a3d4433c6b04daf10d0f0435a05f9c3b1a0af722e0acf81bf070a6b833ea93",
 "glyph-ru":"58868e9d153a72be4ac439254c2a81854d7bef8b0b7175e2e0a3ebc077145ea6",
 "glyph-comma-ru":"7e5f1906e62b6592b7146e507281b1e81efc9e80112efc525f144e3d95694a84",
 "leak-ru":"2b44bca80ad3720e5cfa92da24ce42cfdd542da556565d732269b91e0a8c0629",
 "leak-comma-ru":"706de9ef00adbd498fce52c56114ef5d947207a12a66199d1d634cafae9e3826",
 "diode-ru":"d44b3f7ebb066b35104848a41ad82fa2920b0818b5d05c1ac419315b21e0fcbd",
 "schottky-ru":"46f81caaa3a7b91cf748eaa1294515a86fef249de563f783669ebeed4e71ddbb",
 "wide-ru":"2156e8d4daeffd11c3b6b1423496fb7a573aab2c4e6e8f782862695e3ac8e24c",
 "wide-comma-ru":"3e8ee4bf83a52c9b5722b55dafe3638cdf940fb6366ca28f7f03b5b1275a2ff8",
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
 "scr-ru":"6832a6dbf89488378403892ad9a4d1416d1ce31e203048ae8f1231536db0cc0a",
 "triac-ru":"ba7e87e7d0fd32380a1fda46333661cd73227b599b7452efedb5889735b760a5",
 "discharge-ru":"7fcbb6122199a4ebe60f1cbc2076bf27047808cb26179e5b75424e1909751b25",
 "loss-ru":"2b44bca80ad3720e5cfa92da24ce42cfdd542da556565d732269b91e0a8c0629",
 "loss-comma-ru":"706de9ef00adbd498fce52c56114ef5d947207a12a66199d1d634cafae9e3826",
 "monitor-r-ru":"4291051e67c87bb66ae7b4094091e32916a02ac18b36dab5c97b00c634c4dbc5",
 "monitor-l-ru":"263ea98efac41e79c04852808b2ebcd5e08a97392dc35656fb00d01f10d42342",
 "monitor-l-comma-ru":"c680caccee01b49891ec4c9de8230b24959656adbb0d34989bcdae9400ad1bf4",
 "monitor-cap-ru":"272db00bbce8dd6056984b8c20d261124f0ef73caeb2d27aa8a234a13f037abf",
 "monitor-cap-comma-ru":"5a333fa209ed11e8d4cdba8438081d9152c26be316701f9f103496fe3318949e",
 "monitor-none-ru":"ceffad2cdc3761ef1be82fd3700d09573c84259f7f3837984746722f63fe36d8",
 "erased-ru":"5bbc7fdedea8ef7d2795798a91e43d2ab6f298edb1282264f36c59f7d9f77c20",
 "pwm-frequency-ru":"69359092d797fdf27f53097df0bdc8ec14892ecd6f37a125e6be0b44204342b8",
 "pwm-frequency-comma-ru":"9b82b03290fa93f1d71d5d52ca06f3c52b385a13bf08096cad5c0752b8e5f270",
 "pwm-pins-ru":"c554e0448356ea18e7f12612694bb9b864d2ff5f473a0dcd54213e8b76dd019a",
 "pwm-ru":"eeb0ec5b236a188bc81f37a8caf288e3e57069f5b39f270b4b8f7e502ab4a4b3",
 "ir-pins-ru":"0db7cbeb4242de9f5c1abfc7a154c82b076a0e357d06250422c84d60f0238b90",
 "ir-ru":"579b689f5ff2fcbc19cf8e67d454611ed7050b2f83ccb8b004e2360c6aca330e",
 "ir-kaseikyo-ru":"fd26e63d026a17f5f6bd182157c583fdb89eb8d52f7f6f3b6240b28e10c8022b",
 "opto-start-ru":"68835c59f54931bc1c84d3696adc85a0780922cceabda895f71c4deaf58de247",
 "opto-ru":"e55eba09fd7821235679f2ee04f3b2ae68f9d17484b72489be06e13f985abd9d",
 "opto-comma-ru":"3d10aa3ac5a14f8b76cd97273a2bf7d67de1ea5672b3d73ee092fded89195d86",
 "opto-none-ru":"4fa0f5aba11c8d621ba436058edf3d59253dbccc8c304fc1c491e0093ee9c5a5",
 language:"48d8ee132693ef611a310a3cf6c25b38a2e272bb09507b57fc3e3bd03d3bff71",
 "language-ru":"341acbf8610f44801bf55ebba4bc386b71c8a363cb8f8f898744627d086ffd55",
 "menu-ru":"bfa49538addf1295493f2d93f5aa7368431ca2d6fee15c1e2380919a9621ee1e",
 "unit-ru":"58868e9d153a72be4ac439254c2a81854d7bef8b0b7175e2e0a3ebc077145ea6",
 "unit-comma-ru":"7e5f1906e62b6592b7146e507281b1e81efc9e80112efc525f144e3d95694a84",
 prefix:"4e1423268785e5ea5323daa977732b5f5fb83c8162ff8c399b81d56fce17bfaf",
 label:"300cb2830314c999ea2db52ee639ffccec2769e292e52f1ac9eec364f6f8c867",
 unit:"ffe08916a6de7ddac32a47f14d8bb1b327534c9e30a6c8392fe31a82a7819609",
 "unit-comma":"4fb78d3dbd59fddab09b13ca9053e55af12f2bb0bb59353b3f7cbdf69d4a5e12",
 "loss-only":"8aa478f1a08ad84bec95bd5a55c602000ba2714485eed3a272d6ffce53d3e29e",
 "loss-only-comma":"3d73e7b154347522ea22c5e5c54e161874d349d8dfab110aa80ccd2a1c6dd1bb",
 norm:"53fde89a81c052d487a32f35a8e2d83802f821f031fd64629ce5257821641320",
 "norm-comma":"79003c2fe94903f632704a9c055adb3a92514ba891a5773ca9151535c6506bc5",
 "loss-vloss":"5a99dfd5bf45d2bd48d15984ae14a90661ce5a6a8ba958fd2e8fdd3de76458ad",
 "loss-vloss-comma":"3f07cf36583a9f30c666a8586db3e324d7cc7c1b06047a350ddabd6b48974eaa",
 "loss-only-ru":"324e1ab40b958973a4da3b0b1b942257b84c71c3f7e894f2b157263809d9dda3",
 "loss-only-comma-ru":"bea7e3948317b5684d7c1138b684e49c95980542038fd321dd895a4d12edbfd7",
};
// The screens with large values, which are different with the other digits.
const OTHER_DIGITS={
rounded:{
 r:"1d5b1eeb37114893aa5cf308ed844c23d4cf270c99ee53fcbd905b8d76db0a67",
 r13:"a7799e4a80bc12ca1c9de110850b904eb382031c25f83fb2df289c0f89d09695",
 r23:"2aeb60605dfa6fa88aa3d25ef457b56fca6888f3f4645eabf328afec1209fb2f",
 cap:"6788475598f3cd3f92bd85f4cc4e0b34571edeac46835b918cf74cf247745bda",
 glyph:"8841a8a643e1d0c754a60addeab203782f624a88f0fc080be3b646a86c834ff3",
 "glyph-comma":"1e99bcb9a5a7c173dcf3dfe97f8da356c3e5db87fb8ea3f31e39228fa8ddc8a3",
 leak:"25f9a58732ccaba429742dd4fbc174c1296ea9b5f8bd8218a0fd57a72bc06ec0",
 "leak-comma":"092abb1eecafc83078078b3f6282c8ac35c6a5ad5f43509e9081a3050bd0bfca",
 diode:"52621c68fe2a085bbd10c3d705fa6fc98665fb6e9ad9b75a852e89e3a294612a",
 schottky:"6b198612af28e7c95bf9c399192263f5ecb3f1921388a596fb1875d40d2f5779",
 wide:"f624c11589eace2e79e02bcfabb2e7ee1ede3d3853ba7c25043f792246a64451",
 "wide-comma":"16ab460477a78932231bd1586bb5c5a35886c61b2bf0df1f6e60e09dc3c4d48b",
 reverse:"1562c400ce3201b4313c703ab324f651dcad0750118f14dfc4c1fd8980335f5d",
 npn:"f9ad9a6b29622adbdb13318851a536041003814fc127ff6002f4c636697dd38c",
 pnp:"cef87d6408e72ac95d5dfc087555468e25a4052163c583b0837d7e99f40d9bca",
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
 npnd:"4f730ab79ba812109dec8aa8d5d2ead1475fdc0a446f8ac179da03efe37672d3",
 clamp:"479eb1c54db9bbe3b8edc588eff2bbe6b830d91640b440a0ce4de2e8d4b5dc91",
 nmos:"7c7f92f6d7a65bc558f8a1a05c6e0149b5a3077d81b0248a7813a3a4743733ed",
 "nmos-comma":"a9406d6f4403fc8933998e502650f792d0cf8c18240039dd7dfcefe4cff92f1c",
 pmos:"ec8027238dd6913dc281eb067d7db8a11f634f42942ed6d56e796a2cb13ec1a6",
 "pmos-comma":"9de96e90c565446f6078ad901a88fd8557d821757ae8e394680cf01388ca53bf",
 depl:"5341e00acc2ecabb765a9bf24e4b92a34235fb62016f51c819565ed457e468c4",
 idss:"45e40f35b4b5372ee7057413ffb3740423ca9c7bc8fcf8c4c7ad18b075cd375b",
 jfet:"4bc4daf19634f177626266c8e39c1f85d7d91e7109193811b08af993f0788d93",
 "jfet-diode":"bc03546e59664ac4f55107328a4dc778e8884a338debb732c0dff33ba3f946fd",
 igbt:"855a3b75e5fd3c13f5dd156a03ed76f2f400022025fa87871c0a0bfc0671772a",
 scr:"12d053a3967b340850ddb2408e45e6181f53196343a24773aa553879dfafb5cb",
 triac:"dbcd1a3152aeeb16a10451e967e22ce715a05dc71318097ca4098241ac862dec",
 put:"4d3f90491d69061dccccf5a5e118a699ba8a33d93507d0dca344857e52b4073a",
 ujt:"2145975811988433c766929020029a8ce050fb550d6efe1782fefe94c2447261",
 loss:"25f9a58732ccaba429742dd4fbc174c1296ea9b5f8bd8218a0fd57a72bc06ec0",
 "loss-comma":"092abb1eecafc83078078b3f6282c8ac35c6a5ad5f43509e9081a3050bd0bfca",
 "monitor-r":"f33a2229f2306e2eb3042ba017576f6f0835373d6189cc8e4f14725eb65749ae",
 "monitor-l":"016ebb0e828930ebe0bb8c4399bb57a40c8f8f5dcc93903bbbf93d959541a188",
 "monitor-l-comma":"f578361be7349133abefbe8be51dc68ca98aca3e84a39fd075dc459892d46bee",
 "monitor-cap":"63abdfd3f4a2fe7d6aa246becb8ea551c24f761a6c7f70d9f46656d1f0d86498",
 "monitor-cap-comma":"a1dd0968ba58b1fce0339bbfbc44e427ae8c239fc7264a228cd111b07ecc39e9",
 "monitor-none":"891c6b4cd74c788b4b5965de47811de488fa9d6d93b0749ad7cef256359e1e80",
 "cap-comma":"225b8155627f09b40f6aa79958f4e67089079825c31785cbc25aa7ee3f4f2343",
 "ecap-comma":"12cbe6b850d071e1bc8467ee6edc9411a7b55a0a092930e4e79c094bcd7cdff5",
 "r-ru":"1b36f4eb43d898a53bd5d7aeca1b49415c976ae191176e059c1dbbc9a47c510f",
 "r13-ru":"ab2d9c0bf9f2f4228746d949eaa9143eb98241d085a4a2f185fd989d28cdec7c",
 "r23-ru":"9722a8f90eca3d29c4b4516c1ec85d1985ef596d8baa543e7f6777f3f5d9d376",
 "cap-ru":"71121689a68e1d1869963aed0a458e2b963757a241169aa96a4d44ddc2723ac7",
 "cap-comma-ru":"61004b3dc67d3f18974ef7e871bc2a840540f2164e3de88128690855763c75f1",
 "glyph-ru":"3f8cfb1e010c1999bf40d412561b74d0b94b7604af0a16921d5fee89c6d45ec5",
 "glyph-comma-ru":"598bc61cd381177d35c73e5264254452ad90f5e38111dc2d3a2cff93a446e166",
 "leak-ru":"646dc55c5cc56586c549a06f1afbb3248cb8b160f3080144fa505e206ecd617c",
 "leak-comma-ru":"c37af195b7b80820af1f442a8f9bfb95c4113f8218e1f06f41aa3c2f87385be9",
 "diode-ru":"a6bd4e5dc33eaec96af6d88835e9f5133bd70959e7a179dd51daae6573a9a025",
 "schottky-ru":"3d8b625cda5c959b1844af9d37c84e19d763378e50480a050cc396263d981047",
 "wide-ru":"2536010249fc5d0b34cc1f6c3cfcd3855614f07104f98eb7dddf09b10e3b02b4",
 "wide-comma-ru":"94bf40d0e8e48b7f6cc9fd3627f66fa266f0e3f919db35edbe4986abfc6ae7ef",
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
 "scr-ru":"3324bd9401a7cb95c2afa0f89750d90e2ca264d70b12194aed297ba61c161a91",
 "triac-ru":"e746d152815a82ccd7562d231f83bfd9620ea8dc9a5be658f0aee30adb688f51",
 "loss-ru":"646dc55c5cc56586c549a06f1afbb3248cb8b160f3080144fa505e206ecd617c",
 "loss-comma-ru":"c37af195b7b80820af1f442a8f9bfb95c4113f8218e1f06f41aa3c2f87385be9",
 "monitor-r-ru":"7e39c3232e6bfe4887b23c4ea8e602c67c9047871399a91b53fd0d266e92a27d",
 "monitor-l-ru":"a0f83bbdc3a3b4d513004e1e48ff159b27337a280635f0f6a5a71b0b7a33c33f",
 "monitor-l-comma-ru":"30a7c853814c15d2f7e29d4255ba6e42bf8d6447886e9b2e01d7fa504f94a5dd",
 "monitor-cap-ru":"18ce5a73aee92d5d2c1de25670f9ccf21a3d794c74778960345a2fa342a4347d",
 "monitor-cap-comma-ru":"5134eb654566bc256bc38f88416dd01f02ed2c06e196eb400cbf53bf881ee9cc",
 "monitor-none-ru":"6aa5f467d549d71ea9720ae3a819bca25478be48605b56942cdf60458f060317",
 "unit-ru":"3f8cfb1e010c1999bf40d412561b74d0b94b7604af0a16921d5fee89c6d45ec5",
 "unit-comma-ru":"598bc61cd381177d35c73e5264254452ad90f5e38111dc2d3a2cff93a446e166",
 unit:"8841a8a643e1d0c754a60addeab203782f624a88f0fc080be3b646a86c834ff3",
 "unit-comma":"1e99bcb9a5a7c173dcf3dfe97f8da356c3e5db87fb8ea3f31e39228fa8ddc8a3",
 "loss-only":"8b41467be1283ab28c54749526ec54bf1e34960ac63e5296eaeb130b8ff61836",
 "loss-only-comma":"c684cb87c7588f4aeb4aca94f5b2b9b878524f054a7385de995a61a08ab50b2c",
 "loss-only-ru":"b649222eb3f131dcf8b45a7dc8810deace628181cb865d84e19300d763fe7778",
 "loss-only-comma-ru":"72c89602fe2c1dd86e53412b5c05466723d9aa678c990234450cc3e38859ecbd",
 discharge:"3e839e2fb35e2e8a69838da303e5006f4b357835dc0db0a4d8fd7d477edeb55a",
 "discharge-ru":"4a0a68cd2c211604d84661b079f79579d7a6784f14204c30a93eea00dbcc2f1e",
 low:"09a4ca7990e01def8a3c9a2e36b5f9cda1544b063c0ae37985cdef01bebeea9c",
 "low-comma":"cc4bc8c7de42ac6e51a965180106c326a38a71cfcf5f96dd42bbfa02fcbad554",
 "low-ru":"59c3f806d8a78e74b16a8020eca07c096df58d8b6107ca4e9417221638ff00e4",
 "low-comma-ru":"af080d77a3ae136171aa82e9a11fdf36a7539f740e02543b5797797cccb53b9f",
},
compact:{
 r:"e8f3d2b4b63e0bd8f5666b03d7071bb85728fa5034ee4c0070883b2ef7dbc4a0",
 r13:"e31b5f7ca43687a3a73e0d8877cf832172d2d4ffffe5ab4d318cc52b14d6a358",
 r23:"f6f341853fd4f1a0443e143f1f79b324b402076180e1221d2d8c881428c29bf1",
 cap:"7a020c10ccb4f01bf92c3e4fa794fce5cc8e9bab0150f115615c798ff7833b08",
 glyph:"a8f51452875724d57a7a0dc9a614268bce6f454d5ba3d9e7808a7019529e1892",
 "glyph-comma":"c1f0635be57e829340ca0ff48ebb9cdc5f9a97ab485c06588943b4662bf61b2b",
 leak:"2c29ad706b8ec20dbfcb5b24333d4670447c5fa571a34c49b1556a14aba66b97",
 "leak-comma":"8a87c2785a0af75ce65d5a2a32fcca9d6dfe2b192dc6b008572fbd378a79db68",
 diode:"b44d08a54394dfad855d0b0eac7074146cf48ecb27e52910eb721b3663ce24ae",
 schottky:"4bc714e9b933f9eb0382084127d2fc388a2b0febddcbb6c34f9e43e9c433bfee",
 wide:"3bd6d1aab38a039b11a2a3b71c01196e0f8c445a91d3a71e899d54ee7080dfeb",
 "wide-comma":"480a5046a917275f0148ac0abd2b0408711fff33370c6e8c46a9988ab72ddf8f",
 reverse:"8d155e0100d841f2d8ebeb7de6677ec683285f9a6dfd588b92bdc11be328769c",
 npn:"2fa8d1b352c69fc3680cf8b741d1a6e1b263986bf7440c96f53ed89b39db97ec",
 pnp:"2faccf97cf8d905a3b9146a5a3671bba6b98c4bfe2c219131cb2048ce656f9a9",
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
 npnd:"593e8bdfc7dd306a30b2c33d8740046b887b960cf48800149e29ad749a556622",
 clamp:"0183b09560afcef8d188ffac3e0b5464be19c6611cd783e715933e0df0c70036",
 nmos:"abb667d5cdb1d72ae5d04cae8f06072cda951945c67562c31f033f9e4bb23df9",
 "nmos-comma":"b5baffe6b8b5c0eeffbc08968132c6a913f500e11f50b892899c2567b1146d70",
 pmos:"a4f9ef70bdc2ab889df8246d66f48ccbe85e2eb12e688f8f122e8e89be2da6a9",
 "pmos-comma":"b5edd2091f95a1a6e3215d6d94359b4f5d39d2ef1ad7900f63c80b064eadaeed",
 depl:"3290f5e5ca128e4d2077b7eb29fbfda6c175b6bfd4bde92c9d93fdc0902f21db",
 idss:"06290466982e7b69028bbede247b3b1447b9b9b884fc2d1d86e483c449ea5b50",
 jfet:"ee9d3254211778710f5858e8081af45095910a8da3c211e4ed5e21aef67bdb4a",
 "jfet-diode":"c4eceedea1a3bac83d69c0dc238c3ac4388fe1ee44393907f1dc201f5aef0963",
 igbt:"ce9ed686ecbf83dfb1f061c03f40508ac539c87b32951ce94e65d9a954cf1303",
 scr:"cbad02cb47f110e8b214cdfcf1a608ae1baca1a26f17ba40dbadbb5bc85b0d20",
 triac:"c927cb4a69df4a4b2ba38d16439fc2f5e8ec3347c39c28db398bb576b2084228",
 put:"0d35428552b5234f5c9112bdcafb0098a9b86804f4bf9f38301cad494c319ce7",
 ujt:"f2e325930ac53476422a23aab76532dcef4eccb798d3c6771f9d9f0c724c4fea",
 loss:"2c29ad706b8ec20dbfcb5b24333d4670447c5fa571a34c49b1556a14aba66b97",
 "loss-comma":"8a87c2785a0af75ce65d5a2a32fcca9d6dfe2b192dc6b008572fbd378a79db68",
 "monitor-r":"1e75de0e44bc6c2b4d44f5f5454621bbf097bed98fd666f269c3baa7c3b5bf21",
 "monitor-l":"7f572e5b880f236fc674b9e3c233ca3cc9be1b17af1f81de5fb471f48f7fe379",
 "monitor-l-comma":"7262b5b9e3e57c21edeeb57ddc911d701f413c1ebe4ba8893a440b259b44d17e",
 "monitor-cap":"5b7db00c1bff424d20af66b07a874d803878a0cd97a2e3936b520fc790a06af2",
 "monitor-cap-comma":"d30cb0361b88fccf24c3a3194a6d6dcadb22625a7e1453763a0d493119ec07d1",
 "monitor-none":"891c6b4cd74c788b4b5965de47811de488fa9d6d93b0749ad7cef256359e1e80",
 "cap-comma":"3ff0138de8b5ad3f3f7509cb5d248964ed651d95a6dfe9a373e83cd042542bfa",
 "ecap-comma":"7cd0f50e6c6f49bf107650c583787b853950301387e5ea8f72a78312888d85d2",
 "r-ru":"d10615800f430e4a3beefe8a272f516331e43cab421d582673e65f25547ce9ef",
 "r13-ru":"39909fb941de3c0a78ca2c688e9b0c6c8e995a3a0c8d6d8f252324be13404277",
 "r23-ru":"e4d5eaea3dab66908d8d20b741a270f1a7c88fead41529202dd82b1c2dbd8622",
 "cap-ru":"77ad1573e14b1288102f467f47b9d52ac534f1e0352634f95d34ecc24e76cfa3",
 "cap-comma-ru":"ff9e673035a7f3d0a361666752c784cd5a0800ddb9fa8706489a8b035d9c73e0",
 "glyph-ru":"c7bd9625d65c619389d3831e8b00e7c7b98bad668c4f1e02adddf30a91aac902",
 "glyph-comma-ru":"b89190102cafcf0175f7d79afef8adfbd21cd4792576a2af1ac49e3efa5c22c0",
 "leak-ru":"cfe9d1d6586f7005f15935dc08f40c1784d7c249c1f0b6a8afb68f957cdab499",
 "leak-comma-ru":"e0ebbb42b244f29c157474aef1753f4f8f8db64a9bf1841efb5aed20fc6de8b7",
 "diode-ru":"7ec376510f44bed8962eb30a2983fdc87b05f05bc2f7a5537119a0265041aa69",
 "schottky-ru":"dd2f623d468a4939972e1cb1ae3fec458cd40d7709bff9a693750ba110b2e8cf",
 "wide-ru":"e6574686e7c92e31fd7a388ca9ddb6d5a72ce57898a8f4d40f3df98347763224",
 "wide-comma-ru":"03dc56f7972e58904452480876a706e54d57f0ff688af4149a7f8ea7bcd9565d",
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
 "scr-ru":"e0817a36b5a7b0e1896f3b39918ad543ba1ee3a313e761132a5399e92d4a02c8",
 "triac-ru":"916515fa23007080ad154dc5ddaf6bfd46b365c3d5071400b69fa92d23092f00",
 "loss-ru":"cfe9d1d6586f7005f15935dc08f40c1784d7c249c1f0b6a8afb68f957cdab499",
 "loss-comma-ru":"e0ebbb42b244f29c157474aef1753f4f8f8db64a9bf1841efb5aed20fc6de8b7",
 "monitor-r-ru":"c90cc78f38d366c782225398a0f2a9aaca76b00e49e15a6ea9dc199b03b8aefc",
 "monitor-l-ru":"62a7aeba0da1a0d09f2afe7fdb4cd7082a06e8981a747ad5d2472d7fd07db1e9",
 "monitor-l-comma-ru":"1dd4a4bfcaefd560d29c7d2fb08aca212dab87b81813dc8b484093c6777913fc",
 "monitor-cap-ru":"53d1dabad756b57f71dcc8022cb959912f3889f3eccdd849cdd78b6ebe8b0726",
 "monitor-cap-comma-ru":"55cc5fd84e711ad1ca01b372f5e82333625f57844b8aa6dc2f6533990f8172d5",
 "monitor-none-ru":"6aa5f467d549d71ea9720ae3a819bca25478be48605b56942cdf60458f060317",
 "unit-ru":"c7bd9625d65c619389d3831e8b00e7c7b98bad668c4f1e02adddf30a91aac902",
 "unit-comma-ru":"b89190102cafcf0175f7d79afef8adfbd21cd4792576a2af1ac49e3efa5c22c0",
 unit:"a8f51452875724d57a7a0dc9a614268bce6f454d5ba3d9e7808a7019529e1892",
 "unit-comma":"c1f0635be57e829340ca0ff48ebb9cdc5f9a97ab485c06588943b4662bf61b2b",
 "loss-only":"fb04823c1702de145ec8ecac3dd43b20b28b9600d958227430ea49d2c1424afa",
 "loss-only-comma":"e224175f1db43ff26916f85dd13ae1353e8b1eae43a68686a71a2a804b9bcdfc",
 "loss-only-ru":"d3ca8869d6f7d32adc3d4370a8867170e494e9c7eadd0513079495d3d08856b2",
 "loss-only-comma-ru":"efce102da6b8408a94b5cb149ca5eed9ffcff407ea1b9183431aa63f223c901e",
 discharge:"e311fa87b06dc4d6bebb91d41abcf3dabc36a062300405bd8b1c7c3f391d16d5",
 "discharge-ru":"288bc5570fc684edbdcb646ec65ec7b3a036e38bc230d034cbf86862d22d7edd",
 low:"c8660e32f8668d0a55c1ae74f6fb373399d91f6a4a70de47e91254c5fdb6223c",
 "low-comma":"439597a861c64aa3a57e57fe6929ae4d06b08b4ff5d42f4b7810cb0c1270131b",
 "low-ru":"e5d6871add9132fc3b1cd9391ce4ac88fc25ef720f37d434f2085513c83f3ccf",
 "low-comma-ru":"bea58dffcaa864eae8cfee1b61e404cf32a621fdbb2c5efc3fd48103d768ece3",
},
doubled:{
 r:"464ef116b5b567f8a0d00478397c5c5206320d7f0b23722e00d3d9a8a4d4abd8",
 r13:"27ea43ae024881ec5cfbcac8a3d25611545246bfceaf13e0d2b92846d4ff8b99",
 r23:"516c28552ddbac71e9689b45c1a3f399fd6d22bf8fe2319afdcf706d19754056",
 cap:"25c70f7039c4133b2cc386eed27329a6c0d542520589d0d86fa7ca1835973298",
 glyph:"7e9d9d8f3f3bf7891d3d954c28651be827158fc3574de6273eed1ee362a0f1f2",
 "glyph-comma":"5b6302cbcbec54cc11f0b7ebc188ba22ecd61c964cd3613a78abda0c054eb073",
 leak:"47c09d91ffbfcc2b2e01829692bf8b3f64ddc32bb190f6e80ca3753dde49562a",
 "leak-comma":"5252edbc35389959ad487036728d3633c17c7b742126d37f50b9ace4d6dcb3fb",
 diode:"c90248fe63298e7532d36ddda47d9b20fc2b8e5f9acd6eb175d7c3f51d739a6a",
 schottky:"0d49b7743a4d74717b72202c9d644cfde02510d79e694a37babd46dbd43933c3",
 wide:"d2b6cb3ef9e931c14889399836e4f536b8dcf6d8812b8e78c5df65c6be77443d",
 "wide-comma":"9bc7ac2ccade14171ad4493ad13f55905fa2d03bd75b6c828d69a995a3788c50",
 reverse:"203c79a3c654e0d0c6fc179a33c0208b2b1f3bf5d4ba3939104ddaac4d131bb0",
 npn:"0c9be340cc82a1474cccc1f070e054e0191c6c483cff1c83c183ec5809104fbc",
 pnp:"505fec20e0247ffe97034c4723147dae5b66a78d2b7d4bd497b2a994993c44be",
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
 npnd:"a69bd8650d9cfa6b8be04ac143bff7a7bd265b9280f7c762cea2f2cb20b0b4d2",
 clamp:"ba57c9950c5937e4699037a4c8e0e76e477e25e30fe75dfaf0495a9752434677",
 nmos:"1aedc31546838eab37cda45b10c3815b74b98c346e8f18ef48ec69fd2381b641",
 "nmos-comma":"12596233186718d89799e1331dfd2f3395fdb8166edc3e4ee0ee57691bb3f266",
 pmos:"d229911e64ea9f41ac95307e667f39ff1646270adb4c22ce1ed30de57c3b5d81",
 "pmos-comma":"c32773e665c3fc465757142e94a5e506f31458736407414a98f40f011be3d7a0",
 depl:"b36f3cbc57a6edc7e16fec435218b197daace3038b2f95b782598403dbd6bcd0",
 idss:"a7ad7a7255aee7b97a17b544ea878feb88d2006689e08cd247c497f389960dbc",
 jfet:"55a9f9caa4d816779e6f03a4ed296653385af3ac40ffe823311c872d14a247d2",
 "jfet-diode":"5e91842ecb8c91536393963fde41de453a8a598d0a92d8e5ea28aad888f76f46",
 igbt:"588e1ada9ad3b1705dfde10fc7a16a8359c9c9227992fea5d21985cb543f0444",
 scr:"000fe3054b01730a11cd6de6b7defacdb80bf7af45922a2bb2c460e57e77b724",
 triac:"32f4de98ce07ec48b1cfd0bb81bc8d80bcbf726212539b231d7a70b262226e02",
 put:"121ca5d08ea233ffa6f62f1470ad709d4f11d6e031d427b8d08638d085326be4",
 ujt:"422321c76de22e332e205be67862ea16ca48dca76145b93fa33c15d2e21a0023",
 loss:"47c09d91ffbfcc2b2e01829692bf8b3f64ddc32bb190f6e80ca3753dde49562a",
 "loss-comma":"5252edbc35389959ad487036728d3633c17c7b742126d37f50b9ace4d6dcb3fb",
 "monitor-r":"2235df4aacbe2508dbc8307c6adb9460122a788efe51f1ffd003f86e7dcf711f",
 "monitor-l":"bfcc2b5157aa9aa69e1ca2974591549688e82590db9d7291abcf62ee6c06ad5f",
 "monitor-l-comma":"1c3dae8a8ece80ca38dab338f4582b59dbba914ec1752e40356a2afd918db550",
 "monitor-cap":"22fa17c06f9cc7e7c0c3470d802cbabe8e6c5173ec312258b581fde4d3882b09",
 "monitor-cap-comma":"01b8b91aa98234f61e85fc25de13da55ee357e5f0d5b70de140140baf527c2c3",
 "monitor-none":"d5934dc8269f66f299ddd5c694549ddeff90afc9dc74392feaa7dff68abd703a",
 "cap-comma":"d18c254011914d194058096f0d6ef3eec42efcd7f04bc63558fae5230cfdcd52",
 "ecap-comma":"05fdf99e02f9f101d9370a560bbed6ac620ecda0431317cd3b6936977d48e81f",
 "r-ru":"971df3ea0d1b03b36f9d76c33e9bda287f625abba4d989db743ef1a2e0194982",
 "r13-ru":"530ba473f63bfe42e14081f3fb821344357f7510cc2d6475d333d773be9c03c2",
 "r23-ru":"fb8fb55fef2550d8b70f722922a57bb939e3f193b0fc792a6339a0d27ed4b301",
 "cap-ru":"cd81ae639080633a22a81a72fc79ef420d90ec707b661d7304269a8c2c18f4b6",
 "cap-comma-ru":"7191ba79894ca66da6198cedcd0ef0f2da71b79272401fc8a3ddbe1a1818fefd",
 "glyph-ru":"b140f62a470218f7c7444d22ee7edf1d3d1c8c2ca739e748b7e9bf8491bcb717",
 "glyph-comma-ru":"413518daa9b69a727a94072436e708d95d5f152d0d389c3b640f1395d6dd24cd",
 "leak-ru":"987c95293aceb4701ee9c4fc95060386113a0d0efb9be936253dd5c22cd1117a",
 "leak-comma-ru":"d903a98b969e329fd65a64ad998f149d983e4fe41bedc2bfa70d4f57b517f611",
 "diode-ru":"ecea37006867207e42a3f0053c62d9f33c73b420e4dea5f45abaacd9e2aa9add",
 "schottky-ru":"6ebb7381619639210ac0917bec7b1efffb9c0ac85b9f213fde07db4f1f1b832a",
 "wide-ru":"6e296dc08e0d308b426ff75b49edb706336d65bf2d4d72a90cf0cb4fdd273872",
 "wide-comma-ru":"4eb3c7396e1f4087ff731f77a4636e276ad7a64dc0b6ed71279f9c3cde5a80ff",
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
 "scr-ru":"2a62cb6a17b4a4e0b93bf5d55352d8f5dda2750363c748b5493b4ce7e28bdb16",
 "triac-ru":"9ffd9b169f211a08122e1700b652295207ff4acfed1955a4739095f257ffdd44",
 "loss-ru":"987c95293aceb4701ee9c4fc95060386113a0d0efb9be936253dd5c22cd1117a",
 "loss-comma-ru":"d903a98b969e329fd65a64ad998f149d983e4fe41bedc2bfa70d4f57b517f611",
 "monitor-r-ru":"2fc9c10dcba5bf7b12c6a64f58a20cbaee416281eac450540aef7d72865715a0",
 "monitor-l-ru":"4fcb38a65b3a5bd0197103eb701f7a1de7fb70f166d963b1d517d7b6e6375bef",
 "monitor-l-comma-ru":"bceb22804b7f54e40d6e147ea41fc1c648e948f397592f6ddc2e604052b41f66",
 "monitor-cap-ru":"5ece49ab72c925dbb6d0d523fce9537123cfb7a21b1d4f6d62aff6b7d3f5c9c1",
 "monitor-cap-comma-ru":"15bb3769e3f5de77babaae6cbfa503477c698755bb8ff188b12ad64a463baa60",
 "monitor-none-ru":"7cf06e6bef64ab550a21e2bcba6f1138743ba9c446d16a9d1ac54c342b296d47",
 "unit-ru":"b140f62a470218f7c7444d22ee7edf1d3d1c8c2ca739e748b7e9bf8491bcb717",
 "unit-comma-ru":"413518daa9b69a727a94072436e708d95d5f152d0d389c3b640f1395d6dd24cd",
 unit:"7e9d9d8f3f3bf7891d3d954c28651be827158fc3574de6273eed1ee362a0f1f2",
 "unit-comma":"5b6302cbcbec54cc11f0b7ebc188ba22ecd61c964cd3613a78abda0c054eb073",
 "loss-only":"ea1a4597b99672e817cc67af064022c10a7553f8338710eaa09349fab0902666",
 "loss-only-comma":"78a5db522593ca4f6d1c104ffb81cf2de2c91d05f241ac94b0ad214ebe30d0b6",
 "loss-only-ru":"7c22fe5daef5981e738ac9783fd22e2c1741df106a860c5b5b8a15e1a2eaaddd",
 "loss-only-comma-ru":"e8655dfb217c23a79fa7d31b63fff9cda391271c2522c6c764e2376fff41652c",
 discharge:"3e9cee0555a16553151c70bff188cbc95973475492239738ff49615bcabe1fd2",
 "discharge-ru":"d9328f55ba969e7add11299d12ab8e59888eb32cb0f7584c15b08d301b88864f",
 low:"e9c67a97d09b661dcf89e2905da3034bfa2b102d413cad85672d00b3abd02676",
 "low-comma":"9d0dd6657c3a4b692bbbf8d4041bd889f4f11a642a4ed9d0ec41fe4fc1296df5",
 "low-ru":"f704467804cbdc0123388ad61f6e8c7160f695374c7412543964babc3cfa3a17",
 "low-comma-ru":"268d93f96c20af1bc21e880865fd91dc3421b80b0c3f6cdd2e0d760eafc0b7e7",
},
};
for(const [digits,screens] of Object.entries(OTHER_DIGITS))
 assert.deepEqual(Object.keys(screens),Object.keys(OTHER_DIGITS.rounded),"other screens for the "+digits+" digits");
Object.assign(SCREENS,OTHER_DIGITS[DIGITS]);
let released=false,start=0,off=0,runs=0;
// A charged part shows the same warning whatever was found before.
const CHARGED=["discharge","battery","residual"].includes(fixtures);
// The battery is low from the start or, with "drained", once a result is shown.
// Other modes check the screens before that.
const DRAINED=mode==="drained",LOW_BATTERY=DRAINED||mode==="low";
// Text keeps the first and the last column of the display free. Only three drawings use
// them. They are recognized by their shape, so a text there fails on any screen.
function checkEdges(name){
 const ink=(x,y)=>!!(display[(y>>3)*132+x]&(1<<(y&7))),card=d[sym.cardShown];
 const filled=(x,y,w,h)=>Array.from({length:w*h},(_,i)=>ink(x+i%w,y+(i/w|0))).every(Boolean);
 // The title bar of a card is as wide as the display. Its text is inverted, so the bar
 // stays filled at both ends.
 const bar=card&&filled(0,0,128,1)?filled(0,10,128,1)?11:10:0;
 // The box around the pin number left of the symbol on a card starts in column 0, because
 // the symbol and the values need the rest of the width.
 const box=(x,y)=>card&&x===0&&filled(0,y,11,1)&&filled(0,y+8,11,1)&&filled(0,y,1,9)&&filled(10,y,1,9)?9:0;
 // The box of an inverted pin number right of the symbol on a text screen needs all eight
 // columns of the last character. The characters 8 to 11 are 1, 2, 3 and x.
 const pin=(x,y)=>!card&&x===127&&y%8===0&&[8,9,10,11].some(c=>
  flash.subarray(sym.FontData+8*c,sym.FontData+8*c+8).equals(display.subarray(y/8*132+120,y/8*132+128)))?8:0;
 for(const x of [0,127]){
  assert(!bar||filled(x,0,1,bar),`${name}.pgm: the title touches column ${x}`);
  for(let y=bar;y<64;y++)if(ink(x,y)){
   const drawing=box(x,y)||pin(x,y);
   assert(drawing,`${name}.pgm: text in column ${x}, line ${y}`);
   y+=drawing-1;
  }
 }
}
function screenshot(name){
 let pic=Buffer.alloc(128*64);
 for(let y=0;y<64;y++)for(let x=0;x<128;x++)pic[y*128+x]=display[(y>>3)*132+x]&(1<<(y%8))?0:255;
 fs.writeFileSync(name+'.pgm',Buffer.concat([Buffer.from('P5\n128 64\n255\n'),pic]));
 checkEdges(name);
 // Remove the expected label pixel by pixel. Any difference still changes the hash.
 if(name==="boot"){
  const label=fs.readFileSync("build-version.inc","ascii").match(/"([^"]+)"/)[1];
  assert(label.length<=15);
  const font=sym.FontData+(/^#define UI_BATTERY\b/m.test(CONFIG)?16:12)*8;
  for(let i=0;i<label.length;i++)for(let x=0;x<7;x++){
   const bits=flash[font+(label.charCodeAt(i)-32)*7+x];
   for(let y=0;y<8;y++)if(bits&(1<<y))pic[(50+y)*128+65-4*label.length+8*i+x]^=255;
  }
 }
 return crypto.createHash('sha256').update(pic).digest('hex');
}
// Adjustment, started from the menu in "adjust" mode, and what it asks for
const ADJUST=RUSSIAN?win("Калибровка"):"Adjustment",START=RUSSIAN?win("Старт"):"Start",SELECT=RUSSIAN?win("Меню:"):"Select:";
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
entry('GetLeakageCurrent',()=>{d.set([...u32(fixtures==='wide'?4680:LOW?51:0),-9],sym.Semi+17);skip()});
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
 // more lines than fit on a card are shown as text
 const text=["norm","prefix","label","vth"].includes(fixtures)||fixtures==="loss"&&LOSS||POT&&!POT[1];
 assert.equal(d[sym.cardShown],text?0:1);
 assert.equal(d[sym.Cfg]&1,CONTINUOUS||["continuous","defaults"].includes(mode)?0:1);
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
 // The warning doesn't change what UI_SERIAL_COPY sends.
 if("Display_Serial_On" in sym&&fixtures==="battery")assert.equal(copied,"\n"+(RUSSIAN?win("Батарея?"):"Battery?")+"\n"+P3+": 765mV\n");
 if(text){
   console.log(drawn);
   for(const row of rows)assert(drawn.includes(row),row);
   if(POT)for(const row of {"pot-delta":[P1+RES+P3+RES+P2,"6667"+OHM+" 6667"+OHM],
     "pot-twice":[P1+RES+P2+RES+P1,"3312"+OHM+" 6740"+OHM],"pot-zero":["0.00"+OHM+" 0.00"+OHM]}[fixtures].map(decimal))assert(drawn.includes(row),row);
 }
 const screen=language(CYCLES?noneScreen():comma(CHARGED?"discharge"+(LASTLINE?"-lastline":""):fixtures+(LOSS&&fixtures==="loss"?"-vloss":"")));
 assert(Object.hasOwn(SCREENS,screen),"No expected hash for "+screen+", its screen has "+hash);
 assert.equal(hash,SCREENS[screen],fixtures+".pgm has changed");
 }else if(CYCLES)checkScreen(noneScreen());
});
const TOOL=["monitor","adjust","profiles","language","esr-tool","pwm","ir","opto","selftest"].includes(mode); // from the menu
if(TOOL){
 let grid=[],x=1,y=1,keys=0,running=false,rounds=0,adjustments;
 const row=n=>Array.from(grid[n]||[],c=>c||" ").join("").replace(/^ +| +$/g,"");
 entry('LCD_Clear',()=>{grid=[];x=y=1});
 entry('LCD_ClearLine',()=>{const n=d[24]||y;grid[n]=(grid[n]||[]).slice(0,d[24]?0:x)});
 entry('T4_Begin',()=>{grid=[];x=y=1}); // the card replaces everything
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
 const item={adjust:ADJUST,profiles:ADJUST,monitor:TITLE,language:RUSSIAN?win("Язык"):"Language","esr-tool":"ESR",
  pwm:RUSSIAN?win("ШИМ"):"PWM",ir:RUSSIAN?win("ИК-приёмник"):"IR detector",opto:RUSSIAN?win("Оптрон"):"Opto Coupler",
  selftest:RUSSIAN?win("Самопроверка"):"Test"}[mode];
 const markedItem=()=>[2,3,4,5,6,7,8].map(row).find(t=>t[0]==="*");
 // Builds with other tools have other items.
 const checkMenu=russian=>{if(sym.Monitor_RCL&&!sym.ESR_Tool)checkScreen("menu",russian)};
 // Choose an item of the main menu, and Start in the one under Adjustment. Returns false once it's running.
 const choose=()=>{
  if(running)return false;
  const marked=markedItem();
  if(!keys++)checkMenu();
  assert(marked&&keys<=40,item+" is in the menu");
  skip([item,START].includes(marked.slice(1).trim())?2:1);
  return true;
 };
 entry('CheckResistor',()=>{if(running&&fixtures!=="cap")sample(true);skip()});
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
  assert.deepEqual([1,2,3].map(row).filter(Boolean),MONITOR[screen].map(decimal));
  assert.equal(hash,SCREENS[language(comma(screen==="battery"?"discharge":"monitor-"+screen))],"monitor-"+screen+".pgm has changed");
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
    assert.equal(row(1),russian?win("Меню:"):"Select:");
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
  // Choose 1 kHz, then one short press, two long ones and two short ones. The main
  // menu follows, whatever the number of the frequency is.
  let ratio=0;
  const HERTZ=RUSSIAN?win("Гц"):"Hz";
  const steps=[1,2,2,3],ratios=[50,55,50,45];
  entry('PWM_Tool',()=>{running=true;assert.equal(d[24]|d[25]<<8,1000)});
  entry('ShortedProbes',()=>skip(0));
  entry('TestKey',()=>{
   if(!menu)return result();
   if(ratio===steps.length){assert.equal(row(1),SELECT);return done=true}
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
  // signal for a button that is still held. The code of the Kaseikyo protocol behind
  // it, 2002:0-01:3d, fills a whole line. Then TEST ends the tool.
  let waiting=true;
  const DATA=2; // probe 3
  // each pulse with the pause behind it, the lowest bit of a byte first
  const bits=(bytes,pulse)=>bytes.flatMap(byte=>[0,1,2,3,4,5,6,7].flatMap(i=>[[0,pulse],[1,byte>>i&1?3*pulse:pulse]]));
  const signal=[[1,50000], // level and microseconds, or a screen to check
   [0,9000],[1,4500],...bits([0x04,0xfb,0x08,0xf7],560),[0,560],[1,250000],[0,9000],[1,2250],[0,560],[1,250000],"ir",
   [0,3456],[1,1728],...bits([0x02,0x20,0x00,0x01,0x3d,0x3c],432),[0,432],[1,250000],"ir-kaseikyo"];
  const send=i=>{
   if(i===signal.length){p.setPin(7,false);cpu.addClockEvent(()=>p.setPin(7,true),800000);return}
   if(typeof signal[i]==="string"){checkScreen(signal[i]);return send(i+1)}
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
    add(shorted?1e9:6e8/(k+1),shorted?2000:1250); // a little leakage
   }
   return Math.min(Math.round(current/g),Math.floor(1023*vcc/1024))}; // the highest reading of the 10-bit ADC
  const T2=["T2 680"+OHM,"1-2 3 mV","1-3 0 mV","2-3 -2 mV"],T3=["T3 470k"+OHM,"1-2 -1 mV","1-3 2 mV","2-3 3 mV"];
  const T5=["T5 Rh-","1 1 mV","2 2 mV","3 3 mV"],T6=["T6 Rh+","1 5006 mV","2 5005 mV","3 5002 mV"];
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
   if(row(1)===SELECT){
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
 if(mode==="adjust"||mode==="profiles"){
  // The first run has invalid values, so it fails. The second one is fine.
  let shorted=0,asked=0,starts=0,count=0; // result of ShortedProbes, prompts, runs, measurements
  adjustments=()=>starts;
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
 if(mode==="profiles"){
  // The menus with the simulated TEST button. It's held long enough to select an item twice,
  // but each press must select just one.
  const HOLD=1500,TAP=50; // ms
  const [SAVE,LOAD,SHOW,BACK,EXIT,SOCKET,LEADS,DONE,CHECKSUM,ERROR]=(RUSSIAN?
   ["Сохранить","Загрузить","Значения","Назад","Выход","Панелька","Щупы","Готово!","Контр.сумма","Ошибка!"].map(win):
   ["Save","Load","Show Values","Back","Exit","Socket","Leads","done!","Checksum","Error!"]);
  const ITEMS=(RUSSIAN?["ШИМ","RCL-монитор","ИК-приёмник","Оптрон","Самопроверка","Калибровка","Контраст","Язык","Выход"].map(win):
   ["PWM","RCL Monitor","IR detector","Opto Coupler","Test","Adjustment","Contrast","Language","Exit"]).filter((_,i)=>BOTH||i!==7);
  const size=Math.abs(sym.NV_Adjust_1-sym.NV_Adjust_2),at=[sym.NV_Adjust_1,sym.NV_Adjust_2];
  const ram=()=>[...d.slice(sym.NV,sym.NV+size)];
  const measure=hooks[address('TestKey')],clear=hooks[address('LCD_Clear')];
  const damage=i=>{mem.memory[at[i]]^=16}; // or repair
  let shown=[],since=0; // first line of each screen and how long it was visible, in seconds
  const replaced=()=>{shown.push([rows()[0],(cpu.cycles-since)/8e6]);since=cpu.cycles};
  entry('LCD_Clear',()=>{replaced();clear()});
  entry('T4_Splash',replaced);
  let called=0,down=true,cancel=false,seen=[],wanted=SELECT;
  // The button bounces when it's released. With a delay, a new tap follows the release, and
  // "seen" gets the item that is marked then.
  const press=(ms,delay)=>{
   called=0;down=true;p.setPin(7,false);
   cpu.addClockEvent(()=>{
    p.setPin(7,true);
    cpu.addClockEvent(()=>p.setPin(7,false),5*8000);cpu.addClockEvent(()=>p.setPin(7,true),15*8000);
    if(ms===TAP)called=0; // wait until the menu has moved the mark
    if(delay)cpu.addClockEvent(()=>{seen.push(markedItem());press(TAP)},delay*8000);
    else down=false;
   },ms*8000);
  };
  const menuRows=(title,...items)=>assert.deepEqual(rows(),[title+":","*"+items[0],...items.slice(1)]);
  // Tap until an item is marked and then hold.
  function* select(title,item,delay){
   for(let n=0;yield title,markedItem()!=="*"+item;n++){assert(n<10,item);press(TAP)}
   press(HOLD,delay);
  }
  function* adjustment(item){yield* select(SELECT,ADJUST);yield* select(ADJUST+":",item)}
  // It gives the first line of the next screen that waits for the button, and goes on there.
  const script=(function*(){
   const old=Uint8Array.from(mem.memory);
   let values;
   const unchanged=()=>{assert.deepEqual(mem.memory,old);assert.deepEqual(ram().slice(0,-1),values.slice(0,-1))};
   // The second press that opened the menu was a long one.
   const items=[];
   do{yield SELECT;values??=ram();items.push(markedItem().slice(1));press(TAP)}while(items.length<ITEMS.length);
   assert.deepEqual(items,ITEMS);
   // It has started with damaged values for the socket. Nobody may be there to press TEST.
   const error=shown.find(([line])=>line===CHECKSUM);
   assert(error?.[1]>1.9&&error[1]<2.1,"the error at the start is visible for 2 s: "+error);
   damage(0);
   yield* select(SELECT,ADJUST);
   yield ADJUST+":";menuRows(ADJUST,START,SAVE,LOAD,SHOW,BACK);checkScreen("adjust-menu");press(HOLD);
   yield ERROR;press(HOLD); // invalid values, they are never offered for saving
   yield SELECT;assert.equal(markedItem(),"*"+ITEMS[0]);assert.equal(adjustments(),1);unchanged();
   cancel=true;yield* adjustment(START);
   yield SHORT[0];press(HOLD);
   yield SELECT;assert.equal(adjustments(),2);unchanged();
   cancel=false;
   let adjusted;
   // Hold TEST to leave the values, tap soon after the release and save.
   for(const [n,delay] of [100,150,200].entries()){
    mem.memory.fill(255,at[1],at[1]+size);old.fill(255,at[1],at[1]+size);
    yield* adjustment(START);
    yield "Ri-";assert.equal(adjustments(),3+n);press(HOLD,delay);
    yield SAVE+":";assert.equal(markedItem(),"*"+LEADS,delay+" ms after the release");
    assert.deepEqual(mem.memory,old);
    adjusted=ram();assert.notDeepEqual(adjusted,values);
    press(HOLD);
    yield SELECT;
    assert.deepEqual(ram().slice(0,-1),adjusted.slice(0,-1));
    old.set(ram(),at[1]);assert.deepEqual(mem.memory,old); // only this profile
   }
   // all other ways back to the main menu
   yield* adjustment(SAVE);yield SAVE+":";menuRows(SAVE,SOCKET,LEADS,BACK);checkScreen("save");yield* select(SAVE+":",BACK);
   // Each tap counts as soon as an item is marked, in every menu. A tap before that may be ignored.
   seen=[];
   const counts=(items,delay)=>{
    const first=seen.at(-1),now=items.indexOf(markedItem().slice(1));
    assert(first?first==="*"+items[0]&&now===1:now<2,`${row(1)} ${delay} ms after the release: ${first}, ${markedItem()}`);
   };
   for(let delay=20;delay<=200;delay+=10){
    yield* select(SELECT,ADJUST,delay);yield ADJUST+":";counts([START,SAVE],delay);
    yield* select(ADJUST+":",SAVE,delay);yield SAVE+":";counts([SOCKET,LEADS],delay);
    yield* select(SAVE+":",BACK,delay);yield SELECT;counts(ITEMS,delay);
   }
   assert.equal(seen.length,57);assert(seen.slice(-30).every(Boolean),"visible 110 ms after the release");
   yield* adjustment(LOAD);yield LOAD+":";menuRows(LOAD,SOCKET,LEADS,BACK);checkScreen("load");yield* select(LOAD+":",BACK);
   yield* adjustment(SHOW);yield "Ri-";press(HOLD);
   yield* adjustment(BACK);
   yield SELECT;assert.deepEqual(mem.memory,old);assert.deepEqual(ram().slice(0,-1),adjusted.slice(0,-1));
   // Damaged values are refused. The error stays until TEST is pressed, then the menu is back.
   damage(1);shown=[];
   yield* adjustment(LOAD);yield* select(LOAD+":",LEADS);
   yield CHECKSUM;down=true;
   cpu.addClockEvent(()=>{assert.deepEqual(rows(),[CHECKSUM,ERROR,">"]);press(TAP)},4000*8000); // longer than WaitKey() in continuous mode
   yield SELECT;assert.equal(markedItem(),"*"+ITEMS[0]);assert(!shown.some(([line])=>line===DONE));assert.equal(runs,1);
   assert.deepEqual(ram().slice(0,-1),values.slice(0,-1)); // the defaults
   damage(1);assert.deepEqual(mem.memory,old);
   // Loading closes the menu, and the next press measures.
   for(const [i,item] of [[1,LEADS],[0,SOCKET]]){
    const before=runs;
    yield* adjustment(LOAD);yield* select(LOAD+":",item);
    yield DONE;assert.deepEqual(ram(),[...old.slice(at[i],at[i]+size)]);assert.equal(runs,before);press(TAP);
    yield "";assert.equal(runs,before+1);press(TAP);cpu.addClockEvent(()=>press(TAP),150*8000);
   }
   yield* select(SELECT,EXIT);
   yield DONE;assert.equal(runs,3);assert.deepEqual(mem.memory,old);
  })();
  script.next();
  damage(0);
  entry('MainMenu',()=>{if(!menu)press(HOLD);menu=true});
  entry('TestKey',()=>{
   if(!menu)return result();
   const time=d[24]|d[25]<<8;
   if(time===1000||time===100&&!cancel)return measure(); // while it's adjusting
   // The menus turn the tester off after 60 s, but not in continuous mode, see TestKey()
   // and the "timeout" mode.
   if(markedItem()||rows()[0]===CHECKSUM)assert.equal(d[sym.Cfg+1]&32,CONTINUOUS?0:32,"power-off in the menu "+rows()[0]);
   if(rows()[0]===CHECKSUM)assert(d[22]&16,"it checks the battery"); // CHECK_BAT
   const call=called=cpu.cycles;
   cpu.addClockEvent(()=>{
    while(called===call&&!down&&!done){ // until it presses the button
     assert(rows()[0]?.startsWith(wanted)||!wanted,wanted+" expected: "+JSON.stringify(rows()));
     const step=script.next();
     wanted=step.value;done=step.done;
    }
   },40*8000);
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
const release=CONTINUOUS?5600000:{continuous:5600000,damaged:20000000,defaults:20000000}[mode]??800000;
// The battery is checked about 10 s after the result.
// In continuous mode, CYCLE_DELAY in milliseconds is most of the time of an attempt.
const end=mode==="continuous"?40000000+LAST*(8000*setting("CYCLE_DELAY")+8000000):{timeout:560000000,drained:240000000,profiles:2000000000}[mode]??80000000;
// This loop runs for every instruction, so the mode is only checked once.
const MENU=mode==="menu",TAP=mode==="tap",HOLD=mode==="hold",REFUSED=["erased","damaged"].includes(mode),ONCE=["card","defaults"].includes(mode);
// With remote commands, it waits for TEST or a command before it starts probing.
const COMMANDS="Info" in sym;
while(cpu.cycles<end){
 if(COMMANDS&&released)p.setPin(7,cpu.cycles<24e6||cpu.cycles>24.8e6);
 if(!released&&cpu.cycles>release){p.setPin(7,true);released=true}
 if(start&&(MENU||TOOL)&&!menu){ // two presses of 50 ms, 100 ms apart
   const ms=(cpu.cycles-start)/8000-1000;
   p.setPin(7,!(ms>=0&&ms<50||ms>=150&&ms<(mode==="profiles"?2000:200)));
 }
 if(menu&&MENU||TOOL&&done)break;
 if(start&&(TAP||HOLD)&&!pressed&&cpu.cycles>start+8000000){p.setPin(7,false);pressed=true}
 if(pressed&&!done&&cpu.cycles>start+(HOLD?12000000:8800000)){p.setPin(7,true);done=true}
 const hook=hooks[cpu.pc];
 if(hook)hook();
 if(REFUSED&&!off&&cpu.cycles>8e6&&!(d[0x2b]&64))off=cpu.cycles; // PD6 is low
 if(start&&ONCE||runs>LAST&&mode!=="profiles"||off)break;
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
if(mode==="profiles"){assert(done&&!off);console.log("Profiles OK after",cpu.cycles/8e6,"s")}
if(mode==="menu"){assert(menu&&runs===1);console.log("Menu OK")}
if(mode=='continuous'){
 console.log({runs,off});
 if(CYCLES&&CYCLE_MAX<255){assert(off);assert.equal(runs,LAST);checkPowerOff()}
 else assert(!off&&runs>LAST);
}

if(mode==="tap"){assert(pressed&&done&&runs===2);console.log("Manual re-test OK")}
if(mode==="hold"){assert(pressed&&off&&runs===1);console.log("Turned off with TEST")}
