// Standalone Pure-GS Zero-Libc ZX Spectrum TR-DOS (.trd) Disk Info & Catalog Validator Gate
//
// Region ABI: --geo 16384,0,0 --region-result
// Strict linear single-use s:ints (no recursion, no nested iterate, no reuse of linear bindings).
// Avoids signed i32 shifts with bit 31.
// Does not use reserved keyword `record`.
// Does not modify std/, src/selfhost/, or selfhost-pure-gs/gen/*.elf.
//
// Summary at s[16000..16006]:
//   s[16000] = overall_ok (1 = ALL PASS, 0 = FAIL)
//   s[16001] = checks_passed (44)
//   s[16002] = checks_total (44)
//   s[16003] = first_fail_id (0 = none)
//   s[16004] = group_a_passed (22)
//   s[16005] = group_b_ok (1 = checks 23..44 PASS)
//   s[16006] = magic (5526084 = 0x545244 "TRD")
//   s[4096..4139] = per-check PASS(1)/FAIL(0) flags (checks 1..44)

fn bset(s:ints, idx:int, val:int) -> ints =
  ints_set(s, 64 + idx, val & 255);

fn bget(s:ints, idx:int) -> int =
  ints_get(s, 64 + idx, 0);

fn w_le16(s:ints, off:int, val:int) -> ints =
  bset(bset(s, off, val & 255), off + 1, (val / 256) & 255);

fn clr_step(s:ints, i:int) -> ints =
  ints_set(s, 64 + i, 0);

fn clear_buf(s:ints, n:int) -> ints =
  iterate(clr_step, n, s);

fn fail_with(s:ints, code:int) -> ints =
  ints_set(s, 1, code);

fn is_printable(c:int) -> int =
  (c >= 32 && c <= 126) ? 1 : 0;

fn is_trdos_type(t:int) -> int =
  (t == 22 || t == 23 || t == 24 || t == 25) ? 1 : 0;

fn is_trdos_ext(c:int) -> int =
  (c == 66 || c == 67 || c == 68 || c == 35) ? 1 : 0;

fn lbl_step(s:ints, i:int) -> ints =
  let base = ints_get(s, 2, 0) in
  let bad = ints_get(s, 3, 0) in
  let c = bget(s, base + 245 + i) in
  ints_set(s, 3, is_printable(c) == 1 ? bad : 1);

fn fname_step(s:ints, i:int) -> ints =
  let base = ints_get(s, 2, 0) in
  let bad = ints_get(s, 3, 0) in
  let c = bget(s, base + i) in
  ints_set(s, 3, is_printable(c) == 1 ? bad : 1);

// Validate 256-byte Track 0 Sector 8 info sector starting at byte offset `base`
fn validate_info_at(s:ints, base:int, blen:int) -> ints =
  let eoc = bget(s, base) in
  let fsec = bget(s, base + 225) in
  let ftrk = bget(s, base + 226) in
  let dtype = bget(s, base + 227) in
  let tfiles = bget(s, base + 228) in
  let freelo = bget(s, base + 229) in
  let freehi = bget(s, base + 230) in
  let free_sec = freelo + freehi * 256 in
  let sig = bget(s, base + 231) in
  let dfiles = bget(s, base + 244) in
  let s1 = ints_set(ints_set(ints_set(s, 1, 0), 2, base), 3, 0) in
  let s2 = iterate(lbl_step, 8, s1) in
  let lbl_bad = ints_get(s2, 3, 0) in
  base + 256 > blen ? fail_with(s2, 1) :
  eoc != 0 ? fail_with(s2, 2) :
  fsec > 15 ? fail_with(s2, 3) :
  (ftrk < 1 || ftrk > 159) ? fail_with(s2, 4) :
  is_trdos_type(dtype) == 0 ? fail_with(s2, 5) :
  tfiles > 128 ? fail_with(s2, 6) :
  free_sec > 2544 ? fail_with(s2, 7) :
  sig != 16 ? fail_with(s2, 8) :
  dfiles > tfiles ? fail_with(s2, 9) :
  lbl_bad != 0 ? fail_with(s2, 10) :
  s2;

// Validate 16-byte directory entry starting at byte offset `base`
fn validate_entry_at(s:ints, base:int, blen:int) -> ints =
  let f0 = bget(s, base) in
  let ext = bget(s, base + 8) in
  let nsec = bget(s, base + 13) in
  let ssec = bget(s, base + 14) in
  let strk = bget(s, base + 15) in
  let s1 = ints_set(ints_set(ints_set(s, 1, 0), 2, base), 3, 0) in
  let s2 = iterate(fname_step, 8, s1) in
  let fbad = ints_get(s2, 3, 0) in
  base + 16 > blen ? fail_with(s2, 20) :
  (f0 == 0 || f0 == 1) ? s2 :
  fbad != 0 ? fail_with(s2, 21) :
  is_trdos_ext(ext) == 0 ? fail_with(s2, 22) :
  nsec < 1 ? fail_with(s2, 23) :
  ssec > 15 ? fail_with(s2, 24) :
  strk > 159 ? fail_with(s2, 25) :
  s2;

// Flat iterate over directory entries 0..max_entries-1 inside a 2304B Track 0 image
fn cat_step(s:ints, i:int) -> ints =
  let err = ints_get(s, 1, 0) in
  let blen = ints_get(s, 0, 0) in
  let base = i * 16 in
  let f0 = bget(s, base) in
  let ext = bget(s, base + 8) in
  let nsec = bget(s, base + 13) in
  let ssec = bget(s, base + 14) in
  let strk = bget(s, base + 15) in
  let active = (err == 0 && f0 != 0 && f0 != 1) ? 1 : 0 in
  active == 0 ? s :
  (is_trdos_ext(ext) == 0 || nsec < 1 || ssec > 15 || strk > 159 || base + 16 > blen) ?
    fail_with(s, 30) : s;

fn validate_track0(s:ints, blen:int, nent:int) -> ints =
  blen < 2304 ? fail_with(s, 31) :
  let s1 = validate_info_at(s, 2048, blen) in
  let err = ints_get(s1, 1, 0) in
  err != 0 ? s1 :
  iterate(cat_step, nent, ints_set(s1, 0, blen));

fn rec_check(s:ints, cid:int, expect_ok:int) -> ints =
  let err = ints_get(s, 1, 0) in
  let ok = expect_ok == 1 ? (err == 0 ? 1 : 0) : (err != 0 ? 1 : 0) in
  ints_set(s, 4096 + cid - 1, ok);

// Write valid 8-byte ASCII label "TRDOSDSK" at base+245
fn w_label(s:ints, base:int) -> ints =
  bset(bset(bset(bset(bset(bset(bset(bset(s, base+245, 84), base+246, 82), base+247, 68), base+248, 79), base+249, 83), base+250, 68), base+251, 83), base+252, 75);

fn build_info(s:ints, base:int, fsec:int, ftrk:int, dtype:int, tfiles:int, free_sec:int, sig:int, dfiles:int) -> ints =
  w_label(
    bset(
      w_le16(
        bset(bset(bset(bset(bset(s, base, 0), base+225, fsec), base+226, ftrk), base+227, dtype), base+228, tfiles),
        base+229, free_sec),
      base+231, sig),
    base);

fn build_info_full(s:ints, base:int, fsec:int, ftrk:int, dtype:int, tfiles:int, free_sec:int, sig:int, dfiles:int) -> ints =
  bset(build_info(s, base, fsec, ftrk, dtype, tfiles, free_sec, sig, dfiles), base+244, dfiles);

fn build_entry(s:ints, base:int, f0:int, ext:int, nsec:int, ssec:int, strk:int) -> ints =
  bset(bset(bset(bset(bset(bset(bset(bset(bset(bset(bset(bset(s,
    base, f0), base+1, 69), base+2, 77), base+3, 79),
    base+4, 32), base+5, 32), base+6, 32), base+7, 32),
    base+8, ext), base+13, nsec), base+14, ssec), base+15, strk);

// Group A (22 checks)
fn t_a1(s:ints) -> ints = rec_check(validate_info_at(build_info_full(clear_buf(s, 256), 0, 0, 1, 22, 0, 2544, 16, 0), 0, 256), 1, 1);
fn t_a2(s:ints) -> ints = rec_check(validate_info_at(build_info_full(clear_buf(s, 256), 0, 4, 3, 23, 10, 1264, 16, 2), 0, 256), 2, 1);
fn t_a3(s:ints) -> ints = rec_check(validate_info_at(build_info_full(clear_buf(s, 256), 0, 8, 2, 24, 5, 1264, 16, 0), 0, 256), 3, 1);
fn t_a4(s:ints) -> ints = rec_check(validate_info_at(build_info_full(clear_buf(s, 256), 0, 1, 1, 25, 1, 624, 16, 1), 0, 256), 4, 1);
fn t_a5(s:ints) -> ints = rec_check(validate_info_at(build_info_full(clear_buf(s, 256), 0, 0, 1, 22, 1, 100, 16, 0), 0, 256), 5, 1);
fn t_a6(s:ints) -> ints = rec_check(validate_info_at(build_info_full(clear_buf(s, 256), 0, 15, 1, 22, 1, 100, 16, 0), 0, 256), 6, 1);
fn t_a7(s:ints) -> ints = rec_check(validate_info_at(build_info_full(clear_buf(s, 256), 0, 0, 1, 22, 1, 100, 16, 0), 0, 256), 7, 1);
fn t_a8(s:ints) -> ints = rec_check(validate_info_at(build_info_full(clear_buf(s, 256), 0, 0, 159, 22, 1, 100, 16, 0), 0, 256), 8, 1);
fn t_a9(s:ints) -> ints = rec_check(validate_info_at(build_info_full(clear_buf(s, 256), 0, 0, 1, 22, 128, 0, 16, 0), 0, 256), 9, 1);
fn t_a10(s:ints) -> ints = rec_check(validate_info_at(build_info_full(clear_buf(s, 256), 0, 0, 1, 22, 10, 0, 16, 0), 0, 256), 10, 1);
fn t_a11(s:ints) -> ints = rec_check(validate_info_at(build_info_full(clear_buf(s, 256), 0, 0, 1, 22, 0, 2544, 16, 0), 0, 255), 11, 0);
fn t_a12(s:ints) -> ints = rec_check(validate_info_at(clear_buf(s, 256), 0, 0), 12, 0);
fn t_a13(s:ints) -> ints = rec_check(validate_info_at(bset(build_info_full(clear_buf(s, 256), 0, 0, 1, 22, 0, 2544, 16, 0), 0, 255), 0, 256), 13, 0);
fn t_a14(s:ints) -> ints = rec_check(validate_info_at(build_info_full(clear_buf(s, 256), 0, 16, 1, 22, 0, 2544, 16, 0), 0, 256), 14, 0);
fn t_a15(s:ints) -> ints = rec_check(validate_info_at(build_info_full(clear_buf(s, 256), 0, 0, 0, 22, 0, 2544, 16, 0), 0, 256), 15, 0);
fn t_a16(s:ints) -> ints = rec_check(validate_info_at(build_info_full(clear_buf(s, 256), 0, 0, 160, 22, 0, 2544, 16, 0), 0, 256), 16, 0);
fn t_a17(s:ints) -> ints = rec_check(validate_info_at(build_info_full(clear_buf(s, 256), 0, 0, 1, 21, 0, 2544, 16, 0), 0, 256), 17, 0);
fn t_a18(s:ints) -> ints = rec_check(validate_info_at(build_info_full(clear_buf(s, 256), 0, 0, 1, 26, 0, 2544, 16, 0), 0, 256), 18, 0);
fn t_a19(s:ints) -> ints = rec_check(validate_info_at(build_info_full(clear_buf(s, 256), 0, 0, 1, 22, 129, 2544, 16, 0), 0, 256), 19, 0);
fn t_a20(s:ints) -> ints = rec_check(validate_info_at(build_info_full(clear_buf(s, 256), 0, 0, 1, 22, 0, 2545, 16, 0), 0, 256), 20, 0);
fn t_a21(s:ints) -> ints = rec_check(validate_info_at(build_info_full(clear_buf(s, 256), 0, 0, 1, 22, 0, 2544, 17, 0), 0, 256), 21, 0);
fn t_a22(s:ints) -> ints = rec_check(validate_info_at(build_info_full(clear_buf(s, 256), 0, 0, 1, 22, 5, 2544, 16, 6), 0, 256), 22, 0);

// Group B (22 checks)
fn t_b23(s:ints) -> ints = rec_check(validate_info_at(bset(build_info_full(clear_buf(s, 256), 0, 0, 1, 22, 0, 2544, 16, 0), 247, 7), 0, 256), 23, 0);
fn t_b24(s:ints) -> ints = rec_check(validate_info_at(bset(build_info_full(clear_buf(s, 256), 0, 0, 1, 22, 0, 2544, 16, 0), 252, 128), 0, 256), 24, 0);
fn t_b25(s:ints) -> ints = rec_check(validate_entry_at(build_entry(clear_buf(s, 32), 0, 68, 66, 1, 0, 1), 0, 16), 25, 1);
fn t_b26(s:ints) -> ints = rec_check(validate_entry_at(build_entry(clear_buf(s, 32), 0, 68, 67, 20, 15, 159), 0, 16), 26, 1);
fn t_b27(s:ints) -> ints = rec_check(validate_entry_at(build_entry(clear_buf(s, 32), 0, 68, 68, 4, 2, 3), 0, 16), 27, 1);
fn t_b28(s:ints) -> ints = rec_check(validate_entry_at(build_entry(clear_buf(s, 32), 0, 68, 35, 8, 0, 2), 0, 16), 28, 1);
fn t_b29(s:ints) -> ints = rec_check(validate_entry_at(build_entry(clear_buf(s, 32), 0, 1, 88, 0, 99, 200), 0, 16), 29, 1);
fn t_b30(s:ints) -> ints = rec_check(validate_entry_at(build_entry(clear_buf(s, 32), 0, 0, 88, 0, 99, 200), 0, 16), 30, 1);
fn t_b31(s:ints) -> ints = rec_check(validate_entry_at(build_entry(clear_buf(s, 32), 0, 68, 66, 1, 0, 1), 0, 15), 31, 0);
fn t_b32(s:ints) -> ints = rec_check(validate_entry_at(build_entry(clear_buf(s, 32), 0, 68, 88, 1, 0, 1), 0, 16), 32, 0);
fn t_b33(s:ints) -> ints = rec_check(validate_entry_at(build_entry(clear_buf(s, 32), 0, 68, 65, 1, 0, 1), 0, 16), 33, 0);
fn t_b34(s:ints) -> ints = rec_check(validate_entry_at(build_entry(clear_buf(s, 32), 0, 68, 66, 0, 0, 1), 0, 16), 34, 0);
fn t_b35(s:ints) -> ints = rec_check(validate_entry_at(build_entry(clear_buf(s, 32), 0, 68, 66, 1, 16, 1), 0, 16), 35, 0);
fn t_b36(s:ints) -> ints = rec_check(validate_entry_at(build_entry(clear_buf(s, 32), 0, 68, 66, 1, 0, 160), 0, 16), 36, 0);
fn t_b37(s:ints) -> ints = rec_check(validate_entry_at(bset(build_entry(clear_buf(s, 32), 0, 68, 66, 1, 0, 1), 3, 1), 0, 16), 37, 0);
fn t_b38(s:ints) -> ints = rec_check(validate_entry_at(bset(build_entry(clear_buf(s, 32), 0, 68, 66, 1, 0, 1), 7, 254), 0, 16), 38, 0);

fn build_t0_ok(s:ints) -> ints =
  build_info_full(build_entry(build_entry(clear_buf(s, 2304), 0, 68, 66, 4, 0, 1), 16, 77, 67, 8, 4, 1), 2048, 12, 1, 22, 2, 2532, 16, 0);

fn t_b39(s:ints) -> ints = rec_check(validate_track0(build_t0_ok(s), 2304, 4), 39, 1);
fn t_b40(s:ints) -> ints = rec_check(validate_track0(build_t0_ok(s), 2303, 4), 40, 0);
fn t_b41(s:ints) -> ints = rec_check(validate_track0(bset(build_t0_ok(s), 2048 + 231, 0), 2304, 4), 41, 0);
fn t_b42(s:ints) -> ints = rec_check(validate_track0(bset(build_t0_ok(s), 16 + 8, 90), 2304, 4), 42, 0);
fn t_b43(s:ints) -> ints = rec_check(validate_track0(bset(build_t0_ok(s), 13, 0), 2304, 4), 43, 0);
fn t_b44(s:ints) -> ints = rec_check(validate_track0(bset(build_t0_ok(s), 2048 + 228, 129), 2304, 4), 44, 0);

fn run_a(s:ints) -> ints =
  t_a22(t_a21(t_a20(t_a19(t_a18(t_a17(t_a16(t_a15(t_a14(t_a13(t_a12(t_a11(t_a10(t_a9(t_a8(t_a7(t_a6(t_a5(t_a4(t_a3(t_a2(t_a1(s))))))))))))))))))))));

fn run_b(s:ints) -> ints =
  t_b44(t_b43(t_b42(t_b41(t_b40(t_b39(t_b38(t_b37(t_b36(t_b35(t_b34(t_b33(t_b32(t_b31(t_b30(t_b29(t_b28(t_b27(t_b26(t_b25(t_b24(t_b23(s))))))))))))))))))))));

fn sum_step(s:ints, i:int) -> ints =
  let ok = ints_get(s, 4096 + i, 0) in
  let passed = ints_get(s, 16001, 0) in
  let ffail = ints_get(s, 16003, 0) in
  let apass = ints_get(s, 16004, 0) in
  let bpass = ints_get(s, 16005, 0) in
  let n_pass = passed + ok in
  let n_ff = (ffail == 0 && ok == 0) ? (i + 1) : ffail in
  let n_a = i < 22 ? (apass + ok) : apass in
  let n_b = i >= 22 ? (bpass + ok) : bpass in
  ints_set(ints_set(ints_set(ints_set(s, 16001, n_pass), 16003, n_ff), 16004, n_a), 16005, n_b);

fn summarize(s:ints) -> ints =
  let s1 = ints_set(ints_set(ints_set(ints_set(ints_set(s, 16001, 0), 16002, 44), 16003, 0), 16004, 0), 16005, 0) in
  let s2 = iterate(sum_step, 44, s1) in
  let passed = ints_get(s2, 16001, 0) in
  let bpass = ints_get(s2, 16005, 0) in
  let overall = passed == 44 ? 1 : 0 in
  let b_ok = bpass == 22 ? 1 : 0 in
  ints_set(ints_set(ints_set(s2, 16000, overall), 16005, b_ok), 16006, 5526084);

fn main(s:ints) -> ints =
  summarize(run_b(run_a(s)));
