// std/principle3_async_exporter_loop.gs — Principle 3 Async Snapshot Exporter Loop
// Connects persistent multi-client I/O scheduler backpressure to a long-lived zero-alloc
// async snapshot exporter state machine across active contract-bump epochs & serial crashes:
//   - Slot exhaustion sheds excess admission (92=BACKPRESSURE) while preserving exporter progress.
//   - Exporter stays STRICTLY paused (93=EXPORT_PAUSED_DIRTY) while dirty consumers remain.
//   - Serial WAL crash/replay restores exact epoch, dirty mask, and last committed snapshot epoch.
//   - Once dirty queue drains and WAL validates, snapshot advances atomically & compacts.
// Pure-GS zero-libc: zero syscalls, zero division/modulo, max 6 args per fn.

fn ax_state_idle() -> int = 0;
fn ax_state_exporting() -> int = 1;
fn ax_state_backpressure() -> int = 2;
fn ax_state_paused_dirty() -> int = 3;
fn ax_state_recovering() -> int = 4;

fn ax_rc_ok() -> int = 1;
fn ax_err_bounds() -> int = 91;
fn ax_err_backpressure() -> int = 92;
fn ax_err_paused_dirty() -> int = 93;
fn ax_err_bad_wal() -> int = 94;
fn ax_err_stale_epoch() -> int = 95;
fn ax_err_ckpt_dirty() -> int = 96;

// Scheduler admission decision during active async exporter cycle.
fn ax_admit_req(active_slots:int, max_slots:int, recovering:int) -> int =
  (active_slots < 0 || max_slots <= 0 || max_slots > 64) ? 91 :
  recovering == 1 ? 92 :
  active_slots >= max_slots ? 92 :
  1;

// Async exporter state-machine step (never advances snapshot on dirty queue or bad WAL).
fn ax_export_step(wal_ok:int, recovering:int, pending_dirty:int, cur_epoch:int, exported_epoch:int) -> int =
  wal_ok != 1 ? 94 :
  (cur_epoch <= 0 || exported_epoch < 0 || exported_epoch > cur_epoch) ? 95 :
  pending_dirty < 0 ? 91 :
  recovering == 1 ? 94 :
  pending_dirty != 0 ? 93 :
  1;

// Atomic snapshot epoch advance: strictly gated by ax_export_step == 1.
fn ax_next_exported(exported_epoch:int, cur_epoch:int, step_rc:int) -> int =
  step_rc == 1 ? cur_epoch : exported_epoch;

// Fail-closed checkpoint compaction during active exporter loop.
fn ax_can_compact(wal_ok:int, recovering:int, pending_dirty:int) -> int =
  wal_ok != 1 ? 94 :
  recovering == 1 ? 94 :
  pending_dirty < 0 ? 91 :
  pending_dirty != 0 ? 96 :
  1;

// Determines safe exporter operating state for telemetry & control plane.
fn ax_exporter_state(wal_ok:int, recovering:int, pending_dirty:int, active_slots:int, max_slots:int) -> int =
  (wal_ok != 1 || recovering == 1) ? 4 :
  pending_dirty != 0 ? 3 :
  active_slots >= max_slots ? 2 :
  active_slots > 0 ? 1 :
  0;

// Deterministic saturation -> contract-bump -> serial crash/replay -> drain -> export soak (0 iff 20/20 PASS).
fn ax_soak_matrix() -> int =
  // 1) Normal export on epoch 1 under partial load
  let adm1 = ax_admit_req(16, 64, 0) in
  let st1 = ax_exporter_state(1, 0, 0, 16, 64) in
  let ex1 = ax_export_step(1, 0, 0, 1, 0) in
  let exp1 = ax_next_exported(0, 1, ex1) in
  // 2) Slot saturation triggers backpressure (92) without breaking exporter progress
  let adm_sat = ax_admit_req(64, 64, 0) in
  let st_sat = ax_exporter_state(1, 0, 0, 64, 64) in
  let ex_sat = ax_export_step(1, 0, 0, 1, exp1) in
  // 3) Active contract-bump epoch 1->2 with dirty consumers = 11 pauses exporter (93)
  let st_dirty = ax_exporter_state(1, 0, 11, 64, 64) in
  let ex_dirty = ax_export_step(1, 0, 11, 2, exp1) in
  let exp_dirty = ax_next_exported(exp1, 2, ex_dirty) in
  let ck_dirty = ax_can_compact(1, 0, 11) in
  // 4) Serial crash #1 & recovery: admissions shed (92), export & compact blocked (94)
  let adm_rec = ax_admit_req(0, 64, 1) in
  let st_rec = ax_exporter_state(1, 1, 11, 0, 64) in
  let ex_rec = ax_export_step(1, 1, 11, 2, exp_dirty) in
  let ck_rec = ax_can_compact(1, 1, 11) in
  // 5) Bad WAL frame rejects export & compaction fail-closed (94)
  let ex_badwal = ax_export_step(0, 0, 0, 2, exp_dirty) in
  // 6) Queue drains 11 -> 0 after replay; snapshot advances atomically 1 -> 2 & compacts
  let ex_done = ax_export_step(1, 0, 0, 2, exp_dirty) in
  let exp_done = ax_next_exported(exp_dirty, 2, ex_done) in
  let ck_done = ax_can_compact(1, 0, 0) in
  let ok =
    (adm1 == 1 ? 1 : 0) +
    (st1 == 1 ? 1 : 0) +
    (ex1 == 1 && exp1 == 1 ? 1 : 0) +
    (adm_sat == 92 ? 1 : 0) +
    (st_sat == 2 ? 1 : 0) +
    (ex_sat == 1 ? 1 : 0) +
    (st_dirty == 3 ? 1 : 0) +
    (ex_dirty == 93 ? 1 : 0) +
    (exp_dirty == 1 ? 1 : 0) +
    (ck_dirty == 96 ? 1 : 0) +
    (adm_rec == 92 ? 1 : 0) +
    (st_rec == 4 ? 1 : 0) +
    (ex_rec == 94 ? 1 : 0) +
    (ck_rec == 94 ? 1 : 0) +
    (ex_badwal == 94 ? 1 : 0) +
    (ex_done == 1 ? 1 : 0) +
    (exp_done == 2 ? 1 : 0) +
    (ck_done == 1 ? 1 : 0) +
    (ax_export_step(1, 0, 0, 1, 2) == 95 ? 1 : 0) +
    (ax_admit_req(-1, 64, 0) == 91 && ax_exporter_state(1, 0, 0, 0, 64) == 0 ? 1 : 0) in
  ok == 20 ? 0 : (100 + ok);

// Scalar CLI dispatch (4 int64 args via binary stdin, 1 int64 result via stdout).
//   op=99: full saturation/crash/replay/export soak matrix (0 on 20/20 PASS)
//   op=1:  admit req      (a=active_slots, b=max_slots, c=recovering)
//   op=2:  export step    (a=pending_dirty, b=cur_epoch, c=wal_ok*2+recovering)
//   op=3:  next exported  (a=exported_epoch, b=cur_epoch, c=step_rc)
//   op=4:  can compact    (a=pending_dirty, b=wal_ok, c=recovering)
//   op=5:  exporter state (a=pending_dirty, b=active_slots, c=wal_ok*2+recovering)
fn main(op:int, a:int, b:int, c:int) -> int =
  op == 99 ? ax_soak_matrix() :
  op == 1 ? ax_admit_req(a, b, c) :
  op == 2 ? ax_export_step((c & 2) != 0 ? 1 : 0, c & 1, a, b, 1) :
  op == 3 ? ax_next_exported(a, b, c) :
  op == 4 ? ax_can_compact(b, c, a) :
  op == 5 ? ax_exporter_state((c & 2) != 0 ? 1 : 0, c & 1, a, b, 64) :
  91;
