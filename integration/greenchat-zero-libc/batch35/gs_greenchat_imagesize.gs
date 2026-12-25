// Pure-GS zero-libc replacement of gs_greenchat_imagesize.c (batch35)
fn u32_be(b0: int, b1: int, b2: int, b3: int) -> int =
  b0 * 16777216 + b1 * 65536 + b2 * 256 + b3;

fn u24_le(b0: int, b1: int, b2: int) -> int =
  b0 + b1 * 256 + b2 * 65536;

// fmt_tag: 1=PNG IHDR (len>=24), 2=WebP VP8 (len>=30), 3=WebP VP8L (len>=30), 4=WebP VP8X (len>=30), 0=invalid
fn imagesize_kind(len: int, fmt_tag: int) -> int =
  (fmt_tag == 1 && len >= 24) ? 1 :
  ((fmt_tag >= 2 && fmt_tag <= 4 && len >= 30) ? 2 : 0);

fn gs_greenchat_imagesize_main() -> int =
  let png_w = u32_be(0, 0, 2, 128) in
  let png_h = u32_be(0, 0, 1, 224) in
  let vp8x_w = u24_le(99, 0, 0) + 1 in
  let vp8x_h = u24_le(49, 0, 0) + 1 in
  let ok =
    ((imagesize_kind(24, 1) == 1 && png_w == 640 && png_h == 480) ? 1 : 0) +
    ((imagesize_kind(30, 4) == 2 && vp8x_w == 100 && vp8x_h == 50) ? 1 : 0) +
    ((imagesize_kind(10, 1) == 0) ? 1 : 0)
  in
  (ok == 3) ? 0 : 1;
