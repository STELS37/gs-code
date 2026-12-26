fn is_bool(x: int) -> int =
  (x == 0 || x == 1) ? 1 : 0;

fn add_variant_accept(has_body: int, affordable: int, same_body: int, seen: int) -> int =
  (is_bool(has_body) == 0 || is_bool(affordable) == 0 || is_bool(same_body) == 0 || is_bool(seen) == 0) ? 0 :
  (has_body == 1 && affordable == 1 && same_body == 0 && seen == 0) ? 1 : 0;

fn repair_dag_acyclic_ok(ready_len: int, queue_len: int) -> int =
  (ready_len < 0 || queue_len < 0) ? 0 :
  (ready_len == queue_len) ? 1 : 0;

fn repair_site_full_coverage(mask: int, required: int) -> int =
  (mask < 0 || required < 0) ? 0 :
  (mask == required && required > 0) ? 1 : 0;

fn root_op_needed(has_expr: int, same_id: int) -> int =
  (is_bool(has_expr) == 0 || is_bool(same_id) == 0) ? 0 :
  (has_expr == 1 && same_id == 0) ? 1 : 0;

fn restoration_enabled(contract_rest: int, cached: int) -> int =
  (is_bool(contract_rest) == 0 || is_bool(cached) == 0) ? 0 :
  (contract_rest == 0) ? 0 :
  (cached == 1) ? 1 : 2;

fn ordinary_proj_source(has_rel: int, has_conj: int) -> int =
  (is_bool(has_rel) == 0 || is_bool(has_conj) == 0) ? 0 :
  (has_rel == 1) ? 1 :
  (has_conj == 1) ? 2 : 0;

fn main(op: int, a1: int, a2: int, a3: int, a4: int, a5: int, a6: int, tag: int) -> int =
  (tag == 26102) ? (
    (op == 0) ? add_variant_accept(a1, a2, a3, a4) :
    (op == 1) ? repair_dag_acyclic_ok(a1, a2) :
    (op == 2) ? repair_site_full_coverage(a1, a2) :
    (op == 3) ? root_op_needed(a1, a2) :
    (op == 4) ? restoration_enabled(a1, a2) :
    (op == 5) ? ordinary_proj_source(a1, a2) : 0
  ) : 0;
