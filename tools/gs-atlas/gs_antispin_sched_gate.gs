// Pure-GS zero-libc zero-heap strict W^X gate for:
//   - GS-ANTISPIN-PARITY-ORDER (merge_order=1, atlas_recompute_once=1)
//   - GS-ANTISPIN-AUTODETECT-SCHEDULER (detect_repeat_sig>=2, dep_order=1, ext_quarantine=1)
// Caller-owned buffers only; explicit byte-offset helpers over buf_byte/buf_set_byte.

/// Write a 32-bit little-endian integer at byte offset off and return buf.
effect(mmap)
fn gasg_put_u32(buf:int, off:int, val:int) -> int =
  let z0 = buf_set_byte(buf, off, val & 255) in
  let z1 = buf_set_byte(buf, off + 1, (val >> 8) & 255) in
  let z2 = buf_set_byte(buf, off + 2, (val >> 16) & 255) in
  let z3 = buf_set_byte(buf, off + 3, (val >> 24) & 255) in
  buf + ((z0 + z1 + z2 + z3) & 0);

/// Read a 32-bit little-endian unsigned integer at byte offset off.
effect(mmap)
fn gasg_get_u32(buf:int, off:int) -> int =
  let b0 = buf_byte(buf, off) & 255 in
  let b1 = buf_byte(buf, off + 1) & 255 in
  let b2 = buf_byte(buf, off + 2) & 255 in
  let b3 = buf_byte(buf, off + 3) & 255 in
  b0 | (b1 << 8) | (b2 << 16) | (b3 << 24);

/// Return strict parity merge stage rank (1..5), or 0 if invalid.
fn gasg_stage_rank(stage_id:int) -> int =
  stage_id == 1 ? 1 :
  stage_id == 2 ? 2 :
  stage_id == 3 ? 3 :
  stage_id == 4 ? 4 :
  stage_id == 5 ? 5 : 0;

/// Step validator for strict merge/parity order: packs (ok<<16)|(recompute_cnt<<8)|last_rank.
effect(mmap)
fn gasg_parity_step(st:int, i:int, buf:int, off:int) -> int =
  let ok = (st >> 16) & 1 in
  let rcnt = (st >> 8) & 255 in
  let last = st & 255 in
  ok == 0 ? st :
  (let stage = buf_byte(buf, off + i) & 255 in
   let rk = gasg_stage_rank(stage) in
   rk == 0 ? 0 :
   rk < last ? 0 :
   rk == 5 ? (rcnt >= 1 ? 0 : ((1 << 16) | ((rcnt + 1) << 8) | rk)) :
   ((1 << 16) | (rcnt << 8) | rk));

/// Validate a sequence of parity merge stages in buf[off..off+n]; returns 1 iff monotonic and recompute<=1.
effect(mmap)
fn gasg_validate_parity_order(buf:int, off:int, n:int) -> int =
  n <= 0 ? 0 :
  (let st = iterate(gasg_parity_step, n, 1 << 16, buf, off) in
   (st >> 16) & 1);

/// Return 1 iff an error signature represents an external-gated failure requiring quarantine.
fn gasg_is_ext_error(err_kind:int) -> int =
  err_kind == 100 ? 1 :
  err_kind == 101 ? 1 :
  err_kind == 102 ? 1 : 0;

/// Classify failure action: 2=QUARANTINE_EXT, 1=PAUSE_LOCAL_PROMOTE_ROOT, 0=LOCAL_RETRY.
fn gasg_classify_action(err_kind:int, repeat_cnt:int) -> int =
  gasg_is_ext_error(err_kind) == 1 ? 2 :
  repeat_cnt >= 2 ? 1 : 0;

/// Clear 16 signature slots (16 * 8 = 128 bytes: u32 sig_hash + u32 count) at buf[base..base+128].
effect(mmap)
fn gasg_sig_clear_step(st:int, i:int, buf:int, base:int) -> int =
  let z0 = gasg_put_u32(buf, base + i * 8, 0) in
  let z1 = gasg_put_u32(buf, base + i * 8 + 4, 0) in
  st + ((z0 + z1) & 0);

/// Initialize repeated-blocker signature table (16 slots = 128 bytes).
effect(mmap)
fn gasg_sig_init(buf:int, base:int) -> int =
  iterate(gasg_sig_clear_step, 16, 0, buf, base);

/// Step to record a signature hash in the 16-slot table; st packs (done<<16)|count.
effect(mmap)
fn gasg_sig_rec_step(st:int, i:int, buf:int, base:int, sig_hash:int) -> int =
  ((st >> 16) & 1) == 1 ? st :
  (let slot = base + i * 8 in
   let cur = gasg_get_u32(buf, slot) in
   let cnt = gasg_get_u32(buf, slot + 4) in
   cur == sig_hash ?
     (let nc = cnt + 1 in
      let z = gasg_put_u32(buf, slot + 4, nc) in
      ((1 << 16) | (nc & 65535)) + (z & 0)) :
   cnt == 0 ?
     (let z0 = gasg_put_u32(buf, slot, sig_hash) in
      let z1 = gasg_put_u32(buf, slot + 4, 1) in
      ((1 << 16) | 1) + ((z0 + z1) & 0)) :
   st);

/// Record an error signature occurrence and return its updated count (0 if table full).
effect(mmap)
fn gasg_sig_record(buf:int, base:int, sig_hash:int) -> int =
  sig_hash == 0 ? 0 :
  (let st = iterate(gasg_sig_rec_step, 16, 0, buf, base, sig_hash) in
   ((st >> 16) & 1) == 1 ? (st & 65535) : 0);

/// Count incoming edges to node dst from an n-node adjacency matrix (stride 8) at adj_base.
effect(mmap)
fn gasg_indeg_step(acc:int, src:int, buf:int, adj_base:int, dst:int) -> int =
  acc + (buf_byte(buf, adj_base + src * 8 + dst) & 1);

/// Clear Kahn working arrays: indeg[0..8] at work_base and visited[0..8] at work_base+8.
effect(mmap)
fn gasg_dag_init_step(st:int, i:int, buf:int, adj_base:int, work_base:int) -> int =
  let d = iterate(gasg_indeg_step, 8, 0, buf, adj_base, i) in
  let z0 = buf_set_byte(buf, work_base + i, d & 255) in
  let z1 = buf_set_byte(buf, work_base + 8 + i, 0) in
  st + ((z0 + z1) & 0);

/// Decrement indegree of neighbors of popped node u; bases packs (adj_base<<16)|(work_base&65535).
effect(mmap)
fn gasg_dag_dec_step(st:int, v:int, buf:int, bases:int, u:int) -> int =
  let adj_base = (bases >> 16) & 65535 in
  let work_base = bases & 65535 in
  let e = buf_byte(buf, adj_base + u * 8 + v) & 1 in
  e == 0 ? st :
  (let d = buf_byte(buf, work_base + v) & 255 in
   let z = buf_set_byte(buf, work_base + v, d > 0 ? d - 1 : 0) in
   st + (z & 0));

/// Find first unvisited node with indegree 0 (returns node+1, or 0 if none).
effect(mmap)
fn gasg_dag_pick_step(st:int, i:int, buf:int, work_base:int, n:int) -> int =
  st != 0 ? st :
  i >= n ? 0 :
  (let vis = buf_byte(buf, work_base + 8 + i) & 1 in
   let d = buf_byte(buf, work_base + i) & 255 in
   (vis == 0 && d == 0) ? (i + 1) : 0);

/// Perform one Kahn topological pop step; bases packs (adj_base<<16)|(work_base&65535).
effect(mmap)
fn gasg_dag_kahn_step(st:int, iter_i:int, buf:int, bases:int, n:int) -> int =
  let work_base = bases & 65535 in
  let pick = iterate(gasg_dag_pick_step, 8, 0, buf, work_base, n) in
  pick == 0 ? st :
  (let u = pick - 1 in
   let z0 = buf_set_byte(buf, work_base + 8 + u, 1) in
   let z1 = iterate(gasg_dag_dec_step, 8, 0, buf, bases, u) in
   st + 1 + ((z0 + z1) & 0));

/// Validate acyclic DAG ordering for n nodes (1..8); returns 1 iff acyclic, 0 if cycle detected.
effect(mmap)
fn gasg_dag_is_acyclic(buf:int, adj_base:int, work_base:int, n:int) -> int =
  (n <= 0 || n > 8) ? 0 :
  (let bases = ((adj_base & 65535) << 16) | (work_base & 65535) in
   let z = iterate(gasg_dag_init_step, 8, 0, buf, adj_base, work_base) in
   let emitted = iterate(gasg_dag_kahn_step, 8, 0, buf, bases, n) in
   (emitted + (z & 0)) == n ? 1 : 0);

/// Selftest for GS-ANTISPIN-PARITY-ORDER (monotonic stages, out-of-order reject, duplicate recompute reject).
effect(mmap)
fn gasg_test_parity(buf:int) -> int =
  let z0 = buf_set_byte(buf, 0, 1) in
  let z1 = buf_set_byte(buf, 1, 2) in
  let z2 = buf_set_byte(buf, 2, 3) in
  let z3 = buf_set_byte(buf, 3, 4) in
  let z4 = buf_set_byte(buf, 4, 5) in
  let ok_valid = gasg_validate_parity_order(buf, 0, 5) == 1 ? 1 : 0 in
  let z5 = buf_set_byte(buf, 10, 2) in
  let z6 = buf_set_byte(buf, 11, 1) in
  let ok_ooo = gasg_validate_parity_order(buf, 10, 2) == 0 ? 1 : 0 in
  let z7 = buf_set_byte(buf, 20, 4) in
  let z8 = buf_set_byte(buf, 21, 5) in
  let z9 = buf_set_byte(buf, 22, 5) in
  let ok_dup = gasg_validate_parity_order(buf, 20, 3) == 0 ? 1 : 0 in
  let z10 = buf_set_byte(buf, 30, 9) in
  let ok_bad = gasg_validate_parity_order(buf, 30, 1) == 0 ? 1 : 0 in
  (ok_valid & ok_ooo & ok_dup & ok_bad) + ((z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9 + z10) & 0);

/// Selftest for repeated-blocker detection and external-failure quarantine classification.
effect(mmap)
fn gasg_test_blocker_and_ext(buf:int) -> int =
  let base = 64 in
  let z0 = gasg_sig_init(buf, base) in
  let c1 = gasg_sig_record(buf, base, 4242) in
  let c2 = gasg_sig_record(buf, base, 4242) in
  let c3 = gasg_sig_record(buf, base, 9999) in
  let a_retry = gasg_classify_action(1, c1) == 0 ? 1 : 0 in
  let a_pause = gasg_classify_action(1, c2) == 1 ? 1 : 0 in
  let a_ext1 = gasg_classify_action(100, 1) == 2 ? 1 : 0 in
  let a_ext2 = gasg_classify_action(101, 5) == 2 ? 1 : 0 in
  (c1 == 1 && c2 == 2 && c3 == 1 && a_retry == 1 && a_pause == 1 && a_ext1 == 1 && a_ext2 == 1) ? (1 + (z0 & 0)) : 0;

/// Clear 64-byte adjacency matrix at adj_base.
effect(mmap)
fn gasg_adj_clear_step(st:int, i:int, buf:int, adj_base:int) -> int =
  let z = buf_set_byte(buf, adj_base + i, 0) in
  st + (z & 0);

/// Selftest for DAG topological ordering and cycle detection.
effect(mmap)
fn gasg_test_dag(buf:int) -> int =
  let adj = 256 in
  let work = 320 in
  let z0 = iterate(gasg_adj_clear_step, 64, 0, buf, adj) in
  let z1 = buf_set_byte(buf, adj + 0 * 8 + 1, 1) in
  let z2 = buf_set_byte(buf, adj + 1 * 8 + 2, 1) in
  let z3 = buf_set_byte(buf, adj + 2 * 8 + 3, 1) in
  let ok_acyc = gasg_dag_is_acyclic(buf, adj, work, 4) == 1 ? 1 : 0 in
  let z4 = buf_set_byte(buf, adj + 3 * 8 + 1, 1) in
  let ok_cyc = gasg_dag_is_acyclic(buf, adj, work, 4) == 0 ? 1 : 0 in
  (ok_acyc & ok_cyc) + ((z0 + z1 + z2 + z3 + z4) & 0);

/// Entry point: runs all anti-spin parity-order and autodetect-scheduler selftests; returns 0 on pass.
effect(mmap)
fn main() -> int =
  let buf = sys_mmap_rw(4096) in
  let t1 = gasg_test_parity(buf) in
  let t2 = gasg_test_blocker_and_ext(buf) in
  let t3 = gasg_test_dag(buf) in
  (t1 == 1 && t2 == 1 && t3 == 1) ? 0 : 1;
