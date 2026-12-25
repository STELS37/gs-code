fn positive(n:int) -> int = n > 0 ? 1 : 0;
fn arch_valid(is_qwen3:int) -> int = is_qwen3 != 0 ? 1 : 0;
fn dims_valid(h:int, d:int, v:int, layers:int, max_seq:int, heads:int, kv_heads:int) -> int =
  h <= 0 ? 0 :
  d <= 0 ? 0 :
  v != d ? 0 :
  layers <= 0 ? 0 :
  max_seq <= 0 ? 0 :
  heads <= 0 ? 0 :
  kv_heads <= 0 ? 0 : 1;
fn rope_valid(rope_p:int, rope_d:int, d:int, sliding_win:int, scale_none:int) -> int =
  rope_p != 0 ? (rope_d != d ? 0 : rope_tail(sliding_win, scale_none)) :
  rope_tail(sliding_win, scale_none);
fn rope_tail(sliding_win:int, scale_none:int) -> int =
  sliding_win != 0 ? 0 : scale_none == 0 ? 0 : 1;
fn vocab_valid(vocab:int, h:int, eos:int, bos:int) -> int =
  vocab <= 0 ? 0 :
  h <= 0 ? 0 :
  eos < 0 ? 0 :
  eos >= vocab ? 0 :
  bos < 0 ? 0 :
  bos >= vocab ? 0 : 1;
fn bos_resolved(bos_p:int, bos:int, eos:int) -> int = bos_p != 0 ? bos : eos;
fn shape_eq_1d(la:int, lb:int, a0:int, b0:int) -> int =
  la != lb ? 0 : a0 == b0 ? 1 : 0;
fn shape_eq_2d(la:int, lb:int, a0:int, b0:int, a1:int, b1:int) -> int =
  la != lb ? 0 : a0 != b0 ? 0 : a1 == b1 ? 1 : 0;
fn expected_tensor_count(layers:int, has_out:int, shapes_per_layer:int) -> int =
  (has_out != 0 ? 3 : 2) + layers * shapes_per_layer;
fn tensor_set_complete(actual:int, expected:int, unexpected:int, missing:int) -> int =
  actual != expected ? 0 :
  unexpected != 0 ? 0 :
  missing != 0 ? 0 : 1;
fn is_tied_embeddings(has_out:int) -> int = has_out == 0 ? 1 : 0;
fn embedding_bytes_f32(h:int, vocab:int) -> int = h * vocab * 4;
fn default_page_tokens(unused:int) -> int = unused >= 0 ? 64 : 64;
fn suffix_count(unused:int) -> int = unused >= 0 ? 11 : 11;
fn load_mode(shape_len:int) -> int =
  shape_len == 1 ? 1 : shape_len == 2 ? 2 : 0;
fn dispatch(op:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int) -> int =
  op == 0 ? positive(a) :
  op == 1 ? arch_valid(a) :
  op == 2 ? dims_valid(a, b, c, d, e, f, g) :
  op == 3 ? rope_valid(a, b, c, d, e) :
  op == 4 ? vocab_valid(a, b, c, d) :
  op == 5 ? bos_resolved(a, b, c) :
  op == 6 ? shape_eq_1d(a, b, c, d) :
  op == 7 ? shape_eq_2d(a, b, c, d, e, f) :
  op == 8 ? expected_tensor_count(a, b, c) :
  op == 9 ? tensor_set_complete(a, b, c, d) :
  op == 10 ? is_tied_embeddings(a) :
  op == 11 ? embedding_bytes_f32(a, b) :
  op == 12 ? default_page_tokens(a) :
  op == 13 ? suffix_count(a) :
  op == 14 ? load_mode(a) : 0;
