import std/geneve_hdr

// RFC 8926 Geneve header positive + fail-closed zero-protocol guard.
fn solve(ver_opt:int, vni:int) -> int =
  let pos = geneve_validate(ver_opt, 0, 25944, vni, 0, 64) in
  let neg = geneve_validate(ver_opt, 0, 0, vni, 0, 64) in
  (pos == 0 && neg == -3) ? (geneve_hdr_len(ver_opt) + vni) : -1;
