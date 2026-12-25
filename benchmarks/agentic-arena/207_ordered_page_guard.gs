import std/ordered-page

// Ordered-page strided index topology invariant.
fn solve(i:int, start:int) -> int =
  let pos = std_ordered_page_default_stride() == 1 in
  pos ? std_ordered_page_index(i, start, 2) : -1;
