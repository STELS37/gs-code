import std/sha256-protocol

// SHA-256 protocol region/output/status layout invariant.
fn solve(words:int, off:int) -> int =
  (std_sha256p_region_words() == words && std_sha256p_output_offset() == off && std_sha256p_status_word() == 188) ? (words + off + std_sha256p_status_word()) : -1;
