// Pure-GS machine schedule pressure, ready-list, exact-DP & guard core
// Extracted from gs-code/src/native-machine-schedule.mjs (10,880 B, 239 L, io=0)
// Compiler: stack101-s3-unblock/gen4 (zero libc, static ELF64, dynamic_section=false)
// ABI: 8 non-negative u64 scalars (op, a, b, c, d, e, f, g) -> 1 signed i64 scalar

fn ms_max2(a: int, b: int) -> int =
  (a >= b) ? a : b;

fn ms_min2(a: int, b: int) -> int =
  (a <= b) ? a : b;

fn ms_pressure_peak_step(peak: int, live: int, dead: int) -> int =
  ms_max2(peak, live + ((dead != 0) ? 0 : 1));

fn ms_pressure_live_step(live: int, dead: int) -> int =
  live + 1 - dead;

fn ms_pressure_area_step(area: int, live: int, dead: int) -> int =
  area + live + 1 - dead;

fn ms_rank_weight(is_var: int, w0: int, w1: int) -> int =
  (is_var != 0) ? 0 :
    ms_max2(1, ms_max2(ms_max2(w0, w1), ms_min2(w0, w1) + 1));

fn ms_ready_work_ok(work: int, ready_len: int) -> int =
  ((work + ready_len) <= 200000) ? (work + ready_len) : (0 - 1);

fn ms_ready_better(d1: int, l1: int, dist1: int, id1: int, d2: int, l2: int, dist2: int, id2: int) -> int =
  (d1 != d2) ? ((d1 > d2) ? 1 : 0) :
  ((l1 != l2) ? ((l1 > l2) ? 1 : 0) :
   ((dist1 != dist2) ? ((dist1 > dist2) ? 1 : 0) :
    ((id1 < id2) ? 1 : 0)));

fn ms_exact_eligible(node_count: int) -> int =
  (node_count >= 1) ? ((node_count <= 18) ? 1 : 0) : 0;

fn ms_exact_memo_ok(memo_size: int, max_states: int) -> int =
  (memo_size < max_states) ? 1 : 0;

fn ms_exact_cutoff(peak: int, live: int) -> int =
  (peak == live) ? 1 : 0;

fn ms_exact_pick_better(cur_peak: int, best_peak: int) -> int =
  (cur_peak < best_peak) ? 1 : 0;

fn ms_guard_not(a: int) -> int =
  (a < 2) ? (1 - a) : a;

fn ms_guard_and(a: int, b: int, comp: int) -> int =
  (a == 0) ? 0 :
  ((b == 0) ? 0 :
   ((comp != 0) ? 0 :
    ((a == 1) ? b :
     ((b == 1) ? a :
      ((a == b) ? a : (0 - 1))))));

fn ms_guard_or(a: int, b: int, comp: int) -> int =
  (a == 1) ? 1 :
  ((b == 1) ? 1 :
   ((comp != 0) ? 1 :
    ((a == 0) ? b :
     ((b == 0) ? a :
      ((a == b) ? a : (0 - 1))))));

fn ms_exact_trigger(has_regs: int, best_peak: int, registers: int) -> int =
  (has_regs != 0) ? ((best_peak >= registers) ? 1 : 0) : 0;

fn ms_cand_better(p1: int, a1: int, p2: int, a2: int) -> int =
  (p1 < p2) ? 1 : ((p1 == p2) ? ((a1 < a2) ? 1 : 0) : 0);

fn ms_demand_ok(order_len: int, node_count: int) -> int =
  (order_len == node_count) ? 1 : 0;

fn ms_dispatch_lo(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  (op == 0) ? ms_pressure_peak_step(a, b, c) :
  ((op == 1) ? ms_pressure_live_step(a, b) :
   ((op == 2) ? ms_pressure_area_step(a, b, c) :
    ((op == 3) ? ms_rank_weight(a, b, c) :
     ((op == 4) ? ms_ready_work_ok(a, b) :
      ((op == 5) ? ((a != e) ? ((a > e) ? 1 : 0) : ms_ready_better(a, b, c, d, e, f, g, 0)) :
       ((op == 6) ? ms_exact_eligible(a) :
        ms_exact_memo_ok(a, b)))))));

fn ms_dispatch_hi(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  (op == 8) ? ms_exact_cutoff(a, b) :
  ((op == 9) ? ms_exact_pick_better(a, b) :
   ((op == 10) ? ms_guard_not(a) :
    ((op == 11) ? ms_guard_and(a, b, c) :
     ((op == 12) ? ms_guard_or(a, b, c) :
      ((op == 13) ? ms_exact_trigger(a, b, c) :
       ((op == 14) ? ms_cand_better(a, b, c, d) :
        ((op == 15) ? ms_demand_ok(a, b) : (0 - 1))))))));

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  (op <= 7) ? ms_dispatch_lo(op, a, b, c, d, e, f, g) : ms_dispatch_hi(op, a, b, c, d, e, f, g);
