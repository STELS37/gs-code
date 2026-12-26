// Pure-GS extraction: src/mcp-stdio.mjs:6286-6385 (diagnose verify & repair gating guards)
// Zero-libc deterministic ELF64, 8-scalar uint32 ABI (<8q -> <q)

fn diagnose_compile_fail_route(all_errors: int, has_multi: int) -> int =
  (all_errors != 0 && has_multi != 0) ? 2 : 1;

fn diag_report_is_error(status_code: int) -> int =
  (status_code != 1 && status_code != 2) ? 1 : 0;

fn should_attempt_repair(repair_flag: int, diag_len: int) -> int =
  (repair_flag != 0 && diag_len > 0) ? 1 : 0;

fn goal_eligible(has_fn: int, ensures_len: int) -> int =
  (has_fn != 0 && ensures_len > 0) ? 1 : 0;

fn repair_accepted(is_solution: int, is_proven: int, hash_match: int) -> int =
  (is_solution != 0 && is_proven != 0 && hash_match != 0) ? 1 : 0;

fn should_fallback_wp_repair(has_repaired: int, repaired_ok: int) -> int =
  (has_repaired == 0 || repaired_ok == 0) ? 1 : 0;

fn autofix_present(fixes_len: int) -> int =
  fixes_len > 0 ? 1 : 0;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op == 0 ? diagnose_compile_fail_route(a, b) :
  op == 1 ? diag_report_is_error(a) :
  op == 2 ? should_attempt_repair(a, b) :
  op == 3 ? goal_eligible(a, b) :
  op == 4 ? repair_accepted(a, b, c) :
  op == 5 ? should_fallback_wp_repair(a, b) :
  op == 6 ? autofix_present(a) :
  99;
