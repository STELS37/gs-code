// Canonical GS Standard Library: std/chacha20_poly1305 (ABI v1)
// RFC 8439 Section 2.8 AEAD_CHACHA20_POLY1305 composing std/chacha20 + std/poly1305.
import std/chacha20
import std/poly1305

fn std_aead_key_len() -> int = 32;
fn std_aead_nonce_len() -> int = 12;
fn std_aead_tag_len() -> int = 16;

fn std_aead_pad16(n:int) -> int =
  let r = (n % 16) in
  r == 0 ? 0 : (16 - r);

fn std_aead_mac_data_len(aad_len:int, ct_len:int) -> int =
  (aad_len >= 0 && ct_len >= 0) ?
    (aad_len + std_aead_pad16(aad_len) + ct_len + std_aead_pad16(ct_len) + 16) : -1;
