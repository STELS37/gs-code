import std/aes-gcm
import std/row-page

// Arena v2 expansion (841_aes_gcm_row_page_v2_combo): deterministic zero-libc cross-module check.
fn solve(a:int, b:int) -> int =
  let neg = std_gcm_sealed_bytes(-5) == 16 && std_row_page_count(0) == 0 in
  neg ? (std_gcm_sealed_bytes(a) + std_row_page_count(b) + std_gcm_tag_bytes() + std_row_page_words()) : -1;
