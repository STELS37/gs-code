// Pure-GS Zero-Libc Core for /srv/projects/gs-code/src/native-collection-opt.mjs (47,019 B, io=0)
// Compiler: stack101-s3-unblock/gen4 (zero libc, static ELF64, dynamic_section=false)
// ABI: 8 non-negative u64 scalars (mode, s1..s7) -> 1 signed i64 scalar
//   mode 0: isCollectionOp(opCode 0..11) -> 0/1
//   mode 1: isCompositionRoot(opCode 0..14) -> 0/1
//   mode 2: isProducerStage(opCode, isTotal) -> 0/1
//   mode 3: isFilterAllowed(opCode, isTotal) -> 0/1
//   mode 4: equalityFoldKind(accType, bodyOp, predOp) -> 0=none, 1=all, 2=any, 3=count, 4=first
//   mode 5: planBudgetTick(work) -> work+1 or 0 if >192
//   mode 6: isLeafType(typeCode 0=int, 1=bool, 2=text, 3=other) -> 0/1
//   mode 7: demandSelect(opCode, hasBuilder, rootStream, hasCounted, isStateRec) -> 0..4
//   mode 8: affineRecurrenceAdmit(hasRecurrence, degree) -> 0/1 (degree <= 1)
fn native_collection_opt_core(
    mode:int,
    s1:int,
    s2:int,
    s3:int,
    s4:int,
    s5:int,
    s6:int,
    s7:int
) -> int =
let m0 = s1 <= 11 ? 1 : 0 in
let m1 = s1 <= 14 ? 1 : 0 in
let m2 = s1 <= 2 ? (s2 != 0 ? 1 : 0) : 0 in
let m3 = s1 == 2 ? (s2 != 0 ? 1 : 0) : 1 in
let pred_ok = s3 <= 1 ? 1 : 0 in
let m4 =
  pred_ok == 0 ? 0 :
  (s1 == 0 ? (s2 == 0 ? 1 : (s2 == 1 ? 2 : 0)) :
  (s1 == 1 ? (s2 == 2 ? 3 : (s2 == 3 ? (s3 == 0 ? 4 : 0) : 0)) : 0)) in
let m5 = (s1 + 1) > 192 ? 0 : (s1 + 1) in
let m6 = s1 <= 2 ? 1 : 0 in
let m7_builder = s2 != 0 ? (s3 == 0 ? 1 : 0) : 0 in
let m7_counted = s4 != 0 ? (s5 != 0 ? 2 : 3) : (s1 == 5 ? 0 : 4) in
let m7 = m7_builder != 0 ? 1 : m7_counted in
let m8 = s1 != 0 ? (s2 <= 1 ? 1 : 0) : 0 in
mode == 0 ? m0 :
(mode == 1 ? m1 :
(mode == 2 ? m2 :
(mode == 3 ? m3 :
(mode == 4 ? m4 :
(mode == 5 ? m5 :
(mode == 6 ? m6 :
(mode == 7 ? m7 :
(mode == 8 ? m8 : (0 - 99)))))))));
