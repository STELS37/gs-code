// tools/gs-typed-ir/gs_surface_to_tir_bridge.gs
// Revolution 2.0 Phase 6B: Pure-GS Zero-Libc Bridge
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

// === Arena Layout (2 MiB) ===
// 0..262143       : src_buf (256 KiB)
// 262144..786431  : out_buf (512 KiB)
// 786432..794623  : enums[256] * 32B (qual_hash, short_hash, val, used)
// 794624..802815  : slices[128] * 64B (name_hash, slice_len, used, ...)
// 802816..819199  : state (16 KiB)
// 819200..884735  : expr_pool (64 KiB)

fn o_out() -> int = 262144;
fn o_enums() -> int = 786432;
fn o_slices() -> int = 794624;
fn o_st() -> int = 802816;
fn o_pool() -> int = 819200;

effect(mmap) fn ub(p:int, o:int) -> int = buf_byte(p, o) & 255;
effect(mmap) fn sb(p:int, o:int, v:int) -> int = buf_set_byte(p, o, v & 255) & 0;

effect(mmap)
fn g32(p:int, o:int) -> int =
  ub(p, o) | (ub(p, o + 1) << 8) | (ub(p, o + 2) << 16) | (ub(p, o + 3) << 24);

effect(mmap)
fn g64(p:int, o:int) -> int =
  (g32(p, o) & 4294967295) | ((g32(p, o + 4) & 4294967295) << 32);

effect(mmap)
fn p32(p:int, o:int, v:int) -> int =
  (sb(p, o, v) + sb(p, o + 1, v >> 8) + sb(p, o + 2, v >> 16) + sb(p, o + 3, v >> 24)) & 0;

effect(mmap)
fn p64(p:int, o:int, v:int) -> int =
  (p32(p, o, v) + p32(p, o + 4, v >> 32)) & 0;

effect(mmap) fn st_g(m:int, o:int) -> int = g64(m + o_st(), o);
effect(mmap) fn st_s(m:int, o:int, v:int) -> int = p64(m + o_st(), o, v);

effect(mmap)
fn fail_err(m:int, code:int) -> int =
  (st_g(m, 24) == 0) ? st_s(m, 24, code) : 0;

effect(mmap)
fn zero_mem_s(st:int, i:int, args:int) -> int =
  sb(g64(args, 0), i, 0) + st;

effect(mmap)
fn zero_mem(m:int, dst:int, n:int) -> int =
  let _0 = p64(m + o_st() + 4096, 0, dst) in
  iterate(zero_mem_s, n, _0 & 0, m + o_st() + 4096);

effect(mmap)
fn copy_bytes_s(st:int, i:int, args:int) -> int =
  let dst = g64(args, 0) in
  let src = g64(args, 8) in
  sb(dst, i, ub(src, i)) + st;

effect(mmap)
fn copy_bytes(m:int, dst:int, src:int, n:int) -> int =
  (n <= 0) ? 0 : (
    let _0 = p64(m + o_st() + 4128, 0, dst) + p64(m + o_st() + 4128, 8, src) in
    iterate(copy_bytes_s, n, _0 & 0, m + o_st() + 4128)
  );

// === Output Buffer Writers ===
effect(mmap)
fn out_b(m:int, ch:int) -> int =
  let len = st_g(m, 16) in
  (len >= 524000) ? fail_err(m, 10) :
  (sb(m + o_out(), len, ch) + st_s(m, 16, len + 1)) & 0;

effect(mmap)
fn out_slice(m:int, src:int, len:int) -> int =
  let cur = st_g(m, 16) in
  (len <= 0) ? 0 :
  (cur + len >= 524000) ? fail_err(m, 10) :
  (copy_bytes(m, m + o_out() + cur, src, len) + st_s(m, 16, cur + len)) & 0;

effect(mmap)
fn out_pool(m:int, off:int, len:int) -> int =
  out_slice(m, m + o_pool() + off, len);

effect(mmap)
fn out_b2(m:int, a:int, b:int) -> int =
  (out_b(m, a) + out_b(m, b)) & 0;

effect(mmap)
fn out_b3(m:int, a:int, b:int, c:int) -> int =
  (out_b(m, a) + out_b(m, b) + out_b(m, c)) & 0;

effect(mmap)
fn out_b4(m:int, a:int, b:int, c:int, d:int) -> int =
  (out_b2(m, a, b) + out_b2(m, c, d)) & 0;

effect(mmap)
fn out_b6(m:int, a:int, b:int, c:int, d:int, e:int, f:int) -> int =
  (out_b3(m, a, b, c) + out_b3(m, d, e, f)) & 0;

// Format signed decimal i64 into expr_pool, return (off in st+144, len in st+152)
effect(mmap)
fn fmt_u64_step(st:int, _i:int, m:int) -> int =
  let v = g64(m + o_st(), 200) in
  let cnt = g64(m + o_st(), 208) in
  (v == 0 && cnt > 0) ? st : (
    let d = v % 10 in
    let _0 = sb(m + o_st() + 512, cnt, 48 + d) in
    let _1 = p64(m + o_st(), 200, v / 10) + p64(m + o_st(), 208, cnt + 1) in
    st + ((_0 + _1) & 0)
  );

effect(mmap)
fn fmt_u64_rev_s(st:int, i:int, m:int) -> int =
  let cnt = g64(m + o_st(), 208) in
  let base = g64(m + o_st(), 216) in
  (i >= cnt) ? st : (
    sb(m + o_pool(), base + i, ub(m + o_st() + 512, cnt - 1 - i)) + st
  );

effect(mmap)
fn pool_fmt_i64(m:int, val:int) -> int =
  let pcur = st_g(m, 136) in
  let is_neg = (val < 0) ? 1 : 0 in
  let uv = (is_neg != 0) ? (0 - val) : val in
  let _0 = (is_neg != 0) ? sb(m + o_pool(), pcur, 45) : 0 in
  let dbase = pcur + is_neg in
  let _1 = p64(m + o_st(), 200, uv) + p64(m + o_st(), 208, 0) + p64(m + o_st(), 216, dbase) in
  let _2 = iterate(fmt_u64_step, 24, (_0 + _1) & 0, m) in
  let cnt = g64(m + o_st(), 208) in
  let _3 = iterate(fmt_u64_rev_s, cnt, _2 & 0, m) in
  let total = is_neg + cnt in
  let _4 = st_s(m, 136, pcur + total) + st_s(m, 144, pcur) + st_s(m, 152, total) in
  (_3 + _4) & 0;

effect(mmap)
fn out_i64(m:int, val:int) -> int =
  let _0 = pool_fmt_i64(m, val) in
  out_pool(m, st_g(m, 144), st_g(m, 152)) + (_0 & 0);

// === Pool helpers ===
effect(mmap)
fn pool_copy(m:int, src:int, len:int) -> int =
  let pcur = st_g(m, 136) in
  (pcur + len >= 65000) ? (let _e = fail_err(m, 10) in 0) : (
    let _0 = copy_bytes(m, m + o_pool() + pcur, src, len) in
    let _1 = st_s(m, 136, pcur + len) + st_s(m, 144, pcur) + st_s(m, 152, len) in
    (_0 + _1) & 0
  );

effect(mmap)
fn pool_set_tmp(m:int, tid:int) -> int =
  let pcur = st_g(m, 136) in
  let _0 = sb(m + o_pool(), pcur, 95) + sb(m + o_pool(), pcur + 1, 116) in
  let _1 = st_s(m, 136, pcur + 2) in
  let _2 = pool_fmt_i64(m, tid) in
  let len = 2 + st_g(m, 152) in
  let _3 = st_s(m, 144, pcur) + st_s(m, 152, len) in
  (_0 + _1 + _2 + _3) & 0;

effect(mmap)
fn out_tmp_decl_open(m:int, tid:int) -> int =
  // "let _t<tid>: i64 = "
  let _0 = out_b4(m, 108, 101, 116, 32) + out_b2(m, 95, 116) + out_i64(m, tid) in
  let _1 = out_b6(m, 58, 32, 105, 54, 52, 32) + out_b2(m, 61, 32) in
  (_0 + _1) & 0;

// === Hashing ===
effect(mmap)
fn fnv_byte(h:int, b:int) -> int = (h ^ (b & 255)) * 1099511628211;

effect(mmap)
fn hash_slice_s(h:int, i:int, args:int) -> int =
  fnv_byte(h, ub(g64(args, 0), i));

effect(mmap)
fn hash_slice(m:int, ptr:int, len:int) -> int =
  let _0 = p64(m + o_st() + 4160, 0, ptr) in
  iterate(hash_slice_s, len, 1469598103934665603 + (_0 & 0), m + o_st() + 4160);

// === Keyword checks (length + bytes) ===
effect(mmap) fn is_kw_fn(p:int, l:int) -> int = (l == 2 && ub(p, 0) == 102 && ub(p, 1) == 110) ? 1 : 0;
effect(mmap) fn is_kw_if(p:int, l:int) -> int = (l == 2 && ub(p, 0) == 105 && ub(p, 1) == 102) ? 1 : 0;
effect(mmap) fn is_kw_in(p:int, l:int) -> int = (l == 2 && ub(p, 0) == 105 && ub(p, 1) == 110) ? 1 : 0;
effect(mmap) fn is_kw_let(p:int, l:int) -> int = (l == 3 && ub(p, 0) == 108 && ub(p, 1) == 101 && ub(p, 2) == 116) ? 1 : 0;
effect(mmap) fn is_kw_for(p:int, l:int) -> int = (l == 3 && ub(p, 0) == 102 && ub(p, 1) == 111 && ub(p, 2) == 114) ? 1 : 0;
effect(mmap) fn is_kw_get(p:int, l:int) -> int = (l == 3 && ub(p, 0) == 103 && ub(p, 1) == 101 && ub(p, 2) == 116) ? 1 : 0;
effect(mmap) fn is_kw_set(p:int, l:int) -> int = (l == 3 && ub(p, 0) == 115 && ub(p, 1) == 101 && ub(p, 2) == 116) ? 1 : 0;
effect(mmap) fn is_kw_int(p:int, l:int) -> int = (l == 3 && ub(p, 0) == 105 && ub(p, 1) == 110 && ub(p, 2) == 116) ? 1 : 0;
effect(mmap) fn is_kw_i64(p:int, l:int) -> int = (l == 3 && ub(p, 0) == 105 && ub(p, 1) == 54 && ub(p, 2) == 52) ? 1 : 0;
effect(mmap) fn is_kw_f32(p:int, l:int) -> int = (l == 3 && ub(p, 0) == 102 && ub(p, 1) == 51 && ub(p, 2) == 50) ? 1 : 0;
effect(mmap) fn is_kw_ptr(p:int, l:int) -> int = (l == 3 && ub(p, 0) == 112 && ub(p, 1) == 116 && ub(p, 2) == 114) ? 1 : 0;
effect(mmap) fn is_kw_enum(p:int, l:int) -> int = (l == 4 && ub(p, 0) == 101 && ub(p, 1) == 110 && ub(p, 2) == 117 && ub(p, 3) == 109) ? 1 : 0;
effect(mmap) fn is_kw_else(p:int, l:int) -> int = (l == 4 && ub(p, 0) == 101 && ub(p, 1) == 108 && ub(p, 2) == 115 && ub(p, 3) == 101) ? 1 : 0;
effect(mmap) fn is_kw_while(p:int, l:int) -> int = (l == 5 && ub(p, 0) == 119 && ub(p, 1) == 104 && ub(p, 2) == 105 && ub(p, 3) == 108 && ub(p, 4) == 101) ? 1 : 0;
effect(mmap) fn is_kw_slice(p:int, l:int) -> int = (l == 5 && ub(p, 0) == 115 && ub(p, 1) == 108 && ub(p, 2) == 105 && ub(p, 3) == 99 && ub(p, 4) == 101) ? 1 : 0;
effect(mmap) fn is_kw_arena(p:int, l:int) -> int = (l == 5 && ub(p, 0) == 97 && ub(p, 1) == 114 && ub(p, 2) == 101 && ub(p, 3) == 110 && ub(p, 4) == 97) ? 1 : 0;
effect(mmap) fn is_kw_struct(p:int, l:int) -> int = (l == 6 && ub(p, 0) == 115 && ub(p, 1) == 116 && ub(p, 2) == 114 && ub(p, 3) == 117 && ub(p, 4) == 99 && ub(p, 5) == 116) ? 1 : 0;
effect(mmap) fn is_kw_return(p:int, l:int) -> int = (l == 6 && ub(p, 0) == 114 && ub(p, 1) == 101 && ub(p, 2) == 116 && ub(p, 3) == 117 && ub(p, 4) == 114 && ub(p, 5) == 110) ? 1 : 0;
effect(mmap) fn is_kw_assign(p:int, l:int) -> int = (l == 6 && ub(p, 0) == 97 && ub(p, 1) == 115 && ub(p, 2) == 115 && ub(p, 3) == 105 && ub(p, 4) == 103 && ub(p, 5) == 110) ? 1 : 0;
effect(mmap) fn is_kw_slice_get(p:int, l:int) -> int =
  (l == 9 && ub(p, 0) == 115 && ub(p, 1) == 108 && ub(p, 2) == 105 && ub(p, 3) == 99 && ub(p, 4) == 101 && ub(p, 5) == 95 && ub(p, 6) == 103 && ub(p, 7) == 101 && ub(p, 8) == 116) ? 1 : 0;
effect(mmap) fn is_kw_slice_set(p:int, l:int) -> int =
  (l == 9 && ub(p, 0) == 115 && ub(p, 1) == 108 && ub(p, 2) == 105 && ub(p, 3) == 99 && ub(p, 4) == 101 && ub(p, 5) == 95 && ub(p, 6) == 115 && ub(p, 7) == 101 && ub(p, 8) == 116) ? 1 : 0;
effect(mmap) fn is_kw_while_bounded(p:int, l:int) -> int =
  (l == 13 && ub(p, 0) == 119 && ub(p, 1) == 104 && ub(p, 2) == 105 && ub(p, 3) == 108 && ub(p, 4) == 101 && ub(p, 5) == 95 && ub(p, 6) == 98 && ub(p, 7) == 111 && ub(p, 8) == 117 && ub(p, 9) == 110 && ub(p, 10) == 100 && ub(p, 11) == 101 && ub(p, 12) == 100) ? 1 : 0;

// === Symbol tables: enums & slices ===
effect(mmap)
fn add_enum(m:int, qh:int, sh:int, val:int) -> int =
  let n = st_g(m, 32) in
  (n >= 256) ? fail_err(m, 32) : (
    let e = m + o_enums() + n * 32 in
    let _0 = p64(e, 0, qh) + p64(e, 8, sh) + p64(e, 16, val) + p64(e, 24, 1) in
    (st_s(m, 32, n + 1) + _0) & 0
  );

effect(mmap)
fn find_enum_qual_s(res:int, i:int, m:int) -> int =
  (res >= 0 || i >= st_g(m, 32)) ? res : (
    let e = m + o_enums() + i * 32 in
    (g64(e, 0) == st_g(m, 80)) ? i : res
  );

effect(mmap)
fn find_enum_short_s(res:int, i:int, m:int) -> int =
  (res >= 0 || i >= st_g(m, 32)) ? res : (
    let e = m + o_enums() + i * 32 in
    (g64(e, 8) == st_g(m, 80)) ? i : res
  );

effect(mmap)
fn find_enum_qual(m:int, h:int) -> int =
  let _0 = st_s(m, 80, h) in
  iterate(find_enum_qual_s, st_g(m, 32), (0 - 1) + (_0 & 0), m);

effect(mmap)
fn find_enum_short(m:int, h:int) -> int =
  let _0 = st_s(m, 80, h) in
  iterate(find_enum_short_s, st_g(m, 32), (0 - 1) + (_0 & 0), m);

effect(mmap)
fn add_slice(m:int, h:int, slen:int) -> int =
  let n = st_g(m, 40) in
  (n >= 128) ? fail_err(m, 32) : (
    let e = m + o_slices() + n * 64 in
    let _0 = p64(e, 0, h) + p64(e, 8, slen) + p64(e, 16, 1) in
    (st_s(m, 40, n + 1) + _0) & 0
  );

effect(mmap)
fn find_slice_s(res:int, i:int, m:int) -> int =
  (res >= 0 || i >= st_g(m, 40)) ? res : (
    let e = m + o_slices() + i * 64 in
    (g64(e, 0) == st_g(m, 80)) ? i : res
  );

effect(mmap)
fn find_slice(m:int, h:int) -> int =
  let _0 = st_s(m, 80, h) in
  iterate(find_slice_s, st_g(m, 40), (0 - 1) + (_0 & 0), m);

// === Lexer ===
fn is_ws(c:int) -> int = (c == 32 || c == 9 || c == 10 || c == 13) ? 1 : 0;
fn is_digit(c:int) -> int = (c >= 48 && c <= 57) ? 1 : 0;
fn is_id0(c:int) -> int = ((c >= 65 && c <= 90) || (c >= 97 && c <= 122) || c == 95) ? 1 : 0;
fn is_id(c:int) -> int = (is_id0(c) != 0 || is_digit(c) != 0) ? 1 : 0;

effect(mmap)
fn skip_line_s(st:int, _i:int, m:int) -> int =
  let p = st_g(m, 8) in
  let n = st_g(m, 0) in
  (st != 0 || p >= n) ? 1 :
  (ub(m, p) == 10) ? (let _0 = st_s(m, 8, p + 1) in 1 + _0) :
  (let _0 = st_s(m, 8, p + 1) in 0 + _0);

effect(mmap)
fn skip_ws_s(st:int, _i:int, m:int) -> int =
  let p = st_g(m, 8) in
  let n = st_g(m, 0) in
  (st != 0 || p >= n) ? 1 :
  let c = ub(m, p) in
  (is_ws(c) != 0) ? (let _0 = st_s(m, 8, p + 1) in 0 + _0) :
  (c == 47 && p + 1 < n && ub(m, p + 1) == 47) ? (
    let _0 = st_s(m, 8, p + 2) in
    let _1 = iterate(skip_line_s, 4096, 0 + _0, m) in
    0 + (_1 & 0)
  ) : 1;

effect(mmap)
fn skip_ws(m:int) -> int =
  iterate(skip_ws_s, 4096, 0, m) & 0;

effect(mmap)
fn peek_c(m:int) -> int =
  let _0 = skip_ws(m) in
  let p = st_g(m, 8) in
  (p >= st_g(m, 0)) ? 0 : ub(m, p + (_0 & 0));

effect(mmap)
fn peek_c_at(m:int, off:int) -> int =
  let _0 = skip_ws(m) in
  let p = st_g(m, 8) + off in
  (p >= st_g(m, 0)) ? 0 : ub(m, p + (_0 & 0));

effect(mmap)
fn expect_c(m:int, ch:int) -> int =
  let c = peek_c(m) in
  (c == ch) ? st_s(m, 8, st_g(m, 8) + 1) : fail_err(m, 32);

effect(mmap)
fn read_id_s(st:int, _i:int, m:int) -> int =
  let p = st_g(m, 8) in
  (st != 0 || p >= st_g(m, 0) || is_id(ub(m, p)) == 0) ? 1 :
  (let _0 = st_s(m, 8, p + 1) in 0 + _0);

effect(mmap)
fn read_id(m:int) -> int =
  let _0 = skip_ws(m) in
  let s = st_g(m, 8) in
  (s >= st_g(m, 0) || is_id0(ub(m, s)) == 0) ? (
    let _1 = st_s(m, 88, s) + st_s(m, 96, 0) in 0 + _1
  ) : (
    let _1 = iterate(read_id_s, 128, _0, m) in
    let e = st_g(m, 8) in
    let _2 = st_s(m, 88, s) + st_s(m, 96, e - s) in
    (e - s) + ((_1 + _2) & 0)
  );

effect(mmap)
fn read_int_s(st:int, _i:int, m:int) -> int =
  let p = st_g(m, 8) in
  (st != 0 || p >= st_g(m, 0) || is_digit(ub(m, p)) == 0) ? 1 : (
    let d = ub(m, p) - 48 in
    let _0 = st_s(m, 56, st_g(m, 56) * 10 + d) + st_s(m, 8, p + 1) + st_s(m, 64, 1) in
    0 + _0
  );

effect(mmap)
fn read_int(m:int) -> int =
  let _0 = skip_ws(m) in
  let p0 = st_g(m, 8) in
  let neg = (p0 < st_g(m, 0) && ub(m, p0) == 45) ? 1 : 0 in
  let _1 = (neg != 0) ? st_s(m, 8, p0 + 1) : 0 in
  let _2 = st_s(m, 56, 0) + st_s(m, 64, 0) + st_s(m, 72, neg) in
  let _3 = iterate(read_int_s, 24, (_0 + _1 + _2) & 0, m) in
  let ok = st_g(m, 64) in
  let v = st_g(m, 56) in
  let _4 = (ok != 0 && neg != 0) ? st_s(m, 56, 0 - v) : 0 in
  ok + ((_3 + _4) & 0);

// === Expression Parser (Precedence climbing -> flattened _tN SSA temporaries) ===
// Returns 0 on OK (atom in st+144 off, st+152 len in expr_pool), or 1 on error.

effect(mmap)
fn alloc_tmp(m:int) -> int =
  let t = st_g(m, 48) in
  let _0 = st_s(m, 48, t + 1) in
  t + (_0 & 0);

effect(mmap)
fn emit_bin_tmp(m:int, loff:int, llen:int, op_kind:int, roff:int, rlen:int) -> int =
  // op_kind: 1=+, 2=-, 3=*, 4=&, 5=|, 6=^, 7=<<, 8=>>, 9===, 10=!=, 11=<, 12=>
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
    out_b(m, 62) in
  let _3 = out_b(m, 32) + out_pool(m, roff, rlen) + out_b2(m, 59, 10) in
  let _4 = pool_set_tmp(m, tid) in
  let _5 = st_s(m, 160, 0) in
  (_0 + _1 + _2 + _3 + _4 + _5) & 0;

// Non-recursive atom/simple-binop helper (avoids mutual recursion in S2)
effect(mmap)
fn parse_atom_only(m:int) -> int =
  (st_g(m, 24) != 0) ? 1 : (
    let c = peek_c(m) in
    (is_digit(c) != 0 || (c == 45 && is_digit(peek_c_at(m, 1)) != 0)) ? (
      let ok = read_int(m) in
      (ok == 0) ? (let _e = fail_err(m, 32) in 1) : (
        let v = st_g(m, 56) in
        (pool_fmt_i64(m, v) + st_s(m, 160, 1) + st_s(m, 168, v)) & 0
      )
    ) :
    (is_id0(c) != 0) ? (
      let _l = read_id(m) in
      let s1 = st_g(m, 88) in let l1 = st_g(m, 96) in
      let p1 = m + s1 in
      (peek_c(m) == 46) ? (
        let _0 = expect_c(m, 46) in
        let _l2 = read_id(m) in
        let s2 = st_g(m, 88) in let l2 = st_g(m, 96) in
        let _cp1 = copy_bytes(m, m + o_st() + 1024, p1, l1) in
        let _cpd = sb(m + o_st() + 1024, l1, 46) in
        let _cp2 = copy_bytes(m, m + o_st() + 1024 + l1 + 1, m + s2, l2) in
        let fqh = hash_slice(m, m + o_st() + 1024, l1 + 1 + l2) in
        let ei = find_enum_qual(m, fqh) in
        (ei < 0) ? (let _e = fail_err(m, 32) in 1) : (
          let ev = g64(m + o_enums() + ei * 32, 16) in
          (_0 + _l2 + _cp1 + _cpd + _cp2 + pool_fmt_i64(m, ev) + st_s(m, 160, 1) + st_s(m, 168, ev)) & 0
        )
      ) : (
        let sh = hash_slice(m, p1, l1) in
        let ei = find_enum_short(m, sh) in
        (ei >= 0) ? (
          let ev = g64(m + o_enums() + ei * 32, 16) in
          (pool_fmt_i64(m, ev) + st_s(m, 160, 1) + st_s(m, 168, ev)) & 0
        ) : (
          (pool_copy(m, p1, l1) + st_s(m, 160, 0)) & 0
        )
      )
    ) : (let _e = fail_err(m, 32) in 1)
  );

effect(mmap)
fn parse_simple_arg(m:int) -> int =
  let _0 = parse_atom_only(m) in
  (st_g(m, 24) != 0) ? 1 : (
    let c = peek_c(m) in
    let okind = (c == 43) ? 1 : (c == 45) ? 2 : (c == 42) ? 3 : 0 in
    (okind == 0) ? (_0 & 0) : (
      let loff = st_g(m, 144) in let llen = st_g(m, 152) in
      let _1 = st_s(m, 8, st_g(m, 8) + 1) in
      let _2 = parse_atom_only(m) in
      (st_g(m, 24) != 0) ? 1 : (
        let roff = st_g(m, 144) in let rlen = st_g(m, 152) in
        let _3 = emit_bin_tmp(m, loff, llen, okind, roff, rlen) in
        (_0 + _1 + _2 + _3) & 0
      )
    )
  );

effect(mmap)
fn parse_slice_get_expr(m:int) -> int =
  let _0 = expect_c(m, 40) in
  let _1 = parse_atom_only(m) in
  let poff = st_g(m, 144) in let plen = st_g(m, 152) in
  let _2 = expect_c(m, 44) in
  let _3 = parse_simple_arg(m) in
  let ioff = st_g(m, 144) in let ilen = st_g(m, 152) in
  let inum = st_g(m, 160) in let ival = st_g(m, 168) in
  let _4 = expect_c(m, 44) in
  let ok = read_int(m) in
  let slen = st_g(m, 56) in
  let _5 = expect_c(m, 41) in
  (st_g(m, 24) != 0) ? 1 :
  (ok == 0 || slen <= 0 || slen > 256 || (inum != 0 && ival < 0)) ? (let _e = fail_err(m, 33) in 1) : (
    let tid = alloc_tmp(m) in
    let _6 = out_tmp_decl_open(m, tid) in
    // "slice_get("
    let _7 = out_b6(m, 115, 108, 105, 99, 101, 95) + out_b4(m, 103, 101, 116, 40) in
    let _8 = out_pool(m, poff, plen) + out_b2(m, 44, 32) in
    let _9 = out_pool(m, ioff, ilen) + out_b2(m, 44, 32) in
    let _a = out_i64(m, slen) + out_b3(m, 41, 59, 10) in
    let _b = pool_set_tmp(m, tid) + st_s(m, 160, 0) in
    (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _a + _b) & 0
  );

effect(mmap)
fn parse_get_field_expr(m:int) -> int =
  let _0 = expect_c(m, 40) in
  let _1 = parse_atom_only(m) in
  let poff = st_g(m, 144) in let plen = st_g(m, 152) in
  let _2 = expect_c(m, 44) in
  let _3 = read_id(m) in
  let s1 = st_g(m, 88) in let l1 = st_g(m, 96) in
  let _4 = expect_c(m, 46) in
  let _5 = read_id(m) in
  let s2 = st_g(m, 88) in let l2 = st_g(m, 96) in
  let _6 = expect_c(m, 41) in
  (st_g(m, 24) != 0) ? 1 : (
    let tid = alloc_tmp(m) in
    let _7 = out_tmp_decl_open(m, tid) in
    let _8 = out_b4(m, 103, 101, 116, 40) + out_pool(m, poff, plen) + out_b2(m, 44, 32) in
    let _9 = out_slice(m, m + s1, l1) + out_b(m, 46) + out_slice(m, m + s2, l2) + out_b3(m, 41, 59, 10) in
    let _a = pool_set_tmp(m, tid) + st_s(m, 160, 0) in
    (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _a) & 0
  );

effect(mmap)
fn parse_primary(m:int) -> int =
  (st_g(m, 24) != 0) ? 1 : (
    let c = peek_c(m) in
    (c == 40) ? (
      let _0 = expect_c(m, 40) in
      let _1 = parse_simple_arg(m) in
      let _2 = expect_c(m, 41) in
      (_0 + _1 + _2) & 0
    ) :
    (is_digit(c) != 0 || (c == 45 && is_digit(peek_c_at(m, 1)) != 0)) ? (
      let ok = read_int(m) in
      (ok == 0) ? (let _e = fail_err(m, 32) in 1) : (
        let v = st_g(m, 56) in
        let _0 = pool_fmt_i64(m, v) + st_s(m, 160, 1) + st_s(m, 168, v) in
        _0 & 0
      )
    ) :
    (is_id0(c) != 0) ? (
      let _l = read_id(m) in
      let s1 = st_g(m, 88) in let l1 = st_g(m, 96) in
      let p1 = m + s1 in
      (is_kw_arena(p1, l1) != 0 && peek_c(m) == 40) ? (
        let _0 = expect_c(m, 40) in
        let aoff = (peek_c(m) == 41) ? 0 : (
          let ok = read_int(m) in
          (ok == 0) ? (let _e = fail_err(m, 32) in 0) : st_g(m, 56)
        ) in
        let _1 = expect_c(m, 41) in
        let _f = pool_fmt_i64(m, aoff) in
        let fo = st_g(m, 144) in let fl = st_g(m, 152) in
        let pcur = st_g(m, 136) in
        let _2 = sb(m + o_pool(), pcur, 97) + sb(m + o_pool(), pcur + 1, 114) +
                 sb(m + o_pool(), pcur + 2, 101) + sb(m + o_pool(), pcur + 3, 110) +
                 sb(m + o_pool(), pcur + 4, 97) + sb(m + o_pool(), pcur + 5, 40) in
        let _3 = copy_bytes(m, m + o_pool() + pcur + 6, m + o_pool() + fo, fl) in
        let _4 = sb(m + o_pool(), pcur + 6 + fl, 41) in
        let _5 = st_s(m, 136, pcur + 7 + fl) + st_s(m, 144, pcur) + st_s(m, 152, 7 + fl) + st_s(m, 160, 0) in
        (_0 + _1 + _f + _2 + _3 + _4 + _5) & 0
      ) :
      (is_kw_slice_get(p1, l1) != 0 && peek_c(m) == 40) ? parse_slice_get_expr(m) :
      (is_kw_get(p1, l1) != 0 && peek_c(m) == 40) ? parse_get_field_expr(m) :
      (peek_c(m) == 46) ? (
        // Qualified enum: EnumName.Variant
        let _0 = expect_c(m, 46) in
        let _l2 = read_id(m) in
        let s2 = st_g(m, 88) in let l2 = st_g(m, 96) in
        let _cp1 = copy_bytes(m, m + o_st() + 1024, p1, l1) in
        let _cpd = sb(m + o_st() + 1024, l1, 46) in
        let _cp2 = copy_bytes(m, m + o_st() + 1024 + l1 + 1, m + s2, l2) in
        let fqh = hash_slice(m, m + o_st() + 1024, l1 + 1 + l2) in
        let ei = find_enum_qual(m, fqh) in
        (ei < 0) ? (let _e = fail_err(m, 32) in 1) : (
          let ev = g64(m + o_enums() + ei * 32, 16) in
          let _1 = pool_fmt_i64(m, ev) + st_s(m, 160, 1) + st_s(m, 168, ev) in
          (_0 + _l2 + _cp1 + _cpd + _cp2 + _1) & 0
        )
      ) :
      (peek_c(m) == 91) ? (
        // Slice index read: arr[idx_expr]
        let sh = hash_slice(m, p1, l1) in
        let si = find_slice(m, sh) in
        (si < 0) ? (let _e = fail_err(m, 32) in 1) : (
          let slen = g64(m + o_slices() + si * 64, 8) in
          let _0 = expect_c(m, 91) in
          let _1 = parse_simple_arg(m) in
          let ioff = st_g(m, 144) in let ilen = st_g(m, 152) in
          let inum = st_g(m, 160) in let ival = st_g(m, 168) in
          let _2 = expect_c(m, 93) in
          (st_g(m, 24) != 0) ? 1 :
          (inum != 0 && ival < 0) ? (let _e = fail_err(m, 33) in 1) : (
            let tid = alloc_tmp(m) in
            let _3 = out_tmp_decl_open(m, tid) in
            let _4 = out_b6(m, 115, 108, 105, 99, 101, 95) + out_b4(m, 103, 101, 116, 40) in
            let _5 = out_slice(m, p1, l1) + out_b2(m, 44, 32) in
            let _6 = out_pool(m, ioff, ilen) + out_b2(m, 44, 32) in
            let _7 = out_i64(m, slen) + out_b3(m, 41, 59, 10) in
            let _8 = pool_set_tmp(m, tid) + st_s(m, 160, 0) in
            (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8) & 0
          )
        )
      ) : (
        // Identifier or short enum variant
        let sh = hash_slice(m, p1, l1) in
        let ei = find_enum_short(m, sh) in
        (ei >= 0) ? (
          let ev = g64(m + o_enums() + ei * 32, 16) in
          let _0 = pool_fmt_i64(m, ev) + st_s(m, 160, 1) + st_s(m, 168, ev) in
          _0 & 0
        ) : (
          let _0 = pool_copy(m, p1, l1) + st_s(m, 160, 0) in
          _0 & 0
        )
      )
    ) : (let _e = fail_err(m, 32) in 1)
  );

// Precedence level: * (3)
effect(mmap)
fn parse_mul_tail(st:int, _i:int, m:int) -> int =
  (st != 0 || st_g(m, 24) != 0) ? 1 : (
    let c = peek_c(m) in
    (c != 42) ? 1 : (
      let loff = st_g(m, 144) in let llen = st_g(m, 152) in
      let _0 = st_s(m, 8, st_g(m, 8) + 1) in
      let _1 = parse_primary(m) in
      (st_g(m, 24) != 0) ? 1 : (
        let roff = st_g(m, 144) in let rlen = st_g(m, 152) in
        let _2 = emit_bin_tmp(m, loff, llen, 3, roff, rlen) in
        (_0 + _1 + _2) & 0
      )
    )
  );

effect(mmap)
fn parse_mul(m:int) -> int =
  let _0 = parse_primary(m) in
  (st_g(m, 24) != 0) ? 1 : (iterate(parse_mul_tail, 64, _0 & 0, m) & 0);

// Precedence level: + (1), - (2)
effect(mmap)
fn parse_add_tail(st:int, _i:int, m:int) -> int =
  (st != 0 || st_g(m, 24) != 0) ? 1 : (
    let c = peek_c(m) in
    (c != 43 && c != 45) ? 1 : (
      let okind = (c == 43) ? 1 : 2 in
      let loff = st_g(m, 144) in let llen = st_g(m, 152) in
      let _0 = st_s(m, 8, st_g(m, 8) + 1) in
      let _1 = parse_mul(m) in
      (st_g(m, 24) != 0) ? 1 : (
        let roff = st_g(m, 144) in let rlen = st_g(m, 152) in
        let _2 = emit_bin_tmp(m, loff, llen, okind, roff, rlen) in
        (_0 + _1 + _2) & 0
      )
    )
  );

effect(mmap)
fn parse_add(m:int) -> int =
  let _0 = parse_mul(m) in
  (st_g(m, 24) != 0) ? 1 : (iterate(parse_add_tail, 64, _0 & 0, m) & 0);

// Precedence level: << (7), >> (8)
effect(mmap)
fn parse_shift_tail(st:int, _i:int, m:int) -> int =
  (st != 0 || st_g(m, 24) != 0) ? 1 : (
    let c0 = peek_c(m) in
    let c1 = peek_c_at(m, 1) in
    let okind = (c0 == 60 && c1 == 60) ? 7 : (c0 == 62 && c1 == 62) ? 8 : 0 in
    (okind == 0) ? 1 : (
      let loff = st_g(m, 144) in let llen = st_g(m, 152) in
      let _0 = st_s(m, 8, st_g(m, 8) + 2) in
      let _1 = parse_add(m) in
      (st_g(m, 24) != 0) ? 1 : (
        let roff = st_g(m, 144) in let rlen = st_g(m, 152) in
        let _2 = emit_bin_tmp(m, loff, llen, okind, roff, rlen) in
        (_0 + _1 + _2) & 0
      )
    )
  );

effect(mmap)
fn parse_shift(m:int) -> int =
  let _0 = parse_add(m) in
  (st_g(m, 24) != 0) ? 1 : (iterate(parse_shift_tail, 32, _0 & 0, m) & 0);

// Precedence level: & (4)
effect(mmap)
fn parse_and_tail(st:int, _i:int, m:int) -> int =
  (st != 0 || st_g(m, 24) != 0) ? 1 : (
    let c = peek_c(m) in
    (c != 38) ? 1 : (
      let loff = st_g(m, 144) in let llen = st_g(m, 152) in
      let _0 = st_s(m, 8, st_g(m, 8) + 1) in
      let _1 = parse_shift(m) in
      (st_g(m, 24) != 0) ? 1 : (
        let roff = st_g(m, 144) in let rlen = st_g(m, 152) in
        let _2 = emit_bin_tmp(m, loff, llen, 4, roff, rlen) in
        (_0 + _1 + _2) & 0
      )
    )
  );

effect(mmap)
fn parse_and(m:int) -> int =
  let _0 = parse_shift(m) in
  (st_g(m, 24) != 0) ? 1 : (iterate(parse_and_tail, 32, _0 & 0, m) & 0);

// Precedence level: ^ (6)
effect(mmap)
fn parse_xor_tail(st:int, _i:int, m:int) -> int =
  (st != 0 || st_g(m, 24) != 0) ? 1 : (
    let c = peek_c(m) in
    (c != 94) ? 1 : (
      let loff = st_g(m, 144) in let llen = st_g(m, 152) in
      let _0 = st_s(m, 8, st_g(m, 8) + 1) in
      let _1 = parse_and(m) in
      (st_g(m, 24) != 0) ? 1 : (
        let roff = st_g(m, 144) in let rlen = st_g(m, 152) in
        let _2 = emit_bin_tmp(m, loff, llen, 6, roff, rlen) in
        (_0 + _1 + _2) & 0
      )
    )
  );

effect(mmap)
fn parse_xor(m:int) -> int =
  let _0 = parse_and(m) in
  (st_g(m, 24) != 0) ? 1 : (iterate(parse_xor_tail, 32, _0 & 0, m) & 0);

// Precedence level: | (5)
effect(mmap)
fn parse_or_tail(st:int, _i:int, m:int) -> int =
  (st != 0 || st_g(m, 24) != 0) ? 1 : (
    let c = peek_c(m) in
    (c != 124) ? 1 : (
      let loff = st_g(m, 144) in let llen = st_g(m, 152) in
      let _0 = st_s(m, 8, st_g(m, 8) + 1) in
      let _1 = parse_xor(m) in
      (st_g(m, 24) != 0) ? 1 : (
        let roff = st_g(m, 144) in let rlen = st_g(m, 152) in
        let _2 = emit_bin_tmp(m, loff, llen, 5, roff, rlen) in
        (_0 + _1 + _2) & 0
      )
    )
  );

effect(mmap)
fn parse_or(m:int) -> int =
  let _0 = parse_xor(m) in
  (st_g(m, 24) != 0) ? 1 : (iterate(parse_or_tail, 32, _0 & 0, m) & 0);

// Precedence level: == (9), != (10), < (11), > (12)
effect(mmap)
fn parse_expr_cmp(m:int) -> int =
  let _0 = parse_or(m) in
  (st_g(m, 24) != 0) ? 1 : (
    let c0 = peek_c(m) in
    let c1 = peek_c_at(m, 1) in
    let okind =
      (c0 == 61 && c1 == 61) ? 9 :
      (c0 == 33 && c1 == 61) ? 10 :
      (c0 == 60 && c1 != 60) ? 11 :
      (c0 == 62 && c1 != 62) ? 12 : 0 in
    let adv = (okind == 9 || okind == 10) ? 2 : (okind == 11 || okind == 12) ? 1 : 0 in
    (okind == 0) ? (_0 & 0) : (
      let loff = st_g(m, 144) in let llen = st_g(m, 152) in
      let _1 = st_s(m, 8, st_g(m, 8) + adv) in
      let _2 = parse_or(m) in
      (st_g(m, 24) != 0) ? 1 : (
        let roff = st_g(m, 144) in let rlen = st_g(m, 152) in
        let _3 = emit_bin_tmp(m, loff, llen, okind, roff, rlen) in
        (_0 + _1 + _2 + _3) & 0
      )
    )
  );

// === Statement Parser (factored into small helpers for S4 emitter budget) ===
effect(mmap)
fn stmt_let(m:int) -> int =
  let _lv = read_id(m) in
  let vs = st_g(m, 88) in let vl = st_g(m, 96) in
  let _0 = expect_c(m, 58) in
  let _lt = read_id(m) in
  let ts = st_g(m, 88) in let tl = st_g(m, 96) in
  let is_sl = is_kw_slice(m + ts, tl) in
  (is_sl != 0) ? (
    let _1 = expect_c(m, 60) in
    let _le = read_id(m) in
    let _2 = expect_c(m, 44) in
    let ok = read_int(m) in
    let slen = st_g(m, 56) in
    let _3 = expect_c(m, 62) + expect_c(m, 61) in
    (ok == 0 || slen <= 0 || slen > 256) ? (let _e = fail_err(m, 33) in 1) : (
      let _5 = parse_expr_cmp(m) in
      let eoff = st_g(m, 144) in let elen = st_g(m, 152) in
      let _6 = expect_c(m, 59) in
      let vh = hash_slice(m, m + vs, vl) in
      let _7 = add_slice(m, vh, slen) in
      let _8 = out_b4(m, 108, 101, 116, 32) + out_slice(m, m + vs, vl) +
               out_b6(m, 58, 32, 112, 116, 114, 32) + out_b2(m, 61, 32) +
               out_pool(m, eoff, elen) + out_b2(m, 59, 10) in
      0 + ((_lv + _0 + _lt + _1 + _le + _2 + _3 + _5 + _6 + _7 + _8) & 0)
    )
  ) : (
    let _1 = expect_c(m, 61) in
    let _2 = parse_expr_cmp(m) in
    let eoff = st_g(m, 144) in let elen = st_g(m, 152) in
    let _3 = expect_c(m, 59) in
    let _4 = out_b4(m, 108, 101, 116, 32) + out_slice(m, m + vs, vl) + out_b2(m, 58, 32) in
    let _5 = (is_kw_int(m + ts, tl) != 0 || is_kw_i64(m + ts, tl) != 0) ? out_b3(m, 105, 54, 52) :
             out_slice(m, m + ts, tl) in
    let _6 = out_b3(m, 32, 61, 32) + out_pool(m, eoff, elen) + out_b2(m, 59, 10) in
    0 + ((_lv + _0 + _lt + _1 + _2 + _3 + _4 + _5 + _6) & 0)
  );

effect(mmap)
fn stmt_slice_set(m:int) -> int =
  let _0 = expect_c(m, 40) in
  let _1 = parse_expr_cmp(m) in
  let poff = st_g(m, 144) in let plen = st_g(m, 152) in
  let _2 = expect_c(m, 44) in
  let _3 = parse_expr_cmp(m) in
  let ioff = st_g(m, 144) in let ilen = st_g(m, 152) in
  let inum = st_g(m, 160) in let ival = st_g(m, 168) in
  let _4 = expect_c(m, 44) in
  let ok = read_int(m) in
  let slen = st_g(m, 56) in
  let _5 = expect_c(m, 44) in
  let _6 = parse_expr_cmp(m) in
  let voff = st_g(m, 144) in let vlen = st_g(m, 152) in
  let _7 = expect_c(m, 41) + expect_c(m, 59) in
  (ok == 0 || slen <= 0 || slen > 256 || (inum != 0 && ival < 0)) ? (let _e = fail_err(m, 33) in 1) : (
    let _8 = out_b6(m, 115, 108, 105, 99, 101, 95) + out_b4(m, 115, 101, 116, 40) +
             out_pool(m, poff, plen) + out_b2(m, 44, 32) +
             out_pool(m, ioff, ilen) + out_b2(m, 44, 32) +
             out_i64(m, slen) + out_b2(m, 44, 32) +
             out_pool(m, voff, vlen) + out_b3(m, 41, 59, 10) in
    0 + ((_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8) & 0)
  );

effect(mmap)
fn stmt_set(m:int) -> int =
  let _0 = expect_c(m, 40) in
  let _1 = parse_expr_cmp(m) in
  let poff = st_g(m, 144) in let plen = st_g(m, 152) in
  let _2 = expect_c(m, 44) in
  let _l2 = read_id(m) in let sf1 = st_g(m, 88) in let lf1 = st_g(m, 96) in
  let _3 = expect_c(m, 46) in
  let _l3 = read_id(m) in let sf2 = st_g(m, 88) in let lf2 = st_g(m, 96) in
  let _4 = expect_c(m, 44) in
  let _5 = parse_expr_cmp(m) in
  let voff = st_g(m, 144) in let vlen = st_g(m, 152) in
  let _6 = expect_c(m, 41) + expect_c(m, 59) in
  let _7 = out_b4(m, 115, 101, 116, 40) +
           out_pool(m, poff, plen) + out_b2(m, 44, 32) +
           out_slice(m, m + sf1, lf1) + out_b(m, 46) + out_slice(m, m + sf2, lf2) + out_b2(m, 44, 32) +
           out_pool(m, voff, vlen) + out_b3(m, 41, 59, 10) in
  0 + ((_0 + _1 + _2 + _l2 + _3 + _l3 + _4 + _5 + _6 + _7) & 0);

effect(mmap)
fn stmt_for(m:int) -> int =
  (peek_c(m) == 40) ? (
    let _0 = expect_c(m, 40) in
    let _lv = read_id(m) in let vs = st_g(m, 88) in let vl = st_g(m, 96) in
    let _1 = expect_c(m, 44) in
    let _2 = parse_expr_cmp(m) in let aoff = st_g(m, 144) in let alen = st_g(m, 152) in
    let _3 = expect_c(m, 44) in
    let _4 = parse_expr_cmp(m) in let boff = st_g(m, 144) in let blen = st_g(m, 152) in
    let _5 = expect_c(m, 44) in
    let ok = read_int(m) in let max_it = st_g(m, 56) in
    let _6 = expect_c(m, 41) + expect_c(m, 123) in
    (ok == 0 || max_it <= 0 || max_it > 1000000) ? (let _e = fail_err(m, 32) in 1) : (
      let _7 = out_b4(m, 102, 111, 114, 40) + out_slice(m, m + vs, vl) + out_b2(m, 44, 32) +
               out_pool(m, aoff, alen) + out_b2(m, 44, 32) +
               out_pool(m, boff, blen) + out_b2(m, 44, 32) +
               out_i64(m, max_it) + out_b4(m, 41, 32, 123, 10) in
      let _8 = st_s(m, 176, st_g(m, 176) + 1) in
      0 + ((_0 + _lv + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8) & 0)
    )
  ) : (
    let _lv = read_id(m) in let vs = st_g(m, 88) in let vl = st_g(m, 96) in
    let _lin = read_id(m) in
    (is_kw_in(m + st_g(m, 88), st_g(m, 96)) == 0) ? (let _e = fail_err(m, 32) in 1) : (
      let _0 = parse_expr_cmp(m) in let aoff = st_g(m, 144) in let alen = st_g(m, 152) in
      let _1 = expect_c(m, 46) + expect_c(m, 46) in
      let _2 = parse_expr_cmp(m) in let boff = st_g(m, 144) in let blen = st_g(m, 152) in
      let _3 = expect_c(m, 123) in
      let _4 = out_b4(m, 102, 111, 114, 40) + out_slice(m, m + vs, vl) + out_b2(m, 44, 32) +
               out_pool(m, aoff, alen) + out_b2(m, 44, 32) +
               out_pool(m, boff, blen) + out_b2(m, 44, 32) +
               out_i64(m, 1024) + out_b4(m, 41, 32, 123, 10) in
      let _5 = st_s(m, 176, st_g(m, 176) + 1) in
      0 + ((_lv + _lin + _0 + _1 + _2 + _3 + _4 + _5) & 0)
    )
  );

effect(mmap)
fn stmt_while_bounded(m:int) -> int =
  let _0 = expect_c(m, 40) in
  let ok = read_int(m) in let max_it = st_g(m, 56) in
  let _1 = expect_c(m, 44) in
  let _2 = parse_expr_cmp(m) in let eoff = st_g(m, 144) in let elen = st_g(m, 152) in
  let _3 = expect_c(m, 41) + expect_c(m, 123) in
  (ok == 0 || max_it <= 0 || max_it > 1000000) ? (let _e = fail_err(m, 31) in 1) : (
    let _4 = out_b6(m, 119, 104, 105, 108, 101, 95) + out_b6(m, 98, 111, 117, 110, 100, 101) +
             out_b2(m, 100, 40) + out_i64(m, max_it) + out_b2(m, 44, 32) +
             out_pool(m, eoff, elen) + out_b4(m, 41, 32, 123, 10) in
    let _5 = st_s(m, 176, st_g(m, 176) + 1) in
    0 + ((_0 + _1 + _2 + _3 + _4 + _5) & 0)
  );

effect(mmap)
fn stmt_index_set(m:int, p1:int, l1:int) -> int =
  let sh = hash_slice(m, p1, l1) in
  let si = find_slice(m, sh) in
  (si < 0) ? (let _e = fail_err(m, 32) in 1) : (
    let slen = g64(m + o_slices() + si * 64, 8) in
    let _0 = expect_c(m, 91) in
    let _1 = parse_expr_cmp(m) in
    let ioff = st_g(m, 144) in let ilen = st_g(m, 152) in
    let inum = st_g(m, 160) in let ival = st_g(m, 168) in
    let _2 = expect_c(m, 93) + expect_c(m, 61) in
    let _3 = parse_expr_cmp(m) in
    let voff = st_g(m, 144) in let vlen = st_g(m, 152) in
    let _4 = expect_c(m, 59) in
    (inum != 0 && ival < 0) ? (let _e = fail_err(m, 33) in 1) : (
      let _5 = out_b6(m, 115, 108, 105, 99, 101, 95) + out_b4(m, 115, 101, 116, 40) +
               out_slice(m, p1, l1) + out_b2(m, 44, 32) +
               out_pool(m, ioff, ilen) + out_b2(m, 44, 32) +
               out_i64(m, slen) + out_b2(m, 44, 32) +
               out_pool(m, voff, vlen) + out_b3(m, 41, 59, 10) in
      0 + ((_0 + _1 + _2 + _3 + _4 + _5) & 0)
    )
  );

effect(mmap)
fn stmt_close_brace(m:int) -> int =
  let _0 = st_s(m, 8, st_g(m, 8) + 1) in
  let _1 = out_b2(m, 125, 10) in
  let d = st_g(m, 176) in
  (d <= 0) ? (1 + ((_0 + _1) & 0)) : (
    let _2 = st_s(m, 176, d - 1) in
    let save_p = st_g(m, 8) in
    let nc = peek_c(m) in
    (is_id0(nc) != 0) ? (
      let _l = read_id(m) in
      let s1 = st_g(m, 88) in let l1 = st_g(m, 96) in
      (is_kw_else(m + s1, l1) != 0) ? (
        let _3 = expect_c(m, 123) in
        let _4 = out_b6(m, 101, 108, 115, 101, 32, 123) + out_b(m, 10) in
        let _5 = st_s(m, 176, d) in
        0 + ((_0 + _1 + _2 + _l + _3 + _4 + _5) & 0)
      ) : (0 + ((_0 + _1 + _2 + _l + st_s(m, 8, save_p)) & 0))
    ) : (0 + ((_0 + _1 + _2) & 0))
  );

effect(mmap)
fn parse_stmt_s(done:int, _i:int, m:int) -> int =
  (done != 0 || st_g(m, 24) != 0) ? 1 : (
    let c = peek_c(m) in
    (c == 0) ? (let _e = fail_err(m, 32) in 1) :
    (c == 125) ? stmt_close_brace(m) :
    (is_id0(c) == 0) ? (let _e = fail_err(m, 32) in 1) : (
      let _l = read_id(m) in
      let s1 = st_g(m, 88) in let l1 = st_g(m, 96) in
      let p1 = m + s1 in
      (is_kw_while(p1, l1) != 0) ? (let _e = fail_err(m, 31) in 1) :
      (is_kw_let(p1, l1) != 0) ? stmt_let(m) :
      (is_kw_return(p1, l1) != 0) ? (
        let _0 = parse_expr_cmp(m) in
        let eoff = st_g(m, 144) in let elen = st_g(m, 152) in
        let _1 = expect_c(m, 59) in
        let _2 = out_b6(m, 114, 101, 116, 117, 114, 110) + out_b(m, 32) +
                 out_pool(m, eoff, elen) + out_b2(m, 59, 10) in
        0 + ((_0 + _1 + _2) & 0)
      ) :
      (is_kw_assign(p1, l1) != 0) ? (
        let _0 = expect_c(m, 40) in
        let _lv = read_id(m) in let vs = st_g(m, 88) in let vl = st_g(m, 96) in
        let _1 = expect_c(m, 44) in
        let _2 = parse_expr_cmp(m) in
        let eoff = st_g(m, 144) in let elen = st_g(m, 152) in
        let _3 = expect_c(m, 41) + expect_c(m, 59) in
        let _4 = out_b6(m, 97, 115, 115, 105, 103, 110) + out_b(m, 40) +
                 out_slice(m, m + vs, vl) + out_b2(m, 44, 32) +
                 out_pool(m, eoff, elen) + out_b3(m, 41, 59, 10) in
        0 + ((_0 + _lv + _1 + _2 + _3 + _4) & 0)
      ) :
      (is_kw_slice_set(p1, l1) != 0) ? stmt_slice_set(m) :
      (is_kw_set(p1, l1) != 0) ? stmt_set(m) :
      (is_kw_if(p1, l1) != 0) ? (
        let _0 = expect_c(m, 40) in
        let _1 = parse_expr_cmp(m) in
        let eoff = st_g(m, 144) in let elen = st_g(m, 152) in
        let _2 = expect_c(m, 41) + expect_c(m, 123) in
        let _3 = out_b4(m, 105, 102, 32, 40) + out_pool(m, eoff, elen) + out_b4(m, 41, 32, 123, 10) in
        let _4 = st_s(m, 176, st_g(m, 176) + 1) in
        0 + ((_0 + _1 + _2 + _3 + _4) & 0)
      ) :
      (is_kw_for(p1, l1) != 0) ? stmt_for(m) :
      (is_kw_while_bounded(p1, l1) != 0) ? stmt_while_bounded(m) :
      (peek_c(m) == 91) ? stmt_index_set(m, p1, l1) :
      (peek_c(m) == 61) ? (
        let _0 = expect_c(m, 61) in
        let _1 = parse_expr_cmp(m) in
        let eoff = st_g(m, 144) in let elen = st_g(m, 152) in
        let _2 = expect_c(m, 59) in
        let _3 = out_b6(m, 97, 115, 115, 105, 103, 110) + out_b(m, 40) +
                 out_slice(m, p1, l1) + out_b2(m, 44, 32) +
                 out_pool(m, eoff, elen) + out_b3(m, 41, 59, 10) in
        0 + ((_0 + _1 + _2 + _3) & 0)
      ) : (let _e = fail_err(m, 32) in 1)
    )
  );

// === Top-level parsers: enum, struct, fn ===
effect(mmap)
fn parse_enum_body_s(done:int, _i:int, m:int) -> int =
  (done != 0 || st_g(m, 24) != 0) ? 1 : (
    let c = peek_c(m) in
    (c == 125) ? (let _0 = st_s(m, 8, st_g(m, 8) + 1) in 1 + _0) :
    (is_id0(c) == 0) ? (let _e = fail_err(m, 32) in 1) : (
      let _lv = read_id(m) in
      let vs = st_g(m, 88) in let vl = st_g(m, 96) in
      let val = (peek_c(m) == 61) ? (
        let _0 = expect_c(m, 61) in
        let ok = read_int(m) in
        (ok == 0) ? (let _e = fail_err(m, 32) in 0) : (st_g(m, 56) + (_0 & 0))
      ) : st_g(m, 240) in
      let _nc = (peek_c(m) == 44) ? expect_c(m, 44) : 0 in
      let ens = st_g(m, 224) in let enl = st_g(m, 232) in
      let _cp1 = copy_bytes(m, m + o_st() + 1024, m + ens, enl) in
      let _cpd = sb(m + o_st() + 1024, enl, 46) in
      let _cp2 = copy_bytes(m, m + o_st() + 1024 + enl + 1, m + vs, vl) in
      let qh = hash_slice(m, m + o_st() + 1024, enl + 1 + vl) in
      let sh = hash_slice(m, m + vs, vl) in
      let _ae = add_enum(m, qh, sh, val) in
      let _nv = st_s(m, 240, val + 1) in
      0 + ((_lv + _nc + _cp1 + _cpd + _cp2 + _ae + _nv) & 0)
    )
  );

effect(mmap)
fn parse_enum(m:int) -> int =
  let _ln = read_id(m) in
  let ens = st_g(m, 88) in let enl = st_g(m, 96) in
  let _0 = expect_c(m, 123) in
  let _1 = st_s(m, 224, ens) + st_s(m, 232, enl) + st_s(m, 240, 0) in
  let _2 = iterate(parse_enum_body_s, 128, (_ln + _0 + _1) & 0, m) in
  _2 & 0;

effect(mmap)
fn parse_struct_body_s(done:int, _i:int, m:int) -> int =
  (done != 0 || st_g(m, 24) != 0) ? 1 : (
    let c = peek_c(m) in
    (c == 125) ? (
      let _0 = st_s(m, 8, st_g(m, 8) + 1) + out_b2(m, 125, 10) in
      1 + (_0 & 0)
    ) :
    (is_id0(c) == 0) ? (let _e = fail_err(m, 32) in 1) : (
      let _lf = read_id(m) in let fs = st_g(m, 88) in let fl = st_g(m, 96) in
      let _0 = expect_c(m, 58) in
      let _lt = read_id(m) in let ts = st_g(m, 88) in let tl = st_g(m, 96) in
      let _1 = out_slice(m, m + fs, fl) + out_b2(m, 58, 32) in
      let _2 = (is_kw_int(m + ts, tl) != 0 || is_kw_i64(m + ts, tl) != 0) ? out_b3(m, 105, 54, 52) :
               out_slice(m, m + ts, tl) in
      let _3 = (peek_c(m) == 44) ? (expect_c(m, 44) + out_b2(m, 44, 32)) : 0 in
      0 + ((_lf + _0 + _lt + _1 + _2 + _3) & 0)
    )
  );

effect(mmap)
fn parse_struct(m:int) -> int =
  let _ln = read_id(m) in let ns = st_g(m, 88) in let nl = st_g(m, 96) in
  let _0 = expect_c(m, 123) in
  let _1 = out_b6(m, 115, 116, 114, 117, 99, 116) + out_b(m, 32) +
           out_slice(m, m + ns, nl) + out_b3(m, 32, 123, 32) in
  let _2 = iterate(parse_struct_body_s, 64, (_ln + _0 + _1) & 0, m) in
  _2 & 0;

effect(mmap)
fn parse_top_s(done:int, _i:int, m:int) -> int =
  (done != 0 || st_g(m, 24) != 0) ? 1 : (
    let c = peek_c(m) in
    (c == 0) ? 1 :
    (is_id0(c) == 0) ? (let _e = fail_err(m, 32) in 1) : (
      let _l = read_id(m) in
      let p1 = m + st_g(m, 88) in let l1 = st_g(m, 96) in
      (is_kw_enum(p1, l1) != 0) ? (parse_enum(m) & 0) :
      (is_kw_struct(p1, l1) != 0) ? (parse_struct(m) & 0) :
      (is_kw_fn(p1, l1) != 0) ? (
        let _ln = read_id(m) in let ns = st_g(m, 88) in let nl = st_g(m, 96) in
        let _0 = expect_c(m, 40) + expect_c(m, 41) + expect_c(m, 45) + expect_c(m, 62) in
        let _lt = read_id(m) in
        let _1 = expect_c(m, 123) in
        let _2 = st_s(m, 176, 0) + st_s(m, 192, 1) in
        let _3 = out_b3(m, 102, 110, 32) + out_slice(m, m + ns, nl) +
                 out_b6(m, 40, 41, 32, 45, 62, 32) + out_b6(m, 105, 54, 52, 32, 123, 10) in
        let _4 = iterate(parse_stmt_s, 1024, (_ln + _0 + _lt + _1 + _2 + _3) & 0, m) in
        0 + (_4 & 0)
      ) : (let _e = fail_err(m, 32) in 1)
    )
  );

effect(mmap)
fn lower_buf(m:int, slen:int) -> int =
  let _0 = zero_mem(m, m + o_st(), 512) in
  let _1 = st_s(m, 0, slen) in
  let _2 = iterate(parse_top_s, 128, (_0 + _1) & 0, m) in
  let err = st_g(m, 24) in
  (err != 0) ? err : (st_g(m, 192) == 0) ? 32 : 0;

// === CLI helpers ===
effect(mmap)
fn is_flag_selftest(p:int) -> int =
  (ub(p, 0) == 45 && ub(p, 1) == 45 && ub(p, 2) == 115 && ub(p, 3) == 101 &&
   ub(p, 4) == 108 && ub(p, 5) == 102 && ub(p, 6) == 116 && ub(p, 7) == 101 &&
   ub(p, 8) == 115 && ub(p, 9) == 116 && ub(p, 10) == 0) ? 1 : 0;

effect(mmap)
fn is_flag_check(p:int) -> int =
  (ub(p, 0) == 45 && ub(p, 1) == 45 && ub(p, 2) == 99 && ub(p, 3) == 104 &&
   ub(p, 4) == 101 && ub(p, 5) == 99 && ub(p, 6) == 107 && ub(p, 7) == 0) ? 1 : 0;

effect(openat, read, close, mmap)
fn read_file(m:int, path_p:int) -> int =
  let fd = sys_openat(0 - 100, path_p, 0, 0) in
  (fd < 0) ? (0 - 1) : (
    let n = sys_read(fd, m, 262140) in
    let _c = sys_close(fd) in
    (n < 0) ? (0 - 1) : (n + (_c & 0))
  );

effect(openat, write, close, mmap)
fn write_file(m:int, path_p:int, len:int) -> int =
  let fd = sys_openat(0 - 100, path_p, 577, 420) in
  (fd < 0) ? (0 - 1) : (
    let w = sys_write(fd, m + o_out(), len) in
    let _c = sys_close(fd) in
    (w != len) ? (0 - 1) : (0 + (_c & 0))
  );

effect(write, mmap)
fn emit_ok(m:int) -> int =
  let p = m + o_st() + 8192 in
  // "GS_SURFACE_TO_TIR_OK\n" (21 bytes)
  let _0 = sb(p, 0, 71) + sb(p, 1, 83) + sb(p, 2, 95) + sb(p, 3, 83) +
           sb(p, 4, 85) + sb(p, 5, 82) + sb(p, 6, 70) + sb(p, 7, 65) +
           sb(p, 8, 67) + sb(p, 9, 69) + sb(p, 10, 95) + sb(p, 11, 84) +
           sb(p, 12, 79) + sb(p, 13, 95) + sb(p, 14, 84) + sb(p, 15, 73) +
           sb(p, 16, 82) + sb(p, 17, 95) + sb(p, 18, 79) + sb(p, 19, 75) + sb(p, 20, 10) in
  let _w = sys_write(1, p + (_0 & 0), 21) in
  (_w == 21) ? 0 : 10;

effect(mmap)
fn fill_selftest(m:int) -> int =
  // "fn main()->int{let x:int=2+3*4;return x;}" (41 bytes)
  let _0 = sb(m, 0, 102) + sb(m, 1, 110) + sb(m, 2, 32) + sb(m, 3, 109) + sb(m, 4, 97) + sb(m, 5, 105) + sb(m, 6, 110) + sb(m, 7, 40) in
  let _1 = sb(m, 8, 41) + sb(m, 9, 45) + sb(m, 10, 62) + sb(m, 11, 105) + sb(m, 12, 110) + sb(m, 13, 116) + sb(m, 14, 123) + sb(m, 15, 108) in
  let _2 = sb(m, 16, 101) + sb(m, 17, 116) + sb(m, 18, 32) + sb(m, 19, 120) + sb(m, 20, 58) + sb(m, 21, 105) + sb(m, 22, 110) + sb(m, 23, 116) in
  let _3 = sb(m, 24, 61) + sb(m, 25, 50) + sb(m, 26, 43) + sb(m, 27, 51) + sb(m, 28, 42) + sb(m, 29, 52) + sb(m, 30, 59) + sb(m, 31, 114) in
  let _4 = sb(m, 32, 101) + sb(m, 33, 116) + sb(m, 34, 117) + sb(m, 35, 114) + sb(m, 36, 110) + sb(m, 37, 32) + sb(m, 38, 120) + sb(m, 39, 59) + sb(m, 40, 125) in
  41 + ((_0 + _1 + _2 + _3 + _4) & 0);

effect(openat, read, write, close, mmap, exit_group)
fn main(argc_dummy:int) -> int =
  let argc = cli_argc() in
  let m = sys_mmap_rw(2097152) in
  (m <= 0) ? sys_exit(10) :
  (argc < 2) ? sys_exit(2) :
  let a1 = cli_argv_ptr(1) in
  (is_flag_selftest(a1) != 0) ? (
    let slen = fill_selftest(m) in
    let rc = lower_buf(m, slen) in
    sys_exit((rc == 0 && st_g(m, 16) > 20) ? emit_ok(m) : (rc != 0 ? rc : 32))
  ) :
  (is_flag_check(a1) != 0 && argc >= 3) ? (
    let n = read_file(m, cli_argv_ptr(2)) in
    (n <= 0) ? sys_exit(10) : (
      let rc = lower_buf(m, n) in
      sys_exit((rc == 0) ? emit_ok(m) : rc)
    )
  ) :
  (argc >= 3) ? (
    let n = read_file(m, cli_argv_ptr(1)) in
    (n <= 0) ? sys_exit(10) : (
      let rc = lower_buf(m, n) in
      (rc != 0) ? sys_exit(rc) : (
        let wr = write_file(m, cli_argv_ptr(2), st_g(m, 16)) in
        sys_exit((wr == 0) ? emit_ok(m) : 10)
      )
    )
  ) : sys_exit(2);
