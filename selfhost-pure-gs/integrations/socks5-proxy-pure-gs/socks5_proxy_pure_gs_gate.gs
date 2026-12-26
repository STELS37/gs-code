// Pure-GS zero-libc RFC 1928/1929 SOCKS5 Framing & Anti-SSRF Guard
// Strict linear s:ints, zero recursion, zero libc
// ABI: region=8192 int32s (32768 B), summary at s[7936..7943] (offset 31744)
// Summary: (err=0, passed, total, last_fail, adv_ok_cnt, abi_ver=1, magic=0x534F4335 "SOC5", det_ok)

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn be16(s:ints, off:int) -> int = (r(s, off) << 8) | r(s, off + 1);

fn is_ctrl_or_ws(c:int) -> int = (c <= 32 || c == 127) ? 1 : 0;
fn is_dom_char(c:int) -> int =
  ((c >= 48 && c <= 57) || (c >= 65 && c <= 90) || (c >= 97 && c <= 122) || c == 45 || c == 46 || c == 95) ? 1 : 0;

// --- IPv4 anti-SSRF guard (4 bytes at off..off+3) ---
fn check_ipv4_ssrf(s:ints, off:int, strict:int) -> int =
  r(s, off) == 127 ? 8 :
  (r(s, off) == 0 ? 9 :
  ((r(s, off) == 169 && r(s, off + 1) == 254) ? 10 :
  (strict == 1 ?
    (r(s, off) == 10 ? 11 :
    ((r(s, off) == 172 && r(s, off + 1) >= 16 && r(s, off + 1) <= 31) ? 11 :
    ((r(s, off) == 192 && r(s, off + 1) == 168) ? 11 : 0))) :
    0)));

// --- IPv6 anti-SSRF guard (16 bytes at off..off+15) ---
fn is_v6_zero_prefix10(s:ints, off:int) -> int =
  (r(s, off)==0 && r(s, off+1)==0 && r(s, off+2)==0 && r(s, off+3)==0 && r(s, off+4)==0 &&
   r(s, off+5)==0 && r(s, off+6)==0 && r(s, off+7)==0 && r(s, off+8)==0 && r(s, off+9)==0) ? 1 : 0;

fn is_v6_zero_12(s:ints, off:int) -> int =
  (is_v6_zero_prefix10(s, off) == 1 && r(s, off+10)==0 && r(s, off+11)==0) ? 1 : 0;

fn is_v6_loopback(s:ints, off:int) -> int =
  (is_v6_zero_12(s, off) == 1 && r(s, off+12)==0 && r(s, off+13)==0 && r(s, off+14)==0 && r(s, off+15)==1) ? 1 : 0;

fn is_v6_unspec(s:ints, off:int) -> int =
  (is_v6_zero_12(s, off) == 1 && r(s, off+12)==0 && r(s, off+13)==0 && r(s, off+14)==0 && r(s, off+15)==0) ? 1 : 0;

fn is_v6_mapped_v4(s:ints, off:int) -> int =
  (is_v6_zero_prefix10(s, off) == 1 && r(s, off+10)==255 && r(s, off+11)==255) ? 1 : 0;

fn check_ipv6_ssrf(s:ints, off:int, strict:int) -> int =
  is_v6_loopback(s, off) == 1 ? 8 :
  (is_v6_unspec(s, off) == 1 ? 9 :
  (is_v6_mapped_v4(s, off) == 1 ? check_ipv4_ssrf(s, off + 12, strict) :
  ((r(s, off) == 254 && (r(s, off + 1) & 192) == 128) ? 10 :
  ((strict == 1 && (r(s, off) & 254) == 252) ? 11 : 0))));

// --- Domain validation (bytes at off..off+dlen-1, rejects empty, trailing/leading dot, "..", control) ---
fn dom_step(s:ints, i:int) -> ints =
  (r(s, 1002) != 0 || i >= r(s, 1011)) ? s :
  (is_dom_char(r(s, r(s, 1010) + i)) == 0 ? w(s, 1002, 13) :
  ((r(s, r(s, 1010) + i) == 46 && i > 0 && r(s, r(s, 1010) + i - 1) == 46) ? w(s, 1002, 13) : s));

fn check_domain(s:ints, off:int, dlen:int) -> ints =
  (dlen <= 0 || dlen > 253) ? w(s, 1002, 13) :
  ((r(s, off) == 46 || r(s, off + dlen - 1) == 46) ? w(s, 1002, 13) :
  iterate(dom_step, dlen, w(w(s, 1010, off), 1011, dlen)));

// --- Credential byte check (rejects control bytes <=0x1F or 0x7F) ---
fn cred_step(s:ints, i:int) -> ints =
  (r(s, 1002) != 0 || i >= r(s, 1011)) ? s :
  ((r(s, r(s, 1010) + i) <= 31 || r(s, r(s, 1010) + i) == 127) ? w(s, 1002, 4) : s);

fn check_cred_range(s:ints, off:int, clen:int) -> ints =
  clen <= 0 ? w(s, 1002, 4) :
  iterate(cred_step, clen, w(w(s, 1010, off), 1011, clen));

// --- 0: Greeting (VER=5, NMETHODS, METHODS...) ---
fn check_greeting(s:ints, ln:int) -> ints =
  ln < 2 ? w(s, 1002, 2) :
  (r(s, 0) != 5 ? w(s, 1002, 1) :
  (r(s, 1) == 0 ? w(s, 1002, 3) :
  (2 + r(s, 1) != ln ? w(s, 1002, 2) : s)));

// --- 4: Method selection reply (VER=5, METHOD) ---
fn check_method_reply(s:ints, ln:int) -> ints =
  ln != 2 ? w(s, 1002, 2) :
  (r(s, 0) != 5 ? w(s, 1002, 1) :
  ((r(s, 1) == 255 || (r(s, 1) != 0 && r(s, 1) != 2)) ? w(s, 1002, 3) : s));

// --- 1: RFC 1929 Username/Password Auth (VER=1, ULEN, UNAME, PLEN, PASSWD) ---
fn check_auth_pw(s:ints, ulen:int, ln:int) -> ints =
  r(s, 1002) != 0 ? s :
  ((2 + ulen >= ln) ? w(s, 1002, 2) :
  (r(s, 2 + ulen) == 0 ? w(s, 1002, 4) :
  ((3 + ulen + r(s, 2 + ulen) != ln) ? w(s, 1002, 2) :
  check_cred_range(s, 3 + ulen, r(s, 2 + ulen)))));

fn check_auth_go(s:ints, ulen:int, ln:int) -> ints =
  ulen == 0 ? w(s, 1002, 4) :
  (2 + ulen >= ln ? w(s, 1002, 2) :
  check_auth_pw(check_cred_range(s, 2, ulen), ulen, ln));

fn check_auth(s:ints, ln:int) -> ints =
  ln < 3 ? w(s, 1002, 2) :
  (r(s, 0) != 1 ? w(s, 1002, 1) :
  check_auth_go(s, r(s, 1), ln));

// --- 2/3: SOCKS5 Request & Reply framing + Anti-SSRF ---
fn check_port_after(s:ints, port_off:int) -> ints =
  r(s, 1002) != 0 ? s : (be16(s, port_off) == 0 ? w(s, 1002, 12) : s);

fn check_addr_v4(s:ints, ln:int, strict:int) -> ints =
  ln != 10 ? w(s, 1002, 2) :
  check_port_after(w(s, 1002, check_ipv4_ssrf(s, 4, strict)), 8);

fn check_addr_v6(s:ints, ln:int, strict:int) -> ints =
  ln != 22 ? w(s, 1002, 2) :
  check_port_after(w(s, 1002, check_ipv6_ssrf(s, 4, strict)), 20);

fn check_addr_dom(s:ints, ln:int) -> ints =
  ln < 7 ? w(s, 1002, 2) :
  ((7 + r(s, 4) != ln) ? w(s, 1002, 2) :
  check_port_after(check_domain(s, 5, r(s, 4)), 5 + r(s, 4)));

fn check_req_rep_addr(s:ints, ln:int, strict:int) -> ints =
  r(s, 3) == 1 ? check_addr_v4(s, ln, strict) :
  (r(s, 3) == 4 ? check_addr_v6(s, ln, strict) :
  (r(s, 3) == 3 ? check_addr_dom(s, ln) : w(s, 1002, 7)));

fn check_req_rep(s:ints, ln:int, is_reply:int, strict:int) -> ints =
  ln < 7 ? w(s, 1002, 2) :
  (r(s, 0) != 5 ? w(s, 1002, 1) :
  (is_reply == 0 && (r(s, 1) < 1 || r(s, 1) > 3) ? w(s, 1002, 5) :
  (r(s, 2) != 0 ? w(s, 1002, 6) :
  check_req_rep_addr(s, ln, strict))));

fn verify_socks5(s:ints, kind:int, ln:int, strict:int) -> ints =
  kind == 0 ? check_greeting(w(s, 1002, 0), ln) :
  (kind == 1 ? check_auth(w(s, 1002, 0), ln) :
  (kind == 2 ? check_req_rep(w(s, 1002, 0), ln, 0, strict) :
  (kind == 3 ? check_req_rep(w(s, 1002, 0), ln, 1, strict) :
  check_method_reply(w(s, 1002, 0), ln))));

fn rec_done(s:ints, idx:int, pass:int, is_adv:int) -> ints =
  w(w(w(w(w(s, 7000 + idx, pass), 1052, r(s, 1052) + 1),
    1051, r(s, 1051) + (pass == 1 ? 1 : 0)),
    1053, pass == 1 ? r(s, 1053) : idx),
    1054, r(s, 1054) + ((is_adv == 1 && pass == 1) ? 1 : 0));

fn rec_after(s:ints, idx:int, exp_err:int) -> ints =
  rec_done(s, idx, r(s, 1002) == exp_err ? 1 : 0, exp_err != 0 ? 1 : 0);

fn run_chk(s:ints, idx:int, kind:int, ln:int, strict:int, exp_err:int) -> ints =
  rec_after(verify_socks5(s, kind, ln, strict), idx, exp_err);

fn pkt_1(s:ints) -> ints = w(w(w(w(s, 0, 5), 1, 2), 2, 0), 3, 2);
fn chk_1(s:ints) -> ints = run_chk(pkt_1(s), 1, 0, 4, 1, 0);
fn pkt_2(s:ints) -> ints = w(w(w(s, 0, 4), 1, 1), 2, 2);
fn chk_2(s:ints) -> ints = run_chk(pkt_2(s), 2, 0, 3, 1, 1);
fn pkt_3(s:ints) -> ints = w(w(s, 0, 5), 1, 0);
fn chk_3(s:ints) -> ints = run_chk(pkt_3(s), 3, 0, 2, 1, 3);
fn pkt_4(s:ints) -> ints = w(w(w(s, 0, 5), 1, 2), 2, 0);
fn chk_4(s:ints) -> ints = run_chk(pkt_4(s), 4, 0, 3, 1, 2);
fn pkt_5(s:ints) -> ints = w(w(s, 0, 5), 1, 255);
fn chk_5(s:ints) -> ints = run_chk(pkt_5(s), 5, 4, 2, 1, 3);
fn pkt_6(s:ints) -> ints = w(w(s, 0, 5), 1, 2);
fn chk_6(s:ints) -> ints = run_chk(pkt_6(s), 6, 4, 2, 1, 0);
fn pkt_7(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 0, 1), 1, 5), 2, 97), 3, 108), 4, 105), 5, 99), 6, 101), 7, 7), 8, 115), 9, 51), 10, 99), 11, 114), 12, 51), 13, 116), 14, 33);
fn chk_7(s:ints) -> ints = run_chk(pkt_7(s), 7, 1, 15, 1, 0);
fn pkt_8(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(s, 0, 2), 1, 5), 2, 97), 3, 108), 4, 105), 5, 99), 6, 101), 7, 2), 8, 112), 9, 119);
fn chk_8(s:ints) -> ints = run_chk(pkt_8(s), 8, 1, 10, 1, 1);
fn pkt_9(s:ints) -> ints = w(w(w(w(w(s, 0, 1), 1, 0), 2, 2), 3, 112), 4, 119);
fn chk_9(s:ints) -> ints = run_chk(pkt_9(s), 9, 1, 5, 1, 4);
fn pkt_10(s:ints) -> ints = w(w(w(w(w(w(w(w(s, 0, 1), 1, 5), 2, 97), 3, 108), 4, 105), 5, 99), 6, 101), 7, 0);
fn chk_10(s:ints) -> ints = run_chk(pkt_10(s), 10, 1, 8, 1, 4);
fn pkt_11(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(s, 0, 1), 1, 7), 2, 97), 3, 108), 4, 105), 5, 13), 6, 10), 7, 99), 8, 101), 9, 2), 10, 112), 11, 119);
fn chk_11(s:ints) -> ints = run_chk(pkt_11(s), 11, 1, 12, 1, 4);
fn pkt_12(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(s, 0, 1), 1, 5), 2, 97), 3, 108), 4, 105), 5, 99), 6, 101), 7, 4), 8, 112), 9, 119), 10, 0), 11, 120);
fn chk_12(s:ints) -> ints = run_chk(pkt_12(s), 12, 1, 12, 1, 4);
fn pkt_13(s:ints) -> ints = w(w(w(w(s, 0, 1), 1, 5), 2, 65), 3, 66);
fn chk_13(s:ints) -> ints = run_chk(pkt_13(s), 13, 1, 4, 1, 2);
fn pkt_14(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(s, 0, 5), 1, 1), 2, 0), 3, 1), 4, 93), 5, 184), 6, 216), 7, 34), 8, 1), 9, 187);
fn chk_14(s:ints) -> ints = run_chk(pkt_14(s), 14, 2, 10, 1, 0);
fn pkt_15(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(s, 0, 5), 1, 2), 2, 0), 3, 1), 4, 93), 5, 184), 6, 216), 7, 34), 8, 31), 9, 144);
fn chk_15(s:ints) -> ints = run_chk(pkt_15(s), 15, 2, 10, 1, 0);
fn pkt_16(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(s, 0, 5), 1, 3), 2, 0), 3, 1), 4, 93), 5, 184), 6, 216), 7, 34), 8, 20), 9, 233);
fn chk_16(s:ints) -> ints = run_chk(pkt_16(s), 16, 2, 10, 1, 0);
fn pkt_17(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(s, 0, 4), 1, 1), 2, 0), 3, 1), 4, 93), 5, 184), 6, 216), 7, 34), 8, 1), 9, 187);
fn chk_17(s:ints) -> ints = run_chk(pkt_17(s), 17, 2, 10, 1, 1);
fn pkt_18(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(s, 0, 5), 1, 4), 2, 0), 3, 1), 4, 93), 5, 184), 6, 216), 7, 34), 8, 1), 9, 187);
fn chk_18(s:ints) -> ints = run_chk(pkt_18(s), 18, 2, 10, 1, 5);
fn pkt_19(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(s, 0, 5), 1, 1), 2, 1), 3, 1), 4, 93), 5, 184), 6, 216), 7, 34), 8, 1), 9, 187);
fn chk_19(s:ints) -> ints = run_chk(pkt_19(s), 19, 2, 10, 1, 6);
fn pkt_20(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(s, 0, 5), 1, 1), 2, 0), 3, 2), 4, 93), 5, 184), 6, 216), 7, 34), 8, 1), 9, 187);
fn chk_20(s:ints) -> ints = run_chk(pkt_20(s), 20, 2, 10, 1, 7);
fn pkt_21(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(s, 0, 5), 1, 1), 2, 0), 3, 1), 4, 93), 5, 184), 6, 216), 7, 34), 8, 1), 9, 187), 10, 0);
fn chk_21(s:ints) -> ints = run_chk(pkt_21(s), 21, 2, 11, 1, 2);
fn pkt_22(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(s, 0, 5), 1, 1), 2, 0), 3, 1), 4, 93), 5, 184), 6, 216), 7, 34), 8, 0), 9, 0);
fn chk_22(s:ints) -> ints = run_chk(pkt_22(s), 22, 2, 10, 1, 12);
fn pkt_23(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(s, 0, 5), 1, 0), 2, 0), 3, 1), 4, 93), 5, 184), 6, 216), 7, 34), 8, 1), 9, 187);
fn chk_23(s:ints) -> ints = run_chk(pkt_23(s), 23, 3, 10, 1, 0);
fn pkt_24(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(s, 0, 5), 1, 0), 2, 9), 3, 1), 4, 93), 5, 184), 6, 216), 7, 34), 8, 1), 9, 187);
fn chk_24(s:ints) -> ints = run_chk(pkt_24(s), 24, 3, 10, 1, 6);
fn pkt_25(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(s, 0, 5), 1, 1), 2, 0), 3, 1), 4, 127), 5, 0), 6, 0), 7, 1), 8, 0), 9, 80);
fn chk_25(s:ints) -> ints = run_chk(pkt_25(s), 25, 2, 10, 1, 8);
fn pkt_26(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(s, 0, 5), 1, 1), 2, 0), 3, 1), 4, 127), 5, 5), 6, 5), 7, 5), 8, 31), 9, 144);
fn chk_26(s:ints) -> ints = run_chk(pkt_26(s), 26, 2, 10, 0, 8);
fn pkt_27(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(s, 0, 5), 1, 1), 2, 0), 3, 1), 4, 0), 5, 0), 6, 0), 7, 0), 8, 0), 9, 80);
fn chk_27(s:ints) -> ints = run_chk(pkt_27(s), 27, 2, 10, 1, 9);
fn pkt_28(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(s, 0, 5), 1, 1), 2, 0), 3, 1), 4, 0), 5, 1), 6, 2), 7, 3), 8, 0), 9, 80);
fn chk_28(s:ints) -> ints = run_chk(pkt_28(s), 28, 2, 10, 1, 9);
fn pkt_29(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(s, 0, 5), 1, 1), 2, 0), 3, 1), 4, 169), 5, 254), 6, 169), 7, 254), 8, 0), 9, 80);
fn chk_29(s:ints) -> ints = run_chk(pkt_29(s), 29, 2, 10, 1, 10);
fn pkt_30(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(s, 0, 5), 1, 1), 2, 0), 3, 1), 4, 10), 5, 0), 6, 0), 7, 5), 8, 0), 9, 80);
fn chk_30(s:ints) -> ints = run_chk(pkt_30(s), 30, 2, 10, 1, 11);
fn pkt_31(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(s, 0, 5), 1, 1), 2, 0), 3, 1), 4, 172), 5, 16), 6, 0), 7, 1), 8, 0), 9, 80);
fn chk_31(s:ints) -> ints = run_chk(pkt_31(s), 31, 2, 10, 1, 11);
fn pkt_32(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(s, 0, 5), 1, 1), 2, 0), 3, 1), 4, 192), 5, 168), 6, 1), 7, 1), 8, 0), 9, 80);
fn chk_32(s:ints) -> ints = run_chk(pkt_32(s), 32, 2, 10, 1, 11);
fn pkt_33(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(s, 0, 5), 1, 1), 2, 0), 3, 1), 4, 10), 5, 0), 6, 0), 7, 5), 8, 0), 9, 80);
fn chk_33(s:ints) -> ints = run_chk(pkt_33(s), 33, 2, 10, 0, 0);
fn pkt_34(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 0, 5), 1, 1), 2, 0), 3, 4), 4, 38), 5, 6), 6, 40), 7, 0), 8, 2), 9, 32), 10, 0), 11, 1), 12, 2), 13, 72), 14, 24), 15, 147), 16, 37), 17, 200), 18, 25), 19, 70), 20, 1), 21, 187);
fn chk_34(s:ints) -> ints = run_chk(pkt_34(s), 34, 2, 22, 1, 0);
fn pkt_35(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 0, 5), 1, 1), 2, 0), 3, 4), 4, 0), 5, 0), 6, 0), 7, 0), 8, 0), 9, 0), 10, 0), 11, 0), 12, 0), 13, 0), 14, 0), 15, 0), 16, 0), 17, 0), 18, 0), 19, 1), 20, 1), 21, 187);
fn chk_35(s:ints) -> ints = run_chk(pkt_35(s), 35, 2, 22, 1, 8);
fn pkt_36(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 0, 5), 1, 1), 2, 0), 3, 4), 4, 0), 5, 0), 6, 0), 7, 0), 8, 0), 9, 0), 10, 0), 11, 0), 12, 0), 13, 0), 14, 0), 15, 0), 16, 0), 17, 0), 18, 0), 19, 0), 20, 1), 21, 187);
fn chk_36(s:ints) -> ints = run_chk(pkt_36(s), 36, 2, 22, 1, 9);
fn pkt_37(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 0, 5), 1, 1), 2, 0), 3, 4), 4, 254), 5, 128), 6, 0), 7, 0), 8, 0), 9, 0), 10, 0), 11, 0), 12, 0), 13, 0), 14, 0), 15, 0), 16, 0), 17, 0), 18, 0), 19, 1), 20, 1), 21, 187);
fn chk_37(s:ints) -> ints = run_chk(pkt_37(s), 37, 2, 22, 1, 10);
fn pkt_38(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 0, 5), 1, 1), 2, 0), 3, 4), 4, 253), 5, 18), 6, 52), 7, 86), 8, 120), 9, 154), 10, 0), 11, 0), 12, 0), 13, 0), 14, 0), 15, 0), 16, 0), 17, 0), 18, 0), 19, 1), 20, 1), 21, 187);
fn chk_38(s:ints) -> ints = run_chk(pkt_38(s), 38, 2, 22, 1, 11);
fn pkt_39(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 0, 5), 1, 1), 2, 0), 3, 4), 4, 0), 5, 0), 6, 0), 7, 0), 8, 0), 9, 0), 10, 0), 11, 0), 12, 0), 13, 0), 14, 255), 15, 255), 16, 127), 17, 0), 18, 0), 19, 1), 20, 1), 21, 187);
fn chk_39(s:ints) -> ints = run_chk(pkt_39(s), 39, 2, 22, 1, 8);
fn pkt_40(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 0, 5), 1, 1), 2, 0), 3, 4), 4, 0), 5, 0), 6, 0), 7, 0), 8, 0), 9, 0), 10, 0), 11, 0), 12, 0), 13, 0), 14, 255), 15, 255), 16, 169), 17, 254), 18, 169), 19, 254), 20, 0), 21, 80);
fn chk_40(s:ints) -> ints = run_chk(pkt_40(s), 40, 2, 22, 1, 10);
fn pkt_41(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 0, 5), 1, 1), 2, 0), 3, 3), 4, 11), 5, 101), 6, 120), 7, 97), 8, 109), 9, 112), 10, 108), 11, 101), 12, 46), 13, 99), 14, 111), 15, 109), 16, 1), 17, 187);
fn chk_41(s:ints) -> ints = run_chk(pkt_41(s), 41, 2, 18, 1, 0);
fn pkt_42(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 0, 5), 1, 1), 2, 0), 3, 3), 4, 12), 5, 101), 6, 120), 7, 97), 8, 109), 9, 112), 10, 108), 11, 101), 12, 46), 13, 99), 14, 111), 15, 109), 16, 46), 17, 1), 18, 187);
fn chk_42(s:ints) -> ints = run_chk(pkt_42(s), 42, 2, 19, 1, 13);
fn pkt_43(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 0, 5), 1, 1), 2, 0), 3, 3), 4, 10), 5, 101), 6, 118), 7, 105), 8, 108), 9, 46), 10, 99), 11, 111), 12, 109), 13, 13), 14, 10), 15, 0), 16, 80);
fn chk_43(s:ints) -> ints = run_chk(pkt_43(s), 43, 2, 17, 1, 13);
fn pkt_44(s:ints) -> ints = w(w(w(w(w(w(w(s, 0, 5), 1, 1), 2, 0), 3, 3), 4, 0), 5, 0), 6, 80);
fn chk_44(s:ints) -> ints = run_chk(pkt_44(s), 44, 2, 7, 1, 13);

fn run_all(s:ints) -> ints = chk_44(chk_43(chk_42(chk_41(chk_40(chk_39(chk_38(chk_37(chk_36(chk_35(chk_34(chk_33(chk_32(chk_31(chk_30(chk_29(chk_28(chk_27(chk_26(chk_25(chk_24(chk_23(chk_22(chk_21(chk_20(chk_19(chk_18(chk_17(chk_16(chk_15(chk_14(chk_13(chk_12(chk_11(chk_10(chk_9(chk_8(chk_7(chk_6(chk_5(chk_4(chk_3(chk_2(chk_1(w(w(w(w(s, 1051, 0), 1052, 0), 1053, 0), 1054, 0)))))))))))))))))))))))))))))))))))))))))))));

fn write_summary(s:ints) -> ints =
  w(w(w(w(w(w(w(w(s, 7936, 0), 7937, r(s, 1051)), 7938, r(s, 1052)), 7939, r(s, 1053)), 7940, r(s, 1054)), 7941, 1), 7942, 1397703477), 7943, r(s, 1051) == r(s, 1052) ? 1 : 0);

fn main(s:ints) -> ints = write_summary(run_all(s));
