# std/dns_wire.gs — RFC 1035 DNS wire-format label/name & pointer loop guard
# Pure GS module contract: zero heap, label<=63, name<=255, rejects forward/cyclic pointers.

use "std/math"

const DNS_HEADER_BYTES = 12
const DNS_MAX_LABEL    = 63
const DNS_MAX_NAME     = 255
const DNS_MAX_JUMPS    = 16
const DNS_PTR_MASK     = 0xC0
const DNS_OFFSET_MASK  = 0x3FFF

const DNS_OK           = 0
const DNS_ERR_BOUNDS   = -1
const DNS_ERR_LABEL    = -2
const DNS_ERR_NAME_LEN = -3
const DNS_ERR_PTR_FWD  = -4
const DNS_ERR_PTR_LOOP = -5
const DNS_ERR_LABEL_TY = -6

fn dns_label_len_ok(n) {
    if n >= 1 && n <= DNS_MAX_LABEL {
        return 1
    }
    return 0
}

fn dns_name_len_ok(n) {
    if n >= 0 && n <= DNS_MAX_NAME {
        return 1
    }
    return 0
}

fn dns_ptr_is_backward(cur_off, target_off) {
    if target_off >= 0 && target_off < cur_off {
        return 1
    }
    return 0
}

fn dns_jump_count_ok(jumps) {
    if jumps >= 0 && jumps <= DNS_MAX_JUMPS {
        return 1
    }
    return 0
}
