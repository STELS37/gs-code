// Standalone Pure-GS Zero-Libc GRE (RFC 2784/2890), VXLAN (RFC 7348) & Geneve (RFC 8926)
// Tunnel Encapsulation Parser and Security Verifier Gate
// Subsystem: selfhost-pure-gs/integrations/tunnel-encap-pure-gs/tunnel_encap_pure_gs_gate.{gs,elf}
// Compiler: gs_driver_p3.elf --det-compile <src> <out> --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
//
// Zero libc, deterministic, fail-closed. Zero edits to std/.
// Strict single-use linear s:ints parameter threading (fn __l_*, zero recursion, zero nested iterate,
// zero multi-use `let` bindings on `ints`, zero signed i32 bit-31 shifts)
// per docs/PURE_GS_LINEAR_INTS_GUIDE.md.
//
// Memory map (geo = 8192):
//   s[0..255]     : primary tunnel packet buffer
//   s[1000..1031] : parser registers
//     1000: ok, 1001: err, 1002: hdr_len, 1003: proto
//     1004: vni, 1005: flags_b0, 1006: flags_b1
//     1007: key_hi16, 1008: key_lo16, 1009: seq_hi16, 1010: seq_lo16
//     1011: csum_sum, 1012: opt_pos, 1013: opt_end, 1014: opt_count
//     1015: pkt_len, 1016: strict_vni, 1017: c_bit, 1018: k_bit, 1019: s_bit
//     1020: gre_csum_ok, 1021: o_bit, 1022: crit_opt_seen
//   s[1100..1107] : sub-check pass bits
//   s[7936..7985] : summary ABI
//     7936: overall_ok, 7937: passed, 7938: total (42), 7939: first_fail
//     7940: gre_ok (checks 1..14), 7941: vxlan_ok (checks 15..28), 7942: geneve_ok (checks 29..42)
//     7943: magic (0x544E4547 = 1414415687 "TNEG")
//     7944..7985: per-check flags (1..42)
//
// Error codes:
//   0  = OK
//   1  = ERR_TRUNCATED
//   2  = ERR_GRE_RESERVED_BITS
//   3  = ERR_GRE_BAD_VERSION
//   4  = ERR_GRE_BAD_PROTO
//   5  = ERR_GRE_RESERVED1_NONZERO
//   6  = ERR_GRE_BAD_CHECKSUM
//   7  = ERR_VXLAN_BAD_FLAGS (I-flag != 1 or reserved bits set)
//   8  = ERR_VXLAN_RESERVED_NONZERO
//   9  = ERR_VXLAN_ZERO_VNI
//   10 = ERR_GNV_BAD_VERSION (ver != 0)
//   11 = ERR_GNV_RESERVED_BITS
//   12 = ERR_GNV_BAD_PROTO
//   13 = ERR_GNV_ZERO_VNI
//   14 = ERR_GNV_OPT_BOUNDS (option len overflow / truncated)
//   15 = ERR_GNV_OPT_RESERVED_BITS
//   16 = ERR_GNV_UNKNOWN_CRITICAL_OPT (type & 0x80 with unknown class)

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn set_err(s:ints, code:int) -> ints =
  w(w(s, 1000, 0), 1001, code);

fn put4(s:ints, o:int, a:int, b:int, c:int, d:int) -> ints =
  w(w(w(w(s, o, a), o + 1, b), o + 2, c), o + 3, d);

fn put8(s:ints, o:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int, h:int) -> ints =
  put4(put4(s, o, a, b, c, d), o + 4, e, f, g, h);

fn be16(s:ints, off:int) -> int =
  (r(s, off) * 256) + r(s, off + 1);

fn be24(s:ints, off:int) -> int =
  (r(s, off) * 65536) + (r(s, off + 1) * 256) + r(s, off + 2);

fn proto_allowed(p:int) -> int =
  (p == 2048 || p == 34525 || p == 25944) ? 1 : 0;

fn __l_rec(s:ints, idx:int, ok:int, passed:int, total:int, prev_fail:int) -> ints =
  w(w(w(w(s, 7944 + (idx - 1), ok), 7937, passed + ok), 7938, total + 1), 7939,
    (ok == 0 && prev_fail == 0) ? idx : prev_fail);

fn rec(s:ints, idx:int, ok:int) -> ints =
  __l_rec(s, idx, ok, r(s, 7937), r(s, 7938), r(s, 7939));

fn reset_regs(s:ints, pkt_len:int, strict_vni:int) -> ints =
  put8(
    put8(
      put8(s, 1000, 1, 0, 0, 0, 0, 0, 0, 0),
      1008, 0, 0, 0, 0, 0, 0, 0, pkt_len),
    1016, strict_vni, 0, 0, 0, 0, 0, 0, 0);

// ---------------------------------------------------------------------------
// GRE (RFC 2784 / 2890) parser & verifier
// ---------------------------------------------------------------------------
fn csum_fold_once(sum:int) -> int =
  (sum & 65535) + (sum / 65536);

fn csum_fold(sum:int) -> int =
  csum_fold_once(csum_fold_once(sum));

fn gre_csum_step(s:ints, i:int, pkt_len:int) -> ints =
  let off = i * 2 in
  off >= pkt_len ? s :
  let word = off + 1 < pkt_len ? ((r(s, off) * 256) + r(s, off + 1)) : (r(s, off) * 256) in
  w(s, 1011, r(s, 1011) + word);

fn __l_gre_csum_chk(s:ints, folded:int) -> ints =
  folded == 65535 ? w(s, 1020, 1) : set_err(s, 6);

fn __l_gre_csum_after(s:ints) -> ints =
  __l_gre_csum_chk(s, csum_fold(r(s, 1011)));

fn __l_gre_parse_seq(s:ints, off:int, sbit:int) -> ints =
  sbit == 0 ? s :
  w(w(s, 1009, be16(s, off)), 1010, be16(s, off + 2));

fn __l_gre_parse_key(s:ints, off:int, kbit:int, sbit:int) -> ints =
  kbit == 0 ? __l_gre_parse_seq(s, off, sbit) :
  __l_gre_parse_seq(w(w(s, 1007, be16(s, off)), 1008, be16(s, off + 2)), off + 4, sbit);

fn __l_gre_after_c(s:ints, pkt_len:int, cbit:int, kbit:int, sbit:int) -> ints =
  let s1 = __l_gre_parse_key(s, cbit == 1 ? 8 : 4, kbit, sbit) in
  cbit == 0 ? s1 :
  __l_gre_csum_after(iterate(gre_csum_step, (pkt_len + 1) / 2, w(s1, 1011, 0), pkt_len));

fn __l_gre_do(s:ints, pkt_len:int, b0:int, b1:int, proto:int, res1:int) -> ints =
  let cbit = (b0 & 128) != 0 ? 1 : 0 in
  let kbit = (b0 & 32) != 0 ? 1 : 0 in
  let sbit = (b0 & 16) != 0 ? 1 : 0 in
  let ver = b1 & 7 in
  let hlen = 4 + (cbit * 4) + (kbit * 4) + (sbit * 4) in
  ver != 0 ? set_err(s, 3) :
  ((b0 & 79) != 0 || (b1 & 248) != 0) ? set_err(s, 2) :
  proto_allowed(proto) == 0 ? set_err(s, 4) :
  pkt_len < hlen ? set_err(s, 1) :
  (cbit == 1 && res1 != 0) ? set_err(s, 5) :
  __l_gre_after_c(
    w(w(w(w(w(w(w(s, 1002, hlen), 1003, proto), 1005, b0), 1006, b1),
      1017, cbit), 1018, kbit), 1019, sbit),
    pkt_len, cbit, kbit, sbit);

fn validate_gre(s:ints, pkt_len:int) -> ints =
  pkt_len < 4 ? set_err(reset_regs(s, pkt_len, 0), 1) :
  __l_gre_do(reset_regs(s, pkt_len, 0), pkt_len, r(s, 0), r(s, 1), be16(s, 2), be16(s, 6));

// ---------------------------------------------------------------------------
// VXLAN (RFC 7348) parser & verifier
// ---------------------------------------------------------------------------
fn __l_vxlan_do(s:ints, strict_vni:int, b0:int, b1:int, b2:int, b3:int, vni:int, b7:int) -> ints =
  b0 != 8 ? set_err(s, 7) :
  (b1 != 0 || b2 != 0 || b3 != 0 || b7 != 0) ? set_err(s, 8) :
  (strict_vni == 1 && vni == 0) ? set_err(s, 9) :
  w(w(w(s, 1002, 8), 1004, vni), 1005, b0);

fn validate_vxlan(s:ints, pkt_len:int, strict_vni:int) -> ints =
  pkt_len < 8 ? set_err(reset_regs(s, pkt_len, strict_vni), 1) :
  __l_vxlan_do(reset_regs(s, pkt_len, strict_vni), strict_vni,
    r(s, 0), r(s, 1), r(s, 2), r(s, 3), be24(s, 4), r(s, 7));

// ---------------------------------------------------------------------------
// Geneve (RFC 8926) parser & verifier
// ---------------------------------------------------------------------------
fn gnv_known_class(cls:int) -> int =
  (cls == 263 || cls == 258 || cls == 264) ? 1 : 0;

fn __l_gnv_opt_advance(s:ints, next_pos:int, opt_cnt:int, otype:int) -> ints =
  w(w(w(s, 1012, next_pos), 1014, opt_cnt + 1),
    1022, (otype & 128) != 0 ? 1 : r(s, 1022));

fn __l_gnv_opt_do(s:ints, pos:int, opt_end:int, cls:int, otype:int, b3:int, opt_cnt:int) -> ints =
  let res_bits = b3 & 224 in
  let data_len = (b3 & 31) * 4 in
  let tlv_len = 4 + data_len in
  let is_crit = (otype & 128) != 0 ? 1 : 0 in
  res_bits != 0 ? set_err(s, 15) :
  pos + tlv_len > opt_end ? set_err(s, 14) :
  (is_crit == 1 && gnv_known_class(cls) == 0) ? set_err(s, 16) :
  __l_gnv_opt_advance(s, pos + tlv_len, opt_cnt, otype);

fn __l_gnv_opt_body(s:ints, pos:int, opt_end:int, ok:int) -> ints =
  (ok == 0 || pos >= opt_end) ? s :
  pos + 4 > opt_end ? set_err(s, 14) :
  __l_gnv_opt_do(s, pos, opt_end, be16(s, pos), r(s, pos + 2), r(s, pos + 3), r(s, 1014));

fn gnv_opt_step(s:ints, _i:int) -> ints =
  __l_gnv_opt_body(s, r(s, 1012), r(s, 1013), r(s, 1000));

fn __l_gnv_do(s:ints, pkt_len:int, strict_vni:int, b0:int, b1:int, proto:int, vni:int, b7:int) -> ints =
  let ver = b0 / 64 in
  let opt_len = b0 & 63 in
  let opt_bytes = opt_len * 4 in
  let hlen = 8 + opt_bytes in
  let obit = (b1 & 128) != 0 ? 1 : 0 in
  let cbit = (b1 & 64) != 0 ? 1 : 0 in
  ver != 0 ? set_err(s, 10) :
  ((b1 & 63) != 0 || b7 != 0) ? set_err(s, 11) :
  proto_allowed(proto) == 0 ? set_err(s, 12) :
  (strict_vni == 1 && vni == 0) ? set_err(s, 13) :
  pkt_len < hlen ? set_err(s, 1) :
  iterate(gnv_opt_step, 16,
    w(w(w(w(w(w(w(w(s, 1002, hlen), 1003, proto), 1004, vni), 1005, b0), 1006, b1),
      1012, 8), 1013, hlen), 1021, obit));

fn validate_geneve(s:ints, pkt_len:int, strict_vni:int) -> ints =
  pkt_len < 8 ? set_err(reset_regs(s, pkt_len, strict_vni), 1) :
  __l_gnv_do(reset_regs(s, pkt_len, strict_vni), pkt_len, strict_vni,
    r(s, 0), r(s, 1), be16(s, 2), be24(s, 4), r(s, 7));

// ---------------------------------------------------------------------------
// Check recording helpers (strict single-use linear threading)
// ---------------------------------------------------------------------------
fn __l_cvr(s:ints, idx:int) -> ints =
  rec(s, idx, (r(s, 1000) == 1 && r(s, 1001) == 0) ? 1 : 0);

fn __l_cer(s:ints, idx:int, exp_err:int) -> ints =
  rec(s, idx, (r(s, 1000) == 0 && r(s, 1001) == exp_err) ? 1 : 0);

fn __l_sverr(s:ints, slot:int, exp_err:int) -> ints =
  w(s, slot, (r(s, 1000) == 0 && r(s, 1001) == exp_err) ? 1 : 0);

fn gre_ok_rec(s:ints, idx:int, n:int) -> ints =
  __l_cvr(validate_gre(s, n), idx);

fn gre_err_rec(s:ints, idx:int, n:int, exp_err:int) -> ints =
  __l_cer(validate_gre(s, n), idx, exp_err);

fn gre_sverr(s:ints, slot:int, n:int, exp_err:int) -> ints =
  __l_sverr(validate_gre(s, n), slot, exp_err);

fn vx_ok_rec(s:ints, idx:int, n:int, sv:int) -> ints =
  __l_cvr(validate_vxlan(s, n, sv), idx);

fn vx_err_rec(s:ints, idx:int, n:int, sv:int, exp_err:int) -> ints =
  __l_cer(validate_vxlan(s, n, sv), idx, exp_err);

fn vx_sverr(s:ints, slot:int, n:int, sv:int, exp_err:int) -> ints =
  __l_sverr(validate_vxlan(s, n, sv), slot, exp_err);

fn gnv_ok_rec(s:ints, idx:int, n:int, sv:int) -> ints =
  __l_cvr(validate_geneve(s, n, sv), idx);

fn gnv_err_rec(s:ints, idx:int, n:int, sv:int, exp_err:int) -> ints =
  __l_cer(validate_geneve(s, n, sv), idx, exp_err);

fn gnv_sverr(s:ints, slot:int, n:int, sv:int, exp_err:int) -> ints =
  __l_sverr(validate_geneve(s, n, sv), slot, exp_err);

fn rec_and2(s:ints, idx:int) -> ints =
  rec(s, idx, (r(s, 1100) == 1 && r(s, 1101) == 1) ? 1 : 0);

fn rec_and3(s:ints, idx:int) -> ints =
  rec(s, idx, (r(s, 1100) == 1 && r(s, 1101) == 1 && r(s, 1102) == 1) ? 1 : 0);

// ---------------------------------------------------------------------------
// 42-check deterministic gate
// ---------------------------------------------------------------------------
fn __l_gre6_chk(s:ints) -> ints =
  rec(s, 6, (r(s, 1000) == 1 && r(s, 1002) == 12 && r(s, 1007) == 4660 && r(s, 1008) == 22136 && r(s, 1009) == 39612 && r(s, 1010) == 57072) ? 1 : 0);

fn run_gre_1(s:ints) -> ints =
  // 1. Basic GRE IPv4 (0x0800), 4B header
  let c1 = gre_ok_rec(put4(s, 0, 0, 0, 8, 0), 1, 4) in
  // 2. Basic GRE IPv6 (0x86DD), 4B header
  let c2 = gre_ok_rec(put4(c1, 0, 0, 0, 134, 221), 2, 4) in
  // 3. Basic GRE TEB (0x6558), 4B header
  let c3 = gre_ok_rec(put4(c2, 0, 0, 0, 101, 88), 3, 4) in
  // 4. Reject truncated GRE (< 4B)
  let c4 = gre_err_rec(put4(c3, 0, 0, 0, 8, 0), 4, 3, 1) in
  // 5. GRE with K=1 (Key=0x12345678), 8B header
  let c5 = gre_ok_rec(put8(c4, 0, 32, 0, 8, 0, 18, 52, 86, 120), 5, 8) in
  // 6. GRE with K=1 + S=1 (Key=0x12345678, Seq=0x9abcdef0), 12B header exact extraction
  let c6 = __l_gre6_chk(validate_gre(put4(put8(c5, 0, 48, 0, 8, 0, 18, 52, 86, 120), 8, 154, 188, 222, 240), 12)) in
  // 7. GRE with C=1 valid RFC 1071 checksum: 80 00 08 00 77 ff 00 00 (sum=0x8000+0x0800+0x77ff=0xffff)
  gre_ok_rec(put8(c6, 0, 128, 0, 8, 0, 119, 255, 0, 0), 7, 8);

fn run_gre_2(s:ints) -> ints =
  // 8. GRE with C=1 invalid checksum
  let c8 = gre_err_rec(put8(s, 0, 128, 0, 8, 0, 119, 254, 0, 0), 8, 8, 6) in
  // 9. GRE with C=1 non-zero Reserved1
  let c9 = gre_err_rec(put8(c8, 0, 128, 0, 8, 0, 119, 254, 0, 1), 9, 8, 5) in
  // 10. GRE with C=1 + K=1 + S=1 truncated (12B < 16B)
  let c10 = gre_err_rec(put8(put4(c9, 0, 176, 0, 8, 0), 4, 0, 0, 0, 0, 0, 0, 0, 0), 10, 12, 1) in
  // 11. GRE with Version != 0 (ver=1, ver=7)
  let s11a = gre_sverr(put4(c10, 0, 0, 1, 8, 0), 1100, 4, 3) in
  let s11b = gre_sverr(put4(s11a, 0, 0, 7, 8, 0), 1101, 4, 3) in
  let c11 = rec_and2(s11b, 11) in
  // 12. GRE reserved bits set in byte 0 (R=0x40, Recur=0x01) & byte 1 (A=0x80)
  let s12a = gre_sverr(put4(c11, 0, 64, 0, 8, 0), 1100, 4, 2) in
  let s12b = gre_sverr(put4(s12a, 0, 1, 0, 8, 0), 1101, 4, 2) in
  let s12c = gre_sverr(put4(s12b, 0, 0, 128, 8, 0), 1102, 4, 2) in
  let c12 = rec_and3(s12c, 12) in
  // 13. GRE disallowed protocol type (0x0806 ARP, 0x8100 VLAN)
  let s13a = gre_sverr(put4(c12, 0, 0, 0, 8, 6), 1100, 4, 4) in
  let s13b = gre_sverr(put4(s13a, 0, 0, 0, 129, 0), 1101, 4, 4) in
  let c13 = rec_and2(s13b, 13) in
  // 14. GRE with C=1 + K=1 + S=1 valid 16B header (sum=0xb000+0x0800+0x47ff=0xffff)
  gre_ok_rec(put8(put8(c13, 0, 176, 0, 8, 0, 71, 255, 0, 0), 8, 0, 0, 0, 0, 0, 0, 0, 0), 14, 16);

fn __l_vx15_chk(s:ints) -> ints =
  rec(s, 15, (r(s, 1000) == 1 && r(s, 1002) == 8 && r(s, 1004) == 65793) ? 1 : 0);

fn __l_vx16_chk(s:ints) -> ints =
  rec(s, 16, (r(s, 1000) == 1 && r(s, 1004) == 16777215) ? 1 : 0);

fn run_vxlan(s:ints) -> ints =
  // 15. Valid VXLAN VNI=0x010101 (65793)
  let c15 = __l_vx15_chk(validate_vxlan(put8(s, 0, 8, 0, 0, 0, 1, 1, 1, 0), 8, 1)) in
  // 16. Valid VXLAN max VNI=0xFFFFFF (16777215)
  let c16 = __l_vx16_chk(validate_vxlan(put8(c15, 0, 8, 0, 0, 0, 255, 255, 255, 0), 8, 1)) in
  // 17. Reject truncated VXLAN (7B)
  let c17 = vx_err_rec(put8(c16, 0, 8, 0, 0, 0, 0, 0, 1, 0), 17, 7, 1, 1) in
  // 18. Reject I-flag=0 (flags=0x00)
  let c18 = vx_err_rec(put8(c17, 0, 0, 0, 0, 0, 0, 0, 1, 0), 18, 8, 1, 7) in
  // 19. Reject reserved bit set in flags (0x09, 0x88, 0xff)
  let s19a = vx_sverr(put8(c18, 0, 9, 0, 0, 0, 0, 0, 1, 0), 1100, 8, 1, 7) in
  let s19b = vx_sverr(put8(s19a, 0, 136, 0, 0, 0, 0, 0, 1, 0), 1101, 8, 1, 7) in
  let s19c = vx_sverr(put8(s19b, 0, 255, 0, 0, 0, 0, 0, 1, 0), 1102, 8, 1, 7) in
  let c19 = rec_and3(s19c, 19) in
  // 20. Reject non-zero reserved byte 1
  let c20 = vx_err_rec(put8(c19, 0, 8, 1, 0, 0, 0, 0, 1, 0), 20, 8, 1, 8) in
  // 21. Reject non-zero reserved byte 2
  let c21 = vx_err_rec(put8(c20, 0, 8, 0, 2, 0, 0, 0, 1, 0), 21, 8, 1, 8) in
  // 22. Reject non-zero reserved byte 3
  let c22 = vx_err_rec(put8(c21, 0, 8, 0, 0, 4, 0, 0, 1, 0), 22, 8, 1, 8) in
  // 23. Reject non-zero reserved byte 7
  let c23 = vx_err_rec(put8(c22, 0, 8, 0, 0, 0, 0, 0, 1, 1), 23, 8, 1, 8) in
  // 24. Strict reject VNI == 0
  let c24 = vx_err_rec(put8(c23, 0, 8, 0, 0, 0, 0, 0, 0, 0), 24, 8, 1, 9) in
  // 25. Non-strict accept VNI == 0
  let c25 = vx_ok_rec(put8(c24, 0, 8, 0, 0, 0, 0, 0, 0, 0), 25, 8, 0) in
  // 26. Valid VXLAN with trailing encapsulated payload (12B)
  let c26 = vx_ok_rec(put4(put8(c25, 0, 8, 0, 0, 0, 0, 1, 0, 0), 8, 255, 255, 255, 255), 26, 12, 1) in
  // 27. Reject empty VXLAN (0B)
  let c27 = vx_err_rec(c26, 27, 0, 1, 1) in
  // 28. Reject VXLAN with GPE flag 0x0c
  vx_err_rec(put8(c27, 0, 12, 0, 0, 0, 0, 0, 1, 0), 28, 8, 1, 7);

fn __l_gnv29_chk(s:ints) -> ints =
  rec(s, 29, (r(s, 1000) == 1 && r(s, 1002) == 8 && r(s, 1003) == 25944 && r(s, 1004) == 42) ? 1 : 0);

fn run_geneve_1(s:ints) -> ints =
  // 29. Valid Geneve base 8B header, TEB (0x6558), VNI=42
  let c29 = __l_gnv29_chk(validate_geneve(put8(s, 0, 0, 0, 101, 88, 0, 0, 42, 0), 8, 1)) in
  // 30. Valid Geneve IPv4 (0x0800) with O=1, C=1 (flags=0xc0)
  let c30 = gnv_ok_rec(put8(c29, 0, 0, 192, 8, 0, 0, 0, 1, 0), 30, 8, 1) in
  // 31. Reject truncated Geneve (7B)
  let c31 = gnv_err_rec(put8(c30, 0, 0, 0, 8, 0, 0, 0, 1, 0), 31, 7, 1, 1) in
  // 32. Reject Geneve Ver != 0 (0x40, 0xc0)
  let s32a = gnv_sverr(put8(c31, 0, 64, 0, 8, 0, 0, 0, 1, 0), 1100, 8, 1, 10) in
  let s32b = gnv_sverr(put8(s32a, 0, 192, 0, 8, 0, 0, 0, 1, 0), 1101, 8, 1, 10) in
  let c32 = rec_and2(s32b, 32) in
  // 33. Reject Geneve reserved bits in byte 1 (0x01, 0x3f) & byte 7 (0x01)
  let s33a = gnv_sverr(put8(c32, 0, 0, 1, 8, 0, 0, 0, 1, 0), 1100, 8, 1, 11) in
  let s33b = gnv_sverr(put8(s33a, 0, 0, 63, 8, 0, 0, 0, 1, 0), 1101, 8, 1, 11) in
  let s33c = gnv_sverr(put8(s33b, 0, 0, 0, 8, 0, 0, 0, 1, 1), 1102, 8, 1, 11) in
  let c33 = rec_and3(s33c, 33) in
  // 34. Reject Geneve disallowed protocol type (0x0806)
  let c34 = gnv_err_rec(put8(c33, 0, 0, 0, 8, 6, 0, 0, 1, 0), 34, 8, 1, 12) in
  // 35. Strict reject Geneve VNI == 0
  gnv_err_rec(put8(c34, 0, 0, 0, 8, 0, 0, 0, 0, 0), 35, 8, 1, 13);

fn run_geneve_2(s:ints) -> ints =
  // 36. Valid Geneve with 1 known critical option (class=0x0107, type=0x80, len=1 -> 8B TLV, opt_len=2 words)
  let c36 = gnv_ok_rec(put8(put8(s, 0, 2, 64, 101, 88, 0, 0, 1, 0), 8, 1, 7, 128, 1, 1, 2, 3, 4), 36, 16, 1) in
  // 37. Valid Geneve with 1 unknown NON-critical option (class=0x0999, type=0x01, len=0 -> 4B TLV, opt_len=1)
  let c37 = gnv_ok_rec(put4(put8(c36, 0, 1, 0, 101, 88, 0, 0, 1, 0), 8, 9, 153, 1, 0), 37, 12, 1) in
  // 38. Reject Geneve unknown CRITICAL option (class=0x0999, type=0x80, len=0)
  let c38 = gnv_err_rec(put4(put8(c37, 0, 1, 64, 101, 88, 0, 0, 1, 0), 8, 9, 153, 128, 0), 38, 12, 1, 16) in
  // 39. Reject Geneve option reserved bits set (b3=0x20, 0xe0)
  let s39a = gnv_sverr(put4(put8(c38, 0, 1, 0, 101, 88, 0, 0, 1, 0), 8, 1, 7, 1, 32), 1100, 12, 1, 15) in
  let s39b = gnv_sverr(put4(put8(s39a, 0, 1, 0, 101, 88, 0, 0, 1, 0), 8, 1, 7, 1, 224), 1101, 12, 1, 15) in
  let c39 = rec_and2(s39b, 39) in
  // 40. Reject Geneve opt_len exceeding packet length (opt_len=4 => 24B > 12B)
  let c40 = gnv_err_rec(put4(put8(c39, 0, 4, 0, 101, 88, 0, 0, 1, 0), 8, 1, 7, 1, 0), 40, 12, 1, 1) in
  // 41. Reject Geneve TLV data length overflowing opt_len (opt_len=1 => 4B, TLV claims len=1 => 8B)
  let c41 = gnv_err_rec(put4(put8(c40, 0, 1, 0, 101, 88, 0, 0, 1, 0), 8, 1, 7, 1, 1), 41, 12, 1, 14) in
  // 42. Valid Geneve IPv6 (0x86DD) with 2 options (known crit + unknown non-crit)
  gnv_ok_rec(
    put4(put8(put8(c41, 0, 3, 64, 134, 221, 0, 0, 77, 0), 8, 1, 2, 128, 1, 10, 20, 30, 40), 16, 9, 153, 5, 0),
    42, 20, 1);

fn group_ok_step(s:ints, i:int, base:int, slot:int) -> ints =
  r(s, base + i) == 1 ? s : w(s, slot, 0);

fn __l_main_finish(s:ints, passed:int, total:int) -> ints =
  w(w(s, 7936, (passed == 42 && total == 42) ? 1 : 0), 7943, 1414415687);

fn __l_main_end(s:ints) -> ints =
  __l_main_finish(s, r(s, 7937), r(s, 7938));

fn main(s:ints) -> ints =
  __l_main_end(
    iterate(group_ok_step, 14,
      w(iterate(group_ok_step, 14,
        w(iterate(group_ok_step, 14,
          w(run_geneve_2(run_geneve_1(run_vxlan(run_gre_2(run_gre_1(w(w(w(s, 7937, 0), 7938, 0), 7939, 0)))))),
            7940, 1),
          7944, 7940),
          7941, 1),
        7958, 7941),
        7942, 1),
      7972, 7942));
