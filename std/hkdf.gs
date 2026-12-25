// Canonical GS Standard Library: std/hkdf (ABI v1)
// RFC 5869 HKDF-SHA256 Extract+Expand contract facade reusing std/hmac.
import std/hmac

fn std_hkdf_sha256_hash_len() -> int = 32;
fn std_hkdf_sha256_max_okm_len() -> int = 8160;
fn std_hkdf_blocks_needed(l:int) -> int = l > 0 ? ((l + 31) / 32) : 0;
fn std_hkdf_okm_len_ok(l:int) -> int = (l >= 0 && l <= 8160) ? 1 : 0;
