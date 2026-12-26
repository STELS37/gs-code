// imd_imagedisk_pure_gs_gate.gs
// Deterministic Pure-GS zero-libc Dave Dunfield ImageDisk (.imd) ASCII header & track descriptor validator.
// Pure-GS S1: strict linear s:ints, flat iterate (no nesting), no recursion, no bit-31 shifts.
// Output slots:
//   s[7936]=all_ok, s[7937]=passed, s[7938]=total, s[7939]=first_fail_1based,
//   s[7940]=det, s[7941]=zero_libc, s[7942]=ver(1), s[7943]=magic(0x494D4401 = 1229800449)

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);
fn u8(s:ints, i:int) -> int = ints_get(s, i, 0) & 255;

fn wb1(s:ints, i:int, a:int) -> ints = w(s, i, a & 255);
fn wb2(s:ints, i:int, a:int, b:int) -> ints = wb1(wb1(s, i, a), i + 1, b);
fn wb4(s:ints, i:int, a:int, b:int, c:int, d:int) -> ints =
  wb2(wb2(s, i, a, b), i + 2, c, d);
fn wb5(s:ints, i:int, a:int, b:int, c:int, d:int, e:int) -> ints =
  wb1(wb4(s, i, a, b, c, d), i + 4, e);

fn zero_step(s:ints, i:int, base:int) -> ints = w(s, base + i, 0);
fn zero_range(s:ints, base:int, n:int) -> ints = iterate(zero_step, n, s, base);

fn fill_seq_step(s:ints, i:int, base:int) -> ints = w(s, base + i, (i + 1) & 255);
fn fill_seq(s:ints, base:int, n:int) -> ints = iterate(fill_seq_step, n, s, base);

fn __l_fail(s:ints, code:int) -> ints =
  r(s, 1024) == 0 ? w(s, 1024, code) : s;

fn is_hdr_char_ok(b:int) -> int =
  (b == 10 || b == 13 || (b >= 32 && b <= 126)) ? 1 : 0;

fn sector_size_bytes(code:int) -> int =
  code == 0 ? 128 :
  code == 1 ? 256 :
  code == 2 ? 512 :
  code == 3 ? 1024 :
  code == 4 ? 2048 :
  code == 5 ? 4096 :
  code == 6 ? 8192 : 0;

fn hdr_scan_step(s:ints, i:int, in_len:int) -> ints =
  let err = r(s, 1024) in
  let eof = r(s, 1025) in
  (err != 0 || eof >= 0) ? s :
  let idx = 4 + i in
  idx >= in_len ? s :
  let b = u8(s, idx) in
  b == 26 ? w(s, 1025, idx) :
  is_hdr_char_ok(b) == 0 ? __l_fail(s, 3) : s;

fn __l_commit_track(s:ints, mode:int, cyl:int, head:int, sc:int, szc:int, map_bytes:int, next_pos:int) -> ints =
  let trk = r(s, 1027) + 1 in
  let mtot = r(s, 1035) + map_bytes in
  let s1 = w(w(w(w(s, 1026, next_pos), 1027, trk), 1028, mode), 1029, cyl) in
  let s2 = w(w(w(w(s1, 1030, head), 1031, sc), 1032, szc), 1033, sector_size_bytes(szc)) in
  w(s2, 1035, mtot);

fn __l_parse_track(s:ints, pos:int, in_len:int) -> ints =
  (in_len - pos) < 5 ? __l_fail(s, 5) :
  let mode = u8(s, pos) in
  mode > 5 ? __l_fail(s, 6) :
  let cyl = u8(s, pos + 1) in
  cyl > 85 ? __l_fail(s, 7) :
  let head = u8(s, pos + 2) in
  (head & 62) != 0 ? __l_fail(s, 8) :
  let sc = u8(s, pos + 3) in
  sc > 36 ? __l_fail(s, 9) :
  let szc = u8(s, pos + 4) in
  szc > 6 ? __l_fail(s, 10) :
  let cyl_map = (head & 128) != 0 ? sc : 0 in
  let head_map = (head & 64) != 0 ? sc : 0 in
  let map_bytes = sc + cyl_map + head_map in
  let next_pos = pos + 5 + map_bytes in
  next_pos > in_len ? __l_fail(s, 11) :
  __l_commit_track(s, mode, cyl, head, sc, szc, map_bytes, next_pos);

fn track_step(s:ints, i:int, in_len:int) -> ints =
  let err = r(s, 1024) in
  let pos = r(s, 1026) in
  (err != 0 || pos >= in_len) ? s :
  __l_parse_track(s, pos, in_len);

fn __l_after_hdr(s:ints, in_len:int) -> ints =
  r(s, 1024) != 0 ? s :
  let eof = r(s, 1025) in
  eof < 0 ? __l_fail(s, 4) :
  let s1 = w(s, 1026, eof + 1) in
  iterate(track_step, 104, s1, in_len);

fn __l_check_magic(s:ints, in_len:int) -> ints =
  (u8(s, 0) != 73 || u8(s, 1) != 77 || u8(s, 2) != 68 || u8(s, 3) != 32) ? __l_fail(s, 2) :
  let s1 = iterate(hdr_scan_step, in_len - 4, s, in_len) in
  __l_after_hdr(s1, in_len);

fn __l_init_state(s:ints, in_len:int) -> ints =
  let s1 = zero_range(s, 1024, 16) in
  let s2 = w(s1, 1025, -1) in
  w(s2, 1034, in_len);

fn validate_imd(s:ints, in_len:int) -> ints =
  let s1 = __l_init_state(s, in_len) in
  (in_len < 5 || in_len > 512) ? __l_fail(s1, 1) :
  __l_check_magic(s1, in_len);

fn put_magic(s:ints) -> ints = wb4(s, 0, 73, 77, 68, 32);

fn put_hdr_min(s:ints) -> ints = wb1(put_magic(s), 4, 26);

fn put_hdr_comment(s:ints) -> ints =
  // "IMD 1.18\r\nOK\x1a" (13 bytes)
  let s1 = wb4(put_magic(s), 4, 49, 46, 49, 56) in
  wb5(s1, 8, 13, 10, 79, 75, 26);

fn put_track(s:ints, off:int, mode:int, cyl:int, head:int, sc:int, szc:int) -> ints =
  let cyl_map = (head & 128) != 0 ? sc : 0 in
  let head_map = (head & 64) != 0 ? sc : 0 in
  let s1 = wb5(s, off, mode, cyl, head, sc, szc) in
  fill_seq(s1, off + 5, sc + cyl_map + head_map);

fn make_single_track(s:ints, mode:int, cyl:int, head:int, sc:int, szc:int) -> ints =
  let s1 = zero_range(s, 0, 256) in
  put_track(put_hdr_min(s1), 5, mode, cyl, head, sc, szc);

fn single_len(head:int, sc:int) -> int =
  let cyl_map = (head & 128) != 0 ? sc : 0 in
  let head_map = (head & 64) != 0 ? sc : 0 in
  10 + sc + cyl_map + head_map;

fn record_check(s:ints, idx:int, ok:int) -> ints =
  w(s, 7944 + idx, ok != 0 ? 1 : 0);

fn tally_step(s:ints, i:int, total:int) -> ints =
  let f = r(s, 7944 + i) in
  let s1 = f != 0 ? w(s, 7937, r(s, 7937) + 1) : s in
  (f == 0 && r(s1, 7939) == 0) ? w(s1, 7939, i + 1) : s1;

fn run_single_ok(s:ints, idx:int, mode:int, cyl:int, head:int, sc:int, szc:int, exp_sz:int, exp_mt:int) -> ints =
  let s1 = make_single_track(s, mode, cyl, head, sc, szc) in
  let s2 = validate_imd(s1, single_len(head, sc)) in
  let ok = (r(s2, 1024) == 0 && r(s2, 1027) == 1 && r(s2, 1033) == exp_sz && r(s2, 1035) == exp_mt) ? 1 : 0 in
  record_check(s2, idx, ok);

fn run_single_err(s:ints, idx:int, mode:int, cyl:int, head:int, sc:int, szc:int, exp_err:int) -> ints =
  let s1 = make_single_track(s, mode, cyl, head, sc, szc) in
  let s2 = validate_imd(s1, single_len(head, sc)) in
  record_check(s2, idx, r(s2, 1024) == exp_err ? 1 : 0);

fn run_t0(s:ints) -> ints =
  let s1 = validate_imd(put_hdr_min(zero_range(s, 0, 32)), 5) in
  record_check(s1, 0, (r(s1, 1024) == 0 && r(s1, 1027) == 0) ? 1 : 0);

fn run_t1(s:ints) -> ints =
  let s1 = validate_imd(put_hdr_comment(zero_range(s, 0, 32)), 13) in
  record_check(s1, 1, (r(s1, 1024) == 0 && r(s1, 1027) == 0) ? 1 : 0);

fn run_valid_batch1(s:ints) -> ints =
  let s0 = run_t0(s) in
  let s1 = run_t1(s0) in
  let s2 = run_single_ok(s1, 2, 3, 0, 0, 1, 2, 512, 1) in
  let s3 = run_single_ok(s2, 3, 0, 0, 0, 1, 2, 512, 1) in
  let s4 = run_single_ok(s3, 4, 1, 0, 0, 1, 2, 512, 1) in
  let s5 = run_single_ok(s4, 5, 2, 0, 0, 1, 2, 512, 1) in
  let s6 = run_single_ok(s5, 6, 4, 0, 0, 1, 2, 512, 1) in
  run_single_ok(s6, 7, 5, 0, 0, 1, 2, 512, 1);

fn run_valid_batch2(s:ints) -> ints =
  let s0 = run_single_ok(s, 8, 3, 85, 0, 1, 2, 512, 1) in
  let s1 = run_single_ok(s0, 9, 3, 10, 1, 2, 2, 512, 2) in
  let s2 = run_single_ok(s1, 10, 3, 10, 128, 2, 2, 512, 4) in
  let s3 = run_single_ok(s2, 11, 3, 10, 64, 2, 2, 512, 4) in
  let s4 = run_single_ok(s3, 12, 3, 10, 193, 2, 2, 512, 6) in
  let s5 = run_single_ok(s4, 13, 3, 0, 0, 0, 2, 512, 0) in
  run_single_ok(s5, 14, 3, 0, 0, 36, 2, 512, 36);

fn run_valid_batch3(s:ints) -> ints =
  let s0 = run_single_ok(s, 15, 3, 0, 0, 1, 0, 128, 1) in
  let s1 = run_single_ok(s0, 16, 3, 0, 0, 1, 1, 256, 1) in
  let s2 = run_single_ok(s1, 17, 3, 0, 0, 1, 3, 1024, 1) in
  let s3 = run_single_ok(s2, 18, 3, 0, 0, 1, 4, 2048, 1) in
  let s4 = run_single_ok(s3, 19, 3, 0, 0, 1, 5, 4096, 1) in
  run_single_ok(s4, 20, 3, 0, 0, 1, 6, 8192, 1);

fn run_t21_multitrack(s:ints) -> ints =
  let s1 = put_hdr_min(zero_range(s, 0, 64)) in
  // track 1 at 5: mode=3, cyl=0, head=0, sc=2, sz=2 -> 5+2=7 bytes (ends 12)
  let s2 = put_track(s1, 5, 3, 0, 0, 2, 2) in
  // track 2 at 12: mode=3, cyl=0, head=129 (side 1 + cyl map), sc=2, sz=2 -> 5+4=9 bytes (ends 21)
  let s3 = put_track(s2, 12, 3, 0, 129, 2, 2) in
  // track 3 at 21: mode=4, cyl=1, head=192 (side 0 + cyl+head map), sc=3, sz=1 -> 5+9=14 bytes (ends 35)
  let s4 = put_track(s3, 21, 4, 1, 192, 3, 1) in
  let s5 = validate_imd(s4, 35) in
  let ok = (r(s5, 1024) == 0 && r(s5, 1027) == 3 && r(s5, 1029) == 1 && r(s5, 1033) == 256 && r(s5, 1035) == 15) ? 1 : 0 in
  record_check(s5, 21, ok);

fn run_len_err(s:ints, idx:int, n:int) -> ints =
  let s1 = validate_imd(put_hdr_min(zero_range(s, 0, 32)), n) in
  record_check(s1, idx, r(s1, 1024) == 1 ? 1 : 0);

fn run_prefix_err(s:ints, idx:int, off:int, val:int) -> ints =
  let s1 = w(put_hdr_min(zero_range(s, 0, 32)), off, val) in
  let s2 = validate_imd(s1, 5) in
  record_check(s2, idx, r(s2, 1024) == 2 ? 1 : 0);

fn run_hdr_bin_err(s:ints, idx:int, bad:int) -> ints =
  let s1 = wb2(put_magic(zero_range(s, 0, 32)), 4, bad, 26) in
  let s2 = validate_imd(s1, 6) in
  record_check(s2, idx, r(s2, 1024) == 3 ? 1 : 0);

fn run_err_batch1(s:ints) -> ints =
  let s0 = run_len_err(s, 22, 0) in
  let s1 = run_len_err(s0, 23, 4) in
  let s2 = run_len_err(s1, 24, 513) in
  let s3 = run_prefix_err(s2, 25, 0, 88) in
  let s4 = run_prefix_err(s3, 26, 1, 88) in
  let s5 = run_prefix_err(s4, 27, 2, 88) in
  run_prefix_err(s5, 28, 3, 9);

fn run_err_batch2(s:ints) -> ints =
  let s0 = run_hdr_bin_err(s, 29, 0) in
  let s1 = run_hdr_bin_err(s0, 30, 7) in
  let s2 = run_hdr_bin_err(s1, 31, 31) in
  let s3 = run_hdr_bin_err(s2, 32, 127) in
  let s4 = run_hdr_bin_err(s3, 33, 128) in
  let s5 = validate_imd(wb4(put_magic(zero_range(s4, 0, 32)), 4, 65, 66, 67, 68), 8) in
  record_check(s5, 34, r(s5, 1024) == 4 ? 1 : 0);

fn run_trunc_hdr_err(s:ints, idx:int, extra:int) -> ints =
  let s1 = validate_imd(put_hdr_min(zero_range(s, 0, 32)), 5 + extra) in
  record_check(s1, idx, r(s1, 1024) == 5 ? 1 : 0);

fn run_err_batch3(s:ints) -> ints =
  let s0 = run_trunc_hdr_err(s, 35, 1) in
  let s1 = run_trunc_hdr_err(s0, 36, 4) in
  let s2 = run_single_err(s1, 37, 6, 0, 0, 1, 2, 6) in
  let s3 = run_single_err(s2, 38, 255, 0, 0, 1, 2, 6) in
  let s4 = run_single_err(s3, 39, 3, 86, 0, 1, 2, 7) in
  let s5 = run_single_err(s4, 40, 3, 0, 2, 1, 2, 8) in
  let s6 = run_single_err(s5, 41, 3, 0, 62, 1, 2, 8) in
  let s7 = run_single_err(s6, 42, 3, 0, 0, 37, 2, 9) in
  run_single_err(s7, 43, 3, 0, 0, 1, 7, 10);

fn run_trunc_map_err(s:ints, idx:int, head:int, sc:int, cut:int) -> ints =
  let s1 = make_single_track(s, 3, 0, head, sc, 2) in
  let s2 = validate_imd(s1, single_len(head, sc) - cut) in
  record_check(s2, idx, r(s2, 1024) == 11 ? 1 : 0);

fn run_t47_track2_bad(s:ints) -> ints =
  let s1 = put_hdr_min(zero_range(s, 0, 64)) in
  let s2 = put_track(s1, 5, 3, 0, 0, 2, 2) in
  let s3 = put_track(s2, 12, 9, 0, 1, 2, 2) in
  let s4 = validate_imd(s3, 19) in
  record_check(s4, 47, r(s4, 1024) == 6 ? 1 : 0);

fn run_err_batch4(s:ints) -> ints =
  let s0 = run_trunc_map_err(s, 44, 0, 4, 1) in
  let s1 = run_trunc_map_err(s0, 45, 128, 4, 2) in
  let s2 = run_trunc_map_err(s1, 46, 64, 4, 1) in
  run_t47_track2_bad(s2);

fn finalize(s:ints, total:int) -> ints =
  let s0 = w(w(s, 7937, 0), 7939, 0) in
  let st = iterate(tally_step, total, s0, total) in
  let passed = r(st, 7937) in
  let all_ok = passed == total ? 1 : 0 in
  let s1 = w(w(w(st, 7936, all_ok), 7938, total), 7940, 1) in
  w(w(w(s1, 7941, 1), 7942, 1), 7943, 1229800449);

fn main(s:ints) -> ints =
  let s0 = zero_range(s, 7936, 64) in
  let s1 = run_valid_batch1(s0) in
  let s2 = run_valid_batch2(s1) in
  let s3 = run_valid_batch3(s2) in
  let s4 = run_t21_multitrack(s3) in
  let s5 = run_err_batch1(s4) in
  let s6 = run_err_batch2(s5) in
  let s7 = run_err_batch3(s6) in
  let s8 = run_err_batch4(s7) in
  finalize(s8, 48);
