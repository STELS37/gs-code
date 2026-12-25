// mail_proto_imap.gs — Deterministic Pure-GS RFC 9051 IMAP4rev2 State Machine
// Reuses std/imap_tag_parse without modifying std/.
// Zero-libc, zero-heap, single-use linear ints, iterate-only (no recursion).

import std/imap_tag_parse

// IMAP states
fn imap_st_not_auth() -> int = 0;
fn imap_st_auth() -> int = 1;
fn imap_st_selected() -> int = 2;
fn imap_st_logout() -> int = 3;
fn imap_st_closed() -> int = 4;
fn imap_st_err() -> int = 99;

// IMAP response kinds
fn imap_rsp_invalid() -> int = 0;
fn imap_rsp_tagged() -> int = 1;
fn imap_rsp_untagged() -> int = 2;
fn imap_rsp_continuation() -> int = 3;

// IMAP command opcodes
fn imap_cmd_login() -> int = 1;
fn imap_cmd_select() -> int = 2;
fn imap_cmd_fetch() -> int = 3;
fn imap_cmd_store() -> int = 4;
fn imap_cmd_logout() -> int = 5;

// IMAP tagged status codes
fn imap_status_ok() -> int = 1;
fn imap_status_no() -> int = 2;
fn imap_status_bad() -> int = 3;

fn mp_imap_u(s:ints, o:int) -> int = ints_get(s, o, 0) & 255;

fn mp_imap_crlf_step(acc:int, i:int, s:ints, off:int, len:int) -> int =
  (i + 1 < len && mp_imap_u(s, off + i) == 13 && mp_imap_u(s, off + i + 1) == 10) ?
    ((i + 2 < len) ? 1 : acc) : acc;

fn mp_imap_has_embedded_crlf(s:ints, off:int, len:int) -> int =
  len < 2 ? 0 : (iterate(mp_imap_crlf_step, len, 0, s, off, len) != 0 ? 1 : 0);

// Validate tag bytes at s[off..off+len-1] using std/imap_tag_parse
fn mp_imap_bad_tag_step(acc:int, i:int, s:ints, off:int) -> int =
  imap_valid_tag_char(mp_imap_u(s, off + i)) ? acc : 1;

fn mp_imap_check_tag(s:ints, off:int, len:int) -> int =
  len <= 0 ? imap_validate_tag(len, false) :
  imap_validate_tag(len, iterate(mp_imap_bad_tag_step, len, 0, s, off) != 0);

// Find first space index inside s[off..off+len-1]; returns -1 if none
fn mp_imap_sp_step(acc:int, i:int, s:ints, off:int) -> int =
  (acc < 0 && mp_imap_u(s, off + i) == 32) ? i : acc;

fn mp_imap_find_space(s:ints, off:int, len:int) -> int =
  len <= 0 ? -1 : iterate(mp_imap_sp_step, len, -1, s, off);

// Classify IMAP response line (must end in CRLF and have no embedded CRLF)
fn mp_imap_classify_rsp(s:ints, off:int, len:int) -> int =
  len < 4 ? imap_rsp_invalid() :
  ((mp_imap_u(s, off + len - 2) != 13 || mp_imap_u(s, off + len - 1) != 10) ? imap_rsp_invalid() :
  (mp_imap_has_embedded_crlf(s, off, len) != 0 ? imap_rsp_invalid() :
  let b0 = mp_imap_u(s, off) in
  let b1 = mp_imap_u(s, off + 1) in
  (b0 == 42 && b1 == 32) ? imap_rsp_untagged() :
  ((b0 == 43 && b1 == 32) ? imap_rsp_continuation() :
  let sp = mp_imap_find_space(s, off, len - 2) in
  (sp <= 0 ? imap_rsp_invalid() :
  (mp_imap_check_tag(s, off, sp) == 0 ? imap_rsp_tagged() : imap_rsp_invalid())))));

// Check IMAP command line safety (no embedded CRLF, valid tag before first space)
fn mp_imap_check_cmd(s:ints, off:int, len:int) -> int =
  len < 4 ? -1 :
  ((mp_imap_u(s, off + len - 2) != 13 || mp_imap_u(s, off + len - 1) != 10) ? -1 :
  (mp_imap_has_embedded_crlf(s, off, len) != 0 ? -3 :
  let sp = mp_imap_find_space(s, off, len - 2) in
  sp <= 0 ? -1 : mp_imap_check_tag(s, off, sp)));

// Validate literal length {N} via std/imap_tag_parse
fn mp_imap_check_literal(lit_len:int) -> int =
  imap_validate_literal(lit_len);

// Deterministic IMAP state transition given (state, cmd, status)
// Returns next state, or imap_st_err() (99) on invalid transition / error status.
fn mp_imap_step(state:int, cmd:int, status:int) -> int =
  (cmd == imap_cmd_login() && state == imap_st_not_auth() && status == imap_status_ok()) ? imap_st_auth() :
  (cmd == imap_cmd_select() && (state == imap_st_auth() || state == imap_st_selected()) && status == imap_status_ok()) ? imap_st_selected() :
  (cmd == imap_cmd_fetch() && state == imap_st_selected() && status == imap_status_ok()) ? imap_st_selected() :
  (cmd == imap_cmd_store() && state == imap_st_selected() && status == imap_status_ok()) ? imap_st_selected() :
  (cmd == imap_cmd_logout() && state != imap_st_closed() && state != imap_st_err() && status == imap_status_ok()) ? imap_st_closed() :
  imap_st_err();
