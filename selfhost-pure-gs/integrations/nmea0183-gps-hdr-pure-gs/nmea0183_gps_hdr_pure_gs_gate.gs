// nmea0183_gps_hdr_pure_gs_gate.gs
// NMEA-0183 GPS sentence framing ($GP/$GN/$GL/$GA/$BD), talker/formatter ID,
// printable payload field syntax & XOR *HH checksum validator in pure GS zero-libc ELF64.
//
// Memory map (s:ints, --geo 16384,0,0 --region-result):
//   0..127      : raw ASCII NMEA sentence buffer (max valid length = 82 incl. CRLF)
//   1024        : parse error code (0=OK, 1..10=reject)
//   1025        : talker ID code (1=GP, 2=GN, 3=GL, 4=GA, 5=BD, 0=invalid)
//   1026        : computed XOR checksum
//   1027        : parsed hex checksum
//   1028        : payload bad-byte flag
//   4096..4139  : per-test pass flag (1=PASS, 0=FAIL) for tid 0..43
//   4200..4243  : per-test actual value
//   16000..16006: (all_ok, passed, 44, first_fail, group_a_passed, group_b_ok, 0x4E4D45)

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn xor_bit(a:int, b:int, k:int) -> int =
  let ba = (a / k) % 2 in
  let bb = (b / k) % 2 in
  ba != bb ? k : 0;

fn xor8(a:int, b:int) -> int =
  xor_bit(a, b, 1) + xor_bit(a, b, 2) + xor_bit(a, b, 4) + xor_bit(a, b, 8) +
  xor_bit(a, b, 16) + xor_bit(a, b, 32) + xor_bit(a, b, 64) + xor_bit(a, b, 128);

fn is_upper(c:int) -> int = (c >= 65 && c <= 90) ? 1 : 0;

fn hex_val(c:int) -> int =
  (c >= 48 && c <= 57) ? (c - 48) :
  (c >= 65 && c <= 70) ? (c - 55) : -1;

fn talker_id(s:ints) -> int =
  let a = r(s, 1) in
  let b = r(s, 2) in
  (a == 71 && b == 80) ? 1 : // GP
  (a == 71 && b == 78) ? 2 : // GN
  (a == 71 && b == 76) ? 3 : // GL
  (a == 71 && b == 65) ? 4 : // GA
  (a == 66 && b == 68) ? 5 : 0; // BD

fn is_bad_payload_byte(c:int) -> int =
  (c < 32 || c > 126 || c == 36 || c == 42) ? 1 : 0;

fn scan_one(s:ints, idx:int, star_pos:int) -> ints =
  let active = (idx >= 1 && idx < star_pos) ? 1 : 0 in
  let c = active == 1 ? r(s, idx) : 0 in
  let cur_x = r(s, 1026) in
  let cur_bad = r(s, 1028) in
  let new_x = active == 1 ? xor8(cur_x, c) : cur_x in
  let bad = (active == 1 && idx >= 6 && is_bad_payload_byte(c) == 1) ? 1 : cur_bad in
  let s1 = w(s, 1026, new_x) in
  w(s1, 1028, bad);

fn scan_8(s:ints, base:int, star_pos:int) -> ints =
  let s0 = scan_one(s, base, star_pos) in
  let s1 = scan_one(s0, base + 1, star_pos) in
  let s2 = scan_one(s1, base + 2, star_pos) in
  let s3 = scan_one(s2, base + 3, star_pos) in
  let s4 = scan_one(s3, base + 4, star_pos) in
  let s5 = scan_one(s4, base + 5, star_pos) in
  let s6 = scan_one(s5, base + 6, star_pos) in
  scan_one(s6, base + 7, star_pos);

// Scans indices 1..77 without nested iterate (covers max valid star_pos=77 for 82-byte sentence).
fn scan_all_payload(s:ints, star_pos:int) -> ints =
  let s0 = scan_8(s, 1, star_pos) in
  let s1 = scan_8(s0, 9, star_pos) in
  let s2 = scan_8(s1, 17, star_pos) in
  let s3 = scan_8(s2, 25, star_pos) in
  let s4 = scan_8(s3, 33, star_pos) in
  let s5 = scan_8(s4, 41, star_pos) in
  let s6 = scan_8(s5, 49, star_pos) in
  let s7 = scan_8(s6, 57, star_pos) in
  let s8 = scan_8(s7, 65, star_pos) in
  let s9 = scan_one(s8, 73, star_pos) in
  let s10 = scan_one(s9, 74, star_pos) in
  let s11 = scan_one(s10, 75, star_pos) in
  scan_one(s11, 76, star_pos);

fn parse_nmea(s:ints, buf_len:int) -> ints =
  let len_ok = (buf_len >= 11 && buf_len <= 82) ? 1 : 0 in
  let star_pos = len_ok == 1 ? (buf_len - 5) : 1 in
  let s0 = w(s, 1026, 0) in
  let s1 = w(s0, 1028, 0) in
  let s2 = scan_all_payload(s1, star_pos) in
  let tid_code = talker_id(s2) in
  let fmt_ok = (is_upper(r(s2, 3)) == 1 && is_upper(r(s2, 4)) == 1 && is_upper(r(s2, 5)) == 1) ? 1 : 0 in
  let crlf_ok = len_ok == 1 ? ((r(s2, buf_len - 2) == 13 && r(s2, buf_len - 1) == 10) ? 1 : 0) : 0 in
  let star_ok = len_ok == 1 ? (r(s2, star_pos) == 42 ? 1 : 0) : 0 in
  let h1 = len_ok == 1 ? hex_val(r(s2, buf_len - 4)) : -1 in
  let h2 = len_ok == 1 ? hex_val(r(s2, buf_len - 3)) : -1 in
  let hex_ok = (h1 >= 0 && h2 >= 0) ? 1 : 0 in
  let expected_ck = hex_ok == 1 ? (h1 * 16 + h2) : -1 in
  let comp_ck = r(s2, 1026) in
  let bad_pl = r(s2, 1028) in
  let err = buf_len < 11 ? 1 :
            buf_len > 82 ? 2 :
            r(s2, 0) != 36 ? 3 :
            tid_code == 0 ? 4 :
            fmt_ok == 0 ? 5 :
            crlf_ok == 0 ? 6 :
            star_ok == 0 ? 7 :
            hex_ok == 0 ? 8 :
            bad_pl == 1 ? 9 :
            comp_ck != expected_ck ? 10 : 0 in
  let s3 = w(s2, 1024, err) in
  let s4 = w(s3, 1025, tid_code) in
  w(s4, 1027, expected_ck);

// Base: "$GPGGA,123519*77\r\n" (18 bytes)
fn build_base(s:ints) -> ints =
  let s0 = w(s, 0, 36) in
  let s1 = w(s0, 1, 71) in
  let s2 = w(s1, 2, 80) in
  let s3 = w(s2, 3, 71) in
  let s4 = w(s3, 4, 71) in
  let s5 = w(s4, 5, 65) in
  let s6 = w(s5, 6, 44) in
  let s7 = w(s6, 7, 49) in
  let s8 = w(s7, 8, 50) in
  let s9 = w(s8, 9, 51) in
  let s10 = w(s9, 10, 53) in
  let s11 = w(s10, 11, 49) in
  let s12 = w(s11, 12, 57) in
  let s13 = w(s12, 13, 42) in
  let s14 = w(s13, 14, 55) in
  let s15 = w(s14, 15, 55) in
  let s16 = w(s15, 16, 13) in
  w(s16, 17, 10);

fn fill_a8(s:ints, base:int) -> ints =
  let s0 = w(s, base, 65) in
  let s1 = w(s0, base + 1, 65) in
  let s2 = w(s1, base + 2, 65) in
  let s3 = w(s2, base + 3, 65) in
  let s4 = w(s3, base + 4, 65) in
  let s5 = w(s4, base + 5, 65) in
  let s6 = w(s5, base + 6, 65) in
  w(s6, base + 7, 65);

fn build_82(s:ints) -> ints =
  let s0 = build_base(s) in
  let s1 = fill_a8(s0, 7) in
  let s2 = fill_a8(s1, 15) in
  let s3 = fill_a8(s2, 23) in
  let s4 = fill_a8(s3, 31) in
  let s5 = fill_a8(s4, 39) in
  let s6 = fill_a8(s5, 47) in
  let s7 = fill_a8(s6, 55) in
  let s8 = fill_a8(s7, 63) in
  let s9 = w(s8, 71, 65) in
  let s10 = w(s9, 72, 65) in
  let s11 = w(s10, 73, 65) in
  let s12 = w(s11, 74, 65) in
  let s13 = w(s12, 75, 65) in
  let s14 = w(s13, 76, 65) in
  let s15 = w(s14, 77, 42) in
  let s16 = w(s15, 78, 55) in
  let s17 = w(s16, 79, 65) in
  let s18 = w(s17, 80, 13) in
  w(s18, 81, 10);

fn build_rmc11(s:ints) -> ints =
  let s0 = w(s, 0, 36) in
  let s1 = w(s0, 1, 71) in
  let s2 = w(s1, 2, 80) in
  let s3 = w(s2, 3, 82) in
  let s4 = w(s3, 4, 77) in
  let s5 = w(s4, 5, 67) in
  let s6 = w(s5, 6, 42) in
  let s7 = w(s6, 7, 52) in
  let s8 = w(s7, 8, 66) in
  let s9 = w(s8, 9, 13) in
  w(s9, 10, 10);

fn set_gn(s:ints) -> ints =
  let s0 = w(s, 2, 78) in let s1 = w(s0, 14, 54) in w(s1, 15, 57);
fn set_gl(s:ints) -> ints =
  let s0 = w(s, 2, 76) in let s1 = w(s0, 14, 54) in w(s1, 15, 66);
fn set_ga(s:ints) -> ints =
  let s0 = w(s, 2, 65) in let s1 = w(s0, 14, 54) in w(s1, 15, 54);
fn set_bd(s:ints) -> ints =
  let s0 = w(s, 1, 66) in let s1 = w(s0, 2, 68) in
  let s2 = w(s1, 14, 54) in w(s2, 15, 54);
fn set_gsa(s:ints) -> ints =
  let s0 = w(s, 4, 83) in let s1 = w(s0, 14, 54) in w(s1, 15, 51);
fn set_gsv(s:ints) -> ints =
  let s0 = w(s, 4, 83) in let s1 = w(s0, 5, 86) in
  let s2 = w(s1, 14, 55) in w(s2, 15, 52);
fn set_vtg(s:ints) -> ints =
  let s0 = w(s, 3, 86) in let s1 = w(s0, 4, 84) in let s2 = w(s1, 5, 71) in
  let s3 = w(s2, 14, 55) in w(s3, 15, 51);
fn set_xx(s:ints) -> ints = let s0 = w(s, 1, 88) in w(s0, 2, 88);
fn set_gplower(s:ints) -> ints = let s0 = w(s, 1, 103) in w(s0, 2, 112);
fn set_b1(s:ints) -> ints = let s0 = w(s, 1, 66) in w(s0, 2, 49);
fn set_swap_crlf(s:ints) -> ints = let s0 = w(s, 16, 10) in w(s0, 17, 13);
fn set_ck_00(s:ints) -> ints = let s0 = w(s, 14, 48) in w(s0, 15, 48);
fn set_ck_ff(s:ints) -> ints = let s0 = w(s, 14, 70) in w(s0, 15, 70);

fn mut_a(s:ints, tid:int) -> ints =
  tid == 1 ? set_gn(s) :
  tid == 2 ? set_gl(s) :
  tid == 3 ? set_ga(s) :
  tid == 4 ? set_bd(s) :
  tid == 6 ? set_gsa(s) :
  tid == 7 ? set_gsv(s) :
  tid == 8 ? set_vtg(s) :
  tid == 15 ? w(s, 0, 33) :
  tid == 16 ? w(s, 0, 32) :
  tid == 17 ? w(s, 0, 71) :
  tid == 18 ? set_xx(s) :
  tid == 19 ? set_gplower(s) :
  tid == 20 ? w(s, 2, 90) :
  tid == 21 ? set_b1(s) : s;

fn mut_b(s:ints, tid:int) -> ints =
  tid == 22 ? w(s, 3, 103) :
  tid == 23 ? w(s, 4, 49) :
  tid == 24 ? w(s, 5, 32) :
  tid == 25 ? w(s, 4, 95) :
  tid == 26 ? w(s, 16, 32) :
  tid == 27 ? w(s, 17, 13) :
  tid == 28 ? set_swap_crlf(s) :
  tid == 29 ? w(s, 13, 44) :
  tid == 30 ? w(s, 13, 48) :
  tid == 31 ? w(s, 14, 103) :
  tid == 32 ? w(s, 14, 71) :
  tid == 33 ? w(s, 15, 97) :
  tid == 34 ? w(s, 15, 47) :
  tid == 35 ? w(s, 8, 36) :
  tid == 36 ? w(s, 8, 42) :
  tid == 37 ? w(s, 8, 7) :
  tid == 38 ? w(s, 8, 127) :
  tid == 39 ? w(s, 8, 128) :
  tid == 40 ? w(s, 15, 56) :
  tid == 41 ? set_ck_00(s) :
  tid == 42 ? set_ck_ff(s) : s;

fn case_len(tid:int) -> int =
  tid == 5 ? 11 :
  tid == 9 ? 82 :
  tid == 10 ? 0 :
  tid == 11 ? 10 :
  tid == 12 ? 5 :
  tid == 13 ? 83 :
  tid == 14 ? 128 : 18;

fn case_exp(tid:int) -> int =
  tid <= 9 ? 0 :
  tid <= 12 ? 1 :
  tid <= 14 ? 2 :
  tid <= 17 ? 3 :
  tid <= 21 ? 4 :
  tid <= 25 ? 5 :
  tid <= 28 ? 6 :
  tid <= 30 ? 7 :
  tid <= 34 ? 8 :
  tid <= 39 ? 9 :
  tid <= 42 ? 10 : 1;

fn test_step(s:ints, tid:int) -> ints =
  let s0 = tid == 5 ? build_rmc11(s) :
           tid == 9 ? build_82(s) : build_base(s) in
  let s1 = mut_a(s0, tid) in
  let s2 = mut_b(s1, tid) in
  let s3 = parse_nmea(s2, case_len(tid)) in
  let actual = tid == 43 ? r(s3, 1025) : r(s3, 1024) in
  let exp = case_exp(tid) in
  let ok = actual == exp ? 1 : 0 in
  w(w(s3, 4096 + tid, ok), 4200 + tid, actual);

fn sum_a_step(s:ints, i:int) -> ints =
  let cur = r(s, 16004) in
  let v = r(s, 4096 + i) in
  w(s, 16004, cur + v);

fn sum_b_step(s:ints, i:int) -> ints =
  let cur = r(s, 16005) in
  let v = r(s, 4096 + 22 + i) in
  w(s, 16005, cur + v);

fn first_fail_step(s:ints, i:int) -> ints =
  let cur = r(s, 16003) in
  let ok = r(s, 4096 + i) in
  w(s, 16003, (cur == 0 && ok == 0) ? (i + 1) : cur);

fn main(s:ints) -> ints =
  let s0 = iterate(test_step, 44, s) in
  let s1 = w(w(w(s0, 16003, 0), 16004, 0), 16005, 0) in
  let s2 = iterate(sum_a_step, 22, s1) in
  let s3 = iterate(sum_b_step, 22, s2) in
  let s4 = iterate(first_fail_step, 44, s3) in
  let ga = r(s4, 16004) in
  let gb = r(s4, 16005) in
  let tot = ga + gb in
  let gb_ok = gb == 22 ? 1 : 0 in
  let all_ok = tot == 44 ? 1 : 0 in
  let s5 = w(w(w(s4, 16000, all_ok), 16001, tot), 16002, 44) in
  w(w(w(s5, 16004, ga), 16005, gb_ok), 16006, 5131589); // 0x4E4D45 ("NME")
