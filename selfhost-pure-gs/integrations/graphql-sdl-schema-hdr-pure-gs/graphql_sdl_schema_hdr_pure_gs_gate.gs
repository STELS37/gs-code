// Pure-GS zero-libc validator for GraphQL SDL (.graphql / .gql) schema documents.
// Allows top-level: type <Name> {..}, input <Name> {..}, interface <Name> {..},
// enum <Name> {..}, scalar <Name>, schema {..}. Ignores # comments & ws/commas.
// Enforces valid identifiers [_A-Za-z][_0-9A-Za-z]*, >=1 definition, balanced
// {}/()/[] delimiters (depth <= 16), valid quoted strings with \"/\\ escapes,
// non-empty blocks on type/input/interface/enum/schema, no control/non-ASCII bytes.
// Strict linear s:ints, flat iterate, no nested iterate, no bit-31 shifts, no libc.
// Output slots: [0..43] per-check flags (1=PASS), [60]=passed, [61]=total (44).
// Scratch slots:
//   70=len, 71=depth, 72=instr, 73=esc, 74=err, 75=mode, 76=kwlen,
//   77=defcnt, 78=valid, 79=retmode, 80=blk_ne
// Input buffer: slots 100..299 (up to 200 bytes).
// Delimiter stack: slots 310..326 (depth 1..16: 1='{', 2='(', 3='[').
// Keyword buffer: slots 340..349 (up to 10 chars).

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn is_ws_c(c:int) -> int = (c == 32 || c == 9 || c == 10 || c == 13 || c == 44) ? 1 : 0;
fn is_id_start(c:int) -> int = ((c >= 65 && c <= 90) || (c >= 97 && c <= 122) || c == 95) ? 1 : 0;
fn is_id_cont(c:int) -> int = (is_id_start(c) == 1 || (c >= 48 && c <= 57)) ? 1 : 0;
fn is_printable(c:int) -> int = (c >= 32 && c <= 126) ? 1 : 0;

// Returns: 1=type, 2=input, 3=interface, 4=enum, 5=scalar, 6=schema, 0=unknown
fn kw_kind(s:ints, n:int) -> int =
  let c0 = r(s, 340) in let c1 = r(s, 341) in let c2 = r(s, 342) in
  let c3 = r(s, 343) in let c4 = r(s, 344) in let c5 = r(s, 345) in
  let c6 = r(s, 346) in let c7 = r(s, 347) in let c8 = r(s, 348) in
  (n == 4 && c0 == 116 && c1 == 121 && c2 == 112 && c3 == 101) ? 1 :
  (n == 5 && c0 == 105 && c1 == 110 && c2 == 112 && c3 == 117 && c4 == 116) ? 2 :
  (n == 9 && c0 == 105 && c1 == 110 && c2 == 116 && c3 == 101 && c4 == 114 && c5 == 102 && c6 == 97 && c7 == 99 && c8 == 101) ? 3 :
  (n == 4 && c0 == 101 && c1 == 110 && c2 == 117 && c3 == 109) ? 4 :
  (n == 6 && c0 == 115 && c1 == 99 && c2 == 97 && c3 == 108 && c4 == 97 && c5 == 114) ? 5 :
  (n == 6 && c0 == 115 && c1 == 99 && c2 == 104 && c3 == 101 && c4 == 109 && c5 == 97) ? 6 :
  0;

fn set_st(s:ints, depth:int, instr:int, esc:int, err:int, mode:int,
          kwlen:int, defcnt:int, retmode:int, blk_ne:int) -> ints =
  let s1 = w(s, 71, depth) in
  let s2 = w(s1, 72, instr) in
  let s3 = w(s2, 73, esc) in
  let s4 = w(s3, 74, err) in
  let s5 = w(s4, 75, mode) in
  let s6 = w(s5, 76, kwlen) in
  let s7 = w(s6, 77, defcnt) in
  let s8 = w(s7, 79, retmode) in
  w(s8, 80, blk_ne);

fn step_byte(s:ints, pos:int) -> ints =
  let len = r(s, 70) in
  let depth = r(s, 71) in
  let instr = r(s, 72) in
  let esc = r(s, 73) in
  let err = r(s, 74) in
  let mode = r(s, 75) in
  let kwlen = r(s, 76) in
  let defcnt = r(s, 77) in
  let retmode = r(s, 79) in
  let blk_ne = r(s, 80) in
  let active = (err == 0 && pos < len) ? 1 : 0 in
  let c = active == 1 ? r(s, 100 + pos) : 0 in
  let ws = is_ws_c(c) in
  let ids = is_id_start(c) in
  let idc = is_id_cont(c) in
  let pr = is_printable(c) in
  let stk_top = (depth >= 1 && depth <= 16) ? r(s, 310 + depth) : 0 in
  let kk = (mode == 1 && idc == 0) ? kw_kind(s, kwlen) : 0 in

  // Mode 0: top-level idle
  let m0_hash = (mode == 0 && c == 35) ? 1 : 0 in
  let m0_id = (mode == 0 && ids == 1) ? 1 : 0 in
  let m0_err = (mode == 0 && ws == 0 && c != 35 && ids == 0) ? 1 : 0 in

  // Mode 1: top-level keyword accumulation
  let m1_cont_ok = (mode == 1 && idc == 1 && kwlen < 10) ? 1 : 0 in
  let m1_cont_ovf = (mode == 1 && idc == 1 && kwlen >= 10) ? 1 : 0 in
  let m1_end = (mode == 1 && idc == 0) ? 1 : 0 in
  let m1_k_named = (m1_end == 1 && kk >= 1 && kk <= 4) ? 1 : 0 in
  let m1_k_scalar = (m1_end == 1 && kk == 5) ? 1 : 0 in
  let m1_k_schema = (m1_end == 1 && kk == 6) ? 1 : 0 in
  let m1_k_bad = (m1_end == 1 && kk == 0) ? 1 : 0 in

  let m1_named_ws = (m1_k_named == 1 && ws == 1) ? 1 : 0 in
  let m1_named_hash = (m1_k_named == 1 && c == 35) ? 1 : 0 in
  let m1_named_err = (m1_k_named == 1 && ws == 0 && c != 35) ? 1 : 0 in

  let m1_scalar_ws = (m1_k_scalar == 1 && ws == 1) ? 1 : 0 in
  let m1_scalar_hash = (m1_k_scalar == 1 && c == 35) ? 1 : 0 in
  let m1_scalar_err = (m1_k_scalar == 1 && ws == 0 && c != 35) ? 1 : 0 in

  let m1_schema_ws = (m1_k_schema == 1 && ws == 1) ? 1 : 0 in
  let m1_schema_hash = (m1_k_schema == 1 && c == 35) ? 1 : 0 in
  let m1_schema_lb = (m1_k_schema == 1 && c == 123) ? 1 : 0 in
  let m1_schema_err = (m1_k_schema == 1 && ws == 0 && c != 35 && c != 123) ? 1 : 0 in

  // Mode 2: expect <Name> for type/input/interface/enum
  let m2_hash = (mode == 2 && c == 35) ? 1 : 0 in
  let m2_id = (mode == 2 && ids == 1) ? 1 : 0 in
  let m2_err = (mode == 2 && ws == 0 && c != 35 && ids == 0) ? 1 : 0 in

  // Mode 3: reading <Name> for type/input/interface/enum
  let m3_end = (mode == 3 && idc == 0) ? 1 : 0 in
  let m3_lb = (m3_end == 1 && c == 123) ? 1 : 0 in
  let m3_ws = (m3_end == 1 && ws == 1) ? 1 : 0 in
  let m3_hash = (m3_end == 1 && c == 35) ? 1 : 0 in
  let m3_err = (m3_end == 1 && c != 123 && ws == 0 && c != 35) ? 1 : 0 in

  // Mode 4: expect '{'
  let m4_hash = (mode == 4 && c == 35) ? 1 : 0 in
  let m4_lb = (mode == 4 && c == 123) ? 1 : 0 in
  let m4_err = (mode == 4 && ws == 0 && c != 35 && c != 123) ? 1 : 0 in

  // Mode 5: expect <Name> for scalar
  let m5_hash = (mode == 5 && c == 35) ? 1 : 0 in
  let m5_id = (mode == 5 && ids == 1) ? 1 : 0 in
  let m5_err = (mode == 5 && ws == 0 && c != 35 && ids == 0) ? 1 : 0 in

  // Mode 6: reading <Name> for scalar
  let m6_end = (mode == 6 && idc == 0) ? 1 : 0 in
  let m6_ws = (m6_end == 1 && ws == 1) ? 1 : 0 in
  let m6_hash = (m6_end == 1 && c == 35) ? 1 : 0 in
  let m6_err = (m6_end == 1 && ws == 0 && c != 35) ? 1 : 0 in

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
  let m7_close_root_empty = (m7_close_root == 1 && blk_ne == 0) ? 1 : 0 in
  let m7_tok = (m7_raw == 1 && c >= 33 && c <= 126 && c != 35 && c != 44 && c != 34 && m7_open == 0 && m7_close == 0) ? 1 : 0 in
  let m7_bad = (m7_raw == 1 && m7_hash == 0 && m7_ws == 0 && m7_q == 0 && m7_open == 0 && m7_close == 0 && m7_tok == 0) ? 1 : 0 in

  // Mode 10: line comment
  let m10_nl = (mode == 10 && (c == 10 || c == 13)) ? 1 : 0 in
  let m10_bad = (mode == 10 && c != 10 && c != 13 && c != 9 && pr == 0) ? 1 : 0 in

  // Side writes: keyword buffer (340..349) & delimiter stack (310..326)
  let do_kw_w0 = (m0_id == 1) ? 1 : 0 in
  let do_kw_wn = (m1_cont_ok == 1) ? 1 : 0 in
  let do_stk_root = (m1_schema_lb == 1 || m3_lb == 1 || m4_lb == 1) ? 1 : 0 in
  let do_stk_push = (m7_open_ok == 1) ? 1 : 0 in
  let s_kw0 = do_kw_w0 == 1 ? w(s, 340, c) : s in
  let s_kwn = do_kw_wn == 1 ? w(s_kw0, 340 + kwlen, c) : s_kw0 in
  let s_st0 = do_stk_root == 1 ? w(s_kwn, 311, 1) : s_kwn in
  let s_stp = do_stk_push == 1 ? w(s_st0, 310 + depth + 1, open_kind) : s_st0 in

  let n_err =
    (m0_err == 1 || m1_cont_ovf == 1 || m1_k_bad == 1) ? 1 :
    (m1_named_err == 1 || m1_scalar_err == 1 || m2_err == 1 || m3_err == 1 || m5_err == 1 || m6_err == 1) ? 2 :
    (m1_schema_err == 1 || m4_err == 1 || m7_close_bad == 1) ? 3 :
    m7_open_ovf == 1 ? 4 :
    m7_close_root_empty == 1 ? 5 :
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

  let n_mode =
    (m0_hash == 1 || m1_named_hash == 1 || m1_scalar_hash == 1 || m1_schema_hash == 1 || m2_hash == 1 || m3_hash == 1 || m4_hash == 1 || m5_hash == 1 || m6_hash == 1 || m7_hash == 1) ? 10 :
    m10_nl == 1 ? retmode :
    m0_id == 1 ? 1 :
    (m1_named_ws == 1) ? 2 :
    m2_id == 1 ? 3 :
    m3_ws == 1 ? 4 :
    (m1_schema_lb == 1 || m3_lb == 1 || m4_lb == 1) ? 7 :
    m1_scalar_ws == 1 ? 5 :
    m5_id == 1 ? 6 :
    m6_ws == 1 ? 0 :
    (m7_close_root == 1 && m7_close_root_empty == 0) ? 0 :
    mode in

  let n_retmode =
    (m0_hash == 1 || m6_hash == 1) ? 0 :
    m1_named_hash == 1 ? 2 :
    m1_scalar_hash == 1 ? 5 :
    (m1_schema_hash == 1 || m3_hash == 1 || m4_hash == 1) ? 4 :
    m2_hash == 1 ? 2 :
    m5_hash == 1 ? 5 :
    m7_hash == 1 ? 7 :
    retmode in

  let n_kwlen =
    m0_id == 1 ? 1 :
    m1_cont_ok == 1 ? kwlen + 1 :
    kwlen in

  let n_defcnt =
    (m5_id == 1 || (m7_close_root == 1 && m7_close_root_empty == 0)) ? defcnt + 1 :
    defcnt in

  let n_blk_ne =
    do_stk_root == 1 ? 0 :
    (m7_q == 1 || m7_open_ok == 1 || m7_tok == 1) ? 1 :
    blk_ne in

  active == 1 ? set_st(s_stp, n_depth, n_instr, n_esc, n_err, n_mode, n_kwlen, n_defcnt, n_retmode, n_blk_ne) : s;

fn validate(s:ints) -> ints =
  let s1 = set_st(s, 0, 0, 0, 0, 0, 0, 0, 0, 0) in
  let len = r(s1, 70) in
  let s2 = iterate(step_byte, 200, s1) in
  let mode = r(s2, 75) in
  let retmode = r(s2, 79) in
  let end_ok = (mode == 0 || mode == 6 || (mode == 10 && (retmode == 0 || retmode == 6))) ? 1 : 0 in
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
  let b1 = w(b0, 101, 121) in
  let b2 = w(b1, 102, 112) in
  let b3 = w(b2, 103, 101) in
  let b4 = w(b3, 104, 32) in
  let b5 = w(b4, 105, 85) in
  let b6 = w(b5, 106, 115) in
  let b7 = w(b6, 107, 101) in
  let b8 = w(b7, 108, 114) in
  let b9 = w(b8, 109, 32) in
  let b10 = w(b9, 110, 123) in
  let b11 = w(b10, 111, 32) in
  let b12 = w(b11, 112, 105) in
  let b13 = w(b12, 113, 100) in
  let b14 = w(b13, 114, 58) in
  let b15 = w(b14, 115, 32) in
  let b16 = w(b15, 116, 73) in
  let b17 = w(b16, 117, 68) in
  let b18 = w(b17, 118, 33) in
  let b19 = w(b18, 119, 32) in
  let b20 = w(b19, 120, 110) in
  let b21 = w(b20, 121, 97) in
  let b22 = w(b21, 122, 109) in
  let b23 = w(b22, 123, 101) in
  let b24 = w(b23, 124, 58) in
  let b25 = w(b24, 125, 32) in
  let b26 = w(b25, 126, 83) in
  let b27 = w(b26, 127, 116) in
  let b28 = w(b27, 128, 114) in
  let b29 = w(b28, 129, 105) in
  let b30 = w(b29, 130, 110) in
  let b31 = w(b30, 131, 103) in
  let b32 = w(b31, 132, 32) in
  let b33 = w(b32, 133, 125) in
  w(b33, 70, 34);

fn load_c1(s:ints) -> ints =
  let b0 = w(s, 100, 105) in
  let b1 = w(b0, 101, 110) in
  let b2 = w(b1, 102, 112) in
  let b3 = w(b2, 103, 117) in
  let b4 = w(b3, 104, 116) in
  let b5 = w(b4, 105, 32) in
  let b6 = w(b5, 106, 67) in
  let b7 = w(b6, 107, 114) in
  let b8 = w(b7, 108, 101) in
  let b9 = w(b8, 109, 97) in
  let b10 = w(b9, 110, 116) in
  let b11 = w(b10, 111, 101) in
  let b12 = w(b11, 112, 85) in
  let b13 = w(b12, 113, 115) in
  let b14 = w(b13, 114, 101) in
  let b15 = w(b14, 115, 114) in
  let b16 = w(b15, 116, 32) in
  let b17 = w(b16, 117, 123) in
  let b18 = w(b17, 118, 32) in
  let b19 = w(b18, 119, 110) in
  let b20 = w(b19, 120, 97) in
  let b21 = w(b20, 121, 109) in
  let b22 = w(b21, 122, 101) in
  let b23 = w(b22, 123, 58) in
  let b24 = w(b23, 124, 32) in
  let b25 = w(b24, 125, 83) in
  let b26 = w(b25, 126, 116) in
  let b27 = w(b26, 127, 114) in
  let b28 = w(b27, 128, 105) in
  let b29 = w(b28, 129, 110) in
  let b30 = w(b29, 130, 103) in
  let b31 = w(b30, 131, 33) in
  let b32 = w(b31, 132, 32) in
  let b33 = w(b32, 133, 97) in
  let b34 = w(b33, 134, 103) in
  let b35 = w(b34, 135, 101) in
  let b36 = w(b35, 136, 58) in
  let b37 = w(b36, 137, 32) in
  let b38 = w(b37, 138, 73) in
  let b39 = w(b38, 139, 110) in
  let b40 = w(b39, 140, 116) in
  let b41 = w(b40, 141, 32) in
  let b42 = w(b41, 142, 125) in
  w(b42, 70, 43);

fn load_c2(s:ints) -> ints =
  let b0 = w(s, 100, 105) in
  let b1 = w(b0, 101, 110) in
  let b2 = w(b1, 102, 116) in
  let b3 = w(b2, 103, 101) in
  let b4 = w(b3, 104, 114) in
  let b5 = w(b4, 105, 102) in
  let b6 = w(b5, 106, 97) in
  let b7 = w(b6, 107, 99) in
  let b8 = w(b7, 108, 101) in
  let b9 = w(b8, 109, 32) in
  let b10 = w(b9, 110, 78) in
  let b11 = w(b10, 111, 111) in
  let b12 = w(b11, 112, 100) in
  let b13 = w(b12, 113, 101) in
  let b14 = w(b13, 114, 32) in
  let b15 = w(b14, 115, 123) in
  let b16 = w(b15, 116, 32) in
  let b17 = w(b16, 117, 105) in
  let b18 = w(b17, 118, 100) in
  let b19 = w(b18, 119, 58) in
  let b20 = w(b19, 120, 32) in
  let b21 = w(b20, 121, 73) in
  let b22 = w(b21, 122, 68) in
  let b23 = w(b22, 123, 33) in
  let b24 = w(b23, 124, 32) in
  let b25 = w(b24, 125, 125) in
  w(b25, 70, 26);

fn load_c3(s:ints) -> ints =
  let b0 = w(s, 100, 101) in
  let b1 = w(b0, 101, 110) in
  let b2 = w(b1, 102, 117) in
  let b3 = w(b2, 103, 109) in
  let b4 = w(b3, 104, 32) in
  let b5 = w(b4, 105, 82) in
  let b6 = w(b5, 106, 111) in
  let b7 = w(b6, 107, 108) in
  let b8 = w(b7, 108, 101) in
  let b9 = w(b8, 109, 32) in
  let b10 = w(b9, 110, 123) in
  let b11 = w(b10, 111, 32) in
  let b12 = w(b11, 112, 65) in
  let b13 = w(b12, 113, 68) in
  let b14 = w(b13, 114, 77) in
  let b15 = w(b14, 115, 73) in
  let b16 = w(b15, 116, 78) in
  let b17 = w(b16, 117, 32) in
  let b18 = w(b17, 118, 85) in
  let b19 = w(b18, 119, 83) in
  let b20 = w(b19, 120, 69) in
  let b21 = w(b20, 121, 82) in
  let b22 = w(b21, 122, 32) in
  let b23 = w(b22, 123, 71) in
  let b24 = w(b23, 124, 85) in
  let b25 = w(b24, 125, 69) in
  let b26 = w(b25, 126, 83) in
  let b27 = w(b26, 127, 84) in
  let b28 = w(b27, 128, 32) in
  let b29 = w(b28, 129, 125) in
  w(b29, 70, 30);

fn load_c4(s:ints) -> ints =
  let b0 = w(s, 100, 115) in
  let b1 = w(b0, 101, 99) in
  let b2 = w(b1, 102, 97) in
  let b3 = w(b2, 103, 108) in
  let b4 = w(b3, 104, 97) in
  let b5 = w(b4, 105, 114) in
  let b6 = w(b5, 106, 32) in
  let b7 = w(b6, 107, 68) in
  let b8 = w(b7, 108, 97) in
  let b9 = w(b8, 109, 116) in
  let b10 = w(b9, 110, 101) in
  let b11 = w(b10, 111, 84) in
  let b12 = w(b11, 112, 105) in
  let b13 = w(b12, 113, 109) in
  let b14 = w(b13, 114, 101) in
  w(b14, 70, 15);

fn load_c5(s:ints) -> ints =
  let b0 = w(s, 100, 115) in
  let b1 = w(b0, 101, 99) in
  let b2 = w(b1, 102, 104) in
  let b3 = w(b2, 103, 101) in
  let b4 = w(b3, 104, 109) in
  let b5 = w(b4, 105, 97) in
  let b6 = w(b5, 106, 32) in
  let b7 = w(b6, 107, 123) in
  let b8 = w(b7, 108, 32) in
  let b9 = w(b8, 109, 113) in
  let b10 = w(b9, 110, 117) in
  let b11 = w(b10, 111, 101) in
  let b12 = w(b11, 112, 114) in
  let b13 = w(b12, 113, 121) in
  let b14 = w(b13, 114, 58) in
  let b15 = w(b14, 115, 32) in
  let b16 = w(b15, 116, 81) in
  let b17 = w(b16, 117, 117) in
  let b18 = w(b17, 118, 101) in
  let b19 = w(b18, 119, 114) in
  let b20 = w(b19, 120, 121) in
  let b21 = w(b20, 121, 32) in
  let b22 = w(b21, 122, 109) in
  let b23 = w(b22, 123, 117) in
  let b24 = w(b23, 124, 116) in
  let b25 = w(b24, 125, 97) in
  let b26 = w(b25, 126, 116) in
  let b27 = w(b26, 127, 105) in
  let b28 = w(b27, 128, 111) in
  let b29 = w(b28, 129, 110) in
  let b30 = w(b29, 130, 58) in
  let b31 = w(b30, 131, 32) in
  let b32 = w(b31, 132, 77) in
  let b33 = w(b32, 133, 117) in
  let b34 = w(b33, 134, 116) in
  let b35 = w(b34, 135, 97) in
  let b36 = w(b35, 136, 116) in
  let b37 = w(b36, 137, 105) in
  let b38 = w(b37, 138, 111) in
  let b39 = w(b38, 139, 110) in
  let b40 = w(b39, 140, 32) in
  let b41 = w(b40, 141, 125) in
  w(b41, 70, 42);

fn load_c6(s:ints) -> ints =
  let b0 = w(s, 100, 35) in
  let b1 = w(b0, 101, 32) in
  let b2 = w(b1, 102, 104) in
  let b3 = w(b2, 103, 101) in
  let b4 = w(b3, 104, 97) in
  let b5 = w(b4, 105, 100) in
  let b6 = w(b5, 106, 101) in
  let b7 = w(b6, 107, 114) in
  let b8 = w(b7, 108, 32) in
  let b9 = w(b8, 109, 99) in
  let b10 = w(b9, 110, 111) in
  let b11 = w(b10, 111, 109) in
  let b12 = w(b11, 112, 109) in
  let b13 = w(b12, 113, 101) in
  let b14 = w(b13, 114, 110) in
  let b15 = w(b14, 115, 116) in
  let b16 = w(b15, 116, 10) in
  let b17 = w(b16, 117, 116) in
  let b18 = w(b17, 118, 121) in
  let b19 = w(b18, 119, 112) in
  let b20 = w(b19, 120, 101) in
  let b21 = w(b20, 121, 32) in
  let b22 = w(b21, 122, 81) in
  let b23 = w(b22, 123, 117) in
  let b24 = w(b23, 124, 101) in
  let b25 = w(b24, 125, 114) in
  let b26 = w(b25, 126, 121) in
  let b27 = w(b26, 127, 32) in
  let b28 = w(b27, 128, 123) in
  let b29 = w(b28, 129, 32) in
  let b30 = w(b29, 130, 117) in
  let b31 = w(b30, 131, 115) in
  let b32 = w(b31, 132, 101) in
  let b33 = w(b32, 133, 114) in
  let b34 = w(b33, 134, 40) in
  let b35 = w(b34, 135, 105) in
  let b36 = w(b35, 136, 100) in
  let b37 = w(b36, 137, 58) in
  let b38 = w(b37, 138, 32) in
  let b39 = w(b38, 139, 73) in
  let b40 = w(b39, 140, 68) in
  let b41 = w(b40, 141, 33) in
  let b42 = w(b41, 142, 41) in
  let b43 = w(b42, 143, 58) in
  let b44 = w(b43, 144, 32) in
  let b45 = w(b44, 145, 85) in
  let b46 = w(b45, 146, 115) in
  let b47 = w(b46, 147, 101) in
  let b48 = w(b47, 148, 114) in
  let b49 = w(b48, 149, 44) in
  let b50 = w(b49, 150, 32) in
  let b51 = w(b50, 151, 105) in
  let b52 = w(b51, 152, 116) in
  let b53 = w(b52, 153, 101) in
  let b54 = w(b53, 154, 109) in
  let b55 = w(b54, 155, 115) in
  let b56 = w(b55, 156, 58) in
  let b57 = w(b56, 157, 32) in
  let b58 = w(b57, 158, 91) in
  let b59 = w(b58, 159, 83) in
  let b60 = w(b59, 160, 116) in
  let b61 = w(b60, 161, 114) in
  let b62 = w(b61, 162, 105) in
  let b63 = w(b62, 163, 110) in
  let b64 = w(b63, 164, 103) in
  let b65 = w(b64, 165, 33) in
  let b66 = w(b65, 166, 93) in
  let b67 = w(b66, 167, 33) in
  let b68 = w(b67, 168, 32) in
  let b69 = w(b68, 169, 125) in
  let b70 = w(b69, 170, 10) in
  w(b70, 70, 71);

fn load_c7(s:ints) -> ints =
  let b0 = w(s, 100, 116) in
  let b1 = w(b0, 101, 121) in
  let b2 = w(b1, 102, 112) in
  let b3 = w(b2, 103, 101) in
  let b4 = w(b3, 104, 32) in
  let b5 = w(b4, 105, 85) in
  let b6 = w(b5, 106, 115) in
  let b7 = w(b6, 107, 101) in
  let b8 = w(b7, 108, 114) in
  let b9 = w(b8, 109, 32) in
  let b10 = w(b9, 110, 123) in
  let b11 = w(b10, 111, 32) in
  let b12 = w(b11, 112, 105) in
  let b13 = w(b12, 113, 100) in
  let b14 = w(b13, 114, 58) in
  let b15 = w(b14, 115, 32) in
  let b16 = w(b15, 116, 73) in
  let b17 = w(b16, 117, 68) in
  let b18 = w(b17, 118, 33) in
  let b19 = w(b18, 119, 32) in
  let b20 = w(b19, 120, 64) in
  let b21 = w(b20, 121, 100) in
  let b22 = w(b21, 122, 111) in
  let b23 = w(b22, 123, 99) in
  let b24 = w(b23, 124, 40) in
  let b25 = w(b24, 125, 116) in
  let b26 = w(b25, 126, 101) in
  let b27 = w(b26, 127, 120) in
  let b28 = w(b27, 128, 116) in
  let b29 = w(b28, 129, 58) in
  let b30 = w(b29, 130, 32) in
  let b31 = w(b30, 131, 34) in
  let b32 = w(b31, 132, 104) in
  let b33 = w(b32, 133, 105) in
  let b34 = w(b33, 134, 92) in
  let b35 = w(b34, 135, 34) in
  let b36 = w(b35, 136, 116) in
  let b37 = w(b36, 137, 104) in
  let b38 = w(b37, 138, 101) in
  let b39 = w(b38, 139, 114) in
  let b40 = w(b39, 140, 101) in
  let b41 = w(b40, 141, 92) in
  let b42 = w(b41, 142, 92) in
  let b43 = w(b42, 143, 111) in
  let b44 = w(b43, 144, 107) in
  let b45 = w(b44, 145, 34) in
  let b46 = w(b45, 146, 41) in
  let b47 = w(b46, 147, 32) in
  let b48 = w(b47, 148, 125) in
  w(b48, 70, 49);

fn load_c8(s:ints) -> ints =
  let b0 = w(s, 100, 115) in
  let b1 = w(b0, 101, 99) in
  let b2 = w(b1, 102, 97) in
  let b3 = w(b2, 103, 108) in
  let b4 = w(b3, 104, 97) in
  let b5 = w(b4, 105, 114) in
  let b6 = w(b5, 106, 32) in
  let b7 = w(b6, 107, 95) in
  let b8 = w(b7, 108, 67) in
  let b9 = w(b8, 109, 117) in
  let b10 = w(b9, 110, 115) in
  let b11 = w(b10, 111, 116) in
  let b12 = w(b11, 112, 111) in
  let b13 = w(b12, 113, 109) in
  let b14 = w(b13, 114, 95) in
  let b15 = w(b14, 115, 49) in
  let b16 = w(b15, 116, 32) in
  let b17 = w(b16, 117, 116) in
  let b18 = w(b17, 118, 121) in
  let b19 = w(b18, 119, 112) in
  let b20 = w(b19, 120, 101) in
  let b21 = w(b20, 121, 32) in
  let b22 = w(b21, 122, 95) in
  let b23 = w(b22, 123, 65) in
  let b24 = w(b23, 124, 32) in
  let b25 = w(b24, 125, 123) in
  let b26 = w(b25, 126, 32) in
  let b27 = w(b26, 127, 95) in
  let b28 = w(b27, 128, 102) in
  let b29 = w(b28, 129, 58) in
  let b30 = w(b29, 130, 32) in
  let b31 = w(b30, 131, 95) in
  let b32 = w(b31, 132, 67) in
  let b33 = w(b32, 133, 117) in
  let b34 = w(b33, 134, 115) in
  let b35 = w(b34, 135, 116) in
  let b36 = w(b35, 136, 111) in
  let b37 = w(b36, 137, 109) in
  let b38 = w(b37, 138, 95) in
  let b39 = w(b38, 139, 49) in
  let b40 = w(b39, 140, 32) in
  let b41 = w(b40, 141, 125) in
  w(b41, 70, 42);

fn load_c9(s:ints) -> ints =
  let b0 = w(s, 100, 116) in
  let b1 = w(b0, 101, 121) in
  let b2 = w(b1, 102, 112) in
  let b3 = w(b2, 103, 101) in
  let b4 = w(b3, 104, 32) in
  let b5 = w(b4, 105, 84) in
  let b6 = w(b5, 106, 123) in
  let b7 = w(b6, 107, 97) in
  let b8 = w(b7, 108, 58) in
  let b9 = w(b8, 109, 73) in
  let b10 = w(b9, 110, 110) in
  let b11 = w(b10, 111, 116) in
  let b12 = w(b11, 112, 125) in
  w(b12, 70, 13);

fn load_c10(s:ints) -> ints =
  let b0 = w(s, 100, 101) in
  let b1 = w(b0, 101, 110) in
  let b2 = w(b1, 102, 117) in
  let b3 = w(b2, 103, 109) in
  let b4 = w(b3, 104, 32) in
  let b5 = w(b4, 105, 82) in
  let b6 = w(b5, 106, 111) in
  let b7 = w(b6, 107, 108) in
  let b8 = w(b7, 108, 101) in
  let b9 = w(b8, 109, 32) in
  let b10 = w(b9, 110, 123) in
  let b11 = w(b10, 111, 32) in
  let b12 = w(b11, 112, 65) in
  let b13 = w(b12, 113, 68) in
  let b14 = w(b13, 114, 77) in
  let b15 = w(b14, 115, 73) in
  let b16 = w(b15, 116, 78) in
  let b17 = w(b16, 117, 44) in
  let b18 = w(b17, 118, 32) in
  let b19 = w(b18, 119, 35) in
  let b20 = w(b19, 120, 32) in
  let b21 = w(b20, 121, 99) in
  let b22 = w(b21, 122, 111) in
  let b23 = w(b22, 123, 109) in
  let b24 = w(b23, 124, 109) in
  let b25 = w(b24, 125, 101) in
  let b26 = w(b25, 126, 110) in
  let b27 = w(b26, 127, 116) in
  let b28 = w(b27, 128, 10) in
  let b29 = w(b28, 129, 32) in
  let b30 = w(b29, 130, 85) in
  let b31 = w(b30, 131, 83) in
  let b32 = w(b31, 132, 69) in
  let b33 = w(b32, 133, 82) in
  let b34 = w(b33, 134, 32) in
  let b35 = w(b34, 135, 125) in
  w(b35, 70, 36);

fn load_c11(s:ints) -> ints =
  let b0 = w(s, 100, 116) in
  let b1 = w(b0, 101, 121) in
  let b2 = w(b1, 102, 112) in
  let b3 = w(b2, 103, 101) in
  let b4 = w(b3, 104, 32) in
  let b5 = w(b4, 105, 84) in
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
  let b26 = w(b25, 126, 125) in
  let b27 = w(b26, 127, 125) in
  let b28 = w(b27, 128, 125) in
  let b29 = w(b28, 129, 125) in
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
  w(b41, 70, 42);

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
  let b2 = w(b1, 102, 111) in
  let b3 = w(b2, 103, 110) in
  let b4 = w(b3, 104, 108) in
  let b5 = w(b4, 105, 121) in
  let b6 = w(b5, 106, 32) in
  let b7 = w(b6, 107, 97) in
  let b8 = w(b7, 108, 32) in
  let b9 = w(b8, 109, 99) in
  let b10 = w(b9, 110, 111) in
  let b11 = w(b10, 111, 109) in
  let b12 = w(b11, 112, 109) in
  let b13 = w(b12, 113, 101) in
  let b14 = w(b13, 114, 110) in
  let b15 = w(b14, 115, 116) in
  let b16 = w(b15, 116, 10) in
  let b17 = w(b16, 117, 35) in
  let b18 = w(b17, 118, 32) in
  let b19 = w(b18, 119, 115) in
  let b20 = w(b19, 120, 101) in
  let b21 = w(b20, 121, 99) in
  let b22 = w(b21, 122, 111) in
  let b23 = w(b22, 123, 110) in
  let b24 = w(b23, 124, 100) in
  let b25 = w(b24, 125, 10) in
  w(b25, 70, 26);

fn load_c15(s:ints) -> ints =
  let b0 = w(s, 100, 102) in
  let b1 = w(b0, 101, 111) in
  let b2 = w(b1, 102, 111) in
  let b3 = w(b2, 103, 32) in
  let b4 = w(b3, 104, 85) in
  let b5 = w(b4, 105, 115) in
  let b6 = w(b5, 106, 101) in
  let b7 = w(b6, 107, 114) in
  let b8 = w(b7, 108, 32) in
  let b9 = w(b8, 109, 123) in
  let b10 = w(b9, 110, 32) in
  let b11 = w(b10, 111, 105) in
  let b12 = w(b11, 112, 100) in
  let b13 = w(b12, 113, 58) in
  let b14 = w(b13, 114, 32) in
  let b15 = w(b14, 115, 73) in
  let b16 = w(b15, 116, 68) in
  let b17 = w(b16, 117, 33) in
  let b18 = w(b17, 118, 32) in
  let b19 = w(b18, 119, 125) in
  w(b19, 70, 20);

fn load_c16(s:ints) -> ints =
  let b0 = w(s, 100, 113) in
  let b1 = w(b0, 101, 117) in
  let b2 = w(b1, 102, 101) in
  let b3 = w(b2, 103, 114) in
  let b4 = w(b3, 104, 121) in
  let b5 = w(b4, 105, 32) in
  let b6 = w(b5, 106, 123) in
  let b7 = w(b6, 107, 32) in
  let b8 = w(b7, 108, 117) in
  let b9 = w(b8, 109, 115) in
  let b10 = w(b9, 110, 101) in
  let b11 = w(b10, 111, 114) in
  let b12 = w(b11, 112, 32) in
  let b13 = w(b12, 113, 123) in
  let b14 = w(b13, 114, 32) in
  let b15 = w(b14, 115, 105) in
  let b16 = w(b15, 116, 100) in
  let b17 = w(b16, 117, 32) in
  let b18 = w(b17, 118, 125) in
  let b19 = w(b18, 119, 32) in
  let b20 = w(b19, 120, 125) in
  w(b20, 70, 21);

fn load_c17(s:ints) -> ints =
  let b0 = w(s, 100, 109) in
  let b1 = w(b0, 101, 117) in
  let b2 = w(b1, 102, 116) in
  let b3 = w(b2, 103, 97) in
  let b4 = w(b3, 104, 116) in
  let b5 = w(b4, 105, 105) in
  let b6 = w(b5, 106, 111) in
  let b7 = w(b6, 107, 110) in
  let b8 = w(b7, 108, 32) in
  let b9 = w(b8, 109, 123) in
  let b10 = w(b9, 110, 32) in
  let b11 = w(b10, 111, 100) in
  let b12 = w(b11, 112, 111) in
  let b13 = w(b12, 113, 73) in
  let b14 = w(b13, 114, 116) in
  let b15 = w(b14, 115, 32) in
  let b16 = w(b15, 116, 125) in
  w(b16, 70, 17);

fn load_c18(s:ints) -> ints =
  let b0 = w(s, 100, 116) in
  let b1 = w(b0, 101, 121) in
  let b2 = w(b1, 102, 112) in
  let b3 = w(b2, 103, 101) in
  let b4 = w(b3, 104, 32) in
  let b5 = w(b4, 105, 49) in
  let b6 = w(b5, 106, 85) in
  let b7 = w(b6, 107, 115) in
  let b8 = w(b7, 108, 101) in
  let b9 = w(b8, 109, 114) in
  let b10 = w(b9, 110, 32) in
  let b11 = w(b10, 111, 123) in
  let b12 = w(b11, 112, 32) in
  let b13 = w(b12, 113, 105) in
  let b14 = w(b13, 114, 100) in
  let b15 = w(b14, 115, 58) in
  let b16 = w(b15, 116, 32) in
  let b17 = w(b16, 117, 73) in
  let b18 = w(b17, 118, 68) in
  let b19 = w(b18, 119, 33) in
  let b20 = w(b19, 120, 32) in
  let b21 = w(b20, 121, 125) in
  w(b21, 70, 22);

fn load_c19(s:ints) -> ints =
  let b0 = w(s, 100, 116) in
  let b1 = w(b0, 101, 121) in
  let b2 = w(b1, 102, 112) in
  let b3 = w(b2, 103, 101) in
  let b4 = w(b3, 104, 32) in
  let b5 = w(b4, 105, 123) in
  let b6 = w(b5, 106, 32) in
  let b7 = w(b6, 107, 105) in
  let b8 = w(b7, 108, 100) in
  let b9 = w(b8, 109, 58) in
  let b10 = w(b9, 110, 32) in
  let b11 = w(b10, 111, 73) in
  let b12 = w(b11, 112, 68) in
  let b13 = w(b12, 113, 33) in
  let b14 = w(b13, 114, 32) in
  let b15 = w(b14, 115, 125) in
  w(b15, 70, 16);

fn load_c20(s:ints) -> ints =
  let b0 = w(s, 100, 116) in
  let b1 = w(b0, 101, 121) in
  let b2 = w(b1, 102, 112) in
  let b3 = w(b2, 103, 101) in
  let b4 = w(b3, 104, 32) in
  let b5 = w(b4, 105, 85) in
  let b6 = w(b5, 106, 115) in
  let b7 = w(b6, 107, 101) in
  let b8 = w(b7, 108, 114) in
  let b9 = w(b8, 109, 32) in
  let b10 = w(b9, 110, 105) in
  let b11 = w(b10, 111, 100) in
  let b12 = w(b11, 112, 58) in
  let b13 = w(b12, 113, 32) in
  let b14 = w(b13, 114, 73) in
  let b15 = w(b14, 115, 68) in
  let b16 = w(b15, 116, 33) in
  w(b16, 70, 17);

fn load_c21(s:ints) -> ints =
  let b0 = w(s, 100, 116) in
  let b1 = w(b0, 101, 121) in
  let b2 = w(b1, 102, 112) in
  let b3 = w(b2, 103, 101) in
  let b4 = w(b3, 104, 32) in
  let b5 = w(b4, 105, 85) in
  let b6 = w(b5, 106, 115) in
  let b7 = w(b6, 107, 101) in
  let b8 = w(b7, 108, 114) in
  let b9 = w(b8, 109, 32) in
  let b10 = w(b9, 110, 123) in
  let b11 = w(b10, 111, 32) in
  let b12 = w(b11, 112, 125) in
  w(b12, 70, 13);

fn load_c22(s:ints) -> ints =
  let b0 = w(s, 100, 105) in
  let b1 = w(b0, 101, 110) in
  let b2 = w(b1, 102, 112) in
  let b3 = w(b2, 103, 117) in
  let b4 = w(b3, 104, 116) in
  let b5 = w(b4, 105, 32) in
  let b6 = w(b5, 106, 69) in
  let b7 = w(b6, 107, 109) in
  let b8 = w(b7, 108, 112) in
  let b9 = w(b8, 109, 116) in
  let b10 = w(b9, 110, 121) in
  let b11 = w(b10, 111, 32) in
  let b12 = w(b11, 112, 123) in
  let b13 = w(b12, 113, 32) in
  let b14 = w(b13, 114, 32) in
  let b15 = w(b14, 115, 44) in
  let b16 = w(b15, 116, 32) in
  let b17 = w(b16, 117, 32) in
  let b18 = w(b17, 118, 125) in
  w(b18, 70, 19);

fn load_c23(s:ints) -> ints =
  let b0 = w(s, 100, 105) in
  let b1 = w(b0, 101, 110) in
  let b2 = w(b1, 102, 116) in
  let b3 = w(b2, 103, 101) in
  let b4 = w(b3, 104, 114) in
  let b5 = w(b4, 105, 102) in
  let b6 = w(b5, 106, 97) in
  let b7 = w(b6, 107, 99) in
  let b8 = w(b7, 108, 101) in
  let b9 = w(b8, 109, 32) in
  let b10 = w(b9, 110, 69) in
  let b11 = w(b10, 111, 109) in
  let b12 = w(b11, 112, 112) in
  let b13 = w(b12, 113, 116) in
  let b14 = w(b13, 114, 121) in
  let b15 = w(b14, 115, 32) in
  let b16 = w(b15, 116, 123) in
  let b17 = w(b16, 117, 32) in
  let b18 = w(b17, 118, 35) in
  let b19 = w(b18, 119, 32) in
  let b20 = w(b19, 120, 111) in
  let b21 = w(b20, 121, 110) in
  let b22 = w(b21, 122, 108) in
  let b23 = w(b22, 123, 121) in
  let b24 = w(b23, 124, 32) in
  let b25 = w(b24, 125, 99) in
  let b26 = w(b25, 126, 111) in
  let b27 = w(b26, 127, 109) in
  let b28 = w(b27, 128, 109) in
  let b29 = w(b28, 129, 101) in
  let b30 = w(b29, 130, 110) in
  let b31 = w(b30, 131, 116) in
  let b32 = w(b31, 132, 10) in
  let b33 = w(b32, 133, 32) in
  let b34 = w(b33, 134, 125) in
  w(b34, 70, 35);

fn load_c24(s:ints) -> ints =
  let b0 = w(s, 100, 101) in
  let b1 = w(b0, 101, 110) in
  let b2 = w(b1, 102, 117) in
  let b3 = w(b2, 103, 109) in
  let b4 = w(b3, 104, 32) in
  let b5 = w(b4, 105, 69) in
  let b6 = w(b5, 106, 109) in
  let b7 = w(b6, 107, 112) in
  let b8 = w(b7, 108, 116) in
  let b9 = w(b8, 109, 121) in
  let b10 = w(b9, 110, 32) in
  let b11 = w(b10, 111, 123) in
  let b12 = w(b11, 112, 32) in
  let b13 = w(b12, 113, 125) in
  w(b13, 70, 14);

fn load_c25(s:ints) -> ints =
  let b0 = w(s, 100, 115) in
  let b1 = w(b0, 101, 99) in
  let b2 = w(b1, 102, 104) in
  let b3 = w(b2, 103, 101) in
  let b4 = w(b3, 104, 109) in
  let b5 = w(b4, 105, 97) in
  let b6 = w(b5, 106, 32) in
  let b7 = w(b6, 107, 123) in
  let b8 = w(b7, 108, 32) in
  let b9 = w(b8, 109, 125) in
  w(b9, 70, 10);

fn load_c26(s:ints) -> ints =
  let b0 = w(s, 100, 115) in
  let b1 = w(b0, 101, 99) in
  let b2 = w(b1, 102, 97) in
  let b3 = w(b2, 103, 108) in
  let b4 = w(b3, 104, 97) in
  let b5 = w(b4, 105, 114) in
  let b6 = w(b5, 106, 32) in
  let b7 = w(b6, 107, 57) in
  let b8 = w(b7, 108, 66) in
  let b9 = w(b8, 109, 97) in
  let b10 = w(b9, 110, 100) in
  w(b10, 70, 11);

fn load_c27(s:ints) -> ints =
  let b0 = w(s, 100, 115) in
  let b1 = w(b0, 101, 99) in
  let b2 = w(b1, 102, 97) in
  let b3 = w(b2, 103, 108) in
  let b4 = w(b3, 104, 97) in
  let b5 = w(b4, 105, 114) in
  w(b5, 70, 6);

fn load_c28(s:ints) -> ints =
  let b0 = w(s, 100, 115) in
  let b1 = w(b0, 101, 99) in
  let b2 = w(b1, 102, 97) in
  let b3 = w(b2, 103, 108) in
  let b4 = w(b3, 104, 97) in
  let b5 = w(b4, 105, 114) in
  let b6 = w(b5, 106, 32) in
  let b7 = w(b6, 107, 68) in
  let b8 = w(b7, 108, 97) in
  let b9 = w(b8, 109, 116) in
  let b10 = w(b9, 110, 101) in
  let b11 = w(b10, 111, 32) in
  let b12 = w(b11, 112, 123) in
  let b13 = w(b12, 113, 32) in
  let b14 = w(b13, 114, 97) in
  let b15 = w(b14, 115, 58) in
  let b16 = w(b15, 116, 32) in
  let b17 = w(b16, 117, 73) in
  let b18 = w(b17, 118, 110) in
  let b19 = w(b18, 119, 116) in
  let b20 = w(b19, 120, 32) in
  let b21 = w(b20, 121, 125) in
  w(b21, 70, 22);

fn load_c29(s:ints) -> ints =
  let b0 = w(s, 100, 115) in
  let b1 = w(b0, 101, 99) in
  let b2 = w(b1, 102, 104) in
  let b3 = w(b2, 103, 101) in
  let b4 = w(b3, 104, 109) in
  let b5 = w(b4, 105, 97) in
  let b6 = w(b5, 106, 32) in
  let b7 = w(b6, 107, 70) in
  let b8 = w(b7, 108, 111) in
  let b9 = w(b8, 109, 111) in
  let b10 = w(b9, 110, 32) in
  let b11 = w(b10, 111, 123) in
  let b12 = w(b11, 112, 32) in
  let b13 = w(b12, 113, 113) in
  let b14 = w(b13, 114, 117) in
  let b15 = w(b14, 115, 101) in
  let b16 = w(b15, 116, 114) in
  let b17 = w(b16, 117, 121) in
  let b18 = w(b17, 118, 58) in
  let b19 = w(b18, 119, 32) in
  let b20 = w(b19, 120, 81) in
  let b21 = w(b20, 121, 117) in
  let b22 = w(b21, 122, 101) in
  let b23 = w(b22, 123, 114) in
  let b24 = w(b23, 124, 121) in
  let b25 = w(b24, 125, 32) in
  let b26 = w(b25, 126, 125) in
  w(b26, 70, 27);

fn load_c30(s:ints) -> ints =
  let b0 = w(s, 100, 116) in
  let b1 = w(b0, 101, 121) in
  let b2 = w(b1, 102, 112) in
  let b3 = w(b2, 103, 101) in
  let b4 = w(b3, 104, 32) in
  let b5 = w(b4, 105, 85) in
  let b6 = w(b5, 106, 115) in
  let b7 = w(b6, 107, 101) in
  let b8 = w(b7, 108, 114) in
  let b9 = w(b8, 109, 32) in
  let b10 = w(b9, 110, 123) in
  let b11 = w(b10, 111, 32) in
  let b12 = w(b11, 112, 105) in
  let b13 = w(b12, 113, 100) in
  let b14 = w(b13, 114, 58) in
  let b15 = w(b14, 115, 32) in
  let b16 = w(b15, 116, 73) in
  let b17 = w(b16, 117, 68) in
  let b18 = w(b17, 118, 33) in
  w(b18, 70, 19);

fn load_c31(s:ints) -> ints =
  let b0 = w(s, 100, 116) in
  let b1 = w(b0, 101, 121) in
  let b2 = w(b1, 102, 112) in
  let b3 = w(b2, 103, 101) in
  let b4 = w(b3, 104, 32) in
  let b5 = w(b4, 105, 85) in
  let b6 = w(b5, 106, 115) in
  let b7 = w(b6, 107, 101) in
  let b8 = w(b7, 108, 114) in
  let b9 = w(b8, 109, 32) in
  let b10 = w(b9, 110, 123) in
  let b11 = w(b10, 111, 32) in
  let b12 = w(b11, 112, 105) in
  let b13 = w(b12, 113, 100) in
  let b14 = w(b13, 114, 58) in
  let b15 = w(b14, 115, 32) in
  let b16 = w(b15, 116, 73) in
  let b17 = w(b16, 117, 68) in
  let b18 = w(b17, 118, 33) in
  let b19 = w(b18, 119, 32) in
  let b20 = w(b19, 120, 125) in
  let b21 = w(b20, 121, 32) in
  let b22 = w(b21, 122, 125) in
  w(b22, 70, 23);

fn load_c32(s:ints) -> ints =
  let b0 = w(s, 100, 116) in
  let b1 = w(b0, 101, 121) in
  let b2 = w(b1, 102, 112) in
  let b3 = w(b2, 103, 101) in
  let b4 = w(b3, 104, 32) in
  let b5 = w(b4, 105, 85) in
  let b6 = w(b5, 106, 115) in
  let b7 = w(b6, 107, 101) in
  let b8 = w(b7, 108, 114) in
  let b9 = w(b8, 109, 32) in
  let b10 = w(b9, 110, 123) in
  let b11 = w(b10, 111, 32) in
  let b12 = w(b11, 112, 102) in
  let b13 = w(b12, 113, 40) in
  let b14 = w(b13, 114, 97) in
  let b15 = w(b14, 115, 58) in
  let b16 = w(b15, 116, 32) in
  let b17 = w(b16, 117, 91) in
  let b18 = w(b17, 118, 73) in
  let b19 = w(b18, 119, 110) in
  let b20 = w(b19, 120, 116) in
  let b21 = w(b20, 121, 41) in
  let b22 = w(b21, 122, 93) in
  let b23 = w(b22, 123, 32) in
  let b24 = w(b23, 124, 125) in
  w(b24, 70, 25);

fn load_c33(s:ints) -> ints =
  let b0 = w(s, 100, 116) in
  let b1 = w(b0, 101, 121) in
  let b2 = w(b1, 102, 112) in
  let b3 = w(b2, 103, 101) in
  let b4 = w(b3, 104, 32) in
  let b5 = w(b4, 105, 85) in
  let b6 = w(b5, 106, 115) in
  let b7 = w(b6, 107, 101) in
  let b8 = w(b7, 108, 114) in
  let b9 = w(b8, 109, 32) in
  let b10 = w(b9, 110, 123) in
  let b11 = w(b10, 111, 32) in
  let b12 = w(b11, 112, 102) in
  let b13 = w(b12, 113, 40) in
  let b14 = w(b13, 114, 97) in
  let b15 = w(b14, 115, 58) in
  let b16 = w(b15, 116, 32) in
  let b17 = w(b16, 117, 91) in
  let b18 = w(b17, 118, 73) in
  let b19 = w(b18, 119, 110) in
  let b20 = w(b19, 120, 116) in
  let b21 = w(b20, 121, 41) in
  let b22 = w(b21, 122, 58) in
  let b23 = w(b22, 123, 32) in
  let b24 = w(b23, 124, 73) in
  let b25 = w(b24, 125, 110) in
  let b26 = w(b25, 126, 116) in
  let b27 = w(b26, 127, 32) in
  let b28 = w(b27, 128, 125) in
  w(b28, 70, 29);

fn load_c34(s:ints) -> ints =
  let b0 = w(s, 100, 116) in
  let b1 = w(b0, 101, 121) in
  let b2 = w(b1, 102, 112) in
  let b3 = w(b2, 103, 101) in
  let b4 = w(b3, 104, 32) in
  let b5 = w(b4, 105, 85) in
  let b6 = w(b5, 106, 115) in
  let b7 = w(b6, 107, 101) in
  let b8 = w(b7, 108, 114) in
  let b9 = w(b8, 109, 32) in
  let b10 = w(b9, 110, 123) in
  let b11 = w(b10, 111, 32) in
  let b12 = w(b11, 112, 102) in
  let b13 = w(b12, 113, 58) in
  let b14 = w(b13, 114, 32) in
  let b15 = w(b14, 115, 91) in
  let b16 = w(b15, 116, 73) in
  let b17 = w(b16, 117, 110) in
  let b18 = w(b17, 118, 116) in
  let b19 = w(b18, 119, 32) in
  let b20 = w(b19, 120, 125) in
  let b21 = w(b20, 121, 32) in
  let b22 = w(b21, 122, 125) in
  w(b22, 70, 23);

fn load_c35(s:ints) -> ints =
  let b0 = w(s, 100, 116) in
  let b1 = w(b0, 101, 121) in
  let b2 = w(b1, 102, 112) in
  let b3 = w(b2, 103, 101) in
  let b4 = w(b3, 104, 32) in
  let b5 = w(b4, 105, 85) in
  let b6 = w(b5, 106, 115) in
  let b7 = w(b6, 107, 101) in
  let b8 = w(b7, 108, 114) in
  let b9 = w(b8, 109, 32) in
  let b10 = w(b9, 110, 123) in
  let b11 = w(b10, 111, 32) in
  let b12 = w(b11, 112, 102) in
  let b13 = w(b12, 113, 58) in
  let b14 = w(b13, 114, 32) in
  let b15 = w(b14, 115, 83) in
  let b16 = w(b15, 116, 116) in
  let b17 = w(b16, 117, 114) in
  let b18 = w(b17, 118, 105) in
  let b19 = w(b18, 119, 110) in
  let b20 = w(b19, 120, 103) in
  let b21 = w(b20, 121, 32) in
  let b22 = w(b21, 122, 64) in
  let b23 = w(b22, 123, 100) in
  let b24 = w(b23, 124, 40) in
  let b25 = w(b24, 125, 120) in
  let b26 = w(b25, 126, 58) in
  let b27 = w(b26, 127, 32) in
  let b28 = w(b27, 128, 34) in
  let b29 = w(b28, 129, 117) in
  let b30 = w(b29, 130, 110) in
  let b31 = w(b30, 131, 116) in
  let b32 = w(b31, 132, 101) in
  let b33 = w(b32, 133, 114) in
  let b34 = w(b33, 134, 109) in
  let b35 = w(b34, 135, 105) in
  let b36 = w(b35, 136, 110) in
  let b37 = w(b36, 137, 97) in
  let b38 = w(b37, 138, 116) in
  let b39 = w(b38, 139, 101) in
  let b40 = w(b39, 140, 100) in
  let b41 = w(b40, 141, 41) in
  let b42 = w(b41, 142, 32) in
  let b43 = w(b42, 143, 125) in
  w(b43, 70, 44);

fn load_c36(s:ints) -> ints =
  let b0 = w(s, 100, 116) in
  let b1 = w(b0, 101, 121) in
  let b2 = w(b1, 102, 112) in
  let b3 = w(b2, 103, 101) in
  let b4 = w(b3, 104, 32) in
  let b5 = w(b4, 105, 85) in
  let b6 = w(b5, 106, 115) in
  let b7 = w(b6, 107, 101) in
  let b8 = w(b7, 108, 114) in
  let b9 = w(b8, 109, 32) in
  let b10 = w(b9, 110, 123) in
  let b11 = w(b10, 111, 32) in
  let b12 = w(b11, 112, 102) in
  let b13 = w(b12, 113, 58) in
  let b14 = w(b13, 114, 32) in
  let b15 = w(b14, 115, 83) in
  let b16 = w(b15, 116, 116) in
  let b17 = w(b16, 117, 114) in
  let b18 = w(b17, 118, 105) in
  let b19 = w(b18, 119, 110) in
  let b20 = w(b19, 120, 103) in
  let b21 = w(b20, 121, 32) in
  let b22 = w(b21, 122, 64) in
  let b23 = w(b22, 123, 100) in
  let b24 = w(b23, 124, 40) in
  let b25 = w(b24, 125, 120) in
  let b26 = w(b25, 126, 58) in
  let b27 = w(b26, 127, 32) in
  let b28 = w(b27, 128, 34) in
  let b29 = w(b28, 129, 97) in
  let b30 = w(b29, 130, 98) in
  let b31 = w(b30, 131, 99) in
  let b32 = w(b31, 132, 92) in
  w(b32, 70, 33);

fn load_c37(s:ints) -> ints =
  let b0 = w(s, 100, 116) in
  let b1 = w(b0, 101, 121) in
  let b2 = w(b1, 102, 112) in
  let b3 = w(b2, 103, 101) in
  let b4 = w(b3, 104, 32) in
  let b5 = w(b4, 105, 84) in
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
  let b27 = w(b26, 127, 125) in
  let b28 = w(b27, 128, 125) in
  let b29 = w(b28, 129, 125) in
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
  w(b43, 70, 44);

fn load_c38(s:ints) -> ints =
  let b0 = w(s, 100, 116) in
  let b1 = w(b0, 101, 121) in
  let b2 = w(b1, 102, 112) in
  let b3 = w(b2, 103, 101) in
  let b4 = w(b3, 104, 32) in
  let b5 = w(b4, 105, 85) in
  let b6 = w(b5, 106, 115) in
  let b7 = w(b6, 107, 101) in
  let b8 = w(b7, 108, 114) in
  let b9 = w(b8, 109, 32) in
  let b10 = w(b9, 110, 123) in
  let b11 = w(b10, 111, 32) in
  let b12 = w(b11, 112, 105) in
  let b13 = w(b12, 113, 100) in
  let b14 = w(b13, 114, 58) in
  let b15 = w(b14, 115, 32) in
  let b16 = w(b15, 116, 73) in
  let b17 = w(b16, 117, 68) in
  let b18 = w(b17, 118, 33) in
  let b19 = w(b18, 119, 32) in
  let b20 = w(b19, 120, 125) in
  let b21 = w(b20, 121, 32) in
  let b22 = w(b21, 122, 128) in
  w(b22, 70, 23);

fn load_c39(s:ints) -> ints =
  let b0 = w(s, 100, 116) in
  let b1 = w(b0, 101, 121) in
  let b2 = w(b1, 102, 112) in
  let b3 = w(b2, 103, 101) in
  let b4 = w(b3, 104, 32) in
  let b5 = w(b4, 105, 85) in
  let b6 = w(b5, 106, 115) in
  let b7 = w(b6, 107, 101) in
  let b8 = w(b7, 108, 114) in
  let b9 = w(b8, 109, 32) in
  let b10 = w(b9, 110, 123) in
  let b11 = w(b10, 111, 32) in
  let b12 = w(b11, 112, 105) in
  let b13 = w(b12, 113, 100) in
  let b14 = w(b13, 114, 58) in
  let b15 = w(b14, 115, 32) in
  let b16 = w(b15, 116, 73) in
  let b17 = w(b16, 117, 68) in
  let b18 = w(b17, 118, 33) in
  let b19 = w(b18, 119, 1) in
  let b20 = w(b19, 120, 32) in
  let b21 = w(b20, 121, 125) in
  w(b21, 70, 22);

fn load_c40(s:ints) -> ints =
  let b0 = w(s, 100, 116) in
  let b1 = w(b0, 101, 121) in
  let b2 = w(b1, 102, 112) in
  let b3 = w(b2, 103, 101) in
  let b4 = w(b3, 104, 32) in
  let b5 = w(b4, 105, 85) in
  let b6 = w(b5, 106, 115) in
  let b7 = w(b6, 107, 101) in
  let b8 = w(b7, 108, 114) in
  let b9 = w(b8, 109, 32) in
  let b10 = w(b9, 110, 123) in
  let b11 = w(b10, 111, 32) in
  let b12 = w(b11, 112, 102) in
  let b13 = w(b12, 113, 58) in
  let b14 = w(b13, 114, 32) in
  let b15 = w(b14, 115, 83) in
  let b16 = w(b15, 116, 116) in
  let b17 = w(b16, 117, 114) in
  let b18 = w(b17, 118, 105) in
  let b19 = w(b18, 119, 110) in
  let b20 = w(b19, 120, 103) in
  let b21 = w(b20, 121, 32) in
  let b22 = w(b21, 122, 64) in
  let b23 = w(b22, 123, 100) in
  let b24 = w(b23, 124, 40) in
  let b25 = w(b24, 125, 120) in
  let b26 = w(b25, 126, 58) in
  let b27 = w(b26, 127, 32) in
  let b28 = w(b27, 128, 34) in
  let b29 = w(b28, 129, 97) in
  let b30 = w(b29, 130, 2) in
  let b31 = w(b30, 131, 98) in
  let b32 = w(b31, 132, 34) in
  let b33 = w(b32, 133, 41) in
  let b34 = w(b33, 134, 32) in
  let b35 = w(b34, 135, 125) in
  w(b35, 70, 36);

fn load_c41(s:ints) -> ints =
  let b0 = w(s, 100, 116) in
  let b1 = w(b0, 101, 121) in
  let b2 = w(b1, 102, 112) in
  let b3 = w(b2, 103, 101) in
  w(b3, 70, 4);

fn load_c42(s:ints) -> ints =
  let b0 = w(s, 100, 116) in
  let b1 = w(b0, 101, 121) in
  let b2 = w(b1, 102, 112) in
  let b3 = w(b2, 103, 101) in
  let b4 = w(b3, 104, 32) in
  let b5 = w(b4, 105, 85) in
  let b6 = w(b5, 106, 115) in
  let b7 = w(b6, 107, 101) in
  let b8 = w(b7, 108, 114) in
  w(b8, 70, 9);

fn load_c43(s:ints) -> ints =
  let b0 = w(s, 100, 116) in
  let b1 = w(b0, 101, 121) in
  let b2 = w(b1, 102, 112) in
  let b3 = w(b2, 103, 101) in
  let b4 = w(b3, 104, 32) in
  let b5 = w(b4, 105, 85) in
  let b6 = w(b5, 106, 115) in
  let b7 = w(b6, 107, 101) in
  let b8 = w(b7, 108, 114) in
  let b9 = w(b8, 109, 32) in
  let b10 = w(b9, 110, 123) in
  let b11 = w(b10, 111, 32) in
  let b12 = w(b11, 112, 105) in
  let b13 = w(b12, 113, 100) in
  let b14 = w(b13, 114, 58) in
  let b15 = w(b14, 115, 32) in
  let b16 = w(b15, 116, 73) in
  let b17 = w(b16, 117, 68) in
  let b18 = w(b17, 118, 33) in
  let b19 = w(b18, 119, 32) in
  let b20 = w(b19, 120, 125) in
  let b21 = w(b20, 121, 32) in
  let b22 = w(b21, 122, 116) in
  let b23 = w(b22, 123, 114) in
  let b24 = w(b23, 124, 97) in
  let b25 = w(b24, 125, 105) in
  let b26 = w(b25, 126, 108) in
  let b27 = w(b26, 127, 105) in
  let b28 = w(b27, 128, 110) in
  let b29 = w(b28, 129, 103) in
  w(b29, 70, 30);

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
