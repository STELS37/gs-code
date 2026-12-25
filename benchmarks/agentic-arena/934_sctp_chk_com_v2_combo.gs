import std/sctp_chunk_hdr
import std/sctp_common_hdr

// Arena v2 expansion (934_sctp_chk_com_v2_combo): deterministic zero-libc cross-module check.
fn solve(a:int, b:int) -> int =
  sctp_common_len() + sctp_hdr_len() + a + b;
