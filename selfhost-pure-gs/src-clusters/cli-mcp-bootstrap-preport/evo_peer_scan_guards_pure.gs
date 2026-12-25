// Pure-GS zero-libc port of src/evolution.mjs peer-scan & Merkle sync guards (W88).
// Mirrors lines 3206-3320. All flag args are unsigned to satisfy uint32 ABI cleanly.
// Scalar ABI (8 int64 inputs, 1 int64 result): (mode, a, b, c, d, e, f, g)
//   mode=0: selftest() -> 0 PASS, 1..15 fail code
//   mode=1: root_covered(head_match, has_mirror, covered_count_match) -> 1 covered, 0 not
//   mode=2: scan_eligible(has_scan, root_count, batch_size, scan_records, knowledge_size, has_mirror, mirror_size) -> 1 scan, 0 merkle
//   mode=3: scan_page_valid(schema_ok, is_array, page_len, batch_size) -> 1 valid, 0 invalid
//   mode=4: scan_record_ok(kind_ok, has_after, strictly_after) -> 1 ok, 0 invalid
//   mode=5: scan_post_page(received_count, root_count, record_bytes, scan_bytes) -> 0 ok, 1 too_many, 2 too_large
//   mode=6: scan_summary_ok(hash_match, count_match) -> 1 ok, 0 mismatch
//   mode=7: mirror_dep_ok(has_mirror, in_received, in_mirror) -> 1 ok, 0 absent
//   mode=8: sync_strategy(covered, scan_eligible, scan_too_large) -> 1 covered, 2 scan, 3 merkle
//   mode=9: import_missing_action(in_all, in_mirror, in_knowledge) -> 0 skip, 1 ensure_and_reuse, 2 fetch
//   mode=10: batch_full(fetch_len, batch_size) -> 1 break, 0 continue

fn root_covered(head_match:int, has_mirror:int, covered_count_match:int) -> int =
  head_match != 0 ? 1 : ((has_mirror == 0 && covered_count_match != 0) ? 1 : 0);

fn scan_eligible_lim(root_count:int, knowledge_size:int, has_mirror:int, mirror_size:int, limit:int) -> int =
  knowledge_size > limit ? 0 : ((has_mirror != 0 && mirror_size > limit) ? 0 : 1);

fn scan_eligible(has_scan:int, root_count:int, batch_size:int, scan_records:int, knowledge_size:int, has_mirror:int, mirror_size:int) -> int =
  (has_scan == 0 || root_count < batch_size || root_count > scan_records) ? 0 :
    scan_eligible_lim(root_count, knowledge_size, has_mirror, mirror_size, root_count / 16);

fn scan_page_valid(schema_ok:int, is_array:int, page_len:int, batch_size:int) -> int =
  (schema_ok != 0 && is_array != 0 && page_len > 0 && page_len <= batch_size) ? 1 : 0;

fn scan_record_ok(kind_ok:int, has_after:int, strictly_after:int) -> int =
  kind_ok == 0 ? 0 : ((has_after != 0 && strictly_after == 0) ? 0 : 1);

fn scan_post_page(received_count:int, root_count:int, record_bytes:int, scan_bytes:int) -> int =
  received_count > root_count ? 1 : (record_bytes > scan_bytes ? 2 : 0);

fn scan_summary_ok(hash_match:int, count_match:int) -> int =
  (hash_match != 0 && count_match != 0) ? 1 : 0;

fn mirror_dep_ok(has_mirror:int, in_received:int, in_mirror:int) -> int =
  has_mirror == 0 ? 1 : ((in_received != 0 || in_mirror != 0) ? 1 : 0);

fn sync_strategy(covered:int, scan_elig:int, scan_too_large:int) -> int =
  covered != 0 ? 1 : ((scan_elig != 0 && scan_too_large == 0) ? 2 : 3);

fn import_missing_action(in_all:int, in_mirror:int, in_knowledge:int) -> int =
  (in_all != 0 || (in_mirror != 0 && in_knowledge != 0)) ? 0 : (in_knowledge != 0 ? 1 : 2);

fn batch_full(fetch_len:int, batch_size:int) -> int =
  fetch_len >= batch_size ? 1 : 0;

fn selftest() -> int =
  root_covered(1, 1, 0) != 1 ? 1 :
  (root_covered(0, 0, 1) != 1 ? 2 :
  (root_covered(0, 1, 1) != 0 ? 3 :
  (scan_eligible(1, 160, 16, 1000, 10, 0, 0) != 1 ? 4 :
  (scan_eligible(1, 160, 16, 1000, 11, 0, 0) != 0 ? 5 :
  (scan_eligible(1, 160, 16, 1000, 5, 1, 11) != 0 ? 6 :
  (scan_page_valid(1, 1, 16, 16) != 1 ? 7 :
  (scan_page_valid(1, 1, 17, 16) != 0 ? 8 :
  (scan_record_ok(1, 1, 0) != 0 ? 9 :
  (scan_post_page(101, 100, 10, 1000) != 1 ? 10 :
  (scan_post_page(100, 100, 1001, 1000) != 2 ? 11 :
  (scan_summary_ok(1, 1) != 1 ? 12 :
  (mirror_dep_ok(1, 0, 0) != 0 ? 13 :
  (sync_strategy(0, 1, 1) != 3 ? 14 :
  (import_missing_action(0, 1, 1) != 0 ? 15 : 0))))))))))))));

fn main(mode:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int) -> int =
  mode == 0 ? selftest() :
  (mode == 1 ? root_covered(a, b, c) :
  (mode == 2 ? scan_eligible(a, b, c, d, e, f, g) :
  (mode == 3 ? scan_page_valid(a, b, c, d) :
  (mode == 4 ? scan_record_ok(a, b, c) :
  (mode == 5 ? scan_post_page(a, b, c, d) :
  (mode == 6 ? scan_summary_ok(a, b) :
  (mode == 7 ? mirror_dep_ok(a, b, c) :
  (mode == 8 ? sync_strategy(a, b, c) :
  (mode == 9 ? import_missing_action(a, b, c) :
  (mode == 10 ? batch_full(a, b) : -99))))))))));
