import std/postgres
import std/sha256

// Arena v2 expansion (943_pg_sha256_v2_combo): deterministic zero-libc cross-module check.
fn solve(a:int, b:int) -> int =
  std_pg_status_malformed() + std_sha256_block_bytes() + std_sha256_workspace_words() + a + b;
