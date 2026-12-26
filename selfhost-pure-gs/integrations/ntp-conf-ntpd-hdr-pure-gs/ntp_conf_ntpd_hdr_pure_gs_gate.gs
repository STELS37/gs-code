// ntp_conf_ntpd_hdr_pure_gs_gate.gs
// Classic ISC ntpd /etc/ntp.conf configuration validator in pure GS zero-libc ELF64.
//
// Slot map:
//   0: magic 0x4e545044 ("NTPD") = 1314148420
//   1: PASS count
//   2: FAIL count
//   3: TOTAL count
//   4: ALL_OK (1 iff FAIL==0 && PASS==TOTAL && TOTAL>=42)
//   100: ok (1=valid, 0=error)
//   101: err (0=OK, 1=empty, 2=ctrl, 3=unknown_dir, 4=missing_arg, 5=bad_host,
//             6=bad_opt, 7=bad_poll, 8=bad_path, 9=bad_restrict, 10=bad_ipv4,
//             11=bad_iface, 12=extra_arg)
//   102: dir_count
//   103: line_mode (0=start, 1=comment, 2=directive, 3=saw_cr)
//   104: in_tok
//   105: tok_len
//   106: tok_idx (0=directive, 1+=arg)
//   107: dir_kind (1=server/pool/peer, 2=restrict, 3=driftfile/statsdir/logfile, 4=interface)
//   108: opt_expect (0=opt/end, 1=minpoll val, 2=maxpoll val, 3=mask ipv4)
//   109: has_minpoll
//   110: minpoll_val
//   111: has_maxpoll
//   112: maxpoll_val
//   113: arg_count
//   114: has_mask
//   116..145: streaming token validation state
//   200..263: current token byte buffer (max 64 bytes)
//   300..343: per-vector pass flag (1=PASS, 0=FAIL)
//   400..443: per-vector actual err_code
//   500..755: input byte buffer (up to 256 bytes)

fn gi(s: ints, idx: int) -> int = ints_get(s, idx, 0);
fn si(s: ints, idx: int, v: int) -> ints = ints_set(s, idx, v);
fn gb(s: ints, off: int) -> int = ints_get(s, 500 + off, 0);
fn gt(s: ints, off: int) -> int = ints_get(s, 200 + off, 0);

fn is_ws(c: int) -> int = (c == 32 || c == 9) ? 1 : 0;
fn is_digit(c: int) -> int = (c >= 48 && c <= 57) ? 1 : 0;
fn is_alpha(c: int) -> int = ((c >= 97 && c <= 122) || (c >= 65 && c <= 90)) ? 1 : 0;
fn is_hex(c: int) -> int =
    (is_digit(c) == 1 || (c >= 97 && c <= 102) || (c >= 65 && c <= 70)) ? 1 : 0;
fn is_alnum(c: int) -> int = (is_alpha(c) == 1 || is_digit(c) == 1) ? 1 : 0;
fn is_host_ch(c: int) -> int = (is_alnum(c) == 1 || c == 46 || c == 45 || c == 95) ? 1 : 0;
fn is_path_ch(c: int) -> int = (is_alnum(c) == 1 || c == 47 || c == 46 || c == 45 || c == 95) ? 1 : 0;
fn is_ctrl_bad(c: int) -> int =
    (c == 9 || c == 10 || c == 13) ? 0 : ((c < 32 || c >= 127) ? 1 : 0);

fn fail_s(s: ints, code: int) -> ints =
    let s1 = si(s, 100, 0) in
    let prev = gi(s1, 101) in
    (prev == 0) ? si(s1, 101, code) : s1;

fn m3(s: ints, off: int, c0: int, c1: int, c2: int) -> int =
    (gt(s, off) == c0 && gt(s, off + 1) == c1 && gt(s, off + 2) == c2) ? 1 : 0;
fn m4(s: ints, off: int, c0: int, c1: int, c2: int, c3: int) -> int =
    (m3(s, off, c0, c1, c2) == 1 && gt(s, off + 3) == c3) ? 1 : 0;
fn m5(s: ints, n: int, c0: int, c1: int, c2: int, c3: int, c4: int) -> int =
    (n == 5 && m4(s, 0, c0, c1, c2, c3) == 1 && gt(s, 4) == c4) ? 1 : 0;
fn m6(s: ints, off: int, c0: int, c1: int, c2: int, c3: int, c4: int, c5: int) -> int =
    (m4(s, off, c0, c1, c2, c3) == 1 && gt(s, off + 4) == c4 && gt(s, off + 5) == c5) ? 1 : 0;
fn m7(s: ints, n: int, c0: int, c1: int, c2: int, c3: int, c4: int, c5: int, c6: int) -> int =
    (n == 7 && m6(s, 0, c0, c1, c2, c3, c4, c5) == 1 && gt(s, 6) == c6) ? 1 : 0;
fn m8(s: ints, off: int, c0: int, c1: int, c2: int, c3: int, c4: int, c5: int, c6: int, c7: int) -> int =
    (m4(s, off, c0, c1, c2, c3) == 1 && m4(s, off + 4, c4, c5, c6, c7) == 1) ? 1 : 0;

// Directive matchers
fn tok_server(s: ints, n: int) -> int = (n == 6 && m6(s, 0, 115, 101, 114, 118, 101, 114) == 1) ? 1 : 0;
fn tok_pool(s: ints, n: int) -> int = (n == 4 && m4(s, 0, 112, 111, 111, 108) == 1) ? 1 : 0;
fn tok_peer(s: ints, n: int) -> int = (n == 4 && m4(s, 0, 112, 101, 101, 114) == 1) ? 1 : 0;
fn tok_restrict(s: ints, n: int) -> int = (n == 8 && m8(s, 0, 114, 101, 115, 116, 114, 105, 99, 116) == 1) ? 1 : 0;
fn tok_driftfile(s: ints, n: int) -> int = (n == 9 && m8(s, 0, 100, 114, 105, 102, 116, 102, 105, 108) == 1 && gt(s, 8) == 101) ? 1 : 0;
fn tok_statsdir(s: ints, n: int) -> int = (n == 8 && m8(s, 0, 115, 116, 97, 116, 115, 100, 105, 114) == 1) ? 1 : 0;
fn tok_logfile(s: ints, n: int) -> int = m7(s, n, 108, 111, 103, 102, 105, 108, 101);
fn tok_interface(s: ints, n: int) -> int = (n == 9 && m8(s, 0, 105, 110, 116, 101, 114, 102, 97, 99) == 1 && gt(s, 8) == 101) ? 1 : 0;

// server/pool/peer option matchers
fn tok_iburst(s: ints, n: int) -> int = (n == 6 && m6(s, 0, 105, 98, 117, 114, 115, 116) == 1) ? 1 : 0;
fn tok_burst(s: ints, n: int) -> int = m5(s, n, 98, 117, 114, 115, 116);
fn tok_prefer(s: ints, n: int) -> int = (n == 6 && m6(s, 0, 112, 114, 101, 102, 101, 114) == 1) ? 1 : 0;
fn tok_noselect(s: ints, n: int) -> int = (n == 8 && m8(s, 0, 110, 111, 115, 101, 108, 101, 99, 116) == 1) ? 1 : 0;
fn tok_true(s: ints, n: int) -> int = (n == 4 && m4(s, 0, 116, 114, 117, 101) == 1) ? 1 : 0;
fn tok_minpoll(s: ints, n: int) -> int = m7(s, n, 109, 105, 110, 112, 111, 108, 108);
fn tok_maxpoll(s: ints, n: int) -> int = m7(s, n, 109, 97, 120, 112, 111, 108, 108);

// restrict matchers
fn tok_default(s: ints, n: int) -> int = m7(s, n, 100, 101, 102, 97, 117, 108, 116);
fn tok_mask(s: ints, n: int) -> int = (n == 4 && m4(s, 0, 109, 97, 115, 107) == 1) ? 1 : 0;
fn tok_kod(s: ints, n: int) -> int = (n == 3 && m3(s, 0, 107, 111, 100) == 1) ? 1 : 0;
fn tok_nomodify(s: ints, n: int) -> int = (n == 8 && m8(s, 0, 110, 111, 109, 111, 100, 105, 102, 121) == 1) ? 1 : 0;
fn tok_notrap(s: ints, n: int) -> int = (n == 6 && m6(s, 0, 110, 111, 116, 114, 97, 112) == 1) ? 1 : 0;
fn tok_nopeer(s: ints, n: int) -> int = (n == 6 && m6(s, 0, 110, 111, 112, 101, 101, 114) == 1) ? 1 : 0;
fn tok_noquery(s: ints, n: int) -> int = m7(s, n, 110, 111, 113, 117, 101, 114, 121);
fn tok_limited(s: ints, n: int) -> int = m7(s, n, 108, 105, 109, 105, 116, 101, 100);
fn tok_ignore(s: ints, n: int) -> int = (n == 6 && m6(s, 0, 105, 103, 110, 111, 114, 101) == 1) ? 1 : 0;

// interface matchers
fn tok_listen(s: ints, n: int) -> int = (n == 6 && m6(s, 0, 108, 105, 115, 116, 101, 110) == 1) ? 1 : 0;
fn tok_drop(s: ints, n: int) -> int = (n == 4 && m4(s, 0, 100, 114, 111, 112) == 1) ? 1 : 0;
fn tok_wildcard(s: ints, n: int) -> int = (n == 8 && m8(s, 0, 119, 105, 108, 100, 99, 97, 114, 100) == 1) ? 1 : 0;
fn tok_all(s: ints, n: int) -> int = (n == 3 && m3(s, 0, 97, 108, 108) == 1) ? 1 : 0;

fn check_ipv4_ok(s: ints) -> int =
    (gi(s, 142) == 0 && gi(s, 124) == 1 && gi(s, 127) == 3 &&
     gi(s, 126) >= 1 && gi(s, 126) <= 3 && gi(s, 125) <= 255 && gi(s, 129) == 0) ? 1 : 0;

fn check_ipv6_ok(s: ints, n: int) -> int =
    (n >= 2 && gi(s, 142) == 0 && gi(s, 138) == 1 && gi(s, 139) >= 1 && gi(s, 139) <= 7) ? 1 : 0;

fn check_host_or_ipv4(s: ints, n: int) -> int =
    let first = gi(s, 119) in
    let last = gi(s, 120) in
    let basic = (n >= 1 && gi(s, 142) == 0 && gi(s, 121) == 1 &&
                 first != 46 && first != 45 && first != 95 && last != 46 && last != 45) ? 1 : 0 in
    (basic == 0) ? 0 :
    ((gi(s, 143) == 0 && gi(s, 144) == 0) ? check_ipv4_ok(s) :
     ((gi(s, 131) == 0 && gi(s, 133) >= 1 && gi(s, 133) <= 63) ? 1 : 0));

fn check_abs_path(s: ints, n: int) -> int =
    (n >= 1 && gi(s, 142) == 0 && gi(s, 122) == 1 && gi(s, 119) == 47 &&
     gi(s, 136) == 0 && !(gi(s, 134) == 2 && gi(s, 135) == 2)) ? 1 : 0;

fn reset_tok_a(s: ints) -> ints =
    let s1 = si(s, 104, 0) in
    let s2 = si(s1, 105, 0) in
    let s3 = si(s2, 116, 1) in
    let s4 = si(s3, 117, 0) in
    let s5 = si(s4, 118, 0) in
    let s6 = si(s5, 119, 0) in
    let s7 = si(s6, 120, 0) in
    let s8 = si(s7, 121, 1) in
    let s9 = si(s8, 122, 1) in
    let s10 = si(s9, 124, 1) in
    let s11 = si(s10, 125, 0) in
    let s12 = si(s11, 126, 0) in
    si(s12, 127, 0);

fn reset_tok(s: ints) -> ints =
    let s0 = reset_tok_a(s) in
    let s1 = si(s0, 129, 0) in
    let s2 = si(s1, 131, 0) in
    let s3 = si(s2, 132, 0) in
    let s4 = si(s3, 133, 0) in
    let s5 = si(s4, 134, 0) in
    let s6 = si(s5, 135, 0) in
    let s7 = si(s6, 136, 0) in
    let s8 = si(s7, 138, 1) in // ipv6_ok
    let s9 = si(s8, 139, 0) in // ipv6_colons
    let s10 = si(s9, 142, 0) in
    let s11 = si(s10, 143, 0) in
    si(s11, 144, 0);

fn ip4_dot(s: ints) -> ints =
    let digs = gi(s, 126) in
    let dots = gi(s, 127) in
    let val = gi(s, 125) in
    let l0 = gi(s, 129) in
    let bad = (digs < 1 || digs > 3 || val > 255 || l0 != 0 || dots >= 3) ? 1 : 0 in
    let s1 = si(s, 127, dots + 1) in
    let s2 = si(s1, 125, 0) in
    let s3 = si(s2, 126, 0) in
    let s4 = si(s3, 129, 0) in
    (bad == 1) ? si(s4, 124, 0) : s4;

fn ip4_dig(s: ints, d: int) -> ints =
    let digs = gi(s, 126) in
    let val = gi(s, 125) in
    let l0 = (digs == 1 && val == 0) ? 1 : gi(s, 129) in
    let bad = (digs >= 3) ? 1 : 0 in
    let s1 = si(s, 125, val * 10 + d) in
    let s2 = si(s1, 126, digs + 1) in
    let s3 = si(s2, 129, l0) in
    (bad == 1) ? si(s3, 124, 0) : s3;

fn push_tok_ip4(s: ints, c: int) -> ints =
    (gi(s, 124) == 0) ? s :
    ((c == 46) ? ip4_dot(s) :
     ((is_digit(c) == 1) ? ip4_dig(s, c - 48) : si(s, 124, 0)));

fn push_tok_ip6(s: ints, c: int) -> ints =
    let ok = (is_hex(c) == 1 || c == 58) ? gi(s, 138) : 0 in
    let col = (c == 58) ? (gi(s, 139) + 1) : gi(s, 139) in
    let s1 = si(s, 138, ok) in
    si(s1, 139, col);

fn push_tok_host(s: ints, c: int) -> ints =
    let hok = (is_host_ch(c) == 0) ? 0 : gi(s, 121) in
    let ha = (is_alpha(c) == 1) ? 1 : gi(s, 143) in
    let hdu = (c == 45 || c == 95) ? 1 : gi(s, 144) in
    let prev = gi(s, 132) in
    let ll = gi(s, 133) in
    let bad_dot = (c == 46 && (ll < 1 || ll > 63 || prev == 45)) ? 1 : 0 in
    let bad_dash = (c == 45 && ll == 0) ? 1 : 0 in
    let bad = (bad_dot == 1 || bad_dash == 1) ? 1 : gi(s, 131) in
    let nll = (c == 46) ? 0 : (ll + 1) in
    let s1 = si(s, 121, hok) in
    let s2 = si(s1, 143, ha) in
    let s3 = si(s2, 144, hdu) in
    let s4 = si(s3, 131, bad) in
    si(s4, 133, nll);

fn push_tok_path(s: ints, c: int) -> ints =
    let pok = (is_path_ch(c) == 0) ? 0 : gi(s, 122) in
    let sl = gi(s, 134) in
    let sd = gi(s, 135) in
    let dd = (c == 47 && sl == 2 && sd == 2) ? 1 : gi(s, 136) in
    let nsl = (c == 47) ? 0 : (sl + 1) in
    let nsd = (c == 47) ? 0 : ((c == 46) ? (sd + 1) : sd) in
    let s1 = si(s, 122, pok) in
    let s2 = si(s1, 136, dd) in
    let s3 = si(s2, 134, nsl) in
    si(s3, 135, nsd);

fn store_tok_byte(s: ints, len: int, c: int) -> ints =
    (len < 64) ? si(s, 200 + len, c) : si(s, 142, 1);

fn push_tok_char(s: ints, c: int) -> ints =
    let in_t = gi(s, 104) in
    let len = gi(s, 105) in
    let first = (in_t == 0) ? c : gi(s, 119) in
    let dok = is_digit(c) in
    let ad = (dok == 0) ? 0 : gi(s, 116) in
    let uval = gi(s, 117) in
    let nuval = (dok == 1 && uval < 100000) ? (uval * 10 + (c - 48)) : uval in
    let s1 = store_tok_byte(s, len, c) in
    let s2 = si(s1, 119, first) in
    let s3 = si(s2, 104, 1) in
    let s4 = si(s3, 105, len + 1) in
    let s5 = si(s4, 120, c) in
    let s6 = si(s5, 116, ad) in
    let s7 = si(s6, 117, nuval) in
    let s8 = push_tok_ip4(s7, c) in
    let s9 = push_tok_ip6(s8, c) in
    let s10 = push_tok_host(s9, c) in
    let s11 = push_tok_path(s10, c) in
    si(s11, 132, c);

fn set_dir_ok(s: ints, kind: int) -> ints =
    let dc = gi(s, 102) in
    let s1 = si(s, 102, dc + 1) in
    let s2 = si(s1, 107, kind) in
    let s3 = si(s2, 108, 0) in
    let s4 = si(s3, 109, 0) in
    let s5 = si(s4, 110, 0) in
    let s6 = si(s5, 111, 0) in
    let s7 = si(s6, 112, 0) in
    let s8 = si(s7, 113, 0) in
    si(s8, 114, 0);

fn finish_tok_dir(s: ints, n: int) -> ints =
    let k1 = (tok_server(s, n) == 1 || tok_pool(s, n) == 1 || tok_peer(s, n) == 1) ? 1 : 0 in
    let k2 = (tok_restrict(s, n) == 1) ? 2 : 0 in
    let k3 = (tok_driftfile(s, n) == 1 || tok_statsdir(s, n) == 1 || tok_logfile(s, n) == 1) ? 3 : 0 in
    let k4 = (tok_interface(s, n) == 1) ? 4 : 0 in
    let kind = k1 + k2 + k3 + k4 in
    (kind == 0) ? fail_s(s, 3) : set_dir_ok(s, kind);

fn set_poll_val(s: ints, expect: int, pv: int) -> ints =
    let s1 = (expect == 1) ? si(s, 109, 1) : si(s, 111, 1) in
    let s2 = (expect == 1) ? si(s1, 110, pv) : si(s1, 112, pv) in
    si(s2, 108, 0);

fn finish_tok_srv_poll(s: ints, n: int, expect: int) -> ints =
    let pv = gi(s, 117) in
    let ok = (gi(s, 116) == 1 && n >= 1 && n <= 2 && gi(s, 142) == 0 && pv >= 4 && pv <= 17) ? 1 : 0 in
    (ok == 0) ? fail_s(s, 7) : set_poll_val(s, expect, pv);

fn finish_tok_srv_opt(s: ints, n: int, argc: int) -> ints =
    let expect = gi(s, 108) in
    let hmin = gi(s, 109) in
    let hmax = gi(s, 111) in
    let is_flag = (tok_iburst(s, n) == 1 || tok_burst(s, n) == 1 || tok_prefer(s, n) == 1 ||
                   tok_noselect(s, n) == 1 || tok_true(s, n) == 1) ? 1 : 0 in
    (argc == 1) ? ((check_host_or_ipv4(s, n) == 1) ? s : fail_s(s, 5)) :
    ((expect == 1 || expect == 2) ? finish_tok_srv_poll(s, n, expect) :
     ((is_flag == 1) ? s :
      ((tok_minpoll(s, n) == 1) ? ((hmin == 1) ? fail_s(s, 7) : si(s, 108, 1)) :
       ((tok_maxpoll(s, n) == 1) ? ((hmax == 1) ? fail_s(s, 7) : si(s, 108, 2)) :
        fail_s(s, 6)))));

fn set_mask_ok(s: ints) -> ints =
    let s1 = si(s, 114, 1) in
    si(s1, 108, 0);

fn finish_tok_restrict(s: ints, n: int, argc: int) -> ints =
    let expect = gi(s, 108) in
    let hmask = gi(s, 114) in
    let tgt_ok = (tok_default(s, n) == 1 || check_ipv4_ok(s) == 1 || check_ipv6_ok(s, n) == 1) ? 1 : 0 in
    let flag_ok = (tok_kod(s, n) == 1 || tok_nomodify(s, n) == 1 || tok_notrap(s, n) == 1 ||
                   tok_nopeer(s, n) == 1 || tok_noquery(s, n) == 1 || tok_limited(s, n) == 1 ||
                   tok_ignore(s, n) == 1) ? 1 : 0 in
    (argc == 1) ? ((tgt_ok == 1) ? s : fail_s(s, 9)) :
    ((expect == 3) ? ((check_ipv4_ok(s) == 1) ? set_mask_ok(s) : fail_s(s, 10)) :
     ((tok_mask(s, n) == 1) ? ((hmask == 1) ? fail_s(s, 9) : si(s, 108, 3)) :
      ((flag_ok == 1) ? s : fail_s(s, 9))));

fn finish_tok_iface(s: ints, n: int, argc: int) -> ints =
    let act_ok = (tok_listen(s, n) == 1 || tok_ignore(s, n) == 1 || tok_drop(s, n) == 1) ? 1 : 0 in
    let dst_ok = (tok_wildcard(s, n) == 1 || tok_all(s, n) == 1 || check_ipv4_ok(s) == 1) ? 1 : 0 in
    (argc == 1) ? ((act_ok == 1) ? s : fail_s(s, 11)) :
    ((argc == 2) ? ((dst_ok == 1) ? s : fail_s(s, 11)) : fail_s(s, 12));

fn finish_tok_arg(s: ints, n: int, kind: int, argc: int) -> ints =
    (kind == 1) ? finish_tok_srv_opt(s, n, argc) :
    ((kind == 2) ? finish_tok_restrict(s, n, argc) :
     ((kind == 3) ? ((argc > 1) ? fail_s(s, 12) : ((check_abs_path(s, n) == 1) ? s : fail_s(s, 8))) :
      ((kind == 4) ? finish_tok_iface(s, n, argc) : fail_s(s, 3))));

fn finish_tok_active(s: ints) -> ints =
    let n = gi(s, 105) in
    let tidx = gi(s, 106) in
    let kind = gi(s, 107) in
    let argc = gi(s, 113) in
    let s1 = (tidx == 0) ? finish_tok_dir(s, n) : finish_tok_arg(s, n, kind, argc + 1) in
    let s2 = (tidx > 0) ? si(s1, 113, argc + 1) : s1 in
    let s3 = si(s2, 106, tidx + 1) in
    reset_tok(s3);

fn finish_tok(s: ints) -> ints =
    (gi(s, 104) == 0) ? s : finish_tok_active(s);

fn check_line_end_dir(s: ints) -> ints =
    let kind = gi(s, 107) in
    let argc = gi(s, 113) in
    let exp = gi(s, 108) in
    let hmin = gi(s, 109) in
    let minv = gi(s, 110) in
    let hmax = gi(s, 111) in
    let maxv = gi(s, 112) in
    let bad_srv_arg = (kind == 1 && (argc < 1 || exp != 0)) ? 1 : 0 in
    let bad_srv_poll = (kind == 1 && hmin == 1 && hmax == 1 && minv > maxv) ? 1 : 0 in
    let bad_rst = (kind == 2 && (argc < 1 || exp != 0)) ? 1 : 0 in
    let bad_path = (kind == 3 && argc != 1) ? 1 : 0 in
    let bad_iface = (kind == 4 && argc != 2) ? 1 : 0 in
    (bad_srv_arg == 1 || bad_rst == 1 || bad_path == 1 || bad_iface == 1) ? fail_s(s, 4) :
    ((bad_srv_poll == 1) ? fail_s(s, 7) : s);

fn finish_line(s: ints) -> ints =
    let s1 = finish_tok(s) in
    let lm = gi(s1, 103) in
    let s2 = (lm == 2) ? check_line_end_dir(s1) : s1 in
    let s3 = si(s2, 103, 0) in
    let s4 = si(s3, 106, 0) in
    let s5 = si(s4, 107, 0) in
    let s6 = si(s5, 108, 0) in
    let s7 = si(s6, 113, 0) in
    let s8 = si(s7, 114, 0) in
    reset_tok(s8);

fn step_cr(s: ints) -> ints =
    let s1 = finish_line(s) in
    si(s1, 103, 3);

fn step_comment(s: ints) -> ints =
    let s1 = finish_tok(s) in
    si(s1, 103, 1);

fn step_content(s: ints, lm: int, c: int) -> ints =
    let s1 = (lm == 0) ? si(s, 103, 2) : s in
    push_tok_char(s1, c);

fn step_byte(s: ints, i: int, p: int) -> ints =
    let ok = gi(s, 100) in
    let c = gb(s, i) in
    let lm = gi(s, 103) in
    (ok == 0) ? s :
    ((is_ctrl_bad(c) == 1) ? fail_s(s, 2) :
     ((c == 13) ? step_cr(s) :
      ((c == 10) ? ((lm == 3) ? si(s, 103, 0) : finish_line(s)) :
       ((lm == 3) ? fail_s(s, 2) :
        ((lm == 1) ? s :
         ((c == 35) ? step_comment(s) :
          ((is_ws(c) == 1) ? finish_tok(s) :
           step_content(s, lm, c))))))));

fn init_parser(s: ints) -> ints =
    let s1 = si(s, 100, 1) in
    let s2 = si(s1, 101, 0) in
    let s3 = si(s2, 102, 0) in
    let s4 = si(s3, 103, 0) in
    let s5 = si(s4, 106, 0) in
    let s6 = si(s5, 107, 0) in
    let s7 = si(s6, 108, 0) in
    let s8 = si(s7, 109, 0) in
    let s9 = si(s8, 110, 0) in
    let s10 = si(s9, 111, 0) in
    let s11 = si(s10, 112, 0) in
    let s12 = si(s11, 113, 0) in
    let s13 = si(s12, 114, 0) in
    reset_tok(s13);

fn parse_buf(s: ints, n: int) -> ints =
    let s0 = init_parser(s) in
    let s1 = iterate(step_byte, n, s0, 0) in
    let ok1 = gi(s1, 100) in
    let lm1 = gi(s1, 103) in
    let s2 = (ok1 == 1 && lm1 == 3) ? fail_s(s1, 2) :
             ((ok1 == 1) ? finish_line(s1) : s1) in
    let ok2 = gi(s2, 100) in
    let dc = gi(s2, 102) in
    (ok2 == 1 && dc < 1) ? fail_s(s2, 1) : s2;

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

// Keyword helpers
fn wsrv(s: ints, o: int) -> ints = w1(w6(s, o, 115, 101, 114, 118, 101, 114), o + 6, 32); // "server " (7)
fn wpool(s: ints, o: int) -> ints = w1(w4(s, o, 112, 111, 111, 108), o + 4, 32); // "pool " (5)
fn wpeer(s: ints, o: int) -> ints = w1(w4(s, o, 112, 101, 101, 114), o + 4, 32); // "peer " (5)
fn wrst(s: ints, o: int) -> ints = w1(w8(s, o, 114, 101, 115, 116, 114, 105, 99, 116), o + 8, 32); // "restrict " (9)
fn wdef(s: ints, o: int) -> ints = w1(w6(s, o, 100, 101, 102, 97, 117, 108), o + 6, 116); // "default" (7)
fn wdrf(s: ints, o: int) -> ints = w2(w8(s, o, 100, 114, 105, 102, 116, 102, 105, 108), o + 8, 101, 32); // "driftfile " (10)
fn wstsd(s: ints, o: int) -> ints = w1(w8(s, o, 115, 116, 97, 116, 115, 100, 105, 114), o + 8, 32); // "statsdir " (9)
fn wlogf(s: ints, o: int) -> ints = w8(s, o, 108, 111, 103, 102, 105, 108, 101, 32); // "logfile " (8)
fn wif(s: ints, o: int) -> ints = w2(w8(s, o, 105, 110, 116, 101, 114, 102, 97, 99), o + 8, 101, 32); // "interface " (10)
fn wntp(s: ints, o: int) -> ints = w1(w6(s, o, 110, 116, 112, 46, 111, 114), o + 6, 103); // "ntp.org" (7)
fn wip1(s: ints, o: int) -> ints = w8(s, o, 49, 48, 46, 48, 46, 48, 46, 49); // "10.0.0.1" (8)
fn wminp(s: ints, o: int) -> ints = w8(s, o, 109, 105, 110, 112, 111, 108, 108, 32); // "minpoll " (8)
fn wmaxp(s: ints, o: int) -> ints = w8(s, o, 109, 97, 120, 112, 111, 108, 108, 32); // "maxpoll " (8)
fn wib(s: ints, o: int) -> ints = w6(s, o, 105, 98, 117, 114, 115, 116); // "iburst" (6)
fn wpr(s: ints, o: int) -> ints = w6(s, o, 112, 114, 101, 102, 101, 114); // "prefer" (6)
fn wns(s: ints, o: int) -> ints = w8(s, o, 110, 111, 115, 101, 108, 101, 99, 116); // "noselect" (8)
fn wnom(s: ints, o: int) -> ints = w8(s, o, 110, 111, 109, 111, 100, 105, 102, 121); // "nomodify" (8)
fn wnoq(s: ints, o: int) -> ints = w1(w6(s, o, 110, 111, 113, 117, 101, 114), o + 6, 121); // "noquery" (7)
fn wnot(s: ints, o: int) -> ints = w6(s, o, 110, 111, 116, 114, 97, 112); // "notrap" (6)
fn wnop(s: ints, o: int) -> ints = w6(s, o, 110, 111, 112, 101, 101, 114); // "nopeer" (6)
fn wlim(s: ints, o: int) -> ints = w1(w6(s, o, 108, 105, 109, 105, 116, 101), o + 6, 100); // "limited" (7)
fn wign(s: ints, o: int) -> ints = w6(s, o, 105, 103, 110, 111, 114, 101); // "ignore" (6)
fn wlst(s: ints, o: int) -> ints = w6(s, o, 108, 105, 115, 116, 101, 110); // "listen" (6)
fn wwld(s: ints, o: int) -> ints = w8(s, o, 119, 105, 108, 100, 99, 97, 114, 100); // "wildcard" (8)

// Valid vectors (0..10)
fn run_tests_a(s: ints) -> ints =
    // 0: server ntp.org\n (15)
    let s0 = rec_vec(w1(wntp(wsrv(s, 0), 7), 14, 10), 0, 15, 1) in
    // 1: server ntp.org iburst prefer\n (29)
    let t1 = w1(wpr(w1(wib(w1(wntp(wsrv(s0, 0), 7), 14, 32), 15), 21, 32), 22), 28, 10) in
    let s1 = rec_vec(t1, 1, 29, 1) in
    // 2: pool ntp.org noselect true burst\n (34)
    let t2 = w6(w4(w1(wns(w1(wntp(wpool(s1, 0), 5), 12, 32), 13), 21, 32), 22, 116, 114, 117, 101), 26, 32, 98, 117, 114, 115, 116) in
    let s2 = rec_vec(w1(t2, 32, 10), 2, 33, 1) in
    // 3: peer 10.0.0.1 minpoll 4 maxpoll 17\n (35)
    let t3 = w1(w2(wmaxp(w1(w1(wminp(w1(wip1(wpeer(s2, 0), 5), 13, 32), 14), 22, 52), 23, 32), 24), 32, 49, 55), 34, 10) in
    let s3 = rec_vec(t3, 3, 35, 1) in
    // 4: server ntp.org minpoll 6 maxpoll 6\n (35)
    let t4 = w2(wmaxp(w1(w1(wminp(w1(wntp(wsrv(s3, 0), 7), 14, 32), 15), 23, 54), 24, 32), 25), 33, 54, 10) in
    let s4 = rec_vec(t4, 4, 35, 1) in
    // 5: server ntp.org maxpoll 10\n (26)
    let s5 = rec_vec(w1(w2(wmaxp(w1(wntp(wsrv(s4, 0), 7), 14, 32), 15), 23, 49, 48), 25, 10), 5, 26, 1) in
    // 6: restrict default kod nomodify notrap nopeer noquery limited\n (61)
    let t6 = wlim(w1(wnoq(w1(wnop(w1(wnot(w1(wnom(w1(w4(wdef(wrst(s5, 0), 9), 16, 32, 107, 111, 100), 20, 32), 21), 29, 32), 30), 36, 32), 37), 43, 32), 44), 51, 32), 52) in
    let s6 = rec_vec(w1(t6, 59, 10), 6, 60, 1) in
    // 7: restrict 10.0.0.1 mask 255.255.255.0 nomodify\n (47)
    let t7 = w8(w8(w4(wip1(wrst(s6, 0), 9), 17, 32, 109, 97, 115), 21, 107, 32, 50, 53, 53, 46, 50, 53), 29, 53, 46, 50, 53, 53, 46, 48, 32) in
    let s7 = rec_vec(w1(wnom(t7, 37), 45, 10), 7, 46, 1) in
    // 8: restrict ::1\n (13)
    let s8 = rec_vec(w4(wrst(s7, 0), 9, 58, 58, 49, 10), 8, 13, 1) in
    // 9: restrict default ignore\n (24)
    let s9 = rec_vec(w1(wign(w1(wdef(wrst(s8, 0), 9), 16, 32), 17), 23, 10), 9, 24, 1) in
    // 10: restrict 10.0.0.1\n (18)
    rec_vec(w1(wip1(wrst(s9, 0), 9), 17, 10), 10, 18, 1);

// Valid vectors (11..21)
fn run_tests_b(s: ints) -> ints =
    // 11: driftfile /var/lib/ntp/drift\n (29)
    let t11 = w2(w8(w8(wdrf(s, 0), 10, 47, 118, 97, 114, 47, 108, 105, 98), 18, 47, 110, 116, 112, 47, 100, 114, 105), 26, 102, 116) in
    let s11 = rec_vec(w1(t11, 28, 10), 11, 29, 1) in
    // 12: statsdir /var/log/ntpstats\n (27)
    let t12 = w2(w8(w8(wstsd(s11, 0), 9, 47, 118, 97, 114, 47, 108, 111, 103), 17, 47, 110, 116, 112, 115, 116, 97, 116), 25, 115, 10) in
    let s12 = rec_vec(t12, 12, 27, 1) in
    // 13: logfile /var/log/ntp.log\n (25)
    let s13 = rec_vec(w8(w8(wlogf(s12, 0), 8, 47, 118, 97, 114, 47, 108, 111, 103), 16, 47, 110, 116, 112, 46, 108, 111, 103), 13, 24, 1) in
    // 14: interface listen wildcard\n (26)
    let s14 = rec_vec(w1(wwld(w1(wlst(wif(s13, 0), 10), 16, 32), 17), 25, 10), 14, 26, 1) in
    // 15: interface ignore all\n (21)
    let s15 = rec_vec(w4(w1(wign(wif(s14, 0), 10), 16, 32), 17, 97, 108, 108, 10), 15, 21, 1) in
    // 16: interface drop 10.0.0.1\n (24)
    let s16 = rec_vec(w1(wip1(w1(w4(wif(s15, 0), 10, 100, 114, 111, 112), 14, 32), 15), 23, 10), 16, 24, 1) in
    // 17: interface drop 10.0.0.1 (no trailing LF, space fixed) (23)
    let t17 = w1(wip1(w1(w4(wif(s16, 0), 10, 100, 114, 111, 112), 14, 32), 15), 23, 10) in
    let s17 = rec_vec(t17, 17, 23, 1) in
    // 18: CRLF + blank + comment: "# ntp\r\n\r\nserver ntp.org\r\n" (25)
    let t18 = w2(wntp(wsrv(w1(w8(s17, 0, 35, 32, 110, 116, 112, 13, 10, 13), 8, 10), 9), 16), 23, 13, 10) in
    let s18 = rec_vec(t18, 18, 25, 1) in
    // 19: inline comment: "server ntp.org # main\n" (22)
    let s19 = rec_vec(w8(wntp(wsrv(s18, 0), 7), 14, 32, 35, 32, 109, 97, 105, 110, 10), 19, 22, 1) in
    // 20: tabs & leading spaces: " \tserver\tntp.org\n" (17)
    let s20 = rec_vec(w1(wntp(w1(w6(w2(s19, 0, 32, 9), 2, 115, 101, 114, 118, 101, 114), 8, 9), 9), 16, 10), 20, 17, 1) in
    // 21: multi-directive: server ntp.org\nrestrict default ignore\n (40)
    let t21 = w1(wign(w1(wdef(wrst(w1(wntp(wsrv(s20, 0), 7), 14, 10), 15), 24), 31, 32), 32), 38, 10) in
    rec_vec(t21, 21, 39, 1);

// Invalid vectors (22..32)
fn run_tests_c(s: ints) -> ints =
    // 22: empty (0)
    let s22 = rec_vec(s, 22, 0, 0) in
    // 23: comments only: "# c\n# a\n\n" (9)
    let s23 = rec_vec(w1(w8(s22, 0, 35, 32, 99, 10, 35, 32, 97, 10), 8, 10), 23, 9, 0) in
    // 24: unknown directive: "foo bar\n" (8)
    let s24 = rec_vec(w8(s23, 0, 102, 111, 111, 32, 98, 97, 114, 10), 24, 8, 0) in
    // 25: missing arg: "server\n" (7)
    let s25 = rec_vec(w1(w6(s24, 0, 115, 101, 114, 118, 101, 114), 6, 10), 25, 7, 0) in
    // 26: missing arg: "restrict\n" (9)
    let s26 = rec_vec(w1(w8(s25, 0, 114, 101, 115, 116, 114, 105, 99, 116), 8, 10), 26, 9, 0) in
    // 27: dangling mask: "restrict default mask\n" (22)
    let s27 = rec_vec(w1(w4(w1(wdef(wrst(s26, 0), 9), 16, 32), 17, 109, 97, 115, 107), 21, 10), 27, 22, 0) in
    // 28: missing arg: "driftfile\n" (10)
    let s28 = rec_vec(w2(w8(s27, 0, 100, 114, 105, 102, 116, 102, 105, 108), 8, 101, 10), 28, 10, 0) in
    // 29: missing arg: "interface listen\n" (17)
    let s29 = rec_vec(w1(wlst(wif(s28, 0), 10), 16, 10), 29, 17, 0) in
    // 30: unknown server option: "server ntp.org badopt\n" (22)
    let s30 = rec_vec(w1(w6(w1(wntp(wsrv(s29, 0), 7), 14, 32), 15, 98, 97, 100, 111, 112, 116), 21, 10), 30, 22, 0) in
    // 31: minpoll < 4: "server ntp.org minpoll 3\n" (25)
    let s31 = rec_vec(w2(wminp(w1(wntp(wsrv(s30, 0), 7), 14, 32), 15), 23, 51, 10), 31, 25, 0) in
    // 32: maxpoll > 17: "server ntp.org maxpoll 18\n" (26)
    rec_vec(w2(w1(wmaxp(w1(wntp(wsrv(s31, 0), 7), 14, 32), 15), 23, 49), 24, 56, 10), 32, 26, 0);

// Invalid vectors (33..43)
fn run_tests_d(s: ints) -> ints =
    // 33: minpoll > maxpoll: "server ntp.org minpoll 10 maxpoll 6\n" (36)
    let t33 = w2(wmaxp(w1(w2(wminp(w1(wntp(wsrv(s, 0), 7), 14, 32), 15), 23, 49, 48), 25, 32), 26), 34, 54, 10) in
    let s33 = rec_vec(t33, 33, 36, 0) in
    // 34: dangling minpoll: "server ntp.org minpoll\n" (23)
    let s34 = rec_vec(w1(w8(wntp(wsrv(s33, 0), 7), 14, 32, 109, 105, 110, 112, 111, 108, 108), 22, 10), 34, 23, 0) in
    // 35: relative path: "driftfile ntp.drift\n" (20)
    let s35 = rec_vec(w2(w8(wdrf(s34, 0), 10, 110, 116, 112, 46, 100, 114, 105, 102), 18, 116, 10), 35, 20, 0) in
    // 36: path traversal: "statsdir /var/../log\n" (21)
    let s36 = rec_vec(w4(w8(wstsd(s35, 0), 9, 47, 118, 97, 114, 47, 46, 46, 47), 17, 108, 111, 103, 10), 36, 21, 0) in
    // 37: path traversal end: "logfile /var/log/..\n" (20)
    let s37 = rec_vec(w4(w8(wlogf(s36, 0), 8, 47, 118, 97, 114, 47, 108, 111, 103), 16, 47, 46, 46, 10), 37, 20, 0) in
    // 38: bad IPv4 octet: "server 256.1.2.3\n" (17)
    let s38 = rec_vec(w2(w8(wsrv(s37, 0), 7, 50, 53, 54, 46, 49, 46, 50, 46), 15, 51, 10), 38, 17, 0) in
    // 39: bad mask IPv4: "restrict default mask 999.0.0.0\n" (32)
    let t39 = w1(w8(w6(w1(wdef(wrst(s38, 0), 9), 16, 32), 17, 109, 97, 115, 107, 32, 57), 23, 57, 57, 46, 48, 46, 48, 46, 48), 31, 10) in
    let s39 = rec_vec(t39, 39, 32, 0) in
    // 40: unknown restrict flag: "restrict default badflg\n" (24)
    let s40 = rec_vec(w1(w6(w1(wdef(wrst(s39, 0), 9), 16, 32), 17, 98, 97, 100, 102, 108, 103), 23, 10), 40, 24, 0) in
    // 41: invalid interface action: "interface bind wildcard\n" (24)
    let s41 = rec_vec(w1(wwld(w1(w4(wif(s40, 0), 10, 98, 105, 110, 100), 14, 32), 15), 23, 10), 41, 24, 0) in
    // 42: control byte NUL: "server ntp.org\0\n" (16)
    let s42 = rec_vec(w2(wntp(wsrv(s41, 0), 7), 14, 0, 10), 42, 16, 0) in
    // 43: extra arg on logfile: "logfile /tmp/a b\n" (17)
    rec_vec(w1(w8(wlogf(s42, 0), 8, 47, 116, 109, 112, 47, 97, 32, 98), 16, 10), 43, 17, 0);

fn main(s: ints) -> ints =
    let s0 = ints_set(s, 0, 1314148420) in // 0x4e545044 ("NTPD")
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
    let ok = (fail == 0 && pass == tot && tot >= 42) ? 1 : 0 in
    ints_set(s8, 4, ok);
