// std/xxhash64.gs — XXH64 high-speed non-cryptographic 64-bit hash contract (S1-native pure GS)
// Zero heap, 32-byte stripe accumulator, seed=0 KATs.
// PRIME1=0x9E3779B185EBCA87, PRIME2=0xC2B2AE3D27D4EB4F, PRIME3=0x165667B19E3779F9.
// KAT empty(seed=0)=0xEF46DB3751D8E999, KAT "a"(seed=0)=0xD24EC4F1A98C6E5B.

fn xxh64_stripe_bytes() -> int = 32;
fn xxh64_max_len() -> int = 16777216;
fn xxh64_prime3() -> int = 1609587929392839161;

fn xxh64_len_ok(n: int) -> int =
  (n >= 0 && n <= xxh64_max_len()) ? 1 : 0;

fn xxh64_rotl(x: int, r: int) -> int =
  let k = r & 63 in
  (k == 0) ? x : ((x << k) | ((x >> (64 - k)) & ((1 << k) - 1)));
