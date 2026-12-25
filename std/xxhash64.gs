import std/math
// std/xxhash64.gs — XXH64 high-speed non-cryptographic 64-bit hash contract
// Pure GS module contract: zero heap, 32-byte stripe accumulator, seed=0 KATs.
// Constants: PRIME1=0x9E3779B185EBCA87, PRIME2=0xC2B2AE3D27D4EB4F, PRIME3=0x165667B19E3779F9
//            PRIME4=0x85EBCA77C2B2AE63, PRIME5=0x27D4EB2F165667C5, MAX_LEN=16777216
// KATs (seed=0): empty=0xEF46DB3751D8E999, a=0xD24EC4F1A98C6E5B

fn xxh64_len_ok(n:int) -> int =
  (n >= 0 && n <= 16777216) ? 1 : 0;
