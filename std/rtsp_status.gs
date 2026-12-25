// std/rtsp_status.gs — RFC 2326/7826 RTSP Status-Line Contract (Pure-GS)
// Validates version code in {10=1.0, 20=2.0}, status code in 100..599, cseq >= 0.

import std/hdr_status
fn rtsp_status_validate(ver_code: int, status_code: int, cseq: int) -> int =
  (ver_code != 10 && ver_code != 20) ? gs_hdr_err1() :
  ((status_code < 100 || status_code > 599) ? gs_hdr_err2() :
  (cseq < 0 ? gs_hdr_err3() : gs_hdr_ok()));
