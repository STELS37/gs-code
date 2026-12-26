// lefthook-yaml-cfg-hdr-pure-gs: standalone pure-GS zero-libc lefthook.yml validator
// Single flat iterate() FSM per case, strictly linear s:ints, zero nested iterate().

fn rd(s:ints, i:int) -> int = ints_get(s, i, 0);
fn wr(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);
fn is_ws(c:int) -> int = ((c == 32) || (c == 9)) ? 1 : 0;
fn is_ctrl(c:int) -> int = (((c >= 0) && (c < 32) && (c != 9) && (c != 10) && (c != 13)) || (c == 127)) ? 1 : 0;
fn keep_err(e:int, ne:int) -> int = (e != 0) ? e : ne;
fn m_k1(s:ints, len:int) -> int = ((len == 10) && (rd(s, 700) == 112) && (rd(s, 701) == 114) && (rd(s, 702) == 101) && (rd(s, 703) == 45) && (rd(s, 704) == 99) && (rd(s, 705) == 111) && (rd(s, 706) == 109) && (rd(s, 707) == 109) && (rd(s, 708) == 105) && (rd(s, 709) == 116)) ? 1 : 0;
fn m_k2(s:ints, len:int) -> int = ((len == 8) && (rd(s, 700) == 112) && (rd(s, 701) == 114) && (rd(s, 702) == 101) && (rd(s, 703) == 45) && (rd(s, 704) == 112) && (rd(s, 705) == 117) && (rd(s, 706) == 115) && (rd(s, 707) == 104)) ? 1 : 0;
fn m_k3(s:ints, len:int) -> int = ((len == 10) && (rd(s, 700) == 99) && (rd(s, 701) == 111) && (rd(s, 702) == 109) && (rd(s, 703) == 109) && (rd(s, 704) == 105) && (rd(s, 705) == 116) && (rd(s, 706) == 45) && (rd(s, 707) == 109) && (rd(s, 708) == 115) && (rd(s, 709) == 103)) ? 1 : 0;
fn m_k4(s:ints, len:int) -> int = ((len == 18) && (rd(s, 700) == 112) && (rd(s, 701) == 114) && (rd(s, 702) == 101) && (rd(s, 703) == 112) && (rd(s, 704) == 97) && (rd(s, 705) == 114) && (rd(s, 706) == 101) && (rd(s, 707) == 45) && (rd(s, 708) == 99) && (rd(s, 709) == 111) && (rd(s, 710) == 109) && (rd(s, 711) == 109) && (rd(s, 712) == 105) && (rd(s, 713) == 116) && (rd(s, 714) == 45) && (rd(s, 715) == 109) && (rd(s, 716) == 115) && (rd(s, 717) == 103)) ? 1 : 0;
fn m_k5(s:ints, len:int) -> int = ((len == 10) && (rd(s, 700) == 112) && (rd(s, 701) == 111) && (rd(s, 702) == 115) && (rd(s, 703) == 116) && (rd(s, 704) == 45) && (rd(s, 705) == 109) && (rd(s, 706) == 101) && (rd(s, 707) == 114) && (rd(s, 708) == 103) && (rd(s, 709) == 101)) ? 1 : 0;
fn m_k6(s:ints, len:int) -> int = ((len == 13) && (rd(s, 700) == 112) && (rd(s, 701) == 111) && (rd(s, 702) == 115) && (rd(s, 703) == 116) && (rd(s, 704) == 45) && (rd(s, 705) == 99) && (rd(s, 706) == 104) && (rd(s, 707) == 101) && (rd(s, 708) == 99) && (rd(s, 709) == 107) && (rd(s, 710) == 111) && (rd(s, 711) == 117) && (rd(s, 712) == 116)) ? 1 : 0;
fn m_k7(s:ints, len:int) -> int = ((len == 6) && (rd(s, 700) == 99) && (rd(s, 701) == 111) && (rd(s, 702) == 108) && (rd(s, 703) == 111) && (rd(s, 704) == 114) && (rd(s, 705) == 115)) ? 1 : 0;
fn m_k8(s:ints, len:int) -> int = ((len == 11) && (rd(s, 700) == 109) && (rd(s, 701) == 105) && (rd(s, 702) == 110) && (rd(s, 703) == 95) && (rd(s, 704) == 118) && (rd(s, 705) == 101) && (rd(s, 706) == 114) && (rd(s, 707) == 115) && (rd(s, 708) == 105) && (rd(s, 709) == 111) && (rd(s, 710) == 110)) ? 1 : 0;
fn m_k9(s:ints, len:int) -> int = ((len == 6) && (rd(s, 700) == 111) && (rd(s, 701) == 117) && (rd(s, 702) == 116) && (rd(s, 703) == 112) && (rd(s, 704) == 117) && (rd(s, 705) == 116)) ? 1 : 0;
fn m_k10(s:ints, len:int) -> int = ((len == 11) && (rd(s, 700) == 115) && (rd(s, 701) == 107) && (rd(s, 702) == 105) && (rd(s, 703) == 112) && (rd(s, 704) == 95) && (rd(s, 705) == 111) && (rd(s, 706) == 117) && (rd(s, 707) == 116) && (rd(s, 708) == 112) && (rd(s, 709) == 117) && (rd(s, 710) == 116)) ? 1 : 0;
fn m_k11(s:ints, len:int) -> int = ((len == 2) && (rd(s, 700) == 114) && (rd(s, 701) == 99)) ? 1 : 0;
fn m_k12(s:ints, len:int) -> int = ((len == 7) && (rd(s, 700) == 101) && (rd(s, 701) == 120) && (rd(s, 702) == 116) && (rd(s, 703) == 101) && (rd(s, 704) == 110) && (rd(s, 705) == 100) && (rd(s, 706) == 115)) ? 1 : 0;
fn m_true(s:ints, len:int) -> int = ((len == 4) && (rd(s, 800) == 116) && (rd(s, 801) == 114) && (rd(s, 802) == 117) && (rd(s, 803) == 101)) ? 1 : 0;
fn m_false(s:ints, len:int) -> int = ((len == 5) && (rd(s, 800) == 102) && (rd(s, 801) == 97) && (rd(s, 802) == 108) && (rd(s, 803) == 115) && (rd(s, 804) == 101)) ? 1 : 0;

fn key_id(s:ints, len:int) -> int =
  (m_k1(s, len) == 1) ? 1 :
  ((m_k2(s, len) == 1) ? 2 :
  ((m_k3(s, len) == 1) ? 3 :
  ((m_k4(s, len) == 1) ? 4 :
  ((m_k5(s, len) == 1) ? 5 :
  ((m_k6(s, len) == 1) ? 6 :
  ((m_k7(s, len) == 1) ? 7 :
  ((m_k8(s, len) == 1) ? 8 :
  ((m_k9(s, len) == 1) ? 9 :
  ((m_k10(s, len) == 1) ? 10 :
  ((m_k11(s, len) == 1) ? 11 :
  ((m_k12(s, len) == 1) ? 12 : 0)))))))))));

fn key_bit(kid:int) -> int =
  (kid == 1) ? 1 :
  ((kid == 2) ? 2 :
  ((kid == 3) ? 4 :
  ((kid == 4) ? 8 :
  ((kid == 5) ? 16 :
  ((kid == 6) ? 32 :
  ((kid == 7) ? 64 :
  ((kid == 8) ? 128 :
  ((kid == 9) ? 256 :
  ((kid == 10) ? 512 :
  ((kid == 11) ? 1024 :
  ((kid == 12) ? 2048 : 0)))))))))));

fn key_kind(kid:int) -> int =
  ((kid > 0) && (kid < 7)) ? 1 :
  ((kid == 7) ? 2 :
  (((kid == 8) || (kid == 11)) ? 3 :
  (((kid == 9) || (kid == 10) || (kid == 12)) ? 4 : 0)));

fn has_bit(mask:int, bit:int) -> int = (bit > 0) ? ((mask / bit) % 2) : 0;

// Slot 560 = committed seen bitmask (READ in do_top_col_g, WRITTEN only in do_p0_g).
// Slot 572 = pending key bit (WRITTEN in do_top_col_g, FLUSHED into 560 & cleared in do_p0_g).
fn do_top_col_g(s:ints, act:int) -> ints =
  let kl = rd(s, 506) in
  let kid = (act == 1) ? key_id(s, kl) : 0 in
  let bit = (act == 1) ? key_bit(kid) : 0 in
  let mask = rd(s, 560) in
  let dup = (act == 1) ? has_bit(mask, bit) : 0 in
  let e0 = rd(s, 501) in
  let ec0 = act * ((kl == 0) ? 7 : ((kid == 0) ? 4 : (dup * 5))) in
  let s0 = wr(s, 501, keep_err(e0, ec0)) in
  let s1 = wr(s0, 572, (act == 1) ? bit : rd(s0, 572)) in
  let tc = rd(s1, 504) in
  let s2 = wr(s1, 504, tc + (act * ((kid > 0) ? 1 : 0))) in
  let old_top = rd(s2, 505) in
  let s3 = wr(s2, 505, (act == 1) ? kid : old_top) in
  let old_kk = rd(s3, 510) in
  let kk = (act == 1) ? key_kind(kid) : old_kk in
  let s4 = wr(s3, 510, kk) in
  let old_vl = rd(s4, 507) in
  let s5 = wr(s4, 507, (act == 1) ? 0 : old_vl) in
  let old_nv = rd(s5, 508) in
  let s6 = wr(s5, 508, (act == 1) ? 0 : old_nv) in
  let old_ph = rd(s6, 502) in
  wr(s6, 502, (act == 1) ? ((kk == 1) ? 7 : 2) : old_ph);

fn flush_pending(s:ints, act:int) -> ints =
  let pend = rd(s, 572) in
  let mask = rd(s, 560) in
  let has = has_bit(mask, pend) in
  let s1 = wr(s, 560, (act == 1) ? (mask + ((1 - has) * pend)) : mask) in
  wr(s1, 572, (act == 1) ? 0 : pend);

fn do_eol_g(s:ints, act:int) -> ints =
  let ph = rd(s, 502) in
  let kk = rd(s, 510) in
  let vl = rd(s, 507) in
  let e0 = rd(s, 501) in
  let bad_p1 = (ph == 1) ? 7 : 0 in
  let bad_p8 = (ph == 8) ? 8 : 0 in
  let bad_p11 = (ph == 11) ? 10 : 0 in
  let chk_colors = ((kk == 2) && ((ph == 2) || (ph == 3))) ? 1 : 0 in
  let colors_ok = ((m_true(s, vl) == 1) || (m_false(s, vl) == 1)) ? 1 : 0 in
  let bad_colors = chk_colors * (1 - colors_ok) * 9 in
  let ec = act * ((bad_p1 != 0) ? bad_p1 : ((bad_p8 != 0) ? bad_p8 : ((bad_p11 != 0) ? bad_p11 : bad_colors))) in
  let s1 = wr(s, 501, keep_err(e0, ec)) in
  let s2 = wr(s1, 502, (act == 1) ? 0 : ph) in
  let old_ind = rd(s2, 503) in
  let s3 = wr(s2, 503, (act == 1) ? 0 : old_ind) in
  let old_kl = rd(s3, 506) in
  let s4 = wr(s3, 506, (act == 1) ? 0 : old_kl) in
  let s5 = wr(s4, 507, (act == 1) ? 0 : vl) in
  let old_nv = rd(s5, 508) in
  wr(s5, 508, (act == 1) ? 0 : old_nv);

fn do_p0_g(s:ints, c:int, act:int) -> ints =
  let sf = flush_pending(s, act) in
  let ind = rd(sf, 503) in
  let tc = rd(sf, 504) in
  let e0 = rd(sf, 501) in
  let is_sp = (c == 32) ? 1 : 0 in
  let is_tab = (c == 9) ? 1 : 0 in
  let is_hash = (c == 35) ? 1 : 0 in
  let is_col = (c == 58) ? 1 : 0 in
  let ec = act * ((is_tab == 1) ? 3 : (((is_sp == 0) && (is_hash == 0) && (ind > 0) && (tc == 0)) ? 6 : (((is_sp == 0) && (is_hash == 0) && (ind == 0) && (is_col == 1)) ? 7 : 0))) in
  let s1 = wr(sf, 501, keep_err(e0, ec)) in
  let s2 = wr(s1, 503, ind + (act * is_sp)) in
  let start_key = act * (1 - is_sp) * (1 - is_tab) * (1 - is_hash) * (1 - is_col) * ((ind == 0) ? 1 : 0) in
  let start_nest = act * (1 - is_sp) * (1 - is_tab) * (1 - is_hash) * ((ind > 0) ? 1 : 0) in
  let old700 = rd(s2, 700) in
  let s3 = wr(s2, 700, (start_key == 1) ? c : old700) in
  let old_kl = rd(s3, 506) in
  let s4 = wr(s3, 506, (start_key == 1) ? 1 : old_kl) in
  let old_ph = rd(s4, 502) in
  let nph = (act == 1) ? ((is_hash == 1) ? 6 : ((start_key == 1) ? 1 : ((start_nest == 1) ? ((c == 45) ? 11 : 5) : 0))) : old_ph in
  wr(s4, 502, nph);

fn do_p1_g(s:ints, c:int, act:int) -> ints =
  let e0 = rd(s, 501) in
  let kl = rd(s, 506) in
  let is_ws_c = is_ws(c) in
  let is_hash = (c == 35) ? 1 : 0 in
  let ec = act * (((is_ws_c == 1) || (is_hash == 1)) ? 7 : 0) in
  let s1 = wr(s, 501, keep_err(e0, ec)) in
  let rec = act * (1 - is_ws_c) * (1 - is_hash) * ((kl < 31) ? 1 : 0) in
  let idx = (rec == 1) ? (700 + kl) : 731 in
  let old = rd(s1, idx) in
  let s2 = wr(s1, idx, (rec == 1) ? c : old) in
  wr(s2, 506, kl + (act * (1 - is_ws_c) * (1 - is_hash)));

fn do_p23_g(s:ints, c:int, act:int, ph:int) -> ints =
  let vl = rd(s, 507) in
  let is_ws_c = is_ws(c) in
  let is_hash = (c == 35) ? 1 : 0 in
  let rec = act * (1 - is_ws_c) * (1 - is_hash) in
  let wr_v = rec * ((vl < 31) ? 1 : 0) in
  let idx = (wr_v == 1) ? (800 + vl) : 831 in
  let old = rd(s, idx) in
  let s1 = wr(s, idx, (wr_v == 1) ? c : old) in
  let s2 = wr(s1, 507, vl + rec) in
  let old_nv = rd(s2, 508) in
  let s3 = wr(s2, 508, (rec == 1) ? 1 : old_nv) in
  let old_ph = rd(s3, 502) in
  wr(s3, 502, (act == 1) ? ((is_hash == 1) ? 6 : ((rec == 1) ? 3 : ph)) : old_ph);

fn do_p789_g(s:ints, c:int, act:int, ph:int) -> ints =
  let e0 = rd(s, 501) in
  let is_ws_c = is_ws(c) in
  let is_hash = (c == 35) ? 1 : 0 in
  let bad7 = ((ph == 7) && (is_ws_c == 0) && (is_hash == 0) && (c != 123)) ? 8 : 0 in
  let bad8 = ((ph == 8) && (is_ws_c == 0) && (c != 125)) ? 8 : 0 in
  let bad9 = ((ph == 9) && (is_ws_c == 0) && (is_hash == 0)) ? 8 : 0 in
  let ec = act * ((bad7 != 0) ? bad7 : ((bad8 != 0) ? bad8 : bad9)) in
  let s1 = wr(s, 501, keep_err(e0, ec)) in
  let old_ph = rd(s1, 502) in
  let nph = (act == 1) ? ((is_hash == 1) ? 6 : (((ph == 7) && (c == 123)) ? 8 : (((ph == 8) && (c == 125)) ? 9 : ph))) : old_ph in
  wr(s1, 502, nph);

fn do_p11_g(s:ints, c:int, act:int) -> ints =
  let is_ws_c = is_ws(c) in
  let is_hash = (c == 35) ? 1 : 0 in
  let e0 = rd(s, 501) in
  let s1 = wr(s, 501, keep_err(e0, act * is_hash * 10)) in
  let old_ph = rd(s1, 502) in
  wr(s1, 502, (act == 1) ? (((is_ws_c == 0) && (is_hash == 0)) ? 5 : ((is_hash == 1) ? 6 : 11)) : old_ph);

fn step_byte(s:ints, i:int, dummy:int) -> ints =
  let n = rd(s, 500) in
  let in_b = (i < n) ? 1 : 0 in
  let c = (in_b == 1) ? rd(s, i) : 10 in
  let ph0 = rd(s, 502) in
  let e0 = rd(s, 501) in
  let ctrl = in_b * is_ctrl(c) in
  let s1 = wr(s, 501, keep_err(e0, ctrl)) in
  let prev_cr = rd(s1, 509) in
  let bad_cr = in_b * prev_cr * ((c != 10) ? 1 : 0) in
  let e1 = rd(s1, 501) in
  let s2 = wr(s1, 501, keep_err(e1, bad_cr * 2)) in
  let is_cr = in_b * ((c == 13) ? 1 : 0) in
  let s3 = wr(s2, 509, is_cr) in
  let act_eof = ((i == n) ? 1 : 0) * prev_cr in
  let e2 = rd(s3, 501) in
  let s4 = wr(s3, 501, keep_err(e2, act_eof * 2)) in
  let run_char = in_b * (1 - ctrl) * (1 - is_cr) in
  let is_lf = ((i == n) || ((run_char == 1) && (c == 10))) ? 1 : 0 in
  let act_norm = run_char * ((c != 10) ? 1 : 0) in
  let s5 = do_p0_g(s4, c, act_norm * ((ph0 == 0) ? 1 : 0)) in
  let s6 = do_top_col_g(s5, act_norm * ((ph0 == 1) ? 1 : 0) * ((c == 58) ? 1 : 0)) in
  let s7 = do_p1_g(s6, c, act_norm * ((ph0 == 1) ? 1 : 0) * ((c != 58) ? 1 : 0)) in
  let s8 = do_p23_g(s7, c, act_norm * (((ph0 == 2) || (ph0 == 3)) ? 1 : 0), ph0) in
  let s9 = do_p789_g(s8, c, act_norm * (((ph0 == 7) || (ph0 == 8) || (ph0 == 9)) ? 1 : 0), ph0) in
  let s10 = do_p11_g(s9, c, act_norm * ((ph0 == 11) ? 1 : 0)) in
  do_eol_g(s10, is_lf);

fn clear_state(s:ints, n:int) -> ints =
  let s0 = wr(s, 500, n) in
  let s1 = wr(s0, 501, 0) in
  let s2 = wr(s1, 502, 0) in
  let s3 = wr(s2, 503, 0) in
  let s4 = wr(s3, 504, 0) in
  let s5 = wr(s4, 505, 0) in
  let s6 = wr(s5, 506, 0) in
  let s7 = wr(s6, 507, 0) in
  let s8 = wr(s7, 508, 0) in
  let s9 = wr(s8, 509, 0) in
  let s10 = wr(s9, 510, 0) in
  let s11 = wr(s10, 511, 0) in
  let s12 = wr(s11, 512, 0) in
  let s13 = wr(s12, 560, 0) in
  let s14 = wr(s13, 572, 0) in
  s14;

fn finalize_rc(s:ints) -> int =
  let e = rd(s, 501) in
  let tc = rd(s, 504) in
  (e != 0) ? e : ((tc == 0) ? 11 : 0);

fn load_c1(s:ints) -> ints = wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(clear_state(s, 13), 0, 99), 1, 111), 2, 108), 3, 111), 4, 114), 5, 115), 6, 58), 7, 32), 8, 116), 9, 114), 10, 117), 11, 101), 12, 10);
fn load_c2(s:ints) -> ints = wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(clear_state(s, 14), 0, 99), 1, 111), 2, 108), 3, 111), 4, 114), 5, 115), 6, 58), 7, 32), 8, 102), 9, 97), 10, 108), 11, 115), 12, 101), 13, 10);
fn load_c3(s:ints) -> ints = wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(clear_state(s, 14), 0, 99), 1, 111), 2, 108), 3, 111), 4, 114), 5, 115), 6, 58), 7, 32), 8, 116), 9, 114), 10, 117), 11, 101), 12, 13), 13, 10);
fn load_c4(s:ints) -> ints = wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(clear_state(s, 19), 0, 109), 1, 105), 2, 110), 3, 95), 4, 118), 5, 101), 6, 114), 7, 115), 8, 105), 9, 111), 10, 110), 11, 58), 12, 32), 13, 49), 14, 46), 15, 53), 16, 46), 17, 48), 18, 10);
fn load_c5(s:ints) -> ints = wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(clear_state(s, 18), 0, 114), 1, 99), 2, 58), 3, 32), 4, 126), 5, 47), 6, 46), 7, 108), 8, 101), 9, 102), 10, 116), 11, 104), 12, 111), 13, 111), 14, 107), 15, 114), 16, 99), 17, 10);
fn load_c6(s:ints) -> ints = wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(clear_state(s, 58), 0, 112), 1, 114), 2, 101), 3, 45), 4, 99), 5, 111), 6, 109), 7, 109), 8, 105), 9, 116), 10, 58), 11, 10), 12, 32), 13, 32), 14, 99), 15, 111), 16, 109), 17, 109), 18, 97), 19, 110), 20, 100), 21, 115), 22, 58), 23, 10), 24, 32), 25, 32), 26, 32), 27, 32), 28, 108), 29, 105), 30, 110), 31, 116), 32, 58), 33, 10), 34, 32), 35, 32), 36, 32), 37, 32), 38, 32), 39, 32), 40, 114), 41, 117), 42, 110), 43, 58), 44, 32), 45, 110), 46, 112), 47, 109), 48, 32), 49, 114), 50, 117), 51, 110), 52, 32), 53, 108), 54, 105), 55, 110), 56, 116), 57, 10);
fn load_c7(s:ints) -> ints = wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(clear_state(s, 52), 0, 112), 1, 114), 2, 101), 3, 45), 4, 112), 5, 117), 6, 115), 7, 104), 8, 58), 9, 10), 10, 32), 11, 32), 12, 99), 13, 111), 14, 109), 15, 109), 16, 97), 17, 110), 18, 100), 19, 115), 20, 58), 21, 10), 22, 32), 23, 32), 24, 32), 25, 32), 26, 116), 27, 101), 28, 115), 29, 116), 30, 58), 31, 10), 32, 32), 33, 32), 34, 32), 35, 32), 36, 32), 37, 32), 38, 114), 39, 117), 40, 110), 41, 58), 42, 32), 43, 110), 44, 112), 45, 109), 46, 32), 47, 116), 48, 101), 49, 115), 50, 116), 51, 10);
fn load_c8(s:ints) -> ints = wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(clear_state(s, 67), 0, 99), 1, 111), 2, 109), 3, 109), 4, 105), 5, 116), 6, 45), 7, 109), 8, 115), 9, 103), 10, 58), 11, 10), 12, 32), 13, 32), 14, 99), 15, 111), 16, 109), 17, 109), 18, 97), 19, 110), 20, 100), 21, 115), 22, 58), 23, 10), 24, 32), 25, 32), 26, 32), 27, 32), 28, 108), 29, 105), 30, 110), 31, 116), 32, 58), 33, 10), 34, 32), 35, 32), 36, 32), 37, 32), 38, 32), 39, 32), 40, 114), 41, 117), 42, 110), 43, 58), 44, 32), 45, 99), 46, 111), 47, 109), 48, 109), 49, 105), 50, 116), 51, 108), 52, 105), 53, 110), 54, 116), 55, 32), 56, 45), 57, 45), 58, 101), 59, 100), 60, 105), 61, 116), 62, 32), 63, 123), 64, 49), 65, 125), 66, 10);
fn load_c9(s:ints) -> ints = wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(clear_state(s, 57), 0, 112), 1, 114), 2, 101), 3, 112), 4, 97), 5, 114), 6, 101), 7, 45), 8, 99), 9, 111), 10, 109), 11, 109), 12, 105), 13, 116), 14, 45), 15, 109), 16, 115), 17, 103), 18, 58), 19, 10), 20, 32), 21, 32), 22, 115), 23, 99), 24, 114), 25, 105), 26, 112), 27, 116), 28, 115), 29, 58), 30, 10), 31, 32), 32, 32), 33, 32), 34, 32), 35, 104), 36, 100), 37, 114), 38, 58), 39, 10), 40, 32), 41, 32), 42, 32), 43, 32), 44, 32), 45, 32), 46, 114), 47, 117), 48, 110), 49, 110), 50, 101), 51, 114), 52, 58), 53, 32), 54, 115), 55, 104), 56, 10);
fn load_c10(s:ints) -> ints = wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(clear_state(s, 57), 0, 112), 1, 111), 2, 115), 3, 116), 4, 45), 5, 109), 6, 101), 7, 114), 8, 103), 9, 101), 10, 58), 11, 10), 12, 32), 13, 32), 14, 99), 15, 111), 16, 109), 17, 109), 18, 97), 19, 110), 20, 100), 21, 115), 22, 58), 23, 10), 24, 32), 25, 32), 26, 32), 27, 32), 28, 100), 29, 101), 30, 112), 31, 115), 32, 58), 33, 10), 34, 32), 35, 32), 36, 32), 37, 32), 38, 32), 39, 32), 40, 114), 41, 117), 42, 110), 43, 58), 44, 32), 45, 110), 46, 112), 47, 109), 48, 32), 49, 105), 50, 110), 51, 115), 52, 116), 53, 97), 54, 108), 55, 108), 56, 10);
fn load_c11(s:ints) -> ints = wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(clear_state(s, 59), 0, 112), 1, 111), 2, 115), 3, 116), 4, 45), 5, 99), 6, 104), 7, 101), 8, 99), 9, 107), 10, 111), 11, 117), 12, 116), 13, 58), 14, 10), 15, 32), 16, 32), 17, 99), 18, 111), 19, 109), 20, 109), 21, 97), 22, 110), 23, 100), 24, 115), 25, 58), 26, 10), 27, 32), 28, 32), 29, 32), 30, 32), 31, 115), 32, 121), 33, 110), 34, 99), 35, 58), 36, 10), 37, 32), 38, 32), 39, 32), 40, 32), 41, 32), 42, 32), 43, 114), 44, 117), 45, 110), 46, 58), 47, 32), 48, 103), 49, 105), 50, 116), 51, 32), 52, 115), 53, 116), 54, 97), 55, 116), 56, 117), 57, 115), 58, 10);
fn load_c12(s:ints) -> ints = wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(clear_state(s, 15), 0, 112), 1, 114), 2, 101), 3, 45), 4, 99), 5, 111), 6, 109), 7, 109), 8, 105), 9, 116), 10, 58), 11, 32), 12, 123), 13, 125), 14, 10);
fn load_c13(s:ints) -> ints = wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(clear_state(s, 14), 0, 112), 1, 114), 2, 101), 3, 45), 4, 112), 5, 117), 6, 115), 7, 104), 8, 58), 9, 32), 10, 123), 11, 125), 12, 13), 13, 10);
fn load_c14(s:ints) -> ints = wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(clear_state(s, 23), 0, 112), 1, 114), 2, 101), 3, 45), 4, 99), 5, 111), 6, 109), 7, 109), 8, 105), 9, 116), 10, 58), 11, 32), 12, 123), 13, 125), 14, 32), 15, 35), 16, 32), 17, 101), 18, 109), 19, 112), 20, 116), 21, 121), 22, 10);
fn load_c15(s:ints) -> ints = wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(clear_state(s, 29), 0, 111), 1, 117), 2, 116), 3, 112), 4, 117), 5, 116), 6, 58), 7, 10), 8, 32), 9, 32), 10, 45), 11, 32), 12, 109), 13, 101), 14, 116), 15, 97), 16, 10), 17, 32), 18, 32), 19, 45), 20, 32), 21, 115), 22, 117), 23, 109), 24, 109), 25, 97), 26, 114), 27, 121), 28, 10);
fn load_c16(s:ints) -> ints = wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(clear_state(s, 36), 0, 115), 1, 107), 2, 105), 3, 112), 4, 95), 5, 111), 6, 117), 7, 116), 8, 112), 9, 117), 10, 116), 11, 58), 12, 10), 13, 32), 14, 32), 15, 45), 16, 32), 17, 109), 18, 101), 19, 116), 20, 97), 21, 10), 22, 32), 23, 32), 24, 45), 25, 32), 26, 101), 27, 120), 28, 101), 29, 99), 30, 117), 31, 116), 32, 105), 33, 111), 34, 110), 35, 10);
fn load_c17(s:ints) -> ints = wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(clear_state(s, 32), 0, 101), 1, 120), 2, 116), 3, 101), 4, 110), 5, 100), 6, 115), 7, 58), 8, 10), 9, 32), 10, 32), 11, 45), 12, 32), 13, 108), 14, 101), 15, 102), 16, 116), 17, 104), 18, 111), 19, 111), 20, 107), 21, 45), 22, 108), 23, 111), 24, 99), 25, 97), 26, 108), 27, 46), 28, 121), 29, 109), 30, 108), 31, 10);
fn load_c18(s:ints) -> ints = wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(clear_state(s, 55), 0, 35), 1, 32), 2, 116), 3, 111), 4, 112), 5, 32), 6, 99), 7, 111), 8, 109), 9, 109), 10, 101), 11, 110), 12, 116), 13, 10), 14, 99), 15, 111), 16, 108), 17, 111), 18, 114), 19, 115), 20, 58), 21, 32), 22, 116), 23, 114), 24, 117), 25, 101), 26, 32), 27, 35), 28, 32), 29, 105), 30, 110), 31, 108), 32, 105), 33, 110), 34, 101), 35, 10), 36, 109), 37, 105), 38, 110), 39, 95), 40, 118), 41, 101), 42, 114), 43, 115), 44, 105), 45, 111), 46, 110), 47, 58), 48, 32), 49, 49), 50, 46), 51, 55), 52, 46), 53, 48), 54, 10);
fn load_c19(s:ints) -> ints = wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(clear_state(s, 57), 0, 112), 1, 114), 2, 101), 3, 45), 4, 99), 5, 111), 6, 109), 7, 109), 8, 105), 9, 116), 10, 58), 11, 10), 12, 32), 13, 32), 14, 112), 15, 97), 16, 114), 17, 97), 18, 108), 19, 108), 20, 101), 21, 108), 22, 58), 23, 32), 24, 116), 25, 114), 26, 117), 27, 101), 28, 10), 29, 112), 30, 114), 31, 101), 32, 45), 33, 112), 34, 117), 35, 115), 36, 104), 37, 58), 38, 10), 39, 32), 40, 32), 41, 112), 42, 97), 43, 114), 44, 97), 45, 108), 46, 108), 47, 101), 48, 108), 49, 58), 50, 32), 51, 102), 52, 97), 53, 108), 54, 115), 55, 101), 56, 10);
fn load_c20(s:ints) -> ints = wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(clear_state(s, 37), 0, 99), 1, 111), 2, 108), 3, 111), 4, 114), 5, 115), 6, 58), 7, 32), 8, 116), 9, 114), 10, 117), 11, 101), 12, 10), 13, 111), 14, 117), 15, 116), 16, 112), 17, 117), 18, 116), 19, 58), 20, 32), 21, 91), 22, 109), 23, 101), 24, 116), 25, 97), 26, 44), 27, 32), 28, 115), 29, 117), 30, 99), 31, 99), 32, 101), 33, 115), 34, 115), 35, 93), 36, 10);
fn load_c21(s:ints) -> ints = wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(clear_state(s, 35), 0, 10), 1, 10), 2, 35), 3, 32), 4, 108), 5, 101), 6, 97), 7, 100), 8, 105), 9, 110), 10, 103), 11, 32), 12, 98), 13, 108), 14, 97), 15, 110), 16, 107), 17, 115), 18, 10), 19, 114), 20, 99), 21, 58), 22, 32), 23, 46), 24, 108), 25, 101), 26, 102), 27, 116), 28, 104), 29, 111), 30, 111), 31, 107), 32, 114), 33, 99), 34, 10);
fn load_c22(s:ints) -> ints = wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(clear_state(s, 48), 0, 99), 1, 111), 2, 108), 3, 111), 4, 114), 5, 115), 6, 58), 7, 32), 8, 116), 9, 114), 10, 117), 11, 101), 12, 10), 13, 109), 14, 105), 15, 110), 16, 95), 17, 118), 18, 101), 19, 114), 20, 115), 21, 105), 22, 111), 23, 110), 24, 58), 25, 32), 26, 49), 27, 46), 28, 54), 29, 46), 30, 49), 31, 48), 32, 10), 33, 112), 34, 114), 35, 101), 36, 45), 37, 99), 38, 111), 39, 109), 40, 109), 41, 105), 42, 116), 43, 58), 44, 32), 45, 123), 46, 125), 47, 10);
fn load_c23(s:ints) -> ints = clear_state(s, 0);
fn load_c24(s:ints) -> ints = wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(clear_state(s, 15), 0, 35), 1, 32), 2, 111), 3, 110), 4, 108), 5, 121), 6, 32), 7, 99), 8, 111), 9, 109), 10, 109), 11, 101), 12, 110), 13, 116), 14, 10);
fn load_c25(s:ints) -> ints = wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(clear_state(s, 14), 0, 99), 1, 111), 2, 108), 3, 111), 4, 114), 5, 115), 6, 58), 7, 32), 8, 116), 9, 114), 10, 117), 11, 101), 12, 1), 13, 10);
fn load_c26(s:ints) -> ints = wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(clear_state(s, 14), 0, 99), 1, 111), 2, 108), 3, 111), 4, 114), 5, 115), 6, 58), 7, 32), 8, 116), 9, 114), 10, 117), 11, 101), 12, 127), 13, 10);
fn load_c27(s:ints) -> ints = wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(clear_state(s, 30), 0, 99), 1, 111), 2, 108), 3, 111), 4, 114), 5, 115), 6, 58), 7, 32), 8, 116), 9, 114), 10, 117), 11, 101), 12, 13), 13, 109), 14, 105), 15, 110), 16, 95), 17, 118), 18, 101), 19, 114), 20, 115), 21, 105), 22, 111), 23, 110), 24, 58), 25, 32), 26, 49), 27, 46), 28, 48), 29, 10);
fn load_c28(s:ints) -> ints = wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(clear_state(s, 14), 0, 9), 1, 99), 2, 111), 3, 108), 4, 111), 5, 114), 6, 115), 7, 58), 8, 32), 9, 116), 10, 114), 11, 117), 12, 101), 13, 10);
fn load_c29(s:ints) -> ints = wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(clear_state(s, 18), 0, 117), 1, 110), 2, 107), 3, 110), 4, 111), 5, 119), 6, 110), 7, 95), 8, 107), 9, 101), 10, 121), 11, 58), 12, 32), 13, 116), 14, 114), 15, 117), 16, 101), 17, 10);
fn load_c30(s:ints) -> ints = wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(clear_state(s, 15), 0, 112), 1, 114), 2, 101), 3, 95), 4, 99), 5, 111), 6, 109), 7, 109), 8, 105), 9, 116), 10, 58), 11, 32), 12, 123), 13, 125), 14, 10);
fn load_c31(s:ints) -> ints = wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(clear_state(s, 27), 0, 99), 1, 111), 2, 108), 3, 111), 4, 114), 5, 115), 6, 58), 7, 32), 8, 116), 9, 114), 10, 117), 11, 101), 12, 10), 13, 99), 14, 111), 15, 108), 16, 111), 17, 114), 18, 115), 19, 58), 20, 32), 21, 102), 22, 97), 23, 108), 24, 115), 25, 101), 26, 10);
fn load_c32(s:ints) -> ints = wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(clear_state(s, 30), 0, 112), 1, 114), 2, 101), 3, 45), 4, 99), 5, 111), 6, 109), 7, 109), 8, 105), 9, 116), 10, 58), 11, 32), 12, 123), 13, 125), 14, 10), 15, 112), 16, 114), 17, 101), 18, 45), 19, 99), 20, 111), 21, 109), 22, 109), 23, 105), 24, 116), 25, 58), 26, 32), 27, 123), 28, 125), 29, 10);
fn load_c33(s:ints) -> ints = wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(clear_state(s, 34), 0, 109), 1, 105), 2, 110), 3, 95), 4, 118), 5, 101), 6, 114), 7, 115), 8, 105), 9, 111), 10, 110), 11, 58), 12, 32), 13, 49), 14, 46), 15, 48), 16, 10), 17, 109), 18, 105), 19, 110), 20, 95), 21, 118), 22, 101), 23, 114), 24, 115), 25, 105), 26, 111), 27, 110), 28, 58), 29, 32), 30, 50), 31, 46), 32, 48), 33, 10);
fn load_c34(s:ints) -> ints = wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(clear_state(s, 15), 0, 32), 1, 32), 2, 110), 3, 101), 4, 115), 5, 116), 6, 101), 7, 100), 8, 58), 9, 32), 10, 116), 11, 114), 12, 117), 13, 101), 14, 10);
fn load_c35(s:ints) -> ints = wr(wr(wr(wr(wr(wr(wr(clear_state(s, 7), 0, 99), 1, 111), 2, 108), 3, 111), 4, 114), 5, 115), 6, 10);
fn load_c36(s:ints) -> ints = wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(clear_state(s, 15), 0, 112), 1, 114), 2, 101), 3, 32), 4, 99), 5, 111), 6, 109), 7, 109), 8, 105), 9, 116), 10, 58), 11, 32), 12, 123), 13, 125), 14, 10);
fn load_c37(s:ints) -> ints = wr(wr(wr(wr(wr(wr(wr(wr(clear_state(s, 8), 0, 58), 1, 32), 2, 118), 3, 97), 4, 108), 5, 117), 6, 101), 7, 10);
fn load_c38(s:ints) -> ints = wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(clear_state(s, 17), 0, 112), 1, 114), 2, 101), 3, 45), 4, 99), 5, 111), 6, 109), 7, 109), 8, 105), 9, 116), 10, 58), 11, 32), 12, 116), 13, 114), 14, 117), 15, 101), 16, 10);
fn load_c39(s:ints) -> ints = wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(clear_state(s, 18), 0, 112), 1, 114), 2, 101), 3, 45), 4, 112), 5, 117), 6, 115), 7, 104), 8, 58), 9, 32), 10, 105), 11, 110), 12, 118), 13, 97), 14, 108), 15, 105), 16, 100), 17, 10);
fn load_c40(s:ints) -> ints = wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(clear_state(s, 12), 0, 99), 1, 111), 2, 108), 3, 111), 4, 114), 5, 115), 6, 58), 7, 32), 8, 121), 9, 101), 10, 115), 11, 10);
fn load_c41(s:ints) -> ints = wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(clear_state(s, 10), 0, 99), 1, 111), 2, 108), 3, 111), 4, 114), 5, 115), 6, 58), 7, 32), 8, 49), 9, 10);
fn load_c42(s:ints) -> ints = wr(wr(wr(wr(wr(wr(wr(wr(clear_state(s, 8), 0, 99), 1, 111), 2, 108), 3, 111), 4, 114), 5, 115), 6, 58), 7, 10);
fn load_c43(s:ints) -> ints = wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(clear_state(s, 12), 0, 111), 1, 117), 2, 116), 3, 112), 4, 117), 5, 116), 6, 58), 7, 10), 8, 32), 9, 32), 10, 45), 11, 10);
fn load_c44(s:ints) -> ints = wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(clear_state(s, 16), 0, 101), 1, 120), 2, 116), 3, 101), 4, 110), 5, 100), 6, 115), 7, 58), 8, 10), 9, 32), 10, 32), 11, 45), 12, 32), 13, 32), 14, 32), 15, 10);

fn run_validate(s:ints) -> ints =
  let n = rd(s, 500) in
  iterate(step_byte, n + 1, s, 0);

fn record_test(s:ints, idx:int, exp_rc:int) -> ints =
  let rc = finalize_rc(s) in
  let ok = (rc == exp_rc) ? 1 : 0 in
  wr(wr(s, 3000 + idx, ok), 3100 + idx, rc);

fn run_all_tests(s:ints) -> ints = record_test(run_validate(load_c44(record_test(run_validate(load_c43(record_test(run_validate(load_c42(record_test(run_validate(load_c41(record_test(run_validate(load_c40(record_test(run_validate(load_c39(record_test(run_validate(load_c38(record_test(run_validate(load_c37(record_test(run_validate(load_c36(record_test(run_validate(load_c35(record_test(run_validate(load_c34(record_test(run_validate(load_c33(record_test(run_validate(load_c32(record_test(run_validate(load_c31(record_test(run_validate(load_c30(record_test(run_validate(load_c29(record_test(run_validate(load_c28(record_test(run_validate(load_c27(record_test(run_validate(load_c26(record_test(run_validate(load_c25(record_test(run_validate(load_c24(record_test(run_validate(load_c23(record_test(run_validate(load_c22(record_test(run_validate(load_c21(record_test(run_validate(load_c20(record_test(run_validate(load_c19(record_test(run_validate(load_c18(record_test(run_validate(load_c17(record_test(run_validate(load_c16(record_test(run_validate(load_c15(record_test(run_validate(load_c14(record_test(run_validate(load_c13(record_test(run_validate(load_c12(record_test(run_validate(load_c11(record_test(run_validate(load_c10(record_test(run_validate(load_c9(record_test(run_validate(load_c8(record_test(run_validate(load_c7(record_test(run_validate(load_c6(record_test(run_validate(load_c5(record_test(run_validate(load_c4(record_test(run_validate(load_c3(record_test(run_validate(load_c2(record_test(run_validate(load_c1(s)), 1, 0))), 2, 0))), 3, 0))), 4, 0))), 5, 0))), 6, 0))), 7, 0))), 8, 0))), 9, 0))), 10, 0))), 11, 0))), 12, 0))), 13, 0))), 14, 0))), 15, 0))), 16, 0))), 17, 0))), 18, 0))), 19, 0))), 20, 0))), 21, 0))), 22, 0))), 23, 11))), 24, 11))), 25, 1))), 26, 1))), 27, 2))), 28, 3))), 29, 4))), 30, 4))), 31, 5))), 32, 5))), 33, 5))), 34, 6))), 35, 7))), 36, 7))), 37, 7))), 38, 8))), 39, 8))), 40, 9))), 41, 9))), 42, 9))), 43, 10))), 44, 10);

fn sum_passes(s:ints, i:int, d:int) -> ints =
  let p = rd(s, 4003) in
  let ok = rd(s, 3001 + i) in
  wr(s, 4003, p + ok);

fn write_summary(s:ints) -> ints =
  let p = rd(s, 4003) in
  let fail = 44 - p in
  wr(wr(wr(wr(wr(wr(wr(wr(s, 4000, 1279804235), 4001, 1), 4002, 44), 4003, p), 4004, fail), 4005, 0), 4006, 0), 4007, 0);

fn main(s:ints) -> ints =
  write_summary(iterate(sum_passes, 44, wr(run_all_tests(s), 4003, 0), 0));

