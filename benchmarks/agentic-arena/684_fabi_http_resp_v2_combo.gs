import std/frame-abi
import std/http-response

// Pillar 5 ABI v2: Frame ABI v1 header + HTTP status 2xx/404 guard.
fn solve(hdr_words:int, ok_st:int) -> int =
  let pos = fabi_hdr_words() == hdr_words && fabi_version() == 1 && std_http_resp_is_success(ok_st) == 1 in
  let neg = fabi_err_bad_version() == 2 && std_http_resp_is_success(404) == 0 in
  (pos && neg) ? (hdr_words * 10 + 1 + ok_st) : -1;
