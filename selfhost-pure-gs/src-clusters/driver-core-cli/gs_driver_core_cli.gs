// ---- FIPS 180-4 SHA-256 ----
// SHA-256 primitives reused from selfhost-pure-gs/src-clusters/shared_sha256_pure.gs + std/hash_io.gs


// ---- string literals ----
effect(mmap)
fn lit_cmd_verify_stack(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 45) + buf_set_byte(b, 1, 45) + buf_set_byte(b, 2, 118) + buf_set_byte(b, 3, 101)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 114) + buf_set_byte(b, 5, 105) + buf_set_byte(b, 6, 102) + buf_set_byte(b, 7, 121)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 45) + buf_set_byte(b, 9, 115) + buf_set_byte(b, 10, 116) + buf_set_byte(b, 11, 97)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 99) + buf_set_byte(b, 13, 107) + buf_set_byte(b, 14, 0)) & 0 in
  15 + ((_k0 + _k1 + _k2 + _k3) & 0);

effect(mmap)
fn lit_cmd_json(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 45) + buf_set_byte(b, 1, 45) + buf_set_byte(b, 2, 106) + buf_set_byte(b, 3, 115)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 111) + buf_set_byte(b, 5, 110) + buf_set_byte(b, 6, 0)) & 0 in
  7 + ((_k0 + _k1) & 0);

effect(mmap)
fn lit_cmd_sha256(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 45) + buf_set_byte(b, 1, 45) + buf_set_byte(b, 2, 115) + buf_set_byte(b, 3, 104)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 97) + buf_set_byte(b, 5, 50) + buf_set_byte(b, 6, 53) + buf_set_byte(b, 7, 54)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 0)) & 0 in
  9 + ((_k0 + _k1 + _k2) & 0);

effect(mmap)
fn lit_cmd_check_elf64(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 45) + buf_set_byte(b, 1, 45) + buf_set_byte(b, 2, 99) + buf_set_byte(b, 3, 104)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 101) + buf_set_byte(b, 5, 99) + buf_set_byte(b, 6, 107) + buf_set_byte(b, 7, 45)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 101) + buf_set_byte(b, 9, 108) + buf_set_byte(b, 10, 102) + buf_set_byte(b, 11, 54)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 52) + buf_set_byte(b, 13, 0)) & 0 in
  14 + ((_k0 + _k1 + _k2 + _k3) & 0);

effect(mmap)
fn lit_launcher(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 115) + buf_set_byte(b, 1, 101) + buf_set_byte(b, 2, 108) + buf_set_byte(b, 3, 102)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 104) + buf_set_byte(b, 5, 111) + buf_set_byte(b, 6, 115) + buf_set_byte(b, 7, 116)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 45) + buf_set_byte(b, 9, 112) + buf_set_byte(b, 10, 117) + buf_set_byte(b, 11, 114)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 101) + buf_set_byte(b, 13, 45) + buf_set_byte(b, 14, 103) + buf_set_byte(b, 15, 115)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 47) + buf_set_byte(b, 17, 98) + buf_set_byte(b, 18, 105) + buf_set_byte(b, 19, 110)) & 0 in
  let _k5 = (buf_set_byte(b, 20, 47) + buf_set_byte(b, 21, 103) + buf_set_byte(b, 22, 115) + buf_set_byte(b, 23, 95)) & 0 in
  let _k6 = (buf_set_byte(b, 24, 108) + buf_set_byte(b, 25, 97) + buf_set_byte(b, 26, 117) + buf_set_byte(b, 27, 110)) & 0 in
  let _k7 = (buf_set_byte(b, 28, 99) + buf_set_byte(b, 29, 104) + buf_set_byte(b, 30, 101) + buf_set_byte(b, 31, 114)) & 0 in
  let _k8 = (buf_set_byte(b, 32, 95) + buf_set_byte(b, 33, 112) + buf_set_byte(b, 34, 50) + buf_set_byte(b, 35, 46)) & 0 in
  let _k9 = (buf_set_byte(b, 36, 101) + buf_set_byte(b, 37, 108) + buf_set_byte(b, 38, 102) + buf_set_byte(b, 39, 0)) & 0 in
  40 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5 + _k6 + _k7 + _k8 + _k9) & 0);

effect(mmap)
fn lit_s1(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 115) + buf_set_byte(b, 1, 101) + buf_set_byte(b, 2, 108) + buf_set_byte(b, 3, 102)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 104) + buf_set_byte(b, 5, 111) + buf_set_byte(b, 6, 115) + buf_set_byte(b, 7, 116)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 45) + buf_set_byte(b, 9, 112) + buf_set_byte(b, 10, 117) + buf_set_byte(b, 11, 114)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 101) + buf_set_byte(b, 13, 45) + buf_set_byte(b, 14, 103) + buf_set_byte(b, 15, 115)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 47) + buf_set_byte(b, 17, 103) + buf_set_byte(b, 18, 101) + buf_set_byte(b, 19, 110)) & 0 in
  let _k5 = (buf_set_byte(b, 20, 47) + buf_set_byte(b, 21, 110) + buf_set_byte(b, 22, 97) + buf_set_byte(b, 23, 116)) & 0 in
  let _k6 = (buf_set_byte(b, 24, 105) + buf_set_byte(b, 25, 118) + buf_set_byte(b, 26, 101) + buf_set_byte(b, 27, 45)) & 0 in
  let _k7 = (buf_set_byte(b, 28, 115) + buf_set_byte(b, 29, 111) + buf_set_byte(b, 30, 117) + buf_set_byte(b, 31, 114)) & 0 in
  let _k8 = (buf_set_byte(b, 32, 99) + buf_set_byte(b, 33, 101) + buf_set_byte(b, 34, 45) + buf_set_byte(b, 35, 105)) & 0 in
  let _k9 = (buf_set_byte(b, 36, 110) + buf_set_byte(b, 37, 118) + buf_set_byte(b, 38, 101) + buf_set_byte(b, 39, 110)) & 0 in
  let _k10 = (buf_set_byte(b, 40, 116) + buf_set_byte(b, 41, 111) + buf_set_byte(b, 42, 114) + buf_set_byte(b, 43, 121)) & 0 in
  let _k11 = (buf_set_byte(b, 44, 45) + buf_set_byte(b, 45, 98) + buf_set_byte(b, 46, 117) + buf_set_byte(b, 47, 105)) & 0 in
  let _k12 = (buf_set_byte(b, 48, 108) + buf_set_byte(b, 49, 100) + buf_set_byte(b, 50, 101) + buf_set_byte(b, 51, 114)) & 0 in
  let _k13 = (buf_set_byte(b, 52, 45) + buf_set_byte(b, 53, 108) + buf_set_byte(b, 54, 105) + buf_set_byte(b, 55, 110)) & 0 in
  let _k14 = (buf_set_byte(b, 56, 117) + buf_set_byte(b, 57, 120) + buf_set_byte(b, 58, 46) + buf_set_byte(b, 59, 101)) & 0 in
  let _k15 = (buf_set_byte(b, 60, 108) + buf_set_byte(b, 61, 102) + buf_set_byte(b, 62, 0)) & 0 in
  63 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5 + _k6 + _k7 + _k8 + _k9 + _k10 + _k11 + _k12 + _k13 + _k14 + _k15) & 0);

effect(mmap)
fn lit_s2(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 115) + buf_set_byte(b, 1, 101) + buf_set_byte(b, 2, 108) + buf_set_byte(b, 3, 102)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 104) + buf_set_byte(b, 5, 111) + buf_set_byte(b, 6, 115) + buf_set_byte(b, 7, 116)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 45) + buf_set_byte(b, 9, 112) + buf_set_byte(b, 10, 117) + buf_set_byte(b, 11, 114)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 101) + buf_set_byte(b, 13, 45) + buf_set_byte(b, 14, 103) + buf_set_byte(b, 15, 115)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 47) + buf_set_byte(b, 17, 103) + buf_set_byte(b, 18, 101) + buf_set_byte(b, 19, 110)) & 0 in
  let _k5 = (buf_set_byte(b, 20, 47) + buf_set_byte(b, 21, 110) + buf_set_byte(b, 22, 97) + buf_set_byte(b, 23, 116)) & 0 in
  let _k6 = (buf_set_byte(b, 24, 105) + buf_set_byte(b, 25, 118) + buf_set_byte(b, 26, 101) + buf_set_byte(b, 27, 45)) & 0 in
  let _k7 = (buf_set_byte(b, 28, 115) + buf_set_byte(b, 29, 111) + buf_set_byte(b, 30, 117) + buf_set_byte(b, 31, 114)) & 0 in
  let _k8 = (buf_set_byte(b, 32, 99) + buf_set_byte(b, 33, 101) + buf_set_byte(b, 34, 45) + buf_set_byte(b, 35, 105)) & 0 in
  let _k9 = (buf_set_byte(b, 36, 110) + buf_set_byte(b, 37, 118) + buf_set_byte(b, 38, 101) + buf_set_byte(b, 39, 110)) & 0 in
  let _k10 = (buf_set_byte(b, 40, 116) + buf_set_byte(b, 41, 111) + buf_set_byte(b, 42, 114) + buf_set_byte(b, 43, 121)) & 0 in
  let _k11 = (buf_set_byte(b, 44, 45) + buf_set_byte(b, 45, 114) + buf_set_byte(b, 46, 101) + buf_set_byte(b, 47, 115)) & 0 in
  let _k12 = (buf_set_byte(b, 48, 111) + buf_set_byte(b, 49, 108) + buf_set_byte(b, 50, 118) + buf_set_byte(b, 51, 101)) & 0 in
  let _k13 = (buf_set_byte(b, 52, 114) + buf_set_byte(b, 53, 45) + buf_set_byte(b, 54, 108) + buf_set_byte(b, 55, 105)) & 0 in
  let _k14 = (buf_set_byte(b, 56, 110) + buf_set_byte(b, 57, 117) + buf_set_byte(b, 58, 120) + buf_set_byte(b, 59, 46)) & 0 in
  let _k15 = (buf_set_byte(b, 60, 101) + buf_set_byte(b, 61, 108) + buf_set_byte(b, 62, 102) + buf_set_byte(b, 63, 0)) & 0 in
  64 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5 + _k6 + _k7 + _k8 + _k9 + _k10 + _k11 + _k12 + _k13 + _k14 + _k15) & 0);

effect(mmap)
fn lit_s3(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 115) + buf_set_byte(b, 1, 101) + buf_set_byte(b, 2, 108) + buf_set_byte(b, 3, 102)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 104) + buf_set_byte(b, 5, 111) + buf_set_byte(b, 6, 115) + buf_set_byte(b, 7, 116)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 45) + buf_set_byte(b, 9, 112) + buf_set_byte(b, 10, 117) + buf_set_byte(b, 11, 114)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 101) + buf_set_byte(b, 13, 45) + buf_set_byte(b, 14, 103) + buf_set_byte(b, 15, 115)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 47) + buf_set_byte(b, 17, 103) + buf_set_byte(b, 18, 101) + buf_set_byte(b, 19, 110)) & 0 in
  let _k5 = (buf_set_byte(b, 20, 47) + buf_set_byte(b, 21, 110) + buf_set_byte(b, 22, 97) + buf_set_byte(b, 23, 116)) & 0 in
  let _k6 = (buf_set_byte(b, 24, 105) + buf_set_byte(b, 25, 118) + buf_set_byte(b, 26, 101) + buf_set_byte(b, 27, 45)) & 0 in
  let _k7 = (buf_set_byte(b, 28, 114) + buf_set_byte(b, 29, 101) + buf_set_byte(b, 30, 99) + buf_set_byte(b, 31, 111)) & 0 in
  let _k8 = (buf_set_byte(b, 32, 114) + buf_set_byte(b, 33, 100) + buf_set_byte(b, 34, 45) + buf_set_byte(b, 35, 112)) & 0 in
  let _k9 = (buf_set_byte(b, 36, 114) + buf_set_byte(b, 37, 111) + buf_set_byte(b, 38, 106) + buf_set_byte(b, 39, 101)) & 0 in
  let _k10 = (buf_set_byte(b, 40, 99) + buf_set_byte(b, 41, 116) + buf_set_byte(b, 42, 111) + buf_set_byte(b, 43, 114)) & 0 in
  let _k11 = (buf_set_byte(b, 44, 45) + buf_set_byte(b, 45, 108) + buf_set_byte(b, 46, 105) + buf_set_byte(b, 47, 110)) & 0 in
  let _k12 = (buf_set_byte(b, 48, 117) + buf_set_byte(b, 49, 120) + buf_set_byte(b, 50, 46) + buf_set_byte(b, 51, 101)) & 0 in
  let _k13 = (buf_set_byte(b, 52, 108) + buf_set_byte(b, 53, 102) + buf_set_byte(b, 54, 0)) & 0 in
  55 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5 + _k6 + _k7 + _k8 + _k9 + _k10 + _k11 + _k12 + _k13) & 0);

effect(mmap)
fn lit_s4(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 115) + buf_set_byte(b, 1, 101) + buf_set_byte(b, 2, 108) + buf_set_byte(b, 3, 102)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 104) + buf_set_byte(b, 5, 111) + buf_set_byte(b, 6, 115) + buf_set_byte(b, 7, 116)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 45) + buf_set_byte(b, 9, 112) + buf_set_byte(b, 10, 117) + buf_set_byte(b, 11, 114)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 101) + buf_set_byte(b, 13, 45) + buf_set_byte(b, 14, 103) + buf_set_byte(b, 15, 115)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 47) + buf_set_byte(b, 17, 103) + buf_set_byte(b, 18, 101) + buf_set_byte(b, 19, 110)) & 0 in
  let _k5 = (buf_set_byte(b, 20, 47) + buf_set_byte(b, 21, 110) + buf_set_byte(b, 22, 97) + buf_set_byte(b, 23, 116)) & 0 in
  let _k6 = (buf_set_byte(b, 24, 105) + buf_set_byte(b, 25, 118) + buf_set_byte(b, 26, 101) + buf_set_byte(b, 27, 45)) & 0 in
  let _k7 = (buf_set_byte(b, 28, 114) + buf_set_byte(b, 29, 101) + buf_set_byte(b, 30, 99) + buf_set_byte(b, 31, 111)) & 0 in
  let _k8 = (buf_set_byte(b, 32, 114) + buf_set_byte(b, 33, 100) + buf_set_byte(b, 34, 45) + buf_set_byte(b, 35, 101)) & 0 in
  let _k9 = (buf_set_byte(b, 36, 109) + buf_set_byte(b, 37, 105) + buf_set_byte(b, 38, 116) + buf_set_byte(b, 39, 116)) & 0 in
  let _k10 = (buf_set_byte(b, 40, 101) + buf_set_byte(b, 41, 114) + buf_set_byte(b, 42, 45) + buf_set_byte(b, 43, 108)) & 0 in
  let _k11 = (buf_set_byte(b, 44, 105) + buf_set_byte(b, 45, 110) + buf_set_byte(b, 46, 117) + buf_set_byte(b, 47, 120)) & 0 in
  let _k12 = (buf_set_byte(b, 48, 46) + buf_set_byte(b, 49, 101) + buf_set_byte(b, 50, 108) + buf_set_byte(b, 51, 102)) & 0 in
  let _k13 = (buf_set_byte(b, 52, 0)) & 0 in
  53 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5 + _k6 + _k7 + _k8 + _k9 + _k10 + _k11 + _k12 + _k13) & 0);

effect(mmap)
fn lit_s5(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 115) + buf_set_byte(b, 1, 101) + buf_set_byte(b, 2, 108) + buf_set_byte(b, 3, 102)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 104) + buf_set_byte(b, 5, 111) + buf_set_byte(b, 6, 115) + buf_set_byte(b, 7, 116)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 45) + buf_set_byte(b, 9, 112) + buf_set_byte(b, 10, 117) + buf_set_byte(b, 11, 114)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 101) + buf_set_byte(b, 13, 45) + buf_set_byte(b, 14, 103) + buf_set_byte(b, 15, 115)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 47) + buf_set_byte(b, 17, 103) + buf_set_byte(b, 18, 101) + buf_set_byte(b, 19, 110)) & 0 in
  let _k5 = (buf_set_byte(b, 20, 47) + buf_set_byte(b, 21, 110) + buf_set_byte(b, 22, 97) + buf_set_byte(b, 23, 116)) & 0 in
  let _k6 = (buf_set_byte(b, 24, 105) + buf_set_byte(b, 25, 118) + buf_set_byte(b, 26, 101) + buf_set_byte(b, 27, 45)) & 0 in
  let _k7 = (buf_set_byte(b, 28, 114) + buf_set_byte(b, 29, 101) + buf_set_byte(b, 30, 99) + buf_set_byte(b, 31, 111)) & 0 in
  let _k8 = (buf_set_byte(b, 32, 114) + buf_set_byte(b, 33, 100) + buf_set_byte(b, 34, 45) + buf_set_byte(b, 35, 101)) & 0 in
  let _k9 = (buf_set_byte(b, 36, 108) + buf_set_byte(b, 37, 102) + buf_set_byte(b, 38, 45) + buf_set_byte(b, 39, 108)) & 0 in
  let _k10 = (buf_set_byte(b, 40, 105) + buf_set_byte(b, 41, 110) + buf_set_byte(b, 42, 107) + buf_set_byte(b, 43, 101)) & 0 in
  let _k11 = (buf_set_byte(b, 44, 114) + buf_set_byte(b, 45, 45) + buf_set_byte(b, 46, 108) + buf_set_byte(b, 47, 105)) & 0 in
  let _k12 = (buf_set_byte(b, 48, 110) + buf_set_byte(b, 49, 117) + buf_set_byte(b, 50, 120) + buf_set_byte(b, 51, 46)) & 0 in
  let _k13 = (buf_set_byte(b, 52, 101) + buf_set_byte(b, 53, 108) + buf_set_byte(b, 54, 102) + buf_set_byte(b, 55, 0)) & 0 in
  56 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5 + _k6 + _k7 + _k8 + _k9 + _k10 + _k11 + _k12 + _k13) & 0);

effect(mmap)
fn lit_usage_sha(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 85) + buf_set_byte(b, 1, 115) + buf_set_byte(b, 2, 97) + buf_set_byte(b, 3, 103)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 101) + buf_set_byte(b, 5, 58) + buf_set_byte(b, 6, 32) + buf_set_byte(b, 7, 103)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 115) + buf_set_byte(b, 9, 95) + buf_set_byte(b, 10, 100) + buf_set_byte(b, 11, 114)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 105) + buf_set_byte(b, 13, 118) + buf_set_byte(b, 14, 101) + buf_set_byte(b, 15, 114)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 95) + buf_set_byte(b, 17, 112) + buf_set_byte(b, 18, 51) + buf_set_byte(b, 19, 46)) & 0 in
  let _k5 = (buf_set_byte(b, 20, 101) + buf_set_byte(b, 21, 108) + buf_set_byte(b, 22, 102) + buf_set_byte(b, 23, 32)) & 0 in
  let _k6 = (buf_set_byte(b, 24, 45) + buf_set_byte(b, 25, 45) + buf_set_byte(b, 26, 115) + buf_set_byte(b, 27, 104)) & 0 in
  let _k7 = (buf_set_byte(b, 28, 97) + buf_set_byte(b, 29, 50) + buf_set_byte(b, 30, 53) + buf_set_byte(b, 31, 54)) & 0 in
  let _k8 = (buf_set_byte(b, 32, 32) + buf_set_byte(b, 33, 60) + buf_set_byte(b, 34, 102) + buf_set_byte(b, 35, 105)) & 0 in
  let _k9 = (buf_set_byte(b, 36, 108) + buf_set_byte(b, 37, 101) + buf_set_byte(b, 38, 62) + buf_set_byte(b, 39, 10)) & 0 in
  40 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5 + _k6 + _k7 + _k8 + _k9) & 0);

effect(mmap)
fn lit_usage_elf(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 85) + buf_set_byte(b, 1, 115) + buf_set_byte(b, 2, 97) + buf_set_byte(b, 3, 103)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 101) + buf_set_byte(b, 5, 58) + buf_set_byte(b, 6, 32) + buf_set_byte(b, 7, 103)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 115) + buf_set_byte(b, 9, 95) + buf_set_byte(b, 10, 100) + buf_set_byte(b, 11, 114)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 105) + buf_set_byte(b, 13, 118) + buf_set_byte(b, 14, 101) + buf_set_byte(b, 15, 114)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 95) + buf_set_byte(b, 17, 112) + buf_set_byte(b, 18, 51) + buf_set_byte(b, 19, 46)) & 0 in
  let _k5 = (buf_set_byte(b, 20, 101) + buf_set_byte(b, 21, 108) + buf_set_byte(b, 22, 102) + buf_set_byte(b, 23, 32)) & 0 in
  let _k6 = (buf_set_byte(b, 24, 45) + buf_set_byte(b, 25, 45) + buf_set_byte(b, 26, 99) + buf_set_byte(b, 27, 104)) & 0 in
  let _k7 = (buf_set_byte(b, 28, 101) + buf_set_byte(b, 29, 99) + buf_set_byte(b, 30, 107) + buf_set_byte(b, 31, 45)) & 0 in
  let _k8 = (buf_set_byte(b, 32, 101) + buf_set_byte(b, 33, 108) + buf_set_byte(b, 34, 102) + buf_set_byte(b, 35, 54)) & 0 in
  let _k9 = (buf_set_byte(b, 36, 52) + buf_set_byte(b, 37, 32) + buf_set_byte(b, 38, 60) + buf_set_byte(b, 39, 102)) & 0 in
  let _k10 = (buf_set_byte(b, 40, 105) + buf_set_byte(b, 41, 108) + buf_set_byte(b, 42, 101) + buf_set_byte(b, 43, 62)) & 0 in
  let _k11 = (buf_set_byte(b, 44, 10)) & 0 in
  45 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5 + _k6 + _k7 + _k8 + _k9 + _k10 + _k11) & 0);

effect(mmap)
fn lit_usage_main(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 85) + buf_set_byte(b, 1, 115) + buf_set_byte(b, 2, 97) + buf_set_byte(b, 3, 103)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 101) + buf_set_byte(b, 5, 58) + buf_set_byte(b, 6, 32) + buf_set_byte(b, 7, 103)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 115) + buf_set_byte(b, 9, 95) + buf_set_byte(b, 10, 100) + buf_set_byte(b, 11, 114)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 105) + buf_set_byte(b, 13, 118) + buf_set_byte(b, 14, 101) + buf_set_byte(b, 15, 114)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 95) + buf_set_byte(b, 17, 112) + buf_set_byte(b, 18, 51) + buf_set_byte(b, 19, 46)) & 0 in
  let _k5 = (buf_set_byte(b, 20, 101) + buf_set_byte(b, 21, 108) + buf_set_byte(b, 22, 102) + buf_set_byte(b, 23, 32)) & 0 in
  let _k6 = (buf_set_byte(b, 24, 91) + buf_set_byte(b, 25, 45) + buf_set_byte(b, 26, 45) + buf_set_byte(b, 27, 118)) & 0 in
  let _k7 = (buf_set_byte(b, 28, 101) + buf_set_byte(b, 29, 114) + buf_set_byte(b, 30, 105) + buf_set_byte(b, 31, 102)) & 0 in
  let _k8 = (buf_set_byte(b, 32, 121) + buf_set_byte(b, 33, 45) + buf_set_byte(b, 34, 115) + buf_set_byte(b, 35, 116)) & 0 in
  let _k9 = (buf_set_byte(b, 36, 97) + buf_set_byte(b, 37, 99) + buf_set_byte(b, 38, 107) + buf_set_byte(b, 39, 124)) & 0 in
  let _k10 = (buf_set_byte(b, 40, 45) + buf_set_byte(b, 41, 45) + buf_set_byte(b, 42, 102) + buf_set_byte(b, 43, 105)) & 0 in
  let _k11 = (buf_set_byte(b, 44, 120) + buf_set_byte(b, 45, 101) + buf_set_byte(b, 46, 100) + buf_set_byte(b, 47, 45)) & 0 in
  let _k12 = (buf_set_byte(b, 48, 112) + buf_set_byte(b, 49, 111) + buf_set_byte(b, 50, 105) + buf_set_byte(b, 51, 110)) & 0 in
  let _k13 = (buf_set_byte(b, 52, 116) + buf_set_byte(b, 53, 93) + buf_set_byte(b, 54, 32) + buf_set_byte(b, 55, 91)) & 0 in
  let _k14 = (buf_set_byte(b, 56, 45) + buf_set_byte(b, 57, 45) + buf_set_byte(b, 58, 106) + buf_set_byte(b, 59, 115)) & 0 in
  let _k15 = (buf_set_byte(b, 60, 111) + buf_set_byte(b, 61, 110) + buf_set_byte(b, 62, 93) + buf_set_byte(b, 63, 10)) & 0 in
  let _k16 = (buf_set_byte(b, 64, 32) + buf_set_byte(b, 65, 32) + buf_set_byte(b, 66, 32) + buf_set_byte(b, 67, 32)) & 0 in
  let _k17 = (buf_set_byte(b, 68, 32) + buf_set_byte(b, 69, 32) + buf_set_byte(b, 70, 32) + buf_set_byte(b, 71, 103)) & 0 in
  let _k18 = (buf_set_byte(b, 72, 115) + buf_set_byte(b, 73, 95) + buf_set_byte(b, 74, 100) + buf_set_byte(b, 75, 114)) & 0 in
  let _k19 = (buf_set_byte(b, 76, 105) + buf_set_byte(b, 77, 118) + buf_set_byte(b, 78, 101) + buf_set_byte(b, 79, 114)) & 0 in
  let _k20 = (buf_set_byte(b, 80, 95) + buf_set_byte(b, 81, 112) + buf_set_byte(b, 82, 51) + buf_set_byte(b, 83, 46)) & 0 in
  let _k21 = (buf_set_byte(b, 84, 101) + buf_set_byte(b, 85, 108) + buf_set_byte(b, 86, 102) + buf_set_byte(b, 87, 32)) & 0 in
  let _k22 = (buf_set_byte(b, 88, 45) + buf_set_byte(b, 89, 45) + buf_set_byte(b, 90, 115) + buf_set_byte(b, 91, 104)) & 0 in
  let _k23 = (buf_set_byte(b, 92, 97) + buf_set_byte(b, 93, 50) + buf_set_byte(b, 94, 53) + buf_set_byte(b, 95, 54)) & 0 in
  let _k24 = (buf_set_byte(b, 96, 32) + buf_set_byte(b, 97, 60) + buf_set_byte(b, 98, 102) + buf_set_byte(b, 99, 105)) & 0 in
  let _k25 = (buf_set_byte(b, 100, 108) + buf_set_byte(b, 101, 101) + buf_set_byte(b, 102, 62) + buf_set_byte(b, 103, 10)) & 0 in
  let _k26 = (buf_set_byte(b, 104, 32) + buf_set_byte(b, 105, 32) + buf_set_byte(b, 106, 32) + buf_set_byte(b, 107, 32)) & 0 in
  let _k27 = (buf_set_byte(b, 108, 32) + buf_set_byte(b, 109, 32) + buf_set_byte(b, 110, 32) + buf_set_byte(b, 111, 103)) & 0 in
  let _k28 = (buf_set_byte(b, 112, 115) + buf_set_byte(b, 113, 95) + buf_set_byte(b, 114, 100) + buf_set_byte(b, 115, 114)) & 0 in
  let _k29 = (buf_set_byte(b, 116, 105) + buf_set_byte(b, 117, 118) + buf_set_byte(b, 118, 101) + buf_set_byte(b, 119, 114)) & 0 in
  let _k30 = (buf_set_byte(b, 120, 95) + buf_set_byte(b, 121, 112) + buf_set_byte(b, 122, 51) + buf_set_byte(b, 123, 46)) & 0 in
  let _k31 = (buf_set_byte(b, 124, 101) + buf_set_byte(b, 125, 108) + buf_set_byte(b, 126, 102) + buf_set_byte(b, 127, 32)) & 0 in
  let _k32 = (buf_set_byte(b, 128, 45) + buf_set_byte(b, 129, 45) + buf_set_byte(b, 130, 99) + buf_set_byte(b, 131, 104)) & 0 in
  let _k33 = (buf_set_byte(b, 132, 101) + buf_set_byte(b, 133, 99) + buf_set_byte(b, 134, 107) + buf_set_byte(b, 135, 45)) & 0 in
  let _k34 = (buf_set_byte(b, 136, 101) + buf_set_byte(b, 137, 108) + buf_set_byte(b, 138, 102) + buf_set_byte(b, 139, 54)) & 0 in
  let _k35 = (buf_set_byte(b, 140, 52) + buf_set_byte(b, 141, 32) + buf_set_byte(b, 142, 60) + buf_set_byte(b, 143, 102)) & 0 in
  let _k36 = (buf_set_byte(b, 144, 105) + buf_set_byte(b, 145, 108) + buf_set_byte(b, 146, 101) + buf_set_byte(b, 147, 62)) & 0 in
  let _k37 = (buf_set_byte(b, 148, 10)) & 0 in
  149 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5 + _k6 + _k7 + _k8 + _k9 + _k10 + _k11 + _k12 + _k13 + _k14 + _k15 + _k16 + _k17 + _k18 + _k19 + _k20 + _k21 + _k22 + _k23 + _k24 + _k25 + _k26 + _k27 + _k28 + _k29 + _k30 + _k31 + _k32 + _k33 + _k34 + _k35 + _k36 + _k37) & 0);

effect(mmap)
fn lit_vs_pass(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 71) + buf_set_byte(b, 1, 83) + buf_set_byte(b, 2, 95) + buf_set_byte(b, 3, 68)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 82) + buf_set_byte(b, 5, 73) + buf_set_byte(b, 6, 86) + buf_set_byte(b, 7, 69)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 82) + buf_set_byte(b, 9, 95) + buf_set_byte(b, 10, 80) + buf_set_byte(b, 11, 51)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 95) + buf_set_byte(b, 13, 83) + buf_set_byte(b, 14, 84) + buf_set_byte(b, 15, 65)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 67) + buf_set_byte(b, 17, 75) + buf_set_byte(b, 18, 61) + buf_set_byte(b, 19, 80)) & 0 in
  let _k5 = (buf_set_byte(b, 20, 65) + buf_set_byte(b, 21, 83) + buf_set_byte(b, 22, 83) + buf_set_byte(b, 23, 32)) & 0 in
  let _k6 = (buf_set_byte(b, 24, 108) + buf_set_byte(b, 25, 97) + buf_set_byte(b, 26, 117) + buf_set_byte(b, 27, 110)) & 0 in
  let _k7 = (buf_set_byte(b, 28, 99) + buf_set_byte(b, 29, 104) + buf_set_byte(b, 30, 101) + buf_set_byte(b, 31, 114)) & 0 in
  let _k8 = (buf_set_byte(b, 32, 61)) & 0 in
  33 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5 + _k6 + _k7 + _k8) & 0);

effect(mmap)
fn lit_vs_fail(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 71) + buf_set_byte(b, 1, 83) + buf_set_byte(b, 2, 95) + buf_set_byte(b, 3, 68)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 82) + buf_set_byte(b, 5, 73) + buf_set_byte(b, 6, 86) + buf_set_byte(b, 7, 69)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 82) + buf_set_byte(b, 9, 95) + buf_set_byte(b, 10, 80) + buf_set_byte(b, 11, 51)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 95) + buf_set_byte(b, 13, 83) + buf_set_byte(b, 14, 84) + buf_set_byte(b, 15, 65)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 67) + buf_set_byte(b, 17, 75) + buf_set_byte(b, 18, 61) + buf_set_byte(b, 19, 70)) & 0 in
  let _k5 = (buf_set_byte(b, 20, 65) + buf_set_byte(b, 21, 73) + buf_set_byte(b, 22, 76) + buf_set_byte(b, 23, 32)) & 0 in
  let _k6 = (buf_set_byte(b, 24, 108) + buf_set_byte(b, 25, 97) + buf_set_byte(b, 26, 117) + buf_set_byte(b, 27, 110)) & 0 in
  let _k7 = (buf_set_byte(b, 28, 99) + buf_set_byte(b, 29, 104) + buf_set_byte(b, 30, 101) + buf_set_byte(b, 31, 114)) & 0 in
  let _k8 = (buf_set_byte(b, 32, 61)) & 0 in
  33 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5 + _k6 + _k7 + _k8) & 0);

effect(mmap)
fn lit_vs_mid(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 66) + buf_set_byte(b, 1, 32) + buf_set_byte(b, 2, 115) + buf_set_byte(b, 3, 49)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 95) + buf_set_byte(b, 5, 115) + buf_set_byte(b, 6, 53) + buf_set_byte(b, 7, 95)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 116) + buf_set_byte(b, 9, 111) + buf_set_byte(b, 10, 116) + buf_set_byte(b, 11, 97)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 108) + buf_set_byte(b, 13, 61)) & 0 in
  14 + ((_k0 + _k1 + _k2 + _k3) & 0);

effect(mmap)
fn lit_vs_tc(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 66) + buf_set_byte(b, 1, 32) + buf_set_byte(b, 2, 116) + buf_set_byte(b, 3, 99)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 61)) & 0 in
  5 + ((_k0 + _k1) & 0);

effect(mmap)
fn lit_vs_j_pre(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 123) + buf_set_byte(b, 1, 34) + buf_set_byte(b, 2, 109) + buf_set_byte(b, 3, 111)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 100) + buf_set_byte(b, 5, 101) + buf_set_byte(b, 6, 34) + buf_set_byte(b, 7, 58)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 34) + buf_set_byte(b, 9, 118) + buf_set_byte(b, 10, 101) + buf_set_byte(b, 11, 114)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 105) + buf_set_byte(b, 13, 102) + buf_set_byte(b, 14, 121) + buf_set_byte(b, 15, 45)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 115) + buf_set_byte(b, 17, 116) + buf_set_byte(b, 18, 97) + buf_set_byte(b, 19, 99)) & 0 in
  let _k5 = (buf_set_byte(b, 20, 107) + buf_set_byte(b, 21, 34) + buf_set_byte(b, 22, 44) + buf_set_byte(b, 23, 34)) & 0 in
  let _k6 = (buf_set_byte(b, 24, 115) + buf_set_byte(b, 25, 116) + buf_set_byte(b, 26, 97) + buf_set_byte(b, 27, 116)) & 0 in
  let _k7 = (buf_set_byte(b, 28, 117) + buf_set_byte(b, 29, 115) + buf_set_byte(b, 30, 34) + buf_set_byte(b, 31, 58)) & 0 in
  let _k8 = (buf_set_byte(b, 32, 34)) & 0 in
  33 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5 + _k6 + _k7 + _k8) & 0);

effect(mmap)
fn lit_pass(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 80) + buf_set_byte(b, 1, 65) + buf_set_byte(b, 2, 83) + buf_set_byte(b, 3, 83)) & 0 in
  4 + ((_k0) & 0);

effect(mmap)
fn lit_fail(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 70) + buf_set_byte(b, 1, 65) + buf_set_byte(b, 2, 73) + buf_set_byte(b, 3, 76)) & 0 in
  4 + ((_k0) & 0);

effect(mmap)
fn lit_vs_j_lb(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 34) + buf_set_byte(b, 1, 44) + buf_set_byte(b, 2, 34) + buf_set_byte(b, 3, 108)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 97) + buf_set_byte(b, 5, 117) + buf_set_byte(b, 6, 110) + buf_set_byte(b, 7, 99)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 104) + buf_set_byte(b, 9, 101) + buf_set_byte(b, 10, 114) + buf_set_byte(b, 11, 95)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 98) + buf_set_byte(b, 13, 121) + buf_set_byte(b, 14, 116) + buf_set_byte(b, 15, 101)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 115) + buf_set_byte(b, 17, 34) + buf_set_byte(b, 18, 58)) & 0 in
  19 + ((_k0 + _k1 + _k2 + _k3 + _k4) & 0);

effect(mmap)
fn lit_vs_j_lz(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 44) + buf_set_byte(b, 1, 34) + buf_set_byte(b, 2, 108) + buf_set_byte(b, 3, 97)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 117) + buf_set_byte(b, 5, 110) + buf_set_byte(b, 6, 99) + buf_set_byte(b, 7, 104)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 101) + buf_set_byte(b, 9, 114) + buf_set_byte(b, 10, 95) + buf_set_byte(b, 11, 122)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 101) + buf_set_byte(b, 13, 114) + buf_set_byte(b, 14, 111) + buf_set_byte(b, 15, 95)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 108) + buf_set_byte(b, 17, 105) + buf_set_byte(b, 18, 98) + buf_set_byte(b, 19, 99)) & 0 in
  let _k5 = (buf_set_byte(b, 20, 34) + buf_set_byte(b, 21, 58)) & 0 in
  22 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5) & 0);

effect(mmap)
fn lit_vs_j_sp(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 44) + buf_set_byte(b, 1, 34) + buf_set_byte(b, 2, 115) + buf_set_byte(b, 3, 116)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 97) + buf_set_byte(b, 5, 103) + buf_set_byte(b, 6, 101) + buf_set_byte(b, 7, 115)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 95) + buf_set_byte(b, 9, 112) + buf_set_byte(b, 10, 114) + buf_set_byte(b, 11, 101)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 115) + buf_set_byte(b, 13, 101) + buf_set_byte(b, 14, 110) + buf_set_byte(b, 15, 116)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 34) + buf_set_byte(b, 17, 58)) & 0 in
  18 + ((_k0 + _k1 + _k2 + _k3 + _k4) & 0);

effect(mmap)
fn lit_vs_j_sz(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 44) + buf_set_byte(b, 1, 34) + buf_set_byte(b, 2, 115) + buf_set_byte(b, 3, 116)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 97) + buf_set_byte(b, 5, 103) + buf_set_byte(b, 6, 101) + buf_set_byte(b, 7, 115)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 95) + buf_set_byte(b, 9, 122) + buf_set_byte(b, 10, 101) + buf_set_byte(b, 11, 114)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 111) + buf_set_byte(b, 13, 95) + buf_set_byte(b, 14, 108) + buf_set_byte(b, 15, 105)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 98) + buf_set_byte(b, 17, 99) + buf_set_byte(b, 18, 34) + buf_set_byte(b, 19, 58)) & 0 in
  20 + ((_k0 + _k1 + _k2 + _k3 + _k4) & 0);

effect(mmap)
fn lit_vs_j_sb(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 44) + buf_set_byte(b, 1, 34) + buf_set_byte(b, 2, 115) + buf_set_byte(b, 3, 49)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 95) + buf_set_byte(b, 5, 115) + buf_set_byte(b, 6, 53) + buf_set_byte(b, 7, 95)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 98) + buf_set_byte(b, 9, 121) + buf_set_byte(b, 10, 116) + buf_set_byte(b, 11, 101)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 115) + buf_set_byte(b, 13, 34) + buf_set_byte(b, 14, 58)) & 0 in
  15 + ((_k0 + _k1 + _k2 + _k3) & 0);

effect(mmap)
fn lit_vs_j_tc(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 44) + buf_set_byte(b, 1, 34) + buf_set_byte(b, 2, 116) + buf_set_byte(b, 3, 99)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 95) + buf_set_byte(b, 5, 102) + buf_set_byte(b, 6, 112) + buf_set_byte(b, 7, 34)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 58) + buf_set_byte(b, 9, 34)) & 0 in
  10 + ((_k0 + _k1 + _k2) & 0);

effect(mmap)
fn lit_elf_pass(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 69) + buf_set_byte(b, 1, 76) + buf_set_byte(b, 2, 70) + buf_set_byte(b, 3, 54)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 52) + buf_set_byte(b, 5, 95) + buf_set_byte(b, 6, 90) + buf_set_byte(b, 7, 69)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 82) + buf_set_byte(b, 9, 79) + buf_set_byte(b, 10, 95) + buf_set_byte(b, 11, 76)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 73) + buf_set_byte(b, 13, 66) + buf_set_byte(b, 14, 67) + buf_set_byte(b, 15, 61)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 80) + buf_set_byte(b, 17, 65) + buf_set_byte(b, 18, 83) + buf_set_byte(b, 19, 83)) & 0 in
  let _k5 = (buf_set_byte(b, 20, 32) + buf_set_byte(b, 21, 98) + buf_set_byte(b, 22, 121) + buf_set_byte(b, 23, 116)) & 0 in
  let _k6 = (buf_set_byte(b, 24, 101) + buf_set_byte(b, 25, 115) + buf_set_byte(b, 26, 61)) & 0 in
  27 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5 + _k6) & 0);

effect(mmap)
fn lit_elf_fail(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 69) + buf_set_byte(b, 1, 76) + buf_set_byte(b, 2, 70) + buf_set_byte(b, 3, 54)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 52) + buf_set_byte(b, 5, 95) + buf_set_byte(b, 6, 90) + buf_set_byte(b, 7, 69)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 82) + buf_set_byte(b, 9, 79) + buf_set_byte(b, 10, 95) + buf_set_byte(b, 11, 76)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 73) + buf_set_byte(b, 13, 66) + buf_set_byte(b, 14, 67) + buf_set_byte(b, 15, 61)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 70) + buf_set_byte(b, 17, 65) + buf_set_byte(b, 18, 73) + buf_set_byte(b, 19, 76)) & 0 in
  let _k5 = (buf_set_byte(b, 20, 32) + buf_set_byte(b, 21, 98) + buf_set_byte(b, 22, 121) + buf_set_byte(b, 23, 116)) & 0 in
  let _k6 = (buf_set_byte(b, 24, 101) + buf_set_byte(b, 25, 115) + buf_set_byte(b, 26, 61)) & 0 in
  27 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5 + _k6) & 0);

effect(mmap)
fn lit_elf_sha(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 32) + buf_set_byte(b, 1, 115) + buf_set_byte(b, 2, 104) + buf_set_byte(b, 3, 97)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 50) + buf_set_byte(b, 5, 53) + buf_set_byte(b, 6, 54) + buf_set_byte(b, 7, 61)) & 0 in
  8 + ((_k0 + _k1) & 0);

effect(mmap)
fn lit_err_pre(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 69) + buf_set_byte(b, 1, 82) + buf_set_byte(b, 2, 82) + buf_set_byte(b, 3, 91)) & 0 in
  4 + ((_k0) & 0);

effect(mmap)
fn lit_err_mid(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 93) + buf_set_byte(b, 1, 58) + buf_set_byte(b, 2, 32)) & 0 in
  3 + ((_k0) & 0);

effect(mmap)
fn lit_err_sep(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 58) + buf_set_byte(b, 1, 32)) & 0 in
  2 + ((_k0) & 0);

effect(mmap)
fn lit_err_code(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 32) + buf_set_byte(b, 1, 40) + buf_set_byte(b, 2, 99) + buf_set_byte(b, 3, 111)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 100) + buf_set_byte(b, 5, 101) + buf_set_byte(b, 6, 61)) & 0 in
  7 + ((_k0 + _k1) & 0);

effect(mmap)
fn lit_err_suf(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 41) + buf_set_byte(b, 1, 10)) & 0 in
  2 + ((_k0) & 0);

effect(mmap)
fn lit_op_sha(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 115) + buf_set_byte(b, 1, 104) + buf_set_byte(b, 2, 97) + buf_set_byte(b, 3, 50)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 53) + buf_set_byte(b, 5, 54)) & 0 in
  6 + ((_k0 + _k1) & 0);

effect(mmap)
fn lit_op_elf(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 99) + buf_set_byte(b, 1, 104) + buf_set_byte(b, 2, 101) + buf_set_byte(b, 3, 99)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 107) + buf_set_byte(b, 5, 45) + buf_set_byte(b, 6, 101) + buf_set_byte(b, 7, 108)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 102) + buf_set_byte(b, 9, 54) + buf_set_byte(b, 10, 52)) & 0 in
  11 + ((_k0 + _k1 + _k2) & 0);

effect(mmap)
fn lit_op_vs(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 118) + buf_set_byte(b, 1, 101) + buf_set_byte(b, 2, 114) + buf_set_byte(b, 3, 105)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 102) + buf_set_byte(b, 5, 121) + buf_set_byte(b, 6, 45) + buf_set_byte(b, 7, 115)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 116) + buf_set_byte(b, 9, 97) + buf_set_byte(b, 10, 99) + buf_set_byte(b, 11, 107)) & 0 in
  12 + ((_k0 + _k1 + _k2) & 0);

effect(mmap)
fn lit_e_eperm(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 69) + buf_set_byte(b, 1, 80) + buf_set_byte(b, 2, 69) + buf_set_byte(b, 3, 82)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 77)) & 0 in
  5 + ((_k0 + _k1) & 0);

effect(mmap)
fn lit_e_enoent(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 69) + buf_set_byte(b, 1, 78) + buf_set_byte(b, 2, 79) + buf_set_byte(b, 3, 69)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 78) + buf_set_byte(b, 5, 84)) & 0 in
  6 + ((_k0 + _k1) & 0);

effect(mmap)
fn lit_e_eio(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 69) + buf_set_byte(b, 1, 73) + buf_set_byte(b, 2, 79)) & 0 in
  3 + ((_k0) & 0);

effect(mmap)
fn lit_e_eacces(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 69) + buf_set_byte(b, 1, 65) + buf_set_byte(b, 2, 67) + buf_set_byte(b, 3, 67)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 69) + buf_set_byte(b, 5, 83)) & 0 in
  6 + ((_k0 + _k1) & 0);

effect(mmap)
fn lit_e_eexist(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 69) + buf_set_byte(b, 1, 69) + buf_set_byte(b, 2, 88) + buf_set_byte(b, 3, 73)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 83) + buf_set_byte(b, 5, 84)) & 0 in
  6 + ((_k0 + _k1) & 0);

effect(mmap)
fn lit_e_enotdir(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 69) + buf_set_byte(b, 1, 78) + buf_set_byte(b, 2, 79) + buf_set_byte(b, 3, 84)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 68) + buf_set_byte(b, 5, 73) + buf_set_byte(b, 6, 82)) & 0 in
  7 + ((_k0 + _k1) & 0);

effect(mmap)
fn lit_e_eisdir(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 69) + buf_set_byte(b, 1, 73) + buf_set_byte(b, 2, 83) + buf_set_byte(b, 3, 68)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 73) + buf_set_byte(b, 5, 82)) & 0 in
  6 + ((_k0 + _k1) & 0);

effect(mmap)
fn lit_e_einval(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 69) + buf_set_byte(b, 1, 73) + buf_set_byte(b, 2, 78) + buf_set_byte(b, 3, 86)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 65) + buf_set_byte(b, 5, 76)) & 0 in
  6 + ((_k0 + _k1) & 0);

effect(mmap)
fn lit_e_efbig(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 69) + buf_set_byte(b, 1, 70) + buf_set_byte(b, 2, 66) + buf_set_byte(b, 3, 73)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 71)) & 0 in
  5 + ((_k0 + _k1) & 0);

effect(mmap)
fn lit_e_eloop(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 69) + buf_set_byte(b, 1, 76) + buf_set_byte(b, 2, 79) + buf_set_byte(b, 3, 79)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 80)) & 0 in
  5 + ((_k0 + _k1) & 0);

effect(mmap)
fn lit_e_sz(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 83) + buf_set_byte(b, 1, 73) + buf_set_byte(b, 2, 90) + buf_set_byte(b, 3, 69)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 95) + buf_set_byte(b, 5, 76) + buf_set_byte(b, 6, 73) + buf_set_byte(b, 7, 77)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 73) + buf_set_byte(b, 9, 84)) & 0 in
  10 + ((_k0 + _k1 + _k2) & 0);

effect(mmap)
fn lit_e_sr(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 83) + buf_set_byte(b, 1, 72) + buf_set_byte(b, 2, 79) + buf_set_byte(b, 3, 82)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 84) + buf_set_byte(b, 5, 95) + buf_set_byte(b, 6, 82) + buf_set_byte(b, 7, 69)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 65) + buf_set_byte(b, 9, 68)) & 0 in
  10 + ((_k0 + _k1 + _k2) & 0);

effect(mmap)
fn lit_e_io(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 73) + buf_set_byte(b, 1, 79) + buf_set_byte(b, 2, 95) + buf_set_byte(b, 3, 69)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 82) + buf_set_byte(b, 5, 82) + buf_set_byte(b, 6, 79) + buf_set_byte(b, 7, 82)) & 0 in
  8 + ((_k0 + _k1) & 0);

// ---- arena layout (m = 8 MiB) ----
effect(mmap)
fn o_s256(m:int) -> int = m;
effect(mmap)
fn o_tmp(m:int) -> int = m + 4096;
effect(mmap)
fn o_out(m:int) -> int = m + 8192;
effect(mmap)
fn o_stat(m:int) -> int = m + 24576;
effect(mmap)
fn o_tc(m:int) -> int = m + 25600;
effect(mmap)
fn o_tc_hex(m:int) -> int = m + 26624;
effect(mmap)
fn o_path(m:int) -> int = m + 27648;
effect(mmap)
fn o_fbuf(m:int) -> int = m + 65536;
fn fbuf_cap() -> int = 4194304;

// ---- basic buffer & cstr helpers ----
effect(mmap)
fn cstr_len_step(len:int, i:int, p:int) -> int =
  len < i ? len : (buf_byte(p, i) == 0 ? i : i + 1);
effect(mmap)
fn cstr_len(p:int) -> int =
  iterate(cstr_len_step, 4096, 0, p);

effect(mmap)
fn cstr_eq_step(ok:int, i:int, a:int, b:int) -> int =
  ok != 1 ? ok :
  let ca = buf_byte(a, i) in
  let cb = buf_byte(b, i) in
  ca != cb ? 0 : (ca == 0 ? 2 : 1);
effect(mmap)
fn cstr_eq(a:int, b:int) -> int =
  iterate(cstr_eq_step, 512, 1, a, b) == 2 ? 1 : 0;

effect(mmap)
fn mem_copy_step(acc:int, i:int, dst:int, src:int) -> int =
  acc + (buf_set_byte(dst, i, buf_byte(src, i)) & 0);
effect(mmap)
fn mem_copy(dst:int, src:int, n:int) -> int =
  n <= 0 ? 0 : iterate(mem_copy_step, n, 0, dst, src);

effect(mmap)
fn sbuf_raw(b:int, pos:int, src:int, n:int) -> int =
  let _c = mem_copy(b + pos, src, n) in
  pos + n + (_c & 0);

effect(mmap)
fn sbuf_cstr(b:int, pos:int, src:int) -> int =
  sbuf_raw(b, pos, src, cstr_len(src));

effect(mmap)
fn sbuf_byte(b:int, pos:int, ch:int) -> int =
  let _w = buf_set_byte(b, pos, ch) in
  pos + 1 + (_w & 0);

effect(mmap)
fn fmt_u64_rev_step(st:int, _i:int, tmp:int) -> int =
  let n = st & 63 in
  let v = st >> 6 in
  (v == 0 && n > 0) ? st :
  let d = v % 10 in
  let _w = buf_set_byte(tmp, n, 48 + d) in
  ((v / 10) << 6) | ((n + 1) + (_w & 0));

effect(mmap)
fn fmt_u64_copy_step(acc:int, i:int, dst:int, pos:int, tmp:int, n:int) -> int =
  acc + (buf_set_byte(dst, pos + i, buf_byte(tmp, n - 1 - i)) & 0);

effect(mmap)
fn sbuf_u64(dst:int, pos:int, v:int, tmp:int) -> int =
  let st = iterate(fmt_u64_rev_step, 24, v << 6, tmp) in
  let n = st & 63 in
  let _c = iterate(fmt_u64_copy_step, n, 0, dst, pos, tmp, n) in
  pos + n + (_c & 0);

effect(mmap)
fn sbuf_i64(dst:int, pos:int, v:int, tmp:int) -> int =
  v < 0 ? sbuf_u64(dst, sbuf_byte(dst, pos, 45), 0 - v, tmp) :
  sbuf_u64(dst, pos, v, tmp);

effect(write)
fn write_all(fd:int, buf:int, n:int) -> int =
  n <= 0 ? 0 : sys_write(fd, buf, n);

// ---- ELF64 zero-libc verifier ----
effect(mmap)
fn elf_phdr_step(st:int, i:int, fb:int, phoff:int, phentsz:int) -> int =
  st < 0 ? st :
  let pt = rd_u32_le(fb, phoff + i * phentsz) in
  (pt == 2 || pt == 3) ? -1 :
  pt == 1 ? 1 : st;

effect(mmap)
fn verify_elf64_zero_libc(fb:int, sz:int) -> int =
  sz < 64 ? 0 :
  (buf_byte(fb, 0) != 127 || buf_byte(fb, 1) != 69 || buf_byte(fb, 2) != 76 || buf_byte(fb, 3) != 70) ? 0 :
  (buf_byte(fb, 4) != 2 || buf_byte(fb, 5) != 1) ? 0 :
  let etype = rd_u16_le(fb, 16) in
  let emach = rd_u16_le(fb, 18) in
  (etype != 2 && etype != 3) ? 0 :
  emach != 62 ? 0 :
  let phoff = rd_u64_le(fb, 32) in
  let phentsz = rd_u16_le(fb, 54) in
  let phnum = rd_u16_le(fb, 56) in
  (phnum == 0 || phentsz < 56) ? 0 :
  (phoff + phnum * phentsz > sz) ? 0 :
  iterate(elf_phdr_step, phnum, 0, fb, phoff, phentsz) == 1 ? 1 : 0;

// ---- I/O & SHA-256 ----
effect(mmap, openat, read, close, fstat)
fn read_loop_step(st:int, _i:int, fd:int, buf:int, target:int) -> int =
  st < 0 ? st :
  st >= target ? st :
  let rem = target - st in
  let chunk = rem > 65536 ? 65536 : rem in
  let got = sys_read(fd, buf + st, chunk) in
  got < 0 ? got : (got == 0 ? st : st + got);

effect(mmap, openat, read, close, fstat)
fn read_file_and_hash(m:int, path:int) -> int =
  let fd = sys_openat(-100, path, 131072, 0) in
  fd < 0 ? fd :
  let st = o_stat(m) in
  let sr = sys_fstat(fd, st) in
  sr < 0 ? (sr + (sys_close(fd) & 0)) :
  let sz = rd_u64_le(st, 48) in
  sz > fbuf_cap() ? (-2002 + (sys_close(fd) & 0)) :
  let got = sz == 0 ? 0 : iterate(read_loop_step, 1024, 0, fd, o_fbuf(m), sz) in
  let _cl = sys_close(fd) in
  got < 0 ? (got + (_cl & 0)) :
  got != sz ? (-2003 + (_cl & 0)) :
  let c = o_s256(m) in
  let _i = s256_init(c) in
  let _u = sha256_feed_fast(c, o_fbuf(m), sz) in
  let _f = s256_final_hex(c) in
  sz + ((_cl + _i + _u + _f) & 0);

effect(mmap)
fn emit_errno_name(b:int, pos:int, rc:int) -> int =
  rc == -2002 ? (pos + lit_e_sz(b + pos)) :
  rc == -2003 ? (pos + lit_e_sr(b + pos)) :
  rc == -2 ? (pos + lit_e_enoent(b + pos)) :
  rc == -1 ? (pos + lit_e_eperm(b + pos)) :
  rc == -5 ? (pos + lit_e_eio(b + pos)) :
  rc == -13 ? (pos + lit_e_eacces(b + pos)) :
  rc == -17 ? (pos + lit_e_eexist(b + pos)) :
  rc == -20 ? (pos + lit_e_enotdir(b + pos)) :
  rc == -21 ? (pos + lit_e_eisdir(b + pos)) :
  rc == -22 ? (pos + lit_e_einval(b + pos)) :
  rc == -27 ? (pos + lit_e_efbig(b + pos)) :
  rc == -40 ? (pos + lit_e_eloop(b + pos)) :
  (pos + lit_e_io(b + pos));

effect(mmap, write)
fn report_io_err(m:int, op_kind:int, path:int, rc:int) -> int =
  let b = o_out(m) in
  let tmp = o_tmp(m) in
  let p0 = lit_err_pre(b) in
  let p1 = op_kind == 1 ? (p0 + lit_op_sha(b + p0)) :
           op_kind == 2 ? (p0 + lit_op_elf(b + p0)) :
           (p0 + lit_op_vs(b + p0)) in
  let p2 = p1 + lit_err_mid(b + p1) in
  let p3 = sbuf_cstr(b, p2, path) in
  let p4 = p3 + lit_err_sep(b + p3) in
  let p5 = emit_errno_name(b, p4, rc) in
  let p6 = p5 + lit_err_code(b + p5) in
  let p7 = sbuf_i64(b, p6, rc, tmp) in
  let p8 = p7 + lit_err_suf(b + p7) in
  let _w = write_all(2, b, p8) in
  1 + (_w & 0);

// ---- cmd_sha256 ----
effect(mmap, openat, read, write, close, fstat)
fn cmd_sha256(m:int, path:int) -> int =
  let sz = read_file_and_hash(m, path) in
  sz < 0 ? report_io_err(m, 1, path, sz) :
  let b = o_out(m) in
  let p0 = sbuf_raw(b, 0, o_s256(m) + 240, 64) in
  let p1 = sbuf_byte(b, p0, 32) in
  let p2 = sbuf_byte(b, p1, 32) in
  let p3 = sbuf_cstr(b, p2, path) in
  let p4 = sbuf_byte(b, p3, 10) in
  let _w = write_all(1, b, p4) in
  0 + (_w & 0);

// ---- cmd_check_elf64 ----
effect(mmap, openat, read, write, close, fstat)
fn cmd_check_elf64(m:int, path:int) -> int =
  let sz = read_file_and_hash(m, path) in
  sz < 0 ? report_io_err(m, 2, path, sz) :
  let ok = verify_elf64_zero_libc(o_fbuf(m), sz) in
  let b = o_out(m) in
  let p0 = ok == 1 ? lit_elf_pass(b) : lit_elf_fail(b) in
  let p1 = sbuf_u64(b, p0, sz, o_tmp(m)) in
  let p2 = p1 + lit_elf_sha(b + p1) in
  let p3 = sbuf_raw(b, p2, o_s256(m) + 240, 16) in
  let p4 = sbuf_byte(b, p3, 10) in
  let _w = write_all(1, b, p4) in
  (ok == 1 ? 0 : 1) + (_w & 0);

// ---- cmd_verify_stack ----
effect(mmap)
fn load_stage_path(p:int, idx:int) -> int =
  idx == 0 ? lit_s1(p) :
  idx == 1 ? lit_s2(p) :
  idx == 2 ? lit_s3(p) :
  idx == 3 ? lit_s4(p) :
  lit_s5(p);

effect(mmap, openat, read, close, fstat)
fn vs_stage_step(st:int, idx:int, m:int) -> int =
  // st packs: stages_present (bits 0..7) | stages_zero_libc (bits 8..15) | tc_pos (bits 16..31) | total_bytes (bits 32..63)
  let pbuf = o_path(m) in
  let _pl = load_stage_path(pbuf, idx) in
  let sz = read_file_and_hash(m, pbuf + (_pl & 0)) in
  sz < 0 ? st :
  let ok = verify_elf64_zero_libc(o_fbuf(m), sz) in
  let sp = st & 255 in
  let szo = (st >> 8) & 255 in
  let tcp = (st >> 16) & 65535 in
  let tot = st >> 32 in
  let _cp = mem_copy(o_tc(m) + tcp, o_s256(m) + 240, 64) in
  ((sp + 1) | ((szo + ok) << 8) | ((tcp + 64) << 16) | ((tot + sz) << 32)) + (_cp & 0);

effect(mmap, openat, read, write, close, fstat)
fn cmd_verify_stack(m:int, json_mode:int) -> int =
  let lpath = o_path(m) in
  let _lp = lit_launcher(lpath) in
  let lsz = read_file_and_hash(m, lpath + (_lp & 0)) in
  lsz < 0 ? report_io_err(m, 3, lpath, lsz) :
  let lnch_ok = verify_elf64_zero_libc(o_fbuf(m), lsz) in
  let _cp0 = mem_copy(o_tc(m), o_s256(m) + 240, 64) in
  let st0 = (64 << 16) + (_cp0 & 0) in
  let st = iterate(vs_stage_step, 5, st0, m) in
  let sp = st & 255 in
  let szo = (st >> 8) & 255 in
  let tcp = (st >> 16) & 65535 in
  let tot = st >> 32 in
  let c = o_s256(m) in
  let _i = s256_init(c) in
  let _u = sha256_feed_fast(c, o_tc(m), tcp) in
  let _f = s256_final_hex(c) in
  let ok = (lnch_ok == 1 && sp == 5 && szo == 5) ? 1 : 0 in
  let b = o_out(m) in
  let tmp = o_tmp(m) in
  let _dep = (_i + _u + _f) & 0 in
  let len = json_mode == 1 ?
    (let p0 = lit_vs_j_pre(b) in
     let p1 = ok == 1 ? (p0 + lit_pass(b + p0)) : (p0 + lit_fail(b + p0)) in
     let p2 = p1 + lit_vs_j_lb(b + p1) in
     let p3 = sbuf_u64(b, p2, lsz, tmp) in
     let p4 = p3 + lit_vs_j_lz(b + p3) in
     let p5 = sbuf_u64(b, p4, lnch_ok, tmp) in
     let p6 = p5 + lit_vs_j_sp(b + p5) in
     let p7 = sbuf_u64(b, p6, sp, tmp) in
     let p8 = p7 + lit_vs_j_sz(b + p7) in
     let p9 = sbuf_u64(b, p8, szo, tmp) in
     let p10 = p9 + lit_vs_j_sb(b + p9) in
     let p11 = sbuf_u64(b, p10, tot, tmp) in
     let p12 = p11 + lit_vs_j_tc(b + p11) in
     let p13 = sbuf_raw(b, p12, c + 240, 64) in
     let p14 = sbuf_byte(b, p13, 34) in
     let p15 = sbuf_byte(b, p14, 125) in
     sbuf_byte(b, p15, 10)) :
    (let p0 = ok == 1 ? lit_vs_pass(b) : lit_vs_fail(b) in
     let p1 = sbuf_u64(b, p0, lsz, tmp) in
     let p2 = p1 + lit_vs_mid(b + p1) in
     let p3 = sbuf_u64(b, p2, tot, tmp) in
     let p4 = p3 + lit_vs_tc(b + p3) in
     let p5 = sbuf_raw(b, p4, c + 240, 12) in
     sbuf_byte(b, p5, 10)) in
  let _w = write_all(1, b, len + _dep) in
  (ok == 1 ? 0 : 1) + (_w & 0);

// ---- main ----
effect(mmap, openat, read, write, close, fstat, exit_group)
fn main(argc_in:int) -> int =
  let m = sys_mmap_rw(8388608) in
  m <= 0 ? sys_exit(1) :
  let argc = cli_argc() in
  let t = o_tmp(m) in
  argc < 2 ? sys_exit(cmd_verify_stack(m, 0)) :
  let a1 = cli_argv_ptr(1) in
  (cstr_eq(a1, t + (lit_cmd_verify_stack(t) & 0)) == 1) ?
    (let jm = (argc >= 3 && cstr_eq(cli_argv_ptr(2), t + 64 + (lit_cmd_json(t + 64) & 0)) == 1) ? 1 : 0 in
     sys_exit(cmd_verify_stack(m, jm))) :
  (cstr_eq(a1, t + (lit_cmd_json(t) & 0)) == 1) ?
    sys_exit(cmd_verify_stack(m, 1)) :
  (cstr_eq(a1, t + (lit_cmd_sha256(t) & 0)) == 1) ?
    (argc < 3 ?
      (let _w = write_all(2, o_out(m), lit_usage_sha(o_out(m))) in sys_exit(2 + (_w & 0))) :
      sys_exit(cmd_sha256(m, cli_argv_ptr(2)))) :
  (cstr_eq(a1, t + (lit_cmd_check_elf64(t) & 0)) == 1) ?
    (argc < 3 ?
      (let _w = write_all(2, o_out(m), lit_usage_elf(o_out(m))) in sys_exit(2 + (_w & 0))) :
      sys_exit(cmd_check_elf64(m, cli_argv_ptr(2)))) :
  (let _w = write_all(2, o_out(m), lit_usage_main(o_out(m))) in
   sys_exit(1 + (_w & 0)));
