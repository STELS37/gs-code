fn cov_range_merge_ok(start: int, end: int, has_last: int, last_end: int) -> int =
  start >= end ? 0 : ((has_last != 0 && start <= last_end) ? 1 : 2);

fn cov_compact_needed(merged_len: int, limit: int) -> int =
  merged_len > limit ? 1 : 0;

fn cov_impact_route(remove: int, insert_len: int) -> int =
  remove != insert_len ? 1 : (remove > 0 ? 2 : 0);

fn cov_diff_limit_ok(ranges_len: int, limit: int) -> int =
  ranges_len < limit ? 1 : 0;

fn cov_point_affected(idx: int, lo_start: int, lo_end: int) -> int =
  (idx >= lo_start && idx < lo_end) ? 1 : 0;

fn cov_intersects_pair(whole: int, a_start: int, a_end: int, b_start: int, b_end: int) -> int =
  (whole != 0 || (a_start < b_end && b_start < a_end)) ? 1 : 0;

fn seal_view_bytes(raw_len: int) -> int =
  96 + raw_len;

fn seal_container_bytes(is_arr: int, count: int) -> int =
  32 + (is_arr != 0 ? (8 * count) : (16 * count));

fn evo_obs_cov_impact(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  (op < 0 || op > 7 || a < 0 || b < 0 || c < 0 || d < 0 || e < 0 || f < 0 || g < 0) ? (0 - 1) :
  (op == 0 ? cov_range_merge_ok(a, b, c, d) :
  (op == 1 ? cov_compact_needed(a, b) :
  (op == 2 ? cov_impact_route(a, b) :
  (op == 3 ? cov_diff_limit_ok(a, b) :
  (op == 4 ? cov_point_affected(a, b, c) :
  (op == 5 ? cov_intersects_pair(a, b, c, d, e) :
  (op == 6 ? seal_view_bytes(a) :
  seal_container_bytes(a, b))))))));
