import std/bits
fn app_main(word:int, req_mask:int) -> int =
  let tier = std_bit_extract(word, 4, 15) in
  let relay = std_bit_extract(word, 8, 63) in
  std_bit_has_mask(word, req_mask) == 1 ? relay * 100 + tier : 0;
