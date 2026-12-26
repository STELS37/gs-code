// ---- FIPS 180-4 SHA-256 ----
// SHA-256 primitives reused from selfhost-pure-gs/src-clusters/shared_sha256_pure.gs + std/hash_io.gs

effect(mmap)
fn lit_selftest_ok(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 78) + buf_set_byte(b, 1, 65) + buf_set_byte(b, 2, 84) + buf_set_byte(b, 3, 73)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 86) + buf_set_byte(b, 5, 69) + buf_set_byte(b, 6, 95) + buf_set_byte(b, 7, 90)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 69) + buf_set_byte(b, 9, 82) + buf_set_byte(b, 10, 79) + buf_set_byte(b, 11, 95)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 67) + buf_set_byte(b, 13, 76) + buf_set_byte(b, 14, 73) + buf_set_byte(b, 15, 95)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 83) + buf_set_byte(b, 17, 69) + buf_set_byte(b, 18, 76) + buf_set_byte(b, 19, 70)) & 0 in
  let _k5 = (buf_set_byte(b, 20, 84) + buf_set_byte(b, 21, 69) + buf_set_byte(b, 22, 83) + buf_set_byte(b, 23, 84)) & 0 in
  let _k6 = (buf_set_byte(b, 24, 95) + buf_set_byte(b, 25, 79) + buf_set_byte(b, 26, 75) + buf_set_byte(b, 27, 10)) & 0 in
  28 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5 + _k6) & 0);

effect(mmap)
fn lit_usage_c0(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 103) + buf_set_byte(b, 1, 115) + buf_set_byte(b, 2, 45) + buf_set_byte(b, 3, 122)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 101) + buf_set_byte(b, 5, 114) + buf_set_byte(b, 6, 111) + buf_set_byte(b, 7, 32)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 60) + buf_set_byte(b, 9, 97) + buf_set_byte(b, 10, 117) + buf_set_byte(b, 11, 100)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 105) + buf_set_byte(b, 13, 116) + buf_set_byte(b, 14, 124) + buf_set_byte(b, 15, 100)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 105) + buf_set_byte(b, 17, 97) + buf_set_byte(b, 18, 103) + buf_set_byte(b, 19, 110)) & 0 in
  let _k5 = (buf_set_byte(b, 20, 111) + buf_set_byte(b, 21, 115) + buf_set_byte(b, 22, 101) + buf_set_byte(b, 23, 124)) & 0 in
  let _k6 = (buf_set_byte(b, 24, 111) + buf_set_byte(b, 25, 117) + buf_set_byte(b, 26, 116) + buf_set_byte(b, 27, 108)) & 0 in
  let _k7 = (buf_set_byte(b, 28, 105) + buf_set_byte(b, 29, 110) + buf_set_byte(b, 30, 101) + buf_set_byte(b, 31, 124)) & 0 in
  let _k8 = (buf_set_byte(b, 32, 115) + buf_set_byte(b, 33, 108) + buf_set_byte(b, 34, 105) + buf_set_byte(b, 35, 99)) & 0 in
  let _k9 = (buf_set_byte(b, 36, 101) + buf_set_byte(b, 37, 124) + buf_set_byte(b, 38, 114) + buf_set_byte(b, 39, 101)) & 0 in
  let _k10 = (buf_set_byte(b, 40, 112) + buf_set_byte(b, 41, 97) + buf_set_byte(b, 42, 105) + buf_set_byte(b, 43, 114)) & 0 in
  let _k11 = (buf_set_byte(b, 44, 124) + buf_set_byte(b, 45, 99) + buf_set_byte(b, 46, 111) + buf_set_byte(b, 47, 109)) & 0 in
  let _k12 = (buf_set_byte(b, 48, 112) + buf_set_byte(b, 49, 105) + buf_set_byte(b, 50, 108) + buf_set_byte(b, 51, 101)) & 0 in
  let _k13 = (buf_set_byte(b, 52, 45) + buf_set_byte(b, 53, 101) + buf_set_byte(b, 54, 108) + buf_set_byte(b, 55, 102)) & 0 in
  let _k14 = (buf_set_byte(b, 56, 124) + buf_set_byte(b, 57, 99) + buf_set_byte(b, 58, 111) + buf_set_byte(b, 59, 109)) & 0 in
  let _k15 = (buf_set_byte(b, 60, 112) + buf_set_byte(b, 61, 105) + buf_set_byte(b, 62, 108) + buf_set_byte(b, 63, 101)) & 0 in
  let _k16 = (buf_set_byte(b, 64, 45) + buf_set_byte(b, 65, 104) + buf_set_byte(b, 66, 116) + buf_set_byte(b, 67, 116)) & 0 in
  let _k17 = (buf_set_byte(b, 68, 112) + buf_set_byte(b, 69, 45) + buf_set_byte(b, 70, 101) + buf_set_byte(b, 71, 108)) & 0 in
  let _k18 = (buf_set_byte(b, 72, 102) + buf_set_byte(b, 73, 124) + buf_set_byte(b, 74, 101) + buf_set_byte(b, 75, 108)) & 0 in
  let _k19 = (buf_set_byte(b, 76, 102) + buf_set_byte(b, 77, 45) + buf_set_byte(b, 78, 97) + buf_set_byte(b, 79, 117)) & 0 in
  let _k20 = (buf_set_byte(b, 80, 100) + buf_set_byte(b, 81, 105) + buf_set_byte(b, 82, 116) + buf_set_byte(b, 83, 124)) & 0 in
  let _k21 = (buf_set_byte(b, 84, 112) + buf_set_byte(b, 85, 97) + buf_set_byte(b, 86, 99) + buf_set_byte(b, 87, 107)) & 0 in
  let _k22 = (buf_set_byte(b, 88, 45) + buf_set_byte(b, 89, 122) + buf_set_byte(b, 90, 101) + buf_set_byte(b, 91, 114)) & 0 in
  let _k23 = (buf_set_byte(b, 92, 111) + buf_set_byte(b, 93, 45) + buf_set_byte(b, 94, 100) + buf_set_byte(b, 95, 105)) & 0 in
  let _k24 = (buf_set_byte(b, 96, 115) + buf_set_byte(b, 97, 116) + buf_set_byte(b, 98, 124) + buf_set_byte(b, 99, 109)) & 0 in
  let _k25 = (buf_set_byte(b, 100, 99) + buf_set_byte(b, 101, 112) + buf_set_byte(b, 102, 124) + buf_set_byte(b, 103, 100)) & 0 in
  let _k26 = (buf_set_byte(b, 104, 101) + buf_set_byte(b, 105, 112) + buf_set_byte(b, 106, 45) + buf_set_byte(b, 107, 97)) & 0 in
  let _k27 = (buf_set_byte(b, 108, 117) + buf_set_byte(b, 109, 100) + buf_set_byte(b, 110, 105) + buf_set_byte(b, 111, 116)) & 0 in
  let _k28 = (buf_set_byte(b, 112, 62) + buf_set_byte(b, 113, 32) + buf_set_byte(b, 114, 91) + buf_set_byte(b, 115, 116)) & 0 in
  let _k29 = (buf_set_byte(b, 116, 97) + buf_set_byte(b, 117, 114) + buf_set_byte(b, 118, 103) + buf_set_byte(b, 119, 101)) & 0 in
  let _k30 = (buf_set_byte(b, 120, 116) + buf_set_byte(b, 121, 93) + buf_set_byte(b, 122, 32) + buf_set_byte(b, 123, 91)) & 0 in
  let _k31 = (buf_set_byte(b, 124, 45) + buf_set_byte(b, 125, 45) + buf_set_byte(b, 126, 118) + buf_set_byte(b, 127, 101)) & 0 in
  128 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5 + _k6 + _k7 + _k8 + _k9 + _k10 + _k11 + _k12 + _k13 + _k14 + _k15 + _k16 + _k17 + _k18 + _k19 + _k20 + _k21 + _k22 + _k23 + _k24 + _k25 + _k26 + _k27 + _k28 + _k29 + _k30 + _k31) & 0);

effect(mmap)
fn lit_usage_c1(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 114) + buf_set_byte(b, 1, 105) + buf_set_byte(b, 2, 102) + buf_set_byte(b, 3, 121)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 93) + buf_set_byte(b, 5, 32) + buf_set_byte(b, 6, 91) + buf_set_byte(b, 7, 45)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 45) + buf_set_byte(b, 9, 114) + buf_set_byte(b, 10, 101) + buf_set_byte(b, 11, 112)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 97) + buf_set_byte(b, 13, 105) + buf_set_byte(b, 14, 114) + buf_set_byte(b, 15, 93)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 32) + buf_set_byte(b, 17, 91) + buf_set_byte(b, 18, 45) + buf_set_byte(b, 19, 45)) & 0 in
  let _k5 = (buf_set_byte(b, 20, 97) + buf_set_byte(b, 21, 117) + buf_set_byte(b, 22, 116) + buf_set_byte(b, 23, 111)) & 0 in
  let _k6 = (buf_set_byte(b, 24, 45) + buf_set_byte(b, 25, 102) + buf_set_byte(b, 26, 105) + buf_set_byte(b, 27, 120)) & 0 in
  let _k7 = (buf_set_byte(b, 28, 93) + buf_set_byte(b, 29, 32) + buf_set_byte(b, 30, 91) + buf_set_byte(b, 31, 45)) & 0 in
  let _k8 = (buf_set_byte(b, 32, 45) + buf_set_byte(b, 33, 99) + buf_set_byte(b, 34, 97) + buf_set_byte(b, 35, 99)) & 0 in
  let _k9 = (buf_set_byte(b, 36, 104) + buf_set_byte(b, 37, 101) + buf_set_byte(b, 38, 45) + buf_set_byte(b, 39, 102)) & 0 in
  let _k10 = (buf_set_byte(b, 40, 105) + buf_set_byte(b, 41, 108) + buf_set_byte(b, 42, 101) + buf_set_byte(b, 43, 32)) & 0 in
  let _k11 = (buf_set_byte(b, 44, 112) + buf_set_byte(b, 45, 97) + buf_set_byte(b, 46, 116) + buf_set_byte(b, 47, 104)) & 0 in
  let _k12 = (buf_set_byte(b, 48, 93) + buf_set_byte(b, 49, 32) + buf_set_byte(b, 50, 91) + buf_set_byte(b, 51, 45)) & 0 in
  let _k13 = (buf_set_byte(b, 52, 45) + buf_set_byte(b, 53, 115) + buf_set_byte(b, 54, 111) + buf_set_byte(b, 55, 108)) & 0 in
  let _k14 = (buf_set_byte(b, 56, 118) + buf_set_byte(b, 57, 101) + buf_set_byte(b, 58, 114) + buf_set_byte(b, 59, 32)) & 0 in
  let _k15 = (buf_set_byte(b, 60, 110) + buf_set_byte(b, 61, 97) + buf_set_byte(b, 62, 116) + buf_set_byte(b, 63, 105)) & 0 in
  let _k16 = (buf_set_byte(b, 64, 118) + buf_set_byte(b, 65, 101) + buf_set_byte(b, 66, 124) + buf_set_byte(b, 67, 97)) & 0 in
  let _k17 = (buf_set_byte(b, 68, 117) + buf_set_byte(b, 69, 116) + buf_set_byte(b, 70, 111) + buf_set_byte(b, 71, 124)) & 0 in
  let _k18 = (buf_set_byte(b, 72, 122) + buf_set_byte(b, 73, 51) + buf_set_byte(b, 74, 93) + buf_set_byte(b, 75, 32)) & 0 in
  let _k19 = (buf_set_byte(b, 76, 91) + buf_set_byte(b, 77, 45) + buf_set_byte(b, 78, 45) + buf_set_byte(b, 79, 111)) & 0 in
  let _k20 = (buf_set_byte(b, 80, 117) + buf_set_byte(b, 81, 116) + buf_set_byte(b, 82, 32) + buf_set_byte(b, 83, 112)) & 0 in
  let _k21 = (buf_set_byte(b, 84, 97) + buf_set_byte(b, 85, 116) + buf_set_byte(b, 86, 104) + buf_set_byte(b, 87, 93)) & 0 in
  let _k22 = (buf_set_byte(b, 88, 32) + buf_set_byte(b, 89, 91) + buf_set_byte(b, 90, 45) + buf_set_byte(b, 91, 45)) & 0 in
  let _k23 = (buf_set_byte(b, 92, 116) + buf_set_byte(b, 93, 114) + buf_set_byte(b, 94, 97) + buf_set_byte(b, 95, 110)) & 0 in
  let _k24 = (buf_set_byte(b, 96, 115) + buf_set_byte(b, 97, 112) + buf_set_byte(b, 98, 111) + buf_set_byte(b, 99, 114)) & 0 in
  let _k25 = (buf_set_byte(b, 100, 116) + buf_set_byte(b, 101, 32) + buf_set_byte(b, 102, 108) + buf_set_byte(b, 103, 105)) & 0 in
  let _k26 = (buf_set_byte(b, 104, 115) + buf_set_byte(b, 105, 116) + buf_set_byte(b, 106, 101) + buf_set_byte(b, 107, 110)) & 0 in
  let _k27 = (buf_set_byte(b, 108, 124) + buf_set_byte(b, 109, 115) + buf_set_byte(b, 110, 111) + buf_set_byte(b, 111, 99)) & 0 in
  let _k28 = (buf_set_byte(b, 112, 107) + buf_set_byte(b, 113, 101) + buf_set_byte(b, 114, 116) + buf_set_byte(b, 115, 124)) & 0 in
  let _k29 = (buf_set_byte(b, 116, 115) + buf_set_byte(b, 117, 116) + buf_set_byte(b, 118, 100) + buf_set_byte(b, 119, 105)) & 0 in
  let _k30 = (buf_set_byte(b, 120, 111) + buf_set_byte(b, 121, 93) + buf_set_byte(b, 122, 32) + buf_set_byte(b, 123, 91)) & 0 in
  let _k31 = (buf_set_byte(b, 124, 45) + buf_set_byte(b, 125, 45) + buf_set_byte(b, 126, 104) + buf_set_byte(b, 127, 111)) & 0 in
  128 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5 + _k6 + _k7 + _k8 + _k9 + _k10 + _k11 + _k12 + _k13 + _k14 + _k15 + _k16 + _k17 + _k18 + _k19 + _k20 + _k21 + _k22 + _k23 + _k24 + _k25 + _k26 + _k27 + _k28 + _k29 + _k30 + _k31) & 0);

effect(mmap)
fn lit_usage_c2(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 115) + buf_set_byte(b, 1, 116) + buf_set_byte(b, 2, 32) + buf_set_byte(b, 3, 49)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 50) + buf_set_byte(b, 5, 55) + buf_set_byte(b, 6, 46) + buf_set_byte(b, 7, 48)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 46) + buf_set_byte(b, 9, 48) + buf_set_byte(b, 10, 46) + buf_set_byte(b, 11, 49)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 93) + buf_set_byte(b, 13, 32) + buf_set_byte(b, 14, 91) + buf_set_byte(b, 15, 45)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 45) + buf_set_byte(b, 17, 112) + buf_set_byte(b, 18, 111) + buf_set_byte(b, 19, 114)) & 0 in
  let _k5 = (buf_set_byte(b, 20, 116) + buf_set_byte(b, 21, 32) + buf_set_byte(b, 22, 56) + buf_set_byte(b, 23, 48)) & 0 in
  let _k6 = (buf_set_byte(b, 24, 56) + buf_set_byte(b, 25, 48) + buf_set_byte(b, 26, 93) + buf_set_byte(b, 27, 32)) & 0 in
  let _k7 = (buf_set_byte(b, 28, 91) + buf_set_byte(b, 29, 45) + buf_set_byte(b, 30, 45) + buf_set_byte(b, 31, 107)) & 0 in
  let _k8 = (buf_set_byte(b, 32, 101) + buf_set_byte(b, 33, 101) + buf_set_byte(b, 34, 112) + buf_set_byte(b, 35, 45)) & 0 in
  let _k9 = (buf_set_byte(b, 36, 97) + buf_set_byte(b, 37, 108) + buf_set_byte(b, 38, 105) + buf_set_byte(b, 39, 118)) & 0 in
  let _k10 = (buf_set_byte(b, 40, 101) + buf_set_byte(b, 41, 93) + buf_set_byte(b, 42, 32) + buf_set_byte(b, 43, 91)) & 0 in
  let _k11 = (buf_set_byte(b, 44, 45) + buf_set_byte(b, 45, 45) + buf_set_byte(b, 46, 114) + buf_set_byte(b, 47, 101)) & 0 in
  let _k12 = (buf_set_byte(b, 48, 117) + buf_set_byte(b, 49, 115) + buf_set_byte(b, 50, 101) + buf_set_byte(b, 51, 45)) & 0 in
  let _k13 = (buf_set_byte(b, 52, 112) + buf_set_byte(b, 53, 111) + buf_set_byte(b, 54, 114) + buf_set_byte(b, 55, 116)) & 0 in
  let _k14 = buf_set_byte(b, 56, 93) in
  57 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5 + _k6 + _k7 + _k8 + _k9 + _k10 + _k11 + _k12 + _k13 + _k14) & 0);

effect(mmap)
fn lit_usage(b:int) -> int =
  let _c0 = lit_usage_c0(b + 0) in
  let _c1 = lit_usage_c1(b + 128) in
  let _c2 = lit_usage_c2(b + 256) in
  313 + ((_c0 + _c1 + _c2) & 0);

effect(mmap)
fn lit_usage_pre(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 123) + buf_set_byte(b, 1, 34) + buf_set_byte(b, 2, 111) + buf_set_byte(b, 3, 107)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 34) + buf_set_byte(b, 5, 58) + buf_set_byte(b, 6, 116) + buf_set_byte(b, 7, 114)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 117) + buf_set_byte(b, 9, 101) + buf_set_byte(b, 10, 44) + buf_set_byte(b, 11, 34)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 117) + buf_set_byte(b, 13, 115) + buf_set_byte(b, 14, 97) + buf_set_byte(b, 15, 103)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 101) + buf_set_byte(b, 17, 34) + buf_set_byte(b, 18, 58) + buf_set_byte(b, 19, 34)) & 0 in
  20 + ((_k0 + _k1 + _k2 + _k3 + _k4) & 0);

effect(mmap)
fn lit_usage_suf(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 34) + buf_set_byte(b, 1, 125) + buf_set_byte(b, 2, 10)) & 0 in
  3 + (_k0 & 0);

effect(mmap)
fn lit_err_unknown_sub(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 123) + buf_set_byte(b, 1, 34) + buf_set_byte(b, 2, 111) + buf_set_byte(b, 3, 107)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 34) + buf_set_byte(b, 5, 58) + buf_set_byte(b, 6, 102) + buf_set_byte(b, 7, 97)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 108) + buf_set_byte(b, 9, 115) + buf_set_byte(b, 10, 101) + buf_set_byte(b, 11, 44)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 34) + buf_set_byte(b, 13, 101) + buf_set_byte(b, 14, 114) + buf_set_byte(b, 15, 114)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 111) + buf_set_byte(b, 17, 114) + buf_set_byte(b, 18, 34) + buf_set_byte(b, 19, 58)) & 0 in
  let _k5 = (buf_set_byte(b, 20, 34) + buf_set_byte(b, 21, 117) + buf_set_byte(b, 22, 110) + buf_set_byte(b, 23, 107)) & 0 in
  let _k6 = (buf_set_byte(b, 24, 110) + buf_set_byte(b, 25, 111) + buf_set_byte(b, 26, 119) + buf_set_byte(b, 27, 110)) & 0 in
  let _k7 = (buf_set_byte(b, 28, 95) + buf_set_byte(b, 29, 115) + buf_set_byte(b, 30, 117) + buf_set_byte(b, 31, 98)) & 0 in
  let _k8 = (buf_set_byte(b, 32, 99) + buf_set_byte(b, 33, 111) + buf_set_byte(b, 34, 109) + buf_set_byte(b, 35, 109)) & 0 in
  let _k9 = (buf_set_byte(b, 36, 97) + buf_set_byte(b, 37, 110) + buf_set_byte(b, 38, 100) + buf_set_byte(b, 39, 34)) & 0 in
  let _k10 = (buf_set_byte(b, 40, 125) + buf_set_byte(b, 41, 10)) & 0 in
  42 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5 + _k6 + _k7 + _k8 + _k9 + _k10) & 0);

effect(mmap)
fn lit_err_usage_pre(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 123) + buf_set_byte(b, 1, 34) + buf_set_byte(b, 2, 111) + buf_set_byte(b, 3, 107)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 34) + buf_set_byte(b, 5, 58) + buf_set_byte(b, 6, 102) + buf_set_byte(b, 7, 97)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 108) + buf_set_byte(b, 9, 115) + buf_set_byte(b, 10, 101) + buf_set_byte(b, 11, 44)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 34) + buf_set_byte(b, 13, 101) + buf_set_byte(b, 14, 114) + buf_set_byte(b, 15, 114)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 111) + buf_set_byte(b, 17, 114) + buf_set_byte(b, 18, 34) + buf_set_byte(b, 19, 58)) & 0 in
  let _k5 = buf_set_byte(b, 20, 34) in
  21 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5) & 0);

effect(mmap)
fn lit_err_suf(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 34) + buf_set_byte(b, 1, 125) + buf_set_byte(b, 2, 10)) & 0 in
  3 + (_k0 & 0);

effect(mmap)
fn lit_err_unknown_cmd(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 85) + buf_set_byte(b, 1, 110) + buf_set_byte(b, 2, 107) + buf_set_byte(b, 3, 110)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 111) + buf_set_byte(b, 5, 119) + buf_set_byte(b, 6, 110) + buf_set_byte(b, 7, 32)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 99) + buf_set_byte(b, 9, 111) + buf_set_byte(b, 10, 109) + buf_set_byte(b, 11, 109)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 97) + buf_set_byte(b, 13, 110) + buf_set_byte(b, 14, 100) + buf_set_byte(b, 15, 58)) & 0 in
  let _k4 = buf_set_byte(b, 16, 32) in
  17 + ((_k0 + _k1 + _k2 + _k3 + _k4) & 0);

effect(mmap)
fn lit_err_check_args(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 99) + buf_set_byte(b, 1, 104) + buf_set_byte(b, 2, 101) + buf_set_byte(b, 3, 99)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 107) + buf_set_byte(b, 5, 45) + buf_set_byte(b, 6, 100) + buf_set_byte(b, 7, 105)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 115) + buf_set_byte(b, 9, 116) + buf_set_byte(b, 10, 45) + buf_set_byte(b, 11, 111)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 117) + buf_set_byte(b, 13, 116) + buf_set_byte(b, 14, 32) + buf_set_byte(b, 15, 114)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 101) + buf_set_byte(b, 17, 113) + buf_set_byte(b, 18, 117) + buf_set_byte(b, 19, 105)) & 0 in
  let _k5 = (buf_set_byte(b, 20, 114) + buf_set_byte(b, 21, 101) + buf_set_byte(b, 22, 115) + buf_set_byte(b, 23, 32)) & 0 in
  let _k6 = (buf_set_byte(b, 24, 60) + buf_set_byte(b, 25, 111) + buf_set_byte(b, 26, 117) + buf_set_byte(b, 27, 116)) & 0 in
  let _k7 = (buf_set_byte(b, 28, 68) + buf_set_byte(b, 29, 105) + buf_set_byte(b, 30, 114) + buf_set_byte(b, 31, 62)) & 0 in
  let _k8 = (buf_set_byte(b, 32, 32) + buf_set_byte(b, 33, 60) + buf_set_byte(b, 34, 97) + buf_set_byte(b, 35, 98)) & 0 in
  let _k9 = (buf_set_byte(b, 36, 115) + buf_set_byte(b, 37, 83) + buf_set_byte(b, 38, 114) + buf_set_byte(b, 39, 99)) & 0 in
  let _k10 = buf_set_byte(b, 40, 62) in
  41 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5 + _k6 + _k7 + _k8 + _k9 + _k10) & 0);

effect(mmap)
fn lit_err_extract_args(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 101) + buf_set_byte(b, 1, 120) + buf_set_byte(b, 2, 116) + buf_set_byte(b, 3, 114)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 97) + buf_set_byte(b, 5, 99) + buf_set_byte(b, 6, 116) + buf_set_byte(b, 7, 45)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 112) + buf_set_byte(b, 9, 107) + buf_set_byte(b, 10, 103) + buf_set_byte(b, 11, 32)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 114) + buf_set_byte(b, 13, 101) + buf_set_byte(b, 14, 113) + buf_set_byte(b, 15, 117)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 105) + buf_set_byte(b, 17, 114) + buf_set_byte(b, 18, 101) + buf_set_byte(b, 19, 115)) & 0 in
  let _k5 = (buf_set_byte(b, 20, 32) + buf_set_byte(b, 21, 60) + buf_set_byte(b, 22, 115) + buf_set_byte(b, 23, 112)) & 0 in
  let _k6 = (buf_set_byte(b, 24, 101) + buf_set_byte(b, 25, 99) + buf_set_byte(b, 26, 62)) & 0 in
  27 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5 + _k6) & 0);

effect(mmap)
fn lit_err_audit_args(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 97) + buf_set_byte(b, 1, 117) + buf_set_byte(b, 2, 100) + buf_set_byte(b, 3, 105)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 116) + buf_set_byte(b, 5, 45) + buf_set_byte(b, 6, 102) + buf_set_byte(b, 7, 105)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 108) + buf_set_byte(b, 9, 101) + buf_set_byte(b, 10, 32) + buf_set_byte(b, 11, 114)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 101) + buf_set_byte(b, 13, 113) + buf_set_byte(b, 14, 117) + buf_set_byte(b, 15, 105)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 114) + buf_set_byte(b, 17, 101) + buf_set_byte(b, 18, 115) + buf_set_byte(b, 19, 32)) & 0 in
  let _k5 = (buf_set_byte(b, 20, 60) + buf_set_byte(b, 21, 112) + buf_set_byte(b, 22, 97) + buf_set_byte(b, 23, 116)) & 0 in
  let _k6 = (buf_set_byte(b, 24, 104) + buf_set_byte(b, 25, 62)) & 0 in
  26 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5 + _k6) & 0);

effect(mmap)
fn lit_err_audit_open(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 111) + buf_set_byte(b, 1, 112) + buf_set_byte(b, 2, 101) + buf_set_byte(b, 3, 110)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 95) + buf_set_byte(b, 5, 102) + buf_set_byte(b, 6, 97) + buf_set_byte(b, 7, 105)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 108) + buf_set_byte(b, 9, 101) + buf_set_byte(b, 10, 100) + buf_set_byte(b, 11, 95)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 111) + buf_set_byte(b, 13, 114) + buf_set_byte(b, 14, 95) + buf_set_byte(b, 15, 115)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 121) + buf_set_byte(b, 17, 109) + buf_set_byte(b, 18, 108) + buf_set_byte(b, 19, 105)) & 0 in
  let _k5 = (buf_set_byte(b, 20, 110) + buf_set_byte(b, 21, 107) + buf_set_byte(b, 22, 95) + buf_set_byte(b, 23, 111)) & 0 in
  let _k6 = (buf_set_byte(b, 24, 114) + buf_set_byte(b, 25, 95) + buf_set_byte(b, 26, 116) + buf_set_byte(b, 27, 111)) & 0 in
  let _k7 = (buf_set_byte(b, 28, 111) + buf_set_byte(b, 29, 95) + buf_set_byte(b, 30, 108) + buf_set_byte(b, 31, 97)) & 0 in
  let _k8 = (buf_set_byte(b, 32, 114) + buf_set_byte(b, 33, 103) + buf_set_byte(b, 34, 101)) & 0 in
  35 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5 + _k6 + _k7 + _k8) & 0);

effect(mmap)
fn lit_err_elf_open(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 101) + buf_set_byte(b, 1, 108) + buf_set_byte(b, 2, 102) + buf_set_byte(b, 3, 95)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 111) + buf_set_byte(b, 5, 112) + buf_set_byte(b, 6, 101) + buf_set_byte(b, 7, 110)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 95) + buf_set_byte(b, 9, 102) + buf_set_byte(b, 10, 97) + buf_set_byte(b, 11, 105)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 108) + buf_set_byte(b, 13, 101) + buf_set_byte(b, 14, 100) + buf_set_byte(b, 15, 95)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 111) + buf_set_byte(b, 17, 114) + buf_set_byte(b, 18, 95) + buf_set_byte(b, 19, 116)) & 0 in
  let _k5 = (buf_set_byte(b, 20, 111) + buf_set_byte(b, 21, 111) + buf_set_byte(b, 22, 95) + buf_set_byte(b, 23, 115)) & 0 in
  let _k6 = (buf_set_byte(b, 24, 109) + buf_set_byte(b, 25, 97) + buf_set_byte(b, 26, 108) + buf_set_byte(b, 27, 108)) & 0 in
  28 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5 + _k6) & 0);

effect(mmap)
fn lit_err_elf_args(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 101) + buf_set_byte(b, 1, 108) + buf_set_byte(b, 2, 102) + buf_set_byte(b, 3, 45)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 97) + buf_set_byte(b, 5, 117) + buf_set_byte(b, 6, 100) + buf_set_byte(b, 7, 105)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 116) + buf_set_byte(b, 9, 32) + buf_set_byte(b, 10, 114) + buf_set_byte(b, 11, 101)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 113) + buf_set_byte(b, 13, 117) + buf_set_byte(b, 14, 105) + buf_set_byte(b, 15, 114)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 101) + buf_set_byte(b, 17, 115) + buf_set_byte(b, 18, 32) + buf_set_byte(b, 19, 97)) & 0 in
  let _k5 = (buf_set_byte(b, 20, 110) + buf_set_byte(b, 21, 32) + buf_set_byte(b, 22, 69) + buf_set_byte(b, 23, 76)) & 0 in
  let _k6 = (buf_set_byte(b, 24, 70) + buf_set_byte(b, 25, 32) + buf_set_byte(b, 26, 102) + buf_set_byte(b, 27, 105)) & 0 in
  let _k7 = (buf_set_byte(b, 28, 108) + buf_set_byte(b, 29, 101) + buf_set_byte(b, 30, 32) + buf_set_byte(b, 31, 112)) & 0 in
  let _k8 = (buf_set_byte(b, 32, 97) + buf_set_byte(b, 33, 116) + buf_set_byte(b, 34, 104)) & 0 in
  35 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5 + _k6 + _k7 + _k8) & 0);

effect(mmap)
fn lit_err_pack_args(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 112) + buf_set_byte(b, 1, 97) + buf_set_byte(b, 2, 99) + buf_set_byte(b, 3, 107)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 45) + buf_set_byte(b, 5, 122) + buf_set_byte(b, 6, 101) + buf_set_byte(b, 7, 114)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 111) + buf_set_byte(b, 9, 45) + buf_set_byte(b, 10, 100) + buf_set_byte(b, 11, 105)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 115) + buf_set_byte(b, 13, 116) + buf_set_byte(b, 14, 32) + buf_set_byte(b, 15, 114)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 101) + buf_set_byte(b, 17, 113) + buf_set_byte(b, 18, 117) + buf_set_byte(b, 19, 105)) & 0 in
  let _k5 = (buf_set_byte(b, 20, 114) + buf_set_byte(b, 21, 101) + buf_set_byte(b, 22, 115) + buf_set_byte(b, 23, 32)) & 0 in
  let _k6 = (buf_set_byte(b, 24, 97) + buf_set_byte(b, 25, 110) + buf_set_byte(b, 26, 32) + buf_set_byte(b, 27, 111)) & 0 in
  let _k7 = (buf_set_byte(b, 28, 117) + buf_set_byte(b, 29, 116) + buf_set_byte(b, 30, 112) + buf_set_byte(b, 31, 117)) & 0 in
  let _k8 = (buf_set_byte(b, 32, 116) + buf_set_byte(b, 33, 32) + buf_set_byte(b, 34, 100) + buf_set_byte(b, 35, 105)) & 0 in
  let _k9 = (buf_set_byte(b, 36, 114) + buf_set_byte(b, 37, 101) + buf_set_byte(b, 38, 99) + buf_set_byte(b, 39, 116)) & 0 in
  let _k10 = (buf_set_byte(b, 40, 111) + buf_set_byte(b, 41, 114) + buf_set_byte(b, 42, 121) + buf_set_byte(b, 43, 32)) & 0 in
  let _k11 = (buf_set_byte(b, 44, 112) + buf_set_byte(b, 45, 97) + buf_set_byte(b, 46, 116) + buf_set_byte(b, 47, 104)) & 0 in
  48 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5 + _k6 + _k7 + _k8 + _k9 + _k10 + _k11) & 0);

effect(mmap)
fn lit_err_compile_elf_args(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 99) + buf_set_byte(b, 1, 111) + buf_set_byte(b, 2, 109) + buf_set_byte(b, 3, 112)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 105) + buf_set_byte(b, 5, 108) + buf_set_byte(b, 6, 101) + buf_set_byte(b, 7, 45)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 101) + buf_set_byte(b, 9, 108) + buf_set_byte(b, 10, 102) + buf_set_byte(b, 11, 32)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 114) + buf_set_byte(b, 13, 101) + buf_set_byte(b, 14, 113) + buf_set_byte(b, 15, 117)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 105) + buf_set_byte(b, 17, 114) + buf_set_byte(b, 18, 101) + buf_set_byte(b, 19, 115)) & 0 in
  let _k5 = (buf_set_byte(b, 20, 32) + buf_set_byte(b, 21, 60) + buf_set_byte(b, 22, 102) + buf_set_byte(b, 23, 105)) & 0 in
  let _k6 = (buf_set_byte(b, 24, 108) + buf_set_byte(b, 25, 101) + buf_set_byte(b, 26, 46) + buf_set_byte(b, 27, 103)) & 0 in
  let _k7 = (buf_set_byte(b, 28, 115) + buf_set_byte(b, 29, 62) + buf_set_byte(b, 30, 32) + buf_set_byte(b, 31, 60)) & 0 in
  let _k8 = (buf_set_byte(b, 32, 101) + buf_set_byte(b, 33, 110) + buf_set_byte(b, 34, 116) + buf_set_byte(b, 35, 114)) & 0 in
  let _k9 = (buf_set_byte(b, 36, 121) + buf_set_byte(b, 37, 95) + buf_set_byte(b, 38, 102) + buf_set_byte(b, 39, 110)) & 0 in
  let _k10 = buf_set_byte(b, 40, 62) in
  41 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5 + _k6 + _k7 + _k8 + _k9 + _k10) & 0);

effect(mmap)
fn lit_err_compile_http_args(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 99) + buf_set_byte(b, 1, 111) + buf_set_byte(b, 2, 109) + buf_set_byte(b, 3, 112)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 105) + buf_set_byte(b, 5, 108) + buf_set_byte(b, 6, 101) + buf_set_byte(b, 7, 45)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 104) + buf_set_byte(b, 9, 116) + buf_set_byte(b, 10, 116) + buf_set_byte(b, 11, 112)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 45) + buf_set_byte(b, 13, 101) + buf_set_byte(b, 14, 108) + buf_set_byte(b, 15, 102)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 32) + buf_set_byte(b, 17, 114) + buf_set_byte(b, 18, 101) + buf_set_byte(b, 19, 113)) & 0 in
  let _k5 = (buf_set_byte(b, 20, 117) + buf_set_byte(b, 21, 105) + buf_set_byte(b, 22, 114) + buf_set_byte(b, 23, 101)) & 0 in
  let _k6 = (buf_set_byte(b, 24, 115) + buf_set_byte(b, 25, 32) + buf_set_byte(b, 26, 60) + buf_set_byte(b, 27, 102)) & 0 in
  let _k7 = (buf_set_byte(b, 28, 105) + buf_set_byte(b, 29, 108) + buf_set_byte(b, 30, 101) + buf_set_byte(b, 31, 46)) & 0 in
  let _k8 = (buf_set_byte(b, 32, 103) + buf_set_byte(b, 33, 115) + buf_set_byte(b, 34, 62) + buf_set_byte(b, 35, 32)) & 0 in
  let _k9 = (buf_set_byte(b, 36, 60) + buf_set_byte(b, 37, 104) + buf_set_byte(b, 38, 97) + buf_set_byte(b, 39, 110)) & 0 in
  let _k10 = (buf_set_byte(b, 40, 100) + buf_set_byte(b, 41, 108) + buf_set_byte(b, 42, 101) + buf_set_byte(b, 43, 114)) & 0 in
  let _k11 = (buf_set_byte(b, 44, 95) + buf_set_byte(b, 45, 102) + buf_set_byte(b, 46, 110) + buf_set_byte(b, 47, 62)) & 0 in
  48 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5 + _k6 + _k7 + _k8 + _k9 + _k10 + _k11) & 0);

effect(mmap)
fn lit_err_compile_args(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 99) + buf_set_byte(b, 1, 111) + buf_set_byte(b, 2, 109) + buf_set_byte(b, 3, 112)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 105) + buf_set_byte(b, 5, 108) + buf_set_byte(b, 6, 101) + buf_set_byte(b, 7, 32)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 114) + buf_set_byte(b, 9, 101) + buf_set_byte(b, 10, 113) + buf_set_byte(b, 11, 117)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 105) + buf_set_byte(b, 13, 114) + buf_set_byte(b, 14, 101) + buf_set_byte(b, 15, 115)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 32) + buf_set_byte(b, 17, 60) + buf_set_byte(b, 18, 102) + buf_set_byte(b, 19, 105)) & 0 in
  let _k5 = (buf_set_byte(b, 20, 108) + buf_set_byte(b, 21, 101) + buf_set_byte(b, 22, 46) + buf_set_byte(b, 23, 103)) & 0 in
  let _k6 = (buf_set_byte(b, 24, 115) + buf_set_byte(b, 25, 62) + buf_set_byte(b, 26, 32) + buf_set_byte(b, 27, 60)) & 0 in
  let _k7 = (buf_set_byte(b, 28, 101) + buf_set_byte(b, 29, 110) + buf_set_byte(b, 30, 116) + buf_set_byte(b, 31, 114)) & 0 in
  let _k8 = (buf_set_byte(b, 32, 121) + buf_set_byte(b, 33, 95) + buf_set_byte(b, 34, 102) + buf_set_byte(b, 35, 110)) & 0 in
  let _k9 = buf_set_byte(b, 36, 62) in
  37 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5 + _k6 + _k7 + _k8 + _k9) & 0);

effect(mmap)
fn lit_err_cmd_file(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 67) + buf_set_byte(b, 1, 111) + buf_set_byte(b, 2, 109) + buf_set_byte(b, 3, 109)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 97) + buf_set_byte(b, 5, 110) + buf_set_byte(b, 6, 100) + buf_set_byte(b, 7, 32)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 114) + buf_set_byte(b, 9, 101) + buf_set_byte(b, 10, 113) + buf_set_byte(b, 11, 117)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 105) + buf_set_byte(b, 13, 114) + buf_set_byte(b, 14, 101) + buf_set_byte(b, 15, 115)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 32) + buf_set_byte(b, 17, 97) + buf_set_byte(b, 18, 32) + buf_set_byte(b, 19, 102)) & 0 in
  let _k5 = (buf_set_byte(b, 20, 105) + buf_set_byte(b, 21, 108) + buf_set_byte(b, 22, 101) + buf_set_byte(b, 23, 32)) & 0 in
  let _k6 = (buf_set_byte(b, 24, 112) + buf_set_byte(b, 25, 97) + buf_set_byte(b, 26, 116) + buf_set_byte(b, 27, 104)) & 0 in
  28 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5 + _k6) & 0);

effect(mmap)
fn lit_err_slice_args(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 115) + buf_set_byte(b, 1, 108) + buf_set_byte(b, 2, 105) + buf_set_byte(b, 3, 99)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 101) + buf_set_byte(b, 5, 32) + buf_set_byte(b, 6, 114) + buf_set_byte(b, 7, 101)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 113) + buf_set_byte(b, 9, 117) + buf_set_byte(b, 10, 105) + buf_set_byte(b, 11, 114)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 101) + buf_set_byte(b, 13, 115) + buf_set_byte(b, 14, 32) + buf_set_byte(b, 15, 97)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 116) + buf_set_byte(b, 17, 32) + buf_set_byte(b, 18, 108) + buf_set_byte(b, 19, 101)) & 0 in
  let _k5 = (buf_set_byte(b, 20, 97) + buf_set_byte(b, 21, 115) + buf_set_byte(b, 22, 116) + buf_set_byte(b, 23, 32)) & 0 in
  let _k6 = (buf_set_byte(b, 24, 111) + buf_set_byte(b, 25, 110) + buf_set_byte(b, 26, 101) + buf_set_byte(b, 27, 32)) & 0 in
  let _k7 = (buf_set_byte(b, 28, 116) + buf_set_byte(b, 29, 97) + buf_set_byte(b, 30, 114) + buf_set_byte(b, 31, 103)) & 0 in
  let _k8 = (buf_set_byte(b, 32, 101) + buf_set_byte(b, 33, 116) + buf_set_byte(b, 34, 32) + buf_set_byte(b, 35, 115)) & 0 in
  let _k9 = (buf_set_byte(b, 36, 121) + buf_set_byte(b, 37, 109) + buf_set_byte(b, 38, 98) + buf_set_byte(b, 39, 111)) & 0 in
  let _k10 = (buf_set_byte(b, 40, 108) + buf_set_byte(b, 41, 47) + buf_set_byte(b, 42, 111) + buf_set_byte(b, 43, 112)) & 0 in
  let _k11 = (buf_set_byte(b, 44, 101) + buf_set_byte(b, 45, 114) + buf_set_byte(b, 46, 97) + buf_set_byte(b, 47, 116)) & 0 in
  let _k12 = (buf_set_byte(b, 48, 105) + buf_set_byte(b, 49, 111) + buf_set_byte(b, 50, 110) + buf_set_byte(b, 51, 47)) & 0 in
  let _k13 = (buf_set_byte(b, 52, 102) + buf_set_byte(b, 53, 108) + buf_set_byte(b, 54, 111) + buf_set_byte(b, 55, 119)) & 0 in
  56 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5 + _k6 + _k7 + _k8 + _k9 + _k10 + _k11 + _k12 + _k13) & 0);

effect(mmap)
fn lit_err_repo_root(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 99) + buf_set_byte(b, 1, 97) + buf_set_byte(b, 2, 110) + buf_set_byte(b, 3, 110)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 111) + buf_set_byte(b, 5, 116) + buf_set_byte(b, 6, 95) + buf_set_byte(b, 7, 114)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 101) + buf_set_byte(b, 9, 115) + buf_set_byte(b, 10, 111) + buf_set_byte(b, 11, 108)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 118) + buf_set_byte(b, 13, 101) + buf_set_byte(b, 14, 95) + buf_set_byte(b, 15, 114)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 101) + buf_set_byte(b, 17, 112) + buf_set_byte(b, 18, 111) + buf_set_byte(b, 19, 95)) & 0 in
  let _k5 = (buf_set_byte(b, 20, 114) + buf_set_byte(b, 21, 111) + buf_set_byte(b, 22, 111) + buf_set_byte(b, 23, 116)) & 0 in
  24 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5) & 0);

effect(mmap)
fn lit_err_fork(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 102) + buf_set_byte(b, 1, 111) + buf_set_byte(b, 2, 114) + buf_set_byte(b, 3, 107)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 95) + buf_set_byte(b, 5, 102) + buf_set_byte(b, 6, 97) + buf_set_byte(b, 7, 105)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 108) + buf_set_byte(b, 9, 101) + buf_set_byte(b, 10, 100)) & 0 in
  11 + ((_k0 + _k1 + _k2) & 0);

effect(mmap)
fn lit_err_execve(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 101) + buf_set_byte(b, 1, 120) + buf_set_byte(b, 2, 101) + buf_set_byte(b, 3, 99)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 118) + buf_set_byte(b, 5, 101) + buf_set_byte(b, 6, 95) + buf_set_byte(b, 7, 110)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 111) + buf_set_byte(b, 9, 100) + buf_set_byte(b, 10, 101) + buf_set_byte(b, 11, 95)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 102) + buf_set_byte(b, 13, 97) + buf_set_byte(b, 14, 105) + buf_set_byte(b, 15, 108)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 101) + buf_set_byte(b, 17, 100)) & 0 in
  18 + ((_k0 + _k1 + _k2 + _k3 + _k4) & 0);

effect(mmap)
fn lit_err_flag_missing(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 109) + buf_set_byte(b, 1, 105) + buf_set_byte(b, 2, 115) + buf_set_byte(b, 3, 115)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 105) + buf_set_byte(b, 5, 110) + buf_set_byte(b, 6, 103) + buf_set_byte(b, 7, 32)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 102) + buf_set_byte(b, 9, 108) + buf_set_byte(b, 10, 97) + buf_set_byte(b, 11, 103)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 32) + buf_set_byte(b, 13, 118) + buf_set_byte(b, 14, 97) + buf_set_byte(b, 15, 108)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 117) + buf_set_byte(b, 17, 101)) & 0 in
  18 + ((_k0 + _k1 + _k2 + _k3 + _k4) & 0);

effect(mmap)
fn lit_err_flag_int(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 105) + buf_set_byte(b, 1, 110) + buf_set_byte(b, 2, 118) + buf_set_byte(b, 3, 97)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 108) + buf_set_byte(b, 5, 105) + buf_set_byte(b, 6, 100) + buf_set_byte(b, 7, 32)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 105) + buf_set_byte(b, 9, 110) + buf_set_byte(b, 10, 116) + buf_set_byte(b, 11, 101)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 103) + buf_set_byte(b, 13, 101) + buf_set_byte(b, 14, 114) + buf_set_byte(b, 15, 32)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 102) + buf_set_byte(b, 17, 108) + buf_set_byte(b, 18, 97) + buf_set_byte(b, 19, 103)) & 0 in
  let _k5 = (buf_set_byte(b, 20, 32) + buf_set_byte(b, 21, 118) + buf_set_byte(b, 22, 97) + buf_set_byte(b, 23, 108)) & 0 in
  let _k6 = (buf_set_byte(b, 24, 117) + buf_set_byte(b, 25, 101)) & 0 in
  26 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5 + _k6) & 0);

effect(mmap)
fn lit_err_flag_unknown(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 117) + buf_set_byte(b, 1, 110) + buf_set_byte(b, 2, 107) + buf_set_byte(b, 3, 110)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 111) + buf_set_byte(b, 5, 119) + buf_set_byte(b, 6, 110) + buf_set_byte(b, 7, 32)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 102) + buf_set_byte(b, 9, 108) + buf_set_byte(b, 10, 97) + buf_set_byte(b, 11, 103)) & 0 in
  12 + ((_k0 + _k1 + _k2) & 0);

effect(mmap)
fn lit_cmd_selftest(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 115) + buf_set_byte(b, 1, 101) + buf_set_byte(b, 2, 108) + buf_set_byte(b, 3, 102)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 116) + buf_set_byte(b, 5, 101) + buf_set_byte(b, 6, 115) + buf_set_byte(b, 7, 116)) & 0 in
  let _k2 = buf_set_byte(b, 8, 0) in
  9 + ((_k0 + _k1 + _k2) & 0);

effect(mmap)
fn lit_cmd_help(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 104) + buf_set_byte(b, 1, 101) + buf_set_byte(b, 2, 108) + buf_set_byte(b, 3, 112)) & 0 in
  let _k1 = buf_set_byte(b, 4, 0) in
  5 + ((_k0 + _k1) & 0);

effect(mmap)
fn lit_cmd_hhelp(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 45) + buf_set_byte(b, 1, 45) + buf_set_byte(b, 2, 104) + buf_set_byte(b, 3, 101)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 108) + buf_set_byte(b, 5, 112) + buf_set_byte(b, 6, 0)) & 0 in
  7 + ((_k0 + _k1) & 0);

effect(mmap)
fn lit_cmd_h(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 45) + buf_set_byte(b, 1, 104) + buf_set_byte(b, 2, 0)) & 0 in
  3 + (_k0 & 0);

effect(mmap)
fn lit_cmd_parse_flags(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 112) + buf_set_byte(b, 1, 97) + buf_set_byte(b, 2, 114) + buf_set_byte(b, 3, 115)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 101) + buf_set_byte(b, 5, 45) + buf_set_byte(b, 6, 102) + buf_set_byte(b, 7, 108)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 97) + buf_set_byte(b, 9, 103) + buf_set_byte(b, 10, 115) + buf_set_byte(b, 11, 0)) & 0 in
  12 + ((_k0 + _k1 + _k2) & 0);

effect(mmap)
fn lit_cmd_dispatch(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 100) + buf_set_byte(b, 1, 105) + buf_set_byte(b, 2, 115) + buf_set_byte(b, 3, 112)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 97) + buf_set_byte(b, 5, 116) + buf_set_byte(b, 6, 99) + buf_set_byte(b, 7, 104)) & 0 in
  let _k2 = buf_set_byte(b, 8, 0) in
  9 + ((_k0 + _k1 + _k2) & 0);

effect(mmap)
fn lit_cmd_check_dist_out(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 99) + buf_set_byte(b, 1, 104) + buf_set_byte(b, 2, 101) + buf_set_byte(b, 3, 99)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 107) + buf_set_byte(b, 5, 45) + buf_set_byte(b, 6, 100) + buf_set_byte(b, 7, 105)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 115) + buf_set_byte(b, 9, 116) + buf_set_byte(b, 10, 45) + buf_set_byte(b, 11, 111)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 117) + buf_set_byte(b, 13, 116) + buf_set_byte(b, 14, 0)) & 0 in
  15 + ((_k0 + _k1 + _k2 + _k3) & 0);

effect(mmap)
fn lit_cmd_extract_pkg(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 101) + buf_set_byte(b, 1, 120) + buf_set_byte(b, 2, 116) + buf_set_byte(b, 3, 114)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 97) + buf_set_byte(b, 5, 99) + buf_set_byte(b, 6, 116) + buf_set_byte(b, 7, 45)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 112) + buf_set_byte(b, 9, 107) + buf_set_byte(b, 10, 103) + buf_set_byte(b, 11, 0)) & 0 in
  12 + ((_k0 + _k1 + _k2) & 0);

effect(mmap)
fn lit_cmd_audit_file(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 97) + buf_set_byte(b, 1, 117) + buf_set_byte(b, 2, 100) + buf_set_byte(b, 3, 105)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 116) + buf_set_byte(b, 5, 45) + buf_set_byte(b, 6, 102) + buf_set_byte(b, 7, 105)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 108) + buf_set_byte(b, 9, 101) + buf_set_byte(b, 10, 0)) & 0 in
  11 + ((_k0 + _k1 + _k2) & 0);

effect(mmap)
fn lit_cmd_dep_audit(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 100) + buf_set_byte(b, 1, 101) + buf_set_byte(b, 2, 112) + buf_set_byte(b, 3, 45)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 97) + buf_set_byte(b, 5, 117) + buf_set_byte(b, 6, 100) + buf_set_byte(b, 7, 105)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 116) + buf_set_byte(b, 9, 0)) & 0 in
  10 + ((_k0 + _k1 + _k2) & 0);

effect(mmap)
fn lit_cmd_elf_audit(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 101) + buf_set_byte(b, 1, 108) + buf_set_byte(b, 2, 102) + buf_set_byte(b, 3, 45)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 97) + buf_set_byte(b, 5, 117) + buf_set_byte(b, 6, 100) + buf_set_byte(b, 7, 105)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 116) + buf_set_byte(b, 9, 0)) & 0 in
  10 + ((_k0 + _k1 + _k2) & 0);

effect(mmap)
fn lit_cmd_pack_zero_dist(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 112) + buf_set_byte(b, 1, 97) + buf_set_byte(b, 2, 99) + buf_set_byte(b, 3, 107)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 45) + buf_set_byte(b, 5, 122) + buf_set_byte(b, 6, 101) + buf_set_byte(b, 7, 114)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 111) + buf_set_byte(b, 9, 45) + buf_set_byte(b, 10, 100) + buf_set_byte(b, 11, 105)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 115) + buf_set_byte(b, 13, 116) + buf_set_byte(b, 14, 0)) & 0 in
  15 + ((_k0 + _k1 + _k2 + _k3) & 0);

effect(mmap)
fn lit_cmd_compile_elf(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 99) + buf_set_byte(b, 1, 111) + buf_set_byte(b, 2, 109) + buf_set_byte(b, 3, 112)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 105) + buf_set_byte(b, 5, 108) + buf_set_byte(b, 6, 101) + buf_set_byte(b, 7, 45)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 101) + buf_set_byte(b, 9, 108) + buf_set_byte(b, 10, 102) + buf_set_byte(b, 11, 0)) & 0 in
  12 + ((_k0 + _k1 + _k2) & 0);

effect(mmap)
fn lit_cmd_compile_http_elf(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 99) + buf_set_byte(b, 1, 111) + buf_set_byte(b, 2, 109) + buf_set_byte(b, 3, 112)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 105) + buf_set_byte(b, 5, 108) + buf_set_byte(b, 6, 101) + buf_set_byte(b, 7, 45)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 104) + buf_set_byte(b, 9, 116) + buf_set_byte(b, 10, 116) + buf_set_byte(b, 11, 112)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 45) + buf_set_byte(b, 13, 101) + buf_set_byte(b, 14, 108) + buf_set_byte(b, 15, 102)) & 0 in
  let _k4 = buf_set_byte(b, 16, 0) in
  17 + ((_k0 + _k1 + _k2 + _k3 + _k4) & 0);

effect(mmap)
fn lit_cmd_audit(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 97) + buf_set_byte(b, 1, 117) + buf_set_byte(b, 2, 100) + buf_set_byte(b, 3, 105)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 116) + buf_set_byte(b, 5, 0)) & 0 in
  6 + ((_k0 + _k1) & 0);

effect(mmap)
fn lit_cmd_diagnose(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 100) + buf_set_byte(b, 1, 105) + buf_set_byte(b, 2, 97) + buf_set_byte(b, 3, 103)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 110) + buf_set_byte(b, 5, 111) + buf_set_byte(b, 6, 115) + buf_set_byte(b, 7, 101)) & 0 in
  let _k2 = buf_set_byte(b, 8, 0) in
  9 + ((_k0 + _k1 + _k2) & 0);

effect(mmap)
fn lit_cmd_outline(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 111) + buf_set_byte(b, 1, 117) + buf_set_byte(b, 2, 116) + buf_set_byte(b, 3, 108)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 105) + buf_set_byte(b, 5, 110) + buf_set_byte(b, 6, 101) + buf_set_byte(b, 7, 0)) & 0 in
  8 + ((_k0 + _k1) & 0);

effect(mmap)
fn lit_cmd_slice(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 115) + buf_set_byte(b, 1, 108) + buf_set_byte(b, 2, 105) + buf_set_byte(b, 3, 99)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 101) + buf_set_byte(b, 5, 0)) & 0 in
  6 + ((_k0 + _k1) & 0);

effect(mmap)
fn lit_cmd_repair(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 114) + buf_set_byte(b, 1, 101) + buf_set_byte(b, 2, 112) + buf_set_byte(b, 3, 97)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 105) + buf_set_byte(b, 5, 114) + buf_set_byte(b, 6, 0)) & 0 in
  7 + ((_k0 + _k1) & 0);

effect(mmap)
fn lit_cmd_mcp(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 109) + buf_set_byte(b, 1, 99) + buf_set_byte(b, 2, 112) + buf_set_byte(b, 3, 0)) & 0 in
  4 + (_k0 & 0);

effect(mmap)
fn lit_flag_verify(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 45) + buf_set_byte(b, 1, 45) + buf_set_byte(b, 2, 118) + buf_set_byte(b, 3, 101)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 114) + buf_set_byte(b, 5, 105) + buf_set_byte(b, 6, 102) + buf_set_byte(b, 7, 121)) & 0 in
  let _k2 = buf_set_byte(b, 8, 0) in
  9 + ((_k0 + _k1 + _k2) & 0);

effect(mmap)
fn lit_flag_no_verify(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 45) + buf_set_byte(b, 1, 45) + buf_set_byte(b, 2, 110) + buf_set_byte(b, 3, 111)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 45) + buf_set_byte(b, 5, 118) + buf_set_byte(b, 6, 101) + buf_set_byte(b, 7, 114)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 105) + buf_set_byte(b, 9, 102) + buf_set_byte(b, 10, 121) + buf_set_byte(b, 11, 0)) & 0 in
  12 + ((_k0 + _k1 + _k2) & 0);

effect(mmap)
fn lit_flag_repair(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 45) + buf_set_byte(b, 1, 45) + buf_set_byte(b, 2, 114) + buf_set_byte(b, 3, 101)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 112) + buf_set_byte(b, 5, 97) + buf_set_byte(b, 6, 105) + buf_set_byte(b, 7, 114)) & 0 in
  let _k2 = buf_set_byte(b, 8, 0) in
  9 + ((_k0 + _k1 + _k2) & 0);

effect(mmap)
fn lit_flag_auto_fix(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 45) + buf_set_byte(b, 1, 45) + buf_set_byte(b, 2, 97) + buf_set_byte(b, 3, 117)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 116) + buf_set_byte(b, 5, 111) + buf_set_byte(b, 6, 45) + buf_set_byte(b, 7, 102)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 105) + buf_set_byte(b, 9, 120) + buf_set_byte(b, 10, 0)) & 0 in
  11 + ((_k0 + _k1 + _k2) & 0);

effect(mmap)
fn lit_flag_no_cache(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 45) + buf_set_byte(b, 1, 45) + buf_set_byte(b, 2, 110) + buf_set_byte(b, 3, 111)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 45) + buf_set_byte(b, 5, 99) + buf_set_byte(b, 6, 97) + buf_set_byte(b, 7, 99)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 104) + buf_set_byte(b, 9, 101) + buf_set_byte(b, 10, 0)) & 0 in
  11 + ((_k0 + _k1 + _k2) & 0);

effect(mmap)
fn lit_flag_cache_file(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 45) + buf_set_byte(b, 1, 45) + buf_set_byte(b, 2, 99) + buf_set_byte(b, 3, 97)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 99) + buf_set_byte(b, 5, 104) + buf_set_byte(b, 6, 101) + buf_set_byte(b, 7, 45)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 102) + buf_set_byte(b, 9, 105) + buf_set_byte(b, 10, 108) + buf_set_byte(b, 11, 101)) & 0 in
  let _k3 = buf_set_byte(b, 12, 0) in
  13 + ((_k0 + _k1 + _k2 + _k3) & 0);

effect(mmap)
fn lit_flag_solver(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 45) + buf_set_byte(b, 1, 45) + buf_set_byte(b, 2, 115) + buf_set_byte(b, 3, 111)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 108) + buf_set_byte(b, 5, 118) + buf_set_byte(b, 6, 101) + buf_set_byte(b, 7, 114)) & 0 in
  let _k2 = buf_set_byte(b, 8, 0) in
  9 + ((_k0 + _k1 + _k2) & 0);

effect(mmap)
fn lit_flag_out(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 45) + buf_set_byte(b, 1, 45) + buf_set_byte(b, 2, 111) + buf_set_byte(b, 3, 117)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 116) + buf_set_byte(b, 5, 0)) & 0 in
  6 + ((_k0 + _k1) & 0);

effect(mmap)
fn lit_flag_transport(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 45) + buf_set_byte(b, 1, 45) + buf_set_byte(b, 2, 116) + buf_set_byte(b, 3, 114)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 97) + buf_set_byte(b, 5, 110) + buf_set_byte(b, 6, 115) + buf_set_byte(b, 7, 112)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 111) + buf_set_byte(b, 9, 114) + buf_set_byte(b, 10, 116) + buf_set_byte(b, 11, 0)) & 0 in
  12 + ((_k0 + _k1 + _k2) & 0);

effect(mmap)
fn lit_flag_host(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 45) + buf_set_byte(b, 1, 45) + buf_set_byte(b, 2, 104) + buf_set_byte(b, 3, 111)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 115) + buf_set_byte(b, 5, 116) + buf_set_byte(b, 6, 0)) & 0 in
  7 + ((_k0 + _k1) & 0);

effect(mmap)
fn lit_flag_port(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 45) + buf_set_byte(b, 1, 45) + buf_set_byte(b, 2, 112) + buf_set_byte(b, 3, 111)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 114) + buf_set_byte(b, 5, 116) + buf_set_byte(b, 6, 0)) & 0 in
  7 + ((_k0 + _k1) & 0);

effect(mmap)
fn lit_flag_backlog(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 45) + buf_set_byte(b, 1, 45) + buf_set_byte(b, 2, 98) + buf_set_byte(b, 3, 97)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 99) + buf_set_byte(b, 5, 107) + buf_set_byte(b, 6, 108) + buf_set_byte(b, 7, 111)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 103) + buf_set_byte(b, 9, 0)) & 0 in
  10 + ((_k0 + _k1 + _k2) & 0);

effect(mmap)
fn lit_flag_keep_alive(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 45) + buf_set_byte(b, 1, 45) + buf_set_byte(b, 2, 107) + buf_set_byte(b, 3, 101)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 101) + buf_set_byte(b, 5, 112) + buf_set_byte(b, 6, 45) + buf_set_byte(b, 7, 97)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 108) + buf_set_byte(b, 9, 105) + buf_set_byte(b, 10, 118) + buf_set_byte(b, 11, 101)) & 0 in
  let _k3 = buf_set_byte(b, 12, 0) in
  13 + ((_k0 + _k1 + _k2 + _k3) & 0);

effect(mmap)
fn lit_flag_reuse_port(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 45) + buf_set_byte(b, 1, 45) + buf_set_byte(b, 2, 114) + buf_set_byte(b, 3, 101)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 117) + buf_set_byte(b, 5, 115) + buf_set_byte(b, 6, 101) + buf_set_byte(b, 7, 45)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 112) + buf_set_byte(b, 9, 111) + buf_set_byte(b, 10, 114) + buf_set_byte(b, 11, 116)) & 0 in
  let _k3 = buf_set_byte(b, 12, 0) in
  13 + ((_k0 + _k1 + _k2 + _k3) & 0);

effect(mmap)
fn lit_flag_src_root(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 45) + buf_set_byte(b, 1, 45) + buf_set_byte(b, 2, 115) + buf_set_byte(b, 3, 114)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 99) + buf_set_byte(b, 5, 45) + buf_set_byte(b, 6, 114) + buf_set_byte(b, 7, 111)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 111) + buf_set_byte(b, 9, 116) + buf_set_byte(b, 10, 0)) & 0 in
  11 + ((_k0 + _k1 + _k2) & 0);

effect(mmap)
fn lit_rsn_safe(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 115) + buf_set_byte(b, 1, 97) + buf_set_byte(b, 2, 102) + buf_set_byte(b, 3, 101)) & 0 in
  4 + (_k0 & 0);

effect(mmap)
fn lit_rsn_blank(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 101) + buf_set_byte(b, 1, 109) + buf_set_byte(b, 2, 112) + buf_set_byte(b, 3, 116)) & 0 in
  let _k1 = buf_set_byte(b, 4, 121) & 0 in
  5 + ((_k0 + _k1) & 0);

effect(mmap)
fn lit_rsn_nul(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 101) + buf_set_byte(b, 1, 115) + buf_set_byte(b, 2, 99) + buf_set_byte(b, 3, 97)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 112) + buf_set_byte(b, 5, 101) + buf_set_byte(b, 6, 100) + buf_set_byte(b, 7, 95)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 110) + buf_set_byte(b, 9, 117) + buf_set_byte(b, 10, 108)) & 0 in
  11 + ((_k0 + _k1 + _k2) & 0);

effect(mmap)
fn lit_rsn_root(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 102) + buf_set_byte(b, 1, 105) + buf_set_byte(b, 2, 108) + buf_set_byte(b, 3, 101)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 115) + buf_set_byte(b, 5, 121) + buf_set_byte(b, 6, 115) + buf_set_byte(b, 7, 116)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 101) + buf_set_byte(b, 9, 109) + buf_set_byte(b, 10, 95) + buf_set_byte(b, 11, 114)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 111) + buf_set_byte(b, 13, 111) + buf_set_byte(b, 14, 116)) & 0 in
  15 + ((_k0 + _k1 + _k2 + _k3) & 0);

effect(mmap)
fn lit_rsn_forb(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 102) + buf_set_byte(b, 1, 111) + buf_set_byte(b, 2, 114) + buf_set_byte(b, 3, 98)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 105) + buf_set_byte(b, 5, 100) + buf_set_byte(b, 6, 100) + buf_set_byte(b, 7, 101)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 110) + buf_set_byte(b, 9, 95) + buf_set_byte(b, 10, 115) + buf_set_byte(b, 11, 121)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 115) + buf_set_byte(b, 13, 116) + buf_set_byte(b, 14, 101) + buf_set_byte(b, 15, 109)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 95) + buf_set_byte(b, 17, 100) + buf_set_byte(b, 18, 105) + buf_set_byte(b, 19, 114)) & 0 in
  20 + ((_k0 + _k1 + _k2 + _k3 + _k4) & 0);

effect(mmap)
fn lit_rsn_inside(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 105) + buf_set_byte(b, 1, 110) + buf_set_byte(b, 2, 115) + buf_set_byte(b, 3, 105)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 100) + buf_set_byte(b, 5, 101) + buf_set_byte(b, 6, 95) + buf_set_byte(b, 7, 115)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 111) + buf_set_byte(b, 9, 117) + buf_set_byte(b, 10, 114) + buf_set_byte(b, 11, 99)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 101) + buf_set_byte(b, 13, 95) + buf_set_byte(b, 14, 116) + buf_set_byte(b, 15, 114)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 101) + buf_set_byte(b, 17, 101)) & 0 in
  18 + ((_k0 + _k1 + _k2 + _k3 + _k4) & 0);

effect(mmap)
fn lit_ok_true_pre(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 123) + buf_set_byte(b, 1, 34) + buf_set_byte(b, 2, 111) + buf_set_byte(b, 3, 107)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 34) + buf_set_byte(b, 5, 58) + buf_set_byte(b, 6, 116) + buf_set_byte(b, 7, 114)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 117) + buf_set_byte(b, 9, 101) + buf_set_byte(b, 10, 44)) & 0 in
  11 + ((_k0 + _k1 + _k2) & 0);

effect(mmap)
fn lit_ok_false_pre(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 123) + buf_set_byte(b, 1, 34) + buf_set_byte(b, 2, 111) + buf_set_byte(b, 3, 107)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 34) + buf_set_byte(b, 5, 58) + buf_set_byte(b, 6, 102) + buf_set_byte(b, 7, 97)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 108) + buf_set_byte(b, 9, 115) + buf_set_byte(b, 10, 101) + buf_set_byte(b, 11, 44)) & 0 in
  12 + ((_k0 + _k1 + _k2) & 0);

effect(mmap)
fn lit_pkg_null(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 123) + buf_set_byte(b, 1, 34) + buf_set_byte(b, 2, 111) + buf_set_byte(b, 3, 107)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 34) + buf_set_byte(b, 5, 58) + buf_set_byte(b, 6, 116) + buf_set_byte(b, 7, 114)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 117) + buf_set_byte(b, 9, 101) + buf_set_byte(b, 10, 44) + buf_set_byte(b, 11, 34)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 112) + buf_set_byte(b, 13, 107) + buf_set_byte(b, 14, 103) + buf_set_byte(b, 15, 34)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 58) + buf_set_byte(b, 17, 110) + buf_set_byte(b, 18, 117) + buf_set_byte(b, 19, 108)) & 0 in
  let _k5 = (buf_set_byte(b, 20, 108) + buf_set_byte(b, 21, 125) + buf_set_byte(b, 22, 10)) & 0 in
  23 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5) & 0);

effect(mmap)
fn lit_pkg_pre(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 123) + buf_set_byte(b, 1, 34) + buf_set_byte(b, 2, 111) + buf_set_byte(b, 3, 107)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 34) + buf_set_byte(b, 5, 58) + buf_set_byte(b, 6, 116) + buf_set_byte(b, 7, 114)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 117) + buf_set_byte(b, 9, 101) + buf_set_byte(b, 10, 44) + buf_set_byte(b, 11, 34)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 112) + buf_set_byte(b, 13, 107) + buf_set_byte(b, 14, 103) + buf_set_byte(b, 15, 34)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 58) + buf_set_byte(b, 17, 34)) & 0 in
  18 + ((_k0 + _k1 + _k2 + _k3 + _k4) & 0);

effect(mmap)
fn lit_reason_pre(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 34) + buf_set_byte(b, 1, 114) + buf_set_byte(b, 2, 101) + buf_set_byte(b, 3, 97)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 115) + buf_set_byte(b, 5, 111) + buf_set_byte(b, 6, 110) + buf_set_byte(b, 7, 34)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 58) + buf_set_byte(b, 9, 34)) & 0 in
  10 + ((_k0 + _k1 + _k2) & 0);

effect(mmap)
fn lit_mode_pre(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 34) + buf_set_byte(b, 1, 109) + buf_set_byte(b, 2, 111) + buf_set_byte(b, 3, 100)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 101) + buf_set_byte(b, 5, 34) + buf_set_byte(b, 6, 58) + buf_set_byte(b, 7, 34)) & 0 in
  8 + ((_k0 + _k1) & 0);

effect(mmap)
fn lit_target_pre(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 34) + buf_set_byte(b, 1, 116) + buf_set_byte(b, 2, 97) + buf_set_byte(b, 3, 114)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 103) + buf_set_byte(b, 5, 101) + buf_set_byte(b, 6, 116) + buf_set_byte(b, 7, 34)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 58) + buf_set_byte(b, 9, 34)) & 0 in
  10 + ((_k0 + _k1 + _k2) & 0);

effect(mmap)
fn lit_outdir_pre(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 34) + buf_set_byte(b, 1, 111) + buf_set_byte(b, 2, 117) + buf_set_byte(b, 3, 116)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 68) + buf_set_byte(b, 5, 105) + buf_set_byte(b, 6, 114) + buf_set_byte(b, 7, 34)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 58) + buf_set_byte(b, 9, 34)) & 0 in
  10 + ((_k0 + _k1 + _k2) & 0);

effect(mmap)
fn lit_file_pre(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 34) + buf_set_byte(b, 1, 102) + buf_set_byte(b, 2, 105) + buf_set_byte(b, 3, 108)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 101) + buf_set_byte(b, 5, 34) + buf_set_byte(b, 6, 58) + buf_set_byte(b, 7, 34)) & 0 in
  8 + ((_k0 + _k1) & 0);

effect(mmap)
fn lit_entry_pre(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 34) + buf_set_byte(b, 1, 101) + buf_set_byte(b, 2, 110) + buf_set_byte(b, 3, 116)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 114) + buf_set_byte(b, 5, 121) + buf_set_byte(b, 6, 34) + buf_set_byte(b, 7, 58)) & 0 in
  let _k2 = buf_set_byte(b, 8, 34) in
  9 + ((_k0 + _k1 + _k2) & 0);

effect(mmap)
fn lit_flags_pre(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 34) + buf_set_byte(b, 1, 102) + buf_set_byte(b, 2, 108) + buf_set_byte(b, 3, 97)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 103) + buf_set_byte(b, 5, 115) + buf_set_byte(b, 6, 34) + buf_set_byte(b, 7, 58)) & 0 in
  let _k2 = buf_set_byte(b, 8, 123) in
  9 + ((_k0 + _k1 + _k2) & 0);

effect(mmap)
fn lit_pos_pre(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 34) + buf_set_byte(b, 1, 112) + buf_set_byte(b, 2, 111) + buf_set_byte(b, 3, 115)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 105) + buf_set_byte(b, 5, 116) + buf_set_byte(b, 6, 105) + buf_set_byte(b, 7, 111)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 110) + buf_set_byte(b, 9, 97) + buf_set_byte(b, 10, 108) + buf_set_byte(b, 11, 34)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 58) + buf_set_byte(b, 13, 91)) & 0 in
  14 + ((_k0 + _k1 + _k2 + _k3) & 0);

effect(mmap)
fn lit_targets_pre(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 34) + buf_set_byte(b, 1, 116) + buf_set_byte(b, 2, 97) + buf_set_byte(b, 3, 114)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 103) + buf_set_byte(b, 5, 101) + buf_set_byte(b, 6, 116) + buf_set_byte(b, 7, 115)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 34) + buf_set_byte(b, 9, 58) + buf_set_byte(b, 10, 91)) & 0 in
  11 + ((_k0 + _k1 + _k2) & 0);

effect(mmap)
