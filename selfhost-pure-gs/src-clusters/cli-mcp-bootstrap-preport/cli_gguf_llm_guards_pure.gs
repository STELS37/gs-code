// Pure-GS zero-libc port of src/cli.mjs importNativeGGUFLanguageModel config guards (W76).
// Mirrors lines 12805-12828.
// Scalar ABI (8 int64 inputs, 1 int64 result): (mode, a, b, c, d, e, f, g)
//   mode=0: selftest() -> 0 PASS, 1..12 fail code
//   mode=1: qwen3_arch_ok(is_qwen3) -> 1 ok, 0 unsupported
//   mode=2: qwen3_dims_ok(h, d, v, layers, max_seq, heads, kv_heads) -> 1 ok, 0 invalid
//   mode=3: qwen3_rope_ok(has_rope_dim, rope_dim, d, has_sliding_win, has_scaling, scaling_is_none) -> 1 ok, 0 invalid
//   mode=4: qwen3_vocab_tokens_ok(vocab_size, h, bos, eos) -> 1 ok, 0 invalid
//   mode=5: shape_pair_match(len_a, len_b, all_elems_eq) -> 1 match, 0 mismatch
//   mode=6: gguf_param_ok(has_tensor, shape_ok) -> 1 ok, 0 missing/incompatible

fn qwen3_arch_ok(is_qwen3:int) -> int =
  is_qwen3 != 0 ? 1 : 0;

fn qwen3_dims_ok(h:int, d:int, v:int, layers:int, max_seq:int, heads:int, kv_heads:int) -> int =
  (h > 0 && d > 0 && v == d && layers > 0 && max_seq > 0 && heads > 0 && kv_heads > 0) ? 1 : 0;

fn qwen3_rope_ok(has_rope_dim:int, rope_dim:int, d:int, has_sliding_win:int, has_scaling:int, scaling_is_none:int) -> int =
  (has_rope_dim != 0 && rope_dim != d) ? 0 :
  (has_sliding_win != 0 ? 0 :
  ((has_scaling != 0 && scaling_is_none == 0) ? 0 : 1));

fn qwen3_vocab_tokens_ok(vocab_size:int, h:int, bos:int, eos:int) -> int =
  (vocab_size > 0 && h > 0 && bos >= 0 && bos < vocab_size && eos >= 0 && eos < vocab_size) ? 1 : 0;

fn shape_pair_match(len_a:int, len_b:int, all_elems_eq:int) -> int =
  (len_a >= 0 && len_a == len_b && all_elems_eq != 0) ? 1 : 0;

fn gguf_param_ok(has_tensor:int, shape_ok:int) -> int =
  (has_tensor != 0 && shape_ok != 0) ? 1 : 0;

fn selftest() -> int =
  qwen3_arch_ok(1) != 1 ? 1 :
  (qwen3_arch_ok(0) != 0 ? 2 :
  (qwen3_dims_ok(1024, 128, 128, 28, 4096, 8, 4) != 1 ? 3 :
  (qwen3_dims_ok(1024, 128, 64, 28, 4096, 8, 4) != 0 ? 4 :
  (qwen3_rope_ok(1, 128, 128, 0, 0, 0) != 1 ? 5 :
  (qwen3_rope_ok(1, 64, 128, 0, 0, 0) != 0 ? 6 :
  (qwen3_rope_ok(0, 0, 128, 1, 0, 0) != 0 ? 7 :
  (qwen3_rope_ok(0, 0, 128, 0, 1, 0) != 0 ? 8 :
  (qwen3_vocab_tokens_ok(32000, 1024, 1, 2) != 1 ? 9 :
  (qwen3_vocab_tokens_ok(32000, 1024, 32000, 2) != 0 ? 10 :
  (shape_pair_match(2, 2, 1) != 1 ? 11 :
  (gguf_param_ok(1, 1) != 1 ? 12 : 0)))))))))));

fn main(mode:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int) -> int =
  mode == 0 ? selftest() :
  (mode == 1 ? qwen3_arch_ok(a) :
  (mode == 2 ? qwen3_dims_ok(a, b, c, d, e, f, g) :
  (mode == 3 ? qwen3_rope_ok(a, b, c, d, e, f) :
  (mode == 4 ? qwen3_vocab_tokens_ok(a, b, c, d) :
  (mode == 5 ? shape_pair_match(a, b, c) :
  (mode == 6 ? gguf_param_ok(a, b) : -99))))));
