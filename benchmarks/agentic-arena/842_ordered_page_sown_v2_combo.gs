import std/ordered-page
import std/storage-ownership

// Arena v2 expansion (842_ordered_page_sown_v2_combo): deterministic zero-libc cross-module check.
fn solve(a:int, b:int) -> int =
  let ok = std_owner_can_release(b) == 1 && std_owner_can_release(0) == 0 in
  ok ? (std_ordered_page_index(a, 100, b) + std_ordered_page_default_stride() + std_owner_error_slot()) : -1;
