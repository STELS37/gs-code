// Pure-GS zero-libc Microsoft exFAT Main Boot Sector security guard gate.
// Strict linear s:ints, zero recursion, zero nested iterate, no bit-31 shifts.
//
// Region ABI (8192 i32 words / 32768 B LE):
//   s[0..511]     : exFAT Main Boot Sector bytes (1 byte per word, & 255)
//   s[1024]       : err code (0=OK, 1..14)
//   s[7936..7943] : summary (overall_ok, passed, total, last_fail, parse_ok, guard_ok, abi_ver=1, magic=1163413057)
//   s[7944..7985] : per-check PASS(1)/FAIL(0) for checks 1..42

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn zero_step(s:ints, i:int, base:int) -> ints = w(s, base + i, 0);
fn zero_range(s:ints, base:int, n:int) -> ints = iterate(zero_step, n, s, base);

fn set_err(s:ints, e:int) -> ints =
  (r(s, 1024) == 0) ? w(s, 1024, e) : s;

fn rb(s:ints, off:int) -> int = r(s, off) & 255;

// Safe LE32 decoder returning -1 if bit 31 is set (avoids signed overflow).
fn rle32_pos(s:ints, off:int) -> int =
  (rb(s, off + 3) >= 128)
    ? -1
    : rb(s, off) + rb(s, off + 1) * 256 + rb(s, off + 2) * 65536 + rb(s, off + 3) * 16777216;

fn rle32_is_zero(s:ints, off:int) -> int =
  (rb(s, off) == 0 && rb(s, off + 1) == 0 && rb(s, off + 2) == 0 && rb(s, off + 3) == 0) ? 1 : 0;

// Safe 2^n for 0 <= n <= 25 (strictly fits positive 31-bit signed i32).
fn pow2_step(acc:int, i:int) -> int = acc * 2;
fn pow2(n:int) -> int =
  (n <= 0) ? 1 :
  (n == 1) ? 2 :
  (n == 2) ? 4 :
  (n == 3) ? 8 :
  (n == 4) ? 16 :
  (n == 5) ? 32 :
  (n == 6) ? 64 :
  (n == 7) ? 128 :
  (n == 8) ? 256 :
  (n == 9) ? 512 :
  (n == 10) ? 1024 :
  (n == 11) ? 2048 :
  (n == 12) ? 4096 :
  (n == 13) ? 8192 :
  (n == 14) ? 16384 :
  (n == 15) ? 32768 :
  (n == 16) ? 65536 :
  (n == 17) ? 131072 :
  (n == 18) ? 262144 :
  (n == 19) ? 524288 :
  (n == 20) ? 1048576 :
  (n == 21) ? 2097152 :
  (n == 22) ? 4194304 :
  (n == 23) ? 8388608 :
  (n == 24) ? 16777216 :
  (n == 25) ? 33554432 : 0;

fn chk_jump(s:ints) -> int =
  (rb(s, 0) == 235 && rb(s, 1) == 118 && rb(s, 2) == 144) ? 1 : 0;

// "EXFAT   " = 69, 88, 70, 65, 84, 32, 32, 32
fn chk_oem(s:ints) -> int =
  (rb(s, 3) == 69 && rb(s, 4) == 88 && rb(s, 5) == 70 && rb(s, 6) == 65 &&
   rb(s, 7) == 84 && rb(s, 8) == 32 && rb(s, 9) == 32 && rb(s, 10) == 32) ? 1 : 0;

fn chk_mbz_step(s:ints, i:int, unused:int) -> ints =
  (rb(s, 11 + i) != 0) ? set_err(s, 3) : s;

fn chk_mbz(s:ints) -> ints = iterate(chk_mbz_step, 53, s, 0);

fn verify_geom(s:ints) -> ints =
  let bps = rb(s, 108) in
  let spc_shift = rb(s, 109) in
  let nfats = rb(s, 110) in
  let fat_off = rle32_pos(s, 80) in
  let fat_len = rle32_pos(s, 84) in
  let heap_off = rle32_pos(s, 88) in
  let ccnt = rle32_pos(s, 92) in
  let root = rle32_pos(s, 96) in
  let vol_hi_ok = rle32_is_zero(s, 76) in
  let vol_lo = rle32_pos(s, 72) in
  let spc = pow2(spc_shift) in
  (bps < 9 || bps > 12) ? set_err(s, 6) :
  ((spc_shift > 25 - bps || spc <= 0) ? set_err(s, 7) :
  ((nfats != 1 && nfats != 2) ? set_err(s, 8) :
  ((fat_off < 24) ? set_err(s, 9) :
  ((fat_len <= 0) ? set_err(s, 10) :
  ((heap_off < 0 || fat_len > (2147483647 - fat_off) / nfats || heap_off < fat_off + nfats * fat_len) ? set_err(s, 11) :
  ((ccnt < 1) ? set_err(s, 12) :
  ((root < 2 || root > ccnt + 1) ? set_err(s, 13) :
  ((vol_hi_ok == 0 || vol_lo < heap_off || ccnt > (vol_lo - heap_off) / spc) ? set_err(s, 14) : s))))))));

fn verify_hdr(s:ints) -> ints =
  (chk_jump(s) == 0) ? set_err(s, 1) :
  ((chk_oem(s) == 0) ? set_err(s, 2) :
  ((r(s, 1024) != 0) ? s :
  ((rb(s, 510) != 85 || rb(s, 511) != 170) ? set_err(s, 4) :
  ((rb(s, 104) != 0 || rb(s, 105) != 1) ? set_err(s, 5) :
  verify_geom(s)))));

fn verify_exfat(s:ints) -> ints =
  verify_hdr(chk_mbz(w(s, 1024, 0)));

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

fn mk_base(s:ints) -> ints =
  w(w(w(w(w(w(w(w(w(w(w(w(w(
    zero_range(s, 0, 512),
    0, 235), 1, 118), 2, 144),
    3, 69), 4, 88), 5, 70), 6, 65), 7, 84), 8, 32), 9, 32), 10, 32),
    510, 85), 511, 170);

fn set_rev_shifts(s:ints, bps:int, spc:int, nfats:int) -> ints =
  w(w(w(w(w(s, 104, 0), 105, 1), 108, bps), 109, spc), 110, nfats);

fn set_geom(s:ints, vol_lo:int, fat_off:int, fat_len:int, heap_off:int, ccnt:int, root:int) -> ints =
  wle32(wle32(wle32(wle32(wle32(wle32(s, 72, vol_lo), 80, fat_off), 84, fat_len), 88, heap_off), 92, ccnt), 96, root);

fn mk_std(s:ints) -> ints =
  set_geom(set_rev_shifts(mk_base(s), 9, 3, 1), 840, 24, 16, 40, 100, 2);

// ---------------------------------------------------------------------------
// 42 Checks (1..16 valid, 17..42 framing/security rejects)
// ---------------------------------------------------------------------------
fn t01(s:ints) -> ints = rec_zero(verify_exfat(mk_std(s)), 1);
fn t02(s:ints) -> ints = rec_zero(verify_exfat(set_geom(set_rev_shifts(mk_base(s), 9, 3, 2), 856, 24, 16, 56, 100, 2)), 2);
fn t03(s:ints) -> ints = rec_zero(verify_exfat(set_rev_shifts(mk_std(s), 10, 3, 1)), 3);
fn t04(s:ints) -> ints = rec_zero(verify_exfat(set_rev_shifts(mk_std(s), 11, 3, 1)), 4);
fn t05(s:ints) -> ints = rec_zero(verify_exfat(set_rev_shifts(mk_std(s), 12, 3, 1)), 5);
fn t06(s:ints) -> ints = rec_zero(verify_exfat(set_geom(set_rev_shifts(mk_base(s), 9, 0, 1), 140, 24, 16, 40, 100, 2)), 6);
fn t07(s:ints) -> ints = rec_zero(verify_exfat(set_geom(set_rev_shifts(mk_base(s), 9, 16, 1), 100000, 24, 16, 40, 1, 2)), 7);
fn t08(s:ints) -> ints = rec_zero(verify_exfat(set_geom(set_rev_shifts(mk_base(s), 12, 13, 1), 10000, 24, 16, 40, 1, 2)), 8);
fn t09(s:ints) -> ints = rec_zero(verify_exfat(set_geom(set_rev_shifts(mk_base(s), 9, 3, 1), 840, 24, 16, 40, 100, 101)), 9);
fn t10(s:ints) -> ints = rec_zero(verify_exfat(set_geom(set_rev_shifts(mk_base(s), 9, 0, 1), 26, 24, 1, 25, 1, 2)), 10);
fn t11(s:ints) -> ints = rec_zero(verify_exfat(set_geom(set_rev_shifts(mk_base(s), 9, 0, 1), 100, 24, 1, 25, 10, 2)), 11);
fn t12(s:ints) -> ints = rec_zero(verify_exfat(set_geom(set_rev_shifts(mk_base(s), 9, 0, 1), 200, 64, 16, 80, 100, 2)), 12);
fn t13(s:ints) -> ints = rec_zero(verify_exfat(set_geom(set_rev_shifts(mk_base(s), 9, 3, 1), 900, 24, 16, 100, 100, 2)), 13);
fn t14(s:ints) -> ints = rec_zero(verify_exfat(set_geom(set_rev_shifts(mk_base(s), 9, 2, 1), 440, 24, 16, 40, 100, 2)), 14);
fn t15(s:ints) -> ints = rec_zero(verify_exfat(set_geom(set_rev_shifts(mk_base(s), 9, 2, 1), 9999, 24, 16, 40, 100, 2)), 15);
fn t16(s:ints) -> ints = rec_zero(verify_exfat(set_geom(set_rev_shifts(mk_base(s), 9, 1, 2), 46, 24, 1, 26, 10, 5)), 16);

// Rejects 17..19: bad JumpBoot (err 1)
fn t17(s:ints) -> ints = rec_err(verify_exfat(w(mk_std(s), 0, 234)), 17, 1);
fn t18(s:ints) -> ints = rec_err(verify_exfat(w(mk_std(s), 1, 119)), 18, 1);
fn t19(s:ints) -> ints = rec_err(verify_exfat(w(mk_std(s), 2, 145)), 19, 1);

// Rejects 20..21: bad OEM ID (err 2)
fn t20(s:ints) -> ints = rec_err(verify_exfat(w(mk_std(s), 3, 78)), 20, 2);
fn t21(s:ints) -> ints = rec_err(verify_exfat(w(mk_std(s), 10, 88)), 21, 2);

// Rejects 22..24: MustBeZero dirty (err 3)
fn t22(s:ints) -> ints = rec_err(verify_exfat(w(mk_std(s), 11, 1)), 22, 3);
fn t23(s:ints) -> ints = rec_err(verify_exfat(w(mk_std(s), 37, 255)), 23, 3);
fn t24(s:ints) -> ints = rec_err(verify_exfat(w(mk_std(s), 63, 4)), 24, 3);

// Rejects 25..26: bad BootSignature (err 4)
fn t25(s:ints) -> ints = rec_err(verify_exfat(w(mk_std(s), 510, 84)), 25, 4);
fn t26(s:ints) -> ints = rec_err(verify_exfat(w(mk_std(s), 511, 171)), 26, 4);

// Rejects 27..28: bad FileSystemRevision (err 5)
fn t27(s:ints) -> ints = rec_err(verify_exfat(w(mk_std(s), 105, 2)), 27, 5);
fn t28(s:ints) -> ints = rec_err(verify_exfat(w(mk_std(s), 104, 1)), 28, 5);

// Rejects 29..30: bad BytesPerSectorShift (err 6)
fn t29(s:ints) -> ints = rec_err(verify_exfat(w(mk_std(s), 108, 8)), 29, 6);
fn t30(s:ints) -> ints = rec_err(verify_exfat(w(mk_std(s), 108, 13)), 30, 6);

// Rejects 31..32: bad SectorsPerClusterShift (err 7)
fn t31(s:ints) -> ints = rec_err(verify_exfat(set_rev_shifts(mk_std(s), 9, 17, 1)), 31, 7);
fn t32(s:ints) -> ints = rec_err(verify_exfat(set_rev_shifts(mk_std(s), 12, 14, 1)), 32, 7);

// Rejects 33..34: bad NumberOfFats (err 8)
fn t33(s:ints) -> ints = rec_err(verify_exfat(w(mk_std(s), 110, 0)), 33, 8);
fn t34(s:ints) -> ints = rec_err(verify_exfat(w(mk_std(s), 110, 3)), 34, 8);

// Reject 35: fat_offset < 24 (err 9)
fn t35(s:ints) -> ints = rec_err(verify_exfat(set_geom(set_rev_shifts(mk_base(s), 9, 3, 1), 840, 23, 16, 40, 100, 2)), 35, 9);

// Reject 36: fat_length == 0 (err 10)
fn t36(s:ints) -> ints = rec_err(verify_exfat(set_geom(set_rev_shifts(mk_base(s), 9, 3, 1), 840, 24, 0, 40, 100, 2)), 36, 10);

// Rejects 37..38: cluster_heap_offset overlap / overflow (err 11)
fn t37(s:ints) -> ints = rec_err(verify_exfat(set_geom(set_rev_shifts(mk_base(s), 9, 3, 2), 840, 24, 16, 55, 100, 2)), 37, 11);
fn t38(s:ints) -> ints = rec_err(verify_exfat(set_geom(set_rev_shifts(mk_base(s), 9, 3, 2), 840, 24, 1200000000, 40, 100, 2)), 38, 11);

// Reject 39: cluster_count == 0 (err 12)
fn t39(s:ints) -> ints = rec_err(verify_exfat(set_geom(set_rev_shifts(mk_base(s), 9, 3, 1), 840, 24, 16, 40, 0, 2)), 39, 12);

// Rejects 40..41: first_cluster_of_root out of bounds (err 13)
fn t40(s:ints) -> ints = rec_err(verify_exfat(set_geom(set_rev_shifts(mk_base(s), 9, 3, 1), 840, 24, 16, 40, 100, 1)), 40, 13);
fn t41(s:ints) -> ints = rec_err(verify_exfat(set_geom(set_rev_shifts(mk_base(s), 9, 3, 1), 840, 24, 16, 40, 100, 102)), 41, 13);

// Reject 42: volume_length too small (err 14)
fn t42(s:ints) -> ints = rec_err(verify_exfat(set_geom(set_rev_shifts(mk_base(s), 9, 3, 1), 839, 24, 16, 40, 100, 2)), 42, 14);

fn run_p1(s:ints) -> ints = t11(t10(t09(t08(t07(t06(t05(t04(t03(t02(t01(s)))))))))));
fn run_p2(s:ints) -> ints = t22(t21(t20(t19(t18(t17(t16(t15(t14(t13(t12(s)))))))))));
fn run_p3(s:ints) -> ints = t32(t31(t30(t29(t28(t27(t26(t25(t24(t23(s))))))))));
fn run_p4(s:ints) -> ints = t42(t41(t40(t39(t38(t37(t36(t35(t34(t33(s))))))))));

fn finalize(s:ints) -> ints =
  let ok = (r(s, 7937) == 42 && r(s, 7938) == 42) ? 1 : 0 in
  w(w(w(w(w(s, 7936, ok), 7940, ok), 7941, ok), 7942, 1), 7943, 1163413057);

fn main(s:ints) -> ints =
  finalize(run_p4(run_p3(run_p2(run_p1(zero_range(s, 7936, 50))))));
