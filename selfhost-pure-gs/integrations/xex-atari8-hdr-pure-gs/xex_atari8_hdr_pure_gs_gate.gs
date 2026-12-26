// xex_atari8_hdr_pure_gs_gate.gs
// Standalone deterministic Pure-GS zero-libc Atari 8-bit .xex DOS binary header & segment validator.
// Task: xex-atari8-hdr-pure-gs (BL-051)

// --- Memory layout in s:ints (8192 words) ---
// 0..1023: byte buffer (one byte 0..255 per word)
// 7936..7943: [magic, overall_ok, pc, tc, hdr_ok, seg_ok, vec_ok, reserved=1]
// 7944..7987: 44 per-test pass flags (1=PASS, 0=FAIL)
// 7990: scratch test buf_len
// 7991: scratch validation ok flag
// 7992: scratch walk pos
// 7993: scratch seg_count
// 7994: scratch has_runad
// 7995: scratch has_initad
// 7996: scratch done flag
// 7997: scratch pass counter
// 7998: scratch expect_runad (-1 = ignore)
// 7999: scratch expect_initad (-1 = ignore)

fn le16(s: ints, off: int) -> int =
  let lo = ints_get(s, off, 0) in
  let hi = ints_get(s, off + 1, 0) in
  lo + hi * 256;

fn set_le16(s: ints, off: int, val: int) -> ints =
  let lo = val % 256 in
  let hi = (val / 256) % 256 in
  let s1 = ints_set(s, off, lo) in
  ints_set(s1, off + 1, hi);

fn clear_byte(s: ints, idx: int) -> ints =
  ints_set(s, idx, 0);

fn write_seg_at(s: ints, off: int, sa: int, ea: int) -> ints =
  let s1 = set_le16(s, off, sa) in
  set_le16(s1, off + 2, ea);

fn write_seg_sep_at(s: ints, off: int, sa: int, ea: int) -> ints =
  let s1 = set_le16(s, off, 65535) in
  let s2 = set_le16(s1, off + 2, sa) in
  set_le16(s2, off + 4, ea);

// Write a minimal 5-byte segment (start=0x2000+idx, end=0x2000+idx, 1-byte payload) at 2 + idx*5
fn write_tiny_seg(s: ints, idx: int) -> ints =
  let base = 2 + idx * 5 in
  let addr = 8192 + idx in
  let s1 = set_le16(s, base, addr) in
  let s2 = set_le16(s1, base + 2, addr) in
  ints_set(s2, base + 4, 234);

fn init_xex(s: ints, buf_len: int) -> ints =
  let s1 = iterate(clear_byte, 256, s) in
  let s2 = ints_set(s1, 0, 255) in
  let s3 = ints_set(s2, 1, 255) in
  let s4 = ints_set(s3, 7990, buf_len) in
  let s5 = ints_set(s4, 7998, -1) in
  ints_set(s5, 7999, -1);

fn init_single_seg(s: ints, sa: int, ea: int, extra_len: int) -> ints =
  let sz = ea >= sa ? ea - sa + 1 : 1 in
  let bl = 2 + 4 + sz + extra_len in
  let s1 = init_xex(s, bl) in
  write_seg_at(s1, 2, sa, ea);

fn init_n_segs(s: ints, n: int) -> ints =
  let s1 = init_xex(s, 2 + n * 5) in
  iterate(write_tiny_seg, n, s1);

fn walk_seg_step(s: ints, idx: int) -> ints =
  let ok = ints_get(s, 7991, 0) in
  let done = ints_get(s, 7996, 0) in
  let pos = ints_get(s, 7992, 0) in
  let buf_len = ints_get(s, 7990, 0) in
  let seg_cnt = ints_get(s, 7993, 0) in
  let has_run = ints_get(s, 7994, 0) in
  let has_init = ints_get(s, 7995, 0) in
  let active = (ok == 1 ? (done == 0 ? 1 : 0) : 0) in
  let has_w0 = (pos + 2 <= buf_len ? 1 : 0) in
  let w0 = (active == 1 ? (has_w0 == 1 ? le16(s, pos) : 0) : 0) in
  let is_sep = (seg_cnt > 0 ? (w0 == 65535 ? 1 : 0) : 0) in
  let p1 = (is_sep == 1 ? pos + 2 : pos) in
  let has_hdr = (p1 + 4 <= buf_len ? 1 : 0) in
  let sa = (active == 1 ? (has_hdr == 1 ? le16(s, p1) : 0) : 0) in
  let ea = (active == 1 ? (has_hdr == 1 ? le16(s, p1 + 2) : 0) : 0) in
  let ok_sa = (sa != 65535 ? 1 : 0) in
  let ok_range = (ea >= sa ? 1 : 0) in
  let seg_sz = (ok_range == 1 ? ea - sa + 1 : 0) in
  let next_pos = p1 + 4 + seg_sz in
  let ok_fit = (next_pos <= buf_len ? 1 : 0) in
  let step_ok = (active == 1 ? (has_w0 == 1 ? (has_hdr == 1 ? (ok_sa == 1 ? (ok_range == 1 ? (ok_fit == 1 ? 1 : 0) : 0) : 0) : 0) : 0) : ok) in
  let new_pos = (active == 1 ? (step_ok == 1 ? next_pos : pos) : pos) in
  let new_cnt = (active == 1 ? (step_ok == 1 ? seg_cnt + 1 : seg_cnt) : seg_cnt) in
  let new_done = (active == 1 ? (step_ok == 1 ? (new_pos == buf_len ? 1 : 0) : 0) : done) in
  let is_run = (sa == 736 ? (ea == 737 ? 1 : 0) : 0) in
  let is_init = (sa == 738 ? (ea == 739 ? 1 : 0) : 0) in
  let new_run = (active == 1 ? (step_ok == 1 ? (is_run == 1 ? 1 : has_run) : has_run) : has_run) in
  let new_init = (active == 1 ? (step_ok == 1 ? (is_init == 1 ? 1 : has_init) : has_init) : has_init) in
  let s1 = ints_set(s, 7991, step_ok) in
  let s2 = ints_set(s1, 7992, new_pos) in
  let s3 = ints_set(s2, 7993, new_cnt) in
  let s4 = ints_set(s3, 7994, new_run) in
  let s5 = ints_set(s4, 7995, new_init) in
  ints_set(s5, 7996, new_done);

fn validate_xex(s: ints, buf_len: int) -> ints =
  let b0 = ints_get(s, 0, 0) in
  let b1 = ints_get(s, 1, 0) in
  let init_ok = (buf_len >= 7 ? (b0 == 255 ? (b1 == 255 ? 1 : 0) : 0) : 0) in
  let s1 = ints_set(s, 7990, buf_len) in
  let s2 = ints_set(s1, 7991, init_ok) in
  let s3 = ints_set(s2, 7992, 2) in
  let s4 = ints_set(s3, 7993, 0) in
  let s5 = ints_set(s4, 7994, 0) in
  let s6 = ints_set(s5, 7995, 0) in
  let s7 = ints_set(s6, 7996, 0) in
  let s8 = iterate(walk_seg_step, 32, s7) in
  let ok_w = ints_get(s8, 7991, 0) in
  let done_w = ints_get(s8, 7996, 0) in
  let cnt_w = ints_get(s8, 7993, 0) in
  let final_ok = (ok_w == 1 ? (done_w == 1 ? (cnt_w >= 1 ? 1 : 0) : 0) : 0) in
  ints_set(s8, 7991, final_ok);

fn mark_case(s: ints, test_id: int, expected: int) -> ints =
  let got = ints_get(s, 7991, 0) in
  let er = ints_get(s, 7998, -1) in
  let ei = ints_get(s, 7999, -1) in
  let hr = ints_get(s, 7994, 0) in
  let hi = ints_get(s, 7995, 0) in
  let ok_r = (er == -1 ? 1 : (hr == er ? 1 : 0)) in
  let ok_i = (ei == -1 ? 1 : (hi == ei ? 1 : 0)) in
  let pass = (got == expected ? (ok_r == 1 ? (ok_i == 1 ? 1 : 0) : 0) : 0) in
  ints_set(s, 7944 + test_id, pass);

fn sum_pass_step(s: ints, idx: int) -> ints =
  let acc = ints_get(s, 7997, 0) in
  let fl = ints_get(s, 7944 + idx, 0) in
  ints_set(s, 7997, acc + fl);

fn test_0_valid_1byte_seg(s: ints) -> ints =
  let sb = init_single_seg(s, 8192, 8192, 0) in
  let bl = ints_get(sb, 7990, 0) in
  let sv = validate_xex(sb, bl) in
  mark_case(sv, 0, 1);

fn test_1_valid_16byte_seg(s: ints) -> ints =
  let sb = init_single_seg(s, 8192, 8207, 0) in
  let bl = ints_get(sb, 7990, 0) in
  let sv = validate_xex(sb, bl) in
  mark_case(sv, 1, 1);

fn test_2_valid_64byte_seg(s: ints) -> ints =
  let sb = init_single_seg(s, 16384, 16447, 0) in
  let bl = ints_get(sb, 7990, 0) in
  let sv = validate_xex(sb, bl) in
  mark_case(sv, 2, 1);

fn test_3_valid_addr_0000(s: ints) -> ints =
  let sb = init_single_seg(s, 0, 3, 0) in
  let bl = ints_get(sb, 7990, 0) in
  let sv = validate_xex(sb, bl) in
  mark_case(sv, 3, 1);

fn test_4_valid_addr_fffe(s: ints) -> ints =
  let sb = init_single_seg(s, 65534, 65534, 0) in
  let bl = ints_get(sb, 7990, 0) in
  let sv = validate_xex(sb, bl) in
  mark_case(sv, 4, 1);

fn test_5_valid_addr_fff0_4(s: ints) -> ints =
  let sb = init_single_seg(s, 65520, 65523, 0) in
  let bl = ints_get(sb, 7990, 0) in
  let sv = validate_xex(sb, bl) in
  mark_case(sv, 5, 1);

fn test_6_valid_addr_2000_200f(s: ints) -> ints =
  let sb = init_single_seg(s, 8192, 8207, 0) in
  let bl = ints_get(sb, 7990, 0) in
  let sv = validate_xex(sb, bl) in
  mark_case(sv, 6, 1);

fn test_7_valid_runad_detected(s: ints) -> ints =
  let sb =
    let s1 = init_single_seg(s, 736, 737, 0) in
    let s2 = ints_set(s1, 7998, 1) in
    ints_set(s2, 7999, 0)
  in
  let bl = ints_get(sb, 7990, 0) in
  let sv = validate_xex(sb, bl) in
  mark_case(sv, 7, 1);

fn test_8_valid_initad_detected(s: ints) -> ints =
  let sb =
    let s1 = init_single_seg(s, 738, 739, 0) in
    let s2 = ints_set(s1, 7998, 0) in
    ints_set(s2, 7999, 1)
  in
  let bl = ints_get(sb, 7990, 0) in
  let sv = validate_xex(sb, bl) in
  mark_case(sv, 8, 1);

fn test_9_valid_code_plus_runad(s: ints) -> ints =
  let sb =
    let s1 = init_xex(s, 2 + 8 + 6) in
    let s2 = write_seg_at(s1, 2, 8192, 8195) in
    let s3 = write_seg_at(s2, 10, 736, 737) in
    let s4 = ints_set(s3, 7998, 1) in
    ints_set(s4, 7999, 0)
  in
  let bl = ints_get(sb, 7990, 0) in
  let sv = validate_xex(sb, bl) in
  mark_case(sv, 9, 1);

fn test_10_valid_code_plus_init_run(s: ints) -> ints =
  let sb =
    let s1 = init_xex(s, 2 + 8 + 6 + 6) in
    let s2 = write_seg_at(s1, 2, 8192, 8195) in
    let s3 = write_seg_at(s2, 10, 738, 739) in
    let s4 = write_seg_at(s3, 16, 736, 737) in
    let s5 = ints_set(s4, 7998, 1) in
    ints_set(s5, 7999, 1)
  in
  let bl = ints_get(sb, 7990, 0) in
  let sv = validate_xex(sb, bl) in
  mark_case(sv, 10, 1);

fn test_11_valid_sep_2_segs(s: ints) -> ints =
  let sb =
    let s1 = init_xex(s, 2 + 5 + 7) in
    let s2 = write_seg_at(s1, 2, 8192, 8192) in
    write_seg_sep_at(s2, 7, 8193, 8193)
  in
  let bl = ints_get(sb, 7990, 0) in
  let sv = validate_xex(sb, bl) in
  mark_case(sv, 11, 1);

fn test_12_valid_sep_before_runad(s: ints) -> ints =
  let sb =
    let s1 = init_xex(s, 2 + 5 + 8) in
    let s2 = write_seg_at(s1, 2, 8192, 8192) in
    let s3 = write_seg_sep_at(s2, 7, 736, 737) in
    ints_set(s3, 7998, 1)
  in
  let bl = ints_get(sb, 7990, 0) in
  let sv = validate_xex(sb, bl) in
  mark_case(sv, 12, 1);

fn test_13_valid_sep_before_initad(s: ints) -> ints =
  let sb =
    let s1 = init_xex(s, 2 + 5 + 8) in
    let s2 = write_seg_at(s1, 2, 8192, 8192) in
    let s3 = write_seg_sep_at(s2, 7, 738, 739) in
    ints_set(s3, 7999, 1)
  in
  let bl = ints_get(sb, 7990, 0) in
  let sv = validate_xex(sb, bl) in
  mark_case(sv, 13, 1);

fn test_14_valid_2_segs(s: ints) -> ints =
  let sb = init_n_segs(s, 2) in
  let bl = ints_get(sb, 7990, 0) in
  let sv = validate_xex(sb, bl) in
  mark_case(sv, 14, 1);

fn test_15_valid_4_segs(s: ints) -> ints =
  let sb = init_n_segs(s, 4) in
  let bl = ints_get(sb, 7990, 0) in
  let sv = validate_xex(sb, bl) in
  mark_case(sv, 15, 1);

fn test_16_valid_8_segs(s: ints) -> ints =
  let sb = init_n_segs(s, 8) in
  let bl = ints_get(sb, 7990, 0) in
  let sv = validate_xex(sb, bl) in
  mark_case(sv, 16, 1);

fn test_17_valid_16_segs(s: ints) -> ints =
  let sb = init_n_segs(s, 16) in
  let bl = ints_get(sb, 7990, 0) in
  let sv = validate_xex(sb, bl) in
  mark_case(sv, 17, 1);

fn test_18_valid_32_segs_cap(s: ints) -> ints =
  let sb = init_n_segs(s, 32) in
  let bl = ints_get(sb, 7990, 0) in
  let sv = validate_xex(sb, bl) in
  mark_case(sv, 18, 1);

fn test_19_valid_not_runad_1byte(s: ints) -> ints =
  let sb =
    let s1 = init_single_seg(s, 736, 736, 0) in
    ints_set(s1, 7998, 0)
  in
  let bl = ints_get(sb, 7990, 0) in
  let sv = validate_xex(sb, bl) in
  mark_case(sv, 19, 1);

fn test_20_valid_not_initad_3bytes(s: ints) -> ints =
  let sb =
    let s1 = init_single_seg(s, 738, 740, 0) in
    ints_set(s1, 7999, 0)
  in
  let bl = ints_get(sb, 7990, 0) in
  let sv = validate_xex(sb, bl) in
  mark_case(sv, 20, 1);

fn test_21_reject_empty_0(s: ints) -> ints =
  let sb = init_xex(s, 0) in
  let bl = ints_get(sb, 7990, 0) in
  let sv = validate_xex(sb, bl) in
  mark_case(sv, 21, 0);

fn test_22_reject_len_1(s: ints) -> ints =
  let sb = init_xex(s, 1) in
  let bl = ints_get(sb, 7990, 0) in
  let sv = validate_xex(sb, bl) in
  mark_case(sv, 22, 0);

fn test_23_reject_only_header_2(s: ints) -> ints =
  let sb = init_xex(s, 2) in
  let bl = ints_get(sb, 7990, 0) in
  let sv = validate_xex(sb, bl) in
  mark_case(sv, 23, 0);

fn test_24_reject_len_4_no_end(s: ints) -> ints =
  let sb = init_xex(s, 4) in
  let bl = ints_get(sb, 7990, 0) in
  let sv = validate_xex(sb, bl) in
  mark_case(sv, 24, 0);

fn test_25_reject_len_6_no_payload(s: ints) -> ints =
  let sb = init_xex(s, 6) in
  let bl = ints_get(sb, 7990, 0) in
  let sv = validate_xex(sb, bl) in
  mark_case(sv, 25, 0);

fn test_26_reject_bad_magic_00ff(s: ints) -> ints =
  let sb = let s1 = init_single_seg(s, 8192, 8192, 0) in ints_set(s1, 0, 0) in
  let bl = ints_get(sb, 7990, 0) in
  let sv = validate_xex(sb, bl) in
  mark_case(sv, 26, 0);

fn test_27_reject_bad_magic_ff00(s: ints) -> ints =
  let sb = let s1 = init_single_seg(s, 8192, 8192, 0) in ints_set(s1, 1, 0) in
  let bl = ints_get(sb, 7990, 0) in
  let sv = validate_xex(sb, bl) in
  mark_case(sv, 27, 0);

fn test_28_reject_bad_magic_feff(s: ints) -> ints =
  let sb = let s1 = init_single_seg(s, 8192, 8192, 0) in ints_set(s1, 0, 254) in
  let bl = ints_get(sb, 7990, 0) in
  let sv = validate_xex(sb, bl) in
  mark_case(sv, 28, 0);

fn test_29_reject_bad_magic_0000(s: ints) -> ints =
  let sb =
    let s1 = init_single_seg(s, 8192, 8192, 0) in
    let s2 = ints_set(s1, 0, 0) in ints_set(s2, 1, 0)
  in
  let bl = ints_get(sb, 7990, 0) in
  let sv = validate_xex(sb, bl) in
  mark_case(sv, 29, 0);

fn test_30_reject_double_ffff(s: ints) -> ints =
  let sb =
    let s1 = init_xex(s, 9) in
    let s2 = set_le16(s1, 2, 65535) in
    write_seg_at(s2, 4, 8192, 8192)
  in
  let bl = ints_get(sb, 7990, 0) in
  let sv = validate_xex(sb, bl) in
  mark_case(sv, 30, 0);

fn test_31_reject_end_lt_start_1(s: ints) -> ints =
  let sb =
    let s1 = init_xex(s, 7) in
    write_seg_at(s1, 2, 8193, 8192)
  in
  let bl = ints_get(sb, 7990, 0) in
  let sv = validate_xex(sb, bl) in
  mark_case(sv, 31, 0);

fn test_32_reject_end_lt_start_big(s: ints) -> ints =
  let sb =
    let s1 = init_xex(s, 7) in
    write_seg_at(s1, 2, 32768, 8192)
  in
  let bl = ints_get(sb, 7990, 0) in
  let sv = validate_xex(sb, bl) in
  mark_case(sv, 32, 0);

fn test_33_reject_trunc_1byte(s: ints) -> ints =
  let sb =
    let s1 = init_xex(s, 9) in
    write_seg_at(s1, 2, 8192, 8195)
  in
  let bl = ints_get(sb, 7990, 0) in
  let sv = validate_xex(sb, bl) in
  mark_case(sv, 33, 0);

fn test_34_reject_trunc_half(s: ints) -> ints =
  let sb =
    let s1 = init_xex(s, 10) in
    write_seg_at(s1, 2, 8192, 8207)
  in
  let bl = ints_get(sb, 7990, 0) in
  let sv = validate_xex(sb, bl) in
  mark_case(sv, 34, 0);

fn test_35_reject_huge_seg_len(s: ints) -> ints =
  let sb =
    let s1 = init_xex(s, 16) in
    write_seg_at(s1, 2, 0, 65534)
  in
  let bl = ints_get(sb, 7990, 0) in
  let sv = validate_xex(sb, bl) in
  mark_case(sv, 35, 0);

fn test_36_reject_trailing_1byte(s: ints) -> ints =
  let sb = init_single_seg(s, 8192, 8192, 1) in
  let bl = ints_get(sb, 7990, 0) in
  let sv = validate_xex(sb, bl) in
  mark_case(sv, 36, 0);

fn test_37_reject_trailing_2bytes(s: ints) -> ints =
  let sb = init_single_seg(s, 8192, 8192, 2) in
  let bl = ints_get(sb, 7990, 0) in
  let sv = validate_xex(sb, bl) in
  mark_case(sv, 37, 0);

fn test_38_reject_trailing_3bytes(s: ints) -> ints =
  let sb = init_single_seg(s, 8192, 8192, 3) in
  let bl = ints_get(sb, 7990, 0) in
  let sv = validate_xex(sb, bl) in
  mark_case(sv, 38, 0);

fn test_39_reject_trailing_sep_only(s: ints) -> ints =
  let sb =
    let s1 = init_xex(s, 2 + 5 + 2) in
    let s2 = write_seg_at(s1, 2, 8192, 8192) in
    set_le16(s2, 7, 65535)
  in
  let bl = ints_get(sb, 7990, 0) in
  let sv = validate_xex(sb, bl) in
  mark_case(sv, 39, 0);

fn test_40_reject_2nd_seg_trunc(s: ints) -> ints =
  let sb =
    let s1 = init_xex(s, 2 + 5 + 6) in
    let s2 = write_seg_at(s1, 2, 8192, 8192) in
    write_seg_at(s2, 7, 8193, 8195)
  in
  let bl = ints_get(sb, 7990, 0) in
  let sv = validate_xex(sb, bl) in
  mark_case(sv, 40, 0);

fn test_41_reject_2nd_seg_inverted(s: ints) -> ints =
  let sb =
    let s1 = init_xex(s, 2 + 5 + 5) in
    let s2 = write_seg_at(s1, 2, 8192, 8192) in
    write_seg_at(s2, 7, 8195, 8193)
  in
  let bl = ints_get(sb, 7990, 0) in
  let sv = validate_xex(sb, bl) in
  mark_case(sv, 41, 0);

fn test_42_reject_2nd_sep_trunc(s: ints) -> ints =
  let sb =
    let s1 = init_xex(s, 2 + 5 + 6) in
    let s2 = write_seg_at(s1, 2, 8192, 8192) in
    write_seg_sep_at(s2, 7, 8193, 8193)
  in
  let bl = ints_get(sb, 7990, 0) in
  let sv = validate_xex(sb, bl) in
  mark_case(sv, 42, 0);

fn test_43_reject_33_segs_over_cap(s: ints) -> ints =
  let sb = init_n_segs(s, 33) in
  let bl = ints_get(sb, 7990, 0) in
  let sv = validate_xex(sb, bl) in
  mark_case(sv, 43, 0);

fn run_suite(s: ints) -> ints =
  let s1 = test_0_valid_1byte_seg(s) in
  let s2 = test_1_valid_16byte_seg(s1) in
  let s3 = test_2_valid_64byte_seg(s2) in
  let s4 = test_3_valid_addr_0000(s3) in
  let s5 = test_4_valid_addr_fffe(s4) in
  let s6 = test_5_valid_addr_fff0_4(s5) in
  let s7 = test_6_valid_addr_2000_200f(s6) in
  let s8 = test_7_valid_runad_detected(s7) in
  let s9 = test_8_valid_initad_detected(s8) in
  let s10 = test_9_valid_code_plus_runad(s9) in
  let s11 = test_10_valid_code_plus_init_run(s10) in
  let s12 = test_11_valid_sep_2_segs(s11) in
  let s13 = test_12_valid_sep_before_runad(s12) in
  let s14 = test_13_valid_sep_before_initad(s13) in
  let s15 = test_14_valid_2_segs(s14) in
  let s16 = test_15_valid_4_segs(s15) in
  let s17 = test_16_valid_8_segs(s16) in
  let s18 = test_17_valid_16_segs(s17) in
  let s19 = test_18_valid_32_segs_cap(s18) in
  let s20 = test_19_valid_not_runad_1byte(s19) in
  let s21 = test_20_valid_not_initad_3bytes(s20) in
  let s22 = test_21_reject_empty_0(s21) in
  let s23 = test_22_reject_len_1(s22) in
  let s24 = test_23_reject_only_header_2(s23) in
  let s25 = test_24_reject_len_4_no_end(s24) in
  let s26 = test_25_reject_len_6_no_payload(s25) in
  let s27 = test_26_reject_bad_magic_00ff(s26) in
  let s28 = test_27_reject_bad_magic_ff00(s27) in
  let s29 = test_28_reject_bad_magic_feff(s28) in
  let s30 = test_29_reject_bad_magic_0000(s29) in
  let s31 = test_30_reject_double_ffff(s30) in
  let s32 = test_31_reject_end_lt_start_1(s31) in
  let s33 = test_32_reject_end_lt_start_big(s32) in
  let s34 = test_33_reject_trunc_1byte(s33) in
  let s35 = test_34_reject_trunc_half(s34) in
  let s36 = test_35_reject_huge_seg_len(s35) in
  let s37 = test_36_reject_trailing_1byte(s36) in
  let s38 = test_37_reject_trailing_2bytes(s37) in
  let s39 = test_38_reject_trailing_3bytes(s38) in
  let s40 = test_39_reject_trailing_sep_only(s39) in
  let s41 = test_40_reject_2nd_seg_trunc(s40) in
  let s42 = test_41_reject_2nd_seg_inverted(s41) in
  let s43 = test_42_reject_2nd_sep_trunc(s42) in
  let s44 = test_43_reject_33_segs_over_cap(s43) in
  let sz0 = ints_set(s44, 7997, 0) in
  let sz1 = iterate(sum_pass_step, 44, sz0) in
  let pc = ints_get(sz1, 7997, 0) in
  let tc = 44 in
  let overall = (pc == tc) ? 1 : 0 in
  let r0 = ints_set(sz1, 7936, 1480939572) in
  let r1 = ints_set(r0, 7937, overall) in
  let r2 = ints_set(r1, 7938, pc) in
  let r3 = ints_set(r2, 7939, tc) in
  let r4 = ints_set(r3, 7940, overall) in
  let r5 = ints_set(r4, 7941, overall) in
  let r6 = ints_set(r5, 7942, overall) in
  ints_set(r6, 7943, 1);

fn main(s: ints) -> ints = run_suite(s);
