fn compact_obsolete_check(has_retained_schema: int, ckpt_rev: int, start: int) -> int =
  (has_retained_schema != 0 && ckpt_rev >= start) ? 1 : 0;

fn compact_status_code(status_id: int) -> int =
  status_id == 1 ? 1 : (status_id == 2 ? 2 : 3);

fn maybe_compact_run(auto_compact: int, revision: int, next_pack_start: int, pack_size: int) -> int =
  (auto_compact == 0 || revision < next_pack_start + pack_size - 1) ? 0 : 1;

fn next_chain_ok(in_issued: int, at_max_int: int, has_value: int, prev_eq: int) -> int =
  in_issued == 0 ? 0 :
  (at_max_int != 0 ? 2 :
  ((has_value != 0 && prev_eq == 0) ? 3 : 1));

fn append_rev_ok(in_issued: int, at_max_int: int, is_file: int, is_missing: int, has_schema: int, ckpt_gt_rev: int) -> int =
  (in_issued == 0 || at_max_int != 0) ? 0 :
  (is_file != 0 ? 1 :
  ((is_missing != 0 && has_schema != 0 && ckpt_gt_rev != 0) ? 2 : 3));

fn append_maybe_compact_allowed(has_schema: int, payload_is_schema: int) -> int =
  (has_schema == 0 || payload_is_schema == 0) ? 1 : 0;

fn streamed_retention_req_ok(stream_ret: int, schema_eq: int, has_records_own: int) -> int =
  (stream_ret != 0 && schema_eq != 0 && has_records_own == 0) ? 1 : 0;

fn streamed_pub_verify_ok(hash_eq: int, count_eq: int) -> int =
  (hash_eq != 0 && count_eq != 0) ? 1 : 0;

fn streamed_cache_seed_ok(stat_ok: int, same_file_no_ctime: int) -> int =
  (stat_ok != 0 && same_file_no_ctime != 0) ? 1 : 0;

fn compact_valid_rev(rev_valid: int) -> int =
  rev_valid != 0 ? 1 : 0;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op == 1 ? 28302 :
  (op == 2 ? compact_obsolete_check(a, b, c) :
  (op == 3 ? compact_status_code(a) :
  (op == 4 ? maybe_compact_run(a, b, c, d) :
  (op == 5 ? next_chain_ok(a, b, c, d) :
  (op == 6 ? append_rev_ok(a, b, c, d, e, f) :
  (op == 7 ? append_maybe_compact_allowed(a, b) :
  (op == 8 ? streamed_retention_req_ok(a, b, c) :
  (op == 9 ? streamed_pub_verify_ok(a, b) :
  (op == 10 ? streamed_cache_seed_ok(a, b) :
  (op == 11 ? compact_valid_rev(a) : 0))))))))));
