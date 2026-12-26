fn mcp_tag() -> int = 30602;

fn artifact_hex_len_ok(hex_len: int, bytes: int, max_bytes: int) -> int =
  (bytes > 0 && bytes <= max_bytes && hex_len == (2 * bytes)) ? 1 : 0;

fn improved_outcome_match(selected_eq_inc: int, is_improved: int) -> int =
  ((selected_eq_inc == 0 ? 1 : 0) == is_improved) ? 1 : 0;

fn gain_gate_ok(upper_ratio: int, conf_upper: int, median_ratio: int, conf_median: int, min_gain_bps: int) -> int =
  ((upper_ratio > conf_upper ? upper_ratio : conf_upper) <= (10000 - min_gain_bps) &&
   (median_ratio > conf_median ? median_ratio : conf_median) < 10000) ? 1 : 0;

fn measurement_order_ok(lower_ps: int, median_ps: int, upper_ps: int) -> int =
  (lower_ps <= median_ps && median_ps <= upper_ps) ? 1 : 0;

fn guidance_valid(has_family: int, measured: int, total_meas: int, nominees: int) -> int =
  (has_family == 1 && measured == total_meas && measured <= nominees) ? 1 : 0;

fn fragment_roots_ok(used_size: int, roots_len: int, max_ref_lt_len: int) -> int =
  (used_size == roots_len && max_ref_lt_len == 1) ? 1 : 0;

fn coeff_class(mag: int) -> int =
  mag == 0 ? 0 :
  mag == 1 ? 1 :
  (mag == 3 || mag == 5 || mag == 9) ? 2 :
  mag <= 127 ? 3 :
  mag <= 2147483647 ? 4 :
  5;

fn local_env_ok(is_linux: int, is_x64: int, cc_ok: int) -> int =
  (is_linux == 1 && is_x64 == 1 && cc_ok == 1) ? 1 : 0;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op == 0 ? mcp_tag() :
  op == 1 ? artifact_hex_len_ok(a, b, c) :
  op == 2 ? improved_outcome_match(a, b) :
  op == 3 ? gain_gate_ok(a, b, c, d, e) :
  op == 4 ? measurement_order_ok(a, b, c) :
  op == 5 ? guidance_valid(a, b, c, d) :
  op == 6 ? fragment_roots_ok(a, b, c) :
  op == 7 ? coeff_class(a) :
  op == 8 ? local_env_ok(a, b, c) :
  0;
