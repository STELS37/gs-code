# std/utf16.gs — RFC 2781 UTF-16 surrogate pair codec & validator
# Pure GS module contract: zero heap, rejects lone surrogates & code points > 0x10FFFF.

use "std/math"

const UTF16_MAX_CP       = 0x10FFFF
const UTF16_HIGH_START   = 0xD800
const UTF16_HIGH_END     = 0xDBFF
const UTF16_LOW_START    = 0xDC00
const UTF16_LOW_END      = 0xDFFF

const UTF16_OK           = 0
const UTF16_ERR_SURR     = -1
const UTF16_ERR_RANGE    = -2
const UTF16_ERR_TRUNC    = -3

fn utf16_is_high_surrogate(u) {
    if u >= UTF16_HIGH_START && u <= UTF16_HIGH_END {
        return 1
    }
    return 0
}

fn utf16_is_low_surrogate(u) {
    if u >= UTF16_LOW_START && u <= UTF16_LOW_END {
        return 1
    }
    return 0
}

fn utf16_scalar_ok(cp) {
    if cp >= 0 && cp <= UTF16_MAX_CP && !(cp >= UTF16_HIGH_START && cp <= UTF16_LOW_END) {
        return 1
    }
    return 0
}
