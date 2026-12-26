// Pure-GS extraction: src/evolution.mjs:11146-11245 (separatedChoices, observedChoiceResult guards)
// Zero-libc deterministic ELF64, 8-scalar uint32 ABI (<8q -> <q)

fn sep_box_pair_ok(any_empty: int, has_prev_hi: int, has_curr_lo: int, prev_hi: int, curr_lo: int) -> int =
  any_empty != 0 ? 0 : ((has_prev_hi != 0 && has_curr_lo != 0 && prev_hi < curr_lo) ? 1 : 0);

fn sep_select_leaf(start: int, end: int) -> int =
  (end - start) == 1 ? 1 : 0;

fn obs_choice_pre_ok(has_cases: int, has_case_dep: int, tasks_len: int) -> int =
  (has_cases != 0 && has_case_dep != 0 && tasks_len > 0) ? 1 : 0;

fn obs_admitted_kind(is_true_guard: int, is_true_pred: int, is_false_pred: int, has_opposite: int) -> int =
  (is_true_guard != 0 || is_true_pred != 0) ? 1 :
  (is_false_pred != 0 ? (has_opposite != 0 ? 2 : 3) : 4);

fn obs_payload_mode(cond_any_false: int, type_is_ints: int, local_len: int, fixed_ok: int) -> int =
  cond_any_false != 0 ? 0 :
  ((type_is_ints != 0 && local_len > 0 && fixed_ok != 0) ? 1 : 2);

fn obs_body_kind(branches_len: int, complementary: int, a_is_not: int, separated_ok: int) -> int =
  branches_len == 0 ? 0 :
  (branches_len == 1 ? 1 :
  ((branches_len == 2 && complementary != 0) ? (a_is_not != 0 ? 2 : 3) :
  (separated_ok != 0 ? 4 : 5)));

fn obs_pairwise_disjoint_eligible(has_body: int, branches_len: int) -> int =
  (has_body == 0 && branches_len >= 2 && branches_len <= 8) ? 1 : 0;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op == 0 ? sep_box_pair_ok(a, b, c, d, e) :
  op == 1 ? sep_select_leaf(a, b) :
  op == 2 ? obs_choice_pre_ok(a, b, c) :
  op == 3 ? obs_admitted_kind(a, b, c, d) :
  op == 4 ? obs_payload_mode(a, b, c, d) :
  op == 5 ? obs_body_kind(a, b, c, d) :
  op == 6 ? obs_pairwise_disjoint_eligible(a, b) : 0;
