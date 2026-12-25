fn max2(a:int, b:int) -> int = a >= b ? a : b;
fn png_sig_bytes() -> int = 8;
fn png_ihdr_bytes() -> int = 13;
fn raster_rgba_bytes() -> int = 4;
fn png_row_stride(w:int, bpp:int) -> int = 1 + max2(0, w) * max2(1, bpp);
fn raster_buffer_bytes(w:int, h:int) -> int = max2(0, w) * max2(0, h) * raster_rgba_bytes();
fn sha256_padded_bytes(msg_bytes:int) -> int = ((max2(0, msg_bytes) + 72) / 64) * 64;

fn visual_app_main(w:int, h:int) -> int =
  let sig = png_sig_bytes() in
  let ihdr = png_ihdr_bytes() in
  let bpp = raster_rgba_bytes() in
  let stride = png_row_stride(w, bpp) in
  let rgba = raster_buffer_bytes(w, h) in
  let sha_pad = sha256_padded_bytes(rgba) in
  sig + ihdr + stride + rgba + sha_pad;

fn gs_visual_parity_gate() -> int =
  let p1 = (png_sig_bytes() == 8 ? 1 : 0) + (png_ihdr_bytes() == 13 ? 1 : 0) + (raster_rgba_bytes() == 4 ? 1 : 0) in
  let p2 = p1 + (png_row_stride(0, 4) == 1 ? 1 : 0) + (png_row_stride(-10, 0) == 1 ? 1 : 0) + (png_row_stride(16, 4) == 65 ? 1 : 0) in
  let p3 = p2 + (raster_buffer_bytes(0, 10) == 0 ? 1 : 0) + (raster_buffer_bytes(-5, 8) == 0 ? 1 : 0) + (raster_buffer_bytes(4, 4) == 64 ? 1 : 0) in
  let p4 = p3 + (sha256_padded_bytes(0) == 64 ? 1 : 0) + (sha256_padded_bytes(55) == 64 ? 1 : 0) + (sha256_padded_bytes(56) == 128 ? 1 : 0) + (sha256_padded_bytes(64) == 128 ? 1 : 0) in
  let p5 = p4 + (visual_app_main(0, 0) == (8 + 13 + 1 + 0 + 64) ? 1 : 0) + (visual_app_main(1, 1) == (8 + 13 + 5 + 4 + 64) ? 1 : 0) + (visual_app_main(4, 4) == (8 + 13 + 17 + 64 + 128) ? 1 : 0) in
  let p6 = p5 + (visual_app_main(16, 16) == (8 + 13 + 65 + 1024 + 1088) ? 1 : 0) + (visual_app_main(64, 64) == (8 + 13 + 257 + 16384 + 16448) ? 1 : 0) + (visual_app_main(-3, -7) == visual_app_main(0, 0) ? 1 : 0) in
  p6 == 19 ? 0 : 1;
