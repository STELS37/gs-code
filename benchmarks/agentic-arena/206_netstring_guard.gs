import std/netstring

// djb Netstrings payload bound positive + overflow reject witness.
fn solve(max_p:int, n:int) -> int =
  let pos = std_netstring_max_payload() == max_p && std_netstring_len_ok(n) == 1 in
  let neg = std_netstring_len_ok(max_p + 1) == 0 in
  (pos && neg) ? (max_p + n) : -1;
