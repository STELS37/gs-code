// Pure-GS Zero-Libc Integration Guard Safety Kernel (C-FREEZE: zero C).
// Non-recursive mirror of native_integration_guard_checker.c.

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

fn dec_step(buf: ints, off: int, i: int, n: int, acc: int) -> int =
  (acc < 0 || i >= n) ? acc : (
    let c = ints_get(buf, off + i, 0) in
    (c < 48 || c > 57) ? (0 - 1) : (acc * 10 + (c - 48))
  );

fn dec_9(buf: ints, off: int, n: int) -> int =
  let a0 = dec_step(buf, off, 0, n, 0) in
  let a1 = dec_step(buf, off, 1, n, a0) in
  let a2 = dec_step(buf, off, 2, n, a1) in
  let a3 = dec_step(buf, off, 3, n, a2) in
  let a4 = dec_step(buf, off, 4, n, a3) in
  let a5 = dec_step(buf, off, 5, n, a4) in
  let a6 = dec_step(buf, off, 6, n, a5) in
  let a7 = dec_step(buf, off, 7, n, a6) in
  dec_step(buf, off, 8, n, a7);

fn native_integration_guard_kernel(buf: ints) -> ints =
  let mode = ints_get(buf, 0, 0) in
  (mode == 0) ? (
    let rlen = ints_get(buf, 1, 0) in
    (rlen <= 0 || rlen > 62 || ints_get(buf, 2, 0) == 47)
      ? ints_set(buf, 0, 0)
      : ints_set(buf, 0, ((rs_64(buf, 2, rlen) & 1) == 0) ? 1 : 0)
  ) : (
    (mode == 1) ? (
      let len = ints_get(buf, 1, 0) in
      (len == 4 &&
       ints_get(buf, 2, 0) == 78 &&
       ints_get(buf, 3, 0) == 79 &&
       ints_get(buf, 4, 0) == 78 &&
       ints_get(buf, 5, 0) == 69)
        ? ints_set(buf, 0, 1) : ints_set(buf, 0, 0)
    ) : (
      (mode == 2) ? (
        let len = ints_get(buf, 1, 0) in
        (len <= 0 || len > 62)
          ? ints_set(buf, 0, 0)
          : ints_set(buf, 0, hex_64(buf, 2, len))
      ) : (
        let len = ints_get(buf, 1, 0) in
        (len <= 0 || len > 9) ? ints_set(ints_set(buf, 0, 0), 1, 0) : (
          let v = dec_9(buf, 2, len) in
          (v < 0) ? ints_set(ints_set(buf, 0, 0), 1, 0)
                  : ints_set(ints_set(buf, 0, 1), 1, v)
        )
      )
    )
  );
