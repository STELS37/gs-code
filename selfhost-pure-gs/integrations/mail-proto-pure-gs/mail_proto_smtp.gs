// mail_proto_smtp.gs — Deterministic Pure-GS RFC 5321 SMTP State Machine
// Reuses std/smtp_line_parse without modifying std/.
// Zero-libc, zero-heap, single-use linear ints, iterate-only (no recursion).

import std/smtp_line_parse

// SMTP states
fn smtp_st_init() -> int = 0;
fn smtp_st_greeted() -> int = 1;
fn smtp_st_auth_wait() -> int = 2;
fn smtp_st_ready() -> int = 3;
fn smtp_st_mail_sent() -> int = 4;
fn smtp_st_rcpt_sent() -> int = 5;
fn smtp_st_data_body() -> int = 6;
fn smtp_st_quit_sent() -> int = 7;
fn smtp_st_closed() -> int = 8;
fn smtp_st_err() -> int = 99;

// SMTP command opcodes
fn smtp_cmd_ehlo() -> int = 1;
fn smtp_cmd_auth_plain() -> int = 2;
fn smtp_cmd_auth_creds() -> int = 3;
fn smtp_cmd_mail_from() -> int = 4;
fn smtp_cmd_rcpt_to() -> int = 5;
fn smtp_cmd_data() -> int = 6;
fn smtp_cmd_data_end() -> int = 7;
fn smtp_cmd_quit() -> int = 8;

fn mp_smtp_u(s:ints, o:int) -> int = ints_get(s, o, 0) & 255;
fn mp_smtp_w(s:ints, o:int, v:int) -> ints = ints_set(s, o, v & 255);

// Scan for embedded CRLF strictly before trailing CRLF (line_len >= 2)
fn mp_smtp_crlf_step(acc:int, i:int, s:ints, off:int, len:int) -> int =
  (i + 1 < len && mp_smtp_u(s, off + i) == 13 && mp_smtp_u(s, off + i + 1) == 10) ?
    ((i + 2 < len) ? 1 : acc) : acc;

fn mp_smtp_has_embedded_crlf(s:ints, off:int, len:int) -> bool =
  len < 2 ? false : (iterate(mp_smtp_crlf_step, len, 0, s, off, len) != 0);

// Validate CRLF line ending and embedded CRLF injection guard
fn mp_smtp_check_line(s:ints, off:int, len:int) -> int =
  len < 2 ? -1 :
  ((mp_smtp_u(s, off + len - 2) != 13 || mp_smtp_u(s, off + len - 1) != 10) ? -1 :
  smtp_validate_line(len, mp_smtp_has_embedded_crlf(s, off, len)));

// Parse 3-digit ASCII reply code at s[off..off+2]; returns -1 if non-digit
fn mp_smtp_digit(b:int) -> int =
  (b >= 48 && b <= 57) ? (b - 48) : -1;

fn mp_smtp_parse_code(s:ints, off:int, len:int) -> int =
  len < 5 ? -1 :
  let d0 = mp_smtp_digit(mp_smtp_u(s, off)) in
  let d1 = mp_smtp_digit(mp_smtp_u(s, off + 1)) in
  let d2 = mp_smtp_digit(mp_smtp_u(s, off + 2)) in
  (d0 < 0 || d1 < 0 || d2 < 0) ? -1 : (d0 * 100 + d1 * 10 + d2);

// Parse single reply line: returns code on success, negative on error.
// Multiline continuation separator is '-' (45), final line separator is ' ' (32).
fn mp_smtp_parse_reply_line(s:ints, off:int, len:int, expected_multi:int) -> int =
  let lc = mp_smtp_check_line(s, off, len) in
  lc != 0 ? lc :
  let code = mp_smtp_parse_code(s, off, len) in
  let sep = mp_smtp_u(s, off + 3) in
  let vc = smtp_validate_reply(code, sep, len) in
  vc != 0 ? vc :
  ((expected_multi > 0 && code != expected_multi) ? -2 : code);

// Returns 1 if reply line is continuation ('-'), 0 if final (' '), -1 if invalid
fn mp_smtp_reply_is_more(s:ints, off:int, len:int) -> int =
  len < 5 ? -1 :
  let sep = mp_smtp_u(s, off + 3) in
  sep == 45 ? 1 : (sep == 32 ? 0 : -1);

// Deterministic state transition given (state, cmd, reply_code)
// Returns next state, or smtp_st_err() (99) on invalid transition / error code.
fn mp_smtp_step(state:int, cmd:int, code:int) -> int =
  (cmd == smtp_cmd_ehlo() && state == smtp_st_init() && code == 250) ? smtp_st_greeted() :
  (cmd == smtp_cmd_auth_plain() && state == smtp_st_greeted() && code == 334) ? smtp_st_auth_wait() :
  (cmd == smtp_cmd_auth_creds() && state == smtp_st_auth_wait() && code == 235) ? smtp_st_ready() :
  (cmd == smtp_cmd_mail_from() && (state == smtp_st_ready() || state == smtp_st_greeted()) && code == 250) ? smtp_st_mail_sent() :
  (cmd == smtp_cmd_rcpt_to() && (state == smtp_st_mail_sent() || state == smtp_st_rcpt_sent()) && (code == 250 || code == 251)) ? smtp_st_rcpt_sent() :
  (cmd == smtp_cmd_data() && state == smtp_st_rcpt_sent() && code == 354) ? smtp_st_data_body() :
  (cmd == smtp_cmd_data_end() && state == smtp_st_data_body() && code == 250) ? smtp_st_ready() :
  (cmd == smtp_cmd_quit() && state != smtp_st_closed() && state != smtp_st_err() && code == 221) ? smtp_st_closed() :
  smtp_st_err();

// RFC 5321 §4.5.2 Dot-stuffing encoder:
// State stored at meta_off:
//   s[meta_off+0] = out_len
//   s[meta_off+1] = at_bol (1 at beginning of line, 0 otherwise)
fn mp_smtp_stuff_step(s:ints, i:int, src:int, dst:int, meta:int) -> ints =
  let b = mp_smtp_u(s, src + i) in
  let out_len = ints_get(s, meta, 0) in
  let bol = ints_get(s, meta + 1, 1) in
  let next_bol = (b == 10) ? 1 : 0 in
  (bol == 1 && b == 46) ?
    ints_set(ints_set(mp_smtp_w(mp_smtp_w(s, dst + out_len, 46), dst + out_len + 1, 46), meta, out_len + 2), meta + 1, 0) :
    ints_set(ints_set(mp_smtp_w(s, dst + out_len, b), meta, out_len + 1), meta + 1, next_bol);

fn mp_smtp_dot_stuff(s:ints, src:int, src_len:int, dst:int, meta:int) -> ints =
  let s0 = ints_set(ints_set(s, meta, 0), meta + 1, 1) in
  src_len <= 0 ? s0 : iterate(mp_smtp_stuff_step, src_len, s0, src, dst, meta);

// RFC 5321 §4.5.2 Dot-destuffing decoder:
// State stored at meta_off:
//   s[meta_off+0] = out_len
//   s[meta_off+1] = at_bol (1 at beginning of line, 0 otherwise)
//   s[meta_off+2] = skip_one_dot (1 if first '.' at BOL was seen and dropped)
fn mp_smtp_destuff_step(s:ints, i:int, src:int, src_len:int, dst:int, meta:int) -> ints =
  let b = mp_smtp_u(s, src + i) in
  let out_len = ints_get(s, meta, 0) in
  let bol = ints_get(s, meta + 1, 1) in
  let has_next = (i + 1 < src_len) ? 1 : 0 in
  let next_b = has_next == 1 ? mp_smtp_u(s, src + i + 1) : 0 in
  let skip_flag = ints_get(s, meta + 2, 0) in
  skip_flag == 1 ?
    ints_set(ints_set(ints_set(mp_smtp_w(s, dst + out_len, b), meta, out_len + 1), meta + 1, b == 10 ? 1 : 0), meta + 2, 0) :
  ((bol == 1 && b == 46 && has_next == 1 && next_b == 46) ?
    ints_set(ints_set(s, meta + 1, 0), meta + 2, 1) :
    ints_set(ints_set(mp_smtp_w(s, dst + out_len, b), meta, out_len + 1), meta + 1, b == 10 ? 1 : 0));

fn mp_smtp_dot_destuff(s:ints, src:int, src_len:int, dst:int, meta:int) -> ints =
  let s0 = ints_set(ints_set(ints_set(s, meta, 0), meta + 1, 1), meta + 2, 0) in
  src_len <= 0 ? s0 : iterate(mp_smtp_destuff_step, src_len, s0, src, src_len, dst, meta);

// Returns 1 if s[off..off+len-1] ends with "\r\n.\r\n" (or equals ".\r\n" for empty body)
fn mp_smtp_has_eod(s:ints, off:int, len:int) -> int =
  (len == 3 && mp_smtp_u(s, off) == 46 && mp_smtp_u(s, off + 1) == 13 && mp_smtp_u(s, off + 2) == 10) ? 1 :
  ((len >= 5 &&
    mp_smtp_u(s, off + len - 5) == 13 &&
    mp_smtp_u(s, off + len - 4) == 10 &&
    mp_smtp_u(s, off + len - 3) == 46 &&
    mp_smtp_u(s, off + len - 2) == 13 &&
    mp_smtp_u(s, off + len - 1) == 10) ? 1 : 0);
