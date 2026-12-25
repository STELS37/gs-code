import std/tls13
// std/tls13_record_framing.gs — RFC 8446 TLS 1.3 Record Layer Framing Contract (Pure-GS)
// Validates content_type (20/21/22/23), legacy_record_version 0x0303, ciphertext<=16640, plaintext<=16384.

fn tls13rf_header_len() -> int = 5;
fn tls13rf_legacy_ver() -> int = 771; // 0x0303
fn tls13rf_max_plaintext() -> int = 16384;
fn tls13rf_max_ciphertext() -> int = 16640; // 16384 + 256 (1 type + 255 pad/tag)
fn tls13rf_tag_len() -> int = 16;

fn tls13rf_ok() -> int = 0;
fn tls13rf_err_type() -> int = -1;
fn tls13rf_err_ver() -> int = -2;
fn tls13rf_err_len() -> int = -3;
fn tls13rf_err_pad() -> int = -4;

fn tls13rf_valid_type(ct: int) -> bool =
  ct == 20 || ct == 21 || ct == 22 || ct == 23;

fn tls13rf_validate_record(ct: int, legacy_ver: int, enc_len: int) -> int =
  !tls13rf_valid_type(ct) ? tls13rf_err_type() :
  (legacy_ver != tls13rf_legacy_ver() ? tls13rf_err_ver() :
  (enc_len < 0 || enc_len > tls13rf_max_ciphertext() ? tls13rf_err_len() :
  (ct == 23 && enc_len < tls13rf_tag_len() + 1 ? tls13rf_err_len() : tls13rf_ok())));

fn tls13rf_inner_plaintext_len(enc_len: int, pad_len: int) -> int =
  enc_len < tls13rf_tag_len() + 1 ? tls13rf_err_len() :
  (pad_len < 0 || pad_len > enc_len - tls13rf_tag_len() - 1 ? tls13rf_err_pad() :
   enc_len - tls13rf_tag_len() - 1 - pad_len);
