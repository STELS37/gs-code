import std/sha256
import std/smb2_hdr

// Arena v2 expansion (935_sha256_smb2_v2_combo): deterministic zero-libc cross-module check.
fn solve(a:int, b:int) -> int =
  std_sha256_workspace_words() + std_sha256_block_bytes() + smb2_hdr_len() + a + b;
