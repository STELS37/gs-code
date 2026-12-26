// Standalone Pure-GS Zero-Libc RFC 2328 OSPFv2 & LSA Security Guard
// Subsystem: selfhost-pure-gs/integrations/ospfv2-lsa-guard-pure-gs/ospfv2_lsa_guard_pure_gs_gate.{gs,elf}
// Compiler: gs_driver_p3.elf --det-compile <src> <out> --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
//
// Zero libc, deterministic, fail-closed, does not touch std/.
// Strict single-use linear s:ints discipline via __l_* CPS helpers and pure iterate(...) loops.
// Avoids signed i32 shifts involving bit 31.

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn zero_step(s:ints, i:int, base:int) -> ints = w(s, base + i, 0);
fn zero_range(s:ints, base:int, n:int) -> ints = iterate(zero_step, n, s, base);

fn w2(s:ints, p:int, a:int, b:int) -> ints = w(w(s, p, a), p + 1, b);
fn w4(s:ints, p:int, a:int, b:int, c:int, d:int) -> ints =
  w(w(w(w(s, p, a), p + 1, b), p + 2, c), p + 3, d);

fn w_u16be(s:ints, p:int, v:int) -> ints = w2(s, p, (v >> 8) & 255, v & 255);
fn rd_u16be(s:ints, p:int) -> int = ((r(s, p) & 255) << 8) | (r(s, p + 1) & 255);

fn id_is_zero(s:ints, p:int) -> int =
  ((r(s, p) & 255) == 0 && (r(s, p + 1) & 255) == 0 &&
   (r(s, p + 2) & 255) == 0 && (r(s, p + 3) & 255) == 0) ? 1 : 0;

// ---------------------------------------------------------------------------
// Arena layout (8192 i32 words):
//   0..511      BUF packet byte buffer
//   7000..7039  STATE:
//     7000 = err
//     7001 = pkt_len
//     7002 = pkt_type
//     7003 = au_type
//     7004 = fletcher_c0
//     7005 = fletcher_c1
//     7006 = lsa_off_cur
//     7007 = lsa_rem
//     7008 = lsa_count_done
//     7009 = lsa_done
//     7010 = dup_found
//     7011 = prev_base
//     7012 = prev_count
//     7013 = tmp_lsa_len
//     7014 = tmp_lsa_type
//     7015 = tmp_lsa_off
//   7100..7195  seen LSA keys (up to 8 entries * 9 ints: type, lsid0..3, adv0..3)
//   7936..7985  Gate summary + 42 per-check flags:
//     7936 = ok (1/0)
//     7937 = passed (42)
//     7938 = total (42)
//     7939 = last_fail_id (0)
//     7940 = hdr_ok (1)
//     7941 = lsa_ok (1)
//     7942 = fletcher_ok (1)
//     7943 = magic 0x4F535046 ("OSPF" = 1330851910)
//     7944..7985 = checks 1..42
// ---------------------------------------------------------------------------

fn rec(s:ints, id:int, ok:int) -> ints =
  let pass = (ok == 1) ? 1 : 0 in
  let total = r(s, 7938) in
  let passed = r(s, 7937) in
  let last_fail = r(s, 7939) in
  w(w(w(w(s, 7943 + id, pass), 7938, total + 1), 7937, passed + pass), 7939, pass == 1 ? last_fail : id);

fn chk_err(s:ints, id:int, expected:int) -> ints =
  rec(s, id, r(s, 7000) == expected ? 1 : 0);

// ---------------------------------------------------------------------------
// Policy predicates
// ---------------------------------------------------------------------------
fn is_lsa_type_allowed(t:int) -> int =
  (t == 1 || t == 2 || t == 3 || t == 4 || t == 5 || t == 7) ? 1 : 0;

// ---------------------------------------------------------------------------
// RFC 905 / RFC 2328 §B Fletcher-16 checksum over lsa[2 .. len-1]
// ---------------------------------------------------------------------------
fn mod255_pos(v:int) -> int =
  let m = v % 255 in
  (m < 0) ? (m + 255) : m;

fn fletcher_step(s:ints, i:int, start:int) -> ints =
  let b = r(s, start + i) & 255 in
  let c0 = (r(s, 7004) + b) % 255 in
  let c1 = (r(s, 7005) + c0) % 255 in
  w(w(s, 7004, c0), 7005, c1);

fn fletcher_run(s:ints, lsa_off:int, lsa_len:int) -> ints =
  let s0 = w(w(s, 7004, 0), 7005, 0) in
  iterate(fletcher_step, lsa_len - 2, s0, lsa_off + 2);

// Compute and write Fletcher-16 checksum bytes into lsa[16..17]
fn __l_fletcher_write(s:ints, lsa_off:int, lsa_len:int) -> ints =
  let c0 = r(s, 7004) in
  let c1 = r(s, 7005) in
  let x = mod255_pos((lsa_len - 17) * c0 - c1) in
  let y = mod255_pos(255 - mod255_pos(c0 + x)) in
  w2(s, lsa_off + 16, x, y);

fn fletcher_sign_lsa(s:ints, lsa_off:int, lsa_len:int) -> ints =
  let s0 = w2(s, lsa_off + 16, 0, 0) in
  __l_fletcher_write(fletcher_run(s0, lsa_off, lsa_len), lsa_off, lsa_len);

// ---------------------------------------------------------------------------
// OSPFv2 24-byte header validator (RFC 2328 §A.3.1)
// Errors:
//   1  = avail < 24
//   2  = version != 2
//   3  = type not in 1..5
//   4  = packetLength < 24
//   5  = packetLength > max_len
//   6  = packetLength > avail (truncated)
//   7  = RouterID == 0.0.0.0
//   8  = AuType == 0 (NULL) rejected in strict crypto mode
//   9  = AuType == 1 (plaintext) rejected in strict crypto mode
//   10 = unknown AuType (> 2)
//   11 = AuType == 2 auth_data_len < 16 or overflows avail
// ---------------------------------------------------------------------------
fn __l_ospf_auth(s:ints, off:int, avail:int, plen:int, au:int, strict:int) -> ints =
  (au > 2) ? w(s, 7000, 10) :
  ((strict != 0 && au == 0) ? w(s, 7000, 8) :
  ((strict != 0 && au == 1) ? w(s, 7000, 9) :
  ((au == 2) ?
    (let adl = r(s, off + 19) & 255 in
     (adl < 16 || plen + adl > avail) ? w(s, 7000, 11) : w(s, 7000, 0)) :
    w(s, 7000, 0))));

fn __l_ospf_body(s:ints, off:int, avail:int, max_len:int, strict:int) -> ints =
  let ver = r(s, off) & 255 in
  let ptype = r(s, off + 1) & 255 in
  let plen = rd_u16be(s, off + 2) in
  let au = rd_u16be(s, off + 14) in
  let s1 = w(w(w(s, 7001, plen), 7002, ptype), 7003, au) in
  (ver != 2) ? w(s1, 7000, 2) :
  ((ptype < 1 || ptype > 5) ? w(s1, 7000, 3) :
  ((plen < 24) ? w(s1, 7000, 4) :
  ((plen > max_len) ? w(s1, 7000, 5) :
  ((plen > avail) ? w(s1, 7000, 6) :
  ((id_is_zero(s1, off + 4) != 0) ? w(s1, 7000, 7) :
  __l_ospf_auth(s1, off, avail, plen, au, strict))))));

fn validate_ospf_hdr(s:ints, off:int, avail:int, max_len:int, strict:int) -> ints =
  (avail < 24) ? w(s, 7000, 1) :
  __l_ospf_body(s, off, avail, max_len, strict);

// Type-specific framing validator (call after validate_ospf_hdr)
// Errors:
//   12 = Hello len < 44
//   13 = Hello DeadInterval == 0 or DeadInterval < HelloInterval
//   14 = DBD len < 32
//   15 = LSR len < 36 or (len - 24) % 12 != 0
//   16 = LSU len < 28 or lsa_count == 0 or > 16
//   17 = LSAck len < 44 or (len - 24) % 20 != 0
fn __l_framing_hello(s:ints, off:int, plen:int) -> ints =
  (plen < 44) ? w(s, 7000, 12) :
  let hi = rd_u16be(s, off + 30) in
  let di = rd_u16be(s, off + 36) in
  ((di == 0 || di < hi) ? w(s, 7000, 13) : w(s, 7000, 0));

fn __l_framing_lsu(s:ints, off:int, plen:int) -> ints =
  (plen < 28) ? w(s, 7000, 16) :
  let nlsa = ((r(s, off + 26) & 255) << 8) | (r(s, off + 27) & 255) in
  let hi = (r(s, off + 24) & 255) | (r(s, off + 25) & 255) in
  ((hi != 0 || nlsa == 0 || nlsa > 16) ? w(s, 7000, 16) : w(s, 7000, 0));

fn __l_framing_dispatch(s:ints, off:int) -> ints =
  (r(s, 7000) != 0) ? s :
  let ptype = r(s, 7002) in
  let plen = r(s, 7001) in
  (ptype == 1) ? __l_framing_hello(s, off, plen) :
  ((ptype == 2) ? ((plen < 32) ? w(s, 7000, 14) : w(s, 7000, 0)) :
  ((ptype == 3) ? ((plen < 36 || (plen - 24) % 12 != 0) ? w(s, 7000, 15) : w(s, 7000, 0)) :
  ((ptype == 4) ? __l_framing_lsu(s, off, plen) :
  ((plen < 44 || (plen - 24) % 20 != 0) ? w(s, 7000, 17) : w(s, 7000, 0)))));

fn validate_ospf_packet(s:ints, off:int, avail:int, max_len:int, strict:int) -> ints =
  __l_framing_dispatch(validate_ospf_hdr(s, off, avail, max_len, strict), off);

// ---------------------------------------------------------------------------
// LSA Header & Fletcher-16 validator (RFC 2328 §A.4.1 / §B)
// Errors:
//   20 = avail < 20
//   21 = LS age > 3600 (MaxAge)
//   22 = disallowed LS type (not in 1..5, 7)
//   23 = Advertising Router == 0.0.0.0
//   24 = reserved LS sequence number 0x80000000
//   25 = LSA length < 20
//   26 = LSA length > avail (truncated)
//   27 = Fletcher-16 checksum mismatch
// ---------------------------------------------------------------------------
fn __l_lsa_chk_sum(s:ints) -> ints =
  (r(s, 7004) != 0 || r(s, 7005) != 0) ? w(s, 7000, 27) : w(s, 7000, 0);

fn __l_lsa_fields(s:ints, off:int, avail:int) -> ints =
  let age = rd_u16be(s, off) in
  let ltype = r(s, off + 3) & 255 in
  let llen = rd_u16be(s, off + 18) in
  let seq_res = ((r(s, off + 12) & 255) == 128 && (r(s, off + 13) & 255) == 0 &&
                 (r(s, off + 14) & 255) == 0 && (r(s, off + 15) & 255) == 0) ? 1 : 0 in
  let s1 = w(w(s, 7013, llen), 7014, ltype) in
  (age > 3600) ? w(s1, 7000, 21) :
  ((is_lsa_type_allowed(ltype) == 0) ? w(s1, 7000, 22) :
  ((id_is_zero(s1, off + 8) != 0) ? w(s1, 7000, 23) :
  ((seq_res != 0) ? w(s1, 7000, 24) :
  ((llen < 20) ? w(s1, 7000, 25) :
  ((llen > avail) ? w(s1, 7000, 26) :
  __l_lsa_chk_sum(fletcher_run(s1, off, llen)))))));

fn validate_lsa(s:ints, off:int, avail:int) -> ints =
  (avail < 20) ? w(s, 7000, 20) :
  __l_lsa_fields(s, off, avail);

// ---------------------------------------------------------------------------
// Iterative LSU LSA list & duplicate detector (max 8 LSAs)
// Error 28 = duplicate LSA (matching LS type, Link State ID, Advertising Router)
// ---------------------------------------------------------------------------
fn lsa_key_eq(s:ints, entry:int, off:int) -> int =
  (r(s, entry) == (r(s, off + 3) & 255) &&
   r(s, entry + 1) == (r(s, off + 4) & 255) &&
   r(s, entry + 2) == (r(s, off + 5) & 255) &&
   r(s, entry + 3) == (r(s, off + 6) & 255) &&
   r(s, entry + 4) == (r(s, off + 7) & 255) &&
   r(s, entry + 5) == (r(s, off + 8) & 255) &&
   r(s, entry + 6) == (r(s, off + 9) & 255) &&
   r(s, entry + 7) == (r(s, off + 10) & 255) &&
   r(s, entry + 8) == (r(s, off + 11) & 255)) ? 1 : 0;

fn dup_step(s:ints, i:int, off:int) -> ints =
  (i >= r(s, 7012)) ? s :
  (lsa_key_eq(s, 7100 + i * 9, off) != 0 ? w(s, 7010, 1) : s);

fn record_lsa_key(s:ints, slot:int, off:int) -> ints =
  let e = 7100 + slot * 9 in
  let s1 = w(s, e, r(s, off + 3) & 255) in
  let s2 = w4(s1, e + 1, r(s1, off + 4) & 255, r(s1, off + 5) & 255, r(s1, off + 6) & 255, r(s1, off + 7) & 255) in
  w4(s2, e + 5, r(s2, off + 8) & 255, r(s2, off + 9) & 255, r(s2, off + 10) & 255, r(s2, off + 11) & 255);

fn __l_lsu_lsa_after_dup(s:ints, off:int, rem:int, cnt:int, llen:int) -> ints =
  (r(s, 7010) != 0) ? w(w(s, 7000, 28), 7009, 1) :
  let s1 = record_lsa_key(s, cnt, off) in
  w(w(w(s1, 7006, off + llen), 7007, rem - llen), 7008, cnt + 1);

fn __l_lsu_lsa_after_val(s:ints, off:int, rem:int, cnt:int) -> ints =
  (r(s, 7000) != 0) ? w(s, 7009, 1) :
  let llen = r(s, 7013) in
  let s0 = w(w(s, 7010, 0), 7012, cnt) in
  __l_lsu_lsa_after_dup(iterate(dup_step, cnt, s0, off), off, rem, cnt, llen);

fn lsu_lsa_step(s:ints, i:int, nlsa:int) -> ints =
  (r(s, 7009) != 0) ? s :
  let cnt = r(s, 7008) in
  (cnt >= nlsa) ? w(s, 7009, 1) :
  let off = r(s, 7006) in
  let rem = r(s, 7007) in
  __l_lsu_lsa_after_val(validate_lsa(s, off, rem), off, rem, cnt);

fn validate_lsu_lsas(s:ints, base_off:int, total_rem:int, nlsa:int) -> ints =
  let s0 = w(w(w(w(w(s, 7000, 0), 7006, base_off), 7007, total_rem), 7008, 0), 7009, 0) in
  iterate(lsu_lsa_step, nlsa, s0, nlsa);

fn __l_e2e_lsu_body(s:ints, off:int) -> ints =
  (r(s, 7000) != 0) ? s :
  let plen = r(s, 7001) in
  let nlsa = ((r(s, off + 26) & 255) << 8) | (r(s, off + 27) & 255) in
  validate_lsu_lsas(s, off + 28, plen - 28, nlsa);

fn validate_e2e_lsu(s:ints, off:int, avail:int, max_len:int, strict:int) -> ints =
  __l_e2e_lsu_body(validate_ospf_packet(s, off, avail, max_len, strict), off);

// ---------------------------------------------------------------------------
// Packet & LSA builders
// ---------------------------------------------------------------------------
fn build_ospf_hdr(s:ints, off:int, ver:int, ptype:int, plen:int, au:int, adl:int) -> ints =
  let s0 = zero_range(s, off, 24) in
  let s1 = w2(s0, off, ver, ptype) in
  let s2 = w_u16be(s1, off + 2, plen) in
  let s3 = w4(s2, off + 4, 10, 0, 0, 1) in
  let s4 = w_u16be(s3, off + 14, au) in
  w(s4, off + 19, adl);

fn build_hello(s:ints, off:int, plen:int, hi:int, di:int, au:int, adl:int) -> ints =
  let s0 = build_ospf_hdr(zero_range(s, off, 44), off, 2, 1, plen, au, adl) in
  w_u16be(w_u16be(s0, off + 30, hi), off + 36, di);

fn build_lsu_hdr(s:ints, off:int, plen:int, nlsa:int, au:int, adl:int) -> ints =
  let s0 = build_ospf_hdr(s, off, 2, 4, plen, au, adl) in
  w_u16be(w2(s0, off + 24, 0, 0), off + 26, nlsa);

fn build_lsa(s:ints, off:int, age:int, ltype:int, lsid3:int, adv3:int, llen:int) -> ints =
  let s0 = zero_range(s, off, llen) in
  let s1 = w_u16be(s0, off, age) in
  let s2 = w(s1, off + 3, ltype) in
  let s3 = w4(s2, off + 4, 10, 0, 1, lsid3) in
  let s4 = w4(s3, off + 8, 10, 0, 0, adv3) in
  let s5 = w4(s4, off + 12, 128, 0, 0, 1) in
  let s6 = w_u16be(s5, off + 18, llen) in
  fletcher_sign_lsa(s6, off, llen);

// ---------------------------------------------------------------------------
// Tests 1..42
// ---------------------------------------------------------------------------
fn tests_1_13(s:ints) -> ints =
  // 1..13: OSPFv2 24-byte header
  let s1  = chk_err(validate_ospf_hdr(build_ospf_hdr(s,   0, 2, 1, 44, 2, 16), 0, 60, 1500, 1), 1, 0) in
  let s2  = chk_err(validate_ospf_hdr(build_ospf_hdr(s1,  0, 2, 2, 32, 2, 16), 0, 48, 1500, 1), 2, 0) in
  let s3  = chk_err(validate_ospf_hdr(build_ospf_hdr(s2,  0, 2, 3, 36, 2, 16), 0, 52, 1500, 1), 3, 0) in
  let s4  = chk_err(validate_ospf_hdr(build_ospf_hdr(s3,  0, 2, 4, 48, 2, 16), 0, 64, 1500, 1), 4, 0) in
  let s5  = chk_err(validate_ospf_hdr(build_ospf_hdr(s4,  0, 2, 5, 44, 2, 16), 0, 60, 1500, 1), 5, 0) in
  let s6  = chk_err(validate_ospf_hdr(build_ospf_hdr(s5,  0, 3, 1, 44, 2, 16), 0, 60, 1500, 1), 6, 2) in
  let s7  = chk_err(validate_ospf_hdr(build_ospf_hdr(s6,  0, 1, 1, 44, 2, 16), 0, 60, 1500, 1), 7, 2) in
  let s8  = chk_err(validate_ospf_hdr(build_ospf_hdr(s7,  0, 2, 0, 44, 2, 16), 0, 60, 1500, 1), 8, 3) in
  let s9  = chk_err(validate_ospf_hdr(build_ospf_hdr(s8,  0, 2, 6, 44, 2, 16), 0, 60, 1500, 1), 9, 3) in
  let s10 = chk_err(validate_ospf_hdr(w4(build_ospf_hdr(s9, 0, 2, 1, 44, 2, 16), 4, 0, 0, 0, 0), 0, 60, 1500, 1), 10, 7) in
  let s11 = chk_err(validate_ospf_hdr(build_ospf_hdr(s10, 0, 2, 1, 44, 1, 0), 0, 44, 1500, 1), 11, 9) in
  let s12 = chk_err(validate_ospf_hdr(build_ospf_hdr(s11, 0, 2, 1, 44, 0, 0), 0, 44, 1500, 1), 12, 8) in
  chk_err(validate_ospf_hdr(build_ospf_hdr(s12, 0, 2, 1, 44, 1, 0), 0, 44, 1500, 0), 13, 0);

fn tests_14_21(s:ints) -> ints =
  // 14..21: Packet length & type-specific framing bounds
  let s14 = chk_err(validate_ospf_hdr(build_ospf_hdr(s,   0, 2, 1, 44, 2, 16), 0, 23, 1500, 1), 14, 1) in
  let s15 = chk_err(validate_ospf_hdr(build_ospf_hdr(s14, 0, 2, 1, 20, 2, 16), 0, 60, 1500, 1), 15, 4) in
  let s16 = chk_err(validate_ospf_hdr(build_ospf_hdr(s15, 0, 2, 1, 44, 2, 16), 0, 40, 1500, 1), 16, 6) in
  let s17 = chk_err(validate_ospf_hdr(build_ospf_hdr(s16, 0, 2, 1, 2000, 2, 16), 0, 2100, 1500, 1), 17, 5) in
  let s18 = chk_err(validate_ospf_packet(build_hello(s17, 0, 40, 10, 40, 2, 16), 0, 56, 1500, 1), 18, 12) in
  let s19 = chk_err(validate_ospf_packet(build_hello(s18, 0, 44, 40, 10, 2, 16), 0, 60, 1500, 1), 19, 13) in
  let s20 = chk_err(validate_ospf_packet(build_ospf_hdr(s19, 0, 2, 3, 38, 2, 16), 0, 54, 1500, 1), 20, 15) in
  chk_err(validate_ospf_packet(build_ospf_hdr(s20, 0, 2, 5, 50, 2, 16), 0, 66, 1500, 1), 21, 17);

fn tests_22_33(s:ints) -> ints =
  // 22..33: LSA header & security rules
  let s22 = chk_err(validate_lsa(build_lsa(s,   0, 120,  1, 1, 1, 20), 0, 20), 22, 0) in
  let s23 = chk_err(validate_lsa(build_lsa(s22, 0, 0,    2, 2, 1, 24), 0, 24), 23, 0) in
  let s24 = chk_err(validate_lsa(build_lsa(s23, 0, 3600, 7, 3, 1, 20), 0, 20), 24, 0) in
  let s25 = chk_err(validate_lsa(build_lsa(s24, 0, 500,  5, 4, 1, 28), 0, 28), 25, 0) in
  let s26 = chk_err(validate_lsa(build_lsa(s25, 0, 3601, 1, 1, 1, 20), 0, 20), 26, 21) in
  let s27 = chk_err(validate_lsa(build_lsa(s26, 0, 120,  0, 1, 1, 20), 0, 20), 27, 22) in
  let s28 = chk_err(validate_lsa(build_lsa(s27, 0, 120,  6, 1, 1, 20), 0, 20), 28, 22) in
  let s29 = chk_err(validate_lsa(build_lsa(s28, 0, 120,  8, 1, 1, 20), 0, 20), 29, 22) in
  let s30 = chk_err(validate_lsa(fletcher_sign_lsa(w4(build_lsa(s29, 0, 120, 1, 1, 1, 20), 8, 0, 0, 0, 0), 0, 20), 0, 20), 30, 23) in
  let s31 = chk_err(validate_lsa(fletcher_sign_lsa(w4(build_lsa(s30, 0, 120, 1, 1, 1, 20), 12, 128, 0, 0, 0), 0, 20), 0, 20), 31, 24) in
  let s32 = chk_err(validate_lsa(w_u16be(build_lsa(s31, 0, 120, 1, 1, 1, 20), 18, 16), 0, 20), 32, 25) in
  chk_err(validate_lsa(build_lsa(s32, 0, 120, 1, 1, 1, 28), 0, 24), 33, 26);

fn __l_flip_byte(s:ints, off:int) -> ints = w(s, off, (r(s, off) + 1) & 255);

fn tests_34_38(s:ints) -> ints =
  // 34..38: Fletcher-16 checksum tamper & auth trailer bounds
  let s34a = build_lsa(s, 0, 120, 1, 1, 1, 28) in
  let s34 = chk_err(validate_lsa(w(s34a, 22, 99), 0, 28), 34, 27) in
  let s35a = build_lsa(s34, 0, 120, 1, 1, 1, 28) in
  let s35 = chk_err(validate_lsa(__l_flip_byte(s35a, 16), 0, 28), 35, 27) in
  let s36a = build_lsa(s35, 0, 120, 1, 1, 1, 28) in
  let s36 = chk_err(validate_lsa(w_u16be(s36a, 0, 900), 0, 28), 36, 0) in
  let s37 = chk_err(validate_lsa(build_lsa(s36, 0, 200, 3, 5, 2, 36), 0, 36), 37, 0) in
  chk_err(validate_ospf_hdr(build_ospf_hdr(s37, 0, 2, 4, 48, 2, 8), 0, 64, 1500, 1), 38, 11);

fn tests_39_42(s:ints) -> ints =
  // 39..42: LSU duplicate detection & end-to-end AuType=2 LSU packet
  // 2 LSAs: 20B + 24B = 44B; hdr(24) + #LSA(4) + 44 = 72B; auth_data_len=16 -> avail=88
  let s39a = build_lsu_hdr(s, 0, 72, 2, 2, 16) in
  let s39b = build_lsa(s39a, 28, 100, 1, 1, 1, 20) in
  let s39c = build_lsa(s39b, 48, 100, 2, 2, 1, 24) in
  let s39 = chk_err(validate_lsu_lsas(s39c, 28, 44, 2), 39, 0) in
  // 40: duplicate LSA (both type=1, lsid3=1, adv3=1)
  let s40a = build_lsu_hdr(s39, 0, 68, 2, 2, 16) in
  let s40b = build_lsa(s40a, 28, 100, 1, 1, 1, 20) in
  let s40c = build_lsa(s40b, 48, 150, 1, 1, 1, 20) in
  let s40 = chk_err(validate_lsu_lsas(s40c, 28, 40, 2), 40, 28) in
  // 41: LSU with nlsa == 0 rejected
  let s41 = chk_err(validate_ospf_packet(build_lsu_hdr(s40, 0, 28, 0, 2, 16), 0, 44, 1500, 1), 41, 16) in
  // 42: E2E valid AuType=2 LSU (72B + 16B trailer = 88B) + tamper 2nd LSA -> ERR 27
  let s42a = build_lsu_hdr(s41, 0, 72, 2, 2, 16) in
  let s42b = build_lsa(s42a, 28, 100, 1, 1, 1, 20) in
  let s42c = build_lsa(s42b, 48, 100, 2, 2, 1, 24) in
  let s42d = chk_err(validate_e2e_lsu(s42c, 0, 88, 1500, 1), 42, 0) in
  __l_chk_t42_tamper(validate_e2e_lsu(w(s42d, 70, 77), 0, 88, 1500, 1));

fn __l_chk_t42_tamper(s:ints) -> ints =
  (r(s, 7000) == 27) ? s : w(w(s, 7937, r(s, 7937) - 1), 7943 + 42, 0);

fn finalize(s:ints) -> ints =
  let passed = r(s, 7937) in
  let total = r(s, 7938) in
  let ok = (passed == 42 && total == 42) ? 1 : 0 in
  // 0x4F535046 = "OSPF" = 1330851910
  w(w(w(w(w(s, 7936, ok), 7940, ok), 7941, ok), 7942, ok), 7943, 1330851910);

fn main(s:ints) -> ints =
  finalize(tests_39_42(tests_34_38(tests_22_33(tests_14_21(tests_1_13(zero_range(s, 7936, 64)))))));
