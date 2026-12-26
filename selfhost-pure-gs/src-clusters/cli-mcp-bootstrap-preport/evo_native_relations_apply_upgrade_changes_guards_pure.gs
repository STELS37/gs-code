fn evo_tag() -> int = 29901;

fn refresh_model_hash_ok(active_hash_match: int) -> int =
  active_hash_match != 0 ? 1 : 0;

fn apply_is_guarded(has_guards: int, has_op: int, has_expected_rev: int) -> int =
  ((has_guards != 0 || has_op != 0) && has_expected_rev == 0) ? 1 : 0;

fn apply_should_rebase(guarded: int, rebases: int) -> int =
  (guarded != 0 && rebases < 16) ? 1 : 0;

fn apply_should_poison(is_conflict: int, attempted: int) -> int =
  (is_conflict == 0 && attempted != 0) ? 1 : 0;

fn upgrade_admit(evolving: int, expected_rev: int, head_rev: int) -> int =
  evolving == 0 ? 0 :
  expected_rev == head_rev ? 1 :
  2;

fn upgrade_is_noop(next_hash_eq_prev: int) -> int =
  next_hash_eq_prev != 0 ? 1 : 0;

fn changes_cursor_valid(after_rev: int, has_through: int, through_rev: int, include_bool: int) -> int =
  ((has_through == 0 || through_rev >= after_rev) && include_bool != 0) ? 1 : 0;

fn changes_ahead_check(after_rev: int, has_through: int, through_rev: int, head_rev: int) -> int =
  (after_rev > head_rev || (has_through != 0 && through_rev > head_rev)) ? 0 : 1;

fn changes_loop_continue(limit: int, cursor: int, target_rev: int, tx_len: int) -> int =
  (limit > 0 && cursor < target_rev && tx_len < limit) ? 1 : 0;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op == 0 ? evo_tag() :
  op == 1 ? refresh_model_hash_ok(a) :
  op == 2 ? apply_is_guarded(a, b, c) :
  op == 3 ? apply_should_rebase(a, b) :
  op == 4 ? apply_should_poison(a, b) :
  op == 5 ? upgrade_admit(a, b, c) :
  op == 6 ? upgrade_is_noop(a) :
  op == 7 ? changes_cursor_valid(a, b, c, d) :
  op == 8 ? changes_ahead_check(a, b, c, d) :
  op == 9 ? changes_loop_continue(a, b, c, d) :
  999;
