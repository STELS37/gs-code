import std/png
import std/raster-image

// Cross-module: PNG row stride + RGBA raster buffer size invariant.
fn solve(w:int, h:int) -> int =
  let pos = std_png_sig_bytes() == 8 && std_raster_rgba_bytes() == 4 in
  pos ? (std_png_row_stride(w, 4) + std_raster_buffer_bytes(w, h)) : -1;
