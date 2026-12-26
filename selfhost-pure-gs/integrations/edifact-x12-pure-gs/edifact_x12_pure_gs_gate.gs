// Autonomous deterministic Pure-GS zero-libc UN/EDIFACT & ANSI X12 EDI envelope security guard.
// Strict linear s:ints: no recursion, no nested iterate, single-use bindings.
// No signed i32 bit-31 shifts.
//
// Buffer layout (--geo 8192,0,0 --region-result):
//   s[0..2047]    : scratch EDI input bytes (0..255)
//   s[1000]       : ok (1/0)
//   s[1001]       : err_code (0=OK)
//   s[1002]       : kind (1=EDIFACT, 2=X12)
//   s[1003]       : seg_count
//   s[1004]       : msg_count (UNH/UNT or ST/SE)
//   s[1005]       : grp_count (GS/GE)
//   s[1006]       : has_una
//   s[1007]       : comp_sep
//   s[1008]       : elem_sep
//   s[1009]       : rel_char
//   s[1010]       : seg_term
//   s[2100..2131] : seg_start[0..31]
//   s[2140..2171] : seg_end[0..31]
//   s[2200..2246] : scanner / envelope state scratch
//   s[2500..2543] : per-check diagnostic err_code (0..43)
//   s[7936..7943] : summary ABI
//     7936: overall_ok, 7937: passed, 7938: total (44), 7939: first_fail
//     7940: edifact_ok (0..21), 7941: x12_hdr_ok (22..31), 7942: x12_env_ok (32..43)
//     7943: magic (0x45444958 = 1162103128 "EDIX")
//   s[7944..7987] : per-check PASS flags (0..43)

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);
fn set_err(s:ints, code:int) -> ints = w(w(s, 1000, 0), 1001, code);

fn reset_res(s:ints) -> ints =
  w(w(w(w(w(w(w(w(w(w(w(s,
    1000, 0), 1001, 0), 1002, 0), 1003, 0),
    1004, 0), 1005, 0), 1006, 0), 1007, 0),
    1008, 0), 1009, 0), 1010, 0);

fn reset_scan(s:ints) -> ints =
  w(w(w(w(w(w(s, 2200, 0), 2201, 0), 2202, 0), 2203, 0), 2204, 0), 2205, 0);

fn reset_edi_st(s:ints) -> ints =
  w(w(w(w(w(w(w(w(w(s,
    2210, 0), 2211, 0), 2212, 0),
    2213, 0), 2214, 0), 2215, 0),
    2216, 0), 2217, 0), 2218, 0);

fn reset_x12_st(s:ints) -> ints =
  w(w(w(w(w(w(w(w(w(w(w(w(w(s,
    2220, 0), 2221, 0), 2222, 0),
    2223, 0), 2224, 0), 2225, 0), 2226, 0), 2227, 0),
    2228, 0), 2229, 0), 2230, 0), 2231, 0), 2232, 0);

fn clr_step(s:ints, i:int, base:int) -> ints = w(s, base + i, 0);
fn clr_buf(s:ints, n:int) -> ints = iterate(clr_step, n, s, 0);

fn __l_rec3(s:ints, idx:int, ok:int, err:int, cur_passed:int, cur_total:int, cur_ff:int) -> ints =
  w(w(w(w(w(s,
    7944 + idx, ok),
    2500 + idx, err),
    7937, cur_passed + ok),
    7938, cur_total + 1),
    7939, (ok == 0 && cur_ff == -1) ? idx : cur_ff);

fn rec(s:ints, idx:int, ok:int) -> ints =
  __l_rec3(s, idx, ok, r(s, 1001), r(s, 7937), r(s, 7938), r(s, 7939));

fn chk_err(s:ints, idx:int, exp_err:int) -> ints =
  rec(s, idx, (r(s, 1000) == 0 && r(s, 1001) == exp_err) ? 1 : 0);

fn chk_edi(s:ints, idx:int, segs:int, msgs:int, has_una:int) -> ints =
  rec(s, idx, (r(s, 1000) == 1 && r(s, 1002) == 1 && r(s, 1003) == segs && r(s, 1004) == msgs && r(s, 1006) == has_una) ? 1 : 0);

fn chk_x12(s:ints, idx:int, segs:int, grps:int, msgs:int) -> ints =
  rec(s, idx, (r(s, 1000) == 1 && r(s, 1002) == 2 && r(s, 1003) == segs && r(s, 1005) == grps && r(s, 1004) == msgs) ? 1 : 0);

fn is_printable(b:int) -> int = (b >= 32 && b <= 126) ? 1 : 0;

fn cmp_step(s:ints, i:int, o1:int, o2:int) -> ints =
  r(s, o1 + i) == r(s, o2 + i) ? s : w(s, 2240, 0);

fn eq_slice_s(s:ints, o1:int, l1:int, o2:int, l2:int) -> ints =
  l1 != l2 ? w(s, 2240, 0) :
  iterate(cmp_step, l1, w(s, 2240, 1), o1, o2);

fn eq3(s:ints, off:int, a:int, b:int, c:int) -> int =
  (r(s, off) == a && r(s, off + 1) == b && r(s, off + 2) == c) ? 1 : 0;

fn __l_elem_esc(s:ints, cur:int, target:int) -> ints =
  let s1 = w(s, 2245, 0) in
  cur == target ? w(s1, 2242, r(s1, 2242) + 1) : s1;

fn __l_elem_rel(s:ints, cur:int, target:int) -> ints =
  let s1 = w(s, 2245, 1) in
  cur == target ? w(s1, 2242, r(s1, 2242) + 1) : s1;

fn __l_elem_sep(s:ints, base:int, i:int, next:int, target:int) -> ints =
  let s1 = w(s, 2244, next) in
  next == target ? w(w(s1, 2241, base + i + 1), 2243, 1) : s1;

fn __l_elem_step2(s:ints, i:int, base:int, sep:int, rel:int, target:int, cur:int, esc:int, b:int) -> ints =
  esc == 1 ? __l_elem_esc(s, cur, target) :
  (rel >= 0 && b == rel) ? __l_elem_rel(s, cur, target) :
  b == sep ? __l_elem_sep(s, base, i, cur + 1, target) :
  cur == target ? w(s, 2242, r(s, 2242) + 1) : s;

fn elem_step(s:ints, i:int, base:int, sep:int, rel:int, target:int) -> ints =
  __l_elem_step2(s, i, base, sep, rel, target, r(s, 2244), r(s, 2245), r(s, base + i));

fn find_elem_s(s:ints, start:int, end:int, sep:int, rel:int, target:int) -> ints =
  iterate(elem_step, end - start,
    w(w(w(w(w(s, 2241, start), 2242, 0), 2243, target == 0 ? 1 : 0), 2244, 0), 2245, 0),
    start, sep, rel, target);

fn __l_uint_step2(s:ints, b:int, cur:int) -> ints =
  cur < 0 ? s :
  (b < 48 || b > 57) ? w(s, 2246, -1) :
  cur > 100000 ? w(s, 2246, -1) :
  w(s, 2246, (cur * 10) + (b - 48));

fn uint_step(s:ints, i:int, off:int) -> ints =
  __l_uint_step2(s, r(s, off + i), r(s, 2246));

fn parse_uint_s(s:ints, off:int, len:int) -> ints =
  len <= 0 ? w(s, 2246, -1) :
  iterate(uint_step, len, w(s, 2246, 0), off);

fn __l_scan2(s:ints, pos:int, b:int, term:int, rel:int, esc:int, in_seg:int, slen:int, scnt:int) -> ints =
  is_printable(b) == 0 ? w(s, 2205, 10) :
  esc == 1 ?
    (slen >= 256 ? w(s, 2205, 11) : w(w(w(s, 2203, 0), 2202, 1), 2204, slen + 1)) :
  (rel >= 0 && b == rel) ?
    (slen >= 256 ? w(s, 2205, 11) : w(w(w(s, 2203, 1), 2202, 1), 2204, slen + 1)) :
  b == term ?
    (in_seg == 0 ? w(s, 2205, 13) :
     scnt >= 32 ? w(s, 2205, 12) :
     w(w(w(w(s, 2100 + scnt, pos - slen), 2140 + scnt, pos), 2201, scnt + 1), 2202, 0)) :
  in_seg == 0 ?
    w(w(w(s, 2202, 1), 2204, 1), 2200, pos) :
  (slen >= 256 ? w(s, 2205, 11) : w(s, 2204, slen + 1));

fn scan_step(s:ints, i:int, start_off:int, term:int, rel:int) -> ints =
  r(s, 2205) != 0 ? s :
  __l_scan2(s, start_off + i, r(s, start_off + i), term, rel,
    r(s, 2203), r(s, 2202), r(s, 2204), r(s, 2201));

// === UN/EDIFACT handlers ===
fn __l_edi_unb2(s:ints) -> ints =
  (r(s, 2243) == 0 || r(s, 2242) == 0) ? set_err(s, 104) :
  w(w(w(s, 2210, 1), 2211, r(s, 2241)), 2212, r(s, 2242));

fn __l_edi_unb(s:ints, i:int, st:int, en:int, elem:int, rel:int) -> ints =
  (i != 0 || r(s, 2210) == 1) ? set_err(s, 105) :
  __l_edi_unb2(find_elem_s(s, st, en, elem, rel, 5));

fn __l_edi_unh2(s:ints, i:int) -> ints =
  (r(s, 2243) == 0 || r(s, 2242) == 0) ? set_err(s, 106) :
  w(w(w(w(s, 2213, 1), 2214, r(s, 2241)), 2215, r(s, 2242)), 2216, i);

fn __l_edi_unh(s:ints, i:int, st:int, en:int, elem:int, rel:int) -> ints =
  r(s, 2213) == 1 ? set_err(s, 106) :
  __l_edi_unh2(find_elem_s(s, st, en, elem, rel, 1), i);

fn __l_edi_unt3(s:ints) -> ints =
  r(s, 2240) == 0 ? set_err(s, 107) :
  w(w(s, 2213, 0), 2217, r(s, 2217) + 1);

fn __l_edi_unt2b(s:ints) -> ints =
  r(s, 2243) == 0 ? set_err(s, 107) :
  __l_edi_unt3(eq_slice_s(s, r(s, 2241), r(s, 2242), r(s, 2214), r(s, 2215)));

fn __l_edi_unt2(s:ints, st:int, en:int, elem:int, rel:int, exp_cnt:int) -> ints =
  r(s, 2246) != exp_cnt ? set_err(s, 107) :
  __l_edi_unt2b(find_elem_s(s, st, en, elem, rel, 2));

fn __l_edi_unt1b(s:ints, st:int, en:int, elem:int, rel:int, exp_cnt:int) -> ints =
  r(s, 2243) == 0 ? set_err(s, 107) :
  __l_edi_unt2(parse_uint_s(s, r(s, 2241), r(s, 2242)), st, en, elem, rel, exp_cnt);

fn __l_edi_unt(s:ints, i:int, st:int, en:int, elem:int, rel:int) -> ints =
  r(s, 2213) == 0 ? set_err(s, 107) :
  __l_edi_unt1b(find_elem_s(s, st, en, elem, rel, 1), st, en, elem, rel, (i - r(s, 2216)) + 1);

fn __l_edi_unz3(s:ints) -> ints =
  r(s, 2240) == 0 ? set_err(s, 108) :
  w(s, 2218, 1);

fn __l_edi_unz2b(s:ints) -> ints =
  r(s, 2243) == 0 ? set_err(s, 108) :
  __l_edi_unz3(eq_slice_s(s, r(s, 2241), r(s, 2242), r(s, 2211), r(s, 2212)));

fn __l_edi_unz2(s:ints, st:int, en:int, elem:int, rel:int) -> ints =
  r(s, 2246) != r(s, 2217) ? set_err(s, 108) :
  __l_edi_unz2b(find_elem_s(s, st, en, elem, rel, 2));

fn __l_edi_unz1b(s:ints, st:int, en:int, elem:int, rel:int) -> ints =
  r(s, 2243) == 0 ? set_err(s, 108) :
  __l_edi_unz2(parse_uint_s(s, r(s, 2241), r(s, 2242)), st, en, elem, rel);

fn __l_edi_unz(s:ints, st:int, en:int, elem:int, rel:int) -> ints =
  r(s, 2213) == 1 ? set_err(s, 108) :
  __l_edi_unz1b(find_elem_s(s, st, en, elem, rel, 1), st, en, elem, rel);

fn __l_edi_seg2(s:ints, i:int, st:int, en:int, elem:int, rel:int) -> ints =
  (en - st) < 3 ? set_err(s, 110) :
  r(s, 2218) == 1 ? set_err(s, 105) :
  eq3(s, st, 85, 78, 66) == 1 ? __l_edi_unb(s, i, st, en, elem, rel) :
  r(s, 2210) == 0 ? set_err(s, 104) :
  eq3(s, st, 85, 78, 72) == 1 ? __l_edi_unh(s, i, st, en, elem, rel) :
  eq3(s, st, 85, 78, 84) == 1 ? __l_edi_unt(s, i, st, en, elem, rel) :
  eq3(s, st, 85, 78, 90) == 1 ? __l_edi_unz(s, st, en, elem, rel) :
  s;

fn edi_seg_step(s:ints, i:int, elem:int, rel:int) -> ints =
  r(s, 1000) == 0 ? s :
  __l_edi_seg2(s, i, r(s, 2100 + i), r(s, 2140 + i), elem, rel);

fn __l_edi_done(s:ints, scnt:int, has_una:int, comp:int, elem:int, rel:int) -> ints =
  r(s, 1000) == 0 ? s :
  r(s, 2218) == 0 ? set_err(s, 109) :
  w(w(w(w(w(w(w(w(w(s,
    1000, 1), 1001, 0), 1002, 1),
    1003, scnt), 1004, r(s, 2217)), 1006, has_una),
    1007, comp), 1008, elem), 1009, rel);

fn __l_edi_val2(s:ints, scnt:int, has_una:int, comp:int, elem:int, rel:int) -> ints =
  scnt < 2 ? set_err(s, 104) :
  __l_edi_done(iterate(edi_seg_step, scnt, w(s, 1000, 1), elem, rel), scnt, has_una, comp, elem, rel);

fn __l_edi_validate(s:ints, has_una:int, comp:int, elem:int, rel:int) -> ints =
  (r(s, 2205) != 0 || r(s, 2202) != 0) ? set_err(s, 103) :
  __l_edi_val2(s, r(s, 2201), has_una, comp, elem, rel);

fn __l_edi_scan(s:ints, total_len:int, start_off:int, has_una:int, comp:int, elem:int, rel:int, term:int) -> ints =
  __l_edi_validate(
    iterate(scan_step, total_len - start_off, reset_edi_st(reset_scan(s)), start_off, term, rel),
    has_una, comp, elem, rel);

fn __l_edi_una(s:ints, total_len:int, comp:int, elem:int, dec:int, rel:int, res:int, term:int) -> ints =
  (is_printable(comp) == 0 || is_printable(elem) == 0 || is_printable(dec) == 0 ||
   is_printable(rel) == 0 || is_printable(res) == 0 || is_printable(term) == 0) ? set_err(s, 102) :
  (comp == elem || comp == rel || comp == term || elem == rel || elem == term || rel == term) ? set_err(s, 102) :
  __l_edi_scan(s, total_len, 9, 1, comp, elem, rel, term);

fn __l_parse_edi(s:ints, total_len:int) -> ints =
  total_len < 3 ? set_err(s, 101) :
  eq3(s, 0, 85, 78, 65) == 1 ?
    (total_len < 9 ? set_err(s, 102) :
     __l_edi_una(s, total_len, r(s, 3), r(s, 4), r(s, 5), r(s, 6), r(s, 7), r(s, 8))) :
  __l_edi_scan(s, total_len, 0, 0, 58, 43, 63, 39);

fn parse_edi(s:ints, total_len:int) -> ints =
  __l_parse_edi(reset_res(s), total_len);

// === ANSI X12 handlers ===
fn __l_x12_gs2(s:ints) -> ints =
  (r(s, 2243) == 0 || r(s, 2242) == 0) ? set_err(s, 206) :
  w(w(w(w(s, 2223, 1), 2224, r(s, 2241)), 2225, r(s, 2242)), 2226, 0);

fn __l_x12_gs(s:ints, st:int, en:int, elem:int) -> ints =
  r(s, 2223) == 1 ? set_err(s, 206) :
  __l_x12_gs2(find_elem_s(s, st, en, elem, -1, 6));

fn __l_x12_st2(s:ints, i:int) -> ints =
  (r(s, 2243) == 0 || r(s, 2242) == 0) ? set_err(s, 207) :
  w(w(w(w(s, 2228, 1), 2229, r(s, 2241)), 2230, r(s, 2242)), 2231, i);

fn __l_x12_st(s:ints, i:int, st:int, en:int, elem:int) -> ints =
  (r(s, 2223) == 0 || r(s, 2228) == 1) ? set_err(s, 207) :
  __l_x12_st2(find_elem_s(s, st, en, elem, -1, 2), i);

fn __l_x12_se3(s:ints) -> ints =
  r(s, 2240) == 0 ? set_err(s, 208) :
  w(w(s, 2228, 0), 2226, r(s, 2226) + 1);

fn __l_x12_se2b(s:ints) -> ints =
  r(s, 2243) == 0 ? set_err(s, 208) :
  __l_x12_se3(eq_slice_s(s, r(s, 2241), r(s, 2242), r(s, 2229), r(s, 2230)));

fn __l_x12_se2(s:ints, st:int, en:int, elem:int, exp_cnt:int) -> ints =
  r(s, 2246) != exp_cnt ? set_err(s, 208) :
  __l_x12_se2b(find_elem_s(s, st, en, elem, -1, 2));

fn __l_x12_se1b(s:ints, st:int, en:int, elem:int, exp_cnt:int) -> ints =
  r(s, 2243) == 0 ? set_err(s, 208) :
  __l_x12_se2(parse_uint_s(s, r(s, 2241), r(s, 2242)), st, en, elem, exp_cnt);

fn __l_x12_se(s:ints, i:int, st:int, en:int, elem:int) -> ints =
  r(s, 2228) == 0 ? set_err(s, 208) :
  __l_x12_se1b(find_elem_s(s, st, en, elem, -1, 1), st, en, elem, (i - r(s, 2231)) + 1);

fn __l_x12_ge3(s:ints) -> ints =
  r(s, 2240) == 0 ? set_err(s, 209) :
  w(w(w(s, 2223, 0), 2227, r(s, 2227) + 1), 1004, r(s, 1004) + r(s, 2226));

fn __l_x12_ge2b(s:ints) -> ints =
  r(s, 2243) == 0 ? set_err(s, 209) :
  __l_x12_ge3(eq_slice_s(s, r(s, 2241), r(s, 2242), r(s, 2224), r(s, 2225)));

fn __l_x12_ge2(s:ints, st:int, en:int, elem:int) -> ints =
  r(s, 2246) != r(s, 2226) ? set_err(s, 209) :
  __l_x12_ge2b(find_elem_s(s, st, en, elem, -1, 2));

fn __l_x12_ge1b(s:ints, st:int, en:int, elem:int) -> ints =
  r(s, 2243) == 0 ? set_err(s, 209) :
  __l_x12_ge2(parse_uint_s(s, r(s, 2241), r(s, 2242)), st, en, elem);

fn __l_x12_ge(s:ints, st:int, en:int, elem:int) -> ints =
  (r(s, 2223) == 0 || r(s, 2228) == 1) ? set_err(s, 209) :
  __l_x12_ge1b(find_elem_s(s, st, en, elem, -1, 1), st, en, elem);

fn __l_x12_iea3(s:ints) -> ints =
  r(s, 2240) == 0 ? set_err(s, 210) :
  w(s, 2232, 1);

fn __l_x12_iea2b(s:ints) -> ints =
  r(s, 2243) == 0 ? set_err(s, 210) :
  __l_x12_iea3(eq_slice_s(s, r(s, 2241), r(s, 2242), r(s, 2221), r(s, 2222)));

fn __l_x12_iea2(s:ints, st:int, en:int, elem:int) -> ints =
  r(s, 2246) != r(s, 2227) ? set_err(s, 210) :
  __l_x12_iea2b(find_elem_s(s, st, en, elem, -1, 2));

fn __l_x12_iea1b(s:ints, st:int, en:int, elem:int) -> ints =
  r(s, 2243) == 0 ? set_err(s, 210) :
  __l_x12_iea2(parse_uint_s(s, r(s, 2241), r(s, 2242)), st, en, elem);

fn __l_x12_iea(s:ints, st:int, en:int, elem:int) -> ints =
  (r(s, 2223) == 1 || r(s, 2228) == 1) ? set_err(s, 210) :
  __l_x12_iea1b(find_elem_s(s, st, en, elem, -1, 1), st, en, elem);

fn __l_x12_seg2(s:ints, i:int, st:int, en:int, elem:int) -> ints =
  (en - st) < 2 ? set_err(s, 212) :
  r(s, 2232) == 1 ? set_err(s, 206) :
  (r(s, st) == 71 && r(s, st + 1) == 83 && r(s, st + 2) == elem) ? __l_x12_gs(s, st, en, elem) :
  (r(s, st) == 83 && r(s, st + 1) == 84 && r(s, st + 2) == elem) ? __l_x12_st(s, i, st, en, elem) :
  (r(s, st) == 83 && r(s, st + 1) == 69 && r(s, st + 2) == elem) ? __l_x12_se(s, i, st, en, elem) :
  (r(s, st) == 71 && r(s, st + 1) == 69 && r(s, st + 2) == elem) ? __l_x12_ge(s, st, en, elem) :
  eq3(s, st, 73, 69, 65) == 1 ? __l_x12_iea(s, st, en, elem) :
  s;

fn x12_seg_step(s:ints, i:int, elem:int) -> ints =
  r(s, 1000) == 0 ? s :
  __l_x12_seg2(s, i, r(s, 2100 + i), r(s, 2140 + i), elem);

fn __l_x12_done(s:ints, scnt:int) -> ints =
  r(s, 1000) == 0 ? s :
  r(s, 2232) == 0 ? set_err(s, 211) :
  w(w(w(w(w(s, 1000, 1), 1001, 0), 1002, 2), 1003, scnt + 1), 1005, r(s, 2227));

fn __l_x12_val2(s:ints, scnt:int, elem:int) -> ints =
  scnt < 1 ? set_err(s, 211) :
  scnt > 31 ? set_err(s, 205) :
  __l_x12_done(iterate(x12_seg_step, scnt, w(w(w(w(s, 1000, 1), 1004, 0), 2221, 90), 2222, 9), elem), scnt);

fn __l_x12_validate(s:ints, elem:int) -> ints =
  (r(s, 2205) != 0 || r(s, 2202) != 0) ? set_err(s, 205) :
  __l_x12_val2(s, r(s, 2201), elem);

fn isa_ctrl_step(s:ints, i:int) -> ints =
  is_printable(r(s, i)) == 0 ? w(s, 2205, 10) : s;

fn __l_x12_scan(s:ints, total_len:int, elem:int, term:int) -> ints =
  r(s, 2205) != 0 ? set_err(s, 205) :
  __l_x12_validate(iterate(scan_step, total_len - 106, s, 106, term, -1), elem);

fn __l_x12_isa_seps(s:ints, total_len:int, elem:int, comp:int, term:int) -> ints =
  (r(s, 6) != elem || r(s, 17) != elem || r(s, 20) != elem || r(s, 31) != elem ||
   r(s, 34) != elem || r(s, 50) != elem || r(s, 53) != elem || r(s, 69) != elem ||
   r(s, 76) != elem || r(s, 81) != elem || r(s, 83) != elem || r(s, 89) != elem ||
   r(s, 99) != elem || r(s, 101) != elem || r(s, 103) != elem) ? set_err(s, 204) :
  __l_x12_scan(iterate(isa_ctrl_step, 106, reset_x12_st(reset_scan(s))), total_len, elem, term);

fn __l_x12_delims(s:ints, total_len:int, elem:int, comp:int, term:int) -> ints =
  (is_printable(elem) == 0 || is_printable(comp) == 0 || is_printable(term) == 0) ? set_err(s, 203) :
  (elem == comp || elem == term || comp == term) ? set_err(s, 203) :
  __l_x12_isa_seps(s, total_len, elem, comp, term);

fn __l_parse_x12(s:ints, total_len:int) -> ints =
  total_len < 106 ? set_err(s, 201) :
  eq3(s, 0, 73, 83, 65) == 0 ? set_err(s, 202) :
  __l_x12_delims(s, total_len, r(s, 3), r(s, 104), r(s, 105));

fn parse_x12(s:ints, total_len:int) -> ints =
  __l_parse_x12(reset_res(s), total_len);

// === Compact writer helpers ===
fn wr_b2(s:ints, o:int, a:int, b:int) -> ints = w(w(s, o, a), o + 1, b);
fn wr_b4(s:ints, o:int, a:int, b:int, c:int, d:int) -> ints =
  w(w(w(w(s, o, a), o + 1, b), o + 2, c), o + 3, d);
fn wr_b8(s:ints, o:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int, h:int) -> ints =
  wr_b4(wr_b4(s, o, a, b, c, d), o + 4, e, f, g, h);

fn fill_step(s:ints, i:int, base:int, v:int) -> ints = w(s, base + i, v);
fn fill(s:ints, off:int, len:int, v:int) -> ints = iterate(fill_step, len, s, off, v);

// Minimal valid EDIFACT: 5 segments (UNB, UNH, BGM, UNT, UNZ), 1 msg (50 bytes)
fn wr_edi_base(s:ints) -> ints =
  wr_b2(wr_b8(wr_b8(wr_b8(wr_b8(wr_b8(wr_b8(clr_buf(s, 256),
    0, 85, 78, 66, 43, 49, 43, 50, 43),
    8, 51, 43, 52, 43, 82, 49, 39, 85),
    16, 78, 72, 43, 77, 49, 43, 79, 82),
    24, 68, 39, 66, 71, 77, 43, 49, 39),
    32, 85, 78, 84, 43, 51, 43, 77, 49),
    40, 39, 85, 78, 90, 43, 49, 43, 82),
    48, 49, 39);

fn wr_edi_empty(s:ints, elem:int, term:int) -> ints =
  wr_b8(wr_b8(wr_b8(clr_buf(s, 64),
    0, 85, 78, 66, elem, 49, elem, 50, elem),
    8, 51, elem, 52, elem, 82, 49, term, 85),
    16, 78, 90, elem, 48, elem, 82, 49, term);

fn wr_edi_esc_ok(s:ints, c32:int) -> ints =
  w(wr_b4(wr_b8(wr_b8(wr_b8(wr_b8(wr_b8(wr_b8(clr_buf(s, 64),
    0, 85, 78, 66, 43, 49, 43, 50, 43),
    8, 51, 43, 52, 43, 82, 49, 39, 85),
    16, 78, 72, 43, 77, 49, 43, 79, 82),
    24, 68, 39, 66, 71, 77, 43, 65, 63),
    32, c32, 66, 39, 85, 78, 84, 43, 51),
    40, 43, 77, 49, 39, 85, 78, 90, 43),
    48, 49, 43, 82, 49),
    52, 39);

fn shift_r_step(s:ints, i:int, len:int, delta:int) -> ints =
  let src = len - 1 - i in
  w(s, src + delta, r(s, src));

fn prepend_una(s:ints, len:int, c:int, e:int, d:int, rel:int, res:int, t:int) -> ints =
  w(wr_b8(iterate(shift_r_step, len, s, len, 9), 0, 85, 78, 65, c, e, d, rel, res), 8, t);

fn wr_isa_106(s:ints, elem:int, comp:int, term:int) -> ints =
  w(w(w(fill(
    w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(
      wr_b4(fill(clr_buf(s, 512), 0, 106, 32), 0, 73, 83, 65, elem),
      6, elem), 17, elem), 20, elem), 31, elem), 34, elem),
      50, elem), 53, elem), 69, elem), 76, elem), 81, elem),
      83, elem), 89, elem), 99, elem), 101, elem), 103, elem),
    90, 8, 48), 98, 49), 104, comp), 105, term);

// Minimal valid X12: 7 segments (ISA, GS, ST, BEG, SE, GE, IEA), 1 group, 1 msg (180 bytes)
fn wr_x12_base(s:ints) -> ints =
  wr_b2(wr_b8(wr_b8(wr_b8(wr_b8(wr_b8(wr_b8(wr_b8(wr_b8(wr_b8(wr_isa_106(s, 42, 58, 126),
    106, 71, 83, 42, 80, 79, 42, 65, 42),
    114, 66, 42, 50, 48, 50, 54, 42, 49),
    122, 42, 71, 49, 42, 88, 42, 48, 48),
    130, 52, 126, 83, 84, 42, 56, 53, 48),
    138, 42, 83, 49, 126, 66, 69, 71, 42),
    146, 49, 126, 83, 69, 42, 51, 42, 83),
    154, 49, 126, 71, 69, 42, 49, 42, 71),
    162, 49, 126, 73, 69, 65, 42, 49, 42),
    170, 48, 48, 48, 48, 48, 48, 48, 48),
    178, 49, 126);

// === Group 1: UN/EDIFACT (checks 0..21) ===
fn test_edi_0_to_6(s:ints) -> ints =
  let r0 = chk_edi(parse_edi(wr_edi_base(s), 50), 0, 5, 1, 0) in
  let r1 = chk_edi(parse_edi(prepend_una(wr_edi_base(r0), 50, 58, 43, 46, 63, 32, 39), 59), 1, 5, 1, 1) in
  let r2 = chk_edi(parse_edi(prepend_una(wr_edi_empty(r1, 94, 33), 24, 59, 94, 46, 63, 32, 33), 33), 2, 2, 0, 1) in
  let r3 = chk_edi(parse_edi(wr_edi_empty(r2, 43, 39), 24), 3, 2, 0, 0) in
  let r4 = chk_edi(parse_edi(wr_edi_esc_ok(r3, 39), 53), 4, 5, 1, 0) in
  let r5 = chk_edi(parse_edi(wr_edi_esc_ok(r4, 63), 53), 5, 5, 1, 0) in
  chk_err(parse_edi(r5, 0), 6, 101);

fn test_edi_7_to_14(s:ints) -> ints =
  let r7 = chk_err(parse_edi(wr_b4(s, 0, 85, 78, 65, 58), 8), 7, 102) in
  let r8 = chk_err(parse_edi(prepend_una(wr_edi_base(r7), 50, 43, 43, 46, 63, 32, 39), 59), 8, 102) in
  let r9 = chk_err(parse_edi(prepend_una(wr_edi_base(r8), 50, 58, 43, 46, 63, 32, 10), 59), 9, 102) in
  let r10 = chk_err(parse_edi(wr_edi_base(r9), 49), 10, 103) in
  let r11 = chk_err(parse_edi(w(wr_edi_base(r10), 27, 0), 50), 11, 103) in
  let r12 = chk_err(parse_edi(w(wr_edi_base(r11), 27, 10), 50), 12, 103) in
  let r13 = chk_err(parse_edi(w(wr_edi_base(r12), 27, 127), 50), 13, 103) in
  chk_err(parse_edi(w(wr_edi_base(r13), 15, 39), 50), 14, 103);

fn test_edi_15_to_21(s:ints) -> ints =
  let r15 = chk_err(parse_edi(w(wr_edi_base(s), 0, 66), 50), 15, 104) in
  let r16 = chk_err(parse_edi(wr_b4(wr_edi_base(r15), 50, 66, 71, 77, 39), 54), 16, 105) in
  let r17 = chk_err(parse_edi(w(wr_edi_base(r16), 36, 52), 50), 17, 107) in
  let r18 = chk_err(parse_edi(w(wr_edi_base(r17), 39, 50), 50), 18, 107) in
  let r19 = chk_err(parse_edi(w(wr_edi_base(r18), 45, 50), 50), 19, 108) in
  let r20 = chk_err(parse_edi(w(wr_edi_base(r19), 48, 50), 50), 20, 108) in
  chk_err(parse_edi(wr_edi_base(r20), 41), 21, 109);

// === Group 2: ANSI X12 Header & Framing (checks 22..31) ===
fn test_x12_hdr_22_to_31(s:ints) -> ints =
  let r22 = chk_x12(parse_x12(wr_x12_base(s), 180), 22, 7, 1, 1) in
  let r23 = chk_err(parse_x12(wr_x12_base(r22), 105), 23, 201) in
  let r24 = chk_err(parse_x12(w(wr_x12_base(r23), 2, 66), 180), 24, 202) in
  let r25 = chk_err(parse_x12(w(wr_x12_base(r24), 104, 42), 180), 25, 203) in
  let r26 = chk_err(parse_x12(w(wr_x12_base(r25), 104, 126), 180), 26, 203) in
  let r27 = chk_err(parse_x12(w(wr_x12_base(r26), 105, 10), 180), 27, 203) in
  let r28 = chk_err(parse_x12(w(wr_x12_base(r27), 6, 32), 180), 28, 204) in
  let r29 = chk_err(parse_x12(w(wr_x12_base(r28), 103, 32), 180), 29, 204) in
  let r30 = chk_err(parse_x12(w(wr_x12_base(r29), 40, 0), 180), 30, 205) in
  chk_err(parse_x12(wr_x12_base(r30), 179), 31, 205);

// === Group 3: ANSI X12 Envelope & Anti-DoS (checks 32..43) ===
fn wr_many_seg_step(s:ints, i:int, base:int) -> ints =
  wr_b4(s, base + (i * 4), 78, 49, 42, 126);

fn wr_x12_many(s:ints, n_mid:int) -> ints =
  let end_mid = 142 + (n_mid * 4) in
  w(wr_b8(wr_b8(wr_b8(wr_b8(
    iterate(wr_many_seg_step, n_mid,
      wr_b8(wr_b8(wr_b8(wr_b8(wr_b8(wr_isa_106(s, 42, 58, 126),
        106, 71, 83, 42, 80, 79, 42, 65, 42),
        114, 66, 42, 50, 48, 50, 54, 42, 49),
        122, 42, 71, 49, 42, 88, 42, 48, 48),
        130, 52, 126, 83, 84, 42, 56, 53, 48),
        138, 42, 83, 49, 126, 78, 49, 42, 126),
      142),
    end_mid, 83, 69, 42, 51, 50, 42, 83, 49),
    end_mid + 8, 126, 71, 69, 42, 49, 42, 71, 49),
    end_mid + 16, 126, 73, 69, 65, 42, 49, 42, 48),
    end_mid + 24, 48, 48, 48, 48, 48, 48, 48, 49),
    end_mid + 32, 126);

fn test_x12_env_32_to_37(s:ints) -> ints =
  let r32 = chk_err(parse_x12(w(wr_x12_base(s), 145, 9), 180), 32, 205) in
  let r33 = chk_err(parse_x12(wr_b8(wr_x12_base(r32), 142, 71, 83, 42, 49, 126, 83, 69, 42), 180), 33, 206) in
  let r34 = chk_err(parse_x12(wr_b4(wr_x12_base(r33), 142, 83, 84, 42, 49), 180), 34, 207) in
  let r35 = chk_err(parse_x12(w(wr_x12_base(r34), 151, 52), 180), 35, 208) in
  let r36 = chk_err(parse_x12(w(wr_x12_base(r35), 154, 50), 180), 36, 208) in
  chk_err(parse_x12(w(wr_x12_base(r36), 159, 50), 180), 37, 209);

fn test_x12_env_38_to_43(s:ints) -> ints =
  let r38 = chk_err(parse_x12(w(wr_x12_base(s), 162, 50), 180), 38, 209) in
  let r39 = chk_err(parse_x12(w(wr_x12_base(r38), 168, 50), 180), 39, 210) in
  let r40 = chk_err(parse_x12(w(wr_x12_base(r39), 178, 50), 180), 40, 210) in
  let r41 = chk_err(parse_x12(wr_x12_base(r40), 164), 41, 211) in
  let r42 = chk_err(parse_x12(w(fill(wr_x12_base(r41), 142, 260, 65), 402, 126), 403), 42, 205) in
  chk_err(parse_x12(wr_x12_many(r42, 29), 142 + (29 * 4) + 33), 43, 205);

fn group_ok_step(s:ints, i:int, base:int, slot:int) -> ints =
  r(s, base + i) == 1 ? s : w(s, slot, 0);

fn __l_finish(s:ints, passed:int, total:int) -> ints =
  w(w(s, 7936, (passed == 44 && total == 44) ? 1 : 0), 7943, 1162103128);

fn __l_end(s:ints) -> ints = __l_finish(s, r(s, 7937), r(s, 7938));

fn main(s:ints) -> ints =
  let s0 = w(w(w(s, 7937, 0), 7938, 0), 7939, -1) in
  let s1 = test_edi_15_to_21(test_edi_7_to_14(test_edi_0_to_6(s0))) in
  let s2 = test_x12_hdr_22_to_31(s1) in
  let s3 = test_x12_env_38_to_43(test_x12_env_32_to_37(s2)) in
  let s4 = iterate(group_ok_step, 22, w(s3, 7940, 1), 7944, 7940) in
  let s5 = iterate(group_ok_step, 10, w(s4, 7941, 1), 7966, 7941) in
  let s6 = iterate(group_ok_step, 12, w(s5, 7942, 1), 7976, 7942) in
  __l_end(s6);
