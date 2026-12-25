# std/fletcher32.gs — Fletcher-32 checksum contract (mod 65535)
# Pure GS module contract: zero heap, standard KATs for "abcde", "abcdef", "abcdefgh".

use "std/math"

const FLETCHER32_MOD          = 65535
const FLETCHER32_KAT_ABCDE    = 0xF04FC729
const FLETCHER32_KAT_ABCDEF   = 0x56502D2A
const FLETCHER32_KAT_ABCDEFGH = 0xEBE19591
const FLETCHER32_MAX_LEN      = 16777216

fn fletcher32_len_ok(n) {
    if n >= 0 && n <= FLETCHER32_MAX_LEN {
        return 1
    }
    return 0
}
