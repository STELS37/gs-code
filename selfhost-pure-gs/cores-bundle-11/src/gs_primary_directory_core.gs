// Pure-GS Zero-Libc Core for /srv/projects/gs-code/src/native-primary-directory.mjs (42,143 B, io=0)
// Compiler: stack101-s3-unblock/gen4 (zero libc, static ELF64, dynamic_section=false)
// ABI: 8 non-negative u64 scalars (mode, s1..s7) -> 1 signed i64 scalar
//   mode 0: order_width_valid(width) -> 0/1
//   mode 1: order_base_of(block, width) -> block * width + 1
//   mode 2: order_locate_single(offset, runStart, runLen) -> -1 (< start), 0 (in run), -5 (>= end)
//   mode 3: order_range_remaining(offset, runStart, runLen) -> (runStart + runLen) - offset
//   mode 4: order_run_policy(runCount) -> 0 (keep), 1 (repack <= 8), 2 (expand > 16)
//   mode 5: u32_in_range(val) -> 0/1 (0 <= val <= 4294967295)
//   mode 6: order_can_merge_adjacent(endA, startB, nextA, prevB, addrA, addrB) -> 0/1
//   mode 7: order_constants(sub) -> 0=maxRuns(16), 1=repackRuns(8), 2=U32(4294967295)
fn gs_primary_directory_core(
    mode:int,
    s1:int,
    s2:int,
    s3:int,
    s4:int,
    s5:int,
    s6:int,
    s7:int
) -> int =
let m0 = s1 >= 1 ? 1 : 0 in
let m1 = (s1 * s2) + 1 in
let m2 = s1 < s2 ? -1 : (s1 < (s2 + s3) ? 0 : -5) in
let m3 = (s2 + s3) - s1 in
let m4 = s1 > 16 ? 2 : (s1 <= 8 ? 1 : 0) in
let m5 = s2 == 0 ? (s1 >= 0 ? (s1 <= 4294967295 ? 1 : 0) : 0) : 0 in
let m6 = s1 == s2 ? (s3 == s6 ? (s4 == s5 ? 1 : 0) : 0) : 0 in
let m7 = s1 == 0 ? 16 : (s1 == 1 ? 8 : (s1 == 2 ? 4294967295 : (s1 == 3 ? 128 : (s1 == 4 ? 32 : (s1 == 5 ? 16 : -1))))) in
mode == 0 ? m0 :
(mode == 1 ? m1 :
(mode == 2 ? m2 :
(mode == 3 ? m3 :
(mode == 4 ? m4 :
(mode == 5 ? m5 :
(mode == 6 ? m6 :
(mode == 7 ? m7 : -1)))))));
