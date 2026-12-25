import std/bencode
import std/varint

// Cross-module: Bencode nesting depth guard + base-128 varint continuation check.
fn solve(depth:int, cont_byte:int) -> int =
  let pos = std_bencode_depth_ok(depth) == 1 && std_bencode_is_int_tag(105) == 1 && std_varint_is_cont(cont_byte) == 1 in
  let neg = std_bencode_depth_ok(depth + 1) == 0 && std_varint_is_cont(5) == 0 in
  (pos && neg) ? (depth + 1 + std_varint_max_bytes_u64() + std_varint_payload7(cont_byte)) : -1;
