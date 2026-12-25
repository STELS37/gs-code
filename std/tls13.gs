// Canonical GS Standard Library: std/tls13 (ABI v1)
// Pure-GS TLS 1.3 (RFC 8446 / RFC 8448) record framing, HKDF-Label geometry,
// and key-schedule contract primitives built on std/sha256, std/aes-gcm, std/x25519.
import std/sha256
import std/aes-gcm
import std/x25519
import std/sha256-protocol

fn std_tls13_legacy_version() -> int = 771;
fn std_tls13_version() -> int = 772;
fn std_tls13_record_hdr_bytes() -> int = 5;
fn std_tls13_max_plaintext() -> int = 16384;
fn std_tls13_max_ciphertext() -> int = 16640;
fn std_tls13_tag_bytes() -> int = 16;
fn std_tls13_hash_bytes() -> int = 32;
fn std_tls13_iv_bytes() -> int = 12;

fn std_tls13_ct_valid(ct:int) -> int =
  ct >= 20 && ct <= 23 ? 1 : 0;

fn std_tls13_cipher_suite_valid(suite:int) -> int =
  suite == 4865 || suite == 4866 || suite == 4867 ? 1 : 0;

fn std_tls13_key_len_for_suite(suite:int) -> int =
  suite == 4865 ? 16 : (suite == 4866 || suite == 4867 ? 32 : 0);

fn std_tls13_record_total_bytes(plaintext_len:int, inner_ct_bytes:int) -> int =
  std_tls13_record_hdr_bytes() + std_max(0, plaintext_len) +
  std_max(0, inner_ct_bytes) + std_gcm_tag_bytes();

fn std_tls13_record_len_ok(ct:int, legacy_ver:int, len:int) -> int =
  std_tls13_ct_valid(ct) == 1 && legacy_ver == std_tls13_legacy_version() &&
  len >= 0 && len <= std_tls13_max_ciphertext() ? 1 : 0;

fn std_tls13_hkdf_label_len(label_len:int, context_len:int) -> int =
  2 + 1 + 6 + std_max(0, label_len) + 1 + std_max(0, context_len);

fn std_tls13_nonce_word(iv_word:int, seq:int) -> int =
  iv_word ^ seq;

fn std_tls13_transcript_words() -> int =
  std_tls13_hash_bytes() / 4;
