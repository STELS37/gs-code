// Pure-GS Zero-Libc Strict Lowercase 64-Hex SHA-256 Digest Validator (C-FREEZE: zero C).
// Non-recursive mirror of is_hex_lower_or_digit[0..63] across 259/260 scripts/zero-libc-generators/*.c.
// Input:  buf[0..63] = ASCII bytes of candidate 64-char digest.
// Output: buf[0]=ok(1/0), buf[1]=valid_count, buf[2]=upper_count, buf[3]=first_invalid(-1 if valid).

fn is_hex_lo(c: int) -> int =
  ((c >= 48 && c <= 57) || (c >= 97 && c <= 102)) ? 1 : 0;

fn is_hex_hi(c: int) -> int =
  (c >= 65 && c <= 70) ? 1 : 0;

fn hx_step(buf: ints, i: int, st: int) -> int =
  let valid = st & 127 in
  let upper = (st / 128) & 127 in
  let first_bad = (st / 16384) & 127 in
  let c = ints_get(buf, i, 0) in
  let ok = is_hex_lo(c) in
  let hi = is_hex_hi(c) in
  let nv = valid + ok in
  let nu = upper + hi in
  let nf = (ok == 0 && first_bad == 127) ? i : first_bad in
  nv + nu * 128 + nf * 16384;

fn hx_4(buf: ints, i: int, st: int) -> int =
  hx_step(buf, i + 3, hx_step(buf, i + 2, hx_step(buf, i + 1, hx_step(buf, i, st))));

fn hx_16(buf: ints, i: int, st: int) -> int =
  hx_4(buf, i + 12, hx_4(buf, i + 8, hx_4(buf, i + 4, hx_4(buf, i, st))));

fn hx_64(buf: ints, st: int) -> int =
  hx_16(buf, 48, hx_16(buf, 32, hx_16(buf, 16, hx_16(buf, 0, st))));

fn zlg_hex64_validate_kernel(buf: ints) -> ints =
  let st = hx_64(buf, 127 * 16384) in
  let valid = st & 127 in
  let upper = (st / 128) & 127 in
  let fb_raw = (st / 16384) & 127 in
  let first_bad = (fb_raw == 127) ? (0 - 1) : fb_raw in
  let ok = (valid == 64) ? 1 : 0 in
  ints_set(ints_set(ints_set(ints_set(buf, 0, ok), 1, valid), 2, upper), 3, first_bad);
