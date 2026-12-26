// Pure-GS zero-libc validator for ASCII HAProxy config (haproxy.cfg).
// Allows sections: global, defaults [name], frontend <name>, backend <name>,
// listen <name>. Requires >=1 of global/frontend/backend/listen.
// Validates:
//   - mode in {http, tcp, health} inside defaults/frontend/backend/listen
//   - bind <addr>:<port> with port 1..65535 only in frontend/listen (IPv6 [::1]:port ok)
//   - server <name> <host>:<port> with port 1..65535 only in backend/listen
// Rejects directive before first section, missing section name on
// frontend/backend/listen, invalid mode, out-of-range/non-numeric port,
// defaults-only config, control bytes, and non-ASCII bytes.
// Strict linear s:ints, flat iterate, no nested iterate, no bit-31 shifts, no libc.
// Output slots: [0..43] per-check flags (1=PASS), [60]=passed, [61]=total (44).
// Scratch slots:
//   70=len, 71=mode, 72=err, 73=cur_sec, 74=has_req, 75=kwlen,
//   76=port, 77=pdigs, 78=valid, 79=seen_colon, 80=wlen, 81=in_v6
// Input buffer: slots 100..299 (up to 200 bytes).
// Keyword buffer: slots 310..329.
// Mode-value buffer: slots 330..339.

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn is_sp(c:int) -> int = (c == 32 || c == 9) ? 1 : 0;
fn is_nl(c:int) -> int = (c == 10 || c == 13) ? 1 : 0;
fn is_alpha(c:int) -> int = ((c >= 65 && c <= 90) || (c >= 97 && c <= 122)) ? 1 : 0;
fn is_digit(c:int) -> int = (c >= 48 && c <= 57) ? 1 : 0;
fn is_pr(c:int) -> int = (c >= 32 && c <= 126) ? 1 : 0;
fn is_tok(c:int) -> int = (c >= 33 && c <= 126 && c != 35) ? 1 : 0;

fn kw_kind(s:ints, n:int) -> int =
  let c0 = r(s, 310) in let c1 = r(s, 311) in let c2 = r(s, 312) in
  let c3 = r(s, 313) in let c4 = r(s, 314) in let c5 = r(s, 315) in
  let c6 = r(s, 316) in let c7 = r(s, 317) in
  (n == 6 && c0 == 103 && c1 == 108 && c2 == 111 && c3 == 98 && c4 == 97 && c5 == 108) ? 1 :
  (n == 8 && c0 == 100 && c1 == 101 && c2 == 102 && c3 == 97 && c4 == 117 && c5 == 108 && c6 == 116 && c7 == 115) ? 2 :
  (n == 8 && c0 == 102 && c1 == 114 && c2 == 111 && c3 == 110 && c4 == 116 && c5 == 101 && c6 == 110 && c7 == 100) ? 3 :
  (n == 7 && c0 == 98 && c1 == 97 && c2 == 99 && c3 == 107 && c4 == 101 && c5 == 110 && c6 == 100) ? 4 :
  (n == 6 && c0 == 108 && c1 == 105 && c2 == 115 && c3 == 116 && c4 == 101 && c5 == 110) ? 5 :
  (n == 4 && c0 == 109 && c1 == 111 && c2 == 100 && c3 == 101) ? 6 :
  (n == 4 && c0 == 98 && c1 == 105 && c2 == 110 && c3 == 100) ? 7 :
  (n == 6 && c0 == 115 && c1 == 101 && c2 == 114 && c3 == 118 && c4 == 101 && c5 == 114) ? 8 :
  0;

fn mode_val_ok(s:ints, n:int) -> int =
  let m0 = r(s, 330) in let m1 = r(s, 331) in let m2 = r(s, 332) in
  let m3 = r(s, 333) in let m4 = r(s, 334) in let m5 = r(s, 335) in
  ((n == 4 && m0 == 104 && m1 == 116 && m2 == 116 && m3 == 112) ||
   (n == 3 && m0 == 116 && m1 == 99 && m2 == 112) ||
   (n == 6 && m0 == 104 && m1 == 101 && m2 == 97 && m3 == 108 && m4 == 116 && m5 == 104)) ? 1 : 0;

fn set_st(s:ints, mode:int, err:int, cur_sec:int, has_req:int, kwlen:int,
          port:int, pdigs:int, seen_col:int, wlen:int, in_v6:int) -> ints =
  let s1 = w(s, 71, mode) in
  let s2 = w(s1, 72, err) in
  let s3 = w(s2, 73, cur_sec) in
  let s4 = w(s3, 74, has_req) in
  let s5 = w(s4, 75, kwlen) in
  let s6 = w(s5, 76, port) in
  let s7 = w(s6, 77, pdigs) in
  let s8 = w(s7, 79, seen_col) in
  let s9 = w(s8, 80, wlen) in
  w(s9, 81, in_v6);

fn step_byte(s:ints, pos:int) -> ints =
  let len = r(s, 70) in
  let mode = r(s, 71) in
  let err = r(s, 72) in
  let cur_sec = r(s, 73) in
  let has_req = r(s, 74) in
  let kwlen = r(s, 75) in
  let port = r(s, 76) in
  let pdigs = r(s, 77) in
  let seen_col = r(s, 79) in
  let wlen = r(s, 80) in
  let in_v6 = r(s, 81) in
  let active = (err == 0 && pos < len) ? 1 : 0 in
  let c = active == 1 ? r(s, 100 + pos) : 0 in
  let sp = is_sp(c) in
  let nl = is_nl(c) in
  let al = is_alpha(c) in
  let dg = is_digit(c) in
  let pr = is_pr(c) in
  let tk = is_tok(c) in
  let kk = (mode == 2 && (sp == 1 || nl == 1 || c == 35)) ? kw_kind(s, kwlen) : 0 in

  let m0_hash = (mode == 0 && c == 35) ? 1 : 0 in
  let m0_tk = (mode == 0 && tk == 1) ? 1 : 0 in
  let m0_bad = (mode == 0 && sp == 0 && nl == 0 && c != 35 && tk == 0) ? 1 : 0 in

  let m1_nl = (mode == 1 && nl == 1) ? 1 : 0 in
  let m1_bad = (mode == 1 && nl == 0 && c != 9 && pr == 0) ? 1 : 0 in

  let m2_tk_ok = (mode == 2 && tk == 1 && kwlen < 19) ? 1 : 0 in
  let m2_tk_ovf = (mode == 2 && tk == 1 && kwlen >= 19) ? 1 : 0 in
  let m2_end = (mode == 2 && (sp == 1 || nl == 1 || c == 35)) ? 1 : 0 in
  let m2_bad_ch = (mode == 2 && tk == 0 && m2_end == 0) ? 1 : 0 in

  let m2_k_glob = (m2_end == 1 && kk == 1) ? 1 : 0 in
  let m2_k_def = (m2_end == 1 && kk == 2) ? 1 : 0 in
  let m2_k_reqname = (m2_end == 1 && kk >= 3 && kk <= 5) ? 1 : 0 in
  let m2_k_mode = (m2_end == 1 && kk == 6) ? 1 : 0 in
  let m2_k_bind = (m2_end == 1 && kk == 7) ? 1 : 0 in
  let m2_k_srv = (m2_end == 1 && kk == 8) ? 1 : 0 in
  let m2_k_other = (m2_end == 1 && kk == 0) ? 1 : 0 in

  let m2_reqname_err = (m2_k_reqname == 1 && sp == 0) ? 1 : 0 in
  let m2_mode_sec_err = (m2_k_mode == 1 && cur_sec < 2) ? 1 : 0 in
  let m2_mode_arg_err = (m2_k_mode == 1 && cur_sec >= 2 && sp == 0) ? 1 : 0 in
  let m2_bind_sec_err = (m2_k_bind == 1 && cur_sec != 3 && cur_sec != 5) ? 1 : 0 in
  let m2_bind_arg_err = (m2_k_bind == 1 && (cur_sec == 3 || cur_sec == 5) && sp == 0) ? 1 : 0 in
  let m2_srv_sec_err = (m2_k_srv == 1 && cur_sec != 4 && cur_sec != 5) ? 1 : 0 in
  let m2_srv_arg_err = (m2_k_srv == 1 && (cur_sec == 4 || cur_sec == 5) && sp == 0) ? 1 : 0 in
  let m2_other_err = (m2_k_other == 1 && cur_sec == 0) ? 1 : 0 in

  let m3_nl = (mode == 3 && nl == 1) ? 1 : 0 in
  let m3_hash = (mode == 3 && c == 35) ? 1 : 0 in
  let m3_bad = (mode == 3 && sp == 0 && nl == 0 && c != 35) ? 1 : 0 in

  let m4_nl = (mode == 4 && nl == 1) ? 1 : 0 in
  let m4_hash = (mode == 4 && c == 35) ? 1 : 0 in
  let m4_tk = (mode == 4 && tk == 1) ? 1 : 0 in
  let m4_bad = (mode == 4 && sp == 0 && nl == 0 && c != 35 && tk == 0) ? 1 : 0 in
  let m41_sp = (mode == 41 && sp == 1) ? 1 : 0 in
  let m41_nl = (mode == 41 && nl == 1) ? 1 : 0 in
  let m41_hash = (mode == 41 && c == 35) ? 1 : 0 in
  let m41_bad = (mode == 41 && tk == 0 && sp == 0 && nl == 0 && c != 35) ? 1 : 0 in

  let m5_tk = (mode == 5 && tk == 1) ? 1 : 0 in
  let m5_bad = (mode == 5 && sp == 0 && tk == 0) ? 1 : 0 in
  let m51_sp = (mode == 51 && sp == 1) ? 1 : 0 in
  let m51_nl = (mode == 51 && nl == 1) ? 1 : 0 in
  let m51_hash = (mode == 51 && c == 35) ? 1 : 0 in
  let m51_bad = (mode == 51 && tk == 0 && sp == 0 && nl == 0 && c != 35) ? 1 : 0 in

  let m6_al = (mode == 6 && al == 1) ? 1 : 0 in
  let m6_bad = (mode == 6 && sp == 0 && al == 0) ? 1 : 0 in
  let m61_al_ok = (mode == 61 && al == 1 && wlen < 8) ? 1 : 0 in
  let m61_al_ovf = (mode == 61 && al == 1 && wlen >= 8) ? 1 : 0 in
  let m61_end = (mode == 61 && (sp == 1 || nl == 1 || c == 35)) ? 1 : 0 in
  let m61_ok = (m61_end == 1 && mode_val_ok(s, wlen) == 1) ? 1 : 0 in
  let m61_end_bad = (m61_end == 1 && m61_ok == 0) ? 1 : 0 in
  let m61_bad = (mode == 61 && al == 0 && m61_end == 0) ? 1 : 0 in

  let m9_nl = (mode == 9 && nl == 1) ? 1 : 0 in
  let m9_hash = (mode == 9 && c == 35) ? 1 : 0 in
  let m9_bad = (mode == 9 && nl == 0 && c != 35 && c != 9 && pr == 0) ? 1 : 0 in

  let m10_tk = (mode == 10 && tk == 1) ? 1 : 0 in
  let m10_bad = (mode == 10 && sp == 0 && tk == 0) ? 1 : 0 in
  let m11_rb = (mode == 11 && in_v6 == 1 && c == 93) ? 1 : 0 in
  let m11_col = (mode == 11 && in_v6 == 0 && c == 58) ? 1 : 0 in
  let m11_end = (mode == 11 && (sp == 1 || nl == 1 || c == 35)) ? 1 : 0 in
  let m11_port_ok = (in_v6 == 0 && seen_col == 1 && pdigs >= 1 && port >= 1 && port <= 65535) ? 1 : 0 in
  let m11_end_ok = (m11_end == 1 && m11_port_ok == 1) ? 1 : 0 in
  let m11_end_bad = (m11_end == 1 && m11_port_ok == 0) ? 1 : 0 in
  let m11_dg = (mode == 11 && in_v6 == 0 && seen_col == 1 && dg == 1) ? 1 : 0 in
  let new_port = m11_dg == 1 ? (port * 10 + (c - 48)) : port in
  let m11_dg_ovf = (m11_dg == 1 && new_port > 65535) ? 1 : 0 in
  let m11_after_col_bad = (mode == 11 && in_v6 == 0 && seen_col == 1 && c != 58 && m11_end == 0 && dg == 0) ? 1 : 0 in
  let m11_pre_col_bad = (mode == 11 && in_v6 == 0 && seen_col == 0 && c != 58 && m11_end == 0 && tk == 0) ? 1 : 0 in
  let m11_v6_bad = (mode == 11 && in_v6 == 1 && c != 93 && tk == 0) ? 1 : 0 in

  let m20_tk = (mode == 20 && tk == 1) ? 1 : 0 in
  let m20_bad = (mode == 20 && sp == 0 && tk == 0) ? 1 : 0 in
  let m21_sp = (mode == 21 && sp == 1) ? 1 : 0 in
  let m21_bad = (mode == 21 && tk == 0 && sp == 0) ? 1 : 0 in

  let s_kw0 = m0_tk == 1 ? w(s, 310, c) : s in
  let s_kwn = m2_tk_ok == 1 ? w(s_kw0, 310 + kwlen, c) : s_kw0 in
  let s_mv0 = m6_al == 1 ? w(s_kwn, 330, c) : s_kwn in
  let s_mvn = m61_al_ok == 1 ? w(s_mv0, 330 + wlen, c) : s_mv0 in

  let n_err =
    (m0_bad == 1 || m1_bad == 1 || m2_tk_ovf == 1 || m2_bad_ch == 1 || m2_other_err == 1 || m3_bad == 1 || m4_bad == 1 || m41_bad == 1 || m9_bad == 1) ? 1 :
    (m2_reqname_err == 1 || m5_bad == 1 || m51_bad == 1) ? 2 :
    m2_mode_sec_err == 1 ? 3 :
    (m2_mode_arg_err == 1 || m6_bad == 1 || m61_al_ovf == 1 || m61_end_bad == 1 || m61_bad == 1) ? 4 :
    m2_bind_sec_err == 1 ? 5 :
    (m2_bind_arg_err == 1 || m10_bad == 1 || m11_end_bad == 1 || m11_dg_ovf == 1 || m11_after_col_bad == 1 || m11_pre_col_bad == 1 || m11_v6_bad == 1) ? 6 :
    m2_srv_sec_err == 1 ? 7 :
    (m2_srv_arg_err == 1 || m20_bad == 1 || m21_bad == 1) ? 8 :
    err in

  let n_cur_sec =
    m2_k_glob == 1 ? 1 :
    m2_k_def == 1 ? 2 :
    m2_k_reqname == 1 ? kk :
    cur_sec in

  let n_has_req =
    (m2_k_glob == 1 || m2_k_reqname == 1) ? 1 :
    has_req in

  let n_kwlen =
    m0_tk == 1 ? 1 :
    m2_tk_ok == 1 ? kwlen + 1 :
    kwlen in

  let n_port =
    (m10_tk == 1 || m11_col == 1) ? 0 :
    (m11_dg == 1 && m11_dg_ovf == 0) ? new_port :
    port in

  let n_pdigs =
    (m10_tk == 1 || m11_col == 1) ? 0 :
    m11_dg == 1 ? pdigs + 1 :
    pdigs in

  let n_seen_col =
    m10_tk == 1 ? (c == 58 ? 1 : 0) :
    m11_col == 1 ? 1 :
    seen_col in

  let n_in_v6 =
    m10_tk == 1 ? (c == 91 ? 1 : 0) :
    m11_rb == 1 ? 0 :
    in_v6 in

  let n_wlen =
    m6_al == 1 ? 1 :
    m61_al_ok == 1 ? wlen + 1 :
    wlen in

  let n_mode =
    (m0_hash == 1 || (m2_k_glob == 1 && c == 35) || (m2_k_def == 1 && c == 35) || (m2_k_other == 1 && c == 35) || m3_hash == 1 || m4_hash == 1 || m41_hash == 1 || m51_hash == 1 || (m61_ok == 1 && c == 35) || m9_hash == 1 || (m11_end_ok == 1 && c == 35)) ? 1 :
    (m1_nl == 1 || (m2_k_glob == 1 && nl == 1) || (m2_k_def == 1 && nl == 1) || (m2_k_other == 1 && nl == 1) || m3_nl == 1 || m4_nl == 1 || m41_nl == 1 || m51_nl == 1 || (m61_ok == 1 && nl == 1) || m9_nl == 1 || (m11_end_ok == 1 && nl == 1)) ? 0 :
    m0_tk == 1 ? 2 :
    (m2_k_glob == 1 && sp == 1) ? 3 :
    (m2_k_def == 1 && sp == 1) ? 4 :
    (m2_k_reqname == 1 && sp == 1) ? 5 :
    (m2_k_mode == 1 && sp == 1 && cur_sec >= 2) ? 6 :
    (m2_k_bind == 1 && sp == 1 && (cur_sec == 3 || cur_sec == 5)) ? 10 :
    (m2_k_srv == 1 && sp == 1 && (cur_sec == 4 || cur_sec == 5)) ? 20 :
    (m2_k_other == 1 && sp == 1 && cur_sec != 0) ? 9 :
    m4_tk == 1 ? 41 :
    (m41_sp == 1 || m51_sp == 1 || (m61_ok == 1 && sp == 1)) ? 3 :
    m5_tk == 1 ? 51 :
    m6_al == 1 ? 61 :
    m10_tk == 1 ? 11 :
    (m11_end_ok == 1 && sp == 1) ? 9 :
    m20_tk == 1 ? 21 :
    m21_sp == 1 ? 10 :
    mode in

  active == 1 ? set_st(s_mvn, n_mode, n_err, n_cur_sec, n_has_req, n_kwlen, n_port, n_pdigs, n_seen_col, n_wlen, n_in_v6) : s;

fn validate(s:ints) -> ints =
  let s1 = set_st(s, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0) in
  let len = r(s1, 70) in
  let s2 = iterate(step_byte, 200, s1) in
  let mode = r(s2, 71) in
  let err = r(s2, 72) in
  let cur_sec = r(s2, 73) in
  let has_req = r(s2, 74) in
  let kwlen = r(s2, 75) in
  let port = r(s2, 76) in
  let pdigs = r(s2, 77) in
  let seen_col = r(s2, 79) in
  let wlen = r(s2, 80) in
  let in_v6 = r(s2, 81) in
  let kk_eof = mode == 2 ? kw_kind(s2, kwlen) : 0 in
  let m2_eof_ok = (mode == 2 && (kk_eof == 1 || kk_eof == 2 || (kk_eof == 0 && cur_sec != 0))) ? 1 : 0 in
  let m61_eof_ok = (mode == 61 && mode_val_ok(s2, wlen) == 1) ? 1 : 0 in
  let m11_eof_ok = (mode == 11 && in_v6 == 0 && seen_col == 1 && pdigs >= 1 && port >= 1 && port <= 65535) ? 1 : 0 in
  let eof_req = (m2_eof_ok == 1 && (kk_eof == 1 || kk_eof == 2)) ? 1 : has_req in
  let end_ok = (mode == 0 || mode == 1 || mode == 3 || mode == 4 || mode == 41 || mode == 51 || mode == 9 || m2_eof_ok == 1 || m61_eof_ok == 1 || m11_eof_ok == 1) ? 1 : 0 in
  let ok = (len > 0 && err == 0 && eof_req == 1 && end_ok == 1) ? 1 : 0 in
  w(s2, 78, ok);

fn run_case(s:ints, tid:int, expect:int) -> ints =
  let s1 = validate(s) in
  let got = r(s1, 78) in
  let pass = (got == expect) ? 1 : 0 in
  w(s1, tid, pass);

fn load_c0(s:ints) -> ints =
  let b0 = w(s, 100, 103) in
  let b1 = w(b0, 101, 108) in
  let b2 = w(b1, 102, 111) in
  let b3 = w(b2, 103, 98) in
  let b4 = w(b3, 104, 97) in
  let b5 = w(b4, 105, 108) in
  let b6 = w(b5, 106, 10) in
  w(b6, 70, 7);

fn load_c1(s:ints) -> ints =
  let b0 = w(s, 100, 103) in
  let b1 = w(b0, 101, 108) in
  let b2 = w(b1, 102, 111) in
  let b3 = w(b2, 103, 98) in
  let b4 = w(b3, 104, 97) in
  let b5 = w(b4, 105, 108) in
  let b6 = w(b5, 106, 10) in
  let b7 = w(b6, 107, 32) in
  let b8 = w(b7, 108, 32) in
  let b9 = w(b8, 109, 109) in
  let b10 = w(b9, 110, 97) in
  let b11 = w(b10, 111, 120) in
  let b12 = w(b11, 112, 99) in
  let b13 = w(b12, 113, 111) in
  let b14 = w(b13, 114, 110) in
  let b15 = w(b14, 115, 110) in
  let b16 = w(b15, 116, 32) in
  let b17 = w(b16, 117, 52) in
  let b18 = w(b17, 118, 48) in
  let b19 = w(b18, 119, 57) in
  let b20 = w(b19, 120, 54) in
  let b21 = w(b20, 121, 10) in
  w(b21, 70, 22);

fn load_c2(s:ints) -> ints =
  let b0 = w(s, 100, 100) in
  let b1 = w(b0, 101, 101) in
  let b2 = w(b1, 102, 102) in
  let b3 = w(b2, 103, 97) in
  let b4 = w(b3, 104, 117) in
  let b5 = w(b4, 105, 108) in
  let b6 = w(b5, 106, 116) in
  let b7 = w(b6, 107, 115) in
  let b8 = w(b7, 108, 10) in
  let b9 = w(b8, 109, 32) in
  let b10 = w(b9, 110, 32) in
  let b11 = w(b10, 111, 109) in
  let b12 = w(b11, 112, 111) in
  let b13 = w(b12, 113, 100) in
  let b14 = w(b13, 114, 101) in
  let b15 = w(b14, 115, 32) in
  let b16 = w(b15, 116, 104) in
  let b17 = w(b16, 117, 116) in
  let b18 = w(b17, 118, 116) in
  let b19 = w(b18, 119, 112) in
  let b20 = w(b19, 120, 10) in
  let b21 = w(b20, 121, 102) in
  let b22 = w(b21, 122, 114) in
  let b23 = w(b22, 123, 111) in
  let b24 = w(b23, 124, 110) in
  let b25 = w(b24, 125, 116) in
  let b26 = w(b25, 126, 101) in
  let b27 = w(b26, 127, 110) in
  let b28 = w(b27, 128, 100) in
  let b29 = w(b28, 129, 32) in
  let b30 = w(b29, 130, 119) in
  let b31 = w(b30, 131, 101) in
  let b32 = w(b31, 132, 98) in
  let b33 = w(b32, 133, 10) in
  let b34 = w(b33, 134, 32) in
  let b35 = w(b34, 135, 32) in
  let b36 = w(b35, 136, 98) in
  let b37 = w(b36, 137, 105) in
  let b38 = w(b37, 138, 110) in
  let b39 = w(b38, 139, 100) in
  let b40 = w(b39, 140, 32) in
  let b41 = w(b40, 141, 42) in
  let b42 = w(b41, 142, 58) in
  let b43 = w(b42, 143, 56) in
  let b44 = w(b43, 144, 48) in
  let b45 = w(b44, 145, 10) in
  w(b45, 70, 46);

fn load_c3(s:ints) -> ints =
  let b0 = w(s, 100, 100) in
  let b1 = w(b0, 101, 101) in
  let b2 = w(b1, 102, 102) in
  let b3 = w(b2, 103, 97) in
  let b4 = w(b3, 104, 117) in
  let b5 = w(b4, 105, 108) in
  let b6 = w(b5, 106, 116) in
  let b7 = w(b6, 107, 115) in
  let b8 = w(b7, 108, 32) in
  let b9 = w(b8, 109, 109) in
  let b10 = w(b9, 110, 97) in
  let b11 = w(b10, 111, 105) in
  let b12 = w(b11, 112, 110) in
  let b13 = w(b12, 113, 10) in
  let b14 = w(b13, 114, 32) in
  let b15 = w(b14, 115, 32) in
  let b16 = w(b15, 116, 109) in
  let b17 = w(b16, 117, 111) in
  let b18 = w(b17, 118, 100) in
  let b19 = w(b18, 119, 101) in
  let b20 = w(b19, 120, 32) in
  let b21 = w(b20, 121, 116) in
  let b22 = w(b21, 122, 99) in
  let b23 = w(b22, 123, 112) in
  let b24 = w(b23, 124, 10) in
  let b25 = w(b24, 125, 98) in
  let b26 = w(b25, 126, 97) in
  let b27 = w(b26, 127, 99) in
  let b28 = w(b27, 128, 107) in
  let b29 = w(b28, 129, 101) in
  let b30 = w(b29, 130, 110) in
  let b31 = w(b30, 131, 100) in
  let b32 = w(b31, 132, 32) in
  let b33 = w(b32, 133, 97) in
  let b34 = w(b33, 134, 112) in
  let b35 = w(b34, 135, 112) in
  let b36 = w(b35, 136, 10) in
  let b37 = w(b36, 137, 32) in
  let b38 = w(b37, 138, 32) in
  let b39 = w(b38, 139, 115) in
  let b40 = w(b39, 140, 101) in
  let b41 = w(b40, 141, 114) in
  let b42 = w(b41, 142, 118) in
  let b43 = w(b42, 143, 101) in
  let b44 = w(b43, 144, 114) in
  let b45 = w(b44, 145, 32) in
  let b46 = w(b45, 146, 115) in
  let b47 = w(b46, 147, 49) in
  let b48 = w(b47, 148, 32) in
  let b49 = w(b48, 149, 49) in
  let b50 = w(b49, 150, 48) in
  let b51 = w(b50, 151, 46) in
  let b52 = w(b51, 152, 48) in
  let b53 = w(b52, 153, 46) in
  let b54 = w(b53, 154, 48) in
  let b55 = w(b54, 155, 46) in
  let b56 = w(b55, 156, 49) in
  let b57 = w(b56, 157, 58) in
  let b58 = w(b57, 158, 56) in
  let b59 = w(b58, 159, 48) in
  let b60 = w(b59, 160, 56) in
  let b61 = w(b60, 161, 48) in
  let b62 = w(b61, 162, 32) in
  let b63 = w(b62, 163, 99) in
  let b64 = w(b63, 164, 104) in
  let b65 = w(b64, 165, 101) in
  let b66 = w(b65, 166, 99) in
  let b67 = w(b66, 167, 107) in
  let b68 = w(b67, 168, 10) in
  w(b68, 70, 69);

fn load_c4(s:ints) -> ints =
  let b0 = w(s, 100, 108) in
  let b1 = w(b0, 101, 105) in
  let b2 = w(b1, 102, 115) in
  let b3 = w(b2, 103, 116) in
  let b4 = w(b3, 104, 101) in
  let b5 = w(b4, 105, 110) in
  let b6 = w(b5, 106, 32) in
  let b7 = w(b6, 107, 115) in
  let b8 = w(b7, 108, 116) in
  let b9 = w(b8, 109, 97) in
  let b10 = w(b9, 110, 116) in
  let b11 = w(b10, 111, 115) in
  let b12 = w(b11, 112, 10) in
  let b13 = w(b12, 113, 32) in
  let b14 = w(b13, 114, 32) in
  let b15 = w(b14, 115, 109) in
  let b16 = w(b15, 116, 111) in
  let b17 = w(b16, 117, 100) in
  let b18 = w(b17, 118, 101) in
  let b19 = w(b18, 119, 32) in
  let b20 = w(b19, 120, 104) in
  let b21 = w(b20, 121, 116) in
  let b22 = w(b21, 122, 116) in
  let b23 = w(b22, 123, 112) in
  let b24 = w(b23, 124, 10) in
  let b25 = w(b24, 125, 32) in
  let b26 = w(b25, 126, 32) in
  let b27 = w(b26, 127, 98) in
  let b28 = w(b27, 128, 105) in
  let b29 = w(b28, 129, 110) in
  let b30 = w(b29, 130, 100) in
  let b31 = w(b30, 131, 32) in
  let b32 = w(b31, 132, 42) in
  let b33 = w(b32, 133, 58) in
  let b34 = w(b33, 134, 56) in
  let b35 = w(b34, 135, 52) in
  let b36 = w(b35, 136, 48) in
  let b37 = w(b36, 137, 52) in
  let b38 = w(b37, 138, 10) in
  let b39 = w(b38, 139, 32) in
  let b40 = w(b39, 140, 32) in
  let b41 = w(b40, 141, 115) in
  let b42 = w(b41, 142, 101) in
  let b43 = w(b42, 143, 114) in
  let b44 = w(b43, 144, 118) in
  let b45 = w(b44, 145, 101) in
  let b46 = w(b45, 146, 114) in
  let b47 = w(b46, 147, 32) in
  let b48 = w(b47, 148, 115) in
  let b49 = w(b48, 149, 49) in
  let b50 = w(b49, 150, 32) in
  let b51 = w(b50, 151, 49) in
  let b52 = w(b51, 152, 50) in
  let b53 = w(b52, 153, 55) in
  let b54 = w(b53, 154, 46) in
  let b55 = w(b54, 155, 48) in
  let b56 = w(b55, 156, 46) in
  let b57 = w(b56, 157, 48) in
  let b58 = w(b57, 158, 46) in
  let b59 = w(b58, 159, 49) in
  let b60 = w(b59, 160, 58) in
  let b61 = w(b60, 161, 57) in
  let b62 = w(b61, 162, 48) in
  let b63 = w(b62, 163, 48) in
  let b64 = w(b63, 164, 48) in
  let b65 = w(b64, 165, 10) in
  w(b65, 70, 66);

fn load_c5(s:ints) -> ints =
  let b0 = w(s, 100, 102) in
  let b1 = w(b0, 101, 114) in
  let b2 = w(b1, 102, 111) in
  let b3 = w(b2, 103, 110) in
  let b4 = w(b3, 104, 116) in
  let b5 = w(b4, 105, 101) in
  let b6 = w(b5, 106, 110) in
  let b7 = w(b6, 107, 100) in
  let b8 = w(b7, 108, 32) in
  let b9 = w(b8, 109, 102) in
  let b10 = w(b9, 110, 49) in
  let b11 = w(b10, 111, 10) in
  let b12 = w(b11, 112, 32) in
  let b13 = w(b12, 113, 32) in
  let b14 = w(b13, 114, 98) in
  let b15 = w(b14, 115, 105) in
  let b16 = w(b15, 116, 110) in
  let b17 = w(b16, 117, 100) in
  let b18 = w(b17, 118, 32) in
  let b19 = w(b18, 119, 48) in
  let b20 = w(b19, 120, 46) in
  let b21 = w(b20, 121, 48) in
  let b22 = w(b21, 122, 46) in
  let b23 = w(b22, 123, 48) in
  let b24 = w(b23, 124, 46) in
  let b25 = w(b24, 125, 48) in
  let b26 = w(b25, 126, 58) in
  let b27 = w(b26, 127, 52) in
  let b28 = w(b27, 128, 52) in
  let b29 = w(b28, 129, 51) in
  let b30 = w(b29, 130, 32) in
  let b31 = w(b30, 131, 115) in
  let b32 = w(b31, 132, 115) in
  let b33 = w(b32, 133, 108) in
  let b34 = w(b33, 134, 10) in
  let b35 = w(b34, 135, 32) in
  let b36 = w(b35, 136, 32) in
  let b37 = w(b36, 137, 109) in
  let b38 = w(b37, 138, 111) in
  let b39 = w(b38, 139, 100) in
  let b40 = w(b39, 140, 101) in
  let b41 = w(b40, 141, 32) in
  let b42 = w(b41, 142, 116) in
  let b43 = w(b42, 143, 99) in
  let b44 = w(b43, 144, 112) in
  let b45 = w(b44, 145, 10) in
  w(b45, 70, 46);

fn load_c6(s:ints) -> ints =
  let b0 = w(s, 100, 102) in
  let b1 = w(b0, 101, 114) in
  let b2 = w(b1, 102, 111) in
  let b3 = w(b2, 103, 110) in
  let b4 = w(b3, 104, 116) in
  let b5 = w(b4, 105, 101) in
  let b6 = w(b5, 106, 110) in
  let b7 = w(b6, 107, 100) in
  let b8 = w(b7, 108, 32) in
  let b9 = w(b8, 109, 102) in
  let b10 = w(b9, 110, 49) in
  let b11 = w(b10, 111, 10) in
  let b12 = w(b11, 112, 32) in
  let b13 = w(b12, 113, 32) in
  let b14 = w(b13, 114, 98) in
  let b15 = w(b14, 115, 105) in
  let b16 = w(b15, 116, 110) in
  let b17 = w(b16, 117, 100) in
  let b18 = w(b17, 118, 32) in
  let b19 = w(b18, 119, 91) in
  let b20 = w(b19, 120, 58) in
  let b21 = w(b20, 121, 58) in
  let b22 = w(b21, 122, 49) in
  let b23 = w(b22, 123, 93) in
  let b24 = w(b23, 124, 58) in
  let b25 = w(b24, 125, 56) in
  let b26 = w(b25, 126, 48) in
  let b27 = w(b26, 127, 56) in
  let b28 = w(b27, 128, 48) in
  let b29 = w(b28, 129, 10) in
  w(b29, 70, 30);

fn load_c7(s:ints) -> ints =
  let b0 = w(s, 100, 98) in
  let b1 = w(b0, 101, 97) in
  let b2 = w(b1, 102, 99) in
  let b3 = w(b2, 103, 107) in
  let b4 = w(b3, 104, 101) in
  let b5 = w(b4, 105, 110) in
  let b6 = w(b5, 106, 100) in
  let b7 = w(b6, 107, 32) in
  let b8 = w(b7, 108, 98) in
  let b9 = w(b8, 109, 49) in
  let b10 = w(b9, 110, 10) in
  let b11 = w(b10, 111, 32) in
  let b12 = w(b11, 112, 32) in
  let b13 = w(b12, 113, 109) in
  let b14 = w(b13, 114, 111) in
  let b15 = w(b14, 115, 100) in
  let b16 = w(b15, 116, 101) in
  let b17 = w(b16, 117, 32) in
  let b18 = w(b17, 118, 104) in
  let b19 = w(b18, 119, 101) in
  let b20 = w(b19, 120, 97) in
  let b21 = w(b20, 121, 108) in
  let b22 = w(b21, 122, 116) in
  let b23 = w(b22, 123, 104) in
  let b24 = w(b23, 124, 10) in
  let b25 = w(b24, 125, 32) in
  let b26 = w(b25, 126, 32) in
  let b27 = w(b26, 127, 115) in
  let b28 = w(b27, 128, 101) in
  let b29 = w(b28, 129, 114) in
  let b30 = w(b29, 130, 118) in
  let b31 = w(b30, 131, 101) in
  let b32 = w(b31, 132, 114) in
  let b33 = w(b32, 133, 32) in
  let b34 = w(b33, 134, 97) in
  let b35 = w(b34, 135, 32) in
  let b36 = w(b35, 136, 49) in
  let b37 = w(b36, 137, 50) in
  let b38 = w(b37, 138, 55) in
  let b39 = w(b38, 139, 46) in
  let b40 = w(b39, 140, 48) in
  let b41 = w(b40, 141, 46) in
  let b42 = w(b41, 142, 48) in
  let b43 = w(b42, 143, 46) in
  let b44 = w(b43, 144, 49) in
  let b45 = w(b44, 145, 58) in
  let b46 = w(b45, 146, 49) in
  let b47 = w(b46, 147, 10) in
  let b48 = w(b47, 148, 32) in
  let b49 = w(b48, 149, 32) in
  let b50 = w(b49, 150, 115) in
  let b51 = w(b50, 151, 101) in
  let b52 = w(b51, 152, 114) in
  let b53 = w(b52, 153, 118) in
  let b54 = w(b53, 154, 101) in
  let b55 = w(b54, 155, 114) in
  let b56 = w(b55, 156, 32) in
  let b57 = w(b56, 157, 98) in
  let b58 = w(b57, 158, 32) in
  let b59 = w(b58, 159, 49) in
  let b60 = w(b59, 160, 50) in
  let b61 = w(b60, 161, 55) in
  let b62 = w(b61, 162, 46) in
  let b63 = w(b62, 163, 48) in
  let b64 = w(b63, 164, 46) in
  let b65 = w(b64, 165, 48) in
  let b66 = w(b65, 166, 46) in
  let b67 = w(b66, 167, 49) in
  let b68 = w(b67, 168, 58) in
  let b69 = w(b68, 169, 54) in
  let b70 = w(b69, 170, 53) in
  let b71 = w(b70, 171, 53) in
  let b72 = w(b71, 172, 51) in
  let b73 = w(b72, 173, 53) in
  let b74 = w(b73, 174, 10) in
  w(b74, 70, 75);

fn load_c8(s:ints) -> ints =
  let b0 = w(s, 100, 35) in
  let b1 = w(b0, 101, 32) in
  let b2 = w(b1, 102, 116) in
  let b3 = w(b2, 103, 111) in
  let b4 = w(b3, 104, 112) in
  let b5 = w(b4, 105, 32) in
  let b6 = w(b5, 106, 99) in
  let b7 = w(b6, 107, 111) in
  let b8 = w(b7, 108, 109) in
  let b9 = w(b8, 109, 109) in
  let b10 = w(b9, 110, 101) in
  let b11 = w(b10, 111, 110) in
  let b12 = w(b11, 112, 116) in
  let b13 = w(b12, 113, 13) in
  let b14 = w(b13, 114, 10) in
  let b15 = w(b14, 115, 103) in
  let b16 = w(b15, 116, 108) in
  let b17 = w(b16, 117, 111) in
  let b18 = w(b17, 118, 98) in
  let b19 = w(b18, 119, 97) in
  let b20 = w(b19, 120, 108) in
  let b21 = w(b20, 121, 13) in
  let b22 = w(b21, 122, 10) in
  let b23 = w(b22, 123, 32) in
  let b24 = w(b23, 124, 32) in
  let b25 = w(b24, 125, 35) in
  let b26 = w(b25, 126, 32) in
  let b27 = w(b26, 127, 105) in
  let b28 = w(b27, 128, 110) in
  let b29 = w(b28, 129, 110) in
  let b30 = w(b29, 130, 101) in
  let b31 = w(b30, 131, 114) in
  let b32 = w(b31, 132, 13) in
  let b33 = w(b32, 133, 10) in
  let b34 = w(b33, 134, 102) in
  let b35 = w(b34, 135, 114) in
  let b36 = w(b35, 136, 111) in
  let b37 = w(b36, 137, 110) in
  let b38 = w(b37, 138, 116) in
  let b39 = w(b38, 139, 101) in
  let b40 = w(b39, 140, 110) in
  let b41 = w(b40, 141, 100) in
  let b42 = w(b41, 142, 32) in
  let b43 = w(b42, 143, 102) in
  let b44 = w(b43, 144, 32) in
  let b45 = w(b44, 145, 35) in
  let b46 = w(b45, 146, 32) in
  let b47 = w(b46, 147, 105) in
  let b48 = w(b47, 148, 110) in
  let b49 = w(b48, 149, 108) in
  let b50 = w(b49, 150, 105) in
  let b51 = w(b50, 151, 110) in
  let b52 = w(b51, 152, 101) in
  let b53 = w(b52, 153, 13) in
  let b54 = w(b53, 154, 10) in
  let b55 = w(b54, 155, 32) in
  let b56 = w(b55, 156, 32) in
  let b57 = w(b56, 157, 98) in
  let b58 = w(b57, 158, 105) in
  let b59 = w(b58, 159, 110) in
  let b60 = w(b59, 160, 100) in
  let b61 = w(b60, 161, 32) in
  let b62 = w(b61, 162, 42) in
  let b63 = w(b62, 163, 58) in
  let b64 = w(b63, 164, 56) in
  let b65 = w(b64, 165, 48) in
  let b66 = w(b65, 166, 56) in
  let b67 = w(b66, 167, 48) in
  let b68 = w(b67, 168, 13) in
  let b69 = w(b68, 169, 10) in
  w(b69, 70, 70);

fn load_c9(s:ints) -> ints =
  let b0 = w(s, 100, 102) in
  let b1 = w(b0, 101, 114) in
  let b2 = w(b1, 102, 111) in
  let b3 = w(b2, 103, 110) in
  let b4 = w(b3, 104, 116) in
  let b5 = w(b4, 105, 101) in
  let b6 = w(b5, 106, 110) in
  let b7 = w(b6, 107, 100) in
  let b8 = w(b7, 108, 32) in
  let b9 = w(b8, 109, 102) in
  let b10 = w(b9, 110, 10) in
  let b11 = w(b10, 111, 32) in
  let b12 = w(b11, 112, 32) in
  let b13 = w(b12, 113, 98) in
  let b14 = w(b13, 114, 105) in
  let b15 = w(b14, 115, 110) in
  let b16 = w(b15, 116, 100) in
  let b17 = w(b16, 117, 32) in
  let b18 = w(b17, 118, 58) in
  let b19 = w(b18, 119, 56) in
  let b20 = w(b19, 120, 48) in
  let b21 = w(b20, 121, 10) in
  w(b21, 70, 22);

fn load_c10(s:ints) -> ints =
  let b0 = w(s, 100, 100) in
  let b1 = w(b0, 101, 101) in
  let b2 = w(b1, 102, 102) in
  let b3 = w(b2, 103, 97) in
  let b4 = w(b3, 104, 117) in
  let b5 = w(b4, 105, 108) in
  let b6 = w(b5, 106, 116) in
  let b7 = w(b6, 107, 115) in
  let b8 = w(b7, 108, 10) in
  let b9 = w(b8, 109, 32) in
  let b10 = w(b9, 110, 32) in
  let b11 = w(b10, 111, 116) in
  let b12 = w(b11, 112, 105) in
  let b13 = w(b12, 113, 109) in
  let b14 = w(b13, 114, 101) in
  let b15 = w(b14, 115, 111) in
  let b16 = w(b15, 116, 117) in
  let b17 = w(b16, 117, 116) in
  let b18 = w(b17, 118, 32) in
  let b19 = w(b18, 119, 99) in
  let b20 = w(b19, 120, 111) in
  let b21 = w(b20, 121, 110) in
  let b22 = w(b21, 122, 110) in
  let b23 = w(b22, 123, 101) in
  let b24 = w(b23, 124, 99) in
  let b25 = w(b24, 125, 116) in
  let b26 = w(b25, 126, 32) in
  let b27 = w(b26, 127, 53) in
  let b28 = w(b27, 128, 115) in
  let b29 = w(b28, 129, 10) in
  let b30 = w(b29, 130, 108) in
  let b31 = w(b30, 131, 105) in
  let b32 = w(b31, 132, 115) in
  let b33 = w(b32, 133, 116) in
  let b34 = w(b33, 134, 101) in
  let b35 = w(b34, 135, 110) in
  let b36 = w(b35, 136, 32) in
  let b37 = w(b36, 137, 112) in
  let b38 = w(b37, 138, 10) in
  let b39 = w(b38, 139, 32) in
  let b40 = w(b39, 140, 32) in
  let b41 = w(b40, 141, 98) in
  let b42 = w(b41, 142, 105) in
  let b43 = w(b42, 143, 110) in
  let b44 = w(b43, 144, 100) in
  let b45 = w(b44, 145, 32) in
  let b46 = w(b45, 146, 42) in
  let b47 = w(b46, 147, 58) in
  let b48 = w(b47, 148, 56) in
  let b49 = w(b48, 149, 48) in
  let b50 = w(b49, 150, 32) in
  let b51 = w(b50, 151, 35) in
  let b52 = w(b51, 152, 32) in
  let b53 = w(b52, 153, 99) in
  let b54 = w(b53, 154, 111) in
  let b55 = w(b54, 155, 109) in
  let b56 = w(b55, 156, 109) in
  let b57 = w(b56, 157, 101) in
  let b58 = w(b57, 158, 110) in
  let b59 = w(b58, 159, 116) in
  let b60 = w(b59, 160, 10) in
  w(b60, 70, 61);

fn load_c11(s:ints) -> ints =
  let b0 = w(s, 100, 98) in
  let b1 = w(b0, 101, 97) in
  let b2 = w(b1, 102, 99) in
  let b3 = w(b2, 103, 107) in
  let b4 = w(b3, 104, 101) in
  let b5 = w(b4, 105, 110) in
  let b6 = w(b5, 106, 100) in
  let b7 = w(b6, 107, 32) in
  let b8 = w(b7, 108, 98) in
  let b9 = w(b8, 109, 10) in
  let b10 = w(b9, 110, 32) in
  let b11 = w(b10, 111, 32) in
  let b12 = w(b11, 112, 115) in
  let b13 = w(b12, 113, 101) in
  let b14 = w(b13, 114, 114) in
  let b15 = w(b14, 115, 118) in
  let b16 = w(b15, 116, 101) in
  let b17 = w(b16, 117, 114) in
  let b18 = w(b17, 118, 32) in
  let b19 = w(b18, 119, 97) in
  let b20 = w(b19, 120, 112) in
  let b21 = w(b20, 121, 112) in
  let b22 = w(b21, 122, 49) in
  let b23 = w(b22, 123, 32) in
  let b24 = w(b23, 124, 97) in
  let b25 = w(b24, 125, 112) in
  let b26 = w(b25, 126, 112) in
  let b27 = w(b26, 127, 46) in
  let b28 = w(b27, 128, 105) in
  let b29 = w(b28, 129, 110) in
  let b30 = w(b29, 130, 116) in
  let b31 = w(b30, 131, 101) in
  let b32 = w(b31, 132, 114) in
  let b33 = w(b32, 133, 110) in
  let b34 = w(b33, 134, 97) in
  let b35 = w(b34, 135, 108) in
  let b36 = w(b35, 136, 58) in
  let b37 = w(b36, 137, 56) in
  let b38 = w(b37, 138, 48) in
  let b39 = w(b38, 139, 48) in
  let b40 = w(b39, 140, 48) in
  w(b40, 70, 41);

fn load_c12(s:ints) -> ints =
  w(s, 70, 0);

fn load_c13(s:ints) -> ints =
  let b0 = w(s, 100, 32) in
  let b1 = w(b0, 101, 32) in
  let b2 = w(b1, 102, 32) in
  let b3 = w(b2, 103, 10) in
  let b4 = w(b3, 104, 9) in
  let b5 = w(b4, 105, 10) in
  w(b5, 70, 6);

fn load_c14(s:ints) -> ints =
  let b0 = w(s, 100, 35) in
  let b1 = w(b0, 101, 32) in
  let b2 = w(b1, 102, 111) in
  let b3 = w(b2, 103, 110) in
  let b4 = w(b3, 104, 108) in
  let b5 = w(b4, 105, 121) in
  let b6 = w(b5, 106, 32) in
  let b7 = w(b6, 107, 99) in
  let b8 = w(b7, 108, 111) in
  let b9 = w(b8, 109, 109) in
  let b10 = w(b9, 110, 109) in
  let b11 = w(b10, 111, 101) in
  let b12 = w(b11, 112, 110) in
  let b13 = w(b12, 113, 116) in
  let b14 = w(b13, 114, 115) in
  let b15 = w(b14, 115, 10) in
  w(b15, 70, 16);

fn load_c15(s:ints) -> ints =
  let b0 = w(s, 100, 100) in
  let b1 = w(b0, 101, 101) in
  let b2 = w(b1, 102, 102) in
  let b3 = w(b2, 103, 97) in
  let b4 = w(b3, 104, 117) in
  let b5 = w(b4, 105, 108) in
  let b6 = w(b5, 106, 116) in
  let b7 = w(b6, 107, 115) in
  let b8 = w(b7, 108, 10) in
  let b9 = w(b8, 109, 32) in
  let b10 = w(b9, 110, 32) in
  let b11 = w(b10, 111, 109) in
  let b12 = w(b11, 112, 111) in
  let b13 = w(b12, 113, 100) in
  let b14 = w(b13, 114, 101) in
  let b15 = w(b14, 115, 32) in
  let b16 = w(b15, 116, 104) in
  let b17 = w(b16, 117, 116) in
  let b18 = w(b17, 118, 116) in
  let b19 = w(b18, 119, 112) in
  let b20 = w(b19, 120, 10) in
  w(b20, 70, 21);

fn load_c16(s:ints) -> ints =
  let b0 = w(s, 100, 109) in
  let b1 = w(b0, 101, 97) in
  let b2 = w(b1, 102, 120) in
  let b3 = w(b2, 103, 99) in
  let b4 = w(b3, 104, 111) in
  let b5 = w(b4, 105, 110) in
  let b6 = w(b5, 106, 110) in
  let b7 = w(b6, 107, 32) in
  let b8 = w(b7, 108, 49) in
  let b9 = w(b8, 109, 48) in
  let b10 = w(b9, 110, 48) in
  let b11 = w(b10, 111, 10) in
  let b12 = w(b11, 112, 103) in
  let b13 = w(b12, 113, 108) in
  let b14 = w(b13, 114, 111) in
  let b15 = w(b14, 115, 98) in
  let b16 = w(b15, 116, 97) in
  let b17 = w(b16, 117, 108) in
  let b18 = w(b17, 118, 10) in
  w(b18, 70, 19);

fn load_c17(s:ints) -> ints =
  let b0 = w(s, 100, 98) in
  let b1 = w(b0, 101, 111) in
  let b2 = w(b1, 102, 103) in
  let b3 = w(b2, 103, 117) in
  let b4 = w(b3, 104, 115) in
  let b5 = w(b4, 105, 95) in
  let b6 = w(b5, 106, 115) in
  let b7 = w(b6, 107, 101) in
  let b8 = w(b7, 108, 99) in
  let b9 = w(b8, 109, 116) in
  let b10 = w(b9, 110, 105) in
  let b11 = w(b10, 111, 111) in
  let b12 = w(b11, 112, 110) in
  let b13 = w(b12, 113, 32) in
  let b14 = w(b13, 114, 102) in
  let b15 = w(b14, 115, 111) in
  let b16 = w(b15, 116, 111) in
  let b17 = w(b16, 117, 10) in
  w(b17, 70, 18);

fn load_c18(s:ints) -> ints =
  let b0 = w(s, 100, 109) in
  let b1 = w(b0, 101, 111) in
  let b2 = w(b1, 102, 100) in
  let b3 = w(b2, 103, 101) in
  let b4 = w(b3, 104, 32) in
  let b5 = w(b4, 105, 104) in
  let b6 = w(b5, 106, 116) in
  let b7 = w(b6, 107, 116) in
  let b8 = w(b7, 108, 112) in
  let b9 = w(b8, 109, 10) in
  w(b9, 70, 10);

fn load_c19(s:ints) -> ints =
  let b0 = w(s, 100, 102) in
  let b1 = w(b0, 101, 114) in
  let b2 = w(b1, 102, 111) in
  let b3 = w(b2, 103, 110) in
  let b4 = w(b3, 104, 116) in
  let b5 = w(b4, 105, 101) in
  let b6 = w(b5, 106, 110) in
  let b7 = w(b6, 107, 100) in
  let b8 = w(b7, 108, 10) in
  w(b8, 70, 9);

fn load_c20(s:ints) -> ints =
  let b0 = w(s, 100, 102) in
  let b1 = w(b0, 101, 114) in
  let b2 = w(b1, 102, 111) in
  let b3 = w(b2, 103, 110) in
  let b4 = w(b3, 104, 116) in
  let b5 = w(b4, 105, 101) in
  let b6 = w(b5, 106, 110) in
  let b7 = w(b6, 107, 100) in
  let b8 = w(b7, 108, 32) in
  let b9 = w(b8, 109, 32) in
  let b10 = w(b9, 110, 32) in
  let b11 = w(b10, 111, 10) in
  w(b11, 70, 12);

fn load_c21(s:ints) -> ints =
  let b0 = w(s, 100, 98) in
  let b1 = w(b0, 101, 97) in
  let b2 = w(b1, 102, 99) in
  let b3 = w(b2, 103, 107) in
  let b4 = w(b3, 104, 101) in
  let b5 = w(b4, 105, 110) in
  let b6 = w(b5, 106, 100) in
  let b7 = w(b6, 107, 10) in
  w(b7, 70, 8);

fn load_c22(s:ints) -> ints =
  let b0 = w(s, 100, 108) in
  let b1 = w(b0, 101, 105) in
  let b2 = w(b1, 102, 115) in
  let b3 = w(b2, 103, 116) in
  let b4 = w(b3, 104, 101) in
  let b5 = w(b4, 105, 110) in
  let b6 = w(b5, 106, 10) in
  w(b6, 70, 7);

fn load_c23(s:ints) -> ints =
  let b0 = w(s, 100, 103) in
  let b1 = w(b0, 101, 108) in
  let b2 = w(b1, 102, 111) in
  let b3 = w(b2, 103, 98) in
  let b4 = w(b3, 104, 97) in
  let b5 = w(b4, 105, 108) in
  let b6 = w(b5, 106, 32) in
  let b7 = w(b6, 107, 101) in
  let b8 = w(b7, 108, 120) in
  let b9 = w(b8, 109, 116) in
  let b10 = w(b9, 110, 114) in
  let b11 = w(b10, 111, 97) in
  let b12 = w(b11, 112, 10) in
  w(b12, 70, 13);

fn load_c24(s:ints) -> ints =
  let b0 = w(s, 100, 103) in
  let b1 = w(b0, 101, 108) in
  let b2 = w(b1, 102, 111) in
  let b3 = w(b2, 103, 98) in
  let b4 = w(b3, 104, 97) in
  let b5 = w(b4, 105, 108) in
  let b6 = w(b5, 106, 10) in
  let b7 = w(b6, 107, 32) in
  let b8 = w(b7, 108, 32) in
  let b9 = w(b8, 109, 109) in
  let b10 = w(b9, 110, 111) in
  let b11 = w(b10, 111, 100) in
  let b12 = w(b11, 112, 101) in
  let b13 = w(b12, 113, 32) in
  let b14 = w(b13, 114, 104) in
  let b15 = w(b14, 115, 116) in
  let b16 = w(b15, 116, 116) in
  let b17 = w(b16, 117, 112) in
  let b18 = w(b17, 118, 10) in
  w(b18, 70, 19);

fn load_c25(s:ints) -> ints =
  let b0 = w(s, 100, 100) in
  let b1 = w(b0, 101, 101) in
  let b2 = w(b1, 102, 102) in
  let b3 = w(b2, 103, 97) in
  let b4 = w(b3, 104, 117) in
  let b5 = w(b4, 105, 108) in
  let b6 = w(b5, 106, 116) in
  let b7 = w(b6, 107, 115) in
  let b8 = w(b7, 108, 10) in
  let b9 = w(b8, 109, 32) in
  let b10 = w(b9, 110, 32) in
  let b11 = w(b10, 111, 109) in
  let b12 = w(b11, 112, 111) in
  let b13 = w(b12, 113, 100) in
  let b14 = w(b13, 114, 101) in
  let b15 = w(b14, 115, 32) in
  let b16 = w(b15, 116, 102) in
  let b17 = w(b16, 117, 116) in
  let b18 = w(b17, 118, 112) in
  let b19 = w(b18, 119, 10) in
  let b20 = w(b19, 120, 102) in
  let b21 = w(b20, 121, 114) in
  let b22 = w(b21, 122, 111) in
  let b23 = w(b22, 123, 110) in
  let b24 = w(b23, 124, 116) in
  let b25 = w(b24, 125, 101) in
  let b26 = w(b25, 126, 110) in
  let b27 = w(b26, 127, 100) in
  let b28 = w(b27, 128, 32) in
  let b29 = w(b28, 129, 102) in
  let b30 = w(b29, 130, 10) in
  let b31 = w(b30, 131, 32) in
  let b32 = w(b31, 132, 32) in
  let b33 = w(b32, 133, 98) in
  let b34 = w(b33, 134, 105) in
  let b35 = w(b34, 135, 110) in
  let b36 = w(b35, 136, 100) in
  let b37 = w(b36, 137, 32) in
  let b38 = w(b37, 138, 42) in
  let b39 = w(b38, 139, 58) in
  let b40 = w(b39, 140, 56) in
  let b41 = w(b40, 141, 48) in
  let b42 = w(b41, 142, 10) in
  w(b42, 70, 43);

fn load_c26(s:ints) -> ints =
  let b0 = w(s, 100, 102) in
  let b1 = w(b0, 101, 114) in
  let b2 = w(b1, 102, 111) in
  let b3 = w(b2, 103, 110) in
  let b4 = w(b3, 104, 116) in
  let b5 = w(b4, 105, 101) in
  let b6 = w(b5, 106, 110) in
  let b7 = w(b6, 107, 100) in
  let b8 = w(b7, 108, 32) in
  let b9 = w(b8, 109, 102) in
  let b10 = w(b9, 110, 10) in
  let b11 = w(b10, 111, 32) in
  let b12 = w(b11, 112, 32) in
  let b13 = w(b12, 113, 109) in
  let b14 = w(b13, 114, 111) in
  let b15 = w(b14, 115, 100) in
  let b16 = w(b15, 116, 101) in
  let b17 = w(b16, 117, 10) in
  w(b17, 70, 18);

fn load_c27(s:ints) -> ints =
  let b0 = w(s, 100, 102) in
  let b1 = w(b0, 101, 114) in
  let b2 = w(b1, 102, 111) in
  let b3 = w(b2, 103, 110) in
  let b4 = w(b3, 104, 116) in
  let b5 = w(b4, 105, 101) in
  let b6 = w(b5, 106, 110) in
  let b7 = w(b6, 107, 100) in
  let b8 = w(b7, 108, 32) in
  let b9 = w(b8, 109, 102) in
  let b10 = w(b9, 110, 10) in
  let b11 = w(b10, 111, 32) in
  let b12 = w(b11, 112, 32) in
  let b13 = w(b12, 113, 109) in
  let b14 = w(b13, 114, 111) in
  let b15 = w(b14, 115, 100) in
  let b16 = w(b15, 116, 101) in
  let b17 = w(b16, 117, 32) in
  let b18 = w(b17, 118, 104) in
  let b19 = w(b18, 119, 116) in
  let b20 = w(b19, 120, 116) in
  let b21 = w(b20, 121, 112) in
  let b22 = w(b21, 122, 32) in
  let b23 = w(b22, 123, 101) in
  let b24 = w(b23, 124, 120) in
  let b25 = w(b24, 125, 116) in
  let b26 = w(b25, 126, 114) in
  let b27 = w(b26, 127, 97) in
  let b28 = w(b27, 128, 10) in
  w(b28, 70, 29);

fn load_c28(s:ints) -> ints =
  let b0 = w(s, 100, 103) in
  let b1 = w(b0, 101, 108) in
  let b2 = w(b1, 102, 111) in
  let b3 = w(b2, 103, 98) in
  let b4 = w(b3, 104, 97) in
  let b5 = w(b4, 105, 108) in
  let b6 = w(b5, 106, 10) in
  let b7 = w(b6, 107, 32) in
  let b8 = w(b7, 108, 32) in
  let b9 = w(b8, 109, 98) in
  let b10 = w(b9, 110, 105) in
  let b11 = w(b10, 111, 110) in
  let b12 = w(b11, 112, 100) in
  let b13 = w(b12, 113, 32) in
  let b14 = w(b13, 114, 42) in
  let b15 = w(b14, 115, 58) in
  let b16 = w(b15, 116, 56) in
  let b17 = w(b16, 117, 48) in
  let b18 = w(b17, 118, 10) in
  w(b18, 70, 19);

fn load_c29(s:ints) -> ints =
  let b0 = w(s, 100, 100) in
  let b1 = w(b0, 101, 101) in
  let b2 = w(b1, 102, 102) in
  let b3 = w(b2, 103, 97) in
  let b4 = w(b3, 104, 117) in
  let b5 = w(b4, 105, 108) in
  let b6 = w(b5, 106, 116) in
  let b7 = w(b6, 107, 115) in
  let b8 = w(b7, 108, 10) in
  let b9 = w(b8, 109, 32) in
  let b10 = w(b9, 110, 32) in
  let b11 = w(b10, 111, 98) in
  let b12 = w(b11, 112, 105) in
  let b13 = w(b12, 113, 110) in
  let b14 = w(b13, 114, 100) in
  let b15 = w(b14, 115, 32) in
  let b16 = w(b15, 116, 42) in
  let b17 = w(b16, 117, 58) in
  let b18 = w(b17, 118, 56) in
  let b19 = w(b18, 119, 48) in
  let b20 = w(b19, 120, 10) in
  let b21 = w(b20, 121, 102) in
  let b22 = w(b21, 122, 114) in
  let b23 = w(b22, 123, 111) in
  let b24 = w(b23, 124, 110) in
  let b25 = w(b24, 125, 116) in
  let b26 = w(b25, 126, 101) in
  let b27 = w(b26, 127, 110) in
  let b28 = w(b27, 128, 100) in
  let b29 = w(b28, 129, 32) in
  let b30 = w(b29, 130, 102) in
  let b31 = w(b30, 131, 10) in
  let b32 = w(b31, 132, 32) in
  let b33 = w(b32, 133, 32) in
  let b34 = w(b33, 134, 98) in
  let b35 = w(b34, 135, 105) in
  let b36 = w(b35, 136, 110) in
  let b37 = w(b36, 137, 100) in
  let b38 = w(b37, 138, 32) in
  let b39 = w(b38, 139, 42) in
  let b40 = w(b39, 140, 58) in
  let b41 = w(b40, 141, 56) in
  let b42 = w(b41, 142, 48) in
  let b43 = w(b42, 143, 10) in
  w(b43, 70, 44);

fn load_c30(s:ints) -> ints =
  let b0 = w(s, 100, 98) in
  let b1 = w(b0, 101, 97) in
  let b2 = w(b1, 102, 99) in
  let b3 = w(b2, 103, 107) in
  let b4 = w(b3, 104, 101) in
  let b5 = w(b4, 105, 110) in
  let b6 = w(b5, 106, 100) in
  let b7 = w(b6, 107, 32) in
  let b8 = w(b7, 108, 98) in
  let b9 = w(b8, 109, 10) in
  let b10 = w(b9, 110, 32) in
  let b11 = w(b10, 111, 32) in
  let b12 = w(b11, 112, 98) in
  let b13 = w(b12, 113, 105) in
  let b14 = w(b13, 114, 110) in
  let b15 = w(b14, 115, 100) in
  let b16 = w(b15, 116, 32) in
  let b17 = w(b16, 117, 42) in
  let b18 = w(b17, 118, 58) in
  let b19 = w(b18, 119, 56) in
  let b20 = w(b19, 120, 48) in
  let b21 = w(b20, 121, 10) in
  w(b21, 70, 22);

fn load_c31(s:ints) -> ints =
  let b0 = w(s, 100, 102) in
  let b1 = w(b0, 101, 114) in
  let b2 = w(b1, 102, 111) in
  let b3 = w(b2, 103, 110) in
  let b4 = w(b3, 104, 116) in
  let b5 = w(b4, 105, 101) in
  let b6 = w(b5, 106, 110) in
  let b7 = w(b6, 107, 100) in
  let b8 = w(b7, 108, 32) in
  let b9 = w(b8, 109, 102) in
  let b10 = w(b9, 110, 10) in
  let b11 = w(b10, 111, 32) in
  let b12 = w(b11, 112, 32) in
  let b13 = w(b12, 113, 98) in
  let b14 = w(b13, 114, 105) in
  let b15 = w(b14, 115, 110) in
  let b16 = w(b15, 116, 100) in
  let b17 = w(b16, 117, 32) in
  let b18 = w(b17, 118, 42) in
  let b19 = w(b18, 119, 58) in
  let b20 = w(b19, 120, 48) in
  let b21 = w(b20, 121, 10) in
  w(b21, 70, 22);

fn load_c32(s:ints) -> ints =
  let b0 = w(s, 100, 102) in
  let b1 = w(b0, 101, 114) in
  let b2 = w(b1, 102, 111) in
  let b3 = w(b2, 103, 110) in
  let b4 = w(b3, 104, 116) in
  let b5 = w(b4, 105, 101) in
  let b6 = w(b5, 106, 110) in
  let b7 = w(b6, 107, 100) in
  let b8 = w(b7, 108, 32) in
  let b9 = w(b8, 109, 102) in
  let b10 = w(b9, 110, 10) in
  let b11 = w(b10, 111, 32) in
  let b12 = w(b11, 112, 32) in
  let b13 = w(b12, 113, 98) in
  let b14 = w(b13, 114, 105) in
  let b15 = w(b14, 115, 110) in
  let b16 = w(b15, 116, 100) in
  let b17 = w(b16, 117, 32) in
  let b18 = w(b17, 118, 42) in
  let b19 = w(b18, 119, 58) in
  let b20 = w(b19, 120, 54) in
  let b21 = w(b20, 121, 53) in
  let b22 = w(b21, 122, 53) in
  let b23 = w(b22, 123, 51) in
  let b24 = w(b23, 124, 54) in
  let b25 = w(b24, 125, 10) in
  w(b25, 70, 26);

fn load_c33(s:ints) -> ints =
  let b0 = w(s, 100, 102) in
  let b1 = w(b0, 101, 114) in
  let b2 = w(b1, 102, 111) in
  let b3 = w(b2, 103, 110) in
  let b4 = w(b3, 104, 116) in
  let b5 = w(b4, 105, 101) in
  let b6 = w(b5, 106, 110) in
  let b7 = w(b6, 107, 100) in
  let b8 = w(b7, 108, 32) in
  let b9 = w(b8, 109, 102) in
  let b10 = w(b9, 110, 10) in
  let b11 = w(b10, 111, 32) in
  let b12 = w(b11, 112, 32) in
  let b13 = w(b12, 113, 98) in
  let b14 = w(b13, 114, 105) in
  let b15 = w(b14, 115, 110) in
  let b16 = w(b15, 116, 100) in
  let b17 = w(b16, 117, 32) in
  let b18 = w(b17, 118, 42) in
  let b19 = w(b18, 119, 58) in
  let b20 = w(b19, 120, 97) in
  let b21 = w(b20, 121, 98) in
  let b22 = w(b21, 122, 99) in
  let b23 = w(b22, 123, 10) in
  w(b23, 70, 24);

fn load_c34(s:ints) -> ints =
  let b0 = w(s, 100, 102) in
  let b1 = w(b0, 101, 114) in
  let b2 = w(b1, 102, 111) in
  let b3 = w(b2, 103, 110) in
  let b4 = w(b3, 104, 116) in
  let b5 = w(b4, 105, 101) in
  let b6 = w(b5, 106, 110) in
  let b7 = w(b6, 107, 100) in
  let b8 = w(b7, 108, 32) in
  let b9 = w(b8, 109, 102) in
  let b10 = w(b9, 110, 10) in
  let b11 = w(b10, 111, 32) in
  let b12 = w(b11, 112, 32) in
  let b13 = w(b12, 113, 98) in
  let b14 = w(b13, 114, 105) in
  let b15 = w(b14, 115, 110) in
  let b16 = w(b15, 116, 100) in
  let b17 = w(b16, 117, 32) in
  let b18 = w(b17, 118, 49) in
  let b19 = w(b18, 119, 50) in
  let b20 = w(b19, 120, 55) in
  let b21 = w(b20, 121, 46) in
  let b22 = w(b21, 122, 48) in
  let b23 = w(b22, 123, 46) in
  let b24 = w(b23, 124, 48) in
  let b25 = w(b24, 125, 46) in
  let b26 = w(b25, 126, 49) in
  let b27 = w(b26, 127, 10) in
  w(b27, 70, 28);

fn load_c35(s:ints) -> ints =
  let b0 = w(s, 100, 102) in
  let b1 = w(b0, 101, 114) in
  let b2 = w(b1, 102, 111) in
  let b3 = w(b2, 103, 110) in
  let b4 = w(b3, 104, 116) in
  let b5 = w(b4, 105, 101) in
  let b6 = w(b5, 106, 110) in
  let b7 = w(b6, 107, 100) in
  let b8 = w(b7, 108, 32) in
  let b9 = w(b8, 109, 102) in
  let b10 = w(b9, 110, 10) in
  let b11 = w(b10, 111, 32) in
  let b12 = w(b11, 112, 32) in
  let b13 = w(b12, 113, 98) in
  let b14 = w(b13, 114, 105) in
  let b15 = w(b14, 115, 110) in
  let b16 = w(b15, 116, 100) in
  let b17 = w(b16, 117, 10) in
  w(b17, 70, 18);

fn load_c36(s:ints) -> ints =
  let b0 = w(s, 100, 103) in
  let b1 = w(b0, 101, 108) in
  let b2 = w(b1, 102, 111) in
  let b3 = w(b2, 103, 98) in
  let b4 = w(b3, 104, 97) in
  let b5 = w(b4, 105, 108) in
  let b6 = w(b5, 106, 10) in
  let b7 = w(b6, 107, 32) in
  let b8 = w(b7, 108, 32) in
  let b9 = w(b8, 109, 115) in
  let b10 = w(b9, 110, 101) in
  let b11 = w(b10, 111, 114) in
  let b12 = w(b11, 112, 118) in
  let b13 = w(b12, 113, 101) in
  let b14 = w(b13, 114, 114) in
  let b15 = w(b14, 115, 32) in
  let b16 = w(b15, 116, 115) in
  let b17 = w(b16, 117, 49) in
  let b18 = w(b17, 118, 32) in
  let b19 = w(b18, 119, 49) in
  let b20 = w(b19, 120, 50) in
  let b21 = w(b20, 121, 55) in
  let b22 = w(b21, 122, 46) in
  let b23 = w(b22, 123, 48) in
  let b24 = w(b23, 124, 46) in
  let b25 = w(b24, 125, 48) in
  let b26 = w(b25, 126, 46) in
  let b27 = w(b26, 127, 49) in
  let b28 = w(b27, 128, 58) in
  let b29 = w(b28, 129, 56) in
  let b30 = w(b29, 130, 48) in
  let b31 = w(b30, 131, 10) in
  w(b31, 70, 32);

fn load_c37(s:ints) -> ints =
  let b0 = w(s, 100, 102) in
  let b1 = w(b0, 101, 114) in
  let b2 = w(b1, 102, 111) in
  let b3 = w(b2, 103, 110) in
  let b4 = w(b3, 104, 116) in
  let b5 = w(b4, 105, 101) in
  let b6 = w(b5, 106, 110) in
  let b7 = w(b6, 107, 100) in
  let b8 = w(b7, 108, 32) in
  let b9 = w(b8, 109, 102) in
  let b10 = w(b9, 110, 10) in
  let b11 = w(b10, 111, 32) in
  let b12 = w(b11, 112, 32) in
  let b13 = w(b12, 113, 115) in
  let b14 = w(b13, 114, 101) in
  let b15 = w(b14, 115, 114) in
  let b16 = w(b15, 116, 118) in
  let b17 = w(b16, 117, 101) in
  let b18 = w(b17, 118, 114) in
  let b19 = w(b18, 119, 32) in
  let b20 = w(b19, 120, 115) in
  let b21 = w(b20, 121, 49) in
  let b22 = w(b21, 122, 32) in
  let b23 = w(b22, 123, 49) in
  let b24 = w(b23, 124, 50) in
  let b25 = w(b24, 125, 55) in
  let b26 = w(b25, 126, 46) in
  let b27 = w(b26, 127, 48) in
  let b28 = w(b27, 128, 46) in
  let b29 = w(b28, 129, 48) in
  let b30 = w(b29, 130, 46) in
  let b31 = w(b30, 131, 49) in
  let b32 = w(b31, 132, 58) in
  let b33 = w(b32, 133, 56) in
  let b34 = w(b33, 134, 48) in
  let b35 = w(b34, 135, 10) in
  w(b35, 70, 36);

fn load_c38(s:ints) -> ints =
  let b0 = w(s, 100, 98) in
  let b1 = w(b0, 101, 97) in
  let b2 = w(b1, 102, 99) in
  let b3 = w(b2, 103, 107) in
  let b4 = w(b3, 104, 101) in
  let b5 = w(b4, 105, 110) in
  let b6 = w(b5, 106, 100) in
  let b7 = w(b6, 107, 32) in
  let b8 = w(b7, 108, 98) in
  let b9 = w(b8, 109, 10) in
  let b10 = w(b9, 110, 32) in
  let b11 = w(b10, 111, 32) in
  let b12 = w(b11, 112, 115) in
  let b13 = w(b12, 113, 101) in
  let b14 = w(b13, 114, 114) in
  let b15 = w(b14, 115, 118) in
  let b16 = w(b15, 116, 101) in
  let b17 = w(b16, 117, 114) in
  let b18 = w(b17, 118, 32) in
  let b19 = w(b18, 119, 115) in
  let b20 = w(b19, 120, 49) in
  let b21 = w(b20, 121, 32) in
  let b22 = w(b21, 122, 49) in
  let b23 = w(b22, 123, 50) in
  let b24 = w(b23, 124, 55) in
  let b25 = w(b24, 125, 46) in
  let b26 = w(b25, 126, 48) in
  let b27 = w(b26, 127, 46) in
  let b28 = w(b27, 128, 48) in
  let b29 = w(b28, 129, 46) in
  let b30 = w(b29, 130, 49) in
  let b31 = w(b30, 131, 58) in
  let b32 = w(b31, 132, 48) in
  let b33 = w(b32, 133, 10) in
  w(b33, 70, 34);

fn load_c39(s:ints) -> ints =
  let b0 = w(s, 100, 98) in
  let b1 = w(b0, 101, 97) in
  let b2 = w(b1, 102, 99) in
  let b3 = w(b2, 103, 107) in
  let b4 = w(b3, 104, 101) in
  let b5 = w(b4, 105, 110) in
  let b6 = w(b5, 106, 100) in
  let b7 = w(b6, 107, 32) in
  let b8 = w(b7, 108, 98) in
  let b9 = w(b8, 109, 10) in
  let b10 = w(b9, 110, 32) in
  let b11 = w(b10, 111, 32) in
  let b12 = w(b11, 112, 115) in
  let b13 = w(b12, 113, 101) in
  let b14 = w(b13, 114, 114) in
  let b15 = w(b14, 115, 118) in
  let b16 = w(b15, 116, 101) in
  let b17 = w(b16, 117, 114) in
  let b18 = w(b17, 118, 32) in
  let b19 = w(b18, 119, 115) in
  let b20 = w(b19, 120, 49) in
  let b21 = w(b20, 121, 32) in
  let b22 = w(b21, 122, 49) in
  let b23 = w(b22, 123, 50) in
  let b24 = w(b23, 124, 55) in
  let b25 = w(b24, 125, 46) in
  let b26 = w(b25, 126, 48) in
  let b27 = w(b26, 127, 46) in
  let b28 = w(b27, 128, 48) in
  let b29 = w(b28, 129, 46) in
  let b30 = w(b29, 130, 49) in
  let b31 = w(b30, 131, 58) in
  let b32 = w(b31, 132, 55) in
  let b33 = w(b32, 133, 48) in
  let b34 = w(b33, 134, 48) in
  let b35 = w(b34, 135, 48) in
  let b36 = w(b35, 136, 48) in
  let b37 = w(b36, 137, 10) in
  w(b37, 70, 38);

fn load_c40(s:ints) -> ints =
  let b0 = w(s, 100, 98) in
  let b1 = w(b0, 101, 97) in
  let b2 = w(b1, 102, 99) in
  let b3 = w(b2, 103, 107) in
  let b4 = w(b3, 104, 101) in
  let b5 = w(b4, 105, 110) in
  let b6 = w(b5, 106, 100) in
  let b7 = w(b6, 107, 32) in
  let b8 = w(b7, 108, 98) in
  let b9 = w(b8, 109, 10) in
  let b10 = w(b9, 110, 32) in
  let b11 = w(b10, 111, 32) in
  let b12 = w(b11, 112, 115) in
  let b13 = w(b12, 113, 101) in
  let b14 = w(b13, 114, 114) in
  let b15 = w(b14, 115, 118) in
  let b16 = w(b15, 116, 101) in
  let b17 = w(b16, 117, 114) in
  let b18 = w(b17, 118, 32) in
  let b19 = w(b18, 119, 115) in
  let b20 = w(b19, 120, 49) in
  let b21 = w(b20, 121, 32) in
  let b22 = w(b21, 122, 49) in
  let b23 = w(b22, 123, 50) in
  let b24 = w(b23, 124, 55) in
  let b25 = w(b24, 125, 46) in
  let b26 = w(b25, 126, 48) in
  let b27 = w(b26, 127, 46) in
  let b28 = w(b27, 128, 48) in
  let b29 = w(b28, 129, 46) in
  let b30 = w(b29, 130, 49) in
  let b31 = w(b30, 131, 10) in
  w(b31, 70, 32);

fn load_c41(s:ints) -> ints =
  let b0 = w(s, 100, 98) in
  let b1 = w(b0, 101, 97) in
  let b2 = w(b1, 102, 99) in
  let b3 = w(b2, 103, 107) in
  let b4 = w(b3, 104, 101) in
  let b5 = w(b4, 105, 110) in
  let b6 = w(b5, 106, 100) in
  let b7 = w(b6, 107, 32) in
  let b8 = w(b7, 108, 98) in
  let b9 = w(b8, 109, 10) in
  let b10 = w(b9, 110, 32) in
  let b11 = w(b10, 111, 32) in
  let b12 = w(b11, 112, 115) in
  let b13 = w(b12, 113, 101) in
  let b14 = w(b13, 114, 114) in
  let b15 = w(b14, 115, 118) in
  let b16 = w(b15, 116, 101) in
  let b17 = w(b16, 117, 114) in
  let b18 = w(b17, 118, 32) in
  let b19 = w(b18, 119, 115) in
  let b20 = w(b19, 120, 49) in
  let b21 = w(b20, 121, 10) in
  w(b21, 70, 22);

fn load_c42(s:ints) -> ints =
  let b0 = w(s, 100, 103) in
  let b1 = w(b0, 101, 108) in
  let b2 = w(b1, 102, 111) in
  let b3 = w(b2, 103, 98) in
  let b4 = w(b3, 104, 97) in
  let b5 = w(b4, 105, 108) in
  let b6 = w(b5, 106, 10) in
  let b7 = w(b6, 107, 32) in
  let b8 = w(b7, 108, 32) in
  let b9 = w(b8, 109, 108) in
  let b10 = w(b9, 110, 111) in
  let b11 = w(b10, 111, 103) in
  let b12 = w(b11, 112, 32) in
  let b13 = w(b12, 113, 1) in
  let b14 = w(b13, 114, 10) in
  w(b14, 70, 15);

fn load_c43(s:ints) -> ints =
  let b0 = w(s, 100, 103) in
  let b1 = w(b0, 101, 108) in
  let b2 = w(b1, 102, 111) in
  let b3 = w(b2, 103, 98) in
  let b4 = w(b3, 104, 97) in
  let b5 = w(b4, 105, 108) in
  let b6 = w(b5, 106, 10) in
  let b7 = w(b6, 107, 32) in
  let b8 = w(b7, 108, 32) in
  let b9 = w(b8, 109, 108) in
  let b10 = w(b9, 110, 111) in
  let b11 = w(b10, 111, 103) in
  let b12 = w(b11, 112, 32) in
  let b13 = w(b12, 113, 128) in
  let b14 = w(b13, 114, 10) in
  w(b14, 70, 15);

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
