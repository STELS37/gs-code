// Pure-GS native relations store cursor, rebase, replay & schema-evolution core
// Extracted from gs-code/src/native-relations-store.mjs (12,690 B, 204 L, io=0)
// Compiler: stack101-s3-unblock/gen4 (zero libc, static ELF64, dynamic_section=false)
// ABI: 8 non-negative u64 scalars (op, s1..s7) -> 1 signed i64 scalar
//
// Ops:
//   0: rs_is_guarded_tx(has_guards, has_op, has_expected_rev)
//   1: rs_can_rebase(guarded, rebases)                  // max 16 rebases
//   2: rs_poison_on_err(attempted)
//   3: rs_change_cursor_valid(after_rev, has_through, through_rev, limit)
//   4: rs_cursor_within_head(after_rev, has_through, through_rev, head_rev)
//   5: rs_changes_remaining(target_rev, cursor)
//   6: rs_next_after_rev(after_rev, target_rev, limit)
//   7: rs_replay_entry_ok(expected_rev, head_rev, changed, result_rev, entry_rev)
//   8: rs_upgrade_allowed(evolving, expected_rev, head_rev, same_model)
//   9: rs_evolve_new_rel_ok(supplied_count)
//  10: rs_evolve_existing_ok(key_match, field_types_match, missing_def, extra_def, removed_rels)
//  11: rs_sync_needed(replayed)

fn rs_is_guarded_tx(has_guards: int, has_op: int, has_expected_rev: int) -> int =
  ((has_guards == 1 || has_op == 1) && has_expected_rev == 0) ? 1 : 0;

fn rs_can_rebase(guarded: int, rebases: int) -> int =
  (guarded == 1 && rebases < 16) ? 1 : 0;

fn rs_poison_on_err(attempted: int) -> int =
  (attempted == 1) ? 1 : 0;

fn rs_change_cursor_valid(after_rev: int, has_through: int, through_rev: int, limit: int) -> int =
  (after_rev >= 0 && limit >= 0 && (has_through == 0 || through_rev >= after_rev)) ? 1 : 0;

fn rs_cursor_within_head(after_rev: int, has_through: int, through_rev: int, head_rev: int) -> int =
  (after_rev <= head_rev && (has_through == 0 || through_rev <= head_rev)) ? 1 : 0;

fn rs_changes_remaining(target_rev: int, cursor: int) -> int =
  (target_rev > cursor) ? (target_rev - cursor) : 0;

fn rs_next_after_rev(after_rev: int, target_rev: int, limit: int) -> int =
  (limit == 0 || after_rev >= target_rev) ? after_rev :
  ((after_rev + limit < target_rev) ? (after_rev + limit) : target_rev);

fn rs_replay_entry_ok(expected_rev: int, head_rev: int, changed: int, result_rev: int, entry_rev: int) -> int =
  (expected_rev == head_rev && changed == 1 && result_rev == entry_rev) ? 1 : 0;

fn rs_upgrade_allowed(evolving: int, expected_rev: int, head_rev: int, same_model: int) -> int =
  (evolving == 1 && expected_rev == head_rev && same_model == 0) ? 1 : 0;

fn rs_evolve_new_rel_ok(supplied_count: int) -> int =
  (supplied_count == 0) ? 1 : 0;

fn rs_evolve_existing_ok(key_match: int, types_match: int, missing_def: int, extra_def: int, removed_rels: int) -> int =
  (key_match == 1 && types_match == 1 && missing_def == 0 && extra_def == 0 && removed_rels == 0) ? 1 : 0;

fn rs_sync_needed(replayed: int) -> int =
  (replayed > 0) ? 1 : 0;

fn main(op: int, s1: int, s2: int, s3: int, s4: int, s5: int, s6: int, s7: int) -> int =
  (op == 0) ? rs_is_guarded_tx(s1, s2, s3) :
  ((op == 1) ? rs_can_rebase(s1, s2) :
  ((op == 2) ? rs_poison_on_err(s1) :
  ((op == 3) ? rs_change_cursor_valid(s1, s2, s3, s4) :
  ((op == 4) ? rs_cursor_within_head(s1, s2, s3, s4) :
  ((op == 5) ? rs_changes_remaining(s1, s2) :
  ((op == 6) ? rs_next_after_rev(s1, s2, s3) :
  ((op == 7) ? rs_replay_entry_ok(s1, s2, s3, s4, s5) :
  ((op == 8) ? rs_upgrade_allowed(s1, s2, s3, s4) :
  ((op == 9) ? rs_evolve_new_rel_ok(s1) :
  ((op == 10) ? rs_evolve_existing_ok(s1, s2, s3, s4, s5) :
  ((op == 11) ? rs_sync_needed(s1) : -1)))))))))));
