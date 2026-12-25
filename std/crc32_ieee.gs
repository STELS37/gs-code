# std/crc32_ieee.gs — IEEE 802.3 CRC-32 checksum contract
# Pure GS module contract: reflected polynomial 0xEDB88320, init/xorout 0xFFFFFFFF.

use "std/math"

const CRC32_IEEE_POLY     = 0xEDB88320
const CRC32_IEEE_INIT     = 0xFFFFFFFF
const CRC32_IEEE_XOROUT   = 0xFFFFFFFF
const CRC32_IEEE_KAT_1_9  = 0xCBF43926
const CRC32_IEEE_MAX_LEN  = 16777216

const CRC32_OK            = 0
const CRC32_ERR_LEN       = -1

fn crc32_ieee_len_ok(n) {
    if n >= 0 && n <= CRC32_IEEE_MAX_LEN {
        return 1
    }
    return 0
}
