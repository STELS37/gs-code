// Wave B zero-libc visual geometry & PNG/raster parity check.
// Exercises std/png, std/raster-image, and std/sha256 with zero Node.js/libc dependencies.
import std/png
import std/raster-image
import std/sha256

fn app_main(width:int, height:int) -> int =
  let sig = std_png_sig_bytes() in
  let ihdr = std_png_ihdr_bytes() in
  let bpp = std_raster_rgba_bytes() in
  let stride = std_png_row_stride(width, bpp) in
  let rgba_bytes = std_raster_buffer_bytes(width, height) in
  let sha_padded = std_sha256_padded_bytes(rgba_bytes) in
  sig + ihdr + stride + rgba_bytes + sha_padded;
