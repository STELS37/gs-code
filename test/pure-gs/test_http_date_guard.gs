// Pure-GS zero-libc guard for test/fixtures/native-http-date.mjs
// buf[0]=mode (0=validate_date, 1=selftest)
// buf[1]=year (1970..9999), buf[2]=month (1..12), buf[3]=day (1..dim),
// buf[4]=hour (0..23), buf[5]=min (0..59), buf[6]=sec (0..59)
fn hd_res(buf: ints, rc: int, v1: int) -> ints =
  ints_set(ints_set(buf, 0, rc), 1, v1);

fn hd_leap(y: int) -> int =
  ((y % 4 == 0 && y % 100 != 0) || y % 400 == 0) ? 1 : 0;

fn hd_dim(y: int, m: int) -> int =
  (m == 2) ? (hd_leap(y) == 1 ? 29 : 28) :
  ((m == 4 || m == 6 || m == 9 || m == 11) ? 30 : 31);

fn hd_eval(y: int, m: int, d: int, h: int, mn: int, s: int) -> int =
  (y < 1970 || y > 9999) ? 101 :
  ((m < 1 || m > 12) ? 102 :
  ((d < 1 || d > hd_dim(y, m)) ? 103 :
  ((h < 0 || h > 23) ? 104 :
  ((mn < 0 || mn > 59) ? 105 :
  ((s < 0 || s > 59) ? 106 : 0)))));

fn test_http_date_guard(buf: ints) -> ints =
  let mode = ints_get(buf, 0, -1) in
  mode == 0 ?
    (let fc = hd_eval(
       ints_get(buf, 1, 0), ints_get(buf, 2, 0), ints_get(buf, 3, 0),
       ints_get(buf, 4, -1), ints_get(buf, 5, -1), ints_get(buf, 6, -1)) in
     fc == 0 ? hd_res(buf, 0, 1001) : hd_res(buf, 1, fc)) :
  (mode == 1 ?
    (let ok = (hd_eval(2026, 12, 20, 12, 34, 56) == 0 ? 1 : 0) +
              (hd_eval(2024, 2, 29, 0, 0, 0) == 0 ? 1 : 0) +
              (hd_eval(2026, 2, 29, 0, 0, 0) == 103 ? 1 : 0) +
              (hd_eval(2026, 13, 1, 0, 0, 0) == 102 ? 1 : 0) in
     ok == 4 ? hd_res(buf, 0, 4) : hd_res(buf, 1, ok)) :
  hd_res(buf, 2, -1));
