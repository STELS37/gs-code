import "tools/gs-typed-ir/gs_typed_ir_frontend.gs"
// tools/gs-typed-ir/gs_surface_to_tir_bridge.gs
// Revolution 2.0 Phase 6B-6F: Pure-GS Zero-Libc Bridge (GS-TIR v4 + const-fold/id/cp/dce)
// Lowers high-level gs-surface (enum, struct, let, slice<i64,N>, arr[idx],
// compound binary expressions, if/else, for i in a..b, while_bounded, return)
// into valid GS-TIR v3 for tools/gs-typed-ir/gs_typed_ir_compiler.gs.
//
// CLI:
//   gs_surface_to_tir_bridge --selftest
//   gs_surface_to_tir_bridge --check <input.gs>
//   gs_surface_to_tir_bridge <input.gs> <output_tir.gs>
//
// Exit codes (fail-closed):
//   0  = OK
//   2  = usage / bad args
//   10 = I/O error
//   31 = E_UNBOUNDED_LOOP (forbidden unbounded `while`)
//   32 = E_PARSE_OR_SYMBOL (syntax error or unknown symbol/enum)
//   33 = E_SLICE_BOUNDS (len <= 0 || len > 256 or negative literal index)

// === Arena Layout (4 MiB) ===
// 0..262143       : src_buf (256 KiB)
// 262144..786431  : out_buf (512 KiB)
// 786432..794623  : enums[256] * 32B (qual_hash, short_hash, val, used)
// 794624..802815  : slices[128] * 64B (name_hash, extent, live, lexical depth, region mask[4])
// 802816..819199  : state (16 KiB)
// 819200..884735  : expr_pool (64 KiB)

/// Surface-to-TIR bridge helper: o out.
fn w28_sttb_o_out() -> int = 262144;
/// Return arena offset pointer for enums.
fn o_enums() -> int = 786432;
/// Return arena offset pointer for slices.
fn o_slices() -> int = 794624;
/// Surface-to-TIR bridge helper: o st.
fn w28_sttb_o_st() -> int = 802816;
/// Return arena offset pointer for pool.
fn o_pool() -> int = 819200;
/// Return arena offset for parenthesized-expression value stack (64 * 32B: [off,len,is_num,num_val]).
fn o_pexpr_val() -> int = 3520000;
/// Return arena offset for parenthesized-expression operator stack (64 * 8B: 0='(', 1..14=binop).
fn o_pexpr_op() -> int = 3524096;
/// Return arena offset for parenthesized-expression state ([0]=vsp,[8]=osp,[16]=pdepth,[24]=expect_op,[32]=min_prec).
fn o_pexpr_st() -> int = 3525120;
/// Return arena offset for simple-arg parenthesized-expression value stack (64 * 32B).
fn o_spexpr_val() -> int = 3530000;
/// Return arena offset for simple-arg parenthesized-expression operator stack (64 * 8B).
fn o_spexpr_op() -> int = 3532096;
/// Return arena offset for simple-arg expression state (slot 40 permits pure match atoms).
fn o_spexpr_st() -> int = 3532672;
/// Return arena offset for struct field registry (256 * 16B: [struct_hash, field_hash]).
fn o_sfields() -> int = 3536000;
/// Return arena offset for struct variable type registry (64 * 32B: [var_hash, type_off, type_len, type_hash]).
fn o_svars() -> int = 3540096;
/// Return arena offset for packed str variable registry (64 * 32B: [var_hash, slot_addr, len, 0]).
fn o_str_vars() -> int = 3544000;
/// Return arena offset for packed str 16-byte slots (64 slots + 2 temp slots).
fn o_str_slots() -> int = 3546112;
/// Return arena offset for packed str backing data bytes (16 KiB).
fn o_str_data() -> int = 3548000;
/// Return arena offset for match-local bindings (1024 * 16B, one per statement step).
fn o_match_locals() -> int = 3564544;
/// Return module spans in merged source (64 * 16B: [start,end), one per module).
fn o_mod_spans() -> int = 3580928;

/// Surface-to-TIR bridge helper: ub.
effect(mmap) fn w28_sttb_ub(p:int, o:int) -> int = buf_byte(p, o) & 255;
/// Surface-to-TIR bridge helper: sb.
effect(mmap) fn w28_sttb_sb(p:int, o:int, v:int) -> int = buf_set_byte(p, o, v & 255) & 0;

effect(mmap)
/// Surface-to-TIR bridge helper: p32.
fn w28_sttb_p32(p:int, o:int, v:int) -> int =
  (w28_sttb_sb(p, o, v) + w28_sttb_sb(p, o + 1, v >> 8) + w28_sttb_sb(p, o + 2, v >> 16) + w28_sttb_sb(p, o + 3, v >> 24)) & 0;

effect(mmap)
/// Surface-to-TIR bridge helper: p64.
fn w28_sttb_p64(p:int, o:int, v:int) -> int = buf_set_u64(p, o, v) & 0;

/// Surface-to-TIR bridge helper: st g.
effect(mmap) fn w28_sttb_st_g(m:int, o:int) -> int = buf_u64(m + w28_sttb_o_st(), o);
/// Surface-to-TIR bridge helper: st s.
effect(mmap) fn w28_sttb_st_s(m:int, o:int, v:int) -> int = w28_sttb_p64(m + w28_sttb_o_st(), o, v);

effect(mmap)
/// Emit a structured surface-to-TIR lowering error and return failure status.
fn fail_err(m:int, code:int) -> int =
  (w28_sttb_st_g(m, 24) == 0) ? w28_sttb_st_s(m, 24, code) : 0;

effect(mmap)
/// Zero one byte/word step inside a bridge memory region.
fn zero_mem_s(st:int, i:int, args:int) -> int =
  w28_sttb_sb(buf_u64(args, 0), i, 0) + st;

effect(mmap)
/// Surface-to-TIR bridge helper: zero mem.
fn w28_sttb_zero_mem(m:int, dst:int, n:int) -> int =
  let _0 = w28_sttb_p64(m + w28_sttb_o_st() + 4096, 0, dst) in
  iterate(zero_mem_s, n, _0 & 0, m + w28_sttb_o_st() + 4096);

// Phase 6H: copy_bytes migrated to std/slice.gs::bslice_copy_n

// === Output Buffer Writers ===
/// Copy one byte step from source buffer to destination buffer.
effect(mmap) fn sttb_cp_s(acc:int, i:int, dst:int, src:int) -> int = (buf_set_byte(dst, i, buf_byte(src, i) & 255) & 0) + acc;
/// Copy n bytes from src[soff..] into dst[doff..].
effect(mmap) fn sttb_copy_n(dst:int, doff:int, src:int, soff:int, n:int) -> int = (n <= 0) ? 0 : iterate(sttb_cp_s, n, 0, dst + doff, src + soff);
/// Advance C-string length scan step until NUL terminator.
effect(mmap) fn sttb_cstr_s(acc:int, i:int, p:int) -> int = (acc >= 0) ? acc : (((buf_byte(p, i) & 255) == 0) ? i : acc);
/// Return length of NUL-terminated string up to max_l bytes.
effect(mmap) fn sttb_cstr_len(p:int, max_l:int) -> int = let r = iterate(sttb_cstr_s, max_l, 0 - 1, p) in (r >= 0) ? r : max_l;

effect(mmap)
/// Output buffer writer helper: b.
fn out_b(m:int, ch:int) -> int =
  let len = w28_sttb_st_g(m, 16) in
  (len >= 524000) ? fail_err(m, 10) :
  (w28_sttb_sb(m + w28_sttb_o_out(), len, ch) + w28_sttb_st_s(m, 16, len + 1)) & 0;

effect(mmap)
/// Output buffer writer helper: slice.
fn out_slice(m:int, src:int, len:int) -> int =
  let cur = w28_sttb_st_g(m, 16) in
  (len <= 0) ? 0 :
  (cur + len >= 524000) ? fail_err(m, 10) :
  (sttb_copy_n(m + w28_sttb_o_out() + cur, 0, src, 0, len) + w28_sttb_st_s(m, 16, cur + len)) & 0;

effect(mmap)
/// Output buffer writer helper: pool.
fn out_pool(m:int, off:int, len:int) -> int =
  out_slice(m, m + o_pool() + off, len);

effect(mmap)
/// Output buffer writer helper: b2.
fn out_b2(m:int, a:int, b:int) -> int =
  (out_b(m, a) + out_b(m, b)) & 0;

effect(mmap)
/// Output buffer writer helper: b3.
fn out_b3(m:int, a:int, b:int, c:int) -> int =
  (out_b(m, a) + out_b(m, b) + out_b(m, c)) & 0;

effect(mmap)
/// Output buffer writer helper: b4.
fn out_b4(m:int, a:int, b:int, c:int, d:int) -> int =
  (out_b2(m, a, b) + out_b2(m, c, d)) & 0;

effect(mmap)
/// Output buffer writer helper: b6.
fn out_b6(m:int, a:int, b:int, c:int, d:int, e:int, f:int) -> int =
  (out_b3(m, a, b, c) + out_b3(m, d, e, f)) & 0;

// Format signed decimal i64 into expr_pool, return (off in st+144, len in st+152)
/// Format one signed decimal digit; negate only the bounded remainder, never the full i64.
effect(mmap) fn fmt_u64_step(st:int, _i:int, m:int) -> int =
  let v = buf_u64(m + w28_sttb_o_st(), 200) in
  let cnt = buf_u64(m + w28_sttb_o_st(), 208) in
  (v == 0 && cnt > 0) ? st : (
    let rem = v % 10 in
    let d = rem < 0 ? 0 - rem : rem in
    let _0 = w28_sttb_sb(m + w28_sttb_o_st() + 512, cnt, 48 + d) in
    let _1 = w28_sttb_p64(m + w28_sttb_o_st(), 200, v / 10) + w28_sttb_p64(m + w28_sttb_o_st(), 208, cnt + 1) in
    st + ((_0 + _1) & 0)
  );

effect(mmap)
/// Surface-to-TIR bridge internal helper: fmt u64 rev s.
fn fmt_u64_rev_s(st:int, i:int, m:int) -> int =
  let cnt = buf_u64(m + w28_sttb_o_st(), 208) in
  let base = buf_u64(m + w28_sttb_o_st(), 216) in
  (i >= cnt) ? st : (
    w28_sttb_sb(m + o_pool(), base + i, w28_sttb_ub(m + w28_sttb_o_st() + 512, cnt - 1 - i)) + st
  );

/// Format the full signed i64 domain, including INT64_MIN, into the string pool.
effect(mmap) fn pool_fmt_i64(m:int, val:int) -> int =
  let pcur = w28_sttb_st_g(m, 136) in
  let is_neg = (val < 0) ? 1 : 0 in
  let _0 = (is_neg != 0) ? w28_sttb_sb(m + o_pool(), pcur, 45) : 0 in
  let dbase = pcur + is_neg in
  let _1 = w28_sttb_p64(m + w28_sttb_o_st(), 200, val) + w28_sttb_p64(m + w28_sttb_o_st(), 208, 0) + w28_sttb_p64(m + w28_sttb_o_st(), 216, dbase) in
  let _2 = iterate(fmt_u64_step, 24, (_0 + _1) & 0, m) in
  let cnt = buf_u64(m + w28_sttb_o_st(), 208) in
  let _3 = iterate(fmt_u64_rev_s, cnt, _2 & 0, m) in
  let total = is_neg + cnt in
  let _4 = w28_sttb_st_s(m, 136, pcur + total) + w28_sttb_st_s(m, 144, pcur) + w28_sttb_st_s(m, 152, total) in
  (_3 + _4) & 0;

effect(mmap)
/// Surface-to-TIR bridge helper: out i64.
fn w28_sttb_out_i64(m:int, val:int) -> int =
  let _0 = pool_fmt_i64(m, val) in
  out_pool(m, w28_sttb_st_g(m, 144), w28_sttb_st_g(m, 152)) + (_0 & 0);

// === Pool helpers ===
effect(mmap)
/// String/symbol pool helper: copy.
fn pool_copy(m:int, src:int, len:int) -> int =
  let pcur = w28_sttb_st_g(m, 136) in
  (pcur + len >= 65000) ? (let _e = fail_err(m, 10) in 0) : (
    let _0 = sttb_copy_n(m + o_pool() + pcur, 0, src, 0, len) in
    let _1 = w28_sttb_st_s(m, 136, pcur + len) + w28_sttb_st_s(m, 144, pcur) + w28_sttb_st_s(m, 152, len) in
    (_0 + _1) & 0
  );

effect(mmap)
/// String/symbol pool helper: set tmp.
fn pool_set_tmp(m:int, tid:int) -> int =
  let pcur = w28_sttb_st_g(m, 136) in
  let _0 = w28_sttb_sb(m + o_pool(), pcur, 95) + w28_sttb_sb(m + o_pool(), pcur + 1, 116) in
  let _1 = w28_sttb_st_s(m, 136, pcur + 2) in
  let _2 = pool_fmt_i64(m, tid) in
  let len = 2 + w28_sttb_st_g(m, 152) in
  let _3 = w28_sttb_st_s(m, 144, pcur) + w28_sttb_st_s(m, 152, len) in
  (_0 + _1 + _2 + _3) & 0;

effect(mmap)
/// Output buffer writer helper: tmp decl open.
fn out_tmp_decl_open(m:int, tid:int) -> int =
  // "let _t<tid>: i64 = "
  let _0 = out_b4(m, 108, 101, 116, 32) + out_b2(m, 95, 116) + w28_sttb_out_i64(m, tid) in
  let _1 = out_b6(m, 58, 32, 105, 54, 52, 32) + out_b2(m, 61, 32) in
  (_0 + _1) & 0;

effect(mmap)
/// Output buffer writer helper: tmp decl f32.
fn out_tmp_decl_f32(m:int, tid:int) -> int =
  // "let _t<tid>: f32 = "
  let _0 = out_b4(m, 108, 101, 116, 32) + out_b2(m, 95, 116) + w28_sttb_out_i64(m, tid) in
  let _1 = out_b6(m, 58, 32, 102, 51, 50, 32) + out_b2(m, 61, 32) in
  (_0 + _1) & 0;

// f32 struct-field registry in o_f32f() (count stored in st+248)
effect(mmap)
/// Table append helper: f32 field.
fn add_f32_field(m:int, qh:int) -> int =
  let n = w28_sttb_st_g(m, 248) in
  (n >= 64) ? 0 : (
    let _0 = w28_sttb_p64(m + o_f32f(), n * 8, qh) in
    (w28_sttb_st_s(m, 248, n + 1) + _0) & 0
  );

effect(mmap)
/// Predicate helper checking f32 field s.
fn is_f32_field_s(res:int, i:int, m:int) -> int =
  (res != 0 || i >= w28_sttb_st_g(m, 248)) ? res : (
    (buf_u64(m + o_f32f(), i * 8) == w28_sttb_st_g(m, 80)) ? 1 : res
  );

effect(mmap)
/// Predicate helper checking f32 field.
fn is_f32_field(m:int, qh:int) -> int =
  let _0 = w28_sttb_st_s(m, 80, qh) in
  iterate(is_f32_field_s, w28_sttb_st_g(m, 248), 0 + (_0 & 0), m);

// === Hashing ===
effect(mmap)
/// Surface-to-TIR bridge internal helper: fnv byte.
fn fnv_byte(h:int, b:int) -> int = (h ^ (b & 255)) * 1099511628211;

effect(mmap)
/// Surface-to-TIR bridge internal helper: hash slice s.
fn hash_slice_s(h:int, i:int, args:int) -> int =
  fnv_byte(h, w28_sttb_ub(buf_u64(args, 0), i));

effect(mmap)
/// Surface-to-TIR bridge helper: hash slice.
fn w28_sttb_hash_slice(m:int, ptr:int, len:int) -> int =
  let _0 = w28_sttb_p64(m + w28_sttb_o_st() + 4160, 0, ptr) in
  iterate(hash_slice_s, len, 1469598103934665603 + (_0 & 0), m + w28_sttb_o_st() + 4160);

// === Keyword checks (length + bytes) ===
/// Surface-to-TIR bridge helper: is kw fn.
effect(mmap) fn w28_sttb_is_kw_fn(p:int, l:int) -> int = (l == 2 && w28_sttb_ub(p, 0) == 102 && w28_sttb_ub(p, 1) == 110) ? 1 : 0;
/// Predicate helper checking kw if.
effect(mmap) fn is_kw_if(p:int, l:int) -> int = (l == 2 && w28_sttb_ub(p, 0) == 105 && w28_sttb_ub(p, 1) == 102) ? 1 : 0;
/// Predicate helper checking kw in.
effect(mmap) fn is_kw_in(p:int, l:int) -> int = (l == 2 && w28_sttb_ub(p, 0) == 105 && w28_sttb_ub(p, 1) == 110) ? 1 : 0;
/// Predicate helper checking kw let.
effect(mmap) fn is_kw_let(p:int, l:int) -> int = (l == 3 && w28_sttb_ub(p, 0) == 108 && w28_sttb_ub(p, 1) == 101 && w28_sttb_ub(p, 2) == 116) ? 1 : 0;
/// Predicate helper checking kw for.
effect(mmap) fn is_kw_for(p:int, l:int) -> int = (l == 3 && w28_sttb_ub(p, 0) == 102 && w28_sttb_ub(p, 1) == 111 && w28_sttb_ub(p, 2) == 114) ? 1 : 0;
/// Predicate helper checking kw get.
effect(mmap) fn is_kw_get(p:int, l:int) -> int = (l == 3 && w28_sttb_ub(p, 0) == 103 && w28_sttb_ub(p, 1) == 101 && w28_sttb_ub(p, 2) == 116) ? 1 : 0;
/// Predicate helper checking kw set.
effect(mmap) fn is_kw_set(p:int, l:int) -> int = (l == 3 && w28_sttb_ub(p, 0) == 115 && w28_sttb_ub(p, 1) == 101 && w28_sttb_ub(p, 2) == 116) ? 1 : 0;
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
/// Predicate helper checking kw while.
effect(mmap) fn is_kw_while(p:int, l:int) -> int = (l == 5 && w28_sttb_ub(p, 0) == 119 && w28_sttb_ub(p, 1) == 104 && w28_sttb_ub(p, 2) == 105 && w28_sttb_ub(p, 3) == 108 && w28_sttb_ub(p, 4) == 101) ? 1 : 0;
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
/// Predicate helper checking kw assign.
effect(mmap) fn is_kw_assign(p:int, l:int) -> int = (l == 6 && w28_sttb_ub(p, 0) == 97 && w28_sttb_ub(p, 1) == 115 && w28_sttb_ub(p, 2) == 115 && w28_sttb_ub(p, 3) == 105 && w28_sttb_ub(p, 4) == 103 && w28_sttb_ub(p, 5) == 110) ? 1 : 0;
/// Predicate helper checking kw slice get.
effect(mmap) fn is_kw_slice_get(p:int, l:int) -> int =
  (l == 9 && buf_u64(p, 0) == 7306913809496108147 && w28_sttb_ub(p, 8) == 116) ? 1 : 0;
/// Predicate helper checking kw slice set.
effect(mmap) fn is_kw_slice_set(p:int, l:int) -> int =
  (l == 9 && buf_u64(p, 0) == 7310291509216636019 && w28_sttb_ub(p, 8) == 116) ? 1 : 0;
/// Predicate helper checking the contextual match keyword.
effect(mmap) fn is_kw_match(p:int, l:int) -> int =
  (l == 5 && w28_sttb_ub(p, 0) == 109 && w28_sttb_ub(p, 1) == 97 &&
   w28_sttb_ub(p, 2) == 116 && w28_sttb_ub(p, 3) == 99 && w28_sttb_ub(p, 4) == 104) ? 1 : 0;
/// Predicate helper checking kw while bounded.
effect(mmap) fn is_kw_while_bounded(p:int, l:int) -> int =
  (l == 13 && buf_u64(p, 0) == 8026082375142828151 && w28_sttb_ub(p, 8) == 117 && w28_sttb_ub(p, 9) == 110 && w28_sttb_ub(p, 10) == 100 && w28_sttb_ub(p, 11) == 101 && w28_sttb_ub(p, 12) == 100) ? 1 : 0;

// === Symbol tables: enums & slices ===
effect(mmap)
/// Table append helper: enum.
fn add_enum(m:int, qh:int, sh:int, val:int) -> int =
  let n = w28_sttb_st_g(m, 32) in
  (n >= 256) ? fail_err(m, 32) : (
    let e = m + o_enums() + n * 32 in
    let _0 = w28_sttb_p64(e, 0, qh) + w28_sttb_p64(e, 8, sh) + w28_sttb_p64(e, 16, val) + w28_sttb_p64(e, 24, w28_sttb_hash_slice(m, m + w28_sttb_st_g(m, 224), w28_sttb_st_g(m, 232))) in
    (w28_sttb_st_s(m, 32, n + 1) + _0) & 0
  );

effect(mmap)
/// Search helper: enum qual s.
fn find_enum_qual_s(res:int, i:int, m:int) -> int =
  (res >= 0 || i >= w28_sttb_st_g(m, 32)) ? res : (
    let e = m + o_enums() + i * 32 in
    (buf_u64(e, 0) == w28_sttb_st_g(m, 80)) ? i : res
  );

effect(mmap)
/// Search helper: enum short s.
fn find_enum_short_s(res:int, i:int, m:int) -> int =
  (res >= 0 || i >= w28_sttb_st_g(m, 32)) ? res : (
    let e = m + o_enums() + i * 32 in
    (buf_u64(e, 8) == w28_sttb_st_g(m, 80)) ? i : res
  );

effect(mmap)
/// Search helper: enum qual.
fn find_enum_qual(m:int, h:int) -> int =
  let _0 = w28_sttb_st_s(m, 80, h) in
  iterate(find_enum_qual_s, w28_sttb_st_g(m, 32), (0 - 1) + (_0 & 0), m);

effect(mmap)
/// Search helper: enum short.
fn find_enum_short(m:int, h:int) -> int =
  let _0 = w28_sttb_st_s(m, 80, h) in
  iterate(find_enum_short_s, w28_sttb_st_g(m, 32), (0 - 1) + (_0 & 0), m);

// Typed match locals: st+384 count, +392 lookup hash, +408 any-typed flag.
// The dedicated 1024-row table covers the existing function-body statement limit.
// Each entry is [local name hash, enum row + 1]; ordinary locals use 0.
effect(mmap)
/// Find an enum declaration owner by its type name hash.
fn find_enum_owner_s(found:int, i:int, m:int) -> int =
  (found >= 0) ? found :
  (buf_u64(m + o_enums() + i * 32, 24) == w28_sttb_st_g(m, 80)) ? i : found;

effect(mmap)
/// Return a row belonging to the named enum, or -1.
fn find_enum_owner(m:int, h:int) -> int =
  let s = w28_sttb_st_s(m, 80, h) in
  iterate(find_enum_owner_s, w28_sttb_st_g(m, 32), (0 - 1) + (s & 0), m);

effect(mmap)
/// Look up a local name in the match-only type table.
fn find_match_local_s(found:int, i:int, m:int) -> int =
  (found >= 0) ? found :
  (buf_u64(m + o_match_locals() + i * 16, 0) == w28_sttb_st_g(m, 392)) ? i : found;

effect(mmap)
/// Find a previously declared local or loop variable by name.
fn find_match_local(m:int, h:int) -> int =
  let s = w28_sttb_st_s(m, 392, h) in
  iterate(find_match_local_s, w28_sttb_st_g(m, 384), (0 - 1) + (s & 0), m);

effect(mmap)
/// Return enum row + 1 for a match-only typed local, or zero otherwise.
fn match_local_kind(m:int, p:int, l:int) -> int =
  (w28_sttb_st_g(m, 408) == 0) ? 0 : (
    let i = find_match_local(m, w28_sttb_hash_slice(m, p, l)) in
    (i < 0) ? 0 : buf_u64(m + o_match_locals() + i * 16, 8)
  );

/// Identify internal ordinal-like names without changing ordinary scalar binding rules.
effect(mmap) fn is_borrow_ord_name(p:int, l:int) -> int =
  (l > 3 && w28_sttb_ub(p, 0) == 95 && w28_sttb_ub(p, 1) == 98 &&
   w28_sttb_ub(p, 2) == 114 && bslice_is_digit(w28_sttb_ub(p, 3)) != 0) ? 1 : 0;

/// Record local names and reject redeclaration involving enum, slice or selector storage.
effect(mmap) fn record_match_local(m:int, p:int, l:int, kind:int) -> int =
  let h = w28_sttb_hash_slice(m, p, l) in
  let i = find_match_local(m, h) in
  (i >= 0) ? (
    (kind != 0 || buf_u64(m + o_match_locals() + i * 16, 8) != 0) ? fail_err(m, 32) : 0
  ) : (
    let n = w28_sttb_st_g(m, 384) in
    (n >= 1024) ? fail_err(m, 32) : (
      let e = m + o_match_locals() + n * 16 in
      let a = w28_sttb_p64(e, 0, h) + w28_sttb_p64(e, 8, kind) in
      let b = (kind > 0) ? w28_sttb_st_s(m, 408, 1) : 0 in
      (a + b + w28_sttb_st_s(m, 384, n + 1)) & 0
    )
  );

// Region provenance is a 256-bit set of possible aligned arena bases.
// Every bit denotes a checked origin i*8 with the binding's exact extent.
// st+416..447 is the proof for the current slice initializer. Arena storage
// belongs to the program, not the view; these are shared mutable borrows.
/// Record a singleton arena region after checking alignment and extent.
effect(mmap) fn slice_region_single(m:int, off:int) -> int =
  let i = off / 8 in let bit = 1 << (i % 64) in
  (w28_sttb_st_s(m, 416, (i < 64) ? bit : 0) +
   w28_sttb_st_s(m, 424, (i >= 64 && i < 128) ? bit : 0) +
   w28_sttb_st_s(m, 432, (i >= 128 && i < 192) ? bit : 0) +
   w28_sttb_st_s(m, 440, (i >= 192) ? bit : 0)) & 0;

/// Copy or union region provenance of already live equal-extent capabilities.
effect(mmap) fn slice_region_union(m:int, a:int, b:int) -> int =
  (w28_sttb_st_s(m, 416, buf_u64(a, 32) | buf_u64(b, 32)) +
   w28_sttb_st_s(m, 424, buf_u64(a, 40) | buf_u64(b, 40)) +
   w28_sttb_st_s(m, 432, buf_u64(a, 48) | buf_u64(b, 48)) +
   w28_sttb_st_s(m, 440, buf_u64(a, 56) | buf_u64(b, 56))) & 0;

/// Append an immutable lexical slice descriptor with nonempty provenance.
effect(mmap) fn add_slice(m:int, h:int, slen:int) -> int =
  let n = w28_sttb_st_g(m, 40) in
  let a = w28_sttb_st_g(m, 416) in let b = w28_sttb_st_g(m, 424) in
  let c = w28_sttb_st_g(m, 432) in let d = w28_sttb_st_g(m, 440) in
  (n >= 128 || (a | b | c | d) == 0) ? fail_err(m, 32) : (
    let e = m + o_slices() + n * 64 in
    let z = w28_sttb_p64(e, 0, h) + w28_sttb_p64(e, 8, slen) +
            w28_sttb_p64(e, 16, 1) + w28_sttb_p64(e, 24, w28_sttb_st_g(m, 176)) +
            w28_sttb_p64(e, 32, a) + w28_sttb_p64(e, 40, b) +
            w28_sttb_p64(e, 48, c) + w28_sttb_p64(e, 56, d) in
    (w28_sttb_st_s(m, 40, n + 1) + z) & 0
  );

/// Expire every descriptor introduced in a closing lexical block.
effect(mmap) fn slice_expire_s(st:int, i:int, m:int) -> int =
  let row = m + o_slices() + i * 64 in
  (buf_u64(row, 24) >= w28_sttb_st_g(m, 176)) ?
    (st + w28_sttb_p64(row, 16, 0)) & 0 : st;

effect(mmap)
/// Search helper: slice s.
fn find_slice_s(res:int, i:int, m:int) -> int =
  (res >= 0 || i >= w28_sttb_st_g(m, 40)) ? res : (
    let e = m + o_slices() + i * 64 in
    (buf_u64(e, 0) == w28_sttb_st_g(m, 80)) ? i : res
  );

effect(mmap)
/// Search helper: slice.
fn find_slice(m:int, h:int) -> int =
  let _0 = w28_sttb_st_s(m, 80, h) in
  let i = iterate(find_slice_s, w28_sttb_st_g(m, 40), (0 - 1) + (_0 & 0), m) in
  // Keep expired rows as tombstones: never fall through to an untyped pointer.
  (i >= 0 && buf_u64(m + o_slices() + i * 64, 16) == 0) ?
    (let bad = fail_err(m, 33) in i + (bad & 0)) : i;

/// Resolve an emitted pool identifier to its recorded slice descriptor.
effect(mmap) fn slice_pool_index(m:int, off:int, len:int) -> int =
  (len <= 0) ? (0 - 1) : find_slice(m, w28_sttb_hash_slice(m, m + o_pool() + off, len));

/// Require the literal access width to agree with a known slice descriptor.
effect(mmap) fn slice_pool_width_ok(m:int, off:int, len:int, width:int) -> int =
  let i = slice_pool_index(m, off, len) in
  (i < 0 || buf_u64(m + o_slices() + i * 64, 8) == width) ? 1 : 0;

// === Lexer ===
/// Surface-to-TIR bridge helper: is ws.
/// Surface-to-TIR bridge helper: is digit.
/// Surface-to-TIR bridge helper: is id0.
/// Surface-to-TIR bridge helper: is id.
fn w28_sttb_is_id(c:int) -> int = (bslice_is_alpha_us(c) != 0 || bslice_is_digit(c) != 0) ? 1 : 0;

effect(mmap)
/// Surface-to-TIR bridge helper: skip line s.
fn w28_sttb_skip_line_s(st:int, _i:int, m:int) -> int =
  let p = w28_sttb_st_g(m, 8) in
  let n = w28_sttb_st_g(m, 0) in
  (st != 0 || p >= n) ? 1 :
  (w28_sttb_ub(m, p) == 10) ? (let _0 = w28_sttb_st_s(m, 8, p + 1) in 1 + _0) :
  (let _0 = w28_sttb_st_s(m, 8, p + 1) in 0 + _0);

effect(mmap)
/// Surface-to-TIR bridge helper: skip ws s.
fn w28_sttb_skip_ws_s(st:int, _i:int, m:int) -> int =
  let p = w28_sttb_st_g(m, 8) in
  let n = w28_sttb_st_g(m, 0) in
  (st != 0 || p >= n) ? 1 :
  let c = w28_sttb_ub(m, p) in
  (bslice_is_ws(c) != 0) ? (let _0 = w28_sttb_st_s(m, 8, p + 1) in 0 + _0) :
  (c == 47 && p + 1 < n && w28_sttb_ub(m, p + 1) == 47) ? (
    let _0 = w28_sttb_st_s(m, 8, p + 2) in
    let _1 = iterate(w28_sttb_skip_line_s, 4096, 0 + _0, m) in
    0 + (_1 & 0)
  ) : 1;

effect(mmap)
/// Surface-to-TIR bridge helper: skip ws.
fn w28_sttb_skip_ws(m:int) -> int =
  iterate(w28_sttb_skip_ws_s, 4096, 0, m) & 0;

effect(mmap)
/// Surface-to-TIR bridge helper: peek c.
fn w28_sttb_peek_c(m:int) -> int =
  let _0 = w28_sttb_skip_ws(m) in
  let p = w28_sttb_st_g(m, 8) in
  (p >= w28_sttb_st_g(m, 0)) ? 0 : w28_sttb_ub(m, p + (_0 & 0));

effect(mmap)
/// Surface-to-TIR bridge internal helper: peek c at.
fn peek_c_at(m:int, off:int) -> int =
  let _0 = w28_sttb_skip_ws(m) in
  let p = w28_sttb_st_g(m, 8) + off in
  (p >= w28_sttb_st_g(m, 0)) ? 0 : w28_sttb_ub(m, p + (_0 & 0));

effect(mmap)
/// Surface-to-TIR bridge helper: expect c.
fn w28_sttb_expect_c(m:int, ch:int) -> int =
  let c = w28_sttb_peek_c(m) in
  (c == ch) ? w28_sttb_st_s(m, 8, w28_sttb_st_g(m, 8) + 1) : fail_err(m, 32);

effect(mmap)
/// Surface-to-TIR bridge helper: read id s.
fn w28_sttb_read_id_s(st:int, _i:int, m:int) -> int =
  let p = w28_sttb_st_g(m, 8) in
  (st != 0 || p >= w28_sttb_st_g(m, 0) || w28_sttb_is_id(w28_sttb_ub(m, p)) == 0) ? 1 :
  (let _0 = w28_sttb_st_s(m, 8, p + 1) in 0 + _0);

effect(mmap)
/// Surface-to-TIR bridge helper: read id.
fn w28_sttb_read_id(m:int) -> int =
  let _0 = w28_sttb_skip_ws(m) in
  let s = w28_sttb_st_g(m, 8) in
  (s >= w28_sttb_st_g(m, 0) || bslice_is_alpha_us(w28_sttb_ub(m, s)) == 0) ? (
    let _1 = w28_sttb_st_s(m, 88, s) + w28_sttb_st_s(m, 96, 0) in 0 + _1
  ) : (
    let _1 = iterate(w28_sttb_read_id_s, 128, _0, m) in
    let e = w28_sttb_st_g(m, 8) in
    let _2 = w28_sttb_st_s(m, 88, s) + w28_sttb_st_s(m, 96, e - s) in
    (e - s) + ((_1 + _2) & 0)
  );

/// Accumulate decimal digits in the negative domain and reject out-of-range literals before overflow.
effect(mmap) fn w28_sttb_read_int_s(st:int, _i:int, m:int) -> int =
  let p = w28_sttb_st_g(m, 8) in
  (st != 0 || p >= w28_sttb_st_g(m, 0) || bslice_is_digit(w28_sttb_ub(m, p)) == 0) ? 1 : (
    let d = w28_sttb_ub(m, p) - 48 in
    let v = w28_sttb_st_g(m, 56) in
    let last = w28_sttb_st_g(m, 72) != 0 ? 8 : 7 in
    (v < -922337203685477580 || (v == -922337203685477580 && d > last)) ?
      (let _e = w28_sttb_st_s(m, 64, -1) in 1 + (_e & 0)) :
      (let _0 = w28_sttb_st_s(m, 56, v * 10 - d) + w28_sttb_st_s(m, 8, p + 1) + w28_sttb_st_s(m, 64, 1) in 0 + _0)
  );

/// Read a complete in-range signed decimal literal without forming abs(INT64_MIN).
effect(mmap) fn w28_sttb_read_int(m:int) -> int =
  let _0 = w28_sttb_skip_ws(m) in
  let p0 = w28_sttb_st_g(m, 8) in
  let neg = (p0 < w28_sttb_st_g(m, 0) && w28_sttb_ub(m, p0) == 45) ? 1 : 0 in
  let _1 = (neg != 0) ? w28_sttb_st_s(m, 8, p0 + 1) : 0 in
  let _2 = w28_sttb_st_s(m, 56, 0) + w28_sttb_st_s(m, 64, 0) + w28_sttb_st_s(m, 72, neg) in
  let _3 = iterate(w28_sttb_read_int_s, 24, (_0 + _1 + _2) & 0, m) in
  let p1 = w28_sttb_st_g(m, 8) in
  let ok = (w28_sttb_st_g(m, 64) == 1 &&
    (p1 >= w28_sttb_st_g(m, 0) || bslice_is_digit(w28_sttb_ub(m, p1)) == 0)) ? 1 : 0 in
  let v = w28_sttb_st_g(m, 56) in
  let _4 = (ok != 0 && neg == 0) ? w28_sttb_st_s(m, 56, 0 - v) : 0 in
  ok + ((_3 + _4) & 0);

// === Expression Parser (Precedence climbing -> flattened _tN SSA temporaries) ===
// Returns 0 on OK (atom in st+144 off, st+152 len in expr_pool), or 1 on error.

effect(mmap)
/// Surface-to-TIR bridge internal helper: alloc tmp.
fn alloc_tmp(m:int) -> int =
  let t = w28_sttb_st_g(m, 48) in
  let _0 = w28_sttb_st_s(m, 48, t + 1) in
  t + (_0 & 0);

// === Phase 6E: Safe Pure-i64 Constant Folding & Algebraic Identity Pass ===
// Controlled by flag at m + 2905000 (0 = opt ON [default], 1 = --no-opt).
// Never touches slice_get/slice_set bounds checks or OOB_TRAP semantics.
// Only folds provably-i64 literals (and _tN temps for algebraic identities),
// so ptr type-checking (rc=21) is preserved identically.
/// Return arena offset pointer for opt no.
fn o_opt_no() -> int = 2905000;

effect(mmap)
/// String/symbol pool helper: is tmp.
fn pool_is_tmp(m:int, off:int, len:int) -> int =
  (len >= 3 && w28_sttb_ub(m + o_pool() + off, 0) == 95 && w28_sttb_ub(m + o_pool() + off, 1) == 116 &&
   bslice_is_digit(w28_sttb_ub(m + o_pool() + off, 2)) != 0) ? 1 : 0;

effect(mmap)
/// String/symbol pool helper: parse i64 s.
fn pool_parse_i64_s(st:int, i:int, m:int) -> int =
  (st < 0) ? st : (
    let base = w28_sttb_st_g(m, 272) in
    let c = w28_sttb_ub(m + o_pool() + base, i) in
    (bslice_is_digit(c) == 0) ? (0 - 1) : (
      let acc = w28_sttb_st_g(m, 280) in
      let _0 = w28_sttb_st_s(m, 280, acc * 10 + (c - 48)) in
      1 + (_0 & 0)
    )
  );

effect(mmap)
/// Surface-to-TIR bridge internal helper: try parse pool i64.
fn try_parse_pool_i64(m:int, off:int, len:int) -> int =
  (len <= 0 || len > 18) ? 0 : (
    let p = m + o_pool() + off in
    let neg = (w28_sttb_ub(p, 0) == 45) ? 1 : 0 in
    let start = neg in
    let digits = len - start in
    (digits <= 0) ? 0 : (
      let _0 = w28_sttb_st_s(m, 272, off + start) + w28_sttb_st_s(m, 280, 0) in
      let ok = iterate(pool_parse_i64_s, digits, _0 & 0, m) in
      (ok < 0) ? 0 : (
        let v = w28_sttb_st_g(m, 280) in
        let sv = (neg != 0) ? (0 - v) : v in
        let _1 = w28_sttb_st_s(m, 264, sv) in
        1 + (_1 & 0)
      )
    )
  );

/// Surface-to-TIR bridge internal helper: can fold bin.
fn can_fold_bin(op_kind:int, rv:int) -> int =
  (op_kind == 7 || op_kind == 8) ? ((rv >= 0 && rv < 63) ? 1 : 0) :
  (op_kind == 13 || op_kind == 14) ? ((rv != 0 && rv != (0 - 1)) ? 1 : 0) : 1;

/// Surface-to-TIR bridge internal helper: eval fold bin.
fn eval_fold_bin(lv:int, rv:int, op_kind:int) -> int =
  (op_kind == 1) ? (lv + rv) :
  (op_kind == 2) ? (lv - rv) :
  (op_kind == 3) ? (lv * rv) :
  (op_kind == 4) ? (lv & rv) :
  (op_kind == 5) ? (lv | rv) :
  (op_kind == 6) ? (lv ^ rv) :
  (op_kind == 7) ? (lv << (rv & 63)) :
  (op_kind == 8) ? (lv >> (rv & 63)) :
  (op_kind == 9) ? ((lv == rv) ? 1 : 0) :
  (op_kind == 10) ? ((lv != rv) ? 1 : 0) :
  (op_kind == 11) ? ((lv < rv) ? 1 : 0) :
  (op_kind == 13) ? (lv / rv) :
  (op_kind == 14) ? (lv % rv) :
  ((lv > rv) ? 1 : 0);

effect(mmap)
/// String/symbol pool helper: copy slice.
fn pool_copy_slice(m:int, off:int, len:int) -> int =
  let dst = w28_sttb_st_g(m, 136) in
  let _0 = sttb_copy_n(m + o_pool() + dst, 0, m + o_pool() + off, 0, len) in
  let _1 = w28_sttb_st_s(m, 136, dst + len) + w28_sttb_st_s(m, 160, 0) in
  let _2 = w28_sttb_st_s(m, 144, dst) + w28_sttb_st_s(m, 152, len) in
  (_0 + _1 + _2) & 0;

effect(mmap)
/// TIR emitter helper: bin tmp raw.
fn emit_bin_tmp_raw(m:int, loff:int, llen:int, op_kind:int, roff:int, rlen:int) -> int =
  // op_kind: 1=+, 2=-, 3=*, 4=&, 5=|, 6=^, 7=<<, 8=>>, 9===, 10=!=, 11=<, 12=>, 13=/, 14=%
  let tid = alloc_tmp(m) in
  let _0 = out_tmp_decl_open(m, tid) in
  let _1 = out_pool(m, loff, llen) + out_b(m, 32) in
  let _2 =
    (op_kind == 1) ? out_b(m, 43) :
    (op_kind == 2) ? out_b(m, 45) :
    (op_kind == 3) ? out_b(m, 42) :
    (op_kind == 4) ? out_b(m, 38) :
    (op_kind == 5) ? out_b(m, 124) :
    (op_kind == 6) ? out_b(m, 94) :
    (op_kind == 7) ? out_b2(m, 60, 60) :
    (op_kind == 8) ? out_b2(m, 62, 62) :
    (op_kind == 9) ? out_b2(m, 61, 61) :
    (op_kind == 10) ? out_b2(m, 33, 61) :
    (op_kind == 11) ? out_b(m, 60) :
    (op_kind == 13) ? out_b(m, 47) :
    (op_kind == 14) ? out_b(m, 37) :
    out_b(m, 62) in
  let _3 = out_b(m, 32) + out_pool(m, roff, rlen) + out_b2(m, 59, 10) in
  let _4 = pool_set_tmp(m, tid) in
  let _5 = w28_sttb_st_s(m, 160, 0) in
  (_0 + _1 + _2 + _3 + _4 + _5) & 0;

effect(mmap)
/// TIR emitter helper: bin tmp.
fn emit_bin_tmp(m:int, loff:int, llen:int, op_kind:int, roff:int, rlen:int) -> int =
  (buf_u64(m + o_opt_no(), 0) != 0) ? emit_bin_tmp_raw(m, loff, llen, op_kind, roff, rlen) : (
    let lk = try_parse_pool_i64(m, loff, llen) in
    let lv = w28_sttb_st_g(m, 264) in
    let rk = try_parse_pool_i64(m, roff, rlen) in
    let rv = w28_sttb_st_g(m, 264) in
    (lk != 0 && rk != 0 && can_fold_bin(op_kind, rv) != 0) ? (
      let fv = eval_fold_bin(lv, rv, op_kind) in
      (pool_fmt_i64(m, fv) + w28_sttb_st_s(m, 160, 1) + w28_sttb_st_s(m, 168, fv)) & 0
    ) :
    // Algebraic identities when non-const operand is a pure _tN i64 temp
    (rk != 0 && pool_is_tmp(m, loff, llen) != 0 && (
      (rv == 0 && (op_kind == 1 || op_kind == 2 || op_kind == 5 || op_kind == 6 || op_kind == 7 || op_kind == 8)) ||
      (rv == 1 && (op_kind == 3 || op_kind == 13))
    )) ? pool_copy_slice(m, loff, llen) :
    (lk != 0 && pool_is_tmp(m, roff, rlen) != 0 && (
      (lv == 0 && (op_kind == 1 || op_kind == 5 || op_kind == 6)) ||
      (lv == 1 && op_kind == 3)
    )) ? pool_copy_slice(m, roff, rlen) :
    (rk != 0 && rv == 0 && pool_is_tmp(m, loff, llen) != 0 && (op_kind == 3 || op_kind == 4)) ? (
      (pool_fmt_i64(m, 0) + w28_sttb_st_s(m, 160, 1) + w28_sttb_st_s(m, 168, 0)) & 0
    ) :
    (lk != 0 && lv == 0 && pool_is_tmp(m, roff, rlen) != 0 && (op_kind == 3 || op_kind == 4)) ? (
      (pool_fmt_i64(m, 0) + w28_sttb_st_s(m, 160, 1) + w28_sttb_st_s(m, 168, 0)) & 0
    ) :
    emit_bin_tmp_raw(m, loff, llen, op_kind, roff, rlen)
  );

// Non-recursive atom/simple-binop helper (avoids mutual recursion in S2)
effect(mmap)
/// Pack a validated str slice (ptr, len) into a 16-byte slot; fail-closed on empty ptr or len overflow.
fn w28_sttb_str_pack(slot:int, ptr:int, len:int, cap:int) -> int =
  (slot <= 0 || ptr <= 0 || cap <= 0 || len < 0 || len > cap) ? (0 - 1) : (
    let _0 = w28_sttb_p64(slot, 0, ptr) in
    let _1 = w28_sttb_p64(slot, 8, len) in
    0 + ((_0 + _1) & 0)
  );

/// Return the base pointer of a packed str slice slot.
fn w28_sttb_str_ptr(slot:int) -> int =
  (slot <= 0) ? 0 : buf_u64(slot, 0);

/// Return the byte length of a packed str slice slot.
fn w28_sttb_str_len(slot:int) -> int =
  (slot <= 0) ? (0 - 1) : buf_u64(slot, 8);

/// Bounds-checked byte load from a packed str slice; returns -1 on empty or out-of-bounds index.
fn w28_sttb_str_byte(slot:int, idx:int) -> int =
  let ptr = w28_sttb_str_ptr(slot) in
  let len = w28_sttb_str_len(slot) in
  (ptr <= 0 || len <= 0 || idx < 0 || idx >= len) ? (0 - 1) : (buf_byte(ptr, idx) & 255);

effect(mmap)
/// Step helper for bounded bytewise equality across two packed str slice slots.
fn w28_sttb_str_eq_s(eq:int, i:int, ctx:int) -> int =
  (eq == 0) ? 0 : (
    let ap = buf_u64(ctx, 0) in
    let bp = buf_u64(ctx, 8) in
    (w28_sttb_ub(ap, i) == w28_sttb_ub(bp, i)) ? 1 : 0
  );

effect(mmap)
/// Bounded bytewise equality between two packed str slice slots; returns -1 on invalid slot, 1 if equal, 0 otherwise.
fn w28_sttb_str_eq(m:int, a_slot:int, b_slot:int) -> int =
  let ap = w28_sttb_str_ptr(a_slot) in
  let al = w28_sttb_str_len(a_slot) in
  let bp = w28_sttb_str_ptr(b_slot) in
  let bl = w28_sttb_str_len(b_slot) in
  (ap <= 0 || bp <= 0 || al < 0 || bl < 0) ? (0 - 1) :
  (al != bl) ? 0 :
  (al == 0) ? 1 : (
    let ctx = m + w28_sttb_o_st() + 8320 in
    let _0 = w28_sttb_p64(ctx, 0, ap) + w28_sttb_p64(ctx, 8, bp) in
    iterate(w28_sttb_str_eq_s, al, 1 + (_0 & 0), ctx)
  );


/// Return 1 if slice matches a surface language keyword.
effect(mmap) fn is_kw_str(p:int, l:int) -> int = (l == 3 && w28_sttb_ub(p, 0) == 115 && w28_sttb_ub(p, 1) == 116 && w28_sttb_ub(p, 2) == 114) ? 1 : 0;
/// Compare slice against keyword string literal.
effect(mmap) fn is_kw_str_eq(p:int, l:int) -> int = (l == 6 && w28_sttb_ub(p, 0) == 115 && w28_sttb_ub(p, 1) == 116 && w28_sttb_ub(p, 2) == 114 && w28_sttb_ub(p, 3) == 95 && w28_sttb_ub(p, 4) == 101 && w28_sttb_ub(p, 5) == 113) ? 1 : 0;

// Struct field registry: st+256 = count
effect(mmap)
/// Register a struct (struct_hash, field_hash) pair in the field table.
fn add_sfield(m:int, sh:int, fh:int) -> int =
  let n = w28_sttb_st_g(m, 256) in
  (n >= 256) ? 0 : (
    let e = m + o_sfields() + n * 16 in
    let _0 = w28_sttb_p64(e, 0, sh) + w28_sttb_p64(e, 8, fh) in
    (w28_sttb_st_s(m, 256, n + 1) + _0) & 0
  );

effect(mmap)
/// Scan step checking whether a struct field table entry matches.
fn has_sfield_s(res:int, i:int, m:int) -> int =
  (res != 0 || i >= w28_sttb_st_g(m, 256)) ? res : (
    let e = m + o_sfields() + i * 16 in
    (buf_u64(e, 0) == w28_sttb_st_g(m, 80) && buf_u64(e, 8) == w28_sttb_st_g(m, 72)) ? 1 : res
  );

effect(mmap)
/// Return 1 if (struct_hash, field_hash) exists in the field table.
fn has_sfield(m:int, sh:int, fh:int) -> int =
  let _0 = w28_sttb_st_s(m, 80, sh) + w28_sttb_st_s(m, 72, fh) in
  iterate(has_sfield_s, w28_sttb_st_g(m, 256), 0 + (_0 & 0), m);

// Struct variable type registry: st+288 = count
effect(mmap)
/// Record a struct variable binding (var_hash, type slice, type_hash).
fn add_svar(m:int, vh:int, toff:int, tlen:int, th:int) -> int =
  let n = w28_sttb_st_g(m, 288) in
  (n >= 64) ? 0 : (
    let e = m + o_svars() + n * 32 in
    let _0 = w28_sttb_p64(e, 0, vh) + w28_sttb_p64(e, 8, toff) + w28_sttb_p64(e, 16, tlen) + w28_sttb_p64(e, 24, th) in
    (w28_sttb_st_s(m, 288, n + 1) + _0) & 0
  );

effect(mmap)
/// Scan step locating a struct variable binding by name hash.
fn find_svar_s(res:int, i:int, m:int) -> int =
  (res >= 0 || i >= w28_sttb_st_g(m, 288)) ? res : (
    let e = m + o_svars() + i * 32 in
    (buf_u64(e, 0) == w28_sttb_st_g(m, 80)) ? i : res
  );

effect(mmap)
/// Look up a struct variable binding index by name hash or return -1.
fn find_svar(m:int, vh:int) -> int =
  let _0 = w28_sttb_st_s(m, 80, vh) in
  iterate(find_svar_s, w28_sttb_st_g(m, 288), (0 - 1) + (_0 & 0), m);

// Packed str variable registry: st+296 = count, st+304 = data cursor
effect(mmap)
/// Record a packed str variable binding (var_hash, slot ptr, byte len).
fn add_str_var(m:int, vh:int, slot:int, slen:int) -> int =
  let n = w28_sttb_st_g(m, 296) in
  (n >= 64) ? (0 - 1) : (
    let e = m + o_str_vars() + n * 32 in
    let _0 = w28_sttb_p64(e, 0, vh) + w28_sttb_p64(e, 8, slot) + w28_sttb_p64(e, 16, slen) + w28_sttb_p64(e, 24, 0) in
    (w28_sttb_st_s(m, 296, n + 1) + _0) & 0
  );

effect(mmap)
/// Scan step locating a packed str variable binding by name hash.
fn find_str_var_s(res:int, i:int, m:int) -> int =
  (res >= 0 || i >= w28_sttb_st_g(m, 296)) ? res : (
    let e = m + o_str_vars() + i * 32 in
    (buf_u64(e, 0) == w28_sttb_st_g(m, 80)) ? i : res
  );

effect(mmap)
/// Look up a packed str variable binding index by name hash or return -1.
fn find_str_var(m:int, vh:int) -> int =
  let _0 = w28_sttb_st_s(m, 80, vh) in
  iterate(find_str_var_s, w28_sttb_st_g(m, 296), (0 - 1) + (_0 & 0), m);

effect(mmap)
/// Scan step copying one byte of a bounded string literal into str_data.
fn read_str_lit_s(done:int, _i:int, m:int) -> int =
  (done != 0 || w28_sttb_st_g(m, 24) != 0) ? 1 : (
    let pos = w28_sttb_st_g(m, 8) in
    let slen = w28_sttb_st_g(m, 0) in
    (pos >= slen) ? (let _e = fail_err(m, 32) in 1) : (
      let c = w28_sttb_ub(m, pos) in
      (c == 34) ? (let _0 = w28_sttb_st_s(m, 8, pos + 1) in 1 + (_0 & 0)) : (
        let cur = w28_sttb_st_g(m, 304) in
        let l = w28_sttb_st_g(m, 64) in
        (l >= 256 || cur + l >= 16380) ? (let _e = fail_err(m, 33) in 1) : (
          (c == 92) ? (
            (pos + 1 >= slen) ? (let _e = fail_err(m, 32) in 1) : (
              let esc = w28_sttb_ub(m, pos + 1) in
              let ev = (esc == 34) ? 34 : (esc == 92) ? 92 : (esc == 110) ? 10 : (esc == 116) ? 9 : (0 - 1) in
              (ev < 0) ? (let _e = fail_err(m, 32) in 1) : (
                let _1 = w28_sttb_sb(m + o_str_data(), cur + l, ev) + w28_sttb_st_s(m, 64, l + 1) + w28_sttb_st_s(m, 8, pos + 2) in
                0 + (_1 & 0)
              )
            )
          ) : (
            let _1 = w28_sttb_sb(m + o_str_data(), cur + l, c) + w28_sttb_st_s(m, 64, l + 1) + w28_sttb_st_s(m, 8, pos + 1) in
            0 + (_1 & 0)
          )
        )
      )
    )
  );

/// Read a double-quoted string literal (max 256 B) and pack it into slot via w28_sttb_str_pack.
/// Returns byte length on success, or -1 on error (setting st+24).
effect(mmap)
/// Parse a quoted string literal (<=256 B) and pack it into a 16-byte str slot.
fn read_str_lit_pack(m:int, slot:int) -> int =
  let _0 = w28_sttb_expect_c(m, 34) in
  (w28_sttb_st_g(m, 24) != 0) ? (0 - 1) : (
    let cur = w28_sttb_st_g(m, 304) in
    let _1 = w28_sttb_st_s(m, 64, 0) in
    let _2 = iterate(read_str_lit_s, 260, (_0 + _1) & 0, m) in
    (w28_sttb_st_g(m, 24) != 0) ? (0 - 1) : (
      let l = w28_sttb_st_g(m, 64) in
      let _3 = w28_sttb_st_s(m, 304, cur + l + 1) in
      let prc = w28_sttb_str_pack(slot, m + o_str_data() + cur, l, 256) in
      (prc != 0) ? (let _e = fail_err(m, 33) in (0 - 1)) : (l + ((_2 + _3) & 0))
    )
  );

effect(mmap)
/// Parse a str_eq argument (string literal or bound str var) into a slot pointer.
fn parse_str_eq_arg(m:int, tmp_slot:int) -> int =
  let c = w28_sttb_peek_c(m) in
  (c == 34) ? (
    let l = read_str_lit_pack(m, tmp_slot) in
    (l < 0 || w28_sttb_st_g(m, 24) != 0) ? 0 : tmp_slot
  ) :
  (bslice_is_alpha_us(c) != 0) ? (
    let _l = w28_sttb_read_id(m) in
    let s1 = w28_sttb_st_g(m, 88) in let l1 = w28_sttb_st_g(m, 96) in
    let vh = w28_sttb_hash_slice(m, m + s1, l1) in
    let si = find_str_var(m, vh) in
    (si < 0) ? (let _e = fail_err(m, 32) in 0) : (buf_u64(m + o_str_vars() + si * 32, 8) + (_l & 0))
  ) : (let _e = fail_err(m, 32) in 0);

effect(mmap)
/// Lower str_eq(a, b) to constant 1 or 0 via w28_sttb_str_eq.
fn parse_str_eq_expr(m:int) -> int =
  let _0 = w28_sttb_expect_c(m, 40) in
  let sa = parse_str_eq_arg(m, m + o_str_slots() + 1024) in
  let _1 = w28_sttb_expect_c(m, 44) in
  let sb = parse_str_eq_arg(m, m + o_str_slots() + 1040) in
  let _2 = w28_sttb_expect_c(m, 41) in
  (w28_sttb_st_g(m, 24) != 0 || sa <= 0 || sb <= 0) ? (let _e = (w28_sttb_st_g(m, 24) != 0) ? 0 : fail_err(m, 32) in 1) : (
    let eq = w28_sttb_str_eq(m, sa, sb) in
    (eq < 0) ? (let _e = fail_err(m, 32) in 1) : (
      let _3 = pool_fmt_i64(m, eq) + w28_sttb_st_s(m, 160, 1) + w28_sttb_st_s(m, 168, eq) in
      (_0 + _1 + _2 + _3) & 0
    )
  );

/// Emit disambiguated struct field read `s.field` as `let _tN: T = get(s, Struct.field);`.
effect(mmap)
/// Validate s.field against struct tables and emit get(s, Struct.field).
fn emit_struct_field_read(m:int, p1:int, l1:int, s2:int, l2:int) -> int =
  let vh = w28_sttb_hash_slice(m, p1, l1) in
  let svi = find_svar(m, vh) in
  (svi < 0) ? (let _e = fail_err(m, 32) in 1) : (
    let ve = m + o_svars() + svi * 32 in
    let toff = buf_u64(ve, 8) in
    let tlen = buf_u64(ve, 16) in
    let th = buf_u64(ve, 24) in
    let fh = w28_sttb_hash_slice(m, m + s2, l2) in
    (has_sfield(m, th, fh) == 0) ? (let _e = fail_err(m, 32) in 1) : (
      let _c1 = sttb_copy_n(m + w28_sttb_o_st() + 1024, 0, m + toff, 0, tlen) in
      let _cd = w28_sttb_sb(m + w28_sttb_o_st() + 1024, tlen, 46) in
      let _c2 = sttb_copy_n(m + w28_sttb_o_st() + 1024 + tlen + 1, 0, m + s2, 0, l2) in
      let tqh = w28_sttb_hash_slice(m, m + w28_sttb_o_st() + 1024, tlen + 1 + l2) in
      let is_f = is_f32_field(m, tqh) in
      let tid = alloc_tmp(m) in
      let _0 = (is_f != 0) ? out_tmp_decl_f32(m, tid) : out_tmp_decl_open(m, tid) in
      let _1 = out_b4(m, 103, 101, 116, 40) + out_slice(m, p1, l1) + out_b2(m, 44, 32) in
      let _2 = out_slice(m, m + toff, tlen) + out_b(m, 46) + out_slice(m, m + s2, l2) + out_b3(m, 41, 59, 10) in
      let _3 = pool_set_tmp(m, tid) + w28_sttb_st_s(m, 160, 0) in
      (_c1 + _cd + _c2 + _0 + _1 + _2 + _3) & 0
    )
  );

effect(mmap)
/// Surface parser helper: atom only.
fn parse_atom_only(m:int, allow_match:int) -> int =
  (w28_sttb_st_g(m, 24) != 0) ? 1 : (
    let c = w28_sttb_peek_c(m) in
    (bslice_is_digit(c) != 0 || (c == 45 && bslice_is_digit(peek_c_at(m, 1)) != 0)) ? (
      let ok = w28_sttb_read_int(m) in
      (ok == 0) ? (let _e = fail_err(m, 32) in 1) : (
        let v = w28_sttb_st_g(m, 56) in
        (pool_fmt_i64(m, v) + w28_sttb_st_s(m, 160, 1) + w28_sttb_st_s(m, 168, v)) & 0
      )
    ) :
    (bslice_is_alpha_us(c) != 0) ? (
      let _l = w28_sttb_read_id(m) in
      let s1 = w28_sttb_st_g(m, 88) in let l1 = w28_sttb_st_g(m, 96) in
      let p1 = m + s1 in
      let live = find_slice(m, w28_sttb_hash_slice(m, p1, l1)) in
      (w28_sttb_st_g(m, 24) != 0) ? 1 + (live & 0) :
      (allow_match != 0 && is_kw_match(p1, l1) != 0 && bslice_is_alpha_us(w28_sttb_peek_c(m)) != 0) ?
        parse_const_enum_match(m) :
      (match_local_kind(m, p1, l1) > 0) ? (let e = fail_err(m, 32) in 1) :
      (is_kw_str_eq(p1, l1) != 0 && w28_sttb_peek_c(m) == 40) ? parse_str_eq_expr(m) :
      (w28_sttb_peek_c(m) == 46) ? (
        let _0 = w28_sttb_expect_c(m, 46) in
        let _l2 = w28_sttb_read_id(m) in
        let s2 = w28_sttb_st_g(m, 88) in let l2 = w28_sttb_st_g(m, 96) in
        let _cp1 = sttb_copy_n(m + w28_sttb_o_st() + 1024, 0, p1, 0, l1) in
        let _cpd = w28_sttb_sb(m + w28_sttb_o_st() + 1024, l1, 46) in
        let _cp2 = sttb_copy_n(m + w28_sttb_o_st() + 1024 + l1 + 1, 0, m + s2, 0, l2) in
        let fqh = w28_sttb_hash_slice(m, m + w28_sttb_o_st() + 1024, l1 + 1 + l2) in
        let ei = find_enum_qual(m, fqh) in
        (ei >= 0) ? (
          let ev = buf_u64(m + o_enums() + ei * 32, 16) in
          (_0 + _l2 + _cp1 + _cpd + _cp2 + pool_fmt_i64(m, ev) + w28_sttb_st_s(m, 160, 1) + w28_sttb_st_s(m, 168, ev)) & 0
        ) : (emit_struct_field_read(m, p1, l1, s2, l2) + ((_0 + _l2 + _cp1 + _cpd + _cp2) & 0))
      ) : (
        let sh = w28_sttb_hash_slice(m, p1, l1) in
        let ei = find_enum_short(m, sh) in
        (ei >= 0) ? (
          let ev = buf_u64(m + o_enums() + ei * 32, 16) in
          (pool_fmt_i64(m, ev) + w28_sttb_st_s(m, 160, 1) + w28_sttb_st_s(m, 168, ev)) & 0
        ) : (
          (pool_copy(m, p1, l1) + w28_sttb_st_s(m, 160, 0)) & 0
        )
      )
    ) : (let _e = fail_err(m, 32) in 1)
  );

effect(mmap)
/// Return 1 if the non-literal expression at pool[off..off+len] names a packed str variable.
fn is_str_var_pool(m:int, off:int, len:int, inum:int) -> int =
  (inum != 0 || len <= 0) ? 0 :
  (find_str_var(m, w28_sttb_hash_slice(m, m + o_pool() + off, len)) >= 0) ? 1 : 0;

/// Return operator precedence for simple parenthesized expression lowering.
fn spexpr_op_prec(okind:int) -> int =
  (okind == 3 || okind == 13 || okind == 14) ? 6 :
  (okind == 1 || okind == 2) ? 5 :
  (okind == 7 || okind == 8) ? 4 :
  (okind == 4) ? 3 :
  (okind == 6) ? 2 :
  (okind == 5) ? 1 :
  (okind >= 9 && okind <= 12) ? 0 : (0 - 1);

effect(mmap)
/// Push a value entry onto the standalone simple paren-expr value stack.
fn spexpr_push_val(m:int, off:int, len:int, is_num:int, num_val:int) -> int =
  let vsp = buf_u64(m + o_spexpr_st(), 0) in
  (vsp >= 64) ? (let _e = fail_err(m, 32) in 1) : (
    let vb = m + o_spexpr_val() + vsp * 32 in
    let _0 = w28_sttb_p64(vb, 0, off) + w28_sttb_p64(vb, 8, len) +
             w28_sttb_p64(vb, 16, is_num) + w28_sttb_p64(vb, 24, num_val) +
             w28_sttb_p64(m + o_spexpr_st(), 0, vsp + 1) in
    _0 & 0
  );

effect(mmap)
/// Reduce the top binary operator on the simple paren-expr stacks.
fn spexpr_reduce_top(m:int) -> int =
  let vsp = buf_u64(m + o_spexpr_st(), 0) in
  let osp = buf_u64(m + o_spexpr_st(), 8) in
  (osp <= 0 || vsp < 2) ? (let _e = fail_err(m, 32) in 1) : (
    let okind = buf_u64(m + o_spexpr_op(), (osp - 1) * 8) in
    (okind <= 0) ? (let _e = fail_err(m, 32) in 1) : (
      let rb = m + o_spexpr_val() + (vsp - 1) * 32 in
      let lb = m + o_spexpr_val() + (vsp - 2) * 32 in
      let roff = buf_u64(rb, 0) in let rlen = buf_u64(rb, 8) in let rinum = buf_u64(rb, 16) in
      let loff = buf_u64(lb, 0) in let llen = buf_u64(lb, 8) in let linum = buf_u64(lb, 16) in
      ((okind >= 9 && okind <= 12) && (is_str_var_pool(m, loff, llen, linum) != 0 || is_str_var_pool(m, roff, rlen, rinum) != 0)) ?
        (let _e = fail_err(m, 32) in 1) : (
        let _0 = w28_sttb_p64(m + o_spexpr_st(), 0, vsp - 2) + w28_sttb_p64(m + o_spexpr_st(), 8, osp - 1) in
        let _1 = emit_bin_tmp(m, loff, llen, okind, roff, rlen) in
        (w28_sttb_st_g(m, 24) != 0) ? 1 : (
          let _2 = spexpr_push_val(m, w28_sttb_st_g(m, 144), w28_sttb_st_g(m, 152),
                                   w28_sttb_st_g(m, 160), w28_sttb_st_g(m, 168)) in
          (_0 + _1 + _2) & 0
        )
      )
    )
  );

effect(mmap)
/// Pop and reduce simple paren-expr operators until a matching left paren.
fn spexpr_reduce_lp_s(done:int, _i:int, m:int) -> int =
  (done != 0 || w28_sttb_st_g(m, 24) != 0) ? 1 : (
    let osp = buf_u64(m + o_spexpr_st(), 8) in
    (osp <= 0) ? (let _e = fail_err(m, 32) in 1) : (
      let top_op = buf_u64(m + o_spexpr_op(), (osp - 1) * 8) in
      (top_op == 0) ? (let _0 = w28_sttb_p64(m + o_spexpr_st(), 8, osp - 1) in 1 + (_0 & 0)) : spexpr_reduce_top(m)
    )
  );

effect(mmap)
/// Pop and reduce simple paren-expr operators with >= target precedence.
fn spexpr_reduce_prec_s(done:int, _i:int, m:int) -> int =
  (done != 0 || w28_sttb_st_g(m, 24) != 0) ? 1 : (
    let osp = buf_u64(m + o_spexpr_st(), 8) in
    (osp <= 0) ? 1 : (
      let top_op = buf_u64(m + o_spexpr_op(), (osp - 1) * 8) in
      let min_p = buf_u64(m + o_spexpr_st(), 32) in
      (top_op == 0 || spexpr_op_prec(top_op) < min_p) ? 1 : spexpr_reduce_top(m)
    )
  );

effect(mmap)
/// Single shunting-yard step for standalone parenthesized simple arguments.
fn spexpr_step(done:int, _i:int, m:int) -> int =
  (done != 0 || w28_sttb_st_g(m, 24) != 0) ? 1 : (
    let expect_op = buf_u64(m + o_spexpr_st(), 24) in
    let c0 = w28_sttb_peek_c(m) in
    (expect_op == 0) ? (
      (c0 == 40) ? (
        let osp = buf_u64(m + o_spexpr_st(), 8) in
        let pd = buf_u64(m + o_spexpr_st(), 16) in
        (osp >= 64 || pd >= 32) ? (let _e = fail_err(m, 32) in 1) : (
          let _0 = w28_sttb_st_s(m, 8, w28_sttb_st_g(m, 8) + 1) +
                   w28_sttb_p64(m + o_spexpr_op(), osp * 8, 0) +
                   w28_sttb_p64(m + o_spexpr_st(), 8, osp + 1) +
                   w28_sttb_p64(m + o_spexpr_st(), 16, pd + 1) in
          _0 & 0
        )
      ) : (
        let _0 = parse_atom_only(m, buf_u64(m + o_spexpr_st(), 40)) in
        (w28_sttb_st_g(m, 24) != 0) ? 1 : (
          let _1 = spexpr_push_val(m, w28_sttb_st_g(m, 144), w28_sttb_st_g(m, 152),
                                   w28_sttb_st_g(m, 160), w28_sttb_st_g(m, 168)) +
                   w28_sttb_p64(m + o_spexpr_st(), 24, 1) in
          (_0 + _1) & 0
        )
      )
    ) : (
      (c0 == 41) ? (
        let _0 = w28_sttb_st_s(m, 8, w28_sttb_st_g(m, 8) + 1) in
        let _1 = iterate(spexpr_reduce_lp_s, 64, _0 & 0, m) in
        (w28_sttb_st_g(m, 24) != 0) ? 1 : (
          let osp = buf_u64(m + o_spexpr_st(), 8) in
          let pd = buf_u64(m + o_spexpr_st(), 16) in
          (pd == 0) ? (
            (osp != 0) ? (let _e = fail_err(m, 32) in 1) : (1 + (_1 & 0))
          ) : (
            let _2 = w28_sttb_p64(m + o_spexpr_st(), 16, pd - 1) in
            (_1 + _2) & 0
          )
        )
      ) : (
        let c1 = peek_c_at(m, 1) in
        let okind =
          (c0 == 42) ? 3 :
          (c0 == 47 && c1 != 47) ? 13 :
          (c0 == 37) ? 14 :
          (c0 == 43) ? 1 :
          (c0 == 45) ? 2 :
          (c0 == 60 && c1 == 60) ? 7 :
          (c0 == 62 && c1 == 62) ? 8 :
          (c0 == 61 && c1 == 61) ? 9 :
          (c0 == 33 && c1 == 61) ? 10 :
          (c0 == 60 && c1 != 60) ? 11 :
          (c0 == 62 && c1 != 62) ? 12 :
          (c0 == 38) ? 4 :
          (c0 == 94) ? 6 :
          (c0 == 124) ? 5 : 0 in
        (okind == 0) ? (let _e = fail_err(m, 32) in 1) : (
          let adv = (okind == 7 || okind == 8 || okind == 9 || okind == 10) ? 2 : 1 in
          let _0 = w28_sttb_st_s(m, 8, w28_sttb_st_g(m, 8) + adv) +
                   w28_sttb_p64(m + o_spexpr_st(), 32, spexpr_op_prec(okind)) in
          let _1 = iterate(spexpr_reduce_prec_s, 64, _0 & 0, m) in
          (w28_sttb_st_g(m, 24) != 0) ? 1 : (
            let osp = buf_u64(m + o_spexpr_st(), 8) in
            (osp >= 64) ? (let _e = fail_err(m, 32) in 1) : (
              let _2 = w28_sttb_p64(m + o_spexpr_op(), osp * 8, okind) +
                       w28_sttb_p64(m + o_spexpr_st(), 8, osp + 1) +
                       w28_sttb_p64(m + o_spexpr_st(), 24, 0) in
              (_1 + _2) & 0
            )
          )
        )
      )
    )
  );

effect(mmap)
/// Parse a parenthesized arithmetic expression for array indices and f32_* args.
fn parse_simple_paren_expr(m:int) -> int =
  let _0 = w28_sttb_expect_c(m, 40) +
           w28_sttb_p64(m + o_spexpr_op(), 0, 0) +
           w28_sttb_p64(m + o_spexpr_st(), 0, 0) +
           w28_sttb_p64(m + o_spexpr_st(), 8, 1) +
           w28_sttb_p64(m + o_spexpr_st(), 16, 0) +
           w28_sttb_p64(m + o_spexpr_st(), 24, 0) in
  let _1 = iterate(spexpr_step, 256, _0 & 0, m) in
  (w28_sttb_st_g(m, 24) != 0) ? 1 : (
    let pd = buf_u64(m + o_spexpr_st(), 16) in
    let vsp = buf_u64(m + o_spexpr_st(), 0) in
    (pd != 0 || vsp != 1) ? (let _e = fail_err(m, 32) in 1) : (
      let vb = m + o_spexpr_val() in
      let _2 = w28_sttb_st_s(m, 144, buf_u64(vb, 0)) +
               w28_sttb_st_s(m, 152, buf_u64(vb, 8)) +
               w28_sttb_st_s(m, 160, buf_u64(vb, 16)) +
               w28_sttb_st_s(m, 168, buf_u64(vb, 24)) in
      (_1 + _2) & 0
    )
  );

effect(mmap)
/// Surface parser helper: tail loop for left-associative * / % inside simple arg.
fn parse_simple_term_tail(done:int, _i:int, m:int) -> int =
  (done != 0 || w28_sttb_st_g(m, 24) != 0) ? 1 : (
    let c = w28_sttb_peek_c(m) in
    let okind = (c == 42) ? 3 : (c == 47 && peek_c_at(m, 1) != 47) ? 13 : (c == 37) ? 14 : 0 in
    (okind == 0) ? 1 : (
      let loff = w28_sttb_st_g(m, 144) in let llen = w28_sttb_st_g(m, 152) in
      let _1 = w28_sttb_st_s(m, 8, w28_sttb_st_g(m, 8) + 1) in
      let _2 = (w28_sttb_peek_c(m) == 40) ? parse_simple_paren_expr(m) : parse_atom_only(m, buf_u64(m + o_spexpr_st(), 40)) in
      (w28_sttb_st_g(m, 24) != 0) ? 1 : (
        let roff = w28_sttb_st_g(m, 144) in let rlen = w28_sttb_st_g(m, 152) in
        let _3 = emit_bin_tmp(m, loff, llen, okind, roff, rlen) in
        0 + ((_1 + _2 + _3) & 0)
      )
    )
  );

effect(mmap)
/// Surface parser helper: multiplicative term for simple arg (* / % with bounded chain).
fn parse_simple_term(m:int) -> int =
  let _0 = (w28_sttb_peek_c(m) == 40) ? parse_simple_paren_expr(m) : parse_atom_only(m, buf_u64(m + o_spexpr_st(), 40)) in
  (w28_sttb_st_g(m, 24) != 0) ? 1 : (iterate(parse_simple_term_tail, 32, _0 & 0, m) & 0);

effect(mmap)
/// Surface parser helper: tail loop for left-associative + - inside simple arg.
fn parse_simple_arg_tail(done:int, _i:int, m:int) -> int =
  (done != 0 || w28_sttb_st_g(m, 24) != 0) ? 1 : (
    let c = w28_sttb_peek_c(m) in
    let okind = (c == 43) ? 1 : (c == 45) ? 2 : 0 in
    (okind == 0) ? 1 : (
      let loff = w28_sttb_st_g(m, 144) in let llen = w28_sttb_st_g(m, 152) in
      let _1 = w28_sttb_st_s(m, 8, w28_sttb_st_g(m, 8) + 1) in
      let _2 = parse_simple_term(m) in
      (w28_sttb_st_g(m, 24) != 0) ? 1 : (
        let roff = w28_sttb_st_g(m, 144) in let rlen = w28_sttb_st_g(m, 152) in
        let _3 = emit_bin_tmp(m, loff, llen, okind, roff, rlen) in
        0 + ((_1 + _2 + _3) & 0)
      )
    )
  );

effect(mmap)
/// Surface parser helper: simple arg (supports parenthesized subexpressions and bounded multi-op + - * / %).
fn parse_simple_arg(m:int, allow_match:int) -> int =
  let mode = w28_sttb_p64(m + o_spexpr_st(), 40, allow_match) in
  let _0 = parse_simple_term(m) in
  (w28_sttb_st_g(m, 24) != 0) ? 1 : (iterate(parse_simple_arg_tail, 32, (mode + _0) & 0, m) & 0);

/// Surface parser helper: slice get expr.
effect(mmap) fn parse_slice_get_expr(m:int) -> int =
  let _0 = w28_sttb_expect_c(m, 40) in
  let _1 = parse_atom_only(m, 0) in
  let poff = w28_sttb_st_g(m, 144) in let plen = w28_sttb_st_g(m, 152) in
  let _2 = w28_sttb_expect_c(m, 44) in
  let _3 = parse_simple_arg(m, 0) in
  let ioff = w28_sttb_st_g(m, 144) in let ilen = w28_sttb_st_g(m, 152) in
  let inum = w28_sttb_st_g(m, 160) in let ival = w28_sttb_st_g(m, 168) in
  let _4 = w28_sttb_expect_c(m, 44) in
  let ok = w28_sttb_read_int(m) in
  let slen = w28_sttb_st_g(m, 56) in
  let _5 = w28_sttb_expect_c(m, 41) in
  (w28_sttb_st_g(m, 24) != 0) ? 1 :
  (ok == 0 || slen <= 0 || slen > 256 || slice_pool_width_ok(m, poff, plen, slen) == 0 || (inum != 0 && ival < 0)) ? (let _e = fail_err(m, 33) in 1) : (
    let tid = alloc_tmp(m) in
    let _6 = out_tmp_decl_open(m, tid) in
    // "slice_get("
    let _7 = out_b6(m, 115, 108, 105, 99, 101, 95) + out_b4(m, 103, 101, 116, 40) in
    let _8 = out_pool(m, poff, plen) + out_b2(m, 44, 32) in
    let _9 = out_pool(m, ioff, ilen) + out_b2(m, 44, 32) in
    let _a = w28_sttb_out_i64(m, slen) + out_b3(m, 41, 59, 10) in
    let _b = pool_set_tmp(m, tid) + w28_sttb_st_s(m, 160, 0) in
    (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _a + _b) & 0
  );

/// Surface parser helper: get field expr.
effect(mmap) fn parse_get_field_expr(m:int) -> int =
  let _0 = w28_sttb_expect_c(m, 40) in
  let _1 = parse_atom_only(m, 0) in
  let poff = w28_sttb_st_g(m, 144) in let plen = w28_sttb_st_g(m, 152) in
  let guard = (slice_pool_index(m, poff, plen) >= 0) ? fail_err(m, 33) : 0 in
  let _2 = w28_sttb_expect_c(m, 44) + (guard & 0) in
  let _3 = w28_sttb_read_id(m) in
  let s1 = w28_sttb_st_g(m, 88) in let l1 = w28_sttb_st_g(m, 96) in
  let _4 = w28_sttb_expect_c(m, 46) in
  let _5 = w28_sttb_read_id(m) in
  let s2 = w28_sttb_st_g(m, 88) in let l2 = w28_sttb_st_g(m, 96) in
  let _6 = w28_sttb_expect_c(m, 41) in
  (w28_sttb_st_g(m, 24) != 0) ? 1 : (
    let _cp1 = sttb_copy_n(m + w28_sttb_o_st() + 1024, 0, m + s1, 0, l1) in
    let _cpd = w28_sttb_sb(m + w28_sttb_o_st() + 1024, l1, 46) in
    let _cp2 = sttb_copy_n(m + w28_sttb_o_st() + 1024 + l1 + 1, 0, m + s2, 0, l2) in
    let fqh = w28_sttb_hash_slice(m, m + w28_sttb_o_st() + 1024, l1 + 1 + l2) in
    let is_f = is_f32_field(m, fqh) in
    let tid = alloc_tmp(m) in
    let _7 = (is_f != 0) ? out_tmp_decl_f32(m, tid) : out_tmp_decl_open(m, tid) in
    let _8 = ((_cp1 + _cpd + _cp2) & 0) + out_b4(m, 103, 101, 116, 40) + out_pool(m, poff, plen) + out_b2(m, 44, 32) in
    let _9 = out_slice(m, m + s1, l1) + out_b(m, 46) + out_slice(m, m + s2, l2) + out_b3(m, 41, 59, 10) in
    let _a = pool_set_tmp(m, tid) + w28_sttb_st_s(m, 160, 0) in
    (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _a) & 0
  );

effect(mmap)
/// Surface parser helper: f32 call1.
fn parse_f32_call1(m:int, p1:int, l1:int, ret_f32:int) -> int =
  let _0 = w28_sttb_expect_c(m, 40) in
  let allow_match = (is_kw_f32_from_i64(p1, l1) != 0 || is_kw_f32_from_bits(p1, l1) != 0) ? 1 : 0 in
  let _1 = parse_simple_arg(m, allow_match) in
  let aoff = w28_sttb_st_g(m, 144) in let alen = w28_sttb_st_g(m, 152) in
  let _2 = w28_sttb_expect_c(m, 41) in
  (w28_sttb_st_g(m, 24) != 0) ? 1 : (
    let tid = alloc_tmp(m) in
    let _3 = (ret_f32 != 0) ? out_tmp_decl_f32(m, tid) : out_tmp_decl_open(m, tid) in
    let _4 = out_slice(m, p1, l1) + out_b(m, 40) + out_pool(m, aoff, alen) + out_b3(m, 41, 59, 10) in
    let _5 = pool_set_tmp(m, tid) + w28_sttb_st_s(m, 160, 0) in
    (_0 + _1 + _2 + _3 + _4 + _5) & 0
  );

effect(mmap)
/// Surface parser helper: f32 call2.
fn parse_f32_call2(m:int, p1:int, l1:int) -> int =
  let _0 = w28_sttb_expect_c(m, 40) in
  let _1 = parse_simple_arg(m, 0) in
  let aoff = w28_sttb_st_g(m, 144) in let alen = w28_sttb_st_g(m, 152) in
  let _2 = w28_sttb_expect_c(m, 44) in
  let _3 = parse_simple_arg(m, 0) in
  let boff = w28_sttb_st_g(m, 144) in let blen = w28_sttb_st_g(m, 152) in
  let _4 = w28_sttb_expect_c(m, 41) in
  (w28_sttb_st_g(m, 24) != 0) ? 1 : (
    let tid = alloc_tmp(m) in
    let _5 = out_tmp_decl_f32(m, tid) in
    let _6 = out_slice(m, p1, l1) + out_b(m, 40) + out_pool(m, aoff, alen) +
             out_b2(m, 44, 32) + out_pool(m, boff, blen) + out_b3(m, 41, 59, 10) in
    let _7 = pool_set_tmp(m, tid) + w28_sttb_st_s(m, 160, 0) in
    (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7) & 0
  );

// Literal-arm enum match: qualified variant or a function-body typed local.
// st+320: owner hash; +328: short name; +336: selected row; +344: result.
// st+352/+400 accumulator pool span, +360/+368 scrutinee pool span, +376 alias-check row.
// st+9000..9255: one seen byte per enum row. No recursive arm evaluation.
effect(mmap)
/// Find a short variant name within the currently selected enum owner.
fn match_lookup_s(found:int, i:int, m:int) -> int =
  let row = m + o_enums() + i * 32 in
  (buf_u64(row, 24) == w28_sttb_st_g(m, 320) && buf_u64(row, 8) == w28_sttb_st_g(m, 328)) ? i : found;

effect(mmap)
/// Read a short variant name and look it up within the current enum.
fn match_lookup_id(m:int) -> int =
  let n = w28_sttb_read_id(m) in
  (n == 0) ? (0 - 1) : (
    let h = w28_sttb_hash_slice(m, m + w28_sttb_st_g(m, 88), n) in
    let s = w28_sttb_st_s(m, 328, h) in
    iterate(match_lookup_s, w28_sttb_st_g(m, 32), (0 - 1) + (s & 0), m)
  );

// Enum locals accept literal variants and same-owner typed locals, not i64 values
// or general expressions, and may be declared only at function-body scope.
// Exhaustiveness and distinct tags guarantee exactly one equal tag. Literal-arm
// lowering sums tag-equality times result, so no unselected expression executes.
/// Parse a same-owner typed local or qualified/contextual enum literal.
effect(mmap) fn parse_match_local_rhs(m:int, kind:int) -> int =
  let owner = buf_u64(m + o_enums() + (kind - 1) * 32, 24) in
  let n = w28_sttb_read_id(m) in
  let p = m + w28_sttb_st_g(m, 88) in
  let h = w28_sttb_hash_slice(m, p, n) in
  let q = w28_sttb_peek_c(m) in
  let local = (q == 46) ? (0 - 1) : find_match_local(m, h) in
  (local >= 0) ? (
    let lk = buf_u64(m + o_match_locals() + local * 16, 8) in
    (lk <= 0 || buf_u64(m + o_enums() + (lk - 1) * 32, 24) != owner) ?
      (let bad = fail_err(m, 32) in 1) :
      (
        // TIR bare-name let can alias its source slot. Materialize a value copy
        // before emitting a new enum binding or assignment.
        let a = pool_copy(m, p, n) in
        let o = w28_sttb_st_g(m, 144) in let l = w28_sttb_st_g(m, 152) in
        let z = pool_fmt_i64(m, 0) in
        emit_bin_tmp_raw(m, o, l, 1, w28_sttb_st_g(m, 144), w28_sttb_st_g(m, 152)) + ((a + z) & 0)
      )
  ) : (
  let a = w28_sttb_st_s(m, 320, owner) in
  let k = (n == 0) ? (0 - 1) :
    (w28_sttb_peek_c(m) == 46) ? (
      (h != owner) ? (0 - 1) : (
        let b = w28_sttb_expect_c(m, 46) in match_lookup_id(m) + (b & 0)
      )
    ) : (
      let b = w28_sttb_st_s(m, 328, h) in
      iterate(match_lookup_s, w28_sttb_st_g(m, 32), (0 - 1) + (b & 0), m)
    ) in
  (k < 0 || w28_sttb_st_g(m, 24) != 0) ? (let e = fail_err(m, 32) in 1) : (
    let v = buf_u64(m + o_enums() + k * 32, 16) in
    (a + pool_fmt_i64(m, v) + w28_sttb_st_s(m, 160, 1) + w28_sttb_st_s(m, 168, v)) & 0
  ));

/// Emit a typed local initialized by a value of the same enum.
effect(mmap) fn stmt_match_local_let(m:int, vs:int, vl:int, kind:int) -> int =
  (w28_sttb_st_g(m, 176) != 0) ? (let e = fail_err(m, 32) in 1) : (
    let a = w28_sttb_expect_c(m, 61) in
    let b = parse_match_local_rhs(m, kind) in
    let eoff = w28_sttb_st_g(m, 144) in let elen = w28_sttb_st_g(m, 152) in
    let c = w28_sttb_expect_c(m, 59) in
    let reg = record_match_local(m, m + vs, vl, kind) in
    let d = out_b4(m, 108, 101, 116, 32) + out_slice(m, m + vs, vl) +
            out_b6(m, 58, 32, 105, 54, 52, 32) + out_b2(m, 61, 32) +
            out_pool(m, eoff, elen) + out_b2(m, 59, 10) in
    (a + b + c + reg + d) & 0
  );

effect(mmap)
/// Add one literal-arm contribution using existing equality, multiply and add TIR.
fn emit_match_local_arm(m:int, k:int, v:int) -> int =
  let tag = buf_u64(m + o_enums() + k * 32, 16) in
  let a = pool_fmt_i64(m, tag) in
  let b = emit_bin_tmp_raw(m, w28_sttb_st_g(m, 360), w28_sttb_st_g(m, 368), 9,
                           w28_sttb_st_g(m, 144), w28_sttb_st_g(m, 152)) in
  let co = w28_sttb_st_g(m, 144) in let cl = w28_sttb_st_g(m, 152) in
  let c = pool_fmt_i64(m, v) in
  let d = emit_bin_tmp_raw(m, co, cl, 3, w28_sttb_st_g(m, 144), w28_sttb_st_g(m, 152)) in
  let to = w28_sttb_st_g(m, 144) in let tl = w28_sttb_st_g(m, 152) in
  let e = emit_bin_tmp_raw(m, w28_sttb_st_g(m, 352), w28_sttb_st_g(m, 400), 1, to, tl) in
  let f = w28_sttb_st_s(m, 352, w28_sttb_st_g(m, 144)) +
          w28_sttb_st_s(m, 400, w28_sttb_st_g(m, 152)) in
  (a + b + c + d + e + f) & 0;

effect(mmap)
/// Reject earlier variants with the same tag for runtime local matches.
fn match_alias_s(bad:int, i:int, m:int) -> int =
  let row = m + o_enums() + i * 32 in
  let other = m + o_enums() + w28_sttb_st_g(m, 376) * 32 in
  (bad != 0 || (buf_u64(row, 24) == buf_u64(other, 24) &&
    buf_u64(row, 16) == buf_u64(other, 16))) ? 1 : 0;

effect(mmap)
/// Parse one literal match arm and reject repeated or unknown variants.
fn match_arm_s(done:int, i:int, m:int) -> int =
  (done != 0 || w28_sttb_st_g(m, 24) != 0) ? 1 :
  (w28_sttb_peek_c(m) == 125) ? 1 : (
    let k = match_lookup_id(m) in
    (k < 0) ? (let e = fail_err(m, 32) in 1) :
    (w28_sttb_ub(m + w28_sttb_o_st() + 9000, k) != 0) ? (let e = fail_err(m, 32) in 1) : (
      let a = w28_sttb_expect_c(m, 61) in
      let b = w28_sttb_expect_c(m, 62) in
      let ok = w28_sttb_read_int(m) in
      (ok == 0) ? (let e = fail_err(m, 32) in 1) : (
        let v = w28_sttb_st_g(m, 56) in
        let chosen = w28_sttb_st_g(m, 336) in
        let s = (chosen < 0) ? emit_match_local_arm(m, k, v) :
                (k == chosen) ? w28_sttb_st_s(m, 344, v) : 0 in
        let t = w28_sttb_sb(m + w28_sttb_o_st() + 9000, k, 1) in
        let c = w28_sttb_peek_c(m) in
        (c == 125) ? 1 : (w28_sttb_expect_c(m, 44) + ((a + b + s + t) & 0))
      )
    )
  );

effect(mmap)
/// Require every variant of the selected enum to appear exactly once.
fn match_validate_s(bad:int, i:int, m:int) -> int =
  let row = m + o_enums() + i * 32 in
  (bad != 0 || buf_u64(row, 24) != w28_sttb_st_g(m, 320)) ? bad :
  (w28_sttb_ub(m + w28_sttb_o_st() + 9000, i) == 0) ? 1 : (
    // Two members with the selected discriminant would make the result ambiguous.
    let chosen = w28_sttb_st_g(m, 336) in
    (chosen < 0) ? (
      let s = w28_sttb_st_s(m, 376, i) in
      iterate(match_alias_s, i, s & 0, m)
    ) : (i != chosen && buf_u64(row, 16) == buf_u64(m + o_enums() + chosen * 32, 16)) ? 1 : 0
  );

effect(mmap)
/// Check all literal arms and return either the selected constant or local result.
fn parse_enum_match_arms(m:int, chosen:int) -> int =
  let a = w28_sttb_st_s(m, 336, chosen) in
  let cnt = w28_sttb_st_g(m, 32) in
  let b = w28_sttb_zero_mem(m, m + w28_sttb_o_st() + 9000, cnt) in
  let c = w28_sttb_expect_c(m, 123) in
  let d = iterate(match_arm_s, cnt + 1, (a + b + c) & 0, m) in
  let e = w28_sttb_expect_c(m, 125) in
  let bad = iterate(match_validate_s, cnt, (d + e) & 0, m) in
  (bad != 0 || w28_sttb_st_g(m, 24) != 0) ? (let e = fail_err(m, 32) in 1) :
  (chosen >= 0) ? (
    let v = w28_sttb_st_g(m, 344) in
    (pool_fmt_i64(m, v) + w28_sttb_st_s(m, 160, 1) + w28_sttb_st_s(m, 168, v)) & 0
  ) : pool_copy_slice(m, w28_sttb_st_g(m, 352), w28_sttb_st_g(m, 400));

effect(mmap)
/// Lower an exhaustive literal-arm match of a qualified constant or typed local.
fn parse_const_enum_match(m:int) -> int =
  let n = w28_sttb_read_id(m) in
  let p = m + w28_sttb_st_g(m, 88) in
  let h = w28_sttb_hash_slice(m, p, n) in
  (w28_sttb_peek_c(m) == 46) ? (
    let a = w28_sttb_st_s(m, 320, h) in
    let b = w28_sttb_expect_c(m, 46) in
    let k = match_lookup_id(m) in
    (k < 0 || w28_sttb_st_g(m, 24) != 0) ? (let e = fail_err(m, 32) in 1) :
      parse_enum_match_arms(m, k) + ((a + b) & 0)
  ) : (
    let kind = match_local_kind(m, p, n) in
    (kind <= 0) ? (let e = fail_err(m, 32) in 1) : (
      let a = w28_sttb_st_s(m, 320, buf_u64(m + o_enums() + (kind - 1) * 32, 24)) in
      let b = pool_copy(m, p, n) in
      let c = w28_sttb_st_s(m, 360, w28_sttb_st_g(m, 144)) +
              w28_sttb_st_s(m, 368, w28_sttb_st_g(m, 152)) in
      let d = pool_fmt_i64(m, 0) in
      let e = w28_sttb_st_s(m, 352, w28_sttb_st_g(m, 144)) +
              w28_sttb_st_s(m, 400, w28_sttb_st_g(m, 152)) in
      parse_enum_match_arms(m, 0 - 1) + ((a + b + c + d + e) & 0)
    )
  );

effect(mmap)
/// Surface parser helper: primary atom without outer parentheses.
fn parse_primary_atom(m:int) -> int =
  (w28_sttb_st_g(m, 24) != 0) ? 1 : (
    let c = w28_sttb_peek_c(m) in
    (bslice_is_digit(c) != 0 || (c == 45 && bslice_is_digit(peek_c_at(m, 1)) != 0)) ? (
      let ok = w28_sttb_read_int(m) in
      (ok == 0) ? (let _e = fail_err(m, 32) in 1) : (
        let v = w28_sttb_st_g(m, 56) in
        let _0 = pool_fmt_i64(m, v) + w28_sttb_st_s(m, 160, 1) + w28_sttb_st_s(m, 168, v) in
        _0 & 0
      )
    ) :
    (bslice_is_alpha_us(c) != 0) ? (
      let _l = w28_sttb_read_id(m) in
      let s1 = w28_sttb_st_g(m, 88) in let l1 = w28_sttb_st_g(m, 96) in
      let p1 = m + s1 in
      let live = find_slice(m, w28_sttb_hash_slice(m, p1, l1)) in
      (w28_sttb_st_g(m, 24) != 0) ? 1 + (live & 0) :
      (is_kw_match(p1, l1) != 0 && bslice_is_alpha_us(w28_sttb_peek_c(m)) != 0) ? parse_const_enum_match(m) :
      (match_local_kind(m, p1, l1) > 0) ? (let e = fail_err(m, 32) in 1) :
      (is_kw_arena(p1, l1) != 0 && w28_sttb_peek_c(m) == 40) ? (
        let _0 = w28_sttb_expect_c(m, 40) in
        let aoff = (w28_sttb_peek_c(m) == 41) ? 0 : (
          let ok = w28_sttb_read_int(m) in
          (ok == 0) ? (let _e = fail_err(m, 32) in 0) : w28_sttb_st_g(m, 56)
        ) in
        let _1 = w28_sttb_expect_c(m, 41) in
        let _f = pool_fmt_i64(m, aoff) in
        let fo = w28_sttb_st_g(m, 144) in let fl = w28_sttb_st_g(m, 152) in
        let pcur = w28_sttb_st_g(m, 136) in
        let _2 = w28_sttb_sb(m + o_pool(), pcur, 97) + w28_sttb_sb(m + o_pool(), pcur + 1, 114) +
                 w28_sttb_sb(m + o_pool(), pcur + 2, 101) + w28_sttb_sb(m + o_pool(), pcur + 3, 110) +
                 w28_sttb_sb(m + o_pool(), pcur + 4, 97) + w28_sttb_sb(m + o_pool(), pcur + 5, 40) in
        let _3 = sttb_copy_n(m + o_pool() + pcur + 6, 0, m + o_pool() + fo, 0, fl) in
        let _4 = w28_sttb_sb(m + o_pool(), pcur + 6 + fl, 41) in
        let _5 = w28_sttb_st_s(m, 136, pcur + 7 + fl) + w28_sttb_st_s(m, 144, pcur) + w28_sttb_st_s(m, 152, 7 + fl) + w28_sttb_st_s(m, 160, 0) in
        (_0 + _1 + _f + _2 + _3 + _4 + _5) & 0
      ) :
      (is_kw_slice_get(p1, l1) != 0 && w28_sttb_peek_c(m) == 40) ? parse_slice_get_expr(m) :
      (is_kw_get(p1, l1) != 0 && w28_sttb_peek_c(m) == 40) ? parse_get_field_expr(m) :
      (is_kw_str_eq(p1, l1) != 0 && w28_sttb_peek_c(m) == 40) ? parse_str_eq_expr(m) :
      (is_kw_f32_from_i64(p1, l1) != 0 && w28_sttb_peek_c(m) == 40) ? parse_f32_call1(m, p1, l1, 1) :
      (is_kw_f32_from_bits(p1, l1) != 0 && w28_sttb_peek_c(m) == 40) ? parse_f32_call1(m, p1, l1, 1) :
      (is_kw_f32_to_i64(p1, l1) != 0 && w28_sttb_peek_c(m) == 40) ? parse_f32_call1(m, p1, l1, 0) :
      (is_kw_f32_bits(p1, l1) != 0 && w28_sttb_peek_c(m) == 40) ? parse_f32_call1(m, p1, l1, 0) :
      ((is_kw_f32_add(p1, l1) != 0 || is_kw_f32_sub(p1, l1) != 0 || is_kw_f32_mul(p1, l1) != 0 || is_kw_f32_div(p1, l1) != 0) && w28_sttb_peek_c(m) == 40) ? parse_f32_call2(m, p1, l1) :
      (w28_sttb_peek_c(m) == 46) ? (
        // Qualified enum: EnumName.Variant
        let _0 = w28_sttb_expect_c(m, 46) in
        let _l2 = w28_sttb_read_id(m) in
        let s2 = w28_sttb_st_g(m, 88) in let l2 = w28_sttb_st_g(m, 96) in
        let _cp1 = sttb_copy_n(m + w28_sttb_o_st() + 1024, 0, p1, 0, l1) in
        let _cpd = w28_sttb_sb(m + w28_sttb_o_st() + 1024, l1, 46) in
        let _cp2 = sttb_copy_n(m + w28_sttb_o_st() + 1024 + l1 + 1, 0, m + s2, 0, l2) in
        let fqh = w28_sttb_hash_slice(m, m + w28_sttb_o_st() + 1024, l1 + 1 + l2) in
        let ei = find_enum_qual(m, fqh) in
        (ei >= 0) ? (
          let ev = buf_u64(m + o_enums() + ei * 32, 16) in
          let _1 = pool_fmt_i64(m, ev) + w28_sttb_st_s(m, 160, 1) + w28_sttb_st_s(m, 168, ev) in
          (_0 + _l2 + _cp1 + _cpd + _cp2 + _1) & 0
        ) : (emit_struct_field_read(m, p1, l1, s2, l2) + ((_0 + _l2 + _cp1 + _cpd + _cp2) & 0))
      ) :
      (w28_sttb_peek_c(m) == 91) ? (
        // Slice index read: arr[idx_expr]
        let sh = w28_sttb_hash_slice(m, p1, l1) in
        let si = find_slice(m, sh) in
        (si < 0) ? (let _e = fail_err(m, 32) in 1) : (
          let slen = buf_u64(m + o_slices() + si * 64, 8) in
          let _0 = w28_sttb_expect_c(m, 91) in
          let _1 = parse_simple_arg(m, 0) in
          let ioff = w28_sttb_st_g(m, 144) in let ilen = w28_sttb_st_g(m, 152) in
          let inum = w28_sttb_st_g(m, 160) in let ival = w28_sttb_st_g(m, 168) in
          let _2 = w28_sttb_expect_c(m, 93) in
          (w28_sttb_st_g(m, 24) != 0) ? 1 :
          (inum != 0 && ival < 0) ? (let _e = fail_err(m, 33) in 1) : (
            let tid = alloc_tmp(m) in
            let _3 = out_tmp_decl_open(m, tid) in
            let _4 = out_b6(m, 115, 108, 105, 99, 101, 95) + out_b4(m, 103, 101, 116, 40) in
            let _5 = out_slice(m, p1, l1) + out_b2(m, 44, 32) in
            let _6 = out_pool(m, ioff, ilen) + out_b2(m, 44, 32) in
            let _7 = w28_sttb_out_i64(m, slen) + out_b3(m, 41, 59, 10) in
            let _8 = pool_set_tmp(m, tid) + w28_sttb_st_s(m, 160, 0) in
            (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8) & 0
          )
        )
      ) : (
        // Identifier or short enum variant
        let sh = w28_sttb_hash_slice(m, p1, l1) in
        let ei = find_enum_short(m, sh) in
        (ei >= 0) ? (
          let ev = buf_u64(m + o_enums() + ei * 32, 16) in
          let _0 = pool_fmt_i64(m, ev) + w28_sttb_st_s(m, 160, 1) + w28_sttb_st_s(m, 168, ev) in
          _0 & 0
        ) : (
          let _0 = pool_copy(m, p1, l1) + w28_sttb_st_s(m, 160, 0) in
          _0 & 0
        )
      )
    ) : (let _e = fail_err(m, 32) in 1)
  );

/// Operator precedence for parenthesized subexpression shunting-yard parser.
fn pexpr_op_prec(okind:int) -> int =
  (okind == 3 || okind == 13 || okind == 14) ? 6 :
  (okind == 1 || okind == 2) ? 5 :
  (okind == 7 || okind == 8) ? 4 :
  (okind == 4) ? 3 :
  (okind == 6) ? 2 :
  (okind == 5) ? 1 : 0;

effect(mmap)
/// Push one operand descriptor onto the parenthesized-expression value stack.
fn pexpr_push_val(m:int, off:int, len:int, inum:int, ival:int) -> int =
  let vsp = buf_u64(m + o_pexpr_st(), 0) in
  (vsp >= 64) ? (let _e = fail_err(m, 32) in 1) : (
    let base = m + o_pexpr_val() + vsp * 32 in
    let _0 = w28_sttb_p64(base, 0, off) + w28_sttb_p64(base, 8, len) +
             w28_sttb_p64(base, 16, inum) + w28_sttb_p64(base, 24, ival) +
             w28_sttb_p64(m + o_pexpr_st(), 0, vsp + 1) in
    _0 & 0
  );

effect(mmap)
/// Pop top binary operator and two operands, emit TIR temp (or fold), push result.
fn pexpr_reduce_top(m:int) -> int =
  let vsp = buf_u64(m + o_pexpr_st(), 0) in
  let osp = buf_u64(m + o_pexpr_st(), 8) in
  (osp <= 0 || vsp < 2) ? (let _e = fail_err(m, 32) in 1) : (
    let okind = buf_u64(m + o_pexpr_op(), (osp - 1) * 8) in
    (okind <= 0) ? (let _e = fail_err(m, 32) in 1) : (
      let rb = m + o_pexpr_val() + (vsp - 1) * 32 in
      let lb = m + o_pexpr_val() + (vsp - 2) * 32 in
      let roff = buf_u64(rb, 0) in let rlen = buf_u64(rb, 8) in let rinum = buf_u64(rb, 16) in
      let loff = buf_u64(lb, 0) in let llen = buf_u64(lb, 8) in let linum = buf_u64(lb, 16) in
      ((okind >= 9 && okind <= 12) && (is_str_var_pool(m, loff, llen, linum) != 0 || is_str_var_pool(m, roff, rlen, rinum) != 0)) ?
        (let _e = fail_err(m, 32) in 1) : (
        let _0 = w28_sttb_p64(m + o_pexpr_st(), 0, vsp - 2) + w28_sttb_p64(m + o_pexpr_st(), 8, osp - 1) in
        let _1 = emit_bin_tmp(m, loff, llen, okind, roff, rlen) in
        (w28_sttb_st_g(m, 24) != 0) ? 1 : (
          let _2 = pexpr_push_val(m, w28_sttb_st_g(m, 144), w28_sttb_st_g(m, 152),
                                  w28_sttb_st_g(m, 160), w28_sttb_st_g(m, 168)) in
          (_0 + _1 + _2) & 0
        )
      )
    )
  );

effect(mmap)
/// Reduce operators until matching '(' sentinel (0).
fn pexpr_reduce_lp_s(done:int, _i:int, m:int) -> int =
  (done != 0 || w28_sttb_st_g(m, 24) != 0) ? 1 : (
    let osp = buf_u64(m + o_pexpr_st(), 8) in
    (osp <= 0) ? (let _e = fail_err(m, 32) in 1) : (
      let top_op = buf_u64(m + o_pexpr_op(), (osp - 1) * 8) in
      (top_op == 0) ? 1 : (pexpr_reduce_top(m) & 0)
    )
  );

effect(mmap)
/// Reduce operators with precedence >= min_prec stored at o_pexpr_st()+32.
fn pexpr_reduce_prec_s(done:int, _i:int, m:int) -> int =
  (done != 0 || w28_sttb_st_g(m, 24) != 0) ? 1 : (
    let osp = buf_u64(m + o_pexpr_st(), 8) in
    (osp <= 0) ? 1 : (
      let top_op = buf_u64(m + o_pexpr_op(), (osp - 1) * 8) in
      let min_p = buf_u64(m + o_pexpr_st(), 32) in
      (top_op == 0 || pexpr_op_prec(top_op) < min_p) ? 1 : (pexpr_reduce_top(m) & 0)
    )
  );

effect(mmap)
/// Single iterative step for parenthesized subexpression shunting-yard parsing.
fn pexpr_step(done:int, _i:int, m:int) -> int =
  (done != 0 || w28_sttb_st_g(m, 24) != 0) ? 1 : (
    let expect_op = buf_u64(m + o_pexpr_st(), 24) in
    let c0 = w28_sttb_peek_c(m) in
    (expect_op != 0) ? (
      (c0 == 40) ? (
        let osp = buf_u64(m + o_pexpr_st(), 8) in
        let pd = buf_u64(m + o_pexpr_st(), 16) in
        (osp >= 64 || pd >= 32) ? (let _e = fail_err(m, 32) in 1) : (
          let _0 = w28_sttb_expect_c(m, 40) +
                   w28_sttb_p64(m + o_pexpr_op(), osp * 8, 0) +
                   w28_sttb_p64(m + o_pexpr_st(), 8, osp + 1) +
                   w28_sttb_p64(m + o_pexpr_st(), 16, pd + 1) in
          _0 & 0
        )
      ) : (
        let _0 = parse_primary_atom(m) in
        (w28_sttb_st_g(m, 24) != 0) ? 1 : (
          let _1 = pexpr_push_val(m, w28_sttb_st_g(m, 144), w28_sttb_st_g(m, 152),
                                  w28_sttb_st_g(m, 160), w28_sttb_st_g(m, 168)) +
                   w28_sttb_p64(m + o_pexpr_st(), 24, 0) in
          (_0 + _1) & 0
        )
      )
    ) : (
      (c0 == 41) ? (
        let _0 = w28_sttb_expect_c(m, 41) in
        let _1 = iterate(pexpr_reduce_lp_s, 64, _0 & 0, m) in
        (w28_sttb_st_g(m, 24) != 0) ? 1 : (
          let osp = buf_u64(m + o_pexpr_st(), 8) in
          let pd = buf_u64(m + o_pexpr_st(), 16) in
          (osp <= 0 || pd <= 0) ? (let _e = fail_err(m, 32) in 1) : (
            let _2 = w28_sttb_p64(m + o_pexpr_st(), 8, osp - 1) +
                     w28_sttb_p64(m + o_pexpr_st(), 16, pd - 1) in
            (pd - 1 == 0) ? (1 + ((_1 + _2) & 0)) : ((_1 + _2) & 0)
          )
        )
      ) : (
        let c1 = peek_c_at(m, 1) in
        let okind =
          (c0 == 42) ? 3 :
          (c0 == 47 && c1 != 47) ? 13 :
          (c0 == 37) ? 14 :
          (c0 == 43) ? 1 :
          (c0 == 45) ? 2 :
          (c0 == 60 && c1 == 60) ? 7 :
          (c0 == 62 && c1 == 62) ? 8 :
          (c0 == 38) ? 4 :
          (c0 == 94) ? 6 :
          (c0 == 124) ? 5 :
          (c0 == 61 && c1 == 61) ? 9 :
          (c0 == 33 && c1 == 61) ? 10 :
          (c0 == 60 && c1 != 60) ? 11 :
          (c0 == 62 && c1 != 62) ? 12 : 0 in
        let adv = (okind == 7 || okind == 8 || okind == 9 || okind == 10) ? 2 : 1 in
        (okind == 0) ? (let _e = fail_err(m, 32) in 1) : (
          let _0 = w28_sttb_st_s(m, 8, w28_sttb_st_g(m, 8) + adv) +
                   w28_sttb_p64(m + o_pexpr_st(), 32, pexpr_op_prec(okind)) in
          let _1 = iterate(pexpr_reduce_prec_s, 64, _0 & 0, m) in
          (w28_sttb_st_g(m, 24) != 0) ? 1 : (
            let osp = buf_u64(m + o_pexpr_st(), 8) in
            (osp >= 64) ? (let _e = fail_err(m, 32) in 1) : (
              let _2 = w28_sttb_p64(m + o_pexpr_op(), osp * 8, okind) +
                       w28_sttb_p64(m + o_pexpr_st(), 8, osp + 1) +
                       w28_sttb_p64(m + o_pexpr_st(), 24, 1) in
              (_1 + _2) & 0
            )
          )
        )
      )
    )
  );

effect(mmap)
/// Parse an arbitrarily nested parenthesized expression with full operator precedence.
fn parse_paren_expr(m:int) -> int =
  let _0 = w28_sttb_expect_c(m, 40) +
           w28_sttb_p64(m + o_pexpr_op(), 0, 0) +
           w28_sttb_p64(m + o_pexpr_st(), 0, 0) +
           w28_sttb_p64(m + o_pexpr_st(), 8, 1) +
           w28_sttb_p64(m + o_pexpr_st(), 16, 1) +
           w28_sttb_p64(m + o_pexpr_st(), 24, 1) in
  let _1 = iterate(pexpr_step, 256, _0 & 0, m) in
  (w28_sttb_st_g(m, 24) != 0) ? 1 : (
    let pd = buf_u64(m + o_pexpr_st(), 16) in
    let vsp = buf_u64(m + o_pexpr_st(), 0) in
    (pd != 0 || vsp != 1) ? (let _e = fail_err(m, 32) in 1) : (
      let vb = m + o_pexpr_val() in
      let _2 = w28_sttb_st_s(m, 144, buf_u64(vb, 0)) +
               w28_sttb_st_s(m, 152, buf_u64(vb, 8)) +
               w28_sttb_st_s(m, 160, buf_u64(vb, 16)) +
               w28_sttb_st_s(m, 168, buf_u64(vb, 24)) in
      (_1 + _2) & 0
    )
  );

effect(mmap)
/// Surface parser helper: primary (dispatches parenthesized subexpressions iteratively).
fn parse_primary(m:int) -> int =
  (w28_sttb_st_g(m, 24) != 0) ? 1 : (
    (w28_sttb_peek_c(m) == 40) ? parse_paren_expr(m) : parse_primary_atom(m)
  );

// Precedence level: * (3), / (13), % (14)
effect(mmap)
/// Surface parser helper: mul tail.
fn parse_mul_tail(st:int, _i:int, m:int) -> int =
  (st != 0 || w28_sttb_st_g(m, 24) != 0) ? 1 : (
    let c = w28_sttb_peek_c(m) in
    let okind = (c == 42) ? 3 : (c == 47 && peek_c_at(m, 1) != 47) ? 13 : (c == 37) ? 14 : 0 in
    (okind == 0) ? 1 : (
      let loff = w28_sttb_st_g(m, 144) in let llen = w28_sttb_st_g(m, 152) in
      let _0 = w28_sttb_st_s(m, 8, w28_sttb_st_g(m, 8) + 1) in
      let _1 = parse_primary(m) in
      (w28_sttb_st_g(m, 24) != 0) ? 1 : (
        let roff = w28_sttb_st_g(m, 144) in let rlen = w28_sttb_st_g(m, 152) in
        let _2 = emit_bin_tmp(m, loff, llen, okind, roff, rlen) in
        (_0 + _1 + _2) & 0
      )
    )
  );

effect(mmap)
/// Surface parser helper: mul.
fn parse_mul(m:int) -> int =
  let _0 = parse_primary(m) in
  (w28_sttb_st_g(m, 24) != 0) ? 1 : (iterate(parse_mul_tail, 64, _0 & 0, m) & 0);

// Precedence level: + (1), - (2)
effect(mmap)
/// Surface parser helper: add tail.
fn parse_add_tail(st:int, _i:int, m:int) -> int =
  (st != 0 || w28_sttb_st_g(m, 24) != 0) ? 1 : (
    let c = w28_sttb_peek_c(m) in
    (c != 43 && c != 45) ? 1 : (
      let okind = (c == 43) ? 1 : 2 in
      let loff = w28_sttb_st_g(m, 144) in let llen = w28_sttb_st_g(m, 152) in
      let _0 = w28_sttb_st_s(m, 8, w28_sttb_st_g(m, 8) + 1) in
      let _1 = parse_mul(m) in
      (w28_sttb_st_g(m, 24) != 0) ? 1 : (
        let roff = w28_sttb_st_g(m, 144) in let rlen = w28_sttb_st_g(m, 152) in
        let _2 = emit_bin_tmp(m, loff, llen, okind, roff, rlen) in
        (_0 + _1 + _2) & 0
      )
    )
  );

effect(mmap)
/// Surface parser helper: add.
fn parse_add(m:int) -> int =
  let _0 = parse_mul(m) in
  (w28_sttb_st_g(m, 24) != 0) ? 1 : (iterate(parse_add_tail, 64, _0 & 0, m) & 0);

// Precedence level: << (7), >> (8)
effect(mmap)
/// Surface parser helper: shift tail.
fn parse_shift_tail(st:int, _i:int, m:int) -> int =
  (st != 0 || w28_sttb_st_g(m, 24) != 0) ? 1 : (
    let c0 = w28_sttb_peek_c(m) in
    let c1 = peek_c_at(m, 1) in
    let okind = (c0 == 60 && c1 == 60) ? 7 : (c0 == 62 && c1 == 62) ? 8 : 0 in
    (okind == 0) ? 1 : (
      let loff = w28_sttb_st_g(m, 144) in let llen = w28_sttb_st_g(m, 152) in
      let _0 = w28_sttb_st_s(m, 8, w28_sttb_st_g(m, 8) + 2) in
      let _1 = parse_add(m) in
      (w28_sttb_st_g(m, 24) != 0) ? 1 : (
        let roff = w28_sttb_st_g(m, 144) in let rlen = w28_sttb_st_g(m, 152) in
        let _2 = emit_bin_tmp(m, loff, llen, okind, roff, rlen) in
        (_0 + _1 + _2) & 0
      )
    )
  );

effect(mmap)
/// Surface parser helper: shift.
fn parse_shift(m:int) -> int =
  let _0 = parse_add(m) in
  (w28_sttb_st_g(m, 24) != 0) ? 1 : (iterate(parse_shift_tail, 32, _0 & 0, m) & 0);

// Precedence level: & (4)
effect(mmap)
/// Surface parser helper: and tail.
fn parse_and_tail(st:int, _i:int, m:int) -> int =
  (st != 0 || w28_sttb_st_g(m, 24) != 0) ? 1 : (
    let c = w28_sttb_peek_c(m) in
    (c != 38) ? 1 : (
      let loff = w28_sttb_st_g(m, 144) in let llen = w28_sttb_st_g(m, 152) in
      let _0 = w28_sttb_st_s(m, 8, w28_sttb_st_g(m, 8) + 1) in
      let _1 = parse_shift(m) in
      (w28_sttb_st_g(m, 24) != 0) ? 1 : (
        let roff = w28_sttb_st_g(m, 144) in let rlen = w28_sttb_st_g(m, 152) in
        let _2 = emit_bin_tmp(m, loff, llen, 4, roff, rlen) in
        (_0 + _1 + _2) & 0
      )
    )
  );

effect(mmap)
/// Surface parser helper: and.
fn parse_and(m:int) -> int =
  let _0 = parse_shift(m) in
  (w28_sttb_st_g(m, 24) != 0) ? 1 : (iterate(parse_and_tail, 32, _0 & 0, m) & 0);

// Precedence level: ^ (6)
effect(mmap)
/// Surface parser helper: xor tail.
fn parse_xor_tail(st:int, _i:int, m:int) -> int =
  (st != 0 || w28_sttb_st_g(m, 24) != 0) ? 1 : (
    let c = w28_sttb_peek_c(m) in
    (c != 94) ? 1 : (
      let loff = w28_sttb_st_g(m, 144) in let llen = w28_sttb_st_g(m, 152) in
      let _0 = w28_sttb_st_s(m, 8, w28_sttb_st_g(m, 8) + 1) in
      let _1 = parse_and(m) in
      (w28_sttb_st_g(m, 24) != 0) ? 1 : (
        let roff = w28_sttb_st_g(m, 144) in let rlen = w28_sttb_st_g(m, 152) in
        let _2 = emit_bin_tmp(m, loff, llen, 6, roff, rlen) in
        (_0 + _1 + _2) & 0
      )
    )
  );

effect(mmap)
/// Surface parser helper: xor.
fn parse_xor(m:int) -> int =
  let _0 = parse_and(m) in
  (w28_sttb_st_g(m, 24) != 0) ? 1 : (iterate(parse_xor_tail, 32, _0 & 0, m) & 0);

// Precedence level: | (5)
effect(mmap)
/// Surface parser helper: or tail.
fn parse_or_tail(st:int, _i:int, m:int) -> int =
  (st != 0 || w28_sttb_st_g(m, 24) != 0) ? 1 : (
    let c = w28_sttb_peek_c(m) in
    (c != 124) ? 1 : (
      let loff = w28_sttb_st_g(m, 144) in let llen = w28_sttb_st_g(m, 152) in
      let _0 = w28_sttb_st_s(m, 8, w28_sttb_st_g(m, 8) + 1) in
      let _1 = parse_xor(m) in
      (w28_sttb_st_g(m, 24) != 0) ? 1 : (
        let roff = w28_sttb_st_g(m, 144) in let rlen = w28_sttb_st_g(m, 152) in
        let _2 = emit_bin_tmp(m, loff, llen, 5, roff, rlen) in
        (_0 + _1 + _2) & 0
      )
    )
  );

effect(mmap)
/// Surface parser helper: or.
fn parse_or(m:int) -> int =
  let _0 = parse_xor(m) in
  (w28_sttb_st_g(m, 24) != 0) ? 1 : (iterate(parse_or_tail, 32, _0 & 0, m) & 0);

// Natural string equality/inequality lowering: s == "lit", "lit" == s, s1 == s2, and != forms.
effect(mmap)
/// Lower a string == or != comparison to constant 1 or 0; return 0 without consuming on non-string input.
fn try_parse_str_cmp(m:int) -> int =
  let save_p = w28_sttb_st_g(m, 8) in
  let c0 = w28_sttb_peek_c(m) in
  (c0 == 34) ? (
    let sa_slot = m + o_str_slots() + 1024 in
    let la = read_str_lit_pack(m, sa_slot) in
    (la < 0 || w28_sttb_st_g(m, 24) != 0) ? 1 : (
      let oc0 = w28_sttb_peek_c(m) in
      let oc1 = peek_c_at(m, 1) in
      let opk = (oc0 == 61 && oc1 == 61) ? 1 : (oc0 == 33 && oc1 == 61) ? 2 : 0 in
      (opk == 0) ? (let _e = fail_err(m, 32) in 1) : (
        let _adv = w28_sttb_st_s(m, 8, w28_sttb_st_g(m, 8) + 2) in
        let sb = parse_str_eq_arg(m, m + o_str_slots() + 1040) in
        (w28_sttb_st_g(m, 24) != 0 || sb <= 0) ? (let _e = (w28_sttb_st_g(m, 24) != 0) ? 0 : fail_err(m, 32) in 1) : (
          let eq = w28_sttb_str_eq(m, sa_slot, sb) in
          (eq < 0) ? (let _e = fail_err(m, 32) in 1) : (
            let rv = (opk == 2) ? (1 - eq) : eq in
            let _f = pool_fmt_i64(m, rv) + w28_sttb_st_s(m, 160, 1) + w28_sttb_st_s(m, 168, rv) in
            1 + ((_adv + _f) & 0)
          )
        )
      )
    )
  ) :
  (bslice_is_alpha_us(c0) != 0) ? (
    let _l = w28_sttb_read_id(m) in
    let s1 = w28_sttb_st_g(m, 88) in let l1 = w28_sttb_st_g(m, 96) in
    let vh = w28_sttb_hash_slice(m, m + s1, l1) in
    let si = find_str_var(m, vh) in
    let oc0 = w28_sttb_peek_c(m) in
    let oc1 = peek_c_at(m, 1) in
    let opk = (oc0 == 61 && oc1 == 61) ? 1 : (oc0 == 33 && oc1 == 61) ? 2 : 0 in
    (opk == 0) ? (let _r = w28_sttb_st_s(m, 8, save_p) in (_l + _r) & 0) :
    (si < 0) ? (
      let op_p = w28_sttb_st_g(m, 8) in
      let _adv = w28_sttb_st_s(m, 8, op_p + 2) in
      (w28_sttb_peek_c(m) == 34) ? (let _e = fail_err(m, 32) in 1 + (_adv & 0)) :
      (let _r = w28_sttb_st_s(m, 8, save_p) in (_l + _adv + _r) & 0)
    ) : (
      let sa = buf_u64(m + o_str_vars() + si * 32, 8) in
      let _adv = w28_sttb_st_s(m, 8, w28_sttb_st_g(m, 8) + 2) in
      let sb = parse_str_eq_arg(m, m + o_str_slots() + 1040) in
      (w28_sttb_st_g(m, 24) != 0 || sb <= 0) ? (let _e = (w28_sttb_st_g(m, 24) != 0) ? 0 : fail_err(m, 32) in 1) : (
        let eq = w28_sttb_str_eq(m, sa, sb) in
        (eq < 0) ? (let _e = fail_err(m, 32) in 1) : (
          let rv = (opk == 2) ? (1 - eq) : eq in
          let _f = pool_fmt_i64(m, rv) + w28_sttb_st_s(m, 160, 1) + w28_sttb_st_s(m, 168, rv) in
          1 + ((_l + _adv + _f) & 0)
        )
      )
    )
  ) : 0;

// Precedence level: == (9), != (10), < (11), > (12)
effect(mmap)
/// Surface parser helper: expr cmp.
fn parse_expr_cmp(m:int) -> int =
  let sc = try_parse_str_cmp(m) in
  (sc != 0 || w28_sttb_st_g(m, 24) != 0) ? (sc & 0) :
  let _0 = parse_or(m) in
  (w28_sttb_st_g(m, 24) != 0) ? 1 : (
    let c0 = w28_sttb_peek_c(m) in
    let c1 = peek_c_at(m, 1) in
    let okind =
      (c0 == 61 && c1 == 61) ? 9 :
      (c0 == 33 && c1 == 61) ? 10 :
      (c0 == 60 && c1 != 60) ? 11 :
      (c0 == 62 && c1 != 62) ? 12 : 0 in
    let adv = (okind == 9 || okind == 10) ? 2 : (okind == 11 || okind == 12) ? 1 : 0 in
    (okind == 0) ? (_0 & 0) : (
      let loff = w28_sttb_st_g(m, 144) in let llen = w28_sttb_st_g(m, 152) in
      let linum = w28_sttb_st_g(m, 160) in
      let _1 = w28_sttb_st_s(m, 8, w28_sttb_st_g(m, 8) + adv) in
      let _2 = parse_or(m) in
      (w28_sttb_st_g(m, 24) != 0) ? 1 : (
        let roff = w28_sttb_st_g(m, 144) in let rlen = w28_sttb_st_g(m, 152) in
        let rinum = w28_sttb_st_g(m, 160) in
        ((okind >= 9 && okind <= 12) && (is_str_var_pool(m, loff, llen, linum) != 0 || is_str_var_pool(m, roff, rlen, rinum) != 0)) ?
          (let _e = fail_err(m, 32) in 1) : (
          let _3 = emit_bin_tmp(m, loff, llen, okind, roff, rlen) in
          (_0 + _1 + _2 + _3) & 0
        )
      )
    )
  );

// Only the root body may create arena-backed capabilities. Nested lexical
// scopes may borrow live capabilities; a closed scope's name cannot escape.
/// Require one live, same-extent region descriptor by identifier.
effect(mmap) fn slice_choice_operand(m:int, p:int, n:int, width:int) -> int =
  let i = find_slice(m, w28_sttb_hash_slice(m, p, n)) in
  (n <= 0 || i < 0 || w28_sttb_st_g(m, 24) != 0) ? (
    let bad = fail_err(m, 33) in 0
  ) : (
    let row = m + o_slices() + i * 64 in
    (buf_u64(row, 8) != width) ? (let bad = fail_err(m, 33) in 0) : row
  );

/// Emit the existing same-type TIR select into the expression pool.
effect(mmap) fn slice_choice_pool(m:int, co:int, cl:int, ap:int, al:int, bp:int, bl:int) -> int =
  let pcur = w28_sttb_st_g(m, 136) in let len = 10 + cl + al + bl in
  (pcur + len >= 65000) ? fail_err(m, 10) : (
    let dst = m + o_pool() + pcur in
    let a = w28_sttb_sb(dst, 0, 115) + w28_sttb_sb(dst, 1, 101) +
            w28_sttb_sb(dst, 2, 108) + w28_sttb_sb(dst, 3, 101) +
            w28_sttb_sb(dst, 4, 99) + w28_sttb_sb(dst, 5, 116) + w28_sttb_sb(dst, 6, 40) in
    let b = sttb_copy_n(dst, 7, m + o_pool(), co, cl) + w28_sttb_sb(dst, 7 + cl, 44) in
    let c = sttb_copy_n(dst, 8 + cl, ap, 0, al) + w28_sttb_sb(dst, 8 + cl + al, 44) in
    let d = sttb_copy_n(dst, 9 + cl + al, bp, 0, bl) + w28_sttb_sb(dst, len - 1, 41) in
    (a + b + c + d + w28_sttb_st_s(m, 136, pcur + len) +
     w28_sttb_st_s(m, 144, pcur) + w28_sttb_st_s(m, 152, len) + w28_sttb_st_s(m, 160, 0)) & 0
  );

/// Choose a live shared borrow without accepting a new address or widening its extent.
effect(mmap) fn parse_slice_choice(m:int, width:int) -> int =
  let a = w28_sttb_expect_c(m, 40) + parse_expr_cmp(m) in
  let co = w28_sttb_st_g(m, 144) in let cl = w28_sttb_st_g(m, 152) in
  let guard = (slice_pool_index(m, co, cl) >= 0) ? fail_err(m, 33) : 0 in
  let b = w28_sttb_expect_c(m, 44) + w28_sttb_read_id(m) in
  let ap = m + w28_sttb_st_g(m, 88) in let al = w28_sttb_st_g(m, 96) in
  let ar = slice_choice_operand(m, ap, al, width) in
  let c = w28_sttb_expect_c(m, 44) + w28_sttb_read_id(m) in
  let bp = m + w28_sttb_st_g(m, 88) in let bl = w28_sttb_st_g(m, 96) in
  let br = slice_choice_operand(m, bp, bl, width) in
  let d = w28_sttb_expect_c(m, 41) in
  (ar == 0 || br == 0 || w28_sttb_st_g(m, 24) != 0 || w28_sttb_peek_c(m) != 59) ?
    fail_err(m, 33) : (
      let z = slice_region_union(m, ar, br) in
      (a + b + c + d + guard + z + slice_choice_pool(m, co, cl, ap, al, bp, bl)) & 0
    );

/// Parse a proven arena origin, a live alias or a branch choice of live capabilities.
effect(mmap) fn parse_bounded_slice_rhs(m:int, width:int) -> int =
  let start = w28_sttb_st_g(m, 8) in
  let a = w28_sttb_read_id(m) in
  let ptr = m + w28_sttb_st_g(m, 88) in let n = w28_sttb_st_g(m, 96) in
  (is_kw_borrow_if(ptr, n) != 0 && w28_sttb_peek_c(m) == 40) ? parse_slice_choice(m, width) :
  (is_kw_arena(ptr, n) != 0 && w28_sttb_peek_c(m) == 40) ? (
    let b = w28_sttb_expect_c(m, 40) in
    let off = (w28_sttb_peek_c(m) == 41) ? 0 : (
      let ok = w28_sttb_read_int(m) in
      (ok == 0) ? (let bad = fail_err(m, 33) in (0 - 1)) : w28_sttb_st_g(m, 56)
    ) in
    let c = w28_sttb_expect_c(m, 41) in
    (w28_sttb_st_g(m, 176) != 0 || off < 0 || off % 8 != 0 ||
     off > 2048 - width * 8 || w28_sttb_peek_c(m) != 59 || w28_sttb_st_g(m, 24) != 0) ?
      fail_err(m, 33) : (
      let z = w28_sttb_st_s(m, 8, start) in
      (a + b + c + z + parse_primary_atom(m) + slice_region_single(m, off)) & 0
    )
  ) : (
    let row = slice_choice_operand(m, ptr, n, width) in
    (row == 0 || w28_sttb_peek_c(m) != 59) ? fail_err(m, 33) : (
      (slice_region_union(m, row, row) + pool_copy(m, ptr, n) + w28_sttb_st_s(m, 160, 0)) & 0
    )
  );

// === Statement Parser (factored into small helpers for S4 emitter budget) ===
/// Statement lowering helper: let.
effect(mmap) fn stmt_let(m:int) -> int =
  let _lv = w28_sttb_read_id(m) in
  let vs = w28_sttb_st_g(m, 88) in let vl = w28_sttb_st_g(m, 96) in
  let _0 = w28_sttb_expect_c(m, 58) in
  let _lt = w28_sttb_read_id(m) in
  let ts = w28_sttb_st_g(m, 88) in let tl = w28_sttb_st_g(m, 96) in
  let is_sl = is_kw_slice(m + ts, tl) in
  let is_builtin = (is_sl != 0 || is_kw_str(m + ts, tl) != 0 ||
                    is_kw_int(m + ts, tl) != 0 || is_kw_i64(m + ts, tl) != 0 ||
                    is_kw_f32(m + ts, tl) != 0 || is_kw_ptr(m + ts, tl) != 0) ? 1 : 0 in
  let kind = (is_builtin != 0) ? 0 :
             find_enum_owner(m, w28_sttb_hash_slice(m, m + ts, tl)) + 1 in
  let ord = (is_borrow_ord_name(m + vs, vl) != 0) ? (0 - 2) : 0 in
  let reg = (kind == 0) ? record_match_local(m, m + vs, vl, (is_sl != 0) ? (0 - 1) : ord) : 0 in
  (w28_sttb_st_g(m, 24) != 0) ? 1 :
  (kind > 0) ? stmt_match_local_let(m, vs, vl, kind) + (reg & 0) :
  (is_sl != 0) ? (
    let _1 = w28_sttb_expect_c(m, 60) in
    let _le = w28_sttb_read_id(m) in
    let ep = m + w28_sttb_st_g(m, 88) in let el = w28_sttb_st_g(m, 96) in
    let elem_ok = (is_kw_int(ep, el) != 0 || is_kw_i64(ep, el) != 0) ? 1 : 0 in
    let _2 = w28_sttb_expect_c(m, 44) in
    let ok = w28_sttb_read_int(m) in
    let slen = w28_sttb_st_g(m, 56) in
    let _3 = w28_sttb_expect_c(m, 62) + w28_sttb_expect_c(m, 61) in
    (ok == 0 || elem_ok == 0 || slen <= 0 || slen > 256) ?
      (let _e = fail_err(m, 33) in 1) : (
      let origin = parse_bounded_slice_rhs(m, slen) in
      let eoff = w28_sttb_st_g(m, 144) in let elen = w28_sttb_st_g(m, 152) in
      let _6 = w28_sttb_expect_c(m, 59) in
      let vh = w28_sttb_hash_slice(m, m + vs, vl) in
      let _7 = add_slice(m, vh, slen) in
      let _8 = out_b4(m, 108, 101, 116, 32) + out_slice(m, m + vs, vl) +
               out_b6(m, 58, 32, 112, 116, 114, 32) + out_b2(m, 61, 32) +
               out_pool(m, eoff, elen) + out_b2(m, 59, 10) in
      0 + ((_lv + _0 + _lt + _1 + _le + _2 + _3 + origin + _6 + _7 + _8) & 0)
    )
  ) :
  (is_kw_str(m + ts, tl) != 0) ? (
    let _1 = w28_sttb_expect_c(m, 61) in
    let n = w28_sttb_st_g(m, 296) in
    (n >= 64) ? (let _e = fail_err(m, 33) in 1) : (
      let sc = w28_sttb_peek_c(m) in
      (sc == 34) ? (
        let slot = m + o_str_slots() + n * 16 in
        let slen = read_str_lit_pack(m, slot) in
        let _2 = w28_sttb_expect_c(m, 59) in
        (slen < 0 || w28_sttb_st_g(m, 24) != 0) ? 1 : (
          let vh = w28_sttb_hash_slice(m, m + vs, vl) in
          let _3 = add_str_var(m, vh, slot, slen) in
          let _4 = out_b4(m, 108, 101, 116, 32) + out_slice(m, m + vs, vl) +
                   out_b6(m, 58, 32, 105, 54, 52, 32) + out_b2(m, 61, 32) +
                   w28_sttb_out_i64(m, slen) + out_b2(m, 59, 10) in
          0 + ((_lv + _0 + _lt + _1 + _2 + _3 + _4) & 0)
        )
      ) :
      (bslice_is_alpha_us(sc) != 0) ? (
        let _lr = w28_sttb_read_id(m) in
        let rs = w28_sttb_st_g(m, 88) in let rl = w28_sttb_st_g(m, 96) in
        let rvh = w28_sttb_hash_slice(m, m + rs, rl) in
        let rsi = find_str_var(m, rvh) in
        let _2 = w28_sttb_expect_c(m, 59) in
        (rsi < 0 || w28_sttb_st_g(m, 24) != 0) ? (let _e = (w28_sttb_st_g(m, 24) != 0) ? 0 : fail_err(m, 32) in 1) : (
          let re = m + o_str_vars() + rsi * 32 in
          let rslot = buf_u64(re, 8) in
          let rlen = buf_u64(re, 16) in
          let vh = w28_sttb_hash_slice(m, m + vs, vl) in
          let _3 = add_str_var(m, vh, rslot, rlen) in
          let _4 = out_b4(m, 108, 101, 116, 32) + out_slice(m, m + vs, vl) +
                   out_b6(m, 58, 32, 105, 54, 52, 32) + out_b2(m, 61, 32) +
                   w28_sttb_out_i64(m, rlen) + out_b2(m, 59, 10) in
          0 + ((_lv + _0 + _lt + _1 + _lr + _2 + _3 + _4) & 0)
        )
      ) : (let _e = fail_err(m, 32) in 1)
    )
  ) : (
    let _1 = w28_sttb_expect_c(m, 61) in
    let _2 = parse_expr_cmp(m) in
    let eoff = w28_sttb_st_g(m, 144) in let elen = w28_sttb_st_g(m, 152) in
    let _3 = w28_sttb_expect_c(m, 59) in
    let guard = (slice_pool_index(m, eoff, elen) >= 0) ? fail_err(m, 33) : 0 in
    let is_prim = (is_kw_int(m + ts, tl) != 0 || is_kw_i64(m + ts, tl) != 0 || is_kw_f32(m + ts, tl) != 0 || is_kw_ptr(m + ts, tl) != 0) ? 1 : 0 in
    let _sv = (is_prim == 0) ? add_svar(m, w28_sttb_hash_slice(m, m + vs, vl), ts, tl, w28_sttb_hash_slice(m, m + ts, tl)) : 0 in
    let _4 = out_b4(m, 108, 101, 116, 32) + out_slice(m, m + vs, vl) + out_b2(m, 58, 32) in
    let _5 = (is_kw_int(m + ts, tl) != 0 || is_kw_i64(m + ts, tl) != 0) ? out_b3(m, 105, 54, 52) :
             (is_prim == 0) ? out_b3(m, 112, 116, 114) :
             out_slice(m, m + ts, tl) in
    let _6 = out_b3(m, 32, 61, 32) + out_pool(m, eoff, elen) + out_b2(m, 59, 10) in
    0 + ((_lv + _0 + _lt + _1 + _2 + _3 + guard + _sv + _4 + _5 + _6) & 0)
  );

/// Statement lowering helper: slice set.
effect(mmap) fn stmt_slice_set(m:int) -> int =
  let _0 = w28_sttb_expect_c(m, 40) in
  let _1 = parse_expr_cmp(m) in
  let poff = w28_sttb_st_g(m, 144) in let plen = w28_sttb_st_g(m, 152) in
  let _2 = w28_sttb_expect_c(m, 44) in
  let _3 = parse_expr_cmp(m) in
  let ioff = w28_sttb_st_g(m, 144) in let ilen = w28_sttb_st_g(m, 152) in
  let inum = w28_sttb_st_g(m, 160) in let ival = w28_sttb_st_g(m, 168) in
  let _4 = w28_sttb_expect_c(m, 44) in
  let ok = w28_sttb_read_int(m) in
  let slen = w28_sttb_st_g(m, 56) in
  let _5 = w28_sttb_expect_c(m, 44) in
  let _6 = parse_expr_cmp(m) in
  let voff = w28_sttb_st_g(m, 144) in let vlen = w28_sttb_st_g(m, 152) in
  let _7 = w28_sttb_expect_c(m, 41) + w28_sttb_expect_c(m, 59) in
  (ok == 0 || slen <= 0 || slen > 256 || slice_pool_width_ok(m, poff, plen, slen) == 0 || (inum != 0 && ival < 0)) ? (let _e = fail_err(m, 33) in 1) : (
    let _8 = out_b6(m, 115, 108, 105, 99, 101, 95) + out_b4(m, 115, 101, 116, 40) +
             out_pool(m, poff, plen) + out_b2(m, 44, 32) +
             out_pool(m, ioff, ilen) + out_b2(m, 44, 32) +
             w28_sttb_out_i64(m, slen) + out_b2(m, 44, 32) +
             out_pool(m, voff, vlen) + out_b3(m, 41, 59, 10) in
    0 + ((_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8) & 0)
  );

/// Statement lowering helper: set.
effect(mmap) fn stmt_set(m:int) -> int =
  let _0 = w28_sttb_expect_c(m, 40) in
  let _1 = parse_expr_cmp(m) in
  let poff = w28_sttb_st_g(m, 144) in let plen = w28_sttb_st_g(m, 152) in
  let guard = (slice_pool_index(m, poff, plen) >= 0) ? fail_err(m, 33) : 0 in
  let _2 = w28_sttb_expect_c(m, 44) + (guard & 0) in
  let _l2 = w28_sttb_read_id(m) in let sf1 = w28_sttb_st_g(m, 88) in let lf1 = w28_sttb_st_g(m, 96) in
  let _3 = w28_sttb_expect_c(m, 46) in
  let _l3 = w28_sttb_read_id(m) in let sf2 = w28_sttb_st_g(m, 88) in let lf2 = w28_sttb_st_g(m, 96) in
  let _4 = w28_sttb_expect_c(m, 44) in
  let _5 = parse_expr_cmp(m) in
  let voff = w28_sttb_st_g(m, 144) in let vlen = w28_sttb_st_g(m, 152) in
  let _6 = w28_sttb_expect_c(m, 41) + w28_sttb_expect_c(m, 59) in
  let _7 = out_b4(m, 115, 101, 116, 40) +
           out_pool(m, poff, plen) + out_b2(m, 44, 32) +
           out_slice(m, m + sf1, lf1) + out_b(m, 46) + out_slice(m, m + sf2, lf2) + out_b2(m, 44, 32) +
           out_pool(m, voff, vlen) + out_b3(m, 41, 59, 10) in
  0 + ((_0 + _1 + _2 + _l2 + _3 + _l3 + _4 + _5 + _6 + _7) & 0);

effect(mmap)
/// Statement lowering helper: for.
fn stmt_for(m:int) -> int =
  (w28_sttb_peek_c(m) == 40) ? (
    let _0 = w28_sttb_expect_c(m, 40) in
    let _lv = w28_sttb_read_id(m) in let vs = w28_sttb_st_g(m, 88) in let vl = w28_sttb_st_g(m, 96) in
    let reg = record_match_local(m, m + vs, vl, 0) in
    let _1 = w28_sttb_expect_c(m, 44) in
    let _2 = parse_expr_cmp(m) in let aoff = w28_sttb_st_g(m, 144) in let alen = w28_sttb_st_g(m, 152) in
    let _3 = w28_sttb_expect_c(m, 44) in
    let _4 = parse_expr_cmp(m) in let boff = w28_sttb_st_g(m, 144) in let blen = w28_sttb_st_g(m, 152) in
    let _5 = w28_sttb_expect_c(m, 44) in
    let ok = w28_sttb_read_int(m) in let max_it = w28_sttb_st_g(m, 56) in
    let _6 = w28_sttb_expect_c(m, 41) + w28_sttb_expect_c(m, 123) in
    (ok == 0 || max_it <= 0 || max_it > 1000000) ? (let _e = fail_err(m, 32) in 1) : (
      let _7 = out_b4(m, 102, 111, 114, 40) + out_slice(m, m + vs, vl) + out_b2(m, 44, 32) +
               out_pool(m, aoff, alen) + out_b2(m, 44, 32) +
               out_pool(m, boff, blen) + out_b2(m, 44, 32) +
               w28_sttb_out_i64(m, max_it) + out_b4(m, 41, 32, 123, 10) in
      let _8 = w28_sttb_st_s(m, 176, w28_sttb_st_g(m, 176) + 1) in
      0 + ((_0 + _lv + reg + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8) & 0)
    )
  ) : (
    let _lv = w28_sttb_read_id(m) in let vs = w28_sttb_st_g(m, 88) in let vl = w28_sttb_st_g(m, 96) in
    let reg = record_match_local(m, m + vs, vl, 0) in
    let _lin = w28_sttb_read_id(m) in
    (is_kw_in(m + w28_sttb_st_g(m, 88), w28_sttb_st_g(m, 96)) == 0) ? (let _e = fail_err(m, 32) in 1) : (
      let _0 = parse_expr_cmp(m) in let aoff = w28_sttb_st_g(m, 144) in let alen = w28_sttb_st_g(m, 152) in
      let _1 = w28_sttb_expect_c(m, 46) + w28_sttb_expect_c(m, 46) in
      let _2 = parse_expr_cmp(m) in let boff = w28_sttb_st_g(m, 144) in let blen = w28_sttb_st_g(m, 152) in
      let _3 = w28_sttb_expect_c(m, 123) in
      let _4 = out_b4(m, 102, 111, 114, 40) + out_slice(m, m + vs, vl) + out_b2(m, 44, 32) +
               out_pool(m, aoff, alen) + out_b2(m, 44, 32) +
               out_pool(m, boff, blen) + out_b2(m, 44, 32) +
               w28_sttb_out_i64(m, 1024) + out_b4(m, 41, 32, 123, 10) in
      let _5 = w28_sttb_st_s(m, 176, w28_sttb_st_g(m, 176) + 1) in
      0 + ((_lv + reg + _lin + _0 + _1 + _2 + _3 + _4 + _5) & 0)
    )
  );

effect(mmap)
/// Statement lowering helper: while bounded.
fn stmt_while_bounded(m:int) -> int =
  let _0 = w28_sttb_expect_c(m, 40) in
  let ok = w28_sttb_read_int(m) in let max_it = w28_sttb_st_g(m, 56) in
  let _1 = w28_sttb_expect_c(m, 44) in
  let _2 = parse_expr_cmp(m) in let eoff = w28_sttb_st_g(m, 144) in let elen = w28_sttb_st_g(m, 152) in
  let _3 = w28_sttb_expect_c(m, 41) + w28_sttb_expect_c(m, 123) in
  (ok == 0 || max_it <= 0 || max_it > 1000000) ? (let _e = fail_err(m, 31) in 1) : (
    let _4 = out_b6(m, 119, 104, 105, 108, 101, 95) + out_b6(m, 98, 111, 117, 110, 100, 101) +
             out_b2(m, 100, 40) + w28_sttb_out_i64(m, max_it) + out_b2(m, 44, 32) +
             out_pool(m, eoff, elen) + out_b4(m, 41, 32, 123, 10) in
    let _5 = w28_sttb_st_s(m, 176, w28_sttb_st_g(m, 176) + 1) in
    0 + ((_0 + _1 + _2 + _3 + _4 + _5) & 0)
  );

effect(mmap)
/// Statement lowering helper: struct field assignment `s.field = expr;`.
fn stmt_field_set(m:int, p1:int, l1:int) -> int =
  let vh = w28_sttb_hash_slice(m, p1, l1) in
  let svi = find_svar(m, vh) in
  (svi < 0) ? (let _e = fail_err(m, 32) in 1) : (
    let ve = m + o_svars() + svi * 32 in
    let toff = buf_u64(ve, 8) in
    let tlen = buf_u64(ve, 16) in
    let th = buf_u64(ve, 24) in
    let _0 = w28_sttb_expect_c(m, 46) in
    let _lf = w28_sttb_read_id(m) in
    let fs = w28_sttb_st_g(m, 88) in let fl = w28_sttb_st_g(m, 96) in
    let fh = w28_sttb_hash_slice(m, m + fs, fl) in
    (has_sfield(m, th, fh) == 0) ? (let _e = fail_err(m, 32) in 1) : (
      let _1 = w28_sttb_expect_c(m, 61) in
      let _2 = parse_expr_cmp(m) in
      let voff = w28_sttb_st_g(m, 144) in let vlen = w28_sttb_st_g(m, 152) in
      let _3 = w28_sttb_expect_c(m, 59) in
      let _4 = out_b4(m, 115, 101, 116, 40) + out_slice(m, p1, l1) + out_b2(m, 44, 32) +
               out_slice(m, m + toff, tlen) + out_b(m, 46) + out_slice(m, m + fs, fl) +
               out_b2(m, 44, 32) + out_pool(m, voff, vlen) + out_b3(m, 41, 59, 10) in
      0 + ((_0 + _lf + _1 + _2 + _3 + _4) & 0)
    )
  );

effect(mmap)
/// Statement lowering helper: index set.
fn stmt_index_set(m:int, p1:int, l1:int) -> int =
  let sh = w28_sttb_hash_slice(m, p1, l1) in
  let si = find_slice(m, sh) in
  (si < 0) ? (let _e = fail_err(m, 32) in 1) : (
    let slen = buf_u64(m + o_slices() + si * 64, 8) in
    let _0 = w28_sttb_expect_c(m, 91) in
    let _1 = parse_expr_cmp(m) in
    let ioff = w28_sttb_st_g(m, 144) in let ilen = w28_sttb_st_g(m, 152) in
    let inum = w28_sttb_st_g(m, 160) in let ival = w28_sttb_st_g(m, 168) in
    let _2 = w28_sttb_expect_c(m, 93) + w28_sttb_expect_c(m, 61) in
    let _3 = parse_expr_cmp(m) in
    let voff = w28_sttb_st_g(m, 144) in let vlen = w28_sttb_st_g(m, 152) in
    let _4 = w28_sttb_expect_c(m, 59) in
    (inum != 0 && ival < 0) ? (let _e = fail_err(m, 33) in 1) : (
      let _5 = out_b6(m, 115, 108, 105, 99, 101, 95) + out_b4(m, 115, 101, 116, 40) +
               out_slice(m, p1, l1) + out_b2(m, 44, 32) +
               out_pool(m, ioff, ilen) + out_b2(m, 44, 32) +
               w28_sttb_out_i64(m, slen) + out_b2(m, 44, 32) +
               out_pool(m, voff, vlen) + out_b3(m, 41, 59, 10) in
      0 + ((_0 + _1 + _2 + _3 + _4 + _5) & 0)
    )
  );

effect(mmap)
/// Statement lowering helper: close brace.
fn stmt_close_brace(m:int) -> int =
  let _0 = w28_sttb_st_s(m, 8, w28_sttb_st_g(m, 8) + 1) in
  let _1 = out_b2(m, 125, 10) in
  let d = w28_sttb_st_g(m, 176) in
  (d <= 0) ? (1 + ((_0 + _1) & 0)) : (
    let expired = iterate(slice_expire_s, w28_sttb_st_g(m, 40), 0, m) in
    let _2 = w28_sttb_st_s(m, 176, d - 1) + (expired & 0) in
    let save_p = w28_sttb_st_g(m, 8) in
    let nc = w28_sttb_peek_c(m) in
    (bslice_is_alpha_us(nc) != 0) ? (
      let _l = w28_sttb_read_id(m) in
      let s1 = w28_sttb_st_g(m, 88) in let l1 = w28_sttb_st_g(m, 96) in
      (is_kw_else(m + s1, l1) != 0) ? (
        let _3 = w28_sttb_expect_c(m, 123) in
        let _4 = out_b6(m, 101, 108, 115, 101, 32, 123) + out_b(m, 10) in
        let _5 = w28_sttb_st_s(m, 176, d) in
        0 + ((_0 + _1 + _2 + _l + _3 + _4 + _5) & 0)
      ) : (0 + ((_0 + _1 + _2 + _l + w28_sttb_st_s(m, 8, save_p)) & 0))
    ) : (0 + ((_0 + _1 + _2) & 0))
  );

/// Surface-to-TIR bridge helper: parse stmt s.
effect(mmap) fn w28_sttb_parse_stmt_s(done:int, _i:int, m:int) -> int =
  (done != 0 || w28_sttb_st_g(m, 24) != 0) ? 1 : (
    let c = w28_sttb_peek_c(m) in
    (c == 0) ? (let _e = fail_err(m, 32) in 1) :
    (c == 125) ? stmt_close_brace(m) :
    (bslice_is_alpha_us(c) == 0) ? (let _e = fail_err(m, 32) in 1) : (
      let _l = w28_sttb_read_id(m) in
      let s1 = w28_sttb_st_g(m, 88) in let l1 = w28_sttb_st_g(m, 96) in
      let p1 = m + s1 in
      (is_kw_while(p1, l1) != 0) ? (let _e = fail_err(m, 31) in 1) :
      (is_kw_let(p1, l1) != 0) ? stmt_let(m) :
      (is_kw_return(p1, l1) != 0) ? (
        let _0 = parse_expr_cmp(m) in
        let eoff = w28_sttb_st_g(m, 144) in let elen = w28_sttb_st_g(m, 152) in
        let guard = (slice_pool_index(m, eoff, elen) >= 0) ? fail_err(m, 33) : 0 in
        let _1 = w28_sttb_expect_c(m, 59) + (guard & 0) in
        let _2 = out_b6(m, 114, 101, 116, 117, 114, 110) + out_b(m, 32) +
                 out_pool(m, eoff, elen) + out_b2(m, 59, 10) in
        0 + ((_0 + _1 + _2) & 0)
      ) :
      (is_kw_assign(p1, l1) != 0) ? (
        let _0 = w28_sttb_expect_c(m, 40) in
        let _lv = w28_sttb_read_id(m) in let vs = w28_sttb_st_g(m, 88) in let vl = w28_sttb_st_g(m, 96) in
        let kind = match_local_kind(m, m + vs, vl) in
        let guard = (find_slice(m, w28_sttb_hash_slice(m, m + vs, vl)) >= 0) ? fail_err(m, 33) : 0 in
        let _1 = w28_sttb_expect_c(m, 44) + (guard & 0) in
        let _2 = (kind > 0) ? parse_match_local_rhs(m, kind) : parse_expr_cmp(m) in
        let eoff = w28_sttb_st_g(m, 144) in let elen = w28_sttb_st_g(m, 152) in
        let rhs_guard = (slice_pool_index(m, eoff, elen) >= 0) ? fail_err(m, 33) : 0 in
        let _3 = w28_sttb_expect_c(m, 41) + w28_sttb_expect_c(m, 59) + (rhs_guard & 0) in
        let _4 = out_b6(m, 97, 115, 115, 105, 103, 110) + out_b(m, 40) +
                 out_slice(m, m + vs, vl) + out_b2(m, 44, 32) +
                 out_pool(m, eoff, elen) + out_b3(m, 41, 59, 10) in
        0 + ((_0 + _lv + _1 + _2 + _3 + _4) & 0)
      ) :
      (is_kw_slice_set(p1, l1) != 0) ? stmt_slice_set(m) :
      (is_kw_set(p1, l1) != 0) ? stmt_set(m) :
      (is_kw_if(p1, l1) != 0) ? (
        let _0 = w28_sttb_expect_c(m, 40) in
        let _1 = parse_expr_cmp(m) in
        let eoff = w28_sttb_st_g(m, 144) in let elen = w28_sttb_st_g(m, 152) in
        let _2 = w28_sttb_expect_c(m, 41) + w28_sttb_expect_c(m, 123) in
        let _3 = out_b4(m, 105, 102, 32, 40) + out_pool(m, eoff, elen) + out_b4(m, 41, 32, 123, 10) in
        let _4 = w28_sttb_st_s(m, 176, w28_sttb_st_g(m, 176) + 1) in
        0 + ((_0 + _1 + _2 + _3 + _4) & 0)
      ) :
      (is_kw_for(p1, l1) != 0) ? stmt_for(m) :
      (is_kw_while_bounded(p1, l1) != 0) ? stmt_while_bounded(m) :
      (w28_sttb_peek_c(m) == 46) ? stmt_field_set(m, p1, l1) :
      (w28_sttb_peek_c(m) == 91) ? stmt_index_set(m, p1, l1) :
      (w28_sttb_peek_c(m) == 61) ? (
        let kind = match_local_kind(m, p1, l1) in
        let guard = (find_slice(m, w28_sttb_hash_slice(m, p1, l1)) >= 0) ? fail_err(m, 33) : 0 in
        let _0 = w28_sttb_expect_c(m, 61) + (guard & 0) in
        let _1 = (kind > 0) ? parse_match_local_rhs(m, kind) : parse_expr_cmp(m) in
        let eoff = w28_sttb_st_g(m, 144) in let elen = w28_sttb_st_g(m, 152) in
        let rhs_guard = (slice_pool_index(m, eoff, elen) >= 0) ? fail_err(m, 33) : 0 in
        let _2 = w28_sttb_expect_c(m, 59) + (rhs_guard & 0) in
        let _3 = out_b6(m, 97, 115, 115, 105, 103, 110) + out_b(m, 40) +
                 out_slice(m, p1, l1) + out_b2(m, 44, 32) +
                 out_pool(m, eoff, elen) + out_b3(m, 41, 59, 10) in
        0 + ((_0 + _1 + _2 + _3) & 0)
      ) : (let _e = fail_err(m, 32) in 1)
    )
  );

// === Top-level parsers: enum, struct, fn ===
effect(mmap)
/// Surface parser helper: enum body s.
fn parse_enum_body_s(done:int, _i:int, m:int) -> int =
  (done != 0 || w28_sttb_st_g(m, 24) != 0) ? 1 : (
    let c = w28_sttb_peek_c(m) in
    (c == 125) ? (let _0 = w28_sttb_st_s(m, 8, w28_sttb_st_g(m, 8) + 1) in 1 + _0) :
    (bslice_is_alpha_us(c) == 0) ? (let _e = fail_err(m, 32) in 1) : (
      let _lv = w28_sttb_read_id(m) in
      let vs = w28_sttb_st_g(m, 88) in let vl = w28_sttb_st_g(m, 96) in
      let val = (w28_sttb_peek_c(m) == 61) ? (
        let _0 = w28_sttb_expect_c(m, 61) in
        let ok = w28_sttb_read_int(m) in
        (ok == 0) ? (let _e = fail_err(m, 32) in 0) : (w28_sttb_st_g(m, 56) + (_0 & 0))
      ) : w28_sttb_st_g(m, 240) in
      let _nc = (w28_sttb_peek_c(m) == 44) ? w28_sttb_expect_c(m, 44) : 0 in
      let ens = w28_sttb_st_g(m, 224) in let enl = w28_sttb_st_g(m, 232) in
      let _cp1 = sttb_copy_n(m + w28_sttb_o_st() + 1024, 0, m + ens, 0, enl) in
      let _cpd = w28_sttb_sb(m + w28_sttb_o_st() + 1024, enl, 46) in
      let _cp2 = sttb_copy_n(m + w28_sttb_o_st() + 1024 + enl + 1, 0, m + vs, 0, vl) in
      let qh = w28_sttb_hash_slice(m, m + w28_sttb_o_st() + 1024, enl + 1 + vl) in
      let sh = w28_sttb_hash_slice(m, m + vs, vl) in
      let _ae = add_enum(m, qh, sh, val) in
      let _nv = w28_sttb_st_s(m, 240, val + 1) in
      0 + ((_lv + _nc + _cp1 + _cpd + _cp2 + _ae + _nv) & 0)
    )
  );

effect(mmap)
/// Surface parser helper: enum.
fn parse_enum(m:int) -> int =
  let _ln = w28_sttb_read_id(m) in
  let ens = w28_sttb_st_g(m, 88) in let enl = w28_sttb_st_g(m, 96) in
  let _0 = w28_sttb_expect_c(m, 123) in
  let _1 = w28_sttb_st_s(m, 224, ens) + w28_sttb_st_s(m, 232, enl) + w28_sttb_st_s(m, 240, 0) in
  let _2 = iterate(parse_enum_body_s, 128, (_ln + _0 + _1) & 0, m) in
  _2 & 0;

effect(mmap)
/// Surface parser helper: struct body s.
fn parse_struct_body_s(done:int, _i:int, m:int) -> int =
  (done != 0 || w28_sttb_st_g(m, 24) != 0) ? 1 : (
    let c = w28_sttb_peek_c(m) in
    (c == 125) ? (
      let _0 = w28_sttb_st_s(m, 8, w28_sttb_st_g(m, 8) + 1) + out_b2(m, 125, 10) in
      1 + (_0 & 0)
    ) :
    (bslice_is_alpha_us(c) == 0) ? (let _e = fail_err(m, 32) in 1) : (
      let _lf = w28_sttb_read_id(m) in let fs = w28_sttb_st_g(m, 88) in let fl = w28_sttb_st_g(m, 96) in
      let _0 = w28_sttb_expect_c(m, 58) in
      let _lt = w28_sttb_read_id(m) in let ts = w28_sttb_st_g(m, 88) in let tl = w28_sttb_st_g(m, 96) in
      let _1 = out_slice(m, m + fs, fl) + out_b2(m, 58, 32) in
      let _sreg = add_sfield(m, w28_sttb_hash_slice(m, m + w28_sttb_st_g(m, 224), w28_sttb_st_g(m, 232)),
                             w28_sttb_hash_slice(m, m + fs, fl)) in
      let _freg = (is_kw_f32(m + ts, tl) != 0) ? (
        let ens = w28_sttb_st_g(m, 224) in let enl = w28_sttb_st_g(m, 232) in
        let _c1 = sttb_copy_n(m + w28_sttb_o_st() + 1024, 0, m + ens, 0, enl) in
        let _cd = w28_sttb_sb(m + w28_sttb_o_st() + 1024, enl, 46) in
        let _c2 = sttb_copy_n(m + w28_sttb_o_st() + 1024 + enl + 1, 0, m + fs, 0, fl) in
        add_f32_field(m, w28_sttb_hash_slice(m, m + w28_sttb_o_st() + 1024, enl + 1 + fl)) + ((_c1 + _cd + _c2) & 0)
      ) : 0 in
      let _2 = ((_freg & 0) + ((is_kw_int(m + ts, tl) != 0 || is_kw_i64(m + ts, tl) != 0) ? out_b3(m, 105, 54, 52) :
               out_slice(m, m + ts, tl))) & 0 in
      let _3 = (w28_sttb_peek_c(m) == 44) ? (w28_sttb_expect_c(m, 44) + out_b2(m, 44, 32)) : 0 in
      0 + ((_lf + _0 + _lt + _1 + _sreg + _2 + _3) & 0)
    )
  );

effect(mmap)
/// Surface-to-TIR bridge helper: parse struct.
fn w28_sttb_parse_struct(m:int) -> int =
  let _ln = w28_sttb_read_id(m) in let ns = w28_sttb_st_g(m, 88) in let nl = w28_sttb_st_g(m, 96) in
  let _0 = w28_sttb_expect_c(m, 123) + w28_sttb_st_s(m, 224, ns) + w28_sttb_st_s(m, 232, nl) in
  let _1 = out_b6(m, 115, 116, 114, 117, 99, 116) + out_b(m, 32) +
           out_slice(m, m + ns, nl) + out_b3(m, 32, 123, 32) in
  let _2 = iterate(parse_struct_body_s, 64, (_ln + _0 + _1) & 0, m) in
  _2 & 0;

effect(mmap)
/// Surface-to-TIR bridge helper: parse top s.
fn w28_sttb_parse_top_s(done:int, _i:int, m:int) -> int =
  (done != 0 || w28_sttb_st_g(m, 24) != 0) ? 1 : (
    let c = w28_sttb_peek_c(m) in
    (c == 0) ? 1 :
    (bslice_is_alpha_us(c) == 0) ? (let _e = fail_err(m, 32) in 1) : (
      let _l = w28_sttb_read_id(m) in
      let p1 = m + w28_sttb_st_g(m, 88) in let l1 = w28_sttb_st_g(m, 96) in
      (is_kw_enum(p1, l1) != 0) ? (parse_enum(m) & 0) :
      (is_kw_struct(p1, l1) != 0) ? (w28_sttb_parse_struct(m) & 0) :
      (w28_sttb_is_kw_fn(p1, l1) != 0) ? (
        let _ln = w28_sttb_read_id(m) in let ns = w28_sttb_st_g(m, 88) in let nl = w28_sttb_st_g(m, 96) in
        let _0 = w28_sttb_expect_c(m, 40) + w28_sttb_expect_c(m, 41) + w28_sttb_expect_c(m, 45) + w28_sttb_expect_c(m, 62) in
        let _lt = w28_sttb_read_id(m) in
        let _1 = w28_sttb_expect_c(m, 123) in
        let _2 = w28_sttb_st_s(m, 176, 0) + w28_sttb_st_s(m, 192, 1) + w28_sttb_st_s(m, 384, 0) + w28_sttb_st_s(m, 408, 0) in
        let _3 = out_b3(m, 102, 110, 32) + out_slice(m, m + ns, nl) +
                 out_b6(m, 40, 41, 32, 45, 62, 32) + out_b6(m, 105, 54, 52, 32, 123, 10) in
        let _4 = iterate(w28_sttb_parse_stmt_s, 1024, (_ln + _0 + _lt + _1 + _2 + _3) & 0, m) in
        0 + (_4 & 0)
      ) : (let _e = fail_err(m, 32) in 1)
    )
  );

effect(mmap)
/// Surface-to-TIR bridge internal helper: lower buf.
fn lower_buf(m:int, slen:int) -> int =
  let _0 = w28_sttb_zero_mem(m, m + w28_sttb_o_st(), 512) in
  let _1 = w28_sttb_st_s(m, 0, slen) in
  let _2 = iterate(w28_sttb_parse_top_s, 128, (_0 + _1) & 0, m) in
  let err = w28_sttb_st_g(m, 24) in
  (err != 0) ? err : (w28_sttb_st_g(m, 192) == 0) ? 32 : 0;

// === Phase 6C: Transitive `import` Resolver (Pass 1) & User Function Call Expander (Pass 2) ===
// New exit codes:
//   34 = E_IMPORT_CYCLE (import cycle or depth >= 16)
//   35 = E_ARITY_MISMATCH (wrong number of arguments in user fn call)
//   36 = E_TYPE_MISMATCH (argument type mismatch, e.g. ptr/slice passed to int)
//   37 = E_CALL_DEPTH (recursion / call nesting depth >= 16)

/// Return arena offset pointer for merged.
fn o_merged() -> int = 1048576;
/// Return arena offset pointer for tmp rd.
fn o_tmp_rd() -> int = 1310720;
/// Return arena offset pointer for mpool.
fn o_mpool() -> int = 1572864;
/// Return arena offset pointer for mods.
fn o_mods() -> int = 2621440;
/// Return arena offset pointer for istk.
fn o_istk() -> int = 2625536;
/// Return arena offset pointer for fns.
fn o_fns() -> int = 3000000; // 64 * 576B: up to 16 params per fn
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
/// Return arena offset pointer for vty.
fn o_vty() -> int = 2654208;
/// Return arena offset pointer for loc.
fn o_loc() -> int = 2662400;
/// Return arena offset pointer for p2st.
fn o_p2st() -> int = 2670592;
/// Return arena offset pointer for lbuf.
fn o_lbuf() -> int = 2678784;
/// Return arena offset pointer for p2str.
fn o_p2str() -> int = 2809856;
/// Return arena offset pointer for fslen.
fn o_fslen() -> int = 3100000; // 64 * 128B: slice param len[0..15] per fn
/// Return arena offset pointer for call argument offsets (16 * 8B).
fn o_call_ao() -> int = 3110000;
/// Return arena offset pointer for call argument lengths (16 * 8B).
fn o_call_al() -> int = 3112000;
/// Return arena offset pointer for f32f.
fn o_f32f() -> int = 2904096;  // 64 * 8B: hashes of Struct.field with type f32

/// Pass-2 lowering helper: g.
effect(mmap) fn p2_g(m:int, o:int) -> int = buf_u64(m + o_p2st(), o);
/// Pass-2 lowering helper: s.
effect(mmap) fn p2_s(m:int, o:int, v:int) -> int = w28_sttb_p64(m + o_p2st(), o, v);
/// Pass-2 lowering helper: err.
effect(mmap) fn p2_err(m:int, code:int) -> int =
  (p2_g(m, 0) == 0) ? p2_s(m, 0, code) : 0;

// Emit helpers into src_buf (m + 0..262143)
effect(mmap)
/// Source buffer cursor helper: b.
fn src_b(m:int, ch:int) -> int =
  let len = p2_g(m, 64) in
  (len >= 262000) ? p2_err(m, 10) :
  (w28_sttb_sb(m, len, ch) + p2_s(m, 64, len + 1)) & 0;

effect(mmap)
/// Source buffer cursor helper: slice.
fn src_slice(m:int, src:int, len:int) -> int =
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

effect(mmap)
/// Pass-2 lowering helper: fmt step.
fn p2_fmt_step(st:int, _i:int, m:int) -> int =
  let v = p2_g(m, 480) in
  let cnt = p2_g(m, 488) in
  (v == 0 && cnt > 0) ? st : (
    let d = v % 10 in
    let _0 = w28_sttb_sb(m + o_p2st() + 512, cnt, 48 + d) in
    let _1 = p2_s(m, 480, v / 10) + p2_s(m, 488, cnt + 1) in
    st + ((_0 + _1) & 0)
  );

effect(mmap)
/// Pass-2 lowering helper: fmt rev.
fn p2_fmt_rev(st:int, i:int, m:int) -> int =
  let cnt = p2_g(m, 488) in
  (i >= cnt) ? st : (
    src_b(m, w28_sttb_ub(m + o_p2st() + 512, cnt - 1 - i)) + st
  );

effect(mmap)
/// Source buffer cursor helper: i64.
fn src_i64(m:int, val:int) -> int =
  let _0 = p2_s(m, 480, val) + p2_s(m, 488, 0) in
  let _1 = iterate(p2_fmt_step, 24, _0 & 0, m) in
  iterate(p2_fmt_rev, p2_g(m, 488), _1 & 0, m) & 0;

// Emit into merged_buf (m + o_merged())
effect(mmap)
/// Surface-to-TIR bridge internal helper: mrg b.
fn mrg_b(m:int, ch:int) -> int =
  let len = p2_g(m, 24) in
  (len >= 262000) ? p2_err(m, 10) :
  (w28_sttb_sb(m + o_merged(), len, ch) + p2_s(m, 24, len + 1)) & 0;

effect(mmap)
/// Surface-to-TIR bridge internal helper: mrg slice.
fn mrg_slice(m:int, src:int, len:int) -> int =
  let cur = p2_g(m, 24) in
  (len <= 0) ? 0 :
  (cur + len >= 262000) ? p2_err(m, 10) :
  (sttb_copy_n(m + o_merged() + cur, 0, src, 0, len) + p2_s(m, 24, cur + len)) & 0;

// Keyword checks for Pass 1 & 2
/// Predicate helper checking kw import.
effect(mmap) fn is_kw_import(p:int, l:int) -> int =
  (l == 6 && w28_sttb_ub(p, 0) == 105 && w28_sttb_ub(p, 1) == 109 && w28_sttb_ub(p, 2) == 112 &&
   w28_sttb_ub(p, 3) == 111 && w28_sttb_ub(p, 4) == 114 && w28_sttb_ub(p, 5) == 116) ? 1 : 0;

/// Predicate helper checking kw main fn.
effect(mmap) fn is_kw_main_fn(p:int, l:int) -> int =
  (l == 4 && w28_sttb_ub(p, 0) == 109 && w28_sttb_ub(p, 1) == 97 && w28_sttb_ub(p, 2) == 105 && w28_sttb_ub(p, 3) == 110) ? 1 : 0;

// Phase 6H: cstr_len migrated to std/slice.gs::bslice_cstr_len

effect(mmap)
/// Search helper: last slash s.
fn find_last_slash_s(res:int, i:int, args:int) -> int =
  (w28_sttb_ub(buf_u64(args, 0), i) == 47) ? i : res;

effect(mmap)
/// Surface-to-TIR bridge internal helper: compute dir.
fn compute_dir(m:int, path_p:int, path_l:int) -> int =
  let _0 = w28_sttb_p64(m + o_p2st() + 1056, 0, path_p) in
  let idx = iterate(find_last_slash_s, path_l, (0 - 1) + (_0 & 0), m + o_p2st() + 1056) in
  (idx < 0) ? (p2_s(m, 392, 0) + p2_s(m, 400, 0)) & 0 : (
    let mc = p2_g(m, 16) in
    let _1 = sttb_copy_n(m + o_mpool() + mc, 0, path_p, 0, idx) in
    let _2 = p2_s(m, 16, mc + idx + 1) + p2_s(m, 392, mc) + p2_s(m, 400, idx) in
    (_1 + _2) & 0
  );

// Module table helpers
effect(mmap)
/// Search helper: mod s.
fn find_mod_s(res:int, i:int, m:int) -> int =
  (res >= 0 || i >= p2_g(m, 8)) ? res : (
    (buf_u64(m + o_mods() + i * 64, 0) == p2_g(m, 144)) ? i : res
  );

effect(mmap)
/// Search helper: mod.
fn find_mod(m:int, h:int) -> int =
  let _0 = p2_s(m, 144, h) in
  iterate(find_mod_s, p2_g(m, 8), (0 - 1) + (_0 & 0), m);

effect(mmap)
/// Hash one module path byte, skipping only a complete redundant "./" segment.
fn module_key_step(h:int, i:int, ctx:int) -> int =
  let p = buf_u64(ctx, 0) in let n = buf_u64(ctx, 8) in
  let c = w28_sttb_ub(p, i) in
  let boundary = i == 0 ? 1 : (w28_sttb_ub(p, i - 1) == 47 ? 1 : 0) in
  let next = i + 1 < n ? w28_sttb_ub(p, i + 1) : 0 in
  let dot_here = (c == 46 && boundary == 1 && next == 47) ? 1 : 0 in
  let slash_of_dot = (c != 47 || i == 0) ? 0 : (
    w28_sttb_ub(p, i - 1) != 46 ? 0 :
    (i == 1 ? 1 : (w28_sttb_ub(p, i - 2) == 47 ? 1 : 0))
  ) in
  (dot_here != 0 || slash_of_dot != 0) ? h : fnv_byte(h, c);

effect(mmap)
/// Module identity ignores redundant "./" directory segments; path for open and diagnostics is unchanged.
fn module_key(m:int, p:int, n:int) -> int =
  let ctx = m + w28_sttb_o_st() + 4160 in
  let _0 = w28_sttb_p64(ctx, 0, p) + w28_sttb_p64(ctx, 8, n) in
  iterate(module_key_step, n, 1469598103934665603 + (_0 & 0), ctx);

effect(openat, read, close, mmap)
/// Surface-to-TIR bridge internal helper: load mod file.
fn load_mod_file(m:int, path_p:int, path_l:int) -> int =
  let h = module_key(m, path_p, path_l) in
  let exist = find_mod(m, h) in
  (exist >= 0) ? exist : (
    let n = p2_g(m, 8) in
    (n >= 64) ? (let _e = p2_err(m, 10) in (0 - 1)) : (
      let fd = sys_openat(0 - 100, path_p, 655360, 0) in
      (fd < 0) ? (let _e = p2_err(m, 10) in (0 - 1)) : (
        let rlen = sys_read(fd, m + o_tmp_rd(), 262140) in
        let _c = sys_close(fd) in
        (rlen < 0) ? (let _e = p2_err(m, 10) in (0 - 1)) : (
          let mc = p2_g(m, 16) in
          (mc + path_l + 2 + rlen + 2 >= 1048500) ? (let _e = p2_err(m, 10) in (0 - 1)) : (
            let poff = mc in
            let _1 = sttb_copy_n(m + o_mpool() + poff, 0, path_p, 0, path_l) in
            let _2 = w28_sttb_sb(m + o_mpool(), poff + path_l, 0) in
            let soff = poff + path_l + 1 in
            let _3 = sttb_copy_n(m + o_mpool() + soff, 0, m + o_tmp_rd(), 0, rlen) in
            let _4 = w28_sttb_sb(m + o_mpool(), soff + rlen, 0) in
            let _5 = p2_s(m, 16, soff + rlen + 1) in
            let _6 = compute_dir(m, m + o_mpool() + poff, path_l) in
            let md = m + o_mods() + n * 64 in
            let _7 = w28_sttb_p64(md, 0, h) + w28_sttb_p64(md, 8, poff) + w28_sttb_p64(md, 16, path_l) + w28_sttb_p64(md, 24, 0) +
                     w28_sttb_p64(md, 32, soff) + w28_sttb_p64(md, 40, rlen) + w28_sttb_p64(md, 48, p2_g(m, 392)) + w28_sttb_p64(md, 56, p2_g(m, 400)) in
            let _8 = p2_s(m, 8, n + 1) in
            n + ((_c + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8) & 0)
          )
        )
      )
    )
  );

// Pass 1/2 lexer on arbitrary buffer (base in +136, pos in +88, end in +96)
effect(mmap)
/// Pass-2 lowering helper: skip line s.
fn p2_skip_line_s(st:int, _i:int, m:int) -> int =
  let p = p2_g(m, 88) in
  let e = p2_g(m, 96) in
  (st != 0 || p >= e) ? 1 :
  (w28_sttb_ub(p2_g(m, 136), p) == 10) ? (let _0 = p2_s(m, 88, p + 1) in 1 + _0) :
  (let _0 = p2_s(m, 88, p + 1) in 0 + _0);

effect(mmap)
/// Pass-2 lowering helper: skip ws s.
fn p2_skip_ws_s(st:int, _i:int, m:int) -> int =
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

effect(mmap)
/// Pass-2 lowering helper: skip ws.
fn p2_skip_ws(m:int) -> int = iterate(p2_skip_ws_s, 4096, 0, m) & 0;

effect(mmap)
/// Pass-2 lowering helper: peek.
fn p2_peek(m:int) -> int =
  let _0 = p2_skip_ws(m) in
  let p = p2_g(m, 88) in
  (p >= p2_g(m, 96)) ? 0 : w28_sttb_ub(p2_g(m, 136), p + (_0 & 0));

effect(mmap)
/// Pass-2 lowering helper: read id s.
fn p2_read_id_s(st:int, _i:int, m:int) -> int =
  let p = p2_g(m, 88) in
  (st != 0 || p >= p2_g(m, 96) || w28_sttb_is_id(w28_sttb_ub(p2_g(m, 136), p)) == 0) ? 1 :
  (let _0 = p2_s(m, 88, p + 1) in 0 + _0);

effect(mmap)
/// Pass-2 lowering helper: read id.
fn p2_read_id(m:int) -> int =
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

effect(mmap)
/// Surface-to-TIR bridge internal helper: read qstr s.
fn read_qstr_s(st:int, _i:int, m:int) -> int =
  let p = p2_g(m, 88) in
  (st != 0 || p >= p2_g(m, 96)) ? 1 :
  (w28_sttb_ub(p2_g(m, 136), p) == 34) ? 1 :
  (let _0 = p2_s(m, 88, p + 1) in 0 + _0);

effect(mmap)
/// Surface-to-TIR bridge internal helper: istk push.
fn istk_push(m:int, mi:int) -> int =
  let md = m + o_mods() + mi * 64 in
  let st = buf_u64(md, 24) in
  (st == 1) ? p2_err(m, 34) :
  (st == 2) ? 0 : (
    let sp = p2_g(m, 32) in
    (sp >= 16) ? p2_err(m, 34) : (
      let fr = m + o_istk() + sp * 64 in
      let _0 = w28_sttb_p64(md, 24, 1) in
      let _1 = w28_sttb_p64(fr, 0, mi) + w28_sttb_p64(fr, 8, 0) in
      let _2 = p2_s(m, 32, sp + 1) in
      (_0 + _1 + _2) & 0
    )
  );

effect(mmap)
/// Surface-to-TIR bridge internal helper: join rel path.
fn join_rel_path(m:int, mi:int, rel_p:int, rel_l:int) -> int =
  let md = m + o_mods() + mi * 64 in
  let doff = buf_u64(md, 48) in
  let dlen = buf_u64(md, 56) in
  let dst = m + o_p2str() in
  (rel_l > 0 && w28_sttb_ub(rel_p, 0) == 47) ? (
    let _0 = sttb_copy_n(dst, 0, rel_p, 0, rel_l) + w28_sttb_sb(dst, rel_l, 0) in
    rel_l + (_0 & 0)
  ) :
  (dlen == 0) ? (
    let _0 = sttb_copy_n(dst, 0, rel_p, 0, rel_l) + w28_sttb_sb(dst, rel_l, 0) in
    rel_l + (_0 & 0)
  ) : (
    let _0 = sttb_copy_n(dst, 0, m + o_mpool() + doff, 0, dlen) in
    let _1 = w28_sttb_sb(dst, dlen, 47) in
    let _2 = sttb_copy_n(dst + dlen + 1, 0, rel_p, 0, rel_l) in
    let _3 = w28_sttb_sb(dst, dlen + 1 + rel_l, 0) in
    (dlen + 1 + rel_l) + ((_0 + _1 + _2 + _3) & 0)
  );

effect(openat, read, close, mmap)
/// Surface-to-TIR bridge internal helper: resolve imports step.
fn resolve_imports_step(done:int, _i:int, m:int) -> int =
  let sp = p2_g(m, 32) in
  (done != 0 || p2_g(m, 0) != 0 || sp <= 0) ? 1 : (
    let fr = m + o_istk() + (sp - 1) * 64 in
    let mi = buf_u64(fr, 0) in
    let pos = buf_u64(fr, 8) in
    let md = m + o_mods() + mi * 64 in
    let soff = buf_u64(md, 32) in
    let slen = buf_u64(md, 40) in
    let _0 = p2_s(m, 136, m + o_mpool() + soff) + p2_s(m, 88, pos) + p2_s(m, 96, slen) in
    let _w = p2_skip_ws(m) in
    let p_after_ws = p2_g(m, 88) in
    let id_len = p2_read_id(m) in
    let is_imp = (id_len == 6 && is_kw_import(m + o_mpool() + soff + p2_g(m, 104), id_len) != 0) ? 1 : 0 in
    (is_imp != 0) ? (
      let c = p2_peek(m) in
      (c != 34) ? (let _e = p2_err(m, 32) in 1) : (
        let qs = p2_g(m, 88) + 1 in
        let _1 = p2_s(m, 88, qs) in
        let _2 = iterate(read_qstr_s, 1024, _1 & 0, m) in
        let qe = p2_g(m, 88) in
        (qe >= slen || w28_sttb_ub(m + o_mpool() + soff, qe) != 34) ? (let _e = p2_err(m, 32) in 1) : (
          let _3 = p2_s(m, 88, qe + 1) in
          let sc = p2_peek(m) in
          let _4 = (sc == 59) ? p2_s(m, 88, p2_g(m, 88) + 1) : 0 in
          let _5 = w28_sttb_p64(fr, 8, p2_g(m, 88)) in
          let jlen = join_rel_path(m, mi, m + o_mpool() + soff + qs, qe - qs) in
          let dmi = load_mod_file(m, m + o_p2str(), jlen) in
          (dmi < 0 || p2_g(m, 0) != 0) ? 1 : (
            let _6 = istk_push(m, dmi) in
            0 + ((_0 + _w + _1 + _2 + _3 + _4 + _5 + _6) & 0)
          )
        )
      )
    ) : (
      let start = p2_g(m, 24) in
      let body_len = slen - p_after_ws in
      let span = m + o_mod_spans() + mi * 16 in
      let _ms = w28_sttb_p64(span, 0, start) + w28_sttb_p64(span, 8, start + body_len) in
      let _1 = mrg_slice(m, m + o_mpool() + soff + p_after_ws + (_ms & 0), body_len) in
      let _2 = mrg_b(m, 10) in
      let _3 = w28_sttb_p64(md, 24, 2) + p2_s(m, 32, sp - 1) in
      0 + ((_0 + _w + _ms + _1 + _2 + _3) & 0)
    )
  );

effect(openat, read, close, mmap)
/// Surface-to-TIR bridge internal helper: resolve imports.
fn resolve_imports(m:int, root_path:int) -> int =
  let _0 = w28_sttb_zero_mem(m, m + o_p2st(), 640) in
  let rlen = sttb_cstr_len(root_path, 4096) in
  (rlen <= 0) ? 10 : (
    let rmi = load_mod_file(m, root_path, rlen) in
    (rmi < 0 || p2_g(m, 0) != 0) ? (p2_g(m, 0) != 0 ? p2_g(m, 0) : 10) : (
      let _1 = istk_push(m, rmi) in
      let _2 = iterate(resolve_imports_step, 512, (_0 + _1) & 0, m) in
      p2_g(m, 0)
    )
  );

// === Pass 2: Function Registry, Type Tracking & Call-Frame Expansion ===
// Type codes: 1=int/i64, 2=ptr/slice, 3=f32, 4..131=nominal enum declaration.
// Deferred signature references encode a merged source span as offset*65536+len+256.
// The declaration registry is complete before deferred references are resolved.

effect(mmap)
/// Surface parser helper: type code.
fn parse_type_code(p:int, l:int) -> int =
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

/// Validate every helper signature, including unused helpers.
effect(mmap) fn p2_resolve_signature_s(done:int, i:int, m:int) -> int =
  (done != 0 || p2_g(m, 0) != 0) ? 1 : (
    let fe = m + o_fns() + i * 576 in
    let ty = p2_resolve_type(m, buf_u64(fe, 16)) in
    (ty == 0) ? (let bad = p2_err(m, 32) in 1) :
    // Plain pointer returns remain unsupported. A slice result is a proven
    // choice of caller-owned formal aliases, never a forged or fresh pointer.
    (ty == 2 && buf_u64(fe, 560) <= 0) ? (let bad = p2_err(m, 36) in 1) : (
      let c = (ty >= 4) ? p2_check_nominal_return(m, fe, ty) :
              (ty == 2) ? p2_check_borrowed_slice(m, i, buf_u64(fe, 560)) : 0 in
      let a = p2_s(m, 184, i) + w28_sttb_p64(fe, 16, ty) in
      iterate(p2_resolve_param_s, buf_u64(fe, 8), (a + c) & 0, m) & 0
    )
  );

effect(mmap)
/// Search helper: fn s.
fn find_fn_s(res:int, i:int, m:int) -> int =
  (res >= 0 || i >= p2_g(m, 40)) ? res : (
    (buf_u64(m + o_fns() + i * 576, 0) == p2_g(m, 144)) ? i : res
  );

effect(mmap)
/// Search helper: fn.
fn find_fn(m:int, h:int) -> int =
  let _0 = p2_s(m, 144, h) in
  iterate(find_fn_s, p2_g(m, 40), (0 - 1) + (_0 & 0), m);

effect(mmap)
/// Table append helper: vty.
fn add_vty(m:int, cid:int, h:int, ty:int) -> int =
  let n = p2_g(m, 48) in
  (n >= 256) ? 0 : (
    let e = m + o_vty() + n * 32 in
    let _0 = w28_sttb_p64(e, 0, cid) + w28_sttb_p64(e, 8, h) + w28_sttb_p64(e, 16, ty) + w28_sttb_p64(e, 24, 1) in
    (p2_s(m, 48, n + 1) + _0) & 0
  );

effect(mmap)
/// Search helper: vty s.
fn find_vty_s(res:int, i:int, m:int) -> int =
  (res > 0 || i >= p2_g(m, 48)) ? res : (
    let e = m + o_vty() + i * 32 in
    (buf_u64(e, 0) == p2_g(m, 152) && buf_u64(e, 8) == p2_g(m, 144)) ? buf_u64(e, 16) : res
  );

effect(mmap)
/// Search helper: vty.
fn find_vty(m:int, cid:int, h:int) -> int =
  let _0 = p2_s(m, 152, cid) + p2_s(m, 144, h) in
  let r = iterate(find_vty_s, p2_g(m, 48), 0 + (_0 & 0), m) in
  (r > 0) ? r : 0;

effect(mmap)
/// Table append helper: loc.
fn add_loc(m:int, cid:int, h:int) -> int =
  let n = p2_g(m, 56) in
  (n >= 256) ? 0 : (
    let e = m + o_loc() + n * 32 in
    let _0 = w28_sttb_p64(e, 0, cid) + w28_sttb_p64(e, 8, h) + w28_sttb_p64(e, 16, 1) in
    (p2_s(m, 56, n + 1) + _0) & 0
  );

effect(mmap)
/// Predicate helper checking loc s.
fn is_loc_s(res:int, i:int, m:int) -> int =
  (res != 0 || i >= p2_g(m, 56)) ? res : (
    let e = m + o_loc() + i * 32 in
    (buf_u64(e, 0) == p2_g(m, 152) && buf_u64(e, 8) == p2_g(m, 144)) ? 1 : res
  );

effect(mmap)
/// Predicate helper checking loc.
fn is_loc(m:int, cid:int, h:int) -> int =
  let _0 = p2_s(m, 152, cid) + p2_s(m, 144, h) in
  iterate(is_loc_s, p2_g(m, 56), 0 + (_0 & 0), m);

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

effect(mmap)
/// Surface-to-TIR bridge internal helper: skip braces s.
fn skip_braces_s(done:int, _i:int, m:int) -> int =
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

effect(mmap)
/// Pass-2 lowering helper: read int s.
fn p2_read_int_s(st:int, _i:int, m:int) -> int =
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

effect(mmap)
/// Pass-2 lowering helper: parse fn params s.
fn p2_parse_fn_params_s(done:int, _i:int, m:int) -> int =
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

effect(mmap)
/// Locate the module containing a merged-source byte offset for diagnostics.
fn p2_find_module_span_s(found:int, i:int, m:int) -> int =
  found >= 0 ? found : (
    let span = m + o_mod_spans() + i * 16 in
    let pos = p2_g(m, 144) in
    (pos >= buf_u64(span, 0) && pos < buf_u64(span, 8)) ? i : found
  );

effect(mmap, write)
/// Write the original module path corresponding to a merged declaration offset.
fn p2_write_module_path(m:int, pos:int) -> int =
  let _0 = p2_s(m, 144, pos) in
  let i = iterate(p2_find_module_span_s, p2_g(m, 8), (0 - 1) + (_0 & 0), m) in
  i < 0 ? sys_write(2, "<unknown-module>", 16) : (
    let md = m + o_mods() + i * 64 in
    sys_write(2, m + o_mpool() + buf_u64(md, 8), buf_u64(md, 16))
  );

effect(mmap, write)
/// Reject duplicate flat-namespace function definitions before call expansion.
fn p2_duplicate_fn(m:int, prev:int, pos:int, len:int) -> int =
  let _e = p2_err(m, 32) in
  let _a = sys_write(2, "GS_SURFACE_TO_TIR=FAIL code=E_DUPLICATE_FUNCTION name=", 54) in
  let _b = sys_write(2, p2_g(m, 136) + pos + (_a & 0), len) in
  let _c = sys_write(2, " first=", 7) + p2_write_module_path(m, prev) in
  let _d = sys_write(2, " second=", 8) + p2_write_module_path(m, pos) in
  let _n = sys_write(2, "\n", 1) in
  1 + ((_e + _a + _b + _c + _d + _n) & 0);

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
    let _ob = (p2_peek(m) == 123) ? p2_s(m, 88, p2_g(m, 88) + 1) : p2_err(m, 32) in
    let boff = p2_g(m, 88) in
    let _sb0 = p2_s(m, 280, 1) in
    let _sb1 = iterate(skip_braces_s, 65536, _sb0 & 0, m) in
    let bend = p2_g(m, 88) in
    let _cb = (bend < p2_g(m, 96) && w28_sttb_ub(b, bend) == 125) ? p2_s(m, 88, bend + 1) : p2_err(m, 32) in
    (is_main != 0) ? (
      let _m = p2_s(m, 256, 1) + p2_s(m, 264, boff) + p2_s(m, 272, bend - boff) in
      (_ln + _0 + _pr + _a1 + _rt + rv + _ob + _sb1 + _cb + _m) & 0
    ) : (
      let _f = w28_sttb_p64(fe, 8, n_par) + w28_sttb_p64(fe, 16, rty) + w28_sttb_p64(fe, 24, boff) + w28_sttb_p64(fe, 32, bend - boff) +
               w28_sttb_p64(fe, 560, rsl) + w28_sttb_p64(fe, 568, 0) + p2_s(m, 40, fi + 1) in
      (_ln + _0 + _pr + _a1 + _rt + _ob + _sb1 + _cb + _f) & 0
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

effect(mmap)
/// TIR emitter helper: hyg id.
fn emit_hyg_id(m:int, cid:int, ptr:int, len:int) -> int =
  let h = w28_sttb_hash_slice(m, ptr, len) in
  (cid > 0 && is_loc(m, cid, h) != 0) ? (
    src_b2(m, 95, 102) + src_i64(m, cid) + src_b(m, 95) + src_slice(m, ptr, len)
  ) : src_slice(m, ptr, len);

effect(mmap)
/// Pass-2 lowering helper: read arg s.
fn p2_read_arg_s(done:int, _i:int, m:int) -> int =
  let p = p2_g(m, 88) in
  let e = p2_g(m, 96) in
  let b = p2_g(m, 136) in
  (done != 0 || p >= e) ? 1 : (
    let c = w28_sttb_ub(b, p) in
    let d = p2_g(m, 280) in
    (c == 34) ? p2_skip_string(m) :
    (d == 0 && (c == 44 || c == 41)) ? 1 :
    (c == 40 || c == 91) ? (let _0 = p2_s(m, 280, d + 1) + p2_s(m, 88, p + 1) in 0 + _0) :
    (c == 41 || c == 93) ? (let _0 = p2_s(m, 280, d - 1) + p2_s(m, 88, p + 1) in 0 + _0) :
    (let _0 = p2_s(m, 88, p + 1) in 0 + _0)
  );

effect(mmap)
/// Surface-to-TIR bridge internal helper: infer arg type.
fn infer_arg_type(m:int, cid:int, ptr:int, len:int) -> int =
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
        let vt = find_vty(m, cid, w28_sttb_hash_slice(m, ip, idl)) in
        (vt > 0) ? vt : 1
      ) : 1
    )
  ) in
  let _1 = p2_s(m, 136, save_b) + p2_s(m, 88, save_p) + p2_s(m, 96, save_e) in
  ty + ((_0 + _1) & 0);

effect(mmap)
/// TIR emitter helper: rewritten span s.
fn emit_rewritten_span_s(done:int, _i:int, m:int) -> int =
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
      let prev_dot = (p > 0 && w28_sttb_ub(b, p - 1) == 46) ? 1 : 0 in
      let idl = p2_read_id(m) in
      let ioff = p2_g(m, 104) in
      let next_dot = (p2_g(m, 88) < e && w28_sttb_ub(b, p2_g(m, 88)) == 46) ? 1 : 0 in
      let _0 = (prev_dot != 0 || next_dot != 0) ? src_slice(m, b + ioff, idl) :
               emit_hyg_id(m, p2_g(m, 200), b + ioff, idl) in
      0 + (_0 & 0)
    ) : (
      let _0 = src_b(m, c) + p2_s(m, 88, p + 1) in
      0 + (_0 & 0)
    )
  );

effect(mmap)
/// TIR emitter helper: rewritten span.
fn emit_rewritten_span(m:int, cid:int, ptr:int, len:int) -> int =
  let w28_sttb_sb = p2_g(m, 136) in let sp = p2_g(m, 88) in let se = p2_g(m, 96) in let sc = p2_g(m, 200) in
  let _0 = p2_s(m, 136, ptr) + p2_s(m, 88, 0) + p2_s(m, 96, len) + p2_s(m, 200, cid) in
  let _1 = iterate(emit_rewritten_span_s, 4096, _0 & 0, m) in
  let _2 = p2_s(m, 136, w28_sttb_sb) + p2_s(m, 88, sp) + p2_s(m, 96, se) + p2_s(m, 200, sc) in
  (_1 + _2) & 0;

effect(mmap)
/// Line buffer helper: b.
fn lbuf_b(m:int, sp:int, ch:int) -> int =
  let len = p2_g(m, 448) in
  (len >= 4090) ? p2_err(m, 10) :
  (w28_sttb_sb(m + o_lbuf() + sp * 4096, len, ch) + p2_s(m, 448, len + 1)) & 0;

effect(mmap)
/// Line buffer helper: slice.
fn lbuf_slice(m:int, sp:int, ptr:int, len:int) -> int =
  let cur = p2_g(m, 448) in
  (len <= 0) ? 0 :
  (cur + len >= 4090) ? p2_err(m, 10) :
  (sttb_copy_n(m + o_lbuf() + sp * 4096 + cur, 0, ptr, 0, len) + p2_s(m, 448, cur + len)) & 0;

effect(mmap)
/// Line buffer helper: fmt rev.
fn lbuf_fmt_rev(st:int, i:int, m:int) -> int =
  let cnt = p2_g(m, 488) in
  let sp = p2_g(m, 80) in
  (i >= cnt) ? st : (
    lbuf_b(m, sp, w28_sttb_ub(m + o_p2st() + 512, cnt - 1 - i)) + st
  );

effect(mmap)
/// Line buffer helper: i64.
fn lbuf_i64(m:int, sp:int, val:int) -> int =
  let _0 = p2_s(m, 480, val) + p2_s(m, 488, 0) in
  let _1 = iterate(p2_fmt_step, 24, _0 & 0, m) in
  iterate(lbuf_fmt_rev, p2_g(m, 488), (_1 + (sp & 0)) & 0, m) & 0;

effect(mmap)
/// Line buffer helper: hyg id.
fn lbuf_hyg_id(m:int, sp:int, cid:int, ptr:int, len:int) -> int =
  let h = w28_sttb_hash_slice(m, ptr, len) in
  (cid > 0 && is_loc(m, cid, h) != 0) ? (
    lbuf_b(m, sp, 95) + lbuf_b(m, sp, 102) + lbuf_i64(m, sp, cid) + lbuf_b(m, sp, 95) + lbuf_slice(m, sp, ptr, len)
  ) : lbuf_slice(m, sp, ptr, len);

effect(mmap)
/// Surface parser helper: call args s.
fn parse_call_args_s(done:int, _i:int, m:int) -> int =
  (done != 0 || p2_g(m, 0) != 0) ? 1 : (
    let c = p2_peek(m) in
    (c == 41) ? (let _0 = p2_s(m, 88, p2_g(m, 88) + 1) in 1 + _0) : (
      let ai = p2_g(m, 240) in
      (ai >= 16) ? (let _e = p2_err(m, 35) in 1) : (
        let a_start = p2_g(m, 88) in
        let _0 = p2_s(m, 280, 0) in
        let _1 = iterate(p2_read_arg_s, 4096, _0 & 0, m) in
        let a_end = p2_g(m, 88) in
        let _2 = w28_sttb_p64(m + o_call_ao(), ai * 8, a_start) + w28_sttb_p64(m + o_call_al(), ai * 8, a_end - a_start) in
        let _3 = p2_s(m, 240, ai + 1) in
        let nc = (a_end < p2_g(m, 96)) ? w28_sttb_ub(p2_g(m, 136), a_end) : 0 in
        (nc == 44) ? (0 + ((_1 + _2 + _3 + p2_s(m, 88, a_end + 1)) & 0)) :
        (nc == 41) ? (1 + ((_1 + _2 + _3 + p2_s(m, 88, a_end + 1)) & 0)) :
        (let _e = p2_err(m, 32) in 1)
      )
    )
  );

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
  let ph = buf_u64(fe, 40 + i * 8) in
  let _reg = add_loc(m, cid, ph) + add_vty(m, cid, ph, pty) in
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
    let aty = infer_arg_type(m, caller_cid, b + ao, al) in
    let pty = buf_u64(fe, 168 + i * 8) in
    ((aty != pty && !(pty >= 4 && aty == 1)) ||
     (buf_u64(fe, 16) == 2 && (buf_u64(fe, 568) & (1 << i)) != 0 &&
      p2_borrow_arg_is_name(m, b + ao, al) == 0)) ? (let _e = p2_err(m, 36) in 1) : (
      let _d = p2_emit_param_decl(m, fi, i, new_cid) in
      let _2 = src_b3(m + (_d & 0), 32, 61, 32) + emit_rewritten_span(m, caller_cid, b + ao, al) + src_b2(m, 59, 10) in
      0 + ((_d + _2) & 0)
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
            w28_sttb_p64(m + o_cstk() + (sp + 1) * 64, 40, 0) +
            w28_sttb_p64(m + o_cstk() + (sp + 1) * 64, 48, rty) +
            w28_sttb_p64(m + o_cstk() + (sp + 1) * 64, 56, 0) in
  (_r0 + _d0 + _lb + _sv + _ac) & 0;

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

effect(mmap)
/// Surface-to-TIR bridge internal helper: flush lbuf.
fn flush_lbuf(m:int, sp:int) -> int =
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

/// Recognize a literal-arm match token in an inlined return expression.
effect(mmap) fn p2_match_return_start(m:int, p:int, l:int) -> int =
  (l != 5 || w28_sttb_ub(p, 0) != 109 || w28_sttb_ub(p, 1) != 97 ||
   w28_sttb_ub(p, 2) != 116 || w28_sttb_ub(p, 3) != 99 || w28_sttb_ub(p, 4) != 104) ? 0 : (
    let saved = p2_g(m, 88) in
    let c = p2_peek(m) in
    let r = p2_s(m, 88, saved) in
    bslice_is_alpha_us(c) + (r & 0)
  );

effect(mmap)
/// Macro/expression expansion helper: id tok.
fn expand_id_tok(m:int, sp:int, cid:int) -> int =
  let p = p2_g(m, 88) in
  let b = p2_g(m, 136) in
  let prev_dot = (p > 0 && w28_sttb_ub(b, p - 1) == 46) ? 1 : 0 in
  let idl = p2_read_id(m) in
  let ioff = p2_g(m, 104) in
  let ip = b + ioff in
  let next_dot = (p2_g(m, 88) < p2_g(m, 96) && w28_sttb_ub(b, p2_g(m, 88)) == 46) ? 1 : 0 in
  let next_c = (p2_g(m, 88) < p2_g(m, 96)) ? w28_sttb_ub(b, p2_g(m, 88)) : 0 in
  let fi = (prev_dot == 0 && next_dot == 0 && next_c == 40 && is_kw_borrow_if(ip, idl) == 0) ? find_fn(m, w28_sttb_hash_slice(m, ip, idl)) : (0 - 1) in
  (fi >= 0) ? (
    let _0 = p2_s(m, 88, p2_g(m, 88) + 1) + p2_s(m, 240, 0) + p2_s(m, 184, fi) in
    let _1 = iterate(parse_call_args_s, 20, _0 & 0, m) in
    (p2_g(m, 0) != 0) ? 1 : push_call_frame(m, fi, cid)
  ) :
  (prev_dot == 0 && next_dot == 0 && is_kw_let(ip, idl) != 0 && p2_g(m, 448) == 0) ? (
    let save_p = p2_g(m, 88) in
    let _ln = p2_read_id(m) in
    let voff = p2_g(m, 104) in let vlen = p2_g(m, 112) in
    let _cl = (p2_peek(m) == 58) ? p2_s(m, 88, p2_g(m, 88) + 1) : 0 in
    let _lt = p2_read_id(m) in
    let tp = b + p2_g(m, 104) in let tl = p2_g(m, 112) in
    let primitive = parse_type_code(tp, tl) in
    let nominal = (primitive == 0) ? p2_enum_type(m, tp, tl) : primitive in
    let vty = (nominal == 0) ? 1 : nominal in
    let vh = w28_sttb_hash_slice(m, b + voff, vlen) in
    let _reg = add_vty(m, cid, vh, vty) + ((cid > 0) ? add_loc(m, cid, vh) : 0) in
    let _rs = p2_s(m, 88, save_p) in
    let _lb = lbuf_slice(m, sp, ip, idl) in
    0 + ((_ln + _cl + _lt + _reg + _rs + _lb) & 0)
  ) :
  (prev_dot == 0 && next_dot == 0 && is_kw_for(ip, idl) != 0 && p2_g(m, 448) == 0) ? (
    let save_p = p2_g(m, 88) in
    let _ln = p2_read_id(m) in
    let voff = p2_g(m, 104) in let vlen = p2_g(m, 112) in
    let _reg = (cid > 0 && vlen > 0) ? add_loc(m, cid, w28_sttb_hash_slice(m, b + voff, vlen)) : 0 in
    let _rs = p2_s(m, 88, save_p) in
    let _lb = lbuf_slice(m, sp, ip, idl) in
    0 + ((_ln + _reg + _rs + _lb) & 0)
  ) :
  (prev_dot == 0 && next_dot == 0 && cid > 0 && is_kw_return(ip, idl) != 0 && p2_g(m, 448) == 0) ? (
    w28_sttb_p64(m + o_cstk() + sp * 64, 40, 1) & 0
  ) :
  // Call-frame slot 56: 0 outside match, 1 waiting for '{', >=2 brace depth + 1.
  (cid > 0 && buf_u64(m + o_cstk() + sp * 64, 40) != 0 &&
   buf_u64(m + o_cstk() + sp * 64, 56) == 0 && prev_dot == 0 && next_dot == 0 &&
   p2_match_return_start(m, ip, idl) != 0) ? (
    (w28_sttb_p64(m + o_cstk() + sp * 64, 56, 1) + lbuf_slice(m, sp, ip, idl)) & 0
  ) :
  // Literal-arm pattern names are enum members, not hygienically renamed locals.
  (buf_u64(m + o_cstk() + sp * 64, 56) >= 2 || prev_dot != 0 || next_dot != 0) ?
    (lbuf_slice(m, sp, ip, idl) & 0) :
  (lbuf_hyg_id(m, sp, cid, ip, idl) & 0);

effect(mmap)
/// Surface-to-TIR bridge internal helper: pop call frame.
fn pop_call_frame(m:int, sp:int) -> int =
  let _fl = flush_lbuf(m, sp) in
  let _done = (buf_u64(m + o_cstk() + sp * 64, 48) == 2) ? p2_finish_borrow(m, sp) : 0 in
  let psp = sp - 1 in
  let cf = m + o_cstk() + psp * 64 in
  let _rs = p2_s(m, 80, psp) + p2_s(m, 200, buf_u64(cf, 0)) +
            p2_s(m, 88, buf_u64(cf, 8)) + p2_s(m, 96, buf_u64(cf, 16)) +
            p2_s(m, 448, buf_u64(cf, 24)) + p2_s(m, 248, buf_u64(cf, 32)) in
  (_fl + _done + _rs) & 0;

effect(mmap)
/// Macro/expression expansion helper: body step.
fn expand_body_step(done:int, _i:int, m:int) -> int =
  (done != 0 || p2_g(m, 0) != 0) ? 1 : (
    let sp = p2_g(m, 80) in
    let cid = p2_g(m, 200) in
    let cf = m + o_cstk() + sp * 64 in
    let ms = buf_u64(cf, 56) in
    let p = p2_g(m, 88) in
    let e = p2_g(m, 96) in
    (p >= e) ? (
      (ms != 0) ? (let er = p2_err(m, 32) in 1) :
      (sp == 0) ? (let _fl = flush_lbuf(m, 0) in 1 + (_fl & 0)) : (pop_call_frame(m, sp) & 0)
    ) : (
      let b = p2_g(m, 136) in
      let c = w28_sttb_ub(b, p) in
      (c == 34) ? (
        let q = p2_skip_string(m) in
        (q != 0) ? 1 : (lbuf_slice(m, sp, b + p, p2_g(m, 88) - p) & 0)
      ) :
      (c == 47 && p + 1 < e && w28_sttb_ub(b, p + 1) == 47) ? (
        let _0 = p2_s(m, 88, p + 2) in
        let _1 = iterate(p2_skip_line_s, 4096, _0 & 0, m) in
        0 + (_1 & 0)
      ) :
      (bslice_is_ws(c) != 0 && p2_g(m, 448) == 0) ? (
        p2_s(m, 88, p + 1) & 0
      ) :
      (bslice_is_alpha_us(c) != 0) ? expand_id_tok(m, sp, cid) :
      (c == 59 && ms != 0) ? (let er = p2_err(m, 32) in 1) :
      (c == 59) ? (
        let _0 = p2_s(m, 88, p + 1) in
        let is_ret = buf_u64(m + o_cstk() + sp * 64, 40) in
        (is_ret != 0 && cid > 0) ? (
          let _1 = w28_sttb_p64(m + o_cstk() + sp * 64, 40, 0) in
          let _2 = flush_callee_return(m, sp, cid) in
          0 + ((_0 + _1 + _2) & 0)
        ) : (
          let _1 = lbuf_b(m, sp, 59) + lbuf_b(m, sp, 10) + flush_lbuf(m, sp) in
          0 + ((_0 + _1) & 0)
        )
      ) :
      (c == 123 || c == 125) ? (
        let _0 = p2_s(m, 88, p + 1) in
        (ms != 0) ? (
          // Unlike statement braces, match braces belong in the return expression.
          let ns = (c == 123) ? ms + 1 : (ms == 2) ? 0 : (ms > 2) ? ms - 1 : (0 - 1) in
          (ns < 0) ? (let er = p2_err(m, 32) in 1) :
          (w28_sttb_p64(cf, 56, ns) + lbuf_b(m, sp, c) + _0) & 0
        ) : (
          let _1 = lbuf_b(m, sp, c) + lbuf_b(m, sp, 10) + flush_lbuf(m, sp) in
          0 + ((_0 + _1) & 0)
        )
      ) : (
        let _0 = p2_s(m, 88, p + 1) + lbuf_b(m, sp, c) in
        0 + (_0 & 0)
      )
    )
  );

/// Reset per-root expansion state without disturbing the declaration registry.
effect(mmap) fn p2_reset_expansion(m:int, prefix:int) -> int =
  (p2_s(m, 64, prefix) + p2_s(m, 72, 1) + p2_s(m, 80, 0) + p2_s(m, 200, 0) +
   p2_s(m, 48, 0) + p2_s(m, 56, 0) + p2_s(m, 448, 0) + p2_s(m, 248, 0) +
   w28_sttb_p64(m + o_cstk(), 40, 0) + w28_sttb_p64(m + o_cstk(), 48, 0) +
   w28_sttb_p64(m + o_cstk(), 56, 0)) & 0;

/// Append the ordinary synthetic root header to the collected type prelude.
effect(mmap) fn p2_root_header(m:int) -> int =
  (src_b4(m, 102, 110, 32, 109) + src_b4(m, 97, 105, 110, 40) + src_b4(m, 41, 32, 45, 62) + src_b4(m, 32, 105, 110, 116) + src_b3(m, 32, 123, 10)) & 0;

/// Expand to an exact root boundary; a partial frame cannot be validated.
effect(mmap) fn p2_expand_complete(m:int) -> int =
  let done = iterate(expand_body_step, 65536, 0, m) in
  (p2_g(m, 0) != 0) ? p2_g(m, 0) :
  (done == 0 || p2_g(m, 80) != 0 || p2_g(m, 88) != p2_g(m, 96)) ?
    (let bad = p2_err(m, 32) in 32 + (bad & 0)) : 0;

/// Collect the entire flat declaration registry and type prelude before checking bodies.
effect(mmap, write) fn p2_collect_declarations(m:int) -> int =
  let mlen = p2_g(m, 24) in
  let a = p2_s(m, 136, m + o_merged()) + p2_s(m, 88, 0) + p2_s(m, 96, mlen) +
          p2_reset_expansion(m, 0) + p2_s(m, 40, 0) + p2_s(m, 256, 0) + p2_s(m, 320, 0) in
  let done = iterate(p2_collect_top_s, 256, a & 0, m) in
  (p2_g(m, 0) != 0) ? p2_g(m, 0) :
  (done == 0 || p2_g(m, 88) != mlen || p2_g(m, 256) == 0) ? 32 : (
    let sig = iterate(p2_resolve_signature_s, p2_g(m, 40), 0, m) in
    p2_g(m, 0) + (sig & 0)
  );

/// Expand the real root after the independent declaration proof succeeds.
effect(mmap) fn p2_expand_main(m:int, prefix:int) -> int =
  let reset = p2_reset_expansion(m, prefix) in
  let a = p2_root_header(m + (reset & 0)) in
  let p = p2_s(m, 88, p2_g(m, 264)) + p2_s(m, 96, p2_g(m, 264) + p2_g(m, 272)) in
  let rc = p2_expand_complete(m + ((a + p) & 0)) in
  (rc != 0) ? rc : (
    let tail = src_b2(m, 125, 10) in
    p2_g(m, 0) + (tail & 0)
  );

// === Phase 6F: Safe Post-Lowering TIR Optimizer (Unreachable DCE, Copy-Prop, Pure-Temp DCE) ===
// Operates on emitted TIR in m + o_out() (length st_g(m, 16)) when o_opt_no() == 0.
// Strictly preserves:
//   - all slice_get / slice_set bounds checks and OOB_TRAP semantics
//   - all get / set / arena / control-flow statements
//   - exact bit-for-bit IEEE-754 f32 parity across x86_64, AArch64, WASM32
/// Return arena offset pointer for opt buf.
fn o_opt_buf() -> int = 2916352;  // 512 KiB temp copy of TIR
/// Return arena offset pointer for opt ln.
fn o_opt_ln()  -> int = 3440640;  // 2048 * 32B: [off, len, dead, 0]
/// Return arena offset pointer for opt st.
fn o_opt_st()  -> int = 3506176;  // state header
/// Return arena offset pointer for opt cp.
fn o_opt_cp()  -> int = 3506688;  // 256 * 32B: [dst_off, dst_len, src_off, src_len]

/// TIR optimizer pass helper: g.
effect(mmap) fn op_g(m:int, o:int) -> int = buf_u64(m + o_opt_st(), o);
/// TIR optimizer pass helper: s.
effect(mmap) fn op_s(m:int, o:int, v:int) -> int = w28_sttb_p64(m + o_opt_st(), o, v);

/// TIR optimizer pass helper: is id c.
fn op_is_id_c(c:int) -> int =
  ((c >= 65 && c <= 90) || (c >= 97 && c <= 122) || (c >= 48 && c <= 57) || c == 95) ? 1 : 0;

effect(mmap)
/// TIR optimizer pass helper: eq s.
fn op_eq_s(idx:int, i:int, m:int) -> int =
  (idx != 0) ? idx : (
    let p1 = op_g(m, 80) in let p2 = op_g(m, 88) in
    (w28_sttb_ub(p1, i) == w28_sttb_ub(p2, i)) ? 0 : 1
  );

effect(mmap)
/// TIR optimizer pass helper: match bytes.
fn op_match_bytes(m:int, p1:int, p2:int, len:int) -> int =
  let _0 = op_s(m, 80, p1) + op_s(m, 88, p2) in
  (iterate(op_eq_s, len, _0 & 0, m) == 0) ? 1 : 0;

effect(mmap)
/// TIR optimizer pass helper: find nl s.
fn op_find_nl_s(p:int, _i:int, m:int) -> int =
  let blen = op_g(m, 24) in
  (p < 0 || p >= blen) ? (0 - 1) : (
    (w28_sttb_ub(m + o_opt_buf(), p) == 10) ? p : (p + 1)
  );

// Split m + o_opt_buf() [0..blen) into lines in o_opt_ln()
effect(mmap)
/// TIR optimizer pass helper: split s.
fn op_split_s(pos:int, _i:int, m:int) -> int =
  let blen = op_g(m, 24) in
  let n = op_g(m, 0) in
  (pos < 0 || pos >= blen || n >= 2040) ? (0 - 1) : (
    let bp = m + o_opt_buf() in
    // find '\n'
    let _0 = op_s(m, 96, pos) in
    let j = iterate(op_find_nl_s, 512, pos, m) in
    let endp = (j < 0) ? blen : j in
    let le = m + o_opt_ln() + n * 32 in
    let _1 = w28_sttb_p64(le, 0, pos) + w28_sttb_p64(le, 8, endp - pos) + w28_sttb_p64(le, 16, 0) + w28_sttb_p64(le, 24, 0) in
    let _2 = op_s(m, 0, n + 1) in
    let np = (j < 0) ? blen : (j + 1) in
    np + ((_0 + _1 + _2) & 0)
  );

effect(mmap)
/// TIR optimizer pass helper: split lines.
fn op_split_lines(m:int, blen:int) -> int =
  let _0 = op_s(m, 0, 0) + op_s(m, 24, blen) in
  let _1 = iterate(op_split_s, 2040, _0 & 0, m) in
  op_g(m, 0) + (_1 & 0);

// Pass A: unreachable statements after `return ` in the same brace block
effect(mmap)
/// TIR optimizer pass helper: unreach s.
fn op_unreach_s(idx:int, _i:int, m:int) -> int =
  let n = op_g(m, 0) in
  (idx >= n) ? n : (
    let le = m + o_opt_ln() + idx * 32 in
    let lo = buf_u64(le, 0) in let ll = buf_u64(le, 8) in
    let lp = m + o_opt_buf() + lo in
    let dead_d = op_g(m, 16) in
    let depth = op_g(m, 32) in
    let is_close = (ll >= 1 && w28_sttb_ub(lp, 0) == 125) ? 1 : 0 in
    let is_open = (ll >= 1 && w28_sttb_ub(lp, ll - 1) == 123 && is_close == 0) ? 1 : 0 in
    let is_ret = (ll >= 7 && w28_sttb_ub(lp, 0) == 114 && w28_sttb_ub(lp, 1) == 101 && w28_sttb_ub(lp, 2) == 116 &&
                  w28_sttb_ub(lp, 3) == 117 && w28_sttb_ub(lp, 4) == 114 && w28_sttb_ub(lp, 5) == 110 && w28_sttb_ub(lp, 6) == 32) ? 1 : 0 in
    let _0 = (is_close != 0) ? (
               let nd = (depth > 0) ? (depth - 1) : 0 in
               let ndd = (dead_d == depth) ? (0 - 1) : dead_d in
               op_s(m, 32, nd) + op_s(m, 16, ndd)
             ) :
             (dead_d >= 0 && depth >= dead_d && is_open == 0) ? (
               w28_sttb_p64(le, 16, 1)
             ) :
             (is_ret != 0 && dead_d < 0) ? (
               op_s(m, 16, depth)
             ) :
             (is_open != 0 && dead_d < 0) ? (
               op_s(m, 32, depth + 1)
             ) : 0 in
    (idx + 1) + (_0 & 0)
  );

// Preserve memory operations and the typed capability select until Typed IR
// validation. Removing an unused select here would hide an invalid condition
// type from the typed parser; the typed optimizer may remove it after checking.
effect(mmap)
/// TIR optimizer pass helper: has eff s.
fn op_has_eff_s(pos:int, _i:int, m:int) -> int =
  let len = op_g(m, 104) in
  (pos < 0 || pos >= len) ? pos : (
    let p = op_g(m, 96) in
    let rem = len - pos in
    let hit =
      (rem >= 6 && w28_sttb_ub(p, pos) == 115 && w28_sttb_ub(p, pos+1) == 108 && w28_sttb_ub(p, pos+2) == 105 && w28_sttb_ub(p, pos+3) == 99 && w28_sttb_ub(p, pos+4) == 101 && w28_sttb_ub(p, pos+5) == 95) ? 1 :
      (rem >= 7 && w28_sttb_ub(p, pos) == 115 && w28_sttb_ub(p, pos+1) == 101 && w28_sttb_ub(p, pos+2) == 108 && w28_sttb_ub(p, pos+3) == 101 && w28_sttb_ub(p, pos+4) == 99 && w28_sttb_ub(p, pos+5) == 116 && w28_sttb_ub(p, pos+6) == 40) ? 1 :
      (rem >= 6 && w28_sttb_ub(p, pos) == 97 && w28_sttb_ub(p, pos+1) == 114 && w28_sttb_ub(p, pos+2) == 101 && w28_sttb_ub(p, pos+3) == 110 && w28_sttb_ub(p, pos+4) == 97 && w28_sttb_ub(p, pos+5) == 40) ? 1 :
      (rem >= 4 && w28_sttb_ub(p, pos) == 103 && w28_sttb_ub(p, pos+1) == 101 && w28_sttb_ub(p, pos+2) == 116 && w28_sttb_ub(p, pos+3) == 40) ? 1 :
      (rem >= 4 && w28_sttb_ub(p, pos) == 115 && w28_sttb_ub(p, pos+1) == 101 && w28_sttb_ub(p, pos+2) == 116 && w28_sttb_ub(p, pos+3) == 40) ? 1 :
      0 in
    (hit != 0) ? (0 - 1) : (pos + 1)
  );

effect(mmap)
/// TIR optimizer pass helper: line has effect.
fn op_line_has_effect(m:int, lp:int, ll:int) -> int =
  let _0 = op_s(m, 96, lp) + op_s(m, 104, ll) in
  (iterate(op_has_eff_s, ll, _0 & 0, m) < 0) ? 1 : 0;

// Parse `let <id>: <ty> = <rhs>;`
// Sets st+112 = id_off_in_buf, st+120 = id_len, st+128 = rhs_off_in_buf, st+136 = rhs_len; returns 1 if matched
effect(mmap)
/// TIR optimizer pass helper: skip id s.
fn op_skip_id_s(pos:int, _i:int, m:int) -> int =
  let endp = op_g(m, 104) in
  (pos >= endp) ? pos : (
    (op_is_id_c(w28_sttb_ub(m + o_opt_buf(), pos)) != 0) ? (pos + 1) : pos
  );

effect(mmap)
/// TIR optimizer pass helper: skip ws s.
fn op_skip_ws_s(pos:int, _i:int, m:int) -> int =
  let endp = op_g(m, 104) in
  (pos >= endp) ? pos : (
    (w28_sttb_ub(m + o_opt_buf(), pos) == 32) ? (pos + 1) : pos
  );

effect(mmap)
/// TIR optimizer pass helper: parse let.
fn op_parse_let(m:int, lo:int, ll:int) -> int =
  let bp = m + o_opt_buf() in
  let endp = lo + ll in
  (ll < 12 || w28_sttb_ub(bp, lo) != 108 || w28_sttb_ub(bp, lo+1) != 101 || w28_sttb_ub(bp, lo+2) != 116 || w28_sttb_ub(bp, lo+3) != 32 ||
   w28_sttb_ub(bp, endp - 1) != 59) ? 0 : (
    let _0 = op_s(m, 104, endp) in
    let id_s = lo + 4 in
    let id_e = iterate(op_skip_id_s, 64, id_s + (_0 & 0), m) in
    (id_e <= id_s) ? 0 : (
      let p1 = iterate(op_skip_ws_s, 8, id_e, m) in
      (p1 >= endp || w28_sttb_ub(bp, p1) != 58) ? 0 : (
        let p2 = iterate(op_skip_ws_s, 8, p1 + 1, m) in
        let ty_e = iterate(op_skip_id_s, 16, p2, m) in
        let p3 = iterate(op_skip_ws_s, 8, ty_e, m) in
        (p3 >= endp || w28_sttb_ub(bp, p3) != 61) ? 0 : (
          let rhs_s = iterate(op_skip_ws_s, 8, p3 + 1, m) in
          let rhs_e = endp - 1 in
          (rhs_e <= rhs_s) ? 0 : (
            let _1 = op_s(m, 112, id_s) + op_s(m, 120, id_e - id_s) +
                     op_s(m, 128, rhs_s) + op_s(m, 136, rhs_e - rhs_s) in
            1 + (_1 & 0)
          )
        )
      )
    )
  );

// Check if rhs [ro..ro+rl) is a simple copy target (single identifier or int literal, no spaces/parens)
effect(mmap)
/// TIR optimizer pass helper: is simple s.
fn op_is_simple_s(pos:int, _i:int, m:int) -> int =
  let endp = op_g(m, 144) in
  (pos < 0 || pos >= endp) ? pos : (
    let c = w28_sttb_ub(m + o_opt_buf(), pos) in
    (op_is_id_c(c) != 0 || c == 45) ? (pos + 1) : (0 - 1)
  );

effect(mmap)
/// TIR optimizer pass helper: is simple atom.
fn op_is_simple_atom(m:int, ro:int, rl:int) -> int =
  (rl <= 0 || rl > 32) ? 0 : (
    let _0 = op_s(m, 144, ro + rl) in
    (iterate(op_is_simple_s, rl, ro + (_0 & 0), m) >= 0) ? 1 : 0
  );

// Search for whole-identifier [id_off..id_off+id_len) inside line [lo..lo+ll)
effect(mmap)
/// TIR optimizer pass helper: find id s.
fn op_find_id_s(pos:int, _i:int, m:int) -> int =
  let endp = op_g(m, 152) in
  let id_len = op_g(m, 120) in
  (pos < 0 || pos + id_len > endp) ? pos : (
    let bp = m + o_opt_buf() in
    let id_off = op_g(m, 112) in
    let prev_ok = (pos == op_g(m, 160) || op_is_id_c(w28_sttb_ub(bp, pos - 1)) == 0) ? 1 : 0 in
    let next_ok = (pos + id_len == endp || op_is_id_c(w28_sttb_ub(bp, pos + id_len)) == 0) ? 1 : 0 in
    (prev_ok != 0 && next_ok != 0 && op_match_bytes(m, bp + pos, bp + id_off, id_len) != 0) ?
      (0 - 1) : (pos + 1)
  );

effect(mmap)
/// TIR optimizer pass helper: line uses id.
fn op_line_uses_id(m:int, lo:int, ll:int) -> int =
  let _0 = op_s(m, 152, lo + ll) + op_s(m, 160, lo) in
  (iterate(op_find_id_s, ll, lo + (_0 & 0), m) < 0) ? 1 : 0;

// Check if any OTHER live line j != skip_idx uses id (st+112, st+120)
effect(mmap)
/// TIR optimizer pass helper: any use s.
fn op_any_use_s(j:int, _i:int, m:int) -> int =
  let n = op_g(m, 0) in
  (j < 0 || j >= n) ? j : (
    let skip_i = op_g(m, 40) in
    (j == skip_i) ? (j + 1) : (
      let le = m + o_opt_ln() + j * 32 in
      (buf_u64(le, 16) != 0) ? (j + 1) : (
        (op_line_uses_id(m, buf_u64(le, 0), buf_u64(le, 8)) != 0) ? (0 - 1) : (j + 1)
      )
    )
  );

// Pass B: pure unused temp/let DCE (any live `let <id>: <ty> = <pure>;` with 0 uses anywhere else)
effect(mmap)
/// TIR optimizer pass helper: dce s.
fn op_dce_s(idx:int, _i:int, m:int) -> int =
  let n = op_g(m, 0) in
  (idx >= n) ? n : (
    let le = m + o_opt_ln() + idx * 32 in
    (buf_u64(le, 16) != 0) ? (idx + 1) : (
      let lo = buf_u64(le, 0) in let ll = buf_u64(le, 8) in
      let lp = m + o_opt_buf() + lo in
      (op_line_has_effect(m, lp, ll) != 0) ? (idx + 1) : (
        (op_parse_let(m, lo, ll) == 0) ? (idx + 1) : (
          let _0 = op_s(m, 40, idx) in
          let used = (iterate(op_any_use_s, n, _0 & 0, m) < 0) ? 1 : 0 in
          let _1 = (used == 0) ? (w28_sttb_p64(le, 16, 1) + op_s(m, 8, 1)) : 0 in
          (idx + 1) + (_1 & 0)
        )
      )
    )
  );

// Collect trivial `_tN` copy aliases into o_opt_cp()
effect(mmap)
/// TIR optimizer pass helper: is tmp off.
fn op_is_tmp_off(m:int, off:int, len:int) -> int =
  let p = m + o_opt_buf() + off in
  (len >= 3 && w28_sttb_ub(p, 0) == 95 && w28_sttb_ub(p, 1) == 116 && bslice_is_digit(w28_sttb_ub(p, 2)) != 0) ? 1 : 0;

effect(mmap)
/// TIR optimizer pass helper: cp find s.
fn op_cp_find_s(k:int, _i:int, m:int) -> int =
  let cnt = op_g(m, 64) in
  (k < 0 || k >= cnt) ? (0 - 1) : (
    let ce = m + o_opt_cp() + k * 32 in
    let dl = buf_u64(ce, 8) in
    let il = op_g(m, 176) in
    (dl == il && op_match_bytes(m, m + o_opt_buf() + buf_u64(ce, 0), m + o_opt_buf() + op_g(m, 168), dl) != 0) ?
      k : (k + 1)
  );

// === Phase 6J: Redundant self-assign elimination & safe immutable i64 const-prop ===
effect(mmap)
/// TIR optimizer pass helper: is signed int s.
fn op_is_signed_int_s(pos:int, _i:int, m:int) -> int =
  let endp = op_g(m, 144) in
  (pos < 0 || pos >= endp) ? pos : (
    let c = w28_sttb_ub(m + o_opt_buf(), pos) in
    (bslice_is_digit(c) != 0) ? (pos + 1) : (0 - 1)
  );

effect(mmap)
/// TIR optimizer pass helper: is signed int lit.
fn op_is_signed_int_lit(m:int, ro:int, rl:int) -> int =
  (rl <= 0 || rl > 20) ? 0 : (
    let bp = m + o_opt_buf() in
    let neg = (w28_sttb_ub(bp, ro) == 45) ? 1 : 0 in
    let ds = ro + neg in
    let dl = rl - neg in
    (dl <= 0) ? 0 : (
      let _0 = op_s(m, 144, ro + rl) in
      (iterate(op_is_signed_int_s, dl, ds + (_0 & 0), m) >= 0) ? 1 : 0
    )
  );

// Check that `let <id>: <ty> = ...;` has exact type `i64` (never f32/ptr/slice)
effect(mmap)
/// TIR optimizer pass helper: let ty is i64.
fn op_let_ty_is_i64(m:int, lo:int, ll:int) -> int =
  let bp = m + o_opt_buf() in
  let endp = lo + ll in
  let _0 = op_s(m, 104, endp) in
  let id_e = iterate(op_skip_id_s, 64, lo + 4 + (_0 & 0), m) in
  let p1 = iterate(op_skip_ws_s, 8, id_e, m) in
  (p1 >= endp || w28_sttb_ub(bp, p1) != 58) ? 0 : (
    let p2 = iterate(op_skip_ws_s, 8, p1 + 1, m) in
    let ty_e = iterate(op_skip_id_s, 16, p2, m) in
    (ty_e - p2 == 3 && w28_sttb_ub(bp, p2) == 105 && w28_sttb_ub(bp, p2 + 1) == 54 && w28_sttb_ub(bp, p2 + 2) == 52) ? 1 : 0
  );

// Check exact pattern `assign(<id>, <id>);` (same identifier on both sides)
effect(mmap)
/// TIR optimizer pass helper: is assign self.
fn op_is_assign_self(m:int, lo:int, ll:int) -> int =
  let bp = m + o_opt_buf() in
  let endp = lo + ll in
  (ll < 12 || w28_sttb_ub(bp, lo) != 97 || w28_sttb_ub(bp, lo+1) != 115 || w28_sttb_ub(bp, lo+2) != 115 ||
   w28_sttb_ub(bp, lo+3) != 105 || w28_sttb_ub(bp, lo+4) != 103 || w28_sttb_ub(bp, lo+5) != 110 || w28_sttb_ub(bp, lo+6) != 40 ||
   w28_sttb_ub(bp, endp - 2) != 41 || w28_sttb_ub(bp, endp - 1) != 59) ? 0 : (
    let _0 = op_s(m, 104, endp) in
    let a1_s = iterate(op_skip_ws_s, 8, lo + 7 + (_0 & 0), m) in
    let a1_e = iterate(op_skip_id_s, 64, a1_s, m) in
    let a1_l = a1_e - a1_s in
    (a1_l <= 0) ? 0 : (
      let p1 = iterate(op_skip_ws_s, 8, a1_e, m) in
      (p1 >= endp || w28_sttb_ub(bp, p1) != 44) ? 0 : (
        let a2_s = iterate(op_skip_ws_s, 8, p1 + 1, m) in
        let a2_e = iterate(op_skip_id_s, 64, a2_s, m) in
        let a2_l = a2_e - a2_s in
        let p2 = iterate(op_skip_ws_s, 8, a2_e, m) in
        (a2_l == a1_l && p2 == endp - 2 && op_match_bytes(m, bp + a1_s, bp + a2_s, a1_l) != 0) ? 1 : 0
      )
    )
  );

// Pass R: eliminate redundant `assign(x, x);`
effect(mmap)
/// TIR optimizer pass helper: rassign s.
fn op_rassign_s(idx:int, _i:int, m:int) -> int =
  let n = op_g(m, 0) in
  (idx >= n) ? n : (
    let le = m + o_opt_ln() + idx * 32 in
    (buf_u64(le, 16) != 0) ? (idx + 1) : (
      (op_is_assign_self(m, buf_u64(le, 0), buf_u64(le, 8)) != 0) ? (
        let _0 = w28_sttb_p64(le, 16, 1) + op_s(m, 8, 1) in
        (idx + 1) + (_0 & 0)
      ) : (idx + 1)
    )
  );

// Check if line [lo..lo+ll) is `assign(<id>, ...)` matching st+112/120
effect(mmap)
/// TIR optimizer pass helper: line mutates id.
fn op_line_mutates_id(m:int, lo:int, ll:int) -> int =
  let bp = m + o_opt_buf() in
  let id_o = op_g(m, 112) in let id_l = op_g(m, 120) in
  (ll < 10 || w28_sttb_ub(bp, lo) != 97 || w28_sttb_ub(bp, lo+1) != 115 || w28_sttb_ub(bp, lo+2) != 115 ||
   w28_sttb_ub(bp, lo+3) != 105 || w28_sttb_ub(bp, lo+4) != 103 || w28_sttb_ub(bp, lo+5) != 110 || w28_sttb_ub(bp, lo+6) != 40) ? 0 : (
    let _0 = op_s(m, 104, lo + ll) in
    let a1_s = iterate(op_skip_ws_s, 8, lo + 7 + (_0 & 0), m) in
    let a1_e = iterate(op_skip_id_s, 64, a1_s, m) in
    (a1_e - a1_s == id_l && op_match_bytes(m, bp + a1_s, bp + id_o, id_l) != 0) ? 1 : 0
  );

// Check if any OTHER live line j != skip_i mutates id or redeclares id (let/fn shadowing guard)
effect(mmap)
/// TIR optimizer pass helper: any mut or redecl s.
fn op_any_mut_or_redecl_s(j:int, _i:int, m:int) -> int =
  let n = op_g(m, 0) in
  (j < 0 || j >= n) ? j : (
    let skip_i = op_g(m, 40) in
    (j == skip_i) ? (j + 1) : (
      let le = m + o_opt_ln() + j * 32 in
      (buf_u64(le, 16) != 0) ? (j + 1) : (
        let lo = buf_u64(le, 0) in let ll = buf_u64(le, 8) in
        let bp = m + o_opt_buf() in
        let id_o = op_g(m, 112) in let id_l = op_g(m, 120) in
        let is_mut = op_line_mutates_id(m, lo, ll) in
        let is_fn_hdr = (ll >= 3 && w28_sttb_ub(bp, lo) == 102 && w28_sttb_ub(bp, lo+1) == 110 && w28_sttb_ub(bp, lo+2) == 32) ? 1 : 0 in
        let is_fn_hit = (is_fn_hdr != 0 && op_line_uses_id(m, lo, ll) != 0) ? 1 : 0 in
        let is_let_hdr = (ll >= 6 && w28_sttb_ub(bp, lo) == 108 && w28_sttb_ub(bp, lo+1) == 101 && w28_sttb_ub(bp, lo+2) == 116 && w28_sttb_ub(bp, lo+3) == 32) ? 1 : 0 in
        let is_redecl = (is_let_hdr != 0 && ll > 4 + id_l &&
                         op_match_bytes(m, bp + lo + 4, bp + id_o, id_l) != 0 &&
                         op_is_id_c(w28_sttb_ub(bp, lo + 4 + id_l)) == 0) ? 1 : 0 in
        (is_mut != 0 || is_fn_hit != 0 || is_redecl != 0) ? (0 - 1) : (j + 1)
      )
    )
  );

/// Count prior definitions of an immutable copy source, rejecting all writes.
effect(mmap) fn op_cp_source_defs_s(count:int, j:int, m:int) -> int =
  (count < 0) ? count : (
    let le = m + o_opt_ln() + j * 32 in
    (buf_u64(le, 16) != 0) ? count : (
      let lo = buf_u64(le, 0) in let ll = buf_u64(le, 8) in
      let bp = m + o_opt_buf() in
      let id_o = op_g(m, 112) in let id_l = op_g(m, 120) in
      let mut = op_line_mutates_id(m, lo, ll) in
      // A loop-bound identifier has an implicit mutation; do not propagate it.
      let header = (ll >= 3 && ((w28_sttb_ub(bp, lo) == 102 && w28_sttb_ub(bp, lo+1) == 110 && w28_sttb_ub(bp, lo+2) == 32) ||
                    (w28_sttb_ub(bp, lo) == 102 && w28_sttb_ub(bp, lo+1) == 111 && w28_sttb_ub(bp, lo+2) == 114))) ? 1 : 0 in
      let header_use = (header != 0 && op_line_uses_id(m, lo, ll) != 0) ? 1 : 0 in
      let def = (ll > 4 + id_l && w28_sttb_ub(bp, lo) == 108 && w28_sttb_ub(bp, lo+1) == 101 &&
                 w28_sttb_ub(bp, lo+2) == 116 && w28_sttb_ub(bp, lo+3) == 32 &&
                 op_match_bytes(m, bp + lo + 4, bp + id_o, id_l) != 0 &&
                 op_is_id_c(w28_sttb_ub(bp, lo + 4 + id_l)) == 0) ? 1 : 0 in
      (mut != 0 || header_use != 0 || (def != 0 && (count != 0 || j >= op_g(m, 40)))) ? (0 - 1) : count + def
    )
  );

/// Substitution is valid only for a literal or a uniquely defined, unwritten source.
effect(mmap) fn op_cp_source_stable(m:int, off:int, len:int, n:int) -> int =
  (op_is_signed_int_lit(m, off, len) != 0) ? 1 : (
    let old_o = op_g(m, 112) in let old_l = op_g(m, 120) in
    let reg = op_s(m, 112, off) + op_s(m, 120, len) in
    let ok = iterate(op_cp_source_defs_s, n, reg & 0, m) in
    let restore = op_s(m, 112, old_o) + op_s(m, 120, old_l) in
    (ok == 1 ? 1 : 0) + (restore & 0)
  );

effect(mmap)
/// TIR optimizer pass helper: cp collect s.
fn op_cp_collect_s(idx:int, _i:int, m:int) -> int =
  let n = op_g(m, 0) in
  (idx >= n) ? n : (
    let le = m + o_opt_ln() + idx * 32 in
    (buf_u64(le, 16) != 0) ? (idx + 1) : (
      let lo = buf_u64(le, 0) in let ll = buf_u64(le, 8) in
      (op_parse_let(m, lo, ll) == 0) ? (idx + 1) : (
        let id_o = op_g(m, 112) in let id_l = op_g(m, 120) in
        let rhs_o = op_g(m, 128) in let rhs_l = op_g(m, 136) in
        let cnt = op_g(m, 64) in
        let is_tmp = (op_is_tmp_off(m, id_o, id_l) != 0 && (op_is_simple_atom(m, rhs_o, rhs_l) != 0 || op_is_signed_int_lit(m, rhs_o, rhs_l) != 0)) ? 1 : 0 in
        let is_c64_cand = (is_tmp == 0 && op_let_ty_is_i64(m, lo, ll) != 0 && op_is_signed_int_lit(m, rhs_o, rhs_l) != 0) ? 1 : 0 in
        let _sv = op_s(m, 40, idx) in
        // A temporary-looking name is not proof of immutability.
        // Both the copied destination and original source must stay stable.
        let cp_ok = ((is_tmp != 0 || is_c64_cand != 0) &&
                     iterate(op_any_mut_or_redecl_s, n, _sv & 0, m) >= 0 &&
                     op_cp_source_stable(m, rhs_o, rhs_l, n) != 0) ? 1 : 0 in
        let _q = op_s(m, 168, id_o) + op_s(m, 176, id_l) in
        let dup = (cnt > 0 && iterate(op_cp_find_s, cnt, _q & 0, m) >= 0) ? 1 : 0 in
        (cp_ok != 0 && dup == 0 && cnt < 250) ? (
          let ce = m + o_opt_cp() + cnt * 32 in
          let _0 = w28_sttb_p64(ce, 0, id_o) + w28_sttb_p64(ce, 8, id_l) + w28_sttb_p64(ce, 16, rhs_o) + w28_sttb_p64(ce, 24, rhs_l) in
          let _1 = op_s(m, 64, cnt + 1) in
          (idx + 1) + ((_0 + _1) & 0)
        ) : (idx + 1)
      )
    )
  );

// Emit one line to m + o_out() replacing any trivial `_tN` alias in o_opt_cp()
// (only after `let <id>: <ty> = ` or on non-let lines)
effect(mmap)
/// TIR optimizer pass helper: emit line cp s.
fn op_emit_line_cp_s(pos:int, _i:int, m:int) -> int =
  let endp = op_g(m, 184) in
  (pos < 0 || pos >= endp) ? endp : (
    let bp = m + o_opt_buf() in
    let c = w28_sttb_ub(bp, pos) in
    (op_is_id_c(c) == 0) ? (
      let _0 = out_b(m, c) in
      (pos + 1) + (_0 & 0)
    ) : (
      let _0 = op_s(m, 104, endp) in
      let ie = iterate(op_skip_id_s, 64, pos + (_0 & 0), m) in
      let il = ie - pos in
      let _1 = op_s(m, 168, pos) + op_s(m, 176, il) in
      let can_sub = (pos >= op_g(m, 192)) ? 1 : 0 in
      let prev_c = (pos > 0) ? w28_sttb_ub(bp, pos - 1) : 0 in
      let next_c = (ie < endp) ? w28_sttb_ub(bp, ie) : 0 in
      let k = (can_sub != 0 && prev_c != 46 && next_c != 58) ?
              iterate(op_cp_find_s, op_g(m, 64), _1 & 0, m) : (0 - 1) in
      let _2 = (k >= 0 && k < op_g(m, 64)) ? (
                 let ce = m + o_opt_cp() + k * 32 in
                 out_slice(m, bp + buf_u64(ce, 16), buf_u64(ce, 24)) + op_s(m, 8, 1)
               ) : out_slice(m, bp + pos, il) in
      ie + (_2 & 0)
    )
  );

effect(mmap)
/// TIR optimizer pass helper: rebuild s.
fn op_rebuild_s(idx:int, _i:int, m:int) -> int =
  let n = op_g(m, 0) in
  (idx >= n) ? n : (
    let le = m + o_opt_ln() + idx * 32 in
    (buf_u64(le, 16) != 0 || buf_u64(le, 24) != 0) ? (idx + 1) : (
      let _sh = op_s(m, 352, idx + 1) in
      let _h = (op_is_for_open(m, buf_u64(le, 0), buf_u64(le, 8)) != 0) ?
               iterate(op_emit_hoisted_s, n - (idx + 1), idx + 1 + (_sh & 0), m) : 0 in
      let _e = op_emit_one_idx(m, idx + (_h & 0)) in
      (idx + 1) + ((_h + _e) & 0)
    )
  );


// === Phase 6G: Single-Exit Inline Guard Elimination, LICM, and i64 Strength Reduction ===
// Helper: check if line [lp..lp+ll) starts with exact ASCII sequence `let _d` (digits) `: i64 = 0;`
effect(mmap)
/// TIR optimizer pass helper: skip dig s.
fn op_skip_dig_s(pos:int, _i:int, m:int) -> int =
  let endp = op_g(m, 104) in
  (pos < 0 || pos >= endp) ? pos : (
    (bslice_is_digit(w28_sttb_ub(m + o_opt_buf(), pos)) != 0) ? (pos + 1) : pos
  );

// Check line `i` is `let _d<N>: i64 = 0;`; if so stores _d<N> off/len at st+200/208 and returns 1
effect(mmap)
/// TIR optimizer pass helper: is d init.
fn op_is_d_init(m:int, lo:int, ll:int) -> int =
  let bp = m + o_opt_buf() in
  (ll < 17 || w28_sttb_ub(bp, lo) != 108 || w28_sttb_ub(bp, lo+1) != 101 || w28_sttb_ub(bp, lo+2) != 116 || w28_sttb_ub(bp, lo+3) != 32 ||
   w28_sttb_ub(bp, lo+4) != 95 || w28_sttb_ub(bp, lo+5) != 100) ? 0 : (
    let _0 = op_s(m, 104, lo + ll) in
    let de = iterate(op_skip_dig_s, 12, lo + 6 + (_0 & 0), m) in
    (de <= lo + 6 || de + 10 != lo + ll) ? 0 : (
      // ": i64 = 0;"
      (buf_u64(bp, de) == 2323048391416291386 &&
       w28_sttb_ub(bp, de+8) == 48 && w28_sttb_ub(bp, de+9) == 59) ? (
        let _1 = op_s(m, 200, lo + 4) + op_s(m, 208, de - (lo + 4)) in
        1 + (_1 & 0)
      ) : 0
    )
  );

// Check line is `let _t<K>: i64 = <_dN> == 0;`; stores _t<K> off/len at st+216/224
effect(mmap)
/// TIR optimizer pass helper: is d cmp.
fn op_is_d_cmp(m:int, lo:int, ll:int, d_off:int, d_len:int) -> int =
  let bp = m + o_opt_buf() in
  (ll < 17 + d_len || w28_sttb_ub(bp, lo) != 108 || w28_sttb_ub(bp, lo+1) != 101 || w28_sttb_ub(bp, lo+2) != 116 || w28_sttb_ub(bp, lo+3) != 32 ||
   w28_sttb_ub(bp, lo+4) != 95 || w28_sttb_ub(bp, lo+5) != 116) ? 0 : (
    let _0 = op_s(m, 104, lo + ll) in
    let te = iterate(op_skip_dig_s, 12, lo + 6 + (_0 & 0), m) in
    (te <= lo + 6 || te + 8 + d_len + 6 != lo + ll) ? 0 : (
      // ": i64 = "
      (buf_u64(bp, te) == 2323048391416291386 &&
       op_match_bytes(m, bp + te + 8, bp + d_off, d_len) != 0 &&
       w28_sttb_ub(bp, te + 8 + d_len) == 32 && w28_sttb_ub(bp, te + 9 + d_len) == 61 && w28_sttb_ub(bp, te + 10 + d_len) == 61 &&
       w28_sttb_ub(bp, te + 11 + d_len) == 32 && w28_sttb_ub(bp, te + 12 + d_len) == 48 && w28_sttb_ub(bp, te + 13 + d_len) == 59) ? (
        let _1 = op_s(m, 216, lo + 4) + op_s(m, 224, te - (lo + 4)) in
        1 + (_1 & 0)
      ) : 0
    )
  );

// Check line is `if (<_tK>) {`
effect(mmap)
/// TIR optimizer pass helper: is if open.
fn op_is_if_open(m:int, lo:int, ll:int, t_off:int, t_len:int) -> int =
  let bp = m + o_opt_buf() in
  (ll != 4 + t_len + 3) ? 0 : (
    (w28_sttb_ub(bp, lo) == 105 && w28_sttb_ub(bp, lo+1) == 102 && w28_sttb_ub(bp, lo+2) == 32 && w28_sttb_ub(bp, lo+3) == 40 &&
     op_match_bytes(m, bp + lo + 4, bp + t_off, t_len) != 0 &&
     w28_sttb_ub(bp, lo + 4 + t_len) == 41 && w28_sttb_ub(bp, lo + 5 + t_len) == 32 && w28_sttb_ub(bp, lo + 6 + t_len) == 123) ? 1 : 0
  );

// Check line is `assign(<_dN>, 1);`
effect(mmap)
/// TIR optimizer pass helper: is d set1.
fn op_is_d_set1(m:int, lo:int, ll:int, d_off:int, d_len:int) -> int =
  let bp = m + o_opt_buf() in
  (ll != 7 + d_len + 5) ? 0 : (
    (w28_sttb_ub(bp, lo) == 97 && w28_sttb_ub(bp, lo+1) == 115 && w28_sttb_ub(bp, lo+2) == 115 && w28_sttb_ub(bp, lo+3) == 105 &&
     w28_sttb_ub(bp, lo+4) == 103 && w28_sttb_ub(bp, lo+5) == 110 && w28_sttb_ub(bp, lo+6) == 40 &&
     op_match_bytes(m, bp + lo + 7, bp + d_off, d_len) != 0 &&
     w28_sttb_ub(bp, lo + 7 + d_len) == 44 && w28_sttb_ub(bp, lo + 8 + d_len) == 32 && w28_sttb_ub(bp, lo + 9 + d_len) == 49 &&
     w28_sttb_ub(bp, lo + 10 + d_len) == 41 && w28_sttb_ub(bp, lo + 11 + d_len) == 59) ? 1 : 0
  );

// Brace matcher starting from line after an opening `{` line; st+232 = depth (starts at 1), returns closing line idx or -1
effect(mmap)
/// TIR optimizer pass helper: find close s.
fn op_find_close_s(idx:int, _i:int, m:int) -> int =
  let n = op_g(m, 0) in
  let d = op_g(m, 232) in
  (idx < 0 || idx >= n || d <= 0) ? idx : (
    let le = m + o_opt_ln() + idx * 32 in
    (buf_u64(le, 16) != 0) ? (idx + 1) : (
      let lo = buf_u64(le, 0) in let ll = buf_u64(le, 8) in
      let bp = m + o_opt_buf() in
      let is_c = (ll >= 1 && w28_sttb_ub(bp, lo) == 125) ? 1 : 0 in
      let is_o = (ll >= 1 && w28_sttb_ub(bp, lo + ll - 1) == 123 && is_c == 0) ? 1 : 0 in
      let nd = (is_c != 0) ? (d - 1) : ((is_o != 0) ? (d + 1) : d) in
      let _0 = op_s(m, 232, nd) in
      (nd == 0) ? idx : ((idx + 1) + (_0 & 0))
    )
  );

effect(mmap)
/// TIR optimizer pass helper: find close brace.
fn op_find_close_brace(m:int, start_idx:int) -> int =
  let n = op_g(m, 0) in
  let _0 = op_s(m, 232, 1) in
  let r = iterate(op_find_close_s, n, start_idx + (_0 & 0), m) in
  (op_g(m, 232) == 0 && r >= start_idx && r < n) ? r : (0 - 1);

// Check if id (st+112, st+120) is used in any live line except st+240, st+248, st+256
effect(mmap)
/// TIR optimizer pass helper: any use excl3 s.
fn op_any_use_excl3_s(j:int, _i:int, m:int) -> int =
  let n = op_g(m, 0) in
  (j < 0 || j >= n) ? j : (
    (j == op_g(m, 240) || j == op_g(m, 248) || j == op_g(m, 256)) ? (j + 1) : (
      let le = m + o_opt_ln() + j * 32 in
      (buf_u64(le, 16) != 0) ? (j + 1) : (
        (op_line_uses_id(m, buf_u64(le, 0), buf_u64(le, 8)) != 0) ? (0 - 1) : (j + 1)
      )
    )
  );

// Pass G: Single-exit inline guard elimination
effect(mmap)
/// TIR optimizer pass helper: unwrap guard s.
fn op_unwrap_guard_s(idx:int, _i:int, m:int) -> int =
  let n = op_g(m, 0) in
  (idx + 4 >= n) ? n : (
    let l0 = m + o_opt_ln() + idx * 32 in
    let l1 = m + o_opt_ln() + (idx + 1) * 32 in
    let l2 = m + o_opt_ln() + (idx + 2) * 32 in
    (buf_u64(l0, 16) != 0 || buf_u64(l1, 16) != 0 || buf_u64(l2, 16) != 0) ? (idx + 1) : (
      (op_is_d_init(m, buf_u64(l0, 0), buf_u64(l0, 8)) == 0) ? (idx + 1) : (
        let d_off = op_g(m, 200) in let d_len = op_g(m, 208) in
        (op_is_d_cmp(m, buf_u64(l1, 0), buf_u64(l1, 8), d_off, d_len) == 0) ? (idx + 1) : (
          let t_off = op_g(m, 216) in let t_len = op_g(m, 224) in
          (op_is_if_open(m, buf_u64(l2, 0), buf_u64(l2, 8), t_off, t_len) == 0) ? (idx + 1) : (
            let ci = op_find_close_brace(m, idx + 3) in
            (ci <= idx + 3) ? (idx + 1) : (
              let l_prev = m + o_opt_ln() + (ci - 1) * 32 in
              let l_cls = m + o_opt_ln() + ci * 32 in
              (buf_u64(l_prev, 16) != 0 || op_is_d_set1(m, buf_u64(l_prev, 0), buf_u64(l_prev, 8), d_off, d_len) == 0) ? (idx + 1) : (
                // Ensure _dN has NO other uses anywhere
                let _s = op_s(m, 112, d_off) + op_s(m, 120, d_len) +
                         op_s(m, 240, idx) + op_s(m, 248, idx + 1) + op_s(m, 256, ci - 1) in
                let other_d = (iterate(op_any_use_excl3_s, n, _s & 0, m) < 0) ? 1 : 0 in
                // Ensure _tK has NO other uses anywhere except l1 and l2
                let _st = op_s(m, 112, t_off) + op_s(m, 120, t_len) +
                          op_s(m, 240, idx + 1) + op_s(m, 248, idx + 2) + op_s(m, 256, idx + 2) in
                let other_t = (iterate(op_any_use_excl3_s, n, _st & 0, m) < 0) ? 1 : 0 in
                (other_d != 0 || other_t != 0) ? (idx + 1) : (
                  let _d = w28_sttb_p64(l0, 16, 1) + w28_sttb_p64(l1, 16, 1) + w28_sttb_p64(l2, 16, 1) +
                           w28_sttb_p64(l_prev, 16, 1) + w28_sttb_p64(l_cls, 16, 1) + op_s(m, 8, 1) in
                  (idx + 3) + (_d & 0)
                )
              )
            )
          )
        )
      )
    )
  );

// === Pass L: Safe Loop-Invariant Code Motion (LICM) for `for(iv, ...)` ===
// Check if line is `for(<iv>, ...)` ending with `{`; stores iv off/len at st+264/272
effect(mmap)
/// TIR optimizer pass helper: is for open.
fn op_is_for_open(m:int, lo:int, ll:int) -> int =
  let bp = m + o_opt_buf() in
  (ll < 12 || w28_sttb_ub(bp, lo) != 102 || w28_sttb_ub(bp, lo+1) != 111 || w28_sttb_ub(bp, lo+2) != 114 ||
   w28_sttb_ub(bp, lo+3) != 40 || w28_sttb_ub(bp, lo + ll - 1) != 123) ? 0 : (
    let _0 = op_s(m, 104, lo + ll) in
    let ive = iterate(op_skip_id_s, 64, lo + 4 + (_0 & 0), m) in
    (ive <= lo + 4 || ive >= lo + ll || w28_sttb_ub(bp, ive) != 44) ? 0 : (
      let _1 = op_s(m, 264, lo + 4) + op_s(m, 272, ive - (lo + 4)) in
      1 + (_1 & 0)
    )
  );

// Check if line is `assign(<id>, ...` matching st+112/120
effect(mmap)
/// TIR optimizer pass helper: line assigns id.
fn op_line_assigns_id(m:int, lo:int, ll:int, id_off:int, id_len:int) -> int =
  let bp = m + o_opt_buf() in
  (ll < 7 + id_len + 1) ? 0 : (
    (w28_sttb_ub(bp, lo) == 97 && w28_sttb_ub(bp, lo+1) == 115 && w28_sttb_ub(bp, lo+2) == 115 && w28_sttb_ub(bp, lo+3) == 105 &&
     w28_sttb_ub(bp, lo+4) == 103 && w28_sttb_ub(bp, lo+5) == 110 && w28_sttb_ub(bp, lo+6) == 40 &&
     op_match_bytes(m, bp + lo + 7, bp + id_off, id_len) != 0 &&
     w28_sttb_ub(bp, lo + 7 + id_len) == 44) ? 1 : 0
  );

// Check if any identifier inside [st+280 .. st+288) (rhs) is mutated via assign() in [st+296 .. st+304)
// or defined by a non-hoisted `let` in [st+296 .. st+312)
// Returns -1 if variant (cannot hoist), otherwise next pos
effect(mmap)
/// TIR optimizer pass helper: licm chk mut s.
fn op_licm_chk_mut_s(j:int, _i:int, m:int) -> int =
  let end_i = op_g(m, 304) in
  (j < 0 || j >= end_i) ? j : (
    let le = m + o_opt_ln() + j * 32 in
    (buf_u64(le, 16) != 0) ? (j + 1) : (
      let lo = buf_u64(le, 0) in let ll = buf_u64(le, 8) in
      (op_line_assigns_id(m, lo, ll, op_g(m, 320), op_g(m, 328)) != 0) ? (0 - 1) : (j + 1)
    )
  );

effect(mmap)
/// TIR optimizer pass helper: licm chk def s.
fn op_licm_chk_def_s(j:int, _i:int, m:int) -> int =
  let cur_i = op_g(m, 312) in
  (j < 0 || j >= cur_i) ? j : (
    let le = m + o_opt_ln() + j * 32 in
    (buf_u64(le, 16) != 0 || buf_u64(le, 24) == op_g(m, 296)) ? (j + 1) : (
      let lo = buf_u64(le, 0) in let ll = buf_u64(le, 8) in
      let bp = m + o_opt_buf() in
      (ll >= 12 && w28_sttb_ub(bp, lo) == 108 && w28_sttb_ub(bp, lo+1) == 101 && w28_sttb_ub(bp, lo+2) == 116 && w28_sttb_ub(bp, lo+3) == 32) ? (
        let _0 = op_s(m, 104, lo + ll) in
        let de = iterate(op_skip_id_s, 64, lo + 4 + (_0 & 0), m) in
        let dl = de - (lo + 4) in
        (dl == op_g(m, 328) && op_match_bytes(m, bp + lo + 4, bp + op_g(m, 320), dl) != 0) ? (0 - 1) : (j + 1)
      ) : (j + 1)
    )
  );

effect(mmap)
/// TIR optimizer pass helper: licm rhs s.
fn op_licm_rhs_s(pos:int, _i:int, m:int) -> int =
  let endp = op_g(m, 288) in
  (pos < 0 || pos >= endp) ? pos : (
    let bp = m + o_opt_buf() in
    let c = w28_sttb_ub(bp, pos) in
    // Start of identifier (not digit-only)
    ((c >= 65 && c <= 90) || (c >= 97 && c <= 122) || c == 95) ? (
      let _0 = op_s(m, 104, endp) in
      let ie = iterate(op_skip_id_s, 64, pos + (_0 & 0), m) in
      let il = ie - pos in
      // Reject if matches loop induction variable
      let is_iv = (il == op_g(m, 272) && op_match_bytes(m, bp + pos, bp + op_g(m, 264), il) != 0) ? 1 : 0 in
      (is_iv != 0) ? (0 - 1) : (
        let _1 = op_s(m, 320, pos) + op_s(m, 328, il) in
        let mut_hit = (iterate(op_licm_chk_mut_s, op_g(m, 304) - op_g(m, 296), op_g(m, 296) + (_1 & 0), m) < 0) ? 1 : 0 in
        (mut_hit != 0) ? (0 - 1) : (
          let def_hit = (iterate(op_licm_chk_def_s, op_g(m, 312) - op_g(m, 296), op_g(m, 296) + 0, m) < 0) ? 1 : 0 in
          (def_hit != 0) ? (0 - 1) : ie
        )
      )
    ) : (pos + 1)
  );

// Scan inside a single `for` loop body [st+296 .. st+304); st+336 = current brace depth (starts at 1)
effect(mmap)
/// TIR optimizer pass helper: licm body s.
fn op_licm_body_s(j:int, _i:int, m:int) -> int =
  let end_i = op_g(m, 304) in
  (j >= end_i) ? end_i : (
    let le = m + o_opt_ln() + j * 32 in
    (buf_u64(le, 16) != 0 || buf_u64(le, 24) != 0) ? (j + 1) : (
      let lo = buf_u64(le, 0) in let ll = buf_u64(le, 8) in
      let bp = m + o_opt_buf() in
      let is_c = (ll >= 1 && w28_sttb_ub(bp, lo) == 125) ? 1 : 0 in
      let is_o = (ll >= 1 && w28_sttb_ub(bp, lo + ll - 1) == 123 && is_c == 0) ? 1 : 0 in
      let d = op_g(m, 336) in
      let nd = (is_c != 0) ? (d - 1) : ((is_o != 0) ? (d + 1) : d) in
      let _ud = op_s(m, 336, nd) in
      (d != 1 || is_c != 0 || is_o != 0) ? ((j + 1) + (_ud & 0)) : (
        (op_line_has_effect(m, bp + lo, ll) != 0 || op_parse_let(m, lo, ll) == 0) ? ((j + 1) + (_ud & 0)) : (
          let id_o = op_g(m, 112) in let id_l = op_g(m, 120) in
          let rhs_o = op_g(m, 128) in let rhs_l = op_g(m, 136) in
          // Target id itself must not be loop iv or mutated inside loop
          let is_iv = (id_l == op_g(m, 272) && op_match_bytes(m, bp + id_o, bp + op_g(m, 264), id_l) != 0) ? 1 : 0 in
          let _sm = op_s(m, 320, id_o) + op_s(m, 328, id_l) in
          let id_mut = (iterate(op_licm_chk_mut_s, end_i - op_g(m, 296), op_g(m, 296) + (_sm & 0), m) < 0) ? 1 : 0 in
          (is_iv != 0 || id_mut != 0) ? ((j + 1) + (_ud & 0)) : (
            let _sr = op_s(m, 280, rhs_o) + op_s(m, 288, rhs_o + rhs_l) + op_s(m, 312, j) in
            let inv_ok = (iterate(op_licm_rhs_s, rhs_l, rhs_o + (_sr & 0), m) >= 0) ? 1 : 0 in
            let _h = (inv_ok != 0) ? (w28_sttb_p64(le, 24, op_g(m, 296)) + op_s(m, 8, 1)) : 0 in
            (j + 1) + ((_ud + _h) & 0)
          )
        )
      )
    )
  );

effect(mmap)
/// TIR optimizer pass helper: licm s.
fn op_licm_s(idx:int, _i:int, m:int) -> int =
  let n = op_g(m, 0) in
  (idx >= n) ? n : (
    let le = m + o_opt_ln() + idx * 32 in
    (buf_u64(le, 16) != 0 || op_is_for_open(m, buf_u64(le, 0), buf_u64(le, 8)) == 0) ? (idx + 1) : (
      let ci = op_find_close_brace(m, idx + 1) in
      (ci <= idx + 1) ? (idx + 1) : (
        let _0 = op_s(m, 296, idx + 1) + op_s(m, 304, ci) + op_s(m, 336, 1) in
        let _1 = iterate(op_licm_body_s, ci - (idx + 1), idx + 1 + (_0 & 0), m) in
        (idx + 1) + (_1 & 0)
      )
    )
  );

// === Phase 6L: Generalized i64 pow2 strength reduction (2^1..2^62) & intra-block redundant slice_get elimination ===
effect(mmap)
/// TIR optimizer pass helper: sr rskip dig s.
fn op_sr_rskip_dig_s(pos:int, _i:int, m:int) -> int =
  let minp = op_g(m, 472) in
  (pos <= minp) ? pos : (
    (bslice_is_digit(w28_sttb_ub(m + o_opt_buf(), pos - 1)) != 0) ? (pos - 1) : pos
  );

effect(mmap)
/// TIR optimizer pass helper: sr log2 s.
fn op_sr_log2_s(st:int, i:int, _m:int) -> int =
  let v = st >> 8 in
  (v <= 1) ? st : (
    ((v & 1) != 0) ? 0 : (((v >> 1) << 8) | (i + 1))
  );

// Check if line [lo..lo+ll) is `let <id>: i64 = <lhs> * <pow2>;` (pow2 in 2..1<<62)
// Returns shift count (1..62) and stores prefix len (up to ` *`) in st+344; else 0.
// Strictly i64 only (never touches f32 IEEE-754).
effect(mmap)
/// TIR optimizer pass helper: sr match.
fn op_sr_match(m:int, lo:int, ll:int) -> int =
  let bp = m + o_opt_buf() in
  (ll < 16 || op_parse_let(m, lo, ll) == 0) ? 0 : (
    let id_e = op_g(m, 112) + op_g(m, 120) in
    (w28_sttb_ub(bp, id_e) != 58 || w28_sttb_ub(bp, id_e+1) != 32 || w28_sttb_ub(bp, id_e+2) != 105 ||
     w28_sttb_ub(bp, id_e+3) != 54 || w28_sttb_ub(bp, id_e+4) != 52 || w28_sttb_ub(bp, id_e+5) != 32 ||
     w28_sttb_ub(bp, id_e+6) != 61 || w28_sttb_ub(bp, id_e+7) != 32) ? 0 : (
      let endp = lo + ll in
      (w28_sttb_ub(bp, endp - 1) != 59) ? 0 : (
        let _m0 = op_s(m, 472, id_e + 8) in
        let ds = iterate(op_sr_rskip_dig_s, 20, (endp - 1) + (_m0 & 0), m) in
        let dl = (endp - 1) - ds in
        (dl <= 0 || dl > 19 || ds < id_e + 12 ||
         w28_sttb_ub(bp, ds - 3) != 32 || w28_sttb_ub(bp, ds - 2) != 42 || w28_sttb_ub(bp, ds - 1) != 32) ? 0 : (
          let _p = op_s(m, 464, ds) in
          let val = iterate(op_cf_parse_u_s, dl, _p & 0, m) in
          (val <= 1 || (val & (val - 1)) != 0) ? 0 : (
            let sh = iterate(op_sr_log2_s, 63, val << 8, m) & 255 in
            (sh <= 0 || sh > 62) ? 0 : (
              let _0 = op_s(m, 344, (ds - 3) - lo) in
              sh + (_0 & 0)
            )
          )
        )
      )
    )
  );

// Check if line [lo..lo+ll) is `let <id>: i64 = slice_get(...);`
effect(mmap)
/// TIR optimizer pass helper: is let slice get.
fn op_is_let_slice_get(m:int, lo:int, ll:int) -> int =
  let bp = m + o_opt_buf() in
  (ll < 26 || op_parse_let(m, lo, ll) == 0) ? 0 : (
    (op_let_ty_is_i64(m, lo, ll) == 0) ? 0 : (
      let ro = op_g(m, 128) in let rl = op_g(m, 136) in
      (rl < 12 ||
       w28_sttb_ub(bp, ro) != 115 || w28_sttb_ub(bp, ro+1) != 108 || w28_sttb_ub(bp, ro+2) != 105 ||
       w28_sttb_ub(bp, ro+3) != 99 || w28_sttb_ub(bp, ro+4) != 101 || w28_sttb_ub(bp, ro+5) != 95 ||
       w28_sttb_ub(bp, ro+6) != 103 || w28_sttb_ub(bp, ro+7) != 101 || w28_sttb_ub(bp, ro+8) != 116 ||
       w28_sttb_ub(bp, ro+9) != 40) ? 0 : 1
    )
  );

// Check if line [lo..lo+ll) invalidates intra-block slice_get cache
effect(mmap)
/// TIR optimizer pass helper: rload is barrier.
fn op_rload_is_barrier(m:int, lo:int, ll:int) -> int =
  let bp = m + o_opt_buf() in
  (ll <= 0) ? 0 : (
    let c0 = w28_sttb_ub(bp, lo) in
    let ce = w28_sttb_ub(bp, lo + ll - 1) in
    // Braces, control flow, return, assign, slice_set -> barrier
    (ce == 123 || c0 == 125 || c0 == 105 || c0 == 101 || c0 == 119 || c0 == 102 ||
     c0 == 114 || c0 == 97 ||
     (ll >= 9 && c0 == 115 && w28_sttb_ub(bp, lo+6) == 115)) ? 1 : 0
  );

// Pass RL: replace duplicate straight-line `let v2: i64 = slice_get(args);` with `let v2: i64 = v1;`
// (stores rewrite info in o_opt_cp()? No — emits directly in op_emit_one_idx via line flag in st+480..512)
// Uses st+480: valid(0/1), 488: prev_id_o, 496: prev_id_l, 504: prev_rhs_o, 512: prev_rhs_l
// Note: first slice_get (and its bounds check) is ALWAYS preserved!
effect(mmap)
/// TIR optimizer pass helper: rload check emit.
fn op_rload_check_emit(m:int, lo:int, ll:int) -> int =
  (op_is_let_slice_get(m, lo, ll) != 0) ? (
    let id_o = op_g(m, 112) in let id_l = op_g(m, 120) in
    let ro = op_g(m, 128) in let rl = op_g(m, 136) in
    let bp = m + o_opt_buf() in
    let v = op_g(m, 480) in
    let pro = op_g(m, 504) in let prl = op_g(m, 512) in
    (v != 0 && rl == prl && op_match_bytes(m, bp + ro, bp + pro, rl) != 0) ? (
      let pio = op_g(m, 488) in let pil = op_g(m, 496) in
      let _0 = out_slice(m, bp + lo, ro - lo) + out_slice(m, bp + pio, pil) +
               out_b(m, 59) + out_b(m, 10) + op_s(m, 8, 1) in
      1 + (_0 & 0)
    ) : (
      let _0 = op_s(m, 480, 1) + op_s(m, 488, id_o) + op_s(m, 496, id_l) +
               op_s(m, 504, ro) + op_s(m, 512, rl) in
      0 + (_0 & 0)
    )
  ) : (
    let _0 = (op_rload_is_barrier(m, lo, ll) != 0 ||
              op_line_has_effect(m, m + o_opt_buf() + lo, ll) != 0) ? op_s(m, 480, 0) : 0 in
    0 + (_0 & 0)
  );

// Phase 6H: pure i64 constant folding & algebraic simplification
// Strictly matches `let <id>: i64 = <lhs> <op> <rhs>;` (never touches f32!).
// Uses o_opt_st slots:
//   360: prefix len (up to end of `= `)
//   368: rhs start offset in bp
//   376: lhs parsed value, 384: lhs is_int flag (0/1)
//   392: rhs parsed value, 400: rhs is_int flag (0/1)
//   408: folded value, 416: rewrite mode (0=none, 1=emit_int, 2=emit_lhs, 3=emit_rhs)
//   424: lhs_o, 432: lhs_l, 440: rhs_o, 448: rhs_l, 456: op_kind


effect(mmap)
/// TIR optimizer pass helper: cf parse u s.
fn op_cf_parse_u_s(acc:int, i:int, m:int) -> int =
  (acc < 0) ? acc : (
    let pos = op_g(m, 464) + i in
    let c = w28_sttb_ub(m + o_opt_buf(), pos) in
    (bslice_is_digit(c) == 0) ? (0 - 1) : (acc * 10 + (c - 48))
  );

// Parse signed decimal integer in bp[off..off+len). Sets val at st+val_slot; returns 1 if valid integer else 0.
effect(mmap)
/// TIR optimizer pass helper: cf parse int.
fn op_cf_parse_int(m:int, off:int, len:int, val_slot:int) -> int =
  (len <= 0 || len > 18) ? 0 : (
    let bp = m + o_opt_buf() in
    let neg = (w28_sttb_ub(bp, off) == 45) ? 1 : 0 in
    let d_off = off + neg in
    let d_len = len - neg in
    (d_len <= 0 || d_len > 17) ? 0 : (
      let _0 = op_s(m, 464, d_off) in
      let r = iterate(op_cf_parse_u_s, d_len, _0 & 0, m) in
      (r < 0) ? 0 : (
        let v = (neg != 0) ? (0 - r) : r in
        let _1 = op_s(m, val_slot, v) in
        1 + (_1 & 0)
      )
    )
  );

// op_kind: 1=+, 2=-, 3=*, 4=&, 5=|, 6=^, 7=<<, 8=>>, 9===, 10=!=, 11=<, 12=<=, 13=>, 14=>=, 15=/, 16=%
effect(mmap)
/// TIR optimizer pass helper: cf eval.
fn op_cf_eval(ok:int, a:int, b:int) -> int =
  (ok == 1) ? (a + b) :
  (ok == 2) ? (a - b) :
  (ok == 3) ? (a * b) :
  (ok == 4) ? (a & b) :
  (ok == 5) ? (a | b) :
  (ok == 6) ? (a ^ b) :
  (ok == 7 && b >= 0 && b < 64) ? (a << b) :
  (ok == 8 && b >= 0 && b < 64) ? (a >> b) :
  (ok == 9) ? ((a == b) ? 1 : 0) :
  (ok == 10) ? ((a != b) ? 1 : 0) :
  (ok == 11) ? ((a < b) ? 1 : 0) :
  (ok == 12) ? ((a <= b) ? 1 : 0) :
  (ok == 13) ? ((a > b) ? 1 : 0) :
  (ok == 14) ? ((a >= b) ? 1 : 0) :
  (ok == 15 && b != 0 && b != (0 - 1)) ? (a / b) :
  (ok == 16 && b != 0 && b != (0 - 1)) ? (a % b) : 0;

// Phase 6H: reuse existing out_i64(m, v)

// Check line [lo..lo+ll) for `let <id>: i64 = <lhs> <op> <rhs>;`
// Returns rewrite mode (0=none, 1=emit_int(st+408), 2=emit_lhs, 3=emit_rhs)
effect(mmap)
/// Attempt constant folding on a matched TIR instruction pattern.
fn op_cfold_match(m:int, lo:int, ll:int) -> int =
  let bp = m + o_opt_buf() in
  (ll < 16 || op_parse_let(m, lo, ll) == 0) ? 0 : (
    let id_e = op_g(m, 112) + op_g(m, 120) in
    let endp = lo + ll in
    (w28_sttb_ub(bp, id_e) != 58 || w28_sttb_ub(bp, id_e+1) != 32 || w28_sttb_ub(bp, id_e+2) != 105 ||
     w28_sttb_ub(bp, id_e+3) != 54 || w28_sttb_ub(bp, id_e+4) != 52 || w28_sttb_ub(bp, id_e+5) != 32 ||
     w28_sttb_ub(bp, id_e+6) != 61 || w28_sttb_ub(bp, id_e+7) != 32 || w28_sttb_ub(bp, endp - 1) != 59) ? 0 : (
      let rhs_s = id_e + 8 in
      let rhs_e = endp - 1 in
      let rhs_l = rhs_e - rhs_s in
      // lhs must be simple atom (no parens/brackets/spaces)
      let lhs_e = iterate(op_skip_id_s, rhs_l, rhs_s, m) in
      // Allow optional leading '-' on lhs
      let lhs_e2 = (lhs_e == rhs_s && w28_sttb_ub(bp, rhs_s) == 45) ? iterate(op_skip_id_s, rhs_l - 1, rhs_s + 1, m) : lhs_e in
      let lhs_l = lhs_e2 - rhs_s in
      (lhs_l <= 0 || lhs_e2 + 3 >= rhs_e) ? 0 : (
        (w28_sttb_ub(bp, lhs_e2) != 32) ? 0 : (
          let c1 = w28_sttb_ub(bp, lhs_e2 + 1) in
          let c2 = w28_sttb_ub(bp, lhs_e2 + 2) in
          let c3 = w28_sttb_ub(bp, lhs_e2 + 3) in
          let ok =
            (c1 == 43 && c2 == 32) ? 1 :
            (c1 == 45 && c2 == 32) ? 2 :
            (c1 == 42 && c2 == 32) ? 3 :
            (c1 == 38 && c2 == 32) ? 4 :
            (c1 == 124 && c2 == 32) ? 5 :
            (c1 == 94 && c2 == 32) ? 6 :
            (c1 == 60 && c2 == 60 && c3 == 32) ? 7 :
            (c1 == 62 && c2 == 62 && c3 == 32) ? 8 :
            (c1 == 61 && c2 == 61 && c3 == 32) ? 9 :
            (c1 == 33 && c2 == 61 && c3 == 32) ? 10 :
            (c1 == 60 && c2 == 32) ? 11 :
            (c1 == 60 && c2 == 61 && c3 == 32) ? 12 :
            (c1 == 62 && c2 == 32) ? 13 :
            (c1 == 62 && c2 == 61 && c3 == 32) ? 14 :
            (c1 == 47 && c2 == 32) ? 15 :
            (c1 == 37 && c2 == 32) ? 16 : 0 in
          (ok == 0) ? 0 : (
            let op_len = (ok == 7 || ok == 8 || ok == 9 || ok == 10 || ok == 12 || ok == 14) ? 2 : 1 in
            let r2_s = lhs_e2 + 1 + op_len + 1 in
            let r2_e = iterate(op_skip_id_s, rhs_e - r2_s, r2_s, m) in
            let r2_e2 = (r2_e == r2_s && r2_s < rhs_e && w28_sttb_ub(bp, r2_s) == 45) ? iterate(op_skip_id_s, rhs_e - r2_s - 1, r2_s + 1, m) : r2_e in
            (r2_e2 != rhs_e || r2_e2 <= r2_s) ? 0 : (
              let r2_l = r2_e2 - r2_s in
              let _sv = op_s(m, 360, rhs_s - lo) + op_s(m, 424, rhs_s) + op_s(m, 432, lhs_l) + op_s(m, 440, r2_s) + op_s(m, 448, r2_l) + op_s(m, 456, ok) in
              let l_is_i = op_cf_parse_int(m, rhs_s, lhs_l + (_sv & 0), 376) in
              let r_is_i = op_cf_parse_int(m, r2_s, r2_l, 392) in
              let lv = op_g(m, 376) in
              let rv = op_g(m, 392) in
              // Constant folding (both i64 literals, avoiding shift >= 64)
              (l_is_i != 0 && r_is_i != 0 && ((ok != 7 && ok != 8) || (rv >= 0 && rv < 64)) && ((ok != 15 && ok != 16) || (rv != 0 && rv != (0 - 1)))) ? (
                let _v = op_s(m, 408, op_cf_eval(ok, lv, rv)) in
                1 + (_v & 0)
              ) :
              // Algebraic identities: x*0, 0*x, x&0, 0&x -> 0
              ((r_is_i != 0 && rv == 0 && (ok == 3 || ok == 4)) ||
               (l_is_i != 0 && lv == 0 && (ok == 3 || ok == 4))) ? (
                let _v = op_s(m, 408, 0) in 1 + (_v & 0)
              ) :
              // x+0, x-0, x*1, x|0, x^0, x<<0, x>>0 -> x (lhs)
              (r_is_i != 0 && ((rv == 0 && (ok == 1 || ok == 2 || ok == 5 || ok == 6 || ok == 7 || ok == 8)) ||
                               (rv == 1 && ok == 3))) ? 2 :
              // 0+x, 1*x, 0|x, 0^x -> x (rhs)
              (l_is_i != 0 && ((lv == 0 && (ok == 1 || ok == 5 || ok == 6)) ||
                               (lv == 1 && ok == 3))) ? 3 :
              // Phase 6M: pure i64 self-operand algebraic identities (never touches f32!)
              (l_is_i == 0 && r_is_i == 0 && lhs_l > 0 && lhs_l == r2_l &&
               op_match_bytes(m, bp + rhs_s, bp + r2_s, lhs_l) != 0) ? (
                (ok == 2 || ok == 6 || ok == 10 || ok == 11 || ok == 13) ? (
                  let _v = op_s(m, 408, 0) in 1 + (_v & 0)
                ) :
                (ok == 9 || ok == 12 || ok == 14) ? (
                  let _v = op_s(m, 408, 1) in 1 + (_v & 0)
                ) :
                (ok == 4 || ok == 5) ? 2 : 0
              ) : 0
            )
          )
        )
      )
    )
  );

// Emit single line index `idx` with optional const-fold / alg-id + strength reduction + copy propagation
effect(mmap)
/// Emit one indexed TIR instruction into the output buffer.
fn op_emit_one_idx(m:int, idx:int) -> int =
  let le = m + o_opt_ln() + idx * 32 in
  let lo = buf_u64(le, 0) in let ll = buf_u64(le, 8) in
  let bp = m + o_opt_buf() in
  (op_rload_check_emit(m, lo, ll) != 0) ? 0 :
  let cf = op_cfold_match(m, lo, ll) in
  (cf > 0) ? (
    let plen = op_g(m, 360) in
    let _0 = out_slice(m, bp + lo, plen) in
    let _1 = (cf == 1) ? w28_sttb_out_i64(m, op_g(m, 408)) :
             (cf == 2) ? out_slice(m, bp + op_g(m, 424), op_g(m, 432)) :
                         out_slice(m, bp + op_g(m, 440), op_g(m, 448)) in
    let _2 = out_b(m, 59) + out_b(m, 10) + op_s(m, 8, 1) in
    (_0 + _1 + _2) & 0
  ) : (
    let sh = op_sr_match(m, lo, ll) in
    (sh > 0) ? (
      let plen = op_g(m, 344) in
      let _0 = out_slice(m, bp + lo, plen) +
               out_b(m, 32) + out_b(m, 60) + out_b(m, 60) + out_b(m, 32) +
               w28_sttb_out_i64(m, sh) + out_b(m, 59) + out_b(m, 10) + op_s(m, 8, 1) in
      _0 & 0
    ) : (
      let sub_start = (op_parse_let(m, lo, ll) != 0) ? op_g(m, 128) : lo in
      let _0 = op_s(m, 184, lo + ll) + op_s(m, 192, sub_start) in
      let _1 = iterate(op_emit_line_cp_s, ll + 2, lo + (_0 & 0), m) in
      let _2 = out_b(m, 10) in
      (_1 + _2) & 0
    )
  );

// Emit any live lines hoisted to loop_key (idx + 1)
effect(mmap)
/// Emit one hoisted TIR instruction step.
fn op_emit_hoisted_s(j:int, _i:int, m:int) -> int =
  let n = op_g(m, 0) in
  (j >= n) ? n : (
    let le = m + o_opt_ln() + j * 32 in
    let _0 = (buf_u64(le, 16) == 0 && buf_u64(le, 24) == op_g(m, 352)) ? op_emit_one_idx(m, j) : 0 in
    (j + 1) + (_0 & 0)
  );

// Phase 6I: constant branch folding for `if (<int_lit>) { ... } [else { ... }]`
// Strictly preserves all side-effects and slice bounds-checks inside the taken branch.
effect(mmap)
/// Mark one dead TIR instruction step for elimination.
fn op_mark_dead_s(j:int, _i:int, m:int) -> int =
  let end_j = op_g(m, 472) in
  (j > end_j) ? j : (
    let le = m + o_opt_ln() + j * 32 in
    let _0 = w28_sttb_p64(le, 16, 1) in
    (j + 1) + (_0 & 0)
  );

effect(mmap)
/// Mark a range of dead TIR instructions for elimination.
fn op_mark_dead_range(m:int, lo_i:int, hi_i:int) -> int =
  (hi_i < lo_i) ? 0 : (
    let _0 = op_s(m, 472, hi_i) in
    let _1 = iterate(op_mark_dead_s, (hi_i - lo_i) + 1, lo_i + (_0 & 0), m) in
    _1 & 0
  );

// Returns 1 if line is `else {` (6 bytes)
effect(mmap)
/// Check whether a TIR line opens an else branch.
fn op_is_else_open(m:int, lo:int, ll:int) -> int =
  let bp = m + o_opt_buf() in
  (ll == 6 && w28_sttb_ub(bp, lo) == 101 && w28_sttb_ub(bp, lo+1) == 108 &&
   w28_sttb_ub(bp, lo+2) == 115 && w28_sttb_ub(bp, lo+3) == 101 &&
   w28_sttb_ub(bp, lo+4) == 32 && w28_sttb_ub(bp, lo+5) == 123) ? 1 : 0;

// Returns 1 if line is `if (<signed_int_lit>) {` and stores value in st+480
effect(mmap)
/// Check whether a TIR conditional has a compile-time constant condition.
fn op_is_const_if(m:int, lo:int, ll:int) -> int =
  let bp = m + o_opt_buf() in
  // Minimum `if (0) {` is 8 bytes
  (ll < 8 || w28_sttb_ub(bp, lo) != 105 || w28_sttb_ub(bp, lo+1) != 102 || w28_sttb_ub(bp, lo+2) != 32 ||
   w28_sttb_ub(bp, lo+3) != 40 || w28_sttb_ub(bp, lo + ll - 3) != 41 || w28_sttb_ub(bp, lo + ll - 2) != 32 ||
   w28_sttb_ub(bp, lo + ll - 1) != 123) ? 0 :
    op_cf_parse_int(m, lo + 4, ll - 7, 480);

effect(mmap)
/// Perform one boolean/branch constant-folding step on TIR.
fn op_bfold_s(idx:int, _i:int, m:int) -> int =
  let n = op_g(m, 0) in
  (idx >= n) ? n : (
    let le = m + o_opt_ln() + idx * 32 in
    (buf_u64(le, 16) != 0) ? (idx + 1) : (
      let lo = buf_u64(le, 0) in let ll = buf_u64(le, 8) in
      (op_is_const_if(m, lo, ll) == 0) ? (idx + 1) : (
        let cv = op_g(m, 480) in
        let c1 = op_find_close_brace(m, idx + 1) in
        (c1 <= idx || c1 >= n) ? (idx + 1) : (
          let ce1 = m + o_opt_ln() + c1 * 32 in
          let has_else = (c1 + 1 < n) ? (
            let e_ln = m + o_opt_ln() + (c1 + 1) * 32 in
            (buf_u64(e_ln, 16) == 0) ? op_is_else_open(m, buf_u64(e_ln, 0), buf_u64(e_ln, 8)) : 0
          ) : 0 in
          (has_else != 0) ? (
            let c2 = op_find_close_brace(m, c1 + 2) in
            (c2 <= c1 + 1 || c2 >= n) ? (idx + 1) : (
              (cv != 0) ? (
                // if (1) { A }\nelse { B } -> keep A, drop `if (1) {` and `}\nelse { B }`
                let _0 = w28_sttb_p64(le, 16, 1) + op_mark_dead_range(m, c1, c2) + op_s(m, 8, 1) in
                (c2 + 1) + (_0 & 0)
              ) : (
                // if (0) { A }\nelse { B } -> drop `if (0) { A }\nelse {` and `}`, keep B
                let ce2 = m + o_opt_ln() + c2 * 32 in
                let _0 = op_mark_dead_range(m, idx, c1 + 1) + w28_sttb_p64(ce2, 16, 1) + op_s(m, 8, 1) in
                (c2 + 1) + (_0 & 0)
              )
            )
          ) : (
            (cv != 0) ? (
              // if (1) { A } -> keep A, drop `if (1) {` and `}`
              let _0 = w28_sttb_p64(le, 16, 1) + w28_sttb_p64(ce1, 16, 1) + op_s(m, 8, 1) in
              (c1 + 1) + (_0 & 0)
            ) : (
              // if (0) { A } -> drop entire block
              let _0 = op_mark_dead_range(m, idx, c1) + op_s(m, 8, 1) in
              (c1 + 1) + (_0 & 0)
            )
          )
        )
      )
    )
  );

effect(mmap)
/// Run one optimization pass round over the lowered TIR instruction buffer.
fn opt_tir_round(m:int) -> int =
  let blen = w28_sttb_st_g(m, 16) in
  (blen <= 0 || blen >= 520000) ? 0 : (
    let _cp = sttb_copy_n(m + o_opt_buf(), 0, m + w28_sttb_o_out(), 0, blen) in
    let n = op_split_lines(m, blen + (_cp & 0)) in
    let _s0 = op_s(m, 8, 0) + op_s(m, 16, 0 - 1) + op_s(m, 32, 0) + op_s(m, 64, 0) + op_s(m, 480, 0) in
    let _a = iterate(op_unreach_s, n, _s0 & 0, m) in
    let _g = iterate(op_unwrap_guard_s, n, _a & 0, m) in
    let _b = iterate(op_bfold_s, n, _g & 0, m) in
    let _ra = iterate(op_rassign_s, n, _b & 0, m) in
    let _d0 = iterate(op_dce_s, n, _ra & 0, m) in
    let _c = iterate(op_cp_collect_s, n, _d0 & 0, m) in
    let _d = iterate(op_dce_s, n, _c & 0, m) in
    let _l = iterate(op_licm_s, n, _d & 0, m) in
    let _rs = w28_sttb_st_s(m, 16, 0) + op_s(m, 480, 0) in
    let _r = iterate(op_rebuild_s, n, (_l + _rs) & 0, m) in
    op_g(m, 8) + (_r & 0)
  );

effect(mmap)
/// Execute one loop step of the TIR optimization round.
fn opt_tir_round_s(cont:int, _i:int, m:int) -> int =
  (cont == 0) ? 0 : opt_tir_round(m);

effect(mmap)
/// Apply post-optimization cleanup and dead-code removal on TIR output.
fn opt_tir_post(m:int) -> int =
  (buf_u64(m + o_opt_no(), 0) != 0) ? 0 : (
    let _0 = iterate(opt_tir_round_s, 12, 1, m) in
    0 + (_0 & 0)
  );


/// Validate the exact lowered TIR with the same parser used by the backend.
effect(mmap) fn validate_lowered_tir(m:int, vm:int, proof_only:int) -> int =
  let n = w28_sttb_st_g(m, 16) in
  (n <= 0 || n > 262144) ? 23 : (
    let copied = sttb_copy_n(vm, 0, m + w28_sttb_o_out(), 0, n) in
    (proof_only != 0) ? tir_frontend_prove_surface(vm + (copied & 0), n) :
      tir_frontend_validate(vm + (copied & 0), n)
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

/// Type-check one helper under its declared formals, independent of all callers.
effect(mmap) fn p2_prove_decl_s(done:int, fi:int, m:int) -> int =
  (done != 0 || p2_g(m, 0) != 0) ? 1 : (
    let prefix = p2_g(m, 496) in
    let vm = p2_g(m, 504) in
    let clean = p2_reset_expansion(m, prefix) in
    let a = p2_root_header(m + (clean & 0)) + p2_s(m, 184, fi) in
    let fe = m + o_fns() + fi * 576 in
    let params = iterate(p2_proof_param_s, buf_u64(fe, 8), a & 0, m) in
    let end = p2_g(m, 24) in
    let reset = p2_s(m, 88, end) + p2_s(m, 96, end) + p2_s(m, 72, 2) in
    let enter = p2_enter_call_frame(m, fi, 0, 1 + ((params + reset) & 0)) in
    // The caller is artificial: discard only its unused result reference,
    // not the helper body, typed result writes, or nested calls.
    let discard = w28_sttb_p64(m + o_cstk() + (enter & 0), 24, 0) in
    let expanded = p2_expand_complete(m + (discard & 0)) in
    let finish = (expanded == 0) ? (src_b4(m, 114, 101, 116, 117) + src_b4(m, 114, 110, 32, 48) + src_b4(m, 59, 10, 125, 10)) & 0 : 0 in
    let raw = (expanded != 0) ? expanded : (p2_g(m, 0) != 0) ? p2_g(m, 0) :
      lower_buf(m, p2_g(m, 64) + (finish & 0)) in
    let rc = (raw != 0) ? raw : validate_lowered_tir(m, vm, 1) in
    (rc == 0) ? 0 : (let err = p2_err(m, rc) in 1 + (err & 0))
  );

/// Prove all source bodies, one isolated raw root at a time, before main expansion.
effect(mmap) fn p2_prove_declarations(m:int, prefix:int, vm:int) -> int =
  let a = p2_s(m, 496, prefix) + p2_s(m, 504, vm) in
  let done = iterate(p2_prove_decl_s, p2_g(m, 40), a & 0, m) in
  p2_g(m, 0) + (done & 0);

/// Run the full v4 surface-to-TIR lowering and optimization pipeline on a source buffer.
effect(openat, read, close, mmap, write) fn compile_file_v4(m:int, path_p:int) -> int =
  let rc1 = resolve_imports(m, path_p) in
  (rc1 != 0) ? rc1 : (
    let requested = buf_u64(m + o_opt_no(), 0) in
    let a = w28_sttb_p64(m + o_opt_no(), 0, 1) in
    let rc2 = p2_collect_declarations(m + (a & 0)) in
    (rc2 != 0) ? rc2 : (
      let prefix = p2_g(m, 64) in
      let vm = sys_mmap_rw(2097152) in
      let decl_rc = (vm <= 0) ? 10 : p2_prove_declarations(m, prefix, vm) in
      let main_rc = (decl_rc != 0) ? decl_rc : p2_expand_main(m, prefix) in
      let n = p2_g(m, 64) in
      let raw_rc = (main_rc != 0) ? main_rc : lower_buf(m, n) in
      let check_rc = (raw_rc != 0) ? raw_rc : validate_lowered_tir(m, vm, 1) in
      let z = w28_sttb_p64(m + o_opt_no(), 0, requested) in
      (check_rc != 0) ? check_rc : (requested != 0) ? 0 : (
        // Preserve the established optimized lowering after all raw typed
        // expressions and independently checked source bodies are validated.
        let opt_rc = lower_buf(m, n + (z & 0)) in
        let post_rc = (opt_rc != 0) ? opt_rc : opt_tir_post(m) in
        (post_rc != 0) ? post_rc : validate_lowered_tir(m, vm, 0)
      )
    )
  );

// === CLI helpers ===
effect(mmap)
/// Surface-to-TIR bridge helper: is flag selftest.
fn w28_sttb_is_flag_selftest(p:int) -> int =
  (buf_u64(p, 0) == 7310580710873705773 && buf_u64(p, 3) == 32777976880196709) ? 1 : 0;

effect(mmap)
/// Surface-to-TIR bridge helper: is flag check.
fn w28_sttb_is_flag_check(p:int) -> int =
  (buf_u64(p, 0) == 30227109702217005) ? 1 : 0;

effect(mmap)
/// Check whether a CLI argument matches the --no-opt flag.
fn is_flag_no_opt(p:int) -> int =
  (buf_u64(p, 0) == 8390328346724937005 && buf_u64(p, 1) == 32774720104394285) ? 1 : 0;

effect(openat, read, close, mmap)
/// Surface-to-TIR bridge helper: read file.
effect(openat, write, close, mmap)
/// Surface-to-TIR bridge helper: write file.
fn w28_sttb_write_file(m:int, path_p:int, len:int) -> int =
  let fd = sys_openat(0 - 100, path_p, 655937, 420) in
  (fd < 0) ? (0 - 1) : (
    let w = sys_write(fd, m + w28_sttb_o_out(), len) in
    let _c = sys_close(fd) in
    (w != len) ? (0 - 1) : (0 + (_c & 0))
  );

effect(write, mmap)
/// Surface-to-TIR bridge helper: emit ok.
fn w28_sttb_emit_ok(m:int) -> int =
  let p = m + w28_sttb_o_st() + 8192 in
  // "GS_SURFACE_TO_TIR_OK\n" (21 bytes)
  let _0 = w28_sttb_p64(p, 0, 4703537387259515719) + w28_sttb_p64(p, 8, 5283953057135019331) +
           w28_sttb_sb(p, 16, 82) + w28_sttb_sb(p, 17, 95) + w28_sttb_sb(p, 18, 79) + w28_sttb_sb(p, 19, 75) + w28_sttb_sb(p, 20, 10) in
  let _w = sys_write(1, p + (_0 & 0), 21) in
  (_w == 21) ? 0 : 10;

effect(mmap)
/// Populate the embedded surface GS fixture buffer for bridge self-testing.
fn fill_selftest(m:int) -> int =
  // "fn main()->int{let x:int=2+3*4;return x;}" (41 bytes)
  let _0 = w28_sttb_p64(m, 0, 2913381876118875750) in
  let _1 = w28_sttb_p64(m, 8, 7816969595792534825) in
  let _2 = w28_sttb_p64(m, 16, 8389758855682225253) in
  let _3 = w28_sttb_p64(m, 24, 8231230099801453117) in
  let _4 = w28_sttb_p64(m, 32, 4285210704181818469) + w28_sttb_sb(m, 40, 125) in
  41 + ((_0 + _1 + _2 + _3 + _4) & 0);

effect(mmap)
/// Permanent regression guard for str slice pack, bounds-checked byte load, eq, and empty/overflow fail-closed rejection.
fn w28_sttb_str_selftest(m:int) -> int =
  let slot = m + w28_sttb_o_st() + 8256 in
  let slot2 = m + w28_sttb_o_st() + 8272 in
  let data = m + w28_sttb_o_st() + 8288 in
  let data2 = m + w28_sttb_o_st() + 8296 in
  let _w = (buf_set_u64(data, 0, 21319) & 0) +
           w28_sttb_sb(data2, 0, 71) + w28_sttb_sb(data2, 1, 83) + w28_sttb_sb(data2, 2, 88) in
  (w28_sttb_str_pack(slot, data, 2, 3) != 0) ? 61 :
  (w28_sttb_str_pack(slot2, data2, 2, 3) != 0) ? 67 :
  (w28_sttb_str_eq(m, slot, slot2) != 1) ? 68 :
  (w28_sttb_str_pack(slot2, data2, 3, 3) != 0 || w28_sttb_str_eq(m, slot, slot2) != 0) ? 69 :
  (w28_sttb_str_eq(m, 0, slot2) != (0 - 1)) ? 70 :
  (w28_sttb_str_ptr(slot) != data || w28_sttb_str_len(slot) != 2) ? 62 :
  (w28_sttb_str_byte(slot, 0) != 71 || w28_sttb_str_byte(slot, 1) != 83) ? 63 :
  (w28_sttb_str_byte(slot, 2) != (0 - 1) || w28_sttb_str_byte(slot, 0 - 1) != (0 - 1)) ? 64 :
  (w28_sttb_str_pack(slot, data, 0, 3) != 0 || w28_sttb_str_byte(slot, 0) != (0 - 1)) ? 65 :
  (w28_sttb_str_pack(slot2, data2, 0, 3) != 0 || w28_sttb_str_eq(m, slot, slot2) != 1) ? 71 :
  (w28_sttb_str_pack(slot, data, 4, 3) != (0 - 1) || w28_sttb_str_pack(slot, data, 0 - 1, 3) != (0 - 1) || w28_sttb_str_pack(slot, 0, 1, 3) != (0 - 1)) ? 66 :
  0 + (_w & 0);

effect(openat, read, write, close, mmap, exit_group)
/// Surface-to-TIR bridge CLI entrypoint dispatching lowering, check, and selftest modes.
fn main(argc_dummy:int) -> int =
  let argc = cli_argc() in
  let m = sys_mmap_rw(4194304) in
  (m <= 0) ? sys_exit(10) :
  (argc < 2) ? sys_exit(2) :
  let a1 = cli_argv_ptr(1) in
  (w28_sttb_is_flag_selftest(a1) != 0) ? (
    let slen = fill_selftest(m) in
    let rc = lower_buf(m, slen) in
    let src_rc = w28_sttb_str_selftest(m) in
    sys_exit((rc == 0 && src_rc == 0 && w28_sttb_st_g(m, 16) > 20) ? w28_sttb_emit_ok(m) : (rc != 0 ? rc : (src_rc != 0 ? src_rc : 32)))
  ) :
  (w28_sttb_is_flag_check(a1) != 0 && argc >= 3) ? (
    let rc = compile_file_v4(m, cli_argv_ptr(2)) in
    sys_exit((rc == 0) ? w28_sttb_emit_ok(m) : rc)
  ) :
  (is_flag_no_opt(a1) != 0 && argc >= 4) ? (
    let _no = w28_sttb_p64(m + o_opt_no(), 0, 1) in
    let rc = compile_file_v4(m, cli_argv_ptr(2)) in
    (rc != 0) ? sys_exit(rc + (_no & 0)) : (
      let wr = w28_sttb_write_file(m, cli_argv_ptr(3), w28_sttb_st_g(m, 16)) in
      sys_exit((wr == 0) ? w28_sttb_emit_ok(m) : 10)
    )
  ) :
  (argc >= 3) ? (
    let rc = compile_file_v4(m, cli_argv_ptr(1)) in
    (rc != 0) ? sys_exit(rc) : (
      let wr = w28_sttb_write_file(m, cli_argv_ptr(2), w28_sttb_st_g(m, 16)) in
      sys_exit((wr == 0) ? w28_sttb_emit_ok(m) : 10)
    )
  ) : sys_exit(2);
