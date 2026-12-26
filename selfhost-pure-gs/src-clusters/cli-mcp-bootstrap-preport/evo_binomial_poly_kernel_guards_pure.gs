fn is_bool(x: int) -> int =
  (x == 0 || x == 1) ? 1 : 0;

fn lifted_nilpotent_ok(has_plan: int, has_depth: int, depth: int) -> int =
  (is_bool(has_plan) == 0 || is_bool(has_depth) == 0 || depth < 0) ? 0 :
  (has_plan == 1 && has_depth == 1 && depth <= 32) ? 1 : 0;

fn binomial_degree_ok(k: int) -> int =
  (k >= 0 && k <= 32) ? 1 : 0;

fn poly_kernel_meta_ok(dimension: int, workspace: int, status: int, expected_ws: int) -> int =
  (dimension == 34 && expected_ws > 0 && workspace == expected_ws && status >= 0 && status < workspace) ? 1 : 0;

fn poly_input_len_clamped(in_len: int, limit: int) -> int =
  (in_len < 0 || limit <= 0) ? 0 :
  (in_len > limit) ? limit : in_len;

fn poly_scope_extent_ok(workspace: int, data_words: int, raw_len: int) -> int =
  (workspace < 0 || data_words < 0 || raw_len < 0) ? 0 :
  ((4 * (workspace + data_words)) <= raw_len) ? 1 : 0;

fn poly_result_ok(entry_ret: int, status_word: int) -> int =
  (entry_ret == 1 && status_word == 1) ? 1 : 0;

fn main(op: int, a1: int, a2: int, a3: int, a4: int, a5: int, a6: int, tag: int) -> int =
  (tag == 25701) ? (
    (op == 0) ? lifted_nilpotent_ok(a1, a2, a3) :
    (op == 1) ? binomial_degree_ok(a1) :
    (op == 2) ? poly_kernel_meta_ok(a1, a2, a3, a4) :
    (op == 3) ? poly_input_len_clamped(a1, a2) :
    (op == 4) ? poly_scope_extent_ok(a1, a2, a3) :
    (op == 5) ? poly_result_ok(a1, a2) : 0
  ) : 0;
