// Pure-GS memory postings summary validation, slab/dense/sparse geometry & stats core
// Extracted from gs-code/src/native-memory-postings.mjs (10,708 B, 211 L, io=0)
// Compiler: stack101-s3-unblock/gen4 (zero libc, static ELF64, dynamic_section=false)
// ABI: 8 non-negative u64 scalars (op, a, b, c, d, e, f, g) -> 1 signed i64 scalar

fn mp_task_valid(rev_ok: int, base_ok: int, uniq_ok: int, fn_len: int, goals_ok: int, goal_cnt: int, has_tid: int) -> int =
  (rev_ok != 0) ?
    ((base_ok != 0) ?
      ((uniq_ok != 0) ?
        ((goals_ok != 0) ?
          ((goal_cnt >= 1) ?
            ((goal_cnt >= fn_len) ?
              ((fn_len >= 1) ? ((has_tid == 0) ? 1 : 0) : 0) : 0) : 0) : 0) : 0) : 0) : 0;

fn mp_handoff_valid(rev_ok: int, base_ok: int, uniq_ok: int, fn_len: int, cand_ok: int, op_cnt: int, tid_ok: int) -> int =
  (rev_ok != 0) ?
    ((base_ok != 0) ?
      ((uniq_ok != 0) ?
        ((cand_ok != 0) ?
          ((op_cnt >= fn_len) ?
            ((tid_ok != 0) ? 1 : 0) : 0) : 0) : 0) : 0) : 0;

fn mp_task_ref_ok(has_tid: int, task_is_task: int, task_rev: int, rev: int) -> int =
  (has_tid == 0) ? 1 :
    ((task_is_task != 0) ? ((task_rev <= rev) ? 1 : 0) : 0);

fn mp_key_count(fn_len: int, has_goals: int, is_handoff: int, has_tid: int) -> int =
  1 + fn_len + ((has_goals != 0) ? 1 : 0) + ((is_handoff != 0) ? ((has_tid != 0) ? 1 : 0) : 0);

fn mp_merge_size(prefix_size: int, tail_size: int) -> int =
  prefix_size + tail_size;

fn mp_seq_valid(seq: int, prefix_count: int) -> int =
  (seq >= 1) ? ((seq > prefix_count) ? 1 : 0) : 0;

fn mp_append_action(seq: int, last: int) -> int =
  (seq == last) ? 0 : ((seq < last) ? (0 - 1) : 1);

fn mp_grow_slab_len(cur_len: int) -> int =
  ((cur_len * 2) <= 4096) ? (cur_len * 2) : 4096;

fn mp_dense_to_sparse(offset: int, size: int) -> int =
  ((offset + 1) > (16 * (size + 1))) ? 1 : 0;

fn mp_dense_grow_words(cur_words: int, needed_word: int) -> int =
  (needed_word >= cur_words) ?
    (((needed_word + 1) >= (cur_words * 2)) ? (needed_word + 1) : (cur_words * 2)) :
    cur_words;

fn mp_sparse_to_dense(size: int, first: int, last: int, is_pow2: int) -> int =
  (size >= 32) ?
    ((is_pow2 != 0) ?
      (((last - first + 1) <= (8 * size)) ? 1 : 0) : 0) : 0;

fn mp_small_to_sparse(size: int, fits_u32: int) -> int =
  (size < 4) ? ((fits_u32 != 0) ? 0 : 1) : 1;

fn mp_singleton_next(fits_u32: int) -> int =
  (fits_u32 != 0) ? 1 : 2;

fn mp_dense_in_range(seq: int, first: int, last: int) -> int =
  (seq >= first) ? ((seq <= last) ? 1 : 0) : 0;

fn mp_stats_groups(local_g: int, prefix_g: int, overlap: int) -> int =
  local_g + prefix_g - overlap;

fn mp_stats_entries(local_e: int, prefix_e: int) -> int =
  local_e + prefix_e;

fn mp_dispatch_lo(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  (op == 0) ? mp_task_valid(a, b, c, d, e, f, g) :
  ((op == 1) ? mp_handoff_valid(a, b, c, d, e, f, g) :
   ((op == 2) ? mp_task_ref_ok(a, b, c, d) :
    ((op == 3) ? mp_key_count(a, b, c, d) :
     ((op == 4) ? mp_merge_size(a, b) :
      ((op == 5) ? mp_seq_valid(a, b) :
       ((op == 6) ? mp_append_action(a, b) :
        mp_grow_slab_len(a)))))));

fn mp_dispatch_hi(op: int, a: int, b: int, c: int, d: int) -> int =
  (op == 8) ? mp_dense_to_sparse(a, b) :
  ((op == 9) ? mp_dense_grow_words(a, b) :
   ((op == 10) ? mp_sparse_to_dense(a, b, c, d) :
    ((op == 11) ? mp_small_to_sparse(a, b) :
     ((op == 12) ? mp_singleton_next(a) :
      ((op == 13) ? mp_dense_in_range(a, b, c) :
       ((op == 14) ? mp_stats_groups(a, b, c) :
        ((op == 15) ? mp_stats_entries(a, b) : (0 - 1))))))));

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  (op <= 7) ? mp_dispatch_lo(op, a, b, c, d, e, f, g) : mp_dispatch_hi(op, a, b, c, d);
