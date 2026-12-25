# std/base58.gs — Bitcoin Base58 alphabet & validation contract
# Pure GS module contract: zero heap, omits '0', 'O', 'I', 'l'; preserves leading zeros as '1'.

use "std/math"

const B58_ALPHABET = "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz"
const B58_MAX_IN   = 1024

const B58_OK         = 0
const B58_ERR_CHAR   = -1
const B58_ERR_BOUNDS = -2

fn b58_forbidden_char(c) {
    if c == 48 || c == 79 || c == 73 || c == 108 {
        return 1
    }
    return 0
}

fn b58_len_ok(n) {
    if n >= 0 && n <= B58_MAX_IN {
        return 1
    }
    return 0
}
