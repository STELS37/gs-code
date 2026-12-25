import std/storage-rotate

// Storage ring rotation wraparound invariant + min_segments guard.
fn solve(cur:int, count:int) -> int =
  let pos = std_srot_min_segments() == 2 && std_srot_next_segment(cur, count) == 0 in
  let neg = std_srot_next_segment(cur, 0) == 0 in
  (pos && neg) ? std_srot_header_bytes() : -1;
