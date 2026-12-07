// Parse RFC 4180-style quoting, including embedded delimiters and newlines.
export function parseCsv(text) {
  const input = String(text ?? '').replace(/^\uFEFF/, '');
  if (!input) return [];
  let comma = 0, semicolon = 0, quoted = false;
  for (let i = 0; i < input.length; i++) {
    const c = input[i];
    if (c === '"') {
      if (quoted && input[i + 1] === '"') i++;
      else quoted = !quoted;
    } else if (!quoted && (c === '\n' || c === '\r')) break;
    else if (!quoted && c === ',') comma++;
    else if (!quoted && c === ';') semicolon++;
  }
  const sep = semicolon > comma ? ';' : ',';
  const rows = [], row = [];
  let cell = '';
  quoted = false;
  for (let i = 0; i < input.length; i++) {
    const c = input[i];
    if (c === '"' && quoted && input[i + 1] === '"') { cell += '"'; i++; }
    else if (c === '"' && (quoted || cell === '')) quoted = !quoted;
    else if (!quoted && c === sep) { row.push(cell); cell = ''; }
    else if (!quoted && (c === '\n' || c === '\r')) {
      row.push(cell); rows.push(row.splice(0)); cell = '';
      if (c === '\r' && input[i + 1] === '\n') i++;
    } else cell += c;
  }
  if (quoted) throw new Error('Незакрытые кавычки в CSV');
  if (cell || row.length || !/[\r\n]$/.test(input)) { row.push(cell); rows.push(row); }
  return rows;
}

export function serializeCsv(rows) {
  return rows.map(row => row.map(value => {
    const s = String(value ?? '');
    return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  }).join(',')).join('\n');
}
