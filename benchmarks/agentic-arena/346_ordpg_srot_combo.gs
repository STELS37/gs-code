import std/ordered-page
import std/storage-rotate

// Storage: ordered-page strided index + ring rotation wraparound invariant.
fn solve(i:int, cur:int) -> int =
  let pos = std_ordered_page_default_stride() == 1 && std_srot_min_segments() == 2 && std_srot_next_segment(cur, 2) == 0 in
  let neg = std_srot_next_segment(cur, 0) == 0 in
  (pos && neg) ? (std_ordered_page_index(i, 10, 2) + std_srot_header_bytes()) : -1;
