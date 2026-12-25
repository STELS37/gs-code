import std/compression

// Compression workspace capacity boundary + OOM enum guard.
fn solve(need:int, have:int) -> int =
  let pos = std_compression_fits(have) == 1 && std_compression_status_ok() == 1 in
  let neg = std_compression_fits(need - 1) == 0 && std_compression_status_oom() == 3 in
  (pos && neg) ? (have + 1) : -1;
