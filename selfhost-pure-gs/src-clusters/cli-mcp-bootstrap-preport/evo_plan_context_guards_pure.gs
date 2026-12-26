// Pure-GS extraction: src/evolution.mjs:6446-6545 (planContext + arithmetic op weights)
// Zero-libc deterministic ELF64, 8-scalar uint32 ABI (<8q -> <q)

fn flags_ok4(a: int, b: int, c: int, d: int) -> int =
  (a <= 1 && b <= 1 && c <= 1 && d <= 1) ? 1 : 0;

fn plan_bucket(has_prof: int, has_rw: int, prof_hit: int, rw_hit: int) -> int =
  flags_ok4(has_prof, has_rw, prof_hit, rw_hit) == 0 ? 99 :
  (has_prof == 1 ? (has_rw == 0 ? 2 : 3) : (has_rw == 0 ? 0 : 1));

fn plan_alloc_mask(has_prof: int, has_rw: int, prof_hit: int, rw_hit: int) -> int =
  flags_ok4(has_prof, has_rw, prof_hit, rw_hit) == 0 ? 99 :
  ((has_prof == 1 && prof_hit == 0) ? 1 : 0) +
  ((has_rw == 1 && rw_hit == 0) ? 2 : 0);

fn plan_is_ordinary(has_prof: int, has_rw: int) -> int =
  (has_prof <= 1 && has_rw <= 1) ? (has_rw == 0 ? 1 : 0) : 99;

fn op_valid(op_code: int) -> int =
  op_code <= 3 ? 1 : 0;

fn op_weight_kind(op_code: int) -> int =
  op_code <= 2 ? 1 : (op_code == 3 ? 2 : 0);

fn plan_cache_hit(has_prof: int, has_rw: int, prof_hit: int, rw_hit: int) -> int =
  flags_ok4(has_prof, has_rw, prof_hit, rw_hit) == 0 ? 99 :
  (has_prof == 1 ? (has_rw == 0 ? prof_hit : ((prof_hit == 1 && rw_hit == 1) ? 1 : 0)) :
                   (has_rw == 0 ? 1 : rw_hit));

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op == 0 ? plan_bucket(a, b, c, d) :
  op == 1 ? plan_alloc_mask(a, b, c, d) :
  op == 2 ? plan_is_ordinary(a, b) :
  op == 3 ? op_valid(a) :
  op == 4 ? op_weight_kind(a) :
  op == 5 ? plan_cache_hit(a, b, c, d) :
  99;
