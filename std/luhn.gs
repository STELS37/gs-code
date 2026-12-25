# std/luhn.gs — ISO/IEC 7812 Luhn mod-10 check digit validator & generator
# Pure GS module contract: zero heap, strict ASCII digits only, length 2..64.

use "std/math"

const LUHN_MIN_LEN = 2
const LUHN_MAX_LEN = 64

const LUHN_OK       = 0
const LUHN_ERR_LEN  = -1
const LUHN_ERR_CHAR = -2
const LUHN_ERR_SUM  = -3

fn luhn_is_digit(c) {
    if c >= 48 && c <= 57 {
        return 1
    }
    return 0
}

fn luhn_len_ok(n) {
    if n >= LUHN_MIN_LEN && n <= LUHN_MAX_LEN {
        return 1
    }
    return 0
}
