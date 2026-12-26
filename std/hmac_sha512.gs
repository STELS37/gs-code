// Canonical GS Standard Library: std/hmac_sha512 (ABI v1)
// RFC 4231 / RFC 2104 HMAC-SHA512 contract facade reusing std/sha512 (block=128, digest=64).
import std/sha512

fn std_hmac_sha512_ipad() -> int = 54;  // 0x36
fn std_hmac_sha512_opad() -> int = 92;  // 0x5c
