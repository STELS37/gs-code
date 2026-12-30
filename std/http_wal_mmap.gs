import "std/slice.gs"
import "std/http_core.gs"
// Canonical GS Standard Library: std/http_wal_mmap (ABI v1)
// Separated effect(mmap) / effect(mmap, net_tcp) helpers from std/http_core.gs
// and std/kv_wal_core.gs so pure --region-result gates (phase24_http_kv_gate)
// stay free of effect() annotations under bootstrap/gs-seed.x86_64.elf.

// Finds the byte index right after \r\n\r\n in [base, base+len).
// Returns >0 end offset on OK, 0 if incomplete, or -22 on invalid/oversized/bare-LF smuggling.
/// [HTTP core] std http hdr end step. Params: (acc, i, base, len). Returns: int (negative/non-zero signals contract error).
effect(mmap)
fn std_http_hdr_end_step(acc:int, i:int, base:int, len:int) -> int =
  acc != 0 ? acc :
  let c0 = bslice_read_u8(base, len, i) in
  (c0 == 10 && (i == 0 || bslice_read_u8(base, len, i - 1) != 13)) ? (0 - 22) :
  (i + 3 < len && c0 == 13 &&
   bslice_read_u8(base, len, i + 1) == 10 &&
   bslice_read_u8(base, len, i + 2) == 13 &&
   bslice_read_u8(base, len, i + 3) == 10) ? (i + 4) : 0;

/// [HTTP core] std http hdr end 8 s. Params: (acc, k, base, len). Returns: int (8-byte SWAR CR/LF filter + exact step fallback).
effect(mmap)
fn std_http_hdr_end_8_s(acc:int, k:int, base:int, len:int) -> int =
  acc != 0 ? acc :
  let i = k << 3 in
  let w = buf_u64(base, i) in
  let xlf = w ^ 723401728380766730 in
  let xcr = w ^ 940422246894996749 in
  let hlf = (xlf - 72340172838076673) & (xlf ^ -1) & -9187201950435737472 in
  let hcr = (xcr - 72340172838076673) & (xcr ^ -1) & -9187201950435737472 in
  (hlf | hcr) == 0 ? 0 :
  let r0 = std_http_hdr_end_step(0, i, base, len) in
  r0 != 0 ? r0 :
  let r1 = std_http_hdr_end_step(0, i + 1, base, len) in
  r1 != 0 ? r1 :
  let r2 = std_http_hdr_end_step(0, i + 2, base, len) in
  r2 != 0 ? r2 :
  let r3 = std_http_hdr_end_step(0, i + 3, base, len) in
  r3 != 0 ? r3 :
  let r4 = std_http_hdr_end_step(0, i + 4, base, len) in
  r4 != 0 ? r4 :
  let r5 = std_http_hdr_end_step(0, i + 5, base, len) in
  r5 != 0 ? r5 :
  let r6 = std_http_hdr_end_step(0, i + 6, base, len) in
  r6 != 0 ? r6 :
  std_http_hdr_end_step(0, i + 7, base, len);

/// [HTTP core] std http hdr end at s. Params: (acc, j, base, len, pos). Returns: int (tail step preserving pos-1 lookbehind).
effect(mmap)
fn std_http_hdr_end_at_s(acc:int, j:int, base:int, len:int, pos:int) -> int =
  std_http_hdr_end_step(acc, pos + j, base, len);

/// [HTTP core] std http find hdr end. Params: (base, len). Returns: int (negative/non-zero signals contract error; 8-step unrolled early-exit).
effect(mmap, net_tcp)
fn std_http_find_hdr_end(base:int, len:int) -> int =
  (base <= 0 || len < 0) ? (0 - 22) :
  let lim = len > std_http_max_hdr_bytes() ? std_http_max_hdr_bytes() : len in
  let n8 = lim >> 3 in
  let r0 = n8 > 0 ? iterate(std_http_hdr_end_8_s, n8, 0, base, lim) : 0 in
  let pos = n8 << 3 in
  let rem = lim - pos in
  let r = (r0 != 0 || rem <= 0) ? r0 : iterate(std_http_hdr_end_at_s, rem, 0, base, lim, pos) in
  (r == 0 && len > std_http_max_hdr_bytes()) ? (0 - 22) : r;

// Validates case-insensitive ASCII header name match at [base+off, base+off+nlen).
/// [HTTP core] std http hdr eq ci tail. Params: (base, len, off, pat, rem). Returns: int (1 if tail matches case-insensitively else 0; rem in 1..7).
effect(mmap, net_tcp)
fn std_http_hdr_eq_ci_tail(base:int, len:int, off:int, pat:int, rem:int) -> int =
  (rem >= 1 && std_http_lower(bslice_read_u8(base, len, off)) != bslice_read_u8(pat, rem, 0)) ? 0 :
  (rem >= 2 && std_http_lower(bslice_read_u8(base, len, off + 1)) != bslice_read_u8(pat, rem, 1)) ? 0 :
  (rem >= 3 && std_http_lower(bslice_read_u8(base, len, off + 2)) != bslice_read_u8(pat, rem, 2)) ? 0 :
  (rem >= 4 && std_http_lower(bslice_read_u8(base, len, off + 3)) != bslice_read_u8(pat, rem, 3)) ? 0 :
  (rem >= 5 && std_http_lower(bslice_read_u8(base, len, off + 4)) != bslice_read_u8(pat, rem, 4)) ? 0 :
  (rem >= 6 && std_http_lower(bslice_read_u8(base, len, off + 5)) != bslice_read_u8(pat, rem, 5)) ? 0 :
  (rem >= 7 && std_http_lower(bslice_read_u8(base, len, off + 6)) != bslice_read_u8(pat, rem, 6)) ? 0 : 1;

/// [HTTP core] std http hdr eq ci 8 s. Params: (ok, k, base, off, pat). Returns: int (8-byte SWAR case-insensitive compare with zero per-byte bounds checks).
effect(mmap)
fn std_http_hdr_eq_ci_8_s(ok:int, k:int, base:int, off:int, pat:int) -> int =
  ok == 0 ? 0 :
  let i = k << 3 in
  let w = buf_u64(base, off + i) in
  let m7 = w & 9187201950435737471 in
  let lw = w | (((((m7 + 4557430888798830399) & ((m7 + 2676586395008836901) ^ -1)) & (w ^ -1)) >> 2) & 2314885530818453536) in
  lw == buf_u64(pat, i) ? 1 : 0;

/// [HTTP core] std http hdr eq ci. Params: (base, len, off, pat, plen). Returns: int (1 if match else 0; 8-byte SWAR + byte tail).
effect(mmap)
fn std_http_hdr_eq_ci(base:int, len:int, off:int, pat:int, plen:int) -> int =
  (base <= 0 || pat <= 0 || off < 0 || plen <= 0 || off + plen > len) ? 0 :
  let n8 = plen >> 3 in
  let ok0 = n8 > 0 ? iterate(std_http_hdr_eq_ci_8_s, n8, 1, base, off, pat) : 1 in
  let pos = n8 << 3 in
  let rem = plen - pos in
  (ok0 == 0 || rem <= 0) ? ok0 : std_http_hdr_eq_ci_tail(base, len, off + pos, pat + pos, rem);

// === begin std/wal.gs ===
// Canonical GS Standard Library: std/wal (ABI v1 — Mission 4.2)
// Zero-copy chained GSW1 Write-Ahead Log frame encoder/verifier built on std/slice & std/arena.
// Frame layout (32-byte header + payload):
//   [0..3]   magic "GSW1" (0x31575347 LE)
//   [4..7]   payload_len (u32 LE)
//   [8..15]  seq (u64 LE, strictly monotonic: seq == prev_seq + 1)
//   [16..23] prev_tag (u64 LE, chain integrity link)
//   [24..31] frame_tag (u64 LE, FNV-1a/mix over header[0..23] + payload)

/// KV write-ahead log (WAL) core: std wal magic u32. params: (none); returns `int` (pure/deterministic contract; check caller bounds).
fn std_wal_magic_u32() -> int = 827806535; // 'G','S','W','1' LE
/// KV write-ahead log (WAL) core: std wal hdr size. params: (none); returns `int` (pure/deterministic contract; check caller bounds).
fn std_wal_hdr_size() -> int = 32;
/// KV write-ahead log (WAL) core: std wal max payload. params: (none); returns `int` (pure/deterministic contract; check caller bounds).
fn std_wal_max_payload() -> int = 65536;

/// KV write-ahead log (WAL) core: std wal mix. params: (h:int, b:int); returns `int` (pure/deterministic contract; check caller bounds).
fn std_wal_mix(h:int, b:int) -> int =
  ((h ^ (b & 255)) * 1099511628211) & 9223372036854775807;

/// KV write-ahead log (WAL) core: std wal hash step. params: (h:int, i:int, ptr:int); returns `int` (pure/deterministic contract; check caller bounds).
/// [kv wal core] std wal hash step. Params: (h, i, ptr). Returns: int (negative/non-zero signals contract error).
effect(mmap)
fn std_wal_hash_step(h:int, i:int, ptr:int) -> int =
  std_wal_mix(h, buf_byte(ptr, i) & 255);

/// [kv wal core] std wal hash q step. Params: (h, i, ptr). Returns: int (8-byte inlined exact FNV-1a chain step).
effect(mmap)
fn std_wal_hash_q_step(h:int, i:int, ptr:int) -> int =
  let w = buf_u64(ptr, i << 3) in
  let h0 = ((h ^ (w & 255)) * 1099511628211) & 9223372036854775807 in
  let h1 = ((h0 ^ ((w >> 8) & 255)) * 1099511628211) & 9223372036854775807 in
  let h2 = ((h1 ^ ((w >> 16) & 255)) * 1099511628211) & 9223372036854775807 in
  let h3 = ((h2 ^ ((w >> 24) & 255)) * 1099511628211) & 9223372036854775807 in
  let h4 = ((h3 ^ ((w >> 32) & 255)) * 1099511628211) & 9223372036854775807 in
  let h5 = ((h4 ^ ((w >> 40) & 255)) * 1099511628211) & 9223372036854775807 in
  let h6 = ((h5 ^ ((w >> 48) & 255)) * 1099511628211) & 9223372036854775807 in
  ((h6 ^ ((w >> 56) & 255)) * 1099511628211) & 9223372036854775807;

/// KV write-ahead log (WAL) core: std wal compute tag. params: (frame_ptr:int, frame_len:int, payload_len:int); returns `int` (pure/deterministic contract; check caller bounds).
/// [kv wal core] std wal compute tag. Params: (frame_ptr, frame_len, payload_len). Returns: int (exact 64-bit FNV-1a chain tag, 8-byte unrolled).
effect(mmap)
fn std_wal_compute_tag(frame_ptr:int, frame_len:int, payload_len:int) -> int =
  (frame_ptr <= 0 || frame_len < 24) ? 0 :
  let h0 = 1469598103934665603 & 9223372036854775807 in
  let h1 = iterate(std_wal_hash_q_step, 3, h0, frame_ptr) in
  (payload_len <= 0 || 32 + payload_len > frame_len) ? h1 :
  let nq = payload_len >> 3 in
  let pos = nq << 3 in
  let rem = payload_len - pos in
  let h2 = nq > 0 ? iterate(std_wal_hash_q_step, nq, h1, frame_ptr + 32) : h1 in
  rem > 0 ? iterate(std_wal_hash_step, rem, h2, frame_ptr + 32 + pos) : h2;

/// KV write-ahead log (WAL) core: std wal write u32 le. params: (ptr:int, len:int, off:int, v:int); returns `int` (pure/deterministic contract; check caller bounds).
/// [kv wal core] std wal write u32 le. Params: (ptr, len, off, v). Returns: int (negative/non-zero signals contract error).
effect(mmap)
fn std_wal_write_u32_le(ptr:int, len:int, off:int, v:int) -> int =
  let w0 = bslice_write_u8(ptr, len, off, v & 255) in
  let w1 = bslice_write_u8(ptr, len, off + 1, (v >> 8) & 255) in
  let w2 = bslice_write_u8(ptr, len, off + 2, (v >> 16) & 255) in
  let w3 = bslice_write_u8(ptr, len, off + 3, (v >> 24) & 255) in
  w0 | w1 | w2 | w3;

/// KV write-ahead log (WAL) core: std wal read u32 le. params: (ptr:int, len:int, off:int); returns `int` (pure/deterministic contract; check caller bounds).
/// [kv wal core] std wal read u32 le. Params: (ptr, len, off). Returns: int (negative/non-zero signals contract error).
effect(mmap)
fn std_wal_read_u32_le(ptr:int, len:int, off:int) -> int =
  (off < 0 || off + 4 > len) ? (0 - 1) :
  std_bin_pack_u32_le(bslice_read_u8(ptr, len, off), bslice_read_u8(ptr, len, off + 1),
                      bslice_read_u8(ptr, len, off + 2), bslice_read_u8(ptr, len, off + 3));

/// KV write-ahead log (WAL) core: std wal write u64 le. params: (ptr:int, len:int, off:int, v:int); returns `int` (direct buf_set_u64).
/// [kv wal core] std wal write u64 le. Params: (ptr, len, off, v). Returns: int (0 on OK, -22 on bounds error).
effect(mmap)
fn std_wal_write_u64_le(ptr:int, len:int, off:int, v:int) -> int =
  (ptr <= 0 || off < 0 || off + 8 > len) ? (0 - 22) : (buf_set_u64(ptr, off, v) & 0);

/// KV write-ahead log (WAL) core: std wal read u64 le. params: (ptr:int, len:int, off:int); returns `int` (direct buf_u64).
/// [kv wal core] std wal read u64 le. Params: (ptr, len, off). Returns: int (63-bit value on OK, -1 on bounds error).
effect(mmap)
fn std_wal_read_u64_le(ptr:int, len:int, off:int) -> int =
  (ptr <= 0 || off < 0 || off + 8 > len) ? (0 - 1) : (buf_u64(ptr, off) & 9223372036854775807);

// Encodes a chained GSW1 frame into out_ptr (capacity out_cap).
// Returns total frame bytes (>0) on OK, or negative error:
//   -22 invalid args/bounds, -28 buffer too small.
/// KV write-ahead log (WAL) core: std wal encode frame. params: (out_ptr:int, out_cap:int, seq:int, prev_tag:int, pay_ptr:int, pay_len:int); returns `int` (pure/deterministic contract; check caller bounds).
/// [kv wal core] std wal encode frame. Params: (out_ptr, out_cap, seq, prev_tag, pay_ptr, pay_len). Returns: int (negative/non-zero signals contract error).
effect(mmap)
fn std_wal_encode_frame(out_ptr:int, out_cap:int, seq:int, prev_tag:int, pay_ptr:int, pay_len:int) -> int =
  (out_ptr <= 0 || seq <= 0 || pay_len < 0 || pay_len > std_wal_max_payload() || (pay_len > 0 && pay_ptr <= 0)) ? (0 - 22) :
  let total = std_wal_hdr_size() + pay_len in
  out_cap < total ? (0 - 28) :
  let w0 = buf_set_u64(out_ptr, 0, (std_wal_magic_u32() & 4294967295) | ((pay_len & 4294967295) << 32)) in
  let w2 = buf_set_u64(out_ptr, 8, seq) in
  let w3 = buf_set_u64(out_ptr, 16, prev_tag) in
  let cp = pay_len > 0 ? std_bin_copy_u64(out_ptr + 32, pay_ptr, pay_len) : 0 in
  let dz = (w0 + w2 + w3 + cp) & 0 in
  let tag = std_wal_compute_tag(out_ptr + dz, total, pay_len) in
  let wt = buf_set_u64(out_ptr, 24, tag) in
  total + (wt & 0);

// Verifies one GSW1 frame fail-closed.
// Returns 0 on OK, or negative error code:
//   -22 truncated/invalid args, -71 bad magic, -72 payload out of bounds,
//   -73 sequence not monotonic, -74 prev_tag chain break, -75 checksum/tamper mismatch.
/// KV write-ahead log (WAL) core: std wal verify frame. params: (frame_ptr:int, frame_len:int, expected_seq:int, expected_prev_tag:int); returns `int` (pure/deterministic contract; check caller bounds).
/// [kv wal core] std wal verify frame. Params: (frame_ptr, frame_len, expected_seq, expected_prev_tag). Returns: int (negative/non-zero signals contract error).
effect(mmap)
fn std_wal_verify_frame(frame_ptr:int, frame_len:int, expected_seq:int, expected_prev_tag:int) -> int =
  (frame_ptr <= 0 || frame_len < std_wal_hdr_size()) ? (0 - 22) :
  let hdr0 = buf_u64(frame_ptr, 0) in
  (hdr0 & 4294967295) != std_wal_magic_u32() ? (0 - 71) :
  let pay_len = (hdr0 >> 32) & 4294967295 in
  (pay_len < 0 || pay_len > std_wal_max_payload() || std_wal_hdr_size() + pay_len > frame_len) ? (0 - 72) :
  let seq = buf_u64(frame_ptr, 8) & 9223372036854775807 in
  seq != expected_seq ? (0 - 73) :
  let prev_tag = buf_u64(frame_ptr, 16) & 9223372036854775807 in
  prev_tag != expected_prev_tag ? (0 - 74) :
  let stored = buf_u64(frame_ptr, 24) & 9223372036854775807 in
  let calc = std_wal_compute_tag(frame_ptr, frame_len, pay_len) in
  stored != calc ? (0 - 75) : 0;

// Verifies a contiguous chain of `count` GSW1 frames starting at base_ptr..base_ptr+total_len.
// Uses a 32-byte scratch header: [0..3]=off, [4..7]=total_len, [8..11]=err, [12..15]=seq, [16..23]=prev_tag.
// Returns 0 on valid chain, or first negative error code on tamper/truncation.
/// KV write-ahead log (WAL) core: std wal chain step. params: (base_ptr:int, i:int, scr:int); returns `int` (pure/deterministic contract; check caller bounds).
/// [kv wal core] std wal chain step. Params: (base_ptr, i, scr). Returns: int (negative/non-zero signals contract error).
effect(mmap)
fn std_wal_chain_step(base_ptr:int, i:int, scr:int) -> int =
  let err = std_wal_read_u32_le(scr, 32, 8) in
  err != 0 ? base_ptr :
  let off = std_wal_read_u32_le(scr, 32, 0) in
  let total_len = std_wal_read_u32_le(scr, 32, 4) in
  let start_seq = std_wal_read_u32_le(scr, 32, 12) in
  let pt = std_wal_read_u64_le(scr, 32, 16) in
  let rc = std_wal_verify_frame(base_ptr + off, total_len - off, start_seq + i, pt) in
  rc != 0 ? (let _w = std_wal_write_u32_le(scr, 32, 8, rc) in base_ptr + (_w & 0)) :
  let plen = std_wal_read_u32_le(base_ptr + off, total_len - off, 4) in
  let tag = std_wal_read_u64_le(base_ptr + off, total_len - off, 24) in
  let _wo = std_wal_write_u32_le(scr, 32, 0, off + 32 + plen) in
  let _wt = std_wal_write_u64_le(scr, 32, 16, tag) in
  base_ptr + ((_wo + _wt) & 0);

/// KV write-ahead log (WAL) core: std wal verify chain. params: (base_ptr:int, total_len:int, count:int, start_seq:int, genesis_tag:int, scratch32:int); returns `int` (pure/deterministic contract; check caller bounds).
/// [kv wal core] std wal verify chain. Params: (base_ptr, total_len, count, start_seq, genesis_tag, scratch32). Returns: int (negative/non-zero signals contract error).
effect(mmap)
fn std_wal_verify_chain(base_ptr:int, total_len:int, count:int, start_seq:int, genesis_tag:int, scratch32:int) -> int =
  (base_ptr <= 0 || scratch32 <= 0 || count < 0 || total_len < 0) ? (0 - 22) :
  count == 0 ? 0 :
  let _w0 = std_wal_write_u32_le(scratch32, 32, 0, 0) in
  let _w1 = std_wal_write_u32_le(scratch32, 32, 4, total_len) in
  let _w2 = std_wal_write_u32_le(scratch32, 32, 8, 0) in
  let _w3 = std_wal_write_u32_le(scratch32, 32, 12, start_seq) in
  let _w4 = std_wal_write_u64_le(scratch32, 32, 16, genesis_tag) in
  let dz = (_w0 + _w1 + _w2 + _w3 + _w4) & 0 in
  let _r = iterate(std_wal_chain_step, count, base_ptr + dz, scratch32) in
  let err = std_wal_read_u32_le(scratch32 + (_r & 0), 32, 8) in
  err > 2147483647 ? (err - 4294967296) : err;
// === end std/wal.gs ===
