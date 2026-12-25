// Pure-GS Zero-Libc Core for /srv/projects/gs-code/src/native-storage-lifetime.mjs (52,222 B, io=0)
// Compiler: stack101-s3-unblock/gen4 (zero libc, static ELF64, dynamic_section=false)
// ABI: 8 non-negative u64 scalars (mode, s1..s7) -> 1 signed i64 scalar
//   mode 0: intersects(a, n, b, m) -> 0/1
//   mode 1: compareSign(a, b) -> 0 (<), 1 (==), 2 (>)
//   mode 2: storageFits(offset, length, capacity) -> 0/1 (overflow-safe)
//   mode 3: aligned(n, remainder, a) -> aligned offset
//   mode 4: freeExtentPromoteDemote(sub, bySize, count) -> promoteAt/demoteAt/0/1
//   mode 5: storageBranchRequirement(largest, second) -> required slots (-1 on invalid)
//   mode 6: summarySlot(a, b, c) -> 0/1/2 (index of max)
//   mode 7: validateArenaParams(alignment, capacity, strategyCode) -> 0/1
//   mode 8: lifetimeConstants & checkTree/avlBalanced (sub=0..4)
fn native_storage_lifetime_core(
    mode:int,
    s1:int,
    s2:int,
    s3:int,
    s4:int,
    s5:int,
    s6:int,
    s7:int
) -> int =
let m0 = s1 < (s3 + s4) ? (s3 < (s1 + s2) ? 1 : 0) : 0 in
let m1 = s1 < s2 ? 0 : (s1 > s2 ? 2 : 1) in
let m2 = s1 <= s3 ? (s2 <= (s3 - s1) ? 1 : 0) : 0 in
let m3 = s2 == 0 ? s1 : (s1 + (s3 - s2)) in
let promote_at = s2 != 0 ? 1024 : 4096 in
let demote_at = s2 != 0 ? 256 : 1024 in
let m4 =
  s1 == 0 ? promote_at :
  (s1 == 1 ? demote_at :
  (s1 == 2 ? (s3 >= promote_at ? 1 : 0) :
  (s1 == 3 ? (s3 <= demote_at ? 1 : 0) : (0 - 2)))) in
let m5 = s2 > s1 ? (0 - 1) : (s1 == s2 ? (s1 + 1) : s1) in
let m6 =
  s1 >= s2 ? (s1 >= s3 ? 0 : 2) : (s2 >= s3 ? 1 : 2) in
let m7 =
  s1 > 0 ? (s3 <= 1 ? 1 : 0) : 0 in
let m8_tree = s2 > (s3 * 32 * (1 + s4)) ? 1 : 0 in
let m8_bal = s2 >= 1 ? (s2 <= 3 ? 1 : 0) : 0 in
let m8 =
  s1 == 0 ? 8 :
  (s1 == 1 ? 4294967296 :
  (s1 == 2 ? 4 :
  (s1 == 3 ? m8_tree :
  (s1 == 4 ? m8_bal : (0 - 2))))) in
mode == 0 ? m0 :
(mode == 1 ? m1 :
(mode == 2 ? m2 :
(mode == 3 ? m3 :
(mode == 4 ? m4 :
(mode == 5 ? m5 :
(mode == 6 ? m6 :
(mode == 7 ? m7 :
(mode == 8 ? m8 : (0 - 99)))))))));
