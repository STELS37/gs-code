fn g(s: ints, i: int) -> int = ints_get(s, i, 0);
fn ss(s: ints, i: int, v: int) -> ints = ints_set(s, i, v);

fn k_host(s: ints, ln: int) -> int = (ln == 8 ? (g(s, 100) == 72 ? (g(s, 101) == 111 ? (g(s, 102) == 115 ? (g(s, 103) == 116 ? (g(s, 104) == 110 ? (g(s, 105) == 97 ? (g(s, 106) == 109 ? (g(s, 107) == 101 ? 1 : 0) : 0) : 0) : 0) : 0) : 0) : 0) : 0) : 0);
fn k_fqdn(s: ints, ln: int) -> int = (ln == 10 ? (g(s, 100) == 70 ? (g(s, 101) == 81 ? (g(s, 102) == 68 ? (g(s, 103) == 78 ? (g(s, 104) == 76 ? (g(s, 105) == 111 ? (g(s, 106) == 111 ? (g(s, 107) == 107 ? (g(s, 108) == 117 ? (g(s, 109) == 112 ? 1 : 0) : 0) : 0) : 0) : 0) : 0) : 0) : 0) : 0) : 0) : 0);
fn k_base(s: ints, ln: int) -> int = (ln == 7 ? (g(s, 100) == 66 ? (g(s, 101) == 97 ? (g(s, 102) == 115 ? (g(s, 103) == 101 ? (g(s, 104) == 68 ? (g(s, 105) == 105 ? (g(s, 106) == 114 ? 1 : 0) : 0) : 0) : 0) : 0) : 0) : 0) : 0);
fn k_pid(s: ints, ln: int) -> int = (ln == 7 ? (g(s, 100) == 80 ? (g(s, 101) == 73 ? (g(s, 102) == 68 ? (g(s, 103) == 70 ? (g(s, 104) == 105 ? (g(s, 105) == 108 ? (g(s, 106) == 101 ? 1 : 0) : 0) : 0) : 0) : 0) : 0) : 0) : 0);
fn k_pdir(s: ints, ln: int) -> int = (ln == 9 ? (g(s, 100) == 80 ? (g(s, 101) == 108 ? (g(s, 102) == 117 ? (g(s, 103) == 103 ? (g(s, 104) == 105 ? (g(s, 105) == 110 ? (g(s, 106) == 68 ? (g(s, 107) == 105 ? (g(s, 108) == 114 ? 1 : 0) : 0) : 0) : 0) : 0) : 0) : 0) : 0) : 0) : 0);
fn k_tdb(s: ints, ln: int) -> int = (ln == 7 ? (g(s, 100) == 84 ? (g(s, 101) == 121 ? (g(s, 102) == 112 ? (g(s, 103) == 101 ? (g(s, 104) == 115 ? (g(s, 105) == 68 ? (g(s, 106) == 66 ? 1 : 0) : 0) : 0) : 0) : 0) : 0) : 0) : 0);
fn k_intv(s: ints, ln: int) -> int = (ln == 8 ? (g(s, 100) == 73 ? (g(s, 101) == 110 ? (g(s, 102) == 116 ? (g(s, 103) == 101 ? (g(s, 104) == 114 ? (g(s, 105) == 118 ? (g(s, 106) == 97 ? (g(s, 107) == 108 ? 1 : 0) : 0) : 0) : 0) : 0) : 0) : 0) : 0) : 0);
fn k_tout(s: ints, ln: int) -> int = (ln == 7 ? (g(s, 100) == 84 ? (g(s, 101) == 105 ? (g(s, 102) == 109 ? (g(s, 103) == 101 ? (g(s, 104) == 111 ? (g(s, 105) == 117 ? (g(s, 106) == 116 ? 1 : 0) : 0) : 0) : 0) : 0) : 0) : 0) : 0);
fn k_rthr(s: ints, ln: int) -> int = (ln == 11 ? (g(s, 100) == 82 ? (g(s, 101) == 101 ? (g(s, 102) == 97 ? (g(s, 103) == 100 ? (g(s, 104) == 84 ? (g(s, 105) == 104 ? (g(s, 106) == 114 ? (g(s, 107) == 101 ? (g(s, 108) == 97 ? (g(s, 109) == 100 ? (g(s, 110) == 115 ? 1 : 0) : 0) : 0) : 0) : 0) : 0) : 0) : 0) : 0) : 0) : 0) : 0);
fn k_wthr(s: ints, ln: int) -> int = (ln == 12 ? (g(s, 100) == 87 ? (g(s, 101) == 114 ? (g(s, 102) == 105 ? (g(s, 103) == 116 ? (g(s, 104) == 101 ? (g(s, 105) == 84 ? (g(s, 106) == 104 ? (g(s, 107) == 114 ? (g(s, 108) == 101 ? (g(s, 109) == 97 ? (g(s, 110) == 100 ? (g(s, 111) == 115 ? 1 : 0) : 0) : 0) : 0) : 0) : 0) : 0) : 0) : 0) : 0) : 0) : 0) : 0);
fn k_wqhi(s: ints, ln: int) -> int = (ln == 19 ? (g(s, 100) == 87 ? (g(s, 101) == 114 ? (g(s, 102) == 105 ? (g(s, 103) == 116 ? (g(s, 104) == 101 ? (g(s, 105) == 81 ? (g(s, 106) == 117 ? (g(s, 107) == 101 ? (g(s, 108) == 117 ? (g(s, 109) == 101 ? (g(s, 110) == 76 ? (g(s, 111) == 105 ? (g(s, 112) == 109 ? (g(s, 113) == 105 ? (g(s, 114) == 116 ? (g(s, 115) == 72 ? (g(s, 116) == 105 ? (g(s, 117) == 103 ? (g(s, 118) == 104 ? 1 : 0) : 0) : 0) : 0) : 0) : 0) : 0) : 0) : 0) : 0) : 0) : 0) : 0) : 0) : 0) : 0) : 0) : 0) : 0) : 0);
fn k_wqlo(s: ints, ln: int) -> int = (ln == 18 ? (g(s, 100) == 87 ? (g(s, 101) == 114 ? (g(s, 102) == 105 ? (g(s, 103) == 116 ? (g(s, 104) == 101 ? (g(s, 105) == 81 ? (g(s, 106) == 117 ? (g(s, 107) == 101 ? (g(s, 108) == 117 ? (g(s, 109) == 101 ? (g(s, 110) == 76 ? (g(s, 111) == 105 ? (g(s, 112) == 109 ? (g(s, 113) == 105 ? (g(s, 114) == 116 ? (g(s, 115) == 76 ? (g(s, 116) == 111 ? (g(s, 117) == 119 ? 1 : 0) : 0) : 0) : 0) : 0) : 0) : 0) : 0) : 0) : 0) : 0) : 0) : 0) : 0) : 0) : 0) : 0) : 0) : 0);
fn k_cis(s: ints, ln: int) -> int = (ln == 20 ? (g(s, 100) == 67 ? (g(s, 101) == 111 ? (g(s, 102) == 108 ? (g(s, 103) == 108 ? (g(s, 104) == 101 ? (g(s, 105) == 99 ? (g(s, 106) == 116 ? (g(s, 107) == 73 ? (g(s, 108) == 110 ? (g(s, 109) == 116 ? (g(s, 110) == 101 ? (g(s, 111) == 114 ? (g(s, 112) == 110 ? (g(s, 113) == 97 ? (g(s, 114) == 108 ? (g(s, 115) == 83 ? (g(s, 116) == 116 ? (g(s, 117) == 97 ? (g(s, 118) == 116 ? (g(s, 119) == 115 ? 1 : 0) : 0) : 0) : 0) : 0) : 0) : 0) : 0) : 0) : 0) : 0) : 0) : 0) : 0) : 0) : 0) : 0) : 0) : 0) : 0) : 0);
fn k_alp(s: ints, ln: int) -> int = (ln == 14 ? (g(s, 100) == 65 ? (g(s, 101) == 117 ? (g(s, 102) == 116 ? (g(s, 103) == 111 ? (g(s, 104) == 76 ? (g(s, 105) == 111 ? (g(s, 106) == 97 ? (g(s, 107) == 100 ? (g(s, 108) == 80 ? (g(s, 109) == 108 ? (g(s, 110) == 117 ? (g(s, 111) == 103 ? (g(s, 112) == 105 ? (g(s, 113) == 110 ? 1 : 0) : 0) : 0) : 0) : 0) : 0) : 0) : 0) : 0) : 0) : 0) : 0) : 0) : 0) : 0);
fn k_load(s: ints, ln: int) -> int = (ln == 10 ? (g(s, 100) == 76 ? (g(s, 101) == 111 ? (g(s, 102) == 97 ? (g(s, 103) == 100 ? (g(s, 104) == 80 ? (g(s, 105) == 108 ? (g(s, 106) == 117 ? (g(s, 107) == 103 ? (g(s, 108) == 105 ? (g(s, 109) == 110 ? 1 : 0) : 0) : 0) : 0) : 0) : 0) : 0) : 0) : 0) : 0) : 0);

fn b_true(s: ints, ln: int) -> int = (ln == 4 ? (g(s, 200) == 116 ? (g(s, 201) == 114 ? (g(s, 202) == 117 ? (g(s, 203) == 101 ? 1 : 0) : 0) : 0) : 0) : 0);
fn b_false(s: ints, ln: int) -> int = (ln == 5 ? (g(s, 200) == 102 ? (g(s, 201) == 97 ? (g(s, 202) == 108 ? (g(s, 203) == 115 ? (g(s, 204) == 101 ? 1 : 0) : 0) : 0) : 0) : 0) : 0);
fn bool_ok(s: ints, ln: int) -> int = b_true(s, ln) == 1 ? 1 : b_false(s, ln) == 1 ? 1 : 0;

fn is_digit(c: int) -> int = c >= 48 ? (c <= 57 ? 1 : 0) : 0;
fn is_plug_ch(c: int) -> int =
  c >= 65 ? (c <= 90 ? 1 : (c >= 97 ? (c <= 122 ? 1 : 0) : (c == 95 ? 1 : 0))) :
  (c >= 48 ? (c <= 57 ? 1 : 0) : (c == 45 ? 1 : (c == 46 ? 1 : 0)));
fn is_print(c: int) -> int = c >= 32 ? (c <= 126 ? 1 : 0) : 0;
fn is_ws(c: int) -> int = c == 32 ? 1 : (c == 9 ? 1 : 0);
fn is_bad_ctrl(c: int) -> int = c == 9 ? 0 : (c == 10 ? 0 : (c == 13 ? 0 : (c < 32 ? 1 : (c >= 127 ? 1 : 0))));

fn init_parser(s: ints) -> ints =
  ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(s,
    64, 0), 65, 0), 66, 0), 67, 0), 68, 0),
    70, 0), 71, 0), 72, 0), 73, 0), 74, 0), 75, 0), 76, 0),
    77, 0), 78, 0), 79, 0), 80, 0), 81, 0), 82, 0), 83, 0);
fn init_parser2(s: ints) -> ints =
  ss(ss(ss(ss(ss(ss(init_parser(s), 84, 0), 85, 1), 86, 0), 87, 1), 88, 1), 89, 0);

fn reset_line(s: ints) -> ints =
  ss(ss(ss(ss(ss(ss(ss(ss(s, 66, 0), 67, 0), 68, 0), 84, 0), 85, 1), 86, 0), 87, 1), 88, 1);
fn set_err(s: ints) -> ints = ss(s, 64, 1);

fn is_group_a(s: ints, kl: int) -> int =
  k_host(s, kl) == 1 ? 1 : k_fqdn(s, kl) == 1 ? 1 : k_base(s, kl) == 1 ? 1 : k_pid(s, kl) == 1 ? 1 : k_pdir(s, kl) == 1 ? 1 : k_tdb(s, kl) == 1 ? 1 : k_intv(s, kl) == 1 ? 1 : 0;

fn finish_kv_a(s: ints, kl: int, vl: int) -> ints =
  let k0 = k_host(s, kl) in let k1 = k_fqdn(s, kl) in let k2 = k_base(s, kl) in let k3 = k_pid(s, kl) in let k4 = k_pdir(s, kl) in let k5 = k_tdb(s, kl) in let k6 = k_intv(s, kl) in
  let s0 = g(s, 70) in let s1 = g(s, 71) in let s2 = g(s, 72) in let s3 = g(s, 73) in let s4 = g(s, 74) in let s5 = g(s, 75) in let s6 = g(s, 76) in
  let dok = g(s, 85) in let ovf = g(s, 86) in let pok = g(s, 87) in
  let num_ok = (dok == 1 ? (ovf == 0 ? 1 : 0) : 0) in
  let bo = bool_ok(s, vl) in
  k0 == 1 ? (s0 == 1 ? set_err(s) : (pok == 1 ? ss(ss(s, 70, 1), 65, 1) : set_err(s))) :
  (k1 == 1 ? (s1 == 1 ? set_err(s) : (bo == 1 ? ss(ss(s, 71, 1), 65, 1) : set_err(s))) :
  (k2 == 1 ? (s2 == 1 ? set_err(s) : (pok == 1 ? ss(ss(s, 72, 1), 65, 1) : set_err(s))) :
  (k3 == 1 ? (s3 == 1 ? set_err(s) : (pok == 1 ? ss(ss(s, 73, 1), 65, 1) : set_err(s))) :
  (k4 == 1 ? (s4 == 1 ? set_err(s) : (pok == 1 ? ss(ss(s, 74, 1), 65, 1) : set_err(s))) :
  (k5 == 1 ? (s5 == 1 ? set_err(s) : (pok == 1 ? ss(ss(s, 75, 1), 65, 1) : set_err(s))) :
  (k6 == 1 ? (s6 == 1 ? set_err(s) : (num_ok == 1 ? ss(ss(s, 76, 1), 65, 1) : set_err(s))) : set_err(s)))))));

fn finish_kv_b(s: ints, kl: int, vl: int) -> ints =
  let k7 = k_tout(s, kl) in let k8 = k_rthr(s, kl) in let k9 = k_wthr(s, kl) in let k10 = k_wqhi(s, kl) in let k11 = k_wqlo(s, kl) in let k12 = k_cis(s, kl) in let k13 = k_alp(s, kl) in let k14 = k_load(s, kl) in
  let s7 = g(s, 77) in let s8 = g(s, 78) in let s9 = g(s, 79) in let s10 = g(s, 80) in let s11 = g(s, 81) in let s12 = g(s, 82) in let s13 = g(s, 83) in
  let dok = g(s, 85) in let ovf = g(s, 86) in let plok = g(s, 88) in
  let num_ok = (dok == 1 ? (ovf == 0 ? 1 : 0) : 0) in
  let bo = bool_ok(s, vl) in
  k7 == 1 ? (s7 == 1 ? set_err(s) : (num_ok == 1 ? ss(ss(s, 77, 1), 65, 1) : set_err(s))) :
  (k8 == 1 ? (s8 == 1 ? set_err(s) : (num_ok == 1 ? ss(ss(s, 78, 1), 65, 1) : set_err(s))) :
  (k9 == 1 ? (s9 == 1 ? set_err(s) : (num_ok == 1 ? ss(ss(s, 79, 1), 65, 1) : set_err(s))) :
  (k10 == 1 ? (s10 == 1 ? set_err(s) : (num_ok == 1 ? ss(ss(s, 80, 1), 65, 1) : set_err(s))) :
  (k11 == 1 ? (s11 == 1 ? set_err(s) : (num_ok == 1 ? ss(ss(s, 81, 1), 65, 1) : set_err(s))) :
  (k12 == 1 ? (s12 == 1 ? set_err(s) : (bo == 1 ? ss(ss(s, 82, 1), 65, 1) : set_err(s))) :
  (k13 == 1 ? (s13 == 1 ? set_err(s) : (bo == 1 ? ss(ss(s, 83, 1), 65, 1) : set_err(s))) :
  (k14 == 1 ? (plok == 1 ? ss(s, 65, 1) : set_err(s)) : set_err(s))))))));

fn finish_kv(s: ints) -> ints =
  let kl = g(s, 67) in let vl = g(s, 68) in let ga = is_group_a(s, kl) in
  vl == 0 ? set_err(s) : (ga == 1 ? finish_kv_a(s, kl, vl) : finish_kv_b(s, kl, vl));

fn finish_line(s: ints) -> ints =
  let m = g(s, 66) in
  m == 0 ? reset_line(s) : (m == 1 ? reset_line(s) : (m == 4 ? reset_line(finish_kv(s)) : reset_line(set_err(s))));

fn push_key(s: ints, c: int) -> ints =
  let kl = g(s, 67) in
  kl >= 64 ? set_err(s) : ss(ss(s, 100 + kl, c), 67, kl + 1);

fn push_val(s: ints, c: int) -> ints =
  let vl = g(s, 68) in let vnum = g(s, 84) in let dok = g(s, 85) in let ovf = g(s, 86) in let pok = g(s, 87) in let plok = g(s, 88) in
  let dig = is_digit(c) in let d = c - 48 in
  let will_ovf = (dig == 1 ? (vnum > 214748364 ? 1 : (vnum == 214748364 ? (d > 7 ? 1 : 0) : 0)) : 0) in
  let new_ovf = (ovf == 1 ? 1 : will_ovf) in
  let new_num = (dok == 1 ? (dig == 1 ? (new_ovf == 0 ? (vnum * 10 + d) : vnum) : vnum) : vnum) in
  let new_dok = (dok == 1 ? dig : 0) in
  let new_pok = (pok == 1 ? is_print(c) : 0) in
  let new_plok = (plok == 1 ? is_plug_ch(c) : 0) in
  vl >= 128 ? set_err(s) :
  ss(ss(ss(ss(ss(ss(ss(s, 200 + vl, c), 68, vl + 1), 84, new_num), 85, new_dok), 86, new_ovf), 87, new_pok), 88, new_plok);

fn handle_byte_ok(s: ints, c: int) -> ints =
  let m = g(s, 66) in
  m == 5 ? (c == 10 ? reset_line(s) : set_err(s)) :
  (c == 13 ? ss(finish_line(s), 66, 5) :
  (c == 10 ? finish_line(s) :
  (m == 1 ? s :
  (m == 0 ? (is_ws(c) == 1 ? s : (c == 35 ? ss(s, 66, 1) : push_key(ss(s, 66, 2), c))) :
  (m == 2 ? (is_ws(c) == 1 ? ss(s, 66, 3) : push_key(s, c)) :
  (m == 3 ? (is_ws(c) == 1 ? s : push_val(ss(s, 66, 4), c)) :
  (m == 4 ? push_val(s, c) : set_err(s))))))));

fn step_byte(s: ints, i: int, _p: int) -> ints =
  let err = g(s, 64) in let c = g(s, 1000 + i) in
  err == 1 ? s : (is_bad_ctrl(c) == 1 ? set_err(s) : handle_byte_ok(s, c));

fn finish_doc(s: ints) -> ints =
  let m0 = g(s, 66) in
  let s1 = (m0 == 5 ? set_err(s) : finish_line(s)) in
  let err = g(s1, 64) in let any = g(s1, 65) in
  let ok = (err == 0 ? (any == 1 ? 1 : 0) : 0) in
  ss(s1, 89, ok);

fn tally(s: ints, idx: int, exp: int) -> ints =
  let v = g(s, 89) in let p = (v == exp ? 1 : 0) in ss(s, 16 + idx, p);

fn load_v0(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 72), 1001, 111), 1002, 115), 1003, 116), 1004, 110), 1005, 97), 1006, 109), 1007, 101), 1008, 32), 1009, 34), 1010, 119), 1011, 101), 1012, 98), 1013, 48), 1014, 49), 1015, 46), 1016, 101), 1017, 120), 1018, 97), 1019, 109), 1020, 112), 1021, 108), 1022, 101), 1023, 46), 1024, 99), 1025, 111), 1026, 109), 1027, 34), 1028, 10);
fn run_v0(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 29, init_parser2(load_v0(s)), 0)), 0, 1);
fn load_v1(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 72), 1001, 111), 1002, 115), 1003, 116), 1004, 110), 1005, 97), 1006, 109), 1007, 101), 1008, 32), 1009, 119), 1010, 101), 1011, 98), 1012, 48), 1013, 49), 1014, 10);
fn run_v1(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 15, init_parser2(load_v1(s)), 0)), 1, 1);
fn load_v2(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 70), 1001, 81), 1002, 68), 1003, 78), 1004, 76), 1005, 111), 1006, 111), 1007, 107), 1008, 117), 1009, 112), 1010, 32), 1011, 116), 1012, 114), 1013, 117), 1014, 101), 1015, 10);
fn run_v2(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 16, init_parser2(load_v2(s)), 0)), 2, 1);
fn load_v3(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 70), 1001, 81), 1002, 68), 1003, 78), 1004, 76), 1005, 111), 1006, 111), 1007, 107), 1008, 117), 1009, 112), 1010, 32), 1011, 102), 1012, 97), 1013, 108), 1014, 115), 1015, 101), 1016, 10);
fn run_v3(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 17, init_parser2(load_v3(s)), 0)), 3, 1);
fn load_v4(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 66), 1001, 97), 1002, 115), 1003, 101), 1004, 68), 1005, 105), 1006, 114), 1007, 32), 1008, 34), 1009, 47), 1010, 118), 1011, 97), 1012, 114), 1013, 47), 1014, 108), 1015, 105), 1016, 98), 1017, 47), 1018, 99), 1019, 111), 1020, 108), 1021, 108), 1022, 101), 1023, 99), 1024, 116), 1025, 100), 1026, 34), 1027, 10);
fn run_v4(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 28, init_parser2(load_v4(s)), 0)), 4, 1);
fn load_v5(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 80), 1001, 73), 1002, 68), 1003, 70), 1004, 105), 1005, 108), 1006, 101), 1007, 32), 1008, 34), 1009, 47), 1010, 114), 1011, 117), 1012, 110), 1013, 47), 1014, 99), 1015, 111), 1016, 108), 1017, 108), 1018, 101), 1019, 99), 1020, 116), 1021, 100), 1022, 46), 1023, 112), 1024, 105), 1025, 100), 1026, 34), 1027, 10);
fn run_v5(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 28, init_parser2(load_v5(s)), 0)), 5, 1);
fn load_v6(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 80), 1001, 108), 1002, 117), 1003, 103), 1004, 105), 1005, 110), 1006, 68), 1007, 105), 1008, 114), 1009, 32), 1010, 34), 1011, 47), 1012, 117), 1013, 115), 1014, 114), 1015, 47), 1016, 108), 1017, 105), 1018, 98), 1019, 47), 1020, 99), 1021, 111), 1022, 108), 1023, 108), 1024, 101), 1025, 99), 1026, 116), 1027, 100), 1028, 34), 1029, 10);
fn run_v6(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 30, init_parser2(load_v6(s)), 0)), 6, 1);
fn load_v7(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 84), 1001, 121), 1002, 112), 1003, 101), 1004, 115), 1005, 68), 1006, 66), 1007, 32), 1008, 34), 1009, 47), 1010, 117), 1011, 115), 1012, 114), 1013, 47), 1014, 115), 1015, 104), 1016, 97), 1017, 114), 1018, 101), 1019, 47), 1020, 99), 1021, 111), 1022, 108), 1023, 108), 1024, 101), 1025, 99), 1026, 116), 1027, 100), 1028, 47), 1029, 116), 1030, 121), 1031, 112), 1032, 101), 1033, 115), 1034, 46), 1035, 100), 1036, 98), 1037, 34), 1038, 10);
fn run_v7(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 39, init_parser2(load_v7(s)), 0)), 7, 1);
fn load_v8(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 73), 1001, 110), 1002, 116), 1003, 101), 1004, 114), 1005, 118), 1006, 97), 1007, 108), 1008, 32), 1009, 49), 1010, 48), 1011, 10);
fn run_v8(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 12, init_parser2(load_v8(s)), 0)), 8, 1);
fn load_v9(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 84), 1001, 105), 1002, 109), 1003, 101), 1004, 111), 1005, 117), 1006, 116), 1007, 32), 1008, 50), 1009, 10);
fn run_v9(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 10, init_parser2(load_v9(s)), 0)), 9, 1);
fn load_v10(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 82), 1001, 101), 1002, 97), 1003, 100), 1004, 84), 1005, 104), 1006, 114), 1007, 101), 1008, 97), 1009, 100), 1010, 115), 1011, 32), 1012, 53), 1013, 10);
fn run_v10(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 14, init_parser2(load_v10(s)), 0)), 10, 1);
fn load_v11(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 87), 1001, 114), 1002, 105), 1003, 116), 1004, 101), 1005, 84), 1006, 104), 1007, 114), 1008, 101), 1009, 97), 1010, 100), 1011, 115), 1012, 32), 1013, 53), 1014, 10);
fn run_v11(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 15, init_parser2(load_v11(s)), 0)), 11, 1);
fn load_v12(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 87), 1001, 114), 1002, 105), 1003, 116), 1004, 101), 1005, 81), 1006, 117), 1007, 101), 1008, 117), 1009, 101), 1010, 76), 1011, 105), 1012, 109), 1013, 105), 1014, 116), 1015, 72), 1016, 105), 1017, 103), 1018, 104), 1019, 32), 1020, 49), 1021, 48), 1022, 48), 1023, 48), 1024, 48), 1025, 48), 1026, 10), 1027, 87), 1028, 114), 1029, 105), 1030, 116), 1031, 101), 1032, 81), 1033, 117), 1034, 101), 1035, 117), 1036, 101), 1037, 76), 1038, 105), 1039, 109), 1040, 105), 1041, 116), 1042, 76), 1043, 111), 1044, 119), 1045, 32), 1046, 56), 1047, 48), 1048, 48), 1049, 48), 1050, 48), 1051, 10);
fn run_v12(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 52, init_parser2(load_v12(s)), 0)), 12, 1);
fn load_v13(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 67), 1001, 111), 1002, 108), 1003, 108), 1004, 101), 1005, 99), 1006, 116), 1007, 73), 1008, 110), 1009, 116), 1010, 101), 1011, 114), 1012, 110), 1013, 97), 1014, 108), 1015, 83), 1016, 116), 1017, 97), 1018, 116), 1019, 115), 1020, 32), 1021, 102), 1022, 97), 1023, 108), 1024, 115), 1025, 101), 1026, 10), 1027, 65), 1028, 117), 1029, 116), 1030, 111), 1031, 76), 1032, 111), 1033, 97), 1034, 100), 1035, 80), 1036, 108), 1037, 117), 1038, 103), 1039, 105), 1040, 110), 1041, 32), 1042, 116), 1043, 114), 1044, 117), 1045, 101), 1046, 10);
fn run_v13(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 47, init_parser2(load_v13(s)), 0)), 13, 1);
fn load_v14(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 76), 1001, 111), 1002, 97), 1003, 100), 1004, 80), 1005, 108), 1006, 117), 1007, 103), 1008, 105), 1009, 110), 1010, 32), 1011, 99), 1012, 112), 1013, 117), 1014, 10), 1015, 76), 1016, 111), 1017, 97), 1018, 100), 1019, 80), 1020, 108), 1021, 117), 1022, 103), 1023, 105), 1024, 110), 1025, 32), 1026, 109), 1027, 101), 1028, 109), 1029, 111), 1030, 114), 1031, 121), 1032, 10), 1033, 76), 1034, 111), 1035, 97), 1036, 100), 1037, 80), 1038, 108), 1039, 117), 1040, 103), 1041, 105), 1042, 110), 1043, 32), 1044, 100), 1045, 105), 1046, 115), 1047, 107), 1048, 10);
fn run_v14(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 49, init_parser2(load_v14(s)), 0)), 14, 1);
fn load_v15(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 76), 1001, 111), 1002, 97), 1003, 100), 1004, 80), 1005, 108), 1006, 117), 1007, 103), 1008, 105), 1009, 110), 1010, 32), 1011, 115), 1012, 121), 1013, 115), 1014, 108), 1015, 111), 1016, 103), 1017, 10);
fn run_v15(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 18, init_parser2(load_v15(s)), 0)), 15, 1);
fn load_v16(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 72), 1001, 111), 1002, 115), 1003, 116), 1004, 110), 1005, 97), 1006, 109), 1007, 101), 1008, 32), 1009, 34), 1010, 110), 1011, 111), 1012, 100), 1013, 101), 1014, 49), 1015, 34), 1016, 10), 1017, 70), 1018, 81), 1019, 68), 1020, 78), 1021, 76), 1022, 111), 1023, 111), 1024, 107), 1025, 117), 1026, 112), 1027, 32), 1028, 102), 1029, 97), 1030, 108), 1031, 115), 1032, 101), 1033, 10), 1034, 73), 1035, 110), 1036, 116), 1037, 101), 1038, 114), 1039, 118), 1040, 97), 1041, 108), 1042, 32), 1043, 49), 1044, 53), 1045, 10), 1046, 84), 1047, 105), 1048, 109), 1049, 101), 1050, 111), 1051, 117), 1052, 116), 1053, 32), 1054, 50), 1055, 10), 1056, 82), 1057, 101), 1058, 97), 1059, 100), 1060, 84), 1061, 104), 1062, 114), 1063, 101), 1064, 97), 1065, 100), 1066, 115), 1067, 32), 1068, 52), 1069, 10), 1070, 87), 1071, 114), 1072, 105), 1073, 116), 1074, 101), 1075, 84), 1076, 104), 1077, 114), 1078, 101), 1079, 97), 1080, 100), 1081, 115), 1082, 32), 1083, 50), 1084, 10), 1085, 76), 1086, 111), 1087, 97), 1088, 100), 1089, 80), 1090, 108), 1091, 117), 1092, 103), 1093, 105), 1094, 110), 1095, 32), 1096, 99), 1097, 112), 1098, 117), 1099, 10), 1100, 76), 1101, 111), 1102, 97), 1103, 100), 1104, 80), 1105, 108), 1106, 117), 1107, 103), 1108, 105), 1109, 110), 1110, 32), 1111, 108), 1112, 111), 1113, 97), 1114, 100), 1115, 10);
fn run_v16(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 116, init_parser2(load_v16(s)), 0)), 16, 1);
fn load_v17(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 35), 1001, 32), 1002, 99), 1003, 111), 1004, 109), 1005, 109), 1006, 101), 1007, 110), 1008, 116), 1009, 32), 1010, 108), 1011, 105), 1012, 110), 1013, 101), 1014, 10), 1015, 73), 1016, 110), 1017, 116), 1018, 101), 1019, 114), 1020, 118), 1021, 97), 1022, 108), 1023, 32), 1024, 49), 1025, 48), 1026, 10), 1027, 76), 1028, 111), 1029, 97), 1030, 100), 1031, 80), 1032, 108), 1033, 117), 1034, 103), 1035, 105), 1036, 110), 1037, 32), 1038, 105), 1039, 110), 1040, 116), 1041, 101), 1042, 114), 1043, 102), 1044, 97), 1045, 99), 1046, 101), 1047, 10);
fn run_v17(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 48, init_parser2(load_v17(s)), 0)), 17, 1);
fn load_v18(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 72), 1001, 111), 1002, 115), 1003, 116), 1004, 110), 1005, 97), 1006, 109), 1007, 101), 1008, 32), 1009, 34), 1010, 110), 1011, 111), 1012, 100), 1013, 101), 1014, 49), 1015, 34), 1016, 13), 1017, 10), 1018, 73), 1019, 110), 1020, 116), 1021, 101), 1022, 114), 1023, 118), 1024, 97), 1025, 108), 1026, 32), 1027, 49), 1028, 48), 1029, 13), 1030, 10), 1031, 76), 1032, 111), 1033, 97), 1034, 100), 1035, 80), 1036, 108), 1037, 117), 1038, 103), 1039, 105), 1040, 110), 1041, 32), 1042, 99), 1043, 112), 1044, 117), 1045, 13), 1046, 10);
fn run_v18(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 47, init_parser2(load_v18(s)), 0)), 18, 1);
fn load_v19(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 73), 1001, 110), 1002, 116), 1003, 101), 1004, 114), 1005, 118), 1006, 97), 1007, 108), 1008, 32), 1009, 51), 1010, 48);
fn run_v19(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 11, init_parser2(load_v19(s)), 0)), 19, 1);
fn load_v20(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 10), 1001, 32), 1002, 32), 1003, 35), 1004, 32), 1005, 105), 1006, 110), 1007, 100), 1008, 101), 1009, 110), 1010, 116), 1011, 101), 1012, 100), 1013, 32), 1014, 99), 1015, 111), 1016, 109), 1017, 109), 1018, 101), 1019, 110), 1020, 116), 1021, 10), 1022, 76), 1023, 111), 1024, 97), 1025, 100), 1026, 80), 1027, 108), 1028, 117), 1029, 103), 1030, 105), 1031, 110), 1032, 32), 1033, 100), 1034, 102), 1035, 10), 1036, 10), 1037, 76), 1038, 111), 1039, 97), 1040, 100), 1041, 80), 1042, 108), 1043, 117), 1044, 103), 1045, 105), 1046, 110), 1047, 32), 1048, 115), 1049, 119), 1050, 97), 1051, 112), 1052, 10);
fn run_v20(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 53, init_parser2(load_v20(s)), 0)), 20, 1);
fn load_v21(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 87), 1001, 114), 1002, 105), 1003, 116), 1004, 101), 1005, 81), 1006, 117), 1007, 101), 1008, 117), 1009, 101), 1010, 76), 1011, 105), 1012, 109), 1013, 105), 1014, 116), 1015, 72), 1016, 105), 1017, 103), 1018, 104), 1019, 32), 1020, 48), 1021, 10), 1022, 87), 1023, 114), 1024, 105), 1025, 116), 1026, 101), 1027, 81), 1028, 117), 1029, 101), 1030, 117), 1031, 101), 1032, 76), 1033, 105), 1034, 109), 1035, 105), 1036, 116), 1037, 76), 1038, 111), 1039, 119), 1040, 32), 1041, 48), 1042, 10);
fn run_v21(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 43, init_parser2(load_v21(s)), 0)), 21, 1);
fn run_v22(s: ints) -> ints = tally(finish_doc(init_parser2(s)), 22, 0);
fn load_v23(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 35), 1001, 32), 1002, 111), 1003, 110), 1004, 108), 1005, 121), 1006, 32), 1007, 99), 1008, 111), 1009, 109), 1010, 109), 1011, 101), 1012, 110), 1013, 116), 1014, 10);
fn run_v23(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 15, init_parser2(load_v23(s)), 0)), 23, 0);
fn load_v24(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 85), 1001, 110), 1002, 107), 1003, 110), 1004, 111), 1005, 119), 1006, 110), 1007, 68), 1008, 105), 1009, 114), 1010, 101), 1011, 99), 1012, 116), 1013, 105), 1014, 118), 1015, 101), 1016, 32), 1017, 49), 1018, 50), 1019, 51), 1020, 10);
fn run_v24(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 21, init_parser2(load_v24(s)), 0)), 24, 0);
fn load_v25(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 72), 1001, 111), 1002, 115), 1003, 116), 1004, 110), 1005, 97), 1006, 109), 1007, 101), 1008, 32), 1009, 97), 1010, 10), 1011, 72), 1012, 111), 1013, 115), 1014, 116), 1015, 110), 1016, 97), 1017, 109), 1018, 101), 1019, 32), 1020, 98), 1021, 10);
fn run_v25(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 22, init_parser2(load_v25(s)), 0)), 25, 0);
fn load_v26(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 70), 1001, 81), 1002, 68), 1003, 78), 1004, 76), 1005, 111), 1006, 111), 1007, 107), 1008, 117), 1009, 112), 1010, 32), 1011, 121), 1012, 101), 1013, 115), 1014, 10);
fn run_v26(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 15, init_parser2(load_v26(s)), 0)), 26, 0);
fn load_v27(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 70), 1001, 81), 1002, 68), 1003, 78), 1004, 76), 1005, 111), 1006, 111), 1007, 107), 1008, 117), 1009, 112), 1010, 32), 1011, 116), 1012, 114), 1013, 117), 1014, 101), 1015, 10), 1016, 70), 1017, 81), 1018, 68), 1019, 78), 1020, 76), 1021, 111), 1022, 111), 1023, 107), 1024, 117), 1025, 112), 1026, 32), 1027, 102), 1028, 97), 1029, 108), 1030, 115), 1031, 101), 1032, 10);
fn run_v27(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 33, init_parser2(load_v27(s)), 0)), 27, 0);
fn load_v28(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 66), 1001, 97), 1002, 115), 1003, 101), 1004, 68), 1005, 105), 1006, 114), 1007, 10);
fn run_v28(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 8, init_parser2(load_v28(s)), 0)), 28, 0);
fn load_v29(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 80), 1001, 73), 1002, 68), 1003, 70), 1004, 105), 1005, 108), 1006, 101), 1007, 10);
fn run_v29(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 8, init_parser2(load_v29(s)), 0)), 29, 0);
fn load_v30(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 80), 1001, 108), 1002, 117), 1003, 103), 1004, 105), 1005, 110), 1006, 68), 1007, 105), 1008, 114), 1009, 10);
fn run_v30(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 10, init_parser2(load_v30(s)), 0)), 30, 0);
fn load_v31(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 84), 1001, 121), 1002, 112), 1003, 101), 1004, 115), 1005, 68), 1006, 66), 1007, 10);
fn run_v31(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 8, init_parser2(load_v31(s)), 0)), 31, 0);
fn load_v32(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 73), 1001, 110), 1002, 116), 1003, 101), 1004, 114), 1005, 118), 1006, 97), 1007, 108), 1008, 32), 1009, 97), 1010, 98), 1011, 99), 1012, 10);
fn run_v32(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 13, init_parser2(load_v32(s)), 0)), 32, 0);
fn load_v33(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 73), 1001, 110), 1002, 116), 1003, 101), 1004, 114), 1005, 118), 1006, 97), 1007, 108), 1008, 32), 1009, 49), 1010, 48), 1011, 10), 1012, 73), 1013, 110), 1014, 116), 1015, 101), 1016, 114), 1017, 118), 1018, 97), 1019, 108), 1020, 32), 1021, 50), 1022, 48), 1023, 10);
fn run_v33(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 24, init_parser2(load_v33(s)), 0)), 33, 0);
fn load_v34(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 84), 1001, 105), 1002, 109), 1003, 101), 1004, 111), 1005, 117), 1006, 116), 1007, 32), 1008, 48), 1009, 120), 1010, 53), 1011, 10);
fn run_v34(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 12, init_parser2(load_v34(s)), 0)), 34, 0);
fn load_v35(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 82), 1001, 101), 1002, 97), 1003, 100), 1004, 84), 1005, 104), 1006, 114), 1007, 101), 1008, 97), 1009, 100), 1010, 115), 1011, 32), 1012, 57), 1013, 57), 1014, 57), 1015, 57), 1016, 57), 1017, 57), 1018, 57), 1019, 57), 1020, 57), 1021, 57), 1022, 57), 1023, 10);
fn run_v35(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 24, init_parser2(load_v35(s)), 0)), 35, 0);
fn load_v36(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 87), 1001, 114), 1002, 105), 1003, 116), 1004, 101), 1005, 84), 1006, 104), 1007, 114), 1008, 101), 1009, 97), 1010, 100), 1011, 115), 1012, 32), 1013, 45), 1014, 49), 1015, 10);
fn run_v36(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 16, init_parser2(load_v36(s)), 0)), 36, 0);
fn load_v37(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 87), 1001, 114), 1002, 105), 1003, 116), 1004, 101), 1005, 81), 1006, 117), 1007, 101), 1008, 117), 1009, 101), 1010, 76), 1011, 105), 1012, 109), 1013, 105), 1014, 116), 1015, 72), 1016, 105), 1017, 103), 1018, 104), 1019, 32), 1020, 104), 1021, 105), 1022, 103), 1023, 104), 1024, 10);
fn run_v37(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 25, init_parser2(load_v37(s)), 0)), 37, 0);
fn load_v38(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 87), 1001, 114), 1002, 105), 1003, 116), 1004, 101), 1005, 81), 1006, 117), 1007, 101), 1008, 117), 1009, 101), 1010, 76), 1011, 105), 1012, 109), 1013, 105), 1014, 116), 1015, 76), 1016, 111), 1017, 119), 1018, 32), 1019, 108), 1020, 111), 1021, 119), 1022, 10);
fn run_v38(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 23, init_parser2(load_v38(s)), 0)), 38, 0);
fn load_v39(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 67), 1001, 111), 1002, 108), 1003, 108), 1004, 101), 1005, 99), 1006, 116), 1007, 73), 1008, 110), 1009, 116), 1010, 101), 1011, 114), 1012, 110), 1013, 97), 1014, 108), 1015, 83), 1016, 116), 1017, 97), 1018, 116), 1019, 115), 1020, 32), 1021, 49), 1022, 10);
fn run_v39(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 23, init_parser2(load_v39(s)), 0)), 39, 0);
fn load_v40(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 65), 1001, 117), 1002, 116), 1003, 111), 1004, 76), 1005, 111), 1006, 97), 1007, 100), 1008, 80), 1009, 108), 1010, 117), 1011, 103), 1012, 105), 1013, 110), 1014, 32), 1015, 109), 1016, 97), 1017, 121), 1018, 98), 1019, 101), 1020, 10);
fn run_v40(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 21, init_parser2(load_v40(s)), 0)), 40, 0);
fn load_v41(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 76), 1001, 111), 1002, 97), 1003, 100), 1004, 80), 1005, 108), 1006, 117), 1007, 103), 1008, 105), 1009, 110), 1010, 10);
fn run_v41(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 11, init_parser2(load_v41(s)), 0)), 41, 0);
fn load_v42(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 76), 1001, 111), 1002, 97), 1003, 100), 1004, 80), 1005, 108), 1006, 117), 1007, 103), 1008, 105), 1009, 110), 1010, 32), 1011, 98), 1012, 97), 1013, 100), 1014, 47), 1015, 110), 1016, 97), 1017, 109), 1018, 101), 1019, 10);
fn run_v42(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 20, init_parser2(load_v42(s)), 0)), 42, 0);
fn load_v43(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 73), 1001, 110), 1002, 116), 1003, 101), 1004, 114), 1005, 118), 1006, 97), 1007, 108), 1008, 32), 1009, 49), 1010, 48), 1011, 7), 1012, 10);
fn run_v43(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 13, init_parser2(load_v43(s)), 0)), 43, 0);
fn load_v44(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 73), 1001, 110), 1002, 116), 1003, 101), 1004, 114), 1005, 118), 1006, 97), 1007, 108), 1008, 32), 1009, 49), 1010, 48), 1011, 13), 1012, 84), 1013, 105), 1014, 109), 1015, 101), 1016, 111), 1017, 117), 1018, 116), 1019, 32), 1020, 50), 1021, 10);
fn run_v44(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 22, init_parser2(load_v44(s)), 0)), 44, 0);
fn load_v45(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 72), 1001, 111), 1002, 115), 1003, 116), 1004, 110), 1005, 97), 1006, 109), 1007, 101), 1008, 32), 1009, 98), 1010, 97), 1011, 100), 1012, 127), 1013, 110), 1014, 97), 1015, 109), 1016, 101), 1017, 10);
fn run_v45(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 18, init_parser2(load_v45(s)), 0)), 45, 0);

fn finalize_summary(s: ints) -> ints =
  let p = g(s, 16) + g(s, 17) + g(s, 18) + g(s, 19) + g(s, 20) + g(s, 21) + g(s, 22) + g(s, 23) + g(s, 24) + g(s, 25) + g(s, 26) + g(s, 27) + g(s, 28) + g(s, 29) + g(s, 30) + g(s, 31) + g(s, 32) + g(s, 33) + g(s, 34) + g(s, 35) + g(s, 36) + g(s, 37) + g(s, 38) + g(s, 39) + g(s, 40) + g(s, 41) + g(s, 42) + g(s, 43) + g(s, 44) + g(s, 45) + g(s, 46) + g(s, 47) + g(s, 48) + g(s, 49) + g(s, 50) + g(s, 51) + g(s, 52) + g(s, 53) + g(s, 54) + g(s, 55) + g(s, 56) + g(s, 57) + g(s, 58) + g(s, 59) + g(s, 60) + g(s, 61) in let tot = 46 in let f = tot - p in let ok = (p == tot ? 1 : 0) in
  ss(ss(ss(ss(ss(s, 0, 1129270340), 1, tot), 2, p), 3, f), 4, ok);

fn main(s: ints) -> ints =
  let sv0 = run_v0(s) in
  let sv1 = run_v1(sv0) in
  let sv2 = run_v2(sv1) in
  let sv3 = run_v3(sv2) in
  let sv4 = run_v4(sv3) in
  let sv5 = run_v5(sv4) in
  let sv6 = run_v6(sv5) in
  let sv7 = run_v7(sv6) in
  let sv8 = run_v8(sv7) in
  let sv9 = run_v9(sv8) in
  let sv10 = run_v10(sv9) in
  let sv11 = run_v11(sv10) in
  let sv12 = run_v12(sv11) in
  let sv13 = run_v13(sv12) in
  let sv14 = run_v14(sv13) in
  let sv15 = run_v15(sv14) in
  let sv16 = run_v16(sv15) in
  let sv17 = run_v17(sv16) in
  let sv18 = run_v18(sv17) in
  let sv19 = run_v19(sv18) in
  let sv20 = run_v20(sv19) in
  let sv21 = run_v21(sv20) in
  let sv22 = run_v22(sv21) in
  let sv23 = run_v23(sv22) in
  let sv24 = run_v24(sv23) in
  let sv25 = run_v25(sv24) in
  let sv26 = run_v26(sv25) in
  let sv27 = run_v27(sv26) in
  let sv28 = run_v28(sv27) in
  let sv29 = run_v29(sv28) in
  let sv30 = run_v30(sv29) in
  let sv31 = run_v31(sv30) in
  let sv32 = run_v32(sv31) in
  let sv33 = run_v33(sv32) in
  let sv34 = run_v34(sv33) in
  let sv35 = run_v35(sv34) in
  let sv36 = run_v36(sv35) in
  let sv37 = run_v37(sv36) in
  let sv38 = run_v38(sv37) in
  let sv39 = run_v39(sv38) in
  let sv40 = run_v40(sv39) in
  let sv41 = run_v41(sv40) in
  let sv42 = run_v42(sv41) in
  let sv43 = run_v43(sv42) in
  let sv44 = run_v44(sv43) in
  let sv45 = run_v45(sv44) in
  finalize_summary(sv45);
