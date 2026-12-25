import std/storage-ownership
import std/storage-rotate

// Cross-module: Storage ownership refcount release + ring rotation wraparound guard.
fn solve(refc:int, cur:int) -> int =
  let pos = std_owner_can_release(refc) == 1 && std_srot_min_segments() == 2 && std_srot_next_segment(cur, 2) == 0 in
  let neg = std_owner_can_release(0) == 0 && std_srot_next_segment(cur, 0) == 0 in
  (pos && neg) ? std_srot_header_bytes() : -1;
