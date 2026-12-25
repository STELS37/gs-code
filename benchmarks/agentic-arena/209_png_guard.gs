import std/png

// PNG signature/IHDR constants + row stride calculation invariant.
fn solve(width:int, bpp:int) -> int =
  let pos = std_png_sig_bytes() == 8 && std_png_ihdr_bytes() == 13 in
  pos ? std_png_row_stride(width, bpp) : -1;
