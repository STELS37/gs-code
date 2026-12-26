fn collect_header_guard(name_ok: int, dup_local: int, obs_is_arr: int, has_node: int, has_alt: int, alt_is_arr: int) -> int =
  (name_ok == 1 && dup_local == 0 && obs_is_arr == 1 && has_node == 1 && (has_alt == 0 || alt_is_arr == 1)) ? 1 : 0;

fn collect_obs_kind_guard(kind_code: int) -> int =
  (kind_code >= 1 && kind_code <= 3) ? 1 : 0;

fn collect_match_guard(is_arr: int, m_len: int, src_is_arr: int, src_len: int, has_folded: int, folded_true: int) -> int =
  (is_arr == 1 && m_len > 0 && src_is_arr == 1 && src_len > 0 && (has_folded == 0 || folded_true == 1)) ? 1 : 0;

fn collect_order_guard(is_arr: int, o_len: int, is_scalar: int, dir_code: int) -> int =
  (is_arr == 1 && o_len > 0 && is_scalar == 1 && (dir_code == 1 || dir_code == 2)) ? 1 : 0;

fn step_phase_guard(post_phase: int, kind_code: int, is_after: int) -> int =
  (kind_code == 1 && is_after == 1) ? 2
  : (kind_code == 1 && is_after == 0 && post_phase == 1) ? 0
  : ((kind_code == 2 || kind_code == 3) && post_phase == 1) ? 0
  : ((kind_code >= 1 && kind_code <= 4) ? 1 : 0);

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op == 0 ? 27501
  : op == 1 ? collect_header_guard(a, b, c, d, e, f)
  : op == 2 ? collect_obs_kind_guard(a)
  : op == 3 ? collect_match_guard(a, b, c, d, e, f)
  : op == 4 ? collect_order_guard(a, b, c, d)
  : op == 5 ? step_phase_guard(a, b, c)
  : -1;
