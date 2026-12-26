// Standalone Pure-GS Zero-Libc RFC 8415 DHCPv6 & RFC 4861 IPv6 NDP Guard
// Subsystem: selfhost-pure-gs/integrations/dhcpv6-ndp-pure-gs/dhcpv6_ndp_pure_gs_gate.{gs,elf}
// Compiler: gs_driver_p3.elf --det-compile <src> <out> --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
//
// Zero libc, deterministic, fail-closed. Zero edits to std/.
// Strict single-use linear s:ints passing and pure iterate(...) loops (zero recursion)
// per docs/PURE_GS_LINEAR_INTS_GUIDE.md. Zero bit-31 signed i32 shifts.

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn put4(s:ints, o:int, a:int, b:int, c:int, d:int) -> ints =
  w(w(w(w(s, o, a), o + 1, b), o + 2, c), o + 3, d);

fn read_be16(s:ints, o:int) -> int =
  ((r(s, o) & 255) << 8) | (r(s, o + 1) & 255);

fn clr_step(s:ints, i:int, dummy:int) -> ints = w(s, i, 0);
fn clr_pkt(s:ints) -> ints = iterate(clr_step, 160, s, 0);

// Result slot: 4096=ok, 4097=err
fn set_res(s:ints, ok:int, err:int) -> ints =
  w(w(s, 4096, ok), 4097, err);

// --- RFC 8415 DHCPv6 ---
fn dhcp6_set_hdr(s:ints, mtype:int) -> ints =
  put4(s, 0, mtype, 1, 2, 3);

fn dhcp6_put_opt(s:ints, off:int, code:int, olen:int) -> ints =
  put4(s, off, (code >> 8) & 255, code & 255, (olen >> 8) & 255, olen & 255);

fn dhcp6_put_id(s:ints, off:int, code:int, olen:int, dtype:int) -> ints =
  w(w(dhcp6_put_opt(s, off, code, olen), off + 4, (dtype >> 8) & 255), off + 5, dtype & 255);

fn duid_ok(s:ints, off:int, olen:int) -> int =
  let dt = (olen >= 2) ? read_be16(s, off + 4) : 0 in
  (olen < 2) ? 0 :
  (dt == 1) ? ((olen >= 10) ? 1 : 0) :
  (dt == 2) ? ((olen >= 7) ? 1 : 0) :
  (dt == 3) ? ((olen >= 6) ? 1 : 0) :
  (dt == 4) ? ((olen == 18) ? 1 : 0) : 0;

// State: 4100=off, 4101=end, 4102=cnt, 4103=ok, 4104=seen_cid, 4105=seen_sid
fn dhcp6_opt_step(s:ints, i:int, dummy:int) -> ints =
  let ok = r(s, 4103) in
  let off = r(s, 4100) in
  let end = r(s, 4101) in
  let done = (ok == 0 || off == end) ? 1 : 0 in
  let trunc = (done == 0 && off + 4 > end) ? 1 : 0 in
  let code = (done == 0 && trunc == 0) ? read_be16(s, off) : 0 in
  let olen = (done == 0 && trunc == 0) ? read_be16(s, off + 2) : 0 in
  let ncnt = r(s, 4102) + 1 in
  let scid = r(s, 4104) in
  let ssid = r(s, 4105) in
  let dup = (done == 0 && trunc == 0 && ((code == 1 && scid == 1) || (code == 2 && ssid == 1))) ? 1 : 0 in
  let bad_duid = (done == 0 && trunc == 0 && (code == 1 || code == 2) && duid_ok(s, off, olen) == 0) ? 1 : 0 in
  let fail = (done == 0 && (trunc == 1 || ncnt > 32 || off + 4 + olen > end || dup == 1 || bad_duid == 1)) ? 1 : 0 in
  let nok = (fail == 1) ? 0 : ok in
  let noff = (done == 0 && fail == 0) ? (off + 4 + olen) : off in
  let nsc = (done == 0 && fail == 0) ? ncnt : r(s, 4102) in
  let ncid = (done == 0 && fail == 0 && code == 1) ? 1 : scid in
  let nsid = (done == 0 && fail == 0 && code == 2) ? 1 : ssid in
  w(w(w(w(w(s, 4103, nok), 4100, noff), 4102, nsc), 4104, ncid), 4105, nsid);

fn parse_dhcpv6(s:ints, buf_len:int) -> ints =
  let mtype = r(s, 0) in
  let herr = (buf_len < 4) ? 1 : (mtype < 1 || mtype > 11) ? 2 : 0 in
  let s0 = w(w(put4(s, 4100, 4, buf_len, 0, 1), 4104, 0), 4105, 0) in
  let s1 = (herr == 0) ? iterate(dhcp6_opt_step, 33, s0, 0) : s0 in
  let ok = (herr == 0 && r(s1, 4103) == 1 && r(s1, 4100) == buf_len) ? 1 : 0 in
  set_res(s1, ok, (ok == 1) ? 0 : ((herr != 0) ? herr : 3));

fn add_33_d6_opts_step(s:ints, i:int, dummy:int) -> ints =
  dhcp6_put_opt(s, 4 + (i * 4), 23, 0);

// --- RFC 4861 IPv6 NDP ---
fn ndp_set_hdr(s:ints, t:int, code:int) -> ints =
  put4(s, 0, t, code, 0, 0);

fn ndp_set_ra(s:ints, flags:int, lifetime:int) -> ints =
  put4(ndp_set_hdr(s, 134, 0), 4, 64, flags, (lifetime >> 8) & 255, lifetime & 255);

fn ndp_put_opt(s:ints, off:int, t:int, len8:int) -> ints =
  w(w(s, off, t), off + 1, len8);

// State: 4100=off, 4101=end, 4102=cnt, 4103=ok
fn ndp_opt_step(s:ints, i:int, dummy:int) -> ints =
  let ok = r(s, 4103) in
  let off = r(s, 4100) in
  let end = r(s, 4101) in
  let done = (ok == 0 || off == end) ? 1 : 0 in
  let trunc = (done == 0 && off + 2 > end) ? 1 : 0 in
  let len8 = (done == 0 && trunc == 0) ? (r(s, off + 1) & 255) : 0 in
  let olen = len8 * 8 in
  let ncnt = r(s, 4102) + 1 in
  let fail = (done == 0 && (trunc == 1 || len8 == 0 || ncnt > 32 || off + olen > end)) ? 1 : 0 in
  let nok = (fail == 1) ? 0 : ok in
  let noff = (done == 0 && fail == 0) ? (off + olen) : off in
  let nsc = (done == 0 && fail == 0) ? ncnt : r(s, 4102) in
  w(w(w(s, 4103, nok), 4100, noff), 4102, nsc);

fn ndp_hdr_len(t:int) -> int =
  (t == 133) ? 8 :
  (t == 134) ? 16 :
  (t == 135) ? 24 :
  (t == 136) ? 24 :
  (t == 137) ? 40 : 0;

fn parse_ndp(s:ints, buf_len:int, strict_ra:int) -> ints =
  let t = r(s, 0) in
  let code = r(s, 1) in
  let hlen = ndp_hdr_len(t) in
  let ra_life = read_be16(s, 6) in
  let ra_flags = r(s, 5) in
  let na_flags = r(s, 4) in
  let herr =
    (buf_len < 8) ? 11 :
    (t < 133 || t > 137) ? 12 :
    (code != 0) ? 13 :
    (buf_len < hlen) ? 14 :
    (t == 134 && strict_ra == 1 && ra_life > 9000) ? 15 :
    (t == 134 && (ra_flags & 7) != 0) ? 16 :
    (t == 136 && (na_flags & 31) != 0) ? 17 : 0 in
  let s0 = put4(s, 4100, hlen, buf_len, 0, 1) in
  let s1 = (herr == 0) ? iterate(ndp_opt_step, 33, s0, 0) : s0 in
  let ok = (herr == 0 && r(s1, 4103) == 1 && r(s1, 4100) == buf_len) ? 1 : 0 in
  set_res(s1, ok, (ok == 1) ? 0 : ((herr != 0) ? herr : 18));

// Record gate test result (1..42): 7936=overall, 7937=passed, 7938=total, 7939=first_fail
// 7940=g1, 7941=g2, 7942=g3, 7943=magic, 7944..7985=per-test ok
fn __l_rec_write(s:ints, idx:int, ok:int, passed:int, total:int, prev_fail:int, g1:int, g2:int, g3:int) -> ints =
  w(w(w(w(w(w(w(s, 7944 + (idx - 1), ok), 7937, passed + ok), 7938, total + 1),
    7939, (ok == 0 && prev_fail == 0) ? idx : prev_fail),
    7940, (idx <= 14 && ok == 0) ? 0 : g1),
    7941, (idx >= 15 && idx <= 28 && ok == 0) ? 0 : g2),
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

// Group 1: DHCPv6 header, options, duplicates (tests 1..14)
fn run_g1_a(s:ints) -> ints =
  let s1 = rec_res(parse_dhcpv6(dhcp6_put_id(dhcp6_set_hdr(clr_pkt(s), 1), 4, 1, 14, 1), 22), 1, 1) in
  let s2 = rec_res(parse_dhcpv6(dhcp6_put_id(dhcp6_put_id(dhcp6_set_hdr(clr_pkt(s1), 2), 4, 1, 10, 3), 18, 2, 18, 4), 40), 2, 1) in
  let s3 = rec_res(parse_dhcpv6(dhcp6_put_id(dhcp6_set_hdr(clr_pkt(s2), 3), 4, 1, 8, 2), 16), 3, 1) in
  let s4 = rec_res(parse_dhcpv6(dhcp6_set_hdr(clr_pkt(s3), 4), 4), 4, 1) in
  let s5 = rec_res(parse_dhcpv6(dhcp6_put_id(dhcp6_put_id(dhcp6_set_hdr(clr_pkt(s4), 7), 4, 1, 18, 4), 26, 2, 10, 3), 40), 5, 1) in
  let s6 = rec_res(parse_dhcpv6(dhcp6_set_hdr(clr_pkt(s5), 11), 4), 6, 1) in
  rec_res(parse_dhcpv6(dhcp6_set_hdr(clr_pkt(s6), 1), 3), 7, 0);

fn run_g1_b(s:ints) -> ints =
  let s1 = rec_res(parse_dhcpv6(dhcp6_set_hdr(clr_pkt(s), 0), 4), 8, 0) in
  let s2 = rec_res(parse_dhcpv6(dhcp6_set_hdr(clr_pkt(s1), 12), 4), 9, 0) in
  let s3 = rec_res(parse_dhcpv6(dhcp6_set_hdr(clr_pkt(s2), 14), 4), 10, 0) in
  let s4 = rec_res(parse_dhcpv6(dhcp6_set_hdr(clr_pkt(s3), 1), 7), 11, 0) in
  let s5 = rec_res(parse_dhcpv6(dhcp6_put_opt(dhcp6_set_hdr(clr_pkt(s4), 1), 4, 23, 5), 12), 12, 0) in
  let s6 = rec_res(parse_dhcpv6(dhcp6_put_id(dhcp6_put_id(dhcp6_set_hdr(clr_pkt(s5), 1), 4, 1, 10, 3), 18, 1, 10, 3), 32), 13, 0) in
  rec_res(parse_dhcpv6(dhcp6_put_id(dhcp6_put_id(dhcp6_set_hdr(clr_pkt(s6), 2), 4, 2, 10, 3), 18, 2, 10, 3), 32), 14, 0);

// Group 2: DHCPv6 DUID validation, cap & NDP valid types (tests 15..28)
fn run_g2_a(s:ints) -> ints =
  let s1 = rec_res(parse_dhcpv6(dhcp6_put_opt(dhcp6_set_hdr(clr_pkt(s), 1), 4, 1, 1), 9), 15, 0) in
  let s2 = rec_res(parse_dhcpv6(dhcp6_put_id(dhcp6_set_hdr(clr_pkt(s1), 1), 4, 1, 10, 0), 18), 16, 0) in
  let s3 = rec_res(parse_dhcpv6(dhcp6_put_id(dhcp6_set_hdr(clr_pkt(s2), 1), 4, 1, 10, 5), 18), 17, 0) in
  let s4 = rec_res(parse_dhcpv6(dhcp6_put_id(dhcp6_set_hdr(clr_pkt(s3), 1), 4, 1, 9, 1), 17), 18, 0) in
  let s5 = rec_res(parse_dhcpv6(dhcp6_put_id(dhcp6_set_hdr(clr_pkt(s4), 1), 4, 1, 6, 2), 14), 19, 0) in
  let s6 = rec_res(parse_dhcpv6(dhcp6_put_id(dhcp6_set_hdr(clr_pkt(s5), 1), 4, 1, 5, 3), 13), 20, 0) in
  rec_res(parse_dhcpv6(dhcp6_put_id(dhcp6_set_hdr(clr_pkt(s6), 1), 4, 1, 17, 4), 25), 21, 0);

fn run_g2_b(s:ints) -> ints =
  let t22 = iterate(add_33_d6_opts_step, 33, dhcp6_set_hdr(clr_pkt(s), 1), 0) in
  let s1 = rec_res(parse_dhcpv6(t22, 136), 22, 0) in
  let s2 = rec_res(parse_ndp(ndp_put_opt(ndp_set_hdr(clr_pkt(s1), 133, 0), 8, 1, 1), 16, 1), 23, 1) in
  let s3 = rec_res(parse_ndp(ndp_put_opt(ndp_set_ra(clr_pkt(s2), 0, 1800), 16, 1, 1), 24, 1), 24, 1) in
  let s4 = rec_res(parse_ndp(ndp_set_ra(clr_pkt(s3), 0, 9000), 16, 1), 25, 1) in
  let s5 = rec_res(parse_ndp(ndp_set_ra(clr_pkt(s4), 0, 9001), 16, 0), 26, 1) in
  let s6 = rec_res(parse_ndp(ndp_put_opt(ndp_set_hdr(clr_pkt(s5), 135, 0), 24, 1, 1), 32, 1), 27, 1) in
  rec_res(parse_ndp(w(ndp_set_hdr(clr_pkt(s6), 136, 0), 4, 224), 24, 1), 28, 1);

// Group 3: NDP Redirect, RA Guard & option bounds (tests 29..42)
fn run_g3_a(s:ints) -> ints =
  let s1 = rec_res(parse_ndp(ndp_set_hdr(clr_pkt(s), 137, 0), 40, 1), 29, 1) in
  let s2 = rec_res(parse_ndp(ndp_set_hdr(clr_pkt(s1), 133, 0), 7, 1), 30, 0) in
  let s3 = rec_res(parse_ndp(ndp_set_hdr(clr_pkt(s2), 132, 0), 16, 1), 31, 0) in
  let s4 = rec_res(parse_ndp(ndp_set_hdr(clr_pkt(s3), 138, 0), 16, 1), 32, 0) in
  let s5 = rec_res(parse_ndp(ndp_set_hdr(clr_pkt(s4), 133, 1), 8, 1), 33, 0) in
  let s6 = rec_res(parse_ndp(ndp_set_ra(clr_pkt(s5), 0, 1800), 15, 1), 34, 0) in
  rec_res(parse_ndp(ndp_set_ra(clr_pkt(s6), 0, 9001), 16, 1), 35, 0);

fn run_g3_b(s:ints) -> ints =
  let s1 = rec_res(parse_ndp(ndp_set_ra(clr_pkt(s), 1, 1800), 16, 1), 36, 0) in
  let s2 = rec_res(parse_ndp(ndp_set_hdr(clr_pkt(s1), 135, 0), 23, 1), 37, 0) in
  let s3 = rec_res(parse_ndp(w(ndp_set_hdr(clr_pkt(s2), 136, 0), 4, 1), 24, 1), 38, 0) in
  let s4 = rec_res(parse_ndp(ndp_set_hdr(clr_pkt(s3), 137, 0), 39, 1), 39, 0) in
  let s5 = rec_res(parse_ndp(ndp_put_opt(ndp_set_hdr(clr_pkt(s4), 133, 0), 8, 1, 0), 16, 1), 40, 0) in
  let s6 = rec_res(parse_ndp(ndp_put_opt(ndp_set_hdr(clr_pkt(s5), 133, 0), 8, 1, 2), 16, 1), 41, 0) in
  rec_res(parse_ndp(ndp_set_hdr(clr_pkt(s6), 133, 0), 9, 1), 42, 0);

fn finalize(s:ints) -> ints =
  let overall = (r(s, 7937) == 42 && r(s, 7938) == 42) ? 1 : 0 in
  w(w(s, 7936, overall), 7943, 1145460278); // 0x44463636 -> "DF66"

fn main(s:ints) -> ints =
  let s0 = w(put4(s, 7936, 0, 0, 0, 0), 7940, 1) in
  let s1 = w(w(s0, 7941, 1), 7942, 1) in
  finalize(run_g3_b(run_g3_a(run_g2_b(run_g2_a(run_g1_b(run_g1_a(s1)))))));
