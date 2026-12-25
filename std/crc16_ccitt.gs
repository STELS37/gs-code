# std/crc16_ccitt.gs — CRC-16/CCITT-FALSE checksum contract
# Pure GS module contract: poly=0x1021, init=0xFFFF, refin=false, refout=false, xorout=0x0000.

use "std/math"

const CRC16_CCITT_POLY    = 0x1021
const CRC16_CCITT_INIT    = 0xFFFF
const CRC16_CCITT_XOROUT  = 0x0000
const CRC16_CCITT_KAT_1_9 = 0x29B1
const CRC16_MAX_LEN       = 16777216

fn crc16_ccitt_len_ok(n) {
    if n >= 0 && n <= CRC16_MAX_LEN {
        return 1
    }
    return 0
}
