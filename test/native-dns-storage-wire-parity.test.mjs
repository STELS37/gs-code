import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { compileNative, runNativeProgram } from '../src/native-language.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '..');
const dnsGate = join(root, 'integration/native-dns-zero-libc/native_dns_contract_gate.elf');
const storageGate = join(root, 'integration/native-storage-zero-libc/native_storage_contract_gate.elf');

const dnsSource = ['wire', 'dns']
  .map((name) => readFileSync(join(root, 'src/stdlib', `${name}.gs`), 'utf8'))
  .join('\n');
const dnsProgram = compileNative(dnsSource);

const storageSource = readFileSync(join(root, 'src/selfhost/storage.gs'), 'utf8');
const storageProgram = compileNative(storageSource);

const cat = (...xs) => Buffer.concat(xs.map((x) => Buffer.from(x)));
const u16be = (...vals) => {
  const b = Buffer.alloc(vals.length * 2);
  vals.forEach((v, i) => b.writeUInt16BE(v, 2 * i));
  return b;
};
const u32be = (...vals) => {
  const b = Buffer.alloc(vals.length * 4);
  vals.forEach((v, i) => b.writeUInt32BE(v, 4 * i));
  return b;
};
const dnsName = (value) =>
  !value || value === '.'
    ? Buffer.from([0])
    : cat(...value.replace(/\.$/, '').split('.').map((l) => cat([Buffer.byteLength(l)], Buffer.from(l))), [0]);
const dnsQueryPkt = (host = 'example.com', qtype = 1, id = 0x1234) =>
  cat(u16be(id, 0x0100, 1, 0, 0, 0), dnsName(host), u16be(qtype, 1));
const dnsPtr = (offset) => u16be(0xc000 + offset);
const dnsRR = (type, data, owner = dnsPtr(12), ttl = 300, cl = 1) =>
  cat(owner, u16be(type, cl), u32be(ttl), u16be(data.length), data);
const dnsRespPkt = (records, { q = dnsQueryPkt(), flags = 0x8180, ns = [], additional = [] } = {}) =>
  cat(u16be(q.readUInt16BE(0), flags, 1, records.length, ns.length, additional.length), q.subarray(12), ...records, ...ns, ...additional);

function packU32LE(buf) {
  const b = Buffer.from(buf);
  const padded = Buffer.alloc(Math.ceil(b.length / 4) * 4);
  b.copy(padded);
  return Array.from({ length: padded.length / 4 }, (_, i) => BigInt(padded.readUInt32LE(4 * i)));
}

function unpackU32LE(words) {
  const b = Buffer.alloc(words.length * 4);
  words.forEach((w, i) => b.writeUInt32LE(Number(w) >>> 0, 4 * i));
  return b;
}

function runDnsGs(fn, input, { q = dnsQueryPkt(), id = 0x1234, qtype = 1, capacity, n = Buffer.byteLength(input), queryN = q.length } = {}) {
  const raw = Buffer.from(input);
  const cap = capacity ?? 48 + (fn === 'dns_query' ? 0 : 2 * raw.length) + 1024;
  const args = {
    s: Array(cap).fill(0xa5a5a5a5n),
    [fn === 'dns_query' ? 'name' : 'input']: packU32LE(raw),
    n: BigInt(n),
  };
  if (fn === 'dns_query') {
    args.id = BigInt(id);
    args.qtype = BigInt(qtype);
  }
  if (fn === 'dns_response') {
    args.query = packU32LE(q);
    args.queryN = BigInt(queryN);
  }
  const words = runNativeProgram(dnsProgram, fn, args);
  const all = unpackU32LE(words);
  const status = Number(words[0] ?? 3n);
  const start = Number(words[1] ?? 0n);
  const count = Number(words[2] ?? 0n);
  return { status, output: status === 1 ? all.subarray(start, start + count) : Buffer.alloc(0) };
}

function runGate(elf, input) {
  const res = spawnSync(elf, [], { input, env: { PATH: '' }, timeout: 5000 });
  assert.equal(res.error, undefined, res.error?.message);
  const stdout = res.stdout.toString('utf8').trim();
  const stderr = res.stderr.toString('utf8').trim();
  return {
    rc: res.status,
    json: stdout ? JSON.parse(stdout) : null,
    errJson: stderr ? JSON.parse(stderr) : null,
  };
}

function crc32Update(crc, buf, start = 0, end = buf.length) {
  let c = crc >>> 0;
  for (let i = start; i < end; i++) {
    c ^= buf[i];
    for (let b = 0; b < 8; b++) {
      c = c & 1 ? (c >>> 1) ^ 0xedb88320 : c >>> 1;
    }
  }
  return c >>> 0;
}

function computeGsrpCrc32(buf, payloadLen) {
  let c = 0xffffffff;
  c = crc32Update(c, buf, 0, 20);
  c = crc32Update(c, buf, 24, 24 + payloadLen);
  return (~c) >>> 0;
}

function encodeGsrpPage(rows, { capacity = 256, magic = 0x47535250, version = 1, flags = 0, reserved = 0 } = {}) {
  const rowBufs = rows.map(({ id, val }) => {
    const v = Buffer.from(val);
    const hdr = Buffer.alloc(8);
    hdr.writeUInt32LE(id >>> 0, 0);
    hdr.writeUInt16LE(v.length, 4);
    hdr.writeUInt16LE(reserved, 6);
    return Buffer.concat([hdr, v]);
  });
  const payload = Buffer.concat(rowBufs);
  const page = Buffer.alloc(24 + payload.length);
  page.writeUInt32LE(magic >>> 0, 0);
  page.writeUInt16LE(version, 4);
  page.writeUInt16LE(rows.length, 6);
  page.writeUInt32LE(payload.length, 8);
  page.writeUInt32LE(capacity >>> 0, 12);
  page.writeUInt32LE(flags >>> 0, 16);
  payload.copy(page, 24);
  page.writeUInt32LE(computeGsrpCrc32(page, payload.length), 20);
  return page;
}

test('dns.gs query builder wire-parity against native_dns_contract_gate.elf', { skip: process.platform !== 'linux' || process.arch !== 'x64' }, () => {
  const cases = [
    { host: 'example.com', id: 0x1234, qtype: 1 },
    { host: 'sub.example.com', id: 0xabcd, qtype: 28 },
    { host: '.', id: 0x0001, qtype: 2 },
    { host: '', id: 0x0042, qtype: 15 },
    { host: 'EXAMPLE.CoM', id: 0x55aa, qtype: 16 },
    { host: `${'a'.repeat(63)}.example.com`, id: 0x7777, qtype: 1 },
  ];
  for (const c of cases) {
    const gs = runDnsGs('dns_query', Buffer.from(c.host), { id: c.id, qtype: c.qtype });
    assert.equal(gs.status, 1, c.host);
    const gate = runGate(dnsGate, gs.output);
    assert.equal(gate.rc, 0, `${c.host}: ${JSON.stringify(gate.errJson)}`);
    assert.deepEqual(gate.json, {
      ok: true,
      id: c.id,
      qr: 0,
      qd: 1,
      an: 0,
      ns: 0,
      ar: 0,
      bytes: gs.output.length,
    });
  }
});

test('dns.gs decode/response/TCP wire-parity (positive + compressed) against native_dns_contract_gate.elf', { skip: process.platform !== 'linux' || process.arch !== 'x64' }, () => {
  const packets = [
    {
      name: 'compressed A + AAAA response',
      q: dnsQueryPkt('example.com', 1, 0x1234),
      pkt: dnsRespPkt([
        dnsRR(1, Buffer.from([93, 184, 216, 34])),
        dnsRR(28, Buffer.from('20010db8000000000000000000000001', 'hex')),
      ]),
      expected: { ok: true, id: 0x1234, qr: 1, qd: 1, an: 2, ns: 0, ar: 0 },
    },
    {
      name: 'authority NS + additional A',
      q: dnsQueryPkt('example.com', 2, 0x2222),
      pkt: dnsRespPkt([], {
        q: dnsQueryPkt('example.com', 2, 0x2222),
        ns: [dnsRR(2, dnsPtr(12))],
        additional: [dnsRR(1, Buffer.from([203, 0, 113, 5]))],
      }),
      expected: { ok: true, id: 0x2222, qr: 1, qd: 1, an: 0, ns: 1, ar: 1 },
    },
    {
      name: 'MX + TXT + SRV compressed records',
      q: dnsQueryPkt('example.com', 255, 0x3333),
      pkt: dnsRespPkt([
        dnsRR(15, cat(u16be(10), dnsPtr(12))),
        dnsRR(16, cat([3], Buffer.from('spf'))),
        dnsRR(33, cat(u16be(1, 5, 443), dnsPtr(12))),
      ], { q: dnsQueryPkt('example.com', 255, 0x3333) }),
      expected: { ok: true, id: 0x3333, qr: 1, qd: 1, an: 3, ns: 0, ar: 0 },
    },
  ];
  for (const tc of packets) {
    const rawGate = runGate(dnsGate, tc.pkt);
    assert.equal(rawGate.rc, 0, `${tc.name} raw: ${JSON.stringify(rawGate.errJson)}`);
    assert.deepEqual(rawGate.json, { ...tc.expected, bytes: tc.pkt.length });

    const gs = runDnsGs('dns_response', tc.pkt, { q: tc.q });
    assert.equal(gs.status, 1, `${tc.name} gs status`);
    const expGate = runGate(dnsGate, gs.output);
    assert.equal(expGate.rc, 0, `${tc.name} expanded: ${JSON.stringify(expGate.errJson)}`);
    assert.deepEqual(expGate.json, { ...tc.expected, bytes: gs.output.length });

    // TCP 2-byte length framing roundtrip through dns.gs -> ELF gate
    const enc = runDnsGs('dns_tcp_encode', gs.output);
    assert.equal(enc.status, 1);
    const dec = runDnsGs('dns_tcp_decode', enc.output);
    assert.equal(dec.status, 1);
    assert.deepEqual(dec.output, gs.output);
    const tcpGate = runGate(dnsGate, dec.output);
    assert.equal(tcpGate.rc, 0);
    assert.deepEqual(tcpGate.json, { ...tc.expected, bytes: dec.output.length });
  }
});

test('dns.gs and native_dns_contract_gate.elf reject malformed packets fail-closed', { skip: process.platform !== 'linux' || process.arch !== 'x64' }, () => {
  const q = dnsQueryPkt('example.com', 1, 0x1234);
  const negatives = [
    ['truncated_header', Buffer.from([0x12, 0x34, 0x01, 0x00]), 'truncated_header'],
    ['truncated_label', cat(u16be(0x1234, 0x0100, 1, 0, 0, 0), [10], Buffer.from('exa')), 'truncated_label'],
    ['ptr_loop', cat(u16be(0x1234, 0x8180, 1, 1, 0, 0), dnsName('example.com'), u16be(1, 1), dnsPtr(q.length), u16be(1, 1), u32be(60), u16be(4), [1, 2, 3, 4]), 'invalid_ptr_forward_or_loop'],
    ['ptr_header', cat(u16be(0x1234, 0x8180, 1, 1, 0, 0), dnsName('example.com'), u16be(1, 1), dnsPtr(0), u16be(1, 1), u32be(60), u16be(4), [1, 2, 3, 4]), 'invalid_ptr_header'],
    ['reserved_label_0x40', cat(u16be(0x1234, 0x0100, 1, 0, 0, 0), [0x40, 0x00], u16be(1, 1)), 'reserved_label_type'],
    ['reserved_label_0x80', cat(u16be(0x1234, 0x0100, 1, 0, 0, 0), [0x80, 0x00], u16be(1, 1)), 'reserved_label_type'],
    ['truncated_rdata', cat(u16be(0x1234, 0x8180, 1, 1, 0, 0), dnsName('example.com'), u16be(1, 1), dnsPtr(12), u16be(1, 1), u32be(60), u16be(4), [1, 2]), 'truncated_rr_rdata'],
    ['trailing_bytes', cat(q, [0xff]), 'trailing_bytes'],
  ];
  for (const [label, buf, expectedErr] of negatives) {
    const gate = runGate(dnsGate, buf);
    assert.equal(gate.rc, 2, `${label} gate rc`);
    assert.equal(gate.errJson?.ok, false, `${label} gate ok`);
    assert.equal(gate.errJson?.err, expectedErr, `${label} gate err`);

    const gs = runDnsGs('dns_decode', buf);
    assert.notEqual(gs.status, 1, `${label} dns_decode must fail-closed`);
    assert.equal(gs.output.length, 0, `${label} dns_decode must emit no bytes`);
  }

  // Zero qtype/qclass: gate rejects; dns_query also rejects qtype=0 with status 4.
  const zeroQtype = cat(u16be(0x1234, 0x0100, 1, 0, 0, 0), dnsName('example.com'), u16be(0, 1));
  const zeroGate = runGate(dnsGate, zeroQtype);
  assert.equal(zeroGate.rc, 2);
  assert.equal(zeroGate.errJson?.err, 'invalid_question_type_or_class');
  assert.equal(runDnsGs('dns_query', Buffer.from('example.com'), { qtype: 0 }).status, 4);
});

test('storage.gs geometry + GSRP row-page wire-parity against native_storage_contract_gate.elf', { skip: process.platform !== 'linux' || process.arch !== 'x64' }, () => {
  const gsFits = (offset, length, capacity) => Boolean(runNativeProgram(storageProgram, 'storage_fits', { offset: BigInt(offset), length: BigInt(length), capacity: BigInt(capacity) }));
  const gsDisjoint = (a, n, b, m) => Boolean(runNativeProgram(storageProgram, 'storage_disjoint', { a: BigInt(a), n: BigInt(n), b: BigInt(b), m: BigInt(m) }));
  const gsRemaining = (length, used) => Number(runNativeProgram(storageProgram, 'storage_remaining', { length: BigInt(length), used: BigInt(used) }));
  const gsAlign = (n, alignment) => Number(runNativeProgram(storageProgram, 'storage_align', { n: BigInt(n), remainder: BigInt(n % alignment), alignment: BigInt(alignment) }));

  // Positive cases checked against storage.gs geometry laws
  const empty = encodeGsrpPage([], { capacity: 256 });
  assert.equal(gsFits(24, 0, 256), true);
  assert.equal(gsRemaining(256, empty.length), 232);
  const emptyGate = runGate(storageGate, empty);
  assert.equal(emptyGate.rc, 0);
  assert.deepEqual(emptyGate.json, { ok: true, rows: 0, payload_bytes: 0, capacity: 256, crc32: empty.readUInt32LE(20) });

  const rows = [
    { id: 10, val: 'gs' },
    { id: 20, val: 'elf' },
    { id: 100, val: 'wire-parity-ok' },
  ];
  const off0 = 24;
  const len0 = 8 + rows[0].val.length;
  const off1 = off0 + len0;
  const len1 = 8 + rows[1].val.length;
  const off2 = off1 + len1;
  const len2 = 8 + rows[2].val.length;
  assert.equal(gsDisjoint(off0, len0, off1, len1), true);
  assert.equal(gsDisjoint(off1, len1, off2, len2), true);
  const totalLen = 24 + len0 + len1 + len2;
  const alignedCap = gsAlign(totalLen, 64);
  assert.equal(gsFits(0, totalLen, alignedCap), true);
  const page = encodeGsrpPage(rows, { capacity: alignedCap });
  const pageGate = runGate(storageGate, page);
  assert.equal(pageGate.rc, 0);
  assert.deepEqual(pageGate.json, {
    ok: true,
    rows: 3,
    payload_bytes: totalLen - 24,
    capacity: alignedCap,
    crc32: page.readUInt32LE(20),
  });

  // Exact capacity boundary: storage_fits(0, totalLen, totalLen) == true & remaining == 0
  assert.equal(gsFits(0, totalLen, totalLen), true);
  assert.equal(gsRemaining(totalLen, totalLen), 0);
  const exactPage = encodeGsrpPage(rows, { capacity: totalLen });
  assert.equal(runGate(storageGate, exactPage).rc, 0);

  // Overflow by 1 byte: storage_fits == false agrees with exceeds_capacity
  assert.equal(gsFits(0, totalLen, totalLen - 1), false);
  const overflowPage = encodeGsrpPage(rows, { capacity: totalLen - 1 });
  const overflowGate = runGate(storageGate, overflowPage);
  assert.equal(overflowGate.rc, 2);
  assert.equal(overflowGate.errJson?.err, 'exceeds_capacity');

  // Negative / fail-closed cases
  const corruptPayload = Buffer.from(page);
  corruptPayload[24 + 8] ^= 0x01;
  const cpGate = runGate(storageGate, corruptPayload);
  assert.equal(cpGate.rc, 2);
  assert.equal(cpGate.errJson?.err, 'checksum_mismatch');

  const corruptHeader = Buffer.from(page);
  corruptHeader[6] ^= 0x01;
  assert.equal(runGate(storageGate, corruptHeader).errJson?.err, 'checksum_mismatch');

  assert.equal(runGate(storageGate, encodeGsrpPage([], { magic: 0x58535250 })).errJson?.err, 'bad_magic');
  assert.equal(runGate(storageGate, encodeGsrpPage([], { version: 2 })).errJson?.err, 'bad_version');
  assert.equal(runGate(storageGate, encodeGsrpPage([], { flags: 1 })).errJson?.err, 'bad_flags');
  assert.equal(runGate(storageGate, empty.subarray(0, 10)).errJson?.err, 'truncated_header');
  assert.equal(runGate(storageGate, page.subarray(0, 30)).errJson?.err, 'truncated_payload');
  assert.equal(runGate(storageGate, Buffer.concat([empty, Buffer.from([0])])).errJson?.err, 'trailing_bytes');
  assert.equal(runGate(storageGate, encodeGsrpPage([{ id: 1, val: 'a' }], { reserved: 1 })).errJson?.err, 'bad_row_reserved');
  assert.equal(runGate(storageGate, encodeGsrpPage([{ id: 20, val: 'a' }, { id: 10, val: 'b' }])).errJson?.err, 'unsorted_or_dup_row_id');
  assert.equal(runGate(storageGate, encodeGsrpPage([{ id: 10, val: 'a' }, { id: 10, val: 'b' }])).errJson?.err, 'unsorted_or_dup_row_id');
});
