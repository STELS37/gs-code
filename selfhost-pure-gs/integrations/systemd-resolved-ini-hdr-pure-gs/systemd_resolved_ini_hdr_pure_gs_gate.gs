// systemd_resolved_ini_hdr_pure_gs_gate.gs
// systemd-resolved /etc/systemd/resolved.conf INI validator in pure GS zero-libc ELF64.
//
// Slot map:
//   0: magic 0x52534c56 ("RSLV") = 1381190742
//   1: PASS count
//   2: FAIL count
//   3: TOTAL count
//   4: ALL_OK (1 iff FAIL==0 && PASS==TOTAL && TOTAL>=44)
//   100: ok (1=valid, 0=error)
//   101: err (0=OK, 1=empty, 2=ctrl, 3=oversized, 4=bad_section, 5=bad_key,
//             6=dup_key, 7=empty_val, 8=bad_ipv4, 9=bad_domain, 10=bad_enum)
//   102: saw_resolve (0/1)
//   103: key_count
//   104: line_mode (0=start, 1=comment, 2=section, 3=key, 4=val, 5=saw_cr)
//   105: tok_len
//   106: cur_key (1=DNS, 2=FallbackDNS, 3=Domains, 4=DNSSEC, 5=DNSOverTLS,
//                 6=MulticastDNS, 7=LLMNR, 8=Cache, 9=DNSStubListener)
//   107: val_items (count of space-separated items seen for current key)
//   108: in_tok (0/1)
//   109: key_mask_bits (9 flags stored individually at 110..118)
//   110..118: seen flag for key 1..9
//   120..135: streaming token validation state
//   200..263: token buffer (max 64 bytes)
//   300..343: per-vector pass flag (1=PASS, 0=FAIL)
//   400..443: per-vector actual err_code
//   500..755: input byte buffer (max 256 bytes)

fn gi(s: ints, idx: int) -> int = ints_get(s, idx, 0);
fn si(s: ints, idx: int, v: int) -> ints = ints_set(s, idx, v);
fn gb(s: ints, off: int) -> int = ints_get(s, 500 + off, 0);
fn gt(s: ints, off: int) -> int = ints_get(s, 200 + off, 0);

fn is_ws(c: int) -> int = (c == 32 || c == 9) ? 1 : 0;
fn is_digit(c: int) -> int = (c >= 48 && c <= 57) ? 1 : 0;
fn is_alpha(c: int) -> int = ((c >= 97 && c <= 122) || (c >= 65 && c <= 90)) ? 1 : 0;
fn is_alnum(c: int) -> int = (is_alpha(c) == 1 || is_digit(c) == 1) ? 1 : 0;
fn is_dom_ch(c: int) -> int = (is_alnum(c) == 1 || c == 46 || c == 45) ? 1 : 0;
fn is_ctrl_bad(c: int) -> int =
    (c == 9 || c == 10 || c == 13) ? 0 : ((c < 32 || c >= 127) ? 1 : 0);

fn fail_s(s: ints, code: int) -> ints =
    let s1 = si(s, 100, 0) in
    let prev = gi(s1, 101) in
    (prev == 0) ? si(s1, 101, code) : s1;

fn m2(s: ints, o: int, a: int, b: int) -> int = (gt(s, o) == a && gt(s, o + 1) == b) ? 1 : 0;
fn m3(s: ints, o: int, a: int, b: int, c: int) -> int = (m2(s, o, a, b) == 1 && gt(s, o + 2) == c) ? 1 : 0;
fn m4(s: ints, o: int, a: int, b: int, c: int, d: int) -> int = (m2(s, o, a, b) == 1 && m2(s, o + 2, c, d) == 1) ? 1 : 0;
fn m5(s: ints, n: int, a: int, b: int, c: int, d: int, e: int) -> int =
    (n == 5 && m4(s, 0, a, b, c, d) == 1 && gt(s, 4) == e) ? 1 : 0;
fn m6(s: ints, o: int, a: int, b: int, c: int, d: int, e: int, f: int) -> int =
    (m4(s, o, a, b, c, d) == 1 && m2(s, o + 4, e, f) == 1) ? 1 : 0;
fn m7(s: ints, n: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
    (n == 7 && m6(s, 0, a, b, c, d, e, f) == 1 && gt(s, 6) == g) ? 1 : 0;
fn m8(s: ints, o: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int, h: int) -> int =
    (m4(s, o, a, b, c, d) == 1 && m4(s, o + 4, e, f, g, h) == 1) ? 1 : 0;

// Section matcher: "[Resolve]" (9)
fn is_sec_resolve(s: ints, n: int) -> int =
    (n == 9 && m8(s, 0, 91, 82, 101, 115, 111, 108, 118, 101) == 1 && gt(s, 8) == 93) ? 1 : 0;

// Key matchers
fn k_dns(s: ints, n: int) -> int = (n == 3 && m3(s, 0, 68, 78, 83) == 1) ? 1 : 0;
fn k_fallbackdns(s: ints, n: int) -> int =
    (n == 11 && m8(s, 0, 70, 97, 108, 108, 98, 97, 99, 107) == 1 && m3(s, 8, 68, 78, 83) == 1) ? 1 : 0;
fn k_domains(s: ints, n: int) -> int = m7(s, n, 68, 111, 109, 97, 105, 110, 115);
fn k_dnssec(s: ints, n: int) -> int = (n == 6 && m6(s, 0, 68, 78, 83, 83, 69, 67) == 1) ? 1 : 0;
fn k_dnsovertls(s: ints, n: int) -> int =
    (n == 10 && m8(s, 0, 68, 78, 83, 79, 118, 101, 114, 84) == 1 && m2(s, 8, 76, 83) == 1) ? 1 : 0;
fn k_mdns(s: ints, n: int) -> int =
    (n == 12 && m8(s, 0, 77, 117, 108, 116, 105, 99, 97, 115) == 1 && m4(s, 8, 116, 68, 78, 83) == 1) ? 1 : 0;
fn k_llmnr(s: ints, n: int) -> int = m5(s, n, 76, 76, 77, 78, 82);
fn k_cache(s: ints, n: int) -> int = m5(s, n, 67, 97, 99, 104, 101);
fn k_stub(s: ints, n: int) -> int =
    (n == 15 && m8(s, 0, 68, 78, 83, 83, 116, 117, 98, 76) == 1 &&
     m6(s, 8, 105, 115, 116, 101, 110, 101) == 1 && gt(s, 14) == 114) ? 1 : 0;

// Enum matchers
fn e_yes(s: ints, n: int) -> int = (n == 3 && m3(s, 0, 121, 101, 115) == 1) ? 1 : 0;
fn e_no(s: ints, n: int) -> int = (n == 2 && m2(s, 0, 110, 111) == 1) ? 1 : 0;
fn e_yn(s: ints, n: int) -> int = (e_yes(s, n) == 1 || e_no(s, n) == 1) ? 1 : 0;
fn e_allow_down(s: ints, n: int) -> int =
    (n == 15 && m8(s, 0, 97, 108, 108, 111, 119, 45, 100, 111) == 1 &&
     m6(s, 8, 119, 110, 103, 114, 97, 100) == 1 && gt(s, 14) == 101) ? 1 : 0;
fn e_opp(s: ints, n: int) -> int =
    (n == 13 && m8(s, 0, 111, 112, 112, 111, 114, 116, 117, 110) == 1 &&
     m4(s, 8, 105, 115, 116, 105) == 1 && gt(s, 12) == 99) ? 1 : 0;
fn e_resolve(s: ints, n: int) -> int = m7(s, n, 114, 101, 115, 111, 108, 118, 101);
fn e_noneg(s: ints, n: int) -> int =
    (n == 11 && m8(s, 0, 110, 111, 45, 110, 101, 103, 97, 116) == 1 && m3(s, 8, 105, 118, 101) == 1) ? 1 : 0;
fn e_udp(s: ints, n: int) -> int = (n == 3 && m3(s, 0, 117, 100, 112) == 1) ? 1 : 0;
fn e_tcp(s: ints, n: int) -> int = (n == 3 && m3(s, 0, 116, 99, 112) == 1) ? 1 : 0;

fn check_ipv4_ok(s: ints) -> int =
    (gi(s, 130) == 0 && gi(s, 120) == 1 && gi(s, 123) == 3 &&
     gi(s, 122) >= 1 && gi(s, 122) <= 3 && gi(s, 121) <= 255 && gi(s, 124) == 0) ? 1 : 0;

fn check_dom_ok(s: ints, n: int) -> int =
    let first = gi(s, 125) in
    let last = gi(s, 126) in
    (n >= 1 && gi(s, 130) == 0 && gi(s, 127) == 1 && gi(s, 128) == 0 &&
     gi(s, 129) >= 1 && first != 46 && first != 45 && last != 46 && last != 45 &&
     !(n == 1 && first == 126)) ? 1 : 0;

fn reset_tok(s: ints) -> ints =
    let s1 = si(s, 108, 0) in
    let s2 = si(s1, 105, 0) in
    let s3 = si(s2, 120, 1) in // ip4_ok
    let s4 = si(s3, 121, 0) in // ip4_val
    let s5 = si(s4, 122, 0) in // ip4_digs
    let s6 = si(s5, 123, 0) in // ip4_dots
    let s7 = si(s6, 124, 0) in // ip4_lead0
    let s8 = si(s7, 125, 0) in // first_ch
    let s9 = si(s8, 126, 0) in // last_ch
    let s10 = si(s9, 127, 1) in // dom_ok
    let s11 = si(s10, 128, 0) in // dom_bad_lbl
    let s12 = si(s11, 129, 0) in // dom_lbl_len
    let s13 = si(s12, 130, 0) in // overflow
    si(s13, 131, 0); // prev_ch

fn ip4_dot(s: ints) -> ints =
    let digs = gi(s, 122) in
    let dots = gi(s, 123) in
    let val = gi(s, 121) in
    let l0 = gi(s, 124) in
    let bad = (digs < 1 || digs > 3 || val > 255 || l0 != 0 || dots >= 3) ? 1 : 0 in
    let s1 = si(s, 123, dots + 1) in
    let s2 = si(s1, 121, 0) in
    let s3 = si(s2, 122, 0) in
    let s4 = si(s3, 124, 0) in
    (bad == 1) ? si(s4, 120, 0) : s4;

fn ip4_dig(s: ints, d: int) -> ints =
    let digs = gi(s, 122) in
    let val = gi(s, 121) in
    let l0 = (digs == 1 && val == 0) ? 1 : gi(s, 124) in
    let bad = (digs >= 3) ? 1 : 0 in
    let s1 = si(s, 121, val * 10 + d) in
    let s2 = si(s1, 122, digs + 1) in
    let s3 = si(s2, 124, l0) in
    (bad == 1) ? si(s3, 120, 0) : s3;

fn push_tok_ip4(s: ints, c: int) -> ints =
    (gi(s, 120) == 0) ? s :
    ((c == 46) ? ip4_dot(s) :
     ((is_digit(c) == 1) ? ip4_dig(s, c - 48) : si(s, 120, 0)));

fn push_tok_dom(s: ints, c: int, len: int) -> ints =
    let allow_tilde = (len == 0 && c == 126) ? 1 : 0 in
    let dok = (is_dom_ch(c) == 1 || allow_tilde == 1) ? gi(s, 127) : 0 in
    let ll = gi(s, 129) in
    let prev = gi(s, 131) in
    let bad_lbl = (c == 46 && (ll < 1 || prev == 45)) ? 1 : gi(s, 128) in
    let nll = (c == 46 || allow_tilde == 1) ? 0 : (ll + 1) in
    let s1 = si(s, 127, dok) in
    let s2 = si(s1, 128, bad_lbl) in
    si(s2, 129, nll);

fn store_tok_byte(s: ints, len: int, c: int) -> ints =
    (len < 64) ? si(s, 200 + len, c) : si(s, 130, 1);

fn push_tok_char(s: ints, c: int) -> ints =
    let in_t = gi(s, 108) in
    let len = gi(s, 105) in
    let first = (in_t == 0) ? c : gi(s, 125) in
    let s1 = store_tok_byte(s, len, c) in
    let s2 = si(s1, 125, first) in
    let s3 = si(s2, 108, 1) in
    let s4 = si(s3, 105, len + 1) in
    let s5 = si(s4, 126, c) in
    let s6 = push_tok_ip4(s5, c) in
    let s7 = push_tok_dom(s6, c, len) in
    si(s7, 131, c);

fn finish_section(s: ints) -> ints =
    let n = gi(s, 105) in
    let seen = gi(s, 102) in
    let ok = (is_sec_resolve(s, n) == 1 && seen == 0) ? 1 : 0 in
    let s1 = (ok == 1) ? si(s, 102, 1) : fail_s(s, 4) in
    reset_tok(s1);

fn key_id(s: ints, n: int) -> int =
    (k_dns(s, n) == 1) ? 1 :
    ((k_fallbackdns(s, n) == 1) ? 2 :
     ((k_domains(s, n) == 1) ? 3 :
      ((k_dnssec(s, n) == 1) ? 4 :
       ((k_dnsovertls(s, n) == 1) ? 5 :
        ((k_mdns(s, n) == 1) ? 6 :
         ((k_llmnr(s, n) == 1) ? 7 :
          ((k_cache(s, n) == 1) ? 8 :
           ((k_stub(s, n) == 1) ? 9 : 0))))))));

fn accept_key(s: ints, kid: int) -> ints =
    let dup = gi(s, 109 + kid) in
    (dup == 1) ? fail_s(s, 6) :
    let kc = gi(s, 103) in
    let s1 = si(s, 109 + kid, 1) in
    let s2 = si(s1, 103, kc + 1) in
    let s3 = si(s2, 106, kid) in
    let s4 = si(s3, 107, 0) in
    let s5 = si(s4, 104, 4) in
    reset_tok(s5);

fn finish_key_eq(s: ints) -> ints =
    let n = gi(s, 105) in
    let sec = gi(s, 102) in
    let kid = key_id(s, n) in
    (sec == 0) ? fail_s(s, 4) :
    ((kid == 0) ? fail_s(s, 5) : accept_key(s, kid));

fn check_enum(s: ints, kid: int, n: int) -> int =
    (kid == 4) ? ((e_yn(s, n) == 1 || e_allow_down(s, n) == 1) ? 1 : 0) :
    ((kid == 5) ? ((e_yn(s, n) == 1 || e_opp(s, n) == 1) ? 1 : 0) :
     ((kid == 6 || kid == 7) ? ((e_yn(s, n) == 1 || e_resolve(s, n) == 1) ? 1 : 0) :
      ((kid == 8) ? ((e_yn(s, n) == 1 || e_noneg(s, n) == 1) ? 1 : 0) :
       ((kid == 9) ? ((e_yn(s, n) == 1 || e_udp(s, n) == 1 || e_tcp(s, n) == 1) ? 1 : 0) : 0))));

fn finish_val_tok_active(s: ints) -> ints =
    let n = gi(s, 105) in
    let kid = gi(s, 106) in
    let vc = gi(s, 107) in
    let s1 = (kid == 1 || kid == 2) ? ((check_ipv4_ok(s) == 1) ? s : fail_s(s, 8)) :
             ((kid == 3) ? ((check_dom_ok(s, n) == 1) ? s : fail_s(s, 9)) :
              ((vc >= 1) ? fail_s(s, 10) :
               ((check_enum(s, kid, n) == 1) ? s : fail_s(s, 10)))) in
    let s2 = si(s1, 107, vc + 1) in
    reset_tok(s2);

fn finish_val_tok(s: ints) -> ints =
    (gi(s, 108) == 0) ? s : finish_val_tok_active(s);

fn finish_val_line(s: ints) -> ints =
    let s1 = finish_val_tok(s) in
    let vc = gi(s1, 107) in
    (vc < 1) ? fail_s(s1, 7) : s1;

fn finish_line(s: ints) -> ints =
    let lm = gi(s, 104) in
    let s1 = (lm == 2) ? fail_s(s, 4) :
             ((lm == 3) ? fail_s(s, 5) :
              ((lm == 4) ? finish_val_line(s) : s)) in
    let s2 = si(s1, 104, 0) in
    let s3 = si(s2, 106, 0) in
    let s4 = si(s3, 107, 0) in
    reset_tok(s4);

fn step_cr(s: ints) -> ints =
    let s1 = finish_line(s) in
    si(s1, 104, 5);

fn step_comment(s: ints, lm: int) -> ints =
    let s1 = (lm == 4) ? finish_val_line(s) :
             ((lm == 2) ? fail_s(s, 4) :
              ((lm == 3) ? fail_s(s, 5) : s)) in
    si(s1, 104, 1);

fn step_sec_ch(s: ints, c: int) -> ints =
    (c == 93) ? si(finish_section(push_tok_char(s, c)), 104, 1) :
    push_tok_char(s, c);

fn step_key_ch(s: ints, c: int) -> ints =
    (c == 61) ? finish_key_eq(s) :
    ((is_ws(c) == 1) ? s : push_tok_char(s, c));

fn step_val_ch(s: ints, c: int) -> ints =
    (is_ws(c) == 1) ? finish_val_tok(s) : push_tok_char(s, c);

fn step_start_ch(s: ints, c: int) -> ints =
    (is_ws(c) == 1) ? s :
    ((c == 91) ? push_tok_char(si(s, 104, 2), c) :
     push_tok_char(si(s, 104, 3), c));

fn step_byte(s: ints, i: int, p: int) -> ints =
    let ok = gi(s, 100) in
    let c = gb(s, i) in
    let lm = gi(s, 104) in
    (ok == 0) ? s :
    ((is_ctrl_bad(c) == 1) ? fail_s(s, 2) :
     ((c == 13) ? step_cr(s) :
      ((c == 10) ? ((lm == 5) ? si(s, 104, 0) : finish_line(s)) :
       ((lm == 5) ? fail_s(s, 2) :
        ((lm == 1) ? s :
         ((c == 35 || c == 59) ? step_comment(s, lm) :
          ((lm == 0) ? step_start_ch(s, c) :
           ((lm == 2) ? step_sec_ch(s, c) :
            ((lm == 3) ? step_key_ch(s, c) :
             step_val_ch(s, c))))))))));

fn clear_keys(s: ints) -> ints =
    let s1 = si(s, 110, 0) in
    let s2 = si(s1, 111, 0) in
    let s3 = si(s2, 112, 0) in
    let s4 = si(s3, 113, 0) in
    let s5 = si(s4, 114, 0) in
    let s6 = si(s5, 115, 0) in
    let s7 = si(s6, 116, 0) in
    let s8 = si(s7, 117, 0) in
    si(s8, 118, 0);

fn init_parser(s: ints) -> ints =
    let s1 = si(s, 100, 1) in
    let s2 = si(s1, 101, 0) in
    let s3 = si(s2, 102, 0) in
    let s4 = si(s3, 103, 0) in
    let s5 = si(s4, 104, 0) in
    let s6 = si(s5, 106, 0) in
    let s7 = si(s6, 107, 0) in
    let s8 = clear_keys(s7) in
    reset_tok(s8);

fn parse_buf(s: ints, n: int) -> ints =
    let s0 = init_parser(s) in
    (n > 256) ? fail_s(s0, 3) :
    let s1 = iterate(step_byte, n, s0, 0) in
    let ok1 = gi(s1, 100) in
    let lm1 = gi(s1, 104) in
    let s2 = (ok1 == 1 && lm1 == 5) ? fail_s(s1, 2) :
             ((ok1 == 1) ? finish_line(s1) : s1) in
    let ok2 = gi(s2, 100) in
    let sec = gi(s2, 102) in
    let kc = gi(s2, 103) in
    (ok2 == 1 && (sec == 0 || kc < 1)) ? fail_s(s2, 1) : s2;

fn rec_vec(s: ints, idx: int, n: int, want_ok: int) -> ints =
    let s1 = parse_buf(s, n) in
    let got_ok = gi(s1, 100) in
    let err = gi(s1, 101) in
    let pass_vec = (got_ok == want_ok) ? 1 : 0 in
    let s2 = si(s1, 300 + idx, pass_vec) in
    let s3 = si(s2, 400 + idx, err) in
    let pass = gi(s3, 1) in
    let fail = gi(s3, 2) in
    let tot = gi(s3, 3) in
    let s4 = (pass_vec == 1) ? si(s3, 1, pass + 1) : si(s3, 2, fail + 1) in
    si(s4, 3, tot + 1);

// Byte writers into s[500+off..]
fn w1(s: ints, off: int, a: int) -> ints = ints_set(s, 500 + off, a);
fn w2(s: ints, off: int, a: int, b: int) -> ints = w1(w1(s, off, a), off + 1, b);
fn w4(s: ints, off: int, a: int, b: int, c: int, d: int) -> ints =
    w2(w2(s, off, a, b), off + 2, c, d);
fn w6(s: ints, off: int, a: int, b: int, c: int, d: int, e: int, f: int) -> ints =
    w2(w4(s, off, a, b, c, d), off + 4, e, f);
fn w8(s: ints, off: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int, h: int) -> ints =
    w4(w4(s, off, a, b, c, d), off + 4, e, f, g, h);

// "[Resolve]\n" (10)
fn wrslv(s: ints, o: int) -> ints =
    w2(w8(s, o, 91, 82, 101, 115, 111, 108, 118, 101), o + 8, 93, 10);
// "DNS=" (4)
fn wdnseq(s: ints, o: int) -> ints = w4(s, o, 68, 78, 83, 61);
// "FallbackDNS=" (12)
fn wfbdnseq(s: ints, o: int) -> ints =
    w4(w8(s, o, 70, 97, 108, 108, 98, 97, 99, 107), o + 8, 68, 78, 83, 61);
// "Domains=" (8)
fn wdomeq(s: ints, o: int) -> ints = w8(s, o, 68, 111, 109, 97, 105, 110, 115, 61);
// "DNSSEC=" (7)
fn wdseceq(s: ints, o: int) -> ints = w1(w6(s, o, 68, 78, 83, 83, 69, 67), o + 6, 61);
// "DNSOverTLS=" (11)
fn wdotlseq(s: ints, o: int) -> ints =
    w3_pad(w8(s, o, 68, 78, 83, 79, 118, 101, 114, 84), o + 8, 76, 83, 61);
fn w3_pad(s: ints, o: int, a: int, b: int, c: int) -> ints = w1(w2(s, o, a, b), o + 2, c);
// "MulticastDNS=" (13)
fn wmdnseq(s: ints, o: int) -> ints =
    w1(w4(w8(s, o, 77, 117, 108, 116, 105, 99, 97, 115), o + 8, 116, 68, 78, 83), o + 12, 61);
// "LLMNR=" (6)
fn wllmnreq(s: ints, o: int) -> ints = w6(s, o, 76, 76, 77, 78, 82, 61);
// "Cache=" (6)
fn wcacheeq(s: ints, o: int) -> ints = w6(s, o, 67, 97, 99, 104, 101, 61);
// "DNSStubListener=" (16)
fn wstubeq(s: ints, o: int) -> ints =
    w8(w8(s, o, 68, 78, 83, 83, 116, 117, 98, 76), o + 8, 105, 115, 116, 101, 110, 101, 114, 61);
// "1.1.1.1" (7)
fn w1111(s: ints, o: int) -> ints = w3_pad(w4(s, o, 49, 46, 49, 46), o + 4, 49, 46, 49);
// "8.8.8.8" (7)
fn w8888(s: ints, o: int) -> ints = w3_pad(w4(s, o, 56, 46, 56, 46), o + 4, 56, 46, 56);
// "yes\n" (4)
fn wyes(s: ints, o: int) -> ints = w4(s, o, 121, 101, 115, 10);
// "no\n" (3)
fn wno(s: ints, o: int) -> ints = w3_pad(s, o, 110, 111, 10);

// Valid vectors (0..10)
fn run_tests_a(s: ints) -> ints =
    // 0: "[Resolve]\nDNS=1.1.1.1\n" (22)
    let s0 = rec_vec(w1(w1111(wdnseq(wrslv(s, 0), 10), 14), 21, 10), 0, 22, 1) in
    // 1: "[Resolve]\nDNS=1.1.1.1 8.8.8.8\n" (30)
    let s1 = rec_vec(w1(w8888(w1(w1111(wdnseq(wrslv(s0, 0), 10), 14), 21, 32), 22), 29, 10), 1, 30, 1) in
    // 2: "[Resolve]\nFallbackDNS=8.8.8.8\n" (30)
    let s2 = rec_vec(w1(w8888(wfbdnseq(wrslv(s1, 0), 10), 22), 29, 10), 2, 30, 1) in
    // 3: "[Resolve]\nDomains=lan ~corp.org\n" (32)
    let t3 = w6(w8(wdomeq(wrslv(s2, 0), 10), 18, 108, 97, 110, 32, 126, 99, 111, 114), 26, 112, 46, 111, 114, 103, 10) in
    let s3 = rec_vec(t3, 3, 32, 1) in
    // 4: "[Resolve]\nDNSSEC=yes\n" (21)
    let s4 = rec_vec(wyes(wdseceq(wrslv(s3, 0), 10), 17), 4, 21, 1) in
    // 5: "[Resolve]\nDNSSEC=allow-downgrade\n" (33)
    let t5 = w8(w8(wdseceq(wrslv(s4, 0), 10), 17, 97, 108, 108, 111, 119, 45, 100, 111), 25, 119, 110, 103, 114, 97, 100, 101, 10) in
    let s5 = rec_vec(t5, 5, 33, 1) in
    // 6: "[Resolve]\nDNSOverTLS=opportunistic\n" (35)
    let t6 = w6(w8(wdotlseq(wrslv(s5, 0), 10), 21, 111, 112, 112, 111, 114, 116, 117, 110), 29, 105, 115, 116, 105, 99, 10) in
    let s6 = rec_vec(t6, 6, 35, 1) in
    // 7: "[Resolve]\nDNSOverTLS=no\n" (24)
    let s7 = rec_vec(wno(wdotlseq(wrslv(s6, 0), 10), 21), 7, 24, 1) in
    // 8: "[Resolve]\nMulticastDNS=resolve\n" (31)
    let s8 = rec_vec(w8(wmdnseq(wrslv(s7, 0), 10), 23, 114, 101, 115, 111, 108, 118, 101, 10), 8, 31, 1) in
    // 9: "[Resolve]\nLLMNR=yes\n" (20)
    let s9 = rec_vec(wyes(wllmnreq(wrslv(s8, 0), 10), 16), 9, 20, 1) in
    // 10: "[Resolve]\nLLMNR=resolve\n" (24)
    rec_vec(w8(wllmnreq(wrslv(s9, 0), 10), 16, 114, 101, 115, 111, 108, 118, 101, 10), 10, 24, 1);

// Valid vectors (11..21)
fn run_tests_b(s: ints) -> ints =
    // 11: "[Resolve]\nCache=yes\n" (20)
    let s11 = rec_vec(wyes(wcacheeq(wrslv(s, 0), 10), 16), 11, 20, 1) in
    // 12: "[Resolve]\nCache=no-negative\n" (28)
    let t12 = w4(w8(wcacheeq(wrslv(s11, 0), 10), 16, 110, 111, 45, 110, 101, 103, 97, 116), 24, 105, 118, 101, 10) in
    let s12 = rec_vec(t12, 12, 28, 1) in
    // 13: "[Resolve]\nDNSStubListener=udp\n" (30)
    let s13 = rec_vec(w4(wstubeq(wrslv(s12, 0), 10), 26, 117, 100, 112, 10), 13, 30, 1) in
    // 14: "[Resolve]\nDNSStubListener=tcp\n" (30)
    let s14 = rec_vec(w4(wstubeq(wrslv(s13, 0), 10), 26, 116, 99, 112, 10), 14, 30, 1) in
    // 15: "[Resolve]\nDNSStubListener=no\n" (29)
    let s15 = rec_vec(wno(wstubeq(wrslv(s14, 0), 10), 26), 15, 29, 1) in
    // 16: CRLF + '#' comment + blank: "# c\r\n\r\n[Resolve]\r\nCache=no\r\n" (29)
    let t16 = w6(wcacheeq(w2(w8(w8(s15, 0, 35, 32, 99, 13, 10, 13, 10, 91), 8, 82, 101, 115, 111, 108, 118, 101, 93), 16, 13, 10), 18), 24, 110, 111, 13, 10, 0, 0) in
    let s16 = rec_vec(t16, 16, 28, 1) in
    // 17: ';' comment + inline '#': "; h\n[Resolve]\nCache=yes # ok\n" (29)
    let t17 = w6(w3_pad(wcacheeq(wrslv(w4(s16, 0, 59, 32, 104, 10), 4), 14), 20, 121, 101, 115), 23, 32, 35, 32, 111, 107, 10) in
    let s17 = rec_vec(t17, 17, 29, 1) in
    // 18: spaces around '=' and no trailing LF: "[Resolve]\nDNS = 1.1.1.1" (23)
    let s18 = rec_vec(w1111(w6(wrslv(s17, 0), 10, 68, 78, 83, 32, 61, 32), 16), 18, 23, 1) in
    // 19: leading/trailing tabs: "\t[Resolve]\t\n\tLLMNR=no\n" (22)
    let t19 = wno(wllmnreq(w3_pad(w8(w2(s18, 0, 9, 91), 2, 82, 101, 115, 111, 108, 118, 101, 93), 10, 9, 10, 9), 13), 19) in
    let s19 = rec_vec(t19, 19, 22, 1) in
    // 20: multi-key config: "[Resolve]\nDNS=1.1.1.1\nDNSSEC=no\nCache=yes\n" (42)
    let t20 = wyes(wcacheeq(wno(wdseceq(w1(w1111(wdnseq(wrslv(s19, 0), 10), 14), 21, 10), 22), 29), 32), 38) in
    let s20 = rec_vec(t20, 20, 42, 1) in
    // 21: "[Resolve]\nMulticastDNS=no\n" (26)
    rec_vec(wno(wmdnseq(wrslv(s20, 0), 10), 23), 21, 26, 1);

// Invalid vectors (22..32)
fn run_tests_c(s: ints) -> ints =
    // 22: empty (0)
    let s22 = rec_vec(s, 22, 0, 0) in
    // 23: comments only: "# a\n; b\n" (8)
    let s23 = rec_vec(w8(s22, 0, 35, 32, 97, 10, 59, 32, 98, 10), 23, 8, 0) in
    // 24: oversized (n=257)
    let s24 = rec_vec(s23, 24, 257, 0) in
    // 25: section only (no keys): "[Resolve]\n" (10)
    let s25 = rec_vec(wrslv(s24, 0), 25, 10, 0) in
    // 26: missing section header: "DNS=1.1.1.1\n" (12)
    let s26 = rec_vec(w1(w1111(wdnseq(s25, 0), 4), 11, 10), 26, 12, 0) in
    // 27: wrong section header: "[Network]\nDNS=1.1.1.1\n" (22)
    let t27 = w1(w1111(wdnseq(w2(w8(s26, 0, 91, 78, 101, 116, 119, 111, 114, 107), 8, 93, 10), 10), 14), 21, 10) in
    let s27 = rec_vec(t27, 27, 22, 0) in
    // 28: duplicate section header: "[Resolve]\n[Resolve]\nCache=no\n" (29)
    let s28 = rec_vec(wno(wcacheeq(wrslv(wrslv(s27, 0), 10), 20), 26), 28, 29, 0) in
    // 29: unknown key: "[Resolve]\nFoo=yes\n" (18)
    let s29 = rec_vec(wyes(w4(wrslv(s28, 0), 10, 70, 111, 111, 61), 14), 29, 18, 0) in
    // 30: missing '=': "[Resolve]\nCache\n" (16)
    let s30 = rec_vec(w6(wrslv(s29, 0), 10, 67, 97, 99, 104, 101, 10), 30, 16, 0) in
    // 31: duplicate key: "[Resolve]\nCache=yes\nCache=no\n" (29)
    let s31 = rec_vec(wno(wcacheeq(wyes(wcacheeq(wrslv(s30, 0), 10), 16), 20), 26), 31, 29, 0) in
    // 32: empty value: "[Resolve]\nDNS=\n" (15)
    rec_vec(w1(wdnseq(wrslv(s31, 0), 10), 14, 10), 32, 15, 0);

// Invalid vectors (33..43)
fn run_tests_d(s: ints) -> ints =
    // 33: bad IPv4 octet 256: "[Resolve]\nDNS=256.1.1.1\n" (24)
    let s33 = rec_vec(w2(w8(wdnseq(wrslv(s, 0), 10), 14, 50, 53, 54, 46, 49, 46, 49, 46), 22, 49, 10), 33, 24, 0) in
    // 34: bad IPv4 leading zero: "[Resolve]\nDNS=01.1.1.1\n" (23)
    let s34 = rec_vec(w1(w8(wdnseq(wrslv(s33, 0), 10), 14, 48, 49, 46, 49, 46, 49, 46, 49), 22, 10), 34, 23, 0) in
    // 35: bad FallbackDNS: "[Resolve]\nFallbackDNS=1.2.3\n" (28)
    let s35 = rec_vec(w6(wfbdnseq(wrslv(s34, 0), 10), 22, 49, 46, 50, 46, 51, 10), 35, 28, 0) in
    // 36: bad domain leading dot: "[Resolve]\nDomains=.lan\n" (23)
    let s36 = rec_vec(w1(w4(wdomeq(wrslv(s35, 0), 10), 18, 46, 108, 97, 110), 22, 10), 36, 23, 0) in
    // 37: bad DNSSEC enum: "[Resolve]\nDNSSEC=maybe\n" (23)
    let s37 = rec_vec(w6(wdseceq(wrslv(s36, 0), 10), 17, 109, 97, 121, 98, 101, 10), 37, 23, 0) in
    // 38: bad DNSOverTLS enum: "[Resolve]\nDNSOverTLS=auto\n" (26)
    let s38 = rec_vec(w1(w4(wdotlseq(wrslv(s37, 0), 10), 21, 97, 117, 116, 111), 25, 10), 38, 26, 0) in
    // 39: bad MulticastDNS enum: "[Resolve]\nMulticastDNS=on\n" (26)
    let s39 = rec_vec(w3_pad(wmdnseq(wrslv(s38, 0), 10), 23, 111, 110, 10), 39, 26, 0) in
    // 40: bad Cache enum: "[Resolve]\nCache=all\n" (20)
    let s40 = rec_vec(w4(wcacheeq(wrslv(s39, 0), 10), 16, 97, 108, 108, 10), 40, 20, 0) in
    // 41: extra token on enum: "[Resolve]\nCache=yes no\n" (23)
    let s41 = rec_vec(w1(w6(wcacheeq(wrslv(s40, 0), 10), 16, 121, 101, 115, 32, 110, 111), 22, 10), 41, 23, 0) in
    // 42: control byte NUL: "[Resolve]\nCache=no\0\n" (20)
    let s42 = rec_vec(w4(wcacheeq(wrslv(s41, 0), 10), 16, 110, 111, 0, 10), 42, 20, 0) in
    // 43: bare CR without LF: "[Resolve]\nCache=no\r" (19)
    rec_vec(w3_pad(wcacheeq(wrslv(s42, 0), 10), 16, 110, 111, 13), 43, 19, 0);

fn main(s: ints) -> ints =
    let s0 = ints_set(s, 0, 1381190742) in // 0x52534c56 ("RSLV")
    let s1 = ints_set(s0, 1, 0) in
    let s2 = ints_set(s1, 2, 0) in
    let s3 = ints_set(s2, 3, 0) in
    let s4 = ints_set(s3, 4, 0) in
    let s5 = run_tests_a(s4) in
    let s6 = run_tests_b(s5) in
    let s7 = run_tests_c(s6) in
    let s8 = run_tests_d(s7) in
    let pass = ints_get(s8, 1, 0) in
    let fail = ints_get(s8, 2, 0) in
    let tot = ints_get(s8, 3, 0) in
    let ok = (fail == 0 && pass == tot && tot >= 44) ? 1 : 0 in
    ints_set(s8, 4, ok);
