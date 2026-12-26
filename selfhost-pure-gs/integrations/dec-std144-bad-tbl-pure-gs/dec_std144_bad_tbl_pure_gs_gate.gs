// Pure-GS zero-libc validator for DEC STD 144 512-byte Bad Block Table (0x00..0x1FF).
// Strict linear s:ints, flat iterate loops, no recursion, no bit-31 shifts, no libc.
// Output slots: [0..43] per-check flags (1=PASS), [60]=passed, [61]=total (44).
// Scratch slots: 65=buf_len, 67=err, 68=seen_end, 69=bad_order, 70=prev_cyl, 71=prev_trk,
//                72=prev_sec, 73=has_prev.
// Buffer base: 256 (512 bytes -> slots 256..767).

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);
fn rb(s:ints, off:int) -> int = r(s, 256 + off);
fn wb(s:ints, off:int, v:int) -> ints = w(s, 256 + off, v);

fn rle16(s:ints, off:int) -> int = rb(s, off) | (rb(s, off + 1) << 8);
fn wle16(s:ints, off:int, v:int) -> ints =
  let s1 = wb(s, off, v & 255) in
  wb(s1, off + 1, (v >> 8) & 255);

fn fill_ff_step(s:ints, i:int) -> ints = wb(s, i, 255);
fn fill_ff(s:ints) -> ints = iterate(fill_ff_step, 512, s);

fn put_entry(s:ints, idx:int, cyl:int, trk:int, sec:int) -> ints =
  let off = 8 + idx * 4 in
  let s1 = wle16(s, off, cyl) in
  let s2 = wb(s1, off + 2, sec & 255) in
  wb(s2, off + 3, trk & 255);

// Base valid table: csn=0x00001234, mbz=0, flag=0, 3 ascending entries, rest 0xFFFFFFFF sentinels.
fn build_base(s:ints) -> ints =
  let s0 = fill_ff(s) in
  let s1 = wb(wb(wb(wb(s0, 0, 52), 1, 18), 2, 0), 3, 0) in // bt_csn
  let s2 = wle16(s1, 4, 0) in                               // bt_mbz = 0
  let s3 = wle16(s2, 6, 0) in                               // bt_flag = 0
  let s4 = put_entry(s3, 0, 10, 1, 2) in
  let s5 = put_entry(s4, 1, 10, 1, 5) in
  let s6 = put_entry(s5, 2, 20, 0, 0) in
  w(s6, 65, 512);

fn fill_asc_step(s:ints, i:int) -> ints = put_entry(s, i, i, 0, 0);

fn scan_entry_step(s:ints, i:int) -> ints =
  let off = 8 + i * 4 in
  let se = r(s, 68) in
  let bo = r(s, 69) in
  let hp = r(s, 73) in
  let pc = r(s, 70) in
  let pt = r(s, 71) in
  let ps = r(s, 72) in
  let b0 = rb(s, off) in
  let b1 = rb(s, off + 1) in
  let b2 = rb(s, off + 2) in
  let b3 = rb(s, off + 3) in
  let is_sent = (b0 == 255 && b1 == 255 && b2 == 255 && b3 == 255) ? 1 : 0 in
  let cyl = b0 | (b1 << 8) in
  let sec = b2 in
  let trk = b3 in
  let active = (se == 0 && is_sent == 0) ? 1 : 0 in
  let gt = (cyl > pc || (cyl == pc && trk > pt) || (cyl == pc && trk == pt && sec > ps)) ? 1 : 0 in
  let bad = (active != 0 && hp != 0 && gt == 0) ? 1 : bo in
  let nse = is_sent != 0 ? 1 : se in
  let nhp = active != 0 ? 1 : hp in
  let npc = active != 0 ? cyl : pc in
  let npt = active != 0 ? trk : pt in
  let nps = active != 0 ? sec : ps in
  w(w(w(w(w(w(s, 68, nse), 69, bad), 70, npc), 71, npt), 72, nps), 73, nhp);

// Error codes:
// 0 = OK
// 1 = truncation (buf_len < 512)
// 2 = non-zero bt_mbz (0x04..0x05)
// 3 = invalid bt_flag (not 0 or 1)
// 4 = unsorted or duplicate bad-block entry before sentinel
// 5 = missing 0xFFFFFFFF end-of-table sentinel
fn validate_all(s:ints) -> ints =
  let s0 = w(w(w(w(w(w(w(s, 67, 0), 68, 0), 69, 0), 70, 0), 71, 0), 72, 0), 73, 0) in
  let s1 = iterate(scan_entry_step, 126, s0) in
  let bl = r(s1, 65) in
  let mbz = rle16(s1, 4) in
  let flag = rle16(s1, 6) in
  let se = r(s1, 68) in
  let bo = r(s1, 69) in
  let e =
    bl < 512 ? 1 :
    mbz != 0 ? 2 :
    (flag != 0 && flag != 1) ? 3 :
    bo != 0 ? 4 :
    se == 0 ? 5 : 0 in
  w(s1, 67, e);

fn rec_test(s:ints, slot:int, expect_err:int) -> ints =
  let s1 = validate_all(s) in
  let e = r(s1, 67) in
  w(s1, slot, e == expect_err ? 1 : 0);

// 12 positive vectors (0..11)
fn pos_tests(s:ints) -> ints =
  let s0 = rec_test(build_base(s), 0, 0) in
  let s1 = rec_test(w(build_base(s0), 65, 1024), 1, 0) in
  let s2 = rec_test(wle16(build_base(s1), 6, 1), 2, 0) in                        // bt_flag = 1
  let s3 = rec_test(wb(build_base(s2), 3, 255), 3, 0) in                         // csn high byte allowed
  let s4 = rec_test(w(wle16(wle16(fill_ff(s3), 4, 0), 6, 0), 65, 512), 4, 0) in  // empty table (0 entries)
  let s5 = rec_test(put_entry(build_base(s4), 1, 10, 2, 0), 5, 0) in             // trk breaks tie
  let s6 = rec_test(put_entry(build_base(s5), 1, 10, 1, 3), 6, 0) in             // sec breaks tie
  let s7 = rec_test(put_entry(build_base(s6), 2, 65535, 255, 254), 7, 0) in      // max non-sentinel
  let s8 = rec_test(put_entry(build_base(s7), 2, 65535, 254, 255), 8, 0) in      // max cyl+sec
  let s9 = rec_test(put_entry(put_entry(build_base(s8), 0, 0, 0, 0), 1, 0, 0, 1), 9, 0) in
  let s10 = rec_test(put_entry(put_entry(put_entry(build_base(s9), 0, 100, 5, 10), 1, 100, 5, 11), 2, 100, 5, 12), 10, 0) in
  rec_test(put_entry(iterate(fill_asc_step, 125, build_base(s10)), 125, 65535, 255, 255), 11, 0);

// Negative vectors 12..27 (truncation, bt_mbz, bt_flag, duplicates)
fn neg_tests_a(s:ints) -> ints =
  let s0 = rec_test(w(build_base(s), 65, 0), 12, 1) in
  let s1 = rec_test(w(build_base(s0), 65, 511), 13, 1) in
  let s2 = rec_test(w(build_base(s1), 65, 8), 14, 1) in
  let s3 = rec_test(wle16(build_base(s2), 4, 1), 15, 2) in
  let s4 = rec_test(wb(build_base(s3), 4, 128), 16, 2) in
  let s5 = rec_test(wb(build_base(s4), 5, 1), 17, 2) in
  let s6 = rec_test(wle16(build_base(s5), 4, 65535), 18, 2) in
  let s7 = rec_test(wle16(build_base(s6), 6, 2), 19, 3) in
  let s8 = rec_test(wle16(build_base(s7), 6, 255), 20, 3) in
  let s9 = rec_test(wb(build_base(s8), 7, 1), 21, 3) in
  let s10 = rec_test(wle16(build_base(s9), 6, 65535), 22, 3) in
  let s11 = rec_test(put_entry(build_base(s10), 1, 10, 1, 2), 23, 4) in          // exact dup
  let s12 = rec_test(put_entry(build_base(s11), 1, 10, 1, 1), 24, 4) in          // sec decreases
  let s13 = rec_test(put_entry(build_base(s12), 1, 10, 0, 99), 25, 4) in         // trk decreases
  let s14 = rec_test(put_entry(build_base(s13), 1, 9, 255, 255), 26, 4) in       // cyl decreases
  rec_test(put_entry(build_base(s14), 2, 10, 1, 5), 27, 4);                      // entry2 dup entry1

// Negative vectors 28..43 (more ordering, missing sentinel)
fn neg_tests_b(s:ints) -> ints =
  let s0 = rec_test(put_entry(build_base(s), 2, 10, 1, 4), 28, 4) in
  let s1 = rec_test(put_entry(build_base(s0), 2, 10, 0, 0), 29, 4) in
  let s2 = rec_test(put_entry(build_base(s1), 2, 0, 0, 0), 30, 4) in
  let s3 = rec_test(put_entry(put_entry(build_base(s2), 0, 0, 0, 0), 1, 0, 0, 0), 31, 4) in
  let s4 = rec_test(put_entry(put_entry(build_base(s3), 0, 50, 10, 1), 1, 50, 9, 2), 32, 4) in
  let s5 = rec_test(put_entry(put_entry(build_base(s4), 0, 500, 0, 0), 1, 499, 1, 1), 33, 4) in
  let s6 = rec_test(put_entry(put_entry(build_base(s5), 0, 65535, 255, 254), 1, 65535, 255, 254), 34, 4) in
  let s7 = rec_test(put_entry(put_entry(build_base(s6), 0, 65535, 254, 0), 1, 65535, 253, 255), 35, 4) in
  let s8 = rec_test(put_entry(iterate(fill_asc_step, 126, build_base(s7)), 125, 125, 0, 0), 36, 5) in // full, no sentinel
  let s9 = rec_test(put_entry(iterate(fill_asc_step, 126, build_base(s8)), 125, 65535, 255, 254), 37, 5) in
  let s10 = rec_test(put_entry(iterate(fill_asc_step, 126, build_base(s9)), 125, 65535, 254, 255), 38, 5) in
  let s11 = rec_test(put_entry(iterate(fill_asc_step, 126, build_base(s10)), 125, 65534, 255, 255), 39, 5) in
  let s12 = rec_test(put_entry(iterate(fill_asc_step, 126, build_base(s11)), 125, 124, 0, 0), 40, 4) in
  let s13 = rec_test(w(wle16(build_base(s12), 4, 2), 65, 512), 41, 2) in
  let s14 = rec_test(wle16(build_base(s13), 6, 3), 42, 3) in
  rec_test(w(build_base(s14), 65, 508), 43, 1);

fn count_step(s:ints, i:int) -> ints =
  let p = r(s, i) in
  let cur = r(s, 60) in
  w(s, 60, cur + (p == 1 ? 1 : 0));

fn main(s:ints) -> ints =
  let s0 = w(w(s, 60, 0), 61, 44) in
  let s1 = pos_tests(s0) in
  let s2 = neg_tests_a(s1) in
  let s3 = neg_tests_b(s2) in
  iterate(count_step, 44, s3);
