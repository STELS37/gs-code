import std/gzip_hdr_parse
import std/hmac_tag_cmp

// Arena v2 expansion (882_gzip_hmac_cmp_v2_combo): deterministic zero-libc cross-module check.
fn solve(a:int, b:int) -> int =
  (hmt_valid_len(a) ? 1 : 0) + gzip_hdr_min_len() + (hmt_ct_eq_u64_pair(b, a, b, a, a) == 0 ? 1 : 0) + a;
