import "std/http_h3_media_type_wire.gs"

/// Write 4 sequential ASCII bytes into buf starting at off.
effect(mmap)
fn hh3mtwg_put4(buf:int, off:int, a:int, b:int, c:int, d:int) -> int =
  let w0 = hh3mtw_wr_u8(buf, off, a) in
  let w1 = hh3mtw_wr_u8(buf, off + 1, b) in
  let w2 = hh3mtw_wr_u8(buf, off + 2, c) in
  let w3 = hh3mtw_wr_u8(buf, off + 3, d) in
  off + 4 + ((w0 + w1 + w2 + w3) & 0);

/// Build "text/html; charset=utf-8" (24 B) at buf[off..].
effect(mmap)
fn hh3mtwg_build_s1(buf:int, off:int) -> int =
  let p0 = hh3mtwg_put4(buf, off, 116, 101, 120, 116) in
  let p1 = hh3mtwg_put4(buf, p0, 47, 104, 116, 109) in
  let p2 = hh3mtwg_put4(buf, p1, 108, 59, 32, 99) in
  let p3 = hh3mtwg_put4(buf, p2, 104, 97, 114, 115) in
  let p4 = hh3mtwg_put4(buf, p3, 101, 116, 61, 117) in
  let p5 = hh3mtwg_put4(buf, p4, 116, 102, 45, 56) in
  p5 - off;

/// Build "a/b; BOUNDARY=\"x\\\"y\"; charset=UTF-8" (35 B) at buf[off..].
effect(mmap)
fn hh3mtwg_build_s2(buf:int, off:int) -> int =
  let p0 = hh3mtwg_put4(buf, off, 97, 47, 98, 59) in
  let p1 = hh3mtwg_put4(buf, p0, 32, 66, 79, 85) in
  let p2 = hh3mtwg_put4(buf, p1, 78, 68, 65, 82) in
  let p3 = hh3mtwg_put4(buf, p2, 89, 61, 34, 120) in
  let p4 = hh3mtwg_put4(buf, p3, 92, 34, 121, 34) in
  let p5 = hh3mtwg_put4(buf, p4, 59, 32, 99, 104) in
  let p6 = hh3mtwg_put4(buf, p5, 97, 114, 115, 101) in
  let p7 = hh3mtwg_put4(buf, p6, 116, 61, 85, 84) in
  let w0 = hh3mtw_wr_u8(buf, p7, 70) in
  let w1 = hh3mtw_wr_u8(buf, p7 + 1, 45) in
  let w2 = hh3mtw_wr_u8(buf, p7 + 2, 56) in
  (p7 + 3 - off) + ((w0 + w1 + w2) & 0);

/// Build "text/plain; a=1; A=2" (20 B) duplicate param test at buf[off..].
effect(mmap)
fn hh3mtwg_build_dup(buf:int, off:int) -> int =
  let p0 = hh3mtwg_put4(buf, off, 116, 101, 120, 116) in
  let p1 = hh3mtwg_put4(buf, p0, 47, 112, 108, 97) in
  let p2 = hh3mtwg_put4(buf, p1, 105, 110, 59, 32) in
  let p3 = hh3mtwg_put4(buf, p2, 97, 61, 49, 59) in
  let p4 = hh3mtwg_put4(buf, p3, 32, 65, 61, 50) in
  p4 - off;

/// Verify valid media types, charset/boundary extraction, and quoted escapes.
effect(mmap)
fn hh3mtwg_test_valid(buf:int, out:int) -> int =
  let l1 = hh3mtwg_build_s1(buf, 0) in
  let r1 = hh3mtw_parse(buf, 0, l1, out) in
  let ok0 = r1 == 0 ? 1 : 0 in
  let ok1 = hh3mtw_get_type_len(out) == 4 ? 1 : 0 in
  let ok2 = hh3mtw_get_sub_len(out) == 4 ? 1 : 0 in
  let ok3 = hh3mtw_get_param_count(out) == 1 ? 1 : 0 in
  let ok4 = hh3mtw_get_flags(out) == hh3mtw_flag_charset() ? 1 : 0 in
  let ok5 = hh3mtw_get_charset_len(out) == 5 ? 1 : 0 in
  let l2 = hh3mtwg_build_s2(buf, 64) in
  let r2 = hh3mtw_parse(buf, 64, l2, out) in
  let ok6 = r2 == 0 ? 1 : 0 in
  let ok7 = hh3mtw_get_param_count(out) == 2 ? 1 : 0 in
  let ok8 = hh3mtw_get_flags(out) == (hh3mtw_flag_charset() | hh3mtw_flag_boundary()) ? 1 : 0 in
  let ok9 = hh3mtw_get_boundary_len(out) == 6 ? 1 : 0 in
  let p3 = hh3mtwg_put4(buf, 192, 97, 47, 98, 49) in
  let r3 = hh3mtw_parse(buf, 192, 4, out) in
  let ok10 = r3 == 0 ? 1 : 0 in
  let ok11 = hh3mtw_get_type_len(out) == 1 ? 1 : 0 in
  let ok12 = hh3mtw_get_sub_len(out) == 2 ? 1 : 0 in
  let ok13 = hh3mtw_get_param_count(out) == 0 ? 1 : 0 in
  (ok0 + ok1 + ok2 + ok3 + ok4 + ok5 + ok6 + ok7 + ok8 + ok9 + ok10 + ok11 + ok12 + ok13) + (p3 & 0);

/// Verify rejection of duplicate params, invalid tchar, unclosed quote, CRLF, syntax.
effect(mmap)
fn hh3mtwg_test_rejects(buf:int, out:int) -> int =
  let ld = hh3mtwg_build_dup(buf, 256) in
  let ok0 = hh3mtw_parse(buf, 256, ld, out) == hh3mtw_err_dup_param() ? 1 : 0 in
  let p1 = hh3mtwg_put4(buf, 320, 97, 47, 98, 59) in
  let p2 = hh3mtwg_put4(buf, p1, 112, 61, 34, 120) in
  let ok1 = hh3mtw_parse(buf, 320, 8, out) == hh3mtw_err_unclosed_quote() ? 1 : 0 in
  let p3 = hh3mtwg_put4(buf, 384, 97, 47, 98, 59) in
  let p4 = hh3mtwg_put4(buf, p3, 112, 61, 34, 92) in
  let w5 = hh3mtw_wr_u8(buf, p4, 34) in
  let ok2 = hh3mtw_parse(buf, 384, 9, out) == hh3mtw_err_unclosed_quote() ? 1 : 0 in
  let p6 = hh3mtwg_put4(buf, 448, 97, 47, 98, 13) in
  let ok3 = hh3mtw_parse(buf, 448, 4, out) == hh3mtw_err_ctl() ? 1 : 0 in
  let p7 = hh3mtwg_put4(buf, 512, 97, 47, 64, 98) in
  let ok4 = hh3mtw_parse(buf, 512, 4, out) == hh3mtw_err_tchar() ? 1 : 0 in
  let p8 = hh3mtwg_put4(buf, 576, 97, 98, 99, 100) in
  let ok5 = hh3mtw_parse(buf, 576, 4, out) == hh3mtw_err_syntax() ? 1 : 0 in
  let ok6 = hh3mtw_parse(buf, 0, 0, out) == hh3mtw_err_empty() ? 1 : 0 in
  let ok7 = hh3mtw_parse(buf, -1, 4, out) == hh3mtw_err_bounds() ? 1 : 0 in
  (ok0 + ok1 + ok2 + ok3 + ok4 + ok5 + ok6 + ok7) + ((p2 + p4 + w5 + p6 + p7 + p8) & 0);

/// Gate entrypoint returning 0 only when all 22 assertions pass.
effect(mmap,exit)
fn main() -> int =
  let buf = sys_mmap_rw(4096) in
  let out = buf + 2048 in
  let a = hh3mtwg_test_valid(buf, out) in
  let b = hh3mtwg_test_rejects(buf, out) in
  let total = a + b in
  total == 22 ? sys_exit(0) : sys_exit(100 - total);
