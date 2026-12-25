# std/ulid.gs — ULID 128-bit lexicographically sortable identifier contract
# Pure GS module contract: reuses std/base32_crockford, 26 chars, first char '0'..'7'.

use "std/math"
use "std/base32_crockford"

const ULID_LEN           = 26
const ULID_TS_CHARS      = 10
const ULID_RAND_CHARS    = 16

const ULID_OK            = 0
const ULID_ERR_LEN       = -1
const ULID_ERR_CHAR      = -2
const ULID_ERR_OVERFLOW  = -3

fn ulid_first_char_ok(c) {
    if c >= 48 && c <= 55 {
        return 1
    }
    return 0
}

fn ulid_len_ok(n) {
    if n == ULID_LEN {
        return 1
    }
    return 0
}
