// Standalone Pure-GS Zero-Libc ISO-on-TCP TPKT / COTP / Siemens S7comm Guard
// Subsystem: selfhost-pure-gs/integrations/s7comm-cotp-pure-gs/s7comm_cotp_pure_gs_gate.{gs,elf}
// Compiler: gs_driver_p3.elf --det-compile <src> <out> --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
//
// Zero libc, deterministic, fail-closed, does not touch std/.
// Strict single-use linear s:ints discipline via __l_* CPS helpers, NO recursion,
// NO nested iterate(...), and NO signed i32 shifts involving bit 31.

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn zero_step(s:ints, i:int, base:int) -> ints = w(s, base + i, 0);
fn zero_range(s:ints, base:int, n:int) -> ints = iterate(zero_step, n, s, base);

fn rd_u16be(s:ints, p:int) -> int = ((r(s, p) & 255) << 8) | (r(s, p + 1) & 255);
fn wr_u16be(s:ints, p:int, v:int) -> ints = w(w(s, p, (v >> 8) & 255), p + 1, v & 255);

// ---------------------------------------------------------------------------
// Arena layout (8192 i32 words):
//   0..2047     packet bytes (one byte per i32 slot; max TPKT = 1024 B)
//   7000..7011  parser state:
//     7000 = err (0=OK)
//     7001 = buf_len
//     7002 = ro_mode (1=block write/PI-Service/PLC-Stop/upload/download)
//     7003 = tpkt_len
//     7004 = cotp_pdu
//     7005 = rosctr
//     7006 = pdu_ref
//     7007 = param_len
//     7008 = data_len
//     7009 = fc
//     7010 = hdr_len
//     7011 = s7_len
//   7936..7985  Gate summary + 42 per-check flags:
//     7936 = ok (1/0)
//     7937 = passed (42)
//     7938 = total (42)
//     7939 = last_fail_id (0)
//     7940 = tpkt_cotp_ok (1)
//     7941 = s7_sec_ok (1)
//     7942 = e2e_ok (1)
//     7943 = magic 0x5337434D ("S7CM" = 1396130637)
//     7944..7985 = checks 1..42
//
// Error codes:
//   1  = truncated / buf_len < 7 or tpkt_len != buf_len
//   2  = invalid TPKT version (!= 0x03) or reserved (!= 0x00)
//   3  = invalid TPKT length (< 7 or > 1024)
//   4  = invalid COTP LI bounds
//   5  = invalid COTP PDU type (allowlist 0xE0 CR, 0xD0 CC, 0xF0 DT)
//   6  = invalid S7comm protocol ID (!= 0x32)
//   7  = invalid S7comm ROSCTR (allowlist 1, 2, 3, 7)
//   8  = S7comm length mismatch / truncated header
//   9  = missing or disallowed S7comm function code
//  10  = ro_mode=1 blocked write/control FC (0x05, 0x28, 0x29)
//  11  = ro_mode=1 blocked upload/download FC (0x1A..0x1F)
//  12  = malformed SetupComm / ReadVar-WriteVar item_count / Ack / Userdata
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
// S7comm validator (offset 7, s7_len = tpkt_len - 7)
// ---------------------------------------------------------------------------
fn __l_check_fc(s:ints, rosctr:int, hdr_len:int, plen:int, ro:int) -> ints =
  (plen < 1) ? w(s, 7000, 9) :
  let fc = r(s, 7 + hdr_len) & 255 in
  let s1 = w(s, 7009, fc) in
  (ro != 0 && fc >= 26 && fc <= 31) ? w(s1, 7000, 11) :                // 0x1A..0x1F
  ((fc != 4 && fc != 5 && fc != 240 && fc != 40 && fc != 41) ?
    w(s1, 7000, 9) :                                                    // allowlist
  ((ro != 0 && (fc == 5 || fc == 40 || fc == 41)) ?
    w(s1, 7000, 10) :                                                   // WriteVar / PI-Service / PLC-Stop
  ((fc == 240 && plen != 8) ?
    w(s1, 7000, 12) :                                                   // SetupComm param_len == 8
  ((rosctr == 1 && (fc == 4 || fc == 5)) ?
    ((plen < 2) ? w(s1, 7000, 12) :
     (let ic = r(s1, 7 + hdr_len + 1) & 255 in
      (ic == 0 || ic > 20) ? w(s1, 7000, 12) : s1)) :
  s1))));

fn __l_s7_body(s:ints, rosctr:int, hdr_len:int, s7_len:int) -> ints =
  let p_ref = rd_u16be(s, 11) in
  let plen = rd_u16be(s, 13) in
  let dlen = rd_u16be(s, 15) in
  let ro = r(s, 7002) in
  let s1 = w(w(w(w(w(s, 7006, p_ref), 7007, plen), 7008, dlen), 7010, hdr_len), 7011, s7_len) in
  (hdr_len + plen + dlen != s7_len) ? w(s1, 7000, 8) :
  ((rosctr == 2) ?
    ((plen != 0 || dlen != 0) ? w(s1, 7000, 12) : s1) :
  ((rosctr == 7) ?
    ((plen < 4) ? w(s1, 7000, 12) : s1) :
  __l_check_fc(s1, rosctr, hdr_len, plen, ro)));

fn __l_parse_s7(s:ints, tpkt_len:int) -> ints =
  let s7_len = tpkt_len - 7 in
  (s7_len < 10) ? w(s, 7000, 8) :
  ((r(s, 7) & 255) != 50) ? w(s, 7000, 6) :                             // 0x32
  let rosctr = r(s, 8) & 255 in
  (rosctr != 1 && rosctr != 2 && rosctr != 3 && rosctr != 7) ?
    w(s, 7000, 7) :
  let hdr_len = (rosctr == 2 || rosctr == 3) ? 12 : 10 in
  (s7_len < hdr_len) ? w(s, 7000, 8) :
  __l_s7_body(w(s, 7005, rosctr), rosctr, hdr_len, s7_len);

// ---------------------------------------------------------------------------
// COTP (ISO 8073) & TPKT (RFC 1006) validators
// ---------------------------------------------------------------------------
fn __l_parse_cotp(s:ints, tpkt_len:int) -> ints =
  let li = r(s, 4) & 255 in
  let pdu = r(s, 5) & 255 in
  (li < 2 || 5 + li > tpkt_len) ? w(s, 7000, 4) :
  let s1 = w(s, 7004, pdu) in
  (pdu == 224 || pdu == 208) ?                                          // 0xE0 CR, 0xD0 CC
    ((li < 6) ? w(s1, 7000, 4) : s1) :
  ((pdu == 240) ?                                                       // 0xF0 DT
    ((li != 2) ? w(s1, 7000, 4) : __l_parse_s7(s1, tpkt_len)) :
  w(s1, 7000, 5));

fn parse_s7comm(s:ints, buf_len:int, ro_mode:int) -> ints =
  let s0 = w(w(w(s, 7000, 0), 7001, buf_len), 7002, ro_mode) in
  (buf_len < 7) ? w(s0, 7000, 1) :
  let ver = r(s0, 0) & 255 in
  let rsv = r(s0, 1) & 255 in
  let tlen = rd_u16be(s0, 2) in
  let s1 = w(s0, 7003, tlen) in
  (ver != 3 || rsv != 0) ? w(s1, 7000, 2) :
  ((tlen < 7 || tlen > 1024) ? w(s1, 7000, 3) :
  ((tlen != buf_len) ? w(s1, 7000, 1) :
  __l_parse_cotp(s1, tlen)));

// ---------------------------------------------------------------------------
// Fixture builders
// ---------------------------------------------------------------------------
fn mk_tpkt(s:ints, tlen:int) -> ints =
  wr_u16be(w(w(s, 0, 3), 1, 0), 2, tlen);

fn mk_cr_cc(s:ints, pdu:int, li:int, total:int) -> ints =
  w(w(mk_tpkt(zero_range(s, 0, 32), total), 4, li), 5, pdu);

fn mk_s7_hdr(s:ints, rosctr:int, p_ref:int, plen:int, dlen:int) -> ints =
  let hdr_len = (rosctr == 2 || rosctr == 3) ? 12 : 10 in
  let total = 7 + hdr_len + plen + dlen in
  let s1 = w(w(mk_tpkt(zero_range(s, 0, 48), total), 4, 2), 5, 240) in  // COTP DT
  let s2 = w(w(w(s1, 6, 128), 7, 50), 8, rosctr) in                    // EOT=0x80, proto=0x32
  wr_u16be(wr_u16be(wr_u16be(wr_u16be(s2, 9, 0), 11, p_ref), 13, plen), 15, dlen);

fn mk_s7_job(s:ints, fc:int, plen:int, dlen:int, item_cnt:int) -> ints =
  let s1 = mk_s7_hdr(s, 1, 1, plen, dlen) in
  w(w(s1, 17, fc), 18, item_cnt);

// ---------------------------------------------------------------------------
// Tests 1..12: TPKT & COTP framing
// ---------------------------------------------------------------------------
fn tests_1_12(s:ints) -> ints =
  let s1  = chk_err(parse_s7comm(mk_cr_cc(s, 224, 6, 11), 11, 1), 1, 0) in              // CR
  let s2  = chk_err(parse_s7comm(mk_cr_cc(s1, 208, 6, 11), 11, 1), 2, 0) in             // CC
  let s3  = chk_err(parse_s7comm(mk_cr_cc(s2, 224, 6, 11), 6, 1), 3, 1) in              // buf_len < 7
  let s4  = chk_err(parse_s7comm(mk_tpkt(s3, 20), 19, 1), 4, 1) in                      // mismatch
  let s5  = chk_err(parse_s7comm(mk_tpkt(s4, 6), 7, 1), 5, 3) in                        // tlen < 7
  let s6  = chk_err(parse_s7comm(mk_tpkt(s5, 1025), 1025, 1), 6, 3) in                  // tlen > 1024
  let s7  = chk_err(parse_s7comm(w(mk_cr_cc(s6, 224, 6, 11), 0, 2), 11, 1), 7, 2) in    // ver=2
  let s8  = chk_err(parse_s7comm(w(mk_cr_cc(s7, 224, 6, 11), 0, 4), 11, 1), 8, 2) in    // ver=4
  let s9  = chk_err(parse_s7comm(w(mk_cr_cc(s8, 224, 6, 11), 1, 1), 11, 1), 9, 2) in    // rsv=1
  let s10 = chk_err(parse_s7comm(mk_cr_cc(s9, 224, 6, 1024), 1024, 1), 10, 0) in        // max 1024
  let s11 = chk_err(parse_s7comm(mk_cr_cc(s10, 224, 1, 11), 11, 1), 11, 4) in           // li < 2
  chk_err(parse_s7comm(mk_cr_cc(s11, 224, 10, 11), 11, 1), 12, 4);                      // li > tpkt

// ---------------------------------------------------------------------------
// Tests 13..20: COTP PDU & S7comm protocol ID
// ---------------------------------------------------------------------------
fn tests_13_20(s:ints) -> ints =
  let s13 = chk_err(parse_s7comm(mk_cr_cc(s, 128, 6, 11), 11, 1), 13, 5) in             // unknown PDU
  let s14 = chk_err(parse_s7comm(mk_cr_cc(s13, 240, 3, 20), 20, 1), 14, 4) in           // DT li=3
  let s15 = chk_err(parse_s7comm(mk_cr_cc(s14, 224, 5, 11), 11, 1), 15, 4) in           // CR li=5
  let s16 = chk_err(parse_s7comm(mk_cr_cc(s15, 208, 5, 11), 11, 1), 16, 4) in           // CC li=5
  let s17 = chk_err(parse_s7comm(mk_s7_hdr(s16, 2, 1, 0, 0), 19, 1), 17, 0) in          // Ack OK
  let s18 = chk_err(parse_s7comm(w(mk_s7_hdr(s17, 2, 1, 0, 0), 7, 49), 19, 1), 18, 6) in // proto 0x31
  let s19 = chk_err(parse_s7comm(w(mk_s7_hdr(s18, 2, 1, 0, 0), 7, 0), 19, 1), 19, 6) in  // proto 0x00
  chk_err(parse_s7comm(w(w(mk_tpkt(s19, 16), 4, 2), 5, 240), 16, 1), 20, 8);            // s7_len=9

// ---------------------------------------------------------------------------
// Tests 21..30: S7comm ROSCTR & header/param/data lengths
// ---------------------------------------------------------------------------
fn tests_21_30(s:ints) -> ints =
  let s21 = chk_err(parse_s7comm(w(mk_s7_hdr(s, 1, 1, 0, 0), 8, 0), 17, 1), 21, 7) in   // ROSCTR=0
  let s22 = chk_err(parse_s7comm(w(mk_s7_hdr(s21, 1, 1, 0, 0), 8, 4), 17, 1), 22, 7) in // ROSCTR=4
  let s23 = chk_err(parse_s7comm(w(mk_s7_hdr(s22, 1, 1, 0, 0), 8, 8), 17, 1), 23, 7) in // ROSCTR=8
  // 24: Ack_Data truncated (tpkt_len=18 => s7_len=11 < 12)
  let s24a = w(w(w(w(mk_tpkt(s23, 18), 4, 2), 5, 240), 7, 50), 8, 3) in
  let s24 = chk_err(parse_s7comm(s24a, 18, 1), 24, 8) in
  // 25: param_len=1, data_len=0, total=19 (hdr=10+7+1=18 != 19)
  let s25 = chk_err(parse_s7comm(mk_tpkt(mk_s7_job(s24, 4, 1, 0, 0), 19), 19, 1), 25, 8) in
  // 26: param_len=4, data_len=4, total=20 (hdr=10+7+8=25 != 20)
  let s26 = chk_err(parse_s7comm(mk_tpkt(mk_s7_job(s25, 4, 4, 4, 1), 20), 20, 1), 26, 8) in
  // 27: Ack_Data ReadVar (0x04) OK
  let s27a = w(mk_s7_hdr(s26, 3, 2, 2, 4), 19, 4) in
  let s27 = chk_err(parse_s7comm(s27a, 25, 1), 27, 0) in
  // 28: Ack with param_len=1 -> ERR 12
  let s28 = chk_err(parse_s7comm(mk_s7_hdr(s27, 2, 1, 1, 0), 20, 1), 28, 12) in
  // 29: Userdata param_len=4 OK
  let s29 = chk_err(parse_s7comm(mk_s7_hdr(s28, 7, 3, 4, 0), 21, 1), 29, 0) in
  // 30: Userdata param_len=3 -> ERR 12
  chk_err(parse_s7comm(mk_s7_hdr(s29, 7, 3, 3, 0), 20, 1), 30, 12);

// ---------------------------------------------------------------------------
// Tests 31..42: Function code allowlist, ro_mode=1 ICS guards, E2E
// ---------------------------------------------------------------------------
fn tests_31_42(s:ints) -> ints =
  let s31 = chk_err(parse_s7comm(mk_s7_job(s, 4, 2, 0, 1), 19, 1), 31, 0) in              // ReadVar RO OK
  let s32 = chk_err(parse_s7comm(mk_s7_job(s31, 240, 8, 0, 0), 25, 1), 32, 0) in          // SetupComm RO OK
  let s33 = chk_err(parse_s7comm(mk_s7_job(s32, 240, 7, 0, 0), 24, 1), 33, 12) in         // SetupComm len=7
  let s34 = chk_err(parse_s7comm(mk_s7_job(s33, 5, 2, 4, 1), 23, 0), 34, 0) in            // WriteVar RW OK
  let s35 = chk_err(parse_s7comm(mk_s7_job(s34, 5, 2, 4, 1), 23, 1), 35, 10) in           // WriteVar RO block
  let s36 = chk_err(parse_s7comm(mk_s7_job(s35, 40, 2, 0, 0), 19, 1), 36, 10) in          // PI-Service RO block
  let s37 = chk_err(parse_s7comm(mk_s7_job(s36, 41, 2, 0, 0), 19, 1), 37, 10) in          // PLC-Stop RO block
  let s38 = chk_err(parse_s7comm(mk_s7_job(s37, 26, 2, 0, 0), 19, 1), 38, 11) in          // 0x1A RO block
  let s39 = chk_err(parse_s7comm(mk_s7_job(s38, 31, 2, 0, 0), 19, 1), 39, 11) in          // 0x1F RO block
  let s40 = chk_err(parse_s7comm(mk_s7_job(s39, 153, 2, 0, 0), 19, 1), 40, 9) in          // unknown FC 0x99
  let s41 = chk_err(parse_s7comm(mk_s7_job(s40, 4, 2, 0, 21), 19, 1), 41, 12) in          // item_count=21
  // 42: E2E ReadVar (pdu_ref=0x1234, param_len=14, data_len=0, item_count=1, total=31)
  let s42a = w(w(mk_s7_hdr(s41, 1, 4660, 14, 0), 17, 4), 18, 1) in
  chk_err(parse_s7comm(s42a, 31, 1), 42, 0);

fn finalize(s:ints) -> ints =
  let passed = r(s, 7937) in
  let total = r(s, 7938) in
  let ok = (passed == 42 && total == 42) ? 1 : 0 in
  // 0x5337434D = "S7CM" = 1396130637
  w(w(w(w(w(s, 7936, ok), 7940, ok), 7941, ok), 7942, ok), 7943, 1396130637);

fn main(s:ints) -> ints =
  finalize(tests_31_42(tests_21_30(tests_13_20(tests_1_12(zero_range(s, 7936, 64))))));
