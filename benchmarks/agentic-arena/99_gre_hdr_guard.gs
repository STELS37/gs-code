import std/gre_hdr

// RFC 2784/2890 GRE header positive + fail-closed zero-protocol guard.
fn solve(flags_ver:int, avail:int) -> int =
  let pos = gre_validate(flags_ver, 2048, avail) in
  let neg = gre_validate(flags_ver, 0, avail) in
  (pos == 0 && neg == -4) ? (gre_hdr_len(flags_ver) + avail) : -1;
