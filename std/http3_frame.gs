import std/quic_varint_pkt
// std/http3_frame.gs — RFC 9114 HTTP/3 Frame Type & Bounds Contract (Pure-GS)
// Accepts DATA(0)/HEADERS(1)/CANCEL_PUSH(3)/SETTINGS(4)/PUSH_PROMISE(5)/GOAWAY(7)/MAX_PUSH_ID(13).
// Explicitly rejects forbidden HTTP/2 frame types PRIORITY(2)/PING(6)/WINDOW_UPDATE(8)/CONTINUATION(9).

fn h3f_ok() -> int = 0;
fn h3f_err_forbidden() -> int = -1;
fn h3f_err_len() -> int = -2;
fn h3f_err_stream() -> int = -3;

fn h3f_is_forbidden_h2(ftype: int) -> bool =
  ftype == 2 || ftype == 6 || ftype == 8 || ftype == 9;

fn h3f_validate_frame(ftype: int, flen: int, is_control_stream: bool, max_len: int) -> int =
  h3f_is_forbidden_h2(ftype) ? h3f_err_forbidden() :
  (flen < 0 || flen > max_len ? h3f_err_len() :
  ((ftype == 4 || ftype == 7 || ftype == 3 || ftype == 13) && !is_control_stream ? h3f_err_stream() :
  ((ftype == 0 || ftype == 1 || ftype == 5) && is_control_stream ? h3f_err_stream() : h3f_ok())));
