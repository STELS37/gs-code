// Standalone Pure-GS Zero-Libc RFC 3986 URL Parser & SSRF Security Guard Gate
// Subsystem: selfhost-pure-gs/integrations/url-security-pure-gs/url_security_pure_gs_gate.{gs,elf}
// Compiler: gs_driver_p3.elf --det-compile <src> <out> --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
//
// Zero libc, deterministic, fail-closed. Uses pure `iterate(...)` loops (zero recursion)
// and single-use linear `s:ints` passing per docs/PURE_GS_LINEAR_INTS_GUIDE.md.
//
// Region ABI (s: 8192 i32 words, 32768 bytes LE):
//   s[0..1023]    : Input byte buffer (1 byte per i32 word, masked & 255)
//   s[1024..1071] : Parsed fields & security verdict
//     1024 = err_code (0=OK, 1=EMPTY, 2=CTRL_OR_NUL, 3=BACKSLASH, 4=BAD_SCHEME,
//                      5=NO_AUTHORITY, 6=BAD_PCT, 7=BAD_PORT, 8=EMPTY_HOST,
//                      9=BAD_HOST, 10=BAD_IPV4, 11=BAD_IPV6, 12=PATH_OVERFLOW)
//     1025 = scheme_off    1026 = scheme_len    1027 = scheme_kind (1=http, 2=https, 3=other)
//     1028 = has_userinfo  1029 = userinfo_off  1030 = userinfo_len
//     1031 = host_off      1032 = host_len      1033 = host_kind (1=regname, 2=ipv4, 3=ipv6)
//     1034 = has_port      1035 = port_val
//     1036 = path_off      1037 = path_len      1038 = norm_path_len
//     1039 = has_query     1040 = query_off     1041 = query_len
//     1042 = has_frag      1043 = frag_off      1044 = frag_len
//     1045 = ip_o0         1046 = ip_o1         1047 = ip_o2         1048 = ip_o3
//     1049 = ssrf_blocked (0=ALLOW, 1=BLOCK)
//     1050 = ssrf_reason (0=NONE, 1=BAD_URL, 2=NON_HTTP_SCHEME, 3=USERINFO_SPOOF,
//                         4=CTRL_CRLF_NUL, 5=BACKSLASH, 6=LOCALHOST_NAME,
//                         7=IPV4_PRIVATE, 8=IPV4_METADATA, 9=IPV4_LOOPBACK,
//                         10=IPV4_UNSPEC, 11=IPV4_OBFUSCATED, 12=IPV6_BLOCKED,
//                         13=IPV6_MAPPED_V4_BLOCKED)
//   s[1536..1599] : Loop scratch scalars
//   s[1600..1607] : Parsed IPv6 hextets (8 x 0..65535)
//   s[1608..1615] : Temporary IPv6 tail hextets
//   s[1664..1727] : Dot-segment stack (up to 32 (off, len) pairs)
//   s[2048..3071] : Normalized path output buffer
//   s[7936..7943] : Summary (overall_ok, passed, total, last_fail, rfc_ok, ssrf_ok, abi_ver, magic)
//   s[7944..7983] : Per-check PASS(1)/FAIL(0) flags for checks 1..40

// ---------------------------------------------------------------------------
// Low-level linear helpers
// ---------------------------------------------------------------------------
fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);
fn b(s:ints, i:int) -> int = r(s, i) & 255;

fn zero_step(s:ints, i:int, base:int) -> ints = w(s, base + i, 0);
fn zero_range(s:ints, base:int, n:int) -> ints = iterate(zero_step, n, s, base);

fn set_err(s:ints, code:int) -> ints =
  r(s, 1024) == 0 ? w(s, 1024, code) : s;

fn set_block(s:ints, reason:int) -> ints =
  r(s, 1049) == 0 ? w(w(s, 1049, 1), 1050, reason) : s;

fn is_digit(c:int) -> int = (c >= 48 && c <= 57) ? 1 : 0;
fn is_upper(c:int) -> int = (c >= 65 && c <= 90) ? 1 : 0;
fn is_lower(c:int) -> int = (c >= 97 && c <= 122) ? 1 : 0;
fn is_alpha(c:int) -> int = (is_upper(c) == 1 || is_lower(c) == 1) ? 1 : 0;
fn is_hex(c:int) -> int = (is_digit(c) == 1 || (c >= 65 && c <= 70) || (c >= 97 && c <= 102)) ? 1 : 0;
fn to_lower(c:int) -> int = is_upper(c) == 1 ? (c + 32) : c;

fn hex_val(c:int) -> int =
  is_digit(c) == 1 ? (c - 48) :
  (c >= 65 && c <= 70) ? (c - 55) : (c - 87);

fn is_scheme_cont(c:int) -> int =
  (is_alpha(c) == 1 || is_digit(c) == 1 || c == 43 || c == 45 || c == 46) ? 1 : 0;

fn is_regname_char(c:int) -> int =
  (is_alpha(c) == 1 || is_digit(c) == 1 || c == 45 || c == 46 || c == 95 || c == 126 || c == 37) ? 1 : 0;

fn copy_step(s:ints, i:int, src:int, dst:int) -> ints = w(s, dst + i, b(s, src + i));
fn copy_bytes(s:ints, src:int, dst:int, n:int) -> ints = iterate(copy_step, n, s, src, dst);

// ---------------------------------------------------------------------------
// Pre-scan: reject NUL, CTL (< 0x20 or 0x7f), backslash (\)
// ---------------------------------------------------------------------------
fn prescan_step(s:ints, i:int, base:int) -> ints =
  let c = b(s, base + i) in
  (c <= 31 || c == 127) ? set_block(set_err(s, 2), 4) :
  c == 92 ? set_block(set_err(s, 3), 5) : s;

fn prescan(s:ints, base:int, n:int) -> ints =
  iterate(prescan_step, n, s, base);

// ---------------------------------------------------------------------------
// Strict percent-encoding validator (%XX where both X are hex digits)
// ---------------------------------------------------------------------------
fn pct_step(s:ints, i:int, base:int, n:int) -> ints =
  b(s, base + i) != 37 ? s :
  (i + 2 >= n) ? set_err(s, 6) :
  (is_hex(b(s, base + i + 1)) == 0 || is_hex(b(s, base + i + 2)) == 0) ? set_err(s, 6) : s;

fn validate_pct(s:ints, base:int, n:int) -> ints =
  n <= 0 ? s : iterate(pct_step, n, s, base, n);

// ---------------------------------------------------------------------------
// Exact case-insensitive ASCII string compare helpers
// ---------------------------------------------------------------------------
fn eq_ci_4(s:ints, off:int, c0:int, c1:int, c2:int, c3:int) -> int =
  (to_lower(b(s, off)) == c0 && to_lower(b(s, off + 1)) == c1 &&
   to_lower(b(s, off + 2)) == c2 && to_lower(b(s, off + 3)) == c3) ? 1 : 0;

fn eq_ci_5(s:ints, off:int, c0:int, c1:int, c2:int, c3:int, c4:int) -> int =
  (eq_ci_4(s, off, c0, c1, c2, c3) == 1 && to_lower(b(s, off + 4)) == c4) ? 1 : 0;

fn eq_localhost_9(s:ints, off:int) -> int =
  (to_lower(b(s, off)) == 108 && to_lower(b(s, off + 1)) == 111 &&
   to_lower(b(s, off + 2)) == 99 && to_lower(b(s, off + 3)) == 97 &&
   to_lower(b(s, off + 4)) == 108 && to_lower(b(s, off + 5)) == 104 &&
   to_lower(b(s, off + 6)) == 111 && to_lower(b(s, off + 7)) == 115 &&
   to_lower(b(s, off + 8)) == 116) ? 1 : 0;

fn is_localhost_name(s:ints, off:int, len:int) -> int =
  len == 9 ? eq_localhost_9(s, off) :
  len > 10 ? ((b(s, off + len - 10) == 46 && eq_localhost_9(s, off + len - 9) == 1) ? 1 : 0) : 0;

// ---------------------------------------------------------------------------
// Find first delimiter byte in [base, base+n), storing index in s[dst] (or n)
// ---------------------------------------------------------------------------
fn find1_step(s:ints, i:int, base:int, target:int, dst:int) -> ints =
  (r(s, dst) == -1 && b(s, base + i) == target) ? w(s, dst, i) : s;

fn find1(s:ints, base:int, n:int, target:int, dst:int) -> ints =
  iterate(find1_step, n, w(s, dst, -1), base, target, dst);

fn find_auth_end_step(s:ints, i:int, base:int, dst:int) -> ints =
  let c = b(s, base + i) in
  (r(s, dst) == -1 && (c == 47 || c == 63 || c == 35)) ? w(s, dst, i) : s;

fn find_auth_end(s:ints, base:int, n:int, dst:int) -> ints =
  iterate(find_auth_end_step, n, w(s, dst, -1), base, dst);

// Find last '@' in authority [off, off+len)
fn find_last_at_step(s:ints, i:int, off:int, dst:int) -> ints =
  b(s, off + i) == 64 ? w(s, dst, i) : s;

fn find_last_at(s:ints, off:int, len:int, dst:int) -> ints =
  iterate(find_last_at_step, len, w(s, dst, -1), off, dst);

// ---------------------------------------------------------------------------
// Strict scheme parser: alpha *(alpha/digit/"+"/"-"/"."), followed by ':'
// ---------------------------------------------------------------------------
fn scheme_chk_step(s:ints, i:int, base:int) -> ints =
  let c = b(s, base + i) in
  i == 0 ? (is_alpha(c) == 1 ? s : set_err(s, 4)) :
  (is_scheme_cont(c) == 1 ? s : set_err(s, 4));

fn classify_scheme(s:ints, off:int, slen:int) -> ints =
  (slen == 4 && eq_ci_4(s, off, 104, 116, 116, 112) == 1) ? w(s, 1027, 1) :
  (slen == 5 && eq_ci_5(s, off, 104, 116, 116, 112, 115) == 1) ? w(s, 1027, 2) :
  set_block(w(s, 1027, 3), 2);

fn parse_scheme(s:ints, base:int, n:int) -> ints =
  let s1 = find1(s, base, n, 58, 1536) in
  let cpos = r(s1, 1536) in
  cpos <= 0 ? set_err(s1, 4) :
  let s2 = iterate(scheme_chk_step, cpos, s1, base) in
  r(s2, 1024) != 0 ? s2 :
  classify_scheme(w(w(s2, 1025, base), 1026, cpos), base, cpos);

// ---------------------------------------------------------------------------
// Port parser: 1..65535 digits only
// ---------------------------------------------------------------------------
fn port_step(s:ints, i:int, off:int) -> ints =
  let c = b(s, off + i) in
  is_digit(c) == 0 ? set_err(s, 7) :
  let v = r(s, 1035) * 10 + (c - 48) in
  v > 65535 ? set_err(s, 7) : w(s, 1035, v);

fn parse_port(s:ints, off:int, len:int) -> ints =
  (len <= 0 || len > 5) ? set_err(s, 7) :
  let s1 = iterate(port_step, len, w(w(s, 1034, 1), 1035, 0), off) in
  (r(s1, 1024) == 0 && r(s1, 1035) == 0) ? set_err(s1, 7) : s1;

// ---------------------------------------------------------------------------
// IPv4 strict parser + obfuscated IP detection (decimal/hex/octal/short-form)
// Scratch: 1540=cur_val, 1541=cur_digits, 1542=cur_leading_zero, 1543=octets,
//          1544=has_non_digit, 1545=bad_octal, 1546=all_hex_or_x
// ---------------------------------------------------------------------------
fn ipv4_classify_step(s:ints, i:int, off:int) -> ints =
  let c = b(s, off + i) in
  (is_digit(c) == 1 || c == 46) ? s : w(s, 1544, 1);

fn is_all_digits(s:ints, off:int, len:int) -> ints =
  iterate(ipv4_classify_step, len, w(s, 1544, 0), off);

fn is_hex_int_ip(s:ints, off:int, len:int) -> int =
  (len >= 3 && b(s, off) == 48 && to_lower(b(s, off + 1)) == 120) ? 1 : 0;

fn ipv4_octet_step(s:ints, i:int, off:int) -> ints =
  let c = b(s, off + i) in
  c == 46 ?
    (r(s, 1541) == 0 ? set_err(s, 10) :
     r(s, 1543) >= 3 ? set_err(s, 10) :
     let idx = r(s, 1543) in
     let s1 = (r(s, 1541) > 1 && r(s, 1542) == 1) ? set_block(w(s, 1545, 1), 11) : s in
     w(w(w(w(w(s1, 1045 + idx, r(s1, 1540)), 1543, idx + 1), 1540, 0), 1541, 0), 1542, 0)) :
  is_digit(c) == 0 ? set_err(s, 10) :
  let d = r(s, 1541) in
  let v = r(s, 1540) * 10 + (c - 48) in
  v > 255 ? set_err(s, 10) :
  let lz = d == 0 ? (c == 48 ? 1 : 0) : r(s, 1542) in
  w(w(w(s, 1540, v), 1541, d + 1), 1542, lz);

fn check_ipv4_ssrf(s:ints, o0:int, o1:int, o2:int, o3:int) -> ints =
  o0 == 0 ? set_block(s, 10) :
  o0 == 127 ? set_block(s, 9) :
  o0 == 10 ? set_block(s, 7) :
  (o0 == 169 && o1 == 254) ? set_block(s, 8) :
  (o0 == 172 && o1 >= 16 && o1 <= 31) ? set_block(s, 7) :
  (o0 == 192 && o1 == 168) ? set_block(s, 7) :
  (o0 == 100 && o1 >= 64 && o1 <= 127) ? set_block(s, 7) :
  (o0 >= 224 && o3 >= 0) ? set_block(s, 7) : s;

fn parse_ipv4_dotted(s:ints, off:int, len:int) -> ints =
  let s1 = w(w(w(w(w(s, 1540, 0), 1541, 0), 1542, 0), 1543, 0), 1545, 0) in
  let s2 = iterate(ipv4_octet_step, len, s1, off) in
  r(s2, 1024) != 0 ? set_block(s2, 11) :
  (r(s2, 1541) == 0 || r(s2, 1543) != 3) ? set_block(set_err(s2, 10), 11) :
  let s3 = (r(s2, 1541) > 1 && r(s2, 1542) == 1) ? set_block(w(s2, 1545, 1), 11) : s2 in
  let s4 = w(w(s3, 1048, r(s3, 1540)), 1033, 2) in
  check_ipv4_ssrf(s4, r(s4, 1045), r(s4, 1046), r(s4, 1047), r(s4, 1048));

// ---------------------------------------------------------------------------
// IPv6 parser (supports :: compression and trailing dotted IPv4 ::ffff:a.b.c.d)
// Hextets stored in s[1600..1607].
// Scratch: 1550=cur_val, 1551=cur_digits, 1552=cnt, 1553=dbl_pos(-1 if none),
//          1554=prev_colon, 1555=tail_cnt, 1556=v4_pos(-1 if none), 1557=in_tail
// ---------------------------------------------------------------------------
fn ipv6_find_dot_step(s:ints, i:int, off:int) -> ints =
  (r(s, 1556) == -1 && b(s, off + i) == 46) ? w(s, 1556, i) : s;

fn ipv6_find_last_colon_before_dot_step(s:ints, i:int, off:int) -> ints =
  b(s, off + i) == 58 ? w(s, 1558, i) : s;

// Clean version without pipeline syntax:
fn ipv6_push_group(s:ints) -> ints =
  let idx = r(s, 1552) in
  let val = r(s, 1550) in
  idx >= 8 ? set_err(s, 11) :
  let s1 = w(s, 1600 + idx, val) in
  let s2 = w(s1, 1552, idx + 1) in
  let s3 = w(s2, 1550, 0) in
  w(s3, 1551, 0);

fn ipv6_colon_handle(s:ints) -> ints =
  let prev = r(s, 1554) in
  let dig = r(s, 1551) in
  let dpos = r(s, 1553) in
  let cnt = r(s, 1552) in
  let s1 =
    prev == 1 ? (dpos != -1 ? set_err(s, 11) : w(s, 1553, cnt)) :
    dig > 0 ? ipv6_push_group(s) : s in
  w(s1, 1554, 1);

fn ipv6_scan_step(s:ints, i:int, off:int) -> ints =
  let c = b(s, off + i) in
  c == 58 ? ipv6_colon_handle(s) :
  is_hex(c) == 0 ? set_err(s, 11) :
  r(s, 1551) >= 4 ? set_err(s, 11) :
  let v = r(s, 1550) * 16 + hex_val(c) in
  let d = r(s, 1551) + 1 in
  let s1 = w(s, 1550, v) in
  let s2 = w(s1, 1551, d) in
  w(s2, 1554, 0);

fn ipv6_copy_tail_step(s:ints, i:int, src:int, dst:int) -> ints =
  w(s, dst + i, r(s, src + i));

fn ipv6_expand(s:ints, total:int, dpos:int) -> ints =
  dpos == -1 ? (total == 8 ? s : set_err(s, 11)) :
  total >= 8 ? set_err(s, 11) :
  let tail = total - dpos in
  let s1 = iterate(ipv6_copy_tail_step, tail, s, 1600 + dpos, 1608) in
  let s2 = zero_range(s1, 1600 + dpos, 8 - total) in
  iterate(ipv6_copy_tail_step, tail, s2, 1608, 1600 + (8 - tail));

fn check_ipv6_ssrf(s:ints) -> ints =
  let h0 = r(s, 1600) in
  let h1 = r(s, 1601) in
  let h2 = r(s, 1602) in
  let h3 = r(s, 1603) in
  let h4 = r(s, 1604) in
  let h5 = r(s, 1605) in
  let h6 = r(s, 1606) in
  let h7 = r(s, 1607) in
  let all_zero_6 = (h0 == 0 && h1 == 0 && h2 == 0 && h3 == 0 && h4 == 0 && h5 == 0) ? 1 : 0 in
  let is_unspec = (all_zero_6 == 1 && h6 == 0 && h7 == 0) ? 1 : 0 in
  let is_loop = (all_zero_6 == 1 && h6 == 0 && h7 == 1) ? 1 : 0 in
  let is_ula = (h0 >= 64512 && h0 <= 65023) ? 1 : 0 in
  let is_ll = (h0 >= 65152 && h0 <= 65215) ? 1 : 0 in
  let is_v4map = (h0 == 0 && h1 == 0 && h2 == 0 && h3 == 0 && h4 == 0 && h5 == 65535) ? 1 : 0 in
  (is_unspec == 1 || is_loop == 1 || is_ula == 1 || is_ll == 1) ? set_block(s, 12) :
  is_v4map == 1 ?
    let o0 = (h6 >> 8) & 255 in
    let o1 = h6 & 255 in
    let o2 = (h7 >> 8) & 255 in
    let o3 = h7 & 255 in
    let s1 = w(w(w(w(s, 1045, o0), 1046, o1), 1047, o2), 1048, o3) in
    let s2 = check_ipv4_ssrf(s1, o0, o1, o2, o3) in
    r(s2, 1049) == 1 ? w(s2, 1050, 13) : s2 :
  s;

fn parse_ipv6_v4_tail(s:ints, v4_off:int, v4_len:int) -> ints =
  let s1 = parse_ipv4_dotted(s, v4_off, v4_len) in
  r(s1, 1024) != 0 ? set_err(s1, 11) :
  let h6 = (r(s1, 1045) << 8) | r(s1, 1046) in
  let h7 = (r(s1, 1047) << 8) | r(s1, 1048) in
  let idx = r(s1, 1552) in
  idx > 6 ? set_err(s1, 11) :
  let s2 = w(s1, 1600 + idx, h6) in
  let s3 = w(s2, 1600 + idx + 1, h7) in
  w(s3, 1552, idx + 2);

fn ipv6_maybe_push(s:ints) -> ints =
  r(s, 1551) > 0 ? ipv6_push_group(s) : s;

fn ipv6_maybe_v4(s:ints, has_v4:int, v4_off:int, v4_len:int) -> ints =
  has_v4 == 1 ? parse_ipv6_v4_tail(s, v4_off, v4_len) : s;

fn ipv6_maybe_expand(s:ints) -> ints =
  r(s, 1024) != 0 ? s : ipv6_expand(s, r(s, 1552), r(s, 1553));

fn ipv6_maybe_ssrf(s:ints) -> ints =
  r(s, 1024) != 0 ? s : check_ipv6_ssrf(w(s, 1033, 3));

fn parse_ipv6_hex_part(s:ints, off:int, hlen:int, has_v4:int, v4_off:int, v4_len:int) -> ints =
  ipv6_maybe_ssrf(
    ipv6_maybe_expand(
      ipv6_maybe_v4(
        ipv6_maybe_push(
          iterate(ipv6_scan_step, hlen, s, off)),
        has_v4, v4_off, v4_len)));

fn parse_ipv6(s:ints, off:int, len:int) -> ints =
  len < 2 ? set_err(s, 11) :
  let s0 = zero_range(s, 1600, 16) in
  let s1 = w(w(w(w(w(w(s0, 1550, 0), 1551, 0), 1552, 0), 1553, -1), 1554, 0), 1556, -1) in
  let s2 = iterate(ipv6_find_dot_step, len, s1, off) in
  let dpos = r(s2, 1556) in
  dpos == -1 ? parse_ipv6_hex_part(s2, off, len, 0, 0, 0) :
  let s3 = iterate(ipv6_find_last_colon_before_dot_step, dpos, w(s2, 1558, -1), off) in
  let lc = r(s3, 1558) in
  lc < 0 ? set_err(s3, 11) :
  parse_ipv6_hex_part(s3, off, lc + 1, 1, off + lc + 1, len - lc - 1);

// ---------------------------------------------------------------------------
// Host dispatcher: [IPv6], IPv4, integer-IP/hex-IP obfuscation, reg-name
// ---------------------------------------------------------------------------
fn regname_chk_step(s:ints, i:int, off:int) -> ints =
  is_regname_char(b(s, off + i)) == 1 ? s : set_err(s, 9);

fn count_dots_step(s:ints, i:int, off:int) -> ints =
  b(s, off + i) == 46 ? w(s, 1547, r(s, 1547) + 1) : s;

fn parse_regname_or_ipv4(s:ints, off:int, len:int) -> ints =
  is_hex_int_ip(s, off, len) == 1 ? set_block(w(s, 1033, 1), 11) :
  let s1 = is_all_digits(s, off, len) in
  r(s1, 1544) == 0 ?
    let s2 = iterate(count_dots_step, len, w(s1, 1547, 0), off) in
    r(s2, 1547) == 3 ? parse_ipv4_dotted(s2, off, len) :
    set_block(w(s2, 1033, 1), 11) :
  let s2 = iterate(regname_chk_step, len, s1, off) in
  let s3 = validate_pct(w(s2, 1033, 1), off, len) in
  is_localhost_name(s3, off, len) == 1 ? set_block(s3, 6) : s3;

fn parse_host_and_port(s:ints, off:int, len:int) -> ints =
  len <= 0 ? set_err(s, 8) :
  b(s, off) == 91 ?
    let s1 = find1(s, off, len, 93, 1538) in
    let rb = r(s1, 1538) in
    rb <= 1 ? set_err(s1, 11) :
    let s2 = parse_ipv6(w(w(s1, 1031, off + 1), 1032, rb - 1), off + 1, rb - 1) in
    rb + 1 == len ? s2 :
    b(s2, off + rb + 1) != 58 ? set_err(s2, 9) :
    parse_port(s2, off + rb + 2, len - rb - 2) :
  let s1 = find1(s, off, len, 58, 1538) in
  let cp = r(s1, 1538) in
  cp == -1 ? parse_regname_or_ipv4(w(w(s1, 1031, off), 1032, len), off, len) :
  let s2 = parse_regname_or_ipv4(w(w(s1, 1031, off), 1032, cp), off, cp) in
  parse_port(s2, off + cp + 1, len - cp - 1);

// ---------------------------------------------------------------------------
// Authority parser: optional userinfo@host[:port]
// ---------------------------------------------------------------------------
fn parse_authority(s:ints, off:int, len:int) -> ints =
  len <= 0 ? set_err(s, 8) :
  let s1 = find_last_at(s, off, len, 1537) in
  let ap = r(s1, 1537) in
  ap == -1 ? parse_host_and_port(s1, off, len) :
  let s2 = set_block(w(w(w(s1, 1028, 1), 1029, off), 1030, ap), 3) in
  parse_host_and_port(s2, ap + 1, len - ap - 1);

// ---------------------------------------------------------------------------
// RFC 3986 path dot-segment normalization -> s[2048..3071]
// Stack in s[1664..1727]: (off, len) pairs, depth in s[1560]
// ---------------------------------------------------------------------------
fn is_dot(s:ints, off:int, len:int) -> int =
  (len == 1 && b(s, off) == 46) ? 1 : 0;

fn is_dotdot(s:ints, off:int, len:int) -> int =
  (len == 2 && b(s, off) == 46 && b(s, off + 1) == 46) ? 1 : 0;

fn seg_push_or_pop(s:ints, seg_off:int, seg_len:int) -> ints =
  seg_len == 0 ? s :
  is_dot(s, seg_off, seg_len) == 1 ? s :
  is_dotdot(s, seg_off, seg_len) == 1 ?
    (r(s, 1560) > 0 ? w(s, 1560, r(s, 1560) - 1) : s) :
  let d = r(s, 1560) in
  d >= 32 ? set_err(s, 12) :
  w(w(w(s, 1664 + d * 2, seg_off), 1664 + d * 2 + 1, seg_len), 1560, d + 1);

fn path_split_step(s:ints, i:int, off:int) -> ints =
  let c = b(s, off + i) in
  c == 47 ?
    let start = r(s, 1561) in
    let slen = i - start in
    w(seg_push_or_pop(s, off + start, slen), 1561, i + 1) : s;

fn emit_seg_step(s:ints, i:int) -> ints =
  let seg_off = r(s, 1664 + i * 2) in
  let seg_len = r(s, 1664 + i * 2 + 1) in
  let pos = r(s, 1562) in
  (pos + 1 + seg_len >= 1020) ? set_err(s, 12) :
  let s1 = w(s, 2048 + pos, 47) in
  let s2 = copy_bytes(s1, seg_off, 2048 + pos + 1, seg_len) in
  w(s2, 1562, pos + 1 + seg_len);

fn normalize_path(s:ints, off:int, len:int) -> ints =
  let s0 = w(w(w(s, 1560, 0), 1561, 0), 1562, 0) in
  len <= 0 ? w(w(s0, 2048, 47), 1038, 1) :
  let s1 = iterate(path_split_step, len, s0, off) in
  let last_start = r(s1, 1561) in
  let s2 = seg_push_or_pop(s1, off + last_start, len - last_start) in
  let depth = r(s2, 1560) in
  depth == 0 ? w(w(s2, 2048, 47), 1038, 1) :
  let s3 = iterate(emit_seg_step, depth, s2) in
  w(s3, 1038, r(s3, 1562));

// ---------------------------------------------------------------------------
// Path, query, fragment splitter & percent-encoding validation
// ---------------------------------------------------------------------------
fn parse_pqf(s:ints, off:int, len:int) -> ints =
  let s1 = find1(s, off, len, 35, 1565) in
  let fpos = r(s1, 1565) in
  let pq_len = fpos == -1 ? len : fpos in
  let s2 = fpos == -1 ? s1 :
    validate_pct(w(w(w(s1, 1042, 1), 1043, off + fpos + 1), 1044, len - fpos - 1),
                 off + fpos + 1, len - fpos - 1) in
  let s3 = find1(s2, off, pq_len, 63, 1566) in
  let qpos = r(s3, 1566) in
  let p_len = qpos == -1 ? pq_len : qpos in
  let s4 = qpos == -1 ? s3 :
    validate_pct(w(w(w(s3, 1039, 1), 1040, off + qpos + 1), 1041, pq_len - qpos - 1),
                 off + qpos + 1, pq_len - qpos - 1) in
  let s5 = validate_pct(w(w(s4, 1036, off), 1037, p_len), off, p_len) in
  normalize_path(s5, off, p_len);

// ---------------------------------------------------------------------------
// Top-level RFC 3986 URL parser + SSRF guard entry
// ---------------------------------------------------------------------------
fn parse_url_with_auth(s:ints, auth_off:int, rem_len:int) -> ints =
  let s1 = find_auth_end(s, auth_off, rem_len, 1539) in
  let ae = r(s1, 1539) in
  let auth_len = ae == -1 ? rem_len : ae in
  let s2 = parse_authority(s1, auth_off, auth_len) in
  ae == -1 ? normalize_path(s2, auth_off + auth_len, 0) :
  parse_pqf(s2, auth_off + ae, rem_len - ae);

fn parse_url_core(s:ints, base:int, n:int) -> ints =
  let s1 = parse_scheme(s, base, n) in
  r(s1, 1024) != 0 ? set_block(s1, 1) :
  let slen = r(s1, 1026) in
  let after_colon = base + slen + 1 in
  let rem = n - slen - 1 in
  (rem >= 2 && b(s1, after_colon) == 47 && b(s1, after_colon + 1) == 47) ?
    parse_url_with_auth(s1, after_colon + 2, rem - 2) :
  set_block(set_err(s1, 5), 1);

fn parse_url(s:ints, base:int, n:int) -> ints =
  let s0 = zero_range(s, 1024, 48) in
  n <= 0 ? set_block(set_err(s0, 1), 1) :
  let s1 = prescan(s0, base, n) in
  r(s1, 1024) != 0 ? s1 :
  let s2 = parse_url_core(s1, base, n) in
  r(s2, 1024) != 0 ? set_block(s2, r(s2, 1050) == 0 ? 1 : r(s2, 1050)) : s2;

// ---------------------------------------------------------------------------
// Check recording helper: checks 1..20 (RFC), 21..40 (SSRF)
// ---------------------------------------------------------------------------
fn rec(s:ints, id:int, ok:int) -> ints =
  let s1 = w(s, 7944 + id - 1, ok) in
  let s2 = w(s1, 7937, r(s1, 7937) + ok) in
  let s3 = w(s2, 7938, r(s2, 7938) + 1) in
  ok == 0 ? w(s3, 7939, id) : s3;

// Tiny byte writers to build test URLs linearly in s[0..]
fn p1(s:ints, i:int, a:int) -> ints = w(s, i, a);
fn p4(s:ints, i:int, a:int, b1:int, c:int, d:int) -> ints =
  w(w(w(w(s, i, a), i + 1, b1), i + 2, c), i + 3, d);
fn p_http(s:ints, i:int) -> ints =
  p4(p4(s, i, 104, 116, 116, 112), i + 4, 58, 47, 47, 0);
fn p_https(s:ints, i:int) -> ints =
  w(p4(p4(s, i, 104, 116, 116, 112), i + 4, 115, 58, 47, 47), i + 8, 0);
fn p_ex(s:ints, i:int) -> ints =
  w(w(w(p4(p4(s, i, 101, 120, 97, 109), i + 4, 112, 108, 101, 46), i + 8, 99), i + 9, 111), i + 10, 109);
fn p_https_ex(s:ints, i:int) -> ints =
  p_ex(p_https(s, i), i + 8);
fn p_http_ex(s:ints, i:int) -> ints =
  p_ex(p_http(s, i), i + 7);
fn p_127(s:ints, i:int) -> ints =
  w(p4(p4(s, i, 49, 50, 55, 46), i + 4, 48, 46, 48, 46), i + 8, 49);
fn p_localhost(s:ints, i:int) -> ints =
  w(p4(p4(s, i, 108, 111, 99, 97), i + 4, 108, 104, 111, 115), i + 8, 116);

// ---------------------------------------------------------------------------
// RFC 3986 Parsing, Normalization & Percent-Encoding Checks (1..20)
// ---------------------------------------------------------------------------
// 1: Basic https://example.com
fn chk_01(s:ints) -> ints =
  let a = parse_url(p_https_ex(s, 0), 0, 19) in
  rec(a, 1, (r(a, 1024) == 0 && r(a, 1027) == 2 && r(a, 1033) == 1 && r(a, 1049) == 0) ? 1 : 0);

// 2: Basic http://example.com:8080/a/b
fn chk_02(s:ints) -> ints =
  let s1 = p_http_ex(s, 0) in
  let s2 = p4(p4(s1, 18, 58, 56, 48, 56), 22, 48, 47, 97, 47) in
  let a = parse_url(w(s2, 26, 98), 0, 27) in
  rec(a, 2, (r(a, 1024) == 0 && r(a, 1027) == 1 && r(a, 1034) == 1 && r(a, 1035) == 8080 && r(a, 1038) == 4 && r(a, 1049) == 0) ? 1 : 0);

// 3: Uppercase scheme HTTPS://example.com
fn chk_03(s:ints) -> ints =
  let s1 = p_ex(p4(p4(s, 0, 72, 84, 84, 80), 4, 83, 58, 47, 47), 8) in
  let a = parse_url(s1, 0, 19) in
  rec(a, 3, (r(a, 1024) == 0 && r(a, 1027) == 2 && r(a, 1049) == 0) ? 1 : 0);

// 4: Query and fragment parsing https://example.com/p?k=v#f
fn chk_04(s:ints) -> ints =
  let s1 = p4(p4(p_https_ex(s, 0), 19, 47, 112, 63, 107), 23, 61, 118, 35, 102) in
  let a = parse_url(s1, 0, 27) in
  rec(a, 4, (r(a, 1024) == 0 && r(a, 1039) == 1 && r(a, 1041) == 3 && r(a, 1042) == 1 && r(a, 1044) == 1) ? 1 : 0);

// 5: Fragment only https://example.com/p#sec
fn chk_05(s:ints) -> ints =
  let s1 = p4(p_https_ex(s, 0), 19, 47, 112, 35, 115) in
  let a = parse_url(w(w(s1, 23, 101), 24, 99), 0, 25) in
  rec(a, 5, (r(a, 1024) == 0 && r(a, 1039) == 0 && r(a, 1042) == 1 && r(a, 1044) == 3) ? 1 : 0);

// 6: Dot-segment normalization /a/b/c/./../../g -> /a/g
fn chk_06(s:ints) -> ints =
  let s1 = p4(p4(p4(p_https_ex(s, 0), 19, 47, 97, 47, 98), 23, 47, 99, 47, 46), 27, 47, 46, 46, 47) in
  let a = parse_url(p4(s1, 31, 46, 46, 47, 103), 0, 35) in
  rec(a, 6, (r(a, 1024) == 0 && r(a, 1038) == 4 && b(a, 2048) == 47 && b(a, 2049) == 97 && b(a, 2050) == 47 && b(a, 2051) == 103) ? 1 : 0);

// 7: Leading dot-dot clamping /../../x -> /x
fn chk_07(s:ints) -> ints =
  let s1 = p4(p4(p_https_ex(s, 0), 19, 47, 46, 46, 47), 23, 46, 46, 47, 120) in
  let a = parse_url(s1, 0, 27) in
  rec(a, 7, (r(a, 1024) == 0 && r(a, 1038) == 2 && b(a, 2048) == 47 && b(a, 2049) == 120) ? 1 : 0);

// 8: Empty path normalizes to /
fn chk_08(s:ints) -> ints =
  let a = parse_url(p_https_ex(s, 0), 0, 19) in
  rec(a, 8, (r(a, 1024) == 0 && r(a, 1038) == 1 && b(a, 2048) == 47) ? 1 : 0);

// 9: Valid percent-encoding in path /a%20b
fn chk_09(s:ints) -> ints =
  let s1 = p4(p_https_ex(s, 0), 19, 47, 97, 37, 50) in
  let a = parse_url(w(w(s1, 23, 48), 24, 98), 0, 25) in
  rec(a, 9, (r(a, 1024) == 0 && r(a, 1049) == 0) ? 1 : 0);

// 10: Invalid percent-encoding %ZZ rejected
fn chk_10(s:ints) -> ints =
  let s1 = p4(p_https_ex(s, 0), 19, 47, 37, 90, 90) in
  let a = parse_url(s1, 0, 23) in
  rec(a, 10, (r(a, 1024) == 6 && r(a, 1049) == 1) ? 1 : 0);

// 11: Truncated percent-encoding /a%2 rejected
fn chk_11(s:ints) -> ints =
  let s1 = p4(p_https_ex(s, 0), 19, 47, 97, 37, 50) in
  let a = parse_url(s1, 0, 23) in
  rec(a, 11, (r(a, 1024) == 6 && r(a, 1049) == 1) ? 1 : 0);

// 12: Public IPv4 http://93.184.216.34/ ALLOWED
fn chk_12(s:ints) -> ints =
  let s1 = p4(p4(p_http(s, 0), 7, 57, 51, 46, 49), 11, 56, 52, 46, 50) in
  let a = parse_url(p4(w(s1, 15, 49), 16, 54, 46, 51, 52), 0, 20) in
  rec(a, 12, (r(a, 1024) == 0 && r(a, 1033) == 2 && r(a, 1045) == 93 && r(a, 1048) == 34 && r(a, 1049) == 0) ? 1 : 0);

// 13: Public bracketed IPv6 https://[2606:2800:220:1:248:1893:25c8:1946]/ ALLOWED
fn chk_13(s:ints) -> ints =
  let s1 = p4(p4(p4(p_https(s, 0), 8, 91, 50, 54, 48), 12, 54, 58, 50, 56), 16, 48, 48, 58, 49) in
  let s2 = p4(p4(s1, 20, 58, 58, 49, 93), 24, 47, 111, 107, 0) in
  let a = parse_url(s2, 0, 27) in
  rec(a, 13, (r(a, 1024) == 0 && r(a, 1033) == 3 && r(a, 1600) == 9734 && r(a, 1607) == 1 && r(a, 1049) == 0) ? 1 : 0);

// 14: Invalid port 0 rejected
fn chk_14(s:ints) -> ints =
  let s1 = w(w(p_https_ex(s, 0), 19, 58), 20, 48) in
  let a = parse_url(s1, 0, 21) in
  rec(a, 14, (r(a, 1024) == 7 && r(a, 1049) == 1) ? 1 : 0);

// 15: Invalid port 65536 rejected
fn chk_15(s:ints) -> ints =
  let s1 = p4(w(w(p_https_ex(s, 0), 19, 58), 20, 54), 21, 53, 53, 51, 54) in
  let a = parse_url(s1, 0, 25) in
  rec(a, 15, (r(a, 1024) == 7 && r(a, 1049) == 1) ? 1 : 0);

// 16: Non-digit port :80a rejected
fn chk_16(s:ints) -> ints =
  let s1 = p4(p_https_ex(s, 0), 19, 58, 56, 48, 97) in
  let a = parse_url(s1, 0, 23) in
  rec(a, 16, (r(a, 1024) == 7 && r(a, 1049) == 1) ? 1 : 0);

// 17: Empty URL rejected
fn chk_17(s:ints) -> ints =
  let a = parse_url(s, 0, 0) in
  rec(a, 17, (r(a, 1024) == 1 && r(a, 1049) == 1) ? 1 : 0);

// 18: Missing authority https:// rejected
fn chk_18(s:ints) -> ints =
  let a = parse_url(p_https(s, 0), 0, 8) in
  rec(a, 18, (r(a, 1024) == 8 && r(a, 1049) == 1) ? 1 : 0);

// 19: Invalid IPv4 octet 999.1.2.3 rejected
fn chk_19(s:ints) -> ints =
  let s1 = p4(p4(p_http(s, 0), 7, 57, 57, 57, 46), 11, 49, 46, 50, 46) in
  let a = parse_url(w(s1, 15, 51), 0, 16) in
  rec(a, 19, (r(a, 1024) == 10 && r(a, 1049) == 1) ? 1 : 0);

// 20: Bad scheme starting with digit 1http://example.com rejected
fn chk_20(s:ints) -> ints =
  let s1 = p_http_ex(w(s, 0, 49), 1) in
  let a = parse_url(s1, 0, 19) in
  rec(a, 20, (r(a, 1024) == 4 && r(a, 1049) == 1) ? 1 : 0);

// ---------------------------------------------------------------------------
// SSRF Security Policy Checks (21..40)
// ---------------------------------------------------------------------------
// 21: Block 127.0.0.1 loopback
fn chk_21(s:ints) -> ints =
  let a = parse_url(p_127(p_http(s, 0), 7), 0, 16) in
  rec(a, 21, (r(a, 1049) == 1 && r(a, 1050) == 9) ? 1 : 0);

// 22: Block 10.0.0.1 private
fn chk_22(s:ints) -> ints =
  let s1 = p4(p4(p_http(s, 0), 7, 49, 48, 46, 48), 11, 46, 48, 46, 49) in
  let a = parse_url(s1, 0, 15) in
  rec(a, 22, (r(a, 1049) == 1 && r(a, 1050) == 7) ? 1 : 0);

// 23: Block 172.16.0.1 private
fn chk_23(s:ints) -> ints =
  let s1 = p4(p4(p_http(s, 0), 7, 49, 55, 50, 46), 11, 49, 54, 46, 48) in
  let a = parse_url(w(w(s1, 15, 46), 16, 49), 0, 17) in
  rec(a, 23, (r(a, 1049) == 1 && r(a, 1050) == 7) ? 1 : 0);

// 24: Allow 172.32.0.1 (outside 172.16.0.0/12)
fn chk_24(s:ints) -> ints =
  let s1 = p4(p4(p_http(s, 0), 7, 49, 55, 50, 46), 11, 51, 50, 46, 48) in
  let a = parse_url(w(w(s1, 15, 46), 16, 49), 0, 17) in
  rec(a, 24, (r(a, 1024) == 0 && r(a, 1049) == 0) ? 1 : 0);

// 25: Block 192.168.1.1 private
fn chk_25(s:ints) -> ints =
  let s1 = p4(p4(p_http(s, 0), 7, 49, 57, 50, 46), 11, 49, 54, 56, 46) in
  let a = parse_url(w(w(w(s1, 15, 49), 16, 46), 17, 49), 0, 18) in
  rec(a, 25, (r(a, 1049) == 1 && r(a, 1050) == 7) ? 1 : 0);

// 26: Block 169.254.169.254 cloud metadata
fn chk_26(s:ints) -> ints =
  let s1 = p4(p4(p_http(s, 0), 7, 49, 54, 57, 46), 11, 50, 53, 52, 46) in
  let s2 = p4(p4(s1, 15, 49, 54, 57, 46), 19, 50, 53, 52, 0) in
  let a = parse_url(s2, 0, 22) in
  rec(a, 26, (r(a, 1049) == 1 && r(a, 1050) == 8) ? 1 : 0);

// 27: Block 0.0.0.0/8 unspecified
fn chk_27(s:ints) -> ints =
  let s1 = p4(p4(p_http(s, 0), 7, 48, 46, 48, 46), 11, 48, 46, 48, 0) in
  let a = parse_url(s1, 0, 14) in
  rec(a, 27, (r(a, 1049) == 1 && r(a, 1050) == 10) ? 1 : 0);

// 28: Block IPv6 [::1] loopback
fn chk_28(s:ints) -> ints =
  let s1 = p4(w(p_http(s, 0), 7, 91), 8, 58, 58, 49, 93) in
  let a = parse_url(s1, 0, 12) in
  rec(a, 28, (r(a, 1024) == 0 && r(a, 1033) == 3 && r(a, 1049) == 1 && r(a, 1050) == 12) ? 1 : 0);

// 29: Block IPv6 [fc00::1] ULA
fn chk_29(s:ints) -> ints =
  let s1 = p4(p4(p_http(s, 0), 7, 91, 102, 99, 48), 11, 48, 58, 58, 49) in
  let a = parse_url(w(s1, 15, 93), 0, 16) in
  rec(a, 29, (r(a, 1024) == 0 && r(a, 1049) == 1 && r(a, 1050) == 12) ? 1 : 0);

// 30: Block IPv6 [fe80::1] link-local
fn chk_30(s:ints) -> ints =
  let s1 = p4(p4(p_http(s, 0), 7, 91, 102, 101, 56), 11, 48, 58, 58, 49) in
  let a = parse_url(w(s1, 15, 93), 0, 16) in
  rec(a, 30, (r(a, 1024) == 0 && r(a, 1049) == 1 && r(a, 1050) == 12) ? 1 : 0);

// 31: Block IPv4-mapped IPv6 [::ffff:127.0.0.1]
fn chk_31(s:ints) -> ints =
  let s1 = p4(p4(p_http(s, 0), 7, 91, 58, 58, 102), 11, 102, 102, 102, 58) in
  let a = parse_url(w(p_127(s1, 15), 24, 93), 0, 25) in
  rec(a, 31, (r(a, 1024) == 0 && r(a, 1049) == 1 && r(a, 1050) == 13) ? 1 : 0);

// 32: Block decimal integer IP http://2130706433
fn chk_32(s:ints) -> ints =
  let s1 = p4(p4(p_http(s, 0), 7, 50, 49, 51, 48), 11, 55, 48, 54, 52) in
  let a = parse_url(w(w(s1, 15, 51), 16, 51), 0, 17) in
  rec(a, 32, (r(a, 1049) == 1 && r(a, 1050) == 11) ? 1 : 0);

// 33: Block hex integer IP http://0x7f000001
fn chk_33(s:ints) -> ints =
  let s1 = p4(p4(p_http(s, 0), 7, 48, 120, 55, 102), 11, 48, 48, 48, 48) in
  let a = parse_url(w(w(s1, 15, 48), 16, 49), 0, 17) in
  rec(a, 33, (r(a, 1049) == 1 && r(a, 1050) == 11) ? 1 : 0);

// 34: Block octal IPv4 http://0177.0.0.1
fn chk_34(s:ints) -> ints =
  let s1 = p4(p4(p_http(s, 0), 7, 48, 49, 55, 55), 11, 46, 48, 46, 48) in
  let a = parse_url(w(w(s1, 15, 46), 16, 49), 0, 17) in
  rec(a, 34, (r(a, 1049) == 1 && r(a, 1050) == 11) ? 1 : 0);

// 35: Block userinfo @ spoofing http://example.com@127.0.0.1
fn chk_35(s:ints) -> ints =
  let s1 = p_127(w(p_http_ex(s, 0), 18, 64), 19) in
  let a = parse_url(s1, 0, 28) in
  rec(a, 35, (r(a, 1028) == 1 && r(a, 1049) == 1 && r(a, 1050) == 3) ? 1 : 0);

// 36: Block CRLF injection in URL
fn chk_36(s:ints) -> ints =
  let s1 = p4(p_https_ex(s, 0), 19, 47, 13, 10, 97) in
  let a = parse_url(s1, 0, 23) in
  rec(a, 36, (r(a, 1024) == 2 && r(a, 1049) == 1 && r(a, 1050) == 4) ? 1 : 0);

// 37: Block NUL byte in URL
fn chk_37(s:ints) -> ints =
  let s1 = w(w(p_https_ex(s, 0), 19, 47), 20, 0) in
  let a = parse_url(s1, 0, 21) in
  rec(a, 37, (r(a, 1024) == 2 && r(a, 1049) == 1 && r(a, 1050) == 4) ? 1 : 0);

// 38: Block backslash confusion https://example.com\@127.0.0.1
fn chk_38(s:ints) -> ints =
  let s1 = w(p_https_ex(s, 0), 19, 92) in
  let a = parse_url(p_127(w(s1, 20, 64), 21), 0, 30) in
  rec(a, 38, (r(a, 1024) == 3 && r(a, 1049) == 1 && r(a, 1050) == 5) ? 1 : 0);

// 39: Block non-http schemes: file://, gopher://, javascript:
fn chk_39(s:ints) -> ints =
  let f1 = p4(p4(s, 0, 102, 105, 108, 101), 4, 58, 47, 47, 47) in
  let a1 = parse_url(f1, 0, 8) in
  let ok1 = (r(a1, 1049) == 1 && r(a1, 1050) == 2) ? 1 : 0 in
  let g1 = p4(p4(a1, 0, 103, 111, 112, 104), 4, 101, 114, 58, 47) in
  let a2 = parse_url(w(g1, 8, 47), 0, 9) in
  let ok2 = (r(a2, 1049) == 1 && r(a2, 1050) == 2) ? 1 : 0 in
  let j1 = p4(p4(a2, 0, 106, 97, 118, 97), 4, 115, 99, 114, 105) in
  let a3 = parse_url(w(w(w(j1, 8, 112), 9, 116), 10, 58), 0, 11) in
  let ok3 = (r(a3, 1049) == 1 && r(a3, 1050) == 2) ? 1 : 0 in
  rec(a3, 39, (ok1 == 1 && ok2 == 1 && ok3 == 1) ? 1 : 0);

// 40: Block localhost & *.localhost reg-names
fn chk_40(s:ints) -> ints =
  let a1 = parse_url(p_localhost(p_http(s, 0), 7), 0, 16) in
  let ok1 = (r(a1, 1049) == 1 && r(a1, 1050) == 6) ? 1 : 0 in
  let s2 = p_localhost(p4(p_http(a1, 0), 7, 97, 46, 0, 0), 9) in
  let a2 = parse_url(s2, 0, 18) in
  let ok2 = (r(a2, 1049) == 1 && r(a2, 1050) == 6) ? 1 : 0 in
  rec(a2, 40, (ok1 == 1 && ok2 == 1) ? 1 : 0);

// ---------------------------------------------------------------------------
// Summary & Entry Point
// ---------------------------------------------------------------------------
fn sum_range_step(s:ints, i:int, base:int, dst:int) -> ints =
  w(s, dst, r(s, dst) + r(s, base + i));

fn run_rfc_a(s:ints) -> ints =
  chk_10(chk_09(chk_08(chk_07(chk_06(chk_05(chk_04(chk_03(chk_02(chk_01(s))))))))));

fn run_rfc_b(s:ints) -> ints =
  chk_20(chk_19(chk_18(chk_17(chk_16(chk_15(chk_14(chk_13(chk_12(chk_11(s))))))))));

fn run_ssrf_a(s:ints) -> ints =
  chk_30(chk_29(chk_28(chk_27(chk_26(chk_25(chk_24(chk_23(chk_22(chk_21(s))))))))));

fn run_ssrf_b(s:ints) -> ints =
  chk_40(chk_39(chk_38(chk_37(chk_36(chk_35(chk_34(chk_33(chk_32(chk_31(s))))))))));

fn finish(s:ints) -> ints =
  let s1 = iterate(sum_range_step, 20, w(s, 1598, 0), 7944, 1598) in
  let s2 = iterate(sum_range_step, 20, w(s1, 1597, 0), 7964, 1597) in
  let rfc_ok = r(s2, 1598) == 20 ? 1 : 0 in
  let ssrf_ok = r(s2, 1597) == 20 ? 1 : 0 in
  let passed = r(s2, 1598) + r(s2, 1597) in
  let total = 40 in
  let ok = (passed == 40 && rfc_ok == 1 && ssrf_ok == 1) ? 1 : 0 in
  w(w(w(w(w(w(w(s2, 7936, ok), 7937, passed), 7938, total), 7940, rfc_ok), 7941, ssrf_ok), 7942, 1), 7943, 1431456851);

fn main(s:ints) -> ints =
  finish(run_ssrf_b(run_ssrf_a(run_rfc_b(run_rfc_a(zero_range(s, 7936, 48))))));
