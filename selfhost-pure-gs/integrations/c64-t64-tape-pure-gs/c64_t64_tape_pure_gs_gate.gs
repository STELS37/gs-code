// c64_t64_tape_pure_gs_gate.gs
// Deterministic Pure-GS zero-libc Commodore 64 .t64 tape container
// 64-byte header & 32-byte directory entry table validator.
// Pure-GS S1: strict linear s:ints, flat iterate (no nesting), no recursion, no bit-31 shifts.
//
// Scratch slots:
//   0..2047    : .t64 container buffer (up to 2KB in self-tests)
//   4096..4111 : validator state (4096=err_code, 4097=version, 4098=max_entries,
//                4099=used_entries, 4100=data_start, 4101=buf_len, 4102=validated_entries)
// Output slots:
//   s[7936]=all_ok, s[7937]=passed, s[7938]=total(44), s[7939]=first_fail_1based,
//   s[7940]=det(1), s[7941]=zero_libc(1), s[7942]=ver(1), s[7943]=magic(0x54363401 = 1412838401)

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);
fn u8(s:ints, i:int) -> int = ints_get(s, i, 0) & 255;

fn wb1(s:ints, i:int, a:int) -> ints = w(s, i, a & 255);
fn wb2(s:ints, i:int, a:int, b:int) -> ints = wb1(wb1(s, i, a), i + 1, b);
fn wb4(s:ints, i:int, a:int, b:int, c:int, d:int) -> ints =
  wb2(wb2(s, i, a, b), i + 2, c, d);

fn rle16(s:ints, i:int) -> int = u8(s, i) + u8(s, i + 1) * 256;
fn wle16(s:ints, i:int, v:int) -> ints = wb2(s, i, v & 255, (v / 256) & 255);

fn rle32_pos(s:ints, i:int) -> int =
  u8(s, i) + u8(s, i + 1) * 256 + u8(s, i + 2) * 65536 + (u8(s, i + 3) & 127) * 16777216;
fn wle32(s:ints, i:int, v:int) -> ints =
  wb4(s, i, v & 255, (v / 256) & 255, (v / 65536) & 255, (v / 16777216) & 127);

fn zero_step(s:ints, i:int, base:int) -> ints = w(s, base + i, 0);
fn zero_range(s:ints, base:int, n:int) -> ints = iterate(zero_step, n, s, base);

fn __l_fail(s:ints, code:int) -> ints =
  r(s, 4096) == 0 ? w(s, 4096, code) : s;

fn is_ascii_or_nul(b:int) -> int =
  (b == 0 || (b >= 32 && b <= 126)) ? 1 : 0;

fn sig_step(s:ints, i:int, base:int) -> ints =
  r(s, 4096) != 0 ? s :
  is_ascii_or_nul(u8(s, base + i)) == 0 ? __l_fail(s, 2) : s;

fn cname_step(s:ints, i:int, base:int) -> ints =
  r(s, 4096) != 0 ? s :
  is_ascii_or_nul(u8(s, base + 40 + i)) == 0 ? __l_fail(s, 6) : s;

fn ename_step(s:ints, i:int, off:int) -> ints =
  r(s, 4096) != 0 ? s :
  is_ascii_or_nul(u8(s, off + 16 + i)) == 0 ? __l_fail(s, 10) : s;

fn __l_check_entry_name(s:ints, off:int) -> ints =
  iterate(ename_step, 16, s, off);

fn entry_step(s:ints, i:int, base:int) -> ints =
  r(s, 4096) != 0 ? s :
  let off = base + 64 + i * 32 in
  let et = u8(s, off) in
  et != 1 ? __l_fail(s, 7) :
  let sa = rle16(s, off + 2) in
  let ea = rle16(s, off + 4) in
  ea <= sa ? __l_fail(s, 8) :
  u8(s, off + 11) >= 128 ? __l_fail(s, 9) :
  let foff = rle32_pos(s, off + 8) in
  let ds = r(s, 4100) in
  let bl = r(s, 4101) in
  let plen = ea - sa in
  foff < ds ? __l_fail(s, 9) :
  plen > (bl - foff) ? __l_fail(s, 9) :
  let s1 = w(s, 4102, r(s, 4102) + 1) in
  s1;

fn __l_walk_entry_names(s:ints, base:int, used:int) -> ints =
  // Flat 16-byte filename scan across first 16 entries max via single pass using (i / 16, i % 16)
  r(s, 4096) != 0 ? s :
  iterate(ename_flat_step, used * 16, s, base);

fn ename_flat_step(s:ints, i:int, base:int) -> ints =
  r(s, 4096) != 0 ? s :
  let eidx = i / 16 in
  let cidx = i - eidx * 16 in
  let off = base + 64 + eidx * 32 + 16 + cidx in
  is_ascii_or_nul(u8(s, off)) == 0 ? __l_fail(s, 10) : s;

fn __l_walk_entries(s:ints, base:int) -> ints =
  r(s, 4096) != 0 ? s :
  let used = r(s, 4099) in
  let s1 = iterate(entry_step, used, s, base) in
  __l_walk_entry_names(s1, base, used);

fn __l_check_counts(s:ints, base:int) -> ints =
  r(s, 4096) != 0 ? s :
  let ver = rle16(s, base + 32) in
  (ver != 256 && ver != 257) ? __l_fail(s, 3) :
  let mx = rle16(s, base + 34) in
  (mx < 1 || mx > 256) ? __l_fail(s, 4) :
  let used = rle16(s, base + 36) in
  (used < 1 || used > mx) ? __l_fail(s, 5) :
  let ds = 64 + mx * 32 in
  let bl = r(s, 4101) in
  bl < ds ? __l_fail(s, 1) :
  let s1 = w(w(w(w(s, 4097, ver), 4098, mx), 4099, used), 4100, ds) in
  let s2 = iterate(cname_step, 24, s1, base) in
  __l_walk_entries(s2, base);

fn __l_check_sig(s:ints, base:int) -> ints =
  let c0 = u8(s, base + 0) in
  let c1 = u8(s, base + 1) in
  let c2 = u8(s, base + 2) in
  (c0 != 67 || c1 != 54 || c2 != 52) ? __l_fail(s, 2) :
  let s1 = iterate(sig_step, 32, s, base) in
  __l_check_counts(s1, base);

fn validate_t64(s:ints, base:int, buf_len:int) -> ints =
  let s0 = w(zero_range(s, 4096, 16), 4101, buf_len) in
  (buf_len < 64 || buf_len > 16777216) ? __l_fail(s0, 1) :
  __l_check_sig(s0, base);

// --- Test fixture builders ---
fn write_entry(s:ints, base:int, idx:int, et:int, sa:int, ea:int, foff:int) -> ints =
  let off = base + 64 + idx * 32 in
  let s0 = zero_range(s, off, 32) in
  let s1 = wb2(s0, off, et, 130) in               // entry_type, c64_type=0x82 (PRG)
  let s2 = wle16(wle16(s1, off + 2, sa), off + 4, ea) in
  let s3 = wle32(s2, off + 8, foff) in
  wb4(s3, off + 16, 71, 65, 77, 69);              // "GAME"

fn build_valid_t64(s:ints, base:int, ver:int, mx:int, used:int) -> ints =
  let s0 = zero_range(s, base, 256) in
  let s1 = wb4(s0, base, 67, 54, 52, 32) in       // "C64 "
  let s2 = wb4(s1, base + 4, 116, 97, 112, 101) in // "tape"
  let s3 = wle16(s2, base + 32, ver) in
  let s4 = wle16(wle16(s3, base + 34, mx), base + 36, used) in
  let s5 = wb4(s4, base + 40, 84, 69, 83, 84) in  // "TEST"
  let ds = 64 + mx * 32 in
  write_entry(s5, base, 0, 1, 2049, 2149, ds);

// --- Self-test harness ---
fn rec_ok(s:ints, idx:int) -> ints =
  w(s, 7944 + idx, r(s, 4096) == 0 ? 1 : 0);

fn rec_err(s:ints, idx:int, exp:int) -> ints =
  w(s, 7944 + idx, r(s, 4096) == exp ? 1 : 0);

fn tally_step(s:ints, i:int, total:int) -> ints =
  let ok = r(s, 7944 + i) in
  let p = r(s, 7937) in
  let ff = r(s, 7939) in
  let np = ok == 1 ? p + 1 : p in
  let nff = (ok == 0 && ff == 0) ? (i + 1) : ff in
  w(w(s, 7937, np), 7939, nff);

// Batch 1: valid cases (0..10)
fn run_batch1(s:ints) -> ints =
  let r0 = rec_ok(validate_t64(build_valid_t64(s, 0, 256, 1, 1), 0, 196), 0) in
  let r1 = rec_ok(validate_t64(build_valid_t64(r0, 0, 257, 1, 1), 0, 196), 1) in
  let r2 = rec_ok(validate_t64(build_valid_t64(r1, 0, 256, 1, 1), 0, 512), 2) in
  let s3 = write_entry(build_valid_t64(r2, 0, 256, 2, 2), 0, 1, 1, 2049, 2059, 228) in
  let r3 = rec_ok(validate_t64(s3, 0, 238), 3) in
  let s4 = write_entry(build_valid_t64(r3, 0, 257, 2, 1), 0, 0, 1, 2049, 2050, 128) in
  let r4 = rec_ok(validate_t64(s4, 0, 129), 4) in
  let s5 = write_entry(build_valid_t64(r4, 0, 256, 1, 1), 0, 0, 1, 0, 65535, 96) in
  let r5 = rec_ok(validate_t64(s5, 0, 65631), 5) in
  let s6 = wb4(build_valid_t64(r5, 0, 256, 1, 1), 0, 67, 54, 52, 83) in // "C64S"
  let r6 = rec_ok(validate_t64(s6, 0, 196), 6) in
  let s7 = wb1(build_valid_t64(r6, 0, 256, 1, 1), 3, 0) in // "C64\0"
  let r7 = rec_ok(validate_t64(s7, 0, 196), 7) in
  let s8 = wb1(build_valid_t64(r7, 0, 256, 1, 1), 40, 32) in // space in name
  let r8 = rec_ok(validate_t64(s8, 0, 196), 8) in
  let s9 = wb1(build_valid_t64(r8, 0, 256, 1, 1), 80, 32) in // space in entry name
  let r9 = rec_ok(validate_t64(s9, 0, 196), 9) in
  let s10 = wb1(build_valid_t64(r9, 0, 256, 1, 1), 63, 126) in // '~' at end of cname
  rec_ok(validate_t64(s10, 0, 196), 10);

// Batch 2: buf_len, signature, version errors (11..21)
fn run_batch2(s:ints) -> ints =
  let r11 = rec_err(validate_t64(build_valid_t64(s, 0, 256, 1, 1), 0, 0), 11, 1) in
  let r12 = rec_err(validate_t64(build_valid_t64(r11, 0, 256, 1, 1), 0, 63), 12, 1) in
  let r13 = rec_err(validate_t64(build_valid_t64(r12, 0, 256, 1, 1), 0, 95), 13, 1) in
  let r14 = rec_err(validate_t64(build_valid_t64(r13, 0, 256, 1, 1), 0, 16777217), 14, 1) in
  let r15 = rec_err(validate_t64(wb1(build_valid_t64(r14, 0, 256, 1, 1), 0, 68), 0, 196), 15, 2) in
  let r16 = rec_err(validate_t64(wb1(build_valid_t64(r15, 0, 256, 1, 1), 1, 55), 0, 196), 16, 2) in
  let r17 = rec_err(validate_t64(wb1(build_valid_t64(r16, 0, 256, 1, 1), 2, 53), 0, 196), 17, 2) in
  let r18 = rec_err(validate_t64(wb1(build_valid_t64(r17, 0, 256, 1, 1), 10, 7), 0, 196), 18, 2) in
  let r19 = rec_err(validate_t64(wb1(build_valid_t64(r18, 0, 256, 1, 1), 31, 255), 0, 196), 19, 2) in
  let r20 = rec_err(validate_t64(wle16(build_valid_t64(r19, 0, 256, 1, 1), 32, 255), 0, 196), 20, 3) in
  rec_err(validate_t64(wle16(build_valid_t64(r20, 0, 256, 1, 1), 32, 258), 0, 196), 21, 3);

// Batch 3: max_entries, used_entries, container_name, entry_type errors (22..32)
fn run_batch3(s:ints) -> ints =
  let r22 = rec_err(validate_t64(wle16(build_valid_t64(s, 0, 256, 1, 1), 32, 0), 0, 196), 22, 3) in
  let r23 = rec_err(validate_t64(wle16(build_valid_t64(r22, 0, 256, 1, 1), 34, 0), 0, 196), 23, 4) in
  let r24 = rec_err(validate_t64(wle16(build_valid_t64(r23, 0, 256, 1, 1), 34, 257), 0, 196), 24, 4) in
  let r25 = rec_err(validate_t64(wle16(build_valid_t64(r24, 0, 256, 1, 1), 34, 1000), 0, 196), 25, 4) in
  let r26 = rec_err(validate_t64(wle16(build_valid_t64(r25, 0, 256, 1, 1), 36, 0), 0, 196), 26, 5) in
  let r27 = rec_err(validate_t64(wle16(build_valid_t64(r26, 0, 256, 1, 1), 36, 2), 0, 196), 27, 5) in
  let r28 = rec_err(validate_t64(wb1(build_valid_t64(r27, 0, 256, 1, 1), 40, 1), 0, 196), 28, 6) in
  let r29 = rec_err(validate_t64(wb1(build_valid_t64(r28, 0, 256, 1, 1), 63, 127), 0, 196), 29, 6) in
  let r30 = rec_err(validate_t64(wb1(build_valid_t64(r29, 0, 256, 1, 1), 64, 0), 0, 196), 30, 7) in
  let r31 = rec_err(validate_t64(wb1(build_valid_t64(r30, 0, 256, 1, 1), 64, 2), 0, 196), 31, 7) in
  let s32 = write_entry(build_valid_t64(r31, 0, 256, 2, 2), 0, 1, 0, 2049, 2059, 128) in
  rec_err(validate_t64(s32, 0, 256), 32, 7);

// Batch 4: address range, file_offset, payload bounds, entry filename errors (33..43)
fn run_batch4(s:ints) -> ints =
  let s33 = write_entry(build_valid_t64(s, 0, 256, 1, 1), 0, 0, 1, 2049, 2049, 96) in
  let r33 = rec_err(validate_t64(s33, 0, 196), 33, 8) in
  let s34 = write_entry(build_valid_t64(r33, 0, 256, 1, 1), 0, 0, 1, 2050, 2049, 96) in
  let r34 = rec_err(validate_t64(s34, 0, 196), 34, 8) in
  let s35 = write_entry(build_valid_t64(r34, 0, 256, 1, 1), 0, 0, 1, 2049, 2149, 95) in
  let r35 = rec_err(validate_t64(s35, 0, 196), 35, 9) in
  let s36 = write_entry(build_valid_t64(r35, 0, 256, 1, 1), 0, 0, 1, 2049, 2149, 0) in
  let r36 = rec_err(validate_t64(s36, 0, 196), 36, 9) in
  let s37 = wb1(build_valid_t64(r36, 0, 256, 1, 1), 75, 128) in
  let r37 = rec_err(validate_t64(s37, 0, 196), 37, 9) in
  let r38 = rec_err(validate_t64(build_valid_t64(r37, 0, 256, 1, 1), 0, 195), 38, 9) in
  let s39 = write_entry(build_valid_t64(r38, 0, 256, 2, 2), 0, 1, 1, 2049, 2200, 128) in
  let r39 = rec_err(validate_t64(s39, 0, 256), 39, 9) in
  let r40 = rec_err(validate_t64(wb1(build_valid_t64(r39, 0, 256, 1, 1), 80, 10), 0, 196), 40, 10) in
  let r41 = rec_err(validate_t64(wb1(build_valid_t64(r40, 0, 256, 1, 1), 95, 255), 0, 196), 41, 10) in
  let s42 = wb1(build_valid_t64(r41, 0, 256, 1, 1), 65, 255) in // any c64_type allowed
  let r42 = rec_ok(validate_t64(s42, 0, 196), 42) in
  let s43 = write_entry(build_valid_t64(r42, 0, 256, 1, 1), 0, 0, 1, 2049, 2149, 96) in
  rec_ok(validate_t64(s43, 0, 196), 43);

fn finalize(s:ints, total:int) -> ints =
  let s0 = w(w(s, 7937, 0), 7939, 0) in
  let st = iterate(tally_step, total, s0, total) in
  let passed = r(st, 7937) in
  let all_ok = passed == total ? 1 : 0 in
  let s1 = w(w(w(st, 7936, all_ok), 7938, total), 7940, 1) in
  w(w(w(s1, 7941, 1), 7942, 1), 7943, 1412838401);

fn main(s:ints) -> ints =
  let s0 = zero_range(s, 7936, 64) in
  let s1 = run_batch1(s0) in
  let s2 = run_batch2(s1) in
  let s3 = run_batch3(s2) in
  let s4 = run_batch4(s3) in
  finalize(s4, 44);
