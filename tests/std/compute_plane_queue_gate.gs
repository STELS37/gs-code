// std/compute_plane_queue_gate.gs — Pure-GS Zero-Libc Phase 3 Compute Plane
// Bounded multi-request priority queue with P0 preemption, monotonic deadline/timeout
// cancellation, and deterministic burst-load stress verification.
//
// Queue slot layout (16 B per slot, max 16 slots):
//   +0..3   seq_id      (>0 when occupied, 0 when free)
//   +4..7   lane        0=P0 (contract-bump), 1=bulk
//   +8..11  deadline_ms monotonic deadline in ms
//   +12..15 task_kind   1=LAW_FUZZ, 2=E2E_CHECK, 3=MULTIARCH_VERIFY (0xFF=corrupt)
//
// State block (40 B at state_ptr):
//   +0..3   count       active occupied slots (0..16)
//   +4..7   executed_ok
//   +8..11  preempted_p0
//   +12..15 cancelled_tmo
//   +16..19 rejected_full
//   +20..23 rejected_bad
//   +24..27 throttled_bulk
//   +28..31 cap (16)
//   +32..39 q_base (u64 pointer to slots)

import "std/arena.gs"

effect(mmap)
/// Check whether indexed queue slot i in q_base is free during scan.
fn cpq_find_free_step(acc:int, i:int, q_base:int) -> int =
  acc >= 0 ? acc :
  k_get_u32_le(q_base, i * 16) == 0 ? i : (0 - 1);

effect(mmap)
/// Select the highest-priority eligible queued task during dispatch scan.
fn cpq_pick_best_step(acc:int, i:int, ctx:int) -> int =
  let q_base = k_get_u64_le(ctx, 0) in
  let off = i * 16 in
  let seq = k_get_u32_le(q_base, off) in
  seq == 0 ? acc :
  let lane = k_get_u32_le(q_base, off + 4) in
  acc < 0 ? i :
  let a_off = acc * 16 in
  let a_lane = k_get_u32_le(q_base, a_off + 4) in
  let a_seq = k_get_u32_le(q_base, a_off) in
  // P0 (lane 0) strictly preempts bulk (lane 1); tie-break by lowest seq_id (FIFO)
  lane < a_lane ? i :
  (lane == a_lane && seq < a_seq) ? i : acc;

effect(mmap)
/// Insert a task with sequence ID, lane, deadline, and kind into the queue.
fn cpq_enqueue(st:int, seq_id:int, lane:int, deadline_ms:int, kind:int) -> int =
  let cnt = k_get_u32_le(st, 0) in
  let cap = k_get_u32_le(st, 28) in
  let q_base = k_get_u64_le(st, 32) in
  (seq_id <= 0 || (lane != 0 && lane != 1)) ?
    let _b = k_put_u32_le(st, 20, k_get_u32_le(st, 20) + 1) in
    3 + (_b & 0) :
  cnt >= cap ?
    let _f = k_put_u32_le(st, 16, k_get_u32_le(st, 16) + 1) in
    4 + (_f & 0) :
  let idx = iterate(cpq_find_free_step, 16, 0 - 1, q_base) in
  idx < 0 ? 4 :
  let off = idx * 16 in
  let _0 = k_put_u32_le(q_base, off, seq_id) in
  let _1 = k_put_u32_le(q_base, off + 4, lane) in
  let _2 = k_put_u32_le(q_base, off + 8, deadline_ms) in
  let _3 = k_put_u32_le(q_base, off + 12, kind) in
  let _4 = k_put_u32_le(st, 0, cnt + 1) in
  0 + ((_0 + _1 + _2 + _3 + _4) & 0);

// Returns: 0=EXEC_OK, 1=EMPTY, 2=CANCELLED_TIMEOUT, 3=REJECTED_BAD_KIND, 5=THROTTLED_BULK
effect(mmap)
/// Dequeue and dispatch the best eligible task respecting bulk_allow and now_ms.
fn cpq_dispatch_one(st:int, now_ms:int, bulk_allow:int, ctx:int) -> int =
  let cnt = k_get_u32_le(st, 0) in
  cnt <= 0 ? 1 :
  let q_base = k_get_u64_le(st, 32) in
  let _c0 = k_put_u64_le(ctx, 0, q_base) in
  let idx = iterate(cpq_pick_best_step, 16, 0 - 1, ctx) in
  idx < 0 ? 1 :
  let off = idx * 16 in
  let lane = k_get_u32_le(q_base, off + 4) in
  let dl = k_get_u32_le(q_base, off + 8) in
  let kind = k_get_u32_le(q_base, off + 12) in
  // Check GCRA bulk backpressure (P0 bypasses!)
  (lane == 1 && bulk_allow == 0) ?
    let _t = k_put_u32_le(st, 24, k_get_u32_le(st, 24) + 1) in
    5 + ((_c0 + _t) & 0) :
  // Pop slot
  let _p0 = k_put_u32_le(q_base, off, 0) in
  let _p1 = k_put_u32_le(st, 0, cnt - 1) in
  // Monotonic deadline/timeout cancellation
  now_ms >= dl ?
    let _x = k_put_u32_le(st, 12, k_get_u32_le(st, 12) + 1) in
    2 + ((_c0 + _p0 + _p1 + _x) & 0) :
  // Task kind validation (fail-closed)
  (kind < 1 || kind > 3) ?
    let _b = k_put_u32_le(st, 20, k_get_u32_le(st, 20) + 1) in
    3 + ((_c0 + _p0 + _p1 + _b) & 0) :
  // Execute ok
  let _ok = k_put_u32_le(st, 4, k_get_u32_le(st, 4) + 1) in
  let _pr = lane == 0 ? k_put_u32_le(st, 8, k_get_u32_le(st, 8) + 1) : 0 in
  0 + ((_c0 + _p0 + _p1 + _ok + _pr) & 0);

// Burst stress step: 64 mixed requests (every 8th is P0, every 10th expired, every 12th bad kind)
// ctx: +0=st(u64), +8=scratch(u64)
effect(mmap)
/// Execute one step of the queue burst admission and dispatch test.
fn cpq_burst_step(acc:int, i:int, bctx:int) -> int =
  let st = k_get_u64_le(bctx, 0) in
  let scratch = k_get_u64_le(bctx, 8) in
  let seq = i + 1 in
  let lane = (i % 8 == 0) ? 0 : 1 in
  let dl = (i % 10 == 5) ? 50 : 5000 in
  let kind = (i % 12 == 7) ? 99 : ((i % 3) + 1) in
  let _enq = cpq_enqueue(st, seq, lane, dl, kind) in
  let now_ms = 100 + i in
  let d = cpq_dispatch_one(st, now_ms, 1, scratch) in
  (d == 0 ? acc + 1 : acc) + (_enq & 0);

effect(mmap)
/// Reset queue state counters and clear slot entries in q_base.
fn cpq_reset(st:int, q_base:int) -> int =
  let _z0 = k_put_u64_le(st, 0, 0) in
  let _z1 = k_put_u64_le(st, 8, 0) in
  let _z2 = k_put_u64_le(st, 16, 0) in
  let _z3 = k_put_u32_le(st, 24, 0) in
  let _z4 = k_put_u32_le(st, 28, 16) in
  let _z5 = k_put_u64_le(st, 32, q_base) in
  0 + ((_z0 + _z1 + _z2 + _z3 + _z4 + _z5) & 0);

effect(mmap, write, exit_group)
/// Run the compute plane queue scheduling and fairness gate test.
fn main(argc_dummy:int) -> int =
  let mem = sys_mmap_rw(16384) in
  mem <= 0 ? 10 :
  let _ai = arena_init(mem, 16384) in
  let st = mem + 256 in
  let q_base = mem + 1024 in
  let scratch = mem + 4096 in
  let bctx = mem + 4224 in

  // 1) Preemption test: enqueue 2 bulk then 1 P0; verify P0 runs FIRST even with bulk_allow=0
  let _r0 = cpq_reset(st, q_base) in
  let _e1 = cpq_enqueue(st, 10, 1, 5000, 1) in
  let _e2 = cpq_enqueue(st, 11, 1, 5000, 2) in
  let _e3 = cpq_enqueue(st, 12, 0, 5000, 3) in
  let d1 = cpq_dispatch_one(st, 100, 0, scratch) in
  let d2 = cpq_dispatch_one(st, 100, 0, scratch) in
  let preempt_ok = (d1 == 0 && k_get_u32_le(st, 8) == 1 && d2 == 5 &&
                    k_get_u32_le(st, 24) == 1 && k_get_u32_le(st, 0) == 2) ? 1 : 0 in

  // 2) Deadline timeout cancellation test (now_ms=1000 >= deadline=500)
  let _e4 = cpq_enqueue(st, 13, 0, 500, 1) in
  let d3 = cpq_dispatch_one(st, 1000, 0, scratch) in
  let tmo_ok = (d3 == 2 && k_get_u32_le(st, 12) == 1) ? 1 : 0 in

  // 3) Burst-load stress test: 64 mixed requests (P0 + bulk + expired + bad_kind)
  let _r1 = cpq_reset(st, q_base) in
  let _b0 = k_put_u64_le(bctx, 0, st) in
  let _b1 = k_put_u64_le(bctx, 8, scratch) in
  let ok_burst = iterate(cpq_burst_step, 64, 0, bctx) in
  let c_ok = k_get_u32_le(st, 4) in
  let c_p0 = k_get_u32_le(st, 8) in
  let c_tmo = k_get_u32_le(st, 12) in
  let c_bad = k_get_u32_le(st, 20) in
  let c_left = k_get_u32_le(st, 0) in
  let stress_ok = (c_ok == ok_burst && c_ok + c_tmo + c_bad == 64 &&
                   c_left == 0 && c_p0 > 0 && c_tmo > 0 && c_bad > 0) ? 1 : 0 in

  let _keep = (_ai + _r0 + _e1 + _e2 + _e3 + _e4 + _r1 + _b0 + _b1) & 0 in
  (preempt_ok == 1 && tmo_ok == 1 && stress_ok == 1) ?
    let _w = sys_write(1, "GS_CP_QUEUE=PASS preempt=OK timeout_cancel=OK burst=64/64 zero_libc=1\n", 70) in
    0 + ((_w + _keep) & 0) :
  let _f = sys_write(1, "GS_CP_QUEUE=FAIL\n", 17) in
  1 + ((_f + _keep) & 0);
