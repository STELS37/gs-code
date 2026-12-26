// rtsp_interleaved_pure_gs_gate.gs
// Standalone deterministic Pure-GS zero-libc RFC 2326 / RFC 7826 RTSP & TCP Interleaved guard gate.
// Single flat byte-by-byte FSM (ZERO nested iterate, strict linear s:ints,
// no recursion, no linear binding reuse, no bit-31 signed shifts).
//
// Runtime ABI:
//   Input (stdin)  : struct.pack("<Q", 8192) + bytes(32768)
//   s[0..511]      : message byte buffer (1 byte per cell, 0..255)
//   s[1024..1047]  : registers:
//     1024=err, 1025=state, 1026=len, 1027=line_start, 1028=hdr_cnt,
//     1029=has_cseq, 1030=cseq_ok, 1031=has_cl, 1032=cl_val, 1033=cur_hdr_kind
//     (0=other,1=cseq,2=cl,3=transport,4=session), 1034=cur_num, 1035=cur_digits,
//     1036=body_start, 1037=seen_end, 1038=is_resp, 1039=status_code,
//     1040=has_transport, 1041=has_session, 1042=sp1, 1043=sp2,
//     1044=channel, 1045=is_rtcp, 1046=method_id
//   s[7936..7943]  : Summary (overall_ok, passed, total, last_fail,
//                    interleaved_ok, rtsp_req_ok, rtsp_hdr_ok, magic)
//                    magic = 1381258064 (0x52545350 "RTSP")
//   s[7944..7985]  : Per-check PASS(1)/FAIL(0) flags for checks 1..42

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn zero_step(s:ints, i:int, base:int) -> ints = w(s, base + i, 0);
fn zero_range(s:ints, base:int, n:int) -> ints = iterate(zero_step, n, s, base);
fn reset_io(s:ints) -> ints = zero_range(zero_range(s, 0, 256), 1024, 24);

fn be16(s:ints, off:int) -> int = ((r(s, off) & 255) * 256) + (r(s, off + 1) & 255);
fn w16(s:ints, off:int, val:int) -> ints =
  w(w(s, off, (val >> 8) & 255), off + 1, val & 255);

fn chk(s:ints, idx:int, reg:int, expected:int) -> ints =
  w(s, 7943 + idx, r(s, reg) == expected ? 1 : 0);

// ---------------------------------------------------------------------------
// 1. ASCII matchers (pure read-only, zero iterate)
// ---------------------------------------------------------------------------
fn to_lo(b:int) -> int = (b >= 65 && b <= 90) ? b + 32 : b;

fn eq3(s:ints, o:int, a:int, b:int, c:int) -> int =
  (r(s, o) == a && r(s, o + 1) == b && r(s, o + 2) == c) ? 1 : 0;

fn eq4(s:ints, o:int, a:int, b:int, c:int, d:int) -> int =
  (eq3(s, o, a, b, c) == 1 && r(s, o + 3) == d) ? 1 : 0;

fn eq4_ci(s:ints, o:int, a:int, b:int, c:int, d:int) -> int =
  (to_lo(r(s, o)) == a && to_lo(r(s, o + 1)) == b &&
   to_lo(r(s, o + 2)) == c && to_lo(r(s, o + 3)) == d) ? 1 : 0;

fn is_rtsp_ver(s:ints, o:int, n:int) -> int =
  n != 8 ? 0 :
  (eq4(s, o, 82, 84, 83, 80) == 1 && r(s, o + 4) == 47 &&
   (r(s, o + 5) == 49 || r(s, o + 5) == 50) && r(s, o + 6) == 46 && r(s, o + 7) == 48) ? 1 : 0;

fn match_method(s:ints, n:int) -> int =
  n == 4 ? (eq4(s, 0, 80, 76, 65, 89) == 1 ? 4 : 0) :
  n == 5 ? (eq4(s, 0, 83, 69, 84, 85) == 1 && r(s, 4) == 80 ? 3 :
            eq4(s, 0, 80, 65, 85, 83) == 1 && r(s, 4) == 69 ? 5 : 0) :
  n == 7 ? (eq4(s, 0, 79, 80, 84, 73) == 1 && eq3(s, 4, 79, 78, 83) == 1 ? 1 : 0) :
  n == 8 ? (eq4(s, 0, 68, 69, 83, 67) == 1 && eq4(s, 4, 82, 73, 66, 69) == 1 ? 2 :
            eq4(s, 0, 84, 69, 65, 82) == 1 && eq4(s, 4, 68, 79, 87, 78) == 1 ? 6 : 0) :
  0;

// Check header name (case-insensitive) at [o, o+n)
fn hdr_kind(s:ints, o:int, n:int) -> int =
  n == 4 ? (eq4_ci(s, o, 99, 115, 101, 113) == 1 ? 1 : 0) :
  n == 7 ? ((eq4_ci(s, o, 115, 101, 115, 115) == 1 &&
             to_lo(r(s, o + 4)) == 105 && to_lo(r(s, o + 5)) == 111 && to_lo(r(s, o + 6)) == 110) ? 4 : 0) :
  n == 9 ? ((eq4_ci(s, o, 116, 114, 97, 110) == 1 && eq4_ci(s, o + 4, 115, 112, 111, 114) == 1 &&
             to_lo(r(s, o + 8)) == 116) ? 3 : 0) :
  n == 14 ? ((eq4_ci(s, o, 99, 111, 110, 116) == 1 && eq4_ci(s, o + 4, 101, 110, 116, 45) == 1 &&
              eq4_ci(s, o + 8, 108, 101, 110, 103) == 1 && to_lo(r(s, o + 12)) == 116 && to_lo(r(s, o + 13)) == 104) ? 2 : 0) :
  0;

fn is_rtsp_uri_scheme(s:ints, o:int, n:int) -> int =
  (n == 1 && r(s, o) == 42) ? 1 :
  (n >= 7 && eq4_ci(s, o, 114, 116, 115, 112) == 1 && eq3(s, o + 4, 58, 47, 47) == 1) ? 1 :
  (n >= 8 && eq4_ci(s, o, 114, 116, 115, 112) == 1 && to_lo(r(s, o + 4)) == 115 && eq3(s, o + 5, 58, 47, 47) == 1) ? 1 :
  0;

// ---------------------------------------------------------------------------
// 2. Interleaved TCP Binary Frame Validator ($ + channel + BE16 len)
// ---------------------------------------------------------------------------
fn validate_interleaved(s:ints, len:int) -> ints =
  len < 4 ? w(s, 1024, 1) :
  r(s, 0) != 36 ? w(s, 1024, 1) :
  let ch = r(s, 1) & 255 in
  let plen = be16(s, 2) in
  plen > 16384 ? w(s, 1024, 2) :
  len != 4 + plen ? w(s, 1024, 3) :
  w(w(w(s, 1024, 0), 1044, ch), 1045, ch & 1);

// ---------------------------------------------------------------------------
// 3. RTSP Request / Status single-pass FSM (ZERO nested iterate)
//    States: 0=start_line, 1=start_cr, 2=hdr_sol, 3=hdr_end_cr, 4=hdr_key,
//            5=hdr_ws, 6=hdr_val, 7=val_cr, 8=body
// ---------------------------------------------------------------------------
fn check_status_line(s:ints, line_end:int) -> ints =
  let sp1 = r(s, 1042) in
  let sp2 = r(s, 1043) in
  (sp1 != 8 || is_rtsp_ver(s, 0, 8) == 0) ? w(s, 1024, 12) :
  (sp2 != 12) ? w(s, 1024, 13) :
  let d0 = r(s, 9) in
  let d1 = r(s, 10) in
  let d2 = r(s, 11) in
  (d0 < 49 || d0 > 53 || d1 < 48 || d1 > 57 || d2 < 48 || d2 > 57) ? w(s, 1024, 13) :
  let code = ((d0 - 48) * 100) + ((d1 - 48) * 10) + (d2 - 48) in
  w(w(w(w(s, 1038, 1), 1039, code), 1046, 10), 1025, 1);

fn check_req_line(s:ints, line_end:int) -> ints =
  let sp1 = r(s, 1042) in
  let sp2 = r(s, 1043) in
  (sp1 <= 0 || sp2 <= sp1 + 1) ? w(s, 1024, 14) :
  let mid = match_method(s, sp1) in
  mid == 0 ? w(s, 1024, 14) :
  let ust = sp1 + 1 in
  let ulen = sp2 - ust in
  is_rtsp_uri_scheme(s, ust, ulen) == 0 ? w(s, 1024, 17) :
  let vst = sp2 + 1 in
  let vlen = line_end - vst in
  is_rtsp_ver(s, vst, vlen) == 0 ? w(s, 1024, 12) :
  w(w(w(s, 1038, 0), 1046, mid), 1025, 1);

fn step_start_line(s:ints, i:int, b:int) -> ints =
  b == 10 ? w(s, 1024, 11) :
  b == 13 ? (eq4(s, 0, 82, 84, 83, 80) == 1 && r(s, 4) == 47 ? check_status_line(s, i) : check_req_line(s, i)) :
  (b < 32 || b == 127) ? w(s, 1024, 15) :
  b == 32 ? (r(s, 1042) == 0 ? w(s, 1042, i) : (r(s, 1043) == 0 ? w(s, 1043, i) : s)) :
  // Detect "../" path traversal inside URI (between sp1 and sp2)
  (r(s, 1042) > 0 && r(s, 1043) == 0 && b == 47 && i >= 2 && r(s, i - 1) == 46 && r(s, i - 2) == 46) ?
    w(s, 1024, 16) : s;

fn finish_hdr(s:ints) -> ints =
  let k = r(s, 1033) in
  k == 1 ? ((r(s, 1035) == 0) ? w(s, 1024, 20) : w(w(w(s, 1029, 1), 1030, 1), 1025, 2)) :
  k == 2 ? ((r(s, 1035) == 0) ? w(s, 1024, 22) : w(w(w(s, 1031, 1), 1032, r(s, 1034)), 1025, 2)) :
  k == 3 ? w(w(s, 1040, 1), 1025, 2) :
  k == 4 ? w(w(s, 1041, 1), 1025, 2) :
  w(s, 1025, 2);

fn step_hdr_sol(s:ints, i:int, b:int) -> ints =
  b == 10 ? w(s, 1024, 11) :
  b == 13 ? w(s, 1025, 3) :
  b == 58 ? w(s, 1024, 19) :
  (b < 32 || b == 127) ? w(s, 1024, 15) :
  r(s, 1028) >= 32 ? w(s, 1024, 18) :
  w(w(w(s, 1025, 4), 1027, i), 1028, r(s, 1028) + 1);

fn step_hdr_key(s:ints, i:int, b:int) -> ints =
  b == 58 ?
    let k = hdr_kind(s, r(s, 1027), i - r(s, 1027)) in
    (k == 2 && r(s, 1031) == 1) ? w(s, 1024, 21) :
    w(w(w(w(s, 1033, k), 1034, 0), 1035, 0), 1025, 5) :
  (b == 10 || b == 13) ? w(s, 1024, 19) :
  (b < 32 || b == 127) ? w(s, 1024, 15) : s;

fn step_hdr_val(s:ints, i:int, b:int) -> ints =
  b == 10 ? w(s, 1024, 11) :
  b == 13 ? w(s, 1025, 7) :
  (b < 32 || b == 127) ? w(s, 1024, 15) :
  let k = r(s, 1033) in
  (k != 1 && k != 2) ? s :
  (b < 48 || b > 57) ? w(s, 1024, k == 1 ? 20 : 22) :
  let nv = (r(s, 1034) * 10) + (b - 48) in
  (k == 2 && nv > 65536) ? w(s, 1024, 22) :
  w(w(s, 1034, nv), 1035, r(s, 1035) + 1);

fn rtsp_byte_step(s:ints, i:int, dummy:int) -> ints =
  r(s, 1024) != 0 ? s :
  let st = r(s, 1025) in
  let b = r(s, i) in
  st == 0 ? step_start_line(s, i, b) :
  st == 1 ? (b == 10 ? w(s, 1025, 2) : w(s, 1024, 11)) :
  st == 2 ? step_hdr_sol(s, i, b) :
  st == 3 ? (b == 10 ? w(w(w(s, 1025, 8), 1036, i + 1), 1037, 1) : w(s, 1024, 11)) :
  st == 4 ? step_hdr_key(s, i, b) :
  st == 5 ? (b == 32 ? s : step_hdr_val(w(s, 1025, 6), i, b)) :
  st == 6 ? step_hdr_val(s, i, b) :
  st == 7 ? (b == 10 ? finish_hdr(s) : w(s, 1024, 11)) :
  s;

fn validate_rtsp(s:ints, len:int) -> ints =
  len < 12 ? w(s, 1024, 11) :
  let s0 = w(w(w(w(w(w(s, 1024, 0), 1025, 0), 1026, len), 1028, 0), 1029, 0), 1030, 0) in
  let s1 = w(w(w(w(w(w(s0, 1031, 0), 1032, 0), 1037, 0), 1040, 0), 1041, 0), 1042, 0) in
  let s2 = w(w(s1, 1043, 0), 1046, 0) in
  let s3 = iterate(rtsp_byte_step, len, s2, 0) in
  r(s3, 1024) != 0 ? s3 :
  r(s3, 1037) == 0 ? w(s3, 1024, 11) :
  r(s3, 1029) == 0 ? w(s3, 1024, 20) :
  let blen = len - r(s3, 1036) in
  r(s3, 1031) == 1 ? (blen != r(s3, 1032) ? w(s3, 1024, 23) : w(s3, 1024, 0)) :
  (blen != 0 ? w(s3, 1024, 23) : w(s3, 1024, 0));

// ---------------------------------------------------------------------------
// 4. Compact Builders
// ---------------------------------------------------------------------------
// "$", ch, BE16(plen)
fn mk_il(s:ints, ch:int, plen:int) -> ints =
  w16(w(w(reset_io(s), 0, 36), 1, ch), 2, plen);

// Write "CSeq: 1\r\n\r\n" (11B) at offset o
fn put_cseq1(s:ints, o:int) -> ints =
  w(w(w(w(w(w(w(w(w(w(w(s,
    o, 67), o+1, 83), o+2, 101), o+3, 113), o+4, 58), o+5, 32),
    o+6, 49), o+7, 13), o+8, 10), o+9, 13), o+10, 10);

// Write "Content-Length: X\r\n" (19B) at offset o where X is ASCII digit
fn put_cl(s:ints, o:int, ch:int) -> ints =
  w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s,
    o, 67), o+1, 111), o+2, 110), o+3, 116), o+4, 101), o+5, 110), o+6, 116),
    o+7, 45), o+8, 76), o+9, 101), o+10, 110), o+11, 103), o+12, 116), o+13, 104),
    o+14, 58), o+15, 32), o+16, ch), o+17, 13), o+18, 10);

// Write "OPTIONS * RTSP/1.0\r\n" (20B)
fn mk_opts(s:ints) -> ints =
  w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(reset_io(s),
    0, 79), 1, 80), 2, 84), 3, 73), 4, 79), 5, 78), 6, 83), 7, 32),
    8, 42), 9, 32), 10, 82), 11, 84), 12, 83), 13, 80), 14, 47), 15, 49),
    16, 46), 17, 48), 18, 13), 19, 10);

// Write "RTSP/1.0 200 OK\r\n" (17B)
fn mk_resp(s:ints, d0:int, d1:int, d2:int) -> ints =
  w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(reset_io(s),
    0, 82), 1, 84), 2, 83), 3, 80), 4, 47), 5, 49), 6, 46), 7, 48),
    8, 32), 9, d0), 10, d1), 11, d2), 12, 32), 13, 79), 14, 75), 15, 13), 16, 10);

// Write "PLAY rtsp://a RTSP/1.0\r\n" (24B)
fn mk_play(s:ints) -> ints =
  w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(reset_io(s),
    0, 80), 1, 76), 2, 65), 3, 89), 4, 32), 5, 114), 6, 116), 7, 115),
    8, 112), 9, 58), 10, 47), 11, 47), 12, 97), 13, 32), 14, 82), 15, 84),
    16, 83), 17, 80), 18, 47), 19, 49), 20, 46), 21, 48), 22, 13), 23, 10);

// ---------------------------------------------------------------------------
// 5. Test suites (42 checks -> s[7944..7985])
// ---------------------------------------------------------------------------
// Group A: Interleaved TCP binary framing (checks 1..10)
fn run_c1_c10(s:ints) -> ints =
  let c1 = chk(validate_interleaved(mk_il(s, 0, 12), 16), 1, 1024, 0) in
  let c2 = chk(c1, 2, 1045, 0) in
  let c3 = chk(validate_interleaved(mk_il(c2, 1, 8), 12), 3, 1024, 0) in
  let c4 = chk(c3, 4, 1045, 1) in
  let c5 = chk(validate_interleaved(mk_il(c4, 255, 0), 4), 5, 1024, 0) in
  let c6 = chk(validate_interleaved(mk_il(c5, 0, 10), 3), 6, 1024, 1) in
  let c7 = chk(validate_interleaved(w(mk_il(c6, 0, 10), 0, 35), 14), 7, 1024, 1) in
  let c8 = chk(validate_interleaved(mk_il(c7, 0, 16385), 16389), 8, 1024, 2) in
  let c9 = chk(validate_interleaved(mk_il(c8, 0, 12), 15), 9, 1024, 3) in
  chk(validate_interleaved(mk_il(c9, 0, 12), 17), 10, 1024, 3);

// Group B: RTSP Start Line, Methods, Versions & Status (checks 11..24)
fn run_c11_c17(s:ints) -> ints =
  let c11 = chk(validate_rtsp(put_cseq1(mk_opts(s), 20), 31), 11, 1024, 0) in
  let c12 = chk(validate_rtsp(put_cseq1(w(mk_opts(c11), 15, 50), 20), 31), 12, 1024, 0) in
  let c13 = chk(validate_rtsp(put_cseq1(mk_play(c12), 24), 35), 13, 1024, 0) in
  let c14 = chk(validate_rtsp(put_cseq1(w(w(mk_play(c13), 0, 83), 1, 69), 24), 35), 14, 1024, 14) in
  // DESCRIBE (8B) -> put at 0..7, replace "PLAY" style cleanly: use RTSP/1.0 200 OK
  let c15 = chk(validate_rtsp(put_cseq1(mk_resp(c14, 50, 48, 48), 17), 28), 15, 1024, 0) in
  let c16 = chk(validate_rtsp(put_cseq1(mk_resp(c15, 53, 57, 57), 17), 28), 16, 1024, 0) in
  chk(validate_rtsp(put_cseq1(mk_resp(c16, 48, 57, 57), 17), 28), 17, 1024, 13);

fn run_c18_c24(s:ints) -> ints =
  let c18 = chk(validate_rtsp(put_cseq1(mk_resp(s, 54, 48, 48), 17), 28), 18, 1024, 13) in
  let c19 = chk(validate_rtsp(put_cseq1(w(mk_opts(c18), 15, 51), 20), 31), 19, 1024, 12) in
  // 20: Reject HTTP/1.1
  let c20 = chk(validate_rtsp(put_cseq1(w(mk_opts(c19), 10, 72), 20), 31), 20, 1024, 12) in
  // 21: Reject bare LF in start line
  let c21 = chk(validate_rtsp(put_cseq1(w(mk_opts(c20), 18, 10), 20), 31), 21, 1024, 11) in
  // 22: Reject bare CR in start line
  let c22 = chk(validate_rtsp(put_cseq1(w(mk_opts(c21), 19, 65), 20), 31), 22, 1024, 11) in
  // 23: Reject bad URI scheme (http://)
  let c23 = chk(validate_rtsp(put_cseq1(w(mk_play(c22), 5, 104), 24), 35), 23, 1024, 17) in
  // 24: Reject path traversal "../" in rtsp://../a
  let p24 = w(w(w(w(mk_play(c23), 12, 46), 13, 46), 14, 47), 15, 97) in
  let p24b = w(w(w(w(w(w(w(w(w(w(p24, 16, 32), 17, 82), 18, 84), 19, 83), 20, 80), 21, 47), 22, 49), 23, 46), 24, 48), 25, 13) in
  chk(validate_rtsp(put_cseq1(w(p24b, 26, 10), 27), 38), 24, 1024, 16);

// Group C: Headers, CSeq, Content-Length, Control bytes & Cap (checks 25..36)
fn fill_33_hdrs_step(s:ints, i:int, dummy:int) -> ints =
  let o = 20 + (i * 5) in
  w(w(w(w(w(s, o, 88), o + 1, 58), o + 2, 49), o + 3, 13), o + 4, 10);

fn run_c25_c30(s:ints) -> ints =
  // 25: Missing CSeq
  let c25 = chk(validate_rtsp(w(w(mk_opts(s), 20, 13), 21, 10), 22), 25, 1024, 20) in
  // 26: Non-numeric CSeq
  let c26 = chk(validate_rtsp(w(put_cseq1(mk_opts(c25), 20), 26, 97), 31), 26, 1024, 20) in
  // 27: Empty CSeq
  let c27 = chk(validate_rtsp(w(w(w(w(w(w(w(w(mk_opts(c26), 20, 67), 21, 83), 22, 101), 23, 113), 24, 58), 25, 13), 26, 10), 27, 13), 29), 27, 1024, 20) in
  // 28: Missing colon in header
  let c28 = chk(validate_rtsp(w(w(w(w(w(mk_opts(c27), 20, 88), 21, 13), 22, 10), 23, 13), 24, 10), 25), 28, 1024, 19) in
  // 29: Empty header name
  let c29 = chk(validate_rtsp(w(w(w(w(w(mk_opts(c28), 20, 58), 21, 49), 22, 13), 23, 10), 24, 13), 26), 29, 1024, 19) in
  // 30: Control byte 0x01 in header value
  chk(validate_rtsp(w(put_cseq1(mk_opts(c29), 20), 26, 1), 31), 30, 1024, 15);

fn run_c31_c36(s:ints) -> ints =
  // 31: Valid Content-Length: 3 + "abc"
  let s31 = w(w(w(put_cseq1(put_cl(mk_opts(s), 20, 51), 39), 50, 97), 51, 98), 52, 99) in
  let c31 = chk(validate_rtsp(s31, 53), 31, 1024, 0) in
  // 32: Content-Length mismatch (declared 3, body 2)
  let c32 = chk(validate_rtsp(c31, 52), 32, 1024, 23) in
  // 33: Content-Length mismatch (no CL, unexpected body byte)
  let c33 = chk(validate_rtsp(w(put_cseq1(mk_opts(c32), 20), 31, 88), 32), 33, 1024, 23) in
  // 34: Duplicate Content-Length
  let s34 = put_cseq1(put_cl(put_cl(mk_opts(c33), 20, 48), 39, 48), 58) in
  let c34 = chk(validate_rtsp(s34, 69), 34, 1024, 21) in
  // 35: Non-digit Content-Length
  let s35 = put_cseq1(put_cl(mk_opts(c34), 20, 97), 39) in
  let c35 = chk(validate_rtsp(s35, 50), 35, 1024, 22) in
  // 36: >32 headers cap (33 headers)
  let h33 = iterate(fill_33_hdrs_step, 33, mk_opts(c35), 0) in
  chk(validate_rtsp(w(w(h33, 185, 13), 186, 10), 187), 36, 1024, 18);

// Group D: Remaining methods, Session/Transport & edge guards (checks 37..42)
fn run_c37_c42(s:ints) -> ints =
  // 37: Valid SETUP method (5B) with CSeq
  let s37 = w(w(w(w(w(w(mk_opts(s), 0, 83), 1, 69), 2, 84), 3, 85), 4, 80), 5, 32) in
  let s37b = w(w(w(w(w(w(s37, 6, 42), 7, 32), 8, 82), 9, 84), 10, 83), 11, 80) in
  let s37c = w(w(w(w(w(w(s37b, 12, 47), 13, 49), 14, 46), 15, 48), 16, 13), 17, 10) in
  let c37 = chk(validate_rtsp(put_cseq1(s37c, 18), 29), 37, 1024, 0) in
  // 38: Valid PAUSE method (5B)
  let s38 = w(w(w(w(w(c37, 0, 80), 1, 65), 2, 85), 3, 83), 4, 69) in
  let c38 = chk(validate_rtsp(put_cseq1(s38, 18), 29), 38, 1024, 0) in
  // 39: Valid DESCRIBE method (8B)
  let s39 = w(w(w(w(w(w(w(w(reset_io(c38), 0, 68), 1, 69), 2, 83), 3, 67), 4, 82), 5, 73), 6, 66), 7, 69) in
  let s39b = w(w(w(w(w(w(w(w(w(w(w(w(w(s39, 8, 32), 9, 42), 10, 32), 11, 82), 12, 84), 13, 83), 14, 80), 15, 47), 16, 49), 17, 46), 18, 48), 19, 13), 20, 10) in
  let c39 = chk(validate_rtsp(put_cseq1(s39b, 21), 32), 39, 1024, 0) in
  // 40: Valid TEARDOWN method (8B)
  let s40 = w(w(w(w(w(w(w(w(c39, 0, 84), 1, 69), 2, 65), 3, 82), 4, 68), 5, 79), 6, 87), 7, 78) in
  let c40 = chk(validate_rtsp(put_cseq1(s40, 21), 32), 40, 1024, 0) in
  // 41: Control byte (NUL) in URI
  let c41 = chk(validate_rtsp(put_cseq1(w(mk_play(c40), 12, 0), 24), 35), 41, 1024, 15) in
  // 42: Reject missing blank line terminator (truncated headers)
  chk(validate_rtsp(put_cseq1(mk_opts(c41), 20), 29), 42, 1024, 11);

// ---------------------------------------------------------------------------
// Summary aggregation over s[7944..7985]
// ---------------------------------------------------------------------------
fn sum_step(s:ints, i:int, dummy:int) -> ints =
  let ok = r(s, 7944 + i) in
  ok == 1 ? w(w(s, 7937, r(s, 7937) + 1), 7938, r(s, 7938) + 1)
          : w(w(s, 7939, i + 1), 7938, r(s, 7938) + 1);

fn finalize_sum(s:ints) -> ints =
  let ok = (r(s, 7937) == 42 && r(s, 7938) == 42 && r(s, 7939) == 0) ? 1 : 0 in
  w(w(w(w(w(s, 7936, ok), 7940, ok), 7941, ok), 7942, ok), 7943, 1381258064);

fn main(s:ints) -> ints =
  finalize_sum(iterate(sum_step, 42,
    run_c37_c42(run_c31_c36(run_c25_c30(run_c18_c24(run_c11_c17(run_c1_c10(zero_range(s, 7936, 50))))))), 0));
