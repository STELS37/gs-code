// IESNA LM-63 photometric luminaire file header & candela grid framing validator
// Pure-GS zero-libc ELF64 gate (geo=8192, --region-result)

fn rd(s:ints, i:int) -> int = ints_get(s, i, 0);
fn wr(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn w_if(s:ints, cond:int, i:int, v:int) -> ints =
  let old = rd(s, i) in
  ints_set(s, i, (cond != 0) ? v : old);

fn set_err(s:ints, code:int) -> ints =
  let cur = rd(s, 7801) in
  w_if(s, (cur == 0 && code != 0) ? 1 : 0, 7801, code);

fn b_eq(s:ints, i:int, ch:int) -> int =
  (rd(s, i) == ch) ? 1 : 0;

fn is_ws(c:int) -> int =
  (c == 32 || c == 9) ? 1 : 0;

fn is_digit(c:int) -> int =
  (c >= 48 && c <= 57) ? 1 : 0;

fn is_printable(c:int) -> int =
  (c >= 32 && c <= 126) ? 1 : 0;

// Clear input buffer 0..255
fn __clr_b(s:ints, i:int, ctx:int) -> ints = wr(s, i, 0);
fn clear_buf(s:ints) -> ints = iterate(__clr_b, 256, s, 0);

// Clear parser state 7800..7829
fn __clr_st(s:ints, i:int, ctx:int) -> ints = wr(s, 7800 + i, 0);
fn clear_state(s:ints) -> ints = iterate(__clr_st, 30, s, 0);

// Match literal helpers
fn match_iesna91(s:ints, p:int, len:int) -> int =
  (len == 7 &&
   rd(s, p) == 73 && rd(s, p+1) == 69 && rd(s, p+2) == 83 &&
   rd(s, p+3) == 78 && rd(s, p+4) == 65 && rd(s, p+5) == 57 && rd(s, p+6) == 49) ? 1 : 0;

fn match_iesna_prefix(s:ints, p:int, len:int) -> int =
  (len == 16 &&
   rd(s, p) == 73 && rd(s, p+1) == 69 && rd(s, p+2) == 83 &&
   rd(s, p+3) == 78 && rd(s, p+4) == 65 && rd(s, p+5) == 58 &&
   rd(s, p+6) == 76 && rd(s, p+7) == 77 && rd(s, p+8) == 45 &&
   rd(s, p+9) == 54 && rd(s, p+10) == 51 && rd(s, p+11) == 45) ? 1 : 0;

fn match_1995(s:ints, p:int) -> int =
  (rd(s, p+12) == 49 && rd(s, p+13) == 57 && rd(s, p+14) == 57 && rd(s, p+15) == 53) ? 1 : 0;

fn match_2002(s:ints, p:int) -> int =
  (rd(s, p+12) == 50 && rd(s, p+13) == 48 && rd(s, p+14) == 48 && rd(s, p+15) == 50) ? 1 : 0;

fn match_tilt_none(s:ints, p:int, len:int) -> int =
  (len == 9 &&
   rd(s, p) == 84 && rd(s, p+1) == 73 && rd(s, p+2) == 76 && rd(s, p+3) == 84 && rd(s, p+4) == 61 &&
   rd(s, p+5) == 78 && rd(s, p+6) == 79 && rd(s, p+7) == 78 && rd(s, p+8) == 69) ? 1 : 0;

fn match_tilt_incl(s:ints, p:int, len:int) -> int =
  (len == 12 &&
   rd(s, p) == 84 && rd(s, p+1) == 73 && rd(s, p+2) == 76 && rd(s, p+3) == 84 && rd(s, p+4) == 61 &&
   rd(s, p+5) == 73 && rd(s, p+6) == 78 && rd(s, p+7) == 67 && rd(s, p+8) == 76 &&
   rd(s, p+9) == 85 && rd(s, p+10) == 68 && rd(s, p+11) == 69) ? 1 : 0;

// Validate a parsed numeric field and advance fld_idx
fn commit_num_tok(s:ints) -> ints =
  let bad = rd(s, 7812) in
  let dig = rd(s, 7813) in
  let neg = rd(s, 7808) in
  let dot = rd(s, 7810) in
  let fnz = rd(s, 7811) in
  let raw = rd(s, 7809) in
  let val = (neg != 0) ? (0 - raw) : raw in
  let fld = rd(s, 7805) in
  let ok_tok = (bad == 0 && dig > 0) ? 1 : 0 in
  let s1 = set_err(s, (ok_tok == 0) ? 20 : 0) in
  let is_pos_dec = (neg == 0 && (raw > 0 || fnz != 0)) ? 1 : 0 in
  let s2 = (fld == 0) ? w_if(s1, (dot != 0 || val < 1) ? 1 : 0, 7801, 21) : s1 in
  let s3 = (fld == 1) ? w_if(s2, (val < -1) ? 1 : 0, 7801, 22) : s2 in
  let s4 = (fld == 2) ? w_if(s3, (is_pos_dec == 0) ? 1 : 0, 7801, 23) : s3 in
  let s5 = (fld == 3) ? w_if(s4, (dot != 0 || val < 1) ? 1 : 0, 7801, 24) : s4 in
  let s6 = (fld == 4) ? w_if(s5, (dot != 0 || val < 1) ? 1 : 0, 7801, 25) : s5 in
  let s7 = (fld == 5) ? w_if(s6, (dot != 0 || val < 1 || val > 3) ? 1 : 0, 7801, 26) : s6 in
  let s8 = (fld == 6) ? w_if(s7, (dot != 0 || (val != 1 && val != 2)) ? 1 : 0, 7801, 27) : s7 in
  let s9 = (fld >= 0 && fld <= 6) ? wr(s8, 7814 + fld, val) : s8 in
  let nfld = fld + 1 in
  let s10 = wr(s9, 7805, nfld) in
  let s11 = w_if(s10, (nfld >= 7) ? 1 : 0, 7802, 3) in
  let s12 = wr(s11, 7806, 0) in
  let s13 = wr(s12, 7808, 0) in
  let s14 = wr(s13, 7809, 0) in
  let s15 = wr(s14, 7810, 0) in
  let s16 = wr(s15, 7811, 0) in
  let s17 = wr(s16, 7812, 0) in
  wr(s17, 7813, 0);

// Consume one byte while in state 2 (numeric header fields)
fn step_num_byte(s:ints, c:int) -> ints =
  let in_t = rd(s, 7806) in
  let ws = is_ws(c) in
  let d = is_digit(c) in
  let s_ws = (in_t != 0) ? commit_num_tok(s) : s in
  let s_min = (in_t == 0) ? wr(wr(s, 7806, 1), 7808, 1) : wr(s, 7812, 1) in
  let s_dot = (in_t != 0 && rd(s, 7810) == 0) ? wr(s, 7810, 1) : wr(wr(s, 7806, 1), 7812, 1) in
  let dot = rd(s, 7810) in
  let raw = rd(s, 7809) in
  let dv = c - 48 in
  let s_d0 = wr(s, 7806, 1) in
  let s_d1 = wr(s_d0, 7813, rd(s_d0, 7813) + 1) in
  let s_d2 = (dot == 0) ? wr(s_d1, 7809, (raw < 1000000) ? (raw * 10 + dv) : raw) : s_d1 in
  let s_d3 = (dot != 0 && dv != 0) ? wr(s_d2, 7811, 1) : s_d2 in
  let s_bad = wr(wr(s, 7806, 1), 7812, 1) in
  (ws != 0) ? s_ws :
  (c == 45) ? s_min :
  (c == 46) ? s_dot :
  (d != 0) ? s_d3 :
  s_bad;

// Check version line
fn handle_ver_line(s:ints, p:int, len:int) -> ints =
  let ok91 = match_iesna91(s, p, len) in
  let okp = match_iesna_prefix(s, p, len) in
  let ok95 = (okp != 0 && match_1995(s, p) != 0) ? 1 : 0 in
  let ok02 = (okp != 0 && match_2002(s, p) != 0) ? 1 : 0 in
  let ok = (ok91 != 0 || ok95 != 0 || ok02 != 0) ? 1 : 0 in
  let ctrl = rd(s, 7824) in
  let s1 = (ok == 0 || ctrl != 0) ? set_err(s, 1) : s in
  let s2 = wr(s1, 7800, ok) in
  wr(s2, 7802, 1);

// Check keyword or TILT= line
fn handle_kw_line(s:ints, p:int, len:int) -> ints =
  let ctrl = rd(s, 7824) in
  let tnone = match_tilt_none(s, p, len) in
  let tincl = match_tilt_incl(s, p, len) in
  let is_kw = (len >= 3 && rd(s, p) == 91 && rd(s, 7823) != 0) ? 1 : 0 in
  let kwc = rd(s, 7804) in
  let s_bad = set_err(s, (ctrl != 0) ? 3 : 4) in
  let s_tn = wr(wr(s, 7821, 1), 7802, 2) in
  let s_ti = wr(wr(s, 7821, 2), 7802, 2) in
  let s_kw = (kwc < 32) ? wr(s, 7804, kwc + 1) : set_err(s, 5) in
  (ctrl != 0) ? s_bad :
  (tnone != 0) ? s_tn :
  (tincl != 0) ? s_ti :
  (is_kw != 0) ? s_kw :
  set_err(s, 4);

// Finish a line when '\n' (or EOF) is encountered
fn finish_line(s:ints, end_pos:int) -> ints =
  let st = rd(s, 7802) in
  let start = rd(s, 7803) in
  let raw_len = end_pos - start in
  let len = (raw_len > 0 && rd(s, end_pos - 1) == 13) ? (raw_len - 1) : raw_len in
  let s1 = (st == 0) ? handle_ver_line(s, start, len) :
           (st == 1) ? handle_kw_line(s, start, len) :
           (st == 2 && rd(s, 7806) != 0) ? commit_num_tok(s) :
           s in
  let s2 = wr(s1, 7803, end_pos + 1) in
  let s3 = wr(s2, 7823, 0) in
  wr(s3, 7824, 0);

// Scan one byte of the input buffer
fn __scan_cb(s:ints, i:int, ctx:int) -> ints =
  let err = rd(s, 7801) in
  let st = rd(s, 7802) in
  let c = rd(s, i) in
  let is_nl = (c == 10) ? 1 : 0 in
  let is_cr = (c == 13) ? 1 : 0 in
  let s_nl = finish_line(s, i) in
  let s_skip = s in
  let bad_ctrl = (is_printable(c) == 0 && (st != 2 || c != 9)) ? 1 : 0 in
  let s_b1 = (bad_ctrl != 0) ? wr(s, 7824, 1) : s in
  let s_b2 = (st == 1 && c == 93) ? wr(s_b1, 7823, 1) : s_b1 in
  let s_b3 = (st == 2) ? step_num_byte(s_b2, c) : s_b2 in
  (err != 0 || st == 3) ? s :
  (is_nl != 0) ? s_nl :
  (is_cr != 0) ? s_skip :
  s_b3;

fn parse_iesna(s:ints, n:int) -> ints =
  let s0 = clear_state(s) in
  let s1 = wr(s0, 7822, n) in
  let s2 = (n <= 0) ? set_err(s1, 9) : iterate(__scan_cb, n, s1, 0) in
  let s3 = (rd(s2, 7801) == 0 && rd(s2, 7802) < 3) ? finish_line(s2, n) : s2 in
  let e0 = rd(s3, 7801) in
  let st_end = rd(s3, 7802) in
  let s4 = (e0 == 0 && st_end < 3) ? set_err(s3, 10) : s3 in
  wr(s4, 7829, rd(s4, 7801));

// Helper to write up to 16 ASCII bytes at base offset p
fn wb(s:ints, p:int, c:int) -> ints = wr(s, p, c);

// Write "IESNA91\n" (8 bytes) at 0
fn put_v91(s:ints) -> ints =
  let s = wb(s,0,73) in let s = wb(s,1,69) in let s = wb(s,2,83) in let s = wb(s,3,78) in
  let s = wb(s,4,65) in let s = wb(s,5,57) in let s = wb(s,6,49) in wb(s,7,10);

// Write "IESNA:LM-63-1995\n" (17 bytes) at 0
fn put_v95(s:ints) -> ints =
  let s = wb(s,0,73) in let s = wb(s,1,69) in let s = wb(s,2,83) in let s = wb(s,3,78) in
  let s = wb(s,4,65) in let s = wb(s,5,58) in let s = wb(s,6,76) in let s = wb(s,7,77) in
  let s = wb(s,8,45) in let s = wb(s,9,54) in let s = wb(s,10,51) in let s = wb(s,11,45) in
  let s = wb(s,12,49) in let s = wb(s,13,57) in let s = wb(s,14,57) in let s = wb(s,15,53) in wb(s,16,10);

// Write "IESNA:LM-63-2002\n" (17 bytes) at 0
fn put_v02(s:ints) -> ints =
  let s = put_v95(s) in
  let s = wb(s,12,50) in let s = wb(s,13,48) in let s = wb(s,14,48) in wb(s,15,50);

// Write "TILT=NONE\n" (10 bytes) at p
fn put_tnone(s:ints, p:int) -> ints =
  let s = wb(s,p,84) in let s = wb(s,p+1,73) in let s = wb(s,p+2,76) in let s = wb(s,p+3,84) in
  let s = wb(s,p+4,61) in let s = wb(s,p+5,78) in let s = wb(s,p+6,79) in let s = wb(s,p+7,78) in
  let s = wb(s,p+8,69) in wb(s,p+9,10);

// Write "TILT=INCLUDE\n" (13 bytes) at p
fn put_tincl(s:ints, p:int) -> ints =
  let s = wb(s,p,84) in let s = wb(s,p+1,73) in let s = wb(s,p+2,76) in let s = wb(s,p+3,84) in
  let s = wb(s,p+4,61) in let s = wb(s,p+5,73) in let s = wb(s,p+6,78) in let s = wb(s,p+7,67) in
  let s = wb(s,p+8,76) in let s = wb(s,p+9,85) in let s = wb(s,p+10,68) in let s = wb(s,p+11,69) in wb(s,p+12,10);

// Write "1 1000 1.0 5 3 1 1\n" (19 bytes) at p
fn put_nums(s:ints, p:int) -> ints =
  let s = wb(s,p,49) in let s = wb(s,p+1,32) in
  let s = wb(s,p+2,49) in let s = wb(s,p+3,48) in let s = wb(s,p+4,48) in let s = wb(s,p+5,48) in let s = wb(s,p+6,32) in
  let s = wb(s,p+7,49) in let s = wb(s,p+8,46) in let s = wb(s,p+9,48) in let s = wb(s,p+10,32) in
  let s = wb(s,p+11,53) in let s = wb(s,p+12,32) in
  let s = wb(s,p+13,51) in let s = wb(s,p+14,32) in
  let s = wb(s,p+15,49) in let s = wb(s,p+16,32) in
  let s = wb(s,p+17,49) in wb(s,p+18,10);

// Write "[A] x\n" (6 bytes) at p
fn put_kw_a(s:ints, p:int) -> ints =
  let s = wb(s,p,91) in let s = wb(s,p+1,65) in let s = wb(s,p+2,93) in
  let s = wb(s,p+3,32) in let s = wb(s,p+4,120) in wb(s,p+5,10);

// Helper: append N copies of "[A] x\n" starting at p=17
fn __rep_kw(s:ints, i:int, ctx:int) -> ints = put_kw_a(s, ctx + i * 6);

// Standard valid base: IESNA:LM-63-2002\n (0..16) + TILT=NONE\n (17..26) + nums (27..45) => len=46
fn build_base(s:ints) -> ints =
  let s = clear_buf(s) in
  let s = put_v02(s) in
  let s = put_tnone(s, 17) in
  put_nums(s, 27);

// Record test result: expect ok==1 (exp_ok=1) or err!=0 (exp_ok=0)
fn rec_res(s:ints, slot:int, n:int, exp_ok:int) -> ints =
  let s1 = parse_iesna(s, n) in
  let e = rd(s1, 7829) in
  let pass = ((exp_ok != 0 && e == 0) || (exp_ok == 0 && e != 0)) ? 1 : 0 in
  wr(s1, slot, pass);

// Group 1: 12 valid tests (slots 7840..7851)
fn run_g1(s:ints) -> ints =
  // 0: base LM-63-2002 + TILT=NONE
  let s = build_base(s) in
  let s = rec_res(s, 7840, 46, 1) in
  // 1: LM-63-1995 + TILT=NONE
  let s = build_base(s) in let s = put_v95(s) in
  let s = rec_res(s, 7841, 46, 1) in
  // 2: IESNA91 + TILT=NONE (8 + 10 + 19 = 37)
  let s = clear_buf(s) in let s = put_v91(s) in let s = put_tnone(s, 8) in let s = put_nums(s, 18) in
  let s = rec_res(s, 7842, 37, 1) in
  // 3: TILT=INCLUDE (17 + 13 + 19 = 49)
  let s = clear_buf(s) in let s = put_v02(s) in let s = put_tincl(s, 17) in let s = put_nums(s, 30) in
  let s = rec_res(s, 7843, 49, 1) in
  // 4: 1 keyword + TILT=NONE (17 + 6 + 10 + 19 = 52)
  let s = clear_buf(s) in let s = put_v02(s) in let s = put_kw_a(s, 17) in let s = put_tnone(s, 23) in let s = put_nums(s, 33) in
  let s = rec_res(s, 7844, 52, 1) in
  // 5: 32 keywords (max allowed)
  let s = clear_buf(s) in let s = put_v02(s) in
  let s = iterate(__rep_kw, 32, s, 17) in
  let s = put_tnone(s, 209) in let s = put_nums(s, 219) in
  let s = rec_res(s, 7845, 238, 1) in
  // 6: decimal candela_mult = 0.5
  let s = build_base(s) in let s = wb(s, 34, 48) in let s = wb(s, 36, 53) in
  let s = rec_res(s, 7846, 46, 1) in
  // 7: lumens_per_lamp = -1 (absolute photometry)
  let s = build_base(s) in let s = wb(s, 29, 45) in let s = wb(s, 30, 49) in let s = wb(s, 31, 32) in let s = wb(s, 32, 32) in
  let s = rec_res(s, 7847, 46, 1) in
  // 8: photometric_type = 2
  let s = build_base(s) in let s = wb(s, 42, 50) in
  let s = rec_res(s, 7848, 46, 1) in
  // 9: photometric_type = 3
  let s = build_base(s) in let s = wb(s, 42, 51) in
  let s = rec_res(s, 7849, 46, 1) in
  // 10: units_type = 2
  let s = build_base(s) in let s = wb(s, 44, 50) in
  let s = rec_res(s, 7850, 46, 1) in
  // 11: multi-line numeric fields (replace space at 37 with '\n')
  let s = build_base(s) in let s = wb(s, 37, 10) in
  rec_res(s, 7851, 46, 1);

// Group 2: 16 structural/header rejection tests (slots 7852..7867)
fn run_g2(s:ints) -> ints =
  // 0: empty input
  let s = clear_buf(s) in
  let s = rec_res(s, 7852, 0, 0) in
  // 1: truncated version line
  let s = build_base(s) in
  let s = rec_res(s, 7853, 5, 0) in
  // 2: bad version year (2003)
  let s = build_base(s) in let s = wb(s, 15, 51) in
  let s = rec_res(s, 7854, 46, 0) in
  // 3: bad IESNA91 -> IESNA92
  let s = clear_buf(s) in let s = put_v91(s) in let s = wb(s, 6, 50) in let s = put_tnone(s, 8) in let s = put_nums(s, 18) in
  let s = rec_res(s, 7855, 37, 0) in
  // 4: lowercase iesna91
  let s = clear_buf(s) in let s = put_v91(s) in let s = wb(s, 0, 105) in let s = put_tnone(s, 8) in let s = put_nums(s, 18) in
  let s = rec_res(s, 7856, 37, 0) in
  // 5: missing TILT= line
  let s = clear_buf(s) in let s = put_v02(s) in let s = put_nums(s, 17) in
  let s = rec_res(s, 7857, 36, 0) in
  // 6: invalid TILT=OTHER
  let s = build_base(s) in let s = wb(s, 22, 88) in
  let s = rec_res(s, 7858, 46, 0) in
  // 7: keyword line missing closing ']'
  let s = clear_buf(s) in let s = put_v02(s) in let s = put_kw_a(s, 17) in let s = wb(s, 19, 32) in let s = put_tnone(s, 23) in let s = put_nums(s, 33) in
  let s = rec_res(s, 7859, 52, 0) in
  // 8: keyword line missing leading '['
  let s = clear_buf(s) in let s = put_v02(s) in let s = put_kw_a(s, 17) in let s = wb(s, 17, 65) in let s = put_tnone(s, 23) in let s = put_nums(s, 33) in
  let s = rec_res(s, 7860, 52, 0) in
  // 9: 33 keywords (>32 limit)
  let s = clear_buf(s) in let s = put_v02(s) in
  let s = iterate(__rep_kw, 33, s, 17) in
  let s = put_tnone(s, 215) in let s = put_nums(s, 225) in
  let s = rec_res(s, 7861, 244, 0) in
  // 10: control char (0x01) in version line
  let s = build_base(s) in let s = wb(s, 5, 1) in
  let s = rec_res(s, 7862, 46, 0) in
  // 11: control char (0x07) in keyword line
  let s = clear_buf(s) in let s = put_v02(s) in let s = put_kw_a(s, 17) in let s = wb(s, 21, 7) in let s = put_tnone(s, 23) in let s = put_nums(s, 33) in
  let s = rec_res(s, 7863, 52, 0) in
  // 12: DEL (0x7F) in keyword line
  let s = clear_buf(s) in let s = put_v02(s) in let s = put_kw_a(s, 17) in let s = wb(s, 21, 127) in let s = put_tnone(s, 23) in let s = put_nums(s, 33) in
  let s = rec_res(s, 7864, 52, 0) in
  // 13: control char (0x01) in TILT line
  let s = build_base(s) in let s = wb(s, 17, 1) in
  let s = rec_res(s, 7865, 46, 0) in
  // 14: only version + TILT, no numeric fields
  let s = build_base(s) in
  let s = rec_res(s, 7866, 27, 0) in
  // 15: truncated numeric line (only 6 fields)
  let s = build_base(s) in
  rec_res(s, 7867, 44, 0);

// Group 3: 16 numeric field rejection tests (slots 7868..7883)
fn run_g3(s:ints) -> ints =
  // 0: num_lamps = 0
  let s = build_base(s) in let s = wb(s, 27, 48) in
  let s = rec_res(s, 7868, 46, 0) in
  // 1: num_lamps = -1
  let s = clear_buf(s) in let s = put_v02(s) in let s = put_tnone(s, 17) in let s = put_nums(s, 27) in
  let s = wb(s, 27, 45) in
  let s = rec_res(s, 7869, 46, 0) in
  // 2: lumens_per_lamp = -2
  let s = build_base(s) in let s = wb(s, 29, 45) in let s = wb(s, 30, 50) in let s = wb(s, 31, 32) in let s = wb(s, 32, 32) in
  let s = rec_res(s, 7870, 46, 0) in
  // 3: candela_mult = 0.0
  let s = build_base(s) in let s = wb(s, 34, 48) in
  let s = rec_res(s, 7871, 46, 0) in
  // 4: candela_mult = -1.0
  let s = build_base(s) in let s = wb(s, 32, 32) in let s = wb(s, 33, 45) in let s = wb(s, 34, 49) in let s = wb(s, 35, 46) in let s = wb(s, 36, 48) in
  let s = rec_res(s, 7872, 46, 0) in
  // 5: candela_mult = 0
  let s = build_base(s) in let s = wb(s, 34, 48) in let s = wb(s, 35, 32) in let s = wb(s, 36, 32) in
  let s = rec_res(s, 7873, 46, 0) in
  // 6: num_vert_angles = 0
  let s = build_base(s) in let s = wb(s, 38, 48) in
  let s = rec_res(s, 7874, 46, 0) in
  // 7: num_horiz_angles = 0
  let s = build_base(s) in let s = wb(s, 40, 48) in
  let s = rec_res(s, 7875, 46, 0) in
  // 8: photometric_type = 0
  let s = build_base(s) in let s = wb(s, 42, 48) in
  let s = rec_res(s, 7876, 46, 0) in
  // 9: photometric_type = 4
  let s = build_base(s) in let s = wb(s, 42, 52) in
  let s = rec_res(s, 7877, 46, 0) in
  // 10: units_type = 0
  let s = build_base(s) in let s = wb(s, 44, 48) in
  let s = rec_res(s, 7878, 46, 0) in
  // 11: units_type = 3
  let s = build_base(s) in let s = wb(s, 44, 51) in
  let s = rec_res(s, 7879, 46, 0) in
  // 12: non-numeric token in num_lamps ('x')
  let s = build_base(s) in let s = wb(s, 27, 120) in
  let s = rec_res(s, 7880, 46, 0) in
  // 13: double dot in candela_mult ('1..0')
  let s = build_base(s) in let s = wb(s, 36, 46) in
  let s = rec_res(s, 7881, 46, 0) in
  // 14: decimal in num_vert_angles ('5.0' -> write '5' '.' '0' at 37..39)
  let s = build_base(s) in let s = wb(s, 36, 32) in let s = wb(s, 37, 53) in let s = wb(s, 38, 46) in let s = wb(s, 39, 48) in
  let s = rec_res(s, 7882, 46, 0) in
  // 15: control char in numeric line
  let s = build_base(s) in let s = wb(s, 43, 1) in
  rec_res(s, 7883, 46, 0);

// Tally helpers
fn __sum_cb(s:ints, i:int, ctx:int) -> ints =
  let base = ctx / 10000 in
  let out_slot = ctx % 10000 in
  wr(s, out_slot, rd(s, out_slot) + rd(s, base + i));

fn sum_range(s:ints, base:int, count:int, out_slot:int) -> ints =
  let s0 = wr(s, out_slot, 0) in
  iterate(__sum_cb, count, s0, base * 10000 + out_slot);

fn __ff_cb(s:ints, i:int, ctx:int) -> ints =
  let cur = rd(s, 7939) in
  let ok = rd(s, 7840 + i) in
  w_if(s, (cur == 0 && ok == 0) ? 1 : 0, 7939, i + 1);

fn main(s:ints) -> ints =
  let s = run_g1(s) in
  let s = run_g2(s) in
  let s = run_g3(s) in
  let s = sum_range(s, 7840, 12, 7930) in
  let s = sum_range(s, 7852, 16, 7931) in
  let s = sum_range(s, 7868, 16, 7932) in
  let p1 = rd(s, 7930) in
  let p2 = rd(s, 7931) in
  let p3 = rd(s, 7932) in
  let passed = p1 + p2 + p3 in
  let total = 44 in
  let g1 = (p1 == 12) ? 1 : 0 in
  let g2 = (p2 == 16) ? 1 : 0 in
  let g3 = (p3 == 16) ? 1 : 0 in
  let overall = (passed == total) ? 1 : 0 in
  let s = wr(s, 7939, 0) in
  let s = iterate(__ff_cb, 44, s, 0) in
  let s = wr(s, 7936, overall) in
  let s = wr(s, 7937, passed) in
  let s = wr(s, 7938, total) in
  let s = wr(s, 7940, g1) in
  let s = wr(s, 7941, g2) in
  let s = wr(s, 7942, g3) in
  wr(s, 7943, 1280136755);
