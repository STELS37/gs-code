// Hartung Game Master (.bin) uPD78C11 cartridge ROM header (0x00..0x1F) validator
// Pure-GS S1 zero-libc static ELF64 self-test gate (44/44 vectors)
// Strict linear s:ints, zero recursion, zero nested iterate, no signed i32 bit-31 shifts.
// Avoids reserved keyword `record`.
//
// Format (32-byte header mapped at 0x0000):
//   0x00..0x01  LE16 reset_vector (0x0000..0x3FFF)
//   0x02..0x03  LE16 int_vector   (0x0000..0x3FFF)
//   0x04        rom_size_kb allowlist (8, 16, 32, 64)
//   0x05        bank_mode (0 = flat, 1 = switched)
//   0x06..0x07  ASCII magic_id == "GM" (0x47, 0x4D)
//   0x08        flags (bits 0..1 allowed, reserved bits 2..7 == 0)
//   0x09..0x0F  reserved (7 bytes, all 0x00)
//   0x10..0x17  8-byte printable ASCII title (0x20..0x7E)
//   0x18..0x1D  reserved (6 bytes, all 0x00)
//   0x1E..0x1F  LE16 header_checksum (sum of bytes 0x00..0x1D mod 65536)
//
// Memory map (geo=16384,0,0):
//   0..255        input ROM header buffer
//   1024          err_code (0=OK, 1..10=error)
//   1025          reset_vector
//   1026          int_vector
//   1027          rom_size_kb
//   1028          bank_mode
//   1029          flags
//   1030          computed_checksum
//   1031          stored_checksum
//   4096..4139    per-test pass flags (44 tests: 22 Group A + 22 Group B)
//   16000..16006  summary: overall_ok, passed, total, first_fail, group_a_passed, group_b_ok, magic (0x474D52)
//
// Error codes:
//   0  = OK
//   1  = ERR_TRUNC
//   2  = ERR_MAGIC
//   3  = ERR_ROM_SIZE
//   4  = ERR_RESET_VEC
//   5  = ERR_INT_VEC
//   6  = ERR_BANK_MODE
//   7  = ERR_FLAGS
//   8  = ERR_RESERVED
//   9  = ERR_TITLE
//   10 = ERR_CHECKSUM

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn clr_step(s:ints, i:int, ctx:int) -> ints = w(s, i, 0);
fn clear_buf(s:ints) -> ints = iterate(clr_step, 64, s, 0);

fn le16(s:ints, off:int) -> int = r(s, off) + r(s, off + 1) * 256;

fn put_u16(s:ints, off:int, val:int) -> ints =
  w(w(s, off, val % 256), off + 1, (val / 256) % 256);

fn is_print(b:int) -> int = (b >= 32 && b <= 126) ? 1 : 0;

fn sum_step(s:ints, i:int, ctx:int) -> ints =
  let acc = r(s, 1030) in
  let b = r(s, i) in
  w(s, 1030, (acc + b) % 65536);

fn compute_csum(s:ints) -> ints =
  let s1 = w(s, 1030, 0) in
  iterate(sum_step, 30, s1, 0);

fn stamp_csum(s:ints) -> ints =
  let s1 = compute_csum(s) in
  let cs = r(s1, 1030) in
  put_u16(s1, 30, cs);

fn put_title_lo(s:ints, c0:int, c1:int, c2:int, c3:int) -> ints =
  w(w(w(w(s, 16, c0), 17, c1), 18, c2), 19, c3);

fn put_title_hi(s:ints, c4:int, c5:int, c6:int, c7:int) -> ints =
  w(w(w(w(s, 20, c4), 21, c5), 22, c6), 23, c7);

fn put_base_hdr(s:ints, rvec:int, ivec:int, sz_kb:int, bmode:int, flags:int) -> ints =
  let s1 = clear_buf(s) in
  let s2 = put_u16(s1, 0, rvec) in
  let s3 = put_u16(s2, 2, ivec) in
  let s4 = w(w(w(w(w(s3, 4, sz_kb), 5, bmode), 6, 71), 7, 77), 8, flags) in
  let s5 = put_title_lo(s4, 71, 65, 77, 69) in
  let s6 = put_title_hi(s5, 77, 83, 84, 82) in
  stamp_csum(s6);

fn title_8_ok(s:ints) -> int =
  let c0 = is_print(r(s, 16)) in
  let c1 = is_print(r(s, 17)) in
  let c2 = is_print(r(s, 18)) in
  let c3 = is_print(r(s, 19)) in
  let c4 = is_print(r(s, 20)) in
  let c5 = is_print(r(s, 21)) in
  let c6 = is_print(r(s, 22)) in
  let c7 = is_print(r(s, 23)) in
  (c0 + c1 + c2 + c3 + c4 + c5 + c6 + c7 == 8) ? 1 : 0;

fn reserved_zero(s:ints) -> int =
  let z1 = r(s, 9) + r(s, 10) + r(s, 11) + r(s, 12) + r(s, 13) + r(s, 14) + r(s, 15) in
  let z2 = r(s, 24) + r(s, 25) + r(s, 26) + r(s, 27) + r(s, 28) + r(s, 29) in
  (z1 + z2 == 0) ? 1 : 0;

fn validate_gm(s:ints, blen:int) -> ints =
  let s0 = compute_csum(s) in
  let csum_calc = r(s0, 1030) in
  let csum_stored = (blen >= 32) ? le16(s0, 30) : 0 in
  let rvec = (blen >= 32) ? le16(s0, 0) : 0 in
  let ivec = (blen >= 32) ? le16(s0, 2) : 0 in
  let sz_kb = (blen >= 32) ? r(s0, 4) : 0 in
  let bmode = (blen >= 32) ? r(s0, 5) : 0 in
  let m_ok = (blen >= 32 && r(s0, 6) == 71 && r(s0, 7) == 77) ? 1 : 0 in
  let flags = (blen >= 32) ? r(s0, 8) : 0 in
  let sz_ok = (sz_kb == 8 || sz_kb == 16 || sz_kb == 32 || sz_kb == 64) ? 1 : 0 in
  let rvec_ok = (rvec >= 0 && rvec <= 16383) ? 1 : 0 in
  let ivec_ok = (ivec >= 0 && ivec <= 16383) ? 1 : 0 in
  let bmode_ok = (bmode == 0 || bmode == 1) ? 1 : 0 in
  let flags_ok = (flags >= 0 && flags <= 3) ? 1 : 0 in
  let rz_ok = (blen >= 32) ? reserved_zero(s0) : 0 in
  let t_ok = (blen >= 32) ? title_8_ok(s0) : 0 in
  let cs_ok = (csum_calc == csum_stored) ? 1 : 0 in
  let err =
    blen < 32 ? 1 :
    m_ok == 0 ? 2 :
    sz_ok == 0 ? 3 :
    rvec_ok == 0 ? 4 :
    ivec_ok == 0 ? 5 :
    bmode_ok == 0 ? 6 :
    flags_ok == 0 ? 7 :
    rz_ok == 0 ? 8 :
    t_ok == 0 ? 9 :
    cs_ok == 0 ? 10 : 0 in
  let s1 = w(s0, 1024, err) in
  let s2 = w(s1, 1025, rvec) in
  let s3 = w(s2, 1026, ivec) in
  let s4 = w(s3, 1027, sz_kb) in
  let s5 = w(s4, 1028, bmode) in
  let s6 = w(s5, 1029, flags) in
  w(s6, 1031, csum_stored);

fn mark_res(s:ints, idx:int, exp_err:int) -> ints =
  let err = r(s, 1024) in
  w(s, 4096 + idx, (err == exp_err) ? 1 : 0);

// Group A: 22 valid vectors (indices 0..21)
fn test_a0(s:ints) -> ints =
  mark_res(validate_gm(put_base_hdr(s, 0, 0, 8, 0, 0), 32), 0, 0);

fn test_a1(s:ints) -> ints =
  mark_res(validate_gm(put_base_hdr(s, 32, 64, 16, 0, 0), 32), 1, 0);

fn test_a2(s:ints) -> ints =
  mark_res(validate_gm(put_base_hdr(s, 256, 512, 32, 0, 0), 32), 2, 0);

fn test_a3(s:ints) -> ints =
  mark_res(validate_gm(put_base_hdr(s, 4096, 8192, 64, 1, 0), 32), 3, 0);

fn test_a4(s:ints) -> ints =
  mark_res(validate_gm(put_base_hdr(s, 16383, 16383, 32, 1, 0), 32), 4, 0);

fn test_a5(s:ints) -> ints =
  mark_res(validate_gm(put_base_hdr(s, 32, 48, 8, 0, 1), 32), 5, 0);

fn test_a6(s:ints) -> ints =
  mark_res(validate_gm(put_base_hdr(s, 32, 48, 8, 0, 2), 32), 6, 0);

fn test_a7(s:ints) -> ints =
  mark_res(validate_gm(put_base_hdr(s, 32, 48, 8, 0, 3), 32), 7, 0);

fn test_a8(s:ints) -> ints =
  mark_res(validate_gm(put_base_hdr(s, 100, 200, 16, 1, 1), 32), 8, 0);

fn test_a9(s:ints) -> ints =
  mark_res(validate_gm(put_base_hdr(s, 100, 200, 32, 0, 2), 32), 9, 0);

fn test_a10(s:ints) -> ints =
  mark_res(validate_gm(put_base_hdr(s, 100, 200, 64, 0, 3), 32), 10, 0);

fn test_a11(s:ints) -> ints =
  let s1 = put_base_hdr(s, 32, 64, 32, 0, 0) in
  let s2 = put_title_lo(s1, 32, 32, 32, 32) in
  let s3 = put_title_hi(s2, 32, 32, 32, 32) in
  mark_res(validate_gm(stamp_csum(s3), 32), 11, 0);

fn test_a12(s:ints) -> ints =
  let s1 = put_base_hdr(s, 32, 64, 32, 0, 0) in
  let s2 = put_title_lo(s1, 33, 126, 48, 57) in
  let s3 = put_title_hi(s2, 65, 90, 97, 122) in
  mark_res(validate_gm(stamp_csum(s3), 32), 12, 0);

fn test_a13(s:ints) -> ints =
  let s1 = put_base_hdr(s, 32, 64, 32, 0, 0) in
  let s2 = put_title_lo(s1, 84, 69, 84, 82) in
  let s3 = put_title_hi(s2, 73, 83, 45, 49) in
  mark_res(validate_gm(stamp_csum(s3), 32), 13, 0);

fn test_a14(s:ints) -> ints =
  mark_res(validate_gm(put_base_hdr(s, 0, 16383, 8, 1, 0), 32), 14, 0);

fn test_a15(s:ints) -> ints =
  mark_res(validate_gm(put_base_hdr(s, 16383, 0, 8, 0, 0), 32), 15, 0);

fn test_a16(s:ints) -> ints =
  mark_res(validate_gm(put_base_hdr(s, 8192, 8192, 16, 1, 3), 32), 16, 0);

fn test_a17(s:ints) -> ints =
  mark_res(validate_gm(put_base_hdr(s, 12288, 12800, 64, 1, 2), 64), 17, 0);

fn test_a18(s:ints) -> ints =
  mark_res(validate_gm(put_base_hdr(s, 128, 192, 32, 0, 0), 1024), 18, 0);

fn test_a19(s:ints) -> ints =
  mark_res(validate_gm(put_base_hdr(s, 16382, 16381, 64, 0, 1), 32), 19, 0);

fn test_a20(s:ints) -> ints =
  mark_res(validate_gm(put_base_hdr(s, 1, 2, 16, 0, 0), 32), 20, 0);

fn test_a21(s:ints) -> ints =
  let s1 = put_base_hdr(s, 4096, 4096, 32, 1, 3) in
  let s2 = put_title_lo(s1, 67, 65, 82, 32) in
  let s3 = put_title_hi(s2, 82, 65, 67, 69) in
  mark_res(validate_gm(stamp_csum(s3), 32), 21, 0);

// Group B: 22 reject vectors (indices 22..43)
fn test_b0(s:ints) -> ints =
  mark_res(validate_gm(clear_buf(s), 0), 22, 1);

fn test_b1(s:ints) -> ints =
  mark_res(validate_gm(put_base_hdr(s, 32, 64, 32, 0, 0), 31), 23, 1);

fn test_b2(s:ints) -> ints =
  let s1 = w(put_base_hdr(s, 32, 64, 32, 0, 0), 6, 103) in
  mark_res(validate_gm(stamp_csum(s1), 32), 24, 2);

fn test_b3(s:ints) -> ints =
  let s1 = w(put_base_hdr(s, 32, 64, 32, 0, 0), 7, 88) in
  mark_res(validate_gm(stamp_csum(s1), 32), 25, 2);

fn test_b4(s:ints) -> ints =
  mark_res(validate_gm(put_base_hdr(s, 32, 64, 0, 0, 0), 32), 26, 3);

fn test_b5(s:ints) -> ints =
  mark_res(validate_gm(put_base_hdr(s, 32, 64, 4, 0, 0), 32), 27, 3);

fn test_b6(s:ints) -> ints =
  mark_res(validate_gm(put_base_hdr(s, 32, 64, 24, 0, 0), 32), 28, 3);

fn test_b7(s:ints) -> ints =
  mark_res(validate_gm(put_base_hdr(s, 32, 64, 128, 0, 0), 32), 29, 3);

fn test_b8(s:ints) -> ints =
  mark_res(validate_gm(put_base_hdr(s, 16384, 64, 32, 0, 0), 32), 30, 4);

fn test_b9(s:ints) -> ints =
  mark_res(validate_gm(put_base_hdr(s, 65535, 64, 32, 0, 0), 32), 31, 4);

fn test_b10(s:ints) -> ints =
  mark_res(validate_gm(put_base_hdr(s, 32, 16384, 32, 0, 0), 32), 32, 5);

fn test_b11(s:ints) -> ints =
  mark_res(validate_gm(put_base_hdr(s, 32, 49152, 32, 0, 0), 32), 33, 5);

fn test_b12(s:ints) -> ints =
  mark_res(validate_gm(put_base_hdr(s, 32, 64, 32, 2, 0), 32), 34, 6);

fn test_b13(s:ints) -> ints =
  mark_res(validate_gm(put_base_hdr(s, 32, 64, 32, 255, 0), 32), 35, 6);

fn test_b14(s:ints) -> ints =
  mark_res(validate_gm(put_base_hdr(s, 32, 64, 32, 0, 4), 32), 36, 7);

fn test_b15(s:ints) -> ints =
  mark_res(validate_gm(put_base_hdr(s, 32, 64, 32, 0, 128), 32), 37, 7);

fn test_b16(s:ints) -> ints =
  let s1 = w(put_base_hdr(s, 32, 64, 32, 0, 0), 9, 1) in
  mark_res(validate_gm(stamp_csum(s1), 32), 38, 8);

fn test_b17(s:ints) -> ints =
  let s1 = w(put_base_hdr(s, 32, 64, 32, 0, 0), 29, 255) in
  mark_res(validate_gm(stamp_csum(s1), 32), 39, 8);

fn test_b18(s:ints) -> ints =
  let s1 = w(put_base_hdr(s, 32, 64, 32, 0, 0), 16, 31) in
  mark_res(validate_gm(stamp_csum(s1), 32), 40, 9);

fn test_b19(s:ints) -> ints =
  let s1 = w(put_base_hdr(s, 32, 64, 32, 0, 0), 23, 127) in
  mark_res(validate_gm(stamp_csum(s1), 32), 41, 9);

fn test_b20(s:ints) -> ints =
  let s1 = put_base_hdr(s, 32, 64, 32, 0, 0) in
  let cs = le16(s1, 30) in
  mark_res(validate_gm(put_u16(s1, 30, (cs + 1) % 65536), 32), 42, 10);

fn test_b21(s:ints) -> ints =
  let s1 = put_base_hdr(s, 32, 64, 32, 0, 0) in
  let cs = le16(s1, 30) in
  mark_res(validate_gm(put_u16(s1, 30, (cs + 256) % 65536), 32), 43, 10);

fn run_a(s:ints) -> ints =
  let s0 = test_a0(s) in
  let s1 = test_a1(s0) in
  let s2 = test_a2(s1) in
  let s3 = test_a3(s2) in
  let s4 = test_a4(s3) in
  let s5 = test_a5(s4) in
  let s6 = test_a6(s5) in
  let s7 = test_a7(s6) in
  let s8 = test_a8(s7) in
  let s9 = test_a9(s8) in
  let s10 = test_a10(s9) in
  let s11 = test_a11(s10) in
  let s12 = test_a12(s11) in
  let s13 = test_a13(s12) in
  let s14 = test_a14(s13) in
  let s15 = test_a15(s14) in
  let s16 = test_a16(s15) in
  let s17 = test_a17(s16) in
  let s18 = test_a18(s17) in
  let s19 = test_a19(s18) in
  let s20 = test_a20(s19) in
  test_a21(s20);

fn run_b(s:ints) -> ints =
  let s0 = test_b0(s) in
  let s1 = test_b1(s0) in
  let s2 = test_b2(s1) in
  let s3 = test_b3(s2) in
  let s4 = test_b4(s3) in
  let s5 = test_b5(s4) in
  let s6 = test_b6(s5) in
  let s7 = test_b7(s6) in
  let s8 = test_b8(s7) in
  let s9 = test_b9(s8) in
  let s10 = test_b10(s9) in
  let s11 = test_b11(s10) in
  let s12 = test_b12(s11) in
  let s13 = test_b13(s12) in
  let s14 = test_b14(s13) in
  let s15 = test_b15(s14) in
  let s16 = test_b16(s15) in
  let s17 = test_b17(s16) in
  let s18 = test_b18(s17) in
  let s19 = test_b19(s18) in
  let s20 = test_b20(s19) in
  test_b21(s20);

fn agg_step(s:ints, i:int, ctx:int) -> ints =
  let ok = r(s, 4096 + i) in
  let p = r(s, 16001) in
  let ff = r(s, 16003) in
  let ga = r(s, 16004) in
  let gb = r(s, 16005) in
  let np = (ok == 1) ? p + 1 : p in
  let nff = (ok == 0 && ff == 0) ? i + 1 : ff in
  let nga = (ok == 1 && i < 22) ? ga + 1 : ga in
  let ngb = (ok == 0 && i >= 22) ? 0 : gb in
  let s1 = w(s, 16001, np) in
  let s2 = w(s1, 16003, nff) in
  let s3 = w(s2, 16004, nga) in
  w(s3, 16005, ngb);

fn main(s:ints) -> ints =
  let s1 = run_a(s) in
  let s2 = run_b(s1) in
  let s3 = w(w(w(w(w(w(w(s2, 16000, 0), 16001, 0), 16002, 44), 16003, 0), 16004, 0), 16005, 1), 16006, 4672850) in
  let s4 = iterate(agg_step, 44, s3, 0) in
  let passed = r(s4, 16001) in
  w(s4, 16000, (passed == 44) ? 1 : 0);
