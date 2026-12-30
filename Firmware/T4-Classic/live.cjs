/*
 * SPDX-License-Identifier: EUPL-1.2
 * Copyright (c) 2026 Ruslan Sayfutdinov
 */

// Live adjustment of a potentiometer (UI_LIVE_DIVIDER). It runs the whole firmware
// in continuous mode with a simulated potentiometer: resistors between the probes
// and the pins of the ATmega give the voltages for the ADC.
//
//   node live.cjs BUILD_DIR SCENARIO

const fs = require('fs'), path = require('path'), a = require('avr8js');
const assert = require('node:assert/strict');

const [dir, scenario] = process.argv.slice(2);
const read = (f, e) => fs.readFileSync(path.join(dir, f), e);

// What is connected t seconds after the first result: resistance "r" between pins 1
// and 3 with the wiper at "w" (0 to 1) on pin 2, or resistors as "pairs" [pin, pin, r].
// "wiper" is the pin of the wiper if it's another one, counted from 0. "charge" is a
// voltage at pin 1. "press" are the times when TEST is pressed, or with "atEnd" after
// the measurement of a small resistor has started. "small" is this time, 1 s or later.
// "end" is what has to happen last, and "within" the seconds until it notices a change.
const POT = 10000, still = {r: POT, w: 0.4}, atEnd = {r: POT, w: 1};
let small = Infinity;
const turn = (t, duration) => {
  const n = Math.floor((t - 1) / 0.53), w = 0.2 + 0.6 * Math.min(1, (t - 1) % 0.53 / duration);
  return t < 1 ? 0.2 : n > 4 ? 0.8 : n % 2 ? 1 - w : w;
};
const SCENARIOS = {
  // both ways with a short stop at each end
  up: {time: 5, part: t => ({r: POT, w: Math.min(1, t < 0.5 ? 0.1 - t / 5 : Math.max(0, (t - 1) / 3.2))})},
  down: {time: 5, part: t => ({r: POT, w: Math.max(0, t < 0.5 ? 0.9 + t / 5 : Math.min(1, 1 - (t - 1) / 3.2))})},
  // At this end, the tester mistakes pin 3 for the wiper, but only until it's turned.
  end: {time: 4, part: t => ({r: POT, w: Math.max(0.8, 1 - t / 2)}), next: 'pot', within: 1.6},
  high: {time: 3, part: t => ({r: 1e6, w: 0.2 + t / 5})},
  low: {time: 3, part: t => ({r: 100, w: 0.2 + t / 5})},
  still: {time: 2.5, part: () => still},
  // the wiper on pin 1 or 3
  first: {time: 3, wiper: 0, part: t => ({r: POT, w: 0.2 + t / 5})},
  third: {time: 3, wiper: 2, part: t => ({r: POT, w: 0.2 + t / 5})},
  // It's turned so fast that some measurements don't fit together.
  // Both ways between 20 and 80 %, in 0.2 s or at once, at different times of a cycle.
  fast: {time: 4.5, part: t => ({r: POT, w: turn(t, 0.2)})},
  jump: {time: 4.5, part: t => ({r: POT, w: turn(t, 0.001)})},
  shake: {time: 4, part: t => ({r: POT, w: t > 1 && t < 2.5 ? 0.5 - 0.4 * Math.cos((t - 1) * 4 * Math.PI) : 0.1})},
  removed: {time: 3, part: t => t < 1 ? still : {}, next: 'none'},
  open: {time: 3, part: t => t < 1 ? still : {pairs: [[0, 2, POT]]}, next: 'other'},       // no contact at the wiper
  replaced: {time: 3, part: t => t < 1 ? still : {pairs: [[0, 1, 4700]]}, next: 'other'},
  // three equal resistors never fit together
  triangle: {time: 5, part: t => t < 1 ? still : {pairs: [[0, 1, POT], [1, 2, POT], [0, 2, POT]]}, end: 'start', within: 2},
  // DischargeProbes() waits for this one
  charged: {time: 5, part: t => t > 1 && t < 2 ? {...still, charge: 3} : still, pause: true},
  // it can't be discharged
  error: {time: 12, part: t => t > 1 ? {...still, charge: 3} : still, next: 'error', within: 3},
  // the same when it starts to measure a small resistor
  'error-end': {time: 12, part: () => small < Infinity ? {...atEnd, charge: 3} : atEnd, next: 'error', within: 3},
  tap: {time: 3, part: () => still, press: [[1, 1.1]], next: 'pot'},
  menu: {time: 3, part: () => still, press: [[1, 1.1], [1.2, 1.3]], end: 'MainMenu'},
  hold: {time: 3, part: () => still, press: [[1, 1.6]], end: 'PowerOff'},
  // TEST while it measures a small resistor, which needs about 270 ms
  'tap-end': {time: 3, part: () => atEnd, atEnd: true, press: [[0.02, 0.1]], end: 'start'},
  'tap-end-late': {time: 3, part: () => atEnd, atEnd: true, press: [[0.2, 0.38]], end: 'start'},
  'menu-end': {time: 3, part: () => atEnd, atEnd: true, press: [[0.02, 0.1], [0.16, 0.24]], end: 'MainMenu'},
  'menu-end-late': {time: 3, part: () => atEnd, atEnd: true, press: [[0.1, 0.2], [0.28, 0.38]], end: 'MainMenu'},
  'menu-end-long': {time: 3, part: () => atEnd, atEnd: true, press: [[0.05, 0.15], [0.22, 0.4]], end: 'MainMenu'},
  'hold-end': {time: 3, part: () => atEnd, atEnd: true, press: [[0.02, 0.8]], end: 'PowerOff'},
  battery: {time: 3, part: () => still, battery: t => t < 1 ? 2.16 : 1.0719, end: 'card 204'},
};
const S = SCENARIOS[scenario];
assert(S, 'usage: node live.cjs BUILD_DIR ' + Object.keys(SCENARIOS).join('|'));

const prog = new Uint16Array(16384).fill(0xffff);
new Uint8Array(prog.buffer).set(read('flash.bin'));
const cpu = new a.CPU(prog, 2048), d = cpu.data, mem = new a.EEPROMMemoryBackend(1024);
mem.memory.set(read('eeprom.bin'));
new a.AVREEPROM(cpu, mem);
for (const t of [a.timer0Config, a.timer1Config, a.timer2Config]) new a.AVRTimer(cpu, t);
const [, , portD] = ['B', 'C', 'D'].map(p => new a.AVRIOPort(cpu, a['port' + p + 'Config']));
const adc = new a.AVRADC(cpu, a.adcConfig);
adc.channelValues[4] = 2.495;
adc.channelValues[5] = 2.16;
const sym = Object.fromEntries([...read('symbols', 'utf8').matchAll(/^(\w+) \w (\w+)$/gm)]
  .map(([, adr, name]) => [name, parseInt(adr, 16) & 65535]));
const RET = parseInt(read('dis', 'utf8').match(/^ +([a-f0-9]+):\s+08 95\s+ret/m)[1], 16) / 2;

let bits = 0, byte = 0, row = 0, col = 0;
const display = new Uint8Array(132 * 8);
portD.addListener((v, old) => {
  if ((v & 0x25) !== 5 || old & 4) return;
  byte = byte << 1 & 255 | v >> 3 & 1;
  if (++bits < 8) return;
  bits = 0;
  if (v & 2) { display[row * 132 + col] = byte; col = (col + 1) % 132; }
  else if ((byte & 0xf8) === 0xb0) row = byte & 7;
  else if ((byte & 0xf0) === 0x10) col = col & 15 | (byte & 15) << 4;
  else if ((byte & 0xf0) === 0) col = col & 240 | byte;
});

const ENDS = [0, 1, 2].filter(i => i !== (S.wiper ?? 1));
let first = 0;                    // cycles at the first result
const now = () => first ? (cpu.cycles - first) / 8e6 : 0;

// Voltages at the three probes from the nodal equations
function voltages() {
  const part = S.part(now()), g = [0, 1, 2].map(() => [0, 0, 0]), current = [0, 0, 0];
  const source = (i, volts, ohms) => { g[i][i] += 1 / ohms; current[i] += volts / ohms; };
  const resistor = (i, j, ohms) => {
    g[i][i] += 1 / ohms; g[j][j] += 1 / ohms;
    g[i][j] -= 1 / ohms; g[j][i] -= 1 / ohms;
  };
  const [pinb, ddrb, , , ddrc, portc] = d.slice(0x23, 0x29), portb = d[0x25];
  for (let i = 0; i < 3; i++) {
    const high = (port, bit) => port >> bit & 1 ? 5 : 0;
    source(i, 0, 1e9);
    if (ddrc >> i & 1) source(i, high(portc, i), high(portc, i) ? 22 : 20);
    if (ddrb >> 2 * i & 1) source(i, high(portb, 2 * i), 680 + (high(portb, 2 * i) ? 22 : 20));
    if (ddrb >> 2 * i + 1 & 1) source(i, high(portb, 2 * i + 1), 470000);
  }
  for (const pair of part.pairs || []) resistor(...pair);
  if (part.r) {                   // the wiper's contact has 1 ohm: star to delta
    const x = Math.max(part.r * part.w, 0.01), y = Math.max(part.r * (1 - part.w), 0.01);
    const sum = x * y + x + y;
    const [left, right] = ENDS, wiper = 3 - left - right;
    resistor(left, wiper, sum / y); resistor(wiper, right, sum / x); resistor(left, right, sum);
  }
  if (part.charge) source(0, part.charge, 50);
  const det = m => m[0][0] * (m[1][1] * m[2][2] - m[1][2] * m[2][1])
    - m[0][1] * (m[1][0] * m[2][2] - m[1][2] * m[2][0]) + m[0][2] * (m[1][0] * m[2][1] - m[1][1] * m[2][0]);
  return [0, 1, 2].map(k => det(g.map((r, i) => r.map((v, j) => j === k ? current[i] : v))) / det(g));
}
const onRead = adc.onADCRead;
adc.onADCRead = input => {
  if (input.type === a.ADCMuxInputType.SingleEnded && input.channel < 3)
    voltages().forEach((v, i) => { adc.channelValues[i] = v; });
  onRead(input);
};

const hooks = new Array(0x4000).fill(null);
const entry = (name, fn) => { assert(sym[name], name); hooks[sym[name] / 2] = fn; };
const skip = v => { cpu.pc = RET; if (v !== undefined) { d[24] = v & 255; d[25] = v >> 8; } };
const text = (name, n = 16) => Buffer.from(d.slice(sym[name], sym[name] + n)).toString('latin1').split('\0')[0];
const number = s => { const [, n, k] = s.replace(',', '.').match(/^([\d.]+)([kM]?)/); return n * ({k: 1e3, M: 1e6}[k] || 1); };

// neither capacitors nor coils
entry('MeasureCap', () => skip());
entry('MeasureInductor', () => skip(0));
entry('SmallResistor', () => { if (now() >= 1 && small === Infinity) small = now(); });
const frames = [], events = [];    // drawn dividers, everything else that happens
const event = name => () => { if (first) events.push({t: now(), name}); };
entry('T4_Track', () => { if (!first) first = cpu.cycles; else event('result')(); });
entry('CheckVoltageRefs', () => {
  event('start')();
  // the measurements need Timer0 without its interrupt
  if (first) assert.deepEqual([d[0x6e], d[0x45] & 7], [0, 0], 'Timer0 is still running');
});
entry('LCD_Clear', event('clear'));
entry('MainMenu', event('MainMenu'));
entry('PowerOff', event('PowerOff'));
entry('Show_Error', event('error'));
entry('show', () => {
  const type = d[24];
  if (type !== 205) return event('card ' + type)();
  const [total, left, right] = [0, 1, 2].map(i => number(Buffer.from(d.slice(sym.lines + 17 * i, sym.lines + 17 * i + 16)).toString('latin1')));
  frames.push({t: now(), total, left, right, percent: d[sym.share], pins: [d[sym.pinA], d[sym.pinB]], live: events.length === 0});
});

// Sleep until the next interrupt, which avr8js doesn't simulate. In power-save mode,
// Timer0 stops and the oscillator needs 16384 cycles to start again. Timer2 goes on.
const SMCR = 0x53, TCCR0B = 0x45, SLEEP = 0x9588;
let sleeping = null;
const laterSleep = [];            // if it's power-save, after following
function sleep() {
  const powerSave = (d[SMCR] >> 1 & 7) === 3;
  sleeping = {pc: cpu.pc, powerSave, timer0: d[TCCR0B]};
  if (powerSave) cpu.writeData(TCCR0B, 0);
  if (events.some(e => e.name === 'start')) laterSleep.push(powerSave);
}
function waitForInterrupt() {
  assert(cpu.nextClockEvent && cpu.interruptsEnabled, 'nothing wakes it up');
  if (cpu.nextInterrupt < 0) cpu.cycles = Math.max(cpu.cycles + 1, cpu.nextClockEvent.cycles);
  cpu.tick();
  if (cpu.pc === sleeping.pc) return;
  if (sleeping.powerSave) {
    cpu.cycles += 16384;
    cpu.writeData(TCCR0B, sleeping.timer0);
  }
  sleeping = null;
}

// Holding TEST while switching on starts continuous mode.
portD.setPin(7, false);
const stop = () => S.end && events.some(e => e.name === S.end);
const screens = [];
while (cpu.cycles < 300e6 && now() < S.time && !stop()) {
  const t = now(), press = S.atEnd ? small : 0;
  portD.setPin(7, cpu.cycles > 5.6e6 && !(first && S.press?.some(([from, to]) => t - press >= from && t - press < to)));
  if (S.battery && first) adc.channelValues[5] = S.battery(t);
  if (frames.length > screens.length + 1) screens.push(Buffer.from(display));
  if (sleeping) {
    waitForInterrupt();
    continue;
  }
  const hook = hooks[cpu.pc];
  if (hook) hook();
  const asleep = prog[cpu.pc] === SLEEP && d[SMCR] & 1;
  a.avrInstruction(cpu);
  if (asleep) sleep();
  else cpu.tick();
}
assert(first, 'the potentiometer was not found');
const live = frames.filter(f => f.live && f.t > 0);
const span = (from, to) => { const f = live.filter(f => f.t >= from && f.t <= to); return (f.length - 1) / (f.at(-1).t - f[0].t); };
console.log(scenario, live.length, 'updates', events.slice(0, 6).map(e => e.t.toFixed(2) + ' ' + e.name).join(', '));

// While it follows the potentiometer, the pins stay and the readings belong together.
for (const f of live) {
  if (S.part(f.t).charge) continue;
  // It accepts measurements that differ by up to 12 %, and shows the sum of two of them.
  const {r} = S.part(Math.max(0, f.t - 0.5)), limit = ['fast', 'jump', 'shake'].includes(scenario) ? 0.14 : 0.03;
  const near = (x, y) => Math.abs(x - y) <= limit * r + 2;
  if (scenario === 'end') break;
  assert.deepEqual(f.pins, S.atEnd || scenario === 'error-end' ? [0, 1] : ENDS);
  assert(near(f.total, r) && Math.abs(f.left + f.right - f.total) <= 0.03 * r + 2, JSON.stringify(f));
  assert(Math.abs(f.left / (f.left + f.right) * 100 - f.percent) < 1, JSON.stringify(f));
  // It's the position during one of the last three measurements.
  if (f.pins[1] === 1 && S.wiper === undefined) continue; // pin 3 is taken for the wiper
  const w = [0, 0.1, 0.2, 0.3, 0.4, 0.5].map(s => S.part(Math.max(0, f.t - s)).w * 100);
  assert(f.percent >= Math.min(...w) - 2 && f.percent <= Math.max(...w) + 2, JSON.stringify([f, w]));
}
if (S.next || S.end) {
  // It notices the change, and shows nothing old after it.
  assert(events.length, 'it continued');
  const after = events[0].t - (scenario === 'end' ? 0 : 1);
  assert(after > 0 && after < (S.within ?? 1), after + ' s until ' + events[0].name);
  assert(live.at(-1).t < events[0].t);
} else assert.deepEqual(events, []);

const fast = (from, to) => assert(span(from, to) >= 4, span(from, to) + ' updates per second');
const names = events.map(e => e.name), again = frames.filter(f => !f.live);
assert(laterSleep.every(Boolean), 'it stays in idle mode');
if (S.end) assert.equal(names.at(-1), S.end, names.join());
switch (S.next || S.end || scenario) {
  case 'up': case 'down': {
    fast(1.3, 4);
    const all = live.map(f => f.percent);
    assert.deepEqual([Math.min(...all), Math.max(...all), all.at(-1)], [0, 100, scenario === 'up' ? 100 : 0]);
    break;
  }
  case 'still':
    // The first update replaces the battery status of UI_BATTERY_LASTLINE.
    if (/^#define UI_BATTERY_LASTLINE\b/m.test(read('config.h', 'latin1'))) screens.shift();
    for (const s of screens) assert(s.equals(screens[0]), 'the same screen each time');
  case 'high': case 'low': case 'first': case 'third':
    fast(0, S.time);
    break;
  case 'fast': case 'jump': case 'shake':
    // it goes on after that, with the new position
    assert(Math.abs(live.at(-1).percent - {fast: 80, jump: 80, shake: 10}[scenario]) <= 1);
    fast(S.time - 1, S.time);
    break;
  case 'pot':
    assert(again.length, names.join());
    for (const f of again) assert.deepEqual(f.pins, [0, 2]);
    if (scenario === 'end') assert.deepEqual([live.at(-1).pins, again.at(-1).percent], [[0, 1], 80]);
    break;
  case 'none': case 'other':
    assert(names.includes(S.next === 'none' ? 'card 0' : 'card 10') && !again.length, names.join());
    break;
  case 'error':
    assert(names.includes('error') && !again.length, names.join());
}
