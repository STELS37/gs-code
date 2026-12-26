// Standalone Pure-GS zero-libc Dolby Digital AC-3 (ATSC A/52) syncframe guard gate
// Strict linear s:ints discipline; no recursion; no nested iterate; no 'record' keyword.
// Summary magic: 1094923060 (0x41433334, "AC34")

fn __ac3_w48(k: int) -> int =
  (k == 0) ? 64 : ((k == 1) ? 80 : ((k == 2) ? 96 : ((k == 3) ? 112 : ((k == 4) ? 128 : ((k == 5) ? 160 : ((k == 6) ? 192 : ((k == 7) ? 224 : ((k == 8) ? 256 : ((k == 9) ? 320 : ((k == 10) ? 384 : ((k == 11) ? 448 : ((k == 12) ? 512 : ((k == 13) ? 640 : ((k == 14) ? 768 : ((k == 15) ? 896 : ((k == 16) ? 1024 : ((k == 17) ? 1152 : ((k == 18) ? 1280 : (0)))))))))))))))))));

fn __ac3_w44(k: int) -> int =
  (k == 0) ? 69 : ((k == 1) ? 87 : ((k == 2) ? 104 : ((k == 3) ? 121 : ((k == 4) ? 139 : ((k == 5) ? 174 : ((k == 6) ? 208 : ((k == 7) ? 243 : ((k == 8) ? 278 : ((k == 9) ? 348 : ((k == 10) ? 417 : ((k == 11) ? 487 : ((k == 12) ? 557 : ((k == 13) ? 696 : ((k == 14) ? 835 : ((k == 15) ? 975 : ((k == 16) ? 1114 : ((k == 17) ? 1253 : ((k == 18) ? 1393 : (0)))))))))))))))))));

fn __ac3_w32(k: int) -> int =
  (k == 0) ? 96 : ((k == 1) ? 120 : ((k == 2) ? 144 : ((k == 3) ? 168 : ((k == 4) ? 192 : ((k == 5) ? 240 : ((k == 6) ? 288 : ((k == 7) ? 336 : ((k == 8) ? 384 : ((k == 9) ? 480 : ((k == 10) ? 576 : ((k == 11) ? 672 : ((k == 12) ? 768 : ((k == 13) ? 960 : ((k == 14) ? 1152 : ((k == 15) ? 1344 : ((k == 16) ? 1536 : ((k == 17) ? 1728 : ((k == 18) ? 1920 : (0)))))))))))))))))));

fn __ac3_frame_bytes(fscod: int, frmsizecod: int) -> int =
  let k = frmsizecod / 2 in
  let odd = frmsizecod % 2 in
  let w48 = __ac3_w48(k) * 2 in
  let w44 = (__ac3_w44(k) + odd) * 2 in
  let w32 = __ac3_w32(k) * 2 in
  (fscod == 0) ? w48 : ((fscod == 1) ? w44 : ((fscod == 2) ? w32 : 0));

fn __commit_step(s: ints, err_new: int, pos_new: int, fcnt_new: int) -> ints =
  let s1 = ints_set(s, 4101, err_new) in
  let s2 = ints_set(s1, 4102, pos_new) in
  ints_set(s2, 4103, fcnt_new);

fn __step_frame(s: ints, idx: int) -> ints =
  let blen = ints_get(s, 4100, 0) in
  let err = ints_get(s, 4101, 0) in
  let pos = ints_get(s, 4102, 0) in
  let fcnt = ints_get(s, 4103, 0) in
  let active = ((err == 0) && (pos < blen)) ? 1 : 0 in
  let rem = (active == 1) ? (blen - pos) : 0 in
  let off = (active == 1) ? pos : 0 in
  let b0 = ints_get(s, off, 0) in
  let b1 = ints_get(s, off + 1, 0) in
  let b4 = ints_get(s, off + 4, 0) in
  let b5 = ints_get(s, off + 5, 0) in
  let fscod = (b4 / 64) % 4 in
  let frmsz = b4 % 64 in
  let bsid = (b5 / 8) % 32 in
  let rem_ok = (rem >= 7) in
  let sync_ok = (b0 == 11) && (b1 == 119) in
  let fs_ok = (fscod <= 2) in
  let fsc_ok = (frmsz <= 37) in
  let bsid_ok = (bsid <= 8) in
  let fbytes = (fs_ok && fsc_ok) ? __ac3_frame_bytes(fscod, frmsz) : 0 in
  let fit_ok = (fbytes > 0) && (fbytes <= rem) in
  let frame_ok = rem_ok && sync_ok && fs_ok && fsc_ok && bsid_ok && fit_ok in
  let err_new = (active == 1) ? (frame_ok ? 0 : 1) : err in
  let pos_new = ((active == 1) && frame_ok) ? (pos + fbytes) : pos in
  let fcnt_new = ((active == 1) && frame_ok) ? (fcnt + 1) : fcnt in
  __commit_step(s, err_new, pos_new, fcnt_new);

fn __run_ac3_inner(s: ints) -> ints =
  iterate(__step_frame, 16, s);

fn __run_ac3_gate(s: ints, blen: int) -> ints =
  let s1 = ints_set(s, 4100, blen) in
  let s2 = ints_set(s1, 4101, 0) in
  let s3 = ints_set(s2, 4102, 0) in
  let s4 = ints_set(s3, 4103, 0) in
  let s5 = __run_ac3_inner(s4) in
  let err = ints_get(s5, 4101, 0) in
  let pos = ints_get(s5, 4102, 0) in
  let fcnt = ints_get(s5, 4103, 0) in
  let final_ok = (err == 0) && (fcnt >= 1) && (pos == blen) in
  ints_set(s5, 4101, final_ok ? 0 : 1);

fn __zero_step(s: ints, i: int) -> ints = ints_set(s, i, 0);

fn __zero_buf(s: ints) -> ints =
  iterate(__zero_step, 4096, s);

fn __mk_chain_step(s: ints, i: int) -> ints =
  let off = i * 128 in
  let s1 = ints_set(s, off, 11) in
  let s2 = ints_set(s1, off + 1, 119) in
  ints_set(s2, off + 5, 64);

fn __load_chain16(s: ints) -> ints =
  let z = __zero_buf(s) in
  iterate(__mk_chain_step, 16, z);

fn __load_chain17(s: ints) -> ints =
  let z = __zero_buf(s) in
  iterate(__mk_chain_step, 17, z);

fn __ld_0_0(s: ints) -> ints =
  let t0 = ints_set(s, 0, 11) in
  let t1 = ints_set(t0, 1, 119) in
  let t2 = ints_set(t1, 5, 64) in
  ints_set(t2, 6, 64);

fn __load_t0(s: ints) -> ints =
  let z = __zero_buf(s) in
  __ld_0_0(z);

fn __ld_1_0(s: ints) -> ints =
  let t0 = ints_set(s, 0, 11) in
  let t1 = ints_set(t0, 1, 119) in
  let t2 = ints_set(t1, 4, 1) in
  let t3 = ints_set(t2, 5, 64) in
  ints_set(t3, 6, 64);

fn __load_t1(s: ints) -> ints =
  let z = __zero_buf(s) in
  __ld_1_0(z);

fn __ld_2_0(s: ints) -> ints =
  let t0 = ints_set(s, 0, 11) in
  let t1 = ints_set(t0, 1, 119) in
  let t2 = ints_set(t1, 4, 37) in
  let t3 = ints_set(t2, 5, 64) in
  ints_set(t3, 6, 224);

fn __load_t2(s: ints) -> ints =
  let z = __zero_buf(s) in
  __ld_2_0(z);

fn __ld_3_0(s: ints) -> ints =
  let t0 = ints_set(s, 0, 11) in
  let t1 = ints_set(t0, 1, 119) in
  let t2 = ints_set(t1, 4, 64) in
  let t3 = ints_set(t2, 5, 49) in
  ints_set(t3, 6, 64);

fn __load_t3(s: ints) -> ints =
  let z = __zero_buf(s) in
  __ld_3_0(z);

fn __ld_4_0(s: ints) -> ints =
  let t0 = ints_set(s, 0, 11) in
  let t1 = ints_set(t0, 1, 119) in
  let t2 = ints_set(t1, 4, 65) in
  let t3 = ints_set(t2, 5, 64) in
  ints_set(t3, 6, 64);

fn __load_t4(s: ints) -> ints =
  let z = __zero_buf(s) in
  __ld_4_0(z);

fn __ld_5_0(s: ints) -> ints =
  let t0 = ints_set(s, 0, 11) in
  let t1 = ints_set(t0, 1, 119) in
  let t2 = ints_set(t1, 4, 101) in
  let t3 = ints_set(t2, 5, 64) in
  ints_set(t3, 6, 224);

fn __load_t5(s: ints) -> ints =
  let z = __zero_buf(s) in
  __ld_5_0(z);

fn __ld_6_0(s: ints) -> ints =
  let t0 = ints_set(s, 0, 11) in
  let t1 = ints_set(t0, 1, 119) in
  let t2 = ints_set(t1, 4, 128) in
  let t3 = ints_set(t2, 5, 66) in
  ints_set(t3, 6, 32);

fn __load_t6(s: ints) -> ints =
  let z = __zero_buf(s) in
  __ld_6_0(z);

fn __ld_7_0(s: ints) -> ints =
  let t0 = ints_set(s, 0, 11) in
  let t1 = ints_set(t0, 1, 119) in
  let t2 = ints_set(t1, 4, 165) in
  let t3 = ints_set(t2, 5, 64) in
  ints_set(t3, 6, 224);

fn __load_t7(s: ints) -> ints =
  let z = __zero_buf(s) in
  __ld_7_0(z);

fn __ld_8_0(s: ints) -> ints =
  let t0 = ints_set(s, 0, 11) in
  let t1 = ints_set(t0, 1, 119) in
  let t2 = ints_set(t1, 4, 2) in
  ints_set(t2, 6, 64);

fn __load_t8(s: ints) -> ints =
  let z = __zero_buf(s) in
  __ld_8_0(z);

fn __ld_9_0(s: ints) -> ints =
  let t0 = ints_set(s, 0, 11) in
  let t1 = ints_set(t0, 1, 119) in
  let t2 = ints_set(t1, 4, 4) in
  let t3 = ints_set(t2, 5, 51) in
  ints_set(t3, 6, 160);

fn __load_t9(s: ints) -> ints =
  let z = __zero_buf(s) in
  __ld_9_0(z);

fn __ld_10_0(s: ints) -> ints =
  let t0 = ints_set(s, 0, 11) in
  let t1 = ints_set(t0, 1, 119) in
  let t2 = ints_set(t1, 2, 171) in
  let t3 = ints_set(t2, 3, 205) in
  let t4 = ints_set(t3, 5, 64) in
  ints_set(t4, 6, 64);

fn __load_t10(s: ints) -> ints =
  let z = __zero_buf(s) in
  __ld_10_0(z);

fn __ld_11_0(s: ints) -> ints =
  let t0 = ints_set(s, 0, 11) in
  let t1 = ints_set(t0, 1, 119) in
  let t2 = ints_set(t1, 5, 64) in
  let t3 = ints_set(t2, 6, 64) in
  let t4 = ints_set(t3, 128, 11) in
  let t5 = ints_set(t4, 129, 119) in
  let t6 = ints_set(t5, 132, 65) in
  let t7 = ints_set(t6, 133, 64) in
  ints_set(t7, 134, 64);

fn __load_t11(s: ints) -> ints =
  let z = __zero_buf(s) in
  __ld_11_0(z);

fn __ld_12_0(s: ints) -> ints =
  let t0 = ints_set(s, 0, 11) in
  let t1 = ints_set(t0, 1, 119) in
  let t2 = ints_set(t1, 5, 64) in
  let t3 = ints_set(t2, 6, 64) in
  let t4 = ints_set(t3, 128, 11) in
  let t5 = ints_set(t4, 129, 119) in
  let t6 = ints_set(t5, 132, 128) in
  let t7 = ints_set(t6, 133, 64) in
  let t8 = ints_set(t7, 134, 64) in
  let t9 = ints_set(t8, 320, 11) in
  let t10 = ints_set(t9, 321, 119) in
  let t11 = ints_set(t10, 324, 64) in
  let t12 = ints_set(t11, 325, 64) in
  let t13 = ints_set(t12, 326, 64) in
  let t14 = ints_set(t13, 458, 11) in
  ints_set(t14, 459, 119);

fn __ld_12_1(s: ints) -> ints =
  let t0 = ints_set(s, 462, 2) in
  let t1 = ints_set(t0, 463, 64) in
  ints_set(t1, 464, 64);

fn __load_t12(s: ints) -> ints =
  let z = __zero_buf(s) in
  let c0 = __ld_12_0(z) in
  __ld_12_1(c0);

fn __load_t14(s: ints) -> ints =
  __zero_buf(s);

fn __ld_15_0(s: ints) -> ints =
  ints_set(s, 0, 11);

fn __load_t15(s: ints) -> ints =
  let z = __zero_buf(s) in
  __ld_15_0(z);

fn __ld_16_0(s: ints) -> ints =
  let t0 = ints_set(s, 0, 11) in
  let t1 = ints_set(t0, 1, 119) in
  ints_set(t1, 5, 64);

fn __load_t16(s: ints) -> ints =
  let z = __zero_buf(s) in
  __ld_16_0(z);

fn __ld_17_0(s: ints) -> ints =
  let t0 = ints_set(s, 5, 64) in
  ints_set(t0, 6, 64);

fn __load_t17(s: ints) -> ints =
  let z = __zero_buf(s) in
  __ld_17_0(z);

fn __ld_18_0(s: ints) -> ints =
  let t0 = ints_set(s, 0, 11) in
  let t1 = ints_set(t0, 1, 118) in
  let t2 = ints_set(t1, 5, 64) in
  ints_set(t2, 6, 64);

fn __load_t18(s: ints) -> ints =
  let z = __zero_buf(s) in
  __ld_18_0(z);

fn __ld_19_0(s: ints) -> ints =
  let t0 = ints_set(s, 0, 119) in
  let t1 = ints_set(t0, 1, 11) in
  let t2 = ints_set(t1, 5, 64) in
  ints_set(t2, 6, 64);

fn __load_t19(s: ints) -> ints =
  let z = __zero_buf(s) in
  __ld_19_0(z);

fn __ld_20_0(s: ints) -> ints =
  let t0 = ints_set(s, 0, 255) in
  let t1 = ints_set(t0, 1, 255) in
  let t2 = ints_set(t1, 5, 64) in
  ints_set(t2, 6, 64);

fn __load_t20(s: ints) -> ints =
  let z = __zero_buf(s) in
  __ld_20_0(z);

fn __ld_21_0(s: ints) -> ints =
  let t0 = ints_set(s, 0, 11) in
  let t1 = ints_set(t0, 1, 119) in
  let t2 = ints_set(t1, 4, 192) in
  let t3 = ints_set(t2, 5, 64) in
  ints_set(t3, 6, 64);

fn __load_t21(s: ints) -> ints =
  let z = __zero_buf(s) in
  __ld_21_0(z);

fn __ld_22_0(s: ints) -> ints =
  let t0 = ints_set(s, 0, 11) in
  let t1 = ints_set(t0, 1, 119) in
  let t2 = ints_set(t1, 4, 193) in
  let t3 = ints_set(t2, 5, 64) in
  ints_set(t3, 6, 64);

fn __load_t22(s: ints) -> ints =
  let z = __zero_buf(s) in
  __ld_22_0(z);

fn __ld_23_0(s: ints) -> ints =
  let t0 = ints_set(s, 0, 11) in
  let t1 = ints_set(t0, 1, 119) in
  let t2 = ints_set(t1, 4, 38) in
  let t3 = ints_set(t2, 5, 64) in
  ints_set(t3, 6, 64);

fn __load_t23(s: ints) -> ints =
  let z = __zero_buf(s) in
  __ld_23_0(z);

fn __ld_24_0(s: ints) -> ints =
  let t0 = ints_set(s, 0, 11) in
  let t1 = ints_set(t0, 1, 119) in
  let t2 = ints_set(t1, 4, 103) in
  let t3 = ints_set(t2, 5, 64) in
  ints_set(t3, 6, 64);

fn __load_t24(s: ints) -> ints =
  let z = __zero_buf(s) in
  __ld_24_0(z);

fn __ld_25_0(s: ints) -> ints =
  let t0 = ints_set(s, 0, 11) in
  let t1 = ints_set(t0, 1, 119) in
  let t2 = ints_set(t1, 4, 191) in
  let t3 = ints_set(t2, 5, 64) in
  ints_set(t3, 6, 64);

fn __load_t25(s: ints) -> ints =
  let z = __zero_buf(s) in
  __ld_25_0(z);

fn __ld_26_0(s: ints) -> ints =
  let t0 = ints_set(s, 0, 11) in
  let t1 = ints_set(t0, 1, 119) in
  let t2 = ints_set(t1, 5, 64) in
  ints_set(t2, 6, 64);

fn __load_t26(s: ints) -> ints =
  let z = __zero_buf(s) in
  __ld_26_0(z);

fn __ld_27_0(s: ints) -> ints =
  let t0 = ints_set(s, 0, 11) in
  let t1 = ints_set(t0, 1, 119) in
  let t2 = ints_set(t1, 5, 64) in
  ints_set(t2, 6, 64);

fn __load_t27(s: ints) -> ints =
  let z = __zero_buf(s) in
  __ld_27_0(z);

fn __ld_28_0(s: ints) -> ints =
  let t0 = ints_set(s, 0, 11) in
  let t1 = ints_set(t0, 1, 119) in
  let t2 = ints_set(t1, 4, 65) in
  let t3 = ints_set(t2, 5, 64) in
  ints_set(t3, 6, 64);

fn __load_t28(s: ints) -> ints =
  let z = __zero_buf(s) in
  __ld_28_0(z);

fn __ld_29_0(s: ints) -> ints =
  let t0 = ints_set(s, 0, 11) in
  let t1 = ints_set(t0, 1, 119) in
  let t2 = ints_set(t1, 4, 64) in
  let t3 = ints_set(t2, 5, 64) in
  ints_set(t3, 6, 64);

fn __load_t29(s: ints) -> ints =
  let z = __zero_buf(s) in
  __ld_29_0(z);

fn __ld_30_0(s: ints) -> ints =
  let t0 = ints_set(s, 0, 11) in
  let t1 = ints_set(t0, 1, 119) in
  let t2 = ints_set(t1, 4, 128) in
  let t3 = ints_set(t2, 5, 64) in
  ints_set(t3, 6, 64);

fn __load_t30(s: ints) -> ints =
  let z = __zero_buf(s) in
  __ld_30_0(z);

fn __ld_31_0(s: ints) -> ints =
  let t0 = ints_set(s, 0, 11) in
  let t1 = ints_set(t0, 1, 119) in
  let t2 = ints_set(t1, 4, 128) in
  let t3 = ints_set(t2, 5, 64) in
  ints_set(t3, 6, 64);

fn __load_t31(s: ints) -> ints =
  let z = __zero_buf(s) in
  __ld_31_0(z);

fn __ld_32_0(s: ints) -> ints =
  let t0 = ints_set(s, 0, 11) in
  let t1 = ints_set(t0, 1, 119) in
  let t2 = ints_set(t1, 5, 64) in
  ints_set(t2, 6, 64);

fn __load_t32(s: ints) -> ints =
  let z = __zero_buf(s) in
  __ld_32_0(z);

fn __ld_33_0(s: ints) -> ints =
  let t0 = ints_set(s, 0, 11) in
  let t1 = ints_set(t0, 1, 119) in
  let t2 = ints_set(t1, 5, 64) in
  ints_set(t2, 6, 64);

fn __load_t33(s: ints) -> ints =
  let z = __zero_buf(s) in
  __ld_33_0(z);

fn __ld_34_0(s: ints) -> ints =
  let t0 = ints_set(s, 0, 11) in
  let t1 = ints_set(t0, 1, 119) in
  let t2 = ints_set(t1, 5, 72) in
  ints_set(t2, 6, 64);

fn __load_t34(s: ints) -> ints =
  let z = __zero_buf(s) in
  __ld_34_0(z);

fn __ld_35_0(s: ints) -> ints =
  let t0 = ints_set(s, 0, 11) in
  let t1 = ints_set(t0, 1, 119) in
  let t2 = ints_set(t1, 5, 80) in
  ints_set(t2, 6, 64);

fn __load_t35(s: ints) -> ints =
  let z = __zero_buf(s) in
  __ld_35_0(z);

fn __ld_36_0(s: ints) -> ints =
  let t0 = ints_set(s, 0, 11) in
  let t1 = ints_set(t0, 1, 119) in
  let t2 = ints_set(t1, 5, 128) in
  ints_set(t2, 6, 64);

fn __load_t36(s: ints) -> ints =
  let z = __zero_buf(s) in
  __ld_36_0(z);

fn __ld_37_0(s: ints) -> ints =
  let t0 = ints_set(s, 0, 11) in
  let t1 = ints_set(t0, 1, 119) in
  let t2 = ints_set(t1, 5, 248) in
  ints_set(t2, 6, 64);

fn __load_t37(s: ints) -> ints =
  let z = __zero_buf(s) in
  __ld_37_0(z);

fn __ld_38_0(s: ints) -> ints =
  let t0 = ints_set(s, 0, 11) in
  let t1 = ints_set(t0, 1, 119) in
  let t2 = ints_set(t1, 5, 64) in
  let t3 = ints_set(t2, 6, 64) in
  let t4 = ints_set(t3, 128, 11) in
  let t5 = ints_set(t4, 129, 120) in
  let t6 = ints_set(t5, 133, 64) in
  ints_set(t6, 134, 64);

fn __load_t38(s: ints) -> ints =
  let z = __zero_buf(s) in
  __ld_38_0(z);

fn __ld_39_0(s: ints) -> ints =
  let t0 = ints_set(s, 0, 11) in
  let t1 = ints_set(t0, 1, 119) in
  let t2 = ints_set(t1, 5, 64) in
  let t3 = ints_set(t2, 6, 64) in
  let t4 = ints_set(t3, 128, 11) in
  let t5 = ints_set(t4, 129, 119) in
  let t6 = ints_set(t5, 132, 192) in
  let t7 = ints_set(t6, 133, 64) in
  ints_set(t7, 134, 64);

fn __load_t39(s: ints) -> ints =
  let z = __zero_buf(s) in
  __ld_39_0(z);

fn __ld_40_0(s: ints) -> ints =
  let t0 = ints_set(s, 0, 11) in
  let t1 = ints_set(t0, 1, 119) in
  let t2 = ints_set(t1, 5, 64) in
  let t3 = ints_set(t2, 6, 64) in
  let t4 = ints_set(t3, 128, 11) in
  let t5 = ints_set(t4, 129, 119) in
  let t6 = ints_set(t5, 132, 40) in
  let t7 = ints_set(t6, 133, 64) in
  ints_set(t7, 134, 64);

fn __load_t40(s: ints) -> ints =
  let z = __zero_buf(s) in
  __ld_40_0(z);

fn __ld_41_0(s: ints) -> ints =
  let t0 = ints_set(s, 0, 11) in
  let t1 = ints_set(t0, 1, 119) in
  let t2 = ints_set(t1, 5, 64) in
  let t3 = ints_set(t2, 6, 64) in
  let t4 = ints_set(t3, 128, 11) in
  let t5 = ints_set(t4, 129, 119) in
  let t6 = ints_set(t5, 133, 128) in
  ints_set(t6, 134, 64);

fn __load_t41(s: ints) -> ints =
  let z = __zero_buf(s) in
  __ld_41_0(z);

fn __ld_42_0(s: ints) -> ints =
  let t0 = ints_set(s, 0, 11) in
  let t1 = ints_set(t0, 1, 119) in
  let t2 = ints_set(t1, 5, 64) in
  let t3 = ints_set(t2, 6, 64) in
  let t4 = ints_set(t3, 128, 11) in
  let t5 = ints_set(t4, 129, 119) in
  let t6 = ints_set(t5, 133, 64) in
  ints_set(t6, 134, 64);

fn __load_t42(s: ints) -> ints =
  let z = __zero_buf(s) in
  __ld_42_0(z);

fn __save_res(s: ints, tidx: int, exp_ok: int, cat: int) -> ints =
  let err = ints_get(s, 4101, 0) in
  let got_ok = (err == 0) ? 1 : 0 in
  let pass = (got_ok == exp_ok) ? 1 : 0 in
  let pc0 = ints_get(s, 4108, 0) in
  let h0 = ints_get(s, 4105, 0) in
  let d0 = ints_get(s, 4106, 0) in
  let sc0 = ints_get(s, 4107, 0) in
  let h1 = ((cat == 1) && (pass == 0)) ? 0 : h0 in
  let d1 = ((cat == 2) && (pass == 0)) ? 0 : d0 in
  let sc1 = ((cat == 3) && (pass == 0)) ? 0 : sc0 in
  let s1 = ints_set(s, 7944 + tidx, pass) in
  let s2 = ints_set(s1, 4108, pc0 + pass) in
  let s3 = ints_set(s2, 4105, h1) in
  let s4 = ints_set(s3, 4106, d1) in
  ints_set(s4, 4107, sc1);

fn __run_t0(s: ints) -> ints =
  let l = __load_t0(s) in
  let r = __run_ac3_gate(l, 128) in
  __save_res(r, 0, 1, 1);

fn __run_t1(s: ints) -> ints =
  let l = __load_t1(s) in
  let r = __run_ac3_gate(l, 128) in
  __save_res(r, 1, 1, 1);

fn __run_t2(s: ints) -> ints =
  let l = __load_t2(s) in
  let r = __run_ac3_gate(l, 2560) in
  __save_res(r, 2, 1, 2);

fn __run_t3(s: ints) -> ints =
  let l = __load_t3(s) in
  let r = __run_ac3_gate(l, 138) in
  __save_res(r, 3, 1, 2);

fn __run_t4(s: ints) -> ints =
  let l = __load_t4(s) in
  let r = __run_ac3_gate(l, 140) in
  __save_res(r, 4, 1, 2);

fn __run_t5(s: ints) -> ints =
  let l = __load_t5(s) in
  let r = __run_ac3_gate(l, 2788) in
  __save_res(r, 5, 1, 2);

fn __run_t6(s: ints) -> ints =
  let l = __load_t6(s) in
  let r = __run_ac3_gate(l, 192) in
  __save_res(r, 6, 1, 2);

fn __run_t7(s: ints) -> ints =
  let l = __load_t7(s) in
  let r = __run_ac3_gate(l, 3840) in
  __save_res(r, 7, 1, 2);

fn __run_t8(s: ints) -> ints =
  let l = __load_t8(s) in
  let r = __run_ac3_gate(l, 160) in
  __save_res(r, 8, 1, 3);

fn __run_t9(s: ints) -> ints =
  let l = __load_t9(s) in
  let r = __run_ac3_gate(l, 192) in
  __save_res(r, 9, 1, 3);

fn __run_t10(s: ints) -> ints =
  let l = __load_t10(s) in
  let r = __run_ac3_gate(l, 128) in
  __save_res(r, 10, 1, 1);

fn __run_t11(s: ints) -> ints =
  let l = __load_t11(s) in
  let r = __run_ac3_gate(l, 268) in
  __save_res(r, 11, 1, 2);

fn __run_t12(s: ints) -> ints =
  let l = __load_t12(s) in
  let r = __run_ac3_gate(l, 618) in
  __save_res(r, 12, 1, 2);

fn __run_t13(s: ints) -> ints =
  let l = __load_chain16(s) in
  let r = __run_ac3_gate(l, 2048) in
  __save_res(r, 13, 1, 3);

fn __run_t14(s: ints) -> ints =
  let l = __load_t14(s) in
  let r = __run_ac3_gate(l, 0) in
  __save_res(r, 14, 0, 1);

fn __run_t15(s: ints) -> ints =
  let l = __load_t15(s) in
  let r = __run_ac3_gate(l, 1) in
  __save_res(r, 15, 0, 1);

fn __run_t16(s: ints) -> ints =
  let l = __load_t16(s) in
  let r = __run_ac3_gate(l, 6) in
  __save_res(r, 16, 0, 1);

fn __run_t17(s: ints) -> ints =
  let l = __load_t17(s) in
  let r = __run_ac3_gate(l, 128) in
  __save_res(r, 17, 0, 1);

fn __run_t18(s: ints) -> ints =
  let l = __load_t18(s) in
  let r = __run_ac3_gate(l, 128) in
  __save_res(r, 18, 0, 1);

fn __run_t19(s: ints) -> ints =
  let l = __load_t19(s) in
  let r = __run_ac3_gate(l, 128) in
  __save_res(r, 19, 0, 1);

fn __run_t20(s: ints) -> ints =
  let l = __load_t20(s) in
  let r = __run_ac3_gate(l, 128) in
  __save_res(r, 20, 0, 1);

fn __run_t21(s: ints) -> ints =
  let l = __load_t21(s) in
  let r = __run_ac3_gate(l, 128) in
  __save_res(r, 21, 0, 1);

fn __run_t22(s: ints) -> ints =
  let l = __load_t22(s) in
  let r = __run_ac3_gate(l, 128) in
  __save_res(r, 22, 0, 1);

fn __run_t23(s: ints) -> ints =
  let l = __load_t23(s) in
  let r = __run_ac3_gate(l, 128) in
  __save_res(r, 23, 0, 1);

fn __run_t24(s: ints) -> ints =
  let l = __load_t24(s) in
  let r = __run_ac3_gate(l, 128) in
  __save_res(r, 24, 0, 1);

fn __run_t25(s: ints) -> ints =
  let l = __load_t25(s) in
  let r = __run_ac3_gate(l, 128) in
  __save_res(r, 25, 0, 1);

fn __run_t26(s: ints) -> ints =
  let l = __load_t26(s) in
  let r = __run_ac3_gate(l, 127) in
  __save_res(r, 26, 0, 2);

fn __run_t27(s: ints) -> ints =
  let l = __load_t27(s) in
  let r = __run_ac3_gate(l, 129) in
  __save_res(r, 27, 0, 2);

fn __run_t28(s: ints) -> ints =
  let l = __load_t28(s) in
  let r = __run_ac3_gate(l, 139) in
  __save_res(r, 28, 0, 2);

fn __run_t29(s: ints) -> ints =
  let l = __load_t29(s) in
  let r = __run_ac3_gate(l, 140) in
  __save_res(r, 29, 0, 2);

fn __run_t30(s: ints) -> ints =
  let l = __load_t30(s) in
  let r = __run_ac3_gate(l, 191) in
  __save_res(r, 30, 0, 2);

fn __run_t31(s: ints) -> ints =
  let l = __load_t31(s) in
  let r = __run_ac3_gate(l, 193) in
  __save_res(r, 31, 0, 2);

fn __run_t32(s: ints) -> ints =
  let l = __load_t32(s) in
  let r = __run_ac3_gate(l, 7) in
  __save_res(r, 32, 0, 2);

fn __run_t33(s: ints) -> ints =
  let l = __load_t33(s) in
  let r = __run_ac3_gate(l, 132) in
  __save_res(r, 33, 0, 2);

fn __run_t34(s: ints) -> ints =
  let l = __load_t34(s) in
  let r = __run_ac3_gate(l, 128) in
  __save_res(r, 34, 0, 3);

fn __run_t35(s: ints) -> ints =
  let l = __load_t35(s) in
  let r = __run_ac3_gate(l, 128) in
  __save_res(r, 35, 0, 3);

fn __run_t36(s: ints) -> ints =
  let l = __load_t36(s) in
  let r = __run_ac3_gate(l, 128) in
  __save_res(r, 36, 0, 3);

fn __run_t37(s: ints) -> ints =
  let l = __load_t37(s) in
  let r = __run_ac3_gate(l, 128) in
  __save_res(r, 37, 0, 3);

fn __run_t38(s: ints) -> ints =
  let l = __load_t38(s) in
  let r = __run_ac3_gate(l, 256) in
  __save_res(r, 38, 0, 3);

fn __run_t39(s: ints) -> ints =
  let l = __load_t39(s) in
  let r = __run_ac3_gate(l, 256) in
  __save_res(r, 39, 0, 3);

fn __run_t40(s: ints) -> ints =
  let l = __load_t40(s) in
  let r = __run_ac3_gate(l, 256) in
  __save_res(r, 40, 0, 3);

fn __run_t41(s: ints) -> ints =
  let l = __load_t41(s) in
  let r = __run_ac3_gate(l, 256) in
  __save_res(r, 41, 0, 3);

fn __run_t42(s: ints) -> ints =
  let l = __load_t42(s) in
  let r = __run_ac3_gate(l, 248) in
  __save_res(r, 42, 0, 3);

fn __run_t43(s: ints) -> ints =
  let l = __load_chain17(s) in
  let r = __run_ac3_gate(l, 2176) in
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
  let pc = ints_get(s, 4108, 0) in
  let h = ints_get(s, 4105, 0) in
  let d = ints_get(s, 4106, 0) in
  let sc = ints_get(s, 4107, 0) in
  let ok = ((pc == 44) && (h == 1) && (d == 1) && (sc == 1)) ? 1 : 0 in
  let s1 = ints_set(s, 7936, 1094923060) in
  let s2 = ints_set(s1, 7937, ok) in
  let s3 = ints_set(s2, 7938, pc) in
  let s4 = ints_set(s3, 7939, 44) in
  let s5 = ints_set(s4, 7940, h) in
  let s6 = ints_set(s5, 7941, d) in
  let s7 = ints_set(s6, 7942, sc) in
  ints_set(s7, 7943, 1);

fn main(s: ints) -> ints =
  let i0 = ints_set(s, 4105, 1) in
  let i1 = ints_set(i0, 4106, 1) in
  let i2 = ints_set(i1, 4107, 1) in
  let i3 = ints_set(i2, 4108, 0) in
  let c0 = __chain_0(i3) in
  let c1 = __chain_1(c0) in
  let c2 = __chain_2(c1) in
  let c3 = __chain_3(c2) in
  __finalize(c3);
