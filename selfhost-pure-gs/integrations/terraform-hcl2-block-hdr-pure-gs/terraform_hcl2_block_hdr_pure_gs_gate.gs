// Pure-GS zero-libc validator for Terraform / OpenTofu HCL2 (.tf) block framing.
// Allows top-level blocks: terraform {}, locals {}, provider "<name>" {},
// variable "<name>" {}, output "<name>" {}, resource "<type>" "<name>" {},
// data "<type>" "<name>" {}. Ignores # and // line comments and ASCII whitespace.
// Enforces >=1 block, valid quoted labels [A-Za-z_][A-Za-z0-9_-]*, balanced
// {}/()/[] delimiters (depth <= 16), valid quoted strings with \"/\\ escapes,
// and rejects unknown keywords, missing labels, unbalanced/mismatched delimiters,
// unterminated strings/escapes, control bytes, and non-ASCII bytes.
// Strict linear s:ints, flat iterate, no nested iterate, no bit-31 shifts, no libc.
// Output slots: [0..43] per-check flags (1=PASS), [60]=passed, [61]=total (44).
// Scratch slots:
//   70=len, 71=depth, 72=instr, 73=esc, 74=err, 75=mode, 76=kwlen,
//   77=blkcnt, 78=valid, 79=retmode, 80=need_lbl, 81=got_lbl, 82=lbl_len
// Input buffer: slots 100..299 (up to 200 bytes).
// Delimiter stack: slots 310..326 (depth 1..16: 1='{', 2='(', 3='[').
// Keyword buffer: slots 340..349 (up to 10 chars).

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn is_ws(c:int) -> int = (c == 32 || c == 9 || c == 10 || c == 13) ? 1 : 0;
fn is_id_start(c:int) -> int = ((c >= 65 && c <= 90) || (c >= 97 && c <= 122) || c == 95) ? 1 : 0;
fn is_id_cont(c:int) -> int = (is_id_start(c) == 1 || (c >= 48 && c <= 57)) ? 1 : 0;
fn is_lbl_cont(c:int) -> int = (is_id_cont(c) == 1 || c == 45) ? 1 : 0;
fn is_pr(c:int) -> int = (c >= 32 && c <= 126) ? 1 : 0;

// Returns:
//   1=terraform (0 lbl), 2=locals (0 lbl),
//   3=provider (1 lbl), 4=variable (1 lbl), 5=output (1 lbl),
//   6=resource (2 lbl), 7=data (2 lbl), 0=unknown
fn kw_kind(s:ints, n:int) -> int =
  let c0 = r(s, 340) in let c1 = r(s, 341) in let c2 = r(s, 342) in
  let c3 = r(s, 343) in let c4 = r(s, 344) in let c5 = r(s, 345) in
  let c6 = r(s, 346) in let c7 = r(s, 347) in let c8 = r(s, 348) in
  (n == 9 && c0 == 116 && c1 == 101 && c2 == 114 && c3 == 114 && c4 == 97 && c5 == 102 && c6 == 111 && c7 == 114 && c8 == 109) ? 1 :
  (n == 6 && c0 == 108 && c1 == 111 && c2 == 99 && c3 == 97 && c4 == 108 && c5 == 115) ? 2 :
  (n == 8 && c0 == 112 && c1 == 114 && c2 == 111 && c3 == 118 && c4 == 105 && c5 == 100 && c6 == 101 && c7 == 114) ? 3 :
  (n == 8 && c0 == 118 && c1 == 97 && c2 == 114 && c3 == 105 && c4 == 97 && c5 == 98 && c6 == 108 && c7 == 101) ? 4 :
  (n == 6 && c0 == 111 && c1 == 117 && c2 == 116 && c3 == 112 && c4 == 117 && c5 == 116) ? 5 :
  (n == 8 && c0 == 114 && c1 == 101 && c2 == 115 && c3 == 111 && c4 == 117 && c5 == 114 && c6 == 99 && c7 == 101) ? 6 :
  (n == 4 && c0 == 100 && c1 == 97 && c2 == 116 && c3 == 97) ? 7 :
  0;

fn kw_need_lbl(k:int) -> int =
  (k == 1 || k == 2) ? 0 :
  (k >= 3 && k <= 5) ? 1 :
  (k == 6 || k == 7) ? 2 :
  -1;

fn set_st(s:ints, depth:int, instr:int, esc:int, err:int, mode:int,
          kwlen:int, blkcnt:int, retmode:int, need_lbl:int, got_lbl:int, lbl_len:int) -> ints =
  let s1 = w(s, 71, depth) in
  let s2 = w(s1, 72, instr) in
  let s3 = w(s2, 73, esc) in
  let s4 = w(s3, 74, err) in
  let s5 = w(s4, 75, mode) in
  let s6 = w(s5, 76, kwlen) in
  let s7 = w(s6, 77, blkcnt) in
  let s8 = w(s7, 79, retmode) in
  let s9 = w(s8, 80, need_lbl) in
  let s10 = w(s9, 81, got_lbl) in
  w(s10, 82, lbl_len);

fn step_byte(s:ints, pos:int) -> ints =
  let len = r(s, 70) in
  let depth = r(s, 71) in
  let instr = r(s, 72) in
  let esc = r(s, 73) in
  let err = r(s, 74) in
  let mode = r(s, 75) in
  let kwlen = r(s, 76) in
  let blkcnt = r(s, 77) in
  let retmode = r(s, 79) in
  let need_lbl = r(s, 80) in
  let got_lbl = r(s, 81) in
  let lbl_len = r(s, 82) in
  let active = (err == 0 && pos < len) ? 1 : 0 in
  let c = active == 1 ? r(s, 100 + pos) : 0 in
  let ws = is_ws(c) in
  let ids = is_id_start(c) in
  let idc = is_id_cont(c) in
  let lc = is_lbl_cont(c) in
  let pr = is_pr(c) in
  let stk_top = (depth >= 1 && depth <= 16) ? r(s, 310 + depth) : 0 in
  let kk = (mode == 1 && idc == 0) ? kw_kind(s, kwlen) : 0 in
  let knl = kw_need_lbl(kk) in

  // Mode 0: top-level idle
  let m0_hash = (mode == 0 && c == 35) ? 1 : 0 in
  let m0_sl = (mode == 0 && c == 47) ? 1 : 0 in
  let m0_id = (mode == 0 && ids == 1) ? 1 : 0 in
  let m0_err = (mode == 0 && ws == 0 && c != 35 && c != 47 && ids == 0) ? 1 : 0 in

  // Mode 1: top-level keyword accumulation
  let m1_cont_ok = (mode == 1 && idc == 1 && kwlen < 10) ? 1 : 0 in
  let m1_cont_ovf = (mode == 1 && idc == 1 && kwlen >= 10) ? 1 : 0 in
  let m1_end = (mode == 1 && idc == 0) ? 1 : 0 in
  let m1_bad = (m1_end == 1 && kk == 0) ? 1 : 0 in
  let m1_n0 = (m1_end == 1 && knl == 0) ? 1 : 0 in
  let m1_n12 = (m1_end == 1 && knl >= 1) ? 1 : 0 in
  let m1_n0_lb = (m1_n0 == 1 && c == 123) ? 1 : 0 in
  let m1_n0_ws = (m1_n0 == 1 && ws == 1) ? 1 : 0 in
  let m1_n0_hash = (m1_n0 == 1 && c == 35) ? 1 : 0 in
  let m1_n0_sl = (m1_n0 == 1 && c == 47) ? 1 : 0 in
  let m1_n0_err = (m1_n0 == 1 && c != 123 && ws == 0 && c != 35 && c != 47) ? 1 : 0 in
  let m1_n12_ws = (m1_n12 == 1 && ws == 1) ? 1 : 0 in
  let m1_n12_q = (m1_n12 == 1 && c == 34) ? 1 : 0 in
  let m1_n12_hash = (m1_n12 == 1 && c == 35) ? 1 : 0 in
  let m1_n12_sl = (m1_n12 == 1 && c == 47) ? 1 : 0 in
  let m1_n12_err = (m1_n12 == 1 && ws == 0 && c != 34 && c != 35 && c != 47) ? 1 : 0 in

  // Mode 2: expect quoted label '"'
  let m2_hash = (mode == 2 && c == 35) ? 1 : 0 in
  let m2_sl = (mode == 2 && c == 47) ? 1 : 0 in
  let m2_q = (mode == 2 && c == 34) ? 1 : 0 in
  let m2_err = (mode == 2 && ws == 0 && c != 35 && c != 47 && c != 34) ? 1 : 0 in

  // Mode 3: inside quoted label [A-Za-z_][A-Za-z0-9_-]*
  let m3_first_ok = (mode == 3 && lbl_len == 0 && ids == 1) ? 1 : 0 in
  let m3_first_bad = (mode == 3 && lbl_len == 0 && ids == 0) ? 1 : 0 in
  let m3_cont_ok = (mode == 3 && lbl_len >= 1 && lc == 1) ? 1 : 0 in
  let m3_close = (mode == 3 && lbl_len >= 1 && c == 34) ? 1 : 0 in
  let m3_close_more = (m3_close == 1 && (got_lbl + 1) < need_lbl) ? 1 : 0 in
  let m3_close_done = (m3_close == 1 && (got_lbl + 1) >= need_lbl) ? 1 : 0 in
  let m3_cont_bad = (mode == 3 && lbl_len >= 1 && lc == 0 && c != 34) ? 1 : 0 in

  // Mode 4: expect '{'
  let m4_hash = (mode == 4 && c == 35) ? 1 : 0 in
  let m4_sl = (mode == 4 && c == 47) ? 1 : 0 in
  let m4_lb = (mode == 4 && c == 123) ? 1 : 0 in
  let m4_err = (mode == 4 && ws == 0 && c != 35 && c != 47 && c != 123) ? 1 : 0 in

  // Mode 7: inside block
  let m7_str = (mode == 7 && instr == 1) ? 1 : 0 in
  let m7_str_esc_end = (m7_str == 1 && esc == 1 && pr == 1) ? 1 : 0 in
  let m7_str_esc_bad = (m7_str == 1 && esc == 1 && pr == 0) ? 1 : 0 in
  let m7_str_esc_start = (m7_str == 1 && esc == 0 && c == 92) ? 1 : 0 in
  let m7_str_close = (m7_str == 1 && esc == 0 && c == 34) ? 1 : 0 in
  let m7_str_ok = (m7_str == 1 && esc == 0 && c != 92 && c != 34 && pr == 1) ? 1 : 0 in
  let m7_str_err = (m7_str == 1 && m7_str_esc_end == 0 && m7_str_esc_start == 0 && m7_str_close == 0 && m7_str_ok == 0) ? 1 : 0 in

  let m7_raw = (mode == 7 && instr == 0) ? 1 : 0 in
  let m7_hash = (m7_raw == 1 && c == 35) ? 1 : 0 in
  let m7_sl = (m7_raw == 1 && c == 47) ? 1 : 0 in
  let m7_ws = (m7_raw == 1 && ws == 1) ? 1 : 0 in
  let m7_q = (m7_raw == 1 && c == 34) ? 1 : 0 in
  let m7_lb = (m7_raw == 1 && c == 123) ? 1 : 0 in
  let m7_lp = (m7_raw == 1 && c == 40) ? 1 : 0 in
  let m7_ls = (m7_raw == 1 && c == 91) ? 1 : 0 in
  let m7_open = (m7_lb == 1 || m7_lp == 1 || m7_ls == 1) ? 1 : 0 in
  let m7_open_ok = (m7_open == 1 && depth < 16) ? 1 : 0 in
  let m7_open_ovf = (m7_open == 1 && depth >= 16) ? 1 : 0 in
  let open_kind = m7_lb == 1 ? 1 : (m7_lp == 1 ? 2 : (m7_ls == 1 ? 3 : 0)) in

  let m7_rb = (m7_raw == 1 && c == 125) ? 1 : 0 in
  let m7_rp = (m7_raw == 1 && c == 41) ? 1 : 0 in
  let m7_rs = (m7_raw == 1 && c == 93) ? 1 : 0 in
  let m7_close = (m7_rb == 1 || m7_rp == 1 || m7_rs == 1) ? 1 : 0 in
  let close_kind = m7_rb == 1 ? 1 : (m7_rp == 1 ? 2 : (m7_rs == 1 ? 3 : 0)) in
  let m7_close_ok = (m7_close == 1 && depth >= 1 && stk_top == close_kind) ? 1 : 0 in
  let m7_close_bad = (m7_close == 1 && m7_close_ok == 0) ? 1 : 0 in
  let m7_close_root = (m7_close_ok == 1 && depth == 1) ? 1 : 0 in
  let m7_tok = (m7_raw == 1 && c >= 33 && c <= 126 && c != 35 && c != 47 && c != 34 && m7_open == 0 && m7_close == 0) ? 1 : 0 in
  let m7_bad = (m7_raw == 1 && m7_hash == 0 && m7_sl == 0 && m7_ws == 0 && m7_q == 0 && m7_open == 0 && m7_close == 0 && m7_tok == 0) ? 1 : 0 in

  // Mode 10: line comment (# or //)
  let m10_nl = (mode == 10 && (c == 10 || c == 13)) ? 1 : 0 in
  let m10_bad = (mode == 10 && c != 10 && c != 13 && c != 9 && pr == 0) ? 1 : 0 in

  // Mode 11: saw '/' expecting second '/'
  let m11_sl = (mode == 11 && c == 47) ? 1 : 0 in
  let m11_body_ok = (mode == 11 && c != 47 && retmode == 7 && (ws == 1 || pr == 1)) ? 1 : 0 in
  let m11_bad = (mode == 11 && m11_sl == 0 && m11_body_ok == 0) ? 1 : 0 in

  // Side writes: keyword buffer (340..349) & delimiter stack (310..326)
  let do_stk_root = (m1_n0_lb == 1 || m4_lb == 1) ? 1 : 0 in
  let s_kw0 = m0_id == 1 ? w(s, 340, c) : s in
  let s_kwn = m1_cont_ok == 1 ? w(s_kw0, 340 + kwlen, c) : s_kw0 in
  let s_st0 = do_stk_root == 1 ? w(s_kwn, 311, 1) : s_kwn in
  let s_stp = m7_open_ok == 1 ? w(s_st0, 310 + depth + 1, open_kind) : s_st0 in

  let n_err =
    (m0_err == 1 || m1_cont_ovf == 1 || m1_bad == 1 || m11_bad == 1) ? 1 :
    (m1_n12_err == 1 || m2_err == 1) ? 2 :
    (m3_first_bad == 1 || m3_cont_bad == 1) ? 3 :
    (m1_n0_err == 1 || m4_err == 1 || m7_close_bad == 1) ? 4 :
    m7_open_ovf == 1 ? 5 :
    (m7_str_err == 1 || m7_str_esc_bad == 1) ? 6 :
    (m7_bad == 1 || m10_bad == 1) ? 7 :
    err in

  let n_depth =
    do_stk_root == 1 ? 1 :
    m7_open_ok == 1 ? depth + 1 :
    m7_close_ok == 1 ? depth - 1 :
    depth in

  let n_instr =
    m7_str_close == 1 ? 0 :
    m7_q == 1 ? 1 :
    instr in

  let n_esc =
    m7_str_esc_end == 1 ? 0 :
    m7_str_esc_start == 1 ? 1 :
    esc in

  let any_hash = (m0_hash == 1 || m1_n0_hash == 1 || m1_n12_hash == 1 || m2_hash == 1 || m4_hash == 1 || m7_hash == 1) ? 1 : 0 in
  let any_sl = (m0_sl == 1 || m1_n0_sl == 1 || m1_n12_sl == 1 || m2_sl == 1 || m4_sl == 1 || m7_sl == 1) ? 1 : 0 in

  let n_mode =
    (any_hash == 1 || m11_sl == 1) ? 10 :
    any_sl == 1 ? 11 :
    m10_nl == 1 ? retmode :
    m11_body_ok == 1 ? 7 :
    m0_id == 1 ? 1 :
    m1_n0_ws == 1 ? 4 :
    m1_n12_ws == 1 ? 2 :
    (m1_n12_q == 1 || m2_q == 1) ? 3 :
    m3_close_more == 1 ? 2 :
    m3_close_done == 1 ? 4 :
    do_stk_root == 1 ? 7 :
    m7_close_root == 1 ? 0 :
    mode in

  let n_retmode =
    m0_hash == 1 || m0_sl == 1 ? 0 :
    (m1_n0_hash == 1 || m1_n0_sl == 1 || m4_hash == 1 || m4_sl == 1) ? 4 :
    (m1_n12_hash == 1 || m1_n12_sl == 1 || m2_hash == 1 || m2_sl == 1) ? 2 :
    (m7_hash == 1 || m7_sl == 1) ? 7 :
    retmode in

  let n_kwlen =
    m0_id == 1 ? 1 :
    m1_cont_ok == 1 ? kwlen + 1 :
    kwlen in

  let n_blkcnt = m7_close_root == 1 ? blkcnt + 1 : blkcnt in

  let n_need_lbl =
    (m1_n0 == 1 || m1_n12 == 1) ? knl :
    need_lbl in

  let n_got_lbl =
    (m1_n0 == 1 || m1_n12 == 1) ? 0 :
    m3_close == 1 ? got_lbl + 1 :
    got_lbl in

  let n_lbl_len =
    (m1_n12_q == 1 || m2_q == 1) ? 0 :
    (m3_first_ok == 1 || m3_cont_ok == 1) ? lbl_len + 1 :
    lbl_len in

  active == 1 ? set_st(s_stp, n_depth, n_instr, n_esc, n_err, n_mode, n_kwlen, n_blkcnt, n_retmode, n_need_lbl, n_got_lbl, n_lbl_len) : s;

fn validate(s:ints) -> ints =
  let s1 = set_st(s, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0) in
  let len = r(s1, 70) in
  let s2 = iterate(step_byte, 200, s1) in
  let mode = r(s2, 75) in
  let retmode = r(s2, 79) in
  let end_ok = (mode == 0 || (mode == 10 && retmode == 0)) ? 1 : 0 in
  let ok = (
    len > 0 &&
    r(s2, 74) == 0 &&
    r(s2, 71) == 0 &&
    r(s2, 72) == 0 &&
    r(s2, 73) == 0 &&
    r(s2, 77) >= 1 &&
    end_ok == 1
  ) ? 1 : 0 in
  w(s2, 78, ok);

fn run_case(s:ints, tid:int, expect:int) -> ints =
  let s1 = validate(s) in
  let got = r(s1, 78) in
  let pass = (got == expect) ? 1 : 0 in
  w(s1, tid, pass);

fn load_c0(s:ints) -> ints =
  let b0 = w(s, 100, 116) in
  let b1 = w(b0, 101, 101) in
  let b2 = w(b1, 102, 114) in
  let b3 = w(b2, 103, 114) in
  let b4 = w(b3, 104, 97) in
  let b5 = w(b4, 105, 102) in
  let b6 = w(b5, 106, 111) in
  let b7 = w(b6, 107, 114) in
  let b8 = w(b7, 108, 109) in
  let b9 = w(b8, 109, 32) in
  let b10 = w(b9, 110, 123) in
  let b11 = w(b10, 111, 32) in
  let b12 = w(b11, 112, 114) in
  let b13 = w(b12, 113, 101) in
  let b14 = w(b13, 114, 113) in
  let b15 = w(b14, 115, 117) in
  let b16 = w(b15, 116, 105) in
  let b17 = w(b16, 117, 114) in
  let b18 = w(b17, 118, 101) in
  let b19 = w(b18, 119, 100) in
  let b20 = w(b19, 120, 95) in
  let b21 = w(b20, 121, 118) in
  let b22 = w(b21, 122, 101) in
  let b23 = w(b22, 123, 114) in
  let b24 = w(b23, 124, 115) in
  let b25 = w(b24, 125, 105) in
  let b26 = w(b25, 126, 111) in
  let b27 = w(b26, 127, 110) in
  let b28 = w(b27, 128, 32) in
  let b29 = w(b28, 129, 61) in
  let b30 = w(b29, 130, 32) in
  let b31 = w(b30, 131, 34) in
  let b32 = w(b31, 132, 62) in
  let b33 = w(b32, 133, 61) in
  let b34 = w(b33, 134, 32) in
  let b35 = w(b34, 135, 49) in
  let b36 = w(b35, 136, 46) in
  let b37 = w(b36, 137, 53) in
  let b38 = w(b37, 138, 34) in
  let b39 = w(b38, 139, 32) in
  let b40 = w(b39, 140, 125) in
  w(b40, 70, 41);

fn load_c1(s:ints) -> ints =
  let b0 = w(s, 100, 112) in
  let b1 = w(b0, 101, 114) in
  let b2 = w(b1, 102, 111) in
  let b3 = w(b2, 103, 118) in
  let b4 = w(b3, 104, 105) in
  let b5 = w(b4, 105, 100) in
  let b6 = w(b5, 106, 101) in
  let b7 = w(b6, 107, 114) in
  let b8 = w(b7, 108, 32) in
  let b9 = w(b8, 109, 34) in
  let b10 = w(b9, 110, 97) in
  let b11 = w(b10, 111, 119) in
  let b12 = w(b11, 112, 115) in
  let b13 = w(b12, 113, 34) in
  let b14 = w(b13, 114, 32) in
  let b15 = w(b14, 115, 123) in
  let b16 = w(b15, 116, 32) in
  let b17 = w(b16, 117, 114) in
  let b18 = w(b17, 118, 101) in
  let b19 = w(b18, 119, 103) in
  let b20 = w(b19, 120, 105) in
  let b21 = w(b20, 121, 111) in
  let b22 = w(b21, 122, 110) in
  let b23 = w(b22, 123, 32) in
  let b24 = w(b23, 124, 61) in
  let b25 = w(b24, 125, 32) in
  let b26 = w(b25, 126, 34) in
  let b27 = w(b26, 127, 117) in
  let b28 = w(b27, 128, 115) in
  let b29 = w(b28, 129, 45) in
  let b30 = w(b29, 130, 101) in
  let b31 = w(b30, 131, 97) in
  let b32 = w(b31, 132, 115) in
  let b33 = w(b32, 133, 116) in
  let b34 = w(b33, 134, 45) in
  let b35 = w(b34, 135, 49) in
  let b36 = w(b35, 136, 34) in
  let b37 = w(b36, 137, 32) in
  let b38 = w(b37, 138, 125) in
  w(b38, 70, 39);

fn load_c2(s:ints) -> ints =
  let b0 = w(s, 100, 114) in
  let b1 = w(b0, 101, 101) in
  let b2 = w(b1, 102, 115) in
  let b3 = w(b2, 103, 111) in
  let b4 = w(b3, 104, 117) in
  let b5 = w(b4, 105, 114) in
  let b6 = w(b5, 106, 99) in
  let b7 = w(b6, 107, 101) in
  let b8 = w(b7, 108, 32) in
  let b9 = w(b8, 109, 34) in
  let b10 = w(b9, 110, 97) in
  let b11 = w(b10, 111, 119) in
  let b12 = w(b11, 112, 115) in
  let b13 = w(b12, 113, 95) in
  let b14 = w(b13, 114, 115) in
  let b15 = w(b14, 115, 51) in
  let b16 = w(b15, 116, 95) in
  let b17 = w(b16, 117, 98) in
  let b18 = w(b17, 118, 117) in
  let b19 = w(b18, 119, 99) in
  let b20 = w(b19, 120, 107) in
  let b21 = w(b20, 121, 101) in
  let b22 = w(b21, 122, 116) in
  let b23 = w(b22, 123, 34) in
  let b24 = w(b23, 124, 32) in
  let b25 = w(b24, 125, 34) in
  let b26 = w(b25, 126, 108) in
  let b27 = w(b26, 127, 111) in
  let b28 = w(b27, 128, 103) in
  let b29 = w(b28, 129, 115) in
  let b30 = w(b29, 130, 34) in
  let b31 = w(b30, 131, 32) in
  let b32 = w(b31, 132, 123) in
  let b33 = w(b32, 133, 32) in
  let b34 = w(b33, 134, 98) in
  let b35 = w(b34, 135, 117) in
  let b36 = w(b35, 136, 99) in
  let b37 = w(b36, 137, 107) in
  let b38 = w(b37, 138, 101) in
  let b39 = w(b38, 139, 116) in
  let b40 = w(b39, 140, 32) in
  let b41 = w(b40, 141, 61) in
  let b42 = w(b41, 142, 32) in
  let b43 = w(b42, 143, 34) in
  let b44 = w(b43, 144, 109) in
  let b45 = w(b44, 145, 121) in
  let b46 = w(b45, 146, 45) in
  let b47 = w(b46, 147, 108) in
  let b48 = w(b47, 148, 111) in
  let b49 = w(b48, 149, 103) in
  let b50 = w(b49, 150, 115) in
  let b51 = w(b50, 151, 34) in
  let b52 = w(b51, 152, 32) in
  let b53 = w(b52, 153, 125) in
  w(b53, 70, 54);

fn load_c3(s:ints) -> ints =
  let b0 = w(s, 100, 100) in
  let b1 = w(b0, 101, 97) in
  let b2 = w(b1, 102, 116) in
  let b3 = w(b2, 103, 97) in
  let b4 = w(b3, 104, 32) in
  let b5 = w(b4, 105, 34) in
  let b6 = w(b5, 106, 97) in
  let b7 = w(b6, 107, 119) in
  let b8 = w(b7, 108, 115) in
  let b9 = w(b8, 109, 95) in
  let b10 = w(b9, 110, 97) in
  let b11 = w(b10, 111, 109) in
  let b12 = w(b11, 112, 105) in
  let b13 = w(b12, 113, 34) in
  let b14 = w(b13, 114, 32) in
  let b15 = w(b14, 115, 34) in
  let b16 = w(b15, 116, 117) in
  let b17 = w(b16, 117, 98) in
  let b18 = w(b17, 118, 117) in
  let b19 = w(b18, 119, 110) in
  let b20 = w(b19, 120, 116) in
  let b21 = w(b20, 121, 117) in
  let b22 = w(b21, 122, 34) in
  let b23 = w(b22, 123, 32) in
  let b24 = w(b23, 124, 123) in
  let b25 = w(b24, 125, 32) in
  let b26 = w(b25, 126, 109) in
  let b27 = w(b26, 127, 111) in
  let b28 = w(b27, 128, 115) in
  let b29 = w(b28, 129, 116) in
  let b30 = w(b29, 130, 95) in
  let b31 = w(b30, 131, 114) in
  let b32 = w(b31, 132, 101) in
  let b33 = w(b32, 133, 99) in
  let b34 = w(b33, 134, 101) in
  let b35 = w(b34, 135, 110) in
  let b36 = w(b35, 136, 116) in
  let b37 = w(b36, 137, 32) in
  let b38 = w(b37, 138, 61) in
  let b39 = w(b38, 139, 32) in
  let b40 = w(b39, 140, 116) in
  let b41 = w(b40, 141, 114) in
  let b42 = w(b41, 142, 117) in
  let b43 = w(b42, 143, 101) in
  let b44 = w(b43, 144, 32) in
  let b45 = w(b44, 145, 125) in
  w(b45, 70, 46);

fn load_c4(s:ints) -> ints =
  let b0 = w(s, 100, 118) in
  let b1 = w(b0, 101, 97) in
  let b2 = w(b1, 102, 114) in
  let b3 = w(b2, 103, 105) in
  let b4 = w(b3, 104, 97) in
  let b5 = w(b4, 105, 98) in
  let b6 = w(b5, 106, 108) in
  let b7 = w(b6, 107, 101) in
  let b8 = w(b7, 108, 32) in
  let b9 = w(b8, 109, 34) in
  let b10 = w(b9, 110, 101) in
  let b11 = w(b10, 111, 110) in
  let b12 = w(b11, 112, 118) in
  let b13 = w(b12, 113, 34) in
  let b14 = w(b13, 114, 32) in
  let b15 = w(b14, 115, 123) in
  let b16 = w(b15, 116, 32) in
  let b17 = w(b16, 117, 116) in
  let b18 = w(b17, 118, 121) in
  let b19 = w(b18, 119, 112) in
  let b20 = w(b19, 120, 101) in
  let b21 = w(b20, 121, 32) in
  let b22 = w(b21, 122, 61) in
  let b23 = w(b22, 123, 32) in
  let b24 = w(b23, 124, 115) in
  let b25 = w(b24, 125, 116) in
  let b26 = w(b25, 126, 114) in
  let b27 = w(b26, 127, 105) in
  let b28 = w(b27, 128, 110) in
  let b29 = w(b28, 129, 103) in
  let b30 = w(b29, 130, 32) in
  let b31 = w(b30, 131, 125) in
  w(b31, 70, 32);

fn load_c5(s:ints) -> ints =
  let b0 = w(s, 100, 111) in
  let b1 = w(b0, 101, 117) in
  let b2 = w(b1, 102, 116) in
  let b3 = w(b2, 103, 112) in
  let b4 = w(b3, 104, 117) in
  let b5 = w(b4, 105, 116) in
  let b6 = w(b5, 106, 32) in
  let b7 = w(b6, 107, 34) in
  let b8 = w(b7, 108, 117) in
  let b9 = w(b8, 109, 114) in
  let b10 = w(b9, 110, 108) in
  let b11 = w(b10, 111, 34) in
  let b12 = w(b11, 112, 32) in
  let b13 = w(b12, 113, 123) in
  let b14 = w(b13, 114, 32) in
  let b15 = w(b14, 115, 118) in
  let b16 = w(b15, 116, 97) in
  let b17 = w(b16, 117, 108) in
  let b18 = w(b17, 118, 117) in
  let b19 = w(b18, 119, 101) in
  let b20 = w(b19, 120, 32) in
  let b21 = w(b20, 121, 61) in
  let b22 = w(b21, 122, 32) in
  let b23 = w(b22, 123, 97) in
  let b24 = w(b23, 124, 119) in
  let b25 = w(b24, 125, 115) in
  let b26 = w(b25, 126, 95) in
  let b27 = w(b26, 127, 115) in
  let b28 = w(b27, 128, 51) in
  let b29 = w(b28, 129, 95) in
  let b30 = w(b29, 130, 98) in
  let b31 = w(b30, 131, 117) in
  let b32 = w(b31, 132, 99) in
  let b33 = w(b32, 133, 107) in
  let b34 = w(b33, 134, 101) in
  let b35 = w(b34, 135, 116) in
  let b36 = w(b35, 136, 46) in
  let b37 = w(b36, 137, 108) in
  let b38 = w(b37, 138, 111) in
  let b39 = w(b38, 139, 103) in
  let b40 = w(b39, 140, 115) in
  let b41 = w(b40, 141, 46) in
  let b42 = w(b41, 142, 97) in
  let b43 = w(b42, 143, 114) in
  let b44 = w(b43, 144, 110) in
  let b45 = w(b44, 145, 32) in
  let b46 = w(b45, 146, 125) in
  w(b46, 70, 47);

fn load_c6(s:ints) -> ints =
  let b0 = w(s, 100, 108) in
  let b1 = w(b0, 101, 111) in
  let b2 = w(b1, 102, 99) in
  let b3 = w(b2, 103, 97) in
  let b4 = w(b3, 104, 108) in
  let b5 = w(b4, 105, 115) in
  let b6 = w(b5, 106, 32) in
  let b7 = w(b6, 107, 123) in
  let b8 = w(b7, 108, 32) in
  let b9 = w(b8, 109, 116) in
  let b10 = w(b9, 110, 97) in
  let b11 = w(b10, 111, 103) in
  let b12 = w(b11, 112, 115) in
  let b13 = w(b12, 113, 32) in
  let b14 = w(b13, 114, 61) in
  let b15 = w(b14, 115, 32) in
  let b16 = w(b15, 116, 123) in
  let b17 = w(b16, 117, 32) in
  let b18 = w(b17, 118, 101) in
  let b19 = w(b18, 119, 110) in
  let b20 = w(b19, 120, 118) in
  let b21 = w(b20, 121, 32) in
  let b22 = w(b21, 122, 61) in
  let b23 = w(b22, 123, 32) in
  let b24 = w(b23, 124, 34) in
  let b25 = w(b24, 125, 112) in
  let b26 = w(b25, 126, 114) in
  let b27 = w(b26, 127, 111) in
  let b28 = w(b27, 128, 100) in
  let b29 = w(b28, 129, 34) in
  let b30 = w(b29, 130, 44) in
  let b31 = w(b30, 131, 32) in
  let b32 = w(b31, 132, 108) in
  let b33 = w(b32, 133, 105) in
  let b34 = w(b33, 134, 115) in
  let b35 = w(b34, 135, 116) in
  let b36 = w(b35, 136, 32) in
  let b37 = w(b36, 137, 61) in
  let b38 = w(b37, 138, 32) in
  let b39 = w(b38, 139, 91) in
  let b40 = w(b39, 140, 49) in
  let b41 = w(b40, 141, 44) in
  let b42 = w(b41, 142, 32) in
  let b43 = w(b42, 143, 50) in
  let b44 = w(b43, 144, 93) in
  let b45 = w(b44, 145, 32) in
  let b46 = w(b45, 146, 125) in
  let b47 = w(b46, 147, 32) in
  let b48 = w(b47, 148, 125) in
  w(b48, 70, 49);

fn load_c7(s:ints) -> ints =
  let b0 = w(s, 100, 35) in
  let b1 = w(b0, 101, 32) in
  let b2 = w(b1, 102, 104) in
  let b3 = w(b2, 103, 97) in
  let b4 = w(b3, 104, 115) in
  let b5 = w(b4, 105, 104) in
  let b6 = w(b5, 106, 32) in
  let b7 = w(b6, 107, 99) in
  let b8 = w(b7, 108, 111) in
  let b9 = w(b8, 109, 109) in
  let b10 = w(b9, 110, 109) in
  let b11 = w(b10, 111, 101) in
  let b12 = w(b11, 112, 110) in
  let b13 = w(b12, 113, 116) in
  let b14 = w(b13, 114, 10) in
  let b15 = w(b14, 115, 47) in
  let b16 = w(b15, 116, 47) in
  let b17 = w(b16, 117, 32) in
  let b18 = w(b17, 118, 115) in
  let b19 = w(b18, 119, 108) in
  let b20 = w(b19, 120, 97) in
  let b21 = w(b20, 121, 115) in
  let b22 = w(b21, 122, 104) in
  let b23 = w(b22, 123, 32) in
  let b24 = w(b23, 124, 99) in
  let b25 = w(b24, 125, 111) in
  let b26 = w(b25, 126, 109) in
  let b27 = w(b26, 127, 109) in
  let b28 = w(b27, 128, 101) in
  let b29 = w(b28, 129, 110) in
  let b30 = w(b29, 130, 116) in
  let b31 = w(b30, 131, 10) in
  let b32 = w(b31, 132, 114) in
  let b33 = w(b32, 133, 101) in
  let b34 = w(b33, 134, 115) in
  let b35 = w(b34, 135, 111) in
  let b36 = w(b35, 136, 117) in
  let b37 = w(b36, 137, 114) in
  let b38 = w(b37, 138, 99) in
  let b39 = w(b38, 139, 101) in
  let b40 = w(b39, 140, 32) in
  let b41 = w(b40, 141, 34) in
  let b42 = w(b41, 142, 110) in
  let b43 = w(b42, 143, 117) in
  let b44 = w(b43, 144, 108) in
  let b45 = w(b44, 145, 108) in
  let b46 = w(b45, 146, 95) in
  let b47 = w(b46, 147, 114) in
  let b48 = w(b47, 148, 101) in
  let b49 = w(b48, 149, 115) in
  let b50 = w(b49, 150, 111) in
  let b51 = w(b50, 151, 117) in
  let b52 = w(b51, 152, 114) in
  let b53 = w(b52, 153, 99) in
  let b54 = w(b53, 154, 101) in
  let b55 = w(b54, 155, 34) in
  let b56 = w(b55, 156, 32) in
  let b57 = w(b56, 157, 34) in
  let b58 = w(b57, 158, 116) in
  let b59 = w(b58, 159, 104) in
  let b60 = w(b59, 160, 105) in
  let b61 = w(b60, 161, 115) in
  let b62 = w(b61, 162, 45) in
  let b63 = w(b62, 163, 49) in
  let b64 = w(b63, 164, 34) in
  let b65 = w(b64, 165, 32) in
  let b66 = w(b65, 166, 123) in
  let b67 = w(b66, 167, 125) in
  let b68 = w(b67, 168, 10) in
  w(b68, 70, 69);

fn load_c8(s:ints) -> ints =
  let b0 = w(s, 100, 114) in
  let b1 = w(b0, 101, 101) in
  let b2 = w(b1, 102, 115) in
  let b3 = w(b2, 103, 111) in
  let b4 = w(b3, 104, 117) in
  let b5 = w(b4, 105, 114) in
  let b6 = w(b5, 106, 99) in
  let b7 = w(b6, 107, 101) in
  let b8 = w(b7, 108, 32) in
  let b9 = w(b8, 109, 34) in
  let b10 = w(b9, 110, 97) in
  let b11 = w(b10, 111, 95) in
  let b12 = w(b11, 112, 98) in
  let b13 = w(b12, 113, 45) in
  let b14 = w(b13, 114, 49) in
  let b15 = w(b14, 115, 34) in
  let b16 = w(b15, 116, 32) in
  let b17 = w(b16, 117, 34) in
  let b18 = w(b17, 118, 95) in
  let b19 = w(b18, 119, 99) in
  let b20 = w(b19, 120, 45) in
  let b21 = w(b20, 121, 50) in
  let b22 = w(b21, 122, 34) in
  let b23 = w(b22, 123, 32) in
  let b24 = w(b23, 124, 123) in
  let b25 = w(b24, 125, 32) in
  let b26 = w(b25, 126, 109) in
  let b27 = w(b26, 127, 115) in
  let b28 = w(b27, 128, 103) in
  let b29 = w(b28, 129, 32) in
  let b30 = w(b29, 130, 61) in
  let b31 = w(b30, 131, 32) in
  let b32 = w(b31, 132, 34) in
  let b33 = w(b32, 133, 104) in
  let b34 = w(b33, 134, 105) in
  let b35 = w(b34, 135, 92) in
  let b36 = w(b35, 136, 34) in
  let b37 = w(b36, 137, 116) in
  let b38 = w(b37, 138, 104) in
  let b39 = w(b38, 139, 101) in
  let b40 = w(b39, 140, 114) in
  let b41 = w(b40, 141, 101) in
  let b42 = w(b41, 142, 92) in
  let b43 = w(b42, 143, 92) in
  let b44 = w(b43, 144, 111) in
  let b45 = w(b44, 145, 107) in
  let b46 = w(b45, 146, 34) in
  let b47 = w(b46, 147, 32) in
  let b48 = w(b47, 148, 125) in
  w(b48, 70, 49);

fn load_c9(s:ints) -> ints =
  let b0 = w(s, 100, 116) in
  let b1 = w(b0, 101, 101) in
  let b2 = w(b1, 102, 114) in
  let b3 = w(b2, 103, 114) in
  let b4 = w(b3, 104, 97) in
  let b5 = w(b4, 105, 102) in
  let b6 = w(b5, 106, 111) in
  let b7 = w(b6, 107, 114) in
  let b8 = w(b7, 108, 109) in
  let b9 = w(b8, 109, 123) in
  let b10 = w(b9, 110, 125) in
  w(b10, 70, 11);

fn load_c10(s:ints) -> ints =
  let b0 = w(s, 100, 112) in
  let b1 = w(b0, 101, 114) in
  let b2 = w(b1, 102, 111) in
  let b3 = w(b2, 103, 118) in
  let b4 = w(b3, 104, 105) in
  let b5 = w(b4, 105, 100) in
  let b6 = w(b5, 106, 101) in
  let b7 = w(b6, 107, 114) in
  let b8 = w(b7, 108, 32) in
  let b9 = w(b8, 109, 34) in
  let b10 = w(b9, 110, 97) in
  let b11 = w(b10, 111, 119) in
  let b12 = w(b11, 112, 115) in
  let b13 = w(b12, 113, 34) in
  let b14 = w(b13, 114, 32) in
  let b15 = w(b14, 115, 123) in
  let b16 = w(b15, 116, 32) in
  let b17 = w(b16, 117, 47) in
  let b18 = w(b17, 118, 47) in
  let b19 = w(b18, 119, 32) in
  let b20 = w(b19, 120, 105) in
  let b21 = w(b20, 121, 110) in
  let b22 = w(b21, 122, 110) in
  let b23 = w(b22, 123, 101) in
  let b24 = w(b23, 124, 114) in
  let b25 = w(b24, 125, 32) in
  let b26 = w(b25, 126, 99) in
  let b27 = w(b26, 127, 111) in
  let b28 = w(b27, 128, 109) in
  let b29 = w(b28, 129, 109) in
  let b30 = w(b29, 130, 101) in
  let b31 = w(b30, 131, 110) in
  let b32 = w(b31, 132, 116) in
  let b33 = w(b32, 133, 10) in
  let b34 = w(b33, 134, 32) in
  let b35 = w(b34, 135, 114) in
  let b36 = w(b35, 136, 101) in
  let b37 = w(b36, 137, 103) in
  let b38 = w(b37, 138, 105) in
  let b39 = w(b38, 139, 111) in
  let b40 = w(b39, 140, 110) in
  let b41 = w(b40, 141, 32) in
  let b42 = w(b41, 142, 61) in
  let b43 = w(b42, 143, 32) in
  let b44 = w(b43, 144, 34) in
  let b45 = w(b44, 145, 101) in
  let b46 = w(b45, 146, 117) in
  let b47 = w(b46, 147, 45) in
  let b48 = w(b47, 148, 119) in
  let b49 = w(b48, 149, 101) in
  let b50 = w(b49, 150, 115) in
  let b51 = w(b50, 151, 116) in
  let b52 = w(b51, 152, 45) in
  let b53 = w(b52, 153, 49) in
  let b54 = w(b53, 154, 34) in
  let b55 = w(b54, 155, 32) in
  let b56 = w(b55, 156, 125) in
  w(b56, 70, 57);

fn load_c11(s:ints) -> ints =
  let b0 = w(s, 100, 108) in
  let b1 = w(b0, 101, 111) in
  let b2 = w(b1, 102, 99) in
  let b3 = w(b2, 103, 97) in
  let b4 = w(b3, 104, 108) in
  let b5 = w(b4, 105, 115) in
  let b6 = w(b5, 106, 32) in
  let b7 = w(b6, 107, 123) in
  let b8 = w(b7, 108, 123) in
  let b9 = w(b8, 109, 123) in
  let b10 = w(b9, 110, 123) in
  let b11 = w(b10, 111, 123) in
  let b12 = w(b11, 112, 123) in
  let b13 = w(b12, 113, 123) in
  let b14 = w(b13, 114, 123) in
  let b15 = w(b14, 115, 123) in
  let b16 = w(b15, 116, 123) in
  let b17 = w(b16, 117, 123) in
  let b18 = w(b17, 118, 123) in
  let b19 = w(b18, 119, 123) in
  let b20 = w(b19, 120, 123) in
  let b21 = w(b20, 121, 123) in
  let b22 = w(b21, 122, 123) in
  let b23 = w(b22, 123, 32) in
  let b24 = w(b23, 124, 97) in
  let b25 = w(b24, 125, 32) in
  let b26 = w(b25, 126, 61) in
  let b27 = w(b26, 127, 32) in
  let b28 = w(b27, 128, 49) in
  let b29 = w(b28, 129, 32) in
  let b30 = w(b29, 130, 125) in
  let b31 = w(b30, 131, 125) in
  let b32 = w(b31, 132, 125) in
  let b33 = w(b32, 133, 125) in
  let b34 = w(b33, 134, 125) in
  let b35 = w(b34, 135, 125) in
  let b36 = w(b35, 136, 125) in
  let b37 = w(b36, 137, 125) in
  let b38 = w(b37, 138, 125) in
  let b39 = w(b38, 139, 125) in
  let b40 = w(b39, 140, 125) in
  let b41 = w(b40, 141, 125) in
  let b42 = w(b41, 142, 125) in
  let b43 = w(b42, 143, 125) in
  let b44 = w(b43, 144, 125) in
  let b45 = w(b44, 145, 125) in
  w(b45, 70, 46);

fn load_c12(s:ints) -> ints =
  w(s, 70, 0);

fn load_c13(s:ints) -> ints =
  let b0 = w(s, 100, 32) in
  let b1 = w(b0, 101, 32) in
  let b2 = w(b1, 102, 32) in
  let b3 = w(b2, 103, 9) in
  let b4 = w(b3, 104, 13) in
  let b5 = w(b4, 105, 10) in
  let b6 = w(b5, 106, 32) in
  let b7 = w(b6, 107, 32) in
  w(b7, 70, 8);

fn load_c14(s:ints) -> ints =
  let b0 = w(s, 100, 35) in
  let b1 = w(b0, 101, 32) in
  let b2 = w(b1, 102, 99) in
  let b3 = w(b2, 103, 111) in
  let b4 = w(b3, 104, 109) in
  let b5 = w(b4, 105, 109) in
  let b6 = w(b5, 106, 101) in
  let b7 = w(b6, 107, 110) in
  let b8 = w(b7, 108, 116) in
  let b9 = w(b8, 109, 32) in
  let b10 = w(b9, 110, 111) in
  let b11 = w(b10, 111, 110) in
  let b12 = w(b11, 112, 108) in
  let b13 = w(b12, 113, 121) in
  let b14 = w(b13, 114, 10) in
  let b15 = w(b14, 115, 47) in
  let b16 = w(b15, 116, 47) in
  let b17 = w(b16, 117, 32) in
  let b18 = w(b17, 118, 115) in
  let b19 = w(b18, 119, 101) in
  let b20 = w(b19, 120, 99) in
  let b21 = w(b20, 121, 111) in
  let b22 = w(b21, 122, 110) in
  let b23 = w(b22, 123, 100) in
  let b24 = w(b23, 124, 32) in
  let b25 = w(b24, 125, 99) in
  let b26 = w(b25, 126, 111) in
  let b27 = w(b26, 127, 109) in
  let b28 = w(b27, 128, 109) in
  let b29 = w(b28, 129, 101) in
  let b30 = w(b29, 130, 110) in
  let b31 = w(b30, 131, 116) in
  let b32 = w(b31, 132, 10) in
  w(b32, 70, 33);

fn load_c15(s:ints) -> ints =
  let b0 = w(s, 100, 109) in
  let b1 = w(b0, 101, 111) in
  let b2 = w(b1, 102, 100) in
  let b3 = w(b2, 103, 117) in
  let b4 = w(b3, 104, 108) in
  let b5 = w(b4, 105, 101) in
  let b6 = w(b5, 106, 32) in
  let b7 = w(b6, 107, 34) in
  let b8 = w(b7, 108, 118) in
  let b9 = w(b8, 109, 112) in
  let b10 = w(b9, 110, 99) in
  let b11 = w(b10, 111, 34) in
  let b12 = w(b11, 112, 32) in
  let b13 = w(b12, 113, 123) in
  let b14 = w(b13, 114, 32) in
  let b15 = w(b14, 115, 115) in
  let b16 = w(b15, 116, 111) in
  let b17 = w(b16, 117, 117) in
  let b18 = w(b17, 118, 114) in
  let b19 = w(b18, 119, 99) in
  let b20 = w(b19, 120, 101) in
  let b21 = w(b20, 121, 32) in
  let b22 = w(b21, 122, 61) in
  let b23 = w(b22, 123, 32) in
  let b24 = w(b23, 124, 34) in
  let b25 = w(b24, 125, 46) in
  let b26 = w(b25, 126, 47) in
  let b27 = w(b26, 127, 118) in
  let b28 = w(b27, 128, 112) in
  let b29 = w(b28, 129, 99) in
  let b30 = w(b29, 130, 34) in
  let b31 = w(b30, 131, 32) in
  let b32 = w(b31, 132, 125) in
  w(b32, 70, 33);

fn load_c16(s:ints) -> ints =
  let b0 = w(s, 100, 117) in
  let b1 = w(b0, 101, 110) in
  let b2 = w(b1, 102, 107) in
  let b3 = w(b2, 103, 110) in
  let b4 = w(b3, 104, 111) in
  let b5 = w(b4, 105, 119) in
  let b6 = w(b5, 106, 110) in
  let b7 = w(b6, 107, 32) in
  let b8 = w(b7, 108, 123) in
  let b9 = w(b8, 109, 32) in
  let b10 = w(b9, 110, 97) in
  let b11 = w(b10, 111, 32) in
  let b12 = w(b11, 112, 61) in
  let b13 = w(b12, 113, 32) in
  let b14 = w(b13, 114, 49) in
  let b15 = w(b14, 115, 32) in
  let b16 = w(b15, 116, 125) in
  w(b16, 70, 17);

fn load_c17(s:ints) -> ints =
  let b0 = w(s, 100, 116) in
  let b1 = w(b0, 101, 101) in
  let b2 = w(b1, 102, 114) in
  let b3 = w(b2, 103, 114) in
  let b4 = w(b3, 104, 97) in
  let b5 = w(b4, 105, 102) in
  let b6 = w(b5, 106, 111) in
  let b7 = w(b6, 107, 114) in
  let b8 = w(b7, 108, 109) in
  let b9 = w(b8, 109, 32) in
  let b10 = w(b9, 110, 34) in
  let b11 = w(b10, 111, 108) in
  let b12 = w(b11, 112, 98) in
  let b13 = w(b12, 113, 108) in
  let b14 = w(b13, 114, 34) in
  let b15 = w(b14, 115, 32) in
  let b16 = w(b15, 116, 123) in
  let b17 = w(b16, 117, 125) in
  w(b17, 70, 18);

fn load_c18(s:ints) -> ints =
  let b0 = w(s, 100, 108) in
  let b1 = w(b0, 101, 111) in
  let b2 = w(b1, 102, 99) in
  let b3 = w(b2, 103, 97) in
  let b4 = w(b3, 104, 108) in
  let b5 = w(b4, 105, 115) in
  let b6 = w(b5, 106, 32) in
  let b7 = w(b6, 107, 34) in
  let b8 = w(b7, 108, 108) in
  let b9 = w(b8, 109, 98) in
  let b10 = w(b9, 110, 108) in
  let b11 = w(b10, 111, 34) in
  let b12 = w(b11, 112, 32) in
  let b13 = w(b12, 113, 123) in
  let b14 = w(b13, 114, 125) in
  w(b14, 70, 15);

fn load_c19(s:ints) -> ints =
  let b0 = w(s, 100, 112) in
  let b1 = w(b0, 101, 114) in
  let b2 = w(b1, 102, 111) in
  let b3 = w(b2, 103, 118) in
  let b4 = w(b3, 104, 105) in
  let b5 = w(b4, 105, 100) in
  let b6 = w(b5, 106, 101) in
  let b7 = w(b6, 107, 114) in
  let b8 = w(b7, 108, 32) in
  let b9 = w(b8, 109, 123) in
  let b10 = w(b9, 110, 125) in
  w(b10, 70, 11);

fn load_c20(s:ints) -> ints =
  let b0 = w(s, 100, 112) in
  let b1 = w(b0, 101, 114) in
  let b2 = w(b1, 102, 111) in
  let b3 = w(b2, 103, 118) in
  let b4 = w(b3, 104, 105) in
  let b5 = w(b4, 105, 100) in
  let b6 = w(b5, 106, 101) in
  let b7 = w(b6, 107, 114) in
  let b8 = w(b7, 108, 32) in
  let b9 = w(b8, 109, 97) in
  let b10 = w(b9, 110, 119) in
  let b11 = w(b10, 111, 115) in
  let b12 = w(b11, 112, 32) in
  let b13 = w(b12, 113, 123) in
  let b14 = w(b13, 114, 125) in
  w(b14, 70, 15);

fn load_c21(s:ints) -> ints =
  let b0 = w(s, 100, 112) in
  let b1 = w(b0, 101, 114) in
  let b2 = w(b1, 102, 111) in
  let b3 = w(b2, 103, 118) in
  let b4 = w(b3, 104, 105) in
  let b5 = w(b4, 105, 100) in
  let b6 = w(b5, 106, 101) in
  let b7 = w(b6, 107, 114) in
  let b8 = w(b7, 108, 32) in
  let b9 = w(b8, 109, 34) in
  let b10 = w(b9, 110, 97) in
  let b11 = w(b10, 111, 119) in
  let b12 = w(b11, 112, 115) in
  let b13 = w(b12, 113, 34) in
  let b14 = w(b13, 114, 32) in
  let b15 = w(b14, 115, 34) in
  let b16 = w(b15, 116, 101) in
  let b17 = w(b16, 117, 120) in
  let b18 = w(b17, 118, 116) in
  let b19 = w(b18, 119, 114) in
  let b20 = w(b19, 120, 97) in
  let b21 = w(b20, 121, 34) in
  let b22 = w(b21, 122, 32) in
  let b23 = w(b22, 123, 123) in
  let b24 = w(b23, 124, 125) in
  w(b24, 70, 25);

fn load_c22(s:ints) -> ints =
  let b0 = w(s, 100, 118) in
  let b1 = w(b0, 101, 97) in
  let b2 = w(b1, 102, 114) in
  let b3 = w(b2, 103, 105) in
  let b4 = w(b3, 104, 97) in
  let b5 = w(b4, 105, 98) in
  let b6 = w(b5, 106, 108) in
  let b7 = w(b6, 107, 101) in
  let b8 = w(b7, 108, 32) in
  let b9 = w(b8, 109, 123) in
  let b10 = w(b9, 110, 125) in
  w(b10, 70, 11);

fn load_c23(s:ints) -> ints =
  let b0 = w(s, 100, 111) in
  let b1 = w(b0, 101, 117) in
  let b2 = w(b1, 102, 116) in
  let b3 = w(b2, 103, 112) in
  let b4 = w(b3, 104, 117) in
  let b5 = w(b4, 105, 116) in
  let b6 = w(b5, 106, 32) in
  let b7 = w(b6, 107, 123) in
  let b8 = w(b7, 108, 125) in
  w(b8, 70, 9);

fn load_c24(s:ints) -> ints =
  let b0 = w(s, 100, 114) in
  let b1 = w(b0, 101, 101) in
  let b2 = w(b1, 102, 115) in
  let b3 = w(b2, 103, 111) in
  let b4 = w(b3, 104, 117) in
  let b5 = w(b4, 105, 114) in
  let b6 = w(b5, 106, 99) in
  let b7 = w(b6, 107, 101) in
  let b8 = w(b7, 108, 32) in
  let b9 = w(b8, 109, 123) in
  let b10 = w(b9, 110, 125) in
  w(b10, 70, 11);

fn load_c25(s:ints) -> ints =
  let b0 = w(s, 100, 114) in
  let b1 = w(b0, 101, 101) in
  let b2 = w(b1, 102, 115) in
  let b3 = w(b2, 103, 111) in
  let b4 = w(b3, 104, 117) in
  let b5 = w(b4, 105, 114) in
  let b6 = w(b5, 106, 99) in
  let b7 = w(b6, 107, 101) in
  let b8 = w(b7, 108, 32) in
  let b9 = w(b8, 109, 34) in
  let b10 = w(b9, 110, 97) in
  let b11 = w(b10, 111, 119) in
  let b12 = w(b11, 112, 115) in
  let b13 = w(b12, 113, 95) in
  let b14 = w(b13, 114, 115) in
  let b15 = w(b14, 115, 51) in
  let b16 = w(b15, 116, 95) in
  let b17 = w(b16, 117, 98) in
  let b18 = w(b17, 118, 117) in
  let b19 = w(b18, 119, 99) in
  let b20 = w(b19, 120, 107) in
  let b21 = w(b20, 121, 101) in
  let b22 = w(b21, 122, 116) in
  let b23 = w(b22, 123, 34) in
  let b24 = w(b23, 124, 32) in
  let b25 = w(b24, 125, 123) in
  let b26 = w(b25, 126, 125) in
  w(b26, 70, 27);

fn load_c26(s:ints) -> ints =
  let b0 = w(s, 100, 114) in
  let b1 = w(b0, 101, 101) in
  let b2 = w(b1, 102, 115) in
  let b3 = w(b2, 103, 111) in
  let b4 = w(b3, 104, 117) in
  let b5 = w(b4, 105, 114) in
  let b6 = w(b5, 106, 99) in
  let b7 = w(b6, 107, 101) in
  let b8 = w(b7, 108, 32) in
  let b9 = w(b8, 109, 34) in
  let b10 = w(b9, 110, 97) in
  let b11 = w(b10, 111, 119) in
  let b12 = w(b11, 112, 115) in
  let b13 = w(b12, 113, 95) in
  let b14 = w(b13, 114, 115) in
  let b15 = w(b14, 115, 51) in
  let b16 = w(b15, 116, 95) in
  let b17 = w(b16, 117, 98) in
  let b18 = w(b17, 118, 117) in
  let b19 = w(b18, 119, 99) in
  let b20 = w(b19, 120, 107) in
  let b21 = w(b20, 121, 101) in
  let b22 = w(b21, 122, 116) in
  let b23 = w(b22, 123, 34) in
  let b24 = w(b23, 124, 32) in
  let b25 = w(b24, 125, 34) in
  let b26 = w(b25, 126, 97) in
  let b27 = w(b26, 127, 34) in
  let b28 = w(b27, 128, 32) in
  let b29 = w(b28, 129, 34) in
  let b30 = w(b29, 130, 98) in
  let b31 = w(b30, 131, 34) in
  let b32 = w(b31, 132, 32) in
  let b33 = w(b32, 133, 123) in
  let b34 = w(b33, 134, 125) in
  w(b34, 70, 35);

fn load_c27(s:ints) -> ints =
  let b0 = w(s, 100, 100) in
  let b1 = w(b0, 101, 97) in
  let b2 = w(b1, 102, 116) in
  let b3 = w(b2, 103, 97) in
  let b4 = w(b3, 104, 32) in
  let b5 = w(b4, 105, 34) in
  let b6 = w(b5, 106, 97) in
  let b7 = w(b6, 107, 119) in
  let b8 = w(b7, 108, 115) in
  let b9 = w(b8, 109, 95) in
  let b10 = w(b9, 110, 97) in
  let b11 = w(b10, 111, 109) in
  let b12 = w(b11, 112, 105) in
  let b13 = w(b12, 113, 34) in
  let b14 = w(b13, 114, 32) in
  let b15 = w(b14, 115, 123) in
  let b16 = w(b15, 116, 125) in
  w(b16, 70, 17);

fn load_c28(s:ints) -> ints =
  let b0 = w(s, 100, 112) in
  let b1 = w(b0, 101, 114) in
  let b2 = w(b1, 102, 111) in
  let b3 = w(b2, 103, 118) in
  let b4 = w(b3, 104, 105) in
  let b5 = w(b4, 105, 100) in
  let b6 = w(b5, 106, 101) in
  let b7 = w(b6, 107, 114) in
  let b8 = w(b7, 108, 32) in
  let b9 = w(b8, 109, 34) in
  let b10 = w(b9, 110, 34) in
  let b11 = w(b10, 111, 32) in
  let b12 = w(b11, 112, 123) in
  let b13 = w(b12, 113, 125) in
  w(b13, 70, 14);

fn load_c29(s:ints) -> ints =
  let b0 = w(s, 100, 112) in
  let b1 = w(b0, 101, 114) in
  let b2 = w(b1, 102, 111) in
  let b3 = w(b2, 103, 118) in
  let b4 = w(b3, 104, 105) in
  let b5 = w(b4, 105, 100) in
  let b6 = w(b5, 106, 101) in
  let b7 = w(b6, 107, 114) in
  let b8 = w(b7, 108, 32) in
  let b9 = w(b8, 109, 34) in
  let b10 = w(b9, 110, 49) in
  let b11 = w(b10, 111, 97) in
  let b12 = w(b11, 112, 119) in
  let b13 = w(b12, 113, 115) in
  let b14 = w(b13, 114, 34) in
  let b15 = w(b14, 115, 32) in
  let b16 = w(b15, 116, 123) in
  let b17 = w(b16, 117, 125) in
  w(b17, 70, 18);

fn load_c30(s:ints) -> ints =
  let b0 = w(s, 100, 112) in
  let b1 = w(b0, 101, 114) in
  let b2 = w(b1, 102, 111) in
  let b3 = w(b2, 103, 118) in
  let b4 = w(b3, 104, 105) in
  let b5 = w(b4, 105, 100) in
  let b6 = w(b5, 106, 101) in
  let b7 = w(b6, 107, 114) in
  let b8 = w(b7, 108, 32) in
  let b9 = w(b8, 109, 34) in
  let b10 = w(b9, 110, 97) in
  let b11 = w(b10, 111, 119) in
  let b12 = w(b11, 112, 115) in
  let b13 = w(b12, 113, 46) in
  let b14 = w(b13, 114, 117) in
  let b15 = w(b14, 115, 115) in
  let b16 = w(b15, 116, 34) in
  let b17 = w(b16, 117, 32) in
  let b18 = w(b17, 118, 123) in
  let b19 = w(b18, 119, 125) in
  w(b19, 70, 20);

fn load_c31(s:ints) -> ints =
  let b0 = w(s, 100, 114) in
  let b1 = w(b0, 101, 101) in
  let b2 = w(b1, 102, 115) in
  let b3 = w(b2, 103, 111) in
  let b4 = w(b3, 104, 117) in
  let b5 = w(b4, 105, 114) in
  let b6 = w(b5, 106, 99) in
  let b7 = w(b6, 107, 101) in
  let b8 = w(b7, 108, 32) in
  let b9 = w(b8, 109, 34) in
  let b10 = w(b9, 110, 97) in
  let b11 = w(b10, 111, 119) in
  let b12 = w(b11, 112, 115) in
  let b13 = w(b12, 113, 95) in
  let b14 = w(b13, 114, 115) in
  let b15 = w(b14, 115, 51) in
  let b16 = w(b15, 116, 34) in
  let b17 = w(b16, 117, 32) in
  let b18 = w(b17, 118, 34) in
  let b19 = w(b18, 119, 98) in
  let b20 = w(b19, 120, 97) in
  let b21 = w(b20, 121, 100) in
  let b22 = w(b21, 122, 32) in
  let b23 = w(b22, 123, 108) in
  let b24 = w(b23, 124, 97) in
  let b25 = w(b24, 125, 98) in
  let b26 = w(b25, 126, 101) in
  let b27 = w(b26, 127, 108) in
  let b28 = w(b27, 128, 34) in
  let b29 = w(b28, 129, 32) in
  let b30 = w(b29, 130, 123) in
  let b31 = w(b30, 131, 125) in
  w(b31, 70, 32);

fn load_c32(s:ints) -> ints =
  let b0 = w(s, 100, 114) in
  let b1 = w(b0, 101, 101) in
  let b2 = w(b1, 102, 115) in
  let b3 = w(b2, 103, 111) in
  let b4 = w(b3, 104, 117) in
  let b5 = w(b4, 105, 114) in
  let b6 = w(b5, 106, 99) in
  let b7 = w(b6, 107, 101) in
  let b8 = w(b7, 108, 32) in
  let b9 = w(b8, 109, 34) in
  let b10 = w(b9, 110, 97) in
  let b11 = w(b10, 111, 119) in
  let b12 = w(b11, 112, 115) in
  let b13 = w(b12, 113, 95) in
  let b14 = w(b13, 114, 115) in
  let b15 = w(b14, 115, 51) in
  let b16 = w(b15, 116, 34) in
  let b17 = w(b16, 117, 32) in
  let b18 = w(b17, 118, 34) in
  let b19 = w(b18, 119, 117) in
  let b20 = w(b19, 120, 110) in
  let b21 = w(b20, 121, 116) in
  let b22 = w(b21, 122, 101) in
  let b23 = w(b22, 123, 114) in
  let b24 = w(b23, 124, 109) in
  let b25 = w(b24, 125, 105) in
  let b26 = w(b25, 126, 110) in
  let b27 = w(b26, 127, 97) in
  let b28 = w(b27, 128, 116) in
  let b29 = w(b28, 129, 101) in
  let b30 = w(b29, 130, 100) in
  let b31 = w(b30, 131, 32) in
  let b32 = w(b31, 132, 123) in
  let b33 = w(b32, 133, 125) in
  w(b33, 70, 34);

fn load_c33(s:ints) -> ints =
  let b0 = w(s, 100, 108) in
  let b1 = w(b0, 101, 111) in
  let b2 = w(b1, 102, 99) in
  let b3 = w(b2, 103, 97) in
  let b4 = w(b3, 104, 108) in
  let b5 = w(b4, 105, 115) in
  let b6 = w(b5, 106, 32) in
  let b7 = w(b6, 107, 123) in
  let b8 = w(b7, 108, 32) in
  let b9 = w(b8, 109, 97) in
  let b10 = w(b9, 110, 32) in
  let b11 = w(b10, 111, 61) in
  let b12 = w(b11, 112, 32) in
  let b13 = w(b12, 113, 49) in
  w(b13, 70, 14);

fn load_c34(s:ints) -> ints =
  let b0 = w(s, 100, 108) in
  let b1 = w(b0, 101, 111) in
  let b2 = w(b1, 102, 99) in
  let b3 = w(b2, 103, 97) in
  let b4 = w(b3, 104, 108) in
  let b5 = w(b4, 105, 115) in
  let b6 = w(b5, 106, 32) in
  let b7 = w(b6, 107, 123) in
  let b8 = w(b7, 108, 32) in
  let b9 = w(b8, 109, 97) in
  let b10 = w(b9, 110, 32) in
  let b11 = w(b10, 111, 61) in
  let b12 = w(b11, 112, 32) in
  let b13 = w(b12, 113, 49) in
  let b14 = w(b13, 114, 32) in
  let b15 = w(b14, 115, 125) in
  let b16 = w(b15, 116, 32) in
  let b17 = w(b16, 117, 125) in
  w(b17, 70, 18);

fn load_c35(s:ints) -> ints =
  let b0 = w(s, 100, 108) in
  let b1 = w(b0, 101, 111) in
  let b2 = w(b1, 102, 99) in
  let b3 = w(b2, 103, 97) in
  let b4 = w(b3, 104, 108) in
  let b5 = w(b4, 105, 115) in
  let b6 = w(b5, 106, 32) in
  let b7 = w(b6, 107, 123) in
  let b8 = w(b7, 108, 32) in
  let b9 = w(b8, 109, 97) in
  let b10 = w(b9, 110, 32) in
  let b11 = w(b10, 111, 61) in
  let b12 = w(b11, 112, 32) in
  let b13 = w(b12, 113, 91) in
  let b14 = w(b13, 114, 49) in
  let b15 = w(b14, 115, 44) in
  let b16 = w(b15, 116, 32) in
  let b17 = w(b16, 117, 40) in
  let b18 = w(b17, 118, 50) in
  let b19 = w(b18, 119, 93) in
  let b20 = w(b19, 120, 41) in
  let b21 = w(b20, 121, 32) in
  let b22 = w(b21, 122, 125) in
  w(b22, 70, 23);

fn load_c36(s:ints) -> ints =
  let b0 = w(s, 100, 108) in
  let b1 = w(b0, 101, 111) in
  let b2 = w(b1, 102, 99) in
  let b3 = w(b2, 103, 97) in
  let b4 = w(b3, 104, 108) in
  let b5 = w(b4, 105, 115) in
  let b6 = w(b5, 106, 32) in
  let b7 = w(b6, 107, 123) in
  let b8 = w(b7, 108, 32) in
  let b9 = w(b8, 109, 97) in
  let b10 = w(b9, 110, 32) in
  let b11 = w(b10, 111, 61) in
  let b12 = w(b11, 112, 32) in
  let b13 = w(b12, 113, 34) in
  let b14 = w(b13, 114, 117) in
  let b15 = w(b14, 115, 110) in
  let b16 = w(b15, 116, 116) in
  let b17 = w(b16, 117, 101) in
  let b18 = w(b17, 118, 114) in
  let b19 = w(b18, 119, 109) in
  let b20 = w(b19, 120, 105) in
  let b21 = w(b20, 121, 110) in
  let b22 = w(b21, 122, 97) in
  let b23 = w(b22, 123, 116) in
  let b24 = w(b23, 124, 101) in
  let b25 = w(b24, 125, 100) in
  let b26 = w(b25, 126, 32) in
  let b27 = w(b26, 127, 125) in
  w(b27, 70, 28);

fn load_c37(s:ints) -> ints =
  let b0 = w(s, 100, 108) in
  let b1 = w(b0, 101, 111) in
  let b2 = w(b1, 102, 99) in
  let b3 = w(b2, 103, 97) in
  let b4 = w(b3, 104, 108) in
  let b5 = w(b4, 105, 115) in
  let b6 = w(b5, 106, 32) in
  let b7 = w(b6, 107, 123) in
  let b8 = w(b7, 108, 32) in
  let b9 = w(b8, 109, 97) in
  let b10 = w(b9, 110, 32) in
  let b11 = w(b10, 111, 61) in
  let b12 = w(b11, 112, 32) in
  let b13 = w(b12, 113, 34) in
  let b14 = w(b13, 114, 97) in
  let b15 = w(b14, 115, 98) in
  let b16 = w(b15, 116, 99) in
  let b17 = w(b16, 117, 92) in
  w(b17, 70, 18);

fn load_c38(s:ints) -> ints =
  let b0 = w(s, 100, 108) in
  let b1 = w(b0, 101, 111) in
  let b2 = w(b1, 102, 99) in
  let b3 = w(b2, 103, 97) in
  let b4 = w(b3, 104, 108) in
  let b5 = w(b4, 105, 115) in
  let b6 = w(b5, 106, 32) in
  let b7 = w(b6, 107, 123) in
  let b8 = w(b7, 108, 123) in
  let b9 = w(b8, 109, 123) in
  let b10 = w(b9, 110, 123) in
  let b11 = w(b10, 111, 123) in
  let b12 = w(b11, 112, 123) in
  let b13 = w(b12, 113, 123) in
  let b14 = w(b13, 114, 123) in
  let b15 = w(b14, 115, 123) in
  let b16 = w(b15, 116, 123) in
  let b17 = w(b16, 117, 123) in
  let b18 = w(b17, 118, 123) in
  let b19 = w(b18, 119, 123) in
  let b20 = w(b19, 120, 123) in
  let b21 = w(b20, 121, 123) in
  let b22 = w(b21, 122, 123) in
  let b23 = w(b22, 123, 123) in
  let b24 = w(b23, 124, 32) in
  let b25 = w(b24, 125, 97) in
  let b26 = w(b25, 126, 32) in
  let b27 = w(b26, 127, 61) in
  let b28 = w(b27, 128, 32) in
  let b29 = w(b28, 129, 49) in
  let b30 = w(b29, 130, 32) in
  let b31 = w(b30, 131, 125) in
  let b32 = w(b31, 132, 125) in
  let b33 = w(b32, 133, 125) in
  let b34 = w(b33, 134, 125) in
  let b35 = w(b34, 135, 125) in
  let b36 = w(b35, 136, 125) in
  let b37 = w(b36, 137, 125) in
  let b38 = w(b37, 138, 125) in
  let b39 = w(b38, 139, 125) in
  let b40 = w(b39, 140, 125) in
  let b41 = w(b40, 141, 125) in
  let b42 = w(b41, 142, 125) in
  let b43 = w(b42, 143, 125) in
  let b44 = w(b43, 144, 125) in
  let b45 = w(b44, 145, 125) in
  let b46 = w(b45, 146, 125) in
  let b47 = w(b46, 147, 125) in
  w(b47, 70, 48);

fn load_c39(s:ints) -> ints =
  let b0 = w(s, 100, 108) in
  let b1 = w(b0, 101, 111) in
  let b2 = w(b1, 102, 99) in
  let b3 = w(b2, 103, 97) in
  let b4 = w(b3, 104, 108) in
  let b5 = w(b4, 105, 115) in
  let b6 = w(b5, 106, 32) in
  let b7 = w(b6, 107, 123) in
  let b8 = w(b7, 108, 125) in
  let b9 = w(b8, 109, 32) in
  let b10 = w(b9, 110, 128) in
  w(b10, 70, 11);

fn load_c40(s:ints) -> ints =
  let b0 = w(s, 100, 108) in
  let b1 = w(b0, 101, 111) in
  let b2 = w(b1, 102, 99) in
  let b3 = w(b2, 103, 97) in
  let b4 = w(b3, 104, 108) in
  let b5 = w(b4, 105, 115) in
  let b6 = w(b5, 106, 32) in
  let b7 = w(b6, 107, 123) in
  let b8 = w(b7, 108, 32) in
  let b9 = w(b8, 109, 1) in
  let b10 = w(b9, 110, 32) in
  let b11 = w(b10, 111, 125) in
  w(b11, 70, 12);

fn load_c41(s:ints) -> ints =
  let b0 = w(s, 100, 108) in
  let b1 = w(b0, 101, 111) in
  let b2 = w(b1, 102, 99) in
  let b3 = w(b2, 103, 97) in
  let b4 = w(b3, 104, 108) in
  let b5 = w(b4, 105, 115) in
  let b6 = w(b5, 106, 32) in
  let b7 = w(b6, 107, 123) in
  let b8 = w(b7, 108, 32) in
  let b9 = w(b8, 109, 97) in
  let b10 = w(b9, 110, 32) in
  let b11 = w(b10, 111, 61) in
  let b12 = w(b11, 112, 32) in
  let b13 = w(b12, 113, 34) in
  let b14 = w(b13, 114, 120) in
  let b15 = w(b14, 115, 2) in
  let b16 = w(b15, 116, 121) in
  let b17 = w(b16, 117, 34) in
  let b18 = w(b17, 118, 32) in
  let b19 = w(b18, 119, 125) in
  w(b19, 70, 20);

fn load_c42(s:ints) -> ints =
  let b0 = w(s, 100, 47) in
  let b1 = w(b0, 101, 32) in
  let b2 = w(b1, 102, 110) in
  let b3 = w(b2, 103, 111) in
  let b4 = w(b3, 104, 116) in
  let b5 = w(b4, 105, 32) in
  let b6 = w(b5, 106, 97) in
  let b7 = w(b6, 107, 32) in
  let b8 = w(b7, 108, 99) in
  let b9 = w(b8, 109, 111) in
  let b10 = w(b9, 110, 109) in
  let b11 = w(b10, 111, 109) in
  let b12 = w(b11, 112, 101) in
  let b13 = w(b12, 113, 110) in
  let b14 = w(b13, 114, 116) in
  let b15 = w(b14, 115, 10) in
  let b16 = w(b15, 116, 108) in
  let b17 = w(b16, 117, 111) in
  let b18 = w(b17, 118, 99) in
  let b19 = w(b18, 119, 97) in
  let b20 = w(b19, 120, 108) in
  let b21 = w(b20, 121, 115) in
  let b22 = w(b21, 122, 32) in
  let b23 = w(b22, 123, 123) in
  let b24 = w(b23, 124, 125) in
  w(b24, 70, 25);

fn load_c43(s:ints) -> ints =
  let b0 = w(s, 100, 108) in
  let b1 = w(b0, 101, 111) in
  let b2 = w(b1, 102, 99) in
  let b3 = w(b2, 103, 97) in
  let b4 = w(b3, 104, 108) in
  let b5 = w(b4, 105, 115) in
  let b6 = w(b5, 106, 32) in
  let b7 = w(b6, 107, 123) in
  let b8 = w(b7, 108, 125) in
  let b9 = w(b8, 109, 32) in
  let b10 = w(b9, 110, 116) in
  let b11 = w(b10, 111, 114) in
  let b12 = w(b11, 112, 97) in
  let b13 = w(b12, 113, 105) in
  let b14 = w(b13, 114, 108) in
  let b15 = w(b14, 115, 105) in
  let b16 = w(b15, 116, 110) in
  let b17 = w(b16, 117, 103) in
  w(b17, 70, 18);

fn sum_step(s:ints, i:int) -> ints = w(s, 60, r(s, 60) + r(s, i));

fn main(s:ints) -> ints =
  let l0 = load_c0(s) in
  let r0 = run_case(l0, 0, 1) in
  let l1 = load_c1(r0) in
  let r1 = run_case(l1, 1, 1) in
  let l2 = load_c2(r1) in
  let r2 = run_case(l2, 2, 1) in
  let l3 = load_c3(r2) in
  let r3 = run_case(l3, 3, 1) in
  let l4 = load_c4(r3) in
  let r4 = run_case(l4, 4, 1) in
  let l5 = load_c5(r4) in
  let r5 = run_case(l5, 5, 1) in
  let l6 = load_c6(r5) in
  let r6 = run_case(l6, 6, 1) in
  let l7 = load_c7(r6) in
  let r7 = run_case(l7, 7, 1) in
  let l8 = load_c8(r7) in
  let r8 = run_case(l8, 8, 1) in
  let l9 = load_c9(r8) in
  let r9 = run_case(l9, 9, 1) in
  let l10 = load_c10(r9) in
  let r10 = run_case(l10, 10, 1) in
  let l11 = load_c11(r10) in
  let r11 = run_case(l11, 11, 1) in
  let l12 = load_c12(r11) in
  let r12 = run_case(l12, 12, 0) in
  let l13 = load_c13(r12) in
  let r13 = run_case(l13, 13, 0) in
  let l14 = load_c14(r13) in
  let r14 = run_case(l14, 14, 0) in
  let l15 = load_c15(r14) in
  let r15 = run_case(l15, 15, 0) in
  let l16 = load_c16(r15) in
  let r16 = run_case(l16, 16, 0) in
  let l17 = load_c17(r16) in
  let r17 = run_case(l17, 17, 0) in
  let l18 = load_c18(r17) in
  let r18 = run_case(l18, 18, 0) in
  let l19 = load_c19(r18) in
  let r19 = run_case(l19, 19, 0) in
  let l20 = load_c20(r19) in
  let r20 = run_case(l20, 20, 0) in
  let l21 = load_c21(r20) in
  let r21 = run_case(l21, 21, 0) in
  let l22 = load_c22(r21) in
  let r22 = run_case(l22, 22, 0) in
  let l23 = load_c23(r22) in
  let r23 = run_case(l23, 23, 0) in
  let l24 = load_c24(r23) in
  let r24 = run_case(l24, 24, 0) in
  let l25 = load_c25(r24) in
  let r25 = run_case(l25, 25, 0) in
  let l26 = load_c26(r25) in
  let r26 = run_case(l26, 26, 0) in
  let l27 = load_c27(r26) in
  let r27 = run_case(l27, 27, 0) in
  let l28 = load_c28(r27) in
  let r28 = run_case(l28, 28, 0) in
  let l29 = load_c29(r28) in
  let r29 = run_case(l29, 29, 0) in
  let l30 = load_c30(r29) in
  let r30 = run_case(l30, 30, 0) in
  let l31 = load_c31(r30) in
  let r31 = run_case(l31, 31, 0) in
  let l32 = load_c32(r31) in
  let r32 = run_case(l32, 32, 0) in
  let l33 = load_c33(r32) in
  let r33 = run_case(l33, 33, 0) in
  let l34 = load_c34(r33) in
  let r34 = run_case(l34, 34, 0) in
  let l35 = load_c35(r34) in
  let r35 = run_case(l35, 35, 0) in
  let l36 = load_c36(r35) in
  let r36 = run_case(l36, 36, 0) in
  let l37 = load_c37(r36) in
  let r37 = run_case(l37, 37, 0) in
  let l38 = load_c38(r37) in
  let r38 = run_case(l38, 38, 0) in
  let l39 = load_c39(r38) in
  let r39 = run_case(l39, 39, 0) in
  let l40 = load_c40(r39) in
  let r40 = run_case(l40, 40, 0) in
  let l41 = load_c41(r40) in
  let r41 = run_case(l41, 41, 0) in
  let l42 = load_c42(r41) in
  let r42 = run_case(l42, 42, 0) in
  let l43 = load_c43(r42) in
  let r43 = run_case(l43, 43, 0) in
  let sc0 = w(r43, 60, 0) in
  let sc1 = iterate(sum_step, 44, sc0) in
  w(sc1, 61, 44);
