// Pure-GS Zero-Libc Core for /srv/projects/gs-code/src/native-computation.mjs (46,989 B, io=0)
// Compiler: stack101-s3-unblock/gen4 (zero libc, static ELF64, dynamic_section=false)
// ABI: 8 non-negative u64 scalars (mode, s1..s7) -> 1 signed i64 scalar
//   mode 0: prefer_implementation(candCost, candOps, knownCost, knownOps) -> 0/1
//   mode 1: arithmetic_cost(p0, p1, p2, p3) -> (p0 + p2) + (p1 + p3) * 3
//   mode 2: project_bool_op(op, a, b, allArith) -> 0/1
//   mode 3: project_int_op(op, a, b) -> projected ring value (var=3, inv=7, neg, add, sub, mul, default=11+a+b)
//   mode 4: forwards_gate(isCall, argLen, paramLen, allVarsMatch) -> 0/1
//   mode 5: call_sharing_gate(hasPlan, depCount, isArith, isTotal, allSimple, groupLen) -> 0/1
//   mode 6: memo_budget_ok(usedBytes, addBytes, maxMemoBytes) -> 0/1 (overflow-safe)
//   mode 7: implementation_alias_needed(bucketRepeated, isForward, isBestSelf) -> 0/1
fn gs_computation_core(
    mode:int,
    s1:int,
    s2:int,
    s3:int,
    s4:int,
    s5:int,
    s6:int,
    s7:int
) -> int =
let m0 = s1 < s3 ? 1 : (s1 == s3 ? (s2 < s4 ? 1 : 0) : 0) in
let m1 = (s1 + s3) + ((s2 + s4) * 3) in
let b2 = s2 != 0 ? 1 : 0 in
let b3 = s3 != 0 ? 1 : 0 in
let m2 =
  s1 == 0 ? b2 :
  (s1 == 1 ? (b2 != 0 ? b3 : 0) :
  (s1 == 2 ? (b2 != 0 ? 1 : b3) :
  (s1 == 3 ? (b2 == 0 ? 1 : 0) :
  (s1 == 4 ? (b2 == b3 ? 1 : 0) :
  (s1 == 5 ? (b2 != b3 ? 1 : 0) :
  (s1 == 6 ? (s4 != 0 ? 0 : 1) : 1)))))) in
let m3 =
  s1 == 0 ? 3 :
  (s1 == 1 ? 7 :
  (s1 == 2 ? (0 - s2) :
  (s1 == 3 ? (s2 + s3) :
  (s1 == 4 ? (s2 - s3) :
  (s1 == 5 ? (s2 * s3) :
  (s1 == 6 ? ((11 + s2) + s3) : 0)))))) in
let m4 = s1 != 0 ? (s2 == s3 ? (s4 != 0 ? 1 : 0) : 0) : 0 in
let m5 =
  s1 != 0 ? (s2 > 0 ? (s3 == 0 ? (s4 != 0 ? (s5 != 0 ? (s6 > 1 ? 1 : 0) : 0) : 0) : 0) : 0) : 0 in
let m6 = s1 <= s3 ? (s2 <= (s3 - s1) ? 1 : 0) : 0 in
let m7 = s1 != 0 ? (s2 == 0 ? (s3 == 0 ? 1 : 0) : 0) : 0 in
mode == 0 ? m0 :
(mode == 1 ? m1 :
(mode == 2 ? m2 :
(mode == 3 ? m3 :
(mode == 4 ? m4 :
(mode == 5 ? m5 :
(mode == 6 ? m6 :
(mode == 7 ? m7 : -1)))))));
