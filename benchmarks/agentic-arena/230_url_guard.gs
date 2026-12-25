import std/url

// URL max port/length bounds + CRLF control injection reject witness.
fn solve(max_p:int, max_l:int) -> int =
  let pos = std_url_max_port() == max_p && std_url_max_len() == max_l && std_url_is_ctrl_or_crlf(65) == 0 in
  let neg = std_url_is_ctrl_or_crlf(13) == 1 && std_url_is_ctrl_or_crlf(10) == 1 in
  (pos && neg) ? (max_p + max_l) : -1;
