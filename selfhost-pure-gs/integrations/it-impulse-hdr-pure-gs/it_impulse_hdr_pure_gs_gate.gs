// Pure-GS zero-libc strict parser & security verifier for Impulse Tracker (.it) 192-byte module header
// Strict linear s:ints, no recursion, no nested iterate, no signed bit-31 shifts.
//
// Summary layout (s[0..7]):
//   s[0] = total tests (44)
//   s[1] = pass count
//   s[2] = fail count
//   s[3] = 0
//   s[4] = 1 (gate marker)
//   s[5] = 192 (header size)
//   s[6] = 1 if (total >= 40 && pass == total && fail == 0) else 0
//   s[7] = 1 (done)
//
// Per-test result slots (starting at 10, stride 3):
//   s[10 + i*3] = 1 (PASS) / 0 (FAIL)
//   s[11 + i*3] = expected error code
//   s[12 + i*3] = actual error code
//
// Scratch slots (500..516):
//   500 = err_code (0=OK, 1..16=reject codes)
//   501 = buf_len
//   502 = ord_num
//   503 = ins_num
//   504 = smp_num
//   505 = pat_num
//   506 = cwt
//   507 = cmwt
//   508 = flags
//   509 = global_vol
//   510 = mix_vol
//   511 = init_speed
//   512 = init_tempo
//   513 = sep
//   514 = table_end
//   515 = order_err
//   516 = name_err
//
// Buffer workspace: s[1000..3559] (up to 2560 bytes, 1 byte per slot)

fn r(s: ints, i: int) -> int = ints_get(s, i, 0);
fn w(s: ints, i: int, v: int) -> ints = ints_set(s, i, v);

fn zero_buf_step(s: ints, i: int, n: int) -> ints =
    w(s, 1000 + i, 0);

fn clear_scratch(s: ints) -> ints =
    let s1 = w(s, 500, 0) in
    let s2 = w(s1, 501, 0) in
    let s3 = w(s2, 502, 0) in
    let s4 = w(s3, 503, 0) in
    let s5 = w(s4, 504, 0) in
    let s6 = w(s5, 505, 0) in
    let s7 = w(s6, 506, 0) in
    let s8 = w(s7, 507, 0) in
    let s9 = w(s8, 508, 0) in
    let s10 = w(s9, 509, 0) in
    let s11 = w(s10, 510, 0) in
    let s12 = w(s11, 511, 0) in
    let s13 = w(s12, 512, 0) in
    let s14 = w(s13, 513, 0) in
    let s15 = w(s14, 514, 0) in
    let s16 = w(s15, 515, 0) in
    w(s16, 516, 0);

fn write_valid_base(s: ints) -> ints =
    let s0 = iterate(zero_buf_step, 260, s, 0) in
    let s1 = clear_scratch(s0) in
    let s2 = w(s1, 1000, 73) in       // 'I'
    let s3 = w(s2, 1001, 77) in       // 'M'
    let s4 = w(s3, 1002, 80) in       // 'P'
    let s5 = w(s4, 1003, 77) in       // 'M'
    let s6 = w(s5, 1032, 1) in        // ord_num = 1
    let s7 = w(s6, 1033, 0) in
    let s8 = w(s7, 1034, 0) in        // ins_num = 0
    let s9 = w(s8, 1035, 0) in
    let s10 = w(s9, 1036, 0) in       // smp_num = 0
    let s11 = w(s10, 1037, 0) in
    let s12 = w(s11, 1038, 1) in      // pat_num = 1
    let s13 = w(s12, 1039, 0) in
    let s14 = w(s13, 1040, 20) in     // cwt = 0x0214
    let s15 = w(s14, 1041, 2) in
    let s16 = w(s15, 1042, 0) in      // cmwt = 0x0200
    let s17 = w(s16, 1043, 2) in
    let s18 = w(s17, 1048, 128) in    // global_vol = 128
    let s19 = w(s18, 1049, 48) in     // mix_vol = 48
    let s20 = w(s19, 1050, 6) in      // init_speed = 6
    let s21 = w(s20, 1051, 125) in    // init_tempo = 125
    let s22 = w(s21, 1052, 128) in    // sep = 128
    let s23 = w(s22, 1192, 0) in      // order[0] = 0
    w(s23, 501, 197);                 // buf_len = 192 + 1 + 4 = 197

fn name_check_step(s: ints, i: int, p: int) -> ints =
    let b = r(s, 1004 + i) in
    let prev = r(s, 516) in
    let bad = (b != 0 && (b < 32 || b >= 127)) ? 1 : 0 in
    let nxt = (prev != 0 || bad != 0) ? 1 : 0 in
    w(s, 516, nxt);

fn order_check_step(s: ints, i: int, pat_num: int) -> ints =
    let entry = r(s, 1192 + i) in
    let prev = r(s, 515) in
    let ok_marker = (entry == 254 || entry == 255) ? 1 : 0 in
    let ok_pat = (entry < pat_num) ? 1 : 0 in
    let bad = (ok_marker == 0 && ok_pat == 0) ? 1 : 0 in
    let nxt = (prev != 0 || bad != 0) ? 1 : 0 in
    w(s, 515, nxt);

fn load_header_fields(s: ints) -> ints =
    let ord = r(s, 1032) + r(s, 1033) * 256 in
    let ins = r(s, 1034) + r(s, 1035) * 256 in
    let smp = r(s, 1036) + r(s, 1037) * 256 in
    let pat = r(s, 1038) + r(s, 1039) * 256 in
    let cwt = r(s, 1040) + r(s, 1041) * 256 in
    let cmwt = r(s, 1042) + r(s, 1043) * 256 in
    let flg = r(s, 1044) + r(s, 1045) * 256 in
    let gv = r(s, 1048) in
    let mv = r(s, 1049) in
    let spd = r(s, 1050) in
    let tmp = r(s, 1051) in
    let sep = r(s, 1052) in
    let tend = 192 + ord + (ins + smp + pat) * 4 in
    let s1 = w(s, 502, ord) in
    let s2 = w(s1, 503, ins) in
    let s3 = w(s2, 504, smp) in
    let s4 = w(s3, 505, pat) in
    let s5 = w(s4, 506, cwt) in
    let s6 = w(s5, 507, cmwt) in
    let s7 = w(s6, 508, flg) in
    let s8 = w(s7, 509, gv) in
    let s9 = w(s8, 510, mv) in
    let s10 = w(s9, 511, spd) in
    let s11 = w(s10, 512, tmp) in
    let s12 = w(s11, 513, sep) in
    w(s12, 514, tend);

fn eval_header_err(s: ints) -> ints =
    let blen = r(s, 501) in
    let m0 = r(s, 1000) in
    let m1 = r(s, 1001) in
    let m2 = r(s, 1002) in
    let m3 = r(s, 1003) in
    let nerr = r(s, 516) in
    let ord = r(s, 502) in
    let ins = r(s, 503) in
    let smp = r(s, 504) in
    let pat = r(s, 505) in
    let cwt = r(s, 506) in
    let cmwt = r(s, 507) in
    let gv = r(s, 509) in
    let mv = r(s, 510) in
    let spd = r(s, 511) in
    let tmp = r(s, 512) in
    let sep = r(s, 513) in
    let tend = r(s, 514) in
    let e =
        blen < 192 ? 1 :
        (m0 != 73 || m1 != 77 || m2 != 80 || m3 != 77) ? 2 :
        nerr != 0 ? 3 :
        (ord < 1 || ord > 256) ? 4 :
        ins > 99 ? 5 :
        smp > 99 ? 6 :
        pat > 200 ? 7 :
        cwt < 512 ? 8 :
        cmwt < 512 ? 9 :
        gv > 128 ? 10 :
        mv > 128 ? 11 :
        (spd < 1 || spd > 255) ? 12 :
        (tmp < 32 || tmp > 255) ? 13 :
        sep > 128 ? 14 :
        tend > blen ? 15 : 0
    in
    w(s, 500, e);

fn check_orders_if_ok(s: ints) -> ints =
    let e = r(s, 500) in
    let ord = r(s, 502) in
    let pat = r(s, 505) in
    let n = e == 0 ? ord : 0 in
    let s1 = iterate(order_check_step, n, s, pat) in
    let e1 = r(s1, 500) in
    let oerr = r(s1, 515) in
    let final_e = (e1 == 0 && oerr != 0) ? 16 : e1 in
    w(s1, 500, final_e);

fn validate_it(s: ints) -> ints =
    let s1 = iterate(name_check_step, 26, s, 0) in
    let s2 = load_header_fields(s1) in
    let s3 = eval_header_err(s2) in
    check_orders_if_ok(s3);

fn record_case(s: ints, idx: int, expected: int) -> ints =
    let s1 = validate_it(s) in
    let got = r(s1, 500) in
    let ok = got == expected ? 1 : 0 in
    let base = 10 + idx * 3 in
    let s2 = w(s1, base, ok) in
    let s3 = w(s2, base + 1, expected) in
    w(s3, base + 2, got);

// Helper to write a valid song name "Test Song 123!" at 1004..1017
fn write_sample_name(s: ints) -> ints =
    let s1 = w(s, 1004, 84) in   // T
    let s2 = w(s1, 1005, 101) in // e
    let s3 = w(s2, 1006, 115) in // s
    let s4 = w(s3, 1007, 116) in // t
    let s5 = w(s4, 1008, 32) in  // ' '
    let s6 = w(s5, 1009, 83) in  // S
    let s7 = w(s6, 1010, 111) in // o
    let s8 = w(s7, 1011, 110) in // n
    let s9 = w(s8, 1012, 103) in // g
    let s10 = w(s9, 1013, 32) in // ' '
    let s11 = w(s10, 1014, 49) in// '1'
    let s12 = w(s11, 1015, 50) in// '2'
    let s13 = w(s12, 1016, 51) in// '3'
    w(s13, 1017, 33);            // '!'

fn __l_0_10(s: ints) -> ints =
    // 0: minimal valid
    let s0 = record_case(write_valid_base(s), 0, 0) in
    // 1: valid with 254/255 markers
    let b1 = write_valid_base(s0) in
    let b1a = w(w(w(w(w(b1, 1032, 3), 1192, 0), 1193, 254), 1194, 255), 501, 199) in
    let s1 = record_case(b1a, 1, 0) in
    // 2: valid with ins=2, smp=3, pat=4
    let b2 = write_valid_base(s1) in
    let b2a = w(w(w(w(w(w(b2, 1032, 2), 1034, 2), 1036, 3), 1038, 4), 1193, 3), 501, 230) in
    let s2 = record_case(b2a, 2, 0) in
    // 3: valid max boundaries ord=256, ins=99, smp=99, pat=200, buf_len=2040
    let b3 = write_valid_base(s2) in
    let b3z = iterate(zero_buf_step, 256, w(b3, 1032, 0), 0) in
    let b3a = w(w(w(w(w(w(w(b3z, 1000, 73), 1001, 77), 1002, 80), 1003, 77), 1032, 0), 1033, 1), 1034, 99) in
    let b3b = w(w(w(w(w(w(b3a, 1036, 99), 1038, 200), 1040, 0), 1041, 2), 1042, 0), 1043, 2) in
    let b3c = w(w(w(w(w(w(b3b, 1048, 128), 1049, 128), 1050, 6), 1051, 125), 1052, 128), 501, 2040) in
    let s3 = record_case(b3c, 3, 0) in
    // 4: valid cwt=0x0200, cmwt=0x0200 exact min
    let b4 = write_valid_base(s3) in
    let s4 = record_case(w(b4, 1040, 0), 4, 0) in
    // 5: valid global_vol=0, mix_vol=0, sep=0
    let b5 = write_valid_base(s4) in
    let s5 = record_case(w(w(w(b5, 1048, 0), 1049, 0), 1052, 0), 5, 0) in
    // 6: valid init_speed=1, init_tempo=32 exact min
    let b6 = write_valid_base(s5) in
    let s6 = record_case(w(w(b6, 1050, 1), 1051, 32), 6, 0) in
    // 7: valid init_speed=255, init_tempo=255 exact max
    let b7 = write_valid_base(s6) in
    let s7 = record_case(w(w(b7, 1050, 255), 1051, 255), 7, 0) in
    // 8: valid printable ASCII song name
    let s8 = record_case(write_sample_name(write_valid_base(s7)), 8, 0) in
    // 9: valid extra payload bytes
    let s9 = record_case(w(write_valid_base(s8), 501, 512), 9, 0) in
    // 10: valid pat_num=0 with only 254/255 orders
    let b10 = write_valid_base(s9) in
    record_case(w(w(w(w(w(b10, 1032, 2), 1038, 0), 1192, 254), 1193, 255), 501, 194), 10, 0);

fn __l_11_21(s: ints) -> ints =
    // 11: truncated buf_len=0
    let s11 = record_case(w(write_valid_base(s), 501, 0), 11, 1) in
    // 12: truncated buf_len=191
    let s12 = record_case(w(write_valid_base(s11), 501, 191), 12, 1) in
    // 13: truncated buf_len=3
    let s13 = record_case(w(write_valid_base(s12), 501, 3), 13, 1) in
    // 14: bad magic byte 0
    let s14 = record_case(w(write_valid_base(s13), 1000, 88), 14, 2) in
    // 15: bad magic byte 1
    let s15 = record_case(w(write_valid_base(s14), 1001, 88), 15, 2) in
    // 16: bad magic byte 2
    let s16 = record_case(w(write_valid_base(s15), 1002, 88), 16, 2) in
    // 17: bad magic byte 3
    let s17 = record_case(w(write_valid_base(s16), 1003, 88), 17, 2) in
    // 18: bad song name control char 0x07 at 1004
    let s18 = record_case(w(write_valid_base(s17), 1004, 7), 18, 3) in
    // 19: bad song name DEL 0x7F at 1010
    let s19 = record_case(w(write_valid_base(s18), 1010, 127), 19, 3) in
    // 20: bad song name high byte 0x80 at 1029
    let s20 = record_case(w(write_valid_base(s19), 1029, 128), 20, 3) in
    // 21: ord_num = 0
    record_case(w(write_valid_base(s20), 1032, 0), 21, 4);

fn __l_22_32(s: ints) -> ints =
    // 22: ord_num = 257
    let s22 = record_case(w(w(write_valid_base(s), 1032, 1), 1033, 1), 22, 4) in
    // 23: ord_num = 65535
    let s23 = record_case(w(w(write_valid_base(s22), 1032, 255), 1033, 255), 23, 4) in
    // 24: ins_num = 100
    let s24 = record_case(w(write_valid_base(s23), 1034, 100), 24, 5) in
    // 25: ins_num = 256
    let s25 = record_case(w(w(write_valid_base(s24), 1034, 0), 1035, 1), 25, 5) in
    // 26: smp_num = 100
    let s26 = record_case(w(write_valid_base(s25), 1036, 100), 26, 6) in
    // 27: smp_num = 500
    let s27 = record_case(w(w(write_valid_base(s26), 1036, 244), 1037, 1), 27, 6) in
    // 28: pat_num = 201
    let s28 = record_case(w(write_valid_base(s27), 1038, 201), 28, 7) in
    // 29: pat_num = 1024
    let s29 = record_case(w(w(write_valid_base(s28), 1038, 0), 1039, 4), 29, 7) in
    // 30: cwt = 0x01FF (511)
    let s30 = record_case(w(w(write_valid_base(s29), 1040, 255), 1041, 1), 30, 8) in
    // 31: cwt = 0x0000
    let s31 = record_case(w(w(write_valid_base(s30), 1040, 0), 1041, 0), 31, 8) in
    // 32: cmwt = 0x01FF (511)
    record_case(w(w(write_valid_base(s31), 1042, 255), 1043, 1), 32, 9);

fn __l_33_43(s: ints) -> ints =
    // 33: cmwt = 0x0100
    let s33 = record_case(w(w(write_valid_base(s), 1042, 0), 1043, 1), 33, 9) in
    // 34: global_vol = 129
    let s34 = record_case(w(write_valid_base(s33), 1048, 129), 34, 10) in
    // 35: mix_vol = 129
    let s35 = record_case(w(write_valid_base(s34), 1049, 129), 35, 11) in
    // 36: init_speed = 0
    let s36 = record_case(w(write_valid_base(s35), 1050, 0), 36, 12) in
    // 37: init_tempo = 31
    let s37 = record_case(w(write_valid_base(s36), 1051, 31), 37, 13) in
    // 38: init_tempo = 0
    let s38 = record_case(w(write_valid_base(s37), 1051, 0), 38, 13) in
    // 39: sep = 129
    let s39 = record_case(w(write_valid_base(s38), 1052, 129), 39, 14) in
    // 40: table truncation (needs 197, has 196)
    let s40 = record_case(w(write_valid_base(s39), 501, 196), 40, 15) in
    // 41: table truncation with ins=1, smp=1, pat=1 (needs 205, has 204)
    let b41 = write_valid_base(s40) in
    let s41 = record_case(w(w(w(b41, 1034, 1), 1036, 1), 501, 204), 41, 15) in
    // 42: invalid order entry (pat_num=1, order[0]=1)
    let s42 = record_case(w(write_valid_base(s41), 1192, 1), 42, 16) in
    // 43: invalid order entry (pat_num=2, order[1]=253)
    let b43 = write_valid_base(s42) in
    record_case(w(w(w(w(b43, 1032, 2), 1038, 2), 1193, 253), 501, 202), 43, 16);

fn tally_step(s: ints, i: int, total: int) -> ints =
    let ok = r(s, 10 + i * 3) in
    let p = r(s, 1) in
    let f = r(s, 2) in
    let np = ok == 1 ? p + 1 : p in
    let nf = ok == 1 ? f : f + 1 in
    let s1 = w(s, 1, np) in
    w(s1, 2, nf);

fn finalize_summary(s: ints, total: int) -> ints =
    let s0 = w(w(s, 1, 0), 2, 0) in
    let s1 = iterate(tally_step, total, s0, total) in
    let p = r(s1, 1) in
    let f = r(s1, 2) in
    let all_ok = (total >= 40 && p == total && f == 0) ? 1 : 0 in
    let s2 = w(s1, 0, total) in
    let s3 = w(s2, 3, 0) in
    let s4 = w(s3, 4, 1) in
    let s5 = w(s4, 5, 192) in
    let s6 = w(s5, 6, all_ok) in
    w(s6, 7, 1);

fn run_main(s: ints) -> ints =
    let s1 = __l_0_10(s) in
    let s2 = __l_11_21(s1) in
    let s3 = __l_22_32(s2) in
    let s4 = __l_33_43(s3) in
    finalize_summary(s4, 44);

fn main(s: ints) -> ints = run_main(s);
