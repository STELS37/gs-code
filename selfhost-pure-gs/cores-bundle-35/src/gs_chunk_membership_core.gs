// Pure-GS chunk membership accounting, slice bounds & order-certificate core
// Extracted from gs-code/src/native-chunk-membership.mjs (11,130 B, 230 L, io=0)
// Compiler: stack101-s3-unblock/gen4 (zero libc, static ELF64, dynamic_section=false)
// ABI: 8 non-negative u64 scalars (op, a, b, c, d, e, f, g) -> 1 signed i64 scalar
//
// Ops:
//   0: cm_chunk_overhead_bytes(chunk_bytes, items_len)
//   1: cm_admit_raw(raw, upper_bytes, chunk_bytes, items_len, max_bytes)
//   2: cm_body_key_add(body_bytes, key_len)
//   3: cm_body_admit(upper_bytes, body_bytes, distinct_count, max_bytes)
//   4: cm_total_bytes(chunks_bytes_sum, chunk_count, entries_size)
//   5: cm_slice_valid(start, end, size)
//   6: cm_slice_from(start, base)
//   7: cm_slice_to(keys_len, end, base)
//   8: cm_locate_pos(rank, prev_end, local)
//   9: cm_observe_first(rank, prev_raw_end, local_first)
//  10: cm_shifted(start, rank, has_rank, prev_raw_end)
//  11: cm_retained_chunks(chunks_len, added_len)
//  12: cm_block_order3(v0, v1, v2)
//  13: cm_combine_order(a_len, a_ord, a_last, b_len, b_ord, b_first)
//  14: cm_rank_lo(lo, mid, hi, skip)
//  15: cm_rank_hi(lo, mid, hi, skip)

fn cm_chunk_overhead_bytes(chunk_bytes: int, items_len: int) -> int =
  (chunk_bytes < 0) ? (0 - 1) :
  ((items_len < 0) ? (0 - 1) : (chunk_bytes + 192 + 128 * items_len));

fn cm_admit_raw(raw: int, upper_bytes: int, chunk_bytes: int, items_len: int, max_bytes: int) -> int =
  (raw == 0) ? 1 :
  ((cm_chunk_overhead_bytes(chunk_bytes, items_len) < 0) ? 0 :
   (((upper_bytes + cm_chunk_overhead_bytes(chunk_bytes, items_len)) <= max_bytes) ? 1 : 0));

fn cm_body_key_add(body_bytes: int, key_len: int) -> int =
  (body_bytes < 0) ? (0 - 1) :
  ((key_len < 0) ? (0 - 1) : (body_bytes + 192 + 2 * key_len));

fn cm_body_admit(upper_bytes: int, body_bytes: int, distinct_count: int, max_bytes: int) -> int =
  (upper_bytes < 0) ? 0 :
  ((body_bytes < 0) ? 0 :
   ((distinct_count < 0) ? 0 :
    (((upper_bytes + body_bytes + 192 + 128 * (distinct_count + 1)) <= max_bytes) ? 1 : 0)));

fn cm_total_bytes(chunks_bytes_sum: int, chunk_count: int, entries_size: int) -> int =
  (chunks_bytes_sum < 0) ? (0 - 1) :
  ((chunk_count < 0) ? (0 - 1) :
   ((entries_size < 0) ? (0 - 1) :
    (256 + chunks_bytes_sum + chunk_count * 192 + entries_size * 128)));

fn cm_slice_valid(start: int, end_pos: int, size: int) -> int =
  (start < 0) ? 0 :
  ((end_pos < start) ? 0 :
   ((end_pos > size) ? 0 : 1));

fn cm_slice_from(start: int, base: int) -> int =
  (start <= base) ? 0 : (start - base);

fn cm_slice_to(keys_len: int, end_pos: int, base: int) -> int =
  (end_pos < base) ? 0 :
  (((end_pos - base) < keys_len) ? (end_pos - base) : keys_len);

fn cm_locate_pos(rank: int, prev_end: int, local: int) -> int =
  (rank < 0) ? (0 - 1) :
  ((local < 0) ? (0 - 1) :
   (((rank == 0) ? 0 : prev_end) + local));

fn cm_observe_first(rank: int, prev_raw_end: int, local_first: int) -> int =
  (rank < 0) ? (0 - 1) :
  ((local_first < 0) ? (0 - 1) :
   (((rank == 0) ? 0 : prev_raw_end) + local_first));

fn cm_shifted(start: int, rank: int, has_rank: int, prev_raw_end: int) -> int =
  (has_rank == 0) ? 0 :
  ((start != ((rank == 0) ? 0 : prev_raw_end)) ? 1 : 0);

fn cm_retained_chunks(chunks_len: int, added_len: int) -> int =
  (chunks_len < added_len) ? (0 - 1) : (chunks_len - added_len);

fn cm_block_order3(v0: int, v1: int, v2: int) -> int =
  (v0 < v1) ? ((v1 < v2) ? 1 : 0) :
  ((v0 > v1) ? ((v1 > v2) ? 2 : 0) : 0);

fn cm_is_asc(len: int, ord: int) -> int =
  (len == 1) ? 1 : ((ord == 1) ? 1 : 0);

fn cm_is_desc(len: int, ord: int) -> int =
  (len == 1) ? 1 : ((ord == 2) ? 1 : 0);

fn cm_comb_asc(a_len: int, a_ord: int, a_last: int, b_len: int, b_ord: int, b_first: int) -> int =
  (cm_is_asc(a_len, a_ord) == 1) ?
    ((cm_is_asc(b_len, b_ord) == 1) ? ((a_last < b_first) ? 1 : 0) : 0) : 0;

fn cm_comb_desc(a_len: int, a_ord: int, a_last: int, b_len: int, b_ord: int, b_first: int) -> int =
  (cm_is_desc(a_len, a_ord) == 1) ?
    ((cm_is_desc(b_len, b_ord) == 1) ? ((a_last > b_first) ? 2 : 0) : 0) : 0;

fn cm_combine_order(a_len: int, a_ord: int, a_last: int, b_len: int, b_ord: int, b_first: int) -> int =
  (cm_comb_asc(a_len, a_ord, a_last, b_len, b_ord, b_first) == 1) ? 1 :
  cm_comb_desc(a_len, a_ord, a_last, b_len, b_ord, b_first);

fn cm_rank_lo(lo: int, mid: int, hi: int, skip: int) -> int =
  (skip != 0) ? (mid + 1) : lo;

fn cm_rank_hi(lo: int, mid: int, hi: int, skip: int) -> int =
  (skip != 0) ? hi : mid;

fn cm_dispatch_lo(op: int, a: int, b: int, c: int, d: int, e: int) -> int =
  (op == 0) ? cm_chunk_overhead_bytes(a, b) :
  ((op == 1) ? cm_admit_raw(a, b, c, d, e) :
   ((op == 2) ? cm_body_key_add(a, b) :
    ((op == 3) ? cm_body_admit(a, b, c, d) :
     ((op == 4) ? cm_total_bytes(a, b, c) :
      ((op == 5) ? cm_slice_valid(a, b, c) :
       ((op == 6) ? cm_slice_from(a, b) :
        cm_slice_to(a, b, c)))))));

fn cm_dispatch_hi(op: int, a: int, b: int, c: int, d: int, e: int, f: int) -> int =
  (op == 8) ? cm_locate_pos(a, b, c) :
  ((op == 9) ? cm_observe_first(a, b, c) :
   ((op == 10) ? cm_shifted(a, b, c, d) :
    ((op == 11) ? cm_retained_chunks(a, b) :
     ((op == 12) ? cm_block_order3(a, b, c) :
      ((op == 13) ? cm_combine_order(a, b, c, d, e, f) :
       ((op == 14) ? cm_rank_lo(a, b, c, d) :
        ((op == 15) ? cm_rank_hi(a, b, c, d) : (0 - 999))))))));

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  (op <= 7) ? cm_dispatch_lo(op, a, b, c, d, e) : cm_dispatch_hi(op, a, b, c, d, e, f);
