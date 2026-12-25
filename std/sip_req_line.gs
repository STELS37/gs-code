// std/sip_req_line.gs — RFC 3261 SIP/2.0 Request-Line Contract (Pure-GS)
// Validates method code (1..6: INVITE/ACK/OPTIONS/BYE/CANCEL/REGISTER),
// version==20 (SIP/2.0), uri_len in 1..2048, total_len >= uri_len + 10.

fn sip_ok() -> int = 0;
fn sip_err_method() -> int = -1;
fn sip_err_ver() -> int = -2;
fn sip_err_uri() -> int = -3;
fn sip_err_len() -> int = -4;

fn sip_validate_req(method_id: int, ver_code: int, uri_len: int, avail: int) -> int =
  (method_id < 1 || method_id > 6) ? sip_err_method() :
  (ver_code != 20 ? sip_err_ver() :
  ((uri_len < 1 || uri_len > 2048) ? sip_err_uri() :
  (avail < uri_len + 10 ? sip_err_len() : sip_ok())));
