# std/hamming74.gs — Hamming(7,4) single-error-correcting code contract
# Pure GS module contract: encodes 4-bit nibble -> 7-bit codeword, corrects any 1-bit flip.

use "std/math"

const HAMMING74_OK         = 0
const HAMMING74_ERR_RANGE  = -1
const HAMMING74_MAX_NIBBLE = 15
const HAMMING74_MAX_CODE   = 127

fn hamming74_nibble_ok(n) {
    if n >= 0 && n <= HAMMING74_MAX_NIBBLE {
        return 1
    }
    return 0
}

fn hamming74_code_ok(c) {
    if c >= 0 && c <= HAMMING74_MAX_CODE {
        return 1
    }
    return 0
}
