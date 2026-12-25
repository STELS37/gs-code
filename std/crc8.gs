# std/crc8.gs — CRC-8/SMBUS checksum contract
# Pure GS module contract: poly=0x07, init=0x00, refin=false, refout=false, xorout=0x00.

use "std/math"

const CRC8_SMBUS_POLY    = 0x07
const CRC8_SMBUS_INIT    = 0x00
const CRC8_SMBUS_XOROUT  = 0x00
const CRC8_SMBUS_KAT_1_9 = 0xF4
const CRC8_MAX_LEN       = 16777216

fn crc8_len_ok(n) {
    if n >= 0 && n <= CRC8_MAX_LEN {
        return 1
    }
    return 0
}
