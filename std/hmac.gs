// Canonical GS Standard Library: std/hmac (ABI v1)
// RFC 2104 HMAC-SHA256 contract facade (block=64, digest=32, ipad=0x36, opad=0x5c).
import std/sha256

fn std_hmac_sha256_block_size() -> int = 64;
fn std_hmac_sha256_digest_size() -> int = 32;
fn std_hmac_ipad_byte() -> int = 54;
fn std_hmac_opad_byte() -> int = 92;
fn std_hmac_blocks_needed(out_len:int) -> int = out_len > 0 ? ((out_len + 31) / 32) : 0;
