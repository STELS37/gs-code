// Pure-GS extraction: src/mcp-stdio.mjs:7986-8085 (llama2.c checkpoint & tokenizer guards)
// Zero-libc deterministic ELF64, 8-scalar uint32 ABI (<8q -> <q)

fn llama2c_hdr_len_ok(byte_len: int) -> int =
  byte_len >= 28 ? 1 : 0;

fn llama2c_dims_ok(q: int, k: int, d: int, v: int) -> int =
  (q > 0 && k > 0 && d > 0 && v > 0 && (q % k) == 0 && (d % 2) == 0 && v <= 16777216) ? 1 : 0;

fn llama2c_group_size_ok(has_gs: int, is_int_fmt: int, gs_pos: int) -> int =
  (has_gs == 0 || (is_int_fmt != 0 && gs_pos != 0)) ? 1 : 0;

fn tok_header_ok(vocab_size: int, bytes_len: int) -> int =
  (vocab_size >= 259 && vocab_size <= 16777216 && bytes_len >= 4 + 8 * vocab_size) ? 1 : 0;

fn tok_piece_ok(length: int, max_len: int, pos_plus_len: int, bytes_len: int, has_nul: int, is_dup: int) -> int =
  (length > 0 && length <= max_len && pos_plus_len <= bytes_len && has_nul == 0 && is_dup == 0) ? 1 : 0;

fn tok_id_in_range(id_val: int, vocab_size: int) -> int =
  id_val < vocab_size ? 1 : 0;

fn tok_decode_action(skip_special: int, id_val: int) -> int =
  (skip_special != 0 && (id_val == 1 || id_val == 2)) ? 1 :
  ((id_val >= 3 && id_val < 259) ? 2 : 3);

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op == 0 ? llama2c_hdr_len_ok(a) :
  op == 1 ? llama2c_dims_ok(a, b, c, d) :
  op == 2 ? llama2c_group_size_ok(a, b, c) :
  op == 3 ? tok_header_ok(a, b) :
  op == 4 ? tok_piece_ok(a, b, c, d, e, f) :
  op == 5 ? tok_id_in_range(a, b) :
  op == 6 ? tok_decode_action(a, b) : 0;
