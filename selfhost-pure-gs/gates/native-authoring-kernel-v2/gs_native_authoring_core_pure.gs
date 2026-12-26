// Pure-GS zero-libc replacement for selfhost-pure-gs/gates/native-authoring-kernel-v2/gs_native_authoring_core.c
// Built with: gs_driver_p3.elf --det-compile gs_native_authoring_core_pure.gs gs_native_authoring_core.elf --cli --no-isolate --regions 0 --scalars 0

/// Read an unsigned byte from the buffer at offset.
fn nac_ub(p:int, i:int) -> int = buf_byte(p, i) & 255;
/// Write a single byte into the buffer at offset.
fn nac_wr_b(b:int, off:int, v:int) -> int =
  let rc = buf_set_byte(b, off, v & 255) in (rc >= 0) ? b : b;
/// Read a little-endian 16-bit unsigned integer from the buffer.
fn nac_rd16le(p:int, off:int) -> int = nac_ub(p, off) | (nac_ub(p, off + 1) << 8);
/// Write a sequence of bytes into the destination buffer.
fn nacp18_wr_bn(b:int, off:int, w:int, n:int) -> int =
  let b0 = nac_wr_b(b, off, w & 255) in
  let b1 = n > 1 ? nac_wr_b(b0, off + 1, (w >> 8) & 255) : b0 in
  let b2 = n > 2 ? nac_wr_b(b1, off + 2, (w >> 16) & 255) : b1 in
  let b3 = n > 3 ? nac_wr_b(b2, off + 3, (w >> 24) & 255) : b2 in
  let b4 = n > 4 ? nac_wr_b(b3, off + 4, (w >> 32) & 255) : b3 in
  let b5 = n > 5 ? nac_wr_b(b4, off + 5, (w >> 40) & 255) : b4 in
  let b6 = n > 6 ? nac_wr_b(b5, off + 6, (w >> 48) & 255) : b5 in
  n > 7 ? nac_wr_b(b6, off + 7, (w >> 56) & 255) : b6;
/// Read a little-endian 32-bit unsigned integer from the buffer.
fn rd32le(p:int, off:int) -> int =
  nac_ub(p, off) | (nac_ub(p, off + 1) << 8) | (nac_ub(p, off + 2) << 16) | (nac_ub(p, off + 3) << 24);
/// Read a big-endian 32-bit unsigned integer from the buffer.
fn nac_rd32be(p:int, off:int) -> int =
  ((nac_ub(p, off) << 24) | (nac_ub(p, off + 1) << 16) | (nac_ub(p, off + 2) << 8) | nac_ub(p, off + 3)) & 4294967295;
/// Read a little-endian 64-bit unsigned integer from the buffer.
fn rd64le(p:int, off:int) -> int =
  (rd32le(p, off) & 4294967295) | ((rd32le(p, off + 4) & 4294967295) << 32);
/// Write a little-endian 32-bit unsigned integer into the buffer.
fn wr32le(b:int, off:int, v:int) -> int =
  let b1 = nac_wr_b(b, off, v) in let b2 = nac_wr_b(b1, off + 1, v >> 8) in
  let b3 = nac_wr_b(b2, off + 2, v >> 16) in nac_wr_b(b3, off + 3, v >> 24);
/// Write a big-endian 32-bit unsigned integer into the buffer.
fn nac_wr32be(b:int, off:int, v:int) -> int =
  let b1 = nac_wr_b(b, off, v >> 24) in let b2 = nac_wr_b(b1, off + 1, v >> 16) in
  let b3 = nac_wr_b(b2, off + 2, v >> 8) in nac_wr_b(b3, off + 3, v);
/// Write a little-endian 64-bit unsigned integer into the buffer.
fn wr64le(b:int, off:int, v:int) -> int =
  let b1 = wr32le(b, off, v & 4294967295) in wr32le(b1, off + 4, (v >> 32) & 4294967295);

/// Return capability effect constant for mmap operations.
effect(mmap) fn nac_fx_mmap(n:int) -> int = sys_mmap_rw(n);
/// Return capability effect constant for read operations.
effect(read) fn nac_fx_read(fd:int, buf:int, n:int) -> int = sys_read(fd, buf, n);
/// Return capability effect constant for write operations.
effect(write) fn nac_fx_write(fd:int, buf:int, n:int) -> int = sys_write(fd, buf, n);
/// Return capability effect constant for close operations.
effect(close) fn nac_fx_close(fd:int) -> int = sys_close(fd);
/// Return capability effect constant for fstat operations.
effect(fstat) fn nac_fx_fstat(fd:int, st:int) -> int = sys_fstat(fd, st);
/// Return capability effect constant for openat operations.
effect(openat) fn nac_fx_openat(dfd:int, p:int, fl:int, mode:int) -> int = sys_openat(dfd, p, fl, mode);
/// Return capability effect constant for clock_gettime operations.
effect(clock_gettime) fn nac_fx_clock_gettime(cid:int, tp:int) -> int = sys_clock_gettime(cid, tp);
/// Return capability effect constant for exit operations.
effect(exit_group) fn nac_fx_exit(c:int) -> int = sys_exit(c);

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

/// Return global arena offset pointer for cur.
effect(mmap) fn g_cur(g:int) -> int = rd64le(g, 0);
/// Return global arena offset pointer for nxt.
fn g_nxt(g:int) -> int = rd64le(g, 8);
/// Return global arena offset pointer for len.
fn g_len(g:int) -> int = rd64le(g, 16);
/// Return global arena offset pointer for fixc.
fn g_fixc(g:int) -> int = rd64le(g, 24);
/// Return global arena offset pointer for envc.
fn g_envc(g:int) -> int = rd64le(g, 40);
/// Return global arena offset pointer for mask.
fn g_mask(g:int) -> int = rd64le(g, 48);
/// Return global arena offset pointer for tmp.
fn g_tmp(g:int) -> int = rd64le(g, 56);
/// Native authoring P18 helper: g out.
fn nacp18_g_out(g:int) -> int = rd64le(g, 64);
/// Native authoring core helper: g opos.
fn nac_g_opos(g:int) -> int = rd64le(g, 72);
/// Return global arena offset pointer for ocap.
fn g_ocap(g:int) -> int = rd64le(g, 80);
/// Return global arena offset pointer for fixes.
fn g_fixes(g:int) -> int = rd64le(g, 88);
/// Return global arena offset pointer for env.
fn g_env(g:int) -> int = rd64le(g, 96);
/// Native authoring core helper: g scr.
fn nac_g_scr(g:int) -> int = rd64le(g, 104);
/// Native authoring core helper: g sp.
fn nac_g_sp(g:int) -> int = rd64le(g, 112);
/// Return global arena offset pointer for tpos.
fn g_tpos(g:int) -> int = rd64le(g, 120);

/// String/whitespace/slice helper for authoring core: s selftest.
fn ws_s_selftest(p:int) -> int =
  let _w0 = wr64le(p, 0, 7310580710873705773) in
  let _w3 = nacp18_wr_bn(p, 8, 29811, 3) in
  0 + ((_w0 + _w3) & 0);
/// String/whitespace/slice helper for authoring core: s autofix.
fn ws_s_autofix(p:int) -> int =
  let _w0 = wr64le(p, 16, 7594880367583112493) in
  let _w2 = nacp18_wr_bn(p, 24, 120, 2) in
  0 + ((_w0 + _w2) & 0);
/// String/whitespace/slice helper for authoring core: s json.
fn ws_s_json(p:int) -> int =
  let _w6 = nacp18_wr_bn(p, 32, 121424956763437, 7) in
  0 + ((_w6) & 0);
/// String/whitespace/slice helper for authoring core: s det.
fn ws_s_det(p:int) -> int =
  let _w0 = wr64le(p, 40, 7886477448070835501) in
  let _w8 = nacp18_wr_bn(p, 48, 27981971567767145, 8) in
  0 + ((_w0 + _w8) & 0);
/// String/whitespace/slice helper for authoring core: s mask only.
fn ws_s_mask_only(p:int) -> int =
  let _w0 = wr64le(p, 56, 8011177455461936429) in
  let _w4 = nacp18_wr_bn(p, 64, 7957614, 4) in
  0 + ((_w0 + _w4) & 0);
/// String/whitespace/slice helper for authoring core: s max passes.
fn ws_s_max_passes(p:int) -> int =
  let _w0 = wr64le(p, 72, 7021161814124473645) in
  let _w5 = nacp18_wr_bn(p, 80, 1936028531, 5) in
  0 + ((_w0 + _w5) & 0);
/// String/whitespace/slice helper for authoring core: s ce1line.
fn ws_s_ce1line(p:int) -> int =
  let _w0 = wr64le(p, 88, 7956009176136887597) in
  let _w2 = nacp18_wr_bn(p, 96, 101, 2) in
  0 + ((_w0 + _w2) & 0);
/// String/whitespace/slice helper for authoring core: s dash.
fn ws_s_dash(p:int) -> int =
  let _w1 = nacp18_wr_bn(p, 104, 45, 2) in
  0 + ((_w1) & 0);
/// String/whitespace/slice helper for authoring core: s fn.
fn ws_s_fn(p:int) -> int =
  let _w2 = nacp18_wr_bn(p, 112, 28262, 3) in
  0 + ((_w2) & 0);
/// String/whitespace/slice helper for authoring core: s def.
fn ws_s_def(p:int) -> int =
  let _w3 = nacp18_wr_bn(p, 120, 6710628, 4) in
  0 + ((_w3) & 0);
/// String/whitespace/slice helper for authoring core: s function.
fn ws_s_function(p:int) -> int =
  let _w0 = wr64le(p, 128, 7957695015192261990) in
  let _w1 = nac_wr_b(p, 136, 0) in
  0 + ((_w0 + _w1) & 0);
/// String/whitespace/slice helper for authoring core: s export.
fn ws_s_export(p:int) -> int =
  let _w6 = nacp18_wr_bn(p, 144, 128034844735589, 7) in
  0 + ((_w6) & 0);
/// String/whitespace/slice helper for authoring core: s public.
fn ws_s_public(p:int) -> int =
  let _w6 = nacp18_wr_bn(p, 152, 109304441107824, 7) in
  0 + ((_w6) & 0);
/// String/whitespace/slice helper for authoring core: s private.
fn ws_s_private(p:int) -> int =
  let _w7 = nacp18_wr_bn(p, 160, 28556934595048048, 8) in
  0 + ((_w7) & 0);
/// String/whitespace/slice helper for authoring core: s pub.
fn ws_s_pub(p:int) -> int =
  let _w3 = nacp18_wr_bn(p, 168, 6452592, 4) in
  0 + ((_w3) & 0);
/// String/whitespace/slice helper for authoring core: s if.
fn ws_s_if(p:int) -> int =
  let _w2 = nacp18_wr_bn(p, 176, 26217, 3) in
  0 + ((_w2) & 0);
/// String/whitespace/slice helper for authoring core: s else.
fn ws_s_else(p:int) -> int =
  let _w4 = nacp18_wr_bn(p, 184, 1702063205, 5) in
  0 + ((_w4) & 0);
/// String/whitespace/slice helper for authoring core: s return.
fn ws_s_return(p:int) -> int =
  let _w6 = nacp18_wr_bn(p, 192, 121437875889522, 7) in
  0 + ((_w6) & 0);
/// String/whitespace/slice helper for authoring core: s let.
fn ws_s_let(p:int) -> int =
  let _w3 = nacp18_wr_bn(p, 200, 7628140, 4) in
  0 + ((_w3) & 0);
/// String/whitespace/slice helper for authoring core: s const.
fn ws_s_const(p:int) -> int =
  let _w5 = nacp18_wr_bn(p, 208, 500152823651, 6) in
  0 + ((_w5) & 0);
/// String/whitespace/slice helper for authoring core: s for.
fn ws_s_for(p:int) -> int =
  let _w3 = nacp18_wr_bn(p, 216, 7499622, 4) in
  0 + ((_w3) & 0);
/// String/whitespace/slice helper for authoring core: s while.
fn ws_s_while(p:int) -> int =
  let _w5 = nacp18_wr_bn(p, 224, 435610544247, 6) in
  0 + ((_w5) & 0);
/// String/whitespace/slice helper for authoring core: s switch.
fn ws_s_switch(p:int) -> int =
  let _w6 = nacp18_wr_bn(p, 232, 114776364119923, 7) in
  0 + ((_w6) & 0);
/// String/whitespace/slice helper for authoring core: s try.
fn ws_s_try(p:int) -> int =
  let _w3 = nacp18_wr_bn(p, 240, 7959156, 4) in
  0 + ((_w3) & 0);
/// String/whitespace/slice helper for authoring core: s throw.
fn ws_s_throw(p:int) -> int =
  let _w5 = nacp18_wr_bn(p, 248, 512970877044, 6) in
  0 + ((_w5) & 0);
/// String/whitespace/slice helper for authoring core: s var.
fn ws_s_var(p:int) -> int =
  let _w3 = nacp18_wr_bn(p, 256, 7496054, 4) in
  0 + ((_w3) & 0);
/// String/whitespace/slice helper for authoring core: s and.
fn ws_s_and(p:int) -> int =
  let _w3 = nacp18_wr_bn(p, 264, 6581857, 4) in
  0 + ((_w3) & 0);
/// String/whitespace/slice helper for authoring core: s or.
fn ws_s_or(p:int) -> int =
  let _w2 = nacp18_wr_bn(p, 272, 29295, 3) in
  0 + ((_w2) & 0);
/// String/whitespace/slice helper for authoring core: s not.
fn ws_s_not(p:int) -> int =
  let _w3 = nacp18_wr_bn(p, 280, 7630702, 4) in
  0 + ((_w3) & 0);
/// String/whitespace/slice helper for authoring core: s text.
fn ws_s_text(p:int) -> int =
  let _w4 = nacp18_wr_bn(p, 288, 1954047348, 5) in
  0 + ((_w4) & 0);
/// String/whitespace/slice helper for authoring core: s int.
fn ws_s_int(p:int) -> int =
  let _w3 = nacp18_wr_bn(p, 296, 7630441, 4) in
  0 + ((_w3) & 0);
/// String/whitespace/slice helper for authoring core: s bool.
fn ws_s_bool(p:int) -> int =
  let _w4 = nacp18_wr_bn(p, 304, 1819242338, 5) in
  0 + ((_w4) & 0);
/// String/whitespace/slice helper for authoring core: s ints.
fn ws_s_ints(p:int) -> int =
  let _w4 = nacp18_wr_bn(p, 312, 1937010281, 5) in
  0 + ((_w4) & 0);
/// String/whitespace/slice helper for authoring core: s string.
fn ws_s_string(p:int) -> int =
  let _w6 = nacp18_wr_bn(p, 320, 113723913172083, 7) in
  0 + ((_w6) & 0);
/// String/whitespace/slice helper for authoring core: s str.
fn ws_s_str(p:int) -> int =
  let _w3 = nacp18_wr_bn(p, 328, 7500915, 4) in
  0 + ((_w3) & 0);
/// String/whitespace/slice helper for authoring core: s String.
fn ws_s_String(p:int) -> int =
  let _w6 = nacp18_wr_bn(p, 336, 113723913172051, 7) in
  0 + ((_w6) & 0);
/// String/whitespace/slice helper for authoring core: s number.
fn ws_s_number(p:int) -> int =
  let _w6 = nacp18_wr_bn(p, 344, 125779768604014, 7) in
  0 + ((_w6) & 0);
/// String/whitespace/slice helper for authoring core: s integer.
fn ws_s_integer(p:int) -> int =
  let _w7 = nacp18_wr_bn(p, 352, 32199642103180905, 8) in
  0 + ((_w7) & 0);
/// String/whitespace/slice helper for authoring core: s Integer.
fn ws_s_Integer(p:int) -> int =
  let _w7 = nacp18_wr_bn(p, 360, 32199642103180873, 8) in
  0 + ((_w7) & 0);
/// String/whitespace/slice helper for authoring core: s i64.
fn ws_s_i64(p:int) -> int =
  let _w3 = nacp18_wr_bn(p, 368, 3421801, 4) in
  0 + ((_w3) & 0);
/// String/whitespace/slice helper for authoring core: s i32.
fn ws_s_i32(p:int) -> int =
  let _w3 = nacp18_wr_bn(p, 376, 3289961, 4) in
  0 + ((_w3) & 0);
/// String/whitespace/slice helper for authoring core: s u64.
fn ws_s_u64(p:int) -> int =
  let _w3 = nacp18_wr_bn(p, 384, 3421813, 4) in
  0 + ((_w3) & 0);
/// String/whitespace/slice helper for authoring core: s u32.
fn ws_s_u32(p:int) -> int =
  let _w3 = nacp18_wr_bn(p, 392, 3289973, 4) in
  0 + ((_w3) & 0);
/// String/whitespace/slice helper for authoring core: s bigint.
fn ws_s_bigint(p:int) -> int =
  let _w6 = nacp18_wr_bn(p, 400, 128017563609442, 7) in
  0 + ((_w6) & 0);
/// String/whitespace/slice helper for authoring core: s BigInt.
fn ws_s_BigInt(p:int) -> int =
  let _w6 = nacp18_wr_bn(p, 408, 128017026738498, 7) in
  0 + ((_w6) & 0);
/// String/whitespace/slice helper for authoring core: s boolean.
fn ws_s_boolean(p:int) -> int =
  let _w7 = nacp18_wr_bn(p, 416, 31069335677005666, 8) in
  0 + ((_w7) & 0);
/// String/whitespace/slice helper for authoring core: s Boolean.
fn ws_s_Boolean(p:int) -> int =
  let _w7 = nacp18_wr_bn(p, 424, 31069335677005634, 8) in
  0 + ((_w7) & 0);
/// String/whitespace/slice helper for authoring core: s ints list.
fn ws_s_ints_list(p:int) -> int =
  let _w0 = wr64le(p, 432, 8316297344131034729) in
  let _w2 = nacp18_wr_bn(p, 440, 116, 2) in
  0 + ((_w0 + _w2) & 0);
/// String/whitespace/slice helper for authoring core: s array.
fn ws_s_array(p:int) -> int =
  let _w5 = nacp18_wr_bn(p, 448, 521325933153, 6) in
  0 + ((_w5) & 0);
/// String/whitespace/slice helper for authoring core: s list.
fn ws_s_list(p:int) -> int =
  let _w4 = nacp18_wr_bn(p, 456, 1953720684, 5) in
  0 + ((_w4) & 0);
/// String/whitespace/slice helper for authoring core: s text len.
fn ws_s_text_len(p:int) -> int =
  let _w0 = wr64le(p, 464, 7954883474051589492) in
  let _w1 = nac_wr_b(p, 472, 0) in
  0 + ((_w0 + _w1) & 0);
/// String/whitespace/slice helper for authoring core: s ints len.
fn ws_s_ints_len(p:int) -> int =
  let _w0 = wr64le(p, 480, 7954883474034552425) in
  let _w1 = nac_wr_b(p, 488, 0) in
  0 + ((_w0 + _w1) & 0);
/// String/whitespace/slice helper for authoring core: s len.
fn ws_s_len(p:int) -> int =
  let _w3 = nacp18_wr_bn(p, 496, 7234924, 4) in
  0 + ((_w3) & 0);
/// String/whitespace/slice helper for authoring core: s length.
fn ws_s_length(p:int) -> int =
  let _w6 = nacp18_wr_bn(p, 504, 114849160783212, 7) in
  0 + ((_w6) & 0);
/// String/whitespace/slice helper for authoring core: s text slice.
fn ws_s_text_slice(p:int) -> int =
  let _w0 = wr64le(p, 512, 7596573525280318836) in
  let _w4 = nacp18_wr_bn(p, 520, 2647395, 4) in
  0 + ((_w0 + _w4) & 0);
/// String/whitespace/slice helper for authoring core: s comma sp.
fn ws_s_comma_sp(p:int) -> int =
  let _w2 = nacp18_wr_bn(p, 528, 8236, 3) in
  0 + ((_w2) & 0);
/// String/whitespace/slice helper for authoring core: s semi.
fn ws_s_semi(p:int) -> int =
  let _w1 = nacp18_wr_bn(p, 536, 59, 2) in
  0 + ((_w1) & 0);
/// String/whitespace/slice helper for authoring core: s eq.
fn ws_s_eq(p:int) -> int =
  let _w1 = nacp18_wr_bn(p, 544, 61, 2) in
  0 + ((_w1) & 0);
/// String/whitespace/slice helper for authoring core: s eq2.
fn ws_s_eq2(p:int) -> int =
  let _w2 = nacp18_wr_bn(p, 552, 15677, 3) in
  0 + ((_w2) & 0);
/// String/whitespace/slice helper for authoring core: s ne2.
fn ws_s_ne2(p:int) -> int =
  let _w2 = nacp18_wr_bn(p, 560, 15649, 3) in
  0 + ((_w2) & 0);
/// String/whitespace/slice helper for authoring core: s amp2.
fn ws_s_amp2(p:int) -> int =
  let _w2 = nacp18_wr_bn(p, 568, 9766, 3) in
  0 + ((_w2) & 0);
/// String/whitespace/slice helper for authoring core: s pipe2.
fn ws_s_pipe2(p:int) -> int =
  let _w2 = nacp18_wr_bn(p, 576, 31868, 3) in
  0 + ((_w2) & 0);
/// String/whitespace/slice helper for authoring core: s bang.
fn ws_s_bang(p:int) -> int =
  let _w1 = nacp18_wr_bn(p, 584, 33, 2) in
  0 + ((_w1) & 0);
/// String/whitespace/slice helper for authoring core: s qmark.
fn ws_s_qmark(p:int) -> int =
  let _w3 = nacp18_wr_bn(p, 592, 2113312, 4) in
  0 + ((_w3) & 0);
/// String/whitespace/slice helper for authoring core: s colon sp.
fn ws_s_colon_sp(p:int) -> int =
  let _w3 = nacp18_wr_bn(p, 600, 2112032, 4) in
  0 + ((_w3) & 0);
/// String/whitespace/slice helper for authoring core: s lp2.
fn ws_s_lp2(p:int) -> int =
  let _w2 = nacp18_wr_bn(p, 608, 10280, 3) in
  0 + ((_w2) & 0);
/// String/whitespace/slice helper for authoring core: s rp2.
fn ws_s_rp2(p:int) -> int =
  let _w2 = nacp18_wr_bn(p, 616, 10537, 3) in
  0 + ((_w2) & 0);
/// String/whitespace/slice helper for authoring core: s mid q.
fn ws_s_mid_q(p:int) -> int =
  let _w5 = nacp18_wr_bn(p, 624, 172339699753, 6) in
  0 + ((_w5) & 0);
/// String/whitespace/slice helper for authoring core: s mid c.
fn ws_s_mid_c(p:int) -> int =
  let _w5 = nacp18_wr_bn(p, 632, 172339372073, 6) in
  0 + ((_w5) & 0);
/// String/whitespace/slice helper for authoring core: s let sp.
fn ws_s_let_sp(p:int) -> int =
  let _w4 = nacp18_wr_bn(p, 640, 544499052, 5) in
  0 + ((_w4) & 0);
/// String/whitespace/slice helper for authoring core: s eq sp.
fn ws_s_eq_sp(p:int) -> int =
  let _w3 = nacp18_wr_bn(p, 648, 2112800, 4) in
  0 + ((_w3) & 0);
/// String/whitespace/slice helper for authoring core: s in sp.
fn ws_s_in_sp(p:int) -> int =
  let _w4 = nacp18_wr_bn(p, 656, 544106784, 5) in
  0 + ((_w4) & 0);
/// String/whitespace/slice helper for authoring core: s math abs.
fn ws_s_math_abs(p:int) -> int =
  let _w0 = wr64le(p, 664, 8314314714028204365) in
  let _w1 = nac_wr_b(p, 672, 0) in
  0 + ((_w0 + _w1) & 0);
/// String/whitespace/slice helper for authoring core: s abs.
fn ws_s_abs(p:int) -> int =
  let _w3 = nacp18_wr_bn(p, 680, 7561825, 4) in
  0 + ((_w3) & 0);
/// String/whitespace/slice helper for authoring core: s math min.
fn ws_s_math_min(p:int) -> int =
  let _w0 = wr64le(p, 688, 7956010262815072589) in
  let _w1 = nac_wr_b(p, 696, 0) in
  0 + ((_w0 + _w1) & 0);
/// String/whitespace/slice helper for authoring core: s min.
fn ws_s_min(p:int) -> int =
  let _w3 = nacp18_wr_bn(p, 704, 7235949, 4) in
  0 + ((_w3) & 0);
/// String/whitespace/slice helper for authoring core: s math max.
fn ws_s_math_max(p:int) -> int =
  let _w0 = wr64le(p, 712, 8674334403380666701) in
  let _w1 = nac_wr_b(p, 720, 0) in
  0 + ((_w0 + _w1) & 0);
/// String/whitespace/slice helper for authoring core: s max.
fn ws_s_max(p:int) -> int =
  let _w3 = nacp18_wr_bn(p, 728, 7889261, 4) in
  0 + ((_w3) & 0);
/// String/whitespace/slice helper for authoring core: s clamp.
fn ws_s_clamp(p:int) -> int =
  let _w5 = nacp18_wr_bn(p, 736, 482871438435, 6) in
  0 + ((_w5) & 0);
/// String/whitespace/slice helper for authoring core: s dialect syntax.
fn ws_s_dialect_syntax(p:int) -> int =
  let _w0 = wr64le(p, 744, 6878231818162760036) in
  let _w7 = nacp18_wr_bn(p, 752, 132359960557939, 7) in
  0 + ((_w0 + _w7) & 0);
/// String/whitespace/slice helper for authoring core: s syntax error.
fn ws_s_syntax_error(p:int) -> int =
  let _w0 = wr64le(p, 760, 7304689480578791795) in
  let _w5 = nacp18_wr_bn(p, 768, 1919906418, 5) in
  0 + ((_w0 + _w5) & 0);
/// String/whitespace/slice helper for authoring core: s schema.
fn ws_s_schema(p:int) -> int =
  let _w6 = nacp18_wr_bn(p, 776, 107122480669555, 7) in
  0 + ((_w6) & 0);
/// String/whitespace/slice helper for authoring core: s schema v2.
fn ws_s_schema_v2(p:int) -> int =
  let _w0 = wr64le(p, 784, 3415246321998459751) in
  let _w1 = wr64le(p, 792, 7218537336994554222) in
  let _w2 = wr64le(p, 800, 7598825393711702377) in
  let _w8 = nacp18_wr_bn(p, 808, 216731054947, 6) in
  0 + ((_w0 + _w1 + _w2 + _w8) & 0);
/// String/whitespace/slice helper for authoring core: s stage.
fn ws_s_stage(p:int) -> int =
  let _w5 = nacp18_wr_bn(p, 816, 435526136947, 6) in
  0 + ((_w5) & 0);
/// String/whitespace/slice helper for authoring core: s compile.
fn ws_s_compile(p:int) -> int =
  let _w7 = nacp18_wr_bn(p, 824, 28548172761362275, 8) in
  0 + ((_w7) & 0);
/// String/whitespace/slice helper for authoring core: s verify.
fn ws_s_verify(p:int) -> int =
  let _w6 = nacp18_wr_bn(p, 832, 133480762729846, 7) in
  0 + ((_w6) & 0);
/// String/whitespace/slice helper for authoring core: s sem hash.
fn ws_s_sem_hash(p:int) -> int =
  let _w0 = wr64le(p, 840, 7163384699739268467) in
  let _w5 = nacp18_wr_bn(p, 848, 1752392008, 5) in
  0 + ((_w0 + _w5) & 0);
/// String/whitespace/slice helper for authoring core: s kind.
fn ws_s_kind(p:int) -> int =
  let _w4 = nacp18_wr_bn(p, 856, 1684957547, 5) in
  0 + ((_w4) & 0);
/// String/whitespace/slice helper for authoring core: s offset.
fn ws_s_offset(p:int) -> int =
  let _w6 = nacp18_wr_bn(p, 864, 127979076609647, 7) in
  0 + ((_w6) & 0);
/// String/whitespace/slice helper for authoring core: s before.
fn ws_s_before(p:int) -> int =
  let _w6 = nacp18_wr_bn(p, 872, 111542169658722, 7) in
  0 + ((_w6) & 0);
/// String/whitespace/slice helper for authoring core: s after.
fn ws_s_after(p:int) -> int =
  let _w5 = nacp18_wr_bn(p, 880, 491328398945, 6) in
  0 + ((_w5) & 0);
/// String/whitespace/slice helper for authoring core: s description.
fn ws_s_description(p:int) -> int =
  let _w0 = wr64le(p, 888, 8390322045806929252) in
  let _w4 = nacp18_wr_bn(p, 896, 7237481, 4) in
  0 + ((_w0 + _w4) & 0);
/// String/whitespace/slice helper for authoring core: s source.
fn ws_s_source(p:int) -> int =
  let _w6 = nacp18_wr_bn(p, 904, 111477796466547, 7) in
  0 + ((_w6) & 0);
/// String/whitespace/slice helper for authoring core: s severity.
fn ws_s_severity(p:int) -> int =
  let _w0 = wr64le(p, 912, 8751735915937162611) in
  let _w1 = nac_wr_b(p, 920, 0) in
  0 + ((_w0 + _w1) & 0);
/// String/whitespace/slice helper for authoring core: s error.
fn ws_s_error(p:int) -> int =
  let _w5 = nacp18_wr_bn(p, 928, 491496043109, 6) in
  0 + ((_w5) & 0);
/// String/whitespace/slice helper for authoring core: s code.
fn ws_s_code(p:int) -> int =
  let _w4 = nacp18_wr_bn(p, 936, 1701080931, 5) in
  0 + ((_w4) & 0);
/// String/whitespace/slice helper for authoring core: s message.
fn ws_s_message(p:int) -> int =
  let _w7 = nacp18_wr_bn(p, 944, 28542640894207341, 8) in
  0 + ((_w7) & 0);
/// String/whitespace/slice helper for authoring core: s err msg.
fn ws_s_err_msg(p:int) -> int =
  let _w0 = wr64le(p, 952, 8245933071047814741) in
  let _w1 = wr64le(p, 960, 8439871523302696308) in
  let _w2 = wr64le(p, 968, 8026294580785804142) in
  let _w3 = wr64le(p, 976, 2338603462594687854) in
  let _w4 = wr64le(p, 984, 7234316346692625778) in
  let _w5 = wr64le(p, 992, 8030592660760257056) in
  let _w6 = wr64le(p, 1000, 7307970431563689005) in
  let _w11 = nacp18_wr_bn(p, 1008, 1818586738, 5) in
  0 + ((_w0 + _w1 + _w2 + _w3 + _w4 + _w5 + _w6 + _w11) & 0);
/// String/whitespace/slice helper for authoring core: s elapsed us.
fn ws_s_elapsed_us(p:int) -> int =
  let _w0 = wr64le(p, 1016, 6153154537376017509) in
  let _w2 = nacp18_wr_bn(p, 1024, 115, 2) in
  0 + ((_w0 + _w2) & 0);
/// String/whitespace/slice helper for authoring core: s ce1 key.
fn ws_s_ce1_key(p:int) -> int =
  let _w0 = wr64le(p, 1032, 7310016695919538019) in
  let _w1 = wr64le(p, 1040, 3557673747063071096) in
  let _w6 = nacp18_wr_bn(p, 1048, 1701734764, 5) in
  0 + ((_w0 + _w1 + _w6) & 0);
/// String/whitespace/slice helper for authoring core: s json ok pfx.
fn ws_s_json_ok_pfx(p:int) -> int =
  let _w6 = nacp18_wr_bn(p, 1056, 63919505744428, 7) in
  0 + ((_w6) & 0);
/// String/whitespace/slice helper for authoring core: s true.
fn ws_s_true(p:int) -> int =
  let _w4 = nacp18_wr_bn(p, 1064, 1702195828, 5) in
  0 + ((_w4) & 0);
/// String/whitespace/slice helper for authoring core: s false.
fn ws_s_false(p:int) -> int =
  let _w5 = nacp18_wr_bn(p, 1072, 435728179558, 6) in
  0 + ((_w5) & 0);
/// String/whitespace/slice helper for authoring core: s json af pfx.
fn ws_s_json_af_pfx(p:int) -> int =
  let _w0 = wr64le(p, 1080, 7585873168328368684) in
  let _w1 = wr64le(p, 1088, 8102082530363712120) in
  let _w9 = nacp18_wr_bn(p, 1096, 25678142268336492, 8) in
  0 + ((_w0 + _w1 + _w9) & 0);
/// String/whitespace/slice helper for authoring core: s json af mid.
fn ws_s_json_af_mid(p:int) -> int =
  let _w2 = nacp18_wr_bn(p, 1104, 11357, 3) in
  0 + ((_w2) & 0);
/// String/whitespace/slice helper for authoring core: s json diag pfx.
fn ws_s_json_diag_pfx(p:int) -> int =
  let _w0 = wr64le(p, 1112, 8029468853725831724) in
  let _w1 = wr64le(p, 1120, 6573604485085099123) in
  let _w2 = nac_wr_b(p, 1128, 0) in
  0 + ((_w0 + _w1 + _w2) & 0);
/// String/whitespace/slice helper for authoring core: s json ce pfx.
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
  let _w21 = nacp18_wr_bn(p, 1264, 189556223849, 6) in
  0 + ((_w0 + _w1 + _w2 + _w3 + _w4 + _w5 + _w6 + _w7 + _w8 + _w9 + _w10 + _w11 + _w12 + _w13 + _w14 + _w15 + _w21) & 0);
/// String/whitespace/slice helper for authoring core: s json ce sfx.
fn ws_s_json_ce_sfx(p:int) -> int =
  let _w4 = nacp18_wr_bn(p, 1272, 175988093, 5) in
  0 + ((_w4) & 0);
/// String/whitespace/slice helper for authoring core: s ce arrow.
fn ws_s_ce_arrow(p:int) -> int =
  let _w5 = nacp18_wr_bn(p, 1280, 138483146793, 6) in
  0 + ((_w5) & 0);
/// String/whitespace/slice helper for authoring core: s ce violates.
fn ws_s_ce_violates(p:int) -> int =
  let _w0 = wr64le(p, 1288, 7310575213482702368) in
  let _w3 = nacp18_wr_bn(p, 1296, 8307, 3) in
  0 + ((_w0 + _w3) & 0);
/// String/whitespace/slice helper for authoring core: s st pfx.
fn ws_s_st_pfx(p:int) -> int =
  let _w0 = wr64le(p, 1304, 6223777070599783755) in
  let _w1 = wr64le(p, 1312, 4995695180055273266) in
  let _w6 = nacp18_wr_bn(p, 1320, 540693587, 5) in
  0 + ((_w0 + _w1 + _w6) & 0);
/// String/whitespace/slice helper for authoring core: s st pass.
fn ws_s_st_pass(p:int) -> int =
  let _w6 = nacp18_wr_bn(p, 1328, 11352995352608, 7) in
  0 + ((_w6) & 0);
/// String/whitespace/slice helper for authoring core: s st fail.
fn ws_s_st_fail(p:int) -> int =
  let _w6 = nacp18_wr_bn(p, 1336, 11322762806816, 7) in
  0 + ((_w6) & 0);
/// String/whitespace/slice helper for authoring core: s st t1.
fn ws_s_st_t1(p:int) -> int =
  let _w0 = wr64le(p, 1344, 2322295175212199526) in
  let _w1 = wr64le(p, 1352, 2323048345212839284) in
  let _w2 = wr64le(p, 1360, 2338619929466004770) in
  let _w3 = wr64le(p, 1368, 4261020076899460452) in
  let _w4 = wr64le(p, 1376, 7070772799877361440) in
  let _w7 = nacp18_wr_bn(p, 1384, 25697, 3) in
  0 + ((_w0 + _w1 + _w2 + _w3 + _w4 + _w7) & 0);
/// String/whitespace/slice helper for authoring core: s st t2.
fn ws_s_st_t2(p:int) -> int =
  let _w0 = wr64le(p, 1392, 7359009825968126053) in
  let _w1 = wr64le(p, 1400, 7000973659785666670) in
  let _w2 = wr64le(p, 1408, 7070700293551890490) in
  let _w3 = wr64le(p, 1416, 3251644511006826554) in
  let _w4 = wr64le(p, 1424, 2323048667233722430) in
  let _w5 = wr64le(p, 1432, 8314314714028204365) in
  let _w6 = wr64le(p, 1440, 4263046412618457384) in
  let _w7 = nac_wr_b(p, 1448, 0) in
  0 + ((_w0 + _w1 + _w2 + _w3 + _w4 + _w5 + _w6 + _w7) & 0);
/// String/whitespace/slice helper for authoring core: s st t3.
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
  let _w20 = nacp18_wr_bn(p, 1592, 8200251, 4) in
  0 + ((_w0 + _w1 + _w2 + _w3 + _w4 + _w5 + _w6 + _w7 + _w8 + _w9 + _w10 + _w11 + _w12 + _w13 + _w14 + _w15 + _w16 + _w20) & 0);
/// String/whitespace/slice helper for authoring core: s st t4.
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
  let _w18 = nacp18_wr_bn(p, 1704, 537411674979, 6) in
  0 + ((_w0 + _w1 + _w2 + _w3 + _w4 + _w5 + _w6 + _w7 + _w8 + _w9 + _w10 + _w11 + _w12 + _w18) & 0);
/// String/whitespace/slice helper for authoring core: s st t5.
fn ws_s_st_t5(p:int) -> int =
  let _w0 = wr64le(p, 1712, 7957695015192261990) in
  let _w1 = wr64le(p, 1720, 2322300673010789664) in
  let _w2 = wr64le(p, 1728, 2317509263027434862) in
  let _w3 = wr64le(p, 1736, 7305521896674573869) in
  let _w4 = wr64le(p, 1744, 2338605621587943538) in
  let _w5 = wr64le(p, 1752, 6998659208056741985) in
  let _w6 = wr64le(p, 1760, 3539876725181660448) in
  let _w7 = wr64le(p, 1768, 7958552634295722043) in
  let _w13 = nacp18_wr_bn(p, 1776, 537411674400, 6) in
  0 + ((_w0 + _w1 + _w2 + _w3 + _w4 + _w5 + _w6 + _w7 + _w13) & 0);
/// String/whitespace/slice helper for authoring core: s st t6 fn.
fn ws_s_st_t6_fn(p:int) -> int =
  let _w0 = wr64le(p, 1784, 8602282538829113719) in
  let _w1 = nac_wr_b(p, 1792, 0) in
  0 + ((_w0 + _w1) & 0);
/// String/whitespace/slice helper for authoring core: s st t6 args.
fn ws_s_st_t6_args(p:int) -> int =
  let _w0 = wr64le(p, 1800, 6998642428109152610) in
  let _w6 = nacp18_wr_bn(p, 1808, 206984541293, 6) in
  0 + ((_w0 + _w6) & 0);
/// String/whitespace/slice helper for authoring core: s st t6 act.
fn ws_s_st_t6_act(p:int) -> int =
  let _w2 = nacp18_wr_bn(p, 1816, 13613, 3) in
  0 + ((_w2) & 0);
/// String/whitespace/slice helper for authoring core: s st t6 cl.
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
  let _w22 = nacp18_wr_bn(p, 1992, 48, 2) in
  0 + ((_w0 + _w1 + _w2 + _w3 + _w4 + _w5 + _w6 + _w7 + _w8 + _w9 + _w10 + _w11 + _w12 + _w13 + _w14 + _w15 + _w16 + _w17 + _w18 + _w19 + _w20 + _w22) & 0);
/// String/whitespace/slice helper for authoring core: s empty.
fn ws_s_empty(p:int) -> int =
  let _w0 = nac_wr_b(p, 2000, 0) in
  0 + ((_w0) & 0);
/// String/whitespace/slice helper for authoring core: s k strip think pre.
fn ws_s_k_strip_think_pre(p:int) -> int =
  let _w0 = wr64le(p, 2008, 7526690838071637107) in
  let _w1 = wr64le(p, 2016, 7018141420450705001) in
  let _w6 = nacp18_wr_bn(p, 2024, 1701601901, 5) in
  0 + ((_w0 + _w1 + _w6) & 0);
/// String/whitespace/slice helper for authoring core: s k strip think trl.
fn ws_s_k_strip_think_trl(p:int) -> int =
  let _w0 = wr64le(p, 2032, 7526690838071637107) in
  let _w1 = wr64le(p, 2040, 7593476290027155049) in
  let _w6 = nacp18_wr_bn(p, 2048, 1735289196, 5) in
  0 + ((_w0 + _w1 + _w6) & 0);
/// String/whitespace/slice helper for authoring core: s k strip fence.
fn ws_s_k_strip_fence(p:int) -> int =
  let _w0 = wr64le(p, 2056, 7020317354969166963) in
  let _w1 = wr64le(p, 2064, 7362662425069644658) in
  let _w6 = nacp18_wr_bn(p, 2072, 1701015141, 5) in
  0 + ((_w0 + _w1 + _w6) & 0);
/// String/whitespace/slice helper for authoring core: s k strip trailing.
fn ws_s_k_strip_trailing(p:int) -> int =
  let _w0 = wr64le(p, 2080, 8247266778450916467) in
  let _w1 = wr64le(p, 2088, 7650885065885116769) in
  let _w5 = nacp18_wr_bn(p, 2096, 7040629, 4) in
  0 + ((_w0 + _w1 + _w5) & 0);
/// String/whitespace/slice helper for authoring core: s k collapse semi.
fn ws_s_k_collapse_semi(p:int) -> int =
  let _w0 = wr64le(p, 2104, 7310310183885631331) in
  let _w1 = wr64le(p, 2112, 8299423229323076909) in
  let _w2 = wr64le(p, 2120, 7957698292251979109) in
  let _w4 = nacp18_wr_bn(p, 2128, 115, 2) in
  0 + ((_w0 + _w1 + _w2 + _w4) & 0);
/// String/whitespace/slice helper for authoring core: s k slice.
fn ws_s_k_slice(p:int) -> int =
  let _w0 = wr64le(p, 2136, 7596573310531954036) in
  let _w1 = wr64le(p, 2144, 8243126013411550563) in
  let _w5 = nacp18_wr_bn(p, 2152, 6778473, 4) in
  0 + ((_w0 + _w1 + _w5) & 0);
/// String/whitespace/slice helper for authoring core: s k vis.
fn ws_s_k_vis(p:int) -> int =
  let _w0 = wr64le(p, 2160, 7596562542864066934) in
  let _w1 = wr64le(p, 2168, 7594869363789625716) in
  let _w3 = nacp18_wr_bn(p, 2176, 120, 2) in
  0 + ((_w0 + _w1 + _w3) & 0);
/// String/whitespace/slice helper for authoring core: s k kw.
fn ws_s_k_kw(p:int) -> int =
  let _w0 = wr64le(p, 2184, 3270865052449203563) in
  let _w6 = nacp18_wr_bn(p, 2192, 495555538017, 6) in
  0 + ((_w0 + _w6) & 0);
/// String/whitespace/slice helper for authoring core: s k op.
fn ws_s_k_op(p:int) -> int =
  let _w0 = wr64le(p, 2200, 8245937404618567791) in
  let _w7 = nacp18_wr_bn(p, 2208, 126862217732397, 7) in
  0 + ((_w0 + _w7) & 0);
/// String/whitespace/slice helper for authoring core: s k bool.
fn ws_s_k_bool(p:int) -> int =
  let _w0 = wr64le(p, 2216, 3273661067383762786) in
  let _w8 = nacp18_wr_bn(p, 2224, 28273320742446443, 8) in
  0 + ((_w0 + _w8) & 0);
/// String/whitespace/slice helper for authoring core: s k type.
fn ws_s_k_type(p:int) -> int =
  let _w0 = wr64le(p, 2232, 7596553519070476660) in
  let _w3 = nacp18_wr_bn(p, 2240, 29537, 3) in
  0 + ((_w0 + _w3) & 0);
/// String/whitespace/slice helper for authoring core: s k arrow.
fn ws_s_k_arrow(p:int) -> int =
  let _w0 = wr64le(p, 2248, 7002378775432357224) in
  let _w5 = nacp18_wr_bn(p, 2256, 2003792498, 5) in
  0 + ((_w0 + _w5) & 0);
/// String/whitespace/slice helper for authoring core: s k rm ret.
fn ws_s_k_rm_ret(p:int) -> int =
  let _w0 = wr64le(p, 2264, 8227343653625750898) in
  let _w6 = nacp18_wr_bn(p, 2272, 474366702693, 6) in
  0 + ((_w0 + _w6) & 0);
/// String/whitespace/slice helper for authoring core: s k bif.
fn ws_s_k_bif(p:int) -> int =
  let _w0 = wr64le(p, 2280, 7379479377905545826) in
  let _w1 = wr64le(p, 2288, 7958535041169978413) in
  let _w5 = nacp18_wr_bn(p, 2296, 7959137, 4) in
  0 + ((_w0 + _w1 + _w5) & 0);
/// String/whitespace/slice helper for authoring core: s k pblk.
fn ws_s_k_pblk(p:int) -> int =
  let _w0 = wr64le(p, 2304, 8028900182809802096) in
  let _w1 = wr64le(p, 2312, 7308266252029225827) in
  let _w3 = nacp18_wr_bn(p, 2320, 116, 2) in
  0 + ((_w0 + _w1 + _w3) & 0);
/// String/whitespace/slice helper for authoring core: s k if.
fn ws_s_k_if(p:int) -> int =
  let _w0 = wr64le(p, 2328, 7310518051842909801) in
  let _w6 = nacp18_wr_bn(p, 2336, 521610030706, 6) in
  0 + ((_w0 + _w6) & 0);
/// String/whitespace/slice helper for authoring core: s k slet.
fn ws_s_k_slet(p:int) -> int =
  let _w0 = wr64le(p, 2344, 8028914708455974259) in
  let _w1 = wr64le(p, 2352, 8031094013449481582) in
  let _w5 = nacp18_wr_bn(p, 2360, 7235885, 4) in
  0 + ((_w0 + _w1 + _w5) & 0);
/// String/whitespace/slice helper for authoring core: s k pyt.
fn ws_s_k_pyt(p:int) -> int =
  let _w0 = wr64le(p, 2368, 8371468707124509040) in
  let _w7 = nacp18_wr_bn(p, 2376, 133532167860837, 7) in
  0 + ((_w0 + _w7) & 0);
/// String/whitespace/slice helper for authoring core: s k math.
fn ws_s_k_math(p:int) -> int =
  let _w0 = wr64le(p, 2384, 7594310515400401261) in
  let _w1 = wr64le(p, 2392, 8243126013411552623) in
  let _w5 = nacp18_wr_bn(p, 2400, 6778473, 4) in
  0 + ((_w0 + _w1 + _w5) & 0);
/// String/whitespace/slice helper for authoring core: s k tdir.
fn ws_s_k_tdir(p:int) -> int =
  let _w0 = wr64le(p, 2408, 8244230739016579444) in
  let _w1 = wr64le(p, 2416, 8246140826937484133) in
  let _w9 = nacp18_wr_bn(p, 2424, 28559167944486249, 8) in
  0 + ((_w0 + _w1 + _w9) & 0);
/// String/whitespace/slice helper for authoring core: s k msemi.
fn ws_s_k_msemi(p:int) -> int =
  let _w0 = wr64le(p, 2432, 3271705053495519597) in
  let _w1 = wr64le(p, 2440, 8028914708455974259) in
  let _w3 = nacp18_wr_bn(p, 2448, 110, 2) in
  0 + ((_w0 + _w1 + _w3) & 0);
/// String/whitespace/slice helper for authoring core: s desc auto.
fn ws_s_desc_auto(p:int) -> int =
  let _w0 = wr64le(p, 2456, 8820700510885670734) in
  let _w1 = wr64le(p, 2464, 7312192650698843237) in
  let _w2 = wr64le(p, 2472, 2333817236834054002) in
  let _w3 = wr64le(p, 2480, 2329283692581778800) in
  let _w10 = nacp18_wr_bn(p, 2488, 119182900487531, 7) in
  0 + ((_w0 + _w1 + _w2 + _w3 + _w10) & 0);
/// Initialize constant string/table for str g0.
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
/// Initialize constant string/table for str g1.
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
/// Initialize constant string/table for str g2.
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
/// Initialize constant string/table for str g3.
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
/// Initialize constant string/table for str g4.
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
/// Initialize constant string/table for str g5.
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
/// Initialize constant string/table for str g6.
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
/// Initialize constant string/table for str g7.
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
/// Initialize constant string/table for str g8.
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
/// Initialize constant string/table for str g9.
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
/// Native authoring P18 helper: init strings.
fn nacp18_init_strings(p:int) -> int =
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

/// Native authoring P18 helper: sha k init.
fn nacp18_sha_k_init(kp:int) -> int =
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

/// Native authoring core helper: kind off.
fn nac_kind_off(kid:int) -> int = (kid == 1) ? 2008 : ((kid == 2) ? 2032 : ((kid == 3) ? 2056 : ((kid == 4) ? 2080 : ((kid == 5) ? 2104 : ((kid == 6) ? 2136 : ((kid == 7) ? 2160 : ((kid == 8) ? 2184 : ((kid == 9) ? 2200 : ((kid == 10) ? 2216 : ((kid == 11) ? 2232 : ((kid == 12) ? 2248 : ((kid == 13) ? 2264 : ((kid == 14) ? 2280 : ((kid == 15) ? 2304 : ((kid == 16) ? 2328 : ((kid == 17) ? 2344 : ((kid == 18) ? 2368 : ((kid == 19) ? 2384 : ((kid == 20) ? 2408 : ((kid == 21) ? 2432 : (0)))))))))))))))))))));
/// Native authoring core helper: kind len.
fn nac_kind_len(kid:int) -> int = (kid == 1) ? 20 : ((kid == 2) ? 20 : ((kid == 3) ? 20 : ((kid == 4) ? 19 : ((kid == 5) ? 25 : ((kid == 6) ? 19 : ((kid == 7) ? 17 : ((kid == 8) ? 13 : ((kid == 9) ? 14 : ((kid == 10) ? 15 : ((kid == 11) ? 10 : ((kid == 12) ? 12 : ((kid == 13) ? 13 : ((kid == 14) ? 19 : ((kid == 15) ? 17 : ((kid == 16) ? 13 : ((kid == 17) ? 19 : ((kid == 18) ? 14 : ((kid == 19) ? 19 : ((kid == 20) ? 23 : ((kid == 21) ? 17 : (0)))))))))))))))))))));


/// Native authoring core helper: is alpha.
fn nac_is_alpha(c:int) -> int = ((c >= 97 && c <= 122) || (c >= 65 && c <= 90) || c == 95) ? 1 : 0;
/// Native authoring core helper: is digit.
fn nac_is_digit(c:int) -> int = (c >= 48 && c <= 57) ? 1 : 0;
/// Native authoring P18 helper: is alnum.
fn nacp18_is_alnum(c:int) -> int = (nac_is_alpha(c) != 0 || nac_is_digit(c) != 0) ? 1 : 0;
/// Native authoring core helper: is ws.
fn nac_is_ws(c:int) -> int = (c == 32 || c == 9 || c == 10 || c == 13) ? 1 : 0;
/// Native authoring core helper: to lower.
fn nac_to_lower(c:int) -> int = (c >= 65 && c <= 90) ? (c + 32) : c;


/// Native authoring P18 helper: mem zero step.
fn nacp18_mem_zero_step(st:int, _k:int) -> int =
  let i = rd64le(st, 16) in
  let n = rd64le(st, 0) in
  (i >= n) ? st : (let _w = nac_wr_b(rd64le(st, 8), i, 0) in wr64le(st, 16, i + 1) + (_w & 0));
/// Native authoring P18 helper: mem zero.
fn nacp18_mem_zero(dst:int, n:int, scr:int) -> int =
  (n <= 0) ? 0 : (iterate(nacp18_mem_zero_step, n, wr64le(wr64le(wr64le(scr, 0, n), 8, dst), 16, 0)) & 0);

/// Native authoring P18 helper: mem eq step.
fn nacp18_mem_eq_step(st:int, _k:int) -> int =
  (rd64le(st, 0) != 0) ? st :
  (let i = rd64le(st, 24) in
   let n = rd64le(st, 32) in
   (i >= n) ? wr64le(st, 0, 1) :
   ((nac_ub(rd64le(st, 8), i) != nac_ub(rd64le(st, 16), i)) ? wr64le(st, 0, 2) : wr64le(st, 24, i + 1)));
/// Native authoring P18 helper: mem eq.
fn nacp18_mem_eq(a:int, b:int, n:int, scr:int) -> int =
  (n <= 0) ? 1 :
  ((rd64le(iterate(nacp18_mem_eq_step, n + 1, wr64le(wr64le(wr64le(wr64le(wr64le(scr, 0, 0), 8, a), 16, b), 24, 0), 32, n)), 0) == 1) ? 1 : 0);

/// Native authoring P18 helper: len step.
fn nacp18_len_step(st:int, _i:int) -> int =
  (rd64le(st, 0) != 0) ? st :
  (let p = rd64le(st, 8) in let n = rd64le(st, 16) in
   (nac_ub(p, n) == 0) ? wr64le(st, 0, 1) : wr64le(st, 16, n + 1));

/// Native authoring core helper: slice eq.
fn nac_slice_eq(s:int, slen:int, c:int, clen:int, scr:int) -> int =
  (slen != clen) ? 0 : nacp18_mem_eq(s, c, slen, scr);
/// Native authoring core helper: starts with.
fn starts_with(s:int, rem:int, c:int, clen:int, scr:int) -> int =
  (rem < clen) ? 0 : nacp18_mem_eq(s, c, clen, scr);

/// Native authoring core helper: cstr eq lit.
fn nac_cstr_eq_lit(a:int, lit:int, llen:int, scr:int) -> int =
  let al = bslice_cstr_len(a, scr) in nac_slice_eq(a, al, lit, llen, scr);

/// Native authoring core helper: parse u32 step.
fn nac_parse_u32_step(st:int, _k:int) -> int =
  (rd64le(st, 0) != 0) ? st :
  (let p = rd64le(st, 8) in let i = rd64le(st, 16) in
   let c = nac_ub(p, i) in
   (c == 0) ? wr64le(st, 0, 1) :
   ((nac_is_digit(c) == 0) ? wr64le(st, 0, 2) :
    (let nv = rd64le(st, 24) * 10 + (c - 48) in
     (nv > 100000) ? wr64le(st, 0, 2) : wr64le(wr64le(st, 16, i + 1), 24, nv))));
/// Native authoring P18 helper: parse u32.
fn nacp18_parse_u32(p:int, out_p:int, scr:int) -> int =
  (nac_ub(p, 0) == 0) ? 0 :
  (let rf = iterate(nac_parse_u32_step, 16, wr64le(wr64le(wr64le(wr64le(scr, 0, 0), 8, p), 16, 0), 24, 0)) in
   (rd64le(rf, 0) != 1) ? 0 : (let _w = wr64le(out_p, 0, rd64le(rf, 24)) in 1 + (_w & 0)));

// Output arena helpers
/// Native authoring P18 helper: out reset.
fn nacp18_out_reset(g:int) -> int = wr64le(g, 72, 0);
/// Native authoring core helper: out putc.
fn nac_out_putc(g:int, c:int) -> int =
  let pos = nac_g_opos(g) in let cap = g_ocap(g) in
  (pos >= cap) ? (0 - 1) : (let _w = nac_wr_b(nacp18_g_out(g), pos, c) in wr64le(g, 72, pos + 1) + (_w & 0));
/// Native authoring core helper: out put.
fn nac_out_put(g:int, s:int, n:int) -> int =
  (n <= 0) ? 0 :
  (let pos = nac_g_opos(g) in let cap = g_ocap(g) in
   (pos + n > cap) ? (0 - 1) :
   (let _c = (bslice_copy_n(nacp18_g_out(g) + pos, 0, s, 0, n) + (nac_g_scr(g) & 0)) in
    wr64le(g, 72, pos + n) + (_c & 0)));
/// Native authoring P18 helper: fmt digits step.
fn nacp18_fmt_digits_step(st:int, _k:int) -> int =
  let v = rd64le(st, 0) in let r = rd64le(st, 8) in
  (v <= 0) ? st : (let _w = nac_wr_b(rd64le(st, 16), r, 48 + (v % 10)) in wr64le(wr64le(st, 0, v / 10), 8, r + 1) + (_w & 0));
/// Native authoring core helper: out rev step.
fn nac_out_rev_step(st:int, _k:int) -> int =
  let i = rd64le(st, 24) in let r = rd64le(st, 0) in
  (i >= r) ? st : (let _w = nac_wr_b(rd64le(st, 16), i, nac_ub(rd64le(st, 8), r - 1 - i)) in wr64le(st, 24, i + 1) + (_w & 0));
/// Native authoring core helper: out put i64.
fn nac_out_put_i64(g:int, v:int) -> int =
  let scr = nac_g_scr(g) in
  (v == 0) ? nac_out_putc(g, 48) :
  (let neg = (v < 0) ? 1 : 0 in
   let _m = (neg != 0) ? nac_out_putc(g, 45) : 0 in
   let av = (neg != 0) ? (0 - v) : v in
   let rev = scr + 128 in
   let dst = scr + 160 in
   let df = iterate(nacp18_fmt_digits_step, 24, wr64le(wr64le(wr64le(scr, 0, av + (_m & 0)), 8, 0), 16, rev)) in
   let r = rd64le(df, 8) in
   let _cf = iterate(nac_out_rev_step, r, wr64le(wr64le(wr64le(wr64le(scr, 0, r), 8, rev), 16, dst), 24, 0)) in
   nac_out_put(g, dst + (_cf & 0), r));

// Temp arena helpers (g_tmp)
/// Token/text analysis helper: reset.
fn ta_reset(g:int) -> int = wr64le(g, 120, 0);
/// Token/text analysis helper: putc.
fn ta_putc(g:int, c:int) -> int =
  let p = g_tpos(g) in
  (p >= 65536) ? (0 - 1) : (let _w = nac_wr_b(g_tmp(g), p, c) in wr64le(g, 120, p + 1) + (_w & 0));
/// Token/text analysis helper: put.
fn ta_put(g:int, s:int, n:int) -> int =
  (n <= 0) ? 0 :
  (let p = g_tpos(g) in
   (p + n > 65536) ? (0 - 1) :
   (let _c = (bslice_copy_n(g_tmp(g) + p, 0, s, 0, n) + (nac_g_scr(g) & 0)) in
    wr64le(g, 120, p + n) + (_c & 0)));

// I/O write_all
effect(write, mmap)
/// Native authoring P18 helper: write all step.
fn nacp18_write_all_step(st:int, _i:int) -> int =
  (rd64le(st, 0) != 0) ? st :
  (let off = rd64le(st, 24) in let tot = rd64le(st, 32) in
   (off >= tot) ? wr64le(st, 0, 1) :
   (let w = nac_fx_write(rd64le(st, 8), rd64le(st, 16) + off, tot - off) in
    (w <= 0) ? wr64le(st, 0, 2) : wr64le(st, 24, off + w)));
effect(write, mmap)
/// Native authoring P18 helper: w all.
fn nacp18_w_all(fd:int, buf:int, n:int, scr:int) -> int =
  (n <= 0) ? 0 :
  (rd64le(iterate(nacp18_write_all_step, 1024, wr64le(wr64le(wr64le(wr64le(wr64le(scr, 0, 0), 8, fd), 16, buf), 24, 0), 32, n)), 0) == 1) ? 0 : (0 - 1);

// JSON emission helpers
/// Native authoring core helper: json esc step.
fn nac_json_esc_step(st:int, _k:int) -> int =
  let i = rd64le(st, 24) in let n = rd64le(st, 16) in
  (i >= n) ? st :
  (let g = rd64le(st, 0) in let s = rd64le(st, 8) in
   let c = nac_ub(s, i) in
   let _e = (c == 34) ? (let _a = nac_out_putc(g, 92) in nac_out_putc(g, 34 + (_a & 0))) :
            (c == 92) ? (let _a = nac_out_putc(g, 92) in nac_out_putc(g, 92 + (_a & 0))) :
            (c == 10) ? (let _a = nac_out_putc(g, 92) in nac_out_putc(g, 110 + (_a & 0))) :
            (c == 13) ? (let _a = nac_out_putc(g, 92) in nac_out_putc(g, 114 + (_a & 0))) :
            (c == 9)  ? (let _a = nac_out_putc(g, 92) in nac_out_putc(g, 116 + (_a & 0))) :
            (c < 32)  ? nac_out_putc(g, 32) :
            nac_out_putc(g, c) in
   wr64le(st, 24, i + 1) + (_e & 0));
/// Native authoring core helper: json emit str.
fn nac_json_emit_str(g:int, s:int, n:int) -> int =
  let _q1 = nac_out_putc(g, 34) in
  let wst = nac_g_scr(g) + 512 in
  let _es = (n > 0) ? iterate(nac_json_esc_step, n, wr64le(wr64le(wr64le(wr64le(wst, 0, g), 8, s), 16, n + (_q1 & 0)), 24, 0)) : 0 in
  nac_out_putc(g + (_q1 & 0), 34 + (_es & 0));
/// JSON encoding helper: emit kv str.
fn json_emit_kv_str(g:int, k:int, kl:int, v:int, vl:int) -> int =
  let _a = nac_json_emit_str(g, k, kl) in
  let _b = nac_out_putc(g, 58 + (_a & 0)) in
  nac_json_emit_str(g, v + (_b & 0), vl);
/// JSON encoding helper: emit kv i64.
fn json_emit_kv_i64(g:int, k:int, kl:int, val:int) -> int =
  let _a = nac_json_emit_str(g, k, kl) in
  let _b = nac_out_putc(g, 58 + (_a & 0)) in
  nac_out_put_i64(g, val + (_b & 0));

// Simple SHA-256 (FIPS 180-4)
/// Native authoring P18 helper: rotr32.
fn nacp18_rotr32(x:int, n:int) -> int =
  let ux = x & 4294967295 in
  ((ux >> n) | (ux << (32 - n))) & 4294967295;
/// Native authoring core helper: sha w step.
fn nac_sha_w_step(st:int, _k:int) -> int =
  let i = rd64le(st, 8) in
  let wp = rd64le(st, 0) in
  (i >= 64) ? st :
  (let w15 = rd32le(wp, (i - 15) * 4) & 4294967295 in
   let w2 = rd32le(wp, (i - 2) * 4) & 4294967295 in
   let s0 = nacp18_rotr32(w15, 7) ^ nacp18_rotr32(w15, 18) ^ (w15 >> 3) in
   let s1 = nacp18_rotr32(w2, 17) ^ nacp18_rotr32(w2, 19) ^ (w2 >> 10) in
   let nv = (rd32le(wp, (i - 16) * 4) + s0 + rd32le(wp, (i - 7) * 4) + s1) & 4294967295 in
   let _w = wr32le(wp, i * 4, nv) in
   wr64le(st, 8, i + 1) + (_w & 0));
/// Native authoring P18 helper: sha load w step.
fn nacp18_sha_load_w_step(st:int, _k:int) -> int =
  let i = rd64le(st, 16) in
  (i >= 16) ? st :
  (let v = nac_rd32be(rd64le(st, 0), i * 4) in
   let _w = wr32le(rd64le(st, 8), i * 4, v) in
   wr64le(st, 16, i + 1) + (_w & 0));
/// Native authoring P18 helper: sha rnd step.
fn nacp18_sha_rnd_step(st:int, _k:int) -> int =
  let i = rd64le(st, 16) in
  (i >= 64) ? st :
  (let vp = rd64le(st, 0) in let kp = rd64le(st, 8) in let wp = rd64le(st, 24) in
   let a = rd32le(vp, 0) & 4294967295 in let b = rd32le(vp, 4) & 4294967295 in
   let c = rd32le(vp, 8) & 4294967295 in let d = rd32le(vp, 12) & 4294967295 in
   let e = rd32le(vp, 16) & 4294967295 in let f = rd32le(vp, 20) & 4294967295 in
   let g = rd32le(vp, 24) & 4294967295 in let h = rd32le(vp, 28) & 4294967295 in
   let S1 = nacp18_rotr32(e, 6) ^ nacp18_rotr32(e, 11) ^ nacp18_rotr32(e, 25) in
   let ch = ((e & f) ^ (((e ^ 4294967295) & g))) & 4294967295 in
   let t1 = (h + S1 + ch + (rd32le(kp, i * 4) & 4294967295) + (rd32le(wp, i * 4) & 4294967295)) & 4294967295 in
   let S0 = nacp18_rotr32(a, 2) ^ nacp18_rotr32(a, 13) ^ nacp18_rotr32(a, 22) in
   let maj = ((a & b) ^ (a & c) ^ (b & c)) & 4294967295 in
   let t2 = (S0 + maj) & 4294967295 in
   let _w0 = wr32le(vp, 28, g) in let _w1 = wr32le(vp, 24, f) in let _w2 = wr32le(vp, 20, e) in
   let _w3 = wr32le(vp, 16, (d + t1) & 4294967295) in let _w4 = wr32le(vp, 12, c) in
   let _w5 = wr32le(vp, 8, b) in let _w6 = wr32le(vp, 4, a) in
   let _w7 = wr32le(vp, 0, (t1 + t2) & 4294967295) in
   wr64le(st, 16, i + 1) + ((_w0 + _w1 + _w2 + _w3 + _w4 + _w5 + _w6 + _w7) & 0));
/// Native authoring P18 helper: sha compress.
fn nacp18_sha_compress(hp:int, blk:int, kp:int, wp:int, vp:int, scr:int) -> int =
  let _lw = iterate(nacp18_sha_load_w_step, 16, wr64le(wr64le(wr64le(scr, 0, blk), 8, wp), 16, 0)) in
  let _ws = iterate(nac_sha_w_step, 48, wr64le(wr64le(scr + (_lw & 0), 0, wp), 8, 16)) in
  let _cp = (bslice_copy_n(vp, 0, hp, 0, 32) + (scr + (_ws & 0) & 0)) in
  let _rn = iterate(nacp18_sha_rnd_step, 64, wr64le(wr64le(wr64le(wr64le(scr + (_cp & 0), 0, vp), 8, kp), 16, 0), 24, wp)) in
  let _a0 = wr32le(hp, 0, (rd32le(hp, 0) + rd32le(vp, 0)) & 4294967295) in
  let _a1 = wr32le(hp, 4, (rd32le(hp, 4) + rd32le(vp, 4)) & 4294967295) in
  let _a2 = wr32le(hp, 8, (rd32le(hp, 8) + rd32le(vp, 8)) & 4294967295) in
  let _a3 = wr32le(hp, 12, (rd32le(hp, 12) + rd32le(vp, 12)) & 4294967295) in
  let _a4 = wr32le(hp, 16, (rd32le(hp, 16) + rd32le(vp, 16)) & 4294967295) in
  let _a5 = wr32le(hp, 20, (rd32le(hp, 20) + rd32le(vp, 20)) & 4294967295) in
  let _a6 = wr32le(hp, 24, (rd32le(hp, 24) + rd32le(vp, 24)) & 4294967295) in
  let _a7 = wr32le(hp, 28, (rd32le(hp, 28) + rd32le(vp, 28)) & 4294967295) in
  0 + ((_rn + _a0 + _a1 + _a2 + _a3 + _a4 + _a5 + _a6 + _a7) & 0);
/// Native authoring P18 helper: sha blk step.
fn nacp18_sha_blk_step(st:int, _k:int) -> int =
  let bi = rd64le(st, 48) in let nb = rd64le(st, 56) in
  (bi >= nb) ? st :
  (let _c = nacp18_sha_compress(rd64le(st, 8), rd64le(st, 0) + bi * 64, rd64le(st, 16), rd64le(st, 24), rd64le(st, 32), rd64le(st, 40)) in
   wr64le(st, 48, bi + 1) + (_c & 0));
/// Native authoring P18 helper: hex dig.
fn nacp18_hex_dig(v:int) -> int = (v < 10) ? (48 + v) : (87 + v);
/// Native authoring P18 helper: sha hex step.
fn nacp18_sha_hex_step(st:int, _k:int) -> int =
  let i = rd64le(st, 16) in
  (i >= 8) ? st :
  (let w = rd32le(rd64le(st, 0), i * 4) in let hp = rd64le(st, 8) in let o = i * 8 in
   let _0 = nac_wr_b(hp, o, nacp18_hex_dig((w >> 28) & 15)) in let _1 = nac_wr_b(hp, o + 1, nacp18_hex_dig((w >> 24) & 15)) in
   let _2 = nac_wr_b(hp, o + 2, nacp18_hex_dig((w >> 20) & 15)) in let _3 = nac_wr_b(hp, o + 3, nacp18_hex_dig((w >> 16) & 15)) in
   let _4 = nac_wr_b(hp, o + 4, nacp18_hex_dig((w >> 12) & 15)) in let _5 = nac_wr_b(hp, o + 5, nacp18_hex_dig((w >> 8) & 15)) in
   let _6 = nac_wr_b(hp, o + 6, nacp18_hex_dig((w >> 4) & 15)) in let _7 = nac_wr_b(hp, o + 7, nacp18_hex_dig(w & 15)) in
   wr64le(st, 16, i + 1) + ((_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7) & 0));
/// Native authoring core helper: sha256 hex.
fn nac_sha256_hex(data:int, len:int, hex_out:int, sha:int, scr:int) -> int =
  let hp = sha in
  let kp = sha + 32 in
  let wp = sha + 288 in
  let vp = sha + 544 in
  let blk = sha + 576 in
  let _ki = nacp18_sha_k_init(kp) in
  let _h0 = wr32le(hp, 0, 1779033703) in let _h1 = wr32le(hp, 4, 3144134277) in
  let _h2 = wr32le(hp, 8, 1013904242) in let _h3 = wr32le(hp, 12, 2773480762) in
  let _h4 = wr32le(hp, 16, 1359893119) in let _h5 = wr32le(hp, 20, 2600822924) in
  let _h6 = wr32le(hp, 24, 528734635) in let _h7 = wr32le(hp, 28, 1541459225) in
  let full_blks = len / 64 in
  let rem = len % 64 in
  let bst = scr + 1024 in
  let _bs0 = wr64le(bst, 0, data) in let _bs1 = wr64le(bst, 8, hp) in
  let _bs2 = wr64le(bst, 16, kp) in let _bs3 = wr64le(bst, 24, wp) in
  let _bs4 = wr64le(bst, 32, vp) in let _bs5 = wr64le(bst, 40, scr) in
  let _bs6 = wr64le(bst, 48, 0) in let _bs7 = wr64le(bst, 56, full_blks) in
  let _init_dep = (_ki + _h0 + _h1 + _h2 + _h3 + _h4 + _h5 + _h6 + _h7) & 0 in
  let _bf = (full_blks > 0) ? iterate(nacp18_sha_blk_step, full_blks, bst + ((_init_dep + _bs0 + _bs1 + _bs2 + _bs3 + _bs4 + _bs5 + _bs6 + _bs7) & 0)) : 0 in
  let _mz = nacp18_mem_zero(blk, 64, scr + ((_bf + _init_dep) & 0)) in
  let _cr = (rem > 0) ? (bslice_copy_n(blk, 0, data + full_blks * 64, 0, rem) + (scr + (_mz & 0) & 0)) : 0 in
  let _pb = nac_wr_b(blk + ((_mz + _cr) & 0), rem, 128) in
  let bits = len * 8 in
  let _ex = (rem >= 56) ?
    (let _c1 = nacp18_sha_compress(hp, blk + ((_mz + _cr + _pb) & 0), kp, wp, vp, scr) in
     nacp18_mem_zero(blk, 64, scr + (_c1 & 0))) : 0 in
  let _l0 = nac_wr32be(blk + ((_mz + _cr + _pb + _ex) & 0), 56, (bits >> 32) & 4294967295) in
  let _l1 = nac_wr32be(blk + (_l0 & 0), 60, bits & 4294967295) in
  let _cl = nacp18_sha_compress(hp + _init_dep, blk + ((_l0 + _l1) & 0), kp, wp, vp, scr) in
  let _hx = iterate(nacp18_sha_hex_step, 8, wr64le(wr64le(wr64le(scr + (_cl & 0), 0, hp), 8, hex_out), 16, 0)) in
  0 + (_hx & 0);


/// Character-class/bitmask helper: skip cmt step.
fn mask_skip_cmt_step(st:int, _k:int) -> int =
  let i = rd64le(st, 0) in let len = rd64le(st, 8) in
  (i >= len || nac_ub(rd64le(st, 16), i) == 10) ? st :
  (let _w = nac_wr_b(rd64le(st, 24), i, 32) in wr64le(st, 0, i + 1) + (_w & 0));
/// Character-class/bitmask helper: skip str step.
fn mask_skip_str_step(st:int, _k:int) -> int =
  (rd64le(st, 32) != 0) ? st :
  (let i = rd64le(st, 0) in let len = rd64le(st, 8) in
   (i >= len) ? wr64le(st, 32, 1) :
   (let src = rd64le(st, 16) in let out = rd64le(st, 24) in let q = rd64le(st, 40) in
    let c = nac_ub(src, i) in
    (c == 92 && i + 1 < len) ?
      (let _w1 = nac_wr_b(out, i, 32) in
       let _w2 = nac_wr_b(out, i + 1, (nac_ub(src, i + 1) == 10) ? 10 : 32) in
       wr64le(st, 0, i + 2) + ((_w1 + _w2) & 0)) :
    (c == q) ?
      (let _w1 = nac_wr_b(out, i, 32) in wr64le(wr64le(st, 0, i + 1), 32, 1) + (_w1 & 0)) :
      (let _w1 = nac_wr_b(out, i, (c == 10) ? 10 : 32) in wr64le(st, 0, i + 1) + (_w1 & 0))));
/// Character-class/bitmask helper: step.
fn mask_step(st:int, _k:int) -> int =
  let i = rd64le(st, 0) in let len = rd64le(st, 8) in
  (i >= len) ? st :
  (let src = rd64le(st, 16) in let out = rd64le(st, 24) in
   let ch = nac_ub(src, i) in
   (ch == 47 && i + 1 < len && nac_ub(src, i + 1) == 47) ?
     iterate(mask_skip_cmt_step, len - i, st) :
   (ch == 34 || ch == 39) ?
     (let _wq = nac_wr_b(out, i, 32) in
      let _s0 = wr64le(wr64le(wr64le(st, 0, i + 1), 32, 0), 40, ch) in
      iterate(mask_skip_str_step, len - i, _s0 + (_wq & 0))) :
     (let _w = nac_wr_b(out, i, ch) in wr64le(st, 0, i + 1) + (_w & 0)));
/// Character-class/bitmask helper: strings and comments.
fn mask_strings_and_comments(src:int, len:int, out:int, scr:int) -> int =
  let _mf = (len > 0) ? iterate(mask_step, len, wr64le(wr64le(wr64le(wr64le(scr, 0, 0), 8, len), 16, src), 24, out)) : 0 in
  nac_wr_b(out, len, 0) + (_mf & 0);

/// Native authoring P18 helper: trim l step.
fn nacp18_trim_l_step(st:int, _k:int) -> int =
  let a = rd64le(st, 0) in let b = rd64le(st, 8) in
  (a >= b || nac_is_ws(nac_ub(rd64le(st, 16), a)) == 0) ? st : wr64le(st, 0, a + 1);
/// Native authoring P18 helper: trim r step.
fn nacp18_trim_r_step(st:int, _k:int) -> int =
  let a = rd64le(st, 0) in let b = rd64le(st, 8) in
  (b <= a || nac_is_ws(nac_ub(rd64le(st, 16), b - 1)) == 0) ? st : wr64le(st, 8, b - 1);
/// Native authoring core helper: trim span.
fn trim_span(s:int, sp_p:int, ep_p:int, scr:int) -> int =
  let a = rd64le(sp_p, 0) in let b = rd64le(ep_p, 0) in
  let n = (b > a) ? (b - a) : 0 in
  (n <= 0) ? 0 :
  (let l1 = iterate(nacp18_trim_l_step, n, wr64le(wr64le(wr64le(scr, 0, a), 8, b), 16, s)) in
   let l2 = iterate(nacp18_trim_r_step, n, l1) in
   let _sa = wr64le(sp_p, 0, rd64le(l2, 0)) in
   let _sb = wr64le(ep_p, 0, rd64le(l2, 8)) in
   0 + ((_sa + _sb) & 0));

/// Native authoring core helper: fm step.
fn fm_step(st:int, _k:int) -> int =
  (rd64le(st, 32) != 0) ? st :
  (let i = rd64le(st, 0) in let len = rd64le(st, 8) in
   (i >= len) ? wr64le(st, 32, 2) :
   (let c = nac_ub(rd64le(st, 16), i) in let d = rd64le(st, 24) in
    let oc = rd64le(st, 40) in let cc = rd64le(st, 48) in
    (c == oc) ? wr64le(wr64le(st, 24, d + 1), 0, i + 1) :
    (c == cc) ? ((d == 1) ? wr64le(st, 32, 1) : wr64le(wr64le(st, 24, d - 1), 0, i + 1)) :
    wr64le(st, 0, i + 1)));
/// Search helper: matching.
fn find_matching(m:int, len:int, open_idx:int, oc:int, cc:int, scr:int) -> int =
  (open_idx >= len) ? (0 - 1) :
  (let rf = iterate(fm_step, len - open_idx, wr64le(wr64le(wr64le(wr64le(wr64le(wr64le(wr64le(scr, 0, open_idx), 8, len), 16, m), 24, 0), 32, 0), 40, oc), 48, cc)) in
   (rd64le(rf, 32) == 1) ? rd64le(rf, 0) : (0 - 1));

/// Native authoring P18 helper: skip ws step.
fn nacp18_skip_ws_step(st:int, _k:int) -> int =
  let i = rd64le(st, 0) in let len = rd64le(st, 8) in
  (i >= len || nac_is_ws(nac_ub(rd64le(st, 16), i)) == 0) ? st : wr64le(st, 0, i + 1);
/// Native authoring P18 helper: skip ws.
fn nacp18_skip_ws(s:int, len:int, pos:int, scr:int) -> int =
  (pos >= len) ? pos : rd64le(iterate(nacp18_skip_ws_step, len - pos, wr64le(wr64le(wr64le(scr, 0, pos), 8, len), 16, s)), 0);

/// Source cursor skip helper: alnum step.
fn skip_alnum_step(st:int, _k:int) -> int =
  let i = rd64le(st, 0) in let len = rd64le(st, 8) in
  (i >= len || nacp18_is_alnum(nac_ub(rd64le(st, 16), i)) == 0) ? st : wr64le(st, 0, i + 1);
/// Source cursor skip helper: alnum.
fn skip_alnum(s:int, len:int, pos:int, scr:int) -> int =
  (pos >= len) ? pos : rd64le(iterate(skip_alnum_step, len - pos, wr64le(wr64le(wr64le(scr, 0, pos), 8, len), 16, s)), 0);

/// Source cursor skip helper: to ch step.
fn skip_to_ch_step(st:int, _k:int) -> int =
  let i = rd64le(st, 0) in let len = rd64le(st, 8) in
  (i >= len || nac_ub(rd64le(st, 16), i) == rd64le(st, 24)) ? st : wr64le(st, 0, i + 1);
/// Source cursor skip helper: to ch.
fn skip_to_ch(s:int, len:int, pos:int, ch:int, scr:int) -> int =
  (pos >= len) ? len : rd64le(iterate(skip_to_ch_step, len - pos, wr64le(wr64le(wr64le(wr64le(scr, 0, pos), 8, len), 16, s), 24, ch)), 0);

/// Search helper: semi0 step.
fn find_semi0_step(st:int, _k:int) -> int =
  (rd64le(st, 32) != 0) ? st :
  (let i = rd64le(st, 0) in let len = rd64le(st, 8) in
   (i >= len) ? wr64le(st, 32, 2) :
   (let c = nac_ub(rd64le(st, 16), i) in let d = rd64le(st, 24) in
    (c == 40 || c == 91 || c == 123) ? wr64le(wr64le(st, 24, d + 1), 0, i + 1) :
    ((c == 41 || c == 93 || c == 125) && d > 0) ? wr64le(wr64le(st, 24, d - 1), 0, i + 1) :
    (c == 59 && d == 0) ? wr64le(st, 32, 1) :
    wr64le(st, 0, i + 1)));
/// Search helper: semi0.
fn find_semi0(m:int, start:int, end_p:int, scr:int) -> int =
  (start >= end_p) ? (0 - 1) :
  (let rf = iterate(find_semi0_step, end_p - start, wr64le(wr64le(wr64le(wr64le(wr64le(scr, 0, start), 8, end_p), 16, m), 24, 0), 32, 0)) in
   (rd64le(rf, 32) == 1) ? rd64le(rf, 0) : (0 - 1));


/// Predicate helper: bad kw.
fn is_bad_kw(w:int, wl:int, sp:int, scr:int) -> int =
  (nac_slice_eq(w, wl, sp + 216, 3, scr) != 0 ||
   nac_slice_eq(w, wl, sp + 224, 5, scr) != 0 ||
   nac_slice_eq(w, wl, sp + 232, 6, scr) != 0 ||
   nac_slice_eq(w, wl, sp + 240, 3, scr) != 0 ||
   nac_slice_eq(w, wl, sp + 248, 5, scr) != 0 ||
   nac_slice_eq(w, wl, sp + 256, 3, scr) != 0) ? 1 : 0;

/// Native authoring core helper: bad kw step.
fn bad_kw_step(st:int, _k:int) -> int =
  (rd64le(st, 24) != 0) ? st :
  (let i = rd64le(st, 0) in let len = rd64le(st, 8) in
   (i >= len) ? st :
   (let m = rd64le(st, 16) in
    (nac_is_alpha(nac_ub(m, i)) == 0) ? wr64le(st, 0, i + 1) :
    (let scr = rd64le(st, 40) in
     let j = skip_alnum(m, len, i, scr + 64) in
     (is_bad_kw(m + i, j - i, rd64le(st, 32), scr + 64) != 0) ?
       wr64le(st, 24, 1) : wr64le(st, 0, j))));
/// Native authoring core helper: contains bad stmt kw.
fn contains_bad_stmt_kw(m:int, len:int, sp:int, scr:int) -> int =
  (len <= 0) ? 0 :
  ((rd64le(iterate(bad_kw_step, len, wr64le(wr64le(wr64le(wr64le(wr64le(wr64le(scr, 0, 0), 8, len), 16, m), 24, 0), 32, sp), 40, scr)), 24) != 0) ? 1 : 0);

/// Predicate helper checking fn decl step.
fn has_fn_decl_step(st:int, _k:int) -> int =
  (rd64le(st, 24) != 0) ? st :
  (let i = rd64le(st, 0) in let len = rd64le(st, 8) in
   (i + 3 >= len) ? st :
   (let s = rd64le(st, 16) in
    (i > 0 && nacp18_is_alnum(nac_ub(s, i - 1)) != 0) ? wr64le(st, 0, i + 1) :
    (let sp = rd64le(st, 32) in let scr = rd64le(st, 40) + 64 in
     let kl = (starts_with(s + i, len - i, sp + 112, 2, scr) != 0 && nac_is_ws(nac_ub(s, i + 2)) != 0) ? 2 :
              (starts_with(s + i, len - i, sp + 120, 3, scr) != 0 && nac_is_ws(nac_ub(s, i + 3)) != 0) ? 3 :
              (starts_with(s + i, len - i, sp + 128, 8, scr) != 0 && nac_is_ws(nac_ub(s, i + 8)) != 0) ? 8 : 0 in
     (kl == 0) ? wr64le(st, 0, i + 1) :
     (let j1 = nacp18_skip_ws(s, len, i + kl, scr) in
      (j1 < len && nac_is_alpha(nac_ub(s, j1)) != 0) ?
        (let j2 = skip_alnum(s, len, j1, scr) in
         let j3 = nacp18_skip_ws(s, len, j2, scr) in
         (j3 < len && nac_ub(s, j3) == 40) ? wr64le(st, 24, 1) : wr64le(st, 0, i + 1)) :
        wr64le(st, 0, i + 1)))));
/// Predicate helper checking fn decl.
fn has_fn_decl(s:int, len:int, sp:int, scr:int) -> int =
  (len < 4) ? 0 :
  ((rd64le(iterate(has_fn_decl_step, len, wr64le(wr64le(wr64le(wr64le(wr64le(wr64le(scr, 0, 0), 8, len), 16, s), 24, 0), 32, sp), 40, scr)), 24) != 0) ? 1 : 0);

/// Predicate helper: decl kw at.
fn is_decl_kw_at(m:int, len:int, i:int, sp:int, scr:int) -> int =
  (starts_with(m + i, len - i, sp + 144, 6, scr) != 0 && (i + 6 == len || nacp18_is_alnum(nac_ub(m, i + 6)) == 0)) ? 1 :
  (starts_with(m + i, len - i, sp + 168, 3, scr) != 0 && (i + 3 == len || nacp18_is_alnum(nac_ub(m, i + 3)) == 0)) ? 1 :
  (starts_with(m + i, len - i, sp + 152, 6, scr) != 0 && (i + 6 == len || nacp18_is_alnum(nac_ub(m, i + 6)) == 0)) ? 1 :
  (starts_with(m + i, len - i, sp + 160, 7, scr) != 0 && (i + 7 == len || nacp18_is_alnum(nac_ub(m, i + 7)) == 0)) ? 1 :
  (starts_with(m + i, len - i, sp + 128, 8, scr) != 0 && (i + 8 == len || nacp18_is_alnum(nac_ub(m, i + 8)) == 0)) ? 1 :
  (starts_with(m + i, len - i, sp + 120, 3, scr) != 0 && (i + 3 == len || nacp18_is_alnum(nac_ub(m, i + 3)) == 0)) ? 1 :
  (starts_with(m + i, len - i, sp + 112, 2, scr) != 0 && (i + 2 == len || nacp18_is_alnum(nac_ub(m, i + 2)) == 0)) ? 1 : 0;

/// Predicate helper checking brace step.
fn has_brace_step(st:int, _k:int) -> int =
  (rd64le(st, 24) != 0) ? st :
  (let i = rd64le(st, 0) in let len = rd64le(st, 8) in
   (i >= len) ? st :
   ((nac_ub(rd64le(st, 16), i) == 123) ? wr64le(st, 24, 1) : wr64le(st, 0, i + 1)));
/// Native authoring core helper: check residual error.
fn check_residual_error(g:int) -> int =
  let cur = g_cur(g) in let len = g_len(g) in let m = g_mask(g) in let scr = nac_g_scr(g) in let sp = nac_g_sp(g) in
  let _mk = mask_strings_and_comments(cur, len, m, scr) in
  (contains_bad_stmt_kw(m + (_mk & 0), len, sp, scr) != 0) ? 1 :
  ((len > 0 && rd64le(iterate(has_brace_step, len, wr64le(wr64le(wr64le(wr64le(scr, 0, 0), 8, len), 16, m), 24, 0)), 24) != 0) ? 1 :
   ((has_fn_decl(m, len, sp, scr) == 0) ? 2 : 0));

// apply_edit: returns 1 changed, 0 no-op, -1 overflow
/// Native authoring core helper: apply edit.
fn apply_edit(g:int, kid:int, start:int, end_p:int, rep:int, rep_len:int) -> int =
  let clen = g_len(g) in let cur = g_cur(g) in let nxt = g_nxt(g) in let scr = nac_g_scr(g) in
  (start > end_p || end_p > clen) ? 0 :
  (let blen = end_p - start in
   (blen == rep_len && nacp18_mem_eq(cur + start, rep, blen, scr) != 0) ? 0 :
   (let new_len = clen - blen + rep_len in
    (new_len > 65536) ? (0 - 1) :
    (let fc = g_fixc(g) in
     let _lf = (fc < 64) ?
       (let fe = g_fixes(g) + fc * 288 in
        let cb = (blen < 127) ? blen : 127 in
        let ca = (rep_len < 127) ? rep_len : 127 in
        let _f0 = wr64le(fe, 0, kid) in let _f1 = wr64le(fe, 8, start) in
        let _f2 = wr64le(fe, 16, cb) in let _f3 = wr64le(fe, 24, ca) in
        let _f4 = (bslice_copy_n(fe + 32, 0, cur + start, 0, cb) + (scr & 0)) in
        let _f5 = nac_wr_b(fe + 32, cb, 0) in
        let _f6 = (bslice_copy_n(fe + 160, 0, rep, 0, ca) + (scr & 0)) in
        let _f7 = nac_wr_b(fe + 160, ca, 0) in
        wr64le(g, 24, fc + 1) + ((_f0 + _f1 + _f2 + _f3 + _f4 + _f5 + _f6 + _f7) & 0)) : 0 in
     let _c1 = (bslice_copy_n(nxt, 0, cur, 0, start) + (scr + (_lf & 0) & 0)) in
     let _c2 = (bslice_copy_n(nxt + start + (_c1 & 0), 0, rep, 0, rep_len) + (scr & 0)) in
     let _c3 = (bslice_copy_n(nxt + start + rep_len + (_c2 & 0), 0, cur + end_p, 0, clen - end_p) + (scr & 0)) in
     let _zz = nac_wr_b(nxt, new_len, 0 + (_c3 & 0)) in
     let _s0 = wr64le(g, 0, nxt) in
     let _s1 = wr64le(g, 8, cur) in
     let _s2 = wr64le(g, 16, new_len) in
     1 + ((_zz + _s0 + _s1 + _s2) & 0))));


/// Native authoring core helper: map type alias.
fn map_type_alias(t:int, tlen:int, sp:int, scr:int) -> int =
  (nac_slice_eq(t, tlen, sp + 320, 6, scr) != 0 ||
   nac_slice_eq(t, tlen, sp + 328, 3, scr) != 0 ||
   nac_slice_eq(t, tlen, sp + 336, 6, scr) != 0) ? 1 :
  (nac_slice_eq(t, tlen, sp + 344, 6, scr) != 0 ||
   nac_slice_eq(t, tlen, sp + 352, 7, scr) != 0 ||
   nac_slice_eq(t, tlen, sp + 360, 7, scr) != 0 ||
   nac_slice_eq(t, tlen, sp + 368, 3, scr) != 0 ||
   nac_slice_eq(t, tlen, sp + 376, 3, scr) != 0 ||
   nac_slice_eq(t, tlen, sp + 384, 3, scr) != 0 ||
   nac_slice_eq(t, tlen, sp + 392, 3, scr) != 0 ||
   nac_slice_eq(t, tlen, sp + 400, 6, scr) != 0 ||
   nac_slice_eq(t, tlen, sp + 408, 6, scr) != 0) ? 2 :
  (nac_slice_eq(t, tlen, sp + 416, 7, scr) != 0 ||
   nac_slice_eq(t, tlen, sp + 424, 7, scr) != 0) ? 3 :
  (nac_slice_eq(t, tlen, sp + 432, 9, scr) != 0 ||
   nac_slice_eq(t, tlen, sp + 448, 5, scr) != 0 ||
   nac_slice_eq(t, tlen, sp + 456, 4, scr) != 0) ? 4 : 0;

// Enclosing fn param env collector
/// Collection pass helper: env inner step.
fn collect_env_inner_step(st:int, _k:int) -> int =
  let i = rd64le(st, 0) in let end_p = rd64le(st, 8) in let ec = rd64le(st, 24) in
  (i >= end_p || ec >= 32) ? st :
  (let m = rd64le(st, 16) in let scr = rd64le(st, 40) + 128 in
   let i1 = nacp18_skip_ws(m, end_p, i, scr) in
   (i1 >= end_p) ? wr64le(st, 0, end_p) :
   (let ns = i1 in let ne = skip_alnum(m, end_p, ns, scr) in
    let i2 = nacp18_skip_ws(m, end_p, ne, scr) in
    (i2 < end_p && nac_ub(m, i2) == 58) ?
      (let ts = nacp18_skip_ws(m, end_p, i2 + 1, scr) in
       let te = skip_alnum(m, end_p, ts, scr) in
       let nl = ne - ns in let tl = te - ts in
       let tid = (tl == 4 && nacp18_mem_eq(m + ts, rd64le(st, 48) + 288, 4, scr) != 0) ? 1 :
                 (tl == 4 && nacp18_mem_eq(m + ts, rd64le(st, 48) + 312, 4, scr) != 0) ? 2 :
                 (tl == 4 && nacp18_mem_eq(m + ts, rd64le(st, 48) + 304, 4, scr) != 0) ? 3 : 4 in
       let _ad = (nl > 0 && nl < 63 && tl > 0) ?
         (let ep = rd64le(st, 32) + ec * 80 in
          let _e0 = wr64le(ep, 0, nl) in let _e1 = wr64le(ep, 8, tid) in
          let _e2 = (bslice_copy_n(ep + 16, 0, m + ns, 0, nl) + (scr & 0)) in
          let _e3 = nac_wr_b(ep + 16, nl, 0) in
          wr64le(st, 24, ec + 1) + ((_e0 + _e1 + _e2 + _e3) & 0)) : 0 in
       let nx = skip_to_ch(m, end_p, te, 44, scr) in
       wr64le(st, 0, (nx < end_p) ? (nx + 1) : end_p) + (_ad & 0)) :
      (let nx = skip_to_ch(m, end_p, i2, 44, scr) in
       wr64le(st, 0, (nx < end_p) ? (nx + 1) : end_p))));

/// Collection pass helper: env fn step.
fn collect_env_fn_step(st:int, _k:int) -> int =
  let i = rd64le(st, 0) in let tpos = rd64le(st, 8) in
  (i + 3 >= tpos) ? st :
  (let m = rd64le(st, 16) in let len = rd64le(st, 24) in
   let sp = rd64le(st, 32) in let scr = rd64le(st, 40) + 64 in
   (starts_with(m + i, len - i, sp + 112, 2, scr) != 0 &&
    nac_is_ws(nac_ub(m, i + 2)) != 0 && (i == 0 || nacp18_is_alnum(nac_ub(m, i - 1)) == 0)) ?
     (let j1 = nacp18_skip_ws(m, len, i + 2, scr) in
      let j2 = skip_alnum(m, len, j1, scr) in
      let j3 = nacp18_skip_ws(m, len, j2, scr) in
      (j3 < len && nac_ub(m, j3) == 40) ?
        (let cp = find_matching(m, len, j3, 40, 41, scr) in
         (cp > 0 && cp < tpos) ?
           wr64le(wr64le(wr64le(st, 48, j3 + 1), 56, cp), 0, cp + 1) :
           wr64le(st, 0, i + 1)) :
        wr64le(st, 0, i + 1)) :
   wr64le(st, 0, i + 1));

/// Collection pass helper: enclosing env.
fn collect_enclosing_env(g:int, tpos:int) -> int =
  let m = g_mask(g) in let len = g_len(g) in let sp = nac_g_sp(g) in let scr = nac_g_scr(g) in
  let fst = scr + 1024 in
  let _f0 = wr64le(fst, 0, 0) in let _f1 = wr64le(fst, 8, tpos) in
  let _f2 = wr64le(fst, 16, m) in let _f3 = wr64le(fst, 24, len) in
  let _f4 = wr64le(fst, 32, sp) in let _f5 = wr64le(fst, 40, scr) in
  let _f6 = wr64le(fst, 48, 0) in let _f7 = wr64le(fst, 56, 0) in
  let ff = (tpos > 3) ? iterate(collect_env_fn_step, tpos, fst + ((_f0 + _f1 + _f2 + _f3 + _f4 + _f5 + _f6 + _f7) & 0)) : fst in
  let ps = rd64le(ff, 48) in let pe = rd64le(ff, 56) in
  (pe <= ps) ? wr64le(g, 40, 0) :
  (let ist = scr + 1152 in
   let _i0 = wr64le(ist, 0, ps) in let _i1 = wr64le(ist, 8, pe) in
   let _i2 = wr64le(ist, 16, m) in let _i3 = wr64le(ist, 24, 0) in
   let _i4 = wr64le(ist, 32, g_env(g)) in let _i5 = wr64le(ist, 40, scr) in
   let _i6 = wr64le(ist, 48, sp) in
   let rf = iterate(collect_env_inner_step, 32, ist + ((_i0 + _i1 + _i2 + _i3 + _i4 + _i5 + _i6) & 0)) in
   wr64le(g, 40, rd64le(rf, 24)));

/// Lookup helper: env step.
fn lookup_env_step(st:int, _k:int) -> int =
  (rd64le(st, 32) != 0) ? st :
  (let i = rd64le(st, 0) in let ec = rd64le(st, 8) in
   (i >= ec) ? st :
   (let ep = rd64le(st, 16) + i * 80 in
    let nl = rd64le(st, 24) in
    (rd64le(ep, 0) == nl && nacp18_mem_eq(ep + 16, rd64le(st, 40), nl, rd64le(st, 48)) != 0) ?
      wr64le(st, 32, rd64le(ep, 8)) : wr64le(st, 0, i + 1)));
/// Lookup helper: env type.
fn lookup_env_type(g:int, name:int, nlen:int) -> int =
  let ec = g_envc(g) in
  (ec <= 0) ? 0 :
  (let st = nac_g_scr(g) + 1280 in
   let _0 = wr64le(st, 0, 0) in let _1 = wr64le(st, 8, ec) in
   let _2 = wr64le(st, 16, g_env(g)) in let _3 = wr64le(st, 24, nlen) in
   let _4 = wr64le(st, 32, 0) in let _5 = wr64le(st, 40, name) in
   let _6 = wr64le(st, 48, nac_g_scr(g)) in
   rd64le(iterate(lookup_env_step, ec, st + ((_0 + _1 + _2 + _3 + _4 + _5 + _6) & 0)), 32));


// Rule 0d: collapse empty semicolons ;; -> ;
/// Rewrite/autofix rule helper: collapse semi step.
fn r_collapse_semi_step(st:int, _k:int) -> int =
  (rd64le(st, 16) != 0) ? st :
  (let i = rd64le(st, 0) in let g = rd64le(st, 8) in let len = g_len(g) in
   (i >= len) ? st :
   (let m = g_mask(g) in
    (nac_ub(m, i) == 59) ?
      (let j = nacp18_skip_ws(m, len, i + 1, nac_g_scr(g)) in
       (j < len && nac_ub(m, j) == 59) ?
         wr64le(st, 16, apply_edit(g, 5, i, j + 1, nac_g_sp(g) + 536, 1)) :
         wr64le(st, 0, i + 1)) :
      wr64le(st, 0, i + 1)));
/// Rewrite/autofix rule helper: collapse semi.
fn r_collapse_semi(g:int) -> int =
  let len = g_len(g) in (len <= 1) ? 0 :
  rd64le(iterate(r_collapse_semi_step, len, wr64le(wr64le(wr64le(nac_g_scr(g) + 1536, 0, 0), 8, g), 16, 0)), 16);

// Rule 0e: ident[a..b] -> text_slice(ident, a, b)
/// Search helper: dotdot step.
fn find_dotdot_step(st:int, _k:int) -> int =
  (rd64le(st, 24) != 0) ? st :
  (let p = rd64le(st, 0) in let lim = rd64le(st, 8) in
   (p + 1 >= lim) ? st :
   (let m = rd64le(st, 16) in
    (nac_ub(m, p) == 46 && nac_ub(m, p + 1) == 46) ? wr64le(st, 24, 1) : wr64le(st, 0, p + 1)));
/// Rewrite/autofix rule helper: slice step.
fn r_slice_step(st:int, _k:int) -> int =
  (rd64le(st, 16) != 0) ? st :
  (let i = rd64le(st, 0) in let g = rd64le(st, 8) in let len = g_len(g) in
   (i >= len) ? st :
   (let m = g_mask(g) in let scr = nac_g_scr(g) in
    (nac_is_alpha(nac_ub(m, i)) == 0 || (i > 0 && nacp18_is_alnum(nac_ub(m, i - 1)) != 0)) ? wr64le(st, 0, i + 1) :
    (let id_e = skip_alnum(m, len, i, scr) in
     let j = nacp18_skip_ws(m, len, id_e, scr) in
     (j < len && nac_ub(m, j) == 91) ?
       (let cb = find_matching(m, len, j, 91, 93, scr) in
        (cb > 0 && cb > j + 2) ?
          (let df = iterate(find_dotdot_step, cb - (j + 1), wr64le(wr64le(wr64le(wr64le(scr + 64, 0, j + 1), 8, cb), 16, m), 24, 0)) in
           (rd64le(df, 24) != 0) ?
             (let p = rd64le(df, 0) in let cur = g_cur(g) in
              let _a0 = wr64le(scr + 128, 0, j + 1) in let _a1 = wr64le(scr + 136, 0, p) in
              let _b0 = wr64le(scr + 144, 0, p + 2) in let _b1 = wr64le(scr + 152, 0, cb) in
              let _ta = trim_span(cur, scr + 128, scr + 136, scr + ((_a0 + _a1 + _b0 + _b1) & 0)) in
              let _tb = trim_span(cur, scr + 144, scr + 152, scr + (_ta & 0)) in
              let _td = (_a0 + _a1 + _b0 + _b1 + _ta + _tb) & 0 in let as = rd64le(scr + 128 + _td, 0) in let ae = rd64le(scr + 136 + _td, 0) in
              let bs = rd64le(scr + 144 + _td, 0) in let be = rd64le(scr + 152 + _td, 0) in
              (as < ae && bs < be) ?
                (let sp = nac_g_sp(g) in
                 let _t0 = ta_reset(g) in
                 let _t1 = ta_put(g, sp + 512, 11) in
                 let _t2 = ta_put(g, cur + i, id_e - i) in
                 let _t3 = ta_put(g, sp + 528, 2) in
                 let _t4 = ta_put(g, cur + as, ae - as) in
                 let _t5 = ta_put(g, sp + 528, 2) in
                 let _t6 = ta_put(g, cur + bs, be - bs) in
                 let _t7 = ta_putc(g, 41) in
                 wr64le(st, 16, apply_edit(g, 6, i, cb + 1, g_tmp(g) + ((_a0 + _a1 + _b0 + _b1 + _ta + _tb + _t0 + _t1 + _t2 + _t3 + _t4 + _t5 + _t6 + _t7) & 0), g_tpos(g)))) :
                wr64le(st, 0, id_e)) :
             wr64le(st, 0, id_e)) :
          wr64le(st, 0, id_e)) :
       wr64le(st, 0, id_e))));
/// Rewrite/autofix rule helper: slice.
fn r_slice(g:int) -> int =
  let len = g_len(g) in (len <= 3) ? 0 :
  rd64le(iterate(r_slice_step, len, wr64le(wr64le(wr64le(nac_g_scr(g) + 1536, 0, 0), 8, g), 16, 0)), 16);

// Rule 1a: visibility prefix stripping
/// Rewrite/autofix rule helper: vis step.
fn r_vis_step(st:int, _k:int) -> int =
  (rd64le(st, 16) != 0) ? st :
  (let i = rd64le(st, 0) in let g = rd64le(st, 8) in let len = g_len(g) in
   (i >= len) ? st :
   (let m = g_mask(g) in let sp = nac_g_sp(g) in let scr = nac_g_scr(g) in
    (i > 0 && nac_ub(m, i - 1) != 59 && nac_is_ws(nac_ub(m, i - 1)) == 0) ? wr64le(st, 0, i + 1) :
    (let vl = (starts_with(m + i, len - i, sp + 144, 6, scr) != 0 && i + 6 < len && nac_is_ws(nac_ub(m, i + 6)) != 0) ? 6 :
              (starts_with(m + i, len - i, sp + 152, 6, scr) != 0 && i + 6 < len && nac_is_ws(nac_ub(m, i + 6)) != 0) ? 6 :
              (starts_with(m + i, len - i, sp + 160, 7, scr) != 0 && i + 7 < len && nac_is_ws(nac_ub(m, i + 7)) != 0) ? 7 :
              (starts_with(m + i, len - i, sp + 168, 3, scr) != 0 && i + 3 < len && nac_is_ws(nac_ub(m, i + 3)) != 0) ? 3 : 0 in
     (vl == 0) ? wr64le(st, 0, i + 1) :
     (let j = nacp18_skip_ws(m, len, i + vl, scr) in
      ((starts_with(m + j, len - j, sp + 112, 2, scr) != 0 && nac_is_ws(nac_ub(m, j + 2)) != 0) ||
       (starts_with(m + j, len - j, sp + 128, 8, scr) != 0 && nac_is_ws(nac_ub(m, j + 8)) != 0) ||
       (starts_with(m + j, len - j, sp + 120, 3, scr) != 0 && nac_is_ws(nac_ub(m, j + 3)) != 0)) ?
         wr64le(st, 16, apply_edit(g, 7, i, j, sp + 2000, 0)) :
         wr64le(st, 0, i + 1)))));
/// Rewrite/autofix rule helper: vis.
fn r_vis(g:int) -> int =
  let len = g_len(g) in (len <= 4) ? 0 :
  rd64le(iterate(r_vis_step, len, wr64le(wr64le(wr64le(nac_g_scr(g) + 1536, 0, 0), 8, g), 16, 0)), 16);

// Rule 1: function|def -> fn
/// Rewrite/autofix rule helper: kw step.
fn r_kw_step(st:int, _k:int) -> int =
  (rd64le(st, 16) != 0) ? st :
  (let i = rd64le(st, 0) in let g = rd64le(st, 8) in let len = g_len(g) in
   (i >= len) ? st :
   (let m = g_mask(g) in let sp = nac_g_sp(g) in let scr = nac_g_scr(g) in
    (i > 0 && nacp18_is_alnum(nac_ub(m, i - 1)) != 0) ? wr64le(st, 0, i + 1) :
    (let kl = (starts_with(m + i, len - i, sp + 128, 8, scr) != 0 && i + 8 < len && nac_is_ws(nac_ub(m, i + 8)) != 0) ? 8 :
              (starts_with(m + i, len - i, sp + 120, 3, scr) != 0 && i + 3 < len && nac_is_ws(nac_ub(m, i + 3)) != 0) ? 3 : 0 in
     (kl == 0) ? wr64le(st, 0, i + 1) :
     (let j1 = nacp18_skip_ws(m, len, i + kl, scr) in
      (j1 < len && nac_is_alpha(nac_ub(m, j1)) != 0) ?
        (let j2 = skip_alnum(m, len, j1, scr) in
         let j3 = nacp18_skip_ws(m, len, j2, scr) in
         (j3 < len && nac_ub(m, j3) == 40) ?
           wr64le(st, 16, apply_edit(g, 8, i, i + kl, sp + 112, 2)) :
           wr64le(st, 0, i + 1)) :
        wr64le(st, 0, i + 1)))));
/// Rewrite/autofix rule helper: kw.
fn r_kw(g:int) -> int =
  let len = g_len(g) in (len <= 4) ? 0 :
  rd64le(iterate(r_kw_step, len, wr64le(wr64le(wr64le(nac_g_scr(g) + 1536, 0, 0), 8, g), 16, 0)), 16);

// Rule 2: === / !== -> == / !=
/// Rewrite/autofix rule helper: op step.
fn r_op_step(st:int, _k:int) -> int =
  (rd64le(st, 16) != 0) ? st :
  (let i = rd64le(st, 0) in let g = rd64le(st, 8) in let len = g_len(g) in
   (i + 3 > len) ? st :
   (let m = g_mask(g) in let sp = nac_g_sp(g) in
    (nac_ub(m, i) == 61 && nac_ub(m, i + 1) == 61 && nac_ub(m, i + 2) == 61) ?
      wr64le(st, 16, apply_edit(g, 9, i, i + 3, sp + 552, 2)) :
    (nac_ub(m, i) == 33 && nac_ub(m, i + 1) == 61 && nac_ub(m, i + 2) == 61) ?
      wr64le(st, 16, apply_edit(g, 9, i, i + 3, sp + 560, 2)) :
      wr64le(st, 0, i + 1)));
/// Rewrite/autofix rule helper: op.
fn r_op(g:int) -> int =
  let len = g_len(g) in (len < 3) ? 0 :
  rd64le(iterate(r_op_step, len, wr64le(wr64le(wr64le(nac_g_scr(g) + 1536, 0, 0), 8, g), 16, 0)), 16);

// Rule 2b: and / or / not -> && / || / !
/// Rewrite/autofix rule helper: bool step.
fn r_bool_step(st:int, _k:int) -> int =
  (rd64le(st, 16) != 0) ? st :
  (let i = rd64le(st, 0) in let g = rd64le(st, 8) in let len = g_len(g) in
   (i >= len) ? st :
   (let m = g_mask(g) in let sp = nac_g_sp(g) in let scr = nac_g_scr(g) in
    (i > 0 && nacp18_is_alnum(nac_ub(m, i - 1)) != 0) ? wr64le(st, 0, i + 1) :
    (starts_with(m + i, len - i, sp + 264, 3, scr) != 0 && i > 0 && nac_is_ws(nac_ub(m, i - 1)) != 0 && i + 3 < len && nac_is_ws(nac_ub(m, i + 3)) != 0) ?
      wr64le(st, 16, apply_edit(g, 10, i, i + 3, sp + 568, 2)) :
    (starts_with(m + i, len - i, sp + 272, 2, scr) != 0 && i > 0 && nac_is_ws(nac_ub(m, i - 1)) != 0 && i + 2 < len && nac_is_ws(nac_ub(m, i + 2)) != 0) ?
      wr64le(st, 16, apply_edit(g, 10, i, i + 2, sp + 576, 2)) :
    (starts_with(m + i, len - i, sp + 280, 3, scr) != 0 && i + 3 < len && (nac_is_ws(nac_ub(m, i + 3)) != 0 || nac_ub(m, i + 3) == 40)) ?
      wr64le(st, 16, apply_edit(g, 10, i, i + 3, sp + 584, 1)) :
      wr64le(st, 0, i + 1)));
/// Rewrite/autofix rule helper: bool.
fn r_bool(g:int) -> int =
  let len = g_len(g) in (len < 3) ? 0 :
  rd64le(iterate(r_bool_step, len, wr64le(wr64le(wr64le(nac_g_scr(g) + 1536, 0, 0), 8, g), 16, 0)), 16);

// Rule 3: TYPE_ALIASES after ':' or '->'
/// Rewrite/autofix rule helper: type step.
fn r_type_step(st:int, _k:int) -> int =
  (rd64le(st, 16) != 0) ? st :
  (let i = rd64le(st, 0) in let g = rd64le(st, 8) in let len = g_len(g) in
   (i >= len) ? st :
   (let m = g_mask(g) in let sp = nac_g_sp(g) in let scr = nac_g_scr(g) in
    let skip_n = (nac_ub(m, i) == 58) ? 1 : ((nac_ub(m, i) == 45 && i + 1 < len && nac_ub(m, i + 1) == 62) ? 2 : 0) in
    (skip_n == 0) ? wr64le(st, 0, i + 1) :
    (let ts = nacp18_skip_ws(m, len, i + skip_n, scr) in
     let te = skip_alnum(m, len, ts, scr) in
     (te > ts) ?
       (let tid = map_type_alias(m + ts, te - ts, sp, scr) in
        (tid != 0) ?
          (let rp = (tid == 1) ? (sp + 288) :
                    (tid == 2) ? (sp + 296) :
                    (tid == 3) ? (sp + 304) : (sp + 312) in
           let rl = (tid == 2) ? 3 : 4 in
           wr64le(st, 16, apply_edit(g, 11, ts, te, rp, rl))) :
          wr64le(st, 0, i + 1)) :
       wr64le(st, 0, i + 1))));
/// Rewrite/autofix rule helper: type.
fn r_type(g:int) -> int =
  let len = g_len(g) in (len < 3) ? 0 :
  rd64le(iterate(r_type_step, len, wr64le(wr64le(wr64le(nac_g_scr(g) + 1536, 0, 0), 8, g), 16, 0)), 16);

// Rule 4: fn name(...) ... => -> =
/// Search helper: arrow step.
fn find_arrow_step(st:int, _k:int) -> int =
  (rd64le(st, 24) != 0) ? st :
  (let p = rd64le(st, 0) in let len = rd64le(st, 8) in
   (p + 1 >= len) ? st :
   (let m = rd64le(st, 16) in let c = nac_ub(m, p) in
    (c == 61 && nac_ub(m, p + 1) == 62) ? wr64le(st, 24, 1) :
    (c == 61 || c == 59 || c == 123) ? wr64le(st, 24, 2) :
    (c == 45 && nac_ub(m, p + 1) == 62) ? wr64le(st, 0, p + 2) :
    wr64le(st, 0, p + 1)));
/// Rewrite/autofix rule helper: arrow step.
fn r_arrow_step(st:int, _k:int) -> int =
  (rd64le(st, 16) != 0) ? st :
  (let i = rd64le(st, 0) in let g = rd64le(st, 8) in let len = g_len(g) in
   (i + 4 >= len) ? st :
   (let m = g_mask(g) in let sp = nac_g_sp(g) in let scr = nac_g_scr(g) in
    (starts_with(m + i, len - i, sp + 112, 2, scr) != 0 &&
     nac_is_ws(nac_ub(m, i + 2)) != 0 && (i == 0 || nacp18_is_alnum(nac_ub(m, i - 1)) == 0)) ?
      (let j1 = nacp18_skip_ws(m, len, i + 2, scr) in
       let j2 = skip_alnum(m, len, j1, scr) in
       let j3 = nacp18_skip_ws(m, len, j2, scr) in
       (j3 < len && nac_ub(m, j3) == 40) ?
         (let cp = find_matching(m, len, j3, 40, 41, scr) in
          (cp > 0) ?
            (let af = iterate(find_arrow_step, len - (cp + 1), wr64le(wr64le(wr64le(wr64le(scr + 64, 0, cp + 1), 8, len), 16, m), 24, 0)) in
             (rd64le(af, 24) == 1) ?
               (let p = rd64le(af, 0) in
                wr64le(st, 16, apply_edit(g, 12, p, p + 2, sp + 544, 1))) :
               wr64le(st, 0, i + 1)) :
            wr64le(st, 0, i + 1)) :
         wr64le(st, 0, i + 1)) :
      wr64le(st, 0, i + 1)));
/// Rewrite/autofix rule helper: arrow.
fn r_arrow(g:int) -> int =
  let len = g_len(g) in (len < 6) ? 0 :
  rd64le(iterate(r_arrow_step, len, wr64le(wr64le(wr64le(nac_g_scr(g) + 1536, 0, 0), 8, g), 16, 0)), 16);

// Rule 5: remove `return` immediately after `=`
/// Rewrite/autofix rule helper: rm ret step.
fn r_rm_ret_step(st:int, _k:int) -> int =
  (rd64le(st, 16) != 0) ? st :
  (let i = rd64le(st, 0) in let g = rd64le(st, 8) in let len = g_len(g) in
   (i >= len) ? st :
   (let m = g_mask(g) in let sp = nac_g_sp(g) in let scr = nac_g_scr(g) in
    (nac_ub(m, i) == 61 &&
     (i == 0 || (nac_ub(m, i - 1) != 61 && nac_ub(m, i - 1) != 33 && nac_ub(m, i - 1) != 60 && nac_ub(m, i - 1) != 62)) &&
     (i + 1 >= len || (nac_ub(m, i + 1) != 61 && nac_ub(m, i + 1) != 62))) ?
      (let j = nacp18_skip_ws(m, len, i + 1, scr) in
       (starts_with(m + j, len - j, sp + 192, 6, scr) != 0 && j + 6 < len && nac_is_ws(nac_ub(m, j + 6)) != 0) ?
         (let re = nacp18_skip_ws(m, len, j + 6, scr) in
          wr64le(st, 16, apply_edit(g, 13, j, re, sp + 2000, 0))) :
         wr64le(st, 0, i + 1)) :
      wr64le(st, 0, i + 1)));
/// Rewrite/autofix rule helper: rm ret.
fn r_rm_ret(g:int) -> int =
  let len = g_len(g) in (len < 8) ? 0 :
  rd64le(iterate(r_rm_ret_step, len, wr64le(wr64le(wr64le(nac_g_scr(g) + 1536, 0, 0), 8, g), 16, 0)), 16);

// Rule 6a: brace-delimited if (c) { return t; } else { return e; }
/// Native authoring core helper: strip ret semi.
fn strip_ret_semi(g:int, sp_p:int, ep_p:int) -> int =
  let cur = g_cur(g) in let scr = nac_g_scr(g) in let sp = nac_g_sp(g) in
  let _t0 = trim_span(cur, sp_p, ep_p, scr) in
  let s = rd64le(sp_p, 0) in let e0 = rd64le(ep_p, 0) in
  let e = (e0 > s && nac_ub(cur, e0 - 1) == 59) ? (e0 - 1) : e0 in
  let _we = wr64le(ep_p, 0, e + (_t0 & 0)) in
  let _t1 = trim_span(cur, sp_p, ep_p, scr + (_we & 0)) in
  let s1 = rd64le(sp_p, 0) in let e1 = rd64le(ep_p, 0) in
  (starts_with(cur + s1, e1 - s1, sp + 192, 6, scr) != 0 && s1 + 6 < e1 && nac_is_ws(nac_ub(cur, s1 + 6)) != 0) ?
    (let _ws = wr64le(sp_p, 0, s1 + 6 + (_t1 & 0)) in trim_span(cur, sp_p, ep_p, scr + (_ws & 0))) : (0 + (_t1 & 0));

/// Rewrite/autofix rule helper: brace if step.
fn r_brace_if_step(st:int, _k:int) -> int =
  (rd64le(st, 16) != 0) ? st :
  (let i = rd64le(st, 0) in let g = rd64le(st, 8) in let len = g_len(g) in
   (i + 6 >= len) ? st :
   (let m = g_mask(g) in let sp = nac_g_sp(g) in let scr = nac_g_scr(g) in let cur = g_cur(g) in
    (i > 0 && nacp18_is_alnum(nac_ub(m, i - 1)) != 0) ? wr64le(st, 0, i + 1) :
    (starts_with(m + i, len - i, sp + 176, 2, scr) == 0 || nacp18_is_alnum(nac_ub(m, i + 2)) != 0) ? wr64le(st, 0, i + 1) :
    (let j1 = nacp18_skip_ws(m, len, i + 2, scr) in
     (j1 >= len || nac_ub(m, j1) != 40) ? wr64le(st, 0, i + 1) :
     (let cp = find_matching(m, len, j1, 40, 41, scr) in
      (cp < 0) ? wr64le(st, 0, i + 1) :
      (let ob = nacp18_skip_ws(m, len, cp + 1, scr) in
       (ob >= len || nac_ub(m, ob) != 123) ? wr64le(st, 0, i + 1) :
       (let cb = find_matching(m, len, ob, 123, 125, scr) in
        (cb < 0) ? wr64le(st, 0, i + 1) :
        (let el = nacp18_skip_ws(m, len, cb + 1, scr) in
         (starts_with(m + el, len - el, sp + 184, 4, scr) == 0 || nacp18_is_alnum(nac_ub(m, el + 4)) != 0) ? wr64le(st, 0, i + 1) :
         (let ob2 = nacp18_skip_ws(m, len, el + 4, scr) in
          (ob2 >= len || nac_ub(m, ob2) != 123) ? wr64le(st, 0, i + 1) :
          (let cb2 = find_matching(m, len, ob2, 123, 125, scr) in
           (cb2 < 0) ? wr64le(st, 0, i + 1) :
           (let ps = scr + 256 in
            let _c0 = wr64le(ps, 0, j1 + 1) in let _c1 = wr64le(ps, 8, cp) in
            let _t0 = wr64le(ps, 16, ob + 1) in let _t1 = wr64le(ps, 24, cb) in
            let _e0 = wr64le(ps, 32, ob2 + 1) in let _e1 = wr64le(ps, 40, cb2) in
            let _tc = trim_span(cur, ps, ps + 8, scr + ((_c0 + _c1 + _t0 + _t1 + _e0 + _e1) & 0)) in
            let _tt = strip_ret_semi(g + (_tc & 0), ps + 16, ps + 24) in
            let _te = strip_ret_semi(g + (_tt & 0), ps + 32, ps + 40) in
            let _td = (_tc + _tt + _te) & 0 in let cs = rd64le(ps + _td, 0) in let ce = rd64le(ps + _td, 8) in
            let ts = rd64le(ps + _td, 16) in let te = rd64le(ps + _td, 24) in
            let es = rd64le(ps + _td, 32) in let ee = rd64le(ps + _td, 40) in
            (cs < ce && ts < te && es < ee) ?
              (let _o0 = ta_reset(g) in
               let _o1 = ta_put(g, sp + 608, 2) in
               let _o2 = ta_put(g, cur + cs, ce - cs) in
               let _o3 = ta_put(g, sp + 624, 5) in
               let _o4 = ta_put(g, cur + ts, te - ts) in
               let _o5 = ta_put(g, sp + 632, 5) in
               let _o6 = ta_put(g, cur + es, ee - es) in
               let _o7 = ta_put(g, sp + 616, 2) in
               wr64le(st, 16, apply_edit(g, 14, i, cb2 + 1, g_tmp(g) + ((_tc + _tt + _te + _o0 + _o1 + _o2 + _o3 + _o4 + _o5 + _o6 + _o7) & 0), g_tpos(g)))) :
              wr64le(st, 0, i + 1)))))))))));
/// Rewrite/autofix rule helper: brace if.
fn r_brace_if(g:int) -> int =
  let len = g_len(g) in (len < 10) ? 0 :
  rd64le(iterate(r_brace_if_step, len, wr64le(wr64le(wr64le(nac_g_scr(g) + 1536, 0, 0), 8, g), 16, 0)), 16);

// Rule 5b: pure guard block { if (c) return e; const/let x = v; return final; }
/// Native authoring core helper: parse guard step.
fn parse_guard_step(st:int, _k:int) -> int =
  (rd64le(st, 48) != 0) ? st :
  (let i = rd64le(st, 0) in let raw_e = rd64le(st, 8) in
   let g = rd64le(st, 16) in let m = g_mask(g) in let cur = g_cur(g) in
   let scr = nac_g_scr(g) in let sp = nac_g_sp(g) in
   let i1 = nacp18_skip_ws(m, raw_e, i, scr) in
   (i1 >= raw_e) ? wr64le(st, 48, 2) :
   (starts_with(m + i1, raw_e - i1, sp + 176, 2, scr) != 0 && (i1 + 2 >= raw_e || nacp18_is_alnum(nac_ub(m, i1 + 2)) == 0)) ?
     (let j = nacp18_skip_ws(m, raw_e, i1 + 2, scr) in
      (j >= raw_e || nac_ub(m, j) != 40) ? wr64le(st, 48, 3) :
      (let cp = find_matching(m, raw_e, j, 40, 41, scr) in
       (cp < 0) ? wr64le(st, 48, 3) :
       (let k = nacp18_skip_ws(m, raw_e, cp + 1, scr) in
        let is_b = (k < raw_e && nac_ub(m, k) == 123) ? 1 : 0 in
        let cb = (is_b != 0) ? find_matching(m, raw_e, k, 123, 125, scr) : find_semi0(m, k, raw_e, scr) in
        (cb < 0) ? wr64le(st, 48, 3) :
        (let ps = scr + 320 in
         let _a0 = wr64le(ps, 0, j + 1) in let _a1 = wr64le(ps, 8, cp) in
         let _b0 = wr64le(ps, 16, (is_b != 0) ? (k + 1) : k) in let _b1 = wr64le(ps, 24, cb) in
         let _tc = trim_span(cur, ps, ps + 8, scr + ((_a0 + _a1 + _b0 + _b1) & 0)) in
         let _tb = strip_ret_semi(g, ps + 16, ps + 24) in
         let nx0 = cb + 1 in
         let nx = (is_b != 0) ? nacp18_skip_ws(m, raw_e, nx0, scr) : nx0 in
         let pk = nacp18_skip_ws(m, raw_e, nx, scr) in
         (starts_with(m + pk, raw_e - pk, sp + 184, 4, scr) != 0 && (pk + 4 >= raw_e || nacp18_is_alnum(nac_ub(m, pk + 4)) == 0)) ? wr64le(st, 48, 3) :
         (let ns = rd64le(st, 24) in
          (ns >= 16) ? wr64le(st, 48, 3) :
          (let eptr = rd64le(st, 32) + ns * 40 in
           let _w0 = wr64le(eptr, 0, 1 + ((_tc + _tb) & 0)) in
           let _w1 = wr64le(eptr, 8, rd64le(ps + ((_tc + _tb) & 0), 0)) in let _w2 = wr64le(eptr, 16, rd64le(ps + ((_tc + _tb) & 0), 8)) in
           let _w3 = wr64le(eptr, 24, rd64le(ps + ((_tc + _tb) & 0), 16)) in let _w4 = wr64le(eptr, 32, rd64le(ps + ((_tc + _tb) & 0), 24)) in
           wr64le(wr64le(st, 24, ns + 1), 0, nx) + ((_w0 + _w1 + _w2 + _w3 + _w4) & 0))))))) :
   (let semi = find_semi0(m, i1, raw_e, scr) in
    let end_s = (semi < 0) ? raw_e : semi in
    let ps = scr + 320 in
    let _p0 = wr64le(ps, 0, i1) in let _p1 = wr64le(ps, 8, end_s) in
    let _tp = trim_span(cur, ps, ps + 8, scr + ((_p0 + _p1) & 0)) in
    let s0 = rd64le(ps + (_tp & 0), 0) in let e0 = rd64le(ps + (_tp & 0), 8) in
    let nx = (semi < 0) ? raw_e : (semi + 1) in
    (s0 >= e0) ? wr64le(st, 0, nx + (_tp & 0)) :
    (starts_with(cur + s0, e0 - s0, sp + 192, 6, scr) != 0 && s0 + 6 < e0 && nac_is_ws(nac_ub(cur, s0 + 6)) != 0) ?
      (let _f0 = wr64le(ps, 0, s0 + 6) in let _tf = trim_span(cur, ps, ps + 8, scr + (_f0 & 0)) in
       let _s1 = wr64le(st, 40, rd64le(ps + (_tf & 0), 0)) in let _s2 = wr64le(st, 56, rd64le(ps + (_tf & 0), 8)) in
       wr64le(wr64le(st, 0, nx), 48, 1) + ((_tf + _s1 + _s2) & 0)) :
    (let bl = (starts_with(cur + s0, e0 - s0, sp + 208, 5, scr) != 0 && nac_is_ws(nac_ub(cur, s0 + 5)) != 0) ? 5 :
              (starts_with(cur + s0, e0 - s0, sp + 200, 3, scr) != 0 && nac_is_ws(nac_ub(cur, s0 + 3)) != 0) ? 3 : 0 in
     (bl == 0) ? wr64le(st, 48, 3) :
     (let ns0 = nacp18_skip_ws(cur, e0, s0 + bl, scr) in
      (ns0 >= e0 || nac_is_alpha(nac_ub(cur, ns0)) == 0) ? wr64le(st, 48, 3) :
      (let ne0 = skip_alnum(cur, e0, ns0, scr) in
       let eq0 = skip_to_ch(cur, e0, ne0, 61, scr) in
       (eq0 >= e0 || nac_ub(cur, eq0) != 61 || (eq0 + 1 < e0 && nac_ub(cur, eq0 + 1) == 61)) ? wr64le(st, 48, 3) :
       (let _v0 = wr64le(ps, 0, eq0 + 1) in let _v1 = wr64le(ps, 8, e0) in
        let _tv = trim_span(cur, ps, ps + 8, scr + ((_v0 + _v1) & 0)) in
        let nst = rd64le(st, 24) in
        (nst >= 16) ? wr64le(st, 48, 3) :
        (let eptr = rd64le(st, 32) + nst * 40 in
         let _w0 = wr64le(eptr, 0, 0 + (_tv & 0)) in
         let _w1 = wr64le(eptr, 8, ns0) in let _w2 = wr64le(eptr, 16, ne0) in
         let _w3 = wr64le(eptr, 24, rd64le(ps + (_tv & 0), 0)) in let _w4 = wr64le(eptr, 32, rd64le(ps + (_tv & 0), 8)) in
         wr64le(wr64le(st, 24, nst + 1), 0, nx) + ((_w0 + _w1 + _w2 + _w3 + _w4) & 0))))))));

/// Output emission helper: guard step.
fn emit_guard_step(st:int, i:int) -> int =
  let ns = rd64le(st, 0) in (i >= ns) ? st :
  (let g = rd64le(st, 8) in let cur = g_cur(g) in let sp = nac_g_sp(g) in
   let ep = rd64le(st, 16) + i * 40 in let k = rd64le(ep, 0) in
   let a_s = rd64le(ep, 8) in let a_e = rd64le(ep, 16) in
   let b_s = rd64le(ep, 24) in let b_e = rd64le(ep, 32) in
   (k == 1) ?
     (let _0 = ta_put(g, sp + 608, 1) in
      let _1 = ta_put(g, cur + a_s, a_e - a_s) in
      let _2 = ta_put(g, sp + 624, 5) in
      let _3 = ta_put(g, cur + b_s, b_e - b_s) in
      let _4 = ta_put(g, sp + 632, 5) in
      wr64le(st, 24, rd64le(st, 24) + 1) + ((_0 + _1 + _2 + _3 + _4) & 0)) :
     (let _0 = ta_put(g, sp + 640, 4) in
      let _1 = ta_put(g, cur + a_s, a_e - a_s) in
      let _2 = ta_put(g, sp + 648, 3) in
      let _3 = ta_put(g, cur + b_s, b_e - b_s) in
      let _4 = ta_put(g, sp + 656, 4) in
      st + ((_0 + _1 + _2 + _3 + _4) & 0)));
/// Output emission helper: close parens step.
fn emit_close_parens_step(st:int, i:int) -> int =
  (i >= rd64le(st, 0)) ? st : (let _w = ta_putc(rd64le(st, 8), 41) in st + (_w & 0));

/// Native authoring core helper: try pure guard block.
fn try_pure_guard_block(g:int, ob:int, cb:int, has_eq:int) -> int =
  let m = g_mask(g) in let cur = g_cur(g) in let sp = nac_g_sp(g) in let scr = nac_g_scr(g) in
  (contains_bad_stmt_kw(m + ob + 1, cb - (ob + 1), sp, scr) != 0) ? 0 :
  (let steps = scr + 2048 in
   let st = scr + 1792 in
   let _0 = wr64le(st, 0, ob + 1) in let _1 = wr64le(st, 8, cb) in
   let _2 = wr64le(st, 16, g) in let _3 = wr64le(st, 24, 0) in
   let _4 = wr64le(st, 32, steps) in let _5 = wr64le(st, 40, 0) in
   let _6 = wr64le(st, 48, 0) in let _7 = wr64le(st, 56, 0) in
   let rf = iterate(parse_guard_step, 16, st + ((_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7) & 0)) in
   (rd64le(rf, 48) != 1) ? 0 :
   (let ns = rd64le(rf, 24) in let fs = rd64le(rf, 40) in let fe = rd64le(rf, 56) in
    let _t0 = ta_reset(g) in
    let _eq = (has_eq == 0) ? ta_put(g, sp + 648, 3) : 0 in
    let es = scr + 1920 in
    let _e0 = wr64le(es, 0, ns) in let _e1 = wr64le(es, 8, g) in
    let _e2 = wr64le(es, 16, steps) in let _e3 = wr64le(es, 24, 0) in
    let ef = (ns > 0) ? iterate(emit_guard_step, ns, es + ((_t0 + _eq + _e0 + _e1 + _e2 + _e3) & 0)) : es in
    let opens = rd64le(ef, 24) in
    let _tf = ta_put(g, cur + fs, fe - fs) in
    let _cp = (opens > 0) ? iterate(emit_close_parens_step, opens, wr64le(wr64le(es, 0, opens), 8, g + (_tf & 0))) : (0 + (_tf & 0)) in
    let _sm = (has_eq == 0) ? ta_putc(g, 59 + (_cp & 0)) : (0 + (_cp & 0)) in
    apply_edit(g, 15, (has_eq == 0 && ob > 0 && nac_is_ws(nac_ub(cur, ob - 1)) != 0) ? (ob - 1) : ob, cb + 1, g_tmp(g) + (_sm & 0), g_tpos(g))));

/// Rewrite/autofix rule helper: pure block step.
fn r_pure_block_step(st:int, _k:int) -> int =
  (rd64le(st, 16) != 0) ? st :
  (let i = rd64le(st, 0) in let g = rd64le(st, 8) in let len = g_len(g) in
   (i + 4 >= len) ? st :
   (let m = g_mask(g) in let sp = nac_g_sp(g) in let scr = nac_g_scr(g) in
    (starts_with(m + i, len - i, sp + 112, 2, scr) != 0 &&
     nac_is_ws(nac_ub(m, i + 2)) != 0 && (i == 0 || nacp18_is_alnum(nac_ub(m, i - 1)) == 0)) ?
      (let ob = skip_to_ch(m, len, i + 2, 123, scr) in
       let sm = skip_to_ch(m, len, i + 2, 59, scr) in
       (ob < len && ob < sm) ?
         (let cb = find_matching(m, len, ob, 123, 125, scr) in
          (cb > ob) ?
            (let eqp = skip_to_ch(m, ob, i + 2, 61, scr) in
             let has_eq = (eqp < ob) ? 1 : 0 in
             let rc = try_pure_guard_block(g, ob, cb, has_eq) in
             (rc != 0) ? wr64le(st, 16, rc) : wr64le(st, 0, i + 1)) :
            wr64le(st, 0, i + 1)) :
         wr64le(st, 0, i + 1)) :
      wr64le(st, 0, i + 1)));
/// Rewrite/autofix rule helper: pure block.
fn r_pure_block(g:int) -> int =
  let len = g_len(g) in (len < 10) ? 0 :
  rd64le(iterate(r_pure_block_step, len, wr64le(wr64le(wr64le(nac_g_scr(g) + 1536, 0, 0), 8, g), 16, 0)), 16);

// Rule 6: single-expression if (c) t else e
/// Search helper: else step.
fn find_else_step(st:int, _k:int) -> int =
  (rd64le(st, 24) != 0) ? st :
  (let p = rd64le(st, 0) in let len = rd64le(st, 8) in
   (p + 4 > len) ? st :
   (let m = rd64le(st, 16) in
    (nac_ub(m, p) == 59) ? wr64le(st, 24, 2) :
    (starts_with(m + p, len - p, rd64le(st, 32) + 184, 4, rd64le(st, 40)) != 0 &&
     nacp18_is_alnum(nac_ub(m, p - 1)) == 0 && (p + 4 >= len || nacp18_is_alnum(nac_ub(m, p + 4)) == 0)) ?
      wr64le(st, 24, 1) : wr64le(st, 0, p + 1)));
/// Rewrite/autofix rule helper: if ternary step.
fn r_if_ternary_step(st:int, _k:int) -> int =
  (rd64le(st, 16) != 0) ? st :
  (let i = rd64le(st, 0) in let g = rd64le(st, 8) in let len = g_len(g) in
   (i + 4 >= len) ? st :
   (let m = g_mask(g) in let sp = nac_g_sp(g) in let scr = nac_g_scr(g) in let cur = g_cur(g) in
    (i > 0 && nacp18_is_alnum(nac_ub(m, i - 1)) != 0) ? wr64le(st, 0, i + 1) :
    (starts_with(m + i, len - i, sp + 176, 2, scr) == 0 || nacp18_is_alnum(nac_ub(m, i + 2)) != 0) ? wr64le(st, 0, i + 1) :
    (let j = nacp18_skip_ws(m, len, i + 2, scr) in
     (j >= len || nac_ub(m, j) != 40) ? wr64le(st, 0, i + 1) :
     (let cp = find_matching(m, len, j, 40, 41, scr) in
      (cp < 0) ? wr64le(st, 0, i + 1) :
      (let ef = iterate(find_else_step, len - (cp + 1), wr64le(wr64le(wr64le(wr64le(wr64le(wr64le(scr + 64, 0, cp + 1), 8, len), 16, m), 24, 0), 32, sp), 40, scr)) in
       (rd64le(ef, 24) != 1) ? wr64le(st, 0, i + 1) :
       (let el = rd64le(ef, 0) in
        let semi = skip_to_ch(m, len, el + 4, 59, scr) in
        let ps = scr + 192 in
        let _t0 = wr64le(ps, 0, cp + 1) in let _t1 = wr64le(ps, 8, el) in
        let _e0 = wr64le(ps, 16, el + 4) in let _e1 = wr64le(ps, 24, semi) in
        let _tt = trim_span(cur, ps, ps + 8, scr + ((_t0 + _t1 + _e0 + _e1) & 0)) in
        let _te = trim_span(cur, ps + 16, ps + 24, scr + (_tt & 0)) in
        let _td = (_tt + _te) & 0 in let ts = rd64le(ps + _td, 0) in let te = rd64le(ps + _td, 8) in
        let es = rd64le(ps + _td, 16) in let ee = rd64le(ps + _td, 24) in
        (ts < te && es < ee && skip_to_ch(m, te, ts, 123, scr) >= te && skip_to_ch(m, ee, es, 123, scr) >= ee) ?
          (let _o0 = ta_reset(g) in
           let _o1 = ta_put(g, cur + j, cp + 1 - j) in
           let _o2 = ta_put(g, sp + 592, 3) in
           let _o3 = ta_put(g, cur + ts, te - ts) in
           let _o4 = ta_put(g, sp + 600, 3) in
           let _o5 = ta_put(g, cur + es, ee - es) in
           wr64le(st, 16, apply_edit(g, 16, i, semi, g_tmp(g) + ((_te + _o0 + _o1 + _o2 + _o3 + _o4 + _o5) & 0), g_tpos(g)))) :
          wr64le(st, 0, i + 1)))))));
/// Rewrite/autofix rule helper: if ternary.
fn r_if_ternary(g:int) -> int =
  let len = g_len(g) in (len < 10) ? 0 :
  rd64le(iterate(r_if_ternary_step, len, wr64le(wr64le(wr64le(nac_g_scr(g) + 1536, 0, 0), 8, g), 16, 0)), 16);

// Rule 7c: Math.abs(x) -> ((x < 0) ? (0 - (x)) : (x))
/// Rewrite/autofix rule helper: math step.
fn r_math_step(st:int, _k:int) -> int =
  (rd64le(st, 16) != 0) ? st :
  (let i = rd64le(st, 0) in let g = rd64le(st, 8) in let len = g_len(g) in
   (i + 5 >= len) ? st :
   (let m = g_mask(g) in let sp = nac_g_sp(g) in let scr = nac_g_scr(g) in let cur = g_cur(g) in
    (i > 0 && nacp18_is_alnum(nac_ub(m, i - 1)) != 0) ? wr64le(st, 0, i + 1) :
    (let kl = (starts_with(m + i, len - i, sp + 664, 8, scr) != 0 && nacp18_is_alnum(nac_ub(m, i + 8)) == 0) ? 8 :
              (starts_with(m + i, len - i, sp + 680, 3, scr) != 0 && nacp18_is_alnum(nac_ub(m, i + 3)) == 0) ? 3 : 0 in
     (kl == 0) ? wr64le(st, 0, i + 1) :
     (let j = nacp18_skip_ws(m, len, i + kl, scr) in
      (j >= len || nac_ub(m, j) != 40) ? wr64le(st, 0, i + 1) :
      (let cp = find_matching(m, len, j, 40, 41, scr) in
       (cp < 0) ? wr64le(st, 0, i + 1) :
       (let ps = scr + 192 in
        let _a0 = wr64le(ps, 0, j + 1) in let _a1 = wr64le(ps, 8, cp) in
        let _ta = trim_span(cur, ps, ps + 8, scr + ((_a0 + _a1) & 0)) in
        let as = rd64le(ps + (_ta & 0), 0) in let ae = rd64le(ps + (_ta & 0), 8) in
        (as < ae) ?
          (let _o0 = ta_reset(g) in
           let _o1 = ta_putc(g, 40) in
           let _o2 = ta_put(g, cur + as, ae - as) in
           let _o3 = ta_putc(g, 32) in
           let _o4 = ta_putc(g, 60) in
           let _o5 = ta_putc(g, 32) in
           let _o6 = ta_putc(g, 48) in
           let _o7 = ta_put(g, sp + 592, 3) in
           let _o8 = ta_putc(g, 45) in
           let _o9 = ta_put(g, cur + as, ae - as) in
           let _o10 = ta_put(g, sp + 600, 3) in
           let _o11 = ta_put(g, cur + as, ae - as) in
           let _o12 = ta_putc(g, 41) in
           wr64le(st, 16, apply_edit(g, 19, i, cp + 1, g_tmp(g) + ((_ta + _o0 + _o1 + _o2 + _o3 + _o4 + _o5 + _o6 + _o7 + _o8 + _o9 + _o10 + _o11 + _o12) & 0), g_tpos(g)))) :
          wr64le(st, 0, i + 1)))))));
/// Rewrite/autofix rule helper: math.
fn r_math(g:int) -> int =
  let len = g_len(g) in (len < 5) ? 0 :
  rd64le(iterate(r_math_step, len, wr64le(wr64le(wr64le(nac_g_scr(g) + 1536, 0, 0), 8, g), 16, 0)), 16);

// Rule 7: len(x) / length(x) -> text_len(x) / ints_len(x)
/// Rewrite/autofix rule helper: len step.
fn r_len_step(st:int, _k:int) -> int =
  (rd64le(st, 16) != 0) ? st :
  (let i = rd64le(st, 0) in let g = rd64le(st, 8) in let len = g_len(g) in
   (i + 4 >= len) ? st :
   (let m = g_mask(g) in let sp = nac_g_sp(g) in let scr = nac_g_scr(g) in
    (i > 0 && nacp18_is_alnum(nac_ub(m, i - 1)) != 0) ? wr64le(st, 0, i + 1) :
    (let kl = (starts_with(m + i, len - i, sp + 504, 6, scr) != 0 && nacp18_is_alnum(nac_ub(m, i + 6)) == 0) ? 6 :
              (starts_with(m + i, len - i, sp + 496, 3, scr) != 0 && nacp18_is_alnum(nac_ub(m, i + 3)) == 0) ? 3 : 0 in
     (kl == 0) ? wr64le(st, 0, i + 1) :
     (let j = nacp18_skip_ws(m, len, i + kl, scr) in
      (j >= len || nac_ub(m, j) != 40) ? wr64le(st, 0, i + 1) :
      (let cp = find_matching(m, len, j, 40, 41, scr) in
       (cp < 0) ? wr64le(st, 0, i + 1) :
       (let ps = scr + 192 in
        let _a0 = wr64le(ps, 0, j + 1) in let _a1 = wr64le(ps, 8, cp) in
        let _ta = trim_span(m, ps, ps + 8, scr + ((_a0 + _a1) & 0)) in
        let as = rd64le(ps + (_ta & 0), 0) in let ae = rd64le(ps + (_ta & 0), 8) in
        (as < ae && nac_is_alpha(nac_ub(m, as)) != 0) ?
          (let _ce = collect_enclosing_env(g, i + (_ta & 0)) in
           let tid = lookup_env_type(g, m + as + (_ce & 0), ae - as) in
           (tid == 1) ? wr64le(st, 16, apply_edit(g, 20, i, i + kl, sp + 464, 8)) :
           (tid == 2) ? wr64le(st, 16, apply_edit(g, 20, i, i + kl, sp + 480, 8)) :
           wr64le(st, 0, i + 1)) :
          wr64le(st, 0, i + 1)))))));
/// Rewrite/autofix rule helper: len.
fn r_len(g:int) -> int =
  let len = g_len(g) in (len < 5) ? 0 :
  rd64le(iterate(r_len_step, len, wr64le(wr64le(wr64le(nac_g_scr(g) + 1536, 0, 0), 8, g), 16, 0)), 16);

// Rule 8: missing trailing semicolon
/// Rewrite/autofix rule helper: miss semi.
fn r_miss_semi(g:int) -> int =
  let len = g_len(g) in let cur = g_cur(g) in let m = g_mask(g) in let sp = nac_g_sp(g) in let scr = nac_g_scr(g) in
  let ps = scr + 192 in
  let _0 = wr64le(ps, 0, 0) in let _1 = wr64le(ps, 8, len) in
  let _t = trim_span(cur, ps, ps + 8, scr + ((_0 + _1) & 0)) in
  let te = rd64le(ps, 8) + (_t & 0) in
  (te > 0 && nac_ub(cur, te - 1) != 59 && nac_ub(cur, te - 1) != 125 &&
   has_fn_decl(m, te, sp, scr) != 0 && contains_bad_stmt_kw(m, te, sp, scr) == 0) ?
    apply_edit(g, 21, te, te, sp + 536, 1) : 0;

// autofix_one_pass: returns 1 changed, 0 done, -1 overflow
/// Run one autofix rewrite pass over the loaded GS source buffer.
fn autofix_one_pass(g:int) -> int =
  let _mk = mask_strings_and_comments(g_cur(g), g_len(g), g_mask(g), nac_g_scr(g)) in
  let r0d = r_collapse_semi(g + (_mk & 0)) in (r0d != 0) ? r0d :
  let r0e = r_slice(g) in (r0e != 0) ? r0e :
  let r1a = r_vis(g) in (r1a != 0) ? r1a :
  let r1 = r_kw(g) in (r1 != 0) ? r1 :
  let r2 = r_op(g) in (r2 != 0) ? r2 :
  let r2b = r_bool(g) in (r2b != 0) ? r2b :
  let r3 = r_type(g) in (r3 != 0) ? r3 :
  let r4 = r_arrow(g) in (r4 != 0) ? r4 :
  let r5 = r_rm_ret(g) in (r5 != 0) ? r5 :
  let r6a = r_brace_if(g) in (r6a != 0) ? r6a :
  let r5b = r_pure_block(g) in (r5b != 0) ? r5b :
  let r6 = r_if_ternary(g) in (r6 != 0) ? r6 :
  let r7c = r_math(g) in (r7c != 0) ? r7c :
  let r7 = r_len(g) in (r7 != 0) ? r7 :
  r_miss_semi(g);

/// Execute one bounded iteration step of the multi-pass autofix loop.
fn autofix_loop_step(st:int, _k:int) -> int =
  (rd64le(st, 8) != 0) ? st :
  (let r = autofix_one_pass(rd64le(st, 0)) in
   (r < 0) ? wr64le(st, 8, 2) :
   ((r == 0) ? wr64le(st, 8, 1) : st));
/// Execute the full autofix loop until convergence or pass limit.
fn nac_run_autofix(g:int, max_passes:int) -> int =
  let _r0 = wr64le(g, 24, 0) in
  let _r1 = wr64le(g, 32, 0) in
  (max_passes <= 0) ? 0 :
  ((rd64le(iterate(autofix_loop_step, max_passes, wr64le(wr64le(nac_g_scr(g) + 3072, 0, g + ((_r0 + _r1) & 0)), 8, 0)), 8) == 2) ? (0 - 1) : 0);


/// Strip one trailing newline byte while formatting a compact error line.
fn ce_strip_nl_step(st:int, _k:int) -> int =
  let i = rd64le(st, 0) in let n = rd64le(st, 8) in
  (i >= n) ? st :
  (let p = rd64le(st, 16) in let c = nac_ub(p, i) in
   let _w = (c == 10 || c == 13) ? nac_wr_b(p, i, 32) : 0 in
   wr64le(st, 0, i + 1) + (_w & 0));
/// Append a NUL-terminated C-string into the compact error formatter buffer.
fn ce_append_cstr(dst:int, cap:int, pos_p:int, s:int, scr:int) -> int =
  let sl = bslice_cstr_len(s, scr) in
  let p = rd64le(pos_p, 0) in
  let cp = (p + sl > cap) ? (cap - p) : sl in
  let _c = (cp > 0) ? (bslice_copy_n(dst + p, 0, s, 0, cp) + (scr & 0)) : 0 in
  wr64le(pos_p, 0, p + cp) + (_c & 0);
/// Format a diagnostic message into a single-line compact error string.
fn format_ce1line(dst:int, fn_s:int, args_s:int, act_s:int, cl_s:int, raw:int, sp:int, scr:int) -> int =
  let pp = scr + 192 in
  let _p0 = wr64le(pp, 0, 0) in
  let _a1 = ce_append_cstr(raw, 512, pp + (_p0 & 0), fn_s, scr) in
  let p1 = rd64le(pp, 0) in
  let _a2 = (p1 < 512) ? (let _w = nac_wr_b(raw, p1, 40) in wr64le(pp, 0, p1 + 1) + (_w & 0)) : 0 in
  let _a3 = ce_append_cstr(raw, 512, pp + ((_a1 + _a2) & 0), args_s, scr) in
  let _a4 = (rd64le(pp, 0) + 5 <= 512) ? (let _c = (bslice_copy_n(raw + rd64le(pp, 0), 0, sp + 1280, 0, 5) + (scr & 0)) in wr64le(pp, 0, rd64le(pp, 0) + 5) + (_c & 0)) : 0 in
  let _a5 = ce_append_cstr(raw, 512, pp + ((_a3 + _a4) & 0), act_s, scr) in
  let _a6 = (rd64le(pp, 0) + 10 <= 512) ? (let _c = (bslice_copy_n(raw + rd64le(pp, 0), 0, sp + 1288, 0, 10) + (scr & 0)) in wr64le(pp, 0, rd64le(pp, 0) + 10) + (_c & 0)) : 0 in
  let _a7 = ce_append_cstr(raw, 512, pp + ((_a5 + _a6) & 0), cl_s, scr) in
  let rlen = rd64le(pp, 0) + (_a7 & 0) in
  let _sn = (rlen > 0) ? iterate(ce_strip_nl_step, rlen, wr64le(wr64le(wr64le(scr, 0, 0), 8, rlen), 16, raw)) : 0 in
  (rlen <= 160) ? (let _c = (bslice_copy_n(dst, 0, raw, 0, rlen) + (scr + (_sn & 0) & 0)) in rlen + (_c & 0)) :
  (let _h = (bslice_copy_n(dst, 0, raw, 0, 96) + (scr + (_sn & 0) & 0)) in
   let _d1 = nac_wr_b(dst, 96, 46) in let _d2 = nac_wr_b(dst, 97, 46) in let _d3 = nac_wr_b(dst, 98, 46) in
   let _t = (bslice_copy_n(dst + 99, 0, raw + (rlen - 61), 0, 61) + (scr & 0)) in
   160 + ((_h + _d1 + _d2 + _d3 + _t) & 0));

effect(read, mmap)
/// Execute one read(2) loop step loading input file bytes.
fn nac_read_all_step(st:int, _i:int) -> int =
  (rd64le(st, 0) != 0) ? st :
  (let got = rd64le(st, 24) in let cap = rd64le(st, 32) in
   (got >= cap) ? wr64le(st, 0, 1) :
   (let r = nac_fx_read(rd64le(st, 8), rd64le(st, 16) + got, cap - got) in
    (r <= 0) ? wr64le(st, 0, (r == 0) ? 1 : 2) : wr64le(st, 24, got + r)));

effect(openat, read, close, fstat, mmap)
/// Read an entire input source file into the authoring core arena buffer.
fn nac_read_input_file(path:int, buf:int, stat_buf:int, len_out:int, scr:int) -> int =
  let is_stdin = (nac_ub(path, 0) == 45 && nac_ub(path, 1) == 0) ? 1 : 0 in
  let fd = (is_stdin != 0) ? 0 : nac_fx_openat(0 - 100, path, 655360, 0) in
  (fd < 0) ? 4 :
  (let fs_bad = (is_stdin != 0) ? 0 :
     ((nac_fx_fstat(fd, stat_buf) != 0) ? 4 :
      (let mode = rd32le(stat_buf, 24) in
       let sz = rd64le(stat_buf, 48) in
       ((mode & 61440) != 32768 || sz < 0) ? 4 :
       ((sz > 65536) ? 5 : 0))) in
   (fs_bad != 0) ? (let _cl = (fd != 0) ? nac_fx_close(fd) : 0 in fs_bad + (_cl & 0)) :
   (let rf = iterate(nac_read_all_step, 1024, wr64le(wr64le(wr64le(wr64le(wr64le(scr, 0, 0), 8, fd), 16, buf), 24, 0), 32, 65536)) in
    let st = rd64le(rf, 0) in let tot = rd64le(rf, 24) in
    let extra = (st == 1 && tot == 65536) ? nac_fx_read(fd, scr + 48, 1) : 0 in
    let _cl = (fd != 0) ? nac_fx_close(fd + (extra & 0)) : 0 in
    (st != 1) ? (4 + (_cl & 0)) :
    (extra > 0) ? (5 + (_cl & 0)) :
    (let _z = nac_wr_b(buf, tot, 0) in let _l = wr64le(len_out, 0, tot) in 0 + ((_cl + _z + _l) & 0))));

/// Emit one recorded autofix edit entry into JSON output.
fn emit_fix_step(st:int, i:int) -> int =
  let fc = rd64le(st, 0) in (i >= fc) ? st :
  (let g = rd64le(st, 8) in let sp = nac_g_sp(g) in
   let fe = g_fixes(g) + i * 288 in
   let kid = rd64le(fe, 0) in
   let _cm = (i > 0) ? nac_out_putc(g, 44) : 0 in
   let _o0 = nac_out_putc(g, 123 + (_cm & 0)) in
   let _o1 = json_emit_kv_str(g, sp + 856, 4, sp + nac_kind_off(kid), nac_kind_len(kid)) in
   let _o2 = nac_out_putc(g, 44) in
   let _o3 = json_emit_kv_i64(g, sp + 864, 6, rd64le(fe, 8)) in
   let _o4 = nac_out_putc(g, 44) in
   let _o5 = json_emit_kv_str(g, sp + 872, 6, fe + 32, rd64le(fe, 16)) in
   let _o6 = nac_out_putc(g, 44) in
   let _o7 = json_emit_kv_str(g, sp + 880, 5, fe + 160, rd64le(fe, 24)) in
   let _o8 = nac_out_putc(g, 44) in
   let _o9 = json_emit_kv_str(g, sp + 888, 11, sp + 2456, 38) in
   let _o10 = nac_out_putc(g, 125) in
   st + ((_o0 + _o1 + _o2 + _o3 + _o4 + _o5 + _o6 + _o7 + _o8 + _o9 + _o10) & 0));

effect(write, mmap)
/// Emit the structured JSON report of applied fixes and diagnostics.
fn run_json_output(g:int, sha:int, err_id:int, af_used:int, elapsed_us:int, det_mode:int) -> int =
  let sp = nac_g_sp(g) in let scr = nac_g_scr(g) in
  let hex = sha + 640 in
  let _sh = nac_sha256_hex(g_cur(g), g_len(g), hex, sha, scr) in
  let _r0 = nacp18_out_reset(g + (_sh & 0)) in
  let _0 = nac_out_putc(g, 123 + (_r0 & 0)) in
  let _1 = json_emit_kv_str(g, sp + 776, 6, sp + 784, 29) in
  let _2 = nac_out_put(g, sp + 1056, 6) in
  let _3 = (err_id != 0) ? nac_out_put(g, sp + 1072, 5) : nac_out_put(g, sp + 1064, 4) in
  let _4 = nac_out_putc(g, 44) in
  let _5 = json_emit_kv_str(g, sp + 816, 5, sp + 824, 7) in
  let _6 = nac_out_putc(g, 44) in
  let _7 = json_emit_kv_str(g, sp + 840, 12, hex, 64) in
  let _8 = (af_used != 0) ?
    (let _a0 = nac_out_put(g, sp + 1080, 23) in
     let fc = g_fixc(g) in
     let _af = (fc > 0) ? iterate(emit_fix_step, fc, wr64le(wr64le(scr + 3200, 0, fc), 8, g + (_a0 & 0))) : 0 in
     let _a1 = nac_out_put(g + ((_a0 + _af) & 0), sp + 1104, 2) in
     let _a2 = json_emit_kv_str(g + (_a1 & 0), sp + 904, 6, g_cur(g), g_len(g)) in
     nac_out_putc(g + (_a2 & 0), 125)) : 0 in
  let _9 = nac_out_put(g, sp + 1112, 16) in
  let _10 = (err_id != 0) ?
    (let _d0 = nac_out_putc(g, 123) in
     let _d1 = json_emit_kv_str(g, sp + 912, 8, sp + 928, 5) in
     let _d2 = nac_out_putc(g, 44) in
     let ec_p = (err_id == 1) ? (sp + 744) : (sp + 760) in
     let ec_l = (err_id == 1) ? 14 : 12 in
     let _d3 = json_emit_kv_str(g, sp + 936, 4, ec_p, ec_l) in
     let _d4 = nac_out_putc(g, 44) in
     let _d5 = json_emit_kv_str(g, sp + 944, 7, sp + 952, 60) in
     nac_out_putc(g, 125 + ((_d0 + _d1 + _d2 + _d3 + _d4 + _d5) & 0))) : 0 in
  let _11 = nac_out_put(g, sp + 1104, 2) in
  let _12 = json_emit_kv_i64(g, sp + 1016, 9, (det_mode != 0) ? 0 : elapsed_us) in
  let _13 = nac_out_putc(g, 125) in
  let _14 = nac_out_putc(g, 10) in
  let _w = nacp18_w_all(1, nacp18_g_out(g), nac_g_opos(g) + ((_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14) & 0), scr) in
  ((err_id != 0) ? 1 : 0) + (_w & 0);

// Selftest (6/6)
/// Check one assertion byte step during self-test verification.
fn t1_check_step(st:int, i:int) -> int =
  let m = rd64le(st, 0) in
  let bad = (i >= 16 && i < 31 && nac_ub(m, i) != 32) ? 1 : ((i >= 33 && nac_ub(m, i) != 32) ? 1 : 0) in
  (bad != 0) ? wr64le(st, 8, 0) : st;
/// Load embedded self-test fixture source bytes into the input buffer.
fn load_test_src(g:int, src_p:int, slen:int) -> int =
  let _c = (bslice_copy_n(g_cur(g), 0, src_p, 0, slen) + (nac_g_scr(g) & 0)) in
  let _z = nac_wr_b(g_cur(g), slen, 0) in
  wr64le(g, 16, slen) + ((_c + _z) & 0);

effect(write, mmap)
/// Run built-in native authoring core self-tests and verify expected fixes.
fn nac_run_selftest(g:int, ce_buf:int, ce_raw:int) -> int =
  let sp = nac_g_sp(g) in let scr = nac_g_scr(g) in
  // T1
  let _t1m = mask_strings_and_comments(sp + 1344, 42, g_mask(g), scr) in
  let t1_ok = rd64le(iterate(t1_check_step, 42, wr64le(wr64le(scr + 3200, 0, g_mask(g) + (_t1m & 0)), 8, 1)), 8) in
  // T2
  let _l2 = load_test_src(g, sp + 1392, 56) in
  let _a2 = nac_run_autofix(g + (_l2 & 0), 40) in
  let t2_ok = (check_residual_error(g + (_a2 & 0)) == 0 && g_fixc(g) >= 2) ? 1 : 0 in
  // T3
  let _l3 = load_test_src(g, sp + 1456, 139) in
  let _a3 = nac_run_autofix(g + (_l3 & 0), 40) in
  let t3_ok = (check_residual_error(g + (_a3 & 0)) == 0) ? 1 : 0 in
  // T4
  let _l4 = load_test_src(g, sp + 1600, 109) in
  let _a4 = nac_run_autofix(g + (_l4 & 0), 40) in
  let t4_ok = (check_residual_error(g + (_a4 & 0)) != 0) ? 1 : 0 in
  // T5
  let _l5 = load_test_src(g, sp + 1712, 69) in
  let _a5 = nac_run_autofix(g + (_l5 & 0), 40) in
  let t5_ok = (check_residual_error(g + (_a5 & 0)) != 0) ? 1 : 0 in
  // T6
  let cel = format_ce1line(ce_buf, sp + 1784, sp + 1800, sp + 1816, sp + 1824, ce_raw, sp, scr) in
  let t6_ok = (cel == 160 && nac_ub(ce_buf, 96) == 46 && nac_ub(ce_buf, 97) == 46 && nac_ub(ce_buf, 98) == 46) ? 1 : 0 in
  let passed = t1_ok + t2_ok + t3_ok + t4_ok + t5_ok + t6_ok in
  let _o0 = nacp18_out_reset(g) in
  let _o1 = nac_out_put(g, sp + 1304, 20) in
  let _o2 = nac_out_put_i64(g, passed) in
  let _o3 = nac_out_putc(g, 47) in
  let _o4 = nac_out_put_i64(g, 6) in
  let _o5 = (passed == 6) ? nac_out_put(g, sp + 1328, 6) : nac_out_put(g, sp + 1336, 6) in
  let _w = nacp18_w_all(1, nacp18_g_out(g), nac_g_opos(g) + ((_o0 + _o1 + _o2 + _o3 + _o4 + _o5) & 0), scr) in
  ((passed == 6) ? 0 : 1) + (_w & 0);

// CLI argument parser state in ast:
//  0: i, 8: argc, 16: sp, 24: scr, 32: selftest, 40: autofix, 48: json, 56: det,
//  64: mask_only, 72: max_passes, 80: input_path, 88: ce_mode, 96: ce_i, 104: err
/// Parse one CLI argument token into the authoring core configuration.
fn nacp18_parse_args_step(st:int, _k:int) -> int =
  (rd64le(st, 104) != 0 || rd64le(st, 32) != 0 || rd64le(st, 88) != 0) ? st :
  (let i = rd64le(st, 0) in let ac = rd64le(st, 8) in
   (i >= ac) ? st :
   (let sp = rd64le(st, 16) in let scr = rd64le(st, 24) in
    let a = cli_argv_ptr(i) in
    (nac_cstr_eq_lit(a, sp + 0, 10, scr) != 0) ?
      wr64le(wr64le(st, 32, 1), 0, i + 1) :
    (nac_cstr_eq_lit(a, sp + 16, 9, scr) != 0) ?
      wr64le(wr64le(st, 40, 1), 0, i + 1) :
    (nac_cstr_eq_lit(a, sp + 32, 6, scr) != 0) ?
      wr64le(wr64le(st, 48, 1), 0, i + 1) :
    (nac_cstr_eq_lit(a, sp + 40, 15, scr) != 0) ?
      wr64le(wr64le(st, 56, 1), 0, i + 1) :
    (nac_cstr_eq_lit(a, sp + 56, 11, scr) != 0) ?
      wr64le(wr64le(st, 64, 1), 0, i + 1) :
    (nac_cstr_eq_lit(a, sp + 72, 12, scr) != 0) ?
      ((i + 1 >= ac || nacp18_parse_u32(cli_argv_ptr(i + 1), st + 72, scr) == 0) ?
        wr64le(st, 104, 3) : wr64le(st, 0, i + 2)) :
    (nac_cstr_eq_lit(a, sp + 88, 9, scr) != 0) ?
      ((i + 4 >= ac) ? wr64le(st, 104, 3) : wr64le(wr64le(st, 88, 1), 96, i)) :
    (nac_ub(a, 0) == 45 && nac_ub(a, 1) != 0) ? wr64le(st, 104, 3) :
    (rd64le(st, 80) != 0) ? wr64le(st, 104, 3) :
      wr64le(wr64le(st, 80, a), 0, i + 1)));

effect(mmap, openat, read, write, close, fstat, clock_gettime, exit_group)
/// Native authoring core CLI entrypoint initializing buffers, parsing flags, and running autofix/selftest.
fn main() -> int =
  let mem = nac_fx_mmap(524288) in
  (mem < 0) ? nac_fx_exit(3) :
  (let g = mem + 424448 in
   let stat_buf = mem + 424704 in
   let t0 = mem + 424960 in
   let t1 = mem + 424992 in
   let sha = mem + 425024 in
   let ce_buf = mem + 426048 in
   let ce_raw = mem + 426304 in
   let scr = mem + 426816 in
   let sp = mem + 430912 in
   let ast = mem + 447296 in
   let _g0 = wr64le(g, 0, mem) in
   let _g1 = wr64le(g, 8, mem + 66048) in
   let _g2 = wr64le(g, 16, 0) in
   let _g3 = wr64le(g, 24, 0) in
   let _g4 = wr64le(g, 32, 0) in
   let _g5 = wr64le(g, 40, 0) in
   let _g6 = wr64le(g, 48, mem + 132096) in
   let _g7 = wr64le(g, 56, mem + 198144) in
   let _g8 = wr64le(g, 64, mem + 264192) in
   let _g9 = wr64le(g, 72, 0) in
   let _g10 = wr64le(g, 80, 131072) in
   let _g11 = wr64le(g, 88, mem + 403456) in
   let _g12 = wr64le(g, 96, mem + 421888) in
   let _g13 = wr64le(g, 104, scr) in
   let _g14 = wr64le(g, 112, sp) in
   let _g15 = wr64le(g, 120, 0) in
   let _is = nacp18_init_strings(sp) in
   let ac = cli_argc() in
   let _a0 = wr64le(ast, 0, 1) in let _a1 = wr64le(ast, 8, ac) in
   let _a2 = wr64le(ast, 16, sp) in let _a3 = wr64le(ast, 24, scr) in
   let _a4 = wr64le(ast, 32, 0) in let _a5 = wr64le(ast, 40, 0) in
   let _a6 = wr64le(ast, 48, 0) in let _a7 = wr64le(ast, 56, 0) in
   let _a8 = wr64le(ast, 64, 0) in let _a9 = wr64le(ast, 72, 40) in
   let _a10 = wr64le(ast, 80, 0) in let _a11 = wr64le(ast, 88, 0) in
   let _a12 = wr64le(ast, 96, 0) in let _a13 = wr64le(ast, 104, 0) in
   let gd = _g0 + _g1 + _g2 + _g3 + _g4 + _g5 + _g6 + _g7 + _g8 + _g9 + _g10 + _g11 + _g12 + _g13 + _g14 + _g15 + _is in
   let ad = _a0 + _a1 + _a2 + _a3 + _a4 + _a5 + _a6 + _a7 + _a8 + _a9 + _a10 + _a11 + _a12 + _a13 in
   let af = (ac > 1) ? iterate(nacp18_parse_args_step, ac, ast + ((gd + ad) & 0)) : (ast + ((gd + ad) & 0)) in
   (rd64le(af, 104) != 0) ? nac_fx_exit(rd64le(af, 104)) :
   (rd64le(af, 32) != 0) ? nac_fx_exit(nac_run_selftest(g, ce_buf, ce_raw)) :
   (rd64le(af, 88) != 0) ?
     (let ci = rd64le(af, 96) in
      let cel = format_ce1line(ce_buf, cli_argv_ptr(ci + 1), cli_argv_ptr(ci + 2), cli_argv_ptr(ci + 3), cli_argv_ptr(ci + 4), ce_raw, sp, scr) in
      let _cw = (rd64le(af, 48) != 0) ?
        (let _r0 = nacp18_out_reset(g) in
         let _0 = nac_out_put(g, sp + 1136, 133) in
         let _1 = json_emit_kv_str(g, sp + 1032, 20, ce_buf, cel) in
         let _2 = nac_out_put(g, sp + 1272, 4) in
         nacp18_w_all(1, nacp18_g_out(g), nac_g_opos(g) + ((_r0 + _0 + _1 + _2) & 0), scr)) :
        (let _w1 = nacp18_w_all(1, ce_buf, cel, scr) in
         let _nl = nac_wr_b(scr + 300, 0, 10) in
         nacp18_w_all(1, scr + 300 + ((_w1 + _nl) & 0), 1, scr)) in
      nac_fx_exit(2 + (_cw & 0))) :
   (let in_path = rd64le(af, 80) in
    (in_path == 0) ? nac_fx_exit(3) :
    (let _ct0 = nac_fx_clock_gettime(1, t0) in
     let rrc = nac_read_input_file(in_path, g_cur(g), stat_buf, g + 16, scr + (_ct0 & 0)) in
     (rrc != 0) ? nac_fx_exit(rrc) :
     (rd64le(af, 64) != 0) ?
       (let _mk = mask_strings_and_comments(g_cur(g), g_len(g), g_mask(g), scr) in
        let _w = nacp18_w_all(1, g_mask(g) + (_mk & 0), g_len(g), scr) in
        nac_fx_exit(0 + (_w & 0))) :
     (let af_used = rd64le(af, 40) in
      let af_rc = (af_used != 0) ? nac_run_autofix(g, rd64le(af, 72)) : 0 in
      (af_rc < 0) ? nac_fx_exit(5) :
      (let err_id = check_residual_error(g) in
       let _ct1 = nac_fx_clock_gettime(1, t1 + (err_id & 0)) in
       let elapsed_us = (rd64le(t1, 0) - rd64le(t0, 0)) * 1000000 + (rd64le(t1, 8) - rd64le(t0, 8)) / 1000 + (_ct1 & 0) in
       (rd64le(af, 48) != 0) ?
         nac_fx_exit(run_json_output(g, sha, err_id, af_used, elapsed_us, rd64le(af, 56))) :
         (let _w = nacp18_w_all(1, g_cur(g), g_len(g), scr) in
          nac_fx_exit(((err_id != 0) ? 1 : 0) + (_w & 0))))))));
