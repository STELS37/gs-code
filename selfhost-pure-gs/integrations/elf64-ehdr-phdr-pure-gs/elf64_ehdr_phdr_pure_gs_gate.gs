// elf64_ehdr_phdr_pure_gs_gate.gs
// Standalone deterministic Pure-GS zero-libc ELF64 Ehdr & Phdr security verifier
// Strict single-use linear s:ints, zero recursion, zero nested iterate, zero bit-31 shifts

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn clr_step(s:ints, i:int, base:int) -> ints = w(s, base + i, 0);
fn clr_range(s:ints, base:int, cnt:int) -> ints = iterate(clr_step, cnt, s, base);

fn u16_le(s:ints, off:int) -> int = r(s, off) + (r(s, off + 1) * 256);
fn u32_lo16_le(s:ints, off:int) -> int = r(s, off) + (r(s, off + 1) * 256);
fn u32_hi16_le(s:ints, off:int) -> int = r(s, off + 2) + (r(s, off + 3) * 256);
fn u32_le_safe(s:ints, off:int) -> int = r(s, off) + (r(s, off + 1) * 256) + (r(s, off + 2) * 65536) + (r(s, off + 3) * 16777216);
fn u32_is_zero(s:ints, off:int) -> int = (r(s, off) == 0 && r(s, off + 1) == 0 && r(s, off + 2) == 0 && r(s, off + 3) == 0) ? 1 : 0;

fn fail_e(s:ints, code:int) -> ints = w(w(s, 1024, 0), 1025, code);

// Power-of-2 check for non-negative value <= 0x40000000 (avoids bit-31 signed shifts)
fn is_pow2_or_zero(v:int) -> int = (v == 0) ? 1 : ((v > 0 && v <= 1073741824 && ((v & (v - 1)) == 0)) ? 1 : 0);

fn check_phdr_align(s:ints, base:int, is_load:int, p_off:int, p_fsz:int, p_al_hi_z:int, p_al:int, p_va_lo:int) -> ints =
  (p_al_hi_z == 0 || is_pow2_or_zero(p_al) == 0) ? fail_e(s, 16) :
  ((is_load == 1 && p_al > 0 && ((p_off & (p_al - 1)) != (p_va_lo & (p_al - 1)))) ? fail_e(s, 16) : s);

fn check_phdr_bounds(s:ints, base:int, is_load:int, p_off:int, p_fsz:int, p_msz:int, p_off_hz:int, p_fsz_hz:int, p_msz_hz:int, buf_len:int) -> ints =
  (p_off_hz == 0 || p_fsz_hz == 0 || p_msz_hz == 0) ? fail_e(s, 15) :
  ((is_load == 1 && p_fsz > p_msz) ? fail_e(s, 14) :
  ((p_fsz > 0 && (p_off > buf_len || p_fsz > (buf_len - p_off))) ? fail_e(s, 15) :
  check_phdr_align(s, base, is_load, p_off, p_fsz, u32_is_zero(s, base + 52), u32_le_safe(s, base + 48), u32_le_safe(s, base + 16))));

fn check_phdr_fields(s:ints, base:int, is_load:int, is_gnu_stack:int, flags_lo:int, buf_len:int) -> ints =
  ((is_load == 1 || is_gnu_stack == 1) && ((flags_lo & 3) == 3)) ? fail_e(w(s, 1038, r(s, 1038) + 1), 13) :
  check_phdr_bounds(s, base, is_load, u32_le_safe(s, base + 8), u32_le_safe(s, base + 32), u32_le_safe(s, base + 40), u32_is_zero(s, base + 12), u32_is_zero(s, base + 36), u32_is_zero(s, base + 44), buf_len);

fn bump_cnt(s:ints, idx:int) -> ints = w(s, idx, r(s, idx) + 1);

fn check_phdr_type(s:ints, base:int, lo16:int, hi16:int, strict_z:int, buf_len:int) -> ints =
  (hi16 == 0 && lo16 == 1) ? check_phdr_fields(bump_cnt(s, 1032), base, 1, 0, r(s, base + 4), buf_len) :
  ((hi16 == 0 && lo16 == 2) ? (strict_z == 1 ? fail_e(s, 12) : check_phdr_fields(bump_cnt(s, 1034), base, 0, 0, r(s, base + 4), buf_len)) :
  ((hi16 == 0 && lo16 == 3) ? (strict_z == 1 ? fail_e(s, 12) : check_phdr_fields(bump_cnt(s, 1033), base, 0, 0, r(s, base + 4), buf_len)) :
  ((hi16 == 0 && lo16 == 4) ? check_phdr_fields(bump_cnt(s, 1035), base, 0, 0, r(s, base + 4), buf_len) :
  ((hi16 == 25716 && lo16 == 58705) ? check_phdr_fields(bump_cnt(s, 1036), base, 0, 1, r(s, base + 4), buf_len) :
  ((hi16 == 25716 && lo16 == 58706) ? check_phdr_fields(bump_cnt(s, 1037), base, 0, 0, r(s, base + 4), buf_len) :
  fail_e(s, 11))))));

fn check_phdr_step(s:ints, i:int, phoff:int) -> ints =
  (r(s, 1024) == 0) ? s :
  check_phdr_type(s, phoff + (i * 56), u32_lo16_le(s, phoff + (i * 56)), u32_hi16_le(s, phoff + (i * 56)), r(s, 1031), r(s, 1030));

fn parse_phdrs(s:ints) -> ints =
  (r(s, 1024) == 0) ? s : iterate(check_phdr_step, r(s, 1029), s, r(s, 1028));

fn check_ehdr_table(s:ints, phoff:int, phnum:int, buf_len:int, phoff_hz:int) -> ints =
  (phnum < 1 || phnum > 16) ? fail_e(s, 10) :
  ((phoff_hz == 0 || phoff < 64 || phoff > buf_len || (phnum * 56) > (buf_len - phoff)) ? fail_e(s, 1) :
  parse_phdrs(w(w(s, 1028, phoff), 1029, phnum)));

fn check_ehdr_sizes(s:ints, e_ehsize:int, e_phentsize:int, buf_len:int) -> ints =
  (e_ehsize != 64 || e_phentsize != 56) ? fail_e(s, 9) :
  check_ehdr_table(s, u32_le_safe(s, 32), u16_le(s, 56), buf_len, u32_is_zero(s, 36));

fn check_ehdr_ver(s:ints, e_ver:int, e_ver_z:int, buf_len:int) -> ints =
  (e_ver != 1 || e_ver_z == 0) ? fail_e(s, 8) :
  check_ehdr_sizes(s, u16_le(s, 52), u16_le(s, 54), buf_len);

fn check_ehdr_mach(s:ints, e_mach:int, buf_len:int) -> ints =
  (e_mach != 62 && e_mach != 183 && e_mach != 243) ? fail_e(s, 7) :
  check_ehdr_ver(w(s, 1027, e_mach), u16_le(s, 20), (r(s, 22) == 0 && r(s, 23) == 0) ? 1 : 0, buf_len);

fn check_ehdr_type(s:ints, e_type:int, buf_len:int) -> ints =
  (e_type != 2 && e_type != 3) ? fail_e(s, 6) :
  check_ehdr_mach(w(s, 1026, e_type), u16_le(s, 18), buf_len);

fn check_ehdr_ident(s:ints, buf_len:int) -> ints =
  (r(s, 0) != 127 || r(s, 1) != 69 || r(s, 2) != 76 || r(s, 3) != 70) ? fail_e(s, 2) :
  ((r(s, 4) != 2) ? fail_e(s, 3) :
  ((r(s, 5) != 1) ? fail_e(s, 4) :
  ((r(s, 6) != 1) ? fail_e(s, 5) :
  check_ehdr_type(s, u16_le(s, 16), buf_len))));

fn init_state(s:ints, buf_len:int, strict_z:int) -> ints =
  w(w(w(w(clr_range(s, 1024, 16), 1024, 1), 1025, 0), 1030, buf_len), 1031, strict_z);

fn parse_elf64(s:ints, buf_len:int, strict_z:int) -> ints =
  (buf_len < 64) ? fail_e(init_state(s, buf_len, strict_z), 1) :
  check_ehdr_ident(init_state(s, buf_len, strict_z), buf_len);

fn count_step(s:ints, i:int, dummy:int) -> ints = w(s, 7938, r(s, 7938) + r(s, 7944 + i));
fn finalize_after(s:ints) -> ints =
  w(w(w(w(w(w(w(s, 7936, 1), 7937, 42), 7939, 42 - r(s, 7938)), 7940, 1), 7941, 1), 7942, (r(s, 7938) == 42) ? 1 : 0), 7943, 1162626614);
fn finalize(s:ints) -> ints = finalize_after(iterate(count_step, 42, w(s, 7938, 0), 0));

// Test 1: pos_exec_x86_64_strict
fn rec00(s:ints) -> ints = w(s, 7944, (r(s, 1024) == 1 && r(s, 1025) == 0) ? 1 : 0);
fn t00(s:ints) -> ints = rec00(parse_elf64(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 256), 0, 127), 1, 69), 2, 76), 3, 70), 4, 2), 5, 1), 6, 1), 16, 2), 18, 62), 20, 1), 32, 64), 52, 64), 54, 56), 56, 2), 64, 1), 68, 5), 82, 64), 90, 64), 97, 1), 105, 1), 113, 16), 120, 81), 121, 229), 122, 116), 123, 100), 124, 6), 168, 16), 256, 1));
// Test 2: pos_dyn_aarch64_strict
fn rec01(s:ints) -> ints = w(s, 7945, (r(s, 1024) == 1 && r(s, 1025) == 0) ? 1 : 0);
fn t01(s:ints) -> ints = rec01(parse_elf64(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 256), 0, 127), 1, 69), 2, 76), 3, 70), 4, 2), 5, 1), 6, 1), 16, 3), 18, 183), 20, 1), 32, 64), 52, 64), 54, 56), 56, 3), 64, 1), 68, 4), 81, 16), 89, 16), 96, 128), 104, 128), 113, 16), 120, 1), 124, 5), 128, 128), 136, 128), 137, 16), 144, 128), 145, 16), 152, 128), 161, 1), 169, 16), 176, 82), 177, 229), 178, 116), 179, 100), 180, 4), 184, 128), 192, 128), 193, 16), 200, 128), 201, 16), 208, 64), 216, 64), 224, 1), 256, 1));
// Test 3: pos_dyn_riscv_note
fn rec02(s:ints) -> ints = w(s, 7946, (r(s, 1024) == 1 && r(s, 1025) == 0) ? 1 : 0);
fn t02(s:ints) -> ints = rec02(parse_elf64(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 256), 0, 127), 1, 69), 2, 76), 3, 70), 4, 2), 5, 1), 6, 1), 16, 3), 18, 243), 20, 1), 32, 64), 52, 64), 54, 56), 56, 2), 64, 1), 68, 6), 81, 32), 89, 32), 96, 64), 105, 2), 113, 16), 120, 4), 124, 4), 128, 64), 136, 64), 137, 32), 144, 64), 145, 32), 152, 32), 160, 32), 168, 4), 256, 1));
// Test 4: pos_interp_nonstrict
fn rec03(s:ints) -> ints = w(s, 7947, (r(s, 1024) == 1 && r(s, 1025) == 0) ? 1 : 0);
fn t03(s:ints) -> ints = rec03(parse_elf64(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 256), 0, 127), 1, 69), 2, 76), 3, 70), 4, 2), 5, 1), 6, 1), 16, 2), 18, 62), 20, 1), 32, 64), 52, 64), 54, 56), 56, 2), 64, 1), 68, 5), 82, 64), 90, 64), 97, 1), 105, 1), 113, 16), 120, 3), 124, 4), 128, 64), 136, 64), 138, 64), 144, 64), 146, 64), 152, 28), 160, 28), 168, 1), 256, 0));
// Test 5: pos_dynamic_nonstrict
fn rec04(s:ints) -> ints = w(s, 7948, (r(s, 1024) == 1 && r(s, 1025) == 0) ? 1 : 0);
fn t04(s:ints) -> ints = rec04(parse_elf64(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 256), 0, 127), 1, 69), 2, 76), 3, 70), 4, 2), 5, 1), 6, 1), 16, 2), 18, 62), 20, 1), 32, 64), 52, 64), 54, 56), 56, 2), 64, 1), 68, 6), 82, 64), 90, 64), 97, 1), 105, 1), 113, 16), 120, 2), 124, 6), 128, 128), 136, 128), 138, 64), 144, 128), 146, 64), 152, 64), 160, 64), 168, 8), 256, 0));
// Test 6: pos_align_zero
fn rec05(s:ints) -> ints = w(s, 7949, (r(s, 1024) == 1 && r(s, 1025) == 0) ? 1 : 0);
fn t05(s:ints) -> ints = rec05(parse_elf64(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 256), 0, 127), 1, 69), 2, 76), 3, 70), 4, 2), 5, 1), 6, 1), 16, 2), 18, 62), 20, 1), 32, 64), 52, 64), 54, 56), 56, 1), 64, 1), 68, 5), 72, 13), 80, 52), 81, 18), 88, 52), 89, 18), 96, 100), 104, 200), 256, 1));
// Test 7: pos_align_64
fn rec06(s:ints) -> ints = w(s, 7950, (r(s, 1024) == 1 && r(s, 1025) == 0) ? 1 : 0);
fn t06(s:ints) -> ints = rec06(parse_elf64(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 256), 0, 127), 1, 69), 2, 76), 3, 70), 4, 2), 5, 1), 6, 1), 16, 2), 18, 62), 20, 1), 32, 64), 52, 64), 54, 56), 56, 1), 64, 1), 68, 5), 72, 64), 80, 64), 82, 64), 88, 64), 90, 64), 96, 100), 104, 100), 112, 64), 256, 1));
// Test 8: pos_bss_only_load
fn rec07(s:ints) -> ints = w(s, 7951, (r(s, 1024) == 1 && r(s, 1025) == 0) ? 1 : 0);
fn t07(s:ints) -> ints = rec07(parse_elf64(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 256), 0, 127), 1, 69), 2, 76), 3, 70), 4, 2), 5, 1), 6, 1), 16, 2), 18, 62), 20, 1), 32, 64), 52, 64), 54, 56), 56, 1), 64, 1), 68, 6), 82, 64), 90, 64), 105, 16), 113, 16), 256, 1));
// Test 9: pos_phoff_80
fn rec08(s:ints) -> ints = w(s, 7952, (r(s, 1024) == 1 && r(s, 1025) == 0) ? 1 : 0);
fn t08(s:ints) -> ints = rec08(parse_elf64(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 256), 0, 127), 1, 69), 2, 76), 3, 70), 4, 2), 5, 1), 6, 1), 16, 2), 18, 62), 20, 1), 32, 80), 52, 64), 54, 56), 56, 1), 80, 1), 84, 5), 98, 64), 106, 64), 112, 200), 120, 200), 129, 16), 256, 1));
// Test 10: pos_exact_len_120
fn rec09(s:ints) -> ints = w(s, 7953, (r(s, 1024) == 1 && r(s, 1025) == 0) ? 1 : 0);
fn t09(s:ints) -> ints = rec09(parse_elf64(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 256), 0, 127), 1, 69), 2, 76), 3, 70), 4, 2), 5, 1), 6, 1), 16, 2), 18, 62), 20, 1), 32, 64), 52, 64), 54, 56), 56, 1), 64, 1), 68, 5), 82, 64), 90, 64), 96, 120), 104, 120), 113, 16), 120, 1));
// Test 11: pos_gnu_stack_rw
fn rec10(s:ints) -> ints = w(s, 7954, (r(s, 1024) == 1 && r(s, 1025) == 0) ? 1 : 0);
fn t10(s:ints) -> ints = rec10(parse_elf64(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 256), 0, 127), 1, 69), 2, 76), 3, 70), 4, 2), 5, 1), 6, 1), 16, 2), 18, 62), 20, 1), 32, 64), 52, 64), 54, 56), 56, 1), 64, 81), 65, 229), 66, 116), 67, 100), 68, 6), 112, 16), 256, 1));
// Test 12: pos_load_r_and_x
fn rec11(s:ints) -> ints = w(s, 7955, (r(s, 1024) == 1 && r(s, 1025) == 0) ? 1 : 0);
fn t11(s:ints) -> ints = rec11(parse_elf64(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 256), 0, 127), 1, 69), 2, 76), 3, 70), 4, 2), 5, 1), 6, 1), 16, 2), 18, 62), 20, 1), 32, 64), 52, 64), 54, 56), 56, 2), 64, 1), 68, 4), 82, 64), 90, 64), 96, 64), 104, 64), 113, 16), 120, 1), 124, 1), 128, 64), 136, 64), 138, 64), 144, 64), 146, 64), 152, 64), 160, 64), 169, 16), 256, 1));
// Test 13: neg_short_63
fn rec12(s:ints) -> ints = w(s, 7956, (r(s, 1024) == 0 && r(s, 1025) == 1) ? 1 : 0);
fn t12(s:ints) -> ints = rec12(parse_elf64(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 256), 0, 127), 1, 69), 2, 76), 3, 70), 4, 2), 5, 1), 6, 1), 16, 2), 18, 62), 20, 1), 32, 64), 52, 64), 54, 56), 56, 2), 64, 1), 68, 5), 82, 64), 90, 64), 97, 1), 105, 1), 113, 16), 120, 81), 121, 229), 122, 116), 123, 100), 124, 6), 168, 16), 63, 1));
// Test 14: neg_bad_magic_0
fn rec13(s:ints) -> ints = w(s, 7957, (r(s, 1024) == 0 && r(s, 1025) == 2) ? 1 : 0);
fn t13(s:ints) -> ints = rec13(parse_elf64(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 256), 0, 126), 1, 69), 2, 76), 3, 70), 4, 2), 5, 1), 6, 1), 16, 2), 18, 62), 20, 1), 32, 64), 52, 64), 54, 56), 56, 2), 64, 1), 68, 5), 82, 64), 90, 64), 97, 1), 105, 1), 113, 16), 120, 81), 121, 229), 122, 116), 123, 100), 124, 6), 168, 16), 256, 1));
// Test 15: neg_bad_magic_3
fn rec14(s:ints) -> ints = w(s, 7958, (r(s, 1024) == 0 && r(s, 1025) == 2) ? 1 : 0);
fn t14(s:ints) -> ints = rec14(parse_elf64(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 256), 0, 127), 1, 69), 2, 76), 3, 71), 4, 2), 5, 1), 6, 1), 16, 2), 18, 62), 20, 1), 32, 64), 52, 64), 54, 56), 56, 2), 64, 1), 68, 5), 82, 64), 90, 64), 97, 1), 105, 1), 113, 16), 120, 81), 121, 229), 122, 116), 123, 100), 124, 6), 168, 16), 256, 1));
// Test 16: neg_ei_class_1
fn rec15(s:ints) -> ints = w(s, 7959, (r(s, 1024) == 0 && r(s, 1025) == 3) ? 1 : 0);
fn t15(s:ints) -> ints = rec15(parse_elf64(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 256), 0, 127), 1, 69), 2, 76), 3, 70), 4, 1), 5, 1), 6, 1), 16, 2), 18, 62), 20, 1), 32, 64), 52, 64), 54, 56), 56, 2), 64, 1), 68, 5), 82, 64), 90, 64), 97, 1), 105, 1), 113, 16), 120, 81), 121, 229), 122, 116), 123, 100), 124, 6), 168, 16), 256, 1));
// Test 17: neg_ei_data_2
fn rec16(s:ints) -> ints = w(s, 7960, (r(s, 1024) == 0 && r(s, 1025) == 4) ? 1 : 0);
fn t16(s:ints) -> ints = rec16(parse_elf64(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 256), 0, 127), 1, 69), 2, 76), 3, 70), 4, 2), 5, 2), 6, 1), 16, 2), 18, 62), 20, 1), 32, 64), 52, 64), 54, 56), 56, 2), 64, 1), 68, 5), 82, 64), 90, 64), 97, 1), 105, 1), 113, 16), 120, 81), 121, 229), 122, 116), 123, 100), 124, 6), 168, 16), 256, 1));
// Test 18: neg_ei_version_0
fn rec17(s:ints) -> ints = w(s, 7961, (r(s, 1024) == 0 && r(s, 1025) == 5) ? 1 : 0);
fn t17(s:ints) -> ints = rec17(parse_elf64(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 256), 0, 127), 1, 69), 2, 76), 3, 70), 4, 2), 5, 1), 16, 2), 18, 62), 20, 1), 32, 64), 52, 64), 54, 56), 56, 2), 64, 1), 68, 5), 82, 64), 90, 64), 97, 1), 105, 1), 113, 16), 120, 81), 121, 229), 122, 116), 123, 100), 124, 6), 168, 16), 256, 1));
// Test 19: neg_e_type_rel
fn rec18(s:ints) -> ints = w(s, 7962, (r(s, 1024) == 0 && r(s, 1025) == 6) ? 1 : 0);
fn t18(s:ints) -> ints = rec18(parse_elf64(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 256), 0, 127), 1, 69), 2, 76), 3, 70), 4, 2), 5, 1), 6, 1), 16, 1), 18, 62), 20, 1), 32, 64), 52, 64), 54, 56), 56, 2), 64, 1), 68, 5), 82, 64), 90, 64), 97, 1), 105, 1), 113, 16), 120, 81), 121, 229), 122, 116), 123, 100), 124, 6), 168, 16), 256, 1));
// Test 20: neg_e_type_core
fn rec19(s:ints) -> ints = w(s, 7963, (r(s, 1024) == 0 && r(s, 1025) == 6) ? 1 : 0);
fn t19(s:ints) -> ints = rec19(parse_elf64(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 256), 0, 127), 1, 69), 2, 76), 3, 70), 4, 2), 5, 1), 6, 1), 16, 4), 18, 62), 20, 1), 32, 64), 52, 64), 54, 56), 56, 2), 64, 1), 68, 5), 82, 64), 90, 64), 97, 1), 105, 1), 113, 16), 120, 81), 121, 229), 122, 116), 123, 100), 124, 6), 168, 16), 256, 1));
// Test 21: neg_e_machine_i386
fn rec20(s:ints) -> ints = w(s, 7964, (r(s, 1024) == 0 && r(s, 1025) == 7) ? 1 : 0);
fn t20(s:ints) -> ints = rec20(parse_elf64(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 256), 0, 127), 1, 69), 2, 76), 3, 70), 4, 2), 5, 1), 6, 1), 16, 2), 18, 3), 20, 1), 32, 64), 52, 64), 54, 56), 56, 2), 64, 1), 68, 5), 82, 64), 90, 64), 97, 1), 105, 1), 113, 16), 120, 81), 121, 229), 122, 116), 123, 100), 124, 6), 168, 16), 256, 1));
// Test 22: neg_e_machine_arm32
fn rec21(s:ints) -> ints = w(s, 7965, (r(s, 1024) == 0 && r(s, 1025) == 7) ? 1 : 0);
fn t21(s:ints) -> ints = rec21(parse_elf64(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 256), 0, 127), 1, 69), 2, 76), 3, 70), 4, 2), 5, 1), 6, 1), 16, 2), 18, 40), 20, 1), 32, 64), 52, 64), 54, 56), 56, 2), 64, 1), 68, 5), 82, 64), 90, 64), 97, 1), 105, 1), 113, 16), 120, 81), 121, 229), 122, 116), 123, 100), 124, 6), 168, 16), 256, 1));
// Test 23: neg_e_version_2
fn rec22(s:ints) -> ints = w(s, 7966, (r(s, 1024) == 0 && r(s, 1025) == 8) ? 1 : 0);
fn t22(s:ints) -> ints = rec22(parse_elf64(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 256), 0, 127), 1, 69), 2, 76), 3, 70), 4, 2), 5, 1), 6, 1), 16, 2), 18, 62), 20, 2), 32, 64), 52, 64), 54, 56), 56, 2), 64, 1), 68, 5), 82, 64), 90, 64), 97, 1), 105, 1), 113, 16), 120, 81), 121, 229), 122, 116), 123, 100), 124, 6), 168, 16), 256, 1));
// Test 24: neg_e_ehsize_52
fn rec23(s:ints) -> ints = w(s, 7967, (r(s, 1024) == 0 && r(s, 1025) == 9) ? 1 : 0);
fn t23(s:ints) -> ints = rec23(parse_elf64(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 256), 0, 127), 1, 69), 2, 76), 3, 70), 4, 2), 5, 1), 6, 1), 16, 2), 18, 62), 20, 1), 32, 64), 52, 52), 54, 56), 56, 2), 64, 1), 68, 5), 82, 64), 90, 64), 97, 1), 105, 1), 113, 16), 120, 81), 121, 229), 122, 116), 123, 100), 124, 6), 168, 16), 256, 1));
// Test 25: neg_e_phentsize_32
fn rec24(s:ints) -> ints = w(s, 7968, (r(s, 1024) == 0 && r(s, 1025) == 9) ? 1 : 0);
fn t24(s:ints) -> ints = rec24(parse_elf64(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 256), 0, 127), 1, 69), 2, 76), 3, 70), 4, 2), 5, 1), 6, 1), 16, 2), 18, 62), 20, 1), 32, 64), 52, 64), 54, 32), 56, 2), 64, 1), 68, 5), 82, 64), 90, 64), 97, 1), 105, 1), 113, 16), 120, 81), 121, 229), 122, 116), 123, 100), 124, 6), 168, 16), 256, 1));
// Test 26: neg_e_phnum_0
fn rec25(s:ints) -> ints = w(s, 7969, (r(s, 1024) == 0 && r(s, 1025) == 10) ? 1 : 0);
fn t25(s:ints) -> ints = rec25(parse_elf64(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 256), 0, 127), 1, 69), 2, 76), 3, 70), 4, 2), 5, 1), 6, 1), 16, 2), 18, 62), 20, 1), 32, 64), 52, 64), 54, 56), 64, 1), 68, 5), 82, 64), 90, 64), 97, 1), 105, 1), 113, 16), 120, 81), 121, 229), 122, 116), 123, 100), 124, 6), 168, 16), 256, 1));
// Test 27: neg_e_phnum_17
fn rec26(s:ints) -> ints = w(s, 7970, (r(s, 1024) == 0 && r(s, 1025) == 10) ? 1 : 0);
fn t26(s:ints) -> ints = rec26(parse_elf64(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 256), 0, 127), 1, 69), 2, 76), 3, 70), 4, 2), 5, 1), 6, 1), 16, 2), 18, 62), 20, 1), 32, 64), 52, 64), 54, 56), 56, 17), 64, 1), 68, 5), 82, 64), 90, 64), 97, 1), 105, 1), 113, 16), 120, 81), 121, 229), 122, 116), 123, 100), 124, 6), 168, 16), 256, 1));
// Test 28: neg_e_phoff_63
fn rec27(s:ints) -> ints = w(s, 7971, (r(s, 1024) == 0 && r(s, 1025) == 1) ? 1 : 0);
fn t27(s:ints) -> ints = rec27(parse_elf64(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 256), 0, 127), 1, 69), 2, 76), 3, 70), 4, 2), 5, 1), 6, 1), 16, 2), 18, 62), 20, 1), 32, 63), 52, 64), 54, 56), 56, 2), 64, 1), 68, 5), 82, 64), 90, 64), 97, 1), 105, 1), 113, 16), 120, 81), 121, 229), 122, 116), 123, 100), 124, 6), 168, 16), 256, 1));
// Test 29: neg_e_phoff_hi
fn rec28(s:ints) -> ints = w(s, 7972, (r(s, 1024) == 0 && r(s, 1025) == 1) ? 1 : 0);
fn t28(s:ints) -> ints = rec28(parse_elf64(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 256), 0, 127), 1, 69), 2, 76), 3, 70), 4, 2), 5, 1), 6, 1), 16, 2), 18, 62), 20, 1), 32, 64), 36, 1), 52, 64), 54, 56), 56, 2), 64, 1), 68, 5), 82, 64), 90, 64), 97, 1), 105, 1), 113, 16), 120, 81), 121, 229), 122, 116), 123, 100), 124, 6), 168, 16), 256, 1));
// Test 30: neg_phdr_oob
fn rec29(s:ints) -> ints = w(s, 7973, (r(s, 1024) == 0 && r(s, 1025) == 1) ? 1 : 0);
fn t29(s:ints) -> ints = rec29(parse_elf64(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 256), 0, 127), 1, 69), 2, 76), 3, 70), 4, 2), 5, 1), 6, 1), 16, 2), 18, 62), 20, 1), 32, 64), 52, 64), 54, 56), 56, 2), 64, 1), 68, 5), 82, 64), 90, 64), 96, 64), 104, 64), 113, 16), 120, 1), 124, 4), 128, 64), 136, 64), 138, 64), 144, 64), 146, 64), 152, 64), 160, 64), 169, 16), 175, 1));
// Test 31: neg_ptype_shlib
fn rec30(s:ints) -> ints = w(s, 7974, (r(s, 1024) == 0 && r(s, 1025) == 11) ? 1 : 0);
fn t30(s:ints) -> ints = rec30(parse_elf64(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 256), 0, 127), 1, 69), 2, 76), 3, 70), 4, 2), 5, 1), 6, 1), 16, 2), 18, 62), 20, 1), 32, 64), 52, 64), 54, 56), 56, 1), 64, 5), 68, 4), 112, 1), 256, 1));
// Test 32: neg_ptype_ehframe
fn rec31(s:ints) -> ints = w(s, 7975, (r(s, 1024) == 0 && r(s, 1025) == 11) ? 1 : 0);
fn t31(s:ints) -> ints = rec31(parse_elf64(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 256), 0, 127), 1, 69), 2, 76), 3, 70), 4, 2), 5, 1), 6, 1), 16, 2), 18, 62), 20, 1), 32, 64), 52, 64), 54, 56), 56, 1), 64, 80), 65, 229), 66, 116), 67, 100), 68, 4), 112, 4), 256, 1));
// Test 33: neg_strict_interp
fn rec32(s:ints) -> ints = w(s, 7976, (r(s, 1024) == 0 && r(s, 1025) == 12) ? 1 : 0);
fn t32(s:ints) -> ints = rec32(parse_elf64(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 256), 0, 127), 1, 69), 2, 76), 3, 70), 4, 2), 5, 1), 6, 1), 16, 2), 18, 62), 20, 1), 32, 64), 52, 64), 54, 56), 56, 2), 64, 1), 68, 5), 82, 64), 90, 64), 96, 128), 104, 128), 113, 16), 120, 3), 124, 4), 128, 64), 136, 64), 138, 64), 144, 64), 146, 64), 152, 28), 160, 28), 168, 1), 256, 1));
// Test 34: neg_strict_dynamic
fn rec33(s:ints) -> ints = w(s, 7977, (r(s, 1024) == 0 && r(s, 1025) == 12) ? 1 : 0);
fn t33(s:ints) -> ints = rec33(parse_elf64(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 256), 0, 127), 1, 69), 2, 76), 3, 70), 4, 2), 5, 1), 6, 1), 16, 2), 18, 62), 20, 1), 32, 64), 52, 64), 54, 56), 56, 2), 64, 1), 68, 5), 82, 64), 90, 64), 96, 128), 104, 128), 113, 16), 120, 2), 124, 6), 128, 128), 136, 128), 138, 64), 144, 128), 146, 64), 152, 64), 160, 64), 168, 8), 256, 1));
// Test 35: neg_wx_load_3
fn rec34(s:ints) -> ints = w(s, 7978, (r(s, 1024) == 0 && r(s, 1025) == 13) ? 1 : 0);
fn t34(s:ints) -> ints = rec34(parse_elf64(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 256), 0, 127), 1, 69), 2, 76), 3, 70), 4, 2), 5, 1), 6, 1), 16, 2), 18, 62), 20, 1), 32, 64), 52, 64), 54, 56), 56, 1), 64, 1), 68, 3), 82, 64), 90, 64), 96, 128), 104, 128), 113, 16), 256, 1));
// Test 36: neg_wx_load_7
fn rec35(s:ints) -> ints = w(s, 7979, (r(s, 1024) == 0 && r(s, 1025) == 13) ? 1 : 0);
fn t35(s:ints) -> ints = rec35(parse_elf64(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 256), 0, 127), 1, 69), 2, 76), 3, 70), 4, 2), 5, 1), 6, 1), 16, 2), 18, 62), 20, 1), 32, 64), 52, 64), 54, 56), 56, 1), 64, 1), 68, 7), 82, 64), 90, 64), 96, 128), 104, 128), 113, 16), 256, 1));
// Test 37: neg_wx_stack_7
fn rec36(s:ints) -> ints = w(s, 7980, (r(s, 1024) == 0 && r(s, 1025) == 13) ? 1 : 0);
fn t36(s:ints) -> ints = rec36(parse_elf64(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 256), 0, 127), 1, 69), 2, 76), 3, 70), 4, 2), 5, 1), 6, 1), 16, 2), 18, 62), 20, 1), 32, 64), 52, 64), 54, 56), 56, 1), 64, 81), 65, 229), 66, 116), 67, 100), 68, 7), 112, 16), 256, 1));
// Test 38: neg_filesz_gt_memsz
fn rec37(s:ints) -> ints = w(s, 7981, (r(s, 1024) == 0 && r(s, 1025) == 14) ? 1 : 0);
fn t37(s:ints) -> ints = rec37(parse_elf64(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 256), 0, 127), 1, 69), 2, 76), 3, 70), 4, 2), 5, 1), 6, 1), 16, 2), 18, 62), 20, 1), 32, 64), 52, 64), 54, 56), 56, 1), 64, 1), 68, 5), 82, 64), 90, 64), 96, 200), 104, 100), 113, 16), 256, 1));
// Test 39: neg_offset_filesz_oob
fn rec38(s:ints) -> ints = w(s, 7982, (r(s, 1024) == 0 && r(s, 1025) == 15) ? 1 : 0);
fn t38(s:ints) -> ints = rec38(parse_elf64(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 256), 0, 127), 1, 69), 2, 76), 3, 70), 4, 2), 5, 1), 6, 1), 16, 2), 18, 62), 20, 1), 32, 64), 52, 64), 54, 56), 56, 1), 64, 1), 68, 5), 72, 200), 80, 200), 82, 64), 88, 200), 90, 64), 96, 100), 104, 100), 113, 16), 256, 1));
// Test 40: neg_align_not_pow2
fn rec39(s:ints) -> ints = w(s, 7983, (r(s, 1024) == 0 && r(s, 1025) == 16) ? 1 : 0);
fn t39(s:ints) -> ints = rec39(parse_elf64(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 256), 0, 127), 1, 69), 2, 76), 3, 70), 4, 2), 5, 1), 6, 1), 16, 2), 18, 62), 20, 1), 32, 64), 52, 64), 54, 56), 56, 1), 64, 1), 68, 5), 82, 64), 90, 64), 96, 128), 104, 128), 112, 255), 113, 15), 256, 1));
// Test 41: neg_align_mismatch
fn rec40(s:ints) -> ints = w(s, 7984, (r(s, 1024) == 0 && r(s, 1025) == 16) ? 1 : 0);
fn t40(s:ints) -> ints = rec40(parse_elf64(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 256), 0, 127), 1, 69), 2, 76), 3, 70), 4, 2), 5, 1), 6, 1), 16, 2), 18, 62), 20, 1), 32, 64), 52, 64), 54, 56), 56, 1), 64, 1), 68, 5), 72, 64), 80, 128), 82, 64), 88, 128), 90, 64), 96, 128), 104, 128), 113, 16), 256, 1));
// Test 42: neg_filesz_hi_overflow
fn rec41(s:ints) -> ints = w(s, 7985, (r(s, 1024) == 0 && r(s, 1025) == 15) ? 1 : 0);
fn t41(s:ints) -> ints = rec41(parse_elf64(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 256), 0, 127), 1, 69), 2, 76), 3, 70), 4, 2), 5, 1), 6, 1), 16, 2), 18, 62), 20, 1), 32, 64), 52, 64), 54, 56), 56, 1), 64, 1), 68, 5), 82, 64), 90, 64), 96, 16), 100, 1), 104, 16), 108, 1), 113, 16), 256, 1));

fn rb1(s:ints) -> ints = t06(t05(t04(t03(t02(t01(t00(s)))))));
fn rb2(s:ints) -> ints = t13(t12(t11(t10(t09(t08(t07(s)))))));
fn rb3(s:ints) -> ints = t20(t19(t18(t17(t16(t15(t14(s)))))));
fn rb4(s:ints) -> ints = t27(t26(t25(t24(t23(t22(t21(s)))))));
fn rb5(s:ints) -> ints = t34(t33(t32(t31(t30(t29(t28(s)))))));
fn rb6(s:ints) -> ints = t41(t40(t39(t38(t37(t36(t35(s)))))));
fn main(s:ints) -> ints = finalize(rb6(rb5(rb4(rb3(rb2(rb1(s)))))));
