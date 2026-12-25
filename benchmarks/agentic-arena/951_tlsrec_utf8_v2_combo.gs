import std/tls_record_hdr
import std/utf8

// Arena v2 expansion (951_tlsrec_utf8_v2_combo): deterministic zero-libc cross-module check.
fn solve(a:int, b:int) -> int =
  tls_rec_hdr_len() + std_utf8_status_malformed() + a + b;
