fn is_eligible(fields_ok:int, kind_valid:int, warp_carried:int, healthy:int, consec_fail:int, sr_bp:int) -> int =
  (fields_ok == 1) ?
  ((kind_valid == 1) ?
  ((warp_carried == 1) ?
  ((healthy == 1) ?
  ((consec_fail < 2) ?
  ((sr_bp >= 5000) ? 1 : 0) : 0) : 0) : 0) : 0) : 0;

fn clamp_sr(sr_bp:int) -> int =
  (sr_bp > 10000) ? 10000 : sr_bp;

fn clamp_load(load_x10:int) -> int =
  (load_x10 > 1000) ? 1000 : load_x10;

fn clamp_alpha(alpha_bp:int) -> int =
  (alpha_bp < 100) ? 100 : ((alpha_bp > 10000) ? 10000 : alpha_bp);

fn throughput_penalty_class(bps:int, q_ms:int) -> int =
  (bps == 0) ? 0 :
  (((bps * 2500) <= 131072000) ? 2500 :
  (((q_ms * bps) <= 131072000) ?
  ((((q_ms + 1) * bps) > 131072000) ? q_ms : 999999) : 999999));

fn path_score_x100(ewma_ms:int, sr_bp:int, consec_fail:int, load_x10:int, tp_ms:int) -> int =
  (ewma_ms * 100) +
  ((10000 - clamp_sr(sr_bp)) * 10) +
  (consec_fail * 50000) +
  (clamp_load(load_x10) * 15) +
  (tp_ms * 100);

fn mat_dl_inner(gain_x100:int, denom_x100:int) -> int =
  (gain_x100 < 25000) ? 0 : (((gain_x100 * 100) >= (denom_x100 * 30)) ? 1 : 0);

fn material_download_improvement(cur_bps:int, alt_bps:int, cur_score_x100:int, alt_score_x100:int) -> int =
  (cur_bps == 0) ? 0 :
  ((alt_bps == 0) ? 0 :
  (((alt_bps * 100) < (cur_bps * 135)) ? 0 :
  ((cur_score_x100 <= alt_score_x100) ? 0 :
  mat_dl_inner(cur_score_x100 - alt_score_x100, (cur_score_x100 < 100) ? 100 : cur_score_x100))));

fn mat_int_inner(lg:int, ld:int, sg:int, sd:int) -> int =
  (lg < 180) ? 0 :
  (((lg * 100) < (ld * 35)) ? 0 :
  ((sg < 15000) ? 0 :
  (((sg * 100) >= (sd * 25)) ? 1 : 0)));

fn material_interactive_improvement(cur_bps:int, alt_bps:int, cur_ewma:int, alt_ewma:int, cur_score_x100:int, alt_score_x100:int) -> int =
  (cur_bps == 0) ? 0 :
  ((alt_bps == 0) ? 0 :
  (((alt_bps * 100) < (cur_bps * 75)) ? 0 :
  ((cur_ewma <= alt_ewma) ? 0 :
  ((cur_score_x100 <= alt_score_x100) ? 0 :
  mat_int_inner(cur_ewma - alt_ewma, (cur_ewma < 1) ? 1 : cur_ewma, cur_score_x100 - alt_score_x100, (cur_score_x100 < 100) ? 100 : cur_score_x100)))));

fn choose_switch_inner(gain_x100:int, denom_x100:int, min_imp_ms:int, min_imp_bp:int) -> int =
  (gain_x100 < (min_imp_ms * 100)) ? 2 :
  (((gain_x100 * 10000) >= (denom_x100 * min_imp_bp)) ? 1 : 2);

fn choose_switch(cur_ok:int, best_ok:int, cur_score_x100:int, best_score_x100:int, min_imp_ms:int, min_imp_bp:int) -> int =
  (best_ok == 0) ? ((cur_ok == 1) ? 2 : 0) :
  ((cur_ok == 0) ? 1 :
  ((cur_score_x100 <= best_score_x100) ? 2 :
  choose_switch_inner(cur_score_x100 - best_score_x100, (cur_score_x100 < 100) ? 100 : cur_score_x100, min_imp_ms, min_imp_bp)));

fn update_ewma_calc(prev_ms:int, sample_ms:int, a:int) -> int =
  (a * sample_ms) + ((10000 - a) * prev_ms);

fn update_ewma_x10000(has_prev:int, prev_ms:int, sample_ms:int, alpha_bp:int) -> int =
  (has_prev == 0) ? (sample_ms * 10000) :
  update_ewma_calc(prev_ms, sample_ms, clamp_alpha(alpha_bp));

fn div_floor_valid(n:int, d:int, q:int) -> int =
  (d == 0) ? 0 :
  (((q * d) <= n) ? ((((q + 1) * d) > n) ? 1 : 0) : 0);

fn main(mode:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int) -> int =
  (mode == 0) ? is_eligible(a, b, c, d, e, f) :
  (mode == 1) ? throughput_penalty_class(a, b) :
  (mode == 2) ? path_score_x100(a, b, c, d, e) :
  (mode == 3) ? material_download_improvement(a, b, c, d) :
  (mode == 4) ? material_interactive_improvement(a, b, c, d, e, f) :
  (mode == 5) ? choose_switch(a, b, c, d, e, f) :
  (mode == 6) ? update_ewma_x10000(a, b, c, d) :
  (mode == 7) ? div_floor_valid(a, b, c) : 0;
