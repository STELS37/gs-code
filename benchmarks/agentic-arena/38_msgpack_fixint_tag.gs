import std/msgpack

fn solve(a:int, b:int) -> int =
  std_msgpack_is_pos_fixint(a) * 10 + std_msgpack_is_fixstr(b);
