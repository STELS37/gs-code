import std/math
// std/fletcher32.gs — Fletcher-32 checksum contract (mod 65535)
// Pure GS module contract: zero heap, standard KATs for "abcde", "abcdef", "abcdefgh".
// Constants: FLETCHER32_MOD=65535, KAT_ABCDE=0xF04FC729, KAT_ABCDEF=0x56502D2A, KAT_ABCDEFGH=0xEBE19591, MAX_LEN=16777216

fn fletcher32_len_ok(n:int) -> int =
  (n >= 0 && n <= 16777216) ? 1 : 0;
