// std/rtsp_status.gs — RFC 2326/7826 RTSP Status-Line Contract (Pure-GS)
// Validates version code in {10=1.0, 20=2.0}, status code in 100..599, cseq >= 0.

fn rtsp_ok() -> int = 0;
fn rtsp_err_ver() -> int = -1;
fn rtsp_err_code() -> int = -2;
fn rtsp_err_cseq() -> int = -3;

fn rtsp_status_validate(ver_code: int, status_code: int, cseq: int) -> int =
  (ver_code != 10 && ver_code != 20) ? rtsp_err_ver() :
  ((status_code < 100 || status_code > 599) ? rtsp_err_code() :
  (cseq < 0 ? rtsp_err_cseq() : rtsp_ok()));
