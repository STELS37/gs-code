import std/sctp_chunk_hdr
import std/smb2_hdr

// Arena v2 expansion (945_sctp_chk_smb2_v2_combo): deterministic zero-libc cross-module check.
fn solve(a:int, b:int) -> int =
  sctp_common_len() + smb2_hdr_len() + a + b;
