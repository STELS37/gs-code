// Pure-GS extraction: src/mcp-stdio.mjs:7386-7485 (createNativeLanguagePrefixCache retain/lookup/commit/retainBounded + describeNativeLanguagePrefixStorage guards)
// Zero-libc deterministic ELF64, 8-scalar uint32 ABI (<8q -> <q)

fn prefix_retain_hit(cap_bytes: int, key_eq: int, len_eq: int, common_eq_len: int) -> int =
  cap_bytes == 0 ? 0 : ((key_eq != 0 && len_eq != 0 && common_eq_len != 0) ? 1 : 2);

fn prefix_retain_fits(bytes: int, cap_bytes: int) -> int =
  bytes <= cap_bytes ? 1 : 0;

fn prefix_evict_needed(entries_size: int, max_entries: int, payload_bytes: int, cap_bytes: int) -> int =
  (entries_size > max_entries || payload_bytes > cap_bytes) ? 1 : 0;

fn prefix_lookup_usable(common: int, ids_len: int, entry_len: int) -> int =
  (common == ids_len && common == entry_len) ? common :
  (ids_len > 0 ? (common < (ids_len - 1) ? common : (ids_len - 1)) : 0);

fn prefix_lookup_better(usable: int, skip: int, endpoint: int, exact: int) -> int =
  (usable > skip || (usable == skip && (endpoint != 0 || (exact == 0 && usable > 0)))) ? 1 : 0;

fn prefix_commit_action(skip: int, exact: int, retain_new: int) -> int =
  skip > 0 ? (exact != 0 ? 1 : (retain_new != 0 ? 2 : 3)) :
  (exact != 0 ? 4 : (retain_new != 0 ? 5 : 6));

fn prefix_retain_bounded_ok(cap_bytes: int, needed_bytes: int, plan_fits: int, reclaim_target: int) -> int =
  (cap_bytes > 0 && needed_bytes <= cap_bytes && plan_fits != 0 && reclaim_target == 0) ? 1 : 0;

fn prefix_describe_storage_ok(has_cache: int, contexts_is_arr: int, all_same_model: int) -> int =
  (has_cache != 0 && contexts_is_arr != 0 && all_same_model != 0) ? 1 : 0;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op == 0 ? prefix_retain_hit(a, b, c, d) :
  op == 1 ? prefix_retain_fits(a, b) :
  op == 2 ? prefix_evict_needed(a, b, c, d) :
  op == 3 ? prefix_lookup_usable(a, b, c) :
  op == 4 ? prefix_lookup_better(a, b, c, d) :
  op == 5 ? prefix_commit_action(a, b, c) :
  op == 6 ? prefix_retain_bounded_ok(a, b, c, d) :
  op == 7 ? prefix_describe_storage_ok(a, b, c) : 0;
