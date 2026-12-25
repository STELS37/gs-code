// Canonical GS Standard Library: std/storage-rotate (ABI v1)
// Scalar contract facade matching src/selfhost/storage-rotate.gs (no duplicated engine).
import std/storage

fn std_srot_min_segments() -> int = 2;
fn std_srot_header_bytes() -> int = 64;

fn std_srot_next_segment(cur:int, count:int) -> int =
  count <= 0 ? 0 : ((cur + 1) % count);
