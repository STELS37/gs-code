fn is_bool(x: int) -> int =
  (x == 0 || x == 1) ? 1 : 0;

fn evidence_disposition(status_code: int, has_fn: int, has_ce: int, has_rp: int) -> int =
  (is_bool(has_fn) == 0 || is_bool(has_ce) == 0 || is_bool(has_rp) == 0) ? 0 :
  (status_code == 2 || status_code == 3) ? 1 :
  (status_code != 1) ? 0 :
  (has_fn == 0 || has_ce == 0) ? 2 :
  (has_rp == 0) ? 3 : 4;

fn admission_work_ok(work_count: int) -> int =
  (work_count >= 0 && work_count < 4096) ? 1 : 0;

fn admission_node_class(is_if: int, is_and: int, is_or: int, is_inv: int, is_total: int, is_call: int, has_callee: int) -> int =
  (is_bool(is_if) == 0 || is_bool(is_and) == 0 || is_bool(is_or) == 0 ||
   is_bool(is_inv) == 0 || is_bool(is_total) == 0 || is_bool(is_call) == 0 || is_bool(has_callee) == 0) ? 0 :
  (is_if == 1) ? 1 :
  (is_and == 1) ? 2 :
  (is_or == 1) ? 3 :
  (is_inv == 0 || is_total == 1) ? 4 :
  (is_call == 0 || has_callee == 0) ? 0 : 5;

fn compact_repair_eligible(nodes: int, depth: int, max_nodes: int) -> int =
  (nodes < 0 || depth < 0 || max_nodes < 0) ? 0 :
  (nodes <= max_nodes && depth <= 96) ? 1 : 0;

fn admission_both_kind(a_true: int, b_true: int) -> int =
  (is_bool(a_true) == 0 || is_bool(b_true) == 0) ? 0 :
  (a_true == 1) ? 1 :
  (b_true == 1) ? 2 : 3;

fn admission_choose_kind(same_ref: int, a_true: int, b_true: int) -> int =
  (is_bool(same_ref) == 0 || is_bool(a_true) == 0 || is_bool(b_true) == 0) ? 0 :
  (same_ref == 1 || (a_true == 1 && b_true == 1)) ? 1 : 2;

fn main(op: int, a1: int, a2: int, a3: int, a4: int, a5: int, a6: int, tag: int) -> int =
  (tag == 25702) ? (
    (op == 0) ? evidence_disposition(a1, a2, a3, a4) :
    (op == 1) ? admission_work_ok(a1) :
    (op == 2) ? admission_node_class(a1, a2, a3, a4, a5, a6, 1) :
    (op == 3) ? compact_repair_eligible(a1, a2, a3) :
    (op == 4) ? admission_both_kind(a1, a2) :
    (op == 5) ? admission_choose_kind(a1, a2, a3) :
    (op == 6) ? admission_node_class(a1, a2, a3, a4, a5, a6, 0) : 0
  ) : 0;
