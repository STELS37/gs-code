import std/bencode

// Bencode type tag + max nesting depth FSM boundary guard.
fn solve(depth:int, tag:int) -> int =
  let pos = std_bencode_depth_ok(depth) == 1 && std_bencode_is_int_tag(tag) == 1 in
  let neg = std_bencode_depth_ok(depth + 1) == 0 && std_bencode_is_list_tag(tag) == 0 in
  (pos && neg) ? (depth + 1) : -1;
