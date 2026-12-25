# std/quoted_printable.gs — RFC 2045 Quoted-Printable strict validator & decoder
# Pure GS module contract: zero heap, strict uppercase =XX hex, soft line break =\r\n / =\n.

use "std/math"

const QP_OK          = 0
const QP_ERR_HEX     = -1
const QP_ERR_TRUNC   = -2
const QP_ERR_CTRL    = -3
const QP_ERR_BOUNDS  = -4
const QP_MAX_LEN     = 65536

fn qp_is_upper_hex(c) {
    if (c >= 48 && c <= 57) || (c >= 65 && c <= 70) {
        return 1
    }
    return 0
}

fn qp_len_ok(n) {
    if n >= 0 && n <= QP_MAX_LEN {
        return 1
    }
    return 0
}
