// Universal pure-GS zero-libc project entrypoint.
// Demonstrates transitive stdlib import: std/checksum -> std/math.
import std/checksum

fn app_main(a:int, b:int) -> int =
  std_checksum_pair(a, b);
