// Standalone Pure-GS Zero-Libc RFC 5798 VRRPv3 & RFC 5880 BFD Guard
// Subsystem: selfhost-pure-gs/integrations/vrrp-bfd-pure-gs/vrrp_bfd_pure_gs_gate.{gs,elf}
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

fn u32_is_zero(s:ints, p:int) -> int =
  ((r(s, p) & 255) == 0 && (r(s, p + 1) & 255) == 0 &&
   (r(s, p + 2) & 255) == 0 && (r(s, p + 3) & 255) == 0) ? 1 : 0;

// ---------------------------------------------------------------------------
// Arena layout (8192 i32 words):
//   0..511      BUF packet byte buffer
//   512..575    PH pseudo-header byte buffer (IPv4=12B, IPv6=40B)
//   7000..7039  STATE:
//     7000 = err
//     7001 = csum_acc
//     7002 = tmp_err_save
//   7936..7985  Gate summary + 42 per-check flags:
//     7936 = ok (1/0)
//     7937 = passed (42)
//     7938 = total (42)
//     7939 = last_fail_id (0)
//     7940 = vrrp_ok (1)
//     7941 = bfd_ok (1)
//     7942 = e2e_ok (1)
//     7943 = magic 0x56525250 ("VRRP" = 1448235600)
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
// RFC 1071 ones'-complement 16-bit checksum (sum into slot 7001)
// ---------------------------------------------------------------------------
fn csum_word_step(s:ints, i:int, base:int) -> ints =
  let wd = rd_u16be(s, base + i * 2) in
  w(s, 7001, r(s, 7001) + wd);

fn csum_fold(x:int) -> int =
  let f1 = (x & 65535) + (x >> 16) in
  (f1 & 65535) + (f1 >> 16);

fn csum_add_range(s:ints, base:int, len:int) -> ints =
  iterate(csum_word_step, len / 2, s, base);

fn vrrp_csum_compute(s:ints, ph_off:int, ph_len:int, pkt_off:int, pkt_len:int) -> ints =
  let s0 = w(s, 7001, 0) in
  let s1 = csum_add_range(s0, ph_off, ph_len) in
  csum_add_range(s1, pkt_off, pkt_len);

fn vrrp_sign(s:ints, ph_off:int, ph_len:int, pkt_off:int, pkt_len:int) -> ints =
  let s0 = w_u16be(s, pkt_off + 6, 0) in
  let s1 = vrrp_csum_compute(s0, ph_off, ph_len, pkt_off, pkt_len) in
  let ck = (csum_fold(r(s1, 7001)) ^ 65535) & 65535 in
  w_u16be(s1, pkt_off + 6, ck);

// ---------------------------------------------------------------------------
// RFC 5798 VRRPv3 validator
// Errors:
//   1  = avail < 8
//   2  = version != 3
//   3  = type != 1 (ADVERTISEMENT)
//   4  = VRID == 0
//   5  = priority == 255 spoofed owner rejected (allow_owner == 0)
//   6  = Count IPvX Addrs == 0 or > 16
//   7  = exact packet length mismatch (8 + 4*count / 8 + 16*count)
//   8  = reserved nibble != 0
//   9  = MaxAdverInt == 0
//   10 = RFC 1071 ones'-complement checksum mismatch
// ---------------------------------------------------------------------------
fn __l_vrrp_chk_csum(s:ints) -> ints =
  (csum_fold(r(s, 7001)) == 65535) ? w(s, 7000, 0) : w(s, 7000, 10);

fn __l_vrrp_fields(s:ints, ph_off:int, ph_len:int, off:int, avail:int, is_v6:int, allow_owner:int) -> ints =
  let b0 = r(s, off) & 255 in
  let ver = (b0 >> 4) & 15 in
  let typ = b0 & 15 in
  let vrid = r(s, off + 1) & 255 in
  let prio = r(s, off + 2) & 255 in
  let cnt = r(s, off + 3) & 255 in
  let b4 = r(s, off + 4) & 255 in
  let rsvd = (b4 >> 4) & 15 in
  let max_adv = ((b4 & 15) << 8) | (r(s, off + 5) & 255) in
  let exp_len = (is_v6 != 0) ? (8 + cnt * 16) : (8 + cnt * 4) in
  (ver != 3) ? w(s, 7000, 2) :
  ((typ != 1) ? w(s, 7000, 3) :
  ((vrid == 0) ? w(s, 7000, 4) :
  ((allow_owner == 0 && prio == 255) ? w(s, 7000, 5) :
  ((cnt == 0 || cnt > 16) ? w(s, 7000, 6) :
  ((avail != exp_len) ? w(s, 7000, 7) :
  ((rsvd != 0) ? w(s, 7000, 8) :
  ((max_adv == 0) ? w(s, 7000, 9) :
  __l_vrrp_chk_csum(vrrp_csum_compute(s, ph_off, ph_len, off, avail)))))))));

fn validate_vrrp(s:ints, ph_off:int, ph_len:int, off:int, avail:int, is_v6:int, allow_owner:int) -> ints =
  (avail < 8) ? w(s, 7000, 1) :
  __l_vrrp_fields(s, ph_off, ph_len, off, avail, is_v6, allow_owner);

// ---------------------------------------------------------------------------
// RFC 5880 BFD Control Packet validator (24 bytes)
// Errors:
//   20 = avail < 24
//   21 = version != 1
//   22 = Diag > 8
//   23 = reserved M bit set (flags & 1)
//   24 = invalid flags: P (0x20) and F (0x10) set together
//   25 = DetectMult == 0
//   26 = Length != 24
//   27 = MyDiscriminator == 0
//   28 = YourDiscriminator == 0 when Sta in {Init(2), Up(3)} (strict)
//   29 = DesiredMinTX == 0 when active (Sta != AdminDown(0))
//   30 = RequiredMinRX == 0 when Sta == Up(3) (strict)
// ---------------------------------------------------------------------------
fn __l_bfd_fields(s:ints, off:int, strict:int) -> ints =
  let b0 = r(s, off) & 255 in
  let ver = (b0 >> 5) & 7 in
  let diag = b0 & 31 in
  let b1 = r(s, off + 1) & 255 in
  let sta = (b1 >> 6) & 3 in
  let flags = b1 & 63 in
  let dmult = r(s, off + 2) & 255 in
  let blen = r(s, off + 3) & 255 in
  (ver != 1) ? w(s, 7000, 21) :
  ((diag > 8) ? w(s, 7000, 22) :
  (((flags & 1) != 0) ? w(s, 7000, 23) :
  (((flags & 48) == 48) ? w(s, 7000, 24) :
  ((dmult == 0) ? w(s, 7000, 25) :
  ((blen != 24) ? w(s, 7000, 26) :
  ((u32_is_zero(s, off + 4) != 0) ? w(s, 7000, 27) :
  ((strict != 0 && sta >= 2 && u32_is_zero(s, off + 8) != 0) ? w(s, 7000, 28) :
  ((sta != 0 && u32_is_zero(s, off + 12) != 0) ? w(s, 7000, 29) :
  ((strict != 0 && sta == 3 && u32_is_zero(s, off + 16) != 0) ? w(s, 7000, 30) :
  w(s, 7000, 0))))))))));

fn validate_bfd(s:ints, off:int, avail:int, strict:int) -> ints =
  (avail < 24) ? w(s, 7000, 20) :
  __l_bfd_fields(s, off, strict);

// ---------------------------------------------------------------------------
// Builders
// ---------------------------------------------------------------------------
// IPv4 pseudo-header (12B at 512): src 192.0.2.1, dst 224.0.0.18, zero=0, proto=112, len
fn build_ph_v4(s:ints, vrrp_len:int) -> ints =
  w_u16be(w2(w4(w4(s, 512, 192, 0, 2, 1), 516, 224, 0, 0, 18), 520, 0, 112), 522, vrrp_len);

// IPv6 pseudo-header (40B at 512): src fe80::1, dst ff02::12, u32 len, 0,0,0, next=112
fn build_ph_v6(s:ints, vrrp_len:int) -> ints =
  let s0 = zero_range(s, 512, 40) in
  let s1 = w2(w(s0, 512, 254), 513, 128, 1) in
  let s2 = w(w(w2(s1, 528, 255, 2), 543, 18), 551, 112) in
  w_u16be(s2, 546, vrrp_len);

fn build_vrrp_v4(s:ints, vrid:int, prio:int, cnt:int, max_adv:int) -> ints =
  let plen = 8 + cnt * 4 in
  let s0 = build_ph_v4(zero_range(s, 0, plen), plen) in
  let s1 = w4(s0, 0, 49, vrid, prio, cnt) in
  let s2 = w_u16be(s1, 4, max_adv) in
  let s3 = w4(s2, 8, 192, 0, 2, 10) in
  vrrp_sign(s3, 512, 12, 0, plen);

fn build_vrrp_v6(s:ints, vrid:int, prio:int, cnt:int, max_adv:int) -> ints =
  let plen = 8 + cnt * 16 in
  let s0 = build_ph_v6(zero_range(s, 0, plen), plen) in
  let s1 = w4(s0, 0, 49, vrid, prio, cnt) in
  let s2 = w_u16be(s1, 4, max_adv) in
  let s3 = w2(w(s2, 8, 254), 9, 128, 10) in
  vrrp_sign(s3, 512, 40, 0, plen);

fn build_bfd(s:ints, ver:int, diag:int, sta:int, flags:int, dmult:int, blen:int, myd:int, yourd:int, mintx:int, minrx:int) -> ints =
  let s0 = zero_range(s, 0, 24) in
  let s1 = w4(s0, 0, ((ver & 7) << 5) | (diag & 31), ((sta & 3) << 6) | (flags & 63), dmult, blen) in
  let s2 = w(s1, 7, myd) in
  let s3 = w(s2, 11, yourd) in
  let s4 = w(s3, 15, mintx) in
  w(s4, 19, minrx);

// ---------------------------------------------------------------------------
// Tests 1..42
// ---------------------------------------------------------------------------
fn tests_1_18(s:ints) -> ints =
  // 1..18: VRRPv3 RFC 5798 IPv4 & IPv6 + RFC 1071 checksum
  let s1  = chk_err(validate_vrrp(build_vrrp_v4(s,   1, 100, 1, 100), 512, 12, 0, 12, 0, 0), 1, 0) in
  let s2  = chk_err(validate_vrrp(build_vrrp_v4(s1, 255, 200, 2, 50), 512, 12, 0, 16, 0, 0), 2, 0) in
  let s3  = chk_err(validate_vrrp(build_vrrp_v6(s2,  10, 150, 1, 100), 512, 40, 0, 24, 1, 0), 3, 0) in
  let s4  = chk_err(validate_vrrp(build_vrrp_v6(s3,  10, 150, 2, 100), 512, 40, 0, 40, 1, 0), 4, 0) in
  // 5: allow priority 255 when allow_owner == 1
  let s5  = chk_err(validate_vrrp(build_vrrp_v4(s4,  1, 255, 1, 100), 512, 12, 0, 12, 0, 1), 5, 0) in
  // 6: reject avail < 8 -> ERR 1
  let s6  = chk_err(validate_vrrp(build_vrrp_v4(s5,  1, 100, 1, 100), 512, 12, 0, 7, 0, 0), 6, 1) in
  // 7: reject ver=2 (VRRPv2 downgrade) -> ERR 2
  let s7  = chk_err(validate_vrrp(w(build_vrrp_v4(s6, 1, 100, 1, 100), 0, 33), 512, 12, 0, 12, 0, 0), 7, 2) in
  // 8: reject type=2 -> ERR 3
  let s8  = chk_err(validate_vrrp(w(build_vrrp_v4(s7, 1, 100, 1, 100), 0, 50), 512, 12, 0, 12, 0, 0), 8, 3) in
  // 9: reject VRID=0 -> ERR 4
  let s9  = chk_err(validate_vrrp(build_vrrp_v4(s8, 0, 100, 1, 100), 512, 12, 0, 12, 0, 0), 9, 4) in
  // 10: reject spoofed priority=255 when allow_owner=0 -> ERR 5
  let s10 = chk_err(validate_vrrp(build_vrrp_v4(s9, 1, 255, 1, 100), 512, 12, 0, 12, 0, 0), 10, 5) in
  // 11: reject count=0 -> ERR 6
  let s11 = chk_err(validate_vrrp(build_vrrp_v4(s10, 1, 100, 0, 100), 512, 12, 0, 8, 0, 0), 11, 6) in
  // 12: reject count=17 (> 16) -> ERR 6
  let s12 = chk_err(validate_vrrp(w(build_vrrp_v4(s11, 1, 100, 1, 100), 3, 17), 512, 12, 0, 12, 0, 0), 12, 6) in
  // 13: reject IPv4 length mismatch (avail=14 != 12) -> ERR 7
  let s13 = chk_err(validate_vrrp(build_vrrp_v4(s12, 1, 100, 1, 100), 512, 12, 0, 14, 0, 0), 13, 7) in
  // 14: reject IPv6 length mismatch (avail=20 != 24) -> ERR 7
  let s14 = chk_err(validate_vrrp(build_vrrp_v6(s13, 10, 150, 1, 100), 512, 40, 0, 20, 1, 0), 14, 7) in
  // 15: reject reserved nibble != 0 -> ERR 8
  let s15 = chk_err(validate_vrrp(w(build_vrrp_v4(s14, 1, 100, 1, 100), 4, 16), 512, 12, 0, 12, 0, 0), 15, 8) in
  // 16: reject MaxAdverInt == 0 -> ERR 9
  let s16 = chk_err(validate_vrrp(build_vrrp_v4(s15, 1, 100, 1, 0), 512, 12, 0, 12, 0, 0), 16, 9) in
  // 17: reject tampered IPv4 payload (checksum mismatch) -> ERR 10
  let s17 = chk_err(validate_vrrp(w(build_vrrp_v4(s16, 1, 100, 1, 100), 11, 99), 512, 12, 0, 12, 0, 0), 17, 10) in
  // 18: reject tampered IPv6 payload (checksum mismatch) -> ERR 10
  chk_err(validate_vrrp(w(build_vrrp_v6(s17, 10, 150, 1, 100), 23, 77), 512, 40, 0, 24, 1, 0), 18, 10);

fn tests_19_38(s:ints) -> ints =
  // 19..38: BFD RFC 5880 control packet
  let s19 = chk_err(validate_bfd(build_bfd(s,   1, 0, 3,  0, 3, 24, 1, 2, 100, 100), 0, 24, 1), 19, 0) in
  let s20 = chk_err(validate_bfd(build_bfd(s19, 1, 0, 1,  0, 3, 24, 1, 0, 100, 100), 0, 24, 1), 20, 0) in
  let s21 = chk_err(validate_bfd(build_bfd(s20, 1, 0, 2, 32, 3, 24, 1, 2, 100, 100), 0, 24, 1), 21, 0) in
  let s22 = chk_err(validate_bfd(build_bfd(s21, 1, 0, 3, 16, 3, 24, 1, 2, 100, 100), 0, 24, 1), 22, 0) in
  let s23 = chk_err(validate_bfd(build_bfd(s22, 1, 8, 0,  0, 3, 24, 1, 0,   0,   0), 0, 24, 1), 23, 0) in
  // 24: reject avail < 24 -> ERR 20
  let s24 = chk_err(validate_bfd(build_bfd(s23, 1, 0, 3,  0, 3, 24, 1, 2, 100, 100), 0, 23, 1), 24, 20) in
  // 25: reject ver=0 -> ERR 21
  let s25 = chk_err(validate_bfd(build_bfd(s24, 0, 0, 3,  0, 3, 24, 1, 2, 100, 100), 0, 24, 1), 25, 21) in
  // 26: reject ver=2 -> ERR 21
  let s26 = chk_err(validate_bfd(build_bfd(s25, 2, 0, 3,  0, 3, 24, 1, 2, 100, 100), 0, 24, 1), 26, 21) in
  // 27: reject Diag=9 (> 8) -> ERR 22
  let s27 = chk_err(validate_bfd(build_bfd(s26, 1, 9, 3,  0, 3, 24, 1, 2, 100, 100), 0, 24, 1), 27, 22) in
  // 28: reject reserved M bit (flags & 1) -> ERR 23
  let s28 = chk_err(validate_bfd(build_bfd(s27, 1, 0, 3,  1, 3, 24, 1, 2, 100, 100), 0, 24, 1), 28, 23) in
  // 29: reject P + F flags set together (48) -> ERR 24
  let s29 = chk_err(validate_bfd(build_bfd(s28, 1, 0, 3, 48, 3, 24, 1, 2, 100, 100), 0, 24, 1), 29, 24) in
  // 30: reject DetectMult == 0 -> ERR 25
  let s30 = chk_err(validate_bfd(build_bfd(s29, 1, 0, 3,  0, 0, 24, 1, 2, 100, 100), 0, 24, 1), 30, 25) in
  // 31: reject length=20 (!= 24) -> ERR 26
  let s31 = chk_err(validate_bfd(build_bfd(s30, 1, 0, 3,  0, 3, 20, 1, 2, 100, 100), 0, 24, 1), 31, 26) in
  // 32: reject length=28 (!= 24) -> ERR 26
  let s32 = chk_err(validate_bfd(build_bfd(s31, 1, 0, 3,  0, 3, 28, 1, 2, 100, 100), 0, 24, 1), 32, 26) in
  // 33: reject MyDiscriminator == 0 -> ERR 27
  let s33 = chk_err(validate_bfd(build_bfd(s32, 1, 0, 3,  0, 3, 24, 0, 2, 100, 100), 0, 24, 1), 33, 27) in
  // 34: reject YourDiscriminator == 0 when Up (strict=1) -> ERR 28
  let s34 = chk_err(validate_bfd(build_bfd(s33, 1, 0, 3,  0, 3, 24, 1, 0, 100, 100), 0, 24, 1), 34, 28) in
  // 35: reject YourDiscriminator == 0 when Init (strict=1) -> ERR 28
  let s35 = chk_err(validate_bfd(build_bfd(s34, 1, 0, 2,  0, 3, 24, 1, 0, 100, 100), 0, 24, 1), 35, 28) in
  // 36: reject DesiredMinTX == 0 when active Down -> ERR 29
  let s36 = chk_err(validate_bfd(build_bfd(s35, 1, 0, 1,  0, 3, 24, 1, 0,   0, 100), 0, 24, 1), 36, 29) in
  // 37: reject RequiredMinRX == 0 when Up (strict=1) -> ERR 30
  let s37 = chk_err(validate_bfd(build_bfd(s36, 1, 0, 3,  0, 3, 24, 1, 2, 100,   0), 0, 24, 1), 37, 30) in
  // 38: allow RequiredMinRX == 0 in permissive mode (strict=0)
  chk_err(validate_bfd(build_bfd(s37, 1, 0, 3,  0, 3, 24, 1, 2, 100,   0), 0, 24, 0), 38, 0);

fn __l_save_7002(s:ints) -> ints = w(s, 7002, r(s, 7000));
fn __l_chk_t42(s:ints) -> ints =
  rec(s, 42, (r(s, 7002) == 0 && r(s, 7000) == 24) ? 1 : 0);

fn tests_39_42(s:ints) -> ints =
  // 39: valid VRRPv3 IPv4 with 4 VIPs (8 + 16 = 24B)
  let s39 = chk_err(validate_vrrp(build_vrrp_v4(s, 42, 120, 4, 100), 512, 12, 0, 24, 0, 0), 39, 0) in
  // 40: valid VRRPv3 priority 0 (shutdown advertisement)
  let s40 = chk_err(validate_vrrp(build_vrrp_v4(s39, 42, 0, 1, 100), 512, 12, 0, 12, 0, 0), 40, 0) in
  // 41: valid BFD with C+A+D flags (14) and valid non-zero timers
  let s41 = chk_err(validate_bfd(build_bfd(s40, 1, 3, 3, 14, 5, 24, 9, 7, 50, 50), 0, 24, 1), 41, 0) in
  // 42: combined VRRPv3 IPv6 OK + BFD P+F tamper fail-closed (ERR 24)
  let s42a = __l_save_7002(validate_vrrp(build_vrrp_v6(s41, 7, 180, 1, 200), 512, 40, 0, 24, 1, 0)) in
  __l_chk_t42(validate_bfd(build_bfd(s42a, 1, 0, 3, 48, 3, 24, 1, 2, 100, 100), 0, 24, 1));

fn finalize(s:ints) -> ints =
  let passed = r(s, 7937) in
  let total = r(s, 7938) in
  let ok = (passed == 42 && total == 42) ? 1 : 0 in
  // 0x56525250 = "VRRP" = 1448235600
  w(w(w(w(w(s, 7936, ok), 7940, ok), 7941, ok), 7942, ok), 7943, 1448235600);

fn main(s:ints) -> ints =
  finalize(tests_39_42(tests_19_38(tests_1_18(zero_range(s, 7936, 64)))));
