// Pure-GS Qwen4 wide residual, mixer, tiling & PLE validation core
// Extracted from gs-code/src/native-tensor-qwen4-wide.mjs (10,639 B, 157 L, io=0)
// Compiler: stack101-s3-unblock/gen4 (zero libc, static ELF64, dynamic_section=false)
// ABI: 8 non-negative u64 scalars (op, s1..s7) -> 1 signed i64 scalar
//
// Ops:
//   0: qw_config_ok(h, streams, rank, layer_count, max_len)     // all > 0
//   1: qw_width(h, streams)                                     // h * streams
//   2: qw_mixer_count(layer_count)                              // 2 * layer_count + 1
//   3: qw_mixer_stage_ok(layer, layer_count, kind)              // kind: 0=attn,1=ffn,2=head
//   4: qw_vocab_ok(vocab_size)                                  // vocab_size > 0
//   5: qw_tile_count(tile_cols, vocab_size, j)                  // min(tile_cols, vocab_size-j)
//   6: qw_head_cache_evict(cache_size)                          // cache_size > 6
//   7: qw_ple_layer_ok(layer, layer_count)                      // 0 <= layer < layer_count
//   8: qw_token_id_ok(token, vocab_size)                        // 0 <= token < vocab_size
//   9: qw_context_ok(prior_len, tok_len, max_len)               // prior + tok <= max_len
//  10: qw_revision_ok(has_expected, expected_rev, prior_rev)    // !has || expected == prior
//  11: qw_ple_layer_match(a_layer, b_layer)                     // a_layer == b_layer
//  12: qw_embed_offset(i, width, s, h)                          // i * width + s * h
//  13: qw_ple_state_bytes(state_bytes, ple_layer_count)         // state_bytes * ple_layer_count
//  14: qw_logits_size(m, vocab_size)                            // m * vocab_size

fn qw_config_ok(h: int, streams: int, rank: int, layer_count: int, max_len: int) -> int =
  (h > 0 && streams > 0 && rank > 0 && layer_count > 0 && max_len > 0) ? 1 : 0;

fn qw_width(h: int, streams: int) -> int =
  h * streams;

fn qw_mixer_count(layer_count: int) -> int =
  2 * layer_count + 1;

fn qw_mixer_stage_ok(layer: int, layer_count: int, kind: int) -> int =
  (kind == 2 || (layer >= 0 && layer < layer_count && (kind == 0 || kind == 1))) ? 1 : 0;

fn qw_vocab_ok(vocab_size: int) -> int =
  (vocab_size > 0) ? 1 : 0;

fn qw_tile_count(tile_cols: int, vocab_size: int, j: int) -> int =
  (j >= vocab_size) ? 0 : ((tile_cols < vocab_size - j) ? tile_cols : vocab_size - j);

fn qw_head_cache_evict(cache_size: int) -> int =
  (cache_size > 6) ? 1 : 0;

fn qw_ple_layer_ok(layer: int, layer_count: int) -> int =
  (layer >= 0 && layer < layer_count) ? 1 : 0;

fn qw_token_id_ok(token: int, vocab_size: int) -> int =
  (token >= 0 && token < vocab_size) ? 1 : 0;

fn qw_context_ok(prior_len: int, tok_len: int, max_len: int) -> int =
  (prior_len + tok_len <= max_len) ? 1 : 0;

fn qw_revision_ok(has_expected: int, expected_rev: int, prior_rev: int) -> int =
  (has_expected == 0 || expected_rev == prior_rev) ? 1 : 0;

fn qw_ple_layer_match(a_layer: int, b_layer: int) -> int =
  (a_layer == b_layer) ? 1 : 0;

fn qw_embed_offset(i: int, width: int, s: int, h: int) -> int =
  i * width + s * h;

fn qw_ple_state_bytes(state_bytes: int, ple_layer_count: int) -> int =
  state_bytes * ple_layer_count;

fn qw_logits_size(m: int, vocab_size: int) -> int =
  m * vocab_size;

fn qw_lo(op: int, s1: int, s2: int, s3: int, s4: int, s5: int) -> int =
  (op == 0) ? qw_config_ok(s1, s2, s3, s4, s5) :
  ((op == 1) ? qw_width(s1, s2) :
  ((op == 2) ? qw_mixer_count(s1) :
  ((op == 3) ? qw_mixer_stage_ok(s1, s2, s3) :
  ((op == 4) ? qw_vocab_ok(s1) :
  ((op == 5) ? qw_tile_count(s1, s2, s3) :
  ((op == 6) ? qw_head_cache_evict(s1) : qw_ple_layer_ok(s1, s2)))))));

fn qw_hi(op: int, s1: int, s2: int, s3: int, s4: int) -> int =
  (op == 8) ? qw_token_id_ok(s1, s2) :
  ((op == 9) ? qw_context_ok(s1, s2, s3) :
  ((op == 10) ? qw_revision_ok(s1, s2, s3) :
  ((op == 11) ? qw_ple_layer_match(s1, s2) :
  ((op == 12) ? qw_embed_offset(s1, s2, s3, s4) :
  ((op == 13) ? qw_ple_state_bytes(s1, s2) :
  ((op == 14) ? qw_logits_size(s1, s2) : -1))))));

fn main(op: int, s1: int, s2: int, s3: int, s4: int, s5: int, s6: int, s7: int) -> int =
  (op <= 7) ? qw_lo(op, s1, s2, s3, s4, s5) : qw_hi(op, s1, s2, s3, s4);
