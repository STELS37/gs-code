// Pure-GS zero-libc CP/M 2.2 (15B) / 3.0 (17B) Disk Parameter Block (DPB)
// geometry & directory allocation bitmap validator.
// Strict linear s:ints, flat iterate(), no nested iterate, no bit-31 shifts.
// Memory map (geo 8192):
//   0..3       : output header [magic=0x43504D33 ("CPM3"), pass_count, total_tests, det_sum]
//   512..523   : parser state
//     515: err, 516: spt, 517: block_size, 518: dsm, 519: drm,
//     520: al_bits, 521: dir_blocks, 522: off, 523: cks
//   1024..1055 : DPB byte buffer (15 bytes for CP/M 2.2, 17 bytes for CP/M 3.0)
//   4000..4063 : self-test result slots (1=PASS, 0=FAIL)
//   7031       : deterministic checksum accumulator
// Error codes:
//   0=ok, 1=trunc_dpb, 2=bad_spt, 3=bad_bsh, 4=bsh_blm_mismatch,
//   5=bad_exm, 6=bad_dsm, 7=bad_drm, 8=bad_al, 9=bad_off,
//   10=bad_psh, 11=psh_phm_mismatch

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);
fn add_at(s:ints, i:int, d:int) -> ints =
  let cur = r(s, i) in
  w(s, i, cur + d);

fn b(s:ints, off:int) -> int = r(s, 1024 + off);
fn wr_u8(s:ints, off:int, v:int) -> ints = w(s, 1024 + off, v & 255);
fn wr_u16le(s:ints, off:int, v:int) -> ints =
  let s1 = wr_u8(s, off, v & 255) in
  wr_u8(s1, off + 1, (v >> 8) & 255);

fn rd_u16le(s:ints, off:int) -> int =
  b(s, off) + (b(s, off + 1) * 256);

fn zero_buf_step(s:ints, i:int, dummy:int) -> ints =
  wr_u8(s, i, 0);

fn clear_buf(s:ints) -> ints =
  iterate(zero_buf_step, 32, s, 0);

fn init_state(s:ints) -> ints =
  let s1 = w(s, 515, 0) in
  let s2 = w(s1, 516, 0) in
  let s3 = w(s2, 517, 0) in
  let s4 = w(s3, 518, 0) in
  let s5 = w(s4, 519, 0) in
  let s6 = w(s5, 520, 0) in
  let s7 = w(s6, 521, 0) in
  let s8 = w(s7, 522, 0) in
  w(s8, 523, 0);

fn expected_blm(bsh:int) -> int =
  (bsh == 3) ? 7 :
  (bsh == 4) ? 15 :
  (bsh == 5) ? 31 :
  (bsh == 6) ? 63 :
  (bsh == 7) ? 127 : -1;

fn block_size_from_bsh(bsh:int) -> int =
  (bsh == 3) ? 1024 :
  (bsh == 4) ? 2048 :
  (bsh == 5) ? 4096 :
  (bsh == 6) ? 8192 :
  (bsh == 7) ? 16384 : 0;

fn expected_phm(psh:int) -> int =
  (psh == 0) ? 0 :
  (psh == 1) ? 1 :
  (psh == 2) ? 3 :
  (psh == 3) ? 7 :
  (psh == 4) ? 15 :
  (psh == 5) ? 31 : -1;

fn exm_ok(e:int) -> int =
  (e == 0 || e == 1 || e == 3 || e == 7 || e == 15) ? 1 : 0;

fn popcnt8(x:int) -> int =
  (x & 1) + ((x >> 1) & 1) + ((x >> 2) & 1) + ((x >> 3) & 1) +
  ((x >> 4) & 1) + ((x >> 5) & 1) + ((x >> 6) & 1) + ((x >> 7) & 1);

fn ceil_div(num:int, den:int) -> int =
  (num + den - 1) / den;

fn __save_geom(s:ints, spt:int, bsz:int, dsm:int, drm:int) -> ints =
  let s1 = w(s, 516, spt) in
  let s2 = w(s1, 517, bsz) in
  let s3 = w(s2, 518, dsm) in
  w(s3, 519, drm);

fn __save_alloc(s:ints, al_bits:int, dir_blocks:int, cks:int, off:int) -> ints =
  let s1 = w(s, 520, al_bits) in
  let s2 = w(s1, 521, dir_blocks) in
  let s3 = w(s2, 523, cks) in
  w(s3, 522, off);

fn __check_cpm3(s:ints, ver:int) -> ints =
  (ver != 3) ? s :
  let psh = b(s, 15) in
  let phm = b(s, 16) in
  (psh > 5) ? w(s, 515, 10) :
  (phm != expected_phm(psh)) ? w(s, 515, 11) : s;

fn __parse_alloc(s:ints, bsz:int, ver:int) -> ints =
  let drm = rd_u16le(s, 7) in
  let al0 = b(s, 9) in
  let al1 = b(s, 10) in
  let cks = rd_u16le(s, 11) in
  let off = rd_u16le(s, 13) in
  let al_bits = popcnt8(al0) + popcnt8(al1) in
  let dir_blocks = ceil_div((drm + 1) * 32, bsz) in
  (al_bits == 0 || al_bits < dir_blocks) ? w(s, 515, 8) :
  (off > 64) ? w(s, 515, 9) :
  let s1 = __save_alloc(s, al_bits, dir_blocks, cks, off) in
  __check_cpm3(s1, ver);

fn __parse_body(s:ints, ver:int) -> ints =
  let spt = rd_u16le(s, 0) in
  let bsh = b(s, 2) in
  let blm = b(s, 3) in
  let exm = b(s, 4) in
  let dsm = rd_u16le(s, 5) in
  let drm = rd_u16le(s, 7) in
  (spt < 8 || spt > 1024) ? w(s, 515, 2) :
  (bsh < 3 || bsh > 7) ? w(s, 515, 3) :
  (blm != expected_blm(bsh)) ? w(s, 515, 4) :
  (exm_ok(exm) == 0) ? w(s, 515, 5) :
  (dsm < 1 || dsm > 65534) ? w(s, 515, 6) :
  (drm < 15 || drm > 4095) ? w(s, 515, 7) :
  let bsz = block_size_from_bsh(bsh) in
  let s1 = __save_geom(s, spt, bsz, dsm, drm) in
  __parse_alloc(s1, bsz, ver);

fn parse_dpb(s:ints, buf_len:int, ver:int) -> ints =
  let s0 = init_state(s) in
  let min_len = (ver == 3) ? 17 : 15 in
  (buf_len < min_len) ? w(s0, 515, 1) :
  __parse_body(s0, ver);

fn wr_dpb(s:ints, spt:int, bsh:int, blm:int, exm:int, dsm:int) -> ints =
  let s0 = clear_buf(s) in
  let s1 = wr_u16le(s0, 0, spt) in
  let s2 = wr_u8(s1, 2, bsh) in
  let s3 = wr_u8(s2, 3, blm) in
  let s4 = wr_u8(s3, 4, exm) in
  wr_u16le(s4, 5, dsm);

fn wr_tail(s:ints, drm:int, al0:int, al1:int, cks:int, off:int) -> ints =
  let s1 = wr_u16le(s, 7, drm) in
  let s2 = wr_u8(s1, 9, al0) in
  let s3 = wr_u8(s2, 10, al1) in
  let s4 = wr_u16le(s3, 11, cks) in
  wr_u16le(s4, 13, off);

fn wr_v3(s:ints, psh:int, phm:int) -> ints =
  let s1 = wr_u8(s, 15, psh) in
  wr_u8(s1, 16, phm);

// Classic IBM 8" SSSD CP/M 2.2 DPB helper (26 spt, 1K blocks, 243 blocks, 64 dir entries)
fn mk_ibm8(s:ints) -> ints =
  wr_tail(wr_dpb(s, 26, 3, 7, 0, 242), 63, 192, 0, 16, 2);

fn record_test(s:ints, tid:int, ok:int) -> ints =
  let s1 = w(s, 4000 + tid, ok) in
  let s2 = (ok == 1) ? add_at(s1, 1, 1) : s1 in
  add_at(s2, 7031, (ok == 1) ? (tid + 1) : 0);

fn check_err(s:ints, tid:int, exp:int) -> ints =
  let ok = (r(s, 515) == exp) ? 1 : 0 in
  record_test(s, tid, ok);

// T01: valid IBM 8" SSSD CP/M 2.2 DPB
fn t01(s:ints) -> ints =
  let s1 = parse_dpb(mk_ibm8(s), 15, 2) in
  let ok = (r(s1, 515) == 0 && r(s1, 517) == 1024 && r(s1, 520) == 2 && r(s1, 521) == 2) ? 1 : 0 in
  record_test(s1, 0, ok);

// T02..T05: valid bsh=4 (2K), bsh=5 (4K), bsh=6 (8K), bsh=7 (16K)
fn t02(s:ints) -> ints = check_err(parse_dpb(wr_tail(wr_dpb(s, 32, 4, 15, 1, 500), 63, 128, 0, 16, 2), 15, 2), 1, 0);
fn t03(s:ints) -> ints = check_err(parse_dpb(wr_tail(wr_dpb(s, 64, 5, 31, 3, 1000), 127, 128, 0, 32, 2), 15, 2), 2, 0);
fn t04(s:ints) -> ints = check_err(parse_dpb(wr_tail(wr_dpb(s, 128, 6, 63, 7, 2000), 255, 128, 0, 64, 1), 15, 2), 3, 0);
fn t05(s:ints) -> ints = check_err(parse_dpb(wr_tail(wr_dpb(s, 256, 7, 127, 15, 4000), 511, 128, 0, 128, 0), 15, 2), 4, 0);

// T06: valid CP/M 3.0 DPB (psh=2, phm=3 => 512B physical sectors)
fn t06(s:ints) -> ints = check_err(parse_dpb(wr_v3(mk_ibm8(s), 2, 3), 17, 3), 5, 0);

// T07..T09: truncation (buf_len=0, 14 in v2, 16 in v3)
fn t07(s:ints) -> ints = check_err(parse_dpb(clear_buf(s), 0, 2), 6, 1);
fn t08(s:ints) -> ints = check_err(parse_dpb(mk_ibm8(s), 14, 2), 7, 1);
fn t09(s:ints) -> ints = check_err(parse_dpb(wr_v3(mk_ibm8(s), 0, 0), 16, 3), 8, 1);

// T10..T13: bad spt (0, 7, 1025, 65535)
fn t10(s:ints) -> ints = check_err(parse_dpb(wr_u16le(mk_ibm8(s), 0, 0), 15, 2), 9, 2);
fn t11(s:ints) -> ints = check_err(parse_dpb(wr_u16le(mk_ibm8(s), 0, 7), 15, 2), 10, 2);
fn t12(s:ints) -> ints = check_err(parse_dpb(wr_u16le(mk_ibm8(s), 0, 1025), 15, 2), 11, 2);
fn t13(s:ints) -> ints = check_err(parse_dpb(wr_u16le(mk_ibm8(s), 0, 65535), 15, 2), 12, 2);

// T14..T15: valid boundary spt (8, 1024)
fn t14(s:ints) -> ints = check_err(parse_dpb(wr_u16le(mk_ibm8(s), 0, 8), 15, 2), 13, 0);
fn t15(s:ints) -> ints = check_err(parse_dpb(wr_u16le(mk_ibm8(s), 0, 1024), 15, 2), 14, 0);

// T16..T18: bad bsh (0, 2, 8)
fn t16(s:ints) -> ints = check_err(parse_dpb(wr_u8(mk_ibm8(s), 2, 0), 15, 2), 15, 3);
fn t17(s:ints) -> ints = check_err(parse_dpb(wr_u8(mk_ibm8(s), 2, 2), 15, 2), 16, 3);
fn t18(s:ints) -> ints = check_err(parse_dpb(wr_u8(mk_ibm8(s), 2, 8), 15, 2), 17, 3);

// T19..T21: bsh/blm mismatch (bsh=3 blm=15, bsh=4 blm=7, bsh=7 blm=63)
fn t19(s:ints) -> ints = check_err(parse_dpb(wr_u8(mk_ibm8(s), 3, 15), 15, 2), 18, 4);
fn t20(s:ints) -> ints = check_err(parse_dpb(wr_tail(wr_dpb(s, 32, 4, 7, 1, 500), 63, 128, 0, 16, 2), 15, 2), 19, 4);
fn t21(s:ints) -> ints = check_err(parse_dpb(wr_tail(wr_dpb(s, 64, 7, 63, 15, 4000), 63, 128, 0, 16, 2), 15, 2), 20, 4);

// T22..T24: bad exm (2, 4, 16)
fn t22(s:ints) -> ints = check_err(parse_dpb(wr_u8(mk_ibm8(s), 4, 2), 15, 2), 21, 5);
fn t23(s:ints) -> ints = check_err(parse_dpb(wr_u8(mk_ibm8(s), 4, 4), 15, 2), 22, 5);
fn t24(s:ints) -> ints = check_err(parse_dpb(wr_u8(mk_ibm8(s), 4, 16), 15, 2), 23, 5);

// T25..T26: bad dsm (0, 65535)
fn t25(s:ints) -> ints = check_err(parse_dpb(wr_u16le(mk_ibm8(s), 5, 0), 15, 2), 24, 6);
fn t26(s:ints) -> ints = check_err(parse_dpb(wr_u16le(mk_ibm8(s), 5, 65535), 15, 2), 25, 6);

// T27..T28: valid boundary dsm (1, 65534)
fn t27(s:ints) -> ints = check_err(parse_dpb(wr_u16le(mk_ibm8(s), 5, 1), 15, 2), 26, 0);
fn t28(s:ints) -> ints = check_err(parse_dpb(wr_u16le(mk_ibm8(s), 5, 65534), 15, 2), 27, 0);

// T29..T30: bad drm (14, 4096)
fn t29(s:ints) -> ints = check_err(parse_dpb(wr_u16le(mk_ibm8(s), 7, 14), 15, 2), 28, 7);
fn t30(s:ints) -> ints = check_err(parse_dpb(wr_u16le(mk_ibm8(s), 7, 4096), 15, 2), 29, 7);

// T31..T32: valid boundary drm (15, 4095 with 16K blocks & 8 al bits)
fn t31(s:ints) -> ints = check_err(parse_dpb(wr_tail(wr_dpb(s, 26, 3, 7, 0, 242), 15, 128, 0, 4, 2), 15, 2), 30, 0);
fn t32(s:ints) -> ints = check_err(parse_dpb(wr_tail(wr_dpb(s, 26, 7, 127, 15, 242), 4095, 255, 0, 0, 2), 15, 2), 31, 0);

// T33..T35: bad al0/al1 (zero bitmap, insufficient 1 bit for 2 dir blocks, 15 bits for 16 blocks)
fn t33(s:ints) -> ints = check_err(parse_dpb(wr_tail(wr_dpb(s, 26, 3, 7, 0, 242), 63, 0, 0, 16, 2), 15, 2), 32, 8);
fn t34(s:ints) -> ints = check_err(parse_dpb(wr_tail(wr_dpb(s, 26, 3, 7, 0, 242), 63, 128, 0, 16, 2), 15, 2), 33, 8);
fn t35(s:ints) -> ints = check_err(parse_dpb(wr_tail(wr_dpb(s, 26, 3, 7, 0, 242), 511, 255, 254, 128, 2), 15, 2), 34, 8);

// T36: valid full 16-bit al0/al1 (512 dir entries @ 1K blocks = 16 blocks)
fn t36(s:ints) -> ints = check_err(parse_dpb(wr_tail(wr_dpb(s, 26, 3, 7, 0, 242), 511, 255, 255, 128, 2), 15, 2), 35, 0);

// T37..T38: bad off (65, 1000)
fn t37(s:ints) -> ints = check_err(parse_dpb(wr_u16le(mk_ibm8(s), 13, 65), 15, 2), 36, 9);
fn t38(s:ints) -> ints = check_err(parse_dpb(wr_u16le(mk_ibm8(s), 13, 1000), 15, 2), 37, 9);

// T39: valid boundary off=64
fn t39(s:ints) -> ints = check_err(parse_dpb(wr_u16le(mk_ibm8(s), 13, 64), 15, 2), 38, 0);

// T40..T41: CP/M 3.0 bad psh (6, 255)
fn t40(s:ints) -> ints = check_err(parse_dpb(wr_v3(mk_ibm8(s), 6, 63), 17, 3), 39, 10);
fn t41(s:ints) -> ints = check_err(parse_dpb(wr_v3(mk_ibm8(s), 255, 0), 17, 3), 40, 10);

// T42..T43: CP/M 3.0 psh/phm mismatch
fn t42(s:ints) -> ints = check_err(parse_dpb(wr_v3(mk_ibm8(s), 0, 1), 17, 3), 41, 11);
fn t43(s:ints) -> ints = check_err(parse_dpb(wr_v3(mk_ibm8(s), 5, 15), 17, 3), 42, 11);

// T44: valid CP/M 3.0 max psh=5, phm=31
fn t44(s:ints) -> ints = check_err(parse_dpb(wr_v3(mk_ibm8(s), 5, 31), 17, 3), 43, 0);

fn run_batch1(s:ints) -> ints =
  let s1 = t01(s) in let s2 = t02(s1) in let s3 = t03(s2) in let s4 = t04(s3) in
  let s5 = t05(s4) in let s6 = t06(s5) in let s7 = t07(s6) in let s8 = t08(s7) in
  let s9 = t09(s8) in let s10 = t10(s9) in t11(s10);

fn run_batch2(s:ints) -> ints =
  let s1 = t12(s) in let s2 = t13(s1) in let s3 = t14(s2) in let s4 = t15(s3) in
  let s5 = t16(s4) in let s6 = t17(s5) in let s7 = t18(s6) in let s8 = t19(s7) in
  let s9 = t20(s8) in let s10 = t21(s9) in t22(s10);

fn run_batch3(s:ints) -> ints =
  let s1 = t23(s) in let s2 = t24(s1) in let s3 = t25(s2) in let s4 = t26(s3) in
  let s5 = t27(s4) in let s6 = t28(s5) in let s7 = t29(s6) in let s8 = t30(s7) in
  let s9 = t31(s8) in let s10 = t32(s9) in t33(s10);

fn run_batch4(s:ints) -> ints =
  let s1 = t34(s) in let s2 = t35(s1) in let s3 = t36(s2) in let s4 = t37(s3) in
  let s5 = t38(s4) in let s6 = t39(s5) in let s7 = t40(s6) in let s8 = t41(s7) in
  let s9 = t42(s8) in let s10 = t43(s9) in t44(s10);

fn __finalize(s:ints) -> ints =
  let det = r(s, 7031) in
  let s1 = w(s, 0, 1129336115) in
  let s2 = w(s1, 2, 44) in
  w(s2, 3, det);

fn main(s:ints) -> ints =
  let s0 = w(s, 1, 0) in
  let s1 = w(s0, 7031, 0) in
  let s2 = run_batch1(s1) in
  let s3 = run_batch2(s2) in
  let s4 = run_batch3(s3) in
  let s5 = run_batch4(s4) in
  __finalize(s5);
