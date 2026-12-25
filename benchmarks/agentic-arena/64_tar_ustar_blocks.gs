import std/math

// POSIX ustar tar archive byte budget: 512 B header + 512 B-aligned data + optional 1024 B trailer.
fn solve(data_len:int, include_trailer:int) -> int =
  let data_blocks = ((std_max(0, data_len) + 511) / 512) * 512 in
  let trailer = (include_trailer > 0) ? 1024 : 0 in
  512 + data_blocks + trailer;
