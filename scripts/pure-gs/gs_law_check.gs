import "std/slice.gs"

/// W22 gs law check c430fb rd u32 (b, off) -> int.
fn w22_gs_law_check_c430fb_rd_u32(b:int, off:int) -> int =
  buf_byte(b, off) + buf_byte(b, off + 1) * 256 + buf_byte(b, off + 2) * 65536 + buf_byte(b, off + 3) * 16777216;

/// W22 gs law check c430fb wr u32 (b, off, v) -> int.
fn w22_gs_law_check_c430fb_wr_u32(b:int, off:int, v:int) -> int =
  let w0 = buf_set_byte(b, off, v & 255) in
  let w1 = buf_set_byte(b, off + 1, (v >> 8) & 255) in
  let w2 = buf_set_byte(b, off + 2, (v >> 16) & 255) in
  let w3 = buf_set_byte(b, off + 3, (v >> 24) & 255) in
  w0 + w1 + w2 + w3;

/// W22 gs law check c430fb wr u64 (b, off, v) -> int.
fn w22_gs_law_check_c430fb_wr_u64(b:int, off:int, v:int) -> int =
  let w0 = w22_gs_law_check_c430fb_wr_u32(b, off, v & 4294967295) in
  let w1 = w22_gs_law_check_c430fb_wr_u32(b, off + 4, (v >> 32) & 4294967295) in
  w0 + w1;

/// W22 gs law check c430fb rd u64 (b, off) -> int.
fn w22_gs_law_check_c430fb_rd_u64(b:int, off:int) -> int =
  w22_gs_law_check_c430fb_rd_u32(b, off) + (w22_gs_law_check_c430fb_rd_u32(b, off + 4) << 32);

/// W29 law check is ws (c) -> int.
fn w29_law_check_is_ws(c:int) -> int =
  (c == 32 || c == 9 || c == 13 || c == 10) ? 1 : 0;

/// W29 law check is digit (c) -> int.
fn w29_law_check_is_digit(c:int) -> int =
  (c >= 48 && c <= 57) ? 1 : 0;

/// W29 law check is alpha (c) -> int.
fn w29_law_check_is_alpha(c:int) -> int =
  ((c >= 65 && c <= 90) || (c >= 97 && c <= 122) || c == 95) ? 1 : 0;

/// W22 gs law check c430fb is alnum (c) -> int.
fn w22_gs_law_check_c430fb_is_alnum(c:int) -> int =
  (w29_law_check_is_alpha(c) == 1 || w29_law_check_is_digit(c) == 1) ? 1 : 0;

/// Check whether node char (c) -> int.
fn is_node_char(c:int) -> int =
  (w22_gs_law_check_c430fb_is_alnum(c) == 1 || c == 46 || c == 47 || c == 45) ? 1 : 0;

/// Check whether tok stop (c) -> int.
fn is_tok_stop(c:int) -> int =
  (w29_law_check_is_ws(c) == 1 || c == 40 || c == 41 || c == 61 || c == 33 || c == 60 || c == 62 || c == 124 || c == 38) ? 1 : 0;

/// Copy mem step (acc, i, st) -> int.
fn copy_mem_step(acc:int, i:int, st:int) -> int =
  let dst = w22_gs_law_check_c430fb_rd_u64(st, 240) in
  let src = w22_gs_law_check_c430fb_rd_u64(st, 248) in
  let w = buf_set_byte(dst, i, buf_byte(src, i)) in
  acc + w * 0 + 1;

/// W22 gs law check c430fb copy mem (st, dst, src, n) -> int.
fn w22_gs_law_check_c430fb_copy_mem(st:int, dst:int, src:int, n:int) -> int =
  n <= 0 ? 0 :
  let u0 = w22_gs_law_check_c430fb_wr_u64(st, 240, dst) in
  let u1 = w22_gs_law_check_c430fb_wr_u64(st, 248, src) in
  iterate(copy_mem_step, n + (u0 + u1) * 0, 0, st);

/// Intern str (st, src, n) -> int.
fn intern_str(st:int, src:int, n:int) -> int =
  let pos = w22_gs_law_check_c430fb_rd_u64(st, 96) in
  let u0 = w22_gs_law_check_c430fb_copy_mem(st, st + pos, src, n) in
  let u1 = w22_gs_law_check_c430fb_wr_u64(st, 96, pos + n) in
  pos + (u0 + u1) * 0;

/// Compare bytes step (acc, i, st) -> int.
fn cmp_bytes_step(acc:int, i:int, st:int) -> int =
  acc != 0 ? acc :
  let a = w22_gs_law_check_c430fb_rd_u64(st, 240) in
  let b = w22_gs_law_check_c430fb_rd_u64(st, 248) in
  let ca = buf_byte(a, i) in
  let cb = buf_byte(b, i) in
  ca < cb ? 1 : ca > cb ? 2 : 0;

/// Compare bytes (st, a, alen, b, blen) -> int.
fn cmp_bytes(st:int, a:int, alen:int, b:int, blen:int) -> int =
  let m = alen < blen ? alen : blen in
  let u0 = w22_gs_law_check_c430fb_wr_u64(st, 240, a) in
  let u1 = w22_gs_law_check_c430fb_wr_u64(st, 248, b) in
  let r = m <= 0 ? 0 : iterate(cmp_bytes_step, m + (u0 + u1) * 0, 0, st) in
  r == 1 ? (0 - 1) :
  r == 2 ? 1 :
  alen < blen ? (0 - 1) :
  alen > blen ? 1 : 0;

/// Compare equality for bytes (st, a, alen, b, blen) -> int.
fn eq_bytes(st:int, a:int, alen:int, b:int, blen:int) -> int =
  alen != blen ? 0 :
  cmp_bytes(st, a, alen, b, blen) == 0 ? 1 : 0;

/// Vput byte (st, c) -> int.
fn vput_byte(st:int, c:int) -> int =
  let vp = w22_gs_law_check_c430fb_rd_u64(st, 104) in
  let w = buf_set_byte(st, vp, c) in
  let u = w22_gs_law_check_c430fb_wr_u64(st, 104, vp + 1) in
  w * 0 + u * 0;

/// Vput mem step (acc, i, st) -> int.
fn vput_mem_step(acc:int, i:int, st:int) -> int =
  let src = w22_gs_law_check_c430fb_rd_u64(st, 240) in
  let u = vput_byte(st, buf_byte(src, i)) in
  acc + u * 0 + 1;

/// Vput mem (st, src, n) -> int.
fn vput_mem(st:int, src:int, n:int) -> int =
  n <= 0 ? 0 :
  let u = w22_gs_law_check_c430fb_wr_u64(st, 240, src) in
  iterate(vput_mem_step, n + u * 0, 0, st);

/// Vput i64 step (acc, i, st) -> int.
fn vput_i64_step(acc:int, i:int, st:int) -> int =
  let v = w22_gs_law_check_c430fb_rd_u64(st, 240) in
  v == 0 ? acc :
  let d = v % 10 in
  let w = buf_set_byte(st, 224 + (acc & 31), 48 + d) in
  let u = w22_gs_law_check_c430fb_wr_u64(st, 240, v / 10) in
  (acc + 1) + (w + u) * 0;

/// Vput i64 rev step (acc, i, st) -> int.
fn vput_i64_rev_step(acc:int, i:int, st:int) -> int =
  let cnt = w22_gs_law_check_c430fb_rd_u64(st, 248) in
  let u = vput_byte(st, buf_byte(st, 224 + (cnt - 1 - i))) in
  acc + u * 0 + 1;

/// Vput i64 (st, val) -> int.
fn vput_i64(st:int, val:int) -> int =
  val == 0 ? vput_byte(st, 48) :
  let neg = val < 0 ? 1 : 0 in
  let u0 = neg == 1 ? vput_byte(st, 45) : 0 in
  let mag = neg == 1 ? (0 - val) : val in
  let u1 = w22_gs_law_check_c430fb_wr_u64(st, 240, mag) in
  let cnt = iterate(vput_i64_step, 24 + (u0 + u1) * 0, 0, st) in
  let u2 = w22_gs_law_check_c430fb_wr_u64(st, 248, cnt) in
  iterate(vput_i64_rev_step, cnt + u2 * 0, 0, st);

/// Vbegin (st) -> int.
fn vbegin(st:int) -> int =
  w22_gs_law_check_c430fb_rd_u64(st, 104);

/// Vcommit (st, start_pos) -> int.
fn vcommit(st:int, start_pos:int) -> int =
  let nv = w22_gs_law_check_c430fb_rd_u64(st, 88) in
  let end_pos = w22_gs_law_check_c430fb_rd_u64(st, 104) in
  let base = st + 483328 + nv * 16 in
  let u0 = w22_gs_law_check_c430fb_wr_u64(base, 0, start_pos) in
  let u1 = w22_gs_law_check_c430fb_wr_u64(base, 8, end_pos - start_pos) in
  let u2 = w22_gs_law_check_c430fb_wr_u64(st, 88, nv + 1) in
  u0 + u1 + u2;

/// Vput viol hdr (st) -> int.
fn vput_viol_hdr(st:int) -> int =
  let u0 = vput_byte(st, 86) in
  let u1 = vput_byte(st, 73) in
  let u2 = vput_byte(st, 79) in
  let u3 = vput_byte(st, 76) in
  let u4 = vput_byte(st, 65) in
  let u5 = vput_byte(st, 84) in
  let u6 = vput_byte(st, 73) in
  let u7 = vput_byte(st, 79) in
  let u8 = vput_byte(st, 78) in
  let u9 = vput_byte(st, 32) in
  u0 + u1 + u2 + u3 + u4 + u5 + u6 + u7 + u8 + u9;

/// Vput tag enum (st) -> int.
fn vput_tag_enum(st:int) -> int =
  vput_viol_hdr(st) + vput_byte(st, 101) + vput_byte(st, 110) + vput_byte(st, 117) + vput_byte(st, 109) + vput_byte(st, 58);

/// Vput tag law (st) -> int.
fn vput_tag_law(st:int) -> int =
  vput_viol_hdr(st) + vput_byte(st, 108) + vput_byte(st, 97) + vput_byte(st, 119) + vput_byte(st, 58);

/// Vput tag topo (st) -> int.
fn vput_tag_topo(st:int) -> int =
  vput_viol_hdr(st) + vput_byte(st, 116) + vput_byte(st, 111) + vput_byte(st, 112) + vput_byte(st, 111) + vput_byte(st, 108) + vput_byte(st, 111) + vput_byte(st, 103) + vput_byte(st, 121) + vput_byte(st, 58);

/// Vput tag parse (st) -> int.
fn vput_tag_parse(st:int) -> int =
  vput_viol_hdr(st) + vput_byte(st, 112) + vput_byte(st, 97) + vput_byte(st, 114) + vput_byte(st, 115) + vput_byte(st, 101);

/// Vput file loc (st, foff, flen, lineno) -> int.
fn vput_file_loc(st:int, foff:int, flen:int, lineno:int) -> int =
  let u0 = vput_byte(st, 32) + vput_byte(st, 102) + vput_byte(st, 105) + vput_byte(st, 108) + vput_byte(st, 101) + vput_byte(st, 61) in
  let u1 = vput_mem(st, st + foff, flen) in
  let u2 = vput_byte(st, 58) in
  let u3 = vput_i64(st, lineno) in
  u0 + u1 + u2 + u3;

/// Vput reason eq (st) -> int.
fn vput_reason_eq(st:int) -> int =
  vput_byte(st, 32) + vput_byte(st, 114) + vput_byte(st, 101) + vput_byte(st, 97) + vput_byte(st, 115) + vput_byte(st, 111) + vput_byte(st, 110) + vput_byte(st, 61);

/// Add viol enum dup (st, ename_off, ename_len, vname_off, ...) -> int.
fn add_viol_enum_dup(st:int, ename_off:int, ename_len:int, vname_off:int, vname_len:int, vval:int) -> int =
  let s = vbegin(st) in
  let u0 = vput_tag_enum(st) in
  let u1 = vput_mem(st, st + ename_off, ename_len) in
  let u2 = vput_file_loc(st, w22_gs_law_check_c430fb_rd_u64(st, 152), w22_gs_law_check_c430fb_rd_u64(st, 160), w22_gs_law_check_c430fb_rd_u64(st, 168)) in
  let u3 = vput_reason_eq(st) + vput_byte(st, 100) + vput_byte(st, 117) + vput_byte(st, 112) + vput_byte(st, 108) + vput_byte(st, 105) + vput_byte(st, 99) + vput_byte(st, 97) + vput_byte(st, 116) + vput_byte(st, 101) + vput_byte(st, 40) in
  let u4 = vput_mem(st, st + vname_off, vname_len) + vput_byte(st, 61) + vput_i64(st, vval) + vput_byte(st, 41) in
  vcommit(st, s + (u0 + u1 + u2 + u3 + u4) * 0);

/// Add viol enum bad (st, ename_off, ename_len, item_off, item_len) -> int.
fn add_viol_enum_bad(st:int, ename_off:int, ename_len:int, item_off:int, item_len:int) -> int =
  let s = vbegin(st) in
  let u0 = vput_tag_enum(st) in
  let u1 = vput_mem(st, st + ename_off, ename_len) in
  let u2 = vput_file_loc(st, w22_gs_law_check_c430fb_rd_u64(st, 152), w22_gs_law_check_c430fb_rd_u64(st, 160), w22_gs_law_check_c430fb_rd_u64(st, 168)) in
  let u3 = vput_reason_eq(st) + vput_byte(st, 98) + vput_byte(st, 97) + vput_byte(st, 100) + vput_byte(st, 95) + vput_byte(st, 118) + vput_byte(st, 97) + vput_byte(st, 114) + vput_byte(st, 105) + vput_byte(st, 97) + vput_byte(st, 110) + vput_byte(st, 116) + vput_byte(st, 40) in
  let u4 = vput_mem(st, st + item_off, item_len) + vput_byte(st, 41) in
  vcommit(st, s + (u0 + u1 + u2 + u3 + u4) * 0);

/// Add viol parse (st, line_ptr, line_len) -> int.
fn add_viol_parse(st:int, line_ptr:int, line_len:int) -> int =
  let s = vbegin(st) in
  let u0 = vput_tag_parse(st) in
  let u1 = vput_file_loc(st, w22_gs_law_check_c430fb_rd_u64(st, 152), w22_gs_law_check_c430fb_rd_u64(st, 160), w22_gs_law_check_c430fb_rd_u64(st, 168)) in
  let u2 = vput_reason_eq(st) + vput_byte(st, 117) + vput_byte(st, 110) + vput_byte(st, 107) + vput_byte(st, 110) + vput_byte(st, 111) + vput_byte(st, 119) + vput_byte(st, 110) + vput_byte(st, 95) + vput_byte(st, 100) + vput_byte(st, 105) + vput_byte(st, 114) + vput_byte(st, 101) + vput_byte(st, 99) + vput_byte(st, 116) + vput_byte(st, 105) + vput_byte(st, 118) + vput_byte(st, 101) + vput_byte(st, 40) in
  let u3 = vput_mem(st, line_ptr, line_len) + vput_byte(st, 41) in
  vcommit(st, s + (u0 + u1 + u2 + u3) * 0);

/// Trim left step (acc, i, ctx) -> int.
fn trim_left_step(acc:int, i:int, ctx:int) -> int =
  (acc & 1) == 1 ? acc :
  w29_law_check_is_ws(buf_byte(ctx, i)) == 1 ? (acc + 2) : (acc + 1);

/// Trim left (p, n) -> int.
fn trim_left(p:int, n:int) -> int =
  n <= 0 ? 0 : iterate(trim_left_step, n, 0, p) / 2;

/// Trim right step (acc, i, ctx) -> int.
fn trim_right_step(acc:int, i:int, ctx:int) -> int =
  (acc & 1) == 1 ? acc :
  let len = (acc >> 1) in
  len <= 0 ? (acc + 1) :
  w29_law_check_is_ws(buf_byte(ctx, len - 1)) == 1 ? (((len - 1) << 1)) : (acc + 1);

/// Trim right (p, n) -> int.
fn trim_right(p:int, n:int) -> int =
  n <= 0 ? 0 : iterate(trim_right_step, n, n << 1, p) >> 1;

/// W22 gs law check c430fb find char step (acc, i, st) -> int.
fn w22_gs_law_check_c430fb_find_char_step(acc:int, i:int, st:int) -> int =
  acc != 0 ? acc :
  let p = w22_gs_law_check_c430fb_rd_u64(st, 240) in
  let ch = w22_gs_law_check_c430fb_rd_u64(st, 248) in
  buf_byte(p, i) == ch ? (i + 1) : 0;

/// W22 gs law check c430fb find char (st, p, n, ch) -> int.
fn w22_gs_law_check_c430fb_find_char(st:int, p:int, n:int, ch:int) -> int =
  n <= 0 ? (0 - 1) :
  let u0 = w22_gs_law_check_c430fb_wr_u64(st, 240, p) in
  let u1 = w22_gs_law_check_c430fb_wr_u64(st, 248, ch) in
  iterate(w22_gs_law_check_c430fb_find_char_step, n + (u0 + u1) * 0, 0, st) - 1;

/// Find strip comment step (acc, i, p) -> int.
fn find_strip_comment_step(acc:int, i:int, p:int) -> int =
  acc != 0 ? acc :
  let c = buf_byte(p, i) in
  c == 35 ? (i + 1) :
  (c == 47 && buf_byte(p, i + 1) == 47) ? (i + 1) : 0;

/// Strip comment len (p, n) -> int.
fn strip_comment_len(p:int, n:int) -> int =
  n <= 0 ? 0 :
  let r = iterate(find_strip_comment_step, n, 0, p) in
  r == 0 ? n : (r - 1);

/// W22 gs law check c430fb parse int step (acc, i, st) -> int.
fn w22_gs_law_check_c430fb_parse_int_step(acc:int, i:int, st:int) -> int =
  (acc & 1) == 1 ? acc :
  let p = w22_gs_law_check_c430fb_rd_u64(st, 240) in
  let c = buf_byte(p, i) in
  w29_law_check_is_digit(c) == 0 ? 1 :
  ((acc >> 1) * 10 + (c - 48)) << 1;

/// Try parse int (st, p, n) -> int.
fn try_parse_int(st:int, p:int, n:int) -> int =
  n <= 0 ? 0 :
  let neg = buf_byte(p, 0) == 45 ? 1 : 0 in
  let start = neg in
  let dlen = n - start in
  dlen <= 0 ? 0 :
  let u0 = w22_gs_law_check_c430fb_wr_u64(st, 240, p + start) in
  let r = iterate(w22_gs_law_check_c430fb_parse_int_step, dlen + u0 * 0, 0, st) in
  (r & 1) == 1 ? 0 :
  let mag = r >> 1 in
  let u1 = w22_gs_law_check_c430fb_wr_u64(st, 216, neg == 1 ? (0 - mag) : mag) in
  1 + u1 * 0;

/// Starts with step (acc, i, st) -> int.
fn starts_with_step(acc:int, i:int, st:int) -> int =
  acc != 0 ? acc :
  let a = w22_gs_law_check_c430fb_rd_u64(st, 240) in
  let b = w22_gs_law_check_c430fb_rd_u64(st, 248) in
  buf_byte(a, i) != buf_byte(b, i) ? 1 : 0;

/// Match enum kw (p, n) -> int.
fn match_enum_kw(p:int, n:int) -> int =
  (n >= 5 && buf_byte(p, 0) == 101 && buf_byte(p, 1) == 110 && buf_byte(p, 2) == 117 && buf_byte(p, 3) == 109 && w29_law_check_is_ws(buf_byte(p, 4)) == 1) ? 1 : 0;

/// Match law kw (p, n) -> int.
fn match_law_kw(p:int, n:int) -> int =
  (n >= 4 && buf_byte(p, 0) == 108 && buf_byte(p, 1) == 97 && buf_byte(p, 2) == 119 && w29_law_check_is_ws(buf_byte(p, 3)) == 1) ? 1 : 0;

/// Match witness kw (p, n) -> int.
fn match_witness_kw(p:int, n:int) -> int =
  (n >= 8 && buf_byte(p, 0) == 119 && buf_byte(p, 1) == 105 && buf_byte(p, 2) == 116 && buf_byte(p, 3) == 110 && buf_byte(p, 4) == 101 && buf_byte(p, 5) == 115 && buf_byte(p, 6) == 115 && w29_law_check_is_ws(buf_byte(p, 7)) == 1) ? 1 : 0;

/// Match edge kw (p, n) -> int.
fn match_edge_kw(p:int, n:int) -> int =
  (n >= 5 && buf_byte(p, 0) == 101 && buf_byte(p, 1) == 100 && buf_byte(p, 2) == 103 && buf_byte(p, 3) == 101 && w29_law_check_is_ws(buf_byte(p, 4)) == 1) ? 1 : 0;

/// Match topo kw (p, n) -> int.
fn match_topo_kw(p:int, n:int) -> int =
  (n >= 9 && buf_byte(p, 0) == 116 && buf_byte(p, 1) == 111 && buf_byte(p, 2) == 112 && buf_byte(p, 3) == 111 && buf_byte(p, 4) == 108 && buf_byte(p, 5) == 111 && buf_byte(p, 6) == 103 && buf_byte(p, 7) == 121 && w29_law_check_is_ws(buf_byte(p, 8)) == 1) ? 9 :
  (n >= 12 && buf_byte(p, 0) == 102 && buf_byte(p, 1) == 111 && buf_byte(p, 2) == 114 && buf_byte(p, 3) == 98 && buf_byte(p, 4) == 105 && buf_byte(p, 5) == 100 && buf_byte(p, 6) == 95 && buf_byte(p, 7) == 101 && buf_byte(p, 8) == 100 && buf_byte(p, 9) == 103 && buf_byte(p, 10) == 101 && w29_law_check_is_ws(buf_byte(p, 11)) == 1) ? 12 : 0;

/// Match when kw (p, n) -> int.
fn match_when_kw(p:int, n:int) -> int =
  (n >= 5 && buf_byte(p, 0) == 119 && buf_byte(p, 1) == 104 && buf_byte(p, 2) == 101 && buf_byte(p, 3) == 110 && buf_byte(p, 4) == 32) ? 1 : 0;

/// Match must kw (p, n) -> int.
fn match_must_kw(p:int, n:int) -> int =
  (n >= 5 && buf_byte(p, 0) == 109 && buf_byte(p, 1) == 117 && buf_byte(p, 2) == 115 && buf_byte(p, 3) == 116 && buf_byte(p, 4) == 32) ? 1 : 0;

/// Match forbid kw (p, n) -> int.
fn match_forbid_kw(p:int, n:int) -> int =
  (n >= 7 && buf_byte(p, 0) == 102 && buf_byte(p, 1) == 111 && buf_byte(p, 2) == 114 && buf_byte(p, 3) == 98 && buf_byte(p, 4) == 105 && buf_byte(p, 5) == 100 && buf_byte(p, 6) == 32) ? 1 : 0;

/// Check whether true word (p, n) -> int.
fn is_true_word(p:int, n:int) -> int =
  (n == 4 && buf_byte(p, 0) == 116 && buf_byte(p, 1) == 114 && buf_byte(p, 2) == 117 && buf_byte(p, 3) == 101) ? 1 : 0;

/// Check whether false word (p, n) -> int.
fn is_false_word(p:int, n:int) -> int =
  (n == 5 && buf_byte(p, 0) == 102 && buf_byte(p, 1) == 97 && buf_byte(p, 2) == 108 && buf_byte(p, 3) == 115 && buf_byte(p, 4) == 101) ? 1 : 0;

/// Check whether pass word (p, n) -> int.
fn is_pass_word(p:int, n:int) -> int =
  (n == 4 && buf_byte(p, 0) == 112 && buf_byte(p, 1) == 97 && buf_byte(p, 2) == 115 && buf_byte(p, 3) == 115) ? 1 :
  (n == 2 && buf_byte(p, 0) == 111 && buf_byte(p, 1) == 107) ? 1 :
  is_true_word(p, n);

/// Check whether fail word (p, n) -> int.
fn is_fail_word(p:int, n:int) -> int =
  (n == 4 && buf_byte(p, 0) == 102 && buf_byte(p, 1) == 97 && buf_byte(p, 2) == 105 && buf_byte(p, 3) == 108) ? 1 :
  (n == 9 && buf_byte(p, 0) == 118 && buf_byte(p, 1) == 105 && buf_byte(p, 2) == 111 && buf_byte(p, 3) == 108 && buf_byte(p, 4) == 97 && buf_byte(p, 5) == 116 && buf_byte(p, 6) == 105 && buf_byte(p, 7) == 111 && buf_byte(p, 8) == 110) ? 1 :
  is_false_word(p, n);

/// W22 gs law check c430fb find enum step (acc, i, st) -> int.
fn w22_gs_law_check_c430fb_find_enum_step(acc:int, i:int, st:int) -> int =
  acc != 0 ? acc :
  let base = st + 90112 + i * 32 in
  let off = w22_gs_law_check_c430fb_rd_u64(base, 0) in
  let len = w22_gs_law_check_c430fb_rd_u64(base, 8) in
  let qptr = w22_gs_law_check_c430fb_rd_u64(st, 232) in
  let qlen = w22_gs_law_check_c430fb_rd_u64(st, 232 - 8) in
  eq_bytes(st, st + off, len, qptr, qlen) == 1 ? (i + 1) : 0;

/// Lookup enum (st, p, n) -> int.
fn lookup_enum(st:int, p:int, n:int) -> int =
  let ne = w22_gs_law_check_c430fb_rd_u64(st, 48) in
  ne <= 0 ? (0 - 1) :
  let u0 = w22_gs_law_check_c430fb_wr_u64(st, 224, n) in
  let u1 = w22_gs_law_check_c430fb_wr_u64(st, 232, p) in
  iterate(w22_gs_law_check_c430fb_find_enum_step, ne + (u0 + u1) * 0, 0, st) - 1;

/// W22 gs law check c430fb scan ident step (acc, i, p) -> int.
fn w22_gs_law_check_c430fb_scan_ident_step(acc:int, i:int, p:int) -> int =
  (acc & 1) == 1 ? acc :
  w22_gs_law_check_c430fb_is_alnum(buf_byte(p, i)) == 1 ? (acc + 2) : (acc + 1);

/// Scan ident (p, n) -> int.
fn scan_ident(p:int, n:int) -> int =
  n <= 0 ? 0 :
  w29_law_check_is_alpha(buf_byte(p, 0)) == 0 ? 0 :
  iterate(w22_gs_law_check_c430fb_scan_ident_step, n, 0, p) / 2;

/// Scan node step (acc, i, p) -> int.
fn scan_node_step(acc:int, i:int, p:int) -> int =
  (acc & 1) == 1 ? acc :
  is_node_char(buf_byte(p, i)) == 1 ? (acc + 2) : (acc + 1);

/// Scan node (p, n) -> int.
fn scan_node(p:int, n:int) -> int =
  n <= 0 ? 0 : iterate(scan_node_step, n, 0, p) / 2;

/// Add enum entry (st, ename_off, ename_len, vname_ptr, ...) -> int.
fn add_enum_entry(st:int, ename_off:int, ename_len:int, vname_ptr:int, vname_len:int, vval:int) -> int =
  let ne = w22_gs_law_check_c430fb_rd_u64(st, 48) in
  let pos = w22_gs_law_check_c430fb_rd_u64(st, 96) in
  let u0 = w22_gs_law_check_c430fb_copy_mem(st, st + pos, st + ename_off, ename_len) in
  let u1 = buf_set_byte(st, pos + ename_len, 58) in
  let u2 = buf_set_byte(st, pos + ename_len + 1, 58) in
  let u3 = w22_gs_law_check_c430fb_copy_mem(st, st + pos + ename_len + 2, vname_ptr, vname_len) in
  let flen = ename_len + 2 + vname_len in
  let u4 = w22_gs_law_check_c430fb_wr_u64(st, 96, pos + flen) in
  let base = st + 90112 + ne * 32 in
  let u5 = w22_gs_law_check_c430fb_wr_u64(base, 0, pos) in
  let u6 = w22_gs_law_check_c430fb_wr_u64(base, 8, flen) in
  let u7 = w22_gs_law_check_c430fb_wr_u64(base, 16, vval) in
  let u8 = w22_gs_law_check_c430fb_wr_u64(st, 48, ne + 1) in
  u0 + u1 + u2 + u3 + u4 + u5 + u6 + u7 + u8;

/// Enum dup check step (acc, i, st) -> int.
fn enum_dup_check_step(acc:int, i:int, st:int) -> int =
  acc != 0 ? acc :
  let start_ne = w22_gs_law_check_c430fb_rd_u64(st, 280) in
  let cur_ne = w22_gs_law_check_c430fb_rd_u64(st, 48) in
  let idx = start_ne + i in
  idx >= cur_ne ? 0 :
  let base = st + 90112 + idx * 32 in
  let off = w22_gs_law_check_c430fb_rd_u64(base, 0) in
  let len = w22_gs_law_check_c430fb_rd_u64(base, 8) in
  let val = w22_gs_law_check_c430fb_rd_u64(base, 16) in
  let qval = w22_gs_law_check_c430fb_rd_u64(st, 288) in
  let ename_len = w22_gs_law_check_c430fb_rd_u64(st, 296) in
  let vptr = w22_gs_law_check_c430fb_rd_u64(st, 304) in
  let vlen = w22_gs_law_check_c430fb_rd_u64(st, 312) in
  val == qval ? 1 :
  let existing_voff = off + ename_len + 2 in
  let existing_vlen = len - ename_len - 2 in
  eq_bytes(st, st + existing_voff, existing_vlen, vptr, vlen) == 1 ? 1 : 0;

/// W22 gs law check c430fb parse enum item (st, ename_off, ename_len, start_ne, ...) -> int.
fn w22_gs_law_check_c430fb_parse_enum_item(st:int, ename_off:int, ename_len:int, start_ne:int, ptr:int, len:int) -> int =
  let l = trim_left(ptr, len) in
  let p = ptr + l in
  let n = trim_right(p, len - l) in
  n <= 0 ? 0 :
  let eq_pos = w22_gs_law_check_c430fb_find_char(st, p, n, 61) in
  eq_pos < 0 ? (
    let ioff = intern_str(st, p, n) in
    add_viol_enum_bad(st, ename_off, ename_len, ioff, n)
  ) :
  let vname_raw_len = trim_right(p, eq_pos) in
  let vname_ok = (vname_raw_len > 0 && scan_ident(p, vname_raw_len) == vname_raw_len) ? 1 : 0 in
  let val_l = trim_left(p + eq_pos + 1, n - eq_pos - 1) in
  let val_p = p + eq_pos + 1 + val_l in
  let val_n = trim_right(val_p, n - eq_pos - 1 - val_l) in
  let int_ok = try_parse_int(st, val_p, val_n) in
  (vname_ok == 0 || int_ok == 0) ? (
    let ioff = intern_str(st, p, n) in
    add_viol_enum_bad(st, ename_off, ename_len, ioff, n)
  ) :
  let vval = w22_gs_law_check_c430fb_rd_u64(st, 216) in
  let cur_ne = w22_gs_law_check_c430fb_rd_u64(st, 48) in
  let u0 = w22_gs_law_check_c430fb_wr_u64(st, 280, start_ne) in
  let u1 = w22_gs_law_check_c430fb_wr_u64(st, 288, vval) in
  let u2 = w22_gs_law_check_c430fb_wr_u64(st, 296, ename_len) in
  let u3 = w22_gs_law_check_c430fb_wr_u64(st, 304, p) in
  let u4 = w22_gs_law_check_c430fb_wr_u64(st, 312, vname_raw_len) in
  let cnt = cur_ne - start_ne in
  let dup = cnt <= 0 ? 0 : iterate(enum_dup_check_step, cnt + (u0 + u1 + u2 + u3 + u4) * 0, 0, st) in
  dup != 0 ? (
    let voff = intern_str(st, p, vname_raw_len) in
    add_viol_enum_dup(st, ename_off, ename_len, voff, vname_raw_len, vval)
  ) :
  add_enum_entry(st, ename_off, ename_len, p, vname_raw_len, vval);

/// Parse enum items step (acc, i, st) -> int.
fn parse_enum_items_step(acc:int, i:int, st:int) -> int =
  let ptr = w22_gs_law_check_c430fb_rd_u64(st, 320) in
  let len = w22_gs_law_check_c430fb_rd_u64(st, 328) in
  let done = w22_gs_law_check_c430fb_rd_u64(st, 336) in
  done != 0 ? acc :
  let cur = w22_gs_law_check_c430fb_rd_u64(st, 344) in
  cur > len ? (w22_gs_law_check_c430fb_wr_u64(st, 336, 1) * 0 + acc) :
  let rem = len - cur in
  let comma = w22_gs_law_check_c430fb_find_char(st, ptr + cur, rem, 44) in
  let seg_len = comma < 0 ? rem : comma in
  let u0 = w22_gs_law_check_c430fb_parse_enum_item(st, w22_gs_law_check_c430fb_rd_u64(st, 352), w22_gs_law_check_c430fb_rd_u64(st, 360), w22_gs_law_check_c430fb_rd_u64(st, 368), ptr + cur, seg_len) in
  let next_cur = comma < 0 ? (len + 1) : (cur + comma + 1) in
  let u1 = w22_gs_law_check_c430fb_wr_u64(st, 344, next_cur) in
  let u2 = comma < 0 ? w22_gs_law_check_c430fb_wr_u64(st, 336, 1) : 0 in
  acc + (u0 + u1 + u2) * 0 + 1;

/// Handle enum line (st, p, n) -> int.
fn handle_enum_line(st:int, p:int, n:int) -> int =
  let rest_l = trim_left(p + 5, n - 5) in
  let rp = p + 5 + rest_l in
  let rn = n - 5 - rest_l in
  let enlen = scan_ident(rp, rn) in
  enlen <= 0 ? add_viol_parse(st, p, n) :
  let after_l = trim_left(rp + enlen, rn - enlen) in
  let ap = rp + enlen + after_l in
  let an = rn - enlen - after_l in
  (an < 2 || buf_byte(ap, 0) != 123) ? add_viol_parse(st, p, n) :
  let close_pos = w22_gs_law_check_c430fb_find_char(st, ap + 1, an - 1, 125) in
  close_pos < 0 ? add_viol_parse(st, p, n) :
  let tail_l = trim_left(ap + 1 + close_pos + 1, an - close_pos - 2) in
  let tail_n = an - close_pos - 2 - tail_l in
  tail_n > 0 ? add_viol_parse(st, p, n) :
  let u0 = w22_gs_law_check_c430fb_wr_u64(st, 16, w22_gs_law_check_c430fb_rd_u64(st, 16) + 1) in
  let ename_off = intern_str(st, rp, enlen) in
  let start_ne = w22_gs_law_check_c430fb_rd_u64(st, 48) in
  let u1 = w22_gs_law_check_c430fb_wr_u64(st, 320, ap + 1) in
  let u2 = w22_gs_law_check_c430fb_wr_u64(st, 328, close_pos) in
  let u3 = w22_gs_law_check_c430fb_wr_u64(st, 336, 0) in
  let u4 = w22_gs_law_check_c430fb_wr_u64(st, 344, 0) in
  let u5 = w22_gs_law_check_c430fb_wr_u64(st, 352, ename_off) in
  let u6 = w22_gs_law_check_c430fb_wr_u64(st, 360, enlen) in
  let u7 = w22_gs_law_check_c430fb_wr_u64(st, 368, start_ne) in
  iterate(parse_enum_items_step, 128 + (u0 + u1 + u2 + u3 + u4 + u5 + u6 + u7) * 0, 0, st);

/// W22 gs law check c430fb parse law clause step (acc, i, st) -> int.
fn w22_gs_law_check_c430fb_parse_law_clause_step(acc:int, i:int, st:int) -> int =
  let done = w22_gs_law_check_c430fb_rd_u64(st, 336) in
  done != 0 ? acc :
  let ptr = w22_gs_law_check_c430fb_rd_u64(st, 320) in
  let len = w22_gs_law_check_c430fb_rd_u64(st, 328) in
  let cur = w22_gs_law_check_c430fb_rd_u64(st, 344) in
  let base = w22_gs_law_check_c430fb_rd_u64(st, 352) in
  cur > len ? (w22_gs_law_check_c430fb_wr_u64(st, 336, 1) * 0 + acc) :
  let rem = len - cur in
  let semi = w22_gs_law_check_c430fb_find_char(st, ptr + cur, rem, 59) in
  let seg_len = semi < 0 ? rem : semi in
  let sl = trim_left(ptr + cur, seg_len) in
  let sp = ptr + cur + sl in
  let sn = trim_right(sp, seg_len - sl) in
  let u0 = (
    match_when_kw(sp, sn) == 1 ? (
      let vl = trim_left(sp + 5, sn - 5) in
      let vp = sp + 5 + vl in
      let vn = trim_right(vp, sn - 5 - vl) in
      let off = intern_str(st, vp, vn) in
      w22_gs_law_check_c430fb_wr_u64(base, 16, off) + w22_gs_law_check_c430fb_wr_u64(base, 24, vn)
    ) :
    match_must_kw(sp, sn) == 1 ? (
      let vl = trim_left(sp + 5, sn - 5) in
      let vp = sp + 5 + vl in
      let vn = trim_right(vp, sn - 5 - vl) in
      let off = intern_str(st, vp, vn) in
      w22_gs_law_check_c430fb_wr_u64(base, 32, off) + w22_gs_law_check_c430fb_wr_u64(base, 40, vn)
    ) :
    match_forbid_kw(sp, sn) == 1 ? (
      let vl = trim_left(sp + 7, sn - 7) in
      let vp = sp + 7 + vl in
      let vn = trim_right(vp, sn - 7 - vl) in
      let off = intern_str(st, vp, vn) in
      w22_gs_law_check_c430fb_wr_u64(base, 48, off) + w22_gs_law_check_c430fb_wr_u64(base, 56, vn)
    ) : 0
  ) in
  let next_cur = semi < 0 ? (len + 1) : (cur + semi + 1) in
  let u1 = w22_gs_law_check_c430fb_wr_u64(st, 344, next_cur) in
  let u2 = semi < 0 ? w22_gs_law_check_c430fb_wr_u64(st, 336, 1) : 0 in
  acc + (u0 + u1 + u2) * 0 + 1;

/// Handle law line (st, p, n) -> int.
fn handle_law_line(st:int, p:int, n:int) -> int =
  let rest_l = trim_left(p + 4, n - 4) in
  let rp = p + 4 + rest_l in
  let rn = n - 4 - rest_l in
  let lnlen = scan_ident(rp, rn) in
  lnlen <= 0 ? add_viol_parse(st, p, n) :
  let after_l = trim_left(rp + lnlen, rn - lnlen) in
  let ap = rp + lnlen + after_l in
  let an = rn - lnlen - after_l in
  (an < 1 || buf_byte(ap, 0) != 58) ? add_viol_parse(st, p, n) :
  let body_l = trim_left(ap + 1, an - 1) in
  let bp = ap + 1 + body_l in
  let bn = an - 1 - body_l in
  bn <= 0 ? add_viol_parse(st, p, n) :
  let nl = w22_gs_law_check_c430fb_rd_u64(st, 56) in
  let base = st + 155648 + nl * 128 in
  let noff = intern_str(st, rp, lnlen) in
  let u0 = w22_gs_law_check_c430fb_wr_u64(base, 0, noff) + w22_gs_law_check_c430fb_wr_u64(base, 8, lnlen) + w22_gs_law_check_c430fb_wr_u64(base, 16, 0) + w22_gs_law_check_c430fb_wr_u64(base, 24, 0) + w22_gs_law_check_c430fb_wr_u64(base, 32, 0) + w22_gs_law_check_c430fb_wr_u64(base, 40, 0) + w22_gs_law_check_c430fb_wr_u64(base, 48, 0) + w22_gs_law_check_c430fb_wr_u64(base, 56, 0) in
  let u1 = w22_gs_law_check_c430fb_wr_u64(st, 320, bp) + w22_gs_law_check_c430fb_wr_u64(st, 328, bn) + w22_gs_law_check_c430fb_wr_u64(st, 336, 0) + w22_gs_law_check_c430fb_wr_u64(st, 344, 0) + w22_gs_law_check_c430fb_wr_u64(st, 352, base) in
  let u2 = iterate(w22_gs_law_check_c430fb_parse_law_clause_step, 32 + (u0 + u1) * 0, 0, st) in
  let u3 = w22_gs_law_check_c430fb_wr_u64(st, 56, nl + 1) + w22_gs_law_check_c430fb_wr_u64(st, 24, w22_gs_law_check_c430fb_rd_u64(st, 24) + 1) in
  u2 + u3;

/// Resolve atom to slot (st, p, n, slot_ptr) -> int.
fn resolve_atom_to_slot(st:int, p:int, n:int, slot_ptr:int) -> int =
  is_true_word(p, n) == 1 ? (w22_gs_law_check_c430fb_wr_u64(slot_ptr, 0, 1) + w22_gs_law_check_c430fb_wr_u64(slot_ptr, 8, 1) + w22_gs_law_check_c430fb_wr_u64(slot_ptr, 16, 0) + w22_gs_law_check_c430fb_wr_u64(slot_ptr, 24, 0)) :
  is_false_word(p, n) == 1 ? (w22_gs_law_check_c430fb_wr_u64(slot_ptr, 0, 1) + w22_gs_law_check_c430fb_wr_u64(slot_ptr, 8, 0) + w22_gs_law_check_c430fb_wr_u64(slot_ptr, 16, 0) + w22_gs_law_check_c430fb_wr_u64(slot_ptr, 24, 0)) :
  let eidx = lookup_enum(st, p, n) in
  eidx >= 0 ? (
    let ev = w22_gs_law_check_c430fb_rd_u64(st + 90112 + eidx * 32, 16) in
    w22_gs_law_check_c430fb_wr_u64(slot_ptr, 0, 0) + w22_gs_law_check_c430fb_wr_u64(slot_ptr, 8, ev) + w22_gs_law_check_c430fb_wr_u64(slot_ptr, 16, 0) + w22_gs_law_check_c430fb_wr_u64(slot_ptr, 24, 0)
  ) :
  try_parse_int(st, p, n) == 1 ? (
    let iv = w22_gs_law_check_c430fb_rd_u64(st, 216) in
    w22_gs_law_check_c430fb_wr_u64(slot_ptr, 0, 0) + w22_gs_law_check_c430fb_wr_u64(slot_ptr, 8, iv) + w22_gs_law_check_c430fb_wr_u64(slot_ptr, 16, 0) + w22_gs_law_check_c430fb_wr_u64(slot_ptr, 24, 0)
  ) :
  let s_off = (n >= 2 && buf_byte(p, 0) == 34 && buf_byte(p, n - 1) == 34) ? intern_str(st, p + 1, n - 2) : intern_str(st, p, n) in
  let s_len = (n >= 2 && buf_byte(p, 0) == 34 && buf_byte(p, n - 1) == 34) ? (n - 2) : n in
  w22_gs_law_check_c430fb_wr_u64(slot_ptr, 0, 2) + w22_gs_law_check_c430fb_wr_u64(slot_ptr, 8, 0) + w22_gs_law_check_c430fb_wr_u64(slot_ptr, 16, s_off) + w22_gs_law_check_c430fb_wr_u64(slot_ptr, 24, s_len);

/// Add env kv (st, kp, kn, vp, vn) -> int.
fn add_env_kv(st:int, kp:int, kn:int, vp:int, vn:int) -> int =
  let ec = w22_gs_law_check_c430fb_rd_u64(st, 136) in
  let base = st + 253952 + ec * 48 in
  let koff = intern_str(st, kp, kn) in
  let u0 = w22_gs_law_check_c430fb_wr_u64(base, 0, koff) + w22_gs_law_check_c430fb_wr_u64(base, 8, kn) in
  let u1 = resolve_atom_to_slot(st, vp, vn, base + 16) in
  let u2 = w22_gs_law_check_c430fb_wr_u64(st, 136, ec + 1) in
  u0 + u1 + u2;

/// Parse wit kv step (acc, i, st) -> int.
fn parse_wit_kv_step(acc:int, i:int, st:int) -> int =
  let done = w22_gs_law_check_c430fb_rd_u64(st, 336) in
  done != 0 ? acc :
  let ptr = w22_gs_law_check_c430fb_rd_u64(st, 320) in
  let len = w22_gs_law_check_c430fb_rd_u64(st, 328) in
  let cur = w22_gs_law_check_c430fb_rd_u64(st, 344) in
  cur > len ? (w22_gs_law_check_c430fb_wr_u64(st, 336, 1) * 0 + acc) :
  let rem = len - cur in
  let comma = w22_gs_law_check_c430fb_find_char(st, ptr + cur, rem, 44) in
  let seg_len = comma < 0 ? rem : comma in
  let sl = trim_left(ptr + cur, seg_len) in
  let sp = ptr + cur + sl in
  let sn = trim_right(sp, seg_len - sl) in
  let u0 = sn <= 0 ? 0 : (
    let eqp = w22_gs_law_check_c430fb_find_char(st, sp, sn, 61) in
    eqp < 0 ? 0 :
    let kn = trim_right(sp, eqp) in
    let vl = trim_left(sp + eqp + 1, sn - eqp - 1) in
    let vp = sp + eqp + 1 + vl in
    let vn = trim_right(vp, sn - eqp - 1 - vl) in
    add_env_kv(st, sp, kn, vp, vn)
  ) in
  let next_cur = comma < 0 ? (len + 1) : (cur + comma + 1) in
  let u1 = w22_gs_law_check_c430fb_wr_u64(st, 344, next_cur) in
  let u2 = comma < 0 ? w22_gs_law_check_c430fb_wr_u64(st, 336, 1) : 0 in
  acc + (u0 + u1 + u2) * 0 + 1;

/// Find arrow rev step (acc, i, st) -> int.
fn find_arrow_rev_step(acc:int, i:int, st:int) -> int =
  acc != 0 ? acc :
  let p = w22_gs_law_check_c430fb_rd_u64(st, 240) in
  let n = w22_gs_law_check_c430fb_rd_u64(st, 248) in
  let idx = n - 2 - i in
  idx < 0 ? 0 :
  (buf_byte(p, idx) == 45 && buf_byte(p, idx + 1) == 62) ? (idx + 1) : 0;

/// Find arrow (st, p, n) -> int.
fn find_arrow(st:int, p:int, n:int) -> int =
  n < 2 ? (0 - 1) :
  let u0 = w22_gs_law_check_c430fb_wr_u64(st, 240, p) in
  let u1 = w22_gs_law_check_c430fb_wr_u64(st, 248, n) in
  iterate(find_arrow_rev_step, n - 1 + (u0 + u1) * 0, 0, st) - 1;

/// Handle witness line (st, p, n) -> int.
fn handle_witness_line(st:int, p:int, n:int) -> int =
  let rest_l = trim_left(p + 8, n - 8) in
  let rp = p + 8 + rest_l in
  let rn = n - 8 - rest_l in
  let lnlen = scan_ident(rp, rn) in
  lnlen <= 0 ? add_viol_parse(st, p, n) :
  let after_l = trim_left(rp + lnlen, rn - lnlen) in
  let ap = rp + lnlen + after_l in
  let an = trim_right(ap, rn - lnlen - after_l) in
  an <= 0 ? add_viol_parse(st, p, n) :
  let arr = find_arrow(st, ap, an) in
  let args_n = arr >= 0 ? trim_right(ap, arr) : an in
  let exp_pass = arr < 0 ? 1 : (
    let el = trim_left(ap + arr + 2, an - arr - 2) in
    let ep = ap + arr + 2 + el in
    let en = trim_right(ep, an - arr - 2 - el) in
    is_pass_word(ep, en) == 1 ? 1 :
    is_fail_word(ep, en) == 1 ? 0 : 1
  ) in
  let env_start = w22_gs_law_check_c430fb_rd_u64(st, 136) in
  let u0 = w22_gs_law_check_c430fb_wr_u64(st, 320, ap) + w22_gs_law_check_c430fb_wr_u64(st, 328, args_n) + w22_gs_law_check_c430fb_wr_u64(st, 336, 0) + w22_gs_law_check_c430fb_wr_u64(st, 344, 0) in
  let u1 = iterate(parse_wit_kv_step, 64 + u0 * 0, 0, st) in
  let env_cnt = w22_gs_law_check_c430fb_rd_u64(st, 136) - env_start in
  let nw = w22_gs_law_check_c430fb_rd_u64(st, 64) in
  let base = st + 188416 + nw * 96 in
  let lnoff = intern_str(st, rp, lnlen) in
  let aoff = intern_str(st, ap, args_n) in
  let u2 = w22_gs_law_check_c430fb_wr_u64(base, 0, lnoff) + w22_gs_law_check_c430fb_wr_u64(base, 8, lnlen) + w22_gs_law_check_c430fb_wr_u64(base, 16, aoff) + w22_gs_law_check_c430fb_wr_u64(base, 24, args_n) in
  let u3 = w22_gs_law_check_c430fb_wr_u64(base, 32, env_start) + w22_gs_law_check_c430fb_wr_u64(base, 40, env_cnt) + w22_gs_law_check_c430fb_wr_u64(base, 48, exp_pass) in
  let u4 = w22_gs_law_check_c430fb_wr_u64(base, 56, w22_gs_law_check_c430fb_rd_u64(st, 152)) + w22_gs_law_check_c430fb_wr_u64(base, 64, w22_gs_law_check_c430fb_rd_u64(st, 160)) + w22_gs_law_check_c430fb_wr_u64(base, 72, w22_gs_law_check_c430fb_rd_u64(st, 168)) in
  let u5 = w22_gs_law_check_c430fb_wr_u64(st, 64, nw + 1) in
  u1 + u2 + u3 + u4 + u5;

/// Handle edge line (st, p, n) -> int.
fn handle_edge_line(st:int, p:int, n:int) -> int =
  let rest_l = trim_left(p + 5, n - 5) in
  let rp = p + 5 + rest_l in
  let rn = trim_right(rp, n - 5 - rest_l) in
  let slen = scan_node(rp, rn) in
  slen <= 0 ? add_viol_parse(st, p, n) :
  let al = trim_left(rp + slen, rn - slen) in
  let ap = rp + slen + al in
  let an = rn - slen - al in
  (an < 2 || buf_byte(ap, 0) != 45 || buf_byte(ap, 1) != 62) ? add_viol_parse(st, p, n) :
  let dl = trim_left(ap + 2, an - 2) in
  let dp = ap + 2 + dl in
  let dn = trim_right(dp, an - 2 - dl) in
  (dn <= 0 || scan_node(dp, dn) != dn) ? add_viol_parse(st, p, n) :
  let ne = w22_gs_law_check_c430fb_rd_u64(st, 72) in
  let base = st + 385024 + ne * 32 in
  let soff = intern_str(st, rp, slen) in
  let doff = intern_str(st, dp, dn) in
  w22_gs_law_check_c430fb_wr_u64(base, 0, soff) + w22_gs_law_check_c430fb_wr_u64(base, 8, slen) + w22_gs_law_check_c430fb_wr_u64(base, 16, doff) + w22_gs_law_check_c430fb_wr_u64(base, 24, dn) + w22_gs_law_check_c430fb_wr_u64(st, 72, ne + 1);

/// Handle topo line (st, p, n, kw_len) -> int.
fn handle_topo_line(st:int, p:int, n:int, kw_len:int) -> int =
  let rest_l = trim_left(p + kw_len, n - kw_len) in
  let rp = p + kw_len + rest_l in
  let rn = trim_right(rp, n - kw_len - rest_l) in
  let slen = scan_node(rp, rn) in
  slen <= 0 ? add_viol_parse(st, p, n) :
  let al = trim_left(rp + slen, rn - slen) in
  let ap = rp + slen + al in
  let an = rn - slen - al in
  (an < 3 || buf_byte(ap, 0) != 33 || buf_byte(ap, 1) != 45 || buf_byte(ap, 2) != 62) ? add_viol_parse(st, p, n) :
  let dl = trim_left(ap + 3, an - 3) in
  let dp = ap + 3 + dl in
  let dn = trim_right(dp, an - 3 - dl) in
  (dn <= 0 || scan_node(dp, dn) != dn) ? add_viol_parse(st, p, n) :
  let nf = w22_gs_law_check_c430fb_rd_u64(st, 80) in
  let base = st + 450560 + nf * 32 in
  let soff = intern_str(st, rp, slen) in
  let doff = intern_str(st, dp, dn) in
  w22_gs_law_check_c430fb_wr_u64(base, 0, soff) + w22_gs_law_check_c430fb_wr_u64(base, 8, slen) + w22_gs_law_check_c430fb_wr_u64(base, 16, doff) + w22_gs_law_check_c430fb_wr_u64(base, 24, dn) + w22_gs_law_check_c430fb_wr_u64(st, 80, nf + 1) + w22_gs_law_check_c430fb_wr_u64(st, 40, w22_gs_law_check_c430fb_rd_u64(st, 40) + 1);

/// W22 gs law check c430fb process line (st, p, n) -> int.
fn w22_gs_law_check_c430fb_process_line(st:int, p:int, n:int) -> int =
  let sn = strip_comment_len(p, n) in
  let l = trim_left(p, sn) in
  let lp = p + l in
  let ln = trim_right(lp, sn - l) in
  ln <= 0 ? 0 :
  match_enum_kw(lp, ln) == 1 ? handle_enum_line(st, lp, ln) :
  match_law_kw(lp, ln) == 1 ? handle_law_line(st, lp, ln) :
  match_witness_kw(lp, ln) == 1 ? handle_witness_line(st, lp, ln) :
  match_edge_kw(lp, ln) == 1 ? handle_edge_line(st, lp, ln) :
  let tkw = match_topo_kw(lp, ln) in
  tkw > 0 ? handle_topo_line(st, lp, ln, tkw) :
  add_viol_parse(st, lp, ln);

/// W22 gs law check c430fb parse file lines step (acc, i, st) -> int.
fn w22_gs_law_check_c430fb_parse_file_lines_step(acc:int, i:int, st:int) -> int =
  let done = w22_gs_law_check_c430fb_rd_u64(st, 376) in
  done != 0 ? acc :
  let cur = w22_gs_law_check_c430fb_rd_u64(st, 384) in
  let flen = w22_gs_law_check_c430fb_rd_u64(st, 144) in
  cur >= flen ? (w22_gs_law_check_c430fb_wr_u64(st, 376, 1) * 0 + acc) :
  let rem = flen - cur in
  let nl = w22_gs_law_check_c430fb_find_char(st, st + 4096 + cur, rem, 10) in
  let l_len = nl < 0 ? rem : nl in
  let lineno = w22_gs_law_check_c430fb_rd_u64(st, 168) + 1 in
  let u0 = w22_gs_law_check_c430fb_wr_u64(st, 168, lineno) in
  let u1 = w22_gs_law_check_c430fb_process_line(st, st + 4096 + cur, l_len) in
  let next_cur = nl < 0 ? flen : (cur + nl + 1) in
  let u2 = w22_gs_law_check_c430fb_wr_u64(st, 384, next_cur) in
  let u3 = nl < 0 ? w22_gs_law_check_c430fb_wr_u64(st, 376, 1) : 0 in
  acc + (u0 + u1 + u2 + u3) * 0 + 1;

effect(openat, read, close, write, mmap, exit_group)
/// Read and parse file (st, fpath_ptr) -> int.
fn read_and_parse_file(st:int, fpath_ptr:int) -> int =
  let flen_path = bslice_cstr_len(fpath_ptr, 4096) in
  let fd = sys_openat(0 - 100, fpath_ptr, 131072, 0) in
  fd < 0 ? 2 :
  let n = sys_read(fd, st + 4096, 65536) in
  let c = sys_close(fd) in
  n < 0 ? (2 + c * 0) :
  let foff = intern_str(st, fpath_ptr, flen_path) in
  let u0 = w22_gs_law_check_c430fb_wr_u64(st, 144, n) + w22_gs_law_check_c430fb_wr_u64(st, 152, foff) + w22_gs_law_check_c430fb_wr_u64(st, 160, flen_path) + w22_gs_law_check_c430fb_wr_u64(st, 168, 0) in
  let u1 = w22_gs_law_check_c430fb_wr_u64(st, 376, 0) + w22_gs_law_check_c430fb_wr_u64(st, 384, 0) in
  let u2 = iterate(w22_gs_law_check_c430fb_parse_file_lines_step, 4096 + (u0 + u1) * 0, 0, st) in
  0 + u2 * 0;

/// Push tok (st, kind, ival, off, len) -> int.
fn push_tok(st:int, kind:int, ival:int, off:int, len:int) -> int =
  let tc = w22_gs_law_check_c430fb_rd_u64(st, 112) in
  let base = st + 73728 + tc * 32 in
  w22_gs_law_check_c430fb_wr_u64(base, 0, kind) + w22_gs_law_check_c430fb_wr_u64(base, 8, ival) + w22_gs_law_check_c430fb_wr_u64(base, 16, off) + w22_gs_law_check_c430fb_wr_u64(base, 24, len) + w22_gs_law_check_c430fb_wr_u64(st, 112, tc + 1);

/// Word stop step (acc, i, p) -> int.
fn word_stop_step(acc:int, i:int, p:int) -> int =
  (acc & 1) == 1 ? acc :
  is_tok_stop(buf_byte(p, i)) == 1 ? (acc + 1) : (acc + 2);

/// Tokenize step (acc, i, st) -> int.
fn tokenize_step(acc:int, i:int, st:int) -> int =
  let cur = w22_gs_law_check_c430fb_rd_u64(st, 344) in
  let len = w22_gs_law_check_c430fb_rd_u64(st, 328) in
  cur >= len ? acc :
  let ptr = w22_gs_law_check_c430fb_rd_u64(st, 320) in
  let p = ptr + cur in
  let c = buf_byte(p, 0) in
  let c1 = (cur + 1 < len) ? buf_byte(p, 1) : 0 in
  w29_law_check_is_ws(c) == 1 ? (w22_gs_law_check_c430fb_wr_u64(st, 344, cur + 1) * 0 + acc + 1) :
  (c == 124 && c1 == 124) ? (push_tok(st, 5, 0, 0, 0) * 0 + w22_gs_law_check_c430fb_wr_u64(st, 344, cur + 2) * 0 + acc + 1) :
  (c == 38 && c1 == 38) ? (push_tok(st, 6, 0, 0, 0) * 0 + w22_gs_law_check_c430fb_wr_u64(st, 344, cur + 2) * 0 + acc + 1) :
  (c == 61 && c1 == 61) ? (push_tok(st, 8, 0, 0, 0) * 0 + w22_gs_law_check_c430fb_wr_u64(st, 344, cur + 2) * 0 + acc + 1) :
  (c == 33 && c1 == 61) ? (push_tok(st, 9, 0, 0, 0) * 0 + w22_gs_law_check_c430fb_wr_u64(st, 344, cur + 2) * 0 + acc + 1) :
  (c == 60 && c1 == 61) ? (push_tok(st, 11, 0, 0, 0) * 0 + w22_gs_law_check_c430fb_wr_u64(st, 344, cur + 2) * 0 + acc + 1) :
  (c == 62 && c1 == 61) ? (push_tok(st, 13, 0, 0, 0) * 0 + w22_gs_law_check_c430fb_wr_u64(st, 344, cur + 2) * 0 + acc + 1) :
  c == 40 ? (push_tok(st, 14, 0, 0, 0) * 0 + w22_gs_law_check_c430fb_wr_u64(st, 344, cur + 1) * 0 + acc + 1) :
  c == 41 ? (push_tok(st, 15, 0, 0, 0) * 0 + w22_gs_law_check_c430fb_wr_u64(st, 344, cur + 1) * 0 + acc + 1) :
  c == 60 ? (push_tok(st, 10, 0, 0, 0) * 0 + w22_gs_law_check_c430fb_wr_u64(st, 344, cur + 1) * 0 + acc + 1) :
  c == 62 ? (push_tok(st, 12, 0, 0, 0) * 0 + w22_gs_law_check_c430fb_wr_u64(st, 344, cur + 1) * 0 + acc + 1) :
  c == 33 ? (push_tok(st, 7, 0, 0, 0) * 0 + w22_gs_law_check_c430fb_wr_u64(st, 344, cur + 1) * 0 + acc + 1) :
  let wlen = iterate(word_stop_step, len - cur, 0, p) / 2 in
  let wl = wlen <= 0 ? 1 : wlen in
  let u0 = push_tok(st, 1, 0, (p - st), wl) in
  let u1 = w22_gs_law_check_c430fb_wr_u64(st, 344, cur + wl) in
  acc + (u0 + u1) * 0 + 1;

/// Tokenize expr (st, off, len) -> int.
fn tokenize_expr(st:int, off:int, len:int) -> int =
  let u0 = w22_gs_law_check_c430fb_wr_u64(st, 112, 0) + w22_gs_law_check_c430fb_wr_u64(st, 120, 0) + w22_gs_law_check_c430fb_wr_u64(st, 320, st + off) + w22_gs_law_check_c430fb_wr_u64(st, 328, len) + w22_gs_law_check_c430fb_wr_u64(st, 344, 0) in
  iterate(tokenize_step, len + 1 + u0 * 0, 0, st);

/// Peek tok kind (st) -> int.
fn peek_tok_kind(st:int) -> int =
  let pos = w22_gs_law_check_c430fb_rd_u64(st, 120) in
  let tc = w22_gs_law_check_c430fb_rd_u64(st, 112) in
  pos >= tc ? 0 : w22_gs_law_check_c430fb_rd_u64(st + 73728 + pos * 32, 0);

/// W22 gs law check c430fb lookup env step (acc, i, st) -> int.
fn w22_gs_law_check_c430fb_lookup_env_step(acc:int, i:int, st:int) -> int =
  acc != 0 ? acc :
  let es = w22_gs_law_check_c430fb_rd_u64(st, 128) in
  let base = st + 253952 + (es + i) * 48 in
  let k_off = w22_gs_law_check_c430fb_rd_u64(base, 0) in
  let k_len = w22_gs_law_check_c430fb_rd_u64(base, 8) in
  let qp = w22_gs_law_check_c430fb_rd_u64(st, 232) in
  let qn = w22_gs_law_check_c430fb_rd_u64(st, 224) in
  eq_bytes(st, st + k_off, k_len, qp, qn) == 1 ? (i + 1) : 0;

/// Resolve tok to res (st, off, len) -> int.
fn resolve_tok_to_res(st:int, off:int, len:int) -> int =
  let p = st + off in
  is_true_word(p, len) == 1 ? (w22_gs_law_check_c430fb_wr_u64(st, 176, 1) + w22_gs_law_check_c430fb_wr_u64(st, 184, 1) + w22_gs_law_check_c430fb_wr_u64(st, 192, 0) + w22_gs_law_check_c430fb_wr_u64(st, 200, 0)) :
  is_false_word(p, len) == 1 ? (w22_gs_law_check_c430fb_wr_u64(st, 176, 1) + w22_gs_law_check_c430fb_wr_u64(st, 184, 0) + w22_gs_law_check_c430fb_wr_u64(st, 192, 0) + w22_gs_law_check_c430fb_wr_u64(st, 200, 0)) :
  let eidx = lookup_enum(st, p, len) in
  eidx >= 0 ? (
    let ev = w22_gs_law_check_c430fb_rd_u64(st + 90112 + eidx * 32, 16) in
    w22_gs_law_check_c430fb_wr_u64(st, 176, 0) + w22_gs_law_check_c430fb_wr_u64(st, 184, ev) + w22_gs_law_check_c430fb_wr_u64(st, 192, 0) + w22_gs_law_check_c430fb_wr_u64(st, 200, 0)
  ) :
  try_parse_int(st, p, len) == 1 ? (
    let iv = w22_gs_law_check_c430fb_rd_u64(st, 216) in
    w22_gs_law_check_c430fb_wr_u64(st, 176, 0) + w22_gs_law_check_c430fb_wr_u64(st, 184, iv) + w22_gs_law_check_c430fb_wr_u64(st, 192, 0) + w22_gs_law_check_c430fb_wr_u64(st, 200, 0)
  ) :
  let ec = w22_gs_law_check_c430fb_rd_u64(st, 136) in
  let u0 = w22_gs_law_check_c430fb_wr_u64(st, 224, len) + w22_gs_law_check_c430fb_wr_u64(st, 232, p) in
  let found = ec <= 0 ? 0 : iterate(w22_gs_law_check_c430fb_lookup_env_step, ec + u0 * 0, 0, st) in
  found > 0 ? (
    let es = w22_gs_law_check_c430fb_rd_u64(st, 128) in
    let base = st + 253952 + (es + found - 1) * 48 in
    w22_gs_law_check_c430fb_wr_u64(st, 176, w22_gs_law_check_c430fb_rd_u64(base, 16)) + w22_gs_law_check_c430fb_wr_u64(st, 184, w22_gs_law_check_c430fb_rd_u64(base, 24)) + w22_gs_law_check_c430fb_wr_u64(st, 192, w22_gs_law_check_c430fb_rd_u64(base, 32)) + w22_gs_law_check_c430fb_wr_u64(st, 200, w22_gs_law_check_c430fb_rd_u64(base, 40))
  ) :
  (len >= 2 && buf_byte(p, 0) == 34 && buf_byte(p, len - 1) == 34) ? (
    w22_gs_law_check_c430fb_wr_u64(st, 176, 2) + w22_gs_law_check_c430fb_wr_u64(st, 184, 0) + w22_gs_law_check_c430fb_wr_u64(st, 192, off + 1) + w22_gs_law_check_c430fb_wr_u64(st, 200, len - 2)
  ) :
  w22_gs_law_check_c430fb_wr_u64(st, 176, 2) + w22_gs_law_check_c430fb_wr_u64(st, 184, 0) + w22_gs_law_check_c430fb_wr_u64(st, 192, off) + w22_gs_law_check_c430fb_wr_u64(st, 200, len);

/// Res truthy (st) -> int.
fn res_truthy(st:int) -> int =
  let k = w22_gs_law_check_c430fb_rd_u64(st, 176) in
  k == 2 ? (w22_gs_law_check_c430fb_rd_u64(st, 200) > 0 ? 1 : 0) :
  (w22_gs_law_check_c430fb_rd_u64(st, 184) != 0 ? 1 : 0);

/// Eval cmp op (st, op, lb, rb) -> int.
fn eval_cmp_op(st:int, op:int, lb:int, rb:int) -> int =
  let lk = w22_gs_law_check_c430fb_rd_u64(lb, 0) in
  let li = w22_gs_law_check_c430fb_rd_u64(lb, 8) in
  let lo = w22_gs_law_check_c430fb_rd_u64(lb, 16) in
  let ll = w22_gs_law_check_c430fb_rd_u64(lb, 24) in
  let rk = w22_gs_law_check_c430fb_rd_u64(rb, 0) in
  let ri = w22_gs_law_check_c430fb_rd_u64(rb, 8) in
  let ro = w22_gs_law_check_c430fb_rd_u64(rb, 16) in
  let rl = w22_gs_law_check_c430fb_rd_u64(rb, 24) in
  let eq_v = (
    (lk == 2 && rk == 2) ? eq_bytes(st, st + lo, ll, st + ro, rl) :
    (lk != 2 && rk != 2) ? (li == ri ? 1 : 0) : 0
  ) in
  op == 8 ? eq_v :
  op == 9 ? (eq_v == 1 ? 0 : 1) :
  let c = (lk == 2 && rk == 2) ? cmp_bytes(st, st + lo, ll, st + ro, rl) : (li < ri ? (0 - 1) : li > ri ? 1 : 0) in
  op == 10 ? (c < 0 ? 1 : 0) :
  op == 11 ? (c <= 0 ? 1 : 0) :
  op == 12 ? (c > 0 ? 1 : 0) :
  (c >= 0 ? 1 : 0);

/// W22 gs law check c430fb op prec (op) -> int.
fn w22_gs_law_check_c430fb_op_prec(op:int) -> int =
  op == 5 ? 1 :
  op == 6 ? 2 :
  (op >= 8 && op <= 13) ? 3 :
  op == 7 ? 4 : 0;

/// Push val (st, k, iv, off, len) -> int.
fn push_val(st:int, k:int, iv:int, off:int, len:int) -> int =
  let sp = w22_gs_law_check_c430fb_rd_u64(st, 408) in
  let base = st + 1041408 + sp * 32 in
  w22_gs_law_check_c430fb_wr_u64(base, 0, k) + w22_gs_law_check_c430fb_wr_u64(base, 8, iv) + w22_gs_law_check_c430fb_wr_u64(base, 16, off) + w22_gs_law_check_c430fb_wr_u64(base, 24, len) + w22_gs_law_check_c430fb_wr_u64(st, 408, sp + 1);

/// Apply top op (st) -> int.
fn apply_top_op(st:int) -> int =
  let osp = w22_gs_law_check_c430fb_rd_u64(st, 400) in
  osp <= 0 ? 1 :
  let op = w22_gs_law_check_c430fb_rd_u64(st + 1040384 + (osp - 1) * 8, 0) in
  let u0 = w22_gs_law_check_c430fb_wr_u64(st, 400, osp - 1) in
  let vsp = w22_gs_law_check_c430fb_rd_u64(st, 408) in
  op == 7 ? (
    vsp < 1 ? 1 :
    let vb = st + 1041408 + (vsp - 1) * 32 in
    let tk = w22_gs_law_check_c430fb_rd_u64(vb, 0) in
    let ti = w22_gs_law_check_c430fb_rd_u64(vb, 8) in
    let tl = w22_gs_law_check_c430fb_rd_u64(vb, 24) in
    let tv = tk == 2 ? (tl > 0 ? 1 : 0) : (ti != 0 ? 1 : 0) in
    let nv = tv == 1 ? 0 : 1 in
    (w22_gs_law_check_c430fb_wr_u64(vb, 0, 1) + w22_gs_law_check_c430fb_wr_u64(vb, 8, nv) + w22_gs_law_check_c430fb_wr_u64(vb, 16, 0) + w22_gs_law_check_c430fb_wr_u64(vb, 24, 0) + u0) * 0
  ) :
  vsp < 2 ? 1 :
  let lb = st + 1041408 + (vsp - 2) * 32 in
  let rb = st + 1041408 + (vsp - 1) * 32 in
  let lk = w22_gs_law_check_c430fb_rd_u64(lb, 0) in
  let li = w22_gs_law_check_c430fb_rd_u64(lb, 8) in
  let lo = w22_gs_law_check_c430fb_rd_u64(lb, 16) in
  let ll = w22_gs_law_check_c430fb_rd_u64(lb, 24) in
  let rk = w22_gs_law_check_c430fb_rd_u64(rb, 0) in
  let ri = w22_gs_law_check_c430fb_rd_u64(rb, 8) in
  let ro = w22_gs_law_check_c430fb_rd_u64(rb, 16) in
  let rl = w22_gs_law_check_c430fb_rd_u64(rb, 24) in
  let res = (
    op == 5 ? (((lk == 2 ? (ll > 0 ? 1 : 0) : (li != 0 ? 1 : 0)) == 1 || (rk == 2 ? (rl > 0 ? 1 : 0) : (ri != 0 ? 1 : 0)) == 1) ? 1 : 0) :
    op == 6 ? (((lk == 2 ? (ll > 0 ? 1 : 0) : (li != 0 ? 1 : 0)) == 1 && (rk == 2 ? (rl > 0 ? 1 : 0) : (ri != 0 ? 1 : 0)) == 1) ? 1 : 0) :
    eval_cmp_op(st, op, lb, rb)
  ) in
  (w22_gs_law_check_c430fb_wr_u64(lb, 0, 1) + w22_gs_law_check_c430fb_wr_u64(lb, 8, res) + w22_gs_law_check_c430fb_wr_u64(lb, 16, 0) + w22_gs_law_check_c430fb_wr_u64(lb, 24, 0) + w22_gs_law_check_c430fb_wr_u64(st, 408, vsp - 1) + u0) * 0;

/// Pop ops prec step (acc, i, st) -> int.
fn pop_ops_prec_step(acc:int, i:int, st:int) -> int =
  acc != 0 ? acc :
  let osp = w22_gs_law_check_c430fb_rd_u64(st, 400) in
  osp <= 0 ? 1 :
  let top = w22_gs_law_check_c430fb_rd_u64(st + 1040384 + (osp - 1) * 8, 0) in
  top == 14 ? 1 :
  let qprec = w22_gs_law_check_c430fb_rd_u64(st, 416) in
  let rt = w22_gs_law_check_c430fb_rd_u64(st, 424) in
  let tp = w22_gs_law_check_c430fb_op_prec(top) in
  let should_pop = rt == 1 ? (tp > qprec ? 1 : 0) : (tp >= qprec ? 1 : 0) in
  should_pop == 0 ? 1 :
  apply_top_op(st) != 0 ? 2 : 0;

/// Pop until lparen step (acc, i, st) -> int.
fn pop_until_lparen_step(acc:int, i:int, st:int) -> int =
  acc != 0 ? acc :
  let osp = w22_gs_law_check_c430fb_rd_u64(st, 400) in
  osp <= 0 ? 2 :
  let top = w22_gs_law_check_c430fb_rd_u64(st + 1040384 + (osp - 1) * 8, 0) in
  top == 14 ? (w22_gs_law_check_c430fb_wr_u64(st, 400, osp - 1) * 0 + 1) :
  apply_top_op(st) != 0 ? 2 : 0;

/// Drain ops step (acc, i, st) -> int.
fn drain_ops_step(acc:int, i:int, st:int) -> int =
  acc != 0 ? acc :
  let osp = w22_gs_law_check_c430fb_rd_u64(st, 400) in
  osp <= 0 ? 1 :
  let top = w22_gs_law_check_c430fb_rd_u64(st + 1040384 + (osp - 1) * 8, 0) in
  top == 14 ? 2 :
  apply_top_op(st) != 0 ? 2 : 0;

/// Sy handle op (st, k) -> int.
fn sy_handle_op(st:int, k:int) -> int =
  let u0 = w22_gs_law_check_c430fb_wr_u64(st, 416, w22_gs_law_check_c430fb_op_prec(k)) + w22_gs_law_check_c430fb_wr_u64(st, 424, k == 7 ? 1 : 0) in
  let r = iterate(pop_ops_prec_step, 128 + u0 * 0, 0, st) in
  r == 2 ? 1 :
  let osp = w22_gs_law_check_c430fb_rd_u64(st, 400) in
  (w22_gs_law_check_c430fb_wr_u64(st + 1040384 + osp * 8, 0, k) + w22_gs_law_check_c430fb_wr_u64(st, 400, osp + 1)) * 0;

/// Sy tok step (acc, i, st) -> int.
fn sy_tok_step(acc:int, i:int, st:int) -> int =
  acc != 0 ? acc :
  let base = st + 73728 + i * 32 in
  let k = w22_gs_law_check_c430fb_rd_u64(base, 0) in
  k == 1 ? (
    let u0 = resolve_tok_to_res(st, w22_gs_law_check_c430fb_rd_u64(base, 16), w22_gs_law_check_c430fb_rd_u64(base, 24)) in
    let u1 = push_val(st, w22_gs_law_check_c430fb_rd_u64(st, 176), w22_gs_law_check_c430fb_rd_u64(st, 184), w22_gs_law_check_c430fb_rd_u64(st, 192), w22_gs_law_check_c430fb_rd_u64(st, 200)) in
    (u0 + u1) * 0
  ) :
  k == 14 ? (
    let osp = w22_gs_law_check_c430fb_rd_u64(st, 400) in
    (w22_gs_law_check_c430fb_wr_u64(st + 1040384 + osp * 8, 0, 14) + w22_gs_law_check_c430fb_wr_u64(st, 400, osp + 1)) * 0
  ) :
  k == 15 ? (
    let r = iterate(pop_until_lparen_step, 128, 0, st) in
    r == 2 ? 1 : 0
  ) :
  sy_handle_op(st, k);

/// Eval expr val (st, off, len) -> int.
fn eval_expr_val(st:int, off:int, len:int) -> int =
  len <= 0 ? 1 :
  let u0 = tokenize_expr(st, off, len) in
  let tc = w22_gs_law_check_c430fb_rd_u64(st + u0 * 0, 112) in
  tc <= 0 ? 1 :
  let u1 = w22_gs_law_check_c430fb_wr_u64(st, 400, 0) + w22_gs_law_check_c430fb_wr_u64(st, 408, 0) in
  let e1 = iterate(sy_tok_step, tc + (u0 + u1) * 0, 0, st) in
  e1 != 0 ? (0 - 1) :
  let e2 = iterate(drain_ops_step, 128 + e1 * 0, 0, st) in
  let vsp = w22_gs_law_check_c430fb_rd_u64(st + e2 * 0, 408) in
  (e2 == 2 || vsp != 1) ? (0 - 1) :
  let vb = st + e2 * 0 + 1041408 in
  let tk = w22_gs_law_check_c430fb_rd_u64(vb, 0) in
  let ti = w22_gs_law_check_c430fb_rd_u64(vb, 8) in
  let tl = w22_gs_law_check_c430fb_rd_u64(vb, 24) in
  tk == 2 ? (tl > 0 ? 1 : 0) : (ti != 0 ? 1 : 0);

/// Find law step (acc, i, st) -> int.
fn find_law_step(acc:int, i:int, st:int) -> int =
  acc != 0 ? acc :
  let base = st + 155648 + i * 128 in
  let off = w22_gs_law_check_c430fb_rd_u64(base, 0) in
  let len = w22_gs_law_check_c430fb_rd_u64(base, 8) in
  let qp = w22_gs_law_check_c430fb_rd_u64(st, 232) in
  let qn = w22_gs_law_check_c430fb_rd_u64(st, 224) in
  eq_bytes(st, st + off, len, qp, qn) == 1 ? (i + 1) : 0;

/// Lookup law (st, off, len) -> int.
fn lookup_law(st:int, off:int, len:int) -> int =
  let nl = w22_gs_law_check_c430fb_rd_u64(st, 56) in
  nl <= 0 ? (0 - 1) :
  let u0 = w22_gs_law_check_c430fb_wr_u64(st, 224, len) + w22_gs_law_check_c430fb_wr_u64(st, 232, st + off) in
  iterate(find_law_step, nl + u0 * 0, 0, st) - 1;

/// Eval law clauses (st, lbase) -> int.
fn eval_law_clauses(st:int, lbase:int) -> int =
  let woff = w22_gs_law_check_c430fb_rd_u64(lbase, 16) in
  let wlen = w22_gs_law_check_c430fb_rd_u64(lbase, 24) in
  let moff = w22_gs_law_check_c430fb_rd_u64(lbase, 32) in
  let mlen = w22_gs_law_check_c430fb_rd_u64(lbase, 40) in
  let froff = w22_gs_law_check_c430fb_rd_u64(lbase, 48) in
  let frlen = w22_gs_law_check_c430fb_rd_u64(lbase, 56) in
  let act = wlen > 0 ? eval_expr_val(st, woff, wlen) : 1 in
  act != 1 ? 0 :
  let mv = mlen > 0 ? eval_expr_val(st, moff, mlen) : 1 in
  mv == 0 ? 1 :
  let fv = frlen > 0 ? eval_expr_val(st, froff, frlen) : 0 in
  fv == 1 ? 2 : 0;

/// Eval witness step (acc, i, st) -> int.
fn eval_witness_step(acc:int, i:int, st:int) -> int =
  let wbase = st + 188416 + i * 96 in
  let loff = w22_gs_law_check_c430fb_rd_u64(wbase, 0) in
  let llen = w22_gs_law_check_c430fb_rd_u64(wbase, 8) in
  let aoff = w22_gs_law_check_c430fb_rd_u64(wbase, 16) in
  let alen = w22_gs_law_check_c430fb_rd_u64(wbase, 24) in
  let es = w22_gs_law_check_c430fb_rd_u64(wbase, 32) in
  let ec = w22_gs_law_check_c430fb_rd_u64(wbase, 40) in
  let exp_pass = w22_gs_law_check_c430fb_rd_u64(wbase, 48) in
  let foff = w22_gs_law_check_c430fb_rd_u64(wbase, 56) in
  let flen = w22_gs_law_check_c430fb_rd_u64(wbase, 64) in
  let lineno = w22_gs_law_check_c430fb_rd_u64(wbase, 72) in
  let u0 = w22_gs_law_check_c430fb_wr_u64(st, 32, w22_gs_law_check_c430fb_rd_u64(st, 32) + 1) + w22_gs_law_check_c430fb_wr_u64(st, 128, es) + w22_gs_law_check_c430fb_wr_u64(st, 136, ec) in
  let lidx = lookup_law(st, loff, llen) in
  lidx < 0 ? (
    let s = vbegin(st) in
    let v0 = vput_tag_law(st) + vput_mem(st, st + loff, llen) + vput_file_loc(st, foff, flen, lineno) in
    let v1 = vput_reason_eq(st) + vput_byte(st, 117) + vput_byte(st, 110) + vput_byte(st, 100) + vput_byte(st, 101) + vput_byte(st, 102) + vput_byte(st, 105) + vput_byte(st, 110) + vput_byte(st, 101) + vput_byte(st, 100) + vput_byte(st, 95) + vput_byte(st, 108) + vput_byte(st, 97) + vput_byte(st, 119) in
    acc + vcommit(st, s + (u0 + v0 + v1) * 0) * 0 + 1
  ) :
  let lbase = st + 155648 + lidx * 128 in
  let moff = w22_gs_law_check_c430fb_rd_u64(lbase, 32) in
  let mlen = w22_gs_law_check_c430fb_rd_u64(lbase, 40) in
  let froff = w22_gs_law_check_c430fb_rd_u64(lbase, 48) in
  let frlen = w22_gs_law_check_c430fb_rd_u64(lbase, 56) in
  let code = eval_law_clauses(st + u0 * 0, lbase) in
  let actual_pass = code == 0 ? 1 : 0 in
  actual_pass == exp_pass ? (acc + 1) :
  let s = vbegin(st) in
  let v0 = vput_tag_law(st) + vput_mem(st, st + loff, llen) in
  let v1 = vput_byte(st, 32) + vput_byte(st, 119) + vput_byte(st, 105) + vput_byte(st, 116) + vput_byte(st, 110) + vput_byte(st, 101) + vput_byte(st, 115) + vput_byte(st, 115) + vput_byte(st, 61) + vput_byte(st, 40) + vput_mem(st, st + aoff, alen) + vput_byte(st, 41) in
  let v2 = vput_byte(st, 32) + vput_byte(st, 101) + vput_byte(st, 120) + vput_byte(st, 112) + vput_byte(st, 101) + vput_byte(st, 99) + vput_byte(st, 116) + vput_byte(st, 101) + vput_byte(st, 100) + vput_byte(st, 61) in
  let v3 = exp_pass == 1 ? (vput_byte(st, 112) + vput_byte(st, 97) + vput_byte(st, 115) + vput_byte(st, 115)) : (vput_byte(st, 102) + vput_byte(st, 97) + vput_byte(st, 105) + vput_byte(st, 108)) in
  let v4 = vput_byte(st, 32) + vput_byte(st, 97) + vput_byte(st, 99) + vput_byte(st, 116) + vput_byte(st, 117) + vput_byte(st, 97) + vput_byte(st, 108) + vput_byte(st, 61) in
  let v5 = actual_pass == 1 ? (vput_byte(st, 112) + vput_byte(st, 97) + vput_byte(st, 115) + vput_byte(st, 115)) : (vput_byte(st, 102) + vput_byte(st, 97) + vput_byte(st, 105) + vput_byte(st, 108)) in
  let v6 = vput_reason_eq(st) + (
    code == 1 ? (vput_byte(st, 109) + vput_byte(st, 117) + vput_byte(st, 115) + vput_byte(st, 116) + vput_byte(st, 95) + vput_byte(st, 102) + vput_byte(st, 97) + vput_byte(st, 105) + vput_byte(st, 108) + vput_byte(st, 101) + vput_byte(st, 100) + vput_byte(st, 40) + vput_mem(st, st + moff, mlen) + vput_byte(st, 41)) :
    code == 2 ? (vput_byte(st, 102) + vput_byte(st, 111) + vput_byte(st, 114) + vput_byte(st, 98) + vput_byte(st, 105) + vput_byte(st, 100) + vput_byte(st, 95) + vput_byte(st, 109) + vput_byte(st, 97) + vput_byte(st, 116) + vput_byte(st, 99) + vput_byte(st, 104) + vput_byte(st, 101) + vput_byte(st, 100) + vput_byte(st, 40) + vput_mem(st, st + froff, frlen) + vput_byte(st, 41)) :
    (vput_byte(st, 111) + vput_byte(st, 107))
  ) in
  acc + vcommit(st, s + (v0 + v1 + v2 + v3 + v4 + v5 + v6) * 0) * 0 + 1;

/// W22 gs law check c430fb find node step (acc, i, st) -> int.
fn w22_gs_law_check_c430fb_find_node_step(acc:int, i:int, st:int) -> int =
  acc != 0 ? acc :
  let base = st + 983040 + i * 16 in
  let off = w22_gs_law_check_c430fb_rd_u64(base, 0) in
  let len = w22_gs_law_check_c430fb_rd_u64(base, 8) in
  let qp = w22_gs_law_check_c430fb_rd_u64(st, 232) in
  let qn = w22_gs_law_check_c430fb_rd_u64(st, 224) in
  eq_bytes(st, st + off, len, qp, qn) == 1 ? (i + 1) : 0;

/// Intern node (st, off, len) -> int.
fn intern_node(st:int, off:int, len:int) -> int =
  let nn = w22_gs_law_check_c430fb_rd_u64(st, 520) in
  let u0 = w22_gs_law_check_c430fb_wr_u64(st, 224, len) + w22_gs_law_check_c430fb_wr_u64(st, 232, st + off) in
  let f = nn <= 0 ? 0 : iterate(w22_gs_law_check_c430fb_find_node_step, nn + u0 * 0, 0, st) in
  f > 0 ? (f - 1) :
  let base = st + 983040 + nn * 16 in
  let u1 = w22_gs_law_check_c430fb_wr_u64(base, 0, off) + w22_gs_law_check_c430fb_wr_u64(base, 8, len) + w22_gs_law_check_c430fb_wr_u64(st, 520, nn + 1) in
  nn + u1 * 0;

/// Bfs init step (acc, i, st) -> int.
fn bfs_init_step(acc:int, i:int, st:int) -> int =
  w22_gs_law_check_c430fb_wr_u64(st + 1015808 + i * 8, 0, 0 - 1) * 0 + acc + 1;

/// Bfs expand step (acc, i, st) -> int.
fn bfs_expand_step(acc:int, i:int, st:int) -> int =
  let found = w22_gs_law_check_c430fb_rd_u64(st, 544) in
  found != 0 ? acc :
  let cur_id = w22_gs_law_check_c430fb_rd_u64(st, 552) in
  let dst_id = w22_gs_law_check_c430fb_rd_u64(st, 560) in
  let cbase = st + 983040 + cur_id * 16 in
  let coff = w22_gs_law_check_c430fb_rd_u64(cbase, 0) in
  let clen = w22_gs_law_check_c430fb_rd_u64(cbase, 8) in
  let ebase = st + 385024 + i * 32 in
  let es_off = w22_gs_law_check_c430fb_rd_u64(ebase, 0) in
  let es_len = w22_gs_law_check_c430fb_rd_u64(ebase, 8) in
  eq_bytes(st, st + coff, clen, st + es_off, es_len) == 0 ? acc :
  let nid = intern_node(st, w22_gs_law_check_c430fb_rd_u64(ebase, 16), w22_gs_law_check_c430fb_rd_u64(ebase, 24)) in
  let par = w22_gs_law_check_c430fb_rd_u64(st + 1015808 + nid * 8, 0) in
  par >= 0 ? acc :
  let u0 = w22_gs_law_check_c430fb_wr_u64(st + 1015808 + nid * 8, 0, cur_id) in
  let qt = w22_gs_law_check_c430fb_rd_u64(st, 536) in
  let u1 = w22_gs_law_check_c430fb_wr_u64(st + 1024000 + qt * 8, 0, nid) + w22_gs_law_check_c430fb_wr_u64(st, 536, qt + 1) in
  let u2 = nid == dst_id ? w22_gs_law_check_c430fb_wr_u64(st, 544, 1) : 0 in
  acc + (u0 + u1 + u2) * 0 + 1;

/// Bfs loop step (acc, i, st) -> int.
fn bfs_loop_step(acc:int, i:int, st:int) -> int =
  let found = w22_gs_law_check_c430fb_rd_u64(st, 544) in
  found != 0 ? acc :
  let qh = w22_gs_law_check_c430fb_rd_u64(st, 528) in
  let qt = w22_gs_law_check_c430fb_rd_u64(st, 536) in
  qh >= qt ? acc :
  let cur_id = w22_gs_law_check_c430fb_rd_u64(st + 1024000 + qh * 8, 0) in
  let u0 = w22_gs_law_check_c430fb_wr_u64(st, 528, qh + 1) + w22_gs_law_check_c430fb_wr_u64(st, 552, cur_id) in
  let ne = w22_gs_law_check_c430fb_rd_u64(st, 72) in
  let u1 = ne <= 0 ? 0 : iterate(bfs_expand_step, ne + u0 * 0, 0, st) in
  acc + u1 * 0 + 1;

/// Build path step (acc, i, st) -> int.
fn build_path_step(acc:int, i:int, st:int) -> int =
  (acc & 1) == 1 ? acc :
  let cnt = acc >> 1 in
  let cur = w22_gs_law_check_c430fb_rd_u64(st, 568) in
  let src_id = w22_gs_law_check_c430fb_rd_u64(st, 576) in
  let u0 = w22_gs_law_check_c430fb_wr_u64(st + 1032192 + cnt * 8, 0, cur) in
  cur == src_id ? (((cnt + 1) << 1) + 1 + u0 * 0) :
  let par = w22_gs_law_check_c430fb_rd_u64(st + 1015808 + cur * 8, 0) in
  let u1 = w22_gs_law_check_c430fb_wr_u64(st, 568, par) in
  ((cnt + 1) << 1) + (u0 + u1) * 0;

/// Emit path step (acc, i, st) -> int.
fn emit_path_step(acc:int, i:int, st:int) -> int =
  let plen = w22_gs_law_check_c430fb_rd_u64(st, 584) in
  let nid = w22_gs_law_check_c430fb_rd_u64(st + 1032192 + (plen - 1 - i) * 8, 0) in
  let base = st + 983040 + nid * 16 in
  let u0 = i > 0 ? (vput_byte(st, 45) + vput_byte(st, 62)) : 0 in
  let u1 = vput_mem(st, st + w22_gs_law_check_c430fb_rd_u64(base, 0), w22_gs_law_check_c430fb_rd_u64(base, 8)) in
  acc + (u0 + u1) * 0 + 1;

/// Check forbid after bfs (st, soff, slen, doff, dlen) -> int.
fn check_forbid_after_bfs(st:int, soff:int, slen:int, doff:int, dlen:int) -> int =
  w22_gs_law_check_c430fb_rd_u64(st, 544) == 0 ? 1 :
  let dst_id = w22_gs_law_check_c430fb_rd_u64(st, 560) in
  let u6 = w22_gs_law_check_c430fb_wr_u64(st, 568, dst_id) in
  let plen = iterate(build_path_step, 512 + u6 * 0, 0, st) >> 1 in
  let u7 = w22_gs_law_check_c430fb_wr_u64(st, 584, plen) in
  let s = vbegin(st) in
  let v0 = vput_tag_topo(st) + vput_mem(st, st + soff, slen) + vput_byte(st, 33) + vput_byte(st, 45) + vput_byte(st, 62) + vput_mem(st, st + doff, dlen) in
  let v1 = vput_byte(st, 32) + vput_byte(st, 112) + vput_byte(st, 97) + vput_byte(st, 116) + vput_byte(st, 104) + vput_byte(st, 61) in
  let v2 = iterate(emit_path_step, plen + (u7 + v0 + v1) * 0, 0, st) in
  vcommit(st, s + v2 * 0) * 0 + 1;

/// Check forbid step (acc, i, st) -> int.
fn check_forbid_step(acc:int, i:int, st:int) -> int =
  let fbase = st + 450560 + i * 32 in
  let soff = w22_gs_law_check_c430fb_rd_u64(fbase, 0) in
  let slen = w22_gs_law_check_c430fb_rd_u64(fbase, 8) in
  let doff = w22_gs_law_check_c430fb_rd_u64(fbase, 16) in
  let dlen = w22_gs_law_check_c430fb_rd_u64(fbase, 24) in
  let u0 = w22_gs_law_check_c430fb_wr_u64(st, 520, 0) in
  let src_id = intern_node(st, soff, slen + u0 * 0) in
  let dst_id = intern_node(st, doff, dlen) in
  let u1 = iterate(bfs_init_step, 512, 0, st) in
  let u2 = w22_gs_law_check_c430fb_wr_u64(st + 1015808 + src_id * 8, 0, src_id) in
  let u3 = w22_gs_law_check_c430fb_wr_u64(st + 1024000, 0, src_id) in
  let u4 = w22_gs_law_check_c430fb_wr_u64(st, 528, 0) + w22_gs_law_check_c430fb_wr_u64(st, 536, 1) + w22_gs_law_check_c430fb_wr_u64(st, 544, src_id == dst_id ? 1 : 0) + w22_gs_law_check_c430fb_wr_u64(st, 560, dst_id) + w22_gs_law_check_c430fb_wr_u64(st, 576, src_id) in
  let u5 = iterate(bfs_loop_step, 512 + (u1 + u2 + u3 + u4) * 0, 0, st) in
  acc + check_forbid_after_bfs(st + u5 * 0, soff, slen, doff, dlen);

effect(write, mmap)
/// Write json str step (acc, i, st) -> int.
fn write_json_str_step(acc:int, i:int, st:int) -> int =
  let ptr = w22_gs_law_check_c430fb_rd_u64(st, 240) in
  let c = buf_byte(ptr, i) in
  let u0 = buf_set_byte(st, 250, 92) in
  let w = (c == 34 || c == 92) ? (sys_write(1, st + 250 + u0 * 0, 1) + sys_write(1, ptr + i, 1)) : sys_write(1, ptr + i, 1) in
  acc + w * 0 + 1;

effect(write, mmap)
/// Write json str (st, ptr, n) -> int.
fn write_json_str(st:int, ptr:int, n:int) -> int =
  let uq = buf_set_byte(st, 251, 34) in
  let u0 = sys_write(1, st + 251 + uq * 0, 1) + w22_gs_law_check_c430fb_wr_u64(st, 240, ptr) in
  let u1 = n <= 0 ? 0 : iterate(write_json_str_step, n + u0 * 0, 0, st) in
  sys_write(1, st + 251, 1) + u1 * 0;

effect(write, mmap)
/// Emit viol plain step (acc, i, st) -> int.
fn emit_viol_plain_step(acc:int, i:int, st:int) -> int =
  let base = st + 483328 + i * 16 in
  let off = w22_gs_law_check_c430fb_rd_u64(base, 0) in
  let len = w22_gs_law_check_c430fb_rd_u64(base, 8) in
  acc + sys_write(1, st + off, len) + sys_write(1, "\n", 1);

effect(write, mmap)
/// Emit viol json step (acc, i, st) -> int.
fn emit_viol_json_step(acc:int, i:int, st:int) -> int =
  let base = st + 483328 + i * 16 in
  let off = w22_gs_law_check_c430fb_rd_u64(base, 0) in
  let len = w22_gs_law_check_c430fb_rd_u64(base, 8) in
  let u0 = i > 0 ? sys_write(1, ", ", 2) : 0 in
  let u1 = write_json_str(st, st + off, len) in
  acc + u0 + u1;

effect(write, exit_group, mmap)
/// W22 gs law check c430fb emit report (st) -> int.
fn w22_gs_law_check_c430fb_emit_report(st:int) -> int =
  let jmode = w22_gs_law_check_c430fb_rd_u64(st, 0) in
  let nfiles = w22_gs_law_check_c430fb_rd_u64(st, 8) in
  let ce = w22_gs_law_check_c430fb_rd_u64(st, 16) in
  let cl = w22_gs_law_check_c430fb_rd_u64(st, 24) in
  let cw = w22_gs_law_check_c430fb_rd_u64(st, 32) in
  let ct = w22_gs_law_check_c430fb_rd_u64(st, 40) in
  let nv = w22_gs_law_check_c430fb_rd_u64(st, 88) in
  let ok = nv == 0 ? 1 : 0 in
  jmode == 1 ? (
    let w0 = sys_write(1, "{\"ok\": ", 7) in
    let w1 = ok == 1 ? sys_write(1, "true", 4) : sys_write(1, "false", 5) in
    let w2 = sys_write(1, ", \"files\": ", 11) + sys_write_i64(1, nfiles) in
    let w3 = sys_write(1, ", \"checked\": {\"enums\": ", 23) + sys_write_i64(1, ce) in
    let w4 = sys_write(1, ", \"laws\": ", 10) + sys_write_i64(1, cl) in
    let w5 = sys_write(1, ", \"witnesses\": ", 15) + sys_write_i64(1, cw) in
    let w6 = sys_write(1, ", \"topology_rules\": ", 20) + sys_write_i64(1, ct) in
    let w7 = sys_write(1, "}, \"violations\": [", 18) in
    let w8 = nv <= 0 ? 0 : iterate(emit_viol_json_step, nv, 0, st) in
    let w9 = sys_write(1, "]}\n", 3) in
    sys_exit(ok == 1 ? 0 : 1) + (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9) * 0
  ) :
  ok == 1 ? (
    let w0 = sys_write(1, "GS_LAW_CHECK=PASS files=", 24) + sys_write_i64(1, nfiles) in
    let w1 = sys_write(1, " enums=", 7) + sys_write_i64(1, ce) in
    let w2 = sys_write(1, " laws=", 6) + sys_write_i64(1, cl) in
    let w3 = sys_write(1, " witnesses=", 11) + sys_write_i64(1, cw) in
    let w4 = sys_write(1, " topology=", 10) + sys_write_i64(1, ct) in
    let w5 = sys_write(1, " violations=0\n", 14) in
    sys_exit(0) + (w0 + w1 + w2 + w3 + w4 + w5) * 0
  ) :
  let w0 = nv <= 0 ? 0 : iterate(emit_viol_plain_step, nv, 0, st) in
  let w1 = sys_write(1, "GS_LAW_CHECK=FAIL files=", 24) + sys_write_i64(1, nfiles) in
  let w2 = sys_write(1, " violations=", 12) + sys_write_i64(1, nv) + sys_write(1, "\n", 1) in
  sys_exit(1) + (w0 + w1 + w2) * 0;

effect(openat, read, close, write, mmap, exit_group)
/// Parse args step (acc, i, st) -> int.
fn parse_args_step(acc:int, i:int, st:int) -> int =
  acc != 0 ? acc :
  let rc = read_and_parse_file(st, cli_argv_ptr(2 + i)) in
  rc;

/// Run witnesses (st) -> int.
fn run_witnesses(st:int) -> int =
  let nw = w22_gs_law_check_c430fb_rd_u64(st, 64) in
  nw <= 0 ? 0 : iterate(eval_witness_step, nw, 0, st);

/// Run forbids (st) -> int.
fn run_forbids(st:int) -> int =
  let nf = w22_gs_law_check_c430fb_rd_u64(st, 80) in
  nf <= 0 ? 0 : iterate(check_forbid_step, nf, 0, st);

effect(openat, read, close, write, mmap, exit_group)
/// Entry point for gs_law_check.
fn main(argc_dummy:int) -> int =
  let argc = cli_argc() in
  argc < 3 ? sys_exit(2) :
  let st = sys_mmap_rw(1048576) in
  let jp = cli_argv_ptr(1) in
  let jmode = buf_byte(jp, 0) == 49 ? 1 : 0 in
  let nfiles = argc - 2 in
  let u0 = w22_gs_law_check_c430fb_wr_u64(st, 0, jmode) + w22_gs_law_check_c430fb_wr_u64(st, 8, nfiles) + w22_gs_law_check_c430fb_wr_u64(st, 96, 524288) + w22_gs_law_check_c430fb_wr_u64(st, 104, 786432) in
  let err = iterate(parse_args_step, nfiles + u0 * 0, 0, st) in
  err != 0 ? sys_exit(2) :
  let u1 = run_witnesses(st) in
  let u2 = run_forbids(st + u1 * 0) in
  w22_gs_law_check_c430fb_emit_report(st + u2 * 0);
