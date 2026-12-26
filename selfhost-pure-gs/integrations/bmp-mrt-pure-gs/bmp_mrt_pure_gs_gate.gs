// Standalone Pure-GS Zero-Libc RFC 7854 BMP v3 & RFC 6396 MRT Guard
// Subsystem: selfhost-pure-gs/integrations/bmp-mrt-pure-gs/bmp_mrt_pure_gs_gate.{gs,elf}
// Compiler: gs_driver_p3.elf --det-compile <src> <out> --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
//
// Zero libc, deterministic, fail-closed. Zero edits to std/.
// Does not duplicate bgp4-guard-pure-gs/ or mpls-flowspec-pure-gs/.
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

fn is_usec_ok(s:ints, o:int) -> int =
  let u = read_be32_pos(s, o) in
  (u >= 0 && u < 1000000) ? 1 : 0;

fn v4_prefix_zero(s:ints, o:int) -> int =
  ((r(s, o) | r(s, o + 1) | r(s, o + 2) | r(s, o + 3) |
    r(s, o + 4) | r(s, o + 5) | r(s, o + 6) | r(s, o + 7) |
    r(s, o + 8) | r(s, o + 9) | r(s, o + 10) | r(s, o + 11)) == 0) ? 1 : 0;

fn clr_step(s:ints, i:int, dummy:int) -> ints = w(s, i, 0);
fn clr_pkt(s:ints) -> ints = iterate(clr_step, 160, s, 0);

// BMP v3 common header: version=3, msg_len (4B), msg_type (1B) at 0..5
fn bmp_set_hdr(s:ints, mlen:int, mtype:int) -> ints =
  w(w(put4(s, 0, 3, 0, 0, (mlen >> 8) & 255), 4, mlen & 255), 5, mtype);

// BMP v3 42-byte per-peer header at 6..47
fn bmp_set_peer(s:ints, ptype:int, pflags:int, ts_usec:int) -> ints =
  put4(w(w(s, 6, ptype), 7, pflags), 44,
    (ts_usec >> 24) & 127, (ts_usec >> 16) & 255, (ts_usec >> 8) & 255, ts_usec & 255);

fn put_tlv(s:ints, o:int, t:int, l:int) -> ints =
  put4(s, o, (t >> 8) & 255, t & 255, (l >> 8) & 255, l & 255);

// Result slot: 4096=ok, 4097=err
fn set_res(s:ints, ok:int, err:int) -> ints =
  w(w(s, 4096, ok), 4097, err);

// TLV scan state: 4100=off, 4101=end, 4102=cnt, 4103=ok, 4104=is_term
fn bmp_tlv_step(s:ints, i:int, dummy:int) -> ints =
  let ok = r(s, 4103) in
  let off = r(s, 4100) in
  let end = r(s, 4101) in
  let done = (ok == 0 || off == end) ? 1 : 0 in
  let trunc = (done == 0 && off + 4 > end) ? 1 : 0 in
  let t = (done == 0 && trunc == 0) ? read_be16(s, off) : 0 in
  let l = (done == 0 && trunc == 0) ? read_be16(s, off + 2) : 0 in
  let ncnt = r(s, 4102) + 1 in
  let bad_cnt = (done == 0 && trunc == 0 && ncnt > 16) ? 1 : 0 in
  let bad_len = (done == 0 && trunc == 0 && off + 4 + l > end) ? 1 : 0 in
  let bad_term = (done == 0 && trunc == 0 && r(s, 4104) == 1 && t == 1 && l != 2) ? 1 : 0 in
  let fail = (trunc == 1 || bad_cnt == 1 || bad_len == 1 || bad_term == 1) ? 1 : 0 in
  let nok = (fail == 1) ? 0 : ok in
  let noff = (done == 0 && fail == 0) ? (off + 4 + l) : off in
  let scnt = (done == 0 && fail == 0) ? ncnt : r(s, 4102) in
  w(w(w(s, 4103, nok), 4100, noff), 4102, scnt);

fn bmp_check_tlvs(s:ints, start:int, end:int, is_term:int) -> ints =
  let s0 = w(put4(s, 4100, start, end, 0, 1), 4104, is_term) in
  let s1 = iterate(bmp_tlv_step, 17, s0, 0) in
  let ok = (r(s1, 4103) == 1 && r(s1, 4100) == end) ? 1 : 0 in
  set_res(s1, ok, (ok == 1) ? 0 : 20);

fn bmp_peer_err(s:ints) -> int =
  let pt = r(s, 6) in
  let pf = r(s, 7) in
  (pt < 0 || pt > 3) ? 11 :
  ((pf & 31) != 0) ? 12 :
  ((pf & 128) == 0 && v4_prefix_zero(s, 16) == 0) ? 13 :
  (is_usec_ok(s, 44) == 0) ? 14 : 0;

fn bmp_hdr_err(s:ints, buf_len:int) -> int =
  (buf_len < 6) ? 1 :
  (r(s, 0) != 3) ? 2 :
  (read_be32_pos(s, 1) != buf_len) ? 3 :
  (r(s, 5) > 6) ? 4 : 0;

// Parse BMP v3 packet; writes 4096=ok (1/0), 4097=err
fn parse_bmp_v3(s:ints, buf_len:int) -> ints =
  let herr = bmp_hdr_err(s, buf_len) in
  let mt = r(s, 5) in
  let perr = bmp_peer_err(s) in
  let need_peer = (mt <= 3 || mt == 6) ? 1 : 0 in
  let peer_trunc = (need_peer == 1 && buf_len < 48) ? 1 : 0 in
  let base_err =
    (herr != 0) ? herr :
    (peer_trunc == 1) ? 10 :
    (need_peer == 1 && perr != 0) ? perr :
    (mt == 0 && buf_len < 49) ? 15 :
    (mt == 1 && buf_len < 52) ? 16 :
    (mt == 2 && buf_len < 49) ? 17 :
    (mt == 2 && (r(s, 48) < 1 || r(s, 48) > 5)) ? 18 :
    (mt == 3 && buf_len < 68) ? 19 : 0 in
  let need_tlv = (base_err == 0 && mt >= 4) ? 1 : 0 in
  let tlv_start = (mt == 6) ? 48 : 6 in
  let tlv_term = (mt == 5) ? 1 : 0 in
  (need_tlv == 1) ? bmp_check_tlvs(s, tlv_start, buf_len, tlv_term) :
  set_res(s, (base_err == 0) ? 1 : 0, base_err);

// RFC 6396 MRT 12-byte common header: ts(4), type(2), subtype(2), length(4)
fn parse_mrt(s:ints, buf_len:int) -> ints =
  let mlen = read_be32_pos(s, 8) in
  let mt = read_be16(s, 4) in
  let ms = read_be16(s, 6) in
  let err =
    (buf_len < 12) ? 31 :
    (mlen < 0 || mlen > 4096) ? 32 :
    (12 + mlen != buf_len) ? 33 :
    (mt == 11) ? ((ms <= 1) ? 0 : 35) :
    (mt == 13) ? ((ms >= 1 && ms <= 5) ? 0 : 36) :
    (mt == 16) ? ((ms <= 7) ? 0 : 37) :
    (mt == 17) ? ((ms > 7) ? 37 : (mlen < 4) ? 38 : (is_usec_ok(s, 12) == 1) ? 0 : 39) :
    34 in
  set_res(s, (err == 0) ? 1 : 0, err);

fn mrt_set_hdr(s:ints, mt:int, ms:int, mlen:int) -> ints =
  put4(put4(s, 4, (mt >> 8) & 255, mt & 255, (ms >> 8) & 255, ms & 255),
    8, 0, 0, (mlen >> 8) & 255, mlen & 255);

fn add_17_tlvs_step(s:ints, i:int, dummy:int) -> ints =
  put_tlv(s, 6 + (i * 4), 1, 0);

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

// Group 1: BMP v3 common header & per-peer header (tests 1..14)
fn run_g1_a(s:ints) -> ints =
  let s1 = rec_res(parse_bmp_v3(bmp_set_peer(bmp_set_hdr(clr_pkt(s), 49, 0), 0, 0, 0), 49), 1, 1) in
  let s2 = rec_res(parse_bmp_v3(w(bmp_set_peer(bmp_set_hdr(clr_pkt(s1), 49, 0), 0, 128, 123), 16, 32), 49), 2, 1) in
  let s3 = rec_res(parse_bmp_v3(bmp_set_peer(bmp_set_hdr(clr_pkt(s2), 49, 0), 1, 192, 500), 49), 3, 1) in
  let s4 = rec_res(parse_bmp_v3(bmp_set_peer(bmp_set_hdr(clr_pkt(s3), 49, 0), 2, 32, 999), 49), 4, 1) in
  let s5 = rec_res(parse_bmp_v3(bmp_set_peer(bmp_set_hdr(clr_pkt(s4), 49, 0), 3, 0, 0), 49), 5, 1) in
  let s6 = rec_res(parse_bmp_v3(w(bmp_set_hdr(clr_pkt(s5), 49, 0), 0, 2), 49), 6, 0) in
  rec_res(parse_bmp_v3(w(bmp_set_hdr(clr_pkt(s6), 49, 0), 0, 4), 49), 7, 0);

fn run_g1_b(s:ints) -> ints =
  let s1 = rec_res(parse_bmp_v3(bmp_set_hdr(clr_pkt(s), 5, 4), 5), 8, 0) in
  let s2 = rec_res(parse_bmp_v3(bmp_set_hdr(clr_pkt(s1), 49, 0), 48), 9, 0) in
  let s3 = rec_res(parse_bmp_v3(bmp_set_hdr(clr_pkt(s2), 49, 0), 50), 10, 0) in
  let s4 = rec_res(parse_bmp_v3(bmp_set_hdr(clr_pkt(s3), 49, 7), 49), 11, 0) in
  let s5 = rec_res(parse_bmp_v3(bmp_set_peer(bmp_set_hdr(clr_pkt(s4), 49, 0), 4, 0, 0), 49), 12, 0) in
  let s6 = rec_res(parse_bmp_v3(bmp_set_peer(bmp_set_hdr(clr_pkt(s5), 49, 0), 0, 1, 0), 49), 13, 0) in
  rec_res(parse_bmp_v3(w(bmp_set_peer(bmp_set_hdr(clr_pkt(s6), 49, 0), 0, 0, 0), 16, 1), 49), 14, 0);

// Group 2: BMP v3 messages & TLV bounds (tests 15..28)
fn run_g2_a(s:ints) -> ints =
  let s1 = rec_res(parse_bmp_v3(bmp_set_peer(bmp_set_hdr(clr_pkt(s), 49, 0), 0, 0, 1000000), 49), 15, 0) in
  let s2 = rec_res(parse_bmp_v3(bmp_set_peer(bmp_set_hdr(clr_pkt(s1), 47, 0), 0, 0, 0), 47), 16, 0) in
  let s3 = rec_res(parse_bmp_v3(bmp_set_peer(bmp_set_hdr(clr_pkt(s2), 52, 1), 0, 0, 0), 52), 17, 1) in
  let s4 = rec_res(parse_bmp_v3(bmp_set_peer(bmp_set_hdr(clr_pkt(s3), 51, 1), 0, 0, 0), 51), 18, 0) in
  let s5 = rec_res(parse_bmp_v3(w(bmp_set_peer(bmp_set_hdr(clr_pkt(s4), 49, 2), 0, 0, 0), 48, 1), 49), 19, 1) in
  let s6 = rec_res(parse_bmp_v3(w(bmp_set_peer(bmp_set_hdr(clr_pkt(s5), 49, 2), 0, 0, 0), 48, 6), 49), 20, 0) in
  rec_res(parse_bmp_v3(bmp_set_peer(bmp_set_hdr(clr_pkt(s6), 68, 3), 0, 0, 0), 68), 21, 1);

fn run_g2_b(s:ints) -> ints =
  let s1 = rec_res(parse_bmp_v3(bmp_set_peer(bmp_set_hdr(clr_pkt(s), 67, 3), 0, 0, 0), 67), 22, 0) in
  let s2 = rec_res(parse_bmp_v3(put_tlv(put_tlv(bmp_set_hdr(clr_pkt(s1), 20, 4), 6, 1, 3), 13, 2, 3), 20), 23, 1) in
  let s3 = rec_res(parse_bmp_v3(bmp_set_hdr(clr_pkt(s2), 9, 4), 9), 24, 0) in
  let s4 = rec_res(parse_bmp_v3(put_tlv(bmp_set_hdr(clr_pkt(s3), 14, 4), 6, 1, 5), 14), 25, 0) in
  let t26 = iterate(add_17_tlvs_step, 17, bmp_set_hdr(clr_pkt(s4), 74, 4), 0) in
  let s5 = rec_res(parse_bmp_v3(t26, 74), 26, 0) in
  let s6 = rec_res(parse_bmp_v3(put_tlv(bmp_set_hdr(clr_pkt(s5), 12, 5), 6, 1, 2), 12), 27, 1) in
  rec_res(parse_bmp_v3(put_tlv(bmp_set_hdr(clr_pkt(s6), 14, 5), 6, 1, 4), 14), 28, 0);

// Group 3: Route Mirroring + RFC 6396 MRT (tests 29..42)
fn run_g3_a(s:ints) -> ints =
  let s1 = rec_res(parse_bmp_v3(put_tlv(put_tlv(bmp_set_peer(bmp_set_hdr(clr_pkt(s), 60, 6), 0, 0, 0), 48, 0, 2), 54, 1, 2), 60), 29, 1) in
  let s2 = rec_res(parse_bmp_v3(bmp_set_peer(bmp_set_hdr(clr_pkt(s1), 47, 6), 0, 0, 0), 47), 30, 0) in
  let s3 = rec_res(parse_mrt(mrt_set_hdr(clr_pkt(s2), 11, 0, 8), 20), 31, 1) in
  let s4 = rec_res(parse_mrt(mrt_set_hdr(clr_pkt(s3), 13, 1, 16), 28), 32, 1) in
  let s5 = rec_res(parse_mrt(mrt_set_hdr(clr_pkt(s4), 16, 4, 24), 36), 33, 1) in
  let s6 = rec_res(parse_mrt(put4(mrt_set_hdr(clr_pkt(s5), 17, 4, 12), 12, 0, 15, 66, 63), 24), 34, 1) in
  rec_res(parse_mrt(mrt_set_hdr(clr_pkt(s6), 16, 4, 0), 11), 35, 0);

fn run_g3_b(s:ints) -> ints =
  let s1 = rec_res(parse_mrt(mrt_set_hdr(clr_pkt(s), 16, 4, 24), 35), 36, 0) in
  let s2 = rec_res(parse_mrt(mrt_set_hdr(clr_pkt(s1), 16, 4, 24), 37), 37, 0) in
  let s3 = rec_res(parse_mrt(mrt_set_hdr(clr_pkt(s2), 16, 4, 4097), 4109), 38, 0) in
  let s4 = rec_res(parse_mrt(mrt_set_hdr(clr_pkt(s3), 12, 0, 8), 20), 39, 0) in
  let s5 = rec_res(parse_mrt(mrt_set_hdr(clr_pkt(s4), 13, 0, 8), 20), 40, 0) in
  let s6 = rec_res(parse_mrt(mrt_set_hdr(clr_pkt(s5), 16, 9, 8), 20), 41, 0) in
  rec_res(parse_mrt(put4(mrt_set_hdr(clr_pkt(s6), 17, 4, 12), 12, 0, 15, 66, 64), 24), 42, 0);

fn finalize(s:ints) -> ints =
  let overall = (r(s, 7937) == 42 && r(s, 7938) == 42) ? 1 : 0 in
  w(w(s, 7936, overall), 7943, 1112363059); // 0x424D5033 ("BMP3")

fn main(s:ints) -> ints =
  let s0 = w(put4(s, 7936, 0, 0, 0, 0), 7940, 1) in
  let s1 = w(w(s0, 7941, 1), 7942, 1) in
  finalize(run_g3_b(run_g3_a(run_g2_b(run_g2_a(run_g1_b(run_g1_a(s1)))))));
