// Pure-GS Zero-Libc Compat Manifest Path & Hash Guard Kernel (C-FREEZE: zero C).
// Non-recursive mirror of native_compat_manifest_checker.c.

fn trim_step(buf: ints, off: int, n: int) -> int =
  (n <= 1 || ints_get(buf, off + n - 1, 0) != 47) ? n : (n - 1);

fn trim_4(buf: ints, off: int, n: int) -> int =
  trim_step(buf, off, trim_step(buf, off, trim_step(buf, off, trim_step(buf, off, n))));

fn trim_28(buf: ints, off: int, n: int) -> int =
  trim_4(buf, off, trim_4(buf, off, trim_4(buf, off, trim_4(buf, off,
    trim_4(buf, off, trim_4(buf, off, trim_4(buf, off, n)))))));

fn eq_at(buf: ints, a: int, b: int, i: int, n: int) -> int =
  (i >= n) ? 1 : ((ints_get(buf, a + i, 0) == ints_get(buf, b + i, 0)) ? 1 : 0);

fn eq_4(buf: ints, a: int, b: int, i: int, n: int) -> int =
  eq_at(buf, a, b, i, n) & eq_at(buf, a, b, i + 1, n) &
  eq_at(buf, a, b, i + 2, n) & eq_at(buf, a, b, i + 3, n);

fn eq_28(buf: ints, a: int, b: int, n: int) -> int =
  eq_4(buf, a, b, 0, n) & eq_4(buf, a, b, 4, n) & eq_4(buf, a, b, 8, n) &
  eq_4(buf, a, b, 12, n) & eq_4(buf, a, b, 16, n) & eq_4(buf, a, b, 20, n) &
  eq_4(buf, a, b, 24, n);

// Packed relpath state: bit0=bad, bits1..2=dots(0..3), bits3..9=slen(0..63)
fn pack_rs(bad: int, dots: int, sl: int) -> int = bad + dots * 2 + sl * 8;

fn rs_step(buf: ints, off: int, n: int, i: int, st: int) -> int =
  let bad = st & 1 in
  (bad != 0 || i > n) ? st : (
    let dots = (st / 2) & 3 in
    let sl = (st / 8) & 127 in
    let c = (i < n) ? ints_get(buf, off + i, 0) : 47 in
    (c == 47) ? (
      (sl == 0 || (sl == 1 && dots == 1) || (sl == 2 && dots == 2))
        ? pack_rs(1, 0, 0)
        : pack_rs(0, 0, 0)
    ) : (
      let nd = (c == 46) ? ((dots < 3) ? (dots + 1) : 3) : dots in
      pack_rs(0, nd, sl + 1)
    )
  );

fn rs_4(buf: ints, off: int, n: int, i: int, st: int) -> int =
  rs_step(buf, off, n, i + 3, rs_step(buf, off, n, i + 2,
    rs_step(buf, off, n, i + 1, rs_step(buf, off, n, i, st))));

fn rs_16(buf: ints, off: int, n: int, i: int, st: int) -> int =
  rs_4(buf, off, n, i + 12, rs_4(buf, off, n, i + 8,
    rs_4(buf, off, n, i + 4, rs_4(buf, off, n, i, st))));

fn rs_64(buf: ints, off: int, n: int) -> int =
  rs_16(buf, off, n, 48, rs_16(buf, off, n, 32,
    rs_16(buf, off, n, 16, rs_16(buf, off, n, 0, 0))));

fn hex_at(buf: ints, off: int, i: int, n: int) -> int =
  (i >= n) ? 1 : (
    let c = ints_get(buf, off + i, 0) in
    ((c >= 48 && c <= 57) || (c >= 97 && c <= 102)) ? 1 : 0
  );

fn hex_4(buf: ints, off: int, i: int, n: int) -> int =
  hex_at(buf, off, i, n) & hex_at(buf, off, i + 1, n) &
  hex_at(buf, off, i + 2, n) & hex_at(buf, off, i + 3, n);

fn hex_16(buf: ints, off: int, i: int, n: int) -> int =
  hex_4(buf, off, i, n) & hex_4(buf, off, i + 4, n) &
  hex_4(buf, off, i + 8, n) & hex_4(buf, off, i + 12, n);

fn hex_64(buf: ints, off: int, n: int) -> int =
  hex_16(buf, off, 0, n) & hex_16(buf, off, 16, n) &
  hex_16(buf, off, 32, n) & hex_16(buf, off, 48, n);

fn native_compat_manifest_kernel(buf: ints) -> ints =
  let mode = ints_get(buf, 0, 0) in
  (mode == 0) ? (
    let clen0 = ints_get(buf, 1, 0) in
    let blen0 = ints_get(buf, 2, 0) in
    (clen0 < 1 || blen0 < 1 || clen0 > 28 || blen0 > 28) ? ints_set(buf, 0, 0) : (
      let clen = trim_28(buf, 3, clen0) in
      let blen = trim_28(buf, 33, blen0) in
      let same = (clen == blen && eq_28(buf, 3, 33, blen) == 1) ? 1 : 0 in
      let root = (blen == 1 && ints_get(buf, 33, 0) == 47) ? 1 : 0 in
      let under = (clen > blen && eq_28(buf, 3, 33, blen) == 1 && ints_get(buf, 3 + blen, 0) == 47) ? 1 : 0 in
      ints_set(buf, 0, (same == 1 || root == 1 || under == 1) ? 1 : 0)
    )
  ) : (
    (mode == 1) ? (
      let rlen = ints_get(buf, 1, 0) in
      (rlen <= 0 || rlen > 62 || ints_get(buf, 2, 0) == 47)
        ? ints_set(buf, 0, 0)
        : ints_set(buf, 0, ((rs_64(buf, 2, rlen) & 1) == 0) ? 1 : 0)
    ) : (
      let len = ints_get(buf, 1, 0) in
      (len <= 0 || len > 62)
        ? ints_set(buf, 0, 0)
        : ints_set(buf, 0, hex_64(buf, 2, len))
    )
  );
