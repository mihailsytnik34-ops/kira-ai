import { test } from 'node:test';
import assert from 'node:assert/strict';
import { generateTotpCode, parseOtpAuthUri } from '../src/utils/totp.js';
import { setFileTTL, getFileExpiry, getExpiredFileIds, clearExpiredIds, addTask, toggleTask, getTasks } from '../src/utils/organizerStore.js';

const store = new Map();
globalThis.localStorage = {
  getItem: (key) => store.get(key) ?? null,
  setItem: (key, value) => store.set(key, String(value)),
  removeItem: (key) => store.delete(key),
};
globalThis.window = { dispatchEvent() {} };
globalThis.CustomEvent = class { constructor(type, options) { this.type = type; this.detail = options.detail; } };

test('TOTP matches RFC 6238 SHA-1 test vector at 59 seconds', async () => {
  const now = Date.now;
  Date.now = () => 59000;
  try {
    const result = await generateTotpCode('GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ', 30, 8);
    assert.equal(result.code, '94287082');
    assert.equal(result.remaining, 1);
  } finally { Date.now = now; }
});

test('TOTP parser handles valid links and rejects unsupported or invalid codes', () => {
  assert.deepEqual(parseOtpAuthUri('otpauth://totp/Example:alice?secret=JBSWY3DPEHPK3PXP&issuer=Example'), {
    issuer: 'Example', account: 'alice', secret: 'JBSWY3DPEHPK3PXP'
  });
  assert.throws(() => parseOtpAuthUri('otpauth://hotp/alice?secret=JBSWY3DPEHPK3PXP'));
  assert.throws(() => parseOtpAuthUri('otpauth://totp/alice?secret=JBSWY3DPEHPK3PXP&digits=8'));
  assert.throws(() => parseOtpAuthUri('not-a-secret!'));
});

test('TTL can be set, expire and cleared', () => {
  store.clear();
  const now = Date.now;
  Date.now = () => 1_000_000;
  try {
    setFileTTL('file', 1);
    assert.equal(getFileExpiry('file'), 4_600_000);
    assert.deepEqual(getExpiredFileIds(), []);
    Date.now = () => 4_600_000;
    assert.deepEqual(getExpiredFileIds(), ['file']);
    clearExpiredIds(['file']);
    assert.equal(getFileExpiry('file'), 0);
  } finally { Date.now = now; }
});

test('task toggle keeps status and completion in sync', () => {
  store.clear();
  const task = addTask({ title: 'Проверка' });
  toggleTask(task.id);
  assert.equal(getTasks()[0].status, 'done');
  assert.equal(getTasks()[0].done, true);
  toggleTask(task.id);
  assert.equal(getTasks()[0].status, 'todo');
});

test('CSV round trips quoted commas, quotes, newlines and empty fields', async () => {
  const { parseCsv, serializeCsv } = await import('../src/utils/csv.js');
  const rows = [['name', 'note'], ['Alice', 'hello, "world"\nnext line'], ['', 'last']];
  assert.deepEqual(parseCsv(serializeCsv(rows)), rows);
  assert.deepEqual(parseCsv('name;note\r\nAlice;"a;b"\r\n'), [['name', 'note'], ['Alice', 'a;b']]);
  assert.throws(() => parseCsv('"unterminated'));
});

test('disk traversal and duplicate scan include nested folders and report read failures', async () => {
  const { listAllDiskFiles, findDuplicateFiles } = await import('../src/utils/diskSearch.js');
  const root = [
    { id: 'folder', name: 'Nested', type: 'folder' },
    { id: 'a', name: 'a.txt', type: 'file', size: 3 },
    { id: 'b', name: 'b.txt', type: 'file', size: 3 },
    { id: 'bad', name: 'bad.txt', type: 'file', size: 3 },
    { id: 'big', name: 'big.txt', type: 'file', size: 99 },
  ];
  const nested = [{ id: 'c', name: 'c.txt', type: 'file', size: 3 }];
  const api = {
    async listFiles({ parentId }) { return { items: parentId ? nested : root }; },
    async resolveFileUrl(item) { return item.id; },
  };
  const files = await listAllDiskFiles(api);
  assert.equal(files.find(x => x.id === 'c').locationPath, '/Nested/c.txt');
  const previousFetch = globalThis.fetch;
  globalThis.fetch = async (id) => {
    if (id === 'bad') return new Response('', { status: 500 });
    return new Response(id === 'c' ? 'xyz' : 'abc');
  };
  try {
    const result = await findDuplicateFiles(api, { maxFileSize: 10 });
    assert.deepEqual(result.groups.map(g => g.map(x => x.id)), [['a', 'b']]);
    assert.equal(result.errors.length, 1);
    assert.equal(result.skipped, 1);
  } finally { globalThis.fetch = previousFetch; }
});
