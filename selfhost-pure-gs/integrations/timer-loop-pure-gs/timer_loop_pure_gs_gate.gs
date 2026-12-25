// Standalone Pure-GS Zero-Libc Deterministic Multi-Timer Scheduler Gate
// Zero libc, deterministic, fail-closed, compiled via gs_driver_p3.elf --det-compile.
// Unblocks zero-libc cutover of globalsystem-ai-cloud-orders.service 10s/30s/60s loops.
// Uses pure `iterate(...)` loops (zero recursion) and linear `s:ints` passing.
//
// Region ABI: --regions 1 --scalars 0 --geo 8192,0,0 --region-result
// Stdin wire format: <u32 len=8192><u32 pad=0> + 8192 * i32 words (32776 B total)
// Stdout wire format: 8192 * i32 words (32768 B total)
//
// Slot layout (16 slots, stride 12 ints, offsets 0..191):
//   +0  state         (0=FREE, 1=ACTIVE, 2=PAUSED, 3=CANCELLED)
//   +1  id            (unique monotonic timer id > 0)
//   +2  interval_ms   (must be > 0)
//   +3  jitter_ms     (0 <= jitter_ms < interval_ms)
//   +4  mode          (0=ONE_SHOT, 1=PERIODIC)
//   +5  priority      (>= 0; lower value = higher priority; ties broken by lower id)
//   +6  next_due_ms   (monotonic ms)
//   +7  last_fire_ms  (monotonic ms, -1 if never fired)
//   +8  fire_count    (total times fired; coalesced = 1 per recovery tick)
//   +9  missed_ticks  (total overdue ticks coalesced without burst storm)
//   +10 owner_tag     (opaque caller tag)
//   +11 mark          (internal selection mark during due-set sort)
//
// Header layout (offsets 256..268):
//   256 inited                (1 when initialized)
//   257 now_ms                (monotonic clock ms)
//   258 next_id               (next timer id, starts at 1)
//   259 active_count          (number of ACTIVE slots)
//   260 last_err              (0=OK, 1=FULL, 2=BAD_INTERVAL, 3=BAD_JITTER,
//                              4=BAD_MODE, 5=BAD_PRIORITY, 6=NOT_FOUND,
//                              7=CLOCK_BACKWARDS, 8=BAD_SLOT, 9=BAD_STATE)
//   261 clock_jumps_rejected  (cumulative backwards jumps rejected)
//   262 last_reg_slot         (slot index from last register, -1 on err)
//   263 last_reg_id           (timer id from last register, -1 on err)
//   264 last_poll_timeout_ms  (-1=no active timers, 0=due now, >0=wait ms)
//   265 due_count             (count of due timers from last select/advance)
//   266 total_fires           (total fires across all timers)
//   267 total_coalesced       (total missed ticks coalesced across all timers)
//   268 last_tick_ok          (1=ok, 0=rejected fail-closed)
//
// Due-set output buffer:
//   300..315 due timer IDs in deterministic ascending (priority, id) order
//   320..335 due slot indices in matching order
//
// Scratch offsets for iterate()-based search (offsets 360..366):
//   360 find_result (slot index or -1)
//   361 min_due_best
//   362 pick_best_slot
//   363 pick_best_prio
//   364 pick_best_id
//   365 select_k
//
// Gate report summary (offsets 7936..7947):
//   7936 ok                    (1=ALL PASS, 0=FAIL)
//   7937 checks_passed
//   7938 checks_total          (26)
//   7939 first_fail_id         (0=none)
//   7940 pos_checks_ok         (1/0)
//   7941 neg_failclosed_ok     (1/0)
//   7942 multi_loop_sim_ok     (1/0)
//   7943 heartbeat_fires       (expect 12 over 120s for 10s periodic)
//   7944 observer_fires        (expect 4 over 120s for 30s periodic)
//   7945 reconcile_fires       (expect 2 over 120s for 60s periodic)
//   7946 coalesce_missed_ticks (missed ticks from stall recovery test)
//   7947 clock_jumps_rejected  (from negative tests)

fn w(s:ints, o:int, v:int) -> ints = ints_set(s, o, v);

fn r(s:ints, o:int) -> int = ints_get(s, o, 0);

fn slot_off(idx:int) -> int = idx * 12;

fn tl_clear_slot_step(s:ints, i:int) -> ints = ints_set(s, i, 0);

fn tl_clear_due_step(s:ints, i:int) -> ints =
  ints_set(ints_set(s, 300 + i, 0), 320 + i, -1);

fn tl_clear_mark_step(s:ints, i:int) -> ints =
  ints_set(s, slot_off(i) + 11, 0);

fn tl_init(s:ints, start_ms:int) -> ints =
  let t0 = (start_ms < 0) ? 0 : start_ms in
  iterate(tl_clear_due_step, 16,
    iterate(tl_clear_slot_step, 192,
      w(w(w(w(w(w(w(w(w(w(w(w(w(s,
        256, 1), 257, t0), 258, 1), 259, 0),
        260, 0), 261, 0), 262, -1), 263, -1),
        264, -1), 265, 0), 266, 0), 267, 0), 268, 1)));

fn tl_find_free_step(s:ints, i:int) -> ints =
  (r(s, 360) >= 0) ? s :
  (r(s, slot_off(i)) == 0) ? w(s, 360, i) : s;

fn tl_find_id_step(s:ints, i:int, target_id:int) -> ints =
  (r(s, 360) >= 0) ? s :
  (r(s, slot_off(i)) != 0 && r(s, slot_off(i) + 1) == target_id) ? w(s, 360, i) : s;

fn tl_det_jitter(id:int, seq:int, jitter_ms:int) -> int =
  (jitter_ms <= 0) ? 0 :
  (((id * 1103515245 + seq * 12345) & 2147483647) % (jitter_ms + 1));

fn tl_err(s:ints, code:int) -> ints =
  w(w(w(s, 260, code), 262, -1), 263, -1);

fn tl_reg_commit(s:ints, interval_ms:int, jitter_ms:int, mode:int, priority:int, owner_tag:int) -> ints =
  let slot = r(s, 360) in
  (slot < 0) ? tl_err(s, 1) :
  let b = slot_off(slot) in
  let id = r(s, 258) in
  let now = r(s, 257) in
  let jit = tl_det_jitter(id, 0, jitter_ms) in
  let due = now + interval_ms + jit in
  let ac = r(s, 259) + 1 in
  w(w(w(w(w(w(w(w(w(w(w(w(
    w(w(w(w(w(s, 258, id + 1), 259, ac), 260, 0), 262, slot), 263, id),
    b + 0, 1), b + 1, id), b + 2, interval_ms), b + 3, jitter_ms),
    b + 4, mode), b + 5, priority), b + 6, due), b + 7, -1),
    b + 8, 0), b + 9, 0), b + 10, owner_tag), b + 11, 0);

fn tl_register(s:ints, interval_ms:int, jitter_ms:int, mode:int, priority:int, owner_tag:int) -> ints =
  (interval_ms <= 0) ? tl_err(s, 2) :
  (jitter_ms < 0 || jitter_ms >= interval_ms) ? tl_err(s, 3) :
  (mode != 0 && mode != 1) ? tl_err(s, 4) :
  (priority < 0) ? tl_err(s, 5) :
  tl_reg_commit(
    iterate(tl_find_free_step, 16, w(s, 360, -1)),
    interval_ms, jitter_ms, mode, priority, owner_tag);

fn tl_cancel_commit(s:ints) -> ints =
  let slot = r(s, 360) in
  (slot < 0) ? w(s, 260, 6) :
  let b = slot_off(slot) in
  let st = r(s, b) in
  (st == 3) ? w(s, 260, 9) :
  let ac = (st == 1) ? (r(s, 259) - 1) : r(s, 259) in
  w(w(w(w(s, b, 3), b + 6, 0), 259, ac), 260, 0);

fn tl_cancel(s:ints, id:int) -> ints =
  tl_cancel_commit(iterate(tl_find_id_step, 16, w(s, 360, -1), id));

fn tl_pause_commit(s:ints) -> ints =
  let slot = r(s, 360) in
  (slot < 0) ? w(s, 260, 6) :
  let b = slot_off(slot) in
  let st = r(s, b) in
  (st != 1) ? w(s, 260, 9) :
  w(w(w(s, b, 2), 259, r(s, 259) - 1), 260, 0);

fn tl_pause(s:ints, id:int) -> ints =
  tl_pause_commit(iterate(tl_find_id_step, 16, w(s, 360, -1), id));

fn tl_resume_commit(s:ints) -> ints =
  let slot = r(s, 360) in
  (slot < 0) ? w(s, 260, 6) :
  let b = slot_off(slot) in
  let st = r(s, b) in
  (st != 2) ? w(s, 260, 9) :
  let now = r(s, 257) in
  let iv = r(s, b + 2) in
  let jit = tl_det_jitter(r(s, b + 1), r(s, b + 8), r(s, b + 3)) in
  let ndue = (r(s, b + 6) > now) ? r(s, b + 6) : (now + iv + jit) in
  w(w(w(w(s, b, 1), b + 6, ndue), 259, r(s, 259) + 1), 260, 0);

fn tl_resume(s:ints, id:int) -> ints =
  tl_resume_commit(iterate(tl_find_id_step, 16, w(s, 360, -1), id));

fn tl_min_due_step(s:ints, i:int) -> ints =
  let b = slot_off(i) in
  let st = r(s, b) in
  let due = r(s, b + 6) in
  let best = r(s, 361) in
  (st == 1 && (best < 0 || due < best)) ? w(s, 361, due) : s;

fn tl_poll_finish(s:ints) -> ints =
  let best = r(s, 361) in
  let now = r(s, 257) in
  let to = (best < 0) ? -1 : ((best <= now) ? 0 : (best - now)) in
  w(s, 264, to);

fn tl_compute_poll_timeout(s:ints) -> ints =
  tl_poll_finish(iterate(tl_min_due_step, 16, w(s, 361, -1)));

fn tl_pick_due_step(s:ints, i:int, now:int) -> ints =
  let b = slot_off(i) in
  let st = r(s, b) in
  let due = r(s, b + 6) in
  let already = r(s, b + 11) in
  let prio = r(s, b + 5) in
  let id = r(s, b + 1) in
  let best_slot = r(s, 362) in
  let best_prio = r(s, 363) in
  let best_id = r(s, 364) in
  let is_cand = (st == 1 && due <= now && already == 0) ? 1 : 0 in
  let better = (is_cand == 1 && (best_slot < 0 || prio < best_prio || (prio == best_prio && id < best_id))) ? 1 : 0 in
  (better == 1) ? w(w(w(s, 362, i), 363, prio), 364, id) : s;

fn tl_select_commit(s:ints) -> ints =
  let slot = r(s, 362) in
  (slot < 0) ? s :
  let k = r(s, 365) in
  let b = slot_off(slot) in
  let id = r(s, b + 1) in
  w(w(w(w(s, b + 11, 1), 300 + k, id), 320 + k, slot), 365, k + 1);

fn tl_select_one_step(s:ints, iter_i:int, now:int) -> ints =
  tl_select_commit(
    iterate(tl_pick_due_step, 16,
      w(w(w(s, 362, -1), 363, 0), 364, 0),
      now));

fn tl_select_all(s:ints, now:int) -> ints =
  let s1 = iterate(tl_select_one_step, 16, w(s, 365, 0), now) in
  w(s1, 265, r(s1, 365));

fn tl_fire_one_slot(s:ints, slot:int, now:int) -> ints =
  let b = slot_off(slot) in
  let id = r(s, b + 1) in
  let iv = r(s, b + 2) in
  let jmax = r(s, b + 3) in
  let mode = r(s, b + 4) in
  let due = r(s, b + 6) in
  let fc = r(s, b + 8) + 1 in
  let tf = r(s, 266) + 1 in
  (mode == 0) ?
    w(w(w(w(w(w(s, b, 3), b + 7, now), b + 8, fc), b + 11, 0), 259, r(s, 259) - 1), 266, tf) :
    let overdue = (now > due) ? (now - due) : 0 in
    let skipped = overdue / iv in
    let missed = r(s, b + 9) + skipped in
    let tcoal = r(s, 267) + skipped in
    let jit = tl_det_jitter(id, fc, jmax) in
    let raw_next = due + (skipped + 1) * iv + jit in
    let next_due = (raw_next <= now) ? (now + iv) : raw_next in
    w(w(w(w(w(w(w(w(s,
      b + 6, next_due), b + 7, now), b + 8, fc), b + 9, missed),
      b + 11, 0), 266, tf), 267, tcoal), 260, 0);

fn tl_fire_step(s:ints, k:int, now:int) -> ints =
  (k >= r(s, 265)) ? s :
  tl_fire_one_slot(s, r(s, 320 + k), now);

fn tl_advance_ok(s:ints, new_ms:int) -> ints =
  tl_compute_poll_timeout(
    iterate(tl_fire_step, 16,
      tl_select_all(
        iterate(tl_clear_mark_step, 16,
          iterate(tl_clear_due_step, 16,
            w(w(w(s, 257, new_ms), 260, 0), 268, 1))),
        new_ms),
      new_ms));

// Advance monotonic clock to new_ms; strictly reject backwards jumps fail-closed.
fn tl_advance(s:ints, new_ms:int) -> ints =
  (new_ms < r(s, 257)) ?
    w(w(w(s, 260, 7), 261, r(s, 261) + 1), 268, 0) :
    tl_advance_ok(s, new_ms);

fn tl_sim_step(s:ints, i:int, step_ms:int) -> ints =
  tl_advance(s, r(s, 257) + step_ms);

// ---- Test Harness ----
fn rec(s:ints, id:int, cond:int) -> ints =
  let tot = r(s, 7938) + 1 in
  let pas = r(s, 7937) + cond in
  let ff  = r(s, 7939) in
  let nff = (cond == 1 || ff != 0) ? ff : id in
  w(w(w(s, 7938, tot), 7937, pas), 7939, nff);

fn fill_16_step(s:ints, i:int) -> ints =
  tl_register(s, 1000, 0, 1, 1, 500 + i);

// Group 1: Positive core tests (register, pause/resume, cancel, poll_timeout, priority order, one-shot, coalescing)
fn chk_t1(s:ints) -> ints =
  rec(s, 1, (r(s, 256) == 1 && r(s, 257) == 1000 && r(s, 259) == 0 && r(s, 264) == -1 && r(s, 260) == 0) ? 1 : 0);

fn chk_t2(s:ints) -> ints =
  rec(s, 2, (r(s, 260) == 0 && r(s, 262) == 0 && r(s, 263) == 1 && r(s, 259) == 1 && r(s, slot_off(0) + 6) == 11000) ? 1 : 0);

fn chk_t3(s:ints) -> ints =
  rec(s, 3, (r(s, 260) == 0 && r(s, 262) == 1 && r(s, 263) == 2 && r(s, 259) == 2 && r(s, 264) == 5000) ? 1 : 0);

fn chk_t4(s:ints) -> ints =
  rec(s, 4, (r(s, 260) == 0 && r(s, 264) == 10000 && r(s, slot_off(1)) == 2 && r(s, 259) == 1) ? 1 : 0);

fn chk_t5(s:ints) -> ints =
  rec(s, 5, (r(s, 260) == 0 && r(s, slot_off(1)) == 1 && r(s, 259) == 2 && r(s, 264) == 5000) ? 1 : 0);

fn chk_t6(s:ints) -> ints =
  rec(s, 6, (r(s, 260) == 0 && r(s, slot_off(1)) == 3 && r(s, 259) == 1 && r(s, 264) == 10000) ? 1 : 0);

fn chk_t7(s:ints) -> ints =
  rec(s, 7, (r(s, 268) == 1 && r(s, 265) == 3 && r(s, 300) == 4 && r(s, 301) == 3 && r(s, 302) == 1) ? 1 : 0);

fn chk_t8(s:ints) -> ints =
  rec(s, 8, (r(s, slot_off(2)) == 3 && r(s, slot_off(2) + 8) == 1 && r(s, slot_off(0)) == 1 && r(s, slot_off(0) + 8) == 1) ? 1 : 0);

fn chk_t9(s:ints) -> ints =
  let missed = r(s, slot_off(0) + 9) in
  w(rec(s, 9, (r(s, 268) == 1 && r(s, slot_off(0) + 8) == 2 && missed == 4 && r(s, slot_off(0) + 6) == 71000) ? 1 : 0),
    7946, missed);

fn chk_t10(s:ints) -> ints =
  rec(s, 10, (r(s, 260) == 0 && r(s, 264) == 5000) ? 1 : 0);

fn test_pos_end(s:ints) -> ints =
  w(s, 7940, (r(s, 7937) == 10 && r(s, 7938) == 10) ? 1 : 0);

fn test_pos(s:ints) -> ints =
  test_pos_end(
    chk_t10(tl_compute_poll_timeout(
      chk_t9(tl_advance(
        chk_t8(chk_t7(tl_advance(
          tl_register(tl_register(
            chk_t6(tl_compute_poll_timeout(tl_cancel(
              chk_t5(tl_compute_poll_timeout(tl_resume(
                chk_t4(tl_compute_poll_timeout(tl_pause(
                  chk_t3(tl_compute_poll_timeout(tl_register(
                    chk_t2(tl_register(
                      chk_t1(tl_init(s, 1000)),
                      10000, 0, 1, 2, 101)),
                    5000, 0, 1, 1, 102))),
                  2))),
                2))),
              2))),
            10000, 0, 0, 1, 103), 10000, 0, 1, 0, 104),
          11000))),
        66000)))));

// Group 2: Negative fail-closed tests
fn chk_n11(s:ints) -> ints = rec(s, 11, (r(s, 260) == 2 && r(s, 263) == -1) ? 1 : 0);
fn chk_n12(s:ints) -> ints = rec(s, 12, (r(s, 260) == 2 && r(s, 263) == -1) ? 1 : 0);
fn chk_n13(s:ints) -> ints = rec(s, 13, (r(s, 260) == 3 && r(s, 263) == -1) ? 1 : 0);
fn chk_n14(s:ints) -> ints = rec(s, 14, (r(s, 260) == 3 && r(s, 263) == -1) ? 1 : 0);
fn chk_n15(s:ints) -> ints = rec(s, 15, (r(s, 260) == 4 && r(s, 263) == -1) ? 1 : 0);
fn chk_n16(s:ints) -> ints = rec(s, 16, (r(s, 260) == 5 && r(s, 263) == -1) ? 1 : 0);
fn chk_n17(s:ints) -> ints = rec(s, 17, (r(s, 260) == 6) ? 1 : 0);
fn chk_n18(s:ints) -> ints = rec(s, 18, (r(s, 260) == 9) ? 1 : 0);
fn chk_n19(s:ints) -> ints = rec(s, 19, (r(s, 260) == 9) ? 1 : 0);
fn chk_n20(s:ints) -> ints = rec(s, 20, (r(s, 268) == 0 && r(s, 260) == 7 && r(s, 257) == 5000 && r(s, 261) == 1) ? 1 : 0);
fn chk_n21(s:ints) -> ints = rec(s, 21, (r(s, 268) == 0 && r(s, 260) == 7 && r(s, 257) == 5000 && r(s, 261) == 2) ? 1 : 0);
fn chk_n22(s:ints) -> ints = rec(s, 22, (r(s, 260) == 1 && r(s, 263) == -1 && r(s, 259) == 16) ? 1 : 0);

fn test_neg_end(s:ints) -> ints =
  w(w(s, 7941, (r(s, 7937) == 22 && r(s, 7938) == 22) ? 1 : 0), 7947, 2);

fn test_neg(s:ints) -> ints =
  test_neg_end(
    chk_n22(tl_register(iterate(fill_16_step, 16, tl_init(
      chk_n21(tl_advance(
        chk_n20(tl_advance(
          chk_n19(tl_pause(tl_cancel(
            chk_n18(tl_resume(tl_register(
              chk_n17(tl_cancel(
                chk_n16(tl_register(
                  chk_n15(tl_register(
                    chk_n14(tl_register(
                      chk_n13(tl_register(
                        chk_n12(tl_register(
                          chk_n11(tl_register(tl_init(s, 5000), 0, 0, 1, 0, 1)),
                          -100, 0, 1, 0, 1)),
                        1000, -1, 1, 0, 1)),
                      1000, 1000, 1, 0, 1)),
                    1000, 0, 2, 0, 1)),
                  1000, 0, 1, -1, 1)),
                999)),
              1000, 0, 1, 0, 1), 1)),
            1), 1)),
          4999)),
        0)),
      0)), 1000, 0, 1, 0, 999)));

// Group 3: Multi-loop production simulation (10s lease heartbeat + 30s provider observer + 60s reconciliation)
// Simulated over 120,000 ms in 5,000 ms monotonic steps (24 ticks).
// Expected exact fire counts: heartbeat=12, observer=4, reconcile=2; missed_ticks=0.
fn chk_sim_end(s:ints, hb:int, ob:int, rc:int) -> ints =
  w(w(w(w(s, 7942, (r(s, 7937) == 26 && r(s, 7938) == 26) ? 1 : 0),
    7943, hb), 7944, ob), 7945, rc);

fn chk_sim(s:ints) -> ints =
  let hb = r(s, slot_off(0) + 8) in
  let ob = r(s, slot_off(1) + 8) in
  let rc = r(s, slot_off(2) + 8) in
  let mc = r(s, 267) in
  let tf = r(s, 266) in
  let nw = r(s, 257) in
  let pt = r(s, 264) in
  let dc = r(s, 265) in
  let d0 = r(s, 300) in
  let d1 = r(s, 301) in
  let d2 = r(s, 302) in
  chk_sim_end(
    rec(rec(rec(rec(s,
      23, (hb == 12 && ob == 4 && rc == 2) ? 1 : 0),
      24, (mc == 0 && tf == 18 && nw == 120000) ? 1 : 0),
      25, (pt == 10000) ? 1 : 0),
      26, (dc == 3 && d0 == 1 && d1 == 2 && d2 == 3) ? 1 : 0),
    hb, ob, rc);

fn test_sim(s:ints) -> ints =
  chk_sim(iterate(tl_sim_step, 24,
    tl_register(
      tl_register(
        tl_register(tl_init(s, 0), 10000, 0, 1, 1, 101),
        30000, 0, 1, 2, 102),
      60000, 0, 1, 3, 103),
    5000));

fn finish(s:ints) -> ints =
  let ok = (r(s, 7937) == r(s, 7938) && r(s, 7938) == 26 &&
            r(s, 7940) == 1 && r(s, 7941) == 1 && r(s, 7942) == 1) ? 1 : 0 in
  w(s, 7936, ok);

fn main(s:ints) -> ints =
  finish(test_sim(test_neg(test_pos(w(w(w(w(s, 7936, 0), 7937, 0), 7938, 0), 7939, 0)))));
