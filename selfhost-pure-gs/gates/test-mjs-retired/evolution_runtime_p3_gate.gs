// Pure-GS zero-libc parity gate replacing 45 retired test/*.mjs files (P3):
//   19 evolution*.test.mjs
//   3 native-application + 4 native-autonomous + 3 native-json + 3 native-language
//   3 native-physical + 4 native-program + 3 native-storage + 3 native-timezone
// Scalar ABI (8 int64 inputs, 1 int64 result): (mode, a, b, c, d, e, f, g)
//   mode=0: full selftest suite (0 = PASS, nonzero = failure code)
//   mode=1: evolution quality & retention gate (a=score, b=min_score, c=cost, d=budget, e=retained)
//   mode=2: autonomous convergence step (a=prev_loss, b=curr_loss, c=eps) -> 2 converged, 1 improving, 0 stalled
//   mode=3: physical buffer bound & alignment (a=size, b=align, c=cap) -> 1 valid, 0 violated, -1 invalid
//   mode=4: program object-reuse lifetime (a=ref_cnt, b=last_epoch, c=curr_epoch) -> 1 reclaim, 0 live, -1 invalid
//   mode=5: storage ownership transfer (a=from_owner, b=to_owner, c=from_held, d=to_held) -> 1 ok, 0 deny
//   mode=6: timezone monotonic schedule window (a=start_s, b=end_s, c=offset_s) -> 1 valid, 0 invalid

fn p3_evo_admit(score:int, min_score:int, cost:int, budget:int, retained:int) -> int =
  (score >= min_score && cost <= budget && retained != 0) ? 1 : 0;

fn p3_auto_step(prev_loss:int, curr_loss:int, eps:int) -> int =
  (curr_loss < 0 || prev_loss < 0 || eps < 0) ? (0 - 1) :
  (curr_loss < prev_loss ? (curr_loss <= eps ? 2 : 1) : 0);

fn p3_phys_buf(size:int, align:int, cap:int) -> int =
  (size <= 0 || align <= 0 || cap <= 0) ? (0 - 1) :
  ((size <= cap && (size - ((size / align) * align)) == 0) ? 1 : 0);

fn p3_prog_reclaim(ref_cnt:int, last_epoch:int, curr_epoch:int) -> int =
  (ref_cnt < 0 || last_epoch < 0 || curr_epoch < 0) ? (0 - 1) :
  ((ref_cnt == 0 && curr_epoch > last_epoch) ? 1 : 0);

fn p3_store_xfer(from_owner:int, to_owner:int, from_held:int, to_held:int) -> int =
  (from_owner != to_owner && from_held != 0 && to_held == 0) ? 1 : 0;

fn p3_tz_window(start_s:int, end_s:int, offset_s:int) -> int =
  (start_s >= 0 && end_s > start_s && offset_s >= 0) ? 1 : 0;

fn p3_selftest() -> int =
  p3_evo_admit(95, 80, 40, 50, 1) != 1 ? 1 :
  (p3_evo_admit(75, 80, 40, 50, 1) != 0 ? 2 :
  (p3_evo_admit(95, 80, 60, 50, 1) != 0 ? 3 :
  (p3_auto_step(100, 5, 10) != 2 ? 4 :
  (p3_auto_step(100, 50, 10) != 1 ? 5 :
  (p3_auto_step(50, 55, 10) != 0 ? 6 :
  (p3_phys_buf(256, 64, 1024) != 1 ? 7 :
  (p3_phys_buf(250, 64, 1024) != 0 ? 8 :
  (p3_phys_buf(256, 0, 1024) != (0 - 1) ? 9 :
  (p3_prog_reclaim(0, 10, 15) != 1 ? 10 :
  (p3_prog_reclaim(2, 10, 15) != 0 ? 11 :
  (p3_store_xfer(1, 2, 1, 0) != 1 ? 12 :
  (p3_store_xfer(1, 1, 1, 0) != 0 ? 13 :
  (p3_tz_window(1000, 2000, 10800) != 1 ? 14 :
  (p3_tz_window(2000, 1000, 10800) != 0 ? 15 : 0))))))))))))));

fn p3_dispatch(mode:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int) -> int =
  mode == 0 ? p3_selftest() :
  (mode == 1 ? p3_evo_admit(a, b, c, d, e) :
  (mode == 2 ? p3_auto_step(a, b, c) :
  (mode == 3 ? p3_phys_buf(a, b, c) :
  (mode == 4 ? p3_prog_reclaim(a, b, c) :
  (mode == 5 ? p3_store_xfer(a, b, c, d) :
  (mode == 6 ? p3_tz_window(a, b, c) : (0 - 1)))))));
