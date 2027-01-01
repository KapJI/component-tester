/*
 * SPDX-License-Identifier: EUPL-1.2
 * Copyright (c) 2026 Ruslan Sayfutdinov
 */

// Regression tests. They call functions of the compiled firmware and replace
// only the hardware access below them, such as single ADC readings.
//
//   node test.cjs BUILD_DIR [OTHER_BUILD_DIR...]
//
// The other builds have different EEPROM layouts and are used for checking that
// their EEPROM data and adjustment profiles are refused. The first one also has
// another profile format.

const fs = require('fs'), path = require('path'), a = require('avr8js');
const test = require('node:test'), assert = require('node:assert/strict');

function load(dir) {
  const read = (f, e) => fs.readFileSync(path.join(dir, f), e);
  const sym = {};
  for (const [, adr, name] of read('symbols', 'utf8').matchAll(/^(\w+) \w (\w+)$/gm))
    sym[name] = parseInt(adr, 16) & 65535;
  const ret = read('dis', 'utf8').match(/^ +([a-f0-9]+):\s+08 95\s+ret/m)[1];
  // both profiles are stored back to back
  const size = Math.abs(sym.NV_Adjust_1 - sym.NV_Adjust_2);
  assert(size === 11 || size === 17, 'known profile formats');
  return {dir, flash: read('flash.bin'), eeprom: read('eeprom.bin'), sym, size,
          ret: parseInt(ret, 16) / 2, pairs: size === 17};
}

const args = process.argv.slice(2);
assert(args.length, 'usage: node test.cjs BUILD_DIR [OTHER_BUILD_DIR...]');
const fw = load(args[0]), others = args.slice(1).map(load), other = others[0];
const {sym} = fw, BOTH = 'NV_Language' in sym; // built with UI_ENGLISH_RUSSIAN
const RUSSIAN = BOTH ? process.env.T4_LANGUAGE === 'ru' : fw.eeprom[sym.DischargeFailed_str] >= 0xc0;
if (process.env.T4_LANGUAGE)      // check.sh sets the language of the build
  assert.equal(RUSSIAN ? 'ru' : 'en', process.env.T4_LANGUAGE, 'language of the firmware');
const CONFIG = fs.readFileSync(path.join(args[0], 'config.h'), 'latin1');
const POINT = /^#define UI_COMMA\b/m.test(CONFIG) ? ',' : '.';   // in readings
const END = 0x3ffe;   // return address of the tested function
const PROBES = 3, ERROR = 1, DISCHARGE = 1, DETECTION = 2;
const skip = () => {};            // hook for a void function
const u16 = n => [n & 255, n >> 8], u32 = n => [...u16(n & 65535), ...u16(n >>> 16)];
const s8 = n => n << 24 >> 24;

function cpu(eeprom = fw.eeprom) {
  const prog = new Uint16Array(16384).fill(0xffff);
  new Uint8Array(prog.buffer).set(fw.flash);
  const c = new a.CPU(prog, 2048), mem = c.eeprom = new a.EEPROMMemoryBackend(1024), d = c.data;
  mem.memory.set(eeprom);
  new a.AVREEPROM(c, mem);
  new a.AVRTimer(c, a.timer0Config);
  new a.AVRTimer(c, a.timer1Config);
  for (const p of 'BCD') new a.AVRIOPort(c, a['port' + p + 'Config']);
  c.adc = new a.AVRADC(c, a.adcConfig);
  d.set(u16(0x8ee), 93);          // stack with END as return address
  d[0x8ef] = END >> 8;
  d[0x8f0] = END & 255;
  d.set(u16(1100), sym.Cfg + 6);  // Cfg.Bandgap
  d.set(u16(5000), sym.Cfg + 8);  // Cfg.Vcc
  if (BOTH) d[sym.Language] = +RUSSIAN;
  return c;
}

// Run a function until it returns. A hook replaces the function it's named after.
// "watch" is called before each instruction and stops the run by returning true.
function call(c, name, hooks = {}, watch, limit = 2e8) {
  const map = new Map();
  for (const f in hooks) {
    // the display functions depend on the configuration
    assert(sym[f] || /^(Display_|LCD_)/.test(f), f + ' exists');
    if (sym[f]) map.set(sym[f] / 2, hooks[f]);
  }
  c.pc = sym[name] / 2;
  while (c.pc !== END) {
    assert(c.cycles < limit, name + ' returns');
    const hook = map.get(c.pc);
    if (hook) {
      const v = hook(c.data);
      if (v !== undefined) c.data.set(u16(v), 24);
      c.pc = fw.ret;
    }
    if (watch?.(c)) return;
    a.avrInstruction(c);
    c.tick();
  }
  return c.data[24];
}

// Displayed text of a string in the EEPROM
function stored(name) {
  const c = cpu();
  let text = '';
  c.data.set(u16(sym[name]), 24);
  call(c, 'Display_EEString', {LCD_Char: d => { text += String.fromCharCode(d[24]); }});
  return text;
}


/* lookup tables */

const TABLES = {   // name: [ID, first input, last input, last factor]
  SmallCap: [1, 1000, 1400, 648], LargeCap: [2, 300, 1400, 4336], Inductor: [3, 200, 975, 271]};

for (const [name, [id, first, last, end]] of Object.entries(TABLES))
  test(`${name} table: endpoints and monotonic`, () => {
    const factor = v => {
      const c = cpu();
      c.data.set(u16(v), 24);
      c.data[22] = id;
      call(c, 'GetFactor');
      return c.data[24] | c.data[25] << 8;
    };
    assert.equal(factor(last), end);
    assert.equal(factor(last + 1), end);
    assert.equal(factor(last + 100), end);
    assert(factor(last - 1) >= end);
    assert.equal(factor(first - 1), factor(first));
    assert.equal(factor(0), factor(first));
    let prev = Infinity;
    for (let v = first - 20; v <= last + 20; v++) {
      const f = factor(v);
      assert(f <= prev, `factor rises at ${v}`);
      prev = f;
    }
  });


/* low resistance */

// Measure a resistor below 10 Ohms between two probes. The probes are at "low"
// and "high" mV while it's measured and "left" mV remain after discharging.
// "known" is the result of the opposite direction in 0.01 Ohms.
function lowResistor({left = 0, low = 150, high = 150, known}) {
  const c = cpu(), d = c.data, readings = [140, 147, 0, 0, 4850, 4843];
  d.set([200, 0, 220, 0, 20, 0], sym.NV);        // R0 is 0.20 Ohms
  if (fw.pairs) d.set([20, 0, 20, 0], sym.NV + 6);
  d[24] = 1;                                     // probe IDs
  d[22] = 0;
  d[20] = 2;
  call(c, 'UpdateProbes');
  d.set(u16(0x8ee), 93);                         // start again with a new stack
  d[0x8ef] = END >> 8;
  d[0x8f0] = END & 255;
  if (known !== undefined) {
    d.set([1, 0, -2, ...u32(known)], sym.Resistors);
    d[sym.Check + 4] = 1;
  }
  c.writeData(0x7a, 0x86);                       // enable the ADC
  c.adc.channelValues.fill(low / 1000);
  c.adc.channelValues[1] = high / 1000;
  const read = () => readings.length ? readings.shift() : left;
  call(c, 'CheckResistor', {ReadU: read, ReadU_5ms: read, MilliSleep: skip});
  const check = d.slice(sym.Check, sym.Check + 9), r = sym.Resistors;
  return {found: check[0], type: check[1], probe: check[6], mV: check[7] | check[8] << 8,
          resistors: Array.from({length: check[4]}, (_, i) =>
            [s8(d[r + 7 * i + 2]), d[r + 7 * i + 3] | d[r + 7 * i + 4] << 8])};
}

test('low resistance is measured, also of a short', () => {
  const short = lowResistor({});
  assert.deepEqual(short.resistors, [[-2, 0]]);
  assert.equal(lowResistor({known: 0}).found, 10);
  const ohm = lowResistor({high: 158});
  assert.equal(ohm.resistors.length, 1);
  const [scale, value] = ohm.resistors[0];
  // 8 mV at 6.9 mA minus R0
  assert(scale === -2 && Math.abs(value - 96) < 10, String(value));
  assert.equal(lowResistor({high: 158, known: 100}).found, 10);
});

test('a failed discharge is not a low resistance', () => {
  for (const known of [undefined, 0, 100])
    assert.deepEqual(lowResistor({left: 765, known}), {
      found: ERROR, type: DISCHARGE, probe: 0, mV: 765,
      resistors: known === undefined ? [] : [[-2, known]]}, `known ${known}`);
});


/* failed discharge while probing */

const COMP = {CAPACITOR: 11, DIODE: 20, PUT: 35};
const found = ({data: d}) => [d[sym.Check], d[sym.Check + 1], d[sym.Check + 6],
                              d[sym.Check + 7] | d[sym.Check + 8] << 8];

// Start another call after the last one has returned.
function again(c, name, args, hooks) {
  c.data.set(u16(0x8ee), 93);
  c.data[0x8ef] = END >> 8;
  c.data[0x8f0] = END & 255;
  args.forEach((v, i) => { c.data[24 - 2 * i] = v; });
  call(c, name, hooks);
}

// Check the probes 1, 2 and 3 with readings in mV, then the other combinations.
// "rest" is used for more readings than expected.
const OTHERS = [[1, 0, 2], [0, 2, 1], [2, 0, 1], [1, 2, 0], [2, 1, 0]];
function probing(readings, hooks, others = OTHERS, rest = 0) {
  const c = cpu(), read = () => readings.length ? readings.shift() : rest;
  const all = {ReadU: read, ReadU_5ms: read, MilliSleep: skip, CheckDepletionModeFET: skip,
               ...hooks};
  again(c, 'CheckProbes', [0, 1, 2], all);
  const first = found(c), alternative = c.data[sym.Check + 3];
  for (const ids of others)
    again(c, 'CheckProbes', ids, all);
  again(c, 'CheckAlternatives', [], all);
  return {first, alternative, last: found(c)};
}

// Fail to discharge probe 3 with 765 mV left.
const undischarged = d => {
  d.set([ERROR, DISCHARGE], sym.Check);
  d.set([2, ...u16(765)], sym.Check + 6);
};
const FAILED = [ERROR, DISCHARGE, 2, 765];

test('a failed discharge is kept after a possible PUT', () => {
  // conducting until the gate is pulled up
  const put = [4000, 4000, 4000, 4000, 4900, 4000, 4800, 0];
  const r = probing([...put], {DischargeProbes: undischarged});
  assert.deepEqual(r, {first: FAILED, alternative: COMP.PUT, last: FAILED});
  // the PUT is still found without a failure
  assert.equal(probing([...put], {CheckDiode: skip, CheckResistor: skip}, []).last[0], COMP.PUT);
});

test('a failed discharge is kept after a possible PNP transistor', () => {
  // 1000 mV would look like an NPN transistor in the next check. Discharging
  // fails only once, otherwise measuring that one sets the error again.
  let caps = 0, ujt = 0;
  const pnp = [100, 100, 4000, 3000, 2000], hooks = {
    MeasureCap: d => { if (!caps++) undischarged(d); }, Get_hFE_C: () => 0, GetLeakageCurrent: skip,
    CheckThyristorTriac: () => 0};
  let r = probing([...pnp], {...hooks, CheckUJT: () => { ujt++; }}, OTHERS, 1000);
  assert.deepEqual([r.first, r.last, caps, ujt], [FAILED, FAILED, 1, 0]);

  // The UJT check could measure a low resistance and fail with 1000 mV left.
  caps = 0;
  r = probing([...pnp, 140, 147, 0, 0, 4850, 4843], hooks, OTHERS, 1000);
  assert.deepEqual([r.first, r.last], [FAILED, FAILED]);
});

test('only the first failed discharge is reported', () => {
  const c = cpu();
  let mV = 765;
  const hooks = {ReadU: () => mV, MilliSleep: skip};
  again(c, 'DischargeProbes', [], hooks);
  const first = found(c);
  assert.deepEqual([first[0], first[1], first[3]], [ERROR, DISCHARGE, 765]);
  mV = 1000;
  again(c, 'DischargeProbes', [], hooks);
  assert.deepEqual(found(c), first);
});

test('a failed discharge is kept after measuring a capacitance', () => {
  for (const fails of [true, false]) {
    const c = cpu();
    again(c, 'MeasureCap', [2, 0, 0], {
      DischargeProbes: skip, LargeCap: () => 2,
      SmallCap: d => {
        d.set([0, 2, -12, ...u32(470000), ...u32(470043)], d[24] | d[25] << 8);
        if (fails) undischarged(d);
        return 0;
      }});
    if (fails) assert.deepEqual(found(c), FAILED);
    else assert.equal(found(c)[0], COMP.CAPACITOR);
  }
});


/* RCL monitor */

// Run the monitor until it has shown a number of readings, then press TEST twice.
// Returns the values of each card, and checks that the probes aren't driven while it
// waits for the button.
function monitor(rounds, hooks) {
  const c = cpu(), d = c.data, shown = [];
  let grid = [], x = 1, y = 1;
  d.set(DEFAULTS, sym.NV);
  const idle = () => assert.deepEqual([d[0x27], d[0x28], d[0x24], d[0x25]], [0, 0, 0, 0]);
  again(c, 'Monitor_RCL', [], {
    MilliSleep: skip, ProbePinout: skip,
    LCD_Clear: () => { grid = []; x = y = 1; },
    T4_Begin: () => { grid = []; x = y = 1; },
    LCD_CharPos: () => { x = d[24]; y = d[22]; },
    LCD_Char: () => { (grid[y] ??= [])[x++] = String.fromCharCode(d[24]); },
    Display_NextLine: () => { x = 1; y++; },
    TestKey: () => {
      idle();
      shown.push([d[sym.kind] === 206 && 'warning', ...[1, 2, 3].map(n => (grid[n] || []).join(''))]
        .filter(Boolean).join(' '));
      return shown.length < rounds ? 0 : 3;
    }, ...hooks});
  idle();
  return shown;
}

const MONITOR = {skip: !sym.Monitor_RCL && 'needs the RCL monitor'};
const WARNING = 'warning 765mV', OHM = '\x04';

// Voltage in mV with a resistor between the probes 1 and 3. The driven pins
// have 20 or 22 Ohms.
function resistorVoltage(d, ohm, probe) {
  const node = n => {
    let g = 1e-9, i = 0;
    for (const [ddr, port, bit, r] of [[0x27, 0x28, n, 0], [0x24, 0x25, 2 * n, 680],
                                       [0x24, 0x25, 2 * n + 1, 470000]])
      if (d[ddr] >> bit & 1) {
        const high = d[port] >> bit & 1, s = 1 / (r + (high ? 22 : 20));
        g += s;
        i += high ? 5000 * s : 0;
      }
    return [g, i];
  };
  const [g, i] = node(probe);
  if (probe === 1) return Math.floor(i / g);
  const [h, k] = node(2 - probe), s = 1 / ohm;
  return Math.floor((i * (h + s) + k * s) / ((g + s) * (h + s) - s * s));
}

test('RCL monitor: the probes are not driven after measuring a resistor', MONITOR, () => {
  const read = d => resistorVoltage(d, 9920, d[24] & 15);
  const shown = monitor(3, {ReadU: read, ReadU_5ms: read, ReadU_20ms: read});
  assert.equal(shown.length, 3);
  for (const s of shown) {
    assert(s.endsWith(OHM), s);
    const ohm = parseFloat(s.replace(POINT, '.')) * (s.includes('k') ? 1000 : 1);
    assert(Math.abs(ohm - 9920) < 200, s);
  }
});

test('RCL monitor: nothing is measured before the probes are discharged', MONITOR, () => {
  let discharged = 0, measured = 0;
  const shown = monitor(3, {
    DischargeProbes: d => { if (++discharged < 3) undischarged(d); },
    CheckResistor: () => { assert.equal(discharged, 3); measured++; },
    LargeCap: () => { assert(discharged >= 3); return 1; }});
  assert.deepEqual([shown, measured], [[WARNING, WARNING, '-'], 1]);
});

// A capacitor of 470 nF. Discharging fails before or after measuring the ESR.
for (const when of ['before', 'after'])
  test(`RCL monitor: a failed discharge ${when} measuring the ESR is shown`, MONITOR, () => {
    let round = 0;
    const shown = monitor(3, {
      DischargeProbes: skip, CheckResistor: skip,
      MeasureCap: d => {
        d.set([0, 2, -12, ...u32(470000), ...u32(470043)], sym.Caps);
        d[sym.Check] = COMP.CAPACITOR;
      },
      MeasureESR: d => {
        if (++round !== 2) return 37;
        undischarged(d);
        return when === 'before' ? 65535 : 37;
      }});
    const reading = `470${POINT}0nF 0${POINT}37${OHM}`;
    assert.deepEqual(shown, [reading, WARNING, reading]);
  });


/* self-adjustment */

const CAPZERO = sym.NV + (fw.pairs ? 10 : 6), PRIOR = 43;
const PRIOR_R = fw.pairs ? [77, 0, 77, 0, 77, 0] : [77, 0];
const zeros = d => [...d.slice(CAPZERO, CAPZERO + (fw.pairs ? 3 : 1))];

const PRIOR_NV = [201, 0, 221, 0, ...PRIOR_R, ...Array(fw.pairs ? 3 : 1).fill(PRIOR), 2, -3 & 255, 11, 99];

// Run an adjustment with a prior C0 of 43 pF and R0 of 0.77 Ohms.
// fail: [capacitance sample, 'before' or 'after'], failR: resistance sample,
// low and high: mV across the internal resistors, skip: step ended by a key press
function adjust({check = [0], diodes = [], fail = [], failR, low = 150, high = 150, skip: step}) {
  const c = cpu(), d = c.data;
  d.set(check, sym.Check);
  d.set(diodes, sym.Diodes);
  d.set(PRIOR_NV, sym.NV);
  let steps = 0, caps = 0, measured = false, samples = 0, resistors = 0;
  const hooks = {
    ShortCircuit: () => 1, TestKey: () => ++steps === step ? 1 : 0, ShowAdjustmentValues: skip,
    // 0.10, 0.20 and 0.30 Ohms
    SmallResistor: () => {
      if (++resistors === failR) {
        d.set([ERROR, DISCHARGE], sym.Check);
        return 0;
      }
      return 10 + 10 * ((resistors - 1) % PROBES);
    },
    ReadU_5ms: () => d[0x28] ? 5000 - high : low,
    LargeCap: () => {
      if (caps === fail[0] && fail[1] === 'before') {
        d.set([ERROR, DISCHARGE], sym.Check);
        return 0;
      }
      // 38, 42 and 46 pF
      const pF = 38 + 4 * ((caps - 1) % PROBES);
      d.set([1, 0, -12, ...u32(pF), ...u32(pF)], d[24] | d[25] << 8);
      measured = true;
      samples++;
      return 1;
    },
    DischargeProbes: () => {
      if (measured && caps === fail[0] && fail[1] === 'after')
        d.set([ERROR, DISCHARGE], sym.Check);
    }};
  for (const f of ['LCD_Clear', 'LCD_Char', 'Display_EEString', 'Display_EEString_Space',
                   'Display_NextLine', 'Display_Value2', 'Display_Space', 'Display_Char'])
    hooks[f] = skip;
  const success = call(c, 'SelfAdjustment', hooks, ({pc}) => {
    if (pc === sym.MeasureCap / 2) {
      caps++;
      measured = false;
    }
  });
  return {success, samples, nv: [...d.slice(sym.NV, sym.NV + fw.size)], zeros: zeros(d), rzero: [...d.slice(sym.NV + 4, CAPZERO)]};
}

const PREVIOUS = {
  'nothing': {},
  'resistor': {check: [10, 0, 0, 0, 1, 0]},
  'diode': {check: [20, 0, 0, 0, 0, 1], diodes: [0, 1]},
  'reversed diode': {check: [20, 0, 0, 0, 0, 1], diodes: [1, 0]},
  'NPN': {check: [30, 1, 0, 0, 0, 2], diodes: [1, 2, 0, 0, 0, 0, 1, 0]},
  'failed discharge': {check: [ERROR, DISCHARGE]}};

for (const [name, state] of Object.entries(PREVIOUS))
  test(`adjustment after: ${name}`, () => {
    const r = adjust(state);
    assert.equal(r.success, 1);
    assert.equal(r.samples, 15);
    assert.deepEqual(r.zeros, fw.pairs ? [38, 42, 46] : [42]);
    assert.deepEqual(r.rzero, fw.pairs ? [10, 0, 20, 0, 30, 0] : [20, 0]);
  });

for (const when of ['before', 'after'])
  test(`adjustment refuses a failed discharge ${when} any sample`, () => {
    for (let sample = 1; sample <= 15; sample++) {
      const r = adjust({fail: [sample, when]});
      assert.equal(r.success, 0, `sample ${sample}`);
      assert.deepEqual(r.nv, PRIOR_NV, `sample ${sample}`);
    }
  });

test('adjustment refuses a failed discharge at any resistance sample', () => {
  for (let sample = 1; sample <= 15; sample++) {
    const r = adjust({failR: sample});
    assert.equal(r.success, 0, `sample ${sample}`);
    assert.deepEqual(r.nv, PRIOR_NV, `sample ${sample}`);
  }
});

test('failed adjustment keeps all previous values', () => {
  // internal resistance out of range, or a skipped step
  for (const failure of [{low: 200}, {high: 220}, {skip: 1}, {skip: 6}, {skip: 11}, {skip: 16}]) {
    const r = adjust(failure);
    assert.equal(r.success, 0, JSON.stringify(failure));
    assert.deepEqual(r.nv, PRIOR_NV, JSON.stringify(failure));
  }
});


/* comparator and reference offsets */

// Measure a small capacitor. The timer stops at "raw", readings are in mV.
function smallCap(raw, readings, ref, comp) {
  const c = cpu(), d = c.data, offsets = sym.NV + fw.size - 4;
  d.set(u16(sym.Caps), 24);
  d.set([ref, comp], offsets);
  let n = 0, start = 0;
  call(c, 'SmallCap', {DischargeProbes: skip, ReadU: () => readings[n++]}, () => {
    if (!d[0x81]) return;                        // timer 1 is stopped
    start ||= c.cycles;
    const captured = c.cycles - start >= raw + 64;
    d[0x36] = captured ? d[0x36] | 0x20 : d[0x36] & ~0x20;    // ICF1
    if (captured) d.set(u16(raw & 65535), 0x86);              // ICR1
  }, 4e6);
  // SW_C_VLOSS takes more readings afterwards
  assert(n >= readings.length, 'all readings are used');
  return [s8(d[offsets]), s8(d[offsets + 1])];
}

test('offset correction ignores the measured capacitance', () => {
  for (const raw of [110062, 110066, 110071, 110082])
    assert.deepEqual(smallCap(raw, [1110, 976, 976, 970], 0, 0), [6, 4]);
});

test('offset correction adds to the prior reference offset', () =>
  assert.deepEqual(smallCap(110066, [1110, 976, 976, 970], 3, 2), [9, 4]));

test('offset correction refuses invalid reference readings', () => {
  for (const refs of [[976, 1], [976, 0], [1, 976], [0, 0], [0, 1], [1, 0], [1, 1], [4, 5],
                      [20, 22], [100, 98], [499, 499], [500, 499], [499, 500]])
    for (const prior of [[3, 2], [-7, 12]])
      assert.deepEqual(smallCap(110066, [1110, 976, ...refs], ...prior), prior, String(refs));
});

test('offset correction accepts the lowest valid reference readings', () =>
  assert.deepEqual(smallCap(110066, [1110, 976, 500, 500], 3, 2), [3, 10]));


/* adjustment profiles */

const IDS = [1, 2];
const DEFAULTS = [...fw.eeprom.slice(sym.NV_Adjust_1, sym.NV_Adjust_1 + fw.size - 1)];

// profile with valid checksum: RiL 20 Ohms, RiH 22 Ohms, r and c for each pair
function profile({pairs}, r = [20, 20, 20], c = [43, 43, 43], rest = [2, -3, 11]) {
  const p = [...u16(200), ...u16(220), ...(pairs ? r : r.slice(0, 1)).flatMap(u16),
             ...(pairs ? c : c.slice(0, 1)), ...rest].map(n => n & 255);
  return [...p, p.reduce((x, y) => x + y) & 255 || 1];
}

function eeprom(build, id, data = []) {
  const e = new Uint8Array(1024).fill(255);
  e.set(build.eeprom);
  e.set(data, build.sym['NV_Adjust_' + id]);
  return e;
}

function loadProfile(image, id) {
  const c = cpu(image), d = c.data;
  let warned = false;
  d[24] = 1;                                     // STORAGE_LOAD
  d[22] = id;
  const hooks = {LCD_Clear: () => { warned = true; }};
  for (const f of ['Display_EEString', 'Display_NL_EEString', 'Display_EEString_Center',
                   'Display_NL_EEString_Center', 'Display_CenterLine'])
    hooks[f] = skip;
  call(c, 'ManageAdjustmentStorage', hooks);
  assert.equal(d[24], warned ? 0 : 1, 'result');
  return {warned, values: [...d.slice(sym.NV, sym.NV + fw.size - 1)]};
}

for (const id of IDS) {
  test(`profile ${id}: defaults and saved values load`, () => {
    assert.deepEqual(loadProfile(eeprom(fw, id), id), {warned: false, values: DEFAULTS});
    for (const p of [profile(fw), profile(fw, [0, 149, 30], [100, 0, 46], [-100, 100, 63])])
      assert.deepEqual(loadProfile(eeprom(fw, id, p), id),
                       {warned: false, values: p.slice(0, -1)});
  });

  test(`profile ${id}: damaged values are refused`, () => {
    const p = profile(fw), refused = {warned: true, values: DEFAULTS};
    for (let i = 0; i < p.length; i++) {
      const bad = [...p];
      bad[i] ^= 0x10;
      assert.deepEqual(loadProfile(eeprom(fw, id, bad), id), refused, `byte ${i}`);
    }
    // a zero checksum means defaults
    assert.deepEqual(loadProfile(eeprom(fw, id, [...p.slice(0, -1), 0]), id), refused);
    // values out of range with a valid checksum
    for (const bad of [profile(fw, [150, 150, 150]), profile(fw, [0, 0, 0], [101, 101, 101]),
                       profile(fw, [0, 0, 0], [0, 0, 0], [0, 0, 64])])
      assert.deepEqual(loadProfile(eeprom(fw, id, bad), id), refused);
  });

  test(`profile ${id}: saving and loading`, () => {
    const c = cpu(), d = c.data, p = profile(fw);
    d.set(p, sym.NV);
    d[24] = 2;                                   // STORAGE_SAVE
    d[22] = id;
    call(c, 'ManageAdjustmentStorage');
    assert.equal(d[24], 1, 'result');
    const image = c.eeprom.memory;
    assert.deepEqual(image, eeprom(fw, id, p), 'nothing else is changed');
    assert.deepEqual(loadProfile(image, id), {warned: false, values: p.slice(0, -1)});
    assert.deepEqual(loadProfile(image, 3 - id), {warned: false, values: DEFAULTS});
  });

  test(`profile ${id}: values from another layout are refused`,
       {skip: !other && 'needs a second build'}, () => {
    assert.notEqual(other.size, fw.size);
    for (const r of [0, 1, 20, 149])
      for (const c of [0, 43, 100])
        for (const offsets of [[0, 0, 11], [2, -3, 11]]) {
          const p = profile(other, [r, 20, 30], [c, 42, 46], offsets);
          for (const saved of IDS) {
            const l = loadProfile(eeprom(other, saved, p), id);
            assert.deepEqual(l, {warned: true, values: DEFAULTS},
                             `R ${r}, C ${c}, profile ${saved}`);
          }
        }
  });
}

// The firmware has the size and checksum of the texts and tables of its own build.
const checked = (o, data = o.eeprom) => data.subarray(0, o.sym.EEPROM_CheckSize);
const checksum = data => data.reduce((sum, byte) => (sum * 33 + byte) & 0xffff, 0);
// Builds that differ only in the code have the same data.
const sameData = (a, b) => Buffer.compare(checked(a), checked(b)) === 0;
const foreign = others.filter(o => !sameData(o, fw));

// Plausibility checks can't detect all values from another layout. Without a layout
// identifier the default build accepted this per-pair profile as its profile 2.
test('an EEPROM with another layout is detected',
     {skip: !other && 'needs a second build'}, () => {
  const p = profile(other, [65, 30, 35], [38, 42, 46]);
  for (const o of foreign) {
    assert.notEqual(call(cpu(eeprom(o, 2, profile(o))), 'EEPROM_Mismatch'), 0);
    assert.notEqual(call(cpu(eeprom(o, 1, profile(o))), 'EEPROM_Mismatch'), 0);
  }
  assert.equal(loadProfile(eeprom(other, 2, p), 2).warned, true);
});

// Writing an image doesn't erase the bytes behind it, so a shorter one keeps the end
// of the old data.
test('the end of old EEPROM data is not enough',
     {skip: !other && 'needs a second build'}, () => {
  const over = (old, image) => {
    const e = eeprom(old, 1);
    e.set(image);
    return e;
  };
  for (const o of foreign) {
    assert.notEqual(call(cpu(over(fw, o.eeprom)), 'EEPROM_Mismatch'), 0);
    const e = over(o, fw.eeprom);
    assert.equal(call(cpu(e), 'EEPROM_Mismatch'), 0);
    assert.deepEqual(loadProfile(e, 1), {warned: false, values: DEFAULTS});
  }
});

// This keeps the adjustment when features are enabled or disabled.
const same = others.filter(o => o.size === fw.size);
test('saved profiles can be copied from layouts with the same format',
     {skip: !same.length && 'needs such a build'}, () => {
  const values = {1: profile(fw, [20, 20, 20], [43, 43, 43], [-25, 11, 11]),
                  2: profile(fw, [65, 65, 65], [38, 38, 38])};
  const start = s => Math.min(s.NV_Adjust_1, s.NV_Adjust_2);
  for (const o of same) {
    const saved = eeprom(o, 1, values[1]);
    saved.set(values[2], o.sym.NV_Adjust_2);
    const moved = eeprom(fw, 1);
    moved.set(saved.slice(start(o.sym), start(o.sym) + 2 * fw.size), start(sym));
    assert.equal(call(cpu(moved), 'EEPROM_Mismatch'), 0);
    for (const id of IDS)
      assert.deepEqual(loadProfile(moved, id), {warned: false, values: values[id].slice(0, -1)});
  }
});

test('only other layouts than the default one have an identifier', () => {
  assert.equal('NV_Layout' in sym, fw.pairs);
  if (!fw.pairs) return;
  // also refuses per-pair data without an identifier and with another one
  const legacy = fw.eeprom.filter((_, i) => i !== sym.NV_Layout);
  assert.notEqual(call(cpu(legacy), 'EEPROM_Mismatch'), 0);
  for (const id of [0, 1, 2, 4, 7, 255]) {
    const e = Uint8Array.from(fw.eeprom);
    e[sym.NV_Layout] = id;
    assert.notEqual(call(cpu(e), 'EEPROM_Mismatch'), 0, `identifier ${id}`);
  }
});

// The builds of check.sh, most of them also in the table in docs/en/move-calibration.md.
// Texts are stored before the profiles, so another length of them moves the saved calibration.
const ADDRESS = {default: 743, classic: 731, 'no-battery': 727, serial: 933, russian: 807, 'russian-combined': 812, both: 955, 'both-combined': 960};
for (const {dir, sym} of [fw, ...others]) {
  const name = path.basename(dir);
  test(`the calibration stays at its address in the EEPROM: ${name}`, {skip: !ADDRESS[name] && 'no known address'}, () =>
    assert.equal(Math.min(sym.NV_Adjust_1, sym.NV_Adjust_2), ADDRESS[name]));
}

test('the EEPROM check covers all texts and tables, but no adjustment values', () => {
  const start = Math.min(sym.NV_Adjust_1, sym.NV_Adjust_2);
  assert.equal(sym.EEPROM_CheckSize, start);
  assert.equal(checksum(checked(fw)), sym.EEPROM_CheckSum);
  for (const name in sym)
    if (/_(str|table)$/.test(name) && sym[name] < fw.eeprom.length)
      assert(sym[name] < start, name);
  for (let i = 0; i < fw.eeprom.length; i += i < start - 1 ? Math.min(23, start - 1 - i) : 1) {
    const e = Uint8Array.from(fw.eeprom);
    e[i] ^= 1 << i % 8;
    assert.equal(call(cpu(e), 'EEPROM_Mismatch'), +(i < start), `byte ${i}`);
  }
});

// The images of two builds can have the same size and the same address of most texts.
test('no build accepts the EEPROM data of another one unless they are the same', {skip: !other && 'needs a second build'}, () => {
  const accepts = (o, data) => checksum(checked(o, data)) === o.sym.EEPROM_CheckSum;
  const all = [fw, ...others];
  for (const a of all) for (const b of all) {
    const equal = sameData(a, b), names = `${a.dir}, ${b.dir}`;
    assert.equal(accepts(a, b.eeprom), equal, names);
    // a shorter image has replaced only the start of the data
    if (a.eeprom.length >= b.eeprom.length) continue;
    const mixed = Buffer.from(b.eeprom);
    a.eeprom.copy(mixed);
    assert(accepts(a, mixed), names);
    assert.equal(accepts(b, mixed), equal, names);
  }
});

test('an erased or shifted EEPROM is detected', () => {
  const shifted = new Uint8Array(1024).fill(255);
  shifted.set(fw.eeprom.slice(1));
  assert.equal(call(cpu(), 'EEPROM_Mismatch'), 0);
  assert.notEqual(call(cpu(new Uint8Array(1024).fill(255)), 'EEPROM_Mismatch'), 0);
  assert.notEqual(call(cpu(shifted), 'EEPROM_Mismatch'), 0);
});


/* Fonts */

// Bitmaps of an original font. The returned function gives those of a character.
function font(file, size) {
  const source = fs.readFileSync(path.join(__dirname, 'bitmaps', file), 'latin1')
    .replace(/\/\*[^]*?\*\//g, '');
  const [data, table] = ['FontData', 'FontTable'].map(name => {
    const values = source.match(new RegExp(name + '\\[\\] PROGMEM = {([^}]*)}'))[1]
      .replace(/#else[^]*?#endif/g, ''); // with FONT_EXTRA
    return [...values.matchAll(/0x\w\w/g)].map(Number);
  });
  assert.equal(table.length, 256);
  return char => data.slice(size * table[char], size * (table[char] + 1));
}

// Character with a code of the russian texts and fonts
const win1251 = c => new TextDecoder('windows-1251').decode(Uint8Array.of(c));
// Source with the codes of the firmware
const encoded = file => fs.readFileSync(path.join(__dirname, file), 'utf8')
  .replace(/[ЁёА-я]/g, c => c === 'Ё' ? '\xa8' : c === 'ё' ? '\xb8' : String.fromCharCode(c.charCodeAt() - 0x350));
// Text of a string in the source
const literal = s => s.replace(/"([^"]*)" */g, '$1').replace(/\\(x05|0)/g, (_, c) => c === '0' ? '\0' : '\x05');
// Texts of the cards in the language of the firmware
const TEXTS = Object.fromEntries([...encoded('T4_texts.h')
  .matchAll(/^ *#define ((?:TEXT|TITLE|SMALL)_\w+) +(?:TEXT|BOTH)\((.*), (.*)\)/gm)]
  .map(([, name, ...texts]) => [name, literal(texts[+RUSSIAN])]));

test('the texts of the cards fit and are in the firmware', () => {
  const big = Object.entries(TEXTS).filter(([name]) =>
    !name.startsWith('SMALL_') && (name !== 'TITLE_MONITOR' || sym.Monitor_RCL));
  assert(big.length > 10, 'found the texts');
  for (const [name, text] of big) {
    assert(text.length <= 16, name);
    assert(fw.flash.includes(Buffer.from(text + '\0', 'latin1')), name);
    assert.equal(/[\xc0-\xff]/.test(text), RUSSIAN, name);
  }
});

test('the firmware with both languages has the texts of the others', {skip: !BOTH && 'one language'}, () => {
  const strings = file => Object.fromEntries([...encoded(file)
    .matchAll(/unsigned char (\w+_str)\[\] MEM_TYPE = (".*");/g)].map(([, name, text]) => [name, literal(text)]));
  const originals = ['var_english.h', 'var_russian.h'].map(strings);
  const both = strings('var_english_russian.h');
  delete both.Language_str;
  assert(Object.keys(both).length > 40, 'found the texts');
  for (const name in both) {
    const [english, russian] = originals.map(texts => texts[name]);
    assert(/^[^\x80-\xff]+$/.test(english), 'a Russian letter ends the English text of ' + name);
    // that letter saves the 0
    assert.equal(both[name], english + (/^[\x80-\xff]/.test(russian) ? '' : '\0') + russian, name);
  }
  const names = Object.keys(sym).filter(name => name.endsWith('_str') && originals[0][name] !== undefined);
  assert(names.length > 25);
  for (const name of names) assert.equal(stored(name), originals[+RUSSIAN][name], name);
  assert.equal(stored('Language_str').replace(/[^]/g, c => win1251(c.charCodeAt())), RUSSIAN ? 'Язык' : 'Language');
  assert(Object.keys(both).every(name => !(sym[name] <= sym.Language_str)), 'EEText() needs the lowest address');
  // these have no translation
  for (const name of ['MOS', 'NPN', 'BJT']) assert.equal(stored(name + '_str'), name);
  assert.equal(stored('English_str'), 'English');
  assert.equal(stored('Russian_str').replace(/[^]/g, c => win1251(c.charCodeAt())), 'Русский');
  assert.equal(fw.eeprom[sym.NV_Language], 0, 'English after flashing');
});

test('the texts in the EEPROM fit in a line', () => {
  const text = stored;
  const names = Object.keys(sym).filter(name => name.endsWith('_str') && sym[name] < fw.eeprom.length);
  assert(names.length > 60, 'found the texts');
  for (const name of names) assert(text(name).length <= 16, name);
  // the menu marks an item in the first column
  for (const name of ['PWM', 'Monitor_RCL', 'IR_Detector', 'OptoCoupler', 'Selftest', 'Adjustment',
                      'Contrast', 'Save', 'Load', 'Show', 'Exit', 'Start', 'Back', 'Language', 'Profile1', 'Profile2'])
    if (sym[name + '_str']) assert(text(name + '_str').length <= 15, name);
  // title of the PWM tool with the highest frequency
  if (sym.PWM_str) assert((text('PWM_str') + ' 25000' + text('Hertz_str')).length <= 16, 'PWM');
});

test('the 6x8 font has the original bitmaps of labels and readings', () => {
  const chars = fw.flash.toString('latin1', sym.SmallChars, fw.flash.indexOf(0, sym.SmallChars));
  const eeprom = Buffer.from(fw.eeprom);
  const text = name => eeprom.toString('latin1', sym[name], eeprom.indexOf(0, sym[name]));
  const labels = ['h_FE', 'V_BE', 'I_CEO', 'C_be', 'Vth', 'C_gs', 'R_DS', 'Vf', 'I_DSS', 'V_GSoff',
                  'V_GT', 'V_T', 'R_BB', 'DiodeCap'].map(name => name + '_str')
    .filter(name => name in sym || name !== 'DiodeCap_str') // with both languages it's the end of "NEC"
    .map(text);
  if (sym.h_FE_r_str) labels.push(text('h_FE_r_str')); // SW_REVERSE_HFE
  assert(labels.includes('hFE') && labels.includes('V_GS(off)'), 'found the labels');
  const prefixes = eeprom.toString('latin1', sym.Prefix_table, sym.Resistor_str);
  const source = fs.readFileSync(path.join(__dirname, 'T4.inc'), 'latin1');
  const texts = [...source.matchAll(/"(ESR |R |Vf )"/g)].map(m => m[1]);
  assert.equal(new Set(texts).size, 3);
  for (const [name, text] of Object.entries(TEXTS))
    if (name.startsWith('SMALL_') && (name !== 'SMALL_LOSS' || sym.U_loss_str)) texts.push(text);
  assert(texts.length > 6, 'found the texts of the cards');
  // 0x01 is a diode, 0x04 is omega and 0x05 is micro
  const needed = labels.join('') + texts.join('') + POINT + '0123456789 -AFHV\x04\x05\x01BCDEGSx' +
    prefixes.replaceAll('\0', '') + 'ec';
  for (const c of needed) assert(chars.includes(c), 'no 6x8 character ' + JSON.stringify(c));
  assert.equal(chars.length, new Set(chars).size);

  // the first column of the original font is left out
  const original = font('font_6x8_vf.h', 6);
  const cyrillic = {
    У: '274848483f', т: '04047c0404', ч: '0c1010107c', к: '7c10102844', п: '7c0404047c',
    и: '7c2010087c', в: '7c54545428', н: '7c1010107c', ы: '7c5020007c', б: '3c4a4a4a31',
    П: '7f0101017f',
  };
  for (let i = 0; i < chars.length; i++) {
    const at = sym.SmallFont + 5 * i;
    const letter = win1251(chars.charCodeAt(i));
    assert.deepEqual([...fw.flash.subarray(at, at + 5)],
      cyrillic[letter] ? [...Buffer.from(cyrillic[letter], 'hex')]
                       : original(chars.charCodeAt(i)).slice(1), '6x8 character ' + letter);
  }
});

test('the 9x14 digits are complete', {skip: !sym.BigDigits && 'needs UI_ROUNDED_VALUES'}, () => {
  const digits = Array.from({length: 10}, (_, digit) =>
    Array.from({length: 9}, (_, x) => fw.flash.readUInt16LE(sym.BigDigits + 2 * (9 * digit + x))));
  for (const [digit, columns] of digits.entries()) // from the first to the last of 14 rows
    assert.equal(columns.reduce((all, bits) => all | bits), 0x3fff, 'rows of ' + digit);
  assert.equal(new Set(digits.map(String)).size, 10);
});

const TERMINUS = {skip: !sym.BigFont && 'needs UI_TERMINUS_VALUES'};
test('the 11x22 font has all characters of the large values', TERMINUS, () => {
  const chars = fw.flash.toString('latin1', sym.BigChars, fw.flash.indexOf(0, sym.BigChars));
  const prefixes = fw.eeprom.toString('latin1', sym.Prefix_table, sym.Resistor_str);
  // 0x04 is omega and 0x05 is micro, no main value is as small as femto
  const needed = POINT + '0123456789-AFHV\x04\x05' + prefixes.replaceAll('\0', '').replace('f', '');
  for (const c of needed) assert(chars.includes(c), 'no 11x22 character ' + JSON.stringify(c));
  assert.equal(chars.length, new Set(chars).size);
  const column = (c, x) => fw.flash.readUInt16LE(sym.BigFont + 2 * (9 * chars.indexOf(c) + x - 1));
  for (const c of chars) {
    const columns = Array.from({length: 9}, (_, i) => column(c, i + 1));
    assert(columns.some(Boolean), 'no bitmap for ' + JSON.stringify(c));
  }
  // column 0 comes from the character before
  assert.equal(column('M', 0), 0x3fff);
  assert.equal(column('m', 0), 0x3ff0);
});

test('the 8x8 font has the bitmaps of Rounded Bold and the original symbols', () => {
  const bold = {
    // approved samples
    0: '3e7f41417f3e0000', 1: '00427f7f40000000', '*': '0014083e08140000', ':': '00006c6c00000000',
    A: '7e7f09097f7e0000', C: '3e7f414163220000', I: '00417f7f41000000', L: '7f7f404040400000',
    M: '7f7f020c027f7f00', O: '3e7f41417f3e0000', P: '7f7f09090f060000', R: '7f7f19396f460000',
    S: '464f494979310000', T: '01017f7f01010000', W: '3f7f6038607f3f00', a: '207454547c780000',
    c: '387c44446c280000', d: '387c44447f7f0000', e: '387c54545c180000', i: '00447d7d40000000',
    j: '40c08084fd7d0000', l: '00013f7f40000000', m: '7c7c0438047c7800', n: '7c7c04047c780000',
    o: '387c44447c380000', p: 'fcfc44447c380000', r: '7c7c08040c0c0000', s: '485c545474240000',
    t: '04043e7e44440000', u: '3c7c40407c7c0000',
    // drawn to match them
    2: '426371594f460000', 3: '226349497f360000', 4: '181c167f7f100000', 5: '276745457d390000',
    6: '3e7f49497b320000', 7: '0101797d07030000', 8: '367f49497f360000', 9: '266f49497f3e0000',
    B: '7f7f49497f360000', D: '7f7f41633e1c0000', E: '7f7f494949410000', F: '7f7f090909010000',
    G: '3e7f41497b7a0000', H: '7f7f08087f7f0000', J: '206040407f3f0000', K: '7f7f1c3663410000',
    N: '7f7f0408107f7f00', Q: '3e7f41217f5e0000', U: '3f7f40407f3f0000', V: '1f3f60603f1f0000',
    X: '63771c1c77630000', Y: '070f78780f070000', Z: '6171594d47430000', b: '7f7f44447c380000',
    f: '04047e7f05050000', g: '18bca4a4fc7c0000', h: '7f7f04047c780000', k: '7f7f10386c440000',
    q: '387c4444fcfc0000', v: '1c3c60603c1c0000', w: '3c7c6038607c3c00', x: '446c38386c440000',
    y: '1cbca0a0fc7c0000', z: '4464745c4c440000',
  };
  // cyrillic letters, again first the approved samples
  const cyrillic = {
    И: '7f7f1008047f7f00', Ш: '7f7f407e407f7f00', б: '3c7e4a4979310000', в: '7c7c54547c280000',
    ж: '4428107c10284400', и: '7c7c2010087c7c00', к: '7c7c10386c440000', м: '7c7c0810087c7c00',
    н: '7c7c10107c7c0000', п: '7c7c04047c7c0000', т: '04047c7c04040000', ё: '387d54545d180000',
    // drawn to match them
    Б: '7f7f494979310000', Г: '7f7f010101010000', Д: 'c07e7f417f7fc000', Ж: '6314087f08146300',
    З: '414949497f360000', Й: '7f7f1009047f7f00', Л: '407e3f017f7f0000', П: '7f7f01017f7f0000',
    У: '474f48487f3f0000', Ф: '1c3e227f223e1c00', Ц: '7f7f40407fffc000', Ч: '070f08087f7f0000',
    Щ: '7f7f407e40ffff00', Ъ: '017f7f4878300000', Ы: '7f7f4878007f7f00', Ь: '7f7f484878300000',
    Э: '226b49497f3e0000', Ю: '7f7f083e417f3e00', Я: '466f39197f7f0000', г: '7c7c040404040000',
    д: 'c0787c447c7cc000', з: '445454547c280000', й: '7c7c2111097c7c00', л: '40783c047c7c0000',
    ф: '387c44fe447c3800', ц: '7c7c40407cfcc000', ч: '0c1c10107c7c0000', ш: '7c7c4078407c7c00',
    щ: '7c7c407840fcfc00', ъ: '047c7c5070200000', ы: '7c7c5070007c7c00', ь: '7c7c505070200000',
    э: '286c54547c380000', ю: '7c7c1038447c3800', я: '487c34147c7c0000',
  };
  for (const [i, c] of [...'АВЕКМНОРСТХаеорсух'].entries())
    cyrillic[c] = bold['ABEKMHOPCTXaeopcyx'[i]];
  const original = font('font_8x8_vf.h', 8);
  const draw = char => {
    const c = cpu(), bytes = [];
    c.data[24] = char;
    call(c, 'LCD_Char', {LCD_Data: () => { bytes.push(c.data[24]); }});
    return bytes;
  };

  const needed = new Set();
  for (let c = 0x01; c <= 0x0b; c++) needed.add(c); // symbols and inverted pin numbers
  for (let c = 0x20; c <= 0x7a; c++) needed.add(c); // space to z
  for (const c of RUSSIAN ? Array(64).keys() : []) needed.add(0xc0 + c); // А to я
  if (/^#define UI_BATTERY\b/m.test(CONFIG))
    for (let c = 0x0c; c <= 0x0f; c++) needed.add(c); // battery
  const eeprom = Buffer.from(fw.eeprom);
  const names = Object.keys(sym).filter(name => name.endsWith('_str') && sym[name] < 1024);
  assert(names.length > 50, 'found the texts');
  for (const name of names)
    for (const c of eeprom.subarray(sym[name], eeprom.indexOf(0, sym[name]))) needed.add(c);

  // 0 ends a text and is never drawn
  const letters = {...bold, ...cyrillic};
  for (let c = 1; c < 256; c++) {
    const bytes = draw(c);
    if (needed.has(c))
      assert.equal(bytes.length, 8, `missing 8x8 character 0x${c.toString(16)}`);
    if (needed.has(c) || bytes.length)
      assert.equal(Buffer.from(bytes).toString('hex'),
        letters[win1251(c)] ?? Buffer.from(original(c)).toString('hex'),
        `8x8 character 0x${c.toString(16)}`);
  }
});


/* Cards */

test('the fonts and symbols do not change the options of config.h', () => {
  const macros = source => [...source.matchAll(/^[ \t]*(?:\/\/)?[ \t]*#define[ \t]+(\w+)/gm)].map(m => m[1]);
  const options = new Set(macros(CONFIG)), bitmaps = path.join(__dirname, 'bitmaps');
  assert(options.has('FONT_PACKED'));   // also the ones that are off
  for (const file of fs.readdirSync(bitmaps).filter(f => /_t4(_bold)?\.h$/.test(f)))
    for (const name of macros(fs.readFileSync(path.join(bitmaps, file), 'latin1')))
      assert(!options.has(name), `${file} defines ${name}`);
});

test('the component symbols have the original bitmaps', () => {
  const {original, SYMBOLS, SIZE} = require('./symbols.cjs');
  const bitmaps = original();
  for (let id = 0; id < SYMBOLS; id++) {
    const expected = [...bitmaps.subarray(id * SIZE, (id + 1) * SIZE)];
    // on cards
    assert.deepEqual(expected.map((_, n) => {
      const c = cpu();
      c.data[24] = id;
      c.data[22] = n;
      return call(c, 'symbolByte');
    }), expected, 'symbol ' + id);
    // on text screens, three rows of 24 bytes
    const c = cpu(), sent = [], rows = [];
    c.data[24] = id;
    c.data[sym.X_Start] = 100;
    c.data[sym.Y_Start] = 4;
    call(c, 'LCD_Symbol', {
      LCD_DotPos: d => { rows.push([sent.length, d[24], d[22]]); },
      LCD_Data: d => { sent.push(d[24]); },
    });
    assert.deepEqual(sent, expected, 'symbol ' + id + ' on text screens');
    assert.deepEqual(rows, [[24, 100, 5], [48, 100, 6]]);
  }
});

test('the battery voltage is rounded to 0.1 V and has a warning if it is weak', () => {
  const symbol = /^#define UI_BATTERY\b/m.test(CONFIG);
  const weak = symbol ? '' : ' ' + stored('Weak_str');
  const shown = mV => {
    const c = cpu(), d = c.data;
    d.set(u16(mV), sym.Cfg + 10); // Cfg.Vbat
    d[sym.capturing] = 1;
    call(c, 'ShowBatteryVoltage');
    return Buffer.from(d.slice(sym.lines, sym.lines + 17)).toString('latin1').split('\0')[0];
  };
  for (const [mV, text] of [[12340, '12.3V'], [9999, '10.0V'], [9000, '9.0V'], [8950, '9.0V'], [8949, '8.9V'],
    [7400, '7.4V'], [7399, '7.4V' + weak], [7149, '7.1V' + weak], [6400, '6.4V' + weak],
    [6399, '6.4V'], [4610, '4.6V']]) // the title of the screen says that it's low
    assert.equal(shown(mV), text.replace('.', POINT));
});

test('the battery symbol shows the charge', () => {
  const bars = mV => {
    const c = cpu(), d = c.data;
    d.set(u16(mV), sym.Cfg + 10); // Cfg.Vbat
    d.set(Buffer.from('8.9V'), sym.lines);
    d.set(u16(sym.lines + 16), 24); // no note
    const page = [];
    let row = 0;
    call(c, 'T4_Probing', {
      LCD_DotPos: () => { row = d[22]; },
      LCD_Data: () => { if (row === 6) page.push(d[24]); }});
    assert.equal(page.length, 128);
    // bars are 3 pixels wide and 4 apart, the symbol starts at 33
    return [0, 1, 2, 3, 4].map(i => (page[33 + 3 + 4 * i] & 0x20) / 0x20).join('');
  };
  const shown = Object.fromEntries([0, 6000, 6400, 6699, 6700, 7300, 7900, 8500, 9099, 9100, 9600, 12000]
    .map(mV => [mV, bars(mV)]));
  assert.deepEqual(shown, {0: '00000', 6000: '00000', 6400: '00000', 6699: '00000', 6700: '10000',
    7300: '11000', 7900: '11100', 8500: '11110', 9099: '11110', 9100: '11111', 9600: '11111', 12000: '11111'});
});

test('the warning about a charged part names its pin and has space for each voltage', () => {
  // the digits of Rounded Bold as vertical strips, the lowest bit is at the top
  const digits = ['00427f7f40000000', '426371594f460000', '226349497f360000'];
  const length = (RUSSIAN ? 'Контакт 1' : 'Pin 1').length;
  for (const [pin, digit] of digits.entries())
    for (const mV of [1, 50, 765, 5000]) {
      const c = cpu(), d = c.data, columns = Array(128).fill(0n);
      let x, y;
      d.set(fw.flash.subarray(sym.__data_load_start, sym.__data_load_end), sym.__data_start); // the texts
      d.set([ERROR, DISCHARGE, 0, 0, 0, 0, pin, ...u16(mV)], sym.Check);
      call(c, 'T4_Finish', {
        LCD_DotPos: () => { x = d[24]; y = 8 * d[22]; },
        LCD_Data: () => { columns[x++] |= BigInt(d[24]) << BigInt(y); }});
      // the text is centred at 86, and the pin is its last character
      const at = 86 - 4 * length + 8 * (length - 1);
      assert.equal(Buffer.from(columns.slice(at, at + 8).map(bits => Number(bits >> 21n & 0xffn))).toString('hex'),
        digit, `pin ${pin + 1}`);
      assert.equal(Buffer.from(d.slice(sym.lines, sym.lines + 17)).toString('latin1').split('\0')[0], mV + 'mV');
      // no character of the inverted title touches the left or right edge
      for (const i of [0, 127]) assert.equal(columns[i] & 0x7ffn, 0x7ffn, `title in column ${i}`);
      // the triangle ends at 40, and the title at 10
      const ink = columns.flatMap((bits, i) => i > 40 && bits >> 11n ? [i] : []);
      assert(ink[0] > 46 && ink.at(-1) < 126, `${mV} mV from ${ink[0]} to ${ink.at(-1)}`);
    }
});

test('a part that is not recognised is not shown as charged', () => {
  const c = cpu();
  c.data.set([ERROR, DETECTION], sym.Check);
  call(c, 'T4_Finish', {LCD_Data: () => assert.fail('a card is shown')});
});

test('a longer label does not overwrite the values of a diode', () => {
  const c = cpu(), d = c.data;
  const text = at => Buffer.from(d.slice(at, d.indexOf(0, at))).toString('latin1');
  const pointer = at => text(d[at] | d[at + 1] << 8);
  d.set(fw.flash.subarray(sym.__data_load_start, sym.__data_load_end), sym.__data_start); // the texts
  d.set([COMP.DIODE, 0, 0, 0, 0, 1], sym.Check);
  d[sym.capturing] = 1;
  // the first line of values has the full length of 16 characters
  for (const [i, line] of ['', 'Vf 1850mV (1540)', 'I_R 12\x05A', 'C 17pF'].entries())
    d.set(Buffer.from(line, 'latin1'), sym.lines + 17 * i);
  call(c, 'T4_Finish', {LCD_DotPos: skip, LCD_Data: skip});
  assert.equal(pointer(sym.value), '1850mV');
  assert.deepEqual([0, 1, 2].map(i => pointer(sym.items + 2 * i)),
    ['1540' + TEXTS.SMALL_LOW_CURRENT, TEXTS.SMALL_REVERSE + '12\x05A', 'C 17pF']);
});

test('a damaged label does not hide the main value', () => {
  const parts = [   // type, position of the main label, value, lines
    [30, 0, '214', 'hFE 214 e', 'Vbe 663mV', 'Cbe 19pF'],
    [31, 0, '3210mV', 'Vth 3210mV', 'Cgs 2100pF', 'Rds 0.02\x04', '\x01 Vf 512mV'],
    [31, 1, '6410\x05A', '\x01 Vf 590mV', 'Idss 6410\x05A'],
    [31, 2, '-2300mV', '\x01 Vf 590mV', 'Idss 6410\x05A', 'V_GS(off) ', ' -2300mV'],
    [34, 0, '712mV', 'V_GT 712mV'],
    [35, 0, '634mV', 'VT 634mV', 'Vf 812mV'],
    [36, 0, '6810\x04', 'R_BB 6810\x04']];
  // the value of the card, or all lines of the text screen
  const show = (found, lines) => {
    const c = cpu(), d = c.data, text = [];
    d[sym.Check] = found;
    d[sym.capturing] = 1;
    for (const [i, line] of lines.entries())
      d.set(Buffer.from(line, 'latin1'), sym.lines + 17 * i);
    d.set(u16(sym.lines + 16), sym.value);    // an empty text, set by T4_Begin
    call(c, 'T4_Finish', {
      LCD_DotPos: skip, LCD_Data: skip,
      LCD_CharPos: () => { assert.equal(d[22], text.length + 1); text.push(''); },
      LCD_Char: () => { text[text.length - 1] += String.fromCharCode(d[24]); }});
    const at = d[sym.value] | d[sym.value + 1] << 8;
    return d[sym.cardShown] ? Buffer.from(d.slice(at, d.indexOf(0, at))).toString('latin1') : text;
  };
  for (const [found, main, ...texts] of parts) {
    const [value, ...values] = texts.map(text => text.replace('.', POINT));
    const lines = ['title', '\x08\x09\x0a=GDS S\x01D', ...values], n = main + 2;
    assert.equal(show(found, lines), value);
    const length = lines[n].indexOf(' ');
    for (let i = 0; i < length; i++)
      for (const c of ['', '\x01', ' ', '-', '1', '\xff']) {
        const damaged = [...lines];
        damaged[n] = c ? lines[n].slice(0, i) + c + lines[n].slice(i + 1) :
          lines[n].slice(0, i) + lines[n].slice(length); // 0 ends the label
        const shown = show(found, damaged);
        if (Array.isArray(shown)) assert.deepEqual(shown, damaged);
        else assert.equal(shown, value, JSON.stringify(damaged[n]));
      }
  }
});

test('cards have no blinking cursor', () => {
  for (const card of [0, 1]) {
    const c = cpu();
    let writes = 0;
    c.data[sym.cardShown] = card;
    c.data[24] = 1;
    call(c, 'LCD_Cursor', {LCD_Data: () => { writes++; }});
    assert.equal(writes > 0, !card);
  }
});


/* ESR pulse timing */

// MCU cycles from starting the ADC to switching the pulse on and off, measured
// with the first Classic image (81fbf58)
const PULSE = [134, 152];

test('ESR pulses have the original timing', () => {
  const c = cpu(), d = c.data, conversions = [];
  let busy = 0, ddr = 0;
  c.adc.channelValues.fill(1);
  d.set([2, 0, -12, ...u32(470000), ...u32(470043)], sym.Caps);
  d.set(u16(sym.Caps), 24);
  call(c, 'MeasureESR', {DischargeProbes: skip, DischargeCap: skip}, () => {
    if (d[0x7a] & 0x40 && !busy) conversions.push({start: c.cycles, edges: []});
    // Rl is switched on or off while the ADC is running
    if (d[0x24] !== ddr && busy) conversions.at(-1).edges.push(c.cycles - conversions.at(-1).start);
    busy = d[0x7a] & 0x40;
    ddr = d[0x24];
    return conversions.length > 24;
  });
  const pulses = conversions.map(x => x.edges).filter(x => x.length);
  assert(pulses.length >= 6);
  for (const p of pulses) assert.deepEqual(p, PULSE);
});
