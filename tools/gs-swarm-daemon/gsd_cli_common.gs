// tools/gs-swarm-daemon/gsd_cli_common.gs — Shared unsigned decimal arg parser.

/// Reads an unsigned byte from pointer p at index i.
fn c_ub(p:int, i:int) -> int =
  buf_byte(p, i) & 255;

/// Consumes one ASCII digit byte while parsing an unsigned 32-bit integer.
fn parse_u32_step(acc:int, i:int, p:int) -> int =
  let st = acc >> 32 in
  st != 0 ? acc :
  let b = c_ub(p, i) in
  b == 0 ? ((1 << 32) | (acc & 4294967295)) :
  (b >= 48 && b <= 57) ? (((acc & 4294967295) * 10) + (b - 48)) :
  (2 << 32);

/// Parses an unsigned 32-bit decimal integer from string pointer p.
fn parse_u32(p:int) -> int =
  p == 0 ? (0 - 1) :
  c_ub(p, 0) == 0 ? (0 - 1) :
  let r = iterate(parse_u32_step, 12, 0, p) in
  (r >> 32) == 1 ? (r & 4294967295) : (0 - 1);

/// Writes a 32-bit little-endian integer v into buffer base at offset off.
effect(mmap) fn gsd_c_put_u32_le(base:int, off:int, v:int) -> int =
  let b0 = buf_set_byte(base, off + 0, v & 255) in
  let b1 = buf_set_byte(base, off + 1, (v >> 8) & 255) in
  let b2 = buf_set_byte(base, off + 2, (v >> 16) & 255) in
  let b3 = buf_set_byte(base, off + 3, (v >> 24) & 255) in
  (b0 + b1 + b2 + b3) & 0;

/// Packs n bytes from integer word w into buffer b at offset off.
effect(mmap) fn gsd_c_pack8(b:int, off:int, w:int, n:int) -> int =
  let z0 = buf_set_byte(b, off, w & 255) in
  let z1 = n > 1 ? buf_set_byte(b, off + 1, (w >> 8) & 255) : z0 in
  let z2 = n > 2 ? buf_set_byte(b, off + 2, (w >> 16) & 255) : z1 in
  let z3 = n > 3 ? buf_set_byte(b, off + 3, (w >> 24) & 255) : z2 in
  let z4 = n > 4 ? buf_set_byte(b, off + 4, (w >> 32) & 255) : z3 in
  let z5 = n > 5 ? buf_set_byte(b, off + 5, (w >> 40) & 255) : z4 in
  let z6 = n > 6 ? buf_set_byte(b, off + 6, (w >> 48) & 255) : z5 in
  n > 7 ? buf_set_byte(b, off + 7, (w >> 56) & 255) : z6;

/// Reads a 32-bit little-endian integer from buffer base at offset off.
effect(mmap) fn gsd_c_get_u32_le(base:int, off:int) -> int =
  (buf_byte(base, off) & 255) |
  ((buf_byte(base, off + 1) & 255) << 8) |
  ((buf_byte(base, off + 2) & 255) << 16) |
  ((buf_byte(base, off + 3) & 255) << 24);

/// Reads a 32-bit big-endian integer from buffer base at offset off.
effect(mmap) fn gsd_c_get_u32_be(base:int, off:int) -> int =
  ((buf_byte(base, off) & 255) << 24) |
  ((buf_byte(base, off + 1) & 255) << 16) |
  ((buf_byte(base, off + 2) & 255) << 8) |
  (buf_byte(base, off + 3) & 255);

/// Mixes two 64-bit integer values into a deterministic hash word.
fn gsd_c_mix64(a:int, b:int) -> int =
  let h0 = (a ^ b) * 1099511628211 in
  let h1 = h0 ^ ((h0 >> 30) & 17179869183) in
  h1 * 2685821657736338717;

/// Reads a 64-bit little-endian integer from buffer base at offset off.
effect(mmap) fn gsd_c_get_u64_le(base:int, off:int) -> int =
  buf_u64(base, off);

/// Writes a 32-bit big-endian integer v into buffer b at offset off.
effect(mmap) fn gsd_c_put_u32_be(b:int, off:int, v:int) -> int =
  let z0 = buf_set_byte(b, off, (v >> 24) & 255) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, (v >> 16) & 255) : 0 in
  let z2 = z1 != 999999999 ? buf_set_byte(b, off + 2, (v >> 8) & 255) : 0 in
  let z3 = z2 != 999999999 ? buf_set_byte(b, off + 3, v & 255) : 0 in
  z3 != 999999999 ? 0 : 0;

/// Writes a 64-bit little-endian integer into `base` at byte offset `off` using two 32-bit stores.
effect(mmap) fn gsd_c_put_u64_le(base:int, off:int, v:int) -> int =
  let l0 = gsd_c_put_u32_le(base, off, v) in
  let l1 = gsd_c_put_u32_le(base, off + 4, v >> 32) in
  (l0 + l1) & 0;

/// Returns the current monotonic clock timestamp in whole seconds using scratch buffer `mem + 49216`.
effect(mmap, clock_gettime) fn gsd_c_now_sec(mem:int) -> int =
  let ts = mem + 49216 in
  let r = sys_clock_gettime(1, ts) in
  r == 0 ? gsd_c_get_u64_le(ts, 0) : 0;

/// Writes a 16-bit big-endian integer into buffer `b` at byte offset `off`.
effect(mmap) fn gsd_c_wr_u16_be(b:int, off:int, v:int) -> int =
  let z0 = buf_set_byte(b, off, (v >> 8) & 255) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, v & 255) : 0 in
  z1 != 999999999 ? 0 : 0;

/// Writes a 64-bit big-endian integer into buffer `b` at byte offset `off` using two 32-bit stores.
effect(mmap) fn gsd_c_wr_u64_be(b:int, off:int, v:int) -> int =
  let z0 = gsd_c_put_u32_be(b, off, (v >> 32) & 4294967295) in
  let z1 = gsd_c_put_u32_be(b, off + 4, v & 4294967295) in
  (z0 + z1) * 0;

/// Performs one linear-probing step in a 1024-slot OCC table.
effect(mmap) fn gsd_c_occ_find_step(st:int, idx:int, extra:int) -> int =
  let found = gsd_c_get_u64_le(st, 24) in
  found >= 0 ? st :
  let tbl = gsd_c_get_u64_le(st, 0) in
  let key = gsd_c_get_u64_le(st, 8) in
  let probe = (gsd_c_get_u64_le(st, 16) + idx) & 1023 in
  let slot_off = tbl + probe * 24 in
  let cur_k = gsd_c_get_u64_le(slot_off, 0) in
  let w = (cur_k == key || cur_k == 0) ? gsd_c_put_u64_le(st, 24, probe) : 0 in
  st + ((w + extra) & 0);

/// Folds one tree head hash entry into the running accumulator.
effect(mmap) fn gsd_c_tree_head_step(st:int, idx:int, extra:int) -> int =
  let heads = gsd_c_get_u64_le(st, 0) in
  let acc = gsd_c_get_u64_le(st, 8) in
  let h = gsd_c_get_u64_le(heads + idx * 8, 0) in
  let nxt = gsd_c_mix64(acc, h ^ (idx + 1)) in
  let w = gsd_c_put_u64_le(st, 8, nxt) in
  st + ((w + extra) & 0);

/// Performs one linear-probing step in a 256-slot lease table.
effect(mmap) fn gsd_c_lease_find_step(st:int, idx:int, extra:int) -> int =
  let found = gsd_c_get_u64_le(st, 24) in
  found >= 0 ? st :
  let tbl = gsd_c_get_u64_le(st, 0) in
  let key = gsd_c_get_u64_le(st, 8) in
  let probe = (gsd_c_get_u64_le(st, 16) + idx) & 255 in
  let slot_off = tbl + probe * 24 in
  let cur_k = gsd_c_get_u64_le(slot_off, 0) in
  let w = (cur_k == key || cur_k == 0) ? gsd_c_put_u64_le(st, 24, probe) : 0 in
  st + ((w + extra) & 0);

/// Emits one decimal digit into reverse scratch buffer `buf[31 - pos]`.
effect(mmap) fn gsd_c_emit_digits_step(st:int, idx:int, extra:int) -> int =
  let v = gsd_c_get_u64_le(st, 0) in
  let pos = gsd_c_get_u64_le(st, 8) in
  let buf = gsd_c_get_u64_le(st, 16) in
  (v == 0 && idx > 0) ? st :
  let d = v - (v / 10) * 10 in
  let wb = buf_set_byte(buf, 31 - pos, 48 + d) in
  let wv = gsd_c_put_u64_le(st, 0, v / 10) in
  let wp = gsd_c_put_u64_le(st, 8, pos + 1) in
  st + ((wb + wv + wp + extra) & 0);

/// Checks fence epoch continuity and lease expiry; returns 0=OK, 3=LEASE_EXPIRED, 7=EPOCH_CHAIN_BROKEN.
fn gsd_c_fence_lease_ok(req_epoch:int, cur_epoch:int, lease_expiry_ms:int, now_ms:int) -> int =
  req_epoch < cur_epoch ? 7 :
  (lease_expiry_ms <= 0 || now_ms >= lease_expiry_ms) ? 3 : 0;

/// [gsd_cli_common] Shared lease table lookup by key (uses mem+32768 table, mem+49728 state).
effect(mmap) fn gsd_c_lease_find(mem:int, key:int) -> int =
  let st = mem + 49728 in
  let start = (key * 40503) & 255 in
  let s0 = gsd_c_put_u64_le(st, 0, mem + 32768) in
  let s1 = gsd_c_put_u64_le(st, 8, key) in
  let s2 = gsd_c_put_u64_le(st, 16, start) in
  let s3 = gsd_c_put_u64_le(st, 24, 0 - 1) in
  let run = iterate(gsd_c_lease_find_step, 256, st + ((s0 + s1 + s2 + s3) & 0), 0) in
  gsd_c_get_u64_le(st, 24) + (run & 0);

/// [gsd_cli_common] Shared decimal u64 + newline writer to stdout (uses mem+50048 state, mem+50112 buf).
effect(mmap, write) fn gsd_c_emit_u64_nl(mem:int, val:int) -> int =
  let st = mem + 50048 in
  let buf = mem + 50112 in
  let s0 = gsd_c_put_u64_le(st, 0, val) in
  let s1 = gsd_c_put_u64_le(st, 8, 0) in
  let s2 = gsd_c_put_u64_le(st, 16, buf) in
  let run = iterate(gsd_c_emit_digits_step, 20, st + ((s0 + s1 + s2) & 0), 0) in
  let len = gsd_c_get_u64_le(st, 8) in
  let nl = buf_set_byte(buf, 32, 10) in
  let w1 = sys_write(1, buf + (32 - len), len) in
  let w2 = sys_write(1, buf + 32, 1) in
  (run + nl + w1 + w2) & 0;

/// [gsd_cli_common] Shared 3-char key=u64 emitter to stdout (scratch@mem+50000).
effect(mmap, write) fn gsd_c_emit_kv(mem:int, c0:int, c1:int, c2:int, val:int) -> int =
  let buf = mem + 50000 in
  let b0 = buf_set_byte(buf, 0, c0) in
  let b1 = buf_set_byte(buf, 1, c1) in
  let b2 = buf_set_byte(buf, 2, c2) in
  let b3 = buf_set_byte(buf, 3, 61) in
  let w = sys_write(1, buf, 4) in
  let wn = gsd_c_emit_u64_nl(mem, val) in
  (b0 + b1 + b2 + b3 + w + wn) & 0;
