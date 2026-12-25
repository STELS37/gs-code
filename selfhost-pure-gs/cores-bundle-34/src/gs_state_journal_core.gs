// Pure-GS state journal revision, delta mode & conflict validation core
// Extracted from gs-code/src/native-state-journal.mjs (11,286 B, 188 L, io=0 regex scan)
// Compiler: stack101-s3-unblock/gen4 (zero libc, static ELF64, dynamic_section=false)
// ABI: 8 non-negative u64 scalars (op, a, b, c, d, e, f, g) -> 1 signed i64 scalar
//
// Ops:
//   0: sj_valid_rev(n)
//   1: sj_rev(origin_rev, head_rev)
//   2: sj_next_rev(cur_rev)
//   3: sj_assert_open(closed, poisoned)
//   4: sj_token_valid(has_token, journal_rev, has_head_hash)
//   5: sj_snapshot_valid(model_match, rev, state_hash_match)
//   6: sj_checkpoint_rev_ok(restored_rev, origin_rev, cp_head_rev)
//   7: sj_replay_base_ok(exp_rev, cur_rev, before_hash_match, is_arr, origin_rev, entry_rev)
//   8: sj_delta_mode(has_vd, is_rec, has_seq, is_seq, item_keys)
//   9: sj_replace_valid(before_eq_item, canon_eq_after, before_eq_canon)
//  10: sj_delta_changed_ok(before_eq_canon)
//  11: sj_replay_hash_ok(computed_match)
//  12: sj_init_action(has_journal, if_absent)
//  13: sj_prepare_ok(has_head, req_exp_rev, cur_rev, has_exp_hash, exp_hash_match)
//  14: sj_apply_status(prep_ok, changed_len)
//  15: sj_apply_written(prep_ok, changed_len)

fn sj_max_safe() -> int = 9007199254740991;

fn sj_valid_rev(n: int) -> int =
  (n < 0) ? 0 : ((n > sj_max_safe()) ? 0 : 1);

fn sj_rev(origin_rev: int, head_rev: int) -> int =
  (sj_valid_rev(origin_rev) == 0) ? (0 - 1) :
  ((sj_valid_rev(head_rev) == 0) ? (0 - 1) :
   ((origin_rev > sj_max_safe() - head_rev) ? (0 - 1) : (origin_rev + head_rev)));

fn sj_next_rev(cur_rev: int) -> int =
  (sj_valid_rev(cur_rev) == 0) ? (0 - 1) :
  ((cur_rev >= sj_max_safe()) ? (0 - 1) : (cur_rev + 1));

fn sj_assert_open(closed: int, poisoned: int) -> int =
  (closed != 0) ? 1 : ((poisoned != 0) ? 2 : 0);

fn sj_token_valid(has_token: int, journal_rev: int, has_head_hash: int) -> int =
  (has_token == 0) ? 0 :
  ((sj_valid_rev(journal_rev) == 0) ? 0 :
   ((has_head_hash == 0) ? 0 : 1));

fn sj_snapshot_valid(model_match: int, rev: int, state_hash_match: int) -> int =
  (model_match != 1) ? 0 :
  ((sj_valid_rev(rev) == 0) ? 0 :
   ((state_hash_match != 1) ? 0 : 1));

fn sj_checkpoint_rev_ok(restored_rev: int, origin_rev: int, cp_head_rev: int) -> int =
  (sj_rev(origin_rev, cp_head_rev) < 0) ? 0 :
  ((restored_rev == sj_rev(origin_rev, cp_head_rev)) ? 1 : 0);

fn sj_replay_base_ok(exp_rev: int, cur_rev: int, before_hash_match: int, is_arr: int, origin_rev: int, entry_rev: int) -> int =
  (exp_rev != cur_rev) ? 0 :
  ((before_hash_match != 1) ? 0 :
   ((is_arr != 1) ? 0 :
    ((sj_rev(origin_rev, entry_rev) >= 0) ? 1 : 0)));

fn sj_delta_mode(has_vd: int, is_rec: int, has_seq: int, is_seq: int, item_keys: int) -> int =
  (has_vd != 0) ? (((is_rec != 0) ? ((item_keys == 2) ? 1 : 0) : 0)) :
  ((has_seq != 0) ? (((is_seq != 0) ? ((item_keys == 2) ? 2 : 0) : 0)) : 3);

fn sj_replace_valid(before_eq_item: int, canon_eq_after: int, before_eq_canon: int) -> int =
  (before_eq_item != 1) ? 0 :
  ((canon_eq_after != 1) ? 0 :
   ((before_eq_canon == 0) ? 1 : 0));

fn sj_delta_changed_ok(before_eq_canon: int) -> int =
  (before_eq_canon == 0) ? 1 : 0;

fn sj_replay_hash_ok(computed_match: int) -> int =
  (computed_match == 1) ? 1 : 0;

fn sj_init_action(has_journal: int, if_absent: int) -> int =
  (has_journal == 0) ? 0 : ((if_absent != 0) ? 1 : 2);

fn sj_prepare_ok(has_head: int, req_exp_rev: int, cur_rev: int, has_exp_hash: int, exp_hash_match: int) -> int =
  (has_head == 0) ? 1 :
  ((req_exp_rev != cur_rev) ? 2 :
   ((has_exp_hash != 0) ? ((exp_hash_match == 0) ? 3 : 0) : 0));

fn sj_apply_status(prep_ok: int, changed_len: int) -> int =
  (prep_ok != 1) ? 0 : ((changed_len < 0) ? 0 : 1);

fn sj_apply_written(prep_ok: int, changed_len: int) -> int =
  (prep_ok != 1) ? 0 : ((changed_len < 0) ? 0 : changed_len);

fn sj_dispatch_lo(op: int, a: int, b: int, c: int, d: int, e: int, f: int) -> int =
  (op == 0) ? sj_valid_rev(a) :
  ((op == 1) ? sj_rev(a, b) :
   ((op == 2) ? sj_next_rev(a) :
    ((op == 3) ? sj_assert_open(a, b) :
     ((op == 4) ? sj_token_valid(a, b, c) :
      ((op == 5) ? sj_snapshot_valid(a, b, c) :
       ((op == 6) ? sj_checkpoint_rev_ok(a, b, c) :
        sj_replay_base_ok(a, b, c, d, e, f)))))));

fn sj_dispatch_hi(op: int, a: int, b: int, c: int, d: int, e: int) -> int =
  (op == 8) ? sj_delta_mode(a, b, c, d, e) :
  ((op == 9) ? sj_replace_valid(a, b, c) :
   ((op == 10) ? sj_delta_changed_ok(a) :
    ((op == 11) ? sj_replay_hash_ok(a) :
     ((op == 12) ? sj_init_action(a, b) :
      ((op == 13) ? sj_prepare_ok(a, b, c, d, e) :
       ((op == 14) ? sj_apply_status(a, b) :
        ((op == 15) ? sj_apply_written(a, b) : (0 - 999))))))));

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  (op <= 7) ? sj_dispatch_lo(op, a, b, c, d, e, f) : sj_dispatch_hi(op, a, b, c, d, e);
