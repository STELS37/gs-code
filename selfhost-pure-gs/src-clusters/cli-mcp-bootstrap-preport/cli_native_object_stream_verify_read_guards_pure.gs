fn cli_tag() -> int = 29902;

fn dir_file_unchanged(dev_eq: int, ino_eq: int, size_eq: int, mtime_eq: int, ctime_eq: int) -> int =
  (dev_eq != 0 && ino_eq != 0 && size_eq != 0 && mtime_eq != 0 && ctime_eq != 0) ? 1 : 0;

fn stream_schema_kind_match(schema_eq: int, kind_is_agent_mem: int) -> int =
  (schema_eq != 0 && kind_is_agent_mem != 0) ? 1 : 0;

fn stream_meta_valid(rev_eq: int, has_own_field: int, hash_is_hex64: int) -> int =
  (rev_eq != 0 && has_own_field == 0 && hash_is_hex64 != 0) ? 1 : 0;

fn stream_page_step(row_offset: int, offset: int, row_len: int, total_len: int) -> int =
  row_offset != offset ? 0 :
  (offset + row_len) == total_len ? 1 :
  2;

fn stream_file_unchanged_no_ctime(dev_eq: int, ino_eq: int, size_eq: int, mtime_eq: int) -> int =
  (dev_eq != 0 && ino_eq != 0 && size_eq != 0 && mtime_eq != 0) ? 1 : 0;

fn verified_ordinal_valid(ordinal: int, count: int, has_row: int, digest_match: int) -> int =
  (ordinal < count && has_row != 0 && digest_match != 0) ? 1 : 0;

fn object_page_index(ordinal: int, page_size: int) -> int =
  page_size > 0 ? (ordinal / page_size) : 0;

fn read_record_meta_valid(has_field: int, rev_eq: int, has_payload: int, has_own_field: int) -> int =
  (has_field != 0 && rev_eq != 0 && has_payload != 0 && has_own_field == 0) ? 1 : 0;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op == 0 ? cli_tag() :
  op == 1 ? dir_file_unchanged(a, b, c, d, e) :
  op == 2 ? stream_schema_kind_match(a, b) :
  op == 3 ? stream_meta_valid(a, b, c) :
  op == 4 ? stream_page_step(a, b, c, d) :
  op == 5 ? stream_file_unchanged_no_ctime(a, b, c, d) :
  op == 6 ? verified_ordinal_valid(a, b, c, d) :
  op == 7 ? object_page_index(a, b) :
  op == 8 ? read_record_meta_valid(a, b, c, d) :
  999;
