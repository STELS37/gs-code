// Standalone Pure-GS Zero-Libc RFC 4120 Kerberos v5 & RFC 4178 SPNEGO Guard
// Subsystem: selfhost-pure-gs/integrations/kerberos-spnego-pure-gs/kerberos_spnego_pure_gs_gate.{gs,elf}
// Compiler: gs_driver_p3.elf --det-compile <src> <out> --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
//
// Zero libc, deterministic, fail-closed, does not touch std/.
// Strict single-use linear s:ints discipline via __l_* CPS helpers and pure iterate(...) loops.

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn zero_step(s:ints, i:int, base:int) -> ints = w(s, base + i, 0);
fn zero_range(s:ints, base:int, n:int) -> ints = iterate(zero_step, n, s, base);

fn w1(s:ints, p:int, a:int) -> ints = w(s, p, a);
fn w2(s:ints, p:int, a:int, b:int) -> ints = w(w(s, p, a), p + 1, b);
fn w3(s:ints, p:int, a:int, b:int, c:int) -> ints = w(w(w(s, p, a), p + 1, b), p + 2, c);
fn w4(s:ints, p:int, a:int, b:int, c:int, d:int) -> ints =
  w(w(w(w(s, p, a), p + 1, b), p + 2, c), p + 3, d);

fn rec(s:ints, id:int, ok:int) -> ints =
  let pass = (ok == 1) ? 1 : 0 in
  let total = r(s, 7938) in
  let passed = r(s, 7937) in
  let last_fail = r(s, 7939) in
  w(w(w(w(s, 7943 + id, pass), 7938, total + 1), 7937, passed + pass), 7939, pass == 1 ? last_fail : id);

// ---------------------------------------------------------------------------
// Arena layout (8192 i32 words):
//   0..511      BUF packet byte buffer
//   512..639    SCRATCH / realm / OID staging
//   7000..7039  STATE:
//     7000 = err
//     7001 = der_tag
//     7002 = der_len
//     7003 = der_val_off
//     7004 = der_next_off
//     7005 = krb_pvno
//     7006 = krb_msg_type
//     7007 = krb_etype
//     7008 = krb_realm_len
//     7009 = spnego_choice (0=NegTokenInit, 1=NegTokenResp)
//     7010 = spnego_mech_count
//     7011 = spnego_neg_state
//     7012 = tmp_flag
//     7013 = tmp_pos
//     7014 = tmp_end
//     7015 = tmp_int
//     7016 = mech_id (1=krb5, 2=ms-krb5, 3=ntlm, 0=unknown)
//     7017 = strict_mode (1=strict, 0=permissive)
//   7936..7985  Gate summary + 42 per-check flags
//
// Error codes:
//   0  = OK
//   1  = ERR_TRUNC
//   2  = ERR_DER_INDEF (indefinite length 0x80)
//   3  = ERR_DER_NON_CANON (non-minimal long-form length)
//   4  = ERR_DER_LEN_OVF (length field > 2 bytes or exceeds buffer)
//   5  = ERR_DER_TAG (unexpected ASN.1 tag)
//   6  = ERR_DER_TRAILING (unexpected trailing bytes)
//   7  = ERR_KRB_PVNO (pvno != 5)
//   8  = ERR_KRB_MSGTYPE (invalid or mismatched msg-type)
//   9  = ERR_KRB_REALM_LEN (empty or > 64)
//   10 = ERR_KRB_REALM_CHAR (invalid realm byte)
//   11 = ERR_KRB_WEAK_ETYPE (DES/RC4 1,2,3,23,24 rejected in strict mode)
//   12 = ERR_KRB_UNKNOWN_ETYPE (not in allowlist 17,18,19,20)
//   13 = ERR_SPNEGO_OID (missing/bad 1.3.6.1.5.5.2 prefix)
//   14 = ERR_SPNEGO_CHOICE (not NegTokenInit [0] or NegTokenResp [1])
//   15 = ERR_SPNEGO_EMPTY_MECH (empty mechTypes)
//   16 = ERR_SPNEGO_NTLM_DOWNGRADE (NTLM OID rejected in strict mode)
//   17 = ERR_SPNEGO_DISALLOWED_MECH (unknown/disallowed mech OID)
//   18 = ERR_SPNEGO_NEGSTATE (negState > 3)
//   19 = ERR_INT_RANGE (non-canonical or negative integer)
// ---------------------------------------------------------------------------

// ---------------------------------------------------------------------------
// Strict Canonical DER TLV Parser (X.690 §8.1.3 / §10.1)
// Parses TLV starting at `pos` bounded by `end`.
// Writes err(7000), tag(7001), len(7002), val_off(7003), next_off(7004).
// ---------------------------------------------------------------------------
fn __l_der_check_end(s:ints, tag:int, voff:int, vlen:int, end:int) -> ints =
  let nxt = voff + vlen in
  (nxt > end || nxt < voff) ? w(s, 7000, 1) :
  w(w(w(w(w(s, 7000, 0), 7001, tag), 7002, vlen), 7003, voff), 7004, nxt);

fn der_read_tlv(s:ints, pos:int, end:int) -> ints =
  (pos >= end || pos + 2 > end) ? w(s, 7000, 1) :
  let tag = r(s, pos) in
  let l0 = r(s, pos + 1) in
  (l0 < 128) ? __l_der_check_end(s, tag, pos + 2, l0, end) :
  (l0 == 128) ? w(s, 7000, 2) :
  let nbytes = l0 - 128 in
  (nbytes > 2) ? w(s, 7000, 4) :
  (pos + 2 + nbytes > end) ? w(s, 7000, 1) :
  (nbytes == 1) ? (
    let v = r(s, pos + 2) in
    (v < 128) ? w(s, 7000, 3) :
    __l_der_check_end(s, tag, pos + 3, v, end)
  ) : (
    let b0 = r(s, pos + 2) in
    let b1 = r(s, pos + 3) in
    let v = (b0 * 256) + b1 in
    (b0 == 0 || v < 256) ? w(s, 7000, 3) :
    __l_der_check_end(s, tag, pos + 4, v, end)
  );

// Read strict non-negative DER INTEGER value (1..4 bytes, canonical minimal encoding)
fn der_read_uint(s:ints, voff:int, vlen:int) -> ints =
  (vlen < 1 || vlen > 4) ? w(s, 7000, 19) :
  let b0 = r(s, voff) in
  // Negative (MSB set) not allowed for pvno/msg-type/etype/negState
  (b0 >= 128) ? w(s, 7000, 19) :
  // Non-minimal leading zero byte (0x00 followed by MSB clear)
  (vlen >= 2 && b0 == 0 && r(s, voff + 1) < 128) ? w(s, 7000, 3) :
  let v1 = b0 in
  let v2 = (vlen >= 2) ? (v1 * 256) + r(s, voff + 1) : v1 in
  let v3 = (vlen >= 3) ? (v2 * 256) + r(s, voff + 2) : v2 in
  let v4 = (vlen >= 4) ? (v3 * 256) + r(s, voff + 3) : v3 in
  w(w(s, 7000, 0), 7015, v4);

// ---------------------------------------------------------------------------
// Kerberos v5 validators (RFC 4120)
// ---------------------------------------------------------------------------
fn is_valid_krb_msg_type(mt:int) -> int =
  (mt == 10 || mt == 11 || mt == 12 || mt == 13 || mt == 14 || mt == 15 || mt == 30) ? 1 : 0;

fn is_weak_etype(et:int) -> int =
  (et == 1 || et == 2 || et == 3 || et == 23 || et == 24) ? 1 : 0;

fn is_allowed_etype(et:int) -> int =
  (et == 17 || et == 18 || et == 19 || et == 20) ? 1 : 0;

fn krb_validate_etype(s:ints, et:int, strict:int) -> ints =
  (strict == 1 && is_weak_etype(et) == 1) ? w(w(s, 7000, 11), 7007, et) :
  (strict == 1 && is_allowed_etype(et) == 0) ? w(w(s, 7000, 12), 7007, et) :
  (strict == 0 && is_allowed_etype(et) == 0 && is_weak_etype(et) == 0) ? w(w(s, 7000, 12), 7007, et) :
  w(w(s, 7000, 0), 7007, et);

// Realm charset: A-Z(65..90), a-z(97..122), 0-9(48..57), '.'(46), '-'(45), '_'(95)
fn is_realm_char(ch:int) -> int =
  ((ch >= 65 && ch <= 90) || (ch >= 97 && ch <= 122) ||
   (ch >= 48 && ch <= 57) || ch == 46 || ch == 45 || ch == 95) ? 1 : 0;

fn realm_chk_step(s:ints, i:int, voff:int) -> ints =
  (r(s, 7000) != 0) ? s :
  (is_realm_char(r(s, voff + i)) == 1) ? s : w(s, 7000, 10);

fn krb_validate_realm(s:ints, voff:int, vlen:int) -> ints =
  (vlen < 1 || vlen > 64) ? w(s, 7000, 9) :
  w(iterate(realm_chk_step, vlen, w(s, 7000, 0), voff), 7008, vlen);

// Validate Kerberos message TLV sequence:
//   [APPLICATION msg-type] { SEQUENCE { [1] INTEGER pvno, [2] INTEGER msg-type, ... } }
fn __l_krb_field_step(s:ints, i:int, seq_end:int) -> ints =
  let pos = r(s, 7013) in
  (r(s, 7000) != 0 || pos >= seq_end) ? s :
  __l_krb_after_field_tlv(der_read_tlv(s, pos, seq_end));

fn __l_krb_after_realm_tlv(s:ints) -> ints =
  (r(s, 7000) != 0) ? s :
  (r(s, 7001) != 27) ? w(s, 7000, 5) : // GeneralString = 0x1B = 27
  krb_validate_realm(s, r(s, 7003), r(s, 7002));

fn __l_krb_after_etype_tlv(s:ints) -> ints =
  (r(s, 7000) != 0) ? s :
  (r(s, 7001) != 2) ? w(s, 7000, 5) :
  __l_krb_after_etype_int(der_read_uint(s, r(s, 7003), r(s, 7002)));

fn __l_krb_after_etype_int(s:ints) -> ints =
  (r(s, 7000) != 0) ? s :
  krb_validate_etype(s, r(s, 7015), r(s, 7017));

fn __l_krb_after_pvno_int(s:ints) -> ints =
  (r(s, 7000) != 0) ? s :
  let v = r(s, 7015) in
  (v != 5) ? w(w(s, 7000, 7), 7005, v) : w(s, 7005, v);

fn __l_krb_after_pvno_tlv(s:ints) -> ints =
  (r(s, 7000) != 0) ? s :
  (r(s, 7001) != 2) ? w(s, 7000, 5) :
  __l_krb_after_pvno_int(der_read_uint(s, r(s, 7003), r(s, 7002)));

fn __l_krb_after_mt_int(s:ints, outer_mt:int) -> ints =
  (r(s, 7000) != 0) ? s :
  let v = r(s, 7015) in
  (is_valid_krb_msg_type(v) == 0 || v != outer_mt) ? w(w(s, 7000, 8), 7006, v) :
  w(s, 7006, v);

fn __l_krb_after_mt_tlv(s:ints, outer_mt:int) -> ints =
  (r(s, 7000) != 0) ? s :
  (r(s, 7001) != 2) ? w(s, 7000, 5) :
  __l_krb_after_mt_int(der_read_uint(s, r(s, 7003), r(s, 7002)), outer_mt);

fn __l_krb_restore_pos(s:ints, nxt:int) -> ints =
  (r(s, 7000) != 0) ? s : w(s, 7013, nxt);

fn __l_krb_after_field_tlv(s:ints) -> ints =
  (r(s, 7000) != 0) ? s :
  let tag = r(s, 7001) in
  let voff = r(s, 7003) in
  let vlen = r(s, 7002) in
  let vend = voff + vlen in
  let nxt = r(s, 7004) in
  // [1] = 0xA1 (161) pvno, [2] = 0xA2 (162) msg-type,
  // [4] = 0xA4 (164) realm (GeneralString), [5] = 0xA5 (165) etype (INTEGER, simplified probe)
  (tag == 161) ? __l_krb_restore_pos(__l_krb_after_pvno_tlv(der_read_tlv(s, voff, vend)), nxt) :
  (tag == 162) ? __l_krb_restore_pos(__l_krb_after_mt_tlv(der_read_tlv(s, voff, vend), r(s, 7006)), nxt) :
  (tag == 164) ? __l_krb_restore_pos(__l_krb_after_realm_tlv(der_read_tlv(s, voff, vend)), nxt) :
  (tag == 165) ? __l_krb_restore_pos(__l_krb_after_etype_tlv(der_read_tlv(s, voff, vend)), nxt) :
  w(s, 7013, nxt);

fn __l_krb_after_seq(s:ints, outer_end:int) -> ints =
  (r(s, 7000) != 0) ? s :
  (r(s, 7001) != 48) ? w(s, 7000, 5) : // SEQUENCE = 0x30 = 48
  (r(s, 7004) != outer_end) ? w(s, 7000, 6) :
  let seq_start = r(s, 7003) in
  let seq_end = seq_start + r(s, 7002) in
  let s1 = w(w(s, 7013, seq_start), 7005, 0) in
  __l_krb_post_fields(iterate(__l_krb_field_step, 16, s1, seq_end));

fn __l_krb_post_fields(s:ints) -> ints =
  (r(s, 7000) != 0) ? s :
  (r(s, 7005) != 5) ? w(s, 7000, 7) :
  w(s, 7000, 0);

fn __l_krb_after_outer(s:ints, total_len:int) -> ints =
  (r(s, 7000) != 0) ? s :
  let tag = r(s, 7001) in
  (tag < 96) ? w(s, 7000, 5) : // APPLICATION constructed = 0x60..0x7F
  let outer_mt = tag - 96 in
  (is_valid_krb_msg_type(outer_mt) == 0) ? w(s, 7000, 8) :
  (r(s, 7004) != total_len) ? w(s, 7000, 6) :
  let voff = r(s, 7003) in
  let vend = voff + r(s, 7002) in
  __l_krb_after_seq(der_read_tlv(w(s, 7006, outer_mt), voff, vend), vend);

fn krb_parse_msg(s:ints, total_len:int, strict:int) -> ints =
  __l_krb_after_outer(der_read_tlv(w(w(w(s, 7000, 0), 7005, 0), 7017, strict), 0, total_len), total_len);

// ---------------------------------------------------------------------------
// RFC 4178 SPNEGO OID & NegTokenInit / NegTokenResp Guard
// ---------------------------------------------------------------------------
// SPNEGO OID: 1.3.6.1.5.5.2 -> 2B 06 01 05 05 02 (6 bytes)
fn is_spnego_oid(s:ints, off:int, len:int) -> int =
  (len == 6 && r(s, off) == 43 && r(s, off + 1) == 6 && r(s, off + 2) == 1 &&
   r(s, off + 3) == 5 && r(s, off + 4) == 5 && r(s, off + 5) == 2) ? 1 : 0;

// Kerberos v5 OID: 1.2.840.113554.1.2.2 -> 2A 86 48 86 F7 12 01 02 02 (9 bytes)
fn is_krb5_oid(s:ints, off:int, len:int) -> int =
  (len == 9 && r(s, off) == 42 && r(s, off + 1) == 134 && r(s, off + 2) == 72 &&
   r(s, off + 3) == 134 && r(s, off + 4) == 247 && r(s, off + 5) == 18 &&
   r(s, off + 6) == 1 && r(s, off + 7) == 2 && r(s, off + 8) == 2) ? 1 : 0;

// MS Kerberos v5 OID: 1.2.840.48018.1.2.2 -> 2A 82 F7 12 01 02 02 (7 bytes)
fn is_ms_krb5_oid(s:ints, off:int, len:int) -> int =
  (len == 7 && r(s, off) == 42 && r(s, off + 1) == 130 && r(s, off + 2) == 247 &&
   r(s, off + 3) == 18 && r(s, off + 4) == 1 && r(s, off + 5) == 2 && r(s, off + 6) == 2) ? 1 : 0;

// NTLM OID: 1.3.6.1.4.1.311.2.2.10 -> 2B 06 01 04 01 82 37 02 02 0A (10 bytes)
fn is_ntlm_oid(s:ints, off:int, len:int) -> int =
  (len == 10 && r(s, off) == 43 && r(s, off + 1) == 6 && r(s, off + 2) == 1 &&
   r(s, off + 3) == 4 && r(s, off + 4) == 1 && r(s, off + 5) == 130 &&
   r(s, off + 6) == 55 && r(s, off + 7) == 2 && r(s, off + 8) == 2 && r(s, off + 9) == 10) ? 1 : 0;

fn check_mech_oid(s:ints, off:int, len:int, strict:int) -> ints =
  (is_krb5_oid(s, off, len) == 1) ? w(w(s, 7000, 0), 7016, 1) :
  (is_ms_krb5_oid(s, off, len) == 1) ? w(w(s, 7000, 0), 7016, 2) :
  (is_ntlm_oid(s, off, len) == 1) ? (
    (strict == 1) ? w(w(s, 7000, 16), 7016, 3) : w(w(s, 7000, 0), 7016, 3)
  ) :
  w(w(s, 7000, 17), 7016, 0);

fn __l_mech_after_check(s:ints, nxt:int) -> ints =
  (r(s, 7000) != 0) ? s :
  w(w(s, 7010, r(s, 7010) + 1), 7013, nxt);

fn __l_mech_after_tlv(s:ints) -> ints =
  (r(s, 7000) != 0) ? s :
  (r(s, 7001) != 6) ? w(s, 7000, 5) : // OID = 0x06
  __l_mech_after_check(check_mech_oid(s, r(s, 7003), r(s, 7002), r(s, 7017)), r(s, 7004));

fn mech_iter_step(s:ints, i:int, end:int) -> ints =
  let pos = r(s, 7013) in
  (r(s, 7000) != 0 || pos >= end) ? s :
  __l_mech_after_tlv(der_read_tlv(s, pos, end));

fn __l_init_after_seq_of(s:ints, end:int) -> ints =
  (r(s, 7000) != 0) ? s :
  (r(s, 7001) != 48) ? w(s, 7000, 5) :
  let start = r(s, 7003) in
  let sqend = start + r(s, 7002) in
  (r(s, 7002) == 0) ? w(s, 7000, 15) :
  __l_init_post_mechs(iterate(mech_iter_step, 8, w(w(s, 7010, 0), 7013, start), sqend));

fn __l_init_post_mechs(s:ints) -> ints =
  (r(s, 7000) != 0) ? s :
  (r(s, 7010) == 0) ? w(s, 7000, 15) :
  w(s, 7000, 0);

fn __l_init_after_ctx0(s:ints) -> ints =
  (r(s, 7000) != 0) ? s :
  (r(s, 7001) != 160) ? w(s, 7000, 5) : // [0] mechTypes
  __l_init_after_seq_of(der_read_tlv(s, r(s, 7003), r(s, 7003) + r(s, 7002)), r(s, 7003) + r(s, 7002));

fn __l_init_after_seq(s:ints) -> ints =
  (r(s, 7000) != 0) ? s :
  (r(s, 7001) != 48) ? w(s, 7000, 5) :
  __l_init_after_ctx0(der_read_tlv(s, r(s, 7003), r(s, 7003) + r(s, 7002)));

// NegTokenResp: SEQUENCE { [0] ENUMERATED negState, [1] OID supportedMech OPTIONAL }
fn __l_resp_after_mech_tlv(s:ints) -> ints =
  (r(s, 7000) != 0) ? s :
  (r(s, 7001) != 6) ? w(s, 7000, 5) :
  check_mech_oid(s, r(s, 7003), r(s, 7002), r(s, 7017));

fn __l_resp_after_opt_mech(s:ints) -> ints =
  (r(s, 7000) != 0) ? s :
  (r(s, 7001) != 161) ? w(s, 7000, 5) : // [1] supportedMech
  __l_resp_after_mech_tlv(der_read_tlv(s, r(s, 7003), r(s, 7003) + r(s, 7002)));

fn __l_resp_after_enum_int(s:ints, nxt:int, seq_end:int) -> ints =
  (r(s, 7000) != 0) ? s :
  let ns = r(s, 7015) in
  (ns > 3) ? w(w(s, 7000, 18), 7011, ns) :
  (nxt >= seq_end) ? w(w(s, 7000, 0), 7011, ns) :
  __l_resp_after_opt_mech(der_read_tlv(w(s, 7011, ns), nxt, seq_end));

fn __l_resp_after_enum_tlv(s:ints, nxt:int, seq_end:int) -> ints =
  (r(s, 7000) != 0) ? s :
  (r(s, 7001) != 10) ? w(s, 7000, 5) : // ENUMERATED = 0x0A = 10
  __l_resp_after_enum_int(der_read_uint(s, r(s, 7003), r(s, 7002)), nxt, seq_end);

fn __l_resp_after_ctx0(s:ints, seq_end:int) -> ints =
  (r(s, 7000) != 0) ? s :
  (r(s, 7001) != 160) ? w(s, 7000, 5) :
  __l_resp_after_enum_tlv(der_read_tlv(s, r(s, 7003), r(s, 7003) + r(s, 7002)), r(s, 7004), seq_end);

fn __l_resp_after_seq(s:ints) -> ints =
  (r(s, 7000) != 0) ? s :
  (r(s, 7001) != 48) ? w(s, 7000, 5) :
  let start = r(s, 7003) in
  let sqend = start + r(s, 7002) in
  __l_resp_after_ctx0(der_read_tlv(s, start, sqend), sqend);

fn __l_spnego_after_choice(s:ints, outer_end:int) -> ints =
  (r(s, 7000) != 0) ? s :
  let tag = r(s, 7001) in
  (r(s, 7004) != outer_end) ? w(s, 7000, 6) :
  (tag == 160) ? __l_init_after_seq(der_read_tlv(w(s, 7009, 0), r(s, 7003), r(s, 7003) + r(s, 7002))) :
  (tag == 161) ? __l_resp_after_seq(der_read_tlv(w(s, 7009, 1), r(s, 7003), r(s, 7003) + r(s, 7002))) :
  w(s, 7000, 14);

fn __l_spnego_after_oid(s:ints, outer_end:int) -> ints =
  (r(s, 7000) != 0) ? s :
  (r(s, 7001) != 6) ? w(s, 7000, 13) :
  (is_spnego_oid(s, r(s, 7003), r(s, 7002)) == 0) ? w(s, 7000, 13) :
  __l_spnego_after_choice(der_read_tlv(s, r(s, 7004), outer_end), outer_end);

fn __l_spnego_after_outer(s:ints, total_len:int) -> ints =
  (r(s, 7000) != 0) ? s :
  (r(s, 7001) != 96) ? w(s, 7000, 5) : // [APPLICATION 0] = 0x60 = 96
  (r(s, 7004) != total_len) ? w(s, 7000, 6) :
  let voff = r(s, 7003) in
  let vend = voff + r(s, 7002) in
  __l_spnego_after_oid(der_read_tlv(s, voff, vend), vend);

fn spnego_parse_token(s:ints, total_len:int, strict:int) -> ints =
  __l_spnego_after_outer(der_read_tlv(w(w(w(w(s, 7000, 0), 7009, -1), 7010, 0), 7017, strict), 0, total_len), total_len);

// ---------------------------------------------------------------------------
// Check helpers
// ---------------------------------------------------------------------------
fn chk_err(s:ints, id:int, expect_err:int) -> ints =
  rec(s, id, (r(s, 7000) == expect_err) ? 1 : 0);

fn chk_der_ok(s:ints, id:int, tag:int, len:int, voff:int, nxt:int) -> ints =
  rec(s, id, (r(s, 7000) == 0 && r(s, 7001) == tag && r(s, 7002) == len &&
              r(s, 7003) == voff && r(s, 7004) == nxt) ? 1 : 0);

fn chk_uint_ok(s:ints, id:int, v:int) -> ints =
  rec(s, id, (r(s, 7000) == 0 && r(s, 7015) == v) ? 1 : 0);

fn chk_krb_ok(s:ints, id:int, mt:int) -> ints =
  rec(s, id, (r(s, 7000) == 0 && r(s, 7005) == 5 && r(s, 7006) == mt) ? 1 : 0);

fn chk_spnego_init_ok(s:ints, id:int, mcnt:int, mid:int) -> ints =
  rec(s, id, (r(s, 7000) == 0 && r(s, 7009) == 0 && r(s, 7010) == mcnt && r(s, 7016) == mid) ? 1 : 0);

fn chk_spnego_resp_ok(s:ints, id:int, ns:int, mid:int) -> ints =
  rec(s, id, (r(s, 7000) == 0 && r(s, 7009) == 1 && r(s, 7011) == ns && r(s, 7016) == mid) ? 1 : 0);

// Helpers to write Kerberos AS-REQ / minimal msg:
//   [APPLICATION mt] len { SEQUENCE len { [1] { 02 01 pvno }, [2] { 02 01 mt_inner } } }
//   14 bytes total when no optional fields
fn write_krb_min_full(s:ints, outer_mt:int, pvno:int, inner_mt:int) -> ints =
  w2(w4(w4(w4(s,
    0, 96 + outer_mt, 12, 48, 10),
    4, 161, 3, 2, 1),
    8, pvno, 162, 3, 2),
    12, 1, inner_mt);

// Write SPNEGO OID header (10 bytes): 60 (8+inner_len) 06 06 2B 06 01 05 05 02
fn write_spnego_hdr(s:ints, inner_len:int) -> ints =
  w2(w4(w4(s,
    0, 96, 8 + inner_len, 6, 6),
    4, 43, 6, 1, 5),
    8, 5, 2);

// Write Kerberos v5 OID TLV (11 bytes): 06 09 2A 86 48 86 F7 12 01 02 02
fn write_krb5_oid_tlv(s:ints, p:int) -> ints =
  w3(w4(w4(s, p, 6, 9, 42, 134), p + 4, 72, 134, 247, 18), p + 8, 1, 2, 2);

// Write MS Kerberos v5 OID TLV (9 bytes): 06 07 2A 82 F7 12 01 02 02
fn write_ms_krb5_oid_tlv(s:ints, p:int) -> ints =
  w1(w4(w4(s, p, 6, 7, 42, 130), p + 4, 247, 18, 1, 2), p + 8, 2);

// Write NTLM OID TLV (12 bytes): 06 0A 2B 06 01 04 01 82 37 02 02 0A
fn write_ntlm_oid_tlv(s:ints, p:int) -> ints =
  w4(w4(w4(s, p, 6, 10, 43, 6), p + 4, 1, 4, 1, 130), p + 8, 55, 2, 2, 10);

// ---------------------------------------------------------------------------
// 42 deterministic checks
// ---------------------------------------------------------------------------
fn tests_1_10(s:ints) -> ints =
  // 1..10: DER canonical length, integer, truncation guards
  let s1 = chk_der_ok(der_read_tlv(w3(s, 0, 2, 1, 5), 0, 3), 1, 2, 1, 2, 3) in
  let s2 = chk_err(der_read_tlv(w2(s1, 0, 48, 128), 0, 2), 2, 2) in              // indefinite 0x80
  let s3 = chk_err(der_read_tlv(w3(s2, 0, 48, 129, 5), 0, 3), 3, 3) in           // non-minimal 0x81 05
  let s4 = chk_err(der_read_tlv(w4(s3, 0, 48, 130, 0, 200), 0, 4), 4, 3) in      // non-minimal 0x82 00 C8
  let s5 = chk_err(der_read_tlv(w1(s4, 0, 48), 0, 1), 5, 1) in                   // truncated header
  let s6 = chk_err(der_read_tlv(w4(s5, 0, 4, 10, 1, 2), 0, 4), 6, 1) in          // truncated value
  let s7 = chk_err(der_read_tlv(w2(s6, 0, 48, 131), 0, 5), 7, 4) in              // len field > 2 bytes
  let s8 = chk_uint_ok(der_read_uint(w1(s7, 0, 18), 0, 1), 8, 18) in             // AES256 int
  let s9 = chk_err(der_read_uint(w2(s8, 0, 0, 5), 0, 2), 9, 3) in                // non-minimal 00 05
  chk_err(der_read_uint(w1(s9, 0, 255), 0, 1), 10, 19);                          // negative MSB set

fn tests_11_20(s:ints) -> ints =
  // 11..20: Kerberos v5 pvno, msg-type & APPLICATION framing
  let s11 = chk_krb_ok(krb_parse_msg(write_krb_min_full(s, 10, 5, 10), 14, 1), 11, 10) in  // AS-REQ
  let s12 = chk_krb_ok(krb_parse_msg(write_krb_min_full(s11, 11, 5, 11), 14, 1), 12, 11) in // AS-REP
  let s13 = chk_krb_ok(krb_parse_msg(write_krb_min_full(s12, 12, 5, 12), 14, 1), 13, 12) in // TGS-REQ
  let s14 = chk_krb_ok(krb_parse_msg(write_krb_min_full(s13, 14, 5, 14), 14, 1), 14, 14) in // AP-REQ
  let s15 = chk_krb_ok(krb_parse_msg(write_krb_min_full(s14, 30, 5, 30), 14, 1), 15, 30) in // KRB-ERROR
  let s16 = chk_err(krb_parse_msg(write_krb_min_full(s15, 10, 4, 10), 14, 1), 16, 7) in     // pvno=4
  let s17 = chk_err(krb_parse_msg(write_krb_min_full(s16, 10, 5, 12), 14, 1), 17, 8) in     // outer!=inner
  let s18 = chk_err(krb_parse_msg(write_krb_min_full(s17, 99 % 32, 5, 3), 14, 1), 18, 8) in // invalid mt=3
  let s19 = chk_err(krb_parse_msg(write_krb_min_full(s18, 10, 5, 10), 15, 1), 19, 6) in     // trailing byte
  chk_err(krb_parse_msg(write_krb_min_full(s19, 10, 5, 10), 10, 1), 20, 1);                 // truncated msg

fn tests_21_30(s:ints) -> ints =
  // 21..30: Kerberos realm bounds/charset & etype downgrade guard
  // Valid realm "EXAMPLE.COM" (11 bytes)
  let s21 = chk_err(krb_validate_realm(w3(w4(w4(s, 0, 69, 88, 65, 77), 4, 80, 76, 69, 46), 8, 67, 79, 77), 0, 11), 21, 0) in
  let s22 = chk_err(krb_validate_realm(s21, 0, 0), 22, 9) in                                 // empty realm
  let s23 = chk_err(krb_validate_realm(s22, 0, 65), 23, 9) in                                // >64 bytes
  let s24 = chk_err(krb_validate_realm(w4(s23, 0, 69, 88, 0, 77), 0, 4), 24, 10) in          // NUL in realm
  let s25 = chk_err(krb_validate_realm(w4(s24, 0, 69, 88, 32, 77), 0, 4), 25, 10) in         // space in realm
  let s26 = chk_err(krb_validate_etype(s25, 18, 1), 26, 0) in                                // AES256 allow
  let s27 = chk_err(krb_validate_etype(s26, 17, 1), 27, 0) in                                // AES128 allow
  let s28 = chk_err(krb_validate_etype(s27, 23, 1), 28, 11) in                               // RC4-HMAC reject strict
  let s29 = chk_err(krb_validate_etype(s28, 3, 1), 29, 11) in                                // DES-CBC-MD5 reject strict
  chk_err(krb_validate_etype(s29, 99, 1), 30, 12);                                           // unknown etype reject

fn write_spnego_init_1mech(s:ints, mech_len:int) -> ints =
  // [A0 l2] { 30 l1 { A0 l0 { 30 mech_len { mech } } } } -> bytes 10..17 (8B)
  let l0 = 2 + mech_len in
  let l1 = 2 + l0 in
  let l2 = 2 + l1 in
  w4(w4(write_spnego_hdr(s, 2 + l2), 10, 160, l2, 48, l1), 14, 160, l0, 48, mech_len);

fn write_spnego_resp_only(s:ints, ns:int) -> ints =
  // [A1 7] { 30 5 { A0 3 { 0A 01 ns } } } -> inner_len = 9, bytes 10..18 (9B)
  w1(w4(w4(write_spnego_hdr(s, 9), 10, 161, 7, 48, 5), 14, 160, 3, 10, 1), 18, ns);

fn write_spnego_resp_mech(s:ints, ns:int, mech_len:int) -> ints =
  // [A1 (2+sl)] { 30 sl { A0 3 { 0A 01 ns }, A1 mech_len { mech } } } -> bytes 10..20 (11B)
  let sl = 5 + 2 + mech_len in
  w3(w4(w4(write_spnego_hdr(s, 4 + sl), 10, 161, 2 + sl, 48, sl), 14, 160, 3, 10, 1), 18, ns, 161, mech_len);

fn tests_31_42(s:ints) -> ints =
  // 31..42: SPNEGO OID, NegTokenInit / NegTokenResp, mechTypes & NTLM downgrade guard
  // 31: NegTokenInit with krb5 OID (11B) -> total 29B
  let s31 = chk_spnego_init_ok(spnego_parse_token(write_krb5_oid_tlv(write_spnego_init_1mech(s, 11), 18), 29, 1), 31, 1, 1) in
  // 32: NegTokenInit with ms-krb5 OID (9B) -> total 27B
  let s32 = chk_spnego_init_ok(spnego_parse_token(write_ms_krb5_oid_tlv(write_spnego_init_1mech(s31, 9), 18), 27, 1), 32, 1, 2) in
  // 33: NegTokenInit with NTLM OID (12B) rejected in strict mode -> ERR 16
  let s33 = chk_err(spnego_parse_token(write_ntlm_oid_tlv(write_spnego_init_1mech(s32, 12), 18), 30, 1), 33, 16) in
  // 34: NegTokenInit with NTLM OID allowed in permissive mode
  let s34 = chk_spnego_init_ok(spnego_parse_token(write_ntlm_oid_tlv(write_spnego_init_1mech(s33, 12), 18), 30, 0), 34, 1, 3) in
  // 35: NegTokenInit empty mechTypes -> ERR 15
  let s35 = chk_err(spnego_parse_token(write_spnego_init_1mech(s34, 0), 18, 1), 35, 15) in
  // 36: NegTokenInit unknown mech OID -> ERR 17
  let s36 = chk_err(spnego_parse_token(w4(write_spnego_init_1mech(s35, 4), 18, 6, 2, 42, 99), 22, 1), 36, 17) in
  // 37: Bad SPNEGO OID prefix -> ERR 13
  let s37 = chk_err(spnego_parse_token(w(write_krb5_oid_tlv(write_spnego_init_1mech(s36, 11), 18), 9, 9), 29, 1), 37, 13) in
  // 38: Invalid choice tag 0xA2 (162) -> ERR 14
  let s38 = chk_err(spnego_parse_token(w(write_krb5_oid_tlv(write_spnego_init_1mech(s37, 11), 18), 10, 162), 29, 1), 38, 14) in
  // 39: NegTokenResp accept-completed (0) with krb5 supportedMech -> total 32B
  let s39 = chk_spnego_resp_ok(spnego_parse_token(write_krb5_oid_tlv(write_spnego_resp_mech(s38, 0, 11), 21), 32, 1), 39, 0, 1) in
  // 40: NegTokenResp accept-incomplete (1) with NTLM rejected in strict -> ERR 16
  let s40 = chk_err(spnego_parse_token(write_ntlm_oid_tlv(write_spnego_resp_mech(s39, 1, 12), 21), 33, 1), 40, 16) in
  // 41: NegTokenResp reject (2) without mech -> total 19B
  let s41 = chk_err(spnego_parse_token(write_spnego_resp_only(s40, 2), 19, 1), 41, 0) in
  // 42: NegTokenResp invalid negState=4 -> ERR 18
  chk_err(spnego_parse_token(write_spnego_resp_only(s41, 4), 19, 1), 42, 18);

fn finalize(s:ints) -> ints =
  let passed = r(s, 7937) in
  let total = r(s, 7938) in
  let ok = (passed == 42 && total == 42) ? 1 : 0 in
  // 0x4B524247 = "KRBG" = 1263685191
  w(w(w(w(w(s, 7936, ok), 7940, ok), 7941, ok), 7942, ok), 7943, 1263685191);

fn main(s:ints) -> ints =
  finalize(tests_31_42(tests_21_30(tests_11_20(tests_1_10(zero_range(s, 7936, 64))))));
