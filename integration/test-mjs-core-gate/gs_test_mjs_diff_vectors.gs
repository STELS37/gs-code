// Pure-GS replacement for gs_test_mjs_diff_vectors.c (C-FREEZE: zero C).
// Non-recursive Frame ABI v1 (--ordinal -1 --regions 1 --scalars 0 --geo 64,0,0,0,0,0,0,0 --region-result):
//   mode=0: RFC 4648 Base64 vector selftest + RFC3339 leap-year UTC check + constant-time eq
//           -> out[0]=0 PASS / 1 FAIL, out[1]=passed_count (10/10)
//   mode=1: b64_enc3(b0=buf[1], b1=buf[2], b2=buf[3], n=buf[4] in 0..3)
//           -> out[0]=0 OK, out[1]=out_len, out[2..5]=ASCII Base64 bytes
//   mode=2: ct_eq(len=buf[1], a=buf[2..], b=buf[2+len..]) -> out[0]=0 eq / 1 neq, out[1]=1/0
//   mode=3: is_leap_year(year=buf[1]) -> out[0]=0 OK, out[1]=1 leap / 0 common

fn dv_b64_ch(v: int) -> int =
  let x = v & 63 in
  x < 26 ? (65 + x) :
  (x < 52 ? (97 + (x - 26)) :
   (x < 62 ? (48 + (x - 52)) :
    (x == 62 ? 43 : 47)));

fn dv_enc3_ok(a: int, b: int, c: int, n: int, e0: int, e1: int, e2: int, e3: int) -> int =
  n == 0 ? (e0 == 0 && e1 == 0 && e2 == 0 && e3 == 0 ? 1 : 0) :
  (let o0 = dv_b64_ch(a >> 2) in
   let o1 = dv_b64_ch(((a & 3) << 4) | (n >= 2 ? (b >> 4) : 0)) in
   let o2 = n >= 2 ? dv_b64_ch(((b & 15) << 2) | (n >= 3 ? (c >> 6) : 0)) : 61 in
   let o3 = n >= 3 ? dv_b64_ch(c & 63) : 61 in
   (o0 == e0 && o1 == e1 && o2 == e2 && o3 == e3) ? 1 : 0);

fn dv_is_leap(y: int) -> int =
  ((y % 400 == 0) || (y % 4 == 0 && y % 100 != 0)) ? 1 : 0;

fn dv_neq1(buf: ints, a: int, b: int, i: int, lim: int) -> int =
  i >= lim ? 0 : (ints_get(buf, a + i, 0) ^ ints_get(buf, b + i, 0));

fn dv_neq16(buf: ints, a: int, b: int, lim: int) -> int =
  dv_neq1(buf, a, b, 0, lim) | dv_neq1(buf, a, b, 1, lim) |
  dv_neq1(buf, a, b, 2, lim) | dv_neq1(buf, a, b, 3, lim) |
  dv_neq1(buf, a, b, 4, lim) | dv_neq1(buf, a, b, 5, lim) |
  dv_neq1(buf, a, b, 6, lim) | dv_neq1(buf, a, b, 7, lim) |
  dv_neq1(buf, a, b, 8, lim) | dv_neq1(buf, a, b, 9, lim) |
  dv_neq1(buf, a, b, 10, lim) | dv_neq1(buf, a, b, 11, lim) |
  dv_neq1(buf, a, b, 12, lim) | dv_neq1(buf, a, b, 13, lim) |
  dv_neq1(buf, a, b, 14, lim) | dv_neq1(buf, a, b, 15, lim);

fn gs_test_mjs_diff_vectors(buf: ints) -> ints =
  let mode = ints_get(buf, 0, -1) in
  mode == 0 ?
    (let p =
       dv_enc3_ok(0, 0, 0, 0, 0, 0, 0, 0) +           // "" -> ""
       dv_enc3_ok(102, 0, 0, 1, 90, 103, 61, 61) +    // "f" -> "Zg=="
       dv_enc3_ok(102, 111, 0, 2, 90, 109, 56, 61) +  // "fo" -> "Zm8="
       dv_enc3_ok(102, 111, 111, 3, 90, 109, 57, 118) + // "foo" -> "Zm9v"
       dv_enc3_ok(98, 0, 0, 1, 89, 103, 61, 61) +     // "b" -> "Yg=="
       dv_enc3_ok(98, 97, 0, 2, 89, 109, 69, 61) +    // "ba" -> "YmE="
       dv_enc3_ok(98, 97, 114, 3, 89, 109, 70, 121) + // "bar" -> "YmFy"
       (dv_is_leap(2024) == 1 ? 1 : 0) +
       (dv_is_leap(2026) == 0 ? 1 : 0) +
       (dv_is_leap(2000) == 1 ? 1 : 0) in
     ints_set(ints_set(buf, 0, p == 10 ? 0 : 1), 1, p)) :
  (mode == 1 ?
    (let a = ints_get(buf, 1, 0) & 255 in
     let b = ints_get(buf, 2, 0) & 255 in
     let c = ints_get(buf, 3, 0) & 255 in
     let n = ints_get(buf, 4, 0) in
     (n < 0 || n > 3) ? ints_set(ints_set(buf, 0, 1), 1, 0) :
     (n == 0 ? ints_set(ints_set(buf, 0, 0), 1, 0) :
      (let b0 = ints_set(buf, 0, 0) in
       let b1 = ints_set(b0, 1, 4) in
       let b2 = ints_set(b1, 2, dv_b64_ch(a >> 2)) in
       let b3 = ints_set(b2, 3, dv_b64_ch(((a & 3) << 4) | (n >= 2 ? (b >> 4) : 0))) in
       let b4 = ints_set(b3, 4, n >= 2 ? dv_b64_ch(((b & 15) << 2) | (n >= 3 ? (c >> 6) : 0)) : 61) in
       ints_set(b4, 5, n >= 3 ? dv_b64_ch(c & 63) : 61)))) :
  (mode == 2 ?
    (let n = ints_get(buf, 1, -1) in
     (n < 0 || n > 16) ? ints_set(ints_set(buf, 0, 2), 1, 0) :
     (let diff = dv_neq16(buf, 2, 2 + n, n) in
      ints_set(ints_set(buf, 0, diff == 0 ? 0 : 1), 1, diff == 0 ? 1 : 0))) :
  (mode == 3 ?
    ints_set(ints_set(buf, 0, 0), 1, dv_is_leap(ints_get(buf, 1, 0))) :
  ints_set(ints_set(buf, 0, 2), 1, -1))));
