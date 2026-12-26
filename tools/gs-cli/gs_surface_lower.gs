import "std/slice.gs"

// gs_surface_lower.gs — GS v3 Surface Lowerer (compile-time, zero-libc, iterate-only)
// Supports:
//   - enum <E> { Var = Int, ... }           -> _COUNT, _is_valid
//   - flagset <F> { Flag = BitIdx, ... }    -> bit masks (1 << bit), _ALL, _has, _is_valid
//   - struct <S> { f: u8|u16|u32|u64|i64 | <OtherStruct>, ... }
//                                           -> natural alignment, _SIZE, _ALIGN, _off_*, _get_*, _set_*, _ptr_* (OOB -> -1)
//   - array <A> <ElemType> <Count>          -> _LEN, _ELEM_SIZE, _TOTAL_SIZE, _off_at (OOB -> -1), scalar _get/_set (OOB -> -1)
//   - view <V> on <S>                       -> _STRIDE, _at (OOB -> -1)
//   - while_bounded <N> <Max> <StepFn>      -> iterate-backed with negative sentinel break

effect(pure)
fn align_up(off:int, a:int) -> int = a <= 1 ? off : (((off + a - 1) / a) * a);

effect(pure)
fn bit_mask(bit:int) -> int = (bit < 0 || bit > 62) ? 0 : (1 << bit);

effect(mmap)
fn gb(b:int, o:int) -> int = buf_byte(b, o) & 255;

effect(mmap)
fn sb(b:int, o:int, v:int) -> int = buf_set_byte(b, o, v & 255);

effect(mmap)
fn sq(b:int, x:int) -> int = x != 999999999 ? b : b;

effect(mmap)
fn b_wr64(b:int, o:int, v:int) -> int = sq(b, buf_set_u64(b, o, v));

effect(mmap)
fn copy_argv_step(b:int, i:int) -> int =
  let done = buf_u64(b, 8) in
  done == 1 ? b : (
    let p = buf_u64(b, 0) in
    let dst = buf_u64(b, 16) in
    let c = buf_byte(p, i) & 255 in
    c == 0 ? b_wr64(sq(b, sb(b, dst + i, 0)), 8, 1) : sq(b, sb(b, dst + i, c))
  );

effect(mmap)
fn copy_argv_z(b:int, idx:int, dst:int, maxn:int) -> int =
  let p = cli_argv_ptr(idx) in
  let b1 = sq(b, buf_set_u64(b, 0, p) + buf_set_u64(b, 8, 0) + buf_set_u64(b, 16, dst)) in
  let b2 = iterate(copy_argv_step, maxn, b1) in
  sq(b2, sb(b2, dst + maxn, 0));

effect(mmap, openat, read, close)
fn read_nofollow(b:int, path_off:int, dst_off:int, maxn:int) -> int =
  let fd = sys_openat(-100, b + path_off, 131072, 0) in
  fd < 0 ? -1 : (
    let n = sys_read(fd, b + dst_off, maxn) in
    let _c = sys_close(fd) in
    _c >= 0 ? n : n
  );

effect(mmap, write)
fn emit_slice(b:int, off:int, len:int) -> int =
  len <= 0 ? b : sq(b, sys_write(buf_u64(b, 192), b + 8192 + off, len));

effect(mmap)
fn dec_rev_step(b:int, i:int) -> int =
  let x = buf_u64(b, 240) in
  let n = buf_u64(b, 248) in
  x <= 0 ? b : (
    let q = x / 10 in
    let d = x - q * 10 in
    sq(b, sb(b, 256 + n, 48 + d) + buf_set_u64(b, 240, q) + buf_set_u64(b, 248, n + 1))
  );

effect(mmap)
fn dec_emit_step(b:int, i:int) -> int =
  let n = buf_u64(b, 248) in
  let d = buf_u64(b, 240) in
  d >= n ? b : sq(b, sb(b, 288 + d, gb(b, 256 + n - 1 - d)) + buf_set_u64(b, 240, d + 1));

effect(mmap, write)
fn emit_int(b:int, v:int) -> int =
  let fd = buf_u64(b, 192) in
  v == 0 ? sq(b, sys_write(fd, "0", 1)) : (
    let b0 = v < 0 ? sq(b, sys_write(fd, "-", 1)) : b in
    let av = v < 0 ? (0 - v) : v in
    let b1 = sq(b0, buf_set_u64(b0, 240, av) + buf_set_u64(b0, 248, 0)) in
    let b2 = iterate(dec_rev_step, 20, b1) in
    let n = buf_u64(b2, 248) in
    let b3 = iterate(dec_emit_step, 20, b_wr64(b2, 240, 0)) in
    sq(b3, sys_write(fd, b3 + 288, n))
  );

effect(pure)
fn is_ws(c:int) -> int = (c == 32 || c == 9 || c == 13) ? 1 : 0;
effect(pure)
fn is_ident(c:int) -> int =
  ((c >= 65 && c <= 90) || (c >= 97 && c <= 122) || (c >= 48 && c <= 57) || c == 95) ? 1 : 0;
effect(pure)
fn is_digit(c:int) -> int = (c >= 48 && c <= 57) ? 1 : 0;

effect(mmap)
fn skip_ws_step(b:int, i:int) -> int =
  let p = buf_u64(b, 200) in
  let e = buf_u64(b, 208) in
  (p < e && is_ws(gb(b, 8192 + p)) == 1) ? b_wr64(b, 200, p + 1) : b;

effect(mmap)
fn skip_ws(b:int, p:int, e:int) -> int =
  buf_u64(iterate(skip_ws_step, 64, sq(b, buf_set_u64(b, 200, p) + buf_set_u64(b, 208, e))), 200);

effect(mmap)
fn scan_id_step(b:int, i:int) -> int =
  let p = buf_u64(b, 200) in
  let e = buf_u64(b, 208) in
  (p < e && is_ident(gb(b, 8192 + p)) == 1) ? b_wr64(b, 200, p + 1) : b;

effect(mmap)
fn scan_id(b:int, p:int, e:int) -> int =
  buf_u64(iterate(scan_id_step, 64, sq(b, buf_set_u64(b, 200, p) + buf_set_u64(b, 208, e))), 200);

effect(mmap)
fn scan_num_step(b:int, i:int) -> int =
  let p = buf_u64(b, 200) in
  let e = buf_u64(b, 208) in
  (p < e && is_digit(gb(b, 8192 + p)) == 1) ? (
    let v = buf_u64(b, 224) * 10 + (gb(b, 8192 + p) - 48) in
    sq(b, buf_set_u64(b, 224, v) + buf_set_u64(b, 200, p + 1))
  ) : b;

effect(mmap)
fn scan_int(b:int, p:int, e:int) -> int =
  let b1 = iterate(scan_num_step, 20, sq(b, buf_set_u64(b, 200, p) + buf_set_u64(b, 208, e) + buf_set_u64(b, 224, 0))) in
  buf_u64(b1, 224);

effect(mmap)
fn scan_nl_step(b:int, i:int) -> int =
  let p = buf_u64(b, 200) in
  let e = buf_u64(b, 208) in
  (p < e && gb(b, 8192 + p) != 10) ? b_wr64(b, 200, p + 1) : b;

effect(mmap)
fn scan_nl(b:int, p:int, e:int) -> int =
  buf_u64(iterate(scan_nl_step, 4096, sq(b, buf_set_u64(b, 200, p) + buf_set_u64(b, 208, e))), 200);

effect(mmap)
fn slice_eq_step(acc:int, i:int, b:int) -> int =
  let o1 = buf_u64(b, 200) in
  let o2 = buf_u64(b, 208) in
  acc == 0 ? 0 : (gb(b, 8192 + o1 + i) == gb(b, 8192 + o2 + i) ? 1 : 0);

effect(mmap)
fn slice_eq(b:int, o1:int, l1:int, o2:int, l2:int) -> int =
  l1 != l2 ? 0 :
  iterate(slice_eq_step, l1, 1, sq(b, buf_set_u64(b, 200, o1) + buf_set_u64(b, 208, o2)));

effect(mmap)
fn is_kw2(b:int, o:int, l:int, c0:int, c1:int) -> int =
  (l == 2 && gb(b, 8192 + o) == c0 && gb(b, 8192 + o + 1) == c1) ? 1 : 0;

effect(mmap)
fn is_kw3(b:int, o:int, l:int, c0:int, c1:int, c2:int) -> int =
  (l == 3 && gb(b, 8192 + o) == c0 && gb(b, 8192 + o + 1) == c1 && gb(b, 8192 + o + 2) == c2) ? 1 : 0;

effect(mmap)
fn is_kw4(b:int, o:int, l:int, c0:int, c1:int, c2:int, c3:int) -> int =
  (l == 4 && gb(b, 8192 + o) == c0 && gb(b, 8192 + o + 1) == c1 &&
   gb(b, 8192 + o + 2) == c2 && gb(b, 8192 + o + 3) == c3) ? 1 : 0;

effect(mmap)
fn is_kw5(b:int, o:int, l:int, c0:int, c1:int, c2:int, c3:int, c4:int) -> int =
  (l == 5 && gb(b, 8192 + o) == c0 && gb(b, 8192 + o + 1) == c1 &&
   gb(b, 8192 + o + 2) == c2 && gb(b, 8192 + o + 3) == c3 &&
   gb(b, 8192 + o + 4) == c4) ? 1 : 0;

effect(mmap)
fn is_kw6(b:int, o:int, l:int, c0:int, c1:int, c2:int, c3:int, c4:int, c5:int) -> int =
  (l == 6 && gb(b, 8192 + o) == c0 && gb(b, 8192 + o + 1) == c1 &&
   gb(b, 8192 + o + 2) == c2 && gb(b, 8192 + o + 3) == c3 &&
   gb(b, 8192 + o + 4) == c4 && gb(b, 8192 + o + 5) == c5) ? 1 : 0;

effect(mmap)
fn is_kw7(b:int, o:int, l:int, c0:int, c1:int, c2:int, c3:int, c4:int, c5:int, c6:int) -> int =
  (l == 7 && gb(b, 8192 + o) == c0 && gb(b, 8192 + o + 1) == c1 &&
   gb(b, 8192 + o + 2) == c2 && gb(b, 8192 + o + 3) == c3 &&
   gb(b, 8192 + o + 4) == c4 && gb(b, 8192 + o + 5) == c5 &&
   gb(b, 8192 + o + 6) == c6) ? 1 : 0;

effect(mmap)
fn is_while_bounded(b:int, o:int, l:int) -> int =
  (l == 13 &&
   gb(b, 8192 + o + 0) == 119 && gb(b, 8192 + o + 1) == 104 &&
   gb(b, 8192 + o + 2) == 105 && gb(b, 8192 + o + 3) == 108 &&
   gb(b, 8192 + o + 4) == 101 && gb(b, 8192 + o + 5) == 95 &&
   gb(b, 8192 + o + 6) == 98 && gb(b, 8192 + o + 7) == 111 &&
   gb(b, 8192 + o + 8) == 117 && gb(b, 8192 + o + 9) == 110 &&
   gb(b, 8192 + o + 10) == 100 && gb(b, 8192 + o + 11) == 101 &&
   gb(b, 8192 + o + 12) == 100) ? 1 : 0;

effect(mmap)
fn find_struct_step(acc:int, idx:int, b:int) -> int =
  let ns = buf_u64(b, 128) in
  (acc >= 0 || idx >= ns) ? acc : (
    let ent = 2048 + idx * 16 in
    slice_eq(b, buf_u64(b, 216), buf_u64(b, 224), bslice_get_u32_le(b, ent), bslice_get_u32_le(b, ent + 4)) == 1 ?
      idx : -1
  );

effect(mmap)
fn find_struct_idx(b:int, off:int, len:int) -> int =
  iterate(find_struct_step, 16, -1, sq(b, buf_set_u64(b, 216, off) + buf_set_u64(b, 224, len)));

effect(mmap)
fn find_struct_size(b:int, off:int, len:int) -> int =
  let idx = find_struct_idx(b, off, len) in
  idx < 0 ? -1 : bslice_get_u32_le(b, 2048 + idx * 16 + 8);

effect(mmap)
fn find_struct_align(b:int, off:int, len:int) -> int =
  let idx = find_struct_idx(b, off, len) in
  idx < 0 ? -1 : bslice_get_u32_le(b, 2048 + idx * 16 + 12);

effect(mmap)
fn find_enum_step(acc:int, idx:int, b:int) -> int =
  let ne = buf_u64(b, 160) in
  (acc >= 0 || idx >= ne) ? acc : (
    let ent = 5120 + idx * 16 in
    slice_eq(b, buf_u64(b, 640), buf_u64(b, 648), bslice_get_u32_le(b, ent), bslice_get_u32_le(b, ent + 4)) == 1 ?
      idx : -1
  );

effect(mmap)
fn find_enum_count(b:int, off:int, len:int) -> int =
  let idx = iterate(find_enum_step, 16, -1, sq(b, buf_set_u64(b, 640, off) + buf_set_u64(b, 648, len))) in
  idx < 0 ? -1 : bslice_get_u32_le(b, 5120 + idx * 16 + 8);

effect(mmap, write)
fn emit_match_paren_step(b:int, i:int) -> int =
  i < buf_u64(b, 608) ? sq(b, sys_write(buf_u64(b, 192), ")", 1)) : b;

effect(mmap, write)
effect(mmap)
fn is_lookup_table(b:int, o:int, l:int) -> int =
  (l == 12 &&
   gb(b, 8192 + o + 0) == 108 && gb(b, 8192 + o + 1) == 111 &&
   gb(b, 8192 + o + 2) == 111 && gb(b, 8192 + o + 3) == 107 &&
   gb(b, 8192 + o + 4) == 117 && gb(b, 8192 + o + 5) == 112 &&
   gb(b, 8192 + o + 6) == 95 && gb(b, 8192 + o + 7) == 116 &&
   gb(b, 8192 + o + 8) == 97 && gb(b, 8192 + o + 9) == 98 &&
   gb(b, 8192 + o + 10) == 108 && gb(b, 8192 + o + 11) == 101) ? 1 : 0;

effect(mmap, write)
fn emit_lut_paren_step(b:int, i:int) -> int =
  i < buf_u64(b, 712) ? sq(b, sys_write(buf_u64(b, 192), ")", 1)) : b;

effect(mmap, write)
fn emit_lut_end(b:int) -> int =
  let fd = buf_u64(b, 192) in
  let cnt = buf_u64(b, 712) in
  let n_off = buf_u64(b, 720) in
  let n_len = buf_u64(b, 728) in
  let b0 = b_wr64(b, 704, 0) in
  cnt <= 0 ? (
    let _z = sys_write(fd, "-1;\n", 4) in
    b_wr64(sq(b0, _z), 24, 15)
  ) : (
    let _0 = sys_write(fd, "-1", 2) in
    let b1 = iterate(emit_lut_paren_step, 64, sq(b0, _0)) in
    let _1 = sys_write(fd, ";\neffect(pure)\nfn ", 18) in
    let b2 = emit_slice(sq(b1, _1), n_off, n_len) in
    let _2 = sys_write(fd, "_COUNT() -> int = ", 18) in
    let b3 = emit_int(sq(b2, _2), cnt) in
    let _3 = sys_write(fd, ";\neffect(pure)\nfn ", 18) in
    let b4 = emit_slice(sq(b3, _3), n_off, n_len) in
    let _4 = sys_write(fd, "_contains(k:int) -> int = ", 26) in
    let b5 = emit_slice(sq(b4, _4), n_off, n_len) in
    sq(b5, sys_write(fd, "_get(k) != -1 ? 1 : 0;\n", 23))
  );

effect(mmap, write)
fn parse_lut_entry(b:int, p0:int, le:int, fd:int) -> int =
  let k_e = scan_id(b, p0, le) in
  let key = scan_int(b, p0, k_e) in
  let p1 = skip_ws(b, k_e, le) in
  (p1 < le && gb(b, 8192 + p1) == 61) ? (
    let v_s = skip_ws(b, p1 + 1, le) in
    let val = scan_int(b, v_s, le) in
    let b1 = b_wr64(b, 712, buf_u64(b, 712) + 1) in
    let _0 = sys_write(fd, "  k == ", 7) in
    let b2 = emit_int(sq(b1, _0), key) in
    let _1 = sys_write(fd, " ? ", 3) in
    let b3 = emit_int(sq(b2, _1), val) in
    sq(b3, sys_write(fd, " : (\n", 5))
  ) : b_wr64(b, 24, 16);

effect(mmap, write)
fn parse_lut_decl(b:int, k_end:int, le:int, fd:int) -> int =
  let n_s = skip_ws(b, k_end, le) in
  let n_e = scan_id(b, n_s, le) in
  let b1 = sq(b, buf_set_u64(b, 704, 1) + buf_set_u64(b, 712, 0) + buf_set_u64(b, 720, n_s) + buf_set_u64(b, 728, n_e - n_s)) in
  let _0 = sys_write(fd, "effect(pure)\nfn ", 16) in
  let b2 = emit_slice(sq(b1, _0), n_s, n_e - n_s) in
  sq(b2, sys_write(fd, "_get(k:int) -> int =\n", 21));

effect(mmap, write)
fn emit_fsm_paren_step(b:int, i:int) -> int =
  i < buf_u64(b, 752) ? sq(b, sys_write(buf_u64(b, 192), ")", 1)) : b;

effect(mmap, write)
fn emit_fsm_end(b:int) -> int =
  let fd = buf_u64(b, 192) in
  let ns = buf_u64(b, 744) in
  let ec = buf_u64(b, 752) in
  let n_off = buf_u64(b, 760) in
  let n_len = buf_u64(b, 768) in
  let b0 = b_wr64(b, 736, 0) in
  ec <= 0 ? (
    let _z = sys_write(fd, "-1;\n", 4) in
    b_wr64(sq(b0, _z), 24, 19)
  ) : (
    let _0 = sys_write(fd, "-1", 2) in
    let b1 = iterate(emit_fsm_paren_step, 64, sq(b0, _0)) in
    let _1 = sys_write(fd, ";\neffect(pure)\nfn ", 18) in
    let b2 = emit_slice(sq(b1, _1), n_off, n_len) in
    let _2 = sys_write(fd, "_STATES() -> int = ", 19) in
    let b3 = emit_int(sq(b2, _2), ns) in
    let _3 = sys_write(fd, ";\neffect(pure)\nfn ", 18) in
    let b4 = emit_slice(sq(b3, _3), n_off, n_len) in
    let _4 = sys_write(fd, "_EDGES() -> int = ", 18) in
    let b5 = emit_int(sq(b4, _4), ec) in
    let _5 = sys_write(fd, ";\neffect(pure)\nfn ", 18) in
    let b6 = emit_slice(sq(b5, _5), n_off, n_len) in
    let _6 = sys_write(fd, "_valid(st:int, ev:int) -> int = ", 32) in
    let b7 = emit_slice(sq(b6, _6), n_off, n_len) in
    sq(b7, sys_write(fd, "_next(st, ev) != -1 ? 1 : 0;\n", 29))
  );

effect(mmap)
fn dup_fsm_edge_step(b:int, i:int) -> int =
  let cnt = buf_u64(b, 896) in
  (buf_u64(b, 920) == 1 || i >= cnt) ? b : (
    (buf_u64(b, 82000 + i * 16) == buf_u64(b, 904) && buf_u64(b, 82008 + i * 16) == buf_u64(b, 912)) ? b_wr64(b, 920, 1) : b
  );

effect(mmap)
fn check_dup_fsm_edge(b:int, fr:int, ev:int) -> int =
  let cnt = buf_u64(b, 896) in
  let b1 = sq(b, buf_set_u64(b, 904, fr) + buf_set_u64(b, 912, ev) + buf_set_u64(b, 920, 0)) in
  let b2 = iterate(dup_fsm_edge_step, 64, b1) in
  buf_u64(b2, 920) == 1 ? b_wr64(b2, 24, 22) : (
    cnt >= 64 ? b2 : sq(b2, buf_set_u64(b2, 82000 + cnt * 16, fr) + buf_set_u64(b2, 82008 + cnt * 16, ev) + buf_set_u64(b2, 896, cnt + 1))
  );

effect(mmap, write)
fn parse_fsm_edge(b:int, p0:int, le:int, fd:int) -> int =
  let a_e = scan_id(b, p0, le) in
  let fr = scan_int(b, p0, a_e) in
  let b_s = skip_ws(b, a_e, le) in
  let b_e = scan_id(b, b_s, le) in
  let ev = scan_int(b, b_s, b_e) in
  let c_s = skip_ws(b, b_e, le) in
  let c_e = scan_id(b, c_s, le) in
  let to = scan_int(b, c_s, c_e) in
  let ns = buf_u64(b, 744) in
  (fr < 0 || fr >= ns || to < 0 || to >= ns || ev < 0) ? b_wr64(b, 24, 18) : (
    let b_d = check_dup_fsm_edge(b, fr, ev) in
    buf_u64(b_d, 24) != 0 ? b_d : (
      let b1 = b_wr64(b_d, 752, buf_u64(b_d, 752) + 1) in
      let _0 = sys_write(fd, "  (st == ", 9) in
      let b2 = emit_int(sq(b1, _0), fr) in
      let _1 = sys_write(fd, " && ev == ", 10) in
      let b3 = emit_int(sq(b2, _1), ev) in
      let _2 = sys_write(fd, ") ? ", 4) in
      let b4 = emit_int(sq(b3, _2), to) in
      sq(b4, sys_write(fd, " : (\n", 5))
    )
  );

effect(mmap, write)
fn parse_fsm_decl(b:int, k_end:int, le:int, fd:int) -> int =
  let n_s = skip_ws(b, k_end, le) in
  let n_e = scan_id(b, n_s, le) in
  let s_s = skip_ws(b, n_e, le) in
  let s_e = scan_id(b, s_s, le) in
  let ns = scan_int(b, s_s, s_e) in
  (ns <= 0 || ns > 64) ? b_wr64(b, 24, 17) : (
    let b0 = check_dup_decl(b, n_s, n_e - n_s) in
    buf_u64(b0, 24) != 0 ? b0 : (
    let b1 = sq(b0, buf_set_u64(b0, 736, 1) + buf_set_u64(b, 744, ns) + buf_set_u64(b, 752, 0) + buf_set_u64(b, 760, n_s) + buf_set_u64(b, 768, n_e - n_s) + buf_set_u64(b, 896, 0)) in
    let _0 = sys_write(fd, "effect(pure)\nfn ", 16) in
    let b2 = emit_slice(sq(b1, _0), n_s, n_e - n_s) in
    let b3 = sq(b2, sys_write(fd, "_next(st:int, ev:int) -> int =\n", 31)) in
    maybe_inline_block(b3, s_e, le, fd)
    )
  );

effect(mmap)
fn is_for_range(b:int, o:int, l:int) -> int =
  (l == 9 &&
   gb(b, 8192 + o + 0) == 102 && gb(b, 8192 + o + 1) == 111 &&
   gb(b, 8192 + o + 2) == 114 && gb(b, 8192 + o + 3) == 95 &&
   gb(b, 8192 + o + 4) == 114 && gb(b, 8192 + o + 5) == 97 &&
   gb(b, 8192 + o + 6) == 110 && gb(b, 8192 + o + 7) == 103 &&
   gb(b, 8192 + o + 8) == 101) ? 1 : 0;

effect(mmap, write)
fn emit_for_range(b:int, n_s:int, n_e:int, st:int, en:int, mx:int, f_s:int, f_e:int) -> int =
  let fd = buf_u64(b, 192) in
  let span = en - st in
  (st < 0 || en < st || mx <= 0 || span > mx) ? b_wr64(b, 24, 14) : (
    let _0 = sys_write(fd, "effect(pure)\nfn ", 16) in
    let b1 = emit_slice(sq(b, _0), n_s, n_e - n_s) in
    let _1 = sys_write(fd, "_START() -> int = ", 18) in
    let b2 = emit_int(sq(b1, _1), st) in
    let _2 = sys_write(fd, ";\neffect(pure)\nfn ", 18) in
    let b3 = emit_slice(sq(b2, _2), n_s, n_e - n_s) in
    let _3 = sys_write(fd, "_END() -> int = ", 16) in
    let b4 = emit_int(sq(b3, _3), en) in
    let _4 = sys_write(fd, ";\neffect(pure)\nfn ", 18) in
    let b5 = emit_slice(sq(b4, _4), n_s, n_e - n_s) in
    let _5 = sys_write(fd, "_SPAN() -> int = ", 17) in
    let b6 = emit_int(sq(b5, _5), span) in
    let _6 = sys_write(fd, ";\neffect(pure)\nfn ", 18) in
    let b7 = emit_slice(sq(b6, _6), n_s, n_e - n_s) in
    let _7 = sys_write(fd, "_step(acc:int, i:int) -> int = (i >= ", 37) in
    let b8 = emit_int(sq(b7, _7), span) in
    let _8 = sys_write(fd, " || acc < 0) ? acc : ", 21) in
    let b9 = emit_slice(sq(b8, _8), f_s, f_e - f_s) in
    let _9 = sys_write(fd, "(acc, ", 6) in
    let ba = emit_int(sq(b9, _9), st) in
    let _a = sys_write(fd, " + i);\neffect(pure)\nfn ", 23) in
    let bb = emit_slice(sq(ba, _a), n_s, n_e - n_s) in
    let _b = sys_write(fd, "_run(init:int) -> int = iterate(", 32) in
    let bc = emit_slice(sq(bb, _b), n_s, n_e - n_s) in
    let _c = sys_write(fd, "_step, ", 7) in
    let bd = emit_int(sq(bc, _c), mx) in
    sq(bd, sys_write(fd, ", init);\n", 9))
  );

effect(mmap)
fn is_result_err(b:int, o:int, l:int) -> int =
  (l == 10 &&
   gb(b, 8192 + o + 0) == 114 && gb(b, 8192 + o + 1) == 101 &&
   gb(b, 8192 + o + 2) == 115 && gb(b, 8192 + o + 3) == 117 &&
   gb(b, 8192 + o + 4) == 108 && gb(b, 8192 + o + 5) == 116 &&
   gb(b, 8192 + o + 6) == 95 && gb(b, 8192 + o + 7) == 101 &&
   gb(b, 8192 + o + 8) == 114 && gb(b, 8192 + o + 9) == 114) ? 1 : 0;

effect(mmap, write)
fn emit_result_err_end(b:int) -> int =
  let fd = buf_u64(b, 192) in
  let e_off = buf_u64(b, 688) in
  let e_len = buf_u64(b, 696) in
  let mn = buf_u64(b, 672) in
  let mx = buf_u64(b, 680) in
  let b1 = b_wr64(b, 656, 0) in
  let _0 = sys_write(fd, "effect(pure)\nfn ", 16) in
  let b2 = emit_slice(sq(b1, _0), e_off, e_len) in
  let _1 = sys_write(fd, "_OK() -> int = 0;\neffect(pure)\nfn ", 34) in
  let b3 = emit_slice(sq(b2, _1), e_off, e_len) in
  let _2 = sys_write(fd, "_is_ok(rc:int) -> int = rc == 0 ? 1 : 0;\neffect(pure)\nfn ", 57) in
  let b4 = emit_slice(sq(b3, _2), e_off, e_len) in
  let _3 = sys_write(fd, "_is_err(rc:int) -> int = rc != 0 ? 1 : 0;\neffect(pure)\nfn ", 58) in
  let b5 = emit_slice(sq(b4, _3), e_off, e_len) in
  let _4 = sys_write(fd, "_in_range(rc:int) -> int = (rc >= ", 34) in
  let b6 = emit_int(sq(b5, _4), mn) in
  let _5 = sys_write(fd, " && rc <= ", 10) in
  let b7 = emit_int(sq(b6, _5), mx) in
  let _6 = sys_write(fd, ") ? 1 : 0;\neffect(pure)\nfn ", 27) in
  let b8 = emit_slice(sq(b7, _6), e_off, e_len) in
  let _7 = sys_write(fd, "_normalize(rc:int) -> int = rc == 0 ? 0 : ((rc >= ", 50) in
  let b9 = emit_int(sq(b8, _7), mn) in
  let _8 = sys_write(fd, " && rc <= ", 10) in
  let ba = emit_int(sq(b9, _8), mx) in
  sq(ba, sys_write(fd, ") ? rc : -1);\n", 14));

effect(mmap, write)
fn emit_match_end(b:int) -> int =
  let fd = buf_u64(b, 192) in
  let arms = buf_u64(b, 608) in
  let exp = buf_u64(b, 632) in
  let b1 = sq(b, sys_write(fd, "-1", 2)) in
  let b2 = iterate(emit_match_paren_step, 64, b1) in
  let b3 = sq(b2, sys_write(fd, ";\n", 2)) in
  let b4 = b_wr64(b3, 600, 0) in
  (exp > 0 && arms < exp) ? b_wr64(b4, 24, 8) : b4;

// Type widths: u8=1, u16=2, u32=4, u64=8, i64=8
effect(mmap)
fn type_width(b:int, o:int, l:int) -> int =
  is_kw2(b, o, l, 117, 56) == 1 ? 1 : (
    is_kw3(b, o, l, 117, 49, 54) == 1 ? 2 : (
      is_kw3(b, o, l, 117, 51, 50) == 1 ? 4 : (
        is_kw3(b, o, l, 117, 54, 52) == 1 ? 8 : (
          is_kw3(b, o, l, 105, 54, 52) == 1 ? 8 : 0
        )
      )
    )
  );

effect(mmap, write)
fn emit_le_get_step(b:int, k:int) -> int =
  let fd = buf_u64(b, 192) in
  let off = buf_u64(b, 32) in
  let _0 = k > 0 ? sys_write(fd, " | ", 3) : 0 in
  let _1 = sys_write(sq(fd, _0), "(buf_byte(b, base + ", 20) in
  let b1 = emit_int(sq(b, _1), off + k) in
  let _2 = sys_write(fd, ") & 255)", 8) in
  k > 0 ? (
    let _3 = sys_write(sq(fd, _2), " << ", 4) in
    emit_int(sq(b1, _3), k * 8)
  ) : sq(b1, _2);

effect(mmap, write)
fn emit_le_set_step(b:int, k:int) -> int =
  let fd = buf_u64(b, 192) in
  let off = buf_u64(b, 32) in
  let _0 = k > 0 ? sys_write(fd, " + ", 3) : 0 in
  let _1 = sys_write(sq(fd, _0), "buf_set_byte(b, base + ", 23) in
  let b1 = emit_int(sq(b, _1), off + k) in
  k == 0 ? (
    sq(b1, sys_write(fd, ", v & 255)", 10))
  ) : (
    let _2 = sys_write(fd, ", (v >> ", 8) in
    let b2 = emit_int(sq(b1, _2), k * 8) in
    sq(b2, sys_write(fd, ") & 255)", 8))
  );

effect(mmap, write)
fn emit_arr_get_step(b:int, k:int) -> int =
  let fd = buf_u64(b, 192) in
  let _0 = k > 0 ? sys_write(fd, " | ", 3) : 0 in
  let _1 = sys_write(sq(fd, _0), "(buf_byte(b, off + ", 19) in
  let b1 = emit_int(sq(b, _1), k) in
  let _2 = sys_write(fd, ") & 255)", 8) in
  k > 0 ? (
    let _3 = sys_write(sq(fd, _2), " << ", 4) in
    emit_int(sq(b1, _3), k * 8)
  ) : sq(b1, _2);

effect(mmap, write)
fn emit_arr_set_step(b:int, k:int) -> int =
  let fd = buf_u64(b, 192) in
  let _0 = k > 0 ? sys_write(fd, " + ", 3) : 0 in
  let _1 = sys_write(sq(fd, _0), "buf_set_byte(b, off + ", 22) in
  let b1 = emit_int(sq(b, _1), k) in
  k == 0 ? (
    sq(b1, sys_write(fd, ", v & 255)", 10))
  ) : (
    let _2 = sys_write(fd, ", (v >> ", 8) in
    let b2 = emit_int(sq(b1, _2), k * 8) in
    sq(b2, sys_write(fd, ") & 255)", 8))
  );

effect(mmap, write)
fn emit_struct_field(b:int, f_off:int, f_len:int, w:int, fa:int) -> int =
  let fd = buf_u64(b, 192) in
  let sn_off = buf_u64(b, 40) in
  let sn_len = buf_u64(b, 48) in
  let off = align_up(buf_u64(b, 32), fa) in
  let end_off = off + w in
  let cur_a = buf_u64(b, 136) in
  let new_a = fa > cur_a ? fa : cur_a in
  let b0 = sq(b, buf_set_u64(b, 32, off) + buf_set_u64(b, 136, new_a)) in
  let _0 = sys_write(fd, "effect(pure)\nfn ", 16) in
  let b1 = emit_slice(sq(b0, _0), sn_off, sn_len) in
  let _1 = sys_write(fd, "_off_", 5) in
  let b2 = emit_slice(sq(b1, _1), f_off, f_len) in
  let _2 = sys_write(fd, "() -> int = ", 12) in
  let b3 = emit_int(sq(b2, _2), off) in
  let _3 = sys_write(fd, ";\n", 2) in
  let _4 = sys_write(sq(fd, _3), "effect(mmap)\nfn ", 16) in
  let b4 = emit_slice(sq(b3, _4), sn_off, sn_len) in
  let _5 = sys_write(fd, "_get_", 5) in
  let b5 = emit_slice(sq(b4, _5), f_off, f_len) in
  let _6 = sys_write(fd, "(b:int, base:int, cap:int) -> int = (base < 0 || base + ", 56) in
  let b6 = emit_int(sq(b5, _6), end_off) in
  let _7 = sys_write(fd, " > cap) ? -1 : (", 16) in
  let b7 = iterate(emit_le_get_step, w, sq(b6, _7)) in
  let _8 = sys_write(fd, ");\n", 3) in
  let _9 = sys_write(sq(fd, _8), "effect(mmap)\nfn ", 16) in
  let b8 = emit_slice(sq(b7, _9), sn_off, sn_len) in
  let _a = sys_write(fd, "_set_", 5) in
  let b9 = emit_slice(sq(b8, _a), f_off, f_len) in
  let _b = sys_write(fd, "(b:int, base:int, cap:int, v:int) -> int = (base < 0 || base + ", 63) in
  let ba = emit_int(sq(b9, _b), end_off) in
  let _c = sys_write(fd, " > cap) ? -1 : ((", 17) in
  let bb = iterate(emit_le_set_step, w, sq(ba, _c)) in
  let _d = sys_write(fd, ") & 0);\n", 8) in
  b_wr64(sq(bb, _d), 32, end_off);

effect(mmap, write)
fn emit_struct_nested_field(b:int, f_off:int, f_len:int, w:int, fa:int) -> int =
  let fd = buf_u64(b, 192) in
  let sn_off = buf_u64(b, 40) in
  let sn_len = buf_u64(b, 48) in
  let off = align_up(buf_u64(b, 32), fa) in
  let end_off = off + w in
  let cur_a = buf_u64(b, 136) in
  let new_a = fa > cur_a ? fa : cur_a in
  let b0 = sq(b, buf_set_u64(b, 32, end_off) + buf_set_u64(b, 136, new_a)) in
  let _0 = sys_write(fd, "effect(pure)\nfn ", 16) in
  let b1 = emit_slice(sq(b0, _0), sn_off, sn_len) in
  let _1 = sys_write(fd, "_off_", 5) in
  let b2 = emit_slice(sq(b1, _1), f_off, f_len) in
  let _2 = sys_write(fd, "() -> int = ", 12) in
  let b3 = emit_int(sq(b2, _2), off) in
  let _3 = sys_write(fd, ";\neffect(pure)\nfn ", 18) in
  let b4 = emit_slice(sq(b3, _3), sn_off, sn_len) in
  let _4 = sys_write(fd, "_ptr_", 5) in
  let b5 = emit_slice(sq(b4, _4), f_off, f_len) in
  let _5 = sys_write(fd, "(base:int, cap:int) -> int = (base < 0 || base + ", 49) in
  let b6 = emit_int(sq(b5, _5), end_off) in
  let _6 = sys_write(fd, " > cap) ? -1 : (base + ", 23) in
  let b7 = emit_int(sq(b6, _6), off) in
  sq(b7, sys_write(fd, ");\n", 3));

effect(mmap, write)
fn emit_struct_end(b:int) -> int =
  let fd = buf_u64(b, 192) in
  let sn_off = buf_u64(b, 40) in
  let sn_len = buf_u64(b, 48) in
  let al = buf_u64(b, 136) in
  let eff_al = al > 0 ? al : 1 in
  let sz = align_up(buf_u64(b, 32), eff_al) in
  let ns = buf_u64(b, 128) in
  let ent = 2048 + ns * 16 in
  let b1 = sq(b, bslice_put_u32_le(b, ent, sn_off) + bslice_put_u32_le(b, ent + 4, sn_len) +
                 bslice_put_u32_le(b, ent + 8, sz) + bslice_put_u32_le(b, ent + 12, eff_al) +
                 buf_set_u64(b, 128, ns + 1) + buf_set_u64(b, 56, 0)) in
  let _0 = sys_write(fd, "effect(pure)\nfn ", 16) in
  let b2 = emit_slice(sq(b1, _0), sn_off, sn_len) in
  let _1 = sys_write(fd, "_SIZE() -> int = ", 17) in
  let b3 = emit_int(sq(b2, _1), sz) in
  let _2 = sys_write(fd, ";\neffect(pure)\nfn ", 18) in
  let b4 = emit_slice(sq(b3, _2), sn_off, sn_len) in
  let _3 = sys_write(fd, "_ALIGN() -> int = ", 18) in
  let b5 = emit_int(sq(b4, _3), eff_al) in
  sq(b5, sys_write(fd, ";\n", 2));

effect(mmap, write)
fn emit_enum_end(b:int) -> int =
  let fd = buf_u64(b, 192) in
  let en_off = buf_u64(b, 96) in
  let en_len = buf_u64(b, 104) in
  let cnt = buf_u64(b, 72) in
  let mn = buf_u64(b, 80) in
  let mx = buf_u64(b, 88) in
  let old_ne = buf_u64(b, 160) in
  let ent = 5120 + old_ne * 16 in
  let b0 = sq(b, bslice_put_u32_le(b, ent, en_off) + bslice_put_u32_le(b, ent + 4, en_len) + bslice_put_u32_le(b, ent + 8, cnt) + bslice_put_u32_le(b, ent + 12, 0)) in
  let b1 = sq(b0, buf_set_u64(b0, 160, old_ne + 1) + buf_set_u64(b0, 64, 0)) in
  let _0 = sys_write(fd, "effect(pure)\nfn ", 16) in
  let b2 = emit_slice(sq(b1, _0), en_off, en_len) in
  let _1 = sys_write(fd, "_COUNT() -> int = ", 18) in
  let b3 = emit_int(sq(b2, _1), cnt) in
  let _2 = sys_write(fd, ";\neffect(pure)\nfn ", 18) in
  let b4 = emit_slice(sq(b3, _2), en_off, en_len) in
  let _3 = sys_write(fd, "_is_valid(v:int) -> int = (v >= ", 32) in
  let b5 = emit_int(sq(b4, _3), mn) in
  let _4 = sys_write(fd, " && v <= ", 9) in
  let b6 = emit_int(sq(b5, _4), mx) in
  sq(b6, sys_write(fd, ") ? 1 : 0;\n", 11));

effect(mmap, write)
fn emit_flagset_end(b:int) -> int =
  let fd = buf_u64(b, 192) in
  let fs_off = buf_u64(b, 96) in
  let fs_len = buf_u64(b, 104) in
  let mask = buf_u64(b, 152) in
  let b1 = b_wr64(b, 144, 0) in
  let _0 = sys_write(fd, "effect(pure)\nfn ", 16) in
  let b2 = emit_slice(sq(b1, _0), fs_off, fs_len) in
  let _1 = sys_write(fd, "_ALL() -> int = ", 16) in
  let b3 = emit_int(sq(b2, _1), mask) in
  let _2 = sys_write(fd, ";\neffect(pure)\nfn ", 18) in
  let b4 = emit_slice(sq(b3, _2), fs_off, fs_len) in
  let _3 = sys_write(fd, "_has(m:int, f:int) -> int = (m & f) == f ? 1 : 0;\neffect(pure)\nfn ", 66) in
  let b5 = emit_slice(sq(b4, _3), fs_off, fs_len) in
  let _4 = sys_write(fd, "_is_valid(m:int) -> int = (m >= 0 && (m & ", 42) in
  let b6 = emit_int(sq(b5, _4), mask) in
  sq(b6, sys_write(fd, ") == m) ? 1 : 0;\n", 17));

effect(mmap, write)
fn emit_array_decl(b:int, n_s:int, n_e:int, esz:int, is_scalar:int, cnt:int) -> int =
  let fd = buf_u64(b, 192) in
  let total = esz * cnt in
  let _0 = sys_write(fd, "effect(pure)\nfn ", 16) in
  let b1 = emit_slice(sq(b, _0), n_s, n_e - n_s) in
  let _1 = sys_write(fd, "_LEN() -> int = ", 16) in
  let b2 = emit_int(sq(b1, _1), cnt) in
  let _2 = sys_write(fd, ";\neffect(pure)\nfn ", 18) in
  let b3 = emit_slice(sq(b2, _2), n_s, n_e - n_s) in
  let _3 = sys_write(fd, "_ELEM_SIZE() -> int = ", 22) in
  let b4 = emit_int(sq(b3, _3), esz) in
  let _4 = sys_write(fd, ";\neffect(pure)\nfn ", 18) in
  let b5 = emit_slice(sq(b4, _4), n_s, n_e - n_s) in
  let _5 = sys_write(fd, "_TOTAL_SIZE() -> int = ", 23) in
  let b6 = emit_int(sq(b5, _5), total) in
  let _6 = sys_write(fd, ";\neffect(pure)\nfn ", 18) in
  let b7 = emit_slice(sq(b6, _6), n_s, n_e - n_s) in
  let _7 = sys_write(fd, "_off_at(idx:int) -> int = (idx < 0 || idx >= ", 45) in
  let b8 = emit_int(sq(b7, _7), cnt) in
  let _8 = sys_write(fd, ") ? -1 : (idx * ", 16) in
  let b9 = emit_int(sq(b8, _8), esz) in
  let _9 = sys_write(fd, ");\n", 3) in
  is_scalar == 0 ? sq(b9, _9) : (
    let _a = sys_write(sq(fd, _9), "effect(mmap)\nfn ", 16) in
    let ba = emit_slice(sq(b9, _a), n_s, n_e - n_s) in
    let _b = sys_write(fd, "_get(b:int, base:int, cap:int, idx:int) -> int = (idx < 0 || idx >= ", 68) in
    let bb = emit_int(sq(ba, _b), cnt) in
    let _c = sys_write(fd, " || base < 0 || base + (idx + 1) * ", 35) in
    let bc = emit_int(sq(bb, _c), esz) in
    let _d = sys_write(fd, " > cap) ? -1 : (let off = base + idx * ", 39) in
    let bd = emit_int(sq(bc, _d), esz) in
    let _e = sys_write(fd, " in ", 4) in
    let be = iterate(emit_arr_get_step, esz, sq(bd, _e)) in
    let _f = sys_write(fd, ");\neffect(mmap)\nfn ", 19) in
    let bf = emit_slice(sq(be, _f), n_s, n_e - n_s) in
    let _g = sys_write(fd, "_set(b:int, base:int, cap:int, idx:int, v:int) -> int = (idx < 0 || idx >= ", 75) in
    let bg = emit_int(sq(bf, _g), cnt) in
    let _h = sys_write(fd, " || base < 0 || base + (idx + 1) * ", 35) in
    let bh = emit_int(sq(bg, _h), esz) in
    let _i = sys_write(fd, " > cap) ? -1 : (let off = base + idx * ", 39) in
    let bi = emit_int(sq(bh, _i), esz) in
    let _j = sys_write(fd, " in (", 5) in
    let bj = iterate(emit_arr_set_step, esz, sq(bi, _j)) in
    sq(bj, sys_write(fd, ") & 0);\n", 8))
  );

effect(mmap, write)
fn emit_int_fd(b:int, fd:int, v:int) -> int =
  v == 0 ? sq(b, sys_write(fd, "0", 1)) : (
    let b0 = v < 0 ? sq(b, sys_write(fd, "-", 1)) : b in
    let av = v < 0 ? (0 - v) : v in
    let b1 = sq(b0, buf_set_u64(b0, 240, av) + buf_set_u64(b0, 248, 0)) in
    let b2 = iterate(dec_rev_step, 20, b1) in
    let n = buf_u64(b2, 248) in
    let b3 = iterate(dec_emit_step, 20, b_wr64(b2, 240, 0)) in
    sq(b3, sys_write(fd, b3 + 288, n))
  );

effect(mmap)
fn find_byte_step(b:int, i:int) -> int =
  let found = buf_u64(b, 808) in
  let cur = buf_u64(b, 792) in
  let lim = buf_u64(b, 800) in
  (found >= 0 || cur >= lim) ? b : (
    gb(b, 8192 + cur) == buf_u64(b, 784) ? b_wr64(b, 808, cur) : b_wr64(b, 792, cur + 1)
  );

effect(mmap)
fn find_byte(b:int, s:int, e:int, ch:int) -> int =
  let b1 = sq(b, buf_set_u64(b, 784, ch) + buf_set_u64(b, 792, s) + buf_set_u64(b, 800, e) + buf_set_u64(b, 808, -1)) in
  let b2 = iterate(find_byte_step, 256, b1) in
  buf_u64(b2, 808);

effect(mmap)
fn dup_eq_step(b:int, i:int) -> int =
  let len = buf_u64(b, 880) in
  (buf_u64(b, 888) == 0 || i >= len) ? b : (
    gb(b, 8192 + buf_u64(b, 864) + i) == gb(b, 8192 + buf_u64(b, 872) + i) ? b : b_wr64(b, 888, 0)
  );

effect(mmap)
fn dup_eq_in(b:int, a_off:int, b_off:int, len:int) -> int =
  let b1 = sq(b, buf_set_u64(b, 864, a_off) + buf_set_u64(b, 872, b_off) + buf_set_u64(b, 880, len) + buf_set_u64(b, 888, 1)) in
  let b2 = iterate(dup_eq_step, 64, b1) in
  buf_u64(b2, 888);

effect(mmap)
fn dup_name_step(b:int, i:int) -> int =
  let cnt = buf_u64(b, 832) in
  (buf_u64(b, 856) == 1 || i >= cnt) ? b : (
    let e_off = buf_u64(b, 80000 + i * 16) in
    let e_len = buf_u64(b, 80008 + i * 16) in
    (e_len == buf_u64(b, 848) && dup_eq_in(b, e_off, buf_u64(b, 840), e_len) == 1) ? b_wr64(b, 856, 1) : b
  );

effect(mmap)
fn check_dup_name(b:int, off:int, len:int) -> int =
  len <= 0 ? b : (
    let cnt = buf_u64(b, 832) in
    let b1 = sq(b, buf_set_u64(b, 840, off) + buf_set_u64(b, 848, len) + buf_set_u64(b, 856, 0)) in
    let b2 = iterate(dup_name_step, 64, b1) in
    buf_u64(b2, 856) == 1 ? b_wr64(b2, 24, 21) : (
      cnt >= 64 ? b2 : sq(b2, buf_set_u64(b2, 80000 + cnt * 16, off) + buf_set_u64(b2, 80008 + cnt * 16, len) + buf_set_u64(b2, 832, cnt + 1))
    )
  );

effect(mmap)
fn dup_decl_step(b:int, i:int) -> int =
  let cnt = buf_u64(b, 928) in
  (buf_u64(b, 952) == 1 || i >= cnt) ? b : (
    let e_off = buf_u64(b, 84000 + i * 16) in
    let e_len = buf_u64(b, 84008 + i * 16) in
    (e_len == buf_u64(b, 944) && dup_eq_in(b, e_off, buf_u64(b, 936), e_len) == 1) ? b_wr64(b, 952, 1) : b
  );

effect(mmap)
fn imp_h_step(b:int, i:int) -> int =
  let done = buf_u64(b, 104072) in
  let pos = buf_u64(b, 104056) in
  let lim = buf_u64(b, 104064) in
  (done == 1 || pos >= lim) ? b : (
    let ch = gb(b, pos) in
    let h = buf_u64(b, 104032) in
    let nh = ((h * 131) + ch) & 4611686018427387903 in
    sq(b, buf_set_u64(b, 104032, nh) + buf_set_u64(b, 104056, pos + 1))
  );

effect(mmap)
fn imp_hash_slice(b:int, off:int, len:int) -> int =
  let b1 = sq(b, buf_set_u64(b, 104032, 14695981) + buf_set_u64(b, 104056, off) + buf_set_u64(b, 104064, off + len) + buf_set_u64(b, 104072, 0)) in
  let b2 = iterate(imp_h_step, 256, b1) in
  buf_u64(b2, 104032);

effect(mmap)
fn imp_hz_step(b:int, i:int) -> int =
  let done = buf_u64(b, 104072) in
  let pos = buf_u64(b, 104056) in
  done == 1 ? b : (
    let ch = gb(b, pos) in
    ch == 0 ? b_wr64(b, 104072, 1) : (
      let h = buf_u64(b, 104032) in
      let nh = ((h * 131) + ch) & 4611686018427387903 in
      sq(b, buf_set_u64(b, 104032, nh) + buf_set_u64(b, 104056, pos + 1))
    )
  );

effect(mmap)
fn imp_hash_z(b:int, off:int) -> int =
  let b1 = sq(b, buf_set_u64(b, 104032, 14695981) + buf_set_u64(b, 104056, off) + buf_set_u64(b, 104072, 0)) in
  let b2 = iterate(imp_hz_step, 400, b1) in
  buf_u64(b2, 104032);

effect(mmap)
fn imp_find_h_step(b:int, i:int) -> int =
  let found = buf_u64(b, 104040) in
  let cnt = buf_u64(b, 104136) in
  let base = buf_u64(b, 104144) in
  (found == 1 || i >= cnt) ? b : (
    buf_u64(b, base + i * 8) == buf_u64(b, 104032) ? b_wr64(b, 104040, 1) : b
  );

effect(mmap)
fn imp_find_h(b:int, base:int, cnt:int, h:int) -> int =
  let b1 = sq(b, buf_set_u64(b, 104144, base) + buf_set_u64(b, 104136, cnt) + buf_set_u64(b, 104032, h) + buf_set_u64(b, 104040, 0)) in
  let b2 = iterate(imp_find_h_step, 128, b1) in
  buf_u64(b2, 104040);

effect(mmap)
fn imp_decl_hash_add(b:int, h:int) -> int =
  let cnt = buf_u64(b, 104016) in
  imp_find_h(b, 102000, cnt, h) == 1 ? b_wr64(b, 24, 26) : (
    cnt >= 128 ? b : sq(b, buf_set_u64(b, 102000 + cnt * 8, h) + buf_set_u64(b, 104016, cnt + 1))
  );

effect(mmap)
fn check_dup_decl(b:int, off:int, len:int) -> int =
  len <= 0 ? b : (
    let cnt = buf_u64(b, 928) in
    let b1 = sq(b, buf_set_u64(b, 936, off) + buf_set_u64(b, 944, len) + buf_set_u64(b, 952, 0)) in
    let b2 = iterate(dup_decl_step, 64, b1) in
    buf_u64(b2, 952) == 1 ? b_wr64(b2, 24, 26) : (
      let dh = imp_hash_slice(b2, 8192 + off, len) in
      let b3 = imp_decl_hash_add(b2, dh) in
      buf_u64(b3, 24) != 0 ? b3 : (
        cnt >= 64 ? b3 : sq(b3, buf_set_u64(b3, 84000 + cnt * 16, off) + buf_set_u64(b3, 84008 + cnt * 16, len) + buf_set_u64(b3, 928, cnt + 1))
      )
    )
  );

effect(mmap, write)
fn close_block(b:int) -> int =
  let b0 = b_wr64(b, 832, 0) in
  buf_u64(b0, 56) == 1 ? emit_struct_end(b0) : (
    buf_u64(b0, 64) == 1 ? emit_enum_end(b0) : (
      buf_u64(b0, 144) == 1 ? emit_flagset_end(b0) : (
        buf_u64(b0, 600) == 1 ? emit_match_end(b0) : (
          buf_u64(b0, 656) == 1 ? emit_result_err_end(b0) : (
            buf_u64(b0, 704) == 1 ? emit_lut_end(b0) : (
              buf_u64(b0, 736) == 1 ? emit_fsm_end(b0) : b0
            )
          )
        )
      )
    )
  );

effect(mmap, write)
fn parse_block_item(b:int, p0:int, le:int, fd:int) -> int =
  buf_u64(b, 736) == 1 ? parse_fsm_edge(b, p0, le, fd) : (
    let id_e = scan_id(b, p0, le) in
    let b_d = check_dup_name(b, p0, id_e - p0) in
    buf_u64(b_d, 24) != 0 ? b_d : (
      buf_u64(b_d, 56) == 1 ? (
        let p1 = skip_ws(b_d, id_e, le) in
        (p1 < le && gb(b_d, 8192 + p1) == 58) ? (
          let t_start = skip_ws(b_d, p1 + 1, le) in
          let t_end = scan_id(b_d, t_start, le) in
          let w = type_width(b_d, t_start, t_end - t_start) in
          w > 0 ? emit_struct_field(b_d, p0, id_e - p0, w, w) : (
            let nsz = find_struct_size(b_d, t_start, t_end - t_start) in
            let nal = find_struct_align(b_d, t_start, t_end - t_start) in
            nsz > 0 ? emit_struct_nested_field(b_d, p0, id_e - p0, nsz, nal) : b_wr64(b_d, 24, 2)
          )
        ) : b_wr64(b_d, 24, 3)
      ) : (
        buf_u64(b_d, 64) == 1 ? (
          let p1 = skip_ws(b_d, id_e, le) in
          (p1 < le && gb(b_d, 8192 + p1) == 61) ? (
            let n_start = skip_ws(b_d, p1 + 1, le) in
            let val = scan_int(b_d, n_start, le) in
            let cnt = buf_u64(b_d, 72) in
            let mn = cnt == 0 ? val : (val < buf_u64(b_d, 80) ? val : buf_u64(b_d, 80)) in
            let mx = cnt == 0 ? val : (val > buf_u64(b_d, 88) ? val : buf_u64(b_d, 88)) in
            let en_off = buf_u64(b_d, 96) in
            let en_len = buf_u64(b_d, 104) in
            let b1 = sq(b_d, buf_set_u64(b_d, 72, cnt + 1) + buf_set_u64(b_d, 80, mn) + buf_set_u64(b_d, 88, mx)) in
            let _0 = sys_write(fd, "effect(pure)\nfn ", 16) in
            let b2 = emit_slice(sq(b1, _0), en_off, en_len) in
            let _1 = sys_write(fd, "_", 1) in
            let b3 = emit_slice(sq(b2, _1), p0, id_e - p0) in
            let _2 = sys_write(fd, "() -> int = ", 12) in
            let b4 = emit_int(sq(b3, _2), val) in
            sq(b4, sys_write(fd, ";\n", 2))
          ) : b_wr64(b_d, 24, 4)
        ) : (
          buf_u64(b_d, 144) == 1 ? (
            let p1 = skip_ws(b_d, id_e, le) in
            (p1 < le && gb(b_d, 8192 + p1) == 61) ? (
              let n_start = skip_ws(b_d, p1 + 1, le) in
              let bit = scan_int(b_d, n_start, le) in
              let m = bit_mask(bit) in
              let fs_off = buf_u64(b_d, 96) in
              let fs_len = buf_u64(b_d, 104) in
              let b1 = b_wr64(b_d, 152, buf_u64(b_d, 152) | m) in
              let _0 = sys_write(fd, "effect(pure)\nfn ", 16) in
              let b2 = emit_slice(sq(b1, _0), fs_off, fs_len) in
              let _1 = sys_write(fd, "_", 1) in
              let b3 = emit_slice(sq(b2, _1), p0, id_e - p0) in
              let _2 = sys_write(fd, "() -> int = ", 12) in
              let b4 = emit_int(sq(b3, _2), m) in
              sq(b4, sys_write(fd, ";\n", 2))
            ) : b_wr64(b_d, 24, 6)
          ) : (
            buf_u64(b_d, 704) == 1 ? parse_lut_entry(b_d, p0, le, fd) : (
              buf_u64(b_d, 656) == 1 ? (
                let p1 = skip_ws(b_d, id_e, le) in
                (p1 < le && gb(b_d, 8192 + p1) == 61) ? (
                  let n_start = skip_ws(b_d, p1 + 1, le) in
                  let code = scan_int(b_d, n_start, le) in
                  code == 0 ? b_wr64(b_d, 24, 12) : (
                    let cnt = buf_u64(b_d, 664) in
                    let mn = cnt == 0 ? code : (code < buf_u64(b_d, 672) ? code : buf_u64(b_d, 672)) in
                    let mx = cnt == 0 ? code : (code > buf_u64(b_d, 680) ? code : buf_u64(b_d, 680)) in
                    let e_off = buf_u64(b_d, 688) in
                    let e_len = buf_u64(b_d, 696) in
                    let b1 = sq(b_d, buf_set_u64(b_d, 664, cnt + 1) + buf_set_u64(b_d, 672, mn) + buf_set_u64(b_d, 680, mx)) in
                    let _0 = sys_write(fd, "effect(pure)\nfn ", 16) in
                    let b2 = emit_slice(sq(b1, _0), e_off, e_len) in
                    let _1 = sys_write(fd, "_", 1) in
                    let b3 = emit_slice(sq(b2, _1), p0, id_e - p0) in
                    let _2 = sys_write(fd, "() -> int = ", 12) in
                    let b4 = emit_int(sq(b3, _2), code) in
                    sq(b4, sys_write(fd, ";\n", 2))
                  )
                ) : b_wr64(b_d, 24, 13)
              ) : (
                let p1 = skip_ws(b_d, id_e, le) in
                (p1 < le && gb(b_d, 8192 + p1) == 61) ? (
                  let n_start = skip_ws(b_d, p1 + 1, le) in
                  let val = scan_int(b_d, n_start, le) in
                  let en_off = buf_u64(b_d, 616) in
                  let en_len = buf_u64(b_d, 624) in
                  let b1 = b_wr64(b_d, 608, buf_u64(b_d, 608) + 1) in
                  let _0 = sys_write(fd, "  v == ", 7) in
                  let b2 = emit_slice(sq(b1, _0), en_off, en_len) in
                  let _1 = sys_write(fd, "_", 1) in
                  let b3 = emit_slice(sq(b2, _1), p0, id_e - p0) in
                  let _2 = sys_write(fd, "() ? ", 5) in
                  let b4 = emit_int(sq(b3, _2), val) in
                  sq(b4, sys_write(fd, " : (\n", 5))
                ) : b_wr64(b_d, 24, 9)
              )
            )
          )
        )
      )
    )
  );

effect(mmap, write)
fn parse_inline_item_step(b:int, i:int) -> int =
  let cur = buf_u64(b, 816) in
  let lim = buf_u64(b, 824) in
  (buf_u64(b, 24) != 0 || cur >= lim) ? b : (
    let p0 = skip_ws(b, cur, lim) in
    p0 >= lim ? b_wr64(b, 816, lim) : (
      let cm = find_byte(b, p0, lim, 44) in
      let ie = cm < 0 ? lim : cm in
      let nx = cm < 0 ? lim : (cm + 1) in
      let b1 = parse_block_item(b, p0, ie, buf_u64(b, 192)) in
      b_wr64(b1, 816, nx)
    )
  );

effect(mmap, write)
fn maybe_inline_block(b:int, n_e:int, le:int, fd:int) -> int =
  let ob = find_byte(b, n_e, le, 123) in
  ob < 0 ? b : (
    let cb = find_byte(b, ob + 1, le, 125) in
    cb < 0 ? b : (
      let b1 = sq(b, buf_set_u64(b, 816, ob + 1) + buf_set_u64(b, 824, cb)) in
      let b2 = iterate(parse_inline_item_step, 32, b1) in
      buf_u64(b2, 24) == 0 ? close_block(b2) : b2
    )
  );

effect(mmap, openat, write, close)
fn parse_line(b:int, ls:int, le:int) -> int =
  let fd = buf_u64(b, 192) in
  let p0 = skip_ws(b, ls, le) in
  p0 >= le ? b : (
    let c0 = gb(b, 8192 + p0) in
    (c0 == 47 && p0 + 1 < le && gb(b, 8192 + p0 + 1) == 47) ? b : (
      c0 == 125 ? close_block(b) : (
        (buf_u64(b, 56) == 1 || buf_u64(b, 64) == 1 || buf_u64(b, 144) == 1 || buf_u64(b, 736) == 1 || buf_u64(b, 704) == 1 || buf_u64(b, 656) == 1 || buf_u64(b, 600) == 1) ? parse_block_item(b, p0, le, fd) : (
              let k_end = scan_id(b, p0, le) in
              let klen = k_end - p0 in
              is_kw6(b, p0, klen, 105, 109, 112, 111, 114, 116) == 1 ? parse_import_decl(b, k_end, le, fd) : (
              is_kw3(b, p0, klen, 102, 115, 109) == 1 ? parse_fsm_decl(b, k_end, le, fd) : (
              is_lookup_table(b, p0, klen) == 1 ? (
               let n_s = skip_ws(b, k_end, le) in
               let n_e = scan_id(b, n_s, le) in
               let b0 = check_dup_decl(b, n_s, n_e - n_s) in
               buf_u64(b0, 24) != 0 ? b0 : (
               let b1 = parse_lut_decl(b_wr64(b0, 832, 0), k_end, le, fd) in
               maybe_inline_block(b1, n_e, le, fd))
             ) : (
              is_for_range(b, p0, klen) == 1 ? (
                let n_s = skip_ws(b, k_end, le) in
                let n_e = scan_id(b, n_s, le) in
                let a_s = skip_ws(b, n_e, le) in
                let a_e = scan_id(b, a_s, le) in
                let st = scan_int(b, a_s, a_e) in
                let b_s = skip_ws(b, a_e, le) in
                let b_e = scan_id(b, b_s, le) in
                let en = scan_int(b, b_s, b_e) in
                let m_s = skip_ws(b, b_e, le) in
                let m_e = scan_id(b, m_s, le) in
                let mx = scan_int(b, m_s, m_e) in
                let f_s = skip_ws(b, m_e, le) in
                let f_e = scan_id(b, f_s, le) in
                emit_for_range(b, n_s, n_e, st, en, mx, f_s, f_e)
              ) : (
              is_kw5(b, p0, klen, 99, 111, 110, 115, 116) == 1 ? (
                let n_s = skip_ws(b, k_end, le) in
                let n_e = scan_id(b, n_s, le) in
                let p1 = skip_ws(b, n_e, le) in
                let c1 = p1 < le ? gb(b, 8192 + p1) : 0 in
                let p2 = c1 == 58 ? (
                  let t_s = skip_ws(b, p1 + 1, le) in
                  let t_e = scan_id(b, t_s, le) in
                  let tw = type_width(b, t_s, t_e - t_s) in
                  let ok_t = (tw > 0 || is_kw3(b, t_s, t_e - t_s, 105, 110, 116) == 1) ? 1 : 0 in
                  ok_t == 1 ? skip_ws(b, t_e, le) : -1
                ) : p1 in
                (p2 >= 0 && p2 < le && gb(b, 8192 + p2) == 61) ? (
                  let v_s = skip_ws(b, p2 + 1, le) in
                  let val = scan_int(b, v_s, le) in
                  let _0 = sys_write(fd, "effect(pure)\nfn ", 16) in
                  let b1 = emit_slice(sq(b, _0), n_s, n_e - n_s) in
                  let _1 = sys_write(fd, "() -> int = ", 12) in
                  let b2 = emit_int(sq(b1, _1), val) in
                  sq(b2, sys_write(fd, ";\n", 2))
                ) : b_wr64(b, 24, 11)
              ) : (
              is_result_err(b, p0, klen) == 1 ? (
                let n_s = skip_ws(b, k_end, le) in
                let n_e = scan_id(b, n_s, le) in
                let b0 = check_dup_decl(b, n_s, n_e - n_s) in
                buf_u64(b0, 24) != 0 ? b0 : (
                let b1 = sq(b0, buf_set_u64(b0, 656, 1) + buf_set_u64(b0, 664, 0) + buf_set_u64(b0, 672, 0) + buf_set_u64(b0, 680, 0) + buf_set_u64(b0, 688, n_s) + buf_set_u64(b0, 696, n_e - n_s) + buf_set_u64(b0, 832, 0)) in
                maybe_inline_block(b1, n_e, le, fd))
              ) : (
              is_kw5(b, p0, klen, 109, 97, 116, 99, 104) == 1 ? (
                let fn_s = skip_ws(b, k_end, le) in
                let fn_e = scan_id(b, fn_s, le) in
                let en_s = skip_ws(b, fn_e, le) in
                let en_e = scan_id(b, en_s, le) in
                let ecnt = find_enum_count(b, en_s, en_e - en_s) in
                ecnt <= 0 ? b_wr64(b, 24, 10) : (
                  let b0 = check_dup_decl(b, fn_s, fn_e - fn_s) in
                  buf_u64(b0, 24) != 0 ? b0 : (
                  let b1 = sq(b0, buf_set_u64(b0, 600, 1) + buf_set_u64(b, 608, 0) + buf_set_u64(b, 616, en_s) + buf_set_u64(b, 624, en_e - en_s) + buf_set_u64(b, 632, ecnt) + buf_set_u64(b, 832, 0)) in
                  let _0 = sys_write(fd, "effect(pure)\nfn ", 16) in
                  let b2 = emit_slice(sq(b1, _0), fn_s, fn_e - fn_s) in
                  let b3 = sq(b2, sys_write(fd, "(v:int) -> int =\n", 17)) in
                  maybe_inline_block(b3, en_e, le, fd)
                  )
                )
              ) : (
              is_kw6(b, p0, klen, 115, 116, 114, 117, 99, 116) == 1 ? (
                let n_s = skip_ws(b, k_end, le) in
                let n_e = scan_id(b, n_s, le) in
                let b0 = check_dup_decl(b, n_s, n_e - n_s) in
                buf_u64(b0, 24) != 0 ? b0 : (
                let b1 = sq(b0, buf_set_u64(b0, 56, 1) + buf_set_u64(b0, 32, 0) + buf_set_u64(b0, 136, 1) + buf_set_u64(b0, 40, n_s) + buf_set_u64(b0, 48, n_e - n_s) + buf_set_u64(b0, 832, 0)) in
                maybe_inline_block(b1, n_e, le, fd))
              ) : (
                is_kw4(b, p0, klen, 101, 110, 117, 109) == 1 ? (
                  let n_s = skip_ws(b, k_end, le) in
                  let n_e = scan_id(b, n_s, le) in
                  let b0 = check_dup_decl(b, n_s, n_e - n_s) in
                  buf_u64(b0, 24) != 0 ? b0 : (
                  let b1 = sq(b0, buf_set_u64(b0, 64, 1) + buf_set_u64(b0, 72, 0) + buf_set_u64(b0, 96, n_s) + buf_set_u64(b0, 104, n_e - n_s) + buf_set_u64(b0, 832, 0)) in
                  maybe_inline_block(b1, n_e, le, fd))
                ) : (
                  is_kw7(b, p0, klen, 102, 108, 97, 103, 115, 101, 116) == 1 ? (
                    let n_s = skip_ws(b, k_end, le) in
                    let n_e = scan_id(b, n_s, le) in
                    let b0 = check_dup_decl(b, n_s, n_e - n_s) in
                    buf_u64(b0, 24) != 0 ? b0 : (
                    let b1 = sq(b0, buf_set_u64(b0, 144, 1) + buf_set_u64(b0, 152, 0) + buf_set_u64(b0, 96, n_s) + buf_set_u64(b0, 104, n_e - n_s) + buf_set_u64(b0, 832, 0)) in
                    maybe_inline_block(b1, n_e, le, fd))
                  ) : (
                    is_kw5(b, p0, klen, 97, 114, 114, 97, 121) == 1 ? (
                      let n_s = skip_ws(b, k_end, le) in
                      let n_e = scan_id(b, n_s, le) in
                      let t_s = skip_ws(b, n_e, le) in
                      let t_e = scan_id(b, t_s, le) in
                      let c_s = skip_ws(b, t_e, le) in
                      let c_e = scan_id(b, c_s, le) in
                      let cnt = scan_int(b, c_s, c_e) in
                      (n_e <= n_s || t_e <= t_s || c_e <= c_s || cnt <= 0) ? b_wr64(b, 24, 23) : (
                        let b_d = check_dup_decl(b, n_s, n_e - n_s) in
                        buf_u64(b_d, 24) != 0 ? b_d : (
                          let sw = type_width(b_d, t_s, t_e - t_s) in
                          sw > 0 ? emit_array_decl(b_d, n_s, n_e, sw, 1, cnt) : (
                            let ssz = find_struct_size(b_d, t_s, t_e - t_s) in
                            ssz > 0 ? emit_array_decl(b_d, n_s, n_e, ssz, 0, cnt) : b_wr64(b_d, 24, 7)
                          )
                        )
                      )
                    ) : (
                      is_kw4(b, p0, klen, 118, 105, 101, 119) == 1 ? (
                        let v_s = skip_ws(b, k_end, le) in
                        let v_e = scan_id(b, v_s, le) in
                        let on_s = skip_ws(b, v_e, le) in
                        let on_e = scan_id(b, on_s, le) in
                        let st_s = skip_ws(b, on_e, le) in
                        let st_e = scan_id(b, st_s, le) in
                        (v_e <= v_s || is_kw2(b, on_s, on_e - on_s, 111, 110) != 1 || st_e <= st_s) ? b_wr64(b, 24, 24) : (
                          let b_d = check_dup_decl(b, v_s, v_e - v_s) in
                          buf_u64(b_d, 24) != 0 ? b_d : (
                            let sz = find_struct_size(b_d, st_s, st_e - st_s) in
                            sz < 0 ? b_wr64(b_d, 24, 5) : (
                              let b1 = b_wr64(b_d, 176, buf_u64(b_d, 176) + 1) in
                              let _0 = sys_write(fd, "effect(pure)\nfn ", 16) in
                              let b2 = emit_slice(sq(b1, _0), v_s, v_e - v_s) in
                              let _1 = sys_write(fd, "_STRIDE() -> int = ", 19) in
                              let b3 = emit_int(sq(b2, _1), sz) in
                              let _2 = sys_write(fd, ";\neffect(pure)\nfn ", 18) in
                              let b4 = emit_slice(sq(b3, _2), v_s, v_e - v_s) in
                              let _3 = sys_write(fd, "_at(base:int, idx:int, count:int) -> int = (idx < 0 || idx >= count) ? -1 : (base + idx * ", 90) in
                              let b5 = emit_int(sq(b4, _3), sz) in
                              sq(b5, sys_write(fd, ");\n", 3))
                            )
                          )
                        )
                      ) : (
                        is_while_bounded(b, p0, klen) == 1 ? (
                          let n_s = skip_ws(b, k_end, le) in
                          let n_e = scan_id(b, n_s, le) in
                          let m_s = skip_ws(b, n_e, le) in
                          let m_e = scan_id(b, m_s, le) in
                          let max_it = scan_int(b, m_s, m_e) in
                          let f_s = skip_ws(b, m_e, le) in
                          let f_e = scan_id(b, f_s, le) in
                          (n_e <= n_s || m_e <= m_s || max_it <= 0 || f_e <= f_s) ? b_wr64(b, 24, 25) : (
                            let b_d = check_dup_decl(b, n_s, n_e - n_s) in
                            buf_u64(b_d, 24) != 0 ? b_d : (
                              let b1 = b_wr64(b_d, 184, buf_u64(b_d, 184) + 1) in
                              let _0 = sys_write(fd, "effect(pure)\nfn ", 16) in
                              let b2 = emit_slice(sq(b1, _0), n_s, n_e - n_s) in
                              let _1 = sys_write(fd, "_step(s:int, i:int) -> int = s < 0 ? s : ", 41) in
                              let b3 = emit_slice(sq(b2, _1), f_s, f_e - f_s) in
                              let _2 = sys_write(fd, "(s, i);\neffect(pure)\nfn ", 24) in
                              let b4 = emit_slice(sq(b3, _2), n_s, n_e - n_s) in
                              let _3 = sys_write(fd, "_run(init:int) -> int = let r = iterate(", 40) in
                              let b5 = emit_slice(sq(b4, _3), n_s, n_e - n_s) in
                              let _4 = sys_write(fd, "_step, ", 7) in
                              let b6 = emit_int(sq(b5, _4), max_it) in
                              sq(b6, sys_write(fd, ", init) in r < 0 ? (0 - r - 1) : r;\n", 36))
                            )
                          )
                        ) : (
                          let b1 = emit_slice(b, p0, le - p0) in
                          sq(b1, sys_write(fd, "\n", 1))
                        )
                      )
                    )
                  )
                )
              )
              )
              )
              )
              )
              )
              )
              )
  )
  )
  ));

effect(mmap)
fn imp_scan_step(b:int, i:int) -> int =
  let done = buf_u64(b, 984) in
  let pos = buf_u64(b, 976) in
  let le = buf_u64(b, 968) in
  (done == 1 || pos >= le) ? b : (
    let ch = gb(b, 8192 + pos) in
    (ch == 34 || ch == 32 || ch == 9 || ch == 59 || ch == 10 || ch == 13) ? b_wr64(b, 984, 1) : b_wr64(b, 976, pos + 1)
  );

effect(mmap)
fn imp_copy_dir_step(b:int, i:int) -> int =
  let dlen = buf_u64(b, 960) in
  i >= dlen ? b : sq(b, sb(b, 2700 + i, gb(b, 4096 + i)));

effect(mmap)
fn imp_copy_rel_step(b:int, i:int) -> int =
  let dlen = buf_u64(b, 960) in
  let p_s = buf_u64(b, 992) in
  let plen = buf_u64(b, 976) in
  i >= plen ? b : sq(b, sb(b, 2700 + dlen + i, gb(b, 8192 + p_s + i)));

effect(mmap)
fn imp_last_slash_step(b:int, i:int) -> int =
  let done = buf_u64(b, 984) in
  done == 1 ? b : (
    let ch = gb(b, 4096 + i) in
    ch == 0 ? b_wr64(b, 984, 1) : (ch == 47 ? b_wr64(b, 960, i + 1) : b)
  );

effect(mmap, openat, write, close)
fn parse_import_decl(b:int, k_end:int, le:int, fd:int) -> int =
  let s0 = skip_ws(b, k_end, le) in
  let is_q = (s0 < le && gb(b, 8192 + s0) == 34) ? 1 : 0 in
  let p_s = is_q == 1 ? s0 + 1 : s0 in
  let b0 = sq(b, buf_set_u64(b, 968, le) + buf_set_u64(b, 976, p_s) + buf_set_u64(b, 984, 0) + buf_set_u64(b, 992, p_s)) in
  let b0a = iterate(imp_scan_step, 240, b0) in
  let p_e = buf_u64(b0a, 976) in
  let plen = p_e - p_s in
  (plen <= 0 || plen >= 200) ? b_wr64(b0a, 24, 28) : (
    let is_abs = gb(b0a, 8192 + p_s) == 47 ? 1 : 0 in
    let b1 = sq(b0a, buf_set_u64(b0a, 960, 0) + buf_set_u64(b0a, 976, plen) + buf_set_u64(b0a, 984, 0)) in
    let b2 = is_abs == 1 ? b1 : iterate(imp_last_slash_step, 400, b1) in
    let dlen = buf_u64(b2, 960) in
    let b3 = is_abs == 1 ? b2 : iterate(imp_copy_dir_step, 400, b2) in
    let b4 = iterate(imp_copy_rel_step, 240, b3) in
    let b5 = sq(b4, sb(b4, 2700 + dlen + plen, 0)) in
    sq(b5, sys_write(fd, "// import ok\n", 13))
  );


effect(pure)
fn ror32(x:int, n:int) -> int =
  let u = x & 4294967295 in
  ((u >> n) | (u << (32 - n))) & 4294967295;

effect(mmap)
fn sha_init_k(b:int) -> int =
  let k = 700000 in
  sq(b,
    bslice_put_u32_le(b, k+0, 1116352408) + bslice_put_u32_le(b, k+4, 1899447441) + bslice_put_u32_le(b, k+8, 3049323471) + bslice_put_u32_le(b, k+12, 3921009573) +
    bslice_put_u32_le(b, k+16, 961987163) + bslice_put_u32_le(b, k+20, 1508970993) + bslice_put_u32_le(b, k+24, 2453635748) + bslice_put_u32_le(b, k+28, 2870763221) +
    bslice_put_u32_le(b, k+32, 3624381080) + bslice_put_u32_le(b, k+36, 310598401) + bslice_put_u32_le(b, k+40, 607225278) + bslice_put_u32_le(b, k+44, 1426881987) +
    bslice_put_u32_le(b, k+48, 1925078388) + bslice_put_u32_le(b, k+52, 2162078206) + bslice_put_u32_le(b, k+56, 2614888103) + bslice_put_u32_le(b, k+60, 3248222580) +
    bslice_put_u32_le(b, k+64, 3835390401) + bslice_put_u32_le(b, k+68, 4022224774) + bslice_put_u32_le(b, k+72, 264347078) + bslice_put_u32_le(b, k+76, 604807628) +
    bslice_put_u32_le(b, k+80, 770255983) + bslice_put_u32_le(b, k+84, 1249150122) + bslice_put_u32_le(b, k+88, 1555081692) + bslice_put_u32_le(b, k+92, 1996064986) +
    bslice_put_u32_le(b, k+96, 2554220882) + bslice_put_u32_le(b, k+100, 2821834349) + bslice_put_u32_le(b, k+104, 2952996808) + bslice_put_u32_le(b, k+108, 3210313671) +
    bslice_put_u32_le(b, k+112, 3336571891) + bslice_put_u32_le(b, k+116, 3584528711) + bslice_put_u32_le(b, k+120, 113926993) + bslice_put_u32_le(b, k+124, 338241895) +
    bslice_put_u32_le(b, k+128, 666307205) + bslice_put_u32_le(b, k+132, 773529912) + bslice_put_u32_le(b, k+136, 1294757372) + bslice_put_u32_le(b, k+140, 1396182291) +
    bslice_put_u32_le(b, k+144, 1695183700) + bslice_put_u32_le(b, k+148, 1986661051) + bslice_put_u32_le(b, k+152, 2177026350) + bslice_put_u32_le(b, k+156, 2456956037) +
    bslice_put_u32_le(b, k+160, 2730485921) + bslice_put_u32_le(b, k+164, 2820302411) + bslice_put_u32_le(b, k+168, 3259730800) + bslice_put_u32_le(b, k+172, 3345764771) +
    bslice_put_u32_le(b, k+176, 3516065817) + bslice_put_u32_le(b, k+180, 3600352804) + bslice_put_u32_le(b, k+184, 4094571909) + bslice_put_u32_le(b, k+188, 275423344) +
    bslice_put_u32_le(b, k+192, 430227734) + bslice_put_u32_le(b, k+196, 506948616) + bslice_put_u32_le(b, k+200, 659060556) + bslice_put_u32_le(b, k+204, 883997877) +
    bslice_put_u32_le(b, k+208, 958139571) + bslice_put_u32_le(b, k+212, 1322822218) + bslice_put_u32_le(b, k+216, 1537002063) + bslice_put_u32_le(b, k+220, 1747873779) +
    bslice_put_u32_le(b, k+224, 1955562222) + bslice_put_u32_le(b, k+228, 2024104815) + bslice_put_u32_le(b, k+232, 2227730452) + bslice_put_u32_le(b, k+236, 2361852424) +
    bslice_put_u32_le(b, k+240, 2428436474) + bslice_put_u32_le(b, k+244, 2756734187) + bslice_put_u32_le(b, k+248, 3204031479) + bslice_put_u32_le(b, k+252, 3329325298)
  );

effect(mmap)
fn sha_init_h(b:int) -> int =
  let h = 700512 in
  sq(b,
    bslice_put_u32_le(b, h+0, 1779033703) + bslice_put_u32_le(b, h+4, 3144134277) + bslice_put_u32_le(b, h+8, 1013904242) + bslice_put_u32_le(b, h+12, 2773480762) +
    bslice_put_u32_le(b, h+16, 1359893119) + bslice_put_u32_le(b, h+20, 2600822924) + bslice_put_u32_le(b, h+24, 528734635) + bslice_put_u32_le(b, h+28, 1541459225)
  );

effect(mmap)
fn sha_load_w_step(b:int, i:int) -> int =
  let blk = 700576 + i * 4 in
  let v = (gb(b, blk) << 24) | (gb(b, blk+1) << 16) | (gb(b, blk+2) << 8) | gb(b, blk+3) in
  sq(b, bslice_put_u32_le(b, 700256 + i * 4, v & 4294967295));

effect(mmap)
fn sha_ext_w_step(b:int, i:int) -> int =
  let idx = 16 + i in
  let w15 = bslice_get_u32_le(b, 700256 + (idx - 15) * 4) in
  let w2 = bslice_get_u32_le(b, 700256 + (idx - 2) * 4) in
  let s0 = (ror32(w15, 7) ^ ror32(w15, 18) ^ (w15 >> 3)) & 4294967295 in
  let s1 = (ror32(w2, 17) ^ ror32(w2, 19) ^ (w2 >> 10)) & 4294967295 in
  let nv = (bslice_get_u32_le(b, 700256 + (idx - 16) * 4) + s0 + bslice_get_u32_le(b, 700256 + (idx - 7) * 4) + s1) & 4294967295 in
  sq(b, bslice_put_u32_le(b, 700256 + idx * 4, nv));

effect(mmap)
fn sha_rnd_step(b:int, i:int) -> int =
  let r = 700544 in
  let va = bslice_get_u32_le(b, r+0) in let vb = bslice_get_u32_le(b, r+4) in let vc = bslice_get_u32_le(b, r+8) in let vd = bslice_get_u32_le(b, r+12) in
  let ve = bslice_get_u32_le(b, r+16) in let vf = bslice_get_u32_le(b, r+20) in let vg = bslice_get_u32_le(b, r+24) in let vh = bslice_get_u32_le(b, r+28) in
  let s1 = (ror32(ve, 6) ^ ror32(ve, 11) ^ ror32(ve, 25)) & 4294967295 in
  let ch = ((ve & vf) ^ ((ve ^ 4294967295) & vg)) & 4294967295 in
  let t1 = (vh + s1 + ch + bslice_get_u32_le(b, 700000 + i * 4) + bslice_get_u32_le(b, 700256 + i * 4)) & 4294967295 in
  let s0 = (ror32(va, 2) ^ ror32(va, 13) ^ ror32(va, 22)) & 4294967295 in
  let maj = ((va & vb) ^ (va & vc) ^ (vb & vc)) & 4294967295 in
  let t2 = (s0 + maj) & 4294967295 in
  sq(b,
    bslice_put_u32_le(b, r+28, vg) + bslice_put_u32_le(b, r+24, vf) + bslice_put_u32_le(b, r+20, ve) + bslice_put_u32_le(b, r+16, (vd + t1) & 4294967295) +
    bslice_put_u32_le(b, r+12, vc) + bslice_put_u32_le(b, r+8, vb) + bslice_put_u32_le(b, r+4, va) + bslice_put_u32_le(b, r+0, (t1 + t2) & 4294967295)
  );

effect(mmap)
fn sha_compress(b:int) -> int =
  let h = 700512 in let r = 700544 in
  let b1 = iterate(sha_load_w_step, 16, b) in
  let b2 = iterate(sha_ext_w_step, 48, b1) in
  let b3 = sq(b2,
    bslice_put_u32_le(b2, r+0, bslice_get_u32_le(b2, h+0)) + bslice_put_u32_le(b2, r+4, bslice_get_u32_le(b2, h+4)) + bslice_put_u32_le(b2, r+8, bslice_get_u32_le(b2, h+8)) + bslice_put_u32_le(b2, r+12, bslice_get_u32_le(b2, h+12)) +
    bslice_put_u32_le(b2, r+16, bslice_get_u32_le(b2, h+16)) + bslice_put_u32_le(b2, r+20, bslice_get_u32_le(b2, h+20)) + bslice_put_u32_le(b2, r+24, bslice_get_u32_le(b2, h+24)) + bslice_put_u32_le(b2, r+28, bslice_get_u32_le(b2, h+28))
  ) in
  let b4 = iterate(sha_rnd_step, 64, b3) in
  sq(b4,
    bslice_put_u32_le(b4, h+0, (bslice_get_u32_le(b4, h+0) + bslice_get_u32_le(b4, r+0)) & 4294967295) +
    bslice_put_u32_le(b4, h+4, (bslice_get_u32_le(b4, h+4) + bslice_get_u32_le(b4, r+4)) & 4294967295) +
    bslice_put_u32_le(b4, h+8, (bslice_get_u32_le(b4, h+8) + bslice_get_u32_le(b4, r+8)) & 4294967295) +
    bslice_put_u32_le(b4, h+12, (bslice_get_u32_le(b4, h+12) + bslice_get_u32_le(b4, r+12)) & 4294967295) +
    bslice_put_u32_le(b4, h+16, (bslice_get_u32_le(b4, h+16) + bslice_get_u32_le(b4, r+16)) & 4294967295) +
    bslice_put_u32_le(b4, h+20, (bslice_get_u32_le(b4, h+20) + bslice_get_u32_le(b4, r+20)) & 4294967295) +
    bslice_put_u32_le(b4, h+24, (bslice_get_u32_le(b4, h+24) + bslice_get_u32_le(b4, r+24)) & 4294967295) +
    bslice_put_u32_le(b4, h+28, (bslice_get_u32_le(b4, h+28) + bslice_get_u32_le(b4, r+28)) & 4294967295)
  );

effect(mmap)
fn sha_zero_blk_step(b:int, i:int) -> int = sq(b, sb(b, 700576 + i, 0));

effect(mmap)
fn sha_fill_blk_step(b:int, i:int) -> int =
  let base = buf_u64(b, 700704) in
  let pos = buf_u64(b, 700720) in
  let len = buf_u64(b, 700712) in
  let idx = pos + i in
  idx < len ? sq(b, sb(b, 700576 + i, gb(b, base + idx))) : (
    idx == len ? sq(b, sb(b, 700576 + i, 128)) : sq(b, sb(b, 700576 + i, 0))
  );

effect(mmap)
fn sha_put_len64(b:int, nbytes:int) -> int =
  let bits = nbytes * 8 in
  sq(b,
    sb(b, 700632, (bits >> 56) & 255) + sb(b, 700633, (bits >> 48) & 255) +
    sb(b, 700634, (bits >> 40) & 255) + sb(b, 700635, (bits >> 32) & 255) +
    sb(b, 700636, (bits >> 24) & 255) + sb(b, 700637, (bits >> 16) & 255) +
    sb(b, 700638, (bits >> 8) & 255) + sb(b, 700639, bits & 255)
  );

effect(mmap)
fn sha_blk_loop_step(b:int, i:int) -> int =
  let pos = buf_u64(b, 700720) in
  let len = buf_u64(b, 700712) in
  let done = buf_u64(b, 700728) in
  done == 1 ? b : (
    let rem = len - pos in
    rem >= 64 ? (
      let base = buf_u64(b, 700704) + pos in
      let b1 = sq(b,
        buf_set_u64(b, 700576, buf_u64(b, base)) +
        buf_set_u64(b, 700584, buf_u64(b, base + 8)) +
        buf_set_u64(b, 700592, buf_u64(b, base + 16)) +
        buf_set_u64(b, 700600, buf_u64(b, base + 24)) +
        buf_set_u64(b, 700608, buf_u64(b, base + 32)) +
        buf_set_u64(b, 700616, buf_u64(b, base + 40)) +
        buf_set_u64(b, 700624, buf_u64(b, base + 48)) +
        buf_set_u64(b, 700632, buf_u64(b, base + 56))
      ) in
      let b2 = sha_compress(b1) in
      b_wr64(b2, 700720, pos + 64)
    ) : (
      let b1 = iterate(sha_fill_blk_step, 64, b) in
      rem <= 55 ? (
        let b2 = sha_put_len64(b1, len) in
        let b3 = sha_compress(b2) in
        b_wr64(b3, 700728, 1)
      ) : (
        let b2 = sha_compress(b1) in
        let b3 = iterate(sha_zero_blk_step, 64, b2) in
        let b4 = sha_put_len64(b3, len) in
        let b5 = sha_compress(b4) in
        b_wr64(b5, 700728, 1)
      )
    )
  );

effect(mmap)
fn sha256_bytes(b:int, src_off:int, src_len:int) -> int =
  let b0k = bslice_get_u32_le(b, 700000) == 1116352408 ? b : sha_init_k(b) in
  let b0 = sha_init_h(b0k) in
  let b1 = sq(b0, buf_set_u64(b0, 700704, src_off) + buf_set_u64(b0, 700712, src_len) + buf_set_u64(b0, 700720, 0) + buf_set_u64(b0, 700728, 0)) in
  iterate(sha_blk_loop_step, (src_len >> 6) + 2, b1);

effect(pure)
fn hex_dig(n:int) -> int = n < 10 ? (48 + n) : (87 + n);

effect(mmap)
fn sha_to_hex_step(b:int, i:int) -> int =
  let w = bslice_get_u32_le(b, 700512 + i * 4) in
  let o = 700640 + i * 8 in
  sq(b,
    sb(b, o+0, hex_dig((w >> 28) & 15)) + sb(b, o+1, hex_dig((w >> 24) & 15)) +
    sb(b, o+2, hex_dig((w >> 20) & 15)) + sb(b, o+3, hex_dig((w >> 16) & 15)) +
    sb(b, o+4, hex_dig((w >> 12) & 15)) + sb(b, o+5, hex_dig((w >> 8) & 15)) +
    sb(b, o+6, hex_dig((w >> 4) & 15)) + sb(b, o+7, hex_dig(w & 15))
  );

effect(mmap)
fn sha_store_digest_step(b:int, i:int) -> int =
  let dst = buf_u64(b, 700736) in
  let w = bslice_get_u32_le(b, 700512 + i * 4) in
  sq(b,
    sb(b, dst + i*4 + 0, (w >> 24) & 255) + sb(b, dst + i*4 + 1, (w >> 16) & 255) +
    sb(b, dst + i*4 + 2, (w >> 8) & 255) + sb(b, dst + i*4 + 3, w & 255)
  );


// --- v8.6: cross-module file/line tracking + JSON escape + FIPS 202 SHAKE256 ---
effect(mmap)
fn v86_copy_z_step(b:int, i:int) -> int =
  let done = buf_u64(b, 875016) in
  done != 0 ? b : (
    let s = buf_u64(b, 875000) in
    let d = buf_u64(b, 875008) in
    let c = gb(b, s + i) in
    let b1 = sq(b, sb(b, d + i, c)) in
    c == 0 ? b_wr64(b1, 875016, 1) : b1
  );

effect(mmap)
fn v86_copy_z(b:int, src_off:int, dst_off:int) -> int =
  let b0 = sq(b, buf_set_u64(b, 875000, src_off) + buf_set_u64(b, 875008, dst_off) + buf_set_u64(b, 875016, 0)) in
  let b1 = iterate(v86_copy_z_step, 500, b0) in
  sq(b1, sb(b1, dst_off + 500, 0));

effect(mmap)
fn v86_reg_file(b:int, path_off:int) -> int =
  let fc = buf_u64(b, 104256) in
  fc >= 64 ? b : (
    let b1 = v86_copy_z(b, path_off, 800000 + fc * 512) in
    b_wr64(b1, 104256, fc + 1)
  );

effect(mmap)
fn v86_fail_at(b:int, code:int, file_off:int, local_line:int) -> int =
  let b1 = v86_copy_z(b, file_off, 776000) in
  sq(b1, buf_set_u64(b1, 24, code) + buf_set_u64(b1, 104264, local_line));

effect(mmap)
fn v86_adv_line(b:int, st_off:int, next_pos:int) -> int =
  let ln = buf_u64(b, st_off + 32) in
  sq(b, buf_set_u64(b, st_off, next_pos) + buf_set_u64(b, st_off + 32, ln + 1));

effect(mmap)
fn imp_push_frame(b:int, ch_p:int, ch_buf:int, ch_h:int, rn:int, vc:int, ac:int, d:int) -> int =
  let ch_st = 105000 + (d + 1) * 64 in
  let fidx = buf_u64(b, 104256) in
  let b5r = v86_reg_file(b, ch_p) in
  let b6 = vc < 64 ? sq(b5r, buf_set_u64(b5r, 100000 + vc * 8, ch_h) + buf_set_u64(b5r, 104000, vc + 1)) : b5r in
  let b7 = ac < 64 ? sq(b6, buf_set_u64(b6, 101024 + ac * 8, ch_h) + buf_set_u64(b6, 104008, ac + 1)) : b6 in
  let b8a = idfs_dep_record(b7, ch_h, ch_buf, rn) in
  let b8 = buf_u64(b8a, 882000) == 1 ? bg_zero_acc(b8a, d + 1) : b8a in
  sq(b8,
    buf_set_u64(b8, ch_st, 0) +
    buf_set_u64(b8, ch_st + 8, rn) +
    buf_set_u64(b8, ch_st + 16, ch_h) +
    buf_set_u64(b8, ch_st + 24, fidx) +
    buf_set_u64(b8, ch_st + 32, 1) +
    buf_set_u64(b8, 104048, d + 1)
  );

effect(mmap, write)
fn v86_emit_z_fd_step(b:int, i:int) -> int =
  let done = buf_u64(b, 875032) in
  done != 0 ? b : (
    let off = buf_u64(b, 875024) in
    let fd = buf_u64(b, 875040) in
    let c = gb(b, off + i) in
    c == 0 ? b_wr64(b, 875032, 1) : sq(b, sys_write(fd, b + off + i, 1))
  );

effect(mmap, write)
fn v86_emit_z_fd(b:int, fd:int, off:int) -> int =
  iterate(v86_emit_z_fd_step, 500, sq(b, buf_set_u64(b, 875024, off) + buf_set_u64(b, 875032, 0) + buf_set_u64(b, 875040, fd)));

effect(mmap, write)
fn v86_emit_json_str_step(b:int, i:int) -> int =
  let done = buf_u64(b, 875032) in
  done != 0 ? b : (
    let off = buf_u64(b, 875024) in
    let fd = buf_u64(b, 875040) in
    let c = gb(b, off + i) in
    c == 0 ? b_wr64(b, 875032, 1) : (
      (c == 34 || c == 92) ? sq(b, sys_write(fd, b + 875048, 1) + sys_write(fd, b + off + i, 1)) :
      sq(b, sys_write(fd, b + off + i, 1))
    )
  );

effect(mmap, write)
fn v86_emit_json_str(b:int, fd:int, off:int) -> int =
  let b0 = sq(b, sb(b, 875048, 92) + buf_set_u64(b, 875024, off) + buf_set_u64(b, 875032, 0) + buf_set_u64(b, 875040, fd)) in
  iterate(v86_emit_json_str_step, 500, b0);

effect(mmap)
fn v86_resolve_err_loc(b:int) -> int =
  let ll = buf_u64(b, 104264) in
  ll != 0 ? b : (
    let ml = buf_u64(b, 776) in
    let idx = ml > 0 ? ml - 1 : 0 in
    idx >= 2048 ? b : (
      let fidx = buf_u64(b, 840000 + idx * 16) in
      let fln = buf_u64(b, 840000 + idx * 16 + 8) in
      let b1 = fidx < 64 ? v86_copy_z(b, 800000 + fidx * 512, 776000) : b in
      b_wr64(b1, 104264, fln > 0 ? fln : ml)
    )
  );

// --- FIPS 202 SHAKE256 (rate=136B, 32B digest -> 64 hex, native 64-bit unrolled) ---
effect(pure)
fn k_rotl64(x:int, n:int) -> int = n == 0 ? x : ((x << n) | (x >> (64 - n)));

effect(mmap)
fn k_put64(b:int, o:int, v:int) -> int = buf_set_u64(b, o, v) & 0;

effect(mmap)
fn k_init_rc(b:int) -> int =
  let z =
    k_put64(b, 880448 + 0*8, 1) +
    k_put64(b, 880448 + 1*8, 32898) +
    k_put64(b, 880448 + 2*8, 0 - 9223372036854742902) +
    k_put64(b, 880448 + 3*8, 0 - 9223372034707259392) +
    k_put64(b, 880448 + 4*8, 32907) +
    k_put64(b, 880448 + 5*8, 2147483649) +
    k_put64(b, 880448 + 6*8, 0 - 9223372034707259263) +
    k_put64(b, 880448 + 7*8, 0 - 9223372036854743031) +
    k_put64(b, 880448 + 8*8, 138) +
    k_put64(b, 880448 + 9*8, 136) +
    k_put64(b, 880448 + 10*8, 2147516425) +
    k_put64(b, 880448 + 11*8, 2147483658) +
    k_put64(b, 880448 + 12*8, 2147516555) +
    k_put64(b, 880448 + 13*8, 0 - 9223372036854775673) +
    k_put64(b, 880448 + 14*8, 0 - 9223372036854742903) +
    k_put64(b, 880448 + 15*8, 0 - 9223372036854743037) +
    k_put64(b, 880448 + 16*8, 0 - 9223372036854743038) +
    k_put64(b, 880448 + 17*8, 0 - 9223372036854775680) +
    k_put64(b, 880448 + 18*8, 32778) +
    k_put64(b, 880448 + 19*8, 0 - 9223372034707292150) +
    k_put64(b, 880448 + 20*8, 0 - 9223372034707259263) +
    k_put64(b, 880448 + 21*8, 0 - 9223372036854742912) +
    k_put64(b, 880448 + 22*8, 2147483649) +
    k_put64(b, 880448 + 23*8, 0 - 9223372034707259384)
  in b + (z & 0);

effect(mmap)
fn k_zero25(b:int) -> int =
  let z =
    k_put64(b, 880000, 0) + k_put64(b, 880008, 0) + k_put64(b, 880016, 0) + k_put64(b, 880024, 0) + k_put64(b, 880032, 0) +
    k_put64(b, 880040, 0) + k_put64(b, 880048, 0) + k_put64(b, 880056, 0) + k_put64(b, 880064, 0) + k_put64(b, 880072, 0) +
    k_put64(b, 880080, 0) + k_put64(b, 880088, 0) + k_put64(b, 880096, 0) + k_put64(b, 880104, 0) + k_put64(b, 880112, 0) +
    k_put64(b, 880120, 0) + k_put64(b, 880128, 0) + k_put64(b, 880136, 0) + k_put64(b, 880144, 0) + k_put64(b, 880152, 0) +
    k_put64(b, 880160, 0) + k_put64(b, 880168, 0) + k_put64(b, 880176, 0) + k_put64(b, 880184, 0) + k_put64(b, 880192, 0)
  in b + (z & 0);

effect(mmap)
fn k_round_step(b:int, r:int) -> int =
  let a = b + 880000 in
  let c0 = buf_u64(a, 0) ^ buf_u64(a, 40) ^ buf_u64(a, 80) ^ buf_u64(a, 120) ^ buf_u64(a, 160) in
  let c1 = buf_u64(a, 8) ^ buf_u64(a, 48) ^ buf_u64(a, 88) ^ buf_u64(a, 128) ^ buf_u64(a, 168) in
  let c2 = buf_u64(a, 16) ^ buf_u64(a, 56) ^ buf_u64(a, 96) ^ buf_u64(a, 136) ^ buf_u64(a, 176) in
  let c3 = buf_u64(a, 24) ^ buf_u64(a, 64) ^ buf_u64(a, 104) ^ buf_u64(a, 144) ^ buf_u64(a, 184) in
  let c4 = buf_u64(a, 32) ^ buf_u64(a, 72) ^ buf_u64(a, 112) ^ buf_u64(a, 152) ^ buf_u64(a, 192) in
  let d0 = c4 ^ k_rotl64(c1, 1) in
  let d1 = c0 ^ k_rotl64(c2, 1) in
  let d2 = c1 ^ k_rotl64(c3, 1) in
  let d3 = c2 ^ k_rotl64(c4, 1) in
  let d4 = c3 ^ k_rotl64(c0, 1) in
  let bb = b + 880240 in
  let _b0  = k_put64(bb, 0,   buf_u64(a, 0)   ^ d0) in
  let _b1  = k_put64(bb, 80,  k_rotl64(buf_u64(a, 8)   ^ d1, 1)) in
  let _b2  = k_put64(bb, 160, k_rotl64(buf_u64(a, 16)  ^ d2, 62)) in
  let _b3  = k_put64(bb, 40,  k_rotl64(buf_u64(a, 24)  ^ d3, 28)) in
  let _b4  = k_put64(bb, 120, k_rotl64(buf_u64(a, 32)  ^ d4, 27)) in
  let _b5  = k_put64(bb, 128, k_rotl64(buf_u64(a, 40)  ^ d0, 36)) in
  let _b6  = k_put64(bb, 8,   k_rotl64(buf_u64(a, 48)  ^ d1, 44)) in
  let _b7  = k_put64(bb, 88,  k_rotl64(buf_u64(a, 56)  ^ d2, 6)) in
  let _b8  = k_put64(bb, 168, k_rotl64(buf_u64(a, 64)  ^ d3, 55)) in
  let _b9  = k_put64(bb, 48,  k_rotl64(buf_u64(a, 72)  ^ d4, 20)) in
  let _b10 = k_put64(bb, 56,  k_rotl64(buf_u64(a, 80)  ^ d0, 3)) in
  let _b11 = k_put64(bb, 136, k_rotl64(buf_u64(a, 88)  ^ d1, 10)) in
  let _b12 = k_put64(bb, 16,  k_rotl64(buf_u64(a, 96)  ^ d2, 43)) in
  let _b13 = k_put64(bb, 96,  k_rotl64(buf_u64(a, 104) ^ d3, 25)) in
  let _b14 = k_put64(bb, 176, k_rotl64(buf_u64(a, 112) ^ d4, 39)) in
  let _b15 = k_put64(bb, 184, k_rotl64(buf_u64(a, 120) ^ d0, 41)) in
  let _b16 = k_put64(bb, 64,  k_rotl64(buf_u64(a, 128) ^ d1, 45)) in
  let _b17 = k_put64(bb, 144, k_rotl64(buf_u64(a, 136) ^ d2, 15)) in
  let _b18 = k_put64(bb, 24,  k_rotl64(buf_u64(a, 144) ^ d3, 21)) in
  let _b19 = k_put64(bb, 104, k_rotl64(buf_u64(a, 152) ^ d4, 8)) in
  let _b20 = k_put64(bb, 112, k_rotl64(buf_u64(a, 160) ^ d0, 18)) in
  let _b21 = k_put64(bb, 192, k_rotl64(buf_u64(a, 168) ^ d1, 2)) in
  let _b22 = k_put64(bb, 72,  k_rotl64(buf_u64(a, 176) ^ d2, 61)) in
  let _b23 = k_put64(bb, 152, k_rotl64(buf_u64(a, 184) ^ d3, 56)) in
  let _b24 = k_put64(bb, 32,  k_rotl64(buf_u64(a, 192) ^ d4, 14)) in
  let zb = (_b0+_b1+_b2+_b3+_b4+_b5+_b6+_b7+_b8+_b9+_b10+_b11+_b12+_b13+_b14+_b15+_b16+_b17+_b18+_b19+_b20+_b21+_b22+_b23+_b24) & 0 in
  let bb2 = bb + zb in
  let t0 = buf_u64(bb2, 0) in let t1 = buf_u64(bb2, 8) in let t2 = buf_u64(bb2, 16) in let t3 = buf_u64(bb2, 24) in let t4 = buf_u64(bb2, 32) in
  let _a0  = k_put64(a, 0,   t0 ^ ((t1 ^ -1) & t2) ^ buf_u64(b, 880448 + r * 8)) in
  let _a1  = k_put64(a, 8,   t1 ^ ((t2 ^ -1) & t3)) in
  let _a2  = k_put64(a, 16,  t2 ^ ((t3 ^ -1) & t4)) in
  let _a3  = k_put64(a, 24,  t3 ^ ((t4 ^ -1) & t0)) in
  let _a4  = k_put64(a, 32,  t4 ^ ((t0 ^ -1) & t1)) in
  let u0 = buf_u64(bb2, 40) in let u1 = buf_u64(bb2, 48) in let u2 = buf_u64(bb2, 56) in let u3 = buf_u64(bb2, 64) in let u4 = buf_u64(bb2, 72) in
  let _a5  = k_put64(a, 40,  u0 ^ ((u1 ^ -1) & u2)) in
  let _a6  = k_put64(a, 48,  u1 ^ ((u2 ^ -1) & u3)) in
  let _a7  = k_put64(a, 56,  u2 ^ ((u3 ^ -1) & u4)) in
  let _a8  = k_put64(a, 64,  u3 ^ ((u4 ^ -1) & u0)) in
  let _a9  = k_put64(a, 72,  u4 ^ ((u0 ^ -1) & u1)) in
  let v0 = buf_u64(bb2, 80) in let v1 = buf_u64(bb2, 88) in let v2 = buf_u64(bb2, 96) in let v3 = buf_u64(bb2, 104) in let v4 = buf_u64(bb2, 112) in
  let _a10 = k_put64(a, 80,  v0 ^ ((v1 ^ -1) & v2)) in
  let _a11 = k_put64(a, 88,  v1 ^ ((v2 ^ -1) & v3)) in
  let _a12 = k_put64(a, 96,  v2 ^ ((v3 ^ -1) & v4)) in
  let _a13 = k_put64(a, 104, v3 ^ ((v4 ^ -1) & v0)) in
  let _a14 = k_put64(a, 112, v4 ^ ((v0 ^ -1) & v1)) in
  let w0 = buf_u64(bb2, 120) in let w1 = buf_u64(bb2, 128) in let w2 = buf_u64(bb2, 136) in let w3 = buf_u64(bb2, 144) in let w4 = buf_u64(bb2, 152) in
  let _a15 = k_put64(a, 120, w0 ^ ((w1 ^ -1) & w2)) in
  let _a16 = k_put64(a, 128, w1 ^ ((w2 ^ -1) & w3)) in
  let _a17 = k_put64(a, 136, w2 ^ ((w3 ^ -1) & w4)) in
  let _a18 = k_put64(a, 144, w3 ^ ((w4 ^ -1) & w0)) in
  let _a19 = k_put64(a, 152, w4 ^ ((w0 ^ -1) & w1)) in
  let y0 = buf_u64(bb2, 160) in let y1 = buf_u64(bb2, 168) in let y2 = buf_u64(bb2, 176) in let y3 = buf_u64(bb2, 184) in let y4 = buf_u64(bb2, 192) in
  let _a20 = k_put64(a, 160, y0 ^ ((y1 ^ -1) & y2)) in
  let _a21 = k_put64(a, 168, y1 ^ ((y2 ^ -1) & y3)) in
  let _a22 = k_put64(a, 176, y2 ^ ((y3 ^ -1) & y4)) in
  let _a23 = k_put64(a, 184, y3 ^ ((y4 ^ -1) & y0)) in
  let _a24 = k_put64(a, 192, y4 ^ ((y0 ^ -1) & y1)) in
  b + ((_a0+_a1+_a2+_a3+_a4+_a5+_a6+_a7+_a8+_a9+_a10+_a11+_a12+_a13+_a14+_a15+_a16+_a17+_a18+_a19+_a20+_a21+_a22+_a23+_a24) & 0);

effect(mmap)
fn k_f1600(b:int) -> int = iterate(k_round_step, 24, b);

effect(mmap)
fn k_xor_17lanes(b:int, src_abs:int) -> int =
  let a = b + 880000 in
  let s = b + src_abs in
  let z =
    k_put64(a, 0,   buf_u64(a, 0)   ^ buf_u64(s, 0)) +
    k_put64(a, 8,   buf_u64(a, 8)   ^ buf_u64(s, 8)) +
    k_put64(a, 16,  buf_u64(a, 16)  ^ buf_u64(s, 16)) +
    k_put64(a, 24,  buf_u64(a, 24)  ^ buf_u64(s, 24)) +
    k_put64(a, 32,  buf_u64(a, 32)  ^ buf_u64(s, 32)) +
    k_put64(a, 40,  buf_u64(a, 40)  ^ buf_u64(s, 40)) +
    k_put64(a, 48,  buf_u64(a, 48)  ^ buf_u64(s, 48)) +
    k_put64(a, 56,  buf_u64(a, 56)  ^ buf_u64(s, 56)) +
    k_put64(a, 64,  buf_u64(a, 64)  ^ buf_u64(s, 64)) +
    k_put64(a, 72,  buf_u64(a, 72)  ^ buf_u64(s, 72)) +
    k_put64(a, 80,  buf_u64(a, 80)  ^ buf_u64(s, 80)) +
    k_put64(a, 88,  buf_u64(a, 88)  ^ buf_u64(s, 88)) +
    k_put64(a, 96,  buf_u64(a, 96)  ^ buf_u64(s, 96)) +
    k_put64(a, 104, buf_u64(a, 104) ^ buf_u64(s, 104)) +
    k_put64(a, 112, buf_u64(a, 112) ^ buf_u64(s, 112)) +
    k_put64(a, 120, buf_u64(a, 120) ^ buf_u64(s, 120)) +
    k_put64(a, 128, buf_u64(a, 128) ^ buf_u64(s, 128))
  in b + (z & 0);

effect(mmap)
fn k_absorb_full_step(b:int, i:int) -> int =
  let pos = buf_u64(b, 880656) in
  let src = buf_u64(b, 880640) in
  let len = buf_u64(b, 880648) in
  (pos + 136) > len ? b : (
    let b1 = k_xor_17lanes(b, src + pos) in
    let b2 = k_f1600(b1) in
    b2 + k_put64(b2, 880656, pos + 136)
  );

effect(mmap)
fn k_xor_rem_step(b:int, i:int) -> int =
  let rem = buf_u64(b, 880728) in
  let base = buf_u64(b, 880720) in
  i >= rem ? b : sq(b, sb(b, 880000 + i, gb(b, 880000 + i) ^ gb(b, base + i)));

effect(mmap)
fn shake256_bytes(b:int, src_off:int, src_len:int) -> int =
  let b0 = k_zero25(k_init_rc(b)) in
  let b1 = b0 + (k_put64(b0, 880640, src_off) + k_put64(b0, 880648, src_len) + k_put64(b0, 880656, 0)) in
  let b2 = iterate(k_absorb_full_step, 64, b1) in
  let pos = buf_u64(b2, 880656) in
  let rem = src_len - pos in
  let b3 = iterate(k_xor_rem_step, 136, b2 + (k_put64(b2, 880720, src_off + pos) + k_put64(b2, 880728, rem))) in
  let b4 = sq(b3, sb(b3, 880000 + rem, gb(b3, 880000 + rem) ^ 31)) in
  let b5 = sq(b4, sb(b4, 880000 + 135, gb(b4, 880000 + 135) ^ 128)) in
  k_f1600(b5);

effect(mmap)
fn shake_to_hex_step(b:int, i:int) -> int =
  let by = gb(b, 880000 + i) in
  let o = 880664 + i * 2 in
  sq(b, sb(b, o, hex_dig((by >> 4) & 15)) + sb(b, o + 1, hex_dig(by & 15)));

effect(mmap)
fn idfs_merge_append_step(b:int, i:int) -> int =
  let n = buf_u64(b, 104176) in
  let src = buf_u64(b, 104184) in
  let mpos = buf_u64(b, 104168) in
  (i >= n || (mpos + i) >= 65500) ? b : sq(b, sb(b, 710000 + mpos + i, gb(b, src + i)));

effect(mmap)
fn idfs_merge_line(b:int, line_off:int, line_len:int) -> int =
  let mpos = buf_u64(b, 104168) in
  (mpos + line_len + 1) >= 65500 ? b : (
    let ml = buf_u64(b, 104248) in
    let fidx = buf_u64(b, 104240) in
    let cln = buf_u64(b, 104272) in
    let b0 = ml < 2048 ? sq(b, buf_set_u64(b, 840000 + ml * 16, fidx) + buf_set_u64(b, 840000 + ml * 16 + 8, cln) + buf_set_u64(b, 104248, ml + 1)) : b in
    let b1 = iterate(idfs_merge_append_step, 512, sq(b0, buf_set_u64(b0, 104184, line_off) + buf_set_u64(b0, 104176, line_len))) in
    let b2 = sq(b1, sb(b1, 710000 + mpos + line_len, 10)) in
    b_wr64(b2, 104168, mpos + line_len + 1)
  );

effect(mmap)
fn idfs_copy_merged_step(b:int, i:int) -> int =
  let n = buf_u64(b, 104168) in
  i >= n ? b : sq(b, sb(b, 8192 + i, gb(b, 710000 + i)));

effect(mmap)
fn idfs_dep_record(b:int, ph:int, buf_off:int, buf_len:int) -> int =
  let cnt = buf_u64(b, 104192) in
  cnt >= 64 ? b : (
    let b1 = sha256_bytes(b, buf_off, buf_len) in
    let ent = 701000 + cnt * 40 in
    let b2 = b_wr64(b1, ent, ph) in
    let b3 = iterate(sha_store_digest_step, 8, b_wr64(b2, 700736, ent + 8)) in
    b_wr64(b3, 104192, cnt + 1)
  );

effect(mmap)
fn idfs_swap_dep_step(b:int, i:int) -> int =
  let oa = buf_u64(b, 700744) + i * 8 in
  let ob = buf_u64(b, 700752) + i * 8 in
  let ta = buf_u64(b, oa) in
  let tb = buf_u64(b, ob) in
  sq(b, buf_set_u64(b, oa, tb) + buf_set_u64(b, ob, ta));

effect(mmap)
fn idfs_sort_inner_step(b:int, j:int) -> int =
  let cnt = buf_u64(b, 104192) in
  let i = buf_u64(b, 700760) in
  let jj = i + 1 + j in
  jj >= cnt ? b : (
    let ea = 701000 + i * 40 in
    let eb = 701000 + jj * 40 in
    buf_u64(b, eb) < buf_u64(b, ea) ? iterate(idfs_swap_dep_step, 5, sq(b, buf_set_u64(b, 700744, ea) + buf_set_u64(b, 700752, eb))) : b
  );

effect(mmap)
fn idfs_sort_outer_step(b:int, i:int) -> int =
  let cnt = buf_u64(b, 104192) in
  i >= cnt ? b : iterate(idfs_sort_inner_step, cnt - i, b_wr64(b, 700760, i));

effect(mmap)
fn idfs_nl_step(b:int, i:int) -> int =
  let done = buf_u64(b, 104072) in
  let pos = buf_u64(b, 104056) in
  let lim = buf_u64(b, 104064) in
  (done == 1 || pos >= lim) ? b : (
    gb(b, pos) == 10 ? b_wr64(b, 104072, 1) : b_wr64(b, 104056, pos + 1)
  );

effect(mmap)
fn idfs_scan_nl(b:int, s:int, lim:int) -> int =
  let b1 = sq(b, buf_set_u64(b, 104056, s) + buf_set_u64(b, 104064, lim) + buf_set_u64(b, 104072, 0)) in
  let b2 = iterate(idfs_nl_step, 512, b1) in
  buf_u64(b2, 104056);

effect(mmap)
fn idfs_ws_step(b:int, i:int) -> int =
  let done = buf_u64(b, 104072) in
  let pos = buf_u64(b, 104056) in
  let lim = buf_u64(b, 104064) in
  (done == 1 || pos >= lim) ? b : (
    is_ws(gb(b, pos)) == 1 ? b_wr64(b, 104056, pos + 1) : b_wr64(b, 104072, 1)
  );

effect(mmap)
fn idfs_skip_ws(b:int, s:int, lim:int) -> int =
  let b1 = sq(b, buf_set_u64(b, 104056, s) + buf_set_u64(b, 104064, lim) + buf_set_u64(b, 104072, 0)) in
  let b2 = iterate(idfs_ws_step, 128, b1) in
  buf_u64(b2, 104056);

effect(mmap)
fn idfs_id_step(b:int, i:int) -> int =
  let done = buf_u64(b, 104072) in
  let pos = buf_u64(b, 104056) in
  let lim = buf_u64(b, 104064) in
  (done == 1 || pos >= lim) ? b : (
    is_ident(gb(b, pos)) == 1 ? b_wr64(b, 104056, pos + 1) : b_wr64(b, 104072, 1)
  );

effect(mmap)
fn idfs_scan_id(b:int, s:int, lim:int) -> int =
  let b1 = sq(b, buf_set_u64(b, 104056, s) + buf_set_u64(b, 104064, lim) + buf_set_u64(b, 104072, 0)) in
  let b2 = iterate(idfs_id_step, 128, b1) in
  buf_u64(b2, 104056);

effect(mmap)
fn idfs_q_step(b:int, i:int) -> int =
  let done = buf_u64(b, 104072) in
  let pos = buf_u64(b, 104056) in
  let lim = buf_u64(b, 104064) in
  (done == 1 || pos >= lim) ? b : (
    let ch = gb(b, pos) in
    (ch == 34 || ch == 32 || ch == 9 || ch == 59 || ch == 10 || ch == 13) ? b_wr64(b, 104072, 1) : b_wr64(b, 104056, pos + 1)
  );

effect(mmap)
fn idfs_copy_z_step(b:int, i:int) -> int =
  let done = buf_u64(b, 104072) in
  let src = buf_u64(b, 104144) in
  let dst = buf_u64(b, 104152) in
  done == 1 ? b : (
    let ch = gb(b, src + i) in
    ch == 0 ? b_wr64(sq(b, sb(b, dst + i, 0)), 104072, 1) : sq(b, sb(b, dst + i, ch))
  );

effect(mmap)
fn idfs_copy_n_step(b:int, i:int) -> int =
  let n = buf_u64(b, 104080) in
  let src = buf_u64(b, 104144) in
  let dst = buf_u64(b, 104152) in
  i >= n ? b : sq(b, sb(b, dst + i, gb(b, src + i)));

effect(mmap)
fn idfs_last_slash_step(b:int, i:int) -> int =
  let done = buf_u64(b, 104072) in
  let p = buf_u64(b, 104144) in
  done == 1 ? b : (
    let ch = gb(b, p + i) in
    ch == 0 ? b_wr64(b, 104072, 1) : (ch == 47 ? b_wr64(b, 104096, i + 1) : b)
  );

effect(mmap)
fn idfs_kw_eq2(b:int, o:int, l:int, c0:int, c1:int) -> int =
  (l == 2 && gb(b, o) == c0 && gb(b, o + 1) == c1) ? 1 : 0;

effect(mmap)
fn idfs_kw_is_decl(b:int, o:int, l:int) -> int =
  (l == 6 && gb(b, o) == 115 && gb(b, o + 1) == 116 && gb(b, o + 2) == 114 && gb(b, o + 3) == 117 && gb(b, o + 4) == 99 && gb(b, o + 5) == 116) ? 1 : (
  (l == 4 && gb(b, o) == 101 && gb(b, o + 1) == 110 && gb(b, o + 2) == 117 && gb(b, o + 3) == 109) ? 1 : (
  (l == 7 && gb(b, o) == 102 && gb(b, o + 1) == 108 && gb(b, o + 2) == 97 && gb(b, o + 3) == 103 && gb(b, o + 4) == 115 && gb(b, o + 5) == 101 && gb(b, o + 6) == 116) ? 1 : (
  (l == 3 && gb(b, o) == 102 && gb(b, o + 1) == 115 && gb(b, o + 2) == 109) ? 1 : (
  (l == 5 && gb(b, o) == 109 && gb(b, o + 1) == 97 && gb(b, o + 2) == 116 && gb(b, o + 3) == 99 && gb(b, o + 4) == 104) ? 1 : (
  (l == 5 && gb(b, o) == 97 && gb(b, o + 1) == 114 && gb(b, o + 2) == 114 && gb(b, o + 3) == 97 && gb(b, o + 4) == 121) ? 1 : (
  (l == 4 && gb(b, o) == 118 && gb(b, o + 1) == 105 && gb(b, o + 2) == 101 && gb(b, o + 3) == 119) ? 1 : (
  (l == 10 && gb(b, o) == 114 && gb(b, o + 1) == 101 && gb(b, o + 2) == 115 && gb(b, o + 3) == 117 && gb(b, o + 4) == 108 && gb(b, o + 5) == 116 && gb(b, o + 6) == 95 && gb(b, o + 7) == 101 && gb(b, o + 8) == 114 && gb(b, o + 9) == 114) ? 1 : (
  (l == 12 && gb(b, o) == 108 && gb(b, o + 1) == 111 && gb(b, o + 2) == 111 && gb(b, o + 3) == 107 && gb(b, o + 4) == 117 && gb(b, o + 5) == 112 && gb(b, o + 6) == 95 && gb(b, o + 7) == 116 && gb(b, o + 8) == 97 && gb(b, o + 9) == 98 && gb(b, o + 10) == 108 && gb(b, o + 11) == 101) ? 1 : (
  (l == 13 && gb(b, o) == 119 && gb(b, o + 1) == 104 && gb(b, o + 2) == 105 && gb(b, o + 3) == 108 && gb(b, o + 4) == 101 && gb(b, o + 5) == 95 && gb(b, o + 6) == 98 && gb(b, o + 7) == 111 && gb(b, o + 8) == 117 && gb(b, o + 9) == 110 && gb(b, o + 10) == 100 && gb(b, o + 11) == 101 && gb(b, o + 12) == 100) ? 1 : 0)))))))));

effect(mmap)
fn idfs_kw_is_import(b:int, o:int, l:int) -> int =
  (l == 6 && gb(b, o) == 105 && gb(b, o + 1) == 109 && gb(b, o + 2) == 112 && gb(b, o + 3) == 111 && gb(b, o + 4) == 114 && gb(b, o + 5) == 116) ? 1 : 0;

effect(mmap)
fn v9_is_upper(c:int) -> int = (c >= 65 && c <= 90) ? 1 : 0;

effect(mmap)
fn v9_kw_is_as(b:int, o:int, l:int) -> int =
  (l == 2 && gb(b, o) == 97 && gb(b, o + 1) == 115) ? 1 : 0;

effect(mmap)
fn v9_alias_add(b:int, ah:int, par_p:int, cur_ln:int) -> int =
  let ac = buf_u64(b, 875992) in
  imp_find_h(b, 876000, ac, ah) == 1 ? v86_fail_at(b, 30, par_p, cur_ln) : (
    ac >= 64 ? v86_fail_at(b, 30, par_p, cur_ln) :
    sq(b, buf_set_u64(b, 876000 + ac * 8, ah) + buf_set_u64(b, 875992, ac + 1))
  );

effect(mmap)
fn v9_parse_as_alias(b:int, p_e:int, abs_le:int, par_p:int, cur_ln:int) -> int =
  let q_end = (p_e < abs_le && gb(b, p_e) == 34) ? p_e + 1 : p_e in
  let s1 = idfs_skip_ws(b, q_end, abs_le) in
  s1 >= abs_le ? b : (
    let kw_e = idfs_scan_id(b, s1, abs_le) in
    v9_kw_is_as(b, s1, kw_e - s1) != 1 ? b : (
      let al_s = idfs_skip_ws(b, kw_e, abs_le) in
      let al_e = idfs_scan_id(b, al_s, abs_le) in
      al_e <= al_s ? b : v9_alias_add(b, imp_hash_slice(b, al_s, al_e - al_s), par_p, cur_ln)
    )
  );

effect(mmap)
fn v9_ns_append_step(b:int, i:int) -> int =
  let cur = buf_u64(b, 875960) in
  let lim = buf_u64(b, 875968) in
  let out = buf_u64(b, 875976) in
  let err = buf_u64(b, 24) in
  (cur >= lim || err != 0) ? b : (
    let c = gb(b, cur) in
    ((c >= 65 && c <= 90) || (c >= 97 && c <= 122) || c == 95) ? (
      let id_e = idfs_scan_id(b, cur, lim) in
      (id_e < lim && gb(b, id_e) == 46 && (id_e + 1) < lim && v9_is_upper(gb(b, id_e + 1)) == 1) ? (
        let ah = imp_hash_slice(b, cur, id_e - cur) in
        let ac = buf_u64(b, 875992) in
        imp_find_h(b, 876000, ac, ah) == 1 ?
          sq(b, buf_set_u64(b, 875960, id_e + 1)) :
          v86_fail_at(sq(b, buf_set_u64(b, 104280, (cur - buf_u64(b, 875944)) + 1)), 31, buf_u64(b, 875984), buf_u64(b, 104272))
      ) : (
        let b1 = iterate(idfs_merge_append_step, 512, sq(b, buf_set_u64(b, 104184, cur) + buf_set_u64(b, 104176, id_e - cur))) in
        let mpos = buf_u64(b1, 104168) in
        sq(b1, buf_set_u64(b1, 104168, mpos + (id_e - cur)) + buf_set_u64(b1, 875976, mpos + (id_e - cur)) + buf_set_u64(b1, 875960, id_e))
      )
    ) : (
      (out < 65500) ?
        sq(b, sb(b, 710000 + out, c) + buf_set_u64(b, 875976, out + 1) + buf_set_u64(b, 104168, out + 1) + buf_set_u64(b, 875960, cur + 1)) :
        sq(b, buf_set_u64(b, 875960, cur + 1))
    )
  );

effect(mmap)
fn v9_merge_line_ns(b:int, line_off:int, line_len:int) -> int =
  let mpos = buf_u64(b, 104168) in
  (mpos + line_len + 1) >= 65500 ? b : (
    let ml = buf_u64(b, 104248) in
    let fidx = buf_u64(b, 104240) in
    let cln = buf_u64(b, 104272) in
    let b0 = ml < 2048 ? sq(b, buf_set_u64(b, 840000 + ml * 16, fidx) + buf_set_u64(b, 840000 + ml * 16 + 8, cln) + buf_set_u64(b, 104248, ml + 1)) : b in
    let b1 = sq(b0, buf_set_u64(b0, 875944, line_off) + buf_set_u64(b0, 875960, line_off) + buf_set_u64(b0, 875968, line_off + line_len) + buf_set_u64(b0, 875976, mpos) + buf_set_u64(b0, 875984, 800000 + fidx * 512)) in
    let b2 = iterate(v9_ns_append_step, 512, b1) in
    buf_u64(b2, 24) != 0 ? b2 : (
      let mp2 = buf_u64(b2, 104168) in
      let b3 = sq(b2, sb(b2, 710000 + mp2, 10)) in
      b_wr64(b3, 104168, mp2 + 1)
    )
  );

effect(mmap)
fn idfs_emit_line_step(b:int, i:int) -> int =
  let p = buf_u64(b, 104200) in
  let lim = buf_u64(b, 104208) in
  p >= lim ? b : (
    let le = idfs_scan_nl(b, p, lim) in
    let cln = buf_u64(b, 104272) + 1 in
    let b1 = sq(b, buf_set_u64(b, 104200, le + 1) + buf_set_u64(b, 104272, cln)) in
    let p0 = idfs_skip_ws(b1, p, le) in
    p0 >= le ? b1 : (
      let k_end = idfs_scan_id(b1, p0, le) in
      idfs_kw_is_import(b1, p0, k_end - p0) == 1 ? b1 : v9_merge_line_ns(b1, p, le - p)
    )
  );

effect(mmap)
fn idfs_emit_nonimport_file(b:int, buf_off:int, buf_len:int, fidx:int) -> int =
  let b1 = sq(b, buf_set_u64(b, 104200, buf_off) + buf_set_u64(b, 104208, buf_off + buf_len) + buf_set_u64(b, 104240, fidx) + buf_set_u64(b, 104272, 0)) in
  iterate(idfs_emit_line_step, 512, b1);

/// Copy raw import path and optionally append ".gs" for bare module fallback.
effect(mmap)
fn v91_set_gs_ext(b:int, off:int, plen:int) -> int =
  sq(b, sb(b, off + plen, 46) + sb(b, off + plen + 1, 103) + sb(b, off + plen + 2, 115) + sb(b, off + plen + 3, 0));

/// Read import target trying parent-dir path, parent-dir+".gs", cwd path, and cwd+".gs".
effect(mmap, openat, read, close)
fn v91_read_imp_fb(b:int, ch_p:int, dlen:int, p_s:int, plen:int, is_abs:int, ch_buf:int) -> int =
  let rn0 = read_nofollow(b, ch_p, ch_buf, 65535) in
  rn0 >= 0 ? rn0 : (
    let b1 = v91_set_gs_ext(b, ch_p, dlen + plen) in
    let rn1 = read_nofollow(b1, ch_p, ch_buf, 65535) in
    rn1 >= 0 ? rn1 : (
      let _z = sb(b1, ch_p + dlen + plen, 0) in
      is_abs == 1 ? (rn1 + (_z & 0)) : (
        let b2 = iterate(idfs_copy_n_step, 240, sq(b1, buf_set_u64(b1, 104080, plen) + buf_set_u64(b1, 104144, p_s) + buf_set_u64(b1, 104152, ch_p))) in
        let b3 = sq(b2, sb(b2, ch_p + plen, 0)) in
        let rn2 = read_nofollow(b3, ch_p, ch_buf, 65535) in
        rn2 >= 0 ? rn2 : (
          let b4 = v91_set_gs_ext(b3, ch_p, plen) in
          read_nofollow(b4, ch_p, ch_buf, 65535)
        )
      )
    )
  );

effect(mmap, openat, read, close)
fn imp_dfs_step(b:int, i:int) -> int =
  let d = buf_u64(b, 104048) in
  let err = buf_u64(b, 24) in
  (d < 0 || err != 0) ? b : (
    let st_off = 105000 + d * 64 in
    let pos = buf_u64(b, st_off) in
    let total = buf_u64(b, st_off + 8) in
    let buf_off = 120000 + d * 65536 in
    pos >= total ? (
      let fidx = buf_u64(b, st_off + 24) in
      let b_m0 = buf_u64(b, 875952) == 0 ? b : idfs_emit_nonimport_file(b, buf_off, total, fidx) in
      let b_m = buf_u64(b_m0, 882000) == 1 ? bg_postorder_node(b_m0, d, buf_off, total, buf_u64(b_m0, st_off + 16)) : b_m0 in
      let ac = buf_u64(b_m, 104008) in
      sq(b_m, buf_set_u64(b_m, 104008, ac > 0 ? ac - 1 : 0) + buf_set_u64(b_m, 104048, d - 1))
    ) : (
      let abs_pos = buf_off + pos in
      let abs_lim = buf_off + total in
      let abs_le = idfs_scan_nl(b, abs_pos, abs_lim) in
      let par_p = 110000 + d * 512 in
      let cur_ln = buf_u64(b, st_off + 32) in
      let b_adv = v86_adv_line(b, st_off, (abs_le - buf_off) + 1) in
      let p0 = idfs_skip_ws(b_adv, abs_pos, abs_le) in
      p0 >= abs_le ? b_adv : (
        let k_end = idfs_scan_id(b_adv, p0, abs_le) in
        let klen = k_end - p0 in
        idfs_kw_is_import(b_adv, p0, klen) == 1 ? (
          let s0 = idfs_skip_ws(b_adv, k_end, abs_le) in
          let is_q = (s0 < abs_le && gb(b_adv, s0) == 34) ? 1 : 0 in
          let p_s = is_q == 1 ? s0 + 1 : s0 in
          let b0 = sq(b_adv, buf_set_u64(b_adv, 104056, p_s) + buf_set_u64(b_adv, 104064, abs_le) + buf_set_u64(b_adv, 104072, 0)) in
          let b0a = iterate(idfs_q_step, 240, b0) in
          let p_e = buf_u64(b0a, 104056) in
          let plen = p_e - p_s in
          (plen <= 0 || plen >= 200) ? v86_fail_at(b_wr64(b0a, 104280, (p_s - abs_pos) + 1), 28, par_p, cur_ln) : (
            d >= 7 ? v86_fail_at(b_wr64(b0a, 104280, (p_s - abs_pos) + 1), 29, par_p, cur_ln) : (
              let ch_p = 110000 + (d + 1) * 512 in
              let is_abs = gb(b0a, p_s) == 47 ? 1 : 0 in
              let b1 = sq(b0a, buf_set_u64(b0a, 104096, 0) + buf_set_u64(b0a, 104144, par_p) + buf_set_u64(b0a, 104072, 0)) in
              let b2 = is_abs == 1 ? b1 : iterate(idfs_last_slash_step, 400, b1) in
              let dlen = buf_u64(b2, 104096) in
              let b3 = is_abs == 1 ? b2 : iterate(idfs_copy_n_step, 400, sq(b2, buf_set_u64(b2, 104080, dlen) + buf_set_u64(b2, 104144, par_p) + buf_set_u64(b2, 104152, ch_p))) in
              let b4 = iterate(idfs_copy_n_step, 240, sq(b3, buf_set_u64(b3, 104080, plen) + buf_set_u64(b3, 104144, p_s) + buf_set_u64(b3, 104152, ch_p + dlen))) in
              let b5 = sq(b4, sb(b4, ch_p + dlen + plen, 0)) in
              let ch_h = imp_hash_z(b5, ch_p) in
              let ac = buf_u64(b5, 104008) in
              let vc = buf_u64(b5, 104000) in
              imp_find_h(b5, 101024, ac, ch_h) == 1 ? v86_fail_at(b_wr64(b5, 104280, (p_s - abs_pos) + 1), 29, par_p, cur_ln) : (
                let b5a = v9_parse_as_alias(b5, p_e, abs_le, par_p, cur_ln) in
                buf_u64(b5a, 24) != 0 ? b5a : (
                  imp_find_h(b5a, 100000, vc, ch_h) == 1 ? (buf_u64(b5a, 882000) == 1 ? bg_mix_visited_child(b5a, d, ch_h) : b5a) : (
                    let ch_buf = 120000 + (d + 1) * 65536 in
                    let rn = v91_read_imp_fb(b5a, ch_p, dlen, p_s, plen, is_abs, ch_buf) in
                    rn < 0 ? v86_fail_at(b_wr64(b5a, 104280, (p_s - abs_pos) + 1), 28, par_p, cur_ln) : imp_push_frame(b5a, ch_p, ch_buf, ch_h, rn, vc, ac, d)
                  )
                )
              )
            )
          )
        ) : (
          (d >= 1 && idfs_kw_is_decl(b_adv, p0, klen) == 1) ? (
            let n_s = idfs_skip_ws(b_adv, k_end, abs_le) in
            let n_e = idfs_scan_id(b_adv, n_s, abs_le) in
            n_e > n_s ? imp_decl_hash_add(b_adv, imp_hash_slice(b_adv, n_s, n_e - n_s)) : b_adv
          ) : b_adv
        )
      )
    )
  );

effect(mmap, openat, read, close)
fn run_imp_dfs(b:int, root_len:int) -> int =
  let b1 = sq(b, buf_set_u64(b, 104000, 0) + buf_set_u64(b, 104008, 0) + buf_set_u64(b, 104016, 0) + buf_set_u64(b, 104048, 0) + buf_set_u64(b, 104072, 0) + buf_set_u64(b, 104168, 0) + buf_set_u64(b, 104192, 0) + buf_set_u64(b, 104240, 0) + buf_set_u64(b, 104248, 0) + buf_set_u64(b, 104256, 0) + buf_set_u64(b, 104264, 0) + buf_set_u64(b, 104272, 0) + buf_set_u64(b, 104280, 0) + buf_set_u64(b, 875992, 0) + sb(b, 776000, 0)) in
  let b2 = iterate(idfs_copy_z_step, 400, sq(b1, buf_set_u64(b1, 104144, 4096) + buf_set_u64(b1, 104152, 110000))) in
  let rn0 = read_nofollow(b2, 110000, 120000, 65535) in
  rn0 < 0 ? v86_fail_at(b2, 28, 110000, 1) : (
    let rh = imp_hash_z(b2, 110000) in
    let b2r = v86_reg_file(b2, 110000) in
    let b2d = idfs_dep_record(b2r, rh, 120000, rn0) in
    let b3 = sq(b2d, buf_set_u64(b2d, 100000, rh) + buf_set_u64(b2d, 104000, 1) + buf_set_u64(b2d, 101024, rh) + buf_set_u64(b2d, 104008, 1) + buf_set_u64(b2d, 105000, 0) + buf_set_u64(b2d, 105008, rn0) + buf_set_u64(b2d, 105016, rh) + buf_set_u64(b2d, 105024, 0) + buf_set_u64(b2d, 105032, 1)) in
    iterate(imp_dfs_step, 512, b3)
  );

effect(mmap, openat, write, close)
fn lower_line_step(b:int, i:int) -> int =
  let p = buf_u64(b, 112) in
  let total = buf_u64(b, 120) in
  let err = buf_u64(b, 24) in
  (p >= total || err != 0) ? b : (
    let le = scan_nl(b, p, total) in
    let b1 = parse_line(b, p, le) in
    let b2 = b_wr64(b1, 112, le + 1) in
    buf_u64(b2, 24) == 0 ? b_wr64(b2, 776, buf_u64(b2, 776) + 1) : b2
  );

effect(mmap, openat, read, write, close)
fn cmd_lower(b:int, jmode:int) -> int =
  let n = read_nofollow(b, 4096, 8192, 65536) in
  n < 0 ? sq(3, sys_write(1, "ERR: cannot read input\n", 23)) : (
    let fd = sys_openat(-100, b + 4608, 577, 420) in
    fd < 0 ? sq(4, sys_write(1, "ERR: cannot open output\n", 24)) : (
      let _z = buf_set_u64(b, 24, 0) + buf_set_u64(b, 56, 0) + buf_set_u64(b, 64, 0) +
               buf_set_u64(b, 112, 0) + buf_set_u64(b, 120, n) + buf_set_u64(b, 128, 0) +
               buf_set_u64(b, 136, 1) + buf_set_u64(b, 144, 0) + buf_set_u64(b, 152, 0) +
               buf_set_u64(b, 160, 0) + buf_set_u64(b, 176, 0) + buf_set_u64(b, 184, 0) +
               buf_set_u64(b, 192, fd) + buf_set_u64(b, 600, 0) + buf_set_u64(b, 608, 0) + buf_set_u64(b, 632, 0) + buf_set_u64(b, 656, 0) + buf_set_u64(b, 664, 0) + buf_set_u64(b, 704, 0) + buf_set_u64(b, 712, 0) + buf_set_u64(b, 736, 0) + buf_set_u64(b, 744, 0) + buf_set_u64(b, 752, 0) + buf_set_u64(b, 776, 1) + buf_set_u64(b, 832, 0) + buf_set_u64(b, 928, 0) in
      let _hdr = _z != 999999999 ? sys_write(fd, "// Generated by gs_surface_lower (zero-libc, aligned, nested, array, flagset, enum, match, const, result_err, for_range, lookup_table, fsm)\n", 140) : 0 in
      let b0d = run_imp_dfs(sq(b, _hdr + buf_set_u64(b, 875952, 1)), n) in
      let mlen = buf_u64(b0d, 104168) in
      let b0m = (buf_u64(b0d, 24) != 0 || mlen <= 0) ? b0d : sq(iterate(idfs_copy_merged_step, 65500, b0d), buf_set_u64(b0d, 112, 0) + buf_set_u64(b0d, 120, mlen) + buf_set_u64(b0d, 104016, 0)) in
      let b1 = buf_u64(b0m, 24) != 0 ? b0m : iterate(lower_line_step, 2048, b0m) in
      let unclosed = (buf_u64(b1, 56) != 0 || buf_u64(b1, 64) != 0 || buf_u64(b1, 144) != 0 || buf_u64(b1, 600) != 0 || buf_u64(b1, 656) != 0 || buf_u64(b1, 704) != 0 || buf_u64(b1, 736) != 0) ? 1 : 0 in
      let trunc = buf_u64(b1, 112) < buf_u64(b1, 120) ? 1 : 0 in
      let err = buf_u64(b1, 24) != 0 ? buf_u64(b1, 24) : (unclosed == 1 ? 20 : (trunc == 1 ? 27 : 0)) in
      let _c = sys_close(fd) in
      _c >= 0 ? (err == 0 ? (
        jmode == 1 ? (
          let bj0 = sq(b1, sys_write(1, "{\"ok\":true,\"code\":0,\"file\":\"", 28)) in
          let bj0f = v86_emit_json_str(bj0, 1, 4096) in
          let bj0l = sq(bj0f, sys_write(1, "\",\"line\":0,\"col\":0,\"bytes\":", 27)) in
          let bj1 = emit_int_fd(bj0l, 1, buf_u64(bj0l, 120)) in
          let bj2 = sq(bj1, sys_write(1, ",\"lines\":", 9)) in
          let bj3 = emit_int_fd(bj2, 1, buf_u64(bj2, 776)) in
          let bj4 = sq(bj3, sys_write(1, ",\"decls\":", 9)) in
          let bj5 = emit_int_fd(bj4, 1, buf_u64(bj4, 928)) in
          let bj6 = sq(bj5, sys_write(1, ",\"message\":\"ok\"}\n", 17)) in
          (bj6 & 0)
        ) : sq(0, sys_write(1, "SURFACE_LOWER=PASS\n", 19))
      ) : (
        let b1e = v86_resolve_err_loc(b1) in
        let eln = buf_u64(b1e, 104264) in
        let rln = eln > 0 ? eln : buf_u64(b1e, 776) in
        jmode == 1 ? (
          let bj0 = sq(b1e, sys_write(1, "{\"ok\":false,\"code\":", 19)) in
          let bj1 = emit_int_fd(bj0, 1, err) in
          let bj1a = sq(bj1, sys_write(1, ",\"file\":\"", 9)) in
          let bj1b = v86_emit_json_str(bj1a, 1, 776000) in
          let bj2 = sq(bj1b, sys_write(1, "\",\"line\":", 9)) in
          let bj3 = emit_int_fd(bj2, 1, rln) in
          let ecl = buf_u64(bj3, 104280) in
          let rcl = ecl > 0 ? ecl : 1 in
          let bj3a = sq(bj3, sys_write(1, ",\"col\":", 7)) in
          let bj3a2 = emit_int_fd(bj3a, 1, rcl) in
          let bj3b = sq(bj3a2, sys_write(1, ",\"bytes\":", 9)) in
          let bj3c = emit_int_fd(bj3b, 1, buf_u64(bj3b, 120)) in
          let bj3d = sq(bj3c, sys_write(1, ",\"lines\":", 9)) in
          let bj3e = emit_int_fd(bj3d, 1, buf_u64(bj3d, 776)) in
          let bj3f = sq(bj3e, sys_write(1, ",\"decls\":", 9)) in
          let bj3g = emit_int_fd(bj3f, 1, buf_u64(bj3f, 928)) in
          let bj4 = sq(bj3g, sys_write(1, ",\"message\":\"", 12)) in
          let bj5 = err == 21 ? sq(bj4, sys_write(1, "duplicate field/variant", 23)) : (
            err == 22 ? sq(bj4, sys_write(1, "duplicate fsm transition", 24)) : (
              err == 23 ? sq(bj4, sys_write(1, "invalid array count or syntax", 29)) : (
                err == 24 ? sq(bj4, sys_write(1, "invalid view syntax, expected on", 32)) : (
                  err == 25 ? sq(bj4, sys_write(1, "invalid while_bounded bound/step", 32)) : (
                    err == 26 ? sq(bj4, sys_write(1, "duplicate declaration name", 26)) : (
                      err == 27 ? sq(bj4, sys_write(1, "input line limit exceeded", 25)) : (
                      err == 28 ? sq(bj4, sys_write(1, "missing imported file", 21)) : (
                      err == 29 ? sq(bj4, sys_write(1, "cyclic import", 13)) : (
                      err == 30 ? sq(bj4, sys_write(1, "duplicate import alias", 22)) : (
                      err == 31 ? sq(bj4, sys_write(1, "unknown import alias", 20)) : (
                        sq(bj4, sys_write(1, "surface error", 13))
                      )))))
                    )
                  )
                )
              )
            )
          ) in
          let bj5a = sq(bj5, sys_write(1, "\",\"error\":\"", 11)) in
          let bj5b = err == 21 ? sq(bj5a, sys_write(1, "duplicate field/variant", 23)) : (
            err == 22 ? sq(bj5a, sys_write(1, "duplicate fsm transition", 24)) : (
              err == 23 ? sq(bj5a, sys_write(1, "invalid array count or syntax", 29)) : (
                err == 24 ? sq(bj5a, sys_write(1, "invalid view syntax, expected on", 32)) : (
                  err == 25 ? sq(bj5a, sys_write(1, "invalid while_bounded bound/step", 32)) : (
                    err == 26 ? sq(bj5a, sys_write(1, "duplicate declaration name", 26)) : (
                      err == 27 ? sq(bj5a, sys_write(1, "input line limit exceeded", 25)) : (
                      err == 28 ? sq(bj5a, sys_write(1, "missing imported file", 21)) : (
                      err == 29 ? sq(bj5a, sys_write(1, "cyclic import", 13)) : (
                      err == 30 ? sq(bj5a, sys_write(1, "duplicate import alias", 22)) : (
                      err == 31 ? sq(bj5a, sys_write(1, "unknown import alias", 20)) : (
                        sq(bj5a, sys_write(1, "surface error", 13))
                      )))))
                    )
                  )
                )
              )
            )
          ) in
          let bj6 = sq(bj5b, sys_write(1, "\"}\n", 3)) in
          (10 + err) + (bj6 & 0)
        ) : (
          let _e0 = sys_write(1, "ERR ", 4) in
          let b1f = v86_emit_z_fd(sq(b1e, _e0), 1, 776000) in
          let _e0c = sys_write(1, ":", 1) in
          let b2 = emit_int_fd(sq(b1f, _e0c), 1, rln) in
          let b3 = err == 21 ? sq(b2, sys_write(1, ": duplicate field/variant (code=21)\n", 36)) : (
            err == 22 ? sq(b2, sys_write(1, ": duplicate fsm transition (code=22)\n", 37)) : (
              err == 23 ? sq(b2, sys_write(1, ": invalid array count or syntax (code=23)\n", 42)) : (
                err == 24 ? sq(b2, sys_write(1, ": invalid view syntax, expected 'on' (code=24)\n", 47)) : (
                  err == 25 ? sq(b2, sys_write(1, ": invalid while_bounded bound/step (code=25)\n", 45)) : (
                    err == 26 ? sq(b2, sys_write(1, ": duplicate declaration name (code=26)\n", 39)) : (
                      err == 27 ? sq(b2, sys_write(1, ": input line limit exceeded (code=27)\n", 38)) : (
                      err == 28 ? sq(b2, sys_write(1, ": missing imported file (code=28)\n", 35)) : (
                      err == 29 ? sq(b2, sys_write(1, ": cyclic import (code=29)\n", 26)) : (
                      err == 30 ? sq(b2, sys_write(1, ": duplicate import alias (code=30)\n", 35)) : (
                      err == 31 ? sq(b2, sys_write(1, ": unknown import alias (code=31)\n", 33)) : (
                        let _e1 = sys_write(1, ": surface error code=", 21) in
                        let b2a = emit_int_fd(sq(b2, _e1), 1, err) in
                        sq(b2a, sys_write(1, "\n", 1))
                      )))))
                    )
                  )
                )
              )
            )
          ) in
          sq(10 + err, sys_write(1, "SURFACE_LOWER=FAIL\n", 19))
        )
      )) : 5
    )
  );

effect(pure)
fn st_find_step(s:int, i:int) -> int = s < 0 ? s : (i == 7 ? (0 - (i * 10 + 1)) : (s + 1));
effect(pure)
fn st_find_run(init:int) -> int =
  let r = iterate(st_find_step, 64, init) in
  r < 0 ? (0 - r - 1) : r;

effect(pure)
fn st_match_demo(v:int) -> int =
  v == 0 ? 100 : (
  v == 1 ? 200 : (
  -1));

effect(pure)
fn st_const_demo() -> int = 4096;
effect(pure)
fn st_err_norm(rc:int) -> int = rc == 0 ? 0 : ((rc >= 10 && rc <= 13) ? rc : -1);
effect(pure)
fn st_fr_step(acc:int, i:int) -> int = (i >= 4 || acc < 0) ? acc : (acc + (10 + i));
effect(pure)
fn st_fr_run(init:int) -> int = iterate(st_fr_step, 8, init);
effect(pure)
fn st_lut_demo(k:int) -> int = k == 100 ? 1 : (k == 403 ? 9 : -1);
effect(pure)
fn st_fsm_demo(st:int, ev:int) -> int = (st == 0 && ev == 1) ? 1 : ((st == 1 && ev == 2) ? 2 : -1);


/// --- GS Surface v9.7: incremental post-order DAG build-graph ---
effect(mmap)
fn bg_cstr_len_step(b:int, i:int) -> int =
  buf_u64(b, 882056) != 0 ? b : (gb(b, 882200 + i) == 0 ? b_wr64(b, 882056, i + 1) : b);

effect(mmap)
fn bg_cstr_len(b:int) -> int =
  let b1 = iterate(bg_cstr_len_step, 250, b_wr64(b, 882056, 0)) in
  let v = buf_u64(b1, 882056) in
  v > 0 ? v - 1 : 0;

effect(mmap)
fn bg_zero_acc_step(b:int, i:int) -> int =
  sq(b, buf_set_u64(b, buf_u64(b, 882056) + i * 8, 0));

effect(mmap)
fn bg_zero_acc(b:int, d:int) -> int =
  iterate(bg_zero_acc_step, 4, sq(b, buf_set_u64(b, 882056, 883300 + d * 32)));

effect(mmap)
fn bg_mix_digest_step(b:int, i:int) -> int =
  let dst = buf_u64(b, 882056) + i * 8 in
  let src = buf_u64(b, 882064) + i * 8 in
  sq(b, buf_set_u64(b, dst, buf_u64(b, dst) ^ buf_u64(b, src)));

effect(mmap)
fn bg_mix_to_parent(b:int, parent_d:int, digest_off:int) -> int =
  parent_d < 0 ? b :
  iterate(bg_mix_digest_step, 4,
    sq(b, buf_set_u64(b, 882056, 883300 + parent_d * 32) + buf_set_u64(b, 882064, digest_off)));

effect(mmap)
fn bg_copy_32_step(b:int, i:int) -> int =
  sq(b, buf_set_u64(b, buf_u64(b, 882056) + i * 8, buf_u64(b, buf_u64(b, 882064) + i * 8)));

effect(mmap)
fn bg_copy_32(b:int, src_off:int, dst_off:int) -> int =
  iterate(bg_copy_32_step, 4,
    sq(b, buf_set_u64(b, 882056, dst_off) + buf_set_u64(b, 882064, src_off)));

effect(mmap)
fn bg_copy_bytes_step(b:int, i:int) -> int =
  let n = buf_u64(b, 882072) in
  i >= n ? b : sq(b, sb(b, buf_u64(b, 882056) + i, gb(b, buf_u64(b, 882064) + i)));

effect(mmap)
fn bg_build_cache_path(b:int) -> int =
  let dlen = buf_u64(b, 882008) in
  let b1 = iterate(bg_copy_bytes_step, 256,
    sq(b, buf_set_u64(b, 882056, 882700) + buf_set_u64(b, 882064, 882200) + buf_set_u64(b, 882072, dlen))) in
  let b2 = sq(b1, sb(b1, 882700 + dlen, 47)) in
  let b3 = iterate(bg_copy_bytes_step, 64,
    sq(b2, buf_set_u64(b2, 882056, 882700 + dlen + 1) + buf_set_u64(b2, 882064, 880664) + buf_set_u64(b2, 882072, 64))) in
  sq(b3, sb(b3, 882700 + dlen + 65, 46) + sb(b3, 882700 + dlen + 66, 103) + sb(b3, 882700 + dlen + 67, 115) + sb(b3, 882700 + dlen + 68, 0));

effect(mmap)
fn bg_emit_line_step(b:int, i:int) -> int =
  let p = buf_u64(b, 104200) in
  let lim = buf_u64(b, 104208) in
  p >= lim ? b : (
    let le = idfs_scan_nl(b, p, lim) in
    let b1 = sq(b, buf_set_u64(b, 104200, le + 1)) in
    let p0 = idfs_skip_ws(b1, p, le) in
    p0 >= le ? b1 : (
      let k_end = idfs_scan_id(b1, p0, le) in
      idfs_kw_is_import(b1, p0, k_end - p0) == 1 ? b1 : (
        let llen = le - p in
        let wp = buf_u64(b1, 882048) in
        (wp + llen + 1 >= 65500) ? b1 : (
          let b2 = iterate(bg_copy_bytes_step, 512,
            sq(b1, buf_set_u64(b1, 882056, 890000 + wp) + buf_set_u64(b1, 882064, p) + buf_set_u64(b1, 882072, llen))) in
          sq(b2, sb(b2, 890000 + wp + llen, 10) + buf_set_u64(b2, 882048, wp + llen + 1))
        )
      )
    )
  );

effect(mmap, openat, write, close)
fn bg_write_cache_file(b:int, buf_off:int, total:int) -> int =
  let b1 = sq(b, buf_set_u64(b, 104200, buf_off) + buf_set_u64(b, 104208, buf_off + total) + buf_set_u64(b, 882048, 0)) in
  let b2 = iterate(bg_emit_line_step, 512, b1) in
  let out_len = buf_u64(b2, 882048) in
  let fd = sys_openat(-100, b2 + 882700, 577, 420) in
  fd < 0 ? b2 : (
    let _w = sys_write(fd, b2 + 890000, out_len) in
    let _c = sys_close(fd) in
    sq(b2, _w + _c)
  );

effect(mmap)
fn bg_cache_store_digest(b:int, ph:int, digest_off:int) -> int =
  let cnt = buf_u64(b, 882080) in
  cnt >= 64 ? b : (
    let b1 = b_wr64(b, 884500 + cnt * 8, ph) in
    let b2 = bg_copy_32(b1, digest_off, 885000 + cnt * 32) in
    b_wr64(b2, 882080, cnt + 1)
  );

effect(mmap)
fn bg_find_digest_step(b:int, i:int) -> int =
  let cnt = buf_u64(b, 882080) in
  (i >= cnt || buf_u64(b, 882088) >= 0) ? b : (
    buf_u64(b, 884500 + i * 8) == buf_u64(b, 882096) ? b_wr64(b, 882088, i) : b
  );

effect(mmap)
fn bg_mix_visited_child(b:int, parent_d:int, ch_h:int) -> int =
  let b1 = iterate(bg_find_digest_step, 64,
    sq(b, buf_set_u64(b, 882088, -1) + buf_set_u64(b, 882096, ch_h))) in
  let idx = buf_u64(b1, 882088) in
  idx >= 0 ? bg_mix_to_parent(b1, parent_d, 885000 + idx * 32) : b1;

effect(mmap, openat, read, write, close)
fn bg_postorder_node(b:int, d:int, buf_off:int, total:int, ph:int) -> int =
  let b1 = shake256_bytes(b, buf_off, total) in
  let b2 = bg_copy_32(b1, 883300 + d * 32, 884000) in
  let b3 = bg_copy_32(b2, 880000, 884032) in
  let b4 = shake256_bytes(b3, 884000, 64) in
  let b5 = iterate(shake_to_hex_step, 32, b4) in
  let b6 = bg_cache_store_digest(b5, ph, 880000) in
  let b7 = bg_mix_to_parent(b6, d - 1, 880000) in
  let b8 = bg_build_cache_path(b7) in
  let fd = sys_openat(-100, b8 + 882700, 131072, 0) in
  let hit = fd >= 0 ? 1 : 0 in
  let b9 = fd >= 0 ? sq(b8, sys_close(fd)) : bg_write_cache_file(b8, buf_off, total) in
  let nodes = buf_u64(b9, 882016) + 1 in
  let rebuilt = buf_u64(b9, 882024) + (hit == 1 ? 0 : 1) in
  let cached = buf_u64(b9, 882032) + hit in
  let b10 = bg_copy_32(b9, 880000, 883800) in
  sq(b10, buf_set_u64(b10, 882016, nodes) + buf_set_u64(b10, 882024, rebuilt) + buf_set_u64(b10, 882032, cached));

effect(mmap, openat, read, write, close)
fn cmd_build_graph(b:int, jmode:int) -> int =
  let b_cl = sq(b,
    buf_set_u64(b, 24, 0) +
    buf_set_u64(b, 875952, 0) +
    buf_set_u64(b, 882000, 1) +
    buf_set_u64(b, 882016, 0) +
    buf_set_u64(b, 882024, 0) +
    buf_set_u64(b, 882032, 0) +
    buf_set_u64(b, 882080, 0)
  ) in
  let b_z0 = bg_zero_acc(b_cl, 0) in
  let b1 = run_imp_dfs(b_z0, 0) in
  let err = buf_u64(b1, 24) in
  err != 0 ? (
    let b1e = v86_resolve_err_loc(b1) in
    let eln = buf_u64(b1e, 104264) in
    let bj0 = sq(b1e, sys_write(1, "{\"ok\":false,\"code\":", 19)) in
    let bj1 = emit_int_fd(bj0, 1, err) in
    let bj2 = sq(bj1, sys_write(1, ",\"line\":", 8)) in
    let bj3 = emit_int_fd(bj2, 1, eln) in
    let bj4 = sq(bj3, sys_write(1, "}\n", 2)) in
    (10 + err) + (bj4 & 0)
  ) : (
    let b2 = bg_copy_32(b1, 883800, 880000) in
    let b3 = iterate(shake_to_hex_step, 32, b2) in
    let nodes = buf_u64(b3, 882016) in
    let rebuilt = buf_u64(b3, 882024) in
    let cached = buf_u64(b3, 882032) in
    jmode == 1 ? (
      let j0 = sq(b3, sys_write(1, "{\"ok\":true,\"algo\":\"shake256\",\"nodes\":", 37)) in
      let j1 = emit_int_fd(j0, 1, nodes) in
      let j2 = sq(j1, sys_write(1, ",\"rebuilt\":", 11)) in
      let j3 = emit_int_fd(j2, 1, rebuilt) in
      let j4 = sq(j3, sys_write(1, ",\"cached\":", 10)) in
      let j5 = emit_int_fd(j4, 1, cached) in
      let j6 = sq(j5, sys_write(1, ",\"hash\":\"", 9)) in
      let j7 = sq(j6, sys_write(1, j6 + 880664, 64)) in
      let j8 = sq(j7, sys_write(1, "\"}\n", 3)) in
      (j8 & 0)
    ) : (
      let p0 = sq(b3, sys_write(1, "BUILD_GRAPH nodes=", 18)) in
      let p1 = emit_int_fd(p0, 1, nodes) in
      let p2 = sq(p1, sys_write(1, " rebuilt=", 9)) in
      let p3 = emit_int_fd(p2, 1, rebuilt) in
      let p4 = sq(p3, sys_write(1, " cached=", 8)) in
      let p5 = emit_int_fd(p4, 1, cached) in
      let p6 = sq(p5, sys_write(1, " hash=", 6)) in
      let p7 = sq(p6, sys_write(1, p6 + 880664, 64)) in
      let p8 = sq(p7, sys_write(1, "\n", 1)) in
      (p8 & 0)
    )
  );

effect(mmap, openat, read, write, close)
fn cmd_dep_hash(b:int, pqc:int, jmode:int) -> int =
  let b0 = b_wr64(b, 24, 0) in
  let b1 = run_imp_dfs(sq(b0, buf_set_u64(b0, 875952, 0) + buf_set_u64(b0, 882000, 0)), 0) in
  let err = buf_u64(b1, 24) in
  err != 0 ? (
    let b1e = v86_resolve_err_loc(b1) in
    let eln = buf_u64(b1e, 104264) in
    jmode == 1 ? (
      let bj0 = sq(b1e, sys_write(1, "{\"ok\":false,\"code\":", 19)) in
      let bj1 = emit_int_fd(bj0, 1, err) in
      let bj1a = sq(bj1, sys_write(1, ",\"file\":\"", 9)) in
      let bj1b = v86_emit_json_str(bj1a, 1, 776000) in
      let bj2 = sq(bj1b, sys_write(1, "\",\"line\":", 9)) in
      let bj3 = emit_int_fd(bj2, 1, eln) in
      let ecl = buf_u64(bj3, 104280) in
      let rcl = ecl > 0 ? ecl : 1 in
      let bj3a = sq(bj3, sys_write(1, ",\"col\":", 7)) in
      let bj3b = emit_int_fd(bj3a, 1, rcl) in
      let bj3c = sq(bj3b, sys_write(1, ",\"message\":\"", 12)) in
      let bj5 = err == 28 ? sq(bj3c, sys_write(1, "missing imported file", 21)) : (
                err == 29 ? sq(bj3c, sys_write(1, "cyclic import", 13)) :
                sq(bj3c, sys_write(1, "dep-hash error", 14))) in
      let bj5a = sq(bj5, sys_write(1, "\",\"error\":\"", 11)) in
      let bj5b = err == 28 ? sq(bj5a, sys_write(1, "missing imported file", 21)) : (
                 err == 29 ? sq(bj5a, sys_write(1, "cyclic import", 13)) :
                 sq(bj5a, sys_write(1, "dep-hash error", 14))) in
      let bj6 = sq(bj5b, sys_write(1, "\"}\n", 3)) in
      (10 + err) + (bj6 & 0)
    ) : (
      let _e = sys_write(1, "DEP_HASH_ERR ", 13) in
      let b1f = v86_emit_z_fd(sq(b1e, _e), 1, 776000) in
      let _e1 = sys_write(1, ":", 1) in
      let b1l = emit_int_fd(sq(b1f, _e1), 1, eln) in
      let _e2 = sys_write(1, " code=", 6) in
      let b2 = emit_int_fd(sq(b1l, _e2), 1, err) in
      let b3 = sq(b2, sys_write(1, "\n", 1)) in
      (10 + err) + (b3 & 0)
    )
  ) : (
    let b2 = iterate(idfs_sort_outer_step, buf_u64(b1, 104192), b1) in
    let cnt = buf_u64(b2, 104192) in
    let b3 = pqc == 1 ? shake256_bytes(b2, 701000, cnt * 40) : sha256_bytes(b2, 701000, cnt * 40) in
    let b4 = pqc == 1 ? iterate(shake_to_hex_step, 32, b3) : iterate(sha_to_hex_step, 8, b3) in
    let hoff = pqc == 1 ? 880664 : 700640 in
    jmode == 1 ? (
      let bj0 = sq(b4, sys_write(1, "{\"ok\":true,\"algo\":\"", 19)) in
      let bj1 = pqc == 1 ? sq(bj0, sys_write(1, "shake256", 8)) : sq(bj0, sys_write(1, "sha256", 6)) in
      let bj2 = sq(bj1, sys_write(1, "\",\"deps\":", 9)) in
      let bj3 = emit_int_fd(bj2, 1, cnt) in
      let bj4 = sq(bj3, sys_write(1, ",\"hash\":\"", 9)) in
      let bj5 = sq(bj4, sys_write(1, bj4 + hoff, 64)) in
      let bj6 = sq(bj5, sys_write(1, "\"}\n", 3)) in
      (bj6 & 0)
    ) : (
      let b5 = sq(b4, sys_write(1, b4 + hoff, 64)) in
      let b6 = sq(b5, sys_write(1, "\n", 1)) in
      (b6 & 0)
    )
  );

effect(mmap, openat, read, write, close, exit)
fn main() -> int =
  let b0 = sys_mmap_rw(1048576) in
  let argc = cli_argc() in
  argc < 2 ? (
    sys_exit(sq(2, sys_write(1, "USAGE: gs_surface_lower lower <in.gss> <out.gs> | selftest\n", 59)))
  ) : (
    let b1 = copy_argv_z(b0, 1, 2560, 32) in
    let is_st = (gb(b1, 2560) == 115 && gb(b1, 2561) == 101 && gb(b1, 2562) == 108 &&
                 gb(b1, 2563) == 102 && gb(b1, 2564) == 116 && gb(b1, 2565) == 101 &&
                 gb(b1, 2566) == 115 && gb(b1, 2567) == 116 && gb(b1, 2568) == 0) ? 1 : 0 in
    is_st == 1 ? (
      let al_ok = (align_up(1, 4) == 4 && align_up(12, 8) == 16 && align_up(8, 4) == 8 && align_up(3, 1) == 3) ? 1 : 0 in
      let bm_ok = (bit_mask(0) == 1 && bit_mask(6) == 64 && bit_mask(63) == 0) ? 1 : 0 in
      let mt_ok = (st_match_demo(0) == 100 && st_match_demo(1) == 200 && st_match_demo(99) == -1 && st_match_demo(-1) == -1) ? 1 : 0 in
      let ce_ok = (st_const_demo() == 4096 && st_err_norm(0) == 0 && st_err_norm(12) == 12 && st_err_norm(999) == -1) ? 1 : 0 in
      let fr_ok = (st_fr_run(0) == 46 && st_fr_run(-5) == -5) ? 1 : 0 in
      let lt_ok = (st_lut_demo(100) == 1 && st_lut_demo(403) == 9 && st_lut_demo(999) == -1) ? 1 : 0 in
      let fs_ok = (st_fsm_demo(0, 1) == 1 && st_fsm_demo(1, 2) == 2 && st_fsm_demo(2, 1) == -1) ? 1 : 0 in
      (st_find_run(0) == 70 && al_ok == 1 && bm_ok == 1 && mt_ok == 1 && ce_ok == 1 && fr_ok == 1 && lt_ok == 1 && fs_ok == 1) ? (
        sys_exit(sq(0, sys_write(1, "SURFACE_SELFTEST=PASS\n", 22)))
      ) : (
        sys_exit(sq(1, sys_write(1, "SURFACE_SELFTEST=FAIL\n", 22)))
      )
    ) : (
      let is_bg = (gb(b1, 2560) == 98 && gb(b1, 2561) == 117 && gb(b1, 2562) == 105 &&
                   gb(b1, 2563) == 108 && gb(b1, 2564) == 100 && gb(b1, 2565) == 45 &&
                   gb(b1, 2566) == 103 && gb(b1, 2567) == 114 && gb(b1, 2568) == 97 &&
                   gb(b1, 2569) == 112 && gb(b1, 2570) == 104 && gb(b1, 2571) == 0) ? 1 : 0 in
      is_bg == 1 ? (
        argc < 4 ? sys_exit(sq(2, sys_write(1, "USAGE: gs_surface_lower build-graph <in.gss> <cache_dir> [--pqc] [--json]\n", 75))) : (
          let b2 = copy_argv_z(b1, 2, 4096, 480) in
          let b3 = copy_argv_z(b2, 3, 882200, 250) in
          let dlen = bg_cstr_len(b3) in
          let b3l = b_wr64(b3, 882008, dlen) in
          let b4 = argc >= 5 ? copy_argv_z(b3l, 4, 2600, 16) : b3l in
          let b5 = argc >= 6 ? copy_argv_z(b4, 5, 2624, 16) : b4 in
          let f4_j = (argc >= 5 && gb(b5, 2600) == 45 && gb(b5, 2601) == 45 && gb(b5, 2602) == 106 && gb(b5, 2603) == 115 && gb(b5, 2604) == 111 && gb(b5, 2605) == 110 && gb(b5, 2606) == 0) ? 1 : 0 in
          let f5_j = (argc >= 6 && gb(b5, 2624) == 45 && gb(b5, 2625) == 45 && gb(b5, 2626) == 106 && gb(b5, 2627) == 115 && gb(b5, 2628) == 111 && gb(b5, 2629) == 110 && gb(b5, 2630) == 0) ? 1 : 0 in
          sys_exit(cmd_build_graph(b5, (f4_j == 1 || f5_j == 1) ? 1 : 0))
        )
      ) : (
      let is_dh = (gb(b1, 2560) == 100 && gb(b1, 2561) == 101 && gb(b1, 2562) == 112 &&
                   gb(b1, 2563) == 45 && gb(b1, 2564) == 104 && gb(b1, 2565) == 97 &&
                   gb(b1, 2566) == 115 && gb(b1, 2567) == 104 && gb(b1, 2568) == 0) ? 1 : 0 in
      is_dh == 1 ? (
        argc < 3 ? sys_exit(sq(2, sys_write(1, "USAGE: gs_surface_lower dep-hash <in.gss> [--pqc] [--json]\n", 59))) : (
          let b2 = copy_argv_z(b1, 2, 4096, 480) in
          let b3 = argc >= 4 ? copy_argv_z(b2, 3, 2600, 16) : b2 in
          let b4 = argc >= 5 ? copy_argv_z(b3, 4, 2624, 16) : b3 in
          let f3_j = (argc >= 4 && gb(b4, 2600) == 45 && gb(b4, 2601) == 45 && gb(b4, 2602) == 106 && gb(b4, 2603) == 115 && gb(b4, 2604) == 111 && gb(b4, 2605) == 110 && gb(b4, 2606) == 0) ? 1 : 0 in
          let f4_j = (argc >= 5 && gb(b4, 2624) == 45 && gb(b4, 2625) == 45 && gb(b4, 2626) == 106 && gb(b4, 2627) == 115 && gb(b4, 2628) == 111 && gb(b4, 2629) == 110 && gb(b4, 2630) == 0) ? 1 : 0 in
          let f3_p = (argc >= 4 && gb(b4, 2600) == 45 && gb(b4, 2601) == 45 && gb(b4, 2602) == 112 && gb(b4, 2603) == 113 && gb(b4, 2604) == 99 && gb(b4, 2605) == 0) ? 1 : 0 in
          let f4_p = (argc >= 5 && gb(b4, 2624) == 45 && gb(b4, 2625) == 45 && gb(b4, 2626) == 112 && gb(b4, 2627) == 113 && gb(b4, 2628) == 99 && gb(b4, 2629) == 0) ? 1 : 0 in
          sys_exit(cmd_dep_hash(b4, (f3_p == 1 || f4_p == 1) ? 1 : 0, (f3_j == 1 || f4_j == 1) ? 1 : 0))
        )
      ) : (
      argc < 4 ? sys_exit(sq(2, sys_write(1, "USAGE: gs_surface_lower lower <in.gss> <out.gs>\n", 48))) : (
        let b2 = copy_argv_z(b1, 2, 4096, 480) in
        let b3 = copy_argv_z(b2, 3, 4608, 480) in
        let b4 = argc >= 5 ? copy_argv_z(b3, 4, 2600, 16) : b3 in
        let jmode = (argc >= 5 && gb(b4, 2600) == 45 && gb(b4, 2601) == 45 && gb(b4, 2602) == 106 && gb(b4, 2603) == 115 && gb(b4, 2604) == 111 && gb(b4, 2605) == 110 && gb(b4, 2606) == 0) ? 1 : 0 in
        sys_exit(cmd_lower(b4, jmode))
      )
      )
      )
    )
  );
