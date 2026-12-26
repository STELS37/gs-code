// Kubernetes YAML manifest subset validator in pure GS (zero-libc ELF64)
// Validates printable ASCII LF/CRLF YAML with `#` comments and spaces-only indentation:
//   - Allowed top-level keys: apiVersion, kind, metadata, spec, data, stringData, type, status
//   - Rejects duplicate (err=11) or unknown (err=12) top-level keys, missing colon (err=10)
//   - Requires non-empty `apiVersion:` (err=4)
//   - Requires `kind:` (err=5) in {Pod, Deployment, StatefulSet, DaemonSet, Service, Ingress,
//     ConfigMap, Secret, Job, CronJob, Namespace, ServiceAccount} (err=6)
//   - Requires `metadata:` (err=7) with non-empty RFC 1123 subdomain `name:` (err=8)
//     and optional RFC 1123 subdomain `namespace:` (err=9)
//   - Rejects empty doc (err=1), tab indentation (err=2), control/DEL/bare-CR bytes (err=3)
//
// Memory map (16384 ints):
//   0..511      : input document byte buffer
//   1000        : doc_len
//   1010..1016  : per-line scanner (indent, key_start, colon_pos, val_start, last_ns, line_state, prev_cr)
//   1020..1027  : parser state (section, meta_ind, seen_mask, api_ok, kind_ok, name_ok, err, ns_bad)
//   4096..4139  : per-test pass flags (tid 0..43)
//   4200..4243  : per-test actual error codes (0=valid, 1..12=reject code)
//   16000..16006: summary (all_ok, passed, 44, first_fail, group_a_passed, group_b_ok, 0x4b3853)

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn is_alnum_lo(b:int) -> int =
  ((b >= 97 && b <= 122) || (b >= 48 && b <= 57)) ? 1 : 0;
fn is_dns_mid(b:int) -> int =
  (is_alnum_lo(b) == 1 || b == 45 || b == 46) ? 1 : 0;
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
fn eq9(s:ints, p:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int, h:int, k:int) -> int =
  (eq8(s, p, a, b, c, d, e, f, g, h) == 1 && r(s, p + 8) == k) ? 1 : 0;
fn eq10(s:ints, p:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int, h:int, k:int, m:int) -> int =
  (eq9(s, p, a, b, c, d, e, f, g, h, k) == 1 && r(s, p + 9) == m) ? 1 : 0;

// Top-level key bitmask:
//   1=apiVersion, 2=kind, 4=metadata, 8=spec, 16=data, 32=stringData, 64=type, 128=status
fn top_key_bit(s:ints, p:int, ln:int) -> int =
  (ln == 10 && eq10(s, p, 97, 112, 105, 86, 101, 114, 115, 105, 111, 110) == 1) ? 1 :
  (ln == 4 && eq4(s, p, 107, 105, 110, 100) == 1) ? 2 :
  (ln == 8 && eq8(s, p, 109, 101, 116, 97, 100, 97, 116, 97) == 1) ? 4 :
  (ln == 4 && eq4(s, p, 115, 112, 101, 99) == 1) ? 8 :
  (ln == 4 && eq4(s, p, 100, 97, 116, 97) == 1) ? 16 :
  (ln == 10 && eq10(s, p, 115, 116, 114, 105, 110, 103, 68, 97, 116, 97) == 1) ? 32 :
  (ln == 4 && eq4(s, p, 116, 121, 112, 101) == 1) ? 64 :
  (ln == 6 && eq6(s, p, 115, 116, 97, 116, 117, 115) == 1) ? 128 : 0;

fn is_key_name(s:ints, p:int, ln:int) -> int =
  (ln == 4 && eq4(s, p, 110, 97, 109, 101) == 1) ? 1 : 0;
fn is_key_ns(s:ints, p:int, ln:int) -> int =
  (ln == 9 && eq9(s, p, 110, 97, 109, 101, 115, 112, 97, 99, 101) == 1) ? 1 : 0;

fn is_valid_kind_raw(s:ints, p:int, ln:int) -> int =
  (ln == 3 && eq3(s, p, 80, 111, 100) == 1) ? 1 :
  (ln == 3 && eq3(s, p, 74, 111, 98) == 1) ? 1 :
  (ln == 6 && eq6(s, p, 83, 101, 99, 114, 101, 116) == 1) ? 1 :
  (ln == 7 && eq7(s, p, 83, 101, 114, 118, 105, 99, 101) == 1) ? 1 :
  (ln == 7 && eq7(s, p, 73, 110, 103, 114, 101, 115, 115) == 1) ? 1 :
  (ln == 7 && eq7(s, p, 67, 114, 111, 110, 74, 111, 98) == 1) ? 1 :
  (ln == 9 && eq9(s, p, 67, 111, 110, 102, 105, 103, 77, 97, 112) == 1) ? 1 :
  (ln == 9 && eq9(s, p, 68, 97, 101, 109, 111, 110, 83, 101, 116) == 1) ? 1 :
  (ln == 9 && eq9(s, p, 78, 97, 109, 101, 115, 112, 97, 99, 101) == 1) ? 1 :
  (ln == 10 && eq10(s, p, 68, 101, 112, 108, 111, 121, 109, 101, 110, 116) == 1) ? 1 :
  (ln == 11 && eq8(s, p, 83, 116, 97, 116, 101, 102, 117, 108) == 1 &&
               eq3(s, p + 8, 83, 101, 116) == 1) ? 1 :
  (ln == 14 && eq7(s, p, 83, 101, 114, 118, 105, 99, 101) == 1 &&
               eq7(s, p + 7, 65, 99, 99, 111, 117, 110, 116) == 1) ? 1 : 0;

fn is_valid_kind(s:ints, vs:int, ve:int) -> int =
  let ok0 = (vs >= 0 && ve >= vs) ? 1 : 0 in
  let bf = ok0 == 1 ? r(s, vs) : 0 in
  let bl = ok0 == 1 ? r(s, ve) : 0 in
  let q = (ok0 == 1 && ((bf == 34 && bl == 34) || (bf == 39 && bl == 39))) ? 1 : 0 in
  let s0 = q == 1 ? (vs + 1) : vs in
  let e0 = q == 1 ? (ve - 1) : ve in
  (ok0 == 1 && e0 >= s0) ? is_valid_kind_raw(s, s0, e0 - s0 + 1) : 0;

fn chk_mid1(s:ints, p:int, e:int) -> int =
  (p > e || is_dns_mid(r(s, p)) == 1) ? 1 : 0;
fn chk_mid4(s:ints, p:int, e:int) -> int =
  (chk_mid1(s, p, e) == 1 && chk_mid1(s, p + 1, e) == 1 &&
   chk_mid1(s, p + 2, e) == 1 && chk_mid1(s, p + 3, e) == 1) ? 1 : 0;

fn is_valid_rfc1123(s:ints, vs:int, ve:int) -> int =
  let ok0 = (vs >= 0 && ve >= vs) ? 1 : 0 in
  let bf = ok0 == 1 ? r(s, vs) : 0 in
  let bl = ok0 == 1 ? r(s, ve) : 0 in
  let q = (ok0 == 1 && ((bf == 34 && bl == 34) || (bf == 39 && bl == 39))) ? 1 : 0 in
  let s0 = q == 1 ? (vs + 1) : vs in
  let e0 = q == 1 ? (ve - 1) : ve in
  let ln = e0 - s0 + 1 in
  let f_ok = (ok0 == 1 && ln >= 1 && ln <= 24 && is_alnum_lo(r(s, s0)) == 1) ? 1 : 0 in
  let l_ok = (f_ok == 1 && is_alnum_lo(r(s, e0)) == 1) ? 1 : 0 in
  let m1 = l_ok == 1 ? chk_mid4(s, s0, e0) : 0 in
  let m2 = m1 == 1 ? chk_mid4(s, s0 + 4, e0) : 0 in
  let m3 = m2 == 1 ? chk_mid4(s, s0 + 8, e0) : 0 in
  let m4 = m3 == 1 ? chk_mid4(s, s0 + 12, e0) : 0 in
  let m5 = m4 == 1 ? chk_mid4(s, s0 + 16, e0) : 0 in
  let m6 = m5 == 1 ? chk_mid4(s, s0 + 20, e0) : 0 in
  m6;

fn is_nonempty_val(s:ints, vs:int, ve:int) -> int =
  (vs < 0 || ve < vs) ? 0 :
  ((ve - vs + 1) == 2 &&
    ((r(s, vs) == 34 && r(s, ve) == 34) ||
     (r(s, vs) == 39 && r(s, ve) == 39))) ? 0 : 1;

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
  let s3 = w(s2, 1021, 0 - 1) in
  let s4 = w(s3, 1022, 0) in
  let s5 = w(s4, 1023, 0) in
  let s6 = w(s5, 1024, 0) in
  let s7 = w(s6, 1025, 0) in
  let s8 = w(s7, 1026, 0) in
  w(s8, 1027, 0);

fn proc_top(s:ints, ks:int, cp:int, vs:int, le:int) -> ints =
  let kl = cp >= 0 ? (cp - ks) : 0 in
  let smask = r(s, 1022) in
  let api0 = r(s, 1023) in
  let kind0 = r(s, 1024) in
  let err0 = r(s, 1026) in
  let err1 = cp <= ks ? set_err(err0, 10) : err0 in
  let kbit = cp > ks ? top_key_bit(s, ks, kl) : 0 in
  let err2 = (cp > ks && kbit == 0) ? set_err(err1, 12) : err1 in
  let is_dup = (kbit != 0 && ((smask / kbit) % 2) == 1) ? 1 : 0 in
  let err3 = is_dup == 1 ? set_err(err2, 11) : err2 in
  let smask1 = (kbit != 0 && is_dup == 0) ? (smask + kbit) : smask in
  let api_v = (kbit == 1 && is_dup == 0) ? is_nonempty_val(s, vs, le) : 0 in
  let kind_v = (kbit == 2 && is_dup == 0) ? is_valid_kind(s, vs, le) : 0 in
  let err4 = (kbit == 1 && is_dup == 0 && api_v == 0) ? set_err(err3, 4) : err3 in
  let err5 = (kbit == 2 && is_dup == 0 && kind_v == 0) ? set_err(err4, 6) : err4 in
  let api1 = (kbit == 1 && is_dup == 0 && api_v == 1) ? 1 : api0 in
  let kind1 = (kbit == 2 && is_dup == 0 && kind_v == 1) ? 1 : kind0 in
  let sec1 = kbit == 4 ? 1 : 0 in
  let s1 = w(s, 1020, sec1) in
  let s2 = w(s1, 1022, smask1) in
  let s3 = w(s2, 1023, api1) in
  let s4 = w(s3, 1024, kind1) in
  w(s4, 1026, err5);

fn proc_meta(s:ints, ind:int, ks:int, cp:int, vs:int, le:int) -> ints =
  let mi0 = r(s, 1021) in
  let mi = mi0 < 0 ? ind : mi0 in
  let kl = cp >= 0 ? (cp - ks) : 0 in
  let hit = (ind == mi && cp > ks) ? 1 : 0 in
  let k_n = hit == 1 ? is_key_name(s, ks, kl) : 0 in
  let k_ns = hit == 1 ? is_key_ns(s, ks, kl) : 0 in
  let dns_ok = (k_n == 1 || k_ns == 1) ? is_valid_rfc1123(s, vs, le) : 0 in
  let name0 = r(s, 1025) in
  let err0 = r(s, 1026) in
  let nsb0 = r(s, 1027) in
  let err1 = (k_n == 1 && dns_ok == 0) ? set_err(err0, 8) : err0 in
  let err2 = (k_ns == 1 && dns_ok == 0) ? set_err(err1, 9) : err1 in
  let name1 = (k_n == 1 && dns_ok == 1) ? 1 : name0 in
  let nsb1 = (k_ns == 1 && dns_ok == 0) ? 1 : nsb0 in
  let s1 = w(s, 1021, mi) in
  let s2 = w(s1, 1025, name1) in
  let s3 = w(s2, 1026, err2) in
  w(s3, 1027, nsb1);

fn finish_line(s:ints) -> ints =
  let lst = r(s, 1015) in
  let ind = r(s, 1010) in
  let ks = r(s, 1011) in
  let cp = r(s, 1012) in
  let vs = r(s, 1013) in
  let le = r(s, 1014) in
  let sec = r(s, 1020) in
  let s1 = (lst == 1 && ind == 0) ? proc_top(s, ks, cp, vs, le) :
           (lst == 1 && ind > 0 && sec == 1) ? proc_meta(s, ind, ks, cp, vs, le) : s in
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
  let err0 = r(s, 1026) in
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
  let s1 = w(s, 1026, err3) in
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
  let smask = r(s, 1022) in
  let api_ok = r(s, 1023) in
  let kind_ok = r(s, 1024) in
  let name_ok = r(s, 1025) in
  let err0 = r(s, 1026) in
  let e1 = ln <= 0 ? set_err(err0, 1) : err0 in
  let e2 = pcr == 1 ? set_err(e1, 3) : e1 in
  let has_api = (smask % 2) == 1 ? 1 : 0 in
  let has_kind = ((smask / 2) % 2) == 1 ? 1 : 0 in
  let has_meta = ((smask / 4) % 2) == 1 ? 1 : 0 in
  let e3 = (e2 == 0 && (has_api == 0 || api_ok == 0)) ? 4 : e2 in
  let e4 = (e3 == 0 && has_kind == 0) ? 5 : e3 in
  let e5 = (e4 == 0 && kind_ok == 0) ? 6 : e4 in
  let e6 = (e5 == 0 && has_meta == 0) ? 7 : e5 in
  (e6 == 0 && name_ok == 0) ? 8 : e6;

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
fn wr_sp(s:ints, p:int, n:int) -> ints =
  let s1 = n >= 1 ? w(s, p, 32) : s in
  let s2 = n >= 2 ? w(s1, p + 1, 32) : s1 in
  let s3 = n >= 3 ? w(s2, p + 2, 32) : s2 in
  n >= 4 ? w(s3, p + 3, 32) : s3;

fn wr_eol(s:ints, p:int, crlf:int) -> ints =
  let s1 = crlf == 1 ? w(s, p, 13) : s in
  let p2 = crlf == 1 ? (p + 1) : p in
  w(s1, p2, 10);

// "apiVersion: v1\n" (15 bytes LF / 16 CRLF)
fn wr_api(s:ints, p:int, crlf:int) -> ints =
  let s1 = w(s, p, 97) in let s2 = w(s1, p + 1, 112) in
  let s3 = w(s2, p + 2, 105) in let s4 = w(s3, p + 3, 86) in
  let s5 = w(s4, p + 4, 101) in let s6 = w(s5, p + 5, 114) in
  let s7 = w(s6, p + 6, 115) in let s8 = w(s7, p + 7, 105) in
  let s9 = w(s8, p + 8, 111) in let s10 = w(s9, p + 9, 110) in
  let s11 = w(s10, p + 10, 58) in let s12 = w(s11, p + 11, 32) in
  let s13 = w(s12, p + 12, 118) in let s14 = w(s13, p + 13, 49) in
  wr_eol(s14, p + 14, crlf);

// "kind: " (6 bytes)
fn wr_kind_pfx(s:ints, p:int) -> ints =
  let s1 = w(s, p, 107) in let s2 = w(s1, p + 1, 105) in
  let s3 = w(s2, p + 2, 110) in let s4 = w(s3, p + 3, 100) in
  let s5 = w(s4, p + 4, 58) in w(s5, p + 5, 32);

// "metadata:\n" (10 bytes LF / 11 CRLF)
fn wr_meta_h(s:ints, p:int, crlf:int) -> ints =
  let s1 = w(s, p, 109) in let s2 = w(s1, p + 1, 101) in
  let s3 = w(s2, p + 2, 116) in let s4 = w(s3, p + 3, 97) in
  let s5 = w(s4, p + 4, 100) in let s6 = w(s5, p + 5, 97) in
  let s7 = w(s6, p + 6, 116) in let s8 = w(s7, p + 7, 97) in
  let s9 = w(s8, p + 8, 58) in wr_eol(s9, p + 9, crlf);

// "<ind>name: app\n" (ind + 10 bytes LF)
fn wr_name_ln(s:ints, p:int, ind:int, crlf:int) -> ints =
  let s0 = wr_sp(s, p, ind) in let q = p + ind in
  let s1 = w(s0, q, 110) in let s2 = w(s1, q + 1, 97) in
  let s3 = w(s2, q + 2, 109) in let s4 = w(s3, q + 3, 101) in
  let s5 = w(s4, q + 4, 58) in let s6 = w(s5, q + 5, 32) in
  let s7 = w(s6, q + 6, 97) in let s8 = w(s7, q + 7, 112) in
  let s9 = w(s8, q + 8, 112) in wr_eol(s9, q + 9, crlf);

// Base Pod: api(0..15) + "kind: Pod\n"(15..25) + meta(25..35) + "  name: app\n"(35..47) = 47 bytes
fn wr_pod(s:ints) -> ints =
  let s1 = wr_api(s, 0, 0) in
  let s2 = wr_kind_pfx(s1, 15) in
  let s3 = w(s2, 21, 80) in let s4 = w(s3, 22, 111) in let s5 = w(s4, 23, 100) in
  let s6 = w(s5, 24, 10) in
  let s7 = wr_meta_h(s6, 25, 0) in
  wr_name_ln(s7, 35, 2, 0);

// Tail: meta + "  name: app\n" starting at p (22 bytes)
fn wr_meta_app(s:ints, p:int) -> ints =
  let s1 = wr_meta_h(s, p, 0) in
  wr_name_ln(s1, p + 10, 2, 0);

fn wr_str4(s:ints, p:int, a:int, b:int, c:int, d:int) -> ints =
  let s1 = w(s, p, a) in let s2 = w(s1, p + 1, b) in
  let s3 = w(s2, p + 2, c) in w(s3, p + 3, d);

fn wr_spec(s:ints, p:int) -> ints =
  let s1 = wr_str4(s, p, 115, 112, 101, 99) in
  let s2 = w(s1, p + 4, 58) in w(s2, p + 5, 10);

fn t00_05(s:ints) -> ints =
  // 0: Pod
  let a0 = wr_pod(s) in let a1 = rec_res(a0, 0, 47, 0) in
  // 1: Deployment (10) -> total 54
  let b0 = wr_api(a1, 0, 0) in let b1 = wr_kind_pfx(b0, 15) in
  let b2 = wr_str4(b1, 21, 68, 101, 112, 108) in
  let b3 = wr_str4(b2, 25, 111, 121, 109, 101) in
  let b4 = w(b3, 29, 110) in let b5 = w(b4, 30, 116) in let b6 = w(b5, 31, 10) in
  let b7 = wr_meta_app(b6, 32) in let b8 = rec_res(b7, 1, 54, 0) in
  // 2: StatefulSet (11) -> total 55
  let c0 = wr_api(b8, 0, 0) in let c1 = wr_kind_pfx(c0, 15) in
  let c2 = wr_str4(c1, 21, 83, 116, 97, 116) in
  let c3 = wr_str4(c2, 25, 101, 102, 117, 108) in
  let c4 = w(c3, 29, 83) in let c5 = w(c4, 30, 101) in let c6 = w(c5, 31, 116) in
  let c7 = w(c6, 32, 10) in let c8 = wr_meta_app(c7, 33) in
  let c9 = rec_res(c8, 2, 55, 0) in
  // 3: DaemonSet (9) -> total 53
  let d0 = wr_api(c9, 0, 0) in let d1 = wr_kind_pfx(d0, 15) in
  let d2 = wr_str4(d1, 21, 68, 97, 101, 109) in
  let d3 = wr_str4(d2, 25, 111, 110, 83, 101) in
  let d4 = w(d3, 29, 116) in let d5 = w(d4, 30, 10) in
  let d6 = wr_meta_app(d5, 31) in let d7 = rec_res(d6, 3, 53, 0) in
  // 4: Service (7) -> total 51
  let e0 = wr_api(d7, 0, 0) in let e1 = wr_kind_pfx(e0, 15) in
  let e2 = wr_str4(e1, 21, 83, 101, 114, 118) in
  let e3 = w(e2, 25, 105) in let e4 = w(e3, 26, 99) in let e5 = w(e4, 27, 101) in
  let e6 = w(e5, 28, 10) in let e7 = wr_meta_app(e6, 29) in
  let e8 = rec_res(e7, 4, 51, 0) in
  // 5: Ingress (7) -> total 51
  let f0 = wr_api(e8, 0, 0) in let f1 = wr_kind_pfx(f0, 15) in
  let f2 = wr_str4(f1, 21, 73, 110, 103, 114) in
  let f3 = w(f2, 25, 101) in let f4 = w(f3, 26, 115) in let f5 = w(f4, 27, 115) in
  let f6 = w(f5, 28, 10) in let f7 = wr_meta_app(f6, 29) in
  rec_res(f7, 5, 51, 0);

fn t06_11(s:ints) -> ints =
  // 6: ConfigMap (9) -> total 53
  let a0 = wr_api(s, 0, 0) in let a1 = wr_kind_pfx(a0, 15) in
  let a2 = wr_str4(a1, 21, 67, 111, 110, 102) in
  let a3 = wr_str4(a2, 25, 105, 103, 77, 97) in
  let a4 = w(a3, 29, 112) in let a5 = w(a4, 30, 10) in
  let a6 = wr_meta_app(a5, 31) in let a7 = rec_res(a6, 6, 53, 0) in
  // 7: Secret (6) -> total 50
  let b0 = wr_api(a7, 0, 0) in let b1 = wr_kind_pfx(b0, 15) in
  let b2 = wr_str4(b1, 21, 83, 101, 99, 114) in
  let b3 = w(b2, 25, 101) in let b4 = w(b3, 26, 116) in let b5 = w(b4, 27, 10) in
  let b6 = wr_meta_app(b5, 28) in let b7 = rec_res(b6, 7, 50, 0) in
  // 8: Job (3) -> total 47
  let c0 = wr_api(b7, 0, 0) in let c1 = wr_kind_pfx(c0, 15) in
  let c2 = w(c1, 21, 74) in let c3 = w(c2, 22, 111) in let c4 = w(c3, 23, 98) in
  let c5 = w(c4, 24, 10) in let c6 = wr_meta_app(c5, 25) in
  let c7 = rec_res(c6, 8, 47, 0) in
  // 9: CronJob (7) -> total 51
  let d0 = wr_api(c7, 0, 0) in let d1 = wr_kind_pfx(d0, 15) in
  let d2 = wr_str4(d1, 21, 67, 114, 111, 110) in
  let d3 = w(d2, 25, 74) in let d4 = w(d3, 26, 111) in let d5 = w(d4, 27, 98) in
  let d6 = w(d5, 28, 10) in let d7 = wr_meta_app(d6, 29) in
  let d8 = rec_res(d7, 9, 51, 0) in
  // 10: Namespace (9) -> total 53
  let e0 = wr_api(d8, 0, 0) in let e1 = wr_kind_pfx(e0, 15) in
  let e2 = wr_str4(e1, 21, 78, 97, 109, 101) in
  let e3 = wr_str4(e2, 25, 115, 112, 97, 99) in
  let e4 = w(e3, 29, 101) in let e5 = w(e4, 30, 10) in
  let e6 = wr_meta_app(e5, 31) in let e7 = rec_res(e6, 10, 53, 0) in
  // 11: ServiceAccount (14) -> total 58
  let f0 = wr_api(e7, 0, 0) in let f1 = wr_kind_pfx(f0, 15) in
  let f2 = wr_str4(f1, 21, 83, 101, 114, 118) in
  let f3 = wr_str4(f2, 25, 105, 99, 101, 65) in
  let f4 = wr_str4(f3, 29, 99, 99, 111, 117) in
  let f5 = w(f4, 33, 110) in let f6 = w(f5, 34, 116) in let f7 = w(f6, 35, 10) in
  let f8 = wr_meta_app(f7, 36) in
  rec_res(f8, 11, 58, 0);

fn t12_19(s:ints) -> ints =
  // 12: metadata.namespace: prod-1
  let a0 = wr_pod(s) in
  let a1 = wr_sp(a0, 47, 2) in
  let a2 = wr_str4(a1, 49, 110, 97, 109, 101) in
  let a3 = wr_str4(a2, 53, 115, 112, 97, 99) in
  let a4 = wr_str4(a3, 57, 101, 58, 32, 112) in
  let a5 = wr_str4(a4, 61, 114, 111, 100, 45) in
  let a6 = w(a5, 65, 49) in let a7 = w(a6, 66, 10) in
  let a8 = rec_res(a7, 12, 67, 0) in
  // 13: with spec: section
  let b0 = wr_pod(a8) in let b1 = wr_spec(b0, 47) in
  let b2 = rec_res(b1, 13, 53, 0) in
  // 14: with data:, type:, status:
  let c0 = wr_pod(b2) in
  let c1 = wr_str4(c0, 47, 100, 97, 116, 97) in let c2 = w(c1, 51, 58) in let c3 = w(c2, 52, 10) in
  let c4 = wr_str4(c3, 53, 116, 121, 112, 101) in let c5 = w(c4, 57, 58) in let c6 = w(c5, 58, 10) in
  let c7 = wr_str4(c6, 59, 115, 116, 97, 116) in let c8 = w(c7, 63, 117) in let c9 = w(c8, 64, 115) in
  let c10 = w(c9, 65, 58) in let c11 = w(c10, 66, 10) in
  let c12 = rec_res(c11, 14, 67, 0) in
  // 15: single-char RFC 1123 name "a"
  let d0 = wr_pod(c12) in let d1 = w(d0, 44, 10) in
  let d2 = rec_res(d1, 15, 45, 0) in
  // 16: RFC 1123 subdomain "a-1.b2"
  let e0 = wr_pod(d2) in
  let e1 = wr_str4(e0, 43, 97, 45, 49, 46) in
  let e2 = w(e1, 47, 98) in let e3 = w(e2, 48, 50) in let e4 = w(e3, 49, 10) in
  let e5 = rec_res(e4, 16, 50, 0) in
  // 17: CRLF throughout (16 + 11 + 11 + 13 = 51)
  let f0 = wr_api(e5, 0, 1) in let f1 = wr_kind_pfx(f0, 16) in
  let f2 = wr_str4(f1, 22, 80, 111, 100, 13) in let f3 = w(f2, 26, 10) in
  let f4 = wr_meta_h(f3, 27, 1) in let f5 = wr_name_ln(f4, 38, 2, 1) in
  let f6 = rec_res(f5, 17, 51, 0) in
  // 18: comment + blank line + 4-space indent
  let g0 = wr_str4(f6, 0, 35, 32, 99, 10) in let g1 = w(g0, 4, 10) in
  let g2 = wr_api(g1, 5, 0) in let g3 = wr_kind_pfx(g2, 20) in
  let g4 = wr_str4(g3, 26, 80, 111, 100, 10) in
  let g5 = wr_meta_h(g4, 30, 0) in let g6 = wr_name_ln(g5, 40, 4, 0) in
  let g7 = rec_res(g6, 18, 54, 0) in
  // 19: no trailing newline at EOF
  let h0 = wr_pod(g7) in
  rec_res(h0, 19, 46, 0);

fn t20_25(s:ints) -> ints =
  // 20: empty doc -> err 1
  let a0 = rec_res(s, 20, 0, 1) in
  // 21: tab indent before name: -> err 2
  let b0 = wr_pod(a0) in let b1 = w(b0, 35, 9) in
  let b2 = rec_res(b1, 21, 47, 2) in
  // 22: tab indent before namespace: -> err 2
  let c0 = wr_pod(b2) in let c1 = w(c0, 47, 9) in let c2 = w(c1, 48, 120) in let c3 = w(c2, 49, 10) in
  let c4 = rec_res(c3, 22, 50, 2) in
  // 23: control byte 0x01 -> err 3
  let d0 = wr_pod(c4) in let d1 = w(d0, 13, 1) in
  let d2 = rec_res(d1, 23, 47, 3) in
  // 24: DEL byte 0x7F -> err 3
  let e0 = wr_pod(d2) in let e1 = w(e0, 13, 127) in
  let e2 = rec_res(e1, 24, 47, 3) in
  // 25: bare CR -> err 3
  let f0 = wr_pod(e2) in let f1 = w(f0, 12, 13) in
  rec_res(f1, 25, 47, 3);

fn t26_31(s:ints) -> ints =
  // 26: missing apiVersion: -> err 4
  let a0 = wr_kind_pfx(s, 0) in
  let a1 = wr_str4(a0, 6, 80, 111, 100, 10) in
  let a2 = wr_meta_app(a1, 10) in
  let a3 = rec_res(a2, 26, 32, 4) in
  // 27: empty apiVersion: -> err 4
  let b0 = wr_pod(a3) in let b1 = w(b0, 12, 32) in let b2 = w(b1, 13, 32) in
  let b3 = rec_res(b2, 27, 47, 4) in
  // 28: missing kind: -> err 5
  let c0 = wr_api(b3, 0, 0) in let c1 = wr_meta_app(c0, 15) in
  let c2 = rec_res(c1, 28, 37, 5) in
  // 29: unknown kind: Foo -> err 6
  let d0 = wr_pod(c2) in
  let d1 = w(d0, 21, 70) in let d2 = w(d1, 22, 111) in let d3 = w(d2, 23, 111) in
  let d4 = rec_res(d3, 29, 47, 6) in
  // 30: lowercase kind: pod -> err 6
  let e0 = wr_pod(d4) in let e1 = w(e0, 21, 112) in
  let e2 = rec_res(e1, 30, 47, 6) in
  // 31: empty kind: -> err 6
  let f0 = wr_pod(e2) in
  let f1 = w(f0, 21, 32) in let f2 = w(f1, 22, 32) in let f3 = w(f2, 23, 32) in
  rec_res(f3, 31, 47, 6);

fn t32_37(s:ints) -> ints =
  // 32: missing metadata: -> err 7
  let a0 = wr_api(s, 0, 0) in let a1 = wr_kind_pfx(a0, 15) in
  let a2 = wr_str4(a1, 21, 80, 111, 100, 10) in
  let a3 = rec_res(a2, 32, 25, 7) in
  // 33: missing metadata.name: -> err 8
  let b0 = wr_api(a3, 0, 0) in let b1 = wr_kind_pfx(b0, 15) in
  let b2 = wr_str4(b1, 21, 80, 111, 100, 10) in
  let b3 = wr_meta_h(b2, 25, 0) in
  let b4 = rec_res(b3, 33, 35, 8) in
  // 34: uppercase metadata.name: App -> err 8
  let c0 = wr_pod(b4) in let c1 = w(c0, 43, 65) in
  let c2 = rec_res(c1, 34, 47, 8) in
  // 35: leading hyphen metadata.name: -pp -> err 8
  let d0 = wr_pod(c2) in let d1 = w(d0, 43, 45) in
  let d2 = rec_res(d1, 35, 47, 8) in
  // 36: trailing hyphen metadata.name: ap- -> err 8
  let e0 = wr_pod(d2) in let e1 = w(e0, 45, 45) in
  let e2 = rec_res(e1, 36, 47, 8) in
  // 37: underscore metadata.name: a_p -> err 8
  let f0 = wr_pod(e2) in let f1 = w(f0, 44, 95) in
  rec_res(f1, 37, 47, 8);

fn t38_43(s:ints) -> ints =
  // 38: invalid metadata.namespace: BAD -> err 9
  let a0 = wr_pod(s) in
  let a1 = wr_sp(a0, 47, 2) in
  let a2 = wr_str4(a1, 49, 110, 97, 109, 101) in
  let a3 = wr_str4(a2, 53, 115, 112, 97, 99) in
  let a4 = wr_str4(a3, 57, 101, 58, 32, 66) in
  let a5 = w(a4, 61, 65) in let a6 = w(a5, 62, 68) in let a7 = w(a6, 63, 10) in
  let a8 = rec_res(a7, 38, 64, 9) in
  // 39: malformed top-level line (no colon) -> err 10
  let b0 = wr_pod(a8) in
  let b1 = w(b0, 47, 120) in let b2 = w(b1, 48, 121) in let b3 = w(b2, 49, 10) in
  let b4 = rec_res(b3, 39, 50, 10) in
  // 40: duplicate top-level kind: -> err 11
  let c0 = wr_pod(b4) in
  let c1 = wr_kind_pfx(c0, 47) in let c2 = wr_str4(c1, 53, 80, 111, 100, 10) in
  let c3 = rec_res(c2, 40, 57, 11) in
  // 41: duplicate top-level apiVersion: -> err 11
  let d0 = wr_pod(c3) in let d1 = wr_api(d0, 47, 0) in
  let d2 = rec_res(d1, 41, 62, 11) in
  // 42: unknown top-level key foo: -> err 12
  let e0 = wr_pod(d2) in
  let e1 = wr_str4(e0, 47, 102, 111, 111, 58) in let e2 = w(e1, 51, 10) in
  let e3 = rec_res(e2, 42, 52, 12) in
  // 43: unknown top-level key bar: -> err 12
  let f0 = wr_pod(e3) in
  let f1 = wr_str4(f0, 47, 98, 97, 114, 58) in let f2 = w(f1, 51, 10) in
  rec_res(f2, 43, 52, 12);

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
  let s0 = t00_05(s) in
  let s1 = t06_11(s0) in
  let s2 = t12_19(s1) in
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
  let u6 = w(u5, 16006, 4929619) in
  let u7 = iterate(sum_step, 44, u6) in
  let passed = r(u7, 16001) in
  w(u7, 16000, passed == 44 ? 1 : 0);
