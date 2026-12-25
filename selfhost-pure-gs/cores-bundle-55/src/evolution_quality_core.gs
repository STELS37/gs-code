fn semantic_status(conclusive_len:int, first_verdict:int, current_len:int) -> int =
  (conclusive_len > 1) ? 4 :
  (conclusive_len == 1) ? first_verdict :
  (current_len > 0) ? 1 : 0;

fn is_divergent(status:int, hist_verdict:int) -> int =
  (status == 2) ? ((hist_verdict == 3) ? 1 : 0) :
  (status == 3) ? ((hist_verdict == 2) ? 1 : 0) : 0;

fn has_obs_measurement(metrics_len:int, has_repro:int, has_scope:int) -> int =
  (metrics_len > 0) ? ((has_repro == 1) ? 1 : ((has_scope == 1) ? 1 : 0)) : 0;

fn metric_direction(candidate:int, baseline:int) -> int =
  (candidate > baseline) ? 1 :
  (baseline > candidate) ? 2 : 0;

fn is_det_metric(name_ok:int, unit_ok:int) -> int =
  (name_ok == 1) ? ((unit_ok == 1) ? 1 : 0) : 0;

fn native_disagree(known_len:int, consistent:int, m_base:int, m_cand:int, a_base:int, a_cand:int) -> int =
  (known_len > 0) ? ((consistent == 1) ? ((m_base == a_base) ? ((m_cand == a_cand) ? 0 : 1) : 1) : 0) : 0;

fn meas_disagree(inc_size:int, dec_size:int) -> int =
  (inc_size > 0) ? ((dec_size > 0) ? 1 : 0) : 0;

fn remaining_count(total:int, offset:int, items_len:int) -> int =
  (total >= offset + items_len) ? (total - offset - items_len) : 0;

fn needs_trunc(arr_len:int, ref_limit:int) -> int =
  (arr_len > ref_limit) ? 1 : 0;

fn kind_valid(kind_idx:int) -> int =
  (9 >= kind_idx) ? 1 : 0;

fn dispatch(mode:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int) -> int =
  (mode == 0) ? semantic_status(a, b, c) :
  (mode == 1) ? is_divergent(a, b) :
  (mode == 2) ? has_obs_measurement(a, b, c) :
  (mode == 3) ? metric_direction(a, b) :
  (mode == 4) ? is_det_metric(a, b) :
  (mode == 5) ? native_disagree(a, b, c, d, e, f) :
  (mode == 6) ? meas_disagree(a, b) :
  (mode == 7) ? remaining_count(a, b, c) :
  (mode == 8) ? needs_trunc(a, b) :
  (mode == 9) ? kind_valid(a) : 0;
