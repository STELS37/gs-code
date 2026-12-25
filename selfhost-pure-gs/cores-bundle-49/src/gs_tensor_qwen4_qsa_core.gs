// Pure-GS Qwen4 QSA geometry, layer/session validation & cache-byte accounting core
// Extracted from gs-code/src/native-tensor-qwen4-qsa.mjs (7,791 B, 106 L, io=0)
// Compiler: stack101-s3-unblock/gen4 (zero libc, static ELF64, dynamic_section=false)
// ABI: 8 non-negative u64 scalars (op, a, b, c, d, e, f, g) -> 1 signed i64 scalar

fn q4q_positive(n: int) -> int =
  (n > 0) ? 1 : 0;

fn q4q_same_len(a_len: int, b_len: int, all_eq: int) -> int =
  (a_len == b_len) ? ((all_eq == 1) ? 1 : 0) : 0;

fn q4q_geom_ok(layer_cnt: int, max_len: int, rec_len: int, rat_len: int, sec_len: int) -> int =
  (layer_cnt <= 0) ? 0 :
    ((max_len <= 0) ? 0 :
      ((rec_len != layer_cnt) ? 0 :
        ((rat_len != layer_cnt) ? 0 :
          ((sec_len == 4) ? 1 : 0))));

fn q4q_ratio_ok(is_recurrent: int, ratio: int) -> int =
  (is_recurrent == 1) ?
    ((ratio == 0) ? 1 : 0) :
    ((ratio > 0) ? 1 : 0);

fn q4q_rotary_sections_ok(s0: int, s1: int, s2: int, s3: int, rotary_width: int) -> int =
  (((s0 + s1 + s2 + s3) * 2) == rotary_width) ? 1 : 0;

fn q4q_param_ok(has_tensor: int, has_bytes: int, shape_match: int) -> int =
  (has_tensor == 1) ? ((has_bytes == 1) ? ((shape_match == 1) ? 1 : 0) : 0) : 0;

fn q4q_restore_ok(has_saved: int, saved_layer: int, layer: int) -> int =
  (has_saved == 1) ? ((saved_layer == layer) ? 1 : 0) : 0;

fn q4q_step_ok(m: int, prior_len: int, max_len: int, has_exp_rev: int, exp_rev: int, prior_rev: int) -> int =
  (m <= 0) ? 0 :
    (((prior_len + m) > max_len) ? 0 :
      ((has_exp_rev == 1) ? ((exp_rev == prior_rev) ? 1 : 0) : 1));

fn q4q_placement_delta(after_val: int, before_val: int) -> int =
  after_val - before_val;

fn q4q_batch_ok(has_layer: int, is_arr: int, req_len: int) -> int =
  (has_layer == 1) ? ((is_arr == 1) ? ((req_len >= 1) ? 1 : 0) : 0) : 0;

fn q4q_batch_item_ok(has_saved: int, saved_layer: int, layer: int, seen: int) -> int =
  (has_saved != 1) ? 0 :
    ((saved_layer != layer) ? 0 :
      ((seen == 0) ? 1 : 0));

fn q4q_parent_ok(has_parent: int, parent: int, staged_len: int) -> int =
  (has_parent == 1) ? ((parent < staged_len) ? 1 : 0) : 1;

fn q4q_end_length(has_parent: int, prior_len: int, parent_end: int, m: int) -> int =
  ((has_parent == 1) ? parent_end : prior_len) + m;

fn q4q_batch_commit_ok(m: int, end_len: int, max_len: int, has_exp_rev: int, exp_rev: int, prior_rev: int) -> int =
  (m <= 0) ? 0 :
    ((end_len > max_len) ? 0 :
      ((has_exp_rev == 1) ? ((exp_rev == prior_rev) ? 1 : 0) : 1));

fn q4q_kv_bytes_per_token(qsa_layers: int, kv_heads: int, head_width: int, value_width: int) -> int =
  qsa_layers * kv_heads * (head_width + value_width) * 4;

fn q4q_pooled_index_bytes(qsa_layers: int, index_width: int) -> int =
  qsa_layers * index_width * 4;

fn q4q_dispatch_lo(op: int, a: int, b: int, c: int, d: int, e: int, f: int) -> int =
  (op == 0) ? q4q_positive(a) :
    ((op == 1) ? q4q_same_len(a, b, c) :
      ((op == 2) ? q4q_geom_ok(a, b, c, d, e) :
        ((op == 3) ? q4q_ratio_ok(a, b) :
          ((op == 4) ? q4q_rotary_sections_ok(a, b, c, d, e) :
            ((op == 5) ? q4q_param_ok(a, b, c) :
              ((op == 6) ? q4q_restore_ok(a, b, c) :
                q4q_step_ok(a, b, c, d, e, f)))))));

fn q4q_dispatch_hi(op: int, a: int, b: int, c: int, d: int, e: int, f: int) -> int =
  (op == 8) ? q4q_placement_delta(a, b) :
    ((op == 9) ? q4q_batch_ok(a, b, c) :
      ((op == 10) ? q4q_batch_item_ok(a, b, c, d) :
        ((op == 11) ? q4q_parent_ok(a, b, c) :
          ((op == 12) ? q4q_end_length(a, b, c, d) :
            ((op == 13) ? q4q_batch_commit_ok(a, b, c, d, e, f) :
              ((op == 14) ? q4q_kv_bytes_per_token(a, b, c, d) :
                ((op == 15) ? q4q_pooled_index_bytes(a, b) : (0 - 1))))))));

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  (op <= 7) ? q4q_dispatch_lo(op, a, b, c, d, e, f) : q4q_dispatch_hi(op, a, b, c, d, e, f);
