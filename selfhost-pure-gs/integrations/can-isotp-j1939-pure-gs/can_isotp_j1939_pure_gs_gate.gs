// Pure-GS Zero-Libc ISO 15765-2 ISO-TP, SAE J1939 & CANopen SDO Guard Gate
// Subsystem: selfhost-pure-gs/integrations/can-isotp-j1939-pure-gs/can_isotp_j1939_pure_gs_gate.{gs,elf}
// Compiler: gs_driver_p3.elf --det-compile <src> <out> --ordinal -1 --regions 1 --scalars 0 --geo 4096,0,0,0,0,0,0,0 --region-result

fn cj_magic() -> int = 1128353354;
fn cj_u8_ok(b:int) -> int = (b >= 0 && b <= 255) ? 1 : 0;
fn cj_set_err(s:ints, err:int) -> ints = ints_set(s, 4002, err);

fn cj_finish(s:ints, ok:int, err:int, outv:int, pass_n:int, tot_n:int) -> ints =
  let s1 = ints_set(s, 4080, ok) in
  let s2 = ints_set(s1, 4081, err) in
  let s3 = ints_set(s2, 4082, outv) in
  let s4 = ints_set(s3, 4083, pass_n) in
  ints_set(s4, 4084, tot_n);

fn cj_chk_bytes_step(s:ints, i:int, off:int) -> ints =
  let cur = ints_get(s, 4002, 0) in
  let b = ints_get(s, off + i, -1) in
  cur != 0 ? s : (cj_u8_ok(b) == 1 ? s : ints_set(s, 4002, 1));

fn cj_chk_bytes_w(s:ints, off:int, len:int) -> ints =
  let s1 = ints_set(s, 4002, 0) in
  (len <= 0 || len > 64) ? ints_set(s1, 4002, 1) :
  iterate(cj_chk_bytes_step, len, s1, off);

fn cj_stmin_ok(st:int) -> int =
  (st >= 0 && st <= 127) ? 1 :
  (st >= 241 && st <= 249) ? 1 : 0;

// ISO 15765-2 ISO-TP verifier (exp_sn=-1 skips SN check)
fn isotp_verify_inner(s:ints, off:int, len:int, exp_sn:int, fd_mode:int) -> ints =
  let b0 = ints_get(s, off, 0) in
  let pci = u32_and(u32_shr(b0, 4), 15) in
  let lo = u32_and(b0, 15) in
  pci >= 4 ? cj_set_err(s, 10) :
  pci == 0 ?
    (lo == 0 ?
      (fd_mode == 0 || len < 3 ? cj_set_err(s, 11) :
       let sf_len = ints_get(s, off + 1, 0) in
       (sf_len < 8 || sf_len > 62 || len < 2 + sf_len) ? cj_set_err(s, 11) :
       cj_set_err(ints_set(s, 4003, sf_len), 0)) :
     (lo < 1 || lo > 7 || len < 1 + lo) ? cj_set_err(s, 11) :
     cj_set_err(ints_set(s, 4003, lo), 0)) :
  pci == 1 ?
    (len < 8 ? cj_set_err(s, 12) :
     let ff12 = lo * 256 + ints_get(s, off + 1, 0) in
     ff12 == 0 ?
       (let hi16 = ints_get(s, off + 2, 0) * 256 + ints_get(s, off + 3, 0) in
        let lo16 = ints_get(s, off + 4, 0) * 256 + ints_get(s, off + 5, 0) in
        (hi16 != 0 || lo16 < 8 || lo16 > 4095) ? cj_set_err(s, 12) :
        cj_set_err(ints_set(s, 4003, lo16), 0)) :
     (ff12 < 8 || ff12 > 4095) ? cj_set_err(s, 12) :
     cj_set_err(ints_set(s, 4003, ff12), 0)) :
  pci == 2 ?
    (len < 2 ? cj_set_err(s, 13) :
     (exp_sn >= 0 && lo != u32_and(exp_sn, 15)) ? cj_set_err(s, 13) :
     cj_set_err(ints_set(s, 4003, lo), 0)) :
  // pci == 3: Flow Control
  (len < 3 ? cj_set_err(s, 14) :
   let bs = ints_get(s, off + 1, 0) in
   let stmin = ints_get(s, off + 2, 255) in
   (lo > 2 || cj_stmin_ok(stmin) == 0) ? cj_set_err(s, 14) :
   cj_set_err(ints_set(s, 4003, lo * 256 + bs), 0));

fn isotp_verify_w(s:ints, off:int, len:int, exp_sn:int, fd_mode:int) -> ints =
  let s1 = cj_chk_bytes_w(s, off, len) in
  ints_get(s1, 4002, 0) != 0 ? s1 : isotp_verify_inner(s1, off, len, exp_sn, fd_mode);

// SAE J1939 29-bit extended CAN ID verifier & PGN extractor
fn j1939_verify_w(s:ints, can_id:int) -> ints =
  (can_id < 0 || can_id > 536870911) ? cj_set_err(s, 20) :
  let edp = u32_and(u32_shr(can_id, 25), 1) in
  let dp = u32_and(u32_shr(can_id, 24), 1) in
  let pf = u32_and(u32_shr(can_id, 16), 255) in
  let ps = u32_and(u32_shr(can_id, 8), 255) in
  let sa = u32_and(can_id, 255) in
  edp != 0 ? cj_set_err(s, 21) :
  (sa == 254 || sa == 255) ? cj_set_err(s, 22) :
  let pgn = pf < 240 ? (dp * 65536 + pf * 256) : (dp * 65536 + pf * 256 + ps) in
  cj_set_err(ints_set(s, 4003, pgn), 0);

// CANopen SDO verifier (8-byte CAN frame)
fn sdo_abort_class_ok(b3:int, b2:int) -> int =
  let cls = b3 * 256 + b2 in
  (cls == 1283 || cls == 1284 || cls == 1537 || cls == 1538 ||
   cls == 1540 || cls == 1542 || cls == 1543 || cls == 1545 ||
   cls == 1546 || cls == 2048) ? 1 : 0;

fn sdo_verify_inner(s:ints, off:int, len:int) -> ints =
  len != 8 ? cj_set_err(s, 30) :
  let b0 = ints_get(s, off, 0) in
  let cs = u32_and(u32_shr(b0, 5), 7) in
  cs == 7 ? cj_set_err(s, 31) :
  cs == 4 ?
    (let b6 = ints_get(s, off + 6, 0) in
     let b7 = ints_get(s, off + 7, 0) in
     (b0 != 128 || sdo_abort_class_ok(b7, b6) == 0) ? cj_set_err(s, 32) :
     cj_set_err(ints_set(s, 4003, b7 * 256 + b6), 0)) :
  cj_set_err(ints_set(s, 4003, cs), 0);

fn sdo_verify_w(s:ints, off:int, len:int) -> ints =
  let s1 = cj_chk_bytes_w(s, off, len) in
  ints_get(s1, 4002, 0) != 0 ? s1 : sdo_verify_inner(s1, off, len);

// Selftest helpers
fn st_clr_step(s:ints, i:int, d:int) -> ints = ints_set(s, 2064 + i, 0);
fn st_clr(s:ints) -> ints = iterate(st_clr_step, 32, s, 0);
fn st_w(s:ints, idx:int, v:int) -> ints = ints_set(s, 2064 + idx, v);
fn st_inc_pass(s:ints) -> ints = let p = ints_get(s, 4000, 0) in ints_set(s, 4000, p + 1);
fn st_inc_tot(s:ints) -> ints = let t = ints_get(s, 4001, 0) in ints_set(s, 4001, t + 1);
fn st_chk(s:ints, exp_err:int) -> ints = let g = ints_get(s, 4002, -1) in st_inc_tot(g == exp_err ? st_inc_pass(s) : s);
fn st_chk_ok_val(s:ints, exp_v:int) -> ints =
  let e = ints_get(s, 4002, -1) in
  let v = ints_get(s, 4003, -1) in
  st_inc_tot((e == 0 && v == exp_v) ? st_inc_pass(s) : s);

fn st_run_isotp(s:ints) -> ints =
  // 1: valid CAN2.0 SF len=1
  let s1 = st_chk_ok_val(isotp_verify_w(st_w(st_clr(s), 0, 1), 2064, 8, -1, 0), 1) in
  // 2: valid CAN2.0 SF len=7
  let s2 = st_chk_ok_val(isotp_verify_w(st_w(st_clr(s1), 0, 7), 2064, 8, -1, 0), 7) in
  // 3: valid CAN-FD SF escape len=12
  let s3 = st_chk_ok_val(isotp_verify_w(st_w(st_w(st_clr(s2), 0, 0), 1, 12), 2064, 16, -1, 1), 12) in
  // 4: valid CAN-FD SF escape max len=62
  let s4 = st_chk_ok_val(isotp_verify_w(st_w(st_w(st_clr(s3), 0, 0), 1, 62), 2064, 64, -1, 1), 62) in
  // 5: valid FF 12-bit len=8
  let s5 = st_chk_ok_val(isotp_verify_w(st_w(st_w(st_clr(s4), 0, 16), 1, 8), 2064, 8, -1, 0), 8) in
  // 6: valid FF 12-bit max len=4095 (0x1F 0xFF)
  let s6 = st_chk_ok_val(isotp_verify_w(st_w(st_w(st_clr(s5), 0, 31), 1, 255), 2064, 8, -1, 0), 4095) in
  // 7: valid FF 32-bit escape len=4095
  let s7 = st_chk_ok_val(isotp_verify_w(st_w(st_w(st_w(st_w(st_clr(s6), 0, 16), 1, 0), 4, 15), 5, 255), 2064, 8, -1, 0), 4095) in
  // 8: valid CF SN=0 matching exp_sn=16 (rollover)
  let s8 = st_chk_ok_val(isotp_verify_w(st_w(st_clr(s7), 0, 32), 2064, 8, 16, 0), 0) in
  // 9: valid CF SN=15 matching exp_sn=15
  let s9 = st_chk_ok_val(isotp_verify_w(st_w(st_clr(s8), 0, 47), 2064, 8, 15, 0), 15) in
  // 10: valid FC CTS (FS=0, BS=8, STmin=10)
  let s10 = st_chk(isotp_verify_w(st_w(st_w(st_w(st_clr(s9), 0, 48), 1, 8), 2, 10), 2064, 8, -1, 0), 0) in
  // 11: valid FC WAIT (FS=1, STmin=0xF1=241 100us)
  let s11 = st_chk(isotp_verify_w(st_w(st_w(st_w(st_clr(s10), 0, 49), 1, 0), 2, 241), 2064, 8, -1, 0), 0) in
  // 12: valid FC OVFLW (FS=2, STmin=0xF9=249 900us)
  let s12 = st_chk(isotp_verify_w(st_w(st_w(st_w(st_clr(s11), 0, 50), 1, 0), 2, 249), 2064, 8, -1, 0), 0) in
  // 13: reserved PCI nibble 4 -> 10
  let s13 = st_chk(isotp_verify_w(st_w(st_clr(s12), 0, 64), 2064, 8, -1, 0), 10) in
  // 14: reserved PCI nibble 15 -> 10
  let s14 = st_chk(isotp_verify_w(st_w(st_clr(s13), 0, 240), 2064, 8, -1, 0), 10) in
  // 15: CAN2.0 SF len=0 -> 11
  let s15 = st_chk(isotp_verify_w(st_w(st_clr(s14), 0, 0), 2064, 8, -1, 0), 11) in
  // 16: CAN2.0 SF len=8 -> 11
  let s16 = st_chk(isotp_verify_w(st_w(st_clr(s15), 0, 8), 2064, 8, -1, 0), 11) in
  // 17: CAN-FD SF escape len=63 (>62) -> 11
  let s17 = st_chk(isotp_verify_w(st_w(st_w(st_clr(s16), 0, 0), 1, 63), 2064, 64, -1, 1), 11) in
  // 18: SF truncated frame (declared 5, len 4) -> 11
  let s18 = st_chk(isotp_verify_w(st_w(st_clr(s17), 0, 5), 2064, 4, -1, 0), 11) in
  // 19: FF len=7 (<8) -> 12
  let s19 = st_chk(isotp_verify_w(st_w(st_w(st_clr(s18), 0, 16), 1, 7), 2064, 8, -1, 0), 12) in
  // 20: FF truncated frame (len=7) -> 12
  let s20 = st_chk(isotp_verify_w(st_w(st_w(st_clr(s19), 0, 16), 1, 10), 2064, 7, -1, 0), 12) in
  // 21: FF 32-bit anti-DoS cap exceeded (4096) -> 12
  let s21 = st_chk(isotp_verify_w(st_w(st_w(st_w(st_w(st_clr(s20), 0, 16), 1, 0), 4, 16), 5, 0), 2064, 8, -1, 0), 12) in
  // 22: CF wrong SN (got 2, exp 1) -> 13
  let s22 = st_chk(isotp_verify_w(st_w(st_clr(s21), 0, 34), 2064, 8, 1, 0), 13) in
  // 23: FC invalid FS=3 -> 14
  let s23 = st_chk(isotp_verify_w(st_w(st_w(st_w(st_clr(s22), 0, 51), 1, 0), 2, 0), 2064, 8, -1, 0), 14) in
  // 24: FC reserved STmin=0x80 (128) -> 14
  st_chk(isotp_verify_w(st_w(st_w(st_w(st_clr(s23), 0, 48), 1, 0), 2, 128), 2064, 8, -1, 0), 14);

fn st_run_j1939(s:ints) -> ints =
  // 25: valid PDU2 EEC1 (0x0CF00400 = 217056256) -> PGN 0x00F004 (61444)
  let s1 = st_chk_ok_val(j1939_verify_w(s, 217056256), 61444) in
  // 26: valid PDU2 EBC1 (0x18F0010B = 418382091) -> PGN 0x00F001 (61441)
  let s2 = st_chk_ok_val(j1939_verify_w(s1, 418382091), 61441) in
  // 27: valid PDU1 Request (0x18EAFF00 = 418053888) -> PGN 0x00EA00 (59904)
  let s3 = st_chk_ok_val(j1939_verify_w(s2, 418053888), 59904) in
  // 28: valid PDU1 DM11 (0x18DA10F9 = 416944377) -> PGN 0x00DA00 (55808)
  let s4 = st_chk_ok_val(j1939_verify_w(s3, 416944377), 55808) in
  // 29: valid DP=1 PDU2 (0x19F00401 = 435160065) -> PGN 0x01F004 (126980)
  let s5 = st_chk_ok_val(j1939_verify_w(s4, 435160065), 126980) in
  // 30: valid max SA=253 (0x18F004FD = 418383101) -> PGN 61444
  let s6 = st_chk_ok_val(j1939_verify_w(s5, 418383101), 61444) in
  // 31: ID > 29-bit (0x20000000 = 536870912) -> 20
  let s7 = st_chk(j1939_verify_w(s6, 536870912), 20) in
  // 32: negative ID (-1) -> 20
  let s8 = st_chk(j1939_verify_w(s7, -1), 20) in
  // 33: EDP=1 reserved bit set (0x02F00400 = 49284096) -> 21
  let s9 = st_chk(j1939_verify_w(s8, 49284096), 21) in
  // 34: SA=0xFE (254 null) -> 22
  let s10 = st_chk(j1939_verify_w(s9, 217056510), 22) in
  // 35: SA=0xFF (255 global) -> 22
  st_chk(j1939_verify_w(s10, 217056511), 22);

fn st_run_canopen(s:ints) -> ints =
  // 36: valid SDO upload initiate request (cs=2 -> b0=0x40=64)
  let s1 = st_chk_ok_val(sdo_verify_w(st_w(st_clr(s), 0, 64), 2064, 8), 2) in
  // 37: valid SDO download initiate request (cs=1 -> b0=0x23=35)
  let s2 = st_chk_ok_val(sdo_verify_w(st_w(st_clr(s1), 0, 35), 2064, 8), 1) in
  // 38: valid SDO download segment (cs=0 -> b0=0x00=0)
  let s3 = st_chk_ok_val(sdo_verify_w(st_w(st_clr(s2), 0, 0), 2064, 8), 0) in
  // 39: valid SDO upload segment (cs=3 -> b0=0x60=96)
  let s4 = st_chk_ok_val(sdo_verify_w(st_w(st_clr(s3), 0, 96), 2064, 8), 3) in
  // 40: valid SDO abort 0x06020000 (object does not exist)
  let s5 = st_chk_ok_val(sdo_verify_w(st_w(st_w(st_w(st_clr(s4), 0, 128), 6, 2), 7, 6), 2064, 8), 1538) in
  // 41: SDO wrong length (7) -> 30
  let s6 = st_chk(sdo_verify_w(st_w(st_clr(s5), 0, 64), 2064, 7), 30) in
  // 42: SDO reserved cs=7 (b0=0xE0=224) -> 31
  let s7 = st_chk(sdo_verify_w(st_w(st_clr(s6), 0, 224), 2064, 8), 31) in
  // 43: SDO abort with non-0x80 b0 (0x81) -> 32
  let s8 = st_chk(sdo_verify_w(st_w(st_w(st_w(st_clr(s7), 0, 129), 6, 2), 7, 6), 2064, 8), 32) in
  // 44: SDO abort with zero/invalid abort code -> 32
  st_chk(sdo_verify_w(st_w(st_clr(s8), 0, 128), 2064, 8), 32);

fn st_selftest(s:ints) -> ints =
  let s0 = ints_set(ints_set(s, 4000, 0), 4001, 0) in
  let s1 = st_run_isotp(s0) in
  let s2 = st_run_j1939(s1) in
  let s3 = st_run_canopen(s2) in
  let pass_n = ints_get(s3, 4000, 0) in
  let tot_n = ints_get(s3, 4001, 0) in
  let ok = (pass_n == tot_n && tot_n == 44) ? 1 : 0 in
  cj_finish(s3, ok, ok == 1 ? 0 : 90, 0, pass_n, tot_n);

fn cj_finish_err(s:ints) -> ints =
  let err = ints_get(s, 4002, 99) in
  cj_finish(s, err == 0 ? 1 : 0, err, ints_get(s, 4003, 0), 0, 0);

fn cj_dispatch(s:ints, op:int) -> ints =
  let p0 = ints_get(s, 2050, 0) in
  let p1 = ints_get(s, 2051, -1) in
  let p2 = ints_get(s, 2052, 0) in
  op == 99 ? st_selftest(s) :
  op == 1 ? cj_finish_err(isotp_verify_w(s, 2064, p0, p1, p2)) :
  op == 2 ? cj_finish_err(j1939_verify_w(s, p0)) :
  op == 3 ? cj_finish_err(sdo_verify_w(s, 2064, p0)) :
  cj_finish(s, 0, 99, 0, 0, 0);

fn can_isotp_j1939_pure_gs_gate_main(s:ints) -> ints =
  ints_len(s) < 4096 ? s :
  ints_get(s, 2048, 0) != cj_magic() ? cj_finish(s, 0, 99, 0, 0, 0) :
  cj_dispatch(s, ints_get(s, 2049, 0));
