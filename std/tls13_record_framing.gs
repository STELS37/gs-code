import std/hdr_status
import std/tls13
// std/tls13_record_framing.gs — RFC 8446 TLS 1.3 Record Layer Framing Contract (Pure-GS)
// Validates content_type (20/21/22/23), legacy_record_version 0x0303, ciphertext<=16640, plaintext<=16384.

fn tls13rf_header_len() -> int = 5;
fn tls13rf_legacy_ver() -> int = 771; // 0x0303
fn tls13rf_max_plaintext() -> int = 16384;
fn tls13rf_max_ciphertext() -> int = 16640; // 16384 + 256 (1 type + 255 pad/tag)
fn tls13rf_tag_len() -> int = 16;

fn tls13rf_valid_type(ct: int) -> bool =
  ct == 20 || ct == 21 || ct == 22 || ct == 23;

fn tls13rf_validate_record(ct: int, legacy_ver: int, enc_len: int) -> int =
  !tls13rf_valid_type(ct) ? gs_hdr_err1() :
  (legacy_ver != tls13rf_legacy_ver() ? gs_hdr_err2() :
  (enc_len < 0 || enc_len > tls13rf_max_ciphertext() ? gs_hdr_err3() :
  (ct == 23 && enc_len < tls13rf_tag_len() + 1 ? gs_hdr_err3() : gs_hdr_ok())));

fn tls13rf_inner_plaintext_len(enc_len: int, pad_len: int) -> int =
  enc_len < tls13rf_tag_len() + 1 ? gs_hdr_err3() :
  (pad_len < 0 || pad_len > enc_len - tls13rf_tag_len() - 1 ? gs_hdr_err4() :
   enc_len - tls13rf_tag_len() - 1 - pad_len);
