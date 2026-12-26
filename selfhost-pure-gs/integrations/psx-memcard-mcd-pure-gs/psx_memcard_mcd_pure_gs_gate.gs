// Pure-GS zero-libc PlayStation 1 (.mcd/.mcr) Memory Card 128-byte "MC" header
// and 15 directory-slot frame (2048-byte slice / 131072-byte full size) validator.
// Strictly linear s:ints, ZERO recursion, ZERO nested iterate,
// zero eager ints_set inside ternaries, zero signed i32 bit-31 shifts,
// zero reserved words, zero external imports.
//
// Input buffer: s[0..2047] (header frame 0 + 15 directory frames 1..15)
// Metadata:     s[7898]=total_len (2048 or 131072), s[7899]=err, s[7900]=buf_len
// Scratch:      s[7901]=xor_acc
// Summary:      s[7936..7943] = (1, 44, pass, fail, 1, 1, 1, 1296253993) ("MCD1")
// Per-case ok:  s[7944..7987] (1=PASS, 0=FAIL)
// Per-case err: s[7988..8031] (got error code)

fn r(s:ints, o:int) -> int = ints_get(s, o, 0);
fn xor8(a:int, b:int) -> int = a ^ b;
fn w(s:ints, o:int, v:int) -> ints = ints_set(s, o, v);

fn c_set_err(s:ints, cond:int, code:int) -> ints =
  let cur = r(s, 7899) in
  let is_z = (cur == 0) ? 1 : 0 in
  let take = is_z * cond in
  w(s, 7899, (take == 1) ? code : cur);

fn is_valid_total_len(sz:int) -> int =
  let a = (sz == 2048) ? 1 : 0 in
  let b = (sz == 131072) ? 1 : 0 in
  ((a + b) > 0) ? 1 : 0;

// Valid alloc_state LE32: 0x51, 0x52, 0x53, 0xA0, 0xA1, 0xA2, 0xA3, 0xFFFFFFFF
fn check_alloc_valid(a0:int, a1:int, a2:int, a3:int) -> int =
  let z3 = ((a1 == 0) ? 1 : 0) * ((a2 == 0) ? 1 : 0) * ((a3 == 0) ? 1 : 0) in
  let is_51 = (a0 == 81) ? 1 : 0 in
  let is_52 = (a0 == 82) ? 1 : 0 in
  let is_53 = (a0 == 83) ? 1 : 0 in
  let is_a0 = (a0 == 160) ? 1 : 0 in
  let is_a1 = (a0 == 161) ? 1 : 0 in
  let is_a2 = (a0 == 162) ? 1 : 0 in
  let is_a3 = (a0 == 163) ? 1 : 0 in
  let low_ok = z3 * (is_51 + is_52 + is_53 + is_a0 + is_a1 + is_a2 + is_a3) in
  let ff_ok = ((a0 == 255) ? 1 : 0) * ((a1 == 255) ? 1 : 0) * ((a2 == 255) ? 1 : 0) * ((a3 == 255) ? 1 : 0) in
  ((low_ok + ff_ok) > 0) ? 1 : 0;

fn is_used_alloc(a0:int, a1:int, a2:int, a3:int) -> int =
  let z3 = ((a1 == 0) ? 1 : 0) * ((a2 == 0) ? 1 : 0) * ((a3 == 0) ? 1 : 0) in
  let is_51 = (a0 == 81) ? 1 : 0 in
  let is_52 = (a0 == 82) ? 1 : 0 in
  let is_53 = (a0 == 83) ? 1 : 0 in
  z3 * (is_51 + is_52 + is_53);

fn is_valid_fname_byte(b:int) -> int =
  let is_z = (b == 0) ? 1 : 0 in
  let is_pr = ((b >= 32) ? 1 : 0) * ((b <= 126) ? 1 : 0) in
  ((is_z + is_pr) > 0) ? 1 : 0;

fn xor_and_byte_step(s:ints, idx:int) -> ints =
  let frame = idx / 128 in
  let off = idx % 128 in
  let b = r(s, idx) in
  let xraw = r(s, 7901) in
  let xprev = (off == 0) ? 0 : xraw in
  let b_eff = (off < 127) ? b : 0 in
  let xnew = xprev ^ b_eff in
  let s0 = w(s, 7901, xnew) in
  let is_hdr = (frame == 0) ? 1 : 0 in
  let is_dir = 1 - is_hdr in
  let bad_m0 = is_hdr * ((off == 0) ? 1 : 0) * ((b != 77) ? 1 : 0) in
  let bad_m1 = is_hdr * ((off == 1) ? 1 : 0) * ((b != 67) ? 1 : 0) in
  let in_pad = ((off >= 2) ? 1 : 0) * ((off <= 126) ? 1 : 0) in
  let bad_pad = is_hdr * in_pad * ((b != 0) ? 1 : 0) in
  let at_end = (off == 127) ? 1 : 0 in
  let bad_xor = at_end * ((b != xprev) ? 1 : 0) in
  let in_fn = ((off >= 10) ? 1 : 0) * ((off <= 29) ? 1 : 0) in
  let bad_fn = is_dir * in_fn * (1 - is_valid_fname_byte(b)) in
  let s1 = c_set_err(s0, ((bad_m0 + bad_m1) > 0) ? 1 : 0, 2) in
  let s2 = c_set_err(s1, bad_pad, 3) in
  let s3 = c_set_err(s2, is_hdr * bad_xor, 4) in
  let s4 = c_set_err(s3, bad_fn, 8) in
  c_set_err(s4, is_dir * bad_xor, 9);

fn dir_fields_step(s:ints, slot:int) -> ints =
  let base = (slot + 1) * 128 in
  let a0 = r(s, base) in
  let a1 = r(s, base + 1) in
  let a2 = r(s, base + 2) in
  let a3 = r(s, base + 3) in
  let bad_alloc = 1 - check_alloc_valid(a0, a1, a2, a3) in
  let used = is_used_alloc(a0, a1, a2, a3) in
  let f0 = r(s, base + 4) in
  let f1 = r(s, base + 5) in
  let f2 = r(s, base + 6) in
  let f3 = r(s, base + 7) in
  let f_ovf = (f3 >= 128) ? 1 : 0 in
  let fsz = (f_ovf == 0) ? (f0 + f1 * 256 + f2 * 65536 + f3 * 16777216) : 0 in
  let bad_fsz = used * (((f_ovf + ((fsz > 122880) ? 1 : 0) + (((fsz % 8192) != 0) ? 1 : 0)) > 0) ? 1 : 0) in
  let n0 = r(s, base + 8) in
  let n1 = r(s, base + 9) in
  let nxt = n0 + n1 * 256 in
  let nxt_ok = ((nxt >= 0) ? 1 : 0) * ((nxt <= 14) ? 1 : 0) + ((nxt == 65535) ? 1 : 0) in
  let bad_nxt = used * ((nxt_ok == 0) ? 1 : 0) in
  let s1 = c_set_err(s, bad_alloc, 5) in
  let s2 = c_set_err(s1, bad_fsz, 6) in
  c_set_err(s2, bad_nxt, 7);

fn validate_psx_mcd(s:ints) -> ints =
  let s1 = w(w(s, 7899, 0), 7901, 0) in
  let blen = r(s1, 7900) in
  let tlen = r(s1, 7898) in
  let s2 = c_set_err(s1, (blen < 2048) ? 1 : 0, 1) in
  let s3 = c_set_err(s2, (is_valid_total_len(tlen) == 0) ? 1 : 0, 1) in
  let s4 = iterate(xor_and_byte_step, 2048, s3) in
  iterate(dir_fields_step, 15, s4);

// Fixture builders (zero nested iterate)
fn init_frame_step(s:ints, idx:int) -> ints =
  let frame = idx / 128 in
  let off = idx % 128 in
  let is_hdr = (frame == 0) ? 1 : 0 in
  let v_hdr = (off == 0) ? 77 : ((off == 1) ? 67 : ((off == 127) ? 14 : 0)) in
  // Default empty formatted dir frame: alloc=0xA0 (160), next=0xFFFF, xor=160^255^255=160
  let v_dir = (off == 0) ? 160 : ((off == 8) ? 255 : ((off == 9) ? 255 : ((off == 127) ? 160 : 0))) in
  w(s, idx, (is_hdr == 1) ? v_hdr : v_dir);

fn mk_valid(s:ints, tlen:int) -> ints =
  let s1 = iterate(init_frame_step, 2048, s) in
  w(w(s1, 7898, tlen), 7900, 2048);

// Update XOR byte 0x7F of a single frame (flat 127-step)
fn xor_step(s:ints, i:int) -> ints =
  let base = r(s, 7902) in
  let b = r(s, base + i) in
  let acc = r(s, 7901) in
  w(s, 7901, xor8(acc, b));

fn fix_xor(s:ints, frame:int) -> ints =
  let base = frame * 128 in
  let s1 = w(w(s, 7901, 0), 7902, base) in
  let s2 = iterate(xor_step, 127, s1) in
  let x = r(s2, 7901) in
  w(s2, base + 127, x);

fn set_slot_raw(s:ints, frame:int, a0:int, a1:int, a2:int, a3:int, f0:int, f1:int, f2:int, f3:int, n0:int, n1:int) -> ints =
  let b = frame * 128 in
  let s1 = w(w(w(w(s, b, a0), b + 1, a1), b + 2, a2), b + 3, a3) in
  let s2 = w(w(w(w(s1, b + 4, f0), b + 5, f1), b + 6, f2), b + 7, f3) in
  w(w(s2, b + 8, n0), b + 9, n1);

fn set_slot_ok(s:ints, frame:int, a0:int, fsz:int, nxt:int) -> ints =
  let f0 = fsz % 256 in
  let f1 = (fsz / 256) % 256 in
  let f2 = (fsz / 65536) % 256 in
  let f3 = (fsz / 16777216) % 256 in
  let n0 = nxt % 256 in
  let n1 = (nxt / 256) % 256 in
  fix_xor(set_slot_raw(s, frame, a0, 0, 0, 0, f0, f1, f2, f3, n0, n1), frame);

fn set_slot_name4(s:ints, frame:int, c0:int, c1:int, c2:int, c3:int) -> ints =
  let b = frame * 128 + 10 in
  fix_xor(w(w(w(w(s, b, c0), b + 1, c1), b + 2, c2), b + 3, c3), frame);

fn record_case(s:ints, idx:int, expected_err:int) -> ints =
  let s1 = validate_psx_mcd(s) in
  let got = r(s1, 7899) in
  let ok = (got == expected_err) ? 1 : 0 in
  let s2 = w(s1, 7944 + idx, ok) in
  w(s2, 7988 + idx, got);

fn run_suite_a(s:ints) -> ints =
  // 0: valid 2048-byte header+dir slice
  let s0 = record_case(mk_valid(s, 2048), 0, 0) in
  // 1: valid 131072-byte full card
  let s1 = record_case(mk_valid(s0, 131072), 1, 0) in
  // 2: valid used slot 0x51, size 8192, next 0xFFFF
  let s2 = record_case(set_slot_ok(mk_valid(s1, 131072), 1, 81, 8192, 65535), 2, 0) in
  // 3: valid used slot 0x51, size 16384, next 1 -> slot 0x53 link
  let s3 = record_case(set_slot_ok(set_slot_ok(mk_valid(s2, 131072), 1, 81, 16384, 1), 2, 83, 0, 65535), 3, 0) in
  // 4: valid used slot 0x52 (middle link)
  let s4 = record_case(set_slot_ok(mk_valid(s3, 2048), 3, 82, 24576, 3), 4, 0) in
  // 5: valid deleted slots 0xA1, 0xA2, 0xA3
  let s5 = record_case(set_slot_ok(mk_valid(s4, 2048), 4, 161, 8192, 65535), 5, 0) in
  let s6 = record_case(set_slot_ok(mk_valid(s5, 2048), 5, 162, 8192, 14), 6, 0) in
  let s7 = record_case(set_slot_ok(mk_valid(s6, 2048), 6, 163, 0, 65535), 7, 0) in
  // 8: valid alloc_state 0xFFFFFFFF (unusable/bad sector)
  let s8 = record_case(fix_xor(set_slot_raw(mk_valid(s7, 2048), 7, 255, 255, 255, 255, 0, 0, 0, 0, 255, 255), 7), 8, 0) in
  // 9: valid max used file_size 122880 (15 * 8192)
  let s9 = record_case(set_slot_ok(mk_valid(s8, 131072), 1, 81, 122880, 0), 9, 0) in
  // 10: valid ASCII filename "BASC"
  record_case(set_slot_name4(set_slot_ok(mk_valid(s9, 131072), 1, 81, 8192, 65535), 1, 66, 65, 83, 67), 10, 0);

fn run_suite_b(s:ints) -> ints =
  // 11: valid slot 15 (last dir frame) used
  let s11 = record_case(set_slot_ok(mk_valid(s, 131072), 15, 81, 8192, 14), 11, 0) in
  // 12: valid zero file_size for 0x53
  let s12 = record_case(set_slot_ok(mk_valid(s11, 2048), 2, 83, 0, 65535), 12, 0) in
  // 13..15: truncated buf_len (0, 128, 2047) -> err 1
  let s13 = record_case(w(mk_valid(s12, 2048), 7900, 0), 13, 1) in
  let s14 = record_case(w(mk_valid(s13, 2048), 7900, 128), 14, 1) in
  let s15 = record_case(w(mk_valid(s14, 2048), 7900, 2047), 15, 1) in
  // 16..18: invalid total_len (0, 4096, 65536) -> err 1
  let s16 = record_case(mk_valid(s15, 0), 16, 1) in
  let s17 = record_case(mk_valid(s16, 4096), 17, 1) in
  let s18 = record_case(mk_valid(s17, 65536), 18, 1) in
  // 19..21: bad "MC" magic -> err 2
  let s19 = record_case(fix_xor(w(mk_valid(s18, 2048), 0, 78), 0), 19, 2) in
  let s20 = record_case(fix_xor(w(mk_valid(s19, 2048), 1, 68), 0), 20, 2) in
  record_case(fix_xor(w(w(mk_valid(s20, 2048), 0, 0), 1, 0), 0), 21, 2);

fn run_suite_c(s:ints) -> ints =
  // 22..24: non-zero padding in header 0x02..0x7E -> err 3
  let s22 = record_case(fix_xor(w(mk_valid(s, 2048), 2, 1), 0), 22, 3) in
  let s23 = record_case(fix_xor(w(mk_valid(s22, 2048), 64, 255), 0), 23, 3) in
  let s24 = record_case(fix_xor(w(mk_valid(s23, 2048), 126, 42), 0), 24, 3) in
  // 25..26: bad header XOR checksum at 0x7F -> err 4
  let s25 = record_case(w(mk_valid(s24, 2048), 127, 0), 25, 4) in
  let s26 = record_case(w(mk_valid(s25, 2048), 127, 15), 26, 4) in
  // 27..30: invalid alloc_state -> err 5
  let s27 = record_case(set_slot_ok(mk_valid(s26, 2048), 1, 0, 0, 65535), 27, 5) in
  let s28 = record_case(set_slot_ok(mk_valid(s27, 2048), 2, 84, 8192, 65535), 28, 5) in
  let s29 = record_case(set_slot_ok(mk_valid(s28, 2048), 3, 164, 8192, 65535), 29, 5) in
  let s30 = record_case(fix_xor(set_slot_raw(mk_valid(s29, 2048), 4, 81, 1, 0, 0, 0, 32, 0, 0, 255, 255), 4), 30, 5) in
  // 31..32: invalid file_size (not multiple of 8192) -> err 6
  let s31 = record_case(set_slot_ok(mk_valid(s30, 131072), 1, 81, 8193, 65535), 31, 6) in
  record_case(set_slot_ok(mk_valid(s31, 131072), 1, 81, 100, 65535), 32, 6);

fn run_suite_d(s:ints) -> ints =
  // 33..34: file_size > 122880 & bit-31 overflow -> err 6
  let s33 = record_case(set_slot_ok(mk_valid(s, 131072), 1, 81, 131072, 65535), 33, 6) in
  let s34 = record_case(fix_xor(set_slot_raw(mk_valid(s33, 131072), 1, 81, 0, 0, 0, 0, 0, 0, 128, 255, 255), 1), 34, 6) in
  // 35..37: invalid next_block (15, 100, 65534) -> err 7
  let s35 = record_case(set_slot_ok(mk_valid(s34, 131072), 1, 81, 8192, 15), 35, 7) in
  let s36 = record_case(set_slot_ok(mk_valid(s35, 131072), 1, 81, 8192, 100), 36, 7) in
  let s37 = record_case(set_slot_ok(mk_valid(s36, 131072), 1, 81, 8192, 65534), 37, 7) in
  // 38..40: invalid filename byte (1, 127, 200) -> err 8
  let s38 = record_case(set_slot_name4(mk_valid(s37, 2048), 1, 1, 65, 66, 67), 38, 8) in
  let s39 = record_case(set_slot_name4(mk_valid(s38, 2048), 1, 65, 127, 66, 67), 39, 8) in
  let s40 = record_case(set_slot_name4(mk_valid(s39, 2048), 1, 65, 66, 200, 67), 40, 8) in
  // 41..42: bad directory XOR checksum at 0x7F -> err 9
  let s41 = record_case(w(mk_valid(s40, 2048), 128 + 127, 0), 41, 9) in
  let s42 = record_case(w(mk_valid(s41, 2048), 15 * 128 + 127, 99), 42, 9) in
  // 43: valid printable edge filename chars (32 space, 126 tilde)
  record_case(set_slot_name4(set_slot_ok(mk_valid(s42, 131072), 1, 81, 8192, 65535), 1, 32, 126, 48, 0), 43, 0);

fn run_tests(s:ints) -> ints =
  run_suite_d(run_suite_c(run_suite_b(run_suite_a(s))));

fn sum_pass_step(s:ints, i:int) -> ints =
  let prev = r(s, 7938) in
  let flag = r(s, 7944 + i) in
  w(s, 7938, prev + flag);

fn finalize_summary(s:ints) -> ints =
  let s1 = w(s, 7938, 0) in
  let s2 = iterate(sum_pass_step, 44, s1) in
  let passed = r(s2, 7938) in
  let failed = 44 - passed in
  let all_ok = (failed == 0) ? 1 : 0 in
  w(w(w(w(w(w(w(s2, 7936, all_ok), 7937, 44), 7939, failed), 7940, 1), 7941, 1), 7942, 1), 7943, 1296253993);

fn main(s:ints) -> ints =
  finalize_summary(run_tests(s));
