import std/frame-abi
import std/url

// Pillar 5 ABI v2: Frame ABI v1 header + URL max port & CRLF rejection.
fn solve(hdr_words:int, max_p:int) -> int =
  let pos = fabi_hdr_words() == hdr_words && fabi_version() == 1 && std_url_max_port() == max_p in
  let neg = fabi_err_bad_version() == 2 && std_url_is_ctrl_or_crlf(13) == 1 in
  (pos && neg) ? (hdr_words * 10 + 1 + max_p) : -1;
