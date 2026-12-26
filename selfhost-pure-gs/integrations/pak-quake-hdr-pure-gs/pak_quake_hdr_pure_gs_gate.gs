// Standalone Pure-GS zero-libc Quake PAK header & directory guard gate
// Strict linear s:ints discipline; no recursion; no nested iterate; no 'record' keyword.
// Summary magic: 1346456372 (0x50414B34, "PAK4")

fn __rd_le32_pos(s: ints, off: int) -> int =
  let b0 = ints_get(s, off, 0) in
  let b1 = ints_get(s, off + 1, 0) in
  let b2 = ints_get(s, off + 2, 0) in
  let b3 = ints_get(s, off + 3, 0) in
  let neg = (b3 >= 128) ? 1 : 0 in
  let val = b0 + (b1 * 256) + (b2 * 65536) + (b3 * 16777216) in
  (neg == 1) ? -1 : val;

fn __step_ch(st: int, c: int) -> int =
  let ok = (st >= 4) ? 1 : 0 in
  let r = st - (ok * 4) in
  let seen_nul = (r >= 2) ? 1 : 0 in
  let prev_dot = r - (seen_nul * 2) in
  let is_nul = (c == 0) ? 1 : 0 in
  let is_print = ((c >= 32) && (c <= 126)) ? 1 : 0 in
  let is_dot = (c == 46) ? 1 : 0 in
  let dotdot = ((prev_dot == 1) && (is_dot == 1)) ? 1 : 0 in
  let ok_if_nul = (seen_nul == 1) ? ok : ok in
  let ok_if_ch = ((seen_nul == 0) && (is_print == 1) && (dotdot == 0)) ? ok : 0 in
  let ok2 = (is_nul == 1) ? ok_if_nul : ok_if_ch in
  let sn2 = ((seen_nul == 1) || (is_nul == 1)) ? 1 : 0 in
  let pd2 = ((is_nul == 0) && (is_dot == 1)) ? 1 : 0 in
  (ok2 * 4) + (sn2 * 2) + pd2;

fn __chk8(s: ints, off: int, st0: int) -> int =
  let st1 = __step_ch(st0, ints_get(s, off, 0)) in
  let st2 = __step_ch(st1, ints_get(s, off + 1, 0)) in
  let st3 = __step_ch(st2, ints_get(s, off + 2, 0)) in
  let st4 = __step_ch(st3, ints_get(s, off + 3, 0)) in
  let st5 = __step_ch(st4, ints_get(s, off + 4, 0)) in
  let st6 = __step_ch(st5, ints_get(s, off + 5, 0)) in
  let st7 = __step_ch(st6, ints_get(s, off + 6, 0)) in
  __step_ch(st7, ints_get(s, off + 7, 0));

fn __check_name56(s: ints, off: int) -> int =
  let c0 = ints_get(s, off, 0) in
  let first_ok = (c0 >= 32) && (c0 <= 126) && (c0 != 47) && (c0 != 92) in
  let st0 = first_ok ? 4 : 0 in
  let s1 = __chk8(s, off, st0) in
  let s2 = __chk8(s, off + 8, s1) in
  let s3 = __chk8(s, off + 16, s2) in
  let s4 = __chk8(s, off + 24, s3) in
  let s5 = __chk8(s, off + 32, s4) in
  let s6 = __chk8(s, off + 40, s5) in
  let s7 = __chk8(s, off + 48, s6) in
  (s7 >= 4) ? 1 : 0;

fn __step_entry(s: ints, idx: int) -> ints =
  let err = ints_get(s, 2101, 0) in
  let dirofs = ints_get(s, 2102, 0) in
  let nent = ints_get(s, 2104, 0) in
  let active = ((err == 0) && (idx < nent)) ? 1 : 0 in
  let eoff = (active == 1) ? (dirofs + (idx * 64)) : 0 in
  let nm_ok = __check_name56(s, eoff) in
  let fp = __rd_le32_pos(s, eoff + 56) in
  let sz = __rd_le32_pos(s, eoff + 60) in
  let bad_fp_neg = ((active == 1) && (fp < 0)) ? 1 : 0 in
  let bad_sz_neg = ((active == 1) && (sz < 0)) ? 1 : 0 in
  let z_fp_ok = (fp == 0) || ((fp >= 12) && (fp <= dirofs)) in
  let bad_z = ((active == 1) && (sz == 0) && (!z_fp_ok)) ? 1 : 0 in
  let d_fp_ok = (fp >= 12) && (fp <= dirofs) in
  let bad_d_fp = ((active == 1) && (sz > 0) && (!d_fp_ok)) ? 1 : 0 in
  let bad_d_sz = ((active == 1) && (sz > 0) && (bad_d_fp == 0) && (sz > (dirofs - fp))) ? 1 : 0 in
  let bad_nm = ((active == 1) && (nm_ok == 0)) ? 1 : 0 in
  let e_bad = ((bad_fp_neg + bad_sz_neg + bad_z + bad_d_fp + bad_d_sz + bad_nm) > 0) ? 1 : 0 in
  let err_new = ((active == 1) && (e_bad == 1)) ? 2 : err in
  ints_set(s, 2101, err_new);

fn __check_header(s: ints, buf_len: int) -> int =
  let len_ok = (buf_len >= 12) ? 1 : 0 in
  let m0 = ints_get(s, 0, 0) in
  let m1 = ints_get(s, 1, 0) in
  let m2 = ints_get(s, 2, 0) in
  let m3 = ints_get(s, 3, 0) in
  let magic_ok = (m0 == 80) && (m1 == 65) && (m2 == 67) && (m3 == 75) in
  let dofs = __rd_le32_pos(s, 4) in
  let dsz = __rd_le32_pos(s, 8) in
  let dofs_ok = (dofs >= 12) && (dofs <= buf_len) in
  let dsz_ok = (dsz >= 64) && (dsz <= 2048) && ((dsz % 64) == 0) in
  let fit_ok = dofs_ok && dsz_ok && (dsz <= (buf_len - dofs)) in
  ((len_ok == 1) && magic_ok && fit_ok) ? 1 : 0;

fn __init_state(s: ints, buf_len: int, hdr_ok: int, dofs: int, dsz: int) -> ints =
  let err0 = (hdr_ok == 1) ? 0 : 1 in
  let dofs0 = (hdr_ok == 1) ? dofs : 0 in
  let dsz0 = (hdr_ok == 1) ? dsz : 0 in
  let nent0 = (hdr_ok == 1) ? (dsz / 64) : 0 in
  let s1 = ints_set(s, 2100, buf_len) in
  let s2 = ints_set(s1, 2101, err0) in
  let s3 = ints_set(s2, 2102, dofs0) in
  let s4 = ints_set(s3, 2103, dsz0) in
  ints_set(s4, 2104, nent0);

fn __run_pak_gate_inner(s: ints) -> ints =
  iterate(__step_entry, 32, s);

fn __run_pak_gate(s: ints, buf_len: int) -> ints =
  let hdr_ok = __check_header(s, buf_len) in
  let dofs = __rd_le32_pos(s, 4) in
  let dsz = __rd_le32_pos(s, 8) in
  let s1 = __init_state(s, buf_len, hdr_ok, dofs, dsz) in
  __run_pak_gate_inner(s1);

fn __zero_step(s: ints, i: int) -> ints = ints_set(s, i, 0);

fn __zero_buf(s: ints) -> ints =
  iterate(__zero_step, 2080, s);

fn __mk32_step(s: ints, i: int) -> ints =
  let off = 12 + (i * 64) in
  let s1 = ints_set(s, off, 102) in
  let s2 = ints_set(s1, off + 1, 97 + (i % 26)) in
  let s3 = ints_set(s2, off + 2, 46) in
  let s4 = ints_set(s3, off + 3, 100) in
  let s5 = ints_set(s4, off + 4, 97) in
  let s6 = ints_set(s5, off + 5, 116) in
  ints_set(s6, off + 56, 0);

fn __load_fill32(s: ints) -> ints =
  let z = __zero_buf(s) in
  let h0 = ints_set(z, 0, 80) in
  let h1 = ints_set(h0, 1, 65) in
  let h2 = ints_set(h1, 2, 67) in
  let h3 = ints_set(h2, 3, 75) in
  let h4 = ints_set(h3, 4, 12) in
  let h5 = ints_set(h4, 9, 8) in
  iterate(__mk32_step, 32, h5);

fn __ld_0_0(s: ints) -> ints =
  let t0 = ints_set(s, 0, 80) in
  let t1 = ints_set(t0, 1, 65) in
  let t2 = ints_set(t1, 2, 67) in
  let t3 = ints_set(t2, 3, 75) in
  let t4 = ints_set(t3, 4, 16) in
  let t5 = ints_set(t4, 8, 64) in
  let t6 = ints_set(t5, 12, 65) in
  let t7 = ints_set(t6, 13, 66) in
  let t8 = ints_set(t7, 14, 67) in
  let t9 = ints_set(t8, 15, 68) in
  let t10 = ints_set(t9, 16, 109) in
  let t11 = ints_set(t10, 17, 97) in
  let t12 = ints_set(t11, 18, 112) in
  let t13 = ints_set(t12, 19, 115) in
  let t14 = ints_set(t13, 20, 47) in
  ints_set(t14, 21, 101);

fn __ld_0_1(s: ints) -> ints =
  let t0 = ints_set(s, 22, 49) in
  let t1 = ints_set(t0, 23, 109) in
  let t2 = ints_set(t1, 24, 49) in
  let t3 = ints_set(t2, 25, 46) in
  let t4 = ints_set(t3, 26, 98) in
  let t5 = ints_set(t4, 27, 115) in
  let t6 = ints_set(t5, 28, 112) in
  let t7 = ints_set(t6, 72, 12) in
  ints_set(t7, 76, 4);

fn __load_t0(s: ints) -> ints =
  let z = __zero_buf(s) in
  let c0 = __ld_0_0(z) in
  __ld_0_1(c0);

fn __ld_1_0(s: ints) -> ints =
  let t0 = ints_set(s, 0, 80) in
  let t1 = ints_set(t0, 1, 65) in
  let t2 = ints_set(t1, 2, 67) in
  let t3 = ints_set(t2, 3, 75) in
  let t4 = ints_set(t3, 4, 12) in
  let t5 = ints_set(t4, 8, 64) in
  let t6 = ints_set(t5, 12, 101) in
  let t7 = ints_set(t6, 13, 109) in
  let t8 = ints_set(t7, 14, 112) in
  let t9 = ints_set(t8, 15, 116) in
  let t10 = ints_set(t9, 16, 121) in
  let t11 = ints_set(t10, 17, 46) in
  let t12 = ints_set(t11, 18, 116) in
  let t13 = ints_set(t12, 19, 120) in
  ints_set(t13, 20, 116);

fn __load_t1(s: ints) -> ints =
  let z = __zero_buf(s) in
  __ld_1_0(z);

fn __ld_2_0(s: ints) -> ints =
  let t0 = ints_set(s, 0, 80) in
  let t1 = ints_set(t0, 1, 65) in
  let t2 = ints_set(t1, 2, 67) in
  let t3 = ints_set(t2, 3, 75) in
  let t4 = ints_set(t3, 4, 12) in
  let t5 = ints_set(t4, 8, 64) in
  let t6 = ints_set(t5, 12, 101) in
  let t7 = ints_set(t6, 13, 109) in
  let t8 = ints_set(t7, 14, 112) in
  let t9 = ints_set(t8, 15, 116) in
  let t10 = ints_set(t9, 16, 121) in
  let t11 = ints_set(t10, 17, 46) in
  let t12 = ints_set(t11, 18, 99) in
  let t13 = ints_set(t12, 19, 102) in
  let t14 = ints_set(t13, 20, 103) in
  ints_set(t14, 68, 12);

fn __load_t2(s: ints) -> ints =
  let z = __zero_buf(s) in
  __ld_2_0(z);

fn __ld_3_0(s: ints) -> ints =
  let t0 = ints_set(s, 0, 80) in
  let t1 = ints_set(t0, 1, 65) in
  let t2 = ints_set(t1, 2, 67) in
  let t3 = ints_set(t2, 3, 75) in
  let t4 = ints_set(t3, 4, 20) in
  let t5 = ints_set(t4, 8, 128) in
  let t6 = ints_set(t5, 12, 49) in
  let t7 = ints_set(t6, 13, 50) in
  let t8 = ints_set(t7, 14, 51) in
  let t9 = ints_set(t8, 15, 52) in
  let t10 = ints_set(t9, 16, 53) in
  let t11 = ints_set(t10, 17, 54) in
  let t12 = ints_set(t11, 18, 55) in
  let t13 = ints_set(t12, 19, 56) in
  let t14 = ints_set(t13, 20, 103) in
  ints_set(t14, 21, 102);

fn __ld_3_1(s: ints) -> ints =
  let t0 = ints_set(s, 22, 120) in
  let t1 = ints_set(t0, 23, 47) in
  let t2 = ints_set(t1, 24, 97) in
  let t3 = ints_set(t2, 25, 46) in
  let t4 = ints_set(t3, 26, 108) in
  let t5 = ints_set(t4, 27, 109) in
  let t6 = ints_set(t5, 28, 112) in
  let t7 = ints_set(t6, 76, 12) in
  let t8 = ints_set(t7, 80, 4) in
  let t9 = ints_set(t8, 84, 103) in
  let t10 = ints_set(t9, 85, 102) in
  let t11 = ints_set(t10, 86, 120) in
  let t12 = ints_set(t11, 87, 47) in
  let t13 = ints_set(t12, 88, 98) in
  let t14 = ints_set(t13, 89, 46) in
  ints_set(t14, 90, 108);

fn __ld_3_2(s: ints) -> ints =
  let t0 = ints_set(s, 91, 109) in
  let t1 = ints_set(t0, 92, 112) in
  let t2 = ints_set(t1, 140, 16) in
  ints_set(t2, 144, 4);

fn __load_t3(s: ints) -> ints =
  let z = __zero_buf(s) in
  let c0 = __ld_3_0(z) in
  let c1 = __ld_3_1(c0) in
  __ld_3_2(c1);

fn __ld_4_0(s: ints) -> ints =
  let t0 = ints_set(s, 0, 80) in
  let t1 = ints_set(t0, 1, 65) in
  let t2 = ints_set(t1, 2, 67) in
  let t3 = ints_set(t2, 3, 75) in
  let t4 = ints_set(t3, 4, 14) in
  let t5 = ints_set(t4, 8, 64) in
  let t6 = ints_set(t5, 12, 79) in
  let t7 = ints_set(t6, 13, 75) in
  let t8 = ints_set(t7, 14, 115) in
  let t9 = ints_set(t8, 15, 111) in
  let t10 = ints_set(t9, 16, 117) in
  let t11 = ints_set(t10, 17, 110) in
  let t12 = ints_set(t11, 18, 100) in
  let t13 = ints_set(t12, 19, 47) in
  let t14 = ints_set(t13, 20, 119) in
  ints_set(t14, 21, 101);

fn __ld_4_1(s: ints) -> ints =
  let t0 = ints_set(s, 22, 97) in
  let t1 = ints_set(t0, 23, 112) in
  let t2 = ints_set(t1, 24, 111) in
  let t3 = ints_set(t2, 25, 110) in
  let t4 = ints_set(t3, 26, 115) in
  let t5 = ints_set(t4, 27, 47) in
  let t6 = ints_set(t5, 28, 114) in
  let t7 = ints_set(t6, 29, 111) in
  let t8 = ints_set(t7, 30, 99) in
  let t9 = ints_set(t8, 31, 107) in
  let t10 = ints_set(t9, 32, 101) in
  let t11 = ints_set(t10, 33, 116) in
  let t12 = ints_set(t11, 34, 49) in
  let t13 = ints_set(t12, 35, 105) in
  let t14 = ints_set(t13, 36, 46) in
  ints_set(t14, 37, 119);

fn __ld_4_2(s: ints) -> ints =
  let t0 = ints_set(s, 38, 97) in
  let t1 = ints_set(t0, 39, 118) in
  let t2 = ints_set(t1, 70, 12) in
  ints_set(t2, 74, 2);

fn __load_t4(s: ints) -> ints =
  let z = __zero_buf(s) in
  let c0 = __ld_4_0(z) in
  let c1 = __ld_4_1(c0) in
  __ld_4_2(c1);

fn __ld_5_0(s: ints) -> ints =
  let t0 = ints_set(s, 0, 80) in
  let t1 = ints_set(t0, 1, 65) in
  let t2 = ints_set(t1, 2, 67) in
  let t3 = ints_set(t2, 3, 75) in
  let t4 = ints_set(t3, 4, 14) in
  let t5 = ints_set(t4, 8, 64) in
  let t6 = ints_set(t5, 12, 79) in
  let t7 = ints_set(t6, 13, 75) in
  let t8 = ints_set(t7, 14, 112) in
  let t9 = ints_set(t8, 15, 114) in
  let t10 = ints_set(t9, 16, 111) in
  let t11 = ints_set(t10, 17, 103) in
  let t12 = ints_set(t11, 18, 115) in
  let t13 = ints_set(t12, 19, 47) in
  let t14 = ints_set(t13, 20, 112) in
  ints_set(t14, 21, 108);

fn __ld_5_1(s: ints) -> ints =
  let t0 = ints_set(s, 22, 97) in
  let t1 = ints_set(t0, 23, 121) in
  let t2 = ints_set(t1, 24, 101) in
  let t3 = ints_set(t2, 25, 114) in
  let t4 = ints_set(t3, 26, 46) in
  let t5 = ints_set(t4, 27, 109) in
  let t6 = ints_set(t5, 28, 100) in
  let t7 = ints_set(t6, 29, 108) in
  let t8 = ints_set(t7, 70, 12) in
  ints_set(t8, 74, 2);

fn __load_t5(s: ints) -> ints =
  let z = __zero_buf(s) in
  let c0 = __ld_5_0(z) in
  __ld_5_1(c0);

fn __ld_6_0(s: ints) -> ints =
  let t0 = ints_set(s, 0, 80) in
  let t1 = ints_set(t0, 1, 65) in
  let t2 = ints_set(t1, 2, 67) in
  let t3 = ints_set(t2, 3, 75) in
  let t4 = ints_set(t3, 4, 14) in
  let t5 = ints_set(t4, 8, 64) in
  let t6 = ints_set(t5, 12, 79) in
  let t7 = ints_set(t6, 13, 75) in
  let t8 = ints_set(t7, 14, 97) in
  let t9 = ints_set(t8, 15, 97) in
  let t10 = ints_set(t9, 16, 97) in
  let t11 = ints_set(t10, 17, 97) in
  let t12 = ints_set(t11, 18, 97) in
  let t13 = ints_set(t12, 19, 97) in
  let t14 = ints_set(t13, 20, 97) in
  ints_set(t14, 21, 97);

fn __ld_6_1(s: ints) -> ints =
  let t0 = ints_set(s, 22, 97) in
  let t1 = ints_set(t0, 23, 97) in
  let t2 = ints_set(t1, 24, 97) in
  let t3 = ints_set(t2, 25, 97) in
  let t4 = ints_set(t3, 26, 97) in
  let t5 = ints_set(t4, 27, 97) in
  let t6 = ints_set(t5, 28, 97) in
  let t7 = ints_set(t6, 29, 97) in
  let t8 = ints_set(t7, 30, 97) in
  let t9 = ints_set(t8, 31, 97) in
  let t10 = ints_set(t9, 32, 97) in
  let t11 = ints_set(t10, 33, 97) in
  let t12 = ints_set(t11, 34, 97) in
  let t13 = ints_set(t12, 35, 97) in
  let t14 = ints_set(t13, 36, 97) in
  ints_set(t14, 37, 97);

fn __ld_6_2(s: ints) -> ints =
  let t0 = ints_set(s, 38, 97) in
  let t1 = ints_set(t0, 39, 97) in
  let t2 = ints_set(t1, 40, 97) in
  let t3 = ints_set(t2, 41, 97) in
  let t4 = ints_set(t3, 42, 97) in
  let t5 = ints_set(t4, 43, 97) in
  let t6 = ints_set(t5, 44, 97) in
  let t7 = ints_set(t6, 45, 97) in
  let t8 = ints_set(t7, 46, 97) in
  let t9 = ints_set(t8, 47, 97) in
  let t10 = ints_set(t9, 48, 97) in
  let t11 = ints_set(t10, 49, 97) in
  let t12 = ints_set(t11, 50, 97) in
  let t13 = ints_set(t12, 51, 97) in
  let t14 = ints_set(t13, 52, 97) in
  ints_set(t14, 53, 97);

fn __ld_6_3(s: ints) -> ints =
  let t0 = ints_set(s, 54, 97) in
  let t1 = ints_set(t0, 55, 97) in
  let t2 = ints_set(t1, 56, 97) in
  let t3 = ints_set(t2, 57, 97) in
  let t4 = ints_set(t3, 58, 97) in
  let t5 = ints_set(t4, 59, 97) in
  let t6 = ints_set(t5, 60, 97) in
  let t7 = ints_set(t6, 61, 97) in
  let t8 = ints_set(t7, 62, 97) in
  let t9 = ints_set(t8, 63, 97) in
  let t10 = ints_set(t9, 64, 97) in
  let t11 = ints_set(t10, 65, 97) in
  let t12 = ints_set(t11, 66, 46) in
  let t13 = ints_set(t12, 67, 100) in
  let t14 = ints_set(t13, 68, 97) in
  ints_set(t14, 69, 116);

fn __ld_6_4(s: ints) -> ints =
  let t0 = ints_set(s, 70, 12) in
  ints_set(t0, 74, 2);

fn __load_t6(s: ints) -> ints =
  let z = __zero_buf(s) in
  let c0 = __ld_6_0(z) in
  let c1 = __ld_6_1(c0) in
  let c2 = __ld_6_2(c1) in
  let c3 = __ld_6_3(c2) in
  __ld_6_4(c3);

fn __ld_7_0(s: ints) -> ints =
  let t0 = ints_set(s, 0, 80) in
  let t1 = ints_set(t0, 1, 65) in
  let t2 = ints_set(t1, 2, 67) in
  let t3 = ints_set(t2, 3, 75) in
  let t4 = ints_set(t3, 4, 14) in
  let t5 = ints_set(t4, 8, 64) in
  let t6 = ints_set(t5, 12, 79) in
  let t7 = ints_set(t6, 13, 75) in
  let t8 = ints_set(t7, 14, 112) in
  let t9 = ints_set(t8, 15, 97) in
  let t10 = ints_set(t9, 16, 107) in
  let t11 = ints_set(t10, 17, 95) in
  let t12 = ints_set(t11, 18, 48) in
  let t13 = ints_set(t12, 19, 45) in
  let t14 = ints_set(t13, 20, 49) in
  ints_set(t14, 21, 47);

fn __ld_7_1(s: ints) -> ints =
  let t0 = ints_set(s, 22, 105) in
  let t1 = ints_set(t0, 23, 116) in
  let t2 = ints_set(t1, 24, 101) in
  let t3 = ints_set(t2, 25, 109) in
  let t4 = ints_set(t3, 26, 45) in
  let t5 = ints_set(t4, 27, 57) in
  let t6 = ints_set(t5, 28, 57) in
  let t7 = ints_set(t6, 29, 46) in
  let t8 = ints_set(t7, 30, 115) in
  let t9 = ints_set(t8, 31, 112) in
  let t10 = ints_set(t9, 32, 114) in
  let t11 = ints_set(t10, 70, 12) in
  ints_set(t11, 74, 2);

fn __load_t7(s: ints) -> ints =
  let z = __zero_buf(s) in
  let c0 = __ld_7_0(z) in
  __ld_7_1(c0);

fn __ld_8_0(s: ints) -> ints =
  let t0 = ints_set(s, 0, 80) in
  let t1 = ints_set(t0, 1, 65) in
  let t2 = ints_set(t1, 2, 67) in
  let t3 = ints_set(t2, 3, 75) in
  let t4 = ints_set(t3, 4, 16) in
  let t5 = ints_set(t4, 8, 64) in
  let t6 = ints_set(t5, 12, 65) in
  let t7 = ints_set(t6, 13, 66) in
  let t8 = ints_set(t7, 14, 67) in
  let t9 = ints_set(t8, 15, 68) in
  let t10 = ints_set(t9, 16, 97) in
  let t11 = ints_set(t10, 17, 46) in
  let t12 = ints_set(t11, 18, 98) in
  let t13 = ints_set(t12, 19, 105) in
  let t14 = ints_set(t13, 20, 110) in
  ints_set(t14, 72, 12);

fn __ld_8_1(s: ints) -> ints =
  ints_set(s, 76, 4);

fn __load_t8(s: ints) -> ints =
  let z = __zero_buf(s) in
  let c0 = __ld_8_0(z) in
  __ld_8_1(c0);

fn __ld_9_0(s: ints) -> ints =
  let t0 = ints_set(s, 0, 80) in
  let t1 = ints_set(t0, 1, 65) in
  let t2 = ints_set(t1, 2, 67) in
  let t3 = ints_set(t2, 3, 75) in
  let t4 = ints_set(t3, 4, 16) in
  let t5 = ints_set(t4, 9, 1) in
  let t6 = ints_set(t5, 12, 97) in
  let t7 = ints_set(t6, 13, 98) in
  let t8 = ints_set(t7, 14, 99) in
  let t9 = ints_set(t8, 15, 100) in
  let t10 = ints_set(t9, 16, 102) in
  let t11 = ints_set(t10, 17, 48) in
  let t12 = ints_set(t11, 18, 46) in
  let t13 = ints_set(t12, 19, 100) in
  let t14 = ints_set(t13, 20, 97) in
  ints_set(t14, 21, 116);

fn __ld_9_1(s: ints) -> ints =
  let t0 = ints_set(s, 72, 12) in
  let t1 = ints_set(t0, 76, 1) in
  let t2 = ints_set(t1, 80, 102) in
  let t3 = ints_set(t2, 81, 49) in
  let t4 = ints_set(t3, 82, 46) in
  let t5 = ints_set(t4, 83, 100) in
  let t6 = ints_set(t5, 84, 97) in
  let t7 = ints_set(t6, 85, 116) in
  let t8 = ints_set(t7, 136, 13) in
  let t9 = ints_set(t8, 140, 1) in
  let t10 = ints_set(t9, 144, 102) in
  let t11 = ints_set(t10, 145, 50) in
  let t12 = ints_set(t11, 146, 46) in
  let t13 = ints_set(t12, 147, 100) in
  let t14 = ints_set(t13, 148, 97) in
  ints_set(t14, 149, 116);

fn __ld_9_2(s: ints) -> ints =
  let t0 = ints_set(s, 200, 14) in
  let t1 = ints_set(t0, 204, 1) in
  let t2 = ints_set(t1, 208, 102) in
  let t3 = ints_set(t2, 209, 51) in
  let t4 = ints_set(t3, 210, 46) in
  let t5 = ints_set(t4, 211, 100) in
  let t6 = ints_set(t5, 212, 97) in
  let t7 = ints_set(t6, 213, 116) in
  let t8 = ints_set(t7, 264, 15) in
  ints_set(t8, 268, 1);

fn __load_t9(s: ints) -> ints =
  let z = __zero_buf(s) in
  let c0 = __ld_9_0(z) in
  let c1 = __ld_9_1(c0) in
  __ld_9_2(c1);

fn __ld_10_0(s: ints) -> ints =
  let t0 = ints_set(s, 0, 80) in
  let t1 = ints_set(t0, 1, 65) in
  let t2 = ints_set(t1, 2, 67) in
  let t3 = ints_set(t2, 3, 75) in
  let t4 = ints_set(t3, 4, 16) in
  let t5 = ints_set(t4, 8, 128) in
  let t6 = ints_set(t5, 12, 87) in
  let t7 = ints_set(t6, 13, 88) in
  let t8 = ints_set(t7, 14, 89) in
  let t9 = ints_set(t8, 15, 90) in
  let t10 = ints_set(t9, 16, 100) in
  let t11 = ints_set(t10, 17, 46) in
  let t12 = ints_set(t11, 18, 98) in
  let t13 = ints_set(t12, 19, 105) in
  let t14 = ints_set(t13, 20, 110) in
  ints_set(t14, 72, 12);

fn __ld_10_1(s: ints) -> ints =
  let t0 = ints_set(s, 76, 4) in
  let t1 = ints_set(t0, 80, 109) in
  let t2 = ints_set(t1, 81, 46) in
  let t3 = ints_set(t2, 82, 98) in
  let t4 = ints_set(t3, 83, 105) in
  let t5 = ints_set(t4, 84, 110) in
  ints_set(t5, 136, 16);

fn __load_t10(s: ints) -> ints =
  let z = __zero_buf(s) in
  let c0 = __ld_10_0(z) in
  __ld_10_1(c0);

fn __load_t12(s: ints) -> ints =
  __zero_buf(s);

fn __ld_13_0(s: ints) -> ints =
  let t0 = ints_set(s, 0, 80) in
  let t1 = ints_set(t0, 1, 65) in
  let t2 = ints_set(t1, 2, 67) in
  ints_set(t2, 3, 75);

fn __load_t13(s: ints) -> ints =
  let z = __zero_buf(s) in
  __ld_13_0(z);

fn __ld_14_0(s: ints) -> ints =
  let t0 = ints_set(s, 0, 80) in
  let t1 = ints_set(t0, 1, 65) in
  let t2 = ints_set(t1, 2, 67) in
  let t3 = ints_set(t2, 3, 75) in
  let t4 = ints_set(t3, 4, 12) in
  ints_set(t4, 8, 64);

fn __load_t14(s: ints) -> ints =
  let z = __zero_buf(s) in
  __ld_14_0(z);

fn __ld_15_0(s: ints) -> ints =
  let t0 = ints_set(s, 0, 80) in
  let t1 = ints_set(t0, 1, 65) in
  let t2 = ints_set(t1, 2, 75) in
  let t3 = ints_set(t2, 3, 88) in
  let t4 = ints_set(t3, 4, 12) in
  let t5 = ints_set(t4, 8, 64) in
  let t6 = ints_set(t5, 12, 97) in
  ints_set(t6, 68, 12);

fn __load_t15(s: ints) -> ints =
  let z = __zero_buf(s) in
  __ld_15_0(z);

fn __ld_16_0(s: ints) -> ints =
  let t0 = ints_set(s, 0, 112) in
  let t1 = ints_set(t0, 1, 97) in
  let t2 = ints_set(t1, 2, 99) in
  let t3 = ints_set(t2, 3, 107) in
  let t4 = ints_set(t3, 4, 12) in
  let t5 = ints_set(t4, 8, 64) in
  let t6 = ints_set(t5, 12, 97) in
  ints_set(t6, 68, 12);

fn __load_t16(s: ints) -> ints =
  let z = __zero_buf(s) in
  __ld_16_0(z);

fn __ld_17_0(s: ints) -> ints =
  let t0 = ints_set(s, 0, 80) in
  let t1 = ints_set(t0, 1, 65) in
  let t2 = ints_set(t1, 3, 75) in
  let t3 = ints_set(t2, 4, 12) in
  let t4 = ints_set(t3, 8, 64) in
  let t5 = ints_set(t4, 12, 97) in
  ints_set(t5, 68, 12);

fn __load_t17(s: ints) -> ints =
  let z = __zero_buf(s) in
  __ld_17_0(z);

fn __ld_18_0(s: ints) -> ints =
  let t0 = ints_set(s, 0, 80) in
  let t1 = ints_set(t0, 1, 65) in
  let t2 = ints_set(t1, 2, 67) in
  let t3 = ints_set(t2, 3, 75) in
  let t4 = ints_set(t3, 8, 64) in
  let t5 = ints_set(t4, 12, 97) in
  ints_set(t5, 68, 12);

fn __load_t18(s: ints) -> ints =
  let z = __zero_buf(s) in
  __ld_18_0(z);

fn __ld_19_0(s: ints) -> ints =
  let t0 = ints_set(s, 0, 80) in
  let t1 = ints_set(t0, 1, 65) in
  let t2 = ints_set(t1, 2, 67) in
  let t3 = ints_set(t2, 3, 75) in
  let t4 = ints_set(t3, 4, 11) in
  let t5 = ints_set(t4, 8, 64) in
  let t6 = ints_set(t5, 12, 97) in
  ints_set(t6, 68, 12);

fn __load_t19(s: ints) -> ints =
  let z = __zero_buf(s) in
  __ld_19_0(z);

fn __ld_20_0(s: ints) -> ints =
  let t0 = ints_set(s, 0, 80) in
  let t1 = ints_set(t0, 1, 65) in
  let t2 = ints_set(t1, 2, 67) in
  let t3 = ints_set(t2, 3, 75) in
  let t4 = ints_set(t3, 4, 12) in
  let t5 = ints_set(t4, 7, 128) in
  let t6 = ints_set(t5, 8, 64) in
  let t7 = ints_set(t6, 12, 97) in
  ints_set(t7, 68, 12);

fn __load_t20(s: ints) -> ints =
  let z = __zero_buf(s) in
  __ld_20_0(z);

fn __ld_21_0(s: ints) -> ints =
  let t0 = ints_set(s, 0, 80) in
  let t1 = ints_set(t0, 1, 65) in
  let t2 = ints_set(t1, 2, 67) in
  let t3 = ints_set(t2, 3, 75) in
  ints_set(t3, 4, 12);

fn __load_t21(s: ints) -> ints =
  let z = __zero_buf(s) in
  __ld_21_0(z);

fn __ld_22_0(s: ints) -> ints =
  let t0 = ints_set(s, 0, 80) in
  let t1 = ints_set(t0, 1, 65) in
  let t2 = ints_set(t1, 2, 67) in
  let t3 = ints_set(t2, 3, 75) in
  let t4 = ints_set(t3, 4, 12) in
  let t5 = ints_set(t4, 8, 65) in
  let t6 = ints_set(t5, 12, 97) in
  ints_set(t6, 68, 12);

fn __load_t22(s: ints) -> ints =
  let z = __zero_buf(s) in
  __ld_22_0(z);

fn __ld_23_0(s: ints) -> ints =
  let t0 = ints_set(s, 0, 80) in
  let t1 = ints_set(t0, 1, 65) in
  let t2 = ints_set(t1, 2, 67) in
  let t3 = ints_set(t2, 3, 75) in
  let t4 = ints_set(t3, 4, 12) in
  let t5 = ints_set(t4, 8, 64) in
  let t6 = ints_set(t5, 9, 8) in
  let t7 = ints_set(t6, 12, 97) in
  ints_set(t7, 68, 12);

fn __load_t23(s: ints) -> ints =
  let z = __zero_buf(s) in
  __ld_23_0(z);

fn __ld_24_0(s: ints) -> ints =
  let t0 = ints_set(s, 0, 80) in
  let t1 = ints_set(t0, 1, 65) in
  let t2 = ints_set(t1, 2, 67) in
  let t3 = ints_set(t2, 3, 75) in
  let t4 = ints_set(t3, 4, 12) in
  let t5 = ints_set(t4, 8, 64) in
  let t6 = ints_set(t5, 11, 128) in
  let t7 = ints_set(t6, 12, 97) in
  ints_set(t7, 68, 12);

fn __load_t24(s: ints) -> ints =
  let z = __zero_buf(s) in
  __ld_24_0(z);

fn __ld_25_0(s: ints) -> ints =
  let t0 = ints_set(s, 0, 80) in
  let t1 = ints_set(t0, 1, 65) in
  let t2 = ints_set(t1, 2, 67) in
  let t3 = ints_set(t2, 3, 75) in
  let t4 = ints_set(t3, 4, 12) in
  let t5 = ints_set(t4, 8, 64) in
  let t6 = ints_set(t5, 12, 97) in
  ints_set(t6, 68, 12);

fn __load_t25(s: ints) -> ints =
  let z = __zero_buf(s) in
  __ld_25_0(z);

fn __ld_26_0(s: ints) -> ints =
  let t0 = ints_set(s, 0, 80) in
  let t1 = ints_set(t0, 1, 65) in
  let t2 = ints_set(t1, 2, 67) in
  let t3 = ints_set(t2, 3, 75) in
  let t4 = ints_set(t3, 4, 16) in
  let t5 = ints_set(t4, 8, 64) in
  let t6 = ints_set(t5, 12, 65) in
  let t7 = ints_set(t6, 13, 66) in
  let t8 = ints_set(t7, 14, 67) in
  let t9 = ints_set(t8, 15, 68) in
  let t10 = ints_set(t9, 16, 97) in
  let t11 = ints_set(t10, 17, 46) in
  let t12 = ints_set(t11, 18, 98) in
  let t13 = ints_set(t12, 19, 105) in
  let t14 = ints_set(t13, 20, 110) in
  ints_set(t14, 76, 4);

fn __load_t26(s: ints) -> ints =
  let z = __zero_buf(s) in
  __ld_26_0(z);

fn __ld_27_0(s: ints) -> ints =
  let t0 = ints_set(s, 0, 80) in
  let t1 = ints_set(t0, 1, 65) in
  let t2 = ints_set(t1, 2, 67) in
  let t3 = ints_set(t2, 3, 75) in
  let t4 = ints_set(t3, 4, 16) in
  let t5 = ints_set(t4, 8, 64) in
  let t6 = ints_set(t5, 12, 65) in
  let t7 = ints_set(t6, 13, 66) in
  let t8 = ints_set(t7, 14, 67) in
  let t9 = ints_set(t8, 15, 68) in
  let t10 = ints_set(t9, 16, 97) in
  let t11 = ints_set(t10, 17, 46) in
  let t12 = ints_set(t11, 18, 98) in
  let t13 = ints_set(t12, 19, 105) in
  let t14 = ints_set(t13, 20, 110) in
  ints_set(t14, 72, 11);

fn __ld_27_1(s: ints) -> ints =
  ints_set(s, 76, 4);

fn __load_t27(s: ints) -> ints =
  let z = __zero_buf(s) in
  let c0 = __ld_27_0(z) in
  __ld_27_1(c0);

fn __ld_28_0(s: ints) -> ints =
  let t0 = ints_set(s, 0, 80) in
  let t1 = ints_set(t0, 1, 65) in
  let t2 = ints_set(t1, 2, 67) in
  let t3 = ints_set(t2, 3, 75) in
  let t4 = ints_set(t3, 4, 16) in
  let t5 = ints_set(t4, 8, 64) in
  let t6 = ints_set(t5, 12, 65) in
  let t7 = ints_set(t6, 13, 66) in
  let t8 = ints_set(t7, 14, 67) in
  let t9 = ints_set(t8, 15, 68) in
  let t10 = ints_set(t9, 16, 97) in
  let t11 = ints_set(t10, 17, 46) in
  let t12 = ints_set(t11, 18, 98) in
  let t13 = ints_set(t12, 19, 105) in
  let t14 = ints_set(t13, 20, 110) in
  ints_set(t14, 72, 12);

fn __ld_28_1(s: ints) -> ints =
  let t0 = ints_set(s, 75, 128) in
  ints_set(t0, 76, 4);

fn __load_t28(s: ints) -> ints =
  let z = __zero_buf(s) in
  let c0 = __ld_28_0(z) in
  __ld_28_1(c0);

fn __ld_29_0(s: ints) -> ints =
  let t0 = ints_set(s, 0, 80) in
  let t1 = ints_set(t0, 1, 65) in
  let t2 = ints_set(t1, 2, 67) in
  let t3 = ints_set(t2, 3, 75) in
  let t4 = ints_set(t3, 4, 16) in
  let t5 = ints_set(t4, 8, 64) in
  let t6 = ints_set(t5, 12, 65) in
  let t7 = ints_set(t6, 13, 66) in
  let t8 = ints_set(t7, 14, 67) in
  let t9 = ints_set(t8, 15, 68) in
  let t10 = ints_set(t9, 16, 97) in
  let t11 = ints_set(t10, 17, 46) in
  let t12 = ints_set(t11, 18, 98) in
  let t13 = ints_set(t12, 19, 105) in
  let t14 = ints_set(t13, 20, 110) in
  ints_set(t14, 72, 12);

fn __ld_29_1(s: ints) -> ints =
  let t0 = ints_set(s, 76, 4) in
  ints_set(t0, 79, 128);

fn __load_t29(s: ints) -> ints =
  let z = __zero_buf(s) in
  let c0 = __ld_29_0(z) in
  __ld_29_1(c0);

fn __ld_30_0(s: ints) -> ints =
  let t0 = ints_set(s, 0, 80) in
  let t1 = ints_set(t0, 1, 65) in
  let t2 = ints_set(t1, 2, 67) in
  let t3 = ints_set(t2, 3, 75) in
  let t4 = ints_set(t3, 4, 16) in
  let t5 = ints_set(t4, 8, 64) in
  let t6 = ints_set(t5, 12, 65) in
  let t7 = ints_set(t6, 13, 66) in
  let t8 = ints_set(t7, 14, 67) in
  let t9 = ints_set(t8, 15, 68) in
  let t10 = ints_set(t9, 16, 97) in
  let t11 = ints_set(t10, 17, 46) in
  let t12 = ints_set(t11, 18, 98) in
  let t13 = ints_set(t12, 19, 105) in
  let t14 = ints_set(t13, 20, 110) in
  ints_set(t14, 72, 12);

fn __ld_30_1(s: ints) -> ints =
  ints_set(s, 76, 5);

fn __load_t30(s: ints) -> ints =
  let z = __zero_buf(s) in
  let c0 = __ld_30_0(z) in
  __ld_30_1(c0);

fn __ld_31_0(s: ints) -> ints =
  let t0 = ints_set(s, 0, 80) in
  let t1 = ints_set(t0, 1, 65) in
  let t2 = ints_set(t1, 2, 67) in
  let t3 = ints_set(t2, 3, 75) in
  let t4 = ints_set(t3, 4, 16) in
  let t5 = ints_set(t4, 8, 64) in
  let t6 = ints_set(t5, 12, 65) in
  let t7 = ints_set(t6, 13, 66) in
  let t8 = ints_set(t7, 14, 67) in
  let t9 = ints_set(t8, 15, 68) in
  let t10 = ints_set(t9, 16, 97) in
  let t11 = ints_set(t10, 17, 46) in
  let t12 = ints_set(t11, 18, 98) in
  let t13 = ints_set(t12, 19, 105) in
  let t14 = ints_set(t13, 20, 110) in
  ints_set(t14, 72, 20);

fn __ld_31_1(s: ints) -> ints =
  ints_set(s, 76, 4);

fn __load_t31(s: ints) -> ints =
  let z = __zero_buf(s) in
  let c0 = __ld_31_0(z) in
  __ld_31_1(c0);

fn __ld_32_0(s: ints) -> ints =
  let t0 = ints_set(s, 0, 80) in
  let t1 = ints_set(t0, 1, 65) in
  let t2 = ints_set(t1, 2, 67) in
  let t3 = ints_set(t2, 3, 75) in
  let t4 = ints_set(t3, 4, 16) in
  let t5 = ints_set(t4, 8, 64) in
  let t6 = ints_set(t5, 12, 65) in
  let t7 = ints_set(t6, 13, 66) in
  let t8 = ints_set(t7, 14, 67) in
  let t9 = ints_set(t8, 15, 68) in
  let t10 = ints_set(t9, 16, 97) in
  let t11 = ints_set(t10, 17, 46) in
  let t12 = ints_set(t11, 18, 98) in
  let t13 = ints_set(t12, 19, 105) in
  let t14 = ints_set(t13, 20, 110) in
  ints_set(t14, 72, 5);

fn __load_t32(s: ints) -> ints =
  let z = __zero_buf(s) in
  __ld_32_0(z);

fn __ld_33_0(s: ints) -> ints =
  let t0 = ints_set(s, 0, 80) in
  let t1 = ints_set(t0, 1, 65) in
  let t2 = ints_set(t1, 2, 67) in
  let t3 = ints_set(t2, 3, 75) in
  let t4 = ints_set(t3, 4, 16) in
  let t5 = ints_set(t4, 8, 64) in
  let t6 = ints_set(t5, 12, 65) in
  let t7 = ints_set(t6, 13, 66) in
  let t8 = ints_set(t7, 14, 67) in
  let t9 = ints_set(t8, 15, 68) in
  let t10 = ints_set(t9, 16, 97) in
  let t11 = ints_set(t10, 17, 46) in
  let t12 = ints_set(t11, 18, 98) in
  let t13 = ints_set(t12, 19, 105) in
  let t14 = ints_set(t13, 20, 110) in
  ints_set(t14, 72, 20);

fn __load_t33(s: ints) -> ints =
  let z = __zero_buf(s) in
  __ld_33_0(z);

fn __ld_34_0(s: ints) -> ints =
  let t0 = ints_set(s, 0, 80) in
  let t1 = ints_set(t0, 1, 65) in
  let t2 = ints_set(t1, 2, 67) in
  let t3 = ints_set(t2, 3, 75) in
  let t4 = ints_set(t3, 4, 16) in
  let t5 = ints_set(t4, 8, 64) in
  let t6 = ints_set(t5, 12, 65) in
  let t7 = ints_set(t6, 13, 66) in
  let t8 = ints_set(t7, 14, 67) in
  let t9 = ints_set(t8, 15, 68) in
  let t10 = ints_set(t9, 72, 12) in
  ints_set(t10, 76, 4);

fn __load_t34(s: ints) -> ints =
  let z = __zero_buf(s) in
  __ld_34_0(z);

fn __ld_35_0(s: ints) -> ints =
  let t0 = ints_set(s, 0, 80) in
  let t1 = ints_set(t0, 1, 65) in
  let t2 = ints_set(t1, 2, 67) in
  let t3 = ints_set(t2, 3, 75) in
  let t4 = ints_set(t3, 4, 16) in
  let t5 = ints_set(t4, 8, 64) in
  let t6 = ints_set(t5, 12, 65) in
  let t7 = ints_set(t6, 13, 66) in
  let t8 = ints_set(t7, 14, 67) in
  let t9 = ints_set(t8, 15, 68) in
  let t10 = ints_set(t9, 16, 47) in
  let t11 = ints_set(t10, 17, 101) in
  let t12 = ints_set(t11, 18, 116) in
  let t13 = ints_set(t12, 19, 99) in
  let t14 = ints_set(t13, 20, 47) in
  ints_set(t14, 21, 112);

fn __ld_35_1(s: ints) -> ints =
  let t0 = ints_set(s, 22, 97) in
  let t1 = ints_set(t0, 23, 115) in
  let t2 = ints_set(t1, 24, 115) in
  let t3 = ints_set(t2, 25, 119) in
  let t4 = ints_set(t3, 26, 100) in
  let t5 = ints_set(t4, 72, 12) in
  ints_set(t5, 76, 4);

fn __load_t35(s: ints) -> ints =
  let z = __zero_buf(s) in
  let c0 = __ld_35_0(z) in
  __ld_35_1(c0);

fn __ld_36_0(s: ints) -> ints =
  let t0 = ints_set(s, 0, 80) in
  let t1 = ints_set(t0, 1, 65) in
  let t2 = ints_set(t1, 2, 67) in
  let t3 = ints_set(t2, 3, 75) in
  let t4 = ints_set(t3, 4, 16) in
  let t5 = ints_set(t4, 8, 64) in
  let t6 = ints_set(t5, 12, 65) in
  let t7 = ints_set(t6, 13, 66) in
  let t8 = ints_set(t7, 14, 67) in
  let t9 = ints_set(t8, 15, 68) in
  let t10 = ints_set(t9, 16, 92) in
  let t11 = ints_set(t10, 17, 119) in
  let t12 = ints_set(t11, 18, 105) in
  let t13 = ints_set(t12, 19, 110) in
  let t14 = ints_set(t13, 20, 100) in
  ints_set(t14, 21, 111);

fn __ld_36_1(s: ints) -> ints =
  let t0 = ints_set(s, 22, 119) in
  let t1 = ints_set(t0, 23, 115) in
  let t2 = ints_set(t1, 24, 92) in
  let t3 = ints_set(t2, 25, 97) in
  let t4 = ints_set(t3, 72, 12) in
  ints_set(t4, 76, 4);

fn __load_t36(s: ints) -> ints =
  let z = __zero_buf(s) in
  let c0 = __ld_36_0(z) in
  __ld_36_1(c0);

fn __ld_37_0(s: ints) -> ints =
  let t0 = ints_set(s, 0, 80) in
  let t1 = ints_set(t0, 1, 65) in
  let t2 = ints_set(t1, 2, 67) in
  let t3 = ints_set(t2, 3, 75) in
  let t4 = ints_set(t3, 4, 16) in
  let t5 = ints_set(t4, 8, 64) in
  let t6 = ints_set(t5, 12, 65) in
  let t7 = ints_set(t6, 13, 66) in
  let t8 = ints_set(t7, 14, 67) in
  let t9 = ints_set(t8, 15, 68) in
  let t10 = ints_set(t9, 16, 46) in
  let t11 = ints_set(t10, 17, 46) in
  let t12 = ints_set(t11, 18, 47) in
  let t13 = ints_set(t12, 19, 115) in
  let t14 = ints_set(t13, 20, 101) in
  ints_set(t14, 21, 99);

fn __ld_37_1(s: ints) -> ints =
  let t0 = ints_set(s, 22, 114) in
  let t1 = ints_set(t0, 23, 101) in
  let t2 = ints_set(t1, 24, 116) in
  let t3 = ints_set(t2, 72, 12) in
  ints_set(t3, 76, 4);

fn __load_t37(s: ints) -> ints =
  let z = __zero_buf(s) in
  let c0 = __ld_37_0(z) in
  __ld_37_1(c0);

fn __ld_38_0(s: ints) -> ints =
  let t0 = ints_set(s, 0, 80) in
  let t1 = ints_set(t0, 1, 65) in
  let t2 = ints_set(t1, 2, 67) in
  let t3 = ints_set(t2, 3, 75) in
  let t4 = ints_set(t3, 4, 16) in
  let t5 = ints_set(t4, 8, 64) in
  let t6 = ints_set(t5, 12, 65) in
  let t7 = ints_set(t6, 13, 66) in
  let t8 = ints_set(t7, 14, 67) in
  let t9 = ints_set(t8, 15, 68) in
  let t10 = ints_set(t9, 16, 109) in
  let t11 = ints_set(t10, 17, 97) in
  let t12 = ints_set(t11, 18, 112) in
  let t13 = ints_set(t12, 19, 115) in
  let t14 = ints_set(t13, 20, 47) in
  ints_set(t14, 21, 46);

fn __ld_38_1(s: ints) -> ints =
  let t0 = ints_set(s, 22, 46) in
  let t1 = ints_set(t0, 23, 47) in
  let t2 = ints_set(t1, 24, 46) in
  let t3 = ints_set(t2, 25, 46) in
  let t4 = ints_set(t3, 26, 47) in
  let t5 = ints_set(t4, 27, 120) in
  let t6 = ints_set(t5, 72, 12) in
  ints_set(t6, 76, 4);

fn __load_t38(s: ints) -> ints =
  let z = __zero_buf(s) in
  let c0 = __ld_38_0(z) in
  __ld_38_1(c0);

fn __ld_39_0(s: ints) -> ints =
  let t0 = ints_set(s, 0, 80) in
  let t1 = ints_set(t0, 1, 65) in
  let t2 = ints_set(t1, 2, 67) in
  let t3 = ints_set(t2, 3, 75) in
  let t4 = ints_set(t3, 4, 16) in
  let t5 = ints_set(t4, 8, 64) in
  let t6 = ints_set(t5, 12, 65) in
  let t7 = ints_set(t6, 13, 66) in
  let t8 = ints_set(t7, 14, 67) in
  let t9 = ints_set(t8, 15, 68) in
  let t10 = ints_set(t9, 16, 109) in
  let t11 = ints_set(t10, 17, 97) in
  let t12 = ints_set(t11, 18, 112) in
  let t13 = ints_set(t12, 19, 115) in
  let t14 = ints_set(t13, 20, 47) in
  ints_set(t14, 21, 46);

fn __ld_39_1(s: ints) -> ints =
  let t0 = ints_set(s, 22, 46) in
  let t1 = ints_set(t0, 72, 12) in
  ints_set(t1, 76, 4);

fn __load_t39(s: ints) -> ints =
  let z = __zero_buf(s) in
  let c0 = __ld_39_0(z) in
  __ld_39_1(c0);

fn __ld_40_0(s: ints) -> ints =
  let t0 = ints_set(s, 0, 80) in
  let t1 = ints_set(t0, 1, 65) in
  let t2 = ints_set(t1, 2, 67) in
  let t3 = ints_set(t2, 3, 75) in
  let t4 = ints_set(t3, 4, 16) in
  let t5 = ints_set(t4, 8, 64) in
  let t6 = ints_set(t5, 12, 65) in
  let t7 = ints_set(t6, 13, 66) in
  let t8 = ints_set(t7, 14, 67) in
  let t9 = ints_set(t8, 15, 68) in
  let t10 = ints_set(t9, 16, 109) in
  let t11 = ints_set(t10, 17, 97) in
  let t12 = ints_set(t11, 18, 112) in
  let t13 = ints_set(t12, 19, 115) in
  let t14 = ints_set(t13, 20, 47) in
  ints_set(t14, 21, 97);

fn __ld_40_1(s: ints) -> ints =
  let t0 = ints_set(s, 22, 10) in
  let t1 = ints_set(t0, 23, 98) in
  let t2 = ints_set(t1, 24, 46) in
  let t3 = ints_set(t2, 25, 98) in
  let t4 = ints_set(t3, 26, 115) in
  let t5 = ints_set(t4, 27, 112) in
  let t6 = ints_set(t5, 72, 12) in
  ints_set(t6, 76, 4);

fn __load_t40(s: ints) -> ints =
  let z = __zero_buf(s) in
  let c0 = __ld_40_0(z) in
  __ld_40_1(c0);

fn __ld_41_0(s: ints) -> ints =
  let t0 = ints_set(s, 0, 80) in
  let t1 = ints_set(t0, 1, 65) in
  let t2 = ints_set(t1, 2, 67) in
  let t3 = ints_set(t2, 3, 75) in
  let t4 = ints_set(t3, 4, 16) in
  let t5 = ints_set(t4, 8, 64) in
  let t6 = ints_set(t5, 12, 65) in
  let t7 = ints_set(t6, 13, 66) in
  let t8 = ints_set(t7, 14, 67) in
  let t9 = ints_set(t8, 15, 68) in
  let t10 = ints_set(t9, 16, 109) in
  let t11 = ints_set(t10, 17, 97) in
  let t12 = ints_set(t11, 18, 112) in
  let t13 = ints_set(t12, 19, 115) in
  let t14 = ints_set(t13, 20, 47) in
  ints_set(t14, 21, 128);

fn __ld_41_1(s: ints) -> ints =
  let t0 = ints_set(s, 22, 46) in
  let t1 = ints_set(t0, 23, 98) in
  let t2 = ints_set(t1, 24, 115) in
  let t3 = ints_set(t2, 25, 112) in
  let t4 = ints_set(t3, 72, 12) in
  ints_set(t4, 76, 4);

fn __load_t41(s: ints) -> ints =
  let z = __zero_buf(s) in
  let c0 = __ld_41_0(z) in
  __ld_41_1(c0);

fn __ld_42_0(s: ints) -> ints =
  let t0 = ints_set(s, 0, 80) in
  let t1 = ints_set(t0, 1, 65) in
  let t2 = ints_set(t1, 2, 67) in
  let t3 = ints_set(t2, 3, 75) in
  let t4 = ints_set(t3, 4, 16) in
  let t5 = ints_set(t4, 8, 64) in
  let t6 = ints_set(t5, 12, 65) in
  let t7 = ints_set(t6, 13, 66) in
  let t8 = ints_set(t7, 14, 67) in
  let t9 = ints_set(t8, 15, 68) in
  let t10 = ints_set(t9, 16, 97) in
  let t11 = ints_set(t10, 17, 98) in
  let t12 = ints_set(t11, 19, 99) in
  let t13 = ints_set(t12, 72, 12) in
  ints_set(t13, 76, 4);

fn __load_t42(s: ints) -> ints =
  let z = __zero_buf(s) in
  __ld_42_0(z);

fn __ld_43_0(s: ints) -> ints =
  let t0 = ints_set(s, 0, 80) in
  let t1 = ints_set(t0, 1, 65) in
  let t2 = ints_set(t1, 2, 67) in
  let t3 = ints_set(t2, 3, 75) in
  let t4 = ints_set(t3, 4, 16) in
  let t5 = ints_set(t4, 8, 128) in
  let t6 = ints_set(t5, 12, 65) in
  let t7 = ints_set(t6, 13, 66) in
  let t8 = ints_set(t7, 14, 67) in
  let t9 = ints_set(t8, 15, 68) in
  let t10 = ints_set(t9, 16, 111) in
  let t11 = ints_set(t10, 17, 107) in
  let t12 = ints_set(t11, 18, 46) in
  let t13 = ints_set(t12, 19, 98) in
  let t14 = ints_set(t13, 20, 115) in
  ints_set(t14, 21, 112);

fn __ld_43_1(s: ints) -> ints =
  let t0 = ints_set(s, 72, 12) in
  let t1 = ints_set(t0, 76, 4) in
  let t2 = ints_set(t1, 80, 46) in
  let t3 = ints_set(t2, 81, 46) in
  let t4 = ints_set(t3, 82, 47) in
  let t5 = ints_set(t4, 83, 98) in
  let t6 = ints_set(t5, 84, 97) in
  let t7 = ints_set(t6, 85, 100) in
  let t8 = ints_set(t7, 136, 12) in
  ints_set(t8, 140, 4);

fn __load_t43(s: ints) -> ints =
  let z = __zero_buf(s) in
  let c0 = __ld_43_0(z) in
  __ld_43_1(c0);

fn __save_res(s: ints, tidx: int, exp_ok: int, cat: int) -> ints =
  let err = ints_get(s, 2101, 0) in
  let got_ok = (err == 0) ? 1 : 0 in
  let pass = (got_ok == exp_ok) ? 1 : 0 in
  let pc0 = ints_get(s, 2108, 0) in
  let h0 = ints_get(s, 2105, 0) in
  let d0 = ints_get(s, 2106, 0) in
  let sc0 = ints_get(s, 2107, 0) in
  let h1 = ((cat == 1) && (pass == 0)) ? 0 : h0 in
  let d1 = ((cat == 2) && (pass == 0)) ? 0 : d0 in
  let sc1 = ((cat == 3) && (pass == 0)) ? 0 : sc0 in
  let s1 = ints_set(s, 7944 + tidx, pass) in
  let s2 = ints_set(s1, 2108, pc0 + pass) in
  let s3 = ints_set(s2, 2105, h1) in
  let s4 = ints_set(s3, 2106, d1) in
  ints_set(s4, 2107, sc1);

fn __run_t0(s: ints) -> ints =
  let l = __load_t0(s) in
  let r = __run_pak_gate(l, 80) in
  __save_res(r, 0, 1, 1);

fn __run_t1(s: ints) -> ints =
  let l = __load_t1(s) in
  let r = __run_pak_gate(l, 76) in
  __save_res(r, 1, 1, 2);

fn __run_t2(s: ints) -> ints =
  let l = __load_t2(s) in
  let r = __run_pak_gate(l, 76) in
  __save_res(r, 2, 1, 2);

fn __run_t3(s: ints) -> ints =
  let l = __load_t3(s) in
  let r = __run_pak_gate(l, 148) in
  __save_res(r, 3, 1, 2);

fn __run_t4(s: ints) -> ints =
  let l = __load_t4(s) in
  let r = __run_pak_gate(l, 78) in
  __save_res(r, 4, 1, 3);

fn __run_t5(s: ints) -> ints =
  let l = __load_t5(s) in
  let r = __run_pak_gate(l, 78) in
  __save_res(r, 5, 1, 3);

fn __run_t6(s: ints) -> ints =
  let l = __load_t6(s) in
  let r = __run_pak_gate(l, 78) in
  __save_res(r, 6, 1, 3);

fn __run_t7(s: ints) -> ints =
  let l = __load_t7(s) in
  let r = __run_pak_gate(l, 78) in
  __save_res(r, 7, 1, 3);

fn __run_t8(s: ints) -> ints =
  let l = __load_t8(s) in
  let r = __run_pak_gate(l, 82) in
  __save_res(r, 8, 1, 1);

fn __run_t9(s: ints) -> ints =
  let l = __load_t9(s) in
  let r = __run_pak_gate(l, 272) in
  __save_res(r, 9, 1, 2);

fn __run_t10(s: ints) -> ints =
  let l = __load_t10(s) in
  let r = __run_pak_gate(l, 144) in
  __save_res(r, 10, 1, 2);

fn __run_t11(s: ints) -> ints =
  let l = __load_fill32(s) in
  let r = __run_pak_gate(l, 2060) in
  __save_res(r, 11, 1, 2);

fn __run_t12(s: ints) -> ints =
  let l = __load_t12(s) in
  let r = __run_pak_gate(l, 0) in
  __save_res(r, 12, 0, 1);

fn __run_t13(s: ints) -> ints =
  let l = __load_t13(s) in
  let r = __run_pak_gate(l, 4) in
  __save_res(r, 13, 0, 1);

fn __run_t14(s: ints) -> ints =
  let l = __load_t14(s) in
  let r = __run_pak_gate(l, 11) in
  __save_res(r, 14, 0, 1);

fn __run_t15(s: ints) -> ints =
  let l = __load_t15(s) in
  let r = __run_pak_gate(l, 76) in
  __save_res(r, 15, 0, 1);

fn __run_t16(s: ints) -> ints =
  let l = __load_t16(s) in
  let r = __run_pak_gate(l, 76) in
  __save_res(r, 16, 0, 1);

fn __run_t17(s: ints) -> ints =
  let l = __load_t17(s) in
  let r = __run_pak_gate(l, 76) in
  __save_res(r, 17, 0, 1);

fn __run_t18(s: ints) -> ints =
  let l = __load_t18(s) in
  let r = __run_pak_gate(l, 76) in
  __save_res(r, 18, 0, 1);

fn __run_t19(s: ints) -> ints =
  let l = __load_t19(s) in
  let r = __run_pak_gate(l, 76) in
  __save_res(r, 19, 0, 1);

fn __run_t20(s: ints) -> ints =
  let l = __load_t20(s) in
  let r = __run_pak_gate(l, 76) in
  __save_res(r, 20, 0, 1);

fn __run_t21(s: ints) -> ints =
  let l = __load_t21(s) in
  let r = __run_pak_gate(l, 12) in
  __save_res(r, 21, 0, 1);

fn __run_t22(s: ints) -> ints =
  let l = __load_t22(s) in
  let r = __run_pak_gate(l, 76) in
  __save_res(r, 22, 0, 1);

fn __run_t23(s: ints) -> ints =
  let l = __load_t23(s) in
  let r = __run_pak_gate(l, 76) in
  __save_res(r, 23, 0, 1);

fn __run_t24(s: ints) -> ints =
  let l = __load_t24(s) in
  let r = __run_pak_gate(l, 76) in
  __save_res(r, 24, 0, 1);

fn __run_t25(s: ints) -> ints =
  let l = __load_t25(s) in
  let r = __run_pak_gate(l, 75) in
  __save_res(r, 25, 0, 1);

fn __run_t26(s: ints) -> ints =
  let l = __load_t26(s) in
  let r = __run_pak_gate(l, 80) in
  __save_res(r, 26, 0, 2);

fn __run_t27(s: ints) -> ints =
  let l = __load_t27(s) in
  let r = __run_pak_gate(l, 80) in
  __save_res(r, 27, 0, 2);

fn __run_t28(s: ints) -> ints =
  let l = __load_t28(s) in
  let r = __run_pak_gate(l, 80) in
  __save_res(r, 28, 0, 2);

fn __run_t29(s: ints) -> ints =
  let l = __load_t29(s) in
  let r = __run_pak_gate(l, 80) in
  __save_res(r, 29, 0, 2);

fn __run_t30(s: ints) -> ints =
  let l = __load_t30(s) in
  let r = __run_pak_gate(l, 80) in
  __save_res(r, 30, 0, 2);

fn __run_t31(s: ints) -> ints =
  let l = __load_t31(s) in
  let r = __run_pak_gate(l, 80) in
  __save_res(r, 31, 0, 2);

fn __run_t32(s: ints) -> ints =
  let l = __load_t32(s) in
  let r = __run_pak_gate(l, 80) in
  __save_res(r, 32, 0, 2);

fn __run_t33(s: ints) -> ints =
  let l = __load_t33(s) in
  let r = __run_pak_gate(l, 80) in
  __save_res(r, 33, 0, 2);

fn __run_t34(s: ints) -> ints =
  let l = __load_t34(s) in
  let r = __run_pak_gate(l, 80) in
  __save_res(r, 34, 0, 3);

fn __run_t35(s: ints) -> ints =
  let l = __load_t35(s) in
  let r = __run_pak_gate(l, 80) in
  __save_res(r, 35, 0, 3);

fn __run_t36(s: ints) -> ints =
  let l = __load_t36(s) in
  let r = __run_pak_gate(l, 80) in
  __save_res(r, 36, 0, 3);

fn __run_t37(s: ints) -> ints =
  let l = __load_t37(s) in
  let r = __run_pak_gate(l, 80) in
  __save_res(r, 37, 0, 3);

fn __run_t38(s: ints) -> ints =
  let l = __load_t38(s) in
  let r = __run_pak_gate(l, 80) in
  __save_res(r, 38, 0, 3);

fn __run_t39(s: ints) -> ints =
  let l = __load_t39(s) in
  let r = __run_pak_gate(l, 80) in
  __save_res(r, 39, 0, 3);

fn __run_t40(s: ints) -> ints =
  let l = __load_t40(s) in
  let r = __run_pak_gate(l, 80) in
  __save_res(r, 40, 0, 3);

fn __run_t41(s: ints) -> ints =
  let l = __load_t41(s) in
  let r = __run_pak_gate(l, 80) in
  __save_res(r, 41, 0, 3);

fn __run_t42(s: ints) -> ints =
  let l = __load_t42(s) in
  let r = __run_pak_gate(l, 80) in
  __save_res(r, 42, 0, 3);

fn __run_t43(s: ints) -> ints =
  let l = __load_t43(s) in
  let r = __run_pak_gate(l, 144) in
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
  let pc = ints_get(s, 2108, 0) in
  let h = ints_get(s, 2105, 0) in
  let d = ints_get(s, 2106, 0) in
  let sc = ints_get(s, 2107, 0) in
  let ok = ((pc == 44) && (h == 1) && (d == 1) && (sc == 1)) ? 1 : 0 in
  let s1 = ints_set(s, 7936, 1346456372) in
  let s2 = ints_set(s1, 7937, ok) in
  let s3 = ints_set(s2, 7938, pc) in
  let s4 = ints_set(s3, 7939, 44) in
  let s5 = ints_set(s4, 7940, h) in
  let s6 = ints_set(s5, 7941, d) in
  let s7 = ints_set(s6, 7942, sc) in
  ints_set(s7, 7943, 1);

fn main(s: ints) -> ints =
  let i0 = ints_set(s, 2105, 1) in
  let i1 = ints_set(i0, 2106, 1) in
  let i2 = ints_set(i1, 2107, 1) in
  let i3 = ints_set(i2, 2108, 0) in
  let c0 = __chain_0(i3) in
  let c1 = __chain_1(c0) in
  let c2 = __chain_2(c1) in
  let c3 = __chain_3(c2) in
  __finalize(c3);
