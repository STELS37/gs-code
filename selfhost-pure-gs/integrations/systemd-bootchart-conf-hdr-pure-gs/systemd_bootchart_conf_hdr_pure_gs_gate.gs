fn g(s: ints, i: int) -> int = ints_get(s, i, 0);
fn ss(s: ints, i: int, v: int) -> ints = ints_set(s, i, v);
fn is_ws(c: int) -> int = c == 32 ? 1 : (c == 9 ? 1 : 0);
fn is_digit(c: int) -> int = c >= 48 ? (c <= 57 ? 1 : 0) : 0;
fn is_lower(c: int) -> int = c >= 97 ? (c <= 122 ? 1 : 0) : 0;
fn is_upper(c: int) -> int = c >= 65 ? (c <= 90 ? 1 : 0) : 0;
fn is_alpha(c: int) -> int = is_lower(c) == 1 ? 1 : is_upper(c);
fn is_path_char(c: int) -> int = c == 47 ? 1 : (c == 45 ? 1 : (c == 46 ? 1 : (c == 95 ? 1 : (is_alpha(c) == 1 ? 1 : is_digit(c)))));
fn is_bool_char(c: int) -> int = is_lower(c) == 1 ? 1 : is_digit(c);

fn sec_bootchart(s: ints, ln: int) -> int = ln == 9 ? ((g(s, 100) == 66 ? ((g(s, 101) == 111 ? ((g(s, 102) == 111 ? ((g(s, 103) == 116 ? ((g(s, 104) == 99 ? ((g(s, 105) == 104 ? ((g(s, 106) == 97 ? ((g(s, 107) == 114 ? ((g(s, 108) == 116 ? (1) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0;
fn k_samples(s: ints, ln: int) -> int = ln == 7 ? ((g(s, 100) == 83 ? ((g(s, 101) == 97 ? ((g(s, 102) == 109 ? ((g(s, 103) == 112 ? ((g(s, 104) == 108 ? ((g(s, 105) == 101 ? ((g(s, 106) == 115 ? (1) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0;
fn k_freq(s: ints, ln: int) -> int = ln == 9 ? ((g(s, 100) == 70 ? ((g(s, 101) == 114 ? ((g(s, 102) == 101 ? ((g(s, 103) == 113 ? ((g(s, 104) == 117 ? ((g(s, 105) == 101 ? ((g(s, 106) == 110 ? ((g(s, 107) == 99 ? ((g(s, 108) == 121 ? (1) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0;
fn k_rel(s: ints, ln: int) -> int = ln == 8 ? ((g(s, 100) == 82 ? ((g(s, 101) == 101 ? ((g(s, 102) == 108 ? ((g(s, 103) == 97 ? ((g(s, 104) == 116 ? ((g(s, 105) == 105 ? ((g(s, 106) == 118 ? ((g(s, 107) == 101 ? (1) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0;
fn k_filt(s: ints, ln: int) -> int = ln == 6 ? ((g(s, 100) == 70 ? ((g(s, 101) == 105 ? ((g(s, 102) == 108 ? ((g(s, 103) == 116 ? ((g(s, 104) == 101 ? ((g(s, 105) == 114 ? (1) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0;
fn k_out(s: ints, ln: int) -> int = ln == 6 ? ((g(s, 100) == 79 ? ((g(s, 101) == 117 ? ((g(s, 102) == 116 ? ((g(s, 103) == 112 ? ((g(s, 104) == 117 ? ((g(s, 105) == 116 ? (1) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0;
fn k_init(s: ints, ln: int) -> int = ln == 4 ? ((g(s, 100) == 73 ? ((g(s, 101) == 110 ? ((g(s, 102) == 105 ? ((g(s, 103) == 116 ? (1) : 0)) : 0)) : 0)) : 0)) : 0;
fn k_pmu(s: ints, ln: int) -> int = ln == 15 ? ((g(s, 100) == 80 ? ((g(s, 101) == 108 ? ((g(s, 102) == 111 ? ((g(s, 103) == 116 ? ((g(s, 104) == 77 ? ((g(s, 105) == 101 ? ((g(s, 106) == 109 ? ((g(s, 107) == 111 ? ((g(s, 108) == 114 ? ((g(s, 109) == 121 ? ((g(s, 110) == 85 ? ((g(s, 111) == 115 ? ((g(s, 112) == 97 ? ((g(s, 113) == 103 ? ((g(s, 114) == 101 ? (1) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0;
fn k_peg(s: ints, ln: int) -> int = ln == 16 ? ((g(s, 100) == 80 ? ((g(s, 101) == 108 ? ((g(s, 102) == 111 ? ((g(s, 103) == 116 ? ((g(s, 104) == 69 ? ((g(s, 105) == 110 ? ((g(s, 106) == 116 ? ((g(s, 107) == 114 ? ((g(s, 108) == 111 ? ((g(s, 109) == 112 ? ((g(s, 110) == 121 ? ((g(s, 111) == 71 ? ((g(s, 112) == 114 ? ((g(s, 113) == 97 ? ((g(s, 114) == 112 ? ((g(s, 115) == 104 ? (1) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0;
fn k_scx(s: ints, ln: int) -> int = ln == 6 ? ((g(s, 100) == 83 ? ((g(s, 101) == 99 ? ((g(s, 102) == 97 ? ((g(s, 103) == 108 ? ((g(s, 104) == 101 ? ((g(s, 105) == 88 ? (1) : 0)) : 0)) : 0)) : 0)) : 0)) : 0)) : 0;
fn match_key(s: ints, ln: int) -> int =
  k_samples(s, ln) == 1 ? 0 : (k_freq(s, ln) == 1 ? 1 : (k_rel(s, ln) == 1 ? 2 :
  (k_filt(s, ln) == 1 ? 3 : (k_out(s, ln) == 1 ? 4 : (k_init(s, ln) == 1 ? 5 :
  (k_pmu(s, ln) == 1 ? 6 : (k_peg(s, ln) == 1 ? 7 : (k_scx(s, ln) == 1 ? 8 : -1))))))));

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
  vlen > 0 ? (vlen <= 5 ? (num >= 1 ? (num <= hi ? 1 : 0) : 0) : 0) : 0;

fn check_kv_val(s: ints, kid: int, vlen: int, num: int, mask: int) -> ints =
  kid == 0 ? (check_int_range(num, vlen, 10000) == 1 ? commit_kv(s, kid, mask) : ss(s, 27, 1)) :
  (kid == 1 ? (check_int_range(num, vlen, 1000) == 1 ? commit_kv(s, kid, mask) : ss(s, 27, 1)) :
  (kid == 8 ? (check_int_range(num, vlen, 1000) == 1 ? commit_kv(s, kid, mask) : ss(s, 27, 1)) :
  (kid == 4 ? (g(s, 200) == 47 ? commit_kv(s, kid, mask) : ss(s, 27, 1)) :
  (kid == 5 ? (g(s, 200) == 47 ? commit_kv(s, kid, mask) : ss(s, 27, 1)) :
  (match_bool(s, vlen) == 1 ? commit_kv(s, kid, mask) : ss(s, 27, 1))))));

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
  (kid == 8 ? is_digit(c) :
  (kid == 4 ? is_path_char(c) :
  (kid == 5 ? is_path_char(c) : is_bool_char(c)))));

fn is_int_key(kid: int) -> int =
  kid == 0 ? 1 : (kid == 1 ? 1 : (kid == 8 ? 1 : 0));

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
  sec_bootchart(s, ln) == 1 ? ss(ss(s, 25, 1), 17, 7) : ss(s, 27, 1);

fn step_mode6(s: ints, c: int, ln: int) -> ints =
  c == 93 ? step_mode6_close(s, ln) :
  (is_alpha(c) == 1 ? (ln >= 30 ? ss(s, 27, 1) : ss(ss(s, 100 + ln, c), 18, ln + 1)) : ss(s, 27, 1));

fn step_mode2_eq(s: ints, mk: int) -> ints =
  mk < 0 ? ss(s, 27, 1) : ss(ss(ss(ss(s, 23, mk), 17, 4), 20, 0), 21, 0);

fn step_mode2(s: ints, c: int, klen: int) -> ints =
  is_alpha(c) == 1 ? (klen >= 40 ? ss(s, 27, 1) : ss(ss(s, 100 + klen, c), 18, klen + 1)) :
  (c == 61 ? step_mode2_eq(s, match_key(s, klen)) : ss(s, 27, 1));

fn step_mode4_acc(s: ints, c: int, kid: int, vlen: int, num: int) -> ints =
  is_int_key(kid) == 1 ? ss(ss(ss(s, 200 + vlen, c), 20, vlen + 1), 21, num * 10 + (c - 48)) :
  ss(ss(s, 200 + vlen, c), 20, vlen + 1);

fn step_mode4(s: ints, c: int, kid: int, vlen: int, num: int) -> ints =
  vlen >= 60 ? ss(s, 27, 1) :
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

fn load_v0(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 91), 1001, 66), 1002, 111), 1003, 111), 1004, 116), 1005, 99), 1006, 104), 1007, 97), 1008, 114), 1009, 116), 1010, 93), 1011, 10);
fn run_v0(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 12, init_parser(load_v0(s)), 0)), 1);

fn load_v1(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 91), 1001, 66), 1002, 111), 1003, 111), 1004, 116), 1005, 99), 1006, 104), 1007, 97), 1008, 114), 1009, 116), 1010, 93), 1011, 10), 1012, 83), 1013, 97), 1014, 109), 1015, 112), 1016, 108), 1017, 101), 1018, 115), 1019, 61), 1020, 53), 1021, 48), 1022, 48), 1023, 10);
fn run_v1(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 24, init_parser(load_v1(s)), 0)), 1);

fn load_v2(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 91), 1001, 66), 1002, 111), 1003, 111), 1004, 116), 1005, 99), 1006, 104), 1007, 97), 1008, 114), 1009, 116), 1010, 93), 1011, 10), 1012, 83), 1013, 97), 1014, 109), 1015, 112), 1016, 108), 1017, 101), 1018, 115), 1019, 61), 1020, 49), 1021, 10);
fn run_v2(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 22, init_parser(load_v2(s)), 0)), 1);

fn load_v3(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 91), 1001, 66), 1002, 111), 1003, 111), 1004, 116), 1005, 99), 1006, 104), 1007, 97), 1008, 114), 1009, 116), 1010, 93), 1011, 10), 1012, 83), 1013, 97), 1014, 109), 1015, 112), 1016, 108), 1017, 101), 1018, 115), 1019, 61), 1020, 49), 1021, 48), 1022, 48), 1023, 48), 1024, 48), 1025, 10);
fn run_v3(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 26, init_parser(load_v3(s)), 0)), 1);

fn load_v4(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 91), 1001, 66), 1002, 111), 1003, 111), 1004, 116), 1005, 99), 1006, 104), 1007, 97), 1008, 114), 1009, 116), 1010, 93), 1011, 10), 1012, 70), 1013, 114), 1014, 101), 1015, 113), 1016, 117), 1017, 101), 1018, 110), 1019, 99), 1020, 121), 1021, 61), 1022, 50), 1023, 53), 1024, 10);
fn run_v4(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 25, init_parser(load_v4(s)), 0)), 1);

fn load_v5(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 91), 1001, 66), 1002, 111), 1003, 111), 1004, 116), 1005, 99), 1006, 104), 1007, 97), 1008, 114), 1009, 116), 1010, 93), 1011, 10), 1012, 70), 1013, 114), 1014, 101), 1015, 113), 1016, 117), 1017, 101), 1018, 110), 1019, 99), 1020, 121), 1021, 61), 1022, 49), 1023, 10);
fn run_v5(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 24, init_parser(load_v5(s)), 0)), 1);

fn load_v6(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 91), 1001, 66), 1002, 111), 1003, 111), 1004, 116), 1005, 99), 1006, 104), 1007, 97), 1008, 114), 1009, 116), 1010, 93), 1011, 10), 1012, 70), 1013, 114), 1014, 101), 1015, 113), 1016, 117), 1017, 101), 1018, 110), 1019, 99), 1020, 121), 1021, 61), 1022, 49), 1023, 48), 1024, 48), 1025, 48), 1026, 10);
fn run_v6(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 27, init_parser(load_v6(s)), 0)), 1);

fn load_v7(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 91), 1001, 66), 1002, 111), 1003, 111), 1004, 116), 1005, 99), 1006, 104), 1007, 97), 1008, 114), 1009, 116), 1010, 93), 1011, 10), 1012, 82), 1013, 101), 1014, 108), 1015, 97), 1016, 116), 1017, 105), 1018, 118), 1019, 101), 1020, 61), 1021, 121), 1022, 101), 1023, 115), 1024, 10);
fn run_v7(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 25, init_parser(load_v7(s)), 0)), 1);

fn load_v8(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 91), 1001, 66), 1002, 111), 1003, 111), 1004, 116), 1005, 99), 1006, 104), 1007, 97), 1008, 114), 1009, 116), 1010, 93), 1011, 10), 1012, 82), 1013, 101), 1014, 108), 1015, 97), 1016, 116), 1017, 105), 1018, 118), 1019, 101), 1020, 61), 1021, 110), 1022, 111), 1023, 10);
fn run_v8(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 24, init_parser(load_v8(s)), 0)), 1);

fn load_v9(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 91), 1001, 66), 1002, 111), 1003, 111), 1004, 116), 1005, 99), 1006, 104), 1007, 97), 1008, 114), 1009, 116), 1010, 93), 1011, 10), 1012, 70), 1013, 105), 1014, 108), 1015, 116), 1016, 101), 1017, 114), 1018, 61), 1019, 116), 1020, 114), 1021, 117), 1022, 101), 1023, 10);
fn run_v9(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 24, init_parser(load_v9(s)), 0)), 1);

fn load_v10(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 91), 1001, 66), 1002, 111), 1003, 111), 1004, 116), 1005, 99), 1006, 104), 1007, 97), 1008, 114), 1009, 116), 1010, 93), 1011, 10), 1012, 70), 1013, 105), 1014, 108), 1015, 116), 1016, 101), 1017, 114), 1018, 61), 1019, 102), 1020, 97), 1021, 108), 1022, 115), 1023, 101), 1024, 10);
fn run_v10(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 25, init_parser(load_v10(s)), 0)), 1);

fn load_v11(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 91), 1001, 66), 1002, 111), 1003, 111), 1004, 116), 1005, 99), 1006, 104), 1007, 97), 1008, 114), 1009, 116), 1010, 93), 1011, 10), 1012, 80), 1013, 108), 1014, 111), 1015, 116), 1016, 77), 1017, 101), 1018, 109), 1019, 111), 1020, 114), 1021, 121), 1022, 85), 1023, 115), 1024, 97), 1025, 103), 1026, 101), 1027, 61), 1028, 49), 1029, 10);
fn run_v11(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 30, init_parser(load_v11(s)), 0)), 1);

fn load_v12(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 91), 1001, 66), 1002, 111), 1003, 111), 1004, 116), 1005, 99), 1006, 104), 1007, 97), 1008, 114), 1009, 116), 1010, 93), 1011, 10), 1012, 80), 1013, 108), 1014, 111), 1015, 116), 1016, 77), 1017, 101), 1018, 109), 1019, 111), 1020, 114), 1021, 121), 1022, 85), 1023, 115), 1024, 97), 1025, 103), 1026, 101), 1027, 61), 1028, 48), 1029, 10);
fn run_v12(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 30, init_parser(load_v12(s)), 0)), 1);

fn load_v13(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 91), 1001, 66), 1002, 111), 1003, 111), 1004, 116), 1005, 99), 1006, 104), 1007, 97), 1008, 114), 1009, 116), 1010, 93), 1011, 10), 1012, 80), 1013, 108), 1014, 111), 1015, 116), 1016, 69), 1017, 110), 1018, 116), 1019, 114), 1020, 111), 1021, 112), 1022, 121), 1023, 71), 1024, 114), 1025, 97), 1026, 112), 1027, 104), 1028, 61), 1029, 121), 1030, 101), 1031, 115), 1032, 10);
fn run_v13(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 33, init_parser(load_v13(s)), 0)), 1);

fn load_v14(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 91), 1001, 66), 1002, 111), 1003, 111), 1004, 116), 1005, 99), 1006, 104), 1007, 97), 1008, 114), 1009, 116), 1010, 93), 1011, 10), 1012, 80), 1013, 108), 1014, 111), 1015, 116), 1016, 69), 1017, 110), 1018, 116), 1019, 114), 1020, 111), 1021, 112), 1022, 121), 1023, 71), 1024, 114), 1025, 97), 1026, 112), 1027, 104), 1028, 61), 1029, 48), 1030, 10);
fn run_v14(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 31, init_parser(load_v14(s)), 0)), 1);

fn load_v15(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 91), 1001, 66), 1002, 111), 1003, 111), 1004, 116), 1005, 99), 1006, 104), 1007, 97), 1008, 114), 1009, 116), 1010, 93), 1011, 10), 1012, 79), 1013, 117), 1014, 116), 1015, 112), 1016, 117), 1017, 116), 1018, 61), 1019, 47), 1020, 114), 1021, 117), 1022, 110), 1023, 47), 1024, 108), 1025, 111), 1026, 103), 1027, 10);
fn run_v15(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 28, init_parser(load_v15(s)), 0)), 1);

fn load_v16(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 91), 1001, 66), 1002, 111), 1003, 111), 1004, 116), 1005, 99), 1006, 104), 1007, 97), 1008, 114), 1009, 116), 1010, 93), 1011, 10), 1012, 73), 1013, 110), 1014, 105), 1015, 116), 1016, 61), 1017, 47), 1018, 117), 1019, 115), 1020, 114), 1021, 47), 1022, 108), 1023, 105), 1024, 98), 1025, 47), 1026, 115), 1027, 121), 1028, 115), 1029, 116), 1030, 101), 1031, 109), 1032, 100), 1033, 47), 1034, 115), 1035, 121), 1036, 115), 1037, 116), 1038, 101), 1039, 109), 1040, 100), 1041, 10);
fn run_v16(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 42, init_parser(load_v16(s)), 0)), 1);

fn load_v17(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 91), 1001, 66), 1002, 111), 1003, 111), 1004, 116), 1005, 99), 1006, 104), 1007, 97), 1008, 114), 1009, 116), 1010, 93), 1011, 10), 1012, 83), 1013, 99), 1014, 97), 1015, 108), 1016, 101), 1017, 88), 1018, 61), 1019, 49), 1020, 48), 1021, 48), 1022, 10);
fn run_v17(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 23, init_parser(load_v17(s)), 0)), 1);

fn load_v18(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 91), 1001, 66), 1002, 111), 1003, 111), 1004, 116), 1005, 99), 1006, 104), 1007, 97), 1008, 114), 1009, 116), 1010, 93), 1011, 10), 1012, 83), 1013, 99), 1014, 97), 1015, 108), 1016, 101), 1017, 88), 1018, 61), 1019, 49), 1020, 10);
fn run_v18(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 21, init_parser(load_v18(s)), 0)), 1);

fn load_v19(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 91), 1001, 66), 1002, 111), 1003, 111), 1004, 116), 1005, 99), 1006, 104), 1007, 97), 1008, 114), 1009, 116), 1010, 93), 1011, 10), 1012, 83), 1013, 99), 1014, 97), 1015, 108), 1016, 101), 1017, 88), 1018, 61), 1019, 49), 1020, 48), 1021, 48), 1022, 48), 1023, 10);
fn run_v19(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 24, init_parser(load_v19(s)), 0)), 1);

fn load_v20(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 35), 1001, 32), 1002, 99), 1003, 111), 1004, 109), 1005, 109), 1006, 101), 1007, 110), 1008, 116), 1009, 10), 1010, 59), 1011, 32), 1012, 115), 1013, 101), 1014, 109), 1015, 105), 1016, 99), 1017, 111), 1018, 108), 1019, 111), 1020, 110), 1021, 10), 1022, 91), 1023, 66), 1024, 111), 1025, 111), 1026, 116), 1027, 99), 1028, 104), 1029, 97), 1030, 114), 1031, 116), 1032, 93), 1033, 10), 1034, 83), 1035, 97), 1036, 109), 1037, 112), 1038, 108), 1039, 101), 1040, 115), 1041, 61), 1042, 50), 1043, 48), 1044, 48), 1045, 10), 1046, 70), 1047, 114), 1048, 101), 1049, 113), 1050, 117), 1051, 101), 1052, 110), 1053, 99), 1054, 121), 1055, 61), 1056, 53), 1057, 48), 1058, 10);
fn run_v20(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 59, init_parser(load_v20(s)), 0)), 1);

fn load_v21(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 91), 1001, 66), 1002, 111), 1003, 111), 1004, 116), 1005, 99), 1006, 104), 1007, 97), 1008, 114), 1009, 116), 1010, 93), 1011, 13), 1012, 10), 1013, 83), 1014, 97), 1015, 109), 1016, 112), 1017, 108), 1018, 101), 1019, 115), 1020, 61), 1021, 51), 1022, 48), 1023, 48), 1024, 13), 1025, 10), 1026, 82), 1027, 101), 1028, 108), 1029, 97), 1030, 116), 1031, 105), 1032, 118), 1033, 101), 1034, 61), 1035, 110), 1036, 111), 1037, 13), 1038, 10), 1039, 70), 1040, 105), 1041, 108), 1042, 116), 1043, 101), 1044, 114), 1045, 61), 1046, 121), 1047, 101), 1048, 115), 1049, 13), 1050, 10);
fn run_v21(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 51, init_parser(load_v21(s)), 0)), 1);

fn load_v22(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 32), 1001, 32), 1002, 10), 1003, 9), 1004, 10), 1005, 91), 1006, 66), 1007, 111), 1008, 111), 1009, 116), 1010, 99), 1011, 104), 1012, 97), 1013, 114), 1014, 116), 1015, 93), 1016, 10), 1017, 79), 1018, 117), 1019, 116), 1020, 112), 1021, 117), 1022, 116), 1023, 61), 1024, 47), 1025, 118), 1026, 97), 1027, 114), 1028, 47), 1029, 108), 1030, 111), 1031, 103), 1032, 47), 1033, 98), 1034, 111), 1035, 111), 1036, 116), 1037, 99), 1038, 104), 1039, 97), 1040, 114), 1041, 116), 1042, 10), 1043, 80), 1044, 108), 1045, 111), 1046, 116), 1047, 77), 1048, 101), 1049, 109), 1050, 111), 1051, 114), 1052, 121), 1053, 85), 1054, 115), 1055, 97), 1056, 103), 1057, 101), 1058, 61), 1059, 116), 1060, 114), 1061, 117), 1062, 101), 1063, 10);
fn run_v22(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 64, init_parser(load_v22(s)), 0)), 1);

fn load_v23(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 91), 1001, 66), 1002, 111), 1003, 111), 1004, 116), 1005, 99), 1006, 104), 1007, 97), 1008, 114), 1009, 116), 1010, 93), 1011, 10), 1012, 83), 1013, 97), 1014, 109), 1015, 112), 1016, 108), 1017, 101), 1018, 115), 1019, 61), 1020, 53), 1021, 48), 1022, 48), 1023, 10), 1024, 70), 1025, 114), 1026, 101), 1027, 113), 1028, 117), 1029, 101), 1030, 110), 1031, 99), 1032, 121), 1033, 61), 1034, 50), 1035, 53), 1036, 10), 1037, 82), 1038, 101), 1039, 108), 1040, 97), 1041, 116), 1042, 105), 1043, 118), 1044, 101), 1045, 61), 1046, 110), 1047, 111), 1048, 10), 1049, 70), 1050, 105), 1051, 108), 1052, 116), 1053, 101), 1054, 114), 1055, 61), 1056, 121), 1057, 101), 1058, 115), 1059, 10), 1060, 79), 1061, 117), 1062, 116), 1063, 112), 1064, 117), 1065, 116), 1066, 61), 1067, 47), 1068, 114), 1069, 117), 1070, 110), 1071, 47), 1072, 108), 1073, 111), 1074, 103), 1075, 10), 1076, 73), 1077, 110), 1078, 105), 1079, 116), 1080, 61), 1081, 47), 1082, 115), 1083, 98), 1084, 105), 1085, 110), 1086, 47), 1087, 105), 1088, 110), 1089, 105), 1090, 116), 1091, 10), 1092, 80), 1093, 108), 1094, 111), 1095, 116), 1096, 77), 1097, 101), 1098, 109), 1099, 111), 1100, 114), 1101, 121), 1102, 85), 1103, 115), 1104, 97), 1105, 103), 1106, 101), 1107, 61), 1108, 49), 1109, 10), 1110, 80), 1111, 108), 1112, 111), 1113, 116), 1114, 69), 1115, 110), 1116, 116), 1117, 114), 1118, 111), 1119, 112), 1120, 121), 1121, 71), 1122, 114), 1123, 97), 1124, 112), 1125, 104), 1126, 61), 1127, 48), 1128, 10), 1129, 83), 1130, 99), 1131, 97), 1132, 108), 1133, 101), 1134, 88), 1135, 61), 1136, 49), 1137, 50), 1138, 48), 1139, 10);
fn run_v23(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 140, init_parser(load_v23(s)), 0)), 1);

fn load_v24(s: ints) -> ints = s;
fn run_v24(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 0, init_parser(load_v24(s)), 0)), 0);

fn load_v25(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 35), 1001, 32), 1002, 111), 1003, 110), 1004, 108), 1005, 121), 1006, 32), 1007, 99), 1008, 111), 1009, 109), 1010, 109), 1011, 101), 1012, 110), 1013, 116), 1014, 10);
fn run_v25(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 15, init_parser(load_v25(s)), 0)), 0);

fn load_v26(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 59), 1001, 32), 1002, 111), 1003, 110), 1004, 108), 1005, 121), 1006, 32), 1007, 115), 1008, 101), 1009, 109), 1010, 105), 1011, 10);
fn run_v26(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 12, init_parser(load_v26(s)), 0)), 0);

fn load_v27(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 83), 1001, 97), 1002, 109), 1003, 112), 1004, 108), 1005, 101), 1006, 115), 1007, 61), 1008, 53), 1009, 48), 1010, 48), 1011, 10);
fn run_v27(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 12, init_parser(load_v27(s)), 0)), 0);

fn load_v28(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 91), 1001, 79), 1002, 116), 1003, 104), 1004, 101), 1005, 114), 1006, 93), 1007, 10), 1008, 83), 1009, 97), 1010, 109), 1011, 112), 1012, 108), 1013, 101), 1014, 115), 1015, 61), 1016, 53), 1017, 48), 1018, 48), 1019, 10);
fn run_v28(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 20, init_parser(load_v28(s)), 0)), 0);

fn load_v29(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 91), 1001, 66), 1002, 111), 1003, 111), 1004, 116), 1005, 99), 1006, 104), 1007, 97), 1008, 114), 1009, 116), 1010, 93), 1011, 10), 1012, 91), 1013, 66), 1014, 111), 1015, 111), 1016, 116), 1017, 99), 1018, 104), 1019, 97), 1020, 114), 1021, 116), 1022, 93), 1023, 10);
fn run_v29(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 24, init_parser(load_v29(s)), 0)), 0);

fn load_v30(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 91), 1001, 66), 1002, 111), 1003, 111), 1004, 116), 1005, 99), 1006, 104), 1007, 97), 1008, 114), 1009, 116), 1010, 10), 1011, 83), 1012, 97), 1013, 109), 1014, 112), 1015, 108), 1016, 101), 1017, 115), 1018, 61), 1019, 53), 1020, 48), 1021, 48), 1022, 10);
fn run_v30(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 23, init_parser(load_v30(s)), 0)), 0);

fn load_v31(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 91), 1001, 66), 1002, 111), 1003, 111), 1004, 116), 1005, 99), 1006, 104), 1007, 97), 1008, 114), 1009, 116), 1010, 93), 1011, 120), 1012, 10), 1013, 83), 1014, 97), 1015, 109), 1016, 112), 1017, 108), 1018, 101), 1019, 115), 1020, 61), 1021, 53), 1022, 48), 1023, 48), 1024, 10);
fn run_v31(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 25, init_parser(load_v31(s)), 0)), 0);

fn load_v32(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 91), 1001, 66), 1002, 111), 1003, 111), 1004, 116), 1005, 99), 1006, 104), 1007, 97), 1008, 114), 1009, 116), 1010, 93), 1011, 10), 1012, 85), 1013, 110), 1014, 107), 1015, 110), 1016, 111), 1017, 119), 1018, 110), 1019, 75), 1020, 101), 1021, 121), 1022, 61), 1023, 49), 1024, 10);
fn run_v32(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 25, init_parser(load_v32(s)), 0)), 0);

fn load_v33(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 91), 1001, 66), 1002, 111), 1003, 111), 1004, 116), 1005, 99), 1006, 104), 1007, 97), 1008, 114), 1009, 116), 1010, 93), 1011, 10), 1012, 78), 1013, 79), 1014, 69), 1015, 81), 1016, 85), 1017, 65), 1018, 76), 1019, 83), 1020, 10);
fn run_v33(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 21, init_parser(load_v33(s)), 0)), 0);

fn load_v34(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 91), 1001, 66), 1002, 111), 1003, 111), 1004, 116), 1005, 99), 1006, 104), 1007, 97), 1008, 114), 1009, 116), 1010, 93), 1011, 10), 1012, 61), 1013, 49), 1014, 50), 1015, 51), 1016, 10);
fn run_v34(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 17, init_parser(load_v34(s)), 0)), 0);

fn load_v35(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 91), 1001, 66), 1002, 111), 1003, 111), 1004, 116), 1005, 99), 1006, 104), 1007, 97), 1008, 114), 1009, 116), 1010, 93), 1011, 10), 1012, 83), 1013, 97), 1014, 109), 1015, 112), 1016, 108), 1017, 101), 1018, 115), 1019, 61), 1020, 10);
fn run_v35(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 21, init_parser(load_v35(s)), 0)), 0);

fn load_v36(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 91), 1001, 66), 1002, 111), 1003, 111), 1004, 116), 1005, 99), 1006, 104), 1007, 97), 1008, 114), 1009, 116), 1010, 93), 1011, 10), 1012, 83), 1013, 97), 1014, 109), 1015, 112), 1016, 108), 1017, 101), 1018, 115), 1019, 61), 1020, 48), 1021, 10);
fn run_v36(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 22, init_parser(load_v36(s)), 0)), 0);

fn load_v37(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 91), 1001, 66), 1002, 111), 1003, 111), 1004, 116), 1005, 99), 1006, 104), 1007, 97), 1008, 114), 1009, 116), 1010, 93), 1011, 10), 1012, 83), 1013, 97), 1014, 109), 1015, 112), 1016, 108), 1017, 101), 1018, 115), 1019, 61), 1020, 49), 1021, 48), 1022, 48), 1023, 48), 1024, 49), 1025, 10);
fn run_v37(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 26, init_parser(load_v37(s)), 0)), 0);

fn load_v38(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 91), 1001, 66), 1002, 111), 1003, 111), 1004, 116), 1005, 99), 1006, 104), 1007, 97), 1008, 114), 1009, 116), 1010, 93), 1011, 10), 1012, 83), 1013, 97), 1014, 109), 1015, 112), 1016, 108), 1017, 101), 1018, 115), 1019, 61), 1020, 97), 1021, 98), 1022, 99), 1023, 10);
fn run_v38(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 24, init_parser(load_v38(s)), 0)), 0);

fn load_v39(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 91), 1001, 66), 1002, 111), 1003, 111), 1004, 116), 1005, 99), 1006, 104), 1007, 97), 1008, 114), 1009, 116), 1010, 93), 1011, 10), 1012, 70), 1013, 114), 1014, 101), 1015, 113), 1016, 117), 1017, 101), 1018, 110), 1019, 99), 1020, 121), 1021, 61), 1022, 48), 1023, 10);
fn run_v39(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 24, init_parser(load_v39(s)), 0)), 0);

fn load_v40(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 91), 1001, 66), 1002, 111), 1003, 111), 1004, 116), 1005, 99), 1006, 104), 1007, 97), 1008, 114), 1009, 116), 1010, 93), 1011, 10), 1012, 70), 1013, 114), 1014, 101), 1015, 113), 1016, 117), 1017, 101), 1018, 110), 1019, 99), 1020, 121), 1021, 61), 1022, 49), 1023, 48), 1024, 48), 1025, 49), 1026, 10);
fn run_v40(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 27, init_parser(load_v40(s)), 0)), 0);

fn load_v41(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 91), 1001, 66), 1002, 111), 1003, 111), 1004, 116), 1005, 99), 1006, 104), 1007, 97), 1008, 114), 1009, 116), 1010, 93), 1011, 10), 1012, 82), 1013, 101), 1014, 108), 1015, 97), 1016, 116), 1017, 105), 1018, 118), 1019, 101), 1020, 61), 1021, 109), 1022, 97), 1023, 121), 1024, 98), 1025, 101), 1026, 10);
fn run_v41(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 27, init_parser(load_v41(s)), 0)), 0);

fn load_v42(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 91), 1001, 66), 1002, 111), 1003, 111), 1004, 116), 1005, 99), 1006, 104), 1007, 97), 1008, 114), 1009, 116), 1010, 93), 1011, 10), 1012, 70), 1013, 105), 1014, 108), 1015, 116), 1016, 101), 1017, 114), 1018, 61), 1019, 50), 1020, 10);
fn run_v42(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 21, init_parser(load_v42(s)), 0)), 0);

fn load_v43(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 91), 1001, 66), 1002, 111), 1003, 111), 1004, 116), 1005, 99), 1006, 104), 1007, 97), 1008, 114), 1009, 116), 1010, 93), 1011, 10), 1012, 79), 1013, 117), 1014, 116), 1015, 112), 1016, 117), 1017, 116), 1018, 61), 1019, 114), 1020, 101), 1021, 108), 1022, 97), 1023, 116), 1024, 105), 1025, 118), 1026, 101), 1027, 47), 1028, 112), 1029, 97), 1030, 116), 1031, 104), 1032, 10);
fn run_v43(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 33, init_parser(load_v43(s)), 0)), 0);

fn load_v44(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 91), 1001, 66), 1002, 111), 1003, 111), 1004, 116), 1005, 99), 1006, 104), 1007, 97), 1008, 114), 1009, 116), 1010, 93), 1011, 10), 1012, 83), 1013, 97), 1014, 109), 1015, 112), 1016, 108), 1017, 101), 1018, 115), 1019, 61), 1020, 49), 1021, 48), 1022, 10), 1023, 83), 1024, 97), 1025, 109), 1026, 112), 1027, 108), 1028, 101), 1029, 115), 1030, 61), 1031, 50), 1032, 48), 1033, 10);
fn run_v44(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 34, init_parser(load_v44(s)), 0)), 0);

fn load_v45(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 91), 1001, 66), 1002, 111), 1003, 111), 1004, 116), 1005, 99), 1006, 104), 1007, 97), 1008, 114), 1009, 116), 1010, 93), 1011, 10), 1012, 83), 1013, 99), 1014, 97), 1015, 108), 1016, 101), 1017, 88), 1018, 61), 1019, 48), 1020, 10);
fn run_v45(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 21, init_parser(load_v45(s)), 0)), 0);

fn finalize_summary(s: ints) -> ints =
  g(s, 1) == 46 ? (g(s, 2) == 0 ? ss(s, 4, 1) : ss(s, 4, 0)) : ss(s, 4, 0);

fn main(s: ints) -> ints =
  let s0 = ss(ss(ss(ss(s, 0, 1111705684), 1, 0), 2, 0), 3, 46) in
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
