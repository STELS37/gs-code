fn record_checksum_ok(hash_ok: int, is_stream: int, body_hash_eq: int) -> int =
  (hash_ok != 0 && (is_stream != 0 || body_hash_eq != 0)) ? 1 : 0;

fn publish_staged_outcome(link_ok: int, is_eexist: int, post_link_err: int) -> int =
  (link_ok == 0 && is_eexist != 0) ? 0 :
  (link_ok == 0 ? 2 :
  (post_link_err != 0 ? 3 : 1));

fn publish_canonical_mode(is_buffer: int, has_publisher: int) -> int =
  is_buffer == 0 ? 0 :
  (has_publisher != 0 ? 2 : 1);

fn publish_file_mode(has_encoded: int, has_publisher: int) -> int =
  has_encoded != 0 ? 1 :
  (has_publisher != 0 ? 2 : 3);

fn open_journal_retention_schema_ok(is_undef: int, is_string: int, non_empty: int) -> int =
  (is_undef != 0 || (is_string != 0 && non_empty != 0)) ? 1 : 0;

fn open_journal_identity_ok(kind_is_str: int, kind_non_empty: int, hash_ok: int) -> int =
  (kind_is_str != 0 && kind_non_empty != 0 && hash_ok != 0) ? 1 : 0;

fn open_journal_separate_retention_ok(separate: int, has_schema: int) -> int =
  (separate != 0 && has_schema == 0) ? 0 : 1;

fn open_journal_stream_retention_ok(stream_ret: int, has_schema: int, kind_is_agent_mem: int, object_pages: int) -> int =
  (stream_ret != 0 && (has_schema == 0 || kind_is_agent_mem == 0 || object_pages == 0)) ? 0 : 1;

fn validate_record_entry(schema_eq: int, kind_eq: int, id_eq: int, rev_eq: int, prev_ok: int, has_payload: int) -> int =
  (schema_eq != 0 && kind_eq != 0 && id_eq != 0 && rev_eq != 0 && prev_ok != 0 && has_payload != 0) ? 1 : 0;

fn cursor_issued_ok(in_issued: int) -> int =
  in_issued != 0 ? 1 : 0;

fn same_file_identity(dev_eq: int, ino_eq: int, size_eq: int, mtime_eq: int, check_ctime: int, ctime_eq: int) -> int =
  (dev_eq != 0 && ino_eq != 0 && size_eq != 0 && mtime_eq != 0 && (check_ctime == 0 || ctime_eq != 0)) ? 1 : 0;

fn valid_revision_read(rev_valid: int, cache_hit: int) -> int =
  rev_valid == 0 ? 0 : (cache_hit != 0 ? 2 : 1);

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op == 1 ? 27902 :
  (op == 2 ? record_checksum_ok(a, b, c) :
  (op == 3 ? publish_staged_outcome(a, b, c) :
  (op == 4 ? publish_canonical_mode(a, b) :
  (op == 5 ? publish_file_mode(a, b) :
  (op == 6 ? open_journal_retention_schema_ok(a, b, c) :
  (op == 7 ? open_journal_identity_ok(a, b, c) :
  (op == 8 ? open_journal_separate_retention_ok(a, b) :
  (op == 9 ? open_journal_stream_retention_ok(a, b, c, d) :
  (op == 10 ? validate_record_entry(a, b, c, d, e, f) :
  (op == 11 ? cursor_issued_ok(a) :
  (op == 12 ? same_file_identity(a, b, c, d, e, f) :
  (op == 13 ? valid_revision_read(a, b) : 0))))))))))));
