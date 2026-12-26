// Standalone Pure-GS Zero-Libc SPDX 2.2/2.3 Tag-Value SBOM Header Validator
//
// Validates document creation section (LF/CRLF lines, printable ASCII 0x20..0x7E,
// '#' comment lines allowed):
//   - SPDXVersion: SPDX-2.2 | SPDX-2.3 (required, singleton)
//   - DataLicense: CC0-1.0             (required, singleton)
//   - SPDXID: SPDXRef-DOCUMENT         (required, singleton)
//   - DocumentName: <non-empty>        (required, singleton)
//   - DocumentNamespace: https://... | http://... (required, singleton, non-empty host)
//   - Creator: (Person|Organization|Tool): <non-empty> (required, >=1 allowed)
//   - Created: YYYY-MM-DDTHH:MM:SSZ    (required, singleton, RFC 3339 UTC bounds)
//
// Region ABI: --geo 8192,0,0,0,0,0,0,0 --region-result
// Strict linear single-use s:ints (no recursion, no nested iterate, no bit-31 shifts).
//
// Layout:
//   s[0..511]    : input byte buffer
//   s[1000..1015]: parser scalar state (s[1014]=ok 0/1, s[1015]=buf_len)
//   s[7936..7943]: summary (all_ok, passed, total, failed, first_fail, ver, det, magic)
//   magic = 0x53504458 = 1397769304 ("SPDX")

fn is_ascii(c:int) -> int = ((c >= 32 && c <= 126) || c == 9 || c == 10 || c == 13) ? 1 : 0;
fn is_dig(c:int) -> int = (c >= 48 && c <= 57) ? 1 : 0;
fn d2(s:ints, p:int) -> int = ((ints_get(s, p, 0) - 48) * 10) + (ints_get(s, p + 1, 0) - 48);

fn eq4(s:ints, p:int, a:int, b:int, c:int, d:int) -> int =
  (ints_get(s, p, 0) == a && ints_get(s, p + 1, 0) == b &&
   ints_get(s, p + 2, 0) == c && ints_get(s, p + 3, 0) == d) ? 1 : 0;

// Key matchers on s[ks .. ks+kl-1]
fn k_ver(s:ints, ks:int, kl:int) -> int =
  (kl == 11 && eq4(s, ks, 83, 80, 68, 88) == 1 && eq4(s, ks + 4, 86, 101, 114, 115) == 1 &&
   ints_get(s, ks + 8, 0) == 105 && ints_get(s, ks + 9, 0) == 111 && ints_get(s, ks + 10, 0) == 110) ? 1 : 0;

fn k_lic(s:ints, ks:int, kl:int) -> int =
  (kl == 11 && eq4(s, ks, 68, 97, 116, 97) == 1 && eq4(s, ks + 4, 76, 105, 99, 101) == 1 &&
   ints_get(s, ks + 8, 0) == 110 && ints_get(s, ks + 9, 0) == 115 && ints_get(s, ks + 10, 0) == 101) ? 1 : 0;

fn k_id(s:ints, ks:int, kl:int) -> int =
  (kl == 6 && eq4(s, ks, 83, 80, 68, 88) == 1 &&
   ints_get(s, ks + 4, 0) == 73 && ints_get(s, ks + 5, 0) == 68) ? 1 : 0;

fn k_name(s:ints, ks:int, kl:int) -> int =
  (kl == 12 && eq4(s, ks, 68, 111, 99, 117) == 1 && eq4(s, ks + 4, 109, 101, 110, 116) == 1 &&
   eq4(s, ks + 8, 78, 97, 109, 101) == 1) ? 1 : 0;

fn k_ns(s:ints, ks:int, kl:int) -> int =
  (kl == 17 && eq4(s, ks, 68, 111, 99, 117) == 1 && eq4(s, ks + 4, 109, 101, 110, 116) == 1 &&
   eq4(s, ks + 8, 78, 97, 109, 101) == 1 && eq4(s, ks + 12, 115, 112, 97, 99) == 1 &&
   ints_get(s, ks + 16, 0) == 101) ? 1 : 0;

fn k_creator(s:ints, ks:int, kl:int) -> int =
  (kl == 7 && eq4(s, ks, 67, 114, 101, 97) == 1 &&
   ints_get(s, ks + 4, 0) == 116 && ints_get(s, ks + 5, 0) == 111 && ints_get(s, ks + 6, 0) == 114) ? 1 : 0;

fn k_created(s:ints, ks:int, kl:int) -> int =
  (kl == 7 && eq4(s, ks, 67, 114, 101, 97) == 1 &&
   ints_get(s, ks + 4, 0) == 116 && ints_get(s, ks + 5, 0) == 101 && ints_get(s, ks + 6, 0) == 100) ? 1 : 0;

// Value matchers on s[vs .. vs+vl-1]
fn v_ver(s:ints, vs:int, vl:int) -> int =
  (vl == 8 && eq4(s, vs, 83, 80, 68, 88) == 1 &&
   ints_get(s, vs + 4, 0) == 45 && ints_get(s, vs + 5, 0) == 50 && ints_get(s, vs + 6, 0) == 46 &&
   (ints_get(s, vs + 7, 0) == 50 || ints_get(s, vs + 7, 0) == 51)) ? 1 : 0;

fn v_lic(s:ints, vs:int, vl:int) -> int =
  (vl == 7 && eq4(s, vs, 67, 67, 48, 45) == 1 &&
   ints_get(s, vs + 4, 0) == 49 && ints_get(s, vs + 5, 0) == 46 && ints_get(s, vs + 6, 0) == 48) ? 1 : 0;

fn v_id(s:ints, vs:int, vl:int) -> int =
  (vl == 16 && eq4(s, vs, 83, 80, 68, 88) == 1 && eq4(s, vs + 4, 82, 101, 102, 45) == 1 &&
   eq4(s, vs + 8, 68, 79, 67, 85) == 1 && eq4(s, vs + 12, 77, 69, 78, 84) == 1) ? 1 : 0;

fn v_ns(s:ints, vs:int, vl:int) -> int =
  ((vl > 8 && eq4(s, vs, 104, 116, 116, 112) == 1 && eq4(s, vs + 4, 115, 58, 47, 47) == 1 && ints_get(s, vs + 8, 0) != 32) ||
   (vl > 7 && eq4(s, vs, 104, 116, 116, 112) == 1 && ints_get(s, vs + 4, 0) == 58 && ints_get(s, vs + 5, 0) == 47 && ints_get(s, vs + 6, 0) == 47 && ints_get(s, vs + 7, 0) != 32)) ? 1 : 0;

fn v_creator(s:ints, vs:int, vl:int) -> int =
  ((vl > 8 && eq4(s, vs, 80, 101, 114, 115) == 1 && eq4(s, vs + 4, 111, 110, 58, 32) == 1 && ints_get(s, vs + 8, 0) != 32) ||
   (vl > 6 && eq4(s, vs, 84, 111, 111, 108) == 1 && ints_get(s, vs + 4, 0) == 58 && ints_get(s, vs + 5, 0) == 32 && ints_get(s, vs + 6, 0) != 32) ||
   (vl > 14 && eq4(s, vs, 79, 114, 103, 97) == 1 && eq4(s, vs + 4, 110, 105, 122, 97) == 1 &&
    eq4(s, vs + 8, 116, 105, 111, 110) == 1 && ints_get(s, vs + 12, 0) == 58 && ints_get(s, vs + 13, 0) == 32 && ints_get(s, vs + 14, 0) != 32)) ? 1 : 0;

// Exact 20-byte RFC 3339 UTC timestamp: YYYY-MM-DDTHH:MM:SSZ
fn v_created(s:ints, vs:int, vl:int) -> int =
  (vl == 20 &&
   is_dig(ints_get(s, vs, 0)) == 1 && is_dig(ints_get(s, vs + 1, 0)) == 1 &&
   is_dig(ints_get(s, vs + 2, 0)) == 1 && is_dig(ints_get(s, vs + 3, 0)) == 1 &&
   ints_get(s, vs + 4, 0) == 45 &&
   is_dig(ints_get(s, vs + 5, 0)) == 1 && is_dig(ints_get(s, vs + 6, 0)) == 1 &&
   ints_get(s, vs + 7, 0) == 45 &&
   is_dig(ints_get(s, vs + 8, 0)) == 1 && is_dig(ints_get(s, vs + 9, 0)) == 1 &&
   ints_get(s, vs + 10, 0) == 84 &&
   is_dig(ints_get(s, vs + 11, 0)) == 1 && is_dig(ints_get(s, vs + 12, 0)) == 1 &&
   ints_get(s, vs + 13, 0) == 58 &&
   is_dig(ints_get(s, vs + 14, 0)) == 1 && is_dig(ints_get(s, vs + 15, 0)) == 1 &&
   ints_get(s, vs + 16, 0) == 58 &&
   is_dig(ints_get(s, vs + 17, 0)) == 1 && is_dig(ints_get(s, vs + 18, 0)) == 1 &&
   ints_get(s, vs + 19, 0) == 90 &&
   d2(s, vs + 5) >= 1 && d2(s, vs + 5) <= 12 &&
   d2(s, vs + 8) >= 1 && d2(s, vs + 8) <= 31 &&
   d2(s, vs + 11) <= 23 && d2(s, vs + 14) <= 59 && d2(s, vs + 17) <= 59) ? 1 : 0;

// State slots:
//  1000: err (0=OK, 1=error)
//  1001: line_start
//  1002: colon_pos (-1 if none on current line)
//  1003: saw_cr (0/1)
//  1004: has_ver
//  1005: has_lic
//  1006: has_id
//  1007: has_name
//  1008: has_ns
//  1009: has_creator
//  1010: has_created

fn step_spdx(s:ints, i:int) -> ints =
  let n = ints_get(s, 1015, 0) in
  let err = ints_get(s, 1000, 0) in
  let ls = ints_get(s, 1001, 0) in
  let cp = ints_get(s, 1002, 0) in
  let cr = ints_get(s, 1003, 0) in
  let hv = ints_get(s, 1004, 0) in
  let hl = ints_get(s, 1005, 0) in
  let hi = ints_get(s, 1006, 0) in
  let hn = ints_get(s, 1007, 0) in
  let hns = ints_get(s, 1008, 0) in
  let hcr = ints_get(s, 1009, 0) in
  let hcd = ints_get(s, 1010, 0) in

  let is_eof = i == n ? 1 : 0 in
  let c = is_eof == 1 ? 10 : ints_get(s, i, 0) in
  let active = (i <= n && err == 0) ? 1 : 0 in

  let bad_ascii = (active == 1 && is_eof == 0 && is_ascii(c) == 0) ? 1 : 0 in
  let bad_cr = (active == 1 && cr == 1 && c != 10) ? 1 : 0 in
  let is_eol = (active == 1 && c == 10) ? 1 : 0 in
  let le = cr == 1 ? (i - 1) : i in
  let ll = le - ls in
  let is_empty = (is_eol == 1 && ll <= 0) ? 1 : 0 in
  let is_cmt = (is_eol == 1 && ll > 0 && ints_get(s, ls, 0) == 35) ? 1 : 0 in
  let chk_kv = (is_eol == 1 && ll > 0 && is_cmt == 0) ? 1 : 0 in

  let kv_sep_ok = (chk_kv == 1 && cp > ls && (cp + 1) < le && ints_get(s, cp + 1, 0) == 32) ? 1 : 0 in
  let kl = cp - ls in
  let vs = cp + 2 in
  let vl = le - vs in

  let mv = kv_sep_ok == 1 ? k_ver(s, ls, kl) : 0 in
  let ml = kv_sep_ok == 1 ? k_lic(s, ls, kl) : 0 in
  let mi = kv_sep_ok == 1 ? k_id(s, ls, kl) : 0 in
  let mn = kv_sep_ok == 1 ? k_name(s, ls, kl) : 0 in
  let mns = kv_sep_ok == 1 ? k_ns(s, ls, kl) : 0 in
  let mcr = kv_sep_ok == 1 ? k_creator(s, ls, kl) : 0 in
  let mcd = kv_sep_ok == 1 ? k_created(s, ls, kl) : 0 in

  let line_bad =
    chk_kv == 0 ? 0 :
    kv_sep_ok == 0 ? 1 :
    mv == 1 ? ((hv == 1 || v_ver(s, vs, vl) == 0) ? 1 : 0) :
    ml == 1 ? ((hl == 1 || v_lic(s, vs, vl) == 0) ? 1 : 0) :
    mi == 1 ? ((hi == 1 || v_id(s, vs, vl) == 0) ? 1 : 0) :
    mn == 1 ? ((hn == 1 || vl <= 0 || ints_get(s, vs, 0) == 32) ? 1 : 0) :
    mns == 1 ? ((hns == 1 || v_ns(s, vs, vl) == 0) ? 1 : 0) :
    mcr == 1 ? (v_creator(s, vs, vl) == 0 ? 1 : 0) :
    mcd == 1 ? ((hcd == 1 || v_created(s, vs, vl) == 0) ? 1 : 0) : 0 in

  let nerr = (err == 1 || bad_ascii == 1 || bad_cr == 1 || line_bad == 1) ? 1 : 0 in
  let nls = is_eol == 1 ? (i + 1) : ls in
  let ncp = is_eol == 1 ? -1 : ((active == 1 && cp == -1 && c == 58) ? i : cp) in
  let ncr = (active == 1 && c == 13) ? 1 : 0 in

  let s1  = ints_set(s,  1000, nerr) in
  let s2  = ints_set(s1, 1001, nls) in
  let s3  = ints_set(s2, 1002, ncp) in
  let s4  = ints_set(s3, 1003, ncr) in
  let s5  = ints_set(s4, 1004, (hv == 1 || mv == 1) ? 1 : 0) in
  let s6  = ints_set(s5, 1005, (hl == 1 || ml == 1) ? 1 : 0) in
  let s7  = ints_set(s6, 1006, (hi == 1 || mi == 1) ? 1 : 0) in
  let s8  = ints_set(s7, 1007, (hn == 1 || mn == 1) ? 1 : 0) in
  let s9  = ints_set(s8, 1008, (hns == 1 || mns == 1) ? 1 : 0) in
  let s10 = ints_set(s9, 1009, (hcr == 1 || mcr == 1) ? 1 : 0) in
  ints_set(s10, 1010, (hcd == 1 || mcd == 1) ? 1 : 0);

fn rst_step(s:ints, i:int) -> ints = ints_set(s, 1000 + i, 0);

fn parse_spdx(s:ints, n:int) -> ints =
  let s0 = ints_set(iterate(rst_step, 16, s), 1002, -1) in
  let s1 = ints_set(s0, 1015, n) in
  let sf = iterate(step_spdx, n + 1, s1) in
  let err = ints_get(sf, 1000, 0) in
  let ok = (n > 0 && err == 0 &&
            ints_get(sf, 1004, 0) == 1 && ints_get(sf, 1005, 0) == 1 &&
            ints_get(sf, 1006, 0) == 1 && ints_get(sf, 1007, 0) == 1 &&
            ints_get(sf, 1008, 0) == 1 && ints_get(sf, 1009, 0) == 1 &&
            ints_get(sf, 1010, 0) == 1) ? 1 : 0 in
  ints_set(sf, 1014, ok);

fn clr_step(s:ints, i:int) -> ints = ints_set(s, i, 0);
fn clear_buf(s:ints) -> ints = iterate(clr_step, 320, s);

fn p1(s:ints, p:int, a:int) -> ints = ints_set(s, p, a);
fn p4(s:ints, p:int, a:int, b:int, c:int, d:int) -> ints =
  ints_set(ints_set(ints_set(ints_set(s, p, a), p + 1, b), p + 2, c), p + 3, d);
fn p8(s:ints, p:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int, h:int) -> ints =
  p4(p4(s, p, a, b, c, d), p + 4, e, f, g, h);

// "SPDXVersion: SPDX-2.3\n" (22)
fn w_ver23(s:ints, p:int) -> ints =
  p1(p1(p4(p8(p8(s, p, 83, 80, 68, 88, 86, 101, 114, 115), p + 8, 105, 111, 110, 58, 32, 83, 80, 68), p + 16, 88, 45, 50, 46), p + 20, 51), p + 21, 10);
// "DataLicense: CC0-1.0\n" (21)
fn w_lic(s:ints, p:int) -> ints =
  p1(p4(p8(p8(s, p, 68, 97, 116, 97, 76, 105, 99, 101), p + 8, 110, 115, 101, 58, 32, 67, 67, 48), p + 16, 45, 49, 46, 48), p + 20, 10);
// "SPDXID: SPDXRef-DOCUMENT\n" (25)
fn w_id(s:ints, p:int) -> ints =
  p1(p8(p8(p8(s, p, 83, 80, 68, 88, 73, 68, 58, 32), p + 8, 83, 80, 68, 88, 82, 101, 102, 45), p + 16, 68, 79, 67, 85, 77, 69, 78, 84), p + 24, 10);
// "DocumentName: app\n" (18)
fn w_name(s:ints, p:int) -> ints =
  p1(p1(p8(p8(s, p, 68, 111, 99, 117, 109, 101, 110, 116), p + 8, 78, 97, 109, 101, 58, 32, 97, 112), p + 16, 112), p + 17, 10);
// "DocumentNamespace: https://x\n" (29)
fn w_ns(s:ints, p:int) -> ints =
  p1(p4(p8(p8(p8(s, p, 68, 111, 99, 117, 109, 101, 110, 116), p + 8, 78, 97, 109, 101, 115, 112, 97, 99), p + 16, 101, 58, 32, 104, 116, 116, 112, 115), p + 24, 58, 47, 47, 120), p + 28, 10);
// "Creator: Tool: gs\n" (18)
fn w_crt(s:ints, p:int) -> ints =
  p1(p1(p8(p8(s, p, 67, 114, 101, 97, 116, 111, 114, 58), p + 8, 32, 84, 111, 111, 108, 58, 32, 103), p + 16, 115), p + 17, 10);
// "Created: 2026-12-26T05:50:00Z\n" (30)
fn w_crd(s:ints, p:int) -> ints =
  p1(p1(p4(p8(p8(p8(s, p, 67, 114, 101, 97, 116, 101, 100, 58), p + 8, 32, 50, 48, 50, 54, 45, 49, 50), p + 16, 45, 50, 54, 84, 48, 53, 58, 53), p + 24, 48, 58, 48, 48), p + 28, 90), p + 29, 10);

// Standard valid SPDX 2.3 (163 bytes):
// 0..21   : ver (22)
// 22..42  : lic (21)
// 43..67  : id (25)
// 68..85  : name (18)
// 86..114 : ns (29)
// 115..132: creator (18)
// 133..162: created (30)
fn build_std(s:ints) -> ints =
  w_crd(w_crt(w_ns(w_name(w_id(w_lic(w_ver23(clear_buf(s), 0), 22), 43), 68), 86), 115), 133);

// Creator: Person: a (19) at 115..133
fn build_person(s:ints) -> ints =
  let b = p1(p1(p1(p8(p8(w_ns(w_name(w_id(w_lic(w_ver23(clear_buf(s), 0), 22), 43), 68), 86), 115, 67, 114, 101, 97, 116, 111, 114, 58), 123, 32, 80, 101, 114, 115, 111, 110, 58), 131, 32), 132, 97), 133, 10) in
  w_crd(b, 134);

// Creator: Organization: o (25) at 115..139
fn build_org(s:ints) -> ints =
  let b = p1(p8(p8(p8(w_ns(w_name(w_id(w_lic(w_ver23(clear_buf(s), 0), 22), 43), 68), 86), 115, 67, 114, 101, 97, 116, 111, 114, 58), 123, 32, 79, 114, 103, 97, 110, 105, 122), 131, 97, 116, 105, 111, 110, 58, 32, 111), 139, 10) in
  w_crd(b, 140);

// DocumentNamespace: http://x (28) at 86..113
fn build_http(s:ints) -> ints =
  let b = p4(p8(p8(p8(w_name(w_id(w_lic(w_ver23(clear_buf(s), 0), 22), 43), 68), 86, 68, 111, 99, 117, 109, 101, 110, 116), 94, 78, 97, 109, 101, 115, 112, 97, 99), 102, 101, 58, 32, 104, 116, 116, 112, 58), 110, 47, 47, 120, 10) in
  w_crd(w_crt(b, 114), 132);

// Missing created (133 B)
fn build_no_crd(s:ints) -> ints =
  w_crt(w_ns(w_name(w_id(w_lic(w_ver23(clear_buf(s), 0), 22), 43), 68), 86), 115);

// Missing creator (145 B)
fn build_no_crt(s:ints) -> ints =
  w_crd(w_ns(w_name(w_id(w_lic(w_ver23(clear_buf(s), 0), 22), 43), 68), 86), 115);

// Missing ns (134 B)
fn build_no_ns(s:ints) -> ints =
  w_crd(w_crt(w_name(w_id(w_lic(w_ver23(clear_buf(s), 0), 22), 43), 68), 86), 104);

// Missing name (145 B)
fn build_no_name(s:ints) -> ints =
  w_crd(w_crt(w_ns(w_id(w_lic(w_ver23(clear_buf(s), 0), 22), 43), 68), 97), 115);

// Missing id (138 B)
fn build_no_id(s:ints) -> ints =
  w_crd(w_crt(w_ns(w_name(w_lic(w_ver23(clear_buf(s), 0), 22), 43), 61), 90), 108);

// Missing lic (142 B)
fn build_no_lic(s:ints) -> ints =
  w_crd(w_crt(w_ns(w_name(w_id(w_ver23(clear_buf(s), 0), 22), 47), 65), 94), 112);

// Missing ver (141 B)
fn build_no_ver(s:ints) -> ints =
  w_crd(w_crt(w_ns(w_name(w_id(w_lic(clear_buf(s), 0), 21), 46), 64), 93), 111);

// Two Creator lines (181 B)
fn build_two_crt(s:ints) -> ints =
  w_crd(w_crt(w_crt(w_ns(w_name(w_id(w_lic(w_ver23(clear_buf(s), 0), 22), 43), 68), 86), 115), 133), 151);

// Duplicate SPDXVersion (185 B)
fn build_dup_ver(s:ints) -> ints =
  w_ver23(build_std(s), 163);

// Duplicate DataLicense (184 B)
fn build_dup_lic(s:ints) -> ints =
  w_lic(build_std(s), 163);

// Duplicate SPDXID (188 B)
fn build_dup_id(s:ints) -> ints =
  w_id(build_std(s), 163);

// Duplicate DocumentName (181 B)
fn build_dup_name(s:ints) -> ints =
  w_name(build_std(s), 163);

// Duplicate DocumentNamespace (192 B)
fn build_dup_ns(s:ints) -> ints =
  w_ns(build_std(s), 163);

// Duplicate Created (193 B)
fn build_dup_crd(s:ints) -> ints =
  w_crd(build_std(s), 163);

// Comment line + empty line + std (168 B)
fn build_cmt(s:ints) -> ints =
  let b = p4(p1(clear_buf(s), 4, 10), 0, 35, 32, 99, 10) in
  w_crd(w_crt(w_ns(w_name(w_id(w_lic(w_ver23(b, 5), 27), 48), 73), 91), 120), 138);

// Extra non-header tag "PackageName: foo\n" (17) at 163..179
fn build_extra_tag(s:ints) -> ints =
  p1(p8(p8(build_std(s), 163, 80, 97, 99, 107, 97, 103, 101, 78), 171, 97, 109, 101, 58, 32, 102, 111, 111), 179, 10);

fn rec(s:ints, tid:int, want:int) -> ints =
  let got = ints_get(s, 1014, 0) in
  let ok = got == want ? 1 : 0 in
  let p = ints_get(s, 7937, 0) in
  let t = ints_get(s, 7938, 0) in
  let f = ints_get(s, 7939, 0) in
  let ff = ints_get(s, 7940, 0) in
  let s1 = ints_set(s, 7937, p + ok) in
  let s2 = ints_set(s1, 7938, t + 1) in
  let s3 = ints_set(s2, 7939, f + (1 - ok)) in
  ints_set(s3, 7940, (ok == 0 && ff == 0) ? tid : ff);

fn t01(s:ints) -> ints = rec(parse_spdx(build_std(s), 163), 1, 1);
fn t02(s:ints) -> ints = rec(parse_spdx(p1(build_std(s), 20, 50), 163), 2, 1);   // SPDX-2.2
fn t03(s:ints) -> ints = rec(parse_spdx(build_person(s), 164), 3, 1);
fn t04(s:ints) -> ints = rec(parse_spdx(build_org(s), 170), 4, 1);
fn t05(s:ints) -> ints = rec(parse_spdx(build_http(s), 162), 5, 1);
fn t06(s:ints) -> ints = rec(parse_spdx(build_two_crt(s), 181), 6, 1);
fn t07(s:ints) -> ints = rec(parse_spdx(build_cmt(s), 168), 7, 1);
fn t08(s:ints) -> ints = rec(parse_spdx(build_extra_tag(s), 180), 8, 1);
fn t09(s:ints) -> ints = rec(parse_spdx(build_std(s), 162), 9, 1);               // no trailing LF
fn t10(s:ints) -> ints = rec(parse_spdx(p1(build_std(s), 162, 13), 164), 10, 0); // trailing bare CR
fn t11(s:ints) -> ints = rec(parse_spdx(p1(p1(build_std(s), 162, 13), 163, 10), 164), 11, 1); // CRLF last line
fn t12(s:ints) -> ints = rec(parse_spdx(clear_buf(s), 0), 12, 0);
fn t13(s:ints) -> ints = rec(parse_spdx(build_no_ver(s), 141), 13, 0);
fn t14(s:ints) -> ints = rec(parse_spdx(build_no_lic(s), 142), 14, 0);
fn t15(s:ints) -> ints = rec(parse_spdx(build_no_id(s), 138), 15, 0);
fn t16(s:ints) -> ints = rec(parse_spdx(build_no_name(s), 145), 16, 0);
fn t17(s:ints) -> ints = rec(parse_spdx(build_no_ns(s), 134), 17, 0);
fn t18(s:ints) -> ints = rec(parse_spdx(build_no_crt(s), 145), 18, 0);
fn t19(s:ints) -> ints = rec(parse_spdx(build_no_crd(s), 133), 19, 0);
fn t20(s:ints) -> ints = rec(parse_spdx(build_dup_ver(s), 185), 20, 0);
fn t21(s:ints) -> ints = rec(parse_spdx(build_dup_lic(s), 184), 21, 0);
fn t22(s:ints) -> ints = rec(parse_spdx(build_dup_id(s), 188), 22, 0);
fn t23(s:ints) -> ints = rec(parse_spdx(build_dup_name(s), 181), 23, 0);
fn t24(s:ints) -> ints = rec(parse_spdx(build_dup_ns(s), 192), 24, 0);
fn t25(s:ints) -> ints = rec(parse_spdx(build_dup_crd(s), 193), 25, 0);
fn t26(s:ints) -> ints = rec(parse_spdx(p1(build_std(s), 20, 49), 163), 26, 0);   // SPDX-2.1 bad
fn t27(s:ints) -> ints = rec(parse_spdx(p1(build_std(s), 20, 52), 163), 27, 0);   // SPDX-2.4 bad
fn t28(s:ints) -> ints = rec(parse_spdx(p1(build_std(s), 35, 77), 163), 28, 0);   // bad DataLicense
fn t29(s:ints) -> ints = rec(parse_spdx(p1(build_std(s), 66, 88), 163), 29, 0);   // bad SPDXID
fn t30(s:ints) -> ints = rec(parse_spdx(p1(build_std(s), 105, 102), 163), 30, 0); // DocumentNamespace ftp://
fn t31(s:ints) -> ints = rec(parse_spdx(p1(build_std(s), 113, 32), 163), 31, 0);  // DocumentNamespace empty host
fn t32(s:ints) -> ints = rec(parse_spdx(p1(build_std(s), 124, 88), 163), 32, 0);  // bad Creator prefix
fn t33(s:ints) -> ints = rec(parse_spdx(p1(build_std(s), 130, 32), 163), 33, 0);  // empty Tool creator
fn t34(s:ints) -> ints = rec(parse_spdx(p1(build_std(s), 161, 88), 163), 34, 0);  // Created missing 'Z'
fn t35(s:ints) -> ints = rec(parse_spdx(p1(build_std(s), 152, 88), 163), 35, 0);  // Created missing 'T'
fn t36(s:ints) -> ints = rec(parse_spdx(p1(p1(build_std(s), 147, 49), 148, 51), 163), 36, 0); // month=13
fn t37(s:ints) -> ints = rec(parse_spdx(p1(p1(build_std(s), 147, 48), 148, 48), 163), 37, 0); // month=00
fn t38(s:ints) -> ints = rec(parse_spdx(p1(p1(build_std(s), 150, 51), 151, 50), 163), 38, 0); // day=32
fn t39(s:ints) -> ints = rec(parse_spdx(p1(p1(build_std(s), 153, 50), 154, 52), 163), 39, 0); // hour=24
fn t40(s:ints) -> ints = rec(parse_spdx(p1(p1(build_std(s), 156, 54), 157, 48), 163), 40, 0); // min=60
fn t41(s:ints) -> ints = rec(parse_spdx(p1(p1(build_std(s), 159, 54), 160, 48), 163), 41, 0); // sec=60
fn t42(s:ints) -> ints = rec(parse_spdx(p1(build_std(s), 163, 1), 164), 42, 0);   // control byte 0x01
fn t43(s:ints) -> ints = rec(parse_spdx(p1(build_std(s), 163, 128), 164), 43, 0); // high byte 0x80
fn t44(s:ints) -> ints = rec(parse_spdx(p1(build_std(s), 82, 32), 163), 44, 0);   // DocumentName leading space (empty val check)

fn run_a(s:ints) -> ints =
  t22(t21(t20(t19(t18(t17(t16(t15(t14(t13(t12(t11(t10(t09(t08(t07(t06(t05(t04(t03(t02(t01(s))))))))))))))))))))));

fn run_b(s:ints) -> ints =
  t44(t43(t42(t41(t40(t39(t38(t37(t36(t35(t34(t33(t32(t31(t30(t29(t28(t27(t26(t25(t24(t23(s))))))))))))))))))))));

fn main(s:ints) -> ints =
  let s0 = ints_set(ints_set(ints_set(ints_set(s, 7937, 0), 7938, 0), 7939, 0), 7940, 0) in
  let sf = run_b(run_a(s0)) in
  let passed = ints_get(sf, 7937, 0) in
  let total  = ints_get(sf, 7938, 0) in
  let failed = ints_get(sf, 7939, 0) in
  let all_ok = (failed == 0 && passed == total && total == 44) ? 1 : 0 in
  let s1 = ints_set(sf, 7936, all_ok) in
  let s2 = ints_set(s1, 7941, 1) in
  let s3 = ints_set(s2, 7942, 1) in
  ints_set(s3, 7943, 1397769304);
