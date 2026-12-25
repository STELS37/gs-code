// Standalone Pure-GS Zero-Libc RFC 3261 SIP & RFC 4566 SDP Session Guard Gate
// Subsystem: selfhost-pure-gs/integrations/sip-sdp-pure-gs/sip_sdp_pure_gs_gate.{gs,elf}
// Compiler: gs_driver_p3.elf --det-compile <src> <out> --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
//
// Zero libc, deterministic, fail-closed. Pure iterate(...) loops (zero recursion)
// and single-use linear s:ints passing per docs/PURE_GS_LINEAR_INTS_GUIDE.md.
//
// Region ABI (s: 8192 i32 words, 32768 bytes LE):
//   s[0..1023]    : SIP message byte buffer (max 1024 bytes)
//   s[1024..2047] : SDP payload byte buffer (max 1024 bytes)
//   s[4096..4159] : State & metadata
//     4096 = err_code (0=OK,
//                      1=ERR_BAD_START_LINE, 2=ERR_BAD_STATUS_CODE, 3=ERR_BAD_HEADER,
//                      4=ERR_CRLF_INJECTION, 5=ERR_MISSING_HDR, 6=ERR_DUP_HDR,
//                      7=ERR_BAD_MAX_FORWARDS, 8=ERR_MAX_FORWARDS_LOOP, 9=ERR_CSEQ_MISMATCH,
//                      10=ERR_CONTENT_LEN_MISMATCH, 11=ERR_BUF_OVERFLOW,
//                      20=ERR_SDP_BAD_VERSION, 21=ERR_SDP_BAD_LINE, 22=ERR_SDP_ORDER,
//                      23=ERR_SDP_MISSING_REQ, 24=ERR_SDP_BAD_PORT, 25=ERR_SDP_BAD_PROTO,
//                      26=ERR_SDP_BAD_FINGERPRINT, 27=ERR_SDP_BAD_ATTR)
//     4097 = msg_type (1=request, 2=response)
//     4098 = req_method (1=INVITE, 2=REGISTER, 3=ACK, 4=BYE, 5=CANCEL, 6=OPTIONS)
//     4099 = status_code (100..699)
//     4100 = max_forwards (0..255)
//     4101 = cseq_num, 4102 = cseq_method
//     4103 = content_len, 4104 = body_off, 4105 = body_len
//     4106..4112 = seen flags (via, from, to, call_id, cseq, max_fwd, clen)
//     4113 = hdr_count
//     4114..4118 = sdp seen flags (v, o, s, c_sess, t)
//     4119 = sdp_media_cnt, 4120 = sdp_media_has_c, 4121 = sdp_in_media, 4122 = sdp_max_rank
//     4123 = sdp_last_port, 4124 = sdp_last_proto (1=RTP/AVP, 2=RTP/SAVPF)
//     4125 = sdp_fp_ok, 4126 = sdp_rtpmap_cnt, 4127 = sdp_fmtp_cnt, 4128 = sdp_line_cnt
//   s[7936..7943] : Gate summary (overall_ok, passed, total, last_fail, sip_ok, sdp_ok, sec_ok, magic=1397313604)
//   s[7944..7983] : Per-check PASS(1)/FAIL(0) flags for checks 1..40

// ---------------------------------------------------------------------------
// Constants & low-level linear helpers
// ---------------------------------------------------------------------------
fn sip_base() -> int =
  0;
fn sdp_base() -> int =
  1024;
fn max_buf() -> int =
  1024;

fn r(s:ints, i:int) -> int =
  ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints =
  ints_set(s, i, v);
fn b(s:ints, i:int) -> int =
  r(s, i) & 255;

fn zero_step(s:ints, i:int, base:int) -> ints =
  w(s, base + i, 0);
fn zero_range(s:ints, base:int, n:int) -> ints =
  n > 0 ?
  iterate(zero_step, n, s, base) :
  s;

fn set_err(s:ints, code:int) -> ints =
  r(s, 4096) == 0 ?
  w(s, 4096, code) :
  s;

fn is_digit(c:int) -> int =
  (c >= 48 && c <= 57) ?
  1 :
  0;
fn is_hex(c:int) -> int =
  ((c >= 48 && c <= 57) || (c >= 65 && c <= 70) || (c >= 97 && c <= 102)) ?
  1 :
  0;
fn to_lower(c:int) -> int =
  (c >= 65 && c <= 90) ?
  (c + 32) :
  c;

fn is_ctl(c:int) -> int =
  (c < 32 && c != 9) || c == 127 ?
  1 :
  0;

// Find byte ch in s[base+start .. base+end) -> sets 4132 (end if not found)
fn find_byte_step(s:ints, i:int, base:int, target:int, end:int) -> ints =
  r(s, 4131) != 0 ?
  s :
  let pos = r(s, 4130) in
  pos >= end ?
  w(s, 4131, 1) :
  b(s, base + pos) == target ?
  w(w(s, 4132, pos), 4131, 1) :
  w(s, 4130, pos + 1);

fn find_byte(s:ints, base:int, start:int, end:int, target:int) -> ints =
  iterate(find_byte_step, end - start + 1, w(w(w(s, 4132, end), 4131, 0), 4130, start), base, target, end);

// Scan strict unsigned integer in s[base+start .. base+end)
// Stops on end or stop_ch (-1 means must consume all to end)
fn parse_uint_step(s:ints, i:int, base:int, end:int) -> ints =
  r(s, 4131) != 0 ?
  s :
  let pos = r(s, 4136) in
  pos >= end ?
  w(s, 4131, 1) :
  let c = b(s, base + pos) in
  is_digit(c) == 1 ?
  w(w(w(s, 4133, r(s, 4133) * 10 + (c - 48)), 4134, r(s, 4134) + 1), 4136, pos + 1) :
  w(s, 4131, 1);

fn __l_1(s1:ints) -> ints =
  (r(s1, 4134) > 0 && r(s1, 4134) <= 9) ?
  w(s1, 4135, 1) :
  w(s1, 4135, 0);
fn parse_uint(s:ints, base:int, start:int, end:int) -> ints =
  __l_1(iterate(parse_uint_step, end - start + 1, w(w(w(w(w(s, 4133, 0), 4134, 0), 4135, 0), 4131, 0), 4136, start), base, end));

// Reject NUL everywhere; reject bare LF or bare CR in SIP header region
fn check_nul_step(s:ints, i:int, base:int) -> ints =
  b(s, base + i) == 0 ?
  set_err(s, 4) :
  s;

fn check_sip_crlf_step(s:ints, i:int, len:int) -> ints =
  let c = b(s, sip_base() + i) in
  r(s, 4096) != 0 ?
  s :
  c == 0 ?
  set_err(s, 4) :
  c == 13 ?
  ((i + 1 < len && b(s, sip_base() + i + 1) == 10) ? s : set_err(s, 4)) :
  c == 10 ?
  ((i > 0 && b(s, sip_base() + i - 1) == 13) ? s : set_err(s, 4)) :
  s;

// ---------------------------------------------------------------------------
// SIP method / version / header matching helpers
// ---------------------------------------------------------------------------
fn match_sip_method(s:ints, off:int, len:int) -> int =
  (len == 6 && b(s, off) == 73 && b(s, off+1) == 78 && b(s, off+2) == 86 && b(s, off+3) == 73 && b(s, off+4) == 84 && b(s, off+5) == 69) ?
  1 :
  (len == 8 && b(s, off) == 82 && b(s, off+1) == 69 && b(s, off+2) == 71 && b(s, off+3) == 73 && b(s, off+4) == 83 && b(s, off+5) == 84 && b(s, off+6) == 69 && b(s, off+7) == 82) ?
  2 :
  (len == 3 && b(s, off) == 65 && b(s, off+1) == 67 && b(s, off+2) == 75) ?
  3 :
  (len == 3 && b(s, off) == 66 && b(s, off+1) == 89 && b(s, off+2) == 69) ?
  4 :
  (len == 6 && b(s, off) == 67 && b(s, off+1) == 65 && b(s, off+2) == 78 && b(s, off+3) == 67 && b(s, off+4) == 69 && b(s, off+5) == 76) ?
  5 :
  (len == 7 && b(s, off) == 79 && b(s, off+1) == 80 && b(s, off+2) == 84 && b(s, off+3) == 73 && b(s, off+4) == 79 && b(s, off+5) == 78 && b(s, off+6) == 83) ?
  6 :
  0;

fn is_sip_20(s:ints, off:int, len:int) -> int =
  (len == 7 && b(s, off) == 83 && b(s, off+1) == 73 && b(s, off+2) == 80 && b(s, off+3) == 47 && b(s, off+4) == 50 && b(s, off+5) == 46 && b(s, off+6) == 48) ?
  1 :
  0;

fn is_sip_uri(s:ints, off:int, len:int) -> int =
  (len >= 5 && b(s, off) == 115 && b(s, off+1) == 105 && b(s, off+2) == 112 && b(s, off+3) == 58) ?
  1 :
  (len >= 6 && b(s, off) == 115 && b(s, off+1) == 105 && b(s, off+2) == 112 && b(s, off+3) == 115 && b(s, off+4) == 58) ?
  1 :
  0;

// Header name case-insensitive IDs:
// 1=Via, 2=From, 3=To, 4=Call-ID, 5=CSeq, 6=Max-Forwards, 7=Content-Length, 0=other
fn match_hdr_name(s:ints, off:int, len:int) -> int =
  (len == 3 && to_lower(b(s, off)) == 118 && to_lower(b(s, off+1)) == 105 && to_lower(b(s, off+2)) == 97) ?
  1 :
  (len == 4 && to_lower(b(s, off)) == 102 && to_lower(b(s, off+1)) == 114 && to_lower(b(s, off+2)) == 111 && to_lower(b(s, off+3)) == 109) ?
  2 :
  (len == 2 && to_lower(b(s, off)) == 116 && to_lower(b(s, off+1)) == 111) ?
  3 :
  (len == 7 && to_lower(b(s, off)) == 99 && to_lower(b(s, off+1)) == 97 && to_lower(b(s, off+2)) == 108 && to_lower(b(s, off+3)) == 108 && b(s, off+4) == 45 && to_lower(b(s, off+5)) == 105 && to_lower(b(s, off+6)) == 100) ?
  4 :
  (len == 4 && to_lower(b(s, off)) == 99 && to_lower(b(s, off+1)) == 115 && to_lower(b(s, off+2)) == 101 && to_lower(b(s, off+3)) == 113) ?
  5 :
  (len == 12 && to_lower(b(s, off)) == 109 && to_lower(b(s, off+1)) == 97 && to_lower(b(s, off+2)) == 120 && b(s, off+3) == 45 && to_lower(b(s, off+4)) == 102 && to_lower(b(s, off+5)) == 111 && to_lower(b(s, off+6)) == 114 && to_lower(b(s, off+7)) == 119 && to_lower(b(s, off+8)) == 97 && to_lower(b(s, off+9)) == 114 && to_lower(b(s, off+10)) == 100 && to_lower(b(s, off+11)) == 115) ?
  6 :
  (len == 14 && to_lower(b(s, off)) == 99 && to_lower(b(s, off+1)) == 111 && to_lower(b(s, off+2)) == 110 && to_lower(b(s, off+3)) == 116 && to_lower(b(s, off+4)) == 101 && to_lower(b(s, off+5)) == 110 && to_lower(b(s, off+6)) == 116 && b(s, off+7) == 45 && to_lower(b(s, off+8)) == 108 && to_lower(b(s, off+9)) == 101 && to_lower(b(s, off+10)) == 110 && to_lower(b(s, off+11)) == 103 && to_lower(b(s, off+12)) == 116 && to_lower(b(s, off+13)) == 104) ?
  7 :
  0;

// Check no CTL chars in slice
fn check_no_ctl_step(s:ints, i:int, off:int, err:int) -> ints =
  is_ctl(b(s, off + i)) == 1 ?
  set_err(s, err) :
  s;

fn check_no_ctl(s:ints, off:int, len:int, err:int) -> ints =
  len > 0 ?
  iterate(check_no_ctl_step, len, s, off, err) :
  s;

// Trim leading spaces/tabs from sip slice [voff..vend) -> returns new voff via 4130
fn ltrim_step(s:ints, i:int, base:int, end:int) -> ints =
  r(s, 4131) != 0 ?
  s :
  let pos = r(s, 4130) in
  pos >= end ?
  w(s, 4131, 1) :
  (b(s, base + pos) == 32 || b(s, base + pos) == 9) ?
  w(s, 4130, pos + 1) :
  w(s, 4131, 1);

fn ltrim(s:ints, base:int, start:int, end:int) -> ints =
  iterate(ltrim_step, end - start + 1, w(w(s, 4130, start), 4131, 0), base, end);

// ---------------------------------------------------------------------------
// SIP start-line parser
// ---------------------------------------------------------------------------
fn parse_sip_response_line(s:ints, l_end:int) -> ints =
  (l_end < 13 || b(s, sip_base() + 7) != 32) ?
  set_err(s, 1) :
  let c0 = b(s, sip_base() + 8) in
  let c1 = b(s, sip_base() + 9) in
  let c2 = b(s, sip_base() + 10) in
  (is_digit(c0) == 0 || is_digit(c1) == 0 || is_digit(c2) == 0 || b(s, sip_base() + 11) != 32) ?
  set_err(s, 2) :
  let code = (c0 - 48) * 100 + (c1 - 48) * 10 + (c2 - 48) in
  (code < 100 || code > 699) ?
  set_err(s, 2) :
  let s1 = check_no_ctl(s, sip_base() + 12, l_end - 12, 1) in
  w(w(s1, 4097, 2), 4099, code);

fn __l_2(s2:ints, sp1:int, l_end:int, meth:int) -> ints =
  let sp2 = r(s2, 4132) in
  let uri_len = sp2 - sp1 - 1 in
  (sp2 >= l_end || is_sip_uri(s2, sip_base() + sp1 + 1, uri_len) == 0) ?
  set_err(s2, 1) :
  is_sip_20(s2, sip_base() + sp2 + 1, l_end - sp2 - 1) == 0 ?
  set_err(s2, 1) :
  let s3 = check_no_ctl(s2, sip_base() + sp1 + 1, uri_len, 1) in
  w(w(s3, 4097, 1), 4098, meth);
fn __l_3(s1:ints, l_end:int) -> ints =
  let sp1 = r(s1, 4132) in
  let meth = match_sip_method(s1, sip_base(), sp1) in
  (sp1 >= l_end || meth == 0) ?
  set_err(s1, 1) :
  __l_2(find_byte(s1, sip_base(), sp1 + 1, l_end, 32), sp1, l_end, meth);
fn parse_sip_request_line(s:ints, l_end:int) -> ints =
  __l_3(find_byte(s, sip_base(), 0, l_end, 32), l_end);

fn __l_4(s1:ints, msg_len:int) -> ints =
  let cr = r(s1, 4132) in
  (cr >= msg_len || cr + 1 >= msg_len || b(s1, sip_base() + cr + 1) != 10) ?
  set_err(s1, 4) :
  let s2 = is_sip_20(s1, sip_base(), 7) == 1 ?
  parse_sip_response_line(s1, cr) :
  parse_sip_request_line(s1, cr) in
  w(s2, 4130, cr + 2);
fn parse_sip_start_line(s:ints, msg_len:int) -> ints =
  __l_4(find_byte(s, sip_base(), 0, msg_len, 13), msg_len);

// ---------------------------------------------------------------------------
// SIP header parsing
// ---------------------------------------------------------------------------
fn __l_5(s2:ints, vend:int) -> ints =
  let moff = r(s2, 4130) in
  let m = match_sip_method(s2, sip_base() + moff, vend - moff) in
  m == 0 ?
  set_err(s2, 9) :
  (r(s2, 4097) == 1 && m != r(s2, 4098)) ?
  set_err(s2, 9) :
  w(w(w(s2, 4110, 1), 4101, r(s2, 4133)), 4102, m);
fn __l_6(s1:ints, vend:int) -> ints =
  let npos = r(s1, 4136) in
  (r(s1, 4135) == 0 || npos >= vend || b(s1, sip_base() + npos) != 32) ?
  set_err(s1, 9) :
  __l_5(ltrim(s1, sip_base(), npos, vend), vend);
fn parse_cseq_val(s:ints, voff:int, vend:int) -> ints =
  r(s, 4110) != 0 ?
  set_err(s, 6) :
  __l_6(parse_uint(s, sip_base(), voff, vend), vend);

fn __l_7(s1:ints, vend:int) -> ints =
  (r(s1, 4135) == 0 || r(s1, 4136) != vend) ?
  set_err(s1, 7) :
  let v = r(s1, 4133) in
  v > 255 ?
  set_err(s1, 7) :
  (r(s1, 4097) == 1 && v == 0) ?
  set_err(s1, 8) :
  w(w(s1, 4111, 1), 4100, v);
fn parse_max_fwd_val(s:ints, voff:int, vend:int) -> ints =
  r(s, 4111) != 0 ?
  set_err(s, 6) :
  __l_7(parse_uint(s, sip_base(), voff, vend), vend);

fn __l_8(s1:ints, vend:int) -> ints =
  (r(s1, 4135) == 0 || r(s1, 4136) != vend) ?
  set_err(s1, 10) :
  w(w(s1, 4112, 1), 4103, r(s1, 4133));
fn parse_clen_val(s:ints, voff:int, vend:int) -> ints =
  r(s, 4112) != 0 ?
  set_err(s, 6) :
  __l_8(parse_uint(s, sip_base(), voff, vend), vend);

fn __l_9(s1:ints, hid:int, voff:int, vend:int) -> ints =
  r(s1, 4096) != 0 ?
  s1 :
  hid == 1 ?
  w(s1, 4106, r(s1, 4106) + 1) :
  hid == 2 ?
  w(s1, 4107, r(s1, 4107) + 1) :
  hid == 3 ?
  w(s1, 4108, r(s1, 4108) + 1) :
  hid == 4 ?
  (r(s1, 4109) != 0 ? set_err(s1, 6) : w(s1, 4109, 1)) :
  hid == 5 ?
  parse_cseq_val(s1, voff, vend) :
  hid == 6 ?
  parse_max_fwd_val(s1, voff, vend) :
  hid == 7 ?
  parse_clen_val(s1, voff, vend) :
  s1;
fn dispatch_sip_hdr(s:ints, hid:int, voff:int, vend:int) -> ints =
  __l_9(check_no_ctl(s, sip_base() + voff, vend - voff, 3), hid, voff, vend);

fn __l_10(s3:ints, cr:int) -> ints =
  w(w(s3, 4113, r(s3, 4113) + 1), 4130, cr + 2);
fn __l_11(s2:ints, hid:int, cr:int) -> ints =
  let voff = r(s2, 4130) in
  __l_10(dispatch_sip_hdr(s2, hid, voff, cr), cr);
fn __l_12(s1:ints, pos:int, cr:int) -> ints =
  let colon = r(s1, 4132) in
  let nlen = colon - pos in
  (colon >= cr || nlen == 0 || b(s1, sip_base() + colon - 1) == 32 || b(s1, sip_base() + colon - 1) == 9) ?
  set_err(s1, 3) :
  let hid = match_hdr_name(s1, sip_base() + pos, nlen) in
  __l_11(ltrim(s1, sip_base(), colon + 1, cr), hid, cr);
fn parse_one_sip_hdr(s:ints, pos:int, cr:int) -> ints =
  __l_12(find_byte(s, sip_base(), pos, cr, 58), pos, cr);

fn __l_13(s1:ints, msg_len:int, pos:int) -> ints =
  let cr = r(s1, 4132) in
  (cr >= msg_len || cr + 1 >= msg_len || b(s1, sip_base() + cr + 1) != 10) ?
  set_err(s1, 4) :
  cr == pos ?
  w(w(w(s1, 4137, 1), 4104, cr + 2), 4105, msg_len - (cr + 2)) :
  parse_one_sip_hdr(s1, pos, cr);
fn sip_hdr_step(s:ints, i:int, msg_len:int) -> ints =
  (r(s, 4096) != 0 || r(s, 4137) != 0) ?
  s :
  let pos = r(s, 4130) in
  pos >= msg_len ?
  set_err(s, 3) :
  __l_13(find_byte(s, sip_base(), pos, msg_len, 13), msg_len, pos);

fn check_sip_mandatory(s:ints) -> ints =
  r(s, 4096) != 0 ?
  s :
  r(s, 4137) == 0 ?
  set_err(s, 3) :
  (r(s, 4106) == 0 || r(s, 4107) == 0 || r(s, 4108) == 0 || r(s, 4109) == 0 || r(s, 4110) == 0) ?
  set_err(s, 5) :
  (r(s, 4097) == 1 && r(s, 4111) == 0) ?
  set_err(s, 5) :
  (r(s, 4112) == 1 && r(s, 4103) != r(s, 4105)) ?
  set_err(s, 10) :
  s;

fn __l_14(s2:ints, msg_len:int) -> ints =
  r(s2, 4096) != 0 ?
  s2 :
  let s3 = iterate(sip_hdr_step, 32, s2, msg_len) in
  check_sip_mandatory(s3);
fn __l_15(s1:ints, msg_len:int) -> ints =
  r(s1, 4096) != 0 ?
  s1 :
  __l_14(parse_sip_start_line(s1, msg_len), msg_len);
fn __l_16(s0:ints, msg_len:int) -> ints =
  (msg_len <= 0 || msg_len > max_buf()) ?
  set_err(s0, 11) :
  __l_15(iterate(check_sip_crlf_step, msg_len, s0, msg_len), msg_len);
fn parse_sip(s:ints, msg_len:int) -> ints =
  __l_16(zero_range(s, 4096, 64), msg_len);

// ---------------------------------------------------------------------------
// RFC 4566 SDP parser & validator
// ---------------------------------------------------------------------------
fn sdp_rank(t:int) -> int =
  t == 118 ?
  0 :
  t == 111 ?
  1 :
  t == 115 ?
  2 :
  (t == 105 || t == 117 || t == 101 || t == 112) ?
  3 :
  t == 99 ?
  4 :
  t == 98 ?
  5 :
  t == 116 ?
  6 :
  (t == 114 || t == 122) ?
  7 :
  t == 107 ?
  8 :
  t == 97 ?
  9 :
  t == 109 ?
  10 :
  99;

fn check_fp_hex_step(s:ints, i:int, start:int) -> ints =
  let c = b(s, sdp_base() + start + i) in
  (i % 3 == 2) ?
  (c == 58 ? s : set_err(s, 26)) :
  (is_hex(c) == 1 ? s : set_err(s, 26));

fn __l_17(s2:ints, sp:int, vend:int, voff:int) -> ints =
  (sp >= vend || sp == voff + 7 || r(s2, 4132) >= vend || r(s2, 4132) == sp + 1) ?
  set_err(s2, 27) :
  w(s2, 4126, r(s2, 4126) + 1);
fn __l_18(s1:ints, vend:int, voff:int) -> ints =
  let sp = r(s1, 4132) in
  __l_17(find_byte(s1, sdp_base(), sp + 1, vend, 47), sp, vend, voff);
fn __l_19(s1:ints, vend:int, voff:int) -> ints =
  (r(s1, 4132) >= vend || r(s1, 4132) == voff + 5) ?
  set_err(s1, 27) :
  w(s1, 4127, r(s1, 4127) + 1);
fn check_sdp_attr(s:ints, voff:int, vend:int) -> ints =
  let vlen = vend - voff in
  let p = sdp_base() + voff in
  (vlen >= 12 && b(s, p) == 102 && b(s, p+1) == 105 && b(s, p+2) == 110 && b(s, p+3) == 103 &&
   b(s, p+4) == 101 && b(s, p+5) == 114 && b(s, p+6) == 112 && b(s, p+7) == 114 &&
   b(s, p+8) == 105 && b(s, p+9) == 110 && b(s, p+10) == 116 && b(s, p+11) == 58) ?
  ((vlen == 115 &&
      b(s, p+12) == 115 && b(s, p+13) == 104 && b(s, p+14) == 97 && b(s, p+15) == 45 &&
      b(s, p+16) == 50 && b(s, p+17) == 53 && b(s, p+18) == 54 && b(s, p+19) == 32) ?
      let s1 = iterate(check_fp_hex_step, 95, s, voff + 20) in
      r(s1, 4096) != 0 ? s1 : w(s1, 4125, r(s1, 4125) + 1) :
      set_err(s, 26)) :
  (vlen >= 7 && b(s, p) == 114 && b(s, p+1) == 116 && b(s, p+2) == 112 && b(s, p+3) == 109 &&
   b(s, p+4) == 97 && b(s, p+5) == 112 && b(s, p+6) == 58) ?
  __l_18(find_byte(s, sdp_base(), voff + 7, vend, 32), vend, voff) :
  (vlen >= 5 && b(s, p) == 102 && b(s, p+1) == 109 && b(s, p+2) == 116 && b(s, p+3) == 112 && b(s, p+4) == 58) ?
  __l_19(find_byte(s, sdp_base(), voff + 5, vend, 32), vend, voff) :
  s;

fn match_sdp_proto(s:ints, off:int, len:int) -> int =
  (len == 7 && b(s, off) == 82 && b(s, off+1) == 84 && b(s, off+2) == 80 && b(s, off+3) == 47 &&
   b(s, off+4) == 65 && b(s, off+5) == 86 && b(s, off+6) == 80) ?
  1 :
  (len == 9 && b(s, off) == 82 && b(s, off+1) == 84 && b(s, off+2) == 80 && b(s, off+3) == 47 &&
   b(s, off+4) == 83 && b(s, off+5) == 65 && b(s, off+6) == 86 && b(s, off+7) == 80 && b(s, off+8) == 70) ?
  2 :
  0;

fn __l_20(s4:ints, vend:int, sp2:int, port:int) -> ints =
  let sp3 = r(s4, 4132) in
  sp3 >= vend ?
  set_err(s4, 25) :
  let proto = match_sdp_proto(s4, sdp_base() + sp2 + 1, sp3 - sp2 - 1) in
  proto == 0 ?
  set_err(s4, 25) :
  w(w(w(w(w(s4, 4121, 1), 4119, r(s4, 4119) + 1), 4120, 0), 4123, port), 4124, proto);
fn __l_21(s3:ints, sp2:int, vend:int) -> ints =
  (r(s3, 4135) == 0 || r(s3, 4136) != sp2 || r(s3, 4133) > 65535) ?
  set_err(s3, 24) :
  let port = r(s3, 4133) in
  __l_20(find_byte(s3, sdp_base(), sp2 + 1, vend, 32), vend, sp2, port);
fn __l_22(s2:ints, vend:int, sp1:int) -> ints =
  let sp2 = r(s2, 4132) in
  sp2 >= vend ?
  set_err(s2, 24) :
  __l_21(parse_uint(s2, sdp_base(), sp1 + 1, sp2), sp2, vend);
fn __l_23(s1:ints, vend:int, voff:int) -> ints =
  let sp1 = r(s1, 4132) in
  (sp1 >= vend || sp1 == voff) ?
  set_err(s1, 24) :
  __l_22(find_byte(s1, sdp_base(), sp1 + 1, vend, 32), vend, sp1);
fn parse_sdp_media(s:ints, voff:int, vend:int) -> ints =
  (r(s, 4119) > 0 && r(s, 4117) == 0 && r(s, 4120) == 0) ?
  set_err(s, 23) :
  __l_23(find_byte(s, sdp_base(), voff, vend, 32), vend, voff);

fn __l_24(s1:ints, t:int, voff:int, vend:int) -> ints =
  t == 118 ?
  w(s1, 4114, 1) :
  t == 111 ?
  w(s1, 4115, 1) :
  t == 115 ?
  w(s1, 4116, 1) :
  t == 99 ?
  (r(s1, 4121) == 0 ? w(s1, 4117, 1) : w(s1, 4120, 1)) :
  t == 116 ?
  w(s1, 4118, 1) :
  t == 109 ?
  parse_sdp_media(s1, voff, vend) :
  t == 97 ?
  check_sdp_attr(s1, voff, vend) :
  s1;
fn dispatch_sdp_line(s:ints, t:int, voff:int, vend:int) -> ints =
  let lc = r(s, 4128) in
  let rank = sdp_rank(t) in
  (lc == 0 && (t != 118 || vend - voff != 1 || b(s, sdp_base() + voff) != 48)) ?
  set_err(s, 20) :
  (lc > 0 && t == 118) ?
  set_err(s, 22) :
  rank == 99 ?
  set_err(s, 21) :
  (r(s, 4121) == 0 && rank < r(s, 4122)) ?
  set_err(s, 22) :
  (r(s, 4121) == 1 && t != 105 && t != 99 && t != 98 && t != 107 && t != 97 && t != 109) ?
  set_err(s, 22) :
  __l_24(w(w(s, 4128, lc + 1), 4122, r(s, 4121) == 0 ? rank : r(s, 4122)), t, voff, vend);

fn __l_25(s2:ints, pos:int, vend:int, np:int) -> ints =
  r(s2, 4096) != 0 ?
  s2 :
  let s3 = dispatch_sdp_line(s2, b(s2, sdp_base() + pos), pos + 2, vend) in
  w(s3, 4130, np);
fn __l_26(s1:ints, pos:int, sdp_len:int) -> ints =
  let nl = r(s1, 4132) in
  let has_cr = (nl > pos && b(s1, sdp_base() + nl - 1) == 13) ?
  1 :
  0 in
  let vend = nl - has_cr in
  let np = nl < sdp_len ?
  (nl + 1) :
  sdp_len in
  (vend - pos < 2 || b(s1, sdp_base() + pos + 1) != 61) ?
  set_err(s1, 21) :
  __l_25(check_no_ctl(s1, sdp_base() + pos, vend - pos, 21), pos, vend, np);
fn sdp_line_step(s:ints, i:int, sdp_len:int) -> ints =
  let pos = r(s, 4130) in
  (r(s, 4096) != 0 || pos >= sdp_len) ?
  s :
  __l_26(find_byte(s, sdp_base(), pos, sdp_len, 10), pos, sdp_len);

fn check_sdp_mandatory(s:ints) -> ints =
  r(s, 4096) != 0 ?
  s :
  r(s, 4114) == 0 ?
  set_err(s, 20) :
  (r(s, 4115) == 0 || r(s, 4116) == 0 || r(s, 4118) == 0) ?
  set_err(s, 23) :
  (r(s, 4119) == 0 && r(s, 4117) == 0) ?
  set_err(s, 23) :
  (r(s, 4119) > 0 && r(s, 4117) == 0 && r(s, 4120) == 0) ?
  set_err(s, 23) :
  s;

fn __l_27(s1:ints, sdp_len:int) -> ints =
  r(s1, 4096) != 0 ?
  s1 :
  let s2 = iterate(sdp_line_step, 32, s1, sdp_len) in
  check_sdp_mandatory(s2);
fn __l_28(s0:ints, sdp_len:int) -> ints =
  (sdp_len <= 0 || sdp_len > max_buf()) ?
  set_err(s0, 11) :
  __l_27(iterate(check_nul_step, sdp_len, s0, sdp_base()), sdp_len);
fn parse_sdp(s:ints, sdp_len:int) -> ints =
  __l_28(zero_range(s, 4096, 64), sdp_len);

fn w4(s:ints, o:int, a:int, c:int, d:int, e:int) -> ints =
  w(w(w(w(s, o, a), o + 1, c), o + 2, d), o + 3, e);
fn w8(s:ints, o:int, a:int, c:int, d:int, e:int, f:int, g:int, h:int, k:int) -> ints =
  w4(w4(s, o, a, c, d, e), o + 4, f, g, h, k);
fn rec(s:ints, idx:int, ok:int) -> ints =
  let passed = r(s, 7937) + ok in
  let total = r(s, 7938) + 1 in
  let lf = ok == 1 ?
  r(s, 7939) :
  idx in
  w(w(w(w(s, 7943 + idx, ok), 7937, passed), 7938, total), 7939, lf);

fn load_01(s:ints) -> ints =
  w(w(w4(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(s,sip_base()+0,73,78,86,73,84,69,32,115),sip_base()+8,105,112,58,98,111,98,64,101),sip_base()+16,120,97,109,112,108,101,46,99),sip_base()+24,111,109,32,83,73,80,47,50),sip_base()+32,46,48,13,10,86,105,97,58),sip_base()+40,32,83,73,80,47,50,46,48),sip_base()+48,47,85,68,80,32,112,99,46),sip_base()+56,101,120,97,109,112,108,101,46),sip_base()+64,99,111,109,58,53,48,54,48),sip_base()+72,13,10,70,114,111,109,58,32),sip_base()+80,60,115,105,112,58,97,108,105),sip_base()+88,99,101,64,101,120,97,109,112),sip_base()+96,108,101,46,99,111,109,62,59),sip_base()+104,116,97,103,61,49,13,10,84),sip_base()+112,111,58,32,60,115,105,112,58),sip_base()+120,98,111,98,64,101,120,97,109),sip_base()+128,112,108,101,46,99,111,109,62),sip_base()+136,13,10,67,97,108,108,45,73),sip_base()+144,68,58,32,97,98,99,49,50),sip_base()+152,51,64,101,120,97,109,112,108),sip_base()+160,101,46,99,111,109,13,10,67),sip_base()+168,83,101,113,58,32,49,32,73),sip_base()+176,78,86,73,84,69,13,10,77),sip_base()+184,97,120,45,70,111,114,119,97),sip_base()+192,114,100,115,58,32,55,48,13),sip_base()+200,10,67,111,110,116,101,110,116),sip_base()+208,45,76,101,110,103,116,104,58),sip_base()+216,32,48,13,10),sip_base()+220,13),sip_base()+221,10);
fn __l_29(a:ints) -> ints =
  rec(a, 1, (r(a, 4096) == 0 && r(a, 4097) == 1 && r(a, 4098) == 1 && r(a, 4100) == 70) ? 1 : 0);
fn chk_01(s:ints) -> ints =
  __l_29(parse_sip(load_01(s), 222));

fn load_02(s:ints) -> ints =
  w(w(w(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(s,sip_base()+0,82,69,71,73,83,84,69,82),sip_base()+8,32,115,105,112,115,58,114,101),sip_base()+16,103,46,101,120,97,109,112,108),sip_base()+24,101,46,99,111,109,32,83,73),sip_base()+32,80,47,50,46,48,13,10,86),sip_base()+40,105,97,58,32,83,73,80,47),sip_base()+48,50,46,48,47,85,68,80,32),sip_base()+56,112,99,46,101,120,97,109,112),sip_base()+64,108,101,46,99,111,109,58,53),sip_base()+72,48,54,48,13,10,70,114,111),sip_base()+80,109,58,32,60,115,105,112,58),sip_base()+88,97,108,105,99,101,64,101,120),sip_base()+96,97,109,112,108,101,46,99,111),sip_base()+104,109,62,59,116,97,103,61,49),sip_base()+112,13,10,84,111,58,32,60,115),sip_base()+120,105,112,58,98,111,98,64,101),sip_base()+128,120,97,109,112,108,101,46,99),sip_base()+136,111,109,62,13,10,67,97,108),sip_base()+144,108,45,73,68,58,32,97,98),sip_base()+152,99,49,50,51,64,101,120,97),sip_base()+160,109,112,108,101,46,99,111,109),sip_base()+168,13,10,67,83,101,113,58,32),sip_base()+176,49,32,82,69,71,73,83,84),sip_base()+184,69,82,13,10,77,97,120,45),sip_base()+192,70,111,114,119,97,114,100,115),sip_base()+200,58,32,55,48,13,10,67,111),sip_base()+208,110,116,101,110,116,45,76,101),sip_base()+216,110,103,116,104,58,32,48,13),sip_base()+224,10),sip_base()+225,13),sip_base()+226,10);
fn __l_30(a:ints) -> ints =
  rec(a, 2, (r(a, 4096) == 0 && r(a, 4098) == 2) ? 1 : 0);
fn chk_02(s:ints) -> ints =
  __l_30(parse_sip(load_02(s), 227));

fn load_03(s:ints) -> ints =
  w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(s,sip_base()+0,65,67,75,32,115,105,112,58),sip_base()+8,98,111,98,64,101,120,97,109),sip_base()+16,112,108,101,46,99,111,109,32),sip_base()+24,83,73,80,47,50,46,48,13),sip_base()+32,10,86,105,97,58,32,83,73),sip_base()+40,80,47,50,46,48,47,85,68),sip_base()+48,80,32,112,99,46,101,120,97),sip_base()+56,109,112,108,101,46,99,111,109),sip_base()+64,58,53,48,54,48,13,10,70),sip_base()+72,114,111,109,58,32,60,115,105),sip_base()+80,112,58,97,108,105,99,101,64),sip_base()+88,101,120,97,109,112,108,101,46),sip_base()+96,99,111,109,62,59,116,97,103),sip_base()+104,61,49,13,10,84,111,58,32),sip_base()+112,60,115,105,112,58,98,111,98),sip_base()+120,64,101,120,97,109,112,108,101),sip_base()+128,46,99,111,109,62,13,10,67),sip_base()+136,97,108,108,45,73,68,58,32),sip_base()+144,97,98,99,49,50,51,64,101),sip_base()+152,120,97,109,112,108,101,46,99),sip_base()+160,111,109,13,10,67,83,101,113),sip_base()+168,58,32,49,32,65,67,75,13),sip_base()+176,10,77,97,120,45,70,111,114),sip_base()+184,119,97,114,100,115,58,32,55),sip_base()+192,48,13,10,67,111,110,116,101),sip_base()+200,110,116,45,76,101,110,103,116),sip_base()+208,104,58,32,48,13,10,13,10);
fn __l_31(a:ints) -> ints =
  rec(a, 3, (r(a, 4096) == 0 && r(a, 4098) == 3) ? 1 : 0);
fn chk_03(s:ints) -> ints =
  __l_31(parse_sip(load_03(s), 216));

fn load_04(s:ints) -> ints =
  w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(s,sip_base()+0,66,89,69,32,115,105,112,58),sip_base()+8,98,111,98,64,101,120,97,109),sip_base()+16,112,108,101,46,99,111,109,32),sip_base()+24,83,73,80,47,50,46,48,13),sip_base()+32,10,86,105,97,58,32,83,73),sip_base()+40,80,47,50,46,48,47,85,68),sip_base()+48,80,32,112,99,46,101,120,97),sip_base()+56,109,112,108,101,46,99,111,109),sip_base()+64,58,53,48,54,48,13,10,70),sip_base()+72,114,111,109,58,32,60,115,105),sip_base()+80,112,58,97,108,105,99,101,64),sip_base()+88,101,120,97,109,112,108,101,46),sip_base()+96,99,111,109,62,59,116,97,103),sip_base()+104,61,49,13,10,84,111,58,32),sip_base()+112,60,115,105,112,58,98,111,98),sip_base()+120,64,101,120,97,109,112,108,101),sip_base()+128,46,99,111,109,62,13,10,67),sip_base()+136,97,108,108,45,73,68,58,32),sip_base()+144,97,98,99,49,50,51,64,101),sip_base()+152,120,97,109,112,108,101,46,99),sip_base()+160,111,109,13,10,67,83,101,113),sip_base()+168,58,32,49,32,66,89,69,13),sip_base()+176,10,77,97,120,45,70,111,114),sip_base()+184,119,97,114,100,115,58,32,55),sip_base()+192,48,13,10,67,111,110,116,101),sip_base()+200,110,116,45,76,101,110,103,116),sip_base()+208,104,58,32,48,13,10,13,10);
fn __l_32(a:ints) -> ints =
  rec(a, 4, (r(a, 4096) == 0 && r(a, 4098) == 4) ? 1 : 0);
fn chk_04(s:ints) -> ints =
  __l_32(parse_sip(load_04(s), 216));

fn load_05(s:ints) -> ints =
  w(w(w4(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(s,sip_base()+0,67,65,78,67,69,76,32,115),sip_base()+8,105,112,58,98,111,98,64,101),sip_base()+16,120,97,109,112,108,101,46,99),sip_base()+24,111,109,32,83,73,80,47,50),sip_base()+32,46,48,13,10,86,105,97,58),sip_base()+40,32,83,73,80,47,50,46,48),sip_base()+48,47,85,68,80,32,112,99,46),sip_base()+56,101,120,97,109,112,108,101,46),sip_base()+64,99,111,109,58,53,48,54,48),sip_base()+72,13,10,70,114,111,109,58,32),sip_base()+80,60,115,105,112,58,97,108,105),sip_base()+88,99,101,64,101,120,97,109,112),sip_base()+96,108,101,46,99,111,109,62,59),sip_base()+104,116,97,103,61,49,13,10,84),sip_base()+112,111,58,32,60,115,105,112,58),sip_base()+120,98,111,98,64,101,120,97,109),sip_base()+128,112,108,101,46,99,111,109,62),sip_base()+136,13,10,67,97,108,108,45,73),sip_base()+144,68,58,32,97,98,99,49,50),sip_base()+152,51,64,101,120,97,109,112,108),sip_base()+160,101,46,99,111,109,13,10,67),sip_base()+168,83,101,113,58,32,49,32,67),sip_base()+176,65,78,67,69,76,13,10,77),sip_base()+184,97,120,45,70,111,114,119,97),sip_base()+192,114,100,115,58,32,55,48,13),sip_base()+200,10,67,111,110,116,101,110,116),sip_base()+208,45,76,101,110,103,116,104,58),sip_base()+216,32,48,13,10),sip_base()+220,13),sip_base()+221,10);
fn __l_33(a:ints) -> ints =
  rec(a, 5, (r(a, 4096) == 0 && r(a, 4098) == 5) ? 1 : 0);
fn chk_05(s:ints) -> ints =
  __l_33(parse_sip(load_05(s), 222));

fn load_06(s:ints) -> ints =
  w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(s,sip_base()+0,79,80,84,73,79,78,83,32),sip_base()+8,115,105,112,58,98,111,98,64),sip_base()+16,101,120,97,109,112,108,101,46),sip_base()+24,99,111,109,32,83,73,80,47),sip_base()+32,50,46,48,13,10,86,105,97),sip_base()+40,58,32,83,73,80,47,50,46),sip_base()+48,48,47,85,68,80,32,112,99),sip_base()+56,46,101,120,97,109,112,108,101),sip_base()+64,46,99,111,109,58,53,48,54),sip_base()+72,48,13,10,70,114,111,109,58),sip_base()+80,32,60,115,105,112,58,97,108),sip_base()+88,105,99,101,64,101,120,97,109),sip_base()+96,112,108,101,46,99,111,109,62),sip_base()+104,59,116,97,103,61,49,13,10),sip_base()+112,84,111,58,32,60,115,105,112),sip_base()+120,58,98,111,98,64,101,120,97),sip_base()+128,109,112,108,101,46,99,111,109),sip_base()+136,62,13,10,67,97,108,108,45),sip_base()+144,73,68,58,32,97,98,99,49),sip_base()+152,50,51,64,101,120,97,109,112),sip_base()+160,108,101,46,99,111,109,13,10),sip_base()+168,67,83,101,113,58,32,49,32),sip_base()+176,79,80,84,73,79,78,83,13),sip_base()+184,10,77,97,120,45,70,111,114),sip_base()+192,119,97,114,100,115,58,32,55),sip_base()+200,48,13,10,67,111,110,116,101),sip_base()+208,110,116,45,76,101,110,103,116),sip_base()+216,104,58,32,48,13,10,13,10);
fn __l_34(a:ints) -> ints =
  rec(a, 6, (r(a, 4096) == 0 && r(a, 4098) == 6) ? 1 : 0);
fn chk_06(s:ints) -> ints =
  __l_34(parse_sip(load_06(s), 224));

fn load_07(s:ints) -> ints =
  w(w(w4(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(s,sip_base()+0,83,73,80,47,50,46,48,32),sip_base()+8,50,48,48,32,79,75,13,10),sip_base()+16,86,105,97,58,32,83,73,80),sip_base()+24,47,50,46,48,47,85,68,80),sip_base()+32,32,112,99,46,101,120,97,109),sip_base()+40,112,108,101,46,99,111,109,58),sip_base()+48,53,48,54,48,13,10,70,114),sip_base()+56,111,109,58,32,60,115,105,112),sip_base()+64,58,97,108,105,99,101,64,101),sip_base()+72,120,97,109,112,108,101,46,99),sip_base()+80,111,109,62,59,116,97,103,61),sip_base()+88,49,13,10,84,111,58,32,60),sip_base()+96,115,105,112,58,98,111,98,64),sip_base()+104,101,120,97,109,112,108,101,46),sip_base()+112,99,111,109,62,59,116,97,103),sip_base()+120,61,50,13,10,67,97,108,108),sip_base()+128,45,73,68,58,32,97,98,99),sip_base()+136,49,50,51,64,101,120,97,109),sip_base()+144,112,108,101,46,99,111,109,13),sip_base()+152,10,67,83,101,113,58,32,49),sip_base()+160,32,73,78,86,73,84,69,13),sip_base()+168,10,67,111,110,116,101,110,116),sip_base()+176,45,76,101,110,103,116,104,58),sip_base()+184,32,48,13,10),sip_base()+188,13),sip_base()+189,10);
fn __l_35(a:ints) -> ints =
  rec(a, 7, (r(a, 4096) == 0 && r(a, 4097) == 2 && r(a, 4099) == 200) ? 1 : 0);
fn chk_07(s:ints) -> ints =
  __l_35(parse_sip(load_07(s), 190));

fn load_08(s:ints) -> ints =
  w(w(w(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(s,sip_base()+0,83,73,80,47,50,46,48,32),sip_base()+8,49,56,48,32,82,105,110,103),sip_base()+16,105,110,103,13,10,86,105,97),sip_base()+24,58,32,83,73,80,47,50,46),sip_base()+32,48,47,85,68,80,32,112,99),sip_base()+40,46,101,120,97,109,112,108,101),sip_base()+48,46,99,111,109,58,53,48,54),sip_base()+56,48,13,10,70,114,111,109,58),sip_base()+64,32,60,115,105,112,58,97,108),sip_base()+72,105,99,101,64,101,120,97,109),sip_base()+80,112,108,101,46,99,111,109,62),sip_base()+88,59,116,97,103,61,49,13,10),sip_base()+96,84,111,58,32,60,115,105,112),sip_base()+104,58,98,111,98,64,101,120,97),sip_base()+112,109,112,108,101,46,99,111,109),sip_base()+120,62,59,116,97,103,61,50,13),sip_base()+128,10,67,97,108,108,45,73,68),sip_base()+136,58,32,97,98,99,49,50,51),sip_base()+144,64,101,120,97,109,112,108,101),sip_base()+152,46,99,111,109,13,10,67,83),sip_base()+160,101,113,58,32,49,32,73,78),sip_base()+168,86,73,84,69,13,10,67,111),sip_base()+176,110,116,101,110,116,45,76,101),sip_base()+184,110,103,116,104,58,32,48,13),sip_base()+192,10),sip_base()+193,13),sip_base()+194,10);
fn __l_36(a:ints) -> ints =
  rec(a, 8, (r(a, 4096) == 0 && r(a, 4099) == 180) ? 1 : 0);
fn chk_08(s:ints) -> ints =
  __l_36(parse_sip(load_08(s), 195));

fn load_09(s:ints) -> ints =
  w(w4(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(s,sip_base()+0,83,73,80,47,50,46,48,32),sip_base()+8,52,56,54,32,66,117,115,121),sip_base()+16,32,72,101,114,101,13,10,86),sip_base()+24,105,97,58,32,83,73,80,47),sip_base()+32,50,46,48,47,85,68,80,32),sip_base()+40,112,99,46,101,120,97,109,112),sip_base()+48,108,101,46,99,111,109,58,53),sip_base()+56,48,54,48,13,10,70,114,111),sip_base()+64,109,58,32,60,115,105,112,58),sip_base()+72,97,108,105,99,101,64,101,120),sip_base()+80,97,109,112,108,101,46,99,111),sip_base()+88,109,62,59,116,97,103,61,49),sip_base()+96,13,10,84,111,58,32,60,115),sip_base()+104,105,112,58,98,111,98,64,101),sip_base()+112,120,97,109,112,108,101,46,99),sip_base()+120,111,109,62,59,116,97,103,61),sip_base()+128,50,13,10,67,97,108,108,45),sip_base()+136,73,68,58,32,97,98,99,49),sip_base()+144,50,51,64,101,120,97,109,112),sip_base()+152,108,101,46,99,111,109,13,10),sip_base()+160,67,83,101,113,58,32,49,32),sip_base()+168,73,78,86,73,84,69,13,10),sip_base()+176,67,111,110,116,101,110,116,45),sip_base()+184,76,101,110,103,116,104,58,32),sip_base()+192,48,13,10,13),sip_base()+196,10);
fn __l_37(a:ints) -> ints =
  rec(a, 9, (r(a, 4096) == 0 && r(a, 4099) == 486) ? 1 : 0);
fn chk_09(s:ints) -> ints =
  __l_37(parse_sip(load_09(s), 197));

fn load_10(s:ints) -> ints =
  w(w(w4(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(s,sip_base()+0,73,78,86,73,84,69,32,115),sip_base()+8,105,112,58,98,111,98,64,101),sip_base()+16,120,97,109,112,108,101,46,99),sip_base()+24,111,109,32,83,73,80,47,50),sip_base()+32,46,48,13,10,118,105,97,58),sip_base()+40,32,83,73,80,47,50,46,48),sip_base()+48,47,85,68,80,32,97,13,10),sip_base()+56,102,114,111,109,58,32,97,13),sip_base()+64,10,116,111,58,32,98,13,10),sip_base()+72,99,97,108,108,45,105,100,58),sip_base()+80,32,99,49,13,10,99,115,101),sip_base()+88,113,58,32,52,50,32,73,78),sip_base()+96,86,73,84,69,13,10,109,97),sip_base()+104,120,45,102,111,114,119,97,114),sip_base()+112,100,115,58,32,50,53,53,13),sip_base()+120,10,99,111,110,116,101,110,116),sip_base()+128,45,108,101,110,103,116,104,58),sip_base()+136,32,48,13,10),sip_base()+140,13),sip_base()+141,10);
fn __l_38(a:ints) -> ints =
  rec(a, 10, (r(a, 4096) == 0 && r(a, 4100) == 255 && r(a, 4101) == 42) ? 1 : 0);
fn chk_10(s:ints) -> ints =
  __l_38(parse_sip(load_10(s), 142));

fn load_11(s:ints) -> ints =
  w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(s,sip_base()+0,70,79,79,32,115,105,112,58),sip_base()+8,98,111,98,64,101,120,97,109),sip_base()+16,112,108,101,46,99,111,109,32),sip_base()+24,83,73,80,47,50,46,48,13),sip_base()+32,10,86,105,97,58,32,83,73),sip_base()+40,80,47,50,46,48,47,85,68),sip_base()+48,80,32,112,99,46,101,120,97),sip_base()+56,109,112,108,101,46,99,111,109),sip_base()+64,58,53,48,54,48,13,10,70),sip_base()+72,114,111,109,58,32,60,115,105),sip_base()+80,112,58,97,108,105,99,101,64),sip_base()+88,101,120,97,109,112,108,101,46),sip_base()+96,99,111,109,62,59,116,97,103),sip_base()+104,61,49,13,10,84,111,58,32),sip_base()+112,60,115,105,112,58,98,111,98),sip_base()+120,64,101,120,97,109,112,108,101),sip_base()+128,46,99,111,109,62,13,10,67),sip_base()+136,97,108,108,45,73,68,58,32),sip_base()+144,97,98,99,49,50,51,64,101),sip_base()+152,120,97,109,112,108,101,46,99),sip_base()+160,111,109,13,10,67,83,101,113),sip_base()+168,58,32,49,32,70,79,79,13),sip_base()+176,10,77,97,120,45,70,111,114),sip_base()+184,119,97,114,100,115,58,32,55),sip_base()+192,48,13,10,67,111,110,116,101),sip_base()+200,110,116,45,76,101,110,103,116),sip_base()+208,104,58,32,48,13,10,13,10);
fn __l_39(a:ints) -> ints =
  rec(a, 11, (r(a, 4096) == 1) ? 1 : 0);
fn chk_11(s:ints) -> ints =
  __l_39(parse_sip(load_11(s), 216));

fn load_12(s:ints) -> ints =
  w(w(w4(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(s,sip_base()+0,73,78,86,73,84,69,32,115),sip_base()+8,105,112,58,98,111,98,64,101),sip_base()+16,120,97,109,112,108,101,46,99),sip_base()+24,111,109,32,83,73,80,47,49),sip_base()+32,46,48,13,10,86,105,97,58),sip_base()+40,32,83,73,80,47,50,46,48),sip_base()+48,47,85,68,80,32,112,99,46),sip_base()+56,101,120,97,109,112,108,101,46),sip_base()+64,99,111,109,58,53,48,54,48),sip_base()+72,13,10,70,114,111,109,58,32),sip_base()+80,60,115,105,112,58,97,108,105),sip_base()+88,99,101,64,101,120,97,109,112),sip_base()+96,108,101,46,99,111,109,62,59),sip_base()+104,116,97,103,61,49,13,10,84),sip_base()+112,111,58,32,60,115,105,112,58),sip_base()+120,98,111,98,64,101,120,97,109),sip_base()+128,112,108,101,46,99,111,109,62),sip_base()+136,13,10,67,97,108,108,45,73),sip_base()+144,68,58,32,97,98,99,49,50),sip_base()+152,51,64,101,120,97,109,112,108),sip_base()+160,101,46,99,111,109,13,10,67),sip_base()+168,83,101,113,58,32,49,32,73),sip_base()+176,78,86,73,84,69,13,10,77),sip_base()+184,97,120,45,70,111,114,119,97),sip_base()+192,114,100,115,58,32,55,48,13),sip_base()+200,10,67,111,110,116,101,110,116),sip_base()+208,45,76,101,110,103,116,104,58),sip_base()+216,32,48,13,10),sip_base()+220,13),sip_base()+221,10);
fn __l_40(a:ints) -> ints =
  rec(a, 12, (r(a, 4096) == 1) ? 1 : 0);
fn chk_12(s:ints) -> ints =
  __l_40(parse_sip(load_12(s), 222));

fn load_13(s:ints) -> ints =
  w(w(w(w4(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(s,sip_base()+0,83,73,80,47,50,46,48,32),sip_base()+8,55,48,48,32,66,97,100,13),sip_base()+16,10,86,105,97,58,32,83,73),sip_base()+24,80,47,50,46,48,47,85,68),sip_base()+32,80,32,112,99,46,101,120,97),sip_base()+40,109,112,108,101,46,99,111,109),sip_base()+48,58,53,48,54,48,13,10,70),sip_base()+56,114,111,109,58,32,60,115,105),sip_base()+64,112,58,97,108,105,99,101,64),sip_base()+72,101,120,97,109,112,108,101,46),sip_base()+80,99,111,109,62,59,116,97,103),sip_base()+88,61,49,13,10,84,111,58,32),sip_base()+96,60,115,105,112,58,98,111,98),sip_base()+104,64,101,120,97,109,112,108,101),sip_base()+112,46,99,111,109,62,59,116,97),sip_base()+120,103,61,50,13,10,67,97,108),sip_base()+128,108,45,73,68,58,32,97,98),sip_base()+136,99,49,50,51,64,101,120,97),sip_base()+144,109,112,108,101,46,99,111,109),sip_base()+152,13,10,67,83,101,113,58,32),sip_base()+160,49,32,73,78,86,73,84,69),sip_base()+168,13,10,67,111,110,116,101,110),sip_base()+176,116,45,76,101,110,103,116,104),sip_base()+184,58,32,48,13),sip_base()+188,10),sip_base()+189,13),sip_base()+190,10);
fn __l_41(a:ints) -> ints =
  rec(a, 13, (r(a, 4096) == 2) ? 1 : 0);
fn chk_13(s:ints) -> ints =
  __l_41(parse_sip(load_13(s), 191));

fn load_14(s:ints) -> ints =
  w4(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(s,sip_base()+0,73,78,86,73,84,69,32,115),sip_base()+8,105,112,58,98,111,98,64,101),sip_base()+16,120,97,109,112,108,101,46,99),sip_base()+24,111,109,32,83,73,80,47,50),sip_base()+32,46,48,13,10,86,105,97,58),sip_base()+40,32,83,73,80,47,50,46,48),sip_base()+48,47,85,68,80,32,97,13,10),sip_base()+56,70,114,111,109,58,32,97,13),sip_base()+64,10,84,111,58,32,98,13,10),sip_base()+72,67,83,101,113,58,32,49,32),sip_base()+80,73,78,86,73,84,69,13,10),sip_base()+88,77,97,120,45,70,111,114,119),sip_base()+96,97,114,100,115,58,32,55,48),sip_base()+104,13,10,13,10);
fn __l_42(a:ints) -> ints =
  rec(a, 14, (r(a, 4096) == 5) ? 1 : 0);
fn chk_14(s:ints) -> ints =
  __l_42(parse_sip(load_14(s), 108));

fn load_15(s:ints) -> ints =
  w(w(w(w4(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(s,sip_base()+0,73,78,86,73,84,69,32,115),sip_base()+8,105,112,58,98,111,98,64,101),sip_base()+16,120,97,109,112,108,101,46,99),sip_base()+24,111,109,32,83,73,80,47,50),sip_base()+32,46,48,13,10,86,105,97,58),sip_base()+40,32,83,73,80,47,50,46,48),sip_base()+48,47,85,68,80,32,97,13,10),sip_base()+56,70,114,111,109,58,32,97,13),sip_base()+64,10,84,111,58,32,98,13,10),sip_base()+72,67,97,108,108,45,73,68,58),sip_base()+80,32,99,49,13,10,67,83,101),sip_base()+88,113,58,32,49,32,73,78,86),sip_base()+96,73,84,69,13),sip_base()+100,10),sip_base()+101,13),sip_base()+102,10);
fn __l_43(a:ints) -> ints =
  rec(a, 15, (r(a, 4096) == 5) ? 1 : 0);
fn chk_15(s:ints) -> ints =
  __l_43(parse_sip(load_15(s), 103));

fn load_16(s:ints) -> ints =
  w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(s,sip_base()+0,73,78,86,73,84,69,32,115),sip_base()+8,105,112,58,98,111,98,64,101),sip_base()+16,120,97,109,112,108,101,46,99),sip_base()+24,111,109,32,83,73,80,47,50),sip_base()+32,46,48,13,10,86,105,97,58),sip_base()+40,32,83,73,80,47,50,46,48),sip_base()+48,47,85,68,80,32,97,13,10),sip_base()+56,70,114,111,109,58,32,97,13),sip_base()+64,10,84,111,58,32,98,13,10),sip_base()+72,67,97,108,108,45,73,68,58),sip_base()+80,32,99,49,13,10,67,83,101),sip_base()+88,113,58,32,49,32,73,78,86),sip_base()+96,73,84,69,13,10,77,97,120),sip_base()+104,45,70,111,114,119,97,114,100),sip_base()+112,115,58,32,48,13,10,13,10);
fn __l_44(a:ints) -> ints =
  rec(a, 16, (r(a, 4096) == 8) ? 1 : 0);
fn chk_16(s:ints) -> ints =
  __l_44(parse_sip(load_16(s), 120));

fn load_17(s:ints) -> ints =
  w(w(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(s,sip_base()+0,73,78,86,73,84,69,32,115),sip_base()+8,105,112,58,98,111,98,64,101),sip_base()+16,120,97,109,112,108,101,46,99),sip_base()+24,111,109,32,83,73,80,47,50),sip_base()+32,46,48,13,10,86,105,97,58),sip_base()+40,32,83,73,80,47,50,46,48),sip_base()+48,47,85,68,80,32,97,13,10),sip_base()+56,70,114,111,109,58,32,97,13),sip_base()+64,10,84,111,58,32,98,13,10),sip_base()+72,67,97,108,108,45,73,68,58),sip_base()+80,32,99,49,13,10,67,83,101),sip_base()+88,113,58,32,49,32,73,78,86),sip_base()+96,73,84,69,13,10,77,97,120),sip_base()+104,45,70,111,114,119,97,114,100),sip_base()+112,115,58,32,50,53,54,13,10),sip_base()+120,13),sip_base()+121,10);
fn __l_45(a:ints) -> ints =
  rec(a, 17, (r(a, 4096) == 7) ? 1 : 0);
fn chk_17(s:ints) -> ints =
  __l_45(parse_sip(load_17(s), 122));

fn load_18(s:ints) -> ints =
  w(w(w4(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(s,sip_base()+0,73,78,86,73,84,69,32,115),sip_base()+8,105,112,58,98,111,98,64,101),sip_base()+16,120,97,109,112,108,101,46,99),sip_base()+24,111,109,32,83,73,80,47,50),sip_base()+32,46,48,13,10,86,105,97,58),sip_base()+40,32,83,73,80,47,50,46,48),sip_base()+48,47,85,68,80,32,97,13,10),sip_base()+56,70,114,111,109,58,32,97,13),sip_base()+64,10,84,111,58,32,98,13,10),sip_base()+72,67,97,108,108,45,73,68,58),sip_base()+80,32,99,49,13,10,67,83,101),sip_base()+88,113,58,32,49,32,65,67,75),sip_base()+96,13,10,77,97,120,45,70,111),sip_base()+104,114,119,97,114,100,115,58,32),sip_base()+112,55,48,13,10),sip_base()+116,13),sip_base()+117,10);
fn __l_46(a:ints) -> ints =
  rec(a, 18, (r(a, 4096) == 9) ? 1 : 0);
fn chk_18(s:ints) -> ints =
  __l_46(parse_sip(load_18(s), 118));

fn load_19(s:ints) -> ints =
  w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(s,sip_base()+0,73,78,86,73,84,69,32,115),sip_base()+8,105,112,58,98,111,98,64,101),sip_base()+16,120,97,109,112,108,101,46,99),sip_base()+24,111,109,32,83,73,80,47,50),sip_base()+32,46,48,13,10,86,105,97,58),sip_base()+40,32,83,73,80,47,50,46,48),sip_base()+48,47,85,68,80,32,97,13,10),sip_base()+56,70,114,111,109,58,32,97,13),sip_base()+64,10,84,111,58,32,98,13,10),sip_base()+72,67,97,108,108,45,73,68,58),sip_base()+80,32,99,49,13,10,67,83,101),sip_base()+88,113,58,32,49,32,73,78,86),sip_base()+96,73,84,69,13,10,77,97,120),sip_base()+104,45,70,111,114,119,97,114,100),sip_base()+112,115,58,32,55,48,13,10,67),sip_base()+120,111,110,116,101,110,116,45,76),sip_base()+128,101,110,103,116,104,58,32,49),sip_base()+136,48,13,10,13,10,97,98,99);
fn __l_47(a:ints) -> ints =
  rec(a, 19, (r(a, 4096) == 10) ? 1 : 0);
fn chk_19(s:ints) -> ints =
  __l_47(parse_sip(load_19(s), 144));

fn load_20(s:ints) -> ints =
  w(w(w4(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(s,sip_base()+0,73,78,86,73,84,69,32,115),sip_base()+8,105,112,58,98,111,98,64,101),sip_base()+16,120,97,109,112,108,101,46,99),sip_base()+24,111,109,32,83,73,80,47,50),sip_base()+32,46,48,13,10,86,105,97,58),sip_base()+40,32,83,73,80,47,50,46,48),sip_base()+48,47,85,68,80,32,97,13,10),sip_base()+56,70,114,111,109,58,32,97,13),sip_base()+64,10,84,111,58,32,98,13,10),sip_base()+72,67,97,108,108,45,73,68,58),sip_base()+80,32,99,49,13,10,67,97,108),sip_base()+88,108,45,73,68,58,32,99,50),sip_base()+96,13,10,67,83,101,113,58,32),sip_base()+104,49,32,73,78,86,73,84,69),sip_base()+112,13,10,77,97,120,45,70,111),sip_base()+120,114,119,97,114,100,115,58,32),sip_base()+128,55,48,13,10),sip_base()+132,13),sip_base()+133,10);
fn __l_48(a:ints) -> ints =
  rec(a, 20, (r(a, 4096) == 6) ? 1 : 0);
fn chk_20(s:ints) -> ints =
  __l_48(parse_sip(load_20(s), 134));

fn load_21(s:ints) -> ints =
  w(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(s,sip_base()+0,73,78,86,73,84,69,32,115),sip_base()+8,105,112,58,98,111,98,64,101),sip_base()+16,120,97,109,112,108,101,46,99),sip_base()+24,111,109,32,83,73,80,47,50),sip_base()+32,46,48,13,10,86,105,97,58),sip_base()+40,32,83,73,80,47,50,46,48),sip_base()+48,47,85,68,80,32,97,13,10),sip_base()+56,70,114,111,109,58,32,97,13),sip_base()+64,10,84,111,58,32,98,13,10),sip_base()+72,67,97,108,108,45,73,68,58),sip_base()+80,32,99,49,13,10,67,83,101),sip_base()+88,113,58,32,49,32,73,78,86),sip_base()+96,73,84,69,13,10,67,83,101),sip_base()+104,113,58,32,50,32,73,78,86),sip_base()+112,73,84,69,13,10,77,97,120),sip_base()+120,45,70,111,114,119,97,114,100),sip_base()+128,115,58,32,55,48,13,10,13),sip_base()+136,10);
fn __l_49(a:ints) -> ints =
  rec(a, 21, (r(a, 4096) == 6) ? 1 : 0);
fn chk_21(s:ints) -> ints =
  __l_49(parse_sip(load_21(s), 137));

fn load_22(s:ints) -> ints =
  w4(w8(w8(w8(w8(w8(s,sip_base()+0,73,78,86,73,84,69,32,115),sip_base()+8,105,112,58,98,64,120,32,83),sip_base()+16,73,80,47,50,46,48,13,10),sip_base()+24,86,105,97,58,32,97,10,88),sip_base()+32,45,69,118,105,108,58,32,49),sip_base()+40,13,10,13,10);
fn __l_50(a:ints) -> ints =
  rec(a, 22, (r(a, 4096) == 4) ? 1 : 0);
fn chk_22(s:ints) -> ints =
  __l_50(parse_sip(load_22(s), 44));

fn load_23(s:ints) -> ints =
  w(w(w(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(s,sdp_base()+0,118,61,48,13,10,111,61,45),sdp_base()+8,32,49,32,49,32,73,78,32),sdp_base()+16,73,80,52,32,49,50,55,46),sdp_base()+24,48,46,48,46,49,13,10,115),sdp_base()+32,61,99,97,108,108,13,10,99),sdp_base()+40,61,73,78,32,73,80,52,32),sdp_base()+48,49,50,55,46,48,46,48,46),sdp_base()+56,49,13,10,116,61,48,32,48),sdp_base()+64,13,10,109,61,97,117,100,105),sdp_base()+72,111,32,52,57,49,55,48,32),sdp_base()+80,82,84,80,47,65,86,80,32),sdp_base()+88,48),sdp_base()+89,13),sdp_base()+90,10);
fn __l_51(a:ints) -> ints =
  rec(a, 23, (r(a, 4096) == 0 && r(a, 4119) == 1 && r(a, 4123) == 49170 && r(a, 4124) == 1) ? 1 : 0);
fn chk_23(s:ints) -> ints =
  __l_51(parse_sdp(load_23(s), 91));

fn load_24(s:ints) -> ints =
  w(w4(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(s,sdp_base()+0,118,61,48,13,10,111,61,45),sdp_base()+8,32,49,32,49,32,73,78,32),sdp_base()+16,73,80,52,32,49,50,55,46),sdp_base()+24,48,46,48,46,49,13,10,115),sdp_base()+32,61,119,101,98,114,116,99,13),sdp_base()+40,10,99,61,73,78,32,73,80),sdp_base()+48,52,32,49,50,55,46,48,46),sdp_base()+56,48,46,49,13,10,116,61,48),sdp_base()+64,32,48,13,10,109,61,97,117),sdp_base()+72,100,105,111,32,57,32,82,84),sdp_base()+80,80,47,83,65,86,80,70,32),sdp_base()+88,49,49,49,13,10,97,61,114),sdp_base()+96,116,112,109,97,112,58,49,49),sdp_base()+104,49,32,111,112,117,115,47,52),sdp_base()+112,56,48,48,48,13,10,97,61),sdp_base()+120,102,109,116,112,58,49,49,49),sdp_base()+128,32,109,105,110,112,116,105,109),sdp_base()+136,101,61,49,48,13,10,97,61),sdp_base()+144,102,105,110,103,101,114,112,114),sdp_base()+152,105,110,116,58,115,104,97,45),sdp_base()+160,50,53,54,32,65,66,58,65),sdp_base()+168,66,58,65,66,58,65,66,58),sdp_base()+176,65,66,58,65,66,58,65,66),sdp_base()+184,58,65,66,58,65,66,58,65),sdp_base()+192,66,58,65,66,58,65,66,58),sdp_base()+200,65,66,58,65,66,58,65,66),sdp_base()+208,58,65,66,58,65,66,58,65),sdp_base()+216,66,58,65,66,58,65,66,58),sdp_base()+224,65,66,58,65,66,58,65,66),sdp_base()+232,58,65,66,58,65,66,58,65),sdp_base()+240,66,58,65,66,58,65,66,58),sdp_base()+248,65,66,58,65,66,58,65,66),sdp_base()+256,58,67,68,13),sdp_base()+260,10);
fn __l_52(a:ints) -> ints =
  rec(a, 24, (r(a, 4096) == 0 && r(a, 4124) == 2 && r(a, 4125) == 1 && r(a, 4126) == 1 && r(a, 4127) == 1) ? 1 : 0);
fn chk_24(s:ints) -> ints =
  __l_52(parse_sdp(load_24(s), 261));

fn load_25(s:ints) -> ints =
  w(w4(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(s,sdp_base()+0,118,61,48,13,10,111,61,45),sdp_base()+8,32,49,32,49,32,73,78,32),sdp_base()+16,73,80,52,32,49,50,55,46),sdp_base()+24,48,46,48,46,49,13,10,115),sdp_base()+32,61,99,97,108,108,13,10,99),sdp_base()+40,61,73,78,32,73,80,52,32),sdp_base()+48,49,50,55,46,48,46,48,46),sdp_base()+56,49,13,10,116,61,48,32,48),sdp_base()+64,13,10,109,61,97,117,100,105),sdp_base()+72,111,32,52,57,49,55,48,32),sdp_base()+80,82,84,80,47,65,86,80,32),sdp_base()+88,48,13,10,109,61,118,105,100),sdp_base()+96,101,111,32,53,49,51,55,50),sdp_base()+104,32,82,84,80,47,65,86,80),sdp_base()+112,32,57,54,13),sdp_base()+116,10);
fn __l_53(a:ints) -> ints =
  rec(a, 25, (r(a, 4096) == 0 && r(a, 4119) == 2 && r(a, 4123) == 51372) ? 1 : 0);
fn chk_25(s:ints) -> ints =
  __l_53(parse_sdp(load_25(s), 117));

fn load_26(s:ints) -> ints =
  w(w(w4(w8(w8(w8(w8(w8(w8(w8(w8(w8(s,sdp_base()+0,118,61,48,10,111,61,45,32),sdp_base()+8,49,32,49,32,73,78,32,73),sdp_base()+16,80,52,32,49,50,55,46,48),sdp_base()+24,46,48,46,49,10,115,61,122),sdp_base()+32,10,99,61,73,78,32,73,80),sdp_base()+40,52,32,49,50,55,46,48,46),sdp_base()+48,48,46,49,10,116,61,48,32),sdp_base()+56,48,10,109,61,97,117,100,105),sdp_base()+64,111,32,48,32,82,84,80,47),sdp_base()+72,65,86,80,32),sdp_base()+76,48),sdp_base()+77,10);
fn __l_54(a:ints) -> ints =
  rec(a, 26, (r(a, 4096) == 0 && r(a, 4123) == 0) ? 1 : 0);
fn chk_26(s:ints) -> ints =
  __l_54(parse_sdp(load_26(s), 78));

fn load_27(s:ints) -> ints =
  w(w4(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(s,sdp_base()+0,118,61,48,10,111,61,45,32),sdp_base()+8,49,32,49,32,73,78,32,73),sdp_base()+16,80,52,32,49,50,55,46,48),sdp_base()+24,46,48,46,49,10,115,61,109),sdp_base()+32,10,99,61,73,78,32,73,80),sdp_base()+40,52,32,49,50,55,46,48,46),sdp_base()+48,48,46,49,10,116,61,48,32),sdp_base()+56,48,10,109,61,118,105,100,101),sdp_base()+64,111,32,54,53,53,51,53,32),sdp_base()+72,82,84,80,47,83,65,86,80),sdp_base()+80,70,32,57,54),sdp_base()+84,10);
fn __l_55(a:ints) -> ints =
  rec(a, 27, (r(a, 4096) == 0 && r(a, 4123) == 65535 && r(a, 4124) == 2) ? 1 : 0);
fn chk_27(s:ints) -> ints =
  __l_55(parse_sdp(load_27(s), 85));

fn load_28(s:ints) -> ints =
  w(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(s,sdp_base()+0,118,61,48,10,111,61,45,32),sdp_base()+8,49,32,49,32,73,78,32,73),sdp_base()+16,80,52,32,49,50,55,46,48),sdp_base()+24,46,48,46,49,10,115,61,112),sdp_base()+32,109,10,116,61,48,32,48,10),sdp_base()+40,109,61,97,117,100,105,111,32),sdp_base()+48,52,48,48,48,32,82,84,80),sdp_base()+56,47,65,86,80,32,48,10,99),sdp_base()+64,61,73,78,32,73,80,52,32),sdp_base()+72,49,48,46,48,46,48,46,49),sdp_base()+80,10);
fn __l_56(a:ints) -> ints =
  rec(a, 28, (r(a, 4096) == 0 && r(a, 4117) == 0 && r(a, 4120) == 1) ? 1 : 0);
fn chk_28(s:ints) -> ints =
  __l_56(parse_sdp(load_28(s), 81));

fn load_29(s:ints) -> ints =
  w(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(s,sdp_base()+0,118,61,48,10,111,61,45,32),sdp_base()+8,49,32,49,32,73,78,32,73),sdp_base()+16,80,52,32,49,50,55,46,48),sdp_base()+24,46,48,46,49,10,115,61,102),sdp_base()+32,112,10,99,61,73,78,32,73),sdp_base()+40,80,52,32,49,50,55,46,48),sdp_base()+48,46,48,46,49,10,116,61,48),sdp_base()+56,32,48,10,109,61,97,117,100),sdp_base()+64,105,111,32,57,32,82,84,80),sdp_base()+72,47,83,65,86,80,70,32,49),sdp_base()+80,49,49,10,97,61,102,105,110),sdp_base()+88,103,101,114,112,114,105,110,116),sdp_base()+96,58,115,104,97,45,50,53,54),sdp_base()+104,32,97,98,58,97,98,58,97),sdp_base()+112,98,58,97,98,58,97,98,58),sdp_base()+120,97,98,58,97,98,58,97,98),sdp_base()+128,58,97,98,58,97,98,58,97),sdp_base()+136,98,58,97,98,58,97,98,58),sdp_base()+144,97,98,58,97,98,58,97,98),sdp_base()+152,58,97,98,58,97,98,58,97),sdp_base()+160,98,58,97,98,58,97,98,58),sdp_base()+168,97,98,58,97,98,58,97,98),sdp_base()+176,58,97,98,58,97,98,58,97),sdp_base()+184,98,58,97,98,58,97,98,58),sdp_base()+192,97,98,58,97,98,58,99,100),sdp_base()+200,10);
fn __l_57(a:ints) -> ints =
  rec(a, 29, (r(a, 4096) == 0 && r(a, 4125) == 1) ? 1 : 0);
fn chk_29(s:ints) -> ints =
  __l_57(parse_sdp(load_29(s), 201));

fn load_30_sip(s:ints) -> ints =
  w(w(w(w4(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(s,sip_base()+0,73,78,86,73,84,69,32,115),sip_base()+8,105,112,58,98,111,98,64,101),sip_base()+16,120,97,109,112,108,101,46,99),sip_base()+24,111,109,32,83,73,80,47,50),sip_base()+32,46,48,13,10,86,105,97,58),sip_base()+40,32,83,73,80,47,50,46,48),sip_base()+48,47,85,68,80,32,97,13,10),sip_base()+56,70,114,111,109,58,32,97,13),sip_base()+64,10,84,111,58,32,98,13,10),sip_base()+72,67,97,108,108,45,73,68,58),sip_base()+80,32,115,49,13,10,67,83,101),sip_base()+88,113,58,32,49,32,73,78,86),sip_base()+96,73,84,69,13,10,77,97,120),sip_base()+104,45,70,111,114,119,97,114,100),sip_base()+112,115,58,32,55,48,13,10,67),sip_base()+120,111,110,116,101,110,116,45,84),sip_base()+128,121,112,101,58,32,97,112,112),sip_base()+136,108,105,99,97,116,105,111,110),sip_base()+144,47,115,100,112,13,10,67,111),sip_base()+152,110,116,101,110,116,45,76,101),sip_base()+160,110,103,116,104,58,32,57,49),sip_base()+168,13,10,13,10,118,61,48,13),sip_base()+176,10,111,61,45,32,49,32,49),sip_base()+184,32,73,78,32,73,80,52,32),sip_base()+192,49,50,55,46,48,46,48,46),sip_base()+200,49,13,10,115,61,99,97,108),sip_base()+208,108,13,10,99,61,73,78,32),sip_base()+216,73,80,52,32,49,50,55,46),sip_base()+224,48,46,48,46,49,13,10,116),sip_base()+232,61,48,32,48,13,10,109,61),sip_base()+240,97,117,100,105,111,32,52,57),sip_base()+248,49,55,48,32,82,84,80,47),sip_base()+256,65,86,80,32),sip_base()+260,48),sip_base()+261,13),sip_base()+262,10);
fn load_30_sdp(s:ints) -> ints =
  w(w(w(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(s,sdp_base()+0,118,61,48,13,10,111,61,45),sdp_base()+8,32,49,32,49,32,73,78,32),sdp_base()+16,73,80,52,32,49,50,55,46),sdp_base()+24,48,46,48,46,49,13,10,115),sdp_base()+32,61,99,97,108,108,13,10,99),sdp_base()+40,61,73,78,32,73,80,52,32),sdp_base()+48,49,50,55,46,48,46,48,46),sdp_base()+56,49,13,10,116,61,48,32,48),sdp_base()+64,13,10,109,61,97,117,100,105),sdp_base()+72,111,32,52,57,49,55,48,32),sdp_base()+80,82,84,80,47,65,86,80,32),sdp_base()+88,48),sdp_base()+89,13),sdp_base()+90,10);
fn __l_58(a2:ints) -> ints =
  rec(a2, 30, (r(a2, 4096) == 0 && r(a2, 4119) == 1) ? 1 : 0);
fn __l_59(a:ints) -> ints =
  r(a, 4096) != 0 ?
  rec(a, 30, 0) :
  __l_58(parse_sdp(load_30_sdp(a), 91));
fn chk_30(s:ints) -> ints =
  __l_59(parse_sip(load_30_sip(s), 263));

fn load_31(s:ints) -> ints =
  w(w(w8(w8(w8(w8(w8(w8(w8(s,sdp_base()+0,111,61,45,32,49,32,49,32),sdp_base()+8,73,78,32,73,80,52,32,49),sdp_base()+16,50,55,46,48,46,48,46,49),sdp_base()+24,10,118,61,48,10,115,61,120),sdp_base()+32,10,99,61,73,78,32,73,80),sdp_base()+40,52,32,49,50,55,46,48,46),sdp_base()+48,48,46,49,10,116,61,48,32),sdp_base()+56,48),sdp_base()+57,10);
fn __l_60(a:ints) -> ints =
  rec(a, 31, (r(a, 4096) == 20) ? 1 : 0);
fn chk_31(s:ints) -> ints =
  __l_60(parse_sdp(load_31(s), 58));

fn load_32(s:ints) -> ints =
  w(w(w8(w8(w8(w8(w8(w8(w8(s,sdp_base()+0,118,61,49,10,111,61,45,32),sdp_base()+8,49,32,49,32,73,78,32,73),sdp_base()+16,80,52,32,49,50,55,46,48),sdp_base()+24,46,48,46,49,10,115,61,120),sdp_base()+32,10,99,61,73,78,32,73,80),sdp_base()+40,52,32,49,50,55,46,48,46),sdp_base()+48,48,46,49,10,116,61,48,32),sdp_base()+56,48),sdp_base()+57,10);
fn __l_61(a:ints) -> ints =
  rec(a, 32, (r(a, 4096) == 20) ? 1 : 0);
fn chk_32(s:ints) -> ints =
  __l_61(parse_sdp(load_32(s), 58));

fn load_33(s:ints) -> ints =
  w(w(w8(w8(w8(w8(w8(w8(w8(s,sdp_base()+0,118,61,48,10,111,61,45,32),sdp_base()+8,49,32,49,32,73,78,32,73),sdp_base()+16,80,52,32,49,50,55,46,48),sdp_base()+24,46,48,46,49,10,116,61,48),sdp_base()+32,32,48,10,115,61,120,10,99),sdp_base()+40,61,73,78,32,73,80,52,32),sdp_base()+48,49,50,55,46,48,46,48,46),sdp_base()+56,49),sdp_base()+57,10);
fn __l_62(a:ints) -> ints =
  rec(a, 33, (r(a, 4096) == 22) ? 1 : 0);
fn chk_33(s:ints) -> ints =
  __l_62(parse_sdp(load_33(s), 58));

fn load_34(s:ints) -> ints =
  w(w8(w8(w8(w8(s,sdp_base()+0,118,61,48,10,115,61,120,10),sdp_base()+8,99,61,73,78,32,73,80,52),sdp_base()+16,32,49,50,55,46,48,46,48),sdp_base()+24,46,49,10,116,61,48,32,48),sdp_base()+32,10);
fn __l_63(a:ints) -> ints =
  rec(a, 34, (r(a, 4096) == 23) ? 1 : 0);
fn chk_34(s:ints) -> ints =
  __l_63(parse_sdp(load_34(s), 33));

fn load_35(s:ints) -> ints =
  w4(w8(w8(w8(w8(w8(w8(s,sdp_base()+0,118,61,48,10,111,61,45,32),sdp_base()+8,49,32,49,32,73,78,32,73),sdp_base()+16,80,52,32,49,50,55,46,48),sdp_base()+24,46,48,46,49,10,115,61,120),sdp_base()+32,10,99,61,73,78,32,73,80),sdp_base()+40,52,32,49,50,55,46,48,46),sdp_base()+48,48,46,49,10);
fn __l_64(a:ints) -> ints =
  rec(a, 35, (r(a, 4096) == 23) ? 1 : 0);
fn chk_35(s:ints) -> ints =
  __l_64(parse_sdp(load_35(s), 52));

fn load_36(s:ints) -> ints =
  w(w(w4(w8(w8(w8(w8(w8(w8(w8(s,sdp_base()+0,118,61,48,10,111,61,45,32),sdp_base()+8,49,32,49,32,73,78,32,73),sdp_base()+16,80,52,32,49,50,55,46,48),sdp_base()+24,46,48,46,49,10,115,61,120),sdp_base()+32,10,116,61,48,32,48,10,109),sdp_base()+40,61,97,117,100,105,111,32,52),sdp_base()+48,48,48,48,32,82,84,80,47),sdp_base()+56,65,86,80,32),sdp_base()+60,48),sdp_base()+61,10);
fn __l_65(a:ints) -> ints =
  rec(a, 36, (r(a, 4096) == 23) ? 1 : 0);
fn chk_36(s:ints) -> ints =
  __l_65(parse_sdp(load_36(s), 62));

fn load_37(s:ints) -> ints =
  w(w(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(s,sdp_base()+0,118,61,48,10,111,61,45,32),sdp_base()+8,49,32,49,32,73,78,32,73),sdp_base()+16,80,52,32,49,50,55,46,48),sdp_base()+24,46,48,46,49,10,115,61,120),sdp_base()+32,10,99,61,73,78,32,73,80),sdp_base()+40,52,32,49,50,55,46,48,46),sdp_base()+48,48,46,49,10,116,61,48,32),sdp_base()+56,48,10,109,61,97,117,100,105),sdp_base()+64,111,32,54,53,53,51,54,32),sdp_base()+72,82,84,80,47,65,86,80,32),sdp_base()+80,48),sdp_base()+81,10);
fn __l_66(a:ints) -> ints =
  rec(a, 37, (r(a, 4096) == 24) ? 1 : 0);
fn chk_37(s:ints) -> ints =
  __l_66(parse_sdp(load_37(s), 82));

fn load_38(s:ints) -> ints =
  w(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(s,sdp_base()+0,118,61,48,10,111,61,45,32),sdp_base()+8,49,32,49,32,73,78,32,73),sdp_base()+16,80,52,32,49,50,55,46,48),sdp_base()+24,46,48,46,49,10,115,61,120),sdp_base()+32,10,99,61,73,78,32,73,80),sdp_base()+40,52,32,49,50,55,46,48,46),sdp_base()+48,48,46,49,10,116,61,48,32),sdp_base()+56,48,10,109,61,97,117,100,105),sdp_base()+64,111,32,52,48,48,48,32,82),sdp_base()+72,84,80,47,66,65,68,32,48),sdp_base()+80,10);
fn __l_67(a:ints) -> ints =
  rec(a, 38, (r(a, 4096) == 25) ? 1 : 0);
fn chk_38(s:ints) -> ints =
  __l_67(parse_sdp(load_38(s), 81));

fn load_39(s:ints) -> ints =
  w(w(w4(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(s,sdp_base()+0,118,61,48,10,111,61,45,32),sdp_base()+8,49,32,49,32,73,78,32,73),sdp_base()+16,80,52,32,49,50,55,46,48),sdp_base()+24,46,48,46,49,10,115,61,120),sdp_base()+32,10,99,61,73,78,32,73,80),sdp_base()+40,52,32,49,50,55,46,48,46),sdp_base()+48,48,46,49,10,116,61,48,32),sdp_base()+56,48,10,109,61,97,117,100,105),sdp_base()+64,111,32,57,32,82,84,80,47),sdp_base()+72,83,65,86,80,70,32,49,49),sdp_base()+80,49,10,97,61,102,105,110,103),sdp_base()+88,101,114,112,114,105,110,116,58),sdp_base()+96,115,104,97,45,50,53,54,32),sdp_base()+104,90,90,58,48),sdp_base()+108,48),sdp_base()+109,10);
fn __l_68(a:ints) -> ints =
  rec(a, 39, (r(a, 4096) == 26) ? 1 : 0);
fn chk_39(s:ints) -> ints =
  __l_68(parse_sdp(load_39(s), 110));

fn load_40(s:ints) -> ints =
  w(w(w4(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(s,sdp_base()+0,118,61,48,10,111,61,45,32),sdp_base()+8,49,32,49,32,73,78,32,73),sdp_base()+16,80,52,32,49,50,55,46,48),sdp_base()+24,46,48,46,49,10,115,61,120),sdp_base()+32,10,99,61,73,78,32,73,80),sdp_base()+40,52,32,49,50,55,46,48,46),sdp_base()+48,48,46,49,10,116,61,48,32),sdp_base()+56,48,10,109,61,97,117,100,105),sdp_base()+64,111,32,57,32,82,84,80,47),sdp_base()+72,65,86,80,32,48,10,97,61),sdp_base()+80,114,116,112,109,97,112,58,48),sdp_base()+88,32,80,67,77),sdp_base()+92,85),sdp_base()+93,10);
fn __l_69(a:ints) -> ints =
  rec(a, 40, (r(a, 4096) == 27) ? 1 : 0);
fn chk_40(s:ints) -> ints =
  __l_69(parse_sdp(load_40(s), 94));

fn sum_range_step(s:ints, i:int, base:int, dst:int) -> ints =
  w(s, dst, r(s, dst) + r(s, base + i));

fn run_g1(s:ints) -> ints =
  chk_10(chk_09(chk_08(chk_07(chk_06(chk_05(chk_04(chk_03(chk_02(chk_01(s))))))))));
fn run_g2(s:ints) -> ints =
  chk_22(chk_21(chk_20(chk_19(chk_18(chk_17(chk_16(chk_15(chk_14(chk_13(chk_12(chk_11(s))))))))))));
fn run_g3(s:ints) -> ints =
  chk_30(chk_29(chk_28(chk_27(chk_26(chk_25(chk_24(chk_23(s))))))));
fn run_g4(s:ints) -> ints =
  chk_40(chk_39(chk_38(chk_37(chk_36(chk_35(chk_34(chk_33(chk_32(chk_31(s))))))))));

fn __l_70(s3:ints) -> ints =
  let sip_ok = (r(s3, 4150) == 10 && r(s3, 4151) == 12) ?
  1 :
  0 in
  let sdp_ok = r(s3, 4152) == 18 ?
  1 :
  0 in
  let sec_ok = (r(s3, 4151) == 12) ?
  1 :
  0 in
  let overall = (r(s3, 7937) == 40 && r(s3, 7938) == 40 && sip_ok == 1 && sdp_ok == 1 && sec_ok == 1) ?
  1 :
  0 in
  w(w(w(w(w(s3, 7936, overall), 7940, sip_ok), 7941, sdp_ok), 7942, sec_ok), 7943, 1397313604);
fn finish(s:ints) -> ints =
  let s1 = iterate(sum_range_step, 10, w(s, 4150, 0), 7944, 4150) in
  let s2 = iterate(sum_range_step, 12, w(s1, 4151, 0), 7954, 4151) in
  __l_70(iterate(sum_range_step, 18, w(s2, 4152, 0), 7966, 4152));

fn main(s:ints) -> ints =
  finish(run_g4(run_g3(run_g2(run_g1(zero_range(s, 7936, 64))))));
