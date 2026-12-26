// Standalone Pure-GS Zero-Libc SOCKS4/4a & HTTP CONNECT Security Guard
// Subsystem: selfhost-pure-gs/integrations/socks4-http-connect-pure-gs/socks4_http_connect_pure_gs_gate.{gs,elf}
// Compiler: gs_driver_p3.elf --det-compile <src> <out> --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
//
// Zero libc, deterministic, fail-closed. Zero edits to std/.
// Strict single-use linear s:ints passing and pure iterate(...) loops (zero recursion)
// per docs/PURE_GS_LINEAR_INTS_GUIDE.md. No bit-31 signed i32 shifts.

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn put4(s:ints, o:int, a:int, b:int, c:int, d:int) -> ints =
  w(w(w(w(s, o, a), o + 1, b), o + 2, c), o + 3, d);

fn read_be16(s:ints, o:int) -> int =
  ((r(s, o) & 255) << 8) | (r(s, o + 1) & 255);

fn fill_step(s:ints, i:int, off:int, ch:int) -> ints = w(s, off + i, ch);
fn fill_ch(s:ints, off:int, n:int, ch:int) -> ints =
  iterate(fill_step, n, s, off, ch);

// ASCII helpers
fn is_digit(c:int) -> int = (c >= 48 && c <= 57) ? 1 : 0;
fn is_alpha(c:int) -> int = ((c >= 65 && c <= 90) || (c >= 97 && c <= 122)) ? 1 : 0;
fn to_lower(c:int) -> int = (c >= 65 && c <= 90) ? (c + 32) : c;
fn is_dns_char(c:int) -> int =
  (is_alpha(c) == 1 || is_digit(c) == 1 || c == 45 || c == 46) ? 1 : 0;

// SSRF / private / loopback / IMDS / reserved IPv4 classifier
// Returns 0 if allowed external IPv4, else specific error code (4..10)
fn check_ipv4_ext(a:int, b:int, c:int, d:int) -> int =
  (a == 0 && b == 0 && c == 0 && d == 0) ? 4 :
  (a == 127) ? 5 :
  (a == 10) ? 6 :
  (a == 172 && b >= 16 && b <= 31) ? 7 :
  (a == 192 && b == 168) ? 8 :
  (a == 169 && b == 254) ? 9 :
  (a >= 224) ? 10 : 0;

// Result writer: slot 4096 = ok, 4097 = err, 4098 = aux1, 4099 = aux2
fn set_res(s:ints, ok:int, err:int, a1:int, a2:int) -> ints =
  put4(s, 4096, ok, err, a1, a2);

// Scratch slots for parsers: 4100..4155
// Record result at index idx (1..48): 7936=overall, 7937=passed, 7938=total, 7939=first_fail
// 7940=g1, 7941=g2, 7942=g3, 7943=magic, 7944..7991=per-test ok
fn __l_rec_write(s:ints, idx:int, ok:int, passed:int, total:int, prev_fail:int, g1:int, g2:int, g3:int) -> ints =
  w(w(w(w(w(w(w(s, 7944 + (idx - 1), ok), 7937, passed + ok), 7938, total + 1),
    7939, (ok == 0 && prev_fail == 0) ? idx : prev_fail),
    7940, (idx <= 15 && ok == 0) ? 0 : g1),
    7941, (idx >= 16 && idx <= 28 && ok == 0) ? 0 : g2),
    7942, (idx >= 29 && ok == 0) ? 0 : g3);

fn rec_res(s:ints, idx:int, exp_ok:int) -> ints =
  let ok = (r(s, 4096) == exp_ok) ? 1 : 0 in
  let passed = r(s, 7937) in
  let total = r(s, 7938) in
  let prev_fail = r(s, 7939) in
  let g1 = r(s, 7940) in
  let g2 = r(s, 7941) in
  let g3 = r(s, 7942) in
  __l_rec_write(s, idx, ok, passed, total, prev_fail, g1, g2, g3);

// ============================================================
// DNS Hostname Validator (iterative, zero recursion)
// ============================================================
fn dns_scan_step(s:ints, i:int, off:int, hlen:int) -> ints =
  let err = r(s, 4120) in
  let prev = r(s, 4121) in
  let c = r(s, off + i) & 255 in
  let bad_ch = (is_dns_char(c) == 0) ? 16 : 0 in
  let bad_edge = ((i == 0 || i == hlen - 1) && (c == 45 || c == 46)) ? 17 : 0 in
  let bad_dd = (prev == 46 && c == 46) ? 17 : 0 in
  let nerr = (err != 0) ? err : (bad_ch != 0) ? bad_ch : (bad_edge != 0) ? bad_edge : bad_dd in
  w(w(s, 4120, nerr), 4121, c);

fn __l_dns_check_res(s:ints, hlen:int) -> ints =
  let err = r(s, 4120) in
  w(s, 4122, (hlen < 1 || hlen > 253) ? 15 : err);

fn validate_dns(s:ints, off:int, hlen:int) -> ints =
  let s0 = w(w(w(s, 4120, 0), 4121, 0), 4122, 0) in
  let n = (hlen >= 1 && hlen <= 253) ? hlen : 0 in
  __l_dns_check_res(iterate(dns_scan_step, n, s0, off, hlen), hlen);

// ============================================================
// SOCKS4 / SOCKS4a Parser & Guard (single-pass NUL scanner)
// ============================================================
// Slots: 4100=ufound, 4101=unul, 4102=uctrl, 4103=hfound, 4104=hnul
fn s4_scan_step(s:ints, i:int, start:int) -> ints =
  let uf = r(s, 4100) in
  let un = r(s, 4101) in
  let uc = r(s, 4102) in
  let hf = r(s, 4103) in
  let hn = r(s, 4104) in
  let pos = start + i in
  let c = r(s, pos) & 255 in
  let hit_u = (uf == 0 && c == 0) ? 1 : 0 in
  let bad_u = (uf == 0 && c != 0 && (c < 32 || c == 127)) ? 1 : 0 in
  let hit_h = (uf == 1 && hf == 0 && c == 0) ? 1 : 0 in
  let nuf = (hit_u == 1) ? 1 : uf in
  let nun = (hit_u == 1) ? pos : un in
  let nuc = (bad_u == 1) ? 1 : uc in
  let nhf = (hit_h == 1) ? 1 : hf in
  let nhn = (hit_h == 1) ? pos : hn in
  w(w(w(w(w(s, 4100, nuf), 4101, nun), 4102, nuc), 4103, nhf), 4104, nhn);

fn __l_s4_finalize(s:ints, off:int, len:int, port:int, cd:int, is4a:int, ip_err:int, hdr_err:int) -> ints =
  let uf = r(s, 4100) in
  let un = r(s, 4101) in
  let uc = r(s, 4102) in
  let hf = r(s, 4103) in
  let hn = r(s, 4104) in
  let derr = r(s, 4122) in
  let ulen = un - (off + 8) in
  let hstart = un + 1 in
  let hlen = hn - hstart in
  let trail4 = (is4a == 0 && un + 1 != off + len) ? 1 : 0 in
  let trail4a = (is4a == 1 && hn + 1 != off + len) ? 1 : 0 in
  let err = (hdr_err != 0) ? hdr_err :
            (uf == 0) ? 11 :
            (uc == 1) ? 12 :
            (ulen > 64) ? 13 :
            (ip_err != 0) ? ip_err :
            (trail4 == 1) ? 18 :
            (is4a == 1 && hf == 0) ? 14 :
            (is4a == 1 && (hlen < 1 || hlen > 253)) ? 15 :
            (is4a == 1 && derr != 0) ? derr :
            (trail4a == 1) ? 18 : 0 in
  set_res(s, (err == 0) ? 1 : 0, err, port, cd);

fn __l_s4_check_dns(s:ints, off:int, len:int, port:int, cd:int, is4a:int, ip_err:int, hdr_err:int) -> ints =
  let uf = r(s, 4100) in
  let un = r(s, 4101) in
  let hf = r(s, 4103) in
  let hn = r(s, 4104) in
  let hstart = un + 1 in
  let hlen = (hdr_err == 0 && is4a == 1 && uf == 1 && hf == 1) ? (hn - hstart) : 0 in
  let s1 = (hlen > 0 && hlen <= 253) ? validate_dns(s, hstart, hlen) : w(s, 4122, 0) in
  __l_s4_finalize(s1, off, len, port, cd, is4a, ip_err, hdr_err);

fn parse_socks4(s:ints, off:int, len:int, strict_ext:int) -> ints =
  let vn = (len >= 1) ? (r(s, off) & 255) : 0 in
  let cd = (len >= 2) ? (r(s, off + 1) & 255) : 0 in
  let port = (len >= 4) ? read_be16(s, off + 2) : 0 in
  let a = (len >= 8) ? (r(s, off + 4) & 255) : 0 in
  let b = (len >= 8) ? (r(s, off + 5) & 255) : 0 in
  let c = (len >= 8) ? (r(s, off + 6) & 255) : 0 in
  let d = (len >= 8) ? (r(s, off + 7) & 255) : 0 in
  let is4a = (len >= 8 && a == 0 && b == 0 && c == 0 && d >= 1 && d <= 255) ? 1 : 0 in
  let ip_err = (is4a == 0 && strict_ext == 1) ? check_ipv4_ext(a, b, c, d) : 0 in
  let hdr_err = (len < 9) ? 1 :
                (vn != 4) ? 1 :
                (cd != 1 && cd != 2) ? 2 :
                (port == 0) ? 3 : 0 in
  let maxu = len - 8 in
  let nscan = (hdr_err == 0 && maxu > 0 && maxu <= 340) ? maxu : 0 in
  let s0 = w(w(w(w(w(s, 4100, 0), 4101, 0), 4102, 0), 4103, 0), 4104, 0) in
  let s1 = iterate(s4_scan_step, nscan, s0, off + 8) in
  __l_s4_check_dns(s1, off, len, port, cd, is4a, ip_err, hdr_err);

// ============================================================
// HTTP CONNECT Strict Guard
// ============================================================
fn hc_crlf_step(s:ints, i:int, off:int, len:int) -> ints =
  let p = off + i in
  let c = r(s, p) & 255 in
  let prev = (i > 0) ? (r(s, p - 1) & 255) : 0 in
  let next = (i + 1 < len) ? (r(s, p + 1) & 255) : 0 in
  let bare_cr = (c == 13 && next != 10) ? 1 : 0 in
  let bare_lf = (c == 10 && prev != 13) ? 1 : 0 in
  let bad_ctrl = (c != 13 && c != 10 && c != 9 && (c < 32 || c == 127)) ? 1 : 0 in
  let e = r(s, 4130) in
  let f1 = r(s, 4131) in
  let fe = r(s, 4132) in
  let ne = (e != 0) ? e : (bare_cr == 1 || bare_lf == 1) ? 20 : (bad_ctrl == 1) ? 21 : 0 in
  let is_crlf = (c == 13 && next == 10) ? 1 : 0 in
  let nf1 = (f1 == 0 && is_crlf == 1) ? p : f1 in
  let is_eoh = (i + 3 < len && c == 13 && next == 10 && (r(s, p + 2) & 255) == 13 && (r(s, p + 3) & 255) == 10) ? 1 : 0 in
  let nfe = (fe == 0 && is_eoh == 1) ? p : fe in
  w(w(w(s, 4130, ne), 4131, nf1), 4132, nfe);

fn match_ci_step(s:ints, i:int, p1:int, p2:int) -> ints =
  let ok = r(s, 4110) in
  let c1 = to_lower(r(s, p1 + i) & 255) in
  let c2 = to_lower(r(s, p2 + i) & 255) in
  w(s, 4110, (ok == 1 && c1 == c2) ? 1 : 0);

fn eq_ci(s:ints, p1:int, p2:int, n:int) -> ints =
  iterate(match_ci_step, n, w(s, 4110, 1), p1, p2);

fn is_connect_prefix(s:ints, off:int) -> int =
  ((r(s, off) & 255) == 67 && (r(s, off + 1) & 255) == 79 && (r(s, off + 2) & 255) == 78 &&
   (r(s, off + 3) & 255) == 78 && (r(s, off + 4) & 255) == 69 && (r(s, off + 5) & 255) == 67 &&
   (r(s, off + 6) & 255) == 84 && (r(s, off + 7) & 255) == 32) ? 1 : 0;

fn is_http11(s:ints, p:int) -> int =
  ((r(s, p) & 255) == 72 && (r(s, p + 1) & 255) == 84 && (r(s, p + 2) & 255) == 84 &&
   (r(s, p + 3) & 255) == 80 && (r(s, p + 4) & 255) == 47 && (r(s, p + 5) & 255) == 49 &&
   (r(s, p + 6) & 255) == 46 && (r(s, p + 7) & 255) == 49) ? 1 : 0;

fn find_sp_step(s:ints, i:int, start:int) -> ints =
  let cur = r(s, 4134) in
  let p = start + i in
  let is_sp = ((r(s, p) & 255) == 32) ? 1 : 0 in
  w(s, 4134, (cur == 0 && is_sp == 1) ? p : cur);

fn auth_scan_step(s:ints, i:int, astart:int) -> ints =
  let c = r(s, astart + i) & 255 in
  let cc = r(s, 4143) in
  let prev_cp = r(s, 4144) in
  let prev_bad = r(s, 4145) in
  let bad = (c == 47 || c == 63 || c == 35 || c == 64 || c == 37 || c <= 32 || c == 127) ? 1 : 0 in
  let is_col = (c == 58) ? 1 : 0 in
  let nbad = (bad == 1) ? 1 : prev_bad in
  let ncp = (is_col == 1 && cc == 0) ? (astart + i) : prev_cp in
  w(w(w(s, 4145, nbad), 4143, cc + is_col), 4144, ncp);

fn port_scan_step(s:ints, i:int, pstart:int) -> ints =
  let c = r(s, pstart + i) & 255 in
  let ok = r(s, 4149) in
  let cur = r(s, 4142) in
  let d = is_digit(c) in
  let ncur = (ok == 1 && d == 1 && cur < 100000) ? (cur * 10 + (c - 48)) : cur in
  w(w(s, 4149, (ok == 1 && d == 1) ? 1 : 0), 4142, ncur);

fn ipv4_scan_step(s:ints, i:int, hstart:int) -> ints =
  let c = r(s, hstart + i) & 255 in
  let dots = r(s, 4146) in
  let alln = r(s, 4147) in
  let cur = r(s, 4148) in
  let is_dot = (c == 46) ? 1 : 0 in
  let d = is_digit(c) in
  let nalln = (alln == 1 && (d == 1 || is_dot == 1)) ? 1 : 0 in
  let s1 = (is_dot == 1 && dots < 3) ? w(s, 4150 + dots, cur) : s in
  let ncur = (is_dot == 1) ? 0 : (d == 1 && cur < 1000) ? (cur * 10 + (c - 48)) : cur in
  let ndots = dots + is_dot in
  w(w(w(s1, 4146, ndots), 4147, nalln), 4148, ncur);

fn __l_hc_check_ip(s:ints, hlen:int, strict_ext:int) -> ints =
  let dots = r(s, 4146) in
  let alln = r(s, 4147) in
  let o0 = r(s, 4150) in
  let o1 = r(s, 4151) in
  let o2 = r(s, 4152) in
  let o3 = r(s, 4148) in
  let is_ip = (alln == 1 && dots == 3 && hlen >= 7 && hlen <= 15 &&
               o0 <= 255 && o1 <= 255 && o2 <= 255 && o3 <= 255) ? 1 : 0 in
  let ip_err = (is_ip == 1 && strict_ext == 1 && check_ipv4_ext(o0, o1, o2, o3) != 0) ? 27 : 0 in
  let derr = r(s, 4122) in
  let prev_ae = r(s, 4141) in
  let herr = (is_ip == 1) ? ip_err : (derr != 0) ? 28 : 0 in
  w(s, 4141, (prev_ae != 0) ? prev_ae : herr);

fn __l_hc_hdr_host(s:ints, vstart:int, vlen:int, astart:int, alen:int) -> ints =
  let s1 = (vlen == alen) ? eq_ci(s, vstart, astart, alen) : w(s, 4110, 0) in
  let m = r(s1, 4110) in
  let hc = r(s1, 4136) in
  let hm = r(s1, 4137) in
  w(w(s1, 4136, hc + 1), 4137, (hc == 0 && m == 1) ? 1 : hm);

fn __l_hc_check_name(s:ints, lstart:int, lend:int, astart:int, alen:int) -> ints =
  let c0 = to_lower(r(s, lstart) & 255) in
  let c1 = to_lower(r(s, lstart + 1) & 255) in
  let c2 = to_lower(r(s, lstart + 2) & 255) in
  let c3 = to_lower(r(s, lstart + 3) & 255) in
  let c4 = to_lower(r(s, lstart + 4) & 255) in
  let nlen = lend - lstart in
  let is_host = (nlen >= 5 && c0 == 104 && c1 == 111 && c2 == 115 && c3 == 116 && c4 == 58) ? 1 : 0 in
  let is_te = (nlen >= 18 && c0 == 116 && c1 == 114 && c2 == 97 && c3 == 110 && c4 == 115 &&
               to_lower(r(s, lstart + 8) & 255) == 45 && to_lower(r(s, lstart + 9) & 255) == 101 &&
               to_lower(r(s, lstart + 17) & 255) == 58) ? 1 : 0 in
  let is_cl = (nlen >= 15 && c0 == 99 && c1 == 111 && c2 == 110 && c3 == 116 && c4 == 101 &&
               to_lower(r(s, lstart + 7) & 255) == 45 && to_lower(r(s, lstart + 8) & 255) == 108 &&
               to_lower(r(s, lstart + 14) & 255) == 58) ? 1 : 0 in
  let vraw = lstart + 5 in
  let vstart = (is_host == 1 && vraw < lend && (r(s, vraw) & 255) == 32) ? (vraw + 1) : vraw in
  let vlen = lend - vstart in
  let s1 = (is_te == 1) ? w(s, 4138, 1) : s in
  let s2 = (is_cl == 1) ? w(s1, 4139, 1) : s1 in
  (is_host == 1) ? __l_hc_hdr_host(s2, vstart, vlen, astart, alen) : s2;

fn hc_hdr_step(s:ints, i:int, hdr_start:int, astart:int, alen:int) -> ints =
  let p = hdr_start + i in
  let is_crlf = ((r(s, p) & 255) == 13 && (r(s, p + 1) & 255) == 10) ? 1 : 0 in
  let lstart = r(s, 4140) in
  let s1 = (is_crlf == 1 && p > lstart) ? __l_hc_check_name(s, lstart, p, astart, alen) : s in
  (is_crlf == 1) ? w(s1, 4140, p + 2) : s1;

fn __l_hc_finalize(s:ints, off:int, len:int, crlf_err:int, eoh:int, pre_err:int) -> ints =
  let aerr = r(s, 4141) in
  let hc = r(s, 4136) in
  let hm = r(s, 4137) in
  let te = r(s, 4138) in
  let cl = r(s, 4139) in
  let port = r(s, 4142) in
  let trail = (eoh > 0 && eoh + 4 != off + len) ? 1 : 0 in
  let err = (crlf_err != 0) ? crlf_err :
            (pre_err != 0) ? pre_err :
            (aerr != 0) ? aerr :
            (eoh == 0) ? 30 :
            (trail == 1) ? 31 :
            (te == 1) ? 35 :
            (cl == 1) ? 36 :
            (hc > 1) ? 32 :
            (hc == 0) ? 33 :
            (hm == 0) ? 34 : 0 in
  set_res(s, (err == 0) ? 1 : 0, err, port, hc);

fn __l_hc_do_hdrs(s:ints, off:int, len:int, crlf_err:int, f1:int, eoh:int, astart:int, aend:int, strict_ext:int) -> ints =
  let cpos = r(s, 4144) in
  let cc = r(s, 4143) in
  let badch = r(s, 4145) in
  let hlen = cpos - astart in
  let pstart = cpos + 1 in
  let plen = aend - pstart in
  let auth_pre = (badch == 1) ? 24 :
                 (cc != 1 || hlen < 1 || hlen > 253 || plen < 1 || plen > 5) ? 25 : 0 in
  let s1 = iterate(port_scan_step, (auth_pre == 0) ? plen : 0, w(w(s, 4149, 1), 4142, 0), pstart) in
  let pok = r(s1, 4149) in
  let pval = r(s1, 4142) in
  let p_err = (auth_pre != 0) ? auth_pre : (pok == 0 || pval < 1 || pval > 65535) ? 26 : 0 in
  let s2 = w(s1, 4141, p_err) in
  let s3 = w(w(w(w(s2, 4146, 0), 4147, 1), 4148, 0), 4150, 0) in
  let s4 = iterate(ipv4_scan_step, (p_err == 0) ? hlen : 0, s3, astart) in
  let s5 = validate_dns(s4, astart, (p_err == 0) ? hlen : 0) in
  let s6 = (p_err == 0) ? __l_hc_check_ip(s5, hlen, strict_ext) : s5 in
  let hdr_start = f1 + 2 in
  let hdr_span = (eoh > hdr_start) ? (eoh - hdr_start + 2) : 0 in
  let s7 = w(s6, 4140, hdr_start) in
  let s8 = iterate(hc_hdr_step, (p_err == 0 && eoh > 0) ? hdr_span : 0, s7, hdr_start, astart, aend - astart) in
  __l_hc_finalize(s8, off, len, crlf_err, eoh, 0);

fn __l_hc_after_crlf(s:ints, off:int, len:int, strict_ext:int) -> ints =
  let crlf_err = r(s, 4130) in
  let f1 = r(s, 4131) in
  let eoh = r(s, 4132) in
  let astart = off + 8 in
  let rl_ok = (len >= 18 && crlf_err == 0 && f1 > astart && is_connect_prefix(s, off) == 1) ? 1 : 0 in
  let rl_err = (crlf_err != 0) ? crlf_err :
               (len < 18 || is_connect_prefix(s, off) == 0) ? 22 :
               (f1 <= astart) ? 23 : 0 in
  let s1 = iterate(find_sp_step, (rl_ok == 1) ? (f1 - astart) : 0, w(s, 4134, 0), astart) in
  let aend = r(s1, 4134) in
  let ver_start = aend + 1 in
  let ver_ok = (rl_ok == 1 && aend > astart && f1 - ver_start == 8 && is_http11(s1, ver_start) == 1) ? 1 : 0 in
  let v_err = (rl_err != 0) ? rl_err :
              (aend <= astart) ? 23 :
              (ver_ok == 0) ? 29 : 0 in
  let s2 = iterate(auth_scan_step, (v_err == 0) ? (aend - astart) : 0,
             w(w(w(s1, 4143, 0), 4144, 0), 4145, 0), astart) in
  (v_err != 0) ? __l_hc_finalize(s2, off, len, crlf_err, eoh, v_err) :
  __l_hc_do_hdrs(s2, off, len, crlf_err, f1, eoh, astart, aend, strict_ext);

fn parse_http_connect(s:ints, off:int, len:int, strict_ext:int) -> ints =
  let s0 = w(w(w(w(w(w(w(w(s, 4130, 0), 4131, 0), 4132, 0), 4136, 0), 4137, 0), 4138, 0), 4139, 0), 4141, 0) in
  let s1 = iterate(hc_crlf_step, (len > 0 && len <= 1024) ? len : 0, s0, off, len) in
  __l_hc_after_crlf(s1, off, len, strict_ext);

// ============================================================
// Builders for test vectors (strict single-use linear s:ints)
// ============================================================
fn s4_hdr(s:ints, o:int, vn:int, cd:int, port:int, a:int, b:int, c:int, d:int) -> ints =
  put4(put4(s, o, vn, cd, (port >> 8) & 255, port & 255), o + 4, a, b, c, d);

fn put5_z(s:ints, o:int, a:int, b:int, c:int, d:int, e:int) -> ints =
  w(put4(s, o, a, b, c, d), o + 4, e);

fn put_host_ex(s:ints, o:int) -> ints =
  put4(put4(put4(s, o, 101, 120, 97, 109), o + 4, 112, 108, 101, 46), o + 8, 99, 111, 109, 0);

fn put_connect(s:ints, o:int) -> ints =
  put4(put4(s, o, 67, 79, 78, 78), o + 4, 69, 67, 84, 32);

fn put_http11_crlf(s:ints, o:int) -> ints =
  w(w(w(put4(put4(s, o, 32, 72, 84, 84), o + 4, 80, 47, 49, 46), o + 8, 49), o + 9, 13), o + 10, 10);

fn put_host_hdr(s:ints, o:int) -> ints =
  w(w(put4(s, o, 72, 111, 115, 116), o + 4, 58), o + 5, 32);

fn put_ex_443(s:ints, o:int) -> ints =
  w(w(w(put4(put4(put4(s, o, 101, 120, 97, 109), o + 4, 112, 108, 101, 46), o + 8, 99, 111, 109, 58), o + 12, 52), o + 13, 52), o + 14, 51);

fn put_crlfcrlf(s:ints, o:int) -> ints = put4(s, o, 13, 10, 13, 10);
fn put_crlf(s:ints, o:int) -> ints = w(w(s, o, 13), o + 1, 10);

fn mk_hc_valid(s:ints, o:int) -> ints =
  put_crlfcrlf(put_ex_443(put_host_hdr(put_http11_crlf(put_ex_443(put_connect(s, o), o + 8), o + 23), o + 34), o + 40), o + 55);

// ============================================================
// Group 1 (1..15): SOCKS4/4a core & SSRF blocklist
// ============================================================
fn run_g1_a(s:ints) -> ints =
  let s1 = rec_res(parse_socks4(w(put5_z(s4_hdr(s, 256, 4, 1, 443, 93, 184, 216, 34), 264, 97, 108, 105, 99, 101), 269, 0), 256, 14, 1), 1, 1) in
  let s2 = rec_res(parse_socks4(w(s4_hdr(s1, 256, 4, 2, 8080, 1, 1, 1, 1), 264, 0), 256, 9, 1), 2, 1) in
  let s3 = rec_res(parse_socks4(put_host_ex(w(w(s4_hdr(s2, 256, 4, 1, 443, 0, 0, 0, 1), 264, 97), 265, 0), 266), 256, 22, 1), 3, 1) in
  let s4 = rec_res(parse_socks4(put_host_ex(w(s4_hdr(s3, 256, 4, 1, 443, 0, 0, 0, 255), 264, 0), 265), 256, 21, 1), 4, 1) in
  let s5 = rec_res(parse_socks4(w(s4_hdr(s4, 256, 5, 1, 443, 1, 1, 1, 1), 264, 0), 256, 9, 1), 5, 0) in
  let s6 = rec_res(parse_socks4(w(s4_hdr(s5, 256, 4, 3, 443, 1, 1, 1, 1), 264, 0), 256, 9, 1), 6, 0) in
  let s7 = rec_res(parse_socks4(w(s4_hdr(s6, 256, 4, 0, 443, 1, 1, 1, 1), 264, 0), 256, 9, 1), 7, 0) in
  rec_res(parse_socks4(w(s4_hdr(s7, 256, 4, 1, 0, 1, 1, 1, 1), 264, 0), 256, 9, 1), 8, 0);

fn run_g1_b(s:ints) -> ints =
  let s1 = rec_res(parse_socks4(s4_hdr(s, 256, 4, 1, 443, 1, 1, 1, 1), 256, 7, 1), 9, 0) in
  let s2 = rec_res(parse_socks4(w(s4_hdr(s1, 256, 4, 1, 443, 0, 0, 0, 0), 264, 0), 256, 9, 1), 10, 0) in
  let s3 = rec_res(parse_socks4(w(s4_hdr(s2, 256, 4, 1, 443, 127, 0, 0, 1), 264, 0), 256, 9, 1), 11, 0) in
  let s4 = rec_res(parse_socks4(w(s4_hdr(s3, 256, 4, 1, 443, 10, 0, 0, 5), 264, 0), 256, 9, 1), 12, 0) in
  let s5 = rec_res(parse_socks4(w(s4_hdr(s4, 256, 4, 1, 443, 172, 16, 0, 1), 264, 0), 256, 9, 1), 13, 0) in
  let s6 = rec_res(parse_socks4(w(s4_hdr(s5, 256, 4, 1, 443, 172, 31, 255, 254), 264, 0), 256, 9, 1), 14, 0) in
  rec_res(parse_socks4(w(s4_hdr(s6, 256, 4, 1, 443, 192, 168, 1, 1), 264, 0), 256, 9, 1), 15, 0);

// ============================================================
// Group 2 (16..28): SOCKS4/4a boundaries & userid/hostname guards
// ============================================================
fn run_g2_a(s:ints) -> ints =
  let s1 = rec_res(parse_socks4(w(s4_hdr(s, 256, 4, 1, 80, 169, 254, 169, 254), 264, 0), 256, 9, 1), 16, 0) in
  let s2 = rec_res(parse_socks4(w(s4_hdr(s1, 256, 4, 1, 443, 224, 0, 0, 1), 264, 0), 256, 9, 1), 17, 0) in
  let s3 = rec_res(parse_socks4(w(s4_hdr(s2, 256, 4, 1, 443, 172, 15, 255, 255), 264, 0), 256, 9, 1), 18, 1) in
  let s4 = rec_res(parse_socks4(w(s4_hdr(s3, 256, 4, 1, 443, 172, 32, 0, 1), 264, 0), 256, 9, 1), 19, 1) in
  let s5 = rec_res(parse_socks4(w(s4_hdr(s4, 256, 4, 1, 443, 127, 0, 0, 1), 264, 0), 256, 9, 0), 20, 1) in
  let s6 = rec_res(parse_socks4(w(s4_hdr(s5, 256, 4, 1, 443, 1, 1, 1, 1), 264, 97), 256, 9, 1), 21, 0) in
  rec_res(parse_socks4(w(w(s4_hdr(s6, 256, 4, 1, 443, 1, 1, 1, 1), 264, 10), 265, 0), 256, 10, 1), 22, 0);

fn run_g2_b(s:ints) -> ints =
  let s1 = rec_res(parse_socks4(w(w(s4_hdr(s, 256, 4, 1, 443, 1, 1, 1, 1), 264, 0), 265, 65), 256, 10, 1), 23, 0) in
  let s2 = rec_res(parse_socks4(w(w(s4_hdr(s1, 256, 4, 1, 443, 0, 0, 0, 1), 264, 0), 265, 0), 256, 10, 1), 24, 0) in
  let s3 = rec_res(parse_socks4(w(w(s4_hdr(s2, 256, 4, 1, 443, 0, 0, 0, 1), 264, 0), 265, 97), 256, 10, 1), 25, 0) in
  let s4 = rec_res(parse_socks4(w(w(w(s4_hdr(s3, 256, 4, 1, 443, 0, 0, 0, 1), 264, 0), 265, 13), 266, 0), 256, 11, 1), 26, 0) in
  let s5 = rec_res(parse_socks4(put_host_ex(w(w(s4_hdr(s4, 256, 4, 1, 443, 0, 0, 0, 1), 264, 0), 265, 46), 266), 256, 22, 1), 27, 0) in
  let s6 = w(fill_ch(w(s4_hdr(s5, 256, 4, 1, 443, 0, 0, 0, 1), 264, 0), 265, 254, 97), 519, 0) in
  rec_res(parse_socks4(s6, 256, 264, 1), 28, 0);

// ============================================================
// Group 3 (29..48): HTTP CONNECT strict guards
// ============================================================
fn put_ip_93(s:ints, o:int) -> ints =
  w(put4(put4(put4(put4(s, o, 57, 51, 46, 49), o + 4, 56, 52, 46, 50), o + 8, 49, 54, 46, 51), o + 12, 52, 58, 52, 52), o + 16, 51);

fn run_g3_a(s:ints) -> ints =
  let s1 = rec_res(parse_http_connect(mk_hc_valid(s, 512), 512, 59, 1), 29, 1) in
  let s2 = put_crlfcrlf(put_ip_93(put_host_hdr(put_http11_crlf(put_ip_93(put_connect(s1, 512), 520), 537), 548), 554), 571) in
  let s3 = rec_res(parse_http_connect(s2, 512, 63, 1), 30, 1) in
  let s4 = w(w(mk_hc_valid(s3, 512), 552, 69), 553, 88) in
  let s5 = rec_res(parse_http_connect(s4, 512, 59, 1), 31, 1) in
  let s6 = rec_res(parse_http_connect(put4(mk_hc_valid(s5, 512), 512, 71, 69, 84, 32), 512, 59, 1), 32, 0) in
  let s7 = rec_res(parse_http_connect(w(mk_hc_valid(s6, 512), 543, 48), 512, 59, 1), 33, 0) in
  let s8 = rec_res(parse_http_connect(put4(mk_hc_valid(s7, 512), 520, 104, 116, 116, 112), 512, 59, 1), 34, 0) in
  let s9 = w(w(mk_hc_valid(s8, 512), 525, 47), 557, 47) in
  rec_res(parse_http_connect(s9, 512, 59, 1), 35, 0);

fn run_g3_b(s:ints) -> ints =
  let s1 = w(w(mk_hc_valid(s, 512), 525, 63), 557, 63) in
  let s2 = rec_res(parse_http_connect(s1, 512, 59, 1), 36, 0) in
  let s3 = w(w(mk_hc_valid(s2, 512), 531, 120), 563, 120) in
  let s4 = rec_res(parse_http_connect(s3, 512, 59, 1), 37, 0) in
  let s5 = put4(put4(mk_hc_valid(s4, 512), 531, 58, 48, 48, 48), 563, 58, 48, 48, 48) in
  let s6 = rec_res(parse_http_connect(s5, 512, 59, 1), 38, 0) in
  let s7 = w(w(put4(mk_hc_valid(s6, 512), 530, 58, 54, 53, 53), 534, 51), 535, 54) in
  let s8 = w(w(put4(s7, 562, 58, 54, 53, 53), 566, 51), 567, 54) in
  let s9 = rec_res(parse_http_connect(s8, 512, 59, 1), 39, 0) in
  let s10 = put4(put4(put4(mk_hc_valid(s9, 512), 520, 49, 50, 55, 46), 524, 48, 46, 48, 46), 528, 49, 58, 48, 48) in
  let s11 = put4(put4(put4(s10, 552, 49, 50, 55, 46), 556, 48, 46, 48, 46), 560, 49, 58, 48, 48) in
  rec_res(parse_http_connect(s11, 512, 59, 1), 40, 0);

fn run_g3_c(s:ints) -> ints =
  let s1 = put4(put4(put4(put4(mk_hc_valid(s, 512), 520, 49, 54, 57, 46), 524, 50, 53, 52, 46), 528, 49, 54, 57, 46), 532, 50, 53, 52, 58) in
  let s2 = w(put4(s1, 536, 56, 48, 32, 72), 540, 84) in
  let s3 = put_crlfcrlf(put4(put4(put4(put4(put4(put_http11_crlf(s2, 538), 549, 72, 111, 115, 116), 553, 58, 32, 49, 54), 557, 57, 46, 50, 53), 561, 52, 46, 49, 54), 565, 57, 46, 50, 53), 569) in
  let s4 = rec_res(parse_http_connect(put_crlfcrlf(put4(s3, 569, 52, 58, 56, 48), 573), 512, 65, 1), 41, 0) in
  let s5 = rec_res(parse_http_connect(put_crlf(mk_hc_valid(s4, 512), 546), 512, 36, 1), 42, 0) in
  let s6 = rec_res(parse_http_connect(w(mk_hc_valid(s5, 512), 552, 122), 512, 59, 1), 43, 0) in
  let s7 = put_crlf(mk_hc_valid(s6, 512), 567) in
  let s8 = put4(put4(put4(put4(put4(s7, 569, 84, 114, 97, 110), 573, 115, 102, 101, 114), 577, 45, 69, 110, 99), 581, 111, 100, 105, 110), 585, 103, 58, 32, 120) in
  let s9 = rec_res(parse_http_connect(put_crlfcrlf(s8, 589), 512, 81, 1), 44, 0) in
  let s10 = put_crlf(mk_hc_valid(s9, 512), 567) in
  let s11 = put4(put4(put4(put4(s10, 569, 67, 111, 110, 116), 573, 101, 110, 116, 45), 577, 76, 101, 110, 103), 581, 116, 104, 58, 32) in
  let s12 = rec_res(parse_http_connect(put_crlfcrlf(w(s11, 585, 53), 586), 512, 78, 1), 45, 0) in
  let s13 = rec_res(parse_http_connect(w(mk_hc_valid(s12, 512), 571, 88), 512, 60, 1), 46, 0) in
  let s14 = put_crlfcrlf(put_ex_443(put_host_hdr(put_crlf(mk_hc_valid(s13, 512), 567), 569), 575), 590) in
  let s15 = rec_res(parse_http_connect(s14, 512, 82, 1), 47, 0) in
  rec_res(parse_http_connect(w(mk_hc_valid(s15, 512), 544, 65), 512, 59, 1), 48, 0);

fn finalize(s:ints) -> ints =
  let overall = (r(s, 7937) == 48 && r(s, 7938) == 48) ? 1 : 0 in
  w(w(s, 7936, overall), 7943, 1397703507); // 0x534F4353 ("SOCS")

fn main(s:ints) -> ints =
  let s0 = w(put4(s, 7936, 0, 0, 0, 0), 7940, 1) in
  let s1 = w(w(s0, 7941, 1), 7942, 1) in
  finalize(run_g3_c(run_g3_b(run_g3_a(run_g2_b(run_g2_a(run_g1_b(run_g1_a(s1))))))));
