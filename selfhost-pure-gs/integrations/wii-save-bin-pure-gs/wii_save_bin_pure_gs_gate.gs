// wii_save_bin_pure_gs_gate.gs
// Deterministic Pure-GS zero-libc Nintendo Wii data.bin encrypted save
// Bk backup-header descriptor (128 bytes at slice 0x00..0x7F) & file-count validator.
// Pure-GS S1: strict linear s:ints, flat iterate (no nesting), no recursion, no bit-31 shifts.
//
// Layout (slice 0x00..0x7F mapped from data.bin 0xF0C0..0xF13F):
//   0x00..0x03 : BE32 hdr_size == 0x00000070 (112)
//   0x04..0x05 : BE16 magic == 0x426B ("Bk" = 17003)
//   0x06..0x07 : BE16 version == 0x0001
//   0x08..0x0B : BE32 ng_id (non-zero)
//   0x0C..0x0F : BE32 num_files (1..1024)
//   0x10..0x13 : BE32 size_of_files (>= 1, bit-31 clear)
//   0x1C..0x1F : BE32 total_size (>= size_of_files, bit-31 clear)
//   0x20..0x27 : 8-byte title_id (non-zero)
//   0x50..0x7F : 48-byte reserved padding (all zeros)
//
// Scratch slots: 1024=err_code, 1025=num_files, 1026=size_of_files, 1027=total_size, 1028=buf_len
// Output slots:
//   s[7936]=all_ok, s[7937]=passed, s[7938]=total(44), s[7939]=first_fail_1based,
//   s[7940]=det(1), s[7941]=zero_libc(1), s[7942]=ver(1), s[7943]=magic(0x57494901 = 1464420609)

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);
fn u8(s:ints, i:int) -> int = ints_get(s, i, 0) & 255;

fn wb1(s:ints, i:int, a:int) -> ints = w(s, i, a & 255);
fn wb2(s:ints, i:int, a:int, b:int) -> ints = wb1(wb1(s, i, a), i + 1, b);
fn wb4(s:ints, i:int, a:int, b:int, c:int, d:int) -> ints =
  wb2(wb2(s, i, a, b), i + 2, c, d);

fn rbe16(s:ints, i:int) -> int = u8(s, i) * 256 + u8(s, i + 1);
fn wbe16(s:ints, i:int, v:int) -> ints = wb2(s, i, (v / 256) & 255, v & 255);

fn rbe32_pos(s:ints, i:int) -> int =
  (u8(s, i) & 127) * 16777216 + u8(s, i + 1) * 65536 + u8(s, i + 2) * 256 + u8(s, i + 3);
fn wbe32(s:ints, i:int, v:int) -> ints =
  wb4(s, i, (v / 16777216) & 127, (v / 65536) & 255, (v / 256) & 255, v & 255);

fn zero_step(s:ints, i:int, base:int) -> ints = w(s, base + i, 0);
fn zero_range(s:ints, base:int, n:int) -> ints = iterate(zero_step, n, s, base);

fn __l_fail(s:ints, code:int) -> ints =
  r(s, 1024) == 0 ? w(s, 1024, code) : s;

fn pad_step(s:ints, i:int, base:int) -> ints =
  r(s, 1024) != 0 ? s :
  u8(s, base + 80 + i) != 0 ? __l_fail(s, 10) : s;

fn __l_check_pad(s:ints, base:int) -> ints =
  iterate(pad_step, 48, s, base);

fn __l_check_title(s:ints, base:int) -> ints =
  let t0 = u8(s, base + 32) + u8(s, base + 33) + u8(s, base + 34) + u8(s, base + 35) in
  let t1 = u8(s, base + 36) + u8(s, base + 37) + u8(s, base + 38) + u8(s, base + 39) in
  (t0 + t1) == 0 ? __l_fail(s, 9) :
  __l_check_pad(s, base);

fn __l_check_sizes(s:ints, base:int) -> ints =
  u8(s, base + 16) >= 128 ? __l_fail(s, 7) :
  let sz = rbe32_pos(s, base + 16) in
  sz < 1 ? __l_fail(s, 7) :
  u8(s, base + 28) >= 128 ? __l_fail(s, 8) :
  let tsz = rbe32_pos(s, base + 28) in
  tsz < sz ? __l_fail(s, 8) :
  let s1 = w(w(s, 1026, sz), 1027, tsz) in
  __l_check_title(s1, base);

fn __l_check_files(s:ints, base:int) -> ints =
  u8(s, base + 12) >= 128 ? __l_fail(s, 6) :
  let nf = rbe32_pos(s, base + 12) in
  (nf < 1 || nf > 1024) ? __l_fail(s, 6) :
  let s1 = w(s, 1025, nf) in
  __l_check_sizes(s1, base);

fn __l_check_ng(s:ints, base:int) -> ints =
  let ng = u8(s, base + 8) + u8(s, base + 9) + u8(s, base + 10) + u8(s, base + 11) in
  ng == 0 ? __l_fail(s, 5) :
  __l_check_files(s, base);

fn __l_check_hdr(s:ints, base:int) -> ints =
  u8(s, base + 0) >= 128 ? __l_fail(s, 2) :
  let hs = rbe32_pos(s, base + 0) in
  hs != 112 ? __l_fail(s, 2) :
  let mg = rbe16(s, base + 4) in
  mg != 17003 ? __l_fail(s, 3) :
  let ver = rbe16(s, base + 6) in
  ver != 1 ? __l_fail(s, 4) :
  __l_check_ng(s, base);

fn validate_bk(s:ints, base:int, buf_len:int) -> ints =
  let s0 = w(zero_range(s, 1024, 16), 1028, buf_len) in
  (buf_len < 128 || buf_len > 16777216) ? __l_fail(s0, 1) :
  __l_check_hdr(s0, base);

// --- Fixture builder ---
fn build_valid_bk(s:ints, base:int) -> ints =
  let s0 = zero_range(s, base, 128) in
  let s1 = wbe32(s0, base + 0, 112) in          // hdr_size = 0x70
  let s2 = wbe16(s1, base + 4, 17003) in        // magic = "Bk" (0x426B)
  let s3 = wbe16(s2, base + 6, 1) in            // version = 0x0001
  let s4 = wb4(s3, base + 8, 1, 2, 3, 4) in     // ng_id non-zero
  let s5 = wbe32(s4, base + 12, 4) in           // num_files = 4
  let s6 = wbe32(s5, base + 16, 4096) in        // size_of_files = 4096
  let s7 = wbe32(s6, base + 28, 65536) in       // total_size = 65536
  let s8 = wb4(s7, base + 32, 0, 1, 0, 0) in    // title_id upper = 0x00010000
  wb4(s8, base + 36, 82, 77, 71, 69);           // title_id lower = "RMGE"

// --- Self-test harness ---
fn rec_ok(s:ints, idx:int) -> ints =
  w(s, 7944 + idx, r(s, 1024) == 0 ? 1 : 0);

fn rec_err(s:ints, idx:int, exp:int) -> ints =
  w(s, 7944 + idx, r(s, 1024) == exp ? 1 : 0);

fn tally_step(s:ints, i:int, total:int) -> ints =
  let ok = r(s, 7944 + i) in
  let p = r(s, 7937) in
  let ff = r(s, 7939) in
  let np = ok == 1 ? p + 1 : p in
  let nff = (ok == 0 && ff == 0) ? (i + 1) : ff in
  w(w(s, 7937, np), 7939, nff);

// Batch 1: valid cases (0..10)
fn run_batch1(s:ints) -> ints =
  let r0 = rec_ok(validate_bk(build_valid_bk(s, 0), 0, 128), 0) in
  let r1 = rec_ok(validate_bk(build_valid_bk(r0, 0), 0, 16777216), 1) in
  let r2 = rec_ok(validate_bk(wbe32(build_valid_bk(r1, 0), 12, 1), 0, 128), 2) in
  let r3 = rec_ok(validate_bk(wbe32(build_valid_bk(r2, 0), 12, 1024), 0, 128), 3) in
  let r4 = rec_ok(validate_bk(wbe32(wbe32(build_valid_bk(r3, 0), 16, 1), 28, 1), 0, 128), 4) in
  let r5 = rec_ok(validate_bk(wbe32(wbe32(build_valid_bk(r4, 0), 16, 100000), 28, 100000), 0, 128), 5) in
  let r6 = rec_ok(validate_bk(wbe32(wbe32(build_valid_bk(r5, 0), 16, 16777216), 28, 33554432), 0, 128), 6) in
  let r7 = rec_ok(validate_bk(wb4(build_valid_bk(r6, 0), 8, 255, 0, 0, 0), 0, 128), 7) in
  let r8 = rec_ok(validate_bk(wb4(build_valid_bk(r7, 0), 8, 0, 0, 0, 1), 0, 128), 8) in
  let r9 = rec_ok(validate_bk(wb4(wb4(build_valid_bk(r8, 0), 32, 0, 0, 0, 0), 36, 0, 0, 0, 1), 0, 128), 9) in
  rec_ok(validate_bk(wb4(wb4(build_valid_bk(r9, 0), 32, 128, 0, 0, 0), 36, 0, 0, 0, 0), 0, 128), 10);

// Batch 2: length, hdr_size, magic, version errors (11..21)
fn run_batch2(s:ints) -> ints =
  let r11 = rec_err(validate_bk(build_valid_bk(s, 0), 0, 0), 11, 1) in
  let r12 = rec_err(validate_bk(build_valid_bk(r11, 0), 0, 64), 12, 1) in
  let r13 = rec_err(validate_bk(build_valid_bk(r12, 0), 0, 127), 13, 1) in
  let r14 = rec_err(validate_bk(build_valid_bk(r13, 0), 0, 16777217), 14, 1) in
  let r15 = rec_err(validate_bk(wbe32(build_valid_bk(r14, 0), 0, 0), 0, 128), 15, 2) in
  let r16 = rec_err(validate_bk(wbe32(build_valid_bk(r15, 0), 0, 111), 0, 128), 16, 2) in
  let r17 = rec_err(validate_bk(wbe32(build_valid_bk(r16, 0), 0, 128), 0, 128), 17, 2) in
  let r18 = rec_err(validate_bk(wb1(build_valid_bk(r17, 0), 0, 128), 0, 128), 18, 2) in
  let r19 = rec_err(validate_bk(wbe16(build_valid_bk(r18, 0), 4, 17002), 0, 128), 19, 3) in
  let r20 = rec_err(validate_bk(wb2(build_valid_bk(r19, 0), 4, 66, 75), 0, 128), 20, 3) in
  rec_err(validate_bk(wbe16(build_valid_bk(r20, 0), 6, 0), 0, 128), 21, 4);

// Batch 3: version, ng_id, num_files, size errors (22..32)
fn run_batch3(s:ints) -> ints =
  let r22 = rec_err(validate_bk(wbe16(build_valid_bk(s, 0), 6, 2), 0, 128), 22, 4) in
  let r23 = rec_err(validate_bk(wb4(build_valid_bk(r22, 0), 8, 0, 0, 0, 0), 0, 128), 23, 5) in
  let r24 = rec_err(validate_bk(wbe32(build_valid_bk(r23, 0), 12, 0), 0, 128), 24, 6) in
  let r25 = rec_err(validate_bk(wbe32(build_valid_bk(r24, 0), 12, 1025), 0, 128), 25, 6) in
  let r26 = rec_err(validate_bk(wb1(build_valid_bk(r25, 0), 12, 128), 0, 128), 26, 6) in
  let r27 = rec_err(validate_bk(wbe32(build_valid_bk(r26, 0), 16, 0), 0, 128), 27, 7) in
  let r28 = rec_err(validate_bk(wb1(build_valid_bk(r27, 0), 16, 128), 0, 128), 28, 7) in
  let r29 = rec_err(validate_bk(wb1(build_valid_bk(r28, 0), 16, 255), 0, 128), 29, 7) in
  let r30 = rec_err(validate_bk(wb1(build_valid_bk(r29, 0), 28, 128), 0, 128), 30, 8) in
  let r31 = rec_err(validate_bk(wb1(build_valid_bk(r30, 0), 28, 255), 0, 128), 31, 8) in
  rec_err(validate_bk(wbe32(build_valid_bk(r31, 0), 28, 4095), 0, 128), 32, 8);

// Batch 4: total_size, title_id, reserved padding errors (33..43)
fn run_batch4(s:ints) -> ints =
  let r33 = rec_err(validate_bk(wbe32(build_valid_bk(s, 0), 28, 0), 0, 128), 33, 8) in
  let r34 = rec_err(validate_bk(wb4(wb4(build_valid_bk(r33, 0), 32, 0, 0, 0, 0), 36, 0, 0, 0, 0), 0, 128), 34, 9) in
  let r35 = rec_err(validate_bk(wb1(build_valid_bk(r34, 0), 80, 1), 0, 128), 35, 10) in
  let r36 = rec_err(validate_bk(wb1(build_valid_bk(r35, 0), 95, 255), 0, 128), 36, 10) in
  let r37 = rec_err(validate_bk(wb1(build_valid_bk(r36, 0), 112, 16), 0, 128), 37, 10) in
  let r38 = rec_err(validate_bk(wb1(build_valid_bk(r37, 0), 127, 1), 0, 128), 38, 10) in
  let r39 = rec_err(validate_bk(wb1(build_valid_bk(r38, 0), 127, 128), 0, 128), 39, 10) in
  let r40 = rec_ok(validate_bk(wb1(build_valid_bk(r39, 0), 79, 255), 0, 128), 40) in
  let r41 = rec_ok(validate_bk(wbe32(wbe32(build_valid_bk(r40, 0), 16, 1), 28, 1073741824), 0, 128), 41) in
  let r42 = rec_ok(validate_bk(wb4(build_valid_bk(r41, 0), 12, 0, 0, 1, 0), 0, 128), 42) in
  rec_err(validate_bk(wbe32(build_valid_bk(r42, 0), 12, 2048), 0, 128), 43, 6);

fn finalize(s:ints, total:int) -> ints =
  let s0 = w(w(s, 7937, 0), 7939, 0) in
  let st = iterate(tally_step, total, s0, total) in
  let passed = r(st, 7937) in
  let all_ok = passed == total ? 1 : 0 in
  let s1 = w(w(w(st, 7936, all_ok), 7938, total), 7940, 1) in
  w(w(w(s1, 7941, 1), 7942, 1), 7943, 1464420609);

fn main(s:ints) -> ints =
  let s0 = zero_range(s, 7936, 64) in
  let s1 = run_batch1(s0) in
  let s2 = run_batch2(s1) in
  let s3 = run_batch3(s2) in
  let s4 = run_batch4(s3) in
  finalize(s4, 44);
