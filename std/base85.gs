# std/base85.gs — Ascii85 (Base85) encoding & decoding contract
# Pure GS module contract: zero heap, 'z' zero-tuple shorthand, rejects out-of-range chars & u32 overflow.

use "std/math"

const B85_OK           = 0
const B85_ERR_CHAR     = -1
const B85_ERR_OVERFLOW = -2
const B85_ERR_TAIL     = -3
const B85_ERR_BOUNDS   = -4
const B85_MAX_IN       = 4096

fn b85_char_ok(c) {
    if (c >= 33 && c <= 117) || c == 122 {
        return 1
    }
    return 0
}

fn b85_digit(c) {
    if c >= 33 && c <= 117 {
        return c - 33
    }
    return B85_ERR_CHAR
}

fn b85_len_ok(n) {
    if n >= 0 && n <= B85_MAX_IN {
        return 1
    }
    return 0
}
