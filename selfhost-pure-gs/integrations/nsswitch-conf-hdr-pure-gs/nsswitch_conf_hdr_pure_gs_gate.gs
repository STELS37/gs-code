// nsswitch_conf_hdr_pure_gs_gate.gs
// Linux /etc/nsswitch.conf name service switch lookup policy validator
// in pure GS zero-libc ELF64.
// Magic: 0x4E535357 ('NSSW'), 44/44 self-test vectors.

fn is_ws(b: int) -> int = b == 32 ? 1 : (b == 9 ? 1 : 0);
fn is_eol(b: int) -> int = b == 10 ? 1 : (b == 13 ? 1 : 0);
fn is_bad_ctrl(b: int) -> int =
  let hi = b >= 127 ? 1 : 0 in
  let lo = b < 32 ? ((b == 9 ? 1 : 0) + (b == 10 ? 1 : 0) + (b == 13 ? 1 : 0) == 0 ? 1 : 0) : 0 in
  (hi + lo) > 0 ? 1 : 0;
fn hstep(h: int, b: int) -> int = (h * 31 + b) % 1000003;

fn db_id_of(h: int, ln: int) -> int =
  (h == 576821 ? (ln == 6 ? 0 : -1) : 
  (h == 628953 ? (ln == 5 ? 1 : -1) : 
  (h == 377763 ? (ln == 6 ? 2 : -1) : 
  (h == 982670 ? (ln == 7 ? 3 : -1) : 
  (h == 466914 ? (ln == 5 ? 4 : -1) : 
  (h == 365943 ? (ln == 8 ? 5 : -1) : 
  (h == 376796 ? (ln == 9 ? 6 : -1) : 
  (h == 648816 ? (ln == 8 ? 7 : -1) : 
  (h == 862658 ? (ln == 6 ? 8 : -1) : 
  (h == 113125 ? (ln == 3 ? 9 : -1) : 
  (h == 676449 ? (ln == 8 ? 10 : -1) : 
  (h == 665934 ? (ln == 9 ? 11 : -1) : 
  (h == 510726 ? (ln == 10 ? 12 : -1) : 
  (h == 510721 ? (ln == 7 ? 13 : -1) : -1))))))))))))));
fn is_svc(h: int, ln: int) -> int =
  (h == 433940 ? (ln == 5 ? 1 : 0) : 
  (h == 99625 ? (ln == 3 ? 1 : 0) : 
  (h == 455461 ? (ln == 10 ? 1 : 0) : 
  (h == 494889 ? (ln == 7 ? 1 : 0) : 
  (h == 114195 ? (ln == 3 ? 1 : 0) : 
  (h == 316638 ? (ln == 4 ? 1 : 0) : 
  (h == 109080 ? (ln == 3 ? 1 : 0) : 
  (h == 145934 ? (ln == 6 ? 1 : 0) : 
  (h == 3198 ? (ln == 2 ? 1 : 0) : 
  (h == 270620 ? (ln == 7 ? 1 : 0) : 
  (h == 682998 ? (ln == 13 ? 1 : 0) : 0)))))))))));
fn is_status(h: int, ln: int) -> int =
  (h == 995750 ? (ln == 7 ? 1 : 0) : 
  (h == 968588 ? (ln == 8 ? 1 : 0) : 
  (h == 309159 ? (ln == 7 ? 1 : 0) : 
  (h == 931126 ? (ln == 8 ? 1 : 0) : 0))));
fn is_action(h: int, ln: int) -> int =
  (h == 560592 ? (ln == 6 ? 1 : 0) : 
  (h == 801583 ? (ln == 8 ? 1 : 0) : 
  (h == 785219 ? (ln == 5 ? 1 : 0) : 0)));

fn reset_step(s: ints, i: int, d: int) -> ints = ints_set(s, 1000 + i, 0);
fn reset_state(s: ints) -> ints = iterate(reset_step, 40, s, 0);

fn parse_step(s: ints, i: int, blen: int) -> ints =
  let err = ints_get(s, 1000, 0) in
  let st = ints_get(s, 1001, 0) in
  let entries = ints_get(s, 1002, 0) in
  let th = ints_get(s, 1003, 0) in
  let tlen = ints_get(s, 1004, 0) in
  let svc_cnt = ints_get(s, 1005, 0) in
  let bang = ints_get(s, 1006, 0) in
  let b = i < blen ? ints_get(s, 2000 + i, 0) : 10 in

  let bad_c = is_bad_ctrl(b) in
  let ws = is_ws(b) in
  let eol = is_eol(b) in
  let hash = b == 35 ? 1 : 0 in
  let colon = b == 58 ? 1 : 0 in
  let lbr = b == 91 ? 1 : 0 in
  let rbr = b == 93 ? 1 : 0 in
  let eq = b == 61 ? 1 : 0 in
  let excl = b == 33 ? 1 : 0 in
  let sep = (ws + eol + hash) > 0 ? 1 : 0 in

  // Pre-evaluate token checks
  let db_id = db_id_of(th, tlen) in
  let db_seen = db_id >= 0 ? ints_get(s, 1020 + db_id, 0) : 0 in
  let db_bad = db_id < 0 ? 1 : (db_seen != 0 ? 2 : 0) in
  let svc_ok = is_svc(th, tlen) in
  let stat_ok = is_status(th, tlen) in
  let act_ok = is_action(th, tlen) in

  // Compute next_err per state
  let e0 = sep == 1 ? 0 : (colon == 1 ? 10 : (lbr == 1 ? 10 : (rbr == 1 ? 10 : 0))) in
  let e1 = colon == 1 ? db_bad : (ws == 1 ? db_bad : ((eol + hash) > 0 ? 11 : 0)) in
  let e2 = ws == 1 ? 0 : (colon == 1 ? 0 : 12) in
  let e3 = ws == 1 ? 0 : ((eol + hash) > 0 ? (svc_cnt >= 1 ? 0 : 13) : (colon == 1 ? 14 : (rbr == 1 ? 15 : 0))) in
  let e4 = sep == 1 ? (svc_ok == 1 ? (eol == 1 ? 0 : 0) : 16) : (lbr == 1 ? 17 : (rbr == 1 ? 18 : 0)) in
  let e5 = eq == 1 ? (stat_ok == 1 ? 0 : 19) : (excl == 1 ? ((tlen == 0 ? 1 : 0) + (bang == 0 ? 1 : 0) == 2 ? 0 : 20) : ((eol + hash + ws + rbr + lbr) > 0 ? 21 : 0)) in
  let e6 = rbr == 1 ? (act_ok == 1 ? 0 : 22) : ((eol + hash + ws + lbr + eq) > 0 ? 23 : 0) in
  let e7 = 0 in
  let e8 = sep == 1 ? 0 : 24 in
  let e_cur = st == 0 ? e0 : (st == 1 ? e1 : (st == 2 ? e2 : (st == 3 ? e3 : (st == 4 ? e4 : (st == 5 ? e5 : (st == 6 ? e6 : (st == 7 ? e7 : e8))))))) in
  let e4_eol_nosvc = ((st == 4 ? 1 : 0) + (eol == 1 ? 1 : 0) + (svc_ok == 0 ? 1 : 0)) == 3 ? 16 : 0 in
  let e8_eol_nosvc = ((st == 8 ? 1 : 0) + (eol == 1 ? 1 : 0) + (svc_cnt == 0 ? 1 : 0)) == 3 ? 25 : 0 in
  let e_cur2 = e_cur != 0 ? e_cur : (e4_eol_nosvc != 0 ? e4_eol_nosvc : e8_eol_nosvc) in
  let e3_eol_nosvc = ((st == 3 ? 1 : 0) + (hash == 1 ? 1 : 0) + (svc_cnt == 0 ? 1 : 0)) == 3 ? 13 : 0 in
  let e_cur3 = e_cur2 != 0 ? e_cur2 : e3_eol_nosvc in
  let next_err = err != 0 ? err : (bad_c == 1 ? 99 : e_cur3) in

  // Next state
  let ns0 = ws == 1 ? 0 : (eol == 1 ? 0 : (hash == 1 ? 7 : 1)) in
  let ns1 = colon == 1 ? 3 : (ws == 1 ? 2 : 1) in
  let ns2 = colon == 1 ? 3 : 2 in
  let ns3 = ws == 1 ? 3 : (eol == 1 ? 0 : (hash == 1 ? 7 : (lbr == 1 ? 5 : 4))) in
  let ns4 = ws == 1 ? 3 : (eol == 1 ? 0 : (hash == 1 ? 7 : 4)) in
  let ns5 = eq == 1 ? 6 : 5 in
  let ns6 = rbr == 1 ? 8 : 6 in
  let ns7 = eol == 1 ? 0 : 7 in
  let ns8 = ws == 1 ? 3 : (eol == 1 ? 0 : (hash == 1 ? 7 : 8)) in
  let next_st = err != 0 ? st : (st == 0 ? ns0 : (st == 1 ? ns1 : (st == 2 ? ns2 : (st == 3 ? ns3 : (st == 4 ? ns4 : (st == 5 ? ns5 : (st == 6 ? ns6 : (st == 7 ? ns7 : ns8)))))))) in

  // Mark database seen when closing db token
  let mark_db = (((err == 0 ? 1 : 0) + (next_err == 0 ? 1 : 0) + (st == 1 ? 1 : 0) + (db_id >= 0 ? 1 : 0) + ((colon + ws) > 0 ? 1 : 0)) == 5 ? 1 : 0) in
  let mark_slot = mark_db == 1 ? 1020 + db_id : 1039 in
  let s = ints_set(s, mark_slot, 1) in

  // Update svc_cnt and entries
  let inc_svc = (((err == 0 ? 1 : 0) + (next_err == 0 ? 1 : 0) + (st == 4 ? 1 : 0) + (sep == 1 ? 1 : 0) + (svc_ok == 1 ? 1 : 0)) == 5 ? 1 : 0) in
  let svc_after = svc_cnt + inc_svc in
  let inc_ent = (((err == 0 ? 1 : 0) + (next_err == 0 ? 1 : 0) + (eol == 1 ? 1 : 0) + (svc_after >= 1 ? 1 : 0)) == 4 ? 1 : 0) in
  let next_entries = entries + inc_ent in
  let next_svc_cnt = eol == 1 ? 0 : (err == 0 ? svc_after : svc_cnt) in

  // Update rolling token hash & length
  let start_db = ((st == 0 ? 1 : 0) + (sep == 0 ? 1 : 0) + (colon == 0 ? 1 : 0) + (lbr == 0 ? 1 : 0) + (rbr == 0 ? 1 : 0)) == 5 ? 1 : 0 in
  let cont_db = ((st == 1 ? 1 : 0) + (colon == 0 ? 1 : 0) + (ws == 0 ? 1 : 0) + (eol == 0 ? 1 : 0) + (hash == 0 ? 1 : 0)) == 5 ? 1 : 0 in
  let start_svc = ((st == 3 ? 1 : 0) + (sep == 0 ? 1 : 0) + (lbr == 0 ? 1 : 0) + (rbr == 0 ? 1 : 0) + (colon == 0 ? 1 : 0)) == 5 ? 1 : 0 in
  let cont_svc = ((st == 4 ? 1 : 0) + (sep == 0 ? 1 : 0)) == 2 ? 1 : 0 in
  let cont_stat = ((st == 5 ? 1 : 0) + (eq == 0 ? 1 : 0) + (excl == 0 ? 1 : 0)) == 3 ? 1 : 0 in
  let cont_act = ((st == 6 ? 1 : 0) + (rbr == 0 ? 1 : 0)) == 2 ? 1 : 0 in
  let reset_tok = (lbr + eq + rbr + eol + colon + ws + hash) > 0 ? 1 : 0 in
  let tok_start = (start_db + start_svc) > 0 ? 1 : 0 in
  let tok_cont = (cont_db + cont_svc + cont_stat + cont_act) > 0 ? 1 : 0 in
  let next_th = err != 0 ? th : (tok_start == 1 ? hstep(0, b) : (tok_cont == 1 ? hstep(th, b) : (reset_tok == 1 ? 0 : th))) in
  let next_tlen = err != 0 ? tlen : (tok_start == 1 ? 1 : (tok_cont == 1 ? tlen + 1 : (reset_tok == 1 ? 0 : tlen))) in
  let next_bang = err != 0 ? bang : (lbr == 1 ? 0 : (((st == 5 ? 1 : 0) + (excl == 1 ? 1 : 0)) == 2 ? 1 : (eol == 1 ? 0 : bang))) in

  let s = ints_set(s, 1000, next_err) in
  let s = ints_set(s, 1001, next_st) in
  let s = ints_set(s, 1002, next_entries) in
  let s = ints_set(s, 1003, next_th) in
  let s = ints_set(s, 1004, next_tlen) in
  let s = ints_set(s, 1005, next_svc_cnt) in
  let s = ints_set(s, 1006, next_bang) in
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

// V0: passwd files (expected=1, len=14)
fn run_v0(s: ints) -> ints =
  let s = reset_state(s) in
  let s = ints_set(s, 2000, 112) in
  let s = ints_set(s, 2001, 97) in
  let s = ints_set(s, 2002, 115) in
  let s = ints_set(s, 2003, 115) in
  let s = ints_set(s, 2004, 119) in
  let s = ints_set(s, 2005, 100) in
  let s = ints_set(s, 2006, 58) in
  let s = ints_set(s, 2007, 32) in
  let s = ints_set(s, 2008, 102) in
  let s = ints_set(s, 2009, 105) in
  let s = ints_set(s, 2010, 108) in
  let s = ints_set(s, 2011, 101) in
  let s = ints_set(s, 2012, 115) in
  let s = ints_set(s, 2013, 10) in
  let s = iterate(parse_step, 15, s, 14) in
  rec_vec(s, 0, 1);

// V1: passwd files systemd (expected=1, len=22)
fn run_v1(s: ints) -> ints =
  let s = reset_state(s) in
  let s = ints_set(s, 2000, 112) in
  let s = ints_set(s, 2001, 97) in
  let s = ints_set(s, 2002, 115) in
  let s = ints_set(s, 2003, 115) in
  let s = ints_set(s, 2004, 119) in
  let s = ints_set(s, 2005, 100) in
  let s = ints_set(s, 2006, 58) in
  let s = ints_set(s, 2007, 32) in
  let s = ints_set(s, 2008, 102) in
  let s = ints_set(s, 2009, 105) in
  let s = ints_set(s, 2010, 108) in
  let s = ints_set(s, 2011, 101) in
  let s = ints_set(s, 2012, 115) in
  let s = ints_set(s, 2013, 32) in
  let s = ints_set(s, 2014, 115) in
  let s = ints_set(s, 2015, 121) in
  let s = ints_set(s, 2016, 115) in
  let s = ints_set(s, 2017, 116) in
  let s = ints_set(s, 2018, 101) in
  let s = ints_set(s, 2019, 109) in
  let s = ints_set(s, 2020, 100) in
  let s = ints_set(s, 2021, 10) in
  let s = iterate(parse_step, 23, s, 22) in
  rec_vec(s, 1, 1);

// V2: group multi svc (expected=1, len=25)
fn run_v2(s: ints) -> ints =
  let s = reset_state(s) in
  let s = ints_set(s, 2000, 103) in
  let s = ints_set(s, 2001, 114) in
  let s = ints_set(s, 2002, 111) in
  let s = ints_set(s, 2003, 117) in
  let s = ints_set(s, 2004, 112) in
  let s = ints_set(s, 2005, 58) in
  let s = ints_set(s, 2006, 32) in
  let s = ints_set(s, 2007, 102) in
  let s = ints_set(s, 2008, 105) in
  let s = ints_set(s, 2009, 108) in
  let s = ints_set(s, 2010, 101) in
  let s = ints_set(s, 2011, 115) in
  let s = ints_set(s, 2012, 32) in
  let s = ints_set(s, 2013, 115) in
  let s = ints_set(s, 2014, 121) in
  let s = ints_set(s, 2015, 115) in
  let s = ints_set(s, 2016, 116) in
  let s = ints_set(s, 2017, 101) in
  let s = ints_set(s, 2018, 109) in
  let s = ints_set(s, 2019, 100) in
  let s = ints_set(s, 2020, 32) in
  let s = ints_set(s, 2021, 115) in
  let s = ints_set(s, 2022, 115) in
  let s = ints_set(s, 2023, 115) in
  let s = ints_set(s, 2024, 10) in
  let s = iterate(parse_step, 26, s, 25) in
  rec_vec(s, 2, 1);

// V3: shadow (expected=1, len=18)
fn run_v3(s: ints) -> ints =
  let s = reset_state(s) in
  let s = ints_set(s, 2000, 115) in
  let s = ints_set(s, 2001, 104) in
  let s = ints_set(s, 2002, 97) in
  let s = ints_set(s, 2003, 100) in
  let s = ints_set(s, 2004, 111) in
  let s = ints_set(s, 2005, 119) in
  let s = ints_set(s, 2006, 58) in
  let s = ints_set(s, 2007, 32) in
  let s = ints_set(s, 2008, 102) in
  let s = ints_set(s, 2009, 105) in
  let s = ints_set(s, 2010, 108) in
  let s = ints_set(s, 2011, 101) in
  let s = ints_set(s, 2012, 115) in
  let s = ints_set(s, 2013, 32) in
  let s = ints_set(s, 2014, 115) in
  let s = ints_set(s, 2015, 115) in
  let s = ints_set(s, 2016, 115) in
  let s = ints_set(s, 2017, 10) in
  let s = iterate(parse_step, 19, s, 18) in
  rec_vec(s, 3, 1);

// V4: gshadow (expected=1, len=15)
fn run_v4(s: ints) -> ints =
  let s = reset_state(s) in
  let s = ints_set(s, 2000, 103) in
  let s = ints_set(s, 2001, 115) in
  let s = ints_set(s, 2002, 104) in
  let s = ints_set(s, 2003, 97) in
  let s = ints_set(s, 2004, 100) in
  let s = ints_set(s, 2005, 111) in
  let s = ints_set(s, 2006, 119) in
  let s = ints_set(s, 2007, 58) in
  let s = ints_set(s, 2008, 32) in
  let s = ints_set(s, 2009, 102) in
  let s = ints_set(s, 2010, 105) in
  let s = ints_set(s, 2011, 108) in
  let s = ints_set(s, 2012, 101) in
  let s = ints_set(s, 2013, 115) in
  let s = ints_set(s, 2014, 10) in
  let s = iterate(parse_step, 16, s, 15) in
  rec_vec(s, 4, 1);

// V5: hosts files dns (expected=1, len=17)
fn run_v5(s: ints) -> ints =
  let s = reset_state(s) in
  let s = ints_set(s, 2000, 104) in
  let s = ints_set(s, 2001, 111) in
  let s = ints_set(s, 2002, 115) in
  let s = ints_set(s, 2003, 116) in
  let s = ints_set(s, 2004, 115) in
  let s = ints_set(s, 2005, 58) in
  let s = ints_set(s, 2006, 32) in
  let s = ints_set(s, 2007, 102) in
  let s = ints_set(s, 2008, 105) in
  let s = ints_set(s, 2009, 108) in
  let s = ints_set(s, 2010, 101) in
  let s = ints_set(s, 2011, 115) in
  let s = ints_set(s, 2012, 32) in
  let s = ints_set(s, 2013, 100) in
  let s = ints_set(s, 2014, 110) in
  let s = ints_set(s, 2015, 115) in
  let s = ints_set(s, 2016, 10) in
  let s = iterate(parse_step, 18, s, 17) in
  rec_vec(s, 5, 1);

// V6: hosts complex brackets (expected=1, len=86)
fn run_v6(s: ints) -> ints =
  let s = reset_state(s) in
  let s = ints_set(s, 2000, 104) in
  let s = ints_set(s, 2001, 111) in
  let s = ints_set(s, 2002, 115) in
  let s = ints_set(s, 2003, 116) in
  let s = ints_set(s, 2004, 115) in
  let s = ints_set(s, 2005, 58) in
  let s = ints_set(s, 2006, 32) in
  let s = ints_set(s, 2007, 102) in
  let s = ints_set(s, 2008, 105) in
  let s = ints_set(s, 2009, 108) in
  let s = ints_set(s, 2010, 101) in
  let s = ints_set(s, 2011, 115) in
  let s = ints_set(s, 2012, 32) in
  let s = ints_set(s, 2013, 109) in
  let s = ints_set(s, 2014, 121) in
  let s = ints_set(s, 2015, 104) in
  let s = ints_set(s, 2016, 111) in
  let s = ints_set(s, 2017, 115) in
  let s = ints_set(s, 2018, 116) in
  let s = ints_set(s, 2019, 110) in
  let s = ints_set(s, 2020, 97) in
  let s = ints_set(s, 2021, 109) in
  let s = ints_set(s, 2022, 101) in
  let s = ints_set(s, 2023, 32) in
  let s = ints_set(s, 2024, 109) in
  let s = ints_set(s, 2025, 100) in
  let s = ints_set(s, 2026, 110) in
  let s = ints_set(s, 2027, 115) in
  let s = ints_set(s, 2028, 52) in
  let s = ints_set(s, 2029, 95) in
  let s = ints_set(s, 2030, 109) in
  let s = ints_set(s, 2031, 105) in
  let s = ints_set(s, 2032, 110) in
  let s = ints_set(s, 2033, 105) in
  let s = ints_set(s, 2034, 109) in
  let s = ints_set(s, 2035, 97) in
  let s = ints_set(s, 2036, 108) in
  let s = ints_set(s, 2037, 32) in
  let s = ints_set(s, 2038, 91) in
  let s = ints_set(s, 2039, 78) in
  let s = ints_set(s, 2040, 79) in
  let s = ints_set(s, 2041, 84) in
  let s = ints_set(s, 2042, 70) in
  let s = ints_set(s, 2043, 79) in
  let s = ints_set(s, 2044, 85) in
  let s = ints_set(s, 2045, 78) in
  let s = ints_set(s, 2046, 68) in
  let s = ints_set(s, 2047, 61) in
  let s = ints_set(s, 2048, 114) in
  let s = ints_set(s, 2049, 101) in
  let s = ints_set(s, 2050, 116) in
  let s = ints_set(s, 2051, 117) in
  let s = ints_set(s, 2052, 114) in
  let s = ints_set(s, 2053, 110) in
  let s = ints_set(s, 2054, 93) in
  let s = ints_set(s, 2055, 32) in
  let s = ints_set(s, 2056, 114) in
  let s = ints_set(s, 2057, 101) in
  let s = ints_set(s, 2058, 115) in
  let s = ints_set(s, 2059, 111) in
  let s = ints_set(s, 2060, 108) in
  let s = ints_set(s, 2061, 118) in
  let s = ints_set(s, 2062, 101) in
  let s = ints_set(s, 2063, 32) in
  let s = ints_set(s, 2064, 91) in
  let s = ints_set(s, 2065, 33) in
  let s = ints_set(s, 2066, 85) in
  let s = ints_set(s, 2067, 78) in
  let s = ints_set(s, 2068, 65) in
  let s = ints_set(s, 2069, 86) in
  let s = ints_set(s, 2070, 65) in
  let s = ints_set(s, 2071, 73) in
  let s = ints_set(s, 2072, 76) in
  let s = ints_set(s, 2073, 61) in
  let s = ints_set(s, 2074, 114) in
  let s = ints_set(s, 2075, 101) in
  let s = ints_set(s, 2076, 116) in
  let s = ints_set(s, 2077, 117) in
  let s = ints_set(s, 2078, 114) in
  let s = ints_set(s, 2079, 110) in
  let s = ints_set(s, 2080, 93) in
  let s = ints_set(s, 2081, 32) in
  let s = ints_set(s, 2082, 100) in
  let s = ints_set(s, 2083, 110) in
  let s = ints_set(s, 2084, 115) in
  let s = ints_set(s, 2085, 10) in
  let s = iterate(parse_step, 87, s, 86) in
  rec_vec(s, 6, 1);

// V7: networks (expected=1, len=16)
fn run_v7(s: ints) -> ints =
  let s = reset_state(s) in
  let s = ints_set(s, 2000, 110) in
  let s = ints_set(s, 2001, 101) in
  let s = ints_set(s, 2002, 116) in
  let s = ints_set(s, 2003, 119) in
  let s = ints_set(s, 2004, 111) in
  let s = ints_set(s, 2005, 114) in
  let s = ints_set(s, 2006, 107) in
  let s = ints_set(s, 2007, 115) in
  let s = ints_set(s, 2008, 58) in
  let s = ints_set(s, 2009, 32) in
  let s = ints_set(s, 2010, 102) in
  let s = ints_set(s, 2011, 105) in
  let s = ints_set(s, 2012, 108) in
  let s = ints_set(s, 2013, 101) in
  let s = ints_set(s, 2014, 115) in
  let s = ints_set(s, 2015, 10) in
  let s = iterate(parse_step, 17, s, 16) in
  rec_vec(s, 7, 1);

// V8: protocols db files (expected=1, len=20)
fn run_v8(s: ints) -> ints =
  let s = reset_state(s) in
  let s = ints_set(s, 2000, 112) in
  let s = ints_set(s, 2001, 114) in
  let s = ints_set(s, 2002, 111) in
  let s = ints_set(s, 2003, 116) in
  let s = ints_set(s, 2004, 111) in
  let s = ints_set(s, 2005, 99) in
  let s = ints_set(s, 2006, 111) in
  let s = ints_set(s, 2007, 108) in
  let s = ints_set(s, 2008, 115) in
  let s = ints_set(s, 2009, 58) in
  let s = ints_set(s, 2010, 32) in
  let s = ints_set(s, 2011, 100) in
  let s = ints_set(s, 2012, 98) in
  let s = ints_set(s, 2013, 32) in
  let s = ints_set(s, 2014, 102) in
  let s = ints_set(s, 2015, 105) in
  let s = ints_set(s, 2016, 108) in
  let s = ints_set(s, 2017, 101) in
  let s = ints_set(s, 2018, 115) in
  let s = ints_set(s, 2019, 10) in
  let s = iterate(parse_step, 21, s, 20) in
  rec_vec(s, 8, 1);

// V9: services (expected=1, len=19)
fn run_v9(s: ints) -> ints =
  let s = reset_state(s) in
  let s = ints_set(s, 2000, 115) in
  let s = ints_set(s, 2001, 101) in
  let s = ints_set(s, 2002, 114) in
  let s = ints_set(s, 2003, 118) in
  let s = ints_set(s, 2004, 105) in
  let s = ints_set(s, 2005, 99) in
  let s = ints_set(s, 2006, 101) in
  let s = ints_set(s, 2007, 115) in
  let s = ints_set(s, 2008, 58) in
  let s = ints_set(s, 2009, 32) in
  let s = ints_set(s, 2010, 100) in
  let s = ints_set(s, 2011, 98) in
  let s = ints_set(s, 2012, 32) in
  let s = ints_set(s, 2013, 102) in
  let s = ints_set(s, 2014, 105) in
  let s = ints_set(s, 2015, 108) in
  let s = ints_set(s, 2016, 101) in
  let s = ints_set(s, 2017, 115) in
  let s = ints_set(s, 2018, 10) in
  let s = iterate(parse_step, 20, s, 19) in
  rec_vec(s, 9, 1);

// V10: ethers (expected=1, len=17)
fn run_v10(s: ints) -> ints =
  let s = reset_state(s) in
  let s = ints_set(s, 2000, 101) in
  let s = ints_set(s, 2001, 116) in
  let s = ints_set(s, 2002, 104) in
  let s = ints_set(s, 2003, 101) in
  let s = ints_set(s, 2004, 114) in
  let s = ints_set(s, 2005, 115) in
  let s = ints_set(s, 2006, 58) in
  let s = ints_set(s, 2007, 32) in
  let s = ints_set(s, 2008, 100) in
  let s = ints_set(s, 2009, 98) in
  let s = ints_set(s, 2010, 32) in
  let s = ints_set(s, 2011, 102) in
  let s = ints_set(s, 2012, 105) in
  let s = ints_set(s, 2013, 108) in
  let s = ints_set(s, 2014, 101) in
  let s = ints_set(s, 2015, 115) in
  let s = ints_set(s, 2016, 10) in
  let s = iterate(parse_step, 18, s, 17) in
  rec_vec(s, 10, 1);

// V11: rpc (expected=1, len=14)
fn run_v11(s: ints) -> ints =
  let s = reset_state(s) in
  let s = ints_set(s, 2000, 114) in
  let s = ints_set(s, 2001, 112) in
  let s = ints_set(s, 2002, 99) in
  let s = ints_set(s, 2003, 58) in
  let s = ints_set(s, 2004, 32) in
  let s = ints_set(s, 2005, 100) in
  let s = ints_set(s, 2006, 98) in
  let s = ints_set(s, 2007, 32) in
  let s = ints_set(s, 2008, 102) in
  let s = ints_set(s, 2009, 105) in
  let s = ints_set(s, 2010, 108) in
  let s = ints_set(s, 2011, 101) in
  let s = ints_set(s, 2012, 115) in
  let s = ints_set(s, 2013, 10) in
  let s = iterate(parse_step, 15, s, 14) in
  rec_vec(s, 11, 1);

// V12: netgroup nis (expected=1, len=14)
fn run_v12(s: ints) -> ints =
  let s = reset_state(s) in
  let s = ints_set(s, 2000, 110) in
  let s = ints_set(s, 2001, 101) in
  let s = ints_set(s, 2002, 116) in
  let s = ints_set(s, 2003, 103) in
  let s = ints_set(s, 2004, 114) in
  let s = ints_set(s, 2005, 111) in
  let s = ints_set(s, 2006, 117) in
  let s = ints_set(s, 2007, 112) in
  let s = ints_set(s, 2008, 58) in
  let s = ints_set(s, 2009, 32) in
  let s = ints_set(s, 2010, 110) in
  let s = ints_set(s, 2011, 105) in
  let s = ints_set(s, 2012, 115) in
  let s = ints_set(s, 2013, 10) in
  let s = iterate(parse_step, 15, s, 14) in
  rec_vec(s, 12, 1);

// V13: automount ldap (expected=1, len=16)
fn run_v13(s: ints) -> ints =
  let s = reset_state(s) in
  let s = ints_set(s, 2000, 97) in
  let s = ints_set(s, 2001, 117) in
  let s = ints_set(s, 2002, 116) in
  let s = ints_set(s, 2003, 111) in
  let s = ints_set(s, 2004, 109) in
  let s = ints_set(s, 2005, 111) in
  let s = ints_set(s, 2006, 117) in
  let s = ints_set(s, 2007, 110) in
  let s = ints_set(s, 2008, 116) in
  let s = ints_set(s, 2009, 58) in
  let s = ints_set(s, 2010, 32) in
  let s = ints_set(s, 2011, 108) in
  let s = ints_set(s, 2012, 100) in
  let s = ints_set(s, 2013, 97) in
  let s = ints_set(s, 2014, 112) in
  let s = ints_set(s, 2015, 10) in
  let s = iterate(parse_step, 17, s, 16) in
  rec_vec(s, 13, 1);

// V14: initgroups merge (expected=1, len=38)
fn run_v14(s: ints) -> ints =
  let s = reset_state(s) in
  let s = ints_set(s, 2000, 105) in
  let s = ints_set(s, 2001, 110) in
  let s = ints_set(s, 2002, 105) in
  let s = ints_set(s, 2003, 116) in
  let s = ints_set(s, 2004, 103) in
  let s = ints_set(s, 2005, 114) in
  let s = ints_set(s, 2006, 111) in
  let s = ints_set(s, 2007, 117) in
  let s = ints_set(s, 2008, 112) in
  let s = ints_set(s, 2009, 115) in
  let s = ints_set(s, 2010, 58) in
  let s = ints_set(s, 2011, 32) in
  let s = ints_set(s, 2012, 102) in
  let s = ints_set(s, 2013, 105) in
  let s = ints_set(s, 2014, 108) in
  let s = ints_set(s, 2015, 101) in
  let s = ints_set(s, 2016, 115) in
  let s = ints_set(s, 2017, 32) in
  let s = ints_set(s, 2018, 91) in
  let s = ints_set(s, 2019, 83) in
  let s = ints_set(s, 2020, 85) in
  let s = ints_set(s, 2021, 67) in
  let s = ints_set(s, 2022, 67) in
  let s = ints_set(s, 2023, 69) in
  let s = ints_set(s, 2024, 83) in
  let s = ints_set(s, 2025, 83) in
  let s = ints_set(s, 2026, 61) in
  let s = ints_set(s, 2027, 109) in
  let s = ints_set(s, 2028, 101) in
  let s = ints_set(s, 2029, 114) in
  let s = ints_set(s, 2030, 103) in
  let s = ints_set(s, 2031, 101) in
  let s = ints_set(s, 2032, 93) in
  let s = ints_set(s, 2033, 32) in
  let s = ints_set(s, 2034, 115) in
  let s = ints_set(s, 2035, 115) in
  let s = ints_set(s, 2036, 115) in
  let s = ints_set(s, 2037, 10) in
  let s = iterate(parse_step, 39, s, 38) in
  rec_vec(s, 14, 1);

// V15: aliases (expected=1, len=15)
fn run_v15(s: ints) -> ints =
  let s = reset_state(s) in
  let s = ints_set(s, 2000, 97) in
  let s = ints_set(s, 2001, 108) in
  let s = ints_set(s, 2002, 105) in
  let s = ints_set(s, 2003, 97) in
  let s = ints_set(s, 2004, 115) in
  let s = ints_set(s, 2005, 101) in
  let s = ints_set(s, 2006, 115) in
  let s = ints_set(s, 2007, 58) in
  let s = ints_set(s, 2008, 32) in
  let s = ints_set(s, 2009, 102) in
  let s = ints_set(s, 2010, 105) in
  let s = ints_set(s, 2011, 108) in
  let s = ints_set(s, 2012, 101) in
  let s = ints_set(s, 2013, 115) in
  let s = ints_set(s, 2014, 10) in
  let s = iterate(parse_step, 16, s, 15) in
  rec_vec(s, 15, 1);

// V16: CRLF comments multiline (expected=1, len=73)
fn run_v16(s: ints) -> ints =
  let s = reset_state(s) in
  let s = ints_set(s, 2000, 35) in
  let s = ints_set(s, 2001, 32) in
  let s = ints_set(s, 2002, 99) in
  let s = ints_set(s, 2003, 111) in
  let s = ints_set(s, 2004, 109) in
  let s = ints_set(s, 2005, 109) in
  let s = ints_set(s, 2006, 101) in
  let s = ints_set(s, 2007, 110) in
  let s = ints_set(s, 2008, 116) in
  let s = ints_set(s, 2009, 10) in
  let s = ints_set(s, 2010, 112) in
  let s = ints_set(s, 2011, 97) in
  let s = ints_set(s, 2012, 115) in
  let s = ints_set(s, 2013, 115) in
  let s = ints_set(s, 2014, 119) in
  let s = ints_set(s, 2015, 100) in
  let s = ints_set(s, 2016, 58) in
  let s = ints_set(s, 2017, 32) in
  let s = ints_set(s, 2018, 99) in
  let s = ints_set(s, 2019, 111) in
  let s = ints_set(s, 2020, 109) in
  let s = ints_set(s, 2021, 112) in
  let s = ints_set(s, 2022, 97) in
  let s = ints_set(s, 2023, 116) in
  let s = ints_set(s, 2024, 13) in
  let s = ints_set(s, 2025, 10) in
  let s = ints_set(s, 2026, 104) in
  let s = ints_set(s, 2027, 111) in
  let s = ints_set(s, 2028, 115) in
  let s = ints_set(s, 2029, 116) in
  let s = ints_set(s, 2030, 115) in
  let s = ints_set(s, 2031, 58) in
  let s = ints_set(s, 2032, 32) in
  let s = ints_set(s, 2033, 102) in
  let s = ints_set(s, 2034, 105) in
  let s = ints_set(s, 2035, 108) in
  let s = ints_set(s, 2036, 101) in
  let s = ints_set(s, 2037, 115) in
  let s = ints_set(s, 2038, 32) in
  let s = ints_set(s, 2039, 91) in
  let s = ints_set(s, 2040, 84) in
  let s = ints_set(s, 2041, 82) in
  let s = ints_set(s, 2042, 89) in
  let s = ints_set(s, 2043, 65) in
  let s = ints_set(s, 2044, 71) in
  let s = ints_set(s, 2045, 65) in
  let s = ints_set(s, 2046, 73) in
  let s = ints_set(s, 2047, 78) in
  let s = ints_set(s, 2048, 61) in
  let s = ints_set(s, 2049, 99) in
  let s = ints_set(s, 2050, 111) in
  let s = ints_set(s, 2051, 110) in
  let s = ints_set(s, 2052, 116) in
  let s = ints_set(s, 2053, 105) in
  let s = ints_set(s, 2054, 110) in
  let s = ints_set(s, 2055, 117) in
  let s = ints_set(s, 2056, 101) in
  let s = ints_set(s, 2057, 93) in
  let s = ints_set(s, 2058, 32) in
  let s = ints_set(s, 2059, 100) in
  let s = ints_set(s, 2060, 110) in
  let s = ints_set(s, 2061, 115) in
  let s = ints_set(s, 2062, 32) in
  let s = ints_set(s, 2063, 35) in
  let s = ints_set(s, 2064, 32) in
  let s = ints_set(s, 2065, 105) in
  let s = ints_set(s, 2066, 110) in
  let s = ints_set(s, 2067, 108) in
  let s = ints_set(s, 2068, 105) in
  let s = ints_set(s, 2069, 110) in
  let s = ints_set(s, 2070, 101) in
  let s = ints_set(s, 2071, 13) in
  let s = ints_set(s, 2072, 10) in
  let s = iterate(parse_step, 74, s, 73) in
  rec_vec(s, 16, 1);

// V17: space before colon no LF (expected=1, len=17)
fn run_v17(s: ints) -> ints =
  let s = reset_state(s) in
  let s = ints_set(s, 2000, 104) in
  let s = ints_set(s, 2001, 111) in
  let s = ints_set(s, 2002, 115) in
  let s = ints_set(s, 2003, 116) in
  let s = ints_set(s, 2004, 115) in
  let s = ints_set(s, 2005, 32) in
  let s = ints_set(s, 2006, 58) in
  let s = ints_set(s, 2007, 32) in
  let s = ints_set(s, 2008, 102) in
  let s = ints_set(s, 2009, 105) in
  let s = ints_set(s, 2010, 108) in
  let s = ints_set(s, 2011, 101) in
  let s = ints_set(s, 2012, 115) in
  let s = ints_set(s, 2013, 32) in
  let s = ints_set(s, 2014, 100) in
  let s = ints_set(s, 2015, 110) in
  let s = ints_set(s, 2016, 115) in
  let s = iterate(parse_step, 18, s, 17) in
  rec_vec(s, 17, 1);

// V18: empty file (expected=0, len=0)
fn run_v18(s: ints) -> ints =
  let s = reset_state(s) in
  let s = iterate(parse_step, 1, s, 0) in
  rec_vec(s, 18, 0);

// V19: comment only (expected=0, len=20)
fn run_v19(s: ints) -> ints =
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
  rec_vec(s, 19, 0);

// V20: missing colon (expected=0, len=13)
fn run_v20(s: ints) -> ints =
  let s = reset_state(s) in
  let s = ints_set(s, 2000, 112) in
  let s = ints_set(s, 2001, 97) in
  let s = ints_set(s, 2002, 115) in
  let s = ints_set(s, 2003, 115) in
  let s = ints_set(s, 2004, 119) in
  let s = ints_set(s, 2005, 100) in
  let s = ints_set(s, 2006, 32) in
  let s = ints_set(s, 2007, 102) in
  let s = ints_set(s, 2008, 105) in
  let s = ints_set(s, 2009, 108) in
  let s = ints_set(s, 2010, 101) in
  let s = ints_set(s, 2011, 115) in
  let s = ints_set(s, 2012, 10) in
  let s = iterate(parse_step, 14, s, 13) in
  rec_vec(s, 20, 0);

// V21: missing service (expected=0, len=8)
fn run_v21(s: ints) -> ints =
  let s = reset_state(s) in
  let s = ints_set(s, 2000, 112) in
  let s = ints_set(s, 2001, 97) in
  let s = ints_set(s, 2002, 115) in
  let s = ints_set(s, 2003, 115) in
  let s = ints_set(s, 2004, 119) in
  let s = ints_set(s, 2005, 100) in
  let s = ints_set(s, 2006, 58) in
  let s = ints_set(s, 2007, 10) in
  let s = iterate(parse_step, 9, s, 8) in
  rec_vec(s, 21, 0);

// V22: missing service before comment (expected=0, len=20)
fn run_v22(s: ints) -> ints =
  let s = reset_state(s) in
  let s = ints_set(s, 2000, 112) in
  let s = ints_set(s, 2001, 97) in
  let s = ints_set(s, 2002, 115) in
  let s = ints_set(s, 2003, 115) in
  let s = ints_set(s, 2004, 119) in
  let s = ints_set(s, 2005, 100) in
  let s = ints_set(s, 2006, 58) in
  let s = ints_set(s, 2007, 32) in
  let s = ints_set(s, 2008, 32) in
  let s = ints_set(s, 2009, 32) in
  let s = ints_set(s, 2010, 35) in
  let s = ints_set(s, 2011, 32) in
  let s = ints_set(s, 2012, 99) in
  let s = ints_set(s, 2013, 111) in
  let s = ints_set(s, 2014, 109) in
  let s = ints_set(s, 2015, 109) in
  let s = ints_set(s, 2016, 101) in
  let s = ints_set(s, 2017, 110) in
  let s = ints_set(s, 2018, 116) in
  let s = ints_set(s, 2019, 10) in
  let s = iterate(parse_step, 21, s, 20) in
  rec_vec(s, 22, 0);

// V23: unknown database (expected=0, len=15)
fn run_v23(s: ints) -> ints =
  let s = reset_state(s) in
  let s = ints_set(s, 2000, 117) in
  let s = ints_set(s, 2001, 110) in
  let s = ints_set(s, 2002, 107) in
  let s = ints_set(s, 2003, 110) in
  let s = ints_set(s, 2004, 111) in
  let s = ints_set(s, 2005, 119) in
  let s = ints_set(s, 2006, 110) in
  let s = ints_set(s, 2007, 58) in
  let s = ints_set(s, 2008, 32) in
  let s = ints_set(s, 2009, 102) in
  let s = ints_set(s, 2010, 105) in
  let s = ints_set(s, 2011, 108) in
  let s = ints_set(s, 2012, 101) in
  let s = ints_set(s, 2013, 115) in
  let s = ints_set(s, 2014, 10) in
  let s = iterate(parse_step, 16, s, 15) in
  rec_vec(s, 23, 0);

// V24: unknown service (expected=0, len=16)
fn run_v24(s: ints) -> ints =
  let s = reset_state(s) in
  let s = ints_set(s, 2000, 112) in
  let s = ints_set(s, 2001, 97) in
  let s = ints_set(s, 2002, 115) in
  let s = ints_set(s, 2003, 115) in
  let s = ints_set(s, 2004, 119) in
  let s = ints_set(s, 2005, 100) in
  let s = ints_set(s, 2006, 58) in
  let s = ints_set(s, 2007, 32) in
  let s = ints_set(s, 2008, 117) in
  let s = ints_set(s, 2009, 110) in
  let s = ints_set(s, 2010, 107) in
  let s = ints_set(s, 2011, 110) in
  let s = ints_set(s, 2012, 111) in
  let s = ints_set(s, 2013, 119) in
  let s = ints_set(s, 2014, 110) in
  let s = ints_set(s, 2015, 10) in
  let s = iterate(parse_step, 17, s, 16) in
  rec_vec(s, 24, 0);

// V25: second service unknown (expected=0, len=22)
fn run_v25(s: ints) -> ints =
  let s = reset_state(s) in
  let s = ints_set(s, 2000, 112) in
  let s = ints_set(s, 2001, 97) in
  let s = ints_set(s, 2002, 115) in
  let s = ints_set(s, 2003, 115) in
  let s = ints_set(s, 2004, 119) in
  let s = ints_set(s, 2005, 100) in
  let s = ints_set(s, 2006, 58) in
  let s = ints_set(s, 2007, 32) in
  let s = ints_set(s, 2008, 102) in
  let s = ints_set(s, 2009, 105) in
  let s = ints_set(s, 2010, 108) in
  let s = ints_set(s, 2011, 101) in
  let s = ints_set(s, 2012, 115) in
  let s = ints_set(s, 2013, 32) in
  let s = ints_set(s, 2014, 117) in
  let s = ints_set(s, 2015, 110) in
  let s = ints_set(s, 2016, 107) in
  let s = ints_set(s, 2017, 110) in
  let s = ints_set(s, 2018, 111) in
  let s = ints_set(s, 2019, 119) in
  let s = ints_set(s, 2020, 110) in
  let s = ints_set(s, 2021, 10) in
  let s = iterate(parse_step, 23, s, 22) in
  rec_vec(s, 25, 0);

// V26: duplicate database (expected=0, len=29)
fn run_v26(s: ints) -> ints =
  let s = reset_state(s) in
  let s = ints_set(s, 2000, 112) in
  let s = ints_set(s, 2001, 97) in
  let s = ints_set(s, 2002, 115) in
  let s = ints_set(s, 2003, 115) in
  let s = ints_set(s, 2004, 119) in
  let s = ints_set(s, 2005, 100) in
  let s = ints_set(s, 2006, 58) in
  let s = ints_set(s, 2007, 32) in
  let s = ints_set(s, 2008, 102) in
  let s = ints_set(s, 2009, 105) in
  let s = ints_set(s, 2010, 108) in
  let s = ints_set(s, 2011, 101) in
  let s = ints_set(s, 2012, 115) in
  let s = ints_set(s, 2013, 10) in
  let s = ints_set(s, 2014, 112) in
  let s = ints_set(s, 2015, 97) in
  let s = ints_set(s, 2016, 115) in
  let s = ints_set(s, 2017, 115) in
  let s = ints_set(s, 2018, 119) in
  let s = ints_set(s, 2019, 100) in
  let s = ints_set(s, 2020, 58) in
  let s = ints_set(s, 2021, 32) in
  let s = ints_set(s, 2022, 99) in
  let s = ints_set(s, 2023, 111) in
  let s = ints_set(s, 2024, 109) in
  let s = ints_set(s, 2025, 112) in
  let s = ints_set(s, 2026, 97) in
  let s = ints_set(s, 2027, 116) in
  let s = ints_set(s, 2028, 10) in
  let s = iterate(parse_step, 30, s, 29) in
  rec_vec(s, 26, 0);

// V27: non-adjacent duplicate db (expected=0, len=38)
fn run_v27(s: ints) -> ints =
  let s = reset_state(s) in
  let s = ints_set(s, 2000, 104) in
  let s = ints_set(s, 2001, 111) in
  let s = ints_set(s, 2002, 115) in
  let s = ints_set(s, 2003, 116) in
  let s = ints_set(s, 2004, 115) in
  let s = ints_set(s, 2005, 58) in
  let s = ints_set(s, 2006, 32) in
  let s = ints_set(s, 2007, 102) in
  let s = ints_set(s, 2008, 105) in
  let s = ints_set(s, 2009, 108) in
  let s = ints_set(s, 2010, 101) in
  let s = ints_set(s, 2011, 115) in
  let s = ints_set(s, 2012, 10) in
  let s = ints_set(s, 2013, 112) in
  let s = ints_set(s, 2014, 97) in
  let s = ints_set(s, 2015, 115) in
  let s = ints_set(s, 2016, 115) in
  let s = ints_set(s, 2017, 119) in
  let s = ints_set(s, 2018, 100) in
  let s = ints_set(s, 2019, 58) in
  let s = ints_set(s, 2020, 32) in
  let s = ints_set(s, 2021, 102) in
  let s = ints_set(s, 2022, 105) in
  let s = ints_set(s, 2023, 108) in
  let s = ints_set(s, 2024, 101) in
  let s = ints_set(s, 2025, 115) in
  let s = ints_set(s, 2026, 10) in
  let s = ints_set(s, 2027, 104) in
  let s = ints_set(s, 2028, 111) in
  let s = ints_set(s, 2029, 115) in
  let s = ints_set(s, 2030, 116) in
  let s = ints_set(s, 2031, 115) in
  let s = ints_set(s, 2032, 58) in
  let s = ints_set(s, 2033, 32) in
  let s = ints_set(s, 2034, 100) in
  let s = ints_set(s, 2035, 110) in
  let s = ints_set(s, 2036, 115) in
  let s = ints_set(s, 2037, 10) in
  let s = iterate(parse_step, 39, s, 38) in
  rec_vec(s, 27, 0);

// V28: unclosed bracket (expected=0, len=30)
fn run_v28(s: ints) -> ints =
  let s = reset_state(s) in
  let s = ints_set(s, 2000, 104) in
  let s = ints_set(s, 2001, 111) in
  let s = ints_set(s, 2002, 115) in
  let s = ints_set(s, 2003, 116) in
  let s = ints_set(s, 2004, 115) in
  let s = ints_set(s, 2005, 58) in
  let s = ints_set(s, 2006, 32) in
  let s = ints_set(s, 2007, 102) in
  let s = ints_set(s, 2008, 105) in
  let s = ints_set(s, 2009, 108) in
  let s = ints_set(s, 2010, 101) in
  let s = ints_set(s, 2011, 115) in
  let s = ints_set(s, 2012, 32) in
  let s = ints_set(s, 2013, 91) in
  let s = ints_set(s, 2014, 78) in
  let s = ints_set(s, 2015, 79) in
  let s = ints_set(s, 2016, 84) in
  let s = ints_set(s, 2017, 70) in
  let s = ints_set(s, 2018, 79) in
  let s = ints_set(s, 2019, 85) in
  let s = ints_set(s, 2020, 78) in
  let s = ints_set(s, 2021, 68) in
  let s = ints_set(s, 2022, 61) in
  let s = ints_set(s, 2023, 114) in
  let s = ints_set(s, 2024, 101) in
  let s = ints_set(s, 2025, 116) in
  let s = ints_set(s, 2026, 117) in
  let s = ints_set(s, 2027, 114) in
  let s = ints_set(s, 2028, 110) in
  let s = ints_set(s, 2029, 10) in
  let s = iterate(parse_step, 31, s, 30) in
  rec_vec(s, 28, 0);

// V29: stray close bracket (expected=0, len=30)
fn run_v29(s: ints) -> ints =
  let s = reset_state(s) in
  let s = ints_set(s, 2000, 104) in
  let s = ints_set(s, 2001, 111) in
  let s = ints_set(s, 2002, 115) in
  let s = ints_set(s, 2003, 116) in
  let s = ints_set(s, 2004, 115) in
  let s = ints_set(s, 2005, 58) in
  let s = ints_set(s, 2006, 32) in
  let s = ints_set(s, 2007, 102) in
  let s = ints_set(s, 2008, 105) in
  let s = ints_set(s, 2009, 108) in
  let s = ints_set(s, 2010, 101) in
  let s = ints_set(s, 2011, 115) in
  let s = ints_set(s, 2012, 32) in
  let s = ints_set(s, 2013, 78) in
  let s = ints_set(s, 2014, 79) in
  let s = ints_set(s, 2015, 84) in
  let s = ints_set(s, 2016, 70) in
  let s = ints_set(s, 2017, 79) in
  let s = ints_set(s, 2018, 85) in
  let s = ints_set(s, 2019, 78) in
  let s = ints_set(s, 2020, 68) in
  let s = ints_set(s, 2021, 61) in
  let s = ints_set(s, 2022, 114) in
  let s = ints_set(s, 2023, 101) in
  let s = ints_set(s, 2024, 116) in
  let s = ints_set(s, 2025, 117) in
  let s = ints_set(s, 2026, 114) in
  let s = ints_set(s, 2027, 110) in
  let s = ints_set(s, 2028, 93) in
  let s = ints_set(s, 2029, 10) in
  let s = iterate(parse_step, 31, s, 30) in
  rec_vec(s, 29, 0);

// V30: empty bracket (expected=0, len=16)
fn run_v30(s: ints) -> ints =
  let s = reset_state(s) in
  let s = ints_set(s, 2000, 104) in
  let s = ints_set(s, 2001, 111) in
  let s = ints_set(s, 2002, 115) in
  let s = ints_set(s, 2003, 116) in
  let s = ints_set(s, 2004, 115) in
  let s = ints_set(s, 2005, 58) in
  let s = ints_set(s, 2006, 32) in
  let s = ints_set(s, 2007, 102) in
  let s = ints_set(s, 2008, 105) in
  let s = ints_set(s, 2009, 108) in
  let s = ints_set(s, 2010, 101) in
  let s = ints_set(s, 2011, 115) in
  let s = ints_set(s, 2012, 32) in
  let s = ints_set(s, 2013, 91) in
  let s = ints_set(s, 2014, 93) in
  let s = ints_set(s, 2015, 10) in
  let s = iterate(parse_step, 17, s, 16) in
  rec_vec(s, 30, 0);

// V31: missing equals in bracket (expected=0, len=24)
fn run_v31(s: ints) -> ints =
  let s = reset_state(s) in
  let s = ints_set(s, 2000, 104) in
  let s = ints_set(s, 2001, 111) in
  let s = ints_set(s, 2002, 115) in
  let s = ints_set(s, 2003, 116) in
  let s = ints_set(s, 2004, 115) in
  let s = ints_set(s, 2005, 58) in
  let s = ints_set(s, 2006, 32) in
  let s = ints_set(s, 2007, 102) in
  let s = ints_set(s, 2008, 105) in
  let s = ints_set(s, 2009, 108) in
  let s = ints_set(s, 2010, 101) in
  let s = ints_set(s, 2011, 115) in
  let s = ints_set(s, 2012, 32) in
  let s = ints_set(s, 2013, 91) in
  let s = ints_set(s, 2014, 78) in
  let s = ints_set(s, 2015, 79) in
  let s = ints_set(s, 2016, 84) in
  let s = ints_set(s, 2017, 70) in
  let s = ints_set(s, 2018, 79) in
  let s = ints_set(s, 2019, 85) in
  let s = ints_set(s, 2020, 78) in
  let s = ints_set(s, 2021, 68) in
  let s = ints_set(s, 2022, 93) in
  let s = ints_set(s, 2023, 10) in
  let s = iterate(parse_step, 25, s, 24) in
  rec_vec(s, 31, 0);

// V32: unknown status (expected=0, len=30)
fn run_v32(s: ints) -> ints =
  let s = reset_state(s) in
  let s = ints_set(s, 2000, 104) in
  let s = ints_set(s, 2001, 111) in
  let s = ints_set(s, 2002, 115) in
  let s = ints_set(s, 2003, 116) in
  let s = ints_set(s, 2004, 115) in
  let s = ints_set(s, 2005, 58) in
  let s = ints_set(s, 2006, 32) in
  let s = ints_set(s, 2007, 102) in
  let s = ints_set(s, 2008, 105) in
  let s = ints_set(s, 2009, 108) in
  let s = ints_set(s, 2010, 101) in
  let s = ints_set(s, 2011, 115) in
  let s = ints_set(s, 2012, 32) in
  let s = ints_set(s, 2013, 91) in
  let s = ints_set(s, 2014, 66) in
  let s = ints_set(s, 2015, 65) in
  let s = ints_set(s, 2016, 68) in
  let s = ints_set(s, 2017, 83) in
  let s = ints_set(s, 2018, 84) in
  let s = ints_set(s, 2019, 65) in
  let s = ints_set(s, 2020, 84) in
  let s = ints_set(s, 2021, 61) in
  let s = ints_set(s, 2022, 114) in
  let s = ints_set(s, 2023, 101) in
  let s = ints_set(s, 2024, 116) in
  let s = ints_set(s, 2025, 117) in
  let s = ints_set(s, 2026, 114) in
  let s = ints_set(s, 2027, 110) in
  let s = ints_set(s, 2028, 93) in
  let s = ints_set(s, 2029, 10) in
  let s = iterate(parse_step, 31, s, 30) in
  rec_vec(s, 32, 0);

// V33: unknown action (expected=0, len=31)
fn run_v33(s: ints) -> ints =
  let s = reset_state(s) in
  let s = ints_set(s, 2000, 104) in
  let s = ints_set(s, 2001, 111) in
  let s = ints_set(s, 2002, 115) in
  let s = ints_set(s, 2003, 116) in
  let s = ints_set(s, 2004, 115) in
  let s = ints_set(s, 2005, 58) in
  let s = ints_set(s, 2006, 32) in
  let s = ints_set(s, 2007, 102) in
  let s = ints_set(s, 2008, 105) in
  let s = ints_set(s, 2009, 108) in
  let s = ints_set(s, 2010, 101) in
  let s = ints_set(s, 2011, 115) in
  let s = ints_set(s, 2012, 32) in
  let s = ints_set(s, 2013, 91) in
  let s = ints_set(s, 2014, 78) in
  let s = ints_set(s, 2015, 79) in
  let s = ints_set(s, 2016, 84) in
  let s = ints_set(s, 2017, 70) in
  let s = ints_set(s, 2018, 79) in
  let s = ints_set(s, 2019, 85) in
  let s = ints_set(s, 2020, 78) in
  let s = ints_set(s, 2021, 68) in
  let s = ints_set(s, 2022, 61) in
  let s = ints_set(s, 2023, 98) in
  let s = ints_set(s, 2024, 97) in
  let s = ints_set(s, 2025, 100) in
  let s = ints_set(s, 2026, 97) in
  let s = ints_set(s, 2027, 99) in
  let s = ints_set(s, 2028, 116) in
  let s = ints_set(s, 2029, 93) in
  let s = ints_set(s, 2030, 10) in
  let s = iterate(parse_step, 32, s, 31) in
  rec_vec(s, 33, 0);

// V34: empty status (expected=0, len=23)
fn run_v34(s: ints) -> ints =
  let s = reset_state(s) in
  let s = ints_set(s, 2000, 104) in
  let s = ints_set(s, 2001, 111) in
  let s = ints_set(s, 2002, 115) in
  let s = ints_set(s, 2003, 116) in
  let s = ints_set(s, 2004, 115) in
  let s = ints_set(s, 2005, 58) in
  let s = ints_set(s, 2006, 32) in
  let s = ints_set(s, 2007, 102) in
  let s = ints_set(s, 2008, 105) in
  let s = ints_set(s, 2009, 108) in
  let s = ints_set(s, 2010, 101) in
  let s = ints_set(s, 2011, 115) in
  let s = ints_set(s, 2012, 32) in
  let s = ints_set(s, 2013, 91) in
  let s = ints_set(s, 2014, 61) in
  let s = ints_set(s, 2015, 114) in
  let s = ints_set(s, 2016, 101) in
  let s = ints_set(s, 2017, 116) in
  let s = ints_set(s, 2018, 117) in
  let s = ints_set(s, 2019, 114) in
  let s = ints_set(s, 2020, 110) in
  let s = ints_set(s, 2021, 93) in
  let s = ints_set(s, 2022, 10) in
  let s = iterate(parse_step, 24, s, 23) in
  rec_vec(s, 34, 0);

// V35: empty action (expected=0, len=25)
fn run_v35(s: ints) -> ints =
  let s = reset_state(s) in
  let s = ints_set(s, 2000, 104) in
  let s = ints_set(s, 2001, 111) in
  let s = ints_set(s, 2002, 115) in
  let s = ints_set(s, 2003, 116) in
  let s = ints_set(s, 2004, 115) in
  let s = ints_set(s, 2005, 58) in
  let s = ints_set(s, 2006, 32) in
  let s = ints_set(s, 2007, 102) in
  let s = ints_set(s, 2008, 105) in
  let s = ints_set(s, 2009, 108) in
  let s = ints_set(s, 2010, 101) in
  let s = ints_set(s, 2011, 115) in
  let s = ints_set(s, 2012, 32) in
  let s = ints_set(s, 2013, 91) in
  let s = ints_set(s, 2014, 78) in
  let s = ints_set(s, 2015, 79) in
  let s = ints_set(s, 2016, 84) in
  let s = ints_set(s, 2017, 70) in
  let s = ints_set(s, 2018, 79) in
  let s = ints_set(s, 2019, 85) in
  let s = ints_set(s, 2020, 78) in
  let s = ints_set(s, 2021, 68) in
  let s = ints_set(s, 2022, 61) in
  let s = ints_set(s, 2023, 93) in
  let s = ints_set(s, 2024, 10) in
  let s = iterate(parse_step, 26, s, 25) in
  rec_vec(s, 35, 0);

// V36: double bang (expected=0, len=33)
fn run_v36(s: ints) -> ints =
  let s = reset_state(s) in
  let s = ints_set(s, 2000, 104) in
  let s = ints_set(s, 2001, 111) in
  let s = ints_set(s, 2002, 115) in
  let s = ints_set(s, 2003, 116) in
  let s = ints_set(s, 2004, 115) in
  let s = ints_set(s, 2005, 58) in
  let s = ints_set(s, 2006, 32) in
  let s = ints_set(s, 2007, 102) in
  let s = ints_set(s, 2008, 105) in
  let s = ints_set(s, 2009, 108) in
  let s = ints_set(s, 2010, 101) in
  let s = ints_set(s, 2011, 115) in
  let s = ints_set(s, 2012, 32) in
  let s = ints_set(s, 2013, 91) in
  let s = ints_set(s, 2014, 33) in
  let s = ints_set(s, 2015, 33) in
  let s = ints_set(s, 2016, 78) in
  let s = ints_set(s, 2017, 79) in
  let s = ints_set(s, 2018, 84) in
  let s = ints_set(s, 2019, 70) in
  let s = ints_set(s, 2020, 79) in
  let s = ints_set(s, 2021, 85) in
  let s = ints_set(s, 2022, 78) in
  let s = ints_set(s, 2023, 68) in
  let s = ints_set(s, 2024, 61) in
  let s = ints_set(s, 2025, 114) in
  let s = ints_set(s, 2026, 101) in
  let s = ints_set(s, 2027, 116) in
  let s = ints_set(s, 2028, 117) in
  let s = ints_set(s, 2029, 114) in
  let s = ints_set(s, 2030, 110) in
  let s = ints_set(s, 2031, 93) in
  let s = ints_set(s, 2032, 10) in
  let s = iterate(parse_step, 34, s, 33) in
  rec_vec(s, 36, 0);

// V37: bad negated status (expected=0, len=27)
fn run_v37(s: ints) -> ints =
  let s = reset_state(s) in
  let s = ints_set(s, 2000, 104) in
  let s = ints_set(s, 2001, 111) in
  let s = ints_set(s, 2002, 115) in
  let s = ints_set(s, 2003, 116) in
  let s = ints_set(s, 2004, 115) in
  let s = ints_set(s, 2005, 58) in
  let s = ints_set(s, 2006, 32) in
  let s = ints_set(s, 2007, 102) in
  let s = ints_set(s, 2008, 105) in
  let s = ints_set(s, 2009, 108) in
  let s = ints_set(s, 2010, 101) in
  let s = ints_set(s, 2011, 115) in
  let s = ints_set(s, 2012, 32) in
  let s = ints_set(s, 2013, 91) in
  let s = ints_set(s, 2014, 33) in
  let s = ints_set(s, 2015, 66) in
  let s = ints_set(s, 2016, 65) in
  let s = ints_set(s, 2017, 68) in
  let s = ints_set(s, 2018, 61) in
  let s = ints_set(s, 2019, 114) in
  let s = ints_set(s, 2020, 101) in
  let s = ints_set(s, 2021, 116) in
  let s = ints_set(s, 2022, 117) in
  let s = ints_set(s, 2023, 114) in
  let s = ints_set(s, 2024, 110) in
  let s = ints_set(s, 2025, 93) in
  let s = ints_set(s, 2026, 10) in
  let s = iterate(parse_step, 28, s, 27) in
  rec_vec(s, 37, 0);

// V38: double equals (expected=0, len=33)
fn run_v38(s: ints) -> ints =
  let s = reset_state(s) in
  let s = ints_set(s, 2000, 104) in
  let s = ints_set(s, 2001, 111) in
  let s = ints_set(s, 2002, 115) in
  let s = ints_set(s, 2003, 116) in
  let s = ints_set(s, 2004, 115) in
  let s = ints_set(s, 2005, 58) in
  let s = ints_set(s, 2006, 32) in
  let s = ints_set(s, 2007, 102) in
  let s = ints_set(s, 2008, 105) in
  let s = ints_set(s, 2009, 108) in
  let s = ints_set(s, 2010, 101) in
  let s = ints_set(s, 2011, 115) in
  let s = ints_set(s, 2012, 32) in
  let s = ints_set(s, 2013, 91) in
  let s = ints_set(s, 2014, 78) in
  let s = ints_set(s, 2015, 79) in
  let s = ints_set(s, 2016, 84) in
  let s = ints_set(s, 2017, 70) in
  let s = ints_set(s, 2018, 79) in
  let s = ints_set(s, 2019, 85) in
  let s = ints_set(s, 2020, 78) in
  let s = ints_set(s, 2021, 68) in
  let s = ints_set(s, 2022, 61) in
  let s = ints_set(s, 2023, 114) in
  let s = ints_set(s, 2024, 101) in
  let s = ints_set(s, 2025, 116) in
  let s = ints_set(s, 2026, 117) in
  let s = ints_set(s, 2027, 114) in
  let s = ints_set(s, 2028, 110) in
  let s = ints_set(s, 2029, 61) in
  let s = ints_set(s, 2030, 120) in
  let s = ints_set(s, 2031, 93) in
  let s = ints_set(s, 2032, 10) in
  let s = iterate(parse_step, 34, s, 33) in
  rec_vec(s, 38, 0);

// V39: bracket only no service (expected=0, len=25)
fn run_v39(s: ints) -> ints =
  let s = reset_state(s) in
  let s = ints_set(s, 2000, 104) in
  let s = ints_set(s, 2001, 111) in
  let s = ints_set(s, 2002, 115) in
  let s = ints_set(s, 2003, 116) in
  let s = ints_set(s, 2004, 115) in
  let s = ints_set(s, 2005, 58) in
  let s = ints_set(s, 2006, 32) in
  let s = ints_set(s, 2007, 91) in
  let s = ints_set(s, 2008, 78) in
  let s = ints_set(s, 2009, 79) in
  let s = ints_set(s, 2010, 84) in
  let s = ints_set(s, 2011, 70) in
  let s = ints_set(s, 2012, 79) in
  let s = ints_set(s, 2013, 85) in
  let s = ints_set(s, 2014, 78) in
  let s = ints_set(s, 2015, 68) in
  let s = ints_set(s, 2016, 61) in
  let s = ints_set(s, 2017, 114) in
  let s = ints_set(s, 2018, 101) in
  let s = ints_set(s, 2019, 116) in
  let s = ints_set(s, 2020, 117) in
  let s = ints_set(s, 2021, 114) in
  let s = ints_set(s, 2022, 110) in
  let s = ints_set(s, 2023, 93) in
  let s = ints_set(s, 2024, 10) in
  let s = iterate(parse_step, 26, s, 25) in
  rec_vec(s, 39, 0);

// V40: double colon (expected=0, len=14)
fn run_v40(s: ints) -> ints =
  let s = reset_state(s) in
  let s = ints_set(s, 2000, 104) in
  let s = ints_set(s, 2001, 111) in
  let s = ints_set(s, 2002, 115) in
  let s = ints_set(s, 2003, 116) in
  let s = ints_set(s, 2004, 115) in
  let s = ints_set(s, 2005, 58) in
  let s = ints_set(s, 2006, 58) in
  let s = ints_set(s, 2007, 32) in
  let s = ints_set(s, 2008, 102) in
  let s = ints_set(s, 2009, 105) in
  let s = ints_set(s, 2010, 108) in
  let s = ints_set(s, 2011, 101) in
  let s = ints_set(s, 2012, 115) in
  let s = ints_set(s, 2013, 10) in
  let s = iterate(parse_step, 15, s, 14) in
  rec_vec(s, 40, 0);

// V41: empty db before colon (expected=0, len=8)
fn run_v41(s: ints) -> ints =
  let s = reset_state(s) in
  let s = ints_set(s, 2000, 58) in
  let s = ints_set(s, 2001, 32) in
  let s = ints_set(s, 2002, 102) in
  let s = ints_set(s, 2003, 105) in
  let s = ints_set(s, 2004, 108) in
  let s = ints_set(s, 2005, 101) in
  let s = ints_set(s, 2006, 115) in
  let s = ints_set(s, 2007, 10) in
  let s = iterate(parse_step, 9, s, 8) in
  rec_vec(s, 41, 0);

// V42: control byte (expected=0, len=15)
fn run_v42(s: ints) -> ints =
  let s = reset_state(s) in
  let s = ints_set(s, 2000, 112) in
  let s = ints_set(s, 2001, 97) in
  let s = ints_set(s, 2002, 115) in
  let s = ints_set(s, 2003, 115) in
  let s = ints_set(s, 2004, 119) in
  let s = ints_set(s, 2005, 100) in
  let s = ints_set(s, 2006, 58) in
  let s = ints_set(s, 2007, 32) in
  let s = ints_set(s, 2008, 102) in
  let s = ints_set(s, 2009, 105) in
  let s = ints_set(s, 2010, 108) in
  let s = ints_set(s, 2011, 101) in
  let s = ints_set(s, 2012, 115) in
  let s = ints_set(s, 2013, 1) in
  let s = ints_set(s, 2014, 10) in
  let s = iterate(parse_step, 16, s, 15) in
  rec_vec(s, 42, 0);

// V43: missing space after bracket (expected=0, len=33)
fn run_v43(s: ints) -> ints =
  let s = reset_state(s) in
  let s = ints_set(s, 2000, 112) in
  let s = ints_set(s, 2001, 97) in
  let s = ints_set(s, 2002, 115) in
  let s = ints_set(s, 2003, 115) in
  let s = ints_set(s, 2004, 119) in
  let s = ints_set(s, 2005, 100) in
  let s = ints_set(s, 2006, 58) in
  let s = ints_set(s, 2007, 32) in
  let s = ints_set(s, 2008, 102) in
  let s = ints_set(s, 2009, 105) in
  let s = ints_set(s, 2010, 108) in
  let s = ints_set(s, 2011, 101) in
  let s = ints_set(s, 2012, 115) in
  let s = ints_set(s, 2013, 32) in
  let s = ints_set(s, 2014, 91) in
  let s = ints_set(s, 2015, 78) in
  let s = ints_set(s, 2016, 79) in
  let s = ints_set(s, 2017, 84) in
  let s = ints_set(s, 2018, 70) in
  let s = ints_set(s, 2019, 79) in
  let s = ints_set(s, 2020, 85) in
  let s = ints_set(s, 2021, 78) in
  let s = ints_set(s, 2022, 68) in
  let s = ints_set(s, 2023, 61) in
  let s = ints_set(s, 2024, 114) in
  let s = ints_set(s, 2025, 101) in
  let s = ints_set(s, 2026, 116) in
  let s = ints_set(s, 2027, 117) in
  let s = ints_set(s, 2028, 114) in
  let s = ints_set(s, 2029, 110) in
  let s = ints_set(s, 2030, 93) in
  let s = ints_set(s, 2031, 120) in
  let s = ints_set(s, 2032, 10) in
  let s = iterate(parse_step, 34, s, 33) in
  rec_vec(s, 43, 0);

fn main(s: ints) -> ints =
  let s = ints_set(s, 0, 1314083671) in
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
