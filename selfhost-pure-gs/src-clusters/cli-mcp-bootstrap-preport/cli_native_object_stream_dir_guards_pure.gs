fn cli_tag() -> int = 29702;

fn stream_base_valid(file_size: int, base: int) -> int =
  file_size == base ? 1 : 0;

fn stream_page_size_valid(page_size: int, max_page_size: int) -> int =
  (page_size >= 1 && page_size <= max_page_size) ? 1 : 0;

fn stream_pub_valid(has_field: int, has_payload: int, has_own_field: int, count: int, has_produce: int) -> int =
  (has_field != 0 && has_payload != 0 && has_own_field == 0 && count > 0 && count <= 4294967295 && has_produce != 0) ? 1 : 0;

fn stream_pages(count: int, page_size: int) -> int =
  page_size > 0 ? ((count + page_size - 1) / page_size) : 0;

fn stream_read_source(ordinal: int, cur_start: int, prior_start: int, prior_len: int) -> int =
  ordinal >= cur_start ? 1 :
  (prior_len > 0 && ordinal >= prior_start && ordinal < (prior_start + prior_len)) ? 2 :
  3;

fn stream_final_ok(written: int, count: int, file_size: int, base: int, offset: int) -> int =
  (written == count && file_size == (base + offset)) ? 1 : 0;

fn dir_buffers_valid(index_len: int, digests_len: int, pages: int, index_size: int) -> int =
  (index_len == (pages * index_size) && digests_len == (pages * 32)) ? 1 : 0;

fn dir_page_in_range(page: int, pages: int) -> int =
  page < pages ? 1 : 0;

fn dir_layout_end_ok(row_offset: int, end_off: int, row_len: int, total_len: int) -> int =
  row_offset != end_off ? 0 :
  (end_off + row_len) == total_len ? 1 :
  2;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op == 0 ? cli_tag() :
  op == 1 ? stream_base_valid(a, b) :
  op == 2 ? stream_page_size_valid(a, b) :
  op == 3 ? stream_pub_valid(a, b, c, d, e) :
  op == 4 ? stream_pages(a, b) :
  op == 5 ? stream_read_source(a, b, c, d) :
  op == 6 ? stream_final_ok(a, b, c, d, e) :
  op == 7 ? dir_buffers_valid(a, b, c, d) :
  op == 8 ? dir_page_in_range(a, b) :
  op == 9 ? dir_layout_end_ok(a, b, c, d) :
  999;
