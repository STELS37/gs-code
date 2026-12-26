fn occ_add(has_entry: int, raw: int, prev_cnt: int, chunk_cnt: int, at_kind: int) -> int =
  has_entry == 0
    ? ((raw != 0 ? chunk_cnt : 0) * 10 + 1)
    : (((raw != 0 ? prev_cnt + chunk_cnt : prev_cnt) * 10)
       + (at_kind == 0 ? 1 : (at_kind == 1 ? 1 : 3)));

fn occ_remove(has_entry: int, raw: int, prev_cnt: int, chunk_cnt: int, at_kind: int, set_size: int) -> int =
  has_entry == 0 ? 0 :
  ((raw != 0 && prev_cnt < chunk_cnt) ? 0 :
  (at_kind == 3
    ? (set_size == 0 ? 0 :
       (((raw != 0 ? prev_cnt - chunk_cnt : prev_cnt) * 10)
        + ((set_size - 1) == 0 ? 0 : ((set_size - 1) == 1 ? 1 : 3))))
    : (at_kind == 1 ? ((raw != 0 ? prev_cnt - chunk_cnt : prev_cnt) * 10) : 0)));

fn occ_shifted(has_rank: int, start: int, rank: int, prev_raw_end: int) -> int =
  (has_rank != 0 && start != (rank != 0 ? prev_raw_end : 0)) ? 1 : 0;

fn occ_best_rank(cur_rank: int, cand_rank: int) -> int =
  cand_rank < cur_rank ? cand_rank : cur_rank;

fn occ_dirty_mask(has_prev: int, prev_in_order: int, has_first: int, same_node: int) -> int =
  same_node != 0 ? 0 :
  (((has_prev != 0 && prev_in_order != 0) ? 1 : 0) + (has_first != 0 ? 2 : 0));

fn occ_raw_bytes(chunk_bytes_sum: int, chunks_len: int, entries_size: int) -> int =
  256 + chunk_bytes_sum + (chunks_len * 192) + (entries_size * 128);

fn occ_retained(chunks_len: int, added_len: int) -> int =
  chunks_len >= added_len ? (chunks_len - added_len) : 0;

fn occ_select_step(lo: int, hi: int, end_mid: int, rank: int) -> int =
  end_mid <= rank
    ? (((((lo + hi) / 2) + 1) * 10000) + hi)
    : ((lo * 10000) + ((lo + hi) / 2));

fn occ_slice_len(start: int, end: int, size: int) -> int =
  (end >= start && end <= size) ? (end > start ? (end - start) : 1000000) : 0;

fn evo_chunk_membership_occ(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  (op < 0 || op > 8 || a < 0 || b < 0 || c < 0 || d < 0 || e < 0 || f < 0 || g < 0) ? (0 - 1) :
  (op == 0 ? occ_add(a, b, c, d, e) :
  (op == 1 ? occ_remove(a, b, c, d, e, f) :
  (op == 2 ? occ_shifted(a, b, c, d) :
  (op == 3 ? occ_best_rank(a, b) :
  (op == 4 ? occ_dirty_mask(a, b, c, d) :
  (op == 5 ? occ_raw_bytes(a, b, c) :
  (op == 6 ? occ_retained(a, b) :
  (op == 7 ? occ_select_step(a, b, c, d) :
  occ_slice_len(a, b, c)))))))));
