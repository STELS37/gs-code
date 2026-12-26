// Helm Chart.yaml v1/v2 metadata validator in pure GS (zero-libc ELF64)
// Validates printable ASCII LF/CRLF YAML with `#` comments and spaces-only indentation:
//   - Allowed top-level keys: apiVersion, name, version, description, type, appVersion,
//     kubeVersion, home, keywords, maintainers, dependencies
//   - Rejects duplicate (err=11) or unknown (err=12) top-level keys, missing colon (err=10)
//   - Requires `apiVersion:` in {v1, v2} (err=4)
//   - Requires `name:` (err=5) matching [a-z0-9]([-a-z0-9]*[a-z0-9])? (err=6)
//   - Requires strict SemVer `version:` X.Y.Z (err=7 missing, err=8 invalid)
//   - Optional `type:` must be `application` or `library` (err=9)
//   - Rejects empty doc (err=1), tab indentation (err=2), control/DEL/bare-CR bytes (err=3)
//
// Memory map (16384 ints):
//   0..511      : input document byte buffer
//   1000        : doc_len
//   1010..1016  : per-line scanner (indent, key_start, colon_pos, val_start, last_ns, line_state, prev_cr)
//   1020..1024  : parser state (seen_mask, api_ok, name_ok, ver_ok, err)
//   4096..4139  : per-test pass flags (tid 0..43)
//   4200..4243  : per-test actual error codes (0=valid, 1..12=reject code)
//   16000..16006: summary (all_ok, passed, 44, first_fail, group_a_passed, group_b_ok, 0x484c4d)

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn is_digit(b:int) -> int = (b >= 48 && b <= 57) ? 1 : 0;
fn is_alnum_lo(b:int) -> int =
  ((b >= 97 && b <= 122) || (b >= 48 && b <= 57)) ? 1 : 0;
fn is_name_mid(b:int) -> int = (is_alnum_lo(b) == 1 || b == 45) ? 1 : 0;
fn set_err(cur:int, code:int) -> int = cur != 0 ? cur : code;

fn eq3(s:ints, p:int, a:int, b:int, c:int) -> int =
  (r(s, p) == a && r(s, p + 1) == b && r(s, p + 2) == c) ? 1 : 0;
fn eq4(s:ints, p:int, a:int, b:int, c:int, d:int) -> int =
  (eq3(s, p, a, b, c) == 1 && r(s, p + 3) == d) ? 1 : 0;
fn eq5(s:ints, p:int, a:int, b:int, c:int, d:int, e:int) -> int =
  (eq4(s, p, a, b, c, d) == 1 && r(s, p + 4) == e) ? 1 : 0;
fn eq6(s:ints, p:int, a:int, b:int, c:int, d:int, e:int, f:int) -> int =
  (eq5(s, p, a, b, c, d, e) == 1 && r(s, p + 5) == f) ? 1 : 0;
fn eq7(s:ints, p:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int) -> int =
  (eq6(s, p, a, b, c, d, e, f) == 1 && r(s, p + 6) == g) ? 1 : 0;
fn eq8(s:ints, p:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int, h:int) -> int =
  (eq7(s, p, a, b, c, d, e, f, g) == 1 && r(s, p + 7) == h) ? 1 : 0;
fn eq10(s:ints, p:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int, h:int, k:int, m:int) -> int =
  (eq8(s, p, a, b, c, d, e, f, g, h) == 1 && r(s, p + 8) == k && r(s, p + 9) == m) ? 1 : 0;

// Top-level key bitmask:
//   1=apiVersion, 2=name, 4=version, 8=description, 16=type, 32=appVersion,
//   64=kubeVersion, 128=home, 256=keywords, 512=maintainers, 1024=dependencies
fn top_key_bit(s:ints, p:int, ln:int) -> int =
  (ln == 10 && eq10(s, p, 97, 112, 105, 86, 101, 114, 115, 105, 111, 110) == 1) ? 1 :
  (ln == 4 && eq4(s, p, 110, 97, 109, 101) == 1) ? 2 :
  (ln == 7 && eq7(s, p, 118, 101, 114, 115, 105, 111, 110) == 1) ? 4 :
  (ln == 11 && eq8(s, p, 100, 101, 115, 99, 114, 105, 112, 116) == 1 &&
               eq3(s, p + 8, 105, 111, 110) == 1) ? 8 :
  (ln == 4 && eq4(s, p, 116, 121, 112, 101) == 1) ? 16 :
  (ln == 10 && eq10(s, p, 97, 112, 112, 86, 101, 114, 115, 105, 111, 110) == 1) ? 32 :
  (ln == 11 && eq8(s, p, 107, 117, 98, 101, 86, 101, 114, 115) == 1 &&
               eq3(s, p + 8, 105, 111, 110) == 1) ? 64 :
  (ln == 4 && eq4(s, p, 104, 111, 109, 101) == 1) ? 128 :
  (ln == 8 && eq8(s, p, 107, 101, 121, 119, 111, 114, 100, 115) == 1) ? 256 :
  (ln == 11 && eq8(s, p, 109, 97, 105, 110, 116, 97, 105, 110) == 1 &&
               eq3(s, p + 8, 101, 114, 115) == 1) ? 512 :
  (ln == 12 && eq8(s, p, 100, 101, 112, 101, 110, 100, 101, 110) == 1 &&
               eq4(s, p + 8, 99, 105, 101, 115) == 1) ? 1024 : 0;

fn is_valid_api(s:ints, vs:int, ve:int) -> int =
  let ok0 = (vs >= 0 && ve >= vs) ? 1 : 0 in
  let bf = ok0 == 1 ? r(s, vs) : 0 in
  let bl = ok0 == 1 ? r(s, ve) : 0 in
  let q = (ok0 == 1 && ((bf == 34 && bl == 34) || (bf == 39 && bl == 39))) ? 1 : 0 in
  let s0 = q == 1 ? (vs + 1) : vs in
  let e0 = q == 1 ? (ve - 1) : ve in
  let ln = e0 - s0 + 1 in
  (ok0 == 1 && ln == 2 && r(s, s0) == 118 && (r(s, s0 + 1) == 49 || r(s, s0 + 1) == 50)) ? 1 : 0;

fn is_valid_type(s:ints, vs:int, ve:int) -> int =
  let ok0 = (vs >= 0 && ve >= vs) ? 1 : 0 in
  let bf = ok0 == 1 ? r(s, vs) : 0 in
  let bl = ok0 == 1 ? r(s, ve) : 0 in
  let q = (ok0 == 1 && ((bf == 34 && bl == 34) || (bf == 39 && bl == 39))) ? 1 : 0 in
  let s0 = q == 1 ? (vs + 1) : vs in
  let e0 = q == 1 ? (ve - 1) : ve in
  let ln = e0 - s0 + 1 in
  let is_app = (ln == 11 && eq8(s, s0, 97, 112, 112, 108, 105, 99, 97, 116) == 1 &&
                            eq3(s, s0 + 8, 105, 111, 110) == 1) ? 1 : 0 in
  let is_lib = (ln == 7 && eq7(s, s0, 108, 105, 98, 114, 97, 114, 121) == 1) ? 1 : 0 in
  (ok0 == 1 && (is_app == 1 || is_lib == 1)) ? 1 : 0;

fn chk_nm1(s:ints, p:int, e:int) -> int =
  (p > e || is_name_mid(r(s, p)) == 1) ? 1 : 0;
fn chk_nm4(s:ints, p:int, e:int) -> int =
  (chk_nm1(s, p, e) == 1 && chk_nm1(s, p + 1, e) == 1 &&
   chk_nm1(s, p + 2, e) == 1 && chk_nm1(s, p + 3, e) == 1) ? 1 : 0;

fn is_valid_name(s:ints, vs:int, ve:int) -> int =
  let ok0 = (vs >= 0 && ve >= vs) ? 1 : 0 in
  let bf = ok0 == 1 ? r(s, vs) : 0 in
  let bl = ok0 == 1 ? r(s, ve) : 0 in
  let q = (ok0 == 1 && ((bf == 34 && bl == 34) || (bf == 39 && bl == 39))) ? 1 : 0 in
  let s0 = q == 1 ? (vs + 1) : vs in
  let e0 = q == 1 ? (ve - 1) : ve in
  let ln = e0 - s0 + 1 in
  let f_ok = (ok0 == 1 && ln >= 1 && ln <= 24 && is_alnum_lo(r(s, s0)) == 1) ? 1 : 0 in
  let l_ok = (f_ok == 1 && is_alnum_lo(r(s, e0)) == 1) ? 1 : 0 in
  let m1 = l_ok == 1 ? chk_nm4(s, s0, e0) : 0 in
  let m2 = m1 == 1 ? chk_nm4(s, s0 + 4, e0) : 0 in
  let m3 = m2 == 1 ? chk_nm4(s, s0 + 8, e0) : 0 in
  let m4 = m3 == 1 ? chk_nm4(s, s0 + 12, e0) : 0 in
  let m5 = m4 == 1 ? chk_nm4(s, s0 + 16, e0) : 0 in
  m5 == 1 ? chk_nm4(s, s0 + 20, e0) : 0;

// Find dot in [p, end], else -1 (unrolled up to 16 bytes)
fn fdot1(s:ints, p:int, end:int, cur:int) -> int =
  (cur >= 0 || p > end) ? cur : (r(s, p) == 46 ? p : (0 - 1));
fn fdot4(s:ints, p:int, end:int, cur:int) -> int =
  let c1 = fdot1(s, p, end, cur) in
  let c2 = fdot1(s, p + 1, end, c1) in
  let c3 = fdot1(s, p + 2, end, c2) in
  fdot1(s, p + 3, end, c3);
fn find_dot(s:ints, p:int, end:int) -> int =
  let c1 = fdot4(s, p, end, 0 - 1) in
  let c2 = fdot4(s, p + 4, end, c1) in
  let c3 = fdot4(s, p + 8, end, c2) in
  fdot4(s, p + 12, end, c3);

// Strict non-negative SemVer numeric identifier: "0" or [1-9][0-9]*
fn d_ok(s:ints, p:int, end:int) -> int = (p > end || is_digit(r(s, p)) == 1) ? 1 : 0;
fn is_semver_num(s:ints, p:int, end:int) -> int =
  let ln = end - p + 1 in
  let lead_ok = (ln == 1 || r(s, p) != 48) ? 1 : 0 in
  (ln >= 1 && ln <= 5 && lead_ok == 1 &&
   d_ok(s, p, end) == 1 && d_ok(s, p + 1, end) == 1 &&
   d_ok(s, p + 2, end) == 1 && d_ok(s, p + 3, end) == 1 &&
   d_ok(s, p + 4, end) == 1) ? 1 : 0;

fn is_valid_semver(s:ints, vs:int, ve:int) -> int =
  let ok0 = (vs >= 0 && ve >= vs) ? 1 : 0 in
  let bf = ok0 == 1 ? r(s, vs) : 0 in
  let bl = ok0 == 1 ? r(s, ve) : 0 in
  let q = (ok0 == 1 && ((bf == 34 && bl == 34) || (bf == 39 && bl == 39))) ? 1 : 0 in
  let s0 = q == 1 ? (vs + 1) : vs in
  let e0 = q == 1 ? (ve - 1) : ve in
  let d1 = ok0 == 1 ? find_dot(s, s0, e0) : (0 - 1) in
  let d2 = d1 >= 0 ? find_dot(s, d1 + 1, e0) : (0 - 1) in
  (d1 >= 0 && d2 >= 0 &&
   is_semver_num(s, s0, d1 - 1) == 1 &&
   is_semver_num(s, d1 + 1, d2 - 1) == 1 &&
   is_semver_num(s, d2 + 1, e0) == 1) ? 1 : 0;

fn reset_line_state(s:ints) -> ints =
  let s1 = w(s, 1010, 0) in
  let s2 = w(s1, 1011, 0 - 1) in
  let s3 = w(s2, 1012, 0 - 1) in
  let s4 = w(s3, 1013, 0 - 1) in
  let s5 = w(s4, 1014, 0 - 1) in
  w(s5, 1015, 0);

fn init_parser(s:ints) -> ints =
  let s0 = reset_line_state(s) in
  let s1 = w(s0, 1016, 0) in
  let s2 = w(s1, 1020, 0) in
  let s3 = w(s2, 1021, 0) in
  let s4 = w(s3, 1022, 0) in
  let s5 = w(s4, 1023, 0) in
  w(s5, 1024, 0);

fn proc_top(s:ints, ks:int, cp:int, vs:int, le:int) -> ints =
  let kl = cp >= 0 ? (cp - ks) : 0 in
  let smask = r(s, 1020) in
  let api0 = r(s, 1021) in
  let nm0 = r(s, 1022) in
  let ver0 = r(s, 1023) in
  let err0 = r(s, 1024) in
  let err1 = cp <= ks ? set_err(err0, 10) : err0 in
  let kbit = cp > ks ? top_key_bit(s, ks, kl) : 0 in
  let err2 = (cp > ks && kbit == 0) ? set_err(err1, 12) : err1 in
  let is_dup = (kbit != 0 && ((smask / kbit) % 2) == 1) ? 1 : 0 in
  let err3 = is_dup == 1 ? set_err(err2, 11) : err2 in
  let smask1 = (kbit != 0 && is_dup == 0) ? (smask + kbit) : smask in
  let av = (kbit == 1 && is_dup == 0) ? is_valid_api(s, vs, le) : 0 in
  let nv = (kbit == 2 && is_dup == 0) ? is_valid_name(s, vs, le) : 0 in
  let vv = (kbit == 4 && is_dup == 0) ? is_valid_semver(s, vs, le) : 0 in
  let tv = (kbit == 16 && is_dup == 0) ? is_valid_type(s, vs, le) : 0 in
  let err4 = (kbit == 1 && is_dup == 0 && av == 0) ? set_err(err3, 4) : err3 in
  let err5 = (kbit == 2 && is_dup == 0 && nv == 0) ? set_err(err4, 6) : err4 in
  let err6 = (kbit == 4 && is_dup == 0 && vv == 0) ? set_err(err5, 8) : err5 in
  let err7 = (kbit == 16 && is_dup == 0 && tv == 0) ? set_err(err6, 9) : err6 in
  let api1 = (kbit == 1 && is_dup == 0 && av == 1) ? 1 : api0 in
  let nm1 = (kbit == 2 && is_dup == 0 && nv == 1) ? 1 : nm0 in
  let ver1 = (kbit == 4 && is_dup == 0 && vv == 1) ? 1 : ver0 in
  let s1 = w(s, 1020, smask1) in
  let s2 = w(s1, 1021, api1) in
  let s3 = w(s2, 1022, nm1) in
  let s4 = w(s3, 1023, ver1) in
  w(s4, 1024, err7);

fn finish_line(s:ints) -> ints =
  let lst = r(s, 1015) in
  let ind = r(s, 1010) in
  let ks = r(s, 1011) in
  let cp = r(s, 1012) in
  let vs = r(s, 1013) in
  let le = r(s, 1014) in
  let s1 = (lst == 1 && ind == 0) ? proc_top(s, ks, cp, vs, le) : s in
  reset_line_state(s1);

fn scan_byte(s:ints, i:int) -> ints =
  let ln = r(s, 1000) in
  let active = i <= ln ? 1 : 0 in
  let b = (active == 1 && i < ln) ? r(s, i) : 10 in
  let pcr = r(s, 1016) in
  let lst = r(s, 1015) in
  let ind = r(s, 1010) in
  let ks = r(s, 1011) in
  let cp = r(s, 1012) in
  let vs = r(s, 1013) in
  let le = r(s, 1014) in
  let err0 = r(s, 1024) in
  let bare_cr = (active == 1 && pcr == 1 && b != 10) ? 1 : 0 in
  let is_tab_ind = (active == 1 && i < ln && lst == 0 && b == 9) ? 1 : 0 in
  let is_ctrl = (active == 1 && i < ln && b != 10 && b != 13 && (b < 32 || b >= 127)) ? 1 : 0 in
  let err1 = bare_cr == 1 ? set_err(err0, 3) : err0 in
  let err2 = is_tab_ind == 1 ? set_err(err1, 2) : err1 in
  let err3 = is_ctrl == 1 ? set_err(err2, 3) : err2 in
  let is_eol = (active == 1 && b == 10) ? 1 : 0 in
  let is_cr = (active == 1 && i < ln && b == 13) ? 1 : 0 in
  let is_sp = (active == 1 && i < ln && b == 32) ? 1 : 0 in
  let is_hash = (active == 1 && i < ln && lst == 0 && b == 35) ? 1 : 0 in
  let is_start = (active == 1 && i < ln && lst == 0 && b > 32 && b != 35) ? 1 : 0 in
  let in_cnt = (active == 1 && i < ln && (lst == 1 || is_start == 1)) ? 1 : 0 in
  let lst1 = is_hash == 1 ? 2 : is_start == 1 ? 1 : lst in
  let ind1 = (lst == 0 && is_sp == 1) ? (ind + 1) : ind in
  let ks1 = is_start == 1 ? i : ks in
  let cp1 = (in_cnt == 1 && cp < 0 && b == 58) ? i : cp in
  let vs1 = (in_cnt == 1 && cp >= 0 && vs < 0 && i > cp && b > 32) ? i : vs in
  let le1 = (in_cnt == 1 && b > 32) ? i : le in
  let s1 = w(s, 1024, err3) in
  let s2 = w(s1, 1016, is_cr) in
  let s3 = w(s2, 1010, ind1) in
  let s4 = w(s3, 1011, ks1) in
  let s5 = w(s4, 1012, cp1) in
  let s6 = w(s5, 1013, vs1) in
  let s7 = w(s6, 1014, le1) in
  let s8 = w(s7, 1015, lst1) in
  is_eol == 1 ? finish_line(s8) : s8;

fn finalize_doc(s:ints) -> int =
  let ln = r(s, 1000) in
  let pcr = r(s, 1016) in
  let smask = r(s, 1020) in
  let api_ok = r(s, 1021) in
  let nm_ok = r(s, 1022) in
  let ver_ok = r(s, 1023) in
  let err0 = r(s, 1024) in
  let e1 = ln <= 0 ? set_err(err0, 1) : err0 in
  let e2 = pcr == 1 ? set_err(e1, 3) : e1 in
  let has_api = (smask % 2) == 1 ? 1 : 0 in
  let has_nm = ((smask / 2) % 2) == 1 ? 1 : 0 in
  let has_ver = ((smask / 4) % 2) == 1 ? 1 : 0 in
  let e3 = (e2 == 0 && (has_api == 0 || api_ok == 0)) ? 4 : e2 in
  let e4 = (e3 == 0 && has_nm == 0) ? 5 : e3 in
  let e5 = (e4 == 0 && nm_ok == 0) ? 6 : e4 in
  let e6 = (e5 == 0 && has_ver == 0) ? 7 : e5 in
  (e6 == 0 && ver_ok == 0) ? 8 : e6;

fn parse_doc(s:ints, ln:int) -> ints =
  let s1 = w(s, 1000, ln) in
  let s2 = init_parser(s1) in
  iterate(scan_byte, 512, s2);

fn rec_res(s:ints, tid:int, ln:int, want:int) -> ints =
  let s1 = parse_doc(s, ln) in
  let got = finalize_doc(s1) in
  let ok = got == want ? 1 : 0 in
  let s2 = w(s1, 4096 + tid, ok) in
  w(s2, 4200 + tid, got);

// Compact ASCII writers
fn wr_eol(s:ints, p:int, crlf:int) -> ints =
  let s1 = crlf == 1 ? w(s, p, 13) : s in
  let p2 = crlf == 1 ? (p + 1) : p in
  w(s1, p2, 10);

fn wr4(s:ints, p:int, a:int, b:int, c:int, d:int) -> ints =
  let s1 = w(s, p, a) in let s2 = w(s1, p + 1, b) in
  let s3 = w(s2, p + 2, c) in w(s3, p + 3, d);

// "apiVersion: vX\n" (15 bytes LF / 16 CRLF)
fn wr_api(s:ints, p:int, vch:int, crlf:int) -> ints =
  let s1 = wr4(s, p, 97, 112, 105, 86) in
  let s2 = wr4(s1, p + 4, 101, 114, 115, 105) in
  let s3 = wr4(s2, p + 8, 111, 110, 58, 32) in
  let s4 = w(s3, p + 12, 118) in let s5 = w(s4, p + 13, vch) in
  wr_eol(s5, p + 14, crlf);

// "name: app\n" (10 bytes LF / 11 CRLF)
fn wr_name(s:ints, p:int, crlf:int) -> ints =
  let s1 = wr4(s, p, 110, 97, 109, 101) in
  let s2 = wr4(s1, p + 4, 58, 32, 97, 112) in
  let s3 = w(s2, p + 8, 112) in
  wr_eol(s3, p + 9, crlf);

// "version: X.Y.Z\n" (15 bytes LF / 16 CRLF)
fn wr_ver(s:ints, p:int, x:int, y:int, z:int, crlf:int) -> ints =
  let s1 = wr4(s, p, 118, 101, 114, 115) in
  let s2 = wr4(s1, p + 4, 105, 111, 110, 58) in
  let s3 = wr4(s2, p + 8, 32, x, 46, y) in
  let s4 = w(s3, p + 12, 46) in let s5 = w(s4, p + 13, z) in
  wr_eol(s5, p + 14, crlf);

// Base: api(0..15) + name(15..25) + ver(25..40) = 40 bytes
fn wr_base(s:ints) -> ints =
  let s1 = wr_api(s, 0, 50, 0) in
  let s2 = wr_name(s1, 15, 0) in
  wr_ver(s2, 25, 48, 49, 48, 0);

fn wr_type_pfx(s:ints, p:int) -> ints =
  let s1 = wr4(s, p, 116, 121, 112, 101) in
  let s2 = w(s1, p + 4, 58) in w(s2, p + 5, 32);

fn t00_06(s:ints) -> ints =
  // 0: minimal v2, app, 0.1.0
  let a0 = wr_base(s) in let a1 = rec_res(a0, 0, 40, 0) in
  // 1: apiVersion: v1
  let b0 = wr_base(a1) in let b1 = w(b0, 13, 49) in
  let b2 = rec_res(b1, 1, 40, 0) in
  // 2: quoted apiVersion: "v2"
  let c0 = wr_api(b2, 0, 50, 0) in
  let c1 = wr4(c0, 12, 34, 118, 50, 34) in let c2 = w(c1, 16, 10) in
  let c3 = wr_name(c2, 17, 0) in let c4 = wr_ver(c3, 27, 48, 49, 48, 0) in
  let c5 = rec_res(c4, 2, 42, 0) in
  // 3: single-quoted apiVersion: 'v1'
  let d0 = wr_api(c5, 0, 49, 0) in
  let d1 = wr4(d0, 12, 39, 118, 49, 39) in let d2 = w(d1, 16, 10) in
  let d3 = wr_name(d2, 17, 0) in let d4 = wr_ver(d3, 27, 48, 49, 48, 0) in
  let d5 = rec_res(d4, 3, 42, 0) in
  // 4: type: application (6 + 11 + 1 = 18 -> 58)
  let e0 = wr_base(d5) in let e1 = wr_type_pfx(e0, 40) in
  let e2 = wr4(e1, 46, 97, 112, 112, 108) in
  let e3 = wr4(e2, 50, 105, 99, 97, 116) in
  let e4 = wr4(e3, 54, 105, 111, 110, 10) in
  let e5 = rec_res(e4, 4, 58, 0) in
  // 5: type: library (6 + 7 + 1 = 14 -> 54)
  let f0 = wr_base(e5) in let f1 = wr_type_pfx(f0, 40) in
  let f2 = wr4(f1, 46, 108, 105, 98, 114) in
  let f3 = wr4(f2, 50, 97, 114, 121, 10) in
  let f4 = rec_res(f3, 5, 54, 0) in
  // 6: quoted type: "library"
  let g0 = wr_base(f4) in let g1 = wr_type_pfx(g0, 40) in
  let g2 = wr4(g1, 46, 34, 108, 105, 98) in
  let g3 = wr4(g2, 50, 114, 97, 114, 121) in
  let g4 = w(g3, 54, 34) in let g5 = w(g4, 55, 10) in
  rec_res(g5, 6, 56, 0);

fn t07_13(s:ints) -> ints =
  // 7: version: 1.2.3
  let a0 = wr_base(s) in let a1 = wr_ver(a0, 25, 49, 50, 51, 0) in
  let a2 = rec_res(a1, 7, 40, 0) in
  // 8: version: 10.20.30
  let b0 = wr_base(a2) in
  let b1 = wr4(b0, 34, 49, 48, 46, 50) in
  let b2 = wr4(b1, 38, 48, 46, 51, 48) in let b3 = w(b2, 42, 10) in
  let b4 = rec_res(b3, 8, 43, 0) in
  // 9: quoted version: "2.0.0"
  let c0 = wr_base(b4) in
  let c1 = wr4(c0, 34, 34, 50, 46, 48) in
  let c2 = wr4(c1, 38, 46, 48, 34, 10) in
  let c3 = rec_res(c2, 9, 42, 0) in
  // 10: single-char name: a
  let d0 = wr_api(c3, 0, 50, 0) in
  let d1 = wr4(d0, 15, 110, 97, 109, 101) in
  let d2 = wr4(d1, 19, 58, 32, 97, 10) in
  let d3 = wr_ver(d2, 23, 48, 49, 48, 0) in
  let d4 = rec_res(d3, 10, 38, 0) in
  // 11: hyphenated name: a-1
  let e0 = wr_base(d4) in let e1 = w(e0, 22, 45) in let e2 = w(e1, 23, 49) in
  let e3 = rec_res(e2, 11, 40, 0) in
  // 12: optional description: x
  let f0 = wr_base(e3) in
  let f1 = wr4(f0, 40, 100, 101, 115, 99) in
  let f2 = wr4(f1, 44, 114, 105, 112, 116) in
  let f3 = wr4(f2, 48, 105, 111, 110, 58) in
  let f4 = wr4(f3, 52, 32, 120, 10, 10) in
  let f5 = rec_res(f4, 12, 55, 0) in
  // 13: optional appVersion: 1
  let g0 = wr_base(f5) in
  let g1 = wr4(g0, 40, 97, 112, 112, 86) in
  let g2 = wr4(g1, 44, 101, 114, 115, 105) in
  let g3 = wr4(g2, 48, 111, 110, 58, 32) in
  let g4 = w(g3, 52, 49) in let g5 = w(g4, 53, 10) in
  rec_res(g5, 13, 54, 0);

fn t14_19(s:ints) -> ints =
  // 14: optional kubeVersion: 1
  let a0 = wr_base(s) in
  let a1 = wr4(a0, 40, 107, 117, 98, 101) in
  let a2 = wr4(a1, 44, 86, 101, 114, 115) in
  let a3 = wr4(a2, 48, 105, 111, 110, 58) in
  let a4 = wr4(a3, 52, 32, 49, 10, 10) in
  let a5 = rec_res(a4, 14, 55, 0) in
  // 15: optional home:, keywords:, dependencies:
  let b0 = wr_base(a5) in
  let b1 = wr4(b0, 40, 104, 111, 109, 101) in let b2 = w(b1, 44, 58) in let b3 = w(b2, 45, 10) in
  let b4 = wr4(b3, 46, 107, 101, 121, 119) in let b5 = wr4(b4, 50, 111, 114, 100, 115) in
  let b6 = w(b5, 54, 58) in let b7 = w(b6, 55, 10) in
  let b8 = wr4(b7, 56, 100, 101, 112, 101) in let b9 = wr4(b8, 60, 110, 100, 101, 110) in
  let b10 = wr4(b9, 64, 99, 105, 101, 115) in let b11 = w(b10, 68, 58) in let b12 = w(b11, 69, 10) in
  let b13 = rec_res(b12, 15, 70, 0) in
  // 16: CRLF throughout (16 + 11 + 16 = 43)
  let c0 = wr_api(b13, 0, 50, 1) in
  let c1 = wr_name(c0, 16, 1) in
  let c2 = wr_ver(c1, 27, 48, 49, 48, 1) in
  let c3 = rec_res(c2, 16, 43, 0) in
  // 17: comment + blank line
  let d0 = wr4(c3, 0, 35, 32, 99, 10) in let d1 = w(d0, 4, 10) in
  let d2 = wr_api(d1, 5, 50, 0) in let d3 = wr_name(d2, 20, 0) in
  let d4 = wr_ver(d3, 30, 48, 49, 48, 0) in
  let d5 = rec_res(d4, 17, 45, 0) in
  // 18: version before name and apiVersion
  let e0 = wr_ver(d5, 0, 49, 48, 48, 0) in
  let e1 = wr_name(e0, 15, 0) in
  let e2 = wr_api(e1, 25, 50, 0) in
  let e3 = rec_res(e2, 18, 40, 0) in
  // 19: no trailing newline at EOF
  let f0 = wr_base(e3) in
  rec_res(f0, 19, 39, 0);

fn t20_25(s:ints) -> ints =
  // 20: empty doc -> err 1
  let a0 = rec_res(s, 20, 0, 1) in
  // 21: tab indent before indented line -> err 2
  let b0 = wr_base(a0) in let b1 = w(b0, 40, 9) in let b2 = w(b1, 41, 120) in let b3 = w(b2, 42, 10) in
  let b4 = rec_res(b3, 21, 43, 2) in
  // 22: tab indent before name: -> err 2
  let c0 = wr_base(b4) in let c1 = w(c0, 15, 9) in
  let c2 = rec_res(c1, 22, 40, 2) in
  // 23: control byte 0x01 in name -> err 3
  let d0 = wr_base(c2) in let d1 = w(d0, 22, 1) in
  let d2 = rec_res(d1, 23, 40, 3) in
  // 24: DEL byte 0x7F -> err 3
  let e0 = wr_base(d2) in let e1 = w(e0, 22, 127) in
  let e2 = rec_res(e1, 24, 40, 3) in
  // 25: bare CR (followed by 'p') -> err 3
  let f0 = wr_base(e2) in let f1 = w(f0, 22, 13) in
  rec_res(f1, 25, 40, 3);

fn t26_31(s:ints) -> ints =
  // 26: missing apiVersion -> err 4
  let a0 = wr_name(s, 0, 0) in let a1 = wr_ver(a0, 10, 48, 49, 48, 0) in
  let a2 = rec_res(a1, 26, 25, 4) in
  // 27: wrong apiVersion: v3 -> err 4
  let b0 = wr_base(a2) in let b1 = w(b0, 13, 51) in
  let b2 = rec_res(b1, 27, 40, 4) in
  // 28: empty apiVersion: -> err 4
  let c0 = wr_base(b2) in let c1 = w(c0, 12, 32) in let c2 = w(c1, 13, 32) in
  let c3 = rec_res(c2, 28, 40, 4) in
  // 29: missing name -> err 5
  let d0 = wr_api(c3, 0, 50, 0) in let d1 = wr_ver(d0, 15, 48, 49, 48, 0) in
  let d2 = rec_res(d1, 29, 30, 5) in
  // 30: uppercase name: App -> err 6
  let e0 = wr_base(d2) in let e1 = w(e0, 21, 65) in
  let e2 = rec_res(e1, 30, 40, 6) in
  // 31: leading hyphen name: -pp -> err 6
  let f0 = wr_base(e2) in let f1 = w(f0, 21, 45) in
  rec_res(f1, 31, 40, 6);

fn t32_37(s:ints) -> ints =
  // 32: trailing hyphen name: ap- -> err 6
  let a0 = wr_base(s) in let a1 = w(a0, 23, 45) in
  let a2 = rec_res(a1, 32, 40, 6) in
  // 33: dot in chart name: a.p -> err 6
  let b0 = wr_base(a2) in let b1 = w(b0, 22, 46) in
  let b2 = rec_res(b1, 33, 40, 6) in
  // 34: missing version -> err 7
  let c0 = wr_api(b2, 0, 50, 0) in let c1 = wr_name(c0, 15, 0) in
  let c2 = rec_res(c1, 34, 25, 7) in
  // 35: 2-part version: 1.2 -> err 8
  let d0 = wr_base(c2) in let d1 = w(d0, 37, 32) in let d2 = w(d1, 38, 32) in
  let d3 = rec_res(d2, 35, 40, 8) in
  // 36: alpha version: 1.a.0 -> err 8
  let e0 = wr_base(d3) in let e1 = w(e0, 36, 97) in
  let e2 = rec_res(e1, 36, 40, 8) in
  // 37: leading zero version: 01.0.0 -> err 8
  let f0 = wr_base(e2) in
  let f1 = wr4(f0, 34, 48, 49, 46, 48) in
  let f2 = wr4(f1, 38, 46, 48, 10, 10) in
  rec_res(f2, 37, 41, 8);

fn t38_43(s:ints) -> ints =
  // 38: trailing dot version: 1.2.3. -> err 8
  let a0 = wr_base(s) in let a1 = w(a0, 39, 46) in let a2 = w(a1, 40, 10) in
  let a3 = rec_res(a2, 38, 41, 8) in
  // 39: invalid type: pod -> err 9
  let b0 = wr_base(a3) in let b1 = wr_type_pfx(b0, 40) in
  let b2 = wr4(b1, 46, 112, 111, 100, 10) in
  let b3 = rec_res(b2, 39, 50, 9) in
  // 40: malformed top-level line (no colon) -> err 10
  let c0 = wr_base(b3) in
  let c1 = w(c0, 40, 120) in let c2 = w(c1, 41, 121) in let c3 = w(c2, 42, 10) in
  let c4 = rec_res(c3, 40, 43, 10) in
  // 41: duplicate top-level name: -> err 11
  let d0 = wr_base(c4) in let d1 = wr_name(d0, 40, 0) in
  let d2 = rec_res(d1, 41, 50, 11) in
  // 42: duplicate top-level version: -> err 11
  let e0 = wr_base(d2) in let e1 = wr_ver(e0, 40, 48, 49, 48, 0) in
  let e2 = rec_res(e1, 42, 55, 11) in
  // 43: unknown top-level key foo: -> err 12
  let f0 = wr_base(e2) in
  let f1 = wr4(f0, 40, 102, 111, 111, 58) in let f2 = w(f1, 44, 10) in
  rec_res(f2, 43, 45, 12);

fn sum_step(s:ints, i:int) -> ints =
  let ok = r(s, 4096 + i) in
  let passed = r(s, 16001) in
  let ff = r(s, 16003) in
  let ga = r(s, 16004) in
  let gb = r(s, 16005) in
  let s1 = w(s, 16001, passed + ok) in
  let s2 = w(s1, 16003, (ok == 0 && ff == 0) ? (i + 1) : ff) in
  let s3 = w(s2, 16004, (i < 20 && ok == 1) ? (ga + 1) : ga) in
  w(s3, 16005, (i >= 20 && ok == 0) ? 0 : gb);

fn main(s:ints) -> ints =
  let s0 = t00_06(s) in
  let s1 = t07_13(s0) in
  let s2 = t14_19(s1) in
  let s3 = t20_25(s2) in
  let s4 = t26_31(s3) in
  let s5 = t32_37(s4) in
  let s6 = t38_43(s5) in
  let u0 = w(s6, 16000, 0) in
  let u1 = w(u0, 16001, 0) in
  let u2 = w(u1, 16002, 44) in
  let u3 = w(u2, 16003, 0) in
  let u4 = w(u3, 16004, 0) in
  let u5 = w(u4, 16005, 1) in
  let u6 = w(u5, 16006, 4738125) in
  let u7 = iterate(sum_step, 44, u6) in
  let passed = r(u7, 16001) in
  w(u7, 16000, passed == 44 ? 1 : 0);
