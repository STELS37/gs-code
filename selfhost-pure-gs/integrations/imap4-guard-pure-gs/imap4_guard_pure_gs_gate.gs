// Standalone Pure-GS Zero-Libc RFC 9051 IMAP4rev2 Parser & Security Guard
// Subsystem: selfhost-pure-gs/integrations/imap4-guard-pure-gs/imap4_guard_pure_gs_gate.{gs,elf}
// Compiler: gs_driver_p3.elf --det-compile <src> <out> --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
//
// Zero libc, deterministic, fail-closed. Uses pure `iterate(...)` loops (zero recursion)
// and STRICT single-use linear `s:ints` passing per docs/PURE_GS_LINEAR_INTS_GUIDE.md.
//
// Region ABI (s: 8192 i32 words, 32768 bytes LE):
//   s[0..511]     : Input byte buffer (1 byte per i32 word, masked & 255)
//   s[1024..1079] : State, parsed fields & error codes
//     1024 = err_code (0=OK, 1=EMPTY, 2=BAD_TAG, 3=BAD_RESP_STATUS, 4=BAD_STATE,
//                      5=LOGIN_DISABLED, 6=BARE_CR_LF, 7=CRLF_INJECTION,
//                      8=CTRL_BYTE, 9=UTF7_FORBIDDEN, 10=LITERAL_SYNTAX,
//                      11=LITERAL_BOUNDS, 12=LITERAL_TRUNCATED, 13=UNMATCHED_QUOTE,
//                      14=UNMATCHED_PAREN, 15=BAD_UIDVALIDITY, 16=BAD_CMD)
//     1025 = state (0=NOT_AUTH, 1=AUTH, 2=SELECTED, 3=LOGOUT)
//     1026 = tls_active (0/1), 1027 = logindisabled (0/1)
//     1028 = resp_kind (1=TAGGED, 2=UNTAGGED, 3=CONTINUATION)
//     1029 = resp_status (1=OK, 2=NO, 3=BAD, 4=OTHER)
//     1030 = tag_len, 1031 = lit_len, 1032 = lit_body_off
//     1033 = uid, 1034 = uidvalidity, 1035 = flags_mask
//     1036 = quote_open, 1037 = paren_depth, 1038 = scan_pos, 1039 = prev_ch
//     1040 = has_utf7_amp, 1041 = saw_ctrl, 1042 = saw_bare_crlf
//   s[7936..7943] : Summary tuple (overall_ok, passed, total, last_fail, sm_ok, sec_ok, abi_ver, magic)
//     magic = 1229799732 (0x494D4134 "IMA4"), abi_ver = 1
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

fn upper(c:int) -> int = (c >= 97 && c <= 122) ? (c - 32) : c;
fn is_tag_char(c:int) -> int =
  (c >= 48 && c <= 57) || (c >= 65 && c <= 90) || (c >= 97 && c <= 122) || c == 45 || c == 95 || c == 46 ? 1 : 0;

// ---------------------------------------------------------------------------
// 1. IMAP4rev2 State Machine (cmd: 1=NOOP, 2=CAP, 3=STARTTLS, 4=LOGIN,
//    5=SELECT, 6=FETCH, 7=EXPUNGE, 8=CLOSE, 9=LOGOUT)
// ---------------------------------------------------------------------------
fn sm_login(s:ints, st:int) -> ints =
  st != 0 ? set_err(s, 4) :
  r(s, 1027) == 1 ? set_err(s, 5) :
  w(s, 1025, 1);

fn sm_select(s:ints, st:int) -> ints =
  (st != 1 && st != 2) ? set_err(s, 4) : w(s, 1025, 2);

fn sm_starttls(s:ints, st:int) -> ints =
  st != 0 ? set_err(s, 4) : w(w(s, 1026, 1), 1027, 0);

fn imap_cmd(s:ints, cmd:int) -> ints =
  let st = r(s, 1025) in
  st == 3 ? set_err(s, 4) :
  cmd == 9 ? w(s, 1025, 3) :
  (cmd == 1 || cmd == 2) ? s :
  cmd == 3 ? sm_starttls(s, st) :
  cmd == 4 ? sm_login(s, st) :
  cmd == 5 ? sm_select(s, st) :
  (cmd == 6 || cmd == 7) ? (st == 2 ? s : set_err(s, 4)) :
  cmd == 8 ? (st == 2 ? w(s, 1025, 1) : set_err(s, 4)) :
  set_err(s, 16);

// ---------------------------------------------------------------------------
// 2. Tagged / Untagged / Continuation Response Parser
// ---------------------------------------------------------------------------
fn tag_step(s:ints, i:int, n:int) -> ints =
  let pos = r(s, 1038) in
  (r(s, 1024) != 0 || pos >= n || r(s, 1030) > 0) ? s :
  let c = b(s, pos) in
  c == 32 ? (pos == 0 ? set_err(s, 2) : w(s, 1030, pos)) :
  (is_tag_char(c) == 0 || pos >= 16) ? set_err(s, 2) :
  w(s, 1038, pos + 1);

fn parse_status_at(s:ints, pos:int, n:int) -> ints =
  let c0 = pos < n ? upper(b(s, pos)) : 0 in
  let c1 = pos + 1 < n ? upper(b(s, pos + 1)) : 0 in
  let c2 = pos + 2 < n ? upper(b(s, pos + 2)) : 0 in
  let c3 = pos + 3 < n ? b(s, pos + 3) : 0 in
  (c0 == 79 && c1 == 75 && (c2 == 32 || c2 == 13 || pos + 2 == n)) ? w(s, 1029, 1) :
  (c0 == 78 && c1 == 79 && (c2 == 32 || c2 == 13 || pos + 2 == n)) ? w(s, 1029, 2) :
  (c0 == 66 && c1 == 65 && c2 == 68 && (c3 == 32 || c3 == 13 || pos + 3 == n)) ? w(s, 1029, 3) :
  w(s, 1029, 4);

fn parse_tagged(s:ints, n:int) -> ints =
  let s1 = iterate(tag_step, 18, w(w(s, 1028, 1), 1038, 0), n) in
  r(s1, 1024) != 0 ? s1 :
  r(s1, 1030) == 0 ? set_err(s1, 2) :
  let s2 = parse_status_at(s1, r(s1, 1030) + 1, n) in
  r(s2, 1029) == 4 ? set_err(s2, 3) : s2;

fn parse_resp_line(s:ints, n:int) -> ints =
  n == 0 ? set_err(s, 1) :
  let c0 = b(s, 0) in
  let c1 = n > 1 ? b(s, 1) : 0 in
  (c0 == 42 && c1 == 32) ? parse_status_at(w(s, 1028, 2), 2, n) :
  (c0 == 43 && (c1 == 32 || n == 1)) ? w(s, 1028, 3) :
  parse_tagged(s, n);

// ---------------------------------------------------------------------------
// 3. Literal {N}\r\n Parser & Bounds (max 65536)
// ---------------------------------------------------------------------------
fn lit_step(s:ints, i:int, n:int) -> ints =
  let pos = r(s, 1038) in
  (r(s, 1024) != 0 || r(s, 1032) != 0) ? s :
  pos >= n ? set_err(s, 10) :
  let c = b(s, pos) in
  c == 125 ?
    ((pos == 1) ? set_err(s, 10) :
     (pos + 2 >= n || b(s, pos + 1) != 13 || b(s, pos + 2) != 10) ? set_err(s, 10) :
     w(s, 1032, pos + 3)) :
  c == 45 ? set_err(s, 11) :
  (c < 48 || c > 57) ? set_err(s, 10) :
  let v = (r(s, 1031) * 10) + (c - 48) in
  v > 65536 ? set_err(s, 11) :
  w(w(s, 1031, v), 1038, pos + 1);

fn parse_literal_final(s:ints, n:int) -> ints =
  r(s, 1024) != 0 ? s :
  r(s, 1032) == 0 ? set_err(s, 10) :
  (r(s, 1032) + r(s, 1031) > n) ? set_err(s, 12) : s;

fn parse_literal(s:ints, n:int) -> ints =
  (n < 4 || b(s, 0) != 123) ? set_err(s, 10) :
  parse_literal_final(iterate(lit_step, 10, w(w(w(s, 1031, 0), 1032, 0), 1038, 1), n), n);

// ---------------------------------------------------------------------------
// 4. Line Security Guards: Bare CR/LF, Quotes/Parens, Control & UTF-7
// ---------------------------------------------------------------------------
fn line_sec_step(s:ints, i:int, n:int) -> ints =
  (i >= n || r(s, 1024) != 0) ? s :
  let c = b(s, i) in
  let prev = i > 0 ? b(s, i - 1) : 0 in
  let nxt = i + 1 < n ? b(s, i + 1) : 0 in
  (c == 10 && prev != 13) ? set_err(w(s, 1042, 1), 6) :
  (c == 13 && nxt != 10) ? set_err(w(s, 1042, 1), 6) :
  (c == 34) ? w(s, 1036, 1 - r(s, 1036)) :
  (r(s, 1036) == 0 && c == 40) ? w(s, 1037, r(s, 1037) + 1) :
  (r(s, 1036) == 0 && c == 41) ?
    (r(s, 1037) == 0 ? set_err(s, 14) : w(s, 1037, r(s, 1037) - 1)) :
  s;

fn check_line_security(s:ints, n:int) -> ints =
  let s1 = iterate(line_sec_step, 64, w(w(s, 1036, 0), 1037, 0), n) in
  r(s1, 1024) != 0 ? s1 :
  r(s1, 1036) != 0 ? set_err(s1, 13) :
  r(s1, 1037) != 0 ? set_err(s1, 14) : s1;

fn mbox_step(s:ints, i:int, n:int) -> ints =
  (i >= n || r(s, 1024) != 0) ? s :
  let c = b(s, i) in
  (c == 13 || c == 10) ? set_err(s, 7) :
  (c < 32 || c == 127) ? set_err(w(s, 1041, 1), 8) :
  c == 38 ? set_err(w(s, 1040, 1), 9) : s;

fn check_mailbox_arg(s:ints, n:int) -> ints =
  n == 0 ? set_err(s, 1) :
  iterate(mbox_step, 64, s, n);

fn set_uid_meta(s:ints, uid:int, uv:int, flags:int) -> ints =
  uv <= 0 ? set_err(s, 15) :
  w(w(w(s, 1033, uid), 1034, uv), 1035, flags & 31);

// ---------------------------------------------------------------------------
// Assertion helpers
// ---------------------------------------------------------------------------
fn chk1(s:ints, idx:int, sl:int, e:int) -> ints =
  w(s, 7943 + idx, r(s, sl) == e ? 1 : 0);

fn chk2(s:ints, idx:int, s1:int, e1:int, s2:int, e2:int) -> ints =
  w(s, 7943 + idx, (r(s, s1) == e1 && r(s, s2) == e2) ? 1 : 0);

fn chk3(s:ints, idx:int, s1:int, e1:int, s2:int, e2:int, s3:int, e3:int) -> ints =
  w(s, 7943 + idx, (r(s, s1) == e1 && r(s, s2) == e2 && r(s, s3) == e3) ? 1 : 0);

// Checks 1..10: Response framing & tags
fn run_c1_c10(s:ints) -> ints =
  // 1: "A001 OK"
  let s1 = chk3(parse_resp_line(wb8(reset_state(s), 0, 65,48,48,49,32,79,75,0), 7), 1, 1024, 0, 1028, 1, 1029, 1) in
  // 2: "A002 NO"
  let s2 = chk3(parse_resp_line(wb8(reset_state(s1), 0, 65,48,48,50,32,78,79,0), 7), 2, 1024, 0, 1028, 1, 1029, 2) in
  // 3: "A003 BAD"
  let s3 = chk3(parse_resp_line(wb8(reset_state(s2), 0, 65,48,48,51,32,66,65,68), 8), 3, 1024, 0, 1028, 1, 1029, 3) in
  // 4: "* OK"
  let s4 = chk3(parse_resp_line(wb4(reset_state(s3), 0, 42,32,79,75), 4), 4, 1024, 0, 1028, 2, 1029, 1) in
  // 5: "* FLAGS"
  let s5 = chk2(parse_resp_line(wb8(reset_state(s4), 0, 42,32,70,76,65,71,83,0), 7), 5, 1024, 0, 1028, 2) in
  // 6: "+ Ready"
  let s6 = chk2(parse_resp_line(wb8(reset_state(s5), 0, 43,32,82,101,97,100,121,0), 7), 6, 1024, 0, 1028, 3) in
  // 7: empty -> ERR_EMPTY (1)
  let s7 = chk1(parse_resp_line(reset_state(s6), 0), 7, 1024, 1) in
  // 8: leading space tag " OK" -> ERR_BAD_TAG (2)
  let s8 = chk1(parse_resp_line(wb4(reset_state(s7), 0, 32,79,75,0), 3), 8, 1024, 2) in
  // 9: bad char '(' in tag -> ERR_BAD_TAG (2)
  let s9 = chk1(parse_resp_line(wb4(reset_state(s8), 0, 65,40,32,79), 4), 9, 1024, 2) in
  // 10: bad status "A1 XOX" -> ERR_BAD_RESP_STATUS (3)
  chk1(parse_resp_line(wb8(reset_state(s9), 0, 65,49,32,88,79,88,0,0), 6), 10, 1024, 3);

// Checks 11..22: IMAP4rev2 State Machine & STARTTLS/LOGINDISABLED guard
fn run_c11_c22(s:ints) -> ints =
  // 11: NOOP in NOT_AUTH -> OK, state=0
  let s1 = chk2(imap_cmd(reset_state(s), 1), 11, 1024, 0, 1025, 0) in
  // 12: STARTTLS in NOT_AUTH -> tls=1, logindisabled=0
  let s2 = chk3(imap_cmd(w(reset_state(s1), 1027, 1), 3), 12, 1024, 0, 1026, 1, 1027, 0) in
  // 13: LOGIN when LOGINDISABLED=1 -> ERR_LOGIN_DISABLED (5)
  let s3 = chk1(imap_cmd(w(reset_state(s2), 1027, 1), 4), 13, 1024, 5) in
  // 14: STARTTLS then LOGIN -> AUTH (1)
  let s4 = chk2(imap_cmd(imap_cmd(w(reset_state(s3), 1027, 1), 3), 4), 14, 1024, 0, 1025, 1) in
  // 15: SELECT from AUTH -> SELECTED (2)
  let s5 = chk2(imap_cmd(w(reset_state(s4), 1025, 1), 5), 15, 1024, 0, 1025, 2) in
  // 16: FETCH in SELECTED -> OK
  let s6 = chk1(imap_cmd(w(reset_state(s5), 1025, 2), 6), 16, 1024, 0) in
  // 17: EXPUNGE in SELECTED -> OK
  let s7 = chk1(imap_cmd(w(reset_state(s6), 1025, 2), 7), 17, 1024, 0) in
  // 18: FETCH in AUTH -> ERR_BAD_STATE (4)
  let s8 = chk1(imap_cmd(w(reset_state(s7), 1025, 1), 6), 18, 1024, 4) in
  // 19: EXPUNGE in NOT_AUTH -> ERR_BAD_STATE (4)
  let s9 = chk1(imap_cmd(reset_state(s8), 7), 19, 1024, 4) in
  // 20: CLOSE in SELECTED -> AUTH (1)
  let s10 = chk2(imap_cmd(w(reset_state(s9), 1025, 2), 8), 20, 1024, 0, 1025, 1) in
  // 21: LOGOUT -> state=3
  let s11 = chk2(imap_cmd(w(reset_state(s10), 1025, 1), 9), 21, 1024, 0, 1025, 3) in
  // 22: command after LOGOUT -> ERR_BAD_STATE (4)
  chk1(imap_cmd(w(reset_state(s11), 1025, 3), 1), 22, 1024, 4);

// Checks 23..30: Literal {N}\r\n & UID/UIDVALIDITY/FLAGS
fn run_c23_c30(s:ints) -> ints =
  // 23: "{4}\r\nabcd" -> len=4, body_off=5
  let s1 = chk3(parse_literal(wb1(wb8(reset_state(s), 0, 123,52,125,13,10,97,98,99), 8, 100), 9), 23, 1024, 0, 1031, 4, 1032, 5) in
  // 24: "{0}\r\n" -> len=0, body_off=5
  let s2 = chk3(parse_literal(wb8(reset_state(s1), 0, 123,48,125,13,10,0,0,0), 5), 24, 1024, 0, 1031, 0, 1032, 5) in
  // 25: "{-1}\r\n" -> ERR_LITERAL_BOUNDS (11)
  let s3 = chk1(parse_literal(wb8(reset_state(s2), 0, 123,45,49,125,13,10,0,0), 6), 25, 1024, 11) in
  // 26: "{65537}\r\n" -> ERR_LITERAL_BOUNDS (11)
  let s4 = chk1(parse_literal(wb1(wb8(reset_state(s3), 0, 123,54,53,53,51,55,125,13), 8, 10), 9), 26, 1024, 11) in
  // 27: "{10}\r\nabc" -> ERR_LITERAL_TRUNCATED (12)
  let s5 = chk1(parse_literal(wb1(wb8(reset_state(s4), 0, 123,49,48,125,13,10,97,98), 8, 99), 9), 27, 1024, 12) in
  // 28: "{1a}\r\n" -> ERR_LITERAL_SYNTAX (10)
  let s6 = chk1(parse_literal(wb8(reset_state(s5), 0, 123,49,97,125,13,10,0,0), 6), 28, 1024, 10) in
  // 29: valid UID/UIDVALIDITY/FLAGS (42, 1001, 5 = \Seen|\Flagged)
  let s7 = chk3(set_uid_meta(reset_state(s6), 42, 1001, 5), 29, 1033, 42, 1034, 1001, 1035, 5) in
  // 30: UIDVALIDITY=0 rejected -> ERR_BAD_UIDVALIDITY (15)
  chk1(set_uid_meta(reset_state(s7), 1, 0, 1), 30, 1024, 15);

// Checks 31..40: CRLF / injection / quotes / parens / control / UTF-7
fn run_c31_c40(s:ints) -> ints =
  // 31: clean CRLF line "OK\r\n"
  let s1 = chk1(check_line_security(wb4(reset_state(s), 0, 79,75,13,10), 4), 31, 1024, 0) in
  // 32: bare LF "OK\n" -> ERR_BARE_CR_LF (6)
  let s2 = chk1(check_line_security(wb4(reset_state(s1), 0, 79,75,10,0), 3), 32, 1024, 6) in
  // 33: bare CR "OK\rX" -> ERR_BARE_CR_LF (6)
  let s3 = chk1(check_line_security(wb4(reset_state(s2), 0, 79,75,13,88), 4), 33, 1024, 6) in
  // 34: balanced quotes `"INBOX"`
  let s4 = chk1(check_line_security(wb8(reset_state(s3), 0, 34,73,78,66,79,88,34,0), 7), 34, 1024, 0) in
  // 35: unmatched quote `"INBOX` -> ERR_UNMATCHED_QUOTE (13)
  let s5 = chk1(check_line_security(wb8(reset_state(s4), 0, 34,73,78,66,79,88,0,0), 6), 35, 1024, 13) in
  // 36: balanced parens "(OK)"
  let s6 = chk1(check_line_security(wb4(reset_state(s5), 0, 40,79,75,41), 4), 36, 1024, 0) in
  // 37: unmatched paren "(OK" -> ERR_UNMATCHED_PAREN (14)
  let s7 = chk1(check_line_security(wb4(reset_state(s6), 0, 40,79,75,0), 3), 37, 1024, 14) in
  // 38: CRLF injection in mailbox "IN\r\nX" -> ERR_CRLF_INJECTION (7)
  let s8 = chk1(check_mailbox_arg(wb8(reset_state(s7), 0, 73,78,13,10,88,0,0,0), 5), 38, 1024, 7) in
  // 39: control byte in mailbox "IN\x07" -> ERR_CTRL_BYTE (8)
  let s9 = chk1(check_mailbox_arg(wb4(reset_state(s8), 0, 73,78,7,0), 3), 39, 1024, 8) in
  // 40: modified UTF-7 in mailbox "&AOQ-" -> ERR_UTF7_FORBIDDEN (9)
  chk1(check_mailbox_arg(wb8(reset_state(s9), 0, 38,65,79,81,45,0,0,0), 5), 40, 1024, 9);

fn sum_step(s:ints, i:int, dummy:int) -> ints =
  let ok = r(s, 7944 + i) in
  ok == 1 ? w(w(s, 7937, r(s, 7937) + 1), 7938, r(s, 7938) + 1)
          : w(w(s, 7939, i + 1), 7938, r(s, 7938) + 1);

fn finalize_sum(s:ints) -> ints =
  let ok = (r(s, 7937) == 40 && r(s, 7938) == 40 && r(s, 7939) == 0) ? 1 : 0 in
  w(w(w(w(w(s, 7936, ok), 7940, ok), 7941, ok), 7942, 1), 7943, 1229799732);

fn main(s:ints) -> ints =
  finalize_sum(iterate(sum_step, 40,
    run_c31_c40(run_c23_c30(run_c11_c22(run_c1_c10(zero_range(s, 7936, 48))))), 0));
