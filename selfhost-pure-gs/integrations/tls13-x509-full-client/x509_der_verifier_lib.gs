// Standalone Pure-GS Zero-Libc X.509 v3 DER/ASN.1 Certificate & Chain Verifier Gate
// Subsystem: selfhost-pure-gs/integrations/x509-der-pure-gs/
//
// Compiler flags:
//   gs_driver_p3.elf --det-compile \
//     x509_der_verifier_gate.gs x509_der_verifier_gate.elf \
//     --ordinal -1 --regions 1 --scalars 0 --geo 12288,0,0 --bool-mask 0 --region-result
//
// Input frame:  u64_le(12288) + 12288 * i32_le (49,160 bytes)
// Output frame: 12288 * i32_le (49,152 raw bytes, zero header)
//
// Optional external tamper header (s[0..3]):
//   s[0] == 1479876665 (0x58353039 = "X509")
//   s[1] == tamper_mode (0=normal, 1=expired_now_override, 2=flip_leaf_byte)
//   s[2] == override_now_ymd (e.g. 20290101)
//   s[3] == override_now_hms (e.g. 120000)
//
// Output summary at s[10240..10251]:
//   s[10240] = ok (1 = ALL PASS, 0 = FAIL)
//   s[10241] = checks_passed
//   s[10242] = checks_total (24)
//   s[10243] = first_fail_id (0 = none)
//   s[10244] = cat_der_ok      (checks 1..6:  strict DER/TLV parser)
//   s[10245] = cat_validity_ok (checks 7..11: UTCTime/GeneralizedTime & validity window)
//   s[10246] = cat_ext_ok      (checks 12..18: SAN exact/wildcard DNS & EKU serverAuth)
//   s[10247] = cat_chain_ok    (checks 19..24: 3-cert chain, BC CA/pathLen, KU keyCertSign, depth)
//   s[10248] = last_err_code
//   s[10249] = magic (1479876665 = "X509")
//   s[10250] = version (1)
//   s[10251] = tamper_mode_seen
//
// Error codes:
//   0  = OK
//   1  = truncated TLV / out of bounds
//   2  = indefinite length (0x80) rejected
//   3  = non-canonical length (leading zero, non-minimal long form, or reserved 0xFF)
//   4  = unexpected ASN.1 tag
//   5  = trailing garbage after root Certificate SEQUENCE
//   6  = invalid X.509 version (must be v3 = 2)
//   7  = invalid time encoding (bad tag/length/digit/calendar field/missing 'Z')
//   8  = expired (now > notAfter)
//   9  = not yet valid (now < notBefore)
//   10 = non-canonical DER BOOLEAN (must be 0x00 or 0xFF)
//   11 = BasicConstraints CA != true for CA cert
//   12 = pathLenConstraint violated
//   13 = KeyUsage missing keyCertSign (CA) or digitalSignature (leaf)
//   14 = ExtKeyUsage missing serverAuth (1.3.6.1.5.5.7.3.1)
//   15 = SubjectAltName DNS mismatch
//   16 = chain issuer/subject DN mismatch
//   17 = chain depth limit exceeded

// --- Basic byte & memory helpers (linear ints) ---

fn x_u(s:ints, o:int) -> int = ints_get(s, o, 0) & 255;
fn x_w(s:ints, o:int, v:int) -> ints = ints_set(s, o, v & 255);
fn x_i(s:ints, o:int) -> int = ints_get(s, o, 0);
fn x_si(s:ints, o:int, v:int) -> ints = ints_set(s, o, v);

fn x_w2(s:ints, o:int, a:int, b:int) -> ints =
  x_w(x_w(s, o, a), o + 1, b);

fn x_w4(s:ints, o:int, a:int, b:int, c:int, d:int) -> ints =
  x_w2(x_w2(s, o, a, b), o + 2, c, d);

fn x_w8(s:ints, o:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int, h:int) -> ints =
  x_w4(x_w4(s, o, a, b, c, d), o + 4, e, f, g, h);

fn x_copy_step(s:ints, i:int, src:int, dst:int) -> ints =
  x_w(s, dst + i, x_u(s, src + i));
fn x_copy(s:ints, src:int, dst:int, n:int) -> ints =
  iterate(x_copy_step, n, s, src, dst);

fn x_eq_step(acc:int, i:int, s:ints, a:int, b:int) -> int =
  acc | (x_u(s, a + i) ^ x_u(s, b + i));
fn x_eq_n(s:ints, a:int, b:int, n:int) -> int =
  (n >= 0 && iterate(x_eq_step, n, 0, s, a, b) == 0) ? 1 : 0;

fn x_lower(c:int) -> int = (c >= 65 && c <= 90) ? (c + 32) : c;
fn x_eq_ci_step(acc:int, i:int, s:ints, a:int, b:int) -> int =
  acc | (x_lower(x_u(s, a + i)) ^ x_lower(x_u(s, b + i)));
fn x_eq_ci(s:ints, a:int, b:int, n:int) -> int =
  (n >= 0 && iterate(x_eq_ci_step, n, 0, s, a, b) == 0) ? 1 : 0;

// --- Gate recording ---

fn x_rec(s:ints, id:int, pass:int) -> ints =
  x_si(s, 10100 + id, pass == 1 ? 1 : 0);

fn x_rec_cat(s:ints, id:int, cat_off:int, pass:int) -> ints =
  x_si(s, 10100 + id, pass == 1 ? 1 : 0);

fn x_err(s:ints, code:int) -> ints =
  x_si(x_si(s, 16, code), 10248, code);

// --- Strict DER / TLV Parser (X.690 / RFC 5280) ---
// Workspace slots:
//   s[16] = err (0=OK)
//   s[20] = tag
//   s[21] = len
//   s[22] = val_off
//   s[23] = val_end
//   s[24] = next_off

fn der_parse_len_long(s:ints, p:int, end:int, n_oct:int) -> ints =
  n_oct == 1 ? (
    p + 1 > end ? x_err(s, 1) : (
      let v = x_u(s, p) in
      v < 128 ? x_err(s, 3) : x_si(x_si(s, 21, v), 22, p + 1)
    )
  ) : (
    n_oct == 2 ? (
      p + 2 > end ? x_err(s, 1) : (
        let b0 = x_u(s, p) in
        let b1 = x_u(s, p + 1) in
        b0 == 0 ? x_err(s, 3) : x_si(x_si(s, 21, (b0 << 8) | b1), 22, p + 2)
      )
    ) : x_err(s, 3)
  );

fn der_finish_tlv(s:ints, end:int) -> ints =
  x_i(s, 16) != 0 ? s : (
    let vo = x_i(s, 22) in
    let ln = x_i(s, 21) in
    (ln < 0 || vo + ln > end || vo + ln < vo) ? x_err(s, 1) :
      x_si(x_si(s, 23, vo + ln), 24, vo + ln)
  );

fn der_parse_tlv(s:ints, off:int, end:int) -> ints =
  off >= end ? x_err(s, 1) : (
    let tag = x_u(s, off) in
    (tag & 31) == 31 ? x_err(s, 3) : (
      off + 1 >= end ? x_err(s, 1) : (
        let l0 = x_u(s, off + 1) in
        l0 == 128 ? x_err(s, 2) : (
          l0 == 255 ? x_err(s, 3) : (
            let s1 = x_si(x_si(s, 16, 0), 20, tag) in
            let s2 = l0 < 128 ? x_si(x_si(s1, 21, l0), 22, off + 2)
                              : der_parse_len_long(s1, off + 2, end, l0 & 127) in
            der_finish_tlv(s2, end)
          )
        )
      )
    )
  );

fn der_expect_tlv(s:ints, off:int, end:int, want_tag:int) -> ints =
  let s1 = der_parse_tlv(s, off, end) in
  x_i(s1, 16) != 0 ? s1 : (
    x_i(s1, 20) != want_tag ? x_err(s1, 4) : s1
  );

// --- Strict DER Time Parsing (UTCTime 0x17 & GeneralizedTime 0x18) ---

fn x_is_digit(c:int) -> int = (c >= 48 && c <= 57) ? 1 : 0;

fn x_dig2(s:ints, o:int) -> int =
  let a = x_u(s, o) in
  let b = x_u(s, o + 1) in
  (x_is_digit(a) == 1 && x_is_digit(b) == 1) ? ((a - 48) * 10 + (b - 48)) : -1;

fn x_dig4(s:ints, o:int) -> int =
  let hi = x_dig2(s, o) in
  let lo = x_dig2(s, o + 2) in
  (hi >= 0 && lo >= 0) ? (hi * 100 + lo) : -1;

fn der_store_time(s:ints, yr:int, mo:int, dy:int, hh:int, mm:int, ss:int) -> ints =
  (mo < 1 || mo > 12 || dy < 1 || dy > 31 || hh < 0 || hh > 23 || mm < 0 || mm > 59 || ss < 0 || ss > 59) ?
    x_err(s, 7) :
    x_si(x_si(x_si(s, 64, yr * 10000 + mo * 100 + dy), 65, hh * 10000 + mm * 100 + ss), 16, 0);

fn der_parse_utc_body(s:ints, vo:int, ln:int) -> ints =
  (ln != 13 || x_u(s, vo + 12) != 90) ? x_err(s, 7) : (
    let yy = x_dig2(s, vo) in
    let mo = x_dig2(s, vo + 2) in
    let dy = x_dig2(s, vo + 4) in
    let hh = x_dig2(s, vo + 6) in
    let mm = x_dig2(s, vo + 8) in
    let ss = x_dig2(s, vo + 10) in
    yy < 0 ? x_err(s, 7) : der_store_time(s, (yy >= 50 ? 1900 + yy : 2000 + yy), mo, dy, hh, mm, ss)
  );

fn der_parse_gen_body(s:ints, vo:int, ln:int) -> ints =
  (ln != 15 || x_u(s, vo + 14) != 90) ? x_err(s, 7) : (
    let yr = x_dig4(s, vo) in
    let mo = x_dig2(s, vo + 4) in
    let dy = x_dig2(s, vo + 6) in
    let hh = x_dig2(s, vo + 8) in
    let mm = x_dig2(s, vo + 10) in
    let ss = x_dig2(s, vo + 12) in
    yr < 1950 ? x_err(s, 7) : der_store_time(s, yr, mo, dy, hh, mm, ss)
  );

fn der_parse_time(s:ints, off:int, end:int) -> ints =
  let s1 = der_parse_tlv(s, off, end) in
  x_i(s1, 16) != 0 ? x_err(s1, 7) : (
    let tag = x_i(s1, 20) in
    let vo = x_i(s1, 22) in
    let ln = x_i(s1, 21) in
    tag == 23 ? der_parse_utc_body(s1, vo, ln) :
      (tag == 24 ? der_parse_gen_body(s1, vo, ln) : x_err(s1, 7))
  );

fn x_time_le(y1:int, h1:int, y2:int, h2:int) -> int =
  (y1 < y2 || (y1 == y2 && h1 <= h2)) ? 1 : 0;

// --- SAN DNS Exact & Single-Label Wildcard Matching (RFC 6125) ---

fn x_has_dot_step(acc:int, i:int, s:ints, off:int) -> int =
  acc | (x_u(s, off + i) == 46 ? 1 : 0);
fn x_has_dot(s:ints, off:int, n:int) -> int =
  n > 0 ? iterate(x_has_dot_step, n, 0, s, off) : 0;

fn x_dns_match_wildcard(s:ints, pat_off:int, pat_len:int, host_off:int, host_len:int) -> int =
  let suf_off = pat_off + 1 in
  let suf_len = pat_len - 1 in
  let pref_len = host_len - suf_len in
  (pat_len < 4 || x_u(s, pat_off) != 42 || x_u(s, pat_off + 1) != 46 ||
   x_has_dot(s, pat_off + 2, pat_len - 2) == 0 || pref_len <= 0 ||
   x_has_dot(s, host_off, pref_len) != 0) ? 0 :
    x_eq_ci(s, suf_off, host_off + pref_len, suf_len);

fn x_dns_match(s:ints, pat_off:int, pat_len:int, host_off:int, host_len:int) -> int =
  (pat_len <= 0 || host_len <= 0) ? 0 : (
    (pat_len == host_len && x_eq_ci(s, pat_off, host_off, pat_len) == 1) ? 1 :
      x_dns_match_wildcard(s, pat_off, pat_len, host_off, host_len)
  );

// --- OID Helpers ---

fn x_is_oid_bc(s:ints, o:int, n:int) -> int =
  (n == 3 && x_u(s, o) == 85 && x_u(s, o + 1) == 29 && x_u(s, o + 2) == 19) ? 1 : 0;

fn x_is_oid_ku(s:ints, o:int, n:int) -> int =
  (n == 3 && x_u(s, o) == 85 && x_u(s, o + 1) == 29 && x_u(s, o + 2) == 15) ? 1 : 0;

fn x_is_oid_san(s:ints, o:int, n:int) -> int =
  (n == 3 && x_u(s, o) == 85 && x_u(s, o + 1) == 29 && x_u(s, o + 2) == 17) ? 1 : 0;

fn x_is_oid_eku(s:ints, o:int, n:int) -> int =
  (n == 3 && x_u(s, o) == 85 && x_u(s, o + 1) == 29 && x_u(s, o + 2) == 37) ? 1 : 0;

fn x_is_oid_server_auth(s:ints, o:int, n:int) -> int =
  (n == 8 &&
   x_u(s, o) == 43 && x_u(s, o + 1) == 6 && x_u(s, o + 2) == 1 && x_u(s, o + 3) == 5 &&
   x_u(s, o + 4) == 5 && x_u(s, o + 5) == 7 && x_u(s, o + 6) == 3 && x_u(s, o + 7) == 1) ? 1 : 0;

// --- Extension Value Decoders ---

fn x_parse_bc_pathlen(s:ints, off:int, end:int) -> ints =
  off >= end ? s : (
    let s1 = der_expect_tlv(s, off, end, 2) in
    let e1 = x_i(s1, 16) in
    let ln1 = x_i(s1, 21) in
    let vo1 = x_i(s1, 22) in
    e1 != 0 ? s1 : (
      ln1 != 1 ? x_err(s1, 12) :
        let pv = x_u(s1, vo1) in
        x_si(x_si(s1, 42, 1), 43, pv)
    )
  );

fn x_parse_bc_inner(s:ints, seq_o:int, seq_e:int) -> ints =
  seq_o >= seq_e ? s : (
    let s1 = der_parse_tlv(s, seq_o, seq_e) in
    let e1 = x_i(s1, 16) in
    let tag = x_i(s1, 20) in
    let b_ln = x_i(s1, 21) in
    let b_vo = x_i(s1, 22) in
    let b_next = x_i(s1, 24) in
    e1 != 0 ? s1 : (
      tag == 1 ? (
        let bv = x_u(s1, b_vo) in
        (b_ln != 1 || (bv != 0 && bv != 255)) ? x_err(s1, 10) :
          x_parse_bc_pathlen(x_si(s1, 41, bv == 255 ? 1 : 0), b_next, seq_e)
      ) : (
        tag == 2 ? (
          b_ln != 1 ? x_err(s1, 12) :
            let pv = x_u(s1, b_vo) in
            x_si(x_si(s1, 42, 1), 43, pv)
        ) : x_err(s1, 4)
      )
    )
  );

fn x_parse_bc_val(s:ints, vo:int, ve:int) -> ints =
  let s1 = der_expect_tlv(s, vo, ve, 48) in
  let e1 = x_i(s1, 16) in
  let seq_o = x_i(s1, 22) in
  let seq_e = x_i(s1, 23) in
  e1 != 0 ? s1 : (
    let s2 = x_si(x_si(x_si(x_si(s1, 40, 1), 41, 0), 42, 0), 43, 0) in
    x_parse_bc_inner(s2, seq_o, seq_e)
  );

fn x_parse_ku_val(s:ints, vo:int, ve:int) -> ints =
  let s1 = der_expect_tlv(s, vo, ve, 3) in
  let e1 = x_i(s1, 16) in
  let ln = x_i(s1, 21) in
  let bvo = x_i(s1, 22) in
  e1 != 0 ? s1 : (
    let unused = x_u(s1, bvo) in
    let bits = x_u(s1, bvo + 1) in
    (ln < 2 || unused > 7) ? x_err(s1, 13) :
      x_si(x_si(s1, 44, 1), 45, bits)
  );

fn x_eku_iter_step(s:ints, i:int, dummy:int) -> ints =
  let e0 = x_i(s, 16) in
  let cur = x_i(s, 70) in
  let lim = x_i(s, 69) in
  (e0 != 0 || cur >= lim) ? s : (
    let s1 = der_expect_tlv(s, cur, lim, 6) in
    let e1 = x_i(s1, 16) in
    let ln1 = x_i(s1, 21) in
    let vo1 = x_i(s1, 22) in
    let nx1 = x_i(s1, 24) in
    let prev = x_i(s1, 47) in
    e1 != 0 ? s1 : (
      let is_sa = x_is_oid_server_auth(s1, vo1, ln1) in
      x_si(x_si(s1, 47, prev | is_sa), 70, nx1)
    )
  );

fn x_parse_eku_val(s:ints, vo:int, ve:int) -> ints =
  let s1 = der_expect_tlv(s, vo, ve, 48) in
  let e1 = x_i(s1, 16) in
  let so = x_i(s1, 22) in
  let se = x_i(s1, 23) in
  e1 != 0 ? s1 : (
    let s2 = x_si(x_si(x_si(x_si(s1, 46, 1), 47, 0), 70, so), 69, se) in
    iterate(x_eku_iter_step, 16, s2, 0)
  );

fn x_san_iter_step(s:ints, i:int, dummy:int) -> ints =
  let e0 = x_i(s, 16) in
  let cur = x_i(s, 71) in
  let lim = x_i(s, 68) in
  (e0 != 0 || cur >= lim) ? s : (
    let s1 = der_parse_tlv(s, cur, lim) in
    let e1 = x_i(s1, 16) in
    let tag = x_i(s1, 20) in
    let ln1 = x_i(s1, 21) in
    let vo1 = x_i(s1, 22) in
    let nx1 = x_i(s1, 24) in
    let ho = x_i(s1, 54) in
    let hl = x_i(s1, 55) in
    let prev = x_i(s1, 49) in
    e1 != 0 ? s1 : (
      let m = tag == 130 ? x_dns_match(s1, vo1, ln1, ho, hl) : 0 in
      x_si(x_si(s1, 49, prev | m), 71, nx1)
    )
  );

fn x_parse_san_val(s:ints, vo:int, ve:int) -> ints =
  let s1 = der_expect_tlv(s, vo, ve, 48) in
  let e1 = x_i(s1, 16) in
  let so = x_i(s1, 22) in
  let se = x_i(s1, 23) in
  e1 != 0 ? s1 : (
    let s2 = x_si(x_si(x_si(x_si(s1, 48, 1), 49, 0), 71, so), 68, se) in
    iterate(x_san_iter_step, 16, s2, 0)
  );

fn x_dispatch_ext(s:ints) -> ints =
  let oid_o = x_i(s, 90) in
  let oid_n = x_i(s, 91) in
  let ext_next = x_i(s, 93) in
  let val_o = x_i(s, 94) in
  let val_e = x_i(s, 95) in
  let ibc = x_is_oid_bc(s, oid_o, oid_n) in
  let iku = x_is_oid_ku(s, oid_o, oid_n) in
  let ieku = x_is_oid_eku(s, oid_o, oid_n) in
  let isan = x_is_oid_san(s, oid_o, oid_n) in
  let s1 = ibc == 1 ? x_parse_bc_val(s, val_o, val_e) : (
           iku == 1 ? x_parse_ku_val(s, val_o, val_e) : (
           ieku == 1 ? x_parse_eku_val(s, val_o, val_e) : (
           isan == 1 ? x_parse_san_val(s, val_o, val_e) : s))) in
  let e1 = x_i(s1, 16) in
  e1 != 0 ? s1 : x_si(s1, 24, ext_next);

fn x_parse_ext_after_oid(s:ints) -> ints =
  let nx0 = x_i(s, 24) in
  let ext_e = x_i(s, 92) in
  let s1 = der_parse_tlv(s, nx0, ext_e) in
  let e1 = x_i(s1, 16) in
  let t1 = x_i(s1, 20) in
  let ln1 = x_i(s1, 21) in
  let vo1 = x_i(s1, 22) in
  let ve1 = x_i(s1, 23) in
  let nx1 = x_i(s1, 24) in
  e1 != 0 ? s1 : (
    t1 == 4 ? (
      x_dispatch_ext(x_si(x_si(s1, 94, vo1), 95, ve1))
    ) : (
      t1 == 1 ? (
        let bv = x_u(s1, vo1) in
        (ln1 != 1 || (bv != 0 && bv != 255)) ? x_err(s1, 10) : (
          let s2 = der_expect_tlv(s1, nx1, ext_e, 4) in
          let e2 = x_i(s2, 16) in
          let vo2 = x_i(s2, 22) in
          let ve2 = x_i(s2, 23) in
          e2 != 0 ? s2 : x_dispatch_ext(x_si(x_si(s2, 94, vo2), 95, ve2))
        )
      ) : x_err(s1, 4)
    )
  );

fn x_parse_one_ext(s:ints, off:int, end:int) -> ints =
  let s1 = der_expect_tlv(s, off, end, 48) in
  let e1 = x_i(s1, 16) in
  let ext_o = x_i(s1, 22) in
  let ext_e = x_i(s1, 23) in
  let ext_next = x_i(s1, 24) in
  e1 != 0 ? s1 : (
    let s2 = der_expect_tlv(s1, ext_o, ext_e, 6) in
    let e2 = x_i(s2, 16) in
    let oid_o = x_i(s2, 22) in
    let oid_n = x_i(s2, 21) in
    e2 != 0 ? s2 :
      x_parse_ext_after_oid(x_si(x_si(x_si(x_si(s2, 90, oid_o), 91, oid_n), 92, ext_e), 93, ext_next))
  );

fn x_ext_iter_step(s:ints, i:int, dummy:int) -> ints =
  let e0 = x_i(s, 16) in
  let cur = x_i(s, 66) in
  let lim = x_i(s, 67) in
  (e0 != 0 || cur >= lim) ? s : (
    let s1 = x_parse_one_ext(s, cur, lim) in
    let e1 = x_i(s1, 16) in
    let nx1 = x_i(s1, 24) in
    e1 != 0 ? s1 : x_si(s1, 66, nx1)
  );

// --- Full X.509 v3 Certificate Parser ---

fn x_reset_cert_fields(s:ints) -> ints =
  x_si(x_si(x_si(x_si(x_si(x_si(x_si(x_si(x_si(x_si(
    x_si(x_si(s, 16, 0), 49, 0),
    30, -1), 40, 0), 41, 0), 42, 0), 43, 0),
    44, 0), 45, 0), 46, 0), 47, 0), 48, 0);

fn x_parse_tbs_extensions(s:ints, off:int, tbs_end:int) -> ints =
  off >= tbs_end ? s : (
    let s1 = der_expect_tlv(s, off, tbs_end, 163) in
    let e1 = x_i(s1, 16) in
    let vo1 = x_i(s1, 22) in
    let ve1 = x_i(s1, 23) in
    e1 != 0 ? s1 : (
      let s2 = der_expect_tlv(s1, vo1, ve1, 48) in
      let e2 = x_i(s2, 16) in
      let vo2 = x_i(s2, 22) in
      let ve2 = x_i(s2, 23) in
      e2 != 0 ? s2 : (
        let s3 = x_si(x_si(s2, 66, vo2), 67, ve2) in
        iterate(x_ext_iter_step, 16, s3, 0)
      )
    )
  );

fn x_parse_tbs_subj_spki(s:ints, off:int, tbs_end:int) -> ints =
  let s1 = der_expect_tlv(s, off, tbs_end, 48) in
  let e1 = x_i(s1, 16) in
  let l1 = x_i(s1, 21) in
  let vo1 = x_i(s1, 22) in
  let nx1 = x_i(s1, 24) in
  e1 != 0 ? s1 : (
    let s2 = x_si(x_si(s1, 34, vo1), 35, l1) in
    let s3 = der_expect_tlv(s2, nx1, tbs_end, 48) in
    let e3 = x_i(s3, 16) in
    let nx3 = x_i(s3, 24) in
    e3 != 0 ? s3 : x_parse_tbs_extensions(s3, nx3, tbs_end)
  );

fn x_parse_tbs_after_iss(s:ints, val_off:int, tbs_end:int) -> ints =
  let s1 = der_expect_tlv(s, val_off, tbs_end, 48) in
  let e1 = x_i(s1, 16) in
  let vo1 = x_i(s1, 22) in
  let v_end = x_i(s1, 23) in
  let v_next = x_i(s1, 24) in
  e1 != 0 ? s1 : (
    let s2 = der_parse_time(s1, vo1, v_end) in
    let e2 = x_i(s2, 16) in
    let nb_next = x_i(s2, 24) in
    let nb_y = x_i(s2, 64) in
    let nb_h = x_i(s2, 65) in
    e2 != 0 ? s2 : (
      let s3 = x_si(x_si(s2, 36, nb_y), 37, nb_h) in
      let s4 = der_parse_time(s3, nb_next, v_end) in
      let e4 = x_i(s4, 16) in
      let na_y = x_i(s4, 64) in
      let na_h = x_i(s4, 65) in
      e4 != 0 ? s4 : (
        let s5 = x_si(x_si(s4, 38, na_y), 39, na_h) in
        x_parse_tbs_subj_spki(s5, v_next, tbs_end)
      )
    )
  );

fn x_parse_outer_sig(s:ints, sigalg_off:int, end:int) -> ints =
  let e0 = x_i(s, 16) in
  e0 != 0 ? s : (
    let s1 = der_expect_tlv(s, sigalg_off, end, 48) in
    let e1 = x_i(s1, 16) in
    let nx1 = x_i(s1, 24) in
    e1 != 0 ? s1 : (
      let s2 = der_expect_tlv(s1, nx1, end, 3) in
      let e2 = x_i(s2, 16) in
      let ve2 = x_i(s2, 23) in
      e2 != 0 ? s2 : (ve2 != end ? x_err(s2, 5) : s2)
    )
  );

fn x_parse_tbs_rest(s:ints, ver_next:int, tbs_end:int, sigalg_off:int, end:int) -> ints =
  let s1 = der_expect_tlv(s, ver_next, tbs_end, 2) in
  let e1 = x_i(s1, 16) in
  let nx1 = x_i(s1, 24) in
  e1 != 0 ? s1 : (
    let s2 = der_expect_tlv(s1, nx1, tbs_end, 48) in
    let e2 = x_i(s2, 16) in
    let nx2 = x_i(s2, 24) in
    e2 != 0 ? s2 : (
      let s3 = der_expect_tlv(s2, nx2, tbs_end, 48) in
      let e3 = x_i(s3, 16) in
      let l3 = x_i(s3, 21) in
      let vo3 = x_i(s3, 22) in
      let nx3 = x_i(s3, 24) in
      e3 != 0 ? s3 : (
        let s4 = x_si(x_si(s3, 32, vo3), 33, l3) in
        let s5 = x_parse_tbs_after_iss(s4, nx3, tbs_end) in
        x_parse_outer_sig(s5, sigalg_off, end)
      )
    )
  );

fn x_parse_cert(s:ints, cert_off:int, cert_len:int) -> ints =
  let end = cert_off + cert_len in
  let s0 = x_reset_cert_fields(s) in
  let s1 = der_expect_tlv(s0, cert_off, end, 48) in
  let e1 = x_i(s1, 16) in
  let vo1 = x_i(s1, 22) in
  let ve1 = x_i(s1, 23) in
  e1 != 0 ? s1 : (
    ve1 != end ? x_err(s1, 5) : (
      let s2 = der_expect_tlv(s1, vo1, end, 48) in
      let e2 = x_i(s2, 16) in
      let vo2 = x_i(s2, 22) in
      let tbs_end = x_i(s2, 23) in
      let sigalg_off = x_i(s2, 24) in
      e2 != 0 ? s2 : (
        let s3 = der_expect_tlv(s2, vo2, tbs_end, 160) in
        let e3 = x_i(s3, 16) in
        let vo3 = x_i(s3, 22) in
        let ve3 = x_i(s3, 23) in
        let ver_next = x_i(s3, 24) in
        e3 != 0 ? x_err(s3, 6) : (
          let s4 = der_expect_tlv(s3, vo3, ve3, 2) in
          let e4 = x_i(s4, 16) in
          let l4 = x_i(s4, 21) in
          let vo4 = x_i(s4, 22) in
          let v4 = x_u(s4, vo4) in
          (e4 != 0 || l4 != 1 || v4 != 2) ? x_err(s4, 6) :
            x_parse_tbs_rest(x_si(s4, 30, 2), ver_next, tbs_end, sigalg_off, end)
        )
      )
    )
  );

fn x_check_validity(s:ints) -> ints =
  let ny = x_i(s, 52) in
  let nh = x_i(s, 53) in
  let nby = x_i(s, 36) in
  let nbh = x_i(s, 37) in
  let nay = x_i(s, 38) in
  let nah = x_i(s, 39) in
  x_time_le(nby, nbh, ny, nh) == 0 ? x_err(s, 9) :
    (x_time_le(ny, nh, nay, nah) == 0 ? x_err(s, 8) : s);

fn x_verify_leaf(s:ints, cert_off:int, cert_len:int) -> ints =
  let s1 = x_parse_cert(s, cert_off, cert_len) in
  let e1 = x_i(s1, 16) in
  e1 != 0 ? s1 : (
    let s2 = x_check_validity(s1) in
    let e2 = x_i(s2, 16) in
    let hku = x_i(s2, 44) in
    let kub = x_i(s2, 45) in
    let heku = x_i(s2, 46) in
    let esrv = x_i(s2, 47) in
    let hsan = x_i(s2, 48) in
    let smat = x_i(s2, 49) in
    e2 != 0 ? s2 : (
      (hku == 1 && (kub & 128) == 0) ? x_err(s2, 13) : (
        (heku == 1 && esrv == 0) ? x_err(s2, 14) : (
          (hsan == 0 || smat == 0) ? x_err(s2, 15) : s2
        )
      )
    )
  );

fn x_verify_ca(s:ints, cert_off:int, cert_len:int, max_inter_below:int) -> ints =
  let s1 = x_parse_cert(s, cert_off, cert_len) in
  let e1 = x_i(s1, 16) in
  e1 != 0 ? s1 : (
    let s2 = x_check_validity(s1) in
    let e2 = x_i(s2, 16) in
    let hbc = x_i(s2, 40) in
    let bca = x_i(s2, 41) in
    let hpl = x_i(s2, 42) in
    let plv = x_i(s2, 43) in
    let hku = x_i(s2, 44) in
    let kub = x_i(s2, 45) in
    e2 != 0 ? s2 : (
      (hbc == 0 || bca == 0) ? x_err(s2, 11) : (
        (hku == 1 && (kub & 4) == 0) ? x_err(s2, 13) : (
          (hpl == 1 && max_inter_below > plv) ? x_err(s2, 12) : s2
        )
      )
    )
  );

fn x_verify_3chain_root(s:ints, root_len:int, inter_iss_o:int, inter_iss_n:int) -> ints =
  let s3 = x_verify_ca(s, 3072, root_len, 1) in
  let e3 = x_i(s3, 16) in
  let root_sub_o = x_i(s3, 34) in
  let root_sub_n = x_i(s3, 35) in
  e3 != 0 ? s3 : (
    let eq = x_eq_n(s3, inter_iss_o, root_sub_o, inter_iss_n) in
    (inter_iss_n != root_sub_n || eq == 0) ?
      x_err(s3, 16) : x_si(s3, 75, 1)
  );

fn x_verify_3chain_inter(s:ints, inter_len:int, root_len:int, leaf_iss_o:int, leaf_iss_n:int) -> ints =
  let s2 = x_verify_ca(s, 2048, inter_len, 0) in
  let e2 = x_i(s2, 16) in
  let inter_sub_o = x_i(s2, 34) in
  let inter_sub_n = x_i(s2, 35) in
  let inter_iss_o = x_i(s2, 32) in
  let inter_iss_n = x_i(s2, 33) in
  e2 != 0 ? s2 : (
    let eq = x_eq_n(s2, leaf_iss_o, inter_sub_o, leaf_iss_n) in
    (leaf_iss_n != inter_sub_n || eq == 0) ?
      x_err(s2, 16) : x_verify_3chain_root(s2, root_len, inter_iss_o, inter_iss_n)
  );

fn x_verify_3chain(s:ints, leaf_len:int, inter_len:int, root_len:int, max_depth:int) -> ints =
  3 > max_depth ? x_err(s, 17) : (
    let s1 = x_verify_leaf(s, 1024, leaf_len) in
    let e1 = x_i(s1, 16) in
    let lo = x_i(s1, 32) in
    let ln = x_i(s1, 33) in
    e1 != 0 ? s1 :
      x_verify_3chain_inter(s1, inter_len, root_len, lo, ln)
  );

// --- Deterministic DER Certificate Builder (for self-tests) ---

fn x_write_str_api(s:ints, o:int) -> ints =
  let s1 = x_w8(s, o, 97, 112, 105, 46, 101, 120, 97, 109) in
  x_w4(x_w2(x_w(s1, o + 14, 109), o + 12, 99, 111), o + 8, 112, 108, 101, 46);

fn x_write_str_utc_2025(s:ints, o:int) -> ints =
  let s1 = x_w8(s, o, 50, 53, 48, 49, 48, 49, 48, 48) in
  x_w4(x_w(s1, o + 12, 90), o + 8, 48, 48, 48, 48);

fn x_write_str_utc_2028(s:ints, o:int) -> ints =
  let s1 = x_w8(s, o, 50, 56, 48, 49, 48, 49, 48, 48) in
  x_w4(x_w(s1, o + 12, 90), o + 8, 48, 48, 48, 48);

fn x_write_str_utc_2026_mid(s:ints, o:int) -> ints =
  let s1 = x_w8(s, o, 50, 54, 49, 50, 50, 53, 49, 50) in
  x_w4(x_w(s1, o + 12, 90), o + 8, 48, 48, 48, 48);

fn x_write_str_gen_2050(s:ints, o:int) -> ints =
  let s1 = x_w8(s, o, 50, 48, 53, 48, 48, 49, 48, 49) in
  x_w4(x_w2(x_w(s1, o + 14, 90), o + 12, 48, 48), o + 8, 48, 48, 48, 48);

fn x_write_str_sub(s:ints, o:int) -> ints =
  let s1 = x_w8(s, o, 97, 46, 98, 46, 101, 120, 97, 109) in
  x_w4(x_w2(x_w(s1, o + 14, 109), o + 12, 99, 111), o + 8, 112, 108, 101, 46);

fn x_write_str_wild(s:ints, o:int) -> ints =
  let s1 = x_w8(s, o, 42, 46, 101, 120, 97, 109, 112, 108) in
  x_w4(x_w(s1, o + 12, 109), o + 8, 101, 46, 99, 111);

fn x_write_str_apex(s:ints, o:int) -> ints =
  let s1 = x_w8(s, o, 101, 120, 97, 109, 112, 108, 101, 46) in
  x_w2(x_w(s1, o + 10, 109), o + 8, 99, 111);

fn x_write_str_api_upper(s:ints, o:int) -> ints =
  let s1 = x_w8(s, o, 65, 80, 73, 46, 69, 88, 65, 77) in
  x_w4(x_w2(x_w(s1, o + 14, 77), o + 12, 67, 79), o + 8, 80, 76, 69, 46);

fn x_emit_bc(s:ints, p0:int, bc_mode:int) -> ints =
  bc_mode == 0 ? (
    let t = x_w8(s, p0, 48, 12, 6, 3, 85, 29, 19, 4) in
    x_si(x_w4(x_w2(t, p0 + 8, 5, 48), p0 + 10, 3, 1, 1, 0), 81, p0 + 14)
  ) : (
    bc_mode == 1 ? (
      let t = x_w8(s, p0, 48, 12, 6, 3, 85, 29, 19, 4) in
      x_si(x_w4(x_w2(t, p0 + 8, 5, 48), p0 + 10, 3, 1, 1, 255), 81, p0 + 14)
    ) : (
      bc_mode == 2 ? (
        let t = x_w8(s, p0, 48, 15, 6, 3, 85, 29, 19, 4) in
        let t2 = x_w4(x_w4(t, p0 + 8, 8, 48, 6, 1), p0 + 12, 1, 255, 2, 1) in
        x_si(x_w(t2, p0 + 16, 0), 81, p0 + 17)
      ) : (
        bc_mode == 3 ? (
          let t = x_w8(s, p0, 48, 15, 6, 3, 85, 29, 19, 4) in
          let t2 = x_w4(x_w4(t, p0 + 8, 8, 48, 6, 1), p0 + 12, 1, 255, 2, 1) in
          x_si(x_w(t2, p0 + 16, 1), 81, p0 + 17)
        ) : (
          let t = x_w8(s, p0, 48, 12, 6, 3, 85, 29, 19, 4) in
          x_si(x_w4(x_w2(t, p0 + 8, 5, 48), p0 + 10, 3, 1, 1, 1), 81, p0 + 14)
        )
      )
    )
  );

fn x_emit_eku(s:ints, p2:int, eku_mode:int) -> ints =
  eku_mode == 0 ? x_si(s, 81, p2) : (
    let last = eku_mode == 1 ? 1 : 2 in
    let t = x_w8(s, p2, 48, 19, 6, 3, 85, 29, 37, 4) in
    let t2 = x_w4(x_w4(t, p2 + 8, 12, 48, 10, 6), p2 + 12, 8, 43, 6, 1) in
    let t3 = x_w4(x_w(t2, p2 + 20, last), p2 + 16, 5, 5, 7, 3) in
    x_si(t3, 81, p2 + 21)
  );

fn x_emit_san(s:ints, p3:int, san_mode:int) -> ints =
  san_mode == 0 ? x_si(s, 81, p3) : (
    san_mode == 1 ? (
      let t = x_w8(s, p3, 48, 26, 6, 3, 85, 29, 17, 4) in
      let t2 = x_w4(t, p3 + 8, 19, 48, 17, 130) in
      let t3 = x_write_str_api(x_w(t2, p3 + 12, 15), p3 + 13) in
      x_si(t3, 81, p3 + 28)
    ) : (
      let t = x_w8(s, p3, 48, 24, 6, 3, 85, 29, 17, 4) in
      let t2 = x_w4(t, p3 + 8, 17, 48, 15, 130) in
      let t3 = x_w8(x_w(t2, p3 + 12, 13), p3 + 13, 42, 46, 101, 120, 97, 109, 112, 108) in
      let t4 = x_w4(x_w(t3, p3 + 25, 109), p3 + 21, 101, 46, 99, 111) in
      x_si(t4, 81, p3 + 26)
    )
  );

fn x_pack_cert(s:ints, base:int, tbs_body_len:int) -> ints =
  let total_inner = tbs_body_len + 9 in
  let s1 = x_copy(s, base + 8, 4352, total_inner) in
  let tbs_hdr_len = tbs_body_len < 128 ? 2 : 3 in
  let tbs_total = tbs_hdr_len + tbs_body_len in
  let cert_body = tbs_total + 9 in
  let cert_hdr_len = cert_body < 128 ? 2 : 3 in
  let s2 = cert_hdr_len == 2 ? x_w2(s1, base, 48, cert_body)
                             : x_w2(x_w(s1, base + 2, cert_body), base, 48, 129) in
  let s3 = tbs_hdr_len == 2 ? x_w2(s2, base + cert_hdr_len, 48, tbs_body_len)
                            : x_w2(x_w(s2, base + cert_hdr_len + 2, tbs_body_len), base + cert_hdr_len, 48, 129) in
  let s4 = x_copy(s3, 4352, base + cert_hdr_len + tbs_hdr_len, total_inner) in
  x_si(s4, 80, cert_hdr_len + cert_body);

fn x_build_cert(s:ints, base:int, iss_b:int, sub_b:int, bc_mode:int, ku_b:int, eku_mode:int, san_mode:int) -> ints =
  let s1 = x_w4(x_w(s, base + 12, 2), base + 8, 160, 3, 2, 1) in
  let s2 = x_w2(x_w(s1, base + 15, 1), base + 13, 2, 1) in
  let s3 = x_w4(x_w(s2, base + 20, 1), base + 16, 48, 3, 6, 1) in
  let s4 = x_w4(x_w(s3, base + 25, iss_b), base + 21, 48, 3, 12, 1) in
  let s5 = x_w2(s4, base + 26, 48, 30) in
  let s6 = x_write_str_utc_2025(x_w2(s5, base + 28, 23, 13), base + 30) in
  let s7 = x_write_str_utc_2028(x_w2(s6, base + 43, 23, 13), base + 45) in
  let s8 = x_w4(x_w(s7, base + 62, sub_b), base + 58, 48, 3, 12, 1) in
  let s9 = x_w4(x_w(s8, base + 67, 0), base + 63, 48, 3, 3, 1) in
  let s10 = x_emit_bc(s9, base + 72, bc_mode) in
  let p1 = x_i(s10, 81) in
  let s11 = x_w4(x_w(x_w8(s10, p1, 48, 11, 6, 3, 85, 29, 15, 4), p1 + 8, 4), p1 + 9, 3, 2, 0, ku_b) in
  let s12 = x_emit_eku(s11, p1 + 13, eku_mode) in
  let s13 = x_emit_san(s12, x_i(s12, 81), san_mode) in
  let ext_body_len = x_i(s13, 81) - (base + 72) in
  let tail_p = x_i(s13, 81) in
  let s14 = x_w4(s13, base + 68, 163, ext_body_len + 2, 48, ext_body_len) in
  let s15 = x_w4(x_w4(x_w(s14, tail_p + 8, 85), tail_p, 48, 3, 6, 1), tail_p + 4, 1, 3, 2, 0) in
  x_pack_cert(s15, base, 64 + ext_body_len);

// --- Test Group 1: Strict DER/TLV Parser (checks 1..6) ---

