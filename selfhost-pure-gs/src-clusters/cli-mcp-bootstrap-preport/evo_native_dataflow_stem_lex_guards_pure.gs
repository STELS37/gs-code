// Pure-GS W295 guard module: evo_native_dataflow_stem_lex_guards_pure
// Source: src/evolution.mjs:23946-24045 (query remaining, preview/apply route, dataflow queue, stem extent, lexical tokens)

fn tag_id() -> int = 29501;

fn query_remaining(total: int, offset: int, rows_len: int) -> int =
  total > offset + rows_len ? total - offset - rows_len : 0;

fn preview_apply_route(has_operation: int) -> int =
  has_operation > 0 ? 1 : 2;

fn queue_swap_needed(parent_rank: int, item_rank: int) -> int =
  parent_rank <= item_rank ? 0 : 1;

fn queue_pick_right(has_right: int, right_rank: int, left_rank: int) -> int =
  (has_right > 0 && right_rank < left_rank) ? 1 : 0;

fn stem_use_shared_mem(text_len: int, header_len: int) -> int =
  text_len + header_len <= 16384 ? 1 : 0;

fn stem_extent_valid(out_len: int, text_len: int, whole_text: int) -> int =
  (out_len > text_len || (whole_text == 0 && out_len == 0)) ? 0 : 1;

fn lexical_char_action(is_token_char: int, is_mark: int, last_latin: int, has_word: int) -> int =
  is_token_char > 0 ? 1 :
  (is_mark > 0 && last_latin > 0) ? 2 :
  has_word > 0 ? 3 : 0;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op == 1 ? tag_id() :
  op == 2 ? query_remaining(a, b, c) :
  op == 3 ? preview_apply_route(a) :
  op == 4 ? queue_swap_needed(a, b) :
  op == 5 ? queue_pick_right(a, b, c) :
  op == 6 ? stem_use_shared_mem(a, b) :
  op == 7 ? stem_extent_valid(a, b, c) :
  op == 8 ? lexical_char_action(a, b, c, d) :
  0;
