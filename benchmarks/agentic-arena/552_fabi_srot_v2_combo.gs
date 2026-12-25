import std/frame-abi
import std/storage-rotate

// Pillar 5 ABI v2: Frame ABI v1 header + ring rotation wraparound invariant.
fn solve(hdr_words:int, cur:int) -> int =
  let pos = fabi_hdr_words() == hdr_words && fabi_version() == 1 && std_srot_min_segments() == 2 && std_srot_next_segment(cur, 2) == 0 in
  let neg = fabi_err_bad_version() == 2 && std_srot_next_segment(cur, 0) == 0 in
  (pos && neg) ? (hdr_words * 10 + 1 + std_srot_header_bytes()) : -1;
