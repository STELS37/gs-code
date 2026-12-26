fn cli_tag() -> int = 30702;

fn open_in_range(rev: int, from_rev: int, through_rev: int) -> int =
  (rev >= from_rev && rev <= through_rev) ? 1 : 0;

fn read_bounds_ok(length: int, offset: int, file_bytes: int) -> int =
  (offset <= file_bytes && length <= (file_bytes - offset)) ? 1 : 0;

fn block_span_first(offset: int, block_bytes: int) -> int =
  block_bytes == 0 ? 0 : (offset / block_bytes);

fn block_span_last(offset: int, length: int, block_bytes: int) -> int =
  (block_bytes == 0 || length == 0) ? 0 : ((offset + length - 1) / block_bytes);

fn pack_start_ok(start: int, count: int) -> int =
  (start >= 1 && count > 0 && ((start - 1) % count) == 0) ? 1 : 0;

fn already_packed(physical_files: int) -> int =
  physical_files == 1 ? 1 : 0;

fn chain_hash_match(has_entry: int, prev_eq: int) -> int =
  (has_entry == 1 && prev_eq == 1) ? 1 : 0;

fn large_program_paged(is_prog_obj: int, obj_len: int, page_size: int) -> int =
  (is_prog_obj == 1 && obj_len >= (page_size * 2)) ? 1 : 0;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op == 0 ? cli_tag() :
  op == 1 ? open_in_range(a, b, c) :
  op == 2 ? read_bounds_ok(a, b, c) :
  op == 3 ? block_span_first(a, b) :
  op == 4 ? block_span_last(a, b, c) :
  op == 5 ? pack_start_ok(a, b) :
  op == 6 ? already_packed(a) :
  op == 7 ? chain_hash_match(a, b) :
  op == 8 ? large_program_paged(a, b, c) :
  0;
