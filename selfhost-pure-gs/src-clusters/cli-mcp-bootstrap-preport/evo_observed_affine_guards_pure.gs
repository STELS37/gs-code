// Pure-GS extraction: src/evolution.mjs:8246-8345 (synthesizeAffineFold + synthesizeObservedAffineFold guards)
// Zero-libc deterministic ELF64, 8-scalar uint32 ABI (<8q -> <q)

fn term_power_at(p0: int, p1: int) -> int =
  p0 == 0 ? p1 : 0;

fn term_power_valid(at: int) -> int =
  at <= 1 ? 1 : 0;

fn observed_fn_eligible(has_fn: int, req_len: int, ret_is_int: int, first3_all_int: int, param_len: int) -> int =
  (has_fn == 1 && req_len == 0 && ret_is_int == 1 && first3_all_int == 1 && param_len >= 3) ? 1 : 0;

fn graph_work_ok(work: int) -> int =
  work <= 8192 ? 1 : 0;

fn abstract_budget_ok(depth: int, work: int, is_int: int) -> int =
  (depth <= 192 && work <= 16384 && is_int == 1) ? 1 : 0;

fn term_bucket_target(at: int) -> int =
  at == 1 ? 1 : 0;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op == 0 ? term_power_at(a, b) :
  op == 1 ? term_power_valid(a) :
  op == 2 ? observed_fn_eligible(a, b, c, d, e) :
  op == 3 ? graph_work_ok(a) :
  op == 4 ? abstract_budget_ok(a, b, c) :
  op == 5 ? term_bucket_target(a) :
  99;
