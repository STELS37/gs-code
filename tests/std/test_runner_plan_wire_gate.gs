// tests/std/test_runner_plan_wire_gate.gs — Self-test gate for std/test_runner_plan_wire.gs
import "std/test_runner_plan_wire.gs"

/// Populate 8 deterministic compact test records into recs buffer.
effect(mmap)
fn trp1g_seed_recs(recs: int) -> int =
  let _0 = trp1_rec_write(recs, 0, 101, 50,  1,  1) in
  let _1 = trp1_rec_write(recs, 1, 102, 80,  3,  1) in
  let _2 = trp1_rec_write(recs, 2, 103, 120, 5,  2) in
  let _3 = trp1_rec_write(recs, 3, 104, 200, 17, 2) in
  let _4 = trp1_rec_write(recs, 4, 105, 40,  1,  3) in
  let _5 = trp1_rec_write(recs, 5, 106, 60,  3,  4) in
  let _6 = trp1_rec_write(recs, 6, 107, 90,  5,  1) in
  let _7 = trp1_rec_write(recs, 7, 108, 30,  2,  2) in
  8;

/// Verify shard assignment determinism, bounds, and stability across calls.
effect(mmap)
fn trp1g_t1(recs: int, n: int) -> int =
  let s0a = trp1_shard_of(101, 4) in
  let s0b = trp1_shard_of(101, 4) in
  let s1  = trp1_shard_of(102, 4) in
  let s2  = trp1_shard_of(103, 1) in
  let s3  = trp1_shard_of(104, 0) in
  (s0a == s0b && s0a >= 0 && s0a < 4 && s1 >= 0 && s1 < 4 && s2 == 0 && s3 == 0) ? 1 : 0;

/// Verify tag and changed-path filtering counts and cost totals.
effect(mmap)
fn trp1g_t2(recs: int, n: int) -> int =
  let fp_all   = trp1_pack_filter(0, 0, 0) in
  let fp_noslo = trp1_pack_filter(1, 16, 0) in
  let fp_path1 = trp1_pack_filter(0, 16, 1) in
  let c_all = trp1_count_selected(recs, n, fp_all) in
  let c_ns  = trp1_count_selected(recs, n, fp_noslo) in
  let c_p1  = trp1_count_selected(recs, n, fp_path1) in
  let m_all = trp1_total_cost(recs, n, fp_all) in
  let m_ns  = trp1_total_cost(recs, n, fp_noslo) in
  (c_all == 8 && m_all == 670 && c_ns == 6 && m_ns == 440 && c_p1 == 4) ? 1 : 0;

/// Verify wave batching with max_workers=2 over all 6 non-slow unit tests.
effect(mmap)
fn trp1g_t3(recs: int, out: int, n: int) -> int =
  let fp = trp1_pack_filter(1, 16, 0) in
  let sw = trp1_pack_sw(0, 0, 2) in
  let r  = trp1_plan_build(recs, n, fp, sw, out) in
  let cnt = trp1_plan_count(r) in
  let wv  = trp1_plan_waves(r) in
  (cnt == 6 && wv == 3 &&
   trp1_entry_id(out, 0) == 101 && trp1_entry_wave(out, 0) == 0 &&
   trp1_entry_id(out, 1) == 102 && trp1_entry_wave(out, 1) == 0 &&
   trp1_entry_id(out, 2) == 103 && trp1_entry_wave(out, 2) == 1 &&
   trp1_entry_id(out, 3) == 105 && trp1_entry_wave(out, 3) == 1 &&
   trp1_entry_id(out, 4) == 106 && trp1_entry_wave(out, 4) == 2 &&
   trp1_entry_id(out, 5) == 107 && trp1_entry_wave(out, 5) == 2) ? 1 : 0;

/// Verify 2-shard partition is disjoint and complete (counts and costs sum to total).
effect(mmap)
fn trp1g_t4(recs: int, out: int, n: int) -> int =
  let fp = trp1_pack_filter(0, 0, 0) in
  let sw0 = trp1_pack_sw(0, 2, 2) in
  let sw1 = trp1_pack_sw(1, 2, 2) in
  let r0 = trp1_plan_build(recs, n, fp, sw0, out) in
  let r1 = trp1_plan_build(recs, n, fp, sw1, out + 128) in
  let c0 = trp1_shard_cost_sum(recs, n, fp, sw0) in
  let c1 = trp1_shard_cost_sum(recs, n, fp, sw1) in
  (trp1_plan_count(r0) + trp1_plan_count(r1) == 8 && c0 + c1 == 670) ? 1 : 0;

/// Run all test-runner planner self-tests and return 0 on full pass.
effect(mmap)
fn main() -> int =
  let page = sys_mmap_rw(4096) in
  let recs = page in
  let out  = page + 1024 in
  let n = trp1g_seed_recs(recs) in
  let t1 = trp1g_t1(recs, n) in
  let t2 = trp1g_t2(recs, n) in
  let t3 = trp1g_t3(recs, out, n) in
  let t4 = trp1g_t4(recs, out, n) in
  (t1 == 1 && t2 == 1 && t3 == 1 && t4 == 1) ? 0 : 1;
