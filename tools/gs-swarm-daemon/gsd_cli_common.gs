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
  let h1 = h0 ^ (h0 >> 30) in
  h1 * 2685821657736338717;

/// Reads a 64-bit little-endian integer from buffer base at offset off.
effect(mmap) fn gsd_c_get_u64_le(base:int, off:int) -> int =
  let lo = gsd_c_get_u32_le(base, off) in
  let hi = gsd_c_get_u32_le(base, off + 4) in
  lo | (hi << 32);

/// Writes a 32-bit big-endian integer v into buffer b at offset off.
effect(mmap) fn gsd_c_put_u32_be(b:int, off:int, v:int) -> int =
  let z0 = buf_set_byte(b, off, (v >> 24) & 255) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, (v >> 16) & 255) : 0 in
  let z2 = z1 != 999999999 ? buf_set_byte(b, off + 2, (v >> 8) & 255) : 0 in
  let z3 = z2 != 999999999 ? buf_set_byte(b, off + 3, v & 255) : 0 in
  z3 != 999999999 ? 0 : 0;
