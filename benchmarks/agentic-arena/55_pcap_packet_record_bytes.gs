import std/math

// Classic libpcap record size: optional 24 B global header + 16 B pktrec header + caplen.
fn solve(caplen:int, include_global:int) -> int =
  let ghdr = (include_global > 0) ? 24 : 0 in
  ghdr + 16 + std_max(0, caplen);
