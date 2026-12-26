// Standalone Pure-GS Zero-Libc RFC 5340 OSPFv3 & ISO/IEC 10589 / RFC 5308 IS-IS Guard
// Subsystem: selfhost-pure-gs/integrations/isis-ospfv3-pure-gs/isis_ospfv3_pure_gs_gate.{gs,elf}
// Compiler: gs_driver_p3.elf --det-compile <src> <out> --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
//
// Zero libc, deterministic, fail-closed. Zero edits to std/.
// Does not duplicate ospfv2-lsa-guard-pure-gs/.
// Strict single-use linear s:ints passing and pure iterate(...) loops (zero recursion)
// per docs/PURE_GS_LINEAR_INTS_GUIDE.md. Zero bit-31 signed i32 shifts.

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn put4(s:ints, o:int, a:int, b:int, c:int, d:int) -> ints =
  w(w(w(w(s, o, a), o + 1, b), o + 2, c), o + 3, d);

fn read_be16(s:ints, o:int) -> int =
  ((r(s, o) & 255) << 8) | (r(s, o + 1) & 255);

fn u32_nonzero(s:ints, o:int) -> int =
  ((r(s, o) | r(s, o + 1) | r(s, o + 2) | r(s, o + 3)) != 0) ? 1 : 0;

fn clr_step(s:ints, i:int, dummy:int) -> ints = w(s, i, 0);
fn clr_pkt(s:ints) -> ints = iterate(clr_step, 160, s, 0);

// Result slot: 4096=ok, 4097=err
fn set_res(s:ints, ok:int, err:int) -> ints =
  w(w(s, 4096, ok), 4097, err);

// --- RFC 5340 OSPFv3 16-byte common header ---
fn ospfv3_set_hdr(s:ints, ptype:int, plen:int) -> ints =
  w(w(put4(w(put4(s, 0, 3, ptype, (plen >> 8) & 255, plen & 255), 4, 1), 4, 1, 2, 3, 4), 14, 0), 15, 0);

fn parse_ospfv3_hdr(s:ints, buf_len:int) -> ints =
  let ver = r(s, 0) in
  let ptype = r(s, 1) in
  let plen = read_be16(s, 2) in
  let rid_ok = u32_nonzero(s, 4) in
  let z = r(s, 15) in
  let err =
    (buf_len < 16) ? 1 :
    (ver != 3) ? 2 :
    (ptype < 1 || ptype > 5) ? 3 :
    (plen < 16 || plen != buf_len) ? 4 :
    (rid_ok == 0) ? 5 :
    (z != 0) ? 6 : 0 in
  set_res(s, (err == 0) ? 1 : 0, err);

// --- RFC 5340 OSPFv3 20-byte LSA header at offset off ---
fn lsa_set_hdr(s:ints, off:int, age:int, adv_nz:int, lsa_len:int) -> ints =
  put4(put4(s, off, (age >> 8) & 255, age & 255, 0, 1),
    off + 8, 0, 0, 0, adv_nz);

fn lsa_set_len(s:ints, off:int, lsa_len:int) -> ints =
  w(w(s, off + 18, (lsa_len >> 8) & 255), off + 19, lsa_len & 255);

fn parse_ospfv3_lsa(s:ints, off:int, buf_len:int) -> ints =
  let avail = buf_len - off in
  let age = read_be16(s, off) in
  let adv_ok = u32_nonzero(s, off + 8) in
  let llen = read_be16(s, off + 18) in
  let err =
    (avail < 20) ? 11 :
    (age > 3600) ? 12 :
    (adv_ok == 0) ? 13 :
    (llen < 20 || llen > avail) ? 14 : 0 in
  set_res(s, (err == 0) ? 1 : 0, err);

// --- ISO/IEC 10589 / RFC 5308 IS-IS common header & TLV framing ---
fn isis_pdu_allowed(p:int) -> int =
  (p == 15 || p == 16 || p == 17 || p == 18 || p == 20 ||
   p == 24 || p == 25 || p == 26 || p == 27) ? 1 : 0;

fn isis_set_hdr(s:ints, hlen:int, idlen:int, pdu:int) -> ints =
  put4(put4(s, 0, 131, hlen, 1, idlen), 4, pdu, 1, 0, 0);

fn isis_put_tlv(s:ints, off:int, t:int, l:int) -> ints =
  w(w(s, off, t), off + 1, l);

// TLV scan state: 4100=off, 4101=end, 4102=cnt, 4103=ok
fn isis_tlv_step(s:ints, i:int, dummy:int) -> ints =
  let ok = r(s, 4103) in
  let off = r(s, 4100) in
  let end = r(s, 4101) in
  let done = (ok == 0 || off == end) ? 1 : 0 in
  let trunc = (done == 0 && off + 2 > end) ? 1 : 0 in
  let l = (done == 0 && trunc == 0) ? (r(s, off + 1) & 255) : 0 in
  let ncnt = r(s, 4102) + 1 in
  let fail = (done == 0 && (trunc == 1 || ncnt > 32 || off + 2 + l > end)) ? 1 : 0 in
  let nok = (fail == 1) ? 0 : ok in
  let noff = (done == 0 && fail == 0) ? (off + 2 + l) : off in
  let scnt = (done == 0 && fail == 0) ? ncnt : r(s, 4102) in
  w(w(w(s, 4103, nok), 4100, noff), 4102, scnt);

fn isis_check_tlvs(s:ints, start:int, end:int) -> ints =
  let s0 = put4(s, 4100, start, end, 0, 1) in
  let s1 = iterate(isis_tlv_step, 33, s0, 0) in
  let ok = (r(s1, 4103) == 1 && r(s1, 4100) == end) ? 1 : 0 in
  set_res(s1, ok, (ok == 1) ? 0 : 29);

fn parse_isis(s:ints, buf_len:int) -> ints =
  let disc = r(s, 0) in
  let hlen = r(s, 1) in
  let vpie = r(s, 2) in
  let idlen = r(s, 3) in
  let pdu = r(s, 4) in
  let ver = r(s, 5) in
  let rsv = r(s, 6) in
  let err =
    (buf_len < 8) ? 21 :
    (disc != 131) ? 22 :
    (hlen < 8 || hlen > buf_len) ? 23 :
    (vpie != 1) ? 24 :
    (idlen > 8) ? 25 :
    ((pdu & 224) != 0 || isis_pdu_allowed(pdu) == 0) ? 26 :
    (ver != 1) ? 27 :
    (rsv != 0) ? 28 : 0 in
  (err != 0) ? set_res(s, 0, err) : isis_check_tlvs(s, hlen, buf_len);

fn add_33_tlvs_step(s:ints, i:int, dummy:int) -> ints =
  isis_put_tlv(s, 8 + (i * 2), 1, 0);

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

// Group 1: OSPFv3 common header & type allowlist (tests 1..14)
fn run_g1_a(s:ints) -> ints =
  let s1 = rec_res(parse_ospfv3_hdr(ospfv3_set_hdr(clr_pkt(s), 1, 16), 16), 1, 1) in
  let s2 = rec_res(parse_ospfv3_hdr(ospfv3_set_hdr(clr_pkt(s1), 2, 28), 28), 2, 1) in
  let s3 = rec_res(parse_ospfv3_hdr(ospfv3_set_hdr(clr_pkt(s2), 3, 28), 28), 3, 1) in
  let s4 = rec_res(parse_ospfv3_hdr(ospfv3_set_hdr(clr_pkt(s3), 4, 40), 40), 4, 1) in
  let s5 = rec_res(parse_ospfv3_hdr(ospfv3_set_hdr(clr_pkt(s4), 5, 36), 36), 5, 1) in
  let s6 = rec_res(parse_ospfv3_hdr(w(ospfv3_set_hdr(clr_pkt(s5), 1, 16), 0, 2), 16), 6, 0) in
  rec_res(parse_ospfv3_hdr(w(ospfv3_set_hdr(clr_pkt(s6), 1, 16), 0, 4), 16), 7, 0);

fn run_g1_b(s:ints) -> ints =
  let s1 = rec_res(parse_ospfv3_hdr(ospfv3_set_hdr(clr_pkt(s), 0, 16), 16), 8, 0) in
  let s2 = rec_res(parse_ospfv3_hdr(ospfv3_set_hdr(clr_pkt(s1), 6, 16), 16), 9, 0) in
  let s3 = rec_res(parse_ospfv3_hdr(ospfv3_set_hdr(clr_pkt(s2), 1, 15), 15), 10, 0) in
  let s4 = rec_res(parse_ospfv3_hdr(ospfv3_set_hdr(clr_pkt(s3), 1, 20), 19), 11, 0) in
  let s5 = rec_res(parse_ospfv3_hdr(ospfv3_set_hdr(clr_pkt(s4), 1, 20), 21), 12, 0) in
  let s6 = rec_res(parse_ospfv3_hdr(put4(ospfv3_set_hdr(clr_pkt(s5), 1, 16), 4, 0, 0, 0, 0), 16), 13, 0) in
  rec_res(parse_ospfv3_hdr(w(ospfv3_set_hdr(clr_pkt(s6), 1, 16), 15, 1), 16), 14, 0);

// Group 2: OSPFv3 LSA header bounds & IS-IS PDU allowlist (tests 15..28)
fn run_g2_a(s:ints) -> ints =
  let s1 = rec_res(parse_ospfv3_lsa(lsa_set_len(lsa_set_hdr(clr_pkt(s), 16, 0, 1, 20), 16, 20), 16, 36), 15, 1) in
  let s2 = rec_res(parse_ospfv3_lsa(lsa_set_len(lsa_set_hdr(clr_pkt(s1), 16, 3600, 1, 20), 16, 20), 16, 36), 16, 1) in
  let s3 = rec_res(parse_ospfv3_lsa(lsa_set_len(lsa_set_hdr(clr_pkt(s2), 16, 3601, 1, 20), 16, 20), 16, 36), 17, 0) in
  let s4 = rec_res(parse_ospfv3_lsa(lsa_set_len(lsa_set_hdr(clr_pkt(s3), 16, 10, 1, 19), 16, 19), 16, 36), 18, 0) in
  let s5 = rec_res(parse_ospfv3_lsa(lsa_set_len(lsa_set_hdr(clr_pkt(s4), 16, 10, 1, 25), 16, 25), 16, 36), 19, 0) in
  let s6 = rec_res(parse_ospfv3_lsa(lsa_set_len(lsa_set_hdr(clr_pkt(s5), 16, 10, 0, 20), 16, 20), 16, 36), 20, 0) in
  rec_res(parse_isis(isis_put_tlv(isis_put_tlv(isis_set_hdr(clr_pkt(s6), 27, 6, 15), 27, 1, 2), 31, 129, 1), 34), 21, 1);

fn run_g2_b(s:ints) -> ints =
  let s1 = rec_res(parse_isis(isis_set_hdr(clr_pkt(s), 27, 6, 16), 27), 22, 1) in
  let s2 = rec_res(parse_isis(isis_put_tlv(isis_set_hdr(clr_pkt(s1), 20, 6, 17), 20, 1, 3), 25), 23, 1) in
  let s3 = rec_res(parse_isis(isis_put_tlv(isis_set_hdr(clr_pkt(s2), 27, 6, 18), 27, 2, 4), 33), 24, 1) in
  let s4 = rec_res(parse_isis(isis_put_tlv(isis_set_hdr(clr_pkt(s3), 27, 6, 20), 27, 2, 4), 33), 25, 1) in
  let s5 = rec_res(parse_isis(isis_put_tlv(isis_set_hdr(clr_pkt(s4), 33, 6, 24), 33, 9, 2), 37), 26, 1) in
  let s6 = rec_res(parse_isis(isis_put_tlv(isis_set_hdr(clr_pkt(s5), 33, 6, 25), 33, 9, 2), 37), 27, 1) in
  rec_res(parse_isis(isis_put_tlv(isis_set_hdr(clr_pkt(s6), 17, 6, 26), 17, 9, 2), 21), 28, 1);

// Group 3: IS-IS header, PDU & TLV security guards (tests 29..42)
fn run_g3_a(s:ints) -> ints =
  let s1 = rec_res(parse_isis(isis_put_tlv(isis_set_hdr(clr_pkt(s), 17, 6, 27), 17, 9, 2), 21), 29, 1) in
  let s2 = rec_res(parse_isis(isis_set_hdr(clr_pkt(s1), 27, 0, 15), 27), 30, 1) in
  let s3 = rec_res(parse_isis(isis_set_hdr(clr_pkt(s2), 27, 8, 15), 27), 31, 1) in
  let s4 = rec_res(parse_isis(w(isis_set_hdr(clr_pkt(s3), 27, 6, 15), 0, 130), 27), 32, 0) in
  let s5 = rec_res(parse_isis(w(isis_set_hdr(clr_pkt(s4), 27, 6, 15), 2, 2), 27), 33, 0) in
  let s6 = rec_res(parse_isis(w(isis_set_hdr(clr_pkt(s5), 27, 6, 15), 5, 2), 27), 34, 0) in
  rec_res(parse_isis(isis_set_hdr(clr_pkt(s6), 27, 9, 15), 27), 35, 0);

fn run_g3_b(s:ints) -> ints =
  let s1 = rec_res(parse_isis(isis_set_hdr(clr_pkt(s), 7, 6, 15), 8), 36, 0) in
  let s2 = rec_res(parse_isis(isis_set_hdr(clr_pkt(s1), 27, 6, 15), 26), 37, 0) in
  let s3 = rec_res(parse_isis(isis_set_hdr(clr_pkt(s2), 27, 6, 47), 27), 38, 0) in
  let s4 = rec_res(parse_isis(isis_set_hdr(clr_pkt(s3), 27, 6, 19), 27), 39, 0) in
  let s5 = rec_res(parse_isis(isis_set_hdr(clr_pkt(s4), 8, 6, 15), 9), 40, 0) in
  let s6 = rec_res(parse_isis(isis_put_tlv(isis_set_hdr(clr_pkt(s5), 8, 6, 15), 8, 1, 5), 14), 41, 0) in
  let t42 = iterate(add_33_tlvs_step, 33, isis_set_hdr(clr_pkt(s6), 8, 6, 15), 0) in
  rec_res(parse_isis(t42, 74), 42, 0);

fn finalize(s:ints) -> ints =
  let overall = (r(s, 7937) == 42 && r(s, 7938) == 42) ? 1 : 0 in
  w(w(s, 7936, overall), 7943, 1229932883); // 0x494F5333 ("IOS3")

fn main(s:ints) -> ints =
  let s0 = w(put4(s, 7936, 0, 0, 0, 0), 7940, 1) in
  let s1 = w(w(s0, 7941, 1), 7942, 1) in
  finalize(run_g3_b(run_g3_a(run_g2_b(run_g2_a(run_g1_b(run_g1_a(s1)))))));
