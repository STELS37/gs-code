# std/url_query.gs — strict application/x-www-form-urlencoded query validator
# Pure GS module contract: reuses std/uri, zero heap, bounded pairs & strict %XX.

use "std/math"
use "std/uri"

const URLQ_MAX_LEN   = 8192
const URLQ_MAX_PAIRS = 256

const URLQ_OK          = 0
const URLQ_ERR_LEN     = -1
const URLQ_ERR_PERCENT = -2
const URLQ_ERR_PAIRS   = -3
const URLQ_ERR_CTRL    = -4

fn urlq_is_hex(c) {
    if (c >= 48 && c <= 57) || (c >= 65 && c <= 70) || (c >= 97 && c <= 102) {
        return 1
    }
    return 0
}

fn urlq_hex_val(c) {
    if c >= 48 && c <= 57 {
        return c - 48
    }
    if c >= 65 && c <= 70 {
        return c - 55
    }
    if c >= 97 && c <= 102 {
        return c - 87
    }
    return -1
}

fn urlq_len_ok(n) {
    if n >= 0 && n <= URLQ_MAX_LEN {
        return 1
    }
    return 0
}

fn urlq_pairs_ok(n) {
    if n >= 0 && n <= URLQ_MAX_PAIRS {
        return 1
    }
    return 0
}
