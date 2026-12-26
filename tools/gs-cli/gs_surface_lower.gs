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
fn wr64(b:int, o:int, v:int) -> int =
  sb(b, o + 0, v) +
  sb(b, o + 1, v >> 8) +
  sb(b, o + 2, v >> 16) +
  sb(b, o + 3, v >> 24) +
  sb(b, o + 4, v >> 32) +
  sb(b, o + 5, v >> 40) +
  sb(b, o + 6, v >> 48) +
  sb(b, o + 7, v >> 56);

effect(mmap)
fn rd64(b:int, o:int) -> int =
  gb(b, o + 0) | (gb(b, o + 1) << 8) | (gb(b, o + 2) << 16) | (gb(b, o + 3) << 24) |
  (gb(b, o + 4) << 32) | (gb(b, o + 5) << 40) | (gb(b, o + 6) << 48) | (gb(b, o + 7) << 56);

effect(mmap)
fn wr32(b:int, o:int, v:int) -> int =
  sb(b, o + 0, v) + sb(b, o + 1, v >> 8) + sb(b, o + 2, v >> 16) + sb(b, o + 3, v >> 24);

effect(mmap)
fn rd32(b:int, o:int) -> int =
  gb(b, o + 0) | (gb(b, o + 1) << 8) | (gb(b, o + 2) << 16) | (gb(b, o + 3) << 24);

effect(mmap)
fn sq(b:int, x:int) -> int = x != 999999999 ? b : b;

effect(mmap)
fn b_wr64(b:int, o:int, v:int) -> int = sq(b, wr64(b, o, v));

effect(mmap)
fn copy_argv_step(b:int, i:int) -> int =
  let done = rd64(b, 8) in
  done == 1 ? b : (
    let p = rd64(b, 0) in
    let dst = rd64(b, 16) in
    let c = buf_byte(p, i) & 255 in
    c == 0 ? b_wr64(sq(b, sb(b, dst + i, 0)), 8, 1) : sq(b, sb(b, dst + i, c))
  );

effect(mmap)
fn copy_argv_z(b:int, idx:int, dst:int, maxn:int) -> int =
  let p = cli_argv_ptr(idx) in
  let b1 = sq(b, wr64(b, 0, p) + wr64(b, 8, 0) + wr64(b, 16, dst)) in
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
  len <= 0 ? b : sq(b, sys_write(rd64(b, 192), b + 8192 + off, len));

effect(mmap)
fn dec_rev_step(b:int, i:int) -> int =
  let x = rd64(b, 240) in
  let n = rd64(b, 248) in
  x <= 0 ? b : (
    let q = x / 10 in
    let d = x - q * 10 in
    sq(b, sb(b, 256 + n, 48 + d) + wr64(b, 240, q) + wr64(b, 248, n + 1))
  );

effect(mmap)
fn dec_emit_step(b:int, i:int) -> int =
  let n = rd64(b, 248) in
  let d = rd64(b, 240) in
  d >= n ? b : sq(b, sb(b, 288 + d, gb(b, 256 + n - 1 - d)) + wr64(b, 240, d + 1));

effect(mmap, write)
fn emit_int(b:int, v:int) -> int =
  let fd = rd64(b, 192) in
  v == 0 ? sq(b, sys_write(fd, "0", 1)) : (
    let b0 = v < 0 ? sq(b, sys_write(fd, "-", 1)) : b in
    let av = v < 0 ? (0 - v) : v in
    let b1 = sq(b0, wr64(b0, 240, av) + wr64(b0, 248, 0)) in
    let b2 = iterate(dec_rev_step, 20, b1) in
    let n = rd64(b2, 248) in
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
  let p = rd64(b, 200) in
  let e = rd64(b, 208) in
  (p < e && is_ws(gb(b, 8192 + p)) == 1) ? b_wr64(b, 200, p + 1) : b;

effect(mmap)
fn skip_ws(b:int, p:int, e:int) -> int =
  rd64(iterate(skip_ws_step, 64, sq(b, wr64(b, 200, p) + wr64(b, 208, e))), 200);

effect(mmap)
fn scan_id_step(b:int, i:int) -> int =
  let p = rd64(b, 200) in
  let e = rd64(b, 208) in
  (p < e && is_ident(gb(b, 8192 + p)) == 1) ? b_wr64(b, 200, p + 1) : b;

effect(mmap)
fn scan_id(b:int, p:int, e:int) -> int =
  rd64(iterate(scan_id_step, 64, sq(b, wr64(b, 200, p) + wr64(b, 208, e))), 200);

effect(mmap)
fn scan_num_step(b:int, i:int) -> int =
  let p = rd64(b, 200) in
  let e = rd64(b, 208) in
  (p < e && is_digit(gb(b, 8192 + p)) == 1) ? (
    let v = rd64(b, 224) * 10 + (gb(b, 8192 + p) - 48) in
    sq(b, wr64(b, 224, v) + wr64(b, 200, p + 1))
  ) : b;

effect(mmap)
fn scan_int(b:int, p:int, e:int) -> int =
  let b1 = iterate(scan_num_step, 20, sq(b, wr64(b, 200, p) + wr64(b, 208, e) + wr64(b, 224, 0))) in
  rd64(b1, 224);

effect(mmap)
fn scan_nl_step(b:int, i:int) -> int =
  let p = rd64(b, 200) in
  let e = rd64(b, 208) in
  (p < e && gb(b, 8192 + p) != 10) ? b_wr64(b, 200, p + 1) : b;

effect(mmap)
fn scan_nl(b:int, p:int, e:int) -> int =
  rd64(iterate(scan_nl_step, 4096, sq(b, wr64(b, 200, p) + wr64(b, 208, e))), 200);

effect(mmap)
fn slice_eq_step(acc:int, i:int, b:int) -> int =
  let o1 = rd64(b, 200) in
  let o2 = rd64(b, 208) in
  acc == 0 ? 0 : (gb(b, 8192 + o1 + i) == gb(b, 8192 + o2 + i) ? 1 : 0);

effect(mmap)
fn slice_eq(b:int, o1:int, l1:int, o2:int, l2:int) -> int =
  l1 != l2 ? 0 :
  iterate(slice_eq_step, l1, 1, sq(b, wr64(b, 200, o1) + wr64(b, 208, o2)));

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
  let ns = rd64(b, 128) in
  (acc >= 0 || idx >= ns) ? acc : (
    let ent = 2048 + idx * 16 in
    slice_eq(b, rd64(b, 216), rd64(b, 224), rd32(b, ent), rd32(b, ent + 4)) == 1 ?
      idx : -1
  );

effect(mmap)
fn find_struct_idx(b:int, off:int, len:int) -> int =
  iterate(find_struct_step, 16, -1, sq(b, wr64(b, 216, off) + wr64(b, 224, len)));

effect(mmap)
fn find_struct_size(b:int, off:int, len:int) -> int =
  let idx = find_struct_idx(b, off, len) in
  idx < 0 ? -1 : rd32(b, 2048 + idx * 16 + 8);

effect(mmap)
fn find_struct_align(b:int, off:int, len:int) -> int =
  let idx = find_struct_idx(b, off, len) in
  idx < 0 ? -1 : rd32(b, 2048 + idx * 16 + 12);

effect(mmap)
fn find_enum_step(acc:int, idx:int, b:int) -> int =
  let ne = rd64(b, 160) in
  (acc >= 0 || idx >= ne) ? acc : (
    let ent = 5120 + idx * 16 in
    slice_eq(b, rd64(b, 640), rd64(b, 648), rd32(b, ent), rd32(b, ent + 4)) == 1 ?
      idx : -1
  );

effect(mmap)
fn find_enum_count(b:int, off:int, len:int) -> int =
  let idx = iterate(find_enum_step, 16, -1, sq(b, wr64(b, 640, off) + wr64(b, 648, len))) in
  idx < 0 ? -1 : rd32(b, 5120 + idx * 16 + 8);

effect(mmap, write)
fn emit_match_paren_step(b:int, i:int) -> int =
  i < rd64(b, 608) ? sq(b, sys_write(rd64(b, 192), ")", 1)) : b;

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
  i < rd64(b, 712) ? sq(b, sys_write(rd64(b, 192), ")", 1)) : b;

effect(mmap, write)
fn emit_lut_end(b:int) -> int =
  let fd = rd64(b, 192) in
  let cnt = rd64(b, 712) in
  let n_off = rd64(b, 720) in
  let n_len = rd64(b, 728) in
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
    let b1 = b_wr64(b, 712, rd64(b, 712) + 1) in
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
  let b1 = sq(b, wr64(b, 704, 1) + wr64(b, 712, 0) + wr64(b, 720, n_s) + wr64(b, 728, n_e - n_s)) in
  let _0 = sys_write(fd, "effect(pure)\nfn ", 16) in
  let b2 = emit_slice(sq(b1, _0), n_s, n_e - n_s) in
  sq(b2, sys_write(fd, "_get(k:int) -> int =\n", 21));

effect(mmap, write)
fn emit_fsm_paren_step(b:int, i:int) -> int =
  i < rd64(b, 752) ? sq(b, sys_write(rd64(b, 192), ")", 1)) : b;

effect(mmap, write)
fn emit_fsm_end(b:int) -> int =
  let fd = rd64(b, 192) in
  let ns = rd64(b, 744) in
  let ec = rd64(b, 752) in
  let n_off = rd64(b, 760) in
  let n_len = rd64(b, 768) in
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
  let cnt = rd64(b, 896) in
  (rd64(b, 920) == 1 || i >= cnt) ? b : (
    (rd64(b, 82000 + i * 16) == rd64(b, 904) && rd64(b, 82008 + i * 16) == rd64(b, 912)) ? b_wr64(b, 920, 1) : b
  );

effect(mmap)
fn check_dup_fsm_edge(b:int, fr:int, ev:int) -> int =
  let cnt = rd64(b, 896) in
  let b1 = sq(b, wr64(b, 904, fr) + wr64(b, 912, ev) + wr64(b, 920, 0)) in
  let b2 = iterate(dup_fsm_edge_step, 64, b1) in
  rd64(b2, 920) == 1 ? b_wr64(b2, 24, 22) : (
    cnt >= 64 ? b2 : sq(b2, wr64(b2, 82000 + cnt * 16, fr) + wr64(b2, 82008 + cnt * 16, ev) + wr64(b2, 896, cnt + 1))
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
  let ns = rd64(b, 744) in
  (fr < 0 || fr >= ns || to < 0 || to >= ns || ev < 0) ? b_wr64(b, 24, 18) : (
    let b_d = check_dup_fsm_edge(b, fr, ev) in
    rd64(b_d, 24) != 0 ? b_d : (
      let b1 = b_wr64(b_d, 752, rd64(b_d, 752) + 1) in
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
    rd64(b0, 24) != 0 ? b0 : (
    let b1 = sq(b0, wr64(b0, 736, 1) + wr64(b, 744, ns) + wr64(b, 752, 0) + wr64(b, 760, n_s) + wr64(b, 768, n_e - n_s) + wr64(b, 896, 0)) in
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
  let fd = rd64(b, 192) in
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
  let fd = rd64(b, 192) in
  let e_off = rd64(b, 688) in
  let e_len = rd64(b, 696) in
  let mn = rd64(b, 672) in
  let mx = rd64(b, 680) in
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
  let fd = rd64(b, 192) in
  let arms = rd64(b, 608) in
  let exp = rd64(b, 632) in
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
  let fd = rd64(b, 192) in
  let off = rd64(b, 32) in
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
  let fd = rd64(b, 192) in
  let off = rd64(b, 32) in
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
  let fd = rd64(b, 192) in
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
  let fd = rd64(b, 192) in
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
  let fd = rd64(b, 192) in
  let sn_off = rd64(b, 40) in
  let sn_len = rd64(b, 48) in
  let off = align_up(rd64(b, 32), fa) in
  let end_off = off + w in
  let cur_a = rd64(b, 136) in
  let new_a = fa > cur_a ? fa : cur_a in
  let b0 = sq(b, wr64(b, 32, off) + wr64(b, 136, new_a)) in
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
  let fd = rd64(b, 192) in
  let sn_off = rd64(b, 40) in
  let sn_len = rd64(b, 48) in
  let off = align_up(rd64(b, 32), fa) in
  let end_off = off + w in
  let cur_a = rd64(b, 136) in
  let new_a = fa > cur_a ? fa : cur_a in
  let b0 = sq(b, wr64(b, 32, end_off) + wr64(b, 136, new_a)) in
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
  let fd = rd64(b, 192) in
  let sn_off = rd64(b, 40) in
  let sn_len = rd64(b, 48) in
  let al = rd64(b, 136) in
  let eff_al = al > 0 ? al : 1 in
  let sz = align_up(rd64(b, 32), eff_al) in
  let ns = rd64(b, 128) in
  let ent = 2048 + ns * 16 in
  let b1 = sq(b, wr32(b, ent, sn_off) + wr32(b, ent + 4, sn_len) +
                 wr32(b, ent + 8, sz) + wr32(b, ent + 12, eff_al) +
                 wr64(b, 128, ns + 1) + wr64(b, 56, 0)) in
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
  let fd = rd64(b, 192) in
  let en_off = rd64(b, 96) in
  let en_len = rd64(b, 104) in
  let cnt = rd64(b, 72) in
  let mn = rd64(b, 80) in
  let mx = rd64(b, 88) in
  let old_ne = rd64(b, 160) in
  let ent = 5120 + old_ne * 16 in
  let b0 = sq(b, wr32(b, ent, en_off) + wr32(b, ent + 4, en_len) + wr32(b, ent + 8, cnt) + wr32(b, ent + 12, 0)) in
  let b1 = sq(b0, wr64(b0, 160, old_ne + 1) + wr64(b0, 64, 0)) in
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
  let fd = rd64(b, 192) in
  let fs_off = rd64(b, 96) in
  let fs_len = rd64(b, 104) in
  let mask = rd64(b, 152) in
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
  let fd = rd64(b, 192) in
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
    let b1 = sq(b0, wr64(b0, 240, av) + wr64(b0, 248, 0)) in
    let b2 = iterate(dec_rev_step, 20, b1) in
    let n = rd64(b2, 248) in
    let b3 = iterate(dec_emit_step, 20, b_wr64(b2, 240, 0)) in
    sq(b3, sys_write(fd, b3 + 288, n))
  );

effect(mmap)
fn find_byte_step(b:int, i:int) -> int =
  let found = rd64(b, 808) in
  let cur = rd64(b, 792) in
  let lim = rd64(b, 800) in
  (found >= 0 || cur >= lim) ? b : (
    gb(b, 8192 + cur) == rd64(b, 784) ? b_wr64(b, 808, cur) : b_wr64(b, 792, cur + 1)
  );

effect(mmap)
fn find_byte(b:int, s:int, e:int, ch:int) -> int =
  let b1 = sq(b, wr64(b, 784, ch) + wr64(b, 792, s) + wr64(b, 800, e) + wr64(b, 808, -1)) in
  let b2 = iterate(find_byte_step, 256, b1) in
  rd64(b2, 808);

effect(mmap)
fn dup_eq_step(b:int, i:int) -> int =
  let len = rd64(b, 880) in
  (rd64(b, 888) == 0 || i >= len) ? b : (
    gb(b, 8192 + rd64(b, 864) + i) == gb(b, 8192 + rd64(b, 872) + i) ? b : b_wr64(b, 888, 0)
  );

effect(mmap)
fn dup_eq_in(b:int, a_off:int, b_off:int, len:int) -> int =
  let b1 = sq(b, wr64(b, 864, a_off) + wr64(b, 872, b_off) + wr64(b, 880, len) + wr64(b, 888, 1)) in
  let b2 = iterate(dup_eq_step, 64, b1) in
  rd64(b2, 888);

effect(mmap)
fn dup_name_step(b:int, i:int) -> int =
  let cnt = rd64(b, 832) in
  (rd64(b, 856) == 1 || i >= cnt) ? b : (
    let e_off = rd64(b, 80000 + i * 16) in
    let e_len = rd64(b, 80008 + i * 16) in
    (e_len == rd64(b, 848) && dup_eq_in(b, e_off, rd64(b, 840), e_len) == 1) ? b_wr64(b, 856, 1) : b
  );

effect(mmap)
fn check_dup_name(b:int, off:int, len:int) -> int =
  len <= 0 ? b : (
    let cnt = rd64(b, 832) in
    let b1 = sq(b, wr64(b, 840, off) + wr64(b, 848, len) + wr64(b, 856, 0)) in
    let b2 = iterate(dup_name_step, 64, b1) in
    rd64(b2, 856) == 1 ? b_wr64(b2, 24, 21) : (
      cnt >= 64 ? b2 : sq(b2, wr64(b2, 80000 + cnt * 16, off) + wr64(b2, 80008 + cnt * 16, len) + wr64(b2, 832, cnt + 1))
    )
  );

effect(mmap)
fn dup_decl_step(b:int, i:int) -> int =
  let cnt = rd64(b, 928) in
  (rd64(b, 952) == 1 || i >= cnt) ? b : (
    let e_off = rd64(b, 84000 + i * 16) in
    let e_len = rd64(b, 84008 + i * 16) in
    (e_len == rd64(b, 944) && dup_eq_in(b, e_off, rd64(b, 936), e_len) == 1) ? b_wr64(b, 952, 1) : b
  );

effect(mmap)
fn imp_h_step(b:int, i:int) -> int =
  let done = rd64(b, 104072) in
  let pos = rd64(b, 104056) in
  let lim = rd64(b, 104064) in
  (done == 1 || pos >= lim) ? b : (
    let ch = gb(b, pos) in
    let h = rd64(b, 104032) in
    let nh = ((h * 131) + ch) & 4611686018427387903 in
    sq(b, wr64(b, 104032, nh) + wr64(b, 104056, pos + 1))
  );

effect(mmap)
fn imp_hash_slice(b:int, off:int, len:int) -> int =
  let b1 = sq(b, wr64(b, 104032, 14695981) + wr64(b, 104056, off) + wr64(b, 104064, off + len) + wr64(b, 104072, 0)) in
  let b2 = iterate(imp_h_step, 256, b1) in
  rd64(b2, 104032);

effect(mmap)
fn imp_hz_step(b:int, i:int) -> int =
  let done = rd64(b, 104072) in
  let pos = rd64(b, 104056) in
  done == 1 ? b : (
    let ch = gb(b, pos) in
    ch == 0 ? b_wr64(b, 104072, 1) : (
      let h = rd64(b, 104032) in
      let nh = ((h * 131) + ch) & 4611686018427387903 in
      sq(b, wr64(b, 104032, nh) + wr64(b, 104056, pos + 1))
    )
  );

effect(mmap)
fn imp_hash_z(b:int, off:int) -> int =
  let b1 = sq(b, wr64(b, 104032, 14695981) + wr64(b, 104056, off) + wr64(b, 104072, 0)) in
  let b2 = iterate(imp_hz_step, 400, b1) in
  rd64(b2, 104032);

effect(mmap)
fn imp_find_h_step(b:int, i:int) -> int =
  let found = rd64(b, 104040) in
  let cnt = rd64(b, 104136) in
  let base = rd64(b, 104144) in
  (found == 1 || i >= cnt) ? b : (
    rd64(b, base + i * 8) == rd64(b, 104032) ? b_wr64(b, 104040, 1) : b
  );

effect(mmap)
fn imp_find_h(b:int, base:int, cnt:int, h:int) -> int =
  let b1 = sq(b, wr64(b, 104144, base) + wr64(b, 104136, cnt) + wr64(b, 104032, h) + wr64(b, 104040, 0)) in
  let b2 = iterate(imp_find_h_step, 128, b1) in
  rd64(b2, 104040);

effect(mmap)
fn imp_decl_hash_add(b:int, h:int) -> int =
  let cnt = rd64(b, 104016) in
  imp_find_h(b, 102000, cnt, h) == 1 ? b_wr64(b, 24, 26) : (
    cnt >= 128 ? b : sq(b, wr64(b, 102000 + cnt * 8, h) + wr64(b, 104016, cnt + 1))
  );

effect(mmap)
fn check_dup_decl(b:int, off:int, len:int) -> int =
  len <= 0 ? b : (
    let cnt = rd64(b, 928) in
    let b1 = sq(b, wr64(b, 936, off) + wr64(b, 944, len) + wr64(b, 952, 0)) in
    let b2 = iterate(dup_decl_step, 64, b1) in
    rd64(b2, 952) == 1 ? b_wr64(b2, 24, 26) : (
      let dh = imp_hash_slice(b2, 8192 + off, len) in
      let b3 = imp_decl_hash_add(b2, dh) in
      rd64(b3, 24) != 0 ? b3 : (
        cnt >= 64 ? b3 : sq(b3, wr64(b3, 84000 + cnt * 16, off) + wr64(b3, 84008 + cnt * 16, len) + wr64(b3, 928, cnt + 1))
      )
    )
  );

effect(mmap, write)
fn close_block(b:int) -> int =
  let b0 = b_wr64(b, 832, 0) in
  rd64(b0, 56) == 1 ? emit_struct_end(b0) : (
    rd64(b0, 64) == 1 ? emit_enum_end(b0) : (
      rd64(b0, 144) == 1 ? emit_flagset_end(b0) : (
        rd64(b0, 600) == 1 ? emit_match_end(b0) : (
          rd64(b0, 656) == 1 ? emit_result_err_end(b0) : (
            rd64(b0, 704) == 1 ? emit_lut_end(b0) : (
              rd64(b0, 736) == 1 ? emit_fsm_end(b0) : b0
            )
          )
        )
      )
    )
  );

effect(mmap, write)
fn parse_block_item(b:int, p0:int, le:int, fd:int) -> int =
  rd64(b, 736) == 1 ? parse_fsm_edge(b, p0, le, fd) : (
    let id_e = scan_id(b, p0, le) in
    let b_d = check_dup_name(b, p0, id_e - p0) in
    rd64(b_d, 24) != 0 ? b_d : (
      rd64(b_d, 56) == 1 ? (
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
        rd64(b_d, 64) == 1 ? (
          let p1 = skip_ws(b_d, id_e, le) in
          (p1 < le && gb(b_d, 8192 + p1) == 61) ? (
            let n_start = skip_ws(b_d, p1 + 1, le) in
            let val = scan_int(b_d, n_start, le) in
            let cnt = rd64(b_d, 72) in
            let mn = cnt == 0 ? val : (val < rd64(b_d, 80) ? val : rd64(b_d, 80)) in
            let mx = cnt == 0 ? val : (val > rd64(b_d, 88) ? val : rd64(b_d, 88)) in
            let en_off = rd64(b_d, 96) in
            let en_len = rd64(b_d, 104) in
            let b1 = sq(b_d, wr64(b_d, 72, cnt + 1) + wr64(b_d, 80, mn) + wr64(b_d, 88, mx)) in
            let _0 = sys_write(fd, "effect(pure)\nfn ", 16) in
            let b2 = emit_slice(sq(b1, _0), en_off, en_len) in
            let _1 = sys_write(fd, "_", 1) in
            let b3 = emit_slice(sq(b2, _1), p0, id_e - p0) in
            let _2 = sys_write(fd, "() -> int = ", 12) in
            let b4 = emit_int(sq(b3, _2), val) in
            sq(b4, sys_write(fd, ";\n", 2))
          ) : b_wr64(b_d, 24, 4)
        ) : (
          rd64(b_d, 144) == 1 ? (
            let p1 = skip_ws(b_d, id_e, le) in
            (p1 < le && gb(b_d, 8192 + p1) == 61) ? (
              let n_start = skip_ws(b_d, p1 + 1, le) in
              let bit = scan_int(b_d, n_start, le) in
              let m = bit_mask(bit) in
              let fs_off = rd64(b_d, 96) in
              let fs_len = rd64(b_d, 104) in
              let b1 = b_wr64(b_d, 152, rd64(b_d, 152) | m) in
              let _0 = sys_write(fd, "effect(pure)\nfn ", 16) in
              let b2 = emit_slice(sq(b1, _0), fs_off, fs_len) in
              let _1 = sys_write(fd, "_", 1) in
              let b3 = emit_slice(sq(b2, _1), p0, id_e - p0) in
              let _2 = sys_write(fd, "() -> int = ", 12) in
              let b4 = emit_int(sq(b3, _2), m) in
              sq(b4, sys_write(fd, ";\n", 2))
            ) : b_wr64(b_d, 24, 6)
          ) : (
            rd64(b_d, 704) == 1 ? parse_lut_entry(b_d, p0, le, fd) : (
              rd64(b_d, 656) == 1 ? (
                let p1 = skip_ws(b_d, id_e, le) in
                (p1 < le && gb(b_d, 8192 + p1) == 61) ? (
                  let n_start = skip_ws(b_d, p1 + 1, le) in
                  let code = scan_int(b_d, n_start, le) in
                  code == 0 ? b_wr64(b_d, 24, 12) : (
                    let cnt = rd64(b_d, 664) in
                    let mn = cnt == 0 ? code : (code < rd64(b_d, 672) ? code : rd64(b_d, 672)) in
                    let mx = cnt == 0 ? code : (code > rd64(b_d, 680) ? code : rd64(b_d, 680)) in
                    let e_off = rd64(b_d, 688) in
                    let e_len = rd64(b_d, 696) in
                    let b1 = sq(b_d, wr64(b_d, 664, cnt + 1) + wr64(b_d, 672, mn) + wr64(b_d, 680, mx)) in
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
                  let en_off = rd64(b_d, 616) in
                  let en_len = rd64(b_d, 624) in
                  let b1 = b_wr64(b_d, 608, rd64(b_d, 608) + 1) in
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
  let cur = rd64(b, 816) in
  let lim = rd64(b, 824) in
  (rd64(b, 24) != 0 || cur >= lim) ? b : (
    let p0 = skip_ws(b, cur, lim) in
    p0 >= lim ? b_wr64(b, 816, lim) : (
      let cm = find_byte(b, p0, lim, 44) in
      let ie = cm < 0 ? lim : cm in
      let nx = cm < 0 ? lim : (cm + 1) in
      let b1 = parse_block_item(b, p0, ie, rd64(b, 192)) in
      b_wr64(b1, 816, nx)
    )
  );

effect(mmap, write)
fn maybe_inline_block(b:int, n_e:int, le:int, fd:int) -> int =
  let ob = find_byte(b, n_e, le, 123) in
  ob < 0 ? b : (
    let cb = find_byte(b, ob + 1, le, 125) in
    cb < 0 ? b : (
      let b1 = sq(b, wr64(b, 816, ob + 1) + wr64(b, 824, cb)) in
      let b2 = iterate(parse_inline_item_step, 32, b1) in
      rd64(b2, 24) == 0 ? close_block(b2) : b2
    )
  );

effect(mmap, openat, write, close)
fn parse_line(b:int, ls:int, le:int) -> int =
  let fd = rd64(b, 192) in
  let p0 = skip_ws(b, ls, le) in
  p0 >= le ? b : (
    let c0 = gb(b, 8192 + p0) in
    (c0 == 47 && p0 + 1 < le && gb(b, 8192 + p0 + 1) == 47) ? b : (
      c0 == 125 ? close_block(b) : (
        (rd64(b, 56) == 1 || rd64(b, 64) == 1 || rd64(b, 144) == 1 || rd64(b, 736) == 1 || rd64(b, 704) == 1 || rd64(b, 656) == 1 || rd64(b, 600) == 1) ? parse_block_item(b, p0, le, fd) : (
              let k_end = scan_id(b, p0, le) in
              let klen = k_end - p0 in
              is_kw6(b, p0, klen, 105, 109, 112, 111, 114, 116) == 1 ? parse_import_decl(b, k_end, le, fd) : (
              is_kw3(b, p0, klen, 102, 115, 109) == 1 ? parse_fsm_decl(b, k_end, le, fd) : (
              is_lookup_table(b, p0, klen) == 1 ? (
               let n_s = skip_ws(b, k_end, le) in
               let n_e = scan_id(b, n_s, le) in
               let b0 = check_dup_decl(b, n_s, n_e - n_s) in
               rd64(b0, 24) != 0 ? b0 : (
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
                rd64(b0, 24) != 0 ? b0 : (
                let b1 = sq(b0, wr64(b0, 656, 1) + wr64(b0, 664, 0) + wr64(b0, 672, 0) + wr64(b0, 680, 0) + wr64(b0, 688, n_s) + wr64(b0, 696, n_e - n_s) + wr64(b0, 832, 0)) in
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
                  rd64(b0, 24) != 0 ? b0 : (
                  let b1 = sq(b0, wr64(b0, 600, 1) + wr64(b, 608, 0) + wr64(b, 616, en_s) + wr64(b, 624, en_e - en_s) + wr64(b, 632, ecnt) + wr64(b, 832, 0)) in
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
                rd64(b0, 24) != 0 ? b0 : (
                let b1 = sq(b0, wr64(b0, 56, 1) + wr64(b0, 32, 0) + wr64(b0, 136, 1) + wr64(b0, 40, n_s) + wr64(b0, 48, n_e - n_s) + wr64(b0, 832, 0)) in
                maybe_inline_block(b1, n_e, le, fd))
              ) : (
                is_kw4(b, p0, klen, 101, 110, 117, 109) == 1 ? (
                  let n_s = skip_ws(b, k_end, le) in
                  let n_e = scan_id(b, n_s, le) in
                  let b0 = check_dup_decl(b, n_s, n_e - n_s) in
                  rd64(b0, 24) != 0 ? b0 : (
                  let b1 = sq(b0, wr64(b0, 64, 1) + wr64(b0, 72, 0) + wr64(b0, 96, n_s) + wr64(b0, 104, n_e - n_s) + wr64(b0, 832, 0)) in
                  maybe_inline_block(b1, n_e, le, fd))
                ) : (
                  is_kw7(b, p0, klen, 102, 108, 97, 103, 115, 101, 116) == 1 ? (
                    let n_s = skip_ws(b, k_end, le) in
                    let n_e = scan_id(b, n_s, le) in
                    let b0 = check_dup_decl(b, n_s, n_e - n_s) in
                    rd64(b0, 24) != 0 ? b0 : (
                    let b1 = sq(b0, wr64(b0, 144, 1) + wr64(b0, 152, 0) + wr64(b0, 96, n_s) + wr64(b0, 104, n_e - n_s) + wr64(b0, 832, 0)) in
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
                        rd64(b_d, 24) != 0 ? b_d : (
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
                          rd64(b_d, 24) != 0 ? b_d : (
                            let sz = find_struct_size(b_d, st_s, st_e - st_s) in
                            sz < 0 ? b_wr64(b_d, 24, 5) : (
                              let b1 = b_wr64(b_d, 176, rd64(b_d, 176) + 1) in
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
                            rd64(b_d, 24) != 0 ? b_d : (
                              let b1 = b_wr64(b_d, 184, rd64(b_d, 184) + 1) in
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
  let done = rd64(b, 984) in
  let pos = rd64(b, 976) in
  let le = rd64(b, 968) in
  (done == 1 || pos >= le) ? b : (
    let ch = gb(b, 8192 + pos) in
    (ch == 34 || ch == 32 || ch == 9 || ch == 59 || ch == 10 || ch == 13) ? b_wr64(b, 984, 1) : b_wr64(b, 976, pos + 1)
  );

effect(mmap)
fn imp_copy_dir_step(b:int, i:int) -> int =
  let dlen = rd64(b, 960) in
  i >= dlen ? b : sq(b, sb(b, 2700 + i, gb(b, 4096 + i)));

effect(mmap)
fn imp_copy_rel_step(b:int, i:int) -> int =
  let dlen = rd64(b, 960) in
  let p_s = rd64(b, 992) in
  let plen = rd64(b, 976) in
  i >= plen ? b : sq(b, sb(b, 2700 + dlen + i, gb(b, 8192 + p_s + i)));

effect(mmap)
fn imp_last_slash_step(b:int, i:int) -> int =
  let done = rd64(b, 984) in
  done == 1 ? b : (
    let ch = gb(b, 4096 + i) in
    ch == 0 ? b_wr64(b, 984, 1) : (ch == 47 ? b_wr64(b, 960, i + 1) : b)
  );

effect(mmap, openat, write, close)
fn parse_import_decl(b:int, k_end:int, le:int, fd:int) -> int =
  let s0 = skip_ws(b, k_end, le) in
  let is_q = (s0 < le && gb(b, 8192 + s0) == 34) ? 1 : 0 in
  let p_s = is_q == 1 ? s0 + 1 : s0 in
  let b0 = sq(b, wr64(b, 968, le) + wr64(b, 976, p_s) + wr64(b, 984, 0) + wr64(b, 992, p_s)) in
  let b0a = iterate(imp_scan_step, 240, b0) in
  let p_e = rd64(b0a, 976) in
  let plen = p_e - p_s in
  (plen <= 0 || plen >= 200) ? b_wr64(b0a, 24, 28) : (
    let is_abs = gb(b0a, 8192 + p_s) == 47 ? 1 : 0 in
    let b1 = sq(b0a, wr64(b0a, 960, 0) + wr64(b0a, 976, plen) + wr64(b0a, 984, 0)) in
    let b2 = is_abs == 1 ? b1 : iterate(imp_last_slash_step, 400, b1) in
    let dlen = rd64(b2, 960) in
    let b3 = is_abs == 1 ? b2 : iterate(imp_copy_dir_step, 400, b2) in
    let b4 = iterate(imp_copy_rel_step, 240, b3) in
    let b5 = sq(b4, sb(b4, 2700 + dlen + plen, 0)) in
    sq(b5, sys_write(fd, "// import ok\n", 13))
  );

effect(mmap)
fn idfs_nl_step(b:int, i:int) -> int =
  let done = rd64(b, 104072) in
  let pos = rd64(b, 104056) in
  let lim = rd64(b, 104064) in
  (done == 1 || pos >= lim) ? b : (
    gb(b, pos) == 10 ? b_wr64(b, 104072, 1) : b_wr64(b, 104056, pos + 1)
  );

effect(mmap)
fn idfs_scan_nl(b:int, s:int, lim:int) -> int =
  let b1 = sq(b, wr64(b, 104056, s) + wr64(b, 104064, lim) + wr64(b, 104072, 0)) in
  let b2 = iterate(idfs_nl_step, 512, b1) in
  rd64(b2, 104056);

effect(mmap)
fn idfs_ws_step(b:int, i:int) -> int =
  let done = rd64(b, 104072) in
  let pos = rd64(b, 104056) in
  let lim = rd64(b, 104064) in
  (done == 1 || pos >= lim) ? b : (
    is_ws(gb(b, pos)) == 1 ? b_wr64(b, 104056, pos + 1) : b_wr64(b, 104072, 1)
  );

effect(mmap)
fn idfs_skip_ws(b:int, s:int, lim:int) -> int =
  let b1 = sq(b, wr64(b, 104056, s) + wr64(b, 104064, lim) + wr64(b, 104072, 0)) in
  let b2 = iterate(idfs_ws_step, 128, b1) in
  rd64(b2, 104056);

effect(mmap)
fn idfs_id_step(b:int, i:int) -> int =
  let done = rd64(b, 104072) in
  let pos = rd64(b, 104056) in
  let lim = rd64(b, 104064) in
  (done == 1 || pos >= lim) ? b : (
    is_ident(gb(b, pos)) == 1 ? b_wr64(b, 104056, pos + 1) : b_wr64(b, 104072, 1)
  );

effect(mmap)
fn idfs_scan_id(b:int, s:int, lim:int) -> int =
  let b1 = sq(b, wr64(b, 104056, s) + wr64(b, 104064, lim) + wr64(b, 104072, 0)) in
  let b2 = iterate(idfs_id_step, 128, b1) in
  rd64(b2, 104056);

effect(mmap)
fn idfs_q_step(b:int, i:int) -> int =
  let done = rd64(b, 104072) in
  let pos = rd64(b, 104056) in
  let lim = rd64(b, 104064) in
  (done == 1 || pos >= lim) ? b : (
    let ch = gb(b, pos) in
    (ch == 34 || ch == 32 || ch == 9 || ch == 59 || ch == 10 || ch == 13) ? b_wr64(b, 104072, 1) : b_wr64(b, 104056, pos + 1)
  );

effect(mmap)
fn idfs_copy_z_step(b:int, i:int) -> int =
  let done = rd64(b, 104072) in
  let src = rd64(b, 104144) in
  let dst = rd64(b, 104152) in
  done == 1 ? b : (
    let ch = gb(b, src + i) in
    ch == 0 ? b_wr64(sq(b, sb(b, dst + i, 0)), 104072, 1) : sq(b, sb(b, dst + i, ch))
  );

effect(mmap)
fn idfs_copy_n_step(b:int, i:int) -> int =
  let n = rd64(b, 104080) in
  let src = rd64(b, 104144) in
  let dst = rd64(b, 104152) in
  i >= n ? b : sq(b, sb(b, dst + i, gb(b, src + i)));

effect(mmap)
fn idfs_last_slash_step(b:int, i:int) -> int =
  let done = rd64(b, 104072) in
  let p = rd64(b, 104144) in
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

effect(mmap, openat, read, close)
fn imp_dfs_step(b:int, i:int) -> int =
  let d = rd64(b, 104048) in
  let err = rd64(b, 24) in
  (d < 0 || err != 0) ? b : (
    let st_off = 105000 + d * 64 in
    let pos = rd64(b, st_off) in
    let total = rd64(b, st_off + 8) in
    let buf_off = 120000 + d * 65536 in
    pos >= total ? (
      let ac = rd64(b, 104008) in
      sq(b, wr64(b, 104008, ac > 0 ? ac - 1 : 0) + wr64(b, 104048, d - 1))
    ) : (
      let abs_pos = buf_off + pos in
      let abs_lim = buf_off + total in
      let abs_le = idfs_scan_nl(b, abs_pos, abs_lim) in
      let b_adv = b_wr64(b, st_off, (abs_le - buf_off) + 1) in
      let p0 = idfs_skip_ws(b_adv, abs_pos, abs_le) in
      p0 >= abs_le ? b_adv : (
        let k_end = idfs_scan_id(b_adv, p0, abs_le) in
        let klen = k_end - p0 in
        idfs_kw_is_import(b_adv, p0, klen) == 1 ? (
          let s0 = idfs_skip_ws(b_adv, k_end, abs_le) in
          let is_q = (s0 < abs_le && gb(b_adv, s0) == 34) ? 1 : 0 in
          let p_s = is_q == 1 ? s0 + 1 : s0 in
          let b0 = sq(b_adv, wr64(b_adv, 104056, p_s) + wr64(b_adv, 104064, abs_le) + wr64(b_adv, 104072, 0)) in
          let b0a = iterate(idfs_q_step, 240, b0) in
          let p_e = rd64(b0a, 104056) in
          let plen = p_e - p_s in
          (plen <= 0 || plen >= 200) ? b_wr64(b0a, 24, 28) : (
            d >= 7 ? b_wr64(b0a, 24, 29) : (
              let par_p = 110000 + d * 512 in
              let ch_p = 110000 + (d + 1) * 512 in
              let is_abs = gb(b0a, p_s) == 47 ? 1 : 0 in
              let b1 = sq(b0a, wr64(b0a, 104096, 0) + wr64(b0a, 104144, par_p) + wr64(b0a, 104072, 0)) in
              let b2 = is_abs == 1 ? b1 : iterate(idfs_last_slash_step, 400, b1) in
              let dlen = rd64(b2, 104096) in
              let b3 = is_abs == 1 ? b2 : iterate(idfs_copy_n_step, 400, sq(b2, wr64(b2, 104080, dlen) + wr64(b2, 104144, par_p) + wr64(b2, 104152, ch_p))) in
              let b4 = iterate(idfs_copy_n_step, 240, sq(b3, wr64(b3, 104080, plen) + wr64(b3, 104144, p_s) + wr64(b3, 104152, ch_p + dlen))) in
              let b5 = sq(b4, sb(b4, ch_p + dlen + plen, 0)) in
              let ch_h = imp_hash_z(b5, ch_p) in
              let ac = rd64(b5, 104008) in
              let vc = rd64(b5, 104000) in
              imp_find_h(b5, 101024, ac, ch_h) == 1 ? b_wr64(b5, 24, 29) : (
                imp_find_h(b5, 100000, vc, ch_h) == 1 ? b5 : (
                  let ch_buf = 120000 + (d + 1) * 65536 in
                  let rn = read_nofollow(b5, ch_p, ch_buf, 65535) in
                  rn < 0 ? b_wr64(b5, 24, 28) : (
                    let ch_st = 105000 + (d + 1) * 64 in
                    let b6 = vc < 64 ? sq(b5, wr64(b5, 100000 + vc * 8, ch_h) + wr64(b5, 104000, vc + 1)) : b5 in
                    let b7 = ac < 64 ? sq(b6, wr64(b6, 101024 + ac * 8, ch_h) + wr64(b6, 104008, ac + 1)) : b6 in
                    sq(b7, wr64(b7, ch_st, 0) + wr64(b7, ch_st + 8, rn) + wr64(b7, ch_st + 16, ch_h) + wr64(b7, 104048, d + 1))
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
  let b1 = sq(b, wr64(b, 104000, 0) + wr64(b, 104008, 0) + wr64(b, 104016, 0) + wr64(b, 104048, 0) + wr64(b, 104072, 0)) in
  let b2 = iterate(idfs_copy_z_step, 400, sq(b1, wr64(b1, 104144, 4096) + wr64(b1, 104152, 110000))) in
  let rn0 = read_nofollow(b2, 110000, 120000, 65535) in
  rn0 < 0 ? b_wr64(b2, 24, 28) : (
    let rh = imp_hash_z(b2, 110000) in
    let b3 = sq(b2, wr64(b2, 100000, rh) + wr64(b2, 104000, 1) + wr64(b2, 101024, rh) + wr64(b2, 104008, 1) + wr64(b2, 105000, 0) + wr64(b2, 105008, rn0) + wr64(b2, 105016, rh)) in
    iterate(imp_dfs_step, 512, b3)
  );

effect(mmap, openat, write, close)
fn lower_line_step(b:int, i:int) -> int =
  let p = rd64(b, 112) in
  let total = rd64(b, 120) in
  let err = rd64(b, 24) in
  (p >= total || err != 0) ? b : (
    let le = scan_nl(b, p, total) in
    let b1 = parse_line(b, p, le) in
    let b2 = b_wr64(b1, 112, le + 1) in
    rd64(b2, 24) == 0 ? b_wr64(b2, 776, rd64(b2, 776) + 1) : b2
  );

effect(mmap, openat, read, write, close)
fn cmd_lower(b:int, jmode:int) -> int =
  let n = read_nofollow(b, 4096, 8192, 65536) in
  n < 0 ? sq(3, sys_write(1, "ERR: cannot read input\n", 23)) : (
    let fd = sys_openat(-100, b + 4608, 577, 420) in
    fd < 0 ? sq(4, sys_write(1, "ERR: cannot open output\n", 24)) : (
      let _z = wr64(b, 24, 0) + wr64(b, 56, 0) + wr64(b, 64, 0) +
               wr64(b, 112, 0) + wr64(b, 120, n) + wr64(b, 128, 0) +
               wr64(b, 136, 1) + wr64(b, 144, 0) + wr64(b, 152, 0) +
               wr64(b, 160, 0) + wr64(b, 176, 0) + wr64(b, 184, 0) +
               wr64(b, 192, fd) + wr64(b, 600, 0) + wr64(b, 608, 0) + wr64(b, 632, 0) + wr64(b, 656, 0) + wr64(b, 664, 0) + wr64(b, 704, 0) + wr64(b, 712, 0) + wr64(b, 736, 0) + wr64(b, 744, 0) + wr64(b, 752, 0) + wr64(b, 776, 1) + wr64(b, 832, 0) + wr64(b, 928, 0) in
      let _hdr = _z != 999999999 ? sys_write(fd, "// Generated by gs_surface_lower (zero-libc, aligned, nested, array, flagset, enum, match, const, result_err, for_range, lookup_table, fsm)\n", 140) : 0 in
      let b0d = run_imp_dfs(sq(b, _hdr), n) in
      let b1 = rd64(b0d, 24) != 0 ? b0d : iterate(lower_line_step, 2048, b0d) in
      let unclosed = (rd64(b1, 56) != 0 || rd64(b1, 64) != 0 || rd64(b1, 144) != 0 || rd64(b1, 600) != 0 || rd64(b1, 656) != 0 || rd64(b1, 704) != 0 || rd64(b1, 736) != 0) ? 1 : 0 in
      let trunc = rd64(b1, 112) < rd64(b1, 120) ? 1 : 0 in
      let err = rd64(b1, 24) != 0 ? rd64(b1, 24) : (unclosed == 1 ? 20 : (trunc == 1 ? 27 : 0)) in
      let _c = sys_close(fd) in
      _c >= 0 ? (err == 0 ? (
        jmode == 1 ? (
          let bj0 = sq(b1, sys_write(1, "{\"ok\":true,\"code\":0,\"line\":0,\"bytes\":", 37)) in
          let bj1 = emit_int_fd(bj0, 1, rd64(bj0, 120)) in
          let bj2 = sq(bj1, sys_write(1, ",\"lines\":", 9)) in
          let bj3 = emit_int_fd(bj2, 1, rd64(bj2, 776)) in
          let bj4 = sq(bj3, sys_write(1, ",\"decls\":", 9)) in
          let bj5 = emit_int_fd(bj4, 1, rd64(bj4, 928)) in
          let bj6 = sq(bj5, sys_write(1, "}\n", 2)) in
          (bj6 & 0)
        ) : sq(0, sys_write(1, "SURFACE_LOWER=PASS\n", 19))
      ) : (
        jmode == 1 ? (
          let bj0 = sq(b1, sys_write(1, "{\"ok\":false,\"code\":", 19)) in
          let bj1 = emit_int_fd(bj0, 1, err) in
          let bj2 = sq(bj1, sys_write(1, ",\"line\":", 8)) in
          let bj3 = emit_int_fd(bj2, 1, rd64(bj2, 776)) in
          let bj3b = sq(bj3, sys_write(1, ",\"bytes\":", 9)) in
          let bj3c = emit_int_fd(bj3b, 1, rd64(bj3b, 120)) in
          let bj3d = sq(bj3c, sys_write(1, ",\"lines\":", 9)) in
          let bj3e = emit_int_fd(bj3d, 1, rd64(bj3d, 776)) in
          let bj3f = sq(bj3e, sys_write(1, ",\"decls\":", 9)) in
          let bj3g = emit_int_fd(bj3f, 1, rd64(bj3f, 928)) in
          let bj4 = sq(bj3g, sys_write(1, ",\"error\":\"", 10)) in
          let bj5 = err == 21 ? sq(bj4, sys_write(1, "duplicate field/variant", 23)) : (
            err == 22 ? sq(bj4, sys_write(1, "duplicate fsm transition", 24)) : (
              err == 23 ? sq(bj4, sys_write(1, "invalid array count or syntax", 29)) : (
                err == 24 ? sq(bj4, sys_write(1, "invalid view syntax, expected on", 32)) : (
                  err == 25 ? sq(bj4, sys_write(1, "invalid while_bounded bound/step", 32)) : (
                    err == 26 ? sq(bj4, sys_write(1, "duplicate declaration name", 26)) : (
                      err == 27 ? sq(bj4, sys_write(1, "input line limit exceeded", 25)) : (
                      err == 28 ? sq(bj4, sys_write(1, "missing imported file", 21)) : (
                      err == 29 ? sq(bj4, sys_write(1, "cyclic import", 13)) : (
                        sq(bj4, sys_write(1, "surface error", 13))
                      )))
                    )
                  )
                )
              )
            )
          ) in
          let bj6 = sq(bj5, sys_write(1, "\"}\n", 3)) in
          (10 + err) + (bj6 & 0)
        ) : (
          let _e0 = sys_write(1, "ERR line ", 9) in
          let b2 = emit_int_fd(sq(b1, _e0), 1, rd64(b1, 776)) in
          let b3 = err == 21 ? sq(b2, sys_write(1, ": duplicate field/variant (code=21)\n", 36)) : (
            err == 22 ? sq(b2, sys_write(1, ": duplicate fsm transition (code=22)\n", 37)) : (
              err == 23 ? sq(b2, sys_write(1, ": invalid array count or syntax (code=23)\n", 42)) : (
                err == 24 ? sq(b2, sys_write(1, ": invalid view syntax, expected 'on' (code=24)\n", 47)) : (
                  err == 25 ? sq(b2, sys_write(1, ": invalid while_bounded bound/step (code=25)\n", 45)) : (
                    err == 26 ? sq(b2, sys_write(1, ": duplicate declaration name (code=26)\n", 39)) : (
                      err == 27 ? sq(b2, sys_write(1, ": input line limit exceeded (code=27)\n", 38)) : (
                      err == 28 ? sq(b2, sys_write(1, ": missing imported file (code=28)\n", 35)) : (
                      err == 29 ? sq(b2, sys_write(1, ": cyclic import (code=29)\n", 26)) : (
                        let _e1 = sys_write(1, ": surface error code=", 21) in
                        let b2a = emit_int_fd(sq(b2, _e1), 1, err) in
                        sq(b2a, sys_write(1, "\n", 1))
                      )))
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
      argc < 4 ? sys_exit(sq(2, sys_write(1, "USAGE: gs_surface_lower lower <in.gss> <out.gs>\n", 48))) : (
        let b2 = copy_argv_z(b1, 2, 4096, 480) in
        let b3 = copy_argv_z(b2, 3, 4608, 480) in
        let b4 = argc >= 5 ? copy_argv_z(b3, 4, 2600, 16) : b3 in
        let jmode = (argc >= 5 && gb(b4, 2600) == 45 && gb(b4, 2601) == 45 && gb(b4, 2602) == 106 && gb(b4, 2603) == 115 && gb(b4, 2604) == 111 && gb(b4, 2605) == 110 && gb(b4, 2606) == 0) ? 1 : 0 in
        sys_exit(cmd_lower(b4, jmode))
      )
    )
  );
