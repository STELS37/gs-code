// Pure-GS canonical memory fragment interning, cache admission, ref & snapshot invariant core
// Extracted from gs-code/src/native-memory-fragments.mjs (13,861 B, 239 L, io=0)
// Compiler: stack101-s3-unblock/gen4 (zero libc, static ELF64, dynamic_section=false)
// ABI: 8 non-negative u64 scalars (op, s1..s7) -> 1 signed i64 scalar
//
// Ops:
//   0: mf_kind_valid(kind_id)
//   1: mf_envelope_len_ok(pooled, arr_len)
//   2: mf_pool_kind_ok(record_kind, shared)
//   3: mf_cache_admit(entry_size, max_bytes)
//   4: mf_trim_target(max_bytes, entry_size)
//   5: mf_ref_valid(ref_seq, ref_slot, current_seq)
//   6: mf_use_ref(ref_bytes, item_bytes)
//   7: mf_use_shared_batch(uses_shared, items_len)
//   8: mf_prefer_candidate(raw_size, best_size, prefer_packed, packed_size, best_packed)
//   9: mf_stats_valid(records, ref_records, unique_frags, inline_occ, logical_bytes, encoded_bytes)
//  10: mf_occ_match(inline_occ, refs, expected_count)
//  11: mf_loc_order_ok(seq, slot, prev_seq, prev_slot, max_seq, slot_limit)

fn mf_kind_valid(kind_id: int) -> int =
  (kind_id == 1 || kind_id == 2) ? 1 : 0;

fn mf_envelope_len_ok(pooled: int, arr_len: int) -> int =
  (pooled == 1) ? ((arr_len == 4) ? 1 : 0) :
  ((arr_len == 3) ? 1 : 0);

fn mf_pool_kind_ok(record_kind: int, shared: int) -> int =
  (record_kind == 1 || (shared == 1 && record_kind == 2)) ? 1 : 0;

fn mf_cache_admit(entry_size: int, max_bytes: int) -> int =
  (entry_size >= 1 && entry_size <= max_bytes) ? 1 : 0;

fn mf_trim_target(max_bytes: int, entry_size: int) -> int =
  (entry_size <= max_bytes) ? (max_bytes - entry_size) : -1;

fn mf_ref_valid(ref_seq: int, ref_slot: int, current_seq: int) -> int =
  (ref_seq >= 1 && ref_seq < current_seq && ref_slot >= 0) ? 1 : 0;

fn mf_use_ref(ref_bytes: int, item_bytes: int) -> int =
  (ref_bytes < item_bytes) ? 1 : 0;

fn mf_use_shared_batch(uses_shared: int, items_len: int) -> int =
  (uses_shared == 1 && items_len >= 8) ? 1 : 0;

fn mf_prefer_candidate(raw_size: int, best_size: int, prefer_packed: int, packed_size: int, best_packed: int) -> int =
  (raw_size < best_size && (prefer_packed == 0 || packed_size < best_packed)) ? 1 : 0;

fn mf_stats_valid(records: int, ref_records: int, unique_frags: int, inline_occ: int, logical_bytes: int, encoded_bytes: int) -> int =
  (ref_records <= records && unique_frags <= inline_occ && logical_bytes >= encoded_bytes) ? 1 : 0;

fn mf_occ_match(inline_occ: int, refs: int, expected_count: int) -> int =
  (inline_occ + refs == expected_count) ? 1 : 0;

fn mf_loc_order_ok(seq: int, slot: int, prev_seq: int, prev_slot: int, max_seq: int, slot_limit: int) -> int =
  (seq >= 1 && seq <= max_seq && slot < slot_limit && (seq > prev_seq || (seq == prev_seq && slot > prev_slot))) ? 1 : 0;

fn main(op: int, s1: int, s2: int, s3: int, s4: int, s5: int, s6: int, s7: int) -> int =
  (op == 0) ? mf_kind_valid(s1) :
  ((op == 1) ? mf_envelope_len_ok(s1, s2) :
  ((op == 2) ? mf_pool_kind_ok(s1, s2) :
  ((op == 3) ? mf_cache_admit(s1, s2) :
  ((op == 4) ? mf_trim_target(s1, s2) :
  ((op == 5) ? mf_ref_valid(s1, s2, s3) :
  ((op == 6) ? mf_use_ref(s1, s2) :
  ((op == 7) ? mf_use_shared_batch(s1, s2) :
  ((op == 8) ? mf_prefer_candidate(s1, s2, s3, s4, s5) :
  ((op == 9) ? mf_stats_valid(s1, s2, s3, s4, s5, s6) :
  ((op == 10) ? mf_occ_match(s1, s2, s3) :
  ((op == 11) ? mf_loc_order_ok(s1, s2, s3, s4, s5, s6) : -1)))))))))));
