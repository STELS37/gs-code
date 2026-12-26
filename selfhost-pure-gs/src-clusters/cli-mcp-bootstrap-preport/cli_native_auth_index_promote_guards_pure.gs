fn max2(a: int, b: int) -> int = a > b ? a : b;

fn search_ordinal_valid(ordinal: int, count: int) -> int =
  ordinal < count ? 1 : 0;

fn hot_cache_evict_needed(hot_size: int) -> int =
  hot_size == 1024 ? 1 : 0;

fn maybe_promote_precheck(count: int, promoted: int, checking: int, promo_unavail: int, active_scans: int, closed: int) -> int =
  count > 0 ? (promoted == 0 ? (checking == 0 ? (promo_unavail == 0 ? (active_scans == 0 ? (closed == 0 ? 1 : 0) : 0) : 0) : 0) : 0) : 0;

fn maybe_promote_threshold(demand_bytes: int, content_bytes: int, demand: int, pages: int) -> int =
  demand_bytes >= (content_bytes / 4) ? 1 : (demand >= max2(128, pages * 2) ? 1 : 0);

fn find_many_direct(values_len: int) -> int =
  values_len < 8 ? 1 : 0;

fn find_many_chunk_needed(values_len: int, batch_limit: int) -> int =
  values_len > batch_limit ? 1 : 0;

fn verify_seen_bytes(count: int) -> int =
  (count + 7) / 8;

fn batch_sort_pack(page: int, radix: int, idx: int) -> int =
  page * radix + idx;

fn dispatch(op: int, a1: int, a2: int, a3: int, a4: int, a5: int, a6: int, a7: int) -> int =
  op == 1 ? search_ordinal_valid(a1, a2) :
  (op == 2 ? hot_cache_evict_needed(a1) :
  (op == 3 ? maybe_promote_precheck(a1, a2, a3, a4, a5, a6) :
  (op == 4 ? maybe_promote_threshold(a1, a2, a3, a4) :
  (op == 5 ? find_many_direct(a1) :
  (op == 6 ? find_many_chunk_needed(a1, a2) :
  (op == 7 ? verify_seen_bytes(a1) :
  (op == 8 ? batch_sort_pack(a1, a2, a3) : (0 - 1))))))));

fn main(op: int, a1: int, a2: int, a3: int, a4: int, a5: int, a6: int, a7: int) -> int =
  op < 1 ? (0 - 1) :
  (op > 8 ? (0 - 1) :
  (a1 < 0 ? (0 - 1) :
  (a2 < 0 ? (0 - 1) :
  (a3 < 0 ? (0 - 1) :
  (a4 < 0 ? (0 - 1) :
  (a5 < 0 ? (0 - 1) :
  (a6 < 0 ? (0 - 1) :
  (a7 < 0 ? (0 - 1) : dispatch(op, a1, a2, a3, a4, a5, a6, a7)))))))));
