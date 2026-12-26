// Standalone Pure-GS Zero-Libc RFC 4861 / RFC 6105 IPv6 NDP & RA Guard
// Subsystem: selfhost-pure-gs/integrations/ipv6-ndp-ra-pure-gs/ipv6_ndp_ra_pure_gs_gate.{gs,elf}
// Compiler: gs_driver_p3.elf --det-compile <src> <out> --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
//
// Zero libc, deterministic, fail-closed. Zero edits to std/.
// Does not duplicate dhcpv4-v6-guard-pure-gs/.
// Strict single-use linear s:ints passing and pure iterate(...) loops (zero recursion)
// per docs/PURE_GS_LINEAR_INTS_GUIDE.md. Zero bit-31 signed i32 shifts.

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn put4(s:ints, o:int, a:int, b:int, c:int, d:int) -> ints =
  w(w(w(w(s, o, a), o + 1, b), o + 2, c), o + 3, d);

fn read_be16(s:ints, o:int) -> int =
  ((r(s, o) & 255) << 8) | (r(s, o + 1) & 255);

// Signed-safe BE32 (returns -1 if bit 31 set, else non-negative int)
fn read_be32_pos(s:ints, o:int) -> int =
  let b0 = r(s, o) & 255 in
  (b0 >= 128) ? (0 - 1) :
  ((b0 << 24) | ((r(s, o + 1) & 255) << 16) | ((r(s, o + 2) & 255) << 8) | (r(s, o + 3) & 255));

fn write_be32_pos(s:ints, o:int, v:int) -> ints =
  put4(s, o, (v >> 24) & 127, (v >> 16) & 255, (v >> 8) & 255, v & 255);

fn clr_step(s:ints, i:int, dummy:int) -> ints = w(s, i, 0);
fn clr_pkt(s:ints) -> ints = iterate(clr_step, 320, s, 0);

// Result slot: 4096=ok, 4097=err
fn set_res(s:ints, ok:int, err:int) -> ints =
  w(w(s, 4096, ok), 4097, err);

fn ndp_set_hdr(s:ints, t:int, code:int) -> ints =
  put4(s, 0, t, code, 0, 0);

fn ndp_set_ra(s:ints, hop:int, flags:int, lifetime:int) -> ints =
  put4(ndp_set_hdr(s, 134, 0), 4, hop, flags, (lifetime >> 8) & 255, lifetime & 255);

fn ndp_put_opt(s:ints, off:int, ot:int, len8:int) -> ints =
  w(w(s, off, ot), off + 1, len8);

// Prefix Info option (type=3, len8=4 = 32B)
fn ndp_put_prefix(s:ints, off:int, len8:int, plen:int, pflags:int, vlife:int, plife:int) -> ints =
  write_be32_pos(write_be32_pos(put4(s, off, 3, len8, plen, pflags), off + 4, vlife), off + 8, plife);

// MTU option (type=5, len8=1 = 8B)
fn ndp_put_mtu(s:ints, off:int, len8:int, mtu:int) -> ints =
  write_be32_pos(put4(s, off, 5, len8, 0, 0), off + 4, mtu);

fn ndp_hdr_len(t:int) -> int =
  (t == 133) ? 8 :
  (t == 134) ? 16 :
  (t == 135) ? 24 :
  (t == 136) ? 24 :
  (t == 137) ? 40 : 0;

// Validate individual NDP option semantics; returns 0=ok or err code
fn ndp_opt_check(s:ints, off:int, ot:int, len8:int) -> int =
  (ot == 1 || ot == 2) ? ((len8 == 1) ? 0 : 21) :
  (ot == 3) ? (
    (len8 != 4) ? 22 :
    (r(s, off + 2) > 128) ? 23 :
    ((r(s, off + 3) & 63) != 0) ? 24 :
    (let vl = read_be32_pos(s, off + 4) in
     let pl = read_be32_pos(s, off + 8) in
     (vl < 0 || pl < 0 || pl > vl) ? 25 : 0)
  ) :
  (ot == 4) ? (
    ((r(s, off + 2) | r(s, off + 3) | r(s, off + 4) | r(s, off + 5) | r(s, off + 6) | r(s, off + 7)) == 0) ? 0 : 26
  ) :
  (ot == 5) ? (
    (len8 != 1) ? 27 :
    (read_be32_pos(s, off + 4) < 1280) ? 28 : 0
  ) :
  (ot == 25) ? (
    (len8 < 3 || (len8 & 1) == 0) ? 29 : 0
  ) : 0;

// State: 4100=off, 4101=end, 4102=cnt, 4103=ok, 4104=err
fn ndp_opt_step(s:ints, i:int, dummy:int) -> ints =
  let ok = r(s, 4103) in
  let off = r(s, 4100) in
  let end = r(s, 4101) in
  let done = (ok == 0 || off == end) ? 1 : 0 in
  let trunc = (done == 0 && off + 2 > end) ? 1 : 0 in
  let ot = (done == 0 && trunc == 0) ? (r(s, off) & 255) : 0 in
  let len8 = (done == 0 && trunc == 0) ? (r(s, off + 1) & 255) : 0 in
  let olen = len8 * 8 in
  let ncnt = r(s, 4102) + 1 in
  let oerr = (done == 0 && trunc == 0 && len8 >= 1 && off + olen <= end && ncnt <= 32) ? ndp_opt_check(s, off, ot, len8) : 0 in
  let err =
    (done == 1) ? r(s, 4104) :
    (trunc == 1) ? 31 :
    (len8 == 0) ? 32 :
    (ncnt > 32) ? 33 :
    (off + olen > end) ? 34 :
    oerr in
  let fail = (done == 0 && err != 0) ? 1 : 0 in
  let nok = (fail == 1) ? 0 : ok in
  let noff = (done == 0 && fail == 0) ? (off + olen) : off in
  let nsc = (done == 0 && fail == 0) ? ncnt : r(s, 4102) in
  w(w(w(w(s, 4103, nok), 4100, noff), 4102, nsc), 4104, err);

// strict_ra: 1 enables RFC 6105 RA Guard (auth_router=1 required, lifetime <= 9000)
fn parse_ndp_ra(s:ints, buf_len:int, strict_ra:int, auth_router:int) -> ints =
  let t = r(s, 0) in
  let code = r(s, 1) in
  let hlen = ndp_hdr_len(t) in
  let ra_flags = r(s, 5) in
  let ra_life = read_be16(s, 6) in
  let na_flags = r(s, 4) in
  let herr =
    (buf_len < 8) ? 1 :
    (t < 133 || t > 137) ? 2 :
    (code != 0) ? 3 :
    (buf_len < hlen) ? 4 :
    (t == 134 && (ra_flags & 7) != 0) ? 5 :
    (t == 134 && strict_ra == 1 && auth_router != 1) ? 6 :
    (t == 134 && strict_ra == 1 && ra_life > 9000) ? 7 :
    (t == 136 && (na_flags & 31) != 0) ? 8 : 0 in
  let s0 = w(put4(s, 4100, hlen, buf_len, 0, 1), 4104, herr) in
  let s1 = (herr == 0) ? iterate(ndp_opt_step, 33, s0, 0) : s0 in
  let ok = (herr == 0 && r(s1, 4103) == 1 && r(s1, 4100) == buf_len) ? 1 : 0 in
  set_res(s1, ok, (ok == 1) ? 0 : ((herr != 0) ? herr : r(s1, 4104)));

fn add_33_ndp_opts_step(s:ints, i:int, dummy:int) -> ints =
  ndp_put_opt(s, 8 + (i * 8), 1, 1);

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

// Group 1: NDP base headers, types & RFC 6105 RA Guard (tests 1..14)
fn run_g1_a(s:ints) -> ints =
  let s1 = rec_res(parse_ndp_ra(ndp_put_opt(ndp_set_hdr(clr_pkt(s), 133, 0), 8, 1, 1), 16, 1, 1), 1, 1) in
  let s2 = rec_res(parse_ndp_ra(ndp_put_opt(ndp_set_ra(clr_pkt(s1), 64, 192, 1800), 16, 1, 1), 24, 1, 1), 2, 1) in
  let s3 = rec_res(parse_ndp_ra(ndp_set_ra(clr_pkt(s2), 64, 0, 9000), 16, 1, 1), 3, 1) in
  let s4 = rec_res(parse_ndp_ra(ndp_set_ra(clr_pkt(s3), 64, 0, 9001), 16, 0, 0), 4, 1) in
  let s5 = rec_res(parse_ndp_ra(ndp_put_opt(ndp_set_hdr(clr_pkt(s4), 135, 0), 24, 1, 1), 32, 1, 1), 5, 1) in
  let s6 = rec_res(parse_ndp_ra(ndp_put_opt(w(ndp_set_hdr(clr_pkt(s5), 136, 0), 4, 224), 24, 2, 1), 32, 1, 1), 6, 1) in
  rec_res(parse_ndp_ra(ndp_put_opt(ndp_set_hdr(clr_pkt(s6), 137, 0), 40, 2, 1), 48, 1, 1), 7, 1);

fn run_g1_b(s:ints) -> ints =
  let s1 = rec_res(parse_ndp_ra(ndp_set_hdr(clr_pkt(s), 133, 0), 7, 1, 1), 8, 0) in
  let s2 = rec_res(parse_ndp_ra(ndp_set_hdr(clr_pkt(s1), 132, 0), 16, 1, 1), 9, 0) in
  let s3 = rec_res(parse_ndp_ra(ndp_set_hdr(clr_pkt(s2), 138, 0), 16, 1, 1), 10, 0) in
  let s4 = rec_res(parse_ndp_ra(ndp_set_hdr(clr_pkt(s3), 133, 1), 8, 1, 1), 11, 0) in
  let s5 = rec_res(parse_ndp_ra(ndp_set_ra(clr_pkt(s4), 64, 0, 1800), 15, 1, 1), 12, 0) in
  let s6 = rec_res(parse_ndp_ra(ndp_set_ra(clr_pkt(s5), 64, 1, 1800), 16, 1, 1), 13, 0) in
  rec_res(parse_ndp_ra(ndp_set_ra(clr_pkt(s6), 64, 0, 1800), 16, 1, 0), 14, 0);

// Group 2: RA Guard, NA/Redirect bounds & SLLA/TLLA/PrefixInfo (tests 15..28)
fn run_g2_a(s:ints) -> ints =
  let s1 = rec_res(parse_ndp_ra(ndp_set_ra(clr_pkt(s), 64, 0, 9001), 16, 1, 1), 15, 0) in
  let s2 = rec_res(parse_ndp_ra(ndp_set_hdr(clr_pkt(s1), 135, 0), 23, 1, 1), 16, 0) in
  let s3 = rec_res(parse_ndp_ra(w(ndp_set_hdr(clr_pkt(s2), 136, 0), 4, 1), 24, 1, 1), 17, 0) in
  let s4 = rec_res(parse_ndp_ra(ndp_set_hdr(clr_pkt(s3), 137, 0), 39, 1, 1), 18, 0) in
  let s5 = rec_res(parse_ndp_ra(ndp_put_opt(ndp_set_hdr(clr_pkt(s4), 133, 0), 8, 1, 2), 24, 1, 1), 19, 0) in
  let s6 = rec_res(parse_ndp_ra(ndp_put_opt(ndp_set_hdr(clr_pkt(s5), 136, 0), 24, 2, 2), 40, 1, 1), 20, 0) in
  rec_res(parse_ndp_ra(ndp_put_prefix(ndp_set_ra(clr_pkt(s6), 64, 0, 1800), 16, 4, 64, 192, 86400, 14400), 48, 1, 1), 21, 1);

fn run_g2_b(s:ints) -> ints =
  let s1 = rec_res(parse_ndp_ra(ndp_put_prefix(ndp_set_ra(clr_pkt(s), 64, 0, 1800), 16, 3, 64, 192, 86400, 14400), 40, 1, 1), 22, 0) in
  let s2 = rec_res(parse_ndp_ra(ndp_put_prefix(ndp_set_ra(clr_pkt(s1), 64, 0, 1800), 16, 4, 129, 192, 86400, 14400), 48, 1, 1), 23, 0) in
  let s3 = rec_res(parse_ndp_ra(ndp_put_prefix(ndp_set_ra(clr_pkt(s2), 64, 0, 1800), 16, 4, 64, 1, 86400, 14400), 48, 1, 1), 24, 0) in
  let s4 = rec_res(parse_ndp_ra(ndp_put_prefix(ndp_set_ra(clr_pkt(s3), 64, 0, 1800), 16, 4, 64, 192, 100, 101), 48, 1, 1), 25, 0) in
  let s5 = rec_res(parse_ndp_ra(ndp_put_prefix(ndp_set_ra(clr_pkt(s4), 64, 0, 1800), 16, 4, 64, 192, 100, 100), 48, 1, 1), 26, 1) in
  let s6 = rec_res(parse_ndp_ra(ndp_put_opt(ndp_set_hdr(clr_pkt(s5), 137, 0), 40, 4, 2), 56, 1, 1), 27, 1) in
  rec_res(parse_ndp_ra(w(ndp_put_opt(ndp_set_hdr(clr_pkt(s6), 137, 0), 40, 4, 2), 42, 1), 56, 1, 1), 28, 0);

// Group 3: MTU, RDNSS, multi-option RA & anti-DoS/anti-loop (tests 29..42)
fn run_g3_a(s:ints) -> ints =
  let s1 = rec_res(parse_ndp_ra(ndp_put_mtu(ndp_set_ra(clr_pkt(s), 64, 0, 1800), 16, 1, 1500), 24, 1, 1), 29, 1) in
  let s2 = rec_res(parse_ndp_ra(ndp_put_mtu(ndp_set_ra(clr_pkt(s1), 64, 0, 1800), 16, 1, 1280), 24, 1, 1), 30, 1) in
  let s3 = rec_res(parse_ndp_ra(ndp_put_mtu(ndp_set_ra(clr_pkt(s2), 64, 0, 1800), 16, 1, 1279), 24, 1, 1), 31, 0) in
  let s4 = rec_res(parse_ndp_ra(ndp_put_mtu(ndp_set_ra(clr_pkt(s3), 64, 0, 1800), 16, 2, 1500), 32, 1, 1), 32, 0) in
  let s5 = rec_res(parse_ndp_ra(ndp_put_opt(ndp_set_ra(clr_pkt(s4), 64, 0, 1800), 16, 25, 3), 40, 1, 1), 33, 1) in
  let s6 = rec_res(parse_ndp_ra(ndp_put_opt(ndp_set_ra(clr_pkt(s5), 64, 0, 1800), 16, 25, 5), 56, 1, 1), 34, 1) in
  rec_res(parse_ndp_ra(ndp_put_opt(ndp_set_ra(clr_pkt(s6), 64, 0, 1800), 16, 25, 2), 32, 1, 1), 35, 0);

fn run_g3_b(s:ints) -> ints =
  let s1 = rec_res(parse_ndp_ra(ndp_put_opt(ndp_set_ra(clr_pkt(s), 64, 0, 1800), 16, 25, 4), 48, 1, 1), 36, 0) in
  let s2 = rec_res(parse_ndp_ra(ndp_put_opt(ndp_put_mtu(ndp_put_prefix(ndp_set_ra(clr_pkt(s1), 64, 0, 1800), 16, 4, 64, 192, 3600, 1800), 48, 1, 1500), 56, 25, 3), 80, 1, 1), 37, 1) in
  let s3 = rec_res(parse_ndp_ra(ndp_put_opt(ndp_set_hdr(clr_pkt(s2), 133, 0), 8, 1, 0), 16, 1, 1), 38, 0) in
  let s4 = rec_res(parse_ndp_ra(ndp_put_opt(ndp_set_hdr(clr_pkt(s3), 133, 0), 8, 1, 2), 16, 1, 1), 39, 0) in
  let s5 = rec_res(parse_ndp_ra(ndp_set_hdr(clr_pkt(s4), 133, 0), 9, 1, 1), 40, 0) in
  let s6 = rec_res(parse_ndp_ra(ndp_set_hdr(clr_pkt(s5), 133, 0), 10, 1, 1), 41, 0) in
  let t42 = iterate(add_33_ndp_opts_step, 33, ndp_set_hdr(clr_pkt(s6), 133, 0), 0) in
  rec_res(parse_ndp_ra(t42, 272, 1, 1), 42, 0);

fn finalize(s:ints) -> ints =
  let overall = (r(s, 7937) == 42 && r(s, 7938) == 42) ? 1 : 0 in
  w(w(s, 7936, overall), 7943, 1313099858); // 0x4E445052 ("NDPR")

fn main(s:ints) -> ints =
  let s0 = w(put4(s, 7936, 0, 0, 0, 0), 7940, 1) in
  let s1 = w(w(s0, 7941, 1), 7942, 1) in
  finalize(run_g3_b(run_g3_a(run_g2_b(run_g2_a(run_g1_b(run_g1_a(s1)))))));
