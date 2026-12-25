import std/service_descriptor
import std/storage-rotate

// Pillar 5 Zero-MD: GSD4 service descriptor + ring rotation wraparound.
fn solve(max_bytes:int, cur:int) -> int =
  let pos = sdesc_validate(1, 4, 7, 32, 32, max_bytes, 255) == 0 && std_srot_min_segments() == 2 && std_srot_next_segment(cur, 2) == 0 in
  let neg = std_srot_next_segment(cur, 0) == 0 in
  (pos && neg) ? (max_bytes + std_srot_header_bytes()) : -1;
