// Standalone Pure-GS Zero-Libc RFC 959 / RFC 2428 / RFC 4217 FTP/FTPS
// Security Verifier (strict command allowlist, single/multi-line reply
// framing, PORT/EPRT/PASV/EPSV bounce-attack & SSRF guard, strict FTPS
// AUTH TLS -> PBSZ 0 -> PROT P policy state machine).
// Subsystem: selfhost-pure-gs/integrations/ftp-ftps-guard-pure-gs/ftp_ftps_guard_pure_gs_gate.{gs,elf}
// Compiler: gs_driver_p3.elf --det-compile <src> <out> --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
//
// Zero libc, deterministic, fail-closed. Pure iterate(...) loops (zero recursion)
// and STRICT single-use linear s:ints parameter passing per docs/PURE_GS_LINEAR_INTS_GUIDE.md.

// ---------------------------------------------------------------------------
// Low-level strict-linear helpers (zero multi-use let bindings on s:ints)
// ---------------------------------------------------------------------------
fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn zero_step(s:ints, i:int, base:int) -> ints = w(s, base + i, 0);
fn zero_range(s:ints, base:int, n:int) -> ints = iterate(zero_step, n, s, base);

fn wb(s:ints, p:int, a:int) -> ints = w(s, p, a & 255);
fn wb2(s:ints, p:int, a:int, b:int) -> ints = wb(wb(s, p, a), p + 1, b);
fn wb3(s:ints, p:int, a:int, b:int, c:int) -> ints = wb(wb2(s, p, a, b), p + 2, c);
fn wb4(s:ints, p:int, a:int, b:int, c:int, d:int) -> ints = wb(wb3(s, p, a, b, c), p + 3, d);

fn rec(s:ints, id:int, ok:int) -> ints =
  let pass = (ok == 1) ? 1 : 0 in
  let total = r(s, 7938) in
  let passed = r(s, 7937) in
  let last_fail = r(s, 7939) in
  w(w(w(w(s, 7943 + id, pass), 7938, total + 1), 7937, passed + pass), 7939, pass == 1 ? last_fail : id);

fn rec_zero(s:ints, id:int) -> ints = rec(s, id, r(s, 1024) == 0 ? 1 : 0);
fn rec_err(s:ints, id:int, code:int) -> ints = rec(s, id, r(s, 1024) == code ? 1 : 0);

// ---------------------------------------------------------------------------
// Character helpers
// ---------------------------------------------------------------------------
fn to_upper(c:int) -> int = (c >= 97 && c <= 122) ? (c - 32) : c;
fn is_digit(c:int) -> int = (c >= 48 && c <= 57) ? 1 : 0;

// ---------------------------------------------------------------------------
// Error codes (s[1024]):
//   0  OK
//   1  ERR_CTRL_INJECT        (NUL, bare LF/CR, embedded CRLF, or ctrl byte)
//   2  ERR_LENGTH             (empty or >256 bytes)
//   3  ERR_BAD_VERB           (command verb not in allowlist)
//   4  ERR_BAD_REPLY_CODE     (code outside 100..599, bad sep, or multi-line mismatch)
//   5  ERR_BAD_PORT_ADDR      (malformed PORT/EPRT/PASV/EPSV or octet >255)
//   6  ERR_PORT_BOUNDS        (port <1024 or >65535 in strict mode)
//   7  ERR_BOUNCE_MISMATCH    (data IP != peer control IP)
//   8  ERR_SSRF_IP            (loopback, metadata, RFC1918, 0/8, >=224)
//   9  ERR_FTPS_POLICY        (AUTH TLS -> PBSZ 0 -> PROT P policy violation)
//   10 ERR_MISSING_ARG        (required argument missing)
//
// State layout (s[1024..1071]):
//   1024 err_code        1025 len             1026 verb_id         1027 arg_start
//   1028 reply_code      1029 reply_code2     1030 ftps_state      1031 data_port
//   1032 ip0             1033 ip1             1034 ip2             1035 ip3
//   1036 peer0           1037 peer1           1038 peer2           1039 peer3
//   1040 scan_done       1041 scan_pos        1042 num_val         1043 num_digits
//   1044 num_end         1045 num_bad         1046 sep_char        1047 line_end
//   1048 reply_multi     1049 reply_closed    1050 cur_pos         1051 tmp_lim
//
// Region layout:
//   s[0..511]     : command or reply bytes (1 byte per word, & 255)
//   s[7936..7943] : summary (overall_ok, passed, total, last_fail, parse_ok, guard_ok, abi_ver=1, magic=1179926599)
//   s[7944..7985] : per-check flags 1..42
// ---------------------------------------------------------------------------

// Verb IDs:
//   1=USER, 2=PASS, 3=AUTH, 4=PBSZ, 5=PROT, 6=PASV, 7=EPSV,
//   8=PORT, 9=EPRT, 10=PWD, 11=LIST, 12=RETR, 13=STOR, 14=QUIT

fn eq_u3(s:ints, p:int, a:int, b:int, c:int) -> int =
  (to_upper(r(s, p)) == a && to_upper(r(s, p + 1)) == b && to_upper(r(s, p + 2)) == c) ? 1 : 0;

fn eq_u4(s:ints, p:int, a:int, b:int, c:int, d:int) -> int =
  (eq_u3(s, p, a, b, c) == 1 && to_upper(r(s, p + 3)) == d) ? 1 : 0;

fn classify_verb(s:ints, vlen:int) -> int =
  (vlen == 3 && eq_u3(s, 0, 80, 87, 68) == 1) ? 10 : // PWD
  ((vlen == 4 && eq_u4(s, 0, 85, 83, 69, 82) == 1) ? 1 : // USER
  ((vlen == 4 && eq_u4(s, 0, 80, 65, 83, 83) == 1) ? 2 : // PASS
  ((vlen == 4 && eq_u4(s, 0, 65, 85, 84, 72) == 1) ? 3 : // AUTH
  ((vlen == 4 && eq_u4(s, 0, 80, 66, 83, 90) == 1) ? 4 : // PBSZ
  ((vlen == 4 && eq_u4(s, 0, 80, 82, 79, 84) == 1) ? 5 : // PROT
  ((vlen == 4 && eq_u4(s, 0, 80, 65, 83, 86) == 1) ? 6 : // PASV
  ((vlen == 4 && eq_u4(s, 0, 69, 80, 83, 86) == 1) ? 7 : // EPSV
  ((vlen == 4 && eq_u4(s, 0, 80, 79, 82, 84) == 1) ? 8 : // PORT
  ((vlen == 4 && eq_u4(s, 0, 69, 80, 82, 84) == 1) ? 9 : // EPRT
  ((vlen == 4 && eq_u4(s, 0, 76, 73, 83, 84) == 1) ? 11 : // LIST
  ((vlen == 4 && eq_u4(s, 0, 82, 69, 84, 82) == 1) ? 12 : // RETR
  ((vlen == 4 && eq_u4(s, 0, 83, 84, 79, 82) == 1) ? 13 : // STOR
  ((vlen == 4 && eq_u4(s, 0, 81, 85, 73, 84) == 1) ? 14 : 0))))))))))))); // QUIT

fn set_peer(s:ints, a:int, b:int, c:int, d:int) -> ints =
  w(w(w(w(s, 1036, a), 1037, b), 1038, c), 1039, d);

fn is_ssrf_ip(a:int, b:int) -> int =
  (a == 0 || a == 127 || a == 10 || a >= 224) ? 1 :
  ((a == 169 && b == 254) ? 1 :
  ((a == 192 && b == 168) ? 1 :
  ((a == 172 && b >= 16 && b <= 31) ? 1 : 0)));

fn check_data_addr(s:ints, a:int, b:int, c:int, d:int, port:int, check_ip:int) -> ints =
  (a < 0 || a > 255 || b < 0 || b > 255 || c < 0 || c > 255 || d < 0 || d > 255) ?
    w(s, 1024, 5) :
  ((port < 1024 || port > 65535) ?
    w(s, 1024, 6) :
  ((check_ip == 1 && is_ssrf_ip(a, b) == 1) ?
    w(s, 1024, 8) :
  ((check_ip == 1 && (a != r(s, 1036) || b != r(s, 1037) || c != r(s, 1038) || d != r(s, 1039))) ?
    w(s, 1024, 7) :
   w(w(w(w(w(s, 1032, a), 1033, b), 1034, c), 1035, d), 1031, port))));

// ---------------------------------------------------------------------------
// Generic decimal integer reader (stops at non-digit or limit)
// ---------------------------------------------------------------------------
fn num_step(s:ints, i:int, start:int) -> ints =
  let lim = r(s, 1051) in
  let p = start + i in
  let ch = r(s, p) in
  (r(s, 1040) == 1) ? s :
  ((p >= lim || is_digit(ch) == 0) ? w(w(s, 1044, p), 1040, 1) :
   (r(s, 1043) >= 5 ? w(w(s, 1045, 1), 1040, 1) :
    w(w(s, 1042, r(s, 1042) * 10 + (ch - 48)), 1043, r(s, 1043) + 1)));

fn read_uint(s:ints, start:int, lim:int) -> ints =
  iterate(num_step, lim - start + 1,
    w(w(w(w(w(s, 1040, 0), 1042, 0), 1043, 0), 1044, start), 1051, lim), start);

fn read_oct_finish(s:ints, slot:int, expect_sep:int, lim:int) -> ints =
  let p = r(s, 1044) in
  let v = r(s, 1042) in
  let d = r(s, 1043) in
  (d == 0 || r(s, 1045) == 1 || v > 255) ? w(s, 1024, 5) :
  (expect_sep > 0 ? (
    (p >= lim || r(s, p) != expect_sep) ? w(s, 1024, 5) :
    w(w(s, slot, v), 1050, p + 1)
  ) : w(w(s, slot, v), 1050, p));

fn read_oct_into(s:ints, slot:int, expect_sep:int, lim:int) -> ints =
  (r(s, 1024) != 0) ? s :
  read_oct_finish(read_uint(s, r(s, 1050), lim), slot, expect_sep, lim);

// ---------------------------------------------------------------------------
// PORT / PASV tuple parser: h1,h2,h3,h4,p1,p2
// ---------------------------------------------------------------------------
fn parse_port_tuple_end(s:ints, end_ch:int, lim:int) -> ints =
  let p = r(s, 1050) in
  (r(s, 1024) != 0) ? s :
  ((end_ch > 0 && (p >= lim || r(s, p) != end_ch)) ? w(s, 1024, 5) :
   check_data_addr(s, r(s, 1032), r(s, 1033), r(s, 1034), r(s, 1035), r(s, 1048) * 256 + r(s, 1049), 1));

fn parse_port_tuple(s:ints, start:int, lim:int, end_ch:int) -> ints =
  let s0 = w(w(s, 1050, start), 1045, 0) in
  parse_port_tuple_end(
    read_oct_into(
      read_oct_into(
        read_oct_into(
          read_oct_into(
            read_oct_into(
              read_oct_into(s0, 1032, 44, lim),
            1033, 44, lim),
          1034, 44, lim),
        1035, 44, lim),
      1048, 44, lim),
    1049, 0, lim),
    end_ch, lim);

// ---------------------------------------------------------------------------
// EPRT parser: |1|h1.h2.h3.h4|port|
// ---------------------------------------------------------------------------
fn parse_eprt_port_end(s:ints, delim:int, lim:int) -> ints =
  let p = r(s, 1044) in
  let pv = r(s, 1042) in
  let pd = r(s, 1043) in
  (r(s, 1024) != 0) ? s :
  ((pd == 0 || r(s, 1045) == 1 || p >= lim || r(s, p) != delim) ? w(s, 1024, 5) :
   check_data_addr(s, r(s, 1032), r(s, 1033), r(s, 1034), r(s, 1035), pv, 1));

fn parse_eprt_after_ip(s:ints, delim:int, lim:int) -> ints =
  (r(s, 1024) != 0) ? s :
  parse_eprt_port_end(read_uint(w(s, 1045, 0), r(s, 1050), lim), delim, lim);

fn parse_eprt_arg(s:ints, start:int, lim:int) -> ints =
  let delim = r(s, start) in
  (start + 7 > lim || delim < 33 || delim > 126 || r(s, start + 1) != 49 || r(s, start + 2) != delim) ?
    w(s, 1024, 5) :
  parse_eprt_after_ip(
    read_oct_into(
      read_oct_into(
        read_oct_into(
          read_oct_into(w(w(s, 1050, start + 3), 1045, 0), 1032, 46, lim),
        1033, 46, lim),
      1034, 46, lim),
    1035, delim, lim),
    delim, lim);

// ---------------------------------------------------------------------------
// EPSV reply parser: 229 ... (|||port|)
// ---------------------------------------------------------------------------
fn find_lparen_step(s:ints, i:int, start:int) -> ints =
  let lim = r(s, 1051) in
  let p = start + i in
  (r(s, 1040) == 1) ? s :
  ((p >= lim || r(s, p) == 40) ? w(w(s, 1041, p), 1040, 1) : s);

fn parse_epsv_port_end(s:ints, lim:int) -> ints =
  let p = r(s, 1044) in
  let pv = r(s, 1042) in
  let pd = r(s, 1043) in
  (pd == 0 || r(s, 1045) == 1 || p + 1 >= lim || r(s, p) != 124 || r(s, p + 1) != 41) ?
    w(s, 1024, 5) :
  check_data_addr(s, 0, 0, 0, 0, pv, 0);

fn parse_epsv_after_lp(s:ints, lim:int) -> ints =
  let lp = r(s, 1041) in
  (lp + 6 > lim || r(s, lp) != 40 || r(s, lp + 1) != 124 || r(s, lp + 2) != 124 || r(s, lp + 3) != 124) ?
    w(s, 1024, 5) :
  parse_epsv_port_end(read_uint(w(s, 1045, 0), lp + 4, lim), lim);

fn parse_pasv_after_lp(s:ints, lim:int) -> ints =
  let lp = r(s, 1041) in
  (lp >= lim || r(s, lp) != 40) ? w(s, 1024, 5) :
  parse_port_tuple(s, lp + 1, lim, 41);

// ---------------------------------------------------------------------------
// Command framing validator + strict FTPS state machine
// ftps_state: 0=plaintext, 1=AUTH TLS, 2=PBSZ 0, 3=PROT P (protected)
// ---------------------------------------------------------------------------
fn cmd_ctrl_step(s:ints, i:int, body_len:int) -> ints =
  let c = r(s, i) in
  (r(s, 1024) != 0) ? s :
  ((c < 32 || c == 127) ? w(s, 1024, 1) : s);

fn find_sp_step(s:ints, i:int, body_len:int) -> ints =
  (r(s, 1040) == 1) ? s :
  ((i >= body_len || r(s, i) == 32) ? w(w(s, 1041, i), 1040, 1) : s);

fn cmd_dispatch(s:ints, body_len:int, strict_ftps:int) -> ints =
  let vlen = r(s, 1041) in
  let vid = classify_verb(s, vlen) in
  let has_arg = vlen < body_len ? 1 : 0 in
  let a = vlen + 1 in
  let alen = has_arg == 1 ? (body_len - a) : 0 in
  let fs = r(s, 1030) in
  (vid == 0) ? w(s, 1024, 3) :
  (vid == 8 ? (has_arg == 0 ? w(s, 1024, 10) : parse_port_tuple(w(s, 1026, vid), a, body_len, 0)) :
  (vid == 9 ? (has_arg == 0 ? w(s, 1024, 10) : parse_eprt_arg(w(s, 1026, vid), a, body_len)) :
  (vid == 3 ? (
    (alen == 3 && eq_u3(s, a, 84, 76, 83) == 1) ? w(w(s, 1026, vid), 1030, 1) :
    w(s, 1024, 9)
  ) :
  (vid == 4 ? (
    (fs >= 1 && alen == 1 && r(s, a) == 48) ? w(w(s, 1026, vid), 1030, 2) :
    w(s, 1024, 9)
  ) :
  (vid == 5 ? (
    (fs >= 2 && alen == 1 && to_upper(r(s, a)) == 80) ? w(w(s, 1026, vid), 1030, 3) :
    w(s, 1024, 9)
  ) :
  ((strict_ftps == 1 && (vid == 1 || vid == 2) && fs < 3) ? w(s, 1024, 9) :
  (((vid == 1 || vid == 2 || vid == 12 || vid == 13) && has_arg == 0) ? w(s, 1024, 10) :
   w(s, 1026, vid))))))));

fn cmd_after_ctrl(s:ints, body_len:int, strict_ftps:int) -> ints =
  (r(s, 1024) != 0) ? s :
  cmd_dispatch(iterate(find_sp_step, body_len + 1, w(w(s, 1040, 0), 1041, body_len), body_len), body_len, strict_ftps);

fn verify_cmd_inner(s:ints, len:int, strict_ftps:int) -> ints =
  (len < 5 || len > 256) ? w(s, 1024, 2) :
  ((r(s, len - 2) != 13 || r(s, len - 1) != 10) ? w(s, 1024, 1) :
   cmd_after_ctrl(iterate(cmd_ctrl_step, len - 2, s, len - 2), len - 2, strict_ftps));

fn verify_cmd(s:ints, len:int, strict_ftps:int) -> ints =
  verify_cmd_inner(w(w(s, 1024, 0), 1025, len), len, strict_ftps);

// ---------------------------------------------------------------------------
// Reply framing validator (single-line NNN <text>\r\n & multi-line NNN-...NNN )
// ---------------------------------------------------------------------------
fn parse_code3(s:ints, p:int) -> int =
  (is_digit(r(s, p)) == 1 && is_digit(r(s, p + 1)) == 1 && is_digit(r(s, p + 2)) == 1) ?
    ((r(s, p) - 48) * 100 + (r(s, p + 1) - 48) * 10 + (r(s, p + 2) - 48)) : 0;

fn find_crlf_step(s:ints, i:int, lim:int) -> ints =
  let p = r(s, 1050) + i in
  (r(s, 1040) == 1) ? s :
  ((p + 1 >= lim) ? w(w(s, 1047, lim), 1040, 1) :
  ((r(s, p) == 13 && r(s, p + 1) == 10) ? w(w(s, 1047, p), 1040, 1) : s));

fn reply_check_multiline(s:ints, len:int, code:int) -> ints =
  let le = r(s, 1047) in
  let l2 = le + 2 in
  (l2 + 6 > len) ? w(s, 1024, 4) :
  let c2 = parse_code3(s, l2) in
  ((c2 != code || r(s, l2 + 3) != 32) ? w(s, 1024, 4) : w(s, 1029, c2));

fn reply_after_code(s:ints, len:int) -> ints =
  let code = r(s, 1028) in
  let sep = r(s, 3) in
  (code < 100 || code > 599) ? w(s, 1024, 4) :
  (sep == 32 ? (
    code == 227 ? parse_pasv_after_lp(iterate(find_lparen_step, len, w(w(w(s, 1040, 0), 1041, len), 1051, len), 4), len - 2) :
    (code == 229 ? parse_epsv_after_lp(iterate(find_lparen_step, len, w(w(w(s, 1040, 0), 1041, len), 1051, len), 4), len - 2) : s)
  ) :
  (sep == 45 ? reply_check_multiline(iterate(find_crlf_step, len, w(w(w(s, 1040, 0), 1047, len), 1050, 0), len), len, code) :
   w(s, 1024, 4)));

fn verify_reply_inner(s:ints, len:int) -> ints =
  (len < 6 || len > 256) ? w(s, 1024, 4) :
  ((r(s, len - 2) != 13 || r(s, len - 1) != 10) ? w(s, 1024, 1) :
   reply_after_code(w(s, 1028, parse_code3(s, 0)), len));

fn verify_reply(s:ints, len:int) -> ints =
  verify_reply_inner(w(w(s, 1024, 0), 1025, len), len);

// ---------------------------------------------------------------------------
// Fixture writers (peer IP = 203.0.113.10)
// ---------------------------------------------------------------------------
fn init_peer(s:ints) -> ints =
  set_peer(w(zero_range(s, 0, 256), 1030, 0), 203, 0, 113, 10);

fn w_crlf(s:ints, p:int) -> ints = wb2(s, p, 13, 10);

// ---------------------------------------------------------------------------
// 42 Checks (14 verbs + 5 framing + 5 reply + 7 PORT/EPRT + 5 PASV/EPSV + 6 FTPS)
// ---------------------------------------------------------------------------
// 1..14 valid allowlisted commands (non-strict FTPS for USER/PASS here)
fn t01(s:ints) -> ints = rec_zero(verify_cmd(w_crlf(wb4(wb4(init_peer(s), 0, 85, 83, 69, 82), 4, 32, 102, 116, 112), 8), 10, 0), 1); // USER ftp
fn t02(s:ints) -> ints = rec_zero(verify_cmd(w_crlf(wb4(wb4(init_peer(s), 0, 80, 65, 83, 83), 4, 32, 115, 101, 99), 8), 10, 0), 2); // PASS sec
fn t03(s:ints) -> ints = rec_zero(verify_cmd(w_crlf(wb4(wb4(init_peer(s), 0, 65, 85, 84, 72), 4, 32, 84, 76, 83), 8), 10, 1), 3); // AUTH TLS
fn t04(s:ints) -> ints = rec_zero(verify_cmd(w_crlf(wb2(wb4(w(init_peer(s), 1030, 1), 0, 80, 66, 83, 90), 4, 32, 48), 6), 8, 1), 4); // PBSZ 0
fn t05(s:ints) -> ints = rec_zero(verify_cmd(w_crlf(wb2(wb4(w(init_peer(s), 1030, 2), 0, 80, 82, 79, 84), 4, 32, 80), 6), 8, 1), 5); // PROT P
fn t06(s:ints) -> ints = rec_zero(verify_cmd(w_crlf(wb4(init_peer(s), 0, 80, 65, 83, 86), 4), 6, 1), 6); // PASV
fn t07(s:ints) -> ints = rec_zero(verify_cmd(w_crlf(wb4(init_peer(s), 0, 69, 80, 83, 86), 4), 6, 1), 7); // EPSV
fn t08(s:ints) -> ints = rec_zero(verify_cmd(w_crlf(wb(wb4(wb4(wb4(wb4(wb4(init_peer(s), 0, 80, 79, 82, 84), 4, 32, 50, 48, 51), 8, 44, 48, 44, 49), 12, 49, 51, 44, 49), 16, 48, 44, 56, 44), 20, 48), 21), 23, 1), 8); // PORT 203,0,113,10,8,0
fn t09(s:ints) -> ints = rec_zero(verify_cmd(w_crlf(wb2(wb4(wb4(wb4(wb4(wb4(wb4(init_peer(s), 0, 69, 80, 82, 84), 4, 32, 124, 49, 124), 8, 50, 48, 51, 46), 12, 48, 46, 49, 49), 16, 51, 46, 49, 48), 20, 124, 50, 48, 52), 24, 56, 124), 26), 28, 1), 9); // EPRT |1|203.0.113.10|2048|
fn t10(s:ints) -> ints = rec_zero(verify_cmd(w_crlf(wb3(init_peer(s), 0, 80, 87, 68), 3), 5, 1), 10); // PWD
fn t11(s:ints) -> ints = rec_zero(verify_cmd(w_crlf(wb4(init_peer(s), 0, 76, 73, 83, 84), 4), 6, 1), 11); // LIST
fn t12(s:ints) -> ints = rec_zero(verify_cmd(w_crlf(wb2(wb4(init_peer(s), 0, 82, 69, 84, 82), 4, 32, 97), 6), 8, 1), 12); // RETR a
fn t13(s:ints) -> ints = rec_zero(verify_cmd(w_crlf(wb2(wb4(init_peer(s), 0, 83, 84, 79, 82), 4, 32, 98), 6), 8, 1), 13); // STOR b
fn t14(s:ints) -> ints = rec_zero(verify_cmd(w_crlf(wb4(init_peer(s), 0, 81, 85, 73, 84), 4), 6, 1), 14); // QUIT

// 15..19 framing rejects
fn t15(s:ints) -> ints = rec_err(verify_cmd(w_crlf(wb4(init_peer(s), 0, 83, 73, 84, 69), 4), 6, 1), 15, 3); // SITE
fn t16(s:ints) -> ints = rec_err(verify_cmd(w_crlf(wb4(init_peer(s), 0, 78, 79, 79, 80), 4), 6, 1), 16, 3); // NOOP
fn t17(s:ints) -> ints = rec_err(verify_cmd(wb(wb4(init_peer(s), 0, 81, 85, 73, 84), 4, 10), 5, 1), 17, 1); // bare LF
fn t18(s:ints) -> ints = rec_err(verify_cmd(w_crlf(wb3(wb3(wb4(init_peer(s), 0, 85, 83, 69, 82), 4, 32, 97, 13), 7, 10, 65, 66), 10), 12, 0), 18, 1); // embedded CRLF
fn t19(s:ints) -> ints = rec_err(verify_cmd(w_crlf(wb3(wb4(init_peer(s), 0, 85, 83, 69, 82), 4, 32, 0, 97), 7), 9, 0), 19, 1); // NUL byte

// 20..24 reply framing
fn t20(s:ints) -> ints = rec_zero(verify_reply(w_crlf(wb2(wb4(init_peer(s), 0, 50, 50, 48, 32), 4, 79, 75), 6), 8), 20); // 220 OK
fn t21(s:ints) -> ints = rec_zero(verify_reply(w_crlf(wb4(wb4(wb4(wb4(init_peer(s), 0, 50, 50, 48, 45), 4, 104, 105, 13, 10), 8, 50, 50, 48, 32), 12, 111, 107, 0, 0), 14), 16), 21); // 220-hi\r\n220 ok\r\n
fn t22(s:ints) -> ints = rec_err(verify_reply(w_crlf(wb2(wb4(init_peer(s), 0, 48, 57, 57, 32), 4, 79, 75), 6), 8), 22, 4); // 099
fn t23(s:ints) -> ints = rec_err(verify_reply(w_crlf(wb2(wb4(init_peer(s), 0, 54, 48, 48, 32), 4, 79, 75), 6), 8), 23, 4); // 600
fn t24(s:ints) -> ints = rec_err(verify_reply(w_crlf(wb4(wb4(wb4(wb4(init_peer(s), 0, 50, 50, 48, 45), 4, 104, 105, 13, 10), 8, 50, 53, 48, 32), 12, 111, 107, 0, 0), 14), 16), 24, 4); // 220-hi / 250 ok

// 25..31 PORT/EPRT bounce & SSRF
fn t25(s:ints) -> ints =
  // "PORT 203,0,113,10,8,0\r\n" (port 2048)
  rec_zero(verify_cmd(w_crlf(wb(wb4(wb4(wb4(wb4(wb4(init_peer(s), 0, 80, 79, 82, 84), 4, 32, 50, 48, 51), 8, 44, 48, 44, 49), 12, 49, 51, 44, 49), 16, 48, 44, 56, 44), 20, 48), 21), 23, 1), 25);
fn t26(s:ints) -> ints =
  // "EPRT |1|203.0.113.10|2048|\r\n"
  rec_zero(verify_cmd(w_crlf(wb2(wb4(wb4(wb4(wb4(wb4(wb4(init_peer(s), 0, 69, 80, 82, 84), 4, 32, 124, 49, 124), 8, 50, 48, 51, 46), 12, 48, 46, 49, 49), 16, 51, 46, 49, 48), 20, 124, 50, 48, 52), 24, 56, 124), 26), 28, 1), 26);
fn t27(s:ints) -> ints =
  // "PORT 203,0,113,10,0,21\r\n" (port 21 < 1024)
  rec_err(verify_cmd(w_crlf(wb2(wb4(wb4(wb4(wb4(wb4(init_peer(s), 0, 80, 79, 82, 84), 4, 32, 50, 48, 51), 8, 44, 48, 44, 49), 12, 49, 51, 44, 49), 16, 48, 44, 48, 44), 20, 50, 49), 22), 24, 1), 27, 6);
fn t28(s:ints) -> ints =
  // "PORT 198,51,100,5,8,0\r\n" (bounce: mismatch with peer 203.0.113.10)
  rec_err(verify_cmd(w_crlf(wb(wb4(wb4(wb4(wb4(wb4(init_peer(s), 0, 80, 79, 82, 84), 4, 32, 49, 57, 56), 8, 44, 53, 49, 44), 12, 49, 48, 48, 44), 16, 53, 44, 56, 44), 20, 48), 21), 23, 1), 28, 7);
fn t29(s:ints) -> ints =
  // "PORT 127,0,0,1,8,0\r\n" (loopback SSRF)
  rec_err(verify_cmd(w_crlf(wb2(wb4(wb4(wb4(wb4(init_peer(s), 0, 80, 79, 82, 84), 4, 32, 49, 50, 55), 8, 44, 48, 44, 48), 12, 44, 49, 44, 56), 16, 44, 48), 18), 20, 1), 29, 8);
fn t30(s:ints) -> ints =
  // "PORT 169,254,169,254,8,0\r\n" (metadata SSRF)
  rec_err(verify_cmd(w_crlf(wb4(wb4(wb4(wb4(wb4(wb4(init_peer(s), 0, 80, 79, 82, 84), 4, 32, 49, 54, 57), 8, 44, 50, 53, 52), 12, 44, 49, 54, 57), 16, 44, 50, 53, 52), 20, 44, 56, 44, 48), 24), 26, 1), 30, 8);
fn t31(s:ints) -> ints =
  // "PORT 10,0,0,1,8,0\r\n" (RFC1918 SSRF)
  rec_err(verify_cmd(w_crlf(wb(wb4(wb4(wb4(wb4(init_peer(s), 0, 80, 79, 82, 84), 4, 32, 49, 48, 44), 8, 48, 44, 48, 44), 12, 49, 44, 56, 44), 16, 48), 17), 19, 1), 31, 8);

// 32..36 PASV/EPSV checks
fn t32(s:ints) -> ints =
  // "227 (203,0,113,10,8,0)\r\n"
  rec_zero(verify_reply(w_crlf(wb2(wb4(wb4(wb4(wb4(wb4(init_peer(s), 0, 50, 50, 55, 32), 4, 40, 50, 48, 51), 8, 44, 48, 44, 49), 12, 49, 51, 44, 49), 16, 48, 44, 56, 44), 20, 48, 41), 22), 24), 32);
fn t33(s:ints) -> ints =
  // "229 (|||2048|)\r\n"
  rec_zero(verify_reply(w_crlf(wb2(wb4(wb4(wb4(init_peer(s), 0, 50, 50, 57, 32), 4, 40, 124, 124, 124), 8, 50, 48, 52, 56), 12, 124, 41), 14), 16), 33);
fn t34(s:ints) -> ints =
  // "227 (198,51,100,5,8,0)\r\n" (peer mismatch bounce)
  rec_err(verify_reply(w_crlf(wb2(wb4(wb4(wb4(wb4(wb4(init_peer(s), 0, 50, 50, 55, 32), 4, 40, 49, 57, 56), 8, 44, 53, 49, 44), 12, 49, 48, 48, 44), 16, 53, 44, 56, 44), 20, 48, 41), 22), 24), 34, 7);
fn t35(s:ints) -> ints =
  // "227 (172,16,0,1,8,0)\r\n" (RFC1918 SSRF)
  rec_err(verify_reply(w_crlf(wb4(wb4(wb4(wb4(wb4(init_peer(s), 0, 50, 50, 55, 32), 4, 40, 49, 55, 50), 8, 44, 49, 54, 44), 12, 48, 44, 49, 44), 16, 56, 44, 48, 41), 20), 22), 35, 8);
fn t36(s:ints) -> ints =
  // "229 (|||80|)\r\n" (port < 1024)
  rec_err(verify_reply(w_crlf(wb4(wb4(wb4(init_peer(s), 0, 50, 50, 57, 32), 4, 40, 124, 124, 124), 8, 56, 48, 124, 41), 12), 14), 36, 6);

// 37..42 strict FTPS state machine
fn t37_s4(s:ints) -> ints = rec_zero(verify_cmd(w_crlf(wb4(wb4(s, 0, 85, 83, 69, 82), 4, 32, 102, 116, 112), 8), 10, 1), 37);
fn t37_s3(s:ints) -> ints = t37_s4(verify_cmd(w_crlf(wb2(wb4(s, 0, 80, 82, 79, 84), 4, 32, 80), 6), 8, 1));
fn t37_s2(s:ints) -> ints = t37_s3(verify_cmd(w_crlf(wb2(wb4(s, 0, 80, 66, 83, 90), 4, 32, 48), 6), 8, 1));
fn t37(s:ints) -> ints = t37_s2(verify_cmd(w_crlf(wb4(wb4(init_peer(s), 0, 65, 85, 84, 72), 4, 32, 84, 76, 83), 8), 10, 1));
fn t38(s:ints) -> ints =
  // USER before AUTH TLS in strict FTPS mode -> err 9
  rec_err(verify_cmd(w_crlf(wb4(wb4(init_peer(s), 0, 85, 83, 69, 82), 4, 32, 102, 116, 112), 8), 10, 1), 38, 9);
fn t39(s:ints) -> ints =
  // USER after AUTH TLS (state=1) before PBSZ 0 -> err 9
  rec_err(verify_cmd(w_crlf(wb4(wb4(w(init_peer(s), 1030, 1), 0, 85, 83, 69, 82), 4, 32, 102, 116, 112), 8), 10, 1), 39, 9);
fn t40(s:ints) -> ints =
  // PBSZ 1 -> err 9
  rec_err(verify_cmd(w_crlf(wb2(wb4(w(init_peer(s), 1030, 1), 0, 80, 66, 83, 90), 4, 32, 49), 6), 8, 1), 40, 9);
fn t41(s:ints) -> ints =
  // PROT C -> err 9
  rec_err(verify_cmd(w_crlf(wb2(wb4(w(init_peer(s), 1030, 2), 0, 80, 82, 79, 84), 4, 32, 67), 6), 8, 1), 41, 9);
fn t42(s:ints) -> ints =
  // AUTH SSL -> err 9
  rec_err(verify_cmd(w_crlf(wb4(wb4(init_peer(s), 0, 65, 85, 84, 72), 4, 32, 83, 83, 76), 8), 10, 1), 42, 9);

fn run_p1(s:ints) -> ints =
  t14(t13(t12(t11(t10(t09(t08(t07(t06(t05(t04(t03(t02(t01(s))))))))))))));
fn run_p2(s:ints) -> ints =
  t28(t27(t26(t25(t24(t23(t22(t21(t20(t19(t18(t17(t16(t15(s))))))))))))));
fn run_p3(s:ints) -> ints =
  t42(t41(t40(t39(t38(t37(t36(t35(t34(t33(t32(t31(t30(t29(s))))))))))))));

fn finalize(s:ints) -> ints =
  let ok = (r(s, 7937) == 42 && r(s, 7938) == 42) ? 1 : 0 in
  w(w(w(w(w(s, 7936, ok), 7940, ok), 7941, ok), 7942, 1), 7943, 1179926599);

fn main(s:ints) -> ints =
  finalize(run_p3(run_p2(run_p1(zero_range(s, 7936, 50)))));
