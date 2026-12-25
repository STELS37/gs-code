import std/hdr_status
import std/asn1_der
// std/x509_tbs_layout.gs — RFC 5280 X.509 TBSCertificate Structural Bounds Contract (Pure-GS)
// Validates version (v1=0/v2=1/v3=2), positive serial 1..20B, notBefore<notAfter, SPKI>0.

fn x509_max_serial_bytes() -> int = 20;

fn x509_validate_tbs(ver: int, serial_len: int, not_before: int, not_after: int,
                     spki_len: int, has_extensions: bool) -> int =
  ver < 0 || ver > 2 ? gs_hdr_err1() :
  (serial_len < 1 || serial_len > x509_max_serial_bytes() ? gs_hdr_err2() :
  (not_after <= not_before ? gs_hdr_err3() :
  (spki_len <= 0 || spki_len > 16384 ? gs_hdr_err4() :
  (has_extensions && ver != 2 ? gs_hdr_err5() : gs_hdr_ok()))));
