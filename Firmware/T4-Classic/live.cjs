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
// and 3 with the wiper at "w" (0 to 1) on pin 2, or a resistor "pair" [pin, pin, r].
// "charge" is a voltage at pin 1. "press" are the times when TEST is pressed.
const POT = 10000, still = {r: POT, w: 0.4};
const SCENARIOS = {
  // both ways with a short stop at each end
  up: {time: 5, part: t => ({r: POT, w: Math.min(1, t < 0.5 ? 0.1 - t / 5 : Math.max(0, (t - 1) / 3.2))})},
  down: {time: 5, part: t => ({r: POT, w: Math.max(0, t < 0.5 ? 0.9 + t / 5 : Math.min(1, 1 - (t - 1) / 3.2))})},
  // At this end, the tester mistakes pin 3 for the wiper, but only until it's turned.
  end: {time: 4, part: t => ({r: POT, w: Math.max(0.8, 1 - t / 2)}), next: 'pot'},
  high: {time: 3, part: t => ({r: 1e6, w: 0.2 + t / 5})},
  low: {time: 3, part: t => ({r: 100, w: 0.2 + t / 5})},
  still: {time: 2.5, part: () => still},
  removed: {time: 3, part: t => t < 1 ? still : {}, next: 'none'},
  open: {time: 3, part: t => t < 1 ? still : {pair: [0, 2, POT]}, next: 'other'},       // no contact at the wiper
  replaced: {time: 3, part: t => t < 1 ? still : {pair: [0, 1, 4700]}, next: 'other'},
  // DischargeProbes() waits for this one
  charged: {time: 5, part: t => t > 1 && t < 2 ? {...still, charge: 3} : still, pause: true},
  // it can't be discharged
  error: {time: 12, part: t => t > 1 ? {...still, charge: 3} : still, next: 'error'},
  tap: {time: 3, part: () => still, press: [[1, 1.1]], next: 'pot'},
  menu: {time: 3, part: () => still, press: [[1, 1.1], [1.2, 1.3]], end: 'MainMenu'},
  hold: {time: 3, part: () => still, press: [[1, 1.6]], end: 'PowerOff'},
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
  if (part.pair) resistor(...part.pair);
  if (part.r) {                   // the wiper's contact has 1 ohm: star to delta
    const x = Math.max(part.r * part.w, 0.01), y = Math.max(part.r * (1 - part.w), 0.01);
    const sum = x * y + x + y;
    resistor(0, 1, sum / y); resistor(1, 2, sum / x); resistor(0, 2, sum);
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
const frames = [], events = [];    // drawn dividers, everything else that happens
const event = name => () => { if (first) events.push({t: now(), name}); };
entry('T4_Track', () => { if (!first) first = cpu.cycles; else event('result')(); });
entry('CheckVoltageRefs', event('start'));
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

// Holding TEST while switching on starts continuous mode.
portD.setPin(7, false);
const stop = () => S.end && events.some(e => e.name === S.end);
const screens = [];
while (cpu.cycles < 300e6 && now() < S.time && !stop()) {
  const t = now();
  portD.setPin(7, cpu.cycles > 5.6e6 && !(first && S.press?.some(([from, to]) => t >= from && t < to)));
  if (S.battery && first) adc.channelValues[5] = S.battery(t);
  if (frames.length > screens.length + 1) screens.push(Buffer.from(display));
  const hook = hooks[cpu.pc];
  if (hook) hook();
  a.avrInstruction(cpu);
  cpu.tick();
}
assert(first, 'the potentiometer was not found');
const live = frames.filter(f => f.live && f.t > 0);
const span = (from, to) => { const f = live.filter(f => f.t >= from && f.t <= to); return (f.length - 1) / (f.at(-1).t - f[0].t); };
console.log(scenario, live.length, 'updates', events.slice(0, 6).map(e => e.t.toFixed(2) + ' ' + e.name).join(', '));

// While it follows the potentiometer, the pins stay and the readings belong together.
for (const f of live) {
  if (S.part(f.t).charge) continue;
  const {r} = S.part(Math.max(0, f.t - 0.5)), near = (x, y) => Math.abs(x - y) <= 0.03 * r + 2;
  if (scenario === 'end') break;
  assert.deepEqual(f.pins, [0, 2]);
  assert(near(f.total, r) && near(f.left + f.right, f.total), JSON.stringify(f));
  assert(Math.abs(f.left / (f.left + f.right) * 100 - f.percent) < 1, JSON.stringify(f));
  // It's the position during one of the last three measurements.
  const w = [0, 0.1, 0.2, 0.3, 0.4, 0.5].map(s => S.part(Math.max(0, f.t - s)).w * 100);
  assert(f.percent >= Math.min(...w) - 2 && f.percent <= Math.max(...w) + 2, JSON.stringify([f, w]));
}
if (S.next || S.end) {
  // It notices the change, and shows nothing old after it.
  assert(events.length, 'it continued');
  const after = events[0].t - (scenario === 'end' ? 0 : 1);
  assert(after > 0 && after < (scenario === 'error' ? 3 : 1), after + ' s until ' + events[0].name);
  assert(live.at(-1).t < events[0].t);
} else assert.deepEqual(events, []);

const fast = (from, to) => assert(span(from, to) >= 4, span(from, to) + ' updates per second');
const names = events.map(e => e.name), again = frames.filter(f => !f.live);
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
  case 'high': case 'low':
    fast(0, S.time);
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
