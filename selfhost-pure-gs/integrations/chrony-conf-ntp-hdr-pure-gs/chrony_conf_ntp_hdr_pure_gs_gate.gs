// chrony_conf_ntp_hdr_pure_gs_gate.gs
// Chrony /etc/chrony.conf NTP configuration validator in pure GS zero-libc ELF64.
//
// Slot map:
//   0: magic 0x4348524e ("CHRN") = 1128813134
//   1: PASS count
//   2: FAIL count
//   3: TOTAL count
//   4: ALL_OK (1 iff FAIL==0 && PASS==TOTAL && TOTAL>=42)
//   100: ok (1=valid, 0=error)
//   101: err (0=OK, 1=empty, 2=ctrl, 3=unknown_dir, 4=missing_arg, 5=bad_host,
//             6=bad_opt, 7=bad_poll, 8=bad_path, 9=bad_makestep, 10=bad_cidr,
//             11=bad_ipv4, 12=extra_arg)
//   102: dir_count
//   103: line_mode (0=start, 1=comment, 2=directive, 3=saw_cr)
//   104: in_tok
//   105: tok_len
//   106: tok_idx (0=directive, 1+=arg)
//   107: dir_kind (1=server/pool/peer, 2=driftfile, 3=makestep, 4=rtcsync,
//                  5=allow/deny, 6=logdir, 7=bindcmdaddress)
//   108: opt_expect (0=opt/end, 1=minpoll val, 2=maxpoll val)
//   109: has_minpoll
//   110: minpoll_val
//   111: has_maxpoll
//   112: maxpoll_val
//   113: arg_count
//   116..144: streaming token validation state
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
fn is_alnum(c: int) -> int = (is_alpha(c) == 1 || is_digit(c) == 1) ? 1 : 0;
fn is_host_ch(c: int) -> int = (is_alnum(c) == 1 || c == 46 || c == 45 || c == 95) ? 1 : 0;
fn is_path_ch(c: int) -> int = (is_alnum(c) == 1 || c == 47 || c == 46 || c == 45 || c == 95) ? 1 : 0;
fn is_ctrl_bad(c: int) -> int =
    (c == 9 || c == 10 || c == 13) ? 0 : ((c < 32 || c >= 127) ? 1 : 0);

fn fail_s(s: ints, code: int) -> ints =
    let s1 = si(s, 100, 0) in
    let prev = gi(s1, 101) in
    (prev == 0) ? si(s1, 101, code) : s1;

fn m4(s: ints, off: int, c0: int, c1: int, c2: int, c3: int) -> int =
    (gt(s, off) == c0 && gt(s, off + 1) == c1 && gt(s, off + 2) == c2 && gt(s, off + 3) == c3) ? 1 : 0;

fn m5(s: ints, n: int, c0: int, c1: int, c2: int, c3: int, c4: int) -> int =
    (n == 5 && m4(s, 0, c0, c1, c2, c3) == 1 && gt(s, 4) == c4) ? 1 : 0;

fn m6(s: ints, off: int, c0: int, c1: int, c2: int, c3: int, c4: int, c5: int) -> int =
    (m4(s, off, c0, c1, c2, c3) == 1 && gt(s, off + 4) == c4 && gt(s, off + 5) == c5) ? 1 : 0;

fn m7(s: ints, n: int, c0: int, c1: int, c2: int, c3: int, c4: int, c5: int, c6: int) -> int =
    (n == 7 && m6(s, 0, c0, c1, c2, c3, c4, c5) == 1 && gt(s, 6) == c6) ? 1 : 0;

fn m8(s: ints, off: int, c0: int, c1: int, c2: int, c3: int, c4: int, c5: int, c6: int, c7: int) -> int =
    (m4(s, off, c0, c1, c2, c3) == 1 && m4(s, off + 4, c4, c5, c6, c7) == 1) ? 1 : 0;

fn is_tok_server(s: ints, n: int) -> int = (n == 6 && m6(s, 0, 115, 101, 114, 118, 101, 114) == 1) ? 1 : 0;
fn is_tok_pool(s: ints, n: int) -> int = (n == 4 && m4(s, 0, 112, 111, 111, 108) == 1) ? 1 : 0;
fn is_tok_peer(s: ints, n: int) -> int = (n == 4 && m4(s, 0, 112, 101, 101, 114) == 1) ? 1 : 0;
fn is_tok_driftfile(s: ints, n: int) -> int = (n == 9 && m8(s, 0, 100, 114, 105, 102, 116, 102, 105, 108) == 1 && gt(s, 8) == 101) ? 1 : 0;
fn is_tok_makestep(s: ints, n: int) -> int = (n == 8 && m8(s, 0, 109, 97, 107, 101, 115, 116, 101, 112) == 1) ? 1 : 0;
fn is_tok_rtcsync(s: ints, n: int) -> int = m7(s, n, 114, 116, 99, 115, 121, 110, 99);
fn is_tok_allow(s: ints, n: int) -> int = m5(s, n, 97, 108, 108, 111, 119);
fn is_tok_deny(s: ints, n: int) -> int = (n == 4 && m4(s, 0, 100, 101, 110, 121) == 1) ? 1 : 0;
fn is_tok_logdir(s: ints, n: int) -> int = (n == 6 && m6(s, 0, 108, 111, 103, 100, 105, 114) == 1) ? 1 : 0;
fn is_tok_bindcmd(s: ints, n: int) -> int = (n == 14 && m8(s, 0, 98, 105, 110, 100, 99, 109, 100, 97) == 1 && m6(s, 8, 100, 100, 114, 101, 115, 115) == 1) ? 1 : 0;

fn is_tok_iburst(s: ints, n: int) -> int = (n == 6 && m6(s, 0, 105, 98, 117, 114, 115, 116) == 1) ? 1 : 0;
fn is_tok_burst(s: ints, n: int) -> int = m5(s, n, 98, 117, 114, 115, 116);
fn is_tok_prefer(s: ints, n: int) -> int = (n == 6 && m6(s, 0, 112, 114, 101, 102, 101, 114) == 1) ? 1 : 0;
fn is_tok_offline(s: ints, n: int) -> int = m7(s, n, 111, 102, 102, 108, 105, 110, 101);
fn is_tok_minpoll(s: ints, n: int) -> int = m7(s, n, 109, 105, 110, 112, 111, 108, 108);
fn is_tok_maxpoll(s: ints, n: int) -> int = m7(s, n, 109, 97, 120, 112, 111, 108, 108);
fn is_tok_neg_one(s: ints, n: int) -> int = (n == 2 && gt(s, 0) == 45 && gt(s, 1) == 49) ? 1 : 0;

fn check_ipv4_ok(s: ints) -> int =
    (gi(s, 142) == 0 && gi(s, 124) == 1 && gi(s, 127) == 3 && gi(s, 128) == 0 &&
     gi(s, 126) >= 1 && gi(s, 126) <= 3 && gi(s, 125) <= 255 && gi(s, 129) == 0) ? 1 : 0;

fn check_cidr_ok(s: ints) -> int =
    (gi(s, 142) == 0 && gi(s, 124) == 1 && gi(s, 127) == 3 && gi(s, 128) == 1 &&
     gi(s, 138) == 1 && gi(s, 139) >= 1 && gi(s, 139) <= 2 && gi(s, 140) <= 32 && gi(s, 141) == 0) ? 1 : 0;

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
    let s10 = si(s9, 123, 1) in
    let s11 = si(s10, 124, 1) in
    let s12 = si(s11, 125, 0) in
    let s13 = si(s12, 126, 0) in
    si(s13, 127, 0);

fn reset_tok(s: ints) -> ints =
    let s0 = reset_tok_a(s) in
    let s1 = si(s0, 128, 0) in
    let s2 = si(s1, 129, 0) in
    let s3 = si(s2, 130, 0) in
    let s4 = si(s3, 131, 0) in
    let s5 = si(s4, 132, 0) in
    let s6 = si(s5, 133, 0) in
    let s7 = si(s6, 134, 0) in
    let s8 = si(s7, 135, 0) in
    let s9 = si(s8, 136, 0) in
    let s10 = si(s9, 137, 0) in
    let s11 = si(s10, 138, 0) in
    let s12 = si(s11, 139, 0) in
    let s13 = si(s12, 140, 0) in
    let s14 = si(s13, 141, 0) in
    let s15 = si(s14, 142, 0) in
    let s16 = si(s15, 143, 0) in
    si(s16, 144, 0);

fn cidr_dot(s: ints) -> ints =
    let in_pfx = gi(s, 138) in
    let digs = gi(s, 126) in
    let dots = gi(s, 127) in
    let val = gi(s, 125) in
    let l0 = gi(s, 129) in
    let bad = (in_pfx == 1 || digs < 1 || digs > 3 || val > 255 || l0 != 0 || dots >= 3) ? 1 : 0 in
    let s1 = si(s, 127, dots + 1) in
    let s2 = si(s1, 125, 0) in
    let s3 = si(s2, 126, 0) in
    let s4 = si(s3, 129, 0) in
    (bad == 1) ? si(s4, 124, 0) : s4;

fn cidr_slash(s: ints) -> ints =
    let in_pfx = gi(s, 138) in
    let digs = gi(s, 126) in
    let dots = gi(s, 127) in
    let val = gi(s, 125) in
    let l0 = gi(s, 129) in
    let bad = (in_pfx == 1 || digs < 1 || digs > 3 || val > 255 || l0 != 0 || dots != 3) ? 1 : 0 in
    let s1 = si(s, 128, 1) in
    let s2 = si(s1, 138, 1) in
    (bad == 1) ? si(s2, 124, 0) : s2;

fn cidr_dig_oct(s: ints, d: int) -> ints =
    let digs = gi(s, 126) in
    let val = gi(s, 125) in
    let l0 = (digs == 1 && val == 0) ? 1 : gi(s, 129) in
    let bad = (digs >= 3) ? 1 : 0 in
    let s1 = si(s, 125, val * 10 + d) in
    let s2 = si(s1, 126, digs + 1) in
    let s3 = si(s2, 129, l0) in
    (bad == 1) ? si(s3, 124, 0) : s3;

fn cidr_dig_pfx(s: ints, d: int) -> ints =
    let pdigs = gi(s, 139) in
    let pval = gi(s, 140) in
    let pl0 = (pdigs == 1 && pval == 0) ? 1 : gi(s, 141) in
    let bad = (pdigs >= 2) ? 1 : 0 in
    let s1 = si(s, 140, pval * 10 + d) in
    let s2 = si(s1, 139, pdigs + 1) in
    let s3 = si(s2, 141, pl0) in
    (bad == 1) ? si(s3, 124, 0) : s3;

fn push_tok_cidr(s: ints, c: int) -> ints =
    let ok = gi(s, 124) in
    let in_pfx = gi(s, 138) in
    (ok == 0) ? s :
    ((c == 46) ? cidr_dot(s) :
     ((c == 47) ? cidr_slash(s) :
      ((is_digit(c) == 1) ?
       ((in_pfx == 0) ? cidr_dig_oct(s, c - 48) : cidr_dig_pfx(s, c - 48)) :
       si(s, 124, 0))));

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
    let hd = (dok == 1) ? 1 : gi(s, 130) in
    let nz = (c >= 49 && c <= 57) ? 1 : gi(s, 137) in
    let dots = gi(s, 118) in
    let ndots = (c == 46) ? (dots + 1) : dots in
    let nok = ((dok == 0 && c != 46) || (c == 46 && dots >= 1)) ? 0 : gi(s, 123) in
    let s1 = store_tok_byte(s, len, c) in
    let s2 = si(s1, 119, first) in
    let s3 = si(s2, 104, 1) in
    let s4 = si(s3, 105, len + 1) in
    let s5 = si(s4, 120, c) in
    let s6 = si(s5, 116, ad) in
    let s7 = si(s6, 117, nuval) in
    let s8 = si(s7, 130, hd) in
    let s9 = si(s8, 137, nz) in
    let s10 = si(s9, 118, ndots) in
    let s11 = si(s10, 123, nok) in
    let s12 = push_tok_cidr(s11, c) in
    let s13 = push_tok_host(s12, c) in
    let s14 = push_tok_path(s13, c) in
    si(s14, 132, c);

fn set_dir_ok(s: ints, kind: int) -> ints =
    let dc = gi(s, 102) in
    let s1 = si(s, 102, dc + 1) in
    let s2 = si(s1, 107, kind) in
    let s3 = si(s2, 108, 0) in
    let s4 = si(s3, 109, 0) in
    let s5 = si(s4, 110, 0) in
    let s6 = si(s5, 111, 0) in
    let s7 = si(s6, 112, 0) in
    si(s7, 113, 0);

fn finish_tok_dir(s: ints, n: int) -> ints =
    let k1 = (is_tok_server(s, n) == 1 || is_tok_pool(s, n) == 1 || is_tok_peer(s, n) == 1) ? 1 : 0 in
    let k2 = (is_tok_driftfile(s, n) == 1) ? 2 : 0 in
    let k3 = (is_tok_makestep(s, n) == 1) ? 3 : 0 in
    let k4 = (is_tok_rtcsync(s, n) == 1) ? 4 : 0 in
    let k5 = (is_tok_allow(s, n) == 1 || is_tok_deny(s, n) == 1) ? 5 : 0 in
    let k6 = (is_tok_logdir(s, n) == 1) ? 6 : 0 in
    let k7 = (is_tok_bindcmd(s, n) == 1) ? 7 : 0 in
    let kind = k1 + k2 + k3 + k4 + k5 + k6 + k7 in
    (kind == 0) ? fail_s(s, 3) : set_dir_ok(s, kind);

fn set_poll_val(s: ints, expect: int, pv: int) -> ints =
    let s1 = (expect == 1) ? si(s, 109, 1) : si(s, 111, 1) in
    let s2 = (expect == 1) ? si(s1, 110, pv) : si(s1, 112, pv) in
    si(s2, 108, 0);

fn finish_tok_srv_poll(s: ints, n: int, expect: int) -> ints =
    let pv = gi(s, 117) in
    let ok = (gi(s, 116) == 1 && n >= 1 && n <= 2 && gi(s, 142) == 0 && pv >= 0 && pv <= 17) ? 1 : 0 in
    (ok == 0) ? fail_s(s, 7) : set_poll_val(s, expect, pv);

fn finish_tok_srv_opt(s: ints, n: int, argc: int) -> ints =
    let expect = gi(s, 108) in
    let hmin = gi(s, 109) in
    let hmax = gi(s, 111) in
    (argc == 1) ? ((check_host_or_ipv4(s, n) == 1) ? s : fail_s(s, 5)) :
    ((expect == 1 || expect == 2) ? finish_tok_srv_poll(s, n, expect) :
     ((is_tok_iburst(s, n) == 1 || is_tok_burst(s, n) == 1 || is_tok_prefer(s, n) == 1 || is_tok_offline(s, n) == 1) ? s :
      ((is_tok_minpoll(s, n) == 1) ? ((hmin == 1) ? fail_s(s, 7) : si(s, 108, 1)) :
       ((is_tok_maxpoll(s, n) == 1) ? ((hmax == 1) ? fail_s(s, 7) : si(s, 108, 2)) :
        fail_s(s, 6)))));

fn finish_tok_makestep(s: ints, n: int, argc: int) -> ints =
    let first = gi(s, 119) in
    let last = gi(s, 120) in
    let thr_ok = (gi(s, 123) == 1 && gi(s, 130) == 1 && gi(s, 137) == 1 &&
                  first != 46 && last != 46 && gi(s, 142) == 0) ? 1 : 0 in
    let lim_ok = (is_tok_neg_one(s, n) == 1 ||
                  (gi(s, 116) == 1 && n >= 1 && gi(s, 142) == 0)) ? 1 : 0 in
    (argc == 1) ? ((thr_ok == 1) ? s : fail_s(s, 9)) :
    ((argc == 2) ? ((lim_ok == 1) ? s : fail_s(s, 9)) : fail_s(s, 12));

fn finish_tok_arg(s: ints, n: int, kind: int, argc: int) -> ints =
    (kind == 1) ? finish_tok_srv_opt(s, n, argc) :
    ((kind == 2 || kind == 6) ? ((argc > 1) ? fail_s(s, 12) : ((check_abs_path(s, n) == 1) ? s : fail_s(s, 8))) :
     ((kind == 3) ? finish_tok_makestep(s, n, argc) :
      ((kind == 4) ? fail_s(s, 12) :
       ((kind == 5) ? ((argc > 1) ? fail_s(s, 12) : ((check_cidr_ok(s) == 1) ? s : fail_s(s, 10))) :
        ((kind == 7) ? ((argc > 1) ? fail_s(s, 12) : ((check_ipv4_ok(s) == 1) ? s : fail_s(s, 11))) :
         fail_s(s, 3))))));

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
    let bad_1arg = ((kind == 2 || kind == 5 || kind == 6 || kind == 7) && argc != 1) ? 1 : 0 in
    let bad_ms = (kind == 3 && argc != 2) ? 1 : 0 in
    (bad_srv_arg == 1 || bad_1arg == 1 || bad_ms == 1) ? fail_s(s, 4) :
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
    reset_tok(s7);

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
         ((c == 35 || c == 59) ? step_comment(s) :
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
    reset_tok(s12);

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
fn wib(s: ints, o: int) -> ints = w6(s, o, 105, 98, 117, 114, 115, 116); // "iburst" (6)
fn wbu(s: ints, o: int) -> ints = w1(w4(s, o, 98, 117, 114, 115), o + 4, 116); // "burst" (5)
fn wpr(s: ints, o: int) -> ints = w6(s, o, 112, 114, 101, 102, 101, 114); // "prefer" (6)
fn wof(s: ints, o: int) -> ints = w1(w6(s, o, 111, 102, 102, 108, 105, 110), o + 6, 101); // "offline" (7)
fn wminp(s: ints, o: int) -> ints = w8(s, o, 109, 105, 110, 112, 111, 108, 108, 32); // "minpoll " (8)
fn wmaxp(s: ints, o: int) -> ints = w8(s, o, 109, 97, 120, 112, 111, 108, 108, 32); // "maxpoll " (8)
fn wdrf(s: ints, o: int) -> ints = w2(w8(s, o, 100, 114, 105, 102, 116, 102, 105, 108), o + 8, 101, 32); // "driftfile " (10)
fn wmks(s: ints, o: int) -> ints = w1(w8(s, o, 109, 97, 107, 101, 115, 116, 101, 112), o + 8, 32); // "makestep " (9)
fn wrtc(s: ints, o: int) -> ints = w1(w6(s, o, 114, 116, 99, 115, 121, 110), o + 6, 99); // "rtcsync" (7)
fn walw(s: ints, o: int) -> ints = w6(s, o, 97, 108, 108, 111, 119, 32); // "allow " (6)
fn wdny(s: ints, o: int) -> ints = w1(w4(s, o, 100, 101, 110, 121), o + 4, 32); // "deny " (5)
fn wlgd(s: ints, o: int) -> ints = w1(w6(s, o, 108, 111, 103, 100, 105, 114), o + 6, 32); // "logdir " (7)
fn wbnd(s: ints, o: int) -> ints =
    w1(w6(w8(s, o, 98, 105, 110, 100, 99, 109, 100, 97), o + 8, 100, 100, 114, 101, 115, 115), o + 14, 32); // "bindcmdaddress " (15)
fn wntp(s: ints, o: int) -> ints = w1(w6(s, o, 110, 116, 112, 46, 111, 114), o + 6, 103); // "ntp.org" (7)
fn wip1(s: ints, o: int) -> ints = w8(s, o, 49, 48, 46, 48, 46, 48, 46, 49); // "10.0.0.1" (8)
fn wcidr8(s: ints, o: int) -> ints = w2(w8(s, o, 49, 48, 46, 48, 46, 48, 46, 48), o + 8, 47, 56); // "10.0.0.0/8" (10)
fn wdp(s: ints, o: int) -> ints =
    w1(w4(w8(w8(s, o, 47, 118, 97, 114, 47, 108, 105, 98), o + 8, 47, 99, 104, 114, 111, 110, 121, 47), o + 16, 100, 114, 105, 102), o + 20, 116); // "/var/lib/chrony/drift" (21)

// Valid vectors (0..21)
fn run_tests_a(s: ints) -> ints =
    // 0: server ntp.org\n (15)
    let s0 = rec_vec(w1(wntp(wsrv(s, 0), 7), 14, 10), 0, 15, 1) in
    // 1: server ntp.org iburst\n (22)
    let s1 = rec_vec(w1(wib(w1(wntp(wsrv(s0, 0), 7), 14, 32), 15), 21, 10), 1, 22, 1) in
    // 2: server ntp.org iburst prefer offline\n (37)
    let t2 = w1(wof(w1(wpr(w1(wib(w1(wntp(wsrv(s1, 0), 7), 14, 32), 15), 21, 32), 22), 28, 32), 29), 36, 10) in
    let s2 = rec_vec(t2, 2, 37, 1) in
    // 3: server 10.0.0.1 burst\n (22)
    let s3 = rec_vec(w1(wbu(w1(wip1(wsrv(s2, 0), 7), 15, 32), 16), 21, 10), 3, 22, 1) in
    // 4: pool ntp.org iburst minpoll 4 maxpoll 10\n (41)
    let t4 = w1(w2(wmaxp(w1(w1(wminp(w1(wib(w1(wntp(wpool(s3, 0), 5), 12, 32), 13), 19, 32), 20), 28, 52), 29, 32), 30), 38, 49, 48), 40, 10) in
    let s4 = rec_vec(t4, 4, 41, 1) in
    // 5: peer 10.0.0.1 minpoll 0 maxpoll 17\n (35)
    let t5 = w1(w2(wmaxp(w1(w1(wminp(w1(wip1(wpeer(s4, 0), 5), 13, 32), 14), 22, 48), 23, 32), 24), 32, 49, 55), 34, 10) in
    let s5 = rec_vec(t5, 5, 35, 1) in
    // 6: server ntp.org minpoll 6 maxpoll 6\n (35)
    let t6 = w2(wmaxp(w1(w1(wminp(w1(wntp(wsrv(s5, 0), 7), 14, 32), 15), 23, 54), 24, 32), 25), 33, 54, 10) in
    let s6 = rec_vec(t6, 6, 35, 1) in
    // 7: server ntp.org minpoll 5\n (25)
    let s7 = rec_vec(w2(wminp(w1(wntp(wsrv(s6, 0), 7), 14, 32), 15), 23, 53, 10), 7, 25, 1) in
    // 8: driftfile /var/lib/chrony/drift\n (32)
    let s8 = rec_vec(w1(wdp(wdrf(s7, 0), 10), 31, 10), 8, 32, 1) in
    // 9: makestep 1.0 3\n (15)
    let s9 = rec_vec(w6(wmks(s8, 0), 9, 49, 46, 48, 32, 51, 10), 9, 15, 1) in
    // 10: makestep 0.1 -1\n (16)
    rec_vec(w1(w6(wmks(s9, 0), 9, 48, 46, 49, 32, 45, 49), 15, 10), 10, 16, 1);

fn run_tests_b(s: ints) -> ints =
    // 11: rtcsync\n (8)
    let s11 = rec_vec(w1(wrtc(s, 0), 7, 10), 11, 8, 1) in
    // 12: rtcsync (no LF) (7)
    let s12 = rec_vec(wrtc(s11, 0), 12, 7, 1) in
    // 13: allow 10.0.0.0/8\n (17)
    let s13 = rec_vec(w1(wcidr8(walw(s12, 0), 6), 16, 10), 13, 17, 1) in
    // 14: deny 0.0.0.0/0\n (15)
    let s14 = rec_vec(w2(w8(wdny(s13, 0), 5, 48, 46, 48, 46, 48, 46, 48, 47), 13, 48, 10), 14, 15, 1) in
    // 15: allow 192.168.1.0/24\n (21)
    let t15 = w1(w6(w8(walw(s14, 0), 6, 49, 57, 50, 46, 49, 54, 56, 46), 14, 49, 46, 48, 47, 50, 52), 20, 10) in
    let s15 = rec_vec(t15, 15, 21, 1) in
    // 16: logdir /var/log/chrony\n (23)
    let t16 = w8(w8(wlgd(s15, 0), 7, 47, 118, 97, 114, 47, 108, 111, 103), 15, 47, 99, 104, 114, 111, 110, 121, 10) in
    let s16 = rec_vec(t16, 16, 23, 1) in
    // 17: bindcmdaddress 127.0.0.1\n (25)
    let t17 = w2(w8(wbnd(s16, 0), 15, 49, 50, 55, 46, 48, 46, 48, 46), 23, 49, 10) in
    let s17 = rec_vec(t17, 17, 25, 1) in
    // 18: "# ntp\r\n\r\nrtcsync\r\n" (18)
    let t18 = w2(wrtc(w1(w8(s17, 0, 35, 32, 110, 116, 112, 13, 10, 13), 8, 10), 9), 16, 13, 10) in
    let s18 = rec_vec(t18, 18, 18, 1) in
    // 19: "; cfg\nrtcsync # ok\n" (19)
    let t19 = w6(wrtc(w6(s18, 0, 59, 32, 99, 102, 103, 10), 6), 13, 32, 35, 32, 111, 107, 10) in
    let s19 = rec_vec(t19, 19, 19, 1) in
    // 20: " \trtcsync\t \n" (12)
    let s20 = rec_vec(w2(w1(wrtc(w2(s19, 0, 32, 9), 2), 9, 9), 10, 32, 10), 20, 12, 1) in
    // 21: multi-directive: server ntp.org iburst\nrtcsync\nallow 10.0.0.0/8\n (47)
    let t21 = w1(wcidr8(walw(w1(wrtc(w1(wib(w1(wntp(wsrv(s20, 0), 7), 14, 32), 15), 21, 10), 22), 29, 10), 30), 36), 46, 10) in
    rec_vec(t21, 21, 47, 1);

// Invalid vectors (22..32)
fn run_tests_c(s: ints) -> ints =
    // 22: empty (0)
    let s22 = rec_vec(s, 22, 0, 0) in
    // 23: comments only: "# c\n; a\n\n" (9)
    let s23 = rec_vec(w1(w8(s22, 0, 35, 32, 99, 10, 59, 32, 97, 10), 8, 10), 23, 9, 0) in
    // 24: unknown directive: "foo bar\n" (8)
    let s24 = rec_vec(w8(s23, 0, 102, 111, 111, 32, 98, 97, 114, 10), 24, 8, 0) in
    // 25: missing arg: "server\n" (7)
    let s25 = rec_vec(w1(w6(s24, 0, 115, 101, 114, 118, 101, 114), 6, 10), 25, 7, 0) in
    // 26: missing arg: "driftfile\n" (10)
    let s26 = rec_vec(w2(w8(s25, 0, 100, 114, 105, 102, 116, 102, 105, 108), 8, 101, 10), 26, 10, 0) in
    // 27: missing arg: "makestep 1.0\n" (13)
    let s27 = rec_vec(w4(wmks(s26, 0), 9, 49, 46, 48, 10), 27, 13, 0) in
    // 28: missing arg: "allow\n" (6)
    let s28 = rec_vec(w6(s27, 0, 97, 108, 108, 111, 119, 10), 28, 6, 0) in
    // 29: extra arg: "rtcsync 1\n" (10)
    let s29 = rec_vec(w2(w1(wrtc(s28, 0), 7, 32), 8, 49, 10), 29, 10, 0) in
    // 30: unknown option: "server ntp.org badopt\n" (22)
    let s30 = rec_vec(w1(w6(w1(wntp(wsrv(s29, 0), 7), 14, 32), 15, 98, 97, 100, 111, 112, 116), 21, 10), 30, 22, 0) in
    // 31: dangling minpoll: "server ntp.org minpoll\n" (23)
    let s31 = rec_vec(w1(w8(wntp(wsrv(s30, 0), 7), 14, 32, 109, 105, 110, 112, 111, 108, 108), 22, 10), 31, 23, 0) in
    // 32: maxpoll > 17: "server ntp.org maxpoll 18\n" (26)
    rec_vec(w2(w1(wmaxp(w1(wntp(wsrv(s31, 0), 7), 14, 32), 15), 23, 49), 24, 56, 10), 32, 26, 0);

// Invalid vectors (33..43)
fn run_tests_d(s: ints) -> ints =
    // 33: minpoll > maxpoll: "server ntp.org minpoll 10 maxpoll 4\n" (36)
    let t33 = w2(wmaxp(w1(w2(wminp(w1(wntp(wsrv(s, 0), 7), 14, 32), 15), 23, 49, 48), 25, 32), 26), 34, 52, 10) in
    let s33 = rec_vec(t33, 33, 36, 0) in
    // 34: relative path: "driftfile var/drift\n" (20)
    let s34 = rec_vec(w2(w8(wdrf(s33, 0), 10, 118, 97, 114, 47, 100, 114, 105, 102), 18, 116, 10), 34, 20, 0) in
    // 35: path traversal: "driftfile /var/../drift\n" (24)
    let s35 = rec_vec(w6(w8(wdrf(s34, 0), 10, 47, 118, 97, 114, 47, 46, 46, 47), 18, 100, 114, 105, 102, 116, 10), 35, 24, 0) in
    // 36: path traversal end: "logdir /var/log/..\n" (19)
    let s36 = rec_vec(w4(w8(wlgd(s35, 0), 7, 47, 118, 97, 114, 47, 108, 111, 103), 15, 47, 46, 46, 10), 36, 19, 0) in
    // 37: CIDR missing prefix: "allow 10.0.0.1\n" (15)
    let s37 = rec_vec(w1(wip1(walw(s36, 0), 6), 14, 10), 37, 15, 0) in
    // 38: CIDR prefix > 32: "allow 10.0.0.0/33\n" (18)
    let s38 = rec_vec(w4(w8(walw(s37, 0), 6, 49, 48, 46, 48, 46, 48, 46, 48), 14, 47, 51, 51, 10), 38, 18, 0) in
    // 39: CIDR octet > 255: "deny 256.0.0.0/8\n" (17)
    let s39 = rec_vec(w4(w8(wdny(s38, 0), 5, 50, 53, 54, 46, 48, 46, 48, 46), 13, 48, 47, 56, 10), 39, 17, 0) in
    // 40: bad IPv4 bindcmdaddress: "bindcmdaddress 10.0.0.999\n" (26)
    let s40 = rec_vec(w2(w1(w8(wbnd(s39, 0), 15, 49, 48, 46, 48, 46, 48, 46, 57), 23, 57), 24, 57, 10), 40, 26, 0) in
    // 41: bad IPv4 server: "server 999.1.2.3\n" (17)
    let s41 = rec_vec(w2(w8(wsrv(s40, 0), 7, 57, 57, 57, 46, 49, 46, 50, 46), 15, 51, 10), 41, 17, 0) in
    // 42: control byte NUL: "rtcsync\0\n" (9)
    let s42 = rec_vec(w2(wrtc(s41, 0), 7, 0, 10), 42, 9, 0) in
    // 43: invalid makestep limit: "makestep 1.0 -2\n" (16)
    rec_vec(w1(w6(wmks(s42, 0), 9, 49, 46, 48, 32, 45, 50), 15, 10), 43, 16, 0);

fn main(s: ints) -> ints =
    let s0 = ints_set(s, 0, 1128813134) in // 0x4348524e ("CHRN")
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
