// std/x509_tbs.gs — Pure-GS zero-libc RFC 5280 X.509 TBSCertificate, DER TLV,
// UTCTime/GeneralizedTime calendar & SAN hostname wildcard validators.
// Reuses std/x509_tbs_layout, std/asn1_der & std/hdr_status (zero duplication).

import std/hdr_status
import std/asn1_der
import std/x509_tbs_layout

// Gregorian leap year check (mirrors gs_dns_x509.c is_leap_year).
fn x509_is_leap_year(year:int) -> int =
  (year % 400 == 0) ? 1 :
  (year % 100 == 0) ? 0 :
  (year % 4 == 0) ? 1 : 0;

// Days in calendar month 1..12 (0 for invalid month).
fn x509_days_in_month(year:int, month:int) -> int =
  (month < 1 || month > 12) ? 0 :
  month == 2 ? (x509_is_leap_year(year) == 1 ? 29 : 28) :
  (month == 4 || month == 6 || month == 9 || month == 11) ? 30 : 31;

// Validate Gregorian calendar timestamp (RFC 5280 UTCTime/GeneralizedTime fields).
fn x509_time_fields_ok(year:int, month:int, day:int, hour:int, min:int, sec:int) -> int =
  (year < 1950 || year > 9999) ? gs_hdr_err1() :
  let dim = x509_days_in_month(year, month) in
  (dim == 0 || day < 1 || day > dim) ? gs_hdr_err2() :
  (hour < 0 || hour > 23 || min < 0 || min > 59 || sec < 0 || sec > 59) ? gs_hdr_err3() :
  gs_hdr_ok();

// Bounded ASN.1 DER TLV frame check (mirrors gs_dns_x509.c der_read_tlv).
// Checks tag != 0, definite length in [0..65535], and hdr_len + val_len <= avail.
fn x509_der_tlv_ok(tag:int, hdr_len:int, val_len:int, avail:int) -> int =
  (tag <= 0 || tag > 255) ? gs_hdr_err1() :
  (hdr_len < 2 || hdr_len > 5) ? gs_hdr_err2() :
  (val_len < 0 || val_len > 65535) ? gs_hdr_err3() :
  (avail < (hdr_len + val_len)) ? gs_hdr_err4() :
  gs_hdr_ok();

// Validate SAN DNSName wildcard rule (RFC 6125):
// wildcard allowed only as leftmost single label "*.example.tld" (>=2 dots after "*.").
fn x509_san_wildcard_ok(has_wildcard:int, is_leftmost_label:int, dots_count:int, label_len:int) -> int =
  has_wildcard == 0 ? (label_len >= 1 && label_len <= 63 ? 1 : 0) :
  (is_leftmost_label == 1 && dots_count >= 2 && label_len >= 1 && label_len <= 63) ? 1 : 0;

// Fail-closed TBSCertificate structural validator reusing x509_validate_tbs().
fn x509_tbs_check(ver:int, serial_len:int, not_before:int, not_after:int,
                  spki_len:int, has_ext:int, tlv_tag:int, tlv_hdr:int, tlv_avail:int) -> int =
  let rc1 = x509_der_tlv_ok(tlv_tag, tlv_hdr, spki_len, tlv_avail) in
  rc1 != gs_hdr_ok() ? rc1 :
  x509_validate_tbs(ver, serial_len, not_before, not_after, spki_len, has_ext != 0);

// RFC 6125 SAN hostname match decision contract (mirrors gs_dns_x509.c san_hostname_match).
// Accepts exact equality OR validated leftmost wildcard with matching tail & label dot count.
fn x509_san_host_match_ok(exact_eq:int, wildcard_ok:int, tail_eq:int, host_dots:int, pat_dots:int) -> int =
  exact_eq == 1 ? 1 :
  (wildcard_ok == 1 && tail_eq == 1 && host_dots >= 2 && host_dots == pat_dots) ? 1 : 0;
