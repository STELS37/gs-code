// Canonical GS Standard Library: std/ordered-page (ABI v1)
// Scalar contract facade matching src/selfhost/ordered-page.gs (no duplicated engine).
import std/row-page

fn std_ordered_page_default_stride() -> int = 1;

fn std_ordered_page_index(i:int, start:int, stride:int) -> int =
  start + std_max(0, i) * std_max(1, stride);
