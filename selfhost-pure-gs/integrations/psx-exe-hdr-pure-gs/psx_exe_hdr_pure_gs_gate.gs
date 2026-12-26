// psx_exe_hdr_pure_gs_gate.gs
// Standalone deterministic Pure-GS zero-libc PlayStation 1 PS-X EXE 2048-byte header validator.
// Task: psx-exe-hdr-pure-gs (BL-051)

// --- Memory layout in s:ints (8192 words) ---
// 0..255: header byte buffer (one byte 0..255 per word)
// 7936..7943: [magic, overall_ok, pc, tc, hdr_ok, addr_ok, lic_ok, reserved=1]
// 7944..7987: 44 per-test pass flags (1=PASS, 0=FAIL)
// 7990: scratch test buf_len
// 7991: scratch validation ok flag
// 7995: scratch pass counter

fn set_le32_bytes(s: ints, off: int, b0: int, b1: int, b2: int, b3: int) -> ints =
  let s1 = ints_set(s, off, b0) in
  let s2 = ints_set(s1, off + 1, b1) in
  let s3 = ints_set(s2, off + 2, b2) in
  ints_set(s3, off + 3, b3);

fn clear_byte(s: ints, idx: int) -> ints =
  ints_set(s, idx, 0);

fn set_lic_byte(s: ints, idx: int) -> ints =
  ints_set(s, 76 + idx, 83);

fn init_psx_exe(s: ints, buf_len: int) -> ints =
  let s1 = iterate(clear_byte, 128, s) in
  // Magic 'PS-X EXE' (0x00..0x07)
  let s2 = ints_set(s1, 0, 80) in
  let s3 = ints_set(s2, 1, 83) in
  let s4 = ints_set(s3, 2, 45) in
  let s5 = ints_set(s4, 3, 88) in
  let s6 = ints_set(s5, 4, 32) in
  let s7 = ints_set(s6, 5, 69) in
  let s8 = ints_set(s7, 6, 88) in
  let s9 = ints_set(s8, 7, 69) in
  // pc0 = 0x80010000
  let s10 = set_le32_bytes(s9, 16, 0, 0, 1, 128) in
  // gp0 = 0x00000000
  let s11 = set_le32_bytes(s10, 20, 0, 0, 0, 0) in
  // t_addr = 0x80010000
  let s12 = set_le32_bytes(s11, 24, 0, 0, 1, 128) in
  // t_size = 0x00000800 (2048 bytes)
  let s13 = set_le32_bytes(s12, 28, 0, 8, 0, 0) in
  // s_addr = 0x801FFFF0
  let s14 = set_le32_bytes(s13, 48, 240, 255, 31, 128) in
  // s_size = 0x00000000
  let s15 = set_le32_bytes(s14, 52, 0, 0, 0, 0) in
  // license marker at 0x4C (76)
  let s16 = iterate(set_lic_byte, 16, s15) in
  ints_set(s16, 7990, buf_len);

// Check a 4-byte LE32 address is KSEG0 (0x80) or KUSEG (0x00) in 2MB RAM and word-aligned
fn check_ram_addr(s: ints, off: int, allow_zero: int) -> int =
  let b0 = ints_get(s, off, 0) in
  let b1 = ints_get(s, off + 1, 0) in
  let b2 = ints_get(s, off + 2, 0) in
  let b3 = ints_get(s, off + 3, 0) in
  let is_zero = (b0 + b1 + b2 + b3) == 0 ? 1 : 0 in
  let ok_seg = (b3 == 128 ? 1 : (b3 == 0 ? 1 : 0)) in
  let ok_ram = (b2 < 32 ? 1 : 0) in
  let ok_al = (b0 % 4 == 0 ? 1 : 0) in
  (is_zero == 1 ? allow_zero : ((ok_seg + ok_ram + ok_al) == 3 ? 1 : 0));

// Return low-24-bit offset inside 2MB RAM (only valid after check_ram_addr)
fn addr_off24(s: ints, off: int) -> int =
  let b0 = ints_get(s, off, 0) in
  let b1 = ints_get(s, off + 1, 0) in
  let b2 = ints_get(s, off + 2, 0) in
  b0 + b1 * 256 + b2 * 65536;

fn check_magic(s: ints) -> int =
  let m0 = ints_get(s, 0, 0) in
  let m1 = ints_get(s, 1, 0) in
  let m2 = ints_get(s, 2, 0) in
  let m3 = ints_get(s, 3, 0) in
  let m4 = ints_get(s, 4, 0) in
  let m5 = ints_get(s, 5, 0) in
  let m6 = ints_get(s, 6, 0) in
  let m7 = ints_get(s, 7, 0) in
  let a = (m0 == 80 ? 1 : 0) + (m1 == 83 ? 1 : 0) + (m2 == 45 ? 1 : 0) + (m3 == 88 ? 1 : 0) in
  let b = (m4 == 32 ? 1 : 0) + (m5 == 69 ? 1 : 0) + (m6 == 88 ? 1 : 0) + (m7 == 69 ? 1 : 0) in
  (a + b) == 8 ? 1 : 0;

fn check_res8(s: ints) -> int =
  let r0 = ints_get(s, 8, 0) + ints_get(s, 9, 0) + ints_get(s, 10, 0) + ints_get(s, 11, 0) in
  let r1 = ints_get(s, 12, 0) + ints_get(s, 13, 0) + ints_get(s, 14, 0) + ints_get(s, 15, 0) in
  (r0 + r1) == 0 ? 1 : 0;

fn check_lic_step(s: ints, idx: int) -> ints =
  let prev = ints_get(s, 7991, 0) in
  let ch = ints_get(s, 76 + idx, 0) in
  let ok = (ch == 0 ? 1 : (ch >= 32 ? (ch <= 126 ? 1 : 0) : 0)) in
  ints_set(s, 7991, (prev == 1 ? (ok == 1 ? 1 : 0) : 0));

fn check_non_neg_le32(s: ints, off: int) -> int =
  let b3 = ints_get(s, off + 3, 0) in
  b3 < 128 ? 1 : 0;

fn validate_psx_exe(s: ints, buf_len: int) -> ints =
  let ok_len = buf_len >= 2048 ? 1 : 0 in
  let ok_mag = check_magic(s) in
  let ok_res = check_res8(s) in
  let ok_pc = check_ram_addr(s, 16, 0) in
  let ok_gp = check_ram_addr(s, 20, 1) in
  let ok_ta = check_ram_addr(s, 24, 0) in
  let ts0 = ints_get(s, 28, 0) in
  let ts1 = ints_get(s, 29, 0) in
  let ts2 = ints_get(s, 30, 0) in
  let ts3 = ints_get(s, 31, 0) in
  let ts_nz = (ts0 + ts1 + ts2 + ts3) > 0 ? 1 : 0 in
  let ts_align = (ts0 == 0 ? (ts1 % 8 == 0 ? 1 : 0) : 0) in
  let ts_b3 = ts3 == 0 ? 1 : 0 in
  let ts_val = ts0 + ts1 * 256 + ts2 * 65536 in
  let ta_off = addr_off24(s, 24) in
  let ok_tfit = (ts_b3 == 1 ? (ta_off + ts_val <= 2097152 ? 1 : 0) : 0) in
  let ok_ts = (ts_nz + ts_align + ts_b3 + ok_tfit) == 4 ? 1 : 0 in
  let ok_da = check_ram_addr(s, 32, 1) in
  let ok_ds = check_non_neg_le32(s, 36) in
  let ok_ba = check_ram_addr(s, 40, 1) in
  let ok_bs = check_non_neg_le32(s, 44) in
  let ok_sa = check_ram_addr(s, 48, 1) in
  let ok_ss = check_non_neg_le32(s, 52) in
  let core = ok_len + ok_mag + ok_res + ok_pc + ok_gp + ok_ta + ok_ts + ok_da + ok_ds + ok_ba + ok_bs + ok_sa + ok_ss in
  let s1 = ints_set(s, 7991, core == 13 ? 1 : 0) in
  iterate(check_lic_step, 52, s1);

fn mark_case(s: ints, test_id: int, expected: int) -> ints =
  let got = ints_get(s, 7991, 0) in
  let pass = (got == expected) ? 1 : 0 in
  ints_set(s, 7944 + test_id, pass);

fn sum_pass_step(s: ints, idx: int) -> ints =
  let acc = ints_get(s, 7995, 0) in
  let fl = ints_get(s, 7944 + idx, 0) in
  ints_set(s, 7995, acc + fl);

fn test_0_valid_basic_2048(s: ints) -> ints =
  let sb = init_psx_exe(s, 2048) in
  let bl = ints_get(sb, 7990, 0) in
  let sv = validate_psx_exe(sb, bl) in
  mark_case(sv, 0, 1);

fn test_1_valid_with_payload(s: ints) -> ints =
  let sb = init_psx_exe(s, 4096) in
  let bl = ints_get(sb, 7990, 0) in
  let sv = validate_psx_exe(sb, bl) in
  mark_case(sv, 1, 1);

fn test_2_valid_kuseg_pc_ta(s: ints) -> ints =
  let sb =
    let s1 = init_psx_exe(s, 2048) in
    let s2 = set_le32_bytes(s1, 16, 0, 0, 1, 0) in
    set_le32_bytes(s2, 24, 0, 0, 1, 0)
  in
  let bl = ints_get(sb, 7990, 0) in
  let sv = validate_psx_exe(sb, bl) in
  mark_case(sv, 2, 1);

fn test_3_valid_pc_aligned_4(s: ints) -> ints =
  let sb =
    let s1 = init_psx_exe(s, 2048) in
    set_le32_bytes(s1, 16, 4, 0, 1, 128)
  in
  let bl = ints_get(sb, 7990, 0) in
  let sv = validate_psx_exe(sb, bl) in
  mark_case(sv, 3, 1);

fn test_4_valid_gp_nonzero(s: ints) -> ints =
  let sb =
    let s1 = init_psx_exe(s, 2048) in
    set_le32_bytes(s1, 20, 16, 0, 2, 128)
  in
  let bl = ints_get(sb, 7990, 0) in
  let sv = validate_psx_exe(sb, bl) in
  mark_case(sv, 4, 1);

fn test_5_valid_tsize_4096(s: ints) -> ints =
  let sb =
    let s1 = init_psx_exe(s, 6144) in
    set_le32_bytes(s1, 28, 0, 16, 0, 0)
  in
  let bl = ints_get(sb, 7990, 0) in
  let sv = validate_psx_exe(sb, bl) in
  mark_case(sv, 5, 1);

fn test_6_valid_tsize_64k(s: ints) -> ints =
  let sb =
    let s1 = init_psx_exe(s, 67584) in
    set_le32_bytes(s1, 28, 0, 0, 1, 0)
  in
  let bl = ints_get(sb, 7990, 0) in
  let sv = validate_psx_exe(sb, bl) in
  mark_case(sv, 6, 1);

fn test_7_valid_tsize_exact_ram_end(s: ints) -> ints =
  let sb =
    let s1 = init_psx_exe(s, 2048) in
    let s2 = set_le32_bytes(s1, 24, 0, 248, 31, 128) in
    set_le32_bytes(s2, 28, 0, 8, 0, 0)
  in
  let bl = ints_get(sb, 7990, 0) in
  let sv = validate_psx_exe(sb, bl) in
  mark_case(sv, 7, 1);

fn test_8_valid_d_addr_kseg0(s: ints) -> ints =
  let sb =
    let s1 = init_psx_exe(s, 2048) in
    let s2 = set_le32_bytes(s1, 32, 0, 0, 2, 128) in
    set_le32_bytes(s2, 36, 0, 4, 0, 0)
  in
  let bl = ints_get(sb, 7990, 0) in
  let sv = validate_psx_exe(sb, bl) in
  mark_case(sv, 8, 1);

fn test_9_valid_b_addr_kseg0(s: ints) -> ints =
  let sb =
    let s1 = init_psx_exe(s, 2048) in
    let s2 = set_le32_bytes(s1, 40, 0, 0, 3, 128) in
    set_le32_bytes(s2, 44, 0, 2, 0, 0)
  in
  let bl = ints_get(sb, 7990, 0) in
  let sv = validate_psx_exe(sb, bl) in
  mark_case(sv, 9, 1);

fn test_10_valid_s_addr_zero(s: ints) -> ints =
  let sb =
    let s1 = init_psx_exe(s, 2048) in
    set_le32_bytes(s1, 48, 0, 0, 0, 0)
  in
  let bl = ints_get(sb, 7990, 0) in
  let sv = validate_psx_exe(sb, bl) in
  mark_case(sv, 10, 1);

fn test_11_valid_empty_lic(s: ints) -> ints =
  let sb =
    let s1 = init_psx_exe(s, 2048) in
    ints_set(s1, 76, 0)
  in
  let bl = ints_get(sb, 7990, 0) in
  let sv = validate_psx_exe(sb, bl) in
  mark_case(sv, 11, 1);

fn test_12_reject_len_0(s: ints) -> ints =
  let sb = init_psx_exe(s, 0) in
  let bl = ints_get(sb, 7990, 0) in
  let sv = validate_psx_exe(sb, bl) in
  mark_case(sv, 12, 0);

fn test_13_reject_len_128(s: ints) -> ints =
  let sb = init_psx_exe(s, 128) in
  let bl = ints_get(sb, 7990, 0) in
  let sv = validate_psx_exe(sb, bl) in
  mark_case(sv, 13, 0);

fn test_14_reject_len_2047(s: ints) -> ints =
  let sb = init_psx_exe(s, 2047) in
  let bl = ints_get(sb, 7990, 0) in
  let sv = validate_psx_exe(sb, bl) in
  mark_case(sv, 14, 0);

fn test_15_reject_magic_b0(s: ints) -> ints =
  let sb = let s1 = init_psx_exe(s, 2048) in ints_set(s1, 0, 88) in
  let bl = ints_get(sb, 7990, 0) in
  let sv = validate_psx_exe(sb, bl) in
  mark_case(sv, 15, 0);

fn test_16_reject_magic_b1(s: ints) -> ints =
  let sb = let s1 = init_psx_exe(s, 2048) in ints_set(s1, 1, 88) in
  let bl = ints_get(sb, 7990, 0) in
  let sv = validate_psx_exe(sb, bl) in
  mark_case(sv, 16, 0);

fn test_17_reject_magic_b2(s: ints) -> ints =
  let sb = let s1 = init_psx_exe(s, 2048) in ints_set(s1, 2, 95) in
  let bl = ints_get(sb, 7990, 0) in
  let sv = validate_psx_exe(sb, bl) in
  mark_case(sv, 17, 0);

fn test_18_reject_magic_b3(s: ints) -> ints =
  let sb = let s1 = init_psx_exe(s, 2048) in ints_set(s1, 3, 89) in
  let bl = ints_get(sb, 7990, 0) in
  let sv = validate_psx_exe(sb, bl) in
  mark_case(sv, 18, 0);

fn test_19_reject_magic_b4(s: ints) -> ints =
  let sb = let s1 = init_psx_exe(s, 2048) in ints_set(s1, 4, 95) in
  let bl = ints_get(sb, 7990, 0) in
  let sv = validate_psx_exe(sb, bl) in
  mark_case(sv, 19, 0);

fn test_20_reject_magic_b5(s: ints) -> ints =
  let sb = let s1 = init_psx_exe(s, 2048) in ints_set(s1, 5, 101) in
  let bl = ints_get(sb, 7990, 0) in
  let sv = validate_psx_exe(sb, bl) in
  mark_case(sv, 20, 0);

fn test_21_reject_magic_b7(s: ints) -> ints =
  let sb = let s1 = init_psx_exe(s, 2048) in ints_set(s1, 7, 0) in
  let bl = ints_get(sb, 7990, 0) in
  let sv = validate_psx_exe(sb, bl) in
  mark_case(sv, 21, 0);

fn test_22_reject_res_8(s: ints) -> ints =
  let sb = let s1 = init_psx_exe(s, 2048) in ints_set(s1, 8, 1) in
  let bl = ints_get(sb, 7990, 0) in
  let sv = validate_psx_exe(sb, bl) in
  mark_case(sv, 22, 0);

fn test_23_reject_res_12(s: ints) -> ints =
  let sb = let s1 = init_psx_exe(s, 2048) in ints_set(s1, 12, 255) in
  let bl = ints_get(sb, 7990, 0) in
  let sv = validate_psx_exe(sb, bl) in
  mark_case(sv, 23, 0);

fn test_24_reject_res_15(s: ints) -> ints =
  let sb = let s1 = init_psx_exe(s, 2048) in ints_set(s1, 15, 1) in
  let bl = ints_get(sb, 7990, 0) in
  let sv = validate_psx_exe(sb, bl) in
  mark_case(sv, 24, 0);

fn test_25_reject_pc0_zero(s: ints) -> ints =
  let sb = let s1 = init_psx_exe(s, 2048) in set_le32_bytes(s1, 16, 0, 0, 0, 0) in
  let bl = ints_get(sb, 7990, 0) in
  let sv = validate_psx_exe(sb, bl) in
  mark_case(sv, 25, 0);

fn test_26_reject_pc0_unaligned_1(s: ints) -> ints =
  let sb = let s1 = init_psx_exe(s, 2048) in set_le32_bytes(s1, 16, 1, 0, 1, 128) in
  let bl = ints_get(sb, 7990, 0) in
  let sv = validate_psx_exe(sb, bl) in
  mark_case(sv, 26, 0);

fn test_27_reject_pc0_unaligned_2(s: ints) -> ints =
  let sb = let s1 = init_psx_exe(s, 2048) in set_le32_bytes(s1, 16, 2, 0, 1, 128) in
  let bl = ints_get(sb, 7990, 0) in
  let sv = validate_psx_exe(sb, bl) in
  mark_case(sv, 27, 0);

fn test_28_reject_pc0_bad_seg_kseg1(s: ints) -> ints =
  let sb = let s1 = init_psx_exe(s, 2048) in set_le32_bytes(s1, 16, 0, 0, 1, 160) in
  let bl = ints_get(sb, 7990, 0) in
  let sv = validate_psx_exe(sb, bl) in
  mark_case(sv, 28, 0);

fn test_29_reject_pc0_over_2mb(s: ints) -> ints =
  let sb = let s1 = init_psx_exe(s, 2048) in set_le32_bytes(s1, 16, 0, 0, 32, 128) in
  let bl = ints_get(sb, 7990, 0) in
  let sv = validate_psx_exe(sb, bl) in
  mark_case(sv, 29, 0);

fn test_30_reject_gp0_unaligned(s: ints) -> ints =
  let sb = let s1 = init_psx_exe(s, 2048) in set_le32_bytes(s1, 20, 3, 0, 1, 128) in
  let bl = ints_get(sb, 7990, 0) in
  let sv = validate_psx_exe(sb, bl) in
  mark_case(sv, 30, 0);

fn test_31_reject_taddr_zero(s: ints) -> ints =
  let sb = let s1 = init_psx_exe(s, 2048) in set_le32_bytes(s1, 24, 0, 0, 0, 0) in
  let bl = ints_get(sb, 7990, 0) in
  let sv = validate_psx_exe(sb, bl) in
  mark_case(sv, 31, 0);

fn test_32_reject_taddr_unaligned(s: ints) -> ints =
  let sb = let s1 = init_psx_exe(s, 2048) in set_le32_bytes(s1, 24, 2, 0, 1, 128) in
  let bl = ints_get(sb, 7990, 0) in
  let sv = validate_psx_exe(sb, bl) in
  mark_case(sv, 32, 0);

fn test_33_reject_taddr_over_2mb(s: ints) -> ints =
  let sb = let s1 = init_psx_exe(s, 2048) in set_le32_bytes(s1, 24, 0, 0, 32, 128) in
  let bl = ints_get(sb, 7990, 0) in
  let sv = validate_psx_exe(sb, bl) in
  mark_case(sv, 33, 0);

fn test_34_reject_tsize_zero(s: ints) -> ints =
  let sb = let s1 = init_psx_exe(s, 2048) in set_le32_bytes(s1, 28, 0, 0, 0, 0) in
  let bl = ints_get(sb, 7990, 0) in
  let sv = validate_psx_exe(sb, bl) in
  mark_case(sv, 34, 0);

fn test_35_reject_tsize_not_mult_2048_lo(s: ints) -> ints =
  let sb = let s1 = init_psx_exe(s, 2048) in set_le32_bytes(s1, 28, 1, 8, 0, 0) in
  let bl = ints_get(sb, 7990, 0) in
  let sv = validate_psx_exe(sb, bl) in
  mark_case(sv, 35, 0);

fn test_36_reject_tsize_not_mult_2048_b1(s: ints) -> ints =
  let sb = let s1 = init_psx_exe(s, 2048) in set_le32_bytes(s1, 28, 0, 4, 0, 0) in
  let bl = ints_get(sb, 7990, 0) in
  let sv = validate_psx_exe(sb, bl) in
  mark_case(sv, 36, 0);

fn test_37_reject_tsize_bit31(s: ints) -> ints =
  let sb = let s1 = init_psx_exe(s, 2048) in set_le32_bytes(s1, 28, 0, 8, 0, 128) in
  let bl = ints_get(sb, 7990, 0) in
  let sv = validate_psx_exe(sb, bl) in
  mark_case(sv, 37, 0);

fn test_38_reject_tsize_overflow_ram(s: ints) -> ints =
  let sb =
    let s1 = init_psx_exe(s, 2048) in
    let s2 = set_le32_bytes(s1, 24, 0, 248, 31, 128) in
    set_le32_bytes(s2, 28, 0, 16, 0, 0)
  in
  let bl = ints_get(sb, 7990, 0) in
  let sv = validate_psx_exe(sb, bl) in
  mark_case(sv, 38, 0);

fn test_39_reject_dsize_bit31(s: ints) -> ints =
  let sb = let s1 = init_psx_exe(s, 2048) in set_le32_bytes(s1, 36, 0, 0, 0, 128) in
  let bl = ints_get(sb, 7990, 0) in
  let sv = validate_psx_exe(sb, bl) in
  mark_case(sv, 39, 0);

fn test_40_reject_bsize_bit31(s: ints) -> ints =
  let sb = let s1 = init_psx_exe(s, 2048) in set_le32_bytes(s1, 44, 0, 0, 0, 128) in
  let bl = ints_get(sb, 7990, 0) in
  let sv = validate_psx_exe(sb, bl) in
  mark_case(sv, 40, 0);

fn test_41_reject_saddr_unaligned(s: ints) -> ints =
  let sb = let s1 = init_psx_exe(s, 2048) in set_le32_bytes(s1, 48, 242, 255, 31, 128) in
  let bl = ints_get(sb, 7990, 0) in
  let sv = validate_psx_exe(sb, bl) in
  mark_case(sv, 41, 0);

fn test_42_reject_lic_ctrl(s: ints) -> ints =
  let sb = let s1 = init_psx_exe(s, 2048) in ints_set(s1, 80, 7) in
  let bl = ints_get(sb, 7990, 0) in
  let sv = validate_psx_exe(sb, bl) in
  mark_case(sv, 42, 0);

fn test_43_reject_lic_high(s: ints) -> ints =
  let sb = let s1 = init_psx_exe(s, 2048) in ints_set(s1, 80, 128) in
  let bl = ints_get(sb, 7990, 0) in
  let sv = validate_psx_exe(sb, bl) in
  mark_case(sv, 43, 0);

fn run_suite(s: ints) -> ints =
  let s1 = test_0_valid_basic_2048(s) in
  let s2 = test_1_valid_with_payload(s1) in
  let s3 = test_2_valid_kuseg_pc_ta(s2) in
  let s4 = test_3_valid_pc_aligned_4(s3) in
  let s5 = test_4_valid_gp_nonzero(s4) in
  let s6 = test_5_valid_tsize_4096(s5) in
  let s7 = test_6_valid_tsize_64k(s6) in
  let s8 = test_7_valid_tsize_exact_ram_end(s7) in
  let s9 = test_8_valid_d_addr_kseg0(s8) in
  let s10 = test_9_valid_b_addr_kseg0(s9) in
  let s11 = test_10_valid_s_addr_zero(s10) in
  let s12 = test_11_valid_empty_lic(s11) in
  let s13 = test_12_reject_len_0(s12) in
  let s14 = test_13_reject_len_128(s13) in
  let s15 = test_14_reject_len_2047(s14) in
  let s16 = test_15_reject_magic_b0(s15) in
  let s17 = test_16_reject_magic_b1(s16) in
  let s18 = test_17_reject_magic_b2(s17) in
  let s19 = test_18_reject_magic_b3(s18) in
  let s20 = test_19_reject_magic_b4(s19) in
  let s21 = test_20_reject_magic_b5(s20) in
  let s22 = test_21_reject_magic_b7(s21) in
  let s23 = test_22_reject_res_8(s22) in
  let s24 = test_23_reject_res_12(s23) in
  let s25 = test_24_reject_res_15(s24) in
  let s26 = test_25_reject_pc0_zero(s25) in
  let s27 = test_26_reject_pc0_unaligned_1(s26) in
  let s28 = test_27_reject_pc0_unaligned_2(s27) in
  let s29 = test_28_reject_pc0_bad_seg_kseg1(s28) in
  let s30 = test_29_reject_pc0_over_2mb(s29) in
  let s31 = test_30_reject_gp0_unaligned(s30) in
  let s32 = test_31_reject_taddr_zero(s31) in
  let s33 = test_32_reject_taddr_unaligned(s32) in
  let s34 = test_33_reject_taddr_over_2mb(s33) in
  let s35 = test_34_reject_tsize_zero(s34) in
  let s36 = test_35_reject_tsize_not_mult_2048_lo(s35) in
  let s37 = test_36_reject_tsize_not_mult_2048_b1(s36) in
  let s38 = test_37_reject_tsize_bit31(s37) in
  let s39 = test_38_reject_tsize_overflow_ram(s38) in
  let s40 = test_39_reject_dsize_bit31(s39) in
  let s41 = test_40_reject_bsize_bit31(s40) in
  let s42 = test_41_reject_saddr_unaligned(s41) in
  let s43 = test_42_reject_lic_ctrl(s42) in
  let s44 = test_43_reject_lic_high(s43) in
  let sz0 = ints_set(s44, 7995, 0) in
  let sz1 = iterate(sum_pass_step, 44, sz0) in
  let pc = ints_get(sz1, 7995, 0) in
  let tc = 44 in
  let overall = (pc == tc) ? 1 : 0 in
  let r0 = ints_set(sz1, 7936, 1347639348) in
  let r1 = ints_set(r0, 7937, overall) in
  let r2 = ints_set(r1, 7938, pc) in
  let r3 = ints_set(r2, 7939, tc) in
  let r4 = ints_set(r3, 7940, overall) in
  let r5 = ints_set(r4, 7941, overall) in
  let r6 = ints_set(r5, 7942, overall) in
  ints_set(r6, 7943, 1);

fn main(s: ints) -> ints = run_suite(s);
