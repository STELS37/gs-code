import std/l2tp_hdr

// RFC 2661 L2TPv2 header positive + fail-closed short-buffer guard.
fn solve(flags:int, avail:int) -> int =
  let pos = l2tp_validate(flags, avail) in
  let neg = l2tp_validate(flags, 4) in
  (pos == 0 && neg == -3) ? (l2tp_min_len(flags) + avail) : -1;
