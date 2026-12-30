// Module: tools/gs-typed-ir/gs_surface_decl_env.gs
// Role: Shared surface declaration environment for ordinary call lowering & non-emitted body proof.
// Returns: Zero/positive registry indices or lengths on success; non-zero error status on resolution fault.
// Effects: Mutates only the bridge-owned zeroed 4 MiB arena after import resolution; no backend emit.
// Safety: Bounded merged-source reads using p2 state slot 24 byte length; hygienic typed formal slots.
// Invariants: Zero libc, no root optimization or extra runtime behavior, fn params <= 6, iterate() nargs <= 6.
import "std/slice.gs"
// Surface declaration environment shared by ordinary call lowering and
// non-emitted body proof. The bridge owns the 4 MiB arena and invokes this
// module only after resolving source imports. It owns the declaration
// registry, flat nominal signature resolution, hygienic typed formals,
// source emission, and helper call-frame entry/return state. No backend,
// root optimization, executable proof, or additional runtime behavior.
//
// Caller contract: provide the bridge's zeroed 4 MiB arena, a bounded
// merged source at o_merged(), its byte length at p2 state slot 24,
// and original module spans for duplicate-definition diagnostics.
// p2_collect_declarations(m) registers signatures and writes the type
// prelude at the source buffer; slot 64 is its end. It returns the
// established pass-2 status. p2_reset_expansion(m,prefix) starts a new
// root while retaining that registry. Formal proof witnesses and real
// call frames share the same exact generation-scoped binding registry.

/// Surface-to-TIR bridge helper: o st.
fn w28_sttb_o_st() -> int = 802816;

/// Return module spans in merged source (64 * 16B: [start,end), one per module).
fn o_mod_spans() -> int = 3580928;

/// Surface-to-TIR bridge helper: ub.
effect(mmap) fn w28_sttb_ub(p:int, o:int) -> int = buf_byte(p, o) & 255;

/// Surface-to-TIR bridge helper: sb.
effect(mmap) fn w28_sttb_sb(p:int, o:int, v:int) -> int = buf_set_byte(p, o, v & 255) & 0;

/// Surface-to-TIR bridge helper: p64.
effect(mmap) fn w28_sttb_p64(p:int, o:int, v:int) -> int = buf_set_u64(p, o, v) & 0;

// === Output Buffer Writers ===
/// Copy one byte step from source buffer to destination buffer.
effect(mmap) fn sttb_cp_s(acc:int, i:int, dst:int, src:int) -> int = (buf_set_byte(dst, i, buf_byte(src, i) & 255) & 0) + acc;

/// Copy n bytes from src[soff..] into dst[doff..].
effect(mmap) fn sttb_copy_n(dst:int, doff:int, src:int, soff:int, n:int) -> int = (n <= 0) ? 0 : iterate(sttb_cp_s, n, 0, dst + doff, src + soff);

// === Hashing ===
/// Surface-to-TIR bridge internal helper: fnv byte.
effect(mmap) fn fnv_byte(h:int, b:int) -> int = (h ^ (b & 255)) * 1099511628211;

/// Surface-to-TIR bridge internal helper: hash slice s.
effect(mmap) fn hash_slice_s(h:int, i:int, args:int) -> int =
  fnv_byte(h, w28_sttb_ub(buf_u64(args, 0), i));

/// Surface-to-TIR bridge helper: hash slice.
effect(mmap) fn w28_sttb_hash_slice(m:int, ptr:int, len:int) -> int =
  let _0 = w28_sttb_p64(m + w28_sttb_o_st() + 4160, 0, ptr) in
  iterate(hash_slice_s, len, 1469598103934665603 + (_0 & 0), m + w28_sttb_o_st() + 4160);

// === Keyword checks (length + bytes) ===
/// Surface-to-TIR bridge helper: is kw fn.
effect(mmap) fn w28_sttb_is_kw_fn(p:int, l:int) -> int = (l == 2 && w28_sttb_ub(p, 0) == 102 && w28_sttb_ub(p, 1) == 110) ? 1 : 0;

/// Predicate helper checking kw if.
effect(mmap) fn is_kw_if(p:int, l:int) -> int = (l == 2 && w28_sttb_ub(p, 0) == 105 && w28_sttb_ub(p, 1) == 102) ? 1 : 0;

/// Predicate helper checking kw for.
effect(mmap) fn is_kw_for(p:int, l:int) -> int = (l == 3 && w28_sttb_ub(p, 0) == 102 && w28_sttb_ub(p, 1) == 111 && w28_sttb_ub(p, 2) == 114) ? 1 : 0;

/// Predicate helper checking kw int.
effect(mmap) fn is_kw_int(p:int, l:int) -> int = (l == 3 && w28_sttb_ub(p, 0) == 105 && w28_sttb_ub(p, 1) == 110 && w28_sttb_ub(p, 2) == 116) ? 1 : 0;

/// Predicate helper checking kw i64.
effect(mmap) fn is_kw_i64(p:int, l:int) -> int = (l == 3 && w28_sttb_ub(p, 0) == 105 && w28_sttb_ub(p, 1) == 54 && w28_sttb_ub(p, 2) == 52) ? 1 : 0;

/// Predicate helper checking kw f32.
effect(mmap) fn is_kw_f32(p:int, l:int) -> int = (l == 3 && w28_sttb_ub(p, 0) == 102 && w28_sttb_ub(p, 1) == 51 && w28_sttb_ub(p, 2) == 50) ? 1 : 0;

/// Predicate helper checking kw f32 add.
effect(mmap) fn is_kw_f32_add(p:int, l:int) -> int = (l == 7 && w28_sttb_ub(p, 0) == 102 && w28_sttb_ub(p, 1) == 51 && w28_sttb_ub(p, 2) == 50 && w28_sttb_ub(p, 3) == 95 && w28_sttb_ub(p, 4) == 97 && w28_sttb_ub(p, 5) == 100 && w28_sttb_ub(p, 6) == 100) ? 1 : 0;

/// Predicate helper checking kw f32 sub.
effect(mmap) fn is_kw_f32_sub(p:int, l:int) -> int = (l == 7 && w28_sttb_ub(p, 0) == 102 && w28_sttb_ub(p, 1) == 51 && w28_sttb_ub(p, 2) == 50 && w28_sttb_ub(p, 3) == 95 && w28_sttb_ub(p, 4) == 115 && w28_sttb_ub(p, 5) == 117 && w28_sttb_ub(p, 6) == 98) ? 1 : 0;

/// Predicate helper checking kw f32 mul.
effect(mmap) fn is_kw_f32_mul(p:int, l:int) -> int = (l == 7 && w28_sttb_ub(p, 0) == 102 && w28_sttb_ub(p, 1) == 51 && w28_sttb_ub(p, 2) == 50 && w28_sttb_ub(p, 3) == 95 && w28_sttb_ub(p, 4) == 109 && w28_sttb_ub(p, 5) == 117 && w28_sttb_ub(p, 6) == 108) ? 1 : 0;

/// Predicate helper checking kw f32 div.
effect(mmap) fn is_kw_f32_div(p:int, l:int) -> int = (l == 7 && w28_sttb_ub(p, 0) == 102 && w28_sttb_ub(p, 1) == 51 && w28_sttb_ub(p, 2) == 50 && w28_sttb_ub(p, 3) == 95 && w28_sttb_ub(p, 4) == 100 && w28_sttb_ub(p, 5) == 105 && w28_sttb_ub(p, 6) == 118) ? 1 : 0;

/// Predicate helper checking kw f32 bits.
effect(mmap) fn is_kw_f32_bits(p:int, l:int) -> int = (l == 8 && buf_u64(p, 0) == 8319390282884985702) ? 1 : 0;

/// Predicate helper checking kw f32 from i64.
effect(mmap) fn is_kw_f32_from_i64(p:int, l:int) -> int = (l == 12 && buf_u64(p, 0) == 7885647256558383974 && w28_sttb_ub(p, 8) == 95 && w28_sttb_ub(p, 9) == 105 && w28_sttb_ub(p, 10) == 54 && w28_sttb_ub(p, 11) == 52) ? 1 : 0;

/// Predicate helper checking kw f32 to i64.
effect(mmap) fn is_kw_f32_to_i64(p:int, l:int) -> int = (l == 10 && buf_u64(p, 0) == 7592910042373960550 && w28_sttb_ub(p, 8) == 54 && w28_sttb_ub(p, 9) == 52) ? 1 : 0;

/// Predicate helper checking kw f32 from bits.
effect(mmap) fn is_kw_f32_from_bits(p:int, l:int) -> int = (l == 13 && buf_u64(p, 0) == 7885647256558383974 && w28_sttb_ub(p, 8) == 95 && w28_sttb_ub(p, 9) == 98 && w28_sttb_ub(p, 10) == 105 && w28_sttb_ub(p, 11) == 116 && w28_sttb_ub(p, 12) == 115) ? 1 : 0;

/// Predicate helper checking kw ptr.
effect(mmap) fn is_kw_ptr(p:int, l:int) -> int = (l == 3 && w28_sttb_ub(p, 0) == 112 && w28_sttb_ub(p, 1) == 116 && w28_sttb_ub(p, 2) == 114) ? 1 : 0;

/// Predicate helper checking kw enum.
effect(mmap) fn is_kw_enum(p:int, l:int) -> int = (l == 4 && w28_sttb_ub(p, 0) == 101 && w28_sttb_ub(p, 1) == 110 && w28_sttb_ub(p, 2) == 117 && w28_sttb_ub(p, 3) == 109) ? 1 : 0;

/// Predicate helper checking kw else.
effect(mmap) fn is_kw_else(p:int, l:int) -> int = (l == 4 && w28_sttb_ub(p, 0) == 101 && w28_sttb_ub(p, 1) == 108 && w28_sttb_ub(p, 2) == 115 && w28_sttb_ub(p, 3) == 101) ? 1 : 0;

/// Predicate helper checking kw slice.
effect(mmap) fn is_kw_slice(p:int, l:int) -> int = (l == 5 && w28_sttb_ub(p, 0) == 115 && w28_sttb_ub(p, 1) == 108 && w28_sttb_ub(p, 2) == 105 && w28_sttb_ub(p, 3) == 99 && w28_sttb_ub(p, 4) == 101) ? 1 : 0;

/// Predicate helper checking kw arena.
effect(mmap) fn is_kw_arena(p:int, l:int) -> int = (l == 5 && w28_sttb_ub(p, 0) == 97 && w28_sttb_ub(p, 1) == 114 && w28_sttb_ub(p, 2) == 101 && w28_sttb_ub(p, 3) == 110 && w28_sttb_ub(p, 4) == 97) ? 1 : 0;

/// Predicate helper checking kw struct.
effect(mmap) fn is_kw_struct(p:int, l:int) -> int = (l == 6 && w28_sttb_ub(p, 0) == 115 && w28_sttb_ub(p, 1) == 116 && w28_sttb_ub(p, 2) == 114 && w28_sttb_ub(p, 3) == 117 && w28_sttb_ub(p, 4) == 99 && w28_sttb_ub(p, 5) == 116) ? 1 : 0;

/// Recognize the contextual bounded capability choice intrinsic.
effect(mmap) fn is_kw_borrow_if(p:int, l:int) -> int =
  (l == 9 && w28_sttb_ub(p, 0) == 98 && w28_sttb_ub(p, 1) == 111 &&
   w28_sttb_ub(p, 2) == 114 && w28_sttb_ub(p, 3) == 114 && w28_sttb_ub(p, 4) == 111 &&
   w28_sttb_ub(p, 5) == 119 && w28_sttb_ub(p, 6) == 95 && w28_sttb_ub(p, 7) == 105 &&
   w28_sttb_ub(p, 8) == 102) ? 1 : 0;

/// Predicate helper checking kw return.
effect(mmap) fn is_kw_return(p:int, l:int) -> int = (l == 6 && w28_sttb_ub(p, 0) == 114 && w28_sttb_ub(p, 1) == 101 && w28_sttb_ub(p, 2) == 116 && w28_sttb_ub(p, 3) == 117 && w28_sttb_ub(p, 4) == 114 && w28_sttb_ub(p, 5) == 110) ? 1 : 0;

/// Predicate helper checking kw while bounded.
effect(mmap) fn is_kw_while_bounded(p:int, l:int) -> int =
  (l == 13 && buf_u64(p, 0) == 8026082375142828151 && w28_sttb_ub(p, 8) == 117 && w28_sttb_ub(p, 9) == 110 && w28_sttb_ub(p, 10) == 100 && w28_sttb_ub(p, 11) == 101 && w28_sttb_ub(p, 12) == 100) ? 1 : 0;

// === Lexer ===
/// Surface-to-TIR bridge helper: is ws.
/// Surface-to-TIR bridge helper: is digit.
/// Surface-to-TIR bridge helper: is id0.
/// Surface-to-TIR bridge helper: is id.
fn w28_sttb_is_id(c:int) -> int = (bslice_is_alpha_us(c) != 0 || bslice_is_digit(c) != 0) ? 1 : 0;

/// Return 1 if slice matches a surface language keyword.
effect(mmap) fn is_kw_str(p:int, l:int) -> int = (l == 3 && w28_sttb_ub(p, 0) == 115 && w28_sttb_ub(p, 1) == 116 && w28_sttb_ub(p, 2) == 114) ? 1 : 0;

/// Return arena offset pointer for merged.
fn o_merged() -> int = 1048576;

/// Return arena offset pointer for mpool.
fn o_mpool() -> int = 1572864;

/// Return arena offset pointer for mods.
fn o_mods() -> int = 2621440;

/// Return arena offset pointer for fns.
fn o_fns() -> int = 3000000; // 64 * 576B: up to 16 params per fn

/// Expression-body registry, 65 rows of [kind, name offset, name length].
/// Rows 0..63 belong to helpers, row 64 to main; [3037000,3038560)
/// is between the existing function and enum registries.
fn o_p2_expr_rows() -> int = 3037000;

/// Return the declared body kind and exact name row.
fn p2_expr_row(m:int, fi:int) -> int = m + o_p2_expr_rows() + fi * 24;

/// Pass-2 enum declaration registry, 128 rows of [name hash, name offset, length].
fn o_p2_enums() -> int = 3040000;

/// First variant token spans for nominal return slots, 128 rows of [offset,length].
fn o_p2_enum_first() -> int = 3044000;

/// Structured nominal return proof stack, 64 lexical frames of 48 bytes.
fn o_p2_cfg_stack() -> int = 3047000;

/// Borrowed call frames (16 * 24B): function row, proven formal mask, remaining return leaves.
fn o_p2_borrow_frames() -> int = 3051000;

/// Number of proven syntactic return leaves for each borrowed helper.
fn o_p2_borrow_counts() -> int = 3052000;

/// Return arena offset pointer for cstk.
fn o_cstk() -> int = 2646016;

/// Return arena offset pointer for p2st.
fn o_p2st() -> int = 2670592;

/// Return arena offset pointer for lbuf.
fn o_lbuf() -> int = 2678784;

/// Return arena offset pointer for fslen.
fn o_fslen() -> int = 3100000; // 64 * 128B: slice param len[0..15] per fn

/// Return arena offset pointer for call argument offsets (16 * 8B).
fn o_call_ao() -> int = 3110000;

/// Return arena offset pointer for call argument lengths (16 * 8B).
fn o_call_al() -> int = 3112000;

/// Pass-2 lowering helper: g.
effect(mmap) fn p2_g(m:int, o:int) -> int = buf_u64(m + o_p2st(), o);

/// Pass-2 lowering helper: s.
effect(mmap) fn p2_s(m:int, o:int, v:int) -> int = w28_sttb_p64(m + o_p2st(), o, v);

/// Pass-2 lowering helper: err.
effect(mmap) fn p2_err(m:int, code:int) -> int =
  (p2_g(m, 0) == 0) ? p2_s(m, 0, code) : 0;

// Emit helpers into src_buf (m + 0..262143)
/// Source buffer cursor helper: b.
effect(mmap) fn src_b(m:int, ch:int) -> int =
  let len = p2_g(m, 64) in
  (len >= 262000) ? p2_err(m, 10) :
  (w28_sttb_sb(m, len, ch) + p2_s(m, 64, len + 1)) & 0;

/// Source buffer cursor helper: slice.
effect(mmap) fn src_slice(m:int, src:int, len:int) -> int =
  let cur = p2_g(m, 64) in
  (len <= 0) ? 0 :
  (cur + len >= 262000) ? p2_err(m, 10) :
  (sttb_copy_n(m + cur, 0, src, 0, len) + p2_s(m, 64, cur + len)) & 0;

/// Source buffer cursor helper: b2.
effect(mmap) fn src_b2(m:int, a:int, b:int) -> int = (src_b(m, a) + src_b(m, b)) & 0;

/// Source buffer cursor helper: b3.
effect(mmap) fn src_b3(m:int, a:int, b:int, c:int) -> int = (src_b2(m, a, b) + src_b(m, c)) & 0;

/// Source buffer cursor helper: b4.
effect(mmap) fn src_b4(m:int, a:int, b:int, c:int, d:int) -> int = (src_b2(m, a, b) + src_b2(m, c, d)) & 0;

/// Pass-2 lowering helper: fmt step.
effect(mmap) fn p2_fmt_step(st:int, _i:int, m:int) -> int =
  let v = p2_g(m, 480) in
  let cnt = p2_g(m, 488) in
  (v == 0 && cnt > 0) ? st : (
    let d = v % 10 in
    let _0 = w28_sttb_sb(m + o_p2st() + 512, cnt, 48 + d) in
    let _1 = p2_s(m, 480, v / 10) + p2_s(m, 488, cnt + 1) in
    st + ((_0 + _1) & 0)
  );

/// Pass-2 lowering helper: fmt rev.
effect(mmap) fn p2_fmt_rev(st:int, i:int, m:int) -> int =
  let cnt = p2_g(m, 488) in
  (i >= cnt) ? st : (
    src_b(m, w28_sttb_ub(m + o_p2st() + 512, cnt - 1 - i)) + st
  );

/// Source buffer cursor helper: i64.
effect(mmap) fn src_i64(m:int, val:int) -> int =
  let _0 = p2_s(m, 480, val) + p2_s(m, 488, 0) in
  let _1 = iterate(p2_fmt_step, 24, _0 & 0, m) in
  iterate(p2_fmt_rev, p2_g(m, 488), _1 & 0, m) & 0;

/// Predicate helper checking kw main fn.
effect(mmap) fn is_kw_main_fn(p:int, l:int) -> int =
  (l == 4 && w28_sttb_ub(p, 0) == 109 && w28_sttb_ub(p, 1) == 97 && w28_sttb_ub(p, 2) == 105 && w28_sttb_ub(p, 3) == 110) ? 1 : 0;

// Pass 1/2 lexer on arbitrary buffer (base in +136, pos in +88, end in +96)
/// Pass-2 lowering helper: skip line s.
effect(mmap) fn p2_skip_line_s(st:int, _i:int, m:int) -> int =
  let p = p2_g(m, 88) in
  let e = p2_g(m, 96) in
  (st != 0 || p >= e) ? 1 :
  (w28_sttb_ub(p2_g(m, 136), p) == 10) ? (let _0 = p2_s(m, 88, p + 1) in 1 + _0) :
  (let _0 = p2_s(m, 88, p + 1) in 0 + _0);

/// Pass-2 lowering helper: skip ws s.
effect(mmap) fn p2_skip_ws_s(st:int, _i:int, m:int) -> int =
  let p = p2_g(m, 88) in
  let e = p2_g(m, 96) in
  let b = p2_g(m, 136) in
  (st != 0 || p >= e) ? 1 :
  let c = w28_sttb_ub(b, p) in
  (bslice_is_ws(c) != 0) ? (let _0 = p2_s(m, 88, p + 1) in 0 + _0) :
  (c == 47 && p + 1 < e && w28_sttb_ub(b, p + 1) == 47) ? (
    let _0 = p2_s(m, 88, p + 2) in
    let _1 = iterate(p2_skip_line_s, 4096, _0 & 0, m) in
    0 + (_1 & 0)
  ) : 1;

/// Pass-2 lowering helper: skip ws.
effect(mmap) fn p2_skip_ws(m:int) -> int = iterate(p2_skip_ws_s, 4096, 0, m) & 0;

/// Pass-2 lowering helper: peek.
effect(mmap) fn p2_peek(m:int) -> int =
  let _0 = p2_skip_ws(m) in
  let p = p2_g(m, 88) in
  (p >= p2_g(m, 96)) ? 0 : w28_sttb_ub(p2_g(m, 136), p + (_0 & 0));

/// Pass-2 lowering helper: read id s.
effect(mmap) fn p2_read_id_s(st:int, _i:int, m:int) -> int =
  let p = p2_g(m, 88) in
  (st != 0 || p >= p2_g(m, 96) || w28_sttb_is_id(w28_sttb_ub(p2_g(m, 136), p)) == 0) ? 1 :
  (let _0 = p2_s(m, 88, p + 1) in 0 + _0);

/// Pass-2 lowering helper: read id.
effect(mmap) fn p2_read_id(m:int) -> int =
  let _0 = p2_skip_ws(m) in
  let s = p2_g(m, 88) in
  (s >= p2_g(m, 96) || bslice_is_alpha_us(w28_sttb_ub(p2_g(m, 136), s)) == 0) ? (
    let _1 = p2_s(m, 104, s) + p2_s(m, 112, 0) in 0 + _1
  ) : (
    let _1 = iterate(p2_read_id_s, 128, _0, m) in
    let e = p2_g(m, 88) in
    let _2 = p2_s(m, 104, s) + p2_s(m, 112, e - s) in
    (e - s) + ((_1 + _2) & 0)
  );

/// Surface parser helper: type code.
effect(mmap) fn parse_type_code(p:int, l:int) -> int =
  (is_kw_ptr(p, l) != 0 || is_kw_slice(p, l) != 0) ? 2 :
  (is_kw_f32(p, l) != 0) ? 3 :
  (is_kw_int(p, l) != 0 || is_kw_i64(p, l) != 0) ? 1 : 0;

/// Locate a declared enum type by its canonical source-name hash.
effect(mmap) fn p2_enum_type_s(found:int, i:int, m:int) -> int =
  (found != 0 || buf_u64(m + o_p2_enums() + i * 24, 0) != p2_g(m, 328)) ? found : 4 + i;

/// Obtain the declaration candidate for an enum hash.
effect(mmap) fn p2_enum_hash(m:int, h:int) -> int =
  let s = p2_s(m, 328, h) in
  iterate(p2_enum_type_s, p2_g(m, 320), s & 0, m);

/// Compare exact enum type name bytes after the hash lookup.
effect(mmap) fn p2_enum_name_s(eq:int, i:int, m:int) -> int =
  (eq != 0 && w28_sttb_ub(p2_g(m, 336), i) == w28_sttb_ub(p2_g(m, 344), i)) ? 1 : 0;

/// Resolve a name only when both its hash and original spelling match.
effect(mmap) fn p2_enum_type(m:int, ptr:int, len:int) -> int =
  let idx = p2_enum_hash(m, w28_sttb_hash_slice(m, ptr, len)) in
  (idx == 0) ? 0 : (
    let row = m + o_p2_enums() + (idx - 4) * 24 in
    (buf_u64(row, 16) != len) ? 0 : (
      let a = p2_s(m, 336, ptr) + p2_s(m, 344, m + o_merged() + buf_u64(row, 8)) in
      (iterate(p2_enum_name_s, len, 1 + (a & 0), m) != 0) ? idx : 0
    )
  );

/// Register an enum before resolving possibly forward-referencing signatures.
effect(mmap) fn p2_add_enum_type(m:int, off:int, len:int) -> int =
  let ptr = m + o_merged() + off in
  let n = p2_g(m, 320) in
  (len == 0 || n >= 128 || p2_enum_hash(m, w28_sttb_hash_slice(m, ptr, len)) != 0 || parse_type_code(ptr, len) != 0 || is_kw_str(ptr, len) != 0) ? p2_err(m, 32) : (
    let row = m + o_p2_enums() + n * 24 in
    let saved = p2_g(m, 88) in
    let vlen = p2_read_id(m) in
    let voff = p2_g(m, 104) in
    let first = m + o_p2_enum_first() + n * 16 in
    (w28_sttb_p64(row, 0, w28_sttb_hash_slice(m, ptr, len)) +
     w28_sttb_p64(row, 8, off) + w28_sttb_p64(row, 16, len) +
     w28_sttb_p64(first, 0, voff) + w28_sttb_p64(first, 8, vlen) +
     p2_s(m, 88, saved) + p2_s(m, 320, n + 1)) & 0
  );

/// Preserve a signature token until all declarations have been collected.
effect(mmap) fn p2_signature_type(m:int, off:int, len:int) -> int =
  let ty = parse_type_code(m + o_merged() + off, len) in
  (ty != 0) ? ty : (len <= 0 || len >= 65536) ? p2_err(m, 32) : 256 + off * 65536 + len;

/// Convert a recorded signature reference to a builtin or nominal type.
effect(mmap) fn p2_resolve_type(m:int, ref:int) -> int =
  (ref < 256) ? ref : (
    let raw = ref - 256 in
    p2_enum_type(m, m + o_merged() + raw / 65536, raw % 65536)
  );

/// Resolve one nominal parameter type; unknown declarations are errors.
effect(mmap) fn p2_resolve_param_s(done:int, i:int, m:int) -> int =
  let fe = m + o_fns() + p2_g(m, 184) * 576 in
  (done != 0 || p2_g(m, 0) != 0 || i >= buf_u64(fe, 8)) ? 1 : (
    let ty = p2_resolve_type(m, buf_u64(fe, 168 + i * 8)) in
    (ty == 0) ? (let bad = p2_err(m, 32) in 1) : w28_sttb_p64(fe, 168 + i * 8, ty) & 0
  );

// Nominal definite-return proof: each lexical frame contains kind, phase,
// statement-start, pending-then, header-kind and parenthesis depth.
// kind: 0=root,1=then,2=else,3=loop; phase: 0=running,1=return expr,2=terminal.
// A complete terminal if/else composes two terminal branches. Mixed branches
// and code after terminal paths are rejected until true early-return CFG exists.
/// Check the owner of a directly-qualified literal or helper call before inlining.
effect(mmap) fn p2_nominal_return_head(m:int) -> int =
  let saved = p2_g(m, 88) in
  let n = p2_read_id(m) in
  let ip = p2_g(m, 136) + p2_g(m, 104) in
  let next = p2_peek(m) in
  let owner = p2_g(m, 376) in
  let bad = (n == 0) ? 1 :
    (next == 46) ? (p2_enum_type(m, ip, n) != owner ? 1 : 0) :
    (next == 40) ? (
      let fi = find_fn(m, w28_sttb_hash_slice(m, ip, n)) in
      (fi < 0 || p2_resolve_type(m, buf_u64(m + o_fns() + fi * 576, 16)) != owner) ? 1 : 0
    ) : 0 in
  let z = p2_s(m, 88, saved) in
  (bad != 0) ? (p2_err(m, 36) + (z & 0)) : z & 0;

/// Locate one structured return proof frame.
fn p2_cfg_frame(m:int, depth:int) -> int = m + o_p2_cfg_stack() + depth * 48;

/// Initialize a lexical frame for root, then, else or loop body.
effect(mmap) fn p2_cfg_init(m:int, depth:int, kind:int) -> int =
  let f = p2_cfg_frame(m, depth) in
  (w28_sttb_p64(f, 0, kind) + w28_sttb_p64(f, 8, 0) + w28_sttb_p64(f, 16, 1) +
   w28_sttb_p64(f, 24, 0) + w28_sttb_p64(f, 32, 0) + w28_sttb_p64(f, 40, 0)) & 0;

/// Close a block and combine its definite-return state with the parent.
effect(mmap) fn p2_cfg_close(m:int, depth:int) -> int =
  let f = p2_cfg_frame(m, depth) in
  let kind = buf_u64(f, 0) in let phase = buf_u64(f, 8) in
  (depth <= 0 || phase == 1 || buf_u64(f, 24) == 2 || buf_u64(f, 32) != 0 ||
   buf_u64(f, 40) != 0) ? (let bad = p2_err(m, 36) in 1) : (
    let parent = p2_cfg_frame(m, depth - 1) in
    let terminal = (phase == 2) ? 1 : 0 in
    let pending = buf_u64(parent, 24) in
    let bad = (kind == 3 && terminal != 0) ||
      (kind == 2 && (pending == 0 || ((pending == 2) != (terminal != 0)))) in
    bad ? (let err = p2_err(m, 36) in 1) : (
      let a = (kind == 1) ? w28_sttb_p64(parent, 24, 1 + terminal) :
              (kind == 2) ? (w28_sttb_p64(parent, 24, 0) +
                             w28_sttb_p64(parent, 8, terminal * 2)) : 0 in
      (a + w28_sttb_p64(parent, 16, 1) + p2_s(m, 352, depth - 1) +
       p2_s(m, 88, p2_g(m, 88) + 1)) & 0
    )
  );

/// Skip literal match braces inside an expression, not a statement block.
effect(mmap) fn p2_cfg_skip_expr_braces(m:int) -> int =
  let a = p2_s(m, 88, p2_g(m, 88) + 1) + p2_s(m, 280, 1) in
  let d = iterate(skip_braces_s, 16384, a & 0, m) in
  let p = p2_g(m, 88) in
  (d == 0 || p >= p2_g(m, 96) || w28_sttb_ub(p2_g(m, 136), p) != 125) ?
    (let bad = p2_err(m, 36) in 1) : p2_s(m, 88, p + 1) & 0;

/// Enter a control block or skip balanced expression braces.
effect(mmap) fn p2_cfg_open(m:int, depth:int, f:int) -> int =
  let kind = buf_u64(f, 32) in let phase = buf_u64(f, 8) in
  (phase != 0) ? (let bad = p2_err(m, 36) in 1) :
  (kind == 0 || buf_u64(f, 40) != 0) ? (
    (buf_u64(f, 16) != 0) ? (let bad = p2_err(m, 36) in 1) : p2_cfg_skip_expr_braces(m)
  ) :
  (depth >= 63) ? (let bad = p2_err(m, 36) in 1) :
    (p2_cfg_init(m, depth + 1, kind) + w28_sttb_p64(f, 32, 0) +
     p2_s(m, 352, depth + 1) + p2_s(m, 88, p2_g(m, 88) + 1)) & 0;

/// Parse a statement-leading contextual keyword or other identifier.
effect(mmap) fn p2_cfg_id(m:int, f:int) -> int =
  let n = p2_read_id(m) in let ip = p2_g(m, 136) + p2_g(m, 104) in
  let at_start = buf_u64(f, 16) in
  let pending = buf_u64(f, 24) in let header = buf_u64(f, 32) in
  let el = (at_start != 0 && is_kw_else(ip, n) != 0) ? 1 : 0 in
  (header == 2 || (pending == 2 && el == 0) || (el != 0 && pending == 0)) ?
    (let bad = p2_err(m, 36) in 1) : (
    let a = (pending == 1 && el == 0) ? w28_sttb_p64(f, 24, 0) : 0 in
    (el != 0) ? (a + w28_sttb_p64(f, 32, 2) + w28_sttb_p64(f, 16, 0)) & 0 :
    (at_start != 0 && is_kw_return(ip, n) != 0) ? (
      (buf_u64(f, 0) == 3 || header != 0 || buf_u64(f, 8) != 0 || buf_u64(f, 40) != 0 ||
       bslice_is_alpha_us(p2_peek(m)) == 0) ? (let bad = p2_err(m, 36) in 1) :
        (a + w28_sttb_p64(f, 8, 1) + w28_sttb_p64(f, 16, 0) +
         ((p2_g(m, 376) == 2) ? p2_borrow_return_head(m) : p2_nominal_return_head(m))) & 0
    ) : (
      let k = (at_start != 0 && is_kw_if(ip, n) != 0) ? 1 :
              (at_start != 0 && (is_kw_for(ip, n) != 0 || is_kw_while_bounded(ip, n) != 0)) ? 3 : header in
      (a + w28_sttb_p64(f, 32, k) + w28_sttb_p64(f, 16, 0)) & 0
    )
  );

/// Handle punctuation using the current lexical frame and expression nesting.
effect(mmap) fn p2_cfg_punct(m:int, depth:int, f:int, ch:int) -> int =
  let pending = buf_u64(f, 24) in let header = buf_u64(f, 32) in
  let phase = buf_u64(f, 8) in let pdepth = buf_u64(f, 40) in
  (ch == 125) ? p2_cfg_close(m, depth) :
  ((pending == 2 && header != 2) || (header == 2 && ch != 123)) ?
    (let bad = p2_err(m, 36) in 1) : (
    let a = (pending == 1 && header != 2) ? w28_sttb_p64(f, 24, 0) : 0 in
    (ch == 123) ? p2_cfg_open(m, depth, f) + (a & 0) :
    (ch == 34) ? (a + p2_skip_string(m) + w28_sttb_p64(f, 16, 0)) & 0 :
    (ch == 59) ? (
      (header != 0 || pdepth != 0) ? (let bad = p2_err(m, 36) in 1) :
        (a + w28_sttb_p64(f, 8, (phase == 1) ? 2 : phase) +
         w28_sttb_p64(f, 16, 1) + p2_s(m, 88, p2_g(m, 88) + 1)) & 0
    ) : (
      let np = pdepth + ((ch == 40 || ch == 91) ? 1 : (ch == 41 || ch == 93) ? (0 - 1) : 0) in
      (np < 0) ? (let bad = p2_err(m, 36) in 1) :
        (a + w28_sttb_p64(f, 40, np) + w28_sttb_p64(f, 16, 0) +
         p2_s(m, 88, p2_g(m, 88) + 1)) & 0
    )
  );

/// Scan one source token for structured terminal-return proof.
effect(mmap) fn p2_nominal_return_step(done:int, _i:int, m:int) -> int =
  (done != 0 || p2_g(m, 0) != 0) ? 1 : (
    let p = p2_g(m, 88) in let e = p2_g(m, 96) in
    (p >= e) ? 1 : (
      let b = p2_g(m, 136) in let ch = w28_sttb_ub(b, p) in
      let depth = p2_g(m, 352) in let f = p2_cfg_frame(m, depth) in
      (bslice_is_ws(ch) != 0) ? p2_s(m, 88, p + 1) & 0 :
      (ch == 47 && p + 1 < e && w28_sttb_ub(b, p + 1) == 47) ? (
        let q = p2_s(m, 88, p + 2) in
        iterate(p2_skip_line_s, 4096, q & 0, m) & 0
      ) :
      (buf_u64(f, 8) == 2 && ch != 125) ? (let bad = p2_err(m, 36) in 1) :
      (bslice_is_alpha_us(ch) != 0) ? p2_cfg_id(m, f) : p2_cfg_punct(m, depth, f, ch)
    )
  );

/// Require one terminal return or exhaustive terminal branches; reject early paths.
effect(mmap) fn p2_check_nominal_return(m:int, fe:int, ty:int) -> int =
  let first = m + o_p2_enum_first() + (ty - 4) * 16 in
  (buf_u64(first, 8) <= 0) ? p2_err(m, 36) : (
    let saved_p = p2_g(m, 88) in let saved_e = p2_g(m, 96) in
    let bo = buf_u64(fe, 24) in let be = bo + buf_u64(fe, 32) in
    let a = p2_s(m, 88, bo) + p2_s(m, 96, be) + p2_s(m, 352, 0) +
            p2_cfg_init(m, 0, 0) + p2_s(m, 376, ty) in
    let done = iterate(p2_nominal_return_step, 65536, a & 0, m) in
    let root = p2_cfg_frame(m, 0) in
    let ok = (p2_g(m, 88) == be && p2_g(m, 352) == 0 &&
              buf_u64(root, 8) == 2 && buf_u64(root, 24) == 0 &&
              buf_u64(root, 32) == 0 && buf_u64(root, 40) == 0 &&
              p2_g(m, 0) == 0) ? 1 : 0 in
    let z = p2_s(m, 88, saved_p) + p2_s(m, 96, saved_e) in
    (ok != 0) ? (done + z) & 0 : p2_err(m, 36)
  );

/// Parse a fixed slice result type extent, without lossy scalar fallback.
effect(mmap) fn p2_slice_result_extent(m:int) -> int =
  (p2_peek(m) != 60) ? (let bad = p2_err(m, 36) in 0) : (
    let a = p2_s(m, 88, p2_g(m, 88) + 1) in
    let n = p2_read_id(m) in let p = p2_g(m, 136) + p2_g(m, 104) in
    (is_kw_int(p, n) == 0 && is_kw_i64(p, n) == 0) ? (let bad = p2_err(m, 32) in 0) :
    (p2_peek(m) != 44) ? (let bad = p2_err(m, 32) in 0) : (
      let z = p2_s(m, 88, p2_g(m, 88) + 1) + p2_skip_ws(m) + p2_s(m, 480, 0) in
      let d = iterate(p2_read_int_s, 16, (a + z) & 0, m) in let width = p2_g(m, 480) in
      (width <= 0 || width > 256 || p2_peek(m) != 62) ? (let bad = p2_err(m, 33) in 0) :
      width + ((d + p2_s(m, 88, p2_g(m, 88) + 1)) & 0)
    )
  );

/// Match the returned bare identifier to an exact same-extent slice formal.
effect(mmap) fn p2_borrow_param_s(found:int, i:int, m:int) -> int =
  let fi = p2_g(m, 184) in let fe = m + o_fns() + fi * 576 in
  (found != 0 || buf_u64(fe, 168 + i * 8) != 2 ||
   buf_u64(m + o_fslen() + fi * 128, i * 8) != p2_g(m, 384) ||
   buf_u64(fe, 424 + i * 8) != p2_g(m, 432)) ? found : (
    let ptr = m + o_merged() + buf_u64(fe, 296 + i * 8) in
    let a = p2_s(m, 336, ptr) + p2_s(m, 344, p2_g(m, 424)) in
    (iterate(p2_enum_name_s, p2_g(m, 432), 1 + (a & 0), m) != 0) ? i + 1 : 0
  );

/// Validate each terminal return as a same-extent caller-owned formal and record its bit.
effect(mmap) fn p2_borrow_return_head(m:int) -> int =
  let saved = p2_g(m, 88) in
  let n = p2_read_id(m) in let ptr = p2_g(m, 136) + p2_g(m, 104) in
  let fi = p2_g(m, 184) in let fe = m + o_fns() + fi * 576 in
  let a = p2_s(m, 424, ptr) + p2_s(m, 432, n) in
  let k = iterate(p2_borrow_param_s, buf_u64(fe, 8), a & 0, m) in
  let ok = (n > 0 && k > 0 && p2_peek(m) == 59) ? 1 : 0 in
  let z = p2_s(m, 88, saved) in
  (ok == 0) ? p2_err(m, 36) : (
    let row = m + o_p2_borrow_counts() + fi * 8 in
    (z + w28_sttb_p64(fe, 568, buf_u64(fe, 568) | (1 << (k - 1))) +
     w28_sttb_p64(row, 0, buf_u64(row, 0) + 1)) & 0
  );

/// Prove exhaustive terminal control flow and its set of borrowed result formals.
effect(mmap) fn p2_check_borrowed_slice(m:int, fi:int, width:int) -> int =
  let fe = m + o_fns() + fi * 576 in
  let saved_p = p2_g(m, 88) in let saved_e = p2_g(m, 96) in
  let bo = buf_u64(fe, 24) in let be = bo + buf_u64(fe, 32) in
  let cr = m + o_p2_borrow_counts() + fi * 8 in
  let a = p2_s(m, 184, fi) + p2_s(m, 384, width) + p2_s(m, 376, 2) +
          p2_s(m, 88, bo) + p2_s(m, 96, be) + p2_s(m, 352, 0) +
          p2_cfg_init(m, 0, 0) + w28_sttb_p64(fe, 568, 0) + w28_sttb_p64(cr, 0, 0) in
  let d = iterate(p2_nominal_return_step, 65536, a & 0, m) in
  let root = p2_cfg_frame(m, 0) in
  let ok = (p2_g(m, 88) == be && p2_g(m, 352) == 0 &&
            buf_u64(root, 8) == 2 && buf_u64(root, 24) == 0 &&
            buf_u64(root, 32) == 0 && buf_u64(root, 40) == 0 &&
            buf_u64(fe, 568) > 0 && buf_u64(cr, 0) > 0 && p2_g(m, 0) == 0) ? 1 : 0 in
  let z = p2_s(m, 88, saved_p) + p2_s(m, 96, saved_e) in
  (ok != 0) ? (d + z) & 0 : p2_err(m, 36);

/// Predicate helper checking kw while.
effect(mmap) fn is_kw_while(p:int, l:int) -> int = (l == 5 && w28_sttb_ub(p, 0) == 119 && w28_sttb_ub(p, 1) == 104 && w28_sttb_ub(p, 2) == 105 && w28_sttb_ub(p, 3) == 108 && w28_sttb_ub(p, 4) == 101) ? 1 : 0;

// Scalar return control proof and compiler-owned continuation guards.
// The CFG scanner reasons only about statement/block return paths. All
// expressions, including unreachable source, still use the canonical raw
// Surface -> typed IR checker. Plans are bounded source-offset events.
// The old binding-table arena ranges were freed by the unified registry.
// scalar frames: [2654208,2662400); function plans [2662400,2663424);
// scanner state [2664000,2664128), call plans [2665000,2665384).
// original plan events [3933000,3998536), expanded guard marks
// [4000000,4065536), marker state + authored-depth stack [4066000,4066640).

/// Locate the bounded scalar CFG stack.
fn o_p2_sc_frames() -> int = 2654208;
/// Locate one original-source plan range per helper.
fn o_p2_sc_fn_plans() -> int = 2662400;
/// Locate scanner state independent of nominal CFG and binding state.
fn o_p2_sc_state() -> int = 2664000;
/// Locate active call-frame plan cursors.
fn o_p2_sc_calls() -> int = 2665000;
/// Locate the bounded original-source continuation event table.
fn o_p2_sc_plan_rows() -> int = 3933000;
/// Locate expanded-source guard markers, separate from authored braces.
fn o_p2_guard_marks() -> int = 4000000;
/// Locate guard marker count and lowerer cursor state.
fn o_p2_guard_state() -> int = 4066000;

/// Read scalar scanner state.
effect(mmap) fn p2_sc_g(m:int, o:int) -> int = buf_u64(m + o_p2_sc_state(), o);
/// Write scalar scanner state.
effect(mmap) fn p2_sc_s(m:int, o:int, v:int) -> int = w28_sttb_p64(m + o_p2_sc_state(), o, v);
/// Locate a scalar lexical CFG frame.
fn p2_sc_frame(m:int, d:int) -> int = m + o_p2_sc_frames() + d * 128;

/// Append a bounded plan event: inactive loop placeholder, open, or close.
effect(mmap) fn p2_sc_plan_add(m:int, pos:int, kind:int) -> int =
  let n = p2_sc_g(m, 0) in
  (n >= 4096) ? (let bad = p2_err(m, 23) in (0 - 1) + (bad & 0)) :
  (pos < 0 || kind < 0 || kind > 2 ||
   (n > 0 && pos < buf_u64(m + o_p2_sc_plan_rows() + (n - 1) * 16, 0))) ?
    (let bad = p2_err(m, 32) in (0 - 1) + (bad & 0)) : (
      let row = m + o_p2_sc_plan_rows() + n * 16 in
      let w = w28_sttb_p64(row, 0, pos) + w28_sttb_p64(row, 8, kind) in
      n + 1 + ((w + p2_sc_s(m, 0, n + 1)) & 0)
    );

/// Initialize a lexical sequence with independent may/must return state.
effect(mmap) fn p2_sc_init_frame(m:int, d:int, kind:int, loop_event:int) -> int =
  let f = p2_sc_frame(m, d) in
  (w28_sttb_p64(f, 0, kind) + w28_sttb_p64(f, 8, 0) + w28_sttb_p64(f, 16, 0) +
   w28_sttb_p64(f, 24, 0) + w28_sttb_p64(f, 32, 0) + w28_sttb_p64(f, 40, 0) +
   w28_sttb_p64(f, 48, 0) + w28_sttb_p64(f, 56, 0) + w28_sttb_p64(f, 64, 0) +
   w28_sttb_p64(f, 72, 0) + w28_sttb_p64(f, 80, 0) + w28_sttb_p64(f, 88, 0) +
   w28_sttb_p64(f, 96, loop_event) + w28_sttb_p64(f, 104, 0) +
   w28_sttb_p64(f, 112, 0) + w28_sttb_p64(f, 120, 0)) & 0;

/// Compose a completed statement into its sequence and end any active continuation segment.
effect(mmap) fn p2_sc_complete_stmt(m:int, f:int, may:int, must:int, end:int) -> int =
  let guarded = buf_u64(f, 32) in
  let close = (may != 0 && guarded != 0) ? p2_sc_plan_add(m, end, 2) : 0 in
  let g = (may != 0) ? 0 : guarded in
  (w28_sttb_p64(f, 8, ((buf_u64(f, 8) != 0 || may != 0) ? 1 : 0)) +
   w28_sttb_p64(f, 16, ((buf_u64(f, 16) != 0 || must != 0) ? 1 : 0)) +
   w28_sttb_p64(f, 24, may) + w28_sttb_p64(f, 32, g) + w28_sttb_p64(f, 40, 0) +
   w28_sttb_p64(f, 48, 0) + w28_sttb_p64(f, 56, 0) + w28_sttb_p64(f, 64, 0) +
   (close & 0)) & 0;

/// Predicate helper checking kw in.
effect(mmap) fn is_kw_in(p:int, l:int) -> int = (l == 2 && w28_sttb_ub(p, 0) == 105 && w28_sttb_ub(p, 1) == 110) ? 1 : 0;

/// Read at most 18 decimal digits for a bounded, exact control literal fact.
effect(mmap) fn p2_sc_literal_digit_s(done:int, _i:int, m:int) -> int =
  let p = p2_g(m, 88) in
  (done != 0 || p >= p2_g(m, 96)) ? 1 : (
    let c = w28_sttb_ub(p2_g(m, 136), p) in
    (bslice_is_digit(c) == 0) ? 1 :
    (p2_sc_g(m, 24) >= 18) ? (let bad = p2_sc_s(m, 40, 0) in 1 + (bad & 0)) : (
      (p2_sc_s(m, 24, p2_sc_g(m, 24) + 1) +
       p2_sc_s(m, 32, p2_sc_g(m, 32) * 10 + c - 48) + p2_s(m, 88, p + 1)) & 0
    )
  );

/// Probe a single signed decimal literal without evaluating general expressions.
effect(mmap) fn p2_sc_read_literal(m:int) -> int =
  let c = p2_peek(m) in
  let neg = (c == 45) ? 1 : 0 in
  let a = (neg != 0) ? p2_s(m, 88, p2_g(m, 88) + 1) + p2_skip_ws(m) : 0 in
  let init = p2_sc_s(m, 24, 0) + p2_sc_s(m, 32, 0) + p2_sc_s(m, 40, 1) + (a & 0) in
  let d = iterate(p2_sc_literal_digit_s, 19, init & 0, m) in
  let ok = (p2_sc_g(m, 24) > 0 && p2_sc_g(m, 40) != 0) ? 1 : 0 in
  let z = p2_sc_s(m, 40, ok) in
  (neg != 0 ? 0 - p2_sc_g(m, 32) : p2_sc_g(m, 32)) + ((d + z) & 0);

/// Consume one delimiter during a literal fact probe, without setting source errors.
effect(mmap) fn p2_sc_try_c(m:int, ch:int) -> int =
  (p2_peek(m) == ch) ? 1 + (p2_s(m, 88, p2_g(m, 88) + 1) & 0) : 0;

/// Test whether the bounded probe has consumed its entire authored header span.
effect(mmap) fn p2_sc_probe_end(m:int) -> int =
  let z = p2_skip_ws(m) in
  (p2_g(m, 88) + (z & 0) == p2_g(m, 96)) ? 1 : 0;

/// Return unknown/false/true for an exact parenthesized signed decimal condition.
effect(mmap) fn p2_sc_probe_if(m:int) -> int =
  let a = p2_sc_try_c(m, 40) in
  let v = p2_sc_read_literal(m + (a & 0)) in
  let ok = p2_sc_g(m, 40) in
  let z = p2_sc_try_c(m, 41) in
  (a != 0 && ok != 0 && z != 0 && p2_sc_probe_end(m) != 0) ? ((v == 0) ? 1 : 2) : 0;

/// Probe a literal range-form for header; exact ascending bounds are nonempty.
effect(mmap) fn p2_sc_probe_for_range(m:int) -> int =
  let n = p2_read_id(m) in
  let k = p2_read_id(m) in
  let kw = is_kw_in(p2_g(m, 136) + p2_g(m, 104), k) in
  let a = p2_sc_read_literal(m) in
  let ao = p2_sc_g(m, 40) in
  let d1 = p2_sc_try_c(m, 46) in let d2 = p2_sc_try_c(m, 46) in
  let b = p2_sc_read_literal(m) in
  let bo = p2_sc_g(m, 40) in
  (n > 0 && kw != 0 && ao != 0 && d1 != 0 && d2 != 0 && bo != 0 &&
   p2_sc_probe_end(m) != 0) ? ((a < b) ? 2 : 1) : 0;

/// Probe a literal explicit bounded for header, without evaluating its body.
effect(mmap) fn p2_sc_probe_for_call(m:int) -> int =
  let o = p2_sc_try_c(m, 40) in let n = p2_read_id(m) in
  let c0 = p2_sc_try_c(m, 44) in let a = p2_sc_read_literal(m) in let ao = p2_sc_g(m, 40) in
  let c1 = p2_sc_try_c(m, 44) in let b = p2_sc_read_literal(m) in let bo = p2_sc_g(m, 40) in
  let c2 = p2_sc_try_c(m, 44) in let limit = p2_sc_read_literal(m) in let lo = p2_sc_g(m, 40) in
  let z = p2_sc_try_c(m, 41) in
  (o != 0 && n > 0 && c0 != 0 && ao != 0 && c1 != 0 && bo != 0 &&
   c2 != 0 && lo != 0 && limit > 0 && limit <= 1000000 && z != 0 &&
   p2_sc_probe_end(m) != 0) ? ((a < b) ? 2 : 1) : 0;

/// Probe whether a literal bounded while condition executes at least one iteration.
effect(mmap) fn p2_sc_probe_while(m:int) -> int =
  let o = p2_sc_try_c(m, 40) in let limit = p2_sc_read_literal(m) in
  let lo = p2_sc_g(m, 40) in let c = p2_sc_try_c(m, 44) in let v = p2_sc_read_literal(m) in
  let vo = p2_sc_g(m, 40) in let z = p2_sc_try_c(m, 41) in
  (o != 0 && lo != 0 && limit > 0 && limit <= 1000000 && c != 0 && vo != 0 &&
   z != 0 && p2_sc_probe_end(m) != 0) ? ((v == 0) ? 1 : 2) : 0;

/// Read a narrow literal control fact and restore the original scanner cursor exactly.
effect(mmap) fn p2_sc_header_fact(m:int, start:int, end:int, mode:int) -> int =
  let p = p2_g(m, 88) in let e = p2_g(m, 96) in
  let a = p2_s(m, 88, start) + p2_s(m, 96, end) in
  let fact = (mode == 2) ? p2_sc_probe_if(m + (a & 0)) :
    (mode == 3) ? ((p2_peek(m + (a & 0)) == 40) ? p2_sc_probe_for_call(m) : p2_sc_probe_for_range(m)) :
    (mode == 4) ? p2_sc_probe_while(m + (a & 0)) : 0 in
  let z = p2_s(m, 88, p) + p2_s(m, 96, e) in
  fact + (z & 0);


/// Begin one authored statement; only a continuation after a returning statement needs a guard.
effect(mmap) fn p2_sc_start_stmt(m:int, f:int, p:int) -> int =
  let need = buf_u64(f, 24) in
  let ev = (need != 0) ? p2_sc_plan_add(m, p, 1) : 0 in
  let mark = (need != 0) ? w28_sttb_p64(f, 32, 1) + w28_sttb_p64(f, 24, 0) : 0 in
  let n = p2_read_id(m + ((ev + mark) & 0)) in
  let ip = p2_g(m, 136) + p2_g(m, 104) in
  (n <= 0) ? (let bad = p2_err(m, 32) in 1) : (
    let mode = (is_kw_if(ip, n) != 0) ? 2 :
      (is_kw_for(ip, n) != 0) ? 3 : (is_kw_while_bounded(ip, n) != 0) ? 4 : 0 in
    let header = (is_kw_return(ip, n) != 0) ? 1 :
      (mode == 2) ? 2 : (mode >= 3) ? 3 : 0 in
    (is_kw_while(ip, n) != 0) ? (let bad = p2_err(m, 31) in 1) :
      (w28_sttb_p64(f, 40, 1) + w28_sttb_p64(f, 48, header) +
       w28_sttb_p64(f, 56, 0) + w28_sttb_p64(f, 104, p2_g(m, 88)) +
       w28_sttb_p64(f, 112, mode) + w28_sttb_p64(f, 120, 0)) & 0
  );

/// Resolve a completed then arm, preserving an adjacent authored else.
effect(mmap) fn p2_sc_pending_then(m:int, f:int, p:int, c:int) -> int =
  let n = (bslice_is_alpha_us(c) != 0) ? p2_read_id(m) : 0 in
  let ip = p2_g(m, 136) + p2_g(m, 104) in
  (n > 0 && is_kw_else(ip, n) != 0) ?
    (w28_sttb_p64(f, 64, 0) + w28_sttb_p64(f, 48, 4) + w28_sttb_p64(f, 56, 0)) & 0 :
    (p2_s(m, 88, p) + p2_sc_complete_stmt(m, f,
      ((buf_u64(f, 120) == 1) ? 0 : buf_u64(f, 72)),
      ((buf_u64(f, 120) == 2) ? buf_u64(f, 80) : 0), buf_u64(f, 88))) & 0;

/// Enter a structured body, reserving a per-iteration guard only if its loop may return.
effect(mmap) fn p2_sc_open_block(m:int, d:int, f:int, p:int) -> int =
  (d >= 63) ? (let bad = p2_err(m, 23) in 1) : (
    let h = buf_u64(f, 48) in
    let kind = (h == 2) ? 1 : (h == 3) ? 3 : 2 in
    let fact = (kind == 1 || kind == 3) ?
      p2_sc_header_fact(m, buf_u64(f, 104), p, buf_u64(f, 112)) : 0 in
    let fc = (kind == 1) ? w28_sttb_p64(f, 120, fact) : 0 in
    let ev = (kind == 3) ? p2_sc_plan_add(m, p + 1, 0) : 0 in
    // Keep the loop fact with its persistent placeholder, not a statement's header scratch.
    let packed = (kind == 3) ? ev * 4 + fact : 0 in
    let init = p2_sc_init_frame(m, d + 1, kind, packed) in
    (fc + init + p2_sc_s(m, 8, d + 1) + p2_s(m, 88, p + 1)) & 0
  );

/// Finish a lexical sequence and propagate its return facts to its enclosing control statement.
effect(mmap) fn p2_sc_close_block(m:int, d:int, f:int, p:int) -> int =
  (d <= 0 || buf_u64(f, 40) != 0 || buf_u64(f, 64) != 0) ?
    (let bad = p2_err(m, 32) in 1) : (
      let kind = buf_u64(f, 0) in let may = buf_u64(f, 8) in let must = buf_u64(f, 16) in
      let c0 = (buf_u64(f, 32) != 0) ? p2_sc_plan_add(m, p, 2) : 0 in
      let c1 = (kind == 3 && may != 0) ? (
        let row = buf_u64(f, 96) / 4 in
        (row <= 0) ? p2_err(m, 32) : (
          let enable = w28_sttb_p64(m + o_p2_sc_plan_rows() + (row - 1) * 16, 8, 1) in
          p2_sc_plan_add(m + (enable & 0), p, 2) & 0
        )
      ) : 0 in
      let parent = p2_sc_frame(m, d - 1) in
      let r = (kind == 1) ? (
        w28_sttb_p64(parent, 64, 1) + w28_sttb_p64(parent, 72, may) +
        w28_sttb_p64(parent, 80, must) + w28_sttb_p64(parent, 88, p + 1)
      ) : (kind == 2) ?
        p2_sc_complete_stmt(m, parent,
          (buf_u64(parent, 120) == 2) ? buf_u64(parent, 72) :
          (buf_u64(parent, 120) == 1) ? may : ((buf_u64(parent, 72) != 0 || may != 0) ? 1 : 0),
          (buf_u64(parent, 120) == 2) ? buf_u64(parent, 80) :
          (buf_u64(parent, 120) == 1) ? must : ((buf_u64(parent, 80) != 0 && must != 0) ? 1 : 0), p + 1) :
        p2_sc_complete_stmt(m, parent, ((buf_u64(f, 96) % 4 == 1) ? 0 : may),
          ((buf_u64(f, 96) % 4 == 2) ? must : 0), p + 1) in
      (c0 + c1 + r + p2_sc_s(m, 8, d - 1) + p2_s(m, 88, p + 1)) & 0
    );

/// Skip balanced expression braces without treating a match arm as a control block.
effect(mmap) fn p2_sc_skip_expr_braces(m:int) -> int =
  let a = p2_s(m, 88, p2_g(m, 88) + 1) + p2_s(m, 280, 1) in
  let done = iterate(skip_braces_s, 16384, a & 0, m) in
  let p = p2_g(m, 88) in
  (done == 0 || p >= p2_g(m, 96) || w28_sttb_ub(p2_g(m, 136), p) != 125) ?
    (let bad = p2_err(m, 32) in 1) : p2_s(m, 88, p + 1) & 0;

/// Scan punctuation inside a source statement without type-checking its expression.
effect(mmap) fn p2_sc_stmt_token(m:int, d:int, f:int, p:int, c:int) -> int =
  let h = buf_u64(f, 48) in let pd = buf_u64(f, 56) in
  (c == 34) ? p2_skip_string(m) :
  (c == 59) ? (
    (pd != 0 || h > 1) ? (let bad = p2_err(m, 32) in 1) : (
      let r = (h == 1) ? 1 : 0 in
      (p2_sc_complete_stmt(m, f, r, r, p + 1) + p2_s(m, 88, p + 1)) & 0
    )
  ) :
  (c == 123) ? ((h >= 2 && pd == 0) ? p2_sc_open_block(m, d, f, p) : p2_sc_skip_expr_braces(m)) :
  (c == 125) ? (let bad = p2_err(m, 32) in 1) :
  (bslice_is_alpha_us(c) != 0) ? (p2_read_id(m) & 0) : (
    let np = pd + ((c == 40 || c == 91) ? 1 : ((c == 41 || c == 93) ? (0 - 1) : 0)) in
    (np < 0) ? (let bad = p2_err(m, 32) in 1) :
      (w28_sttb_p64(f, 56, np) + p2_s(m, 88, p + 1)) & 0
  );

/// Scan one scalar helper CFG token, including unreachable statements.
effect(mmap) fn p2_sc_scan_s(done:int, _i:int, m:int) -> int =
  (done != 0 || p2_g(m, 0) != 0) ? 1 : (
    let p = p2_g(m, 88) in let e = p2_g(m, 96) in
    let d = p2_sc_g(m, 8) in let f = p2_sc_frame(m, d) in
    (p >= e) ? (
      (d != 0) ? (let bad = p2_err(m, 32) in 1) :
      (buf_u64(f, 64) != 0) ? p2_sc_pending_then(m, f, p, 0) :
      (buf_u64(f, 40) != 0) ? (let bad = p2_err(m, 32) in 1) : (
        let z = (buf_u64(f, 32) != 0) ? p2_sc_plan_add(m, p, 2) : 0 in
        1 + (z & 0)
      )
    ) : (
      let b = p2_g(m, 136) in let c = w28_sttb_ub(b, p) in
      (bslice_is_ws(c) != 0) ? p2_s(m, 88, p + 1) & 0 :
      (c == 47 && p + 1 < e && w28_sttb_ub(b, p + 1) == 47) ? (
        let q = p2_s(m, 88, p + 2) in iterate(p2_lex_skip_comment_chunk_s, 64, q & 0, m) & 0
      ) :
      (buf_u64(f, 64) != 0) ? p2_sc_pending_then(m, f, p, c) :
      (buf_u64(f, 40) == 0) ?
        ((c == 125) ? p2_sc_close_block(m, d, f, p) : p2_sc_start_stmt(m, f, p)) :
      p2_sc_stmt_token(m, d, f, p, c)
    )
  );

/// Prove scalar/f32 helper return completeness and save its continuation plan.
effect(mmap) fn p2_check_scalar_return(m:int, fi:int) -> int =
  let fe = m + o_fns() + fi * 576 in
  let saved_p = p2_g(m, 88) in let saved_e = p2_g(m, 96) in
  let start = p2_sc_g(m, 0) in
  let bo = buf_u64(fe, 24) in let be = bo + buf_u64(fe, 32) in
  let a = p2_s(m, 88, bo) + p2_s(m, 96, be) + p2_sc_s(m, 8, 0) +
          p2_sc_init_frame(m, 0, 0, 0) in
  let done = iterate(p2_sc_scan_s, 65536, a & 0, m) in
  let root = p2_sc_frame(m, 0) in
  let complete = (done != 0 && p2_g(m, 88) == be && p2_sc_g(m, 8) == 0 &&
                  buf_u64(root, 40) == 0 && buf_u64(root, 64) == 0) ? 1 : 0 in
  let must = buf_u64(root, 16) in
  let z = p2_s(m, 88, saved_p) + p2_s(m, 96, saved_e) in
  (p2_g(m, 0) != 0) ? z & 0 :
  (complete == 0) ? p2_err(m, 32) :
  (must == 0) ? p2_err(m, 36) : (
    let row = m + o_p2_sc_fn_plans() + fi * 16 in
    (w28_sttb_p64(row, 0, start) + w28_sttb_p64(row, 8, p2_sc_g(m, 0)) + z) & 0
  );

/// Read expanded-source guard marker state.
effect(mmap) fn p2_guard_g(m:int, o:int) -> int = buf_u64(m + o_p2_guard_state(), o);
/// Write expanded-source guard marker state.
effect(mmap) fn p2_guard_s(m:int, o:int, v:int) -> int = w28_sttb_p64(m + o_p2_guard_state(), o, v);

/// Emit a compiler-owned guard and its exact expanded-source marker.
effect(mmap) fn p2_guard_emit(m:int, cid:int, kind:int) -> int =
  let n = p2_guard_g(m, 0) in
  (n >= 4096) ? p2_err(m, 23) :
  (cid <= 0 || (kind != 1 && kind != 2) || p2_g(m, 448) != 0) ?
    p2_err(m, 32) : (
      let row = m + o_p2_guard_marks() + n * 16 in
      let mark = w28_sttb_p64(row, 0, p2_g(m, 64)) + w28_sttb_p64(row, 8, kind) +
                 p2_guard_s(m, 0, n + 1) in
      (kind == 1) ? (
        src_b3(m + (mark & 0), 105, 102, 32) + src_b3(m, 40, 95, 100) + src_i64(m, cid) +
        src_b4(m, 32, 61, 61, 32) + src_b(m, 48) + src_b4(m, 41, 32, 123, 10)
      ) & 0 : (src_b2(m + (mark & 0), 125, 10) & 0)
    );

/// Start one call frame's original-source plan cursor.
effect(mmap) fn p2_sc_call_init(m:int, sp:int, fi:int, rty:int) -> int =
  let row = m + o_p2_sc_calls() + sp * 24 in
  let plan = m + o_p2_sc_fn_plans() + fi * 16 in
  let a = (rty == 1 || rty == 3) ? buf_u64(plan, 0) : 0 in
  let b = (rty == 1 || rty == 3) ? buf_u64(plan, 8) : 0 in
  (w28_sttb_p64(row, 0, a) + w28_sttb_p64(row, 8, b)) & 0;

/// Emit one matching original-position event in order, never skip a stale plan row.
effect(mmap) fn p2_sc_apply_s(done:int, _i:int, m:int) -> int =
  (done != 0 || p2_g(m, 0) != 0) ? 1 : (
    let sp = p2_g(m, 80) in let row = m + o_p2_sc_calls() + sp * 24 in
    let n = buf_u64(row, 0) in let end = buf_u64(row, 8) in
    (n >= end) ? 1 : (
      let event = m + o_p2_sc_plan_rows() + n * 16 in
      let pos = buf_u64(event, 0) in let p = p2_g(m, 88) in
      (pos > p) ? 1 : (pos < p) ? (let bad = p2_err(m, 32) in 1) : (
        let kind = buf_u64(event, 8) in
        let emit = (kind == 0) ? 0 : p2_guard_emit(m, p2_g(m, 200), kind) in
        (w28_sttb_p64(row, 0, n + 1) + emit) & 0
      )
    )
  );

/// Apply a call's exact source-offset plan before advancing its authored token cursor.
effect(mmap) fn p2_sc_apply(m:int) -> int =
  let sp = p2_g(m, 80) in
  (sp <= 0) ? 0 : (
    let row = m + o_p2_sc_calls() + sp * 24 in
    let n = buf_u64(row, 0) in let end = buf_u64(row, 8) in
    (n >= end || buf_u64(m + o_p2_sc_plan_rows() + n * 16, 0) > p2_g(m, 88)) ? 0 :
      iterate(p2_sc_apply_s, end - n, 0, m) & 0
  );

/// Verify that a call frame consumed every source plan event.
effect(mmap) fn p2_sc_call_done(m:int, sp:int) -> int =
  let row = m + o_p2_sc_calls() + sp * 24 in
  (sp <= 0 || buf_u64(row, 0) == buf_u64(row, 8)) ? 1 : 0;

/// Start an independent lowerer consumption of the same expanded guard markers.
effect(mmap) fn p2_guard_read_reset(m:int) -> int =
  (p2_guard_s(m, 8, 0) + p2_guard_s(m, 16, 0)) & 0;

/// Consume only the next compiler-authored brace marker at the exact source cursor.
effect(mmap) fn p2_guard_mark_kind(m:int, pos:int, authored_depth:int) -> int =
  let i = p2_guard_g(m, 8) in let n = p2_guard_g(m, 0) in
  (i >= n) ? 0 : (
    let row = m + o_p2_guard_marks() + i * 16 in
    let p = buf_u64(row, 0) in
    (p > pos) ? 0 : (p < pos) ? (0 - 1) : (
      let kind = buf_u64(row, 8) in let prior = p2_guard_g(m, 16) in
      let depth = prior + ((kind == 1) ? 1 : (0 - 1)) in
      // A synthetic continuation must close in precisely its original
      // authored lexical sequence, never across an authored region boundary.
      (depth < 0 || depth > 64 || authored_depth < 0 || (kind != 1 && kind != 2) ||
       (kind == 2 && buf_u64(m + o_p2_guard_state() + 128, depth * 8) != authored_depth)) ?
        (0 - 1) : (
          let a = (kind == 1) ? w28_sttb_p64(m + o_p2_guard_state() + 128, prior * 8, authored_depth) : 0 in
          kind + ((p2_guard_s(m, 8, i + 1) + p2_guard_s(m, 16, depth) + a) & 0)
        )
    )
  );

/// Require every compiler-owned marker to be consumed with balanced guard braces.
effect(mmap) fn p2_guard_read_complete(m:int) -> int =
  (p2_guard_g(m, 8) == p2_guard_g(m, 0) && p2_guard_g(m, 16) == 0) ? 1 : 0;


/// A constrained scalar expression-body is one implicit terminal return.
/// Its token/name/type checks and later ordinary body proof remain mandatory.
/// Because it has no authored control-flow statement or continuation, publish
/// an explicit empty event interval in the same scalar CFG plan registry.
effect(mmap) fn p2_check_scalar_expr_return(m:int, fi:int, ty:int) -> int =
  let fe = m + o_fns() + fi * 576 in
  let bo = buf_u64(fe, 24) in let n = buf_u64(fe, 32) in
  let sp = p2_g(m, 88) in let se = p2_g(m, 96) in
  let a = p2_s(m, 88, bo) + p2_s(m, 96, bo + n) in
  let first = p2_peek(m + (a & 0)) in
  let valid = ty == 1 && n > 1 && p2_g(m, 88) < bo + n - 1 &&
              first != 59 && w28_sttb_ub(m + o_merged(), bo + n - 1) == 59 in
  let z = p2_s(m, 88, sp) + p2_s(m, 96, se) in
  (valid && p2_g(m, 0) == 0) ? (
    let row = m + o_p2_sc_fn_plans() + fi * 16 in
    let at = p2_sc_g(m, 0) in
    (w28_sttb_p64(row, 0, at) + w28_sttb_p64(row, 8, at) + z) & 0
  ) : p2_err(m, 32);

/// Validate every helper signature, including unused helpers.
effect(mmap) fn p2_resolve_signature_s(done:int, i:int, m:int) -> int =
  (done != 0 || p2_g(m, 0) != 0) ? 1 : (
    let fe = m + o_fns() + i * 576 in
    let ty = p2_resolve_type(m, buf_u64(fe, 16)) in
    (ty == 0) ? (let bad = p2_err(m, 32) in 1) :
    // Plain pointer returns remain unsupported. A slice result is a proven
    // choice of caller-owned formal aliases, never a forged or fresh pointer.
    (ty == 2 && buf_u64(fe, 560) <= 0) ? (let bad = p2_err(m, 36) in 1) : (
      let c = (buf_u64(p2_expr_row(m, i), 0) != 0) ? p2_check_scalar_expr_return(m, i, ty) :
              (ty >= 4) ? p2_check_nominal_return(m, fe, ty) :
              (ty == 2) ? p2_check_borrowed_slice(m, i, buf_u64(fe, 560)) : p2_check_scalar_return(m, i) in
      let a = p2_s(m, 184, i) + w28_sttb_p64(fe, 16, ty) in
      iterate(p2_resolve_param_s, buf_u64(fe, 8), (a + c) & 0, m) & 0
    )
  );

/// Search helper: fn s.
effect(mmap) fn find_fn_s(res:int, i:int, m:int) -> int =
  (res >= 0 || i >= p2_g(m, 40)) ? res : (
    (buf_u64(m + o_fns() + i * 576, 0) == p2_g(m, 144)) ? i : res
  );

/// Search helper: fn.
effect(mmap) fn find_fn(m:int, h:int) -> int =
  let _0 = p2_s(m, 144, h) in
  iterate(find_fn_s, p2_g(m, 40), (0 - 1) + (_0 & 0), m);

// Unified generation-scoped binding registry in the bridge's existing 4 MiB arena.
// The declared 4096 rows occupy [3600000,3796608), then 8192 16-byte buckets
// [3800000,3931072), then dedicated lookup state [3932000,3932128).
// Each row is [call_id, hash, merged_name_off, name_len, first_type, local_flags].
// The low local bit retains legacy hygiene; upper bits hold an exclusive
// authored end offset only for a newly introduced scalar helper loop iterator.
// A bucket is [generation, row_plus_one]. Stale generations are empty; only
// live rows are reachable. Distinct source spellings remain distinct even if
// their hashes agree. Exhaustion is rc23, never a silent loss of type/hygiene.

/// Return the bounded registry row base offset.
fn o_p2_bind_rows() -> int = 3600000;
/// Return the bounded open-addressed registry bucket base offset.
fn o_p2_bind_buckets() -> int = 3800000;
/// Return dedicated registry generation and query state offset.
fn o_p2_bind_state() -> int = 3932000;

/// Read one registry state word.
effect(mmap) fn p2_bind_g(m:int, off:int) -> int = buf_u64(m + o_p2_bind_state(), off);
/// Write one registry state word.
effect(mmap) fn p2_bind_s(m:int, off:int, val:int) -> int = w28_sttb_p64(m + o_p2_bind_state(), off, val);

/// Return current-generation distinct binding count, not a cumulative append count.
effect(mmap) fn p2_bind_count(m:int) -> int = p2_bind_g(m, 8);

/// Begin a fresh root generation; prior roots cannot leak a binding or type.
effect(mmap) fn p2_bind_reset(m:int) -> int =
  let g = p2_bind_g(m, 0) in
  (g < 0 || g == 9223372036854775807) ? p2_err(m, 23) :
    (p2_bind_s(m, 0, g + 1) + p2_bind_s(m, 8, 0)) & 0;

/// Compare one original name byte against the query after matching hash and length.
effect(mmap) fn p2_bind_name_eq_s(eq:int, i:int, m:int) -> int =
  (eq == 0) ? 0 : (
    let row = p2_bind_g(m, 72) in
    (w28_sttb_ub(m + o_merged() + buf_u64(row, 16), i) ==
     w28_sttb_ub(p2_bind_g(m, 32), i)) ? 1 : 0
  );

/// Probe one bucket; status 1 is an empty slot, 2 exact match, 3 resource exhaustion.
effect(mmap) fn p2_bind_probe_s(status:int, _i:int, m:int) -> int =
  (status != 0) ? status : (
    let seen = p2_bind_g(m, 56) in
    (seen >= 8192) ? 3 : (
      let b = p2_bind_g(m, 48) in
      let slot = m + o_p2_bind_buckets() + b * 16 in
      (buf_u64(slot, 0) != p2_bind_g(m, 0)) ?
        (let q = p2_bind_s(m, 80, b) in 1 + (q & 0)) : (
        let r = buf_u64(slot, 8) in
        (r <= 0 || r > p2_bind_count(m)) ? 3 : (
          let row = m + o_p2_bind_rows() + (r - 1) * 48 in
          let same = (buf_u64(row, 0) == p2_bind_g(m, 16) &&
            buf_u64(row, 8) == p2_bind_g(m, 24) &&
            buf_u64(row, 24) == p2_bind_g(m, 40)) ? (
              let q = p2_bind_s(m, 72, row) in
              iterate(p2_bind_name_eq_s, p2_bind_g(m, 40), 1 + (q & 0), m)
            ) : 0 in
          (same != 0) ? (let z = p2_bind_s(m, 64, r) in 2 + (z & 0)) :
            (p2_bind_s(m, 48, (b + 1) & 8191) + p2_bind_s(m, 56, seen + 1)) & 0
        )
      )
    )
  );

/// Continue bounded probing in chunks only after the common short probe path.
effect(mmap) fn p2_bind_probe_chunk_s(status:int, _i:int, m:int) -> int =
  (status != 0) ? status : iterate(p2_bind_probe_s, 128, 0, m);

/// Find an exact current-root call ID and spelling; absence records its insertion bucket.
effect(mmap) fn p2_binding_find(m:int, cid:int, ptr:int, len:int) -> int =
  (len <= 0 || len > 128 || cid < 0 || p2_bind_g(m, 0) <= 0) ? 0 : (
    let h = w28_sttb_hash_slice(m, ptr, len) in
    let at = (h ^ (cid * 6364136223846793005)) & 8191 in
    let q = p2_bind_s(m, 16, cid) + p2_bind_s(m, 24, h) + p2_bind_s(m, 32, ptr) +
            p2_bind_s(m, 40, len) + p2_bind_s(m, 48, at) + p2_bind_s(m, 56, 0) +
            p2_bind_s(m, 64, 0) in
    let fast = iterate(p2_bind_probe_s, 8, q & 0, m) in
    let status = (fast != 0) ? fast : iterate(p2_bind_probe_chunk_s, 64, 0, m) in
    (status == 2) ? p2_bind_g(m, 64) : (status == 1) ? 0 :
      (let bad = p2_err(m, 23) in (0 - 1) + (bad & 0))
  );

/// Register one exact binding; retain legacy first type and monotonic local identity.
effect(mmap) fn p2_register_binding(m:int, cid:int, ptr:int, len:int, ty:int, local:int) -> int =
  let off = ptr - (m + o_merged()) in let mlen = p2_g(m, 24) in
  (p2_g(m, 0) != 0) ? 0 :
  (p2_bind_g(m, 0) <= 0 || cid < 0 || ty < 0 || local < 0 || local > 1 ||
   len <= 0 || len > 128 || off < 0 || off > mlen || len > mlen - off) ? p2_err(m, 32) : (
    let found = p2_binding_find(m, cid, ptr, len) in
    (found < 0 || p2_g(m, 0) != 0) ? 0 :
    (found > 0) ? (
      let row = m + o_p2_bind_rows() + (found - 1) * 48 in
      let t = (buf_u64(row, 32) == 0 && ty > 0) ? w28_sttb_p64(row, 32, ty) : 0 in
      // An ordinary later declaration is not a use of the expired iterator.
      // Same-spelling declarations while still inside the old scope retain its
      // bound. Their identity/outer restoration remains a separate milestone.
      let flags = buf_u64(row, 40) in
      let end = flags / 2 in
      let kept = (end > 0 && off < end) ? flags : (flags & 1) in
      let l = (local != 0) ? w28_sttb_p64(row, 40, kept | 1) : 0 in
      (t + l) & 0
    ) : (
      let n = p2_bind_count(m) in
      (n >= 4096) ? p2_err(m, 23) : (
        let row = m + o_p2_bind_rows() + n * 48 in
        let slot = m + o_p2_bind_buckets() + p2_bind_g(m, 80) * 16 in
        let r = w28_sttb_p64(row, 0, cid) + w28_sttb_p64(row, 8, p2_bind_g(m, 24)) +
                w28_sttb_p64(row, 16, off) + w28_sttb_p64(row, 24, len) +
                w28_sttb_p64(row, 32, ty) + w28_sttb_p64(row, 40, local) in
        let b = w28_sttb_p64(slot + (r & 0), 8, n + 1) in
        let g = w28_sttb_p64(slot + (b & 0), 0, p2_bind_g(m, 0)) in
        (p2_bind_s(m, 8, n + 1) + g) & 0
      )
    )
  );

/// Return an exact binding usable at this original source token.
effect(mmap) fn p2_binding_use(m:int, cid:int, ptr:int, len:int) -> int =
  let r = p2_binding_find(m, cid, ptr, len) in
  (r <= 0) ? r : (
    let end = buf_u64(m + o_p2_bind_rows() + (r - 1) * 48, 40) / 2 in
    (end > 0 && ptr - (m + o_merged()) >= end) ?
      (let bad = p2_err(m, 32) in bad & 0) : r
  );

/// Return the first declared type of an exact in-scope binding, or zero for absence.
effect(mmap) fn p2_binding_type(m:int, cid:int, ptr:int, len:int) -> int =
  let r = p2_binding_use(m, cid, ptr, len) in
  (r > 0) ? buf_u64(m + o_p2_bind_rows() + (r - 1) * 48, 32) : 0;

/// Return whether an exact in-scope binding is a hygienically introduced local.
effect(mmap) fn p2_binding_local(m:int, cid:int, ptr:int, len:int) -> int =
  let r = p2_binding_use(m, cid, ptr, len) in
  (r > 0) ? (buf_u64(m + o_p2_bind_rows() + (r - 1) * 48, 40) & 1) : 0;

/// Predicate helper checking kw let.
effect(mmap) fn is_kw_let(p:int, l:int) -> int = (l == 3 && w28_sttb_ub(p, 0) == 108 && w28_sttb_ub(p, 1) == 101 && w28_sttb_ub(p, 2) == 116) ? 1 : 0;

// Original-source lexical identity workspace. The bridge allocates one
// additional bounded 4 MiB arena for occurrence mapping before expansion.
// Declaration metadata is immutable except activation links and alpha flag.
// Direct declaration-environment library callers without a workspace retain
// their existing formal-binder ABI. Original source bytes are never rewritten.
// map[262144] u64 [0,2097152); 16384 rows*64 [2097152,3145728);
// Exact names reuse the existing generation-scoped p2 binding registry;
// 64 scopes*128 [3538944,3547136), independent of its typed phase.
// state [3548160,3548672); salt bitmap [3548800,3549056).

/// Locate the original-source lexical workspace pointer in the bridge arena.
fn o_p2_lex_link() -> int = 4067000;
/// Locate dense source-byte occurrence identity map in the lexical workspace.
fn o_lex_map() -> int = 0;
/// Locate immutable lexical declaration rows.
fn o_lex_rows() -> int = 2097152;
/// Locate lexical frame storage.
fn o_lex_frames() -> int = 3538944;
/// Locate lexical resolver control and query state.
fn o_lex_state() -> int = 3548160;
/// Locate the fresh-name salt bitmap.
fn o_lex_salts() -> int = 3548800;

/// Return optional lexical workspace; zero preserves direct library binder calls.
effect(mmap) fn p2_lex_mem(m:int) -> int = buf_u64(m + o_p2_lex_link(), 0);
/// Read one lexical resolver state word.
effect(mmap) fn p2_lex_g(m:int, o:int) -> int = buf_u64(p2_lex_mem(m) + o_lex_state(), o);
/// Write one lexical resolver state word.
effect(mmap) fn p2_lex_s(m:int, o:int, v:int) -> int = w28_sttb_p64(p2_lex_mem(m) + o_lex_state(), o, v);
/// Locate one declaration row by its nonzero source identity.
effect(mmap) fn p2_lex_row(m:int, id:int) -> int = p2_lex_mem(m) + o_lex_rows() + (id - 1) * 64;
/// Locate one lexical scope frame.
effect(mmap) fn p2_lex_frame(m:int, d:int) -> int = p2_lex_mem(m) + o_lex_frames() + d * 128;

/// Resolve an authored identifier occurrence by its exact original-source byte offset.
effect(mmap) fn p2_lex_id(m:int, ptr:int, len:int) -> int =
  let lm = p2_lex_mem(m) in let off = ptr - (m + o_merged()) in
  (lm <= 0 || off < 0 || off >= p2_g(m, 24) || len <= 0 || len > p2_g(m, 24) - off) ?
    0 : buf_u64(lm + o_lex_map(), off * 8);

/// Annotate one exact source occurrence; conflicting annotations are invalid.
effect(mmap) fn p2_lex_record(m:int, ptr:int, len:int, id:int) -> int =
  let off = ptr - (m + o_merged()) in let lm = p2_lex_mem(m) in
  (lm <= 0 || off < 0 || off >= p2_g(m, 24) || len <= 0 ||
   len > p2_g(m, 24) - off || id <= 0 || id > p2_lex_g(m, 0)) ?
    p2_err(m, 32) : (
      let old = buf_u64(lm + o_lex_map(), off * 8) in
      (old != 0 && old != id) ? p2_err(m, 32) :
        w28_sttb_p64(lm + o_lex_map(), off * 8, id) & 0
    );

/// Return whether this exact declaration needs a fresh alpha name.
effect(mmap) fn p2_lex_alpha(m:int, id:int) -> int =
  (p2_lex_mem(m) > 0 && id > 0 && id <= p2_lex_g(m, 0)) ?
    (buf_u64(p2_lex_row(m, id), 56) & 1) : 0;

/// Locate the temporary lexical name row (active ID at 32, expiry history at 40).
fn p2_lex_name_row(m:int, id:int) -> int = m + o_p2_bind_rows() + (id - 1) * 48;

/// Find or insert one exact authored spelling in the current lexical generation.
effect(mmap) fn p2_lex_name_slot(m:int, ptr:int, len:int) -> int =
  let found = p2_binding_find(m, 0, ptr, len) in
  (found != 0) ? found : (
    let add = p2_register_binding(m, 0, ptr, len, 0, 0) in
    (p2_g(m, 0) != 0) ? 0 : p2_bind_count(m) + (add & 0)
  );

/// Allocate a declaration but do not activate it until its initializer/body boundary.
/// Same-frame repeats deliberately retain the existing first binding policy.
effect(mmap) fn p2_lex_declare(m:int, ptr:int, len:int, scope:int, flags:int) -> int =
  let off = ptr - (m + o_merged()) in
  (len <= 0 || len > 128 || off < 0 || len > p2_g(m, 24) - off || scope <= 0) ?
    (let bad = p2_err(m, 32) in bad & 0) : (
      let name = p2_lex_name_slot(m, ptr, len) in
      (name <= 0 || p2_g(m, 0) != 0) ? 0 : (
        let slot = p2_lex_name_row(m, name) in let top = buf_u64(slot, 32) in
        (top > 0 && buf_u64(p2_lex_row(m, top), 24) == scope) ?
          p2_lex_record(m, ptr, len, top) & 0 : (
          let n = p2_lex_g(m, 0) in
          (n >= 16384) ? p2_err(m, 23) : (
            let id = n + 1 in let row = p2_lex_row(m, id) in
            let w = w28_sttb_p64(row, 24, scope) + w28_sttb_p64(row, 32, top) +
                    w28_sttb_p64(row, 40, 0) + w28_sttb_p64(row, 48, name) +
                    w28_sttb_p64(row, 56, (top > 0) ? (flags & 3) : flags) in
            let c = p2_lex_s(m, 0, id) in
            id + (p2_lex_record(m + ((w + c) & 0), ptr, len, id) & 0)
          )
        )
      )
    );

/// Activate a declaration only when its initializer has ended or its body begins.
effect(mmap) fn p2_lex_activate(m:int, f:int, id:int) -> int =
  (id <= 0) ? 0 : (
    let row = p2_lex_row(m, id) in let slot = p2_lex_name_row(m, buf_u64(row, 48)) in
    (buf_u64(row, 24) != buf_u64(f, 0) || buf_u64(slot, 32) != buf_u64(row, 32)) ?
      p2_err(m, 32) : (
        w28_sttb_p64(row, 40, buf_u64(f, 8)) + w28_sttb_p64(slot, 32, id) +
        w28_sttb_p64(slot, 40, 0) + w28_sttb_p64(f, 8, id) + w28_sttb_p64(f, 16, buf_u64(f, 16) + 1)
      ) & 0
  );

/// Restore one previous nearest declaration when leaving its authored scope.
effect(mmap) fn p2_lex_restore_s(head:int, _i:int, m:int) -> int =
  (head <= 0 || p2_g(m, 0) != 0) ? 0 : (
    let row = p2_lex_row(m, head) in let slot = p2_lex_name_row(m, buf_u64(row, 48)) in
    (buf_u64(slot, 32) != head) ? (let bad = p2_err(m, 32) in bad & 0) : (
      let prior = buf_u64(row, 32) in
      // Preserve the established helper-iterator diagnostic only when no
      // enclosing binding is restored. Other exited scalar uses remain
      // the ordinary canonical undefined-local category.
      let expired = (prior == 0 && (buf_u64(row, 56) & 4) != 0) ? head : 0 in
      let z = w28_sttb_p64(slot, 32, prior) + w28_sttb_p64(slot, 40, expired) in
      buf_u64(row, 40) + (z & 0)
    )
  );

/// Close a lexical scope, removing all activated declarations in reverse order.
effect(mmap) fn p2_lex_pop(m:int, f:int) -> int =
  let rest = iterate(p2_lex_restore_s, buf_u64(f, 16), buf_u64(f, 8), m) in
  (rest != 0) ? p2_err(m, 32) : 0;

/// Create a fresh lexical scope identity without activating any declarations.
effect(mmap) fn p2_lex_new_scope(m:int) -> int =
  let n = p2_lex_g(m, 16) + 1 in n + (p2_lex_s(m, 16, n) & 0);

/// Initialize one lexical frame's statement and activation state.
effect(mmap) fn p2_lex_init_frame(m:int, d:int, scope:int) -> int =
  let f = p2_lex_frame(m, d) in
  (w28_sttb_p64(f, 0, scope) + w28_sttb_p64(f, 8, 0) + w28_sttb_p64(f, 16, 0) +
   w28_sttb_p64(f, 24, 0) + w28_sttb_p64(f, 32, 0) + w28_sttb_p64(f, 40, 0) +
   w28_sttb_p64(f, 48, 0) + w28_sttb_p64(f, 56, 0) + w28_sttb_p64(f, 64, 0) +
   w28_sttb_p64(f, 72, 0)) & 0;

/// Record a reference to the nearest active source declaration.
/// A pending scalar self-initializer gets a fresh declaration name, leaving
/// the unresolved RHS spelling to the canonical checker (including enum literals).
effect(mmap) fn p2_lex_ref(m:int, f:int, ptr:int, len:int) -> int =
  let found = p2_binding_find(m, 0, ptr, len) in
  (found <= 0) ? 0 : (
    let slot = p2_lex_name_row(m, found) in let top = buf_u64(slot, 32) in
    (top > 0) ? p2_lex_record(m, ptr, len, top) : (
      let pending = buf_u64(f, 48) in
      (pending > 0 && buf_u64(p2_lex_row(m, pending), 48) == found &&
       (buf_u64(p2_lex_row(m, pending), 56) & 2) != 0) ?
        w28_sttb_p64(p2_lex_row(m, pending), 56, buf_u64(p2_lex_row(m, pending), 56) | 1) & 0 :
        // The upstream helper expiry gate distinguishes later ordinary use
        // (rc32) from a later loop-bound expression's canonical rc22.
        (buf_u64(slot, 40) > 0 && buf_u64(f, 32) != 2) ? p2_err(m, 32) : 0
    )
  );

/// Mark an authored occurrence of the generated-name prefix and three-digit salt.
effect(mmap) fn p2_lex_salt_scan_s(acc:int, i:int, m:int) -> int =
  let p = m + o_merged() + i in
  (i + 11 > p2_g(m, 24) || w28_sttb_ub(p, 0) != 95 || w28_sttb_ub(p, 1) != 95 ||
   w28_sttb_ub(p, 2) != 103 || w28_sttb_ub(p, 3) != 115 || w28_sttb_ub(p, 4) != 108 ||
   w28_sttb_ub(p, 5) != 101 || w28_sttb_ub(p, 6) != 120 || w28_sttb_ub(p, 10) != 95) ? acc : (
    let a = w28_sttb_ub(p, 7) - 48 in let b = w28_sttb_ub(p, 8) - 48 in let c = w28_sttb_ub(p, 9) - 48 in
    let n = a * 100 + b * 10 + c in
    (a < 0 || a > 9 || b < 0 || b > 9 || c < 0 || c > 9 || n > 255) ? acc :
      acc + (w28_sttb_sb(p2_lex_mem(m) + o_lex_salts(), n, 1) & 0)
  );

/// Choose a prefix salt absent anywhere in the authored source.
effect(mmap) fn p2_lex_salt_choose_s(found:int, i:int, m:int) -> int =
  (found >= 0) ? found :
  (w28_sttb_ub(p2_lex_mem(m) + o_lex_salts(), i) == 0) ? i : found;

/// Select a collision-free compiler alpha namespace from a bounded salt domain.
effect(mmap) fn p2_lex_choose_salt(m:int) -> int =
  let scan = iterate(p2_lex_salt_scan_s, p2_g(m, 24), 0, m) in
  let salt = iterate(p2_lex_salt_choose_s, 256, (0 - 1) + (scan & 0), m) in
  (salt < 0) ? p2_err(m, 23) : p2_lex_s(m, 88, salt) & 0;

/// Keep legacy non-scalar call keys separate from bounded scalar scope identities.
/// Expansion call IDs are bounded by the 262144-byte expanded source workspace.
/// Scalar keys start above 2^32 and pair a call with a nonzero exact identity.
effect(mmap) fn p2_lex_registry_key(m:int, cid:int, ptr:int, len:int) -> int =
  let id = p2_lex_id(m, ptr, len) in
  (id > 0 && (buf_u64(p2_lex_row(m, id), 56) & 2) != 0) ?
    4294967296 + cid * 16385 + id : cid;

/// Register a formal/local under its resolved declaration identity without changing direct library ABI.
effect(mmap) fn p2_lex_register(m:int, cid:int, ptr:int, len:int, ty:int, local:int) -> int =
  (p2_lex_mem(m) > 0 && p2_lex_id(m, ptr, len) == 0) ? p2_err(m, 32) :
    p2_register_binding(m, p2_lex_registry_key(m, cid, ptr, len), ptr, len, ty, local);

/// Register a resolved loop declaration and retain the upstream integer-helper
/// exclusive source-end proof on the exact call/declaration registry key.
effect(mmap) fn p2_lex_register_loop(m:int,cid:int,ptr:int,len:int,header:int,scalar:int) -> int =
  (p2_lex_mem(m) > 0 && p2_lex_id(m,ptr,len) == 0) ? p2_err(m,32) : (
    let key = p2_lex_registry_key(m,cid,ptr,len) in
    (cid > 0 && scalar != 0) ? p2_register_loop_binding(m,key,ptr,len,header) :
      p2_register_binding(m,key,ptr,len,0,(cid > 0) ? 1 : 0)
  );

/// Emit the fresh source alpha name without embedding an unbounded authored identifier.
effect(mmap) fn p2_lex_emit_alpha_src(m:int, cid:int, id:int) -> int =
  let s = p2_lex_g(m, 88) in
  (src_b4(m, 95, 95, 103, 115) + src_b3(m, 108, 101, 120) +
   src_b3(m, 48 + s / 100, 48 + (s / 10) % 10, 48 + s % 10) +
   src_b(m, 95) + src_i64(m, cid) + src_b(m, 95) + src_i64(m, id)) & 0;


/// Classify only scalar declaration types for the scoped alpha-renaming milestone.
effect(mmap) fn p2_lex_scalar_flags(m:int, ptr:int, len:int) -> int =
  let t = parse_type_code(ptr, len) in
  let owner = (t == 0) ? p2_enum_type(m, ptr, len) : 0 in
  (t == 1 || t == 3 || owner >= 4) ? 2 : 0;

/// Recognize the existing contextual match token without changing expression typing.
effect(mmap) fn p2_lex_is_match(p:int, n:int) -> int =
  (n == 5 && w28_sttb_ub(p, 0) == 109 && w28_sttb_ub(p, 1) == 97 &&
   w28_sttb_ub(p, 2) == 116 && w28_sttb_ub(p, 3) == 99 && w28_sttb_ub(p, 4) == 104) ? 1 : 0;

/// Annotate variable occurrences only, not function names, type/field qualifiers or patterns.
effect(mmap) fn p2_lex_ref_token(m:int, f:int, ptr:int, len:int) -> int =
  let off = ptr - (m + o_merged()) in
  let prev_dot = (off > 0 && w28_sttb_ub(ptr, 0 - 1) == 46 &&
    !(off > 1 && w28_sttb_ub(ptr, 0 - 2) == 46)) ? 1 : 0 in
  let saved = p2_g(m, 88) in let next = p2_peek(m) in
  let dot = (next == 46 && !(p2_g(m, 88) + 1 < p2_g(m, 96) &&
    w28_sttb_ub(p2_g(m, 136), p2_g(m, 88) + 1) == 46)) ? 1 : 0 in
  let z = p2_s(m, 88, saved) in
  (prev_dot != 0 || dot != 0 || next == 40 ||
   (p2_lex_is_match(ptr, len) != 0 && bslice_is_alpha_us(next) != 0)) ? z & 0 :
    p2_lex_ref(m + (z & 0), f, ptr, len);

/// Collect a let declaration's name/type span while leaving its initializer inactive.
effect(mmap) fn p2_lex_start_let(m:int, d:int, f:int) -> int =
  let n = p2_read_id(m) in let name = p2_g(m, 136) + p2_g(m, 104) in
  (n <= 0 || p2_peek(m) != 58) ? (let bad = p2_err(m, 32) in 1) : (
    let a = p2_s(m, 88, p2_g(m, 88) + 1) in
    let tn = p2_read_id(m + (a & 0)) in let tp = p2_g(m, 136) + p2_g(m, 104) in
    (tn <= 0) ? (let bad = p2_err(m, 32) in 1) : (
      let scalar = p2_lex_scalar_flags(m, tp, tn) in
      let flags = scalar | ((d > 0 && scalar != 0) ? 1 : 0) in
      let id = p2_lex_declare(m, name, n, buf_u64(f, 0), flags) in
      (w28_sttb_p64(f, 24, 1) + w28_sttb_p64(f, 32, 0) + w28_sttb_p64(f, 40, 0) +
       w28_sttb_p64(f, 48, id) + w28_sttb_p64(f, 56, 1)) & 0
    )
  );

/// Reserve a loop-local declaration while its bounds still resolve in the outer scope.
effect(mmap) fn p2_lex_start_for(m:int, f:int) -> int =
  let explicit = (p2_peek(m) == 40) ? 1 : 0 in
  let a = (explicit != 0) ? p2_s(m, 88, p2_g(m, 88) + 1) : 0 in
  let n = p2_read_id(m + (a & 0)) in let ptr = p2_g(m, 136) + p2_g(m, 104) in
  let delimiter = (explicit != 0) ? 1 : (
    let k = p2_read_id(m) in is_kw_in(p2_g(m, 136) + p2_g(m, 104), k)
  ) in
  (n <= 0 || delimiter == 0) ? (let bad = p2_err(m, 32) in 1) : (
    let scope = p2_lex_new_scope(m) in
    let fi = p2_lex_g(m, 96) in
    let int_helper = (fi >= 0 && fi < p2_g(m, 40) && buf_u64(m + o_fns() + fi * 576, 16) == 1) ? 4 : 0 in
    let id = p2_lex_declare(m, ptr, n, scope, 3 | int_helper) in
    (w28_sttb_p64(f, 24, 1) + w28_sttb_p64(f, 32, 2) + w28_sttb_p64(f, 40, explicit) +
     w28_sttb_p64(f, 64, id) + w28_sttb_p64(f, 72, scope)) & 0
  );

/// Start an authored statement, recording only genuine variable token occurrences.
effect(mmap) fn p2_lex_start_stmt(m:int, d:int, f:int) -> int =
  let n = p2_read_id(m) in let ptr = p2_g(m, 136) + p2_g(m, 104) in
  (n <= 0) ? (let bad = p2_err(m, 32) in 1) :
  (is_kw_let(ptr, n) != 0) ? p2_lex_start_let(m, d, f) :
  (is_kw_for(ptr, n) != 0) ? p2_lex_start_for(m, f) : (
    let control = (is_kw_if(ptr, n) != 0 || is_kw_else(ptr, n) != 0 ||
                   is_kw_while_bounded(ptr, n) != 0 || is_kw_while(ptr, n) != 0) ? 1 : 0 in
    let z = (control == 0 && is_kw_return(ptr, n) == 0) ? p2_lex_ref_token(m, f, ptr, n) : 0 in
    (w28_sttb_p64(f, 24, 1) + w28_sttb_p64(f, 32, control) +
     w28_sttb_p64(f, 40, 0) + z) & 0
  );

/// Enter an authored control block and activate its reserved loop variable, if any.
effect(mmap) fn p2_lex_open_block(m:int, d:int, f:int, p:int) -> int =
  (d >= 63) ? (let bad = p2_err(m, 23) in 1) : (
    let is_loop = (buf_u64(f, 32) == 2) ? 1 : 0 in
    let scope = (is_loop != 0) ? buf_u64(f, 72) : p2_lex_new_scope(m) in
    let a = p2_lex_init_frame(m, d + 1, scope) in
    let child = p2_lex_frame(m, d + 1) in
    let v = (is_loop != 0) ? p2_lex_activate(m + (a & 0), child, buf_u64(f, 64)) : 0 in
    (p2_lex_s(m, 24, d + 1) + p2_s(m, 88, p + 1) + a + v +
     w28_sttb_p64(f, 64, 0) + w28_sttb_p64(f, 72, 0)) & 0
  );

/// Leave an authored scope and restore every previous active spelling.
effect(mmap) fn p2_lex_close_block(m:int, d:int, f:int, p:int) -> int =
  (d <= 0 || buf_u64(f, 24) != 0) ? (let bad = p2_err(m, 32) in 1) : (
    let a = p2_lex_pop(m, f) in let parent = p2_lex_frame(m, d - 1) in
    (p2_lex_s(m, 24, d - 1) + p2_s(m, 88, p + 1) + a +
     w28_sttb_p64(parent, 24, 0) + w28_sttb_p64(parent, 32, 0) +
     w28_sttb_p64(parent, 40, 0)) & 0
  );

/// Consume one statement token, delaying activation until a complete initializer.
effect(mmap) fn p2_lex_stmt_token(m:int, d:int, f:int, p:int, c:int) -> int =
  let h = buf_u64(f, 32) in let pd = buf_u64(f, 40) in
  (buf_u64(f, 56) != 0) ? (
    (c == 61) ? (w28_sttb_p64(f, 56, 0) + p2_s(m, 88, p + 1)) & 0 :
    (c == 59 || c == 125) ? (let bad = p2_err(m, 32) in 1) :
      p2_s(m, 88, p + 1) & 0
  ) :
  (c == 34) ? p2_skip_string(m) :
  (c == 59) ? (
    (pd != 0 || h != 0) ? (let bad = p2_err(m, 32) in 1) : (
      let a = p2_lex_activate(m, f, buf_u64(f, 48)) in
      (w28_sttb_p64(f, 24, 0) + w28_sttb_p64(f, 48, 0) + p2_s(m, 88, p + 1) + a) & 0
    )
  ) :
  (c == 123) ? ((h != 0 && pd == 0) ? p2_lex_open_block(m, d, f, p) : p2_sc_skip_expr_braces(m)) :
  (c == 125) ? (let bad = p2_err(m, 32) in 1) :
  (bslice_is_alpha_us(c) != 0) ? (
    let n = p2_read_id(m) in
    p2_lex_ref_token(m, f, p2_g(m, 136) + p2_g(m, 104), n) & 0
  ) : (
    let np = pd + ((c == 40 || c == 91) ? 1 : ((c == 41 || c == 93) ? (0 - 1) : 0)) in
    (np < 0) ? (let bad = p2_err(m, 32) in 1) :
      (w28_sttb_p64(f, 40, np) + p2_s(m, 88, p + 1)) & 0
  );

/// Consume a complete authored comment in bounded chunks without exposing its tail.
effect(mmap) fn p2_lex_skip_comment_chunk_s(done:int,_i:int,m:int) -> int =
  (done != 0) ? done : iterate(p2_skip_line_s,4096,0,m);

/// Scan the exact authored body before any helper expansion or optimizer pass.
effect(mmap) fn p2_lex_scan_s(done:int, _i:int, m:int) -> int =
  (done != 0 || p2_g(m, 0) != 0) ? 1 : (
    let p = p2_g(m, 88) in let e = p2_g(m, 96) in
    let d = p2_lex_g(m, 24) in let f = p2_lex_frame(m, d) in
    (p >= e) ? (
      (d != 0 || buf_u64(f, 24) != 0) ? (let bad = p2_err(m, 32) in 1) :
        1 + (p2_lex_pop(m, f) & 0)
    ) : (
      let b = p2_g(m, 136) in let c = w28_sttb_ub(b, p) in
      (bslice_is_ws(c) != 0) ? p2_s(m, 88, p + 1) & 0 :
      (c == 47 && p + 1 < e && w28_sttb_ub(b, p + 1) == 47) ? (
        let q = p2_s(m, 88, p + 2) in iterate(p2_skip_line_s, 4096, q & 0, m) & 0
      ) :
      (buf_u64(f, 24) == 0) ?
        ((c == 125) ? p2_lex_close_block(m, d, f, p) : p2_lex_start_stmt(m, d, f)) :
      p2_lex_stmt_token(m, d, f, p, c)
    )
  );

/// Bind each already-resolved formal in the function's root lexical scope.
effect(mmap) fn p2_lex_formal_s(done:int, i:int, m:int) -> int =
  (done != 0 || p2_g(m, 0) != 0) ? 1 : (
    let fi = p2_lex_g(m, 96) in let fe = m + o_fns() + fi * 576 in
    let ptr = m + o_merged() + buf_u64(fe, 296 + i * 8) in let len = buf_u64(fe, 424 + i * 8) in
    let ty = buf_u64(fe, 168 + i * 8) in
    let flags = (ty == 1 || ty == 3 || ty >= 4) ? 2 : 0 in let f = p2_lex_frame(m, 0) in
    let id = p2_lex_declare(m, ptr, len, buf_u64(f, 0), flags) in
    p2_lex_activate(m, f, id) & 0
  );

/// Scan one function in an isolated name generation and restore the shared source cursor.
effect(mmap) fn p2_lex_scan_function(m:int, fi:int, bo:int, be:int, npar:int) -> int =
  let p = p2_g(m, 88) in let e = p2_g(m, 96) in
  let scope = p2_lex_new_scope(m) in
  let a = p2_bind_reset(m) + p2_lex_s(m, 24, 0) +
          p2_lex_s(m, 96, fi) + p2_lex_init_frame(m, 0, scope) +
          p2_s(m, 88, bo) + p2_s(m, 96, be) in
  let params = iterate(p2_lex_formal_s, npar, a & 0, m) in
  // The upstream constrained expression body is an implicit return; enter
  // its token scan as an active statement rather than interpreting its
  // first literal/identifier as a statement introducer. Its semicolon
  // closes the authored expression, with no local declaration activation.
  let expression = buf_u64(p2_expr_row(m, (fi < 0) ? 64 : fi), 0) in
  let begin = (expression != 0) ? w28_sttb_p64(p2_lex_frame(m,0),24,1) : 0 in
  let done = iterate(p2_lex_scan_s, 65536, ((params + begin) & 0), m) in
  let complete = (done != 0 && p2_g(m, 88) == be && p2_lex_g(m, 24) == 0) ? 1 : 0 in
  let z = p2_s(m, 88, p) + p2_s(m, 96, e) in
  (p2_g(m, 0) != 0) ? z & 0 : (complete == 0) ? p2_err(m, 32) : z & 0;

/// Resolve each declared helper independently, including unused declarations.
effect(mmap) fn p2_lex_helper_s(done:int, i:int, m:int) -> int =
  (done != 0 || p2_g(m, 0) != 0) ? 1 : (
    let fe = m + o_fns() + i * 576 in let bo = buf_u64(fe, 24) in
    p2_lex_scan_function(m, i, bo, bo + buf_u64(fe, 32), buf_u64(fe, 8)) & 0
  );

/// Prepare the bounded source identity map before any per-root expansion.
effect(mmap) fn p2_lex_prepare(m:int, lm:int) -> int =
  let a = w28_sttb_p64(m + o_p2_lex_link(), 0, lm) in
  let salt = p2_lex_choose_salt(m + (a & 0)) in
  let helpers = iterate(p2_lex_helper_s, p2_g(m, 40), salt & 0, m) in
  let root = (p2_g(m, 0) != 0) ? 0 :
    p2_lex_scan_function(m + (helpers & 0), 0 - 1, p2_g(m, 264), p2_g(m, 264) + p2_g(m, 272), 0) in
  p2_g(m, 0) + (root & 0);


/// Consume a string body without interpreting its code-like bytes during inlining.
effect(mmap) fn p2_string_byte_s(done:int, _i:int, m:int) -> int =
  (done != 0 || p2_g(m, 0) != 0) ? 1 : (
    let p = p2_g(m, 88) in let e = p2_g(m, 96) in
    (p >= e) ? (let bad = p2_err(m, 32) in 1) : (
      let ch = w28_sttb_ub(p2_g(m, 136), p) in
      (ch == 34) ? (1 + (p2_s(m, 88, p + 1) & 0)) :
      (ch == 92 && p + 1 >= e) ? (let bad = p2_err(m, 32) in 1) :
      (p2_s(m, 88, p + ((ch == 92) ? 2 : 1)) & 0)
    )
  );

/// Advance over a quoted token; the ordinary string parser validates escapes.
effect(mmap) fn p2_skip_string(m:int) -> int =
  let a = p2_s(m, 88, p2_g(m, 88) + 1) in
  let done = iterate(p2_string_byte_s, 257, a & 0, m) in
  (done == 0) ? (let bad = p2_err(m, 33) in 1) : (p2_g(m, 0) != 0 ? 1 : 0);

/// Surface-to-TIR bridge internal helper: skip braces s.
effect(mmap) fn skip_braces_s(done:int, _i:int, m:int) -> int =
  let p = p2_g(m, 88) in
  let e = p2_g(m, 96) in
  let b = p2_g(m, 136) in
  (done != 0 || p >= e) ? 1 : (
    let c = w28_sttb_ub(b, p) in
    let d = p2_g(m, 280) in
    (c == 34) ? p2_skip_string(m) :
    (c == 47 && p + 1 < e && w28_sttb_ub(b, p + 1) == 47) ? (
      let _0 = p2_s(m, 88, p + 2) in
      let _1 = iterate(p2_skip_line_s, 4096, _0 & 0, m) in
      0 + (_1 & 0)
    ) :
    (c == 123) ? (let _0 = p2_s(m, 280, d + 1) + p2_s(m, 88, p + 1) in 0 + _0) :
    (c == 125) ? (
      (d == 1) ? 1 : (let _0 = p2_s(m, 280, d - 1) + p2_s(m, 88, p + 1) in 0 + _0)
    ) : (let _0 = p2_s(m, 88, p + 1) in 0 + _0)
  );

/// Locate a for header's authored opening brace using the CFG scanner's
/// punctuation rule. This is a boundary scan only, not expression parsing.
effect(mmap) fn p2_loop_header_s(done:int, _i:int, m:int) -> int =
  let p = p2_g(m, 88) in let e = p2_g(m, 96) in
  (done != 0 || p2_g(m, 0) != 0 || p >= e) ? 1 : (
    let b = p2_g(m, 136) in let c = w28_sttb_ub(b, p) in
    let d = p2_g(m, 280) in
    (c == 34) ? p2_skip_string(m) :
    (c == 47 && p + 1 < e && w28_sttb_ub(b, p + 1) == 47) ? (
      // Share the block scanner's bounded line consumption, not the stricter
      // expression-body phase1 comment profile.
      let q = p2_s(m, 88, p + 2) in
      iterate(p2_skip_line_s, 4096, q & 0, m) & 0
    ) :
    (c == 123) ? ((d == 0) ? 1 :
      (p2_sc_skip_expr_braces(m) + p2_s(m, 280, d)) & 0) :
    (c == 125 || c == 59) ? (let bad = p2_err(m, 32) in 1) : (
      let nd = d + ((c == 40 || c == 91) ? 1 : ((c == 41 || c == 93) ? -1 : 0)) in
      (nd < 0) ? (let bad = p2_err(m, 32) in 1) :
        (p2_s(m, 280, nd) + p2_s(m, 88, p + 1)) & 0
    )
  );

/// Find the exclusive closing-brace offset of a source for body and restore scan state.
effect(mmap) fn p2_loop_body_end(m:int, header:int) -> int =
  let saved = p2_g(m, 88) in let depth = p2_g(m, 280) in
  let a = p2_s(m, 88, header) + p2_s(m, 280, 0) in
  let h = iterate(p2_loop_header_s, 65536, a & 0, m) in
  let open = p2_g(m, 88) in let e = p2_g(m, 96) in
  let b = p2_g(m, 136) in
  let valid = (h != 0 && p2_g(m, 0) == 0 && open < e && w28_sttb_ub(b, open) == 123 && p2_g(m, 280) == 0) ? 1 : 0 in
  let init = (valid != 0) ? p2_s(m, 280, 1) + p2_s(m, 88, open + 1) : 0 in
  let done = (valid != 0) ? iterate(skip_braces_s, 65536, init & 0, m) : 0 in
  let close = p2_g(m, 88) in
  let ok = (done != 0 && p2_g(m, 0) == 0 && close < e && w28_sttb_ub(b, close) == 125 && p2_g(m, 280) == 1) ? 1 : 0 in
  let z = p2_s(m, 88, saved) + p2_s(m, 280, depth) in
  (ok != 0) ? close + 1 + (z & 0) : (let bad = p2_err(m, 32) in bad & 0);

/// Register an integer-result helper loop iterator and bound a new spelling to its body.
/// A prior live spelling is unchanged; shadow/restoration is deliberately not solved here.
effect(mmap) fn p2_register_loop_binding(m:int, cid:int, ptr:int, len:int, header:int) -> int =
  let prior = p2_binding_find(m, cid, ptr, len) in
  let old_end = (prior > 0) ? buf_u64(m + o_p2_bind_rows() + (prior - 1) * 48, 40) / 2 : 0 in
  let off = ptr - (m + o_merged()) in
  let fresh = (prior == 0 || (old_end > 0 && off >= old_end)) ? 1 : 0 in
  let reg = p2_register_binding(m, cid, ptr, len, 0, 1) in
  (p2_g(m, 0) != 0 || fresh == 0) ? reg & 0 : (
    let end = p2_loop_body_end(m + (reg & 0), header) in
    let r = p2_binding_find(m, cid, ptr, len) in
    (end <= off || r <= 0 || p2_g(m, 0) != 0) ? p2_err(m, 32) :
      w28_sttb_p64(m + o_p2_bind_rows() + (r - 1) * 48, 40, end * 2 + 1) & 0
  );

/// Pass-2 lowering helper: read int s.
effect(mmap) fn p2_read_int_s(st:int, _i:int, m:int) -> int =
  let p = p2_g(m, 88) in
  (st != 0 || p >= p2_g(m, 96) || bslice_is_digit(w28_sttb_ub(p2_g(m, 136), p)) == 0) ? 1 : (
    let d = w28_sttb_ub(p2_g(m, 136), p) - 48 in
    let _0 = p2_s(m, 480, p2_g(m, 480) * 10 + d) + p2_s(m, 88, p + 1) in
    0 + _0
  );

/// Match a previous formal name by its exact spelling.
effect(mmap) fn p2_duplicate_param_s(found:int, i:int, m:int) -> int =
  let fe = m + o_fns() + p2_g(m, 184) * 576 in
  let len = p2_g(m, 432) in
  (found != 0 || buf_u64(fe, 424 + i * 8) != len) ? found : (
    let a = p2_s(m, 336, p2_g(m, 424)) + p2_s(m, 344, m + o_merged() + buf_u64(fe, 296 + i * 8)) in
    iterate(p2_enum_name_s, len, 1 + (a & 0), m)
  );

/// Pass-2 lowering helper: parse fn params s.
effect(mmap) fn p2_parse_fn_params_s(done:int, _i:int, m:int) -> int =
  (done != 0 || p2_g(m, 0) != 0) ? 1 : (
    let c = p2_peek(m) in
    (c == 41) ? (let _0 = p2_s(m, 88, p2_g(m, 88) + 1) in 1 + _0) : (
      let _l = p2_read_id(m) in
      let po = p2_g(m, 104) in let pl = p2_g(m, 112) in
      let key = p2_s(m, 424, p2_g(m, 136) + po) + p2_s(m, 432, pl) in
      let duplicate = iterate(p2_duplicate_param_s, p2_g(m, 192), key & 0, m) in
      (pl == 0 || duplicate != 0) ? (let _e = p2_err(m, 32) in 1) :
      (p2_g(m, 192) >= 16) ? (let _e = p2_err(m, 35) in 1) : (
        let c1 = p2_peek(m) in
        (c1 != 58) ? (let _e = p2_err(m, 32) in 1) : (
          let _0 = p2_s(m, 88, p2_g(m, 88) + 1) in
          let _lt = p2_read_id(m) in
          let to = p2_g(m, 104) in let tl = p2_g(m, 112) in
          let pty = p2_signature_type(m, to, tl) in
          let is_sl = is_kw_slice(p2_g(m, 136) + to, tl) in
          let _sl = (is_sl != 0 && p2_peek(m) != 60) ? p2_err(m, 32) :
            (is_sl != 0) ? (
            let _a = p2_s(m, 88, p2_g(m, 88) + 1) in
            let _b = p2_read_id(m) in
            let ep = p2_g(m, 136) + p2_g(m, 104) in let el = p2_g(m, 112) in
            let _v = (is_kw_int(ep, el) == 0 && is_kw_i64(ep, el) == 0) ? p2_err(m, 32) : 0 in
            let _c = (p2_peek(m) == 44) ? p2_s(m, 88, p2_g(m, 88) + 1) : p2_err(m, 32) in
            let _sw = p2_skip_ws(m) in
            let _ns = p2_g(m, 88) in
            let _nr = iterate(p2_read_int_s, 16, p2_s(m, 480, 0) & 0, m) in
            let slen = p2_g(m, 480) in
            let _e = (p2_peek(m) == 62) ? p2_s(m, 88, p2_g(m, 88) + 1) : p2_err(m, 32) in
            (slen <= 0 || slen > 256) ? (let _er = p2_err(m, 33) in 1) :
            (w28_sttb_p64(m + o_fslen() + p2_g(m, 184) * 128, p2_g(m, 192) * 8, slen) + ((_a + _b + _c + _sw + _ns + _nr + _e) & 0)) & 0
          ) : (w28_sttb_p64(m + o_fslen() + p2_g(m, 184) * 128, p2_g(m, 192) * 8, 0) & 0) in
          let fi = p2_g(m, 184) in
          let pi = p2_g(m, 192) in
          (pi >= 16) ? (let _e = p2_err(m, 35) in 1) : (
            let fe = m + o_fns() + fi * 576 in
            let ph = w28_sttb_hash_slice(m, p2_g(m, 136) + po, pl) in
            let _1 = w28_sttb_p64(fe, 40 + pi * 8, ph) + w28_sttb_p64(fe, 168 + pi * 8, pty) +
                     w28_sttb_p64(fe, 296 + pi * 8, po) + w28_sttb_p64(fe, 424 + pi * 8, pl) in
            let _2 = p2_s(m, 192, pi + 1) in
            let next = p2_peek(m) in
            let _cm = (next == 44) ? p2_s(m, 88, p2_g(m, 88) + 1) :
                      (next == 41) ? 0 : p2_err(m, 32) in
            0 + ((_l + _0 + _lt + _sl + _1 + _2 + _cm) & 0)
          )
        )
      )
    )
  );

/// Locate the module containing a merged-source byte offset for diagnostics.
effect(mmap) fn p2_find_module_span_s(found:int, i:int, m:int) -> int =
  found >= 0 ? found : (
    let span = m + o_mod_spans() + i * 16 in
    let pos = p2_g(m, 144) in
    (pos >= buf_u64(span, 0) && pos < buf_u64(span, 8)) ? i : found
  );

/// Return stderr file descriptor 2 for structured surface-to-TIR diagnostics.
effect(pure) fn p2_stderr_fd() -> int = 2;

/// Write the original module path corresponding to a merged declaration offset.
effect(mmap, write) fn p2_write_module_path(m:int, pos:int) -> int =
  let _0 = p2_s(m, 144, pos) in
  let i = iterate(p2_find_module_span_s, p2_g(m, 8), (0 - 1) + (_0 & 0), m) in
  i < 0 ? sys_write(p2_stderr_fd(), "<unknown-module>", 16) : (
    let md = m + o_mods() + i * 64 in
    sys_write(2, m + o_mpool() + buf_u64(md, 8), buf_u64(md, 16))
  );

/// Reject duplicate flat-namespace function definitions before call expansion.
effect(mmap, write) fn p2_duplicate_fn(m:int, prev:int, pos:int, len:int) -> int =
  let _e = p2_err(m, 32) in
  let _a = sys_write(p2_stderr_fd(), "ERR GS_SURFACE_TO_TIR=FAIL code=E_DUPLICATE_FUNCTION name=", 58) in
  let _b = sys_write(2, p2_g(m, 136) + pos + (_a & 0), len) in
  let _c = sys_write(p2_stderr_fd(), " first=", 7) + p2_write_module_path(m, prev) in
  let _d = sys_write(p2_stderr_fd(), " second=", 8) + p2_write_module_path(m, pos) in
  let _n = sys_write(p2_stderr_fd(), "\n", 1) in
  1 + ((_e + _a + _b + _c + _d + _n) & 0);

/// Check the first scalar expression-body profile: every formal is int/i64.
effect(mmap) fn p2_expr_scalar_param_s(done:int, i:int, m:int) -> int =
  (done != 0 || p2_g(m, 0) != 0) ? 1 : (
    let fe = m + o_fns() + p2_g(m, 184) * 576 in
    (buf_u64(fe, 168 + i * 8) == 1) ? 0 : (let bad = p2_err(m, 32) in 1)
  );

/// Consume a complete bounded line comment, never reinterpret its tail as source.
effect(mmap) fn p2_expr_skip_comment(m:int) -> int =
  let q = p2_s(m, 88, p2_g(m, 88) + 2) in
  let done = iterate(p2_skip_line_s, 4096, q & 0, m) in
  (done != 0) ? 0 : (let bad = p2_err(m, 32) in 1);

/// Find the complete scalar expression-body span without consuming its semicolon.
/// This is a conservative token boundary scan, not a second arithmetic parser.
/// Only the current int literals, identifiers, calls, parentheses and +,-,*
/// are admitted; all arithmetic parsing and typing still use ordinary lowering.
effect(mmap) fn p2_expr_span_s(done:int, _i:int, m:int) -> int =
  (done != 0 || p2_g(m, 0) != 0) ? 1 : (
    let p = p2_g(m, 88) in let e = p2_g(m, 96) in
    let b = p2_g(m, 136) in let depth = p2_g(m, 280) in
    (p >= e) ? (let bad = p2_err(m, 32) in 1) : (
      let c = w28_sttb_ub(b, p) in
      (c == 59) ? ((depth == 0) ? 1 : (let bad = p2_err(m, 32) in 1)) :
      (c == 47 && p + 1 < e && w28_sttb_ub(b, p + 1) == 47) ? (
        p2_expr_skip_comment(m)
      ) :
      (c == 40) ? (p2_s(m, 280, depth + 1) + p2_s(m, 88, p + 1)) & 0 :
      (c == 41) ? (
        (depth <= 0) ? (let bad = p2_err(m, 32) in 1) :
        (p2_s(m, 280, depth - 1) + p2_s(m, 88, p + 1)) & 0
      ) :
      (w28_sttb_is_id(c) != 0 || bslice_is_ws(c) != 0 ||
       c == 43 || c == 45 || c == 42 || c == 44) ? p2_s(m, 88, p + 1) & 0 :
      (let bad = p2_err(m, 32) in 1)
    )
  );

/// Register an unambiguous top-level function in the flat imported namespace.
effect(mmap, write) fn p2_reg_top_fn(m:int) -> int =
  let _ln = p2_read_id(m) in
  let no = p2_g(m, 104) in let nl = p2_g(m, 112) in
  let b = p2_g(m, 136) in
  let is_main = is_kw_main_fn(b + no, nl) in
  let h = w28_sttb_hash_slice(m, b + no, nl) in
  let prior = is_main == 0 ? find_fn(m, h) : (0 - 1) in
  let c0 = p2_peek(m) in
  (nl <= 0 || c0 != 40 || is_kw_borrow_if(b + no, nl) != 0) ? (let _e = p2_err(m, 32) in 1) :
  (is_main != 0 && p2_g(m, 256) != 0) ? p2_duplicate_fn(m, p2_g(m, 264), no, nl) :
  prior >= 0 ? p2_duplicate_fn(m, buf_u64(m + o_fns() + prior * 576, 24), no, nl) :
  (is_main == 0 && p2_g(m, 40) >= 64) ? (let bad = p2_err(m, 32) in 1) : (
    let _0 = p2_s(m, 88, p2_g(m, 88) + 1) in
    let fi = p2_g(m, 40) in
    let fe = m + o_fns() + fi * 576 in
    let _init = (is_main == 0) ? (
      w28_sttb_p64(fe, 0, h) + w28_sttb_p64(fe, 552, 1) +
      p2_s(m, 184, fi) + p2_s(m, 192, 0)
    ) : p2_s(m, 192, 0) in
    let _pr = (is_main != 0) ? (
      (p2_peek(m) != 41) ? p2_err(m, 32) : p2_s(m, 88, p2_g(m, 88) + 1)
    ) : iterate(p2_parse_fn_params_s, 20, _init & 0, m) in
    let n_par = p2_g(m, 192) in
    let ch = p2_peek(m) in
    let pos = p2_g(m, 88) in
    let _a1 = (ch == 45 && pos + 1 < p2_g(m, 96) && w28_sttb_ub(b, pos + 1) == 62) ?
      p2_s(m, 88, pos + 2) : p2_err(m, 32) in
    let _rt = p2_read_id(m) in
    let rty = p2_signature_type(m, p2_g(m, 104), p2_g(m, 112)) in
    let rsl = (is_kw_slice(b + p2_g(m, 104), p2_g(m, 112)) != 0) ? p2_slice_result_extent(m) : 0 in
    let rv = (is_main != 0 && rty != 1) ? p2_err(m, 32) : 0 in
    let opening = p2_peek(m) in
    let expr = (opening == 61) ? 1 : 0 in
    let _ob = (opening == 123 || expr != 0) ? p2_s(m, 88, p2_g(m, 88) + 1) : p2_err(m, 32) in
    let boff = p2_g(m, 88) in
    let _sb0 = p2_s(m, 280, 1 - expr) in
    let _sb1 = (expr != 0) ? iterate(p2_expr_span_s, 4096, _sb0 & 0, m) :
                             iterate(skip_braces_s, 65536, _sb0 & 0, m) in
    let bend = p2_g(m, 88) in
    let ending = (expr != 0) ? 59 : 125 in
    let _cb = (bend < p2_g(m, 96) && w28_sttb_ub(b, bend) == ending && (expr == 0 || (bend > boff && bend - boff < 4096))) ?
               p2_s(m, 88, bend + 1) : p2_err(m, 32) in
    let _es = (expr == 0) ? 0 : (rty != 1) ? p2_err(m, 32) :
              (is_main != 0) ? 0 : iterate(p2_expr_scalar_param_s, n_par, 0, m) in
    let er = p2_expr_row(m, (is_main != 0) ? 64 : fi) in
    let _er = w28_sttb_p64(er, 0, expr) + w28_sttb_p64(er, 8, no) + w28_sttb_p64(er, 16, nl) in
    let blen = bend - boff + expr in
    (is_main != 0) ? (
      let _m = p2_s(m, 256, 1) + p2_s(m, 264, boff) + p2_s(m, 272, blen) in
      (_ln + _0 + _pr + _a1 + _rt + rv + _ob + _sb1 + _cb + _es + _er + _m) & 0
    ) : (
      let _f = w28_sttb_p64(fe, 8, n_par) + w28_sttb_p64(fe, 16, rty) + w28_sttb_p64(fe, 24, boff) + w28_sttb_p64(fe, 32, blen) +
               w28_sttb_p64(fe, 560, rsl) + w28_sttb_p64(fe, 568, 0) + p2_s(m, 40, fi + 1) in
      (_ln + _0 + _pr + _a1 + _rt + _ob + _sb1 + _cb + _es + _er + _f) & 0
    )
  );

/// Pass-2 lowering helper: collect top s.
effect(mmap, write) fn p2_collect_top_s(done:int, _i:int, m:int) -> int =
  (done != 0 || p2_g(m, 0) != 0) ? 1 : (
    let c = p2_peek(m) in
    (c == 0) ? 1 : (
      let s0 = p2_g(m, 88) in
      let idl = p2_read_id(m) in
      let p1 = p2_g(m, 136) + p2_g(m, 104) in
      (is_kw_enum(p1, idl) != 0 || is_kw_struct(p1, idl) != 0) ? (
        let _nm = p2_read_id(m) in
        let no = p2_g(m, 104) in let nl = p2_g(m, 112) in
        let _ob = (p2_peek(m) == 123) ? p2_s(m, 88, p2_g(m, 88) + 1) : p2_err(m, 32) in
        let _enum = (is_kw_enum(p1, idl) != 0 && p2_g(m, 0) == 0) ? p2_add_enum_type(m, no, nl) : 0 in
        let _sb0 = p2_s(m, 280, 1) in
        let _sb1 = iterate(skip_braces_s, 16384, _sb0 & 0, m) in
        let eend = p2_g(m, 88) in
        let _cb = (eend < p2_g(m, 96) && w28_sttb_ub(p2_g(m, 136), eend) == 125) ? p2_s(m, 88, eend + 1) : p2_err(m, 32) in
        let _cp = src_slice(m, p2_g(m, 136) + s0, p2_g(m, 88) - s0) + src_b(m, 10) in
        0 + ((_nm + _enum + _ob + _sb1 + _cb + _cp) & 0)
      ) :
      (w28_sttb_is_kw_fn(p1, idl) != 0) ? (p2_reg_top_fn(m) & 0) : (let _e = p2_err(m, 32) in 1)
    )
  );

/// TIR emitter helper: hyg id.
effect(mmap) fn emit_hyg_id(m:int, cid:int, ptr:int, len:int) -> int =
  let id = p2_lex_id(m, ptr, len) in
  (p2_lex_alpha(m, id) != 0) ? p2_lex_emit_alpha_src(m, cid, id) :
  (cid > 0 && p2_binding_local(m, p2_lex_registry_key(m, cid, ptr, len), ptr, len) != 0) ? (
    src_b2(m, 95, 102) + src_i64(m, cid) + src_b(m, 95) + src_slice(m, ptr, len)
  ) : src_slice(m, ptr, len);

/// Surface-to-TIR bridge internal helper: infer arg type.
effect(mmap) fn infer_arg_type(m:int, cid:int, ptr:int, len:int) -> int =
  let save_b = p2_g(m, 136) in
  let save_p = p2_g(m, 88) in
  let save_e = p2_g(m, 96) in
  let _0 = p2_s(m, 136, ptr) + p2_s(m, 88, 0) + p2_s(m, 96, len) in
  let idl = p2_read_id(m) in
  let ty = (idl == 0) ? 1 : (
    let ip = ptr + p2_g(m, 104) in
    (is_kw_arena(ip, idl) != 0) ? 2 :
    (is_kw_f32_from_i64(ip, idl) != 0 || is_kw_f32_from_bits(ip, idl) != 0 ||
     is_kw_f32_add(ip, idl) != 0 || is_kw_f32_sub(ip, idl) != 0 ||
     is_kw_f32_mul(ip, idl) != 0 || is_kw_f32_div(ip, idl) != 0) ? 3 :
    (is_kw_f32_to_i64(ip, idl) != 0 || is_kw_f32_bits(ip, idl) != 0) ? 1 : (
      let _w = p2_skip_ws(m) in
      (p2_g(m, 88) + (_w & 0) >= len) ? (
        let vt = p2_binding_type(m, p2_lex_registry_key(m, cid, ip, idl), ip, idl) in
        (vt > 0) ? vt : 1
      ) : 1
    )
  ) in
  let _1 = p2_s(m, 136, save_b) + p2_s(m, 88, save_p) + p2_s(m, 96, save_e) in
  ty + ((_0 + _1) & 0);

/// TIR emitter helper: rewritten span s.
effect(mmap) fn emit_rewritten_span_s(done:int, _i:int, m:int) -> int =
  let p = p2_g(m, 88) in
  let e = p2_g(m, 96) in
  let b = p2_g(m, 136) in
  (done != 0 || p >= e) ? 1 : (
    let c = w28_sttb_ub(b, p) in
    (c == 34) ? (
      let q = p2_skip_string(m) in
      (q != 0) ? 1 : (src_slice(m, b + p, p2_g(m, 88) - p) & 0)
    ) :
    (bslice_is_alpha_us(c) != 0) ? (
      let prev_dot = (p > 0 && w28_sttb_ub(b, p - 1) == 46 && !(p > 1 && w28_sttb_ub(b, p - 2) == 46)) ? 1 : 0 in
      let idl = p2_read_id(m) in
      let ioff = p2_g(m, 104) in
      let next_dot = (p2_g(m, 88) < e && w28_sttb_ub(b, p2_g(m, 88)) == 46 && !(p2_g(m, 88) + 1 < e && w28_sttb_ub(b, p2_g(m, 88) + 1) == 46)) ? 1 : 0 in
      let _0 = (prev_dot != 0 || next_dot != 0) ? src_slice(m, b + ioff, idl) :
               emit_hyg_id(m, p2_g(m, 200), b + ioff, idl) in
      0 + (_0 & 0)
    ) : (
      let _0 = src_b(m, c) + p2_s(m, 88, p + 1) in
      0 + (_0 & 0)
    )
  );

/// TIR emitter helper: rewritten span.
effect(mmap) fn emit_rewritten_span(m:int, cid:int, ptr:int, len:int) -> int =
  let w28_sttb_sb = p2_g(m, 136) in let sp = p2_g(m, 88) in let se = p2_g(m, 96) in let sc = p2_g(m, 200) in
  let _0 = p2_s(m, 136, ptr) + p2_s(m, 88, 0) + p2_s(m, 96, len) + p2_s(m, 200, cid) in
  let _1 = iterate(emit_rewritten_span_s, 4096, _0 & 0, m) in
  let _2 = p2_s(m, 136, w28_sttb_sb) + p2_s(m, 88, sp) + p2_s(m, 96, se) + p2_s(m, 200, sc) in
  (_1 + _2) & 0;

/// Line buffer helper: b.
effect(mmap) fn lbuf_b(m:int, sp:int, ch:int) -> int =
  let len = p2_g(m, 448) in
  (len >= 4090) ? p2_err(m, 10) :
  (w28_sttb_sb(m + o_lbuf() + sp * 4096, len, ch) + p2_s(m, 448, len + 1)) & 0;

/// Line buffer helper: slice.
effect(mmap) fn lbuf_slice(m:int, sp:int, ptr:int, len:int) -> int =
  let cur = p2_g(m, 448) in
  (len <= 0) ? 0 :
  (cur + len >= 4090) ? p2_err(m, 10) :
  (sttb_copy_n(m + o_lbuf() + sp * 4096 + cur, 0, ptr, 0, len) + p2_s(m, 448, cur + len)) & 0;

/// Line buffer helper: fmt rev.
effect(mmap) fn lbuf_fmt_rev(st:int, i:int, m:int) -> int =
  let cnt = p2_g(m, 488) in
  let sp = p2_g(m, 80) in
  (i >= cnt) ? st : (
    lbuf_b(m, sp, w28_sttb_ub(m + o_p2st() + 512, cnt - 1 - i)) + st
  );

/// Line buffer helper: i64.
effect(mmap) fn lbuf_i64(m:int, sp:int, val:int) -> int =
  let _0 = p2_s(m, 480, val) + p2_s(m, 488, 0) in
  let _1 = iterate(p2_fmt_step, 24, _0 & 0, m) in
  iterate(lbuf_fmt_rev, p2_g(m, 488), (_1 + (sp & 0)) & 0, m) & 0;

/// Borrowed-result formal arguments must be existing names, not new pointer expressions.
effect(mmap) fn p2_borrow_arg_is_name(m:int, ptr:int, len:int) -> int =
  let sb = p2_g(m, 136) in let sp = p2_g(m, 88) in let se = p2_g(m, 96) in
  let a = p2_s(m, 136, ptr) + p2_s(m, 88, 0) + p2_s(m, 96, len) in
  let n = p2_read_id(m) in let z = p2_skip_ws(m) in
  let ok = (n > 0 && p2_g(m, 88) == len) ? 1 : 0 in
  let r = p2_s(m, 136, sb) + p2_s(m, 88, sp) + p2_s(m, 96, se) in
  ok + ((a + z + r) & 0);

/// Register and emit one formal with the same declared type for a call or a proof.
effect(mmap) fn p2_emit_param_decl(m:int, fi:int, i:int, cid:int) -> int =
  let fe = m + o_fns() + fi * 576 in
  let pty = buf_u64(fe, 168 + i * 8) in
  let poff = buf_u64(fe, 296 + i * 8) in
  let plen = buf_u64(fe, 424 + i * 8) in
  let _reg = p2_lex_register(m, cid, m + o_merged() + poff, plen, pty, 1) in
  let _0 = src_b4(m, 108, 101, 116, 32) + src_b2(m, 95, 102) + src_i64(m, cid) +
           src_b(m, 95) + src_slice(m, m + o_merged() + poff, plen) + src_b2(m, 58, 32) in
  let pslen = buf_u64(m + o_fslen() + fi * 128, i * 8) in
  let _1 = (pty == 2 && pslen > 0) ? (
             src_b4(m, 115, 108, 105, 99) + src_b3(m, 101, 60, 105) +
             src_b4(m, 54, 52, 44, 32) + src_i64(m, pslen) + src_b(m, 62)
           ) :
           (pty == 2) ? src_b3(m, 112, 116, 114) :
           (pty == 3) ? src_b3(m, 102, 51, 50) :
           (pty >= 4) ? (
             let row = m + o_p2_enums() + (pty - 4) * 24 in
             src_slice(m, m + o_merged() + buf_u64(row, 8), buf_u64(row, 16))
           ) : src_b3(m, 105, 54, 52) in
  (_reg + _0 + _1) & 0;

/// Admit only the first scalar expression-call argument profile.
/// Each identifier must already have an exact declared int/i64 binding in the
/// caller. Arithmetic parsing remains in ordinary typed lowering; do not
/// silently erase comparison/boolean types or admit nested calls/intrinsics.
effect(mmap) fn p2_expr_actual_step(done:int, _i:int, m:int) -> int =
  (done != 0 || p2_g(m, 0) != 0) ? 1 : (
    let p = p2_g(m, 88) in let e = p2_g(m, 96) in
    let b = p2_g(m, 136) in
    (p >= e) ? 1 : (
      let c = w28_sttb_ub(b, p) in
      (bslice_is_alpha_us(c) != 0) ? (
        let n = p2_read_id(m) in let ptr = b + p2_g(m, 104) in
        let t = p2_binding_type(m, p2_lex_registry_key(m,p2_g(m,200),ptr,n), ptr,n) in
        (t == 1) ? p2_s(m, 280, 1) & 0 : (let bad = p2_err(m, 36) in 1)
      ) :
      (bslice_is_ws(c) != 0) ? p2_s(m, 88, p + 1) & 0 :
      (c == 40 && p2_g(m, 280) != 0) ? (let bad = p2_err(m, 36) in 1) :
      (bslice_is_digit(c) != 0 || c == 40 || c == 41 || c == 43 || c == 45 || c == 42) ?
         (p2_s(m, 88, p + 1) + p2_s(m, 280, 0)) & 0 : (let bad = p2_err(m, 36) in 1)
    )
  );

/// Validate the complete argument span without altering the caller's cursor.
effect(mmap) fn p2_expr_actual(m:int, ptr:int, len:int) -> int =
  (len <= 0 || len > 4096) ? p2_err(m, 32) : (
    let sb = p2_g(m, 136) in let sp = p2_g(m, 88) in let se = p2_g(m, 96) in
    // Reuse the now-idle argument scan scratch word as an after-identifier flag.
    // Preserve it exactly; whitespace may not conceal a nested-call spelling.
    let saved = p2_g(m, 280) in
    let a = p2_s(m, 136, ptr) + p2_s(m, 88, 0) + p2_s(m, 96, len) + p2_s(m, 280, 0) in
    let done = iterate(p2_expr_actual_step, 4096, a & 0, m) in
    let ok = p2_g(m, 88) == len in
    let z = p2_s(m, 136, sb) + p2_s(m, 88, sp) + p2_s(m, 96, se) + p2_s(m, 280, saved) in
    (ok && p2_g(m, 0) == 0) ? ((done + z) & 0) : p2_err(m, 36)
  );

/// TIR emitter helper: param bind s.
effect(mmap) fn emit_param_bind_s(done:int, i:int, m:int) -> int =
  let fi = p2_g(m, 184) in
  let fe = m + o_fns() + fi * 576 in
  (done != 0 || p2_g(m, 0) != 0 || i >= buf_u64(fe, 8)) ? 1 : (
    let ao = buf_u64(m + o_call_ao(), i * 8) in
    let al = buf_u64(m + o_call_al(), i * 8) in
    let b = p2_g(m, 136) in
    let caller_cid = p2_g(m, 200) in
    let new_cid = p2_g(m, 72) - 1 in
    let expr = buf_u64(p2_expr_row(m, fi), 0) in
    let guarded = (expr != 0) ? p2_expr_actual(m, b + ao, al) : 0 in
    (expr != 0 && p2_g(m, 0) != 0) ? 1 + (guarded & 0) : (
      let aty = infer_arg_type(m + (guarded & 0), caller_cid, b + ao, al) in
      let pty = buf_u64(fe, 168 + i * 8) in
      ((aty != pty && !(pty >= 4 && aty == 1)) ||
       (buf_u64(fe, 16) == 2 && (buf_u64(fe, 568) & (1 << i)) != 0 &&
        p2_borrow_arg_is_name(m, b + ao, al) == 0)) ? (let _e = p2_err(m, 36) in 1) : (
        let _d = p2_emit_param_decl(m, fi, i, new_cid) in
        let _2 = src_b3(m + (_d & 0), 32, 61, 32) + emit_rewritten_span(m, caller_cid, b + ao, al) + src_b2(m, 59, 10) in
        0 + ((_d + _2) & 0)
      )
    )
  );

/// Emit a result binding retaining the nominal enum owner in Surface lowering.
effect(mmap) fn p2_emit_result_decl(m:int, ty:int, cid:int) -> int =
  let a = src_b3(m, 108, 101, 116) + src_b3(m, 32, 95, 114) + src_i64(m, cid) in
  (ty < 4) ? (
    a + src_b4(m, 58, 32, 105, 54) + src_b4(m, 52, 32, 61, 32) + src_b3(m, 48, 59, 10)
  ) : (
    // A well-typed initial storage value is overwritten by the proven terminal
    // return before the caller uses it. It is not an observable default return.
    let row = m + o_p2_enums() + (ty - 4) * 24 in
    let first = m + o_p2_enum_first() + (ty - 4) * 16 in
    let np = m + o_merged() + buf_u64(row, 8) in let nl = buf_u64(row, 16) in
    a + src_b2(m, 58, 32) + src_slice(m, np, nl) + src_b3(m, 32, 61, 32) +
        src_slice(m, np, nl) + src_b(m, 46) +
        src_slice(m, m + o_merged() + buf_u64(first, 0), buf_u64(first, 8)) + src_b2(m, 59, 10)
  );

/// Find the first formal index in a nonempty proven bitset.
fn p2_first_borrow_s(found:int, i:int, mask:int) -> int =
  (found >= 0) ? found : ((mask & (1 << i)) != 0) ? i : found;

/// Determine whether the proven set contains exactly one formal.
fn p2_single_borrow(mask:int) -> int =
  (mask > 0 && (mask & (mask - 1)) == 0) ? 1 : 0;

/// Append the singleton caller alias, avoiding result storage where possible.
effect(mmap) fn p2_emit_borrow_alias(m:int, sp:int, cid:int, fe:int) -> int =
  let i = iterate(p2_first_borrow_s, 16, 0 - 1, buf_u64(fe, 568)) in
  let po = buf_u64(fe, 296 + i * 8) in let pl = buf_u64(fe, 424 + i * 8) in
  (lbuf_b(m, sp, 95) + lbuf_b(m, sp, 102) + lbuf_i64(m, sp, cid) +
   lbuf_b(m, sp, 95) + lbuf_slice(m, sp, m + o_merged() + po, pl)) & 0;

/// Emit the internal scalar ordinal identifier.
effect(mmap) fn p2_borrow_ord(m:int, cid:int) -> int =
  src_b3(m, 95, 98, 114) + src_i64(m, cid);

/// Emit one hygienic temporary capability name from the result choice fold.
effect(mmap) fn p2_borrow_temp(m:int, cid:int, i:int) -> int =
  src_b3(m, 95, 98, 99) + src_i64(m, cid) + src_b(m, 95) + src_i64(m, i);

/// Emit the hygienic formal identifier exactly as parameter binding does.
effect(mmap) fn p2_borrow_formal(m:int, cid:int, fe:int, i:int) -> int =
  src_b2(m, 95, 102) + src_i64(m, cid) + src_b(m, 95) +
    src_slice(m, m + o_merged() + buf_u64(fe, 296 + i * 8), buf_u64(fe, 424 + i * 8));

/// Emit the exact fixed-width slice annotation used by the capability checker.
effect(mmap) fn p2_borrow_ty(m:int, width:int) -> int =
  src_b2(m, 58, 32) + src_b4(m, 115, 108, 105, 99) + src_b4(m, 101, 60, 105, 54) +
    src_b3(m, 52, 44, 32) + src_i64(m, width) + src_b4(m, 62, 32, 61, 32);

/// Start a borrowed call, recording its independently checked return leaves.
effect(mmap) fn p2_open_borrow(m:int, sp:int, cid:int, fi:int) -> int =
  let fe = m + o_fns() + fi * 576 in let mask = buf_u64(fe, 568) in
  let row = m + o_p2_borrow_frames() + (sp + 1) * 24 in
  let count = buf_u64(m + o_p2_borrow_counts() + fi * 8, 0) in
  let a = w28_sttb_p64(row, 0, fi) + w28_sttb_p64(row, 8, mask) + w28_sttb_p64(row, 16, count) in
  (mask == 0 || count <= 0) ? p2_err(m, 36) :
  (p2_single_borrow(mask) != 0) ? (a + p2_emit_borrow_alias(m, sp, cid, fe)) & 0 : (
    // The ordinal is scalar storage only. Every terminal arm must write it
    // before the post-CFG immutable capability selection. No address default.
    let b = src_b4(m, 108, 101, 116, 32) + p2_borrow_ord(m, cid) +
            src_b4(m, 58, 32, 105, 54) + src_b4(m, 52, 32, 61, 32) +
            src_b4(m, 45, 49, 59, 10) in
    (a + b + lbuf_b(m, sp, 95) + lbuf_b(m, sp, 114) + lbuf_i64(m, sp, cid)) & 0
  );

/// Check remaining bytes after an exact returned alias token are whitespace.
effect(mmap) fn p2_borrow_ws_s(ok:int, i:int, m:int) -> int =
  (ok != 0 && bslice_is_ws(w28_sttb_ub(p2_g(m, 336), i)) != 0) ? 1 : 0;

/// Compare the actual hygienic call-id digits against their canonical spelling.
effect(mmap) fn p2_borrow_cid_s(ok:int, i:int, m:int) -> int =
  let b = m + o_lbuf() + p2_g(m, 80) * 4096 in
  (ok != 0 && w28_sttb_ub(b, 2 + i) ==
   w28_sttb_ub(m + o_p2st() + 512, p2_g(m, 488) - 1 - i)) ? 1 : 0;

/// Match the emitted return alias to exactly one permitted formal.
effect(mmap) fn p2_match_borrow_s(found:int, i:int, m:int) -> int =
  let sp = p2_g(m, 80) in let row = m + o_p2_borrow_frames() + sp * 24 in
  let fe = m + o_fns() + buf_u64(row, 0) * 576 in
  let pre = p2_g(m, 360) in let n = buf_u64(fe, 424 + i * 8) in let len = p2_g(m, 448) in
  (found != 0 || (buf_u64(row, 8) & (1 << i)) == 0 || n <= 0 || len < pre + n) ? found : (
    let b = m + o_lbuf() + sp * 4096 + pre in
    let a = p2_s(m, 336, m + o_merged() + buf_u64(fe, 296 + i * 8)) + p2_s(m, 344, b) in
    let eq = iterate(p2_enum_name_s, n, 1 + (a & 0), m) in
    let z = p2_s(m, 336, b + n) in
    let ws = iterate(p2_borrow_ws_s, len - pre - n, 1 + (z & 0), m) in
    (eq != 0 && ws != 0) ? i + 1 : 0
  );

/// Independently verify the emitted formal alias and consume one proven return leaf.
effect(mmap) fn p2_flush_borrow_return(m:int, sp:int, cid:int) -> int =
  let row = m + o_p2_borrow_frames() + sp * 24 in let rem = buf_u64(row, 16) in
  let a = p2_s(m, 480, cid) + p2_s(m, 488, 0) in
  let fmt = iterate(p2_fmt_step, 24, a & 0, m) in
  let n = p2_g(m, 488) in let pre = 3 + n in
  let b = m + o_lbuf() + sp * 4096 in let len = p2_g(m, 448) in
  (sp <= 0 || rem <= 0 || len <= pre ||
   w28_sttb_ub(b, 0) != 95 || w28_sttb_ub(b, 1) != 102 ||
   w28_sttb_ub(b, 2 + n) != 95 || iterate(p2_borrow_cid_s, n, 1 + (fmt & 0), m) == 0) ?
    p2_err(m, 36) : (
      let z = p2_s(m, 360, pre) in
      let k = iterate(p2_match_borrow_s, 16, z & 0, m) in
      (k <= 0) ? p2_err(m, 36) : (
        let c = w28_sttb_p64(row, 16, rem - 1) + p2_s(m, 448, 0) in
        (p2_single_borrow(buf_u64(row, 8)) != 0) ? c & 0 : (
          let d = src_b4(m, 97, 115, 115, 105) + src_b3(m, 103, 110, 40) +
                  p2_borrow_ord(m, cid) + src_b2(m, 44, 32) + src_i64(m, k - 1) + src_b3(m, 41, 59, 10) in
          (c + d) & 0
        )
      )
    );

/// Fold the proven formal bitset using only immutable, same-extent capability choices.
effect(mmap) fn p2_borrow_choice_s(prev:int, i:int, m:int) -> int =
  let sp = p2_g(m, 80) in let cid = p2_g(m, 200) in
  let row = m + o_p2_borrow_frames() + sp * 24 in
  let fe = m + o_fns() + buf_u64(row, 0) * 576 in
  ((buf_u64(row, 8) & (1 << i)) == 0) ? prev : (
    let a = src_b4(m, 108, 101, 116, 32) + p2_borrow_temp(m, cid, i) + p2_borrow_ty(m, buf_u64(fe, 560)) in
    let b = (prev < 0) ? p2_borrow_formal(m, cid, fe, i) : (
      src_b4(m, 98, 111, 114, 114) + src_b4(m, 111, 119, 95, 105) + src_b2(m, 102, 40) +
      p2_borrow_ord(m, cid) + src_b2(m, 61, 61) + src_i64(m, i) + src_b2(m, 44, 32) +
      p2_borrow_formal(m, cid, fe, i) + src_b2(m, 44, 32) + p2_borrow_temp(m, cid, prev) + src_b(m, 41)
    ) in
    i + ((a + b + src_b2(m, 59, 10)) & 0)
  );

/// Finalize a borrowed result only after every proven terminal return has been emitted.
effect(mmap) fn p2_finish_borrow(m:int, sp:int) -> int =
  let row = m + o_p2_borrow_frames() + sp * 24 in
  let mask = buf_u64(row, 8) in let cid = p2_g(m, 200) in
  let fe = m + o_fns() + buf_u64(row, 0) * 576 in
  (mask <= 0 || buf_u64(row, 16) != 0) ? p2_err(m, 36) :
  (p2_single_borrow(mask) != 0) ? 0 : (
    let i = iterate(p2_borrow_choice_s, 16, 0 - 1, m) in
    (i < 0) ? p2_err(m, 36) : (
      (src_b4(m, 108, 101, 116, 32) + src_b2(m, 95, 114) + src_i64(m, cid) +
       p2_borrow_ty(m, buf_u64(fe, 560)) + p2_borrow_temp(m, cid, i) + src_b2(m, 59, 10)) & 0
    )
  );

/// Enter an already typed helper environment and share its ordinary return lowering.
effect(mmap) fn p2_enter_call_frame(m:int, fi:int, caller_cid:int, new_cid:int) -> int =
  let sp = p2_g(m, 80) in
  let fe = m + o_fns() + fi * 576 in
  let rty = buf_u64(fe, 16) in
  let _r0 = (rty == 2) ? 0 : p2_emit_result_decl(m, rty, new_cid) in
  let _d0 = (rty >= 4 || rty == 2) ? 0 :
            src_b3(m, 108, 101, 116) + src_b3(m, 32, 95, 100) + src_i64(m, new_cid) +
            src_b4(m, 58, 32, 105, 54) + src_b4(m, 52, 32, 61, 32) + src_b3(m, 48, 59, 10) in
  let _lb = (rty == 2) ? p2_open_borrow(m, sp, new_cid, fi) : (rty == 3) ? (
              lbuf_b(m, sp, 102) + lbuf_b(m, sp, 51) + lbuf_b(m, sp, 50) + lbuf_b(m, sp, 95) +
              lbuf_b(m, sp, 102) + lbuf_b(m, sp, 114) + lbuf_b(m, sp, 111) + lbuf_b(m, sp, 109) +
              lbuf_b(m, sp, 95) + lbuf_b(m, sp, 98) + lbuf_b(m, sp, 105) + lbuf_b(m, sp, 116) +
              lbuf_b(m, sp, 115) + lbuf_b(m, sp, 40) + lbuf_b(m, sp, 95) + lbuf_b(m, sp, 114) +
              lbuf_i64(m, sp, new_cid) + lbuf_b(m, sp, 41)
            ) : (
              lbuf_b(m, sp, 95) + lbuf_b(m, sp, 114) + lbuf_i64(m, sp, new_cid)
            ) in
  let cf = m + o_cstk() + sp * 64 in
  let _sv = w28_sttb_p64(cf, 0, caller_cid) + w28_sttb_p64(cf, 8, p2_g(m, 88)) +
            w28_sttb_p64(cf, 16, p2_g(m, 96)) + w28_sttb_p64(cf, 24, p2_g(m, 448)) +
            w28_sttb_p64(cf, 32, p2_g(m, 248)) in
  let _ac = p2_s(m, 80, sp + 1) + p2_s(m, 200, new_cid) +
            p2_s(m, 88, buf_u64(fe, 24)) + p2_s(m, 96, buf_u64(fe, 24) + buf_u64(fe, 32)) +
            p2_s(m, 448, 0) + p2_s(m, 248, 0) +
            w28_sttb_p64(m + o_cstk() + (sp + 1) * 64, 40, buf_u64(p2_expr_row(m, fi), 0)) +
            w28_sttb_p64(m + o_cstk() + (sp + 1) * 64, 48, rty) +
            w28_sttb_p64(m + o_cstk() + (sp + 1) * 64, 56, 0) in
  (p2_sc_call_init(m + (_ac & 0), sp + 1, fi, rty) + _r0 + _d0 + _lb + _sv + _ac) & 0;

/// Surface-to-TIR bridge internal helper: push call frame.
effect(mmap) fn push_call_frame(m:int, fi:int, caller_cid:int) -> int =
  let sp = p2_g(m, 80) in
  (sp >= 15) ? p2_err(m, 37) : (
    let fe = m + o_fns() + fi * 576 in
    let expected = buf_u64(fe, 8) in
    let got = p2_g(m, 240) in
    (got != expected) ? p2_err(m, 35) : (
      let new_cid = p2_g(m, 72) in
      let _nc = p2_s(m, 72, new_cid + 1) in
      let _chk = iterate(emit_param_bind_s, expected, ((fi & 0) + (caller_cid & 0) + _nc) & 0, m) in
      (p2_g(m, 0) != 0) ? 1 : (
        p2_enter_call_frame(m, fi, caller_cid, new_cid) + (_chk & 0)
      )
    )
  );

/// Surface-to-TIR bridge internal helper: flush lbuf.
effect(mmap) fn flush_lbuf(m:int, sp:int) -> int =
  let len = p2_g(m, 448) in
  let _0 = (len > 0) ? src_slice(m, m + o_lbuf() + sp * 4096, len) : 0 in
  let _1 = p2_s(m, 448, 0) in
  (_0 + _1) & 0;

/// Surface-to-TIR bridge internal helper: flush callee return.
effect(mmap) fn flush_callee_return(m:int, sp:int, cid:int) -> int =
  let len = p2_g(m, 448) in
  let rty = buf_u64(m + o_cstk() + sp * 64, 48) in
  let rp = p2_g(m, 88) in
  (rty == 2) ? p2_flush_borrow_return(m, sp, cid) :
  (rty >= 4) ? (
    // The definite-init checker proves one final return on every accepted path,
    // so no done-flag or other conditional write can suppress this assignment.
    let a = src_b4(m, 97, 115, 115, 105) + src_b3(m, 103, 110, 40) +
            src_b2(m, 95, 114) + src_i64(m, cid) + src_b2(m, 44, 32) +
            src_slice(m, m + o_lbuf() + sp * 4096, len) + src_b3(m, 41, 59, 10) in
    (a + p2_s(m, 448, 0)) & 0
  ) : (
  let _0 = src_b3(m, 105, 102, 32) + src_b2(m, 40, 95) + src_b(m, 100) + src_i64(m, cid) +
           src_b4(m, 32, 61, 61, 32) + src_b4(m, 48, 41, 32, 123) + src_b(m, 32) in
  let _1 = (rty == 3) ? (
             src_b3(m, 108, 101, 116) + src_b4(m, 32, 95, 114, 102) + src_i64(m, cid) +
             src_b(m, 95) + src_i64(m, rp) + src_b4(m, 58, 32, 102, 51) +
             src_b4(m, 50, 32, 61, 32) + src_slice(m, m + o_lbuf() + sp * 4096, len) +
             src_b2(m, 59, 32) + src_b4(m, 97, 115, 115, 105) + src_b3(m, 103, 110, 40) +
             src_b2(m, 95, 114) + src_i64(m, cid) + src_b2(m, 44, 32) +
             src_b4(m, 102, 51, 50, 95) + src_b4(m, 98, 105, 116, 115) +
             src_b4(m, 40, 95, 114, 102) + src_i64(m, cid) + src_b(m, 95) +
             src_i64(m, rp) + src_b3(m, 41, 41, 59) + src_b(m, 32)
           ) : (
             src_b4(m, 97, 115, 115, 105) + src_b3(m, 103, 110, 40) +
             src_b2(m, 95, 114) + src_i64(m, cid) + src_b2(m, 44, 32) +
             src_slice(m, m + o_lbuf() + sp * 4096, len) + src_b2(m, 41, 59) + src_b(m, 32)
           ) in
  let _2 = src_b4(m, 97, 115, 115, 105) + src_b3(m, 103, 110, 40) +
           src_b2(m, 95, 100) + src_i64(m, cid) + src_b4(m, 44, 32, 49, 41) +
           src_b4(m, 59, 32, 125, 10) in
  let _3 = p2_s(m, 448, 0) in
  (_0 + _1 + _2 + _3) & 0);

/// Surface-to-TIR bridge internal helper: pop call frame.
effect(mmap) fn pop_call_frame(m:int, sp:int) -> int =
  let _fl = flush_lbuf(m, sp) in
  let _done = (buf_u64(m + o_cstk() + sp * 64, 48) == 2) ? p2_finish_borrow(m, sp) : 0 in
  let psp = sp - 1 in
  let cf = m + o_cstk() + psp * 64 in
  let _rs = p2_s(m, 80, psp) + p2_s(m, 200, buf_u64(cf, 0)) +
            p2_s(m, 88, buf_u64(cf, 8)) + p2_s(m, 96, buf_u64(cf, 16)) +
            p2_s(m, 448, buf_u64(cf, 24)) + p2_s(m, 248, buf_u64(cf, 32)) in
  (_fl + _done + _rs) & 0;

/// Check a scalar expression identifier against an exact formal or expression helper.
effect(mmap) fn p2_expr_name(m:int, fi:int) -> int =
  let n = p2_read_id(m) in let ptr = p2_g(m, 136) + p2_g(m, 104) in
  let next = (p2_g(m, 88) < p2_g(m, 96)) ? w28_sttb_ub(p2_g(m, 136), p2_g(m, 88)) : 0 in
  (next == 40) ? (
    // Lookup is shared with the existing declaration environment; verify the
    // spelling as well as the hash before admitting the candidate.
    let f = find_fn(m, w28_sttb_hash_slice(m, ptr, n)) in
    (f < 0) ? p2_err(m, 32) : (
      let row = p2_expr_row(m, f) in
      (buf_u64(row, 0) == 0 || buf_u64(row, 16) != n) ? p2_err(m, 32) : (
        let a = p2_s(m, 336, ptr) + p2_s(m, 344, m + o_merged() + buf_u64(row, 8)) in
        (iterate(p2_enum_name_s, n, 1 + (a & 0), m) != 0) ? 0 : p2_err(m, 32)
      )
    )
  ) :
  (fi >= 64) ? p2_err(m, 32) : (
    let fe = m + o_fns() + fi * 576 in
    let a = p2_s(m, 424, ptr) + p2_s(m, 432, n) in
    (iterate(p2_duplicate_param_s, buf_u64(fe, 8), a & 0, m) != 0) ? 0 : p2_err(m, 32)
  );

/// Validate all identifiers in an already-scanned expression span before lowering.
/// Comments and the ordinary numeric/operators are consumed without re-parsing
/// their arithmetic grammar. Unknown names, intrinsics and block-body calls
/// are outside this first explicitly scalar profile.
effect(mmap) fn p2_expr_validate_name_s(done:int, _i:int, m:int) -> int =
  (done != 0 || p2_g(m, 0) != 0) ? 1 : (
    let p = p2_g(m, 88) in let e = p2_g(m, 96) in
    let b = p2_g(m, 136) in
    (p >= e) ? 1 : (
      let c = w28_sttb_ub(b, p) in
      (c == 47 && p + 1 < e && w28_sttb_ub(b, p + 1) == 47) ? (
        p2_expr_skip_comment(m)
      ) :
      (bslice_is_alpha_us(c) != 0) ? p2_expr_name(m, p2_g(m, 184)) & 0 :
      p2_s(m, 88, p + 1) & 0
    )
  );

/// Check a scalar expression's exact span against the collected declarations.
effect(mmap) fn p2_expr_validate_body(m:int, fi:int, bo:int, blen:int) -> int =
  (buf_u64(p2_expr_row(m, fi), 0) == 0) ? 0 : (
    let sp = p2_g(m, 88) in let se = p2_g(m, 96) in
    let a = p2_s(m, 184, fi) + p2_s(m, 88, bo) + p2_s(m, 96, bo + blen) in
    let done = iterate(p2_expr_validate_name_s, 4096, a & 0, m) in
    let ok = p2_g(m, 88) == bo + blen in
    let z = p2_s(m, 88, sp) + p2_s(m, 96, se) in
    (ok && p2_g(m, 0) == 0) ? ((z + done) & 0) : p2_err(m, 32)
  );

/// Check each declared helper's scalar expression profile before its body proof.
effect(mmap) fn p2_expr_validate_decl_s(done:int, fi:int, m:int) -> int =
  (done != 0 || p2_g(m, 0) != 0) ? 1 : (
    let fe = m + o_fns() + fi * 576 in
    p2_expr_validate_body(m, fi, buf_u64(fe, 24), buf_u64(fe, 32)) & 0
  );

/// Reset per-root expansion state without disturbing the declaration registry.
effect(mmap) fn p2_reset_expansion(m:int, prefix:int) -> int =
  (p2_s(m, 64, prefix) + p2_s(m, 72, 1) + p2_s(m, 80, 0) + p2_s(m, 200, 0) +
   p2_bind_reset(m) + p2_guard_s(m, 0, 0) + p2_s(m, 448, 0) + p2_s(m, 248, 0) +
   w28_sttb_p64(m + o_cstk(), 40, 0) + w28_sttb_p64(m + o_cstk(), 48, 0) +
   w28_sttb_p64(m + o_cstk(), 56, 0)) & 0;

/// Collect the entire flat declaration registry and type prelude before checking bodies.
effect(mmap, write) fn p2_collect_declarations(m:int) -> int =
  let mlen = p2_g(m, 24) in
  let a = p2_s(m, 136, m + o_merged()) + p2_s(m, 88, 0) + p2_s(m, 96, mlen) +
          p2_reset_expansion(m, 0) + p2_s(m, 40, 0) + p2_s(m, 256, 0) + p2_s(m, 320, 0) in
  let done = iterate(p2_collect_top_s, 256, a & 0, m) in
  (p2_g(m, 0) != 0) ? p2_g(m, 0) :
  (done == 0 || p2_g(m, 88) != mlen || p2_g(m, 256) == 0) ? 32 : (
    let init = p2_sc_s(m, 0, 0) in
    let sig = iterate(p2_resolve_signature_s, p2_g(m, 40), init & 0, m) in
    let ex = iterate(p2_expr_validate_decl_s, p2_g(m, 40), sig & 0, m) in
    let mainex = (p2_g(m, 0) == 0) ?
      p2_expr_validate_body(m, 64, p2_g(m, 264), p2_g(m, 272)) : 0 in
    p2_g(m, 0) + ((sig + ex + mainex) & 0)
  );

/// Emit one formal's type witness for a proof-only root; never execute it.
effect(mmap) fn p2_proof_param_s(done:int, i:int, m:int) -> int =
  let fi = p2_g(m, 184) in
  let fe = m + o_fns() + fi * 576 in
  (done != 0 || p2_g(m, 0) != 0 || i >= buf_u64(fe, 8)) ? 1 : (
    let ty = buf_u64(fe, 168 + i * 8) in
    let d = p2_emit_param_decl(m, fi, i, 1) in
    let a = src_b3(m, 32, 61, 32) in
    let v = (ty == 1) ? src_b(m, 48) :
      (ty == 2) ? (src_b4(m, 97, 114, 101, 110) + src_b3(m, 97, 40, 41)) & 0 :
      (ty == 3) ? (src_b4(m, 102, 51, 50, 95) + src_b4(m, 102, 114, 111, 109) + src_b4(m, 95, 98, 105, 116) + src_b4(m, 115, 40, 48, 41)) & 0 :
      (
        let row = m + o_p2_enums() + (ty - 4) * 24 in
        let first = m + o_p2_enum_first() + (ty - 4) * 16 in
        src_slice(m, m + o_merged() + buf_u64(row, 8), buf_u64(row, 16)) +
        src_b(m, 46) + src_slice(m, m + o_merged() + buf_u64(first, 0), buf_u64(first, 8))
      ) in
    (d + a + v + src_b2(m, 59, 10)) & 0
  );
