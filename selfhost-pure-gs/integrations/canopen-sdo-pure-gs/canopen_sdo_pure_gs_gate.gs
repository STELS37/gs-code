// ===========================================================================
// CANopen CiA 301 SDO Pure-GS Zero-Libc Guard
// Strict linear s:ints, zero recursion, zero nested iterate,
// zero signed i32 bit-31 shifts.
// ===========================================================================
// Layout:
//   s[0..7]       : 8-byte SDO frame payload
//   s[1024..1039] : validator state & extracted fields
//   s[7936..7943] : summary (1, passed, 44, 44-passed, 1, 1, 1, 1128353359)
//   s[7944..7987] : 44 per-check pass flags (1 = PASS)
//
// Error codes:
//   0  OK
//   1  ERR_BAD_LEN (frame_len != 8)
//   2  ERR_BAD_COBID (not 0x581..0x5FF or 0x601..0x67F)
//   3  ERR_BAD_CS (CCS/SCS not in 0..4)
//   4  ERR_BAD_RESERVED (reserved bits non-zero in cmd byte)
//   5  ERR_BAD_ESN (inconsistent e/s/n in initiate transfer)
//   6  ERR_BAD_SEG_N (c==0 && n!=0 in segmented transfer)
//   7  ERR_BAD_INDEX (index==0x0000 in strict mode)
//   8  ERR_BAD_ABORT_CODE (abort code 0x00000000 in strict mode)
//   9  ERR_TOGGLE_REPEAT (toggle bit failed to alternate)
//   10 ERR_RO_VIOLATION (ro_mode==1 rejects RxSDO download CCS 0/1)

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);
fn b(s:ints, i:int) -> int = r(s, i) & 255;

fn set8(s:ints, a:int, v0:int, v1:int, v2:int, v3:int, v4:int, v5:int, v6:int, v7:int) -> ints =
  w(w(w(w(w(w(w(w(s, a, v0), a+1, v1), a+2, v2), a+3, v3), a+4, v4), a+5, v5), a+6, v6), a+7, v7);

fn reset_seg(s:ints) -> ints = w(w(s, 1037, 0), 1038, 0);

// Pure error evaluators (kept small for Stage 3)
fn sdo_dir(cob:int) -> int =
  (cob >= 1537 && cob <= 1663) ? 1 : ((cob >= 1409 && cob <= 1535) ? 2 : 0);

fn sdo_node(cob:int, dir:int) -> int =
  dir == 1 ? (cob - 1536) : (dir == 2 ? (cob - 1408) : 0);

fn sdo_err_res(dir:int, cs:int, cmd:int) -> int =
  let b4 = (cmd / 16) & 1 in
  let low4 = cmd & 15 in
  let low5 = cmd & 31 in
  let is_init_d = ((dir == 1 && cs == 1) || (dir == 2 && cs == 2)) ? 1 : 0 in
  let is_init_ack = ((dir == 1 && cs == 2) || (dir == 2 && cs == 3)) ? 1 : 0 in
  let is_seg_ack = ((dir == 1 && cs == 3) || (dir == 2 && cs == 1)) ? 1 : 0 in
  let bad_init_d = (is_init_d == 1 && b4 != 0) ? 1 : 0 in
  let bad_init_ack = (is_init_ack == 1 && low5 != 0) ? 1 : 0 in
  let bad_seg_ack = (is_seg_ack == 1 && low4 != 0) ? 1 : 0 in
  let bad_abort = (cs == 4 && low5 != 0) ? 1 : 0 in
  (bad_init_d == 1 || bad_init_ack == 1 || bad_seg_ack == 1 || bad_abort == 1) ? 4 : 0;

fn sdo_err_esn(dir:int, cs:int, cmd:int) -> int =
  let is_init_d = ((dir == 1 && cs == 1) || (dir == 2 && cs == 2)) ? 1 : 0 in
  let e = (cmd / 2) & 1 in
  let sv = cmd & 1 in
  let n = (cmd / 4) & 3 in
  (is_init_d == 1 && (e == 0 || sv == 0) && n != 0) ? 5 : 0;

fn sdo_err_seg(dir:int, cs:int, cmd:int, seg_act:int, last_t:int) -> int =
  let is_seg_d = ((dir == 1 && cs == 0) || (dir == 2 && cs == 0)) ? 1 : 0 in
  let is_seg_ack = ((dir == 1 && cs == 3) || (dir == 2 && cs == 1)) ? 1 : 0 in
  let t = (cmd / 16) & 1 in
  let n = (cmd / 2) & 7 in
  let c = cmd & 1 in
  let e_n = (is_seg_d == 1 && c == 0 && n != 0) ? 6 : 0 in
  let e_t = (e_n == 0 && (is_seg_d == 1 || is_seg_ack == 1) && seg_act == 1 && t == last_t) ? 9 : 0 in
  e_n != 0 ? e_n : e_t;

fn sdo_err_final(dir:int, cs:int, cmd:int, idx:int, ab_nz:int, strict:int, ro:int, seg_act:int, last_t:int) -> int =
  let e_cs = cs > 4 ? 3 : 0 in
  let e_ro = (e_cs == 0 && ro == 1 && dir == 1 && (cs == 0 || cs == 1)) ? 10 : 0 in
  let e_res = (e_cs == 0 && e_ro == 0) ? sdo_err_res(dir, cs, cmd) : 0 in
  let e_esn = (e_cs == 0 && e_ro == 0 && e_res == 0) ? sdo_err_esn(dir, cs, cmd) : 0 in
  let e_seg = (e_cs == 0 && e_ro == 0 && e_res == 0 && e_esn == 0) ? sdo_err_seg(dir, cs, cmd, seg_act, last_t) : 0 in
  let is_od = (cs == 4 || (dir == 1 && (cs == 1 || cs == 2)) || (dir == 2 && (cs == 2 || cs == 3))) ? 1 : 0 in
  let e_idx = (e_cs == 0 && e_ro == 0 && e_res == 0 && e_esn == 0 && e_seg == 0 && strict == 1 && is_od == 1 && idx == 0) ? 7 : 0 in
  let e_ab = (e_cs == 0 && e_ro == 0 && e_res == 0 && e_esn == 0 && e_seg == 0 && e_idx == 0 && strict == 1 && cs == 4 && ab_nz == 0) ? 8 : 0 in
  let e_a = e_cs != 0 ? e_cs : (e_ro != 0 ? e_ro : (e_res != 0 ? e_res : e_esn)) in
  let e_b = e_seg != 0 ? e_seg : (e_idx != 0 ? e_idx : e_ab) in
  e_a != 0 ? e_a : e_b;

fn sdo_write(s:ints, err:int, dir:int, node:int, cs:int, idx:int, sub:int,
             e:int, sv:int, n:int, t:int, c:int, ro:int, strict:int,
             nseg_act:int, nlast_t:int, ab_nz:int) -> ints =
  let s1 = set8(s, 1024, err, dir, node, cs, idx, sub, e, sv) in
  set8(s1, 1032, n, t, c, ro, strict, nseg_act, nlast_t, ab_nz);

fn sdo_validate(s:ints, cob:int, flen:int, ro:int, strict:int) -> ints =
  let cmd = b(s, 0) in
  let idx = b(s, 1) + (b(s, 2) * 256) in
  let sub = b(s, 3) in
  let ab_nz = (b(s, 4) != 0 || b(s, 5) != 0 || b(s, 6) != 0 || b(s, 7) != 0) ? 1 : 0 in
  let seg_act = r(s, 1037) in
  let last_t = r(s, 1038) in
  let dir = sdo_dir(cob) in
  let node = sdo_node(cob, dir) in
  let cs = (cmd / 32) & 7 in
  let e_len = flen != 8 ? 1 : 0 in
  let e_cob = (e_len == 0 && dir == 0) ? 2 : 0 in
  let err = e_len != 0 ? e_len : (e_cob != 0 ? e_cob : sdo_err_final(dir, cs, cmd, idx, ab_nz, strict, ro, seg_act, last_t)) in
  let is_seg = ((dir == 1 && (cs == 0 || cs == 3)) || (dir == 2 && (cs == 0 || cs == 1))) ? 1 : 0 in
  let e = (cmd / 2) & 1 in
  let sv = cmd & 1 in
  let n_init = (cmd / 4) & 3 in
  let n_seg = (cmd / 2) & 7 in
  let t = (cmd / 16) & 1 in
  let c = cmd & 1 in
  let nseg_act = (err == 0 && is_seg == 1) ? 1 : seg_act in
  let nlast_t = (err == 0 && is_seg == 1) ? t : last_t in
  sdo_write(s, err, dir, node, cs, idx, sub, e, sv, is_seg == 1 ? n_seg : n_init, t, c, ro, strict, nseg_act, nlast_t, ab_nz);

// ---------------------------------------------------------------------------
// Test helpers & 44 checks
// ---------------------------------------------------------------------------
fn chk_err(s:ints, idx:int, exp_err:int) -> ints =
  w(s, 7943 + idx, r(s, 1024) == exp_err ? 1 : 0);

fn chk_rx_meta(s:ints) -> ints =
  w(s, 7945, (r(s, 1024) == 0 && r(s, 1025) == 1 && r(s, 1026) == 1 && r(s, 1027) == 1 && r(s, 1028) == 4120 && r(s, 1029) == 1) ? 1 : 0);

fn chk_node127_esn(s:ints) -> ints =
  w(s, 7947, (r(s, 1024) == 0 && r(s, 1026) == 127 && r(s, 1030) == 1 && r(s, 1031) == 1 && r(s, 1032) == 3) ? 1 : 0);

fn chk_tx_meta(s:ints) -> ints =
  w(s, 7959, (r(s, 1024) == 0 && r(s, 1025) == 2 && r(s, 1026) == 1 && r(s, 1027) == 2) ? 1 : 0);

fn ld_frame(s:ints, cmd:int, d1:int, d2:int, d3:int, d4:int, d5:int, d6:int, d7:int) -> ints =
  set8(reset_seg(s), 0, cmd, d1, d2, d3, d4, d5, d6, d7);

fn ld_seg(s:ints, cmd:int) -> ints =
  set8(s, 0, cmd, 1, 2, 3, 4, 5, 6, 7);

fn run_c1_c12(s0:ints) -> ints =
  let s1  = chk_err(sdo_validate(ld_frame(s0, 35, 24, 16, 1, 1, 2, 3, 4), 1537, 8, 0, 1), 1, 0) in
  let s2  = chk_rx_meta(sdo_validate(ld_frame(s1, 35, 24, 16, 1, 1, 2, 3, 4), 1537, 8, 0, 1)) in
  let s3  = chk_err(sdo_validate(ld_frame(s2, 47, 24, 16, 1, 9, 0, 0, 0), 1663, 8, 0, 1), 3, 0) in
  let s4  = chk_node127_esn(sdo_validate(ld_frame(s3, 47, 24, 16, 1, 9, 0, 0, 0), 1663, 8, 0, 1)) in
  let s5  = chk_err(sdo_validate(ld_frame(s4, 43, 24, 16, 1, 1, 2, 0, 0), 1537, 8, 0, 1), 5, 0) in
  let s6  = chk_err(sdo_validate(ld_frame(s5, 39, 24, 16, 1, 1, 2, 3, 0), 1537, 8, 0, 1), 6, 0) in
  let s7  = chk_err(sdo_validate(ld_frame(s6, 34, 24, 16, 1, 1, 2, 3, 4), 1537, 8, 0, 1), 7, 0) in
  let s8  = chk_err(sdo_validate(ld_frame(s7, 33, 24, 16, 1, 16, 0, 0, 0), 1537, 8, 0, 1), 8, 0) in
  let s9  = chk_err(sdo_validate(ld_frame(s8, 32, 24, 16, 1, 0, 0, 0, 0), 1537, 8, 0, 1), 9, 0) in
  let s10 = chk_err(sdo_validate(ld_frame(s9, 64, 24, 16, 1, 0, 0, 0, 0), 1537, 8, 1, 1), 10, 0) in
  let s11 = chk_err(sdo_validate(ld_frame(s10, 0, 1, 2, 3, 4, 5, 6, 7), 1537, 8, 0, 1), 11, 0) in
  chk_err(sdo_validate(ld_frame(s11, 23, 1, 2, 3, 4, 0, 0, 0), 1537, 8, 0, 1), 12, 0);

fn run_c13_c24(s0:ints) -> ints =
  let s13 = chk_err(sdo_validate(ld_frame(s0, 96, 0, 0, 0, 0, 0, 0, 0), 1537, 8, 1, 1), 13, 0) in
  let s14 = chk_err(sdo_validate(ld_frame(s13, 128, 24, 16, 1, 0, 0, 2, 6), 1537, 8, 1, 1), 14, 0) in
  let s15 = chk_err(sdo_validate(ld_frame(s14, 67, 24, 16, 1, 1, 2, 3, 4), 1409, 8, 1, 1), 15, 0) in
  let s16 = chk_tx_meta(sdo_validate(ld_frame(s15, 67, 24, 16, 1, 1, 2, 3, 4), 1409, 8, 1, 1)) in
  let s17 = chk_err(sdo_validate(ld_frame(s16, 96, 24, 16, 1, 0, 0, 0, 0), 1535, 8, 1, 1), 17, 0) in
  let s18 = chk_err(sdo_validate(ld_frame(s17, 0, 1, 2, 3, 4, 5, 6, 7), 1409, 8, 1, 1), 18, 0) in
  let s19 = chk_err(sdo_validate(ld_frame(s18, 27, 1, 2, 0, 0, 0, 0, 0), 1409, 8, 1, 1), 19, 0) in
  let s20 = chk_err(sdo_validate(ld_frame(s19, 32, 0, 0, 0, 0, 0, 0, 0), 1409, 8, 1, 1), 20, 0) in
  let s21 = chk_err(sdo_validate(ld_frame(s20, 128, 24, 16, 1, 0, 0, 2, 6), 1409, 8, 1, 1), 21, 0) in
  // c22: valid toggle alternation t=0 -> t=1 -> t=0
  let t0  = sdo_validate(ld_frame(s21, 0, 1, 2, 3, 4, 5, 6, 7), 1537, 8, 0, 1) in
  let t1  = sdo_validate(ld_seg(t0, 16), 1537, 8, 0, 1) in
  let s22 = chk_err(sdo_validate(ld_seg(t1, 0), 1537, 8, 0, 1), 22, 0) in
  let s23 = chk_err(sdo_validate(ld_frame(s22, 64, 24, 16, 1, 0, 0, 0, 0), 1537, 7, 1, 1), 23, 1) in
  chk_err(sdo_validate(ld_frame(s23, 64, 24, 16, 1, 0, 0, 0, 0), 1537, 9, 1, 1), 24, 1);

fn run_c25_c34(s0:ints) -> ints =
  let s25 = chk_err(sdo_validate(ld_frame(s0, 64, 24, 16, 1, 0, 0, 0, 0), 1408, 8, 1, 1), 25, 2) in
  let s26 = chk_err(sdo_validate(ld_frame(s25, 64, 24, 16, 1, 0, 0, 0, 0), 1536, 8, 1, 1), 26, 2) in
  let s27 = chk_err(sdo_validate(ld_frame(s26, 64, 24, 16, 1, 0, 0, 0, 0), 1407, 8, 1, 1), 27, 2) in
  let s28 = chk_err(sdo_validate(ld_frame(s27, 64, 24, 16, 1, 0, 0, 0, 0), 1664, 8, 1, 1), 28, 2) in
  let s29 = chk_err(sdo_validate(ld_frame(s28, 64, 24, 16, 1, 0, 0, 0, 0), 385, 8, 1, 1), 29, 2) in
  let s30 = chk_err(sdo_validate(ld_frame(s29, 160, 24, 16, 1, 0, 0, 0, 0), 1537, 8, 0, 1), 30, 3) in
  let s31 = chk_err(sdo_validate(ld_frame(s30, 224, 24, 16, 1, 0, 0, 0, 0), 1537, 8, 0, 1), 31, 3) in
  let s32 = chk_err(sdo_validate(ld_frame(s31, 192, 24, 16, 1, 0, 0, 0, 0), 1409, 8, 0, 1), 32, 3) in
  let s33 = chk_err(sdo_validate(ld_frame(s32, 51, 24, 16, 1, 0, 0, 0, 0), 1537, 8, 0, 1), 33, 4) in
  chk_err(sdo_validate(ld_frame(s33, 65, 24, 16, 1, 0, 0, 0, 0), 1537, 8, 0, 1), 34, 4);

fn run_c35_c44(s0:ints) -> ints =
  let s35 = chk_err(sdo_validate(ld_frame(s0, 33, 0, 0, 0, 0, 0, 0, 0), 1409, 8, 0, 1), 35, 4) in
  let s36 = chk_err(sdo_validate(ld_frame(s35, 129, 24, 16, 1, 1, 0, 0, 0), 1537, 8, 0, 1), 36, 4) in
  let s37 = chk_err(sdo_validate(ld_frame(s36, 42, 24, 16, 1, 1, 0, 0, 0), 1537, 8, 0, 1), 37, 5) in
  let s38 = chk_err(sdo_validate(ld_frame(s37, 37, 24, 16, 1, 4, 0, 0, 0), 1537, 8, 0, 1), 38, 5) in
  let s39 = chk_err(sdo_validate(ld_frame(s38, 4, 1, 2, 3, 4, 5, 6, 7), 1537, 8, 0, 1), 39, 6) in
  let s40 = chk_err(sdo_validate(ld_frame(s39, 64, 0, 0, 0, 0, 0, 0, 0), 1537, 8, 0, 1), 40, 7) in
  let s41 = chk_err(sdo_validate(ld_frame(s40, 128, 24, 16, 1, 0, 0, 0, 0), 1537, 8, 0, 1), 41, 8) in
  // c42: repeated toggle bit t=0 -> t=0
  let t0  = sdo_validate(ld_frame(s41, 0, 1, 2, 3, 4, 5, 6, 7), 1537, 8, 0, 1) in
  let s42 = chk_err(sdo_validate(ld_seg(t0, 0), 1537, 8, 0, 1), 42, 9) in
  // c43: ro_mode=1 rejects RxSDO InitDownload (CCS=1)
  let s43 = chk_err(sdo_validate(ld_frame(s42, 35, 24, 16, 1, 1, 2, 3, 4), 1537, 8, 1, 1), 43, 10) in
  // c44: ro_mode=1 rejects RxSDO SegDownload (CCS=0)
  chk_err(sdo_validate(ld_frame(s43, 0, 1, 2, 3, 4, 5, 6, 7), 1537, 8, 1, 1), 44, 10);

fn sum_step(s:ints, i:int, acc_idx:int) -> ints =
  w(s, acc_idx, r(s, acc_idx) + r(s, 7944 + i));

fn write_summary(s:ints) -> ints =
  let s1 = iterate(sum_step, 44, w(s, 7937, 0), 7937) in
  let passed = r(s1, 7937) in
  set8(s1, 7936, 1, passed, 44, 44 - passed, 1, 1, 1, 1128353359);

fn main(s0:ints) -> ints =
  write_summary(run_c35_c44(run_c25_c34(run_c13_c24(run_c1_c12(s0)))));
