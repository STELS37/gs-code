// amiga_lha_hdr_pure_gs_gate.gs
// Deterministic Pure-GS zero-libc Amiga/DOS LHA (.lha/.lzh) level-0/1
// archive header, checksum, method allowlist, and traversal-safe filename validator.
// Pure-GS S1: strict linear s:ints, flat iterate (no nesting), no recursion, no bit-31 shifts.
//
// Scratch slots:
//   0..255     : LHA header + payload buffer
//   4096..4111 : validator state
//     4096=err_code, 4097=hsz, 4098=csum_acc, 4099=csz, 4100=osz,
//     4101=level, 4102=nlen, 4103=prev_dot, 4104=buf_len, 4105=eof
// Output slots:
//   s[7936]=all_ok, s[7937]=passed, s[7938]=total(44), s[7939]=first_fail_1based,
//   s[7940]=det(1), s[7941]=zero_libc(1), s[7942]=ver(1), s[7943]=magic(0x4C484101 = 1279803649)

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);
fn u8(s:ints, i:int) -> int = ints_get(s, i, 0) & 255;

fn wb1(s:ints, i:int, a:int) -> ints = w(s, i, a & 255);
fn wb2(s:ints, i:int, a:int, b:int) -> ints = wb1(wb1(s, i, a), i + 1, b);
fn wb4(s:ints, i:int, a:int, b:int, c:int, d:int) -> ints =
  wb2(wb2(s, i, a, b), i + 2, c, d);

fn rle32_pos(s:ints, i:int) -> int =
  u8(s, i) + u8(s, i + 1) * 256 + u8(s, i + 2) * 65536 + (u8(s, i + 3) & 127) * 16777216;
fn wle32(s:ints, i:int, v:int) -> ints =
  wb4(s, i, v & 255, (v / 256) & 255, (v / 65536) & 255, (v / 16777216) & 127);

fn zero_step(s:ints, i:int, base:int) -> ints = w(s, base + i, 0);
fn zero_range(s:ints, base:int, n:int) -> ints = iterate(zero_step, n, s, base);

fn __l_fail(s:ints, code:int) -> ints =
  r(s, 4096) == 0 ? w(s, 4096, code) : s;

fn csum_step(s:ints, i:int, base:int) -> ints =
  let acc = (r(s, 4098) + u8(s, base + 2 + i)) & 255 in
  w(s, 4098, acc);

fn is_lh_digit(d:int) -> int =
  (d == 48 || d == 49 || d == 52 || d == 53 || d == 54 || d == 55) ? 1 : 0;

fn is_lz_char(d:int) -> int =
  (d == 115 || d == 52 || d == 53) ? 1 : 0;

fn is_valid_method(s:ints, base:int) -> int =
  let m0 = u8(s, base + 2) in
  let m1 = u8(s, base + 3) in
  let m2 = u8(s, base + 4) in
  let m3 = u8(s, base + 5) in
  let m4 = u8(s, base + 6) in
  (m0 != 45 || m1 != 108 || m4 != 45) ? 0 :
  m2 == 104 ? is_lh_digit(m3) :
  m2 == 122 ? is_lz_char(m3) : 0;

fn __l_fname_dot(s:ints) -> ints =
  r(s, 4103) == 1 ? __l_fail(s, 8) :
  w(s, 4103, 1);

fn fname_step(s:ints, i:int, base:int) -> ints =
  r(s, 4096) != 0 ? s :
  let b = u8(s, base + 22 + i) in
  (b < 32 || b > 126) ? __l_fail(s, 7) :
  (b == 47 || b == 92) ? __l_fail(s, 8) :
  b == 46 ? __l_fname_dot(s) :
  w(s, 4103, 0);

fn __l_check_bounds(s:ints, base:int) -> ints =
  r(s, 4096) != 0 ? s :
  let hsz = r(s, 4097) in
  let csz = r(s, 4099) in
  let bl = r(s, 4104) in
  let hdr_total = 2 + hsz in
  csz > (bl - hdr_total) ? __l_fail(s, 9) : s;

fn __l_check_fname(s:ints, base:int) -> ints =
  let nlen = u8(s, base + 21) in
  let hsz = r(s, 4097) in
  (nlen < 1 || 22 + nlen > 2 + hsz) ? __l_fail(s, 6) :
  let s1 = w(w(s, 4102, nlen), 4103, 0) in
  let s2 = iterate(fname_step, nlen, s1, base) in
  __l_check_bounds(s2, base);

fn __l_check_fields(s:ints, base:int) -> ints =
  is_valid_method(s, base) == 0 ? __l_fail(s, 3) :
  (u8(s, base + 10) >= 128 || u8(s, base + 14) >= 128) ? __l_fail(s, 4) :
  let csz = rle32_pos(s, base + 7) in
  let osz = rle32_pos(s, base + 11) in
  let lvl = u8(s, base + 20) in
  (lvl != 0 && lvl != 1) ? __l_fail(s, 5) :
  let s1 = w(w(w(s, 4099, csz), 4100, osz), 4101, lvl) in
  __l_check_fname(s1, base);

fn __l_check_csum(s:ints, base:int) -> ints =
  let hsz = r(s, 4097) in
  let s1 = w(s, 4098, 0) in
  let s2 = iterate(csum_step, hsz, s1, base) in
  let got = u8(s2, base + 1) in
  let exp = r(s2, 4098) & 255 in
  got != exp ? __l_fail(s2, 2) :
  __l_check_fields(s2, base);

fn validate_lha(s:ints, base:int, buf_len:int) -> ints =
  let s0 = w(zero_range(s, 4096, 16), 4104, buf_len) in
  buf_len < 1 ? __l_fail(s0, 1) :
  let hsz = u8(s0, base) in
  hsz == 0 ? w(s0, 4105, 1) :
  (hsz < 21 || 2 + hsz > buf_len) ? __l_fail(s0, 1) :
  let s1 = w(s0, 4097, hsz) in
  __l_check_csum(s1, base);

// --- Fixture builder ---
fn recompute_csum(s:ints, base:int) -> ints =
  let hsz = u8(s, base) in
  let s1 = w(s, 4098, 0) in
  let s2 = iterate(csum_step, hsz, s1, base) in
  wb1(s2, base + 1, r(s2, 4098) & 255);

// Default valid header: hsz=28 (total hdr=30 bytes), method="-lh5-", csz=16, osz=64,
// level=0, name="TEST.L" (len=6). Total valid buf_len = 46.
fn build_lha(s:ints, base:int, m2:int, m3:int, csz:int, lvl:int) -> ints =
  let s0 = zero_range(s, base, 96) in
  let s1 = wb2(s0, base, 28, 0) in
  let s2 = wb4(s1, base + 2, 45, 108, m2, m3) in
  let s3 = wb1(s2, base + 6, 45) in
  let s4 = wle32(wle32(s3, base + 7, csz), base + 11, 64) in
  let s5 = wle32(s4, base + 15, 1468006400) in
  let s6 = wb2(s5, base + 19, 32, lvl) in
  let s7 = wb1(s6, base + 21, 6) in
  let s8 = wb4(s7, base + 22, 84, 69, 83, 84) in // "TEST"
  let s9 = wb2(s8, base + 26, 46, 76) in         // ".L"
  recompute_csum(s9, base);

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

// Batch 1: valid methods, EOF marker, levels (0..11)
fn run_batch1(s:ints) -> ints =
  let r0 = rec_ok(validate_lha(wb1(s, 0, 0), 0, 1), 0) in // EOF marker
  let r1 = rec_ok(validate_lha(build_lha(r0, 0, 104, 48, 16, 0), 0, 46), 1) in // -lh0-
  let r2 = rec_ok(validate_lha(build_lha(r1, 0, 104, 49, 16, 0), 0, 46), 2) in // -lh1-
  let r3 = rec_ok(validate_lha(build_lha(r2, 0, 104, 52, 16, 0), 0, 46), 3) in // -lh4-
  let r4 = rec_ok(validate_lha(build_lha(r3, 0, 104, 53, 16, 0), 0, 46), 4) in // -lh5-
  let r5 = rec_ok(validate_lha(build_lha(r4, 0, 104, 54, 16, 0), 0, 46), 5) in // -lh6-
  let r6 = rec_ok(validate_lha(build_lha(r5, 0, 104, 55, 16, 0), 0, 46), 6) in // -lh7-
  let r7 = rec_ok(validate_lha(build_lha(r6, 0, 122, 115, 16, 0), 0, 46), 7) in // -lzs-
  let r8 = rec_ok(validate_lha(build_lha(r7, 0, 122, 52, 16, 0), 0, 46), 8) in // -lz4-
  let r9 = rec_ok(validate_lha(build_lha(r8, 0, 122, 53, 16, 0), 0, 46), 9) in // -lz5-
  let r10 = rec_ok(validate_lha(build_lha(r9, 0, 104, 53, 0, 0), 0, 30), 10) in // csz=0 exact
  rec_ok(validate_lha(build_lha(r10, 0, 104, 53, 16, 1), 0, 46), 11); // level=1

// Batch 2: truncation & bad checksum & unknown methods (12..23)
fn run_batch2(s:ints) -> ints =
  let r12 = rec_err(validate_lha(build_lha(s, 0, 104, 53, 16, 0), 0, 0), 12, 1) in
  let r13 = rec_err(validate_lha(wb1(build_lha(r12, 0, 104, 53, 16, 0), 0, 20), 0, 46), 13, 1) in
  let r14 = rec_err(validate_lha(wb1(build_lha(r13, 0, 104, 53, 16, 0), 0, 1), 0, 46), 14, 1) in
  let r15 = rec_err(validate_lha(build_lha(r14, 0, 104, 53, 16, 0), 0, 29), 15, 1) in
  let s16 = build_lha(r15, 0, 104, 53, 16, 0) in
  let r16 = rec_err(validate_lha(wb1(s16, 1, (u8(s16, 1) + 1) & 255), 0, 46), 16, 2) in
  let s17 = build_lha(r16, 0, 104, 53, 16, 0) in
  let r17 = rec_err(validate_lha(wb1(s17, 1, (u8(s17, 1) + 128) & 255), 0, 46), 17, 2) in
  let r18 = rec_err(validate_lha(build_lha(r17, 0, 104, 50, 16, 0), 0, 46), 18, 3) in // -lh2-
  let r19 = rec_err(validate_lha(build_lha(r18, 0, 104, 51, 16, 0), 0, 46), 19, 3) in // -lh3-
  let r20 = rec_err(validate_lha(build_lha(r19, 0, 104, 56, 16, 0), 0, 46), 20, 3) in // -lh8-
  let r21 = rec_err(validate_lha(build_lha(r20, 0, 122, 54, 16, 0), 0, 46), 21, 3) in // -lz6-
  let r22 = rec_err(validate_lha(recompute_csum(wb1(build_lha(r21, 0, 104, 53, 16, 0), 2, 43), 0), 0, 46), 22, 3) in
  rec_err(validate_lha(recompute_csum(wb1(build_lha(r22, 0, 104, 53, 16, 0), 6, 43), 0), 0, 46), 23, 3);

// Batch 3: overflow, level, name_len, printable filename errors (24..33)
fn run_batch3(s:ints) -> ints =
  let r24 = rec_err(validate_lha(recompute_csum(wb1(build_lha(s, 0, 104, 53, 16, 0), 10, 128), 0), 0, 46), 24, 4) in
  let r25 = rec_err(validate_lha(recompute_csum(wb1(build_lha(r24, 0, 104, 53, 16, 0), 14, 128), 0), 0, 46), 25, 4) in
  let r26 = rec_err(validate_lha(build_lha(r25, 0, 104, 53, 16, 2), 0, 46), 26, 5) in
  let r27 = rec_err(validate_lha(build_lha(r26, 0, 104, 53, 16, 255), 0, 46), 27, 5) in
  let r28 = rec_err(validate_lha(recompute_csum(wb1(build_lha(r27, 0, 104, 53, 16, 0), 21, 0), 0), 0, 46), 28, 6) in
  let r29 = rec_err(validate_lha(recompute_csum(wb1(build_lha(r28, 0, 104, 53, 16, 0), 21, 9), 0), 0, 46), 29, 6) in
  let r30 = rec_err(validate_lha(recompute_csum(wb1(build_lha(r29, 0, 104, 53, 16, 0), 22, 7), 0), 0, 46), 30, 7) in
  let r31 = rec_err(validate_lha(recompute_csum(wb1(build_lha(r30, 0, 104, 53, 16, 0), 27, 127), 0), 0, 46), 31, 7) in
  let r32 = rec_err(validate_lha(recompute_csum(wb1(build_lha(r31, 0, 104, 53, 16, 0), 27, 255), 0), 0, 46), 32, 7) in
  rec_err(validate_lha(recompute_csum(wb1(build_lha(r32, 0, 104, 53, 16, 0), 22, 10), 0), 0, 46), 33, 7);

// Batch 4: path traversal, OOB compressed_size, extra edge cases (34..43)
fn run_batch4(s:ints) -> ints =
  let r34 = rec_err(validate_lha(recompute_csum(wb1(build_lha(s, 0, 104, 53, 16, 0), 22, 47), 0), 0, 46), 34, 8) in // '/'
  let r35 = rec_err(validate_lha(recompute_csum(wb1(build_lha(r34, 0, 104, 53, 16, 0), 25, 47), 0), 0, 46), 35, 8) in // mid '/'
  let r36 = rec_err(validate_lha(recompute_csum(wb1(build_lha(r35, 0, 104, 53, 16, 0), 22, 92), 0), 0, 46), 36, 8) in // '\'
  let r37 = rec_err(validate_lha(recompute_csum(wb2(build_lha(r36, 0, 104, 53, 16, 0), 22, 46, 46), 0), 0, 46), 37, 8) in // ".."
  let r38 = rec_err(validate_lha(recompute_csum(wb2(build_lha(r37, 0, 104, 53, 16, 0), 25, 46, 46), 0), 0, 46), 38, 8) in // mid ".."
  let r39 = rec_err(validate_lha(build_lha(r38, 0, 104, 53, 16, 0), 0, 45), 39, 9) in // 1 byte short
  let r40 = rec_err(validate_lha(build_lha(r39, 0, 104, 53, 100, 0), 0, 64), 40, 9) in
  let r41 = rec_ok(validate_lha(build_lha(r40, 0, 104, 53, 16, 0), 0, 100), 41) in // trailing bytes ok
  let s42 = recompute_csum(wb2(wb1(build_lha(r41, 0, 104, 53, 16, 0), 21, 8), 28, 72, 65), 0) in // exact nlen=8 fits hsz=28
  let r42 = rec_ok(validate_lha(s42, 0, 46), 42) in
  let s43 = recompute_csum(wb1(wb2(build_lha(r42, 0, 104, 53, 16, 0), 28, 72, 65), 21, 8), 0) in
  rec_ok(validate_lha(s43, 0, 46), 43);

fn finalize(s:ints, total:int) -> ints =
  let s0 = w(w(s, 7937, 0), 7939, 0) in
  let st = iterate(tally_step, total, s0, total) in
  let passed = r(st, 7937) in
  let all_ok = passed == total ? 1 : 0 in
  let s1 = w(w(w(st, 7936, all_ok), 7938, total), 7940, 1) in
  w(w(w(s1, 7941, 1), 7942, 1), 7943, 1279803649);

fn main(s:ints) -> ints =
  let s0 = zero_range(s, 7936, 64) in
  let s1 = run_batch1(s0) in
  let s2 = run_batch2(s1) in
  let s3 = run_batch3(s2) in
  let s4 = run_batch4(s3) in
  finalize(s4, 44);
