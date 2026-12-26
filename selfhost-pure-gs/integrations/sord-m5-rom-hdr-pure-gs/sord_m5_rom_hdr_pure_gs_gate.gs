// Sord M5 (.rom/.bin) Z80 cartridge header (0x00..0x0F, mapped at 0x2000) validator
// Pure-GS S1 zero-libc static ELF64 self-test gate (44/44 vectors)
// Strict linear s:ints, zero recursion, zero nested iterate, no signed i32 bit-31 shifts.
// Avoids reserved keyword `record`.
//
// Format (16-byte header mapped at 0x2000):
//   0x00        header_id (0x00 = BASIC, 0x01 = machine, 0x02 = standard cart)
//   0x01..0x02  LE16 start_addr      (0x2000..0x5FFF, i.e. 8192..24575)
//   0x03..0x04  LE16 nmi_or_sub_addr (0x2000..0x5FFF, i.e. 8192..24575)
//   0x05..0x06  LE16 rom_end_addr    (>= start_addr, <= 0x6FFF, i.e. 28671)
//   0x07        rom_size_kb allowlist (4, 8, 12, 16, 20, 24)
//   0x08        flags (bits 0..1 allowed, reserved bits 2..7 == 0)
//   0x09..0x0F  reserved (7 bytes, all 0x00)
//
// Memory map (geo=16384,0,0):
//   0..63         input ROM header buffer
//   1024          err_code (0=OK, 1..8=error)
//   1025          header_id
//   1026          start_addr
//   1027          nmi_or_sub_addr
//   1028          rom_end_addr
//   1029          rom_size_kb
//   1030          flags
//   4096..4139    per-test pass flags (44 tests: 22 Group A + 22 Group B)
//   16000..16006  summary: overall_ok, passed, total, first_fail, group_a_passed, group_b_ok, magic (0x534D35)
//
// Error codes:
//   0 = OK
//   1 = ERR_TRUNC
//   2 = ERR_ID_BYTE
//   3 = ERR_START_OOB
//   4 = ERR_SUB_OOB
//   5 = ERR_END_RANGE
//   6 = ERR_ROM_SIZE
//   7 = ERR_FLAGS
//   8 = ERR_RESERVED

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn clr_step(s:ints, i:int, ctx:int) -> ints = w(s, i, 0);
fn clear_buf(s:ints) -> ints = iterate(clr_step, 64, s, 0);

fn le16(s:ints, off:int) -> int = r(s, off) + r(s, off + 1) * 256;

fn put_u16(s:ints, off:int, val:int) -> ints =
  w(w(s, off, val % 256), off + 1, (val / 256) % 256);

fn put_m5_hdr(s:ints, hid:int, start_a:int, sub_a:int, end_a:int, sz_kb:int, flags:int) -> ints =
  let s1 = clear_buf(s) in
  let s2 = w(s1, 0, hid) in
  let s3 = put_u16(s2, 1, start_a) in
  let s4 = put_u16(s3, 3, sub_a) in
  let s5 = put_u16(s4, 5, end_a) in
  w(w(s5, 7, sz_kb), 8, flags);

fn reserved_zero(s:ints) -> int =
  let z = r(s, 9) + r(s, 10) + r(s, 11) + r(s, 12) + r(s, 13) + r(s, 14) + r(s, 15) in
  (z == 0) ? 1 : 0;

fn validate_m5(s:ints, blen:int) -> ints =
  let hid = (blen >= 16) ? r(s, 0) : 0 in
  let start_a = (blen >= 16) ? le16(s, 1) : 0 in
  let sub_a = (blen >= 16) ? le16(s, 3) : 0 in
  let end_a = (blen >= 16) ? le16(s, 5) : 0 in
  let sz_kb = (blen >= 16) ? r(s, 7) : 0 in
  let flags = (blen >= 16) ? r(s, 8) : 0 in
  let id_ok = (hid == 0 || hid == 1 || hid == 2) ? 1 : 0 in
  let start_ok = (start_a >= 8192 && start_a <= 24575) ? 1 : 0 in
  let sub_ok = (sub_a >= 8192 && sub_a <= 24575) ? 1 : 0 in
  let end_ok = (end_a >= start_a && end_a <= 28671) ? 1 : 0 in
  let sz_ok = (sz_kb == 4 || sz_kb == 8 || sz_kb == 12 || sz_kb == 16 || sz_kb == 20 || sz_kb == 24) ? 1 : 0 in
  let flags_ok = (flags >= 0 && flags <= 3) ? 1 : 0 in
  let rz_ok = (blen >= 16) ? reserved_zero(s) : 0 in
  let err =
    blen < 16 ? 1 :
    id_ok == 0 ? 2 :
    start_ok == 0 ? 3 :
    sub_ok == 0 ? 4 :
    end_ok == 0 ? 5 :
    sz_ok == 0 ? 6 :
    flags_ok == 0 ? 7 :
    rz_ok == 0 ? 8 : 0 in
  let s1 = w(s, 1024, err) in
  let s2 = w(s1, 1025, hid) in
  let s3 = w(s2, 1026, start_a) in
  let s4 = w(s3, 1027, sub_a) in
  let s5 = w(s4, 1028, end_a) in
  let s6 = w(s5, 1029, sz_kb) in
  w(s6, 1030, flags);

fn mark_res(s:ints, idx:int, exp_err:int) -> ints =
  let err = r(s, 1024) in
  w(s, 4096 + idx, (err == exp_err) ? 1 : 0);

// Group A: 22 valid vectors (indices 0..21)
fn test_a0(s:ints) -> ints =
  mark_res(validate_m5(put_m5_hdr(s, 2, 8192, 8192, 12287, 4, 0), 16), 0, 0);

fn test_a1(s:ints) -> ints =
  mark_res(validate_m5(put_m5_hdr(s, 0, 8208, 8224, 16383, 8, 0), 16), 1, 0);

fn test_a2(s:ints) -> ints =
  mark_res(validate_m5(put_m5_hdr(s, 1, 8208, 8256, 20479, 12, 0), 16), 2, 0);

fn test_a3(s:ints) -> ints =
  mark_res(validate_m5(put_m5_hdr(s, 2, 8192, 12288, 24575, 16, 0), 16), 3, 0);

fn test_a4(s:ints) -> ints =
  mark_res(validate_m5(put_m5_hdr(s, 2, 8192, 16384, 28671, 20, 0), 16), 4, 0);

fn test_a5(s:ints) -> ints =
  mark_res(validate_m5(put_m5_hdr(s, 2, 8192, 24575, 28671, 24, 0), 16), 5, 0);

fn test_a6(s:ints) -> ints =
  mark_res(validate_m5(put_m5_hdr(s, 2, 24575, 24575, 24575, 4, 0), 16), 6, 0);

fn test_a7(s:ints) -> ints =
  mark_res(validate_m5(put_m5_hdr(s, 2, 24575, 8192, 28671, 24, 0), 16), 7, 0);

fn test_a8(s:ints) -> ints =
  mark_res(validate_m5(put_m5_hdr(s, 0, 8192, 8192, 8192, 4, 1), 16), 8, 0);

fn test_a9(s:ints) -> ints =
  mark_res(validate_m5(put_m5_hdr(s, 1, 8192, 8192, 8192, 8, 2), 16), 9, 0);

fn test_a10(s:ints) -> ints =
  mark_res(validate_m5(put_m5_hdr(s, 2, 8192, 8192, 8192, 12, 3), 16), 10, 0);

fn test_a11(s:ints) -> ints =
  mark_res(validate_m5(put_m5_hdr(s, 0, 12288, 12304, 16383, 16, 1), 16), 11, 0);

fn test_a12(s:ints) -> ints =
  mark_res(validate_m5(put_m5_hdr(s, 1, 16384, 16400, 20479, 20, 2), 16), 12, 0);

fn test_a13(s:ints) -> ints =
  mark_res(validate_m5(put_m5_hdr(s, 2, 20480, 20496, 28671, 24, 3), 16), 13, 0);

fn test_a14(s:ints) -> ints =
  mark_res(validate_m5(put_m5_hdr(s, 2, 8192, 8192, 12287, 4, 0), 32), 14, 0);

fn test_a15(s:ints) -> ints =
  mark_res(validate_m5(put_m5_hdr(s, 2, 8192, 8192, 12287, 4, 0), 4096), 15, 0);

fn test_a16(s:ints) -> ints =
  mark_res(validate_m5(put_m5_hdr(s, 0, 8193, 8194, 8195, 4, 0), 16), 16, 0);

fn test_a17(s:ints) -> ints =
  mark_res(validate_m5(put_m5_hdr(s, 1, 24574, 24573, 28670, 24, 1), 16), 17, 0);

fn test_a18(s:ints) -> ints =
  mark_res(validate_m5(put_m5_hdr(s, 2, 10000, 11000, 20000, 16, 2), 16), 18, 0);

fn test_a19(s:ints) -> ints =
  mark_res(validate_m5(put_m5_hdr(s, 0, 16384, 8192, 24576, 12, 3), 16), 19, 0);

fn test_a20(s:ints) -> ints =
  mark_res(validate_m5(put_m5_hdr(s, 1, 8192, 24575, 28671, 20, 0), 16), 20, 0);

fn test_a21(s:ints) -> ints =
  mark_res(validate_m5(put_m5_hdr(s, 2, 8224, 8240, 16384, 8, 1), 16), 21, 0);

// Group B: 22 reject vectors (indices 22..43)
fn test_b0(s:ints) -> ints =
  mark_res(validate_m5(clear_buf(s), 0), 22, 1);

fn test_b1(s:ints) -> ints =
  mark_res(validate_m5(put_m5_hdr(s, 2, 8192, 8192, 12287, 4, 0), 15), 23, 1);

fn test_b2(s:ints) -> ints =
  mark_res(validate_m5(put_m5_hdr(s, 3, 8192, 8192, 12287, 4, 0), 16), 24, 2);

fn test_b3(s:ints) -> ints =
  mark_res(validate_m5(put_m5_hdr(s, 255, 8192, 8192, 12287, 4, 0), 16), 25, 2);

fn test_b4(s:ints) -> ints =
  mark_res(validate_m5(put_m5_hdr(s, 2, 8191, 8192, 12287, 4, 0), 16), 26, 3);

fn test_b5(s:ints) -> ints =
  mark_res(validate_m5(put_m5_hdr(s, 2, 0, 8192, 12287, 4, 0), 16), 27, 3);

fn test_b6(s:ints) -> ints =
  mark_res(validate_m5(put_m5_hdr(s, 2, 24576, 8192, 28671, 4, 0), 16), 28, 3);

fn test_b7(s:ints) -> ints =
  mark_res(validate_m5(put_m5_hdr(s, 2, 8192, 8191, 12287, 4, 0), 16), 29, 4);

fn test_b8(s:ints) -> ints =
  mark_res(validate_m5(put_m5_hdr(s, 2, 8192, 24576, 12287, 4, 0), 16), 30, 4);

fn test_b9(s:ints) -> ints =
  mark_res(validate_m5(put_m5_hdr(s, 2, 8192, 65535, 12287, 4, 0), 16), 31, 4);

fn test_b10(s:ints) -> ints =
  mark_res(validate_m5(put_m5_hdr(s, 2, 16384, 8192, 16383, 4, 0), 16), 32, 5);

fn test_b11(s:ints) -> ints =
  mark_res(validate_m5(put_m5_hdr(s, 2, 8192, 8192, 28672, 4, 0), 16), 33, 5);

fn test_b12(s:ints) -> ints =
  mark_res(validate_m5(put_m5_hdr(s, 2, 8192, 8192, 65535, 4, 0), 16), 34, 5);

fn test_b13(s:ints) -> ints =
  mark_res(validate_m5(put_m5_hdr(s, 2, 8192, 8192, 12287, 0, 0), 16), 35, 6);

fn test_b14(s:ints) -> ints =
  mark_res(validate_m5(put_m5_hdr(s, 2, 8192, 8192, 12287, 6, 0), 16), 36, 6);

fn test_b15(s:ints) -> ints =
  mark_res(validate_m5(put_m5_hdr(s, 2, 8192, 8192, 12287, 32, 0), 16), 37, 6);

fn test_b16(s:ints) -> ints =
  mark_res(validate_m5(put_m5_hdr(s, 2, 8192, 8192, 12287, 4, 4), 16), 38, 7);

fn test_b17(s:ints) -> ints =
  mark_res(validate_m5(put_m5_hdr(s, 2, 8192, 8192, 12287, 4, 128), 16), 39, 7);

fn test_b18(s:ints) -> ints =
  mark_res(validate_m5(put_m5_hdr(s, 2, 8192, 8192, 12287, 4, 255), 16), 40, 7);

fn test_b19(s:ints) -> ints =
  mark_res(validate_m5(w(put_m5_hdr(s, 2, 8192, 8192, 12287, 4, 0), 9, 1), 16), 41, 8);

fn test_b20(s:ints) -> ints =
  mark_res(validate_m5(w(put_m5_hdr(s, 2, 8192, 8192, 12287, 4, 0), 12, 16), 16), 42, 8);

fn test_b21(s:ints) -> ints =
  mark_res(validate_m5(w(put_m5_hdr(s, 2, 8192, 8192, 12287, 4, 0), 15, 255), 16), 43, 8);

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
  let s3 = w(w(w(w(w(w(w(s2, 16000, 0), 16001, 0), 16002, 44), 16003, 0), 16004, 0), 16005, 1), 16006, 5459253) in
  let s4 = iterate(agg_step, 44, s3, 0) in
  let passed = r(s4, 16001) in
  w(s4, 16000, (passed == 44) ? 1 : 0);
