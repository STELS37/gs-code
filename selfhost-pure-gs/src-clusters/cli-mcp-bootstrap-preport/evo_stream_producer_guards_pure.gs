// Pure-GS extraction: src/evolution.mjs:7546-7645 (demand-directed finite-sequence producer virtualizer guards)
// Zero-libc deterministic ELF64, 8-scalar uint32 ABI (<8q -> <q)

fn work_tick_ok(work: int) -> int =
  (work + 1) > 192 ? 0 : (work + 1);

fn root_allowed(product: int, op_id: int, is_iter: int) -> int =
  is_iter == 1 ? 0 : ((product == 1 || (op_id >= 1 && op_id <= 11)) ? 1 : 0);

fn filter_total_ok(is_filter: int, is_total: int) -> int =
  (is_filter == 1 && is_total == 0) ? 0 : 1;

fn elem_type_ok(product: int, is_ints: int, is_seq: int, is_text: int, has_plan: int) -> int =
  product == 1 ? 1 : ((is_ints == 1 || is_seq == 1 || (is_text == 1 && has_plan == 1)) ? 1 : 0);

fn fold_rec_kind(is_vec: int, is_affine: int) -> int =
  is_vec == 1 ? 1 : (is_affine == 1 ? 2 : 0);

fn producer_kind(is_mf: int, is_total: int, has_app: int, is_cat: int) -> int =
  (is_mf == 1 && is_total == 1) ? 1 : (has_app == 1 ? 2 : (is_cat == 1 ? 3 : 4));

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op == 0 ? work_tick_ok(a) :
  op == 1 ? root_allowed(a, b, c) :
  op == 2 ? filter_total_ok(a, b) :
  op == 3 ? elem_type_ok(a, b, c, d, e) :
  op == 4 ? fold_rec_kind(a, b) :
  op == 5 ? producer_kind(a, b, c, d) :
  99;
