import std/checksum
import std/bits
fn app_main(entry_id:int, amount:int) -> int =
  std_bit_extract(std_checksum_pair(entry_id, amount), 0, 65535);
