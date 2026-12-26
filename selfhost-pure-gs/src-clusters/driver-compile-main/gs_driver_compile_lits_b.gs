// Pure-GS Unit 6 literal table (Part B of 3) — split from gs_driver_compile_main.gs
// Depends only on builtin buf_set_byte; zero libc, DET=true.

effect(mmap)
fn lit_rel_ef(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 115) + buf_set_byte(b, 1, 101) + buf_set_byte(b, 2, 108) + buf_set_byte(b, 3, 102)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 104) + buf_set_byte(b, 5, 111) + buf_set_byte(b, 6, 115) + buf_set_byte(b, 7, 116)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 45) + buf_set_byte(b, 9, 112) + buf_set_byte(b, 10, 117) + buf_set_byte(b, 11, 114)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 101) + buf_set_byte(b, 13, 45) + buf_set_byte(b, 14, 103) + buf_set_byte(b, 15, 115)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 47) + buf_set_byte(b, 17, 115) + buf_set_byte(b, 18, 114) + buf_set_byte(b, 19, 99)) & 0 in
  let _k5 = (buf_set_byte(b, 20, 45) + buf_set_byte(b, 21, 99) + buf_set_byte(b, 22, 108) + buf_set_byte(b, 23, 117)) & 0 in
  let _k6 = (buf_set_byte(b, 24, 115) + buf_set_byte(b, 25, 116) + buf_set_byte(b, 26, 101) + buf_set_byte(b, 27, 114)) & 0 in
  let _k7 = (buf_set_byte(b, 28, 115) + buf_set_byte(b, 29, 47) + buf_set_byte(b, 30, 100) + buf_set_byte(b, 31, 114)) & 0 in
  let _k8 = (buf_set_byte(b, 32, 105) + buf_set_byte(b, 33, 118) + buf_set_byte(b, 34, 101) + buf_set_byte(b, 35, 114)) & 0 in
  let _k9 = (buf_set_byte(b, 36, 45) + buf_set_byte(b, 37, 101) + buf_set_byte(b, 38, 102) + buf_set_byte(b, 39, 102)) & 0 in
  let _k10 = (buf_set_byte(b, 40, 101) + buf_set_byte(b, 41, 99) + buf_set_byte(b, 42, 116) + buf_set_byte(b, 43, 45)) & 0 in
  let _k11 = (buf_set_byte(b, 44, 118) + buf_set_byte(b, 45, 101) + buf_set_byte(b, 46, 114) + buf_set_byte(b, 47, 105)) & 0 in
  let _k12 = (buf_set_byte(b, 48, 102) + buf_set_byte(b, 49, 105) + buf_set_byte(b, 50, 101) + buf_set_byte(b, 51, 114)) & 0 in
  let _k13 = (buf_set_byte(b, 52, 47) + buf_set_byte(b, 53, 103) + buf_set_byte(b, 54, 115) + buf_set_byte(b, 55, 95)) & 0 in
  let _k14 = (buf_set_byte(b, 56, 100) + buf_set_byte(b, 57, 114) + buf_set_byte(b, 58, 105) + buf_set_byte(b, 59, 118)) & 0 in
  let _k15 = (buf_set_byte(b, 60, 101) + buf_set_byte(b, 61, 114) + buf_set_byte(b, 62, 95) + buf_set_byte(b, 63, 101)) & 0 in
  let _k16 = (buf_set_byte(b, 64, 102) + buf_set_byte(b, 65, 102) + buf_set_byte(b, 66, 101) + buf_set_byte(b, 67, 99)) & 0 in
  let _k17 = (buf_set_byte(b, 68, 116) + buf_set_byte(b, 69, 95) + buf_set_byte(b, 70, 118) + buf_set_byte(b, 71, 101)) & 0 in
  let _k18 = (buf_set_byte(b, 72, 114) + buf_set_byte(b, 73, 105) + buf_set_byte(b, 74, 102) + buf_set_byte(b, 75, 105)) & 0 in
  let _k19 = (buf_set_byte(b, 76, 101) + buf_set_byte(b, 77, 114) + buf_set_byte(b, 78, 46) + buf_set_byte(b, 79, 101)) & 0 in
  let _k20 = (buf_set_byte(b, 80, 108) + buf_set_byte(b, 81, 102) + buf_set_byte(b, 82, 0)) & 0 in
  82 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5 + _k6 + _k7 + _k8 + _k9 + _k10 + _k11 + _k12 + _k13 + _k14 + _k15 + _k16 + _k17 + _k18 + _k19 + _k20) & 0);

effect(mmap)
fn lit_rel_rv(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 115) + buf_set_byte(b, 1, 101) + buf_set_byte(b, 2, 108) + buf_set_byte(b, 3, 102)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 104) + buf_set_byte(b, 5, 111) + buf_set_byte(b, 6, 115) + buf_set_byte(b, 7, 116)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 45) + buf_set_byte(b, 9, 112) + buf_set_byte(b, 10, 117) + buf_set_byte(b, 11, 114)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 101) + buf_set_byte(b, 13, 45) + buf_set_byte(b, 14, 103) + buf_set_byte(b, 15, 115)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 47) + buf_set_byte(b, 17, 115) + buf_set_byte(b, 18, 114) + buf_set_byte(b, 19, 99)) & 0 in
  let _k5 = (buf_set_byte(b, 20, 45) + buf_set_byte(b, 21, 99) + buf_set_byte(b, 22, 108) + buf_set_byte(b, 23, 117)) & 0 in
  let _k6 = (buf_set_byte(b, 24, 115) + buf_set_byte(b, 25, 116) + buf_set_byte(b, 26, 101) + buf_set_byte(b, 27, 114)) & 0 in
  let _k7 = (buf_set_byte(b, 28, 115) + buf_set_byte(b, 29, 47) + buf_set_byte(b, 30, 100) + buf_set_byte(b, 31, 114)) & 0 in
  let _k8 = (buf_set_byte(b, 32, 105) + buf_set_byte(b, 33, 118) + buf_set_byte(b, 34, 101) + buf_set_byte(b, 35, 114)) & 0 in
  let _k9 = (buf_set_byte(b, 36, 45) + buf_set_byte(b, 37, 114) + buf_set_byte(b, 38, 101) + buf_set_byte(b, 39, 99)) & 0 in
  let _k10 = (buf_set_byte(b, 40, 111) + buf_set_byte(b, 41, 114) + buf_set_byte(b, 42, 100) + buf_set_byte(b, 43, 45)) & 0 in
  let _k11 = (buf_set_byte(b, 44, 118) + buf_set_byte(b, 45, 105) + buf_set_byte(b, 46, 101) + buf_set_byte(b, 47, 119)) & 0 in
  let _k12 = (buf_set_byte(b, 48, 47) + buf_set_byte(b, 49, 103) + buf_set_byte(b, 50, 115) + buf_set_byte(b, 51, 95)) & 0 in
  let _k13 = (buf_set_byte(b, 52, 100) + buf_set_byte(b, 53, 114) + buf_set_byte(b, 54, 105) + buf_set_byte(b, 55, 118)) & 0 in
  let _k14 = (buf_set_byte(b, 56, 101) + buf_set_byte(b, 57, 114) + buf_set_byte(b, 58, 95) + buf_set_byte(b, 59, 114)) & 0 in
  let _k15 = (buf_set_byte(b, 60, 101) + buf_set_byte(b, 61, 99) + buf_set_byte(b, 62, 111) + buf_set_byte(b, 63, 114)) & 0 in
  let _k16 = (buf_set_byte(b, 64, 100) + buf_set_byte(b, 65, 95) + buf_set_byte(b, 66, 118) + buf_set_byte(b, 67, 105)) & 0 in
  let _k17 = (buf_set_byte(b, 68, 101) + buf_set_byte(b, 69, 119) + buf_set_byte(b, 70, 46) + buf_set_byte(b, 71, 101)) & 0 in
  let _k18 = (buf_set_byte(b, 72, 108) + buf_set_byte(b, 73, 102) + buf_set_byte(b, 74, 0)) & 0 in
  74 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5 + _k6 + _k7 + _k8 + _k9 + _k10 + _k11 + _k12 + _k13 + _k14 + _k15 + _k16 + _k17 + _k18) & 0);

effect(mmap)
fn lit_def_core(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 47) + buf_set_byte(b, 1, 115) + buf_set_byte(b, 2, 114) + buf_set_byte(b, 3, 118)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 47) + buf_set_byte(b, 5, 112) + buf_set_byte(b, 6, 114) + buf_set_byte(b, 7, 111)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 106) + buf_set_byte(b, 9, 101) + buf_set_byte(b, 10, 99) + buf_set_byte(b, 11, 116)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 115) + buf_set_byte(b, 13, 47) + buf_set_byte(b, 14, 103) + buf_set_byte(b, 15, 115)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 45) + buf_set_byte(b, 17, 99) + buf_set_byte(b, 18, 111) + buf_set_byte(b, 19, 100)) & 0 in
  let _k5 = (buf_set_byte(b, 20, 101) + buf_set_byte(b, 21, 47) + buf_set_byte(b, 22, 115) + buf_set_byte(b, 23, 101)) & 0 in
  let _k6 = (buf_set_byte(b, 24, 108) + buf_set_byte(b, 25, 102) + buf_set_byte(b, 26, 104) + buf_set_byte(b, 27, 111)) & 0 in
  let _k7 = (buf_set_byte(b, 28, 115) + buf_set_byte(b, 29, 116) + buf_set_byte(b, 30, 45) + buf_set_byte(b, 31, 112)) & 0 in
  let _k8 = (buf_set_byte(b, 32, 117) + buf_set_byte(b, 33, 114) + buf_set_byte(b, 34, 101) + buf_set_byte(b, 35, 45)) & 0 in
  let _k9 = (buf_set_byte(b, 36, 103) + buf_set_byte(b, 37, 115) + buf_set_byte(b, 38, 47) + buf_set_byte(b, 39, 115)) & 0 in
  let _k10 = (buf_set_byte(b, 40, 114) + buf_set_byte(b, 41, 99) + buf_set_byte(b, 42, 45) + buf_set_byte(b, 43, 99)) & 0 in
  let _k11 = (buf_set_byte(b, 44, 108) + buf_set_byte(b, 45, 117) + buf_set_byte(b, 46, 115) + buf_set_byte(b, 47, 116)) & 0 in
  let _k12 = (buf_set_byte(b, 48, 101) + buf_set_byte(b, 49, 114) + buf_set_byte(b, 50, 115) + buf_set_byte(b, 51, 47)) & 0 in
  let _k13 = (buf_set_byte(b, 52, 100) + buf_set_byte(b, 53, 114) + buf_set_byte(b, 54, 105) + buf_set_byte(b, 55, 118)) & 0 in
  let _k14 = (buf_set_byte(b, 56, 101) + buf_set_byte(b, 57, 114) + buf_set_byte(b, 58, 45) + buf_set_byte(b, 59, 99)) & 0 in
  let _k15 = (buf_set_byte(b, 60, 111) + buf_set_byte(b, 61, 114) + buf_set_byte(b, 62, 101) + buf_set_byte(b, 63, 45)) & 0 in
  let _k16 = (buf_set_byte(b, 64, 99) + buf_set_byte(b, 65, 108) + buf_set_byte(b, 66, 105) + buf_set_byte(b, 67, 47)) & 0 in
  let _k17 = (buf_set_byte(b, 68, 103) + buf_set_byte(b, 69, 115) + buf_set_byte(b, 70, 95) + buf_set_byte(b, 71, 100)) & 0 in
  let _k18 = (buf_set_byte(b, 72, 114) + buf_set_byte(b, 73, 105) + buf_set_byte(b, 74, 118) + buf_set_byte(b, 75, 101)) & 0 in
  let _k19 = (buf_set_byte(b, 76, 114) + buf_set_byte(b, 77, 95) + buf_set_byte(b, 78, 99) + buf_set_byte(b, 79, 111)) & 0 in
  let _k20 = (buf_set_byte(b, 80, 114) + buf_set_byte(b, 81, 101) + buf_set_byte(b, 82, 95) + buf_set_byte(b, 83, 99)) & 0 in
  let _k21 = (buf_set_byte(b, 84, 108) + buf_set_byte(b, 85, 105) + buf_set_byte(b, 86, 46) + buf_set_byte(b, 87, 101)) & 0 in
  let _k22 = (buf_set_byte(b, 88, 108) + buf_set_byte(b, 89, 102) + buf_set_byte(b, 90, 0)) & 0 in
  90 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5 + _k6 + _k7 + _k8 + _k9 + _k10 + _k11 + _k12 + _k13 + _k14 + _k15 + _k16 + _k17 + _k18 + _k19 + _k20 + _k21 + _k22) & 0);

effect(mmap)
fn lit_def_bundler(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 47) + buf_set_byte(b, 1, 115) + buf_set_byte(b, 2, 114) + buf_set_byte(b, 3, 118)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 47) + buf_set_byte(b, 5, 112) + buf_set_byte(b, 6, 114) + buf_set_byte(b, 7, 111)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 106) + buf_set_byte(b, 9, 101) + buf_set_byte(b, 10, 99) + buf_set_byte(b, 11, 116)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 115) + buf_set_byte(b, 13, 47) + buf_set_byte(b, 14, 103) + buf_set_byte(b, 15, 115)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 45) + buf_set_byte(b, 17, 99) + buf_set_byte(b, 18, 111) + buf_set_byte(b, 19, 100)) & 0 in
  let _k5 = (buf_set_byte(b, 20, 101) + buf_set_byte(b, 21, 47) + buf_set_byte(b, 22, 115) + buf_set_byte(b, 23, 101)) & 0 in
  let _k6 = (buf_set_byte(b, 24, 108) + buf_set_byte(b, 25, 102) + buf_set_byte(b, 26, 104) + buf_set_byte(b, 27, 111)) & 0 in
  let _k7 = (buf_set_byte(b, 28, 115) + buf_set_byte(b, 29, 116) + buf_set_byte(b, 30, 45) + buf_set_byte(b, 31, 112)) & 0 in
  let _k8 = (buf_set_byte(b, 32, 117) + buf_set_byte(b, 33, 114) + buf_set_byte(b, 34, 101) + buf_set_byte(b, 35, 45)) & 0 in
  let _k9 = (buf_set_byte(b, 36, 103) + buf_set_byte(b, 37, 115) + buf_set_byte(b, 38, 47) + buf_set_byte(b, 39, 115)) & 0 in
  let _k10 = (buf_set_byte(b, 40, 114) + buf_set_byte(b, 41, 99) + buf_set_byte(b, 42, 45) + buf_set_byte(b, 43, 99)) & 0 in
  let _k11 = (buf_set_byte(b, 44, 108) + buf_set_byte(b, 45, 117) + buf_set_byte(b, 46, 115) + buf_set_byte(b, 47, 116)) & 0 in
  let _k12 = (buf_set_byte(b, 48, 101) + buf_set_byte(b, 49, 114) + buf_set_byte(b, 50, 115) + buf_set_byte(b, 51, 47)) & 0 in
  let _k13 = (buf_set_byte(b, 52, 100) + buf_set_byte(b, 53, 114) + buf_set_byte(b, 54, 105) + buf_set_byte(b, 55, 118)) & 0 in
  let _k14 = (buf_set_byte(b, 56, 101) + buf_set_byte(b, 57, 114) + buf_set_byte(b, 58, 45) + buf_set_byte(b, 59, 98)) & 0 in
  let _k15 = (buf_set_byte(b, 60, 117) + buf_set_byte(b, 61, 110) + buf_set_byte(b, 62, 100) + buf_set_byte(b, 63, 108)) & 0 in
  let _k16 = (buf_set_byte(b, 64, 101) + buf_set_byte(b, 65, 114) + buf_set_byte(b, 66, 47) + buf_set_byte(b, 67, 103)) & 0 in
  let _k17 = (buf_set_byte(b, 68, 115) + buf_set_byte(b, 69, 95) + buf_set_byte(b, 70, 100) + buf_set_byte(b, 71, 114)) & 0 in
  let _k18 = (buf_set_byte(b, 72, 105) + buf_set_byte(b, 73, 118) + buf_set_byte(b, 74, 101) + buf_set_byte(b, 75, 114)) & 0 in
  let _k19 = (buf_set_byte(b, 76, 95) + buf_set_byte(b, 77, 98) + buf_set_byte(b, 78, 117) + buf_set_byte(b, 79, 110)) & 0 in
  let _k20 = (buf_set_byte(b, 80, 100) + buf_set_byte(b, 81, 108) + buf_set_byte(b, 82, 101) + buf_set_byte(b, 83, 114)) & 0 in
  let _k21 = (buf_set_byte(b, 84, 46) + buf_set_byte(b, 85, 101) + buf_set_byte(b, 86, 108) + buf_set_byte(b, 87, 102)) & 0 in
  let _k22 = (buf_set_byte(b, 88, 0)) & 0 in
  88 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5 + _k6 + _k7 + _k8 + _k9 + _k10 + _k11 + _k12 + _k13 + _k14 + _k15 + _k16 + _k17 + _k18 + _k19 + _k20 + _k21 + _k22) & 0);

effect(mmap)
fn lit_def_sg(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 47) + buf_set_byte(b, 1, 115) + buf_set_byte(b, 2, 114) + buf_set_byte(b, 3, 118)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 47) + buf_set_byte(b, 5, 112) + buf_set_byte(b, 6, 114) + buf_set_byte(b, 7, 111)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 106) + buf_set_byte(b, 9, 101) + buf_set_byte(b, 10, 99) + buf_set_byte(b, 11, 116)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 115) + buf_set_byte(b, 13, 47) + buf_set_byte(b, 14, 103) + buf_set_byte(b, 15, 115)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 45) + buf_set_byte(b, 17, 99) + buf_set_byte(b, 18, 111) + buf_set_byte(b, 19, 100)) & 0 in
  let _k5 = (buf_set_byte(b, 20, 101) + buf_set_byte(b, 21, 47) + buf_set_byte(b, 22, 115) + buf_set_byte(b, 23, 101)) & 0 in
  let _k6 = (buf_set_byte(b, 24, 108) + buf_set_byte(b, 25, 102) + buf_set_byte(b, 26, 104) + buf_set_byte(b, 27, 111)) & 0 in
  let _k7 = (buf_set_byte(b, 28, 115) + buf_set_byte(b, 29, 116) + buf_set_byte(b, 30, 45) + buf_set_byte(b, 31, 112)) & 0 in
  let _k8 = (buf_set_byte(b, 32, 117) + buf_set_byte(b, 33, 114) + buf_set_byte(b, 34, 101) + buf_set_byte(b, 35, 45)) & 0 in
  let _k9 = (buf_set_byte(b, 36, 103) + buf_set_byte(b, 37, 115) + buf_set_byte(b, 38, 47) + buf_set_byte(b, 39, 115)) & 0 in
  let _k10 = (buf_set_byte(b, 40, 114) + buf_set_byte(b, 41, 99) + buf_set_byte(b, 42, 45) + buf_set_byte(b, 43, 99)) & 0 in
  let _k11 = (buf_set_byte(b, 44, 108) + buf_set_byte(b, 45, 117) + buf_set_byte(b, 46, 115) + buf_set_byte(b, 47, 116)) & 0 in
  let _k12 = (buf_set_byte(b, 48, 101) + buf_set_byte(b, 49, 114) + buf_set_byte(b, 50, 115) + buf_set_byte(b, 51, 47)) & 0 in
  let _k13 = (buf_set_byte(b, 52, 100) + buf_set_byte(b, 53, 114) + buf_set_byte(b, 54, 105) + buf_set_byte(b, 55, 118)) & 0 in
  let _k14 = (buf_set_byte(b, 56, 101) + buf_set_byte(b, 57, 114) + buf_set_byte(b, 58, 45) + buf_set_byte(b, 59, 115)) & 0 in
  let _k15 = (buf_set_byte(b, 60, 101) + buf_set_byte(b, 61, 109) + buf_set_byte(b, 62, 97) + buf_set_byte(b, 63, 110)) & 0 in
  let _k16 = (buf_set_byte(b, 64, 116) + buf_set_byte(b, 65, 105) + buf_set_byte(b, 66, 99) + buf_set_byte(b, 67, 45)) & 0 in
  let _k17 = (buf_set_byte(b, 68, 103) + buf_set_byte(b, 69, 114) + buf_set_byte(b, 70, 97) + buf_set_byte(b, 71, 112)) & 0 in
  let _k18 = (buf_set_byte(b, 72, 104) + buf_set_byte(b, 73, 45) + buf_set_byte(b, 74, 99) + buf_set_byte(b, 75, 108)) & 0 in
  let _k19 = (buf_set_byte(b, 76, 105) + buf_set_byte(b, 77, 47) + buf_set_byte(b, 78, 103) + buf_set_byte(b, 79, 115)) & 0 in
  let _k20 = (buf_set_byte(b, 80, 95) + buf_set_byte(b, 81, 100) + buf_set_byte(b, 82, 114) + buf_set_byte(b, 83, 105)) & 0 in
  let _k21 = (buf_set_byte(b, 84, 118) + buf_set_byte(b, 85, 101) + buf_set_byte(b, 86, 114) + buf_set_byte(b, 87, 95)) & 0 in
  let _k22 = (buf_set_byte(b, 88, 115) + buf_set_byte(b, 89, 101) + buf_set_byte(b, 90, 109) + buf_set_byte(b, 91, 97)) & 0 in
  let _k23 = (buf_set_byte(b, 92, 110) + buf_set_byte(b, 93, 116) + buf_set_byte(b, 94, 105) + buf_set_byte(b, 95, 99)) & 0 in
  let _k24 = (buf_set_byte(b, 96, 95) + buf_set_byte(b, 97, 103) + buf_set_byte(b, 98, 114) + buf_set_byte(b, 99, 97)) & 0 in
  let _k25 = (buf_set_byte(b, 100, 112) + buf_set_byte(b, 101, 104) + buf_set_byte(b, 102, 95) + buf_set_byte(b, 103, 99)) & 0 in
  let _k26 = (buf_set_byte(b, 104, 108) + buf_set_byte(b, 105, 105) + buf_set_byte(b, 106, 46) + buf_set_byte(b, 107, 101)) & 0 in
  let _k27 = (buf_set_byte(b, 108, 108) + buf_set_byte(b, 109, 102) + buf_set_byte(b, 110, 0)) & 0 in
  110 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5 + _k6 + _k7 + _k8 + _k9 + _k10 + _k11 + _k12 + _k13 + _k14 + _k15 + _k16 + _k17 + _k18 + _k19 + _k20 + _k21 + _k22 + _k23 + _k24 + _k25 + _k26 + _k27) & 0);

effect(mmap)
fn lit_def_ef(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 47) + buf_set_byte(b, 1, 115) + buf_set_byte(b, 2, 114) + buf_set_byte(b, 3, 118)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 47) + buf_set_byte(b, 5, 112) + buf_set_byte(b, 6, 114) + buf_set_byte(b, 7, 111)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 106) + buf_set_byte(b, 9, 101) + buf_set_byte(b, 10, 99) + buf_set_byte(b, 11, 116)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 115) + buf_set_byte(b, 13, 47) + buf_set_byte(b, 14, 103) + buf_set_byte(b, 15, 115)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 45) + buf_set_byte(b, 17, 99) + buf_set_byte(b, 18, 111) + buf_set_byte(b, 19, 100)) & 0 in
  let _k5 = (buf_set_byte(b, 20, 101) + buf_set_byte(b, 21, 47) + buf_set_byte(b, 22, 115) + buf_set_byte(b, 23, 101)) & 0 in
  let _k6 = (buf_set_byte(b, 24, 108) + buf_set_byte(b, 25, 102) + buf_set_byte(b, 26, 104) + buf_set_byte(b, 27, 111)) & 0 in
  let _k7 = (buf_set_byte(b, 28, 115) + buf_set_byte(b, 29, 116) + buf_set_byte(b, 30, 45) + buf_set_byte(b, 31, 112)) & 0 in
  let _k8 = (buf_set_byte(b, 32, 117) + buf_set_byte(b, 33, 114) + buf_set_byte(b, 34, 101) + buf_set_byte(b, 35, 45)) & 0 in
  let _k9 = (buf_set_byte(b, 36, 103) + buf_set_byte(b, 37, 115) + buf_set_byte(b, 38, 47) + buf_set_byte(b, 39, 115)) & 0 in
  let _k10 = (buf_set_byte(b, 40, 114) + buf_set_byte(b, 41, 99) + buf_set_byte(b, 42, 45) + buf_set_byte(b, 43, 99)) & 0 in
  let _k11 = (buf_set_byte(b, 44, 108) + buf_set_byte(b, 45, 117) + buf_set_byte(b, 46, 115) + buf_set_byte(b, 47, 116)) & 0 in
  let _k12 = (buf_set_byte(b, 48, 101) + buf_set_byte(b, 49, 114) + buf_set_byte(b, 50, 115) + buf_set_byte(b, 51, 47)) & 0 in
  let _k13 = (buf_set_byte(b, 52, 100) + buf_set_byte(b, 53, 114) + buf_set_byte(b, 54, 105) + buf_set_byte(b, 55, 118)) & 0 in
  let _k14 = (buf_set_byte(b, 56, 101) + buf_set_byte(b, 57, 114) + buf_set_byte(b, 58, 45) + buf_set_byte(b, 59, 101)) & 0 in
  let _k15 = (buf_set_byte(b, 60, 102) + buf_set_byte(b, 61, 102) + buf_set_byte(b, 62, 101) + buf_set_byte(b, 63, 99)) & 0 in
  let _k16 = (buf_set_byte(b, 64, 116) + buf_set_byte(b, 65, 45) + buf_set_byte(b, 66, 118) + buf_set_byte(b, 67, 101)) & 0 in
  let _k17 = (buf_set_byte(b, 68, 114) + buf_set_byte(b, 69, 105) + buf_set_byte(b, 70, 102) + buf_set_byte(b, 71, 105)) & 0 in
  let _k18 = (buf_set_byte(b, 72, 101) + buf_set_byte(b, 73, 114) + buf_set_byte(b, 74, 47) + buf_set_byte(b, 75, 103)) & 0 in
  let _k19 = (buf_set_byte(b, 76, 115) + buf_set_byte(b, 77, 95) + buf_set_byte(b, 78, 100) + buf_set_byte(b, 79, 114)) & 0 in
  let _k20 = (buf_set_byte(b, 80, 105) + buf_set_byte(b, 81, 118) + buf_set_byte(b, 82, 101) + buf_set_byte(b, 83, 114)) & 0 in
  let _k21 = (buf_set_byte(b, 84, 95) + buf_set_byte(b, 85, 101) + buf_set_byte(b, 86, 102) + buf_set_byte(b, 87, 102)) & 0 in
  let _k22 = (buf_set_byte(b, 88, 101) + buf_set_byte(b, 89, 99) + buf_set_byte(b, 90, 116) + buf_set_byte(b, 91, 95)) & 0 in
  let _k23 = (buf_set_byte(b, 92, 118) + buf_set_byte(b, 93, 101) + buf_set_byte(b, 94, 114) + buf_set_byte(b, 95, 105)) & 0 in
  let _k24 = (buf_set_byte(b, 96, 102) + buf_set_byte(b, 97, 105) + buf_set_byte(b, 98, 101) + buf_set_byte(b, 99, 114)) & 0 in
  let _k25 = (buf_set_byte(b, 100, 46) + buf_set_byte(b, 101, 101) + buf_set_byte(b, 102, 108) + buf_set_byte(b, 103, 102)) & 0 in
  let _k26 = (buf_set_byte(b, 104, 0)) & 0 in
  104 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5 + _k6 + _k7 + _k8 + _k9 + _k10 + _k11 + _k12 + _k13 + _k14 + _k15 + _k16 + _k17 + _k18 + _k19 + _k20 + _k21 + _k22 + _k23 + _k24 + _k25 + _k26) & 0);

effect(mmap)
fn lit_def_rv(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 47) + buf_set_byte(b, 1, 115) + buf_set_byte(b, 2, 114) + buf_set_byte(b, 3, 118)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 47) + buf_set_byte(b, 5, 112) + buf_set_byte(b, 6, 114) + buf_set_byte(b, 7, 111)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 106) + buf_set_byte(b, 9, 101) + buf_set_byte(b, 10, 99) + buf_set_byte(b, 11, 116)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 115) + buf_set_byte(b, 13, 47) + buf_set_byte(b, 14, 103) + buf_set_byte(b, 15, 115)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 45) + buf_set_byte(b, 17, 99) + buf_set_byte(b, 18, 111) + buf_set_byte(b, 19, 100)) & 0 in
  let _k5 = (buf_set_byte(b, 20, 101) + buf_set_byte(b, 21, 47) + buf_set_byte(b, 22, 115) + buf_set_byte(b, 23, 101)) & 0 in
  let _k6 = (buf_set_byte(b, 24, 108) + buf_set_byte(b, 25, 102) + buf_set_byte(b, 26, 104) + buf_set_byte(b, 27, 111)) & 0 in
  let _k7 = (buf_set_byte(b, 28, 115) + buf_set_byte(b, 29, 116) + buf_set_byte(b, 30, 45) + buf_set_byte(b, 31, 112)) & 0 in
  let _k8 = (buf_set_byte(b, 32, 117) + buf_set_byte(b, 33, 114) + buf_set_byte(b, 34, 101) + buf_set_byte(b, 35, 45)) & 0 in
  let _k9 = (buf_set_byte(b, 36, 103) + buf_set_byte(b, 37, 115) + buf_set_byte(b, 38, 47) + buf_set_byte(b, 39, 115)) & 0 in
  let _k10 = (buf_set_byte(b, 40, 114) + buf_set_byte(b, 41, 99) + buf_set_byte(b, 42, 45) + buf_set_byte(b, 43, 99)) & 0 in
  let _k11 = (buf_set_byte(b, 44, 108) + buf_set_byte(b, 45, 117) + buf_set_byte(b, 46, 115) + buf_set_byte(b, 47, 116)) & 0 in
  let _k12 = (buf_set_byte(b, 48, 101) + buf_set_byte(b, 49, 114) + buf_set_byte(b, 50, 115) + buf_set_byte(b, 51, 47)) & 0 in
  let _k13 = (buf_set_byte(b, 52, 100) + buf_set_byte(b, 53, 114) + buf_set_byte(b, 54, 105) + buf_set_byte(b, 55, 118)) & 0 in
  let _k14 = (buf_set_byte(b, 56, 101) + buf_set_byte(b, 57, 114) + buf_set_byte(b, 58, 45) + buf_set_byte(b, 59, 114)) & 0 in
  let _k15 = (buf_set_byte(b, 60, 101) + buf_set_byte(b, 61, 99) + buf_set_byte(b, 62, 111) + buf_set_byte(b, 63, 114)) & 0 in
  let _k16 = (buf_set_byte(b, 64, 100) + buf_set_byte(b, 65, 45) + buf_set_byte(b, 66, 118) + buf_set_byte(b, 67, 105)) & 0 in
  let _k17 = (buf_set_byte(b, 68, 101) + buf_set_byte(b, 69, 119) + buf_set_byte(b, 70, 47) + buf_set_byte(b, 71, 103)) & 0 in
  let _k18 = (buf_set_byte(b, 72, 115) + buf_set_byte(b, 73, 95) + buf_set_byte(b, 74, 100) + buf_set_byte(b, 75, 114)) & 0 in
  let _k19 = (buf_set_byte(b, 76, 105) + buf_set_byte(b, 77, 118) + buf_set_byte(b, 78, 101) + buf_set_byte(b, 79, 114)) & 0 in
  let _k20 = (buf_set_byte(b, 80, 95) + buf_set_byte(b, 81, 114) + buf_set_byte(b, 82, 101) + buf_set_byte(b, 83, 99)) & 0 in
  let _k21 = (buf_set_byte(b, 84, 111) + buf_set_byte(b, 85, 114) + buf_set_byte(b, 86, 100) + buf_set_byte(b, 87, 95)) & 0 in
  let _k22 = (buf_set_byte(b, 88, 118) + buf_set_byte(b, 89, 105) + buf_set_byte(b, 90, 101) + buf_set_byte(b, 91, 119)) & 0 in
  let _k23 = (buf_set_byte(b, 92, 46) + buf_set_byte(b, 93, 101) + buf_set_byte(b, 94, 108) + buf_set_byte(b, 95, 102)) & 0 in
  let _k24 = (buf_set_byte(b, 96, 0)) & 0 in
  96 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5 + _k6 + _k7 + _k8 + _k9 + _k10 + _k11 + _k12 + _k13 + _k14 + _k15 + _k16 + _k17 + _k18 + _k19 + _k20 + _k21 + _k22 + _k23 + _k24) & 0);

effect(mmap)
fn lit_env_lnch(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 71) + buf_set_byte(b, 1, 83) + buf_set_byte(b, 2, 95) + buf_set_byte(b, 3, 76)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 65) + buf_set_byte(b, 5, 85) + buf_set_byte(b, 6, 78) + buf_set_byte(b, 7, 67)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 72) + buf_set_byte(b, 9, 69) + buf_set_byte(b, 10, 82) + buf_set_byte(b, 11, 95)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 80) + buf_set_byte(b, 13, 65) + buf_set_byte(b, 14, 84) + buf_set_byte(b, 15, 72)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 0)) & 0 in
  16 + ((_k0 + _k1 + _k2 + _k3 + _k4) & 0);

effect(mmap)
fn lit_env_gd(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 71) + buf_set_byte(b, 1, 83) + buf_set_byte(b, 2, 95) + buf_set_byte(b, 3, 83)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 69) + buf_set_byte(b, 5, 76) + buf_set_byte(b, 6, 70) + buf_set_byte(b, 7, 72)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 79) + buf_set_byte(b, 9, 83) + buf_set_byte(b, 10, 84) + buf_set_byte(b, 11, 95)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 71) + buf_set_byte(b, 13, 69) + buf_set_byte(b, 14, 78) + buf_set_byte(b, 15, 95)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 68) + buf_set_byte(b, 17, 73) + buf_set_byte(b, 18, 82) + buf_set_byte(b, 19, 0)) & 0 in
  19 + ((_k0 + _k1 + _k2 + _k3 + _k4) & 0);

effect(mmap)
fn lit_env_nofast(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 71) + buf_set_byte(b, 1, 83) + buf_set_byte(b, 2, 95) + buf_set_byte(b, 3, 78)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 79) + buf_set_byte(b, 5, 95) + buf_set_byte(b, 6, 70) + buf_set_byte(b, 7, 65)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 83) + buf_set_byte(b, 9, 84) + buf_set_byte(b, 10, 95) + buf_set_byte(b, 11, 76)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 65) + buf_set_byte(b, 13, 85) + buf_set_byte(b, 14, 78) + buf_set_byte(b, 15, 67)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 72) + buf_set_byte(b, 17, 69) + buf_set_byte(b, 18, 82) + buf_set_byte(b, 19, 0)) & 0 in
  19 + ((_k0 + _k1 + _k2 + _k3 + _k4) & 0);

effect(mmap)
fn lit_env_gd_pfx(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 71) + buf_set_byte(b, 1, 83) + buf_set_byte(b, 2, 95) + buf_set_byte(b, 3, 83)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 69) + buf_set_byte(b, 5, 76) + buf_set_byte(b, 6, 70) + buf_set_byte(b, 7, 72)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 79) + buf_set_byte(b, 9, 83) + buf_set_byte(b, 10, 84) + buf_set_byte(b, 11, 95)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 71) + buf_set_byte(b, 13, 69) + buf_set_byte(b, 14, 78) + buf_set_byte(b, 15, 95)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 68) + buf_set_byte(b, 17, 73) + buf_set_byte(b, 18, 82) + buf_set_byte(b, 19, 61)) & 0 in
  let _k5 = (buf_set_byte(b, 20, 0)) & 0 in
  20 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5) & 0);

effect(mmap)
fn lit_env_path(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 80) + buf_set_byte(b, 1, 65) + buf_set_byte(b, 2, 84) + buf_set_byte(b, 3, 72)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 61) + buf_set_byte(b, 5, 0)) & 0 in
  5 + ((_k0 + _k1) & 0);

effect(mmap)
fn lit_cmd_verify(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 45) + buf_set_byte(b, 1, 45) + buf_set_byte(b, 2, 118) + buf_set_byte(b, 3, 101)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 114) + buf_set_byte(b, 5, 105) + buf_set_byte(b, 6, 102) + buf_set_byte(b, 7, 121)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 45) + buf_set_byte(b, 9, 115) + buf_set_byte(b, 10, 116) + buf_set_byte(b, 11, 97)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 99) + buf_set_byte(b, 13, 107) + buf_set_byte(b, 14, 0)) & 0 in
  14 + ((_k0 + _k1 + _k2 + _k3) & 0);

effect(mmap)
fn lit_cmd_json(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 45) + buf_set_byte(b, 1, 45) + buf_set_byte(b, 2, 106) + buf_set_byte(b, 3, 115)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 111) + buf_set_byte(b, 5, 110) + buf_set_byte(b, 6, 0)) & 0 in
  6 + ((_k0 + _k1) & 0);

effect(mmap)
fn lit_cmd_fixed(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 45) + buf_set_byte(b, 1, 45) + buf_set_byte(b, 2, 102) + buf_set_byte(b, 3, 105)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 120) + buf_set_byte(b, 5, 101) + buf_set_byte(b, 6, 100) + buf_set_byte(b, 7, 45)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 112) + buf_set_byte(b, 9, 111) + buf_set_byte(b, 10, 105) + buf_set_byte(b, 11, 110)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 116) + buf_set_byte(b, 13, 0)) & 0 in
  13 + ((_k0 + _k1 + _k2 + _k3) & 0);

effect(mmap)
fn lit_cmd_doctor(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 45) + buf_set_byte(b, 1, 45) + buf_set_byte(b, 2, 100) + buf_set_byte(b, 3, 111)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 99) + buf_set_byte(b, 5, 116) + buf_set_byte(b, 6, 111) + buf_set_byte(b, 7, 114)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 0)) & 0 in
  8 + ((_k0 + _k1 + _k2) & 0);

effect(mmap)
fn lit_cmd_bootstrap(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 45) + buf_set_byte(b, 1, 45) + buf_set_byte(b, 2, 98) + buf_set_byte(b, 3, 111)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 111) + buf_set_byte(b, 5, 116) + buf_set_byte(b, 6, 115) + buf_set_byte(b, 7, 116)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 114) + buf_set_byte(b, 9, 97) + buf_set_byte(b, 10, 112) + buf_set_byte(b, 11, 0)) & 0 in
  11 + ((_k0 + _k1 + _k2) & 0);

effect(mmap)
fn lit_cmd_ldeps(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 45) + buf_set_byte(b, 1, 45) + buf_set_byte(b, 2, 108) + buf_set_byte(b, 3, 105)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 115) + buf_set_byte(b, 5, 116) + buf_set_byte(b, 6, 45) + buf_set_byte(b, 7, 100)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 101) + buf_set_byte(b, 9, 112) + buf_set_byte(b, 10, 115) + buf_set_byte(b, 11, 0)) & 0 in
  11 + ((_k0 + _k1 + _k2) & 0);

effect(mmap)
fn lit_cmd_compile(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 45) + buf_set_byte(b, 1, 45) + buf_set_byte(b, 2, 99) + buf_set_byte(b, 3, 111)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 109) + buf_set_byte(b, 5, 112) + buf_set_byte(b, 6, 105) + buf_set_byte(b, 7, 108)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 101) + buf_set_byte(b, 9, 0)) & 0 in
  9 + ((_k0 + _k1 + _k2) & 0);

effect(mmap)
fn lit_cmd_detcompile(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 45) + buf_set_byte(b, 1, 45) + buf_set_byte(b, 2, 100) + buf_set_byte(b, 3, 101)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 116) + buf_set_byte(b, 5, 45) + buf_set_byte(b, 6, 99) + buf_set_byte(b, 7, 111)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 109) + buf_set_byte(b, 9, 112) + buf_set_byte(b, 10, 105) + buf_set_byte(b, 11, 108)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 101) + buf_set_byte(b, 13, 0)) & 0 in
  13 + ((_k0 + _k1 + _k2 + _k3) & 0);

effect(mmap)
fn lit_cmd_build(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 98) + buf_set_byte(b, 1, 117) + buf_set_byte(b, 2, 105) + buf_set_byte(b, 3, 108)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 100) + buf_set_byte(b, 5, 0)) & 0 in
  5 + ((_k0 + _k1) & 0);

effect(mmap)
fn lit_cmd_run(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 114) + buf_set_byte(b, 1, 117) + buf_set_byte(b, 2, 110) + buf_set_byte(b, 3, 0)) & 0 in
  3 + ((_k0) & 0);

effect(mmap)
fn lit_cmd_test(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 116) + buf_set_byte(b, 1, 101) + buf_set_byte(b, 2, 115) + buf_set_byte(b, 3, 116)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 0)) & 0 in
  4 + ((_k0 + _k1) & 0);

effect(mmap)
fn lit_cmd_query(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 113) + buf_set_byte(b, 1, 117) + buf_set_byte(b, 2, 101) + buf_set_byte(b, 3, 114)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 121) + buf_set_byte(b, 5, 0)) & 0 in
  5 + ((_k0 + _k1) & 0);

effect(mmap)
fn lit_cmd_qflag(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 45) + buf_set_byte(b, 1, 45) + buf_set_byte(b, 2, 113) + buf_set_byte(b, 3, 117)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 101) + buf_set_byte(b, 5, 114) + buf_set_byte(b, 6, 121) + buf_set_byte(b, 7, 0)) & 0 in
  7 + ((_k0 + _k1) & 0);

effect(mmap)
fn lit_cmd_patch(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 112) + buf_set_byte(b, 1, 97) + buf_set_byte(b, 2, 116) + buf_set_byte(b, 3, 99)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 104) + buf_set_byte(b, 5, 0)) & 0 in
  5 + ((_k0 + _k1) & 0);

effect(mmap)
fn lit_cmd_pflag(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 45) + buf_set_byte(b, 1, 45) + buf_set_byte(b, 2, 112) + buf_set_byte(b, 3, 97)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 116) + buf_set_byte(b, 5, 99) + buf_set_byte(b, 6, 104) + buf_set_byte(b, 7, 0)) & 0 in
  7 + ((_k0 + _k1) & 0);

effect(mmap)
fn lit_cmd_dedup(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 100) + buf_set_byte(b, 1, 101) + buf_set_byte(b, 2, 100) + buf_set_byte(b, 3, 117)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 112) + buf_set_byte(b, 5, 0)) & 0 in
  5 + ((_k0 + _k1) & 0);

effect(mmap)
fn lit_cmd_dflag(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 45) + buf_set_byte(b, 1, 45) + buf_set_byte(b, 2, 100) + buf_set_byte(b, 3, 101)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 100) + buf_set_byte(b, 5, 117) + buf_set_byte(b, 6, 112) + buf_set_byte(b, 7, 0)) & 0 in
  7 + ((_k0 + _k1) & 0);

effect(mmap)
fn lit_cmd_sha(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 45) + buf_set_byte(b, 1, 45) + buf_set_byte(b, 2, 115) + buf_set_byte(b, 3, 104)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 97) + buf_set_byte(b, 5, 50) + buf_set_byte(b, 6, 53) + buf_set_byte(b, 7, 54)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 0)) & 0 in
  8 + ((_k0 + _k1 + _k2) & 0);

effect(mmap)
fn lit_cmd_elf(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 45) + buf_set_byte(b, 1, 45) + buf_set_byte(b, 2, 99) + buf_set_byte(b, 3, 104)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 101) + buf_set_byte(b, 5, 99) + buf_set_byte(b, 6, 107) + buf_set_byte(b, 7, 45)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 101) + buf_set_byte(b, 9, 108) + buf_set_byte(b, 10, 102) + buf_set_byte(b, 11, 54)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 52) + buf_set_byte(b, 13, 0)) & 0 in
  13 + ((_k0 + _k1 + _k2 + _k3) & 0);

effect(mmap)
fn lit_cmd_ver(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 45) + buf_set_byte(b, 1, 45) + buf_set_byte(b, 2, 118) + buf_set_byte(b, 3, 101)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 114) + buf_set_byte(b, 5, 115) + buf_set_byte(b, 6, 105) + buf_set_byte(b, 7, 111)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 110) + buf_set_byte(b, 9, 0)) & 0 in
  9 + ((_k0 + _k1 + _k2) & 0);

effect(mmap)
fn lit_cmd_vshort(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 45) + buf_set_byte(b, 1, 86) + buf_set_byte(b, 2, 0)) & 0 in
  2 + ((_k0) & 0);

effect(mmap)
fn lit_cmd_help(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 45) + buf_set_byte(b, 1, 45) + buf_set_byte(b, 2, 104) + buf_set_byte(b, 3, 101)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 108) + buf_set_byte(b, 5, 112) + buf_set_byte(b, 6, 0)) & 0 in
  6 + ((_k0 + _k1) & 0);

effect(mmap)
fn lit_cmd_hshort(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 45) + buf_set_byte(b, 1, 104) + buf_set_byte(b, 2, 0)) & 0 in
  2 + ((_k0) & 0);

effect(mmap)
fn lit_f_ordinal(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 45) + buf_set_byte(b, 1, 45) + buf_set_byte(b, 2, 111) + buf_set_byte(b, 3, 114)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 100) + buf_set_byte(b, 5, 105) + buf_set_byte(b, 6, 110) + buf_set_byte(b, 7, 97)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 108) + buf_set_byte(b, 9, 0)) & 0 in
  9 + ((_k0 + _k1 + _k2) & 0);

effect(mmap)
fn lit_f_regions(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 45) + buf_set_byte(b, 1, 45) + buf_set_byte(b, 2, 114) + buf_set_byte(b, 3, 101)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 103) + buf_set_byte(b, 5, 105) + buf_set_byte(b, 6, 111) + buf_set_byte(b, 7, 110)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 115) + buf_set_byte(b, 9, 0)) & 0 in
  9 + ((_k0 + _k1 + _k2) & 0);

effect(mmap)
fn lit_f_scalars(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 45) + buf_set_byte(b, 1, 45) + buf_set_byte(b, 2, 115) + buf_set_byte(b, 3, 99)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 97) + buf_set_byte(b, 5, 108) + buf_set_byte(b, 6, 97) + buf_set_byte(b, 7, 114)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 115) + buf_set_byte(b, 9, 0)) & 0 in
  9 + ((_k0 + _k1 + _k2) & 0);

effect(mmap)
fn lit_f_boolmask(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 45) + buf_set_byte(b, 1, 45) + buf_set_byte(b, 2, 98) + buf_set_byte(b, 3, 111)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 111) + buf_set_byte(b, 5, 108) + buf_set_byte(b, 6, 45) + buf_set_byte(b, 7, 109)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 97) + buf_set_byte(b, 9, 115) + buf_set_byte(b, 10, 107) + buf_set_byte(b, 11, 0)) & 0 in
  11 + ((_k0 + _k1 + _k2) & 0);

effect(mmap)
fn lit_f_geo(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 45) + buf_set_byte(b, 1, 45) + buf_set_byte(b, 2, 103) + buf_set_byte(b, 3, 101)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 111) + buf_set_byte(b, 5, 0)) & 0 in
  5 + ((_k0 + _k1) & 0);

effect(mmap)
fn lit_f_sres(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 45) + buf_set_byte(b, 1, 45) + buf_set_byte(b, 2, 115) + buf_set_byte(b, 3, 99)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 97) + buf_set_byte(b, 5, 108) + buf_set_byte(b, 6, 97) + buf_set_byte(b, 7, 114)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 45) + buf_set_byte(b, 9, 114) + buf_set_byte(b, 10, 101) + buf_set_byte(b, 11, 115)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 117) + buf_set_byte(b, 13, 108) + buf_set_byte(b, 14, 116) + buf_set_byte(b, 15, 0)) & 0 in
  15 + ((_k0 + _k1 + _k2 + _k3) & 0);

effect(mmap)
fn lit_f_rres(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 45) + buf_set_byte(b, 1, 45) + buf_set_byte(b, 2, 114) + buf_set_byte(b, 3, 101)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 103) + buf_set_byte(b, 5, 105) + buf_set_byte(b, 6, 111) + buf_set_byte(b, 7, 110)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 45) + buf_set_byte(b, 9, 114) + buf_set_byte(b, 10, 101) + buf_set_byte(b, 11, 115)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 117) + buf_set_byte(b, 13, 108) + buf_set_byte(b, 14, 116) + buf_set_byte(b, 15, 0)) & 0 in
  15 + ((_k0 + _k1 + _k2 + _k3) & 0);

effect(mmap)
fn lit_f_zown(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 45) + buf_set_byte(b, 1, 45) + buf_set_byte(b, 2, 122) + buf_set_byte(b, 3, 101)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 114) + buf_set_byte(b, 5, 111) + buf_set_byte(b, 6, 45) + buf_set_byte(b, 7, 111)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 119) + buf_set_byte(b, 9, 110) + buf_set_byte(b, 10, 101) + buf_set_byte(b, 11, 100)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 0)) & 0 in
  12 + ((_k0 + _k1 + _k2 + _k3) & 0);

effect(mmap)
fn lit_f_noiso(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 45) + buf_set_byte(b, 1, 45) + buf_set_byte(b, 2, 110) + buf_set_byte(b, 3, 111)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 45) + buf_set_byte(b, 5, 105) + buf_set_byte(b, 6, 115) + buf_set_byte(b, 7, 111)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 108) + buf_set_byte(b, 9, 97) + buf_set_byte(b, 10, 116) + buf_set_byte(b, 11, 101)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 0)) & 0 in
  12 + ((_k0 + _k1 + _k2 + _k3) & 0);

effect(mmap)
fn lit_f_cli(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 45) + buf_set_byte(b, 1, 45) + buf_set_byte(b, 2, 99) + buf_set_byte(b, 3, 108)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 105) + buf_set_byte(b, 5, 0)) & 0 in
  5 + ((_k0 + _k1) & 0);

effect(mmap)
fn lit_f_wrpc(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 45) + buf_set_byte(b, 1, 45) + buf_set_byte(b, 2, 119) + buf_set_byte(b, 3, 105)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 100) + buf_set_byte(b, 5, 101) + buf_set_byte(b, 6, 45) + buf_set_byte(b, 7, 114)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 112) + buf_set_byte(b, 9, 99) + buf_set_byte(b, 10, 0)) & 0 in
  10 + ((_k0 + _k1 + _k2) & 0);

effect(mmap)
fn lit_f_fsdir(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 45) + buf_set_byte(b, 1, 45) + buf_set_byte(b, 2, 115) + buf_set_byte(b, 3, 121)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 115) + buf_set_byte(b, 5, 45) + buf_set_byte(b, 6, 102) + buf_set_byte(b, 7, 115)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 45) + buf_set_byte(b, 9, 100) + buf_set_byte(b, 10, 105) + buf_set_byte(b, 11, 114)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 0)) & 0 in
  12 + ((_k0 + _k1 + _k2 + _k3) & 0);

effect(mmap)
fn lit_f_crypto(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 45) + buf_set_byte(b, 1, 45) + buf_set_byte(b, 2, 115) + buf_set_byte(b, 3, 121)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 115) + buf_set_byte(b, 5, 45) + buf_set_byte(b, 6, 99) + buf_set_byte(b, 7, 114)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 121) + buf_set_byte(b, 9, 112) + buf_set_byte(b, 10, 116) + buf_set_byte(b, 11, 111)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 0)) & 0 in
  12 + ((_k0 + _k1 + _k2 + _k3) & 0);

effect(mmap)
fn lit_f_bpf(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 45) + buf_set_byte(b, 1, 45) + buf_set_byte(b, 2, 101) + buf_set_byte(b, 3, 109)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 105) + buf_set_byte(b, 5, 116) + buf_set_byte(b, 6, 45) + buf_set_byte(b, 7, 98)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 112) + buf_set_byte(b, 9, 102) + buf_set_byte(b, 10, 45) + buf_set_byte(b, 11, 105)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 110) + buf_set_byte(b, 13, 102) + buf_set_byte(b, 14, 111) + buf_set_byte(b, 15, 0)) & 0 in
  15 + ((_k0 + _k1 + _k2 + _k3) & 0);

effect(mmap)
fn lit_f_noimp(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 45) + buf_set_byte(b, 1, 45) + buf_set_byte(b, 2, 110) + buf_set_byte(b, 3, 111)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 45) + buf_set_byte(b, 5, 105) + buf_set_byte(b, 6, 109) + buf_set_byte(b, 7, 112)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 111) + buf_set_byte(b, 9, 114) + buf_set_byte(b, 10, 116) + buf_set_byte(b, 11, 115)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 0)) & 0 in
  12 + ((_k0 + _k1 + _k2 + _k3) & 0);

effect(mmap)
fn lit_f_gendir(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 45) + buf_set_byte(b, 1, 45) + buf_set_byte(b, 2, 103) + buf_set_byte(b, 3, 101)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 110) + buf_set_byte(b, 5, 45) + buf_set_byte(b, 6, 100) + buf_set_byte(b, 7, 105)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 114) + buf_set_byte(b, 9, 0)) & 0 in
  9 + ((_k0 + _k1 + _k2) & 0);

effect(mmap)
fn lit_f_leggen(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 45) + buf_set_byte(b, 1, 45) + buf_set_byte(b, 2, 108) + buf_set_byte(b, 3, 101)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 103) + buf_set_byte(b, 5, 97) + buf_set_byte(b, 6, 99) + buf_set_byte(b, 7, 121)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 45) + buf_set_byte(b, 9, 103) + buf_set_byte(b, 10, 101) + buf_set_byte(b, 11, 110)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 0)) & 0 in
  12 + ((_k0 + _k1 + _k2 + _k3) & 0);

effect(mmap)
fn lit_f_dep(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 45) + buf_set_byte(b, 1, 45) + buf_set_byte(b, 2, 100) + buf_set_byte(b, 3, 101)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 112) + buf_set_byte(b, 5, 0)) & 0 in
  5 + ((_k0 + _k1) & 0);

effect(mmap)
fn lit_f_effmask(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 45) + buf_set_byte(b, 1, 45) + buf_set_byte(b, 2, 101) + buf_set_byte(b, 3, 102)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 102) + buf_set_byte(b, 5, 101) + buf_set_byte(b, 6, 99) + buf_set_byte(b, 7, 116)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 45) + buf_set_byte(b, 9, 109) + buf_set_byte(b, 10, 97) + buf_set_byte(b, 11, 115)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 107) + buf_set_byte(b, 13, 0)) & 0 in
  13 + ((_k0 + _k1 + _k2 + _k3) & 0);

effect(mmap)
fn lit_f_chk_eff(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 45) + buf_set_byte(b, 1, 45) + buf_set_byte(b, 2, 99) + buf_set_byte(b, 3, 104)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 101) + buf_set_byte(b, 5, 99) + buf_set_byte(b, 6, 107) + buf_set_byte(b, 7, 45)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 101) + buf_set_byte(b, 9, 102) + buf_set_byte(b, 10, 102) + buf_set_byte(b, 11, 101)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 99) + buf_set_byte(b, 13, 116) + buf_set_byte(b, 14, 115) + buf_set_byte(b, 15, 0)) & 0 in
  15 + ((_k0 + _k1 + _k2 + _k3) & 0);

effect(mmap)
fn lit_f_bpf_info(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 45) + buf_set_byte(b, 1, 45) + buf_set_byte(b, 2, 98) + buf_set_byte(b, 3, 112)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 102) + buf_set_byte(b, 5, 45) + buf_set_byte(b, 6, 105) + buf_set_byte(b, 7, 110)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 102) + buf_set_byte(b, 9, 111) + buf_set_byte(b, 10, 0)) & 0 in
  10 + ((_k0 + _k1 + _k2) & 0);

effect(mmap)
fn lit_f_lower(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 45) + buf_set_byte(b, 1, 45) + buf_set_byte(b, 2, 108) + buf_set_byte(b, 3, 111)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 119) + buf_set_byte(b, 5, 101) + buf_set_byte(b, 6, 114) + buf_set_byte(b, 7, 0)) & 0 in
  7 + ((_k0 + _k1) & 0);

effect(mmap)
fn lit_d_m1(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 45) + buf_set_byte(b, 1, 49) + buf_set_byte(b, 2, 0)) & 0 in
  2 + ((_k0) & 0);

effect(mmap)
fn lit_d_1(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 49) + buf_set_byte(b, 1, 0)) & 0 in
  1 + ((_k0) & 0);

effect(mmap)
fn lit_d_2(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 50) + buf_set_byte(b, 1, 0)) & 0 in
  1 + ((_k0) & 0);

effect(mmap)
fn lit_d_0(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 48) + buf_set_byte(b, 1, 0)) & 0 in
  1 + ((_k0) & 0);

effect(mmap)
fn lit_d_dot(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 46) + buf_set_byte(b, 1, 0)) & 0 in
  1 + ((_k0) & 0);

effect(mmap)
fn lit_d_geo(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 51) + buf_set_byte(b, 1, 50) + buf_set_byte(b, 2, 44) + buf_set_byte(b, 3, 48)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 44) + buf_set_byte(b, 5, 48) + buf_set_byte(b, 6, 0)) & 0 in
  6 + ((_k0 + _k1) & 0);

effect(mmap)
fn lit_d_leggen(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 115) + buf_set_byte(b, 1, 114) + buf_set_byte(b, 2, 99) + buf_set_byte(b, 3, 47)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 103) + buf_set_byte(b, 5, 101) + buf_set_byte(b, 6, 110) + buf_set_byte(b, 7, 101)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 114) + buf_set_byte(b, 9, 97) + buf_set_byte(b, 10, 116) + buf_set_byte(b, 11, 101)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 100) + buf_set_byte(b, 13, 0)) & 0 in
  13 + ((_k0 + _k1 + _k2 + _k3) & 0);

effect(mmap)
fn lit_err_pfx(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 71) + buf_set_byte(b, 1, 83) + buf_set_byte(b, 2, 95) + buf_set_byte(b, 3, 69)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 82) + buf_set_byte(b, 5, 82) + buf_set_byte(b, 6, 124) + buf_set_byte(b, 7, 0)) & 0 in
  7 + ((_k0 + _k1) & 0);

effect(mmap)
fn lit_err_mid(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 124) + buf_set_byte(b, 1, 0)) & 0 in
  1 + ((_k0) & 0);

effect(mmap)
fn lit_err_loc(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 58) + buf_set_byte(b, 1, 49) + buf_set_byte(b, 2, 58) + buf_set_byte(b, 3, 49)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 124) + buf_set_byte(b, 5, 0)) & 0 in
  5 + ((_k0 + _k1) & 0);

effect(mmap)
fn lit_ec_miss_file(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 69) + buf_set_byte(b, 1, 95) + buf_set_byte(b, 2, 77) + buf_set_byte(b, 3, 73)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 83) + buf_set_byte(b, 5, 83) + buf_set_byte(b, 6, 73) + buf_set_byte(b, 7, 78)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 71) + buf_set_byte(b, 9, 95) + buf_set_byte(b, 10, 70) + buf_set_byte(b, 11, 73)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 76) + buf_set_byte(b, 13, 69) + buf_set_byte(b, 14, 0)) & 0 in
  14 + ((_k0 + _k1 + _k2 + _k3) & 0);

effect(mmap)
fn lit_eh_miss_file(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 99) + buf_set_byte(b, 1, 104) + buf_set_byte(b, 2, 101) + buf_set_byte(b, 3, 99)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 107) + buf_set_byte(b, 5, 95) + buf_set_byte(b, 6, 115) + buf_set_byte(b, 7, 111)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 117) + buf_set_byte(b, 9, 114) + buf_set_byte(b, 10, 99) + buf_set_byte(b, 11, 101)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 95) + buf_set_byte(b, 13, 102) + buf_set_byte(b, 14, 105) + buf_set_byte(b, 15, 108)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 101) + buf_set_byte(b, 17, 95) + buf_set_byte(b, 18, 112) + buf_set_byte(b, 19, 97)) & 0 in
  let _k5 = (buf_set_byte(b, 20, 116) + buf_set_byte(b, 21, 104) + buf_set_byte(b, 22, 10) + buf_set_byte(b, 23, 0)) & 0 in
  23 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5) & 0);

effect(mmap)
fn lit_ec_miss_dep(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 69) + buf_set_byte(b, 1, 95) + buf_set_byte(b, 2, 77) + buf_set_byte(b, 3, 73)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 83) + buf_set_byte(b, 5, 83) + buf_set_byte(b, 6, 73) + buf_set_byte(b, 7, 78)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 71) + buf_set_byte(b, 9, 95) + buf_set_byte(b, 10, 68) + buf_set_byte(b, 11, 69)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 80) + buf_set_byte(b, 13, 0)) & 0 in
  13 + ((_k0 + _k1 + _k2 + _k3) & 0);

effect(mmap)
fn lit_eh_miss_dep(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 118) + buf_set_byte(b, 1, 101) + buf_set_byte(b, 2, 114) + buf_set_byte(b, 3, 105)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 102) + buf_set_byte(b, 5, 121) + buf_set_byte(b, 6, 95) + buf_set_byte(b, 7, 100)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 101) + buf_set_byte(b, 9, 112) + buf_set_byte(b, 10, 95) + buf_set_byte(b, 11, 112)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 97) + buf_set_byte(b, 13, 116) + buf_set_byte(b, 14, 104) + buf_set_byte(b, 15, 95)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 111) + buf_set_byte(b, 17, 114) + buf_set_byte(b, 18, 95) + buf_set_byte(b, 19, 103)) & 0 in
  let _k5 = (buf_set_byte(b, 20, 115) + buf_set_byte(b, 21, 95) + buf_set_byte(b, 22, 98) + buf_set_byte(b, 23, 117)) & 0 in
  let _k6 = (buf_set_byte(b, 24, 105) + buf_set_byte(b, 25, 108) + buf_set_byte(b, 26, 100) + buf_set_byte(b, 27, 10)) & 0 in
  let _k7 = (buf_set_byte(b, 28, 0)) & 0 in
  28 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5 + _k6 + _k7) & 0);

effect(mmap)
fn lit_ec_dep_lim(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 69) + buf_set_byte(b, 1, 95) + buf_set_byte(b, 2, 68) + buf_set_byte(b, 3, 69)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 80) + buf_set_byte(b, 5, 95) + buf_set_byte(b, 6, 76) + buf_set_byte(b, 7, 73)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 77) + buf_set_byte(b, 9, 73) + buf_set_byte(b, 10, 84) + buf_set_byte(b, 11, 0)) & 0 in
  11 + ((_k0 + _k1 + _k2) & 0);

effect(mmap)
fn lit_eh_dep_lim(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 109) + buf_set_byte(b, 1, 97) + buf_set_byte(b, 2, 120) + buf_set_byte(b, 3, 95)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 50) + buf_set_byte(b, 5, 53) + buf_set_byte(b, 6, 54) + buf_set_byte(b, 7, 95)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 101) + buf_set_byte(b, 9, 120) + buf_set_byte(b, 10, 112) + buf_set_byte(b, 11, 108)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 105) + buf_set_byte(b, 13, 99) + buf_set_byte(b, 14, 105) + buf_set_byte(b, 15, 116)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 95) + buf_set_byte(b, 17, 100) + buf_set_byte(b, 18, 101) + buf_set_byte(b, 19, 112)) & 0 in
  let _k5 = (buf_set_byte(b, 20, 115) + buf_set_byte(b, 21, 10) + buf_set_byte(b, 22, 0)) & 0 in
  22 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5) & 0);

effect(mmap)
fn lit_ec_lnch_miss(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 69) + buf_set_byte(b, 1, 95) + buf_set_byte(b, 2, 76) + buf_set_byte(b, 3, 65)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 85) + buf_set_byte(b, 5, 78) + buf_set_byte(b, 6, 67) + buf_set_byte(b, 7, 72)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 69) + buf_set_byte(b, 9, 82) + buf_set_byte(b, 10, 95) + buf_set_byte(b, 11, 77)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 73) + buf_set_byte(b, 13, 83) + buf_set_byte(b, 14, 83) + buf_set_byte(b, 15, 73)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 78) + buf_set_byte(b, 17, 71) + buf_set_byte(b, 18, 0)) & 0 in
  18 + ((_k0 + _k1 + _k2 + _k3 + _k4) & 0);

effect(mmap)
fn lit_eh_lnch_miss(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 99) + buf_set_byte(b, 1, 104) + buf_set_byte(b, 2, 101) + buf_set_byte(b, 3, 99)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 107) + buf_set_byte(b, 5, 95) + buf_set_byte(b, 6, 71) + buf_set_byte(b, 7, 83)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 95) + buf_set_byte(b, 9, 76) + buf_set_byte(b, 10, 65) + buf_set_byte(b, 11, 85)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 78) + buf_set_byte(b, 13, 67) + buf_set_byte(b, 14, 72) + buf_set_byte(b, 15, 69)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 82) + buf_set_byte(b, 17, 95) + buf_set_byte(b, 18, 80) + buf_set_byte(b, 19, 65)) & 0 in
  let _k5 = (buf_set_byte(b, 20, 84) + buf_set_byte(b, 21, 72) + buf_set_byte(b, 22, 10) + buf_set_byte(b, 23, 0)) & 0 in
  23 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5) & 0);

effect(mmap)
fn lit_ec_eff_miss(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 69) + buf_set_byte(b, 1, 95) + buf_set_byte(b, 2, 69) + buf_set_byte(b, 3, 70)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 70) + buf_set_byte(b, 5, 69) + buf_set_byte(b, 6, 67) + buf_set_byte(b, 7, 84)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 95) + buf_set_byte(b, 9, 77) + buf_set_byte(b, 10, 73) + buf_set_byte(b, 11, 83)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 83) + buf_set_byte(b, 13, 73) + buf_set_byte(b, 14, 78) + buf_set_byte(b, 15, 71)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 0)) & 0 in
  16 + ((_k0 + _k1 + _k2 + _k3 + _k4) & 0);

effect(mmap)
fn lit_eh_eff_miss(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 45) + buf_set_byte(b, 1, 45) + buf_set_byte(b, 2, 115) + buf_set_byte(b, 3, 121)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 115) + buf_set_byte(b, 5, 45) + buf_set_byte(b, 6, 102) + buf_set_byte(b, 7, 115)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 45) + buf_set_byte(b, 9, 100) + buf_set_byte(b, 10, 105) + buf_set_byte(b, 11, 114)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 95) + buf_set_byte(b, 13, 114) + buf_set_byte(b, 14, 101) + buf_set_byte(b, 15, 113)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 117) + buf_set_byte(b, 17, 105) + buf_set_byte(b, 18, 114) + buf_set_byte(b, 19, 101)) & 0 in
  let _k5 = (buf_set_byte(b, 20, 115) + buf_set_byte(b, 21, 95) + buf_set_byte(b, 22, 101) + buf_set_byte(b, 23, 102)) & 0 in
  let _k6 = (buf_set_byte(b, 24, 102) + buf_set_byte(b, 25, 101) + buf_set_byte(b, 26, 99) + buf_set_byte(b, 27, 116)) & 0 in
  let _k7 = (buf_set_byte(b, 28, 95) + buf_set_byte(b, 29, 102) + buf_set_byte(b, 30, 115) + buf_set_byte(b, 31, 95)) & 0 in
  let _k8 = (buf_set_byte(b, 32, 114) + buf_set_byte(b, 33, 111) + buf_set_byte(b, 34, 95) + buf_set_byte(b, 35, 111)) & 0 in
  let _k9 = (buf_set_byte(b, 36, 114) + buf_set_byte(b, 37, 95) + buf_set_byte(b, 38, 102) + buf_set_byte(b, 39, 115)) & 0 in
  let _k10 = (buf_set_byte(b, 40, 95) + buf_set_byte(b, 41, 114) + buf_set_byte(b, 42, 119) + buf_set_byte(b, 43, 95)) & 0 in
  let _k11 = (buf_set_byte(b, 44, 114) + buf_set_byte(b, 45, 99) + buf_set_byte(b, 46, 95) + buf_set_byte(b, 47, 45)) & 0 in
  let _k12 = (buf_set_byte(b, 48, 50) + buf_set_byte(b, 49, 48) + buf_set_byte(b, 50, 53) + buf_set_byte(b, 51, 10)) & 0 in
  let _k13 = (buf_set_byte(b, 52, 0)) & 0 in
  52 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5 + _k6 + _k7 + _k8 + _k9 + _k10 + _k11 + _k12 + _k13) & 0);

effect(mmap)
fn lit_suf_r1(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 46) + buf_set_byte(b, 1, 100) + buf_set_byte(b, 2, 101) + buf_set_byte(b, 3, 116)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 95) + buf_set_byte(b, 5, 114) + buf_set_byte(b, 6, 49) + buf_set_byte(b, 7, 0)) & 0 in
  7 + ((_k0 + _k1) & 0);

effect(mmap)
fn lit_suf_r2(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 46) + buf_set_byte(b, 1, 100) + buf_set_byte(b, 2, 101) + buf_set_byte(b, 3, 116)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 95) + buf_set_byte(b, 5, 114) + buf_set_byte(b, 6, 50) + buf_set_byte(b, 7, 0)) & 0 in
  7 + ((_k0 + _k1) & 0);

effect(mmap)
fn lit_det_j0(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 123) + buf_set_byte(b, 1, 34) + buf_set_byte(b, 2, 109) + buf_set_byte(b, 3, 111)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 100) + buf_set_byte(b, 5, 101) + buf_set_byte(b, 6, 34) + buf_set_byte(b, 7, 58)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 34) + buf_set_byte(b, 9, 100) + buf_set_byte(b, 10, 101) + buf_set_byte(b, 11, 116)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 45) + buf_set_byte(b, 13, 99) + buf_set_byte(b, 14, 111) + buf_set_byte(b, 15, 109)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 112) + buf_set_byte(b, 17, 105) + buf_set_byte(b, 18, 108) + buf_set_byte(b, 19, 101)) & 0 in
  let _k5 = (buf_set_byte(b, 20, 34) + buf_set_byte(b, 21, 44) + buf_set_byte(b, 22, 34) + buf_set_byte(b, 23, 115)) & 0 in
  let _k6 = (buf_set_byte(b, 24, 116) + buf_set_byte(b, 25, 97) + buf_set_byte(b, 26, 116) + buf_set_byte(b, 27, 117)) & 0 in
  let _k7 = (buf_set_byte(b, 28, 115) + buf_set_byte(b, 29, 34) + buf_set_byte(b, 30, 58) + buf_set_byte(b, 31, 34)) & 0 in
  let _k8 = (buf_set_byte(b, 32, 0)) & 0 in
  32 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5 + _k6 + _k7 + _k8) & 0);

effect(mmap)
fn lit_det_pass(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 80) + buf_set_byte(b, 1, 65) + buf_set_byte(b, 2, 83) + buf_set_byte(b, 3, 83)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 0)) & 0 in
  4 + ((_k0 + _k1) & 0);

