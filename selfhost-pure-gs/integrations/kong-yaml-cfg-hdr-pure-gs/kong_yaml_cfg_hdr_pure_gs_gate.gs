// Pure-GS static zero-libc ELF64 validator for Kong declarative kong.yml DB-less API gateway configs.
// Allowlisted top-level keys (12):
//   0: _format_version, 1: _transform, 2: services, 3: routes,
//   4: plugins, 5: consumers, 6: certificates, 7: ca_certificates,
//   8: snis, 9: upstreams, 10: targets, 11: vaults

fn rd(s:ints, i:int) -> int = ints_get(s, i, 0);
fn wr(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);
fn wr_if(s:ints, cond:int, idx:int, val:int) -> ints = wr(s, cond == 1 ? idx : 7922, val);

fn is_lower(c:int) -> int = (c >= 97 && c <= 122) ? 1 : 0;
fn is_key_char(c:int) -> int = (is_lower(c) == 1 || c == 95) ? 1 : 0;
fn is_safe_ascii(c:int) -> int = (c >= 32 && c <= 126) ? 1 : 0;

fn match_key(s:ints, klen:int) -> int =
  let c0 = rd(s, 7800) in
  let c1 = rd(s, 7801) in
  let c2 = rd(s, 7802) in
  let c3 = rd(s, 7803) in
  let c4 = rd(s, 7804) in
  let c5 = rd(s, 7805) in
  let c6 = rd(s, 7806) in
  let c7 = rd(s, 7807) in
  let c8 = rd(s, 7808) in
  let c9 = rd(s, 7809) in
  let c10 = rd(s, 7810) in
  let c11 = rd(s, 7811) in
  let c12 = rd(s, 7812) in
  let c13 = rd(s, 7813) in
  let c14 = rd(s, 7814) in
  (klen == 15 && c0 == 95 && c1 == 102 && c2 == 111 && c3 == 114 && c4 == 109 && c5 == 97 && c6 == 116 && c7 == 95 && c8 == 118 && c9 == 101 && c10 == 114 && c11 == 115 && c12 == 105 && c13 == 111 && c14 == 110) ? 0 :
  (klen == 10 && c0 == 95 && c1 == 116 && c2 == 114 && c3 == 97 && c4 == 110 && c5 == 115 && c6 == 102 && c7 == 111 && c8 == 114 && c9 == 109) ? 1 :
  (klen == 8 && c0 == 115 && c1 == 101 && c2 == 114 && c3 == 118 && c4 == 105 && c5 == 99 && c6 == 101 && c7 == 115) ? 2 :
  (klen == 6 && c0 == 114 && c1 == 111 && c2 == 117 && c3 == 116 && c4 == 101 && c5 == 115) ? 3 :
  (klen == 7 && c0 == 112 && c1 == 108 && c2 == 117 && c3 == 103 && c4 == 105 && c5 == 110 && c6 == 115) ? 4 :
  (klen == 9 && c0 == 99 && c1 == 111 && c2 == 110 && c3 == 115 && c4 == 117 && c5 == 109 && c6 == 101 && c7 == 114 && c8 == 115) ? 5 :
  (klen == 12 && c0 == 99 && c1 == 101 && c2 == 114 && c3 == 116 && c4 == 105 && c5 == 102 && c6 == 105 && c7 == 99 && c8 == 97 && c9 == 116 && c10 == 101 && c11 == 115) ? 6 :
  (klen == 15 && c0 == 99 && c1 == 97 && c2 == 95 && c3 == 99 && c4 == 101 && c5 == 114 && c6 == 116 && c7 == 105 && c8 == 102 && c9 == 105 && c10 == 99 && c11 == 97 && c12 == 116 && c13 == 101 && c14 == 115) ? 7 :
  (klen == 4 && c0 == 115 && c1 == 110 && c2 == 105 && c3 == 115) ? 8 :
  (klen == 9 && c0 == 117 && c1 == 112 && c2 == 115 && c3 == 116 && c4 == 114 && c5 == 101 && c6 == 97 && c7 == 109 && c8 == 115) ? 9 :
  (klen == 7 && c0 == 116 && c1 == 97 && c2 == 114 && c3 == 103 && c4 == 101 && c5 == 116 && c6 == 115) ? 10 :
  (klen == 6 && c0 == 118 && c1 == 97 && c2 == 117 && c3 == 108 && c4 == 116 && c5 == 115) ? 11 :
  -1;

fn set_err_if(s:ints, cond:int, code:int) -> ints =
  let cur = rd(s, 7900) in
  let wr_code = (cond == 1 && cur == 0) ? 1 : 0 in
  let s1 = wr_if(s, wr_code, 7901, code) in
  wr_if(s1, cond, 7900, 1);

fn finalize_key_if(s:ints, cond:int) -> ints =
  let klen = rd(s, 7908) in
  let kid = cond == 1 ? match_key(s, klen) : -1 in
  let bad_key = (cond == 1 && kid < 0) ? 1 : 0 in
  let already = (cond == 1 && kid >= 0) ? rd(s, 7850 + kid) : 0 in
  let dup = (cond == 1 && kid >= 0 && already == 1) ? 1 : 0 in
  let ok_key = (cond == 1 && bad_key == 0 && dup == 0) ? 1 : 0 in
  let s1 = set_err_if(s, bad_key, 4) in
  let s2 = set_err_if(s1, dup, 5) in
  let s3 = wr_if(s2, (cond == 1 && kid >= 0) ? 1 : 0, 7850 + (kid >= 0 ? kid : 0), 1) in
  let s4 = wr_if(s3, ok_key, 7906, 1) in
  let s5 = wr_if(s4, cond, 7907, 0) in
  let s6 = wr_if(s5, cond, 7908, 0) in
  wr_if(s6, cond, 7910, 1);

fn scan_lf_cr(s:ints, c:int, act:int, cr:int, ink:int) -> ints =
  let is_lf = (act == 1 && c == 10) ? 1 : 0 in
  let is_bad_cr = (act == 1 && c != 10 && cr == 1) ? 1 : 0 in
  let is_cr = (act == 1 && c == 13 && cr == 0) ? 1 : 0 in
  let is_tab = (act == 1 && c == 9 && cr == 0) ? 1 : 0 in
  let is_ctl = (act == 1 && c != 10 && c != 13 && c != 9 && cr == 0 && is_safe_ascii(c) == 0) ? 1 : 0 in
  let s1 = set_err_if(s, (is_lf == 1 && ink == 1) ? 1 : 0, 6) in
  let s2 = set_err_if(s1, is_bad_cr, 2) in
  let s3 = set_err_if(s2, is_tab, 1) in
  let s4 = set_err_if(s3, is_ctl, 1) in
  let s5 = wr_if(s4, is_cr, 7905, 1) in
  let s6 = wr_if(s5, is_lf, 7903, 1) in
  let s7 = wr_if(s6, is_lf, 7904, 0) in
  let s8 = wr_if(s7, is_lf, 7905, 0) in
  let s9 = wr_if(s8, is_lf, 7907, 0) in
  let s10 = wr_if(s9, is_lf, 7908, 0) in
  let s11 = wr_if(s10, is_lf, 7909, 0) in
  wr_if(s11, is_lf, 7910, 0);

fn scan_norm(s:ints, c:int, norm:int, ls:int, sawk:int, ink:int, klen:int, ind:int, ac:int) -> ints =
  let ls_hash = (norm == 1 && ls == 1 && c == 35) ? 1 : 0 in
  let ls_sp = (norm == 1 && ls == 1 && c == 32) ? 1 : 0 in
  let ls_key = (norm == 1 && ls == 1 && is_key_char(c) == 1) ? 1 : 0 in
  let ls_bad = (norm == 1 && ls == 1 && c != 35 && c != 32 && is_key_char(c) == 0) ? 1 : 0 in
  let ink_colon = (norm == 1 && ls == 0 && ink == 1 && c == 58) ? 1 : 0 in
  let ink_char = (norm == 1 && ls == 0 && ink == 1 && is_key_char(c) == 1) ? 1 : 0 in
  let ink_ovf = (ink_char == 1 && klen >= 31) ? 1 : 0 in
  let ink_store = (ink_char == 1 && klen < 31) ? 1 : 0 in
  let ink_bad = (norm == 1 && ls == 0 && ink == 1 && c != 58 && is_key_char(c) == 0) ? 1 : 0 in
  let body = (norm == 1 && ls == 0 && ink == 0 && (ind == 1 || ac == 1)) ? 1 : 0 in
  let body_hash = (body == 1 && c == 35) ? 1 : 0 in
  let other_bad = (norm == 1 && ls == 0 && ink == 0 && ind == 0 && ac == 0) ? 1 : 0 in
  let s1 = set_err_if(s, (ls_sp == 1 && sawk == 0) ? 1 : 0, 7) in
  let s2 = set_err_if(s1, ls_bad, 3) in
  let s3 = set_err_if(s2, ink_ovf, 4) in
  let s4 = set_err_if(s3, ink_bad, 3) in
  let s5 = set_err_if(s4, other_bad, 8) in
  let s6 = wr_if(s5, ls_hash, 7903, 0) in
  let s7 = wr_if(s6, ls_hash, 7904, 1) in
  let s8 = wr_if(s7, ls_sp, 7903, 0) in
  let s9 = wr_if(s8, ls_sp, 7909, 1) in
  let s10 = wr_if(s9, ls_key, 7903, 0) in
  let s11 = wr_if(s10, ls_key, 7907, 1) in
  let s12 = wr_if(s11, ls_key, 7800, c) in
  let s13 = wr_if(s12, ls_key, 7908, 1) in
  let s14 = wr_if(s13, ink_store, 7800 + (klen < 31 ? klen : 0), c) in
  let s15 = wr_if(s14, ink_store, 7908, klen + 1) in
  let s16 = finalize_key_if(s15, ink_colon) in
  wr_if(s16, body_hash, 7904, 1);

fn scan_step(s:ints, i:int, ln:int) -> ints =
  let c = rd(s, i) in
  let err = rd(s, 7900) in
  let ls = rd(s, 7903) in
  let cm = rd(s, 7904) in
  let cr = rd(s, 7905) in
  let sawk = rd(s, 7906) in
  let ink = rd(s, 7907) in
  let klen = rd(s, 7908) in
  let ind = rd(s, 7909) in
  let ac = rd(s, 7910) in
  let act = (err == 0) ? 1 : 0 in
  let norm = (act == 1 && c != 10 && c != 13 && cr == 0 && is_safe_ascii(c) == 1 && cm == 0) ? 1 : 0 in
  let s1 = scan_norm(s, c, norm, ls, sawk, ink, klen, ind, ac) in
  scan_lf_cr(s1, c, act, cr, ink);

fn init_seen(s:ints, i:int, ln:int) -> ints = wr(s, 7850 + i, 0);
fn init_keybuf(s:ints, i:int, ln:int) -> ints = wr(s, 7800 + i, 0);

fn validate(s:ints, ln:int) -> ints =
  let bad_len = (ln < 1 || ln > 4096) ? 1 : 0 in
  let s0 = wr(s, 7900, 0) in
  let s1 = wr(s0, 7901, 0) in
  let s2 = wr(s1, 7903, 1) in
  let s3 = wr(s2, 7904, 0) in
  let s4 = wr(s3, 7905, 0) in
  let s5 = wr(s4, 7906, 0) in
  let s6 = wr(s5, 7907, 0) in
  let s7 = wr(s6, 7908, 0) in
  let s8 = wr(s7, 7909, 0) in
  let s9 = wr(s8, 7910, 0) in
  let s10 = iterate(init_seen, 12, s9, 12) in
  let s11 = iterate(init_keybuf, 32, s10, 32) in
  let run_ln = bad_len == 1 ? 0 : ln in
  let sf = iterate(scan_step, run_ln, s11, run_ln) in
  let end_cr = rd(sf, 7905) in
  let end_ink = rd(sf, 7907) in
  let end_err = rd(sf, 7900) in
  let end_sawk = rd(sf, 7906) in
  let ok = (bad_len == 0 && end_err == 0 && end_cr == 0 && end_ink == 0 && end_sawk == 1) ? 1 : 0 in
  wr(sf, 7902, ok);

fn run_case(s:ints, tid:int, ln:int, exp:int) -> ints =
  let sv = validate(s, ln) in
  let got = rd(sv, 7902) in
  let ok = (got == exp) ? 1 : 0 in
  wr(sv, 8000 + tid, ok);

fn p__format_version(s:ints, p:int) -> ints =
  let v0 = wr(s, p, 95) in
  let v1 = wr(v0, p+1, 102) in
  let v2 = wr(v1, p+2, 111) in
  let v3 = wr(v2, p+3, 114) in
  let v4 = wr(v3, p+4, 109) in
  let v5 = wr(v4, p+5, 97) in
  let v6 = wr(v5, p+6, 116) in
  let v7 = wr(v6, p+7, 95) in
  let v8 = wr(v7, p+8, 118) in
  let v9 = wr(v8, p+9, 101) in
  let v10 = wr(v9, p+10, 114) in
  let v11 = wr(v10, p+11, 115) in
  let v12 = wr(v11, p+12, 105) in
  let v13 = wr(v12, p+13, 111) in
  let v14 = wr(v13, p+14, 110) in
  wr(v14, p+15, 58);
fn p__transform(s:ints, p:int) -> ints =
  let v0 = wr(s, p, 95) in
  let v1 = wr(v0, p+1, 116) in
  let v2 = wr(v1, p+2, 114) in
  let v3 = wr(v2, p+3, 97) in
  let v4 = wr(v3, p+4, 110) in
  let v5 = wr(v4, p+5, 115) in
  let v6 = wr(v5, p+6, 102) in
  let v7 = wr(v6, p+7, 111) in
  let v8 = wr(v7, p+8, 114) in
  let v9 = wr(v8, p+9, 109) in
  wr(v9, p+10, 58);
fn p_services(s:ints, p:int) -> ints =
  let v0 = wr(s, p, 115) in
  let v1 = wr(v0, p+1, 101) in
  let v2 = wr(v1, p+2, 114) in
  let v3 = wr(v2, p+3, 118) in
  let v4 = wr(v3, p+4, 105) in
  let v5 = wr(v4, p+5, 99) in
  let v6 = wr(v5, p+6, 101) in
  let v7 = wr(v6, p+7, 115) in
  wr(v7, p+8, 58);
fn p_routes(s:ints, p:int) -> ints =
  let v0 = wr(s, p, 114) in
  let v1 = wr(v0, p+1, 111) in
  let v2 = wr(v1, p+2, 117) in
  let v3 = wr(v2, p+3, 116) in
  let v4 = wr(v3, p+4, 101) in
  let v5 = wr(v4, p+5, 115) in
  wr(v5, p+6, 58);
fn p_plugins(s:ints, p:int) -> ints =
  let v0 = wr(s, p, 112) in
  let v1 = wr(v0, p+1, 108) in
  let v2 = wr(v1, p+2, 117) in
  let v3 = wr(v2, p+3, 103) in
  let v4 = wr(v3, p+4, 105) in
  let v5 = wr(v4, p+5, 110) in
  let v6 = wr(v5, p+6, 115) in
  wr(v6, p+7, 58);
fn p_consumers(s:ints, p:int) -> ints =
  let v0 = wr(s, p, 99) in
  let v1 = wr(v0, p+1, 111) in
  let v2 = wr(v1, p+2, 110) in
  let v3 = wr(v2, p+3, 115) in
  let v4 = wr(v3, p+4, 117) in
  let v5 = wr(v4, p+5, 109) in
  let v6 = wr(v5, p+6, 101) in
  let v7 = wr(v6, p+7, 114) in
  let v8 = wr(v7, p+8, 115) in
  wr(v8, p+9, 58);
fn p_certificates(s:ints, p:int) -> ints =
  let v0 = wr(s, p, 99) in
  let v1 = wr(v0, p+1, 101) in
  let v2 = wr(v1, p+2, 114) in
  let v3 = wr(v2, p+3, 116) in
  let v4 = wr(v3, p+4, 105) in
  let v5 = wr(v4, p+5, 102) in
  let v6 = wr(v5, p+6, 105) in
  let v7 = wr(v6, p+7, 99) in
  let v8 = wr(v7, p+8, 97) in
  let v9 = wr(v8, p+9, 116) in
  let v10 = wr(v9, p+10, 101) in
  let v11 = wr(v10, p+11, 115) in
  wr(v11, p+12, 58);
fn p_ca_certificates(s:ints, p:int) -> ints =
  let v0 = wr(s, p, 99) in
  let v1 = wr(v0, p+1, 97) in
  let v2 = wr(v1, p+2, 95) in
  let v3 = wr(v2, p+3, 99) in
  let v4 = wr(v3, p+4, 101) in
  let v5 = wr(v4, p+5, 114) in
  let v6 = wr(v5, p+6, 116) in
  let v7 = wr(v6, p+7, 105) in
  let v8 = wr(v7, p+8, 102) in
  let v9 = wr(v8, p+9, 105) in
  let v10 = wr(v9, p+10, 99) in
  let v11 = wr(v10, p+11, 97) in
  let v12 = wr(v11, p+12, 116) in
  let v13 = wr(v12, p+13, 101) in
  let v14 = wr(v13, p+14, 115) in
  wr(v14, p+15, 58);
fn p_snis(s:ints, p:int) -> ints =
  let v0 = wr(s, p, 115) in
  let v1 = wr(v0, p+1, 110) in
  let v2 = wr(v1, p+2, 105) in
  let v3 = wr(v2, p+3, 115) in
  wr(v3, p+4, 58);
fn p_upstreams(s:ints, p:int) -> ints =
  let v0 = wr(s, p, 117) in
  let v1 = wr(v0, p+1, 112) in
  let v2 = wr(v1, p+2, 115) in
  let v3 = wr(v2, p+3, 116) in
  let v4 = wr(v3, p+4, 114) in
  let v5 = wr(v4, p+5, 101) in
  let v6 = wr(v5, p+6, 97) in
  let v7 = wr(v6, p+7, 109) in
  let v8 = wr(v7, p+8, 115) in
  wr(v8, p+9, 58);
fn p_targets(s:ints, p:int) -> ints =
  let v0 = wr(s, p, 116) in
  let v1 = wr(v0, p+1, 97) in
  let v2 = wr(v1, p+2, 114) in
  let v3 = wr(v2, p+3, 103) in
  let v4 = wr(v3, p+4, 101) in
  let v5 = wr(v4, p+5, 116) in
  let v6 = wr(v5, p+6, 115) in
  wr(v6, p+7, 58);
fn p_vaults(s:ints, p:int) -> ints =
  let v0 = wr(s, p, 118) in
  let v1 = wr(v0, p+1, 97) in
  let v2 = wr(v1, p+2, 117) in
  let v3 = wr(v2, p+3, 108) in
  let v4 = wr(v3, p+4, 116) in
  let v5 = wr(v4, p+5, 115) in
  wr(v5, p+6, 58);
fn p_sub_name(s:ints, p:int) -> ints =
  let v0 = wr(s, p, 32) in
  let v1 = wr(v0, p+1, 32) in
  let v2 = wr(v1, p+2, 45) in
  let v3 = wr(v2, p+3, 32) in
  let v4 = wr(v3, p+4, 110) in
  let v5 = wr(v4, p+5, 97) in
  let v6 = wr(v5, p+6, 109) in
  let v7 = wr(v6, p+7, 101) in
  let v8 = wr(v7, p+8, 58) in
  let v9 = wr(v8, p+9, 32) in
  let v10 = wr(v9, p+10, 115) in
  let v11 = wr(v10, p+11, 118) in
  let v12 = wr(v11, p+12, 99) in
  wr(v12, p+13, 10);
fn p_cmt(s:ints, p:int) -> ints =
  let v0 = wr(s, p, 35) in
  let v1 = wr(v0, p+1, 32) in
  let v2 = wr(v1, p+2, 104) in
  let v3 = wr(v2, p+3, 105) in
  wr(v3, p+4, 10);
fn p_foo(s:ints, p:int) -> ints =
  let v0 = wr(s, p, 102) in
  let v1 = wr(v0, p+1, 111) in
  let v2 = wr(v1, p+2, 111) in
  wr(v2, p+3, 58);
fn p_x1(s:ints, p:int) -> ints =
  let v0 = wr(s, p, 120) in
  let v1 = wr(v0, p+1, 58) in
  let v2 = wr(v1, p+2, 32) in
  wr(v2, p+3, 49);
fn p_val_ver(s:ints, p:int) -> ints =
  let v0 = wr(s, p, 32) in
  let v1 = wr(v0, p+1, 34) in
  let v2 = wr(v1, p+2, 51) in
  let v3 = wr(v2, p+3, 46) in
  let v4 = wr(v3, p+4, 48) in
  wr(v4, p+5, 34);
fn p_val_true(s:ints, p:int) -> ints =
  let v0 = wr(s, p, 32) in
  let v1 = wr(v0, p+1, 116) in
  let v2 = wr(v1, p+2, 114) in
  let v3 = wr(v2, p+3, 117) in
  wr(v3, p+4, 101);

fn run_g0(s:ints) -> ints =
  let t0_0 = p__format_version(s, 0) in
  let t0_1 = p_val_ver(t0_0, 16) in
  let r_0 = run_case(t0_1, 0, 22, 1) in
  let t1_0 = p__transform(r_0, 0) in
  let t1_1 = p_val_true(t1_0, 11) in
  let r_1 = run_case(t1_1, 1, 16, 1) in
  let t2_0 = p_services(r_1, 0) in
  let r_2 = run_case(t2_0, 2, 9, 1) in
  let t3_0 = p_routes(r_2, 0) in
  let r_3 = run_case(t3_0, 3, 7, 1) in
  let t4_0 = p_plugins(r_3, 0) in
  let r_4 = run_case(t4_0, 4, 8, 1) in
  let t5_0 = p_consumers(r_4, 0) in
  let r_5 = run_case(t5_0, 5, 10, 1) in
  let t6_0 = p_certificates(r_5, 0) in
  let r_6 = run_case(t6_0, 6, 13, 1) in
  let t7_0 = p_ca_certificates(r_6, 0) in
  let r_7 = run_case(t7_0, 7, 16, 1) in
  let t8_0 = p_snis(r_7, 0) in
  let r_8 = run_case(t8_0, 8, 5, 1) in
  let t9_0 = p_upstreams(r_8, 0) in
  let r_9 = run_case(t9_0, 9, 10, 1) in
  let t10_0 = p_targets(r_9, 0) in
  let r_10 = run_case(t10_0, 10, 8, 1) in
  let t11_0 = p_vaults(r_10, 0) in
  run_case(t11_0, 11, 7, 1);

fn run_g1(s:ints) -> ints =
  let t12_0 = p_cmt(s, 0) in
  let t12_1 = p__format_version(t12_0, 5) in
  let t12_2 = p_val_ver(t12_1, 21) in
  let t12_3 = wr(t12_2, 27, 10) in
  let r_12 = run_case(t12_3, 12, 28, 1) in
  let t13_0 = p_services(r_12, 0) in
  let t13_1 = wr(t13_0, 9, 13) in
  let t13_2 = wr(t13_1, 10, 10) in
  let t13_3 = p_routes(t13_2, 11) in
  let t13_4 = wr(t13_3, 18, 13) in
  let t13_5 = wr(t13_4, 19, 10) in
  let r_13 = run_case(t13_5, 13, 20, 1) in
  let t14_0 = wr(r_13, 0, 10) in
  let t14_1 = wr(t14_0, 1, 10) in
  let t14_2 = p_snis(t14_1, 2) in
  let t14_3 = wr(t14_2, 7, 10) in
  let t14_4 = wr(t14_3, 8, 10) in
  let r_14 = run_case(t14_4, 14, 9, 1) in
  let t15_0 = p_snis(r_14, 0) in
  let t15_1 = wr(t15_0, 5, 32) in
  let t15_2 = p_cmt(t15_1, 6) in
  let r_15 = run_case(t15_2, 15, 11, 1) in
  let t16_0 = p_services(r_15, 0) in
  let t16_1 = wr(t16_0, 9, 10) in
  let t16_2 = p_sub_name(t16_1, 10) in
  let r_16 = run_case(t16_2, 16, 24, 1) in
  let t17_0 = p_services(r_16, 0) in
  let t17_1 = wr(t17_0, 9, 10) in
  let t17_2 = p_sub_name(t17_1, 10) in
  let t17_3 = p_sub_name(t17_2, 24) in
  let r_17 = run_case(t17_3, 17, 38, 1) in
  let t18_0 = p_routes(r_17, 0) in
  let t18_1 = wr(t18_0, 7, 10) in
  let t18_2 = wr(t18_1, 8, 32) in
  let t18_3 = wr(t18_2, 9, 32) in
  let t18_4 = p_cmt(t18_3, 10) in
  let r_18 = run_case(t18_4, 18, 15, 1) in
  let t19_0 = p__format_version(r_18, 0) in
  let t19_1 = p_val_ver(t19_0, 16) in
  let t19_2 = wr(t19_1, 22, 10) in
  let t19_3 = p__transform(t19_2, 23) in
  let t19_4 = p_val_true(t19_3, 34) in
  let t19_5 = wr(t19_4, 39, 10) in
  let r_19 = run_case(t19_5, 19, 40, 1) in
  let t20_0 = p_plugins(r_19, 0) in
  let t20_1 = wr(t20_0, 8, 10) in
  let t20_2 = p_consumers(t20_1, 9) in
  let t20_3 = wr(t20_2, 19, 10) in
  let r_20 = run_case(t20_3, 20, 20, 1) in
  let t21_0 = p_certificates(r_20, 0) in
  let t21_1 = wr(t21_0, 13, 10) in
  let t21_2 = p_ca_certificates(t21_1, 14) in
  let t21_3 = wr(t21_2, 30, 10) in
  let r_21 = run_case(t21_3, 21, 31, 1) in
  let t22_0 = p_upstreams(r_21, 0) in
  let t22_1 = wr(t22_0, 10, 10) in
  let t22_2 = p_targets(t22_1, 11) in
  let t22_3 = wr(t22_2, 19, 10) in
  let t22_4 = p_vaults(t22_3, 20) in
  let t22_5 = wr(t22_4, 27, 10) in
  let r_22 = run_case(t22_5, 22, 28, 1) in
  let t23_0 = p_services(r_22, 0) in
  let t23_1 = wr(t23_0, 9, 13) in
  let t23_2 = wr(t23_1, 10, 10) in
  let t23_3 = p_sub_name(t23_2, 11) in
  let t23_4 = p_cmt(t23_3, 25) in
  run_case(t23_4, 23, 30, 1);

fn run_g2(s:ints) -> ints =
  let r_24 = run_case(s, 24, 0, 0) in
  let r_25 = run_case(r_24, 25, 4097, 0) in
  let t26_0 = p_cmt(r_25, 0) in
  let r_26 = run_case(t26_0, 26, 5, 0) in
  let t27_0 = p_foo(r_26, 0) in
  let r_27 = run_case(t27_0, 27, 4, 0) in
  let t28_0 = p_x1(r_27, 0) in
  let r_28 = run_case(t28_0, 28, 4, 0) in
  let t29_0 = p_snis(r_28, 0) in
  let t29_1 = wr(t29_0, 5, 10) in
  let t29_2 = p_snis(t29_1, 6) in
  let t29_3 = wr(t29_2, 11, 10) in
  let r_29 = run_case(t29_3, 29, 12, 0) in
  let t30_0 = p__format_version(r_29, 0) in
  let t30_1 = wr(t30_0, 16, 10) in
  let t30_2 = p__format_version(t30_1, 17) in
  let t30_3 = wr(t30_2, 33, 10) in
  let r_30 = run_case(t30_3, 30, 34, 0) in
  let t31_0 = p_services(r_30, 0) in
  let t31_1 = wr(t31_0, 9, 10) in
  let t31_2 = p_routes(t31_1, 10) in
  let t31_3 = wr(t31_2, 17, 10) in
  let t31_4 = p_services(t31_3, 18) in
  let t31_5 = wr(t31_4, 27, 10) in
  let r_31 = run_case(t31_5, 31, 28, 0) in
  let t32_0 = p_upstreams(r_31, 0) in
  let t32_1 = wr(t32_0, 10, 10) in
  let t32_2 = p_upstreams(t32_1, 11) in
  let t32_3 = wr(t32_2, 21, 10) in
  let r_32 = run_case(t32_3, 32, 22, 0) in
  let t33_0 = p_plugins(r_32, 0) in
  let t33_1 = wr(t33_0, 8, 10) in
  let t33_2 = p_plugins(t33_1, 9) in
  let t33_3 = wr(t33_2, 17, 10) in
  let r_33 = run_case(t33_3, 33, 18, 0) in
  let t34_0 = p_sub_name(r_33, 0) in
  let r_34 = run_case(t34_0, 34, 14, 0) in
  let t35_0 = wr(r_34, 0, 115) in
  let t35_1 = wr(t35_0, 1, 110) in
  let t35_2 = wr(t35_1, 2, 105) in
  let t35_3 = wr(t35_2, 3, 115) in
  let t35_4 = wr(t35_3, 4, 10) in
  run_case(t35_4, 35, 5, 0);

fn run_g3(s:ints) -> ints =
  let t36_0 = p_snis(s, 0) in
  let t36_1 = wr(t36_0, 5, 10) in
  let t36_2 = wr(t36_1, 6, 9) in
  let t36_3 = wr(t36_2, 7, 105) in
  let t36_4 = wr(t36_3, 8, 100) in
  let t36_5 = wr(t36_4, 9, 58) in
  let t36_6 = wr(t36_5, 10, 10) in
  let r_36 = run_case(t36_6, 36, 11, 0) in
  let t37_0 = p_snis(r_36, 0) in
  let t37_1 = wr(t37_0, 5, 9) in
  let r_37 = run_case(t37_1, 37, 6, 0) in
  let t38_0 = wr(r_37, 0, 13) in
  let t38_1 = p_snis(t38_0, 1) in
  let r_38 = run_case(t38_1, 38, 6, 0) in
  let t39_0 = p_snis(r_38, 0) in
  let t39_1 = wr(t39_0, 5, 13) in
  let r_39 = run_case(t39_1, 39, 6, 0) in
  let t40_0 = p_snis(r_39, 0) in
  let t40_1 = wr(t40_0, 5, 0) in
  let r_40 = run_case(t40_1, 40, 6, 0) in
  let t41_0 = p_snis(r_40, 0) in
  let t41_1 = wr(t41_0, 5, 7) in
  let r_41 = run_case(t41_1, 41, 6, 0) in
  let t42_0 = p_snis(r_41, 0) in
  let t42_1 = wr(t42_0, 5, 127) in
  let r_42 = run_case(t42_1, 42, 6, 0) in
  let t43_0 = p_snis(r_42, 0) in
  let t43_1 = wr(t43_0, 5, 128) in
  let r_43 = run_case(t43_1, 43, 6, 0) in
  let t44_0 = wr(r_43, 0, 115) in
  let t44_1 = wr(t44_0, 1, 110) in
  let t44_2 = wr(t44_1, 2, 105) in
  let t44_3 = wr(t44_2, 3, 115) in
  let r_44 = run_case(t44_3, 44, 4, 0) in
  let t45_0 = wr(r_44, 0, 58) in
  let r_45 = run_case(t45_0, 45, 1, 0) in
  let t46_0 = wr(r_45, 0, 45) in
  let t46_1 = wr(t46_0, 1, 32) in
  let t46_2 = p_snis(t46_1, 2) in
  let r_46 = run_case(t46_2, 46, 7, 0) in
  let t47_0 = wr(r_46, 0, 83) in
  let t47_1 = wr(t47_0, 1, 78) in
  let t47_2 = wr(t47_1, 2, 73) in
  let t47_3 = wr(t47_2, 3, 83) in
  let t47_4 = wr(t47_3, 4, 58) in
  run_case(t47_4, 47, 5, 0);

fn sum_step(s:ints, i:int, ln:int) -> ints =
  let cur = rd(s, 7923) in
  let v = rd(s, 8000 + i) in
  wr(s, 7923, cur + v);

fn sum_pass(s:ints) -> ints =
  let s0 = wr(s, 7923, 0) in
  iterate(sum_step, 48, s0, 48);

fn run_tests(s:ints) -> ints =
  let g0 = run_g0(s) in
  let g1 = run_g1(g0) in
  let g2 = run_g2(g1) in
  let g3 = run_g3(g2) in
  let g4 = sum_pass(g3) in
  let total = 48 in
  let passed = rd(g4, 7923) in
  let failed = total - passed in
  let ok_all = (failed == 0) ? 1 : 0 in
  let r0 = wr(g4, 7936, 1263488583) in
  let r1 = wr(r0, 7937, passed) in
  let r2 = wr(r1, 7938, total) in
  let r3 = wr(r2, 7939, failed) in
  let r4 = wr(r3, 7940, ok_all) in
  let r5 = wr(r4, 7941, 0) in
  let r6 = wr(r5, 7942, 0) in
  wr(r6, 7943, 0);

fn main(s:ints) -> ints = run_tests(s);
