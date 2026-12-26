// systemd_dnssd_ini_hdr_pure_gs_gate.gs
// systemd systemd.dnssd(5) *.dnssd INI validator in pure GS zero-libc ELF64.
//
// Slot map:
//   0: magic 0x444E5353 ("DNSS") = 1145983827
//   1: PASS count
//   2: FAIL count
//   3: TOTAL count
//   4: ALL_OK (1 iff FAIL==0 && PASS==TOTAL && TOTAL>=44)
//   100: ok (1=valid, 0=error)
//   101: err (0=OK, 1=empty, 2=ctrl, 3=oversized, 4=bad_section, 5=bad_key,
//             6=dup_key, 7=empty_val, 8=bad_type, 9=bad_subtype, 10=bad_port,
//             11=bad_u16, 12=bad_text)
//   102: saw_service (0/1)
//   103: key_count (total valid keys seen)
//   104: line_mode (0=start, 1=comment, 2=section, 3=key, 4=val, 5=saw_cr)
//   105: tok_len
//   106: cur_key (1=Name, 2=Type, 3=SubType, 4=Port, 5=Priority, 6=Weight, 7=TxtText)
//   107: val_items (tokens seen on current key; non-ws flag for Name/TxtText)
//   108: in_tok (0/1)
//   109..114: seen flag for key 1..6 (TxtText=7 may repeat)
//   200..263: token buffer (max 64 bytes)
//   300..345: per-vector pass flag (1=PASS, 0=FAIL)
//   400..445: per-vector actual err_code
//   500..755: input byte buffer (max 256 bytes)

fn gi(s: ints, idx: int) -> int = ints_get(s, idx, 0);
fn si(s: ints, idx: int, v: int) -> ints = ints_set(s, idx, v);
fn gb(s: ints, off: int) -> int = ints_get(s, 500 + off, 0);
fn gt(s: ints, off: int) -> int = ints_get(s, 200 + off, 0);

fn is_ws(c: int) -> int = (c == 32 || c == 9) ? 1 : 0;
fn is_digit(c: int) -> int = (c >= 48 && c <= 57) ? 1 : 0;
fn is_alpha(c: int) -> int = ((c >= 97 && c <= 122) || (c >= 65 && c <= 90)) ? 1 : 0;
fn is_alnum(c: int) -> int = (is_alpha(c) == 1 || is_digit(c) == 1) ? 1 : 0;
fn is_ctrl_bad(c: int) -> int =
    (c == 9 || c == 10 || c == 13) ? 0 : ((c < 32 || c >= 127) ? 1 : 0);

fn fail_s(s: ints, code: int) -> ints =
    let s1 = si(s, 100, 0) in
    let prev = gi(s1, 101) in
    (prev == 0) ? si(s1, 101, code) : s1;

fn m2(s: ints, o: int, a: int, b: int) -> int = (gt(s, o) == a && gt(s, o + 1) == b) ? 1 : 0;
fn m3(s: ints, o: int, a: int, b: int, c: int) -> int = (m2(s, o, a, b) == 1 && gt(s, o + 2) == c) ? 1 : 0;
fn m4(s: ints, o: int, a: int, b: int, c: int, d: int) -> int = (m2(s, o, a, b) == 1 && m2(s, o + 2, c, d) == 1) ? 1 : 0;
fn m6(s: ints, o: int, a: int, b: int, c: int, d: int, e: int, f: int) -> int =
    (m4(s, o, a, b, c, d) == 1 && m2(s, o + 4, e, f) == 1) ? 1 : 0;
fn m8(s: ints, o: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int, h: int) -> int =
    (m4(s, o, a, b, c, d) == 1 && m4(s, o + 4, e, f, g, h) == 1) ? 1 : 0;

// Section matcher: "[Service]" (9)
fn is_sec_service(s: ints, n: int) -> int =
    (n == 9 && m8(s, 0, 91, 83, 101, 114, 118, 105, 99, 101) == 1 && gt(s, 8) == 93) ? 1 : 0;

// Key matchers
fn k_name(s: ints, n: int) -> int = (n == 4 && m4(s, 0, 78, 97, 109, 101) == 1) ? 1 : 0;
fn k_type(s: ints, n: int) -> int = (n == 4 && m4(s, 0, 84, 121, 112, 101) == 1) ? 1 : 0;
fn k_subtype(s: ints, n: int) -> int =
    (n == 7 && m6(s, 0, 83, 117, 98, 84, 121, 112) == 1 && gt(s, 6) == 101) ? 1 : 0;
fn k_port(s: ints, n: int) -> int = (n == 4 && m4(s, 0, 80, 111, 114, 116) == 1) ? 1 : 0;
fn k_priority(s: ints, n: int) -> int =
    (n == 8 && m8(s, 0, 80, 114, 105, 111, 114, 105, 116, 121) == 1) ? 1 : 0;
fn k_weight(s: ints, n: int) -> int =
    (n == 6 && m6(s, 0, 87, 101, 105, 103, 104, 116) == 1) ? 1 : 0;
fn k_txttext(s: ints, n: int) -> int =
    (n == 7 && m6(s, 0, 84, 120, 116, 84, 101, 120) == 1 && gt(s, 6) == 116) ? 1 : 0;

// Unrolled DNS-SD label check: chars [a-zA-Z0-9-], no leading or trailing '-'
// Returns 1 if token[start..end) is valid, 0 otherwise
fn lbl_step(s: ints, off: int, end: int, st: int) -> int =
    (off >= end) ? st :
    (st < 0) ? -1 :
    let c = gt(s, off) in
    (c == 45) ? ((st == 0) ? -1 : 2) :
    ((is_alnum(c) == 1) ? 1 : -1);

fn lbl_chk8(s: ints, off: int, end: int, st: int) -> int =
    let r0 = lbl_step(s, off, end, st) in
    let r1 = lbl_step(s, off + 1, end, r0) in
    let r2 = lbl_step(s, off + 2, end, r1) in
    let r3 = lbl_step(s, off + 3, end, r2) in
    let r4 = lbl_step(s, off + 4, end, r3) in
    let r5 = lbl_step(s, off + 5, end, r4) in
    let r6 = lbl_step(s, off + 6, end, r5) in
    lbl_step(s, off + 7, end, r6);

// Type: _<service>._tcp or _<service>._udp, 1 <= len(service) <= 15
fn check_type_ok(s: ints, n: int) -> int =
    (n < 7 || n > 21) ? 0 :
    (gt(s, 0) != 95) ? 0 :
    let pe = n - 5 in
    let is_tcp = (gt(s, pe) == 46 && gt(s, pe + 1) == 95 && gt(s, pe + 2) == 116 && gt(s, pe + 3) == 99 && gt(s, pe + 4) == 112) ? 1 : 0 in
    let is_udp = (gt(s, pe) == 46 && gt(s, pe + 1) == 95 && gt(s, pe + 2) == 117 && gt(s, pe + 3) == 100 && gt(s, pe + 4) == 112) ? 1 : 0 in
    (is_tcp == 0 && is_udp == 0) ? 0 :
    let st0 = lbl_chk8(s, 1, pe, 0) in
    let st1 = lbl_chk8(s, 9, pe, st0) in
    (st1 == 1) ? 1 : 0;

// SubType: _<subtype>, 1 <= len(subtype) <= 23
fn check_subtype_ok(s: ints, n: int) -> int =
    (n < 2 || n > 24) ? 0 :
    (gt(s, 0) != 95) ? 0 :
    let st0 = lbl_chk8(s, 1, n, 0) in
    let st1 = lbl_chk8(s, 9, n, st0) in
    let st2 = lbl_chk8(s, 17, n, st1) in
    (st2 == 1) ? 1 : 0;

// Strict unsigned decimal integer 0..65535 (no leading zero on multi-digit)
fn dig_v(s: ints, off: int, n: int) -> int =
    (off < n && is_digit(gt(s, off)) == 1) ? (gt(s, off) - 48) : -1;

fn parse_u16_strict(s: ints, n: int, minv: int) -> int =
    (n < 1 || n > 5) ? 0 :
    let d0 = dig_v(s, 0, n) in
    (d0 < 0) ? 0 :
    (n == 1) ? ((d0 >= minv) ? 1 : 0) :
    (d0 == 0) ? 0 :
    let d1 = dig_v(s, 1, n) in
    (d1 < 0) ? 0 :
    (n == 2) ? 1 :
    let d2 = dig_v(s, 2, n) in
    (d2 < 0) ? 0 :
    (n == 3) ? 1 :
    let d3 = dig_v(s, 3, n) in
    (d3 < 0) ? 0 :
    (n == 4) ? 1 :
    let d4 = dig_v(s, 4, n) in
    (d4 < 0) ? 0 :
    let v = d0 * 10000 + d1 * 1000 + d2 * 100 + d3 * 10 + d4 in
    (v <= 65535) ? 1 : 0;

fn reset_tok(s: ints) -> ints =
    let s1 = si(s, 105, 0) in
    si(s1, 108, 0);

fn push_tok_char(s: ints, c: int) -> ints =
    let n = gi(s, 105) in
    (n >= 63) ? fail_s(s, 3) :
    let s1 = si(s, 200 + n, c) in
    let s2 = si(s1, 105, n + 1) in
    si(s2, 108, 1);

fn finish_section(s: ints) -> ints =
    let n = gi(s, 105) in
    let ss = gi(s, 102) in
    let s1 = (is_sec_service(s, n) == 1) ?
             ((ss == 1) ? fail_s(s, 4) : si(s, 102, 1)) :
             fail_s(s, 4) in
    reset_tok(s1);

fn lookup_key_id(s: ints, n: int) -> int =
    (k_name(s, n) == 1) ? 1 :
    ((k_type(s, n) == 1) ? 2 :
     ((k_subtype(s, n) == 1) ? 3 :
      ((k_port(s, n) == 1) ? 4 :
       ((k_priority(s, n) == 1) ? 5 :
        ((k_weight(s, n) == 1) ? 6 :
         ((k_txttext(s, n) == 1) ? 7 : 0))))));

fn finish_key_eq(s: ints) -> ints =
    let ss = gi(s, 102) in
    let n = gi(s, 105) in
    let kid = lookup_key_id(s, n) in
    (ss == 0) ? fail_s(s, 4) :
    ((kid == 0) ? fail_s(s, 5) :
     let dup = (kid <= 6) ? gi(s, 108 + kid) : 0 in
     (dup == 1) ? fail_s(s, 6) :
     let s1 = (kid <= 6) ? si(s, 108 + kid, 1) : s in
     let s2 = si(s1, 106, kid) in
     let s3 = si(s2, 107, 0) in
     let kc = gi(s3, 103) in
     let s4 = si(s3, 103, kc + 1) in
     let s5 = si(s4, 104, 4) in
     reset_tok(s5));

fn finish_val_tok_active(s: ints) -> ints =
    let n = gi(s, 105) in
    let kid = gi(s, 106) in
    let vc = gi(s, 107) in
    let s1 = (kid == 2) ? ((vc >= 1 || check_type_ok(s, n) == 0) ? fail_s(s, 8) : s) :
             ((kid == 3) ? ((vc >= 1 || check_subtype_ok(s, n) == 0) ? fail_s(s, 9) : s) :
              ((kid == 4) ? ((vc >= 1 || parse_u16_strict(s, n, 1) == 0) ? fail_s(s, 10) : s) :
               ((kid == 5 || kid == 6) ? ((vc >= 1 || parse_u16_strict(s, n, 0) == 0) ? fail_s(s, 11) : s) :
                ((kid == 1 || kid == 7) ? ((n < 1) ? fail_s(s, 12) : s) :
                 fail_s(s, 5))))) in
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

// For Name(1) and TxtText(7), spaces are allowed inside the value; we simply mark non-ws tokens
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

fn clear_seen(s: ints) -> ints =
    let s1 = si(s, 109, 0) in
    let s2 = si(s1, 110, 0) in
    let s3 = si(s2, 111, 0) in
    let s4 = si(s3, 112, 0) in
    let s5 = si(s4, 113, 0) in
    si(s5, 114, 0);

fn init_parser(s: ints) -> ints =
    let s1 = si(s, 100, 1) in
    let s2 = si(s1, 101, 0) in
    let s3 = si(s2, 102, 0) in
    let s4 = si(s3, 103, 0) in
    let s5 = si(s4, 104, 0) in
    let s6 = si(s5, 106, 0) in
    let s7 = si(s6, 107, 0) in
    let s8 = clear_seen(s7) in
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
    let ss = gi(s2, 102) in
    let kc = gi(s2, 103) in
    (ok2 == 1 && (ss == 0 || kc < 1)) ? fail_s(s2, 1) : s2;

fn rec_vec(s: ints, idx: int, n: int, want_ok: int) -> ints =
    let s1 = parse_buf(s, n) in
    let got_ok = gi(s1, 100) in
    let err = gi(s1, 101) in
    let pv = (got_ok == want_ok) ? 1 : 0 in
    let s2 = si(s1, 300 + idx, pv) in
    let s3 = si(s2, 400 + idx, err) in
    let pass = gi(s3, 1) in
    let fail = gi(s3, 2) in
    let tot = gi(s3, 3) in
    let s4 = (pv == 1) ? si(s3, 1, pass + 1) : si(s3, 2, fail + 1) in
    si(s4, 3, tot + 1);

fn w1(s: ints, o: int, a: int) -> ints = ints_set(s, 500 + o, a);
fn w2(s: ints, o: int, a: int, b: int) -> ints = w1(w1(s, o, a), o + 1, b);
fn w3(s: ints, o: int, a: int, b: int, c: int) -> ints = w1(w2(s, o, a, b), o + 2, c);
fn w4(s: ints, o: int, a: int, b: int, c: int, d: int) -> ints = w2(w2(s, o, a, b), o + 2, c, d);
fn w6(s: ints, o: int, a: int, b: int, c: int, d: int, e: int, f: int) -> ints =
    w2(w4(s, o, a, b, c, d), o + 4, e, f);
fn w8(s: ints, o: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int, h: int) -> ints =
    w4(w4(s, o, a, b, c, d), o + 4, e, f, g, h);

// Common fragments
fn w_svc(s: ints, o: int) -> ints = w2(w8(s, o, 91, 83, 101, 114, 118, 105, 99, 101), o + 8, 93, 10); // "[Service]\n" (10)
fn w_name_eq(s: ints, o: int) -> ints = w4(s, o, 78, 97, 109, 101);       // "Name" (4)
fn w_type_eq(s: ints, o: int) -> ints = w4(s, o, 84, 121, 112, 101);      // "Type" (4)
fn w_sub_eq(s: ints, o: int) -> ints = w8(s, o, 83, 117, 98, 84, 121, 112, 101, 61); // "SubType=" (8)
fn w_port_eq(s: ints, o: int) -> ints = w4(s, o, 80, 111, 114, 116);      // "Port" (4)
fn w_pri_eq(s: ints, o: int) -> ints = w1(w8(s, o, 80, 114, 105, 111, 114, 105, 116, 121), o + 8, 61); // "Priority=" (9)
fn w_wgt_eq(s: ints, o: int) -> ints = w1(w6(s, o, 87, 101, 105, 103, 104, 116), o + 6, 61); // "Weight=" (7)
fn w_txt_eq(s: ints, o: int) -> ints = w8(s, o, 84, 120, 116, 84, 101, 120, 116, 61); // "TxtText=" (8)
fn w_http_tcp(s: ints, o: int) -> ints = w2(w8(s, o, 95, 104, 116, 116, 112, 46, 95, 116), o + 8, 99, 112); // "_http._tcp" (10)
fn w_65535(s: ints, o: int) -> ints = w6(s, o, 54, 53, 53, 51, 53, 10);    // "65535\n" (6)
fn w_65536(s: ints, o: int) -> ints = w6(s, o, 54, 53, 53, 51, 54, 10);    // "65536\n" (6)

// Valid vectors 0..15 (16 total)
fn run_valid(s: ints) -> ints =
    // 0: "[Service]\nName=Web\n" (19)
    let s0 = rec_vec(w4(w1(w_name_eq(w_svc(s, 0), 10), 14, 61), 15, 87, 101, 98, 10), 0, 19, 1) in
    // 1: "[Service]\nType=_http._tcp\n" (26)
    let s1 = rec_vec(w1(w_http_tcp(w1(w_type_eq(w_svc(s0, 0), 10), 14, 61), 15), 25, 10), 1, 26, 1) in
    // 2: "[Service]\nType=_ssh._tcp\n" (25)
    let s2 = rec_vec(w1(w1(w8(w1(w_type_eq(w_svc(s1, 0), 10), 14, 61), 15, 95, 115, 115, 104, 46, 95, 116, 99), 23, 112), 24, 10), 2, 25, 1) in
    // 3: "[Service]\nType=_dns._udp\n" (25)
    let s3 = rec_vec(w1(w1(w8(w1(w_type_eq(w_svc(s2, 0), 10), 14, 61), 15, 95, 100, 110, 115, 46, 95, 117, 100), 23, 112), 24, 10), 3, 25, 1) in
    // 4: "[Service]\nSubType=_sub\n" (23)
    let s4 = rec_vec(w1(w4(w_sub_eq(w_svc(s3, 0), 10), 18, 95, 115, 117, 98), 22, 10), 4, 23, 1) in
    // 5: "[Service]\nPort=1\n" (17)
    let s5 = rec_vec(w2(w1(w_port_eq(w_svc(s4, 0), 10), 14, 61), 15, 49, 10), 5, 17, 1) in
    // 6: "[Service]\nPort=80\n" (18)
    let s6 = rec_vec(w3(w1(w_port_eq(w_svc(s5, 0), 10), 14, 61), 15, 56, 48, 10), 6, 18, 1) in
    // 7: "[Service]\nPort=65535\n" (21)
    let s7 = rec_vec(w_65535(w1(w_port_eq(w_svc(s6, 0), 10), 14, 61), 15), 7, 21, 1) in
    // 8: "[Service]\nPriority=0\n" (21)
    let s8 = rec_vec(w2(w_pri_eq(w_svc(s7, 0), 10), 19, 48, 10), 8, 21, 1) in
    // 9: "[Service]\nPriority=65535\n" (25)
    let s9 = rec_vec(w_65535(w_pri_eq(w_svc(s8, 0), 10), 19), 9, 25, 1) in
    // 10: "[Service]\nWeight=0\n" (19)
    let s10 = rec_vec(w2(w_wgt_eq(w_svc(s9, 0), 10), 17, 48, 10), 10, 19, 1) in
    // 11: "[Service]\nWeight=65535\n" (23)
    let s11 = rec_vec(w_65535(w_wgt_eq(w_svc(s10, 0), 10), 17), 11, 23, 1) in
    // 12: "[Service]\nTxtText=path=/\n" (25)
    let s12 = rec_vec(w1(w6(w_txt_eq(w_svc(s11, 0), 10), 18, 112, 97, 116, 104, 61, 47), 24, 10), 12, 25, 1) in
    // 13: repeated TxtText: "[Service]\nTxtText=a=1\nTxtText=b=2\n" (34)
    let t13 = w4(w_txt_eq(w4(w_txt_eq(w_svc(s12, 0), 10), 18, 97, 61, 49, 10), 22), 30, 98, 61, 50, 10) in
    let s13 = rec_vec(t13, 13, 34, 1) in
    // 14: CRLF + '#' + ';' + blank + spaces + no trailing LF: "# c\r\n; d\r\n\r\n[Service]\r\nPort = 80" (34)
    let t14 = w8(w3(w8(w4(w8(s13, 0, 35, 32, 99, 13, 10, 59, 32, 100), 8, 13, 10, 13, 10), 12, 91, 83, 101, 114, 118, 105, 99, 101), 20, 93, 13, 10), 23, 80, 111, 114, 116, 32, 61, 32, 56) in
    let s14 = rec_vec(w1(t14, 31, 48), 14, 32, 1) in
    // 15: full unit: "[Service]\nName=My Web\nType=_http._tcp\nPort=8080\n" (48)
    let t15 = w1(w4(w1(w_port_eq(w1(w_http_tcp(w1(w_type_eq(w1(w6(w1(w_name_eq(w_svc(s14, 0), 10), 14, 61), 15, 77, 121, 32, 87, 101, 98), 21, 10), 22), 26, 61), 27), 37, 10), 38), 42, 61), 43, 56, 48, 56, 48), 47, 10) in
    rec_vec(t15, 15, 48, 1);

// Structural/bounds/unknown/duplicate rejections 16..30 (15 total)
fn run_bad_struct(s: ints) -> ints =
    // 16: empty (0)
    let s16 = rec_vec(s, 16, 0, 0) in
    // 17: comments only: "# a\n; b\n" (8)
    let s17 = rec_vec(w8(s16, 0, 35, 32, 97, 10, 59, 32, 98, 10), 17, 8, 0) in
    // 18: oversized (n=257)
    let s18 = rec_vec(s17, 18, 257, 0) in
    // 19: [Service] only (no keys) (10)
    let s19 = rec_vec(w_svc(s18, 0), 19, 10, 0) in
    // 20: key before section: "Port=80\n" (8)
    let s20 = rec_vec(w3(w1(w_port_eq(s19, 0), 4, 61), 5, 56, 48, 10), 20, 8, 0) in
    // 21: unknown section: "[Network]\nPort=80\n" (18)
    let s21 = rec_vec(w3(w1(w_port_eq(w2(w8(s20, 0, 91, 78, 101, 116, 119, 111, 114, 107), 8, 93, 10), 10), 14, 61), 15, 56, 48, 10), 21, 18, 0) in
    // 22: unclosed section: "[Service\nPort=80\n" (17)
    let s22 = rec_vec(w3(w1(w_port_eq(w1(w8(s21, 0, 91, 83, 101, 114, 118, 105, 99, 101), 8, 10), 9), 13, 61), 14, 56, 48, 10), 22, 17, 0) in
    // 23: duplicate [Service] (28)
    let s23 = rec_vec(w3(w1(w_port_eq(w_svc(w_svc(s22, 0), 10), 20), 24, 61), 25, 56, 48, 10), 23, 28, 0) in
    // 24: unknown key: "[Service]\nFoo=bar\n" (18)
    let s24 = rec_vec(w8(w_svc(s23, 0), 10, 70, 111, 111, 61, 98, 97, 114, 10), 24, 18, 0) in
    // 25: duplicate Name (24)
    let s25 = rec_vec(w2(w1(w_name_eq(w2(w1(w_name_eq(w_svc(s24, 0), 10), 14, 61), 15, 97, 10), 17), 21, 61), 22, 98, 10), 25, 24, 0) in
    // 26: duplicate Type (42)
    let s26 = rec_vec(w1(w_http_tcp(w1(w_type_eq(w1(w_http_tcp(w1(w_type_eq(w_svc(s25, 0), 10), 14, 61), 15), 25, 10), 26), 30, 61), 31), 41, 10), 26, 42, 0) in
    // 27: duplicate Port (26)
    let s27 = rec_vec(w3(w1(w_port_eq(w3(w1(w_port_eq(w_svc(s26, 0), 10), 14, 61), 15, 56, 48, 10), 18), 22, 61), 23, 56, 49, 10), 27, 26, 0) in
    // 28: missing '=': "[Service]\nPort\n" (15)
    let s28 = rec_vec(w1(w_port_eq(w_svc(s27, 0), 10), 14, 10), 28, 15, 0) in
    // 29: empty value Port: "[Service]\nPort=\n" (16)
    let s29 = rec_vec(w2(w_port_eq(w_svc(s28, 0), 10), 14, 61, 10), 29, 16, 0) in
    // 30: empty value Name: "[Service]\nName=\n" (16)
    rec_vec(w2(w_name_eq(w_svc(s29, 0), 10), 14, 61, 10), 30, 16, 0);

// Value/encoding rejections 31..45 (15 total)
fn run_bad_vals(s: ints) -> ints =
    // 31: Type missing leading '_': "[Service]\nType=http._tcp\n" (25)
    let s31 = rec_vec(w2(w8(w1(w_type_eq(w_svc(s, 0), 10), 14, 61), 15, 104, 116, 116, 112, 46, 95, 116, 99), 23, 112, 10), 31, 25, 0) in
    // 32: Type bad proto _sctp: "[Service]\nType=_http._sctp\n" (27)
    let s32 = rec_vec(w4(w8(w1(w_type_eq(w_svc(s31, 0), 10), 14, 61), 15, 95, 104, 116, 116, 112, 46, 95, 115), 23, 99, 116, 112, 10), 32, 27, 0) in
    // 33: Type empty service label: "[Service]\nType=_._tcp\n" (22)
    let s33 = rec_vec(w1(w6(w1(w_type_eq(w_svc(s32, 0), 10), 14, 61), 15, 95, 46, 95, 116, 99, 112), 21, 10), 33, 22, 0) in
    // 34: Type leading hyphen: "[Service]\nType=_-a._tcp\n" (24)
    let s34 = rec_vec(w1(w8(w1(w_type_eq(w_svc(s33, 0), 10), 14, 61), 15, 95, 45, 97, 46, 95, 116, 99, 112), 23, 10), 34, 24, 0) in
    // 35: Type trailing hyphen: "[Service]\nType=_a-._tcp\n" (24)
    let s35 = rec_vec(w1(w8(w1(w_type_eq(w_svc(s34, 0), 10), 14, 61), 15, 95, 97, 45, 46, 95, 116, 99, 112), 23, 10), 35, 24, 0) in
    // 36: Type extra token: "[Service]\nType=_http._tcp x\n" (28)
    let s36 = rec_vec(w3(w_http_tcp(w1(w_type_eq(w_svc(s35, 0), 10), 14, 61), 15), 25, 32, 120, 10), 36, 28, 0) in
    // 37: SubType missing '_': "[Service]\nSubType=sub\n" (22)
    let s37 = rec_vec(w4(w_sub_eq(w_svc(s36, 0), 10), 18, 115, 117, 98, 10), 37, 22, 0) in
    // 38: SubType leading hyphen: "[Service]\nSubType=_-a\n" (22)
    let s38 = rec_vec(w4(w_sub_eq(w_svc(s37, 0), 10), 18, 95, 45, 97, 10), 38, 22, 0) in
    // 39: Port=0 (17)
    let s39 = rec_vec(w2(w1(w_port_eq(w_svc(s38, 0), 10), 14, 61), 15, 48, 10), 39, 17, 0) in
    // 40: Port=65536 (21)
    let s40 = rec_vec(w_65536(w1(w_port_eq(w_svc(s39, 0), 10), 14, 61), 15), 40, 21, 0) in
    // 41: Port=080 (leading zero) (19)
    let s41 = rec_vec(w4(w1(w_port_eq(w_svc(s40, 0), 10), 14, 61), 15, 48, 56, 48, 10), 41, 19, 0) in
    // 42: Priority=65536 (25)
    let s42 = rec_vec(w_65536(w_pri_eq(w_svc(s41, 0), 10), 19), 42, 25, 0) in
    // 43: Weight=65536 (23)
    let s43 = rec_vec(w_65536(w_wgt_eq(w_svc(s42, 0), 10), 17), 43, 23, 0) in
    // 44: control byte NUL: "[Service]\nPort=80\0\n" (19)
    let s44 = rec_vec(w4(w1(w_port_eq(w_svc(s43, 0), 10), 14, 61), 15, 56, 48, 0, 10), 44, 19, 0) in
    // 45: bare CR without LF: "[Service]\nPort=80\r" (18)
    rec_vec(w3(w1(w_port_eq(w_svc(s44, 0), 10), 14, 61), 15, 56, 48, 13), 45, 18, 0);

fn main(s: ints) -> ints =
    let s0 = ints_set(s, 0, 1145983827) in // 0x444E5353 ("DNSS")
    let s1 = ints_set(s0, 1, 0) in
    let s2 = ints_set(s1, 2, 0) in
    let s3 = ints_set(s2, 3, 0) in
    let s4 = ints_set(s3, 4, 0) in
    let s5 = run_valid(s4) in
    let s6 = run_bad_struct(s5) in
    let s7 = run_bad_vals(s6) in
    let pass = ints_get(s7, 1, 0) in
    let fail = ints_get(s7, 2, 0) in
    let tot = ints_get(s7, 3, 0) in
    let ok = (fail == 0 && pass == tot && tot >= 44) ? 1 : 0 in
    ints_set(s7, 4, ok);
