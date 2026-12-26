// Standalone Pure-GS Zero-Libc HAProxy PROXY Protocol v1/v2 & RFC 7239 Forwarded Guard
// Subsystem: selfhost-pure-gs/integrations/proxy-proto-pure-gs/proxy_proto_pure_gs_gate.{gs,elf}
// Compiler: gs_driver_p3.elf --det-compile <src> <out> --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
//
// Zero libc, deterministic, fail-closed. Pure `iterate(...)` loops (zero recursion)
// and STRICT single-use linear `s:ints` passing per docs/PURE_GS_LINEAR_INTS_GUIDE.md.
// Does not modify std/, src/selfhost/, or selfhost-pure-gs/gen/*.elf.
//
// Region ABI (s: 8192 i32 words, 32768 bytes LE):
//   s[0..511]     : Input byte buffer (1 byte per i32 word, masked & 255)
//   s[1024..1079] : Metadata & error codes
//     1024 = err_code (0=OK, 1=V1_TOO_LONG, 2=V1_CRLF, 3=V1_PROTO, 4=V1_CTRL,
//                      5=V1_ADDR, 6=V1_PORT, 7=V2_TRUNC, 8=V2_SIG, 9=V2_VER,
//                      10=V2_CMD, 11=V2_FAM, 12=V2_LEN, 13=V2_TLV,
//                      14=FWD_CTRL, 15=FWD_CHAIN, 16=FWD_PAIR, 17=FWD_QUOTE,
//                      18=FWD_IPV6, 19=FWD_PROTO)
//     1025 = proto_id (1=TCP4, 2=TCP6, 3=UNKNOWN)
//     1026 = v2_cmd (0=LOCAL, 1=PROXY)
//     1027 = v2_fam (0=UNSPEC, 1=INET, 2=INET6, 3=UNIX)
//     1028 = v2_proto (0=UNSPEC, 1=STREAM, 2=DGRAM)
//     1029 = v2_pay_len
//     1030 = tlv_cnt
//     1031 = pos / cur
//     1032 = fwd_chain_cnt
//     1033 = fwd_pair_cnt
//     1034 = ipv4_val / port_val / aux
//     1035 = tmp_dots / aux2
//     1036 = tmp_start / aux3
//     1037 = tmp_end / aux4
//   s[7936..7943] : Summary tuple (overall_ok, passed, total, last_fail, v12_ok, fwd_ok, abi_ver, magic)
//     magic = 1347573816 (0x50525838 "PRX8"), abi_ver = 1
//   s[7944..7983] : Per-check PASS(1)/FAIL(0) flags for checks 1..40

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);
fn b(s:ints, i:int) -> int = r(s, i) & 255;

fn zero_step(s:ints, i:int, base:int) -> ints = w(s, base + i, 0);
fn zero_range(s:ints, base:int, n:int) -> ints = iterate(zero_step, n, s, base);

fn set_err(s:ints, code:int) -> ints =
  r(s, 1024) == 0 ? w(s, 1024, code) : s;

fn reset_state(s:ints) -> ints =
  zero_range(zero_range(s, 0, 128), 1024, 56);

fn wb1(s:ints, off:int, c0:int) -> ints = w(s, off, c0 & 255);
fn wb4(s:ints, off:int, a:int, c1:int, c2:int, c3:int) -> ints =
  wb1(wb1(wb1(wb1(s, off, a), off+1, c1), off+2, c2), off+3, c3);
fn wb8(s:ints, off:int, a:int, c1:int, c2:int, c3:int, c4:int, c5:int, c6:int, c7:int) -> ints =
  wb4(wb4(s, off, a, c1, c2, c3), off+4, c4, c5, c6, c7);

fn is_digit(c:int) -> int = (c >= 48 && c <= 57) ? 1 : 0;
fn is_hex(c:int) -> int =
  ((c >= 48 && c <= 57) || (c >= 65 && c <= 70) || (c >= 97 && c <= 102)) ? 1 : 0;

// ---------------------------------------------------------------------------
// 1. HAProxy PROXY Protocol v1 Validator
// ---------------------------------------------------------------------------
fn v1_scan_ctrl_step(s:ints, i:int, n:int) -> ints =
  (r(s, 1024) != 0 || i >= n) ? s :
  let c = b(s, i) in
  (c == 13 || c == 10) ? set_err(s, 2) :
  (c < 32 || c == 127) ? set_err(s, 4) : s;

fn v1_match_prefix(s:ints) -> ints =
  (b(s,0)==80 && b(s,1)==82 && b(s,2)==79 && b(s,3)==88 && b(s,4)==89 && b(s,5)==32) ? s : set_err(s, 3);

fn v1_match_proto(s:ints, n:int) -> ints =
  r(s, 1024) != 0 ? s :
  (n >= 13 && b(s,6)==84 && b(s,7)==67 && b(s,8)==80 && b(s,9)==52 && b(s,10)==32) ? w(s, 1025, 1) :
  (n >= 13 && b(s,6)==84 && b(s,7)==67 && b(s,8)==80 && b(s,9)==54 && b(s,10)==32) ? w(s, 1025, 2) :
  (n >= 15 && b(s,6)==85 && b(s,7)==78 && b(s,8)==75 && b(s,9)==78 && b(s,10)==79 && b(s,11)==87 && b(s,12)==78) ? w(s, 1025, 3) :
  set_err(s, 3);

// Validate decimal IPv4 octet/dot syntax in s[pos..pos+len-1]
fn parse_ipv4_step(s:ints, i:int, end_off:int) -> ints =
  let pos = r(s, 1031) in
  (r(s, 1024) != 0 || pos >= end_off) ? s :
  let c = b(s, pos) in
  c == 46 ? (
    (r(s, 1036) == 0 || r(s, 1035) >= 3) ? set_err(s, 5) :
    w(w(w(w(s, 1035, r(s, 1035) + 1), 1034, 0), 1036, 0), 1031, pos + 1)
  ) :
  is_digit(c) == 1 ? (
    let v = (r(s, 1034) * 10) + (c - 48) in
    v > 255 ? set_err(s, 5) :
    w(w(w(s, 1034, v), 1036, r(s, 1036) + 1), 1031, pos + 1)
  ) : set_err(s, 5);

fn check_ipv4_at(s:ints, start_off:int, end_off:int) -> ints =
  (r(s, 1024) != 0) ? s :
  let s1 = iterate(parse_ipv4_step, 16, w(w(w(w(s, 1031, start_off), 1034, 0), 1035, 0), 1036, 0), end_off) in
  r(s1, 1024) != 0 ? s1 :
  (r(s1, 1035) == 3 && r(s1, 1036) > 0) ? s1 : set_err(s1, 5);

// Validate IPv6 hex/colon syntax (at least 1 colon, only hex or ':')
fn parse_ipv6_step(s:ints, i:int, end_off:int) -> ints =
  let pos = r(s, 1031) in
  (r(s, 1024) != 0 || pos >= end_off) ? s :
  let c = b(s, pos) in
  c == 58 ? w(w(s, 1035, r(s, 1035) + 1), 1031, pos + 1) :
  is_hex(c) == 1 ? w(s, 1031, pos + 1) :
  set_err(s, 5);

fn check_ipv6_at(s:ints, start_off:int, end_off:int) -> ints =
  (r(s, 1024) != 0) ? s :
  let len = end_off - start_off in
  (len < 2 || len > 39) ? set_err(s, 5) :
  let s1 = iterate(parse_ipv6_step, 40, w(w(s, 1031, start_off), 1035, 0), end_off) in
  r(s1, 1024) != 0 ? s1 :
  r(s1, 1035) >= 2 ? s1 : set_err(s1, 5);

// Validate decimal port 1..65535
fn parse_port_step(s:ints, i:int, end_off:int) -> ints =
  let pos = r(s, 1031) in
  (r(s, 1024) != 0 || pos >= end_off) ? s :
  let c = b(s, pos) in
  is_digit(c) == 0 ? set_err(s, 6) :
  let v = (r(s, 1034) * 10) + (c - 48) in
  v > 65535 ? set_err(s, 6) :
  w(w(s, 1034, v), 1031, pos + 1);

fn check_port_at(s:ints, start_off:int, end_off:int) -> ints =
  (r(s, 1024) != 0) ? s :
  (end_off <= start_off || end_off - start_off > 5) ? set_err(s, 6) :
  let s1 = iterate(parse_port_step, 6, w(w(s, 1031, start_off), 1034, 0), end_off) in
  r(s1, 1024) != 0 ? s1 :
  (r(s1, 1034) >= 1 && r(s1, 1034) <= 65535) ? s1 : set_err(s1, 6);

// Find next space or end_off starting from r(s, 1031), storing result in 1037
fn find_sp_step(s:ints, i:int, end_off:int) -> ints =
  let p = r(s, 1037) in
  (p < end_off && b(s, p) != 32) ? w(s, 1037, p + 1) : s;

fn find_next_sp(s:ints, start_off:int, end_off:int) -> ints =
  iterate(find_sp_step, 48, w(s, 1037, start_off), end_off);

fn v1_check_ip_pair(s:ints, is_v6:int, p0:int, p1:int, p2:int, end_off:int) -> ints =
  let s1 = is_v6 == 1 ? check_ipv6_at(s, p0, p1) : check_ipv4_at(s, p0, p1) in
  let s2 = is_v6 == 1 ? check_ipv6_at(s1, p1 + 1, p2) : check_ipv4_at(s1, p1 + 1, p2) in
  s2;

fn v1_parse_4fields(s:ints, is_v6:int, end_off:int) -> ints =
  let s0 = find_next_sp(s, 11, end_off) in
  let sp1 = r(s0, 1037) in
  sp1 >= end_off ? set_err(s0, 5) :
  let s1 = find_next_sp(s0, sp1 + 1, end_off) in
  let sp2 = r(s1, 1037) in
  sp2 >= end_off ? set_err(s1, 5) :
  let s2 = find_next_sp(s1, sp2 + 1, end_off) in
  let sp3 = r(s2, 1037) in
  sp3 >= end_off ? set_err(s2, 6) :
  check_port_at(check_port_at(v1_check_ip_pair(s2, is_v6, 11, sp1, sp2, end_off), sp2 + 1, sp3), sp3 + 1, end_off);

fn parse_v1(s:ints, n:int) -> ints =
  n > 107 ? set_err(s, 1) :
  (n < 15 || b(s, n - 2) != 13 || b(s, n - 1) != 10) ? set_err(s, 2) :
  let body = n - 2 in
  let s1 = iterate(v1_scan_ctrl_step, 107, s, body) in
  let s2 = v1_match_proto(v1_match_prefix(s1), n) in
  r(s2, 1024) != 0 ? s2 :
  let p = r(s2, 1025) in
  p == 3 ? s2 :
  v1_parse_4fields(s2, p == 2 ? 1 : 0, body);

// ---------------------------------------------------------------------------
// 2. HAProxy PROXY Protocol v2 Binary Validator + TLV Bounds
// ---------------------------------------------------------------------------
// Exact 12-byte sig: 0D 0A 0D 0A 00 0D 0A 51 55 49 54 0A
fn v2_check_sig(s:ints) -> ints =
  (b(s,0)==13 && b(s,1)==10 && b(s,2)==13 && b(s,3)==10 &&
   b(s,4)==0  && b(s,5)==13 && b(s,6)==10 && b(s,7)==81 &&
   b(s,8)==85 && b(s,9)==73 && b(s,10)==84 && b(s,11)==10) ? s : set_err(s, 8);

fn v2_tlv_step(s:ints, i:int, end_off:int) -> ints =
  let pos = r(s, 1031) in
  (r(s, 1024) != 0 || pos >= end_off) ? s :
  pos + 3 > end_off ? set_err(s, 13) :
  let tlv_len = (b(s, pos + 1) * 256) + b(s, pos + 2) in
  pos + 3 + tlv_len > end_off ? set_err(s, 13) :
  w(w(s, 1030, r(s, 1030) + 1), 1031, pos + 3 + tlv_len);

fn v2_check_payload(s:ints, fam:int, pr:int, pay_len:int, n:int) -> ints =
  let min_addr =
    (fam == 0 && pr == 0) ? 0 :
    (fam == 1 && (pr == 1 || pr == 2)) ? 12 :
    (fam == 2 && (pr == 1 || pr == 2)) ? 36 :
    (fam == 3 && (pr == 1 || pr == 2)) ? 216 : -1 in
  min_addr < 0 ? set_err(s, 11) :
  pay_len < min_addr ? set_err(s, 12) :
  (16 + pay_len != n) ? set_err(s, 12) :
  iterate(v2_tlv_step, 16, w(w(s, 1031, 16 + min_addr), 1030, 0), 16 + pay_len);

fn parse_v2(s:ints, n:int) -> ints =
  n < 16 ? set_err(s, 7) :
  let s1 = v2_check_sig(s) in
  r(s1, 1024) != 0 ? s1 :
  let vc = b(s1, 12) in
  let ver = vc / 16 in
  let cmd = vc & 15 in
  ver != 2 ? set_err(s1, 9) :
  cmd > 1 ? set_err(s1, 10) :
  let fp = b(s1, 13) in
  let fam = fp / 16 in
  let pr = fp & 15 in
  let pay_len = (b(s1, 14) * 256) + b(s1, 15) in
  let s2 = w(w(w(w(s1, 1026, cmd), 1027, fam), 1028, pr), 1029, pay_len) in
  cmd == 0 ? (16 + pay_len == n ? s2 : set_err(s2, 12)) :
  v2_check_payload(s2, fam, pr, pay_len, n);

// ---------------------------------------------------------------------------
// 3. RFC 7239 Forwarded Header Anti-Spoofing Guard
// ---------------------------------------------------------------------------
fn fwd_ctrl_step(s:ints, i:int, n:int) -> ints =
  (r(s, 1024) != 0 || i >= n) ? s :
  let c = b(s, i) in
  (c == 0 || c == 10 || c == 13) ? set_err(s, 14) : s;

fn fwd_count_step(s:ints, i:int, n:int) -> ints =
  (r(s, 1024) != 0 || i >= n) ? s :
  let c = b(s, i) in
  c == 44 ? w(s, 1032, r(s, 1032) + 1) :
  c == 59 ? w(s, 1033, r(s, 1033) + 1) : s;

fn fwd_quote_step(s:ints, i:int, n:int) -> ints =
  (r(s, 1024) != 0 || i >= n) ? s :
  let c = b(s, i) in
  let in_q = r(s, 1034) in
  let esc = r(s, 1035) in
  esc == 1 ? w(s, 1035, 0) :
  (in_q == 1 && c == 92) ? w(s, 1035, 1) :
  c == 34 ? w(s, 1034, in_q == 1 ? 0 : 1) : s;

fn fwd_ipv6_step(s:ints, i:int, n:int) -> ints =
  (r(s, 1024) != 0 || i >= n) ? s :
  let c = b(s, i) in
  c == 91 ? (r(s, 1036) > 0 ? set_err(s, 18) : w(s, 1036, 1)) :
  c == 93 ? (r(s, 1036) != 1 ? set_err(s, 18) : w(s, 1036, 0)) : s;

fn fwd_check_key(s:ints, off:int, end_off:int) -> ints =
  let c0 = b(s, off) in
  let c1 = off + 1 < end_off ? b(s, off + 1) : 0 in
  let c2 = off + 2 < end_off ? b(s, off + 2) : 0 in
  let c3 = off + 3 < end_off ? b(s, off + 3) : 0 in
  let c4 = off + 4 < end_off ? b(s, off + 4) : 0 in
  let c5 = off + 5 < end_off ? b(s, off + 5) : 0 in
  (c0==102 && c1==111 && c2==114 && c3==61 && off+4 < end_off) ? s :
  (c0==98 && c1==121 && c2==61 && off+3 < end_off) ? s :
  (c0==104 && c1==111 && c2==115 && c3==116 && c4==61 && off+5 < end_off) ? s :
  (c0==112 && c1==114 && c2==111 && c3==116 && c4==111 && c5==61 && off+6 < end_off) ? (
    let v0 = off + 6 in
    (end_off - v0 == 4 && b(s,v0)==104 && b(s,v0+1)==116 && b(s,v0+2)==116 && b(s,v0+3)==112) ? s :
    (end_off - v0 == 5 && b(s,v0)==104 && b(s,v0+1)==116 && b(s,v0+2)==116 && b(s,v0+3)==112 && b(s,v0+4)==115) ? s :
    set_err(s, 19)
  ) : set_err(s, 16);

fn parse_forwarded_single(s:ints, n:int) -> ints =
  n == 0 ? set_err(s, 16) :
  let s1 = iterate(fwd_ctrl_step, 128, s, n) in
  let s2 = iterate(fwd_quote_step, 128, w(w(s1, 1034, 0), 1035, 0), n) in
  r(s2, 1024) != 0 ? s2 :
  r(s2, 1034) != 0 ? set_err(s2, 17) :
  let s3 = iterate(fwd_ipv6_step, 128, w(s2, 1036, 0), n) in
  r(s3, 1024) != 0 ? s3 :
  r(s3, 1036) != 0 ? set_err(s3, 18) :
  let s4 = iterate(fwd_count_step, 128, w(w(s3, 1032, 1), 1033, 1), n) in
  r(s4, 1032) > 8 ? set_err(s4, 15) :
  fwd_check_key(s4, 0, n);

// ---------------------------------------------------------------------------
// Assertion helpers
// ---------------------------------------------------------------------------
fn chk1(s:ints, idx:int, sl:int, e:int) -> ints =
  w(s, 7943 + idx, r(s, sl) == e ? 1 : 0);

fn chk2(s:ints, idx:int, s1:int, e1:int, s2:int, e2:int) -> ints =
  w(s, 7943 + idx, (r(s, s1) == e1 && r(s, s2) == e2) ? 1 : 0);

fn chk3(s:ints, idx:int, s1:int, e1:int, s2:int, e2:int, s3:int, e3:int) -> ints =
  w(s, 7943 + idx, (r(s, s1) == e1 && r(s, s2) == e2 && r(s, s3) == e3) ? 1 : 0);

fn v2_sig(s:ints) -> ints =
  wb4(wb8(s, 0, 13,10,13,10,0,13,10,81), 8, 85,73,84,10);

fn v2_hdr(s:ints, vc:int, fp:int, plen:int) -> ints =
  wb4(v2_sig(s), 12, vc, fp, plen / 256, plen & 255);

// Checks 1..12: HAProxy PROXY v1
fn run_c1_c12(s:ints) -> ints =
  // 1: "PROXY UNKNOWN\r\n" (15)
  let s1 = chk2(parse_v1(wb8(wb8(reset_state(s), 0, 80,82,79,88,89,32,85,78), 8, 75,78,79,87,78,13,10,0), 15), 1, 1024, 0, 1025, 3) in
  // 2: "PROXY TCP4 1.2.3.4 5.6.7.8 80 443\r\n" (35)
  let s2 = chk2(parse_v1(
    wb4(wb8(wb8(wb8(wb8(reset_state(s1), 0, 80,82,79,88,89,32,84,67), 8, 80,52,32,49,46,50,46,51), 16, 46,52,32,53,46,54,46,55), 24, 46,56,32,56,48,32,52,52), 32, 51,13,10,0), 35),
    2, 1024, 0, 1025, 1) in
  // 3: "PROXY TCP6 ::1 ::2 80 443\r\n" (27)
  let s3 = chk2(parse_v1(
    wb4(wb8(wb8(wb8(reset_state(s2), 0, 80,82,79,88,89,32,84,67), 8, 80,54,32,58,58,49,32,58), 16, 58,50,32,56,48,32,52,52), 24, 51,13,10,0), 27),
    3, 1024, 0, 1025, 2) in
  // 4: len=108 > 107 -> V1_TOO_LONG (1)
  let s4 = chk1(parse_v1(reset_state(s3), 108), 4, 1024, 1) in
  // 5: missing \r\n -> V1_CRLF (2)
  let s5 = chk1(parse_v1(wb8(wb8(reset_state(s4), 0, 80,82,79,88,89,32,85,78), 8, 75,78,79,87,78,10,0,0), 14), 5, 1024, 2) in
  // 6: bare \n inside -> V1_CRLF (2)
  let s6 = chk1(parse_v1(wb8(wb8(reset_state(s5), 0, 80,82,79,88,89,32,85,10), 8, 75,78,79,87,78,13,10,0), 15), 6, 1024, 2) in
  // 7: control char 0x07 inside -> V1_CTRL (4)
  let s7 = chk1(parse_v1(wb8(wb8(reset_state(s6), 0, 80,82,79,88,89,32,85,7), 8, 75,78,79,87,78,13,10,0), 15), 7, 1024, 4) in
  // 8: bad prefix "PROXX " -> V1_PROTO (3)
  let s8 = chk1(parse_v1(wb8(wb8(reset_state(s7), 0, 80,82,79,88,88,32,85,78), 8, 75,78,79,87,78,13,10,0), 15), 8, 1024, 3) in
  // 9: bad proto "PROXY UDP4 ..." -> V1_PROTO (3)
  let s9 = chk1(parse_v1(wb8(wb8(reset_state(s8), 0, 80,82,79,88,89,32,85,68), 8, 80,52,32,49,46,50,13,10), 16), 9, 1024, 3) in
  // 10: bad IPv4 octet 256 -> V1_ADDR (5)
  let s10 = chk1(parse_v1(
    wb8(wb8(wb8(wb8(reset_state(s9), 0, 80,82,79,88,89,32,84,67), 8, 80,52,32,50,53,54,46,49), 16, 46,49,46,49,32,49,46,49), 24, 46,49,46,49,32,56,48,32), 34),
    10, 1024, 2) in
  // 11: bad IPv4 octet 256 with CRLF -> V1_ADDR (5)
  let s11 = chk1(parse_v1(
    wb8(wb8(wb8(wb8(wb8(reset_state(s10), 0, 80,82,79,88,89,32,84,67), 8, 80,52,32,50,53,54,46,49), 16, 46,49,46,49,32,49,46,49), 24, 46,49,46,49,32,56,48,32), 32, 56,48,13,10,0,0,0,0), 36),
    11, 1024, 5) in
  // 12: port 0 -> V1_PORT (6)
  chk1(parse_v1(
    wb4(wb8(wb8(wb8(wb8(reset_state(s11), 0, 80,82,79,88,89,32,84,67), 8, 80,52,32,49,46,50,46,51), 16, 46,52,32,53,46,54,46,55), 24, 46,56,32,48,32,52,52,51), 32, 13,10,0,0), 34),
    12, 1024, 6);

// Checks 13..28: HAProxy PROXY v2 + TLV bounds
fn run_c13_c28(s:ints) -> ints =
  // 13: LOCAL UNSPEC pay_len=0 -> OK
  let s1 = chk2(parse_v2(v2_hdr(reset_state(s), 32, 0, 0), 16), 13, 1024, 0, 1026, 0) in
  // 14: PROXY AF_INET STREAM pay_len=12 -> OK
  let s2 = chk3(parse_v2(v2_hdr(reset_state(s1), 33, 17, 12), 28), 14, 1024, 0, 1026, 1, 1027, 1) in
  // 15: PROXY AF_INET6 STREAM pay_len=36 -> OK
  let s3 = chk3(parse_v2(v2_hdr(reset_state(s2), 33, 33, 36), 52), 15, 1024, 0, 1027, 2, 1028, 1) in
  // 16: PROXY AF_INET DGRAM pay_len=12 -> OK
  let s4 = chk2(parse_v2(v2_hdr(reset_state(s3), 33, 18, 12), 28), 16, 1024, 0, 1028, 2) in
  // 17: PROXY AF_INET STREAM + valid NOOP TLV (type=4, len=2) -> OK, tlv_cnt=1
  let s5 = chk2(parse_v2(wb4(v2_hdr(reset_state(s4), 33, 17, 17), 28, 4, 0, 2, 0), 33), 17, 1024, 0, 1030, 1) in
  // 18: PROXY AF_INET STREAM + 2 TLVs (ALPN len=2 + AUTHORITY len=3) -> OK, tlv_cnt=2
  let s6 = chk2(parse_v2(wb8(wb4(v2_hdr(reset_state(s5), 33, 17, 23), 28, 1, 0, 2, 104), 32, 50, 2, 0, 3, 97, 98, 99, 0), 39), 18, 1024, 0, 1030, 2) in
  // 19: truncated header len=15 -> V2_TRUNC (7)
  let s7 = chk1(parse_v2(v2_sig(reset_state(s6)), 15), 19, 1024, 7) in
  // 20: bad signature byte 0 -> V2_SIG (8)
  let s8 = chk1(parse_v2(wb1(v2_hdr(reset_state(s7), 32, 0, 0), 0, 12), 16), 20, 1024, 8) in
  // 21: wrong version=1 (0x10) -> V2_VER (9)
  let s9 = chk1(parse_v2(v2_hdr(reset_state(s8), 16, 0, 0), 16), 21, 1024, 9) in
  // 22: wrong version=3 (0x31) -> V2_VER (9)
  let s10 = chk1(parse_v2(v2_hdr(reset_state(s9), 49, 17, 12), 28), 22, 1024, 9) in
  // 23: invalid cmd=2 (0x22) -> V2_CMD (10)
  let s11 = chk1(parse_v2(v2_hdr(reset_state(s10), 34, 17, 12), 28), 23, 1024, 10) in
  // 24: invalid family/proto 0x41 -> V2_FAM (11)
  let s12 = chk1(parse_v2(v2_hdr(reset_state(s11), 33, 65, 12), 28), 24, 1024, 11) in
  // 25: AF_INET payload too short (11 < 12) -> V2_LEN (12)
  let s13 = chk1(parse_v2(v2_hdr(reset_state(s12), 33, 17, 11), 27), 25, 1024, 12) in
  // 26: payload length mismatch (pay_len=12, n=30) -> V2_LEN (12)
  let s14 = chk1(parse_v2(v2_hdr(reset_state(s13), 33, 17, 12), 30), 26, 1024, 12) in
  // 27: truncated TLV header (2 bytes left) -> V2_TLV (13)
  let s15 = chk1(parse_v2(v2_hdr(reset_state(s14), 33, 17, 14), 30), 27, 1024, 13) in
  // 28: TLV length overrun (claims 10 bytes, only 2 available) -> V2_TLV (13)
  chk1(parse_v2(wb4(v2_hdr(reset_state(s15), 33, 17, 17), 28, 32, 0, 10, 0), 33), 28, 1024, 13);

// Checks 29..40: RFC 7239 Forwarded Header Anti-Spoofing Guard
fn run_c29_c40(s:ints) -> ints =
  // 29: "for=1.2.3.4" (11) -> OK
  let s1 = chk1(parse_forwarded_single(wb4(wb8(reset_state(s), 0, 102,111,114,61,49,46,50,46), 8, 51,46,52,0), 11), 29, 1024, 0) in
  // 30: "by=10.0.0.1" (11) -> OK
  let s2 = chk1(parse_forwarded_single(wb4(wb8(reset_state(s1), 0, 98,121,61,49,48,46,48,46), 8, 48,46,49,0), 11), 30, 1024, 0) in
  // 31: "host=a.b" (8) -> OK
  let s3 = chk1(parse_forwarded_single(wb8(reset_state(s2), 0, 104,111,115,116,61,97,46,98), 8), 31, 1024, 0) in
  // 32: "proto=https" (11) -> OK
  let s4 = chk1(parse_forwarded_single(wb4(wb8(reset_state(s3), 0, 112,114,111,116,111,61,104,116), 8, 116,112,115,0), 11), 32, 1024, 0) in
  // 33: "proto=http" (10) -> OK
  let s5 = chk1(parse_forwarded_single(wb4(wb8(reset_state(s4), 0, 112,114,111,116,111,61,104,116), 8, 116,112,0,0), 10), 33, 1024, 0) in
  // 34: "for=\"[::1]\"" (11) -> OK (quoted IPv6)
  let s6 = chk1(parse_forwarded_single(wb4(wb8(reset_state(s5), 0, 102,111,114,61,34,91,58,58), 8, 49,93,34,0), 11), 34, 1024, 0) in
  // 35: "proto=ftp" (9) -> FWD_PROTO (19)
  let s7 = chk1(parse_forwarded_single(wb1(wb8(reset_state(s6), 0, 112,114,111,116,111,61,102,116), 8, 112), 9), 35, 1024, 19) in
  // 36: CRLF injection "for=1.2\r\nX" (10) -> FWD_CTRL (14)
  let s8 = chk1(parse_forwarded_single(wb4(wb8(reset_state(s7), 0, 102,111,114,61,49,46,50,13), 8, 10,88,0,0), 10), 36, 1024, 14) in
  // 37: unclosed quote "for=\"1.2" (8) -> FWD_QUOTE (17)
  let s9 = chk1(parse_forwarded_single(wb8(reset_state(s8), 0, 102,111,114,61,34,49,46,50), 8), 37, 1024, 17) in
  // 38: invalid IPv6 brackets "for=\"[::1\"" (10) -> FWD_IPV6 (18)
  let s10 = chk1(parse_forwarded_single(wb4(wb8(reset_state(s9), 0, 102,111,114,61,34,91,58,58), 8, 49,34,0,0), 10), 38, 1024, 18) in
  // 39: oversized chain (9 comma-separated entries) -> FWD_CHAIN (15)
  let s11 = chk1(parse_forwarded_single(
    wb8(wb8(wb8(reset_state(s10), 0, 102,111,114,61,49,44,50,44), 8, 51,44,52,44,53,44,54,44), 16, 55,44,56,44,57,0,0,0), 21),
    39, 1024, 15) in
  // 40: unknown key "foo=bar" (7) -> FWD_PAIR (16)
  chk1(parse_forwarded_single(wb8(reset_state(s11), 0, 102,111,111,61,98,97,114,0), 7), 40, 1024, 16);

fn sum_step(s:ints, i:int, dummy:int) -> ints =
  let ok = r(s, 7944 + i) in
  ok == 1 ? w(w(s, 7937, r(s, 7937) + 1), 7938, r(s, 7938) + 1)
          : w(w(s, 7939, i + 1), 7938, r(s, 7938) + 1);

fn finalize_sum(s:ints) -> ints =
  let ok = (r(s, 7937) == 40 && r(s, 7938) == 40 && r(s, 7939) == 0) ? 1 : 0 in
  w(w(w(w(w(s, 7936, ok), 7940, ok), 7941, ok), 7942, 1), 7943, 1347573816);

fn main(s:ints) -> ints =
  finalize_sum(iterate(sum_step, 40,
    run_c29_c40(run_c13_c28(run_c1_c12(zero_range(s, 7936, 48)))), 0));
