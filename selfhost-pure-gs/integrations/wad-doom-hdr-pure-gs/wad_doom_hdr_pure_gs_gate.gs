// Standalone Pure-GS zero-libc DOOM WAD header & directory guard gate
// Strict linear s:ints discipline; no recursion; no nested iterate; no 'record' keyword.
// Summary magic: 1463895092 (0x57414434, "WAD4")

fn __rd_le32_pos(s: ints, off: int) -> int =
  let b0 = ints_get(s, off, 0) in
  let b1 = ints_get(s, off + 1, 0) in
  let b2 = ints_get(s, off + 2, 0) in
  let b3 = ints_get(s, off + 3, 0) in
  let neg = (b3 >= 128) ? 1 : 0 in
  let val = b0 + (b1 * 256) + (b2 * 65536) + (b3 * 16777216) in
  (neg == 1) ? -1 : val;

fn __is_name_ch(c: int) -> int =
  let up = (c >= 65) && (c <= 90) in
  let dig = (c >= 48) && (c <= 57) in
  let punc = (c == 95) || (c == 45) || (c == 91) || (c == 93) || (c == 92) in
  (up || dig || punc) ? 1 : 0;

fn __check_name8(s: ints, off: int) -> int =
  let c0 = ints_get(s, off, 0) in
  let c1 = ints_get(s, off + 1, 0) in
  let c2 = ints_get(s, off + 2, 0) in
  let c3 = ints_get(s, off + 3, 0) in
  let c4 = ints_get(s, off + 4, 0) in
  let c5 = ints_get(s, off + 5, 0) in
  let c6 = ints_get(s, off + 6, 0) in
  let c7 = ints_get(s, off + 7, 0) in
  let v0 = __is_name_ch(c0) in
  let v1 = (c1 == 0) ? 1 : __is_name_ch(c1) in
  let v2 = (c2 == 0) ? 1 : ((c1 == 0) ? 0 : __is_name_ch(c2)) in
  let v3 = (c3 == 0) ? 1 : ((c2 == 0) ? 0 : __is_name_ch(c3)) in
  let v4 = (c4 == 0) ? 1 : ((c3 == 0) ? 0 : __is_name_ch(c4)) in
  let v5 = (c5 == 0) ? 1 : ((c4 == 0) ? 0 : __is_name_ch(c5)) in
  let v6 = (c6 == 0) ? 1 : ((c5 == 0) ? 0 : __is_name_ch(c6)) in
  let v7 = (c7 == 0) ? 1 : ((c6 == 0) ? 0 : __is_name_ch(c7)) in
  ((v0 + v1 + v2 + v3 + v4 + v5 + v6 + v7) == 8) ? 1 : 0;

fn __pack_name_lo(s: ints, off: int) -> int =
  let c0 = ints_get(s, off, 0) in
  let c1 = ints_get(s, off + 1, 0) in
  let c2 = ints_get(s, off + 2, 0) in
  let c3 = ints_get(s, off + 3, 0) in
  c0 + (c1 * 128) + (c2 * 16384) + (c3 * 2097152);

fn __pack_name_hi(s: ints, off: int) -> int =
  let c4 = ints_get(s, off + 4, 0) in
  let c5 = ints_get(s, off + 5, 0) in
  let c6 = ints_get(s, off + 6, 0) in
  let c7 = ints_get(s, off + 7, 0) in
  c4 + (c5 * 128) + (c6 * 16384) + (c7 * 2097152);

fn __is_dup_slot(s: ints, slot: int, mcnt: int, w0: int, w1: int) -> int =
  let base = 512 + (slot * 2) in
  let a0 = ints_get(s, base, 0) in
  let a1 = ints_get(s, base + 1, 0) in
  ((slot < mcnt) && (a0 == w0) && (a1 == w1)) ? 1 : 0;

fn __dup_chk_a(s: ints, mcnt: int, w0: int, w1: int) -> int =
  let d0 = __is_dup_slot(s, 0, mcnt, w0, w1) in
  let d1 = __is_dup_slot(s, 1, mcnt, w0, w1) in
  let d2 = __is_dup_slot(s, 2, mcnt, w0, w1) in
  let d3 = __is_dup_slot(s, 3, mcnt, w0, w1) in
  let d4 = __is_dup_slot(s, 4, mcnt, w0, w1) in
  let d5 = __is_dup_slot(s, 5, mcnt, w0, w1) in
  let d6 = __is_dup_slot(s, 6, mcnt, w0, w1) in
  let d7 = __is_dup_slot(s, 7, mcnt, w0, w1) in
  ((d0 + d1 + d2 + d3 + d4 + d5 + d6 + d7) > 0) ? 1 : 0;

fn __dup_chk_b(s: ints, mcnt: int, w0: int, w1: int) -> int =
  let d8 = __is_dup_slot(s, 8, mcnt, w0, w1) in
  let d9 = __is_dup_slot(s, 9, mcnt, w0, w1) in
  let d10 = __is_dup_slot(s, 10, mcnt, w0, w1) in
  let d11 = __is_dup_slot(s, 11, mcnt, w0, w1) in
  let d12 = __is_dup_slot(s, 12, mcnt, w0, w1) in
  let d13 = __is_dup_slot(s, 13, mcnt, w0, w1) in
  let d14 = __is_dup_slot(s, 14, mcnt, w0, w1) in
  let d15 = __is_dup_slot(s, 15, mcnt, w0, w1) in
  ((d8 + d9 + d10 + d11 + d12 + d13 + d14 + d15) > 0) ? 1 : 0;

fn __dup_chk_c(s: ints, mcnt: int, w0: int, w1: int) -> int =
  let d16 = __is_dup_slot(s, 16, mcnt, w0, w1) in
  let d17 = __is_dup_slot(s, 17, mcnt, w0, w1) in
  let d18 = __is_dup_slot(s, 18, mcnt, w0, w1) in
  let d19 = __is_dup_slot(s, 19, mcnt, w0, w1) in
  let d20 = __is_dup_slot(s, 20, mcnt, w0, w1) in
  let d21 = __is_dup_slot(s, 21, mcnt, w0, w1) in
  let d22 = __is_dup_slot(s, 22, mcnt, w0, w1) in
  let d23 = __is_dup_slot(s, 23, mcnt, w0, w1) in
  ((d16 + d17 + d18 + d19 + d20 + d21 + d22 + d23) > 0) ? 1 : 0;

fn __has_dup_marker(s: ints, mcnt: int, w0: int, w1: int) -> int =
  let da = __dup_chk_a(s, mcnt, w0, w1) in
  let db = __dup_chk_b(s, mcnt, w0, w1) in
  let dc = __dup_chk_c(s, mcnt, w0, w1) in
  ((da + db + dc) > 0) ? 1 : 0;

fn __commit_entry(s: ints, err_new: int, next_idx: int, mcnt_new: int, save_slot: int, w0: int, w1: int) -> ints =
  let s1 = ints_set(s, 601, err_new) in
  let s2 = ints_set(s1, 604, next_idx) in
  let s3 = ints_set(s2, 605, mcnt_new) in
  let s4 = ints_set(s3, 512 + (save_slot * 2), w0) in
  ints_set(s4, 513 + (save_slot * 2), w1);

fn __step_entry(s: ints, idx: int) -> ints =
  let err = ints_get(s, 601, 0) in
  let numlumps = ints_get(s, 602, 0) in
  let infoofs = ints_get(s, 603, 0) in
  let mcnt = ints_get(s, 605, 0) in
  let active = ((err == 0) && (idx < numlumps)) ? 1 : 0 in
  let eoff = (active == 1) ? (infoofs + (idx * 16)) : 0 in
  let fp = __rd_le32_pos(s, eoff) in
  let sz = __rd_le32_pos(s, eoff + 4) in
  let nm_ok = __check_name8(s, eoff + 8) in
  let w0 = __pack_name_lo(s, eoff + 8) in
  let w1 = __pack_name_hi(s, eoff + 8) in
  let is_marker = ((active == 1) && (sz == 0)) ? 1 : 0 in
  let dup = __has_dup_marker(s, mcnt, w0, w1) in
  let dup_hit = ((is_marker == 1) && (dup == 1)) ? 1 : 0 in
  let bad_fp_neg = ((active == 1) && (fp < 0)) ? 1 : 0 in
  let bad_sz_neg = ((active == 1) && (sz < 0)) ? 1 : 0 in
  let mk_fp_ok = (fp == 0) || ((fp >= 12) && (fp <= infoofs)) in
  let bad_marker_fp = ((is_marker == 1) && (!mk_fp_ok)) ? 1 : 0 in
  let data_fp_ok = (fp >= 12) && (fp <= infoofs) in
  let bad_data_fp = ((active == 1) && (sz > 0) && (!data_fp_ok)) ? 1 : 0 in
  let bad_data_sz = ((active == 1) && (sz > 0) && (bad_data_fp == 0) && (sz > (infoofs - fp))) ? 1 : 0 in
  let bad_nm = ((active == 1) && (nm_ok == 0)) ? 1 : 0 in
  let e_bad = ((bad_fp_neg + bad_sz_neg + bad_marker_fp + bad_data_fp + bad_data_sz + bad_nm + dup_hit) > 0) ? 1 : 0 in
  let err_new = ((active == 1) && (e_bad == 1)) ? 2 : err in
  let next_idx = (active == 1) ? (idx + 1) : idx in
  let save_mk = ((is_marker == 1) && (e_bad == 0) && (mcnt < 24)) ? 1 : 0 in
  let save_slot = (save_mk == 1) ? mcnt : 24 in
  let mcnt_new = (save_mk == 1) ? (mcnt + 1) : mcnt in
  __commit_entry(s, err_new, next_idx, mcnt_new, save_slot, w0, w1);

fn __check_header(s: ints, buf_len: int) -> int =
  let len_ok = (buf_len >= 12) ? 1 : 0 in
  let m0 = ints_get(s, 0, 0) in
  let m1 = ints_get(s, 1, 0) in
  let m2 = ints_get(s, 2, 0) in
  let m3 = ints_get(s, 3, 0) in
  let is_iwad = (m0 == 73) && (m1 == 87) && (m2 == 65) && (m3 == 68) in
  let is_pwad = (m0 == 80) && (m1 == 87) && (m2 == 65) && (m3 == 68) in
  let magic_ok = is_iwad || is_pwad in
  let nl = __rd_le32_pos(s, 4) in
  let io = __rd_le32_pos(s, 8) in
  let nl_ok = (nl >= 1) && (nl <= 24) in
  let io_ok = (io >= 12) && (io <= buf_len) in
  let exact_ok = nl_ok && io_ok && ((nl * 16) == (buf_len - io)) in
  ((len_ok == 1) && magic_ok && exact_ok) ? 1 : 0;

fn __init_state(s: ints, buf_len: int, hdr_ok: int, nl: int, io: int) -> ints =
  let err0 = (hdr_ok == 1) ? 0 : 1 in
  let nl0 = (hdr_ok == 1) ? nl : 0 in
  let io0 = (hdr_ok == 1) ? io : 0 in
  let s1 = ints_set(s, 600, buf_len) in
  let s2 = ints_set(s1, 601, err0) in
  let s3 = ints_set(s2, 602, nl0) in
  let s4 = ints_set(s3, 603, io0) in
  let s5 = ints_set(s4, 604, 0) in
  ints_set(s5, 605, 0);

fn __run_wad_gate_inner(s: ints) -> ints =
  iterate(__step_entry, 24, s);

fn __run_wad_gate(s: ints, buf_len: int) -> ints =
  let hdr_ok = __check_header(s, buf_len) in
  let nl = __rd_le32_pos(s, 4) in
  let io = __rd_le32_pos(s, 8) in
  let s1 = __init_state(s, buf_len, hdr_ok, nl, io) in
  __run_wad_gate_inner(s1);

fn __zero_step(s: ints, i: int) -> ints = ints_set(s, i, 0);

fn __zero_buf(s: ints) -> ints =
  iterate(__zero_step, 460, s);

fn __ld_0_0(s: ints) -> ints =
  let t0 = ints_set(s, 0, 73) in
  let t1 = ints_set(t0, 1, 87) in
  let t2 = ints_set(t1, 2, 65) in
  let t3 = ints_set(t2, 3, 68) in
  let t4 = ints_set(t3, 4, 1) in
  let t5 = ints_set(t4, 8, 16) in
  let t6 = ints_set(t5, 12, 65) in
  let t7 = ints_set(t6, 13, 66) in
  let t8 = ints_set(t7, 14, 67) in
  let t9 = ints_set(t8, 15, 68) in
  let t10 = ints_set(t9, 16, 12) in
  let t11 = ints_set(t10, 20, 4) in
  let t12 = ints_set(t11, 24, 80) in
  let t13 = ints_set(t12, 25, 76) in
  let t14 = ints_set(t13, 26, 65) in
  ints_set(t14, 27, 89);

fn __ld_0_1(s: ints) -> ints =
  let t0 = ints_set(s, 28, 80) in
  let t1 = ints_set(t0, 29, 65) in
  ints_set(t1, 30, 76);

fn __load_t0(s: ints) -> ints =
  let z = __zero_buf(s) in
  let c0 = __ld_0_0(z) in
  __ld_0_1(c0);

fn __ld_1_0(s: ints) -> ints =
  let t0 = ints_set(s, 0, 80) in
  let t1 = ints_set(t0, 1, 87) in
  let t2 = ints_set(t1, 2, 65) in
  let t3 = ints_set(t2, 3, 68) in
  let t4 = ints_set(t3, 4, 1) in
  let t5 = ints_set(t4, 8, 20) in
  let t6 = ints_set(t5, 12, 49) in
  let t7 = ints_set(t6, 13, 50) in
  let t8 = ints_set(t7, 14, 51) in
  let t9 = ints_set(t8, 15, 52) in
  let t10 = ints_set(t9, 16, 53) in
  let t11 = ints_set(t10, 17, 54) in
  let t12 = ints_set(t11, 18, 55) in
  let t13 = ints_set(t12, 19, 56) in
  let t14 = ints_set(t13, 20, 12) in
  ints_set(t14, 24, 8);

fn __ld_1_1(s: ints) -> ints =
  let t0 = ints_set(s, 28, 68) in
  let t1 = ints_set(t0, 29, 69) in
  let t2 = ints_set(t1, 30, 77) in
  let t3 = ints_set(t2, 31, 79) in
  ints_set(t3, 32, 49);

fn __load_t1(s: ints) -> ints =
  let z = __zero_buf(s) in
  let c0 = __ld_1_0(z) in
  __ld_1_1(c0);

fn __ld_2_0(s: ints) -> ints =
  let t0 = ints_set(s, 0, 73) in
  let t1 = ints_set(t0, 1, 87) in
  let t2 = ints_set(t1, 2, 65) in
  let t3 = ints_set(t2, 3, 68) in
  let t4 = ints_set(t3, 4, 3) in
  let t5 = ints_set(t4, 8, 16) in
  let t6 = ints_set(t5, 12, 87) in
  let t7 = ints_set(t6, 13, 88) in
  let t8 = ints_set(t7, 14, 89) in
  let t9 = ints_set(t8, 15, 90) in
  let t10 = ints_set(t9, 24, 70) in
  let t11 = ints_set(t10, 25, 95) in
  let t12 = ints_set(t11, 26, 83) in
  let t13 = ints_set(t12, 27, 84) in
  let t14 = ints_set(t13, 28, 65) in
  ints_set(t14, 29, 82);

fn __ld_2_1(s: ints) -> ints =
  let t0 = ints_set(s, 30, 84) in
  let t1 = ints_set(t0, 32, 12) in
  let t2 = ints_set(t1, 36, 4) in
  let t3 = ints_set(t2, 40, 70) in
  let t4 = ints_set(t3, 41, 76) in
  let t5 = ints_set(t4, 42, 79) in
  let t6 = ints_set(t5, 43, 79) in
  let t7 = ints_set(t6, 44, 82) in
  let t8 = ints_set(t7, 45, 49) in
  let t9 = ints_set(t8, 48, 16) in
  let t10 = ints_set(t9, 56, 70) in
  let t11 = ints_set(t10, 57, 95) in
  let t12 = ints_set(t11, 58, 69) in
  let t13 = ints_set(t12, 59, 78) in
  ints_set(t13, 60, 68);

fn __load_t2(s: ints) -> ints =
  let z = __zero_buf(s) in
  let c0 = __ld_2_0(z) in
  __ld_2_1(c0);

fn __ld_3_0(s: ints) -> ints =
  let t0 = ints_set(s, 0, 80) in
  let t1 = ints_set(t0, 1, 87) in
  let t2 = ints_set(t1, 2, 65) in
  let t3 = ints_set(t2, 3, 68) in
  let t4 = ints_set(t3, 4, 2) in
  let t5 = ints_set(t4, 8, 16) in
  let t6 = ints_set(t5, 12, 84) in
  let t7 = ints_set(t6, 13, 49) in
  let t8 = ints_set(t7, 14, 50) in
  let t9 = ints_set(t8, 15, 51) in
  let t10 = ints_set(t9, 24, 77) in
  let t11 = ints_set(t10, 25, 65) in
  let t12 = ints_set(t11, 26, 80) in
  let t13 = ints_set(t12, 27, 48) in
  let t14 = ints_set(t13, 28, 49) in
  ints_set(t14, 32, 12);

fn __ld_3_1(s: ints) -> ints =
  let t0 = ints_set(s, 36, 4) in
  let t1 = ints_set(t0, 40, 84) in
  let t2 = ints_set(t1, 41, 72) in
  let t3 = ints_set(t2, 42, 73) in
  let t4 = ints_set(t3, 43, 78) in
  let t5 = ints_set(t4, 44, 71) in
  ints_set(t5, 45, 83);

fn __load_t3(s: ints) -> ints =
  let z = __zero_buf(s) in
  let c0 = __ld_3_0(z) in
  __ld_3_1(c0);

fn __ld_4_0(s: ints) -> ints =
  let t0 = ints_set(s, 0, 73) in
  let t1 = ints_set(t0, 1, 87) in
  let t2 = ints_set(t1, 2, 65) in
  let t3 = ints_set(t2, 3, 68) in
  let t4 = ints_set(t3, 4, 1) in
  let t5 = ints_set(t4, 8, 14) in
  let t6 = ints_set(t5, 12, 79) in
  let t7 = ints_set(t6, 13, 75) in
  let t8 = ints_set(t7, 14, 12) in
  let t9 = ints_set(t8, 18, 2) in
  let t10 = ints_set(t9, 22, 65) in
  let t11 = ints_set(t10, 23, 66) in
  let t12 = ints_set(t11, 24, 67) in
  let t13 = ints_set(t12, 25, 68) in
  let t14 = ints_set(t13, 26, 69) in
  ints_set(t14, 27, 70);

fn __ld_4_1(s: ints) -> ints =
  let t0 = ints_set(s, 28, 71) in
  ints_set(t0, 29, 72);

fn __load_t4(s: ints) -> ints =
  let z = __zero_buf(s) in
  let c0 = __ld_4_0(z) in
  __ld_4_1(c0);

fn __ld_5_0(s: ints) -> ints =
  let t0 = ints_set(s, 0, 80) in
  let t1 = ints_set(t0, 1, 87) in
  let t2 = ints_set(t1, 2, 65) in
  let t3 = ints_set(t2, 3, 68) in
  let t4 = ints_set(t3, 4, 1) in
  let t5 = ints_set(t4, 8, 14) in
  let t6 = ints_set(t5, 12, 79) in
  let t7 = ints_set(t6, 13, 75) in
  let t8 = ints_set(t7, 14, 12) in
  let t9 = ints_set(t8, 18, 2) in
  let t10 = ints_set(t9, 22, 65) in
  let t11 = ints_set(t10, 23, 95) in
  let t12 = ints_set(t11, 24, 66) in
  let t13 = ints_set(t12, 25, 45) in
  let t14 = ints_set(t13, 26, 48) in
  ints_set(t14, 27, 91);

fn __ld_5_1(s: ints) -> ints =
  let t0 = ints_set(s, 28, 49) in
  ints_set(t0, 29, 93);

fn __load_t5(s: ints) -> ints =
  let z = __zero_buf(s) in
  let c0 = __ld_5_0(z) in
  __ld_5_1(c0);

fn __ld_6_0(s: ints) -> ints =
  let t0 = ints_set(s, 0, 73) in
  let t1 = ints_set(t0, 1, 87) in
  let t2 = ints_set(t1, 2, 65) in
  let t3 = ints_set(t2, 3, 68) in
  let t4 = ints_set(t3, 4, 1) in
  let t5 = ints_set(t4, 8, 14) in
  let t6 = ints_set(t5, 12, 79) in
  let t7 = ints_set(t6, 13, 75) in
  let t8 = ints_set(t7, 14, 12) in
  let t9 = ints_set(t8, 18, 2) in
  let t10 = ints_set(t9, 22, 86) in
  let t11 = ints_set(t10, 23, 73) in
  let t12 = ints_set(t11, 24, 76) in
  let t13 = ints_set(t12, 25, 69) in
  let t14 = ints_set(t13, 26, 92) in
  ints_set(t14, 27, 49);

fn __load_t6(s: ints) -> ints =
  let z = __zero_buf(s) in
  __ld_6_0(z);

fn __ld_7_0(s: ints) -> ints =
  let t0 = ints_set(s, 0, 73) in
  let t1 = ints_set(t0, 1, 87) in
  let t2 = ints_set(t1, 2, 65) in
  let t3 = ints_set(t2, 3, 68) in
  let t4 = ints_set(t3, 4, 2) in
  let t5 = ints_set(t4, 8, 24) in
  let t6 = ints_set(t5, 12, 48) in
  let t7 = ints_set(t6, 13, 49) in
  let t8 = ints_set(t7, 14, 50) in
  let t9 = ints_set(t8, 15, 51) in
  let t10 = ints_set(t9, 16, 52) in
  let t11 = ints_set(t10, 17, 53) in
  let t12 = ints_set(t11, 18, 54) in
  let t13 = ints_set(t12, 19, 55) in
  let t14 = ints_set(t13, 20, 56) in
  ints_set(t14, 21, 57);

fn __ld_7_1(s: ints) -> ints =
  let t0 = ints_set(s, 22, 65) in
  let t1 = ints_set(t0, 23, 66) in
  let t2 = ints_set(t1, 24, 12) in
  let t3 = ints_set(t2, 28, 6) in
  let t4 = ints_set(t3, 32, 80) in
  let t5 = ints_set(t4, 33, 49) in
  let t6 = ints_set(t5, 40, 18) in
  let t7 = ints_set(t6, 44, 6) in
  let t8 = ints_set(t7, 48, 80) in
  ints_set(t8, 49, 50);

fn __load_t7(s: ints) -> ints =
  let z = __zero_buf(s) in
  let c0 = __ld_7_0(z) in
  __ld_7_1(c0);

fn __ld_8_0(s: ints) -> ints =
  let t0 = ints_set(s, 0, 80) in
  let t1 = ints_set(t0, 1, 87) in
  let t2 = ints_set(t1, 2, 65) in
  let t3 = ints_set(t2, 3, 68) in
  let t4 = ints_set(t3, 4, 2) in
  let t5 = ints_set(t4, 8, 16) in
  let t6 = ints_set(t5, 12, 68) in
  let t7 = ints_set(t6, 13, 65) in
  let t8 = ints_set(t7, 14, 84) in
  let t9 = ints_set(t8, 15, 65) in
  let t10 = ints_set(t9, 16, 12) in
  let t11 = ints_set(t10, 20, 4) in
  let t12 = ints_set(t11, 24, 68) in
  let t13 = ints_set(t12, 25, 49) in
  let t14 = ints_set(t13, 32, 16) in
  ints_set(t14, 40, 83);

fn __ld_8_1(s: ints) -> ints =
  let t0 = ints_set(s, 41, 95) in
  let t1 = ints_set(t0, 42, 69) in
  let t2 = ints_set(t1, 43, 78) in
  ints_set(t2, 44, 68);

fn __load_t8(s: ints) -> ints =
  let z = __zero_buf(s) in
  let c0 = __ld_8_0(z) in
  __ld_8_1(c0);

fn __ld_9_0(s: ints) -> ints =
  let t0 = ints_set(s, 0, 73) in
  let t1 = ints_set(t0, 1, 87) in
  let t2 = ints_set(t1, 2, 65) in
  let t3 = ints_set(t2, 3, 68) in
  let t4 = ints_set(t3, 4, 4) in
  let t5 = ints_set(t4, 8, 16) in
  let t6 = ints_set(t5, 12, 97) in
  let t7 = ints_set(t6, 13, 98) in
  let t8 = ints_set(t7, 14, 99) in
  let t9 = ints_set(t8, 15, 100) in
  let t10 = ints_set(t9, 16, 12) in
  let t11 = ints_set(t10, 20, 1) in
  let t12 = ints_set(t11, 24, 76) in
  let t13 = ints_set(t12, 25, 49) in
  let t14 = ints_set(t13, 32, 13) in
  ints_set(t14, 36, 1);

fn __ld_9_1(s: ints) -> ints =
  let t0 = ints_set(s, 40, 76) in
  let t1 = ints_set(t0, 41, 50) in
  let t2 = ints_set(t1, 48, 14) in
  let t3 = ints_set(t2, 52, 1) in
  let t4 = ints_set(t3, 56, 76) in
  let t5 = ints_set(t4, 57, 51) in
  let t6 = ints_set(t5, 64, 15) in
  let t7 = ints_set(t6, 68, 1) in
  let t8 = ints_set(t7, 72, 76) in
  ints_set(t8, 73, 52);

fn __load_t9(s: ints) -> ints =
  let z = __zero_buf(s) in
  let c0 = __ld_9_0(z) in
  __ld_9_1(c0);

fn __ld_10_0(s: ints) -> ints =
  let t0 = ints_set(s, 0, 80) in
  let t1 = ints_set(t0, 1, 87) in
  let t2 = ints_set(t1, 2, 65) in
  let t3 = ints_set(t2, 3, 68) in
  let t4 = ints_set(t3, 4, 8) in
  let t5 = ints_set(t4, 8, 20) in
  let t6 = ints_set(t5, 12, 48) in
  let t7 = ints_set(t6, 13, 49) in
  let t8 = ints_set(t7, 14, 50) in
  let t9 = ints_set(t8, 15, 51) in
  let t10 = ints_set(t9, 16, 52) in
  let t11 = ints_set(t10, 17, 53) in
  let t12 = ints_set(t11, 18, 54) in
  let t13 = ints_set(t12, 19, 55) in
  let t14 = ints_set(t13, 20, 12) in
  ints_set(t14, 24, 1);

fn __ld_10_1(s: ints) -> ints =
  let t0 = ints_set(s, 28, 76) in
  let t1 = ints_set(t0, 29, 48) in
  let t2 = ints_set(t1, 36, 13) in
  let t3 = ints_set(t2, 40, 1) in
  let t4 = ints_set(t3, 44, 76) in
  let t5 = ints_set(t4, 45, 49) in
  let t6 = ints_set(t5, 52, 14) in
  let t7 = ints_set(t6, 56, 1) in
  let t8 = ints_set(t7, 60, 76) in
  let t9 = ints_set(t8, 61, 50) in
  let t10 = ints_set(t9, 68, 15) in
  let t11 = ints_set(t10, 72, 1) in
  let t12 = ints_set(t11, 76, 76) in
  let t13 = ints_set(t12, 77, 51) in
  let t14 = ints_set(t13, 84, 16) in
  ints_set(t14, 88, 1);

fn __ld_10_2(s: ints) -> ints =
  let t0 = ints_set(s, 92, 76) in
  let t1 = ints_set(t0, 93, 52) in
  let t2 = ints_set(t1, 100, 17) in
  let t3 = ints_set(t2, 104, 1) in
  let t4 = ints_set(t3, 108, 76) in
  let t5 = ints_set(t4, 109, 53) in
  let t6 = ints_set(t5, 116, 18) in
  let t7 = ints_set(t6, 120, 1) in
  let t8 = ints_set(t7, 124, 76) in
  let t9 = ints_set(t8, 125, 54) in
  let t10 = ints_set(t9, 132, 19) in
  let t11 = ints_set(t10, 136, 1) in
  let t12 = ints_set(t11, 140, 76) in
  ints_set(t12, 141, 55);

fn __load_t10(s: ints) -> ints =
  let z = __zero_buf(s) in
  let c0 = __ld_10_0(z) in
  let c1 = __ld_10_1(c0) in
  __ld_10_2(c1);

fn __ld_11_0(s: ints) -> ints =
  let t0 = ints_set(s, 0, 73) in
  let t1 = ints_set(t0, 1, 87) in
  let t2 = ints_set(t1, 2, 65) in
  let t3 = ints_set(t2, 3, 68) in
  let t4 = ints_set(t3, 4, 24) in
  let t5 = ints_set(t4, 8, 12) in
  let t6 = ints_set(t5, 12, 12) in
  let t7 = ints_set(t6, 20, 77) in
  let t8 = ints_set(t7, 21, 48) in
  let t9 = ints_set(t8, 28, 12) in
  let t10 = ints_set(t9, 36, 77) in
  let t11 = ints_set(t10, 37, 49) in
  let t12 = ints_set(t11, 44, 12) in
  let t13 = ints_set(t12, 52, 77) in
  let t14 = ints_set(t13, 53, 50) in
  ints_set(t14, 60, 12);

fn __ld_11_1(s: ints) -> ints =
  let t0 = ints_set(s, 68, 77) in
  let t1 = ints_set(t0, 69, 51) in
  let t2 = ints_set(t1, 76, 12) in
  let t3 = ints_set(t2, 84, 77) in
  let t4 = ints_set(t3, 85, 52) in
  let t5 = ints_set(t4, 92, 12) in
  let t6 = ints_set(t5, 100, 77) in
  let t7 = ints_set(t6, 101, 53) in
  let t8 = ints_set(t7, 108, 12) in
  let t9 = ints_set(t8, 116, 77) in
  let t10 = ints_set(t9, 117, 54) in
  let t11 = ints_set(t10, 124, 12) in
  let t12 = ints_set(t11, 132, 77) in
  let t13 = ints_set(t12, 133, 55) in
  let t14 = ints_set(t13, 140, 12) in
  ints_set(t14, 148, 77);

fn __ld_11_2(s: ints) -> ints =
  let t0 = ints_set(s, 149, 56) in
  let t1 = ints_set(t0, 156, 12) in
  let t2 = ints_set(t1, 164, 77) in
  let t3 = ints_set(t2, 165, 57) in
  let t4 = ints_set(t3, 172, 12) in
  let t5 = ints_set(t4, 180, 77) in
  let t6 = ints_set(t5, 181, 49) in
  let t7 = ints_set(t6, 182, 48) in
  let t8 = ints_set(t7, 188, 12) in
  let t9 = ints_set(t8, 196, 77) in
  let t10 = ints_set(t9, 197, 49) in
  let t11 = ints_set(t10, 198, 49) in
  let t12 = ints_set(t11, 204, 12) in
  let t13 = ints_set(t12, 212, 77) in
  let t14 = ints_set(t13, 213, 49) in
  ints_set(t14, 214, 50);

fn __ld_11_3(s: ints) -> ints =
  let t0 = ints_set(s, 220, 12) in
  let t1 = ints_set(t0, 228, 77) in
  let t2 = ints_set(t1, 229, 49) in
  let t3 = ints_set(t2, 230, 51) in
  let t4 = ints_set(t3, 236, 12) in
  let t5 = ints_set(t4, 244, 77) in
  let t6 = ints_set(t5, 245, 49) in
  let t7 = ints_set(t6, 246, 52) in
  let t8 = ints_set(t7, 252, 12) in
  let t9 = ints_set(t8, 260, 77) in
  let t10 = ints_set(t9, 261, 49) in
  let t11 = ints_set(t10, 262, 53) in
  let t12 = ints_set(t11, 268, 12) in
  let t13 = ints_set(t12, 276, 77) in
  let t14 = ints_set(t13, 277, 49) in
  ints_set(t14, 278, 54);

fn __ld_11_4(s: ints) -> ints =
  let t0 = ints_set(s, 284, 12) in
  let t1 = ints_set(t0, 292, 77) in
  let t2 = ints_set(t1, 293, 49) in
  let t3 = ints_set(t2, 294, 55) in
  let t4 = ints_set(t3, 300, 12) in
  let t5 = ints_set(t4, 308, 77) in
  let t6 = ints_set(t5, 309, 49) in
  let t7 = ints_set(t6, 310, 56) in
  let t8 = ints_set(t7, 316, 12) in
  let t9 = ints_set(t8, 324, 77) in
  let t10 = ints_set(t9, 325, 49) in
  let t11 = ints_set(t10, 326, 57) in
  let t12 = ints_set(t11, 332, 12) in
  let t13 = ints_set(t12, 340, 77) in
  let t14 = ints_set(t13, 341, 50) in
  ints_set(t14, 342, 48);

fn __ld_11_5(s: ints) -> ints =
  let t0 = ints_set(s, 348, 12) in
  let t1 = ints_set(t0, 356, 77) in
  let t2 = ints_set(t1, 357, 50) in
  let t3 = ints_set(t2, 358, 49) in
  let t4 = ints_set(t3, 364, 12) in
  let t5 = ints_set(t4, 372, 77) in
  let t6 = ints_set(t5, 373, 50) in
  let t7 = ints_set(t6, 374, 50) in
  let t8 = ints_set(t7, 380, 12) in
  let t9 = ints_set(t8, 388, 77) in
  let t10 = ints_set(t9, 389, 50) in
  ints_set(t10, 390, 51);

fn __load_t11(s: ints) -> ints =
  let z = __zero_buf(s) in
  let c0 = __ld_11_0(z) in
  let c1 = __ld_11_1(c0) in
  let c2 = __ld_11_2(c1) in
  let c3 = __ld_11_3(c2) in
  let c4 = __ld_11_4(c3) in
  __ld_11_5(c4);

fn __load_t12(s: ints) -> ints =
  __zero_buf(s);

fn __ld_13_0(s: ints) -> ints =
  let t0 = ints_set(s, 0, 73) in
  let t1 = ints_set(t0, 1, 87) in
  let t2 = ints_set(t1, 2, 65) in
  ints_set(t2, 3, 68);

fn __load_t13(s: ints) -> ints =
  let z = __zero_buf(s) in
  __ld_13_0(z);

fn __ld_14_0(s: ints) -> ints =
  let t0 = ints_set(s, 0, 73) in
  let t1 = ints_set(t0, 1, 87) in
  let t2 = ints_set(t1, 2, 65) in
  let t3 = ints_set(t2, 3, 68) in
  let t4 = ints_set(t3, 4, 1) in
  ints_set(t4, 8, 12);

fn __load_t14(s: ints) -> ints =
  let z = __zero_buf(s) in
  __ld_14_0(z);

fn __ld_15_0(s: ints) -> ints =
  let t0 = ints_set(s, 0, 90) in
  let t1 = ints_set(t0, 1, 87) in
  let t2 = ints_set(t1, 2, 65) in
  let t3 = ints_set(t2, 3, 68) in
  let t4 = ints_set(t3, 4, 1) in
  let t5 = ints_set(t4, 8, 12) in
  let t6 = ints_set(t5, 12, 12) in
  let t7 = ints_set(t6, 20, 77) in
  ints_set(t7, 21, 49);

fn __load_t15(s: ints) -> ints =
  let z = __zero_buf(s) in
  __ld_15_0(z);

fn __ld_16_0(s: ints) -> ints =
  let t0 = ints_set(s, 0, 105) in
  let t1 = ints_set(t0, 1, 119) in
  let t2 = ints_set(t1, 2, 97) in
  let t3 = ints_set(t2, 3, 100) in
  let t4 = ints_set(t3, 4, 1) in
  let t5 = ints_set(t4, 8, 12) in
  let t6 = ints_set(t5, 12, 12) in
  let t7 = ints_set(t6, 20, 77) in
  ints_set(t7, 21, 49);

fn __load_t16(s: ints) -> ints =
  let z = __zero_buf(s) in
  __ld_16_0(z);

fn __ld_17_0(s: ints) -> ints =
  let t0 = ints_set(s, 0, 87) in
  let t1 = ints_set(t0, 1, 65) in
  let t2 = ints_set(t1, 2, 68) in
  let t3 = ints_set(t2, 3, 32) in
  let t4 = ints_set(t3, 4, 1) in
  let t5 = ints_set(t4, 8, 12) in
  let t6 = ints_set(t5, 12, 12) in
  let t7 = ints_set(t6, 20, 77) in
  ints_set(t7, 21, 49);

fn __load_t17(s: ints) -> ints =
  let z = __zero_buf(s) in
  __ld_17_0(z);

fn __ld_18_0(s: ints) -> ints =
  let t0 = ints_set(s, 0, 73) in
  let t1 = ints_set(t0, 1, 87) in
  let t2 = ints_set(t1, 2, 65) in
  let t3 = ints_set(t2, 3, 88) in
  let t4 = ints_set(t3, 4, 1) in
  let t5 = ints_set(t4, 8, 12) in
  let t6 = ints_set(t5, 12, 12) in
  let t7 = ints_set(t6, 20, 77) in
  ints_set(t7, 21, 49);

fn __load_t18(s: ints) -> ints =
  let z = __zero_buf(s) in
  __ld_18_0(z);

fn __ld_19_0(s: ints) -> ints =
  let t0 = ints_set(s, 0, 80) in
  let t1 = ints_set(t0, 1, 87) in
  let t2 = ints_set(t1, 3, 68) in
  let t3 = ints_set(t2, 4, 1) in
  let t4 = ints_set(t3, 8, 12) in
  let t5 = ints_set(t4, 12, 12) in
  let t6 = ints_set(t5, 20, 77) in
  ints_set(t6, 21, 49);

fn __load_t19(s: ints) -> ints =
  let z = __zero_buf(s) in
  __ld_19_0(z);

fn __ld_20_0(s: ints) -> ints =
  let t0 = ints_set(s, 0, 73) in
  let t1 = ints_set(t0, 1, 87) in
  let t2 = ints_set(t1, 2, 65) in
  let t3 = ints_set(t2, 3, 68) in
  ints_set(t3, 8, 12);

fn __load_t20(s: ints) -> ints =
  let z = __zero_buf(s) in
  __ld_20_0(z);

fn __ld_21_0(s: ints) -> ints =
  let t0 = ints_set(s, 0, 73) in
  let t1 = ints_set(t0, 1, 87) in
  let t2 = ints_set(t1, 2, 65) in
  let t3 = ints_set(t2, 3, 68) in
  let t4 = ints_set(t3, 4, 25) in
  let t5 = ints_set(t4, 8, 12) in
  let t6 = ints_set(t5, 12, 12) in
  let t7 = ints_set(t6, 20, 78) in
  let t8 = ints_set(t7, 21, 48) in
  let t9 = ints_set(t8, 28, 12) in
  let t10 = ints_set(t9, 36, 78) in
  let t11 = ints_set(t10, 37, 49) in
  let t12 = ints_set(t11, 44, 12) in
  let t13 = ints_set(t12, 52, 78) in
  let t14 = ints_set(t13, 53, 50) in
  ints_set(t14, 60, 12);

fn __ld_21_1(s: ints) -> ints =
  let t0 = ints_set(s, 68, 78) in
  let t1 = ints_set(t0, 69, 51) in
  let t2 = ints_set(t1, 76, 12) in
  let t3 = ints_set(t2, 84, 78) in
  let t4 = ints_set(t3, 85, 52) in
  let t5 = ints_set(t4, 92, 12) in
  let t6 = ints_set(t5, 100, 78) in
  let t7 = ints_set(t6, 101, 53) in
  let t8 = ints_set(t7, 108, 12) in
  let t9 = ints_set(t8, 116, 78) in
  let t10 = ints_set(t9, 117, 54) in
  let t11 = ints_set(t10, 124, 12) in
  let t12 = ints_set(t11, 132, 78) in
  let t13 = ints_set(t12, 133, 55) in
  let t14 = ints_set(t13, 140, 12) in
  ints_set(t14, 148, 78);

fn __ld_21_2(s: ints) -> ints =
  let t0 = ints_set(s, 149, 56) in
  let t1 = ints_set(t0, 156, 12) in
  let t2 = ints_set(t1, 164, 78) in
  let t3 = ints_set(t2, 165, 57) in
  let t4 = ints_set(t3, 172, 12) in
  let t5 = ints_set(t4, 180, 78) in
  let t6 = ints_set(t5, 181, 49) in
  let t7 = ints_set(t6, 182, 48) in
  let t8 = ints_set(t7, 188, 12) in
  let t9 = ints_set(t8, 196, 78) in
  let t10 = ints_set(t9, 197, 49) in
  let t11 = ints_set(t10, 198, 49) in
  let t12 = ints_set(t11, 204, 12) in
  let t13 = ints_set(t12, 212, 78) in
  let t14 = ints_set(t13, 213, 49) in
  ints_set(t14, 214, 50);

fn __ld_21_3(s: ints) -> ints =
  let t0 = ints_set(s, 220, 12) in
  let t1 = ints_set(t0, 228, 78) in
  let t2 = ints_set(t1, 229, 49) in
  let t3 = ints_set(t2, 230, 51) in
  let t4 = ints_set(t3, 236, 12) in
  let t5 = ints_set(t4, 244, 78) in
  let t6 = ints_set(t5, 245, 49) in
  let t7 = ints_set(t6, 246, 52) in
  let t8 = ints_set(t7, 252, 12) in
  let t9 = ints_set(t8, 260, 78) in
  let t10 = ints_set(t9, 261, 49) in
  let t11 = ints_set(t10, 262, 53) in
  let t12 = ints_set(t11, 268, 12) in
  let t13 = ints_set(t12, 276, 78) in
  let t14 = ints_set(t13, 277, 49) in
  ints_set(t14, 278, 54);

fn __ld_21_4(s: ints) -> ints =
  let t0 = ints_set(s, 284, 12) in
  let t1 = ints_set(t0, 292, 78) in
  let t2 = ints_set(t1, 293, 49) in
  let t3 = ints_set(t2, 294, 55) in
  let t4 = ints_set(t3, 300, 12) in
  let t5 = ints_set(t4, 308, 78) in
  let t6 = ints_set(t5, 309, 49) in
  let t7 = ints_set(t6, 310, 56) in
  let t8 = ints_set(t7, 316, 12) in
  let t9 = ints_set(t8, 324, 78) in
  let t10 = ints_set(t9, 325, 49) in
  let t11 = ints_set(t10, 326, 57) in
  let t12 = ints_set(t11, 332, 12) in
  let t13 = ints_set(t12, 340, 78) in
  let t14 = ints_set(t13, 341, 50) in
  ints_set(t14, 342, 48);

fn __ld_21_5(s: ints) -> ints =
  let t0 = ints_set(s, 348, 12) in
  let t1 = ints_set(t0, 356, 78) in
  let t2 = ints_set(t1, 357, 50) in
  let t3 = ints_set(t2, 358, 49) in
  let t4 = ints_set(t3, 364, 12) in
  let t5 = ints_set(t4, 372, 78) in
  let t6 = ints_set(t5, 373, 50) in
  let t7 = ints_set(t6, 374, 50) in
  let t8 = ints_set(t7, 380, 12) in
  let t9 = ints_set(t8, 388, 78) in
  let t10 = ints_set(t9, 389, 50) in
  let t11 = ints_set(t10, 390, 51) in
  let t12 = ints_set(t11, 396, 12) in
  let t13 = ints_set(t12, 404, 78) in
  let t14 = ints_set(t13, 405, 50) in
  ints_set(t14, 406, 52);

fn __load_t21(s: ints) -> ints =
  let z = __zero_buf(s) in
  let c0 = __ld_21_0(z) in
  let c1 = __ld_21_1(c0) in
  let c2 = __ld_21_2(c1) in
  let c3 = __ld_21_3(c2) in
  let c4 = __ld_21_4(c3) in
  __ld_21_5(c4);

fn __ld_22_0(s: ints) -> ints =
  let t0 = ints_set(s, 0, 73) in
  let t1 = ints_set(t0, 1, 87) in
  let t2 = ints_set(t1, 2, 65) in
  let t3 = ints_set(t2, 3, 68) in
  let t4 = ints_set(t3, 4, 1) in
  let t5 = ints_set(t4, 7, 128) in
  let t6 = ints_set(t5, 8, 12) in
  let t7 = ints_set(t6, 12, 12) in
  let t8 = ints_set(t7, 20, 77) in
  ints_set(t8, 21, 49);

fn __load_t22(s: ints) -> ints =
  let z = __zero_buf(s) in
  __ld_22_0(z);

fn __ld_23_0(s: ints) -> ints =
  let t0 = ints_set(s, 0, 73) in
  let t1 = ints_set(t0, 1, 87) in
  let t2 = ints_set(t1, 2, 65) in
  let t3 = ints_set(t2, 3, 68) in
  let t4 = ints_set(t3, 4, 1) in
  let t5 = ints_set(t4, 12, 12) in
  let t6 = ints_set(t5, 20, 77) in
  ints_set(t6, 21, 49);

fn __load_t23(s: ints) -> ints =
  let z = __zero_buf(s) in
  __ld_23_0(z);

fn __ld_24_0(s: ints) -> ints =
  let t0 = ints_set(s, 0, 73) in
  let t1 = ints_set(t0, 1, 87) in
  let t2 = ints_set(t1, 2, 65) in
  let t3 = ints_set(t2, 3, 68) in
  let t4 = ints_set(t3, 4, 1) in
  let t5 = ints_set(t4, 8, 11) in
  let t6 = ints_set(t5, 12, 12) in
  let t7 = ints_set(t6, 20, 77) in
  ints_set(t7, 21, 49);

fn __load_t24(s: ints) -> ints =
  let z = __zero_buf(s) in
  __ld_24_0(z);

fn __ld_25_0(s: ints) -> ints =
  let t0 = ints_set(s, 0, 73) in
  let t1 = ints_set(t0, 1, 87) in
  let t2 = ints_set(t1, 2, 65) in
  let t3 = ints_set(t2, 3, 68) in
  let t4 = ints_set(t3, 4, 1) in
  let t5 = ints_set(t4, 8, 12) in
  let t6 = ints_set(t5, 11, 128) in
  let t7 = ints_set(t6, 12, 12) in
  let t8 = ints_set(t7, 20, 77) in
  ints_set(t8, 21, 49);

fn __load_t25(s: ints) -> ints =
  let z = __zero_buf(s) in
  __ld_25_0(z);

fn __ld_26_0(s: ints) -> ints =
  let t0 = ints_set(s, 0, 73) in
  let t1 = ints_set(t0, 1, 87) in
  let t2 = ints_set(t1, 2, 65) in
  let t3 = ints_set(t2, 3, 68) in
  let t4 = ints_set(t3, 4, 1) in
  let t5 = ints_set(t4, 8, 16) in
  let t6 = ints_set(t5, 12, 65) in
  let t7 = ints_set(t6, 13, 66) in
  let t8 = ints_set(t7, 14, 67) in
  let t9 = ints_set(t8, 15, 68) in
  let t10 = ints_set(t9, 16, 12) in
  let t11 = ints_set(t10, 20, 4) in
  let t12 = ints_set(t11, 24, 76) in
  ints_set(t12, 25, 49);

fn __load_t26(s: ints) -> ints =
  let z = __zero_buf(s) in
  __ld_26_0(z);

fn __ld_27_0(s: ints) -> ints =
  let t0 = ints_set(s, 0, 73) in
  let t1 = ints_set(t0, 1, 87) in
  let t2 = ints_set(t1, 2, 65) in
  let t3 = ints_set(t2, 3, 68) in
  let t4 = ints_set(t3, 4, 1) in
  let t5 = ints_set(t4, 8, 16) in
  let t6 = ints_set(t5, 12, 65) in
  let t7 = ints_set(t6, 13, 66) in
  let t8 = ints_set(t7, 14, 67) in
  let t9 = ints_set(t8, 15, 68) in
  let t10 = ints_set(t9, 16, 12) in
  let t11 = ints_set(t10, 20, 4) in
  let t12 = ints_set(t11, 24, 76) in
  ints_set(t12, 25, 49);

fn __load_t27(s: ints) -> ints =
  let z = __zero_buf(s) in
  __ld_27_0(z);

fn __ld_28_0(s: ints) -> ints =
  let t0 = ints_set(s, 0, 73) in
  let t1 = ints_set(t0, 1, 87) in
  let t2 = ints_set(t1, 2, 65) in
  let t3 = ints_set(t2, 3, 68) in
  let t4 = ints_set(t3, 4, 1) in
  let t5 = ints_set(t4, 8, 16) in
  let t6 = ints_set(t5, 12, 65) in
  let t7 = ints_set(t6, 13, 66) in
  let t8 = ints_set(t7, 14, 67) in
  let t9 = ints_set(t8, 15, 68) in
  let t10 = ints_set(t9, 20, 4) in
  let t11 = ints_set(t10, 24, 76) in
  ints_set(t11, 25, 49);

fn __load_t28(s: ints) -> ints =
  let z = __zero_buf(s) in
  __ld_28_0(z);

fn __ld_29_0(s: ints) -> ints =
  let t0 = ints_set(s, 0, 73) in
  let t1 = ints_set(t0, 1, 87) in
  let t2 = ints_set(t1, 2, 65) in
  let t3 = ints_set(t2, 3, 68) in
  let t4 = ints_set(t3, 4, 1) in
  let t5 = ints_set(t4, 8, 16) in
  let t6 = ints_set(t5, 12, 65) in
  let t7 = ints_set(t6, 13, 66) in
  let t8 = ints_set(t7, 14, 67) in
  let t9 = ints_set(t8, 15, 68) in
  let t10 = ints_set(t9, 16, 11) in
  let t11 = ints_set(t10, 20, 4) in
  let t12 = ints_set(t11, 24, 76) in
  ints_set(t12, 25, 49);

fn __load_t29(s: ints) -> ints =
  let z = __zero_buf(s) in
  __ld_29_0(z);

fn __ld_30_0(s: ints) -> ints =
  let t0 = ints_set(s, 0, 73) in
  let t1 = ints_set(t0, 1, 87) in
  let t2 = ints_set(t1, 2, 65) in
  let t3 = ints_set(t2, 3, 68) in
  let t4 = ints_set(t3, 4, 1) in
  let t5 = ints_set(t4, 8, 16) in
  let t6 = ints_set(t5, 12, 65) in
  let t7 = ints_set(t6, 13, 66) in
  let t8 = ints_set(t7, 14, 67) in
  let t9 = ints_set(t8, 15, 68) in
  let t10 = ints_set(t9, 16, 12) in
  let t11 = ints_set(t10, 19, 128) in
  let t12 = ints_set(t11, 20, 4) in
  let t13 = ints_set(t12, 24, 76) in
  ints_set(t13, 25, 49);

fn __load_t30(s: ints) -> ints =
  let z = __zero_buf(s) in
  __ld_30_0(z);

fn __ld_31_0(s: ints) -> ints =
  let t0 = ints_set(s, 0, 73) in
  let t1 = ints_set(t0, 1, 87) in
  let t2 = ints_set(t1, 2, 65) in
  let t3 = ints_set(t2, 3, 68) in
  let t4 = ints_set(t3, 4, 1) in
  let t5 = ints_set(t4, 8, 16) in
  let t6 = ints_set(t5, 12, 65) in
  let t7 = ints_set(t6, 13, 66) in
  let t8 = ints_set(t7, 14, 67) in
  let t9 = ints_set(t8, 15, 68) in
  let t10 = ints_set(t9, 16, 12) in
  let t11 = ints_set(t10, 20, 4) in
  let t12 = ints_set(t11, 23, 128) in
  let t13 = ints_set(t12, 24, 76) in
  ints_set(t13, 25, 49);

fn __load_t31(s: ints) -> ints =
  let z = __zero_buf(s) in
  __ld_31_0(z);

fn __ld_32_0(s: ints) -> ints =
  let t0 = ints_set(s, 0, 73) in
  let t1 = ints_set(t0, 1, 87) in
  let t2 = ints_set(t1, 2, 65) in
  let t3 = ints_set(t2, 3, 68) in
  let t4 = ints_set(t3, 4, 1) in
  let t5 = ints_set(t4, 8, 16) in
  let t6 = ints_set(t5, 12, 65) in
  let t7 = ints_set(t6, 13, 66) in
  let t8 = ints_set(t7, 14, 67) in
  let t9 = ints_set(t8, 15, 68) in
  let t10 = ints_set(t9, 16, 12) in
  let t11 = ints_set(t10, 20, 5) in
  let t12 = ints_set(t11, 24, 76) in
  ints_set(t12, 25, 49);

fn __load_t32(s: ints) -> ints =
  let z = __zero_buf(s) in
  __ld_32_0(z);

fn __ld_33_0(s: ints) -> ints =
  let t0 = ints_set(s, 0, 73) in
  let t1 = ints_set(t0, 1, 87) in
  let t2 = ints_set(t1, 2, 65) in
  let t3 = ints_set(t2, 3, 68) in
  let t4 = ints_set(t3, 4, 1) in
  let t5 = ints_set(t4, 8, 16) in
  let t6 = ints_set(t5, 12, 65) in
  let t7 = ints_set(t6, 13, 66) in
  let t8 = ints_set(t7, 14, 67) in
  let t9 = ints_set(t8, 15, 68) in
  let t10 = ints_set(t9, 16, 20) in
  let t11 = ints_set(t10, 20, 4) in
  let t12 = ints_set(t11, 24, 76) in
  ints_set(t12, 25, 49);

fn __load_t33(s: ints) -> ints =
  let z = __zero_buf(s) in
  __ld_33_0(z);

fn __ld_34_0(s: ints) -> ints =
  let t0 = ints_set(s, 0, 73) in
  let t1 = ints_set(t0, 1, 87) in
  let t2 = ints_set(t1, 2, 65) in
  let t3 = ints_set(t2, 3, 68) in
  let t4 = ints_set(t3, 4, 1) in
  let t5 = ints_set(t4, 8, 16) in
  let t6 = ints_set(t5, 12, 65) in
  let t7 = ints_set(t6, 13, 66) in
  let t8 = ints_set(t7, 14, 67) in
  let t9 = ints_set(t8, 15, 68) in
  let t10 = ints_set(t9, 16, 20) in
  let t11 = ints_set(t10, 24, 77) in
  ints_set(t11, 25, 49);

fn __load_t34(s: ints) -> ints =
  let z = __zero_buf(s) in
  __ld_34_0(z);

fn __ld_35_0(s: ints) -> ints =
  let t0 = ints_set(s, 0, 73) in
  let t1 = ints_set(t0, 1, 87) in
  let t2 = ints_set(t1, 2, 65) in
  let t3 = ints_set(t2, 3, 68) in
  let t4 = ints_set(t3, 4, 1) in
  let t5 = ints_set(t4, 8, 16) in
  let t6 = ints_set(t5, 12, 65) in
  let t7 = ints_set(t6, 13, 66) in
  let t8 = ints_set(t7, 14, 67) in
  let t9 = ints_set(t8, 15, 68) in
  let t10 = ints_set(t9, 16, 5) in
  let t11 = ints_set(t10, 24, 77) in
  ints_set(t11, 25, 49);

fn __load_t35(s: ints) -> ints =
  let z = __zero_buf(s) in
  __ld_35_0(z);

fn __ld_36_0(s: ints) -> ints =
  let t0 = ints_set(s, 0, 73) in
  let t1 = ints_set(t0, 1, 87) in
  let t2 = ints_set(t1, 2, 65) in
  let t3 = ints_set(t2, 3, 68) in
  let t4 = ints_set(t3, 4, 1) in
  let t5 = ints_set(t4, 8, 16) in
  let t6 = ints_set(t5, 12, 65) in
  let t7 = ints_set(t6, 13, 66) in
  let t8 = ints_set(t7, 14, 67) in
  let t9 = ints_set(t8, 15, 68) in
  let t10 = ints_set(t9, 16, 12) in
  ints_set(t10, 20, 4);

fn __load_t36(s: ints) -> ints =
  let z = __zero_buf(s) in
  __ld_36_0(z);

fn __ld_37_0(s: ints) -> ints =
  let t0 = ints_set(s, 0, 73) in
  let t1 = ints_set(t0, 1, 87) in
  let t2 = ints_set(t1, 2, 65) in
  let t3 = ints_set(t2, 3, 68) in
  let t4 = ints_set(t3, 4, 1) in
  let t5 = ints_set(t4, 8, 16) in
  let t6 = ints_set(t5, 12, 65) in
  let t7 = ints_set(t6, 13, 66) in
  let t8 = ints_set(t7, 14, 67) in
  let t9 = ints_set(t8, 15, 68) in
  let t10 = ints_set(t9, 16, 12) in
  let t11 = ints_set(t10, 20, 4) in
  let t12 = ints_set(t11, 24, 112) in
  let t13 = ints_set(t12, 25, 108) in
  let t14 = ints_set(t13, 26, 97) in
  ints_set(t14, 27, 121);

fn __ld_37_1(s: ints) -> ints =
  let t0 = ints_set(s, 28, 112) in
  let t1 = ints_set(t0, 29, 97) in
  ints_set(t1, 30, 108);

fn __load_t37(s: ints) -> ints =
  let z = __zero_buf(s) in
  let c0 = __ld_37_0(z) in
  __ld_37_1(c0);

fn __ld_38_0(s: ints) -> ints =
  let t0 = ints_set(s, 0, 73) in
  let t1 = ints_set(t0, 1, 87) in
  let t2 = ints_set(t1, 2, 65) in
  let t3 = ints_set(t2, 3, 68) in
  let t4 = ints_set(t3, 4, 1) in
  let t5 = ints_set(t4, 8, 16) in
  let t6 = ints_set(t5, 12, 65) in
  let t7 = ints_set(t6, 13, 66) in
  let t8 = ints_set(t7, 14, 67) in
  let t9 = ints_set(t8, 15, 68) in
  let t10 = ints_set(t9, 16, 12) in
  let t11 = ints_set(t10, 20, 4) in
  let t12 = ints_set(t11, 24, 77) in
  let t13 = ints_set(t12, 25, 65) in
  let t14 = ints_set(t13, 26, 80) in
  ints_set(t14, 27, 10);

fn __ld_38_1(s: ints) -> ints =
  let t0 = ints_set(s, 28, 48) in
  ints_set(t0, 29, 49);

fn __load_t38(s: ints) -> ints =
  let z = __zero_buf(s) in
  let c0 = __ld_38_0(z) in
  __ld_38_1(c0);

fn __ld_39_0(s: ints) -> ints =
  let t0 = ints_set(s, 0, 73) in
  let t1 = ints_set(t0, 1, 87) in
  let t2 = ints_set(t1, 2, 65) in
  let t3 = ints_set(t2, 3, 68) in
  let t4 = ints_set(t3, 4, 1) in
  let t5 = ints_set(t4, 8, 16) in
  let t6 = ints_set(t5, 12, 65) in
  let t7 = ints_set(t6, 13, 66) in
  let t8 = ints_set(t7, 14, 67) in
  let t9 = ints_set(t8, 15, 68) in
  let t10 = ints_set(t9, 16, 12) in
  let t11 = ints_set(t10, 20, 4) in
  let t12 = ints_set(t11, 24, 77) in
  let t13 = ints_set(t12, 25, 65) in
  let t14 = ints_set(t13, 26, 80) in
  ints_set(t14, 27, 32);

fn __ld_39_1(s: ints) -> ints =
  let t0 = ints_set(s, 28, 48) in
  ints_set(t0, 29, 49);

fn __load_t39(s: ints) -> ints =
  let z = __zero_buf(s) in
  let c0 = __ld_39_0(z) in
  __ld_39_1(c0);

fn __ld_40_0(s: ints) -> ints =
  let t0 = ints_set(s, 0, 73) in
  let t1 = ints_set(t0, 1, 87) in
  let t2 = ints_set(t1, 2, 65) in
  let t3 = ints_set(t2, 3, 68) in
  let t4 = ints_set(t3, 4, 1) in
  let t5 = ints_set(t4, 8, 16) in
  let t6 = ints_set(t5, 12, 65) in
  let t7 = ints_set(t6, 13, 66) in
  let t8 = ints_set(t7, 14, 67) in
  let t9 = ints_set(t8, 15, 68) in
  let t10 = ints_set(t9, 16, 12) in
  let t11 = ints_set(t10, 20, 4) in
  let t12 = ints_set(t11, 24, 65) in
  let t13 = ints_set(t12, 25, 128) in
  let t14 = ints_set(t13, 26, 66) in
  ints_set(t14, 27, 67);

fn __load_t40(s: ints) -> ints =
  let z = __zero_buf(s) in
  __ld_40_0(z);

fn __ld_41_0(s: ints) -> ints =
  let t0 = ints_set(s, 0, 73) in
  let t1 = ints_set(t0, 1, 87) in
  let t2 = ints_set(t1, 2, 65) in
  let t3 = ints_set(t2, 3, 68) in
  let t4 = ints_set(t3, 4, 1) in
  let t5 = ints_set(t4, 8, 16) in
  let t6 = ints_set(t5, 12, 65) in
  let t7 = ints_set(t6, 13, 66) in
  let t8 = ints_set(t7, 14, 67) in
  let t9 = ints_set(t8, 15, 68) in
  let t10 = ints_set(t9, 16, 12) in
  let t11 = ints_set(t10, 20, 4) in
  let t12 = ints_set(t11, 24, 65) in
  let t13 = ints_set(t12, 25, 66) in
  ints_set(t13, 27, 67);

fn __load_t41(s: ints) -> ints =
  let z = __zero_buf(s) in
  __ld_41_0(z);

fn __ld_42_0(s: ints) -> ints =
  let t0 = ints_set(s, 0, 73) in
  let t1 = ints_set(t0, 1, 87) in
  let t2 = ints_set(t1, 2, 65) in
  let t3 = ints_set(t2, 3, 68) in
  let t4 = ints_set(t3, 4, 3) in
  let t5 = ints_set(t4, 8, 16) in
  let t6 = ints_set(t5, 12, 65) in
  let t7 = ints_set(t6, 13, 66) in
  let t8 = ints_set(t7, 14, 67) in
  let t9 = ints_set(t8, 15, 68) in
  let t10 = ints_set(t9, 24, 70) in
  let t11 = ints_set(t10, 25, 95) in
  let t12 = ints_set(t11, 26, 83) in
  let t13 = ints_set(t12, 27, 84) in
  let t14 = ints_set(t13, 28, 65) in
  ints_set(t14, 29, 82);

fn __ld_42_1(s: ints) -> ints =
  let t0 = ints_set(s, 30, 84) in
  let t1 = ints_set(t0, 32, 12) in
  let t2 = ints_set(t1, 36, 4) in
  let t3 = ints_set(t2, 40, 76) in
  let t4 = ints_set(t3, 41, 49) in
  let t5 = ints_set(t4, 48, 16) in
  let t6 = ints_set(t5, 56, 70) in
  let t7 = ints_set(t6, 57, 95) in
  let t8 = ints_set(t7, 58, 83) in
  let t9 = ints_set(t8, 59, 84) in
  let t10 = ints_set(t9, 60, 65) in
  let t11 = ints_set(t10, 61, 82) in
  ints_set(t11, 62, 84);

fn __load_t42(s: ints) -> ints =
  let z = __zero_buf(s) in
  let c0 = __ld_42_0(z) in
  __ld_42_1(c0);

fn __ld_43_0(s: ints) -> ints =
  let t0 = ints_set(s, 0, 80) in
  let t1 = ints_set(t0, 1, 87) in
  let t2 = ints_set(t1, 2, 65) in
  let t3 = ints_set(t2, 3, 68) in
  let t4 = ints_set(t3, 4, 2) in
  let t5 = ints_set(t4, 8, 16) in
  let t6 = ints_set(t5, 12, 65) in
  let t7 = ints_set(t6, 13, 66) in
  let t8 = ints_set(t7, 14, 67) in
  let t9 = ints_set(t8, 15, 68) in
  let t10 = ints_set(t9, 16, 12) in
  let t11 = ints_set(t10, 20, 4) in
  let t12 = ints_set(t11, 24, 79) in
  let t13 = ints_set(t12, 25, 75) in
  let t14 = ints_set(t13, 26, 49) in
  ints_set(t14, 32, 12);

fn __ld_43_1(s: ints) -> ints =
  let t0 = ints_set(s, 36, 4) in
  let t1 = ints_set(t0, 40, 98) in
  let t2 = ints_set(t1, 41, 97) in
  let t3 = ints_set(t2, 42, 100) in
  ints_set(t3, 43, 50);

fn __load_t43(s: ints) -> ints =
  let z = __zero_buf(s) in
  let c0 = __ld_43_0(z) in
  __ld_43_1(c0);

fn __save_res(s: ints, tidx: int, exp_ok: int, cat: int) -> ints =
  let err = ints_get(s, 601, 0) in
  let got_ok = (err == 0) ? 1 : 0 in
  let pass = (got_ok == exp_ok) ? 1 : 0 in
  let pc0 = ints_get(s, 609, 0) in
  let h0 = ints_get(s, 606, 0) in
  let d0 = ints_get(s, 607, 0) in
  let sc0 = ints_get(s, 608, 0) in
  let h1 = ((cat == 1) && (pass == 0)) ? 0 : h0 in
  let d1 = ((cat == 2) && (pass == 0)) ? 0 : d0 in
  let sc1 = ((cat == 3) && (pass == 0)) ? 0 : sc0 in
  let s1 = ints_set(s, 7944 + tidx, pass) in
  let s2 = ints_set(s1, 609, pc0 + pass) in
  let s3 = ints_set(s2, 606, h1) in
  let s4 = ints_set(s3, 607, d1) in
  ints_set(s4, 608, sc1);

fn __run_t0(s: ints) -> ints =
  let l = __load_t0(s) in
  let r = __run_wad_gate(l, 32) in
  __save_res(r, 0, 1, 1);

fn __run_t1(s: ints) -> ints =
  let l = __load_t1(s) in
  let r = __run_wad_gate(l, 36) in
  __save_res(r, 1, 1, 1);

fn __run_t2(s: ints) -> ints =
  let l = __load_t2(s) in
  let r = __run_wad_gate(l, 64) in
  __save_res(r, 2, 1, 2);

fn __run_t3(s: ints) -> ints =
  let l = __load_t3(s) in
  let r = __run_wad_gate(l, 48) in
  __save_res(r, 3, 1, 2);

fn __run_t4(s: ints) -> ints =
  let l = __load_t4(s) in
  let r = __run_wad_gate(l, 30) in
  __save_res(r, 4, 1, 3);

fn __run_t5(s: ints) -> ints =
  let l = __load_t5(s) in
  let r = __run_wad_gate(l, 30) in
  __save_res(r, 5, 1, 3);

fn __run_t6(s: ints) -> ints =
  let l = __load_t6(s) in
  let r = __run_wad_gate(l, 30) in
  __save_res(r, 6, 1, 3);

fn __run_t7(s: ints) -> ints =
  let l = __load_t7(s) in
  let r = __run_wad_gate(l, 56) in
  __save_res(r, 7, 1, 2);

fn __run_t8(s: ints) -> ints =
  let l = __load_t8(s) in
  let r = __run_wad_gate(l, 48) in
  __save_res(r, 8, 1, 2);

fn __run_t9(s: ints) -> ints =
  let l = __load_t9(s) in
  let r = __run_wad_gate(l, 80) in
  __save_res(r, 9, 1, 2);

fn __run_t10(s: ints) -> ints =
  let l = __load_t10(s) in
  let r = __run_wad_gate(l, 148) in
  __save_res(r, 10, 1, 2);

fn __run_t11(s: ints) -> ints =
  let l = __load_t11(s) in
  let r = __run_wad_gate(l, 396) in
  __save_res(r, 11, 1, 2);

fn __run_t12(s: ints) -> ints =
  let l = __load_t12(s) in
  let r = __run_wad_gate(l, 0) in
  __save_res(r, 12, 0, 1);

fn __run_t13(s: ints) -> ints =
  let l = __load_t13(s) in
  let r = __run_wad_gate(l, 4) in
  __save_res(r, 13, 0, 1);

fn __run_t14(s: ints) -> ints =
  let l = __load_t14(s) in
  let r = __run_wad_gate(l, 11) in
  __save_res(r, 14, 0, 1);

fn __run_t15(s: ints) -> ints =
  let l = __load_t15(s) in
  let r = __run_wad_gate(l, 28) in
  __save_res(r, 15, 0, 1);

fn __run_t16(s: ints) -> ints =
  let l = __load_t16(s) in
  let r = __run_wad_gate(l, 28) in
  __save_res(r, 16, 0, 1);

fn __run_t17(s: ints) -> ints =
  let l = __load_t17(s) in
  let r = __run_wad_gate(l, 28) in
  __save_res(r, 17, 0, 1);

fn __run_t18(s: ints) -> ints =
  let l = __load_t18(s) in
  let r = __run_wad_gate(l, 28) in
  __save_res(r, 18, 0, 1);

fn __run_t19(s: ints) -> ints =
  let l = __load_t19(s) in
  let r = __run_wad_gate(l, 28) in
  __save_res(r, 19, 0, 1);

fn __run_t20(s: ints) -> ints =
  let l = __load_t20(s) in
  let r = __run_wad_gate(l, 12) in
  __save_res(r, 20, 0, 1);

fn __run_t21(s: ints) -> ints =
  let l = __load_t21(s) in
  let r = __run_wad_gate(l, 412) in
  __save_res(r, 21, 0, 1);

fn __run_t22(s: ints) -> ints =
  let l = __load_t22(s) in
  let r = __run_wad_gate(l, 28) in
  __save_res(r, 22, 0, 1);

fn __run_t23(s: ints) -> ints =
  let l = __load_t23(s) in
  let r = __run_wad_gate(l, 28) in
  __save_res(r, 23, 0, 1);

fn __run_t24(s: ints) -> ints =
  let l = __load_t24(s) in
  let r = __run_wad_gate(l, 28) in
  __save_res(r, 24, 0, 1);

fn __run_t25(s: ints) -> ints =
  let l = __load_t25(s) in
  let r = __run_wad_gate(l, 28) in
  __save_res(r, 25, 0, 1);

fn __run_t26(s: ints) -> ints =
  let l = __load_t26(s) in
  let r = __run_wad_gate(l, 33) in
  __save_res(r, 26, 0, 1);

fn __run_t27(s: ints) -> ints =
  let l = __load_t27(s) in
  let r = __run_wad_gate(l, 31) in
  __save_res(r, 27, 0, 2);

fn __run_t28(s: ints) -> ints =
  let l = __load_t28(s) in
  let r = __run_wad_gate(l, 32) in
  __save_res(r, 28, 0, 2);

fn __run_t29(s: ints) -> ints =
  let l = __load_t29(s) in
  let r = __run_wad_gate(l, 32) in
  __save_res(r, 29, 0, 2);

fn __run_t30(s: ints) -> ints =
  let l = __load_t30(s) in
  let r = __run_wad_gate(l, 32) in
  __save_res(r, 30, 0, 2);

fn __run_t31(s: ints) -> ints =
  let l = __load_t31(s) in
  let r = __run_wad_gate(l, 32) in
  __save_res(r, 31, 0, 2);

fn __run_t32(s: ints) -> ints =
  let l = __load_t32(s) in
  let r = __run_wad_gate(l, 32) in
  __save_res(r, 32, 0, 2);

fn __run_t33(s: ints) -> ints =
  let l = __load_t33(s) in
  let r = __run_wad_gate(l, 32) in
  __save_res(r, 33, 0, 2);

fn __run_t34(s: ints) -> ints =
  let l = __load_t34(s) in
  let r = __run_wad_gate(l, 32) in
  __save_res(r, 34, 0, 2);

fn __run_t35(s: ints) -> ints =
  let l = __load_t35(s) in
  let r = __run_wad_gate(l, 32) in
  __save_res(r, 35, 0, 3);

fn __run_t36(s: ints) -> ints =
  let l = __load_t36(s) in
  let r = __run_wad_gate(l, 32) in
  __save_res(r, 36, 0, 3);

fn __run_t37(s: ints) -> ints =
  let l = __load_t37(s) in
  let r = __run_wad_gate(l, 32) in
  __save_res(r, 37, 0, 3);

fn __run_t38(s: ints) -> ints =
  let l = __load_t38(s) in
  let r = __run_wad_gate(l, 32) in
  __save_res(r, 38, 0, 3);

fn __run_t39(s: ints) -> ints =
  let l = __load_t39(s) in
  let r = __run_wad_gate(l, 32) in
  __save_res(r, 39, 0, 3);

fn __run_t40(s: ints) -> ints =
  let l = __load_t40(s) in
  let r = __run_wad_gate(l, 32) in
  __save_res(r, 40, 0, 3);

fn __run_t41(s: ints) -> ints =
  let l = __load_t41(s) in
  let r = __run_wad_gate(l, 32) in
  __save_res(r, 41, 0, 3);

fn __run_t42(s: ints) -> ints =
  let l = __load_t42(s) in
  let r = __run_wad_gate(l, 64) in
  __save_res(r, 42, 0, 3);

fn __run_t43(s: ints) -> ints =
  let l = __load_t43(s) in
  let r = __run_wad_gate(l, 48) in
  __save_res(r, 43, 0, 3);

fn __chain_0(s: ints) -> ints =
  let r0 = __run_t0(s) in
  let r1 = __run_t1(r0) in
  let r2 = __run_t2(r1) in
  let r3 = __run_t3(r2) in
  let r4 = __run_t4(r3) in
  let r5 = __run_t5(r4) in
  let r6 = __run_t6(r5) in
  let r7 = __run_t7(r6) in
  let r8 = __run_t8(r7) in
  let r9 = __run_t9(r8) in
  __run_t10(r9);

fn __chain_1(s: ints) -> ints =
  let r0 = __run_t11(s) in
  let r1 = __run_t12(r0) in
  let r2 = __run_t13(r1) in
  let r3 = __run_t14(r2) in
  let r4 = __run_t15(r3) in
  let r5 = __run_t16(r4) in
  let r6 = __run_t17(r5) in
  let r7 = __run_t18(r6) in
  let r8 = __run_t19(r7) in
  let r9 = __run_t20(r8) in
  __run_t21(r9);

fn __chain_2(s: ints) -> ints =
  let r0 = __run_t22(s) in
  let r1 = __run_t23(r0) in
  let r2 = __run_t24(r1) in
  let r3 = __run_t25(r2) in
  let r4 = __run_t26(r3) in
  let r5 = __run_t27(r4) in
  let r6 = __run_t28(r5) in
  let r7 = __run_t29(r6) in
  let r8 = __run_t30(r7) in
  let r9 = __run_t31(r8) in
  __run_t32(r9);

fn __chain_3(s: ints) -> ints =
  let r0 = __run_t33(s) in
  let r1 = __run_t34(r0) in
  let r2 = __run_t35(r1) in
  let r3 = __run_t36(r2) in
  let r4 = __run_t37(r3) in
  let r5 = __run_t38(r4) in
  let r6 = __run_t39(r5) in
  let r7 = __run_t40(r6) in
  let r8 = __run_t41(r7) in
  let r9 = __run_t42(r8) in
  __run_t43(r9);

fn __finalize(s: ints) -> ints =
  let pc = ints_get(s, 609, 0) in
  let h = ints_get(s, 606, 0) in
  let d = ints_get(s, 607, 0) in
  let sc = ints_get(s, 608, 0) in
  let ok = ((pc == 44) && (h == 1) && (d == 1) && (sc == 1)) ? 1 : 0 in
  let s1 = ints_set(s, 7936, 1463895092) in
  let s2 = ints_set(s1, 7937, ok) in
  let s3 = ints_set(s2, 7938, pc) in
  let s4 = ints_set(s3, 7939, 44) in
  let s5 = ints_set(s4, 7940, h) in
  let s6 = ints_set(s5, 7941, d) in
  let s7 = ints_set(s6, 7942, sc) in
  ints_set(s7, 7943, 1);

fn main(s: ints) -> ints =
  let i0 = ints_set(s, 606, 1) in
  let i1 = ints_set(i0, 607, 1) in
  let i2 = ints_set(i1, 608, 1) in
  let i3 = ints_set(i2, 609, 0) in
  let c0 = __chain_0(i3) in
  let c1 = __chain_1(c0) in
  let c2 = __chain_2(c1) in
  let c3 = __chain_3(c2) in
  __finalize(c3);
