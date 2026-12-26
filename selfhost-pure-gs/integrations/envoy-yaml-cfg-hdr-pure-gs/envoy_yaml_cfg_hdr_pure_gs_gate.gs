// Pure-GS static zero-libc ELF64 validator for Envoy Proxy envoy.yaml bootstrap configs.
// Allowlisted top-level keys (11):
//   0: node, 1: static_resources, 2: dynamic_resources, 3: admin,
//   4: stats_config, 5: stats_sinks, 6: tracing, 7: layered_runtime,
//   8: overload_manager, 9: watchdog, 10: flags_path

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
  let c15 = rd(s, 7815) in
  let c16 = rd(s, 7816) in
  (klen == 4 && c0 == 110 && c1 == 111 && c2 == 100 && c3 == 101) ? 0 :
  (klen == 5 && c0 == 97 && c1 == 100 && c2 == 109 && c3 == 105 && c4 == 110) ? 3 :
  (klen == 7 && c0 == 116 && c1 == 114 && c2 == 97 && c3 == 99 && c4 == 105 && c5 == 110 && c6 == 103) ? 6 :
  (klen == 8 && c0 == 119 && c1 == 97 && c2 == 116 && c3 == 99 && c4 == 104 && c5 == 100 && c6 == 111 && c7 == 103) ? 9 :
  (klen == 10 && c0 == 102 && c1 == 108 && c2 == 97 && c3 == 103 && c4 == 115 && c5 == 95 && c6 == 112 && c7 == 97 && c8 == 116 && c9 == 104) ? 10 :
  (klen == 11 && c0 == 115 && c1 == 116 && c2 == 97 && c3 == 116 && c4 == 115 && c5 == 95 && c6 == 115 && c7 == 105 && c8 == 110 && c9 == 107 && c10 == 115) ? 5 :
  (klen == 12 && c0 == 115 && c1 == 116 && c2 == 97 && c3 == 116 && c4 == 115 && c5 == 95 && c6 == 99 && c7 == 111 && c8 == 110 && c9 == 102 && c10 == 105 && c11 == 103) ? 4 :
  (klen == 15 && c0 == 108 && c1 == 97 && c2 == 121 && c3 == 101 && c4 == 114 && c5 == 101 && c6 == 100 && c7 == 95 && c8 == 114 && c9 == 117 && c10 == 110 && c11 == 116 && c12 == 105 && c13 == 109 && c14 == 101) ? 7 :
  (klen == 16 && c0 == 115 && c1 == 116 && c2 == 97 && c3 == 116 && c4 == 105 && c5 == 99 && c6 == 95 && c7 == 114 && c8 == 101 && c9 == 115 && c10 == 111 && c11 == 117 && c12 == 114 && c13 == 99 && c14 == 101 && c15 == 115) ? 1 :
  (klen == 16 && c0 == 111 && c1 == 118 && c2 == 101 && c3 == 114 && c4 == 108 && c5 == 111 && c6 == 97 && c7 == 100 && c8 == 95 && c9 == 109 && c10 == 97 && c11 == 110 && c12 == 97 && c13 == 103 && c14 == 101 && c15 == 114) ? 8 :
  (klen == 17 && c0 == 100 && c1 == 121 && c2 == 110 && c3 == 97 && c4 == 109 && c5 == 105 && c6 == 99 && c7 == 95 && c8 == 114 && c9 == 101 && c10 == 115 && c11 == 111 && c12 == 117 && c13 == 114 && c14 == 99 && c15 == 101 && c16 == 115) ? 2 :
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
  let s10 = iterate(init_seen, 11, s9, 11) in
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

fn p_node(s:ints, p:int) -> ints =
  let a = wr(s, p, 110) in let b = wr(a, p+1, 111) in let c = wr(b, p+2, 100) in
  let d = wr(c, p+3, 101) in wr(d, p+4, 58);
fn p_admin(s:ints, p:int) -> ints =
  let a = wr(s, p, 97) in let b = wr(a, p+1, 100) in let c = wr(b, p+2, 109) in
  let d = wr(c, p+3, 105) in let e = wr(d, p+4, 110) in wr(e, p+5, 58);
fn p_tracing(s:ints, p:int) -> ints =
  let a = wr(s, p, 116) in let b = wr(a, p+1, 114) in let c = wr(b, p+2, 97) in
  let d = wr(c, p+3, 99) in let e = wr(d, p+4, 105) in let f = wr(e, p+5, 110) in
  let g = wr(f, p+6, 103) in wr(g, p+7, 58);
fn p_watchdog(s:ints, p:int) -> ints =
  let a = wr(s, p, 119) in let b = wr(a, p+1, 97) in let c = wr(b, p+2, 116) in
  let d = wr(c, p+3, 99) in let e = wr(d, p+4, 104) in let f = wr(e, p+5, 100) in
  let g = wr(f, p+6, 111) in let h = wr(g, p+7, 103) in wr(h, p+8, 58);
fn p_flags_path(s:ints, p:int) -> ints =
  let a = wr(s, p, 102) in let b = wr(a, p+1, 108) in let c = wr(b, p+2, 97) in
  let d = wr(c, p+3, 103) in let e = wr(d, p+4, 115) in let f = wr(e, p+5, 95) in
  let g = wr(f, p+6, 112) in let h = wr(g, p+7, 97) in let i = wr(h, p+8, 116) in
  let j = wr(i, p+9, 104) in wr(j, p+10, 58);
fn p_stats_sinks(s:ints, p:int) -> ints =
  let a = wr(s, p, 115) in let b = wr(a, p+1, 116) in let c = wr(b, p+2, 97) in
  let d = wr(c, p+3, 116) in let e = wr(d, p+4, 115) in let f = wr(e, p+5, 95) in
  let g = wr(f, p+6, 115) in let h = wr(g, p+7, 105) in let i = wr(h, p+8, 110) in
  let j = wr(i, p+9, 107) in let k = wr(j, p+10, 115) in wr(k, p+11, 58);
fn p_stats_config(s:ints, p:int) -> ints =
  let a = wr(s, p, 115) in let b = wr(a, p+1, 116) in let c = wr(b, p+2, 97) in
  let d = wr(c, p+3, 116) in let e = wr(d, p+4, 115) in let f = wr(e, p+5, 95) in
  let g = wr(f, p+6, 99) in let h = wr(g, p+7, 111) in let i = wr(h, p+8, 110) in
  let j = wr(i, p+9, 102) in let k = wr(j, p+10, 105) in let l = wr(k, p+11, 103) in
  wr(l, p+12, 58);
fn p_layered_runtime(s:ints, p:int) -> ints =
  let a = wr(s, p, 108) in let b = wr(a, p+1, 97) in let c = wr(b, p+2, 121) in
  let d = wr(c, p+3, 101) in let e = wr(d, p+4, 114) in let f = wr(e, p+5, 101) in
  let g = wr(f, p+6, 100) in let h = wr(g, p+7, 95) in let i = wr(h, p+8, 114) in
  let j = wr(i, p+9, 117) in let k = wr(j, p+10, 110) in let l = wr(k, p+11, 116) in
  let m = wr(l, p+12, 105) in let n = wr(m, p+13, 109) in let o = wr(n, p+14, 101) in
  wr(o, p+15, 58);
fn p_static_resources(s:ints, p:int) -> ints =
  let a = wr(s, p, 115) in let b = wr(a, p+1, 116) in let c = wr(b, p+2, 97) in
  let d = wr(c, p+3, 116) in let e = wr(d, p+4, 105) in let f = wr(e, p+5, 99) in
  let g = wr(f, p+6, 95) in let h = wr(g, p+7, 114) in let i = wr(h, p+8, 101) in
  let j = wr(i, p+9, 115) in let k = wr(j, p+10, 111) in let l = wr(k, p+11, 117) in
  let m = wr(l, p+12, 114) in let n = wr(m, p+13, 99) in let o = wr(n, p+14, 101) in
  let q = wr(o, p+15, 115) in wr(q, p+16, 58);
fn p_overload_manager(s:ints, p:int) -> ints =
  let a = wr(s, p, 111) in let b = wr(a, p+1, 118) in let c = wr(b, p+2, 101) in
  let d = wr(c, p+3, 114) in let e = wr(d, p+4, 108) in let f = wr(e, p+5, 111) in
  let g = wr(f, p+6, 97) in let h = wr(g, p+7, 100) in let i = wr(h, p+8, 95) in
  let j = wr(i, p+9, 109) in let k = wr(j, p+10, 97) in let l = wr(k, p+11, 110) in
  let m = wr(l, p+12, 97) in let n = wr(m, p+13, 103) in let o = wr(n, p+14, 101) in
  let q = wr(o, p+15, 114) in wr(q, p+16, 58);
fn p_dynamic_resources(s:ints, p:int) -> ints =
  let a = wr(s, p, 100) in let b = wr(a, p+1, 121) in let c = wr(b, p+2, 110) in
  let d = wr(c, p+3, 97) in let e = wr(d, p+4, 109) in let f = wr(e, p+5, 105) in
  let g = wr(f, p+6, 99) in let h = wr(g, p+7, 95) in let i = wr(h, p+8, 114) in
  let j = wr(i, p+9, 101) in let k = wr(j, p+10, 115) in let l = wr(k, p+11, 111) in
  let m = wr(l, p+12, 117) in let n = wr(m, p+13, 114) in let o = wr(n, p+14, 99) in
  let q = wr(o, p+15, 101) in let r = wr(q, p+16, 115) in wr(r, p+17, 58);
fn p_sub_id(s:ints, p:int) -> ints =
  let a = wr(s, p, 32) in let b = wr(a, p+1, 32) in let c = wr(b, p+2, 105) in
  let d = wr(c, p+3, 100) in let e = wr(d, p+4, 58) in let f = wr(e, p+5, 32) in
  let g = wr(f, p+6, 97) in wr(g, p+7, 10);
fn p_cmt(s:ints, p:int) -> ints =
  let a = wr(s, p, 35) in let b = wr(a, p+1, 32) in let c = wr(b, p+2, 104) in
  let d = wr(c, p+3, 105) in wr(d, p+4, 10);
fn p_foo(s:ints, p:int) -> ints =
  let a = wr(s, p, 102) in let b = wr(a, p+1, 111) in let c = wr(b, p+2, 111) in
  wr(c, p+3, 58);
fn p_x1(s:ints, p:int) -> ints =
  let a = wr(s, p, 120) in let b = wr(a, p+1, 58) in let c = wr(b, p+2, 32) in
  wr(c, p+3, 49);
fn p_val_path(s:ints, p:int) -> ints =
  let a = wr(s, p, 32) in let b = wr(a, p+1, 47) in wr(b, p+2, 120);

fn run_g0(s:ints) -> ints =
  let s0 = p_node(s, 0) in let s1 = run_case(s0, 0, 5, 1) in
  let s2 = p_static_resources(s1, 0) in let s3 = run_case(s2, 1, 17, 1) in
  let s4 = p_dynamic_resources(s3, 0) in let s5 = run_case(s4, 2, 18, 1) in
  let s6 = p_admin(s5, 0) in let s7 = run_case(s6, 3, 6, 1) in
  let s8 = p_stats_config(s7, 0) in let s9 = run_case(s8, 4, 13, 1) in
  let s10 = p_stats_sinks(s9, 0) in let s11 = run_case(s10, 5, 12, 1) in
  let s12 = p_tracing(s11, 0) in let s13 = run_case(s12, 6, 8, 1) in
  let s14 = p_layered_runtime(s13, 0) in let s15 = run_case(s14, 7, 16, 1) in
  let s16 = p_overload_manager(s15, 0) in let s17 = run_case(s16, 8, 17, 1) in
  let s18 = p_watchdog(s17, 0) in let s19 = run_case(s18, 9, 9, 1) in
  let s20 = p_flags_path(s19, 0) in let s21 = p_val_path(s20, 11) in let s22 = run_case(s21, 10, 14, 1) in
  let s23 = p_node(s22, 0) in let s24 = wr(s23, 5, 10) in let s25 = p_sub_id(s24, 6) in
  run_case(s25, 11, 14, 1);

fn run_g1(s:ints) -> ints =
  let s0 = p_cmt(s, 0) in let s1 = p_node(s0, 5) in let s2 = wr(s1, 10, 10) in let s3 = run_case(s2, 12, 11, 1) in
  let s4 = p_node(s3, 0) in let s5 = wr(s4, 5, 13) in let s6 = wr(s5, 6, 10) in let s7 = p_admin(s6, 7) in let s8 = wr(s7, 13, 13) in let s9 = wr(s8, 14, 10) in let s10 = run_case(s9, 13, 15, 1) in
  let s11 = wr(s10, 0, 10) in let s12 = wr(s11, 1, 10) in let s13 = p_node(s12, 2) in let s14 = wr(s13, 7, 10) in let s15 = wr(s14, 8, 10) in let s16 = run_case(s15, 14, 9, 1) in
  let s17 = p_node(s16, 0) in let s18 = wr(s17, 5, 32) in let s19 = p_cmt(s18, 6) in let s20 = run_case(s19, 15, 11, 1) in
  let s21 = p_node(s20, 0) in let s22 = wr(s21, 5, 10) in let s23 = p_admin(s22, 6) in let s24 = wr(s23, 12, 10) in let s25 = p_static_resources(s24, 13) in let s26 = wr(s25, 30, 10) in let s27 = run_case(s26, 16, 31, 1) in
  let s28 = p_node(s27, 0) in let s29 = wr(s28, 5, 10) in let s30 = p_sub_id(s29, 6) in let s31 = p_sub_id(s30, 14) in let s32 = run_case(s31, 17, 22, 1) in
  let s33 = p_node(s32, 0) in let s34 = wr(s33, 5, 10) in let s35 = wr(s34, 6, 32) in let s36 = wr(s35, 7, 32) in let s37 = p_cmt(s36, 8) in let s38 = run_case(s37, 18, 13, 1) in
  let s39 = p_tracing(s38, 0) in let s40 = wr(s39, 8, 10) in let s41 = p_watchdog(s40, 9) in let s42 = wr(s41, 18, 10) in let s43 = run_case(s42, 19, 19, 1) in
  let s44 = p_stats_config(s43, 0) in let s45 = wr(s44, 13, 10) in let s46 = p_stats_sinks(s45, 14) in let s47 = wr(s46, 26, 10) in let s48 = run_case(s47, 20, 27, 1) in
  let s49 = p_layered_runtime(s48, 0) in let s50 = wr(s49, 16, 10) in let s51 = p_overload_manager(s50, 17) in let s52 = wr(s51, 34, 10) in let s53 = run_case(s52, 21, 35, 1) in
  let s54 = p_dynamic_resources(s53, 0) in let s55 = wr(s54, 18, 10) in let s56 = p_flags_path(s55, 19) in let s57 = p_val_path(s56, 30) in let s58 = wr(s57, 33, 10) in let s59 = run_case(s58, 22, 34, 1) in
  let s60 = p_node(s59, 0) in let s61 = wr(s60, 5, 13) in let s62 = wr(s61, 6, 10) in let s63 = p_sub_id(s62, 7) in let s64 = p_cmt(s63, 15) in
  run_case(s64, 23, 20, 1);

fn run_g2(s:ints) -> ints =
  let s0 = run_case(s, 24, 0, 0) in
  let s1 = run_case(s0, 25, 4097, 0) in
  let s2 = p_cmt(s1, 0) in let s3 = run_case(s2, 26, 5, 0) in
  let s4 = p_foo(s3, 0) in let s5 = run_case(s4, 27, 4, 0) in
  let s6 = p_x1(s5, 0) in let s7 = run_case(s6, 28, 4, 0) in
  let s8 = p_node(s7, 0) in let s9 = wr(s8, 5, 10) in let s10 = p_node(s9, 6) in let s11 = wr(s10, 11, 10) in let s12 = run_case(s11, 29, 12, 0) in
  let s13 = p_admin(s12, 0) in let s14 = wr(s13, 6, 10) in let s15 = p_admin(s14, 7) in let s16 = wr(s15, 13, 10) in let s17 = run_case(s16, 30, 14, 0) in
  let s18 = p_tracing(s17, 0) in let s19 = wr(s18, 8, 10) in let s20 = p_admin(s19, 9) in let s21 = wr(s20, 15, 10) in let s22 = p_tracing(s21, 16) in let s23 = wr(s22, 24, 10) in let s24 = run_case(s23, 31, 25, 0) in
  let s25 = p_flags_path(s24, 0) in let s26 = wr(s25, 11, 10) in let s27 = p_flags_path(s26, 12) in let s28 = wr(s27, 23, 10) in let s29 = run_case(s28, 32, 24, 0) in
  let s30 = p_watchdog(s29, 0) in let s31 = wr(s30, 9, 10) in let s32 = p_watchdog(s31, 10) in let s33 = wr(s32, 19, 10) in let s34 = run_case(s33, 33, 20, 0) in
  let s35 = p_sub_id(s34, 0) in let s36 = run_case(s35, 34, 8, 0) in
  let s37 = p_node(s36, 0) in let s38 = wr(s37, 4, 10) in
  run_case(s38, 35, 5, 0);

fn run_g3(s:ints) -> ints =
  let s0 = p_node(s, 0) in let s1 = wr(s0, 5, 10) in let s2 = wr(s1, 6, 9) in let s3 = wr(s2, 7, 105) in let s4 = wr(s3, 8, 100) in let s5 = wr(s4, 9, 58) in let s6 = wr(s5, 10, 10) in let s7 = run_case(s6, 36, 11, 0) in
  let s8 = p_node(s7, 0) in let s9 = wr(s8, 5, 9) in let s10 = run_case(s9, 37, 6, 0) in
  let s11 = wr(s10, 0, 13) in let s12 = p_node(s11, 1) in let s13 = run_case(s12, 38, 6, 0) in
  let s14 = p_node(s13, 0) in let s15 = wr(s14, 5, 13) in let s16 = run_case(s15, 39, 6, 0) in
  let s17 = p_node(s16, 0) in let s18 = wr(s17, 5, 0) in let s19 = run_case(s18, 40, 6, 0) in
  let s20 = p_node(s19, 0) in let s21 = wr(s20, 5, 7) in let s22 = run_case(s21, 41, 6, 0) in
  let s23 = p_node(s22, 0) in let s24 = wr(s23, 5, 127) in let s25 = run_case(s24, 42, 6, 0) in
  let s26 = p_node(s25, 0) in let s27 = wr(s26, 5, 128) in let s28 = run_case(s27, 43, 6, 0) in
  let s29 = p_node(s28, 0) in let s30 = run_case(s29, 44, 4, 0) in
  let s31 = wr(s30, 0, 58) in let s32 = run_case(s31, 45, 1, 0) in
  let s33 = wr(s32, 0, 45) in let s34 = wr(s33, 1, 32) in let s35 = p_node(s34, 2) in let s36 = run_case(s35, 46, 7, 0) in
  let s37 = wr(s36, 0, 78) in let s38 = wr(s37, 1, 79) in let s39 = wr(s38, 2, 68) in let s40 = wr(s39, 3, 69) in let s41 = wr(s40, 4, 58) in
  run_case(s41, 47, 5, 0);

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
  let r0 = wr(g4, 7936, 1162761817) in
  let r1 = wr(r0, 7937, passed) in
  let r2 = wr(r1, 7938, total) in
  let r3 = wr(r2, 7939, failed) in
  let r4 = wr(r3, 7940, ok_all) in
  let r5 = wr(r4, 7941, 0) in
  let r6 = wr(r5, 7942, 0) in
  wr(r6, 7943, 0);

fn main(s:ints) -> ints = run_tests(s);
