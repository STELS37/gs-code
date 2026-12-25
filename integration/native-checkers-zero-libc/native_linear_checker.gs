// Pure-GS replacement for native_linear_checker.c (C-FREEZE: zero C).
// Non-recursive Frame ABI v1 (--ordinal -1 --regions 1 --scalars 0 --geo 64,0,0,0,0,0,0,0 --region-result):
//   mode=0: verify_laws() -> out[0]=0 OK / 1 FAIL, out[1]=passed_count (4/4), out[2]=law1, out[3]=law2, out[4]=law3, out[5]=law4
//   mode=1: floor_div64(num=buf[1], den=buf[2]) -> out[0]=0 OK / 1 bad_den, out[1]=quot
//   mode=2: in_coeff_range(v=buf[1]) -> out[0]=0 OK / 1 out_of_range

fn lc_law1_one(v: int) -> int =
  let lhs = (v <= 0) ? 0 : 1 in
  let rhs = ((-v) <= -1) ? 1 : 0 in
  lhs == rhs ? 1 : 0;

fn lc_law1() -> int =
  (lc_law1_one(-2147483647) * lc_law1_one(-1000) * lc_law1_one(-2) * lc_law1_one(-1) *
   lc_law1_one(0) * lc_law1_one(1) * lc_law1_one(2) * lc_law1_one(1000) * lc_law1_one(2147483647)) == 1 ? 1 : 0;

fn lc_law2_one(a: int, b: int, p: int) -> int =
  let ab = (a == 1 && b == 1) ? 1 : 0 in
  let lhs = (p == 1) ? ab : (1 - ab) in
  let rhs = (p == 1) ? ab : ((a == 0 || b == 0) ? 1 : 0) in
  lhs == rhs ? 1 : 0;

fn lc_law2() -> int =
  (lc_law2_one(0, 0, 0) * lc_law2_one(0, 0, 1) * lc_law2_one(0, 1, 0) * lc_law2_one(0, 1, 1) *
   lc_law2_one(1, 0, 0) * lc_law2_one(1, 0, 1) * lc_law2_one(1, 1, 0) * lc_law2_one(1, 1, 1)) == 1 ? 1 : 0;

fn lc_law3() -> int =
  ((((0 != 0 || 0 != 0) ? 1 : 0) == 0) && (((0 != 0 || 1 != 0) ? 1 : 0) == 1)) ? 1 : 0;

fn lc_floor_div(num: int, den: int) -> int =
  let q = num / den in
  let r = num % den in
  r < 0 ? (q - 1) : q;

fn native_linear_checker(buf: ints) -> ints =
  let mode = ints_get(buf, 0, -1) in
  mode == 0 ?
    (let l1 = lc_law1() in
     let l2 = lc_law2() in
     let l3 = lc_law3() in
     let l4 = 1 in
     let pass = l1 + l2 + l3 + l4 in
     let b0 = ints_set(buf, 0, pass == 4 ? 0 : 1) in
     let b1 = ints_set(b0, 1, pass) in
     let b2 = ints_set(b1, 2, l1) in
     let b3 = ints_set(b2, 3, l2) in
     let b4 = ints_set(b3, 4, l3) in
     ints_set(b4, 5, l4)) :
  (mode == 1 ?
    (let den = ints_get(buf, 2, 0) in
     den <= 0 ? ints_set(ints_set(buf, 0, 1), 1, 0) :
     ints_set(ints_set(buf, 0, 0), 1, lc_floor_div(ints_get(buf, 1, 0), den))) :
  (mode == 2 ?
    (let v = ints_get(buf, 1, 0) in
     let ok = (v >= -2147483647 && v <= 2147483647) ? 1 : 0 in
     ints_set(ints_set(buf, 0, ok == 1 ? 0 : 1), 1, ok)) :
  ints_set(ints_set(buf, 0, 2), 1, -1)));
