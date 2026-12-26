fn sum_alloc_bytes(keys_alloc: int, digests_len: int, used: int) -> int =
  keys_alloc + digests_len + used;

fn sum_hist_cert_ok(hash_id: int, natural_through: int, hash_rec: int) -> int =
  (hash_id != 0 && natural_through != 0 && hash_rec != 0) ? 1 : 0;

fn sum_desc_ok(schema_ok: int, records: int, bytes: int, hash_ok: int, base: int, file_bytes: int) -> int =
  (schema_ok != 0 && records >= 1 && bytes >= 1 && hash_ok != 0 && (base + bytes) <= file_bytes) ? 1 : 0;

fn sum_pages_shape(records: int, page_size: int) -> int =
  page_size == 0 ? 0 :
  ((((records + page_size - 1) / page_size) * 10000) + ((records + 7) / 8));

fn sum_proof_bytes_ok(content_bytes: int, pages: int, shape_bytes: int, desc_bytes: int) -> int =
  (content_bytes + (pages * 32) + shape_bytes) == desc_bytes ? 1 : 0;

fn sum_file_density_ok(stat_size: int, file_bytes: int, pages: int, content_bytes: int) -> int =
  (stat_size == file_bytes && (pages * 24) < content_bytes) ? 1 : 0;

fn sum_row_ok(at: int, checked_rows: int, records: int, kind_ok: int, hash_ok: int) -> int =
  (at == checked_rows && at < records && kind_ok != 0 && hash_ok != 0) ? 1 : 0;

fn sum_entry_fp_ok(hash_match: int, verified_cnt: int, records: int, checked_rows: int) -> int =
  (hash_match != 0 && verified_cnt == records && checked_rows == records) ? 1 : 0;

fn sum_rev_cov_ok(latest_rev: int, through_val: int) -> int =
  latest_rev == through_val ? 1 : 0;

fn cli_shared_summary_open(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  (op < 0 || op > 8 || a < 0 || b < 0 || c < 0 || d < 0 || e < 0 || f < 0 || g < 0) ? (0 - 1) :
  (op == 0 ? sum_alloc_bytes(a, b, c) :
  (op == 1 ? sum_hist_cert_ok(a, b, c) :
  (op == 2 ? sum_desc_ok(a, b, c, d, e, f) :
  (op == 3 ? sum_pages_shape(a, b) :
  (op == 4 ? sum_proof_bytes_ok(a, b, c, d) :
  (op == 5 ? sum_file_density_ok(a, b, c, d) :
  (op == 6 ? sum_row_ok(a, b, c, d, e) :
  (op == 7 ? sum_entry_fp_ok(a, b, c, d) :
  sum_rev_cov_ok(a, b)))))))));
