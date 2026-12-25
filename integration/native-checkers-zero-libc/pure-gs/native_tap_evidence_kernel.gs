// Pure-GS Zero-Libc TAP Evidence Parser Kernel (C-FREEZE: zero C).
// Non-recursive mirror of native_tap_evidence_checker.c.

fn is_digit(c: int) -> int = (c >= 48 && c <= 57) ? 1 : 0;

fn eq_at(buf: ints, a: int, b: int, i: int, n: int) -> int =
  (i >= n) ? 1 : ((ints_get(buf, a + i, 0) == ints_get(buf, b + i, 0)) ? 1 : 0);

fn eq_4(buf: ints, a: int, b: int, i: int, n: int) -> int =
  eq_at(buf, a, b, i, n) & eq_at(buf, a, b, i + 1, n) &
  eq_at(buf, a, b, i + 2, n) & eq_at(buf, a, b, i + 3, n);

fn eq_20(buf: ints, a: int, b: int, n: int) -> int =
  eq_4(buf, a, b, 0, n) & eq_4(buf, a, b, 4, n) & eq_4(buf, a, b, 8, n) &
  eq_4(buf, a, b, 12, n) & eq_4(buf, a, b, 16, n);

fn dig_step(buf: ints, off: int, i: int, end: int, acc: int) -> int =
  (acc < 0 || i >= end) ? acc : (
    let c = ints_get(buf, off + i, 0) in
    (is_digit(c) == 0) ? (0 - 1) : (acc * 10 + (c - 48))
  );

fn dig_8(buf: ints, off: int, start: int, end: int) -> int =
  let a0 = dig_step(buf, off, start + 0, end, 0) in
  let a1 = dig_step(buf, off, start + 1, end, a0) in
  let a2 = dig_step(buf, off, start + 2, end, a1) in
  let a3 = dig_step(buf, off, start + 3, end, a2) in
  let a4 = dig_step(buf, off, start + 4, end, a3) in
  let a5 = dig_step(buf, off, start + 5, end, a4) in
  let a6 = dig_step(buf, off, start + 6, end, a5) in
  dig_step(buf, off, start + 7, end, a6);

fn dur_at(buf: ints, off: int, i: int, end: int) -> int =
  (i >= end) ? 1 : (
    let c = ints_get(buf, off + i, 0) in
    (is_digit(c) == 1 || c == 46) ? 1 : 0
  );

fn dur_4(buf: ints, off: int, i: int, end: int) -> int =
  dur_at(buf, off, i, end) & dur_at(buf, off, i + 1, end) &
  dur_at(buf, off, i + 2, end) & dur_at(buf, off, i + 3, end);

fn dur_16(buf: ints, off: int, i: int, end: int) -> int =
  dur_4(buf, off, i, end) & dur_4(buf, off, i + 4, end) &
  dur_4(buf, off, i + 8, end) & dur_4(buf, off, i + 12, end);

fn dur_48(buf: ints, off: int, end: int) -> int =
  dur_16(buf, off, 14, end) & dur_16(buf, off, 30, end) & dur_16(buf, off, 46, end);

fn match_pfx_dur(buf: ints, off: int) -> int =
  (ints_get(buf, off + 0, 0) == 35 &&
   ints_get(buf, off + 1, 0) == 32 &&
   ints_get(buf, off + 2, 0) == 100 &&
   ints_get(buf, off + 3, 0) == 117 &&
   ints_get(buf, off + 4, 0) == 114 &&
   ints_get(buf, off + 5, 0) == 97 &&
   ints_get(buf, off + 6, 0) == 116 &&
   ints_get(buf, off + 7, 0) == 105 &&
   ints_get(buf, off + 8, 0) == 111 &&
   ints_get(buf, off + 9, 0) == 110 &&
   ints_get(buf, off + 10, 0) == 95 &&
   ints_get(buf, off + 11, 0) == 109 &&
   ints_get(buf, off + 12, 0) == 115 &&
   ints_get(buf, off + 13, 0) == 32) ? 1 : 0;

fn match_pfx_not_ok(buf: ints, off: int) -> int =
  (ints_get(buf, off + 0, 0) == 110 &&
   ints_get(buf, off + 1, 0) == 111 &&
   ints_get(buf, off + 2, 0) == 116 &&
   ints_get(buf, off + 3, 0) == 32 &&
   ints_get(buf, off + 4, 0) == 111 &&
   ints_get(buf, off + 5, 0) == 107 &&
   ints_get(buf, off + 6, 0) == 32) ? 1 : 0;

fn skip_dig_step(buf: ints, off: int, len: int, i: int) -> int =
  (i >= len || is_digit(ints_get(buf, off + i, 0)) == 0) ? i : (i + 1);

fn skip_dig_8(buf: ints, off: int, len: int, i: int) -> int =
  skip_dig_step(buf, off, len, skip_dig_step(buf, off, len,
    skip_dig_step(buf, off, len, skip_dig_step(buf, off, len,
      skip_dig_step(buf, off, len, skip_dig_step(buf, off, len,
        skip_dig_step(buf, off, len, skip_dig_step(buf, off, len, i))))))));

fn contains_1(buf: ints, i: int, hlen: int, nlen: int) -> int =
  (i + nlen > hlen) ? 0 : eq_20(buf, 3 + i, 35, nlen);

fn contains_4(buf: ints, i: int, hlen: int, nlen: int) -> int =
  contains_1(buf, i, hlen, nlen) | contains_1(buf, i + 1, hlen, nlen) |
  contains_1(buf, i + 2, hlen, nlen) | contains_1(buf, i + 3, hlen, nlen);

fn contains_16(buf: ints, i: int, hlen: int, nlen: int) -> int =
  contains_4(buf, i, hlen, nlen) | contains_4(buf, i + 4, hlen, nlen) |
  contains_4(buf, i + 8, hlen, nlen) | contains_4(buf, i + 12, hlen, nlen);

fn contains_32(buf: ints, hlen: int, nlen: int) -> int =
  contains_16(buf, 0, hlen, nlen) | contains_16(buf, 16, hlen, nlen);

fn native_tap_evidence_kernel(buf: ints) -> ints =
  let mode = ints_get(buf, 0, 0) in
  (mode == 0) ? (
    let len = ints_get(buf, 1, 0) in
    let klen = ints_get(buf, 2, 0) in
    (len < 3 + klen + 1 || len > 32 || klen < 1 || klen > 20)
      ? ints_set(ints_set(buf, 0, 0), 1, 0) : (
        (ints_get(buf, 3, 0) != 35 || ints_get(buf, 4, 0) != 32 ||
         eq_20(buf, 5, 35, klen) == 0 ||
         ints_get(buf, 5 + klen, 0) != 32)
          ? ints_set(ints_set(buf, 0, 0), 1, 0) : (
            let val = dig_8(buf, 3, 3 + klen, len) in
            (val < 0) ? ints_set(ints_set(buf, 0, 0), 1, 0)
                      : ints_set(ints_set(buf, 0, 1), 1, val)
          )
      )
  ) : (
    (mode == 1) ? (
      let len = ints_get(buf, 1, 0) in
      (len <= 14 || len > 62) ? ints_set(ints_set(buf, 0, 0), 1, 0) : (
        (match_pfx_dur(buf, 2) == 1 && dur_48(buf, 2, len) == 1)
          ? ints_set(ints_set(buf, 0, 1), 1, len - 14)
          : ints_set(ints_set(buf, 0, 0), 1, 0)
      )
    ) : (
      (mode == 2) ? (
        let len = ints_get(buf, 1, 0) in
        (len < 11 || len > 62 || match_pfx_not_ok(buf, 2) == 0 || is_digit(ints_get(buf, 2 + 7, 0)) == 0)
          ? ints_set(buf, 0, 0) : (
            let i = skip_dig_8(buf, 2, len, 7) in
            (i + 3 >= len) ? ints_set(buf, 0, 0) : (
              (ints_get(buf, 2 + i, 0) == 32 && ints_get(buf, 2 + i + 1, 0) == 45 && ints_get(buf, 2 + i + 2, 0) == 32)
                ? ints_set(buf, 0, 1) : ints_set(buf, 0, 0)
            )
          )
      ) : (
        let hlen = ints_get(buf, 1, 0) in
        let nlen = ints_get(buf, 2, 0) in
        (nlen <= 0 || nlen > hlen || hlen > 32 || nlen > 20)
          ? ints_set(buf, 0, 0)
          : ints_set(buf, 0, contains_32(buf, hlen, nlen))
      )
    )
  );
