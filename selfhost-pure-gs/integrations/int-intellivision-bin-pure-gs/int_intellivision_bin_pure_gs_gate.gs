// Mattel Intellivision (.int/.bin) CP1610 ROM header & memory-map validator
// Pure-GS S1 zero-libc static ELF64 self-test gate (44/44 vectors)
// Strict linear s:ints, zero recursion, zero nested iterate, no signed i32 bit-31 shifts.
// Avoids reserved keyword `record`.
//
// Base address: 0x5000 (20480), 8x 16-bit big-endian decles (16 bytes at 0x00..0x0F):
//   0..1   mob_picture_base     (0x5000..0xFFFF)
//   2..3   process_table        (0x5000..0xFFFF)
//   4..5   program_start_addr   (0x5000..0xFFFF)
//   6..7   bkgnd_gram_table     (0x5000..0xFFFF)
//   8..9   gram_gfx_table       (0x5000..0xFFFF)
//   10..11 status_dispatch      (0x5000..0xFFFF)
//   12..13 ecs_flag             (0..3)
//   14..15 title_ptr            (0x5010..0x5000 + buf_len - 1)
// Followed by flat printable ASCII title (0x20..0x7E) terminated by 0x00 (max 64 bytes).
// Standard ROM sizes: 8192, 16384, 32768, 49152, 65536 bytes.
//
// Memory map (geo=16384,0,0):
//   0..127        input ROM prefix buffer
//   1024          err_code (0=OK, 1..15=error)
//   1025..1032    parsed 8 header fields
//   1033          parsed title_len
//   1034          parsed rom_size
//   1035..1039    scratch (title_done, all_z, all_f, title_off, title_err)
//   4096..4139    per-test pass flags (44 tests: 22 Group A + 22 Group B)
//   16000..16006  summary: overall_ok, passed, total, first_fail, group_a_passed, group_b_ok, magic (0x494E54)

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn is_valid_rom_size(sz:int) -> int =
  sz == 8192 ? 1 :
  sz == 16384 ? 1 :
  sz == 32768 ? 1 :
  sz == 49152 ? 1 :
  sz == 65536 ? 1 : 0;

fn read_be16(s:ints, off:int) -> int =
  r(s, off) * 256 + r(s, off + 1);

fn write_be16(s:ints, off:int, val:int) -> ints =
  w(w(s, off, (val / 256) % 256), off + 1, val % 256);

fn check_cp1610_ptr(v:int) -> int =
  (v >= 20480 && v <= 65535) ? 1 : 0;

fn clr_step(s:ints, i:int, ctx:int) -> ints = w(s, i, 0);
fn clear_buf(s:ints) -> ints = iterate(clr_step, 128, s, 0);

fn ff_step(s:ints, i:int, ctx:int) -> ints = w(s, i, 255);
fn fill_hdr_ff(s:ints) -> ints = iterate(ff_step, 16, s, 0);

fn zf_step(s:ints, i:int, ctx:int) -> ints =
  let b = r(s, i) in
  let cz = r(s, 1036) in
  let cf = r(s, 1037) in
  let nz = b != 0 ? 0 : cz in
  let nf = b != 255 ? 0 : cf in
  w(w(s, 1036, nz), 1037, nf);

fn title_step(s:ints, i:int, ctx:int) -> ints =
  let done = r(s, 1035) in
  let err = r(s, 1039) in
  let toff = r(s, 1038) in
  let cur_len = r(s, 1033) in
  let b = r(s, toff + i) in
  let skip = (done != 0 || err != 0) ? 1 : 0 in
  let n_done = (skip == 0 && b == 0 && i != 0) ? 1 : done in
  let n_err =
    skip == 1 ? err :
    (b == 0 && i == 0) ? 13 :
    (b != 0 && (b < 32 || b > 126)) ? 14 : err in
  let n_len =
    (skip == 0 && b >= 32 && b <= 126) ? cur_len + 1 : cur_len in
  w(w(w(s, 1035, n_done), 1039, n_err), 1033, n_len);

fn write_valid_hdr(s:ints) -> ints =
  let s1 = clear_buf(s) in
  let s2 = write_be16(s1, 0, 20544) in
  let s3 = write_be16(s2, 2, 20608) in
  let s4 = write_be16(s3, 4, 20992) in
  let s5 = write_be16(s4, 6, 20736) in
  let s6 = write_be16(s5, 8, 20800) in
  let s7 = write_be16(s6, 10, 20864) in
  let s8 = write_be16(s7, 12, 0) in
  write_be16(s8, 14, 20496);

fn write_title_ok(s:ints) -> ints =
  w(w(w(s, 16, 79), 17, 75), 18, 0);

fn write_title_baseball(s:ints) -> ints =
  let s1 = w(s, 16, 66) in
  let s2 = w(s1, 17, 65) in
  let s3 = w(s2, 18, 83) in
  let s4 = w(s3, 19, 69) in
  let s5 = w(s4, 20, 66) in
  let s6 = w(s5, 21, 65) in
  let s7 = w(s6, 22, 76) in
  let s8 = w(s7, 23, 76) in
  w(s8, 24, 0);

fn write_title_intv1979(s:ints) -> ints =
  let s1 = w(s, 16, 73) in
  let s2 = w(s1, 17, 78) in
  let s3 = w(s2, 18, 84) in
  let s4 = w(s3, 19, 86) in
  let s5 = w(s4, 20, 49) in
  let s6 = w(s5, 21, 57) in
  let s7 = w(s6, 22, 55) in
  let s8 = w(s7, 23, 57) in
  w(s8, 24, 0);

fn validate_int_rom(s:ints, buf_len:int, rom_size:int) -> ints =
  let s0 = w(w(w(w(w(s, 1033, 0), 1035, 0), 1036, 1), 1037, 1), 1039, 0) in
  let hdr_trunc = buf_len < 16 ? 1 : 0 in
  let s1 = iterate(zf_step, hdr_trunc == 0 ? 16 : 0, s0, 0) in
  let all_z = r(s1, 1036) in
  let all_f = r(s1, 1037) in
  let mob = read_be16(s1, 0) in
  let proc = read_be16(s1, 2) in
  let prog = read_be16(s1, 4) in
  let bkgnd = read_be16(s1, 6) in
  let gram = read_be16(s1, 8) in
  let stat = read_be16(s1, 10) in
  let ecs = read_be16(s1, 12) in
  let tptr = read_be16(s1, 14) in
  let toff = tptr - 20480 in
  let tptr_ok = (tptr >= 20496 && toff < buf_len) ? 1 : 0 in
  let hdr_err =
    hdr_trunc == 1 ? 1 :
    is_valid_rom_size(rom_size) == 0 ? 2 :
    all_z == 1 ? 3 :
    all_f == 1 ? 4 :
    check_cp1610_ptr(mob) == 0 ? 5 :
    check_cp1610_ptr(proc) == 0 ? 6 :
    check_cp1610_ptr(prog) == 0 ? 7 :
    check_cp1610_ptr(bkgnd) == 0 ? 8 :
    check_cp1610_ptr(gram) == 0 ? 9 :
    check_cp1610_ptr(stat) == 0 ? 10 :
    ecs > 3 ? 11 :
    tptr_ok == 0 ? 12 : 0 in
  let max_n = buf_len - toff in
  let cap = (hdr_err == 0 && max_n > 0) ? (max_n > 64 ? 64 : max_n) : 0 in
  let s2 = w(s1, 1038, toff) in
  let s3 = iterate(title_step, cap, s2, 0) in
  let t_done = r(s3, 1035) in
  let t_err_raw = r(s3, 1039) in
  let final_err =
    hdr_err != 0 ? hdr_err :
    t_err_raw != 0 ? t_err_raw :
    t_done == 1 ? 0 : 15 in
  let s4 = w(s3, 1024, final_err) in
  let s5 = w(s4, 1025, mob) in
  let s6 = w(s5, 1026, proc) in
  let s7 = w(s6, 1027, prog) in
  let s8 = w(s7, 1028, bkgnd) in
  let s9 = w(s8, 1029, gram) in
  let s10 = w(s9, 1030, stat) in
  let s11 = w(s10, 1031, ecs) in
  let s12 = w(s11, 1032, tptr) in
  w(s12, 1034, rom_size);

fn mark_eq(s:ints, idx:int, slot:int, expected:int) -> ints =
  let v = r(s, slot) in
  w(s, 4096 + idx, v == expected ? 1 : 0);

fn mark_ok_tlen(s:ints, idx:int, exp_len:int) -> ints =
  let e = r(s, 1024) in
  let tl = r(s, 1033) in
  w(s, 4096 + idx, (e == 0 && tl == exp_len) ? 1 : 0);

fn mark_a22(s:ints, idx:int) -> ints =
  let e = r(s, 1024) in
  let p = r(s, 1027) in
  let ec = r(s, 1031) in
  w(s, 4096 + idx, (e == 0 && p == 20992 && ec == 1) ? 1 : 0);

fn run_group_a(s:ints) -> ints =
  let a0 = mark_eq(validate_int_rom(write_title_baseball(write_valid_hdr(s)), 32, 8192), 0, 1024, 0) in
  let a1 = mark_eq(validate_int_rom(write_title_ok(write_valid_hdr(a0)), 32, 16384), 1, 1024, 0) in
  let a2 = mark_eq(validate_int_rom(write_be16(write_title_ok(write_valid_hdr(a1)), 12, 1), 32, 32768), 2, 1024, 0) in
  let a3 = mark_eq(validate_int_rom(write_be16(write_title_ok(write_valid_hdr(a2)), 12, 2), 32, 49152), 3, 1024, 0) in
  let a4 = mark_eq(validate_int_rom(write_be16(write_title_ok(write_valid_hdr(a3)), 12, 3), 32, 65536), 4, 1024, 0) in
  let a5 = mark_eq(validate_int_rom(write_be16(write_title_ok(write_valid_hdr(a4)), 0, 20480), 32, 8192), 5, 1024, 0) in
  let a6 = mark_eq(validate_int_rom(write_be16(write_title_ok(write_valid_hdr(a5)), 0, 65535), 32, 8192), 6, 1024, 0) in
  let a7 = mark_eq(validate_int_rom(write_be16(write_title_ok(write_valid_hdr(a6)), 2, 20480), 32, 8192), 7, 1024, 0) in
  let a8 = mark_eq(validate_int_rom(write_be16(write_title_ok(write_valid_hdr(a7)), 2, 65535), 32, 8192), 8, 1024, 0) in
  let a9 = mark_eq(validate_int_rom(write_be16(write_title_ok(write_valid_hdr(a8)), 4, 20480), 32, 8192), 9, 1024, 0) in
  let a10 = mark_eq(validate_int_rom(write_be16(write_title_ok(write_valid_hdr(a9)), 4, 65535), 32, 8192), 10, 1024, 0) in
  let a11 = mark_eq(validate_int_rom(write_be16(write_title_ok(write_valid_hdr(a10)), 6, 20480), 32, 8192), 11, 1024, 0) in
  let a12 = mark_eq(validate_int_rom(write_be16(write_title_ok(write_valid_hdr(a11)), 6, 65535), 32, 8192), 12, 1024, 0) in
  let a13 = mark_eq(validate_int_rom(write_be16(write_title_ok(write_valid_hdr(a12)), 8, 20480), 32, 8192), 13, 1024, 0) in
  let a14 = mark_eq(validate_int_rom(write_be16(write_title_ok(write_valid_hdr(a13)), 8, 65535), 32, 8192), 14, 1024, 0) in
  let a15 = mark_eq(validate_int_rom(write_be16(write_title_ok(write_valid_hdr(a14)), 10, 20480), 32, 8192), 15, 1024, 0) in
  let a16 = mark_eq(validate_int_rom(write_be16(write_title_ok(write_valid_hdr(a15)), 10, 65535), 32, 8192), 16, 1024, 0) in
  let a17 = mark_ok_tlen(validate_int_rom(w(w(write_valid_hdr(a16), 16, 65), 17, 0), 32, 8192), 17, 1) in
  let a18 = mark_ok_tlen(validate_int_rom(w(w(w(write_valid_hdr(a17), 16, 32), 17, 126), 18, 0), 32, 8192), 18, 2) in
  let a19 = mark_ok_tlen(validate_int_rom(w(w(w(write_be16(write_valid_hdr(a18), 14, 20512), 32, 79), 33, 75), 34, 0), 48, 8192), 19, 2) in
  let a20 = mark_ok_tlen(validate_int_rom(write_title_intv1979(write_valid_hdr(a19)), 32, 8192), 20, 8) in
  mark_a22(validate_int_rom(write_be16(write_title_ok(write_valid_hdr(a20)), 12, 1), 32, 16384), 21);

fn run_group_b(s:ints) -> ints =
  let b0 = mark_eq(validate_int_rom(write_valid_hdr(s), 0, 8192), 22, 1024, 1) in
  let b1 = mark_eq(validate_int_rom(write_valid_hdr(b0), 15, 8192), 23, 1024, 1) in
  let b2 = mark_eq(validate_int_rom(write_title_ok(write_valid_hdr(b1)), 32, 4096), 24, 1024, 2) in
  let b3 = mark_eq(validate_int_rom(write_title_ok(write_valid_hdr(b2)), 32, 12288), 25, 1024, 2) in
  let b4 = mark_eq(validate_int_rom(write_title_ok(write_valid_hdr(b3)), 32, 24576), 26, 1024, 2) in
  let b5 = mark_eq(validate_int_rom(write_title_ok(write_valid_hdr(b4)), 32, 0), 27, 1024, 2) in
  let b6 = mark_eq(validate_int_rom(write_title_ok(write_valid_hdr(b5)), 32, 131072), 28, 1024, 2) in
  let b7 = mark_eq(validate_int_rom(clear_buf(b6), 32, 8192), 29, 1024, 3) in
  let b8 = mark_eq(validate_int_rom(fill_hdr_ff(clear_buf(b7)), 32, 8192), 30, 1024, 4) in
  let b9 = mark_eq(validate_int_rom(write_be16(write_title_ok(write_valid_hdr(b8)), 0, 20479), 32, 8192), 31, 1024, 5) in
  let b10 = mark_eq(validate_int_rom(write_be16(write_title_ok(write_valid_hdr(b9)), 2, 0), 32, 8192), 32, 1024, 6) in
  let b11 = mark_eq(validate_int_rom(write_be16(write_title_ok(write_valid_hdr(b10)), 4, 20479), 32, 8192), 33, 1024, 7) in
  let b12 = mark_eq(validate_int_rom(write_be16(write_title_ok(write_valid_hdr(b11)), 6, 4096), 32, 8192), 34, 1024, 8) in
  let b13 = mark_eq(validate_int_rom(write_be16(write_title_ok(write_valid_hdr(b12)), 8, 16384), 32, 8192), 35, 1024, 9) in
  let b14 = mark_eq(validate_int_rom(write_be16(write_title_ok(write_valid_hdr(b13)), 10, 256), 32, 8192), 36, 1024, 10) in
  let b15 = mark_eq(validate_int_rom(write_be16(write_title_ok(write_valid_hdr(b14)), 12, 4), 32, 8192), 37, 1024, 11) in
  let b16 = mark_eq(validate_int_rom(write_be16(write_title_ok(write_valid_hdr(b15)), 12, 255), 32, 8192), 38, 1024, 11) in
  let b17 = mark_eq(validate_int_rom(write_be16(write_title_ok(write_valid_hdr(b16)), 14, 20495), 32, 8192), 39, 1024, 12) in
  let b18 = mark_eq(validate_int_rom(write_be16(write_title_ok(write_valid_hdr(b17)), 14, 20512), 32, 8192), 40, 1024, 12) in
  let b19 = mark_eq(validate_int_rom(w(write_valid_hdr(b18), 16, 0), 32, 8192), 41, 1024, 13) in
  let b20 = mark_eq(validate_int_rom(w(w(write_valid_hdr(b19), 16, 65), 17, 10), 32, 8192), 42, 1024, 14) in
  mark_eq(validate_int_rom(w(w(write_valid_hdr(b20), 16, 127), 17, 0), 32, 8192), 43, 1024, 14);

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
  w(s10, 16006, 4804180);
