// PC Engine / TurboGrafx-CD BRAM ("HUBM") 2KB/8KB backup RAM header & entry table validator
// Pure-GS S1 zero-libc static ELF64 self-test gate (44/44 vectors)
// Strict linear s:ints, zero recursion, zero nested iterate, no signed i32 bit-31 shifts.
// Avoids reserved keyword `record`.
//
// Format:
//   0x00..0x03  ASCII magic == "HUBM" (72, 85, 66, 77)
//   0x04..0x05  LE16 end_addr (0x8000..0xFFFF, i.e. 32768..65535)
//   0x06..0x07  LE16 free_ptr (0x8010..end_addr, i.e. 32784..end_addr)
//   0x08..0x0F  8 reserved bytes (all 0x00)
//   0x10..      Save entry chain (flat iterative walk):
//                 LE16 entry_size (0 = strict chain terminator)
//                 LE16 checksum
//                 10-byte printable ASCII/space name (0x20..0x7E)
//                 Must terminate with entry_size == 0 within free_ptr - 0x8000 and buf_len.
//
// Memory map (geo=16384,0,0):
//   0..255        input BRAM buffer
//   1024          err_code (0=OK, 1..8=error)
//   1025          end_addr
//   1026          free_ptr
//   1027          free_offset (free_ptr - 0x8000)
//   1028          entry_count
//   1029          walk_off
//   1030          walk_done
//   1031          buf_len
//   4096..4139    per-test pass flags (44 tests: 22 Group A + 22 Group B)
//   16000..16006  summary: overall_ok, passed, total, first_fail, group_a_passed, group_b_ok, magic (0x485542)
//
// Error codes:
//   0 = OK
//   1 = ERR_TRUNC
//   2 = ERR_MAGIC
//   3 = ERR_END_ADDR
//   4 = ERR_FREE_PTR
//   5 = ERR_RESERVED
//   6 = ERR_ENTRY_OOB
//   7 = ERR_ENTRY_SIZE
//   8 = ERR_NAME_CHAR

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn clr_step(s:ints, i:int, ctx:int) -> ints = w(s, i, 0);
fn clear_buf(s:ints) -> ints = iterate(clr_step, 256, s, 0);

fn le16(s:ints, off:int) -> int = r(s, off) + r(s, off + 1) * 256;

fn put_u16(s:ints, off:int, val:int) -> ints =
  w(w(s, off, val % 256), off + 1, (val / 256) % 256);

fn is_print(b:int) -> int = (b >= 32 && b <= 126) ? 1 : 0;

fn name_10_ok(s:ints, base:int) -> int =
  let c0 = is_print(r(s, base)) in
  let c1 = is_print(r(s, base + 1)) in
  let c2 = is_print(r(s, base + 2)) in
  let c3 = is_print(r(s, base + 3)) in
  let c4 = is_print(r(s, base + 4)) in
  let c5 = is_print(r(s, base + 5)) in
  let c6 = is_print(r(s, base + 6)) in
  let c7 = is_print(r(s, base + 7)) in
  let c8 = is_print(r(s, base + 8)) in
  let c9 = is_print(r(s, base + 9)) in
  (c0 + c1 + c2 + c3 + c4 + c5 + c6 + c7 + c8 + c9 == 10) ? 1 : 0;

fn reserved_zero(s:ints) -> int =
  let z = r(s, 8) + r(s, 9) + r(s, 10) + r(s, 11) + r(s, 12) + r(s, 13) + r(s, 14) + r(s, 15) in
  (z == 0) ? 1 : 0;

fn put_hubm_hdr(s:ints, end_addr:int, free_ptr:int) -> ints =
  let s1 = clear_buf(s) in
  let s2 = w(w(w(w(s1, 0, 72), 1, 85), 2, 66), 3, 77) in
  let s3 = put_u16(s2, 4, end_addr) in
  put_u16(s3, 6, free_ptr);

fn put_entry_hdr(s:ints, off:int, sz:int, csum:int) -> ints =
  let s1 = put_u16(s, off, sz) in
  put_u16(s1, off + 2, csum);

fn put_name_lo(s:ints, off:int, c0:int, c1:int, c2:int, c3:int, c4:int) -> ints =
  w(w(w(w(w(s, off + 4, c0), off + 5, c1), off + 6, c2), off + 7, c3), off + 8, c4);

fn put_name_hi(s:ints, off:int, c5:int, c6:int, c7:int, c8:int, c9:int) -> ints =
  w(w(w(w(w(s, off + 9, c5), off + 10, c6), off + 11, c7), off + 12, c8), off + 13, c9);

fn put_name_spaces(s:ints, off:int) -> ints =
  let s1 = put_name_lo(s, off, 32, 32, 32, 32, 32) in
  put_name_hi(s1, off, 32, 32, 32, 32, 32);

fn put_std_entry(s:ints, off:int, sz:int, csum:int, tag:int) -> ints =
  let s1 = put_entry_hdr(s, off, sz, csum) in
  let s2 = put_name_lo(s1, off, 83, 65, 86, 69, tag) in
  put_name_hi(s2, off, 32, 32, 32, 32, 32);

fn walk_step(s:ints, i:int, ctx:int) -> ints =
  let err = r(s, 1024) in
  let foff = r(s, 1027) in
  let cnt = r(s, 1028) in
  let off = r(s, 1029) in
  let done = r(s, 1030) in
  let blen = r(s, 1031) in
  let skip = (done != 0 || err != 0) ? 1 : 0 in
  let trunc2 = (skip == 0 && off + 2 > blen) ? 1 : 0 in
  let sz = (skip == 0 && trunc2 == 0) ? le16(s, off) : 0 in
  let is_term = (skip == 0 && trunc2 == 0 && sz == 0) ? 1 : 0 in
  let term_oob = (is_term == 1 && off > foff) ? 1 : 0 in
  let bad_sz = (skip == 0 && trunc2 == 0 && is_term == 0 && sz < 14) ? 1 : 0 in
  let ent_oob = (skip == 0 && trunc2 == 0 && is_term == 0 && bad_sz == 0 && (off + sz > foff || off + sz > blen)) ? 1 : 0 in
  let check_nm = (skip == 0 && trunc2 == 0 && is_term == 0 && bad_sz == 0 && ent_oob == 0) ? 1 : 0 in
  let nok = (check_nm == 1) ? name_10_ok(s, off + 4) : 1 in
  let bad_nm = (check_nm == 1 && nok == 0) ? 1 : 0 in
  let n_err =
    skip == 1 ? err :
    trunc2 == 1 ? 6 :
    term_oob == 1 ? 6 :
    bad_sz == 1 ? 7 :
    ent_oob == 1 ? 6 :
    bad_nm == 1 ? 8 : 0 in
  let n_done = (is_term == 1 || n_err != 0) ? 1 : done in
  let n_cnt = (check_nm == 1 && bad_nm == 0) ? cnt + 1 : cnt in
  let n_off = (check_nm == 1 && bad_nm == 0) ? off + sz : off in
  let s1 = w(s, 1024, n_err) in
  let s2 = w(s1, 1028, n_cnt) in
  let s3 = w(s2, 1029, n_off) in
  w(s3, 1030, n_done);

fn validate_bram(s:ints, blen:int) -> ints =
  let m_ok = (r(s, 0) == 72 && r(s, 1) == 85 && r(s, 2) == 66 && r(s, 3) == 77) ? 1 : 0 in
  let ea = (blen >= 16) ? le16(s, 4) : 0 in
  let fp = (blen >= 16) ? le16(s, 6) : 0 in
  let rz = (blen >= 16) ? reserved_zero(s) : 0 in
  let ea_ok = (ea >= 32768 && ea <= 65535) ? 1 : 0 in
  let fp_ok = (ea_ok == 1 && fp >= 32784 && fp <= ea) ? 1 : 0 in
  let h_err =
    blen < 16 ? 1 :
    m_ok == 0 ? 2 :
    ea_ok == 0 ? 3 :
    fp_ok == 0 ? 4 :
    rz == 0 ? 5 : 0 in
  let foff = (h_err == 0) ? fp - 32768 : 0 in
  let init_done = (h_err != 0) ? 1 : 0 in
  let s1 = w(s, 1024, h_err) in
  let s2 = w(s1, 1025, ea) in
  let s3 = w(s2, 1026, fp) in
  let s4 = w(s3, 1027, foff) in
  let s5 = w(s4, 1028, 0) in
  let s6 = w(s5, 1029, 16) in
  let s7 = w(s6, 1030, init_done) in
  let s8 = w(s7, 1031, blen) in
  let s9 = iterate(walk_step, 32, s8, 0) in
  let done = r(s9, 1030) in
  let err = r(s9, 1024) in
  let f_err = (done == 0 && err == 0) ? 6 : err in
  w(s9, 1024, f_err);

fn mark_res(s:ints, idx:int, exp_err:int, exp_cnt:int) -> ints =
  let err = r(s, 1024) in
  let cnt = r(s, 1028) in
  let ok = (err == exp_err && (exp_cnt < 0 || cnt == exp_cnt)) ? 1 : 0 in
  w(s, 4096 + idx, ok);

// Group A: 22 valid vectors (indices 0..21)
fn test_a0(s:ints) -> ints =
  let s1 = put_hubm_hdr(s, 34816, 32784) in
  mark_res(validate_bram(s1, 18), 0, 0, 0);

fn test_a1(s:ints) -> ints =
  let s1 = put_hubm_hdr(s, 40960, 32784) in
  mark_res(validate_bram(s1, 18), 1, 0, 0);

fn test_a2(s:ints) -> ints =
  let s1 = put_hubm_hdr(s, 65535, 32784) in
  mark_res(validate_bram(s1, 18), 2, 0, 0);

fn test_a3(s:ints) -> ints =
  let s1 = put_hubm_hdr(s, 34816, 32798) in
  let s2 = put_std_entry(s1, 16, 14, 4660, 49) in
  mark_res(validate_bram(s2, 32), 3, 0, 1);

fn test_a4(s:ints) -> ints =
  let s1 = put_hubm_hdr(s, 34816, 32800) in
  let s2 = put_std_entry(s1, 16, 16, 1, 50) in
  mark_res(validate_bram(s2, 34), 4, 0, 1);

fn test_a5(s:ints) -> ints =
  let s1 = put_hubm_hdr(s, 34816, 32816) in
  let s2 = put_std_entry(s1, 16, 32, 200, 51) in
  mark_res(validate_bram(s2, 50), 5, 0, 1);

fn test_a6(s:ints) -> ints =
  let s1 = put_hubm_hdr(s, 34816, 32798) in
  let s2 = put_entry_hdr(s1, 16, 14, 0) in
  let s3 = put_name_spaces(s2, 16) in
  mark_res(validate_bram(s3, 32), 6, 0, 1);

fn test_a7(s:ints) -> ints =
  let s1 = put_hubm_hdr(s, 34816, 32798) in
  let s2 = put_entry_hdr(s1, 16, 14, 5) in
  let s3 = put_name_lo(s2, 16, 33, 126, 65, 90, 97) in
  let s4 = put_name_hi(s3, 16, 122, 48, 57, 45, 95) in
  mark_res(validate_bram(s4, 32), 7, 0, 1);

fn test_a8(s:ints) -> ints =
  let s1 = put_hubm_hdr(s, 34816, 32812) in
  let s2 = put_std_entry(s1, 16, 14, 1, 49) in
  let s3 = put_std_entry(s2, 30, 14, 2, 50) in
  mark_res(validate_bram(s3, 46), 8, 0, 2);

fn test_a9(s:ints) -> ints =
  let s1 = put_hubm_hdr(s, 34816, 32820) in
  let s2 = put_std_entry(s1, 16, 20, 10, 49) in
  let s3 = put_std_entry(s2, 36, 16, 20, 50) in
  mark_res(validate_bram(s3, 54), 9, 0, 2);

fn test_a10(s:ints) -> ints =
  let s1 = put_hubm_hdr(s, 40960, 32830) in
  let s2 = put_std_entry(s1, 16, 14, 1, 49) in
  let s3 = put_std_entry(s2, 30, 18, 2, 50) in
  let s4 = put_std_entry(s3, 48, 14, 3, 51) in
  mark_res(validate_bram(s4, 64), 10, 0, 3);

fn test_a11(s:ints) -> ints =
  let s1 = put_hubm_hdr(s, 40960, 32840) in
  let s2 = put_std_entry(s1, 16, 14, 1, 49) in
  let s3 = put_std_entry(s2, 30, 14, 2, 50) in
  let s4 = put_std_entry(s3, 44, 14, 3, 51) in
  let s5 = put_std_entry(s4, 58, 14, 4, 52) in
  mark_res(validate_bram(s5, 74), 11, 0, 4);

fn test_a12(s:ints) -> ints =
  let s1 = put_hubm_hdr(s, 34816, 32798) in
  let s2 = put_std_entry(s1, 16, 14, 9, 53) in
  mark_res(validate_bram(s2, 128), 12, 0, 1);

fn test_a13(s:ints) -> ints =
  let s1 = put_hubm_hdr(s, 32784, 32784) in
  mark_res(validate_bram(s1, 18), 13, 0, 0);

fn test_a14(s:ints) -> ints =
  let s1 = put_hubm_hdr(s, 34816, 32800) in
  mark_res(validate_bram(s1, 32), 14, 0, 0);

fn test_a15(s:ints) -> ints =
  let s1 = put_hubm_hdr(s, 32800, 32798) in
  let s2 = put_std_entry(s1, 16, 14, 7, 54) in
  mark_res(validate_bram(s2, 32), 15, 0, 1);

fn test_a16(s:ints) -> ints =
  let s1 = put_hubm_hdr(s, 34816, 34816) in
  mark_res(validate_bram(s1, 18), 16, 0, 0);

fn test_a17(s:ints) -> ints =
  let s1 = put_hubm_hdr(s, 36864, 32808) in
  let s2 = put_std_entry(s1, 16, 24, 42, 55) in
  mark_res(validate_bram(s2, 42), 17, 0, 1);

fn test_a18(s:ints) -> ints =
  let s1 = put_hubm_hdr(s, 34816, 32848) in
  let s2 = put_std_entry(s1, 16, 64, 123, 56) in
  let s3 = w(w(s2, 32, 255), 40, 0) in
  mark_res(validate_bram(s3, 82), 18, 0, 1);

fn test_a19(s:ints) -> ints =
  let s1 = put_hubm_hdr(s, 34816, 32798) in
  let s2 = put_std_entry(s1, 16, 14, 65535, 57) in
  mark_res(validate_bram(s2, 32), 19, 0, 1);

fn test_a20(s:ints) -> ints =
  let s1 = put_hubm_hdr(s, 34816, 32798) in
  let s2 = put_std_entry(s1, 16, 14, 0, 48) in
  mark_res(validate_bram(s2, 32), 20, 0, 1);

fn test_a21(s:ints) -> ints =
  let s1 = put_hubm_hdr(s, 34816, 32812) in
  let s2 = put_entry_hdr(s1, 16, 14, 1) in
  let s3 = put_name_lo(s2, 16, 80, 67, 69, 45, 67) in
  let s4 = put_name_hi(s3, 16, 68, 32, 49, 46, 48) in
  let s5 = put_entry_hdr(s4, 30, 14, 2) in
  let s6 = put_name_lo(s5, 30, 82, 71, 47, 66, 71) in
  let s7 = put_name_hi(s6, 30, 32, 35, 50, 33, 33) in
  mark_res(validate_bram(s7, 46), 21, 0, 2);

// Group B: 22 reject vectors (indices 22..43)
fn test_b0(s:ints) -> ints =
  let s1 = clear_buf(s) in
  mark_res(validate_bram(s1, 0), 22, 1, -1);

fn test_b1(s:ints) -> ints =
  let s1 = put_hubm_hdr(s, 34816, 32784) in
  mark_res(validate_bram(s1, 15), 23, 1, -1);

fn test_b2(s:ints) -> ints =
  let s1 = w(put_hubm_hdr(s, 34816, 32784), 0, 104) in
  mark_res(validate_bram(s1, 18), 24, 2, -1);

fn test_b3(s:ints) -> ints =
  let s1 = w(put_hubm_hdr(s, 34816, 32784), 1, 117) in
  mark_res(validate_bram(s1, 18), 25, 2, -1);

fn test_b4(s:ints) -> ints =
  let s1 = w(put_hubm_hdr(s, 34816, 32784), 2, 88) in
  mark_res(validate_bram(s1, 18), 26, 2, -1);

fn test_b5(s:ints) -> ints =
  let s1 = w(put_hubm_hdr(s, 34816, 32784), 3, 78) in
  mark_res(validate_bram(s1, 18), 27, 2, -1);

fn test_b6(s:ints) -> ints =
  let s1 = put_hubm_hdr(s, 32767, 32784) in
  mark_res(validate_bram(s1, 18), 28, 3, -1);

fn test_b7(s:ints) -> ints =
  let s1 = put_hubm_hdr(s, 0, 32784) in
  mark_res(validate_bram(s1, 18), 29, 3, -1);

fn test_b8(s:ints) -> ints =
  let s1 = put_hubm_hdr(s, 34816, 32783) in
  mark_res(validate_bram(s1, 18), 30, 4, -1);

fn test_b9(s:ints) -> ints =
  let s1 = put_hubm_hdr(s, 34816, 34817) in
  mark_res(validate_bram(s1, 18), 31, 4, -1);

fn test_b10(s:ints) -> ints =
  let s1 = put_hubm_hdr(s, 34816, 32768) in
  mark_res(validate_bram(s1, 18), 32, 4, -1);

fn test_b11(s:ints) -> ints =
  let s1 = w(put_hubm_hdr(s, 34816, 32784), 8, 1) in
  mark_res(validate_bram(s1, 18), 33, 5, -1);

fn test_b12(s:ints) -> ints =
  let s1 = w(put_hubm_hdr(s, 34816, 32784), 12, 128) in
  mark_res(validate_bram(s1, 18), 34, 5, -1);

fn test_b13(s:ints) -> ints =
  let s1 = w(put_hubm_hdr(s, 34816, 32784), 15, 255) in
  mark_res(validate_bram(s1, 18), 35, 5, -1);

fn test_b14(s:ints) -> ints =
  let s1 = put_hubm_hdr(s, 34816, 32784) in
  mark_res(validate_bram(s1, 16), 36, 6, -1);

fn test_b15(s:ints) -> ints =
  let s1 = put_hubm_hdr(s, 34816, 32784) in
  mark_res(validate_bram(s1, 17), 37, 6, -1);

fn test_b16(s:ints) -> ints =
  let s1 = put_hubm_hdr(s, 34816, 32798) in
  let s2 = put_u16(s1, 16, 1) in
  mark_res(validate_bram(s2, 32), 38, 7, -1);

fn test_b17(s:ints) -> ints =
  let s1 = put_hubm_hdr(s, 34816, 32798) in
  let s2 = put_u16(s1, 16, 13) in
  mark_res(validate_bram(s2, 32), 39, 7, -1);

fn test_b18(s:ints) -> ints =
  let s1 = put_hubm_hdr(s, 34816, 32798) in
  let s2 = put_std_entry(s1, 16, 16, 0, 49) in
  mark_res(validate_bram(s2, 48), 40, 6, -1);

fn test_b19(s:ints) -> ints =
  let s1 = put_hubm_hdr(s, 34816, 32832) in
  let s2 = put_std_entry(s1, 16, 32, 0, 49) in
  mark_res(validate_bram(s2, 40), 41, 6, -1);

fn test_b20(s:ints) -> ints =
  let s1 = put_hubm_hdr(s, 34816, 32798) in
  let s2 = put_std_entry(s1, 16, 14, 0, 31) in
  mark_res(validate_bram(s2, 32), 42, 8, -1);

fn test_b21(s:ints) -> ints =
  let s1 = put_hubm_hdr(s, 34816, 32798) in
  let s2 = put_std_entry(s1, 16, 14, 0, 127) in
  mark_res(validate_bram(s2, 32), 43, 8, -1);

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

fn sum_step(s:ints, i:int, ctx:int) -> ints =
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
  let s3 = w(w(w(w(w(w(w(s2, 16000, 0), 16001, 0), 16002, 44), 16003, 0), 16004, 0), 16005, 1), 16006, 4740418) in
  let s4 = iterate(sum_step, 44, s3, 0) in
  let passed = r(s4, 16001) in
  w(s4, 16000, (passed == 44) ? 1 : 0);
