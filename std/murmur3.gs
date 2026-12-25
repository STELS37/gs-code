import std/math
// std/murmur3.gs — MurmurHash3 x86-32 non-cryptographic hash contract
// Pure GS module contract: zero heap, 4-byte blocks + fmix32 finalizer.
// Constants: C1=0xcc9e2d51, C2=0x1b873593, M=0xe6546b64, MAX_LEN=16777216
// KATs (seed=0x9747b28c): a=0x7FA09EA6, ab=0x74875592, abc=0xC84A62DD

fn murmur3_len_ok(n:int) -> int =
  (n >= 0 && n <= 16777216) ? 1 : 0;
