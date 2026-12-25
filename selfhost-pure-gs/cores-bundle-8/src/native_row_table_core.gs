// Pure-GS Zero-Libc Core for /srv/projects/gs-code/src/native-row-table.mjs (49,342 B, io=0)
// Compiler: stack101-s3-unblock/gen4 (zero libc, static ELF64, dynamic_section=false)
// ABI: 8 non-negative u64 scalars (mode, s1..s7) -> 1 signed i64 scalar
//   mode 0: rootCatalogLayout(sub, n): 0=base(slot)=4+4*slot, 1=catalogBytes(tables)=(4+4*tables)*4, 2=patchLen(count)=5*count
//   mode 1: growWasmPages(curWords, needWords) -> pages to grow (0 if fits, 65536 B pages)
//   mode 2: pageCatalogCoord(sub, id): 0=blockOf(id), 1=slotOf(id), 2=at=2+2*slotOf(id) (width=32, 0..65535)
//   mode 3: pagePartialFlag(live, capacity) -> 0/1
//   mode 4: stampMatches(e0, e1, e2, w0, w1, w2) -> 0/1
//   mode 5: s32RangeCheck(is_neg, mag) -> 1 if in [-2147483648, 2147483647] else 0
//   mode 6: popcount16(w) for 0..65535 (exact bit count without shift ops)
//   mode 7: catalogHasSlot(hasRecord, recordLen, slot) -> 0/1
fn native_row_table_core(
    mode:int,
    s1:int,
    s2:int,
    s3:int,
    s4:int,
    s5:int,
    s6:int,
    s7:int
) -> int =
let m0 =
  s1 == 0 ? (4 + 4 * s2) :
  (s1 == 1 ? ((4 + 4 * s2) * 4) :
  (s1 == 2 ? (5 * s2) : (0 - 2))) in
let diff_bytes = s2 > s1 ? ((s2 - s1) * 4) : 0 in
let g0 = diff_bytes > 0 ? (diff_bytes - 1) : 0 in
let g1 = g0 - (g0 >= 16777216 ? 16777216 : 0) in
let g2 = g1 - (g1 >= 8388608 ? 8388608 : 0) in
let g3 = g2 - (g2 >= 4194304 ? 4194304 : 0) in
let g4 = g3 - (g3 >= 2097152 ? 2097152 : 0) in
let g5 = g4 - (g4 >= 1048576 ? 1048576 : 0) in
let g6 = g5 - (g5 >= 524288 ? 524288 : 0) in
let g7 = g6 - (g6 >= 262144 ? 262144 : 0) in
let g8 = g7 - (g7 >= 131072 ? 131072 : 0) in
let gp =
  (g0 >= 16777216 ? 256 : 0) + (g1 >= 8388608 ? 128 : 0) +
  (g2 >= 4194304 ? 64 : 0) + (g3 >= 2097152 ? 32 : 0) +
  (g4 >= 1048576 ? 16 : 0) + (g5 >= 524288 ? 8 : 0) +
  (g6 >= 262144 ? 4 : 0) + (g7 >= 131072 ? 2 : 0) +
  (g8 >= 65536 ? 1 : 0) in
let m1 = diff_bytes == 0 ? 0 : (1 + gp) in
let slot32 = u32_and(s2, 31) in
let q0 = s2 - slot32 in
let q1 = q0 - (q0 >= 32768 ? 32768 : 0) in
let q2 = q1 - (q1 >= 16384 ? 16384 : 0) in
let q3 = q2 - (q2 >= 8192 ? 8192 : 0) in
let q4 = q3 - (q3 >= 4096 ? 4096 : 0) in
let q5 = q4 - (q4 >= 2048 ? 2048 : 0) in
let q6 = q5 - (q5 >= 1024 ? 1024 : 0) in
let q7 = q6 - (q6 >= 512 ? 512 : 0) in
let q8 = q7 - (q7 >= 256 ? 256 : 0) in
let q9 = q8 - (q8 >= 128 ? 128 : 0) in
let q10 = q9 - (q9 >= 64 ? 64 : 0) in
let blk32 =
  (q0 >= 32768 ? 1024 : 0) + (q1 >= 16384 ? 512 : 0) +
  (q2 >= 8192 ? 256 : 0) + (q3 >= 4096 ? 128 : 0) +
  (q4 >= 2048 ? 64 : 0) + (q5 >= 1024 ? 32 : 0) +
  (q6 >= 512 ? 16 : 0) + (q7 >= 256 ? 8 : 0) +
  (q8 >= 128 ? 4 : 0) + (q9 >= 64 ? 2 : 0) +
  (q10 >= 32 ? 1 : 0) in
let m2 = s1 == 0 ? blk32 : (s1 == 1 ? slot32 : (s1 == 2 ? (2 + 2 * slot32) : (0 - 2))) in
let m3 = s1 > 0 ? (s1 < s2 ? 1 : 0) : 0 in
let m4 = s1 == s4 ? (s2 == s5 ? (s3 == s6 ? 1 : 0) : 0) : 0 in
let m5 = s1 != 0 ? (s2 <= 2147483648 ? 1 : 0) : (s2 <= 2147483647 ? 1 : 0) in
let pc_hi =
  (u32_and(s1, 32768) != 0 ? 1 : 0) + (u32_and(s1, 16384) != 0 ? 1 : 0) +
  (u32_and(s1, 8192) != 0 ? 1 : 0) + (u32_and(s1, 4096) != 0 ? 1 : 0) +
  (u32_and(s1, 2048) != 0 ? 1 : 0) + (u32_and(s1, 1024) != 0 ? 1 : 0) +
  (u32_and(s1, 512) != 0 ? 1 : 0) + (u32_and(s1, 256) != 0 ? 1 : 0) in
let pc_lo =
  (u32_and(s1, 128) != 0 ? 1 : 0) + (u32_and(s1, 64) != 0 ? 1 : 0) +
  (u32_and(s1, 32) != 0 ? 1 : 0) + (u32_and(s1, 16) != 0 ? 1 : 0) +
  (u32_and(s1, 8) != 0 ? 1 : 0) + (u32_and(s1, 4) != 0 ? 1 : 0) +
  (u32_and(s1, 2) != 0 ? 1 : 0) + (u32_and(s1, 1) != 0 ? 1 : 0) in
let m6 = pc_hi + pc_lo in
let m7 = s1 != 0 ? ((2 + 2 * s3) < s2 ? 1 : 0) : 0 in
mode == 0 ? m0 :
(mode == 1 ? m1 :
(mode == 2 ? m2 :
(mode == 3 ? m3 :
(mode == 4 ? m4 :
(mode == 5 ? m5 :
(mode == 6 ? m6 :
(mode == 7 ? m7 : (0 - 99))))))));
