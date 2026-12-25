# std/fnv1a.gs — FNV-1a 32-bit & 64-bit non-cryptographic hash contracts (RFC 9923)
# Pure GS module contract: zero heap, XOR-then-multiply with official offset/prime.

use "std/math"

const FNV1A_32_OFFSET     = 0x811c9dc5
const FNV1A_32_PRIME      = 0x01000193
const FNV1A_32_KAT_EMPTY  = 0x811c9dc5
const FNV1A_32_KAT_A      = 0xe40c292c
const FNV1A_32_KAT_FOOBAR = 0xbf9cf968

const FNV1A_64_OFFSET     = 0xcbf29ce484222325
const FNV1A_64_PRIME      = 0x00000100000001b3
const FNV1A_64_KAT_EMPTY  = 0xcbf29ce484222325
const FNV1A_64_KAT_A      = 0xaf63dc4c8601ec8c
const FNV1A_64_KAT_FOOBAR = 0x85944171f73967e8

const FNV1A_MAX_LEN       = 16777216
const FNV1A_OK            = 0
const FNV1A_ERR_LEN       = -1

fn fnv1a_len_ok(n) {
    if n >= 0 && n <= FNV1A_MAX_LEN {
        return 1
    }
    return 0
}
