import std/hmac_tag_cmp
import std/imap_tag_parse
import std/http

// Arena v2 expansion (889_hmac_imap_http_v2_combo): deterministic zero-libc cross-module check.
fn solve(a:int, b:int) -> int =
  (hmt_valid_len(a) ? 1 : 0) + hmt_ct_eq_u64_pair(a, b, a, b, a) + (imap_valid_tag_char(b) ? 1 : 0) + imap_validate_tag(16, false) + std_http_lower(b) + a;
