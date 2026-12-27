/*
 * SPDX-License-Identifier: EUPL-1.2
 * Copyright (c) 2026 Ruslan Sayfutdinov
 */

// Pack the component symbols of bitmaps/symbols_24x24_vfp.h. Run this after
// changing them. The packed file is part of the source, so that building the
// firmware doesn't need Node.js.
//
//   node symbols.cjs           write bitmaps/symbols_24x24_t4.h
//   node symbols.cjs --check   fail if it isn't up to date

const fs = require('fs'), path = require('path'), assert = require('node:assert/strict');

const SYMBOLS = 14, SIZE = 72;   // without the ones of SYMBOLS_EXTRA
const file = name => path.join(__dirname, 'bitmaps', name);
const TARGET = file('symbols_24x24_t4.h');

// The original bitmaps, three rows of 24 bytes for each symbol
function original() {
  const source = fs.readFileSync(file('symbols_24x24_vfp.h'), 'latin1');
  const table = source.match(/SymbolData\[\] PROGMEM = \{([^]*?)#ifdef SYMBOLS_EXTRA/)[1];
  const data = Buffer.from(table.replace(/\/\*[^]*?\*\//g, '').match(/0x[0-9a-f]{2}\b/gi).map(Number));
  assert.equal(data.length, SYMBOLS * SIZE, 'number of bytes in the original');
  return data;
}

// Many groups of three bytes occur more than once. Store each of them only
// once and let them overlap. The offsets tell where each group is.
function pack(data) {
  const groups = [];
  for (let i = 0; i < data.length; i += 3) groups.push(data.toString('latin1', i, i + 3));
  let parts = [...new Set(groups)];
  for (const n of [2, 1])        // bytes that overlap
    for (;;) {
      let pair;
      for (const a of parts) {
        const b = parts.find(b => b !== a && a.slice(-n) === b.slice(0, n));
        if (b !== undefined) {
          pair = [a, b];
          break;
        }
      }
      if (!pair) break;
      parts = parts.filter(part => !pair.includes(part));
      parts.push(pair[0] + pair[1].slice(n));
    }
  const pool = parts.join(''), offsets = groups.map(group => pool.indexOf(group));
  assert(offsets.every(at => at >= 0 && at <= 255), 'the offsets fit in a byte');
  assert.equal(offsets.map(at => pool.slice(at, at + 3)).join(''), data.toString('latin1'));
  return {pool: Buffer.from(pool, 'latin1'), offsets};
}

function header({pool, offsets}) {
  const table = (bytes, columns) => {
    let text = '';
    for (let i = 0; i < bytes.length; i += columns)
      text += '  ' + [...bytes.slice(i, i + columns)]
        .map(n => '0x' + n.toString(16).toUpperCase().padStart(2, '0') + ',').join('') + '\n';
    return text;
  };
  return `/* ************************************************************************
 *
 *   24x24 component symbols, packed
 *   - created by symbols.cjs from symbols_24x24_vfp.h, don't edit
 *   - without the additional symbols of SYMBOLS_EXTRA
 *
 *   (c) 2015-2023 by Markus Reschke
 *
 *   SPDX-License-Identifier: EUPL-1.2
 *
 * ************************************************************************ */


/* groups of three bytes, which overlap */
const uint8_t SymbolPool[] PROGMEM = {
${table(pool, 16)}};

/* start of each group in SymbolPool, 24 groups per symbol */
const uint8_t SymbolOffsets[] PROGMEM = {
${table(offsets, 12)}};
`;
}

module.exports = {original, SYMBOLS, SIZE};   // for test.cjs

if (require.main === module) {
  const text = header(pack(original()));
  if (process.argv[2] === '--check')
    assert(fs.readFileSync(TARGET, 'utf8') === text,
      'bitmaps/symbols_24x24_t4.h is not up to date, run: node symbols.cjs');
  else fs.writeFileSync(TARGET, text);
}
