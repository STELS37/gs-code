// systemd_network_ini_hdr_pure_gs_gate.gs
// systemd-networkd *.network INI validator in pure GS zero-libc ELF64.
//
// Slot map:
//   0: magic 0x534E4549 ("SNEI") = 1397638473
//   1: PASS count
//   2: FAIL count
//   3: TOTAL count
//   4: ALL_OK (1 iff FAIL==0 && PASS==TOTAL && TOTAL>=44)
//   100: ok (1=valid, 0=error)
//   101: err (0=OK, 1=empty, 2=ctrl, 3=oversized, 4=bad_section, 5=bad_key,
//             6=dup_key, 7=empty_val, 8=bad_ipv4, 9=bad_cidr, 10=bad_mac,
//             11=bad_domain, 12=bad_enum, 13=bad_ident)
//   102: cur_sec (0=none, 1=Match, 2=Network, 3=Route)
//   103: key_count (total valid keys seen)
//   104: line_mode (0=start, 1=comment, 2=section, 3=key, 4=val, 5=saw_cr)
//   105: tok_len
//   106: cur_key (1=Match.Name, 2=Match.MACAddress, 3=Net.DHCP, 4=Net.Address,
//                 5=Net.Gateway, 6=Net.DNS, 7=Net.Domains, 8=Net.IPForward,
//                 9=Net.VLAN, 10=Route.Destination, 11=Route.Gateway)
//   107: val_items (space-separated tokens seen on current key)
//   108: in_tok (0/1)
//   109: seen_match (0/1)
//   110: seen_net (0/1)
//   111: seen_route (0/1)
//   112..122: seen flag for key 1..11
//   123: ipv4_ok (temp scratch)
//   124: ipv4_end (temp scratch)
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
fn is_hex(c: int) -> int =
    (is_digit(c) == 1 || (c >= 97 && c <= 102) || (c >= 65 && c <= 70)) ? 1 : 0;
fn is_name_ch(c: int) -> int =
    (is_alnum(c) == 1 || c == 46 || c == 95 || c == 45 || c == 42 || c == 63 || c == 58) ? 1 : 0;
fn is_vlan_ch(c: int) -> int =
    (is_alnum(c) == 1 || c == 46 || c == 95 || c == 45) ? 1 : 0;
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

// Section matchers
fn is_sec_match(s: ints, n: int) -> int =
    (n == 7 && m6(s, 0, 91, 77, 97, 116, 99, 104) == 1 && gt(s, 6) == 93) ? 1 : 0;
fn is_sec_network(s: ints, n: int) -> int =
    (n == 9 && m8(s, 0, 91, 78, 101, 116, 119, 111, 114, 107) == 1 && gt(s, 8) == 93) ? 1 : 0;
fn is_sec_route(s: ints, n: int) -> int =
    (n == 7 && m6(s, 0, 91, 82, 111, 117, 116, 101) == 1 && gt(s, 6) == 93) ? 1 : 0;

// Key matchers
fn k_name(s: ints, n: int) -> int = (n == 4 && m4(s, 0, 78, 97, 109, 101) == 1) ? 1 : 0;
fn k_mac(s: ints, n: int) -> int =
    (n == 10 && m8(s, 0, 77, 65, 67, 65, 100, 100, 114, 101) == 1 && m2(s, 8, 115, 115) == 1) ? 1 : 0;
fn k_dhcp(s: ints, n: int) -> int = (n == 4 && m4(s, 0, 68, 72, 67, 80) == 1) ? 1 : 0;
fn k_addr(s: ints, n: int) -> int =
    (n == 7 && m6(s, 0, 65, 100, 100, 114, 101, 115) == 1 && gt(s, 6) == 115) ? 1 : 0;
fn k_gw(s: ints, n: int) -> int =
    (n == 7 && m6(s, 0, 71, 97, 116, 101, 119, 97) == 1 && gt(s, 6) == 121) ? 1 : 0;
fn k_dns(s: ints, n: int) -> int = (n == 3 && m3(s, 0, 68, 78, 83) == 1) ? 1 : 0;
fn k_domains(s: ints, n: int) -> int =
    (n == 7 && m6(s, 0, 68, 111, 109, 97, 105, 110) == 1 && gt(s, 6) == 115) ? 1 : 0;
fn k_ipfwd(s: ints, n: int) -> int =
    (n == 9 && m8(s, 0, 73, 80, 70, 111, 114, 119, 97, 114) == 1 && gt(s, 8) == 100) ? 1 : 0;
fn k_vlan(s: ints, n: int) -> int = (n == 4 && m4(s, 0, 86, 76, 65, 78) == 1) ? 1 : 0;
fn k_dest(s: ints, n: int) -> int =
    (n == 11 && m8(s, 0, 68, 101, 115, 116, 105, 110, 97, 116) == 1 && m3(s, 8, 105, 111, 110) == 1) ? 1 : 0;

// Enum matcher: yes | no | ipv4 | ipv6
fn is_dhcp_enum(s: ints, n: int) -> int =
    (n == 3 && m3(s, 0, 121, 101, 115) == 1) ? 1 :
    ((n == 2 && m2(s, 0, 110, 111) == 1) ? 1 :
     ((n == 4 && m4(s, 0, 105, 112, 118, 52) == 1) ? 1 :
      ((n == 4 && m4(s, 0, 105, 112, 118, 54) == 1) ? 1 : 0)));

// Strict octet parser on token buffer starting at pos (no leading zero)
// Returns next pos if valid (0..255), or -1
fn parse_dec_octet(s: ints, pos: int, n: int, maxv: int) -> int =
    (pos >= n || is_digit(gt(s, pos)) == 0) ? -1 :
    let d0 = gt(s, pos) - 48 in
    (d0 == 0) ? ((pos + 1 < n && is_digit(gt(s, pos + 1)) == 1) ? -1 : pos + 1) :
    ((pos + 1 >= n || is_digit(gt(s, pos + 1)) == 0) ? pos + 1 :
     let d1 = gt(s, pos + 1) - 48 in
     let v2 = d0 * 10 + d1 in
     ((pos + 2 >= n || is_digit(gt(s, pos + 2)) == 0) ? ((v2 <= maxv) ? pos + 2 : -1) :
      let d2 = gt(s, pos + 2) - 48 in
      let v3 = v2 * 10 + d2 in
      ((v3 <= maxv) ? pos + 3 : -1)));

// Returns end pos of IPv4 address if valid, or -1
fn parse_ipv4_end(s: ints, n: int) -> int =
    let p1 = parse_dec_octet(s, 0, n, 255) in
    (p1 < 0 || p1 >= n || gt(s, p1) != 46) ? -1 :
    let p2 = parse_dec_octet(s, p1 + 1, n, 255) in
    (p2 < 0 || p2 >= n || gt(s, p2) != 46) ? -1 :
    let p3 = parse_dec_octet(s, p2 + 1, n, 255) in
    (p3 < 0 || p3 >= n || gt(s, p3) != 46) ? -1 :
    parse_dec_octet(s, p3 + 1, n, 255);

fn check_ipv4_ok(s: ints, n: int) -> int =
    let e = parse_ipv4_end(s, n) in
    (e == n) ? 1 : 0;

fn check_cidr_ok(s: ints, n: int) -> int =
    let e = parse_ipv4_end(s, n) in
    (e < 0 || e >= n || gt(s, e) != 47) ? 0 :
    let p = parse_dec_octet(s, e + 1, n, 32) in
    (p == n) ? 1 : 0;

// MACAddress: XX:XX:XX:XX:XX:XX (len 17)
fn hx2(s: ints, o: int) -> int = (is_hex(gt(s, o)) == 1 && is_hex(gt(s, o + 1)) == 1) ? 1 : 0;
fn check_mac_ok(s: ints, n: int) -> int =
    (n != 17) ? 0 :
    (hx2(s, 0) == 1 && gt(s, 2) == 58 &&
     hx2(s, 3) == 1 && gt(s, 5) == 58 &&
     hx2(s, 6) == 1 && gt(s, 8) == 58 &&
     hx2(s, 9) == 1 && gt(s, 11) == 58 &&
     hx2(s, 12) == 1 && gt(s, 14) == 58 &&
     hx2(s, 15) == 1) ? 1 : 0;

// Unrolled domain check (max 48 chars) without nested iterate
fn dom_char_step(s: ints, off: int, n: int, prev: int) -> int =
    (off >= n) ? prev :
    (prev < 0) ? -1 :
    let c = gt(s, off) in
    (c == 46) ? ((prev == 0 || prev == 2) ? -1 : 0) :
    ((c == 45) ? ((prev == 0) ? -1 : 2) :
     ((is_alnum(c) == 1) ? 1 : -1));

fn dom_chk8(s: ints, off: int, n: int, st: int) -> int =
    let r0 = dom_char_step(s, off, n, st) in
    let r1 = dom_char_step(s, off + 1, n, r0) in
    let r2 = dom_char_step(s, off + 2, n, r1) in
    let r3 = dom_char_step(s, off + 3, n, r2) in
    let r4 = dom_char_step(s, off + 4, n, r3) in
    let r5 = dom_char_step(s, off + 5, n, r4) in
    let r6 = dom_char_step(s, off + 6, n, r5) in
    dom_char_step(s, off + 7, n, r6);

fn check_dom_ok(s: ints, n: int) -> int =
    (n < 1 || n > 48) ? 0 :
    let start = (gt(s, 0) == 126) ? 1 : 0 in
    (start >= n) ? 0 :
    let st0 = dom_chk8(s, start, n, 0) in
    let st1 = dom_chk8(s, start + 8, n, st0) in
    let st2 = dom_chk8(s, start + 16, n, st1) in
    let st3 = dom_chk8(s, start + 24, n, st2) in
    let st4 = dom_chk8(s, start + 32, n, st3) in
    let st5 = dom_chk8(s, start + 40, n, st4) in
    (st5 == 1) ? 1 : 0;

// Unrolled Name/VLAN ident check (max 32 chars)
fn nm_chk8(s: ints, off: int, n: int, ok: int, is_vlan: int) -> int =
    let c0 = (off < n && ok == 1) ? ((is_vlan == 1) ? is_vlan_ch(gt(s, off)) : is_name_ch(gt(s, off))) : ok in
    let c1 = (off + 1 < n && c0 == 1) ? ((is_vlan == 1) ? is_vlan_ch(gt(s, off + 1)) : is_name_ch(gt(s, off + 1))) : c0 in
    let c2 = (off + 2 < n && c1 == 1) ? ((is_vlan == 1) ? is_vlan_ch(gt(s, off + 2)) : is_name_ch(gt(s, off + 2))) : c1 in
    let c3 = (off + 3 < n && c2 == 1) ? ((is_vlan == 1) ? is_vlan_ch(gt(s, off + 3)) : is_name_ch(gt(s, off + 3))) : c2 in
    let c4 = (off + 4 < n && c3 == 1) ? ((is_vlan == 1) ? is_vlan_ch(gt(s, off + 4)) : is_name_ch(gt(s, off + 4))) : c3 in
    let c5 = (off + 5 < n && c4 == 1) ? ((is_vlan == 1) ? is_vlan_ch(gt(s, off + 5)) : is_name_ch(gt(s, off + 5))) : c4 in
    let c6 = (off + 6 < n && c5 == 1) ? ((is_vlan == 1) ? is_vlan_ch(gt(s, off + 6)) : is_name_ch(gt(s, off + 6))) : c5 in
    (off + 7 < n && c6 == 1) ? ((is_vlan == 1) ? is_vlan_ch(gt(s, off + 7)) : is_name_ch(gt(s, off + 7))) : c6;

fn check_ident_ok(s: ints, n: int, is_vlan: int) -> int =
    (n < 1 || n > 32) ? 0 :
    let a = nm_chk8(s, 0, n, 1, is_vlan) in
    let b = nm_chk8(s, 8, n, a, is_vlan) in
    let c = nm_chk8(s, 16, n, b, is_vlan) in
    nm_chk8(s, 24, n, c, is_vlan);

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
    let sm = gi(s, 109) in
    let sn = gi(s, 110) in
    let sr = gi(s, 111) in
    let s1 = (is_sec_match(s, n) == 1) ? ((sm == 1) ? fail_s(s, 4) : si(si(s, 102, 1), 109, 1)) :
             ((is_sec_network(s, n) == 1) ? ((sn == 1) ? fail_s(s, 4) : si(si(s, 102, 2), 110, 1)) :
              ((is_sec_route(s, n) == 1) ? ((sr == 1) ? fail_s(s, 4) : si(si(s, 102, 3), 111, 1)) :
               fail_s(s, 4))) in
    reset_tok(s1);

fn lookup_key_id(s: ints, sec: int, n: int) -> int =
    (sec == 1) ? ((k_name(s, n) == 1) ? 1 : ((k_mac(s, n) == 1) ? 2 : 0)) :
    ((sec == 2) ? ((k_dhcp(s, n) == 1) ? 3 :
                   ((k_addr(s, n) == 1) ? 4 :
                    ((k_gw(s, n) == 1) ? 5 :
                     ((k_dns(s, n) == 1) ? 6 :
                      ((k_domains(s, n) == 1) ? 7 :
                       ((k_ipfwd(s, n) == 1) ? 8 :
                        ((k_vlan(s, n) == 1) ? 9 : 0))))))) :
     ((sec == 3) ? ((k_dest(s, n) == 1) ? 10 : ((k_gw(s, n) == 1) ? 11 : 0)) : 0));

fn finish_key_eq(s: ints) -> ints =
    let sec = gi(s, 102) in
    let n = gi(s, 105) in
    let kid = lookup_key_id(s, sec, n) in
    (sec == 0) ? fail_s(s, 4) :
    ((kid == 0) ? fail_s(s, 5) :
     let dup = gi(s, 111 + kid) in
     (dup == 1) ? fail_s(s, 6) :
     let s1 = si(s, 111 + kid, 1) in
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
    let s1 = (kid == 1) ? ((vc >= 1 || check_ident_ok(s, n, 0) == 0) ? fail_s(s, 13) : s) :
             ((kid == 2) ? ((vc >= 1 || check_mac_ok(s, n) == 0) ? fail_s(s, 10) : s) :
              ((kid == 3 || kid == 8) ? ((vc >= 1 || is_dhcp_enum(s, n) == 0) ? fail_s(s, 12) : s) :
               ((kid == 4 || kid == 10) ? ((vc >= 1 || check_cidr_ok(s, n) == 0) ? fail_s(s, 9) : s) :
                ((kid == 5 || kid == 6 || kid == 11) ? ((vc >= 1 || check_ipv4_ok(s, n) == 0) ? fail_s(s, 8) : s) :
                 ((kid == 7) ? ((check_dom_ok(s, n) == 0) ? fail_s(s, 11) : s) :
                  ((kid == 9) ? ((vc >= 1 || check_ident_ok(s, n, 1) == 0) ? fail_s(s, 13) : s) :
                   fail_s(s, 5))))))) in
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

fn clear_seen(s: ints) -> ints =
    let s1 = si(s, 109, 0) in
    let s2 = si(s1, 110, 0) in
    let s3 = si(s2, 111, 0) in
    let s4 = si(s3, 112, 0) in
    let s5 = si(s4, 113, 0) in
    let s6 = si(s5, 114, 0) in
    let s7 = si(s6, 115, 0) in
    let s8 = si(s7, 116, 0) in
    let s9 = si(s8, 117, 0) in
    let s10 = si(s9, 118, 0) in
    let s11 = si(s10, 119, 0) in
    let s12 = si(s11, 120, 0) in
    let s13 = si(s12, 121, 0) in
    si(s13, 122, 0);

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
    let sm = gi(s2, 109) in
    let sn = gi(s2, 110) in
    let sr = gi(s2, 111) in
    let kc = gi(s2, 103) in
    (ok2 == 1 && ((sm == 0 && sn == 0 && sr == 0) || kc < 1)) ? fail_s(s2, 1) : s2;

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

// Byte writers into s[500+off..]
fn w1(s: ints, o: int, a: int) -> ints = ints_set(s, 500 + o, a);
fn w2(s: ints, o: int, a: int, b: int) -> ints = w1(w1(s, o, a), o + 1, b);
fn w3(s: ints, o: int, a: int, b: int, c: int) -> ints = w1(w2(s, o, a, b), o + 2, c);
fn w4(s: ints, o: int, a: int, b: int, c: int, d: int) -> ints = w2(w2(s, o, a, b), o + 2, c, d);
fn w6(s: ints, o: int, a: int, b: int, c: int, d: int, e: int, f: int) -> ints =
    w2(w4(s, o, a, b, c, d), o + 4, e, f);
fn w8(s: ints, o: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int, h: int) -> ints =
    w4(w4(s, o, a, b, c, d), o + 4, e, f, g, h);

// Common headers/fragments
fn w_sm(s: ints, o: int) -> ints = w8(s, o, 91, 77, 97, 116, 99, 104, 93, 10);              // "[Match]\n" (8)
fn w_sn(s: ints, o: int) -> ints = w2(w8(s, o, 91, 78, 101, 116, 119, 111, 114, 107), o + 8, 93, 10); // "[Network]\n" (10)
fn w_sr(s: ints, o: int) -> ints = w8(s, o, 91, 82, 111, 117, 116, 101, 93, 10);              // "[Route]\n" (8)
fn w_kname(s: ints, o: int) -> ints = w6(s, o, 78, 97, 109, 101, 61, 101);                    // "Name=e" (6)
fn w_name_eq(s: ints, o: int) -> ints = w4(s, o, 78, 97, 109, 101);                           // "Name" (4)
fn w_mac_eq(s: ints, o: int) -> ints = w3(w8(s, o, 77, 65, 67, 65, 100, 100, 114, 101), o + 8, 115, 115, 61); // "MACAddress=" (11)
fn w_dhcp_eq(s: ints, o: int) -> ints = w6(s, o, 68, 72, 67, 80, 61, 121);                    // "DHCP=y" (6)
fn w_dhcp_p(s: ints, o: int) -> ints = w4(s, o, 68, 72, 67, 80);                              // "DHCP" (4)
fn w_addr_eq(s: ints, o: int) -> ints = w8(s, o, 65, 100, 100, 114, 101, 115, 115, 61);       // "Address=" (8)
fn w_gw_eq(s: ints, o: int) -> ints = w8(s, o, 71, 97, 116, 101, 119, 97, 121, 61);           // "Gateway=" (8)
fn w_dns_eq(s: ints, o: int) -> ints = w4(s, o, 68, 78, 83, 61);                              // "DNS=" (4)
fn w_dom_eq(s: ints, o: int) -> ints = w8(s, o, 68, 111, 109, 97, 105, 110, 115, 61);         // "Domains=" (8)
fn w_fwd_eq(s: ints, o: int) -> ints = w2(w8(s, o, 73, 80, 70, 111, 114, 119, 97, 114), o + 8, 100, 61); // "IPForward=" (10)
fn w_vlan_eq(s: ints, o: int) -> ints = w6(s, o, 86, 76, 65, 78, 61, 118);                    // "VLAN=v" (6)
fn w_dest_eq(s: ints, o: int) -> ints = w4(w8(s, o, 68, 101, 115, 116, 105, 110, 97, 116), o + 8, 105, 111, 110, 61); // "Destination=" (12)

fn w_yes_nl(s: ints, o: int) -> ints = w4(s, o, 121, 101, 115, 10);                           // "yes\n" (4)
fn w_no_nl(s: ints, o: int) -> ints = w3(s, o, 110, 111, 10);                                 // "no\n" (3)
fn w_eth0(s: ints, o: int) -> ints = w4(s, o, 101, 116, 104, 48);                             // "eth0" (4)
fn w_10_0_0_1(s: ints, o: int) -> ints = w8(s, o, 49, 48, 46, 48, 46, 48, 46, 49);            // "10.0.0.1" (8)
fn w_10_0_0_0_24(s: ints, o: int) -> ints = w3(w8(s, o, 49, 48, 46, 48, 46, 48, 46, 48), o + 8, 47, 50, 52); // "10.0.0.0/24" (11)
fn w_mac_ok(s: ints, o: int) -> ints =
    w1(w8(w8(s, o, 48, 48, 58, 49, 49, 58, 50, 50), o + 8, 58, 97, 97, 58, 98, 98, 58, 99), o + 16, 99); // "00:11:22:aa:bb:cc" (17)

// Valid vectors 0..11 (12 total)
fn run_valid(s: ints) -> ints =
    // 0: "[Match]\nName=eth0\n" (18)
    let s0 = rec_vec(w1(w4(w1(w_name_eq(w_sm(s, 0), 8), 12, 61), 13, 101, 116, 104, 48), 17, 10), 0, 18, 1) in
    // 1: "[Match]\nName=enp*\n" (18)
    let s1 = rec_vec(w1(w4(w1(w_name_eq(w_sm(s0, 0), 8), 12, 61), 13, 101, 110, 112, 42), 17, 10), 1, 18, 1) in
    // 2: "[Match]\nMACAddress=00:11:22:aa:bb:cc\n" (37)
    let s2 = rec_vec(w1(w_mac_ok(w_mac_eq(w_sm(s1, 0), 8), 19), 36, 10), 2, 37, 1) in
    // 3: "[Network]\nDHCP=yes\n" (19)
    let s3 = rec_vec(w_yes_nl(w1(w_dhcp_p(w_sn(s2, 0), 10), 14, 61), 15), 3, 19, 1) in
    // 4: "[Network]\nDHCP=ipv4\n" (20)
    let s4 = rec_vec(w1(w4(w1(w_dhcp_p(w_sn(s3, 0), 10), 14, 61), 15, 105, 112, 118, 52), 19, 10), 4, 20, 1) in
    // 5: "[Network]\nDHCP=ipv6\n" (20)
    let s5 = rec_vec(w1(w4(w1(w_dhcp_p(w_sn(s4, 0), 10), 14, 61), 15, 105, 112, 118, 54), 19, 10), 5, 20, 1) in
    // 6: "[Network]\nAddress=10.0.0.0/24\n" (30)
    let s6 = rec_vec(w1(w_10_0_0_0_24(w_addr_eq(w_sn(s5, 0), 10), 18), 29, 10), 6, 30, 1) in
    // 7: "[Network]\nGateway=10.0.0.1\nDNS=1.1.1.1\n" (39)
    let t7 = w8(w_dns_eq(w1(w_10_0_0_1(w_gw_eq(w_sn(s6, 0), 10), 18), 26, 10), 27), 31, 49, 46, 49, 46, 49, 46, 49, 10) in
    let s7 = rec_vec(t7, 7, 39, 1) in
    // 8: "[Network]\nDomains=~lan ex.com\n" (30)
    let t8 = w4(w8(w_dom_eq(w_sn(s7, 0), 10), 18, 126, 108, 97, 110, 32, 101, 120, 46), 26, 99, 111, 109, 10) in
    let s8 = rec_vec(t8, 8, 30, 1) in
    // 9: "[Network]\nIPForward=no\nVLAN=vlan10\n" (35)
    let t9 = w6(w_vlan_eq(w_no_nl(w_fwd_eq(w_sn(s8, 0), 10), 20), 23), 29, 108, 97, 110, 49, 48, 10) in
    let s9 = rec_vec(t9, 9, 35, 1) in
    // 10: "[Route]\nDestination=10.0.0.0/24\nGateway=10.0.0.1\n" (49)
    let t10 = w1(w_10_0_0_1(w_gw_eq(w1(w_10_0_0_0_24(w_dest_eq(w_sr(s9, 0), 8), 20), 31, 10), 32), 40), 48, 10) in
    let s10 = rec_vec(t10, 10, 49, 1) in
    // 11: CRLF + '#' + ';' + spaces + no trailing LF: "# c\r\n; d\r\n[Network]\r\nDHCP = no" (31)
    let t11 = w4(w8(w2(w8(w4(w6(s10, 0, 35, 32, 99, 13, 10, 59), 6, 32, 100, 13, 10), 10, 91, 78, 101, 116, 119, 111, 114, 107), 18, 93, 13), 20, 10, 68, 72, 67, 80, 32, 61, 32), 28, 110, 111, 32, 35) in
    rec_vec(t11, 11, 30, 1);

// Structural/bounds/unknown/duplicate rejections 12..27 (16 total)
fn run_bad_struct(s: ints) -> ints =
    // 12: empty (0)
    let s12 = rec_vec(s, 12, 0, 0) in
    // 13: comments only: "# a\n; b\n" (8)
    let s13 = rec_vec(w8(s12, 0, 35, 32, 97, 10, 59, 32, 98, 10), 13, 8, 0) in
    // 14: oversized (n=257)
    let s14 = rec_vec(s13, 14, 257, 0) in
    // 15: section only (no keys): "[Network]\n" (10)
    let s15 = rec_vec(w_sn(s14, 0), 15, 10, 0) in
    // 16: missing section header: "DHCP=yes\n" (9)
    let s16 = rec_vec(w_yes_nl(w1(w_dhcp_p(s15, 0), 4, 61), 5), 16, 9, 0) in
    // 17: unknown section: "[Link]\nName=eth0\n" (17)
    let t17 = w1(w_eth0(w1(w_name_eq(w8(s16, 0, 91, 76, 105, 110, 107, 93, 10, 78), 7), 11, 61), 12), 16, 10) in
    let s17 = rec_vec(w1(w_eth0(w1(w_name_eq(w6(w1(s16, 0, 91), 1, 76, 105, 110, 107, 93, 10), 7), 11, 61), 12), 16, 10), 17, 17, 0) in
    // 18: duplicate [Match]: "[Match]\n[Match]\nName=eth0\n" (26)
    let s18 = rec_vec(w1(w_eth0(w1(w_name_eq(w_sm(w_sm(s17, 0), 8), 16), 20, 61), 21), 25, 10), 18, 26, 0) in
    // 19: duplicate [Network]: "[Network]\n[Network]\nDHCP=no\n" (28)
    let s19 = rec_vec(w_no_nl(w1(w_dhcp_p(w_sn(w_sn(s18, 0), 10), 20), 24, 61), 25), 19, 28, 0) in
    // 20: duplicate [Route]: "[Route]\n[Route]\nGateway=10.0.0.1\n" (33)
    let s20 = rec_vec(w1(w_10_0_0_1(w_gw_eq(w_sr(w_sr(s19, 0), 8), 16), 24), 32, 10), 20, 33, 0) in
    // 21: unknown key in [Match]: "[Match]\nFoo=eth0\n" (17)
    let s21 = rec_vec(w1(w_eth0(w4(w_sm(s20, 0), 8, 70, 111, 111, 61), 12), 16, 10), 21, 17, 0) in
    // 22: wrong section key: "[Match]\nDHCP=yes\n" (17)
    let s22 = rec_vec(w_yes_nl(w1(w_dhcp_p(w_sm(s21, 0), 8), 12, 61), 13), 22, 17, 0) in
    // 23: wrong section key: "[Route]\nDNS=10.0.0.1\n" (21)
    let s23 = rec_vec(w1(w_10_0_0_1(w_dns_eq(w_sr(s22, 0), 8), 12), 20, 10), 23, 21, 0) in
    // 24: duplicate key: "[Network]\nDHCP=yes\nDHCP=no\n" (27)
    let t24 = w_no_nl(w1(w_dhcp_p(w_yes_nl(w1(w_dhcp_p(w_sn(s23, 0), 10), 14, 61), 15), 19), 23, 61), 24) in
    let s24 = rec_vec(t24, 24, 27, 0) in
    // 25: missing '=': "[Network]\nDHCP\n" (15)
    let s25 = rec_vec(w1(w_dhcp_p(w_sn(s24, 0), 10), 14, 10), 25, 15, 0) in
    // 26: empty value: "[Network]\nDNS=\n" (15)
    let s26 = rec_vec(w1(w_dns_eq(w_sn(s25, 0), 10), 14, 10), 26, 15, 0) in
    // 27: unclosed section: "[Network\nDHCP=no\n" (17)
    let t27 = w_no_nl(w1(w_dhcp_p(w1(w8(s26, 0, 91, 78, 101, 116, 119, 111, 114, 107), 8, 10), 9), 13, 61), 14) in
    rec_vec(t27, 27, 17, 0);

// Value/IPv4/CIDR/MAC/Name/Domains/ctrl rejections 28..43 (16 total)
fn run_bad_vals(s: ints) -> ints =
    // 28: bad IPv4 octet 256: "[Network]\nDNS=256.1.1.1\n" (24)
    let s28 = rec_vec(w2(w8(w_dns_eq(w_sn(s, 0), 10), 14, 50, 53, 54, 46, 49, 46, 49, 46), 22, 49, 10), 28, 24, 0) in
    // 29: bad IPv4 leading zero: "[Network]\nDNS=01.1.1.1\n" (23)
    let s29 = rec_vec(w1(w8(w_dns_eq(w_sn(s28, 0), 10), 14, 48, 49, 46, 49, 46, 49, 46, 49), 22, 10), 29, 23, 0) in
    // 30: bad Gateway (3 octets): "[Network]\nGateway=1.2.3\n" (24)
    let s30 = rec_vec(w6(w_gw_eq(w_sn(s29, 0), 10), 18, 49, 46, 50, 46, 51, 10), 30, 24, 0) in
    // 31: Address missing CIDR: "[Network]\nAddress=10.0.0.1\n" (27)
    let s31 = rec_vec(w1(w_10_0_0_1(w_addr_eq(w_sn(s30, 0), 10), 18), 26, 10), 31, 27, 0) in
    // 32: Address CIDR /33: "[Network]\nAddress=10.0.0.0/33\n" (30)
    let t32 = w4(w8(w_addr_eq(w_sn(s31, 0), 10), 18, 49, 48, 46, 48, 46, 48, 46, 48), 26, 47, 51, 51, 10) in
    let s32 = rec_vec(t32, 32, 30, 0) in
    // 33: Address CIDR leading zero /08: "[Network]\nAddress=10.0.0.0/08\n" (30)
    let t33 = w4(w8(w_addr_eq(w_sn(s32, 0), 10), 18, 49, 48, 46, 48, 46, 48, 46, 48), 26, 47, 48, 56, 10) in
    let s33 = rec_vec(t33, 33, 30, 0) in
    // 34: Route Destination missing CIDR: "[Route]\nDestination=10.0.0.1\n" (29)
    let s34 = rec_vec(w1(w_10_0_0_1(w_dest_eq(w_sr(s33, 0), 8), 20), 28, 10), 34, 29, 0) in
    // 35: Route Gateway bad IP: "[Route]\nGateway=999.0.0.1\n" (26)
    let t35 = w2(w8(w_gw_eq(w_sr(s34, 0), 8), 16, 57, 57, 57, 46, 48, 46, 48, 46), 24, 49, 10) in
    let s35 = rec_vec(t35, 35, 26, 0) in
    // 36: MACAddress bad hex 'zz': "[Match]\nMACAddress=00:11:22:aa:bb:zz\n" (37)
    let s36 = rec_vec(w3(w_mac_ok(w_mac_eq(w_sm(s35, 0), 8), 19), 34, 122, 122, 10), 36, 37, 0) in
    // 37: MACAddress too short: "[Match]\nMACAddress=00:11:22\n" (28)
    let s37 = rec_vec(w1(w8(w_mac_eq(w_sm(s36, 0), 8), 19, 48, 48, 58, 49, 49, 58, 50, 50), 27, 10), 37, 28, 0) in
    // 38: Name illegal char '/': "[Match]\nName=eth/0\n" (19)
    let s38 = rec_vec(w6(w1(w_name_eq(w_sm(s37, 0), 8), 12, 61), 13, 101, 116, 104, 47, 48, 10), 38, 19, 0) in
    // 39: Domains leading dot: "[Network]\nDomains=.lan\n" (23)
    let s39 = rec_vec(w1(w4(w_dom_eq(w_sn(s38, 0), 10), 18, 46, 108, 97, 110), 22, 10), 39, 23, 0) in
    // 40: Domains trailing hyphen: "[Network]\nDomains=lan-\n" (23)
    let s40 = rec_vec(w1(w4(w_dom_eq(w_sn(s39, 0), 10), 18, 108, 97, 110, 45), 22, 10), 40, 23, 0) in
    // 41: DHCP bad enum: "[Network]\nDHCP=auto\n" (20)
    let s41 = rec_vec(w1(w4(w1(w_dhcp_p(w_sn(s40, 0), 10), 14, 61), 15, 97, 117, 116, 111), 19, 10), 41, 20, 0) in
    // 42: control byte NUL: "[Network]\nDHCP=no\0\n" (19)
    let s42 = rec_vec(w4(w1(w_dhcp_p(w_sn(s41, 0), 10), 14, 61), 15, 110, 111, 0, 10), 42, 19, 0) in
    // 43: bare CR without LF: "[Network]\nDHCP=no\r" (18)
    rec_vec(w3(w1(w_dhcp_p(w_sn(s42, 0), 10), 14, 61), 15, 110, 111, 13), 43, 18, 0);

fn main(s: ints) -> ints =
    let s0 = ints_set(s, 0, 1397638473) in // 0x534E4549 ("SNEI")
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
