// Pure-GS Zero-Libc Core for /srv/projects/gs-code/src/native-program-index.mjs (110,310 B)
// Compiler: stack101-s3-unblock/gen4 (zero libc, static ELF64, dynamic_section=false)
// ABI: 8 non-negative u64 scalars (mode, s1..s7) -> 1 signed i64 scalar
//   mode 0: nativeObjectOrdinal(pos) [s1=is_neg(0/1), s2=magnitude]
//   mode 1: nativeRecoveredLocation(ordinal) [s1=ordinal >= 0] -> -ordinal - 1
//   mode 2: batchRadix(length) for 1..262144
//   mode 3: pageOf(n) [s1=0], offsetOf(n) [s1=1] [s2=is_neg, s3=magnitude, 0..1048575]
//   mode 4: slotFor(word, len) [s1=0, pow2], advance(slot, len) [s1=1], shouldGrow(size, len) [s1=2]
//   mode 5: validTupleWidth(w) [s1=0], nextCellBytes(cur, maxVal) [s1=1], validTupleCell(is_neg, mag) [s1=2]
//   mode 6: locationSetTransition(ordinal, hasLocal, localOrd, hasPrior, priorOrd, nextSize) -> 0/1/2/3
//   mode 7: appendSharedGate(hasShared, count, localSize, sharedSize, sharedCount) -> 0/1
//   mode 8: sharedCodecConstants & bounds (s1=0..7)
fn native_program_index_core(
    mode:int,
    s1:int,
    s2:int,
    s3:int,
    s4:int,
    s5:int,
    s6:int,
    s7:int
) -> int =
let m0 = s1 != 0 ? (s2 - 1) : s2 in
let m1 = 0 - s1 - 1 in
let m2 =
  s1 <= 1 ? 1 :
  (s1 <= 2 ? 2 :
  (s1 <= 4 ? 4 :
  (s1 <= 8 ? 8 :
  (s1 <= 16 ? 16 :
  (s1 <= 32 ? 32 :
  (s1 <= 64 ? 64 :
  (s1 <= 128 ? 128 :
  (s1 <= 256 ? 256 :
  (s1 <= 512 ? 512 :
  (s1 <= 1024 ? 1024 :
  (s1 <= 2048 ? 2048 :
  (s1 <= 4096 ? 4096 :
  (s1 <= 8192 ? 8192 :
  (s1 <= 16384 ? 16384 :
  (s1 <= 32768 ? 32768 :
  (s1 <= 65536 ? 65536 :
  (s1 <= 131072 ? 131072 :
  (s1 <= 262144 ? 262144 : 0)))))))))))))))))) in
let r0 = s3 in
let b7 = r0 >= 524288 ? 128 : 0 in
let r1 = r0 - (r0 >= 524288 ? 524288 : 0) in
let b6 = r1 >= 262144 ? 64 : 0 in
let r2 = r1 - (r1 >= 262144 ? 262144 : 0) in
let b5 = r2 >= 131072 ? 32 : 0 in
let r3 = r2 - (r2 >= 131072 ? 131072 : 0) in
let b4 = r3 >= 65536 ? 16 : 0 in
let r4 = r3 - (r3 >= 65536 ? 65536 : 0) in
let b3 = r4 >= 32768 ? 8 : 0 in
let r5 = r4 - (r4 >= 32768 ? 32768 : 0) in
let b2 = r5 >= 16384 ? 4 : 0 in
let r6 = r5 - (r5 >= 16384 ? 16384 : 0) in
let b1 = r6 >= 8192 ? 2 : 0 in
let r7 = r6 - (r6 >= 8192 ? 8192 : 0) in
let b0 = r7 >= 4096 ? 1 : 0 in
let rem = r7 - (r7 >= 4096 ? 4096 : 0) in
let m3_page = s2 != 0 ? (0 - 1) : (b7 + b6 + b5 + b4 + b3 + b2 + b1 + b0) in
let m3_off = s2 != 0 ? (0 - 1) : (rem * 32) in
let m3 = s1 == 0 ? m3_page : (s1 == 1 ? m3_off : (0 - 2)) in
let m4_slot = s3 <= 0 ? (0 - 1) : u32_and(s2, s3 - 1) in
let m4_adv = s3 <= 0 ? (0 - 1) : (s2 + 1 == s3 ? 0 : s2 + 1) in
let m4_grow = ((s2 + 1) * 4) > (s3 * 3) ? 1 : 0 in
let m4 = s1 == 0 ? m4_slot : (s1 == 1 ? m4_adv : (s1 == 2 ? m4_grow : (0 - 2))) in
let m5_w = s2 >= 1 ? (s2 <= 16 ? 1 : 0) : 0 in
let m5_cb = s3 > 2147483647 ? 8 : s2 in
let m5_cell = s2 != 0 ? (s3 <= 1 ? 1 : 0) : 1 in
let m5 = s1 == 0 ? m5_w : (s1 == 1 ? m5_cb : (s1 == 2 ? m5_cell : (0 - 2))) in
let m6 =
  s2 != 0 ? (s3 == s1 ? 1 : 0) :
  (s4 != 0 ? (s5 == s1 ? 2 : 0) :
  (s1 == s6 ? 3 : 0)) in
let m7 =
  s1 != 0 ? (s2 == 0 ? (s3 == 0 ? ((s4 + s5) <= s6 ? 1 : 0) : 0) : 0) : 0 in
let m8 =
  s1 == 0 ? 262144 :
  (s1 == 1 ? 24 :
  (s1 == 2 ? 36 :
  (s1 == 3 ? 96 :
  (s1 == 4 ? 128 :
  (s1 == 5 ? 32768 :
  (s1 == 6 ? (s2 >= s3 ? 1 : 0) :
  (s1 == 7 ? (s2 != 0 ? (0 - 1) : (24 + s3 * 36)) : (0 - 2)))))))) in
mode == 0 ? m0 :
(mode == 1 ? m1 :
(mode == 2 ? m2 :
(mode == 3 ? m3 :
(mode == 4 ? m4 :
(mode == 5 ? m5 :
(mode == 6 ? m6 :
(mode == 7 ? m7 :
(mode == 8 ? m8 : (0 - 99)))))))));
