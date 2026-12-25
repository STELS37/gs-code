// Canonical GS Standard Library: std/hkdf_sha512 (ABI v1)
// RFC 5869 HKDF-SHA512 Extract+Expand contract facade reusing std/hmac_sha512.
import std/hmac_sha512
import std/chacha20

fn std_hkdf_sha512_hash_len() -> int = 64;
fn std_hkdf_sha512_max_okm_len() -> int = 16320;
fn std_hkdf_sha512_blocks_needed(l:int) -> int = std_chacha20_blocks_needed(l);
fn std_hkdf_sha512_okm_len_ok(l:int) -> int = (l >= 0 && l <= 16320) ? 1 : 0;
