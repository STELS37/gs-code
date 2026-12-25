import std/rtsp_status

// RFC 2326/7826 RTSP status-line positive + fail-closed status-code guard.
fn solve(status_code:int, cseq:int) -> int =
  let pos = rtsp_status_validate(20, status_code, cseq) in
  let neg = rtsp_status_validate(20, 99, cseq) in
  (pos == 0 && neg == -2) ? (status_code + cseq) : -1;
