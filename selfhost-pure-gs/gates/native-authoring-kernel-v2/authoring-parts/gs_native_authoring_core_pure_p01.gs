// Pure-GS zero-libc replacement for selfhost-pure-gs/gates/native-authoring-kernel-v2/gs_native_authoring_core.c
// Built with: gs_driver_p3.elf --det-compile gs_native_authoring_core_pure.gs gs_native_authoring_core.elf --cli --no-isolate --regions 0 --scalars 0

fn ub(p:int, i:int) -> int = buf_byte(p, i) & 255;
fn wr_b(b:int, off:int, v:int) -> int =
  let rc = buf_set_byte(b, off, v & 255) in (rc >= 0) ? b : b;
fn rd16le(p:int, off:int) -> int = ub(p, off) | (ub(p, off + 1) << 8);
fn rd32le(p:int, off:int) -> int =
  ub(p, off) | (ub(p, off + 1) << 8) | (ub(p, off + 2) << 16) | (ub(p, off + 3) << 24);
fn rd32be(p:int, off:int) -> int =
  ((ub(p, off) << 24) | (ub(p, off + 1) << 16) | (ub(p, off + 2) << 8) | ub(p, off + 3)) & 4294967295;
fn rd64le(p:int, off:int) -> int =
  (rd32le(p, off) & 4294967295) | ((rd32le(p, off + 4) & 4294967295) << 32);
fn wr32le(b:int, off:int, v:int) -> int =
  let b1 = wr_b(b, off, v) in let b2 = wr_b(b1, off + 1, v >> 8) in
  let b3 = wr_b(b2, off + 2, v >> 16) in wr_b(b3, off + 3, v >> 24);
fn wr32be(b:int, off:int, v:int) -> int =
  let b1 = wr_b(b, off, v >> 24) in let b2 = wr_b(b1, off + 1, v >> 16) in
  let b3 = wr_b(b2, off + 2, v >> 8) in wr_b(b3, off + 3, v);
fn wr64le(b:int, off:int, v:int) -> int =
  let b1 = wr32le(b, off, v & 4294967295) in wr32le(b1, off + 4, (v >> 32) & 4294967295);

effect(mmap) fn fx_mmap(n:int) -> int = sys_mmap_rw(n);
effect(read) fn fx_read(fd:int, buf:int, n:int) -> int = sys_read(fd, buf, n);
effect(write) fn fx_write(fd:int, buf:int, n:int) -> int = sys_write(fd, buf, n);
effect(close) fn fx_close(fd:int) -> int = sys_close(fd);
effect(fstat) fn fx_fstat(fd:int, st:int) -> int = sys_fstat(fd, st);
effect(openat) fn fx_openat(dfd:int, p:int, fl:int, mode:int) -> int = sys_openat(dfd, p, fl, mode);
effect(clock_gettime) fn fx_clock_gettime(cid:int, tp:int) -> int = sys_clock_gettime(cid, tp);
effect(exit_group) fn fx_exit(c:int) -> int = sys_exit(c);

// Arena offsets (base = mem, size = 524288)
//      0: src_a   (66048)
//  66048: src_b   (66048)
// 132096: mask    (66048)
// 198144: tmp     (66048)
// 264192: out_buf (131072)
// 395264: jscr    (8192)
// 403456: fixes   (64 * 288 = 18432)
// 421888: env     (32 * 80 = 2560)
// 424448: G       (256)
// 424704: stat    (256)
// 424960: t0/t1   (64)
// 425024: sha     (1024)
// 426048: ce_buf  (256), ce_raw (512)
// 426816: scr     (4096)
// 430912: str_pool (16384)
// 447296: work    (65536)

fn g_cur(g:int) -> int = rd64le(g, 0);
fn g_nxt(g:int) -> int = rd64le(g, 8);
fn g_len(g:int) -> int = rd64le(g, 16);
fn g_fixc(g:int) -> int = rd64le(g, 24);
fn g_envc(g:int) -> int = rd64le(g, 40);
fn g_mask(g:int) -> int = rd64le(g, 48);
fn g_tmp(g:int) -> int = rd64le(g, 56);
fn g_out(g:int) -> int = rd64le(g, 64);
fn g_opos(g:int) -> int = rd64le(g, 72);
fn g_ocap(g:int) -> int = rd64le(g, 80);
fn g_fixes(g:int) -> int = rd64le(g, 88);
fn g_env(g:int) -> int = rd64le(g, 96);
fn g_scr(g:int) -> int = rd64le(g, 104);
fn g_sp(g:int) -> int = rd64le(g, 112);
fn g_tpos(g:int) -> int = rd64le(g, 120);

fn ws_s_selftest(p:int) -> int =
  let _w0 = wr64le(p, 0, 7310580710873705773) in
  let _w1 = wr_b(p, 8, 115) in
  let _w2 = wr_b(p, 9, 116) in
  let _w3 = wr_b(p, 10, 0) in
  0 + ((_w0 + _w1 + _w2 + _w3) & 0);
fn ws_s_autofix(p:int) -> int =
  let _w0 = wr64le(p, 16, 7594880367583112493) in
  let _w1 = wr_b(p, 24, 120) in
  let _w2 = wr_b(p, 25, 0) in
  0 + ((_w0 + _w1 + _w2) & 0);
fn ws_s_json(p:int) -> int =
  let _w0 = wr_b(p, 32, 45) in
  let _w1 = wr_b(p, 33, 45) in
  let _w2 = wr_b(p, 34, 106) in
  let _w3 = wr_b(p, 35, 115) in
  let _w4 = wr_b(p, 36, 111) in
  let _w5 = wr_b(p, 37, 110) in
  let _w6 = wr_b(p, 38, 0) in
  0 + ((_w0 + _w1 + _w2 + _w3 + _w4 + _w5 + _w6) & 0);
fn ws_s_det(p:int) -> int =
  let _w0 = wr64le(p, 40, 7886477448070835501) in
  let _w1 = wr_b(p, 48, 105) in
  let _w2 = wr_b(p, 49, 110) in
  let _w3 = wr_b(p, 50, 105) in
  let _w4 = wr_b(p, 51, 115) in
  let _w5 = wr_b(p, 52, 116) in
  let _w6 = wr_b(p, 53, 105) in
  let _w7 = wr_b(p, 54, 99) in
  let _w8 = wr_b(p, 55, 0) in
  0 + ((_w0 + _w1 + _w2 + _w3 + _w4 + _w5 + _w6 + _w7 + _w8) & 0);
fn ws_s_mask_only(p:int) -> int =
  let _w0 = wr64le(p, 56, 8011177455461936429) in
  let _w1 = wr_b(p, 64, 110) in
  let _w2 = wr_b(p, 65, 108) in
  let _w3 = wr_b(p, 66, 121) in
  let _w4 = wr_b(p, 67, 0) in
  0 + ((_w0 + _w1 + _w2 + _w3 + _w4) & 0);
fn ws_s_max_passes(p:int) -> int =
  let _w0 = wr64le(p, 72, 7021161814124473645) in
  let _w1 = wr_b(p, 80, 115) in
  let _w2 = wr_b(p, 81, 115) in
  let _w3 = wr_b(p, 82, 101) in
  let _w4 = wr_b(p, 83, 115) in
  let _w5 = wr_b(p, 84, 0) in
  0 + ((_w0 + _w1 + _w2 + _w3 + _w4 + _w5) & 0);
fn ws_s_ce1line(p:int) -> int =
  let _w0 = wr64le(p, 88, 7956009176136887597) in
  let _w1 = wr_b(p, 96, 101) in
  let _w2 = wr_b(p, 97, 0) in
  0 + ((_w0 + _w1 + _w2) & 0);
fn ws_s_dash(p:int) -> int =
  let _w0 = wr_b(p, 104, 45) in
  let _w1 = wr_b(p, 105, 0) in
  0 + ((_w0 + _w1) & 0);
fn ws_s_fn(p:int) -> int =
  let _w0 = wr_b(p, 112, 102) in
  let _w1 = wr_b(p, 113, 110) in
  let _w2 = wr_b(p, 114, 0) in
  0 + ((_w0 + _w1 + _w2) & 0);
fn ws_s_def(p:int) -> int =
  let _w0 = wr_b(p, 120, 100) in
  let _w1 = wr_b(p, 121, 101) in
  let _w2 = wr_b(p, 122, 102) in
  let _w3 = wr_b(p, 123, 0) in
  0 + ((_w0 + _w1 + _w2 + _w3) & 0);
fn ws_s_function(p:int) -> int =
  let _w0 = wr64le(p, 128, 7957695015192261990) in
  let _w1 = wr_b(p, 136, 0) in
  0 + ((_w0 + _w1) & 0);
fn ws_s_export(p:int) -> int =
  let _w0 = wr_b(p, 144, 101) in
  let _w1 = wr_b(p, 145, 120) in
  let _w2 = wr_b(p, 146, 112) in
  let _w3 = wr_b(p, 147, 111) in
  let _w4 = wr_b(p, 148, 114) in
  let _w5 = wr_b(p, 149, 116) in
  let _w6 = wr_b(p, 150, 0) in
  0 + ((_w0 + _w1 + _w2 + _w3 + _w4 + _w5 + _w6) & 0);
fn ws_s_public(p:int) -> int =
  let _w0 = wr_b(p, 152, 112) in
  let _w1 = wr_b(p, 153, 117) in
  let _w2 = wr_b(p, 154, 98) in
  let _w3 = wr_b(p, 155, 108) in
  let _w4 = wr_b(p, 156, 105) in
  let _w5 = wr_b(p, 157, 99) in
  let _w6 = wr_b(p, 158, 0) in
  0 + ((_w0 + _w1 + _w2 + _w3 + _w4 + _w5 + _w6) & 0);
fn ws_s_private(p:int) -> int =
  let _w0 = wr_b(p, 160, 112) in
  let _w1 = wr_b(p, 161, 114) in
  let _w2 = wr_b(p, 162, 105) in
  let _w3 = wr_b(p, 163, 118) in
  let _w4 = wr_b(p, 164, 97) in
  let _w5 = wr_b(p, 165, 116) in
  let _w6 = wr_b(p, 166, 101) in
  let _w7 = wr_b(p, 167, 0) in
  0 + ((_w0 + _w1 + _w2 + _w3 + _w4 + _w5 + _w6 + _w7) & 0);
fn ws_s_pub(p:int) -> int =
  let _w0 = wr_b(p, 168, 112) in
  let _w1 = wr_b(p, 169, 117) in
  let _w2 = wr_b(p, 170, 98) in
  let _w3 = wr_b(p, 171, 0) in
  0 + ((_w0 + _w1 + _w2 + _w3) & 0);
fn ws_s_if(p:int) -> int =
  let _w0 = wr_b(p, 176, 105) in
  let _w1 = wr_b(p, 177, 102) in
  let _w2 = wr_b(p, 178, 0) in
  0 + ((_w0 + _w1 + _w2) & 0);
fn ws_s_else(p:int) -> int =
  let _w0 = wr_b(p, 184, 101) in
  let _w1 = wr_b(p, 185, 108) in
  let _w2 = wr_b(p, 186, 115) in
  let _w3 = wr_b(p, 187, 101) in
  let _w4 = wr_b(p, 188, 0) in
  0 + ((_w0 + _w1 + _w2 + _w3 + _w4) & 0);
fn ws_s_return(p:int) -> int =
  let _w0 = wr_b(p, 192, 114) in
  let _w1 = wr_b(p, 193, 101) in
  let _w2 = wr_b(p, 194, 116) in
  let _w3 = wr_b(p, 195, 117) in
  let _w4 = wr_b(p, 196, 114) in
  let _w5 = wr_b(p, 197, 110) in
  let _w6 = wr_b(p, 198, 0) in
  0 + ((_w0 + _w1 + _w2 + _w3 + _w4 + _w5 + _w6) & 0);
fn ws_s_let(p:int) -> int =
  let _w0 = wr_b(p, 200, 108) in
  let _w1 = wr_b(p, 201, 101) in
  let _w2 = wr_b(p, 202, 116) in
  let _w3 = wr_b(p, 203, 0) in
  0 + ((_w0 + _w1 + _w2 + _w3) & 0);
fn ws_s_const(p:int) -> int =
  let _w0 = wr_b(p, 208, 99) in
  let _w1 = wr_b(p, 209, 111) in
  let _w2 = wr_b(p, 210, 110) in
  let _w3 = wr_b(p, 211, 115) in
  let _w4 = wr_b(p, 212, 116) in
  let _w5 = wr_b(p, 213, 0) in
  0 + ((_w0 + _w1 + _w2 + _w3 + _w4 + _w5) & 0);
fn ws_s_for(p:int) -> int =
  let _w0 = wr_b(p, 216, 102) in
  let _w1 = wr_b(p, 217, 111) in
  let _w2 = wr_b(p, 218, 114) in
  let _w3 = wr_b(p, 219, 0) in
  0 + ((_w0 + _w1 + _w2 + _w3) & 0);
fn ws_s_while(p:int) -> int =
  let _w0 = wr_b(p, 224, 119) in
  let _w1 = wr_b(p, 225, 104) in
  let _w2 = wr_b(p, 226, 105) in
  let _w3 = wr_b(p, 227, 108) in
  let _w4 = wr_b(p, 228, 101) in
  let _w5 = wr_b(p, 229, 0) in
  0 + ((_w0 + _w1 + _w2 + _w3 + _w4 + _w5) & 0);
fn ws_s_switch(p:int) -> int =
  let _w0 = wr_b(p, 232, 115) in
  let _w1 = wr_b(p, 233, 119) in
  let _w2 = wr_b(p, 234, 105) in
  let _w3 = wr_b(p, 235, 116) in
  let _w4 = wr_b(p, 236, 99) in
  let _w5 = wr_b(p, 237, 104) in
  let _w6 = wr_b(p, 238, 0) in
  0 + ((_w0 + _w1 + _w2 + _w3 + _w4 + _w5 + _w6) & 0);
fn ws_s_try(p:int) -> int =
  let _w0 = wr_b(p, 240, 116) in
  let _w1 = wr_b(p, 241, 114) in
  let _w2 = wr_b(p, 242, 121) in
  let _w3 = wr_b(p, 243, 0) in
  0 + ((_w0 + _w1 + _w2 + _w3) & 0);
fn ws_s_throw(p:int) -> int =
  let _w0 = wr_b(p, 248, 116) in
  let _w1 = wr_b(p, 249, 104) in
  let _w2 = wr_b(p, 250, 114) in
  let _w3 = wr_b(p, 251, 111) in
  let _w4 = wr_b(p, 252, 119) in
  let _w5 = wr_b(p, 253, 0) in
  0 + ((_w0 + _w1 + _w2 + _w3 + _w4 + _w5) & 0);
fn ws_s_var(p:int) -> int =
  let _w0 = wr_b(p, 256, 118) in
  let _w1 = wr_b(p, 257, 97) in
  let _w2 = wr_b(p, 258, 114) in
  let _w3 = wr_b(p, 259, 0) in
  0 + ((_w0 + _w1 + _w2 + _w3) & 0);
fn ws_s_and(p:int) -> int =
  let _w0 = wr_b(p, 264, 97) in
  let _w1 = wr_b(p, 265, 110) in
  let _w2 = wr_b(p, 266, 100) in
  let _w3 = wr_b(p, 267, 0) in
  0 + ((_w0 + _w1 + _w2 + _w3) & 0);
fn ws_s_or(p:int) -> int =
  let _w0 = wr_b(p, 272, 111) in
  let _w1 = wr_b(p, 273, 114) in
  let _w2 = wr_b(p, 274, 0) in
  0 + ((_w0 + _w1 + _w2) & 0);
fn ws_s_not(p:int) -> int =
  let _w0 = wr_b(p, 280, 110) in
  let _w1 = wr_b(p, 281, 111) in
  let _w2 = wr_b(p, 282, 116) in
  let _w3 = wr_b(p, 283, 0) in
  0 + ((_w0 + _w1 + _w2 + _w3) & 0);
fn ws_s_text(p:int) -> int =
  let _w0 = wr_b(p, 288, 116) in
  let _w1 = wr_b(p, 289, 101) in
  let _w2 = wr_b(p, 290, 120) in
  let _w3 = wr_b(p, 291, 116) in
  let _w4 = wr_b(p, 292, 0) in
  0 + ((_w0 + _w1 + _w2 + _w3 + _w4) & 0);
fn ws_s_int(p:int) -> int =
  let _w0 = wr_b(p, 296, 105) in
  let _w1 = wr_b(p, 297, 110) in
  let _w2 = wr_b(p, 298, 116) in
  let _w3 = wr_b(p, 299, 0) in
  0 + ((_w0 + _w1 + _w2 + _w3) & 0);
fn ws_s_bool(p:int) -> int =
  let _w0 = wr_b(p, 304, 98) in
  let _w1 = wr_b(p, 305, 111) in
  let _w2 = wr_b(p, 306, 111) in
  let _w3 = wr_b(p, 307, 108) in
  let _w4 = wr_b(p, 308, 0) in
  0 + ((_w0 + _w1 + _w2 + _w3 + _w4) & 0);
fn ws_s_ints(p:int) -> int =
  let _w0 = wr_b(p, 312, 105) in
  let _w1 = wr_b(p, 313, 110) in
  let _w2 = wr_b(p, 314, 116) in
  let _w3 = wr_b(p, 315, 115) in
  let _w4 = wr_b(p, 316, 0) in
  0 + ((_w0 + _w1 + _w2 + _w3 + _w4) & 0);
fn ws_s_string(p:int) -> int =
  let _w0 = wr_b(p, 320, 115) in
  let _w1 = wr_b(p, 321, 116) in
  let _w2 = wr_b(p, 322, 114) in
  let _w3 = wr_b(p, 323, 105) in
  let _w4 = wr_b(p, 324, 110) in
  let _w5 = wr_b(p, 325, 103) in
  let _w6 = wr_b(p, 326, 0) in
  0 + ((_w0 + _w1 + _w2 + _w3 + _w4 + _w5 + _w6) & 0);
fn ws_s_str(p:int) -> int =
  let _w0 = wr_b(p, 328, 115) in
  let _w1 = wr_b(p, 329, 116) in
  let _w2 = wr_b(p, 330, 114) in
  let _w3 = wr_b(p, 331, 0) in
  0 + ((_w0 + _w1 + _w2 + _w3) & 0);
fn ws_s_String(p:int) -> int =
  let _w0 = wr_b(p, 336, 83) in
  let _w1 = wr_b(p, 337, 116) in
  let _w2 = wr_b(p, 338, 114) in
  let _w3 = wr_b(p, 339, 105) in
  let _w4 = wr_b(p, 340, 110) in
  let _w5 = wr_b(p, 341, 103) in
  let _w6 = wr_b(p, 342, 0) in
  0 + ((_w0 + _w1 + _w2 + _w3 + _w4 + _w5 + _w6) & 0);
fn ws_s_number(p:int) -> int =
  let _w0 = wr_b(p, 344, 110) in
  let _w1 = wr_b(p, 345, 117) in
  let _w2 = wr_b(p, 346, 109) in
  let _w3 = wr_b(p, 347, 98) in
  let _w4 = wr_b(p, 348, 101) in
  let _w5 = wr_b(p, 349, 114) in
  let _w6 = wr_b(p, 350, 0) in
  0 + ((_w0 + _w1 + _w2 + _w3 + _w4 + _w5 + _w6) & 0);
fn ws_s_integer(p:int) -> int =
  let _w0 = wr_b(p, 352, 105) in
  let _w1 = wr_b(p, 353, 110) in
  let _w2 = wr_b(p, 354, 116) in
  let _w3 = wr_b(p, 355, 101) in
  let _w4 = wr_b(p, 356, 103) in
  let _w5 = wr_b(p, 357, 101) in
  let _w6 = wr_b(p, 358, 114) in
  let _w7 = wr_b(p, 359, 0) in
  0 + ((_w0 + _w1 + _w2 + _w3 + _w4 + _w5 + _w6 + _w7) & 0);
fn ws_s_Integer(p:int) -> int =
  let _w0 = wr_b(p, 360, 73) in
  let _w1 = wr_b(p, 361, 110) in
  let _w2 = wr_b(p, 362, 116) in
  let _w3 = wr_b(p, 363, 101) in
  let _w4 = wr_b(p, 364, 103) in
  let _w5 = wr_b(p, 365, 101) in
  let _w6 = wr_b(p, 366, 114) in
  let _w7 = wr_b(p, 367, 0) in
  0 + ((_w0 + _w1 + _w2 + _w3 + _w4 + _w5 + _w6 + _w7) & 0);
fn ws_s_i64(p:int) -> int =
  let _w0 = wr_b(p, 368, 105) in
  let _w1 = wr_b(p, 369, 54) in
  let _w2 = wr_b(p, 370, 52) in
  let _w3 = wr_b(p, 371, 0) in
  0 + ((_w0 + _w1 + _w2 + _w3) & 0);
fn ws_s_i32(p:int) -> int =
  let _w0 = wr_b(p, 376, 105) in
  let _w1 = wr_b(p, 377, 51) in
  let _w2 = wr_b(p, 378, 50) in
  let _w3 = wr_b(p, 379, 0) in
  0 + ((_w0 + _w1 + _w2 + _w3) & 0);
fn ws_s_u64(p:int) -> int =
  let _w0 = wr_b(p, 384, 117) in
  let _w1 = wr_b(p, 385, 54) in
  let _w2 = wr_b(p, 386, 52) in
  let _w3 = wr_b(p, 387, 0) in
  0 + ((_w0 + _w1 + _w2 + _w3) & 0);
fn ws_s_u32(p:int) -> int =
  let _w0 = wr_b(p, 392, 117) in
  let _w1 = wr_b(p, 393, 51) in
  let _w2 = wr_b(p, 394, 50) in
  let _w3 = wr_b(p, 395, 0) in
  0 + ((_w0 + _w1 + _w2 + _w3) & 0);
fn ws_s_bigint(p:int) -> int =
  let _w0 = wr_b(p, 400, 98) in
  let _w1 = wr_b(p, 401, 105) in
  let _w2 = wr_b(p, 402, 103) in
  let _w3 = wr_b(p, 403, 105) in
  let _w4 = wr_b(p, 404, 110) in
  let _w5 = wr_b(p, 405, 116) in
  let _w6 = wr_b(p, 406, 0) in
  0 + ((_w0 + _w1 + _w2 + _w3 + _w4 + _w5 + _w6) & 0);
fn ws_s_BigInt(p:int) -> int =
  let _w0 = wr_b(p, 408, 66) in
  let _w1 = wr_b(p, 409, 105) in
  let _w2 = wr_b(p, 410, 103) in
  let _w3 = wr_b(p, 411, 73) in
  let _w4 = wr_b(p, 412, 110) in
  let _w5 = wr_b(p, 413, 116) in
  let _w6 = wr_b(p, 414, 0) in
  0 + ((_w0 + _w1 + _w2 + _w3 + _w4 + _w5 + _w6) & 0);
fn ws_s_boolean(p:int) -> int =
  let _w0 = wr_b(p, 416, 98) in
  let _w1 = wr_b(p, 417, 111) in
  let _w2 = wr_b(p, 418, 111) in
  let _w3 = wr_b(p, 419, 108) in
  let _w4 = wr_b(p, 420, 101) in
  let _w5 = wr_b(p, 421, 97) in
  let _w6 = wr_b(p, 422, 110) in
  let _w7 = wr_b(p, 423, 0) in
  0 + ((_w0 + _w1 + _w2 + _w3 + _w4 + _w5 + _w6 + _w7) & 0);
fn ws_s_Boolean(p:int) -> int =
  let _w0 = wr_b(p, 424, 66) in
  let _w1 = wr_b(p, 425, 111) in
  let _w2 = wr_b(p, 426, 111) in
  let _w3 = wr_b(p, 427, 108) in
  let _w4 = wr_b(p, 428, 101) in
  let _w5 = wr_b(p, 429, 97) in
  let _w6 = wr_b(p, 430, 110) in
  let _w7 = wr_b(p, 431, 0) in
  0 + ((_w0 + _w1 + _w2 + _w3 + _w4 + _w5 + _w6 + _w7) & 0);
fn ws_s_ints_list(p:int) -> int =
  let _w0 = wr64le(p, 432, 8316297344131034729) in
  let _w1 = wr_b(p, 440, 116) in
  let _w2 = wr_b(p, 441, 0) in
  0 + ((_w0 + _w1 + _w2) & 0);
fn ws_s_array(p:int) -> int =
  let _w0 = wr_b(p, 448, 97) in
  let _w1 = wr_b(p, 449, 114) in
  let _w2 = wr_b(p, 450, 114) in
  let _w3 = wr_b(p, 451, 97) in
  let _w4 = wr_b(p, 452, 121) in
  let _w5 = wr_b(p, 453, 0) in
  0 + ((_w0 + _w1 + _w2 + _w3 + _w4 + _w5) & 0);
fn ws_s_list(p:int) -> int =
  let _w0 = wr_b(p, 456, 108) in
  let _w1 = wr_b(p, 457, 105) in
  let _w2 = wr_b(p, 458, 115) in
  let _w3 = wr_b(p, 459, 116) in
  let _w4 = wr_b(p, 460, 0) in
  0 + ((_w0 + _w1 + _w2 + _w3 + _w4) & 0);
fn ws_s_text_len(p:int) -> int =
  let _w0 = wr64le(p, 464, 7954883474051589492) in
  let _w1 = wr_b(p, 472, 0) in
  0 + ((_w0 + _w1) & 0);
fn ws_s_ints_len(p:int) -> int =
  let _w0 = wr64le(p, 480, 7954883474034552425) in
  let _w1 = wr_b(p, 488, 0) in
  0 + ((_w0 + _w1) & 0);
fn ws_s_len(p:int) -> int =
  let _w0 = wr_b(p, 496, 108) in
  let _w1 = wr_b(p, 497, 101) in
  let _w2 = wr_b(p, 498, 110) in
  let _w3 = wr_b(p, 499, 0) in
  0 + ((_w0 + _w1 + _w2 + _w3) & 0);
fn ws_s_length(p:int) -> int =
  let _w0 = wr_b(p, 504, 108) in
  let _w1 = wr_b(p, 505, 101) in
  let _w2 = wr_b(p, 506, 110) in
  let _w3 = wr_b(p, 507, 103) in
  let _w4 = wr_b(p, 508, 116) in
  let _w5 = wr_b(p, 509, 104) in
  let _w6 = wr_b(p, 510, 0) in
  0 + ((_w0 + _w1 + _w2 + _w3 + _w4 + _w5 + _w6) & 0);
fn ws_s_text_slice(p:int) -> int =
  let _w0 = wr64le(p, 512, 7596573525280318836) in
  let _w1 = wr_b(p, 520, 99) in
  let _w2 = wr_b(p, 521, 101) in
  let _w3 = wr_b(p, 522, 40) in
  let _w4 = wr_b(p, 523, 0) in
  0 + ((_w0 + _w1 + _w2 + _w3 + _w4) & 0);
fn ws_s_comma_sp(p:int) -> int =
  let _w0 = wr_b(p, 528, 44) in
  let _w1 = wr_b(p, 529, 32) in
  let _w2 = wr_b(p, 530, 0) in
  0 + ((_w0 + _w1 + _w2) & 0);
fn ws_s_semi(p:int) -> int =
  let _w0 = wr_b(p, 536, 59) in
  let _w1 = wr_b(p, 537, 0) in
  0 + ((_w0 + _w1) & 0);
fn ws_s_eq(p:int) -> int =
  let _w0 = wr_b(p, 544, 61) in
  let _w1 = wr_b(p, 545, 0) in
  0 + ((_w0 + _w1) & 0);
fn ws_s_eq2(p:int) -> int =
  let _w0 = wr_b(p, 552, 61) in
  let _w1 = wr_b(p, 553, 61) in
  let _w2 = wr_b(p, 554, 0) in
  0 + ((_w0 + _w1 + _w2) & 0);
fn ws_s_ne2(p:int) -> int =
  let _w0 = wr_b(p, 560, 33) in
  let _w1 = wr_b(p, 561, 61) in
  let _w2 = wr_b(p, 562, 0) in
  0 + ((_w0 + _w1 + _w2) & 0);
fn ws_s_amp2(p:int) -> int =
  let _w0 = wr_b(p, 568, 38) in
  let _w1 = wr_b(p, 569, 38) in
  let _w2 = wr_b(p, 570, 0) in
  0 + ((_w0 + _w1 + _w2) & 0);
fn ws_s_pipe2(p:int) -> int =
  let _w0 = wr_b(p, 576, 124) in
  let _w1 = wr_b(p, 577, 124) in
  let _w2 = wr_b(p, 578, 0) in
  0 + ((_w0 + _w1 + _w2) & 0);
fn ws_s_bang(p:int) -> int =
  let _w0 = wr_b(p, 584, 33) in
  let _w1 = wr_b(p, 585, 0) in
  0 + ((_w0 + _w1) & 0);
fn ws_s_qmark(p:int) -> int =
  let _w0 = wr_b(p, 592, 32) in
  let _w1 = wr_b(p, 593, 63) in
  let _w2 = wr_b(p, 594, 32) in
  let _w3 = wr_b(p, 595, 0) in
  0 + ((_w0 + _w1 + _w2 + _w3) & 0);
fn ws_s_colon_sp(p:int) -> int =
  let _w0 = wr_b(p, 600, 32) in
  let _w1 = wr_b(p, 601, 58) in
  let _w2 = wr_b(p, 602, 32) in
  let _w3 = wr_b(p, 603, 0) in
  0 + ((_w0 + _w1 + _w2 + _w3) & 0);
fn ws_s_lp2(p:int) -> int =
  let _w0 = wr_b(p, 608, 40) in
  let _w1 = wr_b(p, 609, 40) in
  let _w2 = wr_b(p, 610, 0) in
  0 + ((_w0 + _w1 + _w2) & 0);
fn ws_s_rp2(p:int) -> int =
  let _w0 = wr_b(p, 616, 41) in
  let _w1 = wr_b(p, 617, 41) in
  let _w2 = wr_b(p, 618, 0) in
  0 + ((_w0 + _w1 + _w2) & 0);
fn ws_s_mid_q(p:int) -> int =
  let _w0 = wr_b(p, 624, 41) in
  let _w1 = wr_b(p, 625, 32) in
  let _w2 = wr_b(p, 626, 63) in
  let _w3 = wr_b(p, 627, 32) in
  let _w4 = wr_b(p, 628, 40) in
  let _w5 = wr_b(p, 629, 0) in
  0 + ((_w0 + _w1 + _w2 + _w3 + _w4 + _w5) & 0);
fn ws_s_mid_c(p:int) -> int =
  let _w0 = wr_b(p, 632, 41) in
  let _w1 = wr_b(p, 633, 32) in
  let _w2 = wr_b(p, 634, 58) in
  let _w3 = wr_b(p, 635, 32) in
  let _w4 = wr_b(p, 636, 40) in
  let _w5 = wr_b(p, 637, 0) in
  0 + ((_w0 + _w1 + _w2 + _w3 + _w4 + _w5) & 0);
fn ws_s_let_sp(p:int) -> int =
  let _w0 = wr_b(p, 640, 108) in
  let _w1 = wr_b(p, 641, 101) in
  let _w2 = wr_b(p, 642, 116) in
  let _w3 = wr_b(p, 643, 32) in
  let _w4 = wr_b(p, 644, 0) in
  0 + ((_w0 + _w1 + _w2 + _w3 + _w4) & 0);
fn ws_s_eq_sp(p:int) -> int =
  let _w0 = wr_b(p, 648, 32) in
  let _w1 = wr_b(p, 649, 61) in
  let _w2 = wr_b(p, 650, 32) in
  let _w3 = wr_b(p, 651, 0) in
  0 + ((_w0 + _w1 + _w2 + _w3) & 0);
fn ws_s_in_sp(p:int) -> int =
  let _w0 = wr_b(p, 656, 32) in
  let _w1 = wr_b(p, 657, 105) in
  let _w2 = wr_b(p, 658, 110) in
  let _w3 = wr_b(p, 659, 32) in
  let _w4 = wr_b(p, 660, 0) in
  0 + ((_w0 + _w1 + _w2 + _w3 + _w4) & 0);
fn ws_s_math_abs(p:int) -> int =
  let _w0 = wr64le(p, 664, 8314314714028204365) in
  let _w1 = wr_b(p, 672, 0) in
  0 + ((_w0 + _w1) & 0);
fn ws_s_abs(p:int) -> int =
  let _w0 = wr_b(p, 680, 97) in
  let _w1 = wr_b(p, 681, 98) in
  let _w2 = wr_b(p, 682, 115) in
  let _w3 = wr_b(p, 683, 0) in
  0 + ((_w0 + _w1 + _w2 + _w3) & 0);
fn ws_s_math_min(p:int) -> int =
  let _w0 = wr64le(p, 688, 7956010262815072589) in
  let _w1 = wr_b(p, 696, 0) in
  0 + ((_w0 + _w1) & 0);
fn ws_s_min(p:int) -> int =
  let _w0 = wr_b(p, 704, 109) in
  let _w1 = wr_b(p, 705, 105) in
  let _w2 = wr_b(p, 706, 110) in
  let _w3 = wr_b(p, 707, 0) in
  0 + ((_w0 + _w1 + _w2 + _w3) & 0);
fn ws_s_math_max(p:int) -> int =
  let _w0 = wr64le(p, 712, 8674334403380666701) in
  let _w1 = wr_b(p, 720, 0) in
  0 + ((_w0 + _w1) & 0);
fn ws_s_max(p:int) -> int =
  let _w0 = wr_b(p, 728, 109) in
  let _w1 = wr_b(p, 729, 97) in
  let _w2 = wr_b(p, 730, 120) in
  let _w3 = wr_b(p, 731, 0) in
  0 + ((_w0 + _w1 + _w2 + _w3) & 0);
fn ws_s_clamp(p:int) -> int =
  let _w0 = wr_b(p, 736, 99) in
  let _w1 = wr_b(p, 737, 108) in
  let _w2 = wr_b(p, 738, 97) in
  let _w3 = wr_b(p, 739, 109) in
  let _w4 = wr_b(p, 740, 112) in
  let _w5 = wr_b(p, 741, 0) in
  0 + ((_w0 + _w1 + _w2 + _w3 + _w4 + _w5) & 0);
fn ws_s_dialect_syntax(p:int) -> int =
  let _w0 = wr64le(p, 744, 6878231818162760036) in
  let _w1 = wr_b(p, 752, 115) in
  let _w2 = wr_b(p, 753, 121) in
  let _w3 = wr_b(p, 754, 110) in
  let _w4 = wr_b(p, 755, 116) in
  let _w5 = wr_b(p, 756, 97) in
  let _w6 = wr_b(p, 757, 120) in
  let _w7 = wr_b(p, 758, 0) in
  0 + ((_w0 + _w1 + _w2 + _w3 + _w4 + _w5 + _w6 + _w7) & 0);
fn ws_s_syntax_error(p:int) -> int =
  let _w0 = wr64le(p, 760, 7304689480578791795) in
  let _w1 = wr_b(p, 768, 114) in
  let _w2 = wr_b(p, 769, 114) in
  let _w3 = wr_b(p, 770, 111) in
  let _w4 = wr_b(p, 771, 114) in
  let _w5 = wr_b(p, 772, 0) in
  0 + ((_w0 + _w1 + _w2 + _w3 + _w4 + _w5) & 0);
fn ws_s_schema(p:int) -> int =
  let _w0 = wr_b(p, 776, 115) in
  let _w1 = wr_b(p, 777, 99) in
  let _w2 = wr_b(p, 778, 104) in
  let _w3 = wr_b(p, 779, 101) in
  let _w4 = wr_b(p, 780, 109) in
  let _w5 = wr_b(p, 781, 97) in
  let _w6 = wr_b(p, 782, 0) in
  0 + ((_w0 + _w1 + _w2 + _w3 + _w4 + _w5 + _w6) & 0);
fn ws_s_schema_v2(p:int) -> int =
  let _w0 = wr64le(p, 784, 3415246321998459751) in
  let _w1 = wr64le(p, 792, 7218537336994554222) in
  let _w2 = wr64le(p, 800, 7598825393711702377) in
  let _w3 = wr_b(p, 808, 99) in
  let _w4 = wr_b(p, 809, 115) in
  let _w5 = wr_b(p, 810, 45) in
  let _w6 = wr_b(p, 811, 118) in
  let _w7 = wr_b(p, 812, 50) in
  let _w8 = wr_b(p, 813, 0) in
  0 + ((_w0 + _w1 + _w2 + _w3 + _w4 + _w5 + _w6 + _w7 + _w8) & 0);
fn ws_s_stage(p:int) -> int =
  let _w0 = wr_b(p, 816, 115) in
  let _w1 = wr_b(p, 817, 116) in
  let _w2 = wr_b(p, 818, 97) in
  let _w3 = wr_b(p, 819, 103) in
  let _w4 = wr_b(p, 820, 101) in
  let _w5 = wr_b(p, 821, 0) in
  0 + ((_w0 + _w1 + _w2 + _w3 + _w4 + _w5) & 0);
fn ws_s_compile(p:int) -> int =
  let _w0 = wr_b(p, 824, 99) in
  let _w1 = wr_b(p, 825, 111) in
  let _w2 = wr_b(p, 826, 109) in
  let _w3 = wr_b(p, 827, 112) in
  let _w4 = wr_b(p, 828, 105) in
  let _w5 = wr_b(p, 829, 108) in
  let _w6 = wr_b(p, 830, 101) in
  let _w7 = wr_b(p, 831, 0) in
  0 + ((_w0 + _w1 + _w2 + _w3 + _w4 + _w5 + _w6 + _w7) & 0);
fn ws_s_verify(p:int) -> int =
  let _w0 = wr_b(p, 832, 118) in
  let _w1 = wr_b(p, 833, 101) in
  let _w2 = wr_b(p, 834, 114) in
  let _w3 = wr_b(p, 835, 105) in
  let _w4 = wr_b(p, 836, 102) in
  let _w5 = wr_b(p, 837, 121) in
  let _w6 = wr_b(p, 838, 0) in
  0 + ((_w0 + _w1 + _w2 + _w3 + _w4 + _w5 + _w6) & 0);
fn ws_s_sem_hash(p:int) -> int =
  let _w0 = wr64le(p, 840, 7163384699739268467) in
  let _w1 = wr_b(p, 848, 72) in
  let _w2 = wr_b(p, 849, 97) in
  let _w3 = wr_b(p, 850, 115) in
  let _w4 = wr_b(p, 851, 104) in
  let _w5 = wr_b(p, 852, 0) in
  0 + ((_w0 + _w1 + _w2 + _w3 + _w4 + _w5) & 0);
fn ws_s_kind(p:int) -> int =
  let _w0 = wr_b(p, 856, 107) in
  let _w1 = wr_b(p, 857, 105) in
  let _w2 = wr_b(p, 858, 110) in
  let _w3 = wr_b(p, 859, 100) in
  let _w4 = wr_b(p, 860, 0) in
  0 + ((_w0 + _w1 + _w2 + _w3 + _w4) & 0);
fn ws_s_offset(p:int) -> int =
  let _w0 = wr_b(p, 864, 111) in
  let _w1 = wr_b(p, 865, 102) in
  let _w2 = wr_b(p, 866, 102) in
  let _w3 = wr_b(p, 867, 115) in
  let _w4 = wr_b(p, 868, 101) in
  let _w5 = wr_b(p, 869, 116) in
  let _w6 = wr_b(p, 870, 0) in
  0 + ((_w0 + _w1 + _w2 + _w3 + _w4 + _w5 + _w6) & 0);
fn ws_s_before(p:int) -> int =
  let _w0 = wr_b(p, 872, 98) in
  let _w1 = wr_b(p, 873, 101) in
  let _w2 = wr_b(p, 874, 102) in
  let _w3 = wr_b(p, 875, 111) in
  let _w4 = wr_b(p, 876, 114) in
  let _w5 = wr_b(p, 877, 101) in
  let _w6 = wr_b(p, 878, 0) in
  0 + ((_w0 + _w1 + _w2 + _w3 + _w4 + _w5 + _w6) & 0);
fn ws_s_after(p:int) -> int =
  let _w0 = wr_b(p, 880, 97) in
  let _w1 = wr_b(p, 881, 102) in
  let _w2 = wr_b(p, 882, 116) in
  let _w3 = wr_b(p, 883, 101) in
  let _w4 = wr_b(p, 884, 114) in
  let _w5 = wr_b(p, 885, 0) in
  0 + ((_w0 + _w1 + _w2 + _w3 + _w4 + _w5) & 0);
fn ws_s_description(p:int) -> int =
  let _w0 = wr64le(p, 888, 8390322045806929252) in
  let _w1 = wr_b(p, 896, 105) in
  let _w2 = wr_b(p, 897, 111) in
  let _w3 = wr_b(p, 898, 110) in
  let _w4 = wr_b(p, 899, 0) in
  0 + ((_w0 + _w1 + _w2 + _w3 + _w4) & 0);
fn ws_s_source(p:int) -> int =
  let _w0 = wr_b(p, 904, 115) in
  let _w1 = wr_b(p, 905, 111) in
  let _w2 = wr_b(p, 906, 117) in
  let _w3 = wr_b(p, 907, 114) in
  let _w4 = wr_b(p, 908, 99) in
  let _w5 = wr_b(p, 909, 101) in
  let _w6 = wr_b(p, 910, 0) in
  0 + ((_w0 + _w1 + _w2 + _w3 + _w4 + _w5 + _w6) & 0);
fn ws_s_severity(p:int) -> int =
  let _w0 = wr64le(p, 912, 8751735915937162611) in
  let _w1 = wr_b(p, 920, 0) in
  0 + ((_w0 + _w1) & 0);
fn ws_s_error(p:int) -> int =
  let _w0 = wr_b(p, 928, 101) in
  let _w1 = wr_b(p, 929, 114) in
  let _w2 = wr_b(p, 930, 114) in
  let _w3 = wr_b(p, 931, 111) in
  let _w4 = wr_b(p, 932, 114) in
  let _w5 = wr_b(p, 933, 0) in
  0 + ((_w0 + _w1 + _w2 + _w3 + _w4 + _w5) & 0);
fn ws_s_code(p:int) -> int =
  let _w0 = wr_b(p, 936, 99) in
  let _w1 = wr_b(p, 937, 111) in
  let _w2 = wr_b(p, 938, 100) in
  let _w3 = wr_b(p, 939, 101) in
  let _w4 = wr_b(p, 940, 0) in
  0 + ((_w0 + _w1 + _w2 + _w3 + _w4) & 0);
fn ws_s_message(p:int) -> int =
  let _w0 = wr_b(p, 944, 109) in
  let _w1 = wr_b(p, 945, 101) in
  let _w2 = wr_b(p, 946, 115) in
  let _w3 = wr_b(p, 947, 115) in
  let _w4 = wr_b(p, 948, 97) in
  let _w5 = wr_b(p, 949, 103) in
  let _w6 = wr_b(p, 950, 101) in
  let _w7 = wr_b(p, 951, 0) in
  0 + ((_w0 + _w1 + _w2 + _w3 + _w4 + _w5 + _w6 + _w7) & 0);
fn ws_s_err_msg(p:int) -> int =
  let _w0 = wr64le(p, 952, 8245933071047814741) in
  let _w1 = wr64le(p, 960, 8439871523302696308) in
  let _w2 = wr64le(p, 968, 8026294580785804142) in
  let _w3 = wr64le(p, 976, 2338603462594687854) in
  let _w4 = wr64le(p, 984, 7234316346692625778) in
  let _w5 = wr64le(p, 992, 8030592660760257056) in
  let _w6 = wr64le(p, 1000, 7307970431563689005) in
  let _w7 = wr_b(p, 1008, 114) in
  let _w8 = wr_b(p, 1009, 110) in
  let _w9 = wr_b(p, 1010, 101) in
  let _w10 = wr_b(p, 1011, 108) in
  let _w11 = wr_b(p, 1012, 0) in
  0 + ((_w0 + _w1 + _w2 + _w3 + _w4 + _w5 + _w6 + _w7 + _w8 + _w9 + _w10 + _w11) & 0);
fn ws_s_elapsed_us(p:int) -> int =
  let _w0 = wr64le(p, 1016, 6153154537376017509) in
  let _w1 = wr_b(p, 1024, 115) in
  let _w2 = wr_b(p, 1025, 0) in
  0 + ((_w0 + _w1 + _w2) & 0);
fn ws_s_ce1_key(p:int) -> int =
  let _w0 = wr64le(p, 1032, 7310016695919538019) in
  let _w1 = wr64le(p, 1040, 3557673747063071096) in
  let _w2 = wr_b(p, 1048, 108) in
  let _w3 = wr_b(p, 1049, 105) in
  let _w4 = wr_b(p, 1050, 110) in
  let _w5 = wr_b(p, 1051, 101) in
  let _w6 = wr_b(p, 1052, 0) in
  0 + ((_w0 + _w1 + _w2 + _w3 + _w4 + _w5 + _w6) & 0);
fn ws_s_json_ok_pfx(p:int) -> int =
  let _w0 = wr_b(p, 1056, 44) in
  let _w1 = wr_b(p, 1057, 34) in
  let _w2 = wr_b(p, 1058, 111) in
  let _w3 = wr_b(p, 1059, 107) in
  let _w4 = wr_b(p, 1060, 34) in
  let _w5 = wr_b(p, 1061, 58) in
  let _w6 = wr_b(p, 1062, 0) in
  0 + ((_w0 + _w1 + _w2 + _w3 + _w4 + _w5 + _w6) & 0);
fn ws_s_true(p:int) -> int =
  let _w0 = wr_b(p, 1064, 116) in
  let _w1 = wr_b(p, 1065, 114) in
  let _w2 = wr_b(p, 1066, 117) in
  let _w3 = wr_b(p, 1067, 101) in
  let _w4 = wr_b(p, 1068, 0) in
  0 + ((_w0 + _w1 + _w2 + _w3 + _w4) & 0);
fn ws_s_false(p:int) -> int =
  let _w0 = wr_b(p, 1072, 102) in
  let _w1 = wr_b(p, 1073, 97) in
  let _w2 = wr_b(p, 1074, 108) in
  let _w3 = wr_b(p, 1075, 115) in
  let _w4 = wr_b(p, 1076, 101) in
  let _w5 = wr_b(p, 1077, 0) in
  0 + ((_w0 + _w1 + _w2 + _w3 + _w4 + _w5) & 0);
fn ws_s_json_af_pfx(p:int) -> int =
  let _w0 = wr64le(p, 1080, 7585873168328368684) in
  let _w1 = wr64le(p, 1088, 8102082530363712120) in
  let _w2 = wr_b(p, 1096, 108) in
  let _w3 = wr_b(p, 1097, 105) in
  let _w4 = wr_b(p, 1098, 101) in
  let _w5 = wr_b(p, 1099, 100) in
  let _w6 = wr_b(p, 1100, 34) in
  let _w7 = wr_b(p, 1101, 58) in
  let _w8 = wr_b(p, 1102, 91) in
  let _w9 = wr_b(p, 1103, 0) in
  0 + ((_w0 + _w1 + _w2 + _w3 + _w4 + _w5 + _w6 + _w7 + _w8 + _w9) & 0);
fn ws_s_json_af_mid(p:int) -> int =
  let _w0 = wr_b(p, 1104, 93) in
  let _w1 = wr_b(p, 1105, 44) in
  let _w2 = wr_b(p, 1106, 0) in
  0 + ((_w0 + _w1 + _w2) & 0);
fn ws_s_json_diag_pfx(p:int) -> int =
  let _w0 = wr64le(p, 1112, 8029468853725831724) in
  let _w1 = wr64le(p, 1120, 6573604485085099123) in
  let _w2 = wr_b(p, 1128, 0) in
  0 + ((_w0 + _w1 + _w2) & 0);
fn ws_s_json_ce_pfx(p:int) -> int =
  let _w0 = wr64le(p, 1136, 7020378893159965307) in
  let _w1 = wr64le(p, 1144, 8026308934579141154) in
  let _w2 = wr64le(p, 1152, 8532478930839364964) in
  let _w3 = wr64le(p, 1160, 8029468853725834597) in
  let _w4 = wr64le(p, 1168, 3636143722760598643) in
  let _w5 = wr64le(p, 1176, 7366237985339223074) in
  let _w6 = wr64le(p, 1184, 8391088104797334625) in
  let _w7 = wr64le(p, 1192, 7311068678163097441) in
  let _w8 = wr64le(p, 1200, 7215378079578220914) in
  let _w9 = wr64le(p, 1208, 7598825393711702377) in
  let _w10 = wr64le(p, 1216, 8296329095317451619) in
  let _w11 = wr64le(p, 1224, 2484144665711179365) in
  let _w12 = wr64le(p, 1232, 2482168881970750010) in
  let _w13 = wr64le(p, 1240, 4189022085447885356) in
  let _w14 = wr64le(p, 1248, 7161130726890365730) in
  let _w15 = wr64le(p, 1256, 8386103206907109236) in
  let _w16 = wr_b(p, 1264, 105) in
  let _w17 = wr_b(p, 1265, 111) in
  let _w18 = wr_b(p, 1266, 110) in
  let _w19 = wr_b(p, 1267, 34) in
  let _w20 = wr_b(p, 1268, 44) in
  let _w21 = wr_b(p, 1269, 0) in
  0 + ((_w0 + _w1 + _w2 + _w3 + _w4 + _w5 + _w6 + _w7 + _w8 + _w9 + _w10 + _w11 + _w12 + _w13 + _w14 + _w15 + _w16 + _w17 + _w18 + _w19 + _w20 + _w21) & 0);
fn ws_s_json_ce_sfx(p:int) -> int =
  let _w0 = wr_b(p, 1272, 125) in
  let _w1 = wr_b(p, 1273, 93) in
  let _w2 = wr_b(p, 1274, 125) in
  let _w3 = wr_b(p, 1275, 10) in
  let _w4 = wr_b(p, 1276, 0) in
  0 + ((_w0 + _w1 + _w2 + _w3 + _w4) & 0);
fn ws_s_ce_arrow(p:int) -> int =
  let _w0 = wr_b(p, 1280, 41) in
  let _w1 = wr_b(p, 1281, 32) in
  let _w2 = wr_b(p, 1282, 61) in
  let _w3 = wr_b(p, 1283, 62) in
  let _w4 = wr_b(p, 1284, 32) in
  let _w5 = wr_b(p, 1285, 0) in
  0 + ((_w0 + _w1 + _w2 + _w3 + _w4 + _w5) & 0);
fn ws_s_ce_violates(p:int) -> int =
  let _w0 = wr64le(p, 1288, 7310575213482702368) in
  let _w1 = wr_b(p, 1296, 115) in
  let _w2 = wr_b(p, 1297, 32) in
  let _w3 = wr_b(p, 1298, 0) in
  0 + ((_w0 + _w1 + _w2 + _w3) & 0);
fn ws_s_st_pfx(p:int) -> int =
  let _w0 = wr64le(p, 1304, 6223777070599783755) in
  let _w1 = wr64le(p, 1312, 4995695180055273266) in
  let _w2 = wr_b(p, 1320, 83) in
  let _w3 = wr_b(p, 1321, 84) in
  let _w4 = wr_b(p, 1322, 58) in
  let _w5 = wr_b(p, 1323, 32) in
  let _w6 = wr_b(p, 1324, 0) in
  0 + ((_w0 + _w1 + _w2 + _w3 + _w4 + _w5 + _w6) & 0);
fn ws_s_st_pass(p:int) -> int =
  let _w0 = wr_b(p, 1328, 32) in
  let _w1 = wr_b(p, 1329, 80) in
  let _w2 = wr_b(p, 1330, 65) in
  let _w3 = wr_b(p, 1331, 83) in
  let _w4 = wr_b(p, 1332, 83) in
  let _w5 = wr_b(p, 1333, 10) in
  let _w6 = wr_b(p, 1334, 0) in
  0 + ((_w0 + _w1 + _w2 + _w3 + _w4 + _w5 + _w6) & 0);
fn ws_s_st_fail(p:int) -> int =
  let _w0 = wr_b(p, 1336, 32) in
  let _w1 = wr_b(p, 1337, 70) in
  let _w2 = wr_b(p, 1338, 65) in
  let _w3 = wr_b(p, 1339, 73) in
  let _w4 = wr_b(p, 1340, 76) in
  let _w5 = wr_b(p, 1341, 10) in
  let _w6 = wr_b(p, 1342, 0) in
  0 + ((_w0 + _w1 + _w2 + _w3 + _w4 + _w5 + _w6) & 0);
fn ws_s_st_t1(p:int) -> int =
  let _w0 = wr64le(p, 1344, 2322295175212199526) in
  let _w1 = wr64le(p, 1352, 2323048345212839284) in
  let _w2 = wr64le(p, 1360, 2338619929466004770) in
  let _w3 = wr64le(p, 1368, 4261020076899460452) in
  let _w4 = wr64le(p, 1376, 7070772799877361440) in
  let _w5 = wr_b(p, 1384, 97) in
  let _w6 = wr_b(p, 1385, 100) in
  let _w7 = wr_b(p, 1386, 0) in
  0 + ((_w0 + _w1 + _w2 + _w3 + _w4 + _w5 + _w6 + _w7) & 0);
fn ws_s_st_t2(p:int) -> int =
  let _w0 = wr64le(p, 1392, 7359009825968126053) in
  let _w1 = wr64le(p, 1400, 7000973659785666670) in
  let _w2 = wr64le(p, 1408, 7070700293551890490) in
  let _w3 = wr64le(p, 1416, 3251644511006826554) in
  let _w4 = wr64le(p, 1424, 2323048667233722430) in
  let _w5 = wr64le(p, 1432, 8314314714028204365) in
  let _w6 = wr64le(p, 1440, 4263046412618457384) in
  let _w7 = wr_b(p, 1448, 0) in
  0 + ((_w0 + _w1 + _w2 + _w3 + _w4 + _w5 + _w6 + _w7) & 0);
fn ws_s_st_t3(p:int) -> int =
  let _w0 = wr64le(p, 1456, 7957695015192261990) in
  let _w1 = wr64le(p, 1464, 8029180536799192608) in
  let _w2 = wr64le(p, 1472, 7887331407108009589) in
  let _w3 = wr64le(p, 1480, 2323344073927320930) in
  let _w4 = wr64le(p, 1488, 8872217045688481134) in
  let _w5 = wr64le(p, 1496, 8029180535641631008) in
  let _w6 = wr64le(p, 1504, 3467839041527115381) in
  let _w7 = wr64le(p, 1512, 7958552634295722025) in
  let _w8 = wr64le(p, 1520, 8317708033333080096) in
  let _w9 = wr64le(p, 1528, 4404631981797810292) in
  let _w10 = wr64le(p, 1536, 2338615557171798304) in
  let _w11 = wr64le(p, 1544, 2334669043991191594) in
  let _w12 = wr64le(p, 1552, 2323330077869302312) in
  let _w13 = wr64le(p, 1560, 8223708297638719537) in
  let _w14 = wr64le(p, 1568, 3472592446418154597) in
  let _w15 = wr64le(p, 1576, 8387235364911201072) in
  let _w16 = wr64le(p, 1584, 7310293694231245429) in
  let _w17 = wr_b(p, 1592, 59) in
  let _w18 = wr_b(p, 1593, 32) in
  let _w19 = wr_b(p, 1594, 125) in
  let _w20 = wr_b(p, 1595, 0) in
  0 + ((_w0 + _w1 + _w2 + _w3 + _w4 + _w5 + _w6 + _w7 + _w8 + _w9 + _w10 + _w11 + _w12 + _w13 + _w14 + _w15 + _w16 + _w17 + _w18 + _w19 + _w20) & 0);
fn ws_s_st_t4(p:int) -> int =
  let _w0 = wr64le(p, 1600, 7957695015192261990) in
  let _w1 = wr64le(p, 1608, 2322289677777072928) in
  let _w2 = wr64le(p, 1616, 2317509263027434862) in
  let _w3 = wr64le(p, 1624, 7305521896674573869) in
  let _w4 = wr64le(p, 1632, 2338605621587943538) in
  let _w5 = wr64le(p, 1640, 4264944294028338017) in
  let _w6 = wr64le(p, 1648, 7308260415139440160) in
  let _w7 = wr64le(p, 1656, 4264944294028714100) in
  let _w8 = wr64le(p, 1664, 2322571117566388512) in
  let _w9 = wr64le(p, 1672, 6998729198993615721) in
  let _w10 = wr64le(p, 1680, 7161674623541601123) in
  let _w11 = wr64le(p, 1688, 2341062820841401120) in
  let _w12 = wr64le(p, 1696, 6998715258809640306) in
  let _w13 = wr_b(p, 1704, 99) in
  let _w14 = wr_b(p, 1705, 99) in
  let _w15 = wr_b(p, 1706, 59) in
  let _w16 = wr_b(p, 1707, 32) in
  let _w17 = wr_b(p, 1708, 125) in
  let _w18 = wr_b(p, 1709, 0) in
  0 + ((_w0 + _w1 + _w2 + _w3 + _w4 + _w5 + _w6 + _w7 + _w8 + _w9 + _w10 + _w11 + _w12 + _w13 + _w14 + _w15 + _w16 + _w17 + _w18) & 0);
fn ws_s_st_t5(p:int) -> int =
  let _w0 = wr64le(p, 1712, 7957695015192261990) in
  let _w1 = wr64le(p, 1720, 2322300673010789664) in
  let _w2 = wr64le(p, 1728, 2317509263027434862) in
  let _w3 = wr64le(p, 1736, 7305521896674573869) in
  let _w4 = wr64le(p, 1744, 2338605621587943538) in
  let _w5 = wr64le(p, 1752, 6998659208056741985) in
  let _w6 = wr64le(p, 1760, 3539876725181660448) in
  let _w7 = wr64le(p, 1768, 7958552634295722043) in
  let _w8 = wr_b(p, 1776, 32) in
  let _w9 = wr_b(p, 1777, 97) in
  let _w10 = wr_b(p, 1778, 59) in
  let _w11 = wr_b(p, 1779, 32) in
  let _w12 = wr_b(p, 1780, 125) in
  let _w13 = wr_b(p, 1781, 0) in
  0 + ((_w0 + _w1 + _w2 + _w3 + _w4 + _w5 + _w6 + _w7 + _w8 + _w9 + _w10 + _w11 + _w12 + _w13) & 0);
fn ws_s_st_t6_fn(p:int) -> int =
  let _w0 = wr64le(p, 1784, 8602282538829113719) in
  let _w1 = wr_b(p, 1792, 0) in
  0 + ((_w0 + _w1) & 0);
fn ws_s_st_t6_args(p:int) -> int =
  let _w0 = wr64le(p, 1800, 6998642428109152610) in
  let _w1 = wr_b(p, 1808, 109) in
  let _w2 = wr_b(p, 1809, 116) in
  let _w3 = wr_b(p, 1810, 61) in
  let _w4 = wr_b(p, 1811, 49) in
  let _w5 = wr_b(p, 1812, 48) in
  let _w6 = wr_b(p, 1813, 0) in
  0 + ((_w0 + _w1 + _w2 + _w3 + _w4 + _w5 + _w6) & 0);
fn ws_s_st_t6_act(p:int) -> int =
  let _w0 = wr_b(p, 1816, 45) in
  let _w1 = wr_b(p, 1817, 53) in
  let _w2 = wr_b(p, 1818, 0) in
  0 + ((_w0 + _w1 + _w2) & 0);
fn ws_s_st_t6_cl(p:int) -> int =
  let _w0 = wr64le(p, 1824, 4476706038782059890) in
  let _w1 = wr64le(p, 1832, 8223614864769163325) in
  let _w2 = wr64le(p, 1840, 4412437419324175205) in
  let _w3 = wr64le(p, 1848, 3472328296227680544) in
  let _w4 = wr64le(p, 1856, 3472328296227680304) in
  let _w5 = wr64le(p, 1864, 3472328296227680304) in
  let _w6 = wr64le(p, 1872, 3472328296227680304) in
  let _w7 = wr64le(p, 1880, 3472328296227680304) in
  let _w8 = wr64le(p, 1888, 3472328296227680304) in
  let _w9 = wr64le(p, 1896, 3472328296227680304) in
  let _w10 = wr64le(p, 1904, 3472328296227680304) in
  let _w11 = wr64le(p, 1912, 3472328296227680304) in
  let _w12 = wr64le(p, 1920, 3472328296227680304) in
  let _w13 = wr64le(p, 1928, 3472328296227680304) in
  let _w14 = wr64le(p, 1936, 3472328296227680304) in
  let _w15 = wr64le(p, 1944, 3472328296227680304) in
  let _w16 = wr64le(p, 1952, 3472328296227680304) in
  let _w17 = wr64le(p, 1960, 3472328296227680304) in
  let _w18 = wr64le(p, 1968, 3472328296227680304) in
  let _w19 = wr64le(p, 1976, 3472328296227680304) in
  let _w20 = wr64le(p, 1984, 3472328296227680304) in
  let _w21 = wr_b(p, 1992, 48) in
  let _w22 = wr_b(p, 1993, 0) in
  0 + ((_w0 + _w1 + _w2 + _w3 + _w4 + _w5 + _w6 + _w7 + _w8 + _w9 + _w10 + _w11 + _w12 + _w13 + _w14 + _w15 + _w16 + _w17 + _w18 + _w19 + _w20 + _w21 + _w22) & 0);
fn ws_s_empty(p:int) -> int =
  let _w0 = wr_b(p, 2000, 0) in
  0 + ((_w0) & 0);
fn ws_s_k_strip_think_pre(p:int) -> int =
  let _w0 = wr64le(p, 2008, 7526690838071637107) in
  let _w1 = wr64le(p, 2016, 7018141420450705001) in
  let _w2 = wr_b(p, 2024, 109) in
  let _w3 = wr_b(p, 2025, 98) in
  let _w4 = wr_b(p, 2026, 108) in
  let _w5 = wr_b(p, 2027, 101) in
  let _w6 = wr_b(p, 2028, 0) in
  0 + ((_w0 + _w1 + _w2 + _w3 + _w4 + _w5 + _w6) & 0);
fn ws_s_k_strip_think_trl(p:int) -> int =
  let _w0 = wr64le(p, 2032, 7526690838071637107) in
  let _w1 = wr64le(p, 2040, 7593476290027155049) in
  let _w2 = wr_b(p, 2048, 108) in
  let _w3 = wr_b(p, 2049, 105) in
  let _w4 = wr_b(p, 2050, 110) in
  let _w5 = wr_b(p, 2051, 103) in
  let _w6 = wr_b(p, 2052, 0) in
  0 + ((_w0 + _w1 + _w2 + _w3 + _w4 + _w5 + _w6) & 0);
fn ws_s_k_strip_fence(p:int) -> int =
  let _w0 = wr64le(p, 2056, 7020317354969166963) in
  let _w1 = wr64le(p, 2064, 7362662425069644658) in
  let _w2 = wr_b(p, 2072, 101) in
  let _w3 = wr_b(p, 2073, 110) in
  let _w4 = wr_b(p, 2074, 99) in
  let _w5 = wr_b(p, 2075, 101) in
  let _w6 = wr_b(p, 2076, 0) in
  0 + ((_w0 + _w1 + _w2 + _w3 + _w4 + _w5 + _w6) & 0);
fn ws_s_k_strip_trailing(p:int) -> int =
  let _w0 = wr64le(p, 2080, 8247266778450916467) in
  let _w1 = wr64le(p, 2088, 7650885065885116769) in
  let _w2 = wr_b(p, 2096, 117) in
  let _w3 = wr_b(p, 2097, 110) in
  let _w4 = wr_b(p, 2098, 107) in
  let _w5 = wr_b(p, 2099, 0) in
  0 + ((_w0 + _w1 + _w2 + _w3 + _w4 + _w5) & 0);
fn ws_s_k_collapse_semi(p:int) -> int =
  let _w0 = wr64le(p, 2104, 7310310183885631331) in
  let _w1 = wr64le(p, 2112, 8299423229323076909) in
  let _w2 = wr64le(p, 2120, 7957698292251979109) in
  let _w3 = wr_b(p, 2128, 115) in
  let _w4 = wr_b(p, 2129, 0) in
  0 + ((_w0 + _w1 + _w2 + _w3 + _w4) & 0);
fn ws_s_k_slice(p:int) -> int =
  let _w0 = wr64le(p, 2136, 7596573310531954036) in
  let _w1 = wr64le(p, 2144, 8243126013411550563) in
  let _w2 = wr_b(p, 2152, 105) in
  let _w3 = wr_b(p, 2153, 110) in
  let _w4 = wr_b(p, 2154, 103) in
  let _w5 = wr_b(p, 2155, 0) in
  0 + ((_w0 + _w1 + _w2 + _w3 + _w4 + _w5) & 0);
fn ws_s_k_vis(p:int) -> int =
  let _w0 = wr64le(p, 2160, 7596562542864066934) in
  let _w1 = wr64le(p, 2168, 7594869363789625716) in
  let _w2 = wr_b(p, 2176, 120) in
  let _w3 = wr_b(p, 2177, 0) in
  0 + ((_w0 + _w1 + _w2 + _w3) & 0);
fn ws_s_k_kw(p:int) -> int =
  let _w0 = wr64le(p, 2184, 3270865052449203563) in
  let _w1 = wr_b(p, 2192, 97) in
  let _w2 = wr_b(p, 2193, 108) in
  let _w3 = wr_b(p, 2194, 105) in
  let _w4 = wr_b(p, 2195, 97) in
  let _w5 = wr_b(p, 2196, 115) in
  let _w6 = wr_b(p, 2197, 0) in
  0 + ((_w0 + _w1 + _w2 + _w3 + _w4 + _w5 + _w6) & 0);
fn ws_s_k_op(p:int) -> int =
  let _w0 = wr64le(p, 2200, 8245937404618567791) in
  let _w1 = wr_b(p, 2208, 45) in
  let _w2 = wr_b(p, 2209, 97) in
  let _w3 = wr_b(p, 2210, 108) in
  let _w4 = wr_b(p, 2211, 105) in
  let _w5 = wr_b(p, 2212, 97) in
  let _w6 = wr_b(p, 2213, 115) in
  let _w7 = wr_b(p, 2214, 0) in
  0 + ((_w0 + _w1 + _w2 + _w3 + _w4 + _w5 + _w6 + _w7) & 0);
fn ws_s_k_bool(p:int) -> int =
  let _w0 = wr64le(p, 2216, 3273661067383762786) in
  let _w1 = wr_b(p, 2224, 107) in
  let _w2 = wr_b(p, 2225, 101) in
  let _w3 = wr_b(p, 2226, 121) in
  let _w4 = wr_b(p, 2227, 119) in
  let _w5 = wr_b(p, 2228, 111) in
  let _w6 = wr_b(p, 2229, 114) in
  let _w7 = wr_b(p, 2230, 100) in
  let _w8 = wr_b(p, 2231, 0) in
  0 + ((_w0 + _w1 + _w2 + _w3 + _w4 + _w5 + _w6 + _w7 + _w8) & 0);
fn ws_s_k_type(p:int) -> int =
  let _w0 = wr64le(p, 2232, 7596553519070476660) in
  let _w1 = wr_b(p, 2240, 97) in
  let _w2 = wr_b(p, 2241, 115) in
  let _w3 = wr_b(p, 2242, 0) in
  0 + ((_w0 + _w1 + _w2 + _w3) & 0);
fn ws_s_k_arrow(p:int) -> int =
  let _w0 = wr64le(p, 2248, 7002378775432357224) in
  let _w1 = wr_b(p, 2256, 114) in
  let _w2 = wr_b(p, 2257, 114) in
  let _w3 = wr_b(p, 2258, 111) in
  let _w4 = wr_b(p, 2259, 119) in
  let _w5 = wr_b(p, 2260, 0) in
  0 + ((_w0 + _w1 + _w2 + _w3 + _w4 + _w5) & 0);
fn ws_s_k_rm_ret(p:int) -> int =
  let _w0 = wr64le(p, 2264, 8227343653625750898) in
  let _w1 = wr_b(p, 2272, 101) in
  let _w2 = wr_b(p, 2273, 116) in
  let _w3 = wr_b(p, 2274, 117) in
  let _w4 = wr_b(p, 2275, 114) in
  let _w5 = wr_b(p, 2276, 110) in
  let _w6 = wr_b(p, 2277, 0) in
  0 + ((_w0 + _w1 + _w2 + _w3 + _w4 + _w5 + _w6) & 0);
fn ws_s_k_bif(p:int) -> int =
  let _w0 = wr64le(p, 2280, 7379479377905545826) in
  let _w1 = wr64le(p, 2288, 7958535041169978413) in
  let _w2 = wr_b(p, 2296, 97) in
  let _w3 = wr_b(p, 2297, 114) in
  let _w4 = wr_b(p, 2298, 121) in
  let _w5 = wr_b(p, 2299, 0) in
  0 + ((_w0 + _w1 + _w2 + _w3 + _w4 + _w5) & 0);
fn ws_s_k_pblk(p:int) -> int =
  let _w0 = wr64le(p, 2304, 8028900182809802096) in
  let _w1 = wr64le(p, 2312, 7308266252029225827) in
  let _w2 = wr_b(p, 2320, 116) in
  let _w3 = wr_b(p, 2321, 0) in
  0 + ((_w0 + _w1 + _w2 + _w3) & 0);
fn ws_s_k_if(p:int) -> int =
  let _w0 = wr64le(p, 2328, 7310518051842909801) in
  let _w1 = wr_b(p, 2336, 114) in
  let _w2 = wr_b(p, 2337, 110) in
  let _w3 = wr_b(p, 2338, 97) in
  let _w4 = wr_b(p, 2339, 114) in
  let _w5 = wr_b(p, 2340, 121) in
  let _w6 = wr_b(p, 2341, 0) in
  0 + ((_w0 + _w1 + _w2 + _w3 + _w4 + _w5 + _w6) & 0);
fn ws_s_k_slet(p:int) -> int =
  let _w0 = wr64le(p, 2344, 8028914708455974259) in
  let _w1 = wr64le(p, 2352, 8031094013449481582) in
  let _w2 = wr_b(p, 2360, 45) in
  let _w3 = wr_b(p, 2361, 105) in
  let _w4 = wr_b(p, 2362, 110) in
  let _w5 = wr_b(p, 2363, 0) in
  0 + ((_w0 + _w1 + _w2 + _w3 + _w4 + _w5) & 0);
fn ws_s_k_pyt(p:int) -> int =
  let _w0 = wr64le(p, 2368, 8371468707124509040) in
  let _w1 = wr_b(p, 2376, 101) in
  let _w2 = wr_b(p, 2377, 114) in
  let _w3 = wr_b(p, 2378, 110) in
  let _w4 = wr_b(p, 2379, 97) in
  let _w5 = wr_b(p, 2380, 114) in
  let _w6 = wr_b(p, 2381, 121) in
  let _w7 = wr_b(p, 2382, 0) in
  0 + ((_w0 + _w1 + _w2 + _w3 + _w4 + _w5 + _w6 + _w7) & 0);
fn ws_s_k_math(p:int) -> int =
  let _w0 = wr64le(p, 2384, 7594310515400401261) in
  let _w1 = wr64le(p, 2392, 8243126013411552623) in
  let _w2 = wr_b(p, 2400, 105) in
  let _w3 = wr_b(p, 2401, 110) in
  let _w4 = wr_b(p, 2402, 103) in
  let _w5 = wr_b(p, 2403, 0) in
  0 + ((_w0 + _w1 + _w2 + _w3 + _w4 + _w5) & 0);
fn ws_s_k_tdir(p:int) -> int =
  let _w0 = wr64le(p, 2408, 8244230739016579444) in
  let _w1 = wr64le(p, 2416, 8246140826937484133) in
  let _w2 = wr_b(p, 2424, 105) in
  let _w3 = wr_b(p, 2425, 109) in
  let _w4 = wr_b(p, 2426, 105) in
  let _w5 = wr_b(p, 2427, 116) in
  let _w6 = wr_b(p, 2428, 105) in
  let _w7 = wr_b(p, 2429, 118) in
  let _w8 = wr_b(p, 2430, 101) in
  let _w9 = wr_b(p, 2431, 0) in
  0 + ((_w0 + _w1 + _w2 + _w3 + _w4 + _w5 + _w6 + _w7 + _w8 + _w9) & 0);
fn ws_s_k_msemi(p:int) -> int =
  let _w0 = wr64le(p, 2432, 3271705053495519597) in
  let _w1 = wr64le(p, 2440, 8028914708455974259) in
  let _w2 = wr_b(p, 2448, 110) in
  let _w3 = wr_b(p, 2449, 0) in
  0 + ((_w0 + _w1 + _w2 + _w3) & 0);
fn ws_s_desc_auto(p:int) -> int =
  let _w0 = wr64le(p, 2456, 8820700510885670734) in
  let _w1 = wr64le(p, 2464, 7312192650698843237) in
  let _w2 = wr64le(p, 2472, 2333817236834054002) in
  let _w3 = wr64le(p, 2480, 2329283692581778800) in
  let _w4 = wr_b(p, 2488, 107) in
  let _w5 = wr_b(p, 2489, 101) in
  let _w6 = wr_b(p, 2490, 114) in
  let _w7 = wr_b(p, 2491, 110) in
  let _w8 = wr_b(p, 2492, 101) in
  let _w9 = wr_b(p, 2493, 108) in
  let _w10 = wr_b(p, 2494, 0) in
  0 + ((_w0 + _w1 + _w2 + _w3 + _w4 + _w5 + _w6 + _w7 + _w8 + _w9 + _w10) & 0);
fn init_str_g0(p:int) -> int =
  let _s0 = ws_s_selftest(p) in
  let _s1 = ws_s_autofix(p) in
  let _s2 = ws_s_json(p) in
  let _s3 = ws_s_det(p) in
  let _s4 = ws_s_mask_only(p) in
  let _s5 = ws_s_max_passes(p) in
  let _s6 = ws_s_ce1line(p) in
  let _s7 = ws_s_dash(p) in
  let _s8 = ws_s_fn(p) in
  let _s9 = ws_s_def(p) in
  let _s10 = ws_s_function(p) in
  let _s11 = ws_s_export(p) in
  let _s12 = ws_s_public(p) in
  let _s13 = ws_s_private(p) in
  let _s14 = ws_s_pub(p) in
  0 + ((_s0 + _s1 + _s2 + _s3 + _s4 + _s5 + _s6 + _s7 + _s8 + _s9 + _s10 + _s11 + _s12 + _s13 + _s14) & 0);
fn init_str_g1(p:int) -> int =
  let _s0 = ws_s_if(p) in
  let _s1 = ws_s_else(p) in
  let _s2 = ws_s_return(p) in
  let _s3 = ws_s_let(p) in
  let _s4 = ws_s_const(p) in
  let _s5 = ws_s_for(p) in
  let _s6 = ws_s_while(p) in
  let _s7 = ws_s_switch(p) in
  let _s8 = ws_s_try(p) in
  let _s9 = ws_s_throw(p) in
  let _s10 = ws_s_var(p) in
  let _s11 = ws_s_and(p) in
  let _s12 = ws_s_or(p) in
  let _s13 = ws_s_not(p) in
  let _s14 = ws_s_text(p) in
  0 + ((_s0 + _s1 + _s2 + _s3 + _s4 + _s5 + _s6 + _s7 + _s8 + _s9 + _s10 + _s11 + _s12 + _s13 + _s14) & 0);
fn init_str_g2(p:int) -> int =
  let _s0 = ws_s_int(p) in
  let _s1 = ws_s_bool(p) in
  let _s2 = ws_s_ints(p) in
  let _s3 = ws_s_string(p) in
  let _s4 = ws_s_str(p) in
  let _s5 = ws_s_String(p) in
  let _s6 = ws_s_number(p) in
  let _s7 = ws_s_integer(p) in
  let _s8 = ws_s_Integer(p) in
  let _s9 = ws_s_i64(p) in
  let _s10 = ws_s_i32(p) in
  let _s11 = ws_s_u64(p) in
  let _s12 = ws_s_u32(p) in
  let _s13 = ws_s_bigint(p) in
  let _s14 = ws_s_BigInt(p) in
  0 + ((_s0 + _s1 + _s2 + _s3 + _s4 + _s5 + _s6 + _s7 + _s8 + _s9 + _s10 + _s11 + _s12 + _s13 + _s14) & 0);
fn init_str_g3(p:int) -> int =
  let _s0 = ws_s_boolean(p) in
  let _s1 = ws_s_Boolean(p) in
  let _s2 = ws_s_ints_list(p) in
  let _s3 = ws_s_array(p) in
  let _s4 = ws_s_list(p) in
  let _s5 = ws_s_text_len(p) in
  let _s6 = ws_s_ints_len(p) in
  let _s7 = ws_s_len(p) in
  let _s8 = ws_s_length(p) in
  let _s9 = ws_s_text_slice(p) in
  let _s10 = ws_s_comma_sp(p) in
  let _s11 = ws_s_semi(p) in
  let _s12 = ws_s_eq(p) in
  let _s13 = ws_s_eq2(p) in
  let _s14 = ws_s_ne2(p) in
  0 + ((_s0 + _s1 + _s2 + _s3 + _s4 + _s5 + _s6 + _s7 + _s8 + _s9 + _s10 + _s11 + _s12 + _s13 + _s14) & 0);
fn init_str_g4(p:int) -> int =
  let _s0 = ws_s_amp2(p) in
  let _s1 = ws_s_pipe2(p) in
  let _s2 = ws_s_bang(p) in
  let _s3 = ws_s_qmark(p) in
  let _s4 = ws_s_colon_sp(p) in
  let _s5 = ws_s_lp2(p) in
  let _s6 = ws_s_rp2(p) in
  let _s7 = ws_s_mid_q(p) in
  let _s8 = ws_s_mid_c(p) in
  let _s9 = ws_s_let_sp(p) in
  let _s10 = ws_s_eq_sp(p) in
  let _s11 = ws_s_in_sp(p) in
  let _s12 = ws_s_math_abs(p) in
  let _s13 = ws_s_abs(p) in
  let _s14 = ws_s_math_min(p) in
  0 + ((_s0 + _s1 + _s2 + _s3 + _s4 + _s5 + _s6 + _s7 + _s8 + _s9 + _s10 + _s11 + _s12 + _s13 + _s14) & 0);
fn init_str_g5(p:int) -> int =
  let _s0 = ws_s_min(p) in
  let _s1 = ws_s_math_max(p) in
  let _s2 = ws_s_max(p) in
  let _s3 = ws_s_clamp(p) in
  let _s4 = ws_s_dialect_syntax(p) in
  let _s5 = ws_s_syntax_error(p) in
  let _s6 = ws_s_schema(p) in
  let _s7 = ws_s_schema_v2(p) in
  let _s8 = ws_s_stage(p) in
  let _s9 = ws_s_compile(p) in
  let _s10 = ws_s_verify(p) in
  let _s11 = ws_s_sem_hash(p) in
  let _s12 = ws_s_kind(p) in
  let _s13 = ws_s_offset(p) in
  let _s14 = ws_s_before(p) in
  0 + ((_s0 + _s1 + _s2 + _s3 + _s4 + _s5 + _s6 + _s7 + _s8 + _s9 + _s10 + _s11 + _s12 + _s13 + _s14) & 0);
fn init_str_g6(p:int) -> int =
  let _s0 = ws_s_after(p) in
  let _s1 = ws_s_description(p) in
  let _s2 = ws_s_source(p) in
  let _s3 = ws_s_severity(p) in
  let _s4 = ws_s_error(p) in
  let _s5 = ws_s_code(p) in
  let _s6 = ws_s_message(p) in
  let _s7 = ws_s_err_msg(p) in
  let _s8 = ws_s_elapsed_us(p) in
  let _s9 = ws_s_ce1_key(p) in
  let _s10 = ws_s_json_ok_pfx(p) in
  let _s11 = ws_s_true(p) in
  let _s12 = ws_s_false(p) in
  let _s13 = ws_s_json_af_pfx(p) in
  let _s14 = ws_s_json_af_mid(p) in
  0 + ((_s0 + _s1 + _s2 + _s3 + _s4 + _s5 + _s6 + _s7 + _s8 + _s9 + _s10 + _s11 + _s12 + _s13 + _s14) & 0);
fn init_str_g7(p:int) -> int =
  let _s0 = ws_s_json_diag_pfx(p) in
  let _s1 = ws_s_json_ce_pfx(p) in
  let _s2 = ws_s_json_ce_sfx(p) in
  let _s3 = ws_s_ce_arrow(p) in
  let _s4 = ws_s_ce_violates(p) in
  let _s5 = ws_s_st_pfx(p) in
  let _s6 = ws_s_st_pass(p) in
  let _s7 = ws_s_st_fail(p) in
  let _s8 = ws_s_st_t1(p) in
  let _s9 = ws_s_st_t2(p) in
  let _s10 = ws_s_st_t3(p) in
  let _s11 = ws_s_st_t4(p) in
  let _s12 = ws_s_st_t5(p) in
  let _s13 = ws_s_st_t6_fn(p) in
  let _s14 = ws_s_st_t6_args(p) in
  0 + ((_s0 + _s1 + _s2 + _s3 + _s4 + _s5 + _s6 + _s7 + _s8 + _s9 + _s10 + _s11 + _s12 + _s13 + _s14) & 0);
fn init_str_g8(p:int) -> int =
  let _s0 = ws_s_st_t6_act(p) in
  let _s1 = ws_s_st_t6_cl(p) in
  let _s2 = ws_s_empty(p) in
  let _s3 = ws_s_k_strip_think_pre(p) in
  let _s4 = ws_s_k_strip_think_trl(p) in
  let _s5 = ws_s_k_strip_fence(p) in
  let _s6 = ws_s_k_strip_trailing(p) in
  let _s7 = ws_s_k_collapse_semi(p) in
  let _s8 = ws_s_k_slice(p) in
  let _s9 = ws_s_k_vis(p) in
  let _s10 = ws_s_k_kw(p) in
  let _s11 = ws_s_k_op(p) in
  let _s12 = ws_s_k_bool(p) in
  let _s13 = ws_s_k_type(p) in
  let _s14 = ws_s_k_arrow(p) in
  0 + ((_s0 + _s1 + _s2 + _s3 + _s4 + _s5 + _s6 + _s7 + _s8 + _s9 + _s10 + _s11 + _s12 + _s13 + _s14) & 0);
fn init_str_g9(p:int) -> int =
  let _s0 = ws_s_k_rm_ret(p) in
  let _s1 = ws_s_k_bif(p) in
  let _s2 = ws_s_k_pblk(p) in
  let _s3 = ws_s_k_if(p) in
  let _s4 = ws_s_k_slet(p) in
  let _s5 = ws_s_k_pyt(p) in
  let _s6 = ws_s_k_math(p) in
  let _s7 = ws_s_k_tdir(p) in
  let _s8 = ws_s_k_msemi(p) in
  let _s9 = ws_s_desc_auto(p) in
  0 + ((_s0 + _s1 + _s2 + _s3 + _s4 + _s5 + _s6 + _s7 + _s8 + _s9) & 0);
fn init_strings(p:int) -> int =
  let _g0 = init_str_g0(p) in
  let _g1 = init_str_g1(p) in
  let _g2 = init_str_g2(p) in
  let _g3 = init_str_g3(p) in
  let _g4 = init_str_g4(p) in
  let _g5 = init_str_g5(p) in
  let _g6 = init_str_g6(p) in
  let _g7 = init_str_g7(p) in
  let _g8 = init_str_g8(p) in
  let _g9 = init_str_g9(p) in
  0 + ((_g0 + _g1 + _g2 + _g3 + _g4 + _g5 + _g6 + _g7 + _g8 + _g9) & 0);

fn sha_k_init(kp:int) -> int =
  let _k0 = wr32le(kp, 0, 1116352408) in
  let _k1 = wr32le(kp, 4, 1899447441) in
  let _k2 = wr32le(kp, 8, 3049323471) in
  let _k3 = wr32le(kp, 12, 3921009573) in
  let _k4 = wr32le(kp, 16, 961987163) in
  let _k5 = wr32le(kp, 20, 1508970993) in
  let _k6 = wr32le(kp, 24, 2453635748) in
  let _k7 = wr32le(kp, 28, 2870763221) in
  let _k8 = wr32le(kp, 32, 3624381080) in
  let _k9 = wr32le(kp, 36, 310598401) in
  let _k10 = wr32le(kp, 40, 607225278) in
  let _k11 = wr32le(kp, 44, 1426881987) in
  let _k12 = wr32le(kp, 48, 1925078388) in
  let _k13 = wr32le(kp, 52, 2162078206) in
  let _k14 = wr32le(kp, 56, 2614888103) in
  let _k15 = wr32le(kp, 60, 3248222580) in
  let _k16 = wr32le(kp, 64, 3835390401) in
  let _k17 = wr32le(kp, 68, 4022224774) in
  let _k18 = wr32le(kp, 72, 264347078) in
  let _k19 = wr32le(kp, 76, 604807628) in
  let _k20 = wr32le(kp, 80, 770255983) in
  let _k21 = wr32le(kp, 84, 1249150122) in
  let _k22 = wr32le(kp, 88, 1555081692) in
  let _k23 = wr32le(kp, 92, 1996064986) in
  let _k24 = wr32le(kp, 96, 2554220882) in
  let _k25 = wr32le(kp, 100, 2821834349) in
  let _k26 = wr32le(kp, 104, 2952996808) in
  let _k27 = wr32le(kp, 108, 3210313671) in
  let _k28 = wr32le(kp, 112, 3336571891) in
  let _k29 = wr32le(kp, 116, 3584528711) in
  let _k30 = wr32le(kp, 120, 113926993) in
  let _k31 = wr32le(kp, 124, 338241895) in
  let _k32 = wr32le(kp, 128, 666307205) in
  let _k33 = wr32le(kp, 132, 773529912) in
  let _k34 = wr32le(kp, 136, 1294757372) in
  let _k35 = wr32le(kp, 140, 1396182291) in
  let _k36 = wr32le(kp, 144, 1695183700) in
  let _k37 = wr32le(kp, 148, 1986661051) in
  let _k38 = wr32le(kp, 152, 2177026350) in
  let _k39 = wr32le(kp, 156, 2456956037) in
  let _k40 = wr32le(kp, 160, 2730485921) in
  let _k41 = wr32le(kp, 164, 2820302411) in
  let _k42 = wr32le(kp, 168, 3259730800) in
  let _k43 = wr32le(kp, 172, 3345764771) in
  let _k44 = wr32le(kp, 176, 3516065817) in
  let _k45 = wr32le(kp, 180, 3600352804) in
  let _k46 = wr32le(kp, 184, 4094571909) in
  let _k47 = wr32le(kp, 188, 275423344) in
  let _k48 = wr32le(kp, 192, 430227734) in
  let _k49 = wr32le(kp, 196, 506948616) in
  let _k50 = wr32le(kp, 200, 659060556) in
  let _k51 = wr32le(kp, 204, 883997877) in
  let _k52 = wr32le(kp, 208, 958139571) in
  let _k53 = wr32le(kp, 212, 1322822218) in
  let _k54 = wr32le(kp, 216, 1537002063) in
  let _k55 = wr32le(kp, 220, 1747873779) in
  let _k56 = wr32le(kp, 224, 1955562222) in
  let _k57 = wr32le(kp, 228, 2024104815) in
  let _k58 = wr32le(kp, 232, 2227730452) in
  let _k59 = wr32le(kp, 236, 2361852424) in
  let _k60 = wr32le(kp, 240, 2428436474) in
  let _k61 = wr32le(kp, 244, 2756734187) in
  let _k62 = wr32le(kp, 248, 3204031479) in
  let _k63 = wr32le(kp, 252, 3329325298) in
  0 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5 + _k6 + _k7 + _k8 + _k9 + _k10 + _k11 + _k12 + _k13 + _k14 + _k15 + _k16 + _k17 + _k18 + _k19 + _k20 + _k21 + _k22 + _k23 + _k24 + _k25 + _k26 + _k27 + _k28 + _k29 + _k30 + _k31 + _k32 + _k33 + _k34 + _k35 + _k36 + _k37 + _k38 + _k39 + _k40 + _k41 + _k42 + _k43 + _k44 + _k45 + _k46 + _k47 + _k48 + _k49 + _k50 + _k51 + _k52 + _k53 + _k54 + _k55 + _k56 + _k57 + _k58 + _k59 + _k60 + _k61 + _k62 + _k63) & 0);

fn kind_off(kid:int) -> int = (kid == 1) ? 2008 : ((kid == 2) ? 2032 : ((kid == 3) ? 2056 : ((kid == 4) ? 2080 : ((kid == 5) ? 2104 : ((kid == 6) ? 2136 : ((kid == 7) ? 2160 : ((kid == 8) ? 2184 : ((kid == 9) ? 2200 : ((kid == 10) ? 2216 : ((kid == 11) ? 2232 : ((kid == 12) ? 2248 : ((kid == 13) ? 2264 : ((kid == 14) ? 2280 : ((kid == 15) ? 2304 : ((kid == 16) ? 2328 : ((kid == 17) ? 2344 : ((kid == 18) ? 2368 : ((kid == 19) ? 2384 : ((kid == 20) ? 2408 : ((kid == 21) ? 2432 : (0)))))))))))))))))))));
fn kind_len(kid:int) -> int = (kid == 1) ? 20 : ((kid == 2) ? 20 : ((kid == 3) ? 20 : ((kid == 4) ? 19 : ((kid == 5) ? 25 : ((kid == 6) ? 19 : ((kid == 7) ? 17 : ((kid == 8) ? 13 : ((kid == 9) ? 14 : ((kid == 10) ? 15 : ((kid == 11) ? 10 : ((kid == 12) ? 12 : ((kid == 13) ? 13 : ((kid == 14) ? 19 : ((kid == 15) ? 17 : ((kid == 16) ? 13 : ((kid == 17) ? 19 : ((kid == 18) ? 14 : ((kid == 19) ? 19 : ((kid == 20) ? 23 : ((kid == 21) ? 17 : (0)))))))))))))))))))));


fn is_alpha(c:int) -> int = ((c >= 97 && c <= 122) || (c >= 65 && c <= 90) || c == 95) ? 1 : 0;
fn is_digit(c:int) -> int = (c >= 48 && c <= 57) ? 1 : 0;
fn is_alnum(c:int) -> int = (is_alpha(c) != 0 || is_digit(c) != 0) ? 1 : 0;
fn is_ws(c:int) -> int = (c == 32 || c == 9 || c == 10 || c == 13) ? 1 : 0;
fn to_lower(c:int) -> int = (c >= 65 && c <= 90) ? (c + 32) : c;

fn copy_step(st:int, _k:int) -> int =
  let i = rd64le(st, 24) in
  let n = rd64le(st, 0) in
  (i >= n) ? st :
  (let _w = wr_b(rd64le(st, 16), i, ub(rd64le(st, 8), i)) in
   wr64le(st, 24, i + 1) + (_w & 0));
fn copy_bytes(src:int, dst:int, n:int, scr:int) -> int =
  (n <= 0) ? 0 : (iterate(copy_step, n, wr64le(wr64le(wr64le(wr64le(scr, 0, n), 8, src), 16, dst), 24, 0)) & 0);

fn mem_zero_step(st:int, _k:int) -> int =
  let i = rd64le(st, 16) in
  let n = rd64le(st, 0) in
  (i >= n) ? st : (let _w = wr_b(rd64le(st, 8), i, 0) in wr64le(st, 16, i + 1) + (_w & 0));
fn mem_zero(dst:int, n:int, scr:int) -> int =
  (n <= 0) ? 0 : (iterate(mem_zero_step, n, wr64le(wr64le(wr64le(scr, 0, n), 8, dst), 16, 0)) & 0);

fn mem_eq_step(st:int, _k:int) -> int =
  (rd64le(st, 0) != 0) ? st :
  (let i = rd64le(st, 24) in
   let n = rd64le(st, 32) in
   (i >= n) ? wr64le(st, 0, 1) :
   ((ub(rd64le(st, 8), i) != ub(rd64le(st, 16), i)) ? wr64le(st, 0, 2) : wr64le(st, 24, i + 1)));
fn mem_eq(a:int, b:int, n:int, scr:int) -> int =
  (n <= 0) ? 1 :
  ((rd64le(iterate(mem_eq_step, n + 1, wr64le(wr64le(wr64le(wr64le(wr64le(scr, 0, 0), 8, a), 16, b), 24, 0), 32, n)), 0) == 1) ? 1 : 0);

fn len_step(st:int, _i:int) -> int =
  (rd64le(st, 0) != 0) ? st :
  (let p = rd64le(st, 8) in let n = rd64le(st, 16) in
   (ub(p, n) == 0) ? wr64le(st, 0, 1) : wr64le(st, 16, n + 1));
fn cstr_len(p:int, scr:int) -> int =
  rd64le(iterate(len_step, 4096, wr64le(wr64le(wr64le(scr, 0, 0), 8, p), 16, 0)), 16);

fn slice_eq(s:int, slen:int, c:int, clen:int, scr:int) -> int =
  (slen != clen) ? 0 : mem_eq(s, c, slen, scr);
fn starts_with(s:int, rem:int, c:int, clen:int, scr:int) -> int =
  (rem < clen) ? 0 : mem_eq(s, c, clen, scr);

