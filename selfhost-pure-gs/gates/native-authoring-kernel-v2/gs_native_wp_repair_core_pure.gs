/// Module: gs_native_wp_repair_core_pure — pure-GS native WP repair kernel and buffer encoding helpers.
/// Contract: deterministic zero-libc transform logic operating on caller-owned scratch/state buffers.
/// Safety: callers maintain buffer bounds and state layout invariants; integer status codes signal ok vs error.

import "std/slice.gs"

// Pure-GS zero-libc replacement for selfhost-pure-gs/gates/native-authoring-kernel-v2/gs_native_wp_repair_core.c
// Built with: gs_driver_p3.elf --det-compile gs_native_wp_repair_core_pure.gs gs_native_wp_repair_core.elf --cli --no-isolate --regions 0 --scalars 0

/// Write a sequence of bytes into the destination buffer.
fn nwrc18_wr_bn(b:int, off:int, w:int, n:int) -> int =
  let b0 = bslice_wr_b(b, off, w & 255) in
  let b1 = n > 1 ? bslice_wr_b(b0, off + 1, (w >> 8) & 255) : b0 in
  let b2 = n > 2 ? bslice_wr_b(b1, off + 2, (w >> 16) & 255) : b1 in
  let b3 = n > 3 ? bslice_wr_b(b2, off + 3, (w >> 24) & 255) : b2 in
  let b4 = n > 4 ? bslice_wr_b(b3, off + 4, (w >> 32) & 255) : b3 in
  let b5 = n > 5 ? bslice_wr_b(b4, off + 5, (w >> 40) & 255) : b4 in
  let b6 = n > 6 ? bslice_wr_b(b5, off + 6, (w >> 48) & 255) : b5 in
  n > 7 ? bslice_wr_b(b6, off + 7, (w >> 56) & 255) : b6;
/// Low-level little-endian buffer accessor: rd32le.
/// Args: p, off.
/// Returns: int result.
/// Effect/Safety: performs I/O or syscall operations; caller must validate inputs and handle error codes.
fn w22_gs_native_wp_repair_core_pure_11c496_rd32le(p:int, off:int) -> int =
  bslice_ub(p, off) | (bslice_ub(p, off + 1) << 8) | (bslice_ub(p, off + 2) << 16) | (bslice_ub(p, off + 3) << 24);
/// Read a big-endian 32-bit unsigned integer from the buffer.
/// Returns: int result.
fn nwrc_rd32be(p:int, off:int) -> int =
  ((bslice_ub(p, off) << 24) | (bslice_ub(p, off + 1) << 16) | (bslice_ub(p, off + 2) << 8) | bslice_ub(p, off + 3)) & 4294967295;
/// Low-level little-endian buffer accessor: rd64le.
/// Args: p, off.
/// Returns: int result.
/// Effect/Safety: performs I/O or syscall operations; caller must validate inputs and handle error codes.
fn w22_gs_native_wp_repair_core_pure_11c496_rd64le(p:int, off:int) -> int =
  (w22_gs_native_wp_repair_core_pure_11c496_rd32le(p, off) & 4294967295) | ((w22_gs_native_wp_repair_core_pure_11c496_rd32le(p, off + 4) & 4294967295) << 32);
/// Low-level little-endian buffer accessor: wr32le.
/// Returns: int result.
/// Effect/Safety: performs I/O or syscall operations; caller must validate inputs and handle error codes.
fn w22_gs_native_wp_repair_core_pure_11c496_wr32le(b:int, off:int, v:int) -> int =
  let b1 = bslice_wr_b(b, off, v) in let b2 = bslice_wr_b(b1, off + 1, v >> 8) in
  let b3 = bslice_wr_b(b2, off + 2, v >> 16) in bslice_wr_b(b3, off + 3, v >> 24);
/// Write a big-endian 32-bit unsigned integer into the buffer.
/// Returns: int result.
fn nwrc_wr32be(b:int, off:int, v:int) -> int =
  let b1 = bslice_wr_b(b, off, v >> 24) in let b2 = bslice_wr_b(b1, off + 1, v >> 16) in
  let b3 = bslice_wr_b(b2, off + 2, v >> 8) in bslice_wr_b(b3, off + 3, v);
/// Low-level little-endian buffer accessor: wr64le.
/// Returns: int result.
/// Effect/Safety: performs I/O or syscall operations; caller must validate inputs and handle error codes.
fn w22_gs_native_wp_repair_core_pure_11c496_wr64le(b:int, off:int, v:int) -> int =
  let b1 = w22_gs_native_wp_repair_core_pure_11c496_wr32le(b, off, v & 4294967295) in w22_gs_native_wp_repair_core_pure_11c496_wr32le(b1, off + 4, (v >> 32) & 4294967295);

/// Return capability effect constant for mmap operations.
effect(mmap) fn nwr_fx_mmap(n:int) -> int = sys_mmap_rw(n);
/// Return capability effect constant for read operations.
effect(read) fn nwr_fx_read(fd:int, buf:int, n:int) -> int = sys_read(fd, buf, n);
/// Return capability effect constant for write operations.
effect(write) fn nwr_fx_write(fd:int, buf:int, n:int) -> int = sys_write(fd, buf, n);
/// Return capability effect constant for close operations.
effect(close) fn nwr_fx_close(fd:int) -> int = sys_close(fd);
/// Return capability effect constant for fstat operations.
effect(fstat) fn nwr_fx_fstat(fd:int, st:int) -> int = sys_fstat(fd, st);
/// Return capability effect constant for openat operations.
effect(openat) fn nwr_fx_openat(dfd:int, p:int, fl:int, mode:int) -> int = sys_openat(dfd, p, fl, mode);
/// Return capability effect constant for clock_gettime operations.
effect(clock_gettime) fn nwr_fx_clock_gettime(cid:int, tp:int) -> int = sys_clock_gettime(cid, tp);
/// Return capability effect constant for exit operations.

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

/// Return global arena offset pointer for src in.
effect(mmap) fn g_src_in(g:int) -> int = w22_gs_native_wp_repair_core_pure_11c496_rd64le(g, 0);
/// Return global arena offset pointer for work a.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn g_work_a(g:int) -> int = w22_gs_native_wp_repair_core_pure_11c496_rd64le(g, 8);
/// Return global arena offset pointer for work b.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn g_work_b(g:int) -> int = w22_gs_native_wp_repair_core_pure_11c496_rd64le(g, 16);
/// Return global arena offset pointer for out src.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn g_out_src(g:int) -> int = w22_gs_native_wp_repair_core_pure_11c496_rd64le(g, 24);
/// Return global arena offset pointer for out.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn nwrc18_g_out(g:int) -> int = w22_gs_native_wp_repair_core_pure_11c496_rd64le(g, 32);
/// Return global arena offset pointer for opos.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn nwrc_g_opos(g:int) -> int = w22_gs_native_wp_repair_core_pure_11c496_rd64le(g, 40);
/// Return global arena offset pointer for pool.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn g_pool(g:int) -> int = w22_gs_native_wp_repair_core_pure_11c496_rd64le(g, 48);
/// Return global arena offset pointer for pool pos.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn g_pool_pos(g:int) -> int = w22_gs_native_wp_repair_core_pure_11c496_rd64le(g, 56);
/// Return global arena offset pointer for sp.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn nwrc_g_sp(g:int) -> int = w22_gs_native_wp_repair_core_pure_11c496_rd64le(g, 64);
/// Return global arena offset pointer for nodes.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn g_nodes(g:int) -> int = w22_gs_native_wp_repair_core_pure_11c496_rd64le(g, 72);
/// Return global arena offset pointer for node cnt.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn g_node_cnt(g:int) -> int = w22_gs_native_wp_repair_core_pure_11c496_rd64le(g, 80);
/// Return global arena offset pointer for fns.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn g_fns(g:int) -> int = w22_gs_native_wp_repair_core_pure_11c496_rd64le(g, 88);
/// Return global arena offset pointer for fn cnt.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn g_fn_cnt(g:int) -> int = w22_gs_native_wp_repair_core_pure_11c496_rd64le(g, 96);
/// Return global arena offset pointer for calls.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn g_calls(g:int) -> int = w22_gs_native_wp_repair_core_pure_11c496_rd64le(g, 104);
/// Return global arena offset pointer for call cnt.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn g_call_cnt(g:int) -> int = w22_gs_native_wp_repair_core_pure_11c496_rd64le(g, 112);
/// Return global arena offset pointer for guards.
fn g_guards(g:int) -> int = w22_gs_native_wp_repair_core_pure_11c496_rd64le(g, 120);
/// Return global arena offset pointer for guard cnt.
fn g_guard_cnt(g:int) -> int = w22_gs_native_wp_repair_core_pure_11c496_rd64le(g, 128);
/// Return global arena offset pointer for pruned.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn g_pruned(g:int) -> int = w22_gs_native_wp_repair_core_pure_11c496_rd64le(g, 136);
/// Return global arena offset pointer for pruned cnt.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn g_pruned_cnt(g:int) -> int = w22_gs_native_wp_repair_core_pure_11c496_rd64le(g, 144);
/// Return global arena offset pointer for filters.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn g_filters(g:int) -> int = w22_gs_native_wp_repair_core_pure_11c496_rd64le(g, 152);
/// Return global arena offset pointer for filter cnt.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn g_filter_cnt(g:int) -> int = w22_gs_native_wp_repair_core_pure_11c496_rd64le(g, 160);
/// Return global arena offset pointer for topo ord.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn g_topo_ord(g:int) -> int = w22_gs_native_wp_repair_core_pure_11c496_rd64le(g, 168);
/// Return global arena offset pointer for topo cnt.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn g_topo_cnt(g:int) -> int = w22_gs_native_wp_repair_core_pure_11c496_rd64le(g, 176);
/// Return global arena offset pointer for topo vis.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn g_topo_vis(g:int) -> int = w22_gs_native_wp_repair_core_pure_11c496_rd64le(g, 184);
/// Return global arena offset pointer for eff reqs.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn g_eff_reqs(g:int) -> int = w22_gs_native_wp_repair_core_pure_11c496_rd64le(g, 192);
/// Return global arena offset pointer for eff req cnt.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn g_eff_req_cnt(g:int) -> int = w22_gs_native_wp_repair_core_pure_11c496_rd64le(g, 200);
/// Return global arena offset pointer for atoms.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn g_atoms(g:int) -> int = w22_gs_native_wp_repair_core_pure_11c496_rd64le(g, 208);
/// Return global arena offset pointer for atom lens.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn g_atom_lens(g:int) -> int = w22_gs_native_wp_repair_core_pure_11c496_rd64le(g, 216);
/// Return global arena offset pointer for atom cnt.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn g_atom_cnt(g:int) -> int = w22_gs_native_wp_repair_core_pure_11c496_rd64le(g, 224);
/// Return global arena offset pointer for atom asts.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn g_atom_asts(g:int) -> int = w22_gs_native_wp_repair_core_pure_11c496_rd64le(g, 232);
/// Return global arena offset pointer for parse err.
fn g_parse_err(g:int) -> int = w22_gs_native_wp_repair_core_pure_11c496_rd64le(g, 240);
/// Return global arena offset pointer for mode used.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn g_mode_used(g:int) -> int = w22_gs_native_wp_repair_core_pure_11c496_rd64le(g, 248);
/// Return global arena offset pointer for scr.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn nwrc_g_scr(g:int) -> int = w22_gs_native_wp_repair_core_pure_11c496_rd64le(g, 256);
/// Return global arena offset pointer for stk.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn g_stk(g:int) -> int = w22_gs_native_wp_repair_core_pure_11c496_rd64le(g, 264);
/// Return global arena offset pointer for work.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn g_work(g:int) -> int = w22_gs_native_wp_repair_core_pure_11c496_rd64le(g, 272);
/// Return global arena offset pointer for sha.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn g_sha(g:int) -> int = w22_gs_native_wp_repair_core_pure_11c496_rd64le(g, 280);
/// Return global arena offset pointer for hex.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn g_hex(g:int) -> int = w22_gs_native_wp_repair_core_pure_11c496_rd64le(g, 288);
/// Return global arena offset pointer for stat.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn g_stat(g:int) -> int = w22_gs_native_wp_repair_core_pure_11c496_rd64le(g, 296);
/// Return global arena offset pointer for t0.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn g_t0(g:int) -> int = w22_gs_native_wp_repair_core_pure_11c496_rd64le(g, 304);
/// Return global arena offset pointer for t1.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn g_t1(g:int) -> int = w22_gs_native_wp_repair_core_pure_11c496_rd64le(g, 312);

// Node / Fn / Call / Guard pointer helpers
/// AST node helper: p.
/// Args: g, id.
/// Returns: int result.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn nd_p(g:int, id:int) -> int = g_nodes(g) + id * 192;
/// AST node helper: op.
/// Args: g, id.
/// Returns: int result.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn nd_op(g:int, id:int) -> int = w22_gs_native_wp_repair_core_pure_11c496_rd64le(nd_p(g, id), 0);
/// AST node helper: na.
/// Args: g, id.
/// Returns: int result.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn nd_na(g:int, id:int) -> int = w22_gs_native_wp_repair_core_pure_11c496_rd64le(nd_p(g, id), 8);
/// AST node helper: bv.
/// Args: g, id.
/// Returns: int result.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn nd_bv(g:int, id:int) -> int = w22_gs_native_wp_repair_core_pure_11c496_rd64le(nd_p(g, id), 16);
/// AST node helper: iv.
/// Args: g, id.
/// Returns: int result.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn nd_iv(g:int, id:int) -> int = w22_gs_native_wp_repair_core_pure_11c496_rd64le(nd_p(g, id), 24);
/// AST node helper: so.
/// Args: g, id.
/// Returns: int result.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn nd_so(g:int, id:int) -> int = w22_gs_native_wp_repair_core_pure_11c496_rd64le(nd_p(g, id), 32);
/// AST node helper: sl.
/// Args: g, id.
/// Returns: int result.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn nd_sl(g:int, id:int) -> int = w22_gs_native_wp_repair_core_pure_11c496_rd64le(nd_p(g, id), 40);
/// AST node helper: a.
/// Args: g, id, i.
/// Returns: int result.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn nd_a(g:int, id:int, i:int) -> int = w22_gs_native_wp_repair_core_pure_11c496_rd64le(nd_p(g, id), 48 + i * 8);

/// WP-repair core helper: fn p.
/// Returns: int result.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn fn_p(g:int, i:int) -> int = g_fns(g) + i * 1792;
/// WP-repair core helper: cs p.
/// Returns: int result.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn cs_p(g:int, i:int) -> int = g_calls(g) + i * 288;
/// WP-repair core helper: gd p.
/// Returns: int result.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn gd_p(g:int, i:int) -> int = g_guards(g) + i * 640;
/// WP-repair core helper: pr p.
/// Returns: int result.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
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
/// String/whitespace/slice helper for WP-repair: selftest.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn ws_selftest(p:int) -> int =
  let _w0 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(p, 0, 7310580710873705773) in
  let _w3 = nwrc18_wr_bn(p, 8, 29811, 3) in
  0 + ((_w0 + _w3) & 0);
/// String/whitespace/slice helper for WP-repair: mode.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn ws_mode(p:int) -> int =
  let _w6 = nwrc18_wr_bn(p, 16, 111482040560941, 7) in
  0 + ((_w6) & 0);
/// String/whitespace/slice helper for WP-repair: fn flag.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn ws_fn_flag(p:int) -> int =
  let _w4 = nwrc18_wr_bn(p, 24, 1852189997, 5) in
  0 + ((_w4) & 0);
/// String/whitespace/slice helper for WP-repair: no prune.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn ws_no_prune(p:int) -> int =
  let _w0 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(p, 32, 8462949990227914029) in
  let _w3 = nwrc18_wr_bn(p, 40, 25966, 3) in
  0 + ((_w0 + _w3) & 0);
/// String/whitespace/slice helper for WP-repair: emit source.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn ws_emit_source(p:int) -> int =
  let _w0 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(p, 48, 8299417684469427501) in
  let _w6 = nwrc18_wr_bn(p, 56, 435460142447, 6) in
  0 + ((_w0 + _w6) & 0);
/// String/whitespace/slice helper for WP-repair: json flag.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn ws_json_flag(p:int) -> int =
  let _w6 = nwrc18_wr_bn(p, 64, 121424956763437, 7) in
  0 + ((_w6) & 0);
/// String/whitespace/slice helper for WP-repair: auto.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn ws_auto(p:int) -> int =
  let _w4 = nwrc18_wr_bn(p, 72, 1869903201, 5) in
  0 + ((_w4) & 0);
/// String/whitespace/slice helper for WP-repair: callee.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn ws_callee(p:int) -> int =
  let _w6 = nwrc18_wr_bn(p, 80, 111486285144419, 7) in
  0 + ((_w6) & 0);
/// String/whitespace/slice helper for WP-repair: ensures.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn ws_ensures(p:int) -> int =
  let _w0 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(p, 88, 32481164592901733) in
  0 + ((_w0) & 0);
/// String/whitespace/slice helper for WP-repair: both.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn ws_both(p:int) -> int =
  let _w4 = nwrc18_wr_bn(p, 96, 1752461154, 5) in
  0 + ((_w4) & 0);
/// String/whitespace/slice helper for WP-repair: fn kw.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn ws_fn_kw(p:int) -> int =
  let _w2 = nwrc18_wr_bn(p, 104, 28262, 3) in
  0 + ((_w2) & 0);
/// String/whitespace/slice helper for WP-repair: true kw.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn ws_true_kw(p:int) -> int =
  let _w4 = nwrc18_wr_bn(p, 112, 1702195828, 5) in
  0 + ((_w4) & 0);
/// String/whitespace/slice helper for WP-repair: false kw.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn ws_false_kw(p:int) -> int =
  let _w5 = nwrc18_wr_bn(p, 120, 435728179558, 6) in
  0 + ((_w5) & 0);
/// String/whitespace/slice helper for WP-repair: if kw.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn ws_if_kw(p:int) -> int =
  let _w2 = nwrc18_wr_bn(p, 128, 26217, 3) in
  0 + ((_w2) & 0);
/// String/whitespace/slice helper for WP-repair: then kw.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn ws_then_kw(p:int) -> int =
  let _w4 = nwrc18_wr_bn(p, 136, 1852139636, 5) in
  0 + ((_w4) & 0);
/// String/whitespace/slice helper for WP-repair: else kw.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn ws_else_kw(p:int) -> int =
  let _w4 = nwrc18_wr_bn(p, 144, 1702063205, 5) in
  0 + ((_w4) & 0);
/// String/whitespace/slice helper for WP-repair: let kw.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn ws_let_kw(p:int) -> int =
  let _w3 = nwrc18_wr_bn(p, 152, 7628140, 4) in
  0 + ((_w3) & 0);
/// String/whitespace/slice helper for WP-repair: in kw.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn ws_in_kw(p:int) -> int =
  let _w2 = nwrc18_wr_bn(p, 160, 28265, 3) in
  0 + ((_w2) & 0);
/// String/whitespace/slice helper for WP-repair: requires kw.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn ws_requires_kw(p:int) -> int =
  let _w0 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(p, 168, 8315178084276987250) in
  let _w1 = bslice_wr_b(p, 176, 0) in
  0 + ((_w0 + _w1) & 0);
/// String/whitespace/slice helper for WP-repair: ensures kw.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn ws_ensures_kw(p:int) -> int =
  let _w0 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(p, 184, 32481164592901733) in
  0 + ((_w0) & 0);
/// String/whitespace/slice helper for WP-repair: result kw.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn ws_result_kw(p:int) -> int =
  let _w6 = nwrc18_wr_bn(p, 192, 128009175786866, 7) in
  0 + ((_w6) & 0);
/// String/whitespace/slice helper for WP-repair: lparen.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn ws_lparen(p:int) -> int =
  let _w1 = nwrc18_wr_bn(p, 200, 40, 2) in
  0 + ((_w1) & 0);
/// String/whitespace/slice helper for WP-repair: rparen.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn ws_rparen(p:int) -> int =
  let _w1 = nwrc18_wr_bn(p, 208, 41, 2) in
  0 + ((_w1) & 0);
/// String/whitespace/slice helper for WP-repair: comma.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn ws_comma(p:int) -> int =
  let _w1 = nwrc18_wr_bn(p, 216, 44, 2) in
  0 + ((_w1) & 0);
/// String/whitespace/slice helper for WP-repair: colon.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn ws_colon(p:int) -> int =
  let _w1 = nwrc18_wr_bn(p, 224, 58, 2) in
  0 + ((_w1) & 0);
/// String/whitespace/slice helper for WP-repair: semi.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn ws_semi(p:int) -> int =
  let _w1 = nwrc18_wr_bn(p, 232, 59, 2) in
  0 + ((_w1) & 0);
/// String/whitespace/slice helper for WP-repair: eq.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn ws_eq(p:int) -> int =
  let _w1 = nwrc18_wr_bn(p, 240, 61, 2) in
  0 + ((_w1) & 0);
/// String/whitespace/slice helper for WP-repair: qmark.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn ws_qmark(p:int) -> int =
  let _w1 = nwrc18_wr_bn(p, 248, 63, 2) in
  0 + ((_w1) & 0);
/// String/whitespace/slice helper for WP-repair: arrow.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn ws_arrow(p:int) -> int =
  let _w2 = nwrc18_wr_bn(p, 256, 15917, 3) in
  0 + ((_w2) & 0);
/// String/whitespace/slice helper for WP-repair: plus.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn ws_plus(p:int) -> int =
  let _w1 = nwrc18_wr_bn(p, 264, 43, 2) in
  0 + ((_w1) & 0);
/// String/whitespace/slice helper for WP-repair: minus.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn ws_minus(p:int) -> int =
  let _w1 = nwrc18_wr_bn(p, 272, 45, 2) in
  0 + ((_w1) & 0);
/// String/whitespace/slice helper for WP-repair: star.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn ws_star(p:int) -> int =
  let _w1 = nwrc18_wr_bn(p, 280, 42, 2) in
  0 + ((_w1) & 0);
/// String/whitespace/slice helper for WP-repair: eqeq.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn ws_eqeq(p:int) -> int =
  let _w2 = nwrc18_wr_bn(p, 288, 15677, 3) in
  0 + ((_w2) & 0);
/// String/whitespace/slice helper for WP-repair: ne.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn ws_ne(p:int) -> int =
  let _w2 = nwrc18_wr_bn(p, 296, 15649, 3) in
  0 + ((_w2) & 0);
/// String/whitespace/slice helper for WP-repair: lt.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn ws_lt(p:int) -> int =
  let _w1 = nwrc18_wr_bn(p, 304, 60, 2) in
  0 + ((_w1) & 0);
/// String/whitespace/slice helper for WP-repair: le.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn ws_le(p:int) -> int =
  let _w2 = nwrc18_wr_bn(p, 312, 15676, 3) in
  0 + ((_w2) & 0);
/// String/whitespace/slice helper for WP-repair: gt.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn ws_gt(p:int) -> int =
  let _w1 = nwrc18_wr_bn(p, 320, 62, 2) in
  0 + ((_w1) & 0);
/// String/whitespace/slice helper for WP-repair: ge.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn ws_ge(p:int) -> int =
  let _w2 = nwrc18_wr_bn(p, 328, 15678, 3) in
  0 + ((_w2) & 0);
/// String/whitespace/slice helper for WP-repair: and.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn ws_and(p:int) -> int =
  let _w2 = nwrc18_wr_bn(p, 336, 9766, 3) in
  0 + ((_w2) & 0);
/// String/whitespace/slice helper for WP-repair: or.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn ws_or(p:int) -> int =
  let _w2 = nwrc18_wr_bn(p, 344, 31868, 3) in
  0 + ((_w2) & 0);
/// String/whitespace/slice helper for WP-repair: sp q sp.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn ws_sp_q_sp(p:int) -> int =
  let _w3 = nwrc18_wr_bn(p, 352, 2113312, 4) in
  0 + ((_w3) & 0);
/// String/whitespace/slice helper for WP-repair: sp c sp.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn ws_sp_c_sp(p:int) -> int =
  let _w3 = nwrc18_wr_bn(p, 360, 2112032, 4) in
  0 + ((_w3) & 0);
/// String/whitespace/slice helper for WP-repair: sp eq sp.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn ws_sp_eq_sp(p:int) -> int =
  let _w3 = nwrc18_wr_bn(p, 368, 2112800, 4) in
  0 + ((_w3) & 0);
/// String/whitespace/slice helper for WP-repair: sp in sp.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn ws_sp_in_sp(p:int) -> int =
  let _w4 = nwrc18_wr_bn(p, 376, 544106784, 5) in
  0 + ((_w4) & 0);
/// String/whitespace/slice helper for WP-repair: let sp.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn ws_let_sp(p:int) -> int =
  let _w4 = nwrc18_wr_bn(p, 384, 544499052, 5) in
  0 + ((_w4) & 0);
/// String/whitespace/slice helper for WP-repair: comma sp.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn ws_comma_sp(p:int) -> int =
  let _w2 = nwrc18_wr_bn(p, 392, 8236, 3) in
  0 + ((_w2) & 0);
/// String/whitespace/slice helper for WP-repair: sp ge sp.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn ws_sp_ge_sp(p:int) -> int =
  let _w4 = nwrc18_wr_bn(p, 400, 540884512, 5) in
  0 + ((_w4) & 0);
/// String/whitespace/slice helper for WP-repair: sp gt sp.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn ws_sp_gt_sp(p:int) -> int =
  let _w3 = nwrc18_wr_bn(p, 408, 2113056, 4) in
  0 + ((_w3) & 0);
/// String/whitespace/slice helper for WP-repair: req sp.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn ws_req_sp(p:int) -> int =
  let _w0 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(p, 416, 8315178084276987250) in
  let _w2 = nwrc18_wr_bn(p, 424, 32, 2) in
  0 + ((_w0 + _w2) & 0);
/// String/whitespace/slice helper for WP-repair: sp req sp.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn ws_sp_req_sp(p:int) -> int =
  let _w0 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(p, 432, 7310021098310300192) in
  let _w3 = nwrc18_wr_bn(p, 440, 8307, 3) in
  0 + ((_w0 + _w3) & 0);
/// String/whitespace/slice helper for WP-repair: callee pfx.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn ws_callee_pfx(p:int) -> int =
  let _w0 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(p, 448, 16437034934362467) in
  0 + ((_w0) & 0);
/// String/whitespace/slice helper for WP-repair: ensures wp.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn ws_ensures_wp(p:int) -> int =
  let _w0 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(p, 456, 3275072896299658853) in
  let _w3 = nwrc18_wr_bn(p, 464, 28791, 3) in
  0 + ((_w0 + _w3) & 0);
/// String/whitespace/slice helper for WP-repair: m callee.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn ws_m_callee(p:int) -> int =
  let _w0 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(p, 472, 8030604722185727593) in
  let _w1 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(p, 480, 3273098173415187811) in
  let _w2 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(p, 488, 8083228392485052771) in
  let _w3 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(p, 496, 8388346206432224626) in
  let _w10 = nwrc18_wr_bn(p, 504, 123657165631337, 7) in
  0 + ((_w0 + _w1 + _w2 + _w3 + _w10) & 0);
/// String/whitespace/slice helper for WP-repair: m ensures.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn ws_m_ensures(p:int) -> int =
  let _w0 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(p, 512, 8317990377054434672) in
  let _w1 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(p, 520, 7598814351351309172) in
  let _w2 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(p, 528, 8459780386097819247) in
  let _w3 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(p, 536, 8389776691427570273) in
  let _w9 = nwrc18_wr_bn(p, 544, 495690409320, 6) in
  0 + ((_w0 + _w1 + _w2 + _w3 + _w9) & 0);
/// String/whitespace/slice helper for WP-repair: m both.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn ws_m_both(p:int) -> int =
  let _w0 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(p, 552, 8030604722185727593) in
  let _w1 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(p, 560, 3273098173415187811) in
  let _w2 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(p, 568, 8391173058309942881) in
  let _w3 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(p, 576, 8028075806769966947) in
  let _w8 = nwrc18_wr_bn(p, 584, 1886858606, 5) in
  0 + ((_w0 + _w1 + _w2 + _w3 + _w8) & 0);
/// String/whitespace/slice helper for WP-repair: schema k.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn ws_schema_k(p:int) -> int =
  let _w6 = nwrc18_wr_bn(p, 592, 107122480669555, 7) in
  0 + ((_w6) & 0);
/// String/whitespace/slice helper for WP-repair: schema v.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn ws_schema_v(p:int) -> int =
  let _w0 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(p, 600, 3415246321998459751) in
  let _w1 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(p, 608, 8587631623715185006) in
  let _w2 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(p, 616, 8244227728244616560) in
  let _w6 = nwrc18_wr_bn(p, 624, 3307053, 4) in
  0 + ((_w0 + _w1 + _w2 + _w6) & 0);
/// String/whitespace/slice helper for WP-repair: status k.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn ws_status_k(p:int) -> int =
  let _w6 = nwrc18_wr_bn(p, 632, 126948300911731, 7) in
  0 + ((_w6) & 0);
/// String/whitespace/slice helper for WP-repair: st repaired.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn ws_st_repaired(p:int) -> int =
  let _w0 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(p, 640, 7234314173372458354) in
  let _w1 = bslice_wr_b(p, 648, 0) in
  0 + ((_w0 + _w1) & 0);
/// String/whitespace/slice helper for WP-repair: st parse err.
fn ws_st_parse_err(p:int) -> int =
  let _w0 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(p, 656, 8243099582304772464) in
  let _w4 = nwrc18_wr_bn(p, 664, 7499634, 4) in
  0 + ((_w0 + _w4) & 0);
/// String/whitespace/slice helper for WP-repair: st unrepaired.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn ws_st_unrepaired(p:int) -> int =
  let _w0 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(p, 672, 8244227728244633205) in
  let _w3 = nwrc18_wr_bn(p, 680, 25701, 3) in
  0 + ((_w0 + _w3) & 0);
/// String/whitespace/slice helper for WP-repair: strat k.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn ws_strat_k(p:int) -> int =
  let _w0 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(p, 688, 8748072351715980403) in
  let _w1 = bslice_wr_b(p, 696, 0) in
  0 + ((_w0 + _w1) & 0);
/// String/whitespace/slice helper for WP-repair: strat v.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn ws_strat_v(p:int) -> int =
  let _w0 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(p, 704, 3274247965957584240) in
  let _w1 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(p, 712, 7594316296341516912) in
  let _w2 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(p, 720, 7960520455317580148) in
  let _w9 = nwrc18_wr_bn(p, 728, 126896744786036, 7) in
  0 + ((_w0 + _w1 + _w2 + _w9) & 0);
/// String/whitespace/slice helper for WP-repair: method k.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn ws_method_k(p:int) -> int =
  let _w6 = nwrc18_wr_bn(p, 736, 110429656606061, 7) in
  0 + ((_w6) & 0);
/// String/whitespace/slice helper for WP-repair: hash k.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn ws_hash_k(p:int) -> int =
  let _w0 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(p, 744, 7163384699739268467) in
  let _w5 = nwrc18_wr_bn(p, 752, 1752392008, 5) in
  0 + ((_w0 + _w5) & 0);
/// String/whitespace/slice helper for WP-repair: elapsed k.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn ws_elapsed_k(p:int) -> int =
  let _w0 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(p, 760, 6153154537376017509) in
  let _w2 = nwrc18_wr_bn(p, 768, 115, 2) in
  0 + ((_w0 + _w2) & 0);
/// String/whitespace/slice helper for WP-repair: fnparsed k.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn ws_fnparsed_k(p:int) -> int =
  let _w0 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(p, 776, 7957695015192261990) in
  let _w1 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(p, 784, 28259044185690227) in
  0 + ((_w0 + _w1) & 0);
/// String/whitespace/slice helper for WP-repair: inj pfx.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn ws_inj_pfx(p:int) -> int =
  let _w0 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(p, 792, 8386658438887318060) in
  let _w1 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(p, 800, 8314896574937785445) in
  let _w5 = nwrc18_wr_bn(p, 808, 5978658, 4) in
  0 + ((_w0 + _w1 + _w5) & 0);
/// String/whitespace/slice helper for WP-repair: pru pfx.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn ws_pru_pfx(p:int) -> int =
  let _w0 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(p, 816, 7234309827150750252) in
  let _w1 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(p, 824, 4189037478660896071) in
  let _w3 = nwrc18_wr_bn(p, 832, 91, 2) in
  0 + ((_w0 + _w1 + _w3) & 0);
/// String/whitespace/slice helper for WP-repair: src pfx.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn ws_src_pfx(p:int) -> int =
  let _w0 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(p, 840, 7305808869231632940) in
  let _w3 = nwrc18_wr_bn(p, 848, 14882, 3) in
  0 + ((_w0 + _w3) & 0);
/// String/whitespace/slice helper for WP-repair: fn k.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn ws_fn_k(p:int) -> int =
  let _w0 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(p, 856, 7957695015192261990) in
  let _w1 = bslice_wr_b(p, 864, 0) in
  0 + ((_w0 + _w1) & 0);
/// String/whitespace/slice helper for WP-repair: guard k.
fn ws_guard_k(p:int) -> int =
  let _w5 = nwrc18_wr_bn(p, 872, 431415719271, 6) in
  0 + ((_w5) & 0);
/// String/whitespace/slice helper for WP-repair: origin k.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn ws_origin_k(p:int) -> int =
  let _w6 = nwrc18_wr_bn(p, 880, 121398985585263, 7) in
  0 + ((_w6) & 0);
/// String/whitespace/slice helper for WP-repair: usage msg.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn ws_usage_msg(p:int) -> int =
  let _w0 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(p, 888, 7431003592361866101) in
  let _w1 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(p, 896, 7311146993654325107) in
  let _w2 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(p, 904, 7021223360972486495) in
  let _w3 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(p, 912, 3343204121126597225) in
  let _w4 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(p, 920, 8299339557722549349) in
  let _w5 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(p, 928, 2338620986093890661) in
  let _w6 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(p, 936, 7237123167009579132) in
  let _w7 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(p, 944, 7168727252843176037) in
  let _w8 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(p, 952, 7954901091754994785) in
  let _w9 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(p, 960, 8026114320992728435) in
  let _w10 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(p, 968, 7362590835228895348) in
  let _w11 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(p, 976, 2332131702508232814) in
  let _w12 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(p, 984, 8246140874328452443) in
  let _w13 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(p, 992, 3255358300222746229) in
  let _w14 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(p, 1000, 8462108863916240229) in
  let _w15 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(p, 1008, 7594823931310465906) in
  let _w16 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(p, 1016, 746821778586625388) in
  let _w17 = bslice_wr_b(p, 1024, 0) in
  0 + ((_w0 + _w1 + _w2 + _w3 + _w4 + _w5 + _w6 + _w7 + _w8 + _w9 + _w10 + _w11 + _w12 + _w13 + _w14 + _w15 + _w16 + _w17) & 0);
/// String/whitespace/slice helper for WP-repair: err flag.
fn ws_err_flag(p:int) -> int =
  let _w0 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(p, 1032, 8439809964862763621) in
  let _w1 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(p, 1040, 7359003250373061486) in
  let _w6 = nwrc18_wr_bn(p, 1048, 174547308, 5) in
  0 + ((_w0 + _w1 + _w6) & 0);
/// String/whitespace/slice helper for WP-repair: err open.
fn ws_err_open(p:int) -> int =
  let _w0 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(p, 1056, 7358946054293844581) in
  let _w1 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(p, 1064, 8031079651078859105) in
  let _w2 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(p, 1072, 7309940803696095008) in
  let _w3 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(p, 1080, 8029390861281031527) in
  let _w4 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(p, 1088, 7956009434171518318) in
  let _w5 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(p, 1096, 2926266066280555) in
  0 + ((_w0 + _w1 + _w2 + _w3 + _w4 + _w5) & 0);
/// String/whitespace/slice helper for WP-repair: st pfx.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn ws_st_pfx(p:int) -> int =
  let _w0 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(p, 1104, 5278588496919875671) in
  let _w1 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(p, 1112, 5495890588607078226) in
  let _w2 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(p, 1120, 9071333103457350) in
  0 + ((_w0 + _w1 + _w2) & 0);
/// String/whitespace/slice helper for WP-repair: st sfx.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn ws_st_sfx(p:int) -> int =
  let _w0 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(p, 1128, 744029903428531759) in
  let _w1 = bslice_wr_b(p, 1136, 0) in
  0 + ((_w0 + _w1) & 0);
/// String/whitespace/slice helper for WP-repair: t1.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn ws_t1(p:int) -> int =
  let _w0 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(p, 1144, 2911121297375260262) in
  let _w1 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(p, 1152, 2317511500280904312) in
  let _w2 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(p, 1160, 8315178084276987250) in
  let _w3 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(p, 1168, 4404573350607747104) in
  let _w4 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(p, 1176, 7863406333926275104) in
  let _w5 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(p, 1184, 7946918452984833129) in
  let _w6 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(p, 1192, 7018134480047057268) in
  let _w7 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(p, 1200, 2968189007604295782) in
  let _w8 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(p, 1208, 8101821937302768187) in
  let _w9 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(p, 1216, 2987133713205852712) in
  let _w10 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(p, 1224, 8802395875660807456) in
  let _w11 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(p, 1232, 2879797887773472) in
  0 + ((_w0 + _w1 + _w2 + _w3 + _w4 + _w5 + _w6 + _w7 + _w8 + _w9 + _w10 + _w11) & 0);
/// String/whitespace/slice helper for WP-repair: t2.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn ws_t2(p:int) -> int =
  let _w0 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(p, 1240, 2322300672770338406) in
  let _w1 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(p, 1248, 2323344073927454281) in
  let _w2 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(p, 1256, 8463229505374547529) in
  let _w3 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(p, 1264, 8463219665604404594) in
  let _w4 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(p, 1272, 2319389255503213676) in
  let _w5 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(p, 1280, 4266351600193773629) in
  let _w7 = nwrc18_wr_bn(p, 1288, 10, 2) in
  0 + ((_w0 + _w1 + _w2 + _w3 + _w4 + _w5 + _w7) & 0);
/// String/whitespace/slice helper for WP-repair: t2 exp.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn ws_t2_exp(p:int) -> int =
  let _w6 = nwrc18_wr_bn(p, 1296, 58412582707320, 7) in
  0 + ((_w6) & 0);
/// String/whitespace/slice helper for WP-repair: t3.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn ws_t3(p:int) -> int =
  let _w0 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(p, 1304, 8025259927371017830) in
  let _w1 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(p, 1312, 8389723558606547051) in
  let _w2 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(p, 1320, 8389723558668738601) in
  let _w3 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(p, 1328, 8315178135782843680) in
  let _w4 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(p, 1336, 2338613358215131680) in
  let _w5 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(p, 1344, 2891378169227525438) in
  let _w6 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(p, 1352, 4548688538668769400) in
  let _w7 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(p, 1360, 2988187969197733920) in
  let _w10 = nwrc18_wr_bn(p, 1368, 2619, 3) in
  0 + ((_w0 + _w1 + _w2 + _w3 + _w4 + _w5 + _w6 + _w7 + _w10) & 0);
/// String/whitespace/slice helper for WP-repair: t4.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn ws_t4(p:int) -> int =
  let _w0 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(p, 1376, 7309461378016767590) in
  let _w1 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(p, 1384, 8389723558605891698) in
  let _w2 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(p, 1392, 8389723558668738601) in
  let _w3 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(p, 1400, 7310021098310300192) in
  let _w4 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(p, 1408, 3539896644154564723) in
  let _w5 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(p, 1416, 7352754685809074224) in
  let _w6 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(p, 1424, 8243113905717715054) in
  let _w7 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(p, 1432, 2987133713205852200) in
  let _w8 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(p, 1440, 2338615366864743712) in
  let _w9 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(p, 1448, 8315178084276987250) in
  let _w10 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(p, 1456, 2319389255503214624) in
  let _w11 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(p, 1464, 3467839050117292093) in
  let _w12 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(p, 1472, 7309461378016755488) in
  let _w13 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(p, 1480, 3467835622884386930) in
  let _w16 = nwrc18_wr_bn(p, 1488, 2619, 3) in
  0 + ((_w0 + _w1 + _w2 + _w3 + _w4 + _w5 + _w6 + _w7 + _w8 + _w9 + _w10 + _w11 + _w12 + _w13 + _w16) & 0);
/// String/whitespace/slice helper for WP-repair: t4 exp.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn ws_t4_exp(p:int) -> int =
  let _w0 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(p, 1496, 13564813418307704) in
  0 + ((_w0) & 0);
/// String/whitespace/slice helper for WP-repair: t5.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn ws_t5(p:int) -> int =
  let _w0 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(p, 1504, 4206687719589441126) in
  let _w1 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(p, 1512, 4480272566722644256) in
  let _w2 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(p, 1520, 8171062582651537696) in
  let _w3 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(p, 1528, 2333181761949952373) in
  let _w4 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(p, 1536, 6998661029389417790) in
  let _w5 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(p, 1544, 2896490899341445691) in
  let _w6 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(p, 1552, 2317511500280904290) in
  let _w7 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(p, 1560, 8223700936600600109) in
  let _w8 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(p, 1568, 2338324173605400933) in
  let _w9 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(p, 1576, 2319407822632001634) in
  let _w10 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(p, 1584, 2336917450783858749) in
  let _w11 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(p, 1592, 8658279545045282658) in
  let _w12 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(p, 1600, 3251644511004729402) in
  let _w13 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(p, 1608, 2323048667231625278) in
  let _w14 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(p, 1616, 2317981795693900135) in
  let _w15 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(p, 1624, 2879799062704743) in
  0 + ((_w0 + _w1 + _w2 + _w3 + _w4 + _w5 + _w6 + _w7 + _w8 + _w9 + _w10 + _w11 + _w12 + _w13 + _w14 + _w15) & 0);
/// String/whitespace/slice helper for WP-repair: t6.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn ws_t6(p:int) -> int =
  let _w0 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(p, 1632, 7308057357402009190) in
  let _w1 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(p, 1640, 8389723558606547054) in
  let _w2 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(p, 1648, 3107615856620544041) in
  let _w6 = nwrc18_wr_bn(p, 1656, 670496, 4) in
  0 + ((_w0 + _w1 + _w2 + _w6) & 0);
/// Native WP-repair helper: init strings.
/// Returns: int result.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn nwrc18_init_strings(p:int) -> int =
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
/// Native WP-repair helper: is space.
/// Returns: int result.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn nwrc18_is_space(c:int) -> int = (c == 32 || c == 9 || c == 13 || c == 10) ? 1 : 0;
/// Native WP-repair helper: is alnum.
/// Args: c.
/// Returns: int result.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn nwrc18_is_alnum(c:int) -> int = (bslice_is_alpha_us(c) != 0 || bslice_is_digit(c) != 0) ? 1 : 0;


/// Native WP-repair helper: mem zero step.
/// Returns: int result.
fn nwrc18_mem_zero_step(st:int, _k:int) -> int =
  let i = w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 16) in let n = w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 0) in
  (i >= n) ? st : (let _w = bslice_wr_b(w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 8), i, 0) in w22_gs_native_wp_repair_core_pure_11c496_wr64le(st, 16, i + 1) + (_w & 0));
/// Native WP-repair helper: mem zero.
/// Returns: int result.
fn nwrc18_mem_zero(dst:int, n:int, scr:int) -> int =
  (n <= 0) ? 0 : (iterate(nwrc18_mem_zero_step, n, w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(scr, 0, n), 8, dst), 16, 0)) & 0);


/// Native WP-repair helper: len step.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn nwrc18_len_step(st:int, _i:int) -> int =
  (w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 0) != 0) ? st :
  (let p = w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 8) in let n = w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 16) in
   (bslice_ub(p, n) == 0) ? w22_gs_native_wp_repair_core_pure_11c496_wr64le(st, 0, 1) : w22_gs_native_wp_repair_core_pure_11c496_wr64le(st, 16, n + 1));

/// Low-level little-endian buffer accessor: eq.
/// Returns: int result.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn w22_gs_native_wp_repair_core_pure_11c496_str_eq(a:int, al:int, b:int, bl:int, scr:int) -> int =
  (al != bl) ? 0 : bslice_mem_eq_n(a, b, al, scr);
/// WP-repair core helper: str eq lit.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn str_eq_lit(a:int, al:int, lit:int, ll:int, scr:int) -> int =
  w22_gs_native_wp_repair_core_pure_11c496_str_eq(a, al, lit, ll, scr);
/// Native WP-repair core helper: cstr eq lit.
/// Returns: int result.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn nwrc_cstr_eq_lit(a:int, lit:int, ll:int, scr:int) -> int =
  let al = bslice_cstr_len(a, 512) in w22_gs_native_wp_repair_core_pure_11c496_str_eq(a, al, lit, ll, scr);

/// WP-repair core helper: copy str clamp.
/// Args: dst, cap, src, len, out_len_p, scr.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn copy_str_clamp(dst:int, cap:int, src:int, len:int, out_len_p:int, scr:int) -> int =
  let n = (len < cap - 1) ? len : (cap - 1) in
  let _c = (n > 0) ? (bslice_copy_n(dst, 0, src, 0, n) + (scr & 0)) : 0 in
  let _z = bslice_wr_b(dst + (_c & 0), n, 0) in
  let _o = (out_len_p != 0) ? w22_gs_native_wp_repair_core_pure_11c496_wr64le(out_len_p, 0, n) : 0 in
  n + ((_c + _z + _o) & 0);

// Output arena helpers (nwrc18_g_out, g_opos, cap=131072)
/// Native WP-repair helper: out reset.
/// Args: g.
/// Returns: int result.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn nwrc18_out_reset(g:int) -> int = w22_gs_native_wp_repair_core_pure_11c496_wr64le(g, 40, 0);
/// Native WP-repair core helper: out putc.
/// Returns: int result.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn nwrc_out_putc(g:int, c:int) -> int =
  let pos = nwrc_g_opos(g) in
  (pos >= 131072) ? (0 - 1) : (let _w = bslice_wr_b(nwrc18_g_out(g), pos, c) in w22_gs_native_wp_repair_core_pure_11c496_wr64le(g, 40, pos + 1) + (_w & 0));
/// Native WP-repair core helper: out put.
/// Returns: int result.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn nwrc_out_put(g:int, s:int, n:int) -> int =
  (n <= 0) ? 0 :
  (let pos = nwrc_g_opos(g) in
   (pos + n > 131072) ? (0 - 1) :
   (let _c = (bslice_copy_n(nwrc18_g_out(g) + pos, 0, s, 0, n) + (nwrc_g_scr(g) & 0)) in
    w22_gs_native_wp_repair_core_pure_11c496_wr64le(g, 40, pos + n) + (_c & 0)));
/// Native WP-repair helper: fmt digits step.
/// Returns: int result.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn nwrc18_fmt_digits_step(st:int, _k:int) -> int =
  let v = w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 0) in let r = w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 8) in
  (v <= 0) ? st : (let _w = bslice_wr_b(w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 16), r, 48 + (v % 10)) in w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(st, 0, v / 10), 8, r + 1) + (_w & 0));
/// Native WP-repair core helper: out rev step.
/// Returns: int result.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn nwrc_out_rev_step(st:int, _k:int) -> int =
  let i = w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 24) in let r = w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 0) in
  (i >= r) ? st : (let _w = bslice_wr_b(w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 16), i, bslice_ub(w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 8), r - 1 - i)) in w22_gs_native_wp_repair_core_pure_11c496_wr64le(st, 24, i + 1) + (_w & 0));
/// Native WP-repair core helper: out put i64.
/// Effect/Safety: performs I/O or syscall operations; caller must validate inputs and handle error codes.
fn nwrc_out_put_i64(g:int, v:int) -> int =
  let scr = nwrc_g_scr(g) in
  (v == 0) ? nwrc_out_putc(g, 48) :
  (let neg = (v < 0) ? 1 : 0 in
   let _m = (neg != 0) ? nwrc_out_putc(g, 45) : 0 in
   let av = (neg != 0) ? (0 - v) : v in
   let rev = scr + 128 in
   let dst = scr + 160 in
   let df = iterate(nwrc18_fmt_digits_step, 24, w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(scr, 0, av + (_m & 0)), 8, 0), 16, rev)) in
   let r = w22_gs_native_wp_repair_core_pure_11c496_rd64le(df, 8) in
   let _cf = iterate(nwrc_out_rev_step, r, w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(scr, 0, r), 8, rev), 16, dst), 24, 0)) in
   nwrc_out_put(g, dst + (_cf & 0), r));

// General buffer append helpers (pos_p points to i64)
/// WP-repair core helper: b putc.
/// Args: buf, cap, pos_p, ch.
/// Returns: int result.
/// Effect/Safety: performs I/O or syscall operations; caller must validate inputs and handle error codes.
fn b_putc(buf:int, cap:int, pos_p:int, ch:int) -> int =
  let p = w22_gs_native_wp_repair_core_pure_11c496_rd64le(pos_p, 0) in
  (p + 1 >= cap) ? 0 :
  (let _w = bslice_wr_b(buf, p, ch) in
   let _z = bslice_wr_b(buf + (_w & 0), p + 1, 0) in
   w22_gs_native_wp_repair_core_pure_11c496_wr64le(pos_p, 0, p + 1) + ((_w + _z) & 0));
/// WP-repair core helper: b put step.
/// Returns: int result.
/// Effect/Safety: performs I/O or syscall operations; caller must validate inputs and handle error codes.
fn b_put_step(st:int, _k:int) -> int =
  let i = w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 24) in let n = w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 16) in
  (i >= n) ? st :
  (let _a = b_putc(w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 0), w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 32), w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 40), bslice_ub(w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 8), i)) in
   w22_gs_native_wp_repair_core_pure_11c496_wr64le(st, 24, i + 1) + (_a & 0));
/// WP-repair core helper: b put.
/// Args: buf, cap, pos_p, s, n, scr.
/// Returns: int result.
/// Effect/Safety: performs I/O or syscall operations; caller must validate inputs and handle error codes.
fn b_put(buf:int, cap:int, pos_p:int, s:int, n:int, scr:int) -> int =
  (n <= 0) ? 0 :
  (iterate(b_put_step, n, w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(scr, 0, buf), 8, s), 16, n), 24, 0), 32, cap), 40, pos_p)) & 0);
/// WP-repair core helper: b put i64.
/// Args: buf, cap, pos_p, v, scr.
/// Effect/Safety: performs I/O or syscall operations; caller must validate inputs and handle error codes.
fn b_put_i64(buf:int, cap:int, pos_p:int, v:int, scr:int) -> int =
  (v == 0) ? b_putc(buf, cap, pos_p, 48) :
  (let neg = (v < 0) ? 1 : 0 in
   let _m = (neg != 0) ? b_putc(buf, cap, pos_p, 45) : 0 in
   let av = (neg != 0) ? (0 - v) : v in
   let rev = scr + 128 in
   let dst = scr + 160 in
   let df = iterate(nwrc18_fmt_digits_step, 24, w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(scr, 0, av + (_m & 0)), 8, 0), 16, rev)) in
   let r = w22_gs_native_wp_repair_core_pure_11c496_rd64le(df, 8) in
   let _cf = iterate(nwrc_out_rev_step, r, w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(scr, 0, r), 8, rev), 16, dst), 24, 0)) in
   b_put(buf, cap, pos_p, dst + (_cf & 0), r, scr + 256));

// I/O write_all & nwrc18_read_file_nofollow
/// Native WP-repair helper: write all step.
/// Returns: int result.
effect(write, mmap)
fn nwrc18_write_all_step(st:int, _i:int) -> int =
  (w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 0) != 0) ? st :
  (let off = w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 24) in let tot = w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 32) in
   (off >= tot) ? w22_gs_native_wp_repair_core_pure_11c496_wr64le(st, 0, 1) :
   (let w = nwr_fx_write(w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 8), w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 16) + off, tot - off) in
    (w <= 0) ? w22_gs_native_wp_repair_core_pure_11c496_wr64le(st, 0, 2) : w22_gs_native_wp_repair_core_pure_11c496_wr64le(st, 24, off + w)));
/// Native WP-repair helper: w all.
/// Returns: int result.
effect(write, mmap)
fn nwrc18_w_all(fd:int, buf:int, n:int, scr:int) -> int =
  (n <= 0) ? 0 :
  (w22_gs_native_wp_repair_core_pure_11c496_rd64le(iterate(nwrc18_write_all_step, 1024, w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(scr, 0, 0), 8, fd), 16, buf), 24, 0), 32, n)), 0) == 1) ? 0 : (0 - 1);

/// Low-level little-endian buffer accessor: step.
/// Returns: int result.
effect(read, mmap)
fn w22_gs_native_wp_repair_core_pure_11c496_read_all_step(st:int, _i:int) -> int =
  (w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 0) != 0) ? st :
  (let tot = w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 24) in
   (tot >= 65536) ? w22_gs_native_wp_repair_core_pure_11c496_wr64le(st, 0, 1) :
   (let r = nwr_fx_read(w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 8), w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 16) + tot, 65536 - tot) in
    (r < 0) ? w22_gs_native_wp_repair_core_pure_11c496_wr64le(st, 0, 2) :
    ((r == 0) ? w22_gs_native_wp_repair_core_pure_11c496_wr64le(st, 0, 1) : w22_gs_native_wp_repair_core_pure_11c496_wr64le(st, 24, tot + r))));
/// Native WP-repair helper: read file nofollow.
/// Args: path, buf, st_buf, len_out, scr.
/// Returns: int result.
effect(openat, fstat, read, close, mmap)
fn nwrc18_read_file_nofollow(path:int, buf:int, st_buf:int, len_out:int, scr:int) -> int =
  let fd = nwr_fx_openat(0 - 100, path, 655360, 0) in
  (fd < 0) ? (0 - 1) :
  (let fs = nwr_fx_fstat(fd, st_buf) in
   (fs != 0) ? (let _c = nwr_fx_close(fd) in (0 - 1) + (_c & 0)) :
   (let mode = w22_gs_native_wp_repair_core_pure_11c496_rd32le(st_buf, 24) & 61440 in
    (mode != 32768) ? (let _c = nwr_fx_close(fd) in (0 - 1) + (_c & 0)) :
    (let fsz = w22_gs_native_wp_repair_core_pure_11c496_rd64le(st_buf, 48) in
     (fsz > 65536) ? (let _c = nwr_fx_close(fd) in (0 - 2) + (_c & 0)) :
     (let rf = iterate(w22_gs_native_wp_repair_core_pure_11c496_read_all_step, 1024, w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(scr, 0, 0), 8, fd), 16, buf), 24, 0)) in
      let ok = w22_gs_native_wp_repair_core_pure_11c496_rd64le(rf, 0) in
      let tot = w22_gs_native_wp_repair_core_pure_11c496_rd64le(rf, 24) in
      let _c = nwr_fx_close(fd) in
      (ok != 1) ? ((0 - 1) + (_c & 0)) :
      (let _z = bslice_wr_b(buf + (_c & 0), tot, 0) in
       let _l = w22_gs_native_wp_repair_core_pure_11c496_wr64le(len_out, 0, tot) in
       tot + ((_z + _l) & 0))))));

// JSON emission helpers
/// Native WP-repair core helper: json esc step.
/// Returns: int result.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn nwrc_json_esc_step(st:int, _k:int) -> int =
  let i = w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 24) in let n = w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 16) in
  (i >= n) ? st :
  (let g = w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 0) in let s = w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 8) in
   let c = bslice_ub(s, i) in
   let _e = (c == 34) ? (let _a = nwrc_out_putc(g, 92) in nwrc_out_putc(g, 34 + (_a & 0))) :
            (c == 92) ? (let _a = nwrc_out_putc(g, 92) in nwrc_out_putc(g, 92 + (_a & 0))) :
            (c == 10) ? (let _a = nwrc_out_putc(g, 92) in nwrc_out_putc(g, 110 + (_a & 0))) :
            (c == 13) ? (let _a = nwrc_out_putc(g, 92) in nwrc_out_putc(g, 114 + (_a & 0))) :
            (c == 9)  ? (let _a = nwrc_out_putc(g, 92) in nwrc_out_putc(g, 116 + (_a & 0))) :
            (c < 32)  ? nwrc_out_putc(g, 32) :
            nwrc_out_putc(g, c) in
   w22_gs_native_wp_repair_core_pure_11c496_wr64le(st, 24, i + 1) + (_e & 0));
/// Native WP-repair core helper: json emit str.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn nwrc_json_emit_str(g:int, s:int, n:int) -> int =
  let _q1 = nwrc_out_putc(g, 34) in
  let wst = nwrc_g_scr(g) + 512 in
  let _es = (n > 0) ? iterate(nwrc_json_esc_step, n, w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(wst, 0, g), 8, s), 16, n + (_q1 & 0)), 24, 0)) : 0 in
  nwrc_out_putc(g + (_q1 & 0), 34 + (_es & 0));
/// WP-repair core helper: json kv str.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn json_kv_str(g:int, k:int, kl:int, v:int, vl:int, comma:int) -> int =
  let _cm = (comma != 0) ? nwrc_out_putc(g, 44) : 0 in
  let _a = nwrc_json_emit_str(g + (_cm & 0), k, kl) in
  let _b = nwrc_out_putc(g, 58 + (_a & 0)) in
  nwrc_json_emit_str(g, v + (_b & 0), vl);
/// WP-repair core helper: json kv i64.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn json_kv_i64(g:int, k:int, kl:int, val:int, comma:int) -> int =
  let _cm = (comma != 0) ? nwrc_out_putc(g, 44) : 0 in
  let _a = nwrc_json_emit_str(g + (_cm & 0), k, kl) in
  let _b = nwrc_out_putc(g, 58 + (_a & 0)) in
  nwrc_out_put_i64(g, val + (_b & 0));

// SHA-256 (FIPS 180-4)
/// Native WP-repair helper: sha k init.
/// Args: kp.
/// Returns: int result.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn nwrc18_sha_k_init(kp:int) -> int =
  let _k0 = w22_gs_native_wp_repair_core_pure_11c496_wr32le(kp, 0, 1116352408) in
  let _k1 = w22_gs_native_wp_repair_core_pure_11c496_wr32le(kp, 4, 1899447441) in
  let _k2 = w22_gs_native_wp_repair_core_pure_11c496_wr32le(kp, 8, 3049323471) in
  let _k3 = w22_gs_native_wp_repair_core_pure_11c496_wr32le(kp, 12, 3921009573) in
  let _k4 = w22_gs_native_wp_repair_core_pure_11c496_wr32le(kp, 16, 961987163) in
  let _k5 = w22_gs_native_wp_repair_core_pure_11c496_wr32le(kp, 20, 1508970993) in
  let _k6 = w22_gs_native_wp_repair_core_pure_11c496_wr32le(kp, 24, 2453635748) in
  let _k7 = w22_gs_native_wp_repair_core_pure_11c496_wr32le(kp, 28, 2870763221) in
  let _k8 = w22_gs_native_wp_repair_core_pure_11c496_wr32le(kp, 32, 3624381080) in
  let _k9 = w22_gs_native_wp_repair_core_pure_11c496_wr32le(kp, 36, 310598401) in
  let _k10 = w22_gs_native_wp_repair_core_pure_11c496_wr32le(kp, 40, 607225278) in
  let _k11 = w22_gs_native_wp_repair_core_pure_11c496_wr32le(kp, 44, 1426881987) in
  let _k12 = w22_gs_native_wp_repair_core_pure_11c496_wr32le(kp, 48, 1925078388) in
  let _k13 = w22_gs_native_wp_repair_core_pure_11c496_wr32le(kp, 52, 2162078206) in
  let _k14 = w22_gs_native_wp_repair_core_pure_11c496_wr32le(kp, 56, 2614888103) in
  let _k15 = w22_gs_native_wp_repair_core_pure_11c496_wr32le(kp, 60, 3248222580) in
  let _k16 = w22_gs_native_wp_repair_core_pure_11c496_wr32le(kp, 64, 3835390401) in
  let _k17 = w22_gs_native_wp_repair_core_pure_11c496_wr32le(kp, 68, 4022224774) in
  let _k18 = w22_gs_native_wp_repair_core_pure_11c496_wr32le(kp, 72, 264347078) in
  let _k19 = w22_gs_native_wp_repair_core_pure_11c496_wr32le(kp, 76, 604807628) in
  let _k20 = w22_gs_native_wp_repair_core_pure_11c496_wr32le(kp, 80, 770255983) in
  let _k21 = w22_gs_native_wp_repair_core_pure_11c496_wr32le(kp, 84, 1249150122) in
  let _k22 = w22_gs_native_wp_repair_core_pure_11c496_wr32le(kp, 88, 1555081692) in
  let _k23 = w22_gs_native_wp_repair_core_pure_11c496_wr32le(kp, 92, 1996064986) in
  let _k24 = w22_gs_native_wp_repair_core_pure_11c496_wr32le(kp, 96, 2554220882) in
  let _k25 = w22_gs_native_wp_repair_core_pure_11c496_wr32le(kp, 100, 2821834349) in
  let _k26 = w22_gs_native_wp_repair_core_pure_11c496_wr32le(kp, 104, 2952996808) in
  let _k27 = w22_gs_native_wp_repair_core_pure_11c496_wr32le(kp, 108, 3210313671) in
  let _k28 = w22_gs_native_wp_repair_core_pure_11c496_wr32le(kp, 112, 3336571891) in
  let _k29 = w22_gs_native_wp_repair_core_pure_11c496_wr32le(kp, 116, 3584528711) in
  let _k30 = w22_gs_native_wp_repair_core_pure_11c496_wr32le(kp, 120, 113926993) in
  let _k31 = w22_gs_native_wp_repair_core_pure_11c496_wr32le(kp, 124, 338241895) in
  let _k32 = w22_gs_native_wp_repair_core_pure_11c496_wr32le(kp, 128, 666307205) in
  let _k33 = w22_gs_native_wp_repair_core_pure_11c496_wr32le(kp, 132, 773529912) in
  let _k34 = w22_gs_native_wp_repair_core_pure_11c496_wr32le(kp, 136, 1294757372) in
  let _k35 = w22_gs_native_wp_repair_core_pure_11c496_wr32le(kp, 140, 1396182291) in
  let _k36 = w22_gs_native_wp_repair_core_pure_11c496_wr32le(kp, 144, 1695183700) in
  let _k37 = w22_gs_native_wp_repair_core_pure_11c496_wr32le(kp, 148, 1986661051) in
  let _k38 = w22_gs_native_wp_repair_core_pure_11c496_wr32le(kp, 152, 2177026350) in
  let _k39 = w22_gs_native_wp_repair_core_pure_11c496_wr32le(kp, 156, 2456956037) in
  let _k40 = w22_gs_native_wp_repair_core_pure_11c496_wr32le(kp, 160, 2730485921) in
  let _k41 = w22_gs_native_wp_repair_core_pure_11c496_wr32le(kp, 164, 2820302411) in
  let _k42 = w22_gs_native_wp_repair_core_pure_11c496_wr32le(kp, 168, 3259730800) in
  let _k43 = w22_gs_native_wp_repair_core_pure_11c496_wr32le(kp, 172, 3345764771) in
  let _k44 = w22_gs_native_wp_repair_core_pure_11c496_wr32le(kp, 176, 3516065817) in
  let _k45 = w22_gs_native_wp_repair_core_pure_11c496_wr32le(kp, 180, 3600352804) in
  let _k46 = w22_gs_native_wp_repair_core_pure_11c496_wr32le(kp, 184, 4094571909) in
  let _k47 = w22_gs_native_wp_repair_core_pure_11c496_wr32le(kp, 188, 275423344) in
  let _k48 = w22_gs_native_wp_repair_core_pure_11c496_wr32le(kp, 192, 430227734) in
  let _k49 = w22_gs_native_wp_repair_core_pure_11c496_wr32le(kp, 196, 506948616) in
  let _k50 = w22_gs_native_wp_repair_core_pure_11c496_wr32le(kp, 200, 659060556) in
  let _k51 = w22_gs_native_wp_repair_core_pure_11c496_wr32le(kp, 204, 883997877) in
  let _k52 = w22_gs_native_wp_repair_core_pure_11c496_wr32le(kp, 208, 958139571) in
  let _k53 = w22_gs_native_wp_repair_core_pure_11c496_wr32le(kp, 212, 1322822218) in
  let _k54 = w22_gs_native_wp_repair_core_pure_11c496_wr32le(kp, 216, 1537002063) in
  let _k55 = w22_gs_native_wp_repair_core_pure_11c496_wr32le(kp, 220, 1747873779) in
  let _k56 = w22_gs_native_wp_repair_core_pure_11c496_wr32le(kp, 224, 1955562222) in
  let _k57 = w22_gs_native_wp_repair_core_pure_11c496_wr32le(kp, 228, 2024104815) in
  let _k58 = w22_gs_native_wp_repair_core_pure_11c496_wr32le(kp, 232, 2227730452) in
  let _k59 = w22_gs_native_wp_repair_core_pure_11c496_wr32le(kp, 236, 2361852424) in
  let _k60 = w22_gs_native_wp_repair_core_pure_11c496_wr32le(kp, 240, 2428436474) in
  let _k61 = w22_gs_native_wp_repair_core_pure_11c496_wr32le(kp, 244, 2756734187) in
  let _k62 = w22_gs_native_wp_repair_core_pure_11c496_wr32le(kp, 248, 3204031479) in
  let _k63 = w22_gs_native_wp_repair_core_pure_11c496_wr32le(kp, 252, 3329325298) in
  0 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5 + _k6 + _k7 + _k8 + _k9 + _k10 + _k11 + _k12 + _k13 + _k14 + _k15 + _k16 + _k17 + _k18 + _k19 + _k20 + _k21 + _k22 + _k23 + _k24 + _k25 + _k26 + _k27 + _k28 + _k29 + _k30 + _k31 + _k32 + _k33 + _k34 + _k35 + _k36 + _k37 + _k38 + _k39 + _k40 + _k41 + _k42 + _k43 + _k44 + _k45 + _k46 + _k47 + _k48 + _k49 + _k50 + _k51 + _k52 + _k53 + _k54 + _k55 + _k56 + _k57 + _k58 + _k59 + _k60 + _k61 + _k62 + _k63) & 0);

/// Native WP-repair core helper: kind off.
/// Args: kid.
/// Returns: int result.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn nwrc_kind_off(kid:int) -> int = (kid == 1) ? 2008 : ((kid == 2) ? 2032 : ((kid == 3) ? 2056 : ((kid == 4) ? 2080 : ((kid == 5) ? 2104 : ((kid == 6) ? 2136 : ((kid == 7) ? 2160 : ((kid == 8) ? 2184 : ((kid == 9) ? 2200 : ((kid == 10) ? 2216 : ((kid == 11) ? 2232 : ((kid == 12) ? 2248 : ((kid == 13) ? 2264 : ((kid == 14) ? 2280 : ((kid == 15) ? 2304 : ((kid == 16) ? 2328 : ((kid == 17) ? 2344 : ((kid == 18) ? 2368 : ((kid == 19) ? 2384 : ((kid == 20) ? 2408 : ((kid == 21) ? 2432 : (0)))))))))))))))))))));
/// Native WP-repair core helper: kind len.
/// Args: kid.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn nwrc_kind_len(kid:int) -> int = (kid == 1) ? 20 : ((kid == 2) ? 20 : ((kid == 3) ? 20 : ((kid == 4) ? 19 : ((kid == 5) ? 25 : ((kid == 6) ? 19 : ((kid == 7) ? 17 : ((kid == 8) ? 13 : ((kid == 9) ? 14 : ((kid == 10) ? 15 : ((kid == 11) ? 10 : ((kid == 12) ? 12 : ((kid == 13) ? 13 : ((kid == 14) ? 19 : ((kid == 15) ? 17 : ((kid == 16) ? 13 : ((kid == 17) ? 19 : ((kid == 18) ? 14 : ((kid == 19) ? 19 : ((kid == 20) ? 23 : ((kid == 21) ? 17 : (0)))))))))))))))))))));




/// Native WP-repair core helper: sha w step.
/// Returns: int result.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn nwrc_sha_w_step(st:int, _k:int) -> int =
  let i = w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 8) in let wp = w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 0) in
  (i >= 64) ? st :
  (let w15 = w22_gs_native_wp_repair_core_pure_11c496_rd32le(wp, (i - 15) * 4) & 4294967295 in
   let w2 = w22_gs_native_wp_repair_core_pure_11c496_rd32le(wp, (i - 2) * 4) & 4294967295 in
   let s0 = bslice_rotr32(w15, 7) ^ bslice_rotr32(w15, 18) ^ (w15 >> 3) in
   let s1 = bslice_rotr32(w2, 17) ^ bslice_rotr32(w2, 19) ^ (w2 >> 10) in
   let nv = (w22_gs_native_wp_repair_core_pure_11c496_rd32le(wp, (i - 16) * 4) + s0 + w22_gs_native_wp_repair_core_pure_11c496_rd32le(wp, (i - 7) * 4) + s1) & 4294967295 in
   let _w = w22_gs_native_wp_repair_core_pure_11c496_wr32le(wp, i * 4, nv) in
   w22_gs_native_wp_repair_core_pure_11c496_wr64le(st, 8, i + 1) + (_w & 0));
/// Native WP-repair helper: sha load w step.
/// Returns: int result.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn nwrc18_sha_load_w_step(st:int, _k:int) -> int =
  let i = w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 16) in
  (i >= 16) ? st :
  (let v = nwrc_rd32be(w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 0), i * 4) in
   let _w = w22_gs_native_wp_repair_core_pure_11c496_wr32le(w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 8), i * 4, v) in
   w22_gs_native_wp_repair_core_pure_11c496_wr64le(st, 16, i + 1) + (_w & 0));
/// Native WP-repair helper: sha rnd step.
/// Returns: int result.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn nwrc18_sha_rnd_step(st:int, _k:int) -> int =
  let i = w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 16) in
  (i >= 64) ? st :
  (let vp = w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 0) in let kp = w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 8) in let wp = w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 24) in
   let a = w22_gs_native_wp_repair_core_pure_11c496_rd32le(vp, 0) & 4294967295 in let b = w22_gs_native_wp_repair_core_pure_11c496_rd32le(vp, 4) & 4294967295 in
   let c = w22_gs_native_wp_repair_core_pure_11c496_rd32le(vp, 8) & 4294967295 in let d = w22_gs_native_wp_repair_core_pure_11c496_rd32le(vp, 12) & 4294967295 in
   let e = w22_gs_native_wp_repair_core_pure_11c496_rd32le(vp, 16) & 4294967295 in let f = w22_gs_native_wp_repair_core_pure_11c496_rd32le(vp, 20) & 4294967295 in
   let g = w22_gs_native_wp_repair_core_pure_11c496_rd32le(vp, 24) & 4294967295 in let h = w22_gs_native_wp_repair_core_pure_11c496_rd32le(vp, 28) & 4294967295 in
   let S1 = bslice_rotr32(e, 6) ^ bslice_rotr32(e, 11) ^ bslice_rotr32(e, 25) in
   let ch = ((e & f) ^ (((e ^ 4294967295) & g))) & 4294967295 in
   let t1 = (h + S1 + ch + (w22_gs_native_wp_repair_core_pure_11c496_rd32le(kp, i * 4) & 4294967295) + (w22_gs_native_wp_repair_core_pure_11c496_rd32le(wp, i * 4) & 4294967295)) & 4294967295 in
   let S0 = bslice_rotr32(a, 2) ^ bslice_rotr32(a, 13) ^ bslice_rotr32(a, 22) in
   let maj = ((a & b) ^ (a & c) ^ (b & c)) & 4294967295 in
   let t2 = (S0 + maj) & 4294967295 in
   let _w0 = w22_gs_native_wp_repair_core_pure_11c496_wr32le(vp, 28, g) in let _w1 = w22_gs_native_wp_repair_core_pure_11c496_wr32le(vp, 24, f) in let _w2 = w22_gs_native_wp_repair_core_pure_11c496_wr32le(vp, 20, e) in
   let _w3 = w22_gs_native_wp_repair_core_pure_11c496_wr32le(vp, 16, (d + t1) & 4294967295) in let _w4 = w22_gs_native_wp_repair_core_pure_11c496_wr32le(vp, 12, c) in
   let _w5 = w22_gs_native_wp_repair_core_pure_11c496_wr32le(vp, 8, b) in let _w6 = w22_gs_native_wp_repair_core_pure_11c496_wr32le(vp, 4, a) in
   let _w7 = w22_gs_native_wp_repair_core_pure_11c496_wr32le(vp, 0, (t1 + t2) & 4294967295) in
   w22_gs_native_wp_repair_core_pure_11c496_wr64le(st, 16, i + 1) + ((_w0 + _w1 + _w2 + _w3 + _w4 + _w5 + _w6 + _w7) & 0));
/// Native WP-repair helper: sha compress.
/// Returns: int result.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn nwrc18_sha_compress(hp:int, blk:int, kp:int, wp:int, vp:int, scr:int) -> int =
  let _lw = iterate(nwrc18_sha_load_w_step, 16, w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(scr, 0, blk), 8, wp), 16, 0)) in
  let _ws = iterate(nwrc_sha_w_step, 48, w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(scr + (_lw & 0), 0, wp), 8, 16)) in
  let _cp = (bslice_copy_n(vp, 0, hp, 0, 32) + (scr + (_ws & 0) & 0)) in
  let _rn = iterate(nwrc18_sha_rnd_step, 64, w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(scr + (_cp & 0), 0, vp), 8, kp), 16, 0), 24, wp)) in
  let _a0 = w22_gs_native_wp_repair_core_pure_11c496_wr32le(hp, 0, (w22_gs_native_wp_repair_core_pure_11c496_rd32le(hp, 0) + w22_gs_native_wp_repair_core_pure_11c496_rd32le(vp, 0)) & 4294967295) in
  let _a1 = w22_gs_native_wp_repair_core_pure_11c496_wr32le(hp, 4, (w22_gs_native_wp_repair_core_pure_11c496_rd32le(hp, 4) + w22_gs_native_wp_repair_core_pure_11c496_rd32le(vp, 4)) & 4294967295) in
  let _a2 = w22_gs_native_wp_repair_core_pure_11c496_wr32le(hp, 8, (w22_gs_native_wp_repair_core_pure_11c496_rd32le(hp, 8) + w22_gs_native_wp_repair_core_pure_11c496_rd32le(vp, 8)) & 4294967295) in
  let _a3 = w22_gs_native_wp_repair_core_pure_11c496_wr32le(hp, 12, (w22_gs_native_wp_repair_core_pure_11c496_rd32le(hp, 12) + w22_gs_native_wp_repair_core_pure_11c496_rd32le(vp, 12)) & 4294967295) in
  let _a4 = w22_gs_native_wp_repair_core_pure_11c496_wr32le(hp, 16, (w22_gs_native_wp_repair_core_pure_11c496_rd32le(hp, 16) + w22_gs_native_wp_repair_core_pure_11c496_rd32le(vp, 16)) & 4294967295) in
  let _a5 = w22_gs_native_wp_repair_core_pure_11c496_wr32le(hp, 20, (w22_gs_native_wp_repair_core_pure_11c496_rd32le(hp, 20) + w22_gs_native_wp_repair_core_pure_11c496_rd32le(vp, 20)) & 4294967295) in
  let _a6 = w22_gs_native_wp_repair_core_pure_11c496_wr32le(hp, 24, (w22_gs_native_wp_repair_core_pure_11c496_rd32le(hp, 24) + w22_gs_native_wp_repair_core_pure_11c496_rd32le(vp, 24)) & 4294967295) in
  let _a7 = w22_gs_native_wp_repair_core_pure_11c496_wr32le(hp, 28, (w22_gs_native_wp_repair_core_pure_11c496_rd32le(hp, 28) + w22_gs_native_wp_repair_core_pure_11c496_rd32le(vp, 28)) & 4294967295) in
  0 + ((_rn + _a0 + _a1 + _a2 + _a3 + _a4 + _a5 + _a6 + _a7) & 0);
/// Native WP-repair helper: sha blk step.
/// Returns: int result.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn nwrc18_sha_blk_step(st:int, _k:int) -> int =
  let bi = w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 48) in let nb = w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 56) in
  (bi >= nb) ? st :
  (let _c = nwrc18_sha_compress(w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 8), w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 0) + bi * 64, w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 16), w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 24), w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 32), w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 40)) in
   w22_gs_native_wp_repair_core_pure_11c496_wr64le(st, 48, bi + 1) + (_c & 0));
/// Native WP-repair helper: sha hex step.
/// Returns: int result.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn nwrc18_sha_hex_step(st:int, _k:int) -> int =
  let i = w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 16) in
  (i >= 8) ? st :
  (let w = w22_gs_native_wp_repair_core_pure_11c496_rd32le(w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 0), i * 4) in let hp = w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 8) in let o = i * 8 in
   let _0 = bslice_wr_b(hp, o, bslice_hex_dig_lc((w >> 28) & 15)) in let _1 = bslice_wr_b(hp, o + 1, bslice_hex_dig_lc((w >> 24) & 15)) in
   let _2 = bslice_wr_b(hp, o + 2, bslice_hex_dig_lc((w >> 20) & 15)) in let _3 = bslice_wr_b(hp, o + 3, bslice_hex_dig_lc((w >> 16) & 15)) in
   let _4 = bslice_wr_b(hp, o + 4, bslice_hex_dig_lc((w >> 12) & 15)) in let _5 = bslice_wr_b(hp, o + 5, bslice_hex_dig_lc((w >> 8) & 15)) in
   let _6 = bslice_wr_b(hp, o + 6, bslice_hex_dig_lc((w >> 4) & 15)) in let _7 = bslice_wr_b(hp, o + 7, bslice_hex_dig_lc(w & 15)) in
   w22_gs_native_wp_repair_core_pure_11c496_wr64le(st, 16, i + 1) + ((_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7) & 0));
/// Native WP-repair core helper: sha256 hex.
/// Returns: int result.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn nwrc_sha256_hex(data:int, len:int, hex_out:int, sha:int, scr:int) -> int =
  let hp = sha in let kp = sha + 32 in let wp = sha + 288 in let vp = sha + 544 in let blk = sha + 576 in
  let _ki = nwrc18_sha_k_init(kp) in
  let _h0 = w22_gs_native_wp_repair_core_pure_11c496_wr32le(hp, 0, 1779033703) in let _h1 = w22_gs_native_wp_repair_core_pure_11c496_wr32le(hp, 4, 3144134277) in
  let _h2 = w22_gs_native_wp_repair_core_pure_11c496_wr32le(hp, 8, 1013904242) in let _h3 = w22_gs_native_wp_repair_core_pure_11c496_wr32le(hp, 12, 2773480762) in
  let _h4 = w22_gs_native_wp_repair_core_pure_11c496_wr32le(hp, 16, 1359893119) in let _h5 = w22_gs_native_wp_repair_core_pure_11c496_wr32le(hp, 20, 2600822924) in
  let _h6 = w22_gs_native_wp_repair_core_pure_11c496_wr32le(hp, 24, 528734635) in let _h7 = w22_gs_native_wp_repair_core_pure_11c496_wr32le(hp, 28, 1541459225) in
  let full_blks = len / 64 in let rem = len % 64 in
  let bst = scr + 1024 in
  let _bs0 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(bst, 0, data) in let _bs1 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(bst, 8, hp) in
  let _bs2 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(bst, 16, kp) in let _bs3 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(bst, 24, wp) in
  let _bs4 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(bst, 32, vp) in let _bs5 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(bst, 40, scr) in
  let _bs6 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(bst, 48, 0) in let _bs7 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(bst, 56, full_blks) in
  let _init_dep = (_ki + _h0 + _h1 + _h2 + _h3 + _h4 + _h5 + _h6 + _h7) & 0 in
  let _bf = (full_blks > 0) ? iterate(nwrc18_sha_blk_step, full_blks, bst + ((_init_dep + _bs0 + _bs1 + _bs2 + _bs3 + _bs4 + _bs5 + _bs6 + _bs7) & 0)) : 0 in
  let _mz = nwrc18_mem_zero(blk, 64, scr + ((_bf + _init_dep) & 0)) in
  let _cr = (rem > 0) ? (bslice_copy_n(blk, 0, data + full_blks * 64, 0, rem) + (scr + (_mz & 0) & 0)) : 0 in
  let _pb = bslice_wr_b(blk + ((_mz + _cr) & 0), rem, 128) in
  let bits = len * 8 in
  let _ex = (rem >= 56) ? (let _c1 = nwrc18_sha_compress(hp, blk + ((_mz + _cr + _pb) & 0), kp, wp, vp, scr) in nwrc18_mem_zero(blk, 64, scr + (_c1 & 0))) : 0 in
  let _l0 = nwrc_wr32be(blk + ((_mz + _cr + _pb + _ex) & 0), 56, (bits >> 32) & 4294967295) in
  let _l1 = nwrc_wr32be(blk + (_l0 & 0), 60, bits & 4294967295) in
  let _cl = nwrc18_sha_compress(hp + _init_dep, blk + ((_l0 + _l1) & 0), kp, wp, vp, scr) in
  let _hx = iterate(nwrc18_sha_hex_step, 8, w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(scr + (_cl & 0), 0, hp), 8, hex_out), 16, 0)) in
  let _z = bslice_wr_b(hex_out + (_hx & 0), 64, 0) in
  0 + ((_hx + _z) & 0);

// ---------- AST Pool & Constructors ----------
/// WP-repair core helper: pool add.
/// Args: g, s, len.
/// Returns: int result.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn pool_add(g:int, s:int, len:int) -> int =
  let p = g_pool_pos(g) in
  (p + len + 1 > 65536) ? (let _e = w22_gs_native_wp_repair_core_pure_11c496_wr64le(g, 240, 1) in 0 + (_e & 0)) :
  (let _c = (len > 0) ? (bslice_copy_n(g_pool(g) + p, 0, s, 0, len) + (nwrc_g_scr(g) & 0)) : 0 in
   let _z = bslice_wr_b(g_pool(g) + (_c & 0), p + len, 0) in
   let _u = w22_gs_native_wp_repair_core_pure_11c496_wr64le(g, 56, p + len + 1) in
   p + ((_c + _z + _u) & 0));

/// WP-repair core helper: node init args step.
/// Returns: int result.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn node_init_args_step(st:int, _k:int) -> int =
  let i = w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 8) in
  (i >= 16) ? st :
  (let _w = w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 0), 48 + i * 8, 0 - 1) in
   w22_gs_native_wp_repair_core_pure_11c496_wr64le(st, 8, i + 1) + (_w & 0));

/// WP-repair core helper: node alloc.
/// Args: g, op.
/// Returns: int result.
fn node_alloc(g:int, op:int) -> int =
  let cnt = g_node_cnt(g) in
  (cnt >= 4096) ? (let _e = w22_gs_native_wp_repair_core_pure_11c496_wr64le(g, 240, 1) in (0 - 1) + (_e & 0)) :
  (let _u = w22_gs_native_wp_repair_core_pure_11c496_wr64le(g, 80, cnt + 1) in
   let np = nd_p(g, cnt) in
   let _w0 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(np, 0, op) in
   let _w1 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(np, 8, 0) in
   let _w2 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(np, 16, 0) in
   let _w3 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(np, 24, 0) in
   let _w4 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(np, 32, 0) in
   let _w5 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(np, 40, 0) in
   let _ai = iterate(node_init_args_step, 16, w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(nwrc_g_scr(g), 0, np + ((_w0 + _w1 + _w2 + _w3 + _w4 + _w5) & 0)), 8, 0)) in
   cnt + ((_u + _ai) & 0));

/// AST/node constructor helper: int.
/// Args: g, v.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn make_int(g:int, v:int) -> int =
  let id = node_alloc(g, 1) in
  (id < 0) ? id : (let _w = w22_gs_native_wp_repair_core_pure_11c496_wr64le(nd_p(g, id), 24, v) in id + (_w & 0));
/// AST/node constructor helper: bool.
/// Args: g, v.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn make_bool(g:int, v:int) -> int =
  let id = node_alloc(g, 2) in
  (id < 0) ? id : (let _w = w22_gs_native_wp_repair_core_pure_11c496_wr64le(nd_p(g, id), 16, (v != 0) ? 1 : 0) in id + (_w & 0));
/// AST/node constructor helper: unary.
/// Returns: int result.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn make_unary(g:int, op:int, a:int) -> int =
  let id = node_alloc(g, op) in
  (id < 0) ? id : (let np = nd_p(g, id) in let _w0 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(np, 8, 1) in let _w1 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(np, 48, a) in id + ((_w0 + _w1) & 0));
/// AST/node constructor helper: bin.
/// Returns: int result.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn make_bin(g:int, op:int, a:int, b:int) -> int =
  let id = node_alloc(g, op) in
  (id < 0) ? id :
  (let np = nd_p(g, id) in
   let _w0 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(np, 8, 2) in
   let _w1 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(np, 48, a) in
   let _w2 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(np, 56, b) in
   id + ((_w0 + _w1 + _w2) & 0));
/// AST/node constructor helper: if.
/// Returns: int result.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn make_if(g:int, c:int, t:int, e:int) -> int =
  let id = node_alloc(g, 19) in
  (id < 0) ? id :
  (let np = nd_p(g, id) in
   let _w0 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(np, 8, 3) in
   let _w1 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(np, 48, c) in
   let _w2 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(np, 56, t) in
   let _w3 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(np, 64, e) in
   id + ((_w0 + _w1 + _w2 + _w3) & 0));

/// WP-repair core helper: is cmp op.
/// Returns: int result.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn is_cmp_op(op:int) -> int = (op >= 11 && op <= 16) ? 1 : 0;
/// WP-repair core helper: flip cmp op.
/// Returns: int result.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn flip_cmp_op(op:int) -> int =
  (op == 13) ? 16 : (op == 14) ? 15 : (op == 15) ? 14 : (op == 16) ? 13 : (op == 11) ? 12 : (op == 12) ? 11 : 0;

/// WP-repair core helper: bin op sym p.
/// Returns: int result.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn bin_op_sym_p(g:int, op:int) -> int =
  (op == 8) ? (nwrc_g_sp(g) + 264) : (op == 9) ? (nwrc_g_sp(g) + 272) : (op == 10) ? (nwrc_g_sp(g) + 280) :
  (op == 11) ? (nwrc_g_sp(g) + 288) : (op == 12) ? (nwrc_g_sp(g) + 296) : (op == 13) ? (nwrc_g_sp(g) + 304) :
  (op == 14) ? (nwrc_g_sp(g) + 312) : (op == 15) ? (nwrc_g_sp(g) + 320) : (op == 16) ? (nwrc_g_sp(g) + 328) :
  (op == 17) ? (nwrc_g_sp(g) + 336) : (op == 18) ? (nwrc_g_sp(g) + 344) : (nwrc_g_sp(g) + 248);
/// WP-repair core helper: bin op sym l.
/// Returns: int result.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn bin_op_sym_l(op:int) -> int =
  (op == 8 || op == 9 || op == 10 || op == 13 || op == 15) ? 1 :
  ((op == 11 || op == 12 || op == 14 || op == 16 || op == 17 || op == 18) ? 2 : 1);
/// WP-repair core helper: bin op prec.
/// Returns: int result.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn bin_op_prec(op:int) -> int =
  (op == 18) ? 1 : (op == 17) ? 2 : (is_cmp_op(op) != 0) ? 3 :
  (op == 8 || op == 9) ? 4 : (op == 10) ? 5 : 6;

// ---------- Iterative Expression Renderer ----------
// Stack entry (24 B) in work+25472 (cap 512 entries = 12288 B):
//   0: kind (0=ch, 1=node, 2=cstr(ptr,len), 3=i64, 4=pool(off,len))
//   8: a
//  16: b (for node: parent_prec*256 + depth; for cstr/pool: len)
/// WP-repair core helper: rs push.
/// Returns: int result.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn rs_push(rst:int, sp_p:int, kind:int, a:int, b:int) -> int =
  let sp = w22_gs_native_wp_repair_core_pure_11c496_rd64le(sp_p, 0) in
  (sp >= 512) ? 0 :
  (let ep = rst + sp * 24 in
   let _w0 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(ep, 0, kind) in
   let _w1 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(ep, 8, a) in
   let _w2 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(ep, 16, b) in
   w22_gs_native_wp_repair_core_pure_11c496_wr64le(sp_p, 0, sp + 1) + ((_w0 + _w1 + _w2) & 0));

/// WP-repair core helper: rs push call args step.
/// Returns: int result.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn rs_push_call_args_step(st:int, _k:int) -> int =
  let i = w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 0) in
  (i < 0) ? st :
  (let g = w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 8) in let id = w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 16) in let depth = w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 24) in
   let rst = w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 32) in let sp_p = w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 40) in
   let _p1 = rs_push(rst, sp_p, 1, nd_a(g, id, i), depth + 1) in
   let _p2 = (i > 0) ? rs_push(rst + (_p1 & 0), sp_p, 2, (nwrc_g_sp(g) + 392), 2) : 0 in
   w22_gs_native_wp_repair_core_pure_11c496_wr64le(st, 0, i - 1) + ((_p1 + _p2) & 0));

/// AST/expression renderer helper: op not.
/// Returns: int result.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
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

/// AST/expression renderer helper: op if.
/// Returns: int result.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn render_op_if(g:int, rst:int, sp_p:int, a:int, pp:int, depth:int) -> int =
  let _p0 = (pp > 1) ? rs_push(rst, sp_p, 0, 41, 0) : 0 in
  let _p1 = rs_push(rst + (_p0 & 0), sp_p, 1, nd_a(g, a, 2), 1 * 256 + depth + 1) in
  let _p2 = rs_push(rst + (_p1 & 0), sp_p, 2, (nwrc_g_sp(g) + 360), 3) in
  let _p3 = rs_push(rst + (_p2 & 0), sp_p, 1, nd_a(g, a, 1), 1 * 256 + depth + 1) in
  let _p4 = rs_push(rst + (_p3 & 0), sp_p, 2, (nwrc_g_sp(g) + 352), 3) in
  let _p5 = rs_push(rst + (_p4 & 0), sp_p, 1, nd_a(g, a, 0), 1 * 256 + depth + 1) in
  let _p6 = (pp > 1) ? rs_push(rst + (_p5 & 0), sp_p, 0, 40, 0) : 0 in
  (_p0 + _p1 + _p2 + _p3 + _p4 + _p5 + _p6) & 0;

/// AST/expression renderer helper: op call.
/// Returns: int result.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn render_op_call(g:int, rst:int, sp_p:int, a:int, na:int, depth:int) -> int =
  let _p0 = rs_push(rst, sp_p, 0, 41, 0) in
  let _pa = (na > 0) ? iterate(rs_push_call_args_step, na, w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(nwrc_g_scr(g) + 2048, 0, na - 1), 8, g), 16, a), 24, depth), 32, rst + (_p0 & 0)), 40, sp_p)) : 0 in
  let _p1 = rs_push(rst + ((_p0 + _pa) & 0), sp_p, 0, 40, 0) in
  let _p2 = rs_push(rst + (_p1 & 0), sp_p, 4, nd_so(g, a), nd_sl(g, a)) in
  (_p0 + _pa + _p1 + _p2) & 0;

/// AST/expression renderer helper: op let.
/// Returns: int result.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn render_op_let(g:int, rst:int, sp_p:int, a:int, depth:int) -> int =
  let _p1 = rs_push(rst, sp_p, 1, nd_a(g, a, 1), depth + 1) in
  let _p2 = rs_push(rst + (_p1 & 0), sp_p, 2, (nwrc_g_sp(g) + 376), 4) in
  let _p3 = rs_push(rst + (_p2 & 0), sp_p, 1, nd_a(g, a, 0), depth + 1) in
  let _p4 = rs_push(rst + (_p3 & 0), sp_p, 2, (nwrc_g_sp(g) + 368), 3) in
  let _p5 = rs_push(rst + (_p4 & 0), sp_p, 4, nd_so(g, a), nd_sl(g, a)) in
  let _p6 = rs_push(rst + (_p5 & 0), sp_p, 2, (nwrc_g_sp(g) + 384), 4) in
  (_p1 + _p2 + _p3 + _p4 + _p5 + _p6) & 0;

/// AST/expression renderer helper: op bin.
/// Returns: int result.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn render_op_bin(g:int, rst:int, sp_p:int, a:int, pp:int, depth:int) -> int =
  let op = nd_op(g, a) in let na = nd_na(g, a) in
  let lhs = nd_a(g, a, 0) in let rhs = nd_a(g, a, 1) in
  ((op == 16 || op == 15) && na == 2 && lhs >= 0 && nd_op(g, lhs) == 9 && nd_na(g, lhs) == 2 && rhs >= 0 && nd_op(g, rhs) == 1 && nd_iv(g, rhs) == 0) ? (
    let _p0 = (pp > 3) ? rs_push(rst, sp_p, 0, 41, 0) : 0 in
    let _p1 = rs_push(rst + (_p0 & 0), sp_p, 1, nd_a(g, lhs, 1), 4 * 256 + depth + 1) in
    let _p2 = (op == 16) ? rs_push(rst + (_p1 & 0), sp_p, 2, (nwrc_g_sp(g) + 400), 4) : rs_push(rst + (_p1 & 0), sp_p, 2, (nwrc_g_sp(g) + 408), 3) in
    let _p3 = rs_push(rst + (_p2 & 0), sp_p, 1, nd_a(g, lhs, 0), 4 * 256 + depth + 1) in
    let _p4 = (pp > 3) ? rs_push(rst + (_p3 & 0), sp_p, 0, 40, 0) : 0 in
    (_p0 + _p1 + _p2 + _p3 + _p4) & 0
  ) : (
    let prec = bin_op_prec(op) in
    let _p0 = (pp > prec) ? rs_push(rst, sp_p, 0, 41, 0) : 0 in
    let _p1 = rs_push(rst + (_p0 & 0), sp_p, 1, rhs, (prec + 1) * 256 + depth + 1) in
    let _p2 = rs_push(rst + (_p1 & 0), sp_p, 0, 32, 0) in
    let _p3 = rs_push(rst + (_p2 & 0), sp_p, 2, bin_op_sym_p(g, op), bin_op_sym_l(op)) in
    let _p4 = rs_push(rst + (_p3 & 0), sp_p, 0, 32, 0) in
    let _p5 = rs_push(rst + (_p4 & 0), sp_p, 1, lhs, prec * 256 + depth + 1) in
    let _p6 = (pp > prec) ? rs_push(rst + (_p5 & 0), sp_p, 0, 40, 0) : 0 in
    (_p0 + _p1 + _p2 + _p3 + _p4 + _p5 + _p6) & 0
  );

/// AST/expression renderer helper: node step.
/// Returns: int result.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn render_node_step(st:int, a:int, b:int) -> int =
  let g = w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 0) in let buf = w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 8) in let cap = w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 16) in let pos_p = w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 24) in let sp_p = w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 32) in let rst = w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 40) in
  let pp = b / 256 in let depth = b % 256 in
  (a < 0 || depth > 48) ? b_put(buf, cap, pos_p, (nwrc_g_sp(g) + 112), 4, nwrc_g_scr(g) + 2048) :
  let op = nd_op(g, a) in let na = nd_na(g, a) in
  (op == 1) ? b_put_i64(buf, cap, pos_p, nd_iv(g, a), nwrc_g_scr(g) + 2048) :
  (op == 2) ? ((nd_bv(g, a) != 0) ? b_put(buf, cap, pos_p, (nwrc_g_sp(g) + 112), 4, nwrc_g_scr(g) + 2048) : b_put(buf, cap, pos_p, (nwrc_g_sp(g) + 120), 5, nwrc_g_scr(g) + 2048)) :
  (op == 3 || op == 4) ? b_put(buf, cap, pos_p, g_pool(g) + nd_so(g, a), nd_sl(g, a), nwrc_g_scr(g) + 2048) :
  (op == 7) ? render_op_not(g, rst, sp_p, a, pp, depth) :
  (op == 6) ? (let _p1 = rs_push(rst, sp_p, 1, nd_a(g, a, 0), 7 * 256 + depth + 1) in let _p2 = rs_push(rst + (_p1 & 0), sp_p, 0, 45, 0) in (_p1 + _p2) & 0) :
  (op == 19) ? render_op_if(g, rst, sp_p, a, pp, depth) :
  (op == 20) ? render_op_call(g, rst, sp_p, a, na, depth) :
  (op == 5) ? render_op_let(g, rst, sp_p, a, depth) :
  render_op_bin(g, rst, sp_p, a, pp, depth);

/// AST/expression renderer helper: step.
/// Returns: int result.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn render_step(st:int, _k:int) -> int =
  let sp_p = w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 32) in
  let sp = w22_gs_native_wp_repair_core_pure_11c496_rd64le(sp_p, 0) in
  (sp <= 0) ? st :
  let g = w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 0) in
  let buf = w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 8) in let cap = w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 16) in let pos_p = w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 24) in
  let rst = w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 40) in
  let nsp = sp - 1 in
  let _us = w22_gs_native_wp_repair_core_pure_11c496_wr64le(sp_p, 0, nsp) in
  let ep = rst + nsp * 24 in
  let kind = w22_gs_native_wp_repair_core_pure_11c496_rd64le(ep, 0) in let a = w22_gs_native_wp_repair_core_pure_11c496_rd64le(ep, 8) in let b = w22_gs_native_wp_repair_core_pure_11c496_rd64le(ep, 16) in
  let _x = (kind == 0) ? b_putc(buf, cap, pos_p, a) :
           (kind == 2) ? b_put(buf, cap, pos_p, a, b, nwrc_g_scr(g) + 2048) :
           (kind == 3) ? b_put_i64(buf, cap, pos_p, a, nwrc_g_scr(g) + 2048) :
           (kind == 4) ? b_put(buf, cap, pos_p, g_pool(g) + a, b, nwrc_g_scr(g) + 2048) :
           render_node_step(st, a, b) in
  st + ((_us + _x) & 0);

/// WP-repair core helper: buf id pass.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn buf_id_pass(p:int, dep:int) -> int = p + (dep & 0);
/// WP-repair core helper:  ir dep.
/// Args: x.
/// Returns: int result.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn _ir_dep(x:int) -> int = x & 0;

/// AST/expression renderer helper: expr str.
/// Args: g, id, out, cap.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn render_expr_str(g:int, id:int, out:int, cap:int) -> int =
  let rst = g_work(g) + 25472 in
  let scr = nwrc_g_scr(g) + 1536 in
  let pos_p = scr + 64 in
  let sp_p = scr + 72 in
  let _z0 = bslice_wr_b(out, 0, 0) in
  let _p0 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(pos_p, 0, 0) in
  let _s0 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(sp_p, 0, 0) in
  let _pu = rs_push(rst + ((_z0 + _p0 + _s0) & 0), sp_p, 1, id, 0) in
  let _st0 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(scr, 0, g), 8, buf_id_pass(out, _pu)), 16, cap), 24, pos_p), 32, sp_p), 40, rst) in
  let _rf = iterate(render_step, 4096, _st0) in
  w22_gs_native_wp_repair_core_pure_11c496_rd64le(pos_p + (_rf & 0), 0);

/// WP-repair core helper: expr eq rendered.
/// Returns: int result.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn expr_eq_rendered(g:int, a:int, b:int) -> int =
  let ba = g_work(g) + 2560 in
  let bb = g_work(g) + 3072 in
  let la = render_expr_str(g, a, ba, 384) in
  let lb = render_expr_str(g, b, bb + (la & 0), 384) in
  w22_gs_native_wp_repair_core_pure_11c496_str_eq(ba + (lb & 0), la, bb, lb, nwrc_g_scr(g));

// ---------- Lexer Helpers (Parser state p: [src, len, pos]) ----------
/// WP-repair core helper: p pos.
/// Returns: int result.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn p_pos(p:int) -> int = w22_gs_native_wp_repair_core_pure_11c496_rd64le(p, 16);
/// WP-repair core helper: p set.
/// Returns: int result.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn p_set(p:int, v:int) -> int = w22_gs_native_wp_repair_core_pure_11c496_wr64le(p, 16, v);

/// Source scanner skip helper: ln cmt step.
/// Returns: int result.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn skip_ln_cmt_step(st:int, _k:int) -> int =
  let p = w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 0) in let len = w22_gs_native_wp_repair_core_pure_11c496_rd64le(p, 8) in let pos = p_pos(p) in
  (pos >= len || bslice_ub(w22_gs_native_wp_repair_core_pure_11c496_rd64le(p, 0), pos) == 10) ? st : (let _u = p_set(p, pos + 1) in st + (_u & 0));
/// Source scanner skip helper: bl cmt step.
/// Returns: int result.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn skip_bl_cmt_step(st:int, _k:int) -> int =
  let p = w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 0) in let len = w22_gs_native_wp_repair_core_pure_11c496_rd64le(p, 8) in let pos = p_pos(p) in let s = w22_gs_native_wp_repair_core_pure_11c496_rd64le(p, 0) in
  (pos + 1 >= len || (bslice_ub(s, pos) == 42 && bslice_ub(s, pos + 1) == 47)) ? st : (let _u = p_set(p, pos + 1) in st + (_u & 0));
/// Native WP-repair helper: skip ws step.
/// Returns: int result.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn nwrc18_skip_ws_step(st:int, _k:int) -> int =
  let p = w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 0) in let len = w22_gs_native_wp_repair_core_pure_11c496_rd64le(p, 8) in let pos = p_pos(p) in let s = w22_gs_native_wp_repair_core_pure_11c496_rd64le(p, 0) in
  (pos >= len) ? st :
  (let c = bslice_ub(s, pos) in
   (nwrc18_is_space(c) != 0) ? (let _u = p_set(p, pos + 1) in st + (_u & 0)) :
   (c == 47 && pos + 1 < len && bslice_ub(s, pos + 1) == 47) ? (
     let _u1 = p_set(p, pos + 2) in
     let _l = iterate(skip_ln_cmt_step, 4096, w22_gs_native_wp_repair_core_pure_11c496_wr64le(st + 64, 0, p + (_u1 & 0))) in
     st + ((_u1 + _l) & 0)) :
   (c == 47 && pos + 1 < len && bslice_ub(s, pos + 1) == 42) ? (
     let _u1 = p_set(p, pos + 2) in
     let _l = iterate(skip_bl_cmt_step, 4096, w22_gs_native_wp_repair_core_pure_11c496_wr64le(st + 64, 0, p + (_u1 & 0))) in
     let np = p_pos(p + (_l & 0)) in
     let _u2 = (np + 1 < len) ? p_set(p, np + 2) : 0 in
     st + ((_u1 + _l + _u2) & 0)) :
   st);
/// Source scanner skip helper: ws comments.
/// Returns: int result.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn skip_ws_comments(p:int, scr:int) -> int =
  let _r = iterate(nwrc18_skip_ws_step, 512, w22_gs_native_wp_repair_core_pure_11c496_wr64le(scr, 0, p)) in 0 + (_r & 0);

/// WP-repair core helper: match kw.
/// Returns: int result.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn match_kw(p:int, kw:int, klen:int, scr:int) -> int =
  let _w = skip_ws_comments(p, scr) in
  let pos = p_pos(p + (_w & 0)) in let len = w22_gs_native_wp_repair_core_pure_11c496_rd64le(p, 8) in let s = w22_gs_native_wp_repair_core_pure_11c496_rd64le(p, 0) in
  (pos + klen > len) ? 0 :
  ((bslice_mem_eq_n(s + pos, kw, klen, scr) == 0) ? 0 :
   ((pos + klen < len && nwrc18_is_alnum(bslice_ub(s, pos + klen)) != 0) ? 0 :
    (let _u = p_set(p, pos + klen) in 1 + (_u & 0))));
/// WP-repair core helper: peek kw.
/// Returns: int result.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn peek_kw(p:int, kw:int, klen:int, scr:int) -> int =
  let saved = p_pos(p) in
  let ok = match_kw(p, kw, klen, scr) in
  let _r = p_set(p, saved + (ok & 0)) in
  ok + (_r & 0);
/// WP-repair core helper: match sym.
/// Returns: int result.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn match_sym(p:int, sym:int, slen:int, scr:int) -> int =
  let _w = skip_ws_comments(p, scr) in
  let pos = p_pos(p + (_w & 0)) in let len = w22_gs_native_wp_repair_core_pure_11c496_rd64le(p, 8) in let s = w22_gs_native_wp_repair_core_pure_11c496_rd64le(p, 0) in
  (pos + slen > len) ? 0 :
  ((bslice_mem_eq_n(s + pos, sym, slen, scr) == 0) ? 0 :
   (let _u = p_set(p, pos + slen) in 1 + (_u & 0)));

/// WP-repair core helper: ident scan step.
/// Returns: int result.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn ident_scan_step(st:int, _k:int) -> int =
  let p = w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 0) in let len = w22_gs_native_wp_repair_core_pure_11c496_rd64le(p, 8) in let pos = p_pos(p) in
  (pos < len && nwrc18_is_alnum(bslice_ub(w22_gs_native_wp_repair_core_pure_11c496_rd64le(p, 0), pos)) != 0) ? (let _u = p_set(p, pos + 1) in st + (_u & 0)) : st;
/// Parser helper: ident.
/// Returns: int result.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn parse_ident(p:int, out:int, cap:int, out_len_p:int, scr:int) -> int =
  let _w = skip_ws_comments(p, scr) in
  let pos = p_pos(p + (_w & 0)) in let len = w22_gs_native_wp_repair_core_pure_11c496_rd64le(p, 8) in let s = w22_gs_native_wp_repair_core_pure_11c496_rd64le(p, 0) in
  (pos >= len || bslice_is_alpha_us(bslice_ub(s, pos)) == 0) ? 0 :
  (let _sc = iterate(ident_scan_step, 256, w22_gs_native_wp_repair_core_pure_11c496_wr64le(scr, 0, p)) in
   let n = p_pos(p + (_sc & 0)) - pos in
   let _cp = copy_str_clamp(out, cap, s + pos, n, out_len_p, scr) in
   1 + (_cp & 0));

// ---------- Iterative Continuation-Stack Expression Parser ----------
// Frame (48 B) in g_stk (cap 256 frames = 12288 B):
//   0: kind
//      1 = EXPR_T (after ? expect :, parse tbr)
//      2 = EXPR_E (after :, parse ebr, aux1=cond, aux2=tbr)
//      3 = EXPR_COND (after parse_or, check ?)
//      4 = OR_LOOP (aux1=lhs)
//      5 = AND_LOOP (aux1=lhs)
//      6 = CMP_LOOP (aux1=lhs, aux2=op)
//      7 = ADD_LOOP (aux1=lhs, aux2=op)
//      8 = MUL_LOOP (aux1=lhs, aux2=op)
//      9 = UNARY_NOT
//     10 = UNARY_NEG
//     11 = PAREN_END
//     12 = IF_COND
//     13 = IF_TBR (aux1=cond)
//     14 = IF_EBR (aux1=cond, aux2=tbr)
//     15 = LET_VAL (aux1=name_off, aux2=name_len)
//     16 = LET_BODY (aux1=name_off, aux2=name_len, aux3=val)
//     17 = CALL_ARG (aux1=call_node_id)
//   8: aux1
//  16: aux2
//  24: aux3
//  32: depth

// Parser engine state `ps`:
//   0: g
//   8: p
//  16: sp (frame stack pointer)
//  24: mode (0=want_expr, 1=have_val, 2=done, 3=error)
//  32: entry (0=expr, 1=or, 2=and, 3=cmp, 4=add, 5=mul, 6=unary, 7=primary)
//  40: cur_val
//  48: depth
/// Parser state helper: push.
/// Args: g, ps, kd, a1, a2, a3.
/// Returns: int result.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn ps_push(g:int, ps:int, kd:int, a1:int, a2:int, a3:int) -> int =
  let kind = kd & 65535 in let depth = kd >> 16 in
  let sp = w22_gs_native_wp_repair_core_pure_11c496_rd64le(ps, 16) in
  (sp >= 256) ? w22_gs_native_wp_repair_core_pure_11c496_wr64le(g, 240, 1) :
  (let ep = g_stk(g) + sp * 48 in
   let _w0 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(ep, 0, kind) in
   let _w1 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(ep, 8, a1) in
   let _w2 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(ep, 16, a2) in
   let _w3 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(ep, 24, a3) in
   let _w4 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(ep, 32, depth) in
   w22_gs_native_wp_repair_core_pure_11c496_wr64le(ps, 16, sp + 1) + ((_w0 + _w1 + _w2 + _w3 + _w4) & 0));

/// Parser state helper: ret.
/// Args: ps, val.
/// Returns: int result.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn ps_ret(ps:int, val:int) -> int =
  let _w0 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(ps, 40, val) in
  w22_gs_native_wp_repair_core_pure_11c496_wr64le(ps, 24, 1) + (_w0 & 0);
/// Parser state helper: call.
/// Args: ps, entry, depth.
/// Returns: int result.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn ps_call(ps:int, entry:int, depth:int) -> int =
  let _w0 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(ps, 32, entry) in
  let _w1 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(ps, 48, depth) in
  w22_gs_native_wp_repair_core_pure_11c496_wr64le(ps, 24, 0) + ((_w0 + _w1) & 0);
/// Parser state helper: err.
/// Args: g, ps.
fn ps_err(g:int, ps:int) -> int =
  let _e = w22_gs_native_wp_repair_core_pure_11c496_wr64le(g, 240, 1) in
  let _w0 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(ps, 40, 0 - 1) in
  w22_gs_native_wp_repair_core_pure_11c496_wr64le(ps, 24, 1) + ((_e + _w0) & 0);

/// Native WP-repair core helper: scan str step.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn nwrc_scan_str_step(st:int, _k:int) -> int =
  (w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 8) != 0) ? st :
  (let p = w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 0) in let pos = p_pos(p) in let len = w22_gs_native_wp_repair_core_pure_11c496_rd64le(p, 8) in let s = w22_gs_native_wp_repair_core_pure_11c496_rd64le(p, 0) in
   (pos >= len) ? w22_gs_native_wp_repair_core_pure_11c496_wr64le(st, 8, 1) :
   ((bslice_ub(s, pos) == 92 && pos + 1 < len) ? (let _u = p_set(p, pos + 2) in st + (_u & 0)) :
    ((bslice_ub(s, pos) == 34) ? (let _u = p_set(p, pos + 1) in w22_gs_native_wp_repair_core_pure_11c496_wr64le(st, 8, 1) + (_u & 0)) :
     (let _u = p_set(p, pos + 1) in st + (_u & 0)))));

/// WP-repair core helper: scan int step.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn scan_int_step(st:int, _k:int) -> int =
  let p = w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 0) in let pos = p_pos(p) in let len = w22_gs_native_wp_repair_core_pure_11c496_rd64le(p, 8) in let s = w22_gs_native_wp_repair_core_pure_11c496_rd64le(p, 0) in
  (pos < len && bslice_is_digit(bslice_ub(s, pos)) != 0) ?
  (let nv = w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 8) * 10 + (bslice_ub(s, pos) - 48) in
   let _u = p_set(p, pos + 1) in
   w22_gs_native_wp_repair_core_pure_11c496_wr64le(st, 8, nv) + (_u & 0)) : st;

/// WP-repair core helper: pe want primary.
/// Returns: int result.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn pe_want_primary(g:int, ps:int, p:int, depth:int) -> int =
  let scr = nwrc_g_scr(g) in
  (depth > 40) ? ps_err(g, ps) :
  (let _w = skip_ws_comments(p, scr) in
   let pos = p_pos(p + (_w & 0)) in let len = w22_gs_native_wp_repair_core_pure_11c496_rd64le(p, 8) in let s = w22_gs_native_wp_repair_core_pure_11c496_rd64le(p, 0) in
   (pos >= len) ? ps_err(g, ps) :
   (let c = bslice_ub(s, pos) in
    (c == 40) ? (
      let _u = p_set(p, pos + 1) in
      let _pu = ps_push(g, ps + (_u & 0), (11) + ((depth) << 16), 0, 0, 0) in
      ps_call(ps + (_pu & 0), 0, depth + 1)) :
    (c == 34) ? (
      let _u = p_set(p, pos + 1) in
      let _sc = iterate(nwrc_scan_str_step, 4096, w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(scr, 0, p + (_u & 0)), 8, 0)) in
      let slen = p_pos(p + (_sc & 0)) - pos in
      let id = node_alloc(g, 3) in
      (id < 0) ? ps_ret(ps, id) :
      (let off = pool_add(g, s + pos, slen) in
       let _w0 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(nd_p(g, id), 32, off) in
       let _w1 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(nd_p(g, id), 40, slen) in
       ps_ret(ps + ((_w0 + _w1) & 0), id))) :
    (bslice_is_digit(c) != 0) ? (
      let rf = iterate(scan_int_step, 64, w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(scr, 0, p), 8, 0)) in
      let v = w22_gs_native_wp_repair_core_pure_11c496_rd64le(rf, 8) in
      ps_ret(ps, make_int(g, v))) :
    (match_kw(p, (nwrc_g_sp(g) + 112), 4, scr) != 0) ? ps_ret(ps, make_bool(g, 1)) :
    (match_kw(p, (nwrc_g_sp(g) + 120), 5, scr) != 0) ? ps_ret(ps, make_bool(g, 0)) :
    (match_kw(p, (nwrc_g_sp(g) + 128), 2, scr) != 0) ? (
      let _pu = ps_push(g, ps, (12) + ((depth) << 16), 0, 0, 0) in
      ps_call(ps + (_pu & 0), 0, depth + 1)) :
    (match_kw(p, (nwrc_g_sp(g) + 152), 3, scr) != 0) ? (
      let idb = g_work(g) + 3968 in let nlp = scr + 64 in
      (parse_ident(p, idb, 64, nlp, scr) == 0) ? ps_err(g, ps) :
      ((match_sym(p, (nwrc_g_sp(g) + 240), 1, scr) == 0) ? ps_err(g, ps) :
       (let nl = w22_gs_native_wp_repair_core_pure_11c496_rd64le(nlp, 0) in
        let off = pool_add(g, idb, nl) in
        let _pu = ps_push(g, ps, (15) + ((depth) << 16), off, nl, 0) in
        ps_call(ps + (_pu & 0), 0, depth + 1)))) :
    (bslice_is_alpha_us(c) != 0) ? (
      let idb = g_work(g) + 3968 in let nlp = scr + 64 in
      let _pi = parse_ident(p, idb, 64, nlp, scr) in
      let nl = w22_gs_native_wp_repair_core_pure_11c496_rd64le(nlp + (_pi & 0), 0) in
      let _ws = skip_ws_comments(p, scr) in
      let p2 = p_pos(p + (_ws & 0)) in
      (p2 < len && bslice_ub(s, p2) == 40) ? (
        let _u = p_set(p, p2 + 1) in
        let id = node_alloc(g, 20) in
        (id < 0) ? ps_ret(ps + (_u & 0), id) :
        (let off = pool_add(g, idb, nl) in
         let _w0 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(nd_p(g, id), 32, off) in
         let _w1 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(nd_p(g, id), 40, nl) in
         let _ws2 = skip_ws_comments(p, scr) in
         let p3 = p_pos(p + ((_u + _w0 + _w1 + _ws2) & 0)) in
         (p3 < len && bslice_ub(s, p3) != 41) ? (
           let _pu = ps_push(g, ps, (17) + ((depth) << 16), id, 0, 0) in
           ps_call(ps + (_pu & 0), 0, depth + 1)
         ) : (
           let _m = match_sym(p, (nwrc_g_sp(g) + 208), 1, scr) in
           let _e = (_m == 0) ? w22_gs_native_wp_repair_core_pure_11c496_wr64le(g, 240, 1) : 0 in
           ps_ret(ps + ((_m + _e) & 0), id)))) :
      (let id = node_alloc(g, 4) in
       (id < 0) ? ps_ret(ps, id) :
       (let off = pool_add(g, idb, nl) in
        let _w0 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(nd_p(g, id), 32, off) in
        let _w1 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(nd_p(g, id), 40, nl) in
        ps_ret(ps + ((_w0 + _w1) & 0), id)))) :
    ps_err(g, ps)));

/// WP-repair core helper: pe want.
/// Args: g, ps.
/// Returns: int result.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn pe_want(g:int, ps:int) -> int =
  let p = w22_gs_native_wp_repair_core_pure_11c496_rd64le(ps, 8) in let entry = w22_gs_native_wp_repair_core_pure_11c496_rd64le(ps, 32) in let d = w22_gs_native_wp_repair_core_pure_11c496_rd64le(ps, 48) in let scr = nwrc_g_scr(g) in
  (entry == 0) ? (let _pu = ps_push(g, ps, (3) + ((d) << 16), 0, 0, 0) in ps_call(ps + (_pu & 0), 1, d + 1)) :
  (entry == 1) ? (let _pu = ps_push(g, ps, (4) + ((d) << 16), 0 - 1, 0, 0) in ps_call(ps + (_pu & 0), 2, d + 1)) :
  (entry == 2) ? (let _pu = ps_push(g, ps, (5) + ((d) << 16), 0 - 1, 0, 0) in ps_call(ps + (_pu & 0), 3, d + 1)) :
  (entry == 3) ? (let _pu = ps_push(g, ps, (6) + ((d) << 16), 0 - 1, 0, 0) in ps_call(ps + (_pu & 0), 4, d + 1)) :
  (entry == 4) ? (let _pu = ps_push(g, ps, (7) + ((d) << 16), 0 - 1, 0, 0) in ps_call(ps + (_pu & 0), 5, d + 1)) :
  (entry == 5) ? (let _pu = ps_push(g, ps, (8) + ((d) << 16), 0 - 1, 0, 0) in ps_call(ps + (_pu & 0), 6, d + 1)) :
  (entry == 6) ? (
    let _w = skip_ws_comments(p, scr) in
    let pos = p_pos(p + (_w & 0)) in let len = w22_gs_native_wp_repair_core_pure_11c496_rd64le(p, 8) in let s = w22_gs_native_wp_repair_core_pure_11c496_rd64le(p, 0) in
    (pos < len && bslice_ub(s, pos) == 33 && (pos + 1 >= len || bslice_ub(s, pos + 1) != 61)) ? (
      let _u = p_set(p, pos + 1) in
      let _pu = ps_push(g, ps + (_u & 0), (9) + ((d) << 16), 0, 0, 0) in
      ps_call(ps + (_pu & 0), 6, d + 1)) :
    (pos < len && bslice_ub(s, pos) == 45) ? (
      let _u = p_set(p, pos + 1) in
      let _pu = ps_push(g, ps + (_u & 0), (10) + ((d) << 16), 0, 0, 0) in
      ps_call(ps + (_pu & 0), 6, d + 1)) :
    ps_call(ps, 7, d + 1)) :
  pe_want_primary(g, ps, p, d);

/// WP-repair core helper: match cmp op.
/// Returns: int result.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn match_cmp_op(g:int, p:int, scr:int) -> int =
  let _w = skip_ws_comments(p, scr) in
  (match_sym(p + (_w & 0), (nwrc_g_sp(g) + 312), 2, scr) != 0) ? 14 :
  (match_sym(p, (nwrc_g_sp(g) + 328), 2, scr) != 0) ? 16 :
  (match_sym(p, (nwrc_g_sp(g) + 288), 2, scr) != 0) ? 11 :
  (match_sym(p, (nwrc_g_sp(g) + 296), 2, scr) != 0) ? 12 :
  (match_sym(p, (nwrc_g_sp(g) + 304), 1, scr) != 0) ? 13 :
  (match_sym(p, (nwrc_g_sp(g) + 320), 1, scr) != 0) ? 15 : 0;

/// WP-repair core helper: pe have.
/// Args: g, ps.
/// Returns: int result.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn pe_have(g:int, ps:int) -> int =
  let sp = w22_gs_native_wp_repair_core_pure_11c496_rd64le(ps, 16) in
  (sp <= 0) ? w22_gs_native_wp_repair_core_pure_11c496_wr64le(ps, 24, 2) :
  (let p = w22_gs_native_wp_repair_core_pure_11c496_rd64le(ps, 8) in let scr = nwrc_g_scr(g) in
   let nsp = sp - 1 in
   let _us = w22_gs_native_wp_repair_core_pure_11c496_wr64le(ps, 16, nsp) in
   let ep = g_stk(g) + nsp * 48 in
   let kind = w22_gs_native_wp_repair_core_pure_11c496_rd64le(ep, 0) in
   let a1 = w22_gs_native_wp_repair_core_pure_11c496_rd64le(ep, 8) in let a2 = w22_gs_native_wp_repair_core_pure_11c496_rd64le(ep, 16) in let a3 = w22_gs_native_wp_repair_core_pure_11c496_rd64le(ep, 24) in
   let d = w22_gs_native_wp_repair_core_pure_11c496_rd64le(ep, 32) in
   let val = w22_gs_native_wp_repair_core_pure_11c496_rd64le(ps, 40) in
   (kind == 3) ? ( // EXPR_COND
     (match_sym(p, (nwrc_g_sp(g) + 248), 1, scr) != 0) ? (
       let _pu = ps_push(g, ps + (_us & 0), (1) + ((d) << 16), val, 0, 0) in
       ps_call(ps + (_pu & 0), 0, d + 1)) :
     ps_ret(ps + (_us & 0), val)) :
   (kind == 1) ? ( // EXPR_T
     (match_sym(p, (nwrc_g_sp(g) + 224), 1, scr) == 0) ? ps_err(g, ps + (_us & 0)) :
     (let _pu = ps_push(g, ps + (_us & 0), (2) + ((d) << 16), a1, val, 0) in
      ps_call(ps + (_pu & 0), 0, d + 1))) :
   (kind == 2) ? ps_ret(ps + (_us & 0), make_if(g, a1, a2, val)) :
   (kind == 4) ? ( // OR_LOOP
     let lhs = (a1 < 0) ? val : make_bin(g, 18, a1, val) in
     (match_sym(p, (nwrc_g_sp(g) + 344), 2, scr) != 0) ? (
       let _pu = ps_push(g, ps + (_us & 0), (4) + ((d) << 16), lhs, 0, 0) in
       ps_call(ps + (_pu & 0), 2, d + 1)) :
     ps_ret(ps + (_us & 0), lhs)) :
   (kind == 5) ? ( // AND_LOOP
     let lhs = (a1 < 0) ? val : make_bin(g, 17, a1, val) in
     (match_sym(p, (nwrc_g_sp(g) + 336), 2, scr) != 0) ? (
       let _pu = ps_push(g, ps + (_us & 0), (5) + ((d) << 16), lhs, 0, 0) in
       ps_call(ps + (_pu & 0), 3, d + 1)) :
     ps_ret(ps + (_us & 0), lhs)) :
   (kind == 6) ? ( // CMP_LOOP
     let lhs = (a1 < 0) ? val : make_bin(g, a2, a1, val) in
     let op = match_cmp_op(g, p, scr) in
     (op != 0) ? (
       let _pu = ps_push(g, ps + (_us & 0), (6) + ((d) << 16), lhs, op, 0) in
       ps_call(ps + (_pu & 0), 4, d + 1)) :
     ps_ret(ps + (_us & 0), lhs)) :
   (kind == 7) ? ( // ADD_LOOP
     let lhs = (a1 < 0) ? val : make_bin(g, a2, a1, val) in
     let _w = skip_ws_comments(p, scr) in
     (match_sym(p + (_w & 0), (nwrc_g_sp(g) + 264), 1, scr) != 0) ? (
       let _pu = ps_push(g, ps + (_us & 0), (7) + ((d) << 16), lhs, 8, 0) in
       ps_call(ps + (_pu & 0), 5, d + 1)) :
     (match_sym(p, (nwrc_g_sp(g) + 272), 1, scr) != 0) ? (
       let _pu = ps_push(g, ps + (_us & 0), (7) + ((d) << 16), lhs, 9, 0) in
       ps_call(ps + (_pu & 0), 5, d + 1)) :
     ps_ret(ps + (_us & 0), lhs)) :
   (kind == 8) ? ( // MUL_LOOP
     let lhs = (a1 < 0) ? val : make_bin(g, a2, a1, val) in
     (match_sym(p, (nwrc_g_sp(g) + 280), 1, scr) != 0) ? (
       let _pu = ps_push(g, ps + (_us & 0), (8) + ((d) << 16), lhs, 10, 0) in
       ps_call(ps + (_pu & 0), 6, d + 1)) :
     ps_ret(ps + (_us & 0), lhs)) :
   (kind == 9) ? ps_ret(ps + (_us & 0), make_unary(g, 7, val)) :
   (kind == 10) ? (
     (val >= 0 && nd_op(g, val) == 1) ? ps_ret(ps + (_us & 0), make_int(g, 0 - nd_iv(g, val))) :
     ps_ret(ps + (_us & 0), make_unary(g, 6, val))) :
   (kind == 11) ? (
     let _m = match_sym(p, (nwrc_g_sp(g) + 208), 1, scr) in
     let _e = (_m == 0) ? w22_gs_native_wp_repair_core_pure_11c496_wr64le(g, 240, 1) : 0 in
     ps_ret(ps + ((_us + _m + _e) & 0), val)) :
   (kind == 12) ? (
     (match_kw(p, (nwrc_g_sp(g) + 136), 4, scr) == 0) ? ps_err(g, ps + (_us & 0)) :
     (let _pu = ps_push(g, ps + (_us & 0), (13) + ((d) << 16), val, 0, 0) in
      ps_call(ps + (_pu & 0), 0, d + 1))) :
   (kind == 13) ? (
     (match_kw(p, (nwrc_g_sp(g) + 144), 4, scr) == 0) ? ps_err(g, ps + (_us & 0)) :
     (let _pu = ps_push(g, ps + (_us & 0), (14) + ((d) << 16), a1, val, 0) in
      ps_call(ps + (_pu & 0), 0, d + 1))) :
   (kind == 14) ? ps_ret(ps + (_us & 0), make_if(g, a1, a2, val)) :
   (kind == 15) ? (
     (match_kw(p, (nwrc_g_sp(g) + 160), 2, scr) == 0) ? ps_err(g, ps + (_us & 0)) :
     (let _pu = ps_push(g, ps + (_us & 0), (16) + ((d) << 16), a1, a2, val) in
      ps_call(ps + (_pu & 0), 0, d + 1))) :
   (kind == 16) ? (
     let id = node_alloc(g, 5) in
     (id < 0) ? ps_ret(ps + (_us & 0), id) :
     (let np = nd_p(g, id) in
      let _w0 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(np, 32, a1) in let _w1 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(np, 40, a2) in
      let _w2 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(np, 8, 2) in let _w3 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(np, 48, a3) in
      let _w4 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(np, 56, val) in
      ps_ret(ps + ((_us + _w0 + _w1 + _w2 + _w3 + _w4) & 0), id))) :
   (kind == 17) ? ( // CALL_ARG
     let np = nd_p(g, a1) in
     let na = w22_gs_native_wp_repair_core_pure_11c496_rd64le(np, 8) in
     let _wa = (na < 16) ? (let _x = w22_gs_native_wp_repair_core_pure_11c496_wr64le(np, 48 + na * 8, val) in w22_gs_native_wp_repair_core_pure_11c496_wr64le(np, 8, na + 1) + (_x & 0)) : 0 in
     let _w = skip_ws_comments(p, scr) in
     (match_sym(p + ((_us + _wa + _w) & 0), (nwrc_g_sp(g) + 216), 1, scr) != 0) ? (
       let _pu = ps_push(g, ps, (17) + ((d) << 16), a1, 0, 0) in
       ps_call(ps + (_pu & 0), 0, d + 1)) :
     (let _m = match_sym(p, (nwrc_g_sp(g) + 208), 1, scr) in
      let _e = (_m == 0) ? w22_gs_native_wp_repair_core_pure_11c496_wr64le(g, 240, 1) : 0 in
      ps_ret(ps + ((_m + _e) & 0), a1))) :
   w22_gs_native_wp_repair_core_pure_11c496_wr64le(ps, 24, 2));

/// Parser helper: expr step.
/// Returns: int result.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn parse_expr_step(st:int, _k:int) -> int =
  let ps = w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 0) in
  let mode = w22_gs_native_wp_repair_core_pure_11c496_rd64le(ps, 24) in
  (mode == 2 || mode == 3) ? st :
  (let g = w22_gs_native_wp_repair_core_pure_11c496_rd64le(ps, 0) in
   let _r = (mode == 0) ? pe_want(g, ps) : pe_have(g, ps) in
   st + (_r & 0));

/// Native WP-repair core helper: parse expr.
/// Returns: int result.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn nwrc_parse_expr(g:int, p:int) -> int =
  let ps = nwrc_g_scr(g) + 3072 in
  let _w0 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(ps, 0, g) in
  let _w1 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(ps, 8, p) in
  let _w2 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(ps, 16, 0) in
  let _w3 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(ps, 24, 0) in
  let _w4 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(ps, 32, 0) in
  let _w5 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(ps, 40, 0 - 1) in
  let _w6 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(ps, 48, 0) in
  let _rf = iterate(parse_expr_step, 4096, w22_gs_native_wp_repair_core_pure_11c496_wr64le(nwrc_g_scr(g) + 3200, 0, ps + ((_w0 + _w1 + _w2 + _w3 + _w4 + _w5 + _w6) & 0))) in
  w22_gs_native_wp_repair_core_pure_11c496_rd64le(ps + (_rf & 0), 40);

// ---------- Program Parser ----------
/// Source scanner skip helper: type step.
/// Returns: int result.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn skip_type_step(st:int, _k:int) -> int =
  (w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 0) != 0) ? st :
  (let p = w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 8) in let scr = w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 16) in let g = w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 40) in
   let _w = skip_ws_comments(p, scr) in
   let pos = p_pos(p + (_w & 0)) in let len = w22_gs_native_wp_repair_core_pure_11c496_rd64le(p, 8) in let s = w22_gs_native_wp_repair_core_pure_11c496_rd64le(p, 0) in
   (pos >= len) ? w22_gs_native_wp_repair_core_pure_11c496_wr64le(st, 0, 1) :
   (let paren = w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 24) in let angle = w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 32) in
    (paren == 0 && angle == 0 && (peek_kw(p, (nwrc_g_sp(g) + 168), 8, scr) != 0 || peek_kw(p, (nwrc_g_sp(g) + 184), 7, scr) != 0 || bslice_ub(s, pos) == 61 || bslice_ub(s, pos) == 59)) ?
      w22_gs_native_wp_repair_core_pure_11c496_wr64le(st, 0, 1) :
    (let c = bslice_ub(s, pos) in
     let _u = p_set(p, pos + 1) in
     let _p = (c == 40) ? w22_gs_native_wp_repair_core_pure_11c496_wr64le(st, 24, paren + 1) : ((c == 41 && paren > 0) ? w22_gs_native_wp_repair_core_pure_11c496_wr64le(st, 24, paren - 1) : 0) in
     let _a = (c == 60) ? w22_gs_native_wp_repair_core_pure_11c496_wr64le(st, 32, angle + 1) : ((c == 62 && angle > 0) ? w22_gs_native_wp_repair_core_pure_11c496_wr64le(st, 32, angle - 1) : 0) in
     st + ((_u + _p + _a) & 0))));
/// Source scanner skip helper: type expr.
/// Returns: int result.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn skip_type_expr(g:int, p:int, scr:int) -> int =
  let _r = iterate(skip_type_step, 512, w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(scr + 2048, 0, 0), 8, p), 16, scr), 24, 0), 32, 0), 40, g)) in
  0 + (_r & 0);

/// Source scanner skip helper: to semi step.
/// Returns: int result.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn skip_to_semi_step(st:int, _k:int) -> int =
  let p = w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 0) in let pos = p_pos(p) in let len = w22_gs_native_wp_repair_core_pure_11c496_rd64le(p, 8) in
  (pos >= len || bslice_ub(w22_gs_native_wp_repair_core_pure_11c496_rd64le(p, 0), pos) == 59) ? st : (let _u = p_set(p, pos + 1) in st + (_u & 0));
/// Source scanner skip helper: param type step.
/// Returns: int result.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn skip_param_type_step(st:int, _k:int) -> int =
  (w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 0) != 0) ? st :
  (let p = w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 8) in let pos = p_pos(p) in let len = w22_gs_native_wp_repair_core_pure_11c496_rd64le(p, 8) in let s = w22_gs_native_wp_repair_core_pure_11c496_rd64le(p, 0) in
   (pos >= len) ? w22_gs_native_wp_repair_core_pure_11c496_wr64le(st, 0, 1) :
   (let paren = w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 16) in let angle = w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 24) in let tc = bslice_ub(s, pos) in
    (paren == 0 && angle == 0 && (tc == 44 || tc == 41)) ? w22_gs_native_wp_repair_core_pure_11c496_wr64le(st, 0, 1) :
    (let _p = (tc == 40) ? w22_gs_native_wp_repair_core_pure_11c496_wr64le(st, 16, paren + 1) : ((tc == 41 && paren > 0) ? w22_gs_native_wp_repair_core_pure_11c496_wr64le(st, 16, paren - 1) : 0) in
     let _a = (tc == 60) ? w22_gs_native_wp_repair_core_pure_11c496_wr64le(st, 24, angle + 1) : ((tc == 62 && angle > 0) ? w22_gs_native_wp_repair_core_pure_11c496_wr64le(st, 24, angle - 1) : 0) in
     let _u = p_set(p, pos + 1) in
     st + ((_p + _a + _u) & 0))));

/// Native WP-repair core helper: parse params step.
/// Returns: int result.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn nwrc_parse_params_step(st:int, _k:int) -> int =
  (w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 0) != 0) ? st :
  (let g = w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 8) in let p = w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 16) in let fp = w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 24) in let scr = nwrc_g_scr(g) in
   let idb = g_work(g) + 3968 in let nlp = scr + 128 in
   (parse_ident(p, idb, 64, nlp, scr) == 0) ? (let _e = w22_gs_native_wp_repair_core_pure_11c496_wr64le(g, 240, 1) in w22_gs_native_wp_repair_core_pure_11c496_wr64le(st, 0, 2) + (_e & 0)) :
   (let pc = w22_gs_native_wp_repair_core_pure_11c496_rd64le(fp, 88) in
    let _cp = (pc < 16) ? (
      let _c1 = copy_str_clamp(fp + 120 + pc * 64, 64, idb, w22_gs_native_wp_repair_core_pure_11c496_rd64le(nlp, 0), fp + 1144 + pc * 8, scr) in
      w22_gs_native_wp_repair_core_pure_11c496_wr64le(fp, 88, pc + 1) + (_c1 & 0)) : 0 in
    let _ct = (match_sym(p + (_cp & 0), (nwrc_g_sp(g) + 224), 1, scr) != 0) ?
      iterate(skip_param_type_step, 512, w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(scr + 2048, 0, 0), 8, p), 16, 0), 24, 0)) : 0 in
    (match_sym(p + (_ct & 0), (nwrc_g_sp(g) + 216), 1, scr) != 0) ? (st + (_ct & 0)) : w22_gs_native_wp_repair_core_pure_11c496_wr64le(st, 0, 1)));

/// Parser helper: clauses step.
/// Returns: int result.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn parse_clauses_step(st:int, _k:int) -> int =
  (w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 0) != 0) ? st :
  (let g = w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 8) in let p = w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 16) in let fp = w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 24) in let scr = nwrc_g_scr(g) in
   (match_kw(p, (nwrc_g_sp(g) + 168), 8, scr) != 0) ? (
     let r = nwrc_parse_expr(g, p) in
     let rc = w22_gs_native_wp_repair_core_pure_11c496_rd64le(fp, 96) in
     let _w = (rc < 32) ? (let _x = w22_gs_native_wp_repair_core_pure_11c496_wr64le(fp, 1272 + rc * 8, r) in w22_gs_native_wp_repair_core_pure_11c496_wr64le(fp, 96, rc + 1) + (_x & 0)) : 0 in
     st + (_w & 0)) :
   (match_kw(p, (nwrc_g_sp(g) + 184), 7, scr) != 0) ? (
     let e = nwrc_parse_expr(g, p) in
     let ec = w22_gs_native_wp_repair_core_pure_11c496_rd64le(fp, 104) in
     let _w = (ec < 32) ? (let _x = w22_gs_native_wp_repair_core_pure_11c496_wr64le(fp, 1528 + ec * 8, e) in w22_gs_native_wp_repair_core_pure_11c496_wr64le(fp, 104, ec + 1) + (_x & 0)) : 0 in
     st + (_w & 0)) :
   w22_gs_native_wp_repair_core_pure_11c496_wr64le(st, 0, 1));

/// Parser helper: prog step.
/// Returns: int result.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn parse_prog_step(st:int, _k:int) -> int =
  (w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 0) != 0) ? st :
  (let g = w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 8) in let p = w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 16) in let scr = nwrc_g_scr(g) in
   let _w = skip_ws_comments(p, scr) in
   let pos = p_pos(p + (_w & 0)) in let len = w22_gs_native_wp_repair_core_pure_11c496_rd64le(p, 8) in
   (pos >= len) ? w22_gs_native_wp_repair_core_pure_11c496_wr64le(st, 0, 1) :
   ((match_kw(p, (nwrc_g_sp(g) + 104), 2, scr) == 0) ? (
      let _sk = iterate(skip_to_semi_step, 4096, w22_gs_native_wp_repair_core_pure_11c496_wr64le(scr + 2048, 0, p)) in
      let np = p_pos(p + (_sk & 0)) in
      let _u = (np < len) ? p_set(p, np + 1) : 0 in
      st + ((_sk + _u) & 0)) :
    (let fc = g_fn_cnt(g) in
     (fc >= 64) ? (let _e = w22_gs_native_wp_repair_core_pure_11c496_wr64le(g, 240, 1) in w22_gs_native_wp_repair_core_pure_11c496_wr64le(st, 0, 2) + (_e & 0)) :
     (let fp = fn_p(g, fc) in
      let _f0 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(fp, 72, pos) in
      let _f1 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(fp, 88, 0) in
      let _f2 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(fp, 96, 0) in
      let _f3 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(fp, 104, 0) in
      let _f4 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(fp, 112, 0 - 1) in
      let _fi = (_f0 + _f1 + _f2 + _f3 + _f4) & 0 in
      (parse_ident(p + _fi, fp, 64, fp + 64, scr) == 0) ? (let _e = w22_gs_native_wp_repair_core_pure_11c496_wr64le(g, 240, 1) in w22_gs_native_wp_repair_core_pure_11c496_wr64le(st, 0, 2) + (_e & 0)) :
      ((match_sym(p, (nwrc_g_sp(g) + 200), 1, scr) == 0) ? (let _e = w22_gs_native_wp_repair_core_pure_11c496_wr64le(g, 240, 1) in w22_gs_native_wp_repair_core_pure_11c496_wr64le(st, 0, 2) + (_e & 0)) :
       (let _wp = skip_ws_comments(p, scr) in
        let pp = p_pos(p + (_wp & 0)) in
        let _pa = (pp < len && bslice_ub(w22_gs_native_wp_repair_core_pure_11c496_rd64le(p, 0), pp) != 41) ?
          iterate(nwrc_parse_params_step, 32, w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(scr + 2560, 0, 0), 8, g), 16, p), 24, fp)) : 0 in
        (g_parse_err(g + (_pa & 0)) != 0) ? w22_gs_native_wp_repair_core_pure_11c496_wr64le(st, 0, 2) :
        ((match_sym(p, (nwrc_g_sp(g) + 208), 1, scr) == 0) ? (let _e = w22_gs_native_wp_repair_core_pure_11c496_wr64le(g, 240, 1) in w22_gs_native_wp_repair_core_pure_11c496_wr64le(st, 0, 2) + (_e & 0)) :
         (let _rt = (match_sym(p, (nwrc_g_sp(g) + 256), 2, scr) != 0) ? skip_type_expr(g, p, scr) : 0 in
          let _cl = iterate(parse_clauses_step, 64, w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(scr + 2560, 0, 0), 8, g), 16, p + (_rt & 0)), 24, fp)) in
          ((match_sym(p + (_cl & 0), (nwrc_g_sp(g) + 240), 1, scr) == 0) ? (let _e = w22_gs_native_wp_repair_core_pure_11c496_wr64le(g, 240, 1) in w22_gs_native_wp_repair_core_pure_11c496_wr64le(st, 0, 2) + (_e & 0)) :
           (let body = nwrc_parse_expr(g, p) in
            let _fb = w22_gs_native_wp_repair_core_pure_11c496_wr64le(fp, 112, body) in
            ((match_sym(p + (_fb & 0), (nwrc_g_sp(g) + 232), 1, scr) == 0) ? (let _e = w22_gs_native_wp_repair_core_pure_11c496_wr64le(g, 240, 1) in w22_gs_native_wp_repair_core_pure_11c496_wr64le(st, 0, 2) + (_e & 0)) :
             (let _fe = w22_gs_native_wp_repair_core_pure_11c496_wr64le(fp, 80, p_pos(p)) in
              (g_parse_err(g + (_fe & 0)) != 0) ? w22_gs_native_wp_repair_core_pure_11c496_wr64le(st, 0, 2) :
              (let _u = w22_gs_native_wp_repair_core_pure_11c496_wr64le(g, 96, fc + 1) in st + (_u & 0))))))))))))));

/// Parser helper: program.
/// Returns: int result.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn parse_program(g:int, src:int, len:int) -> int =
  let _r0 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(g, 80, 0) in
  let _r1 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(g, 56, 0) in
  let _r2 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(g, 96, 0) in
  let _r3 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(g, 240, 0) in
  let p = nwrc_g_scr(g) + 3584 in
  let _p0 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(p, 0, src) in
  let _p1 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(p, 8, len) in
  let _p2 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(p, 16, 0) in
  let _dep = (_r0 + _r1 + _r2 + _r3 + _p0 + _p1 + _p2) & 0 in
  let _rf = iterate(parse_prog_step, 128, w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(nwrc_g_scr(g) + 3712, 0, 0), 8, g + _dep), 16, p)) in
  (g_fn_cnt(g + (_rf & 0)) > 0 && g_parse_err(g) == 0) ? 1 : 0;

// ---------- Stage 2: find_fn_idx, subst_expr, inline_pure_calls, expr_uses_only_params, simplify_pure_expr ----------
/// WP-repair core helper: find fn step.
/// Returns: int result.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn find_fn_step(st:int, _k:int) -> int =
  (w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 0) != 0) ? st :
  (let i = w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 24) in let g = w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 8) in
   (i >= g_fn_cnt(g)) ? w22_gs_native_wp_repair_core_pure_11c496_wr64le(st, 0, 2) :
   (let fp = fn_p(g, i) in
    (w22_gs_native_wp_repair_core_pure_11c496_str_eq(fp, w22_gs_native_wp_repair_core_pure_11c496_rd64le(fp, 64), w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 16), w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 32), nwrc_g_scr(g) + 2048) != 0) ?
      w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(st, 0, 1), 40, i) :
      w22_gs_native_wp_repair_core_pure_11c496_wr64le(st, 24, i + 1)));
/// WP-repair core helper: find fn idx.
/// Args: g, name, nlen.
/// Returns: int result.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn find_fn_idx(g:int, name:int, nlen:int) -> int =
  let rf = iterate(find_fn_step, 65, w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(nwrc_g_scr(g) + 2560, 0, 0), 8, g), 16, name), 24, 0), 32, nlen), 40, 0 - 1)) in
  w22_gs_native_wp_repair_core_pure_11c496_rd64le(rf, 40);

// SubstMap in g_work: names_p(6464), lens_p(6592), vals_p(6720), count=sm_cnt
/// Expression substitution helper: lookup step.
/// Returns: int result.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn subst_lookup_step(st:int, _k:int) -> int =
  (w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 0) != 0) ? st :
  (let i = w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 24) in let cnt = w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 32) in
   (i >= cnt) ? w22_gs_native_wp_repair_core_pure_11c496_wr64le(st, 0, 2) :
   (let g = w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 8) in let w = g_work(g) in
    let nm = w22_gs_native_wp_repair_core_pure_11c496_rd64le(w + 6464, i * 8) in let nl = w22_gs_native_wp_repair_core_pure_11c496_rd64le(w + 6592, i * 8) in
    (w22_gs_native_wp_repair_core_pure_11c496_str_eq(w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 16), w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 40), nm, nl, nwrc_g_scr(g) + 2048) != 0) ?
      w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(st, 0, 1), 48, w22_gs_native_wp_repair_core_pure_11c496_rd64le(w + 6720, i * 8)) :
      w22_gs_native_wp_repair_core_pure_11c496_wr64le(st, 24, i + 1)));
/// Expression substitution helper: lookup.
/// Args: g, sm_cnt, vn, vl, fallback.
/// Returns: int result.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn subst_lookup(g:int, sm_cnt:int, vn:int, vl:int, fallback:int) -> int =
  let rf = iterate(subst_lookup_step, 17, w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(nwrc_g_scr(g) + 2560, 0, 0), 8, g), 16, vn), 24, 0), 32, sm_cnt), 40, vl), 48, fallback)) in
  w22_gs_native_wp_repair_core_pure_11c496_rd64le(rf, 48);

// Iterative subst_expr using g_stk (frame 192 B: [kind(0=enter,1=build), id, depth, idx, na, new_id, new_args...])
/// Expression substitution helper: step.
/// Returns: int result.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn subst_step(st:int, _k:int) -> int =
  let sp_p = st + 16 in let sp = w22_gs_native_wp_repair_core_pure_11c496_rd64le(sp_p, 0) in
  (sp <= 0) ? st :
  (let g = w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 0) in let sm_cnt = w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 8) in
   let ep = g_stk(g) + (sp - 1) * 192 in
   let kind = w22_gs_native_wp_repair_core_pure_11c496_rd64le(ep, 0) in let id = w22_gs_native_wp_repair_core_pure_11c496_rd64le(ep, 8) in let depth = w22_gs_native_wp_repair_core_pure_11c496_rd64le(ep, 16) in
   (kind == 0) ? (
     (id < 0 || depth > 48) ? (let _w = w22_gs_native_wp_repair_core_pure_11c496_wr64le(st, 24, id) in (st + (w22_gs_native_wp_repair_core_pure_11c496_wr64le(sp_p, 0, sp - 1) & 0)) + (_w & 0)) :
     (let op = nd_op(g, id) in let na = nd_na(g, id) in
      (op == 4) ? (
        let rv = subst_lookup(g, sm_cnt, g_pool(g) + nd_so(g, id), nd_sl(g, id), id) in
        let _w = w22_gs_native_wp_repair_core_pure_11c496_wr64le(st, 24, rv) in (st + (w22_gs_native_wp_repair_core_pure_11c496_wr64le(sp_p, 0, sp - 1) & 0)) + (_w & 0)) :
      (na == 0) ? (let _w = w22_gs_native_wp_repair_core_pure_11c496_wr64le(st, 24, id) in (st + (w22_gs_native_wp_repair_core_pure_11c496_wr64le(sp_p, 0, sp - 1) & 0)) + (_w & 0)) :
      (let _w0 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(ep, 0, 1) in
       let _w1 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(ep, 24, 0) in
       let _w2 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(ep, 32, na) in
       let ch = nd_a(g, id, 0) in
       let ne = g_stk(g) + sp * 192 in
       let _n0 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(ne, 0, 0) in
       let _n1 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(ne, 8, ch) in
       let _n2 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(ne, 16, depth + 1) in
       (st + (w22_gs_native_wp_repair_core_pure_11c496_wr64le(sp_p, 0, sp + 1) & 0)) + ((_w0 + _w1 + _w2 + _n0 + _n1 + _n2) & 0)))) :
   (let idx = w22_gs_native_wp_repair_core_pure_11c496_rd64le(ep, 24) in let na = w22_gs_native_wp_repair_core_pure_11c496_rd64le(ep, 32) in let rv = w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 24) in
    let _sa = w22_gs_native_wp_repair_core_pure_11c496_wr64le(ep, 48 + idx * 8, rv) in
    let nidx = idx + 1 in
    (nidx < na) ? (
      let _wi = w22_gs_native_wp_repair_core_pure_11c496_wr64le(ep + (_sa & 0), 24, nidx) in
      let ch = nd_a(g, id, nidx) in
      let ne = g_stk(g) + sp * 192 in
      let _n0 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(ne, 0, 0) in let _n1 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(ne, 8, ch) in let _n2 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(ne, 16, depth + 1) in
      (st + (w22_gs_native_wp_repair_core_pure_11c496_wr64le(sp_p, 0, sp + 1) & 0)) + ((_sa + _wi + _n0 + _n1 + _n2) & 0)) :
    (let np_o = nd_p(g, id) in
     let nid = node_alloc(g, w22_gs_native_wp_repair_core_pure_11c496_rd64le(np_o, 0)) in
     (nid < 0) ? (let _w = w22_gs_native_wp_repair_core_pure_11c496_wr64le(st, 24, id) in (st + (w22_gs_native_wp_repair_core_pure_11c496_wr64le(sp_p, 0, sp - 1) & 0)) + ((_sa + _w) & 0)) :
     (let np_n = nd_p(g, nid) in
      let _c0 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(np_n, 8, na) in
      let _c1 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(np_n, 16, w22_gs_native_wp_repair_core_pure_11c496_rd64le(np_o, 16)) in
      let _c2 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(np_n, 24, w22_gs_native_wp_repair_core_pure_11c496_rd64le(np_o, 24)) in
      let _c3 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(np_n, 32, w22_gs_native_wp_repair_core_pure_11c496_rd64le(np_o, 32)) in
      let _c4 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(np_n, 40, w22_gs_native_wp_repair_core_pure_11c496_rd64le(np_o, 40)) in
      let _ca = (bslice_copy_n(np_n + 48, 0, ep + 48 + (_sa & 0), 0, na * 8) + (nwrc_g_scr(g) + 2048 & 0)) in
      let _w = w22_gs_native_wp_repair_core_pure_11c496_wr64le(st, 24, nid) in
      (st + (w22_gs_native_wp_repair_core_pure_11c496_wr64le(sp_p, 0, sp - 1) & 0)) + ((_sa + _c0 + _c1 + _c2 + _c3 + _c4 + _ca + _w) & 0)))));

/// Expression substitution helper: expr.
/// Args: g, id, sm_cnt.
/// Returns: int result.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn subst_expr(g:int, id:int, sm_cnt:int) -> int =
  let e0 = g_stk(g) in
  let _e0 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(e0, 0, 0) in let _e1 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(e0, 8, id) in let _e2 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(e0, 16, 0) in
  let st = nwrc_g_scr(g) + 3072 in
  let _s0 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(st, 0, g) in let _s1 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(st, 8, sm_cnt) in
  let _s2 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(st, 16, 1) in let _s3 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(st, 24, id) in
  let rf = iterate(subst_step, 4096, st + ((_e0 + _e1 + _e2 + _s0 + _s1 + _s2 + _s3) & 0)) in
  w22_gs_native_wp_repair_core_pure_11c496_rd64le(rf, 24);

// ---------- Iterative inline_pure_calls (single-level stack using g_stk at +163840) ----------
/// WP-repair core helper: load sm from args step.
/// Returns: int result.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn load_sm_from_args_step(st:int, _k:int) -> int =
  let i = w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 0) in let cnt = w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 8) in
  (i >= cnt) ? st :
  (let g = w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 16) in let fp = w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 24) in let args_p = w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 32) in let w = g_work(g) in
   let _w0 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(w + 6464, i * 8, fp + 120 + i * 64) in
   let _w1 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(w + 6592, i * 8, w22_gs_native_wp_repair_core_pure_11c496_rd64le(fp, 1144 + i * 8)) in
   let _w2 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(w + 6720, i * 8, w22_gs_native_wp_repair_core_pure_11c496_rd64le(args_p, i * 8)) in
   w22_gs_native_wp_repair_core_pure_11c496_wr64le(st, 0, i + 1) + ((_w0 + _w1 + _w2) & 0));

/// WP-repair core helper: inline step.
/// Returns: int result.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn inline_step(st:int, _k:int) -> int =
  let sp_p = st + 8 in let sp = w22_gs_native_wp_repair_core_pure_11c496_rd64le(sp_p, 0) in
  (sp <= 0) ? st :
  (let g = w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 0) in
   let base = g_stk(g) + 163840 in
   let ep = base + (sp - 1) * 192 in
   let kind = w22_gs_native_wp_repair_core_pure_11c496_rd64le(ep, 0) in let id = w22_gs_native_wp_repair_core_pure_11c496_rd64le(ep, 8) in let depth = w22_gs_native_wp_repair_core_pure_11c496_rd64le(ep, 16) in
   (kind == 0) ? (
     (id < 0 || depth <= 0) ? (let _w = w22_gs_native_wp_repair_core_pure_11c496_wr64le(st, 16, id) in (st + (w22_gs_native_wp_repair_core_pure_11c496_wr64le(sp_p, 0, sp - 1) & 0)) + (_w & 0)) :
     (let na = nd_na(g, id) in
      (na == 0) ? (let _w = w22_gs_native_wp_repair_core_pure_11c496_wr64le(st, 16, id) in (st + (w22_gs_native_wp_repair_core_pure_11c496_wr64le(sp_p, 0, sp - 1) & 0)) + (_w & 0)) :
      (let _w0 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(ep, 0, 1) in
       let _w1 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(ep, 24, 0) in
       let _w2 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(ep, 32, na) in
       let ne = base + sp * 192 in
       let _n0 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(ne, 0, 0) in let _n1 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(ne, 8, nd_a(g, id, 0)) in let _n2 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(ne, 16, depth) in
       (st + (w22_gs_native_wp_repair_core_pure_11c496_wr64le(sp_p, 0, sp + 1) & 0)) + ((_w0 + _w1 + _w2 + _n0 + _n1 + _n2) & 0)))) :
   (let idx = w22_gs_native_wp_repair_core_pure_11c496_rd64le(ep, 24) in let na = w22_gs_native_wp_repair_core_pure_11c496_rd64le(ep, 32) in let rv = w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 16) in
    let _sa = w22_gs_native_wp_repair_core_pure_11c496_wr64le(ep, 48 + idx * 8, rv) in
    let nidx = idx + 1 in
    (nidx < na) ? (
      let _wi = w22_gs_native_wp_repair_core_pure_11c496_wr64le(ep + (_sa & 0), 24, nidx) in
      let ne = base + sp * 192 in
      let _n0 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(ne, 0, 0) in let _n1 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(ne, 8, nd_a(g, id, nidx)) in let _n2 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(ne, 16, depth) in
      (st + (w22_gs_native_wp_repair_core_pure_11c496_wr64le(sp_p, 0, sp + 1) & 0)) + ((_sa + _wi + _n0 + _n1 + _n2) & 0)) :
    (let np_o = nd_p(g, id) in let op = w22_gs_native_wp_repair_core_pure_11c496_rd64le(np_o, 0) in
     (op == 20) ? (
       let fi = find_fn_idx(g, g_pool(g) + w22_gs_native_wp_repair_core_pure_11c496_rd64le(np_o, 32), w22_gs_native_wp_repair_core_pure_11c496_rd64le(np_o, 40)) in
       (fi >= 0 && w22_gs_native_wp_repair_core_pure_11c496_rd64le(fn_p(g, fi), 112) >= 0 && w22_gs_native_wp_repair_core_pure_11c496_rd64le(fn_p(g, fi), 88) == na) ? (
         let fp = fn_p(g, fi) in
         let _lm = iterate(load_sm_from_args_step, na, w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(nwrc_g_scr(g) + 2560, 0, 0), 8, na), 16, g), 24, fp), 32, ep + 48 + (_sa & 0))) in
         let inlined = subst_expr(g + (_lm & 0), w22_gs_native_wp_repair_core_pure_11c496_rd64le(fp, 112), na) in
         let _w0 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(ep, 0, 0) in let _w1 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(ep, 8, inlined) in let _w2 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(ep, 16, depth - 1) in
         st + ((_sa + _lm + _w0 + _w1 + _w2) & 0)
       ) : (
         let nid = node_alloc(g, op) in
         (nid < 0) ? (let _w = w22_gs_native_wp_repair_core_pure_11c496_wr64le(st, 16, id) in (st + (w22_gs_native_wp_repair_core_pure_11c496_wr64le(sp_p, 0, sp - 1) & 0)) + ((_sa + _w) & 0)) :
         (let np_n = nd_p(g, nid) in
          let _c0 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(np_n, 8, na) in let _c1 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(np_n, 16, w22_gs_native_wp_repair_core_pure_11c496_rd64le(np_o, 16)) in
          let _c2 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(np_n, 24, w22_gs_native_wp_repair_core_pure_11c496_rd64le(np_o, 24)) in let _c3 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(np_n, 32, w22_gs_native_wp_repair_core_pure_11c496_rd64le(np_o, 32)) in
          let _c4 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(np_n, 40, w22_gs_native_wp_repair_core_pure_11c496_rd64le(np_o, 40)) in
          let _ca = (bslice_copy_n(np_n + 48, 0, ep + 48 + (_sa & 0), 0, na * 8) + (nwrc_g_scr(g) + 2048 & 0)) in
          let _w = w22_gs_native_wp_repair_core_pure_11c496_wr64le(st, 16, nid) in
          (st + (w22_gs_native_wp_repair_core_pure_11c496_wr64le(sp_p, 0, sp - 1) & 0)) + ((_sa + _c0 + _c1 + _c2 + _c3 + _c4 + _ca + _w) & 0)))
     ) : (
       let nid = node_alloc(g, op) in
       (nid < 0) ? (let _w = w22_gs_native_wp_repair_core_pure_11c496_wr64le(st, 16, id) in (st + (w22_gs_native_wp_repair_core_pure_11c496_wr64le(sp_p, 0, sp - 1) & 0)) + ((_sa + _w) & 0)) :
       (let np_n = nd_p(g, nid) in
        let _c0 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(np_n, 8, na) in let _c1 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(np_n, 16, w22_gs_native_wp_repair_core_pure_11c496_rd64le(np_o, 16)) in
        let _c2 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(np_n, 24, w22_gs_native_wp_repair_core_pure_11c496_rd64le(np_o, 24)) in let _c3 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(np_n, 32, w22_gs_native_wp_repair_core_pure_11c496_rd64le(np_o, 32)) in
        let _c4 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(np_n, 40, w22_gs_native_wp_repair_core_pure_11c496_rd64le(np_o, 40)) in
        let _ca = (bslice_copy_n(np_n + 48, 0, ep + 48 + (_sa & 0), 0, na * 8) + (nwrc_g_scr(g) + 2048 & 0)) in
        let _w = w22_gs_native_wp_repair_core_pure_11c496_wr64le(st, 16, nid) in
        (st + (w22_gs_native_wp_repair_core_pure_11c496_wr64le(sp_p, 0, sp - 1) & 0)) + ((_sa + _c0 + _c1 + _c2 + _c3 + _c4 + _ca + _w) & 0))))));

/// WP-repair core helper: inline pure calls.
/// Args: g, id, depth.
/// Returns: int result.
fn inline_pure_calls(g:int, id:int, depth:int) -> int =
  let base = g_stk(g) + 163840 in
  let _e0 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(base, 0, 0) in let _e1 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(base, 8, id) in let _e2 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(base, 16, depth) in
  let st = nwrc_g_scr(g) + 3328 in
  let _s0 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(st, 0, g) in let _s1 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(st, 8, 1) in let _s2 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(st, 16, id) in
  let rf = iterate(inline_step, 4096, st + ((_e0 + _e1 + _e2 + _s0 + _s1 + _s2) & 0)) in
  w22_gs_native_wp_repair_core_pure_11c496_rd64le(rf, 16);

// ---------- expr_uses_only_params ----------
/// WP-repair core helper: has param step.
/// Returns: int result.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn has_param_step(st:int, _k:int) -> int =
  (w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 0) != 0) ? st :
  (let i = w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 24) in let fp = w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 8) in
   (i >= w22_gs_native_wp_repair_core_pure_11c496_rd64le(fp, 88)) ? w22_gs_native_wp_repair_core_pure_11c496_wr64le(st, 0, 2) :
   (let g = w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 16) in
    (w22_gs_native_wp_repair_core_pure_11c496_str_eq(w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 32), w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 40), fp + 120 + i * 64, w22_gs_native_wp_repair_core_pure_11c496_rd64le(fp, 1144 + i * 8), nwrc_g_scr(g) + 2048) != 0) ?
      w22_gs_native_wp_repair_core_pure_11c496_wr64le(st, 0, 1) : w22_gs_native_wp_repair_core_pure_11c496_wr64le(st, 24, i + 1)));
/// WP-repair core helper: euop push step.
/// Returns: int result.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn euop_push_step(st:int, _k:int) -> int =
  let i = w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 0) in let na = w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 8) in
  (i >= na) ? st :
  (let g = w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 16) in let id = w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 24) in let depth = w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 32) in
   let sp_p = w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 40) in let stk = g_stk(g) + 229376 in
   let sp = w22_gs_native_wp_repair_core_pure_11c496_rd64le(sp_p, 0) in
   let _p = (sp < 256) ? (let _w0 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(stk + sp * 16, 0, nd_a(g, id, i)) in let _w1 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(stk + sp * 16, 8, depth + 1) in (st + (w22_gs_native_wp_repair_core_pure_11c496_wr64le(sp_p, 0, sp + 1) & 0)) + ((_w0 + _w1) & 0)) : 0 in
   w22_gs_native_wp_repair_core_pure_11c496_wr64le(st, 0, i + 1) + (_p & 0));
/// WP-repair core helper: euop step.
/// Returns: int result.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn euop_step(st:int, _k:int) -> int =
  (w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 24) == 0) ? st :
  (let sp_p = st + 16 in let sp = w22_gs_native_wp_repair_core_pure_11c496_rd64le(sp_p, 0) in
   (sp <= 0) ? st :
   (let g = w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 0) in let fp = w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 8) in let stk = g_stk(g) + 229376 in
    let nsp = sp - 1 in let _us = w22_gs_native_wp_repair_core_pure_11c496_wr64le(sp_p, 0, nsp) in
    let id = w22_gs_native_wp_repair_core_pure_11c496_rd64le(stk + nsp * 16, 0) in let depth = w22_gs_native_wp_repair_core_pure_11c496_rd64le(stk + nsp * 16, 8) in
    (id < 0 || depth > 48) ? (st + (_us & 0)) :
    (let op = nd_op(g, id) in
     (op == 5) ? (w22_gs_native_wp_repair_core_pure_11c496_wr64le(st, 24, 0) + (_us & 0)) :
     (op == 4) ? (
       let rf = iterate(has_param_step, 17, w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(nwrc_g_scr(g) + 2560, 0, 0), 8, fp), 16, g), 24, 0), 32, g_pool(g) + nd_so(g, id)), 40, nd_sl(g, id))) in
       (w22_gs_native_wp_repair_core_pure_11c496_rd64le(rf, 0) == 1) ? (st + (_us & 0)) : (w22_gs_native_wp_repair_core_pure_11c496_wr64le(st, 24, 0) + (_us & 0))) :
     (let na = nd_na(g, id) in
      let _pu = (na > 0) ? iterate(euop_push_step, na, w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(nwrc_g_scr(g) + 2560, 0, 0), 8, na), 16, g), 24, id), 32, depth), 40, sp_p + (_us & 0))) : 0 in
      st + ((_us + _pu) & 0)))));
/// WP-repair core helper: expr uses only params.
/// Returns: int result.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn expr_uses_only_params(g:int, id:int, fp:int) -> int =
  let stk = g_stk(g) + 229376 in
  let _e0 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(stk, 0, id) in let _e1 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(stk, 8, 0) in
  let st = nwrc_g_scr(g) + 3328 in
  let _s0 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(st, 0, g) in let _s1 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(st, 8, fp) in
  let _s2 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(st, 16, 1) in let _s3 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(st, 24, 1) in
  let rf = iterate(euop_step, 2048, st + ((_e0 + _e1 + _s0 + _s1 + _s2 + _s3) & 0)) in
  w22_gs_native_wp_repair_core_pure_11c496_rd64le(rf, 24);

// ---------- simplify_pure_expr (iterative stack in work+41856) ----------
/// Low-level little-endian buffer accessor: lit.
/// Args: g, id.
/// Returns: int result.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn w22_gs_native_wp_repair_core_pure_11c496_is_int_lit(g:int, id:int) -> int = (id >= 0 && nd_op(g, id) == 1) ? 1 : 0;
/// WP-repair core helper: is bool lit.
/// Args: g, id.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn is_bool_lit(g:int, id:int) -> int = (id >= 0 && nd_op(g, id) == 2) ? 1 : 0;

// Returns packed: if simplified, replace current frame with (0, new_id, depth+1) or return final id directly.
// Use helper `simp_node_once` returning [action(0=done,1=resimplify), node_id] written to out_p.
/// WP-repair core helper: simp node once.
/// Args: g, op, na, args_p, orig_id, out_p.
/// Returns: int result.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn simp_node_once(g:int, op:int, na:int, args_p:int, orig_id:int, out_p:int) -> int =
  let a = w22_gs_native_wp_repair_core_pure_11c496_rd64le(args_p, 0) in let b = w22_gs_native_wp_repair_core_pure_11c496_rd64le(args_p, 8) in let c = w22_gs_native_wp_repair_core_pure_11c496_rd64le(args_p, 16) in
  (op == 6 && na == 1) ? (
    (w22_gs_native_wp_repair_core_pure_11c496_is_int_lit(g, a) != 0) ? w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(out_p, 0, 0), 8, make_int(g, 0 - nd_iv(g, a))) :
    ((a >= 0 && nd_op(g, a) == 6 && nd_na(g, a) == 1) ? w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(out_p, 0, 0), 8, nd_a(g, a, 0)) :
     w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(out_p, 0, 0), 8, make_unary(g, 6, a)))) :
  (op == 8 && na == 2) ? (
    let ha = w22_gs_native_wp_repair_core_pure_11c496_is_int_lit(g, a) in let hb = w22_gs_native_wp_repair_core_pure_11c496_is_int_lit(g, b) in
    let av = (ha != 0) ? nd_iv(g, a) : 0 in let bv = (hb != 0) ? nd_iv(g, b) : 0 in
    (ha != 0 && hb != 0) ? w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(out_p, 0, 0), 8, make_int(g, av + bv)) :
    (hb != 0 && bv == 0) ? w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(out_p, 0, 0), 8, a) :
    (ha != 0 && av == 0) ? w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(out_p, 0, 0), 8, b) :
    (hb != 0 && bv < 0) ? w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(out_p, 0, 1), 8, make_bin(g, 9, a, make_int(g, 0 - bv))) :
    (a >= 0 && nd_op(g, a) == 8 && nd_na(g, a) == 2 && hb != 0 && w22_gs_native_wp_repair_core_pure_11c496_is_int_lit(g, nd_a(g, a, 1)) != 0) ?
      w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(out_p, 0, 1), 8, make_bin(g, 8, nd_a(g, a, 0), make_int(g, nd_iv(g, nd_a(g, a, 1)) + bv))) :
    (a >= 0 && nd_op(g, a) == 9 && nd_na(g, a) == 2 && hb != 0 && w22_gs_native_wp_repair_core_pure_11c496_is_int_lit(g, nd_a(g, a, 1)) != 0) ?
      w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(out_p, 0, 1), 8, make_bin(g, 8, nd_a(g, a, 0), make_int(g, bv - nd_iv(g, nd_a(g, a, 1))))) :
    w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(out_p, 0, 0), 8, make_bin(g, 8, a, b))) :
  (op == 9 && na == 2) ? (
    let ha = w22_gs_native_wp_repair_core_pure_11c496_is_int_lit(g, a) in let hb = w22_gs_native_wp_repair_core_pure_11c496_is_int_lit(g, b) in
    let av = (ha != 0) ? nd_iv(g, a) : 0 in let bv = (hb != 0) ? nd_iv(g, b) : 0 in
    (ha != 0 && hb != 0) ? w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(out_p, 0, 0), 8, make_int(g, av - bv)) :
    (hb != 0 && bv == 0) ? w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(out_p, 0, 0), 8, a) :
    (ha != 0 && av == 0) ? w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(out_p, 0, 1), 8, make_unary(g, 6, b)) :
    (hb != 0 && bv < 0) ? w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(out_p, 0, 1), 8, make_bin(g, 8, a, make_int(g, 0 - bv))) :
    (a >= 0 && nd_op(g, a) == 9 && nd_na(g, a) == 2 && hb != 0 && w22_gs_native_wp_repair_core_pure_11c496_is_int_lit(g, nd_a(g, a, 1)) != 0) ?
      w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(out_p, 0, 1), 8, make_bin(g, 9, nd_a(g, a, 0), make_int(g, nd_iv(g, nd_a(g, a, 1)) + bv))) :
    (a >= 0 && nd_op(g, a) == 8 && nd_na(g, a) == 2 && hb != 0 && w22_gs_native_wp_repair_core_pure_11c496_is_int_lit(g, nd_a(g, a, 1)) != 0) ?
      w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(out_p, 0, 1), 8, make_bin(g, 8, nd_a(g, a, 0), make_int(g, nd_iv(g, nd_a(g, a, 1)) - bv))) :
    w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(out_p, 0, 0), 8, make_bin(g, 9, a, b))) :
  (op == 10 && na == 2) ? (
    let ha = w22_gs_native_wp_repair_core_pure_11c496_is_int_lit(g, a) in let hb = w22_gs_native_wp_repair_core_pure_11c496_is_int_lit(g, b) in
    let av = (ha != 0) ? nd_iv(g, a) : 0 in let bv = (hb != 0) ? nd_iv(g, b) : 0 in
    (ha != 0 && hb != 0) ? w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(out_p, 0, 0), 8, make_int(g, av * bv)) :
    ((ha != 0 && av == 0) || (hb != 0 && bv == 0)) ? w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(out_p, 0, 0), 8, make_int(g, 0)) :
    (ha != 0 && av == 1) ? w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(out_p, 0, 0), 8, b) :
    (hb != 0 && bv == 1) ? w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(out_p, 0, 0), 8, a) :
    w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(out_p, 0, 0), 8, make_bin(g, 10, a, b))) :
  (op == 7 && na == 1) ? (
    (is_bool_lit(g, a) != 0) ? w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(out_p, 0, 0), 8, make_bool(g, (nd_bv(g, a) == 0) ? 1 : 0)) :
    (a >= 0 && nd_op(g, a) == 7 && nd_na(g, a) == 1) ? w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(out_p, 0, 0), 8, nd_a(g, a, 0)) :
    (a >= 0 && is_cmp_op(nd_op(g, a)) != 0 && nd_na(g, a) == 2) ?
      w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(out_p, 0, 1), 8, make_bin(g, flip_cmp_op(nd_op(g, a)), nd_a(g, a, 0), nd_a(g, a, 1))) :
    w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(out_p, 0, 0), 8, make_unary(g, 7, a))) :
  (op == 17 && na == 2) ? (
    let ha = is_bool_lit(g, a) in let hb = is_bool_lit(g, b) in
    let av = (ha != 0) ? nd_bv(g, a) : 0 in let bv = (hb != 0) ? nd_bv(g, b) : 0 in
    (ha != 0 && av == 1) ? w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(out_p, 0, 0), 8, b) :
    (hb != 0 && bv == 1) ? w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(out_p, 0, 0), 8, a) :
    ((ha != 0 && av == 0) || (hb != 0 && bv == 0)) ? w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(out_p, 0, 0), 8, make_bool(g, 0)) :
    w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(out_p, 0, 0), 8, make_bin(g, 17, a, b))) :
  (op == 18 && na == 2) ? (
    let ha = is_bool_lit(g, a) in let hb = is_bool_lit(g, b) in
    let av = (ha != 0) ? nd_bv(g, a) : 0 in let bv = (hb != 0) ? nd_bv(g, b) : 0 in
    (ha != 0 && av == 0) ? w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(out_p, 0, 0), 8, b) :
    (hb != 0 && bv == 0) ? w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(out_p, 0, 0), 8, a) :
    ((ha != 0 && av == 1) || (hb != 0 && bv == 1)) ? w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(out_p, 0, 0), 8, make_bool(g, 1)) :
    w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(out_p, 0, 0), 8, make_bin(g, 18, a, b))) :
  (op == 19 && na == 3) ? (
    (is_bool_lit(g, a) != 0) ? w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(out_p, 0, 0), 8, (nd_bv(g, a) != 0) ? b : c) :
    (expr_eq_rendered(g, b, c) != 0) ? w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(out_p, 0, 0), 8, b) :
    w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(out_p, 0, 0), 8, make_if(g, a, b, c))) :
  (is_cmp_op(op) != 0 && na == 2) ? (
    let hl = w22_gs_native_wp_repair_core_pure_11c496_is_int_lit(g, a) in let hr = w22_gs_native_wp_repair_core_pure_11c496_is_int_lit(g, b) in
    let lv = (hl != 0) ? nd_iv(g, a) : 0 in let rv = (hr != 0) ? nd_iv(g, b) : 0 in
    (hl != 0 && hr != 0) ? (
      let res = (op == 11) ? ((lv == rv) ? 1 : 0) : (op == 12) ? ((lv != rv) ? 1 : 0) :
                (op == 13) ? ((lv < rv) ? 1 : 0) : (op == 14) ? ((lv <= rv) ? 1 : 0) :
                (op == 15) ? ((lv > rv) ? 1 : 0) : ((lv >= rv) ? 1 : 0) in
      w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(out_p, 0, 0), 8, make_bool(g, res))) :
    (expr_eq_rendered(g, a, b) != 0) ? (
      let res = (op == 11 || op == 16 || op == 14) ? 1 : 0 in
      w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(out_p, 0, 0), 8, make_bool(g, res))) :
    (a >= 0 && nd_op(g, a) == 9 && nd_na(g, a) == 2 && hr != 0 && rv == 0) ? (
      let la0 = nd_a(g, a, 0) in let la1 = nd_a(g, a, 1) in
      (la0 >= 0 && nd_op(g, la0) == 9 && nd_na(g, la0) == 2) ? (
        let nrhs = make_bin(g, 8, nd_a(g, la0, 1), la1) in
        w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(out_p, 0, 1), 8, make_bin(g, op, nd_a(g, la0, 0), nrhs))
      ) : w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(out_p, 0, 1), 8, make_bin(g, op, la0, la1))) :
    (a >= 0 && nd_op(g, a) == 9 && nd_na(g, a) == 2 && hr != 0 && w22_gs_native_wp_repair_core_pure_11c496_is_int_lit(g, nd_a(g, a, 1)) != 0) ?
      w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(out_p, 0, 1), 8, make_bin(g, op, nd_a(g, a, 0), make_int(g, rv + nd_iv(g, nd_a(g, a, 1))))) :
    (a >= 0 && nd_op(g, a) == 8 && nd_na(g, a) == 2 && hr != 0 && w22_gs_native_wp_repair_core_pure_11c496_is_int_lit(g, nd_a(g, a, 1)) != 0) ?
      w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(out_p, 0, 1), 8, make_bin(g, op, nd_a(g, a, 0), make_int(g, rv - nd_iv(g, nd_a(g, a, 1))))) :
    (a >= 0 && nd_op(g, a) == 8 && nd_na(g, a) == 2 && hr != 0 && w22_gs_native_wp_repair_core_pure_11c496_is_int_lit(g, nd_a(g, a, 0)) != 0) ?
      w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(out_p, 0, 1), 8, make_bin(g, op, nd_a(g, a, 1), make_int(g, rv - nd_iv(g, nd_a(g, a, 0))))) :
    w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(out_p, 0, 0), 8, make_bin(g, op, a, b))) :
  (na == 0) ? w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(out_p, 0, 0), 8, orig_id) :
  (let nid = node_alloc(g, op) in
   (nid < 0) ? w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(out_p, 0, 0), 8, orig_id) :
   (let np_o = nd_p(g, orig_id) in let np_n = nd_p(g, nid) in
    let _c0 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(np_n, 8, na) in let _c1 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(np_n, 16, w22_gs_native_wp_repair_core_pure_11c496_rd64le(np_o, 16)) in
    let _c2 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(np_n, 24, w22_gs_native_wp_repair_core_pure_11c496_rd64le(np_o, 24)) in let _c3 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(np_n, 32, w22_gs_native_wp_repair_core_pure_11c496_rd64le(np_o, 32)) in
    let _c4 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(np_n, 40, w22_gs_native_wp_repair_core_pure_11c496_rd64le(np_o, 40)) in
    let _ca = (bslice_copy_n(np_n + 48, 0, args_p, 0, na * 8) + (nwrc_g_scr(g) + 2048 & 0)) in
    w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(out_p, 0, 0), 8, nid) + ((_c0 + _c1 + _c2 + _c3 + _c4 + _ca) & 0)));

/// WP-repair core helper: simp step.
/// Returns: int result.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn simp_step(st:int, _k:int) -> int =
  let sp_p = st + 8 in let sp = w22_gs_native_wp_repair_core_pure_11c496_rd64le(sp_p, 0) in
  (sp <= 0) ? st :
  (let g = w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 0) in let base = g_work(g) + 41856 in
   let ep = base + (sp - 1) * 192 in
   let kind = w22_gs_native_wp_repair_core_pure_11c496_rd64le(ep, 0) in let id = w22_gs_native_wp_repair_core_pure_11c496_rd64le(ep, 8) in let depth = w22_gs_native_wp_repair_core_pure_11c496_rd64le(ep, 16) in
   (kind == 0) ? (
     (id < 0 || depth > 48) ? (let _w = w22_gs_native_wp_repair_core_pure_11c496_wr64le(st, 16, id) in (st + (w22_gs_native_wp_repair_core_pure_11c496_wr64le(sp_p, 0, sp - 1) & 0)) + (_w & 0)) :
     (let na = nd_na(g, id) in
      (na == 0) ? (let _w = w22_gs_native_wp_repair_core_pure_11c496_wr64le(st, 16, id) in (st + (w22_gs_native_wp_repair_core_pure_11c496_wr64le(sp_p, 0, sp - 1) & 0)) + (_w & 0)) :
      (let _w0 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(ep, 0, 1) in let _w1 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(ep, 24, 0) in let _w2 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(ep, 32, na) in
       let ne = base + sp * 192 in
       let _n0 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(ne, 0, 0) in let _n1 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(ne, 8, nd_a(g, id, 0)) in let _n2 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(ne, 16, depth + 1) in
       (st + (w22_gs_native_wp_repair_core_pure_11c496_wr64le(sp_p, 0, sp + 1) & 0)) + ((_w0 + _w1 + _w2 + _n0 + _n1 + _n2) & 0)))) :
   (let idx = w22_gs_native_wp_repair_core_pure_11c496_rd64le(ep, 24) in let na = w22_gs_native_wp_repair_core_pure_11c496_rd64le(ep, 32) in let rv = w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 16) in
    let _sa = w22_gs_native_wp_repair_core_pure_11c496_wr64le(ep, 48 + idx * 8, rv) in
    let nidx = idx + 1 in
    (nidx < na) ? (
      let _wi = w22_gs_native_wp_repair_core_pure_11c496_wr64le(ep + (_sa & 0), 24, nidx) in
      let ne = base + sp * 192 in
      let _n0 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(ne, 0, 0) in let _n1 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(ne, 8, nd_a(g, id, nidx)) in let _n2 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(ne, 16, depth + 1) in
      (st + (w22_gs_native_wp_repair_core_pure_11c496_wr64le(sp_p, 0, sp + 1) & 0)) + ((_sa + _wi + _n0 + _n1 + _n2) & 0)) :
    (let out_p = nwrc_g_scr(g) + 3520 in
     let _sn = simp_node_once(g, nd_op(g, id), na, ep + 48 + (_sa & 0), id, out_p) in
     let act = w22_gs_native_wp_repair_core_pure_11c496_rd64le(out_p + (_sn & 0), 0) in let nid = w22_gs_native_wp_repair_core_pure_11c496_rd64le(out_p, 8) in
     (act == 1 && depth < 48) ? (
       let _w0 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(ep, 0, 0) in let _w1 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(ep, 8, nid) in let _w2 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(ep, 16, depth + 1) in
       st + ((_sn + _w0 + _w1 + _w2) & 0)
     ) : (let _w = w22_gs_native_wp_repair_core_pure_11c496_wr64le(st, 16, nid) in (st + (w22_gs_native_wp_repair_core_pure_11c496_wr64le(sp_p, 0, sp - 1) & 0)) + ((_sn + _w) & 0)))));

/// WP-repair core helper: simplify pure expr.
/// Args: g, id.
/// Returns: int result.
fn simplify_pure_expr(g:int, id:int) -> int =
  let base = g_work(g) + 41856 in
  let _e0 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(base, 0, 0) in let _e1 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(base, 8, id) in let _e2 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(base, 16, 0) in
  let st = nwrc_g_scr(g) + 3456 in
  let _s0 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(st, 0, g) in let _s1 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(st, 8, 1) in let _s2 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(st, 16, id) in
  let rf = iterate(simp_step, 4096, st + ((_e0 + _e1 + _e2 + _s0 + _s1 + _s2) & 0)) in
  w22_gs_native_wp_repair_core_pure_11c496_rd64le(rf, 16);

// ---------- Stage 3: collect_split_conjuncts, split_conditional_wp, collect_call_sites, topo_visit ----------
/// WP-repair core helper: csc step.
/// Returns: int result.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn csc_step(st:int, _k:int) -> int =
  let sp_p = st + 32 in let sp = w22_gs_native_wp_repair_core_pure_11c496_rd64le(sp_p, 0) in
  let cnt_p = w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 16) in let cap = w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 24) in
  (sp <= 0 || w22_gs_native_wp_repair_core_pure_11c496_rd64le(cnt_p, 0) >= cap) ? st :
  (let g = w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 0) in let out = w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 8) in let stk = g_stk(g) + 245760 in
   let nsp = sp - 1 in let _us = w22_gs_native_wp_repair_core_pure_11c496_wr64le(sp_p, 0, nsp) in
   let id = w22_gs_native_wp_repair_core_pure_11c496_rd64le(stk + nsp * 16, 0) in let depth = w22_gs_native_wp_repair_core_pure_11c496_rd64le(stk + nsp * 16, 8) in
   (id < 0 || depth > 48) ? (st + (_us & 0)) :
   ((nd_op(g, id) == 17 && nd_na(g, id) == 2) ? (
     let _w0 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(stk + nsp * 16, 0, nd_a(g, id, 1)) in
     let _w1 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(stk + nsp * 16, 8, depth + 1) in
     let _w2 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(stk + (nsp + 1) * 16, 0, nd_a(g, id, 0)) in
     let _w3 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(stk + (nsp + 1) * 16, 8, depth + 1) in
     (st + (w22_gs_native_wp_repair_core_pure_11c496_wr64le(sp_p, 0, nsp + 2) & 0)) + ((_us + _w0 + _w1 + _w2 + _w3) & 0)) :
    (let c = w22_gs_native_wp_repair_core_pure_11c496_rd64le(cnt_p, 0) in
     let _wo = w22_gs_native_wp_repair_core_pure_11c496_wr64le(out, c * 8, id) in
     let _wc = w22_gs_native_wp_repair_core_pure_11c496_wr64le(cnt_p, 0, c + 1) in
     st + ((_us + _wo + _wc) & 0))));
/// WP-repair core helper: collect split conjuncts.
/// Args: g, id, out, cnt_p, cap.
/// Returns: int result.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn collect_split_conjuncts(g:int, id:int, out:int, cnt_p:int, cap:int) -> int =
  let stk = g_stk(g) + 245760 in
  let _e0 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(stk, 0, id) in let _e1 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(stk, 8, 0) in
  let st = nwrc_g_scr(g) + 3328 in
  let _s0 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(st, 0, g) in let _s1 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(st, 8, out) in
  let _s2 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(st, 16, cnt_p) in let _s3 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(st, 24, cap) in let _s4 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(st, 32, 1) in
  let _rf = iterate(csc_step, 512, st + ((_e0 + _e1 + _s0 + _s1 + _s2 + _s3 + _s4) & 0)) in
  0 + (_rf & 0);

// Iterative split_conditional_wp with guard-prefix stack:
// Instead of returning sub-arrays and prepending neg_c/c on unwind, carry the path prefix `pfx[0..plen-1]` down!
// At each leaf `s`, fold `pfx` in reverse: cand = OR(pfx[k], cand) simplified!
// Exact mathematical equivalence to the recursive C version!
/// WP-repair core helper: scw fold step.
/// Returns: int result.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn scw_fold_step(st:int, _k:int) -> int =
  let k = w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 0) in
  (k < 0) ? st :
  (let g = w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 8) in let pfx = w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 16) in let cand = w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 24) in
   let nc = simplify_pure_expr(g, make_bin(g, 18, w22_gs_native_wp_repair_core_pure_11c496_rd64le(pfx, k * 8), cand)) in
   w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(st, 0, k - 1), 24, nc));
/// WP-repair core helper: scw push.
/// Args: stk, sp_p, expr, dp, pfx_src, extra.
/// Returns: int result.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn scw_push(stk:int, sp_p:int, expr:int, dp:int, pfx_src:int, extra:int) -> int =
  let depth = dp >> 16 in let plen = dp & 65535 in
  let sp = w22_gs_native_wp_repair_core_pure_11c496_rd64le(sp_p, 0) in
  (sp >= 256) ? 0 :
  (let ep = stk + sp * 96 in
   let _w0 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(ep, 0, expr) in
   let _w1 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(ep, 8, depth) in
   let _cp = (plen > 0) ? (bslice_copy_n(ep + 24, 0, pfx_src, 0, plen * 8) + (sp_p & 0)) : 0 in
   let _ex = (extra >= 0 && plen < 8) ? (let _x = w22_gs_native_wp_repair_core_pure_11c496_wr64le(ep + 24 + (_cp & 0), plen * 8, extra) in w22_gs_native_wp_repair_core_pure_11c496_wr64le(ep, 16, plen + 1) + (_x & 0)) : w22_gs_native_wp_repair_core_pure_11c496_wr64le(ep, 16, plen) in
   w22_gs_native_wp_repair_core_pure_11c496_wr64le(sp_p, 0, sp + 1) + ((_w0 + _w1 + _cp + _ex) & 0));
/// WP-repair core helper: scw step.
/// Returns: int result.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn scw_step(st:int, _k:int) -> int =
  let sp_p = st + 32 in let sp = w22_gs_native_wp_repair_core_pure_11c496_rd64le(sp_p, 0) in
  let cnt_p = w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 16) in let cap = w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 24) in
  (sp <= 0 || w22_gs_native_wp_repair_core_pure_11c496_rd64le(cnt_p, 0) >= cap) ? st :
  (let g = w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 0) in let out = w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 8) in let stk = g_stk(g) + 196608 in
   let nsp = sp - 1 in let _us = w22_gs_native_wp_repair_core_pure_11c496_wr64le(sp_p, 0, nsp) in
   let ep = stk + nsp * 96 in
   let expr = w22_gs_native_wp_repair_core_pure_11c496_rd64le(ep, 0) in let depth = w22_gs_native_wp_repair_core_pure_11c496_rd64le(ep, 8) in let plen = w22_gs_native_wp_repair_core_pure_11c496_rd64le(ep, 16) in
   // Copy prefix out of ep so pushes don't clobber it
   let ptmp = nwrc_g_scr(g) + 3600 in
   let _pt = (plen > 0) ? (bslice_copy_n(ptmp, 0, ep + 24, 0, plen * 8) + (nwrc_g_scr(g) + 2048 & 0)) : 0 in
   let s = simplify_pure_expr(g + ((_us + _pt) & 0), expr) in
   (s < 0 || depth <= 0) ? (
     let c = w22_gs_native_wp_repair_core_pure_11c496_rd64le(cnt_p, 0) in
     let fc = (plen > 0) ? w22_gs_native_wp_repair_core_pure_11c496_rd64le(iterate(scw_fold_step, plen, w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(nwrc_g_scr(g) + 2560, 0, plen - 1), 8, g), 16, ptmp), 24, s)), 24) : s in
     let _wo = w22_gs_native_wp_repair_core_pure_11c496_wr64le(out, c * 8, fc) in let _wc = w22_gs_native_wp_repair_core_pure_11c496_wr64le(cnt_p, 0, c + 1) in
     st + ((_wo + _wc) & 0)) :
   (let op = nd_op(g, s) in let na = nd_na(g, s) in
    (op == 17 && na == 2) ? (
      let _p1 = scw_push(stk, sp_p, nd_a(g, s, 1), ((depth) << 16) + (plen), ptmp, 0 - 1) in
      let _p2 = scw_push(stk + (_p1 & 0), sp_p, nd_a(g, s, 0), ((depth) << 16) + (plen), ptmp, 0 - 1) in
      st + ((_p1 + _p2) & 0)) :
    (op == 19 && na == 3) ? (
      let cnd = nd_a(g, s, 0) in
      let neg_c = simplify_pure_expr(g, make_unary(g, 7, cnd)) in
      let _p1 = scw_push(stk, sp_p, nd_a(g, s, 2), ((depth - 1) << 16) + (plen), ptmp, cnd) in
      let _p2 = scw_push(stk + (_p1 & 0), sp_p, nd_a(g, s, 1), ((depth - 1) << 16) + (plen), ptmp, neg_c) in
      st + ((_p1 + _p2) & 0)) :
    (is_cmp_op(op) != 0 && na == 2 && nd_a(g, s, 0) >= 0 && nd_op(g, nd_a(g, s, 0)) == 19 && nd_na(g, nd_a(g, s, 0)) == 3) ? (
      let lhs = nd_a(g, s, 0) in let rhs = nd_a(g, s, 1) in
      let cnd = nd_a(g, lhs, 0) in
      let neg_c = simplify_pure_expr(g, make_unary(g, 7, cnd)) in
      let _p1 = scw_push(stk, sp_p, make_bin(g, op, nd_a(g, lhs, 2), rhs), ((depth - 1) << 16) + (plen), ptmp, cnd) in
      let _p2 = scw_push(stk + (_p1 & 0), sp_p, make_bin(g, op, nd_a(g, lhs, 1), rhs), ((depth - 1) << 16) + (plen), ptmp, neg_c) in
      st + ((_p1 + _p2) & 0)) :
    (is_cmp_op(op) != 0 && na == 2 && nd_a(g, s, 1) >= 0 && nd_op(g, nd_a(g, s, 1)) == 19 && nd_na(g, nd_a(g, s, 1)) == 3) ? (
      let lhs = nd_a(g, s, 0) in let rhs = nd_a(g, s, 1) in
      let cnd = nd_a(g, rhs, 0) in
      let neg_c = simplify_pure_expr(g, make_unary(g, 7, cnd)) in
      let _p1 = scw_push(stk, sp_p, make_bin(g, op, lhs, nd_a(g, rhs, 2)), ((depth - 1) << 16) + (plen), ptmp, cnd) in
      let _p2 = scw_push(stk + (_p1 & 0), sp_p, make_bin(g, op, lhs, nd_a(g, rhs, 1)), ((depth - 1) << 16) + (plen), ptmp, neg_c) in
      st + ((_p1 + _p2) & 0)) :
    (let c = w22_gs_native_wp_repair_core_pure_11c496_rd64le(cnt_p, 0) in
     let fc = (plen > 0) ? w22_gs_native_wp_repair_core_pure_11c496_rd64le(iterate(scw_fold_step, plen, w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(nwrc_g_scr(g) + 2560, 0, plen - 1), 8, g), 16, ptmp), 24, s)), 24) : s in
     let _wo = w22_gs_native_wp_repair_core_pure_11c496_wr64le(out, c * 8, fc) in let _wc = w22_gs_native_wp_repair_core_pure_11c496_wr64le(cnt_p, 0, c + 1) in
     st + ((_wo + _wc) & 0))));

/// WP-repair core helper: split conditional wp.
/// Args: g, expr, depth, out, cnt_p, cap.
/// Returns: int result.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn split_conditional_wp(g:int, expr:int, depth:int, out:int, cnt_p:int, cap:int) -> int =
  let stk = g_stk(g) + 196608 in
  let _w0 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(stk, 0, expr) in let _w1 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(stk, 8, depth) in let _w2 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(stk, 16, 0) in
  let st = nwrc_g_scr(g) + 3328 in
  let _s0 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(st, 0, g) in let _s1 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(st, 8, out) in
  let _s2 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(st, 16, cnt_p) in let _s3 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(st, 24, cap) in let _s4 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(st, 32, 1) in
  let _rf = iterate(scw_step, 512, st + ((_w0 + _w1 + _w2 + _s0 + _s1 + _s2 + _s3 + _s4) & 0)) in
  0 + (_rf & 0);

// ---------- collect_call_sites (iterative DFS stack in g_stk+131072, entry 88 B: [id, depth, pcnt, pc[8]]) ----------
/// WP-repair core helper: ccs push.
/// Args: stk, sp_p, id, dp, pc_src, extra.
/// Returns: int result.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn ccs_push(stk:int, sp_p:int, id:int, dp:int, pc_src:int, extra:int) -> int =
  let depth = dp >> 16 in let pcnt = dp & 65535 in
  let sp = w22_gs_native_wp_repair_core_pure_11c496_rd64le(sp_p, 0) in
  (sp >= 256) ? 0 :
  (let ep = stk + sp * 88 in
   let _w0 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(ep, 0, id) in let _w1 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(ep, 8, depth) in
   let _cp = (pcnt > 0) ? (bslice_copy_n(ep + 24, 0, pc_src, 0, pcnt * 8) + (sp_p & 0)) : 0 in
   let _ex = (extra >= 0 && pcnt < 8) ? (let _x = w22_gs_native_wp_repair_core_pure_11c496_wr64le(ep + 24 + (_cp & 0), pcnt * 8, extra) in w22_gs_native_wp_repair_core_pure_11c496_wr64le(ep, 16, pcnt + 1) + (_x & 0)) : w22_gs_native_wp_repair_core_pure_11c496_wr64le(ep, 16, pcnt) in
   w22_gs_native_wp_repair_core_pure_11c496_wr64le(sp_p, 0, sp + 1) + ((_w0 + _w1 + _cp + _ex) & 0));
/// WP-repair core helper: ccs push children step.
/// Returns: int result.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn ccs_push_children_step(st:int, _k:int) -> int =
  let i = w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 0) in
  (i < 0) ? st :
  (let g = w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 8) in let id = w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 16) in let depth = w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 24) in
   let stk = w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 32) in let sp_p = w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 40) in
   let _p = ccs_push(stk, sp_p, nd_a(g, id, i), ((depth + 1) << 16) + (w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 56)), w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 48), 0 - 1) in
   w22_gs_native_wp_repair_core_pure_11c496_wr64le(st, 0, i - 1) + (_p & 0));

/// WP-repair core helper: ccs step.
/// Returns: int result.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn ccs_step(st:int, _k:int) -> int =
  let sp_p = st + 8 in let sp = w22_gs_native_wp_repair_core_pure_11c496_rd64le(sp_p, 0) in
  (sp <= 0) ? st :
  (let g = w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 0) in let stk = g_stk(g) + 131072 in
   let nsp = sp - 1 in let _us = w22_gs_native_wp_repair_core_pure_11c496_wr64le(sp_p, 0, nsp) in
   let ep = stk + nsp * 88 in
   let id = w22_gs_native_wp_repair_core_pure_11c496_rd64le(ep, 0) in let depth = w22_gs_native_wp_repair_core_pure_11c496_rd64le(ep, 8) in let pcnt = w22_gs_native_wp_repair_core_pure_11c496_rd64le(ep, 16) in
   (id < 0 || depth > 48) ? (st + (_us & 0)) :
   (let ptmp = nwrc_g_scr(g) + 3700 in
    let _pt = (pcnt > 0) ? (bslice_copy_n(ptmp, 0, ep + 24, 0, pcnt * 8) + (nwrc_g_scr(g) + 2048 & 0)) : 0 in
    let op = nd_op(g, id) in let na = nd_na(g, id) in
    (op == 20) ? (
      let cc = g_call_cnt(g + ((_us + _pt) & 0)) in
      let _rec = (cc < 64) ? (
        let cp = cs_p(g, cc) in
        let _c0 = copy_str_clamp(cp, 64, g_pool(g) + nd_so(g, id), nd_sl(g, id), cp + 64, nwrc_g_scr(g) + 2048) in
        let _c1 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(cp, 72, na) in
        let _c2 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(cp, 80, (pcnt < 8) ? pcnt : 8) in
        let _ca = (na > 0) ? (bslice_copy_n(cp + 88, 0, nd_p(g, id) + 48, 0, na * 8) + (nwrc_g_scr(g) + 2048 & 0)) : 0 in
        let _cp = (pcnt > 0) ? (bslice_copy_n(cp + 216, 0, ptmp, 0, ((pcnt < 8) ? pcnt : 8) * 8) + (nwrc_g_scr(g) + 2048 & 0)) : 0 in
        w22_gs_native_wp_repair_core_pure_11c496_wr64le(g, 112, cc + 1) + ((_c0 + _c1 + _c2 + _ca + _cp) & 0)) : 0 in
      let _pu = (na > 0) ? iterate(ccs_push_children_step, na, w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(nwrc_g_scr(g) + 2560, 0, na - 1), 8, g + (_rec & 0)), 16, id), 24, depth), 32, stk), 40, sp_p), 48, ptmp), 56, pcnt)) : 0 in
      st + ((_rec + _pu) & 0)) :
    (op == 19 && na == 3) ? (
      let _p1 = ccs_push(stk + ((_us + _pt) & 0), sp_p, nd_a(g, id, 2), ((depth + 1) << 16) + (pcnt), ptmp, make_unary(g, 7, nd_a(g, id, 0))) in
      let _p2 = ccs_push(stk + (_p1 & 0), sp_p, nd_a(g, id, 1), ((depth + 1) << 16) + (pcnt), ptmp, nd_a(g, id, 0)) in
      let _p3 = ccs_push(stk + (_p2 & 0), sp_p, nd_a(g, id, 0), ((depth + 1) << 16) + (pcnt), ptmp, 0 - 1) in
      st + ((_p1 + _p2 + _p3) & 0)) :
    (op == 17 && na == 2) ? (
      let _p1 = ccs_push(stk + ((_us + _pt) & 0), sp_p, nd_a(g, id, 1), ((depth + 1) << 16) + (pcnt), ptmp, nd_a(g, id, 0)) in
      let _p2 = ccs_push(stk + (_p1 & 0), sp_p, nd_a(g, id, 0), ((depth + 1) << 16) + (pcnt), ptmp, 0 - 1) in
      st + ((_p1 + _p2) & 0)) :
    (op == 18 && na == 2) ? (
      let _p1 = ccs_push(stk + ((_us + _pt) & 0), sp_p, nd_a(g, id, 1), ((depth + 1) << 16) + (pcnt), ptmp, make_unary(g, 7, nd_a(g, id, 0))) in
      let _p2 = ccs_push(stk + (_p1 & 0), sp_p, nd_a(g, id, 0), ((depth + 1) << 16) + (pcnt), ptmp, 0 - 1) in
      st + ((_p1 + _p2) & 0)) :
    (let _pu = (na > 0) ? iterate(ccs_push_children_step, na, w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(nwrc_g_scr(g) + 2560, 0, na - 1), 8, g + ((_us + _pt) & 0)), 16, id), 24, depth), 32, stk), 40, sp_p), 48, ptmp), 56, pcnt)) : 0 in
     st + (_pu & 0))));
/// WP-repair core helper: collect call sites.
/// Args: g, id.
/// Returns: int result.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn collect_call_sites(g:int, id:int) -> int =
  let stk = g_stk(g) + 131072 in
  let _w0 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(stk, 0, id) in let _w1 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(stk, 8, 0) in let _w2 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(stk, 16, 0) in
  let st = nwrc_g_scr(g) + 3328 in
  let _s0 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(st, 0, g) in let _s1 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(st, 8, 1) in
  let _rf = iterate(ccs_step, 1024, st + ((_w0 + _w1 + _w2 + _s0 + _s1) & 0)) in
  0 + (_rf & 0);

// ---------- Topological Sort (iterative) ----------
/// WP-repair core helper: fn is tgt step.
/// Returns: int result.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn fn_is_tgt_step(st:int, _k:int) -> int =
  (w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 0) != 0) ? st :
  (let i = w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 24) in let g = w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 8) in
   (i >= g_filter_cnt(g)) ? w22_gs_native_wp_repair_core_pure_11c496_wr64le(st, 0, 2) :
   (let fp = g_filters(g) + i * 64 in
    (w22_gs_native_wp_repair_core_pure_11c496_str_eq(w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 16), w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 32), fp, bslice_cstr_len(fp, 512), nwrc_g_scr(g) + 2048) != 0) ?
      w22_gs_native_wp_repair_core_pure_11c496_wr64le(st, 0, 1) : w22_gs_native_wp_repair_core_pure_11c496_wr64le(st, 24, i + 1)));
/// WP-repair core helper: fn is targeted.
/// Returns: int result.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn fn_is_targeted(g:int, name:int, nlen:int) -> int =
  (g_filter_cnt(g) == 0) ? 1 :
  ((w22_gs_native_wp_repair_core_pure_11c496_rd64le(iterate(fn_is_tgt_step, 65, w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(nwrc_g_scr(g) + 2560, 0, 0), 8, g), 16, name), 24, 0), 32, nlen)), 0) == 1) ? 1 : 0);

/// Topological sort helper: zero step.
/// Returns: int result.
fn topo_zero_step(st:int, _k:int) -> int =
  let i = w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 8) in let g = w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 0) in
  (i >= g_fn_cnt(g)) ? st : (let _w = w22_gs_native_wp_repair_core_pure_11c496_wr64le(g_topo_vis(g), i * 8, 0) in w22_gs_native_wp_repair_core_pure_11c496_wr64le(st, 8, i + 1) + (_w & 0));

// Simple iterative post-order DFS using g_stk (frame 16 B at g_stk+253952: [idx, state(0=enter,1=exit)])
/// Topological sort helper: push callees step.
/// Returns: int result.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn topo_push_callees_step(st:int, _k:int) -> int =
  let i = w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 0) in let n = w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 8) in
  (i >= n) ? st :
  (let g = w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 16) in let idx = w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 24) in let sp_p = w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 32) in
   let cp = g_work(g) + 7040 + i * 288 in
   let ci = find_fn_idx(g, cp, w22_gs_native_wp_repair_core_pure_11c496_rd64le(cp, 64)) in
   let _pu = (ci >= 0 && ci != idx && w22_gs_native_wp_repair_core_pure_11c496_rd64le(g_topo_vis(g), ci * 8) == 0 && fn_is_targeted(g, fn_p(g, ci), w22_gs_native_wp_repair_core_pure_11c496_rd64le(fn_p(g, ci), 64)) != 0) ? (
     let sp = w22_gs_native_wp_repair_core_pure_11c496_rd64le(sp_p, 0) in let stk = g_stk(g) + 253952 in
     (sp < 256) ? (let _w0 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(stk + sp * 16, 0, ci) in let _w1 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(stk + sp * 16, 8, 0) in (st + (w22_gs_native_wp_repair_core_pure_11c496_wr64le(sp_p, 0, sp + 1) & 0)) + ((_w0 + _w1) & 0)) : 0) : 0 in
   w22_gs_native_wp_repair_core_pure_11c496_wr64le(st, 0, i + 1) + (_pu & 0));

/// Topological sort helper: dfs step.
/// Returns: int result.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn topo_dfs_step(st:int, _k:int) -> int =
  let sp_p = st + 8 in let sp = w22_gs_native_wp_repair_core_pure_11c496_rd64le(sp_p, 0) in
  (sp <= 0) ? st :
  (let g = w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 0) in let stk = g_stk(g) + 253952 in
   let ep = stk + (sp - 1) * 16 in
   let idx = w22_gs_native_wp_repair_core_pure_11c496_rd64le(ep, 0) in let phase = w22_gs_native_wp_repair_core_pure_11c496_rd64le(ep, 8) in
   (phase == 1) ? (
     let v = w22_gs_native_wp_repair_core_pure_11c496_rd64le(g_topo_vis(g), idx * 8) in
     let _emit = (v != 2) ? (
       let _wv = w22_gs_native_wp_repair_core_pure_11c496_wr64le(g_topo_vis(g), idx * 8, 2) in
       let tc = g_topo_cnt(g) in
       let _wo = w22_gs_native_wp_repair_core_pure_11c496_wr64le(g_topo_ord(g), tc * 8, idx) in
       w22_gs_native_wp_repair_core_pure_11c496_wr64le(g, 176, tc + 1) + ((_wv + _wo) & 0)) : 0 in
     (st + (w22_gs_native_wp_repair_core_pure_11c496_wr64le(sp_p, 0, sp - 1) & 0)) + (_emit & 0)) :
   ((w22_gs_native_wp_repair_core_pure_11c496_rd64le(g_topo_vis(g), idx * 8) != 0) ? (st + (w22_gs_native_wp_repair_core_pure_11c496_wr64le(sp_p, 0, sp - 1) & 0)) :
    (let _wv = w22_gs_native_wp_repair_core_pure_11c496_wr64le(g_topo_vis(g), idx * 8, 1) in
     let _wp = w22_gs_native_wp_repair_core_pure_11c496_wr64le(ep, 8, 1) in
     let _cc = w22_gs_native_wp_repair_core_pure_11c496_wr64le(g, 112, 0) in
     let body = w22_gs_native_wp_repair_core_pure_11c496_rd64le(fn_p(g, idx), 112) in
     let _cl = (body >= 0) ? collect_call_sites(g + ((_wv + _wp + _cc) & 0), body) : 0 in
     let ncalls = g_call_cnt(g + (_cl & 0)) in
     let _cp = (ncalls > 0) ? (bslice_copy_n(g_work(g) + 7040, 0, g_calls(g), 0, ncalls * 288) + (nwrc_g_scr(g) + 2048 & 0)) : 0 in
     let _pu = (ncalls > 0) ? iterate(topo_push_callees_step, ncalls, w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(nwrc_g_scr(g) + 3328, 0, 0), 8, ncalls), 16, g + (_cp & 0)), 24, idx), 32, sp_p)) : 0 in
     st + ((_wv + _wp + _cl + _cp + _pu) & 0))));

/// Topological sort helper: outer step.
/// Returns: int result.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn topo_outer_step(st:int, _k:int) -> int =
  let i = w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 8) in let g = w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 0) in
  (i >= g_fn_cnt(g)) ? st :
  (let _d = (w22_gs_native_wp_repair_core_pure_11c496_rd64le(g_topo_vis(g), i * 8) == 0 && fn_is_targeted(g, fn_p(g, i), w22_gs_native_wp_repair_core_pure_11c496_rd64le(fn_p(g, i), 64)) != 0) ? (
     let stk = g_stk(g) + 253952 in
     let _e0 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(stk, 0, i) in let _e1 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(stk, 8, 0) in
     iterate(topo_dfs_step, 256, w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(nwrc_g_scr(g) + 3840, 0, g + ((_e0 + _e1) & 0)), 8, 1))) : 0 in
   w22_gs_native_wp_repair_core_pure_11c496_wr64le(st, 8, i + 1) + (_d & 0));

/// WP-repair core helper: build topo order.
/// Args: g.
/// Returns: int result.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn build_topo_order(g:int) -> int =
  let _t0 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(g, 176, 0) in
  let _z = iterate(topo_zero_step, 64, w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(nwrc_g_scr(g) + 3840, 0, g + (_t0 & 0)), 8, 0)) in
  let _o = iterate(topo_outer_step, 64, w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(nwrc_g_scr(g) + 3904, 0, g + (_z & 0)), 8, 0)) in
  0 + (_o & 0);

// ---------- Stage 4: Atoms, Linear Implication, Guard Synthesis, Pruning ----------
/// WP-repair core helper: has atom step.
/// Returns: int result.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn has_atom_step(st:int, _k:int) -> int =
  (w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 0) != 0) ? st :
  (let i = w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 24) in let g = w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 8) in
   (i >= g_atom_cnt(g)) ? w22_gs_native_wp_repair_core_pure_11c496_wr64le(st, 0, 2) :
   (let ap = g_atoms(g) + i * 384 in let al = w22_gs_native_wp_repair_core_pure_11c496_rd64le(g_atom_lens(g), i * 8) in
    (w22_gs_native_wp_repair_core_pure_11c496_str_eq(ap, al, w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 16), w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 32), nwrc_g_scr(g) + 2048) != 0) ?
      w22_gs_native_wp_repair_core_pure_11c496_wr64le(st, 0, 1) : w22_gs_native_wp_repair_core_pure_11c496_wr64le(st, 24, i + 1)));
/// WP-repair core helper: existing has str.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn existing_has_str(g:int, s:int, slen:int) -> int =
  (w22_gs_native_wp_repair_core_pure_11c496_rd64le(iterate(has_atom_step, 65, w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(nwrc_g_scr(g) + 2560, 0, 0), 8, g), 16, s), 24, 0), 32, slen)), 0) == 1) ? 1 : 0;

/// WP-repair core helper: add existing atom.
/// Returns: int result.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn add_existing_atom(g:int, ast:int) -> int =
  let rt = g_work(g) in
  let len = render_expr_str(g, ast, rt, 384) in
  (len == 0 || str_eq_lit(rt, len, (nwrc_g_sp(g) + 112), 4, nwrc_g_scr(g)) != 0) ? 0 :
  ((existing_has_str(g, rt, len) != 0) ? 0 :
   (let ac = g_atom_cnt(g) in
    (ac >= 64) ? 0 :
    (let _c = copy_str_clamp(g_atoms(g) + ac * 384, 384, rt, len, g_atom_lens(g) + ac * 8, nwrc_g_scr(g)) in
     let _a = w22_gs_native_wp_repair_core_pure_11c496_wr64le(g_atom_asts(g), ac * 8, ast) in
     w22_gs_native_wp_repair_core_pure_11c496_wr64le(g, 224, ac + 1) + ((_c + _a) & 0))));

// LinearAtom layout (128 B): 0:var(64), 64:var_len, 72:op, 80:c
/// Parser helper: linear atom.
/// Args: g, id, out.
/// Returns: int result.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn parse_linear_atom(g:int, id:int, out:int) -> int =
  (id < 0) ? 0 :
  (let op = nd_op(g, id) in let na = nd_na(g, id) in
   (is_cmp_op(op) == 0 || na != 2) ? 0 :
   (let l = nd_a(g, id, 0) in let r = nd_a(g, id, 1) in
    (l >= 0 && nd_op(g, l) == 4 && r >= 0 && nd_op(g, r) == 1) ? (
      let _c = copy_str_clamp(out, 64, g_pool(g) + nd_so(g, l), nd_sl(g, l), out + 64, nwrc_g_scr(g) + 2048) in
      let _o = w22_gs_native_wp_repair_core_pure_11c496_wr64le(out, 72, op) in let _v = w22_gs_native_wp_repair_core_pure_11c496_wr64le(out, 80, nd_iv(g, r)) in
      1 + ((_c + _o + _v) & 0)) :
    (r >= 0 && nd_op(g, r) == 4 && l >= 0 && nd_op(g, l) == 1) ? (
      let _c = copy_str_clamp(out, 64, g_pool(g) + nd_so(g, r), nd_sl(g, r), out + 64, nwrc_g_scr(g) + 2048) in
      let nop = (op == 13) ? 15 : (op == 14) ? 16 : (op == 15) ? 13 : (op == 16) ? 14 : op in
      let _o = w22_gs_native_wp_repair_core_pure_11c496_wr64le(out, 72, nop) in let _v = w22_gs_native_wp_repair_core_pure_11c496_wr64le(out, 80, nd_iv(g, l)) in
      1 + ((_c + _o + _v) & 0)) : 0));

/// WP-repair core helper: linear atom implies.
/// Returns: int result.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn linear_atom_implies(g:int, a:int, b:int) -> int =
  (w22_gs_native_wp_repair_core_pure_11c496_str_eq(a, w22_gs_native_wp_repair_core_pure_11c496_rd64le(a, 64), b, w22_gs_native_wp_repair_core_pure_11c496_rd64le(b, 64), nwrc_g_scr(g) + 2048) == 0) ? 0 :
  (let ao = w22_gs_native_wp_repair_core_pure_11c496_rd64le(a, 72) in let ac = w22_gs_native_wp_repair_core_pure_11c496_rd64le(a, 80) in
   let bo = w22_gs_native_wp_repair_core_pure_11c496_rd64le(b, 72) in let bc = w22_gs_native_wp_repair_core_pure_11c496_rd64le(b, 80) in
   (ao == bo && ac == bc) ? 1 :
   (bo == 16) ? (((ao == 16 && ac >= bc) || (ao == 15 && ac >= bc - 1) || (ao == 11 && ac >= bc)) ? 1 : 0) :
   (bo == 15) ? (((ao == 15 && ac >= bc) || (ao == 16 && ac > bc) || (ao == 11 && ac > bc)) ? 1 : 0) :
   (bo == 14) ? (((ao == 14 && ac <= bc) || (ao == 13 && ac <= bc + 1) || (ao == 11 && ac <= bc)) ? 1 : 0) :
   (bo == 13) ? (((ao == 13 && ac <= bc) || (ao == 14 && ac < bc) || (ao == 11 && ac < bc)) ? 1 : 0) :
   (bo == 12) ? (((ao == 15 && ac >= bc) || (ao == 16 && ac > bc) || (ao == 13 && ac <= bc) || (ao == 14 && ac < bc) || (ao == 11 && ac != bc)) ? 1 : 0) :
   0);

/// WP-repair core helper: ent ctx step.
/// Returns: int result.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn ent_ctx_step(st:int, _k:int) -> int =
  (w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 0) != 0) ? st :
  (let i = w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 8) in let cc = w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 16) in
   (i >= cc) ? w22_gs_native_wp_repair_core_pure_11c496_wr64le(st, 0, 2) :
   (let g = w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 24) in let ctx = w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 32) in
    let tbuf = g_work(g) + 1536 in let tlen = w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 40) in
    let has_tb = w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 48) in let la = g_work(g) + 3712 in let lb = g_work(g) + 3840 in
    let cbuf = g_work(g) + 2048 in
    let ci = w22_gs_native_wp_repair_core_pure_11c496_rd64le(ctx, i * 8) in
    let clen = render_expr_str(g, ci, cbuf, 384) in
    (w22_gs_native_wp_repair_core_pure_11c496_str_eq(tbuf, tlen, cbuf, clen, nwrc_g_scr(g) + 2048) != 0) ? w22_gs_native_wp_repair_core_pure_11c496_wr64le(st, 0, 1) :
    ((has_tb != 0 && parse_linear_atom(g, ci, la) != 0 && linear_atom_implies(g, la, lb) != 0) ?
      w22_gs_native_wp_repair_core_pure_11c496_wr64le(st, 0, 1) : w22_gs_native_wp_repair_core_pure_11c496_wr64le(st, 8, i + 1))));

/// WP-repair core helper: atom entailed step.
/// Returns: int result.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn atom_entailed_step(st:int, _k:int) -> int =
  (w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 0) != 0) ? st :
  (let sp_p = st + 32 in let sp = w22_gs_native_wp_repair_core_pure_11c496_rd64le(sp_p, 0) in
   (sp <= 0) ? w22_gs_native_wp_repair_core_pure_11c496_wr64le(st, 0, 2) :
   (let g = w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 8) in let ctx = w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 16) in let cc = w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 24) in
    let stk = g_stk(g) + 258048 in
    let nsp = sp - 1 in let _us = w22_gs_native_wp_repair_core_pure_11c496_wr64le(sp_p, 0, nsp) in
    let ast = w22_gs_native_wp_repair_core_pure_11c496_rd64le(stk, nsp * 8) in
    let tbuf = g_work(g) + 1536 in let tlen = render_expr_str(g, ast, tbuf, 384) in
    (str_eq_lit(tbuf, tlen, (nwrc_g_sp(g) + 112), 4, nwrc_g_scr(g) + 2048) != 0) ? (w22_gs_native_wp_repair_core_pure_11c496_wr64le(st, 0, 1) + (_us & 0)) :
    (let lb = g_work(g) + 3840 in
     let has_tb = parse_linear_atom(g + ((_us + tlen) & 0), ast, lb) in
     let rf = iterate(ent_ctx_step, cc + 1, w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(nwrc_g_scr(g) + 2560, 0, 0), 8, 0), 16, cc), 24, g), 32, ctx), 40, tlen), 48, has_tb)) in
     (w22_gs_native_wp_repair_core_pure_11c496_rd64le(rf, 0) == 1) ? w22_gs_native_wp_repair_core_pure_11c496_wr64le(st, 0, 1) :
     ((ast >= 0 && nd_op(g, ast) == 18 && nd_na(g, ast) == 2 && nsp + 2 < 64) ? (
       let _w0 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(stk, nsp * 8, nd_a(g, ast, 1)) in
       let _w1 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(stk, (nsp + 1) * 8, nd_a(g, ast, 0)) in
       (st + (w22_gs_native_wp_repair_core_pure_11c496_wr64le(sp_p, 0, nsp + 2) & 0)) + ((_w0 + _w1) & 0)) : (st + (_us & 0))))));

/// WP-repair core helper: atom entailed by.
/// Args: g, target, ctx, cc.
/// Returns: int result.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn atom_entailed_by(g:int, target:int, ctx:int, cc:int) -> int =
  let stk = g_stk(g) + 258048 in
  let _e0 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(stk, 0, target) in
  let rf = iterate(atom_entailed_step, 128, w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(nwrc_g_scr(g) + 3328, 0, 0), 8, g + (_e0 & 0)), 16, ctx), 24, cc), 32, 1)) in
  (w22_gs_native_wp_repair_core_pure_11c496_rd64le(rf, 0) == 1) ? 1 : 0;

/// WP-repair core helper: dup guard step.
/// Returns: int result.
fn dup_guard_step(st:int, _k:int) -> int =
  (w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 0) != 0) ? st :
  (let i = w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 8) in let g = w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 16) in
   (i >= g_guard_cnt(g)) ? w22_gs_native_wp_repair_core_pure_11c496_wr64le(st, 0, 2) :
   (let ge = gd_p(g, i) in
    (w22_gs_native_wp_repair_core_pure_11c496_rd64le(ge, 0) == w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 24) && w22_gs_native_wp_repair_core_pure_11c496_str_eq(ge + 112, w22_gs_native_wp_repair_core_pure_11c496_rd64le(ge, 16), w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 32), w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 40), nwrc_g_scr(g) + 2048) != 0) ?
      w22_gs_native_wp_repair_core_pure_11c496_wr64le(st, 0, 1) : w22_gs_native_wp_repair_core_pure_11c496_wr64le(st, 8, i + 1)));

/// WP-repair core helper: push guard.
/// Returns: int result.
fn push_guard(g:int, fi:int, raw_expr:int, origin:int, olen:int) -> int =
  let fp = fn_p(g, fi) in
  let e0 = simplify_pure_expr(g, raw_expr) in
  let expr = (e0 >= 0 && nd_op(g, e0) == 18 && nd_na(g, e0) == 2) ? (
    let neg_a = simplify_pure_expr(g, make_unary(g, 7, nd_a(g, e0, 0))) in
    let nbuf = g_work(g) + 1024 in
    let nlen = render_expr_str(g, neg_a, nbuf, 384) in
    (existing_has_str(g, nbuf, nlen) != 0 || atom_entailed_by(g, neg_a, g_atom_asts(g), g_atom_cnt(g)) != 0) ?
      simplify_pure_expr(g, nd_a(g, e0, 1)) : e0) : e0 in
  (expr_uses_only_params(g, expr, fp) == 0) ? 0 :
  (let rbuf = g_work(g) + 512 in
   let rlen = render_expr_str(g, expr, rbuf, 384) in
   (rlen == 0 || str_eq_lit(rbuf, rlen, (nwrc_g_sp(g) + 112), 4, nwrc_g_scr(g)) != 0) ? 0 :
   ((existing_has_str(g, rbuf, rlen) != 0) ? 0 :
    ((w22_gs_native_wp_repair_core_pure_11c496_rd64le(iterate(dup_guard_step, 65, w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(nwrc_g_scr(g) + 3328, 0, 0), 8, 0), 16, g), 24, fi), 32, rbuf), 40, rlen)), 0) == 1) ? 0 :
     (let gc = g_guard_cnt(g) in
      (gc >= 64) ? 0 :
      (let ge = gd_p(g, gc) in
       let _w0 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(ge, 0, fi) in
       let _c1 = copy_str_clamp(ge + 48, 64, fp, w22_gs_native_wp_repair_core_pure_11c496_rd64le(fp, 64), ge + 8, nwrc_g_scr(g)) in
       let _c2 = copy_str_clamp(ge + 112, 384, rbuf, rlen, ge + 16, nwrc_g_scr(g)) in
       let _c3 = copy_str_clamp(ge + 496, 96, origin, olen, ge + 24, nwrc_g_scr(g)) in
       let _w1 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(ge, 32, expr) in
       let _w2 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(ge, 40, 1) in
       let _u = w22_gs_native_wp_repair_core_pure_11c496_wr64le(g, 128, gc + 1) in
       1 + ((_w0 + _c1 + _c2 + _c3 + _w1 + _w2 + _u) & 0))))));

// Synthesize helpers
/// Guard synthesis helper: exist inner step.
/// Returns: int result.
fn syn_exist_inner_step(st:int, _k:int) -> int =
  let j = w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 0) in let cc = w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 8) in
  (j >= cc) ? st :
  (let g = w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 16) in let _a = add_existing_atom(g, w22_gs_native_wp_repair_core_pure_11c496_rd64le(g_work(g) + 5184, j * 8)) in
   w22_gs_native_wp_repair_core_pure_11c496_wr64le(st, 0, j + 1) + (_a & 0));
/// Guard synthesis helper: exist step.
/// Returns: int result.
fn syn_exist_step(st:int, _k:int) -> int =
  let i = w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 0) in let fi = w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 8) in let g = w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 16) in
  let rc = w22_gs_native_wp_repair_core_pure_11c496_rd64le(g_eff_req_cnt(g), fi * 8) in
  (i >= rc) ? st :
  (let er = w22_gs_native_wp_repair_core_pure_11c496_rd64le(g_eff_reqs(g) + fi * 256, i * 8) in
   let s = simplify_pure_expr(g, er) in
   let cnt_p = nwrc_g_scr(g) + 3968 in let _z = w22_gs_native_wp_repair_core_pure_11c496_wr64le(cnt_p, 0, 0) in
   let _c = collect_split_conjuncts(g + (_z & 0), s, g_work(g) + 5184, cnt_p, 16) in
   let cc = w22_gs_native_wp_repair_core_pure_11c496_rd64le(cnt_p + (_c & 0), 0) in
   let _l = (cc > 0) ? iterate(syn_exist_inner_step, cc, w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(nwrc_g_scr(g) + 3840, 0, 0), 8, cc), 16, g)) : 0 in
   w22_gs_native_wp_repair_core_pure_11c496_wr64le(st, 0, i + 1) + (_l & 0));

/// Guard synthesis helper: path fold step.
/// Returns: int result.
fn syn_path_fold_step(st:int, _k:int) -> int =
  let k = w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 0) in
  (k < 0) ? st :
  (let g = w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 8) in let cp = w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 16) in let cand = w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 24) in
   let neg_p = simplify_pure_expr(g, make_unary(g, 7, w22_gs_native_wp_repair_core_pure_11c496_rd64le(cp, 216 + k * 8))) in
   let nc = simplify_pure_expr(g, make_bin(g, 18, neg_p, cand)) in
   w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(st, 0, k - 1), 24, nc));

/// Guard synthesis helper: parts push step.
/// Returns: int result.
fn syn_parts_push_step(st:int, _k:int) -> int =
  let pi = w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 0) in let pc = w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 8) in
  (pi >= pc) ? st :
  (let g = w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 16) in let fi = w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 24) in
   let cp = w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 32) in let orig = w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 40) in let olen = w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 48) in
   let raw = w22_gs_native_wp_repair_core_pure_11c496_rd64le(g_work(g) + 5440, pi * 8) in
   let pcnt = (cp != 0) ? w22_gs_native_wp_repair_core_pure_11c496_rd64le(cp, 80) : 0 in
   let cand = (pcnt > 0) ? w22_gs_native_wp_repair_core_pure_11c496_rd64le(iterate(syn_path_fold_step, pcnt, w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(nwrc_g_scr(g) + 3904, 0, pcnt - 1), 8, g), 16, cp), 24, raw)), 24) : raw in
   let _pg = push_guard(g, fi, cand, orig, olen) in
   w22_gs_native_wp_repair_core_pure_11c496_wr64le(st, 0, pi + 1) + (_pg & 0));

/// Guard synthesis helper: callee conj step.
/// Returns: int result.
fn syn_callee_conj_step(st:int, _k:int) -> int =
  let cj = w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 0) in let cc = w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 8) in
  (cj >= cc) ? st :
  (let g = w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 16) in let fi = w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 24) in let ci = w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 32) in
   let cp = w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 40) in let orig = w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 48) in let olen = w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 56) in
   let cfp = fn_p(g, ci) in
   let _lm = iterate(load_sm_from_args_step, w22_gs_native_wp_repair_core_pure_11c496_rd64le(cfp, 88), w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(nwrc_g_scr(g) + 2560, 0, 0), 8, w22_gs_native_wp_repair_core_pure_11c496_rd64le(cfp, 88)), 16, g), 24, cfp), 32, cp + 88)) in
   let wp_raw = inline_pure_calls(g + (_lm & 0), subst_expr(g, w22_gs_native_wp_repair_core_pure_11c496_rd64le(g_work(g) + 5184, cj * 8), w22_gs_native_wp_repair_core_pure_11c496_rd64le(cfp, 88)), 6) in
   let pc_p = nwrc_g_scr(g) + 3976 in let _z = w22_gs_native_wp_repair_core_pure_11c496_wr64le(pc_p, 0, 0) in
   let _sp = split_conditional_wp(g + (_z & 0), wp_raw, 4, g_work(g) + 5440, pc_p, 32) in
   let pc = w22_gs_native_wp_repair_core_pure_11c496_rd64le(pc_p + (_sp & 0), 0) in
   let _pp = (pc > 0) ? iterate(syn_parts_push_step, pc, w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(nwrc_g_scr(g) + 3776, 0, 0), 8, pc), 16, g), 24, fi), 32, cp), 40, orig), 48, olen)) : 0 in
   w22_gs_native_wp_repair_core_pure_11c496_wr64le(st, 0, cj + 1) + (_pp & 0));

/// Guard synthesis helper: callee req step.
/// Returns: int result.
fn syn_callee_req_step(st:int, _k:int) -> int =
  let ri = w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 0) in let g = w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 8) in let fi = w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 16) in let ci = w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 24) in
  (ri >= w22_gs_native_wp_repair_core_pure_11c496_rd64le(g_eff_req_cnt(g), ci * 8)) ? st :
  (let cp = w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 32) in let orig = w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 40) in let olen = w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 48) in
   let er = w22_gs_native_wp_repair_core_pure_11c496_rd64le(g_eff_reqs(g) + ci * 256, ri * 8) in
   let cc_p = nwrc_g_scr(g) + 3984 in let _z = w22_gs_native_wp_repair_core_pure_11c496_wr64le(cc_p, 0, 0) in
   let _c = collect_split_conjuncts(g + (_z & 0), er, g_work(g) + 5184, cc_p, 16) in
   let cc = w22_gs_native_wp_repair_core_pure_11c496_rd64le(cc_p + (_c & 0), 0) in
   let _l = (cc > 0) ? iterate(syn_callee_conj_step, cc, w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(nwrc_g_scr(g) + 3712, 0, 0), 8, cc), 16, g), 24, fi), 32, ci), 40, cp), 48, orig), 56, olen)) : 0 in
   w22_gs_native_wp_repair_core_pure_11c496_wr64le(st, 0, ri + 1) + (_l & 0));

/// Guard synthesis helper: call step.
/// Returns: int result.
fn syn_call_step(st:int, _k:int) -> int =
  let si = w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 0) in let g = w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 8) in let fi = w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 16) in
  (si >= g_call_cnt(g)) ? st :
  (let cp = cs_p(g, si) in
   let ci = find_fn_idx(g, cp, w22_gs_native_wp_repair_core_pure_11c496_rd64le(cp, 64)) in
   let _do = (ci >= 0 && w22_gs_native_wp_repair_core_pure_11c496_rd64le(g_eff_req_cnt(g), ci * 8) > 0 && w22_gs_native_wp_repair_core_pure_11c496_rd64le(fn_p(g, ci), 88) == w22_gs_native_wp_repair_core_pure_11c496_rd64le(cp, 72)) ? (
     let orig = g_work(g) + 3584 in let op_p = nwrc_g_scr(g) + 3992 in
     let _z = w22_gs_native_wp_repair_core_pure_11c496_wr64le(op_p, 0, 0) in
     let _p1 = b_put(orig, 96, op_p + (_z & 0), (nwrc_g_sp(g) + 448), 7, nwrc_g_scr(g) + 2048) in
     let _p2 = b_put(orig + (_p1 & 0), 96, op_p, fn_p(g, ci), w22_gs_native_wp_repair_core_pure_11c496_rd64le(fn_p(g, ci), 64), nwrc_g_scr(g) + 2048) in
     let olen = w22_gs_native_wp_repair_core_pure_11c496_rd64le(op_p + (_p2 & 0), 0) in
     iterate(syn_callee_req_step, w22_gs_native_wp_repair_core_pure_11c496_rd64le(g_eff_req_cnt(g), ci * 8), w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(nwrc_g_scr(g) + 3648, 0, 0), 8, g), 16, fi), 24, ci), 32, cp), 40, orig), 48, olen))) : 0 in
   w22_gs_native_wp_repair_core_pure_11c496_wr64le(st, 0, si + 1) + (_do & 0));

/// Guard synthesis helper: ens conj step.
/// Returns: int result.
fn syn_ens_conj_step(st:int, _k:int) -> int =
  let cj = w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 0) in let cc = w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 8) in
  (cj >= cc) ? st :
  (let g = w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 16) in let fi = w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 24) in
   let wp_raw = subst_expr(g, w22_gs_native_wp_repair_core_pure_11c496_rd64le(g_work(g) + 5184, cj * 8), 1) in
   let pc_p = nwrc_g_scr(g) + 3976 in let _z = w22_gs_native_wp_repair_core_pure_11c496_wr64le(pc_p, 0, 0) in
   let _sp = split_conditional_wp(g + (_z & 0), wp_raw, 4, g_work(g) + 5440, pc_p, 32) in
   let pc = w22_gs_native_wp_repair_core_pure_11c496_rd64le(pc_p + (_sp & 0), 0) in
   let _pp = (pc > 0) ? iterate(syn_parts_push_step, pc, w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(nwrc_g_scr(g) + 3776, 0, 0), 8, pc), 16, g), 24, fi), 32, 0), 40, (nwrc_g_sp(g) + 456)), 48, 10)) : 0 in
   w22_gs_native_wp_repair_core_pure_11c496_wr64le(st, 0, cj + 1) + (_pp & 0));

/// Guard synthesis helper: ens step.
/// Returns: int result.
fn syn_ens_step(st:int, _k:int) -> int =
  let ei = w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 0) in let g = w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 8) in let fi = w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 16) in let fp = fn_p(g, fi) in
  (ei >= w22_gs_native_wp_repair_core_pure_11c496_rd64le(fp, 104)) ? st :
  (let ec = w22_gs_native_wp_repair_core_pure_11c496_rd64le(fp, 1528 + ei * 8) in
   let cc_p = nwrc_g_scr(g) + 3984 in let _z = w22_gs_native_wp_repair_core_pure_11c496_wr64le(cc_p, 0, 0) in
   let _c = collect_split_conjuncts(g + (_z & 0), ec, g_work(g) + 5184, cc_p, 16) in
   let cc = w22_gs_native_wp_repair_core_pure_11c496_rd64le(cc_p + (_c & 0), 0) in
   let _l = (cc > 0) ? iterate(syn_ens_conj_step, cc, w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(nwrc_g_scr(g) + 3712, 0, 0), 8, cc), 16, g), 24, fi)) : 0 in
   w22_gs_native_wp_repair_core_pure_11c496_wr64le(st, 0, ei + 1) + (_l & 0));

/// Guard synthesis helper: add eff step.
/// Returns: int result.
fn syn_add_eff_step(st:int, _k:int) -> int =
  let i = w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 0) in let g = w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 8) in let fi = w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 16) in
  (i >= g_guard_cnt(g)) ? st :
  (let rc = w22_gs_native_wp_repair_core_pure_11c496_rd64le(g_eff_req_cnt(g), fi * 8) in
   let _w = (rc < 32) ? (let _x = w22_gs_native_wp_repair_core_pure_11c496_wr64le(g_eff_reqs(g) + fi * 256, rc * 8, w22_gs_native_wp_repair_core_pure_11c496_rd64le(gd_p(g, i), 32)) in w22_gs_native_wp_repair_core_pure_11c496_wr64le(g_eff_req_cnt(g), fi * 8, rc + 1) + (_x & 0)) : 0 in
   w22_gs_native_wp_repair_core_pure_11c496_wr64le(st, 0, i + 1) + (_w & 0));

/// WP-repair core helper: synthesize for fn.
/// Returns: int result.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn synthesize_for_fn(g:int, fi:int, mode:int) -> int =
  let fp = fn_p(g, fi) in
  let _a0 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(g, 224, 0) in
  let rc = w22_gs_native_wp_repair_core_pure_11c496_rd64le(g_eff_req_cnt(g + (_a0 & 0)), fi * 8) in
  let _ex = (rc > 0) ? iterate(syn_exist_step, rc, w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(nwrc_g_scr(g) + 3584, 0, 0), 8, fi), 16, g)) : 0 in
  let before = g_guard_cnt(g + (_ex & 0)) in
  let _m1 = (mode == 1 || mode == 3) ? (
    let _c0 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(g, 112, 0) in
    let body = w22_gs_native_wp_repair_core_pure_11c496_rd64le(fp, 112) in
    let _cl = (body >= 0) ? collect_call_sites(g + (_c0 & 0), body) : 0 in
    let nc = g_call_cnt(g + (_cl & 0)) in
    (nc > 0) ? iterate(syn_call_step, nc, w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(nwrc_g_scr(g) + 3584, 0, 0), 8, g), 16, fi)) : 0) : 0 in
  let _m2 = (mode == 2 || mode == 3) ? (
    let body = w22_gs_native_wp_repair_core_pure_11c496_rd64le(fp, 112) in let ec = w22_gs_native_wp_repair_core_pure_11c496_rd64le(fp, 104) in
    (body >= 0 && ec > 0) ? (
      let ib = inline_pure_calls(g + (_m1 & 0), body, 6) in
      (expr_uses_only_params(g, ib, fp) != 0) ? (
        let w = g_work(g) in
        let _s0 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(w + 6464, 0, (nwrc_g_sp(g) + 192)) in
        let _s1 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(w + 6592, 0, 6) in
        let _s2 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(w + 6720, 0, ib) in
        iterate(syn_ens_step, ec, w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(nwrc_g_scr(g) + 3584, 0, 0), 8, g + ((_s0 + _s1 + _s2) & 0)), 16, fi))) : 0) : 0) : 0 in
  let after = g_guard_cnt(g + ((_m1 + _m2) & 0)) in
  let _ae = (after > before) ? iterate(syn_add_eff_step, after - before, w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(nwrc_g_scr(g) + 3584, 0, before), 8, g), 16, fi)) : 0 in
  (after - before) + (_ae & 0);

// ---------- Stage 5: Greedy Backward Minimal Guard Pruning ----------
/// Guard pruning helper: ctx conj step.
/// Returns: int result.
fn prune_ctx_conj_step(st:int, _k:int) -> int =
  let j = w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 0) in let nc = w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 8) in let cc_p = w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 16) in
  (j >= nc || w22_gs_native_wp_repair_core_pure_11c496_rd64le(cc_p, 0) >= 96) ? st :
  (let g = w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 24) in let cc = w22_gs_native_wp_repair_core_pure_11c496_rd64le(cc_p, 0) in
   let _w0 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(g_work(g) + 4160, cc * 8, w22_gs_native_wp_repair_core_pure_11c496_rd64le(g_work(g) + 5184, j * 8)) in
   let _w1 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(cc_p, 0, cc + 1) in
   w22_gs_native_wp_repair_core_pure_11c496_wr64le(st, 0, j + 1) + ((_w0 + _w1) & 0));
/// Guard pruning helper: ctx req step.
/// Returns: int result.
fn prune_ctx_req_step(st:int, _k:int) -> int =
  let i = w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 0) in let g = w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 8) in let fi = w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 16) in let cc_p = w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 24) in
  let fp = fn_p(g, fi) in
  (i >= w22_gs_native_wp_repair_core_pure_11c496_rd64le(fp, 96) || w22_gs_native_wp_repair_core_pure_11c496_rd64le(cc_p, 0) >= 96) ? st :
  (let s = simplify_pure_expr(g, w22_gs_native_wp_repair_core_pure_11c496_rd64le(fp, 1272 + i * 8)) in
   let nc_p = nwrc_g_scr(g) + 3984 in let _z = w22_gs_native_wp_repair_core_pure_11c496_wr64le(nc_p, 0, 0) in
   let _c = collect_split_conjuncts(g + (_z & 0), s, g_work(g) + 5184, nc_p, 16) in
   let nc = w22_gs_native_wp_repair_core_pure_11c496_rd64le(nc_p + (_c & 0), 0) in
   let _l = (nc > 0) ? iterate(prune_ctx_conj_step, nc, w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(nwrc_g_scr(g) + 3712, 0, 0), 8, nc), 16, cc_p), 24, g)) : 0 in
   w22_gs_native_wp_repair_core_pure_11c496_wr64le(st, 0, i + 1) + (_l & 0));
/// Guard pruning helper: ctx g step.
/// Returns: int result.
fn prune_ctx_g_step(st:int, _k:int) -> int =
  let i = w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 0) in let g = w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 8) in let idx = w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 16) in
  let fi = w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 24) in let cc_p = w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 32) in
  (i >= g_guard_cnt(g) || w22_gs_native_wp_repair_core_pure_11c496_rd64le(cc_p, 0) >= 96) ? st :
  (let ge = gd_p(g, i) in
   let _w = (i != idx && w22_gs_native_wp_repair_core_pure_11c496_rd64le(ge, 40) != 0 && w22_gs_native_wp_repair_core_pure_11c496_rd64le(ge, 0) == fi) ? (
     let cc = w22_gs_native_wp_repair_core_pure_11c496_rd64le(cc_p, 0) in
     let _x = w22_gs_native_wp_repair_core_pure_11c496_wr64le(g_work(g) + 4160, cc * 8, w22_gs_native_wp_repair_core_pure_11c496_rd64le(ge, 32)) in
     w22_gs_native_wp_repair_core_pure_11c496_wr64le(cc_p, 0, cc + 1) + (_x & 0)) : 0 in
   w22_gs_native_wp_repair_core_pure_11c496_wr64le(st, 0, i + 1) + (_w & 0));
/// Guard pruning helper: step.
/// Returns: int result.
fn prune_step(st:int, _k:int) -> int =
  let idx = w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 0) in
  (idx < 0) ? st :
  (let g = w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 8) in let ge = gd_p(g, idx) in
   (w22_gs_native_wp_repair_core_pure_11c496_rd64le(ge, 40) == 0) ? w22_gs_native_wp_repair_core_pure_11c496_wr64le(st, 0, idx - 1) :
   (let fi = w22_gs_native_wp_repair_core_pure_11c496_rd64le(ge, 0) in
    let cc_p = nwrc_g_scr(g) + 3976 in let _z = w22_gs_native_wp_repair_core_pure_11c496_wr64le(cc_p, 0, 0) in
    let _r = iterate(prune_ctx_req_step, 32, w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(nwrc_g_scr(g) + 3584, 0, 0), 8, g + (_z & 0)), 16, fi), 24, cc_p)) in
    let _cg = iterate(prune_ctx_g_step, 64, w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(nwrc_g_scr(g) + 3584, 0, 0), 8, g + (_r & 0)), 16, idx), 24, fi), 32, cc_p)) in
    let cc = w22_gs_native_wp_repair_core_pure_11c496_rd64le(cc_p + (_cg & 0), 0) in
    let _pr = (atom_entailed_by(g, w22_gs_native_wp_repair_core_pure_11c496_rd64le(ge, 32), g_work(g) + 4160, cc) != 0) ? (
      let _wa = w22_gs_native_wp_repair_core_pure_11c496_wr64le(ge, 40, 0) in
      let pc = g_pruned_cnt(g) in
      let _cp = (pc < 64) ? (let _x = (bslice_copy_n(pr_p(g, pc), 0, ge, 0, 640) + (nwrc_g_scr(g) + 2048 & 0)) in w22_gs_native_wp_repair_core_pure_11c496_wr64le(g, 144, pc + 1) + (_x & 0)) : 0 in
      (_wa + _cp) & 0) : 0 in
    w22_gs_native_wp_repair_core_pure_11c496_wr64le(st, 0, idx - 1) + (_pr & 0)));
/// Guard pruning helper: guards backward.
/// Returns: int result.
fn prune_guards_backward(g:int) -> int =
  let _z = w22_gs_native_wp_repair_core_pure_11c496_wr64le(g, 144, 0) in
  let gc = g_guard_cnt(g + (_z & 0)) in
  let _r = (gc > 0) ? iterate(prune_step, gc, w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(nwrc_g_scr(g) + 3904, 0, gc - 1), 8, g)) : 0 in
  0 + (_r & 0);

// ---------- inject_requires_into_fn ----------
/// Source scanner skip helper: parens step.
/// Returns: int result.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn skip_parens_step(st:int, _k:int) -> int =
  let p = w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 0) in let pd = w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 8) in let pos = p_pos(p) in let len = w22_gs_native_wp_repair_core_pure_11c496_rd64le(p, 8) in
  (pos >= len || pd <= 0) ? st :
  (let c = bslice_ub(w22_gs_native_wp_repair_core_pure_11c496_rd64le(p, 0), pos) in
   let npd = (c == 40) ? (pd + 1) : ((c == 41) ? (pd - 1) : pd) in
   let _u = p_set(p, pos + 1) in
   w22_gs_native_wp_repair_core_pure_11c496_wr64le(st, 8, npd) + (_u & 0));
/// Source scanner skip helper: req body step.
/// Returns: int result.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn skip_req_body_step(st:int, _k:int) -> int =
  (w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 0) != 0) ? st :
  (let p = w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 8) in let scr = w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 16) in let bs = w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 24) in let g = w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 32) in
   let pos = p_pos(p) in let len = w22_gs_native_wp_repair_core_pure_11c496_rd64le(p, 8) in let s = w22_gs_native_wp_repair_core_pure_11c496_rd64le(p, 0) in
   (pos >= len) ? w22_gs_native_wp_repair_core_pure_11c496_wr64le(st, 0, 1) :
   ((peek_kw(p, (nwrc_g_sp(g) + 168), 8, scr) != 0 || peek_kw(p, (nwrc_g_sp(g) + 184), 7, scr) != 0) ? w22_gs_native_wp_repair_core_pure_11c496_wr64le(st, 0, 1) :
    (let c = bslice_ub(s, pos) in
     (c == 61 && (pos + 1 >= len || bslice_ub(s, pos + 1) != 61) && (pos <= bs || (bslice_ub(s, pos - 1) != 33 && bslice_ub(s, pos - 1) != 60 && bslice_ub(s, pos - 1) != 62 && bslice_ub(s, pos - 1) != 61))) ?
       w22_gs_native_wp_repair_core_pure_11c496_wr64le(st, 0, 1) : (let _u = p_set(p, pos + 1) in st + (_u & 0)))));
/// Native WP-repair helper: scan nl step.
/// Returns: int result.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn nwrc18_scan_nl_step(st:int, _k:int) -> int =
  let k = w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 0) in let end_k = w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 8) in
  (k >= end_k) ? st :
  (let s = w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 16) in
   let _u = (bslice_ub(s, k) == 10) ? (let _a = w22_gs_native_wp_repair_core_pure_11c496_wr64le(st, 24, 1) in let _b = w22_gs_native_wp_repair_core_pure_11c496_wr64le(st, 32, 1) in w22_gs_native_wp_repair_core_pure_11c496_wr64le(st, 40, k + 1) + ((_a + _b) & 0)) : 0 in
   w22_gs_native_wp_repair_core_pure_11c496_wr64le(st, 0, k + 1) + (_u & 0));
/// WP-repair core helper: scan ind step.
/// Returns: int result.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn scan_ind_step(st:int, _k:int) -> int =
  let il = w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 0) in let line_nl = w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 8) in let end_p = w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 16) in
  (line_nl + il >= end_p || il >= 31) ? st :
  (let c = bslice_ub(w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 24), line_nl + il) in
   (c == 32 || c == 9) ? (let _w = bslice_wr_b(w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 32), il, c) in w22_gs_native_wp_repair_core_pure_11c496_wr64le(st, 0, il + 1) + (_w & 0)) : st);
/// WP-repair core helper: scan inj pos step.
/// Returns: int result.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn scan_inj_pos_step(st:int, _k:int) -> int =
  (w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 0) != 0) ? st :
  (let g = w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 8) in let p = w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 16) in let bs = w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 24) in
   let scr = nwrc_g_scr(g) in let s = w22_gs_native_wp_repair_core_pure_11c496_rd64le(p, 0) in let len = w22_gs_native_wp_repair_core_pure_11c496_rd64le(p, 8) in
   (p_pos(p) >= len) ? w22_gs_native_wp_repair_core_pure_11c496_wr64le(st, 0, 1) :
   (let ws_s = p_pos(p) in
    let _ws = skip_ws_comments(p, scr) in
    let ep = p_pos(p + (_ws & 0)) in
    let nls = iterate(nwrc18_scan_nl_step, ep - ws_s, w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(scr + 2048, 0, ws_s), 8, ep), 16, s), 24, w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 40)), 32, 0), 40, ws_s)) in
    let is_ml = w22_gs_native_wp_repair_core_pure_11c496_rd64le(nls, 24) in let fnl = w22_gs_native_wp_repair_core_pure_11c496_rd64le(nls, 32) in let lnl = w22_gs_native_wp_repair_core_pure_11c496_rd64le(nls, 40) in
    let _um = w22_gs_native_wp_repair_core_pure_11c496_wr64le(st, 40, is_ml) in
    let _ui = (fnl != 0) ? (
      let ind = g_work(g) + 4096 in
      let ir = iterate(scan_ind_step, 32, w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(scr + 2560, 0, 0), 8, lnl), 16, ep), 24, s), 32, ind)) in
      let il = w22_gs_native_wp_repair_core_pure_11c496_rd64le(ir, 0) in let _z = bslice_wr_b(ind, il, 0) in
      w22_gs_native_wp_repair_core_pure_11c496_wr64le(st, 48, il) + ((_ir_dep(_z)) & 0)) : 0 in
    ((peek_kw(p, (nwrc_g_sp(g) + 184), 7, scr) != 0 || (ep < len && bslice_ub(s, ep) == 61)) ?
      (let ip = (fnl != 0) ? (lnl - 1) : ws_s in w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(st, 32, ip), 0, 1) + ((_um + _ui) & 0)) :
     ((match_kw(p, (nwrc_g_sp(g) + 168), 8, scr) != 0) ? (
        let _sr = iterate(skip_req_body_step, 2048, w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(scr + 2048, 0, 0), 8, p), 16, scr), 24, bs), 32, g)) in
        st + ((_um + _ui + _sr) & 0)) :
      w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(st, 32, ws_s), 0, 1) + ((_um + _ui) & 0)))));

/// Emit one synthesized guard clause into the output source buffer.
/// Returns: int result.
fn inj_emit_guards_step(st:int, _k:int) -> int =
  let i = w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 0) in let g_cnt = w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 8) in
  (i >= g_cnt) ? st :
  (let g = w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 16) in let dst = w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 24) in let op_p = w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 32) in
   let is_ml = w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 40) in let il = w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 48) in
   let gi = w22_gs_native_wp_repair_core_pure_11c496_rd64le(g_work(g) + 5952, i * 8) in
   let ge = gd_p(g, gi) in
   let _p1 = (is_ml != 0) ? (
     let _a = b_putc(dst, 65536, op_p, 10) in
     let _b = b_put(dst + (_a & 0), 65536, op_p, g_work(g) + 4096, il, nwrc_g_scr(g) + 2048) in
     b_put(dst + (_b & 0), 65536, op_p, (nwrc_g_sp(g) + 416), 9, nwrc_g_scr(g) + 2048)) :
     b_put(dst, 65536, op_p, (nwrc_g_sp(g) + 432), 10, nwrc_g_scr(g) + 2048) in
   let _p2 = b_put(dst + (_p1 & 0), 65536, op_p, ge + 112, w22_gs_native_wp_repair_core_pure_11c496_rd64le(ge, 16), nwrc_g_scr(g) + 2048) in
   w22_gs_native_wp_repair_core_pure_11c496_wr64le(st, 0, i + 1) + ((_p1 + _p2) & 0));

/// Locate the insertion offset for a guard clause inside a function.
fn inj_find_step(st:int, _k:int) -> int =
  (w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 0) != 0) ? st :
  (let g = w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 8) in let p = w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 16) in let scr = nwrc_g_scr(g) in
   let len = w22_gs_native_wp_repair_core_pure_11c496_rd64le(p, 8) in
   (p_pos(p) >= len) ? w22_gs_native_wp_repair_core_pure_11c496_wr64le(st, 0, 2) :
   (let _ws = skip_ws_comments(p, scr) in
    (match_kw(p + (_ws & 0), (nwrc_g_sp(g) + 104), 2, scr) == 0) ? (
      let _sk = iterate(skip_to_semi_step, 4096, w22_gs_native_wp_repair_core_pure_11c496_wr64le(scr + 2048, 0, p)) in
      let np = p_pos(p + (_sk & 0)) in
      let _u = (np < len) ? p_set(p, np + 1) : 0 in
      st + ((_sk + _u) & 0)) :
    (let idb = g_work(g) + 3968 in let nlp = scr + 64 in
     (parse_ident(p, idb, 64, nlp, scr) == 0) ? w22_gs_native_wp_repair_core_pure_11c496_wr64le(st, 0, 2) :
     (let matched = w22_gs_native_wp_repair_core_pure_11c496_str_eq(idb, w22_gs_native_wp_repair_core_pure_11c496_rd64le(nlp, 0), w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 24), w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 32), scr) in
      (match_sym(p, (nwrc_g_sp(g) + 200), 1, scr) == 0) ? w22_gs_native_wp_repair_core_pure_11c496_wr64le(st, 0, 2) :
      (let _sp = iterate(skip_parens_step, 512, w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(scr + 2048, 0, p), 8, 1)) in
       let _rt = (match_sym(p + (_sp & 0), (nwrc_g_sp(g) + 256), 2, scr) != 0) ? skip_type_expr(g, p, scr) : 0 in
       (matched == 0) ? (
         let _sk = iterate(skip_to_semi_step, 4096, w22_gs_native_wp_repair_core_pure_11c496_wr64le(scr + 2048, 0, p + (_rt & 0))) in
         let np = p_pos(p + (_sk & 0)) in
         let _u = (np < len) ? p_set(p, np + 1) : 0 in
         st + ((_sk + _u) & 0)) :
       w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(st, 0, 1), 40, p_pos(p + (_rt & 0))))))));

/// Inject synthesized requires guard clauses into a target function body.
/// Returns: int result.
fn inject_requires_into_fn(g:int, src:int, slen:int, fname:int, g_cnt:int, dst:int) -> int =
  let flen = w22_gs_native_wp_repair_core_pure_11c496_rd64le(fname, 64) in
  (g_cnt == 0) ? (let _c = (bslice_copy_n(dst, 0, src, 0, slen) + (nwrc_g_scr(g) & 0)) in slen + (_c & 0)) :
  (let p = nwrc_g_scr(g) + 3584 in
   let _p0 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(p, 0, src) in let _p1 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(p, 8, slen) in let _p2 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(p, 16, 0) in
   let fr = iterate(inj_find_step, 128, w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(nwrc_g_scr(g) + 3712, 0, 0), 8, g + ((_p0 + _p1 + _p2) & 0)), 16, p), 24, fname), 32, flen), 40, 0)) in
   (w22_gs_native_wp_repair_core_pure_11c496_rd64le(fr, 0) != 1) ? (let _c = (bslice_copy_n(dst, 0, src, 0, slen) + (nwrc_g_scr(g) & 0)) in let _z = bslice_wr_b(dst + (_c & 0), slen, 0) in slen + ((_c + _z) & 0)) :
   (let bs = w22_gs_native_wp_repair_core_pure_11c496_rd64le(fr, 40) in
    let ind = g_work(g) + 4096 in
    let _i0 = bslice_wr_b(ind, 0, 32) in let _i1 = bslice_wr_b(ind + (_i0 & 0), 1, 32) in let _i2 = bslice_wr_b(ind + (_i1 & 0), 2, 0) in
    let sr = iterate(scan_inj_pos_step, 128, w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(nwrc_g_scr(g) + 3712, 0, 0), 8, g + ((_i0 + _i1 + _i2) & 0)), 16, p), 24, bs), 32, bs), 40, 0), 48, 2)) in
    let ip = w22_gs_native_wp_repair_core_pure_11c496_rd64le(sr, 32) in let is_ml = w22_gs_native_wp_repair_core_pure_11c496_rd64le(sr, 40) in let il = w22_gs_native_wp_repair_core_pure_11c496_rd64le(sr, 48) in
    let op_p = nwrc_g_scr(g) + 3976 in
    let _c1 = (ip > 0) ? (bslice_copy_n(dst, 0, src, 0, ip) + (nwrc_g_scr(g) & 0)) : 0 in
    let _o0 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(op_p, 0, ip + (_c1 & 0)) in
    let _eg = iterate(inj_emit_guards_step, g_cnt, w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(nwrc_g_scr(g) + 3712, 0, 0), 8, g_cnt), 16, g + ((_c1 + _o0) & 0)), 24, dst), 32, op_p), 40, is_ml), 48, il)) in
    let out_pos = w22_gs_native_wp_repair_core_pure_11c496_rd64le(op_p + (_eg & 0), 0) in
    let rem = slen - ip in
    let _c2 = (rem > 0 && out_pos + rem < 65536) ? (bslice_copy_n(dst + out_pos, 0, src + ip, 0, rem) + (nwrc_g_scr(g) & 0)) : 0 in
    let final_p = (rem > 0 && out_pos + rem < 65536) ? (out_pos + rem) : out_pos in
    let _z = bslice_wr_b(dst + (_c2 & 0), final_p, 0) in
    final_p + ((_c2 + _z) & 0)));

// ---------- run_wp_repair ----------
/// Initialize one inner effect-tracking table slot.
/// Args: st, _k.
/// Returns: int result.
fn init_eff_inner_step(st:int, _k:int) -> int =
  let j = w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 0) in let rc = w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 8) in
  (j >= rc) ? st :
  (let g = w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 16) in let i = w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 24) in
   let _w = w22_gs_native_wp_repair_core_pure_11c496_wr64le(g_eff_reqs(g) + i * 256, j * 8, w22_gs_native_wp_repair_core_pure_11c496_rd64le(fn_p(g, i), 1272 + j * 8)) in
   w22_gs_native_wp_repair_core_pure_11c496_wr64le(st, 0, j + 1) + (_w & 0));
/// Initialize one function effect-tracking entry.
/// Args: st, _k.
/// Returns: int result.
fn init_eff_step(st:int, _k:int) -> int =
  let i = w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 0) in let g = w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 8) in
  (i >= g_fn_cnt(g)) ? st :
  (let rc = w22_gs_native_wp_repair_core_pure_11c496_rd64le(fn_p(g, i), 96) in
   let _w = w22_gs_native_wp_repair_core_pure_11c496_wr64le(g_eff_req_cnt(g), i * 8, rc) in
   let _in = (rc > 0) ? iterate(init_eff_inner_step, rc, w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(nwrc_g_scr(g) + 3712, 0, 0), 8, rc), 16, g + (_w & 0)), 24, i)) : 0 in
   w22_gs_native_wp_repair_core_pure_11c496_wr64le(st, 0, i + 1) + ((_w + _in) & 0));
/// Execute one topological synthesis step for guard propagation.
/// Returns: int result.
fn syn_topo_step(st:int, _k:int) -> int =
  let ti = w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 0) in let g = w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 8) in
  (ti >= g_topo_cnt(g)) ? st :
  (let add = synthesize_for_fn(g, w22_gs_native_wp_repair_core_pure_11c496_rd64le(g_topo_ord(g), ti * 8), w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 16)) in
   w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(st, 0, ti + 1), 24, w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 24) + add));
/// Collect one guard index belonging to the active function.
/// Args: st, _k.
fn gather_gidxs_step(st:int, _k:int) -> int =
  let gi = w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 0) in let g = w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 8) in let fi = w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 16) in
  (gi >= g_guard_cnt(g)) ? st :
  (let ge = gd_p(g, gi) in
   let _w = (w22_gs_native_wp_repair_core_pure_11c496_rd64le(ge, 40) != 0 && w22_gs_native_wp_repair_core_pure_11c496_rd64le(ge, 0) == fi) ? (
     let gc = w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 24) in
     let _x = w22_gs_native_wp_repair_core_pure_11c496_wr64le(g_work(g) + 5952, gc * 8, gi) in
     w22_gs_native_wp_repair_core_pure_11c496_wr64le(st, 24, gc + 1) + (_x & 0)) : 0 in
   w22_gs_native_wp_repair_core_pure_11c496_wr64le(st, 0, gi + 1) + (_w & 0));
/// Reconstruct one function definition with updated requires/effect guards.
/// Returns: int result.
fn recon_fn_step(st:int, _k:int) -> int =
  let fi = w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 0) in let g = w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 8) in
  (fi >= g_fn_cnt(g)) ? st :
  (let gg = iterate(gather_gidxs_step, 64, w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(nwrc_g_scr(g) + 3712, 0, 0), 8, g), 16, fi), 24, 0)) in
   let gc = w22_gs_native_wp_repair_core_pure_11c496_rd64le(gg, 24) in
   (gc > 0) ? (
     let cur = w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 16) in let nxt = w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 24) in let clen = w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 32) in
     let nlen = inject_requires_into_fn(g, cur, clen, fn_p(g, fi), gc, nxt) in
     w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(st, 0, fi + 1), 16, nxt), 24, cur), 32, nlen)
   ) : w22_gs_native_wp_repair_core_pure_11c496_wr64le(st, 0, fi + 1));

/// Execute one WP-repair mode pass step.
/// Returns: int result.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn run_mode_step(st:int, _k:int) -> int =
  (w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 0) != 0) ? st :
  (let mi = w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 8) in let nmodes = w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 16) in
   (mi >= nmodes) ? w22_gs_native_wp_repair_core_pure_11c496_wr64le(st, 0, 2) :
   (let g = w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 24) in let req_mode = w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 32) in
    let do_prune = w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 40) in let src = w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 48) in
    let slen = w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 56) in let out_src = w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 64) in
    let m = (req_mode == 0) ? ((mi == 0) ? 1 : ((mi == 1) ? 2 : 3)) : req_mode in
    let _g0 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(g, 128, 0) in let _p0 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(g, 144, 0) in
    let _ie = iterate(init_eff_step, 64, w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(nwrc_g_scr(g) + 3904, 0, 0), 8, g + ((_g0 + _p0) & 0))) in
    let sr = iterate(syn_topo_step, 64, w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(nwrc_g_scr(g) + 3904, 0, 0), 8, g + (_ie & 0)), 16, m), 24, 0)) in
    let total_added = w22_gs_native_wp_repair_core_pure_11c496_rd64le(sr, 24) in
    (total_added > 0) ? (
      let _mu = w22_gs_native_wp_repair_core_pure_11c496_wr64le(g, 248, m) in
      let _pr = (do_prune != 0 && g_guard_cnt(g + (_mu & 0)) > 1) ? prune_guards_backward(g) : 0 in
      let cur_len0 = (slen < 65536) ? slen : 65535 in
      let _cp = (bslice_copy_n(g_work_a(g), 0, src, 0, cur_len0) + (nwrc_g_scr(g) + (_pr & 0) & 0)) in
      let _z0 = bslice_wr_b(g_work_a(g) + (_cp & 0), cur_len0, 0) in
      let rf = iterate(recon_fn_step, 64, w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(nwrc_g_scr(g) + 3904, 0, 0), 8, g + ((_cp + _z0) & 0)), 16, g_work_a(g)), 24, g_work_b(g)), 32, cur_len0)) in
      let flen = w22_gs_native_wp_repair_core_pure_11c496_rd64le(rf, 32) in
      let cfl = (flen >= 65536) ? 65535 : flen in
      let _co = (bslice_copy_n(out_src, 0, w22_gs_native_wp_repair_core_pure_11c496_rd64le(rf, 16), 0, cfl) + (nwrc_g_scr(g) & 0)) in
      let _zo = bslice_wr_b(out_src + (_co & 0), cfl, 0) in
      w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(st, 0, 1), 72, cfl) + ((_co + _zo) & 0)
    ) : w22_gs_native_wp_repair_core_pure_11c496_wr64le(st, 8, mi + 1)));

/// Execute the weakest-precondition repair pipeline over the loaded source.
/// Returns: int result.
/// Effect/Safety: performs I/O or syscall operations; caller must validate inputs and handle error codes.
fn run_wp_repair(g:int, src:int, slen:int, req_mode:int, do_prune:int, out_src:int) -> int =
  let _g0 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(g, 128, 0) in let _p0 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(g, 144, 0) in let _m0 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(g, 248, 1) in
  (parse_program(g + ((_g0 + _p0 + _m0) & 0), src, slen) == 0) ? 0 :
  (let _bt = build_topo_order(g) in
   let nmodes = (req_mode == 0) ? 3 : 1 in
   let st = nwrc_g_scr(g) + 4000 in
   let _w0 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(st, 0, 0) in let _w1 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(st, 8, 0) in
   let _w2 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(st, 16, nmodes) in let _w3 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(st, 24, g + (_bt & 0)) in
   let _w4 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(st, 32, req_mode) in let _w5 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(st, 40, do_prune) in
   let _w6 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(st, 48, src) in let _w7 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(st, 56, slen) in
   let _w8 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(st, 64, out_src) in let _w9 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(st, 72, 0) in
   let rf = iterate(run_mode_step, 4, st + ((_w0 + _w1 + _w2 + _w3 + _w4 + _w5 + _w6 + _w7 + _w8 + _w9) & 0)) in
   w22_gs_native_wp_repair_core_pure_11c496_rd64le(rf, 72));

// ---------- Built-in Selftest (6/6) ----------
/// Search one guard table slot during self-test verification.
/// Returns: int result.
fn st_find_guard_step(st:int, _k:int) -> int =
  (w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 0) != 0) ? st :
  (let i = w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 8) in let g = w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 16) in
   (i >= g_guard_cnt(g)) ? w22_gs_native_wp_repair_core_pure_11c496_wr64le(st, 0, 2) :
   (let ge = gd_p(g, i) in
    (w22_gs_native_wp_repair_core_pure_11c496_rd64le(ge, 40) != 0 && str_eq_lit(ge + 112, w22_gs_native_wp_repair_core_pure_11c496_rd64le(ge, 16), w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 24), w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 32), nwrc_g_scr(g) + 2048) != 0) ?
      w22_gs_native_wp_repair_core_pure_11c496_wr64le(st, 0, 1) : w22_gs_native_wp_repair_core_pure_11c496_wr64le(st, 8, i + 1)));
/// Check whether the self-test target function has an active synthesized guard.
/// Returns: int result.
fn st_has_active_guard(g:int, lit:int, ll:int) -> int =
  (w22_gs_native_wp_repair_core_pure_11c496_rd64le(iterate(st_find_guard_step, 65, w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(nwrc_g_scr(g) + 3328, 0, 0), 8, 0), 16, g), 24, lit), 32, ll)), 0) == 1) ? 1 : 0;

/// Run built-in WP-repair self-test checks and verify expected guard mutations.
/// Returns: int result.
effect(write, fs_ro, mmap)
fn nwr_run_selftest(g:int) -> int =
  let os = g_out_src(g) in
  let l1 = run_wp_repair(g, (nwrc_g_sp(g) + 1144), 95, 1, 1, os) in
  let p1 = (l1 > 0 && g_guard_cnt(g) >= 2) ? 1 : 0 in
  let l2 = run_wp_repair(g, (nwrc_g_sp(g) + 1240), 49, 2, 1, os) in
  let p2 = (l2 > 0 && st_has_active_guard(g, (nwrc_g_sp(g) + 1296), 6) != 0) ? 1 : 0 in
  let l3 = run_wp_repair(g, (nwrc_g_sp(g) + 1304), 66, 2, 1, os) in
  let p3 = (l3 > 0 && g_guard_cnt(g) >= 1) ? 1 : 0 in
  let l4 = run_wp_repair(g, (nwrc_g_sp(g) + 1376), 114, 1, 1, os) in
  let p4 = (l4 > 0 && st_has_active_guard(g, (nwrc_g_sp(g) + 1496), 7) != 0) ? 1 : 0 in
  let l5 = run_wp_repair(g, (nwrc_g_sp(g) + 1504), 127, 1, 1, os) in
  let p5 = (l5 > 0 && g_pruned_cnt(g) >= 1) ? 1 : 0 in
  let l6 = run_wp_repair(g, (nwrc_g_sp(g) + 1632), 27, 0, 1, os) in
  let p6 = (l6 == 0 && g_parse_err(g) != 0) ? 1 : 0 in
  let pass = p1 + p2 + p3 + p4 + p5 + p6 in
  let _r0 = nwrc18_out_reset(g) in
  let _a1 = nwrc_out_put(g + (_r0 & 0), (nwrc_g_sp(g) + 1104), 23) in
  let _a2 = nwrc_out_put_i64(g + (_a1 & 0), pass) in
  let _a3 = nwrc_out_put(g + (_a2 & 0), (nwrc_g_sp(g) + 1128), 8) in
  let _w = nwrc18_w_all(1, nwrc18_g_out(g) + (_a3 & 0), nwrc_g_opos(g), nwrc_g_scr(g)) in
  ((pass == 6) ? 0 : 1) + (_w & 0);

// ---------- JSON Output Emitter ----------
/// Emit one injected-guard JSON entry.
/// Args: st, _k.
/// Returns: int result.
fn emit_inj_step(st:int, _k:int) -> int =
  let i = w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 0) in let g = w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 8) in
  (i >= g_guard_cnt(g)) ? st :
  (let ge = gd_p(g, i) in
   (w22_gs_native_wp_repair_core_pure_11c496_rd64le(ge, 40) == 0) ? w22_gs_native_wp_repair_core_pure_11c496_wr64le(st, 0, i + 1) :
   (let first = w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 16) in
    let _cm = (first == 0) ? nwrc_out_putc(g, 44) : 0 in
    let _ob = nwrc_out_putc(g + (_cm & 0), 123) in
    let _f1 = json_kv_str(g + (_ob & 0), (nwrc_g_sp(g) + 856), 8, ge + 48, w22_gs_native_wp_repair_core_pure_11c496_rd64le(ge, 8), 0) in
    let _f2 = json_kv_str(g + (_f1 & 0), (nwrc_g_sp(g) + 872), 5, ge + 112, w22_gs_native_wp_repair_core_pure_11c496_rd64le(ge, 16), 1) in
    let _f3 = json_kv_str(g + (_f2 & 0), (nwrc_g_sp(g) + 880), 6, ge + 496, w22_gs_native_wp_repair_core_pure_11c496_rd64le(ge, 24), 1) in
    let _cb = nwrc_out_putc(g + (_f3 & 0), 125) in
    w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(st, 0, i + 1), 16, 0) + (_cb & 0)));

/// Emit one pruned-guard JSON entry.
/// Args: st, _k.
/// Returns: int result.
fn emit_pru_step(st:int, _k:int) -> int =
  let i = w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 0) in let g = w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 8) in
  (i >= g_pruned_cnt(g)) ? st :
  (let ge = pr_p(g, i) in
   let _cm = (i > 0) ? nwrc_out_putc(g, 44) : 0 in
   let _ob = nwrc_out_putc(g + (_cm & 0), 123) in
   let _f1 = json_kv_str(g + (_ob & 0), (nwrc_g_sp(g) + 856), 8, ge + 48, w22_gs_native_wp_repair_core_pure_11c496_rd64le(ge, 8), 0) in
   let _f2 = json_kv_str(g + (_f1 & 0), (nwrc_g_sp(g) + 872), 5, ge + 112, w22_gs_native_wp_repair_core_pure_11c496_rd64le(ge, 16), 1) in
   let _f3 = json_kv_str(g + (_f2 & 0), (nwrc_g_sp(g) + 880), 6, ge + 496, w22_gs_native_wp_repair_core_pure_11c496_rd64le(ge, 24), 1) in
   let _cb = nwrc_out_putc(g + (_f3 & 0), 125) in
   w22_gs_native_wp_repair_core_pure_11c496_wr64le(st, 0, i + 1) + (_cb & 0));

/// Emit the structured JSON summary of injected and pruned guards.
/// Returns: int result.
effect(write, fs_ro, mmap)
fn emit_json_output(g:int, nbytes:int, rlen:int, elapsed_us:int) -> int =
  let hdata = (rlen > 0) ? g_out_src(g) : g_src_in(g) in
  let hlen = (rlen > 0) ? rlen : nbytes in
  let _sh = nwrc_sha256_hex(hdata, hlen, g_hex(g), g_sha(g), nwrc_g_scr(g)) in
  let _r0 = nwrc18_out_reset(g + (_sh & 0)) in
  let _ob = nwrc_out_putc(g + (_r0 & 0), 123) in
  let _k1 = json_kv_str(g + (_ob & 0), (nwrc_g_sp(g) + 592), 6, (nwrc_g_sp(g) + 600), 27, 0) in
  let st_p = (rlen > 0) ? (nwrc_g_sp(g) + 640) : ((g_parse_err(g) != 0) ? (nwrc_g_sp(g) + 656) : (nwrc_g_sp(g) + 672)) in
  let st_l = (rlen > 0) ? 8 : ((g_parse_err(g) != 0) ? 11 : 10) in
  let _k2 = json_kv_str(g + (_k1 & 0), (nwrc_g_sp(g) + 632), 6, st_p, st_l, 1) in
  let _k3 = json_kv_str(g + (_k2 & 0), (nwrc_g_sp(g) + 688), 8, (nwrc_g_sp(g) + 704), 30, 1) in
  let _k4 = (rlen > 0) ? (
    let mu = g_mode_used(g) in
    let mp = (mu == 1) ? (nwrc_g_sp(g) + 472) : ((mu == 2) ? (nwrc_g_sp(g) + 512) : (nwrc_g_sp(g) + 552)) in
    let ml = (mu == 1) ? 38 : ((mu == 2) ? 37 : 36) in
    json_kv_str(g + (_k3 & 0), (nwrc_g_sp(g) + 736), 6, mp, ml, 1)) : 0 in
  let _k5 = json_kv_str(g + ((_k3 + _k4) & 0), (nwrc_g_sp(g) + 744), 12, g_hex(g), 64, 1) in
  let _k6 = json_kv_i64(g + (_k5 & 0), (nwrc_g_sp(g) + 760), 9, elapsed_us, 1) in
  let _k7 = json_kv_i64(g + (_k6 & 0), (nwrc_g_sp(g) + 776), 15, g_fn_cnt(g), 1) in
  let _ip = nwrc_out_put(g + (_k7 & 0), (nwrc_g_sp(g) + 792), 19) in
  let _ig = iterate(emit_inj_step, 64, w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(nwrc_g_scr(g) + 3904, 0, 0), 8, g + (_ip & 0)), 16, 1)) in
  let _ic = nwrc_out_putc(g + (_ig & 0), 93) in
  let _pp = nwrc_out_put(g + (_ic & 0), (nwrc_g_sp(g) + 816), 17) in
  let _pg = iterate(emit_pru_step, 64, w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(nwrc_g_scr(g) + 3904, 0, 0), 8, g + (_pp & 0))) in
  let _pc = nwrc_out_putc(g + (_pg & 0), 93) in
  let _sp = (rlen > 0) ? (let _a = nwrc_out_put(g + (_pc & 0), (nwrc_g_sp(g) + 840), 10) in nwrc_json_emit_str(g + (_a & 0), g_out_src(g), rlen)) : 0 in
  let _cl = nwrc_out_putc(g + ((_pc + _sp) & 0), 125) in
  let _nl = nwrc_out_putc(g + (_cl & 0), 10) in
  let _w = nwrc18_w_all(1, nwrc18_g_out(g) + (_nl & 0), nwrc_g_opos(g), nwrc_g_scr(g)) in
  ((rlen > 0) ? 0 : ((g_parse_err(g) != 0) ? 2 : 1)) + (_w & 0);

// ---------- CLI Arg Parser & main ----------
// State in scr+3584: [i, argc, req_mode, do_prune, emit_source, path, status(0=ok,1=selftest,2=err3), g]
/// Parse one CLI argument token into the WP-repair runtime configuration.
/// Returns: int result.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn nwrc18_parse_args_step(st:int, _k:int) -> int =
  (w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 48) != 0) ? st :
  (let i = w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 0) in let argc = w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 8) in
   (i >= argc) ? st :
   (let g = w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 56) in let scr = nwrc_g_scr(g) in
    let a = cli_argv_ptr(i) in
    (nwrc_cstr_eq_lit(a, (nwrc_g_sp(g) + 0), 10, scr) != 0) ? w22_gs_native_wp_repair_core_pure_11c496_wr64le(st, 48, 1) :
    (nwrc_cstr_eq_lit(a, (nwrc_g_sp(g) + 32), 10, scr) != 0) ? w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(st, 24, 0), 0, i + 1) :
    (nwrc_cstr_eq_lit(a, (nwrc_g_sp(g) + 48), 13, scr) != 0) ? w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(st, 32, 1), 0, i + 1) :
    (nwrc_cstr_eq_lit(a, (nwrc_g_sp(g) + 64), 6, scr) != 0) ? w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(st, 32, 0), 0, i + 1) :
    (nwrc_cstr_eq_lit(a, (nwrc_g_sp(g) + 16), 6, scr) != 0) ? (
      (i + 1 >= argc) ? w22_gs_native_wp_repair_core_pure_11c496_wr64le(st, 48, 2) :
      (let m = cli_argv_ptr(i + 1) in
       (nwrc_cstr_eq_lit(m, (nwrc_g_sp(g) + 72), 4, scr) != 0) ? w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(st, 16, 0), 0, i + 2) :
       (nwrc_cstr_eq_lit(m, (nwrc_g_sp(g) + 80), 6, scr) != 0) ? w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(st, 16, 1), 0, i + 2) :
       (nwrc_cstr_eq_lit(m, (nwrc_g_sp(g) + 88), 7, scr) != 0) ? w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(st, 16, 2), 0, i + 2) :
       (nwrc_cstr_eq_lit(m, (nwrc_g_sp(g) + 96), 4, scr) != 0) ? w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(st, 16, 3), 0, i + 2) :
       w22_gs_native_wp_repair_core_pure_11c496_wr64le(st, 48, 2))) :
    (nwrc_cstr_eq_lit(a, (nwrc_g_sp(g) + 24), 4, scr) != 0) ? (
      (i + 1 >= argc) ? w22_gs_native_wp_repair_core_pure_11c496_wr64le(st, 48, 2) :
      (let fn_a = cli_argv_ptr(i + 1) in
       let fc = g_filter_cnt(g) in
       let _cp = (fc < 64) ? (
         let _c = copy_str_clamp(g_filters(g) + fc * 64, 64, fn_a, bslice_cstr_len(fn_a, 64), 0, scr) in
         w22_gs_native_wp_repair_core_pure_11c496_wr64le(g, 160, fc + 1) + (_c & 0)) : 0 in
       w22_gs_native_wp_repair_core_pure_11c496_wr64le(st, 0, i + 2) + (_cp & 0))) :
    ((bslice_ub(a, 0) == 45) ? w22_gs_native_wp_repair_core_pure_11c496_wr64le(st, 48, 3) :
     ((w22_gs_native_wp_repair_core_pure_11c496_rd64le(st, 40) != 0) ? w22_gs_native_wp_repair_core_pure_11c496_wr64le(st, 48, 2) :
      w22_gs_native_wp_repair_core_pure_11c496_wr64le(w22_gs_native_wp_repair_core_pure_11c496_wr64le(st, 40, a), 0, i + 1)))));

/// Initialize the first global WP-repair arena/table region.
/// Returns: int result.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn init_g_a(g:int, mem:int) -> int =
  let _g00 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(g, 0, mem) in
  let _g01 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(g, 8, mem + 66048) in
  let _g02 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(g, 16, mem + 132096) in
  let _g03 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(g, 24, mem + 198144) in
  let _g04 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(g, 32, mem + 264192) in
  let _g05 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(g, 40, 0) in
  let _g06 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(g, 48, mem + 395264) in
  let _g07 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(g, 56, 0) in
  let _g08 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(g, 64, mem + 460800) in
  let _g09 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(g, 72, mem + 477184) in
  let _g10 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(g, 80, 0) in
  let _g11 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(g, 88, mem + 1263616) in
  let _g12 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(g, 96, 0) in
  let _g13 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(g, 104, mem + 1378304) in
  let _g14 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(g, 112, 0) in
  let _g15 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(g, 120, mem + 1396736) in
  let _g16 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(g, 128, 0) in
  let _g17 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(g, 136, mem + 1437696) in
  let _g18 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(g, 144, 0) in
  let _g19 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(g, 152, mem + 1478656) in
  0 + ((_g00 + _g01 + _g02 + _g03 + _g04 + _g05 + _g06 + _g07 + _g08 + _g09 + _g10 + _g11 + _g12 + _g13 + _g14 + _g15 + _g16 + _g17 + _g18 + _g19) & 0);

/// Initialize the second global WP-repair arena/table region.
/// Returns: int result.
/// Effect/Safety: performs I/O or syscall operations; caller must validate inputs and handle error codes.
fn init_g_b(g:int, mem:int) -> int =
  let _g20 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(g, 160, 0) in
  let _g21 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(g, 168, mem + 1482752) in
  let _g22 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(g, 176, 0) in
  let _g23 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(g, 184, mem + 1483264) in
  let _g24 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(g, 192, mem + 1483776) in
  let _g25 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(g, 200, mem + 1500160) in
  let _g26 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(g, 208, mem + 1500672) in
  let _g27 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(g, 216, mem + 1525248) in
  let _g28 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(g, 224, 0) in
  let _g29 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(g, 232, mem + 1525760) in
  let _g30 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(g, 240, 0) in
  let _g31 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(g, 248, 1) in
  let _g32 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(g, 256, mem + 1530624) in
  let _g33 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(g, 264, mem + 1536192) in
  let _g34 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(g, 272, mem + 1798336) in
  let _g35 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(g, 280, mem + 1534720) in
  let _g36 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(g, 288, mem + 1535744) in
  let _g37 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(g, 296, mem + 1535872) in
  let _g38 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(g, 304, mem + 1536128) in
  let _g39 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(g, 312, mem + 1536160) in
  0 + ((_g20 + _g21 + _g22 + _g23 + _g24 + _g25 + _g26 + _g27 + _g28 + _g29 + _g30 + _g31 + _g32 + _g33 + _g34 + _g35 + _g36 + _g37 + _g38 + _g39) & 0);

/// Native WP-repair core CLI entrypoint initializing buffers, parsing flags, and running repair/selftest.
/// Returns: int result.
effect(mmap, openat, read, write, close, fstat, clock_gettime, exit_group)
fn main() -> int =
  let mem = nwr_fx_mmap(2097152) in
  let g = mem + 1530112 in
  let _ga = init_g_a(g, mem) in
  let _gb = init_g_b(g + (_ga & 0), mem) in
  let _is = nwrc18_init_strings(nwrc_g_sp(g + ((_ga + _gb) & 0))) in
  let argc = cli_argc() + (_is & 0) in
  (argc < 2) ? (
    let _w = nwrc18_w_all(2, (nwrc_g_sp(g) + 888), 136, nwrc_g_scr(g)) in
    sys_exit(3 + (_w & 0))) :
  (let ast = nwrc_g_scr(g) + 3584 in
   let _a0 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(ast, 0, 1) in let _a1 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(ast, 8, argc) in
   let _a2 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(ast, 16, 0) in let _a3 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(ast, 24, 1) in
   let _a4 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(ast, 32, 0) in let _a5 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(ast, 40, 0) in
   let _a6 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(ast, 48, 0) in let _a7 = w22_gs_native_wp_repair_core_pure_11c496_wr64le(ast, 56, g) in
   let af = iterate(nwrc18_parse_args_step, argc, ast + ((_a0 + _a1 + _a2 + _a3 + _a4 + _a5 + _a6 + _a7) & 0)) in
   let status = w22_gs_native_wp_repair_core_pure_11c496_rd64le(af, 48) in
   (status == 1) ? sys_exit(nwr_run_selftest(g)) :
   (status == 3) ? (let _w = nwrc18_w_all(2, (nwrc_g_sp(g) + 1032), 20, nwrc_g_scr(g)) in sys_exit(3 + (_w & 0))) :
   ((status == 2 || w22_gs_native_wp_repair_core_pure_11c496_rd64le(af, 40) == 0) ? sys_exit(3) :
    (let path = w22_gs_native_wp_repair_core_pure_11c496_rd64le(af, 40) in
     let req_mode = w22_gs_native_wp_repair_core_pure_11c496_rd64le(af, 16) in
     let do_prune = w22_gs_native_wp_repair_core_pure_11c496_rd64le(af, 24) in
     let emit_source = w22_gs_native_wp_repair_core_pure_11c496_rd64le(af, 32) in
     let len_p = nwrc_g_scr(g) + 3968 in
     let nb = nwrc18_read_file_nofollow(path, g_src_in(g), g_stat(g), len_p, nwrc_g_scr(g)) in
     (nb < 0) ? (let _w = nwrc18_w_all(2, (nwrc_g_sp(g) + 1056), 47, nwrc_g_scr(g)) in sys_exit(4 + (_w & 0))) :
     (let _ct0 = nwr_fx_clock_gettime(1, g_t0(g)) in
      let rlen = run_wp_repair(g + (_ct0 & 0), g_src_in(g), nb, req_mode, do_prune, g_out_src(g)) in
      let _ct1 = nwr_fx_clock_gettime(1, g_t1(g) + (rlen & 0)) in
      let dt = (w22_gs_native_wp_repair_core_pure_11c496_rd64le(g_t1(g) + (_ct1 & 0), 0) - w22_gs_native_wp_repair_core_pure_11c496_rd64le(g_t0(g), 0)) * 1000000 + (w22_gs_native_wp_repair_core_pure_11c496_rd64le(g_t1(g), 8) - w22_gs_native_wp_repair_core_pure_11c496_rd64le(g_t0(g), 8)) / 1000 in
      let elapsed_us = (dt < 0) ? 0 : dt in
      (emit_source != 0) ? (
        (rlen == 0) ? sys_exit((g_parse_err(g) != 0) ? 2 : 1) :
        (let _w = nwrc18_w_all(1, g_out_src(g), rlen, nwrc_g_scr(g)) in sys_exit(0 + (_w & 0)))) :
      sys_exit(emit_json_output(g, nb, rlen, elapsed_us))))));
