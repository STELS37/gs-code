// Pure-GS Transformer tensor decoder configuration, shape & step admission core
// Extracted from gs-code/src/native-tensor-decoder.mjs (15,219 B, io=0)
// Compiler: stack101-s3-unblock/gen4 (zero libc, static ELF64, dynamic_section=false)
// ABI: 8 signed i64 scalars (op, s1..s7) -> 1 signed i64 scalar
//
// Ops:
//   0: td_config_valid(h, q_heads, kv_heads, head_width, inter_size, page_tokens, rope_code)
//   1: td_q_dim(query_heads, head_width)
//   2: td_kv_dim(kv_heads, head_width)
//   3: td_layer_param_elems(h, q_heads, kv_heads, head_width, inter_size, qk_norm)
//   4: td_layer_param_bytes_f32(h, q_heads, kv_heads, head_width, inter_size, qk_norm)
//   5: td_param_count_per_layer(qk_norm)
//   6: td_truncate_valid(cur_len, new_len, has_exp_rev, exp_rev, cur_rev)
//   7: td_execution_strategy_ok(exec_code, is_wasm_simd, has_wasm_residency)
//   8: td_rope_layout_ok(rope_code)
//   9: td_shared_savings(logical_bytes, physical_bytes)
//  10: td_evaluated_layer_rows(new_tokens, layer_count)
//  11: td_defaults(which)

fn td_is_even_lo(n: int) -> int =
  (n == 2) ? 1 :
  ((n == 4) ? 1 :
  ((n == 6) ? 1 :
  ((n == 8) ? 1 :
  ((n == 10) ? 1 :
  ((n == 12) ? 1 :
  ((n == 14) ? 1 :
  ((n == 16) ? 1 : 0)))))));

fn td_is_even_hi(n: int) -> int =
  (n == 24) ? 1 :
  ((n == 32) ? 1 :
  ((n == 40) ? 1 :
  ((n == 48) ? 1 :
  ((n == 56) ? 1 :
  ((n == 64) ? 1 :
  ((n == 80) ? 1 :
  ((n == 96) ? 1 :
  ((n == 112) ? 1 :
  ((n == 128) ? 1 :
  ((n == 160) ? 1 :
  ((n == 192) ? 1 :
  ((n == 256) ? 1 :
  ((n == 320) ? 1 :
  ((n == 384) ? 1 :
  ((n == 512) ? 1 : 0)))))))))))))));

fn td_is_even(n: int) -> int =
  (n <= 0) ? 0 :
  ((n <= 16) ? td_is_even_lo(n) : td_is_even_hi(n));

fn td_mult_lo(q: int, k: int) -> int =
  (q == k) ? 1 :
  ((q == (k * 2)) ? 1 :
  ((q == (k * 3)) ? 1 :
  ((q == (k * 4)) ? 1 :
  ((q == (k * 5)) ? 1 :
  ((q == (k * 6)) ? 1 : 0)))));

fn td_mult_hi(q: int, k: int) -> int =
  (q == (k * 7)) ? 1 :
  ((q == (k * 8)) ? 1 :
  ((q == (k * 12)) ? 1 :
  ((q == (k * 16)) ? 1 :
  ((q == (k * 24)) ? 1 :
  ((q == (k * 32)) ? 1 :
  ((q == (k * 64)) ? 1 : 0))))));

fn td_is_multiple_head(q: int, k: int) -> int =
  (k <= 0) ? 0 :
  ((q < k) ? 0 :
  ((td_mult_lo(q, k) == 1) ? 1 : td_mult_hi(q, k)));

fn td_rope_layout_ok(rope_code: int) -> int =
  (rope_code == 0) ? 1 : ((rope_code == 1) ? 1 : 0);

fn td_dims_pos(h: int, qh: int, kvh: int, hw: int, inter: int, page: int) -> int =
  (h > 0) ?
    ((qh > 0) ?
      ((kvh > 0) ?
        ((hw > 0) ?
          ((inter > 0) ?
            ((page > 0) ? 1 : 0) : 0) : 0) : 0) : 0) : 0;

fn td_config_valid(h: int, qh: int, kvh: int, hw: int, inter: int, page: int, rope: int) -> int =
  (td_dims_pos(h, qh, kvh, hw, inter, page) == 1) ?
    ((td_is_even(hw) == 1) ?
      ((td_is_multiple_head(qh, kvh) == 1) ?
        td_rope_layout_ok(rope) : 0) : 0) : 0;

fn td_q_dim(qh: int, hw: int) -> int = qh * hw;
fn td_kv_dim(kvh: int, hw: int) -> int = kvh * hw;

fn td_qknorm_elems(hw: int, qk_norm: int) -> int =
  (qk_norm != 0) ? (hw * 2) : 0;

fn td_layer_param_elems(h: int, qh: int, kvh: int, hw: int, inter: int, qk_norm: int) -> int =
  h + h * (qh * hw) + h * (kvh * hw) + h * (kvh * hw) + (qh * hw) * h +
  td_qknorm_elems(hw, qk_norm) +
  h + h * inter + h * inter + inter * h;

fn td_layer_param_bytes_f32(h: int, qh: int, kvh: int, hw: int, inter: int, qk_norm: int) -> int =
  4 * td_layer_param_elems(h, qh, kvh, hw, inter, qk_norm);

fn td_param_count_per_layer(qk_norm: int) -> int =
  (qk_norm != 0) ? 11 : 9;

fn td_truncate_valid(cur_len: int, new_len: int, has_exp_rev: int, exp_rev: int, cur_rev: int) -> int =
  (new_len >= 0) ?
    ((new_len <= cur_len) ?
      ((has_exp_rev == 0) ? 1 : ((exp_rev == cur_rev) ? 1 : 0)) : 0) : 0;

fn td_execution_strategy_ok(exec_code: int, is_wasm_simd: int, has_residency: int) -> int =
  (exec_code < 0) ? 0 :
  ((exec_code > 3) ? 0 :
  ((exec_code == 2) ? ((is_wasm_simd != 0) ? 1 : 0) :
  ((has_residency == 0) ? 1 : 0)));

fn td_shared_savings(logical_bytes: int, physical_bytes: int) -> int =
  logical_bytes - physical_bytes;

fn td_evaluated_layer_rows(new_tokens: int, layer_count: int) -> int =
  new_tokens * layer_count;

fn td_defaults(which: int) -> int =
  (which == 0) ? 64 :
  ((which == 1) ? 10000 :
  ((which == 2) ? 4 :
  ((which == 3) ? 1 :
  ((which == 4) ? 9 :
  ((which == 5) ? 11 : -1)))));

fn main(op: int, s1: int, s2: int, s3: int, s4: int, s5: int, s6: int, s7: int) -> int =
  (op == 0) ? td_config_valid(s1, s2, s3, s4, s5, s6, s7) :
  ((op == 1) ? td_q_dim(s1, s2) :
  ((op == 2) ? td_kv_dim(s1, s2) :
  ((op == 3) ? td_layer_param_elems(s1, s2, s3, s4, s5, s6) :
  ((op == 4) ? td_layer_param_bytes_f32(s1, s2, s3, s4, s5, s6) :
  ((op == 5) ? td_param_count_per_layer(s1) :
  ((op == 6) ? td_truncate_valid(s1, s2, s3, s4, s5) :
  ((op == 7) ? td_execution_strategy_ok(s1, s2, s3) :
  ((op == 8) ? td_rope_layout_ok(s1) :
  ((op == 9) ? td_shared_savings(s1, s2) :
  ((op == 10) ? td_evaluated_layer_rows(s1, s2) :
  ((op == 11) ? td_defaults(s1) : -1)))))))))));
