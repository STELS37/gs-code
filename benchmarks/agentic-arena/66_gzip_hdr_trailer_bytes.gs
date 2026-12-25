import std/math

// RFC 1952 gzip member size: header(10) + trailer(8) + deflate_len + fcomment_len.
fn solve(deflate_len:int, fcomment_len:int) -> int =
  10 + 8 + std_max(0, deflate_len) + std_max(0, fcomment_len);
