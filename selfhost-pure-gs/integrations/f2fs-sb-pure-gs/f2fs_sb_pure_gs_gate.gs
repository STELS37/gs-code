// Pure-GS zero-libc Linux F2FS Superblock security guard gate.
// Strict linear s:ints, zero recursion, zero nested iterate, no bit-31 shifts.
//
// Region ABI (8192 i32 words / 32768 B LE):
//   s[0..255]     : F2FS superblock bytes (1 byte per word, & 255)
//   s[1024]       : err code (0=OK, 1..12)
//   s[7936..7943] : summary (overall_ok, passed, total, last_fail, parse_ok, guard_ok, abi_ver=1, magic=1177700179)
//   s[7944..7985] : per-check PASS(1)/FAIL(0) for checks 1..42

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn zero_step(s:ints, i:int, base:int) -> ints = w(s, base + i, 0);
fn zero_range(s:ints, base:int, n:int) -> ints = iterate(zero_step, n, s, base);

fn set_err(s:ints, e:int) -> ints =
  (r(s, 1024) == 0) ? w(s, 1024, e) : s;

fn rb(s:ints, off:int) -> int = r(s, off) & 255;

fn rle16(s:ints, off:int) -> int = rb(s, off) + rb(s, off + 1) * 256;

// Safe LE32 decoder returning -1 if bit 31 is set (avoids signed overflow).
fn rle32_pos(s:ints, off:int) -> int =
  (rb(s, off + 3) >= 128)
    ? -1
    : rb(s, off) + rb(s, off + 1) * 256 + rb(s, off + 2) * 65536 + rb(s, off + 3) * 16777216;

// Exact LE magic 0xF2F52010 = 0x10 0x20 0xF5 0xF2 (16, 32, 245, 242)
fn chk_magic(s:ints) -> int =
  (rb(s, 0) == 16 && rb(s, 1) == 32 && rb(s, 2) == 245 && rb(s, 3) == 242) ? 1 : 0;

// Non-zero UUID at bytes 108..123
fn uuid_nz_step(s:ints, i:int, unused:int) -> ints =
  (rb(s, 108 + i) != 0) ? w(s, 1025, 1) : s;

fn chk_uuid_nz(s:ints) -> ints =
  iterate(uuid_nz_step, 16, w(s, 1025, 0), 0);

// Anti-overflow check: a + b * 512 <= c (with a, b >= 0)
fn region_fits(a:int, segs:int, next_a:int) -> int =
  (a <= 0 || segs <= 0 || next_a <= a) ? 0 :
  (segs > (next_a - a) / 512) ? 0 : 1;

fn verify_layout(s:ints) -> ints =
  let sc = rle32_pos(s, 44) in
  let sc_cp = rle32_pos(s, 48) in
  let sc_sit = rle32_pos(s, 52) in
  let sc_nat = rle32_pos(s, 56) in
  let sc_ssa = rle32_pos(s, 60) in
  let sc_main = rle32_pos(s, 64) in
  let cp = rle32_pos(s, 72) in
  let sit = rle32_pos(s, 76) in
  let nat = rle32_pos(s, 80) in
  let ssa = rle32_pos(s, 84) in
  let main_a = rle32_pos(s, 88) in
  let rino = rle32_pos(s, 92) in
  (sc <= 0 || sc_cp <= 0 || sc_sit <= 0 || sc_nat <= 0 || sc_ssa <= 0 || sc_main <= 0) ? set_err(s, 10) :
  ((sc_cp > sc || sc_sit > sc - sc_cp || sc_nat > sc - sc_cp - sc_sit ||
    sc_ssa > sc - sc_cp - sc_sit - sc_nat || sc_main > sc - sc_cp - sc_sit - sc_nat - sc_ssa) ? set_err(s, 10) :
  ((cp <= 0 || sit <= cp || nat <= sit || ssa <= nat || main_a <= ssa ||
    region_fits(cp, sc_cp, sit) == 0 ||
    region_fits(sit, sc_sit, nat) == 0 ||
    region_fits(nat, sc_nat, ssa) == 0 ||
    region_fits(ssa, sc_ssa, main_a) == 0) ? set_err(s, 11) :
  ((rino < 3) ? set_err(s, 12) : s)));

fn verify_params(s:ints) -> ints =
  let lss = rle32_pos(s, 8) in
  let lspb = rle32_pos(s, 12) in
  let lbs = rle32_pos(s, 16) in
  let lbps = rle32_pos(s, 20) in
  let sps = rle32_pos(s, 24) in
  let spz = rle32_pos(s, 28) in
  let csum_off = rle32_pos(s, 32) in
  (lss < 9 || lss > 12) ? set_err(s, 3) :
  ((lspb != 12 - lss) ? set_err(s, 4) :
  ((lbs != 12) ? set_err(s, 5) :
  ((lbps != 9) ? set_err(s, 6) :
  ((sps < 1 || spz < 1) ? set_err(s, 7) :
  ((csum_off < 0 || csum_off > 4092 || (csum_off & 3) != 0) ? set_err(s, 8) :
  ((r(chk_uuid_nz(s), 1025) == 0) ? set_err(s, 9) :
  verify_layout(s)))))));

fn verify_f2fs(s:ints) -> ints =
  let s0 = w(s, 1024, 0) in
  (chk_magic(s0) == 0) ? set_err(s0, 1) :
  ((rle16(s0, 4) != 1) ? set_err(s0, 2) :
  verify_params(s0));

// ---------------------------------------------------------------------------
// Recording helpers
// ---------------------------------------------------------------------------
fn rec_res(s:ints, idx:int, ok:int) -> ints =
  w(w(w(w(s, 7944 + (idx - 1), ok), 7938, r(s, 7938) + 1),
      7937, r(s, 7937) + ok),
    7939, (ok == 0) ? idx : r(s, 7939));

fn rec_zero(s:ints, idx:int) -> ints = rec_res(s, idx, (r(s, 1024) == 0) ? 1 : 0);
fn rec_err(s:ints, idx:int, exp:int) -> ints = rec_res(s, idx, (r(s, 1024) == exp) ? 1 : 0);

// ---------------------------------------------------------------------------
// Fixture builders
// ---------------------------------------------------------------------------
fn wle32(s:ints, off:int, v:int) -> ints =
  w(w(w(w(s, off, v & 255), off + 1, (v / 256) & 255), off + 2, (v / 65536) & 255), off + 3, (v / 16777216) & 127);

// Standard valid F2FS SB:
//   lss=9, lspb=3, lbs=12, lbps=9, sps=1, spz=1, csum_off=0
//   sc=100 (ckpt=2, sit=2, nat=2, ssa=1, main=93)
//   cp=512, sit=1536, nat=2560, ssa=3584, main=4096, root_ino=3, uuid[0]=0xA5
fn mk_std(s:ints) -> ints =
  w(
    wle32(wle32(wle32(wle32(wle32(wle32(
      wle32(wle32(wle32(wle32(wle32(wle32(
        wle32(wle32(wle32(wle32(wle32(wle32(wle32(
          w(w(w(w(w(w(zero_range(s, 0, 256), 0, 16), 1, 32), 2, 245), 3, 242), 4, 1), 5, 0),
          8, 9), 12, 3), 16, 12), 20, 9), 24, 1), 28, 1), 32, 0),
        44, 100), 48, 2), 52, 2), 56, 2), 60, 1), 64, 93),
      72, 512), 76, 1536), 80, 2560), 84, 3584), 88, 4096), 92, 3),
    108, 165);

// ---------------------------------------------------------------------------
// 42 Checks (1..16 valid, 17..42 framing/security rejects)
// ---------------------------------------------------------------------------
fn t01(s:ints) -> ints = rec_zero(verify_f2fs(mk_std(s)), 1);
fn t02(s:ints) -> ints = rec_zero(verify_f2fs(wle32(wle32(mk_std(s), 8, 10), 12, 2)), 2);       // 1K sector
fn t03(s:ints) -> ints = rec_zero(verify_f2fs(wle32(wle32(mk_std(s), 8, 11), 12, 1)), 3);       // 2K sector
fn t04(s:ints) -> ints = rec_zero(verify_f2fs(wle32(wle32(mk_std(s), 8, 12), 12, 0)), 4);       // 4K sector
fn t05(s:ints) -> ints = rec_zero(verify_f2fs(wle32(wle32(mk_std(s), 24, 4), 28, 2)), 5);       // sps=4, spz=2
fn t06(s:ints) -> ints = rec_zero(verify_f2fs(wle32(mk_std(s), 32, 4092)), 6);                  // max csum_off
fn t07(s:ints) -> ints = rec_zero(verify_f2fs(wle32(mk_std(s), 32, 1024)), 7);                  // aligned csum_off
fn t08(s:ints) -> ints = rec_zero(verify_f2fs(wle32(mk_std(s), 92, 4)), 8);                     // root_ino=4
fn t09(s:ints) -> ints = rec_zero(verify_f2fs(w(w(mk_std(s), 108, 0), 123, 1)), 9);             // uuid last byte
fn t10(s:ints) -> ints = rec_zero(verify_f2fs(wle32(mk_std(s), 64, 1)), 10);                    // slack segments ok
fn t11(s:ints) -> ints = rec_zero(verify_f2fs(wle32(mk_std(s), 88, 8192)), 11);                 // gap before main
fn t12(s:ints) -> ints = rec_zero(verify_f2fs(wle32(wle32(mk_std(s), 72, 1), 76, 1536)), 12);   // cp=1
fn t13(s:ints) -> ints = rec_zero(verify_f2fs(wle32(mk_std(s), 44, 1000)), 13);                 // larger total segs
fn t14(s:ints) -> ints = rec_zero(verify_f2fs(wle32(wle32(wle32(mk_std(s), 48, 1), 52, 1), 56, 1)), 14); // 1 seg each
fn t15(s:ints) -> ints = rec_zero(verify_f2fs(wle32(mk_std(s), 24, 16)), 15);                   // sps=16
fn t16(s:ints) -> ints = rec_zero(verify_f2fs(wle32(mk_std(s), 28, 8)), 16);                    // spz=8

// Rejects 17..19: bad magic (err 1)
fn t17(s:ints) -> ints = rec_err(verify_f2fs(w(mk_std(s), 0, 17)), 17, 1);
fn t18(s:ints) -> ints = rec_err(verify_f2fs(w(mk_std(s), 3, 243)), 18, 1);
fn t19(s:ints) -> ints = rec_err(verify_f2fs(wle32(mk_std(s), 0, 0)), 19, 1);

// Rejects 20..21: bad major_ver (err 2)
fn t20(s:ints) -> ints = rec_err(verify_f2fs(w(mk_std(s), 4, 0)), 20, 2);
fn t21(s:ints) -> ints = rec_err(verify_f2fs(w(mk_std(s), 4, 2)), 21, 2);

// Rejects 22..23: bad log_sectorsize (err 3)
fn t22(s:ints) -> ints = rec_err(verify_f2fs(wle32(mk_std(s), 8, 8)), 22, 3);
fn t23(s:ints) -> ints = rec_err(verify_f2fs(wle32(mk_std(s), 8, 13)), 23, 3);

// Rejects 24..25: bad log_sectors_per_block (err 4)
fn t24(s:ints) -> ints = rec_err(verify_f2fs(wle32(mk_std(s), 12, 2)), 24, 4);
fn t25(s:ints) -> ints = rec_err(verify_f2fs(wle32(mk_std(s), 12, 4)), 25, 4);

// Reject 26: bad log_blocksize (err 5)
fn t26(s:ints) -> ints = rec_err(verify_f2fs(wle32(mk_std(s), 16, 13)), 26, 5);

// Reject 27: bad log_blocks_per_seg (err 6)
fn t27(s:ints) -> ints = rec_err(verify_f2fs(wle32(mk_std(s), 20, 8)), 27, 6);

// Rejects 28..29: bad segs_per_sec / secs_per_zone (err 7)
fn t28(s:ints) -> ints = rec_err(verify_f2fs(wle32(mk_std(s), 24, 0)), 28, 7);
fn t29(s:ints) -> ints = rec_err(verify_f2fs(wle32(mk_std(s), 28, 0)), 29, 7);

// Rejects 30..31: bad checksum_offset (err 8)
fn t30(s:ints) -> ints = rec_err(verify_f2fs(wle32(mk_std(s), 32, 4096)), 30, 8);
fn t31(s:ints) -> ints = rec_err(verify_f2fs(wle32(mk_std(s), 32, 1025)), 31, 8);

// Reject 32: all-zero uuid (err 9)
fn t32(s:ints) -> ints = rec_err(verify_f2fs(w(mk_std(s), 108, 0)), 32, 9);

// Rejects 33..35: segment_count / sum overflow (err 10)
fn t33(s:ints) -> ints = rec_err(verify_f2fs(wle32(mk_std(s), 44, 0)), 33, 10);
fn t34(s:ints) -> ints = rec_err(verify_f2fs(wle32(mk_std(s), 64, 94)), 34, 10);
fn t35(s:ints) -> ints = rec_err(verify_f2fs(wle32(mk_std(s), 48, 0)), 35, 10);

// Rejects 36..40: region blkaddr zero / non-monotonic / overlap (err 11)
fn t36(s:ints) -> ints = rec_err(verify_f2fs(wle32(mk_std(s), 72, 0)), 36, 11);
fn t37(s:ints) -> ints = rec_err(verify_f2fs(wle32(mk_std(s), 76, 1535)), 37, 11);      // cp overlaps sit
fn t38(s:ints) -> ints = rec_err(verify_f2fs(wle32(mk_std(s), 80, 2559)), 38, 11);      // sit overlaps nat
fn t39(s:ints) -> ints = rec_err(verify_f2fs(wle32(mk_std(s), 84, 3583)), 39, 11);      // nat overlaps ssa
fn t40(s:ints) -> ints = rec_err(verify_f2fs(wle32(mk_std(s), 88, 3584)), 40, 11);      // ssa overlaps main

// Rejects 41..42: bad root_ino (err 12)
fn t41(s:ints) -> ints = rec_err(verify_f2fs(wle32(mk_std(s), 92, 2)), 41, 12);
fn t42(s:ints) -> ints = rec_err(verify_f2fs(wle32(mk_std(s), 92, 0)), 42, 12);

fn run_p1(s:ints) -> ints = t11(t10(t09(t08(t07(t06(t05(t04(t03(t02(t01(s)))))))))));
fn run_p2(s:ints) -> ints = t22(t21(t20(t19(t18(t17(t16(t15(t14(t13(t12(s)))))))))));
fn run_p3(s:ints) -> ints = t32(t31(t30(t29(t28(t27(t26(t25(t24(t23(s))))))))));
fn run_p4(s:ints) -> ints = t42(t41(t40(t39(t38(t37(t36(t35(t34(t33(s))))))))));

fn finalize(s:ints) -> ints =
  let ok = (r(s, 7937) == 42 && r(s, 7938) == 42) ? 1 : 0 in
  w(w(w(w(w(s, 7936, ok), 7940, ok), 7941, ok), 7942, 1), 7943, 1177700179);

fn main(s:ints) -> ints =
  finalize(run_p4(run_p3(run_p2(run_p1(zero_range(s, 7936, 50))))));
