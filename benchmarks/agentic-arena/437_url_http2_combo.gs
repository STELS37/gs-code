import std/url
import std/http2_frame

// Network/Protocol: URL max port & CRLF rejection + HTTP/2 frame header guard.
fn solve(max_p:int, h2_len:int) -> int =
  let pos = std_url_max_port() == max_p && h2f_validate_header(h2_len, 0, 0, 1, 16384) == 0 in
  let neg = std_url_is_ctrl_or_crlf(13) == 1 && h2f_validate_header(20000, 0, 0, 1, 16384) == -1 in
  (pos && neg) ? (max_p + h2_len + h2f_header_len()) : -1;
