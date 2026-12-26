// hosts_etc_table_hdr_pure_gs_gate.gs
// POSIX /etc/hosts static IPv4/IPv6-to-hostname mapping table parser
// & RFC 1123 hostname validator in pure GS zero-libc ELF64.
// Magic: 0x484F5354 ('HOST'), 44/44 self-test vectors.

fn is_ws(b: int) -> int = b == 32 ? 1 : (b == 9 ? 1 : 0);
fn is_eol(b: int) -> int = b == 10 ? 1 : (b == 13 ? 1 : 0);
fn is_digit(b: int) -> int = b >= 48 ? (b <= 57 ? 1 : 0) : 0;
fn is_upper(b: int) -> int = b >= 65 ? (b <= 90 ? 1 : 0) : 0;
fn is_lower(b: int) -> int = b >= 97 ? (b <= 122 ? 1 : 0) : 0;
fn is_hex(b: int) -> int =
  let d = is_digit(b) in
  let u = b >= 65 ? (b <= 70 ? 1 : 0) : 0 in
  let l = b >= 97 ? (b <= 102 ? 1 : 0) : 0 in
  (d + u + l) > 0 ? 1 : 0;
fn is_alnum(b: int) -> int =
  let d = is_digit(b) in
  let u = is_upper(b) in
  let l = is_lower(b) in
  (d + u + l) > 0 ? 1 : 0;
fn is_bad_ctrl(b: int) -> int =
  let hi = b >= 127 ? 1 : 0 in
  let lo = b < 32 ? ((b == 9 ? 1 : 0) + (b == 10 ? 1 : 0) + (b == 13 ? 1 : 0) == 0 ? 1 : 0) : 0 in
  (hi + lo) > 0 ? 1 : 0;

fn reset_step(s: ints, i: int, d: int) -> ints = ints_set(s, 1000 + i, 0);
fn reset_state(s: ints) -> ints = iterate(reset_step, 24, s, 0);

fn parse_step(s: ints, i: int, blen: int) -> ints =
  let err = ints_get(s, 1000, 0) in
  let b = i < blen ? ints_get(s, 2000 + i, 0) : 10 in
  let st = ints_get(s, 1001, 0) in
  let entries = ints_get(s, 1002, 0) in
  let hol = ints_get(s, 1003, 0) in
  let ip_mode = ints_get(s, 1004, 0) in
  let ip_len = ints_get(s, 1005, 0) in
  let v4_dots = ints_get(s, 1006, 0) in
  let v4_oct = ints_get(s, 1007, 0) in
  let v4_olen = ints_get(s, 1008, 0) in
  let v4_leadz = ints_get(s, 1009, 0) in
  let v4_ok = ints_get(s, 1010, 0) in
  let v6_ok = ints_get(s, 1011, 0) in
  let v6_groups = ints_get(s, 1012, 0) in
  let v6_glen = ints_get(s, 1013, 0) in
  let v6_dcolon = ints_get(s, 1014, 0) in
  let v6_prev_colon = ints_get(s, 1015, 0) in
  let v6_colon_cnt = ints_get(s, 1016, 0) in
  let v6_lead_sc = ints_get(s, 1017, 0) in
  let v6_just_dc = ints_get(s, 1018, 0) in
  let h_len = ints_get(s, 1019, 0) in
  let h_llen = ints_get(s, 1020, 0) in
  let h_prev = ints_get(s, 1021, 0) in

  let bad_c = is_bad_ctrl(b) in
  let ws = is_ws(b) in
  let eol = is_eol(b) in
  let dig = is_digit(b) in
  let hex = is_hex(b) in
  let aln = is_alnum(b) in
  let hash = b == 35 ? 1 : 0 in
  let dot = b == 46 ? 1 : 0 in
  let colon = b == 58 ? 1 : 0 in
  let hyph = b == 45 ? 1 : 0 in
  let sep = (ws + eol + hash) > 0 ? 1 : 0 in

  let final_v6_g = v6_glen > 0 ? v6_groups + 1 : v6_groups in
  let v4_end = (((ip_mode == 1 ? 1 : 0) + (v4_ok == 1 ? 1 : 0) + (v4_dots == 3 ? 1 : 0) + (v4_olen >= 1 ? 1 : 0) + (v4_oct <= 255 ? 1 : 0)) == 5 ? 1 : 0) in
  let v6_tail_ok = (v6_prev_colon == 0 ? 1 : 0) + (v6_just_dc == 1 ? 1 : 0) > 0 ? 1 : 0 in
  let v6_cnt_ok = v6_dcolon == 0 ? (((final_v6_g == 8 ? 1 : 0) + (v6_colon_cnt == 7 ? 1 : 0)) == 2 ? 1 : 0) : (((v6_dcolon == 1 ? 1 : 0) + (final_v6_g <= 7 ? 1 : 0)) == 2 ? 1 : 0) in
  let v6_end = (((ip_mode == 2 ? 1 : 0) + (v6_ok == 1 ? 1 : 0) + (v6_tail_ok == 1 ? 1 : 0) + (v6_cnt_ok == 1 ? 1 : 0)) == 4 ? 1 : 0) in
  let ip_end_ok = (v4_end + v6_end) > 0 ? 1 : 0 in
  let h_end_ok = (((h_len >= 1 ? 1 : 0) + (h_len <= 253 ? 1 : 0) + (h_llen >= 1 ? 1 : 0) + (h_llen <= 63 ? 1 : 0) + (h_prev == 1 ? 1 : 0)) == 5 ? 1 : 0) in

  let st0_ip_mode = colon == 1 ? 2 : (dig == 1 ? 0 : 2) in
  let st0_v4_ok = dig in
  let st0_v4_oct = dig == 1 ? b - 48 : 0 in
  let st0_v4_olen = dig in
  let st0_v4_leadz = b == 48 ? 1 : 0 in
  let st0_v6_ok = (hex + colon) > 0 ? 1 : 0 in
  let st0_v6_glen = hex in
  let st0_v6_pc = colon in
  let st0_v6_cc = colon in
  let st0_v6_lsc = colon in
  let st0_bad = (hex + colon) == 0 ? 1 : 0 in

  let new_ip_mode = ip_mode == 0 ? (dot == 1 ? 1 : (colon == 1 ? 2 : (hex - dig == 1 ? 2 : 0))) : ip_mode in
  let nv4_leadz_bad = (((v4_olen >= 1 ? 1 : 0) + (v4_leadz == 1 ? 1 : 0)) == 2 ? 1 : 0) in
  let nv4_oct_calc = v4_oct < 256 ? (dig == 1 ? v4_oct * 10 + (b - 48) : v4_oct) : v4_oct in
  let nv4_ok_dig = (((v4_ok == 1 ? 1 : 0) + (v4_olen < 3 ? 1 : 0) + (nv4_leadz_bad == 0 ? 1 : 0) + (nv4_oct_calc <= 255 ? 1 : 0)) == 4 ? 1 : 0) in
  let nv4_ok_dot = (((v4_ok == 1 ? 1 : 0) + (v4_olen >= 1 ? 1 : 0) + (v4_dots < 3 ? 1 : 0) + (v4_oct <= 255 ? 1 : 0)) == 4 ? 1 : 0) in
  let nv4_ok = dot == 1 ? nv4_ok_dot : (dig == 1 ? nv4_ok_dig : 0) in
  let nv4_dots = v4_dots + dot in
  let nv4_oct = dot == 1 ? 0 : (dig == 1 ? nv4_oct_calc : v4_oct) in
  let nv4_olen = dot == 1 ? 0 : v4_olen + dig in
  let nv4_leadz = dot == 1 ? 0 : ((v4_olen == 0 ? 1 : 0) + (b == 48 ? 1 : 0) == 2 ? 1 : v4_leadz) in

  let v6_lsc_bad = (((ip_len == 1 ? 1 : 0) + (v6_lead_sc == 1 ? 1 : 0) + (colon == 0 ? 1 : 0)) == 3 ? 1 : 0) in
  let nv6_dc_inc = (((colon == 1 ? 1 : 0) + (v6_prev_colon == 1 ? 1 : 0)) == 2 ? 1 : 0) in
  let nv6_dcolon = v6_dcolon + nv6_dc_inc in
  let nv6_g_inc = (((colon == 1 ? 1 : 0) + (v6_glen > 0 ? 1 : 0)) == 2 ? 1 : 0) in
  let nv6_groups = v6_groups + nv6_g_inc in
  let nv6_glen = colon == 1 ? 0 : v6_glen + hex in
  let nv6_cc = v6_colon_cnt + colon in
  let nv6_ok_col = (((v6_ok == 1 ? 1 : 0) + (v6_glen <= 4 ? 1 : 0) + (nv6_dcolon <= 1 ? 1 : 0)) == 3 ? 1 : 0) in
  let nv6_ok_hex = (((v6_ok == 1 ? 1 : 0) + (v6_lsc_bad == 0 ? 1 : 0) + (v6_glen < 4 ? 1 : 0)) == 3 ? 1 : 0) in
  let nv6_ok = colon == 1 ? nv6_ok_col : (hex == 1 ? nv6_ok_hex : 0) in
  let nv6_just_dc = (((colon == 1 ? 1 : 0) + (v6_prev_colon == 1 ? 1 : 0) + (nv6_dcolon == 1 ? 1 : 0)) == 3 ? 1 : 0) in
  let nv6_pc = colon in

  let hs_bad = 1 - aln in
  let hc_aln_ok = (((aln == 1 ? 1 : 0) + (h_len < 253 ? 1 : 0) + (h_llen < 63 ? 1 : 0)) == 3 ? 1 : 0) in
  let hc_hyp_ok = (((hyph == 1 ? 1 : 0) + (h_prev != 0 ? 1 : 0) + (h_len < 253 ? 1 : 0) + (h_llen < 63 ? 1 : 0)) == 4 ? 1 : 0) in
  let hc_dot_ok = (((dot == 1 ? 1 : 0) + (h_prev == 1 ? 1 : 0) + (h_len < 253 ? 1 : 0)) == 3 ? 1 : 0) in
  let hc_ok = (hc_aln_ok + hc_hyp_ok + hc_dot_ok) > 0 ? 1 : 0 in
  let nh_len = h_len + 1 in
  let nh_llen = dot == 1 ? 0 : h_llen + 1 in
  let nh_prev = dot == 1 ? 0 : (hyph == 1 ? 2 : 1) in

  let e_st0 = sep == 1 ? 0 : st0_bad in
  let ip_bad_1 = (((new_ip_mode == 1 ? 1 : 0) + (nv4_ok == 0 ? 1 : 0)) == 2 ? 1 : 0) in
  let ip_bad_2 = (((new_ip_mode == 2 ? 1 : 0) + (nv6_ok == 0 ? 1 : 0)) == 2 ? 1 : 0) in
  let ip_bad_0 = (((new_ip_mode == 0 ? 1 : 0) + (nv4_ok == 0 ? 1 : 0) + (nv6_ok == 0 ? 1 : 0)) == 3 ? 1 : 0) in
  let ip_cont_bad = (ip_bad_1 + ip_bad_2 + ip_bad_0) > 0 ? 4 : 0 in
  let e_st1 = ws == 1 ? (ip_end_ok == 1 ? 0 : 2) : ((eol + hash) > 0 ? 3 : ip_cont_bad) in
  let e_st2 = ws == 1 ? 0 : ((eol + hash) > 0 ? 5 : hs_bad) in
  let e_st3 = sep == 1 ? (h_end_ok == 1 ? 0 : 6) : (hc_ok == 1 ? 0 : 7) in
  let e_st4 = sep == 1 ? 0 : hs_bad in
  let e_cur = st == 0 ? e_st0 : (st == 1 ? e_st1 : (st == 2 ? e_st2 : (st == 3 ? e_st3 : (st == 4 ? e_st4 : 0)))) in
  let next_err = err != 0 ? err : (bad_c == 1 ? 99 : e_cur) in

  let ns_0 = ws == 1 ? 0 : (eol == 1 ? 0 : (hash == 1 ? 5 : 1)) in
  let ns_1 = ws == 1 ? 2 : (eol == 1 ? 0 : (hash == 1 ? 5 : 1)) in
  let ns_2 = ws == 1 ? 2 : (eol == 1 ? 0 : (hash == 1 ? 5 : 3)) in
  let ns_3 = ws == 1 ? 4 : (eol == 1 ? 0 : (hash == 1 ? 5 : 3)) in
  let ns_4 = ws == 1 ? 4 : (eol == 1 ? 0 : (hash == 1 ? 5 : 3)) in
  let ns_5 = eol == 1 ? 0 : 5 in
  let next_st = err != 0 ? st : (st == 0 ? ns_0 : (st == 1 ? ns_1 : (st == 2 ? ns_2 : (st == 3 ? ns_3 : (st == 4 ? ns_4 : ns_5))))) in

  let finish_host = (((st == 3 ? 1 : 0) + (sep == 1 ? 1 : 0) + (h_end_ok == 1 ? 1 : 0)) == 3 ? 1 : 0) in
  let hol_after = hol + finish_host in
  let ent_inc = (((err == 0 ? 1 : 0) + (next_err == 0 ? 1 : 0) + (eol == 1 ? 1 : 0) + (hol_after >= 1 ? 1 : 0)) == 4 ? 1 : 0) in
  let next_entries = entries + ent_inc in
  let next_hol = eol == 1 ? 0 : (err == 0 ? hol_after : hol) in

  let entering_ip = (((st == 0 ? 1 : 0) + (sep == 0 ? 1 : 0)) == 2 ? 1 : 0) in
  let cont_ip = (((st == 1 ? 1 : 0) + (sep == 0 ? 1 : 0)) == 2 ? 1 : 0) in
  let w_ip_mode = err == 0 ? (entering_ip == 1 ? st0_ip_mode : (cont_ip == 1 ? new_ip_mode : (eol == 1 ? 0 : ip_mode))) : ip_mode in
  let w_ip_len = err == 0 ? (entering_ip == 1 ? 1 : (cont_ip == 1 ? ip_len + 1 : (eol == 1 ? 0 : ip_len))) : ip_len in
  let w_v4_dots = err == 0 ? (entering_ip == 1 ? 0 : (cont_ip == 1 ? nv4_dots : (eol == 1 ? 0 : v4_dots))) : v4_dots in
  let w_v4_oct = err == 0 ? (entering_ip == 1 ? st0_v4_oct : (cont_ip == 1 ? nv4_oct : (eol == 1 ? 0 : v4_oct))) : v4_oct in
  let w_v4_olen = err == 0 ? (entering_ip == 1 ? st0_v4_olen : (cont_ip == 1 ? nv4_olen : (eol == 1 ? 0 : v4_olen))) : v4_olen in
  let w_v4_leadz = err == 0 ? (entering_ip == 1 ? st0_v4_leadz : (cont_ip == 1 ? nv4_leadz : (eol == 1 ? 0 : v4_leadz))) : v4_leadz in
  let w_v4_ok = err == 0 ? (entering_ip == 1 ? st0_v4_ok : (cont_ip == 1 ? nv4_ok : (eol == 1 ? 0 : v4_ok))) : v4_ok in
  let w_v6_ok = err == 0 ? (entering_ip == 1 ? st0_v6_ok : (cont_ip == 1 ? nv6_ok : (eol == 1 ? 0 : v6_ok))) : v6_ok in
  let w_v6_groups = err == 0 ? (entering_ip == 1 ? 0 : (cont_ip == 1 ? nv6_groups : (eol == 1 ? 0 : v6_groups))) : v6_groups in
  let w_v6_glen = err == 0 ? (entering_ip == 1 ? st0_v6_glen : (cont_ip == 1 ? nv6_glen : (eol == 1 ? 0 : v6_glen))) : v6_glen in
  let w_v6_dcolon = err == 0 ? (entering_ip == 1 ? 0 : (cont_ip == 1 ? nv6_dcolon : (eol == 1 ? 0 : v6_dcolon))) : v6_dcolon in
  let w_v6_pc = err == 0 ? (entering_ip == 1 ? st0_v6_pc : (cont_ip == 1 ? nv6_pc : (eol == 1 ? 0 : v6_prev_colon))) : v6_prev_colon in
  let w_v6_cc = err == 0 ? (entering_ip == 1 ? st0_v6_cc : (cont_ip == 1 ? nv6_cc : (eol == 1 ? 0 : v6_colon_cnt))) : v6_colon_cnt in
  let w_v6_lsc = err == 0 ? (entering_ip == 1 ? st0_v6_lsc : (cont_ip == 1 ? v6_lead_sc : (eol == 1 ? 0 : v6_lead_sc))) : v6_lead_sc in
  let w_v6_jdc = err == 0 ? (entering_ip == 1 ? 0 : (cont_ip == 1 ? nv6_just_dc : (eol == 1 ? 0 : v6_just_dc))) : v6_just_dc in

  let st24 = (((st == 2 ? 1 : 0) + (st == 4 ? 1 : 0)) > 0 ? 1 : 0) in
  let entering_h = (((st24 == 1 ? 1 : 0) + (sep == 0 ? 1 : 0)) == 2 ? 1 : 0) in
  let cont_h = (((st == 3 ? 1 : 0) + (sep == 0 ? 1 : 0)) == 2 ? 1 : 0) in
  let w_h_len = err == 0 ? (entering_h == 1 ? 1 : (cont_h == 1 ? nh_len : (eol == 1 ? 0 : h_len))) : h_len in
  let w_h_llen = err == 0 ? (entering_h == 1 ? 1 : (cont_h == 1 ? nh_llen : (eol == 1 ? 0 : h_llen))) : h_llen in
  let w_h_prev = err == 0 ? (entering_h == 1 ? 1 : (cont_h == 1 ? nh_prev : (eol == 1 ? 0 : h_prev))) : h_prev in

  let s = ints_set(s, 1000, next_err) in
  let s = ints_set(s, 1001, next_st) in
  let s = ints_set(s, 1002, next_entries) in
  let s = ints_set(s, 1003, next_hol) in
  let s = ints_set(s, 1004, w_ip_mode) in
  let s = ints_set(s, 1005, w_ip_len) in
  let s = ints_set(s, 1006, w_v4_dots) in
  let s = ints_set(s, 1007, w_v4_oct) in
  let s = ints_set(s, 1008, w_v4_olen) in
  let s = ints_set(s, 1009, w_v4_leadz) in
  let s = ints_set(s, 1010, w_v4_ok) in
  let s = ints_set(s, 1011, w_v6_ok) in
  let s = ints_set(s, 1012, w_v6_groups) in
  let s = ints_set(s, 1013, w_v6_glen) in
  let s = ints_set(s, 1014, w_v6_dcolon) in
  let s = ints_set(s, 1015, w_v6_pc) in
  let s = ints_set(s, 1016, w_v6_cc) in
  let s = ints_set(s, 1017, w_v6_lsc) in
  let s = ints_set(s, 1018, w_v6_jdc) in
  let s = ints_set(s, 1019, w_h_len) in
  let s = ints_set(s, 1020, w_h_llen) in
  let s = ints_set(s, 1021, w_h_prev) in
  s;

fn rec_vec(s: ints, vid: int, expected: int) -> ints =
  let err = ints_get(s, 1000, 0) in
  let entries = ints_get(s, 1002, 0) in
  let got = err == 0 ? (entries >= 1 ? 1 : 0) : 0 in
  let ok = got == expected ? 1 : 0 in
  let p = ints_get(s, 1, 0) + ok in
  let f = ints_get(s, 2, 0) + (1 - ok) in
  let t = ints_get(s, 3, 0) + 1 in
  let s = ints_set(s, 1, p) in
  let s = ints_set(s, 2, f) in
  let s = ints_set(s, 3, t) in
  let s = ints_set(s, 100 + vid, ok) in
  s;

// V0: v4 basic (expected=1, len=20)
fn run_v0(s: ints) -> ints =
  let s = reset_state(s) in
  let s = ints_set(s, 2000, 49) in
  let s = ints_set(s, 2001, 50) in
  let s = ints_set(s, 2002, 55) in
  let s = ints_set(s, 2003, 46) in
  let s = ints_set(s, 2004, 48) in
  let s = ints_set(s, 2005, 46) in
  let s = ints_set(s, 2006, 48) in
  let s = ints_set(s, 2007, 46) in
  let s = ints_set(s, 2008, 49) in
  let s = ints_set(s, 2009, 32) in
  let s = ints_set(s, 2010, 108) in
  let s = ints_set(s, 2011, 111) in
  let s = ints_set(s, 2012, 99) in
  let s = ints_set(s, 2013, 97) in
  let s = ints_set(s, 2014, 108) in
  let s = ints_set(s, 2015, 104) in
  let s = ints_set(s, 2016, 111) in
  let s = ints_set(s, 2017, 115) in
  let s = ints_set(s, 2018, 116) in
  let s = ints_set(s, 2019, 10) in
  let s = iterate(parse_step, 21, s, 20) in
  rec_vec(s, 0, 1);

// V1: v4 with alias (expected=1, len=42)
fn run_v1(s: ints) -> ints =
  let s = reset_state(s) in
  let s = ints_set(s, 2000, 49) in
  let s = ints_set(s, 2001, 50) in
  let s = ints_set(s, 2002, 55) in
  let s = ints_set(s, 2003, 46) in
  let s = ints_set(s, 2004, 48) in
  let s = ints_set(s, 2005, 46) in
  let s = ints_set(s, 2006, 48) in
  let s = ints_set(s, 2007, 46) in
  let s = ints_set(s, 2008, 49) in
  let s = ints_set(s, 2009, 32) in
  let s = ints_set(s, 2010, 108) in
  let s = ints_set(s, 2011, 111) in
  let s = ints_set(s, 2012, 99) in
  let s = ints_set(s, 2013, 97) in
  let s = ints_set(s, 2014, 108) in
  let s = ints_set(s, 2015, 104) in
  let s = ints_set(s, 2016, 111) in
  let s = ints_set(s, 2017, 115) in
  let s = ints_set(s, 2018, 116) in
  let s = ints_set(s, 2019, 32) in
  let s = ints_set(s, 2020, 108) in
  let s = ints_set(s, 2021, 111) in
  let s = ints_set(s, 2022, 99) in
  let s = ints_set(s, 2023, 97) in
  let s = ints_set(s, 2024, 108) in
  let s = ints_set(s, 2025, 104) in
  let s = ints_set(s, 2026, 111) in
  let s = ints_set(s, 2027, 115) in
  let s = ints_set(s, 2028, 116) in
  let s = ints_set(s, 2029, 46) in
  let s = ints_set(s, 2030, 108) in
  let s = ints_set(s, 2031, 111) in
  let s = ints_set(s, 2032, 99) in
  let s = ints_set(s, 2033, 97) in
  let s = ints_set(s, 2034, 108) in
  let s = ints_set(s, 2035, 100) in
  let s = ints_set(s, 2036, 111) in
  let s = ints_set(s, 2037, 109) in
  let s = ints_set(s, 2038, 97) in
  let s = ints_set(s, 2039, 105) in
  let s = ints_set(s, 2040, 110) in
  let s = ints_set(s, 2041, 10) in
  let s = iterate(parse_step, 43, s, 42) in
  rec_vec(s, 1, 1);

// V2: v4 zeros (expected=1, len=23)
fn run_v2(s: ints) -> ints =
  let s = reset_state(s) in
  let s = ints_set(s, 2000, 48) in
  let s = ints_set(s, 2001, 46) in
  let s = ints_set(s, 2002, 48) in
  let s = ints_set(s, 2003, 46) in
  let s = ints_set(s, 2004, 48) in
  let s = ints_set(s, 2005, 46) in
  let s = ints_set(s, 2006, 48) in
  let s = ints_set(s, 2007, 32) in
  let s = ints_set(s, 2008, 115) in
  let s = ints_set(s, 2009, 105) in
  let s = ints_set(s, 2010, 110) in
  let s = ints_set(s, 2011, 107) in
  let s = ints_set(s, 2012, 104) in
  let s = ints_set(s, 2013, 111) in
  let s = ints_set(s, 2014, 108) in
  let s = ints_set(s, 2015, 101) in
  let s = ints_set(s, 2016, 46) in
  let s = ints_set(s, 2017, 108) in
  let s = ints_set(s, 2018, 111) in
  let s = ints_set(s, 2019, 99) in
  let s = ints_set(s, 2020, 97) in
  let s = ints_set(s, 2021, 108) in
  let s = ints_set(s, 2022, 10) in
  let s = iterate(parse_step, 24, s, 23) in
  rec_vec(s, 2, 1);

// V3: v4 max octets (expected=1, len=32)
fn run_v3(s: ints) -> ints =
  let s = reset_state(s) in
  let s = ints_set(s, 2000, 50) in
  let s = ints_set(s, 2001, 53) in
  let s = ints_set(s, 2002, 53) in
  let s = ints_set(s, 2003, 46) in
  let s = ints_set(s, 2004, 50) in
  let s = ints_set(s, 2005, 53) in
  let s = ints_set(s, 2006, 53) in
  let s = ints_set(s, 2007, 46) in
  let s = ints_set(s, 2008, 50) in
  let s = ints_set(s, 2009, 53) in
  let s = ints_set(s, 2010, 53) in
  let s = ints_set(s, 2011, 46) in
  let s = ints_set(s, 2012, 50) in
  let s = ints_set(s, 2013, 53) in
  let s = ints_set(s, 2014, 53) in
  let s = ints_set(s, 2015, 32) in
  let s = ints_set(s, 2016, 98) in
  let s = ints_set(s, 2017, 114) in
  let s = ints_set(s, 2018, 111) in
  let s = ints_set(s, 2019, 97) in
  let s = ints_set(s, 2020, 100) in
  let s = ints_set(s, 2021, 99) in
  let s = ints_set(s, 2022, 97) in
  let s = ints_set(s, 2023, 115) in
  let s = ints_set(s, 2024, 116) in
  let s = ints_set(s, 2025, 46) in
  let s = ints_set(s, 2026, 108) in
  let s = ints_set(s, 2027, 111) in
  let s = ints_set(s, 2028, 99) in
  let s = ints_set(s, 2029, 97) in
  let s = ints_set(s, 2030, 108) in
  let s = ints_set(s, 2031, 10) in
  let s = iterate(parse_step, 33, s, 32) in
  rec_vec(s, 3, 1);

// V4: v4 hyphen label (expected=1, len=40)
fn run_v4(s: ints) -> ints =
  let s = reset_state(s) in
  let s = ints_set(s, 2000, 49) in
  let s = ints_set(s, 2001, 57) in
  let s = ints_set(s, 2002, 50) in
  let s = ints_set(s, 2003, 46) in
  let s = ints_set(s, 2004, 49) in
  let s = ints_set(s, 2005, 54) in
  let s = ints_set(s, 2006, 56) in
  let s = ints_set(s, 2007, 46) in
  let s = ints_set(s, 2008, 49) in
  let s = ints_set(s, 2009, 46) in
  let s = ints_set(s, 2010, 49) in
  let s = ints_set(s, 2011, 48) in
  let s = ints_set(s, 2012, 32) in
  let s = ints_set(s, 2013, 119) in
  let s = ints_set(s, 2014, 101) in
  let s = ints_set(s, 2015, 98) in
  let s = ints_set(s, 2016, 45) in
  let s = ints_set(s, 2017, 48) in
  let s = ints_set(s, 2018, 49) in
  let s = ints_set(s, 2019, 46) in
  let s = ints_set(s, 2020, 112) in
  let s = ints_set(s, 2021, 114) in
  let s = ints_set(s, 2022, 111) in
  let s = ints_set(s, 2023, 100) in
  let s = ints_set(s, 2024, 46) in
  let s = ints_set(s, 2025, 105) in
  let s = ints_set(s, 2026, 110) in
  let s = ints_set(s, 2027, 116) in
  let s = ints_set(s, 2028, 101) in
  let s = ints_set(s, 2029, 114) in
  let s = ints_set(s, 2030, 110) in
  let s = ints_set(s, 2031, 97) in
  let s = ints_set(s, 2032, 108) in
  let s = ints_set(s, 2033, 32) in
  let s = ints_set(s, 2034, 119) in
  let s = ints_set(s, 2035, 101) in
  let s = ints_set(s, 2036, 98) in
  let s = ints_set(s, 2037, 48) in
  let s = ints_set(s, 2038, 49) in
  let s = ints_set(s, 2039, 10) in
  let s = iterate(parse_step, 41, s, 40) in
  rec_vec(s, 4, 1);

// V5: v6 loopback (expected=1, len=31)
fn run_v5(s: ints) -> ints =
  let s = reset_state(s) in
  let s = ints_set(s, 2000, 58) in
  let s = ints_set(s, 2001, 58) in
  let s = ints_set(s, 2002, 49) in
  let s = ints_set(s, 2003, 32) in
  let s = ints_set(s, 2004, 105) in
  let s = ints_set(s, 2005, 112) in
  let s = ints_set(s, 2006, 54) in
  let s = ints_set(s, 2007, 45) in
  let s = ints_set(s, 2008, 108) in
  let s = ints_set(s, 2009, 111) in
  let s = ints_set(s, 2010, 99) in
  let s = ints_set(s, 2011, 97) in
  let s = ints_set(s, 2012, 108) in
  let s = ints_set(s, 2013, 104) in
  let s = ints_set(s, 2014, 111) in
  let s = ints_set(s, 2015, 115) in
  let s = ints_set(s, 2016, 116) in
  let s = ints_set(s, 2017, 32) in
  let s = ints_set(s, 2018, 105) in
  let s = ints_set(s, 2019, 112) in
  let s = ints_set(s, 2020, 54) in
  let s = ints_set(s, 2021, 45) in
  let s = ints_set(s, 2022, 108) in
  let s = ints_set(s, 2023, 111) in
  let s = ints_set(s, 2024, 111) in
  let s = ints_set(s, 2025, 112) in
  let s = ints_set(s, 2026, 98) in
  let s = ints_set(s, 2027, 97) in
  let s = ints_set(s, 2028, 99) in
  let s = ints_set(s, 2029, 107) in
  let s = ints_set(s, 2030, 10) in
  let s = iterate(parse_step, 32, s, 31) in
  rec_vec(s, 5, 1);

// V6: v6 link-local (expected=1, len=24)
fn run_v6(s: ints) -> ints =
  let s = reset_state(s) in
  let s = ints_set(s, 2000, 102) in
  let s = ints_set(s, 2001, 101) in
  let s = ints_set(s, 2002, 56) in
  let s = ints_set(s, 2003, 48) in
  let s = ints_set(s, 2004, 58) in
  let s = ints_set(s, 2005, 58) in
  let s = ints_set(s, 2006, 49) in
  let s = ints_set(s, 2007, 32) in
  let s = ints_set(s, 2008, 108) in
  let s = ints_set(s, 2009, 105) in
  let s = ints_set(s, 2010, 110) in
  let s = ints_set(s, 2011, 107) in
  let s = ints_set(s, 2012, 45) in
  let s = ints_set(s, 2013, 108) in
  let s = ints_set(s, 2014, 111) in
  let s = ints_set(s, 2015, 99) in
  let s = ints_set(s, 2016, 97) in
  let s = ints_set(s, 2017, 108) in
  let s = ints_set(s, 2018, 46) in
  let s = ints_set(s, 2019, 104) in
  let s = ints_set(s, 2020, 111) in
  let s = ints_set(s, 2021, 115) in
  let s = ints_set(s, 2022, 116) in
  let s = ints_set(s, 2023, 10) in
  let s = iterate(parse_step, 25, s, 24) in
  rec_vec(s, 6, 1);

// V7: v6 full 8 groups (expected=1, len=55)
fn run_v7(s: ints) -> ints =
  let s = reset_state(s) in
  let s = ints_set(s, 2000, 50) in
  let s = ints_set(s, 2001, 48) in
  let s = ints_set(s, 2002, 48) in
  let s = ints_set(s, 2003, 49) in
  let s = ints_set(s, 2004, 58) in
  let s = ints_set(s, 2005, 100) in
  let s = ints_set(s, 2006, 98) in
  let s = ints_set(s, 2007, 56) in
  let s = ints_set(s, 2008, 58) in
  let s = ints_set(s, 2009, 56) in
  let s = ints_set(s, 2010, 53) in
  let s = ints_set(s, 2011, 97) in
  let s = ints_set(s, 2012, 51) in
  let s = ints_set(s, 2013, 58) in
  let s = ints_set(s, 2014, 48) in
  let s = ints_set(s, 2015, 48) in
  let s = ints_set(s, 2016, 48) in
  let s = ints_set(s, 2017, 48) in
  let s = ints_set(s, 2018, 58) in
  let s = ints_set(s, 2019, 48) in
  let s = ints_set(s, 2020, 48) in
  let s = ints_set(s, 2021, 48) in
  let s = ints_set(s, 2022, 48) in
  let s = ints_set(s, 2023, 58) in
  let s = ints_set(s, 2024, 56) in
  let s = ints_set(s, 2025, 97) in
  let s = ints_set(s, 2026, 50) in
  let s = ints_set(s, 2027, 101) in
  let s = ints_set(s, 2028, 58) in
  let s = ints_set(s, 2029, 48) in
  let s = ints_set(s, 2030, 51) in
  let s = ints_set(s, 2031, 55) in
  let s = ints_set(s, 2032, 48) in
  let s = ints_set(s, 2033, 58) in
  let s = ints_set(s, 2034, 55) in
  let s = ints_set(s, 2035, 51) in
  let s = ints_set(s, 2036, 51) in
  let s = ints_set(s, 2037, 52) in
  let s = ints_set(s, 2038, 32) in
  let s = ints_set(s, 2039, 102) in
  let s = ints_set(s, 2040, 117) in
  let s = ints_set(s, 2041, 108) in
  let s = ints_set(s, 2042, 108) in
  let s = ints_set(s, 2043, 45) in
  let s = ints_set(s, 2044, 118) in
  let s = ints_set(s, 2045, 54) in
  let s = ints_set(s, 2046, 46) in
  let s = ints_set(s, 2047, 101) in
  let s = ints_set(s, 2048, 120) in
  let s = ints_set(s, 2049, 97) in
  let s = ints_set(s, 2050, 109) in
  let s = ints_set(s, 2051, 112) in
  let s = ints_set(s, 2052, 108) in
  let s = ints_set(s, 2053, 101) in
  let s = ints_set(s, 2054, 10) in
  let s = iterate(parse_step, 56, s, 55) in
  rec_vec(s, 7, 1);

// V8: v6 compressed (expected=1, len=26)
fn run_v8(s: ints) -> ints =
  let s = reset_state(s) in
  let s = ints_set(s, 2000, 50) in
  let s = ints_set(s, 2001, 48) in
  let s = ints_set(s, 2002, 48) in
  let s = ints_set(s, 2003, 49) in
  let s = ints_set(s, 2004, 58) in
  let s = ints_set(s, 2005, 100) in
  let s = ints_set(s, 2006, 98) in
  let s = ints_set(s, 2007, 56) in
  let s = ints_set(s, 2008, 58) in
  let s = ints_set(s, 2009, 58) in
  let s = ints_set(s, 2010, 49) in
  let s = ints_set(s, 2011, 32) in
  let s = ints_set(s, 2012, 99) in
  let s = ints_set(s, 2013, 111) in
  let s = ints_set(s, 2014, 109) in
  let s = ints_set(s, 2015, 112) in
  let s = ints_set(s, 2016, 114) in
  let s = ints_set(s, 2017, 101) in
  let s = ints_set(s, 2018, 115) in
  let s = ints_set(s, 2019, 115) in
  let s = ints_set(s, 2020, 101) in
  let s = ints_set(s, 2021, 100) in
  let s = ints_set(s, 2022, 46) in
  let s = ints_set(s, 2023, 118) in
  let s = ints_set(s, 2024, 54) in
  let s = ints_set(s, 2025, 10) in
  let s = iterate(parse_step, 27, s, 26) in
  rec_vec(s, 8, 1);

// V9: v6 trailing dcolon (expected=1, len=31)
fn run_v9(s: ints) -> ints =
  let s = reset_state(s) in
  let s = ints_set(s, 2000, 49) in
  let s = ints_set(s, 2001, 58) in
  let s = ints_set(s, 2002, 50) in
  let s = ints_set(s, 2003, 58) in
  let s = ints_set(s, 2004, 51) in
  let s = ints_set(s, 2005, 58) in
  let s = ints_set(s, 2006, 52) in
  let s = ints_set(s, 2007, 58) in
  let s = ints_set(s, 2008, 53) in
  let s = ints_set(s, 2009, 58) in
  let s = ints_set(s, 2010, 54) in
  let s = ints_set(s, 2011, 58) in
  let s = ints_set(s, 2012, 55) in
  let s = ints_set(s, 2013, 58) in
  let s = ints_set(s, 2014, 58) in
  let s = ints_set(s, 2015, 32) in
  let s = ints_set(s, 2016, 116) in
  let s = ints_set(s, 2017, 97) in
  let s = ints_set(s, 2018, 105) in
  let s = ints_set(s, 2019, 108) in
  let s = ints_set(s, 2020, 45) in
  let s = ints_set(s, 2021, 100) in
  let s = ints_set(s, 2022, 99) in
  let s = ints_set(s, 2023, 111) in
  let s = ints_set(s, 2024, 108) in
  let s = ints_set(s, 2025, 111) in
  let s = ints_set(s, 2026, 110) in
  let s = ints_set(s, 2027, 46) in
  let s = ints_set(s, 2028, 118) in
  let s = ints_set(s, 2029, 54) in
  let s = ints_set(s, 2030, 10) in
  let s = iterate(parse_step, 32, s, 31) in
  rec_vec(s, 9, 1);

// V10: v6 all-zero dcolon (expected=1, len=16)
fn run_v10(s: ints) -> ints =
  let s = reset_state(s) in
  let s = ints_set(s, 2000, 58) in
  let s = ints_set(s, 2001, 58) in
  let s = ints_set(s, 2002, 32) in
  let s = ints_set(s, 2003, 97) in
  let s = ints_set(s, 2004, 110) in
  let s = ints_set(s, 2005, 121) in
  let s = ints_set(s, 2006, 45) in
  let s = ints_set(s, 2007, 118) in
  let s = ints_set(s, 2008, 54) in
  let s = ints_set(s, 2009, 46) in
  let s = ints_set(s, 2010, 108) in
  let s = ints_set(s, 2011, 111) in
  let s = ints_set(s, 2012, 99) in
  let s = ints_set(s, 2013, 97) in
  let s = ints_set(s, 2014, 108) in
  let s = ints_set(s, 2015, 10) in
  let s = iterate(parse_step, 17, s, 16) in
  rec_vec(s, 10, 1);

// V11: full line comment (expected=1, len=34)
fn run_v11(s: ints) -> ints =
  let s = reset_state(s) in
  let s = ints_set(s, 2000, 35) in
  let s = ints_set(s, 2001, 32) in
  let s = ints_set(s, 2002, 102) in
  let s = ints_set(s, 2003, 117) in
  let s = ints_set(s, 2004, 108) in
  let s = ints_set(s, 2005, 108) in
  let s = ints_set(s, 2006, 32) in
  let s = ints_set(s, 2007, 108) in
  let s = ints_set(s, 2008, 105) in
  let s = ints_set(s, 2009, 110) in
  let s = ints_set(s, 2010, 101) in
  let s = ints_set(s, 2011, 32) in
  let s = ints_set(s, 2012, 99) in
  let s = ints_set(s, 2013, 111) in
  let s = ints_set(s, 2014, 109) in
  let s = ints_set(s, 2015, 109) in
  let s = ints_set(s, 2016, 101) in
  let s = ints_set(s, 2017, 110) in
  let s = ints_set(s, 2018, 116) in
  let s = ints_set(s, 2019, 10) in
  let s = ints_set(s, 2020, 49) in
  let s = ints_set(s, 2021, 48) in
  let s = ints_set(s, 2022, 46) in
  let s = ints_set(s, 2023, 48) in
  let s = ints_set(s, 2024, 46) in
  let s = ints_set(s, 2025, 48) in
  let s = ints_set(s, 2026, 46) in
  let s = ints_set(s, 2027, 49) in
  let s = ints_set(s, 2028, 32) in
  let s = ints_set(s, 2029, 97) in
  let s = ints_set(s, 2030, 112) in
  let s = ints_set(s, 2031, 112) in
  let s = ints_set(s, 2032, 49) in
  let s = ints_set(s, 2033, 10) in
  let s = iterate(parse_step, 35, s, 34) in
  rec_vec(s, 11, 1);

// V12: inline comment (expected=1, len=31)
fn run_v12(s: ints) -> ints =
  let s = reset_state(s) in
  let s = ints_set(s, 2000, 49) in
  let s = ints_set(s, 2001, 48) in
  let s = ints_set(s, 2002, 46) in
  let s = ints_set(s, 2003, 48) in
  let s = ints_set(s, 2004, 46) in
  let s = ints_set(s, 2005, 48) in
  let s = ints_set(s, 2006, 46) in
  let s = ints_set(s, 2007, 50) in
  let s = ints_set(s, 2008, 32) in
  let s = ints_set(s, 2009, 97) in
  let s = ints_set(s, 2010, 112) in
  let s = ints_set(s, 2011, 112) in
  let s = ints_set(s, 2012, 50) in
  let s = ints_set(s, 2013, 32) in
  let s = ints_set(s, 2014, 35) in
  let s = ints_set(s, 2015, 32) in
  let s = ints_set(s, 2016, 105) in
  let s = ints_set(s, 2017, 110) in
  let s = ints_set(s, 2018, 108) in
  let s = ints_set(s, 2019, 105) in
  let s = ints_set(s, 2020, 110) in
  let s = ints_set(s, 2021, 101) in
  let s = ints_set(s, 2022, 32) in
  let s = ints_set(s, 2023, 99) in
  let s = ints_set(s, 2024, 111) in
  let s = ints_set(s, 2025, 109) in
  let s = ints_set(s, 2026, 109) in
  let s = ints_set(s, 2027, 101) in
  let s = ints_set(s, 2028, 110) in
  let s = ints_set(s, 2029, 116) in
  let s = ints_set(s, 2030, 10) in
  let s = iterate(parse_step, 32, s, 31) in
  rec_vec(s, 12, 1);

// V13: leading tabs and spaces (expected=1, len=30)
fn run_v13(s: ints) -> ints =
  let s = reset_state(s) in
  let s = ints_set(s, 2000, 32) in
  let s = ints_set(s, 2001, 32) in
  let s = ints_set(s, 2002, 9) in
  let s = ints_set(s, 2003, 32) in
  let s = ints_set(s, 2004, 49) in
  let s = ints_set(s, 2005, 48) in
  let s = ints_set(s, 2006, 46) in
  let s = ints_set(s, 2007, 48) in
  let s = ints_set(s, 2008, 46) in
  let s = ints_set(s, 2009, 48) in
  let s = ints_set(s, 2010, 46) in
  let s = ints_set(s, 2011, 51) in
  let s = ints_set(s, 2012, 32) in
  let s = ints_set(s, 2013, 9) in
  let s = ints_set(s, 2014, 32) in
  let s = ints_set(s, 2015, 97) in
  let s = ints_set(s, 2016, 112) in
  let s = ints_set(s, 2017, 112) in
  let s = ints_set(s, 2018, 51) in
  let s = ints_set(s, 2019, 32) in
  let s = ints_set(s, 2020, 9) in
  let s = ints_set(s, 2021, 32) in
  let s = ints_set(s, 2022, 97) in
  let s = ints_set(s, 2023, 108) in
  let s = ints_set(s, 2024, 105) in
  let s = ints_set(s, 2025, 97) in
  let s = ints_set(s, 2026, 115) in
  let s = ints_set(s, 2027, 51) in
  let s = ints_set(s, 2028, 32) in
  let s = ints_set(s, 2029, 10) in
  let s = iterate(parse_step, 31, s, 30) in
  rec_vec(s, 13, 1);

// V14: CRLF multiline (expected=1, len=40)
fn run_v14(s: ints) -> ints =
  let s = reset_state(s) in
  let s = ints_set(s, 2000, 49) in
  let s = ints_set(s, 2001, 50) in
  let s = ints_set(s, 2002, 55) in
  let s = ints_set(s, 2003, 46) in
  let s = ints_set(s, 2004, 48) in
  let s = ints_set(s, 2005, 46) in
  let s = ints_set(s, 2006, 48) in
  let s = ints_set(s, 2007, 46) in
  let s = ints_set(s, 2008, 49) in
  let s = ints_set(s, 2009, 32) in
  let s = ints_set(s, 2010, 108) in
  let s = ints_set(s, 2011, 111) in
  let s = ints_set(s, 2012, 99) in
  let s = ints_set(s, 2013, 97) in
  let s = ints_set(s, 2014, 108) in
  let s = ints_set(s, 2015, 104) in
  let s = ints_set(s, 2016, 111) in
  let s = ints_set(s, 2017, 115) in
  let s = ints_set(s, 2018, 116) in
  let s = ints_set(s, 2019, 13) in
  let s = ints_set(s, 2020, 10) in
  let s = ints_set(s, 2021, 58) in
  let s = ints_set(s, 2022, 58) in
  let s = ints_set(s, 2023, 49) in
  let s = ints_set(s, 2024, 32) in
  let s = ints_set(s, 2025, 105) in
  let s = ints_set(s, 2026, 112) in
  let s = ints_set(s, 2027, 54) in
  let s = ints_set(s, 2028, 45) in
  let s = ints_set(s, 2029, 108) in
  let s = ints_set(s, 2030, 111) in
  let s = ints_set(s, 2031, 99) in
  let s = ints_set(s, 2032, 97) in
  let s = ints_set(s, 2033, 108) in
  let s = ints_set(s, 2034, 104) in
  let s = ints_set(s, 2035, 111) in
  let s = ints_set(s, 2036, 115) in
  let s = ints_set(s, 2037, 116) in
  let s = ints_set(s, 2038, 13) in
  let s = ints_set(s, 2039, 10) in
  let s = iterate(parse_step, 41, s, 40) in
  rec_vec(s, 14, 1);

// V15: no trailing LF (expected=1, len=19)
fn run_v15(s: ints) -> ints =
  let s = reset_state(s) in
  let s = ints_set(s, 2000, 49) in
  let s = ints_set(s, 2001, 50) in
  let s = ints_set(s, 2002, 55) in
  let s = ints_set(s, 2003, 46) in
  let s = ints_set(s, 2004, 48) in
  let s = ints_set(s, 2005, 46) in
  let s = ints_set(s, 2006, 48) in
  let s = ints_set(s, 2007, 46) in
  let s = ints_set(s, 2008, 49) in
  let s = ints_set(s, 2009, 32) in
  let s = ints_set(s, 2010, 108) in
  let s = ints_set(s, 2011, 111) in
  let s = ints_set(s, 2012, 99) in
  let s = ints_set(s, 2013, 97) in
  let s = ints_set(s, 2014, 108) in
  let s = ints_set(s, 2015, 104) in
  let s = ints_set(s, 2016, 111) in
  let s = ints_set(s, 2017, 115) in
  let s = ints_set(s, 2018, 116) in
  let s = iterate(parse_step, 20, s, 19) in
  rec_vec(s, 15, 1);

// V16: RFC1123 leading digit (expected=1, len=34)
fn run_v16(s: ints) -> ints =
  let s = reset_state(s) in
  let s = ints_set(s, 2000, 49) in
  let s = ints_set(s, 2001, 50) in
  let s = ints_set(s, 2002, 55) in
  let s = ints_set(s, 2003, 46) in
  let s = ints_set(s, 2004, 48) in
  let s = ints_set(s, 2005, 46) in
  let s = ints_set(s, 2006, 48) in
  let s = ints_set(s, 2007, 46) in
  let s = ints_set(s, 2008, 49) in
  let s = ints_set(s, 2009, 32) in
  let s = ints_set(s, 2010, 49) in
  let s = ints_set(s, 2011, 50) in
  let s = ints_set(s, 2012, 51) in
  let s = ints_set(s, 2013, 104) in
  let s = ints_set(s, 2014, 111) in
  let s = ints_set(s, 2015, 115) in
  let s = ints_set(s, 2016, 116) in
  let s = ints_set(s, 2017, 46) in
  let s = ints_set(s, 2018, 48) in
  let s = ints_set(s, 2019, 45) in
  let s = ints_set(s, 2020, 57) in
  let s = ints_set(s, 2021, 46) in
  let s = ints_set(s, 2022, 101) in
  let s = ints_set(s, 2023, 120) in
  let s = ints_set(s, 2024, 97) in
  let s = ints_set(s, 2025, 109) in
  let s = ints_set(s, 2026, 112) in
  let s = ints_set(s, 2027, 108) in
  let s = ints_set(s, 2028, 101) in
  let s = ints_set(s, 2029, 46) in
  let s = ints_set(s, 2030, 99) in
  let s = ints_set(s, 2031, 111) in
  let s = ints_set(s, 2032, 109) in
  let s = ints_set(s, 2033, 10) in
  let s = iterate(parse_step, 35, s, 34) in
  rec_vec(s, 16, 1);

// V17: 1-char hostname (expected=1, len=12)
fn run_v17(s: ints) -> ints =
  let s = reset_state(s) in
  let s = ints_set(s, 2000, 49) in
  let s = ints_set(s, 2001, 50) in
  let s = ints_set(s, 2002, 55) in
  let s = ints_set(s, 2003, 46) in
  let s = ints_set(s, 2004, 48) in
  let s = ints_set(s, 2005, 46) in
  let s = ints_set(s, 2006, 48) in
  let s = ints_set(s, 2007, 46) in
  let s = ints_set(s, 2008, 49) in
  let s = ints_set(s, 2009, 32) in
  let s = ints_set(s, 2010, 97) in
  let s = ints_set(s, 2011, 10) in
  let s = iterate(parse_step, 13, s, 12) in
  rec_vec(s, 17, 1);

// V18: v6 leading zeros allowed (expected=1, len=31)
fn run_v18(s: ints) -> ints =
  let s = reset_state(s) in
  let s = ints_set(s, 2000, 48) in
  let s = ints_set(s, 2001, 49) in
  let s = ints_set(s, 2002, 50) in
  let s = ints_set(s, 2003, 51) in
  let s = ints_set(s, 2004, 58) in
  let s = ints_set(s, 2005, 58) in
  let s = ints_set(s, 2006, 52) in
  let s = ints_set(s, 2007, 53) in
  let s = ints_set(s, 2008, 54) in
  let s = ints_set(s, 2009, 55) in
  let s = ints_set(s, 2010, 32) in
  let s = ints_set(s, 2011, 105) in
  let s = ints_set(s, 2012, 112) in
  let s = ints_set(s, 2013, 118) in
  let s = ints_set(s, 2014, 54) in
  let s = ints_set(s, 2015, 45) in
  let s = ints_set(s, 2016, 108) in
  let s = ints_set(s, 2017, 101) in
  let s = ints_set(s, 2018, 97) in
  let s = ints_set(s, 2019, 100) in
  let s = ints_set(s, 2020, 122) in
  let s = ints_set(s, 2021, 101) in
  let s = ints_set(s, 2022, 114) in
  let s = ints_set(s, 2023, 111) in
  let s = ints_set(s, 2024, 46) in
  let s = ints_set(s, 2025, 108) in
  let s = ints_set(s, 2026, 111) in
  let s = ints_set(s, 2027, 99) in
  let s = ints_set(s, 2028, 97) in
  let s = ints_set(s, 2029, 108) in
  let s = ints_set(s, 2030, 10) in
  let s = iterate(parse_step, 32, s, 31) in
  rec_vec(s, 18, 1);

// V19: empty file (expected=0, len=0)
fn run_v19(s: ints) -> ints =
  let s = reset_state(s) in
  let s = iterate(parse_step, 1, s, 0) in
  rec_vec(s, 19, 0);

// V20: comment only (expected=0, len=20)
fn run_v20(s: ints) -> ints =
  let s = reset_state(s) in
  let s = ints_set(s, 2000, 32) in
  let s = ints_set(s, 2001, 32) in
  let s = ints_set(s, 2002, 32) in
  let s = ints_set(s, 2003, 9) in
  let s = ints_set(s, 2004, 10) in
  let s = ints_set(s, 2005, 35) in
  let s = ints_set(s, 2006, 32) in
  let s = ints_set(s, 2007, 99) in
  let s = ints_set(s, 2008, 111) in
  let s = ints_set(s, 2009, 109) in
  let s = ints_set(s, 2010, 109) in
  let s = ints_set(s, 2011, 101) in
  let s = ints_set(s, 2012, 110) in
  let s = ints_set(s, 2013, 116) in
  let s = ints_set(s, 2014, 32) in
  let s = ints_set(s, 2015, 111) in
  let s = ints_set(s, 2016, 110) in
  let s = ints_set(s, 2017, 108) in
  let s = ints_set(s, 2018, 121) in
  let s = ints_set(s, 2019, 10) in
  let s = iterate(parse_step, 21, s, 20) in
  rec_vec(s, 20, 0);

// V21: IP without hostname (expected=0, len=10)
fn run_v21(s: ints) -> ints =
  let s = reset_state(s) in
  let s = ints_set(s, 2000, 49) in
  let s = ints_set(s, 2001, 50) in
  let s = ints_set(s, 2002, 55) in
  let s = ints_set(s, 2003, 46) in
  let s = ints_set(s, 2004, 48) in
  let s = ints_set(s, 2005, 46) in
  let s = ints_set(s, 2006, 48) in
  let s = ints_set(s, 2007, 46) in
  let s = ints_set(s, 2008, 49) in
  let s = ints_set(s, 2009, 10) in
  let s = iterate(parse_step, 11, s, 10) in
  rec_vec(s, 21, 0);

// V22: IP with comment only (expected=0, len=22)
fn run_v22(s: ints) -> ints =
  let s = reset_state(s) in
  let s = ints_set(s, 2000, 49) in
  let s = ints_set(s, 2001, 50) in
  let s = ints_set(s, 2002, 55) in
  let s = ints_set(s, 2003, 46) in
  let s = ints_set(s, 2004, 48) in
  let s = ints_set(s, 2005, 46) in
  let s = ints_set(s, 2006, 48) in
  let s = ints_set(s, 2007, 46) in
  let s = ints_set(s, 2008, 49) in
  let s = ints_set(s, 2009, 32) in
  let s = ints_set(s, 2010, 32) in
  let s = ints_set(s, 2011, 32) in
  let s = ints_set(s, 2012, 35) in
  let s = ints_set(s, 2013, 32) in
  let s = ints_set(s, 2014, 99) in
  let s = ints_set(s, 2015, 111) in
  let s = ints_set(s, 2016, 109) in
  let s = ints_set(s, 2017, 109) in
  let s = ints_set(s, 2018, 101) in
  let s = ints_set(s, 2019, 110) in
  let s = ints_set(s, 2020, 116) in
  let s = ints_set(s, 2021, 10) in
  let s = iterate(parse_step, 23, s, 22) in
  rec_vec(s, 22, 0);

// V23: v4 octet gt 255 (expected=0, len=22)
fn run_v23(s: ints) -> ints =
  let s = reset_state(s) in
  let s = ints_set(s, 2000, 49) in
  let s = ints_set(s, 2001, 50) in
  let s = ints_set(s, 2002, 55) in
  let s = ints_set(s, 2003, 46) in
  let s = ints_set(s, 2004, 48) in
  let s = ints_set(s, 2005, 46) in
  let s = ints_set(s, 2006, 48) in
  let s = ints_set(s, 2007, 46) in
  let s = ints_set(s, 2008, 50) in
  let s = ints_set(s, 2009, 53) in
  let s = ints_set(s, 2010, 54) in
  let s = ints_set(s, 2011, 32) in
  let s = ints_set(s, 2012, 98) in
  let s = ints_set(s, 2013, 97) in
  let s = ints_set(s, 2014, 100) in
  let s = ints_set(s, 2015, 46) in
  let s = ints_set(s, 2016, 108) in
  let s = ints_set(s, 2017, 111) in
  let s = ints_set(s, 2018, 99) in
  let s = ints_set(s, 2019, 97) in
  let s = ints_set(s, 2020, 108) in
  let s = ints_set(s, 2021, 10) in
  let s = iterate(parse_step, 23, s, 22) in
  rec_vec(s, 23, 0);

// V24: v4 5 octets (expected=0, len=22)
fn run_v24(s: ints) -> ints =
  let s = reset_state(s) in
  let s = ints_set(s, 2000, 49) in
  let s = ints_set(s, 2001, 50) in
  let s = ints_set(s, 2002, 55) in
  let s = ints_set(s, 2003, 46) in
  let s = ints_set(s, 2004, 48) in
  let s = ints_set(s, 2005, 46) in
  let s = ints_set(s, 2006, 48) in
  let s = ints_set(s, 2007, 46) in
  let s = ints_set(s, 2008, 49) in
  let s = ints_set(s, 2009, 46) in
  let s = ints_set(s, 2010, 50) in
  let s = ints_set(s, 2011, 32) in
  let s = ints_set(s, 2012, 98) in
  let s = ints_set(s, 2013, 97) in
  let s = ints_set(s, 2014, 100) in
  let s = ints_set(s, 2015, 46) in
  let s = ints_set(s, 2016, 108) in
  let s = ints_set(s, 2017, 111) in
  let s = ints_set(s, 2018, 99) in
  let s = ints_set(s, 2019, 97) in
  let s = ints_set(s, 2020, 108) in
  let s = ints_set(s, 2021, 10) in
  let s = iterate(parse_step, 23, s, 22) in
  rec_vec(s, 24, 0);

// V25: v4 3 octets (expected=0, len=18)
fn run_v25(s: ints) -> ints =
  let s = reset_state(s) in
  let s = ints_set(s, 2000, 49) in
  let s = ints_set(s, 2001, 50) in
  let s = ints_set(s, 2002, 55) in
  let s = ints_set(s, 2003, 46) in
  let s = ints_set(s, 2004, 48) in
  let s = ints_set(s, 2005, 46) in
  let s = ints_set(s, 2006, 48) in
  let s = ints_set(s, 2007, 32) in
  let s = ints_set(s, 2008, 98) in
  let s = ints_set(s, 2009, 97) in
  let s = ints_set(s, 2010, 100) in
  let s = ints_set(s, 2011, 46) in
  let s = ints_set(s, 2012, 108) in
  let s = ints_set(s, 2013, 111) in
  let s = ints_set(s, 2014, 99) in
  let s = ints_set(s, 2015, 97) in
  let s = ints_set(s, 2016, 108) in
  let s = ints_set(s, 2017, 10) in
  let s = iterate(parse_step, 19, s, 18) in
  rec_vec(s, 25, 0);

// V26: v4 leading zero last octet (expected=0, len=21)
fn run_v26(s: ints) -> ints =
  let s = reset_state(s) in
  let s = ints_set(s, 2000, 49) in
  let s = ints_set(s, 2001, 50) in
  let s = ints_set(s, 2002, 55) in
  let s = ints_set(s, 2003, 46) in
  let s = ints_set(s, 2004, 48) in
  let s = ints_set(s, 2005, 46) in
  let s = ints_set(s, 2006, 48) in
  let s = ints_set(s, 2007, 46) in
  let s = ints_set(s, 2008, 48) in
  let s = ints_set(s, 2009, 49) in
  let s = ints_set(s, 2010, 32) in
  let s = ints_set(s, 2011, 98) in
  let s = ints_set(s, 2012, 97) in
  let s = ints_set(s, 2013, 100) in
  let s = ints_set(s, 2014, 46) in
  let s = ints_set(s, 2015, 108) in
  let s = ints_set(s, 2016, 111) in
  let s = ints_set(s, 2017, 99) in
  let s = ints_set(s, 2018, 97) in
  let s = ints_set(s, 2019, 108) in
  let s = ints_set(s, 2020, 10) in
  let s = iterate(parse_step, 22, s, 21) in
  rec_vec(s, 26, 0);

// V27: v4 leading zero first octet (expected=0, len=19)
fn run_v27(s: ints) -> ints =
  let s = reset_state(s) in
  let s = ints_set(s, 2000, 48) in
  let s = ints_set(s, 2001, 49) in
  let s = ints_set(s, 2002, 46) in
  let s = ints_set(s, 2003, 50) in
  let s = ints_set(s, 2004, 46) in
  let s = ints_set(s, 2005, 51) in
  let s = ints_set(s, 2006, 46) in
  let s = ints_set(s, 2007, 52) in
  let s = ints_set(s, 2008, 32) in
  let s = ints_set(s, 2009, 98) in
  let s = ints_set(s, 2010, 97) in
  let s = ints_set(s, 2011, 100) in
  let s = ints_set(s, 2012, 46) in
  let s = ints_set(s, 2013, 108) in
  let s = ints_set(s, 2014, 111) in
  let s = ints_set(s, 2015, 99) in
  let s = ints_set(s, 2016, 97) in
  let s = ints_set(s, 2017, 108) in
  let s = ints_set(s, 2018, 10) in
  let s = iterate(parse_step, 20, s, 19) in
  rec_vec(s, 27, 0);

// V28: v4 empty octet (expected=0, len=19)
fn run_v28(s: ints) -> ints =
  let s = reset_state(s) in
  let s = ints_set(s, 2000, 49) in
  let s = ints_set(s, 2001, 50) in
  let s = ints_set(s, 2002, 55) in
  let s = ints_set(s, 2003, 46) in
  let s = ints_set(s, 2004, 46) in
  let s = ints_set(s, 2005, 48) in
  let s = ints_set(s, 2006, 46) in
  let s = ints_set(s, 2007, 49) in
  let s = ints_set(s, 2008, 32) in
  let s = ints_set(s, 2009, 98) in
  let s = ints_set(s, 2010, 97) in
  let s = ints_set(s, 2011, 100) in
  let s = ints_set(s, 2012, 46) in
  let s = ints_set(s, 2013, 108) in
  let s = ints_set(s, 2014, 111) in
  let s = ints_set(s, 2015, 99) in
  let s = ints_set(s, 2016, 97) in
  let s = ints_set(s, 2017, 108) in
  let s = ints_set(s, 2018, 10) in
  let s = iterate(parse_step, 20, s, 19) in
  rec_vec(s, 28, 0);

// V29: v4 trailing dot (expected=0, len=21)
fn run_v29(s: ints) -> ints =
  let s = reset_state(s) in
  let s = ints_set(s, 2000, 49) in
  let s = ints_set(s, 2001, 50) in
  let s = ints_set(s, 2002, 55) in
  let s = ints_set(s, 2003, 46) in
  let s = ints_set(s, 2004, 48) in
  let s = ints_set(s, 2005, 46) in
  let s = ints_set(s, 2006, 48) in
  let s = ints_set(s, 2007, 46) in
  let s = ints_set(s, 2008, 49) in
  let s = ints_set(s, 2009, 46) in
  let s = ints_set(s, 2010, 32) in
  let s = ints_set(s, 2011, 98) in
  let s = ints_set(s, 2012, 97) in
  let s = ints_set(s, 2013, 100) in
  let s = ints_set(s, 2014, 46) in
  let s = ints_set(s, 2015, 108) in
  let s = ints_set(s, 2016, 111) in
  let s = ints_set(s, 2017, 99) in
  let s = ints_set(s, 2018, 97) in
  let s = ints_set(s, 2019, 108) in
  let s = ints_set(s, 2020, 10) in
  let s = iterate(parse_step, 22, s, 21) in
  rec_vec(s, 29, 0);

// V30: bare digits no sep (expected=0, len=17)
fn run_v30(s: ints) -> ints =
  let s = reset_state(s) in
  let s = ints_set(s, 2000, 49) in
  let s = ints_set(s, 2001, 50) in
  let s = ints_set(s, 2002, 55) in
  let s = ints_set(s, 2003, 48) in
  let s = ints_set(s, 2004, 48) in
  let s = ints_set(s, 2005, 49) in
  let s = ints_set(s, 2006, 32) in
  let s = ints_set(s, 2007, 98) in
  let s = ints_set(s, 2008, 97) in
  let s = ints_set(s, 2009, 100) in
  let s = ints_set(s, 2010, 46) in
  let s = ints_set(s, 2011, 108) in
  let s = ints_set(s, 2012, 111) in
  let s = ints_set(s, 2013, 99) in
  let s = ints_set(s, 2014, 97) in
  let s = ints_set(s, 2015, 108) in
  let s = ints_set(s, 2016, 10) in
  let s = iterate(parse_step, 18, s, 17) in
  rec_vec(s, 30, 0);

// V31: v6 double dcolon (expected=0, len=20)
fn run_v31(s: ints) -> ints =
  let s = reset_state(s) in
  let s = ints_set(s, 2000, 50) in
  let s = ints_set(s, 2001, 48) in
  let s = ints_set(s, 2002, 48) in
  let s = ints_set(s, 2003, 49) in
  let s = ints_set(s, 2004, 58) in
  let s = ints_set(s, 2005, 58) in
  let s = ints_set(s, 2006, 100) in
  let s = ints_set(s, 2007, 98) in
  let s = ints_set(s, 2008, 56) in
  let s = ints_set(s, 2009, 58) in
  let s = ints_set(s, 2010, 58) in
  let s = ints_set(s, 2011, 49) in
  let s = ints_set(s, 2012, 32) in
  let s = ints_set(s, 2013, 98) in
  let s = ints_set(s, 2014, 97) in
  let s = ints_set(s, 2015, 100) in
  let s = ints_set(s, 2016, 46) in
  let s = ints_set(s, 2017, 118) in
  let s = ints_set(s, 2018, 54) in
  let s = ints_set(s, 2019, 10) in
  let s = iterate(parse_step, 21, s, 20) in
  rec_vec(s, 31, 0);

// V32: v6 7 groups no dcolon (expected=0, len=21)
fn run_v32(s: ints) -> ints =
  let s = reset_state(s) in
  let s = ints_set(s, 2000, 49) in
  let s = ints_set(s, 2001, 58) in
  let s = ints_set(s, 2002, 50) in
  let s = ints_set(s, 2003, 58) in
  let s = ints_set(s, 2004, 51) in
  let s = ints_set(s, 2005, 58) in
  let s = ints_set(s, 2006, 52) in
  let s = ints_set(s, 2007, 58) in
  let s = ints_set(s, 2008, 53) in
  let s = ints_set(s, 2009, 58) in
  let s = ints_set(s, 2010, 54) in
  let s = ints_set(s, 2011, 58) in
  let s = ints_set(s, 2012, 55) in
  let s = ints_set(s, 2013, 32) in
  let s = ints_set(s, 2014, 98) in
  let s = ints_set(s, 2015, 97) in
  let s = ints_set(s, 2016, 100) in
  let s = ints_set(s, 2017, 46) in
  let s = ints_set(s, 2018, 118) in
  let s = ints_set(s, 2019, 54) in
  let s = ints_set(s, 2020, 10) in
  let s = iterate(parse_step, 22, s, 21) in
  rec_vec(s, 32, 0);

// V33: v6 9 groups (expected=0, len=25)
fn run_v33(s: ints) -> ints =
  let s = reset_state(s) in
  let s = ints_set(s, 2000, 49) in
  let s = ints_set(s, 2001, 58) in
  let s = ints_set(s, 2002, 50) in
  let s = ints_set(s, 2003, 58) in
  let s = ints_set(s, 2004, 51) in
  let s = ints_set(s, 2005, 58) in
  let s = ints_set(s, 2006, 52) in
  let s = ints_set(s, 2007, 58) in
  let s = ints_set(s, 2008, 53) in
  let s = ints_set(s, 2009, 58) in
  let s = ints_set(s, 2010, 54) in
  let s = ints_set(s, 2011, 58) in
  let s = ints_set(s, 2012, 55) in
  let s = ints_set(s, 2013, 58) in
  let s = ints_set(s, 2014, 56) in
  let s = ints_set(s, 2015, 58) in
  let s = ints_set(s, 2016, 57) in
  let s = ints_set(s, 2017, 32) in
  let s = ints_set(s, 2018, 98) in
  let s = ints_set(s, 2019, 97) in
  let s = ints_set(s, 2020, 100) in
  let s = ints_set(s, 2021, 46) in
  let s = ints_set(s, 2022, 118) in
  let s = ints_set(s, 2023, 54) in
  let s = ints_set(s, 2024, 10) in
  let s = iterate(parse_step, 26, s, 25) in
  rec_vec(s, 33, 0);

// V34: v6 8 groups with dcolon (expected=0, len=25)
fn run_v34(s: ints) -> ints =
  let s = reset_state(s) in
  let s = ints_set(s, 2000, 49) in
  let s = ints_set(s, 2001, 58) in
  let s = ints_set(s, 2002, 50) in
  let s = ints_set(s, 2003, 58) in
  let s = ints_set(s, 2004, 51) in
  let s = ints_set(s, 2005, 58) in
  let s = ints_set(s, 2006, 52) in
  let s = ints_set(s, 2007, 58) in
  let s = ints_set(s, 2008, 53) in
  let s = ints_set(s, 2009, 58) in
  let s = ints_set(s, 2010, 54) in
  let s = ints_set(s, 2011, 58) in
  let s = ints_set(s, 2012, 55) in
  let s = ints_set(s, 2013, 58) in
  let s = ints_set(s, 2014, 56) in
  let s = ints_set(s, 2015, 58) in
  let s = ints_set(s, 2016, 58) in
  let s = ints_set(s, 2017, 32) in
  let s = ints_set(s, 2018, 98) in
  let s = ints_set(s, 2019, 97) in
  let s = ints_set(s, 2020, 100) in
  let s = ints_set(s, 2021, 46) in
  let s = ints_set(s, 2022, 118) in
  let s = ints_set(s, 2023, 54) in
  let s = ints_set(s, 2024, 10) in
  let s = iterate(parse_step, 26, s, 25) in
  rec_vec(s, 34, 0);

// V35: v6 triple colon (expected=0, len=20)
fn run_v35(s: ints) -> ints =
  let s = reset_state(s) in
  let s = ints_set(s, 2000, 50) in
  let s = ints_set(s, 2001, 48) in
  let s = ints_set(s, 2002, 48) in
  let s = ints_set(s, 2003, 49) in
  let s = ints_set(s, 2004, 58) in
  let s = ints_set(s, 2005, 100) in
  let s = ints_set(s, 2006, 98) in
  let s = ints_set(s, 2007, 56) in
  let s = ints_set(s, 2008, 58) in
  let s = ints_set(s, 2009, 58) in
  let s = ints_set(s, 2010, 58) in
  let s = ints_set(s, 2011, 49) in
  let s = ints_set(s, 2012, 32) in
  let s = ints_set(s, 2013, 98) in
  let s = ints_set(s, 2014, 97) in
  let s = ints_set(s, 2015, 100) in
  let s = ints_set(s, 2016, 46) in
  let s = ints_set(s, 2017, 118) in
  let s = ints_set(s, 2018, 54) in
  let s = ints_set(s, 2019, 10) in
  let s = iterate(parse_step, 21, s, 20) in
  rec_vec(s, 35, 0);

// V36: v6 single leading colon (expected=0, len=22)
fn run_v36(s: ints) -> ints =
  let s = reset_state(s) in
  let s = ints_set(s, 2000, 58) in
  let s = ints_set(s, 2001, 49) in
  let s = ints_set(s, 2002, 58) in
  let s = ints_set(s, 2003, 50) in
  let s = ints_set(s, 2004, 58) in
  let s = ints_set(s, 2005, 51) in
  let s = ints_set(s, 2006, 58) in
  let s = ints_set(s, 2007, 52) in
  let s = ints_set(s, 2008, 58) in
  let s = ints_set(s, 2009, 53) in
  let s = ints_set(s, 2010, 58) in
  let s = ints_set(s, 2011, 54) in
  let s = ints_set(s, 2012, 58) in
  let s = ints_set(s, 2013, 55) in
  let s = ints_set(s, 2014, 32) in
  let s = ints_set(s, 2015, 98) in
  let s = ints_set(s, 2016, 97) in
  let s = ints_set(s, 2017, 100) in
  let s = ints_set(s, 2018, 46) in
  let s = ints_set(s, 2019, 118) in
  let s = ints_set(s, 2020, 54) in
  let s = ints_set(s, 2021, 10) in
  let s = iterate(parse_step, 23, s, 22) in
  rec_vec(s, 36, 0);

// V37: v6 single trailing colon (expected=0, len=16)
fn run_v37(s: ints) -> ints =
  let s = reset_state(s) in
  let s = ints_set(s, 2000, 102) in
  let s = ints_set(s, 2001, 101) in
  let s = ints_set(s, 2002, 56) in
  let s = ints_set(s, 2003, 48) in
  let s = ints_set(s, 2004, 58) in
  let s = ints_set(s, 2005, 58) in
  let s = ints_set(s, 2006, 49) in
  let s = ints_set(s, 2007, 58) in
  let s = ints_set(s, 2008, 32) in
  let s = ints_set(s, 2009, 98) in
  let s = ints_set(s, 2010, 97) in
  let s = ints_set(s, 2011, 100) in
  let s = ints_set(s, 2012, 46) in
  let s = ints_set(s, 2013, 118) in
  let s = ints_set(s, 2014, 54) in
  let s = ints_set(s, 2015, 10) in
  let s = iterate(parse_step, 17, s, 16) in
  rec_vec(s, 37, 0);

// V38: v6 group gt 4 hex (expected=0, len=21)
fn run_v38(s: ints) -> ints =
  let s = reset_state(s) in
  let s = ints_set(s, 2000, 50) in
  let s = ints_set(s, 2001, 48) in
  let s = ints_set(s, 2002, 48) in
  let s = ints_set(s, 2003, 49) in
  let s = ints_set(s, 2004, 58) in
  let s = ints_set(s, 2005, 49) in
  let s = ints_set(s, 2006, 50) in
  let s = ints_set(s, 2007, 51) in
  let s = ints_set(s, 2008, 52) in
  let s = ints_set(s, 2009, 53) in
  let s = ints_set(s, 2010, 58) in
  let s = ints_set(s, 2011, 58) in
  let s = ints_set(s, 2012, 49) in
  let s = ints_set(s, 2013, 32) in
  let s = ints_set(s, 2014, 98) in
  let s = ints_set(s, 2015, 97) in
  let s = ints_set(s, 2016, 100) in
  let s = ints_set(s, 2017, 46) in
  let s = ints_set(s, 2018, 118) in
  let s = ints_set(s, 2019, 54) in
  let s = ints_set(s, 2020, 10) in
  let s = iterate(parse_step, 22, s, 21) in
  rec_vec(s, 38, 0);

// V39: hostname leading hyphen (expected=0, len=21)
fn run_v39(s: ints) -> ints =
  let s = reset_state(s) in
  let s = ints_set(s, 2000, 49) in
  let s = ints_set(s, 2001, 50) in
  let s = ints_set(s, 2002, 55) in
  let s = ints_set(s, 2003, 46) in
  let s = ints_set(s, 2004, 48) in
  let s = ints_set(s, 2005, 46) in
  let s = ints_set(s, 2006, 48) in
  let s = ints_set(s, 2007, 46) in
  let s = ints_set(s, 2008, 49) in
  let s = ints_set(s, 2009, 32) in
  let s = ints_set(s, 2010, 45) in
  let s = ints_set(s, 2011, 98) in
  let s = ints_set(s, 2012, 97) in
  let s = ints_set(s, 2013, 100) in
  let s = ints_set(s, 2014, 46) in
  let s = ints_set(s, 2015, 108) in
  let s = ints_set(s, 2016, 111) in
  let s = ints_set(s, 2017, 99) in
  let s = ints_set(s, 2018, 97) in
  let s = ints_set(s, 2019, 108) in
  let s = ints_set(s, 2020, 10) in
  let s = iterate(parse_step, 22, s, 21) in
  rec_vec(s, 39, 0);

// V40: hostname trailing hyphen (expected=0, len=21)
fn run_v40(s: ints) -> ints =
  let s = reset_state(s) in
  let s = ints_set(s, 2000, 49) in
  let s = ints_set(s, 2001, 50) in
  let s = ints_set(s, 2002, 55) in
  let s = ints_set(s, 2003, 46) in
  let s = ints_set(s, 2004, 48) in
  let s = ints_set(s, 2005, 46) in
  let s = ints_set(s, 2006, 48) in
  let s = ints_set(s, 2007, 46) in
  let s = ints_set(s, 2008, 49) in
  let s = ints_set(s, 2009, 32) in
  let s = ints_set(s, 2010, 98) in
  let s = ints_set(s, 2011, 97) in
  let s = ints_set(s, 2012, 100) in
  let s = ints_set(s, 2013, 45) in
  let s = ints_set(s, 2014, 46) in
  let s = ints_set(s, 2015, 108) in
  let s = ints_set(s, 2016, 111) in
  let s = ints_set(s, 2017, 99) in
  let s = ints_set(s, 2018, 97) in
  let s = ints_set(s, 2019, 108) in
  let s = ints_set(s, 2020, 10) in
  let s = iterate(parse_step, 22, s, 21) in
  rec_vec(s, 40, 0);

// V41: hostname double dot (expected=0, len=21)
fn run_v41(s: ints) -> ints =
  let s = reset_state(s) in
  let s = ints_set(s, 2000, 49) in
  let s = ints_set(s, 2001, 50) in
  let s = ints_set(s, 2002, 55) in
  let s = ints_set(s, 2003, 46) in
  let s = ints_set(s, 2004, 48) in
  let s = ints_set(s, 2005, 46) in
  let s = ints_set(s, 2006, 48) in
  let s = ints_set(s, 2007, 46) in
  let s = ints_set(s, 2008, 49) in
  let s = ints_set(s, 2009, 32) in
  let s = ints_set(s, 2010, 98) in
  let s = ints_set(s, 2011, 97) in
  let s = ints_set(s, 2012, 100) in
  let s = ints_set(s, 2013, 46) in
  let s = ints_set(s, 2014, 46) in
  let s = ints_set(s, 2015, 108) in
  let s = ints_set(s, 2016, 111) in
  let s = ints_set(s, 2017, 99) in
  let s = ints_set(s, 2018, 97) in
  let s = ints_set(s, 2019, 108) in
  let s = ints_set(s, 2020, 10) in
  let s = iterate(parse_step, 22, s, 21) in
  rec_vec(s, 41, 0);

// V42: hostname underscore (expected=0, len=25)
fn run_v42(s: ints) -> ints =
  let s = reset_state(s) in
  let s = ints_set(s, 2000, 49) in
  let s = ints_set(s, 2001, 50) in
  let s = ints_set(s, 2002, 55) in
  let s = ints_set(s, 2003, 46) in
  let s = ints_set(s, 2004, 48) in
  let s = ints_set(s, 2005, 46) in
  let s = ints_set(s, 2006, 48) in
  let s = ints_set(s, 2007, 46) in
  let s = ints_set(s, 2008, 49) in
  let s = ints_set(s, 2009, 32) in
  let s = ints_set(s, 2010, 98) in
  let s = ints_set(s, 2011, 97) in
  let s = ints_set(s, 2012, 100) in
  let s = ints_set(s, 2013, 95) in
  let s = ints_set(s, 2014, 104) in
  let s = ints_set(s, 2015, 111) in
  let s = ints_set(s, 2016, 115) in
  let s = ints_set(s, 2017, 116) in
  let s = ints_set(s, 2018, 46) in
  let s = ints_set(s, 2019, 108) in
  let s = ints_set(s, 2020, 111) in
  let s = ints_set(s, 2021, 99) in
  let s = ints_set(s, 2022, 97) in
  let s = ints_set(s, 2023, 108) in
  let s = ints_set(s, 2024, 10) in
  let s = iterate(parse_step, 26, s, 25) in
  rec_vec(s, 42, 0);

// V43: control byte in hostname (expected=0, len=19)
fn run_v43(s: ints) -> ints =
  let s = reset_state(s) in
  let s = ints_set(s, 2000, 49) in
  let s = ints_set(s, 2001, 50) in
  let s = ints_set(s, 2002, 55) in
  let s = ints_set(s, 2003, 46) in
  let s = ints_set(s, 2004, 48) in
  let s = ints_set(s, 2005, 46) in
  let s = ints_set(s, 2006, 48) in
  let s = ints_set(s, 2007, 46) in
  let s = ints_set(s, 2008, 49) in
  let s = ints_set(s, 2009, 32) in
  let s = ints_set(s, 2010, 98) in
  let s = ints_set(s, 2011, 97) in
  let s = ints_set(s, 2012, 100) in
  let s = ints_set(s, 2013, 1) in
  let s = ints_set(s, 2014, 104) in
  let s = ints_set(s, 2015, 111) in
  let s = ints_set(s, 2016, 115) in
  let s = ints_set(s, 2017, 116) in
  let s = ints_set(s, 2018, 10) in
  let s = iterate(parse_step, 20, s, 19) in
  rec_vec(s, 43, 0);

fn main(s: ints) -> ints =
  let s = ints_set(s, 0, 1213158228) in
  let s = ints_set(s, 1, 0) in
  let s = ints_set(s, 2, 0) in
  let s = ints_set(s, 3, 0) in
  let s = run_v0(s) in
  let s = run_v1(s) in
  let s = run_v2(s) in
  let s = run_v3(s) in
  let s = run_v4(s) in
  let s = run_v5(s) in
  let s = run_v6(s) in
  let s = run_v7(s) in
  let s = run_v8(s) in
  let s = run_v9(s) in
  let s = run_v10(s) in
  let s = run_v11(s) in
  let s = run_v12(s) in
  let s = run_v13(s) in
  let s = run_v14(s) in
  let s = run_v15(s) in
  let s = run_v16(s) in
  let s = run_v17(s) in
  let s = run_v18(s) in
  let s = run_v19(s) in
  let s = run_v20(s) in
  let s = run_v21(s) in
  let s = run_v22(s) in
  let s = run_v23(s) in
  let s = run_v24(s) in
  let s = run_v25(s) in
  let s = run_v26(s) in
  let s = run_v27(s) in
  let s = run_v28(s) in
  let s = run_v29(s) in
  let s = run_v30(s) in
  let s = run_v31(s) in
  let s = run_v32(s) in
  let s = run_v33(s) in
  let s = run_v34(s) in
  let s = run_v35(s) in
  let s = run_v36(s) in
  let s = run_v37(s) in
  let s = run_v38(s) in
  let s = run_v39(s) in
  let s = run_v40(s) in
  let s = run_v41(s) in
  let s = run_v42(s) in
  let s = run_v43(s) in
  let p = ints_get(s, 1, 0) in
  let f = ints_get(s, 2, 0) in
  let t = ints_get(s, 3, 0) in
  let all_ok = p == t ? (f == 0 ? 1 : 0) : 0 in
  let s = ints_set(s, 4, all_ok) in
  s;
