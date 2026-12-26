// Pure-GS extraction: src/cli.mjs:20026-20125 (synthesizeSites budget/site/schema/solve & compactRestoredCandidate fallback guards)
// Zero-libc deterministic ELF64, 8-scalar uint32 ABI (<8q -> <q)

fn synth_budget_guard(is_safe_int: int, max_iter: int) -> int =
  (is_safe_int == 0 || max_iter < 1 || max_iter > 64) ? 9 : 1;

fn synth_site_guard(has_dup: int, hash_match: int, is_body: int, is_literal: int) -> int =
  has_dup == 1 ? 1 :
  hash_match == 0 ? 2 :
  (is_body == 0 || is_literal == 0) ? 3 : 0;

fn synth_schema_mode(site_count: int) -> int =
  site_count == 0 ? 9 :
  site_count == 1 ? 1 : 2;

fn synth_solve_status(sat_code: int) -> int =
  sat_code == 0 ? 0 :
  sat_code == 1 ? 1 : 2;

fn synth_compact_action(has_compact: int, accepted: int, goals_failed: int, affected_failed: int, outside_changed: int) -> int =
  has_compact == 0 ? 0 :
  accepted == 1 ? 1 :
  (goals_failed == 0 && affected_failed == 0 && outside_changed == 0) ? 2 : 3;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op == 0 ? synth_budget_guard(a, b) :
  op == 1 ? synth_site_guard(a, b, c, d) :
  op == 2 ? synth_schema_mode(a) :
  op == 3 ? synth_solve_status(a) :
  op == 4 ? synth_compact_action(a, b, c, d, e) : 9;
