// std/tls_record_hdr.gs — RFC 5246/8446 TLS 5-Byte Record Header Contract (Pure-GS)
// Validates content_type in 20..23 (CCS/Alert/Handshake/AppData),
// legacy_ver in {0x0301, 0x0302, 0x0303}, length <= 16384 (18432 for AEAD ciphertext), avail >= 5 + len.

fn tls_rec_hdr_len() -> int = 5;
fn tls_rec_max_len() -> int = 16640;
fn tls_ok() -> int = 0;
fn tls_err_type() -> int = -1;
fn tls_err_ver() -> int = -2;
fn tls_err_len() -> int = -3;

fn tls_record_validate(ctype: int, legacy_ver: int, rec_len: int, avail: int) -> int =
  (ctype < 20 || ctype > 23) ? tls_err_type() :
  ((legacy_ver < 769 || legacy_ver > 771) ? tls_err_ver() :
  ((rec_len < 0 || rec_len > tls_rec_max_len() || avail < tls_rec_hdr_len() + rec_len) ? tls_err_len() : tls_ok()));
