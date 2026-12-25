# std/siphash24.gs — SipHash-2-4 pseudorandom function (Aumasson & Bernstein)
# Pure GS module contract: zero heap, fixed key=16 bytes, output=8 bytes (64-bit LE).

use "std/math"

const SIPHASH_KEY_BYTES = 16
const SIPHASH_OUT_BYTES = 8
const SIPHASH_C_ROUNDS  = 2
const SIPHASH_D_ROUNDS  = 4
const SIPHASH_MAX_MSG   = 65536

# Standard initialization constants ("somepseudorandomlygeneratedbytes")
const SIPHASH_V0_INIT = 0x736f6d6570736575
const SIPHASH_V1_INIT = 0x646f72616e646f6d
const SIPHASH_V2_INIT = 0x6c7967656e657261
const SIPHASH_V3_INIT = 0x7465646279746573

# Official 15-byte test vector (key 00..0f, msg 00..0e): 0xa129ca6149be45e5
const SIPHASH_KAT15_HEX = "a129ca6149be45e5"

const SIPHASH_OK        = 0
const SIPHASH_ERR_KEY   = -1
const SIPHASH_ERR_RANGE = -2

fn siphash_key_ok(key_len) {
    if key_len == SIPHASH_KEY_BYTES {
        return 1
    }
    return 0
}

fn siphash_msg_len_ok(msg_len) {
    if msg_len >= 0 && msg_len <= SIPHASH_MAX_MSG {
        return 1
    }
    return 0
}

fn siphash_contract_ok(key_len, msg_len) {
    if siphash_key_ok(key_len) == 0 {
        return SIPHASH_ERR_KEY
    }
    if siphash_msg_len_ok(msg_len) == 0 {
        return SIPHASH_ERR_RANGE
    }
    return SIPHASH_OK
}
