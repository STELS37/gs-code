// Pure-GS visual revision change accounting, axis classification, evidence status & ranking core
// Extracted from gs-code/src/native-visual-revision.mjs (14,933 B, 238 L, io=0)
// Compiler: stack101-s3-unblock/gen4 (zero libc, static ELF64, dynamic_section=false)
// ABI: 8 non-negative u64 scalars (op, s1..s7) -> 1 signed i64 scalar
//
// Ops:
//   0: vr_change_removed(prev_len, retained)
//   1: vr_change_added(after_len, retained)
//   2: vr_edit_count(added, removed)
//   3: vr_axis_kind(edge_id)
//   4: vr_finding_is_obscured(code_id)
//   5: vr_collision_owner_valid(a, b)
//   6: vr_budget_truncated(generated, budget)
//   7: vr_diff_removed(old_n, next_n)
//   8: vr_diff_added(old_n, next_n)
//   9: vr_case_repaired(before_pass, after_pass)
//  10: vr_revision_status(removed_findings, new_findings)
//  11: vr_trial_compare(clean_a, remf_a, rem_a, clean_b, remf_b, rem_b)

fn vr_change_removed(prev_len: int, retained: int) -> int =
  prev_len - retained;

fn vr_change_added(after_len: int, retained: int) -> int =
  after_len - retained;

fn vr_edit_count(added: int, removed: int) -> int =
  added + removed;

fn vr_axis_kind(edge_id: int) -> int =
  (edge_id >= 1 && edge_id <= 3) ? 1 :
  ((edge_id >= 4 && edge_id <= 6) ? 2 : 0);

fn vr_finding_is_obscured(code_id: int) -> int =
  (code_id == 1 || code_id == 2) ? 1 : 0;

fn vr_collision_owner_valid(a: int, b: int) -> int =
  (a > 0 && b > 0 && a != b) ? 1 : 0;

fn vr_budget_truncated(generated: int, budget: int) -> int =
  (budget > 0) ? ((generated >= budget) ? 1 : 0) :
  ((generated >= 16) ? 1 : 0);

fn vr_diff_removed(old_n: int, next_n: int) -> int =
  (old_n > next_n) ? (old_n - next_n) : 0;

fn vr_diff_added(old_n: int, next_n: int) -> int =
  (next_n > old_n) ? (next_n - old_n) : 0;

fn vr_case_repaired(before_pass: int, after_pass: int) -> int =
  (before_pass == 0 && after_pass == 1) ? 1 : 0;

fn vr_revision_status(removed_findings: int, new_findings: int) -> int =
  (new_findings > 0) ? 2 :
  ((removed_findings > 0) ? 1 : 0);

fn vr_trial_compare(clean_a: int, remf_a: int, rem_a: int, clean_b: int, remf_b: int, rem_b: int) -> int =
  (clean_a > clean_b) ? -1 :
  ((clean_a < clean_b) ? 1 :
  ((remf_a > remf_b) ? -1 :
  ((remf_a < remf_b) ? 1 :
  ((rem_a < rem_b) ? -1 :
  ((rem_a > rem_b) ? 1 : 0)))));

fn main(op: int, s1: int, s2: int, s3: int, s4: int, s5: int, s6: int, s7: int) -> int =
  (op == 0) ? vr_change_removed(s1, s2) :
  ((op == 1) ? vr_change_added(s1, s2) :
  ((op == 2) ? vr_edit_count(s1, s2) :
  ((op == 3) ? vr_axis_kind(s1) :
  ((op == 4) ? vr_finding_is_obscured(s1) :
  ((op == 5) ? vr_collision_owner_valid(s1, s2) :
  ((op == 6) ? vr_budget_truncated(s1, s2) :
  ((op == 7) ? vr_diff_removed(s1, s2) :
  ((op == 8) ? vr_diff_added(s1, s2) :
  ((op == 9) ? vr_case_repaired(s1, s2) :
  ((op == 10) ? vr_revision_status(s1, s2) :
  ((op == 11) ? vr_trial_compare(s1, s2, s3, s4, s5, s6) : -1)))))))))));
