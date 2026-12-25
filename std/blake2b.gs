# std/blake2b.gs — RFC 7693 BLAKE2b-512 cryptographic hash contract
# Pure GS module contract: zero heap, block=128 bytes, digest=64 bytes, 12 rounds.

use "std/math"

const BLAKE2B_BLOCK_BYTES  = 128
const BLAKE2B_DIGEST_BYTES = 64
const BLAKE2B_KEY_MAX      = 64
const BLAKE2B_ROUNDS       = 12
const BLAKE2B_MAX_MSG      = 1048576

# RFC 7693 IV (same as SHA-512 initial hash values)
const BLAKE2B_IV0 = 0x6a09e667f3bcc908
const BLAKE2B_IV1 = 0xbb67ae8584caa73b
const BLAKE2B_IV2 = 0x3c6ef372fe94f82b
const BLAKE2B_IV3 = 0xa54ff53a5f1d36f1
const BLAKE2B_IV4 = 0x510e527fade682d1
const BLAKE2B_IV5 = 0x9b05688c2b3e6c1f
const BLAKE2B_IV6 = 0x1f83d9abfb41bd6b
const BLAKE2B_IV7 = 0x5be0cd19137e2179

# Parameter block word 0 for unkeyed BLAKE2b-512: 0x01010000 ^ 64 = 0x01010040
const BLAKE2B_PARAM0_512 = 0x01010040

# RFC 7693 Appendix A BLAKE2b-512("abc")
const BLAKE2B_KAT_ABC_HEX = "ba80a53f981c4d0d6a2797b69f12f6e94c212f14685ac4b74b12bb6fdbffa2d17d87c5392aab792dc252d5de4533cc9518d38aa8dbf1925ab92386edd4009923"

const BLAKE2B_OK      = 0
const BLAKE2B_ERR_LEN = -1
const BLAKE2B_ERR_KEY = -2
const BLAKE2B_ERR_OUT = -3

fn blake2b_out_len_ok(out_len) {
    if out_len >= 1 && out_len <= BLAKE2B_DIGEST_BYTES {
        return 1
    }
    return 0
}

fn blake2b_key_len_ok(key_len) {
    if key_len >= 0 && key_len <= BLAKE2B_KEY_MAX {
        return 1
    }
    return 0
}

fn blake2b_contract_ok(out_len, key_len, msg_len) {
    if blake2b_out_len_ok(out_len) == 0 {
        return BLAKE2B_ERR_OUT
    }
    if blake2b_key_len_ok(key_len) == 0 {
        return BLAKE2B_ERR_KEY
    }
    if msg_len < 0 || msg_len > BLAKE2B_MAX_MSG {
        return BLAKE2B_ERR_LEN
    }
    return BLAKE2B_OK
}
