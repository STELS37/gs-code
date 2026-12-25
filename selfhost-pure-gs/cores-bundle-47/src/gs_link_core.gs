// Pure-GS static linker & total-call composition policy core
// Extracted from gs-code/src/native-link.mjs (7,994 B, 154 L, io=0)
// Compiler: stack101-s3-unblock/gen4 (zero libc, static ELF64, dynamic_section=false)
// ABI: 8 non-negative u64 scalars (op, s1..s7) -> 1 signed i64 scalar
//
// Ops:
//   0: nl_inputs_ok(is_array, len)
//   1: nl_symbol_collision(in_params)
//   2: nl_next_serial(serial)
//   3: nl_args_unchanged(all_eq)
//   4: nl_is_cross_share(is_comp_share, prog_idx, impl_prog_idx)
//   5: nl_compose_root_ok(has_root)
//   6: nl_tick_ok(work, max_work)
//   7: nl_tick_next(work, max_work)
//   8: nl_sub_admit(is_total, has_callee)              // -1=err,0=partial,1=ok
//   9: nl_app_cache_hit(has_key)
//  10: nl_call_action(has_callee, has_sel, sel, total) // 0=err,1=keep,2=partial,3=sub
//  11: nl_iter_action(allow_iter, is_total)            // 0=unmodeled,1=partial,2=ok
//  12: nl_dep_cmp(a, b)                                // -1/0/1
//  13: nl_inline_entry_ok(has_root, is_total)
//  14: nl_compose_status_ok(status_code)               // 1=equivalent
//  15: nl_total_work(calls, reused, work)              // work + calls + reused

fn nl_inputs_ok(is_array: int, len: int) -> int =
  (is_array != 0 && len >= 1) ? 1 : 0;

fn nl_symbol_collision(in_params: int) -> int =
  (in_params != 0) ? 1 : 0;

fn nl_next_serial(serial: int) -> int =
  serial + 1;

fn nl_args_unchanged(all_eq: int) -> int =
  (all_eq != 0) ? 1 : 0;

fn nl_is_cross_share(is_comp_share: int, prog_idx: int, impl_prog_idx: int) -> int =
  (is_comp_share != 0 && prog_idx != impl_prog_idx) ? 1 : 0;

fn nl_compose_root_ok(has_root: int) -> int =
  (has_root != 0) ? 1 : 0;

fn nl_tick_ok(work: int, max_work: int) -> int =
  (work + 1 <= max_work) ? 1 : 0;

fn nl_tick_next(work: int, max_work: int) -> int =
  (work + 1 <= max_work) ? work + 1 : -1;

fn nl_sub_admit(is_total: int, has_callee: int) -> int =
  (has_callee == 0) ? -1 : ((is_total != 0) ? 1 : 0);

fn nl_app_cache_hit(has_key: int) -> int =
  (has_key != 0) ? 1 : 0;

fn nl_call_action(has_callee: int, has_sel: int, sel: int, is_total: int) -> int =
  (has_callee == 0) ? 0 :
  ((has_sel != 0 && sel == 0) ? ((is_total != 0) ? 1 : 2) : 3);

fn nl_iter_action(allow_iter: int, is_total: int) -> int =
  (allow_iter == 0) ? 0 : ((is_total == 0) ? 1 : 2);

fn nl_dep_cmp(a: int, b: int) -> int =
  (a < b) ? -1 : ((a > b) ? 1 : 0);

fn nl_inline_entry_ok(has_root: int, is_total: int) -> int =
  (has_root != 0 && is_total != 0) ? 1 : 0;

fn nl_compose_status_ok(status_code: int) -> int =
  (status_code == 1) ? 1 : 0;

fn nl_total_work(calls: int, reused: int, work: int) -> int =
  work + calls + reused;

fn nl_lo(op: int, s1: int, s2: int, s3: int) -> int =
  (op == 0) ? nl_inputs_ok(s1, s2) :
  ((op == 1) ? nl_symbol_collision(s1) :
  ((op == 2) ? nl_next_serial(s1) :
  ((op == 3) ? nl_args_unchanged(s1) :
  ((op == 4) ? nl_is_cross_share(s1, s2, s3) :
  ((op == 5) ? nl_compose_root_ok(s1) :
  ((op == 6) ? nl_tick_ok(s1, s2) : nl_tick_next(s1, s2)))))));

fn nl_hi(op: int, s1: int, s2: int, s3: int, s4: int) -> int =
  (op == 8) ? nl_sub_admit(s1, s2) :
  ((op == 9) ? nl_app_cache_hit(s1) :
  ((op == 10) ? nl_call_action(s1, s2, s3, s4) :
  ((op == 11) ? nl_iter_action(s1, s2) :
  ((op == 12) ? nl_dep_cmp(s1, s2) :
  ((op == 13) ? nl_inline_entry_ok(s1, s2) :
  ((op == 14) ? nl_compose_status_ok(s1) :
  ((op == 15) ? nl_total_work(s1, s2, s3) : -1)))))));

fn main(op: int, s1: int, s2: int, s3: int, s4: int, s5: int, s6: int, s7: int) -> int =
  (op <= 7) ? nl_lo(op, s1, s2, s3) : nl_hi(op, s1, s2, s3, s4);
