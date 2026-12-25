// Pure-GS Zero-Libc Core for /srv/projects/gs-code/src/native-language.mjs
// Compiler: stack101-s3-unblock/gen4 (zero libc, static ELF64, dynamic_section=false)
// Inputs (8 uint64 scalars: mode, s1..s7):
//   mode 0: nativeOrdinalIntervalContains(has_lo, lo, has_hi, hi, index) -> 0/1
//   mode 1: intersectNativeOrdinalIntervals lower (l_has, l_lo, r_has, r_lo, offset) -> has*1e12 + lo
//   mode 2: intersectNativeOrdinalIntervals upper (l_has, l_hi, r_has, r_hi, offset) -> has*1e12 + hi
//   mode 3: operatorRules type check (op_kind 0..10, argc, t1, t2, t3) -> type_id (1=int,2=bool,3=text,0=err)
//   mode 4: seq op gate (sub_op 0..3, is_seq, argc, t1_ok, t2_int, t3_ok) -> 0/1
//   mode 5: ordinal predicate bool ops (kind 0=not,1=and,2=or,3=if, a0, a1, a2) -> 0/1
//   mode 6: isTotalContractCallee gate (has_sig, visiting, is_self, deps_total, has_req) -> 0/1
fn native_language_core(
    mode:int,
    s1:int,
    s2:int,
    s3:int,
    s4:int,
    s5:int,
    s6:int,
    s7:int
) -> int =
let base = 1000000000000 in

let m0_lo = s1 == 0 ? 1 : (s5 >= s2 ? 1 : 0) in
let m0_hi = s3 == 0 ? 1 : (s4 >= s5 ? 1 : 0) in
let m0 = (m0_lo != 0 ? (m0_hi != 0 ? 1 : 0) : 0) in

let r_lo_adj = s4 - s5 in
let m1 =
  s1 == 0 ? (s3 == 0 ? 0 : base + r_lo_adj) :
  (s3 == 0 ? base + s2 :
  (s2 >= r_lo_adj ? base + s2 : base + r_lo_adj)) in

let r_hi_adj = s4 - s5 in
let m2 =
  s1 == 0 ? (s3 == 0 ? 0 : base + r_hi_adj) :
  (s3 == 0 ? base + s2 :
  (r_hi_adj >= s2 ? base + s2 : base + r_hi_adj)) in

let eq_t3_t4 = s4 == s5 ? (s4 != 0 ? 1 : 0) : 0 in
let m3 =
  s1 == 0 ? (s2 == 3 ? (s3 == 2 ? (eq_t3_t4 != 0 ? s4 : 0) : 0) : 0) :
  (s1 == 1 ? (s2 == 1 ? (s3 == 2 ? 2 : 0) : 0) :
  (s1 == 2 ? (s2 == 1 ? (s3 == 1 ? 1 : 0) : 0) :
  (s1 == 3 ? (s2 == 2 ? (s3 == 2 ? (s4 == 2 ? 2 : 0) : 0) : 0) :
  (s1 == 4 ? (s2 == 2 ? (s3 == s4 ? (s3 != 0 ? 2 : 0) : 0) : 0) :
  (s1 == 5 ? (s2 == 2 ? (s3 == 1 ? (s4 == 1 ? 1 : 0) : 0) : 0) :
  (s1 == 6 ? (s2 == 2 ? (s3 == 1 ? (s4 == 1 ? 2 : 0) : 0) : 0) :
  (s1 == 7 ? (s2 == 1 ? (s3 == 3 ? 1 : 0) : 0) :
  (s1 == 8 ? (s2 == 2 ? (s3 == 3 ? (s4 == 1 ? 3 : 0) : 0) : 0) :
  (s1 == 9 ? (s2 == 3 ? (s3 == 3 ? (s4 == 1 ? (s5 == 1 ? 3 : 0) : 0) : 0) : 0) :
  (s1 == 10 ? (s2 == 2 ? (s3 == 3 ? (s4 == 3 ? 3 : 0) : 0) : 0) : 0)))))))))) in

let m4 =
  s2 == 0 ? 0 :
  (s1 == 0 ? (s3 == 1 ? 1 : 0) :
  (s1 == 1 ? (s3 == 3 ? (s5 != 0 ? (s6 != 0 ? 1 : 0) : 0) : 0) :
  (s1 == 2 ? (s3 == 2 ? (s4 != 0 ? 1 : 0) : 0) :
  (s1 == 3 ? (s3 == 3 ? (s5 != 0 ? (s6 != 0 ? 1 : 0) : 0) : 0) : 0)))) in

let m5 =
  s1 == 0 ? (s2 != 0 ? 0 : 1) :
  (s1 == 1 ? (s2 != 0 ? (s3 != 0 ? 1 : 0) : 0) :
  (s1 == 2 ? (s2 != 0 ? 1 : (s3 != 0 ? 1 : 0)) :
  (s1 == 3 ? (s2 != 0 ? (s3 != 0 ? 1 : 0) : (s4 != 0 ? 1 : 0)) : 99))) in

let m6 =
  s1 == 0 ? 0 :
  (s2 != 0 ? 0 :
  (s3 != 0 ? 0 :
  (s5 != 0 ? 0 : (s4 != 0 ? 1 : 0)))) in

mode == 0 ? m0 :
(mode == 1 ? m1 :
(mode == 2 ? m2 :
(mode == 3 ? m3 :
(mode == 4 ? m4 :
(mode == 5 ? m5 :
(mode == 6 ? m6 : 99))))));
