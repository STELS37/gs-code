# std/xxhash64.gs — XXH64 high-speed non-cryptographic 64-bit hash contract
# Pure GS module contract: zero heap, 32-byte stripe accumulator, seed=0 KATs.

use "std/math"

const XXH64_PRIME1 = 0x9E3779B185EBCA87
const XXH64_PRIME2 = 0xC2B2AE3D27D4EB4F
const XXH64_PRIME3 = 0x165667B19E3779F9
const XXH64_PRIME4 = 0x85EBCA77C2B2AE63
const XXH64_PRIME5 = 0x27D4EB2F165667C5

const XXH64_KAT_EMPTY_SEED0 = 0xEF46DB3751D8E999
const XXH64_KAT_A_SEED0     = 0xD24EC4F1A98C6E5B
const XXH64_MAX_LEN         = 16777216

fn xxh64_len_ok(n) {
    if n >= 0 && n <= XXH64_MAX_LEN {
        return 1
    }
    return 0
}
