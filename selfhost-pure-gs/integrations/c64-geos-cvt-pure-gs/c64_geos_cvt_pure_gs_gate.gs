// Commodore 64 GEOS (.cvt) Convert container directory header & 254-byte info block validator
// Pure-GS S1 zero-libc static ELF64 self-test gate (44/44 vectors)
// Strict linear s:ints, zero recursion, zero nested iterate, no signed i32 bit-31 shifts.
// Avoids reserved keyword `record`.
//
// 254-byte header (0x00..0xFD):
//   0x00       file_type      in {0x81, 0x82, 0x83} (SEQ/PRG/USR)
//   0x03..0x12 PETSCII name   16 bytes, non-empty, padded with 0xA0 (160)
//   0x16       geos_file_type GEOS file type byte
//   0x17       file_structure in {0x00, 0x01} (SEQUENTIAL/VLIR)
//   0x1E..0x34 signature      "PRG formatted GEOS file" or "SEQ formatted GEOS file" (23 bytes)
//   0x35..0x38 version        "V1.0" (86, 49, 46, 48)
//
// Memory map (geo=16384,0,0):
//   0..255        input header buffer
//   1024          err_code (0=OK, 1..7=error)
//   1025          parsed file_type
//   1026          parsed geos_file_type
//   1027          parsed file_structure
//   1028          parsed name_len
//   1029          parsed sig_kind (1=PRG, 2=SEQ, 0=invalid)
//   1035..1039    scratch (pad_seen, bad_pad, sig_prg_ok, sig_seq_ok, name_len_acc)
//   4096..4139    per-test pass flags (44 tests: 22 Group A + 22 Group B)
//   16000..16006  summary: overall_ok, passed, total, first_fail, group_a_passed, group_b_ok, magic (0x435654)

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn clr_step(s:ints, i:int, ctx:int) -> ints = w(s, i, 0);
fn clear_buf(s:ints) -> ints = iterate(clr_step, 256, s, 0);

fn pad_name_step(s:ints, i:int, ctx:int) -> ints = w(s, 3 + i, 160);
fn fill_name_a0(s:ints) -> ints = iterate(pad_name_step, 16, s, 0);

fn write_sig_common(s:ints) -> ints =
  // " formatted GEOS file" at 0x21..0x34 (33..52, 20 bytes)
  let s1 = w(w(w(w(w(s, 33, 32), 34, 102), 35, 111), 36, 114), 37, 109) in
  let s2 = w(w(w(w(w(s1, 38, 97), 39, 116), 40, 116), 41, 101), 42, 100) in
  let s3 = w(w(w(w(w(s2, 43, 32), 44, 71), 45, 69), 46, 79), 47, 83) in
  w(w(w(w(w(s3, 48, 32), 49, 102), 50, 105), 51, 108), 52, 101);

fn write_sig_prg(s:ints) -> ints =
  write_sig_common(w(w(w(s, 30, 80), 31, 82), 32, 71));

fn write_sig_seq(s:ints) -> ints =
  write_sig_common(w(w(w(s, 30, 83), 31, 69), 32, 81));

fn write_ver_v10(s:ints) -> ints =
  w(w(w(w(s, 53, 86), 54, 49), 55, 46), 56, 48);

fn write_valid_cvt(s:ints, ftype:int, gtype:int, fstruct:int, is_seq:int) -> ints =
  let a = clear_buf(s) in
  let b = w(a, 0, ftype) in
  let c = fill_name_a0(b) in
  let d = w(w(w(w(c, 3, 71), 4, 69), 5, 79), 6, 83) in
  let e = w(w(d, 22, gtype), 23, fstruct) in
  let f = is_seq == 1 ? write_sig_seq(e) : write_sig_prg(e) in
  write_ver_v10(f);

fn name_scan_step(s:ints, i:int, ctx:int) -> ints =
  let ch = r(s, 3 + i) in
  let pad_seen = r(s, 1035) in
  let bad_pad = r(s, 1036) in
  let nlen = r(s, 1039) in
  let n_pad = ch == 160 ? 1 : pad_seen in
  let n_bad = (pad_seen == 1 && ch != 160) ? 1 : bad_pad in
  let n_len = (pad_seen == 0 && ch != 160) ? nlen + 1 : nlen in
  w(w(w(s, 1035, n_pad), 1036, n_bad), 1039, n_len);

fn sig_common_byte(idx:int) -> int =
  idx == 0 ? 32 : idx == 1 ? 102 : idx == 2 ? 111 : idx == 3 ? 114 : idx == 4 ? 109 :
  idx == 5 ? 97 : idx == 6 ? 116 : idx == 7 ? 116 : idx == 8 ? 101 : idx == 9 ? 100 :
  idx == 10 ? 32 : idx == 11 ? 71 : idx == 12 ? 69 : idx == 13 ? 79 : idx == 14 ? 83 :
  idx == 15 ? 32 : idx == 16 ? 102 : idx == 17 ? 105 : idx == 18 ? 108 : 101;

fn sig_check_step(s:ints, i:int, ctx:int) -> ints =
  let b = r(s, 33 + i) in
  let exp = sig_common_byte(i) in
  let ok = r(s, 1037) in
  w(s, 1037, b == exp ? ok : 0);

fn validate_cvt(s:ints, buf_len:int) -> ints =
  let s0 = w(w(w(w(w(s, 1035, 0), 1036, 0), 1037, 1), 1038, 0), 1039, 0) in
  let s1 = iterate(name_scan_step, 16, s0, 0) in
  let s2 = iterate(sig_check_step, 20, s1, 0) in
  let ftype = r(s2, 0) in
  let gtype = r(s2, 22) in
  let fstruct = r(s2, 23) in
  let bad_pad = r(s2, 1036) in
  let nlen = r(s2, 1039) in
  let common_ok = r(s2, 1037) in
  let c0 = r(s2, 30) in
  let c1 = r(s2, 31) in
  let c2 = r(s2, 32) in
  let is_prg = (common_ok == 1 && c0 == 80 && c1 == 82 && c2 == 71) ? 1 : 0 in
  let is_seq = (common_ok == 1 && c0 == 83 && c1 == 69 && c2 == 81) ? 1 : 0 in
  let sig_kind = is_prg == 1 ? 1 : (is_seq == 1 ? 2 : 0) in
  let ftype_ok = (ftype == 129 || ftype == 130 || ftype == 131) ? 1 : 0 in
  let fstruct_ok = (fstruct == 0 || fstruct == 1) ? 1 : 0 in
  let v0 = r(s2, 53) in
  let v1 = r(s2, 54) in
  let v2 = r(s2, 55) in
  let v3 = r(s2, 56) in
  let ver_ok = (v0 == 86 && v1 == 49 && v2 == 46 && v3 == 48) ? 1 : 0 in
  let err =
    buf_len < 254 ? 1 :
    ftype_ok == 0 ? 2 :
    nlen == 0 ? 3 :
    bad_pad == 1 ? 4 :
    fstruct_ok == 0 ? 5 :
    sig_kind == 0 ? 6 :
    ver_ok == 0 ? 7 : 0 in
  let s3 = w(s2, 1024, err) in
  let s4 = w(s3, 1025, ftype) in
  let s5 = w(s4, 1026, gtype) in
  let s6 = w(s5, 1027, fstruct) in
  let s7 = w(s6, 1028, nlen) in
  w(s7, 1029, sig_kind);

fn mark_eq(s:ints, idx:int, slot:int, expected:int) -> ints =
  let v = r(s, slot) in
  w(s, 4096 + idx, v == expected ? 1 : 0);

fn mark_ok_field(s:ints, idx:int, slot:int, expected:int) -> ints =
  let e = r(s, 1024) in
  let v = r(s, slot) in
  w(s, 4096 + idx, (e == 0 && v == expected) ? 1 : 0);

fn write_full_name_step(s:ints, i:int, ctx:int) -> ints = w(s, 3 + i, 65 + i);
fn write_full_name(s:ints) -> ints = iterate(write_full_name_step, 16, s, 0);

fn run_group_a(s:ints) -> ints =
  let a0 = mark_eq(validate_cvt(write_valid_cvt(s, 131, 6, 0, 0), 254), 0, 1024, 0) in
  let a1 = mark_eq(validate_cvt(write_valid_cvt(a0, 130, 6, 0, 0), 254), 1, 1024, 0) in
  let a2 = mark_eq(validate_cvt(write_valid_cvt(a1, 129, 6, 0, 1), 254), 2, 1024, 0) in
  let a3 = mark_eq(validate_cvt(write_valid_cvt(a2, 131, 5, 1, 0), 254), 3, 1024, 0) in
  let a4 = mark_eq(validate_cvt(write_valid_cvt(a3, 130, 7, 1, 1), 254), 4, 1024, 0) in
  let a5 = mark_eq(validate_cvt(write_valid_cvt(a4, 129, 0, 0, 0), 254), 5, 1024, 0) in
  let a6 = mark_eq(validate_cvt(write_valid_cvt(a5, 131, 1, 1, 0), 256), 6, 1024, 0) in
  let a7 = mark_eq(validate_cvt(write_valid_cvt(a6, 131, 2, 0, 1), 512), 7, 1024, 0) in
  let a8 = mark_eq(validate_cvt(write_valid_cvt(a7, 130, 3, 1, 0), 1024), 8, 1024, 0) in
  let a9 = mark_eq(validate_cvt(write_valid_cvt(a8, 131, 4, 0, 0), 254), 9, 1024, 0) in
  let a10 = mark_eq(validate_cvt(write_valid_cvt(a9, 131, 8, 1, 1), 254), 10, 1024, 0) in
  let a11 = mark_eq(validate_cvt(write_valid_cvt(a10, 130, 9, 0, 0), 254), 11, 1024, 0) in
  let a12 = mark_eq(validate_cvt(write_valid_cvt(a11, 129, 10, 1, 1), 254), 12, 1024, 0) in
  let a13 = mark_ok_field(validate_cvt(write_full_name(write_valid_cvt(a12, 131, 6, 1, 0)), 254), 13, 1028, 16) in
  let a14 = mark_ok_field(validate_cvt(w(fill_name_a0(write_valid_cvt(a13, 131, 6, 0, 0)), 3, 65), 254), 14, 1028, 1) in
  let a15 = mark_ok_field(validate_cvt(write_valid_cvt(a14, 131, 6, 0, 0), 254), 15, 1028, 4) in
  let a16 = mark_ok_field(validate_cvt(write_valid_cvt(a15, 130, 6, 0, 0), 254), 16, 1025, 130) in
  let a17 = mark_ok_field(validate_cvt(write_valid_cvt(a16, 131, 11, 0, 0), 254), 17, 1026, 11) in
  let a18 = mark_ok_field(validate_cvt(write_valid_cvt(a17, 131, 6, 1, 0), 254), 18, 1027, 1) in
  let a19 = mark_ok_field(validate_cvt(write_valid_cvt(a18, 131, 6, 0, 0), 254), 19, 1029, 1) in
  let a20 = mark_ok_field(validate_cvt(write_valid_cvt(a19, 129, 6, 0, 1), 254), 20, 1029, 2) in
  mark_ok_field(validate_cvt(write_valid_cvt(a20, 131, 15, 1, 0), 4096), 21, 1026, 15);

fn run_group_b(s:ints) -> ints =
  let b0 = mark_eq(validate_cvt(write_valid_cvt(s, 131, 6, 0, 0), 0), 22, 1024, 1) in
  let b1 = mark_eq(validate_cvt(write_valid_cvt(b0, 131, 6, 0, 0), 253), 23, 1024, 1) in
  let b2 = mark_eq(validate_cvt(write_valid_cvt(b1, 131, 6, 0, 0), 100), 24, 1024, 1) in
  let b3 = mark_eq(validate_cvt(write_valid_cvt(b2, 0, 6, 0, 0), 254), 25, 1024, 2) in
  let b4 = mark_eq(validate_cvt(write_valid_cvt(b3, 128, 6, 0, 0), 254), 26, 1024, 2) in
  let b5 = mark_eq(validate_cvt(write_valid_cvt(b4, 132, 6, 0, 0), 254), 27, 1024, 2) in
  let b6 = mark_eq(validate_cvt(write_valid_cvt(b5, 255, 6, 0, 0), 254), 28, 1024, 2) in
  let b7 = mark_eq(validate_cvt(fill_name_a0(write_valid_cvt(b6, 131, 6, 0, 0)), 254), 29, 1024, 3) in
  let b8 = mark_eq(validate_cvt(w(write_valid_cvt(b7, 131, 6, 0, 0), 10, 65), 254), 30, 1024, 4) in
  let b9 = mark_eq(validate_cvt(w(write_valid_cvt(b8, 131, 6, 0, 0), 18, 90), 254), 31, 1024, 4) in
  let b10 = mark_eq(validate_cvt(write_valid_cvt(b9, 131, 6, 2, 0), 254), 32, 1024, 5) in
  let b11 = mark_eq(validate_cvt(write_valid_cvt(b10, 131, 6, 255, 0), 254), 33, 1024, 5) in
  let b12 = mark_eq(validate_cvt(w(write_valid_cvt(b11, 131, 6, 0, 0), 30, 88), 254), 34, 1024, 6) in
  let b13 = mark_eq(validate_cvt(w(write_valid_cvt(b12, 131, 6, 0, 0), 31, 88), 254), 35, 1024, 6) in
  let b14 = mark_eq(validate_cvt(w(write_valid_cvt(b13, 131, 6, 0, 0), 32, 88), 254), 36, 1024, 6) in
  let b15 = mark_eq(validate_cvt(w(write_valid_cvt(b14, 131, 6, 0, 0), 35, 88), 254), 37, 1024, 6) in
  let b16 = mark_eq(validate_cvt(w(write_valid_cvt(b15, 131, 6, 0, 0), 44, 88), 254), 38, 1024, 6) in
  let b17 = mark_eq(validate_cvt(w(write_valid_cvt(b16, 131, 6, 0, 0), 52, 88), 254), 39, 1024, 6) in
  let b18 = mark_eq(validate_cvt(w(write_valid_cvt(b17, 131, 6, 0, 0), 53, 118), 254), 40, 1024, 7) in
  let b19 = mark_eq(validate_cvt(w(write_valid_cvt(b18, 131, 6, 0, 0), 54, 50), 254), 41, 1024, 7) in
  let b20 = mark_eq(validate_cvt(w(write_valid_cvt(b19, 131, 6, 0, 0), 55, 44), 254), 42, 1024, 7) in
  mark_eq(validate_cvt(w(write_valid_cvt(b20, 131, 6, 0, 0), 56, 49), 254), 43, 1024, 7);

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
  w(s10, 16006, 4413012);
