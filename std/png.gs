// Canonical GS Standard Library: std/png (ABI v1)
// Scalar contract facade matching src/stdlib/png.gs (no duplicated engine).
import std/binary

fn std_png_sig_bytes() -> int = 8;
fn std_png_ihdr_bytes() -> int = 13;

fn std_png_row_stride(width:int, bpp:int) -> int =
  1 + std_max(0, width) * std_max(1, bpp);
