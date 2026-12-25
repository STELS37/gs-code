import std/utf16
import std/bgp_msg_hdr

// Arena v2 expansion (854_utf16_bgp_hdr_v2_combo): deterministic zero-libc cross-module check.
fn solve(a:int, b:int) -> int =
  let uk = utf16_ok_code() == 0 && utf16_err_surr() == -1 && utf16_high_start() == 55296 && utf16_low_end() == 57343 in
  let bk = bgp_validate(1, b, 4, 19) == 0 && bgp_validate(1, 20, 4, 20) == -2 && bgp_validate(0, 19, 4, 19) == -1 in
  (uk && bk) ? (a + b + bgp_hdr_len() + (utf16_low_end() - utf16_high_start())) : -1;
