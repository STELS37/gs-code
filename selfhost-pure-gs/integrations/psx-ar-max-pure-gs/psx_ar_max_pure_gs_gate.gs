// PlayStation 2 Action Replay MAX (.max) "Ps2PowerSave" header & bounds validator
// Pure-GS S1 zero-libc static ELF64 self-test gate (44/44 vectors)
// Strict linear s:ints, zero recursion, zero nested iterate, no signed i32 bit-31 shifts.
// Avoids reserved keyword `record`.
//
// Header layout (0x00..0x5B, 92 bytes covering 84-byte base header + trailing LE32 descriptors):
//   0x00..0x0B  ASCII magic          == "Ps2PowerSave" (12 bytes)
//   0x0C..0x0F  LE32 crc32           parsed (unsigned 32-bit bytes)
//   0x10..0x2F  dir_name             32-byte NUL-padded printable ASCII, non-empty, no '/', '\', '..'
//   0x30..0x4F  icon_sys_name        32-byte NUL-padded printable ASCII, non-empty
//   0x50..0x53  LE32 compressed_size >= 1, fits in buf_len (no bit-31 overflow)
//   0x54..0x57  LE32 num_files       1..256 (no bit-31 overflow)
//   0x58..0x5B  LE32 decompressed_sz >= compressed_size (no bit-31 overflow)
//
// Memory map (geo=16384,0,0):
//   0..127        input header buffer
//   1024          err_code (0=OK, 1..8=error)
//   1025          parsed compressed_size
//   1026          parsed num_files
//   1027          parsed decompressed_size
//   1028          parsed dir_name_len
//   1029          parsed icon_name_len
//   1035..1039    scratch (magic_ok, nul_seen, bad_str, trav, str_len)
//   4096..4139    per-test pass flags (44 tests: 22 Group A + 22 Group B)
//   16000..16006  summary: overall_ok, passed, total, first_fail, group_a_passed, group_b_ok, magic (0x505332)

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn clr_step(s:ints, i:int, ctx:int) -> ints = w(s, i, 0);
fn clear_buf(s:ints) -> ints = iterate(clr_step, 128, s, 0);

fn read_le32_safe(s:ints, off:int) -> int =
  let b0 = r(s, off) in
  let b1 = r(s, off + 1) in
  let b2 = r(s, off + 2) in
  let b3 = r(s, off + 3) in
  b3 >= 128 ? -1 : b0 + b1 * 256 + b2 * 65536 + b3 * 16777216;

fn write_le32(s:ints, off:int, val:int) -> ints =
  let b0 = val % 256 in
  let v1 = val / 256 in
  let b1 = v1 % 256 in
  let v2 = v1 / 256 in
  let b2 = v2 % 256 in
  let b3 = (v2 / 256) % 128 in
  w(w(w(w(s, off, b0), off + 1, b1), off + 2, b2), off + 3, b3);

fn magic_byte(i:int) -> int =
  i == 0 ? 80 : i == 1 ? 115 : i == 2 ? 50 : i == 3 ? 80 :
  i == 4 ? 111 : i == 5 ? 119 : i == 6 ? 101 : i == 7 ? 114 :
  i == 8 ? 83 : i == 9 ? 97 : i == 10 ? 118 : 101;

fn write_magic(s:ints) -> ints =
  let s1 = w(w(w(w(w(w(s, 0, 80), 1, 115), 2, 50), 3, 80), 4, 111), 5, 119) in
  w(w(w(w(w(w(s1, 6, 101), 7, 114), 8, 83), 9, 97), 10, 118), 11, 101);

fn write_valid_max(s:ints, comp:int, nfiles:int, decomp:int) -> ints =
  let a = clear_buf(s) in
  let b = write_magic(a) in
  // crc32 placeholder at 0x0C..0x0F
  let c = write_le32(b, 12, 305419896) in
  // dir_name = "BESLES-50000" at 0x10 (16..27)
  let d1 = w(w(w(w(w(w(c, 16, 66), 17, 69), 18, 83), 19, 76), 20, 69), 21, 83) in
  let d2 = w(w(w(w(w(w(d1, 22, 45), 23, 53), 24, 48), 25, 48), 26, 48), 27, 48) in
  // icon_sys_name = "icon.sys" at 0x30 (48..55)
  let e1 = w(w(w(w(w(w(w(w(d2, 48, 105), 49, 99), 50, 111), 51, 110), 52, 46), 53, 115), 54, 121), 55, 115) in
  let f = write_le32(e1, 80, comp) in
  let g = write_le32(f, 84, nfiles) in
  write_le32(g, 88, decomp);

fn magic_chk_step(s:ints, i:int, ctx:int) -> ints =
  let b = r(s, i) in
  let ok = r(s, 1035) in
  w(s, 1035, b == magic_byte(i) ? ok : 0);

fn str32_scan_step(s:ints, i:int, base:int) -> ints =
  let ch = r(s, base + i) in
  let prev = i > 0 ? r(s, base + i - 1) : 0 in
  let nul_seen = r(s, 1036) in
  let bad = r(s, 1037) in
  let trav = r(s, 1038) in
  let slen = r(s, 1039) in
  let n_nul = ch == 0 ? 1 : nul_seen in
  let n_bad =
    (nul_seen == 1 && ch != 0) ? 1 :
    (nul_seen == 0 && ch != 0 && (ch < 32 || ch > 126)) ? 1 : bad in
  let n_trav =
    (nul_seen == 0 && (ch == 47 || ch == 92)) ? 1 :
    (nul_seen == 0 && i > 0 && prev == 46 && ch == 46) ? 1 : trav in
  let n_len = (nul_seen == 0 && ch != 0) ? slen + 1 : slen in
  w(w(w(w(s, 1036, n_nul), 1037, n_bad), 1038, n_trav), 1039, n_len);

fn validate_max(s:ints, buf_len:int) -> ints =
  let s0 = w(s, 1035, 1) in
  let s1 = iterate(magic_chk_step, 12, s0, 0) in
  let magic_ok = r(s1, 1035) in
  // Scan dir_name at offset 16 (0x10..0x2F)
  let s2 = w(w(w(w(s1, 1036, 0), 1037, 0), 1038, 0), 1039, 0) in
  let s3 = iterate(str32_scan_step, 32, s2, 16) in
  let dir_bad = r(s3, 1037) in
  let dir_trav = r(s3, 1038) in
  let dir_len = r(s3, 1039) in
  // Scan icon_sys_name at offset 48 (0x30..0x4F)
  let s4 = w(w(w(w(s3, 1036, 0), 1037, 0), 1038, 0), 1039, 0) in
  let s5 = iterate(str32_scan_step, 32, s4, 48) in
  let icon_bad = r(s5, 1037) in
  let icon_len = r(s5, 1039) in
  let comp = read_le32_safe(s5, 80) in
  let nfiles = read_le32_safe(s5, 84) in
  let decomp = read_le32_safe(s5, 88) in
  let comp_ok = (comp >= 1 && comp <= buf_len) ? 1 : 0 in
  let nfiles_ok = (nfiles >= 1 && nfiles <= 256) ? 1 : 0 in
  let decomp_ok = (decomp >= 0 && comp >= 1 && decomp >= comp) ? 1 : 0 in
  let err =
    buf_len < 92 ? 1 :
    magic_ok == 0 ? 2 :
    (dir_len == 0 || dir_bad == 1) ? 3 :
    dir_trav == 1 ? 4 :
    (icon_len == 0 || icon_bad == 1) ? 5 :
    comp_ok == 0 ? 6 :
    nfiles_ok == 0 ? 7 :
    decomp_ok == 0 ? 8 : 0 in
  let s6 = w(s5, 1024, err) in
  let s7 = w(s6, 1025, comp) in
  let s8 = w(s7, 1026, nfiles) in
  let s9 = w(s8, 1027, decomp) in
  let s10 = w(s9, 1028, dir_len) in
  w(s10, 1029, icon_len);

fn mark_eq(s:ints, idx:int, slot:int, expected:int) -> ints =
  let v = r(s, slot) in
  w(s, 4096 + idx, v == expected ? 1 : 0);

fn mark_ok_field(s:ints, idx:int, slot:int, expected:int) -> ints =
  let e = r(s, 1024) in
  let v = r(s, slot) in
  w(s, 4096 + idx, (e == 0 && v == expected) ? 1 : 0);

fn fill_dir32_step(s:ints, i:int, ctx:int) -> ints = w(s, 16 + i, 65 + (i % 26));
fn fill_dir32(s:ints) -> ints = iterate(fill_dir32_step, 32, s, 0);

fn clr_dir_step(s:ints, i:int, ctx:int) -> ints = w(s, 16 + i, 0);
fn clear_dir(s:ints) -> ints = iterate(clr_dir_step, 32, s, 0);

fn clr_icon_step(s:ints, i:int, ctx:int) -> ints = w(s, 48 + i, 0);
fn clear_icon(s:ints) -> ints = iterate(clr_icon_step, 32, s, 0);

fn run_group_a(s:ints) -> ints =
  let a0 = mark_eq(validate_max(write_valid_max(s, 1, 1, 1), 92), 0, 1024, 0) in
  let a1 = mark_eq(validate_max(write_valid_max(a0, 92, 1, 92), 92), 1, 1024, 0) in
  let a2 = mark_eq(validate_max(write_valid_max(a1, 100, 1, 512), 100), 2, 1024, 0) in
  let a3 = mark_eq(validate_max(write_valid_max(a2, 512, 5, 2048), 1024), 3, 1024, 0) in
  let a4 = mark_eq(validate_max(write_valid_max(a3, 1024, 256, 4096), 2048), 4, 1024, 0) in
  let a5 = mark_eq(validate_max(write_valid_max(a4, 2048, 128, 2048), 2048), 5, 1024, 0) in
  let a6 = mark_eq(validate_max(write_valid_max(a5, 4096, 16, 65536), 8192), 6, 1024, 0) in
  let a7 = mark_eq(validate_max(write_valid_max(a6, 65536, 32, 131072), 65536), 7, 1024, 0) in
  let a8 = mark_eq(validate_max(write_valid_max(a7, 1000, 2, 1000000), 2000), 8, 1024, 0) in
  let a9 = mark_eq(validate_max(write_valid_max(a8, 1, 256, 2147483647), 92), 9, 1024, 0) in
  let a10 = mark_eq(validate_max(write_valid_max(a9, 50, 10, 50), 100), 10, 1024, 0) in
  let a11 = mark_eq(validate_max(w(clear_dir(write_valid_max(a10, 16, 1, 16)), 16, 65), 92), 11, 1024, 0) in
  let a12 = mark_ok_field(validate_max(fill_dir32(write_valid_max(a11, 16, 1, 16)), 92), 12, 1028, 32) in
  let a13 = mark_ok_field(validate_max(write_valid_max(a12, 16, 1, 16), 92), 13, 1028, 12) in
  let a14 = mark_ok_field(validate_max(write_valid_max(a13, 16, 1, 16), 92), 14, 1029, 8) in
  let a15 = mark_ok_field(validate_max(write_valid_max(a14, 256, 12, 1024), 512), 15, 1025, 256) in
  let a16 = mark_ok_field(validate_max(write_valid_max(a15, 256, 12, 1024), 512), 16, 1026, 12) in
  let a17 = mark_ok_field(validate_max(write_valid_max(a16, 256, 12, 1024), 512), 17, 1027, 1024) in
  let a18 = mark_eq(validate_max(w(write_valid_max(a17, 16, 1, 16), 16, 46), 92), 18, 1024, 0) in
  let a19 = mark_eq(validate_max(w(w(write_valid_max(a18, 16, 1, 16), 16, 97), 17, 46), 92), 19, 1024, 0) in
  let a20 = mark_eq(validate_max(w(clear_icon(write_valid_max(a19, 16, 1, 16)), 48, 120), 92), 20, 1024, 0) in
  mark_eq(validate_max(write_valid_max(a20, 92, 255, 92), 92), 21, 1024, 0);

fn run_group_b(s:ints) -> ints =
  let b0 = mark_eq(validate_max(write_valid_max(s, 16, 1, 16), 0), 22, 1024, 1) in
  let b1 = mark_eq(validate_max(write_valid_max(b0, 16, 1, 16), 83), 23, 1024, 1) in
  let b2 = mark_eq(validate_max(write_valid_max(b1, 16, 1, 16), 91), 24, 1024, 1) in
  let b3 = mark_eq(validate_max(w(write_valid_max(b2, 16, 1, 16), 0, 112), 92), 25, 1024, 2) in
  let b4 = mark_eq(validate_max(w(write_valid_max(b3, 16, 1, 16), 2, 51), 92), 26, 1024, 2) in
  let b5 = mark_eq(validate_max(w(write_valid_max(b4, 16, 1, 16), 11, 88), 92), 27, 1024, 2) in
  let b6 = mark_eq(validate_max(clear_dir(write_valid_max(b5, 16, 1, 16)), 92), 28, 1024, 3) in
  let b7 = mark_eq(validate_max(w(write_valid_max(b6, 16, 1, 16), 16, 10), 92), 29, 1024, 3) in
  let b8 = mark_eq(validate_max(w(write_valid_max(b7, 16, 1, 16), 30, 65), 92), 30, 1024, 3) in
  let b9 = mark_eq(validate_max(w(write_valid_max(b8, 16, 1, 16), 16, 47), 92), 31, 1024, 4) in
  let b10 = mark_eq(validate_max(w(write_valid_max(b9, 16, 1, 16), 18, 92), 92), 32, 1024, 4) in
  let b11 = mark_eq(validate_max(w(w(write_valid_max(b10, 16, 1, 16), 16, 46), 17, 46), 92), 33, 1024, 4) in
  let b12 = mark_eq(validate_max(clear_icon(write_valid_max(b11, 16, 1, 16)), 92), 34, 1024, 5) in
  let b13 = mark_eq(validate_max(w(write_valid_max(b12, 16, 1, 16), 49, 127), 92), 35, 1024, 5) in
  let b14 = mark_eq(validate_max(write_valid_max(b13, 0, 1, 16), 92), 36, 1024, 6) in
  let b15 = mark_eq(validate_max(write_valid_max(b14, 93, 1, 100), 92), 37, 1024, 6) in
  let b16 = mark_eq(validate_max(w(write_valid_max(b15, 16, 1, 16), 83, 128), 92), 38, 1024, 6) in
  let b17 = mark_eq(validate_max(write_valid_max(b16, 16, 0, 16), 92), 39, 1024, 7) in
  let b18 = mark_eq(validate_max(write_valid_max(b17, 16, 257, 16), 92), 40, 1024, 7) in
  let b19 = mark_eq(validate_max(w(write_valid_max(b18, 16, 1, 16), 87, 128), 92), 41, 1024, 7) in
  let b20 = mark_eq(validate_max(write_valid_max(b19, 100, 1, 99), 200), 42, 1024, 8) in
  mark_eq(validate_max(w(write_valid_max(b20, 16, 1, 16), 91, 128), 92), 43, 1024, 8);

fn tally_a_step(s:ints, i:int, ctx:int) -> ints =
  let ok = r(s, 4096 + i) in
  let cur = r(s, 16004) in
  w(s, 16004, cur + ok);

fn tally_b_step(s:ints, i:int, ctx:int) -> ints =
  let ok = r(s, 4118 + i) in
  let cur = r(s, 16001) in
  w(s, 16001, cur + ok);

fn first_fail_step(s:ints, i:int, ctx:int) -> ints =
  let ff = r(s, 16003) in
  let ok = r(s, 4096 + i) in
  let nff = (ff == 0 && ok != 1) ? i + 1 : ff in
  w(s, 16003, nff);

fn main(s:ints) -> ints =
  let s1 = run_group_a(s) in
  let s2 = run_group_b(s1) in
  let s3 = w(w(w(s2, 16004, 0), 16001, 0), 16003, 0) in
  let s4 = iterate(tally_a_step, 22, s3, 0) in
  let s5 = iterate(tally_b_step, 22, s4, 0) in
  let s6 = iterate(first_fail_step, 44, s5, 0) in
  let a_pass = r(s6, 16004) in
  let b_pass = r(s6, 16001) in
  let passed = a_pass + b_pass in
  let overall = passed == 44 ? 1 : 0 in
  let b_ok = b_pass == 22 ? 1 : 0 in
  let s7 = w(s6, 16000, overall) in
  let s8 = w(s7, 16001, passed) in
  let s9 = w(s8, 16002, 44) in
  let s10 = w(s9, 16005, b_ok) in
  w(s10, 16006, 5264178);
