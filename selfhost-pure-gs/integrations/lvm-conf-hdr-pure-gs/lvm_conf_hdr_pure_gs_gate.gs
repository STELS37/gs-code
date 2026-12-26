fn g(s: ints, i: int) -> int = ints_get(s, i, 0);
fn ss(s: ints, i: int, v: int) -> ints = ints_set(s, i, v);
fn is_ws(b: int) -> int = (b == 32 ? 1 : (b == 9 ? 1 : 0));
fn is_ident_start(b: int) -> int = ((b >= 97 ? (b <= 122 ? 1 : 0) : 0) == 1 ? 1 : ((b >= 65 ? (b <= 90 ? 1 : 0) : 0) == 1 ? 1 : (b == 95 ? 1 : 0)));
fn is_ident_cont(b: int) -> int = (is_ident_start(b) == 1 ? 1 : ((b >= 48 ? (b <= 57 ? 1 : 0) : 0) == 1 ? 1 : 0));
fn is_bad_ctrl(b: int) -> int = (b == 127 ? 1 : (b < 32 ? (b == 9 ? 0 : (b == 10 ? 0 : (b == 13 ? 0 : 1))) : 0));
fn fail(s: ints) -> ints = ss(s, 10, 1);
fn match_sec_0(s: ints) -> int = (g(s, 16) == 6 ? (g(s, 50) == 99 ? (g(s, 51) == 111 ? (g(s, 52) == 110 ? (g(s, 53) == 102 ? (g(s, 54) == 105 ? (g(s, 55) == 103 ? 1 : 0) : 0) : 0) : 0) : 0) : 0) : 0);
fn match_sec_1(s: ints) -> int = (g(s, 16) == 7 ? (g(s, 50) == 100 ? (g(s, 51) == 101 ? (g(s, 52) == 118 ? (g(s, 53) == 105 ? (g(s, 54) == 99 ? (g(s, 55) == 101 ? (g(s, 56) == 115 ? 1 : 0) : 0) : 0) : 0) : 0) : 0) : 0) : 0);
fn match_sec_2(s: ints) -> int = (g(s, 16) == 10 ? (g(s, 50) == 97 ? (g(s, 51) == 108 ? (g(s, 52) == 108 ? (g(s, 53) == 111 ? (g(s, 54) == 99 ? (g(s, 55) == 97 ? (g(s, 56) == 116 ? (g(s, 57) == 105 ? (g(s, 58) == 111 ? (g(s, 59) == 110 ? 1 : 0) : 0) : 0) : 0) : 0) : 0) : 0) : 0) : 0) : 0) : 0);
fn match_sec_3(s: ints) -> int = (g(s, 16) == 3 ? (g(s, 50) == 108 ? (g(s, 51) == 111 ? (g(s, 52) == 103 ? 1 : 0) : 0) : 0) : 0);
fn match_sec_4(s: ints) -> int = (g(s, 16) == 6 ? (g(s, 50) == 98 ? (g(s, 51) == 97 ? (g(s, 52) == 99 ? (g(s, 53) == 107 ? (g(s, 54) == 117 ? (g(s, 55) == 112 ? 1 : 0) : 0) : 0) : 0) : 0) : 0) : 0);
fn match_sec_5(s: ints) -> int = (g(s, 16) == 5 ? (g(s, 50) == 115 ? (g(s, 51) == 104 ? (g(s, 52) == 101 ? (g(s, 53) == 108 ? (g(s, 54) == 108 ? 1 : 0) : 0) : 0) : 0) : 0) : 0);
fn match_sec_6(s: ints) -> int = (g(s, 16) == 6 ? (g(s, 50) == 103 ? (g(s, 51) == 108 ? (g(s, 52) == 111 ? (g(s, 53) == 98 ? (g(s, 54) == 97 ? (g(s, 55) == 108 ? 1 : 0) : 0) : 0) : 0) : 0) : 0) : 0);
fn match_sec_7(s: ints) -> int = (g(s, 16) == 10 ? (g(s, 50) == 97 ? (g(s, 51) == 99 ? (g(s, 52) == 116 ? (g(s, 53) == 105 ? (g(s, 54) == 118 ? (g(s, 55) == 97 ? (g(s, 56) == 116 ? (g(s, 57) == 105 ? (g(s, 58) == 111 ? (g(s, 59) == 110 ? 1 : 0) : 0) : 0) : 0) : 0) : 0) : 0) : 0) : 0) : 0) : 0);
fn match_sec_8(s: ints) -> int = (g(s, 16) == 8 ? (g(s, 50) == 109 ? (g(s, 51) == 101 ? (g(s, 52) == 116 ? (g(s, 53) == 97 ? (g(s, 54) == 100 ? (g(s, 55) == 97 ? (g(s, 56) == 116 ? (g(s, 57) == 97 ? 1 : 0) : 0) : 0) : 0) : 0) : 0) : 0) : 0) : 0);
fn match_sec_9(s: ints) -> int = (g(s, 16) == 6 ? (g(s, 50) == 114 ? (g(s, 51) == 101 ? (g(s, 52) == 112 ? (g(s, 53) == 111 ? (g(s, 54) == 114 ? (g(s, 55) == 116 ? 1 : 0) : 0) : 0) : 0) : 0) : 0) : 0);
fn match_sec_10(s: ints) -> int = (g(s, 16) == 8 ? (g(s, 50) == 100 ? (g(s, 51) == 109 ? (g(s, 52) == 101 ? (g(s, 53) == 118 ? (g(s, 54) == 101 ? (g(s, 55) == 110 ? (g(s, 56) == 116 ? (g(s, 57) == 100 ? 1 : 0) : 0) : 0) : 0) : 0) : 0) : 0) : 0) : 0);
fn lookup_sec(s: ints) -> int = (match_sec_0(s) == 1 ? 0 : ((match_sec_1(s) == 1 ? 1 : ((match_sec_2(s) == 1 ? 2 : ((match_sec_3(s) == 1 ? 3 : ((match_sec_4(s) == 1 ? 4 : ((match_sec_5(s) == 1 ? 5 : ((match_sec_6(s) == 1 ? 6 : ((match_sec_7(s) == 1 ? 7 : ((match_sec_8(s) == 1 ? 8 : ((match_sec_9(s) == 1 ? 9 : ((match_sec_10(s) == 1 ? 10 : (-1))))))))))))))))))))));
fn clear_tok(s: ints) -> ints = ss(ss(s, 16, 0), 32, 0);
fn store_tok_byte(s: ints, b: int) -> ints = (g(s, 16) < 40 ? ss(ss(s, 50 + g(s, 16), b), 16, g(s, 16) + 1) : fail(s));
fn mark_sec_ok(s: ints, idx: int) -> ints = (g(s, 20 + idx) == 1 ? fail(s) : ss(ss(ss(ss(s, 20 + idx, 1), 12, g(s, 12) + 1), 11, 1), 18, 0));
fn open_top_sec(s: ints) -> ints = (lookup_sec(s) < 0 ? fail(s) : mark_sec_ok(s, lookup_sec(s)));
fn open_top_sec_clr(s: ints) -> ints = clear_tok(open_top_sec(s));
fn handle_open_brace(s: ints) -> ints = (g(s, 11) == 0 ? (g(s, 18) == 1 ? open_top_sec_clr(s) : (g(s, 18) == 2 ? open_top_sec_clr(s) : fail(s))) : (g(s, 18) == 1 ? ss(ss(clear_tok(s), 11, g(s, 11) + 1), 18, 0) : (g(s, 18) == 2 ? ss(ss(clear_tok(s), 11, g(s, 11) + 1), 18, 0) : fail(s))));
fn close_brace_inner(s: ints) -> ints = (g(s, 11) == 0 ? fail(s) : (g(s, 19) > 0 ? fail(s) : ss(ss(s, 11, g(s, 11) - 1), 18, 0)));
fn handle_close_brace(s: ints) -> ints = (g(s, 18) == 3 ? (g(s, 32) == 1 ? close_brace_inner(ss(s, 32, 0)) : fail(s)) : (g(s, 18) == 1 ? fail(s) : (g(s, 18) == 2 ? fail(s) : close_brace_inner(s))));
fn handle_eq(s: ints) -> ints = (g(s, 11) == 0 ? fail(s) : (g(s, 18) == 1 ? ss(ss(s, 18, 3), 32, 0) : (g(s, 18) == 2 ? ss(ss(s, 18, 3), 32, 0) : fail(s))));
fn handle_nl_inner(s: ints) -> ints = (g(s, 14) == 1 ? fail(s) : (g(s, 18) == 3 ? (g(s, 32) == 1 ? (g(s, 19) > 0 ? ss(s, 13, 0) : ss(ss(ss(s, 13, 0), 18, 0), 32, 0)) : fail(s)) : (g(s, 18) == 1 ? fail(s) : (g(s, 18) == 2 ? fail(s) : ss(ss(s, 13, 0), 16, 0)))));
fn handle_nl(s: ints) -> ints = handle_nl_inner(ss(s, 15, 0));
fn handle_hash(s: ints) -> ints = (g(s, 18) == 1 ? fail(s) : (g(s, 18) == 2 ? fail(s) : (g(s, 18) == 3 ? (g(s, 32) == 1 ? ss(s, 13, 1) : fail(s)) : ss(s, 13, 1))));
fn handle_quote_in(s: ints, b: int) -> ints = (g(s, 31) == 1 ? ss(s, 31, 0) : (b == 92 ? ss(s, 31, 1) : (b == 34 ? ss(s, 14, 0) : (b == 10 ? fail(s) : (b == 13 ? fail(s) : s)))));
fn handle_val_byte(s: ints, b: int) -> ints = (b == 34 ? ss(ss(s, 14, 1), 32, 1) : (b == 91 ? ss(ss(s, 19, g(s, 19) + 1), 32, 1) : (b == 93 ? (g(s, 19) > 0 ? ss(ss(s, 19, g(s, 19) - 1), 32, 1) : fail(s)) : (b == 35 ? handle_hash(s) : (b == 125 ? handle_close_brace(s) : (is_ws(b) == 1 ? s : ss(s, 32, 1)))))));
fn handle_st0(s: ints, b: int) -> ints = (is_ws(b) == 1 ? s : (b == 35 ? ss(s, 13, 1) : (b == 125 ? handle_close_brace(s) : (is_ident_start(b) == 1 ? store_tok_byte(ss(ss(s, 16, 0), 18, 1), b) : fail(s)))));
fn handle_st1(s: ints, b: int) -> ints = (is_ident_cont(b) == 1 ? store_tok_byte(s, b) : (is_ws(b) == 1 ? ss(s, 18, 2) : (b == 123 ? handle_open_brace(s) : (b == 61 ? handle_eq(s) : fail(s)))));
fn handle_st2(s: ints, b: int) -> ints = (is_ws(b) == 1 ? s : (b == 123 ? handle_open_brace(s) : (b == 61 ? handle_eq(s) : fail(s))));
fn handle_norm(s: ints, b: int) -> ints = (g(s, 18) == 0 ? handle_st0(s, b) : (g(s, 18) == 1 ? handle_st1(s, b) : (g(s, 18) == 2 ? handle_st2(s, b) : handle_val_byte(s, b))));
fn handle_live(s: ints, b: int) -> ints = (g(s, 14) == 1 ? handle_quote_in(s, b) : (b == 10 ? handle_nl(s) : (g(s, 13) == 1 ? s : handle_norm(s, b))));
fn step_ok(s: ints, b: int) -> ints = (is_bad_ctrl(b) == 1 ? fail(s) : (g(s, 15) == 1 ? (b == 10 ? handle_nl(s) : fail(s)) : (b == 13 ? ss(s, 15, 1) : handle_live(s, b))));
fn step_byte(s: ints, i: int, _p: int) -> ints = (g(s, 10) == 1 ? s : step_ok(s, g(s, 1000 + i)));
fn init_parser(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(s, 10, 0), 11, 0), 12, 0), 13, 0), 14, 0), 15, 0), 16, 0), 18, 0), 19, 0), 20, 0), 21, 0), 22, 0), 23, 0), 24, 0), 25, 0), 26, 0), 27, 0), 28, 0), 29, 0), 30, 0), 31, 0), 32, 0);
fn finish_doc(s: ints) -> ints = (g(s, 10) == 1 ? s : (g(s, 15) == 1 ? fail(s) : (g(s, 14) == 1 ? fail(s) : (g(s, 19) > 0 ? fail(s) : (g(s, 11) > 0 ? fail(s) : (g(s, 18) == 1 ? fail(s) : (g(s, 18) == 2 ? fail(s) : (g(s, 12) == 0 ? fail(s) : s))))))));
fn tally(s: ints, idx: int, exp_ok: int) -> ints = ((g(s, 10) == 0 ? 1 : 0) == exp_ok ? ss(s, 1, g(s, 1) + 1) : ss(ss(s, 2, g(s, 2) + 1), 100 + idx, 1));
fn load_v0(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 103), 1001, 108), 1002, 111), 1003, 98), 1004, 97), 1005, 108), 1006, 32), 1007, 123), 1008, 10), 1009, 32), 1010, 32), 1011, 117), 1012, 115), 1013, 101), 1014, 95), 1015, 108), 1016, 118), 1017, 109), 1018, 101), 1019, 116), 1020, 97), 1021, 100), 1022, 32), 1023, 61), 1024, 32), 1025, 48), 1026, 10), 1027, 125), 1028, 10);
fn run_v0(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 29, init_parser(load_v0(s)), 0)), 0, 1);
fn load_v1(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 103), 1001, 108), 1002, 111), 1003, 98), 1004, 97), 1005, 108), 1006, 32), 1007, 123), 1008, 32), 1009, 117), 1010, 115), 1011, 101), 1012, 95), 1013, 108), 1014, 118), 1015, 109), 1016, 101), 1017, 116), 1018, 97), 1019, 100), 1020, 32), 1021, 61), 1022, 32), 1023, 48), 1024, 32), 1025, 125), 1026, 10);
fn run_v1(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 27, init_parser(load_v1(s)), 0)), 1, 1);
fn load_v2(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 99), 1001, 111), 1002, 110), 1003, 102), 1004, 105), 1005, 103), 1006, 32), 1007, 123), 1008, 10), 1009, 32), 1010, 32), 1011, 99), 1012, 104), 1013, 101), 1014, 99), 1015, 107), 1016, 115), 1017, 32), 1018, 61), 1019, 32), 1020, 49), 1021, 10), 1022, 32), 1023, 32), 1024, 97), 1025, 98), 1026, 111), 1027, 114), 1028, 116), 1029, 95), 1030, 111), 1031, 110), 1032, 95), 1033, 101), 1034, 114), 1035, 114), 1036, 111), 1037, 114), 1038, 115), 1039, 32), 1040, 61), 1041, 32), 1042, 48), 1043, 10), 1044, 125), 1045, 10);
fn run_v2(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 46, init_parser(load_v2(s)), 0)), 2, 1);
fn load_v3(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 100), 1001, 101), 1002, 118), 1003, 105), 1004, 99), 1005, 101), 1006, 115), 1007, 32), 1008, 123), 1009, 10), 1010, 32), 1011, 32), 1012, 100), 1013, 105), 1014, 114), 1015, 32), 1016, 61), 1017, 32), 1018, 34), 1019, 47), 1020, 100), 1021, 101), 1022, 118), 1023, 34), 1024, 10), 1025, 32), 1026, 32), 1027, 102), 1028, 105), 1029, 108), 1030, 116), 1031, 101), 1032, 114), 1033, 32), 1034, 61), 1035, 32), 1036, 91), 1037, 32), 1038, 34), 1039, 97), 1040, 124), 1041, 46), 1042, 42), 1043, 124), 1044, 34), 1045, 32), 1046, 93), 1047, 10), 1048, 125), 1049, 10);
fn run_v3(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 50, init_parser(load_v3(s)), 0)), 3, 1);
fn load_v4(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 97), 1001, 108), 1002, 108), 1003, 111), 1004, 99), 1005, 97), 1006, 116), 1007, 105), 1008, 111), 1009, 110), 1010, 32), 1011, 123), 1012, 10), 1013, 32), 1014, 32), 1015, 109), 1016, 97), 1017, 120), 1018, 105), 1019, 109), 1020, 105), 1021, 115), 1022, 101), 1023, 95), 1024, 99), 1025, 108), 1026, 105), 1027, 110), 1028, 103), 1029, 32), 1030, 61), 1031, 32), 1032, 49), 1033, 10), 1034, 32), 1035, 32), 1036, 109), 1037, 105), 1038, 114), 1039, 114), 1040, 111), 1041, 114), 1042, 95), 1043, 108), 1044, 111), 1045, 103), 1046, 115), 1047, 95), 1048, 114), 1049, 101), 1050, 113), 1051, 117), 1052, 105), 1053, 114), 1054, 101), 1055, 95), 1056, 115), 1057, 101), 1058, 112), 1059, 97), 1060, 114), 1061, 97), 1062, 116), 1063, 101), 1064, 95), 1065, 112), 1066, 118), 1067, 115), 1068, 32), 1069, 61), 1070, 32), 1071, 48), 1072, 10), 1073, 125), 1074, 10);
fn run_v4(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 75, init_parser(load_v4(s)), 0)), 4, 1);
fn load_v5(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 108), 1001, 111), 1002, 103), 1003, 32), 1004, 123), 1005, 10), 1006, 32), 1007, 32), 1008, 118), 1009, 101), 1010, 114), 1011, 98), 1012, 111), 1013, 115), 1014, 101), 1015, 32), 1016, 61), 1017, 32), 1018, 48), 1019, 10), 1020, 32), 1021, 32), 1022, 115), 1023, 121), 1024, 115), 1025, 108), 1026, 111), 1027, 103), 1028, 32), 1029, 61), 1030, 32), 1031, 49), 1032, 10), 1033, 32), 1034, 32), 1035, 108), 1036, 101), 1037, 118), 1038, 101), 1039, 108), 1040, 32), 1041, 61), 1042, 32), 1043, 48), 1044, 10), 1045, 125), 1046, 10);
fn run_v5(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 47, init_parser(load_v5(s)), 0)), 5, 1);
fn load_v6(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 98), 1001, 97), 1002, 99), 1003, 107), 1004, 117), 1005, 112), 1006, 32), 1007, 123), 1008, 10), 1009, 32), 1010, 32), 1011, 98), 1012, 97), 1013, 99), 1014, 107), 1015, 117), 1016, 112), 1017, 32), 1018, 61), 1019, 32), 1020, 49), 1021, 10), 1022, 32), 1023, 32), 1024, 98), 1025, 97), 1026, 99), 1027, 107), 1028, 117), 1029, 112), 1030, 95), 1031, 100), 1032, 105), 1033, 114), 1034, 32), 1035, 61), 1036, 32), 1037, 34), 1038, 47), 1039, 101), 1040, 116), 1041, 99), 1042, 47), 1043, 108), 1044, 118), 1045, 109), 1046, 47), 1047, 98), 1048, 97), 1049, 99), 1050, 107), 1051, 117), 1052, 112), 1053, 34), 1054, 10), 1055, 125), 1056, 10);
fn run_v6(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 57, init_parser(load_v6(s)), 0)), 6, 1);
fn load_v7(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 115), 1001, 104), 1002, 101), 1003, 108), 1004, 108), 1005, 32), 1006, 123), 1007, 10), 1008, 32), 1009, 32), 1010, 104), 1011, 105), 1012, 115), 1013, 116), 1014, 111), 1015, 114), 1016, 121), 1017, 95), 1018, 115), 1019, 105), 1020, 122), 1021, 101), 1022, 32), 1023, 61), 1024, 32), 1025, 49), 1026, 48), 1027, 48), 1028, 10), 1029, 125), 1030, 10);
fn run_v7(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 31, init_parser(load_v7(s)), 0)), 7, 1);
fn load_v8(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 97), 1001, 99), 1002, 116), 1003, 105), 1004, 118), 1005, 97), 1006, 116), 1007, 105), 1008, 111), 1009, 110), 1010, 32), 1011, 123), 1012, 10), 1013, 32), 1014, 32), 1015, 99), 1016, 104), 1017, 101), 1018, 99), 1019, 107), 1020, 115), 1021, 32), 1022, 61), 1023, 32), 1024, 48), 1025, 10), 1026, 32), 1027, 32), 1028, 117), 1029, 100), 1030, 101), 1031, 118), 1032, 95), 1033, 115), 1034, 121), 1035, 110), 1036, 99), 1037, 32), 1038, 61), 1039, 32), 1040, 49), 1041, 10), 1042, 125), 1043, 10);
fn run_v8(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 44, init_parser(load_v8(s)), 0)), 8, 1);
fn load_v9(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 109), 1001, 101), 1002, 116), 1003, 97), 1004, 100), 1005, 97), 1006, 116), 1007, 97), 1008, 32), 1009, 123), 1010, 10), 1011, 32), 1012, 32), 1013, 112), 1014, 118), 1015, 109), 1016, 101), 1017, 116), 1018, 97), 1019, 100), 1020, 97), 1021, 116), 1022, 97), 1023, 99), 1024, 111), 1025, 112), 1026, 105), 1027, 101), 1028, 115), 1029, 32), 1030, 61), 1031, 32), 1032, 49), 1033, 10), 1034, 125), 1035, 10);
fn run_v9(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 36, init_parser(load_v9(s)), 0)), 9, 1);
fn load_v10(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 114), 1001, 101), 1002, 112), 1003, 111), 1004, 114), 1005, 116), 1006, 32), 1007, 123), 1008, 10), 1009, 32), 1010, 32), 1011, 99), 1012, 111), 1013, 109), 1014, 112), 1015, 97), 1016, 99), 1017, 116), 1018, 95), 1019, 111), 1020, 117), 1021, 116), 1022, 112), 1023, 117), 1024, 116), 1025, 32), 1026, 61), 1027, 32), 1028, 48), 1029, 10), 1030, 32), 1031, 32), 1032, 97), 1033, 108), 1034, 105), 1035, 103), 1036, 110), 1037, 101), 1038, 100), 1039, 32), 1040, 61), 1041, 32), 1042, 49), 1043, 10), 1044, 125), 1045, 10);
fn run_v10(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 46, init_parser(load_v10(s)), 0)), 10, 1);
fn load_v11(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 100), 1001, 109), 1002, 101), 1003, 118), 1004, 101), 1005, 110), 1006, 116), 1007, 100), 1008, 32), 1009, 123), 1010, 10), 1011, 32), 1012, 32), 1013, 109), 1014, 105), 1015, 114), 1016, 114), 1017, 111), 1018, 114), 1019, 95), 1020, 108), 1021, 105), 1022, 98), 1023, 114), 1024, 97), 1025, 114), 1026, 121), 1027, 32), 1028, 61), 1029, 32), 1030, 34), 1031, 108), 1032, 105), 1033, 98), 1034, 100), 1035, 101), 1036, 118), 1037, 109), 1038, 97), 1039, 112), 1040, 112), 1041, 101), 1042, 114), 1043, 45), 1044, 101), 1045, 118), 1046, 101), 1047, 110), 1048, 116), 1049, 45), 1050, 108), 1051, 118), 1052, 109), 1053, 50), 1054, 109), 1055, 105), 1056, 114), 1057, 114), 1058, 111), 1059, 114), 1060, 46), 1061, 115), 1062, 111), 1063, 34), 1064, 10), 1065, 125), 1066, 10);
fn run_v11(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 67, init_parser(load_v11(s)), 0)), 11, 1);
fn load_v12(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 103), 1001, 108), 1002, 111), 1003, 98), 1004, 97), 1005, 108), 1006, 32), 1007, 123), 1008, 13), 1009, 10), 1010, 32), 1011, 32), 1012, 108), 1013, 111), 1014, 99), 1015, 107), 1016, 105), 1017, 110), 1018, 103), 1019, 95), 1020, 116), 1021, 121), 1022, 112), 1023, 101), 1024, 32), 1025, 61), 1026, 32), 1027, 49), 1028, 13), 1029, 10), 1030, 125), 1031, 13), 1032, 10);
fn run_v12(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 33, init_parser(load_v12(s)), 0)), 12, 1);
fn load_v13(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 35), 1001, 32), 1002, 76), 1003, 86), 1004, 77), 1005, 50), 1006, 32), 1007, 99), 1008, 111), 1009, 110), 1010, 102), 1011, 105), 1012, 103), 1013, 10), 1014, 103), 1015, 108), 1016, 111), 1017, 98), 1018, 97), 1019, 108), 1020, 32), 1021, 123), 1022, 10), 1023, 32), 1024, 32), 1025, 35), 1026, 32), 1027, 99), 1028, 111), 1029, 109), 1030, 109), 1031, 101), 1032, 110), 1033, 116), 1034, 32), 1035, 105), 1036, 110), 1037, 115), 1038, 105), 1039, 100), 1040, 101), 1041, 10), 1042, 32), 1043, 32), 1044, 117), 1045, 109), 1046, 97), 1047, 115), 1048, 107), 1049, 32), 1050, 61), 1051, 32), 1052, 48), 1053, 55), 1054, 55), 1055, 32), 1056, 35), 1057, 32), 1058, 105), 1059, 110), 1060, 108), 1061, 105), 1062, 110), 1063, 101), 1064, 10), 1065, 125), 1066, 10);
fn run_v13(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 67, init_parser(load_v13(s)), 0)), 13, 1);
fn load_v14(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 100), 1001, 101), 1002, 118), 1003, 105), 1004, 99), 1005, 101), 1006, 115), 1007, 32), 1008, 123), 1009, 10), 1010, 32), 1011, 32), 1012, 116), 1013, 121), 1014, 112), 1015, 101), 1016, 115), 1017, 32), 1018, 61), 1019, 32), 1020, 91), 1021, 32), 1022, 34), 1023, 110), 1024, 118), 1025, 109), 1026, 101), 1027, 34), 1028, 44), 1029, 32), 1030, 54), 1031, 52), 1032, 32), 1033, 93), 1034, 10), 1035, 32), 1036, 32), 1037, 115), 1038, 117), 1039, 98), 1040, 32), 1041, 123), 1042, 10), 1043, 32), 1044, 32), 1045, 32), 1046, 32), 1047, 101), 1048, 110), 1049, 97), 1050, 98), 1051, 108), 1052, 101), 1053, 100), 1054, 32), 1055, 61), 1056, 32), 1057, 49), 1058, 10), 1059, 32), 1060, 32), 1061, 125), 1062, 10), 1063, 125), 1064, 10);
fn run_v14(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 65, init_parser(load_v14(s)), 0)), 14, 1);
fn load_v15(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 103), 1001, 108), 1002, 111), 1003, 98), 1004, 97), 1005, 108), 1006, 32), 1007, 123), 1008, 10), 1009, 32), 1010, 32), 1011, 97), 1012, 32), 1013, 123), 1014, 10), 1015, 32), 1016, 32), 1017, 32), 1018, 32), 1019, 98), 1020, 32), 1021, 123), 1022, 10), 1023, 32), 1024, 32), 1025, 32), 1026, 32), 1027, 32), 1028, 32), 1029, 102), 1030, 108), 1031, 97), 1032, 103), 1033, 32), 1034, 61), 1035, 32), 1036, 49), 1037, 10), 1038, 32), 1039, 32), 1040, 32), 1041, 32), 1042, 125), 1043, 10), 1044, 32), 1045, 32), 1046, 125), 1047, 10), 1048, 125), 1049, 10);
fn run_v15(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 50, init_parser(load_v15(s)), 0)), 15, 1);
fn load_v16(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 103), 1001, 108), 1002, 111), 1003, 98), 1004, 97), 1005, 108), 1006, 32), 1007, 123), 1008, 32), 1009, 117), 1010, 109), 1011, 97), 1012, 115), 1013, 107), 1014, 32), 1015, 61), 1016, 32), 1017, 48), 1018, 55), 1019, 55), 1020, 32), 1021, 125);
fn run_v16(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 22, init_parser(load_v16(s)), 0)), 16, 1);
fn load_v17(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 103), 1001, 108), 1002, 111), 1003, 98), 1004, 97), 1005, 108), 1006, 9), 1007, 123), 1008, 10), 1009, 9), 1010, 117), 1011, 109), 1012, 97), 1013, 115), 1014, 107), 1015, 9), 1016, 61), 1017, 9), 1018, 48), 1019, 55), 1020, 55), 1021, 10), 1022, 125), 1023, 10);
fn run_v17(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 24, init_parser(load_v17(s)), 0)), 17, 1);
fn load_v18(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 99), 1001, 111), 1002, 110), 1003, 102), 1004, 105), 1005, 103), 1006, 32), 1007, 123), 1008, 10), 1009, 32), 1010, 32), 1011, 99), 1012, 104), 1013, 101), 1014, 99), 1015, 107), 1016, 115), 1017, 32), 1018, 61), 1019, 32), 1020, 49), 1021, 10), 1022, 125), 1023, 10), 1024, 100), 1025, 101), 1026, 118), 1027, 105), 1028, 99), 1029, 101), 1030, 115), 1031, 32), 1032, 123), 1033, 10), 1034, 32), 1035, 32), 1036, 115), 1037, 99), 1038, 97), 1039, 110), 1040, 95), 1041, 108), 1042, 118), 1043, 115), 1044, 32), 1045, 61), 1046, 32), 1047, 48), 1048, 10), 1049, 125), 1050, 10), 1051, 103), 1052, 108), 1053, 111), 1054, 98), 1055, 97), 1056, 108), 1057, 32), 1058, 123), 1059, 10), 1060, 32), 1061, 32), 1062, 117), 1063, 115), 1064, 101), 1065, 95), 1066, 108), 1067, 118), 1068, 109), 1069, 108), 1070, 111), 1071, 99), 1072, 107), 1073, 100), 1074, 32), 1075, 61), 1076, 32), 1077, 48), 1078, 10), 1079, 125), 1080, 10);
fn run_v18(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 81, init_parser(load_v18(s)), 0)), 18, 1);
fn load_v19(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 115), 1001, 104), 1002, 101), 1003, 108), 1004, 108), 1005, 32), 1006, 123), 1007, 10), 1008, 125), 1009, 10);
fn run_v19(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 10, init_parser(load_v19(s)), 0)), 19, 1);
fn load_v20(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 98), 1001, 97), 1002, 99), 1003, 107), 1004, 117), 1005, 112), 1006, 32), 1007, 123), 1008, 10), 1009, 32), 1010, 32), 1011, 97), 1012, 114), 1013, 99), 1014, 104), 1015, 105), 1016, 118), 1017, 101), 1018, 95), 1019, 100), 1020, 105), 1021, 114), 1022, 32), 1023, 61), 1024, 32), 1025, 34), 1026, 47), 1027, 101), 1028, 116), 1029, 99), 1030, 47), 1031, 108), 1032, 118), 1033, 109), 1034, 47), 1035, 97), 1036, 114), 1037, 99), 1038, 104), 1039, 35), 1040, 49), 1041, 34), 1042, 10), 1043, 125), 1044, 10);
fn run_v20(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 45, init_parser(load_v20(s)), 0)), 20, 1);
fn load_v21(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 108), 1001, 111), 1002, 103), 1003, 32), 1004, 123), 1005, 10), 1006, 32), 1007, 32), 1008, 102), 1009, 105), 1010, 108), 1011, 101), 1012, 32), 1013, 61), 1014, 32), 1015, 34), 1016, 47), 1017, 116), 1018, 109), 1019, 112), 1020, 47), 1021, 123), 1022, 108), 1023, 118), 1024, 109), 1025, 125), 1026, 46), 1027, 108), 1028, 111), 1029, 103), 1030, 34), 1031, 10), 1032, 125), 1033, 10);
fn run_v21(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 34, init_parser(load_v21(s)), 0)), 21, 1);
fn run_v22(s: ints) -> ints = tally(finish_doc(init_parser(s)), 22, 0);
fn load_v23(s: ints) -> ints = ss(ss(ss(ss(ss(ss(s, 1000, 32), 1001, 32), 1002, 32), 1003, 10), 1004, 9), 1005, 10);
fn run_v23(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 6, init_parser(load_v23(s)), 0)), 23, 0);
fn load_v24(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 35), 1001, 32), 1002, 106), 1003, 117), 1004, 115), 1005, 116), 1006, 32), 1007, 97), 1008, 32), 1009, 99), 1010, 111), 1011, 109), 1012, 109), 1013, 101), 1014, 110), 1015, 116), 1016, 10);
fn run_v24(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 17, init_parser(load_v24(s)), 0)), 24, 0);
fn load_v25(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 98), 1001, 111), 1002, 103), 1003, 117), 1004, 115), 1005, 32), 1006, 123), 1007, 10), 1008, 32), 1009, 32), 1010, 97), 1011, 32), 1012, 61), 1013, 32), 1014, 49), 1015, 10), 1016, 125), 1017, 10);
fn run_v25(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 18, init_parser(load_v25(s)), 0)), 25, 0);
fn load_v26(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 103), 1001, 108), 1002, 111), 1003, 98), 1004, 97), 1005, 108), 1006, 32), 1007, 123), 1008, 10), 1009, 125), 1010, 10), 1011, 103), 1012, 108), 1013, 111), 1014, 98), 1015, 97), 1016, 108), 1017, 32), 1018, 123), 1019, 10), 1020, 125), 1021, 10);
fn run_v26(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 22, init_parser(load_v26(s)), 0)), 26, 0);
fn load_v27(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 100), 1001, 101), 1002, 118), 1003, 105), 1004, 99), 1005, 101), 1006, 115), 1007, 32), 1008, 123), 1009, 32), 1010, 100), 1011, 105), 1012, 114), 1013, 32), 1014, 61), 1015, 32), 1016, 34), 1017, 47), 1018, 100), 1019, 101), 1020, 118), 1021, 34), 1022, 32), 1023, 125), 1024, 10), 1025, 100), 1026, 101), 1027, 118), 1028, 105), 1029, 99), 1030, 101), 1031, 115), 1032, 32), 1033, 123), 1034, 32), 1035, 125), 1036, 10);
fn run_v27(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 37, init_parser(load_v27(s)), 0)), 27, 0);
fn load_v28(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 99), 1001, 111), 1002, 110), 1003, 102), 1004, 105), 1005, 103), 1006, 32), 1007, 123), 1008, 32), 1009, 125), 1010, 10), 1011, 99), 1012, 111), 1013, 110), 1014, 102), 1015, 105), 1016, 103), 1017, 32), 1018, 123), 1019, 32), 1020, 125), 1021, 10);
fn run_v28(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 22, init_parser(load_v28(s)), 0)), 28, 0);
fn load_v29(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 100), 1001, 109), 1002, 101), 1003, 118), 1004, 101), 1005, 110), 1006, 116), 1007, 100), 1008, 32), 1009, 123), 1010, 32), 1011, 125), 1012, 10), 1013, 100), 1014, 109), 1015, 101), 1016, 118), 1017, 101), 1018, 110), 1019, 116), 1020, 100), 1021, 32), 1022, 123), 1023, 32), 1024, 125), 1025, 10);
fn run_v29(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 26, init_parser(load_v29(s)), 0)), 29, 0);
fn load_v30(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 103), 1001, 108), 1002, 111), 1003, 98), 1004, 97), 1005, 108), 1006, 32), 1007, 123), 1008, 10), 1009, 32), 1010, 32), 1011, 117), 1012, 109), 1013, 97), 1014, 115), 1015, 107), 1016, 32), 1017, 61), 1018, 32), 1019, 48), 1020, 55), 1021, 55), 1022, 10);
fn run_v30(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 23, init_parser(load_v30(s)), 0)), 30, 0);
fn load_v31(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 103), 1001, 108), 1002, 111), 1003, 98), 1004, 97), 1005, 108), 1006, 32), 1007, 123), 1008, 32), 1009, 125), 1010, 10), 1011, 125), 1012, 10);
fn run_v31(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 13, init_parser(load_v31(s)), 0)), 31, 0);
fn load_v32(s: ints) -> ints = ss(ss(s, 1000, 125), 1001, 10);
fn run_v32(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 2, init_parser(load_v32(s)), 0)), 32, 0);
fn load_v33(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 123), 1001, 32), 1002, 97), 1003, 32), 1004, 61), 1005, 32), 1006, 49), 1007, 32), 1008, 125), 1009, 10);
fn run_v33(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 10, init_parser(load_v33(s)), 0)), 33, 0);
fn load_v34(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 117), 1001, 109), 1002, 97), 1003, 115), 1004, 107), 1005, 32), 1006, 61), 1007, 32), 1008, 48), 1009, 55), 1010, 55), 1011, 10);
fn run_v34(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 12, init_parser(load_v34(s)), 0)), 34, 0);
fn load_v35(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(s, 1000, 103), 1001, 108), 1002, 111), 1003, 98), 1004, 97), 1005, 108), 1006, 10);
fn run_v35(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 7, init_parser(load_v35(s)), 0)), 35, 0);
fn load_v36(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 103), 1001, 108), 1002, 111), 1003, 98), 1004, 97), 1005, 108), 1006, 32), 1007, 35), 1008, 32), 1009, 98), 1010, 97), 1011, 100), 1012, 10);
fn run_v36(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 13, init_parser(load_v36(s)), 0)), 36, 0);
fn load_v37(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 103), 1001, 108), 1002, 111), 1003, 98), 1004, 97), 1005, 108), 1006, 32), 1007, 123), 1008, 13), 1009, 32), 1010, 32), 1011, 117), 1012, 109), 1013, 97), 1014, 115), 1015, 107), 1016, 32), 1017, 61), 1018, 32), 1019, 48), 1020, 55), 1021, 55), 1022, 10), 1023, 125), 1024, 10);
fn run_v37(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 25, init_parser(load_v37(s)), 0)), 37, 0);
fn load_v38(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 103), 1001, 108), 1002, 111), 1003, 98), 1004, 97), 1005, 108), 1006, 32), 1007, 123), 1008, 0), 1009, 125), 1010, 10);
fn run_v38(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 11, init_parser(load_v38(s)), 0)), 38, 0);
fn load_v39(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 103), 1001, 108), 1002, 111), 1003, 98), 1004, 97), 1005, 108), 1006, 32), 1007, 123), 1008, 10), 1009, 32), 1010, 32), 1011, 97), 1012, 32), 1013, 61), 1014, 32), 1015, 7), 1016, 49), 1017, 10), 1018, 125), 1019, 10);
fn run_v39(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 20, init_parser(load_v39(s)), 0)), 39, 0);
fn load_v40(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 103), 1001, 108), 1002, 111), 1003, 98), 1004, 97), 1005, 108), 1006, 32), 1007, 123), 1008, 10), 1009, 32), 1010, 32), 1011, 97), 1012, 32), 1013, 61), 1014, 32), 1015, 127), 1016, 10), 1017, 125), 1018, 10);
fn run_v40(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 19, init_parser(load_v40(s)), 0)), 40, 0);
fn load_v41(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 35), 1001, 32), 1002, 98), 1003, 97), 1004, 100), 1005, 32), 1006, 27), 1007, 32), 1008, 99), 1009, 111), 1010, 109), 1011, 109), 1012, 101), 1013, 110), 1014, 116), 1015, 10), 1016, 103), 1017, 108), 1018, 111), 1019, 98), 1020, 97), 1021, 108), 1022, 32), 1023, 123), 1024, 32), 1025, 125), 1026, 10);
fn run_v41(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 27, init_parser(load_v41(s)), 0)), 41, 0);
fn load_v42(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 100), 1001, 101), 1002, 118), 1003, 105), 1004, 99), 1005, 101), 1006, 115), 1007, 32), 1008, 123), 1009, 10), 1010, 32), 1011, 32), 1012, 100), 1013, 105), 1014, 114), 1015, 32), 1016, 61), 1017, 32), 1018, 34), 1019, 47), 1020, 100), 1021, 101), 1022, 118), 1023, 10), 1024, 125), 1025, 10);
fn run_v42(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 26, init_parser(load_v42(s)), 0)), 42, 0);
fn load_v43(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 100), 1001, 101), 1002, 118), 1003, 105), 1004, 99), 1005, 101), 1006, 115), 1007, 32), 1008, 123), 1009, 32), 1010, 100), 1011, 105), 1012, 114), 1013, 32), 1014, 61), 1015, 32), 1016, 34), 1017, 47), 1018, 100), 1019, 101), 1020, 118);
fn run_v43(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 21, init_parser(load_v43(s)), 0)), 43, 0);
fn load_v44(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 103), 1001, 108), 1002, 111), 1003, 98), 1004, 97), 1005, 108), 1006, 32), 1007, 123), 1008, 10), 1009, 32), 1010, 32), 1011, 117), 1012, 109), 1013, 97), 1014, 115), 1015, 107), 1016, 32), 1017, 61), 1018, 10), 1019, 125), 1020, 10);
fn run_v44(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 21, init_parser(load_v44(s)), 0)), 44, 0);
fn load_v45(s: ints) -> ints = ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(ss(s, 1000, 100), 1001, 101), 1002, 118), 1003, 105), 1004, 99), 1005, 101), 1006, 115), 1007, 32), 1008, 123), 1009, 10), 1010, 32), 1011, 32), 1012, 102), 1013, 105), 1014, 108), 1015, 116), 1016, 101), 1017, 114), 1018, 32), 1019, 61), 1020, 32), 1021, 91), 1022, 32), 1023, 34), 1024, 97), 1025, 124), 1026, 46), 1027, 42), 1028, 124), 1029, 34), 1030, 10), 1031, 125), 1032, 10);
fn run_v45(s: ints) -> ints = tally(finish_doc(iterate(step_byte, 33, init_parser(load_v45(s)), 0)), 45, 0);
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
  ss(ss(ss(s46, 0, 1280724274), 3, 46), 4, all_ok);
