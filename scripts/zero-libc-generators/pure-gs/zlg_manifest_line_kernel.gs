// Pure-GS Zero-Libc SHA256SUMS Line Format Validator (C-FREEZE: zero C).
// Non-recursive mirror of manifest line checks across 259/260 scripts/zero-libc-generators/*.c.
// Input:  buf[0]=hex_len, [1]=sep0, [2]=sep1, [3]=path_len, [4..3+path_len]=path bytes, [60]=hex_valid.
// Output: buf[0]=ok(1/0), buf[1]=err_mask (1=hex_len, 2=sep, 4=hex_invalid, 8=path_len, 16=unsafe_relpath).

fn ml_dd(buf: ints, len: int, i: int) -> int =
  (i >= len) ? 0 : (
    let c = ints_get(buf, 4 + i, 0) in
    (c == 46 && i + 1 < len && ints_get(buf, 5 + i, 0) == 46) ? (
      let left_ok = (i == 0 || ints_get(buf, 3 + i, 0) == 47) ? 1 : 0 in
      let right_ok = (i + 2 == len || ints_get(buf, 6 + i, 0) == 47) ? 1 : 0 in
      (left_ok == 1 && right_ok == 1) ? 1 : 0
    ) : 0
  );

fn ml_step(buf: ints, len: int, i: int, f: int) -> int =
  (i >= len) ? f : (
    let c = ints_get(buf, 4 + i, 0) in
    let bad = (c == 0 || c == 92 || ml_dd(buf, len, i) == 1) ? 1 : 0 in
    f | bad
  );

fn ml_4(buf: ints, len: int, i: int, f: int) -> int =
  ml_step(buf, len, i + 3, ml_step(buf, len, i + 2, ml_step(buf, len, i + 1, ml_step(buf, len, i, f))));

fn ml_16(buf: ints, len: int, i: int, f: int) -> int =
  ml_4(buf, len, i + 12, ml_4(buf, len, i + 8, ml_4(buf, len, i + 4, ml_4(buf, len, i, f))));

fn ml_56(buf: ints, len: int, f: int) -> int =
  ml_16(buf, len, 40, ml_16(buf, len, 24, ml_16(buf, len, 8, ml_4(buf, len, 4, ml_4(buf, len, 0, f)))));

fn zlg_manifest_line_kernel(buf: ints) -> ints =
  let m0 = (ints_get(buf, 0, 0) != 64) ? 1 : 0 in
  let s0 = ints_get(buf, 1, 0) in
  let s1 = ints_get(buf, 2, 0) in
  let m1 = (s0 != 32 || (s1 != 32 && s1 != 42)) ? 2 : 0 in
  let m2 = (ints_get(buf, 60, 0) != 1) ? 4 : 0 in
  let plen = ints_get(buf, 3, 0) in
  let m3 = (plen <= 0 || plen > 56) ? 8 : 0 in
  let m4 = (m3 != 0) ? 0 : (
    let lead = (ints_get(buf, 4, 0) == 47) ? 1 : 0 in
    (ml_56(buf, plen, lead) != 0) ? 16 : 0
  ) in
  let mask = m0 | m1 | m2 | m3 | m4 in
  let ok = (mask == 0) ? 1 : 0 in
  ints_set(ints_set(buf, 0, ok), 1, mask);
