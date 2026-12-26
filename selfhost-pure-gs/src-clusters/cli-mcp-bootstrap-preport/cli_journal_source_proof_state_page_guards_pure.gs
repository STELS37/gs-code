// Pure-GS W289 guard module: cli_journal_source_proof_state_page_guards_pure
// Source: src/cli.mjs:23926-24025 (installSourceProof, readObjectPage, checkpointStorage, state page encode)

fn tag_id() -> int = 28902;

fn kind_supports_source_proof(kind_id: int) -> int =
  (kind_id == 1 || kind_id == 2 || kind_id == 3) ? 1 : 0;

fn source_proof_action(kind_id: int, key_matches_prev: int) -> int =
  kind_supports_source_proof(kind_id) == 0 ? 0 :
  key_matches_prev > 0 ? 1 : 2;

fn rollback_should_restore(reader_eq_candidate: int) -> int =
  reader_eq_candidate > 0 ? 1 : 0;

fn source_identity_ok(rev_valid: int, is_file: int) -> int =
  (rev_valid > 0 && is_file > 0) ? 1 : 0;

fn object_page_query_ok(kind_id: int, rev_valid: int, ord_valid: int, cnt_valid: int) -> int =
  (kind_supports_source_proof(kind_id) > 0 && rev_valid > 0 && ord_valid > 0 && cnt_valid > 0) ? 1 : 0;

fn checkpoint_entry_class(is_json: int) -> int =
  is_json > 0 ? 1 : 2;

fn compact_clears_proof(packed_count: int) -> int =
  packed_count > 0 ? 1 : 0;

fn exact_read_bounds_ok(size_ok: int, offset_ok: int, offset: int, size: int, file_size: int) -> int =
  (size_ok > 0 && offset_ok > 0 && size <= file_size && offset <= file_size - size) ? 1 : 0;

fn valid_state_record(kind_ok: int, id_ok: int, hash_ok: int, rev_ok: int, payload_ok: int, model_eq: int, state_hash_ok: int) -> int =
  (kind_ok > 0 && id_ok > 0 && hash_ok > 0 && rev_ok > 0 && payload_ok > 0 && model_eq > 0 && state_hash_ok > 0) ? 1 : 0;

fn field_page_eligible(is_array: int, length: int, all_decimal: int) -> int =
  (is_array > 0 && length >= 1024 && all_decimal > 0) ? 1 : 0;

fn field_order_code(ascending: int, descending: int) -> int =
  ascending > 0 ? 1 :
  descending > 0 ? 2 : 0;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op == 1 ? tag_id() :
  op == 2 ? kind_supports_source_proof(a) :
  op == 3 ? source_proof_action(a, b) :
  op == 4 ? rollback_should_restore(a) :
  op == 5 ? source_identity_ok(a, b) :
  op == 6 ? object_page_query_ok(a, b, c, d) :
  op == 7 ? checkpoint_entry_class(a) :
  op == 8 ? compact_clears_proof(a) :
  op == 9 ? exact_read_bounds_ok(a, b, c, d, e) :
  op == 10 ? valid_state_record(a, b, c, d, e, f, g) :
  op == 11 ? field_page_eligible(a, b, c) :
  op == 12 ? field_order_code(a, b) :
  0;
