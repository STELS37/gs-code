// std/args.gs — std/kit Layer 2 CLI parser: arg_has("--json"),
// arg_str("--manifest", default), arg_i64("--runs", 10).
// Pure-GS zero-libc; iterate(fn, n, acc, ctx).

effect(mmap) fn arg_argc_live() -> int = cli_argc();

effect(mmap)
fn arg_off_s(tbl:int, i:int, scr:int) -> int =
  let _u = k_get_u32_le(scr, 8) != 4294967295 ? 0 :
    let off = k_get_u32_le(scr, 0) in
    let end = k_get_u32_le(scr, 12) in
    off >= end ? 0 :
    let cur = k_get_u32_le(scr, 4) in
    cur == k_get_u32_le(scr, 16) ? k_put_u32_le(scr, 8, off) :
    let c = kb(tbl, off) in
    let _o = k_put_u32_le(scr, 0, off + 1) in
    c == 0 ? k_put_u32_le(scr, 4, cur + 1 + (_o & 0)) : (_o & 0) in
  tbl + (_u & 0);

effect(mmap)
fn arg_off_at(tbl:int, end:int, idx:int, scr:int) -> int =
  let _0 = k_put_u32_le(scr, 0, 0) in
  let _1 = k_put_u32_le(scr, 4, 0) in
  let _2 = k_put_u32_le(scr, 8, 4294967295) in
  let _3 = k_put_u32_le(scr, 12, end) in
  let _4 = k_put_u32_le(scr, 16, idx) in
  let _it = end > 0 ? iterate(arg_off_s, end, tbl, scr + ((_0+_1+_2+_3+_4) & 0)) : 0 in
  let f = k_get_u32_le(scr, 8 + (_it & 0)) in
  f == 4294967295 ? (0 - 1) : f;

effect(mmap)
fn arg_has_s(tbl:int, i:int, scr:int) -> int =
  let _u = k_get_u32_le(scr, 20) == 1 ? 0 :
    let aoff = arg_off_at(tbl, k_get_u32_le(scr, 24), i, scr + 40) in
    aoff < 0 ? 0 :
    k_cstr_eq(tbl, aoff, k_get_u64_le(scr, 28), 0, 128, scr + 40) == 1 ? k_put_u32_le(scr, 20, 1) : 0 in
  tbl + (_u & 0);

effect(mmap)
fn arg_has(tbl:int, end:int, argc:int, flag:int, scr:int) -> int =
  let _0 = k_put_u32_le(scr, 20, 0) in
  let _1 = k_put_u32_le(scr, 24, end) in
  let _2 = k_put_u64_le(scr, 28, flag) in
  argc <= 1 ? ((_0+_1+_2) & 0) :
  let _it = iterate(arg_has_s, argc, tbl, scr + ((_0+_1+_2) & 0)) in
  k_get_u32_le(scr, 20 + (_it & 0));

effect(mmap)
fn arg_pref_s(tbl_aoff:int, i:int, scr:int) -> int =
  let _u = k_get_u32_le(scr, 0) != 0 ? 0 :
    let fc = kb(k_get_u64_le(scr, 8), i) in
    fc == 0 ?
      (kb(tbl_aoff, i) == 61 ?
        let _a = k_put_u32_le(scr, 4, i + 1) in k_put_u32_le(scr, 0, 1 + (_a & 0)) :
        k_put_u32_le(scr, 0, 2)) :
    kb(tbl_aoff, i) != fc ? k_put_u32_le(scr, 0, 2) : 0 in
  tbl_aoff + (_u & 0);

effect(mmap)
fn arg_pref_match(tbl:int, aoff:int, flag:int, scr:int) -> int =
  let _0 = k_put_u32_le(scr, 0, 0) in
  let _1 = k_put_u32_le(scr, 4, 0) in
  let _2 = k_put_u64_le(scr, 8, flag) in
  let _it = iterate(arg_pref_s, 128, tbl + aoff, scr + ((_0+_1+_2) & 0)) in
  k_get_u32_le(scr, 0 + (_it & 0)) == 1 ? (aoff + k_get_u32_le(scr, 4)) : (0 - 1);

effect(mmap)
fn arg_val_s(tbl:int, i:int, scr:int) -> int =
  let _u = i == 0 || k_get_u32_le(scr, 20) != 4294967295 ? 0 :
    let end = k_get_u32_le(scr, 24) in
    let argc = k_get_u32_le(scr, 28) in
    let flag = k_get_u64_le(scr, 32) in
    let aoff = arg_off_at(tbl, end, i, scr + 40) in
    aoff < 0 ? 0 :
    let eq_off = arg_pref_match(tbl, aoff, flag, scr + 40) in
    eq_off >= 0 ? k_put_u32_le(scr, 20, eq_off) :
    k_cstr_eq(tbl, aoff, flag, 0, 128, scr + 40) == 1 && i + 1 < argc ?
      let voff = arg_off_at(tbl, end, i + 1, scr + 40) in
      voff >= 0 ? k_put_u32_le(scr, 20, voff) : 0 :
    0 in
  tbl + (_u & 0);

effect(mmap)
fn arg_str(tbl:int, end:int, argc:int, flag:int, default_ptr:int, scr:int) -> int =
  let _0 = k_put_u32_le(scr, 20, 4294967295) in
  let _1 = k_put_u32_le(scr, 24, end) in
  let _2 = k_put_u32_le(scr, 28, argc) in
  let _3 = k_put_u64_le(scr, 32, flag) in
  argc <= 1 ? default_ptr + ((_0+_1+_2+_3) & 0) :
  let _it = iterate(arg_val_s, argc, tbl, scr + ((_0+_1+_2+_3) & 0)) in
  let off = k_get_u32_le(scr, 20 + (_it & 0)) in
  off == 4294967295 ? default_ptr : (tbl + off);

effect(mmap)
fn arg_i64(tbl:int, end:int, argc:int, flag:int, default_val:int, scr:int) -> int =
  let p = arg_str(tbl, end, argc, flag, 0, scr) in
  p == 0 ? default_val :
  let v = k_parse_i64(p, 0, 24, scr) in
  k_get_u32_le(scr, 8 + (v & 0)) == 1 ? v : default_val;
