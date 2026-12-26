fn g(s: ints, i: int) -> int = ints_get(s, i, 0);
fn ss(s: ints, i: int, v: int) -> ints = ints_set(s, i, v);
fn is_ws(c: int) -> int = c == 32 ? 1 : (c == 9 ? 1 : 0);
fn is_key_char(c: int) -> int = c == 95 ? 1 : (c >= 65 ? (c <= 90 ? 1 : 0) : 0);
fn is_digit(c: int) -> int = c >= 48 ? (c <= 57 ? 1 : 0) : 0;
fn is_lower(c: int) -> int = c >= 97 ? (c <= 122 ? 1 : 0) : 0;
fn is_upper(c: int) -> int = c >= 65 ? (c <= 90 ? 1 : 0) : 0;
fn is_id_char(c: int) -> int = c == 95 ? 1 : (c == 45 ? 1 : (c == 46 ? 1 : (is_lower(c) == 1 ? 1 : is_digit(c))));
fn is_ver_char(c: int) -> int = c == 95 ? 1 : (c == 45 ? 1 : (c == 46 ? 1 : (c == 43 ? 1 : (is_lower(c) == 1 ? 1 : (is_upper(c) == 1 ? 1 : is_digit(c))))));
fn is_arch_char(c: int) -> int = c == 95 ? 1 : (c == 45 ? 1 : (is_lower(c) == 1 ? 1 : is_digit(c)));
fn is_bool_char(c: int) -> int = is_lower(c) == 1 ? 1 : is_digit(c);

fn k_id(s: ints, ln: int) -> int = ln == 2 ? ((g(s, 100) == 73 ? ((g(s, 101) == 68 ? (1) : 0)) : 0)) : 0;
fn k_vid(s: ints, ln: int) -> int = ln == 10 ? ((g(s, 100) == 86 ? ((g(s, 101) == 69 ? ((g(s, 102) == 82 ? ((g(s, 103) == 83 ? ((g(s, 104) == 73 ? ((g(s, 105) == 79 ? ((g(s, 106) == 78 ? ((g(s, 107) == 95 ? ((g(s, 108) == 73 ? ((g(s, 109) == 68 ? (1) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0;
fn k_slvl(s: ints, ln: int) -> int = ln == 12 ? ((g(s, 100) == 83 ? ((g(s, 101) == 89 ? ((g(s, 102) == 83 ? ((g(s, 103) == 69 ? ((g(s, 104) == 88 ? ((g(s, 105) == 84 ? ((g(s, 106) == 95 ? ((g(s, 107) == 76 ? ((g(s, 108) == 69 ? ((g(s, 109) == 86 ? ((g(s, 110) == 69 ? ((g(s, 111) == 76 ? (1) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0;
fn k_clvl(s: ints, ln: int) -> int = ln == 13 ? ((g(s, 100) == 67 ? ((g(s, 101) == 79 ? ((g(s, 102) == 78 ? ((g(s, 103) == 70 ? ((g(s, 104) == 69 ? ((g(s, 105) == 88 ? ((g(s, 106) == 84 ? ((g(s, 107) == 95 ? ((g(s, 108) == 76 ? ((g(s, 109) == 69 ? ((g(s, 110) == 86 ? ((g(s, 111) == 69 ? ((g(s, 112) == 76 ? (1) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0;
fn k_arch(s: ints, ln: int) -> int = ln == 12 ? ((g(s, 100) == 65 ? ((g(s, 101) == 82 ? ((g(s, 102) == 67 ? ((g(s, 103) == 72 ? ((g(s, 104) == 73 ? ((g(s, 105) == 84 ? ((g(s, 106) == 69 ? ((g(s, 107) == 67 ? ((g(s, 108) == 84 ? ((g(s, 109) == 85 ? ((g(s, 110) == 82 ? ((g(s, 111) == 69 ? (1) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0;
fn k_erm(s: ints, ln: int) -> int = ln == 24 ? ((g(s, 100) == 69 ? ((g(s, 101) == 88 ? ((g(s, 102) == 84 ? ((g(s, 103) == 69 ? ((g(s, 104) == 78 ? ((g(s, 105) == 83 ? ((g(s, 106) == 73 ? ((g(s, 107) == 79 ? ((g(s, 108) == 78 ? ((g(s, 109) == 95 ? ((g(s, 110) == 82 ? ((g(s, 111) == 69 ? ((g(s, 112) == 76 ? ((g(s, 113) == 79 ? ((g(s, 114) == 65 ? ((g(s, 115) == 68 ? ((g(s, 116) == 95 ? ((g(s, 117) == 77 ? ((g(s, 118) == 65 ? ((g(s, 119) == 78 ? ((g(s, 120) == 65 ? ((g(s, 121) == 71 ? ((g(s, 122) == 69 ? ((g(s, 123) == 82 ? (1) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0;
fn match_key(s: ints, ln: int) -> int =
  k_id(s, ln) == 1 ? 0 : (k_vid(s, ln) == 1 ? 1 : (k_slvl(s, ln) == 1 ? 2 :
  (k_clvl(s, ln) == 1 ? 3 : (k_arch(s, ln) == 1 ? 4 : (k_erm(s, ln) == 1 ? 5 : -1)))));

fn a_x86_64(s: ints, ln: int) -> int = ln == 6 ? ((g(s, 200) == 120 ? ((g(s, 201) == 56 ? ((g(s, 202) == 54 ? ((g(s, 203) == 45 ? ((g(s, 204) == 54 ? ((g(s, 205) == 52 ? (1) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0;
fn a_arm64(s: ints, ln: int) -> int = ln == 5 ? ((g(s, 200) == 97 ? ((g(s, 201) == 114 ? ((g(s, 202) == 109 ? ((g(s, 203) == 54 ? ((g(s, 204) == 52 ? (1) : 0)) : 0)) : 0)) : 0)) : 0)) : 0;
fn a_arm(s: ints, ln: int) -> int = ln == 3 ? ((g(s, 200) == 97 ? ((g(s, 201) == 114 ? ((g(s, 202) == 109 ? (1) : 0)) : 0)) : 0)) : 0;
fn a_riscv64(s: ints, ln: int) -> int = ln == 7 ? ((g(s, 200) == 114 ? ((g(s, 201) == 105 ? ((g(s, 202) == 115 ? ((g(s, 203) == 99 ? ((g(s, 204) == 118 ? ((g(s, 205) == 54 ? ((g(s, 206) == 52 ? (1) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0;
fn a_s390x(s: ints, ln: int) -> int = ln == 5 ? ((g(s, 200) == 115 ? ((g(s, 201) == 51 ? ((g(s, 202) == 57 ? ((g(s, 203) == 48 ? ((g(s, 204) == 120 ? (1) : 0)) : 0)) : 0)) : 0)) : 0)) : 0;
fn a_ppc64_le(s: ints, ln: int) -> int = ln == 8 ? ((g(s, 200) == 112 ? ((g(s, 201) == 112 ? ((g(s, 202) == 99 ? ((g(s, 203) == 54 ? ((g(s, 204) == 52 ? ((g(s, 205) == 45 ? ((g(s, 206) == 108 ? ((g(s, 207) == 101 ? (1) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0;
fn a_x86(s: ints, ln: int) -> int = ln == 3 ? ((g(s, 200) == 120 ? ((g(s, 201) == 56 ? ((g(s, 202) == 54 ? (1) : 0)) : 0)) : 0)) : 0;
fn a_mips64_le(s: ints, ln: int) -> int = ln == 9 ? ((g(s, 200) == 109 ? ((g(s, 201) == 105 ? ((g(s, 202) == 112 ? ((g(s, 203) == 115 ? ((g(s, 204) == 54 ? ((g(s, 205) == 52 ? ((g(s, 206) == 45 ? ((g(s, 207) == 108 ? ((g(s, 208) == 101 ? (1) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0;
fn a_loong(s: ints, ln: int) -> int = ln == 11 ? ((g(s, 200) == 108 ? ((g(s, 201) == 111 ? ((g(s, 202) == 111 ? ((g(s, 203) == 110 ? ((g(s, 204) == 103 ? ((g(s, 205) == 97 ? ((g(s, 206) == 114 ? ((g(s, 207) == 99 ? ((g(s, 208) == 104 ? ((g(s, 209) == 54 ? ((g(s, 210) == 52 ? (1) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0;
fn a_any(s: ints, ln: int) -> int = ln == 4 ? ((g(s, 200) == 95 ? ((g(s, 201) == 97 ? ((g(s, 202) == 110 ? ((g(s, 203) == 121 ? (1) : 0)) : 0)) : 0)) : 0)) : 0;
fn match_arch(s: ints, ln: int) -> int =
  a_x86_64(s, ln) == 1 ? 1 : (a_arm64(s, ln) == 1 ? 1 : (a_arm(s, ln) == 1 ? 1 :
  (a_riscv64(s, ln) == 1 ? 1 : (a_s390x(s, ln) == 1 ? 1 : (a_ppc64_le(s, ln) == 1 ? 1 :
  (a_x86(s, ln) == 1 ? 1 : (a_mips64_le(s, ln) == 1 ? 1 : (a_loong(s, ln) == 1 ? 1 :
  (a_any(s, ln) == 1 ? 1 : 0)))))))));

fn b_0(s: ints, ln: int) -> int = ln == 1 ? ((g(s, 200) == 48 ? (1) : 0)) : 0;
fn b_1(s: ints, ln: int) -> int = ln == 1 ? ((g(s, 200) == 49 ? (1) : 0)) : 0;
fn b_yes(s: ints, ln: int) -> int = ln == 3 ? ((g(s, 200) == 121 ? ((g(s, 201) == 101 ? ((g(s, 202) == 115 ? (1) : 0)) : 0)) : 0)) : 0;
fn b_no(s: ints, ln: int) -> int = ln == 2 ? ((g(s, 200) == 110 ? ((g(s, 201) == 111 ? (1) : 0)) : 0)) : 0;
fn b_true(s: ints, ln: int) -> int = ln == 4 ? ((g(s, 200) == 116 ? ((g(s, 201) == 114 ? ((g(s, 202) == 117 ? ((g(s, 203) == 101 ? (1) : 0)) : 0)) : 0)) : 0)) : 0;
fn b_false(s: ints, ln: int) -> int = ln == 5 ? ((g(s, 200) == 102 ? ((g(s, 201) == 97 ? ((g(s, 202) == 108 ? ((g(s, 203) == 115 ? ((g(s, 204) == 101 ? (1) : 0)) : 0)) : 0)) : 0)) : 0)) : 0;
fn match_bool(s: ints, ln: int) -> int =
  b_0(s, ln) == 1 ? 1 : (b_1(s, ln) == 1 ? 1 : (b_yes(s, ln) == 1 ? 1 :
  (b_no(s, ln) == 1 ? 1 : (b_true(s, ln) == 1 ? 1 : (b_false(s, ln) == 1 ? 1 : 0)))));

fn bit_of(k: int) -> int =
  k == 0 ? 1 : (k == 1 ? 2 : (k == 2 ? 4 : (k == 3 ? 8 : (k == 4 ? 16 : (k == 5 ? 32 : 0)))));

fn has_bit(mask: int, k: int) -> int =
  k == 0 ? (mask - (mask / 2) * 2) :
  (k == 1 ? ((mask / 2) - ((mask / 2) / 2) * 2) :
  (k == 2 ? ((mask / 4) - ((mask / 4) / 2) * 2) :
  (k == 3 ? ((mask / 8) - ((mask / 8) / 2) * 2) :
  (k == 4 ? ((mask / 16) - ((mask / 16) / 2) * 2) :
  (k == 5 ? ((mask / 32) - ((mask / 32) / 2) * 2) : 1)))));

fn reset_line(s: ints) -> ints =
  ss(ss(ss(ss(ss(ss(ss(s, 17, 0), 18, 0), 20, 0), 21, 0), 23, -1), 24, 1), 26, 0);

fn commit_kv(s: ints, kid: int, mask: int, ne: int) -> ints =
  reset_line(ss(ss(s, 22, mask + bit_of(kid)), 25, ne + 1));

fn check_kv_val(s: ints, kid: int, vlen: int, mask: int, ne: int) -> ints =
  kid == 4 ? (match_arch(s, vlen) == 1 ? commit_kv(s, kid, mask, ne) : ss(s, 27, 1)) :
  (kid == 5 ? (match_bool(s, vlen) == 1 ? commit_kv(s, kid, mask, ne) : ss(s, 27, 1)) :
  commit_kv(s, kid, mask, ne));

fn finish_kv(s: ints, kid: int, vlen: int, vok: int, mask: int, ne: int) -> ints =
  vlen == 0 ? ss(s, 27, 1) :
  (vok == 0 ? ss(s, 27, 1) :
  (kid < 0 ? ss(s, 27, 1) :
  (has_bit(mask, kid) == 1 ? ss(s, 27, 1) : check_kv_val(s, kid, vlen, mask, ne))));

fn finalize_line(s: ints) -> ints =
  g(s, 27) == 1 ? s :
  (g(s, 17) == 0 ? reset_line(s) :
  (g(s, 17) == 1 ? reset_line(s) :
  (g(s, 17) == 4 ? (g(s, 21) != 0 ? ss(s, 27, 1) : finish_kv(s, g(s, 23), g(s, 20), g(s, 24), g(s, 22), g(s, 25))) :
  (g(s, 17) == 5 ? finish_kv(s, g(s, 23), g(s, 20), g(s, 24), g(s, 22), g(s, 25)) : ss(s, 27, 1)))));

fn val_char_ok(kid: int, c: int) -> int =
  kid == 0 ? is_id_char(c) :
  (kid == 1 ? is_ver_char(c) :
  (kid == 2 ? is_ver_char(c) :
  (kid == 3 ? is_ver_char(c) :
  (kid == 4 ? is_arch_char(c) :
  (kid == 5 ? is_bool_char(c) : 0)))));

fn step_mode0(s: ints, c: int) -> ints =
  is_ws(c) == 1 ? s :
  (c == 35 ? ss(s, 17, 1) :
  (is_key_char(c) == 1 ? ss(ss(ss(s, 100, c), 18, 1), 17, 2) : ss(s, 27, 1)));

fn step_mode2_eq(s: ints, mk: int) -> ints =
  mk < 0 ? ss(s, 27, 1) : ss(ss(ss(ss(s, 23, mk), 17, 3), 20, 0), 21, 0);

fn step_mode2(s: ints, c: int, klen: int) -> ints =
  is_key_char(c) == 1 ? (klen >= 60 ? ss(s, 27, 1) : ss(ss(s, 100 + klen, c), 18, klen + 1)) :
  (c == 61 ? step_mode2_eq(s, match_key(s, klen)) : ss(s, 27, 1));

fn step_mode3(s: ints, c: int, kid: int) -> ints =
  c == 34 ? ss(ss(s, 21, 34), 17, 4) :
  (c == 39 ? ss(ss(s, 21, 39), 17, 4) :
  (val_char_ok(kid, c) == 1 ? ss(ss(ss(s, 200, c), 20, 1), 17, 4) : ss(s, 27, 1)));

fn step_mode4_q(s: ints, c: int, qch: int, kid: int, vlen: int) -> ints =
  c == qch ? ss(s, 17, 5) :
  (vlen >= 60 ? ss(s, 27, 1) :
  (val_char_ok(kid, c) == 1 ? ss(ss(s, 200 + vlen, c), 20, vlen + 1) : ss(ss(s, 24, 0), 27, 1)));

fn step_mode4(s: ints, c: int, qch: int, kid: int, vlen: int) -> ints =
  qch != 0 ? step_mode4_q(s, c, qch, kid, vlen) :
  (vlen >= 60 ? ss(s, 27, 1) :
  (val_char_ok(kid, c) == 1 ? ss(ss(s, 200 + vlen, c), 20, vlen + 1) : ss(ss(s, 24, 0), 27, 1)));

fn step_active(s: ints, c: int) -> ints =
  g(s, 17) == 1 ? s :
  (g(s, 17) == 0 ? step_mode0(s, c) :
  (g(s, 17) == 2 ? step_mode2(s, c, g(s, 18)) :
  (g(s, 17) == 3 ? step_mode3(s, c, g(s, 23)) :
  (g(s, 17) == 4 ? step_mode4(s, c, g(s, 21), g(s, 23), g(s, 20)) : ss(s, 27, 1)))));

fn step_byte(s: ints, i: int, _p: int) -> ints =
  g(s, 27) == 1 ? s :
  (g(s, 26) == 1 ? (g(s, 1000 + i) == 10 ? finalize_line(s) : ss(s, 27, 1)) :
  (g(s, 1000 + i) == 13 ? ss(s, 26, 1) :
  (g(s, 1000 + i) == 10 ? finalize_line(s) : step_active(s, g(s, 1000 + i)))));

fn init_parser(s: ints) -> ints =
  ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(s, 17, 0), 18, 0), 20, 0), 21, 0), 22, 0), 23, -1), 24, 1), 25, 0), 26, 0), 27, 0);

fn finish_doc_inner(s: ints) -> ints =
  g(s, 27) == 0 ? (g(s, 25) > 0 ? ss(s, 79, 1) : ss(s, 79, 0)) : ss(s, 79, 0);
fn finish_doc(s: ints) -> ints =
  finish_doc_inner(g(s, 26) == 1 ? ss(s, 27, 1) : finalize_line(s));

fn tally(s: ints, expected: int) -> ints =
  g(s, 79) == expected ? ss(s, 1, g(s, 1) + 1) : ss(s, 2, g(s, 2) + 1);

fn load_v0(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 73), 1001, 68), 1002, 61), 1003, 109), 1004, 121), 1005, 99), 1006, 111), 1007, 110), 1008, 102), 1009, 10);
fn run_v0(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 10, init_parser(load_v0(s)), 0)), 1);

fn load_v1(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 73), 1001, 68), 1002, 61), 1003, 109), 1004, 121), 1005, 45), 1006, 99), 1007, 111), 1008, 110), 1009, 102), 1010, 95), 1011, 49), 1012, 46), 1013, 48), 1014, 10);
fn run_v1(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 15, init_parser(load_v1(s)), 0)), 1);

fn load_v2(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 73), 1001, 68), 1002, 61), 1003, 111), 1004, 114), 1005, 103), 1006, 46), 1007, 101), 1008, 120), 1009, 97), 1010, 109), 1011, 112), 1012, 108), 1013, 101), 1014, 46), 1015, 99), 1016, 111), 1017, 110), 1018, 102), 1019, 101), 1020, 120), 1021, 116), 1022, 10);
fn run_v2(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 23, init_parser(load_v2(s)), 0)), 1);

fn load_v3(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 73), 1001, 68), 1002, 61), 1003, 34), 1004, 109), 1005, 121), 1006, 99), 1007, 111), 1008, 110), 1009, 102), 1010, 34), 1011, 10);
fn run_v3(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 12, init_parser(load_v3(s)), 0)), 1);

fn load_v4(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 73), 1001, 68), 1002, 61), 1003, 39), 1004, 109), 1005, 121), 1006, 99), 1007, 111), 1008, 110), 1009, 102), 1010, 39), 1011, 10);
fn run_v4(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 12, init_parser(load_v4(s)), 0)), 1);

fn load_v5(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 86), 1001, 69), 1002, 82), 1003, 83), 1004, 73), 1005, 79), 1006, 78), 1007, 95), 1008, 73), 1009, 68), 1010, 61), 1011, 49), 1012, 46), 1013, 48), 1014, 10);
fn run_v5(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 15, init_parser(load_v5(s)), 0)), 1);

fn load_v6(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 86), 1001, 69), 1002, 82), 1003, 83), 1004, 73), 1005, 79), 1006, 78), 1007, 95), 1008, 73), 1009, 68), 1010, 61), 1011, 50), 1012, 48), 1013, 50), 1014, 54), 1015, 46), 1016, 49), 1017, 50), 1018, 45), 1019, 114), 1020, 99), 1021, 49), 1022, 43), 1023, 98), 1024, 50), 1025, 10);
fn run_v6(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 26, init_parser(load_v6(s)), 0)), 1);

fn load_v7(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 83), 1001, 89), 1002, 83), 1003, 69), 1004, 88), 1005, 84), 1006, 95), 1007, 76), 1008, 69), 1009, 86), 1010, 69), 1011, 76), 1012, 61), 1013, 49), 1014, 46), 1015, 48), 1016, 10);
fn run_v7(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 17, init_parser(load_v7(s)), 0)), 1);

fn load_v8(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 67), 1001, 79), 1002, 78), 1003, 70), 1004, 69), 1005, 88), 1006, 84), 1007, 95), 1008, 76), 1009, 69), 1010, 86), 1011, 69), 1012, 76), 1013, 61), 1014, 50), 1015, 46), 1016, 49), 1017, 10);
fn run_v8(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 18, init_parser(load_v8(s)), 0)), 1);

fn load_v9(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 67), 1001, 79), 1002, 78), 1003, 70), 1004, 69), 1005, 88), 1006, 84), 1007, 95), 1008, 76), 1009, 69), 1010, 86), 1011, 69), 1012, 76), 1013, 61), 1014, 34), 1015, 50), 1016, 53), 1017, 54), 1018, 46), 1019, 48), 1020, 34), 1021, 10);
fn run_v9(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 22, init_parser(load_v9(s)), 0)), 1);

fn load_v10(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 65), 1001, 82), 1002, 67), 1003, 72), 1004, 73), 1005, 84), 1006, 69), 1007, 67), 1008, 84), 1009, 85), 1010, 82), 1011, 69), 1012, 61), 1013, 120), 1014, 56), 1015, 54), 1016, 45), 1017, 54), 1018, 52), 1019, 10);
fn run_v10(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 20, init_parser(load_v10(s)), 0)), 1);

fn load_v11(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 65), 1001, 82), 1002, 67), 1003, 72), 1004, 73), 1005, 84), 1006, 69), 1007, 67), 1008, 84), 1009, 85), 1010, 82), 1011, 69), 1012, 61), 1013, 97), 1014, 114), 1015, 109), 1016, 54), 1017, 52), 1018, 10);
fn run_v11(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 19, init_parser(load_v11(s)), 0)), 1);

fn load_v12(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 65), 1001, 82), 1002, 67), 1003, 72), 1004, 73), 1005, 84), 1006, 69), 1007, 67), 1008, 84), 1009, 85), 1010, 82), 1011, 69), 1012, 61), 1013, 97), 1014, 114), 1015, 109), 1016, 10);
fn run_v12(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 17, init_parser(load_v12(s)), 0)), 1);

fn load_v13(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 65), 1001, 82), 1002, 67), 1003, 72), 1004, 73), 1005, 84), 1006, 69), 1007, 67), 1008, 84), 1009, 85), 1010, 82), 1011, 69), 1012, 61), 1013, 114), 1014, 105), 1015, 115), 1016, 99), 1017, 118), 1018, 54), 1019, 52), 1020, 10);
fn run_v13(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 21, init_parser(load_v13(s)), 0)), 1);

fn load_v14(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 65), 1001, 82), 1002, 67), 1003, 72), 1004, 73), 1005, 84), 1006, 69), 1007, 67), 1008, 84), 1009, 85), 1010, 82), 1011, 69), 1012, 61), 1013, 115), 1014, 51), 1015, 57), 1016, 48), 1017, 120), 1018, 10);
fn run_v14(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 19, init_parser(load_v14(s)), 0)), 1);

fn load_v15(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 65), 1001, 82), 1002, 67), 1003, 72), 1004, 73), 1005, 84), 1006, 69), 1007, 67), 1008, 84), 1009, 85), 1010, 82), 1011, 69), 1012, 61), 1013, 112), 1014, 112), 1015, 99), 1016, 54), 1017, 52), 1018, 45), 1019, 108), 1020, 101), 1021, 10);
fn run_v15(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 22, init_parser(load_v15(s)), 0)), 1);

fn load_v16(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 65), 1001, 82), 1002, 67), 1003, 72), 1004, 73), 1005, 84), 1006, 69), 1007, 67), 1008, 84), 1009, 85), 1010, 82), 1011, 69), 1012, 61), 1013, 95), 1014, 97), 1015, 110), 1016, 121), 1017, 10);
fn run_v16(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 18, init_parser(load_v16(s)), 0)), 1);

fn load_v17(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 69), 1001, 88), 1002, 84), 1003, 69), 1004, 78), 1005, 83), 1006, 73), 1007, 79), 1008, 78), 1009, 95), 1010, 82), 1011, 69), 1012, 76), 1013, 79), 1014, 65), 1015, 68), 1016, 95), 1017, 77), 1018, 65), 1019, 78), 1020, 65), 1021, 71), 1022, 69), 1023, 82), 1024, 61), 1025, 49), 1026, 10);
fn run_v17(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 27, init_parser(load_v17(s)), 0)), 1);

fn load_v18(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 69), 1001, 88), 1002, 84), 1003, 69), 1004, 78), 1005, 83), 1006, 73), 1007, 79), 1008, 78), 1009, 95), 1010, 82), 1011, 69), 1012, 76), 1013, 79), 1014, 65), 1015, 68), 1016, 95), 1017, 77), 1018, 65), 1019, 78), 1020, 65), 1021, 71), 1022, 69), 1023, 82), 1024, 61), 1025, 48), 1026, 10);
fn run_v18(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 27, init_parser(load_v18(s)), 0)), 1);

fn load_v19(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 69), 1001, 88), 1002, 84), 1003, 69), 1004, 78), 1005, 83), 1006, 73), 1007, 79), 1008, 78), 1009, 95), 1010, 82), 1011, 69), 1012, 76), 1013, 79), 1014, 65), 1015, 68), 1016, 95), 1017, 77), 1018, 65), 1019, 78), 1020, 65), 1021, 71), 1022, 69), 1023, 82), 1024, 61), 1025, 121), 1026, 101), 1027, 115), 1028, 10);
fn run_v19(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 29, init_parser(load_v19(s)), 0)), 1);

fn load_v20(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 69), 1001, 88), 1002, 84), 1003, 69), 1004, 78), 1005, 83), 1006, 73), 1007, 79), 1008, 78), 1009, 95), 1010, 82), 1011, 69), 1012, 76), 1013, 79), 1014, 65), 1015, 68), 1016, 95), 1017, 77), 1018, 65), 1019, 78), 1020, 65), 1021, 71), 1022, 69), 1023, 82), 1024, 61), 1025, 110), 1026, 111), 1027, 10);
fn run_v20(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 28, init_parser(load_v20(s)), 0)), 1);

fn load_v21(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 69), 1001, 88), 1002, 84), 1003, 69), 1004, 78), 1005, 83), 1006, 73), 1007, 79), 1008, 78), 1009, 95), 1010, 82), 1011, 69), 1012, 76), 1013, 79), 1014, 65), 1015, 68), 1016, 95), 1017, 77), 1018, 65), 1019, 78), 1020, 65), 1021, 71), 1022, 69), 1023, 82), 1024, 61), 1025, 116), 1026, 114), 1027, 117), 1028, 101), 1029, 10);
fn run_v21(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 30, init_parser(load_v21(s)), 0)), 1);

fn load_v22(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 69), 1001, 88), 1002, 84), 1003, 69), 1004, 78), 1005, 83), 1006, 73), 1007, 79), 1008, 78), 1009, 95), 1010, 82), 1011, 69), 1012, 76), 1013, 79), 1014, 65), 1015, 68), 1016, 95), 1017, 77), 1018, 65), 1019, 78), 1020, 65), 1021, 71), 1022, 69), 1023, 82), 1024, 61), 1025, 102), 1026, 97), 1027, 108), 1028, 115), 1029, 101), 1030, 10);
fn run_v22(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 31, init_parser(load_v22(s)), 0)), 1);

fn load_v23(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 35), 1001, 32), 1002, 99), 1003, 111), 1004, 110), 1005, 102), 1006, 101), 1007, 120), 1008, 116), 1009, 32), 1010, 109), 1011, 101), 1012, 116), 1013, 97), 1014, 100), 1015, 97), 1016, 116), 1017, 97), 1018, 10), 1019, 73), 1020, 68), 1021, 61), 1022, 97), 1023, 112), 1024, 112), 1025, 45), 1026, 99), 1027, 102), 1028, 103), 1029, 13), 1030, 10), 1031, 86), 1032, 69), 1033, 82), 1034, 83), 1035, 73), 1036, 79), 1037, 78), 1038, 95), 1039, 73), 1040, 68), 1041, 61), 1042, 49), 1043, 46), 1044, 50), 1045, 13), 1046, 10), 1047, 67), 1048, 79), 1049, 78), 1050, 70), 1051, 69), 1052, 88), 1053, 84), 1054, 95), 1055, 76), 1056, 69), 1057, 86), 1058, 69), 1059, 76), 1060, 61), 1061, 49), 1062, 46), 1063, 48), 1064, 13), 1065, 10), 1066, 65), 1067, 82), 1068, 67), 1069, 72), 1070, 73), 1071, 84), 1072, 69), 1073, 67), 1074, 84), 1075, 85), 1076, 82), 1077, 69), 1078, 61), 1079, 120), 1080, 56), 1081, 54), 1082, 45), 1083, 54), 1084, 52), 1085, 13), 1086, 10), 1087, 69), 1088, 88), 1089, 84), 1090, 69), 1091, 78), 1092, 83), 1093, 73), 1094, 79), 1095, 78), 1096, 95), 1097, 82), 1098, 69), 1099, 76), 1100, 79), 1101, 65), 1102, 68), 1103, 95), 1104, 77), 1105, 65), 1106, 78), 1107, 65), 1108, 71), 1109, 69), 1110, 82), 1111, 61), 1112, 121), 1113, 101), 1114, 115), 1115, 13), 1116, 10);
fn run_v23(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 117, init_parser(load_v23(s)), 0)), 1);

fn load_v24(s: ints) -> ints = s;
fn run_v24(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 0, init_parser(load_v24(s)), 0)), 0);

fn load_v25(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 35), 1001, 32), 1002, 111), 1003, 110), 1004, 108), 1005, 121), 1006, 32), 1007, 99), 1008, 111), 1009, 109), 1010, 109), 1011, 101), 1012, 110), 1013, 116), 1014, 10);
fn run_v25(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 15, init_parser(load_v25(s)), 0)), 0);

fn load_v26(s: ints) -> ints = ss(ss(ss(ss(ss(ss(s, 1000, 32), 1001, 32), 1002, 32), 1003, 10), 1004, 9), 1005, 10);
fn run_v26(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 6, init_parser(load_v26(s)), 0)), 0);

fn load_v27(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 85), 1001, 78), 1002, 75), 1003, 78), 1004, 79), 1005, 87), 1006, 78), 1007, 95), 1008, 75), 1009, 69), 1010, 89), 1011, 61), 1012, 118), 1013, 97), 1014, 108), 1015, 10);
fn run_v27(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 16, init_parser(load_v27(s)), 0)), 0);

fn load_v28(s: ints) -> ints = ss(ss(ss(ss(s, 1000, 73), 1001, 68), 1002, 61), 1003, 10);
fn run_v28(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 4, init_parser(load_v28(s)), 0)), 0);

fn load_v29(s: ints) -> ints = ss(ss(ss(ss(ss(s, 1000, 61), 1001, 118), 1002, 97), 1003, 108), 1004, 10);
fn run_v29(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 5, init_parser(load_v29(s)), 0)), 0);

fn load_v30(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 78), 1001, 79), 1002, 69), 1003, 81), 1004, 85), 1005, 65), 1006, 76), 1007, 83), 1008, 10);
fn run_v30(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 9, init_parser(load_v30(s)), 0)), 0);

fn load_v31(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 73), 1001, 68), 1002, 61), 1003, 85), 1004, 112), 1005, 112), 1006, 101), 1007, 114), 1008, 67), 1009, 97), 1010, 115), 1011, 101), 1012, 10);
fn run_v31(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 13, init_parser(load_v31(s)), 0)), 0);

fn load_v32(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 73), 1001, 68), 1002, 61), 1003, 98), 1004, 97), 1005, 100), 1006, 32), 1007, 115), 1008, 112), 1009, 97), 1010, 99), 1011, 101), 1012, 10);
fn run_v32(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 13, init_parser(load_v32(s)), 0)), 0);

fn load_v33(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 73), 1001, 68), 1002, 61), 1003, 34), 1004, 117), 1005, 110), 1006, 99), 1007, 108), 1008, 111), 1009, 115), 1010, 101), 1011, 100), 1012, 10);
fn run_v33(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 13, init_parser(load_v33(s)), 0)), 0);

fn load_v34(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 73), 1001, 68), 1002, 61), 1003, 34), 1004, 109), 1005, 105), 1006, 115), 1007, 109), 1008, 97), 1009, 116), 1010, 99), 1011, 104), 1012, 39), 1013, 10);
fn run_v34(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 14, init_parser(load_v34(s)), 0)), 0);

fn load_v35(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 73), 1001, 68), 1002, 61), 1003, 34), 1004, 111), 1005, 107), 1006, 34), 1007, 101), 1008, 120), 1009, 116), 1010, 114), 1011, 97), 1012, 10);
fn run_v35(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 13, init_parser(load_v35(s)), 0)), 0);

fn load_v36(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 73), 1001, 68), 1002, 61), 1003, 97), 1004, 10), 1005, 73), 1006, 68), 1007, 61), 1008, 98), 1009, 10);
fn run_v36(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 10, init_parser(load_v36(s)), 0)), 0);

fn load_v37(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 86), 1001, 69), 1002, 82), 1003, 83), 1004, 73), 1005, 79), 1006, 78), 1007, 95), 1008, 73), 1009, 68), 1010, 61), 1011, 97), 1012, 10), 1013, 86), 1014, 69), 1015, 82), 1016, 83), 1017, 73), 1018, 79), 1019, 78), 1020, 95), 1021, 73), 1022, 68), 1023, 61), 1024, 98), 1025, 10);
fn run_v37(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 26, init_parser(load_v37(s)), 0)), 0);

fn load_v38(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 83), 1001, 89), 1002, 83), 1003, 69), 1004, 88), 1005, 84), 1006, 95), 1007, 76), 1008, 69), 1009, 86), 1010, 69), 1011, 76), 1012, 61), 1013, 49), 1014, 10), 1015, 83), 1016, 89), 1017, 83), 1018, 69), 1019, 88), 1020, 84), 1021, 95), 1022, 76), 1023, 69), 1024, 86), 1025, 69), 1026, 76), 1027, 61), 1028, 50), 1029, 10);
fn run_v38(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 30, init_parser(load_v38(s)), 0)), 0);

fn load_v39(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 67), 1001, 79), 1002, 78), 1003, 70), 1004, 69), 1005, 88), 1006, 84), 1007, 95), 1008, 76), 1009, 69), 1010, 86), 1011, 69), 1012, 76), 1013, 61), 1014, 49), 1015, 10), 1016, 67), 1017, 79), 1018, 78), 1019, 70), 1020, 69), 1021, 88), 1022, 84), 1023, 95), 1024, 76), 1025, 69), 1026, 86), 1027, 69), 1028, 76), 1029, 61), 1030, 50), 1031, 10);
fn run_v39(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 32, init_parser(load_v39(s)), 0)), 0);

fn load_v40(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 65), 1001, 82), 1002, 67), 1003, 72), 1004, 73), 1005, 84), 1006, 69), 1007, 67), 1008, 84), 1009, 85), 1010, 82), 1011, 69), 1012, 61), 1013, 115), 1014, 112), 1015, 97), 1016, 114), 1017, 99), 1018, 10);
fn run_v40(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 19, init_parser(load_v40(s)), 0)), 0);

fn load_v41(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 65), 1001, 82), 1002, 67), 1003, 72), 1004, 73), 1005, 84), 1006, 69), 1007, 67), 1008, 84), 1009, 85), 1010, 82), 1011, 69), 1012, 61), 1013, 109), 1014, 105), 1015, 112), 1016, 115), 1017, 10);
fn run_v41(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 18, init_parser(load_v41(s)), 0)), 0);

fn load_v42(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 69), 1001, 88), 1002, 84), 1003, 69), 1004, 78), 1005, 83), 1006, 73), 1007, 79), 1008, 78), 1009, 95), 1010, 82), 1011, 69), 1012, 76), 1013, 79), 1014, 65), 1015, 68), 1016, 95), 1017, 77), 1018, 65), 1019, 78), 1020, 65), 1021, 71), 1022, 69), 1023, 82), 1024, 61), 1025, 109), 1026, 97), 1027, 121), 1028, 98), 1029, 101), 1030, 10);
fn run_v42(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 31, init_parser(load_v42(s)), 0)), 0);

fn load_v43(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 69), 1001, 88), 1002, 84), 1003, 69), 1004, 78), 1005, 83), 1006, 73), 1007, 79), 1008, 78), 1009, 95), 1010, 82), 1011, 69), 1012, 76), 1013, 79), 1014, 65), 1015, 68), 1016, 95), 1017, 77), 1018, 65), 1019, 78), 1020, 65), 1021, 71), 1022, 69), 1023, 82), 1024, 61), 1025, 50), 1026, 10);
fn run_v43(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 27, init_parser(load_v43(s)), 0)), 0);

fn load_v44(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 73), 1001, 68), 1002, 61), 1003, 97), 1004, 13), 1005, 88), 1006, 61), 1007, 49), 1008, 10);
fn run_v44(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 9, init_parser(load_v44(s)), 0)), 0);

fn load_v45(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 86), 1001, 69), 1002, 82), 1003, 83), 1004, 73), 1005, 79), 1006, 78), 1007, 95), 1008, 73), 1009, 68), 1010, 61), 1011, 10);
fn run_v45(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 12, init_parser(load_v45(s)), 0)), 0);

fn finalize_summary(s: ints) -> ints =
  g(s, 1) == 46 ? (g(s, 2) == 0 ? ss(s, 4, 1) : ss(s, 4, 0)) : ss(s, 4, 0);

fn main(s: ints) -> ints =
  let s0 = ss(ss(ss(ss(s, 0, 1128683604), 1, 0), 2, 0), 3, 46) in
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
