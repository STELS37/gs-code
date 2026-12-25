# std/tlv_ber.gs — ITU-T X.690 BER/TLV length & tag validator contract
# Pure GS module contract: reuses std/asn1_der, zero heap, rejects indefinite (0x80) & overlong length.

use "std/math"
use "std/asn1_der"

const BER_OK             = 0
const BER_ERR_BOUNDS     = -1
const BER_ERR_INDEFINITE = -2
const BER_ERR_OVERLONG   = -3
const BER_ERR_TAG        = -4
const BER_MAX_LEN_BYTES  = 4

fn ber_tag_class(tag) {
    return (tag >> 6) & 3
}

fn ber_tag_constructed(tag) {
    if (tag & 0x20) != 0 {
        return 1
    }
    return 0
}

fn ber_len_bytes_ok(n) {
    if n >= 1 && n <= BER_MAX_LEN_BYTES {
        return 1
    }
    return 0
}
