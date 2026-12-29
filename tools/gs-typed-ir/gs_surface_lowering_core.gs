import "tools/gs-typed-ir/gs_surface_decl_env.gs"
// Shared bounded output, decimal, and state primitives for the caller-owned bridge arena.
// Non-standalone library: storage location and error behavior match the existing lowering ABI.

/// Surface-to-TIR bridge helper: o out.
fn w28_sttb_o_out() -> int = 262144;

/// Return arena offset pointer for pool.
fn o_pool() -> int = 819200;

/// Surface-to-TIR bridge helper: st g.
effect(mmap) fn w28_sttb_st_g(m:int, o:int) -> int = buf_u64(m + w28_sttb_o_st(), o);

/// Surface-to-TIR bridge helper: st s.
effect(mmap) fn w28_sttb_st_s(m:int, o:int, v:int) -> int = w28_sttb_p64(m + w28_sttb_o_st(), o, v);


/// Emit a structured surface-to-TIR lowering error and return failure status.
effect(mmap) fn fail_err(m:int, code:int) -> int =
  (w28_sttb_st_g(m, 24) == 0) ? w28_sttb_st_s(m, 24, code) : 0;


/// Output buffer writer helper: b.
effect(mmap) fn out_b(m:int, ch:int) -> int =
  let len = w28_sttb_st_g(m, 16) in
  (len >= 524000) ? fail_err(m, 10) :
  (w28_sttb_sb(m + w28_sttb_o_out(), len, ch) + w28_sttb_st_s(m, 16, len + 1)) & 0;


/// Output buffer writer helper: slice.
effect(mmap) fn out_slice(m:int, src:int, len:int) -> int =
  let cur = w28_sttb_st_g(m, 16) in
  (len <= 0) ? 0 :
  (cur + len >= 524000) ? fail_err(m, 10) :
  (sttb_copy_n(m + w28_sttb_o_out() + cur, 0, src, 0, len) + w28_sttb_st_s(m, 16, cur + len)) & 0;


/// Output buffer writer helper: pool.
effect(mmap) fn out_pool(m:int, off:int, len:int) -> int =
  out_slice(m, m + o_pool() + off, len);


/// Output buffer writer helper: b2.
effect(mmap) fn out_b2(m:int, a:int, b:int) -> int =
  (out_b(m, a) + out_b(m, b)) & 0;


/// Output buffer writer helper: b3.
effect(mmap) fn out_b3(m:int, a:int, b:int, c:int) -> int =
  (out_b(m, a) + out_b(m, b) + out_b(m, c)) & 0;


/// Output buffer writer helper: b4.
effect(mmap) fn out_b4(m:int, a:int, b:int, c:int, d:int) -> int =
  (out_b2(m, a, b) + out_b2(m, c, d)) & 0;


/// Output buffer writer helper: b6.
effect(mmap) fn out_b6(m:int, a:int, b:int, c:int, d:int, e:int, f:int) -> int =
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


/// Surface-to-TIR bridge internal helper: fmt u64 rev s.
effect(mmap) fn fmt_u64_rev_s(st:int, i:int, m:int) -> int =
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


/// Surface-to-TIR bridge helper: out i64.
effect(mmap) fn w28_sttb_out_i64(m:int, val:int) -> int =
  let _0 = pool_fmt_i64(m, val) in
  out_pool(m, w28_sttb_st_g(m, 144), w28_sttb_st_g(m, 152)) + (_0 & 0);

/// Return arena offset pointer for opt no.
fn o_opt_no() -> int = 2905000;
