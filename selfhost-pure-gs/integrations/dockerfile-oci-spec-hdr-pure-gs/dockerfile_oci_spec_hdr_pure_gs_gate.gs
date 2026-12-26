// Pure-GS zero-libc validator for ASCII Dockerfile / Containerfile syntax.
// Allowlist: FROM, RUN, COPY, ADD, ENV, ARG, LABEL, WORKDIR, USER, EXPOSE,
// VOLUME, ENTRYPOINT, CMD, HEALTHCHECK, STOPSIGNAL, SHELL, ONBUILD.
// Enforces: first non-comment/non-ARG instruction is FROM <image> [AS <stage>],
// no duplicate stage names (case-insensitive), EXPOSE <1..65535>[/tcp|/udp],
// valid JSON string-array exec-form [...] on CMD/ENTRYPOINT/RUN, non-empty args,
// # comments, optional \ line continuations, LF/CRLF, no control/non-ASCII bytes.
// Strict linear s:ints, flat iterate, no nested iterate, no bit-31 shifts, no libc.
// Output slots: [0..43] per-check flags (1=PASS), [60]=passed, [61]=total (44).
// Scratch slots:
//   70=len, 71=mode, 72=err, 73=seen_from, 74=kind, 75=kwlen,
//   76=esc, 77=port, 78=valid, 79=retmode, 80=proto_len, 81=stage_hash,
//   82=stage_cnt
// Input buffer: slots 100..299 (up to 200 bytes).
// Keyword buffer: slots 310..325 (uppercased).
// Proto buffer: slots 330..335 (lowercased).
// Stage hash table: slots 360..363 (up to 4 stages).

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn is_sp(c:int) -> int = (c == 32 || c == 9) ? 1 : 0;
fn is_nl(c:int) -> int = (c == 10 || c == 13) ? 1 : 0;
fn is_alpha(c:int) -> int = ((c >= 65 && c <= 90) || (c >= 97 && c <= 122)) ? 1 : 0;
fn is_digit(c:int) -> int = (c >= 48 && c <= 57) ? 1 : 0;
fn to_up(c:int) -> int = (c >= 97 && c <= 122) ? (c - 32) : c;
fn to_lo(c:int) -> int = (c >= 65 && c <= 90) ? (c + 32) : c;
fn is_id_start(c:int) -> int = (is_alpha(c) == 1 || c == 95) ? 1 : 0;
fn is_id_cont(c:int) -> int = (is_alpha(c) == 1 || is_digit(c) == 1 || c == 95 || c == 46 || c == 45) ? 1 : 0;
fn is_pr(c:int) -> int = (c >= 32 && c <= 126) ? 1 : 0;

// Hash update avoiding bit-31 signed shifts (mask 0x3FFFFFFF)
fn h_step(h:int, c:int) -> int = ((h * 31) + to_lo(c)) & 1073741823;

fn kw_kind(s:ints, n:int) -> int =
  let c0 = r(s, 310) in let c1 = r(s, 311) in let c2 = r(s, 312) in
  let c3 = r(s, 313) in let c4 = r(s, 314) in let c5 = r(s, 315) in
  let c6 = r(s, 316) in let c7 = r(s, 317) in let c8 = r(s, 318) in
  let c9 = r(s, 319) in let c10 = r(s, 320) in
  (n == 4 && c0 == 70 && c1 == 82 && c2 == 79 && c3 == 77) ? 1 :
  (n == 3 && c0 == 65 && c1 == 82 && c2 == 71) ? 2 :
  (n == 6 && c0 == 69 && c1 == 88 && c2 == 80 && c3 == 79 && c4 == 83 && c5 == 69) ? 3 :
  (n == 3 && c0 == 82 && c1 == 85 && c2 == 78) ? 4 :
  (n == 3 && c0 == 67 && c1 == 77 && c2 == 68) ? 4 :
  (n == 10 && c0 == 69 && c1 == 78 && c2 == 84 && c3 == 82 && c4 == 89 && c5 == 80 && c6 == 79 && c7 == 73 && c8 == 78 && c9 == 84) ? 4 :
  (n == 4 && c0 == 67 && c1 == 79 && c2 == 80 && c3 == 89) ? 5 :
  (n == 3 && c0 == 65 && c1 == 68 && c2 == 68) ? 5 :
  (n == 3 && c0 == 69 && c1 == 78 && c2 == 86) ? 5 :
  (n == 5 && c0 == 76 && c1 == 65 && c2 == 66 && c3 == 69 && c4 == 76) ? 5 :
  (n == 7 && c0 == 87 && c1 == 79 && c2 == 82 && c3 == 75 && c4 == 68 && c5 == 73 && c6 == 82) ? 5 :
  (n == 4 && c0 == 85 && c1 == 83 && c2 == 69 && c3 == 82) ? 5 :
  (n == 6 && c0 == 86 && c1 == 79 && c2 == 76 && c3 == 85 && c4 == 77 && c5 == 69) ? 5 :
  (n == 11 && c0 == 72 && c1 == 69 && c2 == 65 && c3 == 76 && c4 == 84 && c5 == 72 && c6 == 67 && c7 == 72 && c8 == 69 && c9 == 67 && c10 == 75) ? 5 :
  (n == 10 && c0 == 83 && c1 == 84 && c2 == 79 && c3 == 80 && c4 == 83 && c5 == 73 && c6 == 71 && c7 == 78 && c8 == 65 && c9 == 76) ? 5 :
  (n == 5 && c0 == 83 && c1 == 72 && c2 == 69 && c3 == 76 && c4 == 76) ? 5 :
  (n == 7 && c0 == 79 && c1 == 78 && c2 == 66 && c3 == 85 && c4 == 73 && c5 == 76 && c6 == 68) ? 5 :
  0;

fn proto_ok(s:ints, n:int) -> int =
  let p0 = r(s, 330) in let p1 = r(s, 331) in let p2 = r(s, 332) in
  (n == 3 && ((p0 == 116 && p1 == 99 && p2 == 112) || (p0 == 117 && p1 == 100 && p2 == 112))) ? 1 : 0;

fn stage_is_dup(s:ints, cnt:int, h:int) -> int =
  ((cnt >= 1 && r(s, 360) == h) ||
   (cnt >= 2 && r(s, 361) == h) ||
   (cnt >= 3 && r(s, 362) == h) ||
   (cnt >= 4 && r(s, 363) == h)) ? 1 : 0;

fn set_st(s:ints, mode:int, err:int, seen_from:int, kind:int, kwlen:int,
          esc:int, port:int, retmode:int, proto_len:int, stg_h:int, stg_c:int) -> ints =
  let s1 = w(s, 71, mode) in
  let s2 = w(s1, 72, err) in
  let s3 = w(s2, 73, seen_from) in
  let s4 = w(s3, 74, kind) in
  let s5 = w(s4, 75, kwlen) in
  let s6 = w(s5, 76, esc) in
  let s7 = w(s6, 77, port) in
  let s8 = w(s7, 79, retmode) in
  let s9 = w(s8, 80, proto_len) in
  let s10 = w(s9, 81, stg_h) in
  w(s10, 82, stg_c);

fn step_byte(s:ints, pos:int) -> ints =
  let len = r(s, 70) in
  let mode = r(s, 71) in
  let err = r(s, 72) in
  let seen_from = r(s, 73) in
  let kind = r(s, 74) in
  let kwlen = r(s, 75) in
  let esc = r(s, 76) in
  let port = r(s, 77) in
  let retmode = r(s, 79) in
  let proto_len = r(s, 80) in
  let stg_h = r(s, 81) in
  let stg_c = r(s, 82) in
  let active = (err == 0 && pos < len) ? 1 : 0 in
  let c = active == 1 ? r(s, 100 + pos) : 0 in
  let sp = is_sp(c) in
  let nl = is_nl(c) in
  let al = is_alpha(c) in
  let dg = is_digit(c) in
  let pr = is_pr(c) in
  let ids = is_id_start(c) in
  let idc = is_id_cont(c) in
  let kk = (mode == 2 && sp == 1) ? kw_kind(s, kwlen) : 0 in

  let m0_hash = (mode == 0 && c == 35) ? 1 : 0 in
  let m0_al = (mode == 0 && al == 1) ? 1 : 0 in
  let m0_err = (mode == 0 && sp == 0 && nl == 0 && c != 35 && al == 0) ? 1 : 0 in

  let m1_nl = (mode == 1 && nl == 1) ? 1 : 0 in
  let m1_bad = (mode == 1 && nl == 0 && c != 9 && pr == 0) ? 1 : 0 in

  let m2_al_ok = (mode == 2 && al == 1 && kwlen < 15) ? 1 : 0 in
  let m2_al_ovf = (mode == 2 && al == 1 && kwlen >= 15) ? 1 : 0 in
  let m2_sp = (mode == 2 && sp == 1) ? 1 : 0 in
  let m2_kw_bad = (m2_sp == 1 && kk == 0) ? 1 : 0 in
  let m2_no_from = (m2_sp == 1 && kk != 0 && seen_from == 0 && kk != 1 && kk != 2) ? 1 : 0 in
  let m2_kw_ok = (m2_sp == 1 && kk != 0 && m2_no_from == 0) ? 1 : 0 in
  let m2_bad = (mode == 2 && al == 0 && sp == 0) ? 1 : 0 in

  let m3_bs = (mode == 3 && c == 92) ? 1 : 0 in
  let m3_nl = (mode == 3 && nl == 1) ? 1 : 0 in
  let m3_exec = (mode == 3 && kind == 4 && c == 91) ? 1 : 0 in
  let m3_from_img = (mode == 3 && kind == 1 && pr == 1 && sp == 0 && c != 92) ? 1 : 0 in
  let m3_exp_dg = (mode == 3 && kind == 3 && dg == 1) ? 1 : 0 in
  let m3_exp_bad = (mode == 3 && kind == 3 && sp == 0 && nl == 0 && c != 92 && dg == 0) ? 1 : 0 in
  let m3_gen_ok = (mode == 3 && kind != 1 && kind != 3 && m3_exec == 0 && pr == 1 && sp == 0 && c != 92) ? 1 : 0 in
  let m3_bad = (mode == 3 && sp == 0 && m3_bs == 0 && m3_nl == 0 && m3_exec == 0 && m3_from_img == 0 && m3_exp_dg == 0 && m3_gen_ok == 0 && m3_exp_bad == 0) ? 1 : 0 in

  let m4_sp = (mode == 4 && sp == 1) ? 1 : 0 in
  let m4_nl = (mode == 4 && nl == 1) ? 1 : 0 in
  let m4_bs = (mode == 4 && c == 92) ? 1 : 0 in
  let m4_bad = (mode == 4 && sp == 0 && nl == 0 && c != 92 && pr == 0) ? 1 : 0 in

  let m5_nl = (mode == 5 && nl == 1) ? 1 : 0 in
  let m5_bs = (mode == 5 && c == 92) ? 1 : 0 in
  let m5_a = (mode == 5 && (c == 65 || c == 97)) ? 1 : 0 in
  let m5_bad = (mode == 5 && sp == 0 && nl == 0 && c != 92 && m5_a == 0) ? 1 : 0 in

  let m51_s = (mode == 51 && (c == 83 || c == 115)) ? 1 : 0 in
  let m51_bad = (mode == 51 && m51_s == 0) ? 1 : 0 in

  let m52_sp = (mode == 52 && sp == 1) ? 1 : 0 in
  let m52_bad = (mode == 52 && sp == 0) ? 1 : 0 in

  let m53_id = (mode == 53 && ids == 1) ? 1 : 0 in
  let m53_bad = (mode == 53 && sp == 0 && ids == 0) ? 1 : 0 in

  let m54_cont = (mode == 54 && idc == 1) ? 1 : 0 in
  let m54_sp = (mode == 54 && sp == 1) ? 1 : 0 in
  let m54_nl = (mode == 54 && nl == 1) ? 1 : 0 in
  let m54_bs = (mode == 54 && c == 92) ? 1 : 0 in
  let m54_end = (m54_sp == 1 || m54_nl == 1 || m54_bs == 1) ? 1 : 0 in
  let m54_dup = (m54_end == 1 && stage_is_dup(s, stg_c, stg_h) == 1) ? 1 : 0 in
  let m54_rec = (m54_end == 1 && m54_dup == 0 && stg_c < 4) ? 1 : 0 in
  let m54_bad = (mode == 54 && idc == 0 && m54_end == 0) ? 1 : 0 in

  let m55_nl = (mode == 55 && nl == 1) ? 1 : 0 in
  let m55_bad = (mode == 55 && sp == 0 && nl == 0) ? 1 : 0 in

  let m6_dg = (mode == 6 && dg == 1) ? 1 : 0 in
  let new_port = m6_dg == 1 ? (port * 10 + (c - 48)) : port in
  let m6_dg_ovf = (m6_dg == 1 && new_port > 65535) ? 1 : 0 in
  let m6_sl = (mode == 6 && c == 47) ? 1 : 0 in
  let m6_sp = (mode == 6 && sp == 1) ? 1 : 0 in
  let m6_nl = (mode == 6 && nl == 1) ? 1 : 0 in
  let m6_port_ok = (port >= 1 && port <= 65535) ? 1 : 0 in
  let m6_end_bad = ((m6_sl == 1 || m6_sp == 1 || m6_nl == 1) && m6_port_ok == 0) ? 1 : 0 in
  let m6_bad = (mode == 6 && dg == 0 && c != 47 && sp == 0 && nl == 0) ? 1 : 0 in

  let m61_al_ok = (mode == 61 && al == 1 && proto_len < 4) ? 1 : 0 in
  let m61_al_ovf = (mode == 61 && al == 1 && proto_len >= 4) ? 1 : 0 in
  let m61_sp = (mode == 61 && sp == 1) ? 1 : 0 in
  let m61_nl = (mode == 61 && nl == 1) ? 1 : 0 in
  let m61_end = (m61_sp == 1 || m61_nl == 1) ? 1 : 0 in
  let m61_end_ok = (m61_end == 1 && proto_ok(s, proto_len) == 1) ? 1 : 0 in
  let m61_end_bad = (m61_end == 1 && m61_end_ok == 0) ? 1 : 0 in
  let m61_bad = (mode == 61 && al == 0 && sp == 0 && nl == 0) ? 1 : 0 in

  let m62_nl = (mode == 62 && nl == 1) ? 1 : 0 in
  let m62_bad = (mode == 62 && sp == 0 && nl == 0) ? 1 : 0 in

  let m9_nl = (mode == 9 && nl == 1) ? 1 : 0 in
  let m9_bs = (mode == 9 && c == 92) ? 1 : 0 in
  let m9_bad = (mode == 9 && nl == 0 && c != 9 && c != 92 && pr == 0) ? 1 : 0 in

  let m10_q = (mode == 10 && c == 34) ? 1 : 0 in
  let m10_bad = (mode == 10 && sp == 0 && c != 34) ? 1 : 0 in
  let m11_esc_end = (mode == 11 && esc == 1 && pr == 1) ? 1 : 0 in
  let m11_esc_bad = (mode == 11 && esc == 1 && pr == 0) ? 1 : 0 in
  let m11_esc_start = (mode == 11 && esc == 0 && c == 92) ? 1 : 0 in
  let m11_q = (mode == 11 && esc == 0 && c == 34) ? 1 : 0 in
  let m11_ok = (mode == 11 && esc == 0 && c != 92 && c != 34 && pr == 1) ? 1 : 0 in
  let m11_bad = (mode == 11 && m11_esc_end == 0 && m11_esc_start == 0 && m11_q == 0 && m11_ok == 0) ? 1 : 0 in
  let m12_comma = (mode == 12 && c == 44) ? 1 : 0 in
  let m12_rb = (mode == 12 && c == 93) ? 1 : 0 in
  let m12_bad = (mode == 12 && sp == 0 && c != 44 && c != 93) ? 1 : 0 in
  let m13_q = (mode == 13 && c == 34) ? 1 : 0 in
  let m13_bad = (mode == 13 && sp == 0 && c != 34) ? 1 : 0 in
  let m14_nl = (mode == 14 && nl == 1) ? 1 : 0 in
  let m14_bad = (mode == 14 && sp == 0 && nl == 0) ? 1 : 0 in

  let m20_lf = (mode == 20 && c == 10) ? 1 : 0 in
  let m20_cr = (mode == 20 && c == 13) ? 1 : 0 in
  let m20_bad = (mode == 20 && c != 10 && c != 13) ? 1 : 0 in
  let m21_lf = (mode == 21 && c == 10) ? 1 : 0 in
  let m21_bad = (mode == 21 && c != 10) ? 1 : 0 in

  let s_kw0 = m0_al == 1 ? w(s, 310, to_up(c)) : s in
  let s_kwn = m2_al_ok == 1 ? w(s_kw0, 310 + kwlen, to_up(c)) : s_kw0 in
  let s_pr = m61_al_ok == 1 ? w(s_kwn, 330 + proto_len, to_lo(c)) : s_kwn in
  let s_st = m54_rec == 1 ? w(s_pr, 360 + stg_c, stg_h) : s_pr in

  let n_err =
    (m0_err == 1 || m1_bad == 1 || m9_bad == 1) ? 1 :
    (m2_al_ovf == 1 || m2_kw_bad == 1 || m2_bad == 1) ? 2 :
    m2_no_from == 1 ? 3 :
    (m3_nl == 1 || m3_bad == 1 || m4_bad == 1) ? 4 :
    (m3_exp_bad == 1 || m6_dg_ovf == 1 || m6_end_bad == 1 || m6_bad == 1 || m61_al_ovf == 1 || m61_end_bad == 1 || m61_bad == 1 || m62_bad == 1) ? 5 :
    (m5_bad == 1 || m51_bad == 1 || m52_bad == 1 || m53_bad == 1 || m54_bad == 1 || m55_bad == 1) ? 6 :
    (m10_bad == 1 || m11_esc_bad == 1 || m11_bad == 1 || m12_bad == 1 || m13_bad == 1 || m14_bad == 1) ? 7 :
    (m20_bad == 1 || m21_bad == 1) ? 8 :
    m54_dup == 1 ? 9 :
    err in

  let n_mode =
    m0_hash == 1 ? 1 :
    (m1_nl == 1 || m4_nl == 1 || m5_nl == 1 || m54_nl == 1 || m55_nl == 1 || m6_nl == 1 || (m61_end_ok == 1 && m61_nl == 1) || m62_nl == 1 || m9_nl == 1 || m14_nl == 1) ? 0 :
    m0_al == 1 ? 2 :
    m2_kw_ok == 1 ? 3 :
    (m3_bs == 1 || m4_bs == 1 || m5_bs == 1 || m54_bs == 1 || m9_bs == 1) ? 20 :
    m20_cr == 1 ? 21 :
    (m20_lf == 1 || m21_lf == 1) ? retmode :
    m3_exec == 1 ? 10 :
    m3_from_img == 1 ? 4 :
    m3_exp_dg == 1 ? 6 :
    m3_gen_ok == 1 ? 9 :
    m4_sp == 1 ? 5 :
    m5_a == 1 ? 51 :
    m51_s == 1 ? 52 :
    m52_sp == 1 ? 53 :
    m53_id == 1 ? 54 :
    m54_sp == 1 ? 55 :
    (m6_sl == 1 && m6_port_ok == 1) ? 61 :
    (m6_sp == 1 && m6_port_ok == 1) ? 62 :
    (m61_end_ok == 1 && m61_sp == 1) ? 62 :
    (m10_q == 1 || m13_q == 1) ? 11 :
    m11_q == 1 ? 12 :
    m12_comma == 1 ? 13 :
    m12_rb == 1 ? 14 :
    mode in

  let n_seen_from = m3_from_img == 1 ? 1 : seen_from in
  let n_kind = m2_kw_ok == 1 ? kk : kind in
  let n_kwlen = m0_al == 1 ? 1 : (m2_al_ok == 1 ? kwlen + 1 : kwlen) in
  let n_esc = m11_esc_end == 1 ? 0 : (m11_esc_start == 1 ? 1 : esc) in
  let n_port = m3_exp_dg == 1 ? (c - 48) : (m6_dg == 1 && m6_dg_ovf == 0 ? new_port : port) in
  let n_retmode =
    m3_bs == 1 ? 3 :
    (m4_bs == 1 || m5_bs == 1) ? 5 :
    m54_bs == 1 ? 55 :
    m9_bs == 1 ? 9 :
    retmode in
  let n_proto_len = m6_sl == 1 ? 0 : (m61_al_ok == 1 ? proto_len + 1 : proto_len) in
  let n_stg_h =
    m53_id == 1 ? h_step(5381, c) :
    m54_cont == 1 ? h_step(stg_h, c) :
    stg_h in
  let n_stg_c = m54_rec == 1 ? stg_c + 1 : stg_c in

  active == 1 ? set_st(s_st, n_mode, n_err, n_seen_from, n_kind, n_kwlen, n_esc, n_port, n_retmode, n_proto_len, n_stg_h, n_stg_c) : s;

fn validate(s:ints) -> ints =
  let s1 = set_st(s, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0) in
  let len = r(s1, 70) in
  let s2 = iterate(step_byte, 200, s1) in
  let mode = r(s2, 71) in
  let err = r(s2, 72) in
  let seen_from = r(s2, 73) in
  let port = r(s2, 77) in
  let proto_len = r(s2, 80) in
  let stg_h = r(s2, 81) in
  let stg_c = r(s2, 82) in
  let m54_ok = (mode == 54 && stage_is_dup(s2, stg_c, stg_h) == 0) ? 1 : 0 in
  let m6_ok = (mode == 6 && port >= 1 && port <= 65535) ? 1 : 0 in
  let m61_ok = (mode == 61 && proto_ok(s2, proto_len) == 1) ? 1 : 0 in
  let end_ok = (mode == 0 || mode == 1 || mode == 4 || mode == 5 || m54_ok == 1 || mode == 55 || m6_ok == 1 || m61_ok == 1 || mode == 62 || mode == 9 || mode == 14) ? 1 : 0 in
  let ok = (len > 0 && err == 0 && seen_from == 1 && end_ok == 1) ? 1 : 0 in
  w(s2, 78, ok);

fn run_case(s:ints, tid:int, expect:int) -> ints =
  let s1 = validate(s) in
  let got = r(s1, 78) in
  let pass = (got == expect) ? 1 : 0 in
  w(s1, tid, pass);

fn load_c0(s:ints) -> ints =
  let b0 = w(s, 100, 70) in
  let b1 = w(b0, 101, 82) in
  let b2 = w(b1, 102, 79) in
  let b3 = w(b2, 103, 77) in
  let b4 = w(b3, 104, 32) in
  let b5 = w(b4, 105, 97) in
  let b6 = w(b5, 106, 108) in
  let b7 = w(b6, 107, 112) in
  let b8 = w(b7, 108, 105) in
  let b9 = w(b8, 109, 110) in
  let b10 = w(b9, 110, 101) in
  let b11 = w(b10, 111, 58) in
  let b12 = w(b11, 112, 51) in
  let b13 = w(b12, 113, 46) in
  let b14 = w(b13, 114, 50) in
  let b15 = w(b14, 115, 48) in
  let b16 = w(b15, 116, 10) in
  w(b16, 70, 17);

fn load_c1(s:ints) -> ints =
  let b0 = w(s, 100, 65) in
  let b1 = w(b0, 101, 82) in
  let b2 = w(b1, 102, 71) in
  let b3 = w(b2, 103, 32) in
  let b4 = w(b3, 104, 66) in
  let b5 = w(b4, 105, 65) in
  let b6 = w(b5, 106, 83) in
  let b7 = w(b6, 107, 69) in
  let b8 = w(b7, 108, 61) in
  let b9 = w(b8, 109, 97) in
  let b10 = w(b9, 110, 108) in
  let b11 = w(b10, 111, 112) in
  let b12 = w(b11, 112, 105) in
  let b13 = w(b12, 113, 110) in
  let b14 = w(b13, 114, 101) in
  let b15 = w(b14, 115, 58) in
  let b16 = w(b15, 116, 51) in
  let b17 = w(b16, 117, 46) in
  let b18 = w(b17, 118, 50) in
  let b19 = w(b18, 119, 48) in
  let b20 = w(b19, 120, 10) in
  let b21 = w(b20, 121, 70) in
  let b22 = w(b21, 122, 82) in
  let b23 = w(b22, 123, 79) in
  let b24 = w(b23, 124, 77) in
  let b25 = w(b24, 125, 32) in
  let b26 = w(b25, 126, 36) in
  let b27 = w(b26, 127, 66) in
  let b28 = w(b27, 128, 65) in
  let b29 = w(b28, 129, 83) in
  let b30 = w(b29, 130, 69) in
  let b31 = w(b30, 131, 32) in
  let b32 = w(b31, 132, 65) in
  let b33 = w(b32, 133, 83) in
  let b34 = w(b33, 134, 32) in
  let b35 = w(b34, 135, 98) in
  let b36 = w(b35, 136, 117) in
  let b37 = w(b36, 137, 105) in
  let b38 = w(b37, 138, 108) in
  let b39 = w(b38, 139, 100) in
  let b40 = w(b39, 140, 101) in
  let b41 = w(b40, 141, 114) in
  let b42 = w(b41, 142, 10) in
  let b43 = w(b42, 143, 82) in
  let b44 = w(b43, 144, 85) in
  let b45 = w(b44, 145, 78) in
  let b46 = w(b45, 146, 32) in
  let b47 = w(b46, 147, 97) in
  let b48 = w(b47, 148, 112) in
  let b49 = w(b48, 149, 107) in
  let b50 = w(b49, 150, 32) in
  let b51 = w(b50, 151, 97) in
  let b52 = w(b51, 152, 100) in
  let b53 = w(b52, 153, 100) in
  let b54 = w(b53, 154, 32) in
  let b55 = w(b54, 155, 99) in
  let b56 = w(b55, 156, 117) in
  let b57 = w(b56, 157, 114) in
  let b58 = w(b57, 158, 108) in
  let b59 = w(b58, 159, 10) in
  w(b59, 70, 60);

fn load_c2(s:ints) -> ints =
  let b0 = w(s, 100, 70) in
  let b1 = w(b0, 101, 82) in
  let b2 = w(b1, 102, 79) in
  let b3 = w(b2, 103, 77) in
  let b4 = w(b3, 104, 32) in
  let b5 = w(b4, 105, 100) in
  let b6 = w(b5, 106, 101) in
  let b7 = w(b6, 107, 98) in
  let b8 = w(b7, 108, 105) in
  let b9 = w(b8, 109, 97) in
  let b10 = w(b9, 110, 110) in
  let b11 = w(b10, 111, 58) in
  let b12 = w(b11, 112, 49) in
  let b13 = w(b12, 113, 50) in
  let b14 = w(b13, 114, 13) in
  let b15 = w(b14, 115, 10) in
  let b16 = w(b15, 116, 69) in
  let b17 = w(b16, 117, 88) in
  let b18 = w(b17, 118, 80) in
  let b19 = w(b18, 119, 79) in
  let b20 = w(b19, 120, 83) in
  let b21 = w(b20, 121, 69) in
  let b22 = w(b21, 122, 32) in
  let b23 = w(b22, 123, 56) in
  let b24 = w(b23, 124, 48) in
  let b25 = w(b24, 125, 56) in
  let b26 = w(b25, 126, 48) in
  let b27 = w(b26, 127, 47) in
  let b28 = w(b27, 128, 116) in
  let b29 = w(b28, 129, 99) in
  let b30 = w(b29, 130, 112) in
  let b31 = w(b30, 131, 13) in
  let b32 = w(b31, 132, 10) in
  let b33 = w(b32, 133, 67) in
  let b34 = w(b33, 134, 77) in
  let b35 = w(b34, 135, 68) in
  let b36 = w(b35, 136, 32) in
  let b37 = w(b36, 137, 91) in
  let b38 = w(b37, 138, 34) in
  let b39 = w(b38, 139, 47) in
  let b40 = w(b39, 140, 97) in
  let b41 = w(b40, 141, 112) in
  let b42 = w(b41, 142, 112) in
  let b43 = w(b42, 143, 34) in
  let b44 = w(b43, 144, 44) in
  let b45 = w(b44, 145, 32) in
  let b46 = w(b45, 146, 34) in
  let b47 = w(b46, 147, 45) in
  let b48 = w(b47, 148, 45) in
  let b49 = w(b48, 149, 112) in
  let b50 = w(b49, 150, 111) in
  let b51 = w(b50, 151, 114) in
  let b52 = w(b51, 152, 116) in
  let b53 = w(b52, 153, 61) in
  let b54 = w(b53, 154, 56) in
  let b55 = w(b54, 155, 48) in
  let b56 = w(b55, 156, 56) in
  let b57 = w(b56, 157, 48) in
  let b58 = w(b57, 158, 34) in
  let b59 = w(b58, 159, 93) in
  let b60 = w(b59, 160, 13) in
  let b61 = w(b60, 161, 10) in
  w(b61, 70, 62);

fn load_c3(s:ints) -> ints =
  let b0 = w(s, 100, 70) in
  let b1 = w(b0, 101, 82) in
  let b2 = w(b1, 102, 79) in
  let b3 = w(b2, 103, 77) in
  let b4 = w(b3, 104, 32) in
  let b5 = w(b4, 105, 115) in
  let b6 = w(b5, 106, 99) in
  let b7 = w(b6, 107, 114) in
  let b8 = w(b7, 108, 97) in
  let b9 = w(b8, 109, 116) in
  let b10 = w(b9, 110, 99) in
  let b11 = w(b10, 111, 104) in
  let b12 = w(b11, 112, 10) in
  let b13 = w(b12, 113, 67) in
  let b14 = w(b13, 114, 79) in
  let b15 = w(b14, 115, 80) in
  let b16 = w(b15, 116, 89) in
  let b17 = w(b16, 117, 32) in
  let b18 = w(b17, 118, 97) in
  let b19 = w(b18, 119, 112) in
  let b20 = w(b19, 120, 112) in
  let b21 = w(b20, 121, 32) in
  let b22 = w(b21, 122, 47) in
  let b23 = w(b22, 123, 97) in
  let b24 = w(b23, 124, 112) in
  let b25 = w(b24, 125, 112) in
  let b26 = w(b25, 126, 10) in
  let b27 = w(b26, 127, 69) in
  let b28 = w(b27, 128, 78) in
  let b29 = w(b28, 129, 84) in
  let b30 = w(b29, 130, 82) in
  let b31 = w(b30, 131, 89) in
  let b32 = w(b31, 132, 80) in
  let b33 = w(b32, 133, 79) in
  let b34 = w(b33, 134, 73) in
  let b35 = w(b34, 135, 78) in
  let b36 = w(b35, 136, 84) in
  let b37 = w(b36, 137, 32) in
  let b38 = w(b37, 138, 91) in
  let b39 = w(b38, 139, 34) in
  let b40 = w(b39, 140, 47) in
  let b41 = w(b40, 141, 97) in
  let b42 = w(b41, 142, 112) in
  let b43 = w(b42, 143, 112) in
  let b44 = w(b43, 144, 34) in
  let b45 = w(b44, 145, 93) in
  let b46 = w(b45, 146, 10) in
  w(b46, 70, 47);

fn load_c4(s:ints) -> ints =
  let b0 = w(s, 100, 70) in
  let b1 = w(b0, 101, 82) in
  let b2 = w(b1, 102, 79) in
  let b3 = w(b2, 103, 77) in
  let b4 = w(b3, 104, 32) in
  let b5 = w(b4, 105, 117) in
  let b6 = w(b5, 106, 98) in
  let b7 = w(b6, 107, 117) in
  let b8 = w(b7, 108, 110) in
  let b9 = w(b8, 109, 116) in
  let b10 = w(b9, 110, 117) in
  let b11 = w(b10, 111, 58) in
  let b12 = w(b11, 112, 50) in
  let b13 = w(b12, 113, 52) in
  let b14 = w(b13, 114, 46) in
  let b15 = w(b14, 115, 48) in
  let b16 = w(b15, 116, 52) in
  let b17 = w(b16, 117, 32) in
  let b18 = w(b17, 118, 65) in
  let b19 = w(b18, 119, 83) in
  let b20 = w(b19, 120, 32) in
  let b21 = w(b20, 121, 115) in
  let b22 = w(b21, 122, 49) in
  let b23 = w(b22, 123, 10) in
  let b24 = w(b23, 124, 82) in
  let b25 = w(b24, 125, 85) in
  let b26 = w(b25, 126, 78) in
  let b27 = w(b26, 127, 32) in
  let b28 = w(b27, 128, 101) in
  let b29 = w(b28, 129, 99) in
  let b30 = w(b29, 130, 104) in
  let b31 = w(b30, 131, 111) in
  let b32 = w(b31, 132, 32) in
  let b33 = w(b32, 133, 111) in
  let b34 = w(b33, 134, 107) in
  let b35 = w(b34, 135, 10) in
  let b36 = w(b35, 136, 70) in
  let b37 = w(b36, 137, 82) in
  let b38 = w(b37, 138, 79) in
  let b39 = w(b38, 139, 77) in
  let b40 = w(b39, 140, 32) in
  let b41 = w(b40, 141, 97) in
  let b42 = w(b41, 142, 108) in
  let b43 = w(b42, 143, 112) in
  let b44 = w(b43, 144, 105) in
  let b45 = w(b44, 145, 110) in
  let b46 = w(b45, 146, 101) in
  let b47 = w(b46, 147, 58) in
  let b48 = w(b47, 148, 51) in
  let b49 = w(b48, 149, 46) in
  let b50 = w(b49, 150, 50) in
  let b51 = w(b50, 151, 48) in
  let b52 = w(b51, 152, 32) in
  let b53 = w(b52, 153, 65) in
  let b54 = w(b53, 154, 83) in
  let b55 = w(b54, 155, 32) in
  let b56 = w(b55, 156, 115) in
  let b57 = w(b56, 157, 50) in
  let b58 = w(b57, 158, 10) in
  let b59 = w(b58, 159, 67) in
  let b60 = w(b59, 160, 79) in
  let b61 = w(b60, 161, 80) in
  let b62 = w(b61, 162, 89) in
  let b63 = w(b62, 163, 32) in
  let b64 = w(b63, 164, 45) in
  let b65 = w(b64, 165, 45) in
  let b66 = w(b65, 166, 102) in
  let b67 = w(b66, 167, 114) in
  let b68 = w(b67, 168, 111) in
  let b69 = w(b68, 169, 109) in
  let b70 = w(b69, 170, 61) in
  let b71 = w(b70, 171, 115) in
  let b72 = w(b71, 172, 49) in
  let b73 = w(b72, 173, 32) in
  let b74 = w(b73, 174, 47) in
  let b75 = w(b74, 175, 97) in
  let b76 = w(b75, 176, 32) in
  let b77 = w(b76, 177, 47) in
  let b78 = w(b77, 178, 97) in
  let b79 = w(b78, 179, 10) in
  w(b79, 70, 80);

fn load_c5(s:ints) -> ints =
  let b0 = w(s, 100, 102) in
  let b1 = w(b0, 101, 114) in
  let b2 = w(b1, 102, 111) in
  let b3 = w(b2, 103, 109) in
  let b4 = w(b3, 104, 32) in
  let b5 = w(b4, 105, 97) in
  let b6 = w(b5, 106, 108) in
  let b7 = w(b6, 107, 112) in
  let b8 = w(b7, 108, 105) in
  let b9 = w(b8, 109, 110) in
  let b10 = w(b9, 110, 101) in
  let b11 = w(b10, 111, 58) in
  let b12 = w(b11, 112, 51) in
  let b13 = w(b12, 113, 46) in
  let b14 = w(b13, 114, 50) in
  let b15 = w(b14, 115, 48) in
  let b16 = w(b15, 116, 10) in
  let b17 = w(b16, 117, 101) in
  let b18 = w(b17, 118, 120) in
  let b19 = w(b18, 119, 112) in
  let b20 = w(b19, 120, 111) in
  let b21 = w(b20, 121, 115) in
  let b22 = w(b21, 122, 101) in
  let b23 = w(b22, 123, 32) in
  let b24 = w(b23, 124, 52) in
  let b25 = w(b24, 125, 52) in
  let b26 = w(b25, 126, 51) in
  let b27 = w(b26, 127, 47) in
  let b28 = w(b27, 128, 85) in
  let b29 = w(b28, 129, 68) in
  let b30 = w(b29, 130, 80) in
  let b31 = w(b30, 131, 10) in
  w(b31, 70, 32);

fn load_c6(s:ints) -> ints =
  let b0 = w(s, 100, 70) in
  let b1 = w(b0, 101, 82) in
  let b2 = w(b1, 102, 79) in
  let b3 = w(b2, 103, 77) in
  let b4 = w(b3, 104, 32) in
  let b5 = w(b4, 105, 97) in
  let b6 = w(b5, 106, 108) in
  let b7 = w(b6, 107, 112) in
  let b8 = w(b7, 108, 105) in
  let b9 = w(b8, 109, 110) in
  let b10 = w(b9, 110, 101) in
  let b11 = w(b10, 111, 58) in
  let b12 = w(b11, 112, 51) in
  let b13 = w(b12, 113, 46) in
  let b14 = w(b13, 114, 50) in
  let b15 = w(b14, 115, 48) in
  let b16 = w(b15, 116, 10) in
  let b17 = w(b16, 117, 69) in
  let b18 = w(b17, 118, 88) in
  let b19 = w(b18, 119, 80) in
  let b20 = w(b19, 120, 79) in
  let b21 = w(b20, 121, 83) in
  let b22 = w(b21, 122, 69) in
  let b23 = w(b22, 123, 32) in
  let b24 = w(b23, 124, 49) in
  let b25 = w(b24, 125, 10) in
  let b26 = w(b25, 126, 69) in
  let b27 = w(b26, 127, 88) in
  let b28 = w(b27, 128, 80) in
  let b29 = w(b28, 129, 79) in
  let b30 = w(b29, 130, 83) in
  let b31 = w(b30, 131, 69) in
  let b32 = w(b31, 132, 32) in
  let b33 = w(b32, 133, 54) in
  let b34 = w(b33, 134, 53) in
  let b35 = w(b34, 135, 53) in
  let b36 = w(b35, 136, 51) in
  let b37 = w(b36, 137, 53) in
  let b38 = w(b37, 138, 10) in
  w(b38, 70, 39);

fn load_c7(s:ints) -> ints =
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
  let b10 = w(b9, 110, 108) in
  let b11 = w(b10, 111, 105) in
  let b12 = w(b11, 112, 110) in
  let b13 = w(b12, 113, 101) in
  let b14 = w(b13, 114, 10) in
  let b15 = w(b14, 115, 70) in
  let b16 = w(b15, 116, 82) in
  let b17 = w(b16, 117, 79) in
  let b18 = w(b17, 118, 77) in
  let b19 = w(b18, 119, 32) in
  let b20 = w(b19, 120, 97) in
  let b21 = w(b20, 121, 108) in
  let b22 = w(b21, 122, 112) in
  let b23 = w(b22, 123, 105) in
  let b24 = w(b23, 124, 110) in
  let b25 = w(b24, 125, 101) in
  let b26 = w(b25, 126, 58) in
  let b27 = w(b26, 127, 51) in
  let b28 = w(b27, 128, 46) in
  let b29 = w(b28, 129, 50) in
  let b30 = w(b29, 130, 48) in
  let b31 = w(b30, 131, 10) in
  let b32 = w(b31, 132, 82) in
  let b33 = w(b32, 133, 85) in
  let b34 = w(b33, 134, 78) in
  let b35 = w(b34, 135, 32) in
  let b36 = w(b35, 136, 101) in
  let b37 = w(b36, 137, 99) in
  let b38 = w(b37, 138, 104) in
  let b39 = w(b38, 139, 111) in
  let b40 = w(b39, 140, 32) in
  let b41 = w(b40, 141, 97) in
  let b42 = w(b41, 142, 32) in
  let b43 = w(b42, 143, 92) in
  let b44 = w(b43, 144, 10) in
  let b45 = w(b44, 145, 32) in
  let b46 = w(b45, 146, 32) in
  let b47 = w(b46, 147, 38) in
  let b48 = w(b47, 148, 38) in
  let b49 = w(b48, 149, 32) in
  let b50 = w(b49, 150, 101) in
  let b51 = w(b50, 151, 99) in
  let b52 = w(b51, 152, 104) in
  let b53 = w(b52, 153, 111) in
  let b54 = w(b53, 154, 32) in
  let b55 = w(b54, 155, 98) in
  let b56 = w(b55, 156, 10) in
  w(b56, 70, 57);

fn load_c8(s:ints) -> ints =
  let b0 = w(s, 100, 70) in
  let b1 = w(b0, 101, 82) in
  let b2 = w(b1, 102, 79) in
  let b3 = w(b2, 103, 77) in
  let b4 = w(b3, 104, 32) in
  let b5 = w(b4, 105, 97) in
  let b6 = w(b5, 106, 108) in
  let b7 = w(b6, 107, 112) in
  let b8 = w(b7, 108, 105) in
  let b9 = w(b8, 109, 110) in
  let b10 = w(b9, 110, 101) in
  let b11 = w(b10, 111, 58) in
  let b12 = w(b11, 112, 51) in
  let b13 = w(b12, 113, 46) in
  let b14 = w(b13, 114, 50) in
  let b15 = w(b14, 115, 48) in
  let b16 = w(b15, 116, 10) in
  let b17 = w(b16, 117, 67) in
  let b18 = w(b17, 118, 77) in
  let b19 = w(b18, 119, 68) in
  let b20 = w(b19, 120, 32) in
  let b21 = w(b20, 121, 91) in
  let b22 = w(b21, 122, 34) in
  let b23 = w(b22, 123, 101) in
  let b24 = w(b23, 124, 99) in
  let b25 = w(b24, 125, 104) in
  let b26 = w(b25, 126, 111) in
  let b27 = w(b26, 127, 34) in
  let b28 = w(b27, 128, 44) in
  let b29 = w(b28, 129, 32) in
  let b30 = w(b29, 130, 34) in
  let b31 = w(b30, 131, 104) in
  let b32 = w(b31, 132, 105) in
  let b33 = w(b32, 133, 92) in
  let b34 = w(b33, 134, 34) in
  let b35 = w(b34, 135, 116) in
  let b36 = w(b35, 136, 104) in
  let b37 = w(b36, 137, 101) in
  let b38 = w(b37, 138, 114) in
  let b39 = w(b38, 139, 101) in
  let b40 = w(b39, 140, 92) in
  let b41 = w(b40, 141, 92) in
  let b42 = w(b41, 142, 111) in
  let b43 = w(b42, 143, 107) in
  let b44 = w(b43, 144, 34) in
  let b45 = w(b44, 145, 93) in
  let b46 = w(b45, 146, 10) in
  w(b46, 70, 47);

fn load_c9(s:ints) -> ints =
  let b0 = w(s, 100, 70) in
  let b1 = w(b0, 101, 82) in
  let b2 = w(b1, 102, 79) in
  let b3 = w(b2, 103, 77) in
  let b4 = w(b3, 104, 32) in
  let b5 = w(b4, 105, 97) in
  let b6 = w(b5, 106, 108) in
  let b7 = w(b6, 107, 112) in
  let b8 = w(b7, 108, 105) in
  let b9 = w(b8, 109, 110) in
  let b10 = w(b9, 110, 101) in
  let b11 = w(b10, 111, 58) in
  let b12 = w(b11, 112, 51) in
  let b13 = w(b12, 113, 46) in
  let b14 = w(b13, 114, 50) in
  let b15 = w(b14, 115, 48) in
  let b16 = w(b15, 116, 10) in
  let b17 = w(b16, 117, 69) in
  let b18 = w(b17, 118, 78) in
  let b19 = w(b18, 119, 86) in
  let b20 = w(b19, 120, 32) in
  let b21 = w(b20, 121, 65) in
  let b22 = w(b21, 122, 61) in
  let b23 = w(b22, 123, 49) in
  let b24 = w(b23, 124, 10) in
  let b25 = w(b24, 125, 76) in
  let b26 = w(b25, 126, 65) in
  let b27 = w(b26, 127, 66) in
  let b28 = w(b27, 128, 69) in
  let b29 = w(b28, 129, 76) in
  let b30 = w(b29, 130, 32) in
  let b31 = w(b30, 131, 111) in
  let b32 = w(b31, 132, 114) in
  let b33 = w(b32, 133, 103) in
  let b34 = w(b33, 134, 61) in
  let b35 = w(b34, 135, 103) in
  let b36 = w(b35, 136, 115) in
  let b37 = w(b36, 137, 10) in
  let b38 = w(b37, 138, 87) in
  let b39 = w(b38, 139, 79) in
  let b40 = w(b39, 140, 82) in
  let b41 = w(b40, 141, 75) in
  let b42 = w(b41, 142, 68) in
  let b43 = w(b42, 143, 73) in
  let b44 = w(b43, 144, 82) in
  let b45 = w(b44, 145, 32) in
  let b46 = w(b45, 146, 47) in
  let b47 = w(b46, 147, 119) in
  let b48 = w(b47, 148, 10) in
  let b49 = w(b48, 149, 85) in
  let b50 = w(b49, 150, 83) in
  let b51 = w(b50, 151, 69) in
  let b52 = w(b51, 152, 82) in
  let b53 = w(b52, 153, 32) in
  let b54 = w(b53, 154, 49) in
  let b55 = w(b54, 155, 48) in
  let b56 = w(b55, 156, 48) in
  let b57 = w(b56, 157, 48) in
  let b58 = w(b57, 158, 10) in
  let b59 = w(b58, 159, 86) in
  let b60 = w(b59, 160, 79) in
  let b61 = w(b60, 161, 76) in
  let b62 = w(b61, 162, 85) in
  let b63 = w(b62, 163, 77) in
  let b64 = w(b63, 164, 69) in
  let b65 = w(b64, 165, 32) in
  let b66 = w(b65, 166, 47) in
  let b67 = w(b66, 167, 118) in
  let b68 = w(b67, 168, 10) in
  let b69 = w(b68, 169, 83) in
  let b70 = w(b69, 170, 84) in
  let b71 = w(b70, 171, 79) in
  let b72 = w(b71, 172, 80) in
  let b73 = w(b72, 173, 83) in
  let b74 = w(b73, 174, 73) in
  let b75 = w(b74, 175, 71) in
  let b76 = w(b75, 176, 78) in
  let b77 = w(b76, 177, 65) in
  let b78 = w(b77, 178, 76) in
  let b79 = w(b78, 179, 32) in
  let b80 = w(b79, 180, 83) in
  let b81 = w(b80, 181, 73) in
  let b82 = w(b81, 182, 71) in
  let b83 = w(b82, 183, 84) in
  let b84 = w(b83, 184, 69) in
  let b85 = w(b84, 185, 82) in
  let b86 = w(b85, 186, 77) in
  let b87 = w(b86, 187, 10) in
  let b88 = w(b87, 188, 83) in
  let b89 = w(b88, 189, 72) in
  let b90 = w(b89, 190, 69) in
  let b91 = w(b90, 191, 76) in
  let b92 = w(b91, 192, 76) in
  let b93 = w(b92, 193, 32) in
  let b94 = w(b93, 194, 91) in
  let b95 = w(b94, 195, 34) in
  let b96 = w(b95, 196, 47) in
  let b97 = w(b96, 197, 98) in
  let b98 = w(b97, 198, 105) in
  let b99 = w(b98, 199, 110) in
  let b100 = w(b99, 200, 47) in
  let b101 = w(b100, 201, 115) in
  let b102 = w(b101, 202, 104) in
  let b103 = w(b102, 203, 34) in
  let b104 = w(b103, 204, 93) in
  let b105 = w(b104, 205, 10) in
  w(b105, 70, 106);

fn load_c10(s:ints) -> ints =
  let b0 = w(s, 100, 70) in
  let b1 = w(b0, 101, 82) in
  let b2 = w(b1, 102, 79) in
  let b3 = w(b2, 103, 77) in
  let b4 = w(b3, 104, 32) in
  let b5 = w(b4, 105, 97) in
  let b6 = w(b5, 106, 108) in
  let b7 = w(b6, 107, 112) in
  let b8 = w(b7, 108, 105) in
  let b9 = w(b8, 109, 110) in
  let b10 = w(b9, 110, 101) in
  let b11 = w(b10, 111, 58) in
  let b12 = w(b11, 112, 51) in
  let b13 = w(b12, 113, 46) in
  let b14 = w(b13, 114, 50) in
  let b15 = w(b14, 115, 48) in
  let b16 = w(b15, 116, 10) in
  let b17 = w(b16, 117, 65) in
  let b18 = w(b17, 118, 68) in
  let b19 = w(b18, 119, 68) in
  let b20 = w(b19, 120, 32) in
  let b21 = w(b20, 121, 97) in
  let b22 = w(b21, 122, 32) in
  let b23 = w(b22, 123, 98) in
  let b24 = w(b23, 124, 10) in
  let b25 = w(b24, 125, 72) in
  let b26 = w(b25, 126, 69) in
  let b27 = w(b26, 127, 65) in
  let b28 = w(b27, 128, 76) in
  let b29 = w(b28, 129, 84) in
  let b30 = w(b29, 130, 72) in
  let b31 = w(b30, 131, 67) in
  let b32 = w(b31, 132, 72) in
  let b33 = w(b32, 133, 69) in
  let b34 = w(b33, 134, 67) in
  let b35 = w(b34, 135, 75) in
  let b36 = w(b35, 136, 32) in
  let b37 = w(b36, 137, 67) in
  let b38 = w(b37, 138, 77) in
  let b39 = w(b38, 139, 68) in
  let b40 = w(b39, 140, 32) in
  let b41 = w(b40, 141, 116) in
  let b42 = w(b41, 142, 114) in
  let b43 = w(b42, 143, 117) in
  let b44 = w(b43, 144, 101) in
  let b45 = w(b44, 145, 10) in
  let b46 = w(b45, 146, 79) in
  let b47 = w(b46, 147, 78) in
  let b48 = w(b47, 148, 66) in
  let b49 = w(b48, 149, 85) in
  let b50 = w(b49, 150, 73) in
  let b51 = w(b50, 151, 76) in
  let b52 = w(b51, 152, 68) in
  let b53 = w(b52, 153, 32) in
  let b54 = w(b53, 154, 82) in
  let b55 = w(b54, 155, 85) in
  let b56 = w(b55, 156, 78) in
  let b57 = w(b56, 157, 32) in
  let b58 = w(b57, 158, 101) in
  let b59 = w(b58, 159, 99) in
  let b60 = w(b59, 160, 104) in
  let b61 = w(b60, 161, 111) in
  let b62 = w(b61, 162, 32) in
  let b63 = w(b62, 163, 120) in
  let b64 = w(b63, 164, 10) in
  w(b64, 70, 65);

fn load_c11(s:ints) -> ints =
  let b0 = w(s, 100, 70) in
  let b1 = w(b0, 101, 82) in
  let b2 = w(b1, 102, 79) in
  let b3 = w(b2, 103, 77) in
  let b4 = w(b3, 104, 32) in
  let b5 = w(b4, 105, 97) in
  let b6 = w(b5, 106, 108) in
  let b7 = w(b6, 107, 112) in
  let b8 = w(b7, 108, 105) in
  let b9 = w(b8, 109, 110) in
  let b10 = w(b9, 110, 101) in
  let b11 = w(b10, 111, 58) in
  let b12 = w(b11, 112, 51) in
  let b13 = w(b12, 113, 46) in
  let b14 = w(b13, 114, 50) in
  let b15 = w(b14, 115, 48) in
  let b16 = w(b15, 116, 10) in
  let b17 = w(b16, 117, 82) in
  let b18 = w(b17, 118, 85) in
  let b19 = w(b18, 119, 78) in
  let b20 = w(b19, 120, 32) in
  let b21 = w(b20, 121, 91) in
  let b22 = w(b21, 122, 34) in
  let b23 = w(b22, 123, 115) in
  let b24 = w(b23, 124, 104) in
  let b25 = w(b24, 125, 34) in
  let b26 = w(b25, 126, 44) in
  let b27 = w(b26, 127, 32) in
  let b28 = w(b27, 128, 34) in
  let b29 = w(b28, 129, 45) in
  let b30 = w(b29, 130, 99) in
  let b31 = w(b30, 131, 34) in
  let b32 = w(b31, 132, 44) in
  let b33 = w(b32, 133, 32) in
  let b34 = w(b33, 134, 34) in
  let b35 = w(b34, 135, 101) in
  let b36 = w(b35, 136, 99) in
  let b37 = w(b36, 137, 104) in
  let b38 = w(b37, 138, 111) in
  let b39 = w(b38, 139, 32) in
  let b40 = w(b39, 140, 111) in
  let b41 = w(b40, 141, 107) in
  let b42 = w(b41, 142, 34) in
  let b43 = w(b42, 143, 93) in
  w(b43, 70, 44);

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
  w(b14, 70, 15);

fn load_c15(s:ints) -> ints =
  let b0 = w(s, 100, 65) in
  let b1 = w(b0, 101, 82) in
  let b2 = w(b1, 102, 71) in
  let b3 = w(b2, 103, 32) in
  let b4 = w(b3, 104, 86) in
  let b5 = w(b4, 105, 69) in
  let b6 = w(b5, 106, 82) in
  let b7 = w(b6, 107, 83) in
  let b8 = w(b7, 108, 73) in
  let b9 = w(b8, 109, 79) in
  let b10 = w(b9, 110, 78) in
  let b11 = w(b10, 111, 61) in
  let b12 = w(b11, 112, 49) in
  let b13 = w(b12, 113, 46) in
  let b14 = w(b13, 114, 48) in
  let b15 = w(b14, 115, 10) in
  w(b15, 70, 16);

fn load_c16(s:ints) -> ints =
  let b0 = w(s, 100, 82) in
  let b1 = w(b0, 101, 85) in
  let b2 = w(b1, 102, 78) in
  let b3 = w(b2, 103, 32) in
  let b4 = w(b3, 104, 101) in
  let b5 = w(b4, 105, 99) in
  let b6 = w(b5, 106, 104) in
  let b7 = w(b6, 107, 111) in
  let b8 = w(b7, 108, 32) in
  let b9 = w(b8, 109, 110) in
  let b10 = w(b9, 110, 111) in
  let b11 = w(b10, 111, 45) in
  let b12 = w(b11, 112, 102) in
  let b13 = w(b12, 113, 114) in
  let b14 = w(b13, 114, 111) in
  let b15 = w(b14, 115, 109) in
  let b16 = w(b15, 116, 10) in
  w(b16, 70, 17);

fn load_c17(s:ints) -> ints =
  let b0 = w(s, 100, 70) in
  let b1 = w(b0, 101, 82) in
  let b2 = w(b1, 102, 79) in
  let b3 = w(b2, 103, 77) in
  let b4 = w(b3, 104, 32) in
  let b5 = w(b4, 105, 97) in
  let b6 = w(b5, 106, 108) in
  let b7 = w(b6, 107, 112) in
  let b8 = w(b7, 108, 105) in
  let b9 = w(b8, 109, 110) in
  let b10 = w(b9, 110, 101) in
  let b11 = w(b10, 111, 58) in
  let b12 = w(b11, 112, 51) in
  let b13 = w(b12, 113, 46) in
  let b14 = w(b13, 114, 50) in
  let b15 = w(b14, 115, 48) in
  let b16 = w(b15, 116, 10) in
  let b17 = w(b16, 117, 70) in
  let b18 = w(b17, 118, 79) in
  let b19 = w(b18, 119, 79) in
  let b20 = w(b19, 120, 66) in
  let b21 = w(b20, 121, 65) in
  let b22 = w(b21, 122, 82) in
  let b23 = w(b22, 123, 32) in
  let b24 = w(b23, 124, 120) in
  let b25 = w(b24, 125, 10) in
  w(b25, 70, 26);

fn load_c18(s:ints) -> ints =
  let b0 = w(s, 100, 70) in
  let b1 = w(b0, 101, 82) in
  let b2 = w(b1, 102, 79) in
  let b3 = w(b2, 103, 77) in
  let b4 = w(b3, 104, 10) in
  w(b4, 70, 5);

fn load_c19(s:ints) -> ints =
  let b0 = w(s, 100, 70) in
  let b1 = w(b0, 101, 82) in
  let b2 = w(b1, 102, 79) in
  let b3 = w(b2, 103, 77) in
  let b4 = w(b3, 104, 32) in
  let b5 = w(b4, 105, 32) in
  let b6 = w(b5, 106, 32) in
  let b7 = w(b6, 107, 10) in
  w(b7, 70, 8);

fn load_c20(s:ints) -> ints =
  let b0 = w(s, 100, 70) in
  let b1 = w(b0, 101, 82) in
  let b2 = w(b1, 102, 79) in
  let b3 = w(b2, 103, 77) in
  let b4 = w(b3, 104, 32) in
  let b5 = w(b4, 105, 97) in
  let b6 = w(b5, 106, 108) in
  let b7 = w(b6, 107, 112) in
  let b8 = w(b7, 108, 105) in
  let b9 = w(b8, 109, 110) in
  let b10 = w(b9, 110, 101) in
  let b11 = w(b10, 111, 58) in
  let b12 = w(b11, 112, 51) in
  let b13 = w(b12, 113, 46) in
  let b14 = w(b13, 114, 50) in
  let b15 = w(b14, 115, 48) in
  let b16 = w(b15, 116, 10) in
  let b17 = w(b16, 117, 82) in
  let b18 = w(b17, 118, 85) in
  let b19 = w(b18, 119, 78) in
  let b20 = w(b19, 120, 32) in
  let b21 = w(b20, 121, 32) in
  let b22 = w(b21, 122, 32) in
  let b23 = w(b22, 123, 10) in
  w(b23, 70, 24);

fn load_c21(s:ints) -> ints =
  let b0 = w(s, 100, 70) in
  let b1 = w(b0, 101, 82) in
  let b2 = w(b1, 102, 79) in
  let b3 = w(b2, 103, 77) in
  let b4 = w(b3, 104, 32) in
  let b5 = w(b4, 105, 97) in
  let b6 = w(b5, 106, 108) in
  let b7 = w(b6, 107, 112) in
  let b8 = w(b7, 108, 105) in
  let b9 = w(b8, 109, 110) in
  let b10 = w(b9, 110, 101) in
  let b11 = w(b10, 111, 58) in
  let b12 = w(b11, 112, 51) in
  let b13 = w(b12, 113, 46) in
  let b14 = w(b13, 114, 50) in
  let b15 = w(b14, 115, 48) in
  let b16 = w(b15, 116, 10) in
  let b17 = w(b16, 117, 69) in
  let b18 = w(b17, 118, 88) in
  let b19 = w(b18, 119, 80) in
  let b20 = w(b19, 120, 79) in
  let b21 = w(b20, 121, 83) in
  let b22 = w(b21, 122, 69) in
  let b23 = w(b22, 123, 32) in
  let b24 = w(b23, 124, 48) in
  let b25 = w(b24, 125, 10) in
  w(b25, 70, 26);

fn load_c22(s:ints) -> ints =
  let b0 = w(s, 100, 70) in
  let b1 = w(b0, 101, 82) in
  let b2 = w(b1, 102, 79) in
  let b3 = w(b2, 103, 77) in
  let b4 = w(b3, 104, 32) in
  let b5 = w(b4, 105, 97) in
  let b6 = w(b5, 106, 108) in
  let b7 = w(b6, 107, 112) in
  let b8 = w(b7, 108, 105) in
  let b9 = w(b8, 109, 110) in
  let b10 = w(b9, 110, 101) in
  let b11 = w(b10, 111, 58) in
  let b12 = w(b11, 112, 51) in
  let b13 = w(b12, 113, 46) in
  let b14 = w(b13, 114, 50) in
  let b15 = w(b14, 115, 48) in
  let b16 = w(b15, 116, 10) in
  let b17 = w(b16, 117, 69) in
  let b18 = w(b17, 118, 88) in
  let b19 = w(b18, 119, 80) in
  let b20 = w(b19, 120, 79) in
  let b21 = w(b20, 121, 83) in
  let b22 = w(b21, 122, 69) in
  let b23 = w(b22, 123, 32) in
  let b24 = w(b23, 124, 54) in
  let b25 = w(b24, 125, 53) in
  let b26 = w(b25, 126, 53) in
  let b27 = w(b26, 127, 51) in
  let b28 = w(b27, 128, 54) in
  let b29 = w(b28, 129, 10) in
  w(b29, 70, 30);

fn load_c23(s:ints) -> ints =
  let b0 = w(s, 100, 70) in
  let b1 = w(b0, 101, 82) in
  let b2 = w(b1, 102, 79) in
  let b3 = w(b2, 103, 77) in
  let b4 = w(b3, 104, 32) in
  let b5 = w(b4, 105, 97) in
  let b6 = w(b5, 106, 108) in
  let b7 = w(b6, 107, 112) in
  let b8 = w(b7, 108, 105) in
  let b9 = w(b8, 109, 110) in
  let b10 = w(b9, 110, 101) in
  let b11 = w(b10, 111, 58) in
  let b12 = w(b11, 112, 51) in
  let b13 = w(b12, 113, 46) in
  let b14 = w(b13, 114, 50) in
  let b15 = w(b14, 115, 48) in
  let b16 = w(b15, 116, 10) in
  let b17 = w(b16, 117, 69) in
  let b18 = w(b17, 118, 88) in
  let b19 = w(b18, 119, 80) in
  let b20 = w(b19, 120, 79) in
  let b21 = w(b20, 121, 83) in
  let b22 = w(b21, 122, 69) in
  let b23 = w(b22, 123, 32) in
  let b24 = w(b23, 124, 57) in
  let b25 = w(b24, 125, 57) in
  let b26 = w(b25, 126, 57) in
  let b27 = w(b26, 127, 57) in
  let b28 = w(b27, 128, 57) in
  let b29 = w(b28, 129, 10) in
  w(b29, 70, 30);

fn load_c24(s:ints) -> ints =
  let b0 = w(s, 100, 70) in
  let b1 = w(b0, 101, 82) in
  let b2 = w(b1, 102, 79) in
  let b3 = w(b2, 103, 77) in
  let b4 = w(b3, 104, 32) in
  let b5 = w(b4, 105, 97) in
  let b6 = w(b5, 106, 108) in
  let b7 = w(b6, 107, 112) in
  let b8 = w(b7, 108, 105) in
  let b9 = w(b8, 109, 110) in
  let b10 = w(b9, 110, 101) in
  let b11 = w(b10, 111, 58) in
  let b12 = w(b11, 112, 51) in
  let b13 = w(b12, 113, 46) in
  let b14 = w(b13, 114, 50) in
  let b15 = w(b14, 115, 48) in
  let b16 = w(b15, 116, 10) in
  let b17 = w(b16, 117, 69) in
  let b18 = w(b17, 118, 88) in
  let b19 = w(b18, 119, 80) in
  let b20 = w(b19, 120, 79) in
  let b21 = w(b20, 121, 83) in
  let b22 = w(b21, 122, 69) in
  let b23 = w(b22, 123, 32) in
  let b24 = w(b23, 124, 97) in
  let b25 = w(b24, 125, 98) in
  let b26 = w(b25, 126, 99) in
  let b27 = w(b26, 127, 10) in
  w(b27, 70, 28);

fn load_c25(s:ints) -> ints =
  let b0 = w(s, 100, 70) in
  let b1 = w(b0, 101, 82) in
  let b2 = w(b1, 102, 79) in
  let b3 = w(b2, 103, 77) in
  let b4 = w(b3, 104, 32) in
  let b5 = w(b4, 105, 97) in
  let b6 = w(b5, 106, 108) in
  let b7 = w(b6, 107, 112) in
  let b8 = w(b7, 108, 105) in
  let b9 = w(b8, 109, 110) in
  let b10 = w(b9, 110, 101) in
  let b11 = w(b10, 111, 58) in
  let b12 = w(b11, 112, 51) in
  let b13 = w(b12, 113, 46) in
  let b14 = w(b13, 114, 50) in
  let b15 = w(b14, 115, 48) in
  let b16 = w(b15, 116, 10) in
  let b17 = w(b16, 117, 69) in
  let b18 = w(b17, 118, 88) in
  let b19 = w(b18, 119, 80) in
  let b20 = w(b19, 120, 79) in
  let b21 = w(b20, 121, 83) in
  let b22 = w(b21, 122, 69) in
  let b23 = w(b22, 123, 32) in
  let b24 = w(b23, 124, 56) in
  let b25 = w(b24, 125, 48) in
  let b26 = w(b25, 126, 47) in
  let b27 = w(b26, 127, 115) in
  let b28 = w(b27, 128, 99) in
  let b29 = w(b28, 129, 116) in
  let b30 = w(b29, 130, 112) in
  let b31 = w(b30, 131, 10) in
  w(b31, 70, 32);

fn load_c26(s:ints) -> ints =
  let b0 = w(s, 100, 70) in
  let b1 = w(b0, 101, 82) in
  let b2 = w(b1, 102, 79) in
  let b3 = w(b2, 103, 77) in
  let b4 = w(b3, 104, 32) in
  let b5 = w(b4, 105, 97) in
  let b6 = w(b5, 106, 108) in
  let b7 = w(b6, 107, 112) in
  let b8 = w(b7, 108, 105) in
  let b9 = w(b8, 109, 110) in
  let b10 = w(b9, 110, 101) in
  let b11 = w(b10, 111, 58) in
  let b12 = w(b11, 112, 51) in
  let b13 = w(b12, 113, 46) in
  let b14 = w(b13, 114, 50) in
  let b15 = w(b14, 115, 48) in
  let b16 = w(b15, 116, 10) in
  let b17 = w(b16, 117, 69) in
  let b18 = w(b17, 118, 88) in
  let b19 = w(b18, 119, 80) in
  let b20 = w(b19, 120, 79) in
  let b21 = w(b20, 121, 83) in
  let b22 = w(b21, 122, 69) in
  let b23 = w(b22, 123, 32) in
  let b24 = w(b23, 124, 56) in
  let b25 = w(b24, 125, 48) in
  let b26 = w(b25, 126, 47) in
  let b27 = w(b26, 127, 10) in
  w(b27, 70, 28);

fn load_c27(s:ints) -> ints =
  let b0 = w(s, 100, 70) in
  let b1 = w(b0, 101, 82) in
  let b2 = w(b1, 102, 79) in
  let b3 = w(b2, 103, 77) in
  let b4 = w(b3, 104, 32) in
  let b5 = w(b4, 105, 97) in
  let b6 = w(b5, 106, 108) in
  let b7 = w(b6, 107, 112) in
  let b8 = w(b7, 108, 105) in
  let b9 = w(b8, 109, 110) in
  let b10 = w(b9, 110, 101) in
  let b11 = w(b10, 111, 58) in
  let b12 = w(b11, 112, 51) in
  let b13 = w(b12, 113, 46) in
  let b14 = w(b13, 114, 50) in
  let b15 = w(b14, 115, 48) in
  let b16 = w(b15, 116, 10) in
  let b17 = w(b16, 117, 67) in
  let b18 = w(b17, 118, 77) in
  let b19 = w(b18, 119, 68) in
  let b20 = w(b19, 120, 32) in
  let b21 = w(b20, 121, 91) in
  let b22 = w(b21, 122, 93) in
  let b23 = w(b22, 123, 10) in
  w(b23, 70, 24);

fn load_c28(s:ints) -> ints =
  let b0 = w(s, 100, 70) in
  let b1 = w(b0, 101, 82) in
  let b2 = w(b1, 102, 79) in
  let b3 = w(b2, 103, 77) in
  let b4 = w(b3, 104, 32) in
  let b5 = w(b4, 105, 97) in
  let b6 = w(b5, 106, 108) in
  let b7 = w(b6, 107, 112) in
  let b8 = w(b7, 108, 105) in
  let b9 = w(b8, 109, 110) in
  let b10 = w(b9, 110, 101) in
  let b11 = w(b10, 111, 58) in
  let b12 = w(b11, 112, 51) in
  let b13 = w(b12, 113, 46) in
  let b14 = w(b13, 114, 50) in
  let b15 = w(b14, 115, 48) in
  let b16 = w(b15, 116, 10) in
  let b17 = w(b16, 117, 67) in
  let b18 = w(b17, 118, 77) in
  let b19 = w(b18, 119, 68) in
  let b20 = w(b19, 120, 32) in
  let b21 = w(b20, 121, 91) in
  let b22 = w(b21, 122, 49) in
  let b23 = w(b22, 123, 50) in
  let b24 = w(b23, 124, 51) in
  let b25 = w(b24, 125, 93) in
  let b26 = w(b25, 126, 10) in
  w(b26, 70, 27);

fn load_c29(s:ints) -> ints =
  let b0 = w(s, 100, 70) in
  let b1 = w(b0, 101, 82) in
  let b2 = w(b1, 102, 79) in
  let b3 = w(b2, 103, 77) in
  let b4 = w(b3, 104, 32) in
  let b5 = w(b4, 105, 97) in
  let b6 = w(b5, 106, 108) in
  let b7 = w(b6, 107, 112) in
  let b8 = w(b7, 108, 105) in
  let b9 = w(b8, 109, 110) in
  let b10 = w(b9, 110, 101) in
  let b11 = w(b10, 111, 58) in
  let b12 = w(b11, 112, 51) in
  let b13 = w(b12, 113, 46) in
  let b14 = w(b13, 114, 50) in
  let b15 = w(b14, 115, 48) in
  let b16 = w(b15, 116, 10) in
  let b17 = w(b16, 117, 67) in
  let b18 = w(b17, 118, 77) in
  let b19 = w(b18, 119, 68) in
  let b20 = w(b19, 120, 32) in
  let b21 = w(b20, 121, 91) in
  let b22 = w(b21, 122, 34) in
  let b23 = w(b22, 123, 97) in
  let b24 = w(b23, 124, 34) in
  let b25 = w(b24, 125, 44) in
  let b26 = w(b25, 126, 93) in
  let b27 = w(b26, 127, 10) in
  w(b27, 70, 28);

fn load_c30(s:ints) -> ints =
  let b0 = w(s, 100, 70) in
  let b1 = w(b0, 101, 82) in
  let b2 = w(b1, 102, 79) in
  let b3 = w(b2, 103, 77) in
  let b4 = w(b3, 104, 32) in
  let b5 = w(b4, 105, 97) in
  let b6 = w(b5, 106, 108) in
  let b7 = w(b6, 107, 112) in
  let b8 = w(b7, 108, 105) in
  let b9 = w(b8, 109, 110) in
  let b10 = w(b9, 110, 101) in
  let b11 = w(b10, 111, 58) in
  let b12 = w(b11, 112, 51) in
  let b13 = w(b12, 113, 46) in
  let b14 = w(b13, 114, 50) in
  let b15 = w(b14, 115, 48) in
  let b16 = w(b15, 116, 10) in
  let b17 = w(b16, 117, 67) in
  let b18 = w(b17, 118, 77) in
  let b19 = w(b18, 119, 68) in
  let b20 = w(b19, 120, 32) in
  let b21 = w(b20, 121, 91) in
  let b22 = w(b21, 122, 34) in
  let b23 = w(b22, 123, 97) in
  let b24 = w(b23, 124, 34) in
  let b25 = w(b24, 125, 32) in
  let b26 = w(b25, 126, 34) in
  let b27 = w(b26, 127, 98) in
  let b28 = w(b27, 128, 34) in
  let b29 = w(b28, 129, 93) in
  let b30 = w(b29, 130, 10) in
  w(b30, 70, 31);

fn load_c31(s:ints) -> ints =
  let b0 = w(s, 100, 70) in
  let b1 = w(b0, 101, 82) in
  let b2 = w(b1, 102, 79) in
  let b3 = w(b2, 103, 77) in
  let b4 = w(b3, 104, 32) in
  let b5 = w(b4, 105, 97) in
  let b6 = w(b5, 106, 108) in
  let b7 = w(b6, 107, 112) in
  let b8 = w(b7, 108, 105) in
  let b9 = w(b8, 109, 110) in
  let b10 = w(b9, 110, 101) in
  let b11 = w(b10, 111, 58) in
  let b12 = w(b11, 112, 51) in
  let b13 = w(b12, 113, 46) in
  let b14 = w(b13, 114, 50) in
  let b15 = w(b14, 115, 48) in
  let b16 = w(b15, 116, 10) in
  let b17 = w(b16, 117, 67) in
  let b18 = w(b17, 118, 77) in
  let b19 = w(b18, 119, 68) in
  let b20 = w(b19, 120, 32) in
  let b21 = w(b20, 121, 91) in
  let b22 = w(b21, 122, 34) in
  let b23 = w(b22, 123, 117) in
  let b24 = w(b23, 124, 110) in
  let b25 = w(b24, 125, 116) in
  let b26 = w(b25, 126, 101) in
  let b27 = w(b26, 127, 114) in
  let b28 = w(b27, 128, 109) in
  let b29 = w(b28, 129, 105) in
  let b30 = w(b29, 130, 110) in
  let b31 = w(b30, 131, 97) in
  let b32 = w(b31, 132, 116) in
  let b33 = w(b32, 133, 101) in
  let b34 = w(b33, 134, 100) in
  let b35 = w(b34, 135, 93) in
  let b36 = w(b35, 136, 10) in
  w(b36, 70, 37);

fn load_c32(s:ints) -> ints =
  let b0 = w(s, 100, 70) in
  let b1 = w(b0, 101, 82) in
  let b2 = w(b1, 102, 79) in
  let b3 = w(b2, 103, 77) in
  let b4 = w(b3, 104, 32) in
  let b5 = w(b4, 105, 97) in
  let b6 = w(b5, 106, 108) in
  let b7 = w(b6, 107, 112) in
  let b8 = w(b7, 108, 105) in
  let b9 = w(b8, 109, 110) in
  let b10 = w(b9, 110, 101) in
  let b11 = w(b10, 111, 58) in
  let b12 = w(b11, 112, 51) in
  let b13 = w(b12, 113, 46) in
  let b14 = w(b13, 114, 50) in
  let b15 = w(b14, 115, 48) in
  let b16 = w(b15, 116, 10) in
  let b17 = w(b16, 117, 67) in
  let b18 = w(b17, 118, 77) in
  let b19 = w(b18, 119, 68) in
  let b20 = w(b19, 120, 32) in
  let b21 = w(b20, 121, 91) in
  let b22 = w(b21, 122, 34) in
  let b23 = w(b22, 123, 97) in
  let b24 = w(b23, 124, 34) in
  let b25 = w(b24, 125, 93) in
  let b26 = w(b25, 126, 32) in
  let b27 = w(b26, 127, 116) in
  let b28 = w(b27, 128, 114) in
  let b29 = w(b28, 129, 97) in
  let b30 = w(b29, 130, 105) in
  let b31 = w(b30, 131, 108) in
  let b32 = w(b31, 132, 105) in
  let b33 = w(b32, 133, 110) in
  let b34 = w(b33, 134, 103) in
  let b35 = w(b34, 135, 10) in
  w(b35, 70, 36);

fn load_c33(s:ints) -> ints =
  let b0 = w(s, 100, 70) in
  let b1 = w(b0, 101, 82) in
  let b2 = w(b1, 102, 79) in
  let b3 = w(b2, 103, 77) in
  let b4 = w(b3, 104, 32) in
  let b5 = w(b4, 105, 97) in
  let b6 = w(b5, 106, 108) in
  let b7 = w(b6, 107, 112) in
  let b8 = w(b7, 108, 105) in
  let b9 = w(b8, 109, 110) in
  let b10 = w(b9, 110, 101) in
  let b11 = w(b10, 111, 58) in
  let b12 = w(b11, 112, 51) in
  let b13 = w(b12, 113, 46) in
  let b14 = w(b13, 114, 50) in
  let b15 = w(b14, 115, 48) in
  let b16 = w(b15, 116, 10) in
  let b17 = w(b16, 117, 69) in
  let b18 = w(b17, 118, 78) in
  let b19 = w(b18, 119, 84) in
  let b20 = w(b19, 120, 82) in
  let b21 = w(b20, 121, 89) in
  let b22 = w(b21, 122, 80) in
  let b23 = w(b22, 123, 79) in
  let b24 = w(b23, 124, 73) in
  let b25 = w(b24, 125, 78) in
  let b26 = w(b25, 126, 84) in
  let b27 = w(b26, 127, 32) in
  let b28 = w(b27, 128, 91) in
  let b29 = w(b28, 129, 34) in
  let b30 = w(b29, 130, 97) in
  let b31 = w(b30, 131, 34) in
  let b32 = w(b31, 132, 10) in
  w(b32, 70, 33);

fn load_c34(s:ints) -> ints =
  let b0 = w(s, 100, 70) in
  let b1 = w(b0, 101, 82) in
  let b2 = w(b1, 102, 79) in
  let b3 = w(b2, 103, 77) in
  let b4 = w(b3, 104, 32) in
  let b5 = w(b4, 105, 97) in
  let b6 = w(b5, 106, 108) in
  let b7 = w(b6, 107, 112) in
  let b8 = w(b7, 108, 105) in
  let b9 = w(b8, 109, 110) in
  let b10 = w(b9, 110, 101) in
  let b11 = w(b10, 111, 58) in
  let b12 = w(b11, 112, 51) in
  let b13 = w(b12, 113, 46) in
  let b14 = w(b13, 114, 50) in
  let b15 = w(b14, 115, 48) in
  let b16 = w(b15, 116, 32) in
  let b17 = w(b16, 117, 65) in
  let b18 = w(b17, 118, 83) in
  let b19 = w(b18, 119, 32) in
  let b20 = w(b19, 120, 49) in
  let b21 = w(b20, 121, 98) in
  let b22 = w(b21, 122, 97) in
  let b23 = w(b22, 123, 100) in
  let b24 = w(b23, 124, 10) in
  w(b24, 70, 25);

fn load_c35(s:ints) -> ints =
  let b0 = w(s, 100, 70) in
  let b1 = w(b0, 101, 82) in
  let b2 = w(b1, 102, 79) in
  let b3 = w(b2, 103, 77) in
  let b4 = w(b3, 104, 32) in
  let b5 = w(b4, 105, 97) in
  let b6 = w(b5, 106, 108) in
  let b7 = w(b6, 107, 112) in
  let b8 = w(b7, 108, 105) in
  let b9 = w(b8, 109, 110) in
  let b10 = w(b9, 110, 101) in
  let b11 = w(b10, 111, 58) in
  let b12 = w(b11, 112, 51) in
  let b13 = w(b12, 113, 46) in
  let b14 = w(b13, 114, 50) in
  let b15 = w(b14, 115, 48) in
  let b16 = w(b15, 116, 32) in
  let b17 = w(b16, 117, 65) in
  let b18 = w(b17, 118, 83) in
  let b19 = w(b18, 119, 10) in
  w(b19, 70, 20);

fn load_c36(s:ints) -> ints =
  let b0 = w(s, 100, 70) in
  let b1 = w(b0, 101, 82) in
  let b2 = w(b1, 102, 79) in
  let b3 = w(b2, 103, 77) in
  let b4 = w(b3, 104, 32) in
  let b5 = w(b4, 105, 97) in
  let b6 = w(b5, 106, 108) in
  let b7 = w(b6, 107, 112) in
  let b8 = w(b7, 108, 105) in
  let b9 = w(b8, 109, 110) in
  let b10 = w(b9, 110, 101) in
  let b11 = w(b10, 111, 58) in
  let b12 = w(b11, 112, 51) in
  let b13 = w(b12, 113, 46) in
  let b14 = w(b13, 114, 50) in
  let b15 = w(b14, 115, 48) in
  let b16 = w(b15, 116, 32) in
  let b17 = w(b16, 117, 101) in
  let b18 = w(b17, 118, 120) in
  let b19 = w(b18, 119, 116) in
  let b20 = w(b19, 120, 114) in
  let b21 = w(b20, 121, 97) in
  let b22 = w(b21, 122, 10) in
  w(b22, 70, 23);

fn load_c37(s:ints) -> ints =
  let b0 = w(s, 100, 70) in
  let b1 = w(b0, 101, 82) in
  let b2 = w(b1, 102, 79) in
  let b3 = w(b2, 103, 77) in
  let b4 = w(b3, 104, 32) in
  let b5 = w(b4, 105, 97) in
  let b6 = w(b5, 106, 108) in
  let b7 = w(b6, 107, 112) in
  let b8 = w(b7, 108, 105) in
  let b9 = w(b8, 109, 110) in
  let b10 = w(b9, 110, 101) in
  let b11 = w(b10, 111, 58) in
  let b12 = w(b11, 112, 51) in
  let b13 = w(b12, 113, 46) in
  let b14 = w(b13, 114, 50) in
  let b15 = w(b14, 115, 48) in
  let b16 = w(b15, 116, 32) in
  let b17 = w(b16, 117, 65) in
  let b18 = w(b17, 118, 83) in
  let b19 = w(b18, 119, 32) in
  let b20 = w(b19, 120, 98) in
  let b21 = w(b20, 121, 108) in
  let b22 = w(b21, 122, 100) in
  let b23 = w(b22, 123, 10) in
  let b24 = w(b23, 124, 70) in
  let b25 = w(b24, 125, 82) in
  let b26 = w(b25, 126, 79) in
  let b27 = w(b26, 127, 77) in
  let b28 = w(b27, 128, 32) in
  let b29 = w(b28, 129, 97) in
  let b30 = w(b29, 130, 108) in
  let b31 = w(b30, 131, 112) in
  let b32 = w(b31, 132, 105) in
  let b33 = w(b32, 133, 110) in
  let b34 = w(b33, 134, 101) in
  let b35 = w(b34, 135, 58) in
  let b36 = w(b35, 136, 51) in
  let b37 = w(b36, 137, 46) in
  let b38 = w(b37, 138, 50) in
  let b39 = w(b38, 139, 48) in
  let b40 = w(b39, 140, 32) in
  let b41 = w(b40, 141, 65) in
  let b42 = w(b41, 142, 83) in
  let b43 = w(b42, 143, 32) in
  let b44 = w(b43, 144, 98) in
  let b45 = w(b44, 145, 108) in
  let b46 = w(b45, 146, 100) in
  let b47 = w(b46, 147, 10) in
  w(b47, 70, 48);

fn load_c38(s:ints) -> ints =
  let b0 = w(s, 100, 70) in
  let b1 = w(b0, 101, 82) in
  let b2 = w(b1, 102, 79) in
  let b3 = w(b2, 103, 77) in
  let b4 = w(b3, 104, 32) in
  let b5 = w(b4, 105, 97) in
  let b6 = w(b5, 106, 108) in
  let b7 = w(b6, 107, 112) in
  let b8 = w(b7, 108, 105) in
  let b9 = w(b8, 109, 110) in
  let b10 = w(b9, 110, 101) in
  let b11 = w(b10, 111, 58) in
  let b12 = w(b11, 112, 51) in
  let b13 = w(b12, 113, 46) in
  let b14 = w(b13, 114, 50) in
  let b15 = w(b14, 115, 48) in
  let b16 = w(b15, 116, 32) in
  let b17 = w(b16, 117, 65) in
  let b18 = w(b17, 118, 83) in
  let b19 = w(b18, 119, 32) in
  let b20 = w(b19, 120, 66) in
  let b21 = w(b20, 121, 76) in
  let b22 = w(b21, 122, 68) in
  let b23 = w(b22, 123, 10) in
  let b24 = w(b23, 124, 70) in
  let b25 = w(b24, 125, 82) in
  let b26 = w(b25, 126, 79) in
  let b27 = w(b26, 127, 77) in
  let b28 = w(b27, 128, 32) in
  let b29 = w(b28, 129, 97) in
  let b30 = w(b29, 130, 108) in
  let b31 = w(b30, 131, 112) in
  let b32 = w(b31, 132, 105) in
  let b33 = w(b32, 133, 110) in
  let b34 = w(b33, 134, 101) in
  let b35 = w(b34, 135, 58) in
  let b36 = w(b35, 136, 51) in
  let b37 = w(b36, 137, 46) in
  let b38 = w(b37, 138, 50) in
  let b39 = w(b38, 139, 48) in
  let b40 = w(b39, 140, 32) in
  let b41 = w(b40, 141, 65) in
  let b42 = w(b41, 142, 83) in
  let b43 = w(b42, 143, 32) in
  let b44 = w(b43, 144, 98) in
  let b45 = w(b44, 145, 108) in
  let b46 = w(b45, 146, 100) in
  let b47 = w(b46, 147, 10) in
  w(b47, 70, 48);

fn load_c39(s:ints) -> ints =
  let b0 = w(s, 100, 70) in
  let b1 = w(b0, 101, 82) in
  let b2 = w(b1, 102, 79) in
  let b3 = w(b2, 103, 77) in
  let b4 = w(b3, 104, 32) in
  let b5 = w(b4, 105, 97) in
  let b6 = w(b5, 106, 108) in
  let b7 = w(b6, 107, 112) in
  let b8 = w(b7, 108, 105) in
  let b9 = w(b8, 109, 110) in
  let b10 = w(b9, 110, 101) in
  let b11 = w(b10, 111, 58) in
  let b12 = w(b11, 112, 51) in
  let b13 = w(b12, 113, 46) in
  let b14 = w(b13, 114, 50) in
  let b15 = w(b14, 115, 48) in
  let b16 = w(b15, 116, 10) in
  let b17 = w(b16, 117, 82) in
  let b18 = w(b17, 118, 85) in
  let b19 = w(b18, 119, 78) in
  let b20 = w(b19, 120, 32) in
  let b21 = w(b20, 121, 101) in
  let b22 = w(b21, 122, 99) in
  let b23 = w(b22, 123, 104) in
  let b24 = w(b23, 124, 111) in
  let b25 = w(b24, 125, 32) in
  let b26 = w(b25, 126, 120) in
  let b27 = w(b26, 127, 1) in
  let b28 = w(b27, 128, 10) in
  w(b28, 70, 29);

fn load_c40(s:ints) -> ints =
  let b0 = w(s, 100, 70) in
  let b1 = w(b0, 101, 82) in
  let b2 = w(b1, 102, 79) in
  let b3 = w(b2, 103, 77) in
  let b4 = w(b3, 104, 32) in
  let b5 = w(b4, 105, 97) in
  let b6 = w(b5, 106, 108) in
  let b7 = w(b6, 107, 112) in
  let b8 = w(b7, 108, 105) in
  let b9 = w(b8, 109, 110) in
  let b10 = w(b9, 110, 101) in
  let b11 = w(b10, 111, 58) in
  let b12 = w(b11, 112, 51) in
  let b13 = w(b12, 113, 46) in
  let b14 = w(b13, 114, 50) in
  let b15 = w(b14, 115, 48) in
  let b16 = w(b15, 116, 10) in
  let b17 = w(b16, 117, 82) in
  let b18 = w(b17, 118, 85) in
  let b19 = w(b18, 119, 78) in
  let b20 = w(b19, 120, 32) in
  let b21 = w(b20, 121, 101) in
  let b22 = w(b21, 122, 99) in
  let b23 = w(b22, 123, 104) in
  let b24 = w(b23, 124, 111) in
  let b25 = w(b24, 125, 32) in
  let b26 = w(b25, 126, 128) in
  let b27 = w(b26, 127, 10) in
  w(b27, 70, 28);

fn load_c41(s:ints) -> ints =
  let b0 = w(s, 100, 70) in
  let b1 = w(b0, 101, 82) in
  let b2 = w(b1, 102, 79) in
  let b3 = w(b2, 103, 77) in
  let b4 = w(b3, 104, 32) in
  let b5 = w(b4, 105, 97) in
  let b6 = w(b5, 106, 108) in
  let b7 = w(b6, 107, 112) in
  let b8 = w(b7, 108, 105) in
  let b9 = w(b8, 109, 110) in
  let b10 = w(b9, 110, 101) in
  let b11 = w(b10, 111, 58) in
  let b12 = w(b11, 112, 51) in
  let b13 = w(b12, 113, 46) in
  let b14 = w(b13, 114, 50) in
  let b15 = w(b14, 115, 48) in
  let b16 = w(b15, 116, 10) in
  let b17 = w(b16, 117, 82) in
  let b18 = w(b17, 118, 85) in
  let b19 = w(b18, 119, 78) in
  let b20 = w(b19, 120, 32) in
  let b21 = w(b20, 121, 101) in
  let b22 = w(b21, 122, 99) in
  let b23 = w(b22, 123, 104) in
  let b24 = w(b23, 124, 111) in
  let b25 = w(b24, 125, 32) in
  let b26 = w(b25, 126, 92) in
  let b27 = w(b26, 127, 120) in
  w(b27, 70, 28);

fn load_c42(s:ints) -> ints =
  let b0 = w(s, 100, 70) in
  let b1 = w(b0, 101, 82) in
  let b2 = w(b1, 102, 79) in
  let b3 = w(b2, 103, 77) in
  let b4 = w(b3, 104, 32) in
  let b5 = w(b4, 105, 97) in
  let b6 = w(b5, 106, 108) in
  let b7 = w(b6, 107, 112) in
  let b8 = w(b7, 108, 105) in
  let b9 = w(b8, 109, 110) in
  let b10 = w(b9, 110, 101) in
  let b11 = w(b10, 111, 58) in
  let b12 = w(b11, 112, 51) in
  let b13 = w(b12, 113, 46) in
  let b14 = w(b13, 114, 50) in
  let b15 = w(b14, 115, 48) in
  let b16 = w(b15, 116, 10) in
  let b17 = w(b16, 117, 67) in
  let b18 = w(b17, 118, 77) in
  let b19 = w(b18, 119, 68) in
  let b20 = w(b19, 120, 32) in
  let b21 = w(b20, 121, 91) in
  let b22 = w(b21, 122, 34) in
  let b23 = w(b22, 123, 97) in
  let b24 = w(b23, 124, 1) in
  let b25 = w(b24, 125, 34) in
  let b26 = w(b25, 126, 93) in
  let b27 = w(b26, 127, 10) in
  w(b27, 70, 28);

fn load_c43(s:ints) -> ints =
  let b0 = w(s, 100, 70) in
  let b1 = w(b0, 101, 82) in
  let b2 = w(b1, 102, 79) in
  let b3 = w(b2, 103, 77) in
  let b4 = w(b3, 104, 32) in
  let b5 = w(b4, 105, 97) in
  let b6 = w(b5, 106, 108) in
  let b7 = w(b6, 107, 112) in
  let b8 = w(b7, 108, 105) in
  let b9 = w(b8, 109, 110) in
  let b10 = w(b9, 110, 101) in
  let b11 = w(b10, 111, 58) in
  let b12 = w(b11, 112, 51) in
  let b13 = w(b12, 113, 46) in
  let b14 = w(b13, 114, 50) in
  let b15 = w(b14, 115, 48) in
  let b16 = w(b15, 116, 10) in
  let b17 = w(b16, 117, 49) in
  let b18 = w(b17, 118, 50) in
  let b19 = w(b18, 119, 51) in
  let b20 = w(b19, 120, 66) in
  let b21 = w(b20, 121, 65) in
  let b22 = w(b21, 122, 68) in
  let b23 = w(b22, 123, 32) in
  let b24 = w(b23, 124, 120) in
  let b25 = w(b24, 125, 10) in
  w(b25, 70, 26);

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
