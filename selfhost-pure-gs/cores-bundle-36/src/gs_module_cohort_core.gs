// Pure-GS module cohort admission, provenance, import & revision validation core
// Extracted from gs-code/src/native-module-cohort.mjs (10,918 B, 157 L, io=0)
// Compiler: stack101-s3-unblock/gen4 (zero libc, static ELF64, dynamic_section=false)
// ABI: 8 non-negative u64 scalars (op, s1..s7) -> 1 signed i64 scalar
//
// Ops:
//   0: mc_pair_ok(has_prior, has_baseline)                     // !!prior === !!baseline
//   1: mc_input_nonempty(input_count)                          // input_count >= 1
//   2: mc_decl_nonempty(decl_count)                            // decl_count >= 1
//   3: mc_dep_ok(known, is_self, is_dup)                       // known & !self & !dup
//   4: mc_provenance_ok(has_owner, is_generated)               // owned || generated
//   5: mc_owner_pick(has_pinned, pinned, has_users, min_user)  // pinned else min_user else -1
//   6: mc_helper_owner_valid(owner, path_count)                // 0 <= owner < path_count
//   7: mc_owner_resolved(is_owned, is_generated)               // !(generated && !owned)
//   8: mc_needs_import_edge(owner_eq_self, is_owned)           // is_owned && !self
//   9: mc_import_allowed(allow_flag)                           // allow_flag == 1
//  10: mc_prefix_owner_ok(before_owner, after_owner)           // before == after
//  11: mc_revision_ok(head_exists, expected_rev, head_rev)     // head && expected == head
//  12: mc_root_ok(has_expected, expected_root, actual_root)    // !has || expected == actual
//  13: mc_compare_relation(schema_eq, hash_eq, diff_count)     // 0=same-id, 1=same-decl, 2=diff
//  14: mc_reconstruct_ok(fresh_hash, pinned_hash)              // fresh == pinned

fn mc_pair_ok(has_prior: int, has_baseline: int) -> int =
  (has_prior == has_baseline) ? 1 : 0;

fn mc_input_nonempty(input_count: int) -> int =
  (input_count >= 1) ? 1 : 0;

fn mc_decl_nonempty(decl_count: int) -> int =
  (decl_count >= 1) ? 1 : 0;

fn mc_dep_ok(known: int, is_self: int, is_dup: int) -> int =
  (known == 1 && is_self == 0 && is_dup == 0) ? 1 : 0;

fn mc_provenance_ok(has_owner: int, is_generated: int) -> int =
  (has_owner == 1 || is_generated == 1) ? 1 : 0;

fn mc_owner_pick(has_pinned: int, pinned: int, has_users: int, min_user: int) -> int =
  (has_pinned == 1) ? pinned : ((has_users == 1) ? min_user : -1);

fn mc_helper_owner_valid(owner: int, path_count: int) -> int =
  (owner >= 0 && owner < path_count) ? 1 : 0;

fn mc_owner_resolved(is_owned: int, is_generated: int) -> int =
  (is_generated == 1 && is_owned == 0) ? 0 : 1;

fn mc_needs_import_edge(owner_eq_self: int, is_owned: int) -> int =
  (is_owned == 1 && owner_eq_self == 0) ? 1 : 0;

fn mc_import_allowed(allow_flag: int) -> int =
  (allow_flag == 1) ? 1 : 0;

fn mc_prefix_owner_ok(before_owner: int, after_owner: int) -> int =
  (before_owner == after_owner) ? 1 : 0;

fn mc_revision_ok(head_exists: int, expected_rev: int, head_rev: int) -> int =
  (head_exists == 1 && expected_rev == head_rev) ? 1 : 0;

fn mc_root_ok(has_expected: int, expected_root: int, actual_root: int) -> int =
  (has_expected == 0 || expected_root == actual_root) ? 1 : 0;

fn mc_compare_relation(schema_eq: int, hash_eq: int, diff_count: int) -> int =
  (schema_eq == 1 && hash_eq == 1) ? 0 :
  ((diff_count == 0 && schema_eq == 1) ? 1 : 2);

fn mc_reconstruct_ok(fresh_hash: int, pinned_hash: int) -> int =
  (fresh_hash == pinned_hash) ? 1 : 0;

fn mc_lo(op: int, s1: int, s2: int, s3: int, s4: int) -> int =
  (op == 0) ? mc_pair_ok(s1, s2) :
  ((op == 1) ? mc_input_nonempty(s1) :
  ((op == 2) ? mc_decl_nonempty(s1) :
  ((op == 3) ? mc_dep_ok(s1, s2, s3) :
  ((op == 4) ? mc_provenance_ok(s1, s2) :
  ((op == 5) ? mc_owner_pick(s1, s2, s3, s4) :
  ((op == 6) ? mc_helper_owner_valid(s1, s2) : mc_owner_resolved(s1, s2)))))));

fn mc_hi(op: int, s1: int, s2: int, s3: int) -> int =
  (op == 8) ? mc_needs_import_edge(s1, s2) :
  ((op == 9) ? mc_import_allowed(s1) :
  ((op == 10) ? mc_prefix_owner_ok(s1, s2) :
  ((op == 11) ? mc_revision_ok(s1, s2, s3) :
  ((op == 12) ? mc_root_ok(s1, s2, s3) :
  ((op == 13) ? mc_compare_relation(s1, s2, s3) :
  ((op == 14) ? mc_reconstruct_ok(s1, s2) : -1))))));

fn main(op: int, s1: int, s2: int, s3: int, s4: int, s5: int, s6: int, s7: int) -> int =
  (op <= 7) ? mc_lo(op, s1, s2, s3, s4) : mc_hi(op, s1, s2, s3);
