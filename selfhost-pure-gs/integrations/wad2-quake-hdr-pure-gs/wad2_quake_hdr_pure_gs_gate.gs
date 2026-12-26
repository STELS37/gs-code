// Standalone Pure-GS zero-libc Quake/Half-Life WAD2/WAD3 header & directory guard gate
// Strict linear s:ints discipline; no recursion; no nested iterate; no 'record' keyword.
// Summary magic: 1463895090 (0x57414432, "WAD2")

fn __rd_le32_pos(s: ints, off: int) -> int =
  let b0 = ints_get(s, off, 0) in
  let b1 = ints_get(s, off + 1, 0) in
  let b2 = ints_get(s, off + 2, 0) in
  let b3 = ints_get(s, off + 3, 0) in
  let neg = (b3 >= 128) ? 1 : 0 in
  let val = b0 + (b1 * 256) + (b2 * 65536) + (b3 * 16777216) in
  (neg == 1) ? -1 : val;

fn __step_ch(st: int, c: int) -> int =
  let ok = (st >= 2) ? 1 : 0 in
  let seen_nul = st - (ok * 2) in
  let is_nul = (c == 0) ? 1 : 0 in
  let is_print = ((c >= 32) && (c <= 126)) ? 1 : 0 in
  let ok_if_ch = ((seen_nul == 0) && (is_print == 1)) ? ok : 0 in
  let ok2 = (is_nul == 1) ? ok : ok_if_ch in
  let sn2 = ((seen_nul == 1) || (is_nul == 1)) ? 1 : 0 in
  (ok2 * 2) + sn2;

fn __chk8(s: ints, off: int, st0: int) -> int =
  let st1 = __step_ch(st0, ints_get(s, off, 0)) in
  let st2 = __step_ch(st1, ints_get(s, off + 1, 0)) in
  let st3 = __step_ch(st2, ints_get(s, off + 2, 0)) in
  let st4 = __step_ch(st3, ints_get(s, off + 3, 0)) in
  let st5 = __step_ch(st4, ints_get(s, off + 4, 0)) in
  let st6 = __step_ch(st5, ints_get(s, off + 5, 0)) in
  let st7 = __step_ch(st6, ints_get(s, off + 6, 0)) in
  __step_ch(st7, ints_get(s, off + 7, 0));

fn __check_name16(s: ints, off: int) -> int =
  let c0 = ints_get(s, off, 0) in
  let first_ok = (c0 >= 32) && (c0 <= 126) in
  let st0 = first_ok ? 2 : 0 in
  let s1 = __chk8(s, off, st0) in
  let s2 = __chk8(s, off + 8, s1) in
  (s2 >= 2) ? 1 : 0;

fn __step_entry(s: ints, idx: int) -> ints =
  let err = ints_get(s, 1101, 0) in
  let nent = ints_get(s, 1102, 0) in
  let dirofs = ints_get(s, 1103, 0) in
  let active = ((err == 0) && (idx < nent)) ? 1 : 0 in
  let eoff = (active == 1) ? (dirofs + (idx * 32)) : 0 in
  let fp = __rd_le32_pos(s, eoff) in
  let dsz = __rd_le32_pos(s, eoff + 4) in
  let sz = __rd_le32_pos(s, eoff + 8) in
  let comp = ints_get(s, eoff + 13, 0) in
  let pad0 = ints_get(s, eoff + 14, 0) in
  let pad1 = ints_get(s, eoff + 15, 0) in
  let nm_ok = __check_name16(s, eoff + 16) in
  let bad_neg = ((active == 1) && ((fp < 0) || (dsz < 0) || (sz < 0))) ? 1 : 0 in
  let z_fp_ok = (fp == 0) || ((fp >= 12) && (fp <= dirofs)) in
  let bad_z = ((active == 1) && (dsz == 0) && (!z_fp_ok)) ? 1 : 0 in
  let d_fp_ok = (fp >= 12) && (fp <= dirofs) in
  let bad_d_fp = ((active == 1) && (dsz > 0) && (!d_fp_ok)) ? 1 : 0 in
  let bad_d_sz = ((active == 1) && (dsz > 0) && (bad_d_fp == 0) && (dsz > (dirofs - fp))) ? 1 : 0 in
  let bad_comp = ((active == 1) && (!((comp == 0) || (comp == 1)))) ? 1 : 0 in
  let bad_comp0 = ((active == 1) && (comp == 0) && (dsz != sz)) ? 1 : 0 in
  let bad_pad = ((active == 1) && ((pad0 != 0) || (pad1 != 0))) ? 1 : 0 in
  let bad_nm = ((active == 1) && (nm_ok == 0)) ? 1 : 0 in
  let e_bad = ((bad_neg + bad_z + bad_d_fp + bad_d_sz + bad_comp + bad_comp0 + bad_pad + bad_nm) > 0) ? 1 : 0 in
  let err_new = ((active == 1) && (e_bad == 1)) ? 2 : err in
  ints_set(s, 1101, err_new);

fn __check_header(s: ints, buf_len: int) -> int =
  let len_ok = (buf_len >= 12) ? 1 : 0 in
  let m0 = ints_get(s, 0, 0) in
  let m1 = ints_get(s, 1, 0) in
  let m2 = ints_get(s, 2, 0) in
  let m3 = ints_get(s, 3, 0) in
  let magic_ok = (m0 == 87) && (m1 == 65) && (m2 == 68) && ((m3 == 50) || (m3 == 51)) in
  let nent = __rd_le32_pos(s, 4) in
  let dofs = __rd_le32_pos(s, 8) in
  let nent_ok = (nent >= 1) && (nent <= 32) in
  let dofs_ok = (dofs >= 12) && (dofs <= buf_len) in
  let fit_ok = nent_ok && dofs_ok && ((nent * 32) <= (buf_len - dofs)) in
  ((len_ok == 1) && magic_ok && fit_ok) ? 1 : 0;

fn __init_state(s: ints, buf_len: int, hdr_ok: int, nent: int, dofs: int) -> ints =
  let err0 = (hdr_ok == 1) ? 0 : 1 in
  let nent0 = (hdr_ok == 1) ? nent : 0 in
  let dofs0 = (hdr_ok == 1) ? dofs : 0 in
  let s1 = ints_set(s, 1100, buf_len) in
  let s2 = ints_set(s1, 1101, err0) in
  let s3 = ints_set(s2, 1102, nent0) in
  ints_set(s3, 1103, dofs0);

fn __run_wad2_gate_inner(s: ints) -> ints =
  iterate(__step_entry, 32, s);

fn __run_wad2_gate(s: ints, buf_len: int) -> ints =
  let hdr_ok = __check_header(s, buf_len) in
  let nent = __rd_le32_pos(s, 4) in
  let dofs = __rd_le32_pos(s, 8) in
  let s1 = __init_state(s, buf_len, hdr_ok, nent, dofs) in
  __run_wad2_gate_inner(s1);

fn __zero_step(s: ints, i: int) -> ints = ints_set(s, i, 0);

fn __zero_buf(s: ints) -> ints =
  iterate(__zero_step, 1088, s);

fn __mk32_step(s: ints, i: int) -> ints =
  let off = 12 + (i * 32) in
  let s1 = ints_set(s, off + 12, 68) in
  let s2 = ints_set(s1, off + 16, 84) in
  ints_set(s2, off + 17, 65 + (i % 26));

fn __load_fill32(s: ints) -> ints =
  let z = __zero_buf(s) in
  let h0 = ints_set(z, 0, 87) in
  let h1 = ints_set(h0, 1, 65) in
  let h2 = ints_set(h1, 2, 68) in
  let h3 = ints_set(h2, 3, 50) in
  let h4 = ints_set(h3, 4, 32) in
  let h5 = ints_set(h4, 8, 12) in
  iterate(__mk32_step, 32, h5);

fn __ld_0_0(s: ints) -> ints =
  let t0 = ints_set(s, 0, 87) in
  let t1 = ints_set(t0, 1, 65) in
  let t2 = ints_set(t1, 2, 68) in
  let t3 = ints_set(t2, 3, 50) in
  let t4 = ints_set(t3, 4, 1) in
  let t5 = ints_set(t4, 8, 16) in
  let t6 = ints_set(t5, 12, 65) in
  let t7 = ints_set(t6, 13, 66) in
  let t8 = ints_set(t7, 14, 67) in
  let t9 = ints_set(t8, 15, 68) in
  let t10 = ints_set(t9, 16, 12) in
  let t11 = ints_set(t10, 20, 4) in
  let t12 = ints_set(t11, 24, 4) in
  let t13 = ints_set(t12, 28, 66) in
  let t14 = ints_set(t13, 32, 67) in
  ints_set(t14, 33, 79);

fn __ld_0_1(s: ints) -> ints =
  let t0 = ints_set(s, 34, 78) in
  let t1 = ints_set(t0, 35, 67) in
  let t2 = ints_set(t1, 36, 72) in
  let t3 = ints_set(t2, 37, 65) in
  let t4 = ints_set(t3, 38, 82) in
  ints_set(t4, 39, 83);

fn __load_t0(s: ints) -> ints =
  let z = __zero_buf(s) in
  let c0 = __ld_0_0(z) in
  __ld_0_1(c0);

fn __ld_1_0(s: ints) -> ints =
  let t0 = ints_set(s, 0, 87) in
  let t1 = ints_set(t0, 1, 65) in
  let t2 = ints_set(t1, 2, 68) in
  let t3 = ints_set(t2, 3, 51) in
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
  let t0 = ints_set(s, 28, 8) in
  let t1 = ints_set(t0, 32, 67) in
  let t2 = ints_set(t1, 36, 66) in
  let t3 = ints_set(t2, 37, 82) in
  let t4 = ints_set(t3, 38, 73) in
  let t5 = ints_set(t4, 39, 67) in
  let t6 = ints_set(t5, 40, 75) in
  let t7 = ints_set(t6, 41, 48) in
  ints_set(t7, 42, 49);

fn __load_t1(s: ints) -> ints =
  let z = __zero_buf(s) in
  let c0 = __ld_1_0(z) in
  __ld_1_1(c0);

fn __ld_2_0(s: ints) -> ints =
  let t0 = ints_set(s, 0, 87) in
  let t1 = ints_set(t0, 1, 65) in
  let t2 = ints_set(t1, 2, 68) in
  let t3 = ints_set(t2, 3, 50) in
  let t4 = ints_set(t3, 4, 1) in
  let t5 = ints_set(t4, 8, 16) in
  let t6 = ints_set(t5, 12, 67) in
  let t7 = ints_set(t6, 13, 79) in
  let t8 = ints_set(t7, 14, 77) in
  let t9 = ints_set(t8, 15, 80) in
  let t10 = ints_set(t9, 16, 12) in
  let t11 = ints_set(t10, 20, 4) in
  let t12 = ints_set(t11, 24, 16) in
  let t13 = ints_set(t12, 28, 68) in
  let t14 = ints_set(t13, 29, 1) in
  ints_set(t14, 32, 83);

fn __ld_2_1(s: ints) -> ints =
  let t0 = ints_set(s, 33, 75) in
  let t1 = ints_set(t0, 34, 89) in
  ints_set(t1, 35, 49);

fn __load_t2(s: ints) -> ints =
  let z = __zero_buf(s) in
  let c0 = __ld_2_0(z) in
  __ld_2_1(c0);

fn __ld_3_0(s: ints) -> ints =
  let t0 = ints_set(s, 0, 87) in
  let t1 = ints_set(t0, 1, 65) in
  let t2 = ints_set(t1, 2, 68) in
  let t3 = ints_set(t2, 3, 50) in
  let t4 = ints_set(t3, 4, 1) in
  let t5 = ints_set(t4, 8, 12) in
  let t6 = ints_set(t5, 24, 64) in
  let t7 = ints_set(t6, 28, 80) in
  let t8 = ints_set(t7, 29, 65) in
  let t9 = ints_set(t8, 30, 76) in
  let t10 = ints_set(t9, 31, 69) in
  let t11 = ints_set(t10, 32, 84) in
  let t12 = ints_set(t11, 33, 84) in
  ints_set(t12, 34, 69);

fn __load_t3(s: ints) -> ints =
  let z = __zero_buf(s) in
  __ld_3_0(z);

fn __ld_4_0(s: ints) -> ints =
  let t0 = ints_set(s, 0, 87) in
  let t1 = ints_set(t0, 1, 65) in
  let t2 = ints_set(t1, 2, 68) in
  let t3 = ints_set(t2, 3, 51) in
  let t4 = ints_set(t3, 4, 1) in
  let t5 = ints_set(t4, 8, 12) in
  let t6 = ints_set(t5, 12, 12) in
  let t7 = ints_set(t6, 24, 67) in
  let t8 = ints_set(t7, 28, 69) in
  let t9 = ints_set(t8, 29, 77) in
  let t10 = ints_set(t9, 30, 80) in
  let t11 = ints_set(t10, 31, 84) in
  ints_set(t11, 32, 89);

fn __load_t4(s: ints) -> ints =
  let z = __zero_buf(s) in
  __ld_4_0(z);

fn __ld_5_0(s: ints) -> ints =
  let t0 = ints_set(s, 0, 87) in
  let t1 = ints_set(t0, 1, 65) in
  let t2 = ints_set(t1, 2, 68) in
  let t3 = ints_set(t2, 3, 50) in
  let t4 = ints_set(t3, 4, 1) in
  let t5 = ints_set(t4, 8, 14) in
  let t6 = ints_set(t5, 12, 79) in
  let t7 = ints_set(t6, 13, 75) in
  let t8 = ints_set(t7, 14, 12) in
  let t9 = ints_set(t8, 18, 2) in
  let t10 = ints_set(t9, 22, 2) in
  let t11 = ints_set(t10, 26, 68) in
  let t12 = ints_set(t11, 30, 48) in
  let t13 = ints_set(t12, 31, 49) in
  let t14 = ints_set(t13, 32, 50) in
  ints_set(t14, 33, 51);

fn __ld_5_1(s: ints) -> ints =
  let t0 = ints_set(s, 34, 52) in
  let t1 = ints_set(t0, 35, 53) in
  let t2 = ints_set(t1, 36, 54) in
  let t3 = ints_set(t2, 37, 55) in
  let t4 = ints_set(t3, 38, 56) in
  let t5 = ints_set(t4, 39, 57) in
  let t6 = ints_set(t5, 40, 65) in
  let t7 = ints_set(t6, 41, 66) in
  let t8 = ints_set(t7, 42, 67) in
  let t9 = ints_set(t8, 43, 68) in
  let t10 = ints_set(t9, 44, 69) in
  ints_set(t10, 45, 70);

fn __load_t5(s: ints) -> ints =
  let z = __zero_buf(s) in
  let c0 = __ld_5_0(z) in
  __ld_5_1(c0);

fn __ld_6_0(s: ints) -> ints =
  let t0 = ints_set(s, 0, 87) in
  let t1 = ints_set(t0, 1, 65) in
  let t2 = ints_set(t1, 2, 68) in
  let t3 = ints_set(t2, 3, 51) in
  let t4 = ints_set(t3, 4, 1) in
  let t5 = ints_set(t4, 8, 14) in
  let t6 = ints_set(t5, 12, 79) in
  let t7 = ints_set(t6, 13, 75) in
  let t8 = ints_set(t7, 14, 12) in
  let t9 = ints_set(t8, 18, 2) in
  let t10 = ints_set(t9, 22, 2) in
  let t11 = ints_set(t10, 26, 67) in
  let t12 = ints_set(t11, 30, 123) in
  let t13 = ints_set(t12, 31, 66) in
  let t14 = ints_set(t13, 32, 76) in
  ints_set(t14, 33, 85);

fn __ld_6_1(s: ints) -> ints =
  let t0 = ints_set(s, 34, 69) in
  let t1 = ints_set(t0, 35, 95) in
  let t2 = ints_set(t1, 36, 71) in
  let t3 = ints_set(t2, 37, 82) in
  let t4 = ints_set(t3, 38, 73) in
  let t5 = ints_set(t4, 39, 68) in
  let t6 = ints_set(t5, 40, 43) in
  ints_set(t6, 41, 49);

fn __load_t6(s: ints) -> ints =
  let z = __zero_buf(s) in
  let c0 = __ld_6_0(z) in
  __ld_6_1(c0);

fn __ld_7_0(s: ints) -> ints =
  let t0 = ints_set(s, 0, 87) in
  let t1 = ints_set(t0, 1, 65) in
  let t2 = ints_set(t1, 2, 68) in
  let t3 = ints_set(t2, 3, 50) in
  let t4 = ints_set(t3, 4, 2) in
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
  ints_set(t14, 24, 4);

fn __ld_7_1(s: ints) -> ints =
  let t0 = ints_set(s, 28, 4) in
  let t1 = ints_set(t0, 32, 68) in
  let t2 = ints_set(t1, 36, 84) in
  let t3 = ints_set(t2, 37, 49) in
  let t4 = ints_set(t3, 52, 16) in
  let t5 = ints_set(t4, 56, 4) in
  let t6 = ints_set(t5, 60, 4) in
  let t7 = ints_set(t6, 64, 68) in
  let t8 = ints_set(t7, 68, 84) in
  ints_set(t8, 69, 50);

fn __load_t7(s: ints) -> ints =
  let z = __zero_buf(s) in
  let c0 = __ld_7_0(z) in
  __ld_7_1(c0);

fn __ld_8_0(s: ints) -> ints =
  let t0 = ints_set(s, 0, 87) in
  let t1 = ints_set(t0, 1, 65) in
  let t2 = ints_set(t1, 2, 68) in
  let t3 = ints_set(t2, 3, 50) in
  let t4 = ints_set(t3, 4, 1) in
  let t5 = ints_set(t4, 8, 16) in
  let t6 = ints_set(t5, 12, 65) in
  let t7 = ints_set(t6, 13, 66) in
  let t8 = ints_set(t7, 14, 67) in
  let t9 = ints_set(t8, 15, 68) in
  let t10 = ints_set(t9, 16, 12) in
  let t11 = ints_set(t10, 20, 4) in
  let t12 = ints_set(t11, 24, 4) in
  let t13 = ints_set(t12, 28, 68) in
  let t14 = ints_set(t13, 32, 84) in
  ints_set(t14, 33, 49);

fn __load_t8(s: ints) -> ints =
  let z = __zero_buf(s) in
  __ld_8_0(z);

fn __ld_9_0(s: ints) -> ints =
  let t0 = ints_set(s, 0, 87) in
  let t1 = ints_set(t0, 1, 65) in
  let t2 = ints_set(t1, 2, 68) in
  let t3 = ints_set(t2, 3, 51) in
  let t4 = ints_set(t3, 4, 4) in
  let t5 = ints_set(t4, 8, 16) in
  let t6 = ints_set(t5, 12, 97) in
  let t7 = ints_set(t6, 13, 98) in
  let t8 = ints_set(t7, 14, 99) in
  let t9 = ints_set(t8, 15, 100) in
  let t10 = ints_set(t9, 16, 12) in
  let t11 = ints_set(t10, 20, 1) in
  let t12 = ints_set(t11, 24, 1) in
  let t13 = ints_set(t12, 28, 67) in
  let t14 = ints_set(t13, 32, 84) in
  ints_set(t14, 33, 69);

fn __ld_9_1(s: ints) -> ints =
  let t0 = ints_set(s, 34, 88) in
  let t1 = ints_set(t0, 35, 48) in
  let t2 = ints_set(t1, 48, 13) in
  let t3 = ints_set(t2, 52, 1) in
  let t4 = ints_set(t3, 56, 1) in
  let t5 = ints_set(t4, 60, 67) in
  let t6 = ints_set(t5, 64, 84) in
  let t7 = ints_set(t6, 65, 69) in
  let t8 = ints_set(t7, 66, 88) in
  let t9 = ints_set(t8, 67, 49) in
  let t10 = ints_set(t9, 80, 14) in
  let t11 = ints_set(t10, 84, 1) in
  let t12 = ints_set(t11, 88, 1) in
  let t13 = ints_set(t12, 92, 67) in
  let t14 = ints_set(t13, 96, 84) in
  ints_set(t14, 97, 69);

fn __ld_9_2(s: ints) -> ints =
  let t0 = ints_set(s, 98, 88) in
  let t1 = ints_set(t0, 99, 50) in
  let t2 = ints_set(t1, 112, 15) in
  let t3 = ints_set(t2, 116, 1) in
  let t4 = ints_set(t3, 120, 1) in
  let t5 = ints_set(t4, 124, 67) in
  let t6 = ints_set(t5, 128, 84) in
  let t7 = ints_set(t6, 129, 69) in
  let t8 = ints_set(t7, 130, 88) in
  ints_set(t8, 131, 51);

fn __load_t9(s: ints) -> ints =
  let z = __zero_buf(s) in
  let c0 = __ld_9_0(z) in
  let c1 = __ld_9_1(c0) in
  __ld_9_2(c1);

fn __ld_10_0(s: ints) -> ints =
  let t0 = ints_set(s, 0, 87) in
  let t1 = ints_set(t0, 1, 65) in
  let t2 = ints_set(t1, 2, 68) in
  let t3 = ints_set(t2, 3, 50) in
  let t4 = ints_set(t3, 4, 2) in
  let t5 = ints_set(t4, 8, 18) in
  let t6 = ints_set(t5, 12, 49) in
  let t7 = ints_set(t6, 13, 50) in
  let t8 = ints_set(t7, 14, 51) in
  let t9 = ints_set(t8, 15, 52) in
  let t10 = ints_set(t9, 16, 53) in
  let t11 = ints_set(t10, 17, 54) in
  let t12 = ints_set(t11, 18, 12) in
  let t13 = ints_set(t12, 22, 4) in
  let t14 = ints_set(t13, 26, 4) in
  ints_set(t14, 30, 68);

fn __ld_10_1(s: ints) -> ints =
  let t0 = ints_set(s, 34, 82) in
  let t1 = ints_set(t0, 35, 65) in
  let t2 = ints_set(t1, 36, 87) in
  let t3 = ints_set(t2, 50, 16) in
  let t4 = ints_set(t3, 54, 2) in
  let t5 = ints_set(t4, 58, 10) in
  let t6 = ints_set(t5, 62, 68) in
  let t7 = ints_set(t6, 63, 1) in
  let t8 = ints_set(t7, 66, 76) in
  ints_set(t8, 67, 90);

fn __load_t10(s: ints) -> ints =
  let z = __zero_buf(s) in
  let c0 = __ld_10_0(z) in
  __ld_10_1(c0);

fn __load_t12(s: ints) -> ints =
  __zero_buf(s);

fn __ld_13_0(s: ints) -> ints =
  let t0 = ints_set(s, 0, 87) in
  let t1 = ints_set(t0, 1, 65) in
  let t2 = ints_set(t1, 2, 68) in
  ints_set(t2, 3, 50);

fn __load_t13(s: ints) -> ints =
  let z = __zero_buf(s) in
  __ld_13_0(z);

fn __ld_14_0(s: ints) -> ints =
  let t0 = ints_set(s, 0, 87) in
  let t1 = ints_set(t0, 1, 65) in
  let t2 = ints_set(t1, 2, 68) in
  let t3 = ints_set(t2, 3, 50) in
  let t4 = ints_set(t3, 4, 1) in
  ints_set(t4, 8, 12);

fn __load_t14(s: ints) -> ints =
  let z = __zero_buf(s) in
  __ld_14_0(z);

fn __ld_15_0(s: ints) -> ints =
  let t0 = ints_set(s, 0, 87) in
  let t1 = ints_set(t0, 1, 65) in
  let t2 = ints_set(t1, 2, 68) in
  let t3 = ints_set(t2, 3, 52) in
  let t4 = ints_set(t3, 4, 1) in
  let t5 = ints_set(t4, 8, 12) in
  let t6 = ints_set(t5, 12, 12) in
  ints_set(t6, 28, 65);

fn __load_t15(s: ints) -> ints =
  let z = __zero_buf(s) in
  __ld_15_0(z);

fn __ld_16_0(s: ints) -> ints =
  let t0 = ints_set(s, 0, 73) in
  let t1 = ints_set(t0, 1, 87) in
  let t2 = ints_set(t1, 2, 65) in
  let t3 = ints_set(t2, 3, 68) in
  let t4 = ints_set(t3, 4, 1) in
  let t5 = ints_set(t4, 8, 12) in
  let t6 = ints_set(t5, 12, 12) in
  ints_set(t6, 28, 65);

fn __load_t16(s: ints) -> ints =
  let z = __zero_buf(s) in
  __ld_16_0(z);

fn __ld_17_0(s: ints) -> ints =
  let t0 = ints_set(s, 0, 119) in
  let t1 = ints_set(t0, 1, 97) in
  let t2 = ints_set(t1, 2, 100) in
  let t3 = ints_set(t2, 3, 50) in
  let t4 = ints_set(t3, 4, 1) in
  let t5 = ints_set(t4, 8, 12) in
  let t6 = ints_set(t5, 12, 12) in
  ints_set(t6, 28, 65);

fn __load_t17(s: ints) -> ints =
  let z = __zero_buf(s) in
  __ld_17_0(z);

fn __ld_18_0(s: ints) -> ints =
  let t0 = ints_set(s, 0, 87) in
  let t1 = ints_set(t0, 1, 65) in
  let t2 = ints_set(t1, 2, 68) in
  let t3 = ints_set(t2, 3, 50) in
  ints_set(t3, 8, 12);

fn __load_t18(s: ints) -> ints =
  let z = __zero_buf(s) in
  __ld_18_0(z);

fn __ld_19_0(s: ints) -> ints =
  let t0 = ints_set(s, 0, 87) in
  let t1 = ints_set(t0, 1, 65) in
  let t2 = ints_set(t1, 2, 68) in
  let t3 = ints_set(t2, 3, 50) in
  let t4 = ints_set(t3, 4, 33) in
  let t5 = ints_set(t4, 8, 12) in
  let t6 = ints_set(t5, 12, 12) in
  ints_set(t6, 28, 65);

fn __load_t19(s: ints) -> ints =
  let z = __zero_buf(s) in
  __ld_19_0(z);

fn __ld_20_0(s: ints) -> ints =
  let t0 = ints_set(s, 0, 87) in
  let t1 = ints_set(t0, 1, 65) in
  let t2 = ints_set(t1, 2, 68) in
  let t3 = ints_set(t2, 3, 50) in
  let t4 = ints_set(t3, 4, 1) in
  let t5 = ints_set(t4, 7, 128) in
  let t6 = ints_set(t5, 8, 12) in
  let t7 = ints_set(t6, 12, 12) in
  ints_set(t7, 28, 65);

fn __load_t20(s: ints) -> ints =
  let z = __zero_buf(s) in
  __ld_20_0(z);

fn __ld_21_0(s: ints) -> ints =
  let t0 = ints_set(s, 0, 87) in
  let t1 = ints_set(t0, 1, 65) in
  let t2 = ints_set(t1, 2, 68) in
  let t3 = ints_set(t2, 3, 50) in
  let t4 = ints_set(t3, 4, 1) in
  let t5 = ints_set(t4, 12, 12) in
  ints_set(t5, 28, 65);

fn __load_t21(s: ints) -> ints =
  let z = __zero_buf(s) in
  __ld_21_0(z);

fn __ld_22_0(s: ints) -> ints =
  let t0 = ints_set(s, 0, 87) in
  let t1 = ints_set(t0, 1, 65) in
  let t2 = ints_set(t1, 2, 68) in
  let t3 = ints_set(t2, 3, 50) in
  let t4 = ints_set(t3, 4, 1) in
  let t5 = ints_set(t4, 8, 11) in
  let t6 = ints_set(t5, 12, 12) in
  ints_set(t6, 28, 65);

fn __load_t22(s: ints) -> ints =
  let z = __zero_buf(s) in
  __ld_22_0(z);

fn __ld_23_0(s: ints) -> ints =
  let t0 = ints_set(s, 0, 87) in
  let t1 = ints_set(t0, 1, 65) in
  let t2 = ints_set(t1, 2, 68) in
  let t3 = ints_set(t2, 3, 50) in
  let t4 = ints_set(t3, 4, 1) in
  let t5 = ints_set(t4, 8, 12) in
  let t6 = ints_set(t5, 11, 128) in
  let t7 = ints_set(t6, 12, 12) in
  ints_set(t7, 28, 65);

fn __load_t23(s: ints) -> ints =
  let z = __zero_buf(s) in
  __ld_23_0(z);

fn __ld_24_0(s: ints) -> ints =
  let t0 = ints_set(s, 0, 87) in
  let t1 = ints_set(t0, 1, 65) in
  let t2 = ints_set(t1, 2, 68) in
  let t3 = ints_set(t2, 3, 50) in
  let t4 = ints_set(t3, 4, 1) in
  let t5 = ints_set(t4, 8, 12) in
  let t6 = ints_set(t5, 12, 12) in
  ints_set(t6, 28, 65);

fn __load_t24(s: ints) -> ints =
  let z = __zero_buf(s) in
  __ld_24_0(z);

fn __ld_25_0(s: ints) -> ints =
  let t0 = ints_set(s, 0, 87) in
  let t1 = ints_set(t0, 1, 65) in
  let t2 = ints_set(t1, 2, 68) in
  let t3 = ints_set(t2, 3, 50) in
  let t4 = ints_set(t3, 4, 1) in
  let t5 = ints_set(t4, 8, 100) in
  let t6 = ints_set(t5, 12, 12) in
  ints_set(t6, 28, 65);

fn __load_t25(s: ints) -> ints =
  let z = __zero_buf(s) in
  __ld_25_0(z);

fn __ld_26_0(s: ints) -> ints =
  let t0 = ints_set(s, 0, 87) in
  let t1 = ints_set(t0, 1, 65) in
  let t2 = ints_set(t1, 2, 68) in
  let t3 = ints_set(t2, 3, 50) in
  let t4 = ints_set(t3, 4, 1) in
  let t5 = ints_set(t4, 8, 16) in
  let t6 = ints_set(t5, 12, 65) in
  let t7 = ints_set(t6, 13, 66) in
  let t8 = ints_set(t7, 14, 67) in
  let t9 = ints_set(t8, 15, 68) in
  let t10 = ints_set(t9, 20, 4) in
  let t11 = ints_set(t10, 24, 4) in
  let t12 = ints_set(t11, 28, 68) in
  let t13 = ints_set(t12, 32, 84) in
  ints_set(t13, 33, 49);

fn __load_t26(s: ints) -> ints =
  let z = __zero_buf(s) in
  __ld_26_0(z);

fn __ld_27_0(s: ints) -> ints =
  let t0 = ints_set(s, 0, 87) in
  let t1 = ints_set(t0, 1, 65) in
  let t2 = ints_set(t1, 2, 68) in
  let t3 = ints_set(t2, 3, 50) in
  let t4 = ints_set(t3, 4, 1) in
  let t5 = ints_set(t4, 8, 16) in
  let t6 = ints_set(t5, 12, 65) in
  let t7 = ints_set(t6, 13, 66) in
  let t8 = ints_set(t7, 14, 67) in
  let t9 = ints_set(t8, 15, 68) in
  let t10 = ints_set(t9, 16, 11) in
  let t11 = ints_set(t10, 20, 4) in
  let t12 = ints_set(t11, 24, 4) in
  let t13 = ints_set(t12, 28, 68) in
  let t14 = ints_set(t13, 32, 84) in
  ints_set(t14, 33, 49);

fn __load_t27(s: ints) -> ints =
  let z = __zero_buf(s) in
  __ld_27_0(z);

fn __ld_28_0(s: ints) -> ints =
  let t0 = ints_set(s, 0, 87) in
  let t1 = ints_set(t0, 1, 65) in
  let t2 = ints_set(t1, 2, 68) in
  let t3 = ints_set(t2, 3, 50) in
  let t4 = ints_set(t3, 4, 1) in
  let t5 = ints_set(t4, 8, 16) in
  let t6 = ints_set(t5, 12, 65) in
  let t7 = ints_set(t6, 13, 66) in
  let t8 = ints_set(t7, 14, 67) in
  let t9 = ints_set(t8, 15, 68) in
  let t10 = ints_set(t9, 16, 12) in
  let t11 = ints_set(t10, 19, 128) in
  let t12 = ints_set(t11, 20, 4) in
  let t13 = ints_set(t12, 24, 4) in
  let t14 = ints_set(t13, 28, 68) in
  ints_set(t14, 32, 84);

fn __ld_28_1(s: ints) -> ints =
  ints_set(s, 33, 49);

fn __load_t28(s: ints) -> ints =
  let z = __zero_buf(s) in
  let c0 = __ld_28_0(z) in
  __ld_28_1(c0);

fn __ld_29_0(s: ints) -> ints =
  let t0 = ints_set(s, 0, 87) in
  let t1 = ints_set(t0, 1, 65) in
  let t2 = ints_set(t1, 2, 68) in
  let t3 = ints_set(t2, 3, 50) in
  let t4 = ints_set(t3, 4, 1) in
  let t5 = ints_set(t4, 8, 16) in
  let t6 = ints_set(t5, 12, 65) in
  let t7 = ints_set(t6, 13, 66) in
  let t8 = ints_set(t7, 14, 67) in
  let t9 = ints_set(t8, 15, 68) in
  let t10 = ints_set(t9, 16, 12) in
  let t11 = ints_set(t10, 20, 4) in
  let t12 = ints_set(t11, 23, 128) in
  let t13 = ints_set(t12, 24, 4) in
  let t14 = ints_set(t13, 28, 68) in
  ints_set(t14, 32, 84);

fn __ld_29_1(s: ints) -> ints =
  ints_set(s, 33, 49);

fn __load_t29(s: ints) -> ints =
  let z = __zero_buf(s) in
  let c0 = __ld_29_0(z) in
  __ld_29_1(c0);

fn __ld_30_0(s: ints) -> ints =
  let t0 = ints_set(s, 0, 87) in
  let t1 = ints_set(t0, 1, 65) in
  let t2 = ints_set(t1, 2, 68) in
  let t3 = ints_set(t2, 3, 50) in
  let t4 = ints_set(t3, 4, 1) in
  let t5 = ints_set(t4, 8, 16) in
  let t6 = ints_set(t5, 12, 65) in
  let t7 = ints_set(t6, 13, 66) in
  let t8 = ints_set(t7, 14, 67) in
  let t9 = ints_set(t8, 15, 68) in
  let t10 = ints_set(t9, 16, 12) in
  let t11 = ints_set(t10, 20, 4) in
  let t12 = ints_set(t11, 24, 4) in
  let t13 = ints_set(t12, 27, 128) in
  let t14 = ints_set(t13, 28, 68) in
  ints_set(t14, 29, 1);

fn __ld_30_1(s: ints) -> ints =
  let t0 = ints_set(s, 32, 84) in
  ints_set(t0, 33, 49);

fn __load_t30(s: ints) -> ints =
  let z = __zero_buf(s) in
  let c0 = __ld_30_0(z) in
  __ld_30_1(c0);

fn __ld_31_0(s: ints) -> ints =
  let t0 = ints_set(s, 0, 87) in
  let t1 = ints_set(t0, 1, 65) in
  let t2 = ints_set(t1, 2, 68) in
  let t3 = ints_set(t2, 3, 50) in
  let t4 = ints_set(t3, 4, 1) in
  let t5 = ints_set(t4, 8, 16) in
  let t6 = ints_set(t5, 12, 65) in
  let t7 = ints_set(t6, 13, 66) in
  let t8 = ints_set(t7, 14, 67) in
  let t9 = ints_set(t8, 15, 68) in
  let t10 = ints_set(t9, 16, 12) in
  let t11 = ints_set(t10, 20, 5) in
  let t12 = ints_set(t11, 24, 5) in
  let t13 = ints_set(t12, 28, 68) in
  let t14 = ints_set(t13, 32, 84) in
  ints_set(t14, 33, 49);

fn __load_t31(s: ints) -> ints =
  let z = __zero_buf(s) in
  __ld_31_0(z);

fn __ld_32_0(s: ints) -> ints =
  let t0 = ints_set(s, 0, 87) in
  let t1 = ints_set(t0, 1, 65) in
  let t2 = ints_set(t1, 2, 68) in
  let t3 = ints_set(t2, 3, 50) in
  let t4 = ints_set(t3, 4, 1) in
  let t5 = ints_set(t4, 8, 16) in
  let t6 = ints_set(t5, 12, 65) in
  let t7 = ints_set(t6, 13, 66) in
  let t8 = ints_set(t7, 14, 67) in
  let t9 = ints_set(t8, 15, 68) in
  let t10 = ints_set(t9, 16, 20) in
  let t11 = ints_set(t10, 20, 4) in
  let t12 = ints_set(t11, 24, 4) in
  let t13 = ints_set(t12, 28, 68) in
  let t14 = ints_set(t13, 32, 84) in
  ints_set(t14, 33, 49);

fn __load_t32(s: ints) -> ints =
  let z = __zero_buf(s) in
  __ld_32_0(z);

fn __ld_33_0(s: ints) -> ints =
  let t0 = ints_set(s, 0, 87) in
  let t1 = ints_set(t0, 1, 65) in
  let t2 = ints_set(t1, 2, 68) in
  let t3 = ints_set(t2, 3, 50) in
  let t4 = ints_set(t3, 4, 1) in
  let t5 = ints_set(t4, 8, 16) in
  let t6 = ints_set(t5, 12, 65) in
  let t7 = ints_set(t6, 13, 66) in
  let t8 = ints_set(t7, 14, 67) in
  let t9 = ints_set(t8, 15, 68) in
  let t10 = ints_set(t9, 16, 12) in
  let t11 = ints_set(t10, 20, 4) in
  let t12 = ints_set(t11, 24, 4) in
  let t13 = ints_set(t12, 28, 68) in
  let t14 = ints_set(t13, 29, 2) in
  ints_set(t14, 32, 84);

fn __ld_33_1(s: ints) -> ints =
  ints_set(s, 33, 49);

fn __load_t33(s: ints) -> ints =
  let z = __zero_buf(s) in
  let c0 = __ld_33_0(z) in
  __ld_33_1(c0);

fn __ld_34_0(s: ints) -> ints =
  let t0 = ints_set(s, 0, 87) in
  let t1 = ints_set(t0, 1, 65) in
  let t2 = ints_set(t1, 2, 68) in
  let t3 = ints_set(t2, 3, 50) in
  let t4 = ints_set(t3, 4, 1) in
  let t5 = ints_set(t4, 8, 16) in
  let t6 = ints_set(t5, 12, 65) in
  let t7 = ints_set(t6, 13, 66) in
  let t8 = ints_set(t7, 14, 67) in
  let t9 = ints_set(t8, 15, 68) in
  let t10 = ints_set(t9, 16, 12) in
  let t11 = ints_set(t10, 20, 4) in
  let t12 = ints_set(t11, 24, 8) in
  let t13 = ints_set(t12, 28, 68) in
  let t14 = ints_set(t13, 32, 84) in
  ints_set(t14, 33, 49);

fn __load_t34(s: ints) -> ints =
  let z = __zero_buf(s) in
  __ld_34_0(z);

fn __ld_35_0(s: ints) -> ints =
  let t0 = ints_set(s, 0, 87) in
  let t1 = ints_set(t0, 1, 65) in
  let t2 = ints_set(t1, 2, 68) in
  let t3 = ints_set(t2, 3, 50) in
  let t4 = ints_set(t3, 4, 1) in
  let t5 = ints_set(t4, 8, 16) in
  let t6 = ints_set(t5, 12, 65) in
  let t7 = ints_set(t6, 13, 66) in
  let t8 = ints_set(t7, 14, 67) in
  let t9 = ints_set(t8, 15, 68) in
  let t10 = ints_set(t9, 16, 12) in
  let t11 = ints_set(t10, 20, 4) in
  let t12 = ints_set(t11, 24, 4) in
  let t13 = ints_set(t12, 28, 68) in
  let t14 = ints_set(t13, 30, 1) in
  ints_set(t14, 32, 84);

fn __ld_35_1(s: ints) -> ints =
  ints_set(s, 33, 49);

fn __load_t35(s: ints) -> ints =
  let z = __zero_buf(s) in
  let c0 = __ld_35_0(z) in
  __ld_35_1(c0);

fn __ld_36_0(s: ints) -> ints =
  let t0 = ints_set(s, 0, 87) in
  let t1 = ints_set(t0, 1, 65) in
  let t2 = ints_set(t1, 2, 68) in
  let t3 = ints_set(t2, 3, 50) in
  let t4 = ints_set(t3, 4, 1) in
  let t5 = ints_set(t4, 8, 16) in
  let t6 = ints_set(t5, 12, 65) in
  let t7 = ints_set(t6, 13, 66) in
  let t8 = ints_set(t7, 14, 67) in
  let t9 = ints_set(t8, 15, 68) in
  let t10 = ints_set(t9, 16, 5) in
  let t11 = ints_set(t10, 28, 68) in
  let t12 = ints_set(t11, 32, 84) in
  ints_set(t12, 33, 49);

fn __load_t36(s: ints) -> ints =
  let z = __zero_buf(s) in
  __ld_36_0(z);

fn __ld_37_0(s: ints) -> ints =
  let t0 = ints_set(s, 0, 87) in
  let t1 = ints_set(t0, 1, 65) in
  let t2 = ints_set(t1, 2, 68) in
  let t3 = ints_set(t2, 3, 50) in
  let t4 = ints_set(t3, 4, 1) in
  let t5 = ints_set(t4, 8, 16) in
  let t6 = ints_set(t5, 12, 65) in
  let t7 = ints_set(t6, 13, 66) in
  let t8 = ints_set(t7, 14, 67) in
  let t9 = ints_set(t8, 15, 68) in
  let t10 = ints_set(t9, 16, 20) in
  let t11 = ints_set(t10, 28, 68) in
  let t12 = ints_set(t11, 32, 84) in
  ints_set(t12, 33, 49);

fn __load_t37(s: ints) -> ints =
  let z = __zero_buf(s) in
  __ld_37_0(z);

fn __ld_38_0(s: ints) -> ints =
  let t0 = ints_set(s, 0, 87) in
  let t1 = ints_set(t0, 1, 65) in
  let t2 = ints_set(t1, 2, 68) in
  let t3 = ints_set(t2, 3, 50) in
  let t4 = ints_set(t3, 4, 1) in
  let t5 = ints_set(t4, 8, 16) in
  let t6 = ints_set(t5, 12, 65) in
  let t7 = ints_set(t6, 13, 66) in
  let t8 = ints_set(t7, 14, 67) in
  let t9 = ints_set(t8, 15, 68) in
  let t10 = ints_set(t9, 16, 12) in
  let t11 = ints_set(t10, 20, 4) in
  let t12 = ints_set(t11, 24, 4) in
  ints_set(t12, 28, 68);

fn __load_t38(s: ints) -> ints =
  let z = __zero_buf(s) in
  __ld_38_0(z);

fn __ld_39_0(s: ints) -> ints =
  let t0 = ints_set(s, 0, 87) in
  let t1 = ints_set(t0, 1, 65) in
  let t2 = ints_set(t1, 2, 68) in
  let t3 = ints_set(t2, 3, 50) in
  let t4 = ints_set(t3, 4, 1) in
  let t5 = ints_set(t4, 8, 16) in
  let t6 = ints_set(t5, 12, 65) in
  let t7 = ints_set(t6, 13, 66) in
  let t8 = ints_set(t7, 14, 67) in
  let t9 = ints_set(t8, 15, 68) in
  let t10 = ints_set(t9, 16, 12) in
  let t11 = ints_set(t10, 20, 4) in
  let t12 = ints_set(t11, 24, 4) in
  let t13 = ints_set(t12, 28, 68) in
  let t14 = ints_set(t13, 32, 65) in
  ints_set(t14, 33, 10);

fn __ld_39_1(s: ints) -> ints =
  ints_set(s, 34, 66);

fn __load_t39(s: ints) -> ints =
  let z = __zero_buf(s) in
  let c0 = __ld_39_0(z) in
  __ld_39_1(c0);

fn __ld_40_0(s: ints) -> ints =
  let t0 = ints_set(s, 0, 87) in
  let t1 = ints_set(t0, 1, 65) in
  let t2 = ints_set(t1, 2, 68) in
  let t3 = ints_set(t2, 3, 50) in
  let t4 = ints_set(t3, 4, 1) in
  let t5 = ints_set(t4, 8, 16) in
  let t6 = ints_set(t5, 12, 65) in
  let t7 = ints_set(t6, 13, 66) in
  let t8 = ints_set(t7, 14, 67) in
  let t9 = ints_set(t8, 15, 68) in
  let t10 = ints_set(t9, 16, 12) in
  let t11 = ints_set(t10, 20, 4) in
  let t12 = ints_set(t11, 24, 4) in
  let t13 = ints_set(t12, 28, 68) in
  let t14 = ints_set(t13, 32, 65) in
  ints_set(t14, 33, 127);

fn __ld_40_1(s: ints) -> ints =
  ints_set(s, 34, 66);

fn __load_t40(s: ints) -> ints =
  let z = __zero_buf(s) in
  let c0 = __ld_40_0(z) in
  __ld_40_1(c0);

fn __ld_41_0(s: ints) -> ints =
  let t0 = ints_set(s, 0, 87) in
  let t1 = ints_set(t0, 1, 65) in
  let t2 = ints_set(t1, 2, 68) in
  let t3 = ints_set(t2, 3, 50) in
  let t4 = ints_set(t3, 4, 1) in
  let t5 = ints_set(t4, 8, 16) in
  let t6 = ints_set(t5, 12, 65) in
  let t7 = ints_set(t6, 13, 66) in
  let t8 = ints_set(t7, 14, 67) in
  let t9 = ints_set(t8, 15, 68) in
  let t10 = ints_set(t9, 16, 12) in
  let t11 = ints_set(t10, 20, 4) in
  let t12 = ints_set(t11, 24, 4) in
  let t13 = ints_set(t12, 28, 68) in
  let t14 = ints_set(t13, 32, 65) in
  ints_set(t14, 33, 128);

fn __ld_41_1(s: ints) -> ints =
  ints_set(s, 34, 66);

fn __load_t41(s: ints) -> ints =
  let z = __zero_buf(s) in
  let c0 = __ld_41_0(z) in
  __ld_41_1(c0);

fn __ld_42_0(s: ints) -> ints =
  let t0 = ints_set(s, 0, 87) in
  let t1 = ints_set(t0, 1, 65) in
  let t2 = ints_set(t1, 2, 68) in
  let t3 = ints_set(t2, 3, 50) in
  let t4 = ints_set(t3, 4, 1) in
  let t5 = ints_set(t4, 8, 16) in
  let t6 = ints_set(t5, 12, 65) in
  let t7 = ints_set(t6, 13, 66) in
  let t8 = ints_set(t7, 14, 67) in
  let t9 = ints_set(t8, 15, 68) in
  let t10 = ints_set(t9, 16, 12) in
  let t11 = ints_set(t10, 20, 4) in
  let t12 = ints_set(t11, 24, 4) in
  let t13 = ints_set(t12, 28, 68) in
  let t14 = ints_set(t13, 32, 65) in
  ints_set(t14, 33, 66);

fn __ld_42_1(s: ints) -> ints =
  ints_set(s, 35, 67);

fn __load_t42(s: ints) -> ints =
  let z = __zero_buf(s) in
  let c0 = __ld_42_0(z) in
  __ld_42_1(c0);

fn __ld_43_0(s: ints) -> ints =
  let t0 = ints_set(s, 0, 87) in
  let t1 = ints_set(t0, 1, 65) in
  let t2 = ints_set(t1, 2, 68) in
  let t3 = ints_set(t2, 3, 51) in
  let t4 = ints_set(t3, 4, 2) in
  let t5 = ints_set(t4, 8, 16) in
  let t6 = ints_set(t5, 12, 65) in
  let t7 = ints_set(t6, 13, 66) in
  let t8 = ints_set(t7, 14, 67) in
  let t9 = ints_set(t8, 15, 68) in
  let t10 = ints_set(t9, 16, 12) in
  let t11 = ints_set(t10, 20, 4) in
  let t12 = ints_set(t11, 24, 4) in
  let t13 = ints_set(t12, 28, 67) in
  let t14 = ints_set(t13, 32, 79) in
  ints_set(t14, 33, 75);

fn __ld_43_1(s: ints) -> ints =
  let t0 = ints_set(s, 34, 49) in
  let t1 = ints_set(t0, 48, 12) in
  let t2 = ints_set(t1, 52, 4) in
  let t3 = ints_set(t2, 56, 4) in
  let t4 = ints_set(t3, 60, 67) in
  let t5 = ints_set(t4, 64, 98) in
  let t6 = ints_set(t5, 65, 97) in
  let t7 = ints_set(t6, 66, 100) in
  ints_set(t7, 67, 1);

fn __load_t43(s: ints) -> ints =
  let z = __zero_buf(s) in
  let c0 = __ld_43_0(z) in
  __ld_43_1(c0);

fn __save_res(s: ints, tidx: int, exp_ok: int, cat: int) -> ints =
  let err = ints_get(s, 1101, 0) in
  let got_ok = (err == 0) ? 1 : 0 in
  let pass = (got_ok == exp_ok) ? 1 : 0 in
  let pc0 = ints_get(s, 1108, 0) in
  let h0 = ints_get(s, 1105, 0) in
  let d0 = ints_get(s, 1106, 0) in
  let sc0 = ints_get(s, 1107, 0) in
  let h1 = ((cat == 1) && (pass == 0)) ? 0 : h0 in
  let d1 = ((cat == 2) && (pass == 0)) ? 0 : d0 in
  let sc1 = ((cat == 3) && (pass == 0)) ? 0 : sc0 in
  let s1 = ints_set(s, 7944 + tidx, pass) in
  let s2 = ints_set(s1, 1108, pc0 + pass) in
  let s3 = ints_set(s2, 1105, h1) in
  let s4 = ints_set(s3, 1106, d1) in
  ints_set(s4, 1107, sc1);

fn __run_t0(s: ints) -> ints =
  let l = __load_t0(s) in
  let r = __run_wad2_gate(l, 48) in
  __save_res(r, 0, 1, 1);

fn __run_t1(s: ints) -> ints =
  let l = __load_t1(s) in
  let r = __run_wad2_gate(l, 52) in
  __save_res(r, 1, 1, 1);

fn __run_t2(s: ints) -> ints =
  let l = __load_t2(s) in
  let r = __run_wad2_gate(l, 48) in
  __save_res(r, 2, 1, 2);

fn __run_t3(s: ints) -> ints =
  let l = __load_t3(s) in
  let r = __run_wad2_gate(l, 44) in
  __save_res(r, 3, 1, 2);

fn __run_t4(s: ints) -> ints =
  let l = __load_t4(s) in
  let r = __run_wad2_gate(l, 44) in
  __save_res(r, 4, 1, 2);

fn __run_t5(s: ints) -> ints =
  let l = __load_t5(s) in
  let r = __run_wad2_gate(l, 46) in
  __save_res(r, 5, 1, 3);

fn __run_t6(s: ints) -> ints =
  let l = __load_t6(s) in
  let r = __run_wad2_gate(l, 46) in
  __save_res(r, 6, 1, 3);

fn __run_t7(s: ints) -> ints =
  let l = __load_t7(s) in
  let r = __run_wad2_gate(l, 84) in
  __save_res(r, 7, 1, 2);

fn __run_t8(s: ints) -> ints =
  let l = __load_t8(s) in
  let r = __run_wad2_gate(l, 50) in
  __save_res(r, 8, 1, 1);

fn __run_t9(s: ints) -> ints =
  let l = __load_t9(s) in
  let r = __run_wad2_gate(l, 144) in
  __save_res(r, 9, 1, 2);

fn __run_t10(s: ints) -> ints =
  let l = __load_t10(s) in
  let r = __run_wad2_gate(l, 82) in
  __save_res(r, 10, 1, 2);

fn __run_t11(s: ints) -> ints =
  let l = __load_fill32(s) in
  let r = __run_wad2_gate(l, 1036) in
  __save_res(r, 11, 1, 2);

fn __run_t12(s: ints) -> ints =
  let l = __load_t12(s) in
  let r = __run_wad2_gate(l, 0) in
  __save_res(r, 12, 0, 1);

fn __run_t13(s: ints) -> ints =
  let l = __load_t13(s) in
  let r = __run_wad2_gate(l, 4) in
  __save_res(r, 13, 0, 1);

fn __run_t14(s: ints) -> ints =
  let l = __load_t14(s) in
  let r = __run_wad2_gate(l, 11) in
  __save_res(r, 14, 0, 1);

fn __run_t15(s: ints) -> ints =
  let l = __load_t15(s) in
  let r = __run_wad2_gate(l, 44) in
  __save_res(r, 15, 0, 1);

fn __run_t16(s: ints) -> ints =
  let l = __load_t16(s) in
  let r = __run_wad2_gate(l, 44) in
  __save_res(r, 16, 0, 1);

fn __run_t17(s: ints) -> ints =
  let l = __load_t17(s) in
  let r = __run_wad2_gate(l, 44) in
  __save_res(r, 17, 0, 1);

fn __run_t18(s: ints) -> ints =
  let l = __load_t18(s) in
  let r = __run_wad2_gate(l, 12) in
  __save_res(r, 18, 0, 1);

fn __run_t19(s: ints) -> ints =
  let l = __load_t19(s) in
  let r = __run_wad2_gate(l, 44) in
  __save_res(r, 19, 0, 1);

fn __run_t20(s: ints) -> ints =
  let l = __load_t20(s) in
  let r = __run_wad2_gate(l, 44) in
  __save_res(r, 20, 0, 1);

fn __run_t21(s: ints) -> ints =
  let l = __load_t21(s) in
  let r = __run_wad2_gate(l, 44) in
  __save_res(r, 21, 0, 1);

fn __run_t22(s: ints) -> ints =
  let l = __load_t22(s) in
  let r = __run_wad2_gate(l, 44) in
  __save_res(r, 22, 0, 1);

fn __run_t23(s: ints) -> ints =
  let l = __load_t23(s) in
  let r = __run_wad2_gate(l, 44) in
  __save_res(r, 23, 0, 1);

fn __run_t24(s: ints) -> ints =
  let l = __load_t24(s) in
  let r = __run_wad2_gate(l, 43) in
  __save_res(r, 24, 0, 1);

fn __run_t25(s: ints) -> ints =
  let l = __load_t25(s) in
  let r = __run_wad2_gate(l, 44) in
  __save_res(r, 25, 0, 1);

fn __run_t26(s: ints) -> ints =
  let l = __load_t26(s) in
  let r = __run_wad2_gate(l, 48) in
  __save_res(r, 26, 0, 2);

fn __run_t27(s: ints) -> ints =
  let l = __load_t27(s) in
  let r = __run_wad2_gate(l, 48) in
  __save_res(r, 27, 0, 2);

fn __run_t28(s: ints) -> ints =
  let l = __load_t28(s) in
  let r = __run_wad2_gate(l, 48) in
  __save_res(r, 28, 0, 2);

fn __run_t29(s: ints) -> ints =
  let l = __load_t29(s) in
  let r = __run_wad2_gate(l, 48) in
  __save_res(r, 29, 0, 2);

fn __run_t30(s: ints) -> ints =
  let l = __load_t30(s) in
  let r = __run_wad2_gate(l, 48) in
  __save_res(r, 30, 0, 2);

fn __run_t31(s: ints) -> ints =
  let l = __load_t31(s) in
  let r = __run_wad2_gate(l, 48) in
  __save_res(r, 31, 0, 2);

fn __run_t32(s: ints) -> ints =
  let l = __load_t32(s) in
  let r = __run_wad2_gate(l, 48) in
  __save_res(r, 32, 0, 2);

fn __run_t33(s: ints) -> ints =
  let l = __load_t33(s) in
  let r = __run_wad2_gate(l, 48) in
  __save_res(r, 33, 0, 2);

fn __run_t34(s: ints) -> ints =
  let l = __load_t34(s) in
  let r = __run_wad2_gate(l, 48) in
  __save_res(r, 34, 0, 2);

fn __run_t35(s: ints) -> ints =
  let l = __load_t35(s) in
  let r = __run_wad2_gate(l, 48) in
  __save_res(r, 35, 0, 2);

fn __run_t36(s: ints) -> ints =
  let l = __load_t36(s) in
  let r = __run_wad2_gate(l, 48) in
  __save_res(r, 36, 0, 3);

fn __run_t37(s: ints) -> ints =
  let l = __load_t37(s) in
  let r = __run_wad2_gate(l, 48) in
  __save_res(r, 37, 0, 3);

fn __run_t38(s: ints) -> ints =
  let l = __load_t38(s) in
  let r = __run_wad2_gate(l, 48) in
  __save_res(r, 38, 0, 3);

fn __run_t39(s: ints) -> ints =
  let l = __load_t39(s) in
  let r = __run_wad2_gate(l, 48) in
  __save_res(r, 39, 0, 3);

fn __run_t40(s: ints) -> ints =
  let l = __load_t40(s) in
  let r = __run_wad2_gate(l, 48) in
  __save_res(r, 40, 0, 3);

fn __run_t41(s: ints) -> ints =
  let l = __load_t41(s) in
  let r = __run_wad2_gate(l, 48) in
  __save_res(r, 41, 0, 3);

fn __run_t42(s: ints) -> ints =
  let l = __load_t42(s) in
  let r = __run_wad2_gate(l, 48) in
  __save_res(r, 42, 0, 3);

fn __run_t43(s: ints) -> ints =
  let l = __load_t43(s) in
  let r = __run_wad2_gate(l, 80) in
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
  let pc = ints_get(s, 1108, 0) in
  let h = ints_get(s, 1105, 0) in
  let d = ints_get(s, 1106, 0) in
  let sc = ints_get(s, 1107, 0) in
  let ok = ((pc == 44) && (h == 1) && (d == 1) && (sc == 1)) ? 1 : 0 in
  let s1 = ints_set(s, 7936, 1463895090) in
  let s2 = ints_set(s1, 7937, ok) in
  let s3 = ints_set(s2, 7938, pc) in
  let s4 = ints_set(s3, 7939, 44) in
  let s5 = ints_set(s4, 7940, h) in
  let s6 = ints_set(s5, 7941, d) in
  let s7 = ints_set(s6, 7942, sc) in
  ints_set(s7, 7943, 1);

fn main(s: ints) -> ints =
  let i0 = ints_set(s, 1105, 1) in
  let i1 = ints_set(i0, 1106, 1) in
  let i2 = ints_set(i1, 1107, 1) in
  let i3 = ints_set(i2, 1108, 0) in
  let c0 = __chain_0(i3) in
  let c1 = __chain_1(c0) in
  let c2 = __chain_2(c1) in
  let c3 = __chain_3(c2) in
  __finalize(c3);
