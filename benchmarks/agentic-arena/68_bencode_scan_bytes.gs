import std/math

// Bencode byte-string wire size: digits(len) + ':'(1) + len + optional list 'l'..'e'(2).
fn len_digits(n:int) -> int =
  n < 10 ? 1 : (n < 100 ? 2 : (n < 1000 ? 3 : (n < 10000 ? 4 : 5)));

fn solve(data_len:int, wrap_list:int) -> int =
  let n = std_max(0, data_len) in
  let wrap = (wrap_list > 0) ? 2 : 0 in
  len_digits(n) + 1 + n + wrap;
