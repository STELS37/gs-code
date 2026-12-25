// Canonical GS Standard Library: std/tls13 (ABI v1)
// Pure-GS TLS 1.3 (RFC 8446 / RFC 8448) ClientHello/ServerHello framing,
// extension/key-share geometry, HKDF-Label key schedule, and record-layer
// encrypt/decrypt contract primitives built on std/sha256, std/aes-gcm,
// std/x25519, and std/sha256-protocol (no duplicated crypto engines).
import std/sha256
import std/aes-gcm
import std/x25519
import std/sha256-protocol

// Protocol versions and fixed framing sizes (RFC 8446 §4, §5)
fn std_tls13_legacy_version() -> int = 771;
fn std_tls13_version() -> int = 772;
fn std_tls13_record_hdr_bytes() -> int = 5;
fn std_tls13_handshake_hdr_bytes() -> int = 4;
fn std_tls13_random_bytes() -> int = 32;
fn std_tls13_max_plaintext() -> int = 16384;
fn std_tls13_max_ciphertext() -> int = 16640;
fn std_tls13_tag_bytes() -> int = 16;
fn std_tls13_hash_bytes() -> int = 32;
fn std_tls13_iv_bytes() -> int = 12;

// ContentType values (RFC 8446 §5.1)
fn std_tls13_ct_change_cipher_spec() -> int = 20;
fn std_tls13_ct_alert() -> int = 21;
fn std_tls13_ct_handshake() -> int = 22;
fn std_tls13_ct_application_data() -> int = 23;

fn std_tls13_ct_valid(ct:int) -> int =
  ct >= 20 && ct <= 23 ? 1 : 0;

// HandshakeType values (RFC 8446 §4)
fn std_tls13_hs_client_hello() -> int = 1;
fn std_tls13_hs_server_hello() -> int = 2;
fn std_tls13_hs_encrypted_extensions() -> int = 8;
fn std_tls13_hs_certificate() -> int = 11;
fn std_tls13_hs_certificate_verify() -> int = 15;
fn std_tls13_hs_finished() -> int = 20;

fn std_tls13_hs_type_valid(ht:int) -> int =
  (ht == 1 || ht == 2 || ht == 8 || ht == 11 || ht == 15 || ht == 20) ? 1 : 0;

// Extension types, named groups, and signature schemes (RFC 8446 §4.2)
fn std_tls13_ext_server_name() -> int = 0;
fn std_tls13_ext_supported_groups() -> int = 10;
fn std_tls13_ext_signature_algorithms() -> int = 13;
fn std_tls13_ext_supported_versions() -> int = 43;
fn std_tls13_ext_psk_key_exchange_modes() -> int = 45;
fn std_tls13_ext_key_share() -> int = 51;

fn std_tls13_group_x25519() -> int = 29;
fn std_tls13_sig_ecdsa_secp256r1_sha256() -> int = 1027;
fn std_tls13_sig_rsa_pss_rsae_sha256() -> int = 2052;
fn std_tls13_sig_ed25519() -> int = 2055;

// Cipher suites (RFC 8446 §B.4)
fn std_tls13_cipher_suite_valid(suite:int) -> int =
  suite == 4865 || suite == 4866 || suite == 4867 ? 1 : 0;

fn std_tls13_key_len_for_suite(suite:int) -> int =
  suite == 4865 ? 16 : (suite == 4866 || suite == 4867 ? 32 : 0);

// KeyShareEntry layout delegating key size to std/x25519
fn std_tls13_key_share_entry_bytes(key_len:int) -> int =
  4 + std_max(0, key_len);

fn std_tls13_x25519_key_share_bytes() -> int =
  std_tls13_key_share_entry_bytes(std_x25519_key_bytes());

// ClientHello / ServerHello framing geometry (RFC 8446 §4.1.2, §4.1.3)
fn std_tls13_client_hello_body_bytes(sid_len:int, suites_len:int, exts_len:int) -> int =
  2 + std_tls13_random_bytes() + 1 + std_max(0, sid_len) +
  2 + std_max(0, suites_len) + 2 + 2 + std_max(0, exts_len);

fn std_tls13_server_hello_body_bytes(sid_len:int, exts_len:int) -> int =
  2 + std_tls13_random_bytes() + 1 + std_max(0, sid_len) +
  2 + 1 + 2 + std_max(0, exts_len);

fn std_tls13_handshake_total_bytes(body_len:int) -> int =
  std_tls13_handshake_hdr_bytes() + std_max(0, body_len);

fn std_tls13_is_hrr_marker(b0:int, b1:int, b2:int, b3:int) -> int =
  (b0 == 207 && b1 == 33 && b2 == 173 && b3 == 116) ? 1 : 0;

// Record-layer framing and AEAD layout (RFC 8446 §5.2)
fn std_tls13_aead_aad_bytes() -> int = 5;

fn std_tls13_inner_plaintext_bytes(plaintext_len:int, pad_len:int) -> int =
  std_max(0, plaintext_len) + 1 + std_max(0, pad_len);

fn std_tls13_record_encrypt_len(plaintext_len:int, pad_len:int) -> int =
  std_tls13_inner_plaintext_bytes(plaintext_len, pad_len) + std_gcm_tag_bytes();

fn std_tls13_record_total_bytes(plaintext_len:int, inner_ct_bytes:int) -> int =
  std_tls13_record_hdr_bytes() + std_max(0, plaintext_len) +
  std_max(0, inner_ct_bytes) + std_gcm_tag_bytes();

fn std_tls13_record_len_ok(ct:int, legacy_ver:int, len:int) -> int =
  std_tls13_ct_valid(ct) == 1 && legacy_ver == std_tls13_legacy_version() &&
  len >= 0 && len <= std_tls13_max_ciphertext() ? 1 : 0;

// HKDF-Label and key-schedule geometry (RFC 8446 §7.1)
fn std_tls13_hkdf_label_len(label_len:int, context_len:int) -> int =
  2 + 1 + 6 + std_max(0, label_len) + 1 + std_max(0, context_len);

fn std_tls13_hkdf_max_label_bytes() -> int = 514;

fn std_tls13_nonce_word(iv_word:int, seq:int) -> int =
  iv_word ^ seq;

fn std_tls13_transcript_words() -> int =
  std_tls13_hash_bytes() / 4;

fn std_tls13_key_schedule_stage_valid(stage:int) -> int =
  stage >= 0 && stage <= 2 ? 1 : 0;

fn std_tls13_secret_slot_words(slot:int) -> int =
  std_max(0, slot) * std_tls13_transcript_words();
