// Pure-GS zero-libc replacement for selfhost-pure-gs/gates/native-authoring-kernel-v2/gs_native_wp_repair_core.c
// Built with: gs_driver_p3.elf --det-compile gs_native_wp_repair_core_pure.gs gs_native_wp_repair_core.elf --cli --no-isolate --regions 0 --scalars 0

fn ub(p:int, i:int) -> int = buf_byte(p, i) & 255;
fn wr_b(b:int, off:int, v:int) -> int =
  let rc = buf_set_byte(b, off, v & 255) in (rc >= 0) ? b : b;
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

// AST opcodes (exact match to C enum)
// 1=INT 2=BOOL 3=STR 4=VAR 5=LET 6=NEG 7=NOT 8=ADD 9=SUB 10=MUL
// 11=EQ 12=NE 13=LT 14=LE 15=GT 16=GE 17=AND 18=OR 19=IF 20=CALL
// Modes: 0=AUTO 1=CALLEE 2=ENSURES 3=BOTH

// G struct (base = mem + 1530112)
//   0: src_in (66048)
//   8: src_work_a (66048)
//  16: src_work_b (66048)
//  24: out_src (66048)
//  32: out_buf (131072)
//  40: opos
//  48: pool (65536)
//  56: pool_pos
//  64: sp (static string pool, 8192)
//  72: nodes (4096 * 192)
//  80: node_count
//  88: fns (64 * 1792)
//  96: fn_count
// 104: calls (64 * 288)
// 112: call_count
// 120: guards (64 * 640)
// 128: guard_count
// 136: pruned (64 * 640)
// 144: pruned_count
// 152: filter_fns (64 * 64)
// 160: filter_count
// 168: topo_order (64 * 8)
// 176: topo_count
// 184: topo_vis (64 * 8)
// 192: eff_reqs (64 * 32 * 8)
// 200: eff_req_cnt (64 * 8)
// 208: atoms (64 * 384)
// 216: atom_lens (64 * 8)
// 224: atom_cnt
// 232: atom_asts (64 * 8)
// 240: parse_error
// 248: mode_used
// 256: scr (4096)
// 264: stk (262144) — shared stack arena for iterative passes
// 272: work (65536) — render_tmp/rbuf/nbuf/tbuf/cbuf/ba/bb/subst/etc.
// 280: sha (1024)
// 288: hex (128)
// 296: stat (256)
// 304: t0 (32)
// 312: t1 (32)

fn g_src_in(g:int) -> int = rd64le(g, 0);
fn g_work_a(g:int) -> int = rd64le(g, 8);
fn g_work_b(g:int) -> int = rd64le(g, 16);
fn g_out_src(g:int) -> int = rd64le(g, 24);
fn g_out(g:int) -> int = rd64le(g, 32);
fn g_opos(g:int) -> int = rd64le(g, 40);
fn g_pool(g:int) -> int = rd64le(g, 48);
fn g_pool_pos(g:int) -> int = rd64le(g, 56);
fn g_sp(g:int) -> int = rd64le(g, 64);
fn g_nodes(g:int) -> int = rd64le(g, 72);
fn g_node_cnt(g:int) -> int = rd64le(g, 80);
fn g_fns(g:int) -> int = rd64le(g, 88);
fn g_fn_cnt(g:int) -> int = rd64le(g, 96);
fn g_calls(g:int) -> int = rd64le(g, 104);
fn g_call_cnt(g:int) -> int = rd64le(g, 112);
fn g_guards(g:int) -> int = rd64le(g, 120);
fn g_guard_cnt(g:int) -> int = rd64le(g, 128);
fn g_pruned(g:int) -> int = rd64le(g, 136);
fn g_pruned_cnt(g:int) -> int = rd64le(g, 144);
fn g_filters(g:int) -> int = rd64le(g, 152);
fn g_filter_cnt(g:int) -> int = rd64le(g, 160);
fn g_topo_ord(g:int) -> int = rd64le(g, 168);
fn g_topo_cnt(g:int) -> int = rd64le(g, 176);
fn g_topo_vis(g:int) -> int = rd64le(g, 184);
fn g_eff_reqs(g:int) -> int = rd64le(g, 192);
fn g_eff_req_cnt(g:int) -> int = rd64le(g, 200);
fn g_atoms(g:int) -> int = rd64le(g, 208);
fn g_atom_lens(g:int) -> int = rd64le(g, 216);
fn g_atom_cnt(g:int) -> int = rd64le(g, 224);
fn g_atom_asts(g:int) -> int = rd64le(g, 232);
fn g_parse_err(g:int) -> int = rd64le(g, 240);
fn g_mode_used(g:int) -> int = rd64le(g, 248);
fn g_scr(g:int) -> int = rd64le(g, 256);
fn g_stk(g:int) -> int = rd64le(g, 264);
fn g_work(g:int) -> int = rd64le(g, 272);
fn g_sha(g:int) -> int = rd64le(g, 280);
fn g_hex(g:int) -> int = rd64le(g, 288);
fn g_stat(g:int) -> int = rd64le(g, 296);
fn g_t0(g:int) -> int = rd64le(g, 304);
fn g_t1(g:int) -> int = rd64le(g, 312);

// Node / Fn / Call / Guard pointer helpers
fn nd_p(g:int, id:int) -> int = g_nodes(g) + id * 192;
fn nd_op(g:int, id:int) -> int = rd64le(nd_p(g, id), 0);
fn nd_na(g:int, id:int) -> int = rd64le(nd_p(g, id), 8);
fn nd_bv(g:int, id:int) -> int = rd64le(nd_p(g, id), 16);
fn nd_iv(g:int, id:int) -> int = rd64le(nd_p(g, id), 24);
fn nd_so(g:int, id:int) -> int = rd64le(nd_p(g, id), 32);
fn nd_sl(g:int, id:int) -> int = rd64le(nd_p(g, id), 40);
fn nd_a(g:int, id:int, i:int) -> int = rd64le(nd_p(g, id), 48 + i * 8);

fn fn_p(g:int, i:int) -> int = g_fns(g) + i * 1792;
fn cs_p(g:int, i:int) -> int = g_calls(g) + i * 288;
fn gd_p(g:int, i:int) -> int = g_guards(g) + i * 640;
fn pr_p(g:int, i:int) -> int = g_pruned(g) + i * 640;

// Work sub-buffers (base = g_work(g))
//     0: render_tmp (512)
//   512: rbuf (512)
//  1024: nbuf (512)
//  1536: tbuf (512)
//  2048: cbuf (512)
//  2560: ba (512)
//  3072: bb (512)
//  3584: orig (128)
//  3712: la (128)
//  3840: lb (128)
//  3968: ident_buf (128)
//  4096: indent_buf (64)
//  4160: ctx_arr (1024) — 128 i64
//  5184: conj_arr (256) — 32 i64
//  5440: parts_arr (512) — 64 i64
//  5952: gidxs_arr (512) — 64 i64
//  6464: sm_names (1024) — 16 * 8 ptrs
//  6592: sm_lens (128) — 16 * 8
//  6720: sm_vals (128) — 16 * 8
//  6848: res_name (64)
//  6912: p2_arr (128) — 16 * 8
//  7040: local_calls (64 * 288 = 18432)
// 25472: render_stk (16384)
// 41856: simpl_stk (16384) — separate from g_stk so callers using g_stk never collide!

// ---------- Static strings ----------
fn ws_selftest(p:int) -> int =
  let _w0 = wr64le(p, 0, 7310580710873705773) in
  let _w1 = wr_b(p, 8, 115) in
  let _w2 = wr_b(p, 9, 116) in
  let _w3 = wr_b(p, 10, 0) in
  0 + ((_w0 + _w1 + _w2 + _w3) & 0);
fn ws_mode(p:int) -> int =
  let _w0 = wr_b(p, 16, 45) in
  let _w1 = wr_b(p, 17, 45) in
  let _w2 = wr_b(p, 18, 109) in
  let _w3 = wr_b(p, 19, 111) in
  let _w4 = wr_b(p, 20, 100) in
  let _w5 = wr_b(p, 21, 101) in
  let _w6 = wr_b(p, 22, 0) in
  0 + ((_w0 + _w1 + _w2 + _w3 + _w4 + _w5 + _w6) & 0);
fn ws_fn_flag(p:int) -> int =
  let _w0 = wr_b(p, 24, 45) in
  let _w1 = wr_b(p, 25, 45) in
  let _w2 = wr_b(p, 26, 102) in
  let _w3 = wr_b(p, 27, 110) in
  let _w4 = wr_b(p, 28, 0) in
  0 + ((_w0 + _w1 + _w2 + _w3 + _w4) & 0);
fn ws_no_prune(p:int) -> int =
  let _w0 = wr64le(p, 32, 8462949990227914029) in
  let _w1 = wr_b(p, 40, 110) in
  let _w2 = wr_b(p, 41, 101) in
  let _w3 = wr_b(p, 42, 0) in
  0 + ((_w0 + _w1 + _w2 + _w3) & 0);
fn ws_emit_source(p:int) -> int =
  let _w0 = wr64le(p, 48, 8299417684469427501) in
  let _w1 = wr_b(p, 56, 111) in
  let _w2 = wr_b(p, 57, 117) in
  let _w3 = wr_b(p, 58, 114) in
  let _w4 = wr_b(p, 59, 99) in
  let _w5 = wr_b(p, 60, 101) in
  let _w6 = wr_b(p, 61, 0) in
  0 + ((_w0 + _w1 + _w2 + _w3 + _w4 + _w5 + _w6) & 0);
fn ws_json_flag(p:int) -> int =
  let _w0 = wr_b(p, 64, 45) in
  let _w1 = wr_b(p, 65, 45) in
  let _w2 = wr_b(p, 66, 106) in
  let _w3 = wr_b(p, 67, 115) in
  let _w4 = wr_b(p, 68, 111) in
  let _w5 = wr_b(p, 69, 110) in
  let _w6 = wr_b(p, 70, 0) in
  0 + ((_w0 + _w1 + _w2 + _w3 + _w4 + _w5 + _w6) & 0);
fn ws_auto(p:int) -> int =
  let _w0 = wr_b(p, 72, 97) in
  let _w1 = wr_b(p, 73, 117) in
  let _w2 = wr_b(p, 74, 116) in
  let _w3 = wr_b(p, 75, 111) in
  let _w4 = wr_b(p, 76, 0) in
  0 + ((_w0 + _w1 + _w2 + _w3 + _w4) & 0);
fn ws_callee(p:int) -> int =
  let _w0 = wr_b(p, 80, 99) in
  let _w1 = wr_b(p, 81, 97) in
  let _w2 = wr_b(p, 82, 108) in
  let _w3 = wr_b(p, 83, 108) in
  let _w4 = wr_b(p, 84, 101) in
  let _w5 = wr_b(p, 85, 101) in
  let _w6 = wr_b(p, 86, 0) in
  0 + ((_w0 + _w1 + _w2 + _w3 + _w4 + _w5 + _w6) & 0);
fn ws_ensures(p:int) -> int =
  let _w0 = wr64le(p, 88, 32481164592901733) in
  0 + ((_w0) & 0);
fn ws_both(p:int) -> int =
  let _w0 = wr_b(p, 96, 98) in
  let _w1 = wr_b(p, 97, 111) in
  let _w2 = wr_b(p, 98, 116) in
  let _w3 = wr_b(p, 99, 104) in
  let _w4 = wr_b(p, 100, 0) in
  0 + ((_w0 + _w1 + _w2 + _w3 + _w4) & 0);
fn ws_fn_kw(p:int) -> int =
  let _w0 = wr_b(p, 104, 102) in
  let _w1 = wr_b(p, 105, 110) in
  let _w2 = wr_b(p, 106, 0) in
  0 + ((_w0 + _w1 + _w2) & 0);
fn ws_true_kw(p:int) -> int =
  let _w0 = wr_b(p, 112, 116) in
  let _w1 = wr_b(p, 113, 114) in
  let _w2 = wr_b(p, 114, 117) in
  let _w3 = wr_b(p, 115, 101) in
  let _w4 = wr_b(p, 116, 0) in
  0 + ((_w0 + _w1 + _w2 + _w3 + _w4) & 0);
fn ws_false_kw(p:int) -> int =
  let _w0 = wr_b(p, 120, 102) in
  let _w1 = wr_b(p, 121, 97) in
  let _w2 = wr_b(p, 122, 108) in
  let _w3 = wr_b(p, 123, 115) in
  let _w4 = wr_b(p, 124, 101) in
  let _w5 = wr_b(p, 125, 0) in
  0 + ((_w0 + _w1 + _w2 + _w3 + _w4 + _w5) & 0);
fn ws_if_kw(p:int) -> int =
  let _w0 = wr_b(p, 128, 105) in
  let _w1 = wr_b(p, 129, 102) in
  let _w2 = wr_b(p, 130, 0) in
  0 + ((_w0 + _w1 + _w2) & 0);
fn ws_then_kw(p:int) -> int =
  let _w0 = wr_b(p, 136, 116) in
  let _w1 = wr_b(p, 137, 104) in
  let _w2 = wr_b(p, 138, 101) in
  let _w3 = wr_b(p, 139, 110) in
  let _w4 = wr_b(p, 140, 0) in
  0 + ((_w0 + _w1 + _w2 + _w3 + _w4) & 0);
fn ws_else_kw(p:int) -> int =
  let _w0 = wr_b(p, 144, 101) in
  let _w1 = wr_b(p, 145, 108) in
  let _w2 = wr_b(p, 146, 115) in
  let _w3 = wr_b(p, 147, 101) in
  let _w4 = wr_b(p, 148, 0) in
  0 + ((_w0 + _w1 + _w2 + _w3 + _w4) & 0);
fn ws_let_kw(p:int) -> int =
  let _w0 = wr_b(p, 152, 108) in
  let _w1 = wr_b(p, 153, 101) in
  let _w2 = wr_b(p, 154, 116) in
  let _w3 = wr_b(p, 155, 0) in
  0 + ((_w0 + _w1 + _w2 + _w3) & 0);
fn ws_in_kw(p:int) -> int =
  let _w0 = wr_b(p, 160, 105) in
  let _w1 = wr_b(p, 161, 110) in
  let _w2 = wr_b(p, 162, 0) in
  0 + ((_w0 + _w1 + _w2) & 0);
fn ws_requires_kw(p:int) -> int =
  let _w0 = wr64le(p, 168, 8315178084276987250) in
  let _w1 = wr_b(p, 176, 0) in
  0 + ((_w0 + _w1) & 0);
fn ws_ensures_kw(p:int) -> int =
  let _w0 = wr64le(p, 184, 32481164592901733) in
  0 + ((_w0) & 0);
fn ws_result_kw(p:int) -> int =
  let _w0 = wr_b(p, 192, 114) in
  let _w1 = wr_b(p, 193, 101) in
  let _w2 = wr_b(p, 194, 115) in
  let _w3 = wr_b(p, 195, 117) in
  let _w4 = wr_b(p, 196, 108) in
  let _w5 = wr_b(p, 197, 116) in
  let _w6 = wr_b(p, 198, 0) in
  0 + ((_w0 + _w1 + _w2 + _w3 + _w4 + _w5 + _w6) & 0);
fn ws_lparen(p:int) -> int =
  let _w0 = wr_b(p, 200, 40) in
  let _w1 = wr_b(p, 201, 0) in
  0 + ((_w0 + _w1) & 0);
fn ws_rparen(p:int) -> int =
  let _w0 = wr_b(p, 208, 41) in
  let _w1 = wr_b(p, 209, 0) in
  0 + ((_w0 + _w1) & 0);
fn ws_comma(p:int) -> int =
  let _w0 = wr_b(p, 216, 44) in
  let _w1 = wr_b(p, 217, 0) in
  0 + ((_w0 + _w1) & 0);
fn ws_colon(p:int) -> int =
  let _w0 = wr_b(p, 224, 58) in
  let _w1 = wr_b(p, 225, 0) in
  0 + ((_w0 + _w1) & 0);
fn ws_semi(p:int) -> int =
  let _w0 = wr_b(p, 232, 59) in
  let _w1 = wr_b(p, 233, 0) in
  0 + ((_w0 + _w1) & 0);
fn ws_eq(p:int) -> int =
  let _w0 = wr_b(p, 240, 61) in
  let _w1 = wr_b(p, 241, 0) in
  0 + ((_w0 + _w1) & 0);
fn ws_qmark(p:int) -> int =
  let _w0 = wr_b(p, 248, 63) in
  let _w1 = wr_b(p, 249, 0) in
  0 + ((_w0 + _w1) & 0);
fn ws_arrow(p:int) -> int =
  let _w0 = wr_b(p, 256, 45) in
  let _w1 = wr_b(p, 257, 62) in
  let _w2 = wr_b(p, 258, 0) in
  0 + ((_w0 + _w1 + _w2) & 0);
fn ws_plus(p:int) -> int =
  let _w0 = wr_b(p, 264, 43) in
  let _w1 = wr_b(p, 265, 0) in
  0 + ((_w0 + _w1) & 0);
fn ws_minus(p:int) -> int =
  let _w0 = wr_b(p, 272, 45) in
  let _w1 = wr_b(p, 273, 0) in
  0 + ((_w0 + _w1) & 0);
fn ws_star(p:int) -> int =
  let _w0 = wr_b(p, 280, 42) in
  let _w1 = wr_b(p, 281, 0) in
  0 + ((_w0 + _w1) & 0);
fn ws_eqeq(p:int) -> int =
  let _w0 = wr_b(p, 288, 61) in
  let _w1 = wr_b(p, 289, 61) in
  let _w2 = wr_b(p, 290, 0) in
  0 + ((_w0 + _w1 + _w2) & 0);
fn ws_ne(p:int) -> int =
  let _w0 = wr_b(p, 296, 33) in
  let _w1 = wr_b(p, 297, 61) in
  let _w2 = wr_b(p, 298, 0) in
  0 + ((_w0 + _w1 + _w2) & 0);
fn ws_lt(p:int) -> int =
  let _w0 = wr_b(p, 304, 60) in
  let _w1 = wr_b(p, 305, 0) in
  0 + ((_w0 + _w1) & 0);
fn ws_le(p:int) -> int =
  let _w0 = wr_b(p, 312, 60) in
  let _w1 = wr_b(p, 313, 61) in
  let _w2 = wr_b(p, 314, 0) in
  0 + ((_w0 + _w1 + _w2) & 0);
fn ws_gt(p:int) -> int =
  let _w0 = wr_b(p, 320, 62) in
  let _w1 = wr_b(p, 321, 0) in
  0 + ((_w0 + _w1) & 0);
fn ws_ge(p:int) -> int =
  let _w0 = wr_b(p, 328, 62) in
  let _w1 = wr_b(p, 329, 61) in
  let _w2 = wr_b(p, 330, 0) in
  0 + ((_w0 + _w1 + _w2) & 0);
fn ws_and(p:int) -> int =
  let _w0 = wr_b(p, 336, 38) in
  let _w1 = wr_b(p, 337, 38) in
  let _w2 = wr_b(p, 338, 0) in
  0 + ((_w0 + _w1 + _w2) & 0);
fn ws_or(p:int) -> int =
  let _w0 = wr_b(p, 344, 124) in
  let _w1 = wr_b(p, 345, 124) in
  let _w2 = wr_b(p, 346, 0) in
  0 + ((_w0 + _w1 + _w2) & 0);
fn ws_sp_q_sp(p:int) -> int =
  let _w0 = wr_b(p, 352, 32) in
  let _w1 = wr_b(p, 353, 63) in
  let _w2 = wr_b(p, 354, 32) in
  let _w3 = wr_b(p, 355, 0) in
  0 + ((_w0 + _w1 + _w2 + _w3) & 0);
fn ws_sp_c_sp(p:int) -> int =
  let _w0 = wr_b(p, 360, 32) in
  let _w1 = wr_b(p, 361, 58) in
  let _w2 = wr_b(p, 362, 32) in
  let _w3 = wr_b(p, 363, 0) in
  0 + ((_w0 + _w1 + _w2 + _w3) & 0);
fn ws_sp_eq_sp(p:int) -> int =
  let _w0 = wr_b(p, 368, 32) in
  let _w1 = wr_b(p, 369, 61) in
  let _w2 = wr_b(p, 370, 32) in
  let _w3 = wr_b(p, 371, 0) in
  0 + ((_w0 + _w1 + _w2 + _w3) & 0);
fn ws_sp_in_sp(p:int) -> int =
  let _w0 = wr_b(p, 376, 32) in
  let _w1 = wr_b(p, 377, 105) in
  let _w2 = wr_b(p, 378, 110) in
  let _w3 = wr_b(p, 379, 32) in
  let _w4 = wr_b(p, 380, 0) in
  0 + ((_w0 + _w1 + _w2 + _w3 + _w4) & 0);
fn ws_let_sp(p:int) -> int =
  let _w0 = wr_b(p, 384, 108) in
  let _w1 = wr_b(p, 385, 101) in
  let _w2 = wr_b(p, 386, 116) in
  let _w3 = wr_b(p, 387, 32) in
  let _w4 = wr_b(p, 388, 0) in
  0 + ((_w0 + _w1 + _w2 + _w3 + _w4) & 0);
fn ws_comma_sp(p:int) -> int =
  let _w0 = wr_b(p, 392, 44) in
  let _w1 = wr_b(p, 393, 32) in
  let _w2 = wr_b(p, 394, 0) in
  0 + ((_w0 + _w1 + _w2) & 0);
fn ws_sp_ge_sp(p:int) -> int =
  let _w0 = wr_b(p, 400, 32) in
  let _w1 = wr_b(p, 401, 62) in
  let _w2 = wr_b(p, 402, 61) in
  let _w3 = wr_b(p, 403, 32) in
  let _w4 = wr_b(p, 404, 0) in
  0 + ((_w0 + _w1 + _w2 + _w3 + _w4) & 0);
fn ws_sp_gt_sp(p:int) -> int =
  let _w0 = wr_b(p, 408, 32) in
  let _w1 = wr_b(p, 409, 62) in
  let _w2 = wr_b(p, 410, 32) in
  let _w3 = wr_b(p, 411, 0) in
  0 + ((_w0 + _w1 + _w2 + _w3) & 0);
fn ws_req_sp(p:int) -> int =
  let _w0 = wr64le(p, 416, 8315178084276987250) in
  let _w1 = wr_b(p, 424, 32) in
  let _w2 = wr_b(p, 425, 0) in
  0 + ((_w0 + _w1 + _w2) & 0);
fn ws_sp_req_sp(p:int) -> int =
  let _w0 = wr64le(p, 432, 7310021098310300192) in
  let _w1 = wr_b(p, 440, 115) in
  let _w2 = wr_b(p, 441, 32) in
  let _w3 = wr_b(p, 442, 0) in
  0 + ((_w0 + _w1 + _w2 + _w3) & 0);
fn ws_callee_pfx(p:int) -> int =
  let _w0 = wr64le(p, 448, 16437034934362467) in
  0 + ((_w0) & 0);
fn ws_ensures_wp(p:int) -> int =
  let _w0 = wr64le(p, 456, 3275072896299658853) in
  let _w1 = wr_b(p, 464, 119) in
  let _w2 = wr_b(p, 465, 112) in
  let _w3 = wr_b(p, 466, 0) in
  0 + ((_w0 + _w1 + _w2 + _w3) & 0);
fn ws_m_callee(p:int) -> int =
  let _w0 = wr64le(p, 472, 8030604722185727593) in
  let _w1 = wr64le(p, 480, 3273098173415187811) in
  let _w2 = wr64le(p, 488, 8083228392485052771) in
  let _w3 = wr64le(p, 496, 8388346206432224626) in
  let _w4 = wr_b(p, 504, 105) in
  let _w5 = wr_b(p, 505, 111) in
  let _w6 = wr_b(p, 506, 110) in
  let _w7 = wr_b(p, 507, 45) in
  let _w8 = wr_b(p, 508, 119) in
  let _w9 = wr_b(p, 509, 112) in
  let _w10 = wr_b(p, 510, 0) in
  0 + ((_w0 + _w1 + _w2 + _w3 + _w4 + _w5 + _w6 + _w7 + _w8 + _w9 + _w10) & 0);
fn ws_m_ensures(p:int) -> int =
  let _w0 = wr64le(p, 512, 8317990377054434672) in
  let _w1 = wr64le(p, 520, 7598814351351309172) in
  let _w2 = wr64le(p, 528, 8459780386097819247) in
  let _w3 = wr64le(p, 536, 8389776691427570273) in
  let _w4 = wr_b(p, 544, 104) in
  let _w5 = wr_b(p, 545, 101) in
  let _w6 = wr_b(p, 546, 115) in
  let _w7 = wr_b(p, 547, 105) in
  let _w8 = wr_b(p, 548, 115) in
  let _w9 = wr_b(p, 549, 0) in
  0 + ((_w0 + _w1 + _w2 + _w3 + _w4 + _w5 + _w6 + _w7 + _w8 + _w9) & 0);
fn ws_m_both(p:int) -> int =
  let _w0 = wr64le(p, 552, 8030604722185727593) in
  let _w1 = wr64le(p, 560, 3273098173415187811) in
  let _w2 = wr64le(p, 568, 8391173058309942881) in
  let _w3 = wr64le(p, 576, 8028075806769966947) in
  let _w4 = wr_b(p, 584, 110) in
  let _w5 = wr_b(p, 585, 45) in
  let _w6 = wr_b(p, 586, 119) in
  let _w7 = wr_b(p, 587, 112) in
  let _w8 = wr_b(p, 588, 0) in
  0 + ((_w0 + _w1 + _w2 + _w3 + _w4 + _w5 + _w6 + _w7 + _w8) & 0);
fn ws_schema_k(p:int) -> int =
  let _w0 = wr_b(p, 592, 115) in
  let _w1 = wr_b(p, 593, 99) in
  let _w2 = wr_b(p, 594, 104) in
  let _w3 = wr_b(p, 595, 101) in
  let _w4 = wr_b(p, 596, 109) in
  let _w5 = wr_b(p, 597, 97) in
  let _w6 = wr_b(p, 598, 0) in
  0 + ((_w0 + _w1 + _w2 + _w3 + _w4 + _w5 + _w6) & 0);
fn ws_schema_v(p:int) -> int =
  let _w0 = wr64le(p, 600, 3415246321998459751) in
  let _w1 = wr64le(p, 608, 8587631623715185006) in
  let _w2 = wr64le(p, 616, 8244227728244616560) in
  let _w3 = wr_b(p, 624, 45) in
  let _w4 = wr_b(p, 625, 118) in
  let _w5 = wr_b(p, 626, 50) in
  let _w6 = wr_b(p, 627, 0) in
  0 + ((_w0 + _w1 + _w2 + _w3 + _w4 + _w5 + _w6) & 0);
fn ws_status_k(p:int) -> int =
  let _w0 = wr_b(p, 632, 115) in
  let _w1 = wr_b(p, 633, 116) in
  let _w2 = wr_b(p, 634, 97) in
  let _w3 = wr_b(p, 635, 116) in
  let _w4 = wr_b(p, 636, 117) in
  let _w5 = wr_b(p, 637, 115) in
  let _w6 = wr_b(p, 638, 0) in
  0 + ((_w0 + _w1 + _w2 + _w3 + _w4 + _w5 + _w6) & 0);
fn ws_st_repaired(p:int) -> int =
  let _w0 = wr64le(p, 640, 7234314173372458354) in
  let _w1 = wr_b(p, 648, 0) in
  0 + ((_w0 + _w1) & 0);
fn ws_st_parse_err(p:int) -> int =
  let _w0 = wr64le(p, 656, 8243099582304772464) in
  let _w1 = wr_b(p, 664, 114) in
  let _w2 = wr_b(p, 665, 111) in
  let _w3 = wr_b(p, 666, 114) in
  let _w4 = wr_b(p, 667, 0) in
  0 + ((_w0 + _w1 + _w2 + _w3 + _w4) & 0);
fn ws_st_unrepaired(p:int) -> int =
  let _w0 = wr64le(p, 672, 8244227728244633205) in
  let _w1 = wr_b(p, 680, 101) in
  let _w2 = wr_b(p, 681, 100) in
  let _w3 = wr_b(p, 682, 0) in
  0 + ((_w0 + _w1 + _w2 + _w3) & 0);
fn ws_strat_k(p:int) -> int =
  let _w0 = wr64le(p, 688, 8748072351715980403) in
  let _w1 = wr_b(p, 696, 0) in
  0 + ((_w0 + _w1) & 0);
fn ws_strat_v(p:int) -> int =
  let _w0 = wr64le(p, 704, 3274247965957584240) in
  let _w1 = wr64le(p, 712, 7594316296341516912) in
  let _w2 = wr64le(p, 720, 7960520455317580148) in
  let _w3 = wr_b(p, 728, 116) in
  let _w4 = wr_b(p, 729, 104) in
  let _w5 = wr_b(p, 730, 101) in
  let _w6 = wr_b(p, 731, 115) in
  let _w7 = wr_b(p, 732, 105) in
  let _w8 = wr_b(p, 733, 115) in
  let _w9 = wr_b(p, 734, 0) in
  0 + ((_w0 + _w1 + _w2 + _w3 + _w4 + _w5 + _w6 + _w7 + _w8 + _w9) & 0);
fn ws_method_k(p:int) -> int =
  let _w0 = wr_b(p, 736, 109) in
  let _w1 = wr_b(p, 737, 101) in
  let _w2 = wr_b(p, 738, 116) in
  let _w3 = wr_b(p, 739, 104) in
  let _w4 = wr_b(p, 740, 111) in
  let _w5 = wr_b(p, 741, 100) in
  let _w6 = wr_b(p, 742, 0) in
  0 + ((_w0 + _w1 + _w2 + _w3 + _w4 + _w5 + _w6) & 0);
fn ws_hash_k(p:int) -> int =
  let _w0 = wr64le(p, 744, 7163384699739268467) in
  let _w1 = wr_b(p, 752, 72) in
  let _w2 = wr_b(p, 753, 97) in
  let _w3 = wr_b(p, 754, 115) in
  let _w4 = wr_b(p, 755, 104) in
  let _w5 = wr_b(p, 756, 0) in
  0 + ((_w0 + _w1 + _w2 + _w3 + _w4 + _w5) & 0);
fn ws_elapsed_k(p:int) -> int =
  let _w0 = wr64le(p, 760, 6153154537376017509) in
  let _w1 = wr_b(p, 768, 115) in
  let _w2 = wr_b(p, 769, 0) in
  0 + ((_w0 + _w1 + _w2) & 0);
fn ws_fnparsed_k(p:int) -> int =
  let _w0 = wr64le(p, 776, 7957695015192261990) in
  let _w1 = wr64le(p, 784, 28259044185690227) in
  0 + ((_w0 + _w1) & 0);
fn ws_inj_pfx(p:int) -> int =
  let _w0 = wr64le(p, 792, 8386658438887318060) in
  let _w1 = wr64le(p, 800, 8314896574937785445) in
  let _w2 = wr_b(p, 808, 34) in
  let _w3 = wr_b(p, 809, 58) in
  let _w4 = wr_b(p, 810, 91) in
  let _w5 = wr_b(p, 811, 0) in
  0 + ((_w0 + _w1 + _w2 + _w3 + _w4 + _w5) & 0);
fn ws_pru_pfx(p:int) -> int =
  let _w0 = wr64le(p, 816, 7234309827150750252) in
  let _w1 = wr64le(p, 824, 4189037478660896071) in
  let _w2 = wr_b(p, 832, 91) in
  let _w3 = wr_b(p, 833, 0) in
  0 + ((_w0 + _w1 + _w2 + _w3) & 0);
fn ws_src_pfx(p:int) -> int =
  let _w0 = wr64le(p, 840, 7305808869231632940) in
  let _w1 = wr_b(p, 848, 34) in
  let _w2 = wr_b(p, 849, 58) in
  let _w3 = wr_b(p, 850, 0) in
  0 + ((_w0 + _w1 + _w2 + _w3) & 0);
fn ws_fn_k(p:int) -> int =
  let _w0 = wr64le(p, 856, 7957695015192261990) in
  let _w1 = wr_b(p, 864, 0) in
  0 + ((_w0 + _w1) & 0);
fn ws_guard_k(p:int) -> int =
  let _w0 = wr_b(p, 872, 103) in
  let _w1 = wr_b(p, 873, 117) in
  let _w2 = wr_b(p, 874, 97) in
  let _w3 = wr_b(p, 875, 114) in
  let _w4 = wr_b(p, 876, 100) in
  let _w5 = wr_b(p, 877, 0) in
  0 + ((_w0 + _w1 + _w2 + _w3 + _w4 + _w5) & 0);
fn ws_origin_k(p:int) -> int =
  let _w0 = wr_b(p, 880, 111) in
  let _w1 = wr_b(p, 881, 114) in
  let _w2 = wr_b(p, 882, 105) in
  let _w3 = wr_b(p, 883, 103) in
  let _w4 = wr_b(p, 884, 105) in
  let _w5 = wr_b(p, 885, 110) in
  let _w6 = wr_b(p, 886, 0) in
  0 + ((_w0 + _w1 + _w2 + _w3 + _w4 + _w5 + _w6) & 0);
fn ws_usage_msg(p:int) -> int =
  let _w0 = wr64le(p, 888, 7431003592361866101) in
  let _w1 = wr64le(p, 896, 7311146993654325107) in
  let _w2 = wr64le(p, 904, 7021223360972486495) in
  let _w3 = wr64le(p, 912, 3343204121126597225) in
  let _w4 = wr64le(p, 920, 8299339557722549349) in
  let _w5 = wr64le(p, 928, 2338620986093890661) in
  let _w6 = wr64le(p, 936, 7237123167009579132) in
  let _w7 = wr64le(p, 944, 7168727252843176037) in
  let _w8 = wr64le(p, 952, 7954901091754994785) in
  let _w9 = wr64le(p, 960, 8026114320992728435) in
  let _w10 = wr64le(p, 968, 7362590835228895348) in
  let _w11 = wr64le(p, 976, 2332131702508232814) in
  let _w12 = wr64le(p, 984, 8246140874328452443) in
  let _w13 = wr64le(p, 992, 3255358300222746229) in
  let _w14 = wr64le(p, 1000, 8462108863916240229) in
  let _w15 = wr64le(p, 1008, 7594823931310465906) in
  let _w16 = wr64le(p, 1016, 746821778586625388) in
  let _w17 = wr_b(p, 1024, 0) in
  0 + ((_w0 + _w1 + _w2 + _w3 + _w4 + _w5 + _w6 + _w7 + _w8 + _w9 + _w10 + _w11 + _w12 + _w13 + _w14 + _w15 + _w16 + _w17) & 0);
fn ws_err_flag(p:int) -> int =
  let _w0 = wr64le(p, 1032, 8439809964862763621) in
  let _w1 = wr64le(p, 1040, 7359003250373061486) in
  let _w2 = wr_b(p, 1048, 108) in
  let _w3 = wr_b(p, 1049, 97) in
  let _w4 = wr_b(p, 1050, 103) in
  let _w5 = wr_b(p, 1051, 10) in
  let _w6 = wr_b(p, 1052, 0) in
  0 + ((_w0 + _w1 + _w2 + _w3 + _w4 + _w5 + _w6) & 0);
fn ws_err_open(p:int) -> int =
  let _w0 = wr64le(p, 1056, 7358946054293844581) in
  let _w1 = wr64le(p, 1064, 8031079651078859105) in
  let _w2 = wr64le(p, 1072, 7309940803696095008) in
  let _w3 = wr64le(p, 1080, 8029390861281031527) in
  let _w4 = wr64le(p, 1088, 7956009434171518318) in
  let _w5 = wr64le(p, 1096, 2926266066280555) in
  0 + ((_w0 + _w1 + _w2 + _w3 + _w4 + _w5) & 0);
fn ws_st_pfx(p:int) -> int =
  let _w0 = wr64le(p, 1104, 5278588496919875671) in
  let _w1 = wr64le(p, 1112, 5495890588607078226) in
  let _w2 = wr64le(p, 1120, 9071333103457350) in
  0 + ((_w0 + _w1 + _w2) & 0);
fn ws_st_sfx(p:int) -> int =
  let _w0 = wr64le(p, 1128, 744029903428531759) in
  let _w1 = wr_b(p, 1136, 0) in
  0 + ((_w0 + _w1) & 0);
fn ws_t1(p:int) -> int =
  let _w0 = wr64le(p, 1144, 2911121297375260262) in
  let _w1 = wr64le(p, 1152, 2317511500280904312) in
  let _w2 = wr64le(p, 1160, 8315178084276987250) in
  let _w3 = wr64le(p, 1168, 4404573350607747104) in
  let _w4 = wr64le(p, 1176, 7863406333926275104) in
  let _w5 = wr64le(p, 1184, 7946918452984833129) in
  let _w6 = wr64le(p, 1192, 7018134480047057268) in
  let _w7 = wr64le(p, 1200, 2968189007604295782) in
  let _w8 = wr64le(p, 1208, 8101821937302768187) in
  let _w9 = wr64le(p, 1216, 2987133713205852712) in
  let _w10 = wr64le(p, 1224, 8802395875660807456) in
  let _w11 = wr64le(p, 1232, 2879797887773472) in
  0 + ((_w0 + _w1 + _w2 + _w3 + _w4 + _w5 + _w6 + _w7 + _w8 + _w9 + _w10 + _w11) & 0);
fn ws_t2(p:int) -> int =
  let _w0 = wr64le(p, 1240, 2322300672770338406) in
  let _w1 = wr64le(p, 1248, 2323344073927454281) in
  let _w2 = wr64le(p, 1256, 8463229505374547529) in
  let _w3 = wr64le(p, 1264, 8463219665604404594) in
  let _w4 = wr64le(p, 1272, 2319389255503213676) in
  let _w5 = wr64le(p, 1280, 4266351600193773629) in
  let _w6 = wr_b(p, 1288, 10) in
  let _w7 = wr_b(p, 1289, 0) in
  0 + ((_w0 + _w1 + _w2 + _w3 + _w4 + _w5 + _w6 + _w7) & 0);
fn ws_t2_exp(p:int) -> int =
  let _w0 = wr_b(p, 1296, 120) in
  let _w1 = wr_b(p, 1297, 32) in
  let _w2 = wr_b(p, 1298, 62) in
  let _w3 = wr_b(p, 1299, 61) in
  let _w4 = wr_b(p, 1300, 32) in
  let _w5 = wr_b(p, 1301, 53) in
  let _w6 = wr_b(p, 1302, 0) in
  0 + ((_w0 + _w1 + _w2 + _w3 + _w4 + _w5 + _w6) & 0);
fn ws_t3(p:int) -> int =
  let _w0 = wr64le(p, 1304, 8025259927371017830) in
  let _w1 = wr64le(p, 1312, 8389723558606547051) in
  let _w2 = wr64le(p, 1320, 8389723558668738601) in
  let _w3 = wr64le(p, 1328, 8315178135782843680) in
  let _w4 = wr64le(p, 1336, 2338613358215131680) in
  let _w5 = wr64le(p, 1344, 2891378169227525438) in
  let _w6 = wr64le(p, 1352, 4548688538668769400) in
  let _w7 = wr64le(p, 1360, 2988187969197733920) in
  let _w8 = wr_b(p, 1368, 59) in
  let _w9 = wr_b(p, 1369, 10) in
  let _w10 = wr_b(p, 1370, 0) in
  0 + ((_w0 + _w1 + _w2 + _w3 + _w4 + _w5 + _w6 + _w7 + _w8 + _w9 + _w10) & 0);
fn ws_t4(p:int) -> int =
  let _w0 = wr64le(p, 1376, 7309461378016767590) in
  let _w1 = wr64le(p, 1384, 8389723558605891698) in
  let _w2 = wr64le(p, 1392, 8389723558668738601) in
  let _w3 = wr64le(p, 1400, 7310021098310300192) in
  let _w4 = wr64le(p, 1408, 3539896644154564723) in
  let _w5 = wr64le(p, 1416, 7352754685809074224) in
  let _w6 = wr64le(p, 1424, 8243113905717715054) in
  let _w7 = wr64le(p, 1432, 2987133713205852200) in
  let _w8 = wr64le(p, 1440, 2338615366864743712) in
  let _w9 = wr64le(p, 1448, 8315178084276987250) in
  let _w10 = wr64le(p, 1456, 2319389255503214624) in
  let _w11 = wr64le(p, 1464, 3467839050117292093) in
  let _w12 = wr64le(p, 1472, 7309461378016755488) in
  let _w13 = wr64le(p, 1480, 3467835622884386930) in
  let _w14 = wr_b(p, 1488, 59) in
  let _w15 = wr_b(p, 1489, 10) in
  let _w16 = wr_b(p, 1490, 0) in
  0 + ((_w0 + _w1 + _w2 + _w3 + _w4 + _w5 + _w6 + _w7 + _w8 + _w9 + _w10 + _w11 + _w12 + _w13 + _w14 + _w15 + _w16) & 0);
fn ws_t4_exp(p:int) -> int =
  let _w0 = wr64le(p, 1496, 13564813418307704) in
  0 + ((_w0) & 0);
fn ws_t5(p:int) -> int =
  let _w0 = wr64le(p, 1504, 4206687719589441126) in
  let _w1 = wr64le(p, 1512, 4480272566722644256) in
  let _w2 = wr64le(p, 1520, 8171062582651537696) in
  let _w3 = wr64le(p, 1528, 2333181761949952373) in
  let _w4 = wr64le(p, 1536, 6998661029389417790) in
  let _w5 = wr64le(p, 1544, 2896490899341445691) in
  let _w6 = wr64le(p, 1552, 2317511500280904290) in
  let _w7 = wr64le(p, 1560, 8223700936600600109) in
  let _w8 = wr64le(p, 1568, 2338324173605400933) in
  let _w9 = wr64le(p, 1576, 2319407822632001634) in
  let _w10 = wr64le(p, 1584, 2336917450783858749) in
  let _w11 = wr64le(p, 1592, 8658279545045282658) in
  let _w12 = wr64le(p, 1600, 3251644511004729402) in
  let _w13 = wr64le(p, 1608, 2323048667231625278) in
  let _w14 = wr64le(p, 1616, 2317981795693900135) in
  let _w15 = wr64le(p, 1624, 2879799062704743) in
  0 + ((_w0 + _w1 + _w2 + _w3 + _w4 + _w5 + _w6 + _w7 + _w8 + _w9 + _w10 + _w11 + _w12 + _w13 + _w14 + _w15) & 0);
fn ws_t6(p:int) -> int =
  let _w0 = wr64le(p, 1632, 7308057357402009190) in
  let _w1 = wr64le(p, 1640, 8389723558606547054) in
  let _w2 = wr64le(p, 1648, 3107615856620544041) in
  let _w3 = wr_b(p, 1656, 32) in
  let _w4 = wr_b(p, 1657, 59) in
  let _w5 = wr_b(p, 1658, 10) in
  let _w6 = wr_b(p, 1659, 0) in
  0 + ((_w0 + _w1 + _w2 + _w3 + _w4 + _w5 + _w6) & 0);
fn init_strings(p:int) -> int =
  let _s0 = ws_selftest(p) in
  let _s1 = ws_mode(p) in
  let _s2 = ws_fn_flag(p) in
  let _s3 = ws_no_prune(p) in
  let _s4 = ws_emit_source(p) in
  let _s5 = ws_json_flag(p) in
  let _s6 = ws_auto(p) in
  let _s7 = ws_callee(p) in
  let _s8 = ws_ensures(p) in
  let _s9 = ws_both(p) in
  let _s10 = ws_fn_kw(p) in
  let _s11 = ws_true_kw(p) in
  let _s12 = ws_false_kw(p) in
  let _s13 = ws_if_kw(p) in
  let _s14 = ws_then_kw(p) in
  let _s15 = ws_else_kw(p) in
  let _s16 = ws_let_kw(p) in
  let _s17 = ws_in_kw(p) in
  let _s18 = ws_requires_kw(p) in
  let _s19 = ws_ensures_kw(p) in
  let _s20 = ws_result_kw(p) in
  let _s21 = ws_lparen(p) in
  let _s22 = ws_rparen(p) in
  let _s23 = ws_comma(p) in
  let _s24 = ws_colon(p) in
  let _s25 = ws_semi(p) in
  let _s26 = ws_eq(p) in
  let _s27 = ws_qmark(p) in
  let _s28 = ws_arrow(p) in
  let _s29 = ws_plus(p) in
  let _s30 = ws_minus(p) in
  let _s31 = ws_star(p) in
  let _s32 = ws_eqeq(p) in
  let _s33 = ws_ne(p) in
  let _s34 = ws_lt(p) in
  let _s35 = ws_le(p) in
  let _s36 = ws_gt(p) in
  let _s37 = ws_ge(p) in
  let _s38 = ws_and(p) in
  let _s39 = ws_or(p) in
  let _s40 = ws_sp_q_sp(p) in
  let _s41 = ws_sp_c_sp(p) in
  let _s42 = ws_sp_eq_sp(p) in
  let _s43 = ws_sp_in_sp(p) in
  let _s44 = ws_let_sp(p) in
  let _s45 = ws_comma_sp(p) in
  let _s46 = ws_sp_ge_sp(p) in
  let _s47 = ws_sp_gt_sp(p) in
  let _s48 = ws_req_sp(p) in
  let _s49 = ws_sp_req_sp(p) in
  let _s50 = ws_callee_pfx(p) in
  let _s51 = ws_ensures_wp(p) in
  let _s52 = ws_m_callee(p) in
  let _s53 = ws_m_ensures(p) in
  let _s54 = ws_m_both(p) in
  let _s55 = ws_schema_k(p) in
  let _s56 = ws_schema_v(p) in
  let _s57 = ws_status_k(p) in
  let _s58 = ws_st_repaired(p) in
  let _s59 = ws_st_parse_err(p) in
  let _s60 = ws_st_unrepaired(p) in
  let _s61 = ws_strat_k(p) in
  let _s62 = ws_strat_v(p) in
  let _s63 = ws_method_k(p) in
  let _s64 = ws_hash_k(p) in
  let _s65 = ws_elapsed_k(p) in
  let _s66 = ws_fnparsed_k(p) in
  let _s67 = ws_inj_pfx(p) in
  let _s68 = ws_pru_pfx(p) in
  let _s69 = ws_src_pfx(p) in
  let _s70 = ws_fn_k(p) in
  let _s71 = ws_guard_k(p) in
  let _s72 = ws_origin_k(p) in
  let _s73 = ws_usage_msg(p) in
  let _s74 = ws_err_flag(p) in
  let _s75 = ws_err_open(p) in
  let _s76 = ws_st_pfx(p) in
  let _s77 = ws_st_sfx(p) in
  let _s78 = ws_t1(p) in
  let _s79 = ws_t2(p) in
  let _s80 = ws_t2_exp(p) in
  let _s81 = ws_t3(p) in
  let _s82 = ws_t4(p) in
  let _s83 = ws_t4_exp(p) in
  let _s84 = ws_t5(p) in
  let _s85 = ws_t6(p) in
  0 + ((_s0 + _s1 + _s2 + _s3 + _s4 + _s5 + _s6 + _s7 + _s8 + _s9 + _s10 + _s11 + _s12 + _s13 + _s14 + _s15 + _s16 + _s17 + _s18 + _s19 + _s20 + _s21 + _s22 + _s23 + _s24 + _s25 + _s26 + _s27 + _s28 + _s29 + _s30 + _s31 + _s32 + _s33 + _s34 + _s35 + _s36 + _s37 + _s38 + _s39 + _s40 + _s41 + _s42 + _s43 + _s44 + _s45 + _s46 + _s47 + _s48 + _s49 + _s50 + _s51 + _s52 + _s53 + _s54 + _s55 + _s56 + _s57 + _s58 + _s59 + _s60 + _s61 + _s62 + _s63 + _s64 + _s65 + _s66 + _s67 + _s68 + _s69 + _s70 + _s71 + _s72 + _s73 + _s74 + _s75 + _s76 + _s77 + _s78 + _s79 + _s80 + _s81 + _s82 + _s83 + _s84 + _s85) & 0);

// ---------- Char / Memory / String helpers ----------
fn is_space(c:int) -> int = (c == 32 || c == 9 || c == 13 || c == 10) ? 1 : 0;
fn is_digit(c:int) -> int = (c >= 48 && c <= 57) ? 1 : 0;
fn is_alpha(c:int) -> int = ((c >= 97 && c <= 122) || (c >= 65 && c <= 90) || c == 95) ? 1 : 0;
fn is_alnum(c:int) -> int = (is_alpha(c) != 0 || is_digit(c) != 0) ? 1 : 0;

fn copy_step(st:int, _k:int) -> int =
  let i = rd64le(st, 24) in let n = rd64le(st, 16) in
  (i >= n) ? st :
  (let _w = wr_b(rd64le(st, 8), i, ub(rd64le(st, 0), i)) in
   wr64le(st, 24, i + 1) + (_w & 0));
fn copy_bytes(src:int, dst:int, n:int, scr:int) -> int =
  (n <= 0) ? 0 :
  (iterate(copy_step, n, wr64le(wr64le(wr64le(wr64le(scr, 0, src), 8, dst), 16, n), 24, 0)) & 0);

fn mem_zero_step(st:int, _k:int) -> int =
  let i = rd64le(st, 16) in let n = rd64le(st, 0) in
  (i >= n) ? st : (let _w = wr_b(rd64le(st, 8), i, 0) in wr64le(st, 16, i + 1) + (_w & 0));
fn mem_zero(dst:int, n:int, scr:int) -> int =
  (n <= 0) ? 0 : (iterate(mem_zero_step, n, wr64le(wr64le(wr64le(scr, 0, n), 8, dst), 16, 0)) & 0);

fn mem_eq_step(st:int, _k:int) -> int =
  (rd64le(st, 0) != 0) ? st :
  (let i = rd64le(st, 24) in let n = rd64le(st, 32) in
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

fn str_eq(a:int, al:int, b:int, bl:int, scr:int) -> int =
  (al != bl) ? 0 : mem_eq(a, b, al, scr);
fn str_eq_lit(a:int, al:int, lit:int, ll:int, scr:int) -> int =
  str_eq(a, al, lit, ll, scr);
fn cstr_eq_lit(a:int, lit:int, ll:int, scr:int) -> int =
  let al = cstr_len(a, scr) in str_eq(a, al, lit, ll, scr);

fn copy_str_clamp(dst:int, cap:int, src:int, len:int, out_len_p:int, scr:int) -> int =
  let n = (len < cap - 1) ? len : (cap - 1) in
  let _c = (n > 0) ? copy_bytes(src, dst, n, scr) : 0 in
  let _z = wr_b(dst + (_c & 0), n, 0) in
  let _o = (out_len_p != 0) ? wr64le(out_len_p, 0, n) : 0 in
  n + ((_c + _z + _o) & 0);

// Output arena helpers (g_out, g_opos, cap=131072)
fn out_reset(g:int) -> int = wr64le(g, 40, 0);
fn out_putc(g:int, c:int) -> int =
  let pos = g_opos(g) in
  (pos >= 131072) ? (0 - 1) : (let _w = wr_b(g_out(g), pos, c) in wr64le(g, 40, pos + 1) + (_w & 0));
fn out_put(g:int, s:int, n:int) -> int =
  (n <= 0) ? 0 :
  (let pos = g_opos(g) in
   (pos + n > 131072) ? (0 - 1) :
   (let _c = copy_bytes(s, g_out(g) + pos, n, g_scr(g)) in
    wr64le(g, 40, pos + n) + (_c & 0)));
fn fmt_digits_step(st:int, _k:int) -> int =
  let v = rd64le(st, 0) in let r = rd64le(st, 8) in
  (v <= 0) ? st : (let _w = wr_b(rd64le(st, 16), r, 48 + (v % 10)) in wr64le(wr64le(st, 0, v / 10), 8, r + 1) + (_w & 0));
fn out_rev_step(st:int, _k:int) -> int =
  let i = rd64le(st, 24) in let r = rd64le(st, 0) in
  (i >= r) ? st : (let _w = wr_b(rd64le(st, 16), i, ub(rd64le(st, 8), r - 1 - i)) in wr64le(st, 24, i + 1) + (_w & 0));
fn out_put_i64(g:int, v:int) -> int =
  let scr = g_scr(g) in
  (v == 0) ? out_putc(g, 48) :
  (let neg = (v < 0) ? 1 : 0 in
   let _m = (neg != 0) ? out_putc(g, 45) : 0 in
   let av = (neg != 0) ? (0 - v) : v in
   let rev = scr + 128 in
   let dst = scr + 160 in
   let df = iterate(fmt_digits_step, 24, wr64le(wr64le(wr64le(scr, 0, av + (_m & 0)), 8, 0), 16, rev)) in
   let r = rd64le(df, 8) in
   let _cf = iterate(out_rev_step, r, wr64le(wr64le(wr64le(wr64le(scr, 0, r), 8, rev), 16, dst), 24, 0)) in
   out_put(g, dst + (_cf & 0), r));

// General buffer append helpers (pos_p points to i64)
fn b_putc(buf:int, cap:int, pos_p:int, ch:int) -> int =
  let p = rd64le(pos_p, 0) in
  (p + 1 >= cap) ? 0 :
  (let _w = wr_b(buf, p, ch) in
   let _z = wr_b(buf + (_w & 0), p + 1, 0) in
   wr64le(pos_p, 0, p + 1) + ((_w + _z) & 0));
fn b_put_step(st:int, _k:int) -> int =
  let i = rd64le(st, 24) in let n = rd64le(st, 16) in
  (i >= n) ? st :
  (let _a = b_putc(rd64le(st, 0), rd64le(st, 32), rd64le(st, 40), ub(rd64le(st, 8), i)) in
   wr64le(st, 24, i + 1) + (_a & 0));
fn b_put(buf:int, cap:int, pos_p:int, s:int, n:int, scr:int) -> int =
  (n <= 0) ? 0 :
  (iterate(b_put_step, n, wr64le(wr64le(wr64le(wr64le(wr64le(wr64le(scr, 0, buf), 8, s), 16, n), 24, 0), 32, cap), 40, pos_p)) & 0);
fn b_put_i64(buf:int, cap:int, pos_p:int, v:int, scr:int) -> int =
  (v == 0) ? b_putc(buf, cap, pos_p, 48) :
  (let neg = (v < 0) ? 1 : 0 in
   let _m = (neg != 0) ? b_putc(buf, cap, pos_p, 45) : 0 in
   let av = (neg != 0) ? (0 - v) : v in
   let rev = scr + 128 in
   let dst = scr + 160 in
   let df = iterate(fmt_digits_step, 24, wr64le(wr64le(wr64le(scr, 0, av + (_m & 0)), 8, 0), 16, rev)) in
   let r = rd64le(df, 8) in
   let _cf = iterate(out_rev_step, r, wr64le(wr64le(wr64le(wr64le(scr, 0, r), 8, rev), 16, dst), 24, 0)) in
   b_put(buf, cap, pos_p, dst + (_cf & 0), r, scr + 256));

// I/O write_all & read_file_nofollow
effect(write)
fn write_all_step(st:int, _i:int) -> int =
  (rd64le(st, 0) != 0) ? st :
  (let off = rd64le(st, 24) in let tot = rd64le(st, 32) in
   (off >= tot) ? wr64le(st, 0, 1) :
   (let w = fx_write(rd64le(st, 8), rd64le(st, 16) + off, tot - off) in
    (w <= 0) ? wr64le(st, 0, 2) : wr64le(st, 24, off + w)));
effect(write)
fn w_all(fd:int, buf:int, n:int, scr:int) -> int =
  (n <= 0) ? 0 :
  (rd64le(iterate(write_all_step, 1024, wr64le(wr64le(wr64le(wr64le(wr64le(scr, 0, 0), 8, fd), 16, buf), 24, 0), 32, n)), 0) == 1) ? 0 : (0 - 1);

effect(read)
fn read_all_step(st:int, _i:int) -> int =
  (rd64le(st, 0) != 0) ? st :
  (let tot = rd64le(st, 24) in
   (tot >= 65536) ? wr64le(st, 0, 1) :
   (let r = fx_read(rd64le(st, 8), rd64le(st, 16) + tot, 65536 - tot) in
    (r < 0) ? wr64le(st, 0, 2) :
    ((r == 0) ? wr64le(st, 0, 1) : wr64le(st, 24, tot + r))));
effect(openat, fstat, read, close)
fn read_file_nofollow(path:int, buf:int, st_buf:int, len_out:int, scr:int) -> int =
  let fd = fx_openat(0 - 100, path, 655360, 0) in
  (fd < 0) ? (0 - 1) :
  (let fs = fx_fstat(fd, st_buf) in
   (fs != 0) ? (let _c = fx_close(fd) in (0 - 1) + (_c & 0)) :
   (let mode = rd32le(st_buf, 24) & 61440 in
    (mode != 32768) ? (let _c = fx_close(fd) in (0 - 1) + (_c & 0)) :
    (let fsz = rd64le(st_buf, 48) in
     (fsz > 65536) ? (let _c = fx_close(fd) in (0 - 2) + (_c & 0)) :
     (let rf = iterate(read_all_step, 1024, wr64le(wr64le(wr64le(wr64le(scr, 0, 0), 8, fd), 16, buf), 24, 0)) in
      let ok = rd64le(rf, 0) in
      let tot = rd64le(rf, 24) in
      let _c = fx_close(fd) in
      (ok != 1) ? ((0 - 1) + (_c & 0)) :
      (let _z = wr_b(buf + (_c & 0), tot, 0) in
       let _l = wr64le(len_out, 0, tot) in
       tot + ((_z + _l) & 0))))));

// JSON emission helpers
fn json_esc_step(st:int, _k:int) -> int =
  let i = rd64le(st, 24) in let n = rd64le(st, 16) in
  (i >= n) ? st :
  (let g = rd64le(st, 0) in let s = rd64le(st, 8) in
   let c = ub(s, i) in
   let _e = (c == 34) ? (let _a = out_putc(g, 92) in out_putc(g, 34 + (_a & 0))) :
            (c == 92) ? (let _a = out_putc(g, 92) in out_putc(g, 92 + (_a & 0))) :
            (c == 10) ? (let _a = out_putc(g, 92) in out_putc(g, 110 + (_a & 0))) :
            (c == 13) ? (let _a = out_putc(g, 92) in out_putc(g, 114 + (_a & 0))) :
            (c == 9)  ? (let _a = out_putc(g, 92) in out_putc(g, 116 + (_a & 0))) :
            (c < 32)  ? out_putc(g, 32) :
            out_putc(g, c) in
   wr64le(st, 24, i + 1) + (_e & 0));
fn json_emit_str(g:int, s:int, n:int) -> int =
  let _q1 = out_putc(g, 34) in
  let wst = g_scr(g) + 512 in
  let _es = (n > 0) ? iterate(json_esc_step, n, wr64le(wr64le(wr64le(wr64le(wst, 0, g), 8, s), 16, n + (_q1 & 0)), 24, 0)) : 0 in
  out_putc(g + (_q1 & 0), 34 + (_es & 0));
fn json_kv_str(g:int, k:int, kl:int, v:int, vl:int, comma:int) -> int =
  let _cm = (comma != 0) ? out_putc(g, 44) : 0 in
  let _a = json_emit_str(g + (_cm & 0), k, kl) in
  let _b = out_putc(g, 58 + (_a & 0)) in
  json_emit_str(g, v + (_b & 0), vl);
fn json_kv_i64(g:int, k:int, kl:int, val:int, comma:int) -> int =
  let _cm = (comma != 0) ? out_putc(g, 44) : 0 in
  let _a = json_emit_str(g + (_cm & 0), k, kl) in
  let _b = out_putc(g, 58 + (_a & 0)) in
  out_put_i64(g, val + (_b & 0));

// SHA-256 (FIPS 180-4)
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

fn rotr32(x:int, n:int) -> int =
  let ux = x & 4294967295 in
  ((ux >> n) | (ux << (32 - n))) & 4294967295;
fn sha_w_step(st:int, _k:int) -> int =
  let i = rd64le(st, 8) in let wp = rd64le(st, 0) in
  (i >= 64) ? st :
  (let w15 = rd32le(wp, (i - 15) * 4) & 4294967295 in
   let w2 = rd32le(wp, (i - 2) * 4) & 4294967295 in
   let s0 = rotr32(w15, 7) ^ rotr32(w15, 18) ^ (w15 >> 3) in
   let s1 = rotr32(w2, 17) ^ rotr32(w2, 19) ^ (w2 >> 10) in
   let nv = (rd32le(wp, (i - 16) * 4) + s0 + rd32le(wp, (i - 7) * 4) + s1) & 4294967295 in
   let _w = wr32le(wp, i * 4, nv) in
   wr64le(st, 8, i + 1) + (_w & 0));
fn sha_load_w_step(st:int, _k:int) -> int =
  let i = rd64le(st, 16) in
  (i >= 16) ? st :
  (let v = rd32be(rd64le(st, 0), i * 4) in
   let _w = wr32le(rd64le(st, 8), i * 4, v) in
   wr64le(st, 16, i + 1) + (_w & 0));
fn sha_rnd_step(st:int, _k:int) -> int =
  let i = rd64le(st, 16) in
  (i >= 64) ? st :
  (let vp = rd64le(st, 0) in let kp = rd64le(st, 8) in let wp = rd64le(st, 24) in
   let a = rd32le(vp, 0) & 4294967295 in let b = rd32le(vp, 4) & 4294967295 in
   let c = rd32le(vp, 8) & 4294967295 in let d = rd32le(vp, 12) & 4294967295 in
   let e = rd32le(vp, 16) & 4294967295 in let f = rd32le(vp, 20) & 4294967295 in
   let g = rd32le(vp, 24) & 4294967295 in let h = rd32le(vp, 28) & 4294967295 in
   let S1 = rotr32(e, 6) ^ rotr32(e, 11) ^ rotr32(e, 25) in
   let ch = ((e & f) ^ (((e ^ 4294967295) & g))) & 4294967295 in
   let t1 = (h + S1 + ch + (rd32le(kp, i * 4) & 4294967295) + (rd32le(wp, i * 4) & 4294967295)) & 4294967295 in
   let S0 = rotr32(a, 2) ^ rotr32(a, 13) ^ rotr32(a, 22) in
   let maj = ((a & b) ^ (a & c) ^ (b & c)) & 4294967295 in
   let t2 = (S0 + maj) & 4294967295 in
   let _w0 = wr32le(vp, 28, g) in let _w1 = wr32le(vp, 24, f) in let _w2 = wr32le(vp, 20, e) in
   let _w3 = wr32le(vp, 16, (d + t1) & 4294967295) in let _w4 = wr32le(vp, 12, c) in
   let _w5 = wr32le(vp, 8, b) in let _w6 = wr32le(vp, 4, a) in
   let _w7 = wr32le(vp, 0, (t1 + t2) & 4294967295) in
   wr64le(st, 16, i + 1) + ((_w0 + _w1 + _w2 + _w3 + _w4 + _w5 + _w6 + _w7) & 0));
fn sha_compress(hp:int, blk:int, kp:int, wp:int, vp:int, scr:int) -> int =
  let _lw = iterate(sha_load_w_step, 16, wr64le(wr64le(wr64le(scr, 0, blk), 8, wp), 16, 0)) in
  let _ws = iterate(sha_w_step, 48, wr64le(wr64le(scr + (_lw & 0), 0, wp), 8, 16)) in
  let _cp = copy_bytes(hp, vp, 32, scr + (_ws & 0)) in
  let _rn = iterate(sha_rnd_step, 64, wr64le(wr64le(wr64le(wr64le(scr + (_cp & 0), 0, vp), 8, kp), 16, 0), 24, wp)) in
  let _a0 = wr32le(hp, 0, (rd32le(hp, 0) + rd32le(vp, 0)) & 4294967295) in
  let _a1 = wr32le(hp, 4, (rd32le(hp, 4) + rd32le(vp, 4)) & 4294967295) in
  let _a2 = wr32le(hp, 8, (rd32le(hp, 8) + rd32le(vp, 8)) & 4294967295) in
  let _a3 = wr32le(hp, 12, (rd32le(hp, 12) + rd32le(vp, 12)) & 4294967295) in
  let _a4 = wr32le(hp, 16, (rd32le(hp, 16) + rd32le(vp, 16)) & 4294967295) in
  let _a5 = wr32le(hp, 20, (rd32le(hp, 20) + rd32le(vp, 20)) & 4294967295) in
  let _a6 = wr32le(hp, 24, (rd32le(hp, 24) + rd32le(vp, 24)) & 4294967295) in
  let _a7 = wr32le(hp, 28, (rd32le(hp, 28) + rd32le(vp, 28)) & 4294967295) in
  0 + ((_rn + _a0 + _a1 + _a2 + _a3 + _a4 + _a5 + _a6 + _a7) & 0);
fn sha_blk_step(st:int, _k:int) -> int =
  let bi = rd64le(st, 48) in let nb = rd64le(st, 56) in
  (bi >= nb) ? st :
  (let _c = sha_compress(rd64le(st, 8), rd64le(st, 0) + bi * 64, rd64le(st, 16), rd64le(st, 24), rd64le(st, 32), rd64le(st, 40)) in
   wr64le(st, 48, bi + 1) + (_c & 0));
fn hex_dig(v:int) -> int = (v < 10) ? (48 + v) : (87 + v);
fn sha_hex_step(st:int, _k:int) -> int =
  let i = rd64le(st, 16) in
  (i >= 8) ? st :
  (let w = rd32le(rd64le(st, 0), i * 4) in let hp = rd64le(st, 8) in let o = i * 8 in
   let _0 = wr_b(hp, o, hex_dig((w >> 28) & 15)) in let _1 = wr_b(hp, o + 1, hex_dig((w >> 24) & 15)) in
   let _2 = wr_b(hp, o + 2, hex_dig((w >> 20) & 15)) in let _3 = wr_b(hp, o + 3, hex_dig((w >> 16) & 15)) in
   let _4 = wr_b(hp, o + 4, hex_dig((w >> 12) & 15)) in let _5 = wr_b(hp, o + 5, hex_dig((w >> 8) & 15)) in
   let _6 = wr_b(hp, o + 6, hex_dig((w >> 4) & 15)) in let _7 = wr_b(hp, o + 7, hex_dig(w & 15)) in
   wr64le(st, 16, i + 1) + ((_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7) & 0));
fn sha256_hex(data:int, len:int, hex_out:int, sha:int, scr:int) -> int =
  let hp = sha in let kp = sha + 32 in let wp = sha + 288 in let vp = sha + 544 in let blk = sha + 576 in
  let _ki = sha_k_init(kp) in
  let _h0 = wr32le(hp, 0, 1779033703) in let _h1 = wr32le(hp, 4, 3144134277) in
  let _h2 = wr32le(hp, 8, 1013904242) in let _h3 = wr32le(hp, 12, 2773480762) in
  let _h4 = wr32le(hp, 16, 1359893119) in let _h5 = wr32le(hp, 20, 2600822924) in
  let _h6 = wr32le(hp, 24, 528734635) in let _h7 = wr32le(hp, 28, 1541459225) in
  let full_blks = len / 64 in let rem = len % 64 in
  let bst = scr + 1024 in
  let _bs0 = wr64le(bst, 0, data) in let _bs1 = wr64le(bst, 8, hp) in
  let _bs2 = wr64le(bst, 16, kp) in let _bs3 = wr64le(bst, 24, wp) in
  let _bs4 = wr64le(bst, 32, vp) in let _bs5 = wr64le(bst, 40, scr) in
  let _bs6 = wr64le(bst, 48, 0) in let _bs7 = wr64le(bst, 56, full_blks) in
  let _init_dep = (_ki + _h0 + _h1 + _h2 + _h3 + _h4 + _h5 + _h6 + _h7) & 0 in
  let _bf = (full_blks > 0) ? iterate(sha_blk_step, full_blks, bst + ((_init_dep + _bs0 + _bs1 + _bs2 + _bs3 + _bs4 + _bs5 + _bs6 + _bs7) & 0)) : 0 in
  let _mz = mem_zero(blk, 64, scr + ((_bf + _init_dep) & 0)) in
  let _cr = (rem > 0) ? copy_bytes(data + full_blks * 64, blk, rem, scr + (_mz & 0)) : 0 in
  let _pb = wr_b(blk + ((_mz + _cr) & 0), rem, 128) in
  let bits = len * 8 in
  let _ex = (rem >= 56) ? (let _c1 = sha_compress(hp, blk + ((_mz + _cr + _pb) & 0), kp, wp, vp, scr) in mem_zero(blk, 64, scr + (_c1 & 0))) : 0 in
  let _l0 = wr32be(blk + ((_mz + _cr + _pb + _ex) & 0), 56, (bits >> 32) & 4294967295) in
  let _l1 = wr32be(blk + (_l0 & 0), 60, bits & 4294967295) in
  let _cl = sha_compress(hp + _init_dep, blk + ((_l0 + _l1) & 0), kp, wp, vp, scr) in
  let _hx = iterate(sha_hex_step, 8, wr64le(wr64le(wr64le(scr + (_cl & 0), 0, hp), 8, hex_out), 16, 0)) in
  let _z = wr_b(hex_out + (_hx & 0), 64, 0) in
  0 + ((_hx + _z) & 0);

// ---------- AST Pool & Constructors ----------
fn pool_add(g:int, s:int, len:int) -> int =
  let p = g_pool_pos(g) in
  (p + len + 1 > 65536) ? (let _e = wr64le(g, 240, 1) in 0 + (_e & 0)) :
  (let _c = (len > 0) ? copy_bytes(s, g_pool(g) + p, len, g_scr(g)) : 0 in
   let _z = wr_b(g_pool(g) + (_c & 0), p + len, 0) in
   let _u = wr64le(g, 56, p + len + 1) in
   p + ((_c + _z + _u) & 0));

fn node_init_args_step(st:int, _k:int) -> int =
  let i = rd64le(st, 8) in
  (i >= 16) ? st :
  (let _w = wr64le(rd64le(st, 0), 48 + i * 8, 0 - 1) in
   wr64le(st, 8, i + 1) + (_w & 0));

fn node_alloc(g:int, op:int) -> int =
  let cnt = g_node_cnt(g) in
  (cnt >= 4096) ? (let _e = wr64le(g, 240, 1) in (0 - 1) + (_e & 0)) :
  (let _u = wr64le(g, 80, cnt + 1) in
   let np = nd_p(g, cnt) in
   let _w0 = wr64le(np, 0, op) in
   let _w1 = wr64le(np, 8, 0) in
   let _w2 = wr64le(np, 16, 0) in
   let _w3 = wr64le(np, 24, 0) in
   let _w4 = wr64le(np, 32, 0) in
   let _w5 = wr64le(np, 40, 0) in
   let _ai = iterate(node_init_args_step, 16, wr64le(wr64le(g_scr(g), 0, np + ((_w0 + _w1 + _w2 + _w3 + _w4 + _w5) & 0)), 8, 0)) in
   cnt + ((_u + _ai) & 0));

fn make_int(g:int, v:int) -> int =
  let id = node_alloc(g, 1) in
  (id < 0) ? id : (let _w = wr64le(nd_p(g, id), 24, v) in id + (_w & 0));
fn make_bool(g:int, v:int) -> int =
  let id = node_alloc(g, 2) in
  (id < 0) ? id : (let _w = wr64le(nd_p(g, id), 16, (v != 0) ? 1 : 0) in id + (_w & 0));
fn make_unary(g:int, op:int, a:int) -> int =
  let id = node_alloc(g, op) in
  (id < 0) ? id : (let np = nd_p(g, id) in let _w0 = wr64le(np, 8, 1) in let _w1 = wr64le(np, 48, a) in id + ((_w0 + _w1) & 0));
fn make_bin(g:int, op:int, a:int, b:int) -> int =
  let id = node_alloc(g, op) in
  (id < 0) ? id :
  (let np = nd_p(g, id) in
   let _w0 = wr64le(np, 8, 2) in
   let _w1 = wr64le(np, 48, a) in
   let _w2 = wr64le(np, 56, b) in
   id + ((_w0 + _w1 + _w2) & 0));
fn make_if(g:int, c:int, t:int, e:int) -> int =
  let id = node_alloc(g, 19) in
  (id < 0) ? id :
  (let np = nd_p(g, id) in
   let _w0 = wr64le(np, 8, 3) in
   let _w1 = wr64le(np, 48, c) in
   let _w2 = wr64le(np, 56, t) in
   let _w3 = wr64le(np, 64, e) in
   id + ((_w0 + _w1 + _w2 + _w3) & 0));

fn is_cmp_op(op:int) -> int = (op >= 11 && op <= 16) ? 1 : 0;
fn flip_cmp_op(op:int) -> int =
  (op == 13) ? 16 : (op == 14) ? 15 : (op == 15) ? 14 : (op == 16) ? 13 : (op == 11) ? 12 : (op == 12) ? 11 : 0;

fn bin_op_sym_p(g:int, op:int) -> int =
  (op == 8) ? (g_sp(g) + 264) : (op == 9) ? (g_sp(g) + 272) : (op == 10) ? (g_sp(g) + 280) :
  (op == 11) ? (g_sp(g) + 288) : (op == 12) ? (g_sp(g) + 296) : (op == 13) ? (g_sp(g) + 304) :
  (op == 14) ? (g_sp(g) + 312) : (op == 15) ? (g_sp(g) + 320) : (op == 16) ? (g_sp(g) + 328) :
  (op == 17) ? (g_sp(g) + 336) : (op == 18) ? (g_sp(g) + 344) : (g_sp(g) + 248);
fn bin_op_sym_l(op:int) -> int =
  (op == 8 || op == 9 || op == 10 || op == 13 || op == 15) ? 1 :
  ((op == 11 || op == 12 || op == 14 || op == 16 || op == 17 || op == 18) ? 2 : 1);
fn bin_op_prec(op:int) -> int =
  (op == 18) ? 1 : (op == 17) ? 2 : (is_cmp_op(op) != 0) ? 3 :
  (op == 8 || op == 9) ? 4 : (op == 10) ? 5 : 6;

// ---------- Iterative Expression Renderer ----------
// Stack entry (24 B) in work+25472 (cap 512 entries = 12288 B):
//   0: kind (0=ch, 1=node, 2=cstr(ptr,len), 3=i64, 4=pool(off,len))
//   8: a
//  16: b (for node: parent_prec*256 + depth; for cstr/pool: len)
fn rs_push(rst:int, sp_p:int, kind:int, a:int, b:int) -> int =
  let sp = rd64le(sp_p, 0) in
  (sp >= 512) ? 0 :
  (let ep = rst + sp * 24 in
   let _w0 = wr64le(ep, 0, kind) in
   let _w1 = wr64le(ep, 8, a) in
   let _w2 = wr64le(ep, 16, b) in
   wr64le(sp_p, 0, sp + 1) + ((_w0 + _w1 + _w2) & 0));

fn rs_push_call_args_step(st:int, _k:int) -> int =
  let i = rd64le(st, 0) in
  (i < 0) ? st :
  (let g = rd64le(st, 8) in let id = rd64le(st, 16) in let depth = rd64le(st, 24) in
   let rst = rd64le(st, 32) in let sp_p = rd64le(st, 40) in
   let _p1 = rs_push(rst, sp_p, 1, nd_a(g, id, i), depth + 1) in
   let _p2 = (i > 0) ? rs_push(rst + (_p1 & 0), sp_p, 2, (g_sp(g) + 392), 2) : 0 in
   wr64le(st, 0, i - 1) + ((_p1 + _p2) & 0));

fn render_op_not(g:int, rst:int, sp_p:int, a:int, pp:int, depth:int) -> int =
  let ch = nd_a(g, a, 0) in
  (ch >= 0 && is_cmp_op(nd_op(g, ch)) != 0 && nd_na(g, ch) == 2) ? (
    let fl = flip_cmp_op(nd_op(g, ch)) in
    let _p0 = (pp > 3) ? rs_push(rst, sp_p, 0, 41, 0) : 0 in
    let _p1 = rs_push(rst + (_p0 & 0), sp_p, 1, nd_a(g, ch, 1), 4 * 256 + depth + 1) in
    let _p2 = rs_push(rst + (_p1 & 0), sp_p, 0, 32, 0) in
    let _p3 = rs_push(rst + (_p2 & 0), sp_p, 2, bin_op_sym_p(g, fl), bin_op_sym_l(fl)) in
    let _p4 = rs_push(rst + (_p3 & 0), sp_p, 0, 32, 0) in
    let _p5 = rs_push(rst + (_p4 & 0), sp_p, 1, nd_a(g, ch, 0), 4 * 256 + depth + 1) in
    let _p6 = (pp > 3) ? rs_push(rst + (_p5 & 0), sp_p, 0, 40, 0) : 0 in
    (_p0 + _p1 + _p2 + _p3 + _p4 + _p5 + _p6) & 0
  ) : (
    let _p1 = rs_push(rst, sp_p, 1, ch, 7 * 256 + depth + 1) in
    let _p2 = rs_push(rst + (_p1 & 0), sp_p, 0, 33, 0) in
    (_p1 + _p2) & 0
  );

fn render_op_if(g:int, rst:int, sp_p:int, a:int, pp:int, depth:int) -> int =
  let _p0 = (pp > 1) ? rs_push(rst, sp_p, 0, 41, 0) : 0 in
  let _p1 = rs_push(rst + (_p0 & 0), sp_p, 1, nd_a(g, a, 2), 1 * 256 + depth + 1) in
  let _p2 = rs_push(rst + (_p1 & 0), sp_p, 2, (g_sp(g) + 360), 3) in
  let _p3 = rs_push(rst + (_p2 & 0), sp_p, 1, nd_a(g, a, 1), 1 * 256 + depth + 1) in
  let _p4 = rs_push(rst + (_p3 & 0), sp_p, 2, (g_sp(g) + 352), 3) in
  let _p5 = rs_push(rst + (_p4 & 0), sp_p, 1, nd_a(g, a, 0), 1 * 256 + depth + 1) in
  let _p6 = (pp > 1) ? rs_push(rst + (_p5 & 0), sp_p, 0, 40, 0) : 0 in
  (_p0 + _p1 + _p2 + _p3 + _p4 + _p5 + _p6) & 0;

fn render_op_call(g:int, rst:int, sp_p:int, a:int, na:int, depth:int) -> int =
  let _p0 = rs_push(rst, sp_p, 0, 41, 0) in
  let _pa = (na > 0) ? iterate(rs_push_call_args_step, na, wr64le(wr64le(wr64le(wr64le(wr64le(wr64le(g_scr(g) + 2048, 0, na - 1), 8, g), 16, a), 24, depth), 32, rst + (_p0 & 0)), 40, sp_p)) : 0 in
  let _p1 = rs_push(rst + ((_p0 + _pa) & 0), sp_p, 0, 40, 0) in
  let _p2 = rs_push(rst + (_p1 & 0), sp_p, 4, nd_so(g, a), nd_sl(g, a)) in
  (_p0 + _pa + _p1 + _p2) & 0;

