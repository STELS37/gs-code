// Consolidated pure-GS domain module: std/net_tls.gs
// Members: std/tls13.gs, std/tls13_key_schedule.gs, std/tls13_record_framing.gs, std/tls_record.gs, std/tls_record_hdr.gs

// === begin std/tls13.gs ===
// Canonical GS Standard Library: std/tls13 (ABI v1)
// Pure-GS TLS 1.3 (RFC 8446 / RFC 8448) ClientHello/ServerHello framing,
// extension/key-share geometry, HKDF-Label key schedule, and record-layer
// encrypt/decrypt contract primitives built on std/sha256, std/aes-gcm,
// std/crypto_pqc (PQC-only ML-KEM-768/ML-DSA-65) and std/sha256-protocol (no duplicated crypto engines).
import "std/hdr_status.gs"
import "std/sha256.gs"
import "std/crypto_aead_hash.gs"
import "std/sha256-protocol.gs"

// Protocol versions and fixed framing sizes (RFC 8446 §4, §5)
/// TLS 1.3 handshake/record framing: std tls13 legacy version. params: (none); returns `int` (pure/deterministic contract; check caller bounds).
fn std_tls13_legacy_version() -> int = 771;
/// TLS 1.3 handshake/record framing: std tls13 version. params: (none); returns `int` (pure/deterministic contract; check caller bounds).
fn std_tls13_version() -> int = 772;
/// TLS 1.3 handshake/record framing: std tls13 max ciphertext. params: (none); returns `int` (pure/deterministic contract; check caller bounds).
fn std_tls13_max_ciphertext() -> int = 16640;
// ContentType values (RFC 8446 §5.1)
/// TLS 1.3 handshake/record framing: std tls13 ct alert. params: (none); returns `int` (pure/deterministic contract; check caller bounds).
fn std_tls13_ct_alert() -> int = 21;
/// TLS 1.3 handshake/record framing: std tls13 ct handshake. params: (none); returns `int` (pure/deterministic contract; check caller bounds).
fn std_tls13_ct_handshake() -> int = 22;
/// TLS 1.3 handshake/record framing: std tls13 ct application data. params: (none); returns `int` (pure/deterministic contract; check caller bounds).
fn std_tls13_ct_application_data() -> int = 23;

/// TLS 1.3 handshake/record framing: std tls13 ct valid. params: (ct:int); returns `int` (pure/deterministic contract; check caller bounds).
fn std_tls13_ct_valid(ct:int) -> int =
  ct >= 20 && ct <= 23 ? 1 : 0;

// HandshakeType values (RFC 8446 §4)
/// TLS 1.3 handshake/record framing: std tls13 hs type valid. params: (ht:int); returns `int` (pure/deterministic contract; check caller bounds).
fn std_tls13_hs_type_valid(ht:int) -> int =
  (ht == 1 || ht == 2 || ht == 8 || ht == 11 || ht == 15 || ht == 20) ? 1 : 0;

// Extension types, named groups, and signature schemes (RFC 8446 §4.2)
/// TLS 1.3 handshake/record framing: std tls13 ext supported versions. params: (none); returns `int` (pure/deterministic contract; check caller bounds).
fn std_tls13_ext_supported_versions() -> int = 43;

// Cipher suites (RFC 8446 §B.4)
/// TLS 1.3 handshake/record framing: std tls13 cipher suite valid. params: (suite:int); returns `int` (pure/deterministic contract; check caller bounds).
fn std_tls13_cipher_suite_valid(suite:int) -> int =
  suite == 4865 || suite == 4866 || suite == 4867 ? 1 : 0;

/// TLS 1.3 handshake/record framing: std tls13 key len for suite. params: (suite:int); returns `int` (pure/deterministic contract; check caller bounds).
fn std_tls13_key_len_for_suite(suite:int) -> int =
  suite == 4865 ? 16 : (suite == 4866 || suite == 4867 ? 32 : 0);

// KeyShareEntry framing layout (RFC 8446 wire-size helper; PQC-only policy forbids classical ECDH)
/// TLS 1.3 handshake/record framing: std tls13 key share entry bytes. params: (key_len:int); returns `int` (pure/deterministic contract; check caller bounds).
fn std_tls13_key_share_entry_bytes(key_len:int) -> int =
  4 + std_max(0, key_len);


// ClientHello / ServerHello framing geometry (RFC 8446 §4.1.2, §4.1.3)
/// TLS 1.3 handshake/record framing: std tls13 client hello body bytes. params: (sid_len:int, suites_len:int, exts_len:int); returns `int` (pure/deterministic contract; check caller bounds).
fn std_tls13_client_hello_body_bytes(sid_len:int, suites_len:int, exts_len:int) -> int =
  2 + gs_c_32() + 1 + std_max(0, sid_len) +
  2 + std_max(0, suites_len) + 2 + 2 + std_max(0, exts_len);

/// TLS 1.3 handshake/record framing: std tls13 server hello body bytes. params: (sid_len:int, exts_len:int); returns `int` (pure/deterministic contract; check caller bounds).
fn std_tls13_server_hello_body_bytes(sid_len:int, exts_len:int) -> int =
  2 + gs_c_32() + 1 + std_max(0, sid_len) +
  2 + 1 + 2 + std_max(0, exts_len);

/// TLS 1.3 handshake/record framing: std tls13 handshake total bytes. params: (body_len:int); returns `int` (pure/deterministic contract; check caller bounds).
fn std_tls13_handshake_total_bytes(body_len:int) -> int =
  gs_c_4() + std_max(0, body_len);

/// TLS 1.3 handshake/record framing: std tls13 is hrr marker. params: (b0:int, b1:int, b2:int, b3:int); returns `int` (pure/deterministic contract; check caller bounds).
fn std_tls13_is_hrr_marker(b0:int, b1:int, b2:int, b3:int) -> int =
  (b0 == 207 && b1 == 33 && b2 == 173 && b3 == 116) ? 1 : 0;

// Record-layer framing and AEAD layout (RFC 8446 §5.2)
/// TLS 1.3 handshake/record framing: std tls13 inner plaintext bytes. params: (plaintext_len:int, pad_len:int); returns `int` (pure/deterministic contract; check caller bounds).
fn std_tls13_inner_plaintext_bytes(plaintext_len:int, pad_len:int) -> int =
  std_max(0, plaintext_len) + 1 + std_max(0, pad_len);

/// TLS 1.3 handshake/record framing: std tls13 record encrypt len. params: (plaintext_len:int, pad_len:int); returns `int` (pure/deterministic contract; check caller bounds).
fn std_tls13_record_encrypt_len(plaintext_len:int, pad_len:int) -> int =
  std_tls13_inner_plaintext_bytes(plaintext_len, pad_len) + std_gcm_tag_bytes();

/// TLS 1.3 handshake/record framing: std tls13 record total bytes. params: (plaintext_len:int, inner_ct_bytes:int); returns `int` (pure/deterministic contract; check caller bounds).
fn std_tls13_record_total_bytes(plaintext_len:int, inner_ct_bytes:int) -> int =
  5 + std_max(0, plaintext_len) +
  std_max(0, inner_ct_bytes) + std_gcm_tag_bytes();

/// TLS 1.3 handshake/record framing: std tls13 record len ok. params: (ct:int, legacy_ver:int, len:int); returns `int` (pure/deterministic contract; check caller bounds).
fn std_tls13_record_len_ok(ct:int, legacy_ver:int, len:int) -> int =
  std_tls13_ct_valid(ct) == 1 && legacy_ver == std_tls13_legacy_version() &&
  len >= 0 && len <= std_tls13_max_ciphertext() ? 1 : 0;

// HKDF-Label and key-schedule geometry (RFC 8446 §7.1)
/// TLS 1.3 handshake/record framing: std tls13 hkdf label len. params: (label_len:int, context_len:int); returns `int` (pure/deterministic contract; check caller bounds).
fn std_tls13_hkdf_label_len(label_len:int, context_len:int) -> int =
  2 + 1 + 6 + std_max(0, label_len) + 1 + std_max(0, context_len);

/// TLS 1.3 handshake/record framing: std tls13 hkdf max label bytes. params: (none); returns `int` (pure/deterministic contract; check caller bounds).
fn std_tls13_hkdf_max_label_bytes() -> int = 514;

/// TLS 1.3 handshake/record framing: std tls13 nonce word. params: (iv_word:int, seq:int); returns `int` (pure/deterministic contract; check caller bounds).
fn std_tls13_nonce_word(iv_word:int, seq:int) -> int =
  iv_word ^ seq;

/// TLS 1.3 handshake/record framing: std tls13 transcript words. params: (none); returns `int` (pure/deterministic contract; check caller bounds).
fn std_tls13_transcript_words() -> int =
  gs_c_32() / 4;

/// TLS 1.3 handshake/record framing: std tls13 key schedule stage valid. params: (stage:int); returns `int` (pure/deterministic contract; check caller bounds).
fn std_tls13_key_schedule_stage_valid(stage:int) -> int =
  stage >= 0 && stage <= 2 ? 1 : 0;

/// TLS 1.3 handshake/record framing: std tls13 secret slot words. params: (slot:int); returns `int` (pure/deterministic contract; check caller bounds).
fn std_tls13_secret_slot_words(slot:int) -> int =
  std_max(0, slot) * std_tls13_transcript_words();
// === end std/tls13.gs ===

// === begin std/tls13_key_schedule.gs ===
// std/tls13_key_schedule.gs — RFC 8446 TLS 1.3 HkdfLabel & Schedule Layout Contract (Pure-GS)
// Enforces label<=255, context<=255, out_len<=64, and "tls13 " prefix framing over std/hkdf.

/// TLS 1.3 handshake/record framing: tls13ks max label. params: (none); returns `int` (pure/deterministic contract; check caller bounds).
fn tls13ks_max_label() -> int = 249; // 255 - 6
/// TLS 1.3 handshake/record framing: tls13ks label wire bytes. params: (label_len: int, ctx_len: int, out_len: int); returns `int` (pure/deterministic contract; check caller bounds).
fn tls13ks_label_wire_bytes(label_len: int, ctx_len: int, out_len: int) -> int =
  out_len < 1 || out_len > 64 ? gs_hdr_err3() :
  (label_len < 1 || label_len > tls13ks_max_label() ? gs_hdr_err1() :
  (ctx_len < 0 || ctx_len > 255 ? gs_hdr_err2() :
   2 + 1 + 6 + label_len + 1 + ctx_len));
// === end std/tls13_key_schedule.gs ===

// === begin std/tls13_record_framing.gs ===
// std/tls13_record_framing.gs — RFC 8446 TLS 1.3 Record Layer Framing Contract (Pure-GS)
// Validates content_type (20/21/22/23), legacy_record_version 0x0303, ciphertext<=16640, plaintext<=16384.

/// TLS 1.3 handshake/record framing: tls13rf valid type. params: (ct: int); returns `bool` (`1`/true on match, `0`/false otherwise).
fn tls13rf_valid_type(ct: int) -> bool =
  ct == 20 || ct == 21 || ct == 22 || ct == 23;

/// TLS 1.3 handshake/record framing: tls13rf validate record. params: (ct: int, legacy_ver: int, enc_len: int); returns `int` (pure/deterministic contract; check caller bounds).
fn tls13rf_validate_record(ct: int, legacy_ver: int, enc_len: int) -> int =
  !tls13rf_valid_type(ct) ? gs_hdr_err1() :
  (legacy_ver != 771 ? gs_hdr_err2() :
  (enc_len < 0 || enc_len > 16640 ? gs_hdr_err3() :
  (ct == 23 && enc_len < gs_c_16() + 1 ? gs_hdr_err3() : gs_hdr_ok())));

/// TLS 1.3 handshake/record framing: tls13rf inner plaintext len. params: (enc_len: int, pad_len: int); returns `int` (pure/deterministic contract; check caller bounds).
fn tls13rf_inner_plaintext_len(enc_len: int, pad_len: int) -> int =
  enc_len < gs_c_16() + 1 ? gs_hdr_err3() :
  (pad_len < 0 || pad_len > enc_len - gs_c_16() - 1 ? gs_hdr_err4() :
   enc_len - gs_c_16() - 1 - pad_len);
// === end std/tls13_record_framing.gs ===

// === begin std/tls_record.gs ===
// std/tls_record.gs — Pure-GS zero-libc TLS 1.3 record framing, epoch/seq nonce guard & alert mapping.
// Reuses std/tls13_record_framing & std/tls_record_hdr (zero duplication, RFC 8446).


// TLS record geometry & RFC 8446 nonce sequence ceiling (2^48 - 1 safety margin before KeyUpdate)
/// TLS 1.3 handshake/record framing: std tls rec max seq. params: (none); returns `int` (pure/deterministic contract; check caller bounds).
fn std_tls_rec_max_seq() -> int = 281474976710655;

// TLS 1.3 key epochs
/// TLS 1.3 handshake/record framing: std tls epoch valid. params: (epoch:int); returns `int` (pure/deterministic contract; check caller bounds).
fn std_tls_epoch_valid(epoch:int) -> int =
  (epoch >= 0 && epoch <= 3) ? 1 : 0;

// Monotonic epoch progression (no downgrade allowed).
/// TLS 1.3 handshake/record framing: std tls epoch transition ok. params: (from_ep:int, to_ep:int); returns `int` (pure/deterministic contract; check caller bounds).
fn std_tls_epoch_transition_ok(from_ep:int, to_ep:int) -> int =
  (std_tls_epoch_valid(from_ep) == 0 || std_tls_epoch_valid(to_ep) == 0) ? 0 :
  from_ep == 0 ? ((to_ep == 1 || to_ep == 2) ? 1 : 0) :
  from_ep == 1 ? (to_ep == 2 ? 1 : 0) :
  from_ep == 2 ? (to_ep == 3 ? 1 : 0) : 0;

// Nonce sequence overflow guard (RFC 8446 §5.3).
/// TLS 1.3 handshake/record framing: std tls seq can advance. params: (seq:int); returns `int` (pure/deterministic contract; check caller bounds).
fn std_tls_seq_can_advance(seq:int) -> int =
  (seq >= 0 && seq < std_tls_rec_max_seq()) ? 1 : 0;

/// TLS 1.3 handshake/record framing: std tls seq next. params: (seq:int); returns `int` (negative/`-1` on error or invalid input).
fn std_tls_seq_next(seq:int) -> int =
  std_tls_seq_can_advance(seq) == 1 ? (seq + 1) : (0 - 1);

// Map RFC 8446 alert (level, description) to typed class:
// 0=CLOSE_OK, 1=WARN, 2=FATAL_MAC, 3=FATAL_OVERFLOW, 4=FATAL_CERT, 5=FATAL_HANDSHAKE, 6=FATAL_DECODE, -1=UNKNOWN.
/// TLS 1.3 handshake/record framing: std tls alert class. params: (level:int, desc:int); returns `int` (pure/deterministic contract; check caller bounds).
fn std_tls_alert_class(level:int, desc:int) -> int =
  desc == 0 ? 0 :
  (level != 1 && level != 2) ? (0 - 1) :
  desc == 20 ? 2 :
  desc == 22 ? 3 :
  (desc == 42 || desc == 45) ? 4 :
  (desc == 40 || desc == 70 || desc == 109 || desc == 120) ? 5 :
  (desc == 10 || desc == 47 || desc == 50) ? 6 :
  level == 1 ? 1 : (0 - 1);

// Single fail-closed TLS 1.3 record + epoch/sequence guard composing existing validators.
/// TLS 1.3 handshake/record framing: std tls frame check. params: (ctype:int, legacy_ver:int, rec_len:int, avail:int, epoch:int, seq:int); returns `int` (pure/deterministic contract; check caller bounds).
fn std_tls_frame_check(ctype:int, legacy_ver:int, rec_len:int, avail:int, epoch:int, seq:int) -> int =
  std_tls_epoch_valid(epoch) == 0 ? gs_hdr_err4() :
  std_tls_seq_can_advance(seq) == 0 ? gs_hdr_err4() :
  let r1 = tls13rf_validate_record(ctype, legacy_ver, rec_len) in
  r1 != gs_hdr_ok() ? r1 :
  tls_record_validate(ctype, legacy_ver, rec_len, avail);
// === end std/tls_record.gs ===

// === begin std/tls_record_hdr.gs ===
// std/tls_record_hdr.gs — RFC 5246/8446 TLS 5-Byte Record Header Contract (Pure-GS)
// Validates content_type in 20..23 (CCS/Alert/Handshake/AppData),
// legacy_ver in {0x0301, 0x0302, 0x0303}, length <= 16384 (18432 for AEAD ciphertext), avail >= 5 + len.

/// TLS 1.3 handshake/record framing: tls record validate. params: (ctype: int, legacy_ver: int, rec_len: int, avail: int); returns `int` (pure/deterministic contract; check caller bounds).
fn tls_record_validate(ctype: int, legacy_ver: int, rec_len: int, avail: int) -> int =
  (ctype < 20 || ctype > 23) ? gs_hdr_err1() :
  ((legacy_ver < 769 || legacy_ver > 771) ? gs_hdr_err2() :
  ((rec_len < 0 || rec_len > 16640 || avail < 5 + rec_len) ? gs_hdr_err3() : gs_hdr_ok()));
// === end std/tls_record_hdr.gs ===

/// Restored Wave 8 PQC-safe std helper `std_tls13_max_plaintext`.
fn std_tls13_max_plaintext() -> int = 16384;
/// Restored Wave 8 PQC-safe std helper `std_tls13_record_hdr_bytes`.
fn std_tls13_record_hdr_bytes() -> int = 5;

/// Restored Wave 9 PQC-safe std helper `tls13ks_max_out`.
fn tls13ks_max_out() -> int = 64;

/// Restored Wave 9 PQC-safe std helper `tls13ks_prefix_len`.
fn tls13ks_prefix_len() -> int = 6; // "tls13 "
/// Documented PQC-safe std helper `tls13ks_max_label`.
fn tls13ks_max_label() -> int = 249; // 255 - 6
/// Documented PQC-safe std helper `tls13ks_label_wire_bytes`.
fn tls13ks_label_wire_bytes(label_len: int, ctx_len: int, out_len: int) -> int =
  out_len < 1 || out_len > 64 ? gs_hdr_err3() :
  (label_len < 1 || label_len > tls13ks_max_label() ? gs_hdr_err1() :
  (ctx_len < 0 || ctx_len > 255 ? gs_hdr_err2() :
   2 + 1 + tls13ks_prefix_len() + label_len + 1 + ctx_len));

/// Restored Wave 9 PQC-safe std helper `tls_rec_hdr_len`.
fn tls_rec_hdr_len() -> int = 5;

/// Restored Wave 10 helper `tls13ks_max_ctx` verbatim from 4e6e0510e:std/tls13_key_schedule.gs.
fn tls13ks_max_ctx() -> int = 255;

/// Restored Wave 10 helper `tls13ks_ok` verbatim from 4e6e0510e:std/tls13_key_schedule.gs.
fn tls13ks_ok() -> int = 0;
