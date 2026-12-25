// std/sip_req_line.gs — RFC 3261 SIP/2.0 Request-Line Contract (Pure-GS)
// Validates method code (1..6: INVITE/ACK/OPTIONS/BYE/CANCEL/REGISTER),
// version==20 (SIP/2.0), uri_len in 1..2048, total_len >= uri_len + 10.

import std/hdr_status
fn sip_validate_req(method_id: int, ver_code: int, uri_len: int, avail: int) -> int =
  (method_id < 1 || method_id > 6) ? gs_hdr_err1() :
  (ver_code != 20 ? gs_hdr_err2() :
  ((uri_len < 1 || uri_len > 2048) ? gs_hdr_err3() :
  (avail < uri_len + 10 ? gs_hdr_err4() : gs_hdr_ok())));
