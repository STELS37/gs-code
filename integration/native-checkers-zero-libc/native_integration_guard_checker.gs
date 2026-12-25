// Pure-GS replacement for native_integration_guard_checker.c (C-FREEZE: zero C).
// Non-recursive Frame ABI v1 (--ordinal -1 --regions 1 --scalars 0 --geo 64,0,0,0,0,0,0,0 --region-result):
//   mode=0: is_safe_relpath(len=buf[1], bytes=buf[2..]) -> out[0]=0 safe / 1 unsafe
//   mode=1: is_none_token(len=buf[1], bytes=buf[2..]) -> out[0]=0 match("NONE") / 1 no
//   mode=2: is_lower_hex(len=buf[1], bytes=buf[2..]) -> out[0]=0 OK / 1 bad

fn ig_res(buf: ints, rc: int, code: int) -> ints =
  let b0 = ints_set(buf, 0, rc) in
  ints_set(b0, 1, code);

fn ig_hx1(buf: ints, i: int, end_i: int) -> int =
  (i >= end_i) ? 1 :
  (let c = ints_get(buf, i, 0) in ((c >= 48 && c <= 57) || (c >= 97 && c <= 102)) ? 1 : 0);

fn ig_hx4(buf: ints, i: int, end_i: int) -> int =
  ig_hx1(buf, i, end_i) * ig_hx1(buf, i + 1, end_i) * ig_hx1(buf, i + 2, end_i) * ig_hx1(buf, i + 3, end_i);

fn ig_hx16(buf: ints, i: int, end_i: int) -> int =
  ig_hx4(buf, i, end_i) * ig_hx4(buf, i + 4, end_i) * ig_hx4(buf, i + 8, end_i) * ig_hx4(buf, i + 12, end_i);

fn ig_hx64(buf: ints, i: int, end_i: int) -> int =
  ig_hx16(buf, i, end_i) * ig_hx16(buf, i + 16, end_i) * ig_hx16(buf, i + 32, end_i) * ig_hx16(buf, i + 48, end_i);

// Detect bad segments: "//", trailing "/", or standalone "." / ".."
fn ig_bad1(buf: ints, i: int, end_i: int) -> int =
  (i >= end_i) ? 0 :
  (let c = ints_get(buf, i, 0) in
   let prev = i == 2 ? 47 : ints_get(buf, i - 1, 0) in
   let nxt = (i + 1) >= end_i ? 47 : ints_get(buf, i + 1, 0) in
   let nxt2 = (i + 2) >= end_i ? 47 : ints_get(buf, i + 2, 0) in
   ((c == 47 && nxt == 47) ||
    (prev == 47 && c == 46 && nxt == 47) ||
    (prev == 47 && c == 46 && nxt == 46 && nxt2 == 47)) ? 1 : 0);

fn ig_bad4(buf: ints, i: int, end_i: int) -> int =
  ig_bad1(buf, i, end_i) + ig_bad1(buf, i + 1, end_i) + ig_bad1(buf, i + 2, end_i) + ig_bad1(buf, i + 3, end_i);

fn ig_bad16(buf: ints, i: int, end_i: int) -> int =
  ig_bad4(buf, i, end_i) + ig_bad4(buf, i + 4, end_i) + ig_bad4(buf, i + 8, end_i) + ig_bad4(buf, i + 12, end_i);

fn ig_bad32(buf: ints, i: int, end_i: int) -> int =
  ig_bad16(buf, i, end_i) + ig_bad16(buf, i + 16, end_i);

fn ig_safe_rel(buf: ints, n: int) -> int =
  (n <= 0 || n > 32 || ints_get(buf, 2, 0) == 47 || ints_get(buf, 1 + n, 0) == 47) ? 0 :
  (ig_bad32(buf, 2, 2 + n) == 0 ? 1 : 0);

fn native_integration_guard_checker(buf: ints) -> ints =
  let mode = ints_get(buf, 0, -1) in
  let n = ints_get(buf, 1, 0) in
  mode == 0 ?
    (let ok = ig_safe_rel(buf, n) in ig_res(buf, ok == 1 ? 0 : 1, ok)) :
  (mode == 1 ?
    (let ok = (n == 4 && ints_get(buf, 2, 0) == 78 && ints_get(buf, 3, 0) == 79 && ints_get(buf, 4, 0) == 78 && ints_get(buf, 5, 0) == 69) ? 1 : 0 in
     ig_res(buf, ok == 1 ? 0 : 1, ok)) :
  (mode == 2 ?
    (let ok = (n > 0 && n <= 62 && ig_hx64(buf, 2, 2 + n) == 1) ? 1 : 0 in
     ig_res(buf, ok == 1 ? 0 : 1, ok)) :
  ig_res(buf, 2, -1)));
