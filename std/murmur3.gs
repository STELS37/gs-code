# std/murmur3.gs — MurmurHash3 x86-32 non-cryptographic hash contract
# Pure GS module contract: zero heap, 4-byte blocks + fmix32 finalizer.

use "std/math"

const MURMUR3_32_C1 = 0xcc9e2d51
const MURMUR3_32_C2 = 0x1b873593
const MURMUR3_32_M  = 0xe6546b64

const MURMUR3_KAT_SEED       = 0x9747b28c
const MURMUR3_KAT_A          = 0x7FA09EA6
const MURMUR3_KAT_AB         = 0x74875592
const MURMUR3_KAT_ABC        = 0xC84A62DD
const MURMUR3_MAX_LEN        = 16777216

fn murmur3_len_ok(n) {
    if n >= 0 && n <= MURMUR3_MAX_LEN {
        return 1
    }
    return 0
}
