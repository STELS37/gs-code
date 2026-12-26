fn g(s: ints, i: int) -> int = ints_get(s, i, 0);
fn ss(s: ints, i: int, v: int) -> ints = ints_set(s, i, v);
fn is_ws(c: int) -> int = c == 32 ? 1 : (c == 9 ? 1 : 0);
fn is_digit(c: int) -> int = c >= 48 ? (c <= 57 ? 1 : 0) : 0;
fn is_lower(c: int) -> int = c >= 97 ? (c <= 122 ? 1 : 0) : 0;
fn is_upper(c: int) -> int = c >= 65 ? (c <= 90 ? 1 : 0) : 0;
fn is_alpha(c: int) -> int = is_lower(c) == 1 ? 1 : is_upper(c);
fn is_sec_char(c: int) -> int = c == 45 ? 1 : is_alpha(c);
fn is_hex(c: int) -> int = is_digit(c) == 1 ? 1 : (c >= 97 ? (c <= 102 ? 1 : 0) : (c >= 65 ? (c <= 70 ? 1 : 0) : 0));
fn is_mac_char(c: int) -> int = c == 58 ? 1 : is_hex(c);
fn is_proto_char(c: int) -> int = c == 46 ? 1 : (is_alpha(c) == 1 ? 1 : is_digit(c));
fn is_bool_char(c: int) -> int = is_lower(c) == 1 ? 1 : is_digit(c);

fn sec_sriov(s: ints, ln: int) -> int = ln == 6 ? ((g(s, 100) == 83 ? ((g(s, 101) == 82 ? ((g(s, 102) == 45 ? ((g(s, 103) == 73 ? ((g(s, 104) == 79 ? ((g(s, 105) == 86 ? (1) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0;
fn k_vf(s: ints, ln: int) -> int = ln == 15 ? ((g(s, 100) == 86 ? ((g(s, 101) == 105 ? ((g(s, 102) == 114 ? ((g(s, 103) == 116 ? ((g(s, 104) == 117 ? ((g(s, 105) == 97 ? ((g(s, 106) == 108 ? ((g(s, 107) == 70 ? ((g(s, 108) == 117 ? ((g(s, 109) == 110 ? ((g(s, 110) == 99 ? ((g(s, 111) == 116 ? ((g(s, 112) == 105 ? ((g(s, 113) == 111 ? ((g(s, 114) == 110 ? (1) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0;
fn k_vlan(s: ints, ln: int) -> int = ln == 6 ? ((g(s, 100) == 86 ? ((g(s, 101) == 76 ? ((g(s, 102) == 65 ? ((g(s, 103) == 78 ? ((g(s, 104) == 73 ? ((g(s, 105) == 100 ? (1) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0;
fn k_qos(s: ints, ln: int) -> int = ln == 16 ? ((g(s, 100) == 81 ? ((g(s, 101) == 117 ? ((g(s, 102) == 97 ? ((g(s, 103) == 108 ? ((g(s, 104) == 105 ? ((g(s, 105) == 116 ? ((g(s, 106) == 121 ? ((g(s, 107) == 79 ? ((g(s, 108) == 102 ? ((g(s, 109) == 83 ? ((g(s, 110) == 101 ? ((g(s, 111) == 114 ? ((g(s, 112) == 118 ? ((g(s, 113) == 105 ? ((g(s, 114) == 99 ? ((g(s, 115) == 101 ? (1) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0;
fn k_proto(s: ints, ln: int) -> int = ln == 12 ? ((g(s, 100) == 86 ? ((g(s, 101) == 76 ? ((g(s, 102) == 65 ? ((g(s, 103) == 78 ? ((g(s, 104) == 80 ? ((g(s, 105) == 114 ? ((g(s, 106) == 111 ? ((g(s, 107) == 116 ? ((g(s, 108) == 111 ? ((g(s, 109) == 99 ? ((g(s, 110) == 111 ? ((g(s, 111) == 108 ? (1) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0;
fn k_spoof(s: ints, ln: int) -> int = ln == 13 ? ((g(s, 100) == 77 ? ((g(s, 101) == 65 ? ((g(s, 102) == 67 ? ((g(s, 103) == 83 ? ((g(s, 104) == 112 ? ((g(s, 105) == 111 ? ((g(s, 106) == 111 ? ((g(s, 107) == 102 ? ((g(s, 108) == 67 ? ((g(s, 109) == 104 ? ((g(s, 110) == 101 ? ((g(s, 111) == 99 ? ((g(s, 112) == 107 ? (1) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0;
fn k_rss(s: ints, ln: int) -> int = ln == 23 ? ((g(s, 100) == 81 ? ((g(s, 101) == 117 ? ((g(s, 102) == 101 ? ((g(s, 103) == 114 ? ((g(s, 104) == 121 ? ((g(s, 105) == 82 ? ((g(s, 106) == 101 ? ((g(s, 107) == 99 ? ((g(s, 108) == 101 ? ((g(s, 109) == 105 ? ((g(s, 110) == 118 ? ((g(s, 111) == 101 ? ((g(s, 112) == 83 ? ((g(s, 113) == 105 ? ((g(s, 114) == 100 ? ((g(s, 115) == 101 ? ((g(s, 116) == 83 ? ((g(s, 117) == 99 ? ((g(s, 118) == 97 ? ((g(s, 119) == 108 ? ((g(s, 120) == 105 ? ((g(s, 121) == 110 ? ((g(s, 122) == 103 ? (1) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0;
fn k_trust(s: ints, ln: int) -> int = ln == 5 ? ((g(s, 100) == 84 ? ((g(s, 101) == 114 ? ((g(s, 102) == 117 ? ((g(s, 103) == 115 ? ((g(s, 104) == 116 ? (1) : 0)) : 0)) : 0)) : 0)) : 0)) : 0;
fn k_ls(s: ints, ln: int) -> int = ln == 9 ? ((g(s, 100) == 76 ? ((g(s, 101) == 105 ? ((g(s, 102) == 110 ? ((g(s, 103) == 107 ? ((g(s, 104) == 83 ? ((g(s, 105) == 116 ? ((g(s, 106) == 97 ? ((g(s, 107) == 116 ? ((g(s, 108) == 101 ? (1) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0;
fn k_mac(s: ints, ln: int) -> int = ln == 10 ? ((g(s, 100) == 77 ? ((g(s, 101) == 65 ? ((g(s, 102) == 67 ? ((g(s, 103) == 65 ? ((g(s, 104) == 100 ? ((g(s, 105) == 100 ? ((g(s, 106) == 114 ? ((g(s, 107) == 101 ? ((g(s, 108) == 115 ? ((g(s, 109) == 115 ? (1) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0;
fn match_key(s: ints, ln: int) -> int =
  k_vf(s, ln) == 1 ? 0 : (k_vlan(s, ln) == 1 ? 1 : (k_qos(s, ln) == 1 ? 2 :
  (k_proto(s, ln) == 1 ? 3 : (k_spoof(s, ln) == 1 ? 4 : (k_rss(s, ln) == 1 ? 5 :
  (k_trust(s, ln) == 1 ? 6 : (k_ls(s, ln) == 1 ? 7 : (k_mac(s, ln) == 1 ? 8 : -1))))))));

fn p_q(s: ints, ln: int) -> int = ln == 6 ? ((g(s, 200) == 56 ? ((g(s, 201) == 48 ? ((g(s, 202) == 50 ? ((g(s, 203) == 46 ? ((g(s, 204) == 49 ? ((g(s, 205) == 81 ? (1) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0;
fn p_ad(s: ints, ln: int) -> int = ln == 7 ? ((g(s, 200) == 56 ? ((g(s, 201) == 48 ? ((g(s, 202) == 50 ? ((g(s, 203) == 46 ? ((g(s, 204) == 49 ? ((g(s, 205) == 97 ? ((g(s, 206) == 100 ? (1) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0;
fn match_proto(s: ints, ln: int) -> int = p_q(s, ln) == 1 ? 1 : (p_ad(s, ln) == 1 ? 1 : 0);
fn l_auto(s: ints, ln: int) -> int = ln == 4 ? ((g(s, 200) == 97 ? ((g(s, 201) == 117 ? ((g(s, 202) == 116 ? ((g(s, 203) == 111 ? (1) : 0)) : 0)) : 0)) : 0)) : 0;
fn l_en(s: ints, ln: int) -> int = ln == 6 ? ((g(s, 200) == 101 ? ((g(s, 201) == 110 ? ((g(s, 202) == 97 ? ((g(s, 203) == 98 ? ((g(s, 204) == 108 ? ((g(s, 205) == 101 ? (1) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0;
fn l_dis(s: ints, ln: int) -> int = ln == 7 ? ((g(s, 200) == 100 ? ((g(s, 201) == 105 ? ((g(s, 202) == 115 ? ((g(s, 203) == 97 ? ((g(s, 204) == 98 ? ((g(s, 205) == 108 ? ((g(s, 206) == 101 ? (1) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0;
fn match_ls(s: ints, ln: int) -> int = l_auto(s, ln) == 1 ? 1 : (l_en(s, ln) == 1 ? 1 : (l_dis(s, ln) == 1 ? 1 : 0));
fn b_0(s: ints, ln: int) -> int = ln == 1 ? ((g(s, 200) == 48 ? (1) : 0)) : 0;
fn b_1(s: ints, ln: int) -> int = ln == 1 ? ((g(s, 200) == 49 ? (1) : 0)) : 0;
fn b_yes(s: ints, ln: int) -> int = ln == 3 ? ((g(s, 200) == 121 ? ((g(s, 201) == 101 ? ((g(s, 202) == 115 ? (1) : 0)) : 0)) : 0)) : 0;
fn b_no(s: ints, ln: int) -> int = ln == 2 ? ((g(s, 200) == 110 ? ((g(s, 201) == 111 ? (1) : 0)) : 0)) : 0;
fn b_true(s: ints, ln: int) -> int = ln == 4 ? ((g(s, 200) == 116 ? ((g(s, 201) == 114 ? ((g(s, 202) == 117 ? ((g(s, 203) == 101 ? (1) : 0)) : 0)) : 0)) : 0)) : 0;
fn b_false(s: ints, ln: int) -> int = ln == 5 ? ((g(s, 200) == 102 ? ((g(s, 201) == 97 ? ((g(s, 202) == 108 ? ((g(s, 203) == 115 ? ((g(s, 204) == 101 ? (1) : 0)) : 0)) : 0)) : 0)) : 0)) : 0;
fn match_bool(s: ints, ln: int) -> int =
  b_0(s, ln) == 1 ? 1 : (b_1(s, ln) == 1 ? 1 : (b_yes(s, ln) == 1 ? 1 :
  (b_no(s, ln) == 1 ? 1 : (b_true(s, ln) == 1 ? 1 : (b_false(s, ln) == 1 ? 1 : 0)))));

fn mac_ok(s: ints, ln: int) -> int =
  ln == 17 ? (g(s, 202) == 58 ? (g(s, 205) == 58 ? (g(s, 208) == 58 ? (g(s, 211) == 58 ? (g(s, 214) == 58 ?
  (is_hex(g(s, 200)) == 1 ? (is_hex(g(s, 201)) == 1 ? (is_hex(g(s, 203)) == 1 ? (is_hex(g(s, 204)) == 1 ?
  (is_hex(g(s, 206)) == 1 ? (is_hex(g(s, 207)) == 1 ? (is_hex(g(s, 209)) == 1 ? (is_hex(g(s, 210)) == 1 ?
  (is_hex(g(s, 212)) == 1 ? (is_hex(g(s, 213)) == 1 ? (is_hex(g(s, 215)) == 1 ? (is_hex(g(s, 216)) == 1 ? 1 : 0)
  : 0) : 0) : 0) : 0) : 0) : 0) : 0) : 0) : 0) : 0) : 0)
  : 0) : 0) : 0) : 0) : 0) : 0;

fn bit_of(k: int) -> int =
  k == 0 ? 1 : (k == 1 ? 2 : (k == 2 ? 4 : (k == 3 ? 8 : (k == 4 ? 16 :
  (k == 5 ? 32 : (k == 6 ? 64 : (k == 7 ? 128 : (k == 8 ? 256 : 0))))))));

fn has_bit(mask: int, k: int) -> int =
  k == 0 ? (mask - (mask / 2) * 2) :
  (k == 1 ? ((mask / 2) - ((mask / 2) / 2) * 2) :
  (k == 2 ? ((mask / 4) - ((mask / 4) / 2) * 2) :
  (k == 3 ? ((mask / 8) - ((mask / 8) / 2) * 2) :
  (k == 4 ? ((mask / 16) - ((mask / 16) / 2) * 2) :
  (k == 5 ? ((mask / 32) - ((mask / 32) / 2) * 2) :
  (k == 6 ? ((mask / 64) - ((mask / 64) / 2) * 2) :
  (k == 7 ? ((mask / 128) - ((mask / 128) / 2) * 2) :
  (k == 8 ? ((mask / 256) - ((mask / 256) / 2) * 2) : 1))))))));

fn reset_line(s: ints) -> ints =
  ss(ss(ss(ss(ss(ss(ss(s, 17, 0), 18, 0), 20, 0), 21, 0), 23, -1), 24, 1), 26, 0);

fn commit_kv(s: ints, kid: int, mask: int) -> ints =
  reset_line(ss(s, 22, mask + bit_of(kid)));

fn check_int_range(num: int, vlen: int, hi: int) -> int =
  vlen > 0 ? (vlen <= 4 ? (num >= 0 ? (num <= hi ? 1 : 0) : 0) : 0) : 0;

fn check_kv_val(s: ints, kid: int, vlen: int, num: int, mask: int) -> ints =
  kid == 0 ? (check_int_range(num, vlen, 255) == 1 ? commit_kv(s, kid, mask) : ss(s, 27, 1)) :
  (kid == 1 ? (check_int_range(num, vlen, 4094) == 1 ? commit_kv(s, kid, mask) : ss(s, 27, 1)) :
  (kid == 2 ? (check_int_range(num, vlen, 7) == 1 ? commit_kv(s, kid, mask) : ss(s, 27, 1)) :
  (kid == 3 ? (match_proto(s, vlen) == 1 ? commit_kv(s, kid, mask) : ss(s, 27, 1)) :
  (kid == 7 ? (match_ls(s, vlen) == 1 ? commit_kv(s, kid, mask) : ss(s, 27, 1)) :
  (kid == 8 ? (mac_ok(s, vlen) == 1 ? commit_kv(s, kid, mask) : ss(s, 27, 1)) :
  (match_bool(s, vlen) == 1 ? commit_kv(s, kid, mask) : ss(s, 27, 1)))))));

fn finish_kv(s: ints, kid: int, vlen: int, vok: int, num: int, mask: int) -> ints =
  vlen == 0 ? ss(s, 27, 1) :
  (vok == 0 ? ss(s, 27, 1) :
  (kid < 0 ? ss(s, 27, 1) :
  (has_bit(mask, kid) == 1 ? ss(s, 27, 1) : check_kv_val(s, kid, vlen, num, mask))));

fn finalize_line(s: ints) -> ints =
  g(s, 27) == 1 ? s :
  (g(s, 17) == 0 ? reset_line(s) :
  (g(s, 17) == 1 ? reset_line(s) :
  (g(s, 17) == 7 ? reset_line(s) :
  (g(s, 17) == 4 ? finish_kv(s, g(s, 23), g(s, 20), g(s, 24), g(s, 21), g(s, 22)) : ss(s, 27, 1)))));

fn val_char_ok(kid: int, c: int) -> int =
  kid == 0 ? is_digit(c) :
  (kid == 1 ? is_digit(c) :
  (kid == 2 ? is_digit(c) :
  (kid == 3 ? is_proto_char(c) :
  (kid == 7 ? is_lower(c) :
  (kid == 8 ? is_mac_char(c) : is_bool_char(c))))));

fn is_int_key(kid: int) -> int =
  kid == 0 ? 1 : (kid == 1 ? 1 : (kid == 2 ? 1 : 0));

fn step_sec_start(s: ints) -> ints =
  g(s, 25) == 1 ? ss(s, 27, 1) : ss(ss(s, 17, 6), 18, 0);
fn step_mode0(s: ints, c: int) -> ints =
  is_ws(c) == 1 ? s :
  (c == 35 ? ss(s, 17, 1) :
  (c == 59 ? ss(s, 17, 1) :
  (c == 91 ? step_sec_start(s) :
  (g(s, 25) == 0 ? ss(s, 27, 1) :
  (is_alpha(c) == 1 ? ss(ss(ss(s, 100, c), 18, 1), 17, 2) : ss(s, 27, 1))))));
fn step_mode6_close(s: ints, ln: int) -> ints =
  sec_sriov(s, ln) == 1 ? ss(ss(s, 25, 1), 17, 7) : ss(s, 27, 1);
fn step_mode6(s: ints, c: int, ln: int) -> ints =
  c == 93 ? step_mode6_close(s, ln) :
  (is_sec_char(c) == 1 ? (ln >= 30 ? ss(s, 27, 1) : ss(ss(s, 100 + ln, c), 18, ln + 1)) : ss(s, 27, 1));
fn step_mode2_eq(s: ints, mk: int) -> ints =
  mk < 0 ? ss(s, 27, 1) : ss(ss(ss(ss(s, 23, mk), 17, 4), 20, 0), 21, 0);
fn step_mode2(s: ints, c: int, klen: int) -> ints =
  is_alpha(c) == 1 ? (klen >= 40 ? ss(s, 27, 1) : ss(ss(s, 100 + klen, c), 18, klen + 1)) :
  (c == 61 ? step_mode2_eq(s, match_key(s, klen)) : ss(s, 27, 1));
fn step_mode4_acc(s: ints, c: int, kid: int, vlen: int, num: int) -> ints =
  is_int_key(kid) == 1 ? ss(ss(ss(s, 200 + vlen, c), 20, vlen + 1), 21, num * 10 + (c - 48)) :
  ss(ss(s, 200 + vlen, c), 20, vlen + 1);
fn step_mode4(s: ints, c: int, kid: int, vlen: int, num: int) -> ints =
  vlen >= 40 ? ss(s, 27, 1) :
  (val_char_ok(kid, c) == 1 ? step_mode4_acc(s, c, kid, vlen, num) : ss(ss(s, 24, 0), 27, 1));
fn step_active(s: ints, c: int) -> ints =
  g(s, 17) == 1 ? s :
  (g(s, 17) == 0 ? step_mode0(s, c) :
  (g(s, 17) == 2 ? step_mode2(s, c, g(s, 18)) :
  (g(s, 17) == 4 ? step_mode4(s, c, g(s, 23), g(s, 20), g(s, 21)) :
  (g(s, 17) == 6 ? step_mode6(s, c, g(s, 18)) : ss(s, 27, 1)))));
fn step_byte(s: ints, i: int, _p: int) -> ints =
  g(s, 27) == 1 ? s :
  (g(s, 26) == 1 ? (g(s, 1000 + i) == 10 ? finalize_line(s) : ss(s, 27, 1)) :
  (g(s, 1000 + i) == 13 ? ss(s, 26, 1) :
  (g(s, 1000 + i) == 10 ? finalize_line(s) : step_active(s, g(s, 1000 + i)))));

fn init_parser(s: ints) -> ints =
  ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(s, 17, 0), 18, 0), 20, 0), 21, 0), 22, 0), 23, -1), 24, 1), 25, 0), 26, 0), 27, 0);
fn finish_doc_inner(s: ints) -> ints =
  g(s, 27) == 0 ? (g(s, 25) == 1 ? ss(s, 79, 1) : ss(s, 79, 0)) : ss(s, 79, 0);
fn finish_doc(s: ints) -> ints =
  finish_doc_inner(g(s, 26) == 1 ? ss(s, 27, 1) : finalize_line(s));
fn tally(s: ints, expected: int) -> ints =
  g(s, 79) == expected ? ss(s, 1, g(s, 1) + 1) : ss(s, 2, g(s, 2) + 1);

fn load_v0(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 91), 1001, 83), 1002, 82), 1003, 45), 1004, 73), 1005, 79), 1006, 86), 1007, 93), 1008, 10);
fn run_v0(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 9, init_parser(load_v0(s)), 0)), 1);

fn load_v1(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 91), 1001, 83), 1002, 82), 1003, 45), 1004, 73), 1005, 79), 1006, 86), 1007, 93), 1008, 10), 1009, 86), 1010, 105), 1011, 114), 1012, 116), 1013, 117), 1014, 97), 1015, 108), 1016, 70), 1017, 117), 1018, 110), 1019, 99), 1020, 116), 1021, 105), 1022, 111), 1023, 110), 1024, 61), 1025, 48), 1026, 10);
fn run_v1(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 27, init_parser(load_v1(s)), 0)), 1);

fn load_v2(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 91), 1001, 83), 1002, 82), 1003, 45), 1004, 73), 1005, 79), 1006, 86), 1007, 93), 1008, 10), 1009, 86), 1010, 105), 1011, 114), 1012, 116), 1013, 117), 1014, 97), 1015, 108), 1016, 70), 1017, 117), 1018, 110), 1019, 99), 1020, 116), 1021, 105), 1022, 111), 1023, 110), 1024, 61), 1025, 49), 1026, 53), 1027, 10);
fn run_v2(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 28, init_parser(load_v2(s)), 0)), 1);

fn load_v3(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 91), 1001, 83), 1002, 82), 1003, 45), 1004, 73), 1005, 79), 1006, 86), 1007, 93), 1008, 10), 1009, 86), 1010, 105), 1011, 114), 1012, 116), 1013, 117), 1014, 97), 1015, 108), 1016, 70), 1017, 117), 1018, 110), 1019, 99), 1020, 116), 1021, 105), 1022, 111), 1023, 110), 1024, 61), 1025, 50), 1026, 53), 1027, 53), 1028, 10);
fn run_v3(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 29, init_parser(load_v3(s)), 0)), 1);

fn load_v4(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 91), 1001, 83), 1002, 82), 1003, 45), 1004, 73), 1005, 79), 1006, 86), 1007, 93), 1008, 10), 1009, 86), 1010, 76), 1011, 65), 1012, 78), 1013, 73), 1014, 100), 1015, 61), 1016, 48), 1017, 10);
fn run_v4(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 18, init_parser(load_v4(s)), 0)), 1);

fn load_v5(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 91), 1001, 83), 1002, 82), 1003, 45), 1004, 73), 1005, 79), 1006, 86), 1007, 93), 1008, 10), 1009, 86), 1010, 76), 1011, 65), 1012, 78), 1013, 73), 1014, 100), 1015, 61), 1016, 49), 1017, 48), 1018, 48), 1019, 10);
fn run_v5(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 20, init_parser(load_v5(s)), 0)), 1);

fn load_v6(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 91), 1001, 83), 1002, 82), 1003, 45), 1004, 73), 1005, 79), 1006, 86), 1007, 93), 1008, 10), 1009, 86), 1010, 76), 1011, 65), 1012, 78), 1013, 73), 1014, 100), 1015, 61), 1016, 52), 1017, 48), 1018, 57), 1019, 52), 1020, 10);
fn run_v6(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 21, init_parser(load_v6(s)), 0)), 1);

fn load_v7(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 91), 1001, 83), 1002, 82), 1003, 45), 1004, 73), 1005, 79), 1006, 86), 1007, 93), 1008, 10), 1009, 81), 1010, 117), 1011, 97), 1012, 108), 1013, 105), 1014, 116), 1015, 121), 1016, 79), 1017, 102), 1018, 83), 1019, 101), 1020, 114), 1021, 118), 1022, 105), 1023, 99), 1024, 101), 1025, 61), 1026, 48), 1027, 10);
fn run_v7(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 28, init_parser(load_v7(s)), 0)), 1);

fn load_v8(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 91), 1001, 83), 1002, 82), 1003, 45), 1004, 73), 1005, 79), 1006, 86), 1007, 93), 1008, 10), 1009, 81), 1010, 117), 1011, 97), 1012, 108), 1013, 105), 1014, 116), 1015, 121), 1016, 79), 1017, 102), 1018, 83), 1019, 101), 1020, 114), 1021, 118), 1022, 105), 1023, 99), 1024, 101), 1025, 61), 1026, 55), 1027, 10);
fn run_v8(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 28, init_parser(load_v8(s)), 0)), 1);

fn load_v9(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 91), 1001, 83), 1002, 82), 1003, 45), 1004, 73), 1005, 79), 1006, 86), 1007, 93), 1008, 10), 1009, 86), 1010, 76), 1011, 65), 1012, 78), 1013, 80), 1014, 114), 1015, 111), 1016, 116), 1017, 111), 1018, 99), 1019, 111), 1020, 108), 1021, 61), 1022, 56), 1023, 48), 1024, 50), 1025, 46), 1026, 49), 1027, 81), 1028, 10);
fn run_v9(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 29, init_parser(load_v9(s)), 0)), 1);

fn load_v10(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 91), 1001, 83), 1002, 82), 1003, 45), 1004, 73), 1005, 79), 1006, 86), 1007, 93), 1008, 10), 1009, 86), 1010, 76), 1011, 65), 1012, 78), 1013, 80), 1014, 114), 1015, 111), 1016, 116), 1017, 111), 1018, 99), 1019, 111), 1020, 108), 1021, 61), 1022, 56), 1023, 48), 1024, 50), 1025, 46), 1026, 49), 1027, 97), 1028, 100), 1029, 10);
fn run_v10(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 30, init_parser(load_v10(s)), 0)), 1);

fn load_v11(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 91), 1001, 83), 1002, 82), 1003, 45), 1004, 73), 1005, 79), 1006, 86), 1007, 93), 1008, 10), 1009, 77), 1010, 65), 1011, 67), 1012, 83), 1013, 112), 1014, 111), 1015, 111), 1016, 102), 1017, 67), 1018, 104), 1019, 101), 1020, 99), 1021, 107), 1022, 61), 1023, 121), 1024, 101), 1025, 115), 1026, 10);
fn run_v11(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 27, init_parser(load_v11(s)), 0)), 1);

fn load_v12(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 91), 1001, 83), 1002, 82), 1003, 45), 1004, 73), 1005, 79), 1006, 86), 1007, 93), 1008, 10), 1009, 77), 1010, 65), 1011, 67), 1012, 83), 1013, 112), 1014, 111), 1015, 111), 1016, 102), 1017, 67), 1018, 104), 1019, 101), 1020, 99), 1021, 107), 1022, 61), 1023, 110), 1024, 111), 1025, 10);
fn run_v12(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 26, init_parser(load_v12(s)), 0)), 1);

fn load_v13(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 91), 1001, 83), 1002, 82), 1003, 45), 1004, 73), 1005, 79), 1006, 86), 1007, 93), 1008, 10), 1009, 81), 1010, 117), 1011, 101), 1012, 114), 1013, 121), 1014, 82), 1015, 101), 1016, 99), 1017, 101), 1018, 105), 1019, 118), 1020, 101), 1021, 83), 1022, 105), 1023, 100), 1024, 101), 1025, 83), 1026, 99), 1027, 97), 1028, 108), 1029, 105), 1030, 110), 1031, 103), 1032, 61), 1033, 116), 1034, 114), 1035, 117), 1036, 101), 1037, 10);
fn run_v13(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 38, init_parser(load_v13(s)), 0)), 1);

fn load_v14(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 91), 1001, 83), 1002, 82), 1003, 45), 1004, 73), 1005, 79), 1006, 86), 1007, 93), 1008, 10), 1009, 81), 1010, 117), 1011, 101), 1012, 114), 1013, 121), 1014, 82), 1015, 101), 1016, 99), 1017, 101), 1018, 105), 1019, 118), 1020, 101), 1021, 83), 1022, 105), 1023, 100), 1024, 101), 1025, 83), 1026, 99), 1027, 97), 1028, 108), 1029, 105), 1030, 110), 1031, 103), 1032, 61), 1033, 102), 1034, 97), 1035, 108), 1036, 115), 1037, 101), 1038, 10);
fn run_v14(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 39, init_parser(load_v14(s)), 0)), 1);

fn load_v15(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 91), 1001, 83), 1002, 82), 1003, 45), 1004, 73), 1005, 79), 1006, 86), 1007, 93), 1008, 10), 1009, 84), 1010, 114), 1011, 117), 1012, 115), 1013, 116), 1014, 61), 1015, 49), 1016, 10);
fn run_v15(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 17, init_parser(load_v15(s)), 0)), 1);

fn load_v16(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 91), 1001, 83), 1002, 82), 1003, 45), 1004, 73), 1005, 79), 1006, 86), 1007, 93), 1008, 10), 1009, 84), 1010, 114), 1011, 117), 1012, 115), 1013, 116), 1014, 61), 1015, 48), 1016, 10);
fn run_v16(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 17, init_parser(load_v16(s)), 0)), 1);

fn load_v17(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 91), 1001, 83), 1002, 82), 1003, 45), 1004, 73), 1005, 79), 1006, 86), 1007, 93), 1008, 10), 1009, 76), 1010, 105), 1011, 110), 1012, 107), 1013, 83), 1014, 116), 1015, 97), 1016, 116), 1017, 101), 1018, 61), 1019, 97), 1020, 117), 1021, 116), 1022, 111), 1023, 10);
fn run_v17(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 24, init_parser(load_v17(s)), 0)), 1);

fn load_v18(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 91), 1001, 83), 1002, 82), 1003, 45), 1004, 73), 1005, 79), 1006, 86), 1007, 93), 1008, 10), 1009, 76), 1010, 105), 1011, 110), 1012, 107), 1013, 83), 1014, 116), 1015, 97), 1016, 116), 1017, 101), 1018, 61), 1019, 101), 1020, 110), 1021, 97), 1022, 98), 1023, 108), 1024, 101), 1025, 10);
fn run_v18(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 26, init_parser(load_v18(s)), 0)), 1);

fn load_v19(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 91), 1001, 83), 1002, 82), 1003, 45), 1004, 73), 1005, 79), 1006, 86), 1007, 93), 1008, 10), 1009, 76), 1010, 105), 1011, 110), 1012, 107), 1013, 83), 1014, 116), 1015, 97), 1016, 116), 1017, 101), 1018, 61), 1019, 100), 1020, 105), 1021, 115), 1022, 97), 1023, 98), 1024, 108), 1025, 101), 1026, 10);
fn run_v19(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 27, init_parser(load_v19(s)), 0)), 1);

fn load_v20(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 91), 1001, 83), 1002, 82), 1003, 45), 1004, 73), 1005, 79), 1006, 86), 1007, 93), 1008, 10), 1009, 77), 1010, 65), 1011, 67), 1012, 65), 1013, 100), 1014, 100), 1015, 114), 1016, 101), 1017, 115), 1018, 115), 1019, 61), 1020, 48), 1021, 48), 1022, 58), 1023, 49), 1024, 49), 1025, 58), 1026, 50), 1027, 50), 1028, 58), 1029, 51), 1030, 51), 1031, 58), 1032, 52), 1033, 52), 1034, 58), 1035, 53), 1036, 53), 1037, 10);
fn run_v20(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 38, init_parser(load_v20(s)), 0)), 1);

fn load_v21(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 91), 1001, 83), 1002, 82), 1003, 45), 1004, 73), 1005, 79), 1006, 86), 1007, 93), 1008, 10), 1009, 77), 1010, 65), 1011, 67), 1012, 65), 1013, 100), 1014, 100), 1015, 114), 1016, 101), 1017, 115), 1018, 115), 1019, 61), 1020, 97), 1021, 97), 1022, 58), 1023, 98), 1024, 98), 1025, 58), 1026, 99), 1027, 99), 1028, 58), 1029, 100), 1030, 100), 1031, 58), 1032, 101), 1033, 101), 1034, 58), 1035, 102), 1036, 102), 1037, 10);
fn run_v21(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 38, init_parser(load_v21(s)), 0)), 1);

fn load_v22(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 35), 1001, 32), 1002, 99), 1003, 111), 1004, 109), 1005, 109), 1006, 101), 1007, 110), 1008, 116), 1009, 10), 1010, 59), 1011, 32), 1012, 115), 1013, 101), 1014, 109), 1015, 105), 1016, 10), 1017, 91), 1018, 83), 1019, 82), 1020, 45), 1021, 73), 1022, 79), 1023, 86), 1024, 93), 1025, 13), 1026, 10), 1027, 86), 1028, 105), 1029, 114), 1030, 116), 1031, 117), 1032, 97), 1033, 108), 1034, 70), 1035, 117), 1036, 110), 1037, 99), 1038, 116), 1039, 105), 1040, 111), 1041, 110), 1042, 61), 1043, 50), 1044, 13), 1045, 10), 1046, 86), 1047, 76), 1048, 65), 1049, 78), 1050, 73), 1051, 100), 1052, 61), 1053, 52), 1054, 50), 1055, 13), 1056, 10), 1057, 76), 1058, 105), 1059, 110), 1060, 107), 1061, 83), 1062, 116), 1063, 97), 1064, 116), 1065, 101), 1066, 61), 1067, 101), 1068, 110), 1069, 97), 1070, 98), 1071, 108), 1072, 101), 1073, 13), 1074, 10);
fn run_v22(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 75, init_parser(load_v22(s)), 0)), 1);

fn load_v23(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 91), 1001, 83), 1002, 82), 1003, 45), 1004, 73), 1005, 79), 1006, 86), 1007, 93), 1008, 10), 1009, 86), 1010, 105), 1011, 114), 1012, 116), 1013, 117), 1014, 97), 1015, 108), 1016, 70), 1017, 117), 1018, 110), 1019, 99), 1020, 116), 1021, 105), 1022, 111), 1023, 110), 1024, 61), 1025, 49), 1026, 10), 1027, 86), 1028, 76), 1029, 65), 1030, 78), 1031, 73), 1032, 100), 1033, 61), 1034, 49), 1035, 48), 1036, 10), 1037, 81), 1038, 117), 1039, 97), 1040, 108), 1041, 105), 1042, 116), 1043, 121), 1044, 79), 1045, 102), 1046, 83), 1047, 101), 1048, 114), 1049, 118), 1050, 105), 1051, 99), 1052, 101), 1053, 61), 1054, 53), 1055, 10), 1056, 86), 1057, 76), 1058, 65), 1059, 78), 1060, 80), 1061, 114), 1062, 111), 1063, 116), 1064, 111), 1065, 99), 1066, 111), 1067, 108), 1068, 61), 1069, 56), 1070, 48), 1071, 50), 1072, 46), 1073, 49), 1074, 97), 1075, 100), 1076, 10), 1077, 77), 1078, 65), 1079, 67), 1080, 83), 1081, 112), 1082, 111), 1083, 111), 1084, 102), 1085, 67), 1086, 104), 1087, 101), 1088, 99), 1089, 107), 1090, 61), 1091, 121), 1092, 101), 1093, 115), 1094, 10), 1095, 81), 1096, 117), 1097, 101), 1098, 114), 1099, 121), 1100, 82), 1101, 101), 1102, 99), 1103, 101), 1104, 105), 1105, 118), 1106, 101), 1107, 83), 1108, 105), 1109, 100), 1110, 101), 1111, 83), 1112, 99), 1113, 97), 1114, 108), 1115, 105), 1116, 110), 1117, 103), 1118, 61), 1119, 48), 1120, 10), 1121, 84), 1122, 114), 1123, 117), 1124, 115), 1125, 116), 1126, 61), 1127, 49), 1128, 10), 1129, 76), 1130, 105), 1131, 110), 1132, 107), 1133, 83), 1134, 116), 1135, 97), 1136, 116), 1137, 101), 1138, 61), 1139, 97), 1140, 117), 1141, 116), 1142, 111), 1143, 10), 1144, 77), 1145, 65), 1146, 67), 1147, 65), 1148, 100), 1149, 100), 1150, 114), 1151, 101), 1152, 115), 1153, 115), 1154, 61), 1155, 68), 1156, 69), 1157, 58), 1158, 65), 1159, 68), 1160, 58), 1161, 66), 1162, 69), 1163, 58), 1164, 69), 1165, 70), 1166, 58), 1167, 48), 1168, 48), 1169, 58), 1170, 48), 1171, 49), 1172, 10);
fn run_v23(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 173, init_parser(load_v23(s)), 0)), 1);

fn load_v24(s: ints) -> ints = s;
fn run_v24(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 0, init_parser(load_v24(s)), 0)), 0);

fn load_v25(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 35), 1001, 32), 1002, 111), 1003, 110), 1004, 108), 1005, 121), 1006, 32), 1007, 99), 1008, 111), 1009, 109), 1010, 109), 1011, 101), 1012, 110), 1013, 116), 1014, 10);
fn run_v25(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 15, init_parser(load_v25(s)), 0)), 0);

fn load_v26(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 59), 1001, 32), 1002, 111), 1003, 110), 1004, 108), 1005, 121), 1006, 32), 1007, 115), 1008, 101), 1009, 109), 1010, 105), 1011, 10);
fn run_v26(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 12, init_parser(load_v26(s)), 0)), 0);

fn load_v27(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 86), 1001, 105), 1002, 114), 1003, 116), 1004, 117), 1005, 97), 1006, 108), 1007, 70), 1008, 117), 1009, 110), 1010, 99), 1011, 116), 1012, 105), 1013, 111), 1014, 110), 1015, 61), 1016, 48), 1017, 10);
fn run_v27(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 18, init_parser(load_v27(s)), 0)), 0);

fn load_v28(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 91), 1001, 79), 1002, 116), 1003, 104), 1004, 101), 1005, 114), 1006, 93), 1007, 10), 1008, 86), 1009, 105), 1010, 114), 1011, 116), 1012, 117), 1013, 97), 1014, 108), 1015, 70), 1016, 117), 1017, 110), 1018, 99), 1019, 116), 1020, 105), 1021, 111), 1022, 110), 1023, 61), 1024, 48), 1025, 10);
fn run_v28(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 26, init_parser(load_v28(s)), 0)), 0);

fn load_v29(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 91), 1001, 83), 1002, 82), 1003, 45), 1004, 73), 1005, 79), 1006, 86), 1007, 93), 1008, 10), 1009, 91), 1010, 83), 1011, 82), 1012, 45), 1013, 73), 1014, 79), 1015, 86), 1016, 93), 1017, 10);
fn run_v29(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 18, init_parser(load_v29(s)), 0)), 0);

fn load_v30(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 91), 1001, 83), 1002, 82), 1003, 45), 1004, 73), 1005, 79), 1006, 86), 1007, 10), 1008, 86), 1009, 105), 1010, 114), 1011, 116), 1012, 117), 1013, 97), 1014, 108), 1015, 70), 1016, 117), 1017, 110), 1018, 99), 1019, 116), 1020, 105), 1021, 111), 1022, 110), 1023, 61), 1024, 48), 1025, 10);
fn run_v30(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 26, init_parser(load_v30(s)), 0)), 0);

fn load_v31(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 91), 1001, 83), 1002, 82), 1003, 45), 1004, 73), 1005, 79), 1006, 86), 1007, 93), 1008, 120), 1009, 10), 1010, 86), 1011, 105), 1012, 114), 1013, 116), 1014, 117), 1015, 97), 1016, 108), 1017, 70), 1018, 117), 1019, 110), 1020, 99), 1021, 116), 1022, 105), 1023, 111), 1024, 110), 1025, 61), 1026, 48), 1027, 10);
fn run_v31(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 28, init_parser(load_v31(s)), 0)), 0);

fn load_v32(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 91), 1001, 83), 1002, 82), 1003, 45), 1004, 73), 1005, 79), 1006, 86), 1007, 93), 1008, 10), 1009, 85), 1010, 110), 1011, 107), 1012, 110), 1013, 111), 1014, 119), 1015, 110), 1016, 75), 1017, 101), 1018, 121), 1019, 61), 1020, 49), 1021, 10);
fn run_v32(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 22, init_parser(load_v32(s)), 0)), 0);

fn load_v33(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 91), 1001, 83), 1002, 82), 1003, 45), 1004, 73), 1005, 79), 1006, 86), 1007, 93), 1008, 10), 1009, 78), 1010, 79), 1011, 69), 1012, 81), 1013, 85), 1014, 65), 1015, 76), 1016, 83), 1017, 10);
fn run_v33(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 18, init_parser(load_v33(s)), 0)), 0);

fn load_v34(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 91), 1001, 83), 1002, 82), 1003, 45), 1004, 73), 1005, 79), 1006, 86), 1007, 93), 1008, 10), 1009, 61), 1010, 49), 1011, 50), 1012, 51), 1013, 10);
fn run_v34(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 14, init_parser(load_v34(s)), 0)), 0);

fn load_v35(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 91), 1001, 83), 1002, 82), 1003, 45), 1004, 73), 1005, 79), 1006, 86), 1007, 93), 1008, 10), 1009, 86), 1010, 105), 1011, 114), 1012, 116), 1013, 117), 1014, 97), 1015, 108), 1016, 70), 1017, 117), 1018, 110), 1019, 99), 1020, 116), 1021, 105), 1022, 111), 1023, 110), 1024, 61), 1025, 10);
fn run_v35(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 26, init_parser(load_v35(s)), 0)), 0);

fn load_v36(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 91), 1001, 83), 1002, 82), 1003, 45), 1004, 73), 1005, 79), 1006, 86), 1007, 93), 1008, 10), 1009, 86), 1010, 105), 1011, 114), 1012, 116), 1013, 117), 1014, 97), 1015, 108), 1016, 70), 1017, 117), 1018, 110), 1019, 99), 1020, 116), 1021, 105), 1022, 111), 1023, 110), 1024, 61), 1025, 50), 1026, 53), 1027, 54), 1028, 10);
fn run_v36(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 29, init_parser(load_v36(s)), 0)), 0);

fn load_v37(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 91), 1001, 83), 1002, 82), 1003, 45), 1004, 73), 1005, 79), 1006, 86), 1007, 93), 1008, 10), 1009, 86), 1010, 76), 1011, 65), 1012, 78), 1013, 73), 1014, 100), 1015, 61), 1016, 52), 1017, 48), 1018, 57), 1019, 53), 1020, 10);
fn run_v37(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 21, init_parser(load_v37(s)), 0)), 0);

fn load_v38(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 91), 1001, 83), 1002, 82), 1003, 45), 1004, 73), 1005, 79), 1006, 86), 1007, 93), 1008, 10), 1009, 81), 1010, 117), 1011, 97), 1012, 108), 1013, 105), 1014, 116), 1015, 121), 1016, 79), 1017, 102), 1018, 83), 1019, 101), 1020, 114), 1021, 118), 1022, 105), 1023, 99), 1024, 101), 1025, 61), 1026, 56), 1027, 10);
fn run_v38(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 28, init_parser(load_v38(s)), 0)), 0);

fn load_v39(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 91), 1001, 83), 1002, 82), 1003, 45), 1004, 73), 1005, 79), 1006, 86), 1007, 93), 1008, 10), 1009, 86), 1010, 76), 1011, 65), 1012, 78), 1013, 80), 1014, 114), 1015, 111), 1016, 116), 1017, 111), 1018, 99), 1019, 111), 1020, 108), 1021, 61), 1022, 56), 1023, 48), 1024, 50), 1025, 46), 1026, 51), 1027, 10);
fn run_v39(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 28, init_parser(load_v39(s)), 0)), 0);

fn load_v40(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 91), 1001, 83), 1002, 82), 1003, 45), 1004, 73), 1005, 79), 1006, 86), 1007, 93), 1008, 10), 1009, 77), 1010, 65), 1011, 67), 1012, 83), 1013, 112), 1014, 111), 1015, 111), 1016, 102), 1017, 67), 1018, 104), 1019, 101), 1020, 99), 1021, 107), 1022, 61), 1023, 109), 1024, 97), 1025, 121), 1026, 98), 1027, 101), 1028, 10);
fn run_v40(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 29, init_parser(load_v40(s)), 0)), 0);

fn load_v41(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 91), 1001, 83), 1002, 82), 1003, 45), 1004, 73), 1005, 79), 1006, 86), 1007, 93), 1008, 10), 1009, 84), 1010, 114), 1011, 117), 1012, 115), 1013, 116), 1014, 61), 1015, 50), 1016, 10);
fn run_v41(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 17, init_parser(load_v41(s)), 0)), 0);

fn load_v42(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 91), 1001, 83), 1002, 82), 1003, 45), 1004, 73), 1005, 79), 1006, 86), 1007, 93), 1008, 10), 1009, 76), 1010, 105), 1011, 110), 1012, 107), 1013, 83), 1014, 116), 1015, 97), 1016, 116), 1017, 101), 1018, 61), 1019, 117), 1020, 112), 1021, 10);
fn run_v42(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 22, init_parser(load_v42(s)), 0)), 0);

fn load_v43(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 91), 1001, 83), 1002, 82), 1003, 45), 1004, 73), 1005, 79), 1006, 86), 1007, 93), 1008, 10), 1009, 77), 1010, 65), 1011, 67), 1012, 65), 1013, 100), 1014, 100), 1015, 114), 1016, 101), 1017, 115), 1018, 115), 1019, 61), 1020, 48), 1021, 48), 1022, 58), 1023, 49), 1024, 49), 1025, 58), 1026, 50), 1027, 50), 1028, 58), 1029, 51), 1030, 51), 1031, 58), 1032, 52), 1033, 52), 1034, 10);
fn run_v43(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 35, init_parser(load_v43(s)), 0)), 0);

fn load_v44(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 91), 1001, 83), 1002, 82), 1003, 45), 1004, 73), 1005, 79), 1006, 86), 1007, 93), 1008, 10), 1009, 77), 1010, 65), 1011, 67), 1012, 65), 1013, 100), 1014, 100), 1015, 114), 1016, 101), 1017, 115), 1018, 115), 1019, 61), 1020, 71), 1021, 71), 1022, 58), 1023, 49), 1024, 49), 1025, 58), 1026, 50), 1027, 50), 1028, 58), 1029, 51), 1030, 51), 1031, 58), 1032, 52), 1033, 52), 1034, 58), 1035, 53), 1036, 53), 1037, 10);
fn run_v44(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 38, init_parser(load_v44(s)), 0)), 0);

fn load_v45(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 91), 1001, 83), 1002, 82), 1003, 45), 1004, 73), 1005, 79), 1006, 86), 1007, 93), 1008, 10), 1009, 86), 1010, 105), 1011, 114), 1012, 116), 1013, 117), 1014, 97), 1015, 108), 1016, 70), 1017, 117), 1018, 110), 1019, 99), 1020, 116), 1021, 105), 1022, 111), 1023, 110), 1024, 61), 1025, 49), 1026, 10), 1027, 86), 1028, 105), 1029, 114), 1030, 116), 1031, 117), 1032, 97), 1033, 108), 1034, 70), 1035, 117), 1036, 110), 1037, 99), 1038, 116), 1039, 105), 1040, 111), 1041, 110), 1042, 61), 1043, 50), 1044, 10);
fn run_v45(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 45, init_parser(load_v45(s)), 0)), 0);

fn finalize_summary(s: ints) -> ints =
  g(s, 1) == 46 ? (g(s, 2) == 0 ? ss(s, 4, 1) : ss(s, 4, 0)) : ss(s, 4, 0);
fn main(s: ints) -> ints =
  let s0 = ss(ss(ss(ss(s, 0, 1397901647), 1, 0), 2, 0), 3, 46) in
  let sv1 = run_v0(s0) in
  let sv2 = run_v1(sv1) in
  let sv3 = run_v2(sv2) in
  let sv4 = run_v3(sv3) in
  let sv5 = run_v4(sv4) in
  let sv6 = run_v5(sv5) in
  let sv7 = run_v6(sv6) in
  let sv8 = run_v7(sv7) in
  let sv9 = run_v8(sv8) in
  let sv10 = run_v9(sv9) in
  let sv11 = run_v10(sv10) in
  let sv12 = run_v11(sv11) in
  let sv13 = run_v12(sv12) in
  let sv14 = run_v13(sv13) in
  let sv15 = run_v14(sv14) in
  let sv16 = run_v15(sv15) in
  let sv17 = run_v16(sv16) in
  let sv18 = run_v17(sv17) in
  let sv19 = run_v18(sv18) in
  let sv20 = run_v19(sv19) in
  let sv21 = run_v20(sv20) in
  let sv22 = run_v21(sv21) in
  let sv23 = run_v22(sv22) in
  let sv24 = run_v23(sv23) in
  let sv25 = run_v24(sv24) in
  let sv26 = run_v25(sv25) in
  let sv27 = run_v26(sv26) in
  let sv28 = run_v27(sv27) in
  let sv29 = run_v28(sv28) in
  let sv30 = run_v29(sv29) in
  let sv31 = run_v30(sv30) in
  let sv32 = run_v31(sv31) in
  let sv33 = run_v32(sv32) in
  let sv34 = run_v33(sv33) in
  let sv35 = run_v34(sv34) in
  let sv36 = run_v35(sv35) in
  let sv37 = run_v36(sv36) in
  let sv38 = run_v37(sv37) in
  let sv39 = run_v38(sv38) in
  let sv40 = run_v39(sv39) in
  let sv41 = run_v40(sv40) in
  let sv42 = run_v41(sv41) in
  let sv43 = run_v42(sv42) in
  let sv44 = run_v43(sv43) in
  let sv45 = run_v44(sv44) in
  let sv46 = run_v45(sv45) in
  finalize_summary(sv46);
