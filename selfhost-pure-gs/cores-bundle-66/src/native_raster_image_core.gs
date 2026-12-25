fn check_rgba_dims(w:int, h:int, depth:int, channels:int, byte_len:int) -> int =
  (w >= 1) ?
    ((1073741823 >= w) ?
      ((h >= 1) ?
        ((1073741823 >= h) ?
          ((depth == 8) ?
            ((channels == 4) ?
              ((byte_len == 4 * w * h) ? 1 : 0) : 0) : 0) : 0) : 0) : 0) : 0;

fn owned_words(w:int, h:int) -> int =
  32 + w * h;

fn owned_bytes(w:int, h:int) -> int =
  4 * (32 + w * h);

fn p0(r:int, a:int) -> int = (r >= 65536) ? (a + 1) : a;
fn p1(r:int, a:int) -> int = (r >= 131072) ? p0(r - 131072, a + 2) : p0(r, a);
fn p2(r:int, a:int) -> int = (r >= 262144) ? p1(r - 262144, a + 4) : p1(r, a);
fn p3(r:int, a:int) -> int = (r >= 524288) ? p2(r - 524288, a + 8) : p2(r, a);
fn p4(r:int, a:int) -> int = (r >= 1048576) ? p3(r - 1048576, a + 16) : p3(r, a);
fn p5(r:int, a:int) -> int = (r >= 2097152) ? p4(r - 2097152, a + 32) : p4(r, a);
fn p6(r:int, a:int) -> int = (r >= 4194304) ? p5(r - 4194304, a + 64) : p5(r, a);
fn p7(r:int, a:int) -> int = (r >= 8388608) ? p6(r - 8388608, a + 128) : p6(r, a);
fn p8(r:int, a:int) -> int = (r >= 16777216) ? p7(r - 16777216, a + 256) : p7(r, a);
fn p9(r:int, a:int) -> int = (r >= 33554432) ? p8(r - 33554432, a + 512) : p8(r, a);
fn p10(r:int, a:int) -> int = (r >= 67108864) ? p9(r - 67108864, a + 1024) : p9(r, a);
fn p11(r:int, a:int) -> int = (r >= 134217728) ? p10(r - 134217728, a + 2048) : p10(r, a);
fn p12(r:int, a:int) -> int = (r >= 268435456) ? p11(r - 268435456, a + 4096) : p11(r, a);
fn p13(r:int, a:int) -> int = (r >= 536870912) ? p12(r - 536870912, a + 8192) : p12(r, a);
fn p14(r:int, a:int) -> int = (r >= 1073741824) ? p13(r - 1073741824, a + 16384) : p13(r, a);
fn p15(r:int, a:int) -> int = (r >= 2147483648) ? p14(r - 2147483648, a + 32768) : p14(r, a);

fn required_pages(total_bytes:int) -> int =
  (total_bytes == 0) ? 0 : p15(total_bytes + 65535, 0);

fn check_mem_capacity(total_bytes:int, max_hi:int, max_lo:int) -> int =
  (max_hi == 0) ?
    ((max_lo >= 65536) ?
      ((max_lo >= required_pages(total_bytes) * 65536) ? 1 : 0) : 0) :
    ((max_hi == 1) ?
      ((max_lo == 0) ? 1 : 0) : 0);

fn check_result_header(accepted:int, status:int, off:int, len:int, rw:int, rh:int, ew:int) -> int =
  (accepted == 1) ?
    ((status == 1) ?
      ((off == 128) ?
        ((len == 4 * ew * rh) ?
          ((rw == ew) ? 1 : 0) : 0) : 0) : 0) : 0;

fn check_orientation(ori:int) -> int =
  (ori >= 1) ? ((8 >= ori) ? 1 : 0) : 0;

fn check_crop_rect(in_w:int, in_h:int, x:int, y:int, cw:int, ch:int) -> int =
  (in_w >= x) ?
    ((in_h >= y) ?
      ((cw >= 1) ?
        ((in_w - x >= cw) ?
          ((ch >= 1) ?
            ((in_h - y >= ch) ? 1 : 0) : 0) : 0) : 0) : 0) : 0;

fn oriented_out_dim(cw:int, ch:int, ori:int, want_h:int) -> int =
  (want_h == 0) ?
    ((ori >= 5) ? ch : cw) :
    ((ori >= 5) ? cw : ch);

fn check_opacity(opacity:int) -> int =
  (255 >= opacity) ? 1 : 0;

fn main(mode:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int) -> int =
  (mode == 0) ? check_rgba_dims(a, b, c, d, e) :
  (mode == 1) ? owned_words(a, b) :
  (mode == 2) ? owned_bytes(a, b) :
  (mode == 3) ? required_pages(a) :
  (mode == 4) ? check_mem_capacity(a, b, c) :
  (mode == 5) ? check_result_header(a, b, c, d, e, f, g) :
  (mode == 6) ? check_orientation(a) :
  (mode == 7) ? check_crop_rect(a, b, c, d, e, f) :
  (mode == 8) ? oriented_out_dim(a, b, c, d) :
  (mode == 9) ? check_opacity(a) :
  999;
