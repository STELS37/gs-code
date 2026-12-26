// Docker Compose / Compose Spec YAML subset validator in pure GS (zero-libc ELF64)
// Validates printable ASCII LF/CRLF YAML with `#` comments and spaces-only indentation:
//   - Allowed top-level keys: version, name, services, volumes, networks, configs, secrets
//   - Rejects duplicate (err=11) or unknown (err=12) top-level keys, missing colon (err=10)
//   - Requires top-level `services:` (err=4) with >=1 named service [A-Za-z0-9._-]+ (err=5,6)
//   - Requires each service to specify `image:` or `build:` (err=7)
//   - Validates optional `ports:` list entries: container or host:container with optional
//     /tcp or /udp suffix, port numbers in 1..65535 (err=8 range/syntax, err=9 protocol)
//   - Rejects empty doc (err=1), tab indentation (err=2), control/DEL/bare-CR bytes (err=3)
//
// Memory map (16384 ints):
//   0..511      : input document byte buffer
//   1000        : doc_len
//   1010..1016  : per-line scanner (indent, key_start, colon_pos, val_start, last_ns, line_state, prev_cr)
//   1020..1028  : parser state (section, svc_ind, prop_ind, in_ports, seen_mask,
//                               svc_cnt, cur_has_img, err, port_cnt)
//   4096..4139  : per-test pass flags (tid 0..43)
//   4200..4243  : per-test actual error codes (0=valid, 1..12=reject code)
//   16000..16006: summary (all_ok, passed, 44, first_fail, group_a_passed, group_b_ok, 0x434d50)

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn is_digit(b:int) -> int = (b >= 48 && b <= 57) ? 1 : 0;
fn is_svc_char(b:int) -> int =
  ((b >= 65 && b <= 90) || (b >= 97 && b <= 122) || (b >= 48 && b <= 57) ||
   b == 46 || b == 95 || b == 45) ? 1 : 0;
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

// Top-level key bitmask:
//   1=version, 2=name, 4=services, 8=volumes, 16=networks, 32=configs, 64=secrets, 0=unknown
fn top_key_bit(s:ints, p:int, ln:int) -> int =
  (ln == 7 && eq7(s, p, 118, 101, 114, 115, 105, 111, 110) == 1) ? 1 :
  (ln == 4 && eq4(s, p, 110, 97, 109, 101) == 1) ? 2 :
  (ln == 8 && eq8(s, p, 115, 101, 114, 118, 105, 99, 101, 115) == 1) ? 4 :
  (ln == 7 && eq7(s, p, 118, 111, 108, 117, 109, 101, 115) == 1) ? 8 :
  (ln == 8 && eq8(s, p, 110, 101, 116, 119, 111, 114, 107, 115) == 1) ? 16 :
  (ln == 7 && eq7(s, p, 99, 111, 110, 102, 105, 103, 115) == 1) ? 32 :
  (ln == 7 && eq7(s, p, 115, 101, 99, 114, 101, 116, 115) == 1) ? 64 : 0;

fn is_key_image(s:ints, p:int, ln:int) -> int =
  (ln == 5 && eq5(s, p, 105, 109, 97, 103, 101) == 1) ? 1 : 0;
fn is_key_build(s:ints, p:int, ln:int) -> int =
  (ln == 5 && eq5(s, p, 98, 117, 105, 108, 100) == 1) ? 1 : 0;
fn is_key_ports(s:ints, p:int, ln:int) -> int =
  (ln == 5 && eq5(s, p, 112, 111, 114, 116, 115) == 1) ? 1 : 0;

fn chk_svc1(s:ints, p:int, e:int) -> int =
  (p > e || is_svc_char(r(s, p)) == 1) ? 1 : 0;
fn chk_svc4(s:ints, p:int, e:int) -> int =
  (chk_svc1(s, p, e) == 1 && chk_svc1(s, p + 1, e) == 1 &&
   chk_svc1(s, p + 2, e) == 1 && chk_svc1(s, p + 3, e) == 1) ? 1 : 0;
fn is_valid_svc_name(s:ints, ks:int, kl:int) -> int =
  let e = ks + kl - 1 in
  (kl >= 1 && kl <= 16 &&
   chk_svc4(s, ks, e) == 1 && chk_svc4(s, ks + 4, e) == 1 &&
   chk_svc4(s, ks + 8, e) == 1 && chk_svc4(s, ks + 12, e) == 1) ? 1 : 0;

// Find first occurrence of byte `ch` in [p, end], else -1 (unrolled up to 20 bytes)
fn find_ch_step(s:ints, p:int, end:int, ch:int, cur:int) -> int =
  (cur >= 0 || p > end) ? cur : (r(s, p) == ch ? p : (0 - 1));
fn find_ch5(s:ints, p:int, end:int, ch:int, cur:int) -> int =
  let c1 = find_ch_step(s, p, end, ch, cur) in
  let c2 = find_ch_step(s, p + 1, end, ch, c1) in
  let c3 = find_ch_step(s, p + 2, end, ch, c2) in
  let c4 = find_ch_step(s, p + 3, end, ch, c3) in
  find_ch_step(s, p + 4, end, ch, c4);
fn find_ch20(s:ints, p:int, end:int, ch:int) -> int =
  let c1 = find_ch5(s, p, end, ch, 0 - 1) in
  let c2 = find_ch5(s, p + 5, end, ch, c1) in
  let c3 = find_ch5(s, p + 10, end, ch, c2) in
  find_ch5(s, p + 15, end, ch, c3);

// Parse unsigned decimal port number in [p, end], returns 0 if invalid or out of 1..65535
fn p_dig(s:ints, p:int, end:int, acc:int) -> int =
  p > end ? acc :
  (acc < 0 || is_digit(r(s, p)) == 0) ? (0 - 1) :
  (acc * 10 + (r(s, p) - 48));
fn parse_port(s:ints, p:int, end:int) -> int =
  let ln = end - p + 1 in
  let v1 = p_dig(s, p, end, 0) in
  let v2 = p_dig(s, p + 1, end, v1) in
  let v3 = p_dig(s, p + 2, end, v2) in
  let v4 = p_dig(s, p + 3, end, v3) in
  let v5 = p_dig(s, p + 4, end, v4) in
  (ln >= 1 && ln <= 5 && v5 >= 1 && v5 <= 65535) ? v5 : 0;

// Validate a Compose ports list item starting at ks, ending at le
// Returns 0=OK, 8=bad port/range, 9=bad protocol
fn validate_port_item(s:ints, ks:int, le:int) -> int =
  let ok_pfx = (le >= ks + 2 && r(s, ks) == 45 && r(s, ks + 1) == 32) ? 1 : 0 in
  let raw_s0 = ks + 2 in
  let raw_s1 = (raw_s0 <= le && r(s, raw_s0) == 32) ? (raw_s0 + 1) : raw_s0 in
  let bf = ok_pfx == 1 ? r(s, raw_s1) : 0 in
  let bl = ok_pfx == 1 ? r(s, le) : 0 in
  let q = (ok_pfx == 1 && ((bf == 34 && bl == 34) || (bf == 39 && bl == 39))) ? 1 : 0 in
  let ps = q == 1 ? (raw_s1 + 1) : raw_s1 in
  let pe = q == 1 ? (le - 1) : le in
  let sl = find_ch20(s, ps, pe, 47) in
  let proto_len = sl >= 0 ? (pe - sl) : 0 in
  let proto_ok = sl < 0 ? 1 :
                 (proto_len == 3 &&
                  (eq3(s, sl + 1, 116, 99, 112) == 1 ||
                   eq3(s, sl + 1, 117, 100, 112) == 1)) ? 1 : 0 in
  let num_end = sl >= 0 ? (sl - 1) : pe in
  let col = find_ch20(s, ps, num_end, 58) in
  let p1 = col >= 0 ? parse_port(s, ps, col - 1) : parse_port(s, ps, num_end) in
  let p2 = col >= 0 ? parse_port(s, col + 1, num_end) : 1 in
  (ok_pfx == 0) ? 8 :
  (proto_ok == 0) ? 9 :
  (p1 == 0 || p2 == 0) ? 8 : 0;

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
  let s4 = w(s3, 1022, 0 - 1) in
  let s5 = w(s4, 1023, 0) in
  let s6 = w(s5, 1024, 0) in
  let s7 = w(s6, 1025, 0) in
  let s8 = w(s7, 1026, 0) in
  let s9 = w(s8, 1027, 0) in
  w(s9, 1028, 0);

fn proc_top(s:ints, ks:int, cp:int) -> ints =
  let kl = cp >= 0 ? (cp - ks) : 0 in
  let sec = r(s, 1020) in
  let smask = r(s, 1024) in
  let scnt = r(s, 1025) in
  let himg = r(s, 1026) in
  let err0 = r(s, 1027) in
  let err1 = (sec == 1 && scnt > 0 && himg == 0) ? set_err(err0, 7) : err0 in
  let err2 = cp <= ks ? set_err(err1, 10) : err1 in
  let kbit = cp > ks ? top_key_bit(s, ks, kl) : 0 in
  let err3 = (cp > ks && kbit == 0) ? set_err(err2, 12) : err2 in
  let is_dup = (kbit != 0 && ((smask / kbit) % 2) == 1) ? 1 : 0 in
  let err4 = is_dup == 1 ? set_err(err3, 11) : err3 in
  let smask1 = (kbit != 0 && is_dup == 0) ? (smask + kbit) : smask in
  let sec1 = kbit == 4 ? 1 : 0 in
  let s1 = w(s, 1020, sec1) in
  let s2 = w(s1, 1023, 0) in
  let s3 = w(s2, 1024, smask1) in
  w(s3, 1027, err4);

fn proc_svc_line(s:ints, ind:int, ks:int, cp:int, le:int) -> ints =
  let si0 = r(s, 1021) in
  let si = si0 < 0 ? ind : si0 in
  let pi0 = r(s, 1022) in
  let inp0 = r(s, 1023) in
  let scnt0 = r(s, 1025) in
  let himg0 = r(s, 1026) in
  let err0 = r(s, 1027) in
  let pcnt0 = r(s, 1028) in
  let kl = cp >= 0 ? (cp - ks) : 0 in
  let is_svc = ind == si ? 1 : 0 in
  let is_prop = ind > si ? 1 : 0 in
  let is_list = (is_prop == 1 && inp0 == 1 && le >= ks + 1 && r(s, ks) == 45 && r(s, ks + 1) == 32) ? 1 : 0 in
  let err1 = (is_svc == 1 && scnt0 > 0 && himg0 == 0) ? set_err(err0, 7) : err0 in
  let name_ok = (is_svc == 1 && cp > ks) ? is_valid_svc_name(s, ks, kl) : 0 in
  let err2 = (is_svc == 1 && (cp <= ks || name_ok == 0)) ? set_err(err1, 6) : err1 in
  let scnt1 = (is_svc == 1 && cp > ks && name_ok == 1) ? (scnt0 + 1) : scnt0 in
  let pi1 = (is_svc == 1 && cp > ks && name_ok == 1) ? (0 - 1) :
            (is_prop == 1 && is_list == 0 && pi0 < 0) ? ind : pi0 in
  let is_pk = (is_prop == 1 && is_list == 0 && ind == pi1 && cp > ks) ? 1 : 0 in
  let k_img = is_pk == 1 ? is_key_image(s, ks, kl) : 0 in
  let k_bld = is_pk == 1 ? is_key_build(s, ks, kl) : 0 in
  let k_prt = is_pk == 1 ? is_key_ports(s, ks, kl) : 0 in
  let himg1 = (is_svc == 1 && cp > ks && name_ok == 1) ? 0 :
              (k_img == 1 || k_bld == 1) ? 1 : himg0 in
  let inp1 = is_svc == 1 ? 0 :
             is_list == 1 ? 1 :
             is_pk == 1 ? k_prt : inp0 in
  let pe = is_list == 1 ? validate_port_item(s, ks, le) : 0 in
  let err3 = pe != 0 ? set_err(err2, pe) : err2 in
  let pcnt1 = (is_list == 1 && pe == 0) ? (pcnt0 + 1) : pcnt0 in
  let s1 = w(s, 1021, si) in
  let s2 = w(s1, 1022, pi1) in
  let s3 = w(s2, 1023, inp1) in
  let s4 = w(s3, 1025, scnt1) in
  let s5 = w(s4, 1026, himg1) in
  let s6 = w(s5, 1027, err3) in
  w(s6, 1028, pcnt1);

fn finish_line(s:ints) -> ints =
  let lst = r(s, 1015) in
  let ind = r(s, 1010) in
  let ks = r(s, 1011) in
  let cp = r(s, 1012) in
  let le = r(s, 1014) in
  let sec = r(s, 1020) in
  let s1 = (lst == 1 && ind == 0) ? proc_top(s, ks, cp) :
           (lst == 1 && ind > 0 && sec == 1) ? proc_svc_line(s, ind, ks, cp, le) : s in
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
  let err0 = r(s, 1027) in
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
  let s1 = w(s, 1027, err3) in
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
  let smask = r(s, 1024) in
  let scnt = r(s, 1025) in
  let himg = r(s, 1026) in
  let err0 = r(s, 1027) in
  let e1 = ln <= 0 ? set_err(err0, 1) : err0 in
  let e2 = pcr == 1 ? set_err(e1, 3) : e1 in
  let has_svcs = ((smask / 4) % 2) == 1 ? 1 : 0 in
  let e3 = (e2 == 0 && has_svcs == 0) ? 4 : e2 in
  let e4 = (e3 == 0 && scnt == 0) ? 5 : e3 in
  (e4 == 0 && himg == 0) ? 7 : e4;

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
  let s4 = n >= 4 ? w(s3, p + 3, 32) : s3 in
  let s5 = n >= 5 ? w(s4, p + 4, 32) : s4 in
  n >= 6 ? w(s5, p + 5, 32) : s5;

fn wr_eol(s:ints, p:int, crlf:int) -> ints =
  let s1 = crlf == 1 ? w(s, p, 13) : s in
  let p2 = crlf == 1 ? (p + 1) : p in
  w(s1, p2, 10);

fn wr_svcs_h(s:ints, p:int, crlf:int) -> ints =
  let s1 = w(s, p, 115) in let s2 = w(s1, p + 1, 101) in
  let s3 = w(s2, p + 2, 114) in let s4 = w(s3, p + 3, 118) in
  let s5 = w(s4, p + 4, 105) in let s6 = w(s5, p + 5, 99) in
  let s7 = w(s6, p + 6, 101) in let s8 = w(s7, p + 7, 115) in
  let s9 = w(s8, p + 8, 58) in wr_eol(s9, p + 9, crlf);

fn wr_web(s:ints, p:int, ind:int, crlf:int) -> ints =
  let s0 = wr_sp(s, p, ind) in let q = p + ind in
  let s1 = w(s0, q, 119) in let s2 = w(s1, q + 1, 101) in
  let s3 = w(s2, q + 2, 98) in let s4 = w(s3, q + 3, 58) in
  wr_eol(s4, q + 4, crlf);

fn wr_img(s:ints, p:int, ind:int, crlf:int) -> ints =
  let s0 = wr_sp(s, p, ind) in let q = p + ind in
  let s1 = w(s0, q, 105) in let s2 = w(s1, q + 1, 109) in
  let s3 = w(s2, q + 2, 97) in let s4 = w(s3, q + 3, 103) in
  let s5 = w(s4, q + 4, 101) in let s6 = w(s5, q + 5, 58) in
  let s7 = w(s6, q + 6, 32) in let s8 = w(s7, q + 7, 110) in
  let s9 = w(s8, q + 8, 103) in wr_eol(s9, q + 9, crlf);

fn wr_bld(s:ints, p:int, ind:int) -> ints =
  let s0 = wr_sp(s, p, ind) in let q = p + ind in
  let s1 = w(s0, q, 98) in let s2 = w(s1, q + 1, 117) in
  let s3 = w(s2, q + 2, 105) in let s4 = w(s3, q + 3, 108) in
  let s5 = w(s4, q + 4, 100) in let s6 = w(s5, q + 5, 58) in
  let s7 = w(s6, q + 6, 32) in let s8 = w(s7, q + 7, 46) in
  w(s8, q + 8, 10);

fn wr_ports_h(s:ints, p:int, ind:int) -> ints =
  let s0 = wr_sp(s, p, ind) in let q = p + ind in
  let s1 = w(s0, q, 112) in let s2 = w(s1, q + 1, 111) in
  let s3 = w(s2, q + 2, 114) in let s4 = w(s3, q + 3, 116) in
  let s5 = w(s4, q + 4, 115) in let s6 = w(s5, q + 5, 58) in
  w(s6, q + 6, 10);

fn wr_ver(s:ints, p:int) -> ints =
  let s1 = w(s, p, 118) in let s2 = w(s1, p + 1, 101) in
  let s3 = w(s2, p + 2, 114) in let s4 = w(s3, p + 3, 115) in
  let s5 = w(s4, p + 4, 105) in let s6 = w(s5, p + 5, 111) in
  let s7 = w(s6, p + 6, 110) in let s8 = w(s7, p + 7, 58) in
  let s9 = w(s8, p + 8, 32) in let s10 = w(s9, p + 9, 34) in
  let s11 = w(s10, p + 10, 51) in let s12 = w(s11, p + 11, 34) in
  w(s12, p + 12, 10);

fn wr_name(s:ints, p:int) -> ints =
  let s1 = w(s, p, 110) in let s2 = w(s1, p + 1, 97) in
  let s3 = w(s2, p + 2, 109) in let s4 = w(s3, p + 3, 101) in
  let s5 = w(s4, p + 4, 58) in let s6 = w(s5, p + 5, 32) in
  let s7 = w(s6, p + 6, 115) in w(s7, p + 7, 10);

fn wr_vol(s:ints, p:int) -> ints =
  let s1 = w(s, p, 118) in let s2 = w(s1, p + 1, 111) in
  let s3 = w(s2, p + 2, 108) in let s4 = w(s3, p + 3, 117) in
  let s5 = w(s4, p + 4, 109) in let s6 = w(s5, p + 5, 101) in
  let s7 = w(s6, p + 6, 115) in let s8 = w(s7, p + 7, 58) in
  w(s8, p + 8, 10);

fn wr_net(s:ints, p:int) -> ints =
  let s1 = w(s, p, 110) in let s2 = w(s1, p + 1, 101) in
  let s3 = w(s2, p + 2, 116) in let s4 = w(s3, p + 3, 119) in
  let s5 = w(s4, p + 4, 111) in let s6 = w(s5, p + 5, 114) in
  let s7 = w(s6, p + 6, 107) in let s8 = w(s7, p + 7, 115) in
  let s9 = w(s8, p + 8, 58) in w(s9, p + 9, 10);

fn wr_cfg(s:ints, p:int) -> ints =
  let s1 = w(s, p, 99) in let s2 = w(s1, p + 1, 111) in
  let s3 = w(s2, p + 2, 110) in let s4 = w(s3, p + 3, 102) in
  let s5 = w(s4, p + 4, 105) in let s6 = w(s5, p + 5, 103) in
  let s7 = w(s6, p + 6, 115) in let s8 = w(s7, p + 7, 58) in
  w(s8, p + 8, 10);

fn wr_sec(s:ints, p:int) -> ints =
  let s1 = w(s, p, 115) in let s2 = w(s1, p + 1, 101) in
  let s3 = w(s2, p + 2, 99) in let s4 = w(s3, p + 3, 114) in
  let s5 = w(s4, p + 4, 101) in let s6 = w(s5, p + 5, 116) in
  let s7 = w(s6, p + 6, 115) in let s8 = w(s7, p + 7, 58) in
  w(s8, p + 8, 10);

// Minimal base: "services:\n" (10) + "  web:\n" (7) + "    image: ng\n" (14) = 31 bytes
fn wr_base(s:ints) -> ints =
  let s1 = wr_svcs_h(s, 0, 0) in
  let s2 = wr_web(s1, 10, 2, 0) in
  wr_img(s2, 17, 4, 0);

// Write "      - " (8 bytes) at p
fn wr_p_pfx(s:ints, p:int) -> ints =
  let s0 = wr_sp(s, p, 6) in
  let s1 = w(s0, p + 6, 45) in
  w(s1, p + 7, 32);

// Base + "    ports:\n" (11) at 31..42
fn wr_base_p(s:ints) -> ints =
  let s1 = wr_base(s) in
  wr_ports_h(s1, 31, 4);

fn t00_04(s:ints) -> ints =
  // 0: minimal image
  let a0 = wr_base(s) in
  let a1 = rec_res(a0, 0, 31, 0) in
  // 1: minimal build
  let b0 = wr_svcs_h(a1, 0, 0) in
  let b1 = wr_web(b0, 10, 2, 0) in
  let b2 = wr_bld(b1, 17, 4) in
  let b3 = rec_res(b2, 1, 30, 0) in
  // 2: version + services
  let c0 = wr_ver(b3, 0) in
  let c1 = wr_svcs_h(c0, 13, 0) in
  let c2 = wr_web(c1, 23, 2, 0) in
  let c3 = wr_img(c2, 30, 4, 0) in
  let c4 = rec_res(c3, 2, 44, 0) in
  // 3: name + services
  let d0 = wr_name(c4, 0) in
  let d1 = wr_svcs_h(d0, 8, 0) in
  let d2 = wr_web(d1, 18, 2, 0) in
  let d3 = wr_img(d2, 25, 4, 0) in
  let d4 = rec_res(d3, 3, 39, 0) in
  // 4: all allowed top-level sections
  let e0 = wr_base(d4) in
  let e1 = wr_vol(e0, 31) in
  let e2 = wr_net(e1, 40) in
  let e3 = wr_cfg(e2, 50) in
  let e4 = wr_sec(e3, 59) in
  rec_res(e4, 4, 68, 0);

fn t05_09(s:ints) -> ints =
  // 5: port "80"
  let a0 = wr_base_p(s) in let a1 = wr_p_pfx(a0, 42) in
  let a2 = w(a1, 50, 34) in let a3 = w(a2, 51, 56) in let a4 = w(a3, 52, 48) in
  let a5 = w(a4, 53, 34) in let a6 = w(a5, 54, 10) in
  let a7 = rec_res(a6, 5, 55, 0) in
  // 6: port "8080:80"
  let b0 = wr_base_p(a7) in let b1 = wr_p_pfx(b0, 42) in
  let b2 = w(b1, 50, 34) in let b3 = w(b2, 51, 56) in let b4 = w(b3, 52, 48) in
  let b5 = w(b4, 53, 56) in let b6 = w(b5, 54, 48) in let b7 = w(b6, 55, 58) in
  let b8 = w(b7, 56, 56) in let b9 = w(b8, 57, 48) in let b10 = w(b9, 58, 34) in
  let b11 = w(b10, 59, 10) in
  let b12 = rec_res(b11, 6, 60, 0) in
  // 7: port "443:443/tcp"
  let c0 = wr_base_p(b12) in let c1 = wr_p_pfx(c0, 42) in
  let c2 = w(c1, 50, 52) in let c3 = w(c2, 51, 52) in let c4 = w(c3, 52, 51) in
  let c5 = w(c4, 53, 58) in let c6 = w(c5, 54, 52) in let c7 = w(c6, 55, 52) in
  let c8 = w(c7, 56, 51) in let c9 = w(c8, 57, 47) in let c10 = w(c9, 58, 116) in
  let c11 = w(c10, 59, 99) in let c12 = w(c11, 60, 112) in let c13 = w(c12, 61, 10) in
  let c14 = rec_res(c13, 7, 62, 0) in
  // 8: port "53:53/udp"
  let d0 = wr_base_p(c14) in let d1 = wr_p_pfx(d0, 42) in
  let d2 = w(d1, 50, 53) in let d3 = w(d2, 51, 51) in let d4 = w(d3, 52, 58) in
  let d5 = w(d4, 53, 53) in let d6 = w(d5, 54, 51) in let d7 = w(d6, 55, 47) in
  let d8 = w(d7, 56, 117) in let d9 = w(d8, 57, 100) in let d10 = w(d9, 58, 112) in
  let d11 = w(d10, 59, 10) in
  let d12 = rec_res(d11, 8, 60, 0) in
  // 9: boundary port 65535:1
  let e0 = wr_base_p(d12) in let e1 = wr_p_pfx(e0, 42) in
  let e2 = w(e1, 50, 54) in let e3 = w(e2, 51, 53) in let e4 = w(e3, 52, 53) in
  let e5 = w(e4, 53, 51) in let e6 = w(e5, 54, 53) in let e7 = w(e6, 55, 58) in
  let e8 = w(e7, 56, 49) in let e9 = w(e8, 57, 10) in
  rec_res(e9, 9, 58, 0);

fn t10_14(s:ints) -> ints =
  // 10: unquoted port 80
  let a0 = wr_base_p(s) in let a1 = wr_p_pfx(a0, 42) in
  let a2 = w(a1, 50, 56) in let a3 = w(a2, 51, 48) in let a4 = w(a3, 52, 10) in
  let a5 = rec_res(a4, 10, 53, 0) in
  // 11: single-quoted port '80/tcp'
  let b0 = wr_base_p(a5) in let b1 = wr_p_pfx(b0, 42) in
  let b2 = w(b1, 50, 39) in let b3 = w(b2, 51, 56) in let b4 = w(b3, 52, 48) in
  let b5 = w(b4, 53, 47) in let b6 = w(b5, 54, 116) in let b7 = w(b6, 55, 99) in
  let b8 = w(b7, 56, 112) in let b9 = w(b8, 57, 39) in let b10 = w(b9, 58, 10) in
  let b11 = rec_res(b10, 11, 59, 0) in
  // 12: multiple ports under one service
  let c0 = wr_base_p(b11) in let c1 = wr_p_pfx(c0, 42) in
  let c2 = w(c1, 50, 56) in let c3 = w(c2, 51, 48) in let c4 = w(c3, 52, 10) in
  let c5 = wr_p_pfx(c4, 53) in
  let c6 = w(c5, 61, 52) in let c7 = w(c6, 62, 52) in let c8 = w(c7, 63, 51) in
  let c9 = w(c8, 64, 10) in
  let c10 = rec_res(c9, 12, 65, 0) in
  // 13: CRLF throughout (11 + 8 + 15 = 34)
  let d0 = wr_svcs_h(c10, 0, 1) in
  let d1 = wr_web(d0, 11, 2, 1) in
  let d2 = wr_img(d1, 19, 4, 1) in
  let d3 = rec_res(d2, 13, 34, 0) in
  // 14: 4-space indentation
  let e0 = wr_svcs_h(d3, 0, 0) in
  let e1 = wr_web(e0, 10, 4, 0) in
  let e2 = wr_img(e1, 19, 6, 0) in
  rec_res(e2, 14, 35, 0);

fn t15_19(s:ints) -> ints =
  // 15: comment + blank line
  let a0 = w(s, 0, 35) in let a1 = w(a0, 1, 32) in let a2 = w(a1, 2, 99) in let a3 = w(a2, 3, 10) in
  let a4 = w(a3, 4, 10) in
  let a5 = wr_svcs_h(a4, 5, 0) in
  let a6 = wr_web(a5, 15, 2, 0) in
  let a7 = wr_img(a6, 22, 4, 0) in
  let a8 = rec_res(a7, 15, 36, 0) in
  // 16: multiple services (web with image, app with build)
  let b0 = wr_base(a8) in
  let b1 = wr_web(b0, 31, 2, 0) in let b2 = w(b1, 33, 97) in let b3 = w(b2, 34, 112) in let b4 = w(b3, 35, 112) in
  let b5 = wr_bld(b4, 38, 4) in
  let b6 = rec_res(b5, 16, 51, 0) in
  // 17: service name with . _ - digits: "a_1-b.2:"
  let c0 = wr_svcs_h(b6, 0, 0) in
  let c1 = wr_sp(c0, 10, 2) in
  let c2 = w(c1, 12, 97) in let c3 = w(c2, 13, 95) in let c4 = w(c3, 14, 49) in
  let c5 = w(c4, 15, 45) in let c6 = w(c5, 16, 98) in let c7 = w(c6, 17, 46) in
  let c8 = w(c7, 18, 50) in let c9 = w(c8, 19, 58) in let c10 = w(c9, 20, 10) in
  let c11 = wr_img(c10, 21, 4, 0) in
  let c12 = rec_res(c11, 17, 35, 0) in
  // 18: services before volumes and networks
  let d0 = wr_base(c12) in
  let d1 = wr_vol(d0, 31) in
  let d2 = wr_net(d1, 40) in
  let d3 = rec_res(d2, 18, 50, 0) in
  // 19: no trailing newline at EOF
  let e0 = wr_base(d3) in
  rec_res(e0, 19, 30, 0);

fn t20_25(s:ints) -> ints =
  // 20: empty doc -> err 1
  let a0 = rec_res(s, 20, 0, 1) in
  // 21: tab indent before web: -> err 2
  let b0 = wr_base(a0) in let b1 = w(b0, 10, 9) in
  let b2 = rec_res(b1, 21, 31, 2) in
  // 22: tab indent before image: -> err 2
  let c0 = wr_base(b2) in let c1 = w(c0, 17, 9) in
  let c2 = rec_res(c1, 22, 31, 2) in
  // 23: control byte 0x01 -> err 3
  let d0 = wr_base(c2) in let d1 = w(d0, 28, 1) in
  let d2 = rec_res(d1, 23, 31, 3) in
  // 24: DEL byte 0x7F -> err 3
  let e0 = wr_base(d2) in let e1 = w(e0, 28, 127) in
  let e2 = rec_res(e1, 24, 31, 3) in
  // 25: bare CR -> err 3
  let f0 = wr_base(e2) in let f1 = w(f0, 28, 13) in
  rec_res(f1, 25, 31, 3);

fn t26_31(s:ints) -> ints =
  // 26: missing services (only version) -> err 4
  let a0 = wr_ver(s, 0) in
  let a1 = rec_res(a0, 26, 13, 4) in
  // 27: missing services (volumes + networks) -> err 4
  let b0 = wr_vol(a1, 0) in let b1 = wr_net(b0, 9) in
  let b2 = rec_res(b1, 27, 19, 4) in
  // 28: empty services: -> err 5
  let c0 = wr_svcs_h(b2, 0, 0) in
  let c1 = rec_res(c0, 28, 10, 5) in
  // 29: invalid service name "w!b:" -> err 6
  let d0 = wr_base(c1) in let d1 = w(d0, 13, 33) in
  let d2 = rec_res(d1, 29, 31, 6) in
  // 30: invalid service name "w/b:" -> err 6
  let e0 = wr_base(d2) in let e1 = w(e0, 13, 47) in
  let e2 = rec_res(e1, 30, 31, 6) in
  // 31: service missing both image and build -> err 7
  let f0 = wr_svcs_h(e2, 0, 0) in
  let f1 = wr_web(f0, 10, 2, 0) in
  rec_res(f1, 31, 17, 7);

fn t32_37(s:ints) -> ints =
  // 32: second service missing image & build -> err 7
  let a0 = wr_base(s) in
  let a1 = wr_web(a0, 31, 2, 0) in let a2 = w(a1, 33, 97) in
  let a3 = rec_res(a2, 32, 38, 7) in
  // 33: port 0 -> err 8
  let b0 = wr_base_p(a3) in let b1 = wr_p_pfx(b0, 42) in
  let b2 = w(b1, 50, 48) in let b3 = w(b2, 51, 10) in
  let b4 = rec_res(b3, 33, 52, 8) in
  // 34: port 0:80 -> err 8
  let c0 = wr_base_p(b4) in let c1 = wr_p_pfx(c0, 42) in
  let c2 = w(c1, 50, 48) in let c3 = w(c2, 51, 58) in
  let c4 = w(c3, 52, 56) in let c5 = w(c4, 53, 48) in let c6 = w(c5, 54, 10) in
  let c7 = rec_res(c6, 34, 55, 8) in
  // 35: port 65536 -> err 8
  let d0 = wr_base_p(c7) in let d1 = wr_p_pfx(d0, 42) in
  let d2 = w(d1, 50, 54) in let d3 = w(d2, 51, 53) in let d4 = w(d3, 52, 53) in
  let d5 = w(d4, 53, 51) in let d6 = w(d5, 54, 54) in let d7 = w(d6, 55, 10) in
  let d8 = rec_res(d7, 35, 56, 8) in
  // 36: port 80:70000 -> err 8
  let e0 = wr_base_p(d8) in let e1 = wr_p_pfx(e0, 42) in
  let e2 = w(e1, 50, 56) in let e3 = w(e2, 51, 48) in let e4 = w(e3, 52, 58) in
  let e5 = w(e4, 53, 55) in let e6 = w(e5, 54, 48) in let e7 = w(e6, 55, 48) in
  let e8 = w(e7, 56, 48) in let e9 = w(e8, 57, 48) in let e10 = w(e9, 58, 10) in
  let e11 = rec_res(e10, 36, 59, 8) in
  // 37: non-numeric port abc:80 -> err 8
  let f0 = wr_base_p(e11) in let f1 = wr_p_pfx(f0, 42) in
  let f2 = w(f1, 50, 97) in let f3 = w(f2, 51, 98) in let f4 = w(f3, 52, 99) in
  let f5 = w(f4, 53, 58) in let f6 = w(f5, 54, 56) in let f7 = w(f6, 55, 48) in
  let f8 = w(f7, 56, 10) in
  rec_res(f8, 37, 57, 8);

fn t38_43(s:ints) -> ints =
  // 38: bad protocol 80:80/sct -> err 9
  let a0 = wr_base_p(s) in let a1 = wr_p_pfx(a0, 42) in
  let a2 = w(a1, 50, 56) in let a3 = w(a2, 51, 48) in let a4 = w(a3, 52, 58) in
  let a5 = w(a4, 53, 56) in let a6 = w(a5, 54, 48) in let a7 = w(a6, 55, 47) in
  let a8 = w(a7, 56, 115) in let a9 = w(a8, 57, 99) in let a10 = w(a9, 58, 116) in
  let a11 = w(a10, 59, 10) in
  let a12 = rec_res(a11, 38, 60, 9) in
  // 39: malformed top-level line (no colon) -> err 10
  let b0 = wr_base(a12) in
  let b1 = w(b0, 31, 120) in let b2 = w(b1, 32, 121) in let b3 = w(b2, 33, 10) in
  let b4 = rec_res(b3, 39, 34, 10) in
  // 40: duplicate top-level services: -> err 11
  let c0 = wr_base(b4) in
  let c1 = wr_svcs_h(c0, 31, 0) in
  let c2 = rec_res(c1, 40, 41, 11) in
  // 41: duplicate top-level version: -> err 11
  let d0 = wr_ver(c2, 0) in
  let d1 = wr_ver(d0, 13) in
  let d2 = wr_svcs_h(d1, 26, 0) in
  let d3 = wr_web(d2, 36, 2, 0) in
  let d4 = wr_img(d3, 43, 4, 0) in
  let d5 = rec_res(d4, 41, 57, 11) in
  // 42: unknown top-level key "foo:" -> err 12
  let e0 = wr_base(d5) in
  let e1 = w(e0, 31, 102) in let e2 = w(e1, 32, 111) in let e3 = w(e2, 33, 111) in
  let e4 = w(e3, 34, 58) in let e5 = w(e4, 35, 10) in
  let e6 = rec_res(e5, 42, 36, 12) in
  // 43: unknown top-level key "bar:" -> err 12
  let f0 = wr_base(e6) in
  let f1 = w(f0, 31, 98) in let f2 = w(f1, 32, 97) in let f3 = w(f2, 33, 114) in
  let f4 = w(f3, 34, 58) in let f5 = w(f4, 35, 10) in
  rec_res(f5, 43, 36, 12);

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
  let s0 = t00_04(s) in
  let s1 = t05_09(s0) in
  let s2 = t10_14(s1) in
  let s3 = t15_19(s2) in
  let s4 = t20_25(s3) in
  let s5 = t26_31(s4) in
  let s6 = t32_37(s5) in
  let s7 = t38_43(s6) in
  let u0 = w(s7, 16000, 0) in
  let u1 = w(u0, 16001, 0) in
  let u2 = w(u1, 16002, 44) in
  let u3 = w(u2, 16003, 0) in
  let u4 = w(u3, 16004, 0) in
  let u5 = w(u4, 16005, 1) in
  let u6 = w(u5, 16006, 4410704) in
  let u7 = iterate(sum_step, 44, u6) in
  let passed = r(u7, 16001) in
  w(u7, 16000, passed == 44 ? 1 : 0);
