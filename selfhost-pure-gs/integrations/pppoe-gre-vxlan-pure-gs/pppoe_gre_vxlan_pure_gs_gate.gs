// Standalone Pure-GS Zero-Libc PPPoE / GRE / VXLAN Security Guard Gate
//
// Standards:
//   - PPPoE Discovery & Session: RFC 2516
//   - GRE Header & Key/Seq:      RFC 2784 / RFC 2890 + RFC 1071 checksum
//   - VXLAN 8-byte Header:       RFC 7348
//
// Region ABI: --geo 16384,0,0 --region-result
// Strict linear single-use s:ints (no recursion, iterate only, no bit-31 shifts).
// Does not modify std/, src/selfhost/, selfhost-pure-gs/gen/*.elf,
// l2tp-ppp-pure-gs/, or tunnel-encap-pure-gs/.
//
// Summary at s[16000..16007]:
//   s[16000] = overall_ok (1 = ALL PASS, 0 = FAIL)
//   s[16001] = checks_passed (42)
//   s[16002] = checks_total (42)
//   s[16003] = first_fail_id (0 = none)
//   s[16004] = pppoe_ok (1 = checks 1..14 PASS)
//   s[16005] = gre_ok (1 = checks 15..28 PASS)
//   s[16006] = vxlan_ok (1 = checks 29..42 PASS)
//   s[16007] = magic (1347110449 = 0x50475631 "PGV1")
//   s[4096..4137] = per-check PASS(1)/FAIL(0) flags (1..42)
//
// Error codes in s[2]:
//   0  = OK
//   1  = TRUNCATED
//   2  = BAD_VERSION_OR_TYPE
//   3  = BAD_CODE
//   4  = BAD_SESSION_ID
//   5  = LENGTH_MISMATCH
//   6  = BAD_TLV
//   7  = RESERVED_NONZERO
//   8  = BAD_PROTOCOL
//   9  = BAD_CHECKSUM
//   10 = MISSING_I_FLAG
//   11 = ZERO_VNI
//   12 = DOS_LIMIT

import std/binary

// ---- Core linear helpers ----

fn clr_step(s:ints, i:int, base:int) -> ints =
  ints_set(s, base + i, 0);

fn mem_clear(s:ints, base:int, n:int) -> ints =
  iterate(clr_step, n, s, base);

fn set_err(s:ints, code:int) -> ints =
  ints_set(ints_set(s, 0, 0), 2, code);

fn set_chk(s:ints, cid:int, ok:int) -> ints =
  ints_set(s, 4096 + cid - 1, ok);

fn w1(s:ints, b:int, i:int, v:int) -> ints =
  ints_set(s, b + i, v);

fn fill_step(s:ints, i:int, b:int, v:int) -> ints =
  ints_set(s, b + i, v);

fn u16be(s:ints, idx:int) -> int =
  (ints_get(s, idx, 0) * 256) + ints_get(s, idx + 1, 0);

fn u24be(s:ints, idx:int) -> int =
  (ints_get(s, idx, 0) * 65536) + (ints_get(s, idx + 1, 0) * 256) + ints_get(s, idx + 2, 0);

fn init_state(s:ints, kind:int) -> ints =
  ints_set(mem_clear(s, 0, 16), 1, kind);

// ---- RFC 1071 ones'-complement checksum over byte array ----

fn cks_word_step(s:ints, i:int, base:int, len:int) -> ints =
  let pos = i * 2 in
  pos >= len ? s :
  let hi = ints_get(s, base + pos, 0) in
  let lo = pos + 1 < len ? ints_get(s, base + pos + 1, 0) : 0 in
  let w = (hi * 256) + lo in
  ints_set(s, 9, ints_get(s, 9, 0) + w);

fn cks_fold16(x:int) -> int =
  let f1 = (x % 65536) + (x / 65536) in
  (f1 % 65536) + (f1 / 65536);

fn rfc1071_sum(s:ints, base:int, len:int) -> ints =
  let nwords = (len + 1) / 2 in
  iterate(cks_word_step, nwords, ints_set(s, 9, 0), base, len);

// ---- PPPoE RFC 2516 Validator ----

fn pppoe_code_ok(c:int) -> int =
  c == 0 || c == 9 || c == 7 || c == 25 || c == 101 || c == 167 ? 1 : 0;

fn pppoe_tlv_step_at(s:ints, base:int, endp:int) -> ints =
  let p = ints_get(s, 7, 0) in
  p == endp ? ints_set(s, 8, 1) :
  (p + 4 > endp ? set_err(s, 6) :
  let tag = u16be(s, base + p) in
  let tlen = u16be(s, base + p + 2) in
  tag == 0 ?
    (tlen != 0 ? set_err(s, 6) :
    (p + 4 != endp ? set_err(s, 6) :
    ints_set(ints_set(ints_set(s, 7, p + 4), 6, 1), 8, 1)))
  :
    (p + 4 + tlen > endp ? set_err(s, 6) :
    ints_set(ints_set(s, 7, p + 4 + tlen), 5, ints_get(s, 5, 0) + 1)));

fn pppoe_tlv_step(s:ints, i:int, base:int, endp:int) -> ints =
  ints_get(s, 2, 0) != 0 || ints_get(s, 8, 0) != 0 ? s :
  i >= 16 ? set_err(s, 12) :
  pppoe_tlv_step_at(s, base, endp);

fn pppoe_disc_finish(s:ints, endp:int) -> ints =
  ints_get(s, 2, 0) != 0 ? s :
  (ints_get(s, 7, 0) != endp ? set_err(s, 6) : ints_set(s, 0, 1));

fn pppoe_check_disc_tlvs(s:ints, base:int, plen:int) -> ints =
  let endp = 6 + plen in
  pppoe_disc_finish(iterate(pppoe_tlv_step, 17, ints_set(s, 7, 6), base, endp), endp);

fn pppoe_check_stage(s:ints, base:int, code:int, sid:int, plen:int) -> ints =
  code == 0 ?
    (sid == 0 || sid == 65535 ? set_err(s, 4) :
    (plen < 2 ? set_err(s, 5) : ints_set(s, 0, 1)))
  :
  ((code == 9 || code == 7 || code == 25) && sid != 0 ? set_err(s, 4) :
  ((code == 101 || code == 167) && sid == 65535 ? set_err(s, 4) :
  pppoe_check_disc_tlvs(s, base, plen)));

fn pppoe_validate_body(s:ints, base:int, flen:int) -> ints =
  let vt = ints_get(s, base, 0) in
  let ver = vt / 16 in
  let ptype = vt % 16 in
  ver != 1 || ptype != 1 ? set_err(s, 2) :
  let code = ints_get(s, base + 1, 0) in
  pppoe_code_ok(code) == 0 ? set_err(s, 3) :
  let sid = u16be(s, base + 2) in
  let plen = u16be(s, base + 4) in
  plen + 6 != flen ? set_err(s, 5) :
  pppoe_check_stage(ints_set(ints_set(s, 3, code), 4, sid), base, code, sid, plen);

fn pppoe_validate(s:ints, base:int, flen:int) -> ints =
  let s0 = init_state(s, 1) in
  flen < 6 ? set_err(s0, 1) :
  (flen > 1500 ? set_err(s0, 12) :
  pppoe_validate_body(s0, base, flen));

// ---- GRE RFC 2784 / 2890 Validator ----

fn gre_cks_finish(s:ints) -> ints =
  let sum = cks_fold16(ints_get(s, 9, 0)) in
  sum != 65535 ? set_err(s, 9) :
  ints_set(ints_set(s, 6, 1), 0, 1);

fn gre_check_cks_res(s:ints, base:int, flen:int, has_c:int) -> ints =
  has_c == 0 ? ints_set(s, 0, 1) :
  (u16be(s, base + 6) != 0 ? set_err(s, 7) :
  gre_cks_finish(rfc1071_sum(s, base, flen)));

fn gre_validate_body(s:ints, base:int, flen:int) -> ints =
  let b0 = ints_get(s, base, 0) in
  let b1 = ints_get(s, base + 1, 0) in
  // b0 bits: C=128, R=64(0), K=32, S=16, s=8(0), Recur=7(0) -> b0 & 0x4F == 0
  // b1 bits: Flags=248(0), Ver=7(0) -> b1 == 0
  (b0 & 79) != 0 || (b1 & 248) != 0 ? set_err(s, 7) :
  ((b1 & 7) != 0 ? set_err(s, 2) :
  let proto = u16be(s, base + 2) in
  proto == 0 ? set_err(s, 8) :
  let has_c = (b0 & 128) != 0 ? 1 : 0 in
  let has_k = (b0 & 32) != 0 ? 1 : 0 in
  let has_s = (b0 & 16) != 0 ? 1 : 0 in
  let hlen = 4 + (has_c * 4) + (has_k * 4) + (has_s * 4) in
  flen < hlen ? set_err(s, 1) :
  gre_check_cks_res(
    ints_set(ints_set(ints_set(s, 3, hlen), 4, proto), 5, (has_c * 4) + (has_k * 2) + has_s),
    base, flen, has_c));

fn gre_validate(s:ints, base:int, flen:int) -> ints =
  let s0 = init_state(s, 2) in
  flen < 4 ? set_err(s0, 1) :
  (flen > 1500 ? set_err(s0, 12) :
  gre_validate_body(s0, base, flen));

// ---- VXLAN RFC 7348 Validator ----

fn vxlan_validate_body(s:ints, base:int, flen:int, strict_vni:int) -> ints =
  let b0 = ints_get(s, base, 0) in
  let r1 = ints_get(s, base + 1, 0) in
  let r2 = ints_get(s, base + 2, 0) in
  let r3 = ints_get(s, base + 3, 0) in
  let r7 = ints_get(s, base + 7, 0) in
  (b0 & 8) == 0 ? set_err(s, 10) :
  ((b0 & 247) != 0 || r1 != 0 || r2 != 0 || r3 != 0 || r7 != 0 ? set_err(s, 7) :
  let vni = u24be(s, base + 4) in
  strict_vni == 1 && vni == 0 ? set_err(s, 11) :
  ints_set(ints_set(ints_set(ints_set(s, 3, b0), 4, vni), 5, flen), 0, 1));

fn vxlan_validate(s:ints, base:int, flen:int, strict_vni:int) -> ints =
  let s0 = init_state(s, 3) in
  flen != 8 ? set_err(s0, 5) :
  vxlan_validate_body(s0, base, flen, strict_vni);

// ---- Checks 1..14: PPPoE RFC 2516 ----

fn chk_01_run(s:ints) -> ints =
  set_chk(s, 1, ints_get(s, 0, 0) == 1 && ints_get(s, 3, 0) == 9 && ints_get(s, 5, 0) == 1 ? 1 : 0);
fn chk_01(s:ints) -> ints =
  // Valid PADI (code=0x09, sid=0, plen=4, Service-Name TLV len=0)
  let s0 = w1(w1(w1(w1(w1(w1(w1(w1(w1(w1(s, 200, 0, 17), 200, 1, 9), 200, 2, 0), 200, 3, 0), 200, 4, 0), 200, 5, 4), 200, 6, 1), 200, 7, 1), 200, 8, 0), 200, 9, 0) in
  chk_01_run(pppoe_validate(s0, 200, 10));

fn chk_02_run(s:ints) -> ints =
  set_chk(s, 2, ints_get(s, 0, 0) == 1 && ints_get(s, 3, 0) == 7 && ints_get(s, 5, 0) == 1 ? 1 : 0);
fn chk_02(s:ints) -> ints =
  // Valid PADO (code=0x07, sid=0, plen=6, AC-Name "ab")
  let s0 = w1(w1(w1(w1(w1(w1(w1(w1(w1(w1(w1(w1(s, 200, 0, 17), 200, 1, 7), 200, 2, 0), 200, 3, 0), 200, 4, 0), 200, 5, 6), 200, 6, 1), 200, 7, 2), 200, 8, 0), 200, 9, 2), 200, 10, 97), 200, 11, 98) in
  chk_02_run(pppoe_validate(s0, 200, 12));

fn chk_03_run(s:ints) -> ints =
  set_chk(s, 3, ints_get(s, 0, 0) == 1 && ints_get(s, 3, 0) == 25 && ints_get(s, 6, 0) == 1 ? 1 : 0);
fn chk_03(s:ints) -> ints =
  // Valid PADR (code=0x19, sid=0, plen=4, End-Of-List TLV)
  let s0 = w1(w1(w1(w1(w1(w1(w1(w1(w1(w1(s, 200, 0, 17), 200, 1, 25), 200, 2, 0), 200, 3, 0), 200, 4, 0), 200, 5, 4), 200, 6, 0), 200, 7, 0), 200, 8, 0), 200, 9, 0) in
  chk_03_run(pppoe_validate(s0, 200, 10));

fn chk_04_run(s:ints) -> ints =
  set_chk(s, 4, ints_get(s, 0, 0) == 1 && ints_get(s, 3, 0) == 101 && ints_get(s, 4, 0) == 258 ? 1 : 0);
fn chk_04(s:ints) -> ints =
  // Valid PADS (code=0x65, sid=0x0102=258, plen=0)
  let s0 = w1(w1(w1(w1(w1(w1(s, 200, 0, 17), 200, 1, 101), 200, 2, 1), 200, 3, 2), 200, 4, 0), 200, 5, 0) in
  chk_04_run(pppoe_validate(s0, 200, 6));

fn chk_05_run(s:ints) -> ints =
  set_chk(s, 5, ints_get(s, 0, 0) == 1 && ints_get(s, 3, 0) == 167 && ints_get(s, 4, 0) == 1 ? 1 : 0);
fn chk_05(s:ints) -> ints =
  // Valid PADT (code=0xA7, sid=1, plen=0)
  let s0 = w1(w1(w1(w1(w1(w1(s, 200, 0, 17), 200, 1, 167), 200, 2, 0), 200, 3, 1), 200, 4, 0), 200, 5, 0) in
  chk_05_run(pppoe_validate(s0, 200, 6));

fn chk_06_run(s:ints) -> ints =
  set_chk(s, 6, ints_get(s, 0, 0) == 1 && ints_get(s, 3, 0) == 0 && ints_get(s, 4, 0) == 100 ? 1 : 0);
fn chk_06(s:ints) -> ints =
  // Valid Session (code=0x00, sid=100, plen=2, IPv4 PPP proto 0x0021)
  let s0 = w1(w1(w1(w1(w1(w1(w1(w1(s, 200, 0, 17), 200, 1, 0), 200, 2, 0), 200, 3, 100), 200, 4, 0), 200, 5, 2), 200, 6, 0), 200, 7, 33) in
  chk_06_run(pppoe_validate(s0, 200, 8));

fn chk_07_run(s:ints) -> ints =
  set_chk(s, 7, ints_get(s, 0, 0) == 0 && ints_get(s, 2, 0) == 1 ? 1 : 0);
fn chk_07(s:ints) -> ints =
  // Reject truncated header (5 bytes)
  let s0 = w1(w1(w1(w1(w1(s, 200, 0, 17), 200, 1, 9), 200, 2, 0), 200, 3, 0), 200, 4, 0) in
  chk_07_run(pppoe_validate(s0, 200, 5));

fn chk_08_run(s:ints) -> ints =
  set_chk(s, 8, ints_get(s, 0, 0) == 0 && ints_get(s, 2, 0) == 2 ? 1 : 0);
fn chk_08(s:ints) -> ints =
  // Reject bad version (ver=2, type=1 -> 0x21=33)
  let s0 = w1(w1(w1(w1(w1(w1(s, 200, 0, 33), 200, 1, 9), 200, 2, 0), 200, 3, 0), 200, 4, 0), 200, 5, 0) in
  chk_08_run(pppoe_validate(s0, 200, 6));

fn chk_09_run(s:ints) -> ints =
  set_chk(s, 9, ints_get(s, 0, 0) == 0 && ints_get(s, 2, 0) == 2 ? 1 : 0);
fn chk_09(s:ints) -> ints =
  // Reject bad type (ver=1, type=2 -> 0x12=18)
  let s0 = w1(w1(w1(w1(w1(w1(s, 200, 0, 18), 200, 1, 9), 200, 2, 0), 200, 3, 0), 200, 4, 0), 200, 5, 0) in
  chk_09_run(pppoe_validate(s0, 200, 6));

fn chk_10_run(s:ints) -> ints =
  set_chk(s, 10, ints_get(s, 0, 0) == 0 && ints_get(s, 2, 0) == 3 ? 1 : 0);
fn chk_10(s:ints) -> ints =
  // Reject unknown code (0x55=85)
  let s0 = w1(w1(w1(w1(w1(w1(s, 200, 0, 17), 200, 1, 85), 200, 2, 0), 200, 3, 0), 200, 4, 0), 200, 5, 0) in
  chk_10_run(pppoe_validate(s0, 200, 6));

fn chk_11_run(s:ints) -> ints =
  set_chk(s, 11, ints_get(s, 0, 0) == 0 && ints_get(s, 2, 0) == 5 ? 1 : 0);
fn chk_11(s:ints) -> ints =
  // Reject payload_len mismatch (claims 10, actual 0)
  let s0 = w1(w1(w1(w1(w1(w1(s, 200, 0, 17), 200, 1, 9), 200, 2, 0), 200, 3, 0), 200, 4, 0), 200, 5, 10) in
  chk_11_run(pppoe_validate(s0, 200, 6));

fn chk_12_run(s:ints) -> ints =
  set_chk(s, 12, ints_get(s, 0, 0) == 0 && ints_get(s, 2, 0) == 4 ? 1 : 0);
fn chk_12(s:ints) -> ints =
  // Reject Session with session_id == 0
  let s0 = w1(w1(w1(w1(w1(w1(w1(w1(s, 200, 0, 17), 200, 1, 0), 200, 2, 0), 200, 3, 0), 200, 4, 0), 200, 5, 2), 200, 6, 0), 200, 7, 33) in
  chk_12_run(pppoe_validate(s0, 200, 8));

fn chk_13_run(s:ints) -> ints =
  set_chk(s, 13, ints_get(s, 0, 0) == 0 && ints_get(s, 2, 0) == 4 ? 1 : 0);
fn chk_13(s:ints) -> ints =
  // Reject PADI with nonzero session_id
  let s0 = w1(w1(w1(w1(w1(w1(s, 200, 0, 17), 200, 1, 9), 200, 2, 0), 200, 3, 5), 200, 4, 0), 200, 5, 0) in
  chk_13_run(pppoe_validate(s0, 200, 6));

fn chk_14_run(s:ints) -> ints =
  set_chk(s, 14, ints_get(s, 0, 0) == 0 && ints_get(s, 2, 0) == 6 ? 1 : 0);
fn chk_14(s:ints) -> ints =
  // Reject truncated TLV value (claims len=5, only 1 byte present)
  let s0 = w1(w1(w1(w1(w1(w1(w1(w1(w1(w1(w1(s, 200, 0, 17), 200, 1, 9), 200, 2, 0), 200, 3, 0), 200, 4, 0), 200, 5, 5), 200, 6, 1), 200, 7, 1), 200, 8, 0), 200, 9, 5), 200, 10, 65) in
  chk_14_run(pppoe_validate(s0, 200, 11));

// ---- Checks 15..28: GRE RFC 2784 / 2890 ----

fn chk_15_run(s:ints) -> ints =
  set_chk(s, 15, ints_get(s, 0, 0) == 1 && ints_get(s, 3, 0) == 4 && ints_get(s, 4, 0) == 2048 ? 1 : 0);
fn chk_15(s:ints) -> ints =
  // Valid minimal GRE IPv4 (0x00, 0x00, 0x08, 0x00)
  let s0 = w1(w1(w1(w1(s, 200, 0, 0), 200, 1, 0), 200, 2, 8), 200, 3, 0) in
  chk_15_run(gre_validate(s0, 200, 4));

fn chk_16_run(s:ints) -> ints =
  set_chk(s, 16, ints_get(s, 0, 0) == 1 && ints_get(s, 3, 0) == 8 && ints_get(s, 5, 0) == 2 ? 1 : 0);
fn chk_16(s:ints) -> ints =
  // Valid GRE with K=1 (0x20, 0x00, 0x08, 0x00, key=0x0000002A)
  let s0 = w1(w1(w1(w1(w1(w1(w1(w1(s, 200, 0, 32), 200, 1, 0), 200, 2, 8), 200, 3, 0), 200, 4, 0), 200, 5, 0), 200, 6, 0), 200, 7, 42) in
  chk_16_run(gre_validate(s0, 200, 8));

fn chk_17_run(s:ints) -> ints =
  set_chk(s, 17, ints_get(s, 0, 0) == 1 && ints_get(s, 3, 0) == 8 && ints_get(s, 5, 0) == 1 ? 1 : 0);
fn chk_17(s:ints) -> ints =
  // Valid GRE with S=1 (0x10, 0x00, 0x08, 0x00, seq=7)
  let s0 = w1(w1(w1(w1(w1(w1(w1(w1(s, 200, 0, 16), 200, 1, 0), 200, 2, 8), 200, 3, 0), 200, 4, 0), 200, 5, 0), 200, 6, 0), 200, 7, 7) in
  chk_17_run(gre_validate(s0, 200, 8));

fn chk_18_run(s:ints) -> ints =
  set_chk(s, 18, ints_get(s, 0, 0) == 1 && ints_get(s, 3, 0) == 12 && ints_get(s, 5, 0) == 3 ? 1 : 0);
fn chk_18(s:ints) -> ints =
  // Valid GRE with K=1,S=1 (0x30, 0x00, 0x86DD, key, seq)
  let s0 = iterate(fill_step, 12, s, 200, 0) in
  let s1 = w1(w1(w1(s0, 200, 0, 48), 200, 2, 134), 200, 3, 221) in
  chk_18_run(gre_validate(s1, 200, 12));

fn chk_19_run(s:ints) -> ints =
  set_chk(s, 19, ints_get(s, 0, 0) == 1 && ints_get(s, 3, 0) == 8 && ints_get(s, 6, 0) == 1 ? 1 : 0);
fn chk_19(s:ints) -> ints =
  // Valid GRE with C=1 (0x80, 0x00, 0x08, 0x00, cks=0x77FF, res=0x0000)
  // Words: 0x8000 + 0x0800 = 0x8800; ~0x8800 = 0x77FF (0x77=119, 0xFF=255)
  let s0 = w1(w1(w1(w1(w1(w1(w1(w1(s, 200, 0, 128), 200, 1, 0), 200, 2, 8), 200, 3, 0), 200, 4, 119), 200, 5, 255), 200, 6, 0), 200, 7, 0) in
  chk_19_run(gre_validate(s0, 200, 8));

fn chk_20_run(s:ints) -> ints =
  set_chk(s, 20, ints_get(s, 0, 0) == 1 && ints_get(s, 3, 0) == 16 && ints_get(s, 6, 0) == 1 ? 1 : 0);
fn chk_20(s:ints) -> ints =
  // Valid GRE with C=1,K=1,S=1 (0xB0, 0x00, 0x08, 0x00, cks, res=0, key=0, seq=0)
  // Words: 0xB000 + 0x0800 = 0xB800; ~0xB800 = 0x47FF (0x47=71, 0xFF=255)
  let s0 = iterate(fill_step, 16, s, 200, 0) in
  let s1 = w1(w1(w1(w1(s0, 200, 0, 176), 200, 2, 8), 200, 4, 71), 200, 5, 255) in
  chk_20_run(gre_validate(s1, 200, 16));

fn chk_21_run(s:ints) -> ints =
  set_chk(s, 21, ints_get(s, 0, 0) == 0 && ints_get(s, 2, 0) == 1 ? 1 : 0);
fn chk_21(s:ints) -> ints =
  // Reject truncated GRE (3 bytes)
  let s0 = w1(w1(w1(s, 200, 0, 0), 200, 1, 0), 200, 2, 8) in
  chk_21_run(gre_validate(s0, 200, 3));

fn chk_22_run(s:ints) -> ints =
  set_chk(s, 22, ints_get(s, 0, 0) == 0 && ints_get(s, 2, 0) == 2 ? 1 : 0);
fn chk_22(s:ints) -> ints =
  // Reject GRE ver=1
  let s0 = w1(w1(w1(w1(s, 200, 0, 0), 200, 1, 1), 200, 2, 8), 200, 3, 0) in
  chk_22_run(gre_validate(s0, 200, 4));

fn chk_23_run(s:ints) -> ints =
  set_chk(s, 23, ints_get(s, 0, 0) == 0 && ints_get(s, 2, 0) == 7 ? 1 : 0);
fn chk_23(s:ints) -> ints =
  // Reject GRE R bit set (0x40=64)
  let s0 = w1(w1(w1(w1(s, 200, 0, 64), 200, 1, 0), 200, 2, 8), 200, 3, 0) in
  chk_23_run(gre_validate(s0, 200, 4));

fn chk_24_run(s:ints) -> ints =
  set_chk(s, 24, ints_get(s, 0, 0) == 0 && ints_get(s, 2, 0) == 7 ? 1 : 0);
fn chk_24(s:ints) -> ints =
  // Reject GRE Recur bits set (0x01)
  let s0 = w1(w1(w1(w1(s, 200, 0, 1), 200, 1, 0), 200, 2, 8), 200, 3, 0) in
  chk_24_run(gre_validate(s0, 200, 4));

fn chk_25_run(s:ints) -> ints =
  set_chk(s, 25, ints_get(s, 0, 0) == 0 && ints_get(s, 2, 0) == 8 ? 1 : 0);
fn chk_25(s:ints) -> ints =
  // Reject GRE protocol_type == 0x0000
  let s0 = w1(w1(w1(w1(s, 200, 0, 0), 200, 1, 0), 200, 2, 0), 200, 3, 0) in
  chk_25_run(gre_validate(s0, 200, 4));

fn chk_26_run(s:ints) -> ints =
  set_chk(s, 26, ints_get(s, 0, 0) == 0 && ints_get(s, 2, 0) == 1 ? 1 : 0);
fn chk_26(s:ints) -> ints =
  // Reject GRE K=1 with only 4 bytes (missing key field)
  let s0 = w1(w1(w1(w1(s, 200, 0, 32), 200, 1, 0), 200, 2, 8), 200, 3, 0) in
  chk_26_run(gre_validate(s0, 200, 4));

fn chk_27_run(s:ints) -> ints =
  set_chk(s, 27, ints_get(s, 0, 0) == 0 && ints_get(s, 2, 0) == 7 ? 1 : 0);
fn chk_27(s:ints) -> ints =
  // Reject GRE C=1 with nonzero Reserved1 field
  let s0 = w1(w1(w1(w1(w1(w1(w1(w1(s, 200, 0, 128), 200, 1, 0), 200, 2, 8), 200, 3, 0), 200, 4, 119), 200, 5, 255), 200, 6, 0), 200, 7, 1) in
  chk_27_run(gre_validate(s0, 200, 8));

fn chk_28_run(s:ints) -> ints =
  set_chk(s, 28, ints_get(s, 0, 0) == 0 && ints_get(s, 2, 0) == 9 ? 1 : 0);
fn chk_28(s:ints) -> ints =
  // Reject GRE C=1 with bad checksum (0x77FE instead of 0x77FF)
  let s0 = w1(w1(w1(w1(w1(w1(w1(w1(s, 200, 0, 128), 200, 1, 0), 200, 2, 8), 200, 3, 0), 200, 4, 119), 200, 5, 254), 200, 6, 0), 200, 7, 0) in
  chk_28_run(gre_validate(s0, 200, 8));

// ---- Checks 29..42: VXLAN RFC 7348 ----

fn chk_29_run(s:ints) -> ints =
  set_chk(s, 29, ints_get(s, 0, 0) == 1 && ints_get(s, 4, 0) == 1 ? 1 : 0);
fn chk_29(s:ints) -> ints =
  // Valid VXLAN VNI=1
  let s0 = iterate(fill_step, 8, s, 200, 0) in
  let s1 = w1(w1(s0, 200, 0, 8), 200, 6, 1) in
  chk_29_run(vxlan_validate(s1, 200, 8, 1));

fn chk_30_run(s:ints) -> ints =
  set_chk(s, 30, ints_get(s, 0, 0) == 1 && ints_get(s, 4, 0) == 16777215 ? 1 : 0);
fn chk_30(s:ints) -> ints =
  // Valid VXLAN max 24-bit VNI=0xFFFFFF=16777215
  let s0 = iterate(fill_step, 8, s, 200, 0) in
  let s1 = w1(w1(w1(w1(s0, 200, 0, 8), 200, 4, 255), 200, 5, 255), 200, 6, 255) in
  chk_30_run(vxlan_validate(s1, 200, 8, 1));

fn chk_31_run(s:ints) -> ints =
  set_chk(s, 31, ints_get(s, 0, 0) == 1 && ints_get(s, 4, 0) == 66051 ? 1 : 0);
fn chk_31(s:ints) -> ints =
  // Valid VXLAN VNI=0x010203=66051
  let s0 = iterate(fill_step, 8, s, 200, 0) in
  let s1 = w1(w1(w1(w1(s0, 200, 0, 8), 200, 4, 1), 200, 5, 2), 200, 6, 3) in
  chk_31_run(vxlan_validate(s1, 200, 8, 1));

fn chk_32_run(s:ints) -> ints =
  set_chk(s, 32, ints_get(s, 0, 0) == 1 && ints_get(s, 4, 0) == 0 ? 1 : 0);
fn chk_32(s:ints) -> ints =
  // Valid VXLAN VNI=0 in non-strict mode
  let s0 = iterate(fill_step, 8, s, 200, 0) in
  let s1 = w1(s0, 200, 0, 8) in
  chk_32_run(vxlan_validate(s1, 200, 8, 0));

fn chk_33_run(s:ints) -> ints =
  set_chk(s, 33, ints_get(s, 0, 0) == 0 && ints_get(s, 2, 0) == 5 ? 1 : 0);
fn chk_33(s:ints) -> ints =
  // Reject VXLAN short (7 bytes)
  let s0 = w1(iterate(fill_step, 7, s, 200, 0), 200, 0, 8) in
  chk_33_run(vxlan_validate(s0, 200, 7, 1));

fn chk_34_run(s:ints) -> ints =
  set_chk(s, 34, ints_get(s, 0, 0) == 0 && ints_get(s, 2, 0) == 5 ? 1 : 0);
fn chk_34(s:ints) -> ints =
  // Reject VXLAN trailing byte (9 bytes)
  let s0 = w1(iterate(fill_step, 9, s, 200, 0), 200, 0, 8) in
  chk_34_run(vxlan_validate(s0, 200, 9, 1));

fn chk_35_run(s:ints) -> ints =
  set_chk(s, 35, ints_get(s, 0, 0) == 0 && ints_get(s, 2, 0) == 10 ? 1 : 0);
fn chk_35(s:ints) -> ints =
  // Reject VXLAN missing I flag (b0=0x00)
  let s0 = w1(iterate(fill_step, 8, s, 200, 0), 200, 6, 1) in
  chk_35_run(vxlan_validate(s0, 200, 8, 1));

fn chk_36_run(s:ints) -> ints =
  set_chk(s, 36, ints_get(s, 0, 0) == 0 && ints_get(s, 2, 0) == 7 ? 1 : 0);
fn chk_36(s:ints) -> ints =
  // Reject VXLAN reserved bit in byte 0 (b0=0x09)
  let s0 = w1(w1(iterate(fill_step, 8, s, 200, 0), 200, 0, 9), 200, 6, 1) in
  chk_36_run(vxlan_validate(s0, 200, 8, 1));

fn chk_37_run(s:ints) -> ints =
  set_chk(s, 37, ints_get(s, 0, 0) == 0 && ints_get(s, 2, 0) == 7 ? 1 : 0);
fn chk_37(s:ints) -> ints =
  // Reject VXLAN reserved byte 1 nonzero
  let s0 = w1(w1(w1(iterate(fill_step, 8, s, 200, 0), 200, 0, 8), 200, 1, 1), 200, 6, 1) in
  chk_37_run(vxlan_validate(s0, 200, 8, 1));

fn chk_38_run(s:ints) -> ints =
  set_chk(s, 38, ints_get(s, 0, 0) == 0 && ints_get(s, 2, 0) == 7 ? 1 : 0);
fn chk_38(s:ints) -> ints =
  // Reject VXLAN reserved byte 2 nonzero
  let s0 = w1(w1(w1(iterate(fill_step, 8, s, 200, 0), 200, 0, 8), 200, 2, 1), 200, 6, 1) in
  chk_38_run(vxlan_validate(s0, 200, 8, 1));

fn chk_39_run(s:ints) -> ints =
  set_chk(s, 39, ints_get(s, 0, 0) == 0 && ints_get(s, 2, 0) == 7 ? 1 : 0);
fn chk_39(s:ints) -> ints =
  // Reject VXLAN reserved byte 3 nonzero
  let s0 = w1(w1(w1(iterate(fill_step, 8, s, 200, 0), 200, 0, 8), 200, 3, 1), 200, 6, 1) in
  chk_39_run(vxlan_validate(s0, 200, 8, 1));

fn chk_40_run(s:ints) -> ints =
  set_chk(s, 40, ints_get(s, 0, 0) == 0 && ints_get(s, 2, 0) == 7 ? 1 : 0);
fn chk_40(s:ints) -> ints =
  // Reject VXLAN reserved byte 7 nonzero
  let s0 = w1(w1(w1(iterate(fill_step, 8, s, 200, 0), 200, 0, 8), 200, 6, 1), 200, 7, 1) in
  chk_40_run(vxlan_validate(s0, 200, 8, 1));

fn chk_41_run(s:ints) -> ints =
  set_chk(s, 41, ints_get(s, 0, 0) == 0 && ints_get(s, 2, 0) == 11 ? 1 : 0);
fn chk_41(s:ints) -> ints =
  // Reject VXLAN VNI == 0 in strict mode
  let s0 = w1(iterate(fill_step, 8, s, 200, 0), 200, 0, 8) in
  chk_41_run(vxlan_validate(s0, 200, 8, 1));

fn chk_42_run(s:ints) -> ints =
  set_chk(s, 42, ints_get(s, 0, 0) == 0 && ints_get(s, 2, 0) == 7 ? 1 : 0);
fn chk_42(s:ints) -> ints =
  // Reject VXLAN high bit in byte 0 (b0=0x88=136)
  let s0 = w1(w1(iterate(fill_step, 8, s, 200, 0), 200, 0, 136), 200, 6, 1) in
  chk_42_run(vxlan_validate(s0, 200, 8, 1));

// ---- Finalize & main ----

fn sum_step_upd(s:ints, i:int, ok:int, passed:int, ff:int) -> ints =
  ok == 0 && ff == 0 ?
    ints_set(ints_set(s, 16001, passed + ok), 16003, i + 1)
  : ints_set(s, 16001, passed + ok);

fn sum_step(s:ints, i:int) -> ints =
  sum_step_upd(s, i, ints_get(s, 4096 + i, 0) == 1 ? 1 : 0, ints_get(s, 16001, 0), ints_get(s, 16003, 0));

fn grp_step(s:ints, i:int, start:int, dst:int) -> ints =
  ints_get(s, 4096 + start + i, 0) == 1 ? s : ints_set(s, dst, 0);

fn finalize_summary(s:ints) -> ints =
  let s0 = ints_set(ints_set(ints_set(ints_set(s, 16001, 0), 16002, 42), 16003, 0), 16007, 1347110449) in
  let s1 = ints_set(ints_set(ints_set(s0, 16004, 1), 16005, 1), 16006, 1) in
  let s2 = iterate(sum_step, 42, s1) in
  let s3 = iterate(grp_step, 14, s2, 0, 16004) in
  let s4 = iterate(grp_step, 14, s3, 14, 16005) in
  let s5 = iterate(grp_step, 14, s4, 28, 16006) in
  ints_set(s5, 16000, ints_get(s5, 16001, 0) == 42 ? 1 : 0);

fn main(s:ints) -> ints =
  let s01 = chk_01(s) in
  let s02 = chk_02(s01) in
  let s03 = chk_03(s02) in
  let s04 = chk_04(s03) in
  let s05 = chk_05(s04) in
  let s06 = chk_06(s05) in
  let s07 = chk_07(s06) in
  let s08 = chk_08(s07) in
  let s09 = chk_09(s08) in
  let s10 = chk_10(s09) in
  let s11 = chk_11(s10) in
  let s12 = chk_12(s11) in
  let s13 = chk_13(s12) in
  let s14 = chk_14(s13) in
  let s15 = chk_15(s14) in
  let s16 = chk_16(s15) in
  let s17 = chk_17(s16) in
  let s18 = chk_18(s17) in
  let s19 = chk_19(s18) in
  let s20 = chk_20(s19) in
  let s21 = chk_21(s20) in
  let s22 = chk_22(s21) in
  let s23 = chk_23(s22) in
  let s24 = chk_24(s23) in
  let s25 = chk_25(s24) in
  let s26 = chk_26(s25) in
  let s27 = chk_27(s26) in
  let s28 = chk_28(s27) in
  let s29 = chk_29(s28) in
  let s30 = chk_30(s29) in
  let s31 = chk_31(s30) in
  let s32 = chk_32(s31) in
  let s33 = chk_33(s32) in
  let s34 = chk_34(s33) in
  let s35 = chk_35(s34) in
  let s36 = chk_36(s35) in
  let s37 = chk_37(s36) in
  let s38 = chk_38(s37) in
  let s39 = chk_39(s38) in
  let s40 = chk_40(s39) in
  let s41 = chk_41(s40) in
  let s42 = chk_42(s41) in
  finalize_summary(s42);
