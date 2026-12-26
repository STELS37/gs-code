// GS-CODE-PURE-GS-FMTOWNS-HD-HDR-GUARD-CLOSURE
// Standalone deterministic Pure-GS zero-libc validator for Fujitsu FM Towns
// "IPL4" boot sector & partition descriptor header.
//
// Region layout (8192 ints):
//   0..511    : synthetic FM Towns IPL4 header & partition table (1 byte per int)
//   6000..6006: scratch slots (err, last_part_cnt, last_sec_sz, lbl_bad, part_err, disk_tot, part_cnt)
//   7936..7943: summary <8i> [total, pass, fail, ok_cnt, rej_cnt, last_part_cnt,
//               last_sec_sz, 0x49504C34]
//   7944..7987: 44 per-test pass flags (1 = PASS, 0 = FAIL)

fn wb(s:ints, idx:int, v:int) -> ints = ints_set(s, idx, v & 255);
fn ws(s:ints, idx:int, v:int) -> ints = ints_set(s, idx, v);
fn rb(s:ints, idx:int) -> int = ints_get(s, idx, 0) & 255;
fn rs(s:ints, idx:int) -> int = ints_get(s, idx, 0);

fn le16(s:ints, off:int) -> int =
  rb(s, off) + (rb(s, off + 1) * 256);

fn le32_hi_bad(s:ints, off:int) -> int =
  (rb(s, off + 3) >= 128) ? 1 : 0;

fn le32_pos(s:ints, off:int) -> int =
  rb(s, off) + (rb(s, off + 1) * 256) + (rb(s, off + 2) * 65536) + (rb(s, off + 3) * 16777216);

fn w_le16(s:ints, off:int, v:int) -> ints =
  let s1 = wb(s, off, v & 255) in
  wb(s1, off + 1, (v / 256) & 255);

fn w_le32(s:ints, off:int, v:int) -> ints =
  let s1 = wb(s, off, v & 255) in
  let s2 = wb(s1, off + 1, (v / 256) & 255) in
  let s3 = wb(s2, off + 2, (v / 65536) & 255) in
  wb(s3, off + 3, (v / 16777216) & 255);

fn is_print(b:int) -> int =
  ((b >= 32) && (b <= 126)) ? 1 : 0;

// Exact 4-byte ASCII magic "IPL4" (0x49 0x50 0x4C 0x34)
fn is_ipl4_magic(s:ints) -> int =
  ((rb(s, 0) == 73) && (rb(s, 1) == 80) && (rb(s, 2) == 76) && (rb(s, 3) == 52)) ? 1 : 0;

fn is_valid_sec_sz(sz:int) -> int =
  ((sz == 256) || (sz == 512) || (sz == 1024) || (sz == 2048)) ? 1 : 0;

// Flat iterate step: validate 16-byte printable ASCII volume_label at 0x08..0x17
fn lbl_step(s:ints, i:int, _arg:int) -> ints =
  let prev = rs(s, 6003) in
  let cur = rb(s, 8 + i) in
  let bad = (is_print(cur) == 0) ? 1 : prev in
  ws(s, 6003, bad);

// Validate one 16-byte partition entry at offset `off`
// Returns 0 if valid, 7 if bad field / bit-31 overflow, 8 if LBA out of bounds
fn check_part(s:ints, off:int, disk_tot:int) -> int =
  let bf = rb(s, off) in
  let ptype = rb(s, off + 1) in
  let hi_bad = ((le32_hi_bad(s, off + 4) != 0) || (le32_hi_bad(s, off + 8) != 0)) ? 1 : 0 in
  let lba = (hi_bad == 0) ? le32_pos(s, off + 4) : 0 in
  let scnt = (hi_bad == 0) ? le32_pos(s, off + 8) : 0 in
  let fld_bad = (((bf != 0) && (bf != 128)) || (ptype < 1) || (ptype > 31) ||
                 (hi_bad != 0) || (scnt <= 0)) ? 1 : 0 in
  let rem = (lba <= disk_tot) ? (disk_tot - lba) : (0 - 1) in
  let oob = ((rem < 0) || (scnt > rem)) ? 1 : 0 in
  (fld_bad != 0) ? 7 : ((oob != 0) ? 8 : 0);

// Flat iterate step: check partition entry i (0..3) when i < part_cnt
fn part_step(s:ints, i:int, _arg:int) -> ints =
  let prev = rs(s, 6004) in
  let disk_tot = rs(s, 6005) in
  let pcnt = rs(s, 6006) in
  let active = (i < pcnt) ? 1 : 0 in
  let off = 32 + (i * 16) in
  let err = ((active != 0) && (prev == 0)) ? check_part(s, off, disk_tot) : prev in
  ws(s, 6004, err);

fn validate_ipl4(s:ints, buf_len:int) -> ints =
  let s0 = ws(s, 6003, 0) in
  let s1 = ws(s0, 6004, 0) in
  let s2 = iterate(lbl_step, 16, s1, 0) in
  let mag_ok = is_ipl4_magic(s2) in
  let sec_sz = le16(s2, 4) in
  let pcnt = rb(s2, 6) in
  let lbad = rs(s2, 6003) in
  let d_hi = le32_hi_bad(s2, 24) in
  let disk_tot = (d_hi == 0) ? le32_pos(s2, 24) : 0 in
  let hdr_err =
    (buf_len < 32) ? 1 :
    (mag_ok == 0) ? 2 :
    (is_valid_sec_sz(sec_sz) == 0) ? 3 :
    ((pcnt < 1) || (pcnt > 4)) ? 4 :
    (buf_len < (32 + (pcnt * 16))) ? 1 :
    (lbad != 0) ? 5 :
    ((d_hi != 0) || (disk_tot <= 0)) ? 6 : 0 in
  let s3 = ws(s2, 6005, (hdr_err == 0) ? disk_tot : 0) in
  let s4 = ws(s3, 6006, (hdr_err == 0) ? pcnt : 0) in
  let s5 = iterate(part_step, 4, s4, 0) in
  let pe = rs(s5, 6004) in
  let final_err = (hdr_err != 0) ? hdr_err : pe in
  let s6 = ws(s5, 6000, final_err) in
  let s7 = ws(s6, 6001, (final_err == 0) ? pcnt : 0) in
  ws(s7, 6002, (final_err == 0) ? sec_sz : 0);

// Buffer helpers
fn zero_step(s:ints, i:int, _arg:int) -> ints = wb(s, i, 0);
fn lbl_fill(s:ints, i:int, _arg:int) -> ints = wb(s, 8 + i, 32);

fn write_part(s:ints, idx:int, bf:int, ptype:int, lba:int, scnt:int) -> ints =
  let off = 32 + (idx * 16) in
  let s1 = wb(s, off, bf) in
  let s2 = wb(s1, off + 1, ptype) in
  let s3 = w_le32(s2, off + 4, lba) in
  w_le32(s3, off + 8, scnt);

fn build_base(s:ints) -> ints =
  let s0 = iterate(zero_step, 512, s, 0) in
  let s1 = iterate(lbl_fill, 16, s0, 0) in
  let s2 = wb(s1, 0, 73) in
  let s3 = wb(s2, 1, 80) in
  let s4 = wb(s3, 2, 76) in
  let s5 = wb(s4, 3, 52) in
  let s6 = w_le16(s5, 4, 512) in
  let s7 = wb(s6, 6, 1) in
  let s8 = wb(s7, 8, 70) in
  let s9 = wb(s8, 9, 77) in
  let s10 = wb(s9, 10, 84) in
  let s11 = w_le32(s10, 24, 65536) in
  write_part(s11, 0, 128, 1, 64, 16384);

fn build_multi(s:ints, n:int) -> ints =
  let s0 = wb(build_base(s), 6, n) in
  let s1 = write_part(s0, 1, 0, 2, 16448, 8192) in
  let s2 = write_part(s1, 2, 0, 3, 24640, 8192) in
  write_part(s2, 3, 0, 4, 32832, 8192);

fn rec_case(s:ints, tid:int, buf_len:int, expect_err:int) -> ints =
  let sv = validate_ipl4(s, buf_len) in
  let got = rs(sv, 6000) in
  let ok = (got == expect_err) ? 1 : 0 in
  let tot = rs(sv, 7936) in
  let pss = rs(sv, 7937) in
  let fll = rs(sv, 7938) in
  let okc = rs(sv, 7939) in
  let rjc = rs(sv, 7940) in
  let s1 = ws(sv, 7936, tot + 1) in
  let s2 = ws(s1, 7937, pss + ok) in
  let s3 = ws(s2, 7938, fll + (1 - ok)) in
  let s4 = ws(s3, 7939, okc + ((expect_err == 0) ? ok : 0)) in
  let s5 = ws(s4, 7940, rjc + ((expect_err != 0) ? ok : 0)) in
  ws(s5, 7944 + tid, ok);

fn t_mut(s:ints, tid:int, off:int, val:int, exp:int) -> ints =
  let sb = build_base(s) in
  rec_case(wb(sb, off, val), tid, 512, exp);

fn t_mut16(s:ints, tid:int, off:int, val:int, exp:int) -> ints =
  let sb = build_base(s) in
  rec_case(w_le16(sb, off, val), tid, 512, exp);

fn t_mut32(s:ints, tid:int, off:int, val:int, exp:int) -> ints =
  let sb = build_base(s) in
  rec_case(w_le32(sb, off, val), tid, 512, exp);

// 16 valid vectors (tid 0..15)
fn run_pos_batch(s:ints) -> ints =
  let s0  = rec_case(build_base(s), 0, 512, 0) in
  let s1  = rec_case(build_base(s0), 1, 48, 0) in
  let s2  = t_mut16(s1, 2, 4, 256, 0) in
  let s3  = t_mut16(s2, 3, 4, 1024, 0) in
  let s4  = t_mut16(s3, 4, 4, 2048, 0) in
  let s5  = rec_case(build_multi(s4, 2), 5, 64, 0) in
  let s6  = rec_case(build_multi(s5, 3), 6, 80, 0) in
  let s7  = rec_case(build_multi(s6, 4), 7, 96, 0) in
  let s8  = rec_case(build_multi(s7, 4), 8, 512, 0) in
  let s9  = t_mut(s8, 9, 32, 0, 0) in
  let s10 = t_mut(s9, 10, 33, 31, 0) in
  let s11 = t_mut(s10, 11, 8, 65, 0) in
  let s12 = t_mut(s11, 12, 23, 90, 0) in
  let s13 = t_mut32(s12, 13, 36, 0, 0) in
  let s14 = t_mut32(s13, 14, 40, 1, 0) in
  rec_case(w_le32(w_le32(build_base(s14), 36, 0), 40, 65536), 15, 512, 0);

// 14 negative vectors (tid 16..29): truncation, magic, sector_size, part_count, label, disk_total
fn run_neg_batch1(s:ints) -> ints =
  let s16 = rec_case(build_base(s), 16, 0, 1) in
  let s17 = rec_case(build_base(s16), 17, 31, 1) in
  let s18 = rec_case(build_base(s17), 18, 47, 1) in
  let s19 = rec_case(build_multi(s18, 4), 19, 95, 1) in
  let s20 = t_mut(s19, 20, 0, 88, 2) in
  let s21 = t_mut(s20, 21, 3, 51, 2) in
  let s22 = t_mut16(s21, 22, 4, 128, 3) in
  let s23 = t_mut16(s22, 23, 4, 4096, 3) in
  let s24 = t_mut(s23, 24, 6, 0, 4) in
  let s25 = t_mut(s24, 25, 6, 5, 4) in
  let s26 = t_mut(s25, 26, 8, 0, 5) in
  let s27 = t_mut(s26, 27, 15, 127, 5) in
  let s28 = t_mut32(s27, 28, 24, 0, 6) in
  t_mut(s28, 29, 27, 128, 6);

// 14 negative vectors (tid 30..43): partition entry fields & LBA bounds
fn run_neg_batch2(s:ints) -> ints =
  let s30 = t_mut(s, 30, 32, 1, 7) in
  let s31 = t_mut(s30, 31, 32, 127, 7) in
  let s32 = t_mut(s31, 32, 33, 0, 7) in
  let s33 = t_mut(s32, 33, 33, 32, 7) in
  let s34 = t_mut(s33, 34, 39, 128, 7) in
  let s35 = t_mut(s34, 35, 43, 128, 7) in
  let s36 = t_mut32(s35, 36, 40, 0, 7) in
  let s37 = t_mut32(s36, 37, 36, 65537, 8) in
  let s38 = t_mut32(s37, 38, 40, 65536, 8) in
  let s39 = t_mut32(s38, 39, 40, 65473, 8) in
  let s40 = rec_case(w_le32(build_multi(s39, 2), 52, 70000), 40, 512, 8) in
  let s41 = rec_case(w_le32(build_multi(s40, 2), 56, 60000), 41, 512, 8) in
  let s42 = rec_case(wb(build_multi(s41, 3), 64, 2), 42, 512, 7) in
  rec_case(w_le32(build_multi(s42, 4), 88, 0), 43, 512, 7);

fn init_summary(s:ints) -> ints =
  let s1 = ws(s,  7936, 0) in
  let s2 = ws(s1, 7937, 0) in
  let s3 = ws(s2, 7938, 0) in
  let s4 = ws(s3, 7939, 0) in
  let s5 = ws(s4, 7940, 0) in
  let s6 = ws(s5, 7941, 0) in
  let s7 = ws(s6, 7942, 0) in
  ws(s7, 7943, 1229999156);

fn finalize_summary(s:ints) -> ints =
  let pc = rs(s, 6001) in
  let ss = rs(s, 6002) in
  let s1 = ws(s,  7941, pc) in
  let s2 = ws(s1, 7942, ss) in
  ws(s2, 7943, 1229999156);

fn main(s:ints) -> ints =
  let s0 = init_summary(s) in
  let s1 = run_pos_batch(s0) in
  let s2 = run_neg_batch1(s1) in
  let s3 = run_neg_batch2(s2) in
  finalize_summary(s3);
