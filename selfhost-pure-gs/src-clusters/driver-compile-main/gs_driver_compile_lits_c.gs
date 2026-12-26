// Pure-GS Unit 6 literal table (Part C of 3) — split from gs_driver_compile_main.gs
// Depends only on builtin buf_set_byte; zero libc, DET=true.

effect(mmap)
fn lit_det_fail(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 70) + buf_set_byte(b, 1, 65) + buf_set_byte(b, 2, 73) + buf_set_byte(b, 3, 76)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 0)) & 0 in
  4 + ((_k0 + _k1) & 0);

effect(mmap)
fn lit_det_j1(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 34) + buf_set_byte(b, 1, 44) + buf_set_byte(b, 2, 34) + buf_set_byte(b, 3, 98)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 121) + buf_set_byte(b, 5, 116) + buf_set_byte(b, 6, 101) + buf_set_byte(b, 7, 115)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 34) + buf_set_byte(b, 9, 58) + buf_set_byte(b, 10, 0)) & 0 in
  10 + ((_k0 + _k1 + _k2) & 0);

effect(mmap)
fn lit_det_j2(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 44) + buf_set_byte(b, 1, 34) + buf_set_byte(b, 2, 100) + buf_set_byte(b, 3, 101)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 116) + buf_set_byte(b, 5, 34) + buf_set_byte(b, 6, 58) + buf_set_byte(b, 7, 0)) & 0 in
  7 + ((_k0 + _k1) & 0);

effect(mmap)
fn lit_det_j3(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 44) + buf_set_byte(b, 1, 34) + buf_set_byte(b, 2, 122) + buf_set_byte(b, 3, 101)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 114) + buf_set_byte(b, 5, 111) + buf_set_byte(b, 6, 95) + buf_set_byte(b, 7, 108)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 105) + buf_set_byte(b, 9, 98) + buf_set_byte(b, 10, 99) + buf_set_byte(b, 11, 34)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 58) + buf_set_byte(b, 13, 0)) & 0 in
  13 + ((_k0 + _k1 + _k2 + _k3) & 0);

effect(mmap)
fn lit_det_j4(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 44) + buf_set_byte(b, 1, 34) + buf_set_byte(b, 2, 101) + buf_set_byte(b, 3, 108)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 97) + buf_set_byte(b, 5, 112) + buf_set_byte(b, 6, 115) + buf_set_byte(b, 7, 101)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 100) + buf_set_byte(b, 9, 95) + buf_set_byte(b, 10, 109) + buf_set_byte(b, 11, 115)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 34) + buf_set_byte(b, 13, 58) + buf_set_byte(b, 14, 0)) & 0 in
  14 + ((_k0 + _k1 + _k2 + _k3) & 0);

effect(mmap)
fn lit_det_j5(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 44) + buf_set_byte(b, 1, 34) + buf_set_byte(b, 2, 115) + buf_set_byte(b, 3, 104)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 97) + buf_set_byte(b, 5, 50) + buf_set_byte(b, 6, 53) + buf_set_byte(b, 7, 54)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 34) + buf_set_byte(b, 9, 58) + buf_set_byte(b, 10, 34) + buf_set_byte(b, 11, 0)) & 0 in
  11 + ((_k0 + _k1 + _k2) & 0);

effect(mmap)
fn lit_det_j6(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 34) + buf_set_byte(b, 1, 125) + buf_set_byte(b, 2, 10) + buf_set_byte(b, 3, 0)) & 0 in
  3 + ((_k0) & 0);

effect(mmap)
fn lit_doc_miss(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 69) + buf_set_byte(b, 1, 82) + buf_set_byte(b, 2, 82) + buf_set_byte(b, 3, 91)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 100) + buf_set_byte(b, 5, 111) + buf_set_byte(b, 6, 99) + buf_set_byte(b, 7, 116)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 111) + buf_set_byte(b, 9, 114) + buf_set_byte(b, 10, 93) + buf_set_byte(b, 11, 58)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 32) + buf_set_byte(b, 13, 109) + buf_set_byte(b, 14, 105) + buf_set_byte(b, 15, 115)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 115) + buf_set_byte(b, 17, 105) + buf_set_byte(b, 18, 110) + buf_set_byte(b, 19, 103)) & 0 in
  let _k5 = (buf_set_byte(b, 20, 32) + buf_set_byte(b, 21, 103) + buf_set_byte(b, 22, 115) + buf_set_byte(b, 23, 95)) & 0 in
  let _k6 = (buf_set_byte(b, 24, 122) + buf_set_byte(b, 25, 101) + buf_set_byte(b, 26, 114) + buf_set_byte(b, 27, 111)) & 0 in
  let _k7 = (buf_set_byte(b, 28, 95) + buf_set_byte(b, 29, 110) + buf_set_byte(b, 30, 111) + buf_set_byte(b, 31, 100)) & 0 in
  let _k8 = (buf_set_byte(b, 32, 101) + buf_set_byte(b, 33, 95) + buf_set_byte(b, 34, 100) + buf_set_byte(b, 35, 111)) & 0 in
  let _k9 = (buf_set_byte(b, 36, 99) + buf_set_byte(b, 37, 116) + buf_set_byte(b, 38, 111) + buf_set_byte(b, 39, 114)) & 0 in
  let _k10 = (buf_set_byte(b, 40, 46) + buf_set_byte(b, 41, 101) + buf_set_byte(b, 42, 108) + buf_set_byte(b, 43, 102)) & 0 in
  let _k11 = (buf_set_byte(b, 44, 10) + buf_set_byte(b, 45, 0)) & 0 in
  45 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5 + _k6 + _k7 + _k8 + _k9 + _k10 + _k11) & 0);

effect(mmap)
fn lit_doc_rel(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 105) + buf_set_byte(b, 1, 110) + buf_set_byte(b, 2, 116) + buf_set_byte(b, 3, 101)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 103) + buf_set_byte(b, 5, 114) + buf_set_byte(b, 6, 97) + buf_set_byte(b, 7, 116)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 105) + buf_set_byte(b, 9, 111) + buf_set_byte(b, 10, 110) + buf_set_byte(b, 11, 47)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 122) + buf_set_byte(b, 13, 101) + buf_set_byte(b, 14, 114) + buf_set_byte(b, 15, 111)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 45) + buf_set_byte(b, 17, 110) + buf_set_byte(b, 18, 111) + buf_set_byte(b, 19, 100)) & 0 in
  let _k5 = (buf_set_byte(b, 20, 101) + buf_set_byte(b, 21, 45) + buf_set_byte(b, 22, 100) + buf_set_byte(b, 23, 111)) & 0 in
  let _k6 = (buf_set_byte(b, 24, 99) + buf_set_byte(b, 25, 116) + buf_set_byte(b, 26, 111) + buf_set_byte(b, 27, 114)) & 0 in
  let _k7 = (buf_set_byte(b, 28, 45) + buf_set_byte(b, 29, 103) + buf_set_byte(b, 30, 115) + buf_set_byte(b, 31, 47)) & 0 in
  let _k8 = (buf_set_byte(b, 32, 103) + buf_set_byte(b, 33, 115) + buf_set_byte(b, 34, 95) + buf_set_byte(b, 35, 122)) & 0 in
  let _k9 = (buf_set_byte(b, 36, 101) + buf_set_byte(b, 37, 114) + buf_set_byte(b, 38, 111) + buf_set_byte(b, 39, 95)) & 0 in
  let _k10 = (buf_set_byte(b, 40, 110) + buf_set_byte(b, 41, 111) + buf_set_byte(b, 42, 100) + buf_set_byte(b, 43, 101)) & 0 in
  let _k11 = (buf_set_byte(b, 44, 95) + buf_set_byte(b, 45, 100) + buf_set_byte(b, 46, 111) + buf_set_byte(b, 47, 99)) & 0 in
  let _k12 = (buf_set_byte(b, 48, 116) + buf_set_byte(b, 49, 111) + buf_set_byte(b, 50, 114) + buf_set_byte(b, 51, 46)) & 0 in
  let _k13 = (buf_set_byte(b, 52, 101) + buf_set_byte(b, 53, 108) + buf_set_byte(b, 54, 102) + buf_set_byte(b, 55, 0)) & 0 in
  55 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5 + _k6 + _k7 + _k8 + _k9 + _k10 + _k11 + _k12 + _k13) & 0);

effect(mmap)
fn lit_doc_counts(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 45) + buf_set_byte(b, 1, 45) + buf_set_byte(b, 2, 99) + buf_set_byte(b, 3, 111)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 117) + buf_set_byte(b, 5, 110) + buf_set_byte(b, 6, 116) + buf_set_byte(b, 7, 115)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 45) + buf_set_byte(b, 9, 111) + buf_set_byte(b, 10, 110) + buf_set_byte(b, 11, 108)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 121) + buf_set_byte(b, 13, 0)) & 0 in
  13 + ((_k0 + _k1 + _k2 + _k3) & 0);

effect(mmap)
fn lit_cache_dir(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 46) + buf_set_byte(b, 1, 103) + buf_set_byte(b, 2, 115) + buf_set_byte(b, 3, 45)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 99) + buf_set_byte(b, 5, 97) + buf_set_byte(b, 6, 99) + buf_set_byte(b, 7, 104)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 101) + buf_set_byte(b, 9, 0)) & 0 in
  9 + ((_k0 + _k1 + _k2) & 0);

effect(mmap)
fn lit_fp_dir(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 46) + buf_set_byte(b, 1, 103) + buf_set_byte(b, 2, 115) + buf_set_byte(b, 3, 45)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 99) + buf_set_byte(b, 5, 97) + buf_set_byte(b, 6, 99) + buf_set_byte(b, 7, 104)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 101) + buf_set_byte(b, 9, 47) + buf_set_byte(b, 10, 46) + buf_set_byte(b, 11, 100)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 114) + buf_set_byte(b, 13, 105) + buf_set_byte(b, 14, 118) + buf_set_byte(b, 15, 101)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 114) + buf_set_byte(b, 17, 95) + buf_set_byte(b, 18, 112) + buf_set_byte(b, 19, 51)) & 0 in
  let _k5 = (buf_set_byte(b, 20, 95) + buf_set_byte(b, 21, 102) + buf_set_byte(b, 22, 112) + buf_set_byte(b, 23, 0)) & 0 in
  23 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5) & 0);

effect(mmap)
fn lit_fp_mk1(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 70) + buf_set_byte(b, 1, 65) + buf_set_byte(b, 2, 73) + buf_set_byte(b, 3, 76)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 58) + buf_set_byte(b, 5, 32) + buf_set_byte(b, 6, 109) + buf_set_byte(b, 7, 107)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 100) + buf_set_byte(b, 9, 105) + buf_set_byte(b, 10, 114) + buf_set_byte(b, 11, 32)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 67) + buf_set_byte(b, 13, 65) + buf_set_byte(b, 14, 67) + buf_set_byte(b, 15, 72)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 69) + buf_set_byte(b, 17, 95) + buf_set_byte(b, 18, 68) + buf_set_byte(b, 19, 73)) & 0 in
  let _k5 = (buf_set_byte(b, 20, 82) + buf_set_byte(b, 21, 10) + buf_set_byte(b, 22, 0)) & 0 in
  22 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5) & 0);

effect(mmap)
fn lit_fp_mk2(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 70) + buf_set_byte(b, 1, 65) + buf_set_byte(b, 2, 73) + buf_set_byte(b, 3, 76)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 58) + buf_set_byte(b, 5, 32) + buf_set_byte(b, 6, 109) + buf_set_byte(b, 7, 107)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 100) + buf_set_byte(b, 9, 105) + buf_set_byte(b, 10, 114) + buf_set_byte(b, 11, 32)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 70) + buf_set_byte(b, 13, 80) + buf_set_byte(b, 14, 95) + buf_set_byte(b, 15, 84)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 77) + buf_set_byte(b, 17, 80) + buf_set_byte(b, 18, 95) + buf_set_byte(b, 19, 68)) & 0 in
  let _k5 = (buf_set_byte(b, 20, 73) + buf_set_byte(b, 21, 82) + buf_set_byte(b, 22, 10) + buf_set_byte(b, 23, 0)) & 0 in
  23 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5) & 0);

effect(mmap)
fn lit_fp_err_pfx(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 69) + buf_set_byte(b, 1, 82) + buf_set_byte(b, 2, 82) + buf_set_byte(b, 3, 91)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 102) + buf_set_byte(b, 5, 105) + buf_set_byte(b, 6, 120) + buf_set_byte(b, 7, 101)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 100) + buf_set_byte(b, 9, 45) + buf_set_byte(b, 10, 112) + buf_set_byte(b, 11, 111)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 105) + buf_set_byte(b, 13, 110) + buf_set_byte(b, 14, 116) + buf_set_byte(b, 15, 93)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 58) + buf_set_byte(b, 17, 32) + buf_set_byte(b, 18, 0)) & 0 in
  18 + ((_k0 + _k1 + _k2 + _k3 + _k4) & 0);

effect(mmap)
fn lit_fp_err_mid(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 32) + buf_set_byte(b, 1, 109) + buf_set_byte(b, 2, 105) + buf_set_byte(b, 3, 115)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 109) + buf_set_byte(b, 5, 97) + buf_set_byte(b, 6, 116) + buf_set_byte(b, 7, 99)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 104) + buf_set_byte(b, 9, 32) + buf_set_byte(b, 10, 40) + buf_set_byte(b, 11, 98)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 117) + buf_set_byte(b, 13, 105) + buf_set_byte(b, 14, 108) + buf_set_byte(b, 15, 116)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 61) + buf_set_byte(b, 17, 0)) & 0 in
  17 + ((_k0 + _k1 + _k2 + _k3 + _k4) & 0);

effect(mmap)
fn lit_fp_err_ref(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 66) + buf_set_byte(b, 1, 32) + buf_set_byte(b, 2, 114) + buf_set_byte(b, 3, 101)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 102) + buf_set_byte(b, 5, 61) + buf_set_byte(b, 6, 0)) & 0 in
  6 + ((_k0 + _k1) & 0);

effect(mmap)
fn lit_fp_err_sfx(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 66) + buf_set_byte(b, 1, 41) + buf_set_byte(b, 2, 10) + buf_set_byte(b, 3, 0)) & 0 in
  3 + ((_k0) & 0);

effect(mmap)
fn lit_fp_j0(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 123) + buf_set_byte(b, 1, 34) + buf_set_byte(b, 2, 109) + buf_set_byte(b, 3, 111)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 100) + buf_set_byte(b, 5, 101) + buf_set_byte(b, 6, 34) + buf_set_byte(b, 7, 58)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 34) + buf_set_byte(b, 9, 102) + buf_set_byte(b, 10, 105) + buf_set_byte(b, 11, 120)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 101) + buf_set_byte(b, 13, 100) + buf_set_byte(b, 14, 45) + buf_set_byte(b, 15, 112)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 111) + buf_set_byte(b, 17, 105) + buf_set_byte(b, 18, 110) + buf_set_byte(b, 19, 116)) & 0 in
  let _k5 = (buf_set_byte(b, 20, 34) + buf_set_byte(b, 21, 44) + buf_set_byte(b, 22, 34) + buf_set_byte(b, 23, 115)) & 0 in
  let _k6 = (buf_set_byte(b, 24, 116) + buf_set_byte(b, 25, 97) + buf_set_byte(b, 26, 116) + buf_set_byte(b, 27, 117)) & 0 in
  let _k7 = (buf_set_byte(b, 28, 115) + buf_set_byte(b, 29, 34) + buf_set_byte(b, 30, 58) + buf_set_byte(b, 31, 34)) & 0 in
  let _k8 = (buf_set_byte(b, 32, 0)) & 0 in
  32 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5 + _k6 + _k7 + _k8) & 0);

effect(mmap)
fn lit_fp_j1(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 34) + buf_set_byte(b, 1, 44) + buf_set_byte(b, 2, 34) + buf_set_byte(b, 3, 102)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 112) + buf_set_byte(b, 5, 95) + buf_set_byte(b, 6, 109) + buf_set_byte(b, 7, 97)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 116) + buf_set_byte(b, 9, 99) + buf_set_byte(b, 10, 104) + buf_set_byte(b, 11, 101)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 115) + buf_set_byte(b, 13, 34) + buf_set_byte(b, 14, 58) + buf_set_byte(b, 15, 0)) & 0 in
  15 + ((_k0 + _k1 + _k2 + _k3) & 0);

effect(mmap)
fn lit_fp_j2(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 44) + buf_set_byte(b, 1, 34) + buf_set_byte(b, 2, 102) + buf_set_byte(b, 3, 112)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 95) + buf_set_byte(b, 5, 116) + buf_set_byte(b, 6, 111) + buf_set_byte(b, 7, 116)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 97) + buf_set_byte(b, 9, 108) + buf_set_byte(b, 10, 34) + buf_set_byte(b, 11, 58)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 53) + buf_set_byte(b, 13, 44) + buf_set_byte(b, 14, 34) + buf_set_byte(b, 15, 122)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 101) + buf_set_byte(b, 17, 114) + buf_set_byte(b, 18, 111) + buf_set_byte(b, 19, 95)) & 0 in
  let _k5 = (buf_set_byte(b, 20, 108) + buf_set_byte(b, 21, 105) + buf_set_byte(b, 22, 98) + buf_set_byte(b, 23, 99)) & 0 in
  let _k6 = (buf_set_byte(b, 24, 95) + buf_set_byte(b, 25, 99) + buf_set_byte(b, 26, 111) + buf_set_byte(b, 27, 117)) & 0 in
  let _k7 = (buf_set_byte(b, 28, 110) + buf_set_byte(b, 29, 116) + buf_set_byte(b, 30, 34) + buf_set_byte(b, 31, 58)) & 0 in
  let _k8 = (buf_set_byte(b, 32, 0)) & 0 in
  32 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5 + _k6 + _k7 + _k8) & 0);

effect(mmap)
fn lit_fp_j3(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 44) + buf_set_byte(b, 1, 34) + buf_set_byte(b, 2, 115) + buf_set_byte(b, 3, 49)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 95) + buf_set_byte(b, 5, 115) + buf_set_byte(b, 6, 53) + buf_set_byte(b, 7, 95)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 98) + buf_set_byte(b, 9, 121) + buf_set_byte(b, 10, 116) + buf_set_byte(b, 11, 101)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 115) + buf_set_byte(b, 13, 34) + buf_set_byte(b, 14, 58) + buf_set_byte(b, 15, 0)) & 0 in
  15 + ((_k0 + _k1 + _k2 + _k3) & 0);

effect(mmap)
fn lit_fp_j4(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 44) + buf_set_byte(b, 1, 34) + buf_set_byte(b, 2, 101) + buf_set_byte(b, 3, 108)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 97) + buf_set_byte(b, 5, 112) + buf_set_byte(b, 6, 115) + buf_set_byte(b, 7, 101)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 100) + buf_set_byte(b, 9, 95) + buf_set_byte(b, 10, 109) + buf_set_byte(b, 11, 115)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 34) + buf_set_byte(b, 13, 58) + buf_set_byte(b, 14, 0)) & 0 in
  14 + ((_k0 + _k1 + _k2 + _k3) & 0);

effect(mmap)
fn lit_fp_j5(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 125) + buf_set_byte(b, 1, 10) + buf_set_byte(b, 2, 0)) & 0 in
  2 + ((_k0) & 0);

effect(mmap)
fn lit_fp_t_pass(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 83) + buf_set_byte(b, 1, 69) + buf_set_byte(b, 2, 76) + buf_set_byte(b, 3, 70)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 72) + buf_set_byte(b, 5, 79) + buf_set_byte(b, 6, 83) + buf_set_byte(b, 7, 84)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 95) + buf_set_byte(b, 9, 70) + buf_set_byte(b, 10, 73) + buf_set_byte(b, 11, 88)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 69) + buf_set_byte(b, 13, 68) + buf_set_byte(b, 14, 95) + buf_set_byte(b, 15, 80)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 79) + buf_set_byte(b, 17, 73) + buf_set_byte(b, 18, 78) + buf_set_byte(b, 19, 84)) & 0 in
  let _k5 = (buf_set_byte(b, 20, 61) + buf_set_byte(b, 21, 53) + buf_set_byte(b, 22, 47) + buf_set_byte(b, 23, 53)) & 0 in
  let _k6 = (buf_set_byte(b, 24, 95) + buf_set_byte(b, 25, 80) + buf_set_byte(b, 26, 65) + buf_set_byte(b, 27, 83)) & 0 in
  let _k7 = (buf_set_byte(b, 28, 83) + buf_set_byte(b, 29, 32) + buf_set_byte(b, 30, 109) + buf_set_byte(b, 31, 97)) & 0 in
  let _k8 = (buf_set_byte(b, 32, 116) + buf_set_byte(b, 33, 99) + buf_set_byte(b, 34, 104) + buf_set_byte(b, 35, 101)) & 0 in
  let _k9 = (buf_set_byte(b, 36, 115) + buf_set_byte(b, 37, 61) + buf_set_byte(b, 38, 0)) & 0 in
  38 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5 + _k6 + _k7 + _k8 + _k9) & 0);

effect(mmap)
fn lit_fp_t_fail(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 83) + buf_set_byte(b, 1, 69) + buf_set_byte(b, 2, 76) + buf_set_byte(b, 3, 70)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 72) + buf_set_byte(b, 5, 79) + buf_set_byte(b, 6, 83) + buf_set_byte(b, 7, 84)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 95) + buf_set_byte(b, 9, 70) + buf_set_byte(b, 10, 73) + buf_set_byte(b, 11, 88)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 69) + buf_set_byte(b, 13, 68) + buf_set_byte(b, 14, 95) + buf_set_byte(b, 15, 80)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 79) + buf_set_byte(b, 17, 73) + buf_set_byte(b, 18, 78) + buf_set_byte(b, 19, 84)) & 0 in
  let _k5 = (buf_set_byte(b, 20, 61) + buf_set_byte(b, 21, 70) + buf_set_byte(b, 22, 65) + buf_set_byte(b, 23, 73)) & 0 in
  let _k6 = (buf_set_byte(b, 24, 76) + buf_set_byte(b, 25, 32) + buf_set_byte(b, 26, 109) + buf_set_byte(b, 27, 97)) & 0 in
  let _k7 = (buf_set_byte(b, 28, 116) + buf_set_byte(b, 29, 99) + buf_set_byte(b, 30, 104) + buf_set_byte(b, 31, 101)) & 0 in
  let _k8 = (buf_set_byte(b, 32, 115) + buf_set_byte(b, 33, 61) + buf_set_byte(b, 34, 0)) & 0 in
  34 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5 + _k6 + _k7 + _k8) & 0);

effect(mmap)
fn lit_fp_t1(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 47) + buf_set_byte(b, 1, 53) + buf_set_byte(b, 2, 32) + buf_set_byte(b, 3, 122)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 101) + buf_set_byte(b, 5, 114) + buf_set_byte(b, 6, 111) + buf_set_byte(b, 7, 95)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 108) + buf_set_byte(b, 9, 105) + buf_set_byte(b, 10, 98) + buf_set_byte(b, 11, 99)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 61) + buf_set_byte(b, 13, 0)) & 0 in
  13 + ((_k0 + _k1 + _k2 + _k3) & 0);

effect(mmap)
fn lit_fp_t2(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 47) + buf_set_byte(b, 1, 53) + buf_set_byte(b, 2, 32) + buf_set_byte(b, 3, 116)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 111) + buf_set_byte(b, 5, 116) + buf_set_byte(b, 6, 97) + buf_set_byte(b, 7, 108)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 95) + buf_set_byte(b, 9, 115) + buf_set_byte(b, 10, 49) + buf_set_byte(b, 11, 95)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 115) + buf_set_byte(b, 13, 53) + buf_set_byte(b, 14, 61) + buf_set_byte(b, 15, 0)) & 0 in
  15 + ((_k0 + _k1 + _k2 + _k3) & 0);

effect(mmap)
fn lit_fp_t3(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 66) + buf_set_byte(b, 1, 32) + buf_set_byte(b, 2, 101) + buf_set_byte(b, 3, 108)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 97) + buf_set_byte(b, 5, 112) + buf_set_byte(b, 6, 115) + buf_set_byte(b, 7, 101)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 100) + buf_set_byte(b, 9, 95) + buf_set_byte(b, 10, 109) + buf_set_byte(b, 11, 115)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 61) + buf_set_byte(b, 13, 0)) & 0 in
  13 + ((_k0 + _k1 + _k2 + _k3) & 0);

effect(mmap)
fn lit_ef_pfx(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 69) + buf_set_byte(b, 1, 70) + buf_set_byte(b, 2, 70) + buf_set_byte(b, 3, 69)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 67) + buf_set_byte(b, 5, 84) + buf_set_byte(b, 6, 95) + buf_set_byte(b, 7, 77)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 65) + buf_set_byte(b, 9, 83) + buf_set_byte(b, 10, 75) + buf_set_byte(b, 11, 61)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 0)) & 0 in
  12 + ((_k0 + _k1 + _k2 + _k3) & 0);

effect(mmap)
fn lit_skip_umg(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 71) + buf_set_byte(b, 1, 83) + buf_set_byte(b, 2, 95) + buf_set_byte(b, 3, 83)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 75) + buf_set_byte(b, 5, 73) + buf_set_byte(b, 6, 80) + buf_set_byte(b, 7, 95)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 85) + buf_set_byte(b, 9, 78) + buf_set_byte(b, 10, 73) + buf_set_byte(b, 11, 70)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 73) + buf_set_byte(b, 13, 69) + buf_set_byte(b, 14, 68) + buf_set_byte(b, 15, 95)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 71) + buf_set_byte(b, 17, 65) + buf_set_byte(b, 18, 84) + buf_set_byte(b, 19, 69)) & 0 in
  let _k5 = (buf_set_byte(b, 20, 0)) & 0 in
  20 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5) & 0);

effect(mmap)
fn lit_skip_ivc(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 71) + buf_set_byte(b, 1, 83) + buf_set_byte(b, 2, 95) + buf_set_byte(b, 3, 83)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 75) + buf_set_byte(b, 5, 73) + buf_set_byte(b, 6, 80) + buf_set_byte(b, 7, 95)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 86) + buf_set_byte(b, 9, 69) + buf_set_byte(b, 10, 82) + buf_set_byte(b, 11, 73)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 70) + buf_set_byte(b, 13, 89) + buf_set_byte(b, 14, 95) + buf_set_byte(b, 15, 67)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 79) + buf_set_byte(b, 17, 82) + buf_set_byte(b, 18, 69) + buf_set_byte(b, 19, 0)) & 0 in
  19 + ((_k0 + _k1 + _k2 + _k3 + _k4) & 0);

effect(mmap)
fn lit_skip_tcg(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 71) + buf_set_byte(b, 1, 83) + buf_set_byte(b, 2, 95) + buf_set_byte(b, 3, 83)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 75) + buf_set_byte(b, 5, 73) + buf_set_byte(b, 6, 80) + buf_set_byte(b, 7, 95)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 84) + buf_set_byte(b, 9, 69) + buf_set_byte(b, 10, 83) + buf_set_byte(b, 11, 84)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 95) + buf_set_byte(b, 13, 67) + buf_set_byte(b, 14, 79) + buf_set_byte(b, 15, 82)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 80) + buf_set_byte(b, 17, 85) + buf_set_byte(b, 18, 83) + buf_set_byte(b, 19, 95)) & 0 in
  let _k5 = (buf_set_byte(b, 20, 71) + buf_set_byte(b, 21, 65) + buf_set_byte(b, 22, 84) + buf_set_byte(b, 23, 69)) & 0 in
  let _k6 = (buf_set_byte(b, 24, 0)) & 0 in
  24 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5 + _k6) & 0);

effect(mmap)
fn lit_skip_nfa(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 71) + buf_set_byte(b, 1, 83) + buf_set_byte(b, 2, 95) + buf_set_byte(b, 3, 83)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 75) + buf_set_byte(b, 5, 73) + buf_set_byte(b, 6, 80) + buf_set_byte(b, 7, 95)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 78) + buf_set_byte(b, 9, 79) + buf_set_byte(b, 10, 70) + buf_set_byte(b, 11, 79)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 76) + buf_set_byte(b, 13, 76) + buf_set_byte(b, 14, 79) + buf_set_byte(b, 15, 87)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 95) + buf_set_byte(b, 17, 65) + buf_set_byte(b, 18, 85) + buf_set_byte(b, 19, 68)) & 0 in
  let _k5 = (buf_set_byte(b, 20, 73) + buf_set_byte(b, 21, 84) + buf_set_byte(b, 22, 0)) & 0 in
  22 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5) & 0);

effect(mmap)
fn lit_skip_sec(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 71) + buf_set_byte(b, 1, 83) + buf_set_byte(b, 2, 95) + buf_set_byte(b, 3, 83)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 75) + buf_set_byte(b, 5, 73) + buf_set_byte(b, 6, 80) + buf_set_byte(b, 7, 95)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 90) + buf_set_byte(b, 9, 69) + buf_set_byte(b, 10, 82) + buf_set_byte(b, 11, 79)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 95) + buf_set_byte(b, 13, 76) + buf_set_byte(b, 14, 73) + buf_set_byte(b, 15, 66)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 67) + buf_set_byte(b, 17, 95) + buf_set_byte(b, 18, 83) + buf_set_byte(b, 19, 69)) & 0 in
  let _k5 = (buf_set_byte(b, 20, 67) + buf_set_byte(b, 21, 95) + buf_set_byte(b, 22, 71) + buf_set_byte(b, 23, 65)) & 0 in
  let _k6 = (buf_set_byte(b, 24, 84) + buf_set_byte(b, 25, 69) + buf_set_byte(b, 26, 0)) & 0 in
  26 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5 + _k6) & 0);

effect(mmap)
fn lit_skip_dpg(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 71) + buf_set_byte(b, 1, 83) + buf_set_byte(b, 2, 95) + buf_set_byte(b, 3, 83)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 75) + buf_set_byte(b, 5, 73) + buf_set_byte(b, 6, 80) + buf_set_byte(b, 7, 95)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 68) + buf_set_byte(b, 9, 79) + buf_set_byte(b, 10, 67) + buf_set_byte(b, 11, 83)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 95) + buf_set_byte(b, 13, 80) + buf_set_byte(b, 14, 65) + buf_set_byte(b, 15, 82)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 73) + buf_set_byte(b, 17, 84) + buf_set_byte(b, 18, 89) + buf_set_byte(b, 19, 95)) & 0 in
  let _k5 = (buf_set_byte(b, 20, 71) + buf_set_byte(b, 21, 65) + buf_set_byte(b, 22, 84) + buf_set_byte(b, 23, 69)) & 0 in
  let _k6 = (buf_set_byte(b, 24, 0)) & 0 in
  24 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5 + _k6) & 0);

effect(mmap)
fn lit_skip_mcg(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 71) + buf_set_byte(b, 1, 83) + buf_set_byte(b, 2, 95) + buf_set_byte(b, 3, 83)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 75) + buf_set_byte(b, 5, 73) + buf_set_byte(b, 6, 80) + buf_set_byte(b, 7, 95)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 84) + buf_set_byte(b, 9, 69) + buf_set_byte(b, 10, 83) + buf_set_byte(b, 11, 84)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 95) + buf_set_byte(b, 13, 77) + buf_set_byte(b, 14, 74) + buf_set_byte(b, 15, 83)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 95) + buf_set_byte(b, 17, 67) + buf_set_byte(b, 18, 79) + buf_set_byte(b, 19, 82)) & 0 in
  let _k5 = (buf_set_byte(b, 20, 69) + buf_set_byte(b, 21, 95) + buf_set_byte(b, 22, 71) + buf_set_byte(b, 23, 65)) & 0 in
  let _k6 = (buf_set_byte(b, 24, 84) + buf_set_byte(b, 25, 69) + buf_set_byte(b, 26, 0)) & 0 in
  26 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5 + _k6) & 0);

effect(mmap)
fn lit_s1_n(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 83) + buf_set_byte(b, 1, 49) + buf_set_byte(b, 2, 0)) & 0 in
  2 + ((_k0) & 0);

effect(mmap)
fn lit_s2_n(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 83) + buf_set_byte(b, 1, 50) + buf_set_byte(b, 2, 0)) & 0 in
  2 + ((_k0) & 0);

effect(mmap)
fn lit_s3_n(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 83) + buf_set_byte(b, 1, 51) + buf_set_byte(b, 2, 0)) & 0 in
  2 + ((_k0) & 0);

effect(mmap)
fn lit_s4_n(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 83) + buf_set_byte(b, 1, 52) + buf_set_byte(b, 2, 0)) & 0 in
  2 + ((_k0) & 0);

effect(mmap)
fn lit_s5_n(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 83) + buf_set_byte(b, 1, 53) + buf_set_byte(b, 2, 0)) & 0 in
  2 + ((_k0) & 0);

effect(mmap)
fn lit_s1_s(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 115) + buf_set_byte(b, 1, 114) + buf_set_byte(b, 2, 99) + buf_set_byte(b, 3, 47)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 115) + buf_set_byte(b, 5, 101) + buf_set_byte(b, 6, 108) + buf_set_byte(b, 7, 102)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 104) + buf_set_byte(b, 9, 111) + buf_set_byte(b, 10, 115) + buf_set_byte(b, 11, 116)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 47) + buf_set_byte(b, 13, 115) + buf_set_byte(b, 14, 111) + buf_set_byte(b, 15, 117)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 114) + buf_set_byte(b, 17, 99) + buf_set_byte(b, 18, 101) + buf_set_byte(b, 19, 45)) & 0 in
  let _k5 = (buf_set_byte(b, 20, 105) + buf_set_byte(b, 21, 110) + buf_set_byte(b, 22, 118) + buf_set_byte(b, 23, 101)) & 0 in
  let _k6 = (buf_set_byte(b, 24, 110) + buf_set_byte(b, 25, 116) + buf_set_byte(b, 26, 111) + buf_set_byte(b, 27, 114)) & 0 in
  let _k7 = (buf_set_byte(b, 28, 121) + buf_set_byte(b, 29, 45) + buf_set_byte(b, 30, 98) + buf_set_byte(b, 31, 117)) & 0 in
  let _k8 = (buf_set_byte(b, 32, 105) + buf_set_byte(b, 33, 108) + buf_set_byte(b, 34, 100) + buf_set_byte(b, 35, 101)) & 0 in
  let _k9 = (buf_set_byte(b, 36, 114) + buf_set_byte(b, 37, 46) + buf_set_byte(b, 38, 103) + buf_set_byte(b, 39, 115)) & 0 in
  let _k10 = (buf_set_byte(b, 40, 0)) & 0 in
  40 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5 + _k6 + _k7 + _k8 + _k9 + _k10) & 0);

effect(mmap)
fn lit_s2_s(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 115) + buf_set_byte(b, 1, 114) + buf_set_byte(b, 2, 99) + buf_set_byte(b, 3, 47)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 115) + buf_set_byte(b, 5, 101) + buf_set_byte(b, 6, 108) + buf_set_byte(b, 7, 102)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 104) + buf_set_byte(b, 9, 111) + buf_set_byte(b, 10, 115) + buf_set_byte(b, 11, 116)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 47) + buf_set_byte(b, 13, 115) + buf_set_byte(b, 14, 111) + buf_set_byte(b, 15, 117)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 114) + buf_set_byte(b, 17, 99) + buf_set_byte(b, 18, 101) + buf_set_byte(b, 19, 45)) & 0 in
  let _k5 = (buf_set_byte(b, 20, 105) + buf_set_byte(b, 21, 110) + buf_set_byte(b, 22, 118) + buf_set_byte(b, 23, 101)) & 0 in
  let _k6 = (buf_set_byte(b, 24, 110) + buf_set_byte(b, 25, 116) + buf_set_byte(b, 26, 111) + buf_set_byte(b, 27, 114)) & 0 in
  let _k7 = (buf_set_byte(b, 28, 121) + buf_set_byte(b, 29, 45) + buf_set_byte(b, 30, 114) + buf_set_byte(b, 31, 101)) & 0 in
  let _k8 = (buf_set_byte(b, 32, 115) + buf_set_byte(b, 33, 111) + buf_set_byte(b, 34, 108) + buf_set_byte(b, 35, 118)) & 0 in
  let _k9 = (buf_set_byte(b, 36, 101) + buf_set_byte(b, 37, 114) + buf_set_byte(b, 38, 46) + buf_set_byte(b, 39, 103)) & 0 in
  let _k10 = (buf_set_byte(b, 40, 115) + buf_set_byte(b, 41, 0)) & 0 in
  41 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5 + _k6 + _k7 + _k8 + _k9 + _k10) & 0);

effect(mmap)
fn lit_s3_s(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 115) + buf_set_byte(b, 1, 114) + buf_set_byte(b, 2, 99) + buf_set_byte(b, 3, 47)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 115) + buf_set_byte(b, 5, 101) + buf_set_byte(b, 6, 108) + buf_set_byte(b, 7, 102)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 104) + buf_set_byte(b, 9, 111) + buf_set_byte(b, 10, 115) + buf_set_byte(b, 11, 116)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 47) + buf_set_byte(b, 13, 114) + buf_set_byte(b, 14, 101) + buf_set_byte(b, 15, 99)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 111) + buf_set_byte(b, 17, 114) + buf_set_byte(b, 18, 100) + buf_set_byte(b, 19, 45)) & 0 in
  let _k5 = (buf_set_byte(b, 20, 112) + buf_set_byte(b, 21, 114) + buf_set_byte(b, 22, 111) + buf_set_byte(b, 23, 106)) & 0 in
  let _k6 = (buf_set_byte(b, 24, 101) + buf_set_byte(b, 25, 99) + buf_set_byte(b, 26, 116) + buf_set_byte(b, 27, 111)) & 0 in
  let _k7 = (buf_set_byte(b, 28, 114) + buf_set_byte(b, 29, 46) + buf_set_byte(b, 30, 103) + buf_set_byte(b, 31, 115)) & 0 in
  let _k8 = (buf_set_byte(b, 32, 0)) & 0 in
  32 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5 + _k6 + _k7 + _k8) & 0);

effect(mmap)
fn lit_s4_s(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 115) + buf_set_byte(b, 1, 114) + buf_set_byte(b, 2, 99) + buf_set_byte(b, 3, 47)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 115) + buf_set_byte(b, 5, 101) + buf_set_byte(b, 6, 108) + buf_set_byte(b, 7, 102)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 104) + buf_set_byte(b, 9, 111) + buf_set_byte(b, 10, 115) + buf_set_byte(b, 11, 116)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 47) + buf_set_byte(b, 13, 114) + buf_set_byte(b, 14, 101) + buf_set_byte(b, 15, 99)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 111) + buf_set_byte(b, 17, 114) + buf_set_byte(b, 18, 100) + buf_set_byte(b, 19, 45)) & 0 in
  let _k5 = (buf_set_byte(b, 20, 101) + buf_set_byte(b, 21, 109) + buf_set_byte(b, 22, 105) + buf_set_byte(b, 23, 116)) & 0 in
  let _k6 = (buf_set_byte(b, 24, 116) + buf_set_byte(b, 25, 101) + buf_set_byte(b, 26, 114) + buf_set_byte(b, 27, 46)) & 0 in
  let _k7 = (buf_set_byte(b, 28, 103) + buf_set_byte(b, 29, 115) + buf_set_byte(b, 30, 0)) & 0 in
  30 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5 + _k6 + _k7) & 0);

effect(mmap)
fn lit_s5_s(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 115) + buf_set_byte(b, 1, 114) + buf_set_byte(b, 2, 99) + buf_set_byte(b, 3, 47)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 115) + buf_set_byte(b, 5, 101) + buf_set_byte(b, 6, 108) + buf_set_byte(b, 7, 102)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 104) + buf_set_byte(b, 9, 111) + buf_set_byte(b, 10, 115) + buf_set_byte(b, 11, 116)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 47) + buf_set_byte(b, 13, 114) + buf_set_byte(b, 14, 101) + buf_set_byte(b, 15, 99)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 111) + buf_set_byte(b, 17, 114) + buf_set_byte(b, 18, 100) + buf_set_byte(b, 19, 45)) & 0 in
  let _k5 = (buf_set_byte(b, 20, 101) + buf_set_byte(b, 21, 108) + buf_set_byte(b, 22, 102) + buf_set_byte(b, 23, 45)) & 0 in
  let _k6 = (buf_set_byte(b, 24, 108) + buf_set_byte(b, 25, 105) + buf_set_byte(b, 26, 110) + buf_set_byte(b, 27, 107)) & 0 in
  let _k7 = (buf_set_byte(b, 28, 101) + buf_set_byte(b, 29, 114) + buf_set_byte(b, 30, 46) + buf_set_byte(b, 31, 103)) & 0 in
  let _k8 = (buf_set_byte(b, 32, 115) + buf_set_byte(b, 33, 0)) & 0 in
  33 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5 + _k6 + _k7 + _k8) & 0);

effect(mmap)
fn lit_s1_b(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 110) + buf_set_byte(b, 1, 97) + buf_set_byte(b, 2, 116) + buf_set_byte(b, 3, 105)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 118) + buf_set_byte(b, 5, 101) + buf_set_byte(b, 6, 45) + buf_set_byte(b, 7, 115)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 111) + buf_set_byte(b, 9, 117) + buf_set_byte(b, 10, 114) + buf_set_byte(b, 11, 99)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 101) + buf_set_byte(b, 13, 45) + buf_set_byte(b, 14, 105) + buf_set_byte(b, 15, 110)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 118) + buf_set_byte(b, 17, 101) + buf_set_byte(b, 18, 110) + buf_set_byte(b, 19, 116)) & 0 in
  let _k5 = (buf_set_byte(b, 20, 111) + buf_set_byte(b, 21, 114) + buf_set_byte(b, 22, 121) + buf_set_byte(b, 23, 45)) & 0 in
  let _k6 = (buf_set_byte(b, 24, 98) + buf_set_byte(b, 25, 117) + buf_set_byte(b, 26, 105) + buf_set_byte(b, 27, 108)) & 0 in
  let _k7 = (buf_set_byte(b, 28, 100) + buf_set_byte(b, 29, 101) + buf_set_byte(b, 30, 114) + buf_set_byte(b, 31, 45)) & 0 in
  let _k8 = (buf_set_byte(b, 32, 108) + buf_set_byte(b, 33, 105) + buf_set_byte(b, 34, 110) + buf_set_byte(b, 35, 117)) & 0 in
  let _k9 = (buf_set_byte(b, 36, 120) + buf_set_byte(b, 37, 46) + buf_set_byte(b, 38, 101) + buf_set_byte(b, 39, 108)) & 0 in
  let _k10 = (buf_set_byte(b, 40, 102) + buf_set_byte(b, 41, 0)) & 0 in
  41 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5 + _k6 + _k7 + _k8 + _k9 + _k10) & 0);

effect(mmap)
fn lit_s2_b(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 110) + buf_set_byte(b, 1, 97) + buf_set_byte(b, 2, 116) + buf_set_byte(b, 3, 105)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 118) + buf_set_byte(b, 5, 101) + buf_set_byte(b, 6, 45) + buf_set_byte(b, 7, 115)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 111) + buf_set_byte(b, 9, 117) + buf_set_byte(b, 10, 114) + buf_set_byte(b, 11, 99)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 101) + buf_set_byte(b, 13, 45) + buf_set_byte(b, 14, 105) + buf_set_byte(b, 15, 110)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 118) + buf_set_byte(b, 17, 101) + buf_set_byte(b, 18, 110) + buf_set_byte(b, 19, 116)) & 0 in
  let _k5 = (buf_set_byte(b, 20, 111) + buf_set_byte(b, 21, 114) + buf_set_byte(b, 22, 121) + buf_set_byte(b, 23, 45)) & 0 in
  let _k6 = (buf_set_byte(b, 24, 114) + buf_set_byte(b, 25, 101) + buf_set_byte(b, 26, 115) + buf_set_byte(b, 27, 111)) & 0 in
  let _k7 = (buf_set_byte(b, 28, 108) + buf_set_byte(b, 29, 118) + buf_set_byte(b, 30, 101) + buf_set_byte(b, 31, 114)) & 0 in
  let _k8 = (buf_set_byte(b, 32, 45) + buf_set_byte(b, 33, 108) + buf_set_byte(b, 34, 105) + buf_set_byte(b, 35, 110)) & 0 in
  let _k9 = (buf_set_byte(b, 36, 117) + buf_set_byte(b, 37, 120) + buf_set_byte(b, 38, 46) + buf_set_byte(b, 39, 101)) & 0 in
  let _k10 = (buf_set_byte(b, 40, 108) + buf_set_byte(b, 41, 102) + buf_set_byte(b, 42, 0)) & 0 in
  42 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5 + _k6 + _k7 + _k8 + _k9 + _k10) & 0);

effect(mmap)
fn lit_s3_b(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 110) + buf_set_byte(b, 1, 97) + buf_set_byte(b, 2, 116) + buf_set_byte(b, 3, 105)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 118) + buf_set_byte(b, 5, 101) + buf_set_byte(b, 6, 45) + buf_set_byte(b, 7, 114)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 101) + buf_set_byte(b, 9, 99) + buf_set_byte(b, 10, 111) + buf_set_byte(b, 11, 114)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 100) + buf_set_byte(b, 13, 45) + buf_set_byte(b, 14, 112) + buf_set_byte(b, 15, 114)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 111) + buf_set_byte(b, 17, 106) + buf_set_byte(b, 18, 101) + buf_set_byte(b, 19, 99)) & 0 in
  let _k5 = (buf_set_byte(b, 20, 116) + buf_set_byte(b, 21, 111) + buf_set_byte(b, 22, 114) + buf_set_byte(b, 23, 45)) & 0 in
  let _k6 = (buf_set_byte(b, 24, 108) + buf_set_byte(b, 25, 105) + buf_set_byte(b, 26, 110) + buf_set_byte(b, 27, 117)) & 0 in
  let _k7 = (buf_set_byte(b, 28, 120) + buf_set_byte(b, 29, 46) + buf_set_byte(b, 30, 101) + buf_set_byte(b, 31, 108)) & 0 in
  let _k8 = (buf_set_byte(b, 32, 102) + buf_set_byte(b, 33, 0)) & 0 in
  33 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5 + _k6 + _k7 + _k8) & 0);

effect(mmap)
fn lit_s4_b(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 110) + buf_set_byte(b, 1, 97) + buf_set_byte(b, 2, 116) + buf_set_byte(b, 3, 105)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 118) + buf_set_byte(b, 5, 101) + buf_set_byte(b, 6, 45) + buf_set_byte(b, 7, 114)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 101) + buf_set_byte(b, 9, 99) + buf_set_byte(b, 10, 111) + buf_set_byte(b, 11, 114)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 100) + buf_set_byte(b, 13, 45) + buf_set_byte(b, 14, 101) + buf_set_byte(b, 15, 109)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 105) + buf_set_byte(b, 17, 116) + buf_set_byte(b, 18, 116) + buf_set_byte(b, 19, 101)) & 0 in
  let _k5 = (buf_set_byte(b, 20, 114) + buf_set_byte(b, 21, 45) + buf_set_byte(b, 22, 108) + buf_set_byte(b, 23, 105)) & 0 in
  let _k6 = (buf_set_byte(b, 24, 110) + buf_set_byte(b, 25, 117) + buf_set_byte(b, 26, 120) + buf_set_byte(b, 27, 46)) & 0 in
  let _k7 = (buf_set_byte(b, 28, 101) + buf_set_byte(b, 29, 108) + buf_set_byte(b, 30, 102) + buf_set_byte(b, 31, 0)) & 0 in
  31 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5 + _k6 + _k7) & 0);

effect(mmap)
fn lit_s5_b(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 110) + buf_set_byte(b, 1, 97) + buf_set_byte(b, 2, 116) + buf_set_byte(b, 3, 105)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 118) + buf_set_byte(b, 5, 101) + buf_set_byte(b, 6, 45) + buf_set_byte(b, 7, 114)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 101) + buf_set_byte(b, 9, 99) + buf_set_byte(b, 10, 111) + buf_set_byte(b, 11, 114)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 100) + buf_set_byte(b, 13, 45) + buf_set_byte(b, 14, 101) + buf_set_byte(b, 15, 108)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 102) + buf_set_byte(b, 17, 45) + buf_set_byte(b, 18, 108) + buf_set_byte(b, 19, 105)) & 0 in
  let _k5 = (buf_set_byte(b, 20, 110) + buf_set_byte(b, 21, 107) + buf_set_byte(b, 22, 101) + buf_set_byte(b, 23, 114)) & 0 in
  let _k6 = (buf_set_byte(b, 24, 45) + buf_set_byte(b, 25, 108) + buf_set_byte(b, 26, 105) + buf_set_byte(b, 27, 110)) & 0 in
  let _k7 = (buf_set_byte(b, 28, 117) + buf_set_byte(b, 29, 120) + buf_set_byte(b, 30, 46) + buf_set_byte(b, 31, 101)) & 0 in
  let _k8 = (buf_set_byte(b, 32, 108) + buf_set_byte(b, 33, 102) + buf_set_byte(b, 34, 0)) & 0 in
  34 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5 + _k6 + _k7 + _k8) & 0);

effect(mmap)
fn lit_s1_sc(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 50) + buf_set_byte(b, 1, 0)) & 0 in
  1 + ((_k0) & 0);

effect(mmap)
fn lit_s2_sc(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 56) + buf_set_byte(b, 1, 0)) & 0 in
  1 + ((_k0) & 0);

effect(mmap)
fn lit_s3_sc(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 48) + buf_set_byte(b, 1, 0)) & 0 in
  1 + ((_k0) & 0);

effect(mmap)
fn lit_s1_g(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 49) + buf_set_byte(b, 1, 48) + buf_set_byte(b, 2, 52) + buf_set_byte(b, 3, 56)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 53) + buf_set_byte(b, 5, 55) + buf_set_byte(b, 6, 54) + buf_set_byte(b, 7, 44)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 53) + buf_set_byte(b, 9, 50) + buf_set_byte(b, 10, 52) + buf_set_byte(b, 11, 50)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 56) + buf_set_byte(b, 13, 56) + buf_set_byte(b, 14, 44) + buf_set_byte(b, 15, 48)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 0)) & 0 in
  16 + ((_k0 + _k1 + _k2 + _k3 + _k4) & 0);

effect(mmap)
fn lit_s3_g(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 49) + buf_set_byte(b, 1, 48) + buf_set_byte(b, 2, 52) + buf_set_byte(b, 3, 56)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 53) + buf_set_byte(b, 5, 55) + buf_set_byte(b, 6, 54) + buf_set_byte(b, 7, 44)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 55) + buf_set_byte(b, 9, 54) + buf_set_byte(b, 10, 48) + buf_set_byte(b, 11, 48)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 48) + buf_set_byte(b, 13, 48) + buf_set_byte(b, 14, 44) + buf_set_byte(b, 15, 48)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 0)) & 0 in
  16 + ((_k0 + _k1 + _k2 + _k3 + _k4) & 0);

effect(mmap)
fn lit_s4_g(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 50) + buf_set_byte(b, 1, 48) + buf_set_byte(b, 2, 57) + buf_set_byte(b, 3, 55)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 49) + buf_set_byte(b, 5, 53) + buf_set_byte(b, 6, 50) + buf_set_byte(b, 7, 44)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 49) + buf_set_byte(b, 9, 48) + buf_set_byte(b, 10, 52) + buf_set_byte(b, 11, 56)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 53) + buf_set_byte(b, 13, 55) + buf_set_byte(b, 14, 54) + buf_set_byte(b, 15, 44)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 48) + buf_set_byte(b, 17, 0)) & 0 in
  17 + ((_k0 + _k1 + _k2 + _k3 + _k4) & 0);

effect(mmap)
fn lit_s5_g(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 50) + buf_set_byte(b, 1, 48) + buf_set_byte(b, 2, 57) + buf_set_byte(b, 3, 55)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 49) + buf_set_byte(b, 5, 53) + buf_set_byte(b, 6, 50) + buf_set_byte(b, 7, 44)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 49) + buf_set_byte(b, 9, 56) + buf_set_byte(b, 10, 51) + buf_set_byte(b, 11, 53)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 48) + buf_set_byte(b, 13, 49) + buf_set_byte(b, 14, 54) + buf_set_byte(b, 15, 44)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 48) + buf_set_byte(b, 17, 0)) & 0 in
  17 + ((_k0 + _k1 + _k2 + _k3 + _k4) & 0);

effect(mmap)
fn lit_rv_tmp(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 46) + buf_set_byte(b, 1, 103) + buf_set_byte(b, 2, 115) + buf_set_byte(b, 3, 45)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 99) + buf_set_byte(b, 5, 97) + buf_set_byte(b, 6, 99) + buf_set_byte(b, 7, 104)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 101) + buf_set_byte(b, 9, 47) + buf_set_byte(b, 10, 46) + buf_set_byte(b, 11, 100)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 114) + buf_set_byte(b, 13, 105) + buf_set_byte(b, 14, 118) + buf_set_byte(b, 15, 101)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 114) + buf_set_byte(b, 17, 95) + buf_set_byte(b, 18, 114) + buf_set_byte(b, 19, 118)) & 0 in
  let _k5 = (buf_set_byte(b, 20, 46) + buf_set_byte(b, 21, 103) + buf_set_byte(b, 22, 115) + buf_set_byte(b, 23, 0)) & 0 in
  23 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5) & 0);

effect(mmap)
fn lit_rv_tmp2(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 47) + buf_set_byte(b, 1, 116) + buf_set_byte(b, 2, 109) + buf_set_byte(b, 3, 112)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 47) + buf_set_byte(b, 5, 46) + buf_set_byte(b, 6, 103) + buf_set_byte(b, 7, 115)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 95) + buf_set_byte(b, 9, 100) + buf_set_byte(b, 10, 114) + buf_set_byte(b, 11, 105)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 118) + buf_set_byte(b, 13, 101) + buf_set_byte(b, 14, 114) + buf_set_byte(b, 15, 95)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 114) + buf_set_byte(b, 17, 118) + buf_set_byte(b, 18, 46) + buf_set_byte(b, 19, 103)) & 0 in
  let _k5 = (buf_set_byte(b, 20, 115) + buf_set_byte(b, 21, 0)) & 0 in
  21 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5) & 0);

