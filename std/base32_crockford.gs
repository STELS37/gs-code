# std/base32_crockford.gs — Douglas Crockford Base32 encoding contract
# Pure GS module contract: zero heap, normalizes O/o->0, I/i/L/l->1, rejects U/u.

use "std/math"

const B32C_OK         = 0
const B32C_ERR_CHAR   = -1
const B32C_ERR_BOUNDS = -2
const B32C_MAX_IN     = 4096

const B32C_ALPHABET = "0123456789ABCDEFGHJKMNPQRSTVWXYZ"

# Returns 0..31 for valid Crockford Base32 char (after normalization), or -1 on invalid / U/u.
fn b32c_char_val(c) {
    if c >= 48 && c <= 57 {
        return c - 48
    }
    if c == 79 || c == 111 {
        return 0
    }
    if c == 73 || c == 105 || c == 76 || c == 108 {
        return 1
    }
    if c == 85 || c == 117 {
        return B32C_ERR_CHAR
    }
    # A-H (65..72 / 97..104)
    if c >= 65 && c <= 72 {
        return c - 55
    }
    if c >= 97 && c <= 104 {
        return c - 87
    }
    # J-K (74..75)
    if c >= 74 && c <= 75 {
        return c - 56
    }
    if c >= 106 && c <= 107 {
        return c - 88
    }
    # M-N (77..78)
    if c >= 77 && c <= 78 {
        return c - 57
    }
    if c >= 109 && c <= 110 {
        return c - 89
    }
    # P-T (80..84)
    if c >= 80 && c <= 84 {
        return c - 58
    }
    if c >= 112 && c <= 116 {
        return c - 90
    }
    # V-Z (86..90)
    if c >= 86 && c <= 90 {
        return c - 59
    }
    if c >= 118 && c <= 122 {
        return c - 91
    }
    return B32C_ERR_CHAR
}

fn b32c_encoded_len(in_len) {
    if in_len < 0 || in_len > B32C_MAX_IN {
        return B32C_ERR_BOUNDS
    }
    return (in_len * 8 + 4) / 5
}
