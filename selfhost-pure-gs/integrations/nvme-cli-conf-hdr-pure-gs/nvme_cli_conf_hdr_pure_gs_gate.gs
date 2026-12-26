fn g(s: ints, i: int) -> int = ints_get(s, i, 0);
fn ss(s: ints, i: int, v: int) -> ints = ints_set(s, i, v);
fn is_space(c: int) -> int = c == 32 ? 1 : 0;
fn is_bad_ctrl(c: int) -> int = c == 10 ? 0 : (c == 13 ? 0 : (c < 32 ? 1 : (c >= 127 ? 1 : 0)));
fn fk_1_0(s: ints, ln: int) -> int = (ln == 2 ? (g(s, 100) == 45 ? (g(s, 101) == 116 ? 1 : 0) : 0) : 0);
fn fk_1_1(s: ints, ln: int) -> int = (ln == 11 ? (g(s, 100) == 45 ? (g(s, 101) == 45 ? (g(s, 102) == 116 ? (g(s, 103) == 114 ? (g(s, 104) == 97 ? (g(s, 105) == 110 ? (g(s, 106) == 115 ? (g(s, 107) == 112 ? (g(s, 108) == 111 ? (g(s, 109) == 114 ? (g(s, 110) == 116 ? 1 : 0) : 0) : 0) : 0) : 0) : 0) : 0) : 0) : 0) : 0) : 0) : 0);
fn fk_2_0(s: ints, ln: int) -> int = (ln == 2 ? (g(s, 100) == 45 ? (g(s, 101) == 97 ? 1 : 0) : 0) : 0);
fn fk_2_1(s: ints, ln: int) -> int = (ln == 8 ? (g(s, 100) == 45 ? (g(s, 101) == 45 ? (g(s, 102) == 116 ? (g(s, 103) == 114 ? (g(s, 104) == 97 ? (g(s, 105) == 100 ? (g(s, 106) == 100 ? (g(s, 107) == 114 ? 1 : 0) : 0) : 0) : 0) : 0) : 0) : 0) : 0) : 0);
fn fk_3_0(s: ints, ln: int) -> int = (ln == 2 ? (g(s, 100) == 45 ? (g(s, 101) == 115 ? 1 : 0) : 0) : 0);
fn fk_3_1(s: ints, ln: int) -> int = (ln == 9 ? (g(s, 100) == 45 ? (g(s, 101) == 45 ? (g(s, 102) == 116 ? (g(s, 103) == 114 ? (g(s, 104) == 115 ? (g(s, 105) == 118 ? (g(s, 106) == 99 ? (g(s, 107) == 105 ? (g(s, 108) == 100 ? 1 : 0) : 0) : 0) : 0) : 0) : 0) : 0) : 0) : 0) : 0);
fn fk_4_0(s: ints, ln: int) -> int = (ln == 2 ? (g(s, 100) == 45 ? (g(s, 101) == 110 ? 1 : 0) : 0) : 0);
fn fk_4_1(s: ints, ln: int) -> int = (ln == 5 ? (g(s, 100) == 45 ? (g(s, 101) == 45 ? (g(s, 102) == 110 ? (g(s, 103) == 113 ? (g(s, 104) == 110 ? 1 : 0) : 0) : 0) : 0) : 0) : 0);
fn fk_5_0(s: ints, ln: int) -> int = (ln == 2 ? (g(s, 100) == 45 ? (g(s, 101) == 119 ? 1 : 0) : 0) : 0);
fn fk_5_1(s: ints, ln: int) -> int = (ln == 13 ? (g(s, 100) == 45 ? (g(s, 101) == 45 ? (g(s, 102) == 104 ? (g(s, 103) == 111 ? (g(s, 104) == 115 ? (g(s, 105) == 116 ? (g(s, 106) == 45 ? (g(s, 107) == 116 ? (g(s, 108) == 114 ? (g(s, 109) == 97 ? (g(s, 110) == 100 ? (g(s, 111) == 100 ? (g(s, 112) == 114 ? 1 : 0) : 0) : 0) : 0) : 0) : 0) : 0) : 0) : 0) : 0) : 0) : 0) : 0) : 0);
fn fk_6_0(s: ints, ln: int) -> int = (ln == 2 ? (g(s, 100) == 45 ? (g(s, 101) == 105 ? 1 : 0) : 0) : 0);
fn fk_6_1(s: ints, ln: int) -> int = (ln == 12 ? (g(s, 100) == 45 ? (g(s, 101) == 45 ? (g(s, 102) == 104 ? (g(s, 103) == 111 ? (g(s, 104) == 115 ? (g(s, 105) == 116 ? (g(s, 106) == 45 ? (g(s, 107) == 105 ? (g(s, 108) == 102 ? (g(s, 109) == 97 ? (g(s, 110) == 99 ? (g(s, 111) == 101 ? 1 : 0) : 0) : 0) : 0) : 0) : 0) : 0) : 0) : 0) : 0) : 0) : 0) : 0);
fn fk_7_0(s: ints, ln: int) -> int = (ln == 2 ? (g(s, 100) == 45 ? (g(s, 101) == 113 ? 1 : 0) : 0) : 0);
fn fk_7_1(s: ints, ln: int) -> int = (ln == 9 ? (g(s, 100) == 45 ? (g(s, 101) == 45 ? (g(s, 102) == 104 ? (g(s, 103) == 111 ? (g(s, 104) == 115 ? (g(s, 105) == 116 ? (g(s, 106) == 110 ? (g(s, 107) == 113 ? (g(s, 108) == 110 ? 1 : 0) : 0) : 0) : 0) : 0) : 0) : 0) : 0) : 0) : 0);
fn fk_8_0(s: ints, ln: int) -> int = (ln == 2 ? (g(s, 100) == 45 ? (g(s, 101) == 73 ? 1 : 0) : 0) : 0);
fn fk_8_1(s: ints, ln: int) -> int = (ln == 8 ? (g(s, 100) == 45 ? (g(s, 101) == 45 ? (g(s, 102) == 104 ? (g(s, 103) == 111 ? (g(s, 104) == 115 ? (g(s, 105) == 116 ? (g(s, 106) == 105 ? (g(s, 107) == 100 ? 1 : 0) : 0) : 0) : 0) : 0) : 0) : 0) : 0) : 0);
fn fk_9_0(s: ints, ln: int) -> int = (ln == 2 ? (g(s, 100) == 45 ? (g(s, 101) == 112 ? 1 : 0) : 0) : 0);
fn fk_9_1(s: ints, ln: int) -> int = (ln == 12 ? (g(s, 100) == 45 ? (g(s, 101) == 45 ? (g(s, 102) == 112 ? (g(s, 103) == 101 ? (g(s, 104) == 114 ? (g(s, 105) == 115 ? (g(s, 106) == 105 ? (g(s, 107) == 115 ? (g(s, 108) == 116 ? (g(s, 109) == 101 ? (g(s, 110) == 110 ? (g(s, 111) == 116 ? 1 : 0) : 0) : 0) : 0) : 0) : 0) : 0) : 0) : 0) : 0) : 0) : 0) : 0);
fn classify_flag(s: ints, ln: int) -> int = (fk_1_0(s, ln) == 1 ? 1 : (fk_1_1(s, ln) == 1 ? 1 : (fk_2_0(s, ln) == 1 ? 2 : (fk_2_1(s, ln) == 1 ? 2 : (fk_3_0(s, ln) == 1 ? 3 : (fk_3_1(s, ln) == 1 ? 3 : (fk_4_0(s, ln) == 1 ? 4 : (fk_4_1(s, ln) == 1 ? 4 : (fk_5_0(s, ln) == 1 ? 5 : (fk_5_1(s, ln) == 1 ? 5 : (fk_6_0(s, ln) == 1 ? 6 : (fk_6_1(s, ln) == 1 ? 6 : (fk_7_0(s, ln) == 1 ? 7 : (fk_7_1(s, ln) == 1 ? 7 : (fk_8_0(s, ln) == 1 ? 8 : (fk_8_1(s, ln) == 1 ? 8 : (fk_9_0(s, ln) == 1 ? 9 : (fk_9_1(s, ln) == 1 ? 9 : 0))))))))))))))))));
fn tr_0(s: ints, ln: int) -> int = (ln == 3 ? (g(s, 100) == 116 ? (g(s, 101) == 99 ? (g(s, 102) == 112 ? 1 : 0) : 0) : 0) : 0);
fn tr_1(s: ints, ln: int) -> int = (ln == 4 ? (g(s, 100) == 114 ? (g(s, 101) == 100 ? (g(s, 102) == 109 ? (g(s, 103) == 97 ? 1 : 0) : 0) : 0) : 0) : 0);
fn tr_2(s: ints, ln: int) -> int = (ln == 2 ? (g(s, 100) == 102 ? (g(s, 101) == 99 ? 1 : 0) : 0) : 0);
fn tr_3(s: ints, ln: int) -> int = (ln == 4 ? (g(s, 100) == 108 ? (g(s, 101) == 111 ? (g(s, 102) == 111 ? (g(s, 103) == 112 ? 1 : 0) : 0) : 0) : 0) : 0);
fn is_valid_transport(s: ints, ln: int) -> int = tr_0(s, ln) == 1 ? 1 : (tr_1(s, ln) == 1 ? 1 : (tr_2(s, ln) == 1 ? 1 : (tr_3(s, ln) == 1 ? 1 : 0)));
fn set_err(s: ints) -> ints = ss(s, 64, 1);
fn clear_seen(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(ss(s, 201, 0), 202, 0), 203, 0), 204, 0), 205, 0), 206, 0), 207, 0), 208, 0), 209, 0);
fn reset_line(s: ints) -> ints = clear_seen(ss(ss(ss(ss(s, 65, 0), 66, 0), 67, 0), 69, 0));
fn init_parser(s: ints) -> ints = reset_line(ss(ss(s, 64, 0), 68, 0));
fn push_tok(s: ints, c: int) -> ints = let ln = g(s, 66) in ln >= 64 ? set_err(s) : ss(ss(s, 100 + ln, c), 66, ln + 1);
fn accept_flag_end(s: ints, next_mode: int) -> ints = let ln = g(s, 66) in let fid = classify_flag(s, ln) in let seen = (fid > 0 ? g(s, 200 + fid) : 1) in let lf = g(s, 69) in (fid == 0 ? set_err(s) : (seen == 1 ? set_err(s) : (fid == 9 ? ss(ss(ss(ss(ss(s, 209, 1), 67, 0), 69, lf + 1), 66, 0), 65, next_mode) : (next_mode == 4 ? set_err(s) : ss(ss(ss(ss(ss(s, 200 + fid, 1), 67, fid), 69, lf + 1), 66, 0), 65, 2)))));
fn accept_arg_end(s: ints, next_mode: int) -> ints = let ln = g(s, 66) in let fid = g(s, 67) in let tok_ok = (fid == 1 ? is_valid_transport(s, ln) : 1) in (ln == 0 ? set_err(s) : (tok_ok == 0 ? set_err(s) : ss(ss(ss(s, 67, 0), 66, 0), 65, next_mode)));
fn bump_dir(s: ints) -> ints = let dc = g(s, 68) in ss(s, 68, dc + 1);
fn finish_line_ok(s: ints) -> ints = let er = g(s, 64) in let lf = g(s, 69) in (er == 0 ? (lf > 0 ? bump_dir(s) : s) : s);
fn finish_flag_eol(s: ints) -> ints = finish_line_ok(accept_flag_end(s, 4));
fn finish_arg_eol(s: ints) -> ints = finish_line_ok(accept_arg_end(s, 4));
fn finish_line(s: ints) -> ints = let m = g(s, 65) in (m == 0 ? finish_line_ok(s) : (m == 4 ? finish_line_ok(s) : (m == 2 ? set_err(s) : (m == 1 ? finish_flag_eol(s) : (m == 3 ? finish_arg_eol(s) : s)))));
fn on_cr(s: ints) -> ints = ss(finish_line(s), 65, 5);
fn on_lf(s: ints) -> ints = reset_line(finish_line(s));
fn m_expect_flag(s: ints, c: int) -> ints = is_space(c) == 1 ? s : (c == 35 ? ss(s, 65, 4) : (c == 45 ? push_tok(ss(ss(s, 65, 1), 66, 0), c) : set_err(s)));
fn m_in_flag(s: ints, c: int) -> ints = is_space(c) == 1 ? accept_flag_end(s, 0) : (c == 35 ? accept_flag_end(s, 4) : push_tok(s, c));
fn m_wait_arg(s: ints, c: int) -> ints = is_space(c) == 1 ? s : (c == 35 ? set_err(s) : push_tok(ss(ss(s, 65, 3), 66, 0), c));
fn m_in_arg(s: ints, c: int) -> ints = is_space(c) == 1 ? accept_arg_end(s, 0) : (c == 35 ? accept_arg_end(s, 4) : push_tok(s, c));
fn dispatch_mode(s: ints, m: int, c: int) -> ints = m == 0 ? m_expect_flag(s, c) : (m == 1 ? m_in_flag(s, c) : (m == 2 ? m_wait_arg(s, c) : (m == 3 ? m_in_arg(s, c) : s)));
fn handle_byte(s: ints, c: int) -> ints = let m = g(s, 65) in m == 5 ? (c == 10 ? reset_line(s) : set_err(s)) : (c == 13 ? on_cr(s) : (c == 10 ? on_lf(s) : (m == 4 ? s : dispatch_mode(s, m, c))));
fn step_byte(s: ints, i: int, _p: int) -> ints = let err = g(s, 64) in let c = g(s, 1000 + i) in err == 1 ? s : (is_bad_ctrl(c) == 1 ? set_err(s) : handle_byte(s, c));
fn finish_doc(s: ints) -> ints = let err = g(s, 64) in let m = g(s, 65) in let s2 = (err == 1 ? s : (m == 5 ? set_err(s) : finish_line(s))) in let e2 = g(s2, 64) in let dc = g(s2, 68) in ss(s2, 63, (e2 == 0 ? (dc > 0 ? 1 : 0) : 0));
fn bump_pass(s: ints) -> ints = let p = g(s, 1) in ss(s, 1, p + 1);
fn bump_fail(s: ints) -> ints = let f = g(s, 2) in ss(s, 2, f + 1);
fn tally(s: ints, idx: int, exp: int) -> ints = let got = g(s, 63) in let ok = (got == exp ? 1 : 0) in let s1 = ss(ss(ss(s, 5000 + idx, ok), 5200 + idx, got), 5400 + idx, exp) in (ok == 1 ? bump_pass(s1) : bump_fail(s1));
fn load_v0(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 45), 1001, 116), 1002, 32), 1003, 116), 1004, 99), 1005, 112), 1006, 32), 1007, 45), 1008, 97), 1009, 32), 1010, 49), 1011, 57), 1012, 50), 1013, 46), 1014, 49), 1015, 54), 1016, 56), 1017, 46), 1018, 49), 1019, 46), 1020, 49), 1021, 48), 1022, 32), 1023, 45), 1024, 115), 1025, 32), 1026, 52), 1027, 52), 1028, 50), 1029, 48), 1030, 10);
fn run_v0(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 31, init_parser(load_v0(s)), 0)), 0, 1);
fn load_v1(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 45), 1001, 116), 1002, 32), 1003, 114), 1004, 100), 1005, 109), 1006, 97), 1007, 32), 1008, 45), 1009, 97), 1010, 32), 1011, 49), 1012, 48), 1013, 46), 1014, 48), 1015, 46), 1016, 48), 1017, 46), 1018, 53), 1019, 32), 1020, 45), 1021, 115), 1022, 32), 1023, 52), 1024, 52), 1025, 50), 1026, 48), 1027, 10);
fn run_v1(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 28, init_parser(load_v1(s)), 0)), 1, 1);
fn load_v2(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 45), 1001, 116), 1002, 32), 1003, 102), 1004, 99), 1005, 32), 1006, 45), 1007, 97), 1008, 32), 1009, 110), 1010, 110), 1011, 45), 1012, 48), 1013, 120), 1014, 49), 1015, 48), 1016, 48), 1017, 48), 1018, 58), 1019, 112), 1020, 110), 1021, 45), 1022, 48), 1023, 120), 1024, 50), 1025, 48), 1026, 48), 1027, 48), 1028, 10);
fn run_v2(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 29, init_parser(load_v2(s)), 0)), 2, 1);
fn load_v3(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 45), 1001, 116), 1002, 32), 1003, 108), 1004, 111), 1005, 111), 1006, 112), 1007, 32), 1008, 45), 1009, 97), 1010, 32), 1011, 49), 1012, 50), 1013, 55), 1014, 46), 1015, 48), 1016, 46), 1017, 48), 1018, 46), 1019, 49), 1020, 10);
fn run_v3(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 21, init_parser(load_v3(s)), 0)), 3, 1);
fn load_v4(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 45), 1001, 45), 1002, 116), 1003, 114), 1004, 97), 1005, 110), 1006, 115), 1007, 112), 1008, 111), 1009, 114), 1010, 116), 1011, 32), 1012, 116), 1013, 99), 1014, 112), 1015, 32), 1016, 45), 1017, 45), 1018, 116), 1019, 114), 1020, 97), 1021, 100), 1022, 100), 1023, 114), 1024, 32), 1025, 49), 1026, 57), 1027, 50), 1028, 46), 1029, 49), 1030, 54), 1031, 56), 1032, 46), 1033, 49), 1034, 46), 1035, 49), 1036, 48), 1037, 32), 1038, 45), 1039, 45), 1040, 116), 1041, 114), 1042, 115), 1043, 118), 1044, 99), 1045, 105), 1046, 100), 1047, 32), 1048, 52), 1049, 52), 1050, 50), 1051, 48), 1052, 10);
fn run_v4(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 53, init_parser(load_v4(s)), 0)), 4, 1);
fn load_v5(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 45), 1001, 45), 1002, 116), 1003, 114), 1004, 97), 1005, 110), 1006, 115), 1007, 112), 1008, 111), 1009, 114), 1010, 116), 1011, 32), 1012, 114), 1013, 100), 1014, 109), 1015, 97), 1016, 32), 1017, 45), 1018, 45), 1019, 116), 1020, 114), 1021, 97), 1022, 100), 1023, 100), 1024, 114), 1025, 32), 1026, 49), 1027, 48), 1028, 46), 1029, 48), 1030, 46), 1031, 48), 1032, 46), 1033, 49), 1034, 32), 1035, 45), 1036, 45), 1037, 116), 1038, 114), 1039, 115), 1040, 118), 1041, 99), 1042, 105), 1043, 100), 1044, 32), 1045, 52), 1046, 52), 1047, 50), 1048, 48), 1049, 32), 1050, 45), 1051, 45), 1052, 112), 1053, 101), 1054, 114), 1055, 115), 1056, 105), 1057, 115), 1058, 116), 1059, 101), 1060, 110), 1061, 116), 1062, 10);
fn run_v5(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 63, init_parser(load_v5(s)), 0)), 5, 1);
fn load_v6(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 45), 1001, 116), 1002, 32), 1003, 116), 1004, 99), 1005, 112), 1006, 32), 1007, 45), 1008, 97), 1009, 32), 1010, 49), 1011, 48), 1012, 46), 1013, 48), 1014, 46), 1015, 48), 1016, 46), 1017, 50), 1018, 32), 1019, 45), 1020, 115), 1021, 32), 1022, 52), 1023, 52), 1024, 50), 1025, 48), 1026, 32), 1027, 45), 1028, 112), 1029, 10);
fn run_v6(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 30, init_parser(load_v6(s)), 0)), 6, 1);
fn load_v7(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 45), 1001, 116), 1002, 32), 1003, 116), 1004, 99), 1005, 112), 1006, 32), 1007, 45), 1008, 97), 1009, 32), 1010, 49), 1011, 48), 1012, 46), 1013, 48), 1014, 46), 1015, 48), 1016, 46), 1017, 50), 1018, 32), 1019, 45), 1020, 110), 1021, 32), 1022, 110), 1023, 113), 1024, 110), 1025, 46), 1026, 50), 1027, 48), 1028, 49), 1029, 52), 1030, 45), 1031, 48), 1032, 56), 1033, 46), 1034, 111), 1035, 114), 1036, 103), 1037, 46), 1038, 110), 1039, 118), 1040, 109), 1041, 101), 1042, 120), 1043, 112), 1044, 114), 1045, 101), 1046, 115), 1047, 115), 1048, 46), 1049, 100), 1050, 105), 1051, 115), 1052, 99), 1053, 111), 1054, 118), 1055, 101), 1056, 114), 1057, 121), 1058, 10);
fn run_v7(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 59, init_parser(load_v7(s)), 0)), 7, 1);
fn load_v8(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 45), 1001, 45), 1002, 116), 1003, 114), 1004, 97), 1005, 110), 1006, 115), 1007, 112), 1008, 111), 1009, 114), 1010, 116), 1011, 32), 1012, 116), 1013, 99), 1014, 112), 1015, 32), 1016, 45), 1017, 45), 1018, 110), 1019, 113), 1020, 110), 1021, 32), 1022, 110), 1023, 113), 1024, 110), 1025, 46), 1026, 50), 1027, 48), 1028, 49), 1029, 52), 1030, 45), 1031, 48), 1032, 56), 1033, 46), 1034, 111), 1035, 114), 1036, 103), 1037, 46), 1038, 110), 1039, 118), 1040, 109), 1041, 101), 1042, 120), 1043, 112), 1044, 114), 1045, 101), 1046, 115), 1047, 115), 1048, 46), 1049, 100), 1050, 105), 1051, 115), 1052, 99), 1053, 111), 1054, 118), 1055, 101), 1056, 114), 1057, 121), 1058, 10);
fn run_v8(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 59, init_parser(load_v8(s)), 0)), 8, 1);
fn load_v9(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 45), 1001, 116), 1002, 32), 1003, 116), 1004, 99), 1005, 112), 1006, 32), 1007, 45), 1008, 97), 1009, 32), 1010, 49), 1011, 48), 1012, 46), 1013, 48), 1014, 46), 1015, 48), 1016, 46), 1017, 50), 1018, 32), 1019, 45), 1020, 119), 1021, 32), 1022, 49), 1023, 48), 1024, 46), 1025, 48), 1026, 46), 1027, 48), 1028, 46), 1029, 49), 1030, 32), 1031, 45), 1032, 105), 1033, 32), 1034, 101), 1035, 116), 1036, 104), 1037, 48), 1038, 10);
fn run_v9(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 39, init_parser(load_v9(s)), 0)), 9, 1);
fn load_v10(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 45), 1001, 45), 1002, 104), 1003, 111), 1004, 115), 1005, 116), 1006, 45), 1007, 116), 1008, 114), 1009, 97), 1010, 100), 1011, 100), 1012, 114), 1013, 32), 1014, 49), 1015, 48), 1016, 46), 1017, 48), 1018, 46), 1019, 48), 1020, 46), 1021, 49), 1022, 32), 1023, 45), 1024, 45), 1025, 104), 1026, 111), 1027, 115), 1028, 116), 1029, 45), 1030, 105), 1031, 102), 1032, 97), 1033, 99), 1034, 101), 1035, 32), 1036, 101), 1037, 110), 1038, 115), 1039, 51), 1040, 102), 1041, 48), 1042, 10);
fn run_v10(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 43, init_parser(load_v10(s)), 0)), 10, 1);
fn load_v11(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 45), 1001, 116), 1002, 32), 1003, 116), 1004, 99), 1005, 112), 1006, 32), 1007, 45), 1008, 97), 1009, 32), 1010, 49), 1011, 48), 1012, 46), 1013, 48), 1014, 46), 1015, 48), 1016, 46), 1017, 50), 1018, 32), 1019, 45), 1020, 113), 1021, 32), 1022, 110), 1023, 113), 1024, 110), 1025, 46), 1026, 50), 1027, 48), 1028, 49), 1029, 52), 1030, 45), 1031, 48), 1032, 56), 1033, 46), 1034, 111), 1035, 114), 1036, 103), 1037, 46), 1038, 110), 1039, 118), 1040, 109), 1041, 101), 1042, 120), 1043, 112), 1044, 114), 1045, 101), 1046, 115), 1047, 115), 1048, 58), 1049, 117), 1050, 117), 1051, 105), 1052, 100), 1053, 58), 1054, 49), 1055, 32), 1056, 45), 1057, 73), 1058, 32), 1059, 49), 1060, 50), 1061, 51), 1062, 52), 1063, 10);
fn run_v11(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 64, init_parser(load_v11(s)), 0)), 11, 1);
fn load_v12(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 45), 1001, 45), 1002, 104), 1003, 111), 1004, 115), 1005, 116), 1006, 110), 1007, 113), 1008, 110), 1009, 32), 1010, 110), 1011, 113), 1012, 110), 1013, 46), 1014, 104), 1015, 111), 1016, 115), 1017, 116), 1018, 32), 1019, 45), 1020, 45), 1021, 104), 1022, 111), 1023, 115), 1024, 116), 1025, 105), 1026, 100), 1027, 32), 1028, 117), 1029, 117), 1030, 105), 1031, 100), 1032, 45), 1033, 49), 1034, 50), 1035, 51), 1036, 52), 1037, 10);
fn run_v12(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 38, init_parser(load_v12(s)), 0)), 12, 1);
fn load_v13(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 45), 1001, 116), 1002, 32), 1003, 116), 1004, 99), 1005, 112), 1006, 32), 1007, 45), 1008, 97), 1009, 32), 1010, 49), 1011, 48), 1012, 46), 1013, 48), 1014, 46), 1015, 48), 1016, 46), 1017, 50), 1018, 32), 1019, 45), 1020, 115), 1021, 32), 1022, 52), 1023, 52), 1024, 50), 1025, 48), 1026, 13), 1027, 10), 1028, 45), 1029, 116), 1030, 32), 1031, 114), 1032, 100), 1033, 109), 1034, 97), 1035, 32), 1036, 45), 1037, 97), 1038, 32), 1039, 49), 1040, 48), 1041, 46), 1042, 48), 1043, 46), 1044, 48), 1045, 46), 1046, 51), 1047, 32), 1048, 45), 1049, 115), 1050, 32), 1051, 52), 1052, 52), 1053, 50), 1054, 48), 1055, 13), 1056, 10);
fn run_v13(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 57, init_parser(load_v13(s)), 0)), 13, 1);
fn load_v14(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 35), 1001, 32), 1002, 78), 1003, 86), 1004, 77), 1005, 101), 1006, 45), 1007, 111), 1008, 70), 1009, 32), 1010, 100), 1011, 105), 1012, 115), 1013, 99), 1014, 111), 1015, 118), 1016, 101), 1017, 114), 1018, 121), 1019, 46), 1020, 99), 1021, 111), 1022, 110), 1023, 102), 1024, 10), 1025, 45), 1026, 116), 1027, 32), 1028, 116), 1029, 99), 1030, 112), 1031, 32), 1032, 45), 1033, 97), 1034, 32), 1035, 49), 1036, 57), 1037, 50), 1038, 46), 1039, 49), 1040, 54), 1041, 56), 1042, 46), 1043, 48), 1044, 46), 1045, 49), 1046, 48), 1047, 32), 1048, 45), 1049, 115), 1050, 32), 1051, 52), 1052, 52), 1053, 50), 1054, 48), 1055, 10);
fn run_v14(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 56, init_parser(load_v14(s)), 0)), 14, 1);
fn load_v15(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 45), 1001, 116), 1002, 32), 1003, 116), 1004, 99), 1005, 112), 1006, 32), 1007, 45), 1008, 97), 1009, 32), 1010, 49), 1011, 57), 1012, 50), 1013, 46), 1014, 49), 1015, 54), 1016, 56), 1017, 46), 1018, 48), 1019, 46), 1020, 49), 1021, 48), 1022, 32), 1023, 45), 1024, 115), 1025, 32), 1026, 52), 1027, 52), 1028, 50), 1029, 48), 1030, 32), 1031, 35), 1032, 32), 1033, 112), 1034, 114), 1035, 105), 1036, 109), 1037, 97), 1038, 114), 1039, 121), 1040, 10);
fn run_v15(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 41, init_parser(load_v15(s)), 0)), 15, 1);
fn load_v16(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 10), 1001, 10), 1002, 32), 1003, 32), 1004, 35), 1005, 32), 1006, 108), 1007, 101), 1008, 97), 1009, 100), 1010, 105), 1011, 110), 1012, 103), 1013, 32), 1014, 98), 1015, 108), 1016, 97), 1017, 110), 1018, 107), 1019, 115), 1020, 10), 1021, 45), 1022, 116), 1023, 32), 1024, 116), 1025, 99), 1026, 112), 1027, 32), 1028, 45), 1029, 97), 1030, 32), 1031, 49), 1032, 48), 1033, 46), 1034, 48), 1035, 46), 1036, 48), 1037, 46), 1038, 53), 1039, 10);
fn run_v16(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 40, init_parser(load_v16(s)), 0)), 16, 1);
fn load_v17(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 45), 1001, 116), 1002, 32), 1003, 116), 1004, 99), 1005, 112), 1006, 32), 1007, 45), 1008, 97), 1009, 32), 1010, 49), 1011, 48), 1012, 46), 1013, 48), 1014, 46), 1015, 48), 1016, 46), 1017, 53), 1018, 32), 1019, 45), 1020, 112);
fn run_v17(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 21, init_parser(load_v17(s)), 0)), 17, 1);
fn load_v18(s: ints) -> ints = ss(ss(ss(s, 1000, 45), 1001, 112), 1002, 10);
fn run_v18(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 3, init_parser(load_v18(s)), 0)), 18, 1);
fn load_v19(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 45), 1001, 45), 1002, 112), 1003, 101), 1004, 114), 1005, 115), 1006, 105), 1007, 115), 1008, 116), 1009, 101), 1010, 110), 1011, 116), 1012, 10);
fn run_v19(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 13, init_parser(load_v19(s)), 0)), 19, 1);
fn load_v20(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 45), 1001, 116), 1002, 32), 1003, 116), 1004, 99), 1005, 112), 1006, 32), 1007, 45), 1008, 97), 1009, 32), 1010, 49), 1011, 48), 1012, 46), 1013, 48), 1014, 46), 1015, 48), 1016, 46), 1017, 53), 1018, 32), 1019, 35), 1020, 32), 1021, 105), 1022, 110), 1023, 108), 1024, 105), 1025, 110), 1026, 101), 1027, 10), 1028, 45), 1029, 116), 1030, 32), 1031, 116), 1032, 99), 1033, 112), 1034, 32), 1035, 45), 1036, 97), 1037, 32), 1038, 49), 1039, 48), 1040, 46), 1041, 48), 1042, 46), 1043, 48), 1044, 46), 1045, 54), 1046, 10);
fn run_v20(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 47, init_parser(load_v20(s)), 0)), 20, 1);
fn load_v21(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 32), 1001, 32), 1002, 45), 1003, 116), 1004, 32), 1005, 108), 1006, 111), 1007, 111), 1008, 112), 1009, 32), 1010, 45), 1011, 97), 1012, 32), 1013, 49), 1014, 50), 1015, 55), 1016, 46), 1017, 48), 1018, 46), 1019, 48), 1020, 46), 1021, 49), 1022, 32), 1023, 45), 1024, 115), 1025, 32), 1026, 52), 1027, 52), 1028, 50), 1029, 48), 1030, 32), 1031, 45), 1032, 112), 1033, 10);
fn run_v21(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 34, init_parser(load_v21(s)), 0)), 21, 1);
fn run_v22(s: ints) -> ints = tally(finish_doc(init_parser(s)), 22, 0);
fn load_v23(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 35), 1001, 32), 1002, 111), 1003, 110), 1004, 108), 1005, 121), 1006, 32), 1007, 99), 1008, 111), 1009, 109), 1010, 109), 1011, 101), 1012, 110), 1013, 116), 1014, 10);
fn run_v23(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 15, init_parser(load_v23(s)), 0)), 23, 0);
fn load_v24(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(s, 1000, 32), 1001, 32), 1002, 32), 1003, 10), 1004, 32), 1005, 32), 1006, 10);
fn run_v24(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 7, init_parser(load_v24(s)), 0)), 24, 0);
fn load_v25(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 102), 1001, 111), 1002, 111), 1003, 32), 1004, 98), 1005, 97), 1006, 114), 1007, 10);
fn run_v25(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 8, init_parser(load_v25(s)), 0)), 25, 0);
fn load_v26(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(s, 1000, 45), 1001, 120), 1002, 32), 1003, 116), 1004, 99), 1005, 112), 1006, 10);
fn run_v26(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 7, init_parser(load_v26(s)), 0)), 26, 0);
fn load_v27(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 45), 1001, 45), 1002, 117), 1003, 110), 1004, 107), 1005, 110), 1006, 111), 1007, 119), 1008, 110), 1009, 32), 1010, 118), 1011, 97), 1012, 108), 1013, 10);
fn run_v27(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 14, init_parser(load_v27(s)), 0)), 27, 0);
fn load_v28(s: ints) -> ints = ss(ss(s, 1000, 45), 1001, 10);
fn run_v28(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 2, init_parser(load_v28(s)), 0)), 28, 0);
fn load_v29(s: ints) -> ints = ss(ss(ss(s, 1000, 45), 1001, 45), 1002, 10);
fn run_v29(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 3, init_parser(load_v29(s)), 0)), 29, 0);
fn load_v30(s: ints) -> ints = ss(ss(ss(s, 1000, 45), 1001, 116), 1002, 10);
fn run_v30(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 3, init_parser(load_v30(s)), 0)), 30, 0);
fn load_v31(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 45), 1001, 45), 1002, 116), 1003, 114), 1004, 97), 1005, 110), 1006, 115), 1007, 112), 1008, 111), 1009, 114), 1010, 116), 1011, 10);
fn run_v31(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 12, init_parser(load_v31(s)), 0)), 31, 0);
fn load_v32(s: ints) -> ints = ss(ss(ss(s, 1000, 45), 1001, 97), 1002, 10);
fn run_v32(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 3, init_parser(load_v32(s)), 0)), 32, 0);
fn load_v33(s: ints) -> ints = ss(ss(ss(s, 1000, 45), 1001, 115), 1002, 10);
fn run_v33(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 3, init_parser(load_v33(s)), 0)), 33, 0);
fn load_v34(s: ints) -> ints = ss(ss(ss(s, 1000, 45), 1001, 110), 1002, 10);
fn run_v34(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 3, init_parser(load_v34(s)), 0)), 34, 0);
fn load_v35(s: ints) -> ints = ss(ss(ss(s, 1000, 45), 1001, 119), 1002, 10);
fn run_v35(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 3, init_parser(load_v35(s)), 0)), 35, 0);
fn load_v36(s: ints) -> ints = ss(ss(ss(s, 1000, 45), 1001, 105), 1002, 10);
fn run_v36(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 3, init_parser(load_v36(s)), 0)), 36, 0);
fn load_v37(s: ints) -> ints = ss(ss(ss(s, 1000, 45), 1001, 113), 1002, 10);
fn run_v37(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 3, init_parser(load_v37(s)), 0)), 37, 0);
fn load_v38(s: ints) -> ints = ss(ss(ss(s, 1000, 45), 1001, 73), 1002, 10);
fn run_v38(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 3, init_parser(load_v38(s)), 0)), 38, 0);
fn load_v39(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 45), 1001, 116), 1002, 32), 1003, 117), 1004, 100), 1005, 112), 1006, 32), 1007, 45), 1008, 97), 1009, 32), 1010, 49), 1011, 48), 1012, 46), 1013, 48), 1014, 46), 1015, 48), 1016, 46), 1017, 49), 1018, 10);
fn run_v39(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 19, init_parser(load_v39(s)), 0)), 39, 0);
fn load_v40(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 45), 1001, 116), 1002, 32), 1003, 116), 1004, 99), 1005, 112), 1006, 32), 1007, 45), 1008, 116), 1009, 32), 1010, 114), 1011, 100), 1012, 109), 1013, 97), 1014, 10);
fn run_v40(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 15, init_parser(load_v40(s)), 0)), 40, 0);
fn load_v41(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 45), 1001, 116), 1002, 32), 1003, 116), 1004, 99), 1005, 112), 1006, 32), 1007, 45), 1008, 45), 1009, 116), 1010, 114), 1011, 97), 1012, 110), 1013, 115), 1014, 112), 1015, 111), 1016, 114), 1017, 116), 1018, 32), 1019, 114), 1020, 100), 1021, 109), 1022, 97), 1023, 10);
fn run_v41(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 24, init_parser(load_v41(s)), 0)), 41, 0);
fn load_v42(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 45), 1001, 97), 1002, 32), 1003, 49), 1004, 48), 1005, 46), 1006, 48), 1007, 46), 1008, 48), 1009, 46), 1010, 49), 1011, 32), 1012, 45), 1013, 97), 1014, 32), 1015, 49), 1016, 48), 1017, 46), 1018, 48), 1019, 46), 1020, 48), 1021, 46), 1022, 50), 1023, 10);
fn run_v42(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 24, init_parser(load_v42(s)), 0)), 42, 0);
fn load_v43(s: ints) -> ints = ss(ss(ss(ss(ss(ss(s, 1000, 45), 1001, 112), 1002, 32), 1003, 45), 1004, 112), 1005, 10);
fn run_v43(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 6, init_parser(load_v43(s)), 0)), 43, 0);
fn load_v44(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 45), 1001, 116), 1002, 32), 1003, 116), 1004, 99), 1005, 112), 1006, 9), 1007, 45), 1008, 97), 1009, 32), 1010, 49), 1011, 48), 1012, 46), 1013, 48), 1014, 46), 1015, 48), 1016, 46), 1017, 49), 1018, 10);
fn run_v44(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 19, init_parser(load_v44(s)), 0)), 44, 0);
fn load_v45(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 45), 1001, 116), 1002, 32), 1003, 116), 1004, 99), 1005, 112), 1006, 32), 1007, 45), 1008, 97), 1009, 32), 1010, 49), 1011, 48), 1012, 46), 1013, 48), 1014, 46), 1015, 48), 1016, 46), 1017, 49), 1018, 13), 1019, 45), 1020, 116), 1021, 32), 1022, 116), 1023, 99), 1024, 112), 1025, 32), 1026, 45), 1027, 97), 1028, 32), 1029, 49), 1030, 48), 1031, 46), 1032, 48), 1033, 46), 1034, 48), 1035, 46), 1036, 50), 1037, 10);
fn run_v45(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 38, init_parser(load_v45(s)), 0)), 45, 0);
fn load_v46(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 45), 1001, 116), 1002, 32), 1003, 116), 1004, 99), 1005, 112), 1006, 1), 1007, 10);
fn run_v46(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 8, init_parser(load_v46(s)), 0)), 46, 0);
fn load_v47(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 45), 1001, 116), 1002, 32), 1003, 116), 1004, 99), 1005, 112), 1006, 127), 1007, 10);
fn run_v47(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 8, init_parser(load_v47(s)), 0)), 47, 0);
fn main(s: ints) -> ints =
  let s0 = ss(ss(s, 1, 0), 2, 0) in
  let s1 = run_v0(s0) in
  let s2 = run_v1(s1) in
  let s3 = run_v2(s2) in
  let s4 = run_v3(s3) in
  let s5 = run_v4(s4) in
  let s6 = run_v5(s5) in
  let s7 = run_v6(s6) in
  let s8 = run_v7(s7) in
  let s9 = run_v8(s8) in
  let s10 = run_v9(s9) in
  let s11 = run_v10(s10) in
  let s12 = run_v11(s11) in
  let s13 = run_v12(s12) in
  let s14 = run_v13(s13) in
  let s15 = run_v14(s14) in
  let s16 = run_v15(s15) in
  let s17 = run_v16(s16) in
  let s18 = run_v17(s17) in
  let s19 = run_v18(s18) in
  let s20 = run_v19(s19) in
  let s21 = run_v20(s20) in
  let s22 = run_v21(s21) in
  let s23 = run_v22(s22) in
  let s24 = run_v23(s23) in
  let s25 = run_v24(s24) in
  let s26 = run_v25(s25) in
  let s27 = run_v26(s26) in
  let s28 = run_v27(s27) in
  let s29 = run_v28(s28) in
  let s30 = run_v29(s29) in
  let s31 = run_v30(s30) in
  let s32 = run_v31(s31) in
  let s33 = run_v32(s32) in
  let s34 = run_v33(s33) in
  let s35 = run_v34(s34) in
  let s36 = run_v35(s35) in
  let s37 = run_v36(s36) in
  let s38 = run_v37(s37) in
  let s39 = run_v38(s38) in
  let s40 = run_v39(s39) in
  let s41 = run_v40(s40) in
  let s42 = run_v41(s41) in
  let s43 = run_v42(s42) in
  let s44 = run_v43(s43) in
  let s45 = run_v44(s44) in
  let s46 = run_v45(s45) in
  let s47 = run_v46(s46) in
  let s48 = run_v47(s47) in
  let fail_cnt = g(s48, 2) in
  let all_ok = (fail_cnt == 0 ? 1 : 0) in
  ss(ss(ss(s48, 0, 1314278725), 3, 48), 4, all_ok);
