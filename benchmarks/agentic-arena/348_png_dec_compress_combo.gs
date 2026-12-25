import std/png-decode
import std/compression

// Codec: PNG decoder workspace topology + compression workspace bounds guard.
fn solve(scanline:int, have:int) -> int =
  let pos = std_png_dec_status_bad_sig() == 2 && std_compression_fits(have) == 1 && std_compression_status_ok() == 1 in
  let neg = std_compression_fits(2047) == 0 && std_compression_status_oom() == 3 in
  (pos && neg) ? (std_png_dec_workspace_words(scanline) + have + 1) : -1;
