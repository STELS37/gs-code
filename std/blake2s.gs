# std/blake2s.gs — RFC 7693 BLAKE2s-256 cryptographic hash contract
# Pure GS module contract: zero heap, block=64 bytes, digest=32 bytes, 10 rounds.

use "std/math"

const BLAKE2S_BLOCK_BYTES  = 64
const BLAKE2S_DIGEST_BYTES = 32
const BLAKE2S_KEY_MAX      = 32
const BLAKE2S_ROUNDS       = 10
const BLAKE2S_MAX_MSG      = 1048576

# RFC 7693 IV (same as SHA-256 initial hash values)
const BLAKE2S_IV0 = 0x6A09E667
const BLAKE2S_IV1 = 0xBB67AE85
const BLAKE2S_IV2 = 0x3C6EF372
const BLAKE2S_IV3 = 0xA54FF53A
const BLAKE2S_IV4 = 0x510E527F
const BLAKE2S_IV5 = 0x9B05688C
const BLAKE2S_IV6 = 0x1F83D9AB
const BLAKE2S_IV7 = 0x5BE0CD19

# Parameter block word 0 for unkeyed BLAKE2s-256: 0x01010000 ^ 32 = 0x01010020
const BLAKE2S_PARAM0_256 = 0x01010020

# RFC 7693 Appendix A BLAKE2s-256("abc")
const BLAKE2S_KAT_ABC_HEX = "508c5e8c327c14e2e1a72ba34eeb452f37458b209ed63a294d999b4c86675982"

const BLAKE2S_OK        = 0
const BLAKE2S_ERR_LEN   = -1
const BLAKE2S_ERR_KEY   = -2
const BLAKE2S_ERR_OUT   = -3

fn blake2s_out_len_ok(out_len) {
    if out_len >= 1 && out_len <= BLAKE2S_DIGEST_BYTES {
        return 1
    }
    return 0
}

fn blake2s_key_len_ok(key_len) {
    if key_len >= 0 && key_len <= BLAKE2S_KEY_MAX {
        return 1
    }
    return 0
}

fn blake2s_contract_ok(out_len, key_len, msg_len) {
    if blake2s_out_len_ok(out_len) == 0 {
        return BLAKE2S_ERR_OUT
    }
    if blake2s_key_len_ok(key_len) == 0 {
        return BLAKE2S_ERR_KEY
    }
    if msg_len < 0 || msg_len > BLAKE2S_MAX_MSG {
        return BLAKE2S_ERR_LEN
    }
    return BLAKE2S_OK
}
