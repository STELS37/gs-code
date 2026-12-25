import std/asn1_der
// std/x509_tbs_layout.gs — RFC 5280 X.509 TBSCertificate Structural Bounds Contract (Pure-GS)
// Validates version (v1=0/v2=1/v3=2), positive serial 1..20B, notBefore<notAfter, SPKI>0.

fn x509_max_serial_bytes() -> int = 20;
fn x509_ok() -> int = 0;
fn x509_err_ver() -> int = -1;
fn x509_err_serial() -> int = -2;
fn x509_err_validity() -> int = -3;
fn x509_err_spki() -> int = -4;
fn x509_err_ext() -> int = -5;

fn x509_validate_tbs(ver: int, serial_len: int, not_before: int, not_after: int,
                     spki_len: int, has_extensions: bool) -> int =
  ver < 0 || ver > 2 ? x509_err_ver() :
  (serial_len < 1 || serial_len > x509_max_serial_bytes() ? x509_err_serial() :
  (not_after <= not_before ? x509_err_validity() :
  (spki_len <= 0 || spki_len > 16384 ? x509_err_spki() :
  (has_extensions && ver != 2 ? x509_err_ext() : x509_ok()))));
