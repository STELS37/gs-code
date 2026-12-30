// Consolidated pure-GS domain module: std/crypto_asn1_x509.gs
// Members: std/asn1_der.gs, std/asn1_tlv_scan.gs, std/x509_tbs.gs, std/x509_tbs_layout.gs

// === begin std/asn1_der.gs ===
// Canonical GS Standard Library: std/asn1_der (ABI v1)
// X.690 DER strict definite-length TLV parser/validator contracts (zero heap, depth<=16).
import "std/hdr_status.gs"
import "std/bits.gs"

/// ASN.1 DER / X.509 certificate: std asn1 der is constructed. params: (tag:int); returns `int` (pure/deterministic contract; check caller bounds).
fn std_asn1_der_is_constructed(tag:int) -> int = (tag & 32) != 0 ? 1 : 0;
/// ASN.1 DER / X.509 certificate: std asn1 der len is short. params: (len_byte:int); returns `int` (pure/deterministic contract; check caller bounds).
fn std_asn1_der_len_is_short(len_byte:int) -> int = (len_byte >= 0 && len_byte <= 127) ? 1 : 0;
/// ASN.1 DER / X.509 certificate: std asn1 der len is indefinite. params: (len_byte:int); returns `int` (pure/deterministic contract; check caller bounds).
fn std_asn1_der_len_is_indefinite(len_byte:int) -> int = len_byte == 128 ? 1 : 0;
// === end std/asn1_der.gs ===

// === begin std/asn1_tlv_scan.gs ===
// std/asn1_tlv_scan.gs — ITU-T X.690 ASN.1 DER TLV Header Contract (Pure-GS)
// Validates non-zero tag, short form (len_byte < 128) or long form (1..4 len octets),
// rejects indefinite length (0x80) and reserved 0xFF, checks total bytes <= avail.

/// ASN.1 DER / X.509 certificate: asn1 tlv validate. params: (tag: int, len_byte: int, decoded_len: int, avail: int); returns `int` (pure/deterministic contract; check caller bounds).
fn asn1_tlv_validate(tag: int, len_byte: int, decoded_len: int, avail: int) -> int =
  (tag <= 0 || tag > 254) ? gs_hdr_err1() :
  ((len_byte == 128 || len_byte == 255) ? gs_hdr_err2() :
  let hdr_len = len_byte < 128 ? 2 : 2 + (len_byte & 127) in
  ((len_byte >= 128 && (len_byte & 127) > 4) ? gs_hdr_err2() :
  ((decoded_len < 0 || avail < hdr_len + decoded_len) ? gs_hdr_err3() : gs_hdr_ok())));
// === end std/asn1_tlv_scan.gs ===

// === begin std/x509_tbs.gs ===
// std/x509_tbs.gs — Pure-GS zero-libc RFC 5280 X.509 TBSCertificate, DER TLV,
// UTCTime/GeneralizedTime calendar & SAN hostname wildcard validators.
// Reuses std/x509_tbs_layout, std/asn1_der & std/hdr_status (zero duplication).


// Gregorian leap year check (mirrors gs_dns_x509.c is_leap_year).
/// ASN.1 DER / X.509 certificate: x509 is leap year. params: (year:int); returns `int` (pure/deterministic contract; check caller bounds).
fn x509_is_leap_year(year:int) -> int =
  (year % 400 == 0) ? 1 :
  (year % 100 == 0) ? 0 :
  (year % 4 == 0) ? 1 : 0;

// Days in calendar month 1..12 (0 for invalid month).
/// ASN.1 DER / X.509 certificate: x509 days in month. params: (year:int, month:int); returns `int` (pure/deterministic contract; check caller bounds).
fn x509_days_in_month(year:int, month:int) -> int =
  (month < 1 || month > 12) ? 0 :
  month == 2 ? (x509_is_leap_year(year) == 1 ? 29 : 28) :
  (month == 4 || month == 6 || month == 9 || month == 11) ? 30 : 31;

// Validate Gregorian calendar timestamp (RFC 5280 UTCTime/GeneralizedTime fields).
/// ASN.1 DER / X.509 certificate: x509 time fields ok. params: (year:int, month:int, day:int, hour:int, min:int, sec:int); returns `int` (pure/deterministic contract; check caller bounds).
fn x509_time_fields_ok(year:int, month:int, day:int, hour:int, min:int, sec:int) -> int =
  (year < 1950 || year > 9999) ? gs_hdr_err1() :
  let dim = x509_days_in_month(year, month) in
  (dim == 0 || day < 1 || day > dim) ? gs_hdr_err2() :
  (hour < 0 || hour > 23 || min < 0 || min > 59 || sec < 0 || sec > 59) ? gs_hdr_err3() :
  gs_hdr_ok();

// Bounded ASN.1 DER TLV frame check (mirrors gs_dns_x509.c der_read_tlv).
// Checks tag != 0, definite length in [0..65535], and hdr_len + val_len <= avail.
/// ASN.1 DER / X.509 certificate: x509 der tlv ok. params: (tag:int, hdr_len:int, val_len:int, avail:int); returns `int` (pure/deterministic contract; check caller bounds).
fn x509_der_tlv_ok(tag:int, hdr_len:int, val_len:int, avail:int) -> int =
  (tag <= 0 || tag > 255) ? gs_hdr_err1() :
  (hdr_len < 2 || hdr_len > 5) ? gs_hdr_err2() :
  (val_len < 0 || val_len > 65535) ? gs_hdr_err3() :
  (avail < (hdr_len + val_len)) ? gs_hdr_err4() :
  gs_hdr_ok();

// Validate SAN DNSName wildcard rule (RFC 6125):
// wildcard allowed only as leftmost single label "*.example.tld" (>=2 dots after "*.").
/// ASN.1 DER / X.509 certificate: x509 san wildcard ok. params: (has_wildcard:int, is_leftmost_label:int, dots_count:int, label_len:int); returns `int` (pure/deterministic contract; check caller bounds).
fn x509_san_wildcard_ok(has_wildcard:int, is_leftmost_label:int, dots_count:int, label_len:int) -> int =
  has_wildcard == 0 ? (label_len >= 1 && label_len <= 63 ? 1 : 0) :
  (is_leftmost_label == 1 && dots_count >= 2 && label_len >= 1 && label_len <= 63) ? 1 : 0;

// Fail-closed TBSCertificate structural validator reusing x509_validate_tbs().
/// ASN.1 DER / X.509 certificate: x509 tbs check. params: (ver_ext:int, serial_len:int, not_before:int, not_after:int, spki_len:int, tlv_pack:int); ver_ext=(ver<<1)|(has_ext!=0?1:0), tlv_pack=(tlv_tag<<40)|(tlv_hdr<<32)|tlv_avail; returns `int` (pure/deterministic contract; check caller bounds).
fn x509_tbs_check(ver_ext:int, serial_len:int, not_before:int, not_after:int, spki_len:int, tlv_pack:int) -> int =
  let ver = ver_ext >> 1 in
  let has_ext = ver_ext & 1 in
  let tlv_tag = (tlv_pack >> 40) & 255 in
  let tlv_hdr = (tlv_pack >> 32) & 255 in
  let tlv_avail = tlv_pack & 4294967295 in
  let rc1 = x509_der_tlv_ok(tlv_tag, tlv_hdr, spki_len, tlv_avail) in
  rc1 != gs_hdr_ok() ? rc1 :
  x509_validate_tbs(ver, serial_len, not_before, not_after, spki_len, has_ext != 0);

// RFC 6125 SAN hostname match decision contract (mirrors gs_dns_x509.c san_hostname_match).
// Accepts exact equality OR validated leftmost wildcard with matching tail & label dot count.
/// ASN.1 DER / X.509 certificate: x509 san host match ok. params: (exact_eq:int, wildcard_ok:int, tail_eq:int, host_dots:int, pat_dots:int); returns `int` (negative/`-1` on error or invalid input).
fn x509_san_host_match_ok(exact_eq:int, wildcard_ok:int, tail_eq:int, host_dots:int, pat_dots:int) -> int =
  exact_eq == 1 ? 1 :
  (wildcard_ok == 1 && tail_eq == 1 && host_dots >= 2 && host_dots == pat_dots) ? 1 : 0;

// DER length-byte mode validator (mirrors gs_dns_x509.c der_read_tlv lines 266-274).
// Returns header size (2 for short form, 2+nlen for long form), or -1 on indefinite(0x80)/overflow(nlen>4)/truncated.
/// ASN.1 DER / X.509 certificate: x509 der hdr len. params: (lb:int, avail:int); returns `int` (pure/deterministic contract; check caller bounds).
fn x509_der_hdr_len(lb:int, avail:int) -> int =
  (lb < 0 || lb > 255 || avail < 2) ? (0 - 1) :
  ((lb & 128) == 0) ? 2 :
  let nlen = lb & 127 in
  (nlen == 0 || nlen > 4 || avail < (2 + nlen)) ? (0 - 1) : (2 + nlen);

// DER UTCTime (0x17, len=13, 'Z'=90) / GeneralizedTime (0x18, len=15, 'Z'=90) validator.
/// ASN.1 DER / X.509 certificate: x509 der time tag ok. params: (tag:int, vlen:int, last_byte:int); returns `int` (pure/deterministic contract; check caller bounds).
fn x509_der_time_tag_ok(tag:int, vlen:int, last_byte:int) -> int =
  (last_byte != 90) ? 0 :
  (tag == 23 && vlen == 13) ? 1 :
  (tag == 24 && vlen == 15) ? 1 : 0;

// RFC 5280 UTCTime 2-digit year pivot (mirrors gs_dns_x509.c line 308).
/// ASN.1 DER / X.509 certificate: x509 utctime expand year. params: (yy:int); returns `int` (pure/deterministic contract; check caller bounds).
fn x509_utctime_expand_year(yy:int) -> int =
  (yy < 0 || yy > 99) ? (0 - 1) :
  (yy >= 50 ? (1900 + yy) : (2000 + yy));

// Exact O(1) UTC calendar-to-Unix epoch (Howard Hinnant civil-to-days, matches gs_dns_x509.c ymdhms_to_unix).
// Returns 0 on invalid date/time or year < 1970 (or 0 for 1970-01-01 00:00:00).
/// ASN.1 DER / X.509 certificate: x509 ymdhms to unix. params: (y:int, mo:int, d:int, hh:int, mm:int, ss:int); returns `int` (pure/deterministic contract; check caller bounds).
fn x509_ymdhms_to_unix(y:int, mo:int, d:int, hh:int, mm:int, ss:int) -> int =
  (y < 1970 || x509_time_fields_ok(y, mo, d, hh, mm, ss) != gs_hdr_ok()) ? 0 :
  let y0 = y - (mo <= 2 ? 1 : 0) in
  let era = y0 / 400 in
  let yoe = y0 - era * 400 in
  let mp = mo + (mo > 2 ? (0 - 3) : 9) in
  let doy = (153 * mp + 2) / 5 + d - 1 in
  let doe = yoe * 365 + yoe / 4 - yoe / 100 + doy in
  let days = era * 146097 + doe - 719468 in
  days * 86400 + hh * 3600 + mm * 60 + ss;
// Inclusive RFC 5280 certificate validity window check (notBefore <= now <= notAfter).
/// ASN.1 DER / X.509 certificate: x509 validity window ok. params: (not_before:int, not_after:int, now:int); returns `int` (pure/deterministic contract; check caller bounds).
fn x509_validity_window_ok(not_before:int, not_after:int, now:int) -> int =
  (not_before > not_after) ? 0 :
  (now >= not_before && now <= not_after) ? 1 : 0;

// RFC 5280 BasicConstraints pathLenConstraint depth guard.
/// ASN.1 DER / X.509 certificate: x509 pathlen ok. params: (is_ca:int, depth:int, pathlen_constraint:int); returns `int` (pure/deterministic contract; check caller bounds).
fn x509_pathlen_ok(is_ca:int, depth:int, pathlen_constraint:int) -> int =
  (is_ca == 0) ? (depth == 0 ? 1 : 0) :
  (is_ca == 1 && pathlen_constraint >= 0 && depth >= 0 && depth <= pathlen_constraint) ? 1 : 0;

// Exact SAN IP-address match contract (IPv4=4B, IPv6=16B, no wildcard allowed).
/// ASN.1 DER / X.509 certificate: x509 san ip match ok. params: (ip_ver:int, expected_len:int, actual_len:int, bytes_eq:int); returns `int` (pure/deterministic contract; check caller bounds).
fn x509_san_ip_match_ok(ip_ver:int, expected_len:int, actual_len:int, bytes_eq:int) -> int =
  (bytes_eq != 1) ? 0 :
  (ip_ver == 4 && expected_len == 4 && actual_len == 4) ? 1 :
  (ip_ver == 6 && expected_len == 16 && actual_len == 16) ? 1 : 0;

// Strict RFC 6125 wildcard SAN validator: rejects TLD wildcards, embedded '*', and multi-label jumps.
/// ASN.1 DER / X.509 certificate: x509 san wildcard strict ok. params: (is_wildcard:int, is_tld:int, has_embedded_star:int, label_diff:int, host_labels:int); returns `int` (pure/deterministic contract; check caller bounds).
fn x509_san_wildcard_strict_ok(is_wildcard:int, is_tld:int, has_embedded_star:int, label_diff:int, host_labels:int) -> int =
  (is_wildcard != 1 || is_tld != 0 || has_embedded_star != 0) ? 0 :
  (label_diff == 1 && host_labels >= 3) ? 1 : 0;

// ASCII uppercase ('A'..'Z') to lowercase normalization for DNS/SAN matching.
/// ASN.1 DER / X.509 certificate: x509 ascii lower byte. params: (b:int); returns `int` (pure/deterministic contract; check caller bounds).
fn x509_ascii_lower_byte(b:int) -> int =
  (b >= 65 && b <= 90) ? (b + 32) : b;
// RFC 5280 KeyUsage / ExtKeyUsage policy check.
// ku_bits: 1=digitalSignature, 4=keyEncipherment, 32=keyCertSign.
// eku_bits: 1=serverAuth, 2=clientAuth.
/// ASN.1 DER / X.509 certificate: x509 ku eku ok. params: (ku_bits:int, eku_bits:int, require_server_auth:int, require_client_auth:int); returns `int` (pure/deterministic contract; check caller bounds).
fn x509_ku_eku_ok(ku_bits:int, eku_bits:int, require_server_auth:int, require_client_auth:int) -> int =
  ((ku_bits & 1) == 0 && (ku_bits & 4) == 0) ? 0 :
  (require_server_auth == 1 && (eku_bits & 1) == 0) ? 0 :
  (require_client_auth == 1 && (eku_bits & 2) == 0) ? 0 : 1;

// RFC 5280 §4.2.1.10 NameConstraints permitted/excluded subtree check.
// Excluded subtrees always take precedence (fail-closed).
/// ASN.1 DER / X.509 certificate: x509 name constraints ok. params: (in_permitted:int, in_excluded:int, has_permitted_list:int); returns `int` (pure/deterministic contract; check caller bounds).
fn x509_name_constraints_ok(in_permitted:int, in_excluded:int, has_permitted_list:int) -> int =
  (in_excluded != 0) ? 0 :
  (has_permitted_list != 0 && in_permitted == 0) ? 0 : 1;
// RFC 6960 OCSP SingleResponse validator.
// cert_status: 0=good, 1=revoked, 2=unknown.
/// ASN.1 DER / X.509 certificate: x509 ocsp status ok. params: (cert_status:int, this_update:int, next_update:int, now:int, issuer_key_match:int, serial_match:int); returns `int` (pure/deterministic contract; check caller bounds).
fn x509_ocsp_status_ok(cert_status:int, this_update:int, next_update:int, now:int, issuer_key_match:int, serial_match:int) -> int =
  (cert_status != 0 || issuer_key_match != 1 || serial_match != 1) ? 0 :
  (this_update > next_update) ? 0 :
  (now >= this_update && now <= next_update) ? 1 : 0;

// RFC 5280 CRL freshness & revocation check (fail-closed on future thisUpdate, stale nextUpdate, or revoked match).
/// ASN.1 DER / X.509 certificate: x509 crl fresh ok. params: (this_update:int, next_update:int, now:int, revoked_match:int); returns `int` (pure/deterministic contract; check caller bounds).
fn x509_crl_fresh_ok(this_update:int, next_update:int, now:int, revoked_match:int) -> int =
  (revoked_match != 0 || this_update > next_update) ? 0 :
  (now >= this_update && now <= next_update) ? 1 : 0;
// RFC 5280 §4.2 fail-closed critical extension guard: unknown critical extension MUST be rejected.
/// ASN.1 DER / X.509 certificate: x509 crit ext ok. params: (is_critical:int, is_known_ext:int); returns `int` (pure/deterministic contract; check caller bounds).
fn x509_crit_ext_ok(is_critical:int, is_known_ext:int) -> int =
  (is_critical == 1 && is_known_ext == 0) ? 0 : 1;

// Combined intermediate chain depth, revocation freshness, and certificate policy matrix.
/// ASN.1 DER / X.509 certificate: x509 chain rev policy ok. params: (depth:int, max_depth:int, rev_fresh_ok:int, policy_ok:int); returns `int` (pure/deterministic contract; check caller bounds).
fn x509_chain_rev_policy_ok(depth:int, max_depth:int, rev_fresh_ok:int, policy_ok:int) -> int =
  (depth < 0 || max_depth < 0 || depth > max_depth) ? 0 :
  (rev_fresh_ok == 1 && policy_ok == 1) ? 1 : 0;
// RFC 5280 AIA / CDP safe URI bounds validator.
// scheme_id: 1=http, 2=https, 3=ldap; rejects control chars and oversized URIs.
/// ASN.1 DER / X.509 certificate: x509 aia cdp uri ok. params: (scheme_id:int, uri_len:int, has_ctrl:int); returns `int` (pure/deterministic contract; check caller bounds).
fn x509_aia_cdp_uri_ok(scheme_id:int, uri_len:int, has_ctrl:int) -> int =
  (has_ctrl != 0 || (scheme_id != 1 && scheme_id != 2 && scheme_id != 3)) ? 0 :
  (uri_len >= 8 && uri_len <= 512) ? 1 : 0;

// RFC 5280 certificate policy-mapping loop/depth guard (max_hops in 1..8).
/// ASN.1 DER / X.509 certificate: x509 policy map ok. params: (hops:int, max_hops:int, seen_cycle:int); returns `int` (pure/deterministic contract; check caller bounds).
fn x509_policy_map_ok(hops:int, max_hops:int, seen_cycle:int) -> int =
  (max_hops <= 0 || max_hops > 8 || seen_cycle != 0) ? 0 :
  (hops >= 0 && hops < max_hops) ? 1 : 0;

// RFC 6962 Certificate Transparency SCT timestamp & quorum bounds guard.
/// ASN.1 DER / X.509 certificate: x509 sct quorum ok. params: (sct_ts:int, not_before:int, now_ts:int, valid_scts:int, min_quorum:int); returns `int` (pure/deterministic contract; check caller bounds).
fn x509_sct_quorum_ok(sct_ts:int, not_before:int, now_ts:int, valid_scts:int, min_quorum:int) -> int =
  (min_quorum < 2 || valid_scts < min_quorum) ? 0 :
  (sct_ts >= not_before && sct_ts <= now_ts) ? 1 : 0;

// RFC 5280 basicConstraints CA/leaf role mismatch fail-closed matrix.
/// ASN.1 DER / X.509 certificate: x509 basic constraints ok. params: (is_ca_cert:int, has_ca_flag:int, is_leaf_role:int, has_keycertsign:int); returns `int` (pure/deterministic contract; check caller bounds).
fn x509_basic_constraints_ok(is_ca_cert:int, has_ca_flag:int, is_leaf_role:int, has_keycertsign:int) -> int =
  (is_leaf_role != 0) ? ((is_ca_cert == 0 && has_ca_flag == 0) ? 1 : 0) :
  (is_ca_cert != 0 && has_ca_flag != 0 && has_keycertsign != 0) ? 1 : 0;

// RFC 5280 NameConstraints subtree evaluation: excluded always fails closed; if permitted present, must match.
/// ASN.1 DER / X.509 certificate: x509 nc subtree ok. params: (permitted_match:int, excluded_match:int, has_permitted:int); returns `int` (pure/deterministic contract; check caller bounds).
fn x509_nc_subtree_ok(permitted_match:int, excluded_match:int, has_permitted:int) -> int =
  (excluded_match != 0) ? 0 :
  (has_permitted != 0 && permitted_match == 0) ? 0 : 1;

// RFC 5280 ExtendedKeyUsage serverAuth/clientAuth separation guard (fail-closed on role mismatch).
/// ASN.1 DER / X.509 certificate: x509 eku role sep ok. params: (has_server_auth:int, has_client_auth:int, req_server:int, req_client:int); returns `int` (pure/deterministic contract; check caller bounds).
fn x509_eku_role_sep_ok(has_server_auth:int, has_client_auth:int, req_server:int, req_client:int) -> int =
  (req_server == 0 && req_client == 0) ? 0 :
  (req_server != 0 && has_server_auth == 0) ? 0 :
  (req_client != 0 && has_client_auth == 0) ? 0 : 1;

// RFC 5280 delta-CRL sequence ordering: delta CRLNumber > base CRLNumber and thisUpdate monotonic.
/// ASN.1 DER / X.509 certificate: x509 crl delta seq ok. params: (base_crl_num:int, delta_crl_num:int, base_this_update:int, delta_this_update:int); returns `int` (pure/deterministic contract; check caller bounds).
fn x509_crl_delta_seq_ok(base_crl_num:int, delta_crl_num:int, base_this_update:int, delta_this_update:int) -> int =
  (base_crl_num < 0 || delta_crl_num <= base_crl_num) ? 0 :
  (delta_this_update >= base_this_update) ? 1 : 0;

// RFC 5280 KeyUsage TLS leaf check: digitalSignature (128) required; RSA may also carry keyEncipherment (32).
/// ASN.1 DER / X.509 certificate: x509 ku tls leaf ok. params: (ku_bits:int, is_ecdsa:int); returns `int` (pure/deterministic contract; check caller bounds).
fn x509_ku_tls_leaf_ok(ku_bits:int, is_ecdsa:int) -> int =
  ((ku_bits & 128) == 0) ? 0 :
  (is_ecdsa != 0) ? (((ku_bits & 32) == 0) ? 1 : 0) : 1;

// RFC 6125 SAN wildcard depth/position guard: wildcard allowed only at leftmost label with >=3 labels.
/// ASN.1 DER / X.509 certificate: x509 san wc depth ok. params: (is_wildcard:int, label_count:int, wc_pos:int); returns `int` (pure/deterministic contract; check caller bounds).
fn x509_san_wc_depth_ok(is_wildcard:int, label_count:int, wc_pos:int) -> int =
  (is_wildcard == 0) ? ((label_count >= 1 && wc_pos == 0) ? 1 : 0) :
  (wc_pos == 0 && label_count >= 3) ? 1 : 0;

// RFC 6960 / RFC 5280 AIA OCSP responder URI scheme (1=http, 2=https) & length bounds guard.
/// ASN.1 DER / X.509 certificate: x509 aia ocsp uri ok. params: (scheme_kind:int, uri_len:int, has_ctrl:int); returns `int` (pure/deterministic contract; check caller bounds).
fn x509_aia_ocsp_uri_ok(scheme_kind:int, uri_len:int, has_ctrl:int) -> int =
  ((scheme_kind != 1 && scheme_kind != 2) || has_ctrl != 0) ? 0 :
  (uri_len >= 8 && uri_len <= 512) ? 1 : 0;

// RFC 5280 PathLenConstraint depth verification: ca_below intermediate CAs must not exceed pathlen_cap.
/// ASN.1 DER / X.509 certificate: x509 pathlen depth ok. params: (has_pathlen:int, pathlen_cap:int, ca_below:int); returns `int` (pure/deterministic contract; check caller bounds).
fn x509_pathlen_depth_ok(has_pathlen:int, pathlen_cap:int, ca_below:int) -> int =
  (ca_below < 0) ? 0 :
  (has_pathlen == 0) ? 1 :
  (pathlen_cap >= 0 && ca_below <= pathlen_cap) ? 1 : 0;

// RFC 5280 PolicyConstraints / CertificatePolicies critical-ext fail-closed guard.
/// ASN.1 DER / X.509 certificate: x509 policy crit ok. params: (is_critical:int, understood:int, has_any_policy:int, require_explicit:int); returns `int` (pure/deterministic contract; check caller bounds).
fn x509_policy_crit_ok(is_critical:int, understood:int, has_any_policy:int, require_explicit:int) -> int =
  (is_critical != 0 && understood == 0) ? 0 :
  (require_explicit != 0 && has_any_policy == 0) ? 0 : 1;

// RFC 6960 OCSP thisUpdate/nextUpdate freshness window check (max_age 60..604800s).
/// ASN.1 DER / X.509 certificate: x509 ocsp window ok. params: (this_update:int, next_update:int, now_ts:int, max_age:int); returns `int` (pure/deterministic contract; check caller bounds).
fn x509_ocsp_window_ok(this_update:int, next_update:int, now_ts:int, max_age:int) -> int =
  (this_update >= next_update || max_age < 60 || max_age > 604800) ? 0 :
  (now_ts >= this_update && now_ts <= next_update && (next_update - this_update) <= max_age) ? 1 : 0;

// RFC 5280 SKI/AKI key-identifier chain match check (non-root requires both & match).
/// ASN.1 DER / X.509 certificate: x509 ski aki match ok. params: (has_ski:int, has_aki:int, hash_match:int, is_root:int); returns `int` (pure/deterministic contract; check caller bounds).
fn x509_ski_aki_match_ok(has_ski:int, has_aki:int, hash_match:int, is_root:int) -> int =
  (is_root != 0) ? ((has_ski != 0 && (has_aki == 0 || hash_match != 0)) ? 1 : 0) :
  (has_ski != 0 && has_aki != 0 && hash_match != 0) ? 1 : 0;

// RFC 5280 CRL thisUpdate/nextUpdate & strictly ascending revoked-serial ordering check.
/// ASN.1 DER / X.509 certificate: x509 crl revoked order ok. params: (this_update:int, next_update:int, prev_serial:int, cur_serial:int); returns `int` (pure/deterministic contract; check caller bounds).
fn x509_crl_revoked_order_ok(this_update:int, next_update:int, prev_serial:int, cur_serial:int) -> int =
  (this_update >= next_update || prev_serial < 0) ? 0 :
  (cur_serial > prev_serial) ? 1 : 0;

// RFC 5280 NameConstraints permitted/excluded subtree depth bounds check.
/// ASN.1 DER / X.509 certificate: x509 nc depth ok. params: (perm_depth:int, excl_depth:int, max_depth:int, host_labels:int); returns `int` (pure/deterministic contract; check caller bounds).
fn x509_nc_depth_ok(perm_depth:int, excl_depth:int, max_depth:int, host_labels:int) -> int =
  (max_depth <= 0 || max_depth > 16) ? 0 :
  (perm_depth < 0 || perm_depth > max_depth || excl_depth < 0 || excl_depth > max_depth) ? 0 :
  (host_labels >= 1 && host_labels >= perm_depth) ? 1 : 0;

// RFC 5280 EKU purpose enforcement (bit 1=serverAuth, 2=clientAuth, 4=codeSigning).
/// ASN.1 DER / X.509 certificate: x509 eku purpose ok. params: (eku_mask:int, req_purpose:int); returns `int` (pure/deterministic contract; check caller bounds).
fn x509_eku_purpose_ok(eku_mask:int, req_purpose:int) -> int =
  (req_purpose != 1 && req_purpose != 2 && req_purpose != 4) ? 0 :
  ((eku_mask & req_purpose) != 0) ? 1 : 0;

// RFC 5280 BasicConstraints cA/pathLen consistency: leaf must not set pathLen; CA caps 0..16.
/// ASN.1 DER / X.509 certificate: x509 bc ca pathlen ok. params: (is_ca:int, has_pathlen:int, pathlen_val:int); returns `int` (pure/deterministic contract; check caller bounds).
fn x509_bc_ca_pathlen_ok(is_ca:int, has_pathlen:int, pathlen_val:int) -> int =
  (is_ca == 0) ? ((has_pathlen == 0) ? 1 : 0) :
  (has_pathlen == 0) ? 1 :
  (pathlen_val >= 0 && pathlen_val <= 16) ? 1 : 0;

// RFC 5280 NameConstraints permitted/excluded match & label-depth guard.
/// ASN.1 DER / X.509 certificate: x509 nc perm excl match ok. params: (perm_labels:int, excl_labels:int, host_labels:int, excl_hit:int); returns `int` (pure/deterministic contract; check caller bounds).
fn x509_nc_perm_excl_match_ok(perm_labels:int, excl_labels:int, host_labels:int, excl_hit:int) -> int =
  (excl_hit != 0 || perm_labels < 0 || excl_labels < 0 || host_labels < 1) ? 0 :
  (host_labels >= perm_labels) ? 1 : 0;

// RFC 5280 KeyUsage vs BasicConstraints keyCertSign (4) / cRLSign (2) consistency guard.
/// ASN.1 DER / X.509 certificate: x509 ku bc sign ok. params: (is_ca:int, ku_bits:int); returns `int` (pure/deterministic contract; check caller bounds).
fn x509_ku_bc_sign_ok(is_ca:int, ku_bits:int) -> int =
  (is_ca == 0) ? (((ku_bits & 4) == 0) ? 1 : 0) :
  ((ku_bits & 4) != 0 && (ku_bits & 2) != 0) ? 1 : 0;

// RFC 6960 OCSP CertStatus (0=good) & freshness window (nextUpdate > thisUpdate).
/// ASN.1 DER / X.509 certificate: x509 ocsp status fresh ok. params: (cert_status:int, this_update:int, next_update:int, now_ts:int); returns `int` (pure/deterministic contract; check caller bounds).
fn x509_ocsp_status_fresh_ok(cert_status:int, this_update:int, next_update:int, now_ts:int) -> int =
  (cert_status != 0 || this_update < 0 || next_update <= this_update) ? 0 :
  (now_ts >= this_update && now_ts <= next_update) ? 1 : 0;

// RFC 6962 CT SCT v1 (ver==0) logID (32B) and timestamp bounds check.
/// ASN.1 DER / X.509 certificate: x509 ct sct v1 bounds ok. params: (sct_ver:int, log_id_len:int, ts_ms:int, now_ms:int); returns `int` (pure/deterministic contract; check caller bounds).
fn x509_ct_sct_v1_bounds_ok(sct_ver:int, log_id_len:int, ts_ms:int, now_ms:int) -> int =
  (sct_ver != 0 || log_id_len != 32 || ts_ms <= 0 || now_ms < ts_ms) ? 0 : 1;

// RFC 5280 SubjectKeyIdentifier / AuthorityKeyIdentifier length (20B/32B) & match guard.
/// ASN.1 DER / X.509 certificate: x509 ski aki len match ok. params: (ski_len:int, aki_len:int, match_flag:int); returns `int` (pure/deterministic contract; check caller bounds).
fn x509_ski_aki_len_match_ok(ski_len:int, aki_len:int, match_flag:int) -> int =
  (match_flag != 1 || ski_len != aki_len) ? 0 :
  (ski_len == 20 || ski_len == 32) ? 1 : 0;

// RFC 5280 CRLDistributionPoints / AIA URI length bounds [1, 1024] & non-critical CDP.
/// ASN.1 DER / X.509 certificate: x509 cdp aia uri bounds ok. params: (cdp_len:int, aia_len:int, has_http_scheme:int, has_crit_cdp:int); returns `int` (pure/deterministic contract; check caller bounds).
fn x509_cdp_aia_uri_bounds_ok(cdp_len:int, aia_len:int, has_http_scheme:int, has_crit_cdp:int) -> int =
  (has_crit_cdp != 0 || has_http_scheme != 1) ? 0 :
  (cdp_len >= 1 && cdp_len <= 1024 && aia_len >= 1 && aia_len <= 1024) ? 1 : 0;

// RFC 5280/6125 SAN DNS/wildcard/IP matching bounds (kind: 1=DNS exact, 2=wildcard, 3=IP).
/// ASN.1 DER / X.509 certificate: x509 san dns ip wc ok. params: (san_kind:int, host_labels:int, wc_pos:int, ip_len:int); returns `int` (pure/deterministic contract; check caller bounds).
fn x509_san_dns_ip_wc_ok(san_kind:int, host_labels:int, wc_pos:int, ip_len:int) -> int =
  (san_kind == 1) ? ((host_labels >= 1 && wc_pos == 0) ? 1 : 0) :
  (san_kind == 2) ? ((host_labels >= 3 && wc_pos == 1) ? 1 : 0) :
  (san_kind == 3) ? ((ip_len == 4 || ip_len == 16) ? 1 : 0) : 0;

// RFC 5280 PolicyConstraints / CertificatePolicies depth bounds.
/// ASN.1 DER / X.509 certificate: x509 pol constraints depth ok. params: (req_explicit:int, inhibit_map:int, chain_depth:int, max_policies:int); returns `int` (pure/deterministic contract; check caller bounds).
fn x509_pol_constraints_depth_ok(req_explicit:int, inhibit_map:int, chain_depth:int, max_policies:int) -> int =
  (req_explicit < 0 || req_explicit > 16 || inhibit_map < 0 || inhibit_map > 16) ? 0 :
  (chain_depth >= 1 && chain_depth <= 16 && max_policies >= 1 && max_policies <= 64) ? 1 : 0;

// RFC 5280 v3 (version==2) and positive serialNumber length [1, 20]B guard.
/// ASN.1 DER / X.509 certificate: x509 v3 serial pos ok. params: (version:int, serial_len:int, serial_msb_neg:int); returns `int` (pure/deterministic contract; check caller bounds).
fn x509_v3_serial_pos_ok(version:int, serial_len:int, serial_msb_neg:int) -> int =
  (version != 2 || serial_msb_neg != 0) ? 0 :
  (serial_len >= 1 && serial_len <= 20) ? 1 : 0;

// RFC 5280 strict validity window (notBefore < notAfter, now inside window).
/// ASN.1 DER / X.509 certificate: x509 validity strict ok. params: (not_before:int, not_after:int, now_ts:int); returns `int` (pure/deterministic contract; check caller bounds).
fn x509_validity_strict_ok(not_before:int, not_after:int, now_ts:int) -> int =
  (not_before < 0 || not_after <= not_before) ? 0 :
  (now_ts >= not_before && now_ts <= not_after) ? 1 : 0;

// RFC 5280 BasicConstraints pathLenConstraint vs subordinate CA count check.
/// ASN.1 DER / X.509 certificate: x509 bc pathlen depth ok. params: (is_ca:int, has_pathlen:int, pathlen:int, sub_cas:int); returns `int` (pure/deterministic contract; check caller bounds).
fn x509_bc_pathlen_depth_ok(is_ca:int, has_pathlen:int, pathlen:int, sub_cas:int) -> int =
  (is_ca == 0) ? ((has_pathlen == 0 && sub_cas == 0) ? 1 : 0) :
  (has_pathlen == 0) ? ((sub_cas >= 0 && sub_cas <= 16) ? 1 : 0) :
  (pathlen >= 0 && pathlen <= 16 && sub_cas >= 0 && sub_cas <= pathlen) ? 1 : 0;

// RFC 5280 KeyUsage / ExtKeyUsage serverAuth compatibility (digSig=128, keyEnc=32, serverAuth=1).
/// ASN.1 DER / X.509 certificate: x509 ku eku server auth ok. params: (ku_bits:int, eku_bits:int, is_rsa:int); returns `int` (pure/deterministic contract; check caller bounds).
fn x509_ku_eku_server_auth_ok(ku_bits:int, eku_bits:int, is_rsa:int) -> int =
  ((eku_bits & 1) == 0) ? 0 :
  ((ku_bits & 128) != 0) ? 1 :
  (is_rsa == 1 && (ku_bits & 32) != 0) ? 1 : 0;

// RFC 5280 NameConstraints permitted/excluded subtree count & min/max bounds.
/// ASN.1 DER / X.509 certificate: x509 nc subtree bounds ok. params: (perm_cnt:int, excl_cnt:int, min_dist:int, max_dist:int); returns `int` (pure/deterministic contract; check caller bounds).
fn x509_nc_subtree_bounds_ok(perm_cnt:int, excl_cnt:int, min_dist:int, max_dist:int) -> int =
  (perm_cnt < 0 || perm_cnt > 32 || excl_cnt < 0 || excl_cnt > 32) ? 0 :
  (min_dist == 0 && max_dist == 0) ? 1 : 0;

// RFC 6960/7633 OCSP must-staple & ResponderID bounds (kind: 1=byName, 2=byKey 20B/32B).
/// ASN.1 DER / X.509 certificate: x509 ocsp staple resp ok. params: (must_staple:int, has_staple:int, resp_id_kind:int, resp_id_len:int); returns `int` (pure/deterministic contract; check caller bounds).
fn x509_ocsp_staple_resp_ok(must_staple:int, has_staple:int, resp_id_kind:int, resp_id_len:int) -> int =
  (must_staple == 1 && has_staple != 1) ? 0 :
  (resp_id_kind == 1) ? ((resp_id_len >= 1 && resp_id_len <= 256) ? 1 : 0) :
  (resp_id_kind == 2) ? ((resp_id_len == 20 || resp_id_len == 32) ? 1 : 0) : 0;

// RFC 5280 CertificatePolicies OID count/length & inhibitAnyPolicy bounds.
/// ASN.1 DER / X.509 certificate: x509 cert policies inhibit ok. params: (pol_cnt:int, inhibit_skip:int, oid_len:int, crit_flag:int); returns `int` (pure/deterministic contract; check caller bounds).
fn x509_cert_policies_inhibit_ok(pol_cnt:int, inhibit_skip:int, oid_len:int, crit_flag:int) -> int =
  (pol_cnt < 1 || pol_cnt > 32 || inhibit_skip < 0 || inhibit_skip > 16) ? 0 :
  (oid_len >= 3 && oid_len <= 64 && (crit_flag == 0 || crit_flag == 1)) ? 1 : 0;

// RFC 5280 AuthorityInfoAccess OCSP / caIssuers URI bounds [0, 512], at least one present.
/// ASN.1 DER / X.509 certificate: x509 aia ocsp caiss ok. params: (ocsp_len:int, caiss_len:int, scheme_ok:int, has_aia:int); returns `int` (pure/deterministic contract; check caller bounds).
fn x509_aia_ocsp_caiss_ok(ocsp_len:int, caiss_len:int, scheme_ok:int, has_aia:int) -> int =
  (has_aia != 1 || scheme_ok != 1 || ocsp_len < 0 || ocsp_len > 512 || caiss_len < 0 || caiss_len > 512) ? 0 :
  (ocsp_len > 0 || caiss_len > 0) ? 1 : 0;

// RFC 5280 CRLDistributionPoints URI length [1, 1024], reasons mask [0, 255] & non-critical.
/// ASN.1 DER / X.509 certificate: x509 crldp uri reasons ok. params: (uri_len:int, reasons_mask:int, scheme_ok:int, crit_flag:int); returns `int` (pure/deterministic contract; check caller bounds).
fn x509_crldp_uri_reasons_ok(uri_len:int, reasons_mask:int, scheme_ok:int, crit_flag:int) -> int =
  (crit_flag != 0 || scheme_ok != 1) ? 0 :
  (uri_len >= 1 && uri_len <= 1024 && reasons_mask >= 0 && reasons_mask <= 255) ? 1 : 0;

// RFC 5280 ExtendedKeyUsage critical / serverAuth(1) / clientAuth(2) consistency.
/// ASN.1 DER / X.509 certificate: x509 eku crit sc auth ok. params: (eku_mask:int, crit_flag:int, is_ca:int, require_server:int); returns `int` (pure/deterministic contract; check caller bounds).
fn x509_eku_crit_sc_auth_ok(eku_mask:int, crit_flag:int, is_ca:int, require_server:int) -> int =
  (crit_flag != 0 && crit_flag != 1) ? 0 :
  (require_server == 1) ? ((is_ca == 0 && (eku_mask & 1) != 0) ? 1 : 0) :
  ((eku_mask & 3) != 0) ? 1 : 0;

// RFC 5280 BasicConstraints cA/pathLenConstraint depth enforcement.
/// ASN.1 DER / X.509 certificate: x509 bc ca depth enforce ok. params: (is_ca:int, has_pl:int, pl:int, remaining:int); returns `int` (pure/deterministic contract; check caller bounds).
fn x509_bc_ca_depth_enforce_ok(is_ca:int, has_pl:int, pl:int, remaining:int) -> int =
  (is_ca == 0) ? ((has_pl == 0 && remaining == 0) ? 1 : 0) :
  (has_pl == 0) ? ((remaining >= 0 && remaining <= 16) ? 1 : 0) :
  (pl >= 0 && pl <= 16 && remaining >= 0 && remaining <= pl) ? 1 : 0;

// RFC 5280 KeyUsage keyCertSign(4)/cRLSign(2) vs leaf consistency.
/// ASN.1 DER / X.509 certificate: x509 ku sign leaf ok. params: (is_ca:int, ku_bits:int, is_crl_signer:int); returns `int` (pure/deterministic contract; check caller bounds).
fn x509_ku_sign_leaf_ok(is_ca:int, ku_bits:int, is_crl_signer:int) -> int =
  (is_ca == 0) ? (((ku_bits & 4) == 0) ? 1 : 0) :
  ((ku_bits & 4) == 0) ? 0 :
  (is_crl_signer == 1) ? (((ku_bits & 2) != 0) ? 1 : 0) : 1;

// RFC 6125 SAN DNS/IP/wildcard label bounds (ip_family: 0=DNS, 4=IPv4, 6=IPv6).
/// ASN.1 DER / X.509 certificate: x509 san 6125 wc label ok. params: (is_wc:int, label_cnt:int, wc_is_leftmost:int, ip_family:int); returns `int` (pure/deterministic contract; check caller bounds).
fn x509_san_6125_wc_label_ok(is_wc:int, label_cnt:int, wc_is_leftmost:int, ip_family:int) -> int =
  (ip_family == 4 || ip_family == 6) ? 1 :
  (ip_family != 0 || label_cnt < 1 || label_cnt > 127) ? 0 :
  (is_wc == 0) ? 1 :
  (label_cnt >= 3 && wc_is_leftmost == 1) ? 1 : 0;

// RFC 5280 SKI/AKI key-id length (20B/32B) & match bounds; self-signed may omit AKI.
/// ASN.1 DER / X.509 certificate: x509 ski aki 5280 keyid ok. params: (ski_len:int, aki_len:int, equal_flag:int, is_self_signed:int); returns `int` (pure/deterministic contract; check caller bounds).
fn x509_ski_aki_5280_keyid_ok(ski_len:int, aki_len:int, equal_flag:int, is_self_signed:int) -> int =
  (ski_len != 20 && ski_len != 32) ? 0 :
  (is_self_signed == 1 && aki_len == 0) ? 1 :
  (aki_len == ski_len && equal_flag == 1) ? 1 : 0;

// RFC 5280 Validity notBefore < notAfter window & max lifetime guard.
/// ASN.1 DER / X.509 certificate: x509 validity lifetime ok. params: (not_before:int, not_after:int, now_ts:int, max_span:int); returns `int` (pure/deterministic contract; check caller bounds).
fn x509_validity_lifetime_ok(not_before:int, not_after:int, now_ts:int, max_span:int) -> int =
  (not_before < 0 || not_after <= not_before || max_span <= 0) ? 0 :
  ((not_after - not_before) <= max_span && now_ts >= not_before && now_ts <= not_after) ? 1 : 0;

// RFC 5280 SerialNumber positive 1..20 octet bounds.
/// ASN.1 DER / X.509 certificate: x509 serial octets 5280 ok. params: (serial_len:int, is_zero:int, is_neg:int); returns `int` (pure/deterministic contract; check caller bounds).
fn x509_serial_octets_5280_ok(serial_len:int, is_zero:int, is_neg:int) -> int =
  (is_zero != 0 || is_neg != 0) ? 0 :
  (serial_len >= 1 && serial_len <= 20) ? 1 : 0;

// RFC 5280 NameConstraints subtree depth permitted-vs-excluded bounds.
/// ASN.1 DER / X.509 certificate: x509 nc perm excl depth ok. params: (perm_depth:int, excl_depth:int, host_depth:int, max_depth:int); returns `int` (pure/deterministic contract; check caller bounds).
fn x509_nc_perm_excl_depth_ok(perm_depth:int, excl_depth:int, host_depth:int, max_depth:int) -> int =
  (max_depth < 1 || max_depth > 16 || host_depth < 1) ? 0 :
  (perm_depth < 0 || perm_depth > max_depth || excl_depth < 0 || excl_depth > max_depth) ? 0 :
  (host_depth < perm_depth) ? 0 :
  (excl_depth > 0 && host_depth == excl_depth) ? 0 : 1;

// RFC 5280 ExtKeyUsage serverAuth(1) / clientAuth(2) consistency.
/// ASN.1 DER / X.509 certificate: x509 eku sc pair ok. params: (eku_mask:int, need_srv:int, need_cli:int, is_ca:int); returns `int` (pure/deterministic contract; check caller bounds).
fn x509_eku_sc_pair_ok(eku_mask:int, need_srv:int, need_cli:int, is_ca:int) -> int =
  ((need_srv != 0 && need_srv != 1) || (need_cli != 0 && need_cli != 1)) ? 0 :
  ((need_srv == 1 || need_cli == 1) && is_ca != 0) ? 0 :
  (need_srv == 1 && (eku_mask & 1) == 0) ? 0 :
  (need_cli == 1 && (eku_mask & 2) == 0) ? 0 : 1;

// RFC 5280 AIA access method (1=OCSP, 2=caIssuers), non-critical & URI [1, 512].
/// ASN.1 DER / X.509 certificate: x509 aia method uri 5280 ok. params: (method:int, uri_len:int, is_http:int, crit_flag:int); returns `int` (pure/deterministic contract; check caller bounds).
fn x509_aia_method_uri_5280_ok(method:int, uri_len:int, is_http:int, crit_flag:int) -> int =
  (crit_flag != 0 || is_http != 1 || (method != 1 && method != 2)) ? 0 :
  (uri_len >= 1 && uri_len <= 512) ? 1 : 0;

// RFC 5280 CRLDP reason flags [0, 255], non-critical & URI [1, 1024].
/// ASN.1 DER / X.509 certificate: x509 crldp reasons 5280 ok. params: (reason_flags:int, uri_len:int, is_http:int, crit_flag:int); returns `int` (pure/deterministic contract; check caller bounds).
fn x509_crldp_reasons_5280_ok(reason_flags:int, uri_len:int, is_http:int, crit_flag:int) -> int =
  (crit_flag != 0 || is_http != 1 || reason_flags < 0 || reason_flags > 255) ? 0 :
  (uri_len >= 1 && uri_len <= 1024) ? 1 : 0;

// RFC 5280 CertificatePolicies policy_cnt [1, 16], OID len [2, 64], qual flag 0/1, crit flag 0/1.
/// ASN.1 DER / X.509 certificate: x509 cert policies 5280 oid ok. params: (policy_cnt:int, oid_len:int, has_qual:int, crit_flag:int); returns `int` (pure/deterministic contract; check caller bounds).
fn x509_cert_policies_5280_oid_ok(policy_cnt:int, oid_len:int, has_qual:int, crit_flag:int) -> int =
  (crit_flag != 0 && crit_flag != 1) ? 0 :
  (has_qual != 0 && has_qual != 1) ? 0 :
  (policy_cnt >= 1 && policy_cnt <= 16 && oid_len >= 2 && oid_len <= 64) ? 1 : 0;

// RFC 5280 PolicyConstraints requireExplicitPolicy/inhibitPolicyMapping depth [0, 16].
/// ASN.1 DER / X.509 certificate: x509 policy constraints 5280 ok. params: (req_explicit:int, inhibit_map:int, has_req:int, has_inhibit:int); returns `int` (pure/deterministic contract; check caller bounds).
fn x509_policy_constraints_5280_ok(req_explicit:int, inhibit_map:int, has_req:int, has_inhibit:int) -> int =
  (has_req != 0 && has_req != 1) ? 0 :
  (has_inhibit != 0 && has_inhibit != 1) ? 0 :
  (has_req == 0 && has_inhibit == 0) ? 0 :
  (has_req == 1 && (req_explicit < 0 || req_explicit > 16)) ? 0 :
  (has_inhibit == 1 && (inhibit_map < 0 || inhibit_map > 16)) ? 0 : 1;

// RFC 5280 InhibitAnyPolicy skipCerts [0, 16]; must be critical when present.
/// ASN.1 DER / X.509 certificate: x509 inhibit any policy 5280 ok. params: (skip_certs:int, has_ext:int, crit_flag:int); returns `int` (pure/deterministic contract; check caller bounds).
fn x509_inhibit_any_policy_5280_ok(skip_certs:int, has_ext:int, crit_flag:int) -> int =
  (has_ext == 0) ? ((crit_flag == 0 && skip_certs == 0) ? 1 : 0) :
  (has_ext != 1 || crit_flag != 1) ? 0 :
  (skip_certs >= 0 && skip_certs <= 16) ? 1 : 0;

// RFC 5280 SubjectDirectoryAttributes non-critical, non-empty bounded length [1, 1024].
/// ASN.1 DER / X.509 certificate: x509 subj dir attr 5280 ok. params: (attr_cnt:int, total_len:int, crit_flag:int); returns `int` (pure/deterministic contract; check caller bounds).
fn x509_subj_dir_attr_5280_ok(attr_cnt:int, total_len:int, crit_flag:int) -> int =
  (crit_flag != 0) ? 0 :
  (attr_cnt >= 1 && attr_cnt <= 16 && total_len >= 1 && total_len <= 1024) ? 1 : 0;
// === end std/x509_tbs.gs ===

// === begin std/x509_tbs_layout.gs ===
// std/x509_tbs_layout.gs — RFC 5280 X.509 TBSCertificate Structural Bounds Contract (Pure-GS)
// Validates version (v1=0/v2=1/v3=2), positive serial 1..20B, notBefore<notAfter, SPKI>0.

/// ASN.1 DER / X.509 certificate: x509 validate tbs. params: (ver: int, serial_len: int, not_before: int, not_after: int, spki_len: int, has_extensions: bool); returns `int` (pure/deterministic contract; check caller bounds).
fn x509_validate_tbs(ver: int, serial_len: int, not_before: int, not_after: int, spki_len: int, has_extensions: bool) -> int =
  ver < 0 || ver > 2 ? gs_hdr_err1() :
  (serial_len < 1 || serial_len > gs_c_20() ? gs_hdr_err2() :
  (not_after <= not_before ? gs_hdr_err3() :
  (spki_len <= 0 || spki_len > 16384 ? gs_hdr_err4() :
  (has_extensions && ver != 2 ? gs_hdr_err5() : gs_hdr_ok()))));
// === end std/x509_tbs_layout.gs ===
