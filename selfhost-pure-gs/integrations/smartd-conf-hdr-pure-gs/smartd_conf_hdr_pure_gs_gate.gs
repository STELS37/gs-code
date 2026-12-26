fn g(s: ints, i: int) -> int = ints_get(s, i, 0);
fn ss(s: ints, i: int, v: int) -> ints = ints_set(s, i, v);
fn is_bad_ctrl(c: int) -> int = c == 10 ? 0 : (c == 13 ? 0 : (c < 32 ? 1 : (c >= 127 ? 1 : 0)));
fn is_space(c: int) -> int = c == 32 ? 1 : 0;
fn is_lower(c: int) -> int = c >= 97 ? (c <= 122 ? 1 : 0) : 0;
fn is_digit(c: int) -> int = c >= 48 ? (c <= 57 ? 1 : 0) : 0;
fn is_devicescan(s: ints, ln: int) -> int = (ln == 10 ? (g(s, 100) == 68 ? (g(s, 101) == 69 ? (g(s, 102) == 86 ? (g(s, 103) == 73 ? (g(s, 104) == 67 ? (g(s, 105) == 69 ? (g(s, 106) == 83 ? (g(s, 107) == 67 ? (g(s, 108) == 65 ? (g(s, 109) == 78 ? 1 : 0) : 0) : 0) : 0) : 0) : 0) : 0) : 0) : 0) : 0) : 0);
fn is_dev_sd_pfx(s: ints, ln: int) -> int = (ln > 7 ? (g(s, 100) == 47 ? (g(s, 101) == 100 ? (g(s, 102) == 101 ? (g(s, 103) == 118 ? (g(s, 104) == 47 ? (g(s, 105) == 115 ? (g(s, 106) == 100 ? 1 : 0) : 0) : 0) : 0) : 0) : 0) : 0) : 0);
fn is_dev_nvme_pfx(s: ints, ln: int) -> int = (ln > 9 ? (g(s, 100) == 47 ? (g(s, 101) == 100 ? (g(s, 102) == 101 ? (g(s, 103) == 118 ? (g(s, 104) == 47 ? (g(s, 105) == 110 ? (g(s, 106) == 118 ? (g(s, 107) == 109 ? (g(s, 108) == 101 ? 1 : 0) : 0) : 0) : 0) : 0) : 0) : 0) : 0) : 0) : 0);
fn is_dev_sd(s: ints, ln: int) -> int = is_dev_sd_pfx(s, ln) == 1 ? (is_lower(g(s, 107)) == 1 ? 1 : 0) : 0;
fn is_dev_nvme(s: ints, ln: int) -> int = is_dev_nvme_pfx(s, ln) == 1 ? (is_digit(g(s, 109)) == 1 ? 1 : 0) : 0;
fn is_valid_dev(s: ints, ln: int) -> int = is_devicescan(s, ln) == 1 ? 1 : (is_dev_sd(s, ln) == 1 ? 1 : (is_dev_nvme(s, ln) == 1 ? 2 : 0));
fn flag_kind(c: int) -> int = (c == 97 ? 1 : (c == 72 ? 1 : (c == 116 ? 1 : (c == 100 ? 2 : (c == 108 ? 2 : (c == 111 ? 2 : (c == 83 ? 2 : (c == 110 ? 2 : (c == 115 ? 2 : (c == 87 ? 2 : (c == 109 ? 2 : (c == 77 ? 2 : 0))))))))))));
fn set_err(s: ints) -> ints = ss(s, 64, 1);
fn reset_line(s: ints) -> ints = ss(ss(ss(ss(s, 65, 0), 66, 0), 69, 0), 70, 0);
fn init_parser(s: ints) -> ints = reset_line(ss(ss(ss(s, 64, 0), 67, 0), 68, 0));
fn accept_dev(s: ints, ln: int) -> ints = let is_ds = is_devicescan(s, ln) in let seen = g(s, 67) in let ok = is_valid_dev(s, ln) in let dc = g(s, 68) in (ok == 0 ? set_err(s) : (is_ds == 1 ? (seen == 1 ? set_err(s) : ss(ss(ss(ss(s, 67, 1), 68, dc + 1), 65, 2), 66, 0)) : ss(ss(ss(s, 68, dc + 1), 65, 2), 66, 0)));
fn accept_flag(s: ints) -> ints = let ln = g(s, 66) in let c0 = g(s, 100) in let c1 = g(s, 101) in let fk = flag_kind(c1) in (ln == 2 ? (c0 == 45 ? (fk == 1 ? ss(ss(ss(ss(s, 69, 0), 70, 0), 65, 2), 66, 0) : (fk == 2 ? ss(ss(ss(ss(s, 69, 1), 70, (c1 == 77 ? 1 : 0)), 65, 4), 66, 0) : set_err(s))) : set_err(s)) : set_err(s));
fn finish_flag(s: ints) -> ints = let ln = g(s, 66) in let c0 = g(s, 100) in let c1 = g(s, 101) in let fk = flag_kind(c1) in (ln == 2 ? (c0 == 45 ? (fk == 1 ? ss(ss(ss(ss(s, 69, 0), 70, 0), 65, 2), 66, 0) : set_err(s)) : set_err(s)) : set_err(s));
fn finish_flag_comment(s: ints) -> ints = let ln = g(s, 66) in let c0 = g(s, 100) in let c1 = g(s, 101) in let fk = flag_kind(c1) in (ln == 2 ? (c0 == 45 ? (fk == 1 ? ss(ss(ss(ss(s, 69, 0), 70, 0), 65, 6), 66, 0) : set_err(s)) : set_err(s)) : set_err(s));
fn finish_line(s: ints) -> ints = let m = g(s, 65) in let ln = g(s, 66) in (m == 0 ? s : (m == 6 ? s : (m == 2 ? s : (m == 5 ? s : (m == 4 ? set_err(s) : (m == 1 ? accept_dev(s, ln) : (m == 3 ? finish_flag(s) : s)))))));
fn push_tok(s: ints, c: int) -> ints = let ln = g(s, 66) in ln >= 64 ? set_err(s) : ss(ss(s, 100 + ln, c), 66, ln + 1);
fn on_cr(s: ints) -> ints = ss(finish_line(s), 65, 7);
fn on_lf(s: ints) -> ints = reset_line(finish_line(s));
fn m_start(s: ints, c: int) -> ints = is_space(c) == 1 ? s : (c == 35 ? ss(s, 65, 6) : push_tok(ss(s, 65, 1), c));
fn m_dev(s: ints, c: int) -> ints = is_space(c) == 1 ? accept_dev(s, g(s, 66)) : (c == 35 ? ss(accept_dev(s, g(s, 66)), 65, 6) : push_tok(s, c));
fn m_after(s: ints, c: int) -> ints = let ea = g(s, 70) in is_space(c) == 1 ? s : (c == 35 ? ss(s, 65, 6) : (c == 45 ? push_tok(ss(ss(ss(s, 65, 3), 66, 0), 70, 0), c) : (ea == 1 ? ss(ss(s, 70, 0), 65, 5) : set_err(s))));
fn m_flag(s: ints, c: int) -> ints = is_space(c) == 1 ? accept_flag(s) : (c == 35 ? finish_flag_comment(s) : push_tok(s, c));
fn m_wait_arg(s: ints, c: int) -> ints = is_space(c) == 1 ? s : (c == 35 ? set_err(s) : ss(ss(s, 69, 0), 65, 5));
fn m_in_arg(s: ints, c: int) -> ints = is_space(c) == 1 ? ss(s, 65, 2) : (c == 35 ? ss(s, 65, 6) : s);
fn dispatch_mode(s: ints, m: int, c: int) -> ints = m == 0 ? m_start(s, c) : (m == 1 ? m_dev(s, c) : (m == 2 ? m_after(s, c) : (m == 3 ? m_flag(s, c) : (m == 4 ? m_wait_arg(s, c) : (m == 5 ? m_in_arg(s, c) : s)))));
fn handle_byte(s: ints, c: int) -> ints = let m = g(s, 65) in m == 7 ? (c == 10 ? reset_line(s) : set_err(s)) : (c == 13 ? on_cr(s) : (c == 10 ? on_lf(s) : (m == 6 ? s : dispatch_mode(s, m, c))));
fn step_byte(s: ints, i: int, _p: int) -> ints = let err = g(s, 64) in let c = g(s, 1000 + i) in err == 1 ? s : (is_bad_ctrl(c) == 1 ? set_err(s) : handle_byte(s, c));
fn finish_doc(s: ints) -> ints = let err = g(s, 64) in let m = g(s, 65) in let s2 = (err == 1 ? s : (m == 7 ? set_err(s) : finish_line(s))) in let e2 = g(s2, 64) in let dc = g(s2, 68) in ss(s2, 63, (e2 == 0 ? (dc > 0 ? 1 : 0) : 0));
fn bump_pass(s: ints) -> ints = let p = g(s, 1) in ss(s, 1, p + 1);
fn bump_fail(s: ints) -> ints = let f = g(s, 2) in ss(s, 2, f + 1);
fn tally(s: ints, idx: int, exp: int) -> ints = let got = g(s, 63) in let ok = (got == exp ? 1 : 0) in let s1 = ss(ss(ss(s, 5000 + idx, ok), 5200 + idx, got), 5400 + idx, exp) in (ok == 1 ? bump_pass(s1) : bump_fail(s1));
fn load_v0(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 68), 1001, 69), 1002, 86), 1003, 73), 1004, 67), 1005, 69), 1006, 83), 1007, 67), 1008, 65), 1009, 78), 1010, 10);
fn run_v0(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 11, init_parser(load_v0(s)), 0)), 0, 1);
fn load_v1(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 68), 1001, 69), 1002, 86), 1003, 73), 1004, 67), 1005, 69), 1006, 83), 1007, 67), 1008, 65), 1009, 78), 1010, 32), 1011, 45), 1012, 97), 1013, 10);
fn run_v1(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 14, init_parser(load_v1(s)), 0)), 1, 1);
fn load_v2(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 68), 1001, 69), 1002, 86), 1003, 73), 1004, 67), 1005, 69), 1006, 83), 1007, 67), 1008, 65), 1009, 78), 1010, 32), 1011, 45), 1012, 97), 1013, 32), 1014, 45), 1015, 111), 1016, 32), 1017, 111), 1018, 110), 1019, 32), 1020, 45), 1021, 83), 1022, 32), 1023, 111), 1024, 110), 1025, 32), 1026, 45), 1027, 115), 1028, 32), 1029, 40), 1030, 83), 1031, 47), 1032, 46), 1033, 46), 1034, 47), 1035, 46), 1036, 46), 1037, 47), 1038, 46), 1039, 47), 1040, 48), 1041, 50), 1042, 124), 1043, 76), 1044, 47), 1045, 46), 1046, 46), 1047, 47), 1048, 46), 1049, 46), 1050, 47), 1051, 54), 1052, 47), 1053, 48), 1054, 51), 1055, 41), 1056, 10);
fn run_v2(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 57, init_parser(load_v2(s)), 0)), 2, 1);
fn load_v3(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 68), 1001, 69), 1002, 86), 1003, 73), 1004, 67), 1005, 69), 1006, 83), 1007, 67), 1008, 65), 1009, 78), 1010, 32), 1011, 45), 1012, 97), 1013, 32), 1014, 45), 1015, 109), 1016, 32), 1017, 114), 1018, 111), 1019, 111), 1020, 116), 1021, 32), 1022, 45), 1023, 77), 1024, 32), 1025, 101), 1026, 120), 1027, 101), 1028, 99), 1029, 32), 1030, 47), 1031, 117), 1032, 115), 1033, 114), 1034, 47), 1035, 115), 1036, 104), 1037, 97), 1038, 114), 1039, 101), 1040, 47), 1041, 115), 1042, 109), 1043, 97), 1044, 114), 1045, 116), 1046, 100), 1047, 10);
fn run_v3(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 48, init_parser(load_v3(s)), 0)), 3, 1);
fn load_v4(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 68), 1001, 69), 1002, 86), 1003, 73), 1004, 67), 1005, 69), 1006, 83), 1007, 67), 1008, 65), 1009, 78), 1010, 32), 1011, 45), 1012, 97), 1013, 32), 1014, 45), 1015, 87), 1016, 32), 1017, 52), 1018, 44), 1019, 52), 1020, 53), 1021, 44), 1022, 53), 1023, 53), 1024, 32), 1025, 45), 1026, 72), 1027, 13), 1028, 10);
fn run_v4(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 29, init_parser(load_v4(s)), 0)), 4, 1);
fn load_v5(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 47), 1001, 100), 1002, 101), 1003, 118), 1004, 47), 1005, 115), 1006, 100), 1007, 97), 1008, 32), 1009, 45), 1010, 97), 1011, 10);
fn run_v5(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 12, init_parser(load_v5(s)), 0)), 5, 1);
fn load_v6(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 47), 1001, 100), 1002, 101), 1003, 118), 1004, 47), 1005, 115), 1006, 100), 1007, 97), 1008, 32), 1009, 45), 1010, 100), 1011, 32), 1012, 115), 1013, 97), 1014, 116), 1015, 32), 1016, 45), 1017, 72), 1018, 32), 1019, 45), 1020, 108), 1021, 32), 1022, 101), 1023, 114), 1024, 114), 1025, 111), 1026, 114), 1027, 32), 1028, 45), 1029, 108), 1030, 32), 1031, 115), 1032, 101), 1033, 108), 1034, 102), 1035, 116), 1036, 101), 1037, 115), 1038, 116), 1039, 10);
fn run_v6(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 40, init_parser(load_v6(s)), 0)), 6, 1);
fn load_v7(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 47), 1001, 100), 1002, 101), 1003, 118), 1004, 47), 1005, 115), 1006, 100), 1007, 98), 1008, 32), 1009, 45), 1010, 97), 1011, 32), 1012, 45), 1013, 110), 1014, 32), 1015, 115), 1016, 116), 1017, 97), 1018, 110), 1019, 100), 1020, 98), 1021, 121), 1022, 44), 1023, 113), 1024, 10);
fn run_v7(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 25, init_parser(load_v7(s)), 0)), 7, 1);
fn load_v8(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 47), 1001, 100), 1002, 101), 1003, 118), 1004, 47), 1005, 115), 1006, 100), 1007, 99), 1008, 32), 1009, 45), 1010, 116), 1011, 32), 1012, 45), 1013, 111), 1014, 32), 1015, 111), 1016, 102), 1017, 102), 1018, 32), 1019, 45), 1020, 83), 1021, 32), 1022, 111), 1023, 102), 1024, 102), 1025, 10);
fn run_v8(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 26, init_parser(load_v8(s)), 0)), 8, 1);
fn load_v9(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 47), 1001, 100), 1002, 101), 1003, 118), 1004, 47), 1005, 115), 1006, 100), 1007, 97), 1008, 32), 1009, 45), 1010, 97), 1011, 32), 1012, 45), 1013, 87), 1014, 32), 1015, 53), 1016, 44), 1017, 52), 1018, 48), 1019, 44), 1020, 53), 1021, 48), 1022, 32), 1023, 45), 1024, 109), 1025, 32), 1026, 97), 1027, 100), 1028, 109), 1029, 105), 1030, 110), 1031, 64), 1032, 101), 1033, 120), 1034, 97), 1035, 109), 1036, 112), 1037, 108), 1038, 101), 1039, 46), 1040, 99), 1041, 111), 1042, 109), 1043, 32), 1044, 45), 1045, 77), 1046, 32), 1047, 100), 1048, 97), 1049, 105), 1050, 108), 1051, 121), 1052, 10);
fn run_v9(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 53, init_parser(load_v9(s)), 0)), 9, 1);
fn load_v10(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 47), 1001, 100), 1002, 101), 1003, 118), 1004, 47), 1005, 110), 1006, 118), 1007, 109), 1008, 101), 1009, 48), 1010, 110), 1011, 49), 1012, 32), 1013, 45), 1014, 97), 1015, 10);
fn run_v10(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 16, init_parser(load_v10(s)), 0)), 10, 1);
fn load_v11(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 47), 1001, 100), 1002, 101), 1003, 118), 1004, 47), 1005, 110), 1006, 118), 1007, 109), 1008, 101), 1009, 48), 1010, 110), 1011, 49), 1012, 32), 1013, 45), 1014, 100), 1015, 32), 1016, 110), 1017, 118), 1018, 109), 1019, 101), 1020, 32), 1021, 45), 1022, 72), 1023, 32), 1024, 45), 1025, 108), 1026, 32), 1027, 101), 1028, 114), 1029, 114), 1030, 111), 1031, 114), 1032, 32), 1033, 45), 1034, 87), 1035, 32), 1036, 52), 1037, 44), 1038, 54), 1039, 53), 1040, 44), 1041, 55), 1042, 53), 1043, 10);
fn run_v11(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 44, init_parser(load_v11(s)), 0)), 11, 1);
fn load_v12(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 47), 1001, 100), 1002, 101), 1003, 118), 1004, 47), 1005, 110), 1006, 118), 1007, 109), 1008, 101), 1009, 49), 1010, 110), 1011, 49), 1012, 32), 1013, 45), 1014, 97), 1015, 32), 1016, 45), 1017, 109), 1018, 32), 1019, 114), 1020, 111), 1021, 111), 1022, 116), 1023, 32), 1024, 45), 1025, 77), 1026, 32), 1027, 100), 1028, 105), 1029, 109), 1030, 105), 1031, 110), 1032, 105), 1033, 115), 1034, 104), 1035, 105), 1036, 110), 1037, 103), 1038, 10);
fn run_v12(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 39, init_parser(load_v12(s)), 0)), 12, 1);
fn load_v13(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 35), 1001, 32), 1002, 115), 1003, 109), 1004, 97), 1005, 114), 1006, 116), 1007, 100), 1008, 46), 1009, 99), 1010, 111), 1011, 110), 1012, 102), 1013, 32), 1014, 104), 1015, 101), 1016, 97), 1017, 100), 1018, 101), 1019, 114), 1020, 32), 1021, 99), 1022, 111), 1023, 109), 1024, 109), 1025, 101), 1026, 110), 1027, 116), 1028, 10), 1029, 47), 1030, 100), 1031, 101), 1032, 118), 1033, 47), 1034, 115), 1035, 100), 1036, 97), 1037, 32), 1038, 45), 1039, 97), 1040, 10);
fn run_v13(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 41, init_parser(load_v13(s)), 0)), 13, 1);
fn load_v14(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 47), 1001, 100), 1002, 101), 1003, 118), 1004, 47), 1005, 115), 1006, 100), 1007, 97), 1008, 32), 1009, 45), 1010, 97), 1011, 32), 1012, 35), 1013, 32), 1014, 105), 1015, 110), 1016, 108), 1017, 105), 1018, 110), 1019, 101), 1020, 32), 1021, 99), 1022, 111), 1023, 109), 1024, 109), 1025, 101), 1026, 110), 1027, 116), 1028, 10);
fn run_v14(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 29, init_parser(load_v14(s)), 0)), 14, 1);
fn load_v15(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 47), 1001, 100), 1002, 101), 1003, 118), 1004, 47), 1005, 115), 1006, 100), 1007, 97), 1008, 32), 1009, 45), 1010, 97), 1011, 10), 1012, 47), 1013, 100), 1014, 101), 1015, 118), 1016, 47), 1017, 115), 1018, 100), 1019, 98), 1020, 32), 1021, 45), 1022, 97), 1023, 10), 1024, 47), 1025, 100), 1026, 101), 1027, 118), 1028, 47), 1029, 110), 1030, 118), 1031, 109), 1032, 101), 1033, 48), 1034, 110), 1035, 49), 1036, 32), 1037, 45), 1038, 97), 1039, 10);
fn run_v15(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 40, init_parser(load_v15(s)), 0)), 15, 1);
fn load_v16(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 10), 1001, 10), 1002, 32), 1003, 32), 1004, 35), 1005, 32), 1006, 98), 1007, 108), 1008, 97), 1009, 110), 1010, 107), 1011, 32), 1012, 108), 1013, 105), 1014, 110), 1015, 101), 1016, 115), 1017, 10), 1018, 68), 1019, 69), 1020, 86), 1021, 73), 1022, 67), 1023, 69), 1024, 83), 1025, 67), 1026, 65), 1027, 78), 1028, 32), 1029, 45), 1030, 97), 1031, 10);
fn run_v16(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 32, init_parser(load_v16(s)), 0)), 16, 1);
fn load_v17(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 47), 1001, 100), 1002, 101), 1003, 118), 1004, 47), 1005, 115), 1006, 100), 1007, 97), 1008, 32), 1009, 45), 1010, 97), 1011, 32), 1012, 45), 1013, 72), 1014, 32), 1015, 45), 1016, 116);
fn run_v17(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 17, init_parser(load_v17(s)), 0)), 17, 1);
fn load_v18(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 47), 1001, 100), 1002, 101), 1003, 118), 1004, 47), 1005, 115), 1006, 100), 1007, 100), 1008, 32), 1009, 45), 1010, 100), 1011, 32), 1012, 115), 1013, 99), 1014, 115), 1015, 105), 1016, 32), 1017, 45), 1018, 72), 1019, 13), 1020, 10), 1021, 47), 1022, 100), 1023, 101), 1024, 118), 1025, 47), 1026, 115), 1027, 100), 1028, 101), 1029, 32), 1030, 45), 1031, 100), 1032, 32), 1033, 115), 1034, 97), 1035, 116), 1036, 32), 1037, 45), 1038, 97), 1039, 13), 1040, 10);
fn run_v18(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 41, init_parser(load_v18(s)), 0)), 18, 1);
fn load_v19(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 32), 1001, 32), 1002, 47), 1003, 100), 1004, 101), 1005, 118), 1006, 47), 1007, 115), 1008, 100), 1009, 97), 1010, 32), 1011, 45), 1012, 97), 1013, 32), 1014, 45), 1015, 77), 1016, 32), 1017, 111), 1018, 110), 1019, 99), 1020, 101), 1021, 32), 1022, 45), 1023, 109), 1024, 32), 1025, 111), 1026, 112), 1027, 115), 1028, 64), 1029, 108), 1030, 111), 1031, 99), 1032, 97), 1033, 108), 1034, 10);
fn run_v19(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 35, init_parser(load_v19(s)), 0)), 19, 1);
fn load_v20(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 47), 1001, 100), 1002, 101), 1003, 118), 1004, 47), 1005, 110), 1006, 118), 1007, 109), 1008, 101), 1009, 48), 1010, 110), 1011, 49), 1012, 32), 1013, 45), 1014, 115), 1015, 32), 1016, 40), 1017, 83), 1018, 47), 1019, 46), 1020, 46), 1021, 47), 1022, 46), 1023, 46), 1024, 47), 1025, 46), 1026, 47), 1027, 48), 1028, 51), 1029, 41), 1030, 10);
fn run_v20(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 31, init_parser(load_v20(s)), 0)), 20, 1);
fn load_v21(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 47), 1001, 100), 1002, 101), 1003, 118), 1004, 47), 1005, 115), 1006, 100), 1007, 122), 1008, 32), 1009, 45), 1010, 100), 1011, 32), 1012, 97), 1013, 117), 1014, 116), 1015, 111), 1016, 32), 1017, 45), 1018, 97), 1019, 32), 1020, 45), 1021, 87), 1022, 32), 1023, 51), 1024, 44), 1025, 51), 1026, 53), 1027, 44), 1028, 52), 1029, 53), 1030, 10);
fn run_v21(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 31, init_parser(load_v21(s)), 0)), 21, 1);
fn run_v22(s: ints) -> ints = tally(finish_doc(init_parser(s)), 22, 0);
fn load_v23(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 35), 1001, 32), 1002, 111), 1003, 110), 1004, 108), 1005, 121), 1006, 32), 1007, 99), 1008, 111), 1009, 109), 1010, 109), 1011, 101), 1012, 110), 1013, 116), 1014, 10);
fn run_v23(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 15, init_parser(load_v23(s)), 0)), 23, 0);
fn load_v24(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(s, 1000, 32), 1001, 32), 1002, 32), 1003, 10), 1004, 32), 1005, 32), 1006, 10);
fn run_v24(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 7, init_parser(load_v24(s)), 0)), 24, 0);
fn load_v25(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 68), 1001, 69), 1002, 86), 1003, 73), 1004, 67), 1005, 69), 1006, 83), 1007, 67), 1008, 65), 1009, 78), 1010, 10), 1011, 68), 1012, 69), 1013, 86), 1014, 73), 1015, 67), 1016, 69), 1017, 83), 1018, 67), 1019, 65), 1020, 78), 1021, 10);
fn run_v25(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 22, init_parser(load_v25(s)), 0)), 25, 0);
fn load_v26(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 68), 1001, 69), 1002, 86), 1003, 73), 1004, 67), 1005, 69), 1006, 83), 1007, 67), 1008, 65), 1009, 78), 1010, 32), 1011, 45), 1012, 97), 1013, 10), 1014, 68), 1015, 69), 1016, 86), 1017, 73), 1018, 67), 1019, 69), 1020, 83), 1021, 67), 1022, 65), 1023, 78), 1024, 32), 1025, 45), 1026, 72), 1027, 10);
fn run_v26(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 28, init_parser(load_v26(s)), 0)), 26, 0);
fn load_v27(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 47), 1001, 100), 1002, 101), 1003, 118), 1004, 47), 1005, 104), 1006, 100), 1007, 97), 1008, 32), 1009, 45), 1010, 97), 1011, 10);
fn run_v27(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 12, init_parser(load_v27(s)), 0)), 27, 0);
fn load_v28(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 47), 1001, 100), 1002, 101), 1003, 118), 1004, 47), 1005, 118), 1006, 100), 1007, 97), 1008, 32), 1009, 45), 1010, 97), 1011, 10);
fn run_v28(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 12, init_parser(load_v28(s)), 0)), 28, 0);
fn load_v29(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 47), 1001, 100), 1002, 101), 1003, 118), 1004, 47), 1005, 115), 1006, 100), 1007, 32), 1008, 45), 1009, 97), 1010, 10);
fn run_v29(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 11, init_parser(load_v29(s)), 0)), 29, 0);
fn load_v30(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 47), 1001, 100), 1002, 101), 1003, 118), 1004, 47), 1005, 110), 1006, 118), 1007, 109), 1008, 101), 1009, 32), 1010, 45), 1011, 97), 1012, 10);
fn run_v30(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 13, init_parser(load_v30(s)), 0)), 30, 0);
fn load_v31(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(s, 1000, 102), 1001, 111), 1002, 111), 1003, 32), 1004, 45), 1005, 97), 1006, 10);
fn run_v31(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 7, init_parser(load_v31(s)), 0)), 31, 0);
fn load_v32(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 47), 1001, 100), 1002, 101), 1003, 118), 1004, 47), 1005, 115), 1006, 100), 1007, 97), 1008, 32), 1009, 45), 1010, 90), 1011, 10);
fn run_v32(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 12, init_parser(load_v32(s)), 0)), 32, 0);
fn load_v33(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 47), 1001, 100), 1002, 101), 1003, 118), 1004, 47), 1005, 115), 1006, 100), 1007, 97), 1008, 32), 1009, 45), 1010, 120), 1011, 10);
fn run_v33(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 12, init_parser(load_v33(s)), 0)), 33, 0);
fn load_v34(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 47), 1001, 100), 1002, 101), 1003, 118), 1004, 47), 1005, 115), 1006, 100), 1007, 97), 1008, 32), 1009, 45), 1010, 97), 1011, 32), 1012, 45), 1013, 113), 1014, 32), 1015, 101), 1016, 114), 1017, 114), 1018, 111), 1019, 114), 1020, 115), 1021, 111), 1022, 110), 1023, 108), 1024, 121), 1025, 10);
fn run_v34(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 26, init_parser(load_v34(s)), 0)), 34, 0);
fn load_v35(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 47), 1001, 100), 1002, 101), 1003, 118), 1004, 47), 1005, 115), 1006, 100), 1007, 97), 1008, 32), 1009, 45), 1010, 97), 1011, 98), 1012, 10);
fn run_v35(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 13, init_parser(load_v35(s)), 0)), 35, 0);
fn load_v36(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 47), 1001, 100), 1002, 101), 1003, 118), 1004, 47), 1005, 115), 1006, 100), 1007, 97), 1008, 32), 1009, 45), 1010, 10);
fn run_v36(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 11, init_parser(load_v36(s)), 0)), 36, 0);
fn load_v37(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 47), 1001, 100), 1002, 101), 1003, 118), 1004, 47), 1005, 115), 1006, 100), 1007, 97), 1008, 32), 1009, 45), 1010, 45), 1011, 97), 1012, 108), 1013, 108), 1014, 10);
fn run_v37(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 15, init_parser(load_v37(s)), 0)), 37, 0);
fn load_v38(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 47), 1001, 100), 1002, 101), 1003, 118), 1004, 47), 1005, 115), 1006, 100), 1007, 97), 1008, 32), 1009, 102), 1010, 111), 1011, 111), 1012, 10);
fn run_v38(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 13, init_parser(load_v38(s)), 0)), 38, 0);
fn load_v39(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 47), 1001, 100), 1002, 101), 1003, 118), 1004, 47), 1005, 115), 1006, 100), 1007, 97), 1008, 32), 1009, 45), 1010, 100), 1011, 10);
fn run_v39(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 12, init_parser(load_v39(s)), 0)), 39, 0);
fn load_v40(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 47), 1001, 100), 1002, 101), 1003, 118), 1004, 47), 1005, 115), 1006, 100), 1007, 97), 1008, 32), 1009, 45), 1010, 109), 1011, 10);
fn run_v40(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 12, init_parser(load_v40(s)), 0)), 40, 0);
fn load_v41(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 47), 1001, 100), 1002, 101), 1003, 118), 1004, 47), 1005, 115), 1006, 100), 1007, 97), 1008, 32), 1009, 45), 1010, 87), 1011, 10);
fn run_v41(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 12, init_parser(load_v41(s)), 0)), 41, 0);
fn load_v42(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 47), 1001, 100), 1002, 101), 1003, 118), 1004, 47), 1005, 115), 1006, 100), 1007, 97), 1008, 32), 1009, 45), 1010, 97), 1011, 9), 1012, 45), 1013, 72), 1014, 10);
fn run_v42(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 15, init_parser(load_v42(s)), 0)), 42, 0);
fn load_v43(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 47), 1001, 100), 1002, 101), 1003, 118), 1004, 47), 1005, 115), 1006, 100), 1007, 97), 1008, 32), 1009, 45), 1010, 97), 1011, 13), 1012, 47), 1013, 100), 1014, 101), 1015, 118), 1016, 47), 1017, 115), 1018, 100), 1019, 98), 1020, 32), 1021, 45), 1022, 97), 1023, 10);
fn run_v43(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 24, init_parser(load_v43(s)), 0)), 43, 0);
fn load_v44(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 47), 1001, 100), 1002, 101), 1003, 118), 1004, 47), 1005, 115), 1006, 100), 1007, 97), 1008, 32), 1009, 45), 1010, 97), 1011, 1), 1012, 10);
fn run_v44(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 13, init_parser(load_v44(s)), 0)), 44, 0);
fn load_v45(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 47), 1001, 100), 1002, 101), 1003, 118), 1004, 47), 1005, 115), 1006, 100), 1007, 97), 1008, 32), 1009, 45), 1010, 97), 1011, 127), 1012, 10);
fn run_v45(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 13, init_parser(load_v45(s)), 0)), 45, 0);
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
  let fail_cnt = g(s46, 2) in
  let all_ok = (fail_cnt == 0 ? 1 : 0) in
  ss(ss(ss(s46, 0, 1397576276), 3, 46), 4, all_ok);
