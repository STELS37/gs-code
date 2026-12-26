fn sum_proof_match(occ_match: int, hash_match: int, same_file: int) -> int =
  (occ_match != 0 && hash_match != 0 && same_file != 0) ? 1 : 0;

fn sum_handoff_bit(sequence: int, count: int) -> int =
  (sequence >= 1 && sequence <= count)
    ? ((((sequence - 1) / 8) * 10) + ((sequence - 1) % 8) + 1) : 0;

fn sum_kind_size(is_handoff: int, count: int, handoff_cnt: int) -> int =
  is_handoff != 0 ? handoff_cnt : (count >= handoff_cnt ? (count - handoff_cnt) : 0);

fn sum_at_page(closed: int, ordinal: int, records: int, page_size: int) -> int =
  (closed != 0 || page_size == 0 || ordinal >= records) ? 0 :
  ((((ordinal / page_size) * 1000) + (ordinal % page_size)) + 1);

fn sum_cache_evict(cache_size: int, used: int, new_bytes: int, budget: int) -> int =
  (cache_size > 0 && ((used + new_bytes) > budget || cache_size >= 8)) ? 1 : 0;

fn sum_get_many_mode(closed: int, ord_len: int) -> int =
  closed != 0 ? 0 :
  (ord_len < 8 ? 1 : (ord_len > 65536 ? 3 : 2));

fn sum_same_page(cur_ord: int, next_ord: int, page_size: int) -> int =
  (page_size > 0 && (cur_ord / page_size) == (next_ord / page_size)) ? 1 : 0;

fn sum_iter_pages(records: int, page_size: int) -> int =
  page_size > 0 ? ((records + page_size - 1) / page_size) : 0;

fn sum_popcount_nibble(n: int) -> int =
  (n % 2) + ((n / 2) % 2) + ((n / 4) % 2) + ((n / 8) % 2);

fn cli_shared_summary_page(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  (op < 0 || op > 8 || a < 0 || b < 0 || c < 0 || d < 0 || e < 0 || f < 0 || g < 0) ? (0 - 1) :
  (op == 0 ? sum_proof_match(a, b, c) :
  (op == 1 ? sum_handoff_bit(a, b) :
  (op == 2 ? sum_kind_size(a, b, c) :
  (op == 3 ? sum_at_page(a, b, c, d) :
  (op == 4 ? sum_cache_evict(a, b, c, d) :
  (op == 5 ? sum_get_many_mode(a, b) :
  (op == 6 ? sum_same_page(a, b, c) :
  (op == 7 ? sum_iter_pages(a, b) :
  sum_popcount_nibble(a)))))))));
