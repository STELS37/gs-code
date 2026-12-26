// Acorn BBC Micro .dsd double-sided interleaved 80-track DFS disc image validator
// Pure-GS S1 zero-libc static ELF64 self-test gate (44/44 vectors)
// Strict linear s:ints, zero recursion, zero nested iterate, no signed i32 bit-31 shifts.
// Avoids reserved keyword `record`.
//
// Memory map (geo=8192):
//   0..3071    : .dsd track-0 buffer (side 0 at 0x000..0x1FF, side 1 at 0xA00..0xBFF)
//   7800       : overall_valid (1=valid, 0=invalid)
//   7801       : err_code
//                0=OK
//                1=ERR_TRUNC (buf_len < 3072)
//                2=ERR_TITLE_CHAR (disc title byte not printable ASCII 32..126)
//                3=ERR_LAST_OFF (last_entry_offset % 8 != 0 || > 248)
//                4=ERR_TOTAL_SECTORS (total_sectors < 1 || > 800)
//                5=ERR_FILE_NAME (filename byte not printable ASCII 32..126)
//                6=ERR_FILE_DIR (directory byte (b & 0x7F) not printable ASCII 32..126)
//                7=ERR_START_SECTOR (entry start_sector > total_sectors)
//   7802       : current side base (0 or 2560)
//   7803       : n_entries (last_entry_offset / 8)
//   7804       : total_sectors
//   7805       : boot_opt
//   7806       : bad_title_flag
//   7807       : bad_entry_err
//   7936..7987 : ABI result slots (overall, passed, total, first_fail, g1, g2, g3, magic, per-test 1..44)

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn __l_clr_step(s:ints, i:int, ctx:int) -> ints = w(s, i, 0);
fn clr_buf(s:ints) -> ints = iterate(__l_clr_step, 3072, s, 0);

fn is_print(c:int) -> int = (c >= 32 && c <= 126) ? 1 : 0;

fn __l_title_step(s:ints, i:int, base:int) -> ints =
  let ch = i < 8 ? r(s, base + i) : r(s, base + 256 + (i - 8)) in
  is_print(ch) == 0 ? w(s, 7806, 1) : s;

fn __l_entry_err(s:ints, idx:int, base:int, tsec:int) -> int =
  let s0 = base + 8 + idx * 8 in
  let s1 = base + 256 + 8 + idx * 8 in
  let n_ok = (is_print(r(s, s0)) == 1 && is_print(r(s, s0 + 1)) == 1 &&
              is_print(r(s, s0 + 2)) == 1 && is_print(r(s, s0 + 3)) == 1 &&
              is_print(r(s, s0 + 4)) == 1 && is_print(r(s, s0 + 5)) == 1 &&
              is_print(r(s, s0 + 6)) == 1) ? 1 : 0 in
  let d_ok = is_print(r(s, s0 + 7) % 128) in
  let st_sec = (r(s, s1 + 6) % 4) * 256 + r(s, s1 + 7) in
  n_ok == 0 ? 5 :
  (d_ok == 0 ? 6 :
  (st_sec > tsec ? 7 : 0));

fn __l_walk_step(s:ints, i:int, base:int) -> ints =
  let n = r(s, 7803) in
  let tsec = r(s, 7804) in
  (r(s, 7807) == 0 && i < n) ?
    (let e = __l_entry_err(s, i, base, tsec) in e == 0 ? s : w(s, 7807, e)) :
    s;

fn __l_check_side(s:ints, base:int) -> ints =
  let s0 = w(w(w(s, 7802, base), 7806, 0), 7807, 0) in
  let s1 = iterate(__l_title_step, 12, s0, base) in
  let last_off = r(s1, base + 261) in
  let b106 = r(s1, base + 262) in
  let b107 = r(s1, base + 263) in
  let boot_opt = (b106 / 16) % 4 in
  let tsec = (b106 % 4) * 256 + b107 in
  let n = last_off / 8 in
  let s2 = w(w(w(s1, 7803, n), 7804, tsec), 7805, boot_opt) in
  let hdr_e =
    r(s2, 7806) != 0 ? 2 :
    ((last_off % 8 != 0 || last_off > 248) ? 3 :
    ((tsec < 1 || tsec > 800) ? 4 : 0)) in
  let s3 = hdr_e == 0 ? iterate(__l_walk_step, 31, s2, base) : s2 in
  let final_e = hdr_e != 0 ? hdr_e : r(s3, 7807) in
  (r(s3, 7800) == 1 && final_e != 0) ? w(w(s3, 7800, 0), 7801, final_e) : s3;

fn validate_dsd(s:ints, buf_len:int) -> ints =
  let s0 = w(w(s, 7800, 1), 7801, 0) in
  buf_len < 3072 ? w(w(s0, 7800, 0), 7801, 1) :
    let s1 = __l_check_side(s0, 0) in
    r(s1, 7800) == 1 ? __l_check_side(s1, 2560) : s1;

// Fixture helpers
fn __l_fill_space_step(s:ints, i:int, base:int) -> ints =
  let pos = i < 8 ? (base + i) : (base + 256 + (i - 8)) in
  w(s, pos, 32);

fn __l_set_side_hdr(s:ints, base:int, last_off:int, boot_opt:int, tsec:int) -> ints =
  let s1 = iterate(__l_fill_space_step, 12, s, base) in
  let s2 = w(s1, base + 261, last_off) in
  let b106 = (boot_opt % 4) * 16 + (tsec / 256) % 4 in
  let b107 = tsec % 256 in
  w(w(s2, base + 262, b106), base + 263, b107);

fn __l_set_entry(s:ints, base:int, idx:int, ch:int, dir:int, st_sec:int) -> ints =
  let s0 = base + 8 + idx * 8 in
  let s1 = base + 256 + 8 + idx * 8 in
  let s2 = w(w(w(w(w(w(w(w(s, s0, ch), s0 + 1, ch), s0 + 2, ch), s0 + 3, ch), s0 + 4, ch), s0 + 5, ch), s0 + 6, ch), s0 + 7, dir) in
  w(w(s2, s1 + 6, (st_sec / 256) % 4), s1 + 7, st_sec % 256);

fn __l_fill_31_step(s:ints, i:int, base:int) -> ints =
  __l_set_entry(s, base, i, 65, 36, i + 2);
fn __l_fill_31(s:ints, base:int) -> ints = iterate(__l_fill_31_step, 31, s, base);

// Standard valid double-sided .dsd track-0 fixture:
// Side 0: 2 entries, 800 sectors, boot_opt=3; Side 1: 1 entry, 800 sectors, boot_opt=0
fn __l_basic(s:ints) -> ints =
  let s1 = clr_buf(s) in
  let s2 = __l_set_side_hdr(s1, 0, 16, 3, 800) in
  let s3 = __l_set_entry(s2, 0, 0, 66, 36, 2) in
  let s4 = __l_set_entry(s3, 0, 1, 77, 164, 10) in
  let s5 = __l_set_side_hdr(s4, 2560, 8, 0, 800) in
  __l_set_entry(s5, 2560, 0, 83, 36, 2);

fn __l_rec(s:ints, t:int, exp_ok:int, exp_err:int) -> ints =
  let pass = (r(s, 7800) == exp_ok && r(s, 7801) == exp_err) ? 1 : 0 in
  w(s, 7943 + t, pass);

// Group 1: Truncation, side 0 title, last_entry_offset, total_sectors (tests 1..15)
fn __l_t1(s:ints) -> ints = __l_rec(validate_dsd(__l_basic(s), 3072), 1, 1, 0);
fn __l_t2(s:ints) -> ints = __l_rec(validate_dsd(__l_basic(s), 4096), 2, 1, 0);
fn __l_t3(s:ints) -> ints = __l_rec(validate_dsd(__l_basic(s), 0), 3, 0, 1);
fn __l_t4(s:ints) -> ints = __l_rec(validate_dsd(__l_basic(s), 3071), 4, 0, 1);
fn __l_t5(s:ints) -> ints = __l_rec(validate_dsd(w(__l_basic(s), 0, 31), 3072), 5, 0, 2);
fn __l_t6(s:ints) -> ints = __l_rec(validate_dsd(w(__l_basic(s), 7, 127), 3072), 6, 0, 2);
fn __l_t7(s:ints) -> ints = __l_rec(validate_dsd(w(__l_basic(s), 256, 0), 3072), 7, 0, 2);
fn __l_t8(s:ints) -> ints = __l_rec(validate_dsd(w(__l_basic(s), 259, 128), 3072), 8, 0, 2);
fn __l_t9(s:ints) -> ints = __l_rec(validate_dsd(w(__l_basic(s), 261, 0), 3072), 9, 1, 0);
fn __l_t10(s:ints) -> ints = __l_rec(validate_dsd(w(__l_basic(s), 261, 248), 3072), 10, 0, 5);
fn __l_t11(s:ints) -> ints = __l_rec(validate_dsd(w(__l_basic(s), 261, 9), 3072), 11, 0, 3);
fn __l_t12(s:ints) -> ints = __l_rec(validate_dsd(w(__l_basic(s), 261, 249), 3072), 12, 0, 3);
fn __l_t13(s:ints) -> ints = __l_rec(validate_dsd(w(__l_basic(s), 261, 255), 3072), 13, 0, 3);
fn __l_t14(s:ints) -> ints = __l_rec(validate_dsd(w(w(__l_basic(s), 262, 0), 263, 0), 3072), 14, 0, 4);
fn __l_t15(s:ints) -> ints = __l_rec(validate_dsd(w(w(__l_basic(s), 262, 3), 263, 33), 3072), 15, 0, 4);

fn __l_group1(s:ints) -> ints =
  let s1 = __l_t1(s) in
  let s2 = __l_t2(s1) in
  let s3 = __l_t3(s2) in
  let s4 = __l_t4(s3) in
  let s5 = __l_t5(s4) in
  let s6 = __l_t6(s5) in
  let s7 = __l_t7(s6) in
  let s8 = __l_t8(s7) in
  let s9 = __l_t9(s8) in
  let s10 = __l_t10(s9) in
  let s11 = __l_t11(s10) in
  let s12 = __l_t12(s11) in
  let s13 = __l_t13(s12) in
  let s14 = __l_t14(s13) in
  __l_t15(s14);

// Group 2: Side 0 entries, filenames, dirs (with locked bit), start_sector, 31-entry fill (tests 16..30)
fn __l_t16(s:ints) -> ints = __l_rec(validate_dsd(w(__l_basic(s), 8, 10), 3072), 16, 0, 5);
fn __l_t17(s:ints) -> ints = __l_rec(validate_dsd(w(__l_basic(s), 14, 127), 3072), 17, 0, 5);
fn __l_t18(s:ints) -> ints = __l_rec(validate_dsd(w(__l_basic(s), 16, 200), 3072), 18, 0, 5);
fn __l_t19(s:ints) -> ints = __l_rec(validate_dsd(w(__l_basic(s), 15, 0), 3072), 19, 0, 6);
fn __l_t20(s:ints) -> ints = __l_rec(validate_dsd(w(__l_basic(s), 15, 128), 3072), 20, 0, 6);
fn __l_t21(s:ints) -> ints = __l_rec(validate_dsd(w(__l_basic(s), 15, 255), 3072), 21, 0, 6);
fn __l_t22(s:ints) -> ints = __l_rec(validate_dsd(w(__l_basic(s), 15, 164), 3072), 22, 1, 0);
fn __l_t23(s:ints) -> ints = __l_rec(validate_dsd(__l_set_entry(__l_basic(s), 0, 0, 66, 36, 800), 3072), 23, 1, 0);
fn __l_t24(s:ints) -> ints = __l_rec(validate_dsd(__l_set_entry(__l_basic(s), 0, 0, 66, 36, 801), 3072), 24, 0, 7);
fn __l_t25(s:ints) -> ints = __l_rec(validate_dsd(__l_set_entry(__l_basic(s), 0, 1, 77, 36, 1023), 3072), 25, 0, 7);
fn __l_t26(s:ints) -> ints = __l_rec(validate_dsd(__l_fill_31(w(__l_basic(s), 261, 248), 0), 3072), 26, 1, 0);
fn __l_t27(s:ints) -> ints = __l_rec(validate_dsd(w(__l_fill_31(w(__l_basic(s), 261, 248), 0), 8 + 30 * 8, 1), 3072), 27, 0, 5);
fn __l_t28(s:ints) -> ints = __l_rec(validate_dsd(__l_set_entry(__l_fill_31(w(__l_basic(s), 261, 248), 0), 0, 30, 65, 36, 801), 3072), 28, 0, 7);
fn __l_t29(s:ints) -> ints = __l_rec(validate_dsd(w(w(__l_basic(s), 262, 0), 263, 10), 3072), 29, 1, 0);
fn __l_t30(s:ints) -> ints = __l_rec(validate_dsd(w(w(__l_basic(s), 262, 0), 263, 9), 3072), 30, 0, 7);

fn __l_group2(s:ints) -> ints =
  let s1 = __l_t16(s) in
  let s2 = __l_t17(s1) in
  let s3 = __l_t18(s2) in
  let s4 = __l_t19(s3) in
  let s5 = __l_t20(s4) in
  let s6 = __l_t21(s5) in
  let s7 = __l_t22(s6) in
  let s8 = __l_t23(s7) in
  let s9 = __l_t24(s8) in
  let s10 = __l_t25(s9) in
  let s11 = __l_t26(s10) in
  let s12 = __l_t27(s11) in
  let s13 = __l_t28(s12) in
  let s14 = __l_t29(s13) in
  __l_t30(s14);

// Group 3: Side 1 interleaved validation (offset 0xA00 = 2560) & edge cases (tests 31..44)
fn __l_t31(s:ints) -> ints = __l_rec(validate_dsd(w(__l_basic(s), 2560, 0), 3072), 31, 0, 2);
fn __l_t32(s:ints) -> ints = __l_rec(validate_dsd(w(__l_basic(s), 2567, 127), 3072), 32, 0, 2);
fn __l_t33(s:ints) -> ints = __l_rec(validate_dsd(w(__l_basic(s), 2816, 1), 3072), 33, 0, 2);
fn __l_t34(s:ints) -> ints = __l_rec(validate_dsd(w(__l_basic(s), 2819, 255), 3072), 34, 0, 2);
fn __l_t35(s:ints) -> ints = __l_rec(validate_dsd(w(__l_basic(s), 2821, 0), 3072), 35, 1, 0);
fn __l_t36(s:ints) -> ints = __l_rec(validate_dsd(w(__l_basic(s), 2821, 4), 3072), 36, 0, 3);
fn __l_t37(s:ints) -> ints = __l_rec(validate_dsd(w(__l_basic(s), 2821, 252), 3072), 37, 0, 3);
fn __l_t38(s:ints) -> ints = __l_rec(validate_dsd(w(w(__l_basic(s), 2822, 0), 2823, 0), 3072), 38, 0, 4);
fn __l_t39(s:ints) -> ints = __l_rec(validate_dsd(w(w(__l_basic(s), 2822, 3), 2823, 33), 3072), 39, 0, 4);
fn __l_t40(s:ints) -> ints = __l_rec(validate_dsd(w(__l_basic(s), 2568, 9), 3072), 40, 0, 5);
fn __l_t41(s:ints) -> ints = __l_rec(validate_dsd(w(__l_basic(s), 2575, 159), 3072), 41, 0, 6);
fn __l_t42(s:ints) -> ints = __l_rec(validate_dsd(__l_set_entry(__l_basic(s), 2560, 0, 83, 36, 801), 3072), 42, 0, 7);
fn __l_t43(s:ints) -> ints = __l_rec(validate_dsd(__l_set_entry(__l_basic(s), 2560, 0, 83, 164, 400), 3072), 43, 1, 0);
fn __l_t44(s:ints) -> ints = __l_rec(validate_dsd(__l_fill_31(w(__l_basic(s), 2821, 248), 2560), 3072), 44, 1, 0);

fn __l_group3(s:ints) -> ints =
  let s1 = __l_t31(s) in
  let s2 = __l_t32(s1) in
  let s3 = __l_t33(s2) in
  let s4 = __l_t34(s3) in
  let s5 = __l_t35(s4) in
  let s6 = __l_t36(s5) in
  let s7 = __l_t37(s6) in
  let s8 = __l_t38(s7) in
  let s9 = __l_t39(s8) in
  let s10 = __l_t40(s9) in
  let s11 = __l_t41(s10) in
  let s12 = __l_t42(s11) in
  let s13 = __l_t43(s12) in
  __l_t44(s13);

fn __l_sum_step(s:ints, i:int, ctx:int) -> ints =
  let p = r(s, 7944 + i) in
  let s1 = w(s, 7937, r(s, 7937) + p) in
  (p == 0 && r(s1, 7939) == 0) ? w(s1, 7939, i + 1) : s1;

fn __l_g1_step(s:ints, i:int, ctx:int) -> ints = w(s, 7940, r(s, 7940) + r(s, 7944 + i));
fn __l_g2_step(s:ints, i:int, ctx:int) -> ints = w(s, 7941, r(s, 7941) + r(s, 7959 + i));
fn __l_g3_step(s:ints, i:int, ctx:int) -> ints = w(s, 7942, r(s, 7942) + r(s, 7974 + i));

fn finalize(s:ints) -> ints =
  let s0 = w(w(w(w(w(w(w(s, 7936, 0), 7937, 0), 7938, 44), 7939, 0), 7940, 0), 7941, 0), 7942, 0) in
  let s1 = iterate(__l_sum_step, 44, s0, 0) in
  let s2 = iterate(__l_g1_step, 15, s1, 0) in
  let s3 = iterate(__l_g2_step, 15, s2, 0) in
  let s4 = iterate(__l_g3_step, 14, s3, 0) in
  let overall = r(s4, 7937) == 44 ? 1 : 0 in
  let g1 = r(s4, 7940) == 15 ? 1 : 0 in
  let g2 = r(s4, 7941) == 15 ? 1 : 0 in
  let g3 = r(s4, 7942) == 14 ? 1 : 0 in
  w(w(w(w(w(s4, 7936, overall), 7940, g1), 7941, g2), 7942, g3), 7943, 1146307634);

fn main(s:ints) -> ints =
  let s1 = __l_group1(s) in
  let s2 = __l_group2(s1) in
  let s3 = __l_group3(s2) in
  finalize(s3);
