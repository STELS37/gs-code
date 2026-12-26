// limits-conf-pam-hdr-pure-gs: Linux PAM /etc/security/limits.conf validator
// Magic: 0x4C494D43 ('LIMC' = 1279872323)
fn g(s: ints, i: int) -> int = ints_get(s, i, 0);
fn gs(s: ints, i: int) -> int = ints_get(s, i, 0);
fn sb(s: ints, i: int, v: int) -> ints = ints_set(s, i, v);
fn ss(s: ints, i: int, v: int) -> ints = ints_set(s, i, v);
fn is_ws(c: int) -> int = (c == 32 ? 1 : (c == 9 ? 1 : 0));
fn is_bad(c: int) -> int = (c < 0 ? 1 : (c >= 127 ? 1 : (c < 32 ? (c == 9 ? 0 : (c == 10 ? 0 : (c == 13 ? 0 : 1))) : 0)));
fn is_dig(c: int) -> int = (c >= 48 ? (c <= 57 ? 1 : 0) : 0);
fn is_lo(c: int) -> int = (c >= 97 ? (c <= 122 ? 1 : 0) : 0);
fn is_id_start(c: int) -> int = (is_lo(c) == 1 ? 1 : (c == 95 ? 1 : 0));
fn is_id_cont(c: int) -> int = (is_id_start(c) == 1 ? 1 : (is_dig(c) == 1 ? 1 : (c == 45 ? 1 : 0)));
fn eq_soft(s: ints, off: int, n: int) -> int = (n == 4 ? ((g(s, off + 0) == 115 ? ((g(s, off + 1) == 111 ? ((g(s, off + 2) == 102 ? ((g(s, off + 3) == 116 ? (1) : 0)) : 0)) : 0)) : 0)) : 0);
fn eq_hard(s: ints, off: int, n: int) -> int = (n == 4 ? ((g(s, off + 0) == 104 ? ((g(s, off + 1) == 97 ? ((g(s, off + 2) == 114 ? ((g(s, off + 3) == 100 ? (1) : 0)) : 0)) : 0)) : 0)) : 0);
fn eq_dash(s: ints, off: int, n: int) -> int = (n == 1 ? ((g(s, off + 0) == 45 ? (1) : 0)) : 0);
fn eq_unlim(s: ints, off: int, n: int) -> int = (n == 9 ? ((g(s, off + 0) == 117 ? ((g(s, off + 1) == 110 ? ((g(s, off + 2) == 108 ? ((g(s, off + 3) == 105 ? ((g(s, off + 4) == 109 ? ((g(s, off + 5) == 105 ? ((g(s, off + 6) == 116 ? ((g(s, off + 7) == 101 ? ((g(s, off + 8) == 100 ? (1) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0);
fn le_i32max(s: ints, off: int) -> int = (g(s, off + 0) < 50 ? 1 : (g(s, off + 0) == 50 ? ((g(s, off + 1) < 49 ? 1 : (g(s, off + 1) == 49 ? ((g(s, off + 2) < 52 ? 1 : (g(s, off + 2) == 52 ? ((g(s, off + 3) < 55 ? 1 : (g(s, off + 3) == 55 ? ((g(s, off + 4) < 52 ? 1 : (g(s, off + 4) == 52 ? ((g(s, off + 5) < 56 ? 1 : (g(s, off + 5) == 56 ? ((g(s, off + 6) < 51 ? 1 : (g(s, off + 6) == 51 ? ((g(s, off + 7) < 54 ? 1 : (g(s, off + 7) == 54 ? ((g(s, off + 8) < 52 ? 1 : (g(s, off + 8) == 52 ? ((g(s, off + 9) < 55 ? 1 : (g(s, off + 9) == 55 ? (1) : 0))) : 0))) : 0))) : 0))) : 0))) : 0))) : 0))) : 0))) : 0))) : 0));
fn eq_it1(s: ints, off: int, n: int) -> int = (n == 4 ? ((g(s, off + 0) == 99 ? ((g(s, off + 1) == 111 ? ((g(s, off + 2) == 114 ? ((g(s, off + 3) == 101 ? (1) : 0)) : 0)) : 0)) : 0)) : 0);
fn eq_it2(s: ints, off: int, n: int) -> int = (n == 4 ? ((g(s, off + 0) == 100 ? ((g(s, off + 1) == 97 ? ((g(s, off + 2) == 116 ? ((g(s, off + 3) == 97 ? (1) : 0)) : 0)) : 0)) : 0)) : 0);
fn eq_it3(s: ints, off: int, n: int) -> int = (n == 5 ? ((g(s, off + 0) == 102 ? ((g(s, off + 1) == 115 ? ((g(s, off + 2) == 105 ? ((g(s, off + 3) == 122 ? ((g(s, off + 4) == 101 ? (1) : 0)) : 0)) : 0)) : 0)) : 0)) : 0);
fn eq_it4(s: ints, off: int, n: int) -> int = (n == 7 ? ((g(s, off + 0) == 109 ? ((g(s, off + 1) == 101 ? ((g(s, off + 2) == 109 ? ((g(s, off + 3) == 108 ? ((g(s, off + 4) == 111 ? ((g(s, off + 5) == 99 ? ((g(s, off + 6) == 107 ? (1) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0);
fn eq_it5(s: ints, off: int, n: int) -> int = (n == 6 ? ((g(s, off + 0) == 110 ? ((g(s, off + 1) == 111 ? ((g(s, off + 2) == 102 ? ((g(s, off + 3) == 105 ? ((g(s, off + 4) == 108 ? ((g(s, off + 5) == 101 ? (1) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0);
fn eq_it6(s: ints, off: int, n: int) -> int = (n == 3 ? ((g(s, off + 0) == 114 ? ((g(s, off + 1) == 115 ? ((g(s, off + 2) == 115 ? (1) : 0)) : 0)) : 0)) : 0);
fn eq_it7(s: ints, off: int, n: int) -> int = (n == 5 ? ((g(s, off + 0) == 115 ? ((g(s, off + 1) == 116 ? ((g(s, off + 2) == 97 ? ((g(s, off + 3) == 99 ? ((g(s, off + 4) == 107 ? (1) : 0)) : 0)) : 0)) : 0)) : 0)) : 0);
fn eq_it8(s: ints, off: int, n: int) -> int = (n == 3 ? ((g(s, off + 0) == 99 ? ((g(s, off + 1) == 112 ? ((g(s, off + 2) == 117 ? (1) : 0)) : 0)) : 0)) : 0);
fn eq_it9(s: ints, off: int, n: int) -> int = (n == 5 ? ((g(s, off + 0) == 110 ? ((g(s, off + 1) == 112 ? ((g(s, off + 2) == 114 ? ((g(s, off + 3) == 111 ? ((g(s, off + 4) == 99 ? (1) : 0)) : 0)) : 0)) : 0)) : 0)) : 0);
fn eq_it10(s: ints, off: int, n: int) -> int = (n == 2 ? ((g(s, off + 0) == 97 ? ((g(s, off + 1) == 115 ? (1) : 0)) : 0)) : 0);
fn eq_it11(s: ints, off: int, n: int) -> int = (n == 9 ? ((g(s, off + 0) == 109 ? ((g(s, off + 1) == 97 ? ((g(s, off + 2) == 120 ? ((g(s, off + 3) == 108 ? ((g(s, off + 4) == 111 ? ((g(s, off + 5) == 103 ? ((g(s, off + 6) == 105 ? ((g(s, off + 7) == 110 ? ((g(s, off + 8) == 115 ? (1) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0);
fn eq_it12(s: ints, off: int, n: int) -> int = (n == 12 ? ((g(s, off + 0) == 109 ? ((g(s, off + 1) == 97 ? ((g(s, off + 2) == 120 ? ((g(s, off + 3) == 115 ? ((g(s, off + 4) == 121 ? ((g(s, off + 5) == 115 ? ((g(s, off + 6) == 108 ? ((g(s, off + 7) == 111 ? ((g(s, off + 8) == 103 ? ((g(s, off + 9) == 105 ? ((g(s, off + 10) == 110 ? ((g(s, off + 11) == 115 ? (1) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0);
fn eq_it13(s: ints, off: int, n: int) -> int = (n == 8 ? ((g(s, off + 0) == 112 ? ((g(s, off + 1) == 114 ? ((g(s, off + 2) == 105 ? ((g(s, off + 3) == 111 ? ((g(s, off + 4) == 114 ? ((g(s, off + 5) == 105 ? ((g(s, off + 6) == 116 ? ((g(s, off + 7) == 121 ? (1) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0);
fn eq_it14(s: ints, off: int, n: int) -> int = (n == 5 ? ((g(s, off + 0) == 108 ? ((g(s, off + 1) == 111 ? ((g(s, off + 2) == 99 ? ((g(s, off + 3) == 107 ? ((g(s, off + 4) == 115 ? (1) : 0)) : 0)) : 0)) : 0)) : 0)) : 0);
fn eq_it15(s: ints, off: int, n: int) -> int = (n == 10 ? ((g(s, off + 0) == 115 ? ((g(s, off + 1) == 105 ? ((g(s, off + 2) == 103 ? ((g(s, off + 3) == 112 ? ((g(s, off + 4) == 101 ? ((g(s, off + 5) == 110 ? ((g(s, off + 6) == 100 ? ((g(s, off + 7) == 105 ? ((g(s, off + 8) == 110 ? ((g(s, off + 9) == 103 ? (1) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0);
fn eq_it16(s: ints, off: int, n: int) -> int = (n == 8 ? ((g(s, off + 0) == 109 ? ((g(s, off + 1) == 115 ? ((g(s, off + 2) == 103 ? ((g(s, off + 3) == 113 ? ((g(s, off + 4) == 117 ? ((g(s, off + 5) == 101 ? ((g(s, off + 6) == 117 ? ((g(s, off + 7) == 101 ? (1) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0);
fn eq_it17(s: ints, off: int, n: int) -> int = (n == 4 ? ((g(s, off + 0) == 110 ? ((g(s, off + 1) == 105 ? ((g(s, off + 2) == 99 ? ((g(s, off + 3) == 101 ? (1) : 0)) : 0)) : 0)) : 0)) : 0);
fn eq_it18(s: ints, off: int, n: int) -> int = (n == 6 ? ((g(s, off + 0) == 114 ? ((g(s, off + 1) == 116 ? ((g(s, off + 2) == 112 ? ((g(s, off + 3) == 114 ? ((g(s, off + 4) == 105 ? ((g(s, off + 5) == 111 ? (1) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0);
fn item_id_a(s: ints, off: int, n: int) -> int = (eq_it1(s, off, n) == 1 ? 1 : (eq_it2(s, off, n) == 1 ? 2 : (eq_it3(s, off, n) == 1 ? 3 : (eq_it4(s, off, n) == 1 ? 4 : (eq_it5(s, off, n) == 1 ? 5 : (eq_it6(s, off, n) == 1 ? 6 : (eq_it7(s, off, n) == 1 ? 7 : (eq_it8(s, off, n) == 1 ? 8 : (eq_it9(s, off, n) == 1 ? 9 : 0)))))))));
fn item_id_b(s: ints, off: int, n: int) -> int = (eq_it10(s, off, n) == 1 ? 10 : (eq_it11(s, off, n) == 1 ? 11 : (eq_it12(s, off, n) == 1 ? 12 : (eq_it13(s, off, n) == 1 ? 13 : (eq_it14(s, off, n) == 1 ? 14 : (eq_it15(s, off, n) == 1 ? 15 : (eq_it16(s, off, n) == 1 ? 16 : (eq_it17(s, off, n) == 1 ? 17 : (eq_it18(s, off, n) == 1 ? 18 : 0)))))))));
fn item_id(s: ints, off: int, n: int) -> int = let a = item_id_a(s, off, n) in (a > 0 ? a : item_id_b(s, off, n));
fn type_ok(s: ints, off: int, n: int) -> int = (eq_soft(s, off, n) == 1 ? 1 : (eq_hard(s, off, n) == 1 ? 1 : eq_dash(s, off, n)));
fn is_nice(s: ints, off: int, n: int) -> int =
  let c0 = g(s, off) in let c1 = g(s, off + 1) in let c2 = g(s, off + 2) in
  (n == 1 ? is_dig(c0) :
  (n == 2 ? (c0 == 49 ? is_dig(c1) : (c0 == 45 ? (c1 >= 49 ? (c1 <= 57 ? 1 : 0) : 0) : 0)) :
  (n == 3 ? (c0 == 45 ? (c1 == 49 ? is_dig(c2) : (c1 == 50 ? (c2 == 48 ? 1 : 0) : 0)) : 0) : 0)));
fn val_ok(s: ints, iid: int, vs: int, ve: int, vbad: int) -> int =
  let off = 1024 + vs in let n = ve - vs in
  (eq_unlim(s, off, n) == 1 ? 1 :
  (iid == 17 ? is_nice(s, off, n) :
  (vbad == 1 ? 0 : (n <= 0 ? 0 : (n <= 9 ? 1 : (n == 10 ? le_i32max(s, off) : 0))))));
fn check_line(s: ints, dom_st: int, ts: int, te: int, is_: int, ie: int, vs: int, ve: int, vbad: int) -> int =
  let dok = (dom_st == 2 ? 1 : (dom_st == 3 ? 1 : 0)) in
  let tok = type_ok(s, 1024 + ts, te - ts) in
  let iid = item_id(s, 1024 + is_, ie - is_) in
  (dok == 0 ? 4 : (tok == 0 ? 5 : (iid == 0 ? 6 : (val_ok(s, iid, vs, ve, vbad) == 0 ? 7 : 0))));
fn next_dom_st(st: int, c: int) -> int =
  (st == 0 ? (c == 42 ? 3 : (c == 64 ? 1 : (is_id_start(c) == 1 ? 2 : 9))) :
  (st == 1 ? (is_id_start(c) == 1 ? 2 : 9) :
  (st == 2 ? (is_id_cont(c) == 1 ? 2 : 9) : 9)));
fn pick_act(m: int, c: int, fidx: int) -> int =
  (m == 0 ? (c == 10 ? 1 : (c == 13 ? 4 : (is_ws(c) == 1 ? 0 : (c == 35 ? 2 : 5)))) :
  (m == 1 ? (c == 10 ? 1 : (c == 13 ? 4 : 0)) :
  (m == 2 ? (c == 10 ? 8 : (c == 13 ? 9 : (is_ws(c) == 1 ? 3 : 6))) :
  (m == 3 ? (c == 10 ? 8 : (c == 13 ? 9 : (is_ws(c) == 1 ? 0 : (fidx >= 3 ? 203 : 7)))) :
  (c == 10 ? 1 : 201)))));
fn commit_a(s: ints, act: int, ne: int, nm: int, nfidx: int, nent: int, ndom: int, nvbad: int) -> ints =
  ss(ss(ss(ss(ss(ss(s, 64, ne), 65, nm), 66, nfidx), 67, nent), 68, ndom), 69, nvbad);
fn commit_b(s: ints, nts: int, nte: int, nis: int, nie: int, nvs: int, nve: int) -> ints =
  ss(ss(ss(ss(ss(ss(s, 70, nts), 71, nte), 72, nis), 73, nie), 74, nvs), 75, nve);
fn step_lc(s: ints, i: int, _p: int) -> ints =
  let err = gs(s, 64) in let m = gs(s, 65) in let fidx = gs(s, 66) in let ent = gs(s, 67) in
  let dom = gs(s, 68) in let vbad = gs(s, 69) in
  let ts = gs(s, 70) in let te = gs(s, 71) in let is_ = gs(s, 72) in let ie = gs(s, 73) in let vs = gs(s, 74) in let ve = gs(s, 75) in
  let c = g(s, 1024 + i) in
  let act = (err != 0 ? 0 : (is_bad(c) == 1 ? 201 : pick_act(m, c, fidx))) in
  let is_eol = (act == 8 ? 1 : (act == 9 ? 1 : 0)) in
  let le = (is_eol == 1 ? (fidx == 3 ? check_line(s, dom, ts, te, is_, ie, vs, ve, vbad) : 3) : 0) in
  let ne = (err != 0 ? err : (act >= 200 ? act - 200 : le)) in
  let nm = (act==1 ? 0 : (act==2 ? 1 : (act==3 ? 3 : (act==4 ? 9 : (act==5 ? 2 : (act==7 ? 2 : (act==8 ? 0 : (act==9 ? 9 : m)))))))) in
  let nfidx = (act == 5 ? 0 : (act == 7 ? fidx + 1 : fidx)) in
  let nent = (is_eol == 1 ? (le == 0 ? ent + 1 : ent) : ent) in
  let ndom = (act == 5 ? next_dom_st(0, c) : (act == 6 ? (fidx == 0 ? next_dom_st(dom, c) : dom) : dom)) in
  let nvbad = (act == 7 ? (nfidx == 3 ? (is_dig(c) == 1 ? 0 : 1) : vbad) : (act == 6 ? (fidx == 3 ? (is_dig(c) == 1 ? vbad : 1) : vbad) : vbad)) in
  let nts = (act == 7 ? (nfidx == 1 ? i : ts) : ts) in
  let nte = (act == 7 ? (nfidx == 1 ? i + 1 : te) : (act == 6 ? (fidx == 1 ? i + 1 : te) : te)) in
  let nis = (act == 7 ? (nfidx == 2 ? i : is_) : is_) in
  let nie = (act == 7 ? (nfidx == 2 ? i + 1 : ie) : (act == 6 ? (fidx == 2 ? i + 1 : ie) : ie)) in
  let nvs = (act == 7 ? (nfidx == 3 ? i : vs) : vs) in
  let nve = (act == 7 ? (nfidx == 3 ? i + 1 : ve) : (act == 6 ? (fidx == 3 ? i + 1 : ve) : ve)) in
  commit_b(commit_a(s, act, ne, nm, nfidx, nent, ndom, nvbad), nts, nte, nis, nie, nvs, nve);
fn init_st(s: ints) -> ints = commit_b(commit_a(s, 0, 0, 0, 0, 0, 0, 0), 0, 0, 0, 0, 0, 0);
fn eval_doc(s: ints, n: int) -> ints =
  let s0 = init_st(s) in
  let s1 = iterate(step_lc, n, s0, 0) in
  let err = gs(s1, 64) in let m = gs(s1, 65) in let fidx = gs(s1, 66) in let ent = gs(s1, 67) in
  let rc = (err != 0 ? err : (m == 9 ? 1 : ((m == 0 ? 1 : (m == 1 ? 1 : 0)) == 1 ? (ent == 0 ? 2 : 0) : (fidx == 3 ? check_line(s1, gs(s1, 68), gs(s1, 70), gs(s1, 71), gs(s1, 72), gs(s1, 73), gs(s1, 74), gs(s1, 75), gs(s1, 69)) : 3)))) in
  ss(s1, 64, rc);
fn rec_vec(s: ints, idx: int, exp: int) -> ints =
  let rc = gs(s, 64) in
  let s1 = ss(s, 5 + idx, rc) in
  let p = gs(s1, 1) in let f = gs(s1, 2) in let t = gs(s1, 3) in
  ss(ss(ss(s1, 1, (rc == exp ? p + 1 : p)), 2, (rc == exp ? f : f + 1)), 3, t + 1);
fn run_v0(s: ints) -> ints =
  let t0 = sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(s, 1024, 42), 1025, 32), 1026, 115), 1027, 111), 1028, 102), 1029, 116), 1030, 32), 1031, 110), 1032, 111), 1033, 102), 1034, 105), 1035, 108), 1036, 101), 1037, 32), 1038, 54), 1039, 53) in
  let t1 = sb(sb(sb(sb(t0, 1040, 53), 1041, 51), 1042, 54), 1043, 10) in
  rec_vec(eval_doc(t1, 20), 0, 0);
fn run_v1(s: ints) -> ints =
  let t0 = sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(s, 1024, 42), 1025, 32), 1026, 104), 1027, 97), 1028, 114), 1029, 100), 1030, 32), 1031, 110), 1032, 111), 1033, 102), 1034, 105), 1035, 108), 1036, 101), 1037, 32), 1038, 54), 1039, 53) in
  let t1 = sb(sb(sb(sb(t0, 1040, 53), 1041, 51), 1042, 54), 1043, 10) in
  rec_vec(eval_doc(t1, 20), 1, 0);
fn run_v2(s: ints) -> ints =
  let t0 = sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(s, 1024, 42), 1025, 32), 1026, 45), 1027, 32), 1028, 110), 1029, 111), 1030, 102), 1031, 105), 1032, 108), 1033, 101), 1034, 32), 1035, 54), 1036, 53), 1037, 53), 1038, 51), 1039, 54) in
  let t1 = sb(t0, 1040, 10) in
  rec_vec(eval_doc(t1, 17), 2, 0);
fn run_v3(s: ints) -> ints =
  let t0 = sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(s, 1024, 114), 1025, 111), 1026, 111), 1027, 116), 1028, 32), 1029, 115), 1030, 111), 1031, 102), 1032, 116), 1033, 32), 1034, 99), 1035, 111), 1036, 114), 1037, 101), 1038, 32), 1039, 117) in
  let t1 = sb(sb(sb(sb(sb(sb(sb(sb(sb(t0, 1040, 110), 1041, 108), 1042, 105), 1043, 109), 1044, 105), 1045, 116), 1046, 101), 1047, 100), 1048, 10) in
  rec_vec(eval_doc(t1, 25), 3, 0);
fn run_v4(s: ints) -> ints =
  let t0 = sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(s, 1024, 64), 1025, 115), 1026, 116), 1027, 97), 1028, 102), 1029, 102), 1030, 32), 1031, 104), 1032, 97), 1033, 114), 1034, 100), 1035, 32), 1036, 110), 1037, 112), 1038, 114), 1039, 111) in
  let t1 = sb(sb(sb(sb(sb(sb(sb(t0, 1040, 99), 1041, 32), 1042, 52), 1043, 48), 1044, 57), 1045, 54), 1046, 10) in
  rec_vec(eval_doc(t1, 23), 4, 0);
fn run_v5(s: ints) -> ints =
  let t0 = sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(s, 1024, 95), 1025, 97), 1026, 112), 1027, 112), 1028, 45), 1029, 49), 1030, 32), 1031, 115), 1032, 111), 1033, 102), 1034, 116), 1035, 32), 1036, 115), 1037, 116), 1038, 97), 1039, 99) in
  let t1 = sb(sb(sb(sb(sb(sb(sb(t0, 1040, 107), 1041, 32), 1042, 56), 1043, 49), 1044, 57), 1045, 50), 1046, 10) in
  rec_vec(eval_doc(t1, 23), 5, 0);
fn run_v6(s: ints) -> ints =
  let t0 = sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(s, 1024, 35), 1025, 32), 1026, 104), 1027, 101), 1028, 97), 1029, 100), 1030, 101), 1031, 114), 1032, 32), 1033, 99), 1034, 111), 1035, 109), 1036, 109), 1037, 101), 1038, 110), 1039, 116) in
  let t1 = sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(t0, 1040, 10), 1041, 10), 1042, 42), 1043, 32), 1044, 115), 1045, 111), 1046, 102), 1047, 116), 1048, 32), 1049, 110), 1050, 111), 1051, 102), 1052, 105), 1053, 108), 1054, 101), 1055, 32) in
  let t2 = sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(t1, 1056, 49), 1057, 48), 1058, 50), 1059, 52), 1060, 10), 1061, 42), 1062, 32), 1063, 104), 1064, 97), 1065, 114), 1066, 100), 1067, 32), 1068, 110), 1069, 111), 1070, 102), 1071, 105) in
  let t3 = sb(sb(sb(sb(sb(sb(sb(sb(t2, 1072, 108), 1073, 101), 1074, 32), 1075, 52), 1076, 48), 1077, 57), 1078, 54), 1079, 10) in
  rec_vec(eval_doc(t3, 56), 6, 0);
fn run_v7(s: ints) -> ints =
  let t0 = sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(s, 1024, 42), 1025, 32), 1026, 115), 1027, 111), 1028, 102), 1029, 116), 1030, 32), 1031, 100), 1032, 97), 1033, 116), 1034, 97), 1035, 32), 1036, 49), 1037, 48), 1038, 52), 1039, 56) in
  let t1 = sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(t0, 1040, 53), 1041, 55), 1042, 54), 1043, 13), 1044, 10), 1045, 42), 1046, 32), 1047, 104), 1048, 97), 1049, 114), 1050, 100), 1051, 32), 1052, 102), 1053, 115), 1054, 105), 1055, 122) in
  let t2 = sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(t1, 1056, 101), 1057, 32), 1058, 50), 1059, 48), 1060, 57), 1061, 55), 1062, 49), 1063, 53), 1064, 50), 1065, 13), 1066, 10) in
  rec_vec(eval_doc(t2, 43), 7, 0);
fn run_v8(s: ints) -> ints =
  let t0 = sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(s, 1024, 32), 1025, 32), 1026, 97), 1027, 112), 1028, 112), 1029, 9), 1030, 115), 1031, 111), 1032, 102), 1033, 116), 1034, 9), 1035, 109), 1036, 101), 1037, 109), 1038, 108), 1039, 111) in
  let t1 = sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(t0, 1040, 99), 1041, 107), 1042, 9), 1043, 117), 1044, 110), 1045, 108), 1046, 105), 1047, 109), 1048, 105), 1049, 116), 1050, 101), 1051, 100), 1052, 32), 1053, 32) in
  rec_vec(eval_doc(t1, 30), 8, 0);
fn run_v9(s: ints) -> ints =
  let t0 = sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(s, 1024, 42), 1025, 32), 1026, 115), 1027, 111), 1028, 102), 1029, 116), 1030, 32), 1031, 114), 1032, 115), 1033, 115), 1034, 32), 1035, 48), 1036, 10) in
  rec_vec(eval_doc(t0, 13), 9, 0);
fn run_v10(s: ints) -> ints =
  let t0 = sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(s, 1024, 42), 1025, 32), 1026, 115), 1027, 111), 1028, 102), 1029, 116), 1030, 32), 1031, 99), 1032, 112), 1033, 117), 1034, 32), 1035, 50), 1036, 49), 1037, 52), 1038, 55), 1039, 52) in
  let t1 = sb(sb(sb(sb(sb(sb(t0, 1040, 56), 1041, 51), 1042, 54), 1043, 52), 1044, 55), 1045, 10) in
  rec_vec(eval_doc(t1, 22), 10, 0);
fn run_v11(s: ints) -> ints =
  let t0 = sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(s, 1024, 42), 1025, 32), 1026, 115), 1027, 111), 1028, 102), 1029, 116), 1030, 32), 1031, 97), 1032, 115), 1033, 32), 1034, 49), 1035, 48), 1036, 48), 1037, 48), 1038, 48), 1039, 48) in
  let t1 = sb(sb(t0, 1040, 48), 1041, 10) in
  rec_vec(eval_doc(t1, 18), 11, 0);
fn run_v12(s: ints) -> ints =
  let t0 = sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(s, 1024, 42), 1025, 32), 1026, 104), 1027, 97), 1028, 114), 1029, 100), 1030, 32), 1031, 109), 1032, 97), 1033, 120), 1034, 108), 1035, 111), 1036, 103), 1037, 105), 1038, 110), 1039, 115) in
  let t1 = sb(sb(sb(sb(t0, 1040, 32), 1041, 49), 1042, 48), 1043, 10) in
  rec_vec(eval_doc(t1, 20), 12, 0);
fn run_v13(s: ints) -> ints =
  let t0 = sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(s, 1024, 42), 1025, 32), 1026, 104), 1027, 97), 1028, 114), 1029, 100), 1030, 32), 1031, 109), 1032, 97), 1033, 120), 1034, 115), 1035, 121), 1036, 115), 1037, 108), 1038, 111), 1039, 103) in
  let t1 = sb(sb(sb(sb(sb(sb(sb(sb(t0, 1040, 105), 1041, 110), 1042, 115), 1043, 32), 1044, 49), 1045, 48), 1046, 48), 1047, 10) in
  rec_vec(eval_doc(t1, 24), 13, 0);
fn run_v14(s: ints) -> ints =
  let t0 = sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(s, 1024, 42), 1025, 32), 1026, 115), 1027, 111), 1028, 102), 1029, 116), 1030, 32), 1031, 112), 1032, 114), 1033, 105), 1034, 111), 1035, 114), 1036, 105), 1037, 116), 1038, 121), 1039, 32) in
  let t1 = sb(sb(t0, 1040, 53), 1041, 10) in
  rec_vec(eval_doc(t1, 18), 14, 0);
fn run_v15(s: ints) -> ints =
  let t0 = sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(s, 1024, 42), 1025, 32), 1026, 115), 1027, 111), 1028, 102), 1029, 116), 1030, 32), 1031, 108), 1032, 111), 1033, 99), 1034, 107), 1035, 115), 1036, 32), 1037, 54), 1038, 52), 1039, 10) in
  rec_vec(eval_doc(t0, 16), 15, 0);
fn run_v16(s: ints) -> ints =
  let t0 = sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(s, 1024, 42), 1025, 32), 1026, 115), 1027, 111), 1028, 102), 1029, 116), 1030, 32), 1031, 115), 1032, 105), 1033, 103), 1034, 112), 1035, 101), 1036, 110), 1037, 100), 1038, 105), 1039, 110) in
  let t1 = sb(sb(sb(sb(sb(sb(t0, 1040, 103), 1041, 32), 1042, 49), 1043, 50), 1044, 56), 1045, 10) in
  rec_vec(eval_doc(t1, 22), 16, 0);
fn run_v17(s: ints) -> ints =
  let t0 = sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(s, 1024, 42), 1025, 32), 1026, 115), 1027, 111), 1028, 102), 1029, 116), 1030, 32), 1031, 109), 1032, 115), 1033, 103), 1034, 113), 1035, 117), 1036, 101), 1037, 117), 1038, 101), 1039, 32) in
  let t1 = sb(sb(sb(sb(sb(sb(sb(t0, 1040, 56), 1041, 49), 1042, 57), 1043, 50), 1044, 48), 1045, 48), 1046, 10) in
  rec_vec(eval_doc(t1, 23), 17, 0);
fn run_v18(s: ints) -> ints =
  let t0 = sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(s, 1024, 42), 1025, 32), 1026, 115), 1027, 111), 1028, 102), 1029, 116), 1030, 32), 1031, 114), 1032, 116), 1033, 112), 1034, 114), 1035, 105), 1036, 111), 1037, 32), 1038, 57), 1039, 57) in
  let t1 = sb(t0, 1040, 10) in
  rec_vec(eval_doc(t1, 17), 18, 0);
fn run_v19(s: ints) -> ints =
  let t0 = sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(s, 1024, 42), 1025, 32), 1026, 115), 1027, 111), 1028, 102), 1029, 116), 1030, 32), 1031, 110), 1032, 105), 1033, 99), 1034, 101), 1035, 32), 1036, 45), 1037, 50), 1038, 48), 1039, 10) in
  rec_vec(eval_doc(t0, 16), 19, 0);
fn run_v20(s: ints) -> ints =
  let t0 = sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(s, 1024, 42), 1025, 32), 1026, 115), 1027, 111), 1028, 102), 1029, 116), 1030, 32), 1031, 110), 1032, 105), 1033, 99), 1034, 101), 1035, 32), 1036, 45), 1037, 49), 1038, 10) in
  rec_vec(eval_doc(t0, 15), 20, 0);
fn run_v21(s: ints) -> ints =
  let t0 = sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(s, 1024, 42), 1025, 32), 1026, 115), 1027, 111), 1028, 102), 1029, 116), 1030, 32), 1031, 110), 1032, 105), 1033, 99), 1034, 101), 1035, 32), 1036, 48), 1037, 10) in
  rec_vec(eval_doc(t0, 14), 21, 0);
fn run_v22(s: ints) -> ints =
  let t0 = sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(s, 1024, 42), 1025, 32), 1026, 115), 1027, 111), 1028, 102), 1029, 116), 1030, 32), 1031, 110), 1032, 105), 1033, 99), 1034, 101), 1035, 32), 1036, 49), 1037, 57), 1038, 10) in
  rec_vec(eval_doc(t0, 15), 22, 0);
fn run_v23(s: ints) -> ints =
  let t0 = sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(s, 1024, 64), 1025, 97), 1026, 117), 1027, 100), 1028, 105), 1029, 111), 1030, 32), 1031, 45), 1032, 32), 1033, 110), 1034, 105), 1035, 99), 1036, 101), 1037, 32), 1038, 117), 1039, 110) in
  let t1 = sb(sb(sb(sb(sb(sb(sb(sb(t0, 1040, 108), 1041, 105), 1042, 109), 1043, 105), 1044, 116), 1045, 101), 1046, 100), 1047, 10) in
  rec_vec(eval_doc(t1, 24), 23, 0);
fn run_v24(s: ints) -> ints =
  let t0 = sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(s, 1024, 42), 1025, 32), 1026, 115), 1027, 111), 1028, 102), 1029, 116), 1030, 32), 1031, 110), 1032, 111), 1033, 102), 1034, 105), 1035, 108), 1036, 101), 1037, 32), 1038, 1), 1039, 10) in
  rec_vec(eval_doc(t0, 16), 24, 1);
fn run_v25(s: ints) -> ints =
  let t0 = sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(s, 1024, 42), 1025, 32), 1026, 115), 1027, 111), 1028, 102), 1029, 116), 1030, 32), 1031, 110), 1032, 111), 1033, 102), 1034, 105), 1035, 108), 1036, 101), 1037, 32), 1038, 49), 1039, 48) in
  let t1 = sb(sb(t0, 1040, 127), 1041, 10) in
  rec_vec(eval_doc(t1, 18), 25, 1);
fn run_v26(s: ints) -> ints =
  let t0 = sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(s, 1024, 35), 1025, 32), 1026, 128), 1027, 10), 1028, 42), 1029, 32), 1030, 115), 1031, 111), 1032, 102), 1033, 116), 1034, 32), 1035, 110), 1036, 111), 1037, 102), 1038, 105), 1039, 108) in
  let t1 = sb(sb(sb(sb(sb(t0, 1040, 101), 1041, 32), 1042, 49), 1043, 48), 1044, 10) in
  rec_vec(eval_doc(t1, 21), 26, 1);
fn run_v27(s: ints) -> ints =
  let t0 = sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(s, 1024, 42), 1025, 32), 1026, 115), 1027, 111), 1028, 102), 1029, 116), 1030, 32), 1031, 110), 1032, 111), 1033, 102), 1034, 105), 1035, 108), 1036, 101), 1037, 32), 1038, 49), 1039, 48) in
  let t1 = sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(t0, 1040, 13), 1041, 42), 1042, 32), 1043, 104), 1044, 97), 1045, 114), 1046, 100), 1047, 32), 1048, 110), 1049, 111), 1050, 102), 1051, 105), 1052, 108), 1053, 101), 1054, 32), 1055, 50) in
  let t2 = sb(sb(t1, 1056, 48), 1057, 10) in
  rec_vec(eval_doc(t2, 34), 27, 1);
fn run_v28(s: ints) -> ints =
  let t0 = sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(s, 1024, 42), 1025, 32), 1026, 115), 1027, 111), 1028, 102), 1029, 116), 1030, 32), 1031, 110), 1032, 111), 1033, 102), 1034, 105), 1035, 108), 1036, 101), 1037, 32), 1038, 49), 1039, 48) in
  let t1 = sb(t0, 1040, 13) in
  rec_vec(eval_doc(t1, 17), 28, 1);
fn run_v29(s: ints) -> ints = rec_vec(eval_doc(s, 0), 29, 2);
fn run_v30(s: ints) -> ints =
  let t0 = sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(s, 1024, 35), 1025, 32), 1026, 111), 1027, 110), 1028, 108), 1029, 121), 1030, 32), 1031, 99), 1032, 111), 1033, 109), 1034, 109), 1035, 101), 1036, 110), 1037, 116), 1038, 115), 1039, 10) in
  let t1 = sb(sb(sb(sb(sb(sb(sb(t0, 1040, 32), 1041, 32), 1042, 32), 1043, 9), 1044, 32), 1045, 32), 1046, 10) in
  rec_vec(eval_doc(t1, 23), 30, 2);
fn run_v31(s: ints) -> ints =
  let t0 = sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(s, 1024, 42), 1025, 32), 1026, 115), 1027, 111), 1028, 102), 1029, 116), 1030, 32), 1031, 110), 1032, 111), 1033, 102), 1034, 105), 1035, 108), 1036, 101), 1037, 10) in
  rec_vec(eval_doc(t0, 14), 31, 3);
fn run_v32(s: ints) -> ints =
  let t0 = sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(s, 1024, 42), 1025, 32), 1026, 115), 1027, 111), 1028, 102), 1029, 116), 1030, 32), 1031, 110), 1032, 111), 1033, 102), 1034, 105), 1035, 108), 1036, 101), 1037, 32), 1038, 49), 1039, 48) in
  let t1 = sb(sb(sb(sb(sb(sb(sb(sb(sb(t0, 1040, 50), 1041, 52), 1042, 32), 1043, 101), 1044, 120), 1045, 116), 1046, 114), 1047, 97), 1048, 10) in
  rec_vec(eval_doc(t1, 25), 32, 3);
fn run_v33(s: ints) -> ints =
  let t0 = sb(sb(sb(sb(sb(sb(sb(s, 1024, 42), 1025, 32), 1026, 115), 1027, 111), 1028, 102), 1029, 116), 1030, 10) in
  rec_vec(eval_doc(t0, 7), 33, 3);
fn run_v34(s: ints) -> ints =
  let t0 = sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(s, 1024, 64), 1025, 32), 1026, 115), 1027, 111), 1028, 102), 1029, 116), 1030, 32), 1031, 110), 1032, 111), 1033, 102), 1034, 105), 1035, 108), 1036, 101), 1037, 32), 1038, 49), 1039, 48) in
  let t1 = sb(sb(sb(t0, 1040, 50), 1041, 52), 1042, 10) in
  rec_vec(eval_doc(t1, 19), 34, 4);
fn run_v35(s: ints) -> ints =
  let t0 = sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(s, 1024, 49), 1025, 50), 1026, 51), 1027, 117), 1028, 115), 1029, 101), 1030, 114), 1031, 32), 1032, 115), 1033, 111), 1034, 102), 1035, 116), 1036, 32), 1037, 110), 1038, 111), 1039, 102) in
  let t1 = sb(sb(sb(sb(sb(sb(sb(sb(sb(t0, 1040, 105), 1041, 108), 1042, 101), 1043, 32), 1044, 49), 1045, 48), 1046, 50), 1047, 52), 1048, 10) in
  rec_vec(eval_doc(t1, 25), 35, 4);
fn run_v36(s: ints) -> ints =
  let t0 = sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(s, 1024, 42), 1025, 97), 1026, 32), 1027, 115), 1028, 111), 1029, 102), 1030, 116), 1031, 32), 1032, 110), 1033, 111), 1034, 102), 1035, 105), 1036, 108), 1037, 101), 1038, 32), 1039, 49) in
  let t1 = sb(sb(sb(sb(t0, 1040, 48), 1041, 50), 1042, 52), 1043, 10) in
  rec_vec(eval_doc(t1, 20), 36, 4);
fn run_v37(s: ints) -> ints =
  let t0 = sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(s, 1024, 82), 1025, 111), 1026, 111), 1027, 116), 1028, 32), 1029, 115), 1030, 111), 1031, 102), 1032, 116), 1033, 32), 1034, 110), 1035, 111), 1036, 102), 1037, 105), 1038, 108), 1039, 101) in
  let t1 = sb(sb(sb(sb(sb(sb(t0, 1040, 32), 1041, 49), 1042, 48), 1043, 50), 1044, 52), 1045, 10) in
  rec_vec(eval_doc(t1, 22), 37, 4);
fn run_v38(s: ints) -> ints =
  let t0 = sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(s, 1024, 42), 1025, 32), 1026, 109), 1027, 101), 1028, 100), 1029, 105), 1030, 117), 1031, 109), 1032, 32), 1033, 110), 1034, 111), 1035, 102), 1036, 105), 1037, 108), 1038, 101), 1039, 32) in
  let t1 = sb(sb(sb(sb(sb(t0, 1040, 49), 1041, 48), 1042, 50), 1043, 52), 1044, 10) in
  rec_vec(eval_doc(t1, 21), 38, 5);
fn run_v39(s: ints) -> ints =
  let t0 = sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(s, 1024, 42), 1025, 32), 1026, 115), 1027, 111), 1028, 102), 1029, 116), 1030, 32), 1031, 111), 1032, 112), 1033, 101), 1034, 110), 1035, 102), 1036, 105), 1037, 108), 1038, 101), 1039, 115) in
  let t1 = sb(sb(sb(sb(sb(sb(t0, 1040, 32), 1041, 49), 1042, 48), 1043, 50), 1044, 52), 1045, 10) in
  rec_vec(eval_doc(t1, 22), 39, 6);
fn run_v40(s: ints) -> ints =
  let t0 = sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(s, 1024, 42), 1025, 32), 1026, 115), 1027, 111), 1028, 102), 1029, 116), 1030, 32), 1031, 110), 1032, 111), 1033, 102), 1034, 105), 1035, 108), 1036, 101), 1037, 32), 1038, 45), 1039, 49) in
  let t1 = sb(t0, 1040, 10) in
  rec_vec(eval_doc(t1, 17), 40, 7);
fn run_v41(s: ints) -> ints =
  let t0 = sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(s, 1024, 42), 1025, 32), 1026, 115), 1027, 111), 1028, 102), 1029, 116), 1030, 32), 1031, 110), 1032, 111), 1033, 102), 1034, 105), 1035, 108), 1036, 101), 1037, 32), 1038, 97), 1039, 98) in
  let t1 = sb(sb(t0, 1040, 99), 1041, 10) in
  rec_vec(eval_doc(t1, 18), 41, 7);
fn run_v42(s: ints) -> ints =
  let t0 = sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(s, 1024, 42), 1025, 32), 1026, 115), 1027, 111), 1028, 102), 1029, 116), 1030, 32), 1031, 110), 1032, 111), 1033, 102), 1034, 105), 1035, 108), 1036, 101), 1037, 32), 1038, 50), 1039, 49) in
  let t1 = sb(sb(sb(sb(sb(sb(sb(sb(sb(t0, 1040, 52), 1041, 55), 1042, 52), 1043, 56), 1044, 51), 1045, 54), 1046, 52), 1047, 56), 1048, 10) in
  rec_vec(eval_doc(t1, 25), 42, 7);
fn run_v43(s: ints) -> ints =
  let t0 = sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(s, 1024, 42), 1025, 32), 1026, 115), 1027, 111), 1028, 102), 1029, 116), 1030, 32), 1031, 110), 1032, 105), 1033, 99), 1034, 101), 1035, 32), 1036, 45), 1037, 50), 1038, 49), 1039, 10) in
  rec_vec(eval_doc(t0, 16), 43, 7);
fn run_v44(s: ints) -> ints =
  let t0 = sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(s, 1024, 42), 1025, 32), 1026, 115), 1027, 111), 1028, 102), 1029, 116), 1030, 32), 1031, 110), 1032, 105), 1033, 99), 1034, 101), 1035, 32), 1036, 50), 1037, 48), 1038, 10) in
  rec_vec(eval_doc(t0, 15), 44, 7);
fn run_v45(s: ints) -> ints =
  let t0 = sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(s, 1024, 42), 1025, 32), 1026, 115), 1027, 111), 1028, 102), 1029, 116), 1030, 32), 1031, 110), 1032, 111), 1033, 102), 1034, 105), 1035, 108), 1036, 101), 1037, 32), 1038, 49), 1039, 50) in
  let t1 = sb(sb(sb(sb(sb(sb(sb(sb(sb(sb(t0, 1040, 51), 1041, 52), 1042, 53), 1043, 54), 1044, 55), 1045, 56), 1046, 57), 1047, 48), 1048, 49), 1049, 10) in
  rec_vec(eval_doc(t1, 26), 45, 7);
fn batch_0(s: ints) -> ints = run_v7(run_v6(run_v5(run_v4(run_v3(run_v2(run_v1(run_v0(s))))))));
fn batch_8(s: ints) -> ints = run_v15(run_v14(run_v13(run_v12(run_v11(run_v10(run_v9(run_v8(s))))))));
fn batch_16(s: ints) -> ints = run_v23(run_v22(run_v21(run_v20(run_v19(run_v18(run_v17(run_v16(s))))))));
fn batch_24(s: ints) -> ints = run_v31(run_v30(run_v29(run_v28(run_v27(run_v26(run_v25(run_v24(s))))))));
fn batch_32(s: ints) -> ints = run_v39(run_v38(run_v37(run_v36(run_v35(run_v34(run_v33(run_v32(s))))))));
fn batch_40(s: ints) -> ints = run_v45(run_v44(run_v43(run_v42(run_v41(run_v40(s))))));
fn main(b: ints) -> ints =
  let s0 = ss(ss(ss(ss(ss(b, 0, 1279872323), 1, 0), 2, 0), 3, 0), 4, 0) in
  let q0 = batch_0(s0) in
  let q1 = batch_8(q0) in
  let q2 = batch_16(q1) in
  let q3 = batch_24(q2) in
  let q4 = batch_32(q3) in
  let q5 = batch_40(q4) in
  let ok = (gs(q5, 2) == 0 ? (gs(q5, 1) == 46 ? 1 : 0) : 0) in
  ss(q5, 4, ok);
