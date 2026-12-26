// Autonomous deterministic Pure-GS zero-libc Tektronix Extended Hex (.tek)
// '%' record framing, nibble checksum & record-type validator.
// Strict linear s:ints, flat 3-arg iterate, no bit-31 shifts, no if/then/else.
//
// Buffer layout (--geo 16384,0,0 --region-result):
//   s[0..511]      : active ASCII .tek stream bytes
//   s[1024]        : parser error code (0=OK)
//   s[1025]        : stream cursor (pos)
//   s[1026]        : buf_len
//   s[1027]        : seen_term (1 if type '8' encountered)
//   s[1028]        : valid data record ('6') count
//   s[1029]        : current line start offset
//   s[1030]        : current line end offset
//   s[1031]        : current line nibble checksum sum
//   s[1032]        : hex_bad flag for current line
//   s[1033]        : total parsed record count
//   s[4096..4139]  : per-test PASS (1) / FAIL (0) for 44 vectors
//   s[4200..4243]  : per-test actual value / error code
//   s[16000..16006]: summary ABI (overall_ok, passed, 44, first_fail, group_a_passed, group_b_ok, 0x54454B)
//
// Error codes:
//   0=OK, 1=trunc/empty<7, 2=missing '%', 3=bad uppercase hex digit,
//   4=bad char_count, 5=bad record type, 6=bad addr_len(9..15),
//   7=addr/payload trunc or odd payload, 8=checksum mismatch,
//   9=missing termination '8', 10=trailing record after '8'

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn hex_val(c:int) -> int =
  (c >= 48 && c <= 57) ? (c - 48) :
  (c >= 65 && c <= 70) ? (c - 55) : -1;

fn set_err(s:ints, code:int) -> ints =
  let cur = r(s, 1024) in
  w(s, 1024, cur == 0 ? code : cur);

fn clear_step(s:ints, i:int) -> ints = w(s, i, 0);

fn scan_nl_step(s:ints, i:int) -> ints =
  let end = r(s, 1030) in
  let bl = r(s, 1026) in
  let st = r(s, 1029) in
  let p = st + i in
  let ch = (end < 0 && p < bl) ? r(s, p) : 0 in
  let hit = (end < 0 && (p >= bl || ch == 10 || ch == 13)) ? 1 : 0 in
  w(s, 1030, hit == 1 ? p : end);

fn ck_step(s:ints, i:int) -> ints =
  let st = r(s, 1029) in
  let en = r(s, 1030) in
  let p = st + 1 + i in
  let in_rec = p < en ? 1 : 0 in
  let is_ck = (i == 3 || i == 4) ? 1 : 0 in
  let hv = in_rec == 1 ? hex_val(r(s, p)) : 0 in
  let bad = (in_rec == 1 && hv < 0) ? 1 : 0 in
  let cur_sum = r(s, 1031) in
  let cur_bad = r(s, 1032) in
  let nsum = (in_rec == 1 && is_ck == 0 && hv >= 0) ? (cur_sum + hv) : cur_sum in
  let nbad = (bad == 1 || cur_bad == 1) ? 1 : 0 in
  w(w(s, 1031, nsum), 1032, nbad);

fn check_line_ck(s:ints, st:int, rtype:int) -> ints =
  let ck_hi = hex_val(r(s, st + 4)) in
  let ck_lo = hex_val(r(s, st + 5)) in
  let s1 = w(w(s, 1031, 0), 1032, 0) in
  let s2 = iterate(ck_step, 64, s1) in
  let hbad = r(s2, 1032) in
  let s3 = hbad == 1 ? set_err(s2, 3) : s2 in
  let exp_ck = (ck_hi >= 0 && ck_lo >= 0) ? (ck_hi * 16 + ck_lo) : -1 in
  let got_ck = r(s3, 1031) & 255 in
  let s4 = got_ck != exp_ck ? set_err(s3, 8) : s3 in
  let ok_line = r(s4, 1024) == 0 ? 1 : 0 in
  let cur_d = r(s4, 1028) in
  let cur_r = r(s4, 1033) in
  let cur_t = r(s4, 1027) in
  let nd = (ok_line == 1 && rtype == 54) ? (cur_d + 1) : cur_d in
  let nt = (ok_line == 1 && rtype == 56) ? 1 : cur_t in
  let nr = ok_line == 1 ? (cur_r + 1) : cur_r in
  w(w(w(s4, 1028, nd), 1027, nt), 1033, nr);

fn parse_line_body(s:ints, st:int, llen:int) -> ints =
  let c0 = r(s, st) in
  let s1 = c0 != 37 ? set_err(s, 2) : s in
  let s2 = llen < 7 ? set_err(s1, 1) : s1 in
  let cc_hi = hex_val(r(s2, st + 1)) in
  let cc_lo = hex_val(r(s2, st + 2)) in
  let rtype = r(s2, st + 3) in
  let al = hex_val(r(s2, st + 6)) in
  let ck_hi = hex_val(r(s2, st + 4)) in
  let ck_lo = hex_val(r(s2, st + 5)) in
  let s3 = (cc_hi < 0 || cc_lo < 0 || ck_hi < 0 || ck_lo < 0 || al < 0) ? set_err(s2, 3) : s2 in
  let cc = (cc_hi >= 0 && cc_lo >= 0) ? (cc_hi * 16 + cc_lo) : 0 in
  let s4 = (cc < 6 || cc != llen - 1) ? set_err(s3, 4) : s3 in
  let s5 = (rtype != 54 && rtype != 56) ? set_err(s4, 5) : s4 in
  let s6 = al > 8 ? set_err(s5, 6) : s5 in
  let eff_al = al == 0 ? 16 : al in
  let pay_len = cc - 6 - eff_al in
  let s7 = (pay_len < 0 || (pay_len & 1) != 0) ? set_err(s6, 7) : s6 in
  check_line_ck(s7, st, rtype);

fn advance_cursor(s:ints, en:int, bl:int) -> ints =
  let c1 = en < bl ? r(s, en) : 0 in
  let e1 = c1 == 13 ? (en + 1) : en in
  let c2 = e1 < bl ? r(s, e1) : 0 in
  let e2 = c2 == 10 ? (e1 + 1) : e1 in
  w(s, 1025, e2);

fn parse_step(s:ints, iter_i:int) -> ints =
  let pos = r(s, 1025) in
  let bl = r(s, 1026) in
  let err = r(s, 1024) in
  let active = (err == 0 && pos < bl) ? 1 : 0 in
  let term = r(s, 1027) in
  let s0 = (active == 1 && term == 1) ? set_err(s, 10) : s in
  let s1 = active == 1 ? w(w(s0, 1029, pos), 1030, -1) : s0 in
  let s2 = active == 1 ? iterate(scan_nl_step, 80, s1) : s1 in
  let en = active == 1 ? r(s2, 1030) : pos in
  let llen = en - pos in
  let s3 = (active == 1 && r(s2, 1024) == 0) ? parse_line_body(s2, pos, llen) : s2 in
  active == 1 ? advance_cursor(s3, en, bl) : s3;

fn parse_tek(s:ints, bl:int) -> ints =
  let s0 = w(w(w(w(w(s, 1024, 0), 1025, 0), 1026, bl), 1027, 0), 1028, 0) in
  let s1 = w(s0, 1033, 0) in
  let s2 = bl < 7 ? set_err(s1, 1) : s1 in
  let s3 = iterate(parse_step, 8, s2) in
  let has_err = r(s3, 1024) in
  let has_term = r(s3, 1027) in
  (has_err == 0 && has_term == 0) ? set_err(s3, 9) : s3;

// Helper writers for compact ASCII .tek test fixtures
fn wb4(s:ints, o:int, a:int, b:int, c:int, d:int) -> ints =
  w(w(w(w(s, o, a), o + 1, b), o + 2, c), o + 3, d);

// Valid data line: "%1266A41000AABBCCDD\n" (20 bytes, 0..19)
// Checksum: 1+2+6+4+1+0+0+0+10+10+11+11+12+12+13+13 = 106 = 0x6A
fn put_data(s:ints, o:int) -> ints =
  let s1 = wb4(s, o, 37, 49, 50, 54) in       // "%126"
  let s2 = wb4(s1, o + 4, 54, 65, 52, 49) in  // "6A41"
  let s3 = wb4(s2, o + 8, 48, 48, 48, 65) in  // "000A"
  let s4 = wb4(s3, o + 12, 65, 66, 66, 67) in // "ABBC"
  wb4(s4, o + 16, 67, 68, 68, 10);            // "CDD\n"

// Valid term line: "%0A81640000" (11 bytes)
// Checksum: 0+10+8+4+0+0+0+0 = 22 = 0x16
fn put_term(s:ints, o:int) -> ints =
  let s1 = wb4(s, o, 37, 48, 65, 56) in       // "%0A8"
  let s2 = wb4(s1, o + 4, 49, 54, 52, 48) in  // "1640"
  w(w(w(s2, o + 8, 48), o + 9, 48), o + 10, 48); // "000"

// Valid addr_len=0 (16 hex digits) term: "%1680F0000000000000000" (23 bytes)
// Checksum: 1+6+8+0+0..0 = 15 = 0x0F
fn put_term_al0(s:ints, o:int) -> ints =
  let s1 = wb4(s, o, 37, 49, 54, 56) in       // "%168"
  let s2 = wb4(s1, o + 4, 48, 70, 48, 48) in  // "0F00"
  let s3 = wb4(s2, o + 8, 48, 48, 48, 48) in
  let s4 = wb4(s3, o + 12, 48, 48, 48, 48) in
  let s5 = wb4(s4, o + 16, 48, 48, 48, 48) in
  w(w(w(s5, o + 20, 48), o + 21, 48), o + 22, 48);

// Valid data line 2 (2-char addr): "%0C646200CAFE\n" (14 bytes)
// Checksum: 0+12+6+2+0+0+12+10+15+14 = 71 = 0x47
// Wait: 0+12+6+2+0+0+12+10+15+14 = 71 = 0x47 -> "47"!
fn put_data_a2(s:ints, o:int) -> ints =
  let s1 = wb4(s, o, 37, 48, 67, 54) in       // "%0C6"
  let s2 = wb4(s1, o + 4, 52, 55, 50, 48) in  // "4720"
  let s3 = wb4(s2, o + 8, 48, 67, 65, 70) in  // "0CAF"
  w(w(s3, o + 12, 69), o + 13, 10);           // "E\n"

// Valid data line with 0 payload bytes: "%0A61440000\n" (12 bytes)
// Checksum: 0+10+6+4+0+0+0+0 = 20 = 0x14
fn put_data_nopay(s:ints, o:int) -> ints =
  let s1 = wb4(s, o, 37, 48, 65, 54) in       // "%0A6"
  let s2 = wb4(s1, o + 4, 49, 52, 52, 48) in  // "1440"
  wb4(s2, o + 8, 48, 48, 48, 10);             // "000\n"

fn build_std(s:ints) -> ints =
  let s0 = iterate(clear_step, 128, s) in
  let s1 = put_data(s0, 0) in
  put_term(s1, 20); // total 31 bytes

fn mut_a(s:ints, tid:int) -> ints =
  tid == 1 ? put_term(iterate(clear_step, 128, s), 0) :
  tid == 2 ? put_term_al0(iterate(clear_step, 128, s), 0) :
  tid == 3 ? put_term(put_data(put_data(iterate(clear_step, 128, s), 0), 20), 40) :
  tid == 4 ? put_term(put_data_a2(iterate(clear_step, 128, s), 0), 14) :
  tid == 5 ? put_term(put_data_nopay(iterate(clear_step, 128, s), 0), 12) :
  tid == 6 ? w(put_term(put_data(iterate(clear_step, 128, s), 0), 21), 19, 13) :
  tid == 7 ? w(put_term(s, 20), 31, 10) : s;

fn mut_b(s:ints, tid:int) -> ints =
  tid == 11 ? w(s, 0, 35) :          // '#' instead of '%'
  tid == 12 ? w(s, 20, 58) :         // ':' on line 2
  tid == 13 ? w(s, 1, 103) :         // 'g' in count
  tid == 14 ? w(s, 11, 97) :         // lowercase 'a' in payload
  tid == 15 ? w(s, 4, 122) :         // 'z' in checksum
  tid == 16 ? w(s, 6, 71) :          // 'G' in addr_len
  tid == 17 ? w(s, 2, 51) :          // bad char_count '3' (0x13 != 0x12)
  tid == 18 ? w(s, 2, 49) :          // bad char_count '1' (0x11 != 0x12)
  tid == 19 ? w(w(s, 1, 48), 2, 53) :// char_count 05 < 6
  tid == 20 ? w(s, 3, 55) :          // bad type '7'
  tid == 21 ? w(s, 3, 51) :          // bad type '3'
  s;

fn mut_c(s:ints, tid:int) -> ints =
  tid == 22 ? w(s, 6, 57) :          // addr_len '9' > 8
  tid == 23 ? w(s, 6, 65) :          // addr_len 'A' (10) > 8
  tid == 24 ? w(s, 6, 70) :          // addr_len 'F' (15) > 8
  tid == 25 ? w(s, 4, 55) :          // bad checksum hi
  tid == 26 ? w(s, 5, 66) :          // bad checksum lo
  tid == 27 ? w(s, 25, 55) :         // bad term checksum
  tid == 28 ? w(s, 18, 69) :         // bitflip payload byte -> ck mismatch
  tid == 29 ? w(s, 7, 50) :          // bitflip addr byte -> ck mismatch
  tid == 30 ? w(s, 19, 10) :         // keep data only (len=20)
  tid == 31 ? put_data(w(put_term(s, 0), 11, 10), 12) : // trailing data after term
  tid == 32 ? put_term(put_term(iterate(clear_step, 128, s), 0), 12) : // 2nd term (w/ nl added below)
  s;

fn mut_d(s:ints, tid:int) -> ints =
  tid == 33 ? put_term(w(s, 20, 10), 21) :
  tid == 34 ? w(s, 1, 97) :          // lowercase 'a' in count
  tid == 35 ? w(s, 4, 97) :          // lowercase 'a' in ck
  tid == 36 ? w(s, 23, 54) :         // type '6' instead of '8' on line 2 -> no term
  tid == 37 ? w(s, 2, 52) :          // bad char_count '4' (0x14 != 0x12)
  tid == 38 ? w(s, 3, 48) :          // bad type '0'
  tid == 39 ? w(s, 3, 65) :          // bad type 'A'
  tid == 40 ? w(s, 12, 98) :         // lowercase 'b'
  tid == 41 ? w(s, 22, 97) :         // lowercase 'a' on line 2
  tid == 42 ? w(s, 26, 56) :         // addr_len '8'? no, byte 26 is '4', make '9'
  tid == 43 ? w(s, 24, 50) :         // bad ck hi on term
  s;

fn mut_extra(s:ints, tid:int) -> ints =
  let s1 = tid == 6 ? w(s, 20, 10) : s in
  let s2 = tid == 32 ? w(s1, 11, 10) : s1 in
  let s3 = tid == 42 ? w(s2, 26, 57) : s2 in
  tid == 36 ? w(w(s3, 24, 49), 25, 52) : s3; // fix ck for '6' line2: 0+10+6+4=20=0x14

fn case_len(tid:int) -> int =
  tid == 1 ? 11 :
  tid == 2 ? 23 :
  tid == 3 ? 51 :
  tid == 4 ? 25 :
  tid == 5 ? 23 :
  tid == 6 ? 32 :
  tid == 7 ? 32 :
  tid == 8 ? 0 :
  tid == 9 ? 6 :
  tid == 10 ? 18 :
  tid == 30 ? 20 :
  tid == 31 ? 32 :
  tid == 32 ? 23 :
  tid == 33 ? 32 : 31;

fn case_exp(tid:int) -> int =
  (tid >= 0 && tid <= 7) ? 0 :
  (tid == 8 || tid == 9) ? 1 :
  (tid == 10) ? 4 :
  (tid == 11 || tid == 12) ? 2 :
  (tid == 13 || tid == 14 || tid == 15 || tid == 16) ? 3 :
  (tid == 17 || tid == 18 || tid == 19) ? 4 :
  (tid == 20 || tid == 21) ? 5 :
  (tid == 22 || tid == 23 || tid == 24) ? 6 :
  (tid >= 25 && tid <= 29) ? 8 :
  (tid == 30) ? 9 :
  (tid == 31 || tid == 32) ? 10 :
  (tid == 33) ? 2 :
  (tid == 34 || tid == 35) ? 3 :
  (tid == 36) ? 9 :
  (tid == 37) ? 4 :
  (tid == 38 || tid == 39) ? 5 :
  (tid == 40 || tid == 41) ? 3 :
  (tid == 42) ? 6 : 8;

fn test_step(s:ints, tid:int) -> ints =
  let s0 = build_std(s) in
  let s1 = mut_a(s0, tid) in
  let s2 = mut_b(s1, tid) in
  let s3 = mut_c(s2, tid) in
  let s4 = mut_d(s3, tid) in
  let s5 = mut_extra(s4, tid) in
  let s6 = parse_tek(s5, case_len(tid)) in
  let actual = r(s6, 1024) in
  let exp = case_exp(tid) in
  let ok = actual == exp ? 1 : 0 in
  w(w(s6, 4096 + tid, ok), 4200 + tid, actual);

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
  w(w(w(s5, 16004, ga), 16005, gb_ok), 16006, 5522763); // 0x54454B ("TEK")
