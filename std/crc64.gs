// Canonical GS Standard Library: std/crc64 (ABI v1)
// CRC-64/ECMA-182 XZ checksum contract (reflected poly 0xC96C5795D7870F42, KAT "123456789" -> 0x995DC9BBDF1939FA).
import std/bits

fn std_crc64_width_bits() -> int = 64;
fn std_crc64_len_ok(msg_len:int) -> int = msg_len >= 0 ? 1 : 0;
