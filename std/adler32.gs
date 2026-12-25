// Canonical GS Standard Library: std/adler32 (ABI v1)
// RFC 1950 Adler-32 checksum contract (mod 65521, KAT "Wikipedia" -> 0x11E60398).
import std/bits

fn std_adler32_mod() -> int = 65521;
fn std_adler32_init() -> int = 1;
