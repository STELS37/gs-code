// Python PEP 621 pyproject.toml manifest TOML subset validator (pure GS S1 zero-libc ELF64)
// Strict linear s:ints, single flat iterate, no bit-31 shifts.
//
// Memory layout in s:ints (8192 words):
//   0..7       : Summary (pass_all, total=44, passed, failed, det, zero_libc, all_ok, 0x50455036 "PEP6")
//   16..59     : Per-test pass flags (1 = PASS, 0 = FAIL)
//   64..107    : Per-test actual return codes
//   1000..1999 : Active TOML test document bytes
//   4000..4031 : Validator FSM state registers

fn rd(s:ints, idx:int) -> int = ints_get(s, idx, 0);
fn wr(s:ints, idx:int, v:int) -> ints = ints_set(s, idx, v);

fn is_ws(c:int) -> int = (c == 32 || c == 9) ? 1 : 0;
fn is_digit(c:int) -> int = (c >= 48 && c <= 57) ? 1 : 0;
fn is_alpha(c:int) -> int = ((c >= 65 && c <= 90) || (c >= 97 && c <= 122)) ? 1 : 0;
fn is_alnum(c:int) -> int = (is_alpha(c) == 1 || is_digit(c) == 1) ? 1 : 0;
fn is_pep508_rest(c:int) -> int = (is_alnum(c) == 1 || c == 46 || c == 95 || c == 45) ? 1 : 0;
fn is_key_char(c:int) -> int = (is_alnum(c) == 1 || c == 95 || c == 45 || c == 46) ? 1 : 0;
fn is_ctrl_bad(c:int) -> int = ((c < 32 && c != 9 && c != 10 && c != 13) || c == 127) ? 1 : 0;

fn eq_sec_bs(s:ints, pos:int, slen:int) -> int =
  ((slen == 12) && (ints_get(s, pos + 0, 0) == 98) && (ints_get(s, pos + 1, 0) == 117) && (ints_get(s, pos + 2, 0) == 105) && (ints_get(s, pos + 3, 0) == 108) && (ints_get(s, pos + 4, 0) == 100) && (ints_get(s, pos + 5, 0) == 45) && (ints_get(s, pos + 6, 0) == 115) && (ints_get(s, pos + 7, 0) == 121) && (ints_get(s, pos + 8, 0) == 115) && (ints_get(s, pos + 9, 0) == 116) && (ints_get(s, pos + 10, 0) == 101) && (ints_get(s, pos + 11, 0) == 109)) ? 1 : 0;
fn eq_sec_proj(s:ints, pos:int, slen:int) -> int =
  ((slen == 7) && (ints_get(s, pos + 0, 0) == 112) && (ints_get(s, pos + 1, 0) == 114) && (ints_get(s, pos + 2, 0) == 111) && (ints_get(s, pos + 3, 0) == 106) && (ints_get(s, pos + 4, 0) == 101) && (ints_get(s, pos + 5, 0) == 99) && (ints_get(s, pos + 6, 0) == 116)) ? 1 : 0;
fn eq_sec_urls(s:ints, pos:int, slen:int) -> int =
  ((slen == 12) && (ints_get(s, pos + 0, 0) == 112) && (ints_get(s, pos + 1, 0) == 114) && (ints_get(s, pos + 2, 0) == 111) && (ints_get(s, pos + 3, 0) == 106) && (ints_get(s, pos + 4, 0) == 101) && (ints_get(s, pos + 5, 0) == 99) && (ints_get(s, pos + 6, 0) == 116) && (ints_get(s, pos + 7, 0) == 46) && (ints_get(s, pos + 8, 0) == 117) && (ints_get(s, pos + 9, 0) == 114) && (ints_get(s, pos + 10, 0) == 108) && (ints_get(s, pos + 11, 0) == 115)) ? 1 : 0;
fn eq_sec_scripts(s:ints, pos:int, slen:int) -> int =
  ((slen == 15) && (ints_get(s, pos + 0, 0) == 112) && (ints_get(s, pos + 1, 0) == 114) && (ints_get(s, pos + 2, 0) == 111) && (ints_get(s, pos + 3, 0) == 106) && (ints_get(s, pos + 4, 0) == 101) && (ints_get(s, pos + 5, 0) == 99) && (ints_get(s, pos + 6, 0) == 116) && (ints_get(s, pos + 7, 0) == 46) && (ints_get(s, pos + 8, 0) == 115) && (ints_get(s, pos + 9, 0) == 99) && (ints_get(s, pos + 10, 0) == 114) && (ints_get(s, pos + 11, 0) == 105) && (ints_get(s, pos + 12, 0) == 112) && (ints_get(s, pos + 13, 0) == 116) && (ints_get(s, pos + 14, 0) == 115)) ? 1 : 0;
fn eq_sec_optdeps(s:ints, pos:int, slen:int) -> int =
  ((slen == 29) && (ints_get(s, pos + 0, 0) == 112) && (ints_get(s, pos + 1, 0) == 114) && (ints_get(s, pos + 2, 0) == 111) && (ints_get(s, pos + 3, 0) == 106) && (ints_get(s, pos + 4, 0) == 101) && (ints_get(s, pos + 5, 0) == 99) && (ints_get(s, pos + 6, 0) == 116) && (ints_get(s, pos + 7, 0) == 46) && (ints_get(s, pos + 8, 0) == 111) && (ints_get(s, pos + 9, 0) == 112) && (ints_get(s, pos + 10, 0) == 116) && (ints_get(s, pos + 11, 0) == 105) && (ints_get(s, pos + 12, 0) == 111) && (ints_get(s, pos + 13, 0) == 110) && (ints_get(s, pos + 14, 0) == 97) && (ints_get(s, pos + 15, 0) == 108) && (ints_get(s, pos + 16, 0) == 45) && (ints_get(s, pos + 17, 0) == 100) && (ints_get(s, pos + 18, 0) == 101) && (ints_get(s, pos + 19, 0) == 112) && (ints_get(s, pos + 20, 0) == 101) && (ints_get(s, pos + 21, 0) == 110) && (ints_get(s, pos + 22, 0) == 100) && (ints_get(s, pos + 23, 0) == 101) && (ints_get(s, pos + 24, 0) == 110) && (ints_get(s, pos + 25, 0) == 99) && (ints_get(s, pos + 26, 0) == 105) && (ints_get(s, pos + 27, 0) == 101) && (ints_get(s, pos + 28, 0) == 115)) ? 1 : 0;
fn pfx_sec_tool(s:ints, pos:int, slen:int) -> int =
  ((slen > 5) && (ints_get(s, pos + 0, 0) == 116) && (ints_get(s, pos + 1, 0) == 111) && (ints_get(s, pos + 2, 0) == 111) && (ints_get(s, pos + 3, 0) == 108) && (ints_get(s, pos + 4, 0) == 46)) ? 1 : 0;
fn eq_k_name(s:ints, pos:int, slen:int) -> int =
  ((slen == 4) && (ints_get(s, pos + 0, 0) == 110) && (ints_get(s, pos + 1, 0) == 97) && (ints_get(s, pos + 2, 0) == 109) && (ints_get(s, pos + 3, 0) == 101)) ? 1 : 0;
fn eq_k_version(s:ints, pos:int, slen:int) -> int =
  ((slen == 7) && (ints_get(s, pos + 0, 0) == 118) && (ints_get(s, pos + 1, 0) == 101) && (ints_get(s, pos + 2, 0) == 114) && (ints_get(s, pos + 3, 0) == 115) && (ints_get(s, pos + 4, 0) == 105) && (ints_get(s, pos + 5, 0) == 111) && (ints_get(s, pos + 6, 0) == 110)) ? 1 : 0;
fn eq_k_dynamic(s:ints, pos:int, slen:int) -> int =
  ((slen == 7) && (ints_get(s, pos + 0, 0) == 100) && (ints_get(s, pos + 1, 0) == 121) && (ints_get(s, pos + 2, 0) == 110) && (ints_get(s, pos + 3, 0) == 97) && (ints_get(s, pos + 4, 0) == 109) && (ints_get(s, pos + 5, 0) == 105) && (ints_get(s, pos + 6, 0) == 99)) ? 1 : 0;
fn eq_k_requires(s:ints, pos:int, slen:int) -> int =
  ((slen == 8) && (ints_get(s, pos + 0, 0) == 114) && (ints_get(s, pos + 1, 0) == 101) && (ints_get(s, pos + 2, 0) == 113) && (ints_get(s, pos + 3, 0) == 117) && (ints_get(s, pos + 4, 0) == 105) && (ints_get(s, pos + 5, 0) == 114) && (ints_get(s, pos + 6, 0) == 101) && (ints_get(s, pos + 7, 0) == 115)) ? 1 : 0;
fn eq_k_backend(s:ints, pos:int, slen:int) -> int =
  ((slen == 13) && (ints_get(s, pos + 0, 0) == 98) && (ints_get(s, pos + 1, 0) == 117) && (ints_get(s, pos + 2, 0) == 105) && (ints_get(s, pos + 3, 0) == 108) && (ints_get(s, pos + 4, 0) == 100) && (ints_get(s, pos + 5, 0) == 45) && (ints_get(s, pos + 6, 0) == 98) && (ints_get(s, pos + 7, 0) == 97) && (ints_get(s, pos + 8, 0) == 99) && (ints_get(s, pos + 9, 0) == 107) && (ints_get(s, pos + 10, 0) == 101) && (ints_get(s, pos + 11, 0) == 110) && (ints_get(s, pos + 12, 0) == 100)) ? 1 : 0;
fn eq_k_reqpy(s:ints, pos:int, slen:int) -> int =
  ((slen == 15) && (ints_get(s, pos + 0, 0) == 114) && (ints_get(s, pos + 1, 0) == 101) && (ints_get(s, pos + 2, 0) == 113) && (ints_get(s, pos + 3, 0) == 117) && (ints_get(s, pos + 4, 0) == 105) && (ints_get(s, pos + 5, 0) == 114) && (ints_get(s, pos + 6, 0) == 101) && (ints_get(s, pos + 7, 0) == 115) && (ints_get(s, pos + 8, 0) == 45) && (ints_get(s, pos + 9, 0) == 112) && (ints_get(s, pos + 10, 0) == 121) && (ints_get(s, pos + 11, 0) == 116) && (ints_get(s, pos + 12, 0) == 104) && (ints_get(s, pos + 13, 0) == 111) && (ints_get(s, pos + 14, 0) == 110)) ? 1 : 0;
fn eq_k_deps(s:ints, pos:int, slen:int) -> int =
  ((slen == 12) && (ints_get(s, pos + 0, 0) == 100) && (ints_get(s, pos + 1, 0) == 101) && (ints_get(s, pos + 2, 0) == 112) && (ints_get(s, pos + 3, 0) == 101) && (ints_get(s, pos + 4, 0) == 110) && (ints_get(s, pos + 5, 0) == 100) && (ints_get(s, pos + 6, 0) == 101) && (ints_get(s, pos + 7, 0) == 110) && (ints_get(s, pos + 8, 0) == 99) && (ints_get(s, pos + 9, 0) == 105) && (ints_get(s, pos + 10, 0) == 101) && (ints_get(s, pos + 11, 0) == 115)) ? 1 : 0;


fn classify_sec(s:ints, pos:int, slen:int) -> int =
  (eq_sec_bs(s, pos, slen) == 1) ? 1 :
  (eq_sec_proj(s, pos, slen) == 1) ? 2 :
  (eq_sec_urls(s, pos, slen) == 1) ? 3 :
  (eq_sec_scripts(s, pos, slen) == 1) ? 4 :
  (eq_sec_optdeps(s, pos, slen) == 1) ? 5 :
  (pfx_sec_tool(s, pos, slen) == 1) ? 6 : 0;

fn classify_key(s:ints, pos:int, klen:int) -> int =
  (eq_k_name(s, pos, klen) == 1) ? 1 :
  (eq_k_version(s, pos, klen) == 1) ? 2 :
  (eq_k_dynamic(s, pos, klen) == 1) ? 3 :
  (eq_k_requires(s, pos, klen) == 1) ? 4 :
  (eq_k_backend(s, pos, klen) == 1) ? 5 :
  (eq_k_reqpy(s, pos, klen) == 1) ? 6 :
  (eq_k_deps(s, pos, klen) == 1) ? 7 : 0;

fn clr_state_step(s:ints, i:int, d:int) -> ints = wr(s, 4000 + i, 0);

fn reset_state(s:ints, doc_len:int) -> ints =
  let s1 = iterate(clr_state_step, 32, s, 0) in
  let s2 = wr(s1, 4016, doc_len) in
  wr(s2, 4030, 1000);

fn apply_sec_dup(s:ints, seen_idx:int, sec_id:int) -> ints =
  let dup = rd(s, seen_idx) in
  let nerr = (dup == 1) ? 6 : 0 in
  let nseen = (dup == 1) ? 1 : 1 in
  let nsec = (dup == 1) ? rd(s, 4001) : sec_id in
  let nmode = (dup == 1) ? rd(s, 4017) : 3 in
  let s1 = wr(s, 4000, nerr) in
  let s2 = wr(s1, seen_idx, nseen) in
  let s3 = wr(s2, 4001, nsec) in
  wr(s3, 4017, nmode);

fn apply_section(s:ints, sec_id:int) -> ints =
  (sec_id == 0) ? wr(s, 4000, 5) :
  (sec_id == 1) ? apply_sec_dup(s, 4002, 1) :
  (sec_id == 2) ? apply_sec_dup(s, 4003, 2) :
  (sec_id == 3) ? apply_sec_dup(s, 4004, 3) :
  (sec_id == 4) ? apply_sec_dup(s, 4005, 4) :
  (sec_id == 5) ? apply_sec_dup(s, 4006, 5) :
  let s1 = wr(s, 4001, 6) in
  wr(s1, 4017, 3);

fn close_str(s:ints) -> ints =
  let sec = rd(s, 4001) in
  let kid = rd(s, 4022) in
  let vlen = rd(s, 4023) in
  let vok = rd(s, 4024) in
  let vdots = rd(s, 4025) in
  let vdrun = rd(s, 4026) in
  let is_pname = (sec == 2 && kid == 1) ? 1 : 0 in
  let is_pver = (sec == 2 && kid == 2) ? 1 : 0 in
  let is_bsb = (sec == 1 && kid == 5) ? 1 : 0 in
  let pname_ok = (vlen > 0 && vok == 1) ? 1 : 0 in
  let pver_ok = (vdots == 2 && vdrun > 0 && vok == 1) ? 1 : 0 in
  let bsb_ok = (vlen > 0) ? 1 : 0 in
  let nh_name = (is_pname == 1) ? 1 : rd(s, 4007) in
  let no_name = (is_pname == 1) ? pname_ok : rd(s, 4008) in
  let nh_ver = (is_pver == 1) ? 1 : rd(s, 4009) in
  let no_ver = (is_pver == 1) ? pver_ok : rd(s, 4010) in
  let nh_bsb = (is_bsb == 1) ? bsb_ok : rd(s, 4014) in
  let s1 = wr(s, 4017, 3) in
  let s2 = wr(s1, 4007, nh_name) in
  let s3 = wr(s2, 4008, no_name) in
  let s4 = wr(s3, 4009, nh_ver) in
  let s5 = wr(s4, 4010, no_ver) in
  wr(s5, 4014, nh_bsb);

fn str_char(s:ints, c:int) -> ints =
  let sec = rd(s, 4001) in
  let kid = rd(s, 4022) in
  let vlen = rd(s, 4023) in
  let vok = rd(s, 4024) in
  let vdots = rd(s, 4025) in
  let vdrun = rd(s, 4026) in
  let is_pname = (sec == 2 && kid == 1) ? 1 : 0 in
  let is_pver = (sec == 2 && kid == 2) ? 1 : 0 in
  let p_char_ok = (vlen == 0) ? is_alnum(c) : is_pep508_rest(c) in
  let pname_nok = (vok == 1 && p_char_ok == 1) ? 1 : 0 in
  let v_is_dot = (c == 46) ? 1 : 0 in
  let v_is_dig = is_digit(c) in
  let v_dot_ok = (vok == 1 && vdrun > 0 && vdots < 2) ? 1 : 0 in
  let pver_nok = (v_is_dot == 1) ? v_dot_ok : ((v_is_dig == 1) ? vok : 0) in
  let pver_ndots = (v_is_dot == 1) ? (vdots + 1) : vdots in
  let pver_ndrun = (v_is_dot == 1) ? 0 : ((v_is_dig == 1) ? (vdrun + 1) : vdrun) in
  let nvok = (is_pname == 1) ? pname_nok : ((is_pver == 1) ? pver_nok : vok) in
  let nvdots = (is_pver == 1) ? pver_ndots : vdots in
  let nvdrun = (is_pver == 1) ? pver_ndrun : vdrun in
  let s1 = wr(s, 4023, vlen + 1) in
  let s2 = wr(s1, 4024, nvok) in
  let s3 = wr(s2, 4025, nvdots) in
  wr(s3, 4026, nvdrun);

fn close_arr(s:ints) -> ints =
  let sec = rd(s, 4001) in
  let kid = rd(s, 4022) in
  let is_dyn = (sec == 2 && kid == 3) ? 1 : 0 in
  let is_bsr = (sec == 1 && kid == 4) ? 1 : 0 in
  let nh_dyn = (is_dyn == 1) ? 1 : rd(s, 4011) in
  let no_dyn = (is_dyn == 1) ? 1 : rd(s, 4012) in
  let nh_bsr = (is_bsr == 1) ? 1 : rd(s, 4013) in
  let s1 = wr(s, 4017, 3) in
  let s2 = wr(s1, 4011, nh_dyn) in
  let s3 = wr(s2, 4012, no_dyn) in
  wr(s3, 4013, nh_bsr);

fn step_sol(s:ints, c:int, ap:int) -> ints =
  let sec = rd(s, 4001) in
  let skip = (is_ws(c) == 1 || c == 13 || c == 10) ? 1 : 0 in
  (skip == 1) ? s :
  (c == 35) ? wr(s, 4017, 1) :
  (c == 91) ? (
    let s1 = wr(s, 4018, ap + 1) in
    let s2 = wr(s1, 4019, 0) in
    wr(s2, 4017, 2)
  ) :
  (sec == 0) ? wr(s, 4000, 4) :
  (is_key_char(c) == 1) ? (
    let s1 = wr(s, 4020, ap) in
    let s2 = wr(s1, 4021, 1) in
    wr(s2, 4017, 4)
  ) :
  wr(s, 4000, 14);

fn step_sec(s:ints, c:int) -> ints =
  let slen = rd(s, 4019) in
  let st = rd(s, 4018) in
  (c == 10 || c == 13) ? wr(s, 4000, 2) :
  (c == 93) ? apply_section(s, classify_sec(s, st, slen)) :
  wr(s, 4019, slen + 1);

fn step_trail(s:ints, c:int) -> ints =
  (is_ws(c) == 1 || c == 13) ? s :
  (c == 35) ? wr(s, 4017, 1) :
  (c == 10) ? wr(s, 4017, 0) :
  wr(s, 4000, 14);

fn step_key(s:ints, c:int) -> ints =
  let kst = rd(s, 4020) in
  let klen = rd(s, 4021) in
  let kid = classify_key(s, kst, klen) in
  (c == 61) ? (
    let s1 = wr(s, 4022, kid) in
    wr(s1, 4017, 5)
  ) :
  (is_ws(c) == 1) ? (
    let s1 = wr(s, 4022, kid) in
    wr(s1, 4017, 6)
  ) :
  (is_key_char(c) == 1) ? wr(s, 4021, klen + 1) :
  wr(s, 4000, 14);

fn step_ws_eq(s:ints, c:int) -> ints =
  (is_ws(c) == 1) ? s :
  (c == 61) ? wr(s, 4017, 5) :
  wr(s, 4000, 14);

fn step_val_start(s:ints, c:int) -> ints =
  (is_ws(c) == 1) ? s :
  (c == 34) ? (
    let s1 = wr(s, 4023, 0) in
    let s2 = wr(s1, 4024, 1) in
    let s3 = wr(s2, 4025, 0) in
    let s4 = wr(s3, 4026, 0) in
    wr(s4, 4017, 7)
  ) :
  (c == 91) ? (
    let s1 = wr(s, 4027, 1) in
    let s2 = wr(s1, 4028, 0) in
    let s3 = wr(s2, 4029, 0) in
    wr(s3, 4017, 8)
  ) :
  (c == 10 || c == 13 || c == 35) ? wr(s, 4000, 14) :
  wr(s, 4017, 9);

fn step_str(s:ints, c:int) -> ints =
  (c == 10 || c == 13) ? wr(s, 4000, 3) :
  (c == 34) ? close_str(s) :
  str_char(s, c);

fn step_arr_rbrack(s:ints, nd:int) -> ints =
  let s1 = wr(s, 4027, nd) in
  (nd == 0) ? close_arr(s1) : s1;

fn step_arr_instr(s:ints, c:int) -> ints =
  (c == 10 || c == 13) ? wr(s, 4000, 3) :
  (c == 34) ? (
    let s1 = wr(s, 4028, 0) in
    wr(s1, 4029, 1)
  ) : s;

fn step_arr_outstr(s:ints, c:int, depth:int) -> ints =
  (c == 34) ? wr(s, 4028, 1) :
  (c == 35) ? wr(s, 4017, 10) :
  (c == 91) ? wr(s, 4027, depth + 1) :
  (c == 93) ? step_arr_rbrack(s, depth - 1) :
  s;

fn step_arr(s:ints, c:int) -> ints =
  let instr = rd(s, 4028) in
  let depth = rd(s, 4027) in
  (instr == 1) ? step_arr_instr(s, c) : step_arr_outstr(s, c, depth);

fn step_unq(s:ints, c:int) -> ints =
  (is_ws(c) == 1) ? wr(s, 4017, 3) :
  (c == 35) ? wr(s, 4017, 1) :
  (c == 10) ? wr(s, 4017, 0) :
  s;

fn dispatch_mode(s:ints, mode:int, c:int, ap:int) -> ints =
  (mode == 0) ? step_sol(s, c, ap) :
  (mode == 1) ? ((c == 10) ? wr(s, 4017, 0) : s) :
  (mode == 2) ? step_sec(s, c) :
  (mode == 3) ? step_trail(s, c) :
  (mode == 4) ? step_key(s, c) :
  (mode == 5) ? step_val_start(s, c) :
  (mode == 6) ? step_ws_eq(s, c) :
  (mode == 7) ? step_str(s, c) :
  (mode == 8) ? step_arr(s, c) :
  (mode == 9) ? step_unq(s, c) :
  (mode == 10) ? ((c == 10) ? wr(s, 4017, 8) : s) :
  wr(s, 4000, 14);

fn step_byte(s:ints, i:int, d:int) -> ints =
  let err = rd(s, 4000) in
  let pos = rd(s, 4015) in
  let n = rd(s, 4016) in
  let done = (err != 0 || pos >= n) ? 1 : 0 in
  let ap = 1000 + pos in
  let c = rd(s, ap) in
  let mode = rd(s, 4017) in
  (done == 1) ? s :
  let s1 = wr(s, 4015, pos + 1) in
  (is_ctrl_bad(c) == 1) ? wr(s1, 4000, 1) :
  dispatch_mode(s1, mode, c, ap);

fn finalize_code(s:ints) -> int =
  let err = rd(s, 4000) in
  let mode = rd(s, 4017) in
  let instr = rd(s, 4028) in
  let seen_proj = rd(s, 4003) in
  let has_name = rd(s, 4007) in
  let name_ok = rd(s, 4008) in
  let has_ver = rd(s, 4009) in
  let ver_ok = rd(s, 4010) in
  let has_dyn = rd(s, 4011) in
  let dyn_ok = rd(s, 4012) in
  let seen_bs = rd(s, 4002) in
  let bs_req = rd(s, 4013) in
  let bs_back = rd(s, 4014) in
  (err != 0) ? err :
  (mode == 2) ? 2 :
  (mode == 7) ? 3 :
  ((mode == 8 || mode == 10) && instr == 1) ? 3 :
  (mode == 8 || mode == 10) ? 14 :
  (mode == 4 || mode == 5 || mode == 6) ? 14 :
  (seen_proj == 0) ? 7 :
  (has_name == 0) ? 8 :
  (name_ok == 0) ? 9 :
  (has_ver == 0 && has_dyn == 0) ? 10 :
  (has_ver == 1 && ver_ok == 0) ? 11 :
  (has_dyn == 1 && dyn_ok == 0) ? 12 :
  (seen_bs == 1 && (bs_req == 0 || bs_back == 0)) ? 13 :
  0;

fn run_test_eval(s:ints, tidx:int, doc_len:int, expected:int) -> ints =
  let s1 = reset_state(s, doc_len) in
  let s2 = iterate(step_byte, doc_len, s1, 0) in
  let got = finalize_code(s2) in
  let ok = (got == expected) ? 1 : 0 in
  let s3 = wr(s2, 16 + tidx, ok) in
  wr(s3, 64 + tidx, got);

fn w8(s:ints, off:int, b0:int, b1:int, b2:int, b3:int, b4:int, b5:int, b6:int, b7:int) -> ints =
  let s0 = ints_set(s, off, b0) in
  let s1 = ints_set(s0, off + 1, b1) in
  let s2 = ints_set(s1, off + 2, b2) in
  let s3 = ints_set(s2, off + 3, b3) in
  let s4 = ints_set(s3, off + 4, b4) in
  let s5 = ints_set(s4, off + 5, b5) in
  let s6 = ints_set(s5, off + 6, b6) in
  ints_set(s6, off + 7, b7);

fn w4(s:ints, off:int, b0:int, b1:int, b2:int, b3:int) -> ints =
  let s0 = ints_set(s, off, b0) in
  let s1 = ints_set(s0, off + 1, b1) in
  let s2 = ints_set(s1, off + 2, b2) in
  ints_set(s2, off + 3, b3);

// T01_minimal_ver (len=42, expected=0)
fn run_T01_minimal_ver(s:ints) -> ints =
  let a0 = w8(s, 1000, 91, 112, 114, 111, 106, 101, 99, 116) in
  let a1 = w8(a0, 1008, 93, 10, 110, 97, 109, 101, 32, 61) in
  let a2 = w8(a1, 1016, 32, 34, 100, 101, 109, 111, 34, 10) in
  let a3 = w8(a2, 1024, 118, 101, 114, 115, 105, 111, 110, 32) in
  let a4 = w8(a3, 1032, 61, 32, 34, 48, 46, 49, 46, 48) in
  let a5 = ints_set(a4, 1040, 34) in
  let a6 = ints_set(a5, 1041, 10) in
  run_test_eval(a6, 0, 42, 0);

// T02_minimal_dyn (len=46, expected=0)
fn run_T02_minimal_dyn(s:ints) -> ints =
  let a0 = w8(s, 1000, 91, 112, 114, 111, 106, 101, 99, 116) in
  let a1 = w8(a0, 1008, 93, 10, 110, 97, 109, 101, 32, 61) in
  let a2 = w8(a1, 1016, 32, 34, 100, 101, 109, 111, 34, 10) in
  let a3 = w8(a2, 1024, 100, 121, 110, 97, 109, 105, 99, 32) in
  let a4 = w8(a3, 1032, 61, 32, 91, 34, 118, 101, 114, 115) in
  let a5 = w4(a4, 1040, 105, 111, 110, 34) in
  let a6 = ints_set(a5, 1044, 93) in
  let a7 = ints_set(a6, 1045, 10) in
  run_test_eval(a7, 1, 46, 0);

// T03_full_manifest (len=336, expected=0)
fn run_T03_full_manifest(s:ints) -> ints =
  let a0 = w8(s, 1000, 91, 98, 117, 105, 108, 100, 45, 115) in
  let a1 = w8(a0, 1008, 121, 115, 116, 101, 109, 93, 10, 114) in
  let a2 = w8(a1, 1016, 101, 113, 117, 105, 114, 101, 115, 32) in
  let a3 = w8(a2, 1024, 61, 32, 91, 34, 104, 97, 116, 99) in
  let a4 = w8(a3, 1032, 104, 108, 105, 110, 103, 34, 93, 10) in
  let a5 = w8(a4, 1040, 98, 117, 105, 108, 100, 45, 98, 97) in
  let a6 = w8(a5, 1048, 99, 107, 101, 110, 100, 32, 61, 32) in
  let a7 = w8(a6, 1056, 34, 104, 97, 116, 99, 104, 108, 105) in
  let a8 = w8(a7, 1064, 110, 103, 46, 98, 117, 105, 108, 100) in
  let a9 = w8(a8, 1072, 34, 10, 10, 91, 112, 114, 111, 106) in
  let a10 = w8(a9, 1080, 101, 99, 116, 93, 10, 110, 97, 109) in
  let a11 = w8(a10, 1088, 101, 32, 61, 32, 34, 109, 121, 45) in
  let a12 = w8(a11, 1096, 112, 107, 103, 34, 10, 118, 101, 114) in
  let a13 = w8(a12, 1104, 115, 105, 111, 110, 32, 61, 32, 34) in
  let a14 = w8(a13, 1112, 49, 46, 50, 46, 51, 34, 10, 114) in
  let a15 = w8(a14, 1120, 101, 113, 117, 105, 114, 101, 115, 45) in
  let a16 = w8(a15, 1128, 112, 121, 116, 104, 111, 110, 32, 61) in
  let a17 = w8(a16, 1136, 32, 34, 62, 61, 51, 46, 49, 49) in
  let a18 = w8(a17, 1144, 34, 10, 100, 101, 112, 101, 110, 100) in
  let a19 = w8(a18, 1152, 101, 110, 99, 105, 101, 115, 32, 61) in
  let a20 = w8(a19, 1160, 32, 91, 34, 104, 116, 116, 112, 120) in
  let a21 = w8(a20, 1168, 34, 93, 10, 10, 91, 112, 114, 111) in
  let a22 = w8(a21, 1176, 106, 101, 99, 116, 46, 117, 114, 108) in
  let a23 = w8(a22, 1184, 115, 93, 10, 104, 111, 109, 101, 32) in
  let a24 = w8(a23, 1192, 61, 32, 34, 104, 116, 116, 112, 115) in
  let a25 = w8(a24, 1200, 58, 47, 47, 101, 120, 97, 109, 112) in
  let a26 = w8(a25, 1208, 108, 101, 46, 99, 111, 109, 34, 10) in
  let a27 = w8(a26, 1216, 10, 91, 112, 114, 111, 106, 101, 99) in
  let a28 = w8(a27, 1224, 116, 46, 115, 99, 114, 105, 112, 116) in
  let a29 = w8(a28, 1232, 115, 93, 10, 99, 108, 105, 32, 61) in
  let a30 = w8(a29, 1240, 32, 34, 109, 121, 95, 112, 107, 103) in
  let a31 = w8(a30, 1248, 58, 109, 97, 105, 110, 34, 10, 10) in
  let a32 = w8(a31, 1256, 91, 112, 114, 111, 106, 101, 99, 116) in
  let a33 = w8(a32, 1264, 46, 111, 112, 116, 105, 111, 110, 97) in
  let a34 = w8(a33, 1272, 108, 45, 100, 101, 112, 101, 110, 100) in
  let a35 = w8(a34, 1280, 101, 110, 99, 105, 101, 115, 93, 10) in
  let a36 = w8(a35, 1288, 100, 101, 118, 32, 61, 32, 91, 34) in
  let a37 = w8(a36, 1296, 112, 121, 116, 101, 115, 116, 34, 93) in
  let a38 = w8(a37, 1304, 10, 10, 91, 116, 111, 111, 108, 46) in
  let a39 = w8(a38, 1312, 114, 117, 102, 102, 93, 10, 108, 105) in
  let a40 = w8(a39, 1320, 110, 101, 45, 108, 101, 110, 103, 116) in
  let a41 = w8(a40, 1328, 104, 32, 61, 32, 49, 48, 48, 10) in
  run_test_eval(a41, 2, 336, 0);

// T04_crlf (len=45, expected=0)
fn run_T04_crlf(s:ints) -> ints =
  let a0 = w8(s, 1000, 91, 112, 114, 111, 106, 101, 99, 116) in
  let a1 = w8(a0, 1008, 93, 13, 10, 110, 97, 109, 101, 32) in
  let a2 = w8(a1, 1016, 61, 32, 34, 100, 101, 109, 111, 34) in
  let a3 = w8(a2, 1024, 13, 10, 118, 101, 114, 115, 105, 111) in
  let a4 = w8(a3, 1032, 110, 32, 61, 32, 34, 49, 46, 48) in
  let a5 = w4(a4, 1040, 46, 48, 34, 13) in
  let a6 = ints_set(a5, 1044, 10) in
  run_test_eval(a6, 3, 45, 0);

// T05_comments (len=59, expected=0)
fn run_T05_comments(s:ints) -> ints =
  let a0 = w8(s, 1000, 35, 32, 116, 111, 112, 10, 91, 112) in
  let a1 = w8(a0, 1008, 114, 111, 106, 101, 99, 116, 93, 32) in
  let a2 = w8(a1, 1016, 35, 32, 104, 100, 114, 10, 110, 97) in
  let a3 = w8(a2, 1024, 109, 101, 32, 61, 32, 34, 100, 101) in
  let a4 = w8(a3, 1032, 109, 111, 34, 32, 35, 32, 110, 109) in
  let a5 = w8(a4, 1040, 10, 118, 101, 114, 115, 105, 111, 110) in
  let a6 = w8(a5, 1048, 32, 61, 32, 34, 50, 46, 51, 46) in
  let a7 = ints_set(a6, 1056, 52) in
  let a8 = ints_set(a7, 1057, 34) in
  let a9 = ints_set(a8, 1058, 10) in
  run_test_eval(a9, 4, 59, 0);

// T06_pep508_chars (len=52, expected=0)
fn run_T06_pep508_chars(s:ints) -> ints =
  let a0 = w8(s, 1000, 91, 112, 114, 111, 106, 101, 99, 116) in
  let a1 = w8(a0, 1008, 93, 10, 110, 97, 109, 101, 32, 61) in
  let a2 = w8(a1, 1016, 32, 34, 109, 121, 95, 112, 107, 103) in
  let a3 = w8(a2, 1024, 46, 118, 50, 45, 99, 111, 114, 101) in
  let a4 = w8(a3, 1032, 34, 10, 118, 101, 114, 115, 105, 111) in
  let a5 = w8(a4, 1040, 110, 32, 61, 32, 34, 48, 46, 48) in
  let a6 = w4(a5, 1048, 46, 49, 34, 10) in
  run_test_eval(a6, 5, 52, 0);

// T07_multiline_deps (len=118, expected=0)
fn run_T07_multiline_deps(s:ints) -> ints =
  let a0 = w8(s, 1000, 91, 112, 114, 111, 106, 101, 99, 116) in
  let a1 = w8(a0, 1008, 93, 10, 110, 97, 109, 101, 32, 61) in
  let a2 = w8(a1, 1016, 32, 34, 97, 112, 112, 34, 10, 118) in
  let a3 = w8(a2, 1024, 101, 114, 115, 105, 111, 110, 32, 61) in
  let a4 = w8(a3, 1032, 32, 34, 49, 46, 48, 46, 48, 34) in
  let a5 = w8(a4, 1040, 10, 114, 101, 113, 117, 105, 114, 101) in
  let a6 = w8(a5, 1048, 115, 45, 112, 121, 116, 104, 111, 110) in
  let a7 = w8(a6, 1056, 32, 61, 32, 34, 62, 61, 51, 46) in
  let a8 = w8(a7, 1064, 49, 48, 34, 10, 100, 101, 112, 101) in
  let a9 = w8(a8, 1072, 110, 100, 101, 110, 99, 105, 101, 115) in
  let a10 = w8(a9, 1080, 32, 61, 32, 91, 10, 32, 32, 34) in
  let a11 = w8(a10, 1088, 99, 108, 105, 99, 107, 34, 44, 32) in
  let a12 = w8(a11, 1096, 35, 32, 99, 108, 105, 10, 32, 32) in
  let a13 = w8(a12, 1104, 34, 112, 121, 100, 97, 110, 116, 105) in
  let a14 = w4(a13, 1112, 99, 34, 44, 10) in
  let a15 = ints_set(a14, 1116, 93) in
  let a16 = ints_set(a15, 1117, 10) in
  run_test_eval(a16, 6, 118, 0);

// T08_bs_after_proj (len=122, expected=0)
fn run_T08_bs_after_proj(s:ints) -> ints =
  let a0 = w8(s, 1000, 91, 112, 114, 111, 106, 101, 99, 116) in
  let a1 = w8(a0, 1008, 93, 10, 110, 97, 109, 101, 32, 61) in
  let a2 = w8(a1, 1016, 32, 34, 97, 112, 112, 34, 10, 118) in
  let a3 = w8(a2, 1024, 101, 114, 115, 105, 111, 110, 32, 61) in
  let a4 = w8(a3, 1032, 32, 34, 49, 46, 48, 46, 48, 34) in
  let a5 = w8(a4, 1040, 10, 91, 98, 117, 105, 108, 100, 45) in
  let a6 = w8(a5, 1048, 115, 121, 115, 116, 101, 109, 93, 10) in
  let a7 = w8(a6, 1056, 114, 101, 113, 117, 105, 114, 101, 115) in
  let a8 = w8(a7, 1064, 32, 61, 32, 91, 34, 115, 101, 116) in
  let a9 = w8(a8, 1072, 117, 112, 116, 111, 111, 108, 115, 34) in
  let a10 = w8(a9, 1080, 93, 10, 98, 117, 105, 108, 100, 45) in
  let a11 = w8(a10, 1088, 98, 97, 99, 107, 101, 110, 100, 32) in
  let a12 = w8(a11, 1096, 61, 32, 34, 115, 101, 116, 117, 112) in
  let a13 = w8(a12, 1104, 116, 111, 111, 108, 115, 46, 98, 117) in
  let a14 = w8(a13, 1112, 105, 108, 100, 95, 109, 101, 116, 97) in
  let a15 = ints_set(a14, 1120, 34) in
  let a16 = ints_set(a15, 1121, 10) in
  run_test_eval(a16, 7, 122, 0);

// T09_multi_tool (len=99, expected=0)
fn run_T09_multi_tool(s:ints) -> ints =
  let a0 = w8(s, 1000, 91, 112, 114, 111, 106, 101, 99, 116) in
  let a1 = w8(a0, 1008, 93, 10, 110, 97, 109, 101, 32, 61) in
  let a2 = w8(a1, 1016, 32, 34, 97, 112, 112, 34, 10, 118) in
  let a3 = w8(a2, 1024, 101, 114, 115, 105, 111, 110, 32, 61) in
  let a4 = w8(a3, 1032, 32, 34, 49, 46, 48, 46, 48, 34) in
  let a5 = w8(a4, 1040, 10, 91, 116, 111, 111, 108, 46, 114) in
  let a6 = w8(a5, 1048, 117, 102, 102, 93, 10, 108, 105, 110) in
  let a7 = w8(a6, 1056, 101, 45, 108, 101, 110, 103, 116, 104) in
  let a8 = w8(a7, 1064, 32, 61, 32, 56, 56, 10, 91, 116) in
  let a9 = w8(a8, 1072, 111, 111, 108, 46, 112, 121, 116, 101) in
  let a10 = w8(a9, 1080, 115, 116, 93, 10, 97, 100, 100, 111) in
  let a11 = w8(a10, 1088, 112, 116, 115, 32, 61, 32, 34, 45) in
  let a12 = ints_set(a11, 1096, 113) in
  let a13 = ints_set(a12, 1097, 34) in
  let a14 = ints_set(a13, 1098, 10) in
  run_test_eval(a14, 8, 99, 0);

// T10_tabs_spaces (len=51, expected=0)
fn run_T10_tabs_spaces(s:ints) -> ints =
  let a0 = w8(s, 1000, 32, 32, 91, 112, 114, 111, 106, 101) in
  let a1 = w8(a0, 1008, 99, 116, 93, 32, 32, 10, 110, 97) in
  let a2 = w8(a1, 1016, 109, 101, 9, 61, 9, 34, 97, 112) in
  let a3 = w8(a2, 1024, 112, 34, 32, 32, 10, 118, 101, 114) in
  let a4 = w8(a3, 1032, 115, 105, 111, 110, 32, 32, 61, 32) in
  let a5 = w8(a4, 1040, 32, 34, 49, 46, 50, 46, 51, 34) in
  let a6 = ints_set(a5, 1048, 32) in
  let a7 = ints_set(a6, 1049, 32) in
  let a8 = ints_set(a7, 1050, 10) in
  run_test_eval(a8, 9, 51, 0);

// T11_single_char_name (len=39, expected=0)
fn run_T11_single_char_name(s:ints) -> ints =
  let a0 = w8(s, 1000, 91, 112, 114, 111, 106, 101, 99, 116) in
  let a1 = w8(a0, 1008, 93, 10, 110, 97, 109, 101, 32, 61) in
  let a2 = w8(a1, 1016, 32, 34, 97, 34, 10, 118, 101, 114) in
  let a3 = w8(a2, 1024, 115, 105, 111, 110, 32, 61, 32, 34) in
  let a4 = w4(a3, 1032, 48, 46, 48, 46) in
  let a5 = ints_set(a4, 1036, 48) in
  let a6 = ints_set(a5, 1037, 34) in
  let a7 = ints_set(a6, 1038, 10) in
  run_test_eval(a7, 10, 39, 0);

// T12_digit_start_name (len=49, expected=0)
fn run_T12_digit_start_name(s:ints) -> ints =
  let a0 = w8(s, 1000, 91, 112, 114, 111, 106, 101, 99, 116) in
  let a1 = w8(a0, 1008, 93, 10, 110, 97, 109, 101, 32, 61) in
  let a2 = w8(a1, 1016, 32, 34, 51, 100, 45, 117, 116, 105) in
  let a3 = w8(a2, 1024, 108, 115, 34, 10, 118, 101, 114, 115) in
  let a4 = w8(a3, 1032, 105, 111, 110, 32, 61, 32, 34, 49) in
  let a5 = w8(a4, 1040, 48, 46, 50, 48, 46, 51, 48, 34) in
  let a6 = ints_set(a5, 1048, 10) in
  run_test_eval(a6, 11, 49, 0);

// T13_ver_and_dyn (len=62, expected=0)
fn run_T13_ver_and_dyn(s:ints) -> ints =
  let a0 = w8(s, 1000, 91, 112, 114, 111, 106, 101, 99, 116) in
  let a1 = w8(a0, 1008, 93, 10, 110, 97, 109, 101, 32, 61) in
  let a2 = w8(a1, 1016, 32, 34, 97, 112, 112, 34, 10, 118) in
  let a3 = w8(a2, 1024, 101, 114, 115, 105, 111, 110, 32, 61) in
  let a4 = w8(a3, 1032, 32, 34, 49, 46, 48, 46, 48, 34) in
  let a5 = w8(a4, 1040, 10, 100, 121, 110, 97, 109, 105, 99) in
  let a6 = w8(a5, 1048, 32, 61, 32, 91, 34, 114, 101, 97) in
  let a7 = w4(a6, 1056, 100, 109, 101, 34) in
  let a8 = ints_set(a7, 1060, 93) in
  let a9 = ints_set(a8, 1061, 10) in
  run_test_eval(a9, 12, 62, 0);

// T14_tool_bool (len=133, expected=0)
fn run_T14_tool_bool(s:ints) -> ints =
  let a0 = w8(s, 1000, 91, 112, 114, 111, 106, 101, 99, 116) in
  let a1 = w8(a0, 1008, 93, 10, 110, 97, 109, 101, 32, 61) in
  let a2 = w8(a1, 1016, 32, 34, 97, 112, 112, 34, 10, 118) in
  let a3 = w8(a2, 1024, 101, 114, 115, 105, 111, 110, 32, 61) in
  let a4 = w8(a3, 1032, 32, 34, 49, 46, 48, 46, 48, 34) in
  let a5 = w8(a4, 1040, 10, 91, 112, 114, 111, 106, 101, 99) in
  let a6 = w8(a5, 1048, 116, 46, 117, 114, 108, 115, 93, 10) in
  let a7 = w8(a6, 1056, 114, 101, 112, 111, 32, 61, 32, 34) in
  let a8 = w8(a7, 1064, 104, 116, 116, 112, 115, 58, 47, 47) in
  let a9 = w8(a8, 1072, 120, 46, 121, 34, 10, 91, 112, 114) in
  let a10 = w8(a9, 1080, 111, 106, 101, 99, 116, 46, 115, 99) in
  let a11 = w8(a10, 1088, 114, 105, 112, 116, 115, 93, 10, 114) in
  let a12 = w8(a11, 1096, 117, 110, 32, 61, 32, 34, 97, 58) in
  let a13 = w8(a12, 1104, 98, 34, 10, 91, 116, 111, 111, 108) in
  let a14 = w8(a13, 1112, 46, 109, 121, 112, 121, 93, 10, 115) in
  let a15 = w8(a14, 1120, 116, 114, 105, 99, 116, 32, 61, 32) in
  let a16 = w4(a15, 1128, 116, 114, 117, 101) in
  let a17 = ints_set(a16, 1132, 10) in
  run_test_eval(a17, 13, 133, 0);

// T15_empty (len=0, expected=7)
fn run_T15_empty(s:ints) -> ints =
  run_test_eval(s, 14, 0, 7);

// T16_comments_only (len=18, expected=7)
fn run_T16_comments_only(s:ints) -> ints =
  let a0 = w8(s, 1000, 35, 32, 106, 117, 115, 116, 32, 97) in
  let a1 = w8(a0, 1008, 32, 99, 111, 109, 109, 101, 110, 116) in
  let a2 = ints_set(a1, 1016, 10) in
  let a3 = ints_set(a2, 1017, 10) in
  run_test_eval(a3, 15, 18, 7);

// T17_bs_only (len=62, expected=7)
fn run_T17_bs_only(s:ints) -> ints =
  let a0 = w8(s, 1000, 91, 98, 117, 105, 108, 100, 45, 115) in
  let a1 = w8(a0, 1008, 121, 115, 116, 101, 109, 93, 10, 114) in
  let a2 = w8(a1, 1016, 101, 113, 117, 105, 114, 101, 115, 32) in
  let a3 = w8(a2, 1024, 61, 32, 91, 34, 102, 108, 105, 116) in
  let a4 = w8(a3, 1032, 34, 93, 10, 98, 117, 105, 108, 100) in
  let a5 = w8(a4, 1040, 45, 98, 97, 99, 107, 101, 110, 100) in
  let a6 = w8(a5, 1048, 32, 61, 32, 34, 102, 108, 105, 116) in
  let a7 = w4(a6, 1056, 46, 97, 112, 105) in
  let a8 = ints_set(a7, 1060, 34) in
  let a9 = ints_set(a8, 1061, 10) in
  run_test_eval(a9, 16, 62, 7);

// T18_missing_name (len=28, expected=8)
fn run_T18_missing_name(s:ints) -> ints =
  let a0 = w8(s, 1000, 91, 112, 114, 111, 106, 101, 99, 116) in
  let a1 = w8(a0, 1008, 93, 10, 118, 101, 114, 115, 105, 111) in
  let a2 = w8(a1, 1016, 110, 32, 61, 32, 34, 49, 46, 48) in
  let a3 = w4(a2, 1024, 46, 48, 34, 10) in
  run_test_eval(a3, 17, 28, 8);

// T19_missing_ver_dyn (len=23, expected=10)
fn run_T19_missing_ver_dyn(s:ints) -> ints =
  let a0 = w8(s, 1000, 91, 112, 114, 111, 106, 101, 99, 116) in
  let a1 = w8(a0, 1008, 93, 10, 110, 97, 109, 101, 32, 61) in
  let a2 = w4(a1, 1016, 32, 34, 97, 112) in
  let a3 = ints_set(a2, 1020, 112) in
  let a4 = ints_set(a3, 1021, 34) in
  let a5 = ints_set(a4, 1022, 10) in
  run_test_eval(a5, 18, 23, 10);

// T20_empty_name (len=38, expected=9)
fn run_T20_empty_name(s:ints) -> ints =
  let a0 = w8(s, 1000, 91, 112, 114, 111, 106, 101, 99, 116) in
  let a1 = w8(a0, 1008, 93, 10, 110, 97, 109, 101, 32, 61) in
  let a2 = w8(a1, 1016, 32, 34, 34, 10, 118, 101, 114, 115) in
  let a3 = w8(a2, 1024, 105, 111, 110, 32, 61, 32, 34, 49) in
  let a4 = w4(a3, 1032, 46, 48, 46, 48) in
  let a5 = ints_set(a4, 1036, 34) in
  let a6 = ints_set(a5, 1037, 10) in
  run_test_eval(a6, 19, 38, 9);

// T21_dash_name (len=42, expected=9)
fn run_T21_dash_name(s:ints) -> ints =
  let a0 = w8(s, 1000, 91, 112, 114, 111, 106, 101, 99, 116) in
  let a1 = w8(a0, 1008, 93, 10, 110, 97, 109, 101, 32, 61) in
  let a2 = w8(a1, 1016, 32, 34, 45, 98, 97, 100, 34, 10) in
  let a3 = w8(a2, 1024, 118, 101, 114, 115, 105, 111, 110, 32) in
  let a4 = w8(a3, 1032, 61, 32, 34, 49, 46, 48, 46, 48) in
  let a5 = ints_set(a4, 1040, 34) in
  let a6 = ints_set(a5, 1041, 10) in
  run_test_eval(a6, 20, 42, 9);

// T22_space_name (len=47, expected=9)
fn run_T22_space_name(s:ints) -> ints =
  let a0 = w8(s, 1000, 91, 112, 114, 111, 106, 101, 99, 116) in
  let a1 = w8(a0, 1008, 93, 10, 110, 97, 109, 101, 32, 61) in
  let a2 = w8(a1, 1016, 32, 34, 98, 97, 100, 32, 115, 112) in
  let a3 = w8(a2, 1024, 97, 99, 101, 34, 10, 118, 101, 114) in
  let a4 = w8(a3, 1032, 115, 105, 111, 110, 32, 61, 32, 34) in
  let a5 = w4(a4, 1040, 49, 46, 48, 46) in
  let a6 = ints_set(a5, 1044, 48) in
  let a7 = ints_set(a6, 1045, 34) in
  let a8 = ints_set(a7, 1046, 10) in
  run_test_eval(a8, 21, 47, 9);

// T23_at_name (len=45, expected=9)
fn run_T23_at_name(s:ints) -> ints =
  let a0 = w8(s, 1000, 91, 112, 114, 111, 106, 101, 99, 116) in
  let a1 = w8(a0, 1008, 93, 10, 110, 97, 109, 101, 32, 61) in
  let a2 = w8(a1, 1016, 32, 34, 98, 97, 100, 64, 112, 107) in
  let a3 = w8(a2, 1024, 103, 34, 10, 118, 101, 114, 115, 105) in
  let a4 = w8(a3, 1032, 111, 110, 32, 61, 32, 34, 49, 46) in
  let a5 = w4(a4, 1040, 48, 46, 48, 34) in
  let a6 = ints_set(a5, 1044, 10) in
  run_test_eval(a6, 22, 45, 9);

// T24_dot_name (len=45, expected=9)
fn run_T24_dot_name(s:ints) -> ints =
  let a0 = w8(s, 1000, 91, 112, 114, 111, 106, 101, 99, 116) in
  let a1 = w8(a0, 1008, 93, 10, 110, 97, 109, 101, 32, 61) in
  let a2 = w8(a1, 1016, 32, 34, 46, 104, 105, 100, 100, 101) in
  let a3 = w8(a2, 1024, 110, 34, 10, 118, 101, 114, 115, 105) in
  let a4 = w8(a3, 1032, 111, 110, 32, 61, 32, 34, 49, 46) in
  let a5 = w4(a4, 1040, 48, 46, 48, 34) in
  let a6 = ints_set(a5, 1044, 10) in
  run_test_eval(a6, 23, 45, 9);

// T25_ver_two_parts (len=39, expected=11)
fn run_T25_ver_two_parts(s:ints) -> ints =
  let a0 = w8(s, 1000, 91, 112, 114, 111, 106, 101, 99, 116) in
  let a1 = w8(a0, 1008, 93, 10, 110, 97, 109, 101, 32, 61) in
  let a2 = w8(a1, 1016, 32, 34, 97, 112, 112, 34, 10, 118) in
  let a3 = w8(a2, 1024, 101, 114, 115, 105, 111, 110, 32, 61) in
  let a4 = w4(a3, 1032, 32, 34, 49, 46) in
  let a5 = ints_set(a4, 1036, 50) in
  let a6 = ints_set(a5, 1037, 34) in
  let a7 = ints_set(a6, 1038, 10) in
  run_test_eval(a7, 24, 39, 11);

// T26_ver_alpha (len=39, expected=11)
fn run_T26_ver_alpha(s:ints) -> ints =
  let a0 = w8(s, 1000, 91, 112, 114, 111, 106, 101, 99, 116) in
  let a1 = w8(a0, 1008, 93, 10, 110, 97, 109, 101, 32, 61) in
  let a2 = w8(a1, 1016, 32, 34, 97, 112, 112, 34, 10, 118) in
  let a3 = w8(a2, 1024, 101, 114, 115, 105, 111, 110, 32, 61) in
  let a4 = w4(a3, 1032, 32, 34, 97, 98) in
  let a5 = ints_set(a4, 1036, 99) in
  let a6 = ints_set(a5, 1037, 34) in
  let a7 = ints_set(a6, 1038, 10) in
  run_test_eval(a7, 25, 39, 11);

// T27_ver_trailing_dot (len=40, expected=11)
fn run_T27_ver_trailing_dot(s:ints) -> ints =
  let a0 = w8(s, 1000, 91, 112, 114, 111, 106, 101, 99, 116) in
  let a1 = w8(a0, 1008, 93, 10, 110, 97, 109, 101, 32, 61) in
  let a2 = w8(a1, 1016, 32, 34, 97, 112, 112, 34, 10, 118) in
  let a3 = w8(a2, 1024, 101, 114, 115, 105, 111, 110, 32, 61) in
  let a4 = w8(a3, 1032, 32, 34, 49, 46, 50, 46, 34, 10) in
  run_test_eval(a4, 26, 40, 11);

// T28_ver_empty_mid (len=40, expected=11)
fn run_T28_ver_empty_mid(s:ints) -> ints =
  let a0 = w8(s, 1000, 91, 112, 114, 111, 106, 101, 99, 116) in
  let a1 = w8(a0, 1008, 93, 10, 110, 97, 109, 101, 32, 61) in
  let a2 = w8(a1, 1016, 32, 34, 97, 112, 112, 34, 10, 118) in
  let a3 = w8(a2, 1024, 101, 114, 115, 105, 111, 110, 32, 61) in
  let a4 = w8(a3, 1032, 32, 34, 49, 46, 46, 51, 34, 10) in
  run_test_eval(a4, 27, 40, 11);

// T29_bs_no_backend (len=79, expected=13)
fn run_T29_bs_no_backend(s:ints) -> ints =
  let a0 = w8(s, 1000, 91, 98, 117, 105, 108, 100, 45, 115) in
  let a1 = w8(a0, 1008, 121, 115, 116, 101, 109, 93, 10, 114) in
  let a2 = w8(a1, 1016, 101, 113, 117, 105, 114, 101, 115, 32) in
  let a3 = w8(a2, 1024, 61, 32, 91, 34, 104, 97, 116, 99) in
  let a4 = w8(a3, 1032, 104, 108, 105, 110, 103, 34, 93, 10) in
  let a5 = w8(a4, 1040, 91, 112, 114, 111, 106, 101, 99, 116) in
  let a6 = w8(a5, 1048, 93, 10, 110, 97, 109, 101, 32, 61) in
  let a7 = w8(a6, 1056, 32, 34, 97, 34, 10, 118, 101, 114) in
  let a8 = w8(a7, 1064, 115, 105, 111, 110, 32, 61, 32, 34) in
  let a9 = w4(a8, 1072, 49, 46, 48, 46) in
  let a10 = ints_set(a9, 1076, 48) in
  let a11 = ints_set(a10, 1077, 34) in
  let a12 = ints_set(a11, 1078, 10) in
  run_test_eval(a12, 28, 79, 13);

// T30_bs_no_requires (len=88, expected=13)
fn run_T30_bs_no_requires(s:ints) -> ints =
  let a0 = w8(s, 1000, 91, 98, 117, 105, 108, 100, 45, 115) in
  let a1 = w8(a0, 1008, 121, 115, 116, 101, 109, 93, 10, 98) in
  let a2 = w8(a1, 1016, 117, 105, 108, 100, 45, 98, 97, 99) in
  let a3 = w8(a2, 1024, 107, 101, 110, 100, 32, 61, 32, 34) in
  let a4 = w8(a3, 1032, 104, 97, 116, 99, 104, 108, 105, 110) in
  let a5 = w8(a4, 1040, 103, 46, 98, 117, 105, 108, 100, 34) in
  let a6 = w8(a5, 1048, 10, 91, 112, 114, 111, 106, 101, 99) in
  let a7 = w8(a6, 1056, 116, 93, 10, 110, 97, 109, 101, 32) in
  let a8 = w8(a7, 1064, 61, 32, 34, 97, 34, 10, 118, 101) in
  let a9 = w8(a8, 1072, 114, 115, 105, 111, 110, 32, 61, 32) in
  let a10 = w8(a9, 1080, 34, 49, 46, 48, 46, 48, 34, 10) in
  run_test_eval(a10, 29, 88, 13);

// T31_dup_project (len=49, expected=6)
fn run_T31_dup_project(s:ints) -> ints =
  let a0 = w8(s, 1000, 91, 112, 114, 111, 106, 101, 99, 116) in
  let a1 = w8(a0, 1008, 93, 10, 110, 97, 109, 101, 32, 61) in
  let a2 = w8(a1, 1016, 32, 34, 97, 34, 10, 118, 101, 114) in
  let a3 = w8(a2, 1024, 115, 105, 111, 110, 32, 61, 32, 34) in
  let a4 = w8(a3, 1032, 49, 46, 48, 46, 48, 34, 10, 91) in
  let a5 = w8(a4, 1040, 112, 114, 111, 106, 101, 99, 116, 93) in
  let a6 = ints_set(a5, 1048, 10) in
  run_test_eval(a6, 30, 49, 6);

// T32_dup_bs (len=67, expected=6)
fn run_T32_dup_bs(s:ints) -> ints =
  let a0 = w8(s, 1000, 91, 98, 117, 105, 108, 100, 45, 115) in
  let a1 = w8(a0, 1008, 121, 115, 116, 101, 109, 93, 10, 114) in
  let a2 = w8(a1, 1016, 101, 113, 117, 105, 114, 101, 115, 32) in
  let a3 = w8(a2, 1024, 61, 32, 91, 34, 97, 34, 93, 10) in
  let a4 = w8(a3, 1032, 98, 117, 105, 108, 100, 45, 98, 97) in
  let a5 = w8(a4, 1040, 99, 107, 101, 110, 100, 32, 61, 32) in
  let a6 = w8(a5, 1048, 34, 98, 34, 10, 91, 98, 117, 105) in
  let a7 = w8(a6, 1056, 108, 100, 45, 115, 121, 115, 116, 101) in
  let a8 = ints_set(a7, 1064, 109) in
  let a9 = ints_set(a8, 1065, 93) in
  let a10 = ints_set(a9, 1066, 10) in
  run_test_eval(a10, 31, 67, 6);

// T33_dup_urls (len=69, expected=6)
fn run_T33_dup_urls(s:ints) -> ints =
  let a0 = w8(s, 1000, 91, 112, 114, 111, 106, 101, 99, 116) in
  let a1 = w8(a0, 1008, 93, 10, 110, 97, 109, 101, 32, 61) in
  let a2 = w8(a1, 1016, 32, 34, 97, 34, 10, 118, 101, 114) in
  let a3 = w8(a2, 1024, 115, 105, 111, 110, 32, 61, 32, 34) in
  let a4 = w8(a3, 1032, 49, 46, 48, 46, 48, 34, 10, 91) in
  let a5 = w8(a4, 1040, 112, 114, 111, 106, 101, 99, 116, 46) in
  let a6 = w8(a5, 1048, 117, 114, 108, 115, 93, 10, 91, 112) in
  let a7 = w8(a6, 1056, 114, 111, 106, 101, 99, 116, 46, 117) in
  let a8 = w4(a7, 1064, 114, 108, 115, 93) in
  let a9 = ints_set(a8, 1068, 10) in
  run_test_eval(a9, 32, 69, 6);

// T34_dup_scripts (len=75, expected=6)
fn run_T34_dup_scripts(s:ints) -> ints =
  let a0 = w8(s, 1000, 91, 112, 114, 111, 106, 101, 99, 116) in
  let a1 = w8(a0, 1008, 93, 10, 110, 97, 109, 101, 32, 61) in
  let a2 = w8(a1, 1016, 32, 34, 97, 34, 10, 118, 101, 114) in
  let a3 = w8(a2, 1024, 115, 105, 111, 110, 32, 61, 32, 34) in
  let a4 = w8(a3, 1032, 49, 46, 48, 46, 48, 34, 10, 91) in
  let a5 = w8(a4, 1040, 112, 114, 111, 106, 101, 99, 116, 46) in
  let a6 = w8(a5, 1048, 115, 99, 114, 105, 112, 116, 115, 93) in
  let a7 = w8(a6, 1056, 10, 91, 112, 114, 111, 106, 101, 99) in
  let a8 = w8(a7, 1064, 116, 46, 115, 99, 114, 105, 112, 116) in
  let a9 = ints_set(a8, 1072, 115) in
  let a10 = ints_set(a9, 1073, 93) in
  let a11 = ints_set(a10, 1074, 10) in
  run_test_eval(a11, 33, 75, 6);

// T35_dup_optdeps (len=103, expected=6)
fn run_T35_dup_optdeps(s:ints) -> ints =
  let a0 = w8(s, 1000, 91, 112, 114, 111, 106, 101, 99, 116) in
  let a1 = w8(a0, 1008, 93, 10, 110, 97, 109, 101, 32, 61) in
  let a2 = w8(a1, 1016, 32, 34, 97, 34, 10, 118, 101, 114) in
  let a3 = w8(a2, 1024, 115, 105, 111, 110, 32, 61, 32, 34) in
  let a4 = w8(a3, 1032, 49, 46, 48, 46, 48, 34, 10, 91) in
  let a5 = w8(a4, 1040, 112, 114, 111, 106, 101, 99, 116, 46) in
  let a6 = w8(a5, 1048, 111, 112, 116, 105, 111, 110, 97, 108) in
  let a7 = w8(a6, 1056, 45, 100, 101, 112, 101, 110, 100, 101) in
  let a8 = w8(a7, 1064, 110, 99, 105, 101, 115, 93, 10, 91) in
  let a9 = w8(a8, 1072, 112, 114, 111, 106, 101, 99, 116, 46) in
  let a10 = w8(a9, 1080, 111, 112, 116, 105, 111, 110, 97, 108) in
  let a11 = w8(a10, 1088, 45, 100, 101, 112, 101, 110, 100, 101) in
  let a12 = w4(a11, 1096, 110, 99, 105, 101) in
  let a13 = ints_set(a12, 1100, 115) in
  let a14 = ints_set(a13, 1101, 93) in
  let a15 = ints_set(a14, 1102, 10) in
  run_test_eval(a15, 34, 103, 6);

// T36_unclosed_sec (len=38, expected=2)
fn run_T36_unclosed_sec(s:ints) -> ints =
  let a0 = w8(s, 1000, 91, 112, 114, 111, 106, 101, 99, 116) in
  let a1 = w8(a0, 1008, 10, 110, 97, 109, 101, 32, 61, 32) in
  let a2 = w8(a1, 1016, 34, 97, 34, 10, 118, 101, 114, 115) in
  let a3 = w8(a2, 1024, 105, 111, 110, 32, 61, 32, 34, 49) in
  let a4 = w4(a3, 1032, 46, 48, 46, 48) in
  let a5 = ints_set(a4, 1036, 34) in
  let a6 = ints_set(a5, 1037, 10) in
  run_test_eval(a6, 35, 38, 2);

// T37_unclosed_str (len=40, expected=3)
fn run_T37_unclosed_str(s:ints) -> ints =
  let a0 = w8(s, 1000, 91, 112, 114, 111, 106, 101, 99, 116) in
  let a1 = w8(a0, 1008, 93, 10, 110, 97, 109, 101, 32, 61) in
  let a2 = w8(a1, 1016, 32, 34, 102, 111, 111, 10, 118, 101) in
  let a3 = w8(a2, 1024, 114, 115, 105, 111, 110, 32, 61, 32) in
  let a4 = w8(a3, 1032, 34, 49, 46, 48, 46, 48, 34, 10) in
  run_test_eval(a4, 36, 40, 3);

// T38_bare_kv (len=52, expected=4)
fn run_T38_bare_kv(s:ints) -> ints =
  let a0 = w8(s, 1000, 110, 97, 109, 101, 32, 61, 32, 34) in
  let a1 = w8(a0, 1008, 102, 111, 111, 34, 10, 91, 112, 114) in
  let a2 = w8(a1, 1016, 111, 106, 101, 99, 116, 93, 10, 110) in
  let a3 = w8(a2, 1024, 97, 109, 101, 32, 61, 32, 34, 97) in
  let a4 = w8(a3, 1032, 34, 10, 118, 101, 114, 115, 105, 111) in
  let a5 = w8(a4, 1040, 110, 32, 61, 32, 34, 49, 46, 48) in
  let a6 = w4(a5, 1048, 46, 48, 34, 10) in
  run_test_eval(a6, 37, 52, 4);

// T39_unknown_sec (len=66, expected=5)
fn run_T39_unknown_sec(s:ints) -> ints =
  let a0 = w8(s, 1000, 91, 100, 101, 112, 101, 110, 100, 101) in
  let a1 = w8(a0, 1008, 110, 99, 105, 101, 115, 93, 10, 102) in
  let a2 = w8(a1, 1016, 111, 111, 32, 61, 32, 34, 49, 46) in
  let a3 = w8(a2, 1024, 48, 34, 10, 91, 112, 114, 111, 106) in
  let a4 = w8(a3, 1032, 101, 99, 116, 93, 10, 110, 97, 109) in
  let a5 = w8(a4, 1040, 101, 32, 61, 32, 34, 97, 34, 10) in
  let a6 = w8(a5, 1048, 118, 101, 114, 115, 105, 111, 110, 32) in
  let a7 = w8(a6, 1056, 61, 32, 34, 49, 46, 48, 46, 48) in
  let a8 = ints_set(a7, 1064, 34) in
  let a9 = ints_set(a8, 1065, 10) in
  run_test_eval(a9, 38, 66, 5);

// T40_ctrl_byte (len=40, expected=1)
fn run_T40_ctrl_byte(s:ints) -> ints =
  let a0 = w8(s, 1000, 91, 112, 114, 111, 106, 101, 99, 116) in
  let a1 = w8(a0, 1008, 93, 1, 10, 110, 97, 109, 101, 32) in
  let a2 = w8(a1, 1016, 61, 32, 34, 97, 34, 10, 118, 101) in
  let a3 = w8(a2, 1024, 114, 115, 105, 111, 110, 32, 61, 32) in
  let a4 = w8(a3, 1032, 34, 49, 46, 48, 46, 48, 34, 10) in
  run_test_eval(a4, 39, 40, 1);

// T41_del_byte (len=40, expected=1)
fn run_T41_del_byte(s:ints) -> ints =
  let a0 = w8(s, 1000, 91, 112, 114, 111, 106, 101, 99, 116) in
  let a1 = w8(a0, 1008, 93, 10, 110, 97, 109, 101, 32, 61) in
  let a2 = w8(a1, 1016, 32, 34, 97, 127, 34, 10, 118, 101) in
  let a3 = w8(a2, 1024, 114, 115, 105, 111, 110, 32, 61, 32) in
  let a4 = w8(a3, 1032, 34, 49, 46, 48, 46, 48, 34, 10) in
  run_test_eval(a4, 40, 40, 1);

// T42_unclosed_arr (len=59, expected=14)
fn run_T42_unclosed_arr(s:ints) -> ints =
  let a0 = w8(s, 1000, 91, 112, 114, 111, 106, 101, 99, 116) in
  let a1 = w8(a0, 1008, 93, 10, 110, 97, 109, 101, 32, 61) in
  let a2 = w8(a1, 1016, 32, 34, 97, 34, 10, 118, 101, 114) in
  let a3 = w8(a2, 1024, 115, 105, 111, 110, 32, 61, 32, 34) in
  let a4 = w8(a3, 1032, 49, 46, 48, 46, 48, 34, 10, 100) in
  let a5 = w8(a4, 1040, 101, 112, 101, 110, 100, 101, 110, 99) in
  let a6 = w8(a5, 1048, 105, 101, 115, 32, 61, 32, 91, 34) in
  let a7 = ints_set(a6, 1056, 120) in
  let a8 = ints_set(a7, 1057, 34) in
  let a9 = ints_set(a8, 1058, 10) in
  run_test_eval(a9, 41, 59, 14);

// T43_unclosed_arr_str (len=41, expected=3)
fn run_T43_unclosed_arr_str(s:ints) -> ints =
  let a0 = w8(s, 1000, 91, 112, 114, 111, 106, 101, 99, 116) in
  let a1 = w8(a0, 1008, 93, 10, 110, 97, 109, 101, 32, 61) in
  let a2 = w8(a1, 1016, 32, 34, 97, 34, 10, 100, 121, 110) in
  let a3 = w8(a2, 1024, 97, 109, 105, 99, 32, 61, 32, 91) in
  let a4 = w8(a3, 1032, 34, 118, 101, 114, 115, 105, 111, 110) in
  let a5 = ints_set(a4, 1040, 10) in
  run_test_eval(a5, 42, 41, 3);

// T44_empty_tool (len=47, expected=5)
fn run_T44_empty_tool(s:ints) -> ints =
  let a0 = w8(s, 1000, 91, 112, 114, 111, 106, 101, 99, 116) in
  let a1 = w8(a0, 1008, 93, 10, 110, 97, 109, 101, 32, 61) in
  let a2 = w8(a1, 1016, 32, 34, 97, 34, 10, 118, 101, 114) in
  let a3 = w8(a2, 1024, 115, 105, 111, 110, 32, 61, 32, 34) in
  let a4 = w8(a3, 1032, 49, 46, 48, 46, 48, 34, 10, 91) in
  let a5 = w4(a4, 1040, 116, 111, 111, 108) in
  let a6 = ints_set(a5, 1044, 46) in
  let a7 = ints_set(a6, 1045, 93) in
  let a8 = ints_set(a7, 1046, 10) in
  run_test_eval(a8, 43, 47, 5);

fn count_pass_step(s:ints, i:int, d:int) -> ints =
  let cur = rd(s, 2) in
  let ok = rd(s, 16 + i) in
  wr(s, 2, cur + ok);

fn main(s:ints) -> ints =
  let t0 = run_T01_minimal_ver(s) in
  let t1 = run_T02_minimal_dyn(t0) in
  let t2 = run_T03_full_manifest(t1) in
  let t3 = run_T04_crlf(t2) in
  let t4 = run_T05_comments(t3) in
  let t5 = run_T06_pep508_chars(t4) in
  let t6 = run_T07_multiline_deps(t5) in
  let t7 = run_T08_bs_after_proj(t6) in
  let t8 = run_T09_multi_tool(t7) in
  let t9 = run_T10_tabs_spaces(t8) in
  let t10 = run_T11_single_char_name(t9) in
  let t11 = run_T12_digit_start_name(t10) in
  let t12 = run_T13_ver_and_dyn(t11) in
  let t13 = run_T14_tool_bool(t12) in
  let t14 = run_T15_empty(t13) in
  let t15 = run_T16_comments_only(t14) in
  let t16 = run_T17_bs_only(t15) in
  let t17 = run_T18_missing_name(t16) in
  let t18 = run_T19_missing_ver_dyn(t17) in
  let t19 = run_T20_empty_name(t18) in
  let t20 = run_T21_dash_name(t19) in
  let t21 = run_T22_space_name(t20) in
  let t22 = run_T23_at_name(t21) in
  let t23 = run_T24_dot_name(t22) in
  let t24 = run_T25_ver_two_parts(t23) in
  let t25 = run_T26_ver_alpha(t24) in
  let t26 = run_T27_ver_trailing_dot(t25) in
  let t27 = run_T28_ver_empty_mid(t26) in
  let t28 = run_T29_bs_no_backend(t27) in
  let t29 = run_T30_bs_no_requires(t28) in
  let t30 = run_T31_dup_project(t29) in
  let t31 = run_T32_dup_bs(t30) in
  let t32 = run_T33_dup_urls(t31) in
  let t33 = run_T34_dup_scripts(t32) in
  let t34 = run_T35_dup_optdeps(t33) in
  let t35 = run_T36_unclosed_sec(t34) in
  let t36 = run_T37_unclosed_str(t35) in
  let t37 = run_T38_bare_kv(t36) in
  let t38 = run_T39_unknown_sec(t37) in
  let t39 = run_T40_ctrl_byte(t38) in
  let t40 = run_T41_del_byte(t39) in
  let t41 = run_T42_unclosed_arr(t40) in
  let t42 = run_T43_unclosed_arr_str(t41) in
  let t43 = run_T44_empty_tool(t42) in
  let z0 = wr(t43, 2, 0) in
  let z1 = iterate(count_pass_step, 44, z0, 0) in
  let passed = rd(z1, 2) in
  let failed = 44 - passed in
  let ok_all = (passed == 44) ? 1 : 0 in
  let r0 = wr(z1, 0, ok_all) in
  let r1 = wr(r0, 1, 44) in
  let r2 = wr(r1, 3, failed) in
  let r3 = wr(r2, 4, 1) in
  let r4 = wr(r3, 5, 1) in
  let r5 = wr(r4, 6, ok_all) in
  wr(r5, 7, 1346720822);
