// ---- string literals ----
effect(mmap)
fn lit_cmd_check(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 45) + buf_set_byte(b, 1, 45) + buf_set_byte(b, 2, 99) + buf_set_byte(b, 3, 104)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 101) + buf_set_byte(b, 5, 99) + buf_set_byte(b, 6, 107) + buf_set_byte(b, 7, 45)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 101) + buf_set_byte(b, 9, 102) + buf_set_byte(b, 10, 102) + buf_set_byte(b, 11, 101)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 99) + buf_set_byte(b, 13, 116) + buf_set_byte(b, 14, 115) + buf_set_byte(b, 15, 0)) & 0 in
  16 + ((_k0 + _k1 + _k2 + _k3) & 0);

effect(mmap)
fn lit_cmd_bpf(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 45) + buf_set_byte(b, 1, 45) + buf_set_byte(b, 2, 98) + buf_set_byte(b, 3, 112)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 102) + buf_set_byte(b, 5, 45) + buf_set_byte(b, 6, 105) + buf_set_byte(b, 7, 110)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 102) + buf_set_byte(b, 9, 111) + buf_set_byte(b, 10, 0)) & 0 in
  11 + ((_k0 + _k1 + _k2) & 0);

effect(mmap)
fn lit_usage(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 85) + buf_set_byte(b, 1, 115) + buf_set_byte(b, 2, 97) + buf_set_byte(b, 3, 103)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 101) + buf_set_byte(b, 5, 58) + buf_set_byte(b, 6, 32) + buf_set_byte(b, 7, 103)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 115) + buf_set_byte(b, 9, 95) + buf_set_byte(b, 10, 100) + buf_set_byte(b, 11, 114)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 105) + buf_set_byte(b, 13, 118) + buf_set_byte(b, 14, 101) + buf_set_byte(b, 15, 114)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 95) + buf_set_byte(b, 17, 101) + buf_set_byte(b, 18, 102) + buf_set_byte(b, 19, 102)) & 0 in
  let _k5 = (buf_set_byte(b, 20, 101) + buf_set_byte(b, 21, 99) + buf_set_byte(b, 22, 116) + buf_set_byte(b, 23, 95)) & 0 in
  let _k6 = (buf_set_byte(b, 24, 118) + buf_set_byte(b, 25, 101) + buf_set_byte(b, 26, 114) + buf_set_byte(b, 27, 105)) & 0 in
  let _k7 = (buf_set_byte(b, 28, 102) + buf_set_byte(b, 29, 105) + buf_set_byte(b, 30, 101) + buf_set_byte(b, 31, 114)) & 0 in
  let _k8 = (buf_set_byte(b, 32, 46) + buf_set_byte(b, 33, 101) + buf_set_byte(b, 34, 108) + buf_set_byte(b, 35, 102)) & 0 in
  let _k9 = (buf_set_byte(b, 36, 32) + buf_set_byte(b, 37, 45) + buf_set_byte(b, 38, 45) + buf_set_byte(b, 39, 99)) & 0 in
  let _k10 = (buf_set_byte(b, 40, 104) + buf_set_byte(b, 41, 101) + buf_set_byte(b, 42, 99) + buf_set_byte(b, 43, 107)) & 0 in
  let _k11 = (buf_set_byte(b, 44, 45) + buf_set_byte(b, 45, 101) + buf_set_byte(b, 46, 102) + buf_set_byte(b, 47, 102)) & 0 in
  let _k12 = (buf_set_byte(b, 48, 101) + buf_set_byte(b, 49, 99) + buf_set_byte(b, 50, 116) + buf_set_byte(b, 51, 115)) & 0 in
  let _k13 = (buf_set_byte(b, 52, 32) + buf_set_byte(b, 53, 60) + buf_set_byte(b, 54, 115) + buf_set_byte(b, 55, 114)) & 0 in
  let _k14 = (buf_set_byte(b, 56, 99) + buf_set_byte(b, 57, 46) + buf_set_byte(b, 58, 103) + buf_set_byte(b, 59, 115)) & 0 in
  let _k15 = (buf_set_byte(b, 60, 62) + buf_set_byte(b, 61, 32) + buf_set_byte(b, 62, 124) + buf_set_byte(b, 63, 32)) & 0 in
  let _k16 = (buf_set_byte(b, 64, 45) + buf_set_byte(b, 65, 45) + buf_set_byte(b, 66, 98) + buf_set_byte(b, 67, 112)) & 0 in
  let _k17 = (buf_set_byte(b, 68, 102) + buf_set_byte(b, 69, 45) + buf_set_byte(b, 70, 105) + buf_set_byte(b, 71, 110)) & 0 in
  let _k18 = (buf_set_byte(b, 72, 102) + buf_set_byte(b, 73, 111) + buf_set_byte(b, 74, 32) + buf_set_byte(b, 75, 60)) & 0 in
  let _k19 = (buf_set_byte(b, 76, 109) + buf_set_byte(b, 77, 97) + buf_set_byte(b, 78, 115) + buf_set_byte(b, 79, 107)) & 0 in
  let _k20 = (buf_set_byte(b, 80, 62) + buf_set_byte(b, 81, 10)) & 0 in
  82 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5 + _k6 + _k7 + _k8 + _k9 + _k10 + _k11 + _k12 + _k13 + _k14 + _k15 + _k16 + _k17 + _k18 + _k19 + _k20) & 0);

effect(mmap)
fn lit_unk_pfx(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 69) + buf_set_byte(b, 1, 82) + buf_set_byte(b, 2, 82) + buf_set_byte(b, 3, 58)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 32) + buf_set_byte(b, 5, 117) + buf_set_byte(b, 6, 110) + buf_set_byte(b, 7, 107)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 110) + buf_set_byte(b, 9, 111) + buf_set_byte(b, 10, 119) + buf_set_byte(b, 11, 110)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 32) + buf_set_byte(b, 13, 102) + buf_set_byte(b, 14, 108) + buf_set_byte(b, 15, 97)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 103) + buf_set_byte(b, 17, 58) + buf_set_byte(b, 18, 32)) & 0 in
  19 + ((_k0 + _k1 + _k2 + _k3 + _k4) & 0);

effect(mmap)
fn lit_unk_sfx(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 32) + buf_set_byte(b, 1, 40) + buf_set_byte(b, 2, 116) + buf_set_byte(b, 3, 114)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 121) + buf_set_byte(b, 5, 32) + buf_set_byte(b, 6, 45) + buf_set_byte(b, 7, 45)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 104) + buf_set_byte(b, 9, 101) + buf_set_byte(b, 10, 108) + buf_set_byte(b, 11, 112)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 41) + buf_set_byte(b, 13, 10)) & 0 in
  14 + ((_k0 + _k1 + _k2 + _k3) & 0);

effect(mmap)
fn lit_gs_err(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 71) + buf_set_byte(b, 1, 83) + buf_set_byte(b, 2, 95) + buf_set_byte(b, 3, 69)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 82) + buf_set_byte(b, 5, 82) + buf_set_byte(b, 6, 124)) & 0 in
  7 + ((_k0 + _k1) & 0);

effect(mmap)
fn lit_e_unknown(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 69) + buf_set_byte(b, 1, 95) + buf_set_byte(b, 2, 69) + buf_set_byte(b, 3, 70)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 70) + buf_set_byte(b, 5, 69) + buf_set_byte(b, 6, 67) + buf_set_byte(b, 7, 84)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 95) + buf_set_byte(b, 9, 85) + buf_set_byte(b, 10, 78) + buf_set_byte(b, 11, 75)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 78) + buf_set_byte(b, 13, 79) + buf_set_byte(b, 14, 87) + buf_set_byte(b, 15, 78)) & 0 in
  16 + ((_k0 + _k1 + _k2 + _k3) & 0);

effect(mmap)
fn lit_e_viol(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 69) + buf_set_byte(b, 1, 95) + buf_set_byte(b, 2, 69) + buf_set_byte(b, 3, 70)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 70) + buf_set_byte(b, 5, 69) + buf_set_byte(b, 6, 67) + buf_set_byte(b, 7, 84)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 95) + buf_set_byte(b, 9, 86) + buf_set_byte(b, 10, 73) + buf_set_byte(b, 11, 79)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 76) + buf_set_byte(b, 13, 65) + buf_set_byte(b, 14, 84) + buf_set_byte(b, 15, 73)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 79) + buf_set_byte(b, 17, 78)) & 0 in
  18 + ((_k0 + _k1 + _k2 + _k3 + _k4) & 0);

effect(mmap)
fn lit_e_miss_file(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 69) + buf_set_byte(b, 1, 95) + buf_set_byte(b, 2, 77) + buf_set_byte(b, 3, 73)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 83) + buf_set_byte(b, 5, 83) + buf_set_byte(b, 6, 73) + buf_set_byte(b, 7, 78)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 71) + buf_set_byte(b, 9, 95) + buf_set_byte(b, 10, 70) + buf_set_byte(b, 11, 73)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 76) + buf_set_byte(b, 13, 69)) & 0 in
  14 + ((_k0 + _k1 + _k2 + _k3) & 0);

effect(mmap)
fn lit_h_miss_file(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 99) + buf_set_byte(b, 1, 104) + buf_set_byte(b, 2, 101) + buf_set_byte(b, 3, 99)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 107) + buf_set_byte(b, 5, 95) + buf_set_byte(b, 6, 115) + buf_set_byte(b, 7, 111)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 117) + buf_set_byte(b, 9, 114) + buf_set_byte(b, 10, 99) + buf_set_byte(b, 11, 101)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 95) + buf_set_byte(b, 13, 102) + buf_set_byte(b, 14, 105) + buf_set_byte(b, 15, 108)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 101) + buf_set_byte(b, 17, 95) + buf_set_byte(b, 18, 112) + buf_set_byte(b, 19, 97)) & 0 in
  let _k5 = (buf_set_byte(b, 20, 116) + buf_set_byte(b, 21, 104)) & 0 in
  22 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5) & 0);

effect(mmap)
fn lit_e_ioread(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 69) + buf_set_byte(b, 1, 95) + buf_set_byte(b, 2, 73) + buf_set_byte(b, 3, 79)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 95) + buf_set_byte(b, 5, 82) + buf_set_byte(b, 6, 69) + buf_set_byte(b, 7, 65)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 68)) & 0 in
  9 + ((_k0 + _k1 + _k2) & 0);

effect(mmap)
fn lit_h_ioread(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 99) + buf_set_byte(b, 1, 104) + buf_set_byte(b, 2, 101) + buf_set_byte(b, 3, 99)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 107) + buf_set_byte(b, 5, 95) + buf_set_byte(b, 6, 102) + buf_set_byte(b, 7, 105)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 108) + buf_set_byte(b, 9, 101) + buf_set_byte(b, 10, 95) + buf_set_byte(b, 11, 112)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 101) + buf_set_byte(b, 13, 114) + buf_set_byte(b, 14, 109) + buf_set_byte(b, 15, 105)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 115) + buf_set_byte(b, 17, 115) + buf_set_byte(b, 18, 105) + buf_set_byte(b, 19, 111)) & 0 in
  let _k5 = (buf_set_byte(b, 20, 110) + buf_set_byte(b, 21, 115) + buf_set_byte(b, 22, 95) + buf_set_byte(b, 23, 111)) & 0 in
  let _k6 = (buf_set_byte(b, 24, 114) + buf_set_byte(b, 25, 95) + buf_set_byte(b, 26, 115) + buf_set_byte(b, 27, 105)) & 0 in
  let _k7 = (buf_set_byte(b, 28, 122) + buf_set_byte(b, 29, 101)) & 0 in
  30 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5 + _k6 + _k7) & 0);

effect(mmap)
fn lit_h_unk_eff(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 117) + buf_set_byte(b, 1, 110) + buf_set_byte(b, 2, 107) + buf_set_byte(b, 3, 110)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 111) + buf_set_byte(b, 5, 119) + buf_set_byte(b, 6, 110) + buf_set_byte(b, 7, 95)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 101) + buf_set_byte(b, 9, 102) + buf_set_byte(b, 10, 102) + buf_set_byte(b, 11, 101)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 99) + buf_set_byte(b, 13, 116)) & 0 in
  14 + ((_k0 + _k1 + _k2 + _k3) & 0);

effect(mmap)
fn lit_h_unk_eff_p(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 117) + buf_set_byte(b, 1, 110) + buf_set_byte(b, 2, 107) + buf_set_byte(b, 3, 110)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 111) + buf_set_byte(b, 5, 119) + buf_set_byte(b, 6, 110) + buf_set_byte(b, 7, 95)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 101) + buf_set_byte(b, 9, 102) + buf_set_byte(b, 10, 102) + buf_set_byte(b, 11, 101)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 99) + buf_set_byte(b, 13, 116) + buf_set_byte(b, 14, 95)) & 0 in
  15 + ((_k0 + _k1 + _k2 + _k3) & 0);

effect(mmap)
fn lit_h_fn_p(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 102) + buf_set_byte(b, 1, 110) + buf_set_byte(b, 2, 95)) & 0 in
  3 + ((_k0) & 0);

effect(mmap)
fn lit_h_missing_p(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 95) + buf_set_byte(b, 1, 109) + buf_set_byte(b, 2, 105) + buf_set_byte(b, 3, 115)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 115) + buf_set_byte(b, 5, 105) + buf_set_byte(b, 6, 110) + buf_set_byte(b, 7, 103)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 95)) & 0 in
  9 + ((_k0 + _k1 + _k2) & 0);

effect(mmap)
fn lit_h_calls_p(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 95) + buf_set_byte(b, 1, 99) + buf_set_byte(b, 2, 97) + buf_set_byte(b, 3, 108)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 108) + buf_set_byte(b, 5, 115) + buf_set_byte(b, 6, 95)) & 0 in
  7 + ((_k0 + _k1) & 0);

effect(mmap)
fn lit_bn_time(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 116) + buf_set_byte(b, 1, 105) + buf_set_byte(b, 2, 109) + buf_set_byte(b, 3, 101)) & 0 in
  4 + ((_k0) & 0);

effect(mmap)
fn lit_bn_fs_ro(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 102) + buf_set_byte(b, 1, 115) + buf_set_byte(b, 2, 95) + buf_set_byte(b, 3, 114)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 111)) & 0 in
  5 + ((_k0 + _k1) & 0);

effect(mmap)
fn lit_bn_fs_rw(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 102) + buf_set_byte(b, 1, 115) + buf_set_byte(b, 2, 95) + buf_set_byte(b, 3, 114)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 119)) & 0 in
  5 + ((_k0 + _k1) & 0);

effect(mmap)
fn lit_bn_net_tcp(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 110) + buf_set_byte(b, 1, 101) + buf_set_byte(b, 2, 116) + buf_set_byte(b, 3, 95)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 116) + buf_set_byte(b, 5, 99) + buf_set_byte(b, 6, 112)) & 0 in
  7 + ((_k0 + _k1) & 0);

effect(mmap)
fn lit_bn_mem(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 109) + buf_set_byte(b, 1, 101) + buf_set_byte(b, 2, 109)) & 0 in
  3 + ((_k0) & 0);

effect(mmap)
fn lit_bn_proc(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 112) + buf_set_byte(b, 1, 114) + buf_set_byte(b, 2, 111) + buf_set_byte(b, 3, 99)) & 0 in
  4 + ((_k0) & 0);

effect(mmap)
fn lit_bn_unk(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 117) + buf_set_byte(b, 1, 110) + buf_set_byte(b, 2, 107) + buf_set_byte(b, 3, 110)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 111) + buf_set_byte(b, 5, 119) + buf_set_byte(b, 6, 110)) & 0 in
  7 + ((_k0 + _k1) & 0);

effect(mmap)
fn lit_bn_none(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 110) + buf_set_byte(b, 1, 111) + buf_set_byte(b, 2, 110) + buf_set_byte(b, 3, 101)) & 0 in
  4 + ((_k0) & 0);

effect(mmap)
fn lit_bi_0(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 69) + buf_set_byte(b, 1, 70) + buf_set_byte(b, 2, 70) + buf_set_byte(b, 3, 69)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 67) + buf_set_byte(b, 5, 84) + buf_set_byte(b, 6, 95) + buf_set_byte(b, 7, 77)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 65) + buf_set_byte(b, 9, 83) + buf_set_byte(b, 10, 75) + buf_set_byte(b, 11, 61)) & 0 in
  12 + ((_k0 + _k1 + _k2) & 0);

effect(mmap)
fn lit_bi_1(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 32) + buf_set_byte(b, 1, 66) + buf_set_byte(b, 2, 80) + buf_set_byte(b, 3, 70)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 95) + buf_set_byte(b, 5, 73) + buf_set_byte(b, 6, 78) + buf_set_byte(b, 7, 83)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 78) + buf_set_byte(b, 9, 83) + buf_set_byte(b, 10, 61)) & 0 in
  11 + ((_k0 + _k1 + _k2) & 0);

effect(mmap)
fn lit_bi_2(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 32) + buf_set_byte(b, 1, 66) + buf_set_byte(b, 2, 80) + buf_set_byte(b, 3, 70)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 95) + buf_set_byte(b, 5, 66) + buf_set_byte(b, 6, 89) + buf_set_byte(b, 7, 84)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 69) + buf_set_byte(b, 9, 83) + buf_set_byte(b, 10, 61)) & 0 in
  11 + ((_k0 + _k1 + _k2) & 0);

effect(mmap)
fn lit_bi_3(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 32) + buf_set_byte(b, 1, 69) + buf_set_byte(b, 2, 70) + buf_set_byte(b, 3, 70)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 69) + buf_set_byte(b, 5, 67) + buf_set_byte(b, 6, 84) + buf_set_byte(b, 7, 83)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 61)) & 0 in
  9 + ((_k0 + _k1 + _k2) & 0);

// ---- effect name & intrinsic matchers ----
effect(mmap)
fn ef_name_to_bit_g0_0(b:int, p:int, len:int) -> int =
  ((len == 4 && buf_byte(b, p + 0) == 116 && buf_byte(b, p + 1) == 105 && buf_byte(b, p + 2) == 109 && buf_byte(b, p + 3) == 101) || (len == 5 && buf_byte(b, p + 0) == 99 && buf_byte(b, p + 1) == 108 && buf_byte(b, p + 2) == 111 && buf_byte(b, p + 3) == 99 && buf_byte(b, p + 4) == 107) || (len == 13 && buf_byte(b, p + 0) == 99 && buf_byte(b, p + 1) == 108 && buf_byte(b, p + 2) == 111 && buf_byte(b, p + 3) == 99 && buf_byte(b, p + 4) == 107 && buf_byte(b, p + 5) == 95 && buf_byte(b, p + 6) == 103 && buf_byte(b, p + 7) == 101 && buf_byte(b, p + 8) == 116 && buf_byte(b, p + 9) == 116 && buf_byte(b, p + 10) == 105 && buf_byte(b, p + 11) == 109 && buf_byte(b, p + 12) == 101) || (len == 9 && buf_byte(b, p + 0) == 110 && buf_byte(b, p + 1) == 97 && buf_byte(b, p + 2) == 110 && buf_byte(b, p + 3) == 111 && buf_byte(b, p + 4) == 115 && buf_byte(b, p + 5) == 108 && buf_byte(b, p + 6) == 101 && buf_byte(b, p + 7) == 101 && buf_byte(b, p + 8) == 112) || (len == 15 && buf_byte(b, p + 0) == 99 && buf_byte(b, p + 1) == 108 && buf_byte(b, p + 2) == 111 && buf_byte(b, p + 3) == 99 && buf_byte(b, p + 4) == 107 && buf_byte(b, p + 5) == 95 && buf_byte(b, p + 6) == 110 && buf_byte(b, p + 7) == 97 && buf_byte(b, p + 8) == 110 && buf_byte(b, p + 9) == 111 && buf_byte(b, p + 10) == 115 && buf_byte(b, p + 11) == 108 && buf_byte(b, p + 12) == 101 && buf_byte(b, p + 13) == 101 && buf_byte(b, p + 14) == 112) || (len == 9 && buf_byte(b, p + 0) == 103 && buf_byte(b, p + 1) == 101 && buf_byte(b, p + 2) == 116 && buf_byte(b, p + 3) == 114 && buf_byte(b, p + 4) == 97 && buf_byte(b, p + 5) == 110 && buf_byte(b, p + 6) == 100 && buf_byte(b, p + 7) == 111 && buf_byte(b, p + 8) == 109)) ? 8 : -1;

effect(mmap)
fn ef_name_to_bit_g1_0(b:int, p:int, len:int) -> int =
  ((len == 5 && buf_byte(b, p + 0) == 102 && buf_byte(b, p + 1) == 115 && buf_byte(b, p + 2) == 95 && buf_byte(b, p + 3) == 114 && buf_byte(b, p + 4) == 111) || (len == 7 && buf_byte(b, p + 0) == 102 && buf_byte(b, p + 1) == 115 && buf_byte(b, p + 2) == 95 && buf_byte(b, p + 3) == 114 && buf_byte(b, p + 4) == 101 && buf_byte(b, p + 5) == 97 && buf_byte(b, p + 6) == 100) || (len == 5 && buf_byte(b, p + 0) == 115 && buf_byte(b, p + 1) == 116 && buf_byte(b, p + 2) == 100 && buf_byte(b, p + 3) == 105 && buf_byte(b, p + 4) == 110) || (len == 4 && buf_byte(b, p + 0) == 114 && buf_byte(b, p + 1) == 101 && buf_byte(b, p + 2) == 97 && buf_byte(b, p + 3) == 100) || (len == 5 && buf_byte(b, p + 0) == 99 && buf_byte(b, p + 1) == 108 && buf_byte(b, p + 2) == 111 && buf_byte(b, p + 3) == 115 && buf_byte(b, p + 4) == 101) || (len == 5 && buf_byte(b, p + 0) == 102 && buf_byte(b, p + 1) == 115 && buf_byte(b, p + 2) == 116 && buf_byte(b, p + 3) == 97 && buf_byte(b, p + 4) == 116) || (len == 5 && buf_byte(b, p + 0) == 108 && buf_byte(b, p + 1) == 115 && buf_byte(b, p + 2) == 116 && buf_byte(b, p + 3) == 97 && buf_byte(b, p + 4) == 116) || (len == 10 && buf_byte(b, p + 0) == 110 && buf_byte(b, p + 1) == 101 && buf_byte(b, p + 2) == 119 && buf_byte(b, p + 3) == 102 && buf_byte(b, p + 4) == 115 && buf_byte(b, p + 5) == 116 && buf_byte(b, p + 6) == 97 && buf_byte(b, p + 7) == 116 && buf_byte(b, p + 8) == 97 && buf_byte(b, p + 9) == 116)) ? 16 : -1;

effect(mmap)
fn ef_name_to_bit_g1_1(b:int, p:int, len:int) -> int =
  ((len == 5 && buf_byte(b, p + 0) == 108 && buf_byte(b, p + 1) == 115 && buf_byte(b, p + 2) == 101 && buf_byte(b, p + 3) == 101 && buf_byte(b, p + 4) == 107) || (len == 5 && buf_byte(b, p + 0) == 102 && buf_byte(b, p + 1) == 108 && buf_byte(b, p + 2) == 111 && buf_byte(b, p + 3) == 99 && buf_byte(b, p + 4) == 107) || (len == 8 && buf_byte(b, p + 0) == 114 && buf_byte(b, p + 1) == 101 && buf_byte(b, p + 2) == 97 && buf_byte(b, p + 3) == 100 && buf_byte(b, p + 4) == 108 && buf_byte(b, p + 5) == 105 && buf_byte(b, p + 6) == 110 && buf_byte(b, p + 7) == 107) || (len == 10 && buf_byte(b, p + 0) == 114 && buf_byte(b, p + 1) == 101 && buf_byte(b, p + 2) == 97 && buf_byte(b, p + 3) == 100 && buf_byte(b, p + 4) == 108 && buf_byte(b, p + 5) == 105 && buf_byte(b, p + 6) == 110 && buf_byte(b, p + 7) == 107 && buf_byte(b, p + 8) == 97 && buf_byte(b, p + 9) == 116) || (len == 6 && buf_byte(b, p + 0) == 103 && buf_byte(b, p + 1) == 101 && buf_byte(b, p + 2) == 116 && buf_byte(b, p + 3) == 99 && buf_byte(b, p + 4) == 119 && buf_byte(b, p + 5) == 100) || (len == 5 && buf_byte(b, p + 0) == 102 && buf_byte(b, p + 1) == 99 && buf_byte(b, p + 2) == 110 && buf_byte(b, p + 3) == 116 && buf_byte(b, p + 4) == 108) || (len == 5 && buf_byte(b, p + 0) == 115 && buf_byte(b, p + 1) == 116 && buf_byte(b, p + 2) == 97 && buf_byte(b, p + 3) == 116 && buf_byte(b, p + 4) == 120) || (len == 7 && buf_byte(b, p + 0) == 111 && buf_byte(b, p + 1) == 112 && buf_byte(b, p + 2) == 101 && buf_byte(b, p + 3) == 110 && buf_byte(b, p + 4) == 97 && buf_byte(b, p + 5) == 116 && buf_byte(b, p + 6) == 50)) ? 16 : -1;

effect(mmap)
fn ef_name_to_bit_g1_2(b:int, p:int, len:int) -> int =
  ((len == 7 && buf_byte(b, p + 0) == 112 && buf_byte(b, p + 1) == 114 && buf_byte(b, p + 2) == 101 && buf_byte(b, p + 3) == 97 && buf_byte(b, p + 4) == 100 && buf_byte(b, p + 5) == 54 && buf_byte(b, p + 6) == 52) || (len == 7 && buf_byte(b, p + 0) == 102 && buf_byte(b, p + 1) == 115 && buf_byte(b, p + 2) == 116 && buf_byte(b, p + 3) == 97 && buf_byte(b, p + 4) == 116 && buf_byte(b, p + 5) == 102 && buf_byte(b, p + 6) == 115) || (len == 10 && buf_byte(b, p + 0) == 103 && buf_byte(b, p + 1) == 101 && buf_byte(b, p + 2) == 116 && buf_byte(b, p + 3) == 100 && buf_byte(b, p + 4) == 101 && buf_byte(b, p + 5) == 110 && buf_byte(b, p + 6) == 116 && buf_byte(b, p + 7) == 115 && buf_byte(b, p + 8) == 54 && buf_byte(b, p + 9) == 52)) ? 16 : -1;

effect(mmap)
fn ef_name_to_bit_g2_0(b:int, p:int, len:int) -> int =
  ((len == 5 && buf_byte(b, p + 0) == 102 && buf_byte(b, p + 1) == 115 && buf_byte(b, p + 2) == 95 && buf_byte(b, p + 3) == 114 && buf_byte(b, p + 4) == 119) || (len == 8 && buf_byte(b, p + 0) == 102 && buf_byte(b, p + 1) == 115 && buf_byte(b, p + 2) == 95 && buf_byte(b, p + 3) == 119 && buf_byte(b, p + 4) == 114 && buf_byte(b, p + 5) == 105 && buf_byte(b, p + 6) == 116 && buf_byte(b, p + 7) == 101) || (len == 6 && buf_byte(b, p + 0) == 111 && buf_byte(b, p + 1) == 112 && buf_byte(b, p + 2) == 101 && buf_byte(b, p + 3) == 110 && buf_byte(b, p + 4) == 97 && buf_byte(b, p + 5) == 116) || (len == 5 && buf_byte(b, p + 0) == 119 && buf_byte(b, p + 1) == 114 && buf_byte(b, p + 2) == 105 && buf_byte(b, p + 3) == 116 && buf_byte(b, p + 4) == 101) || (len == 8 && buf_byte(b, p + 0) == 112 && buf_byte(b, p + 1) == 119 && buf_byte(b, p + 2) == 114 && buf_byte(b, p + 3) == 105 && buf_byte(b, p + 4) == 116 && buf_byte(b, p + 5) == 101 && buf_byte(b, p + 6) == 54 && buf_byte(b, p + 7) == 52) || (len == 6 && buf_byte(b, p + 0) == 115 && buf_byte(b, p + 1) == 116 && buf_byte(b, p + 2) == 100 && buf_byte(b, p + 3) == 111 && buf_byte(b, p + 4) == 117 && buf_byte(b, p + 5) == 116) || (len == 5 && buf_byte(b, p + 0) == 102 && buf_byte(b, p + 1) == 115 && buf_byte(b, p + 2) == 121 && buf_byte(b, p + 3) == 110 && buf_byte(b, p + 4) == 99) || (len == 9 && buf_byte(b, p + 0) == 102 && buf_byte(b, p + 1) == 100 && buf_byte(b, p + 2) == 97 && buf_byte(b, p + 3) == 116 && buf_byte(b, p + 4) == 97 && buf_byte(b, p + 5) == 115 && buf_byte(b, p + 6) == 121 && buf_byte(b, p + 7) == 110 && buf_byte(b, p + 8) == 99)) ? 32 : -1;

effect(mmap)
fn ef_name_to_bit_g2_1(b:int, p:int, len:int) -> int =
  ((len == 5 && buf_byte(b, p + 0) == 109 && buf_byte(b, p + 1) == 107 && buf_byte(b, p + 2) == 100 && buf_byte(b, p + 3) == 105 && buf_byte(b, p + 4) == 114) || (len == 6 && buf_byte(b, p + 0) == 117 && buf_byte(b, p + 1) == 110 && buf_byte(b, p + 2) == 108 && buf_byte(b, p + 3) == 105 && buf_byte(b, p + 4) == 110 && buf_byte(b, p + 5) == 107) || (len == 6 && buf_byte(b, p + 0) == 114 && buf_byte(b, p + 1) == 101 && buf_byte(b, p + 2) == 110 && buf_byte(b, p + 3) == 97 && buf_byte(b, p + 4) == 109 && buf_byte(b, p + 5) == 101) || (len == 5 && buf_byte(b, p + 0) == 99 && buf_byte(b, p + 1) == 104 && buf_byte(b, p + 2) == 109 && buf_byte(b, p + 3) == 111 && buf_byte(b, p + 4) == 100) || (len == 6 && buf_byte(b, p + 0) == 102 && buf_byte(b, p + 1) == 99 && buf_byte(b, p + 2) == 104 && buf_byte(b, p + 3) == 109 && buf_byte(b, p + 4) == 111 && buf_byte(b, p + 5) == 100) || (len == 8 && buf_byte(b, p + 0) == 102 && buf_byte(b, p + 1) == 99 && buf_byte(b, p + 2) == 104 && buf_byte(b, p + 3) == 109 && buf_byte(b, p + 4) == 111 && buf_byte(b, p + 5) == 100 && buf_byte(b, p + 6) == 97 && buf_byte(b, p + 7) == 116) || (len == 5 && buf_byte(b, p + 0) == 99 && buf_byte(b, p + 1) == 104 && buf_byte(b, p + 2) == 111 && buf_byte(b, p + 3) == 119 && buf_byte(b, p + 4) == 110) || (len == 6 && buf_byte(b, p + 0) == 102 && buf_byte(b, p + 1) == 99 && buf_byte(b, p + 2) == 104 && buf_byte(b, p + 3) == 111 && buf_byte(b, p + 4) == 119 && buf_byte(b, p + 5) == 110)) ? 32 : -1;

effect(mmap)
fn ef_name_to_bit_g2_2(b:int, p:int, len:int) -> int =
  ((len == 9 && buf_byte(b, p + 0) == 117 && buf_byte(b, p + 1) == 116 && buf_byte(b, p + 2) == 105 && buf_byte(b, p + 3) == 109 && buf_byte(b, p + 4) == 101 && buf_byte(b, p + 5) == 110 && buf_byte(b, p + 6) == 115 && buf_byte(b, p + 7) == 97 && buf_byte(b, p + 8) == 116) || (len == 9 && buf_byte(b, p + 0) == 102 && buf_byte(b, p + 1) == 116 && buf_byte(b, p + 2) == 114 && buf_byte(b, p + 3) == 117 && buf_byte(b, p + 4) == 110 && buf_byte(b, p + 5) == 99 && buf_byte(b, p + 6) == 97 && buf_byte(b, p + 7) == 116 && buf_byte(b, p + 8) == 101) || (len == 7 && buf_byte(b, p + 0) == 115 && buf_byte(b, p + 1) == 121 && buf_byte(b, p + 2) == 109 && buf_byte(b, p + 3) == 108 && buf_byte(b, p + 4) == 105 && buf_byte(b, p + 5) == 110 && buf_byte(b, p + 6) == 107) || (len == 7 && buf_byte(b, p + 0) == 109 && buf_byte(b, p + 1) == 107 && buf_byte(b, p + 2) == 100 && buf_byte(b, p + 3) == 105 && buf_byte(b, p + 4) == 114 && buf_byte(b, p + 5) == 97 && buf_byte(b, p + 6) == 116) || (len == 8 && buf_byte(b, p + 0) == 117 && buf_byte(b, p + 1) == 110 && buf_byte(b, p + 2) == 108 && buf_byte(b, p + 3) == 105 && buf_byte(b, p + 4) == 110 && buf_byte(b, p + 5) == 107 && buf_byte(b, p + 6) == 97 && buf_byte(b, p + 7) == 116) || (len == 9 && buf_byte(b, p + 0) == 114 && buf_byte(b, p + 1) == 101 && buf_byte(b, p + 2) == 110 && buf_byte(b, p + 3) == 97 && buf_byte(b, p + 4) == 109 && buf_byte(b, p + 5) == 101 && buf_byte(b, p + 6) == 97 && buf_byte(b, p + 7) == 116 && buf_byte(b, p + 8) == 50) || (len == 12 && buf_byte(b, p + 0) == 109 && buf_byte(b, p + 1) == 101 && buf_byte(b, p + 2) == 109 && buf_byte(b, p + 3) == 102 && buf_byte(b, p + 4) == 100 && buf_byte(b, p + 5) == 95 && buf_byte(b, p + 6) == 99 && buf_byte(b, p + 7) == 114 && buf_byte(b, p + 8) == 101 && buf_byte(b, p + 9) == 97 && buf_byte(b, p + 10) == 116 && buf_byte(b, p + 11) == 101)) ? 32 : -1;

effect(mmap)
fn ef_name_to_bit_g3_0(b:int, p:int, len:int) -> int =
  ((len == 7 && buf_byte(b, p + 0) == 110 && buf_byte(b, p + 1) == 101 && buf_byte(b, p + 2) == 116 && buf_byte(b, p + 3) == 95 && buf_byte(b, p + 4) == 116 && buf_byte(b, p + 5) == 99 && buf_byte(b, p + 6) == 112) || (len == 8 && buf_byte(b, p + 0) == 110 && buf_byte(b, p + 1) == 101 && buf_byte(b, p + 2) == 116 && buf_byte(b, p + 3) == 95 && buf_byte(b, p + 4) == 117 && buf_byte(b, p + 5) == 110 && buf_byte(b, p + 6) == 105 && buf_byte(b, p + 7) == 120) || (len == 6 && buf_byte(b, p + 0) == 115 && buf_byte(b, p + 1) == 111 && buf_byte(b, p + 2) == 99 && buf_byte(b, p + 3) == 107 && buf_byte(b, p + 4) == 101 && buf_byte(b, p + 5) == 116) || (len == 7 && buf_byte(b, p + 0) == 99 && buf_byte(b, p + 1) == 111 && buf_byte(b, p + 2) == 110 && buf_byte(b, p + 3) == 110 && buf_byte(b, p + 4) == 101 && buf_byte(b, p + 5) == 99 && buf_byte(b, p + 6) == 116) || (len == 4 && buf_byte(b, p + 0) == 98 && buf_byte(b, p + 1) == 105 && buf_byte(b, p + 2) == 110 && buf_byte(b, p + 3) == 100) || (len == 6 && buf_byte(b, p + 0) == 108 && buf_byte(b, p + 1) == 105 && buf_byte(b, p + 2) == 115 && buf_byte(b, p + 3) == 116 && buf_byte(b, p + 4) == 101 && buf_byte(b, p + 5) == 110) || (len == 7 && buf_byte(b, p + 0) == 97 && buf_byte(b, p + 1) == 99 && buf_byte(b, p + 2) == 99 && buf_byte(b, p + 3) == 101 && buf_byte(b, p + 4) == 112 && buf_byte(b, p + 5) == 116 && buf_byte(b, p + 6) == 52) || (len == 10 && buf_byte(b, p + 0) == 115 && buf_byte(b, p + 1) == 101 && buf_byte(b, p + 2) == 116 && buf_byte(b, p + 3) == 115 && buf_byte(b, p + 4) == 111 && buf_byte(b, p + 5) == 99 && buf_byte(b, p + 6) == 107 && buf_byte(b, p + 7) == 111 && buf_byte(b, p + 8) == 112 && buf_byte(b, p + 9) == 116)) ? 64 : -1;

effect(mmap)
fn ef_name_to_bit_g3_1(b:int, p:int, len:int) -> int =
  ((len == 9 && buf_byte(b, p + 0) == 101 && buf_byte(b, p + 1) == 112 && buf_byte(b, p + 2) == 111 && buf_byte(b, p + 3) == 108 && buf_byte(b, p + 4) == 108 && buf_byte(b, p + 5) == 95 && buf_byte(b, p + 6) == 99 && buf_byte(b, p + 7) == 116 && buf_byte(b, p + 8) == 108) || (len == 13 && buf_byte(b, p + 0) == 101 && buf_byte(b, p + 1) == 112 && buf_byte(b, p + 2) == 111 && buf_byte(b, p + 3) == 108 && buf_byte(b, p + 4) == 108 && buf_byte(b, p + 5) == 95 && buf_byte(b, p + 6) == 99 && buf_byte(b, p + 7) == 114 && buf_byte(b, p + 8) == 101 && buf_byte(b, p + 9) == 97 && buf_byte(b, p + 10) == 116 && buf_byte(b, p + 11) == 101 && buf_byte(b, p + 12) == 49) || (len == 6 && buf_byte(b, p + 0) == 115 && buf_byte(b, p + 1) == 101 && buf_byte(b, p + 2) == 110 && buf_byte(b, p + 3) == 100 && buf_byte(b, p + 4) == 116 && buf_byte(b, p + 5) == 111) || (len == 8 && buf_byte(b, p + 0) == 114 && buf_byte(b, p + 1) == 101 && buf_byte(b, p + 2) == 99 && buf_byte(b, p + 3) == 118 && buf_byte(b, p + 4) == 102 && buf_byte(b, p + 5) == 114 && buf_byte(b, p + 6) == 111 && buf_byte(b, p + 7) == 109)) ? 64 : -1;

effect(mmap)
fn ef_name_to_bit_g4_0(b:int, p:int, len:int) -> int =
  ((len == 3 && buf_byte(b, p + 0) == 109 && buf_byte(b, p + 1) == 101 && buf_byte(b, p + 2) == 109) || (len == 4 && buf_byte(b, p + 0) == 109 && buf_byte(b, p + 1) == 109 && buf_byte(b, p + 2) == 97 && buf_byte(b, p + 3) == 112) || (len == 6 && buf_byte(b, p + 0) == 109 && buf_byte(b, p + 1) == 117 && buf_byte(b, p + 2) == 110 && buf_byte(b, p + 3) == 109 && buf_byte(b, p + 4) == 97 && buf_byte(b, p + 5) == 112) || (len == 3 && buf_byte(b, p + 0) == 98 && buf_byte(b, p + 1) == 114 && buf_byte(b, p + 2) == 107)) ? 128 : -1;

effect(mmap)
fn ef_name_to_bit_g5_0(b:int, p:int, len:int) -> int =
  ((len == 4 && buf_byte(b, p + 0) == 112 && buf_byte(b, p + 1) == 114 && buf_byte(b, p + 2) == 111 && buf_byte(b, p + 3) == 99) || (len == 4 && buf_byte(b, p + 0) == 112 && buf_byte(b, p + 1) == 105 && buf_byte(b, p + 2) == 112 && buf_byte(b, p + 3) == 101) || (len == 5 && buf_byte(b, p + 0) == 112 && buf_byte(b, p + 1) == 105 && buf_byte(b, p + 2) == 112 && buf_byte(b, p + 3) == 101 && buf_byte(b, p + 4) == 50) || (len == 4 && buf_byte(b, p + 0) == 102 && buf_byte(b, p + 1) == 111 && buf_byte(b, p + 2) == 114 && buf_byte(b, p + 3) == 107) || (len == 5 && buf_byte(b, p + 0) == 118 && buf_byte(b, p + 1) == 102 && buf_byte(b, p + 2) == 111 && buf_byte(b, p + 3) == 114 && buf_byte(b, p + 4) == 107) || (len == 5 && buf_byte(b, p + 0) == 99 && buf_byte(b, p + 1) == 108 && buf_byte(b, p + 2) == 111 && buf_byte(b, p + 3) == 110 && buf_byte(b, p + 4) == 101) || (len == 6 && buf_byte(b, p + 0) == 101 && buf_byte(b, p + 1) == 120 && buf_byte(b, p + 2) == 101 && buf_byte(b, p + 3) == 99 && buf_byte(b, p + 4) == 118 && buf_byte(b, p + 5) == 101) || (len == 5 && buf_byte(b, p + 0) == 119 && buf_byte(b, p + 1) == 97 && buf_byte(b, p + 2) == 105 && buf_byte(b, p + 3) == 116 && buf_byte(b, p + 4) == 52)) ? 256 : -1;

effect(mmap)
fn ef_name_to_bit_g5_1(b:int, p:int, len:int) -> int =
  ((len == 6 && buf_byte(b, p + 0) == 119 && buf_byte(b, p + 1) == 97 && buf_byte(b, p + 2) == 105 && buf_byte(b, p + 3) == 116 && buf_byte(b, p + 4) == 105 && buf_byte(b, p + 5) == 100) || (len == 4 && buf_byte(b, p + 0) == 107 && buf_byte(b, p + 1) == 105 && buf_byte(b, p + 2) == 108 && buf_byte(b, p + 3) == 108) || (len == 6 && buf_byte(b, p + 0) == 103 && buf_byte(b, p + 1) == 101 && buf_byte(b, p + 2) == 116 && buf_byte(b, p + 3) == 112 && buf_byte(b, p + 4) == 105 && buf_byte(b, p + 5) == 100) || (len == 6 && buf_byte(b, p + 0) == 103 && buf_byte(b, p + 1) == 101 && buf_byte(b, p + 2) == 116 && buf_byte(b, p + 3) == 117 && buf_byte(b, p + 4) == 105 && buf_byte(b, p + 5) == 100) || (len == 4 && buf_byte(b, p + 0) == 100 && buf_byte(b, p + 1) == 117 && buf_byte(b, p + 2) == 112 && buf_byte(b, p + 3) == 50) || (len == 4 && buf_byte(b, p + 0) == 112 && buf_byte(b, p + 1) == 111 && buf_byte(b, p + 2) == 108 && buf_byte(b, p + 3) == 108) || (len == 5 && buf_byte(b, p + 0) == 99 && buf_byte(b, p + 1) == 104 && buf_byte(b, p + 2) == 100 && buf_byte(b, p + 3) == 105 && buf_byte(b, p + 4) == 114)) ? 256 : -1;

effect(mmap)
fn ef_name_to_bit_g6_0(b:int, p:int, len:int) -> int =
  ((len == 4 && buf_byte(b, p + 0) == 112 && buf_byte(b, p + 1) == 117 && buf_byte(b, p + 2) == 114 && buf_byte(b, p + 3) == 101) || (len == 4 && buf_byte(b, p + 0) == 101 && buf_byte(b, p + 1) == 120 && buf_byte(b, p + 2) == 105 && buf_byte(b, p + 3) == 116) || (len == 10 && buf_byte(b, p + 0) == 101 && buf_byte(b, p + 1) == 120 && buf_byte(b, p + 2) == 105 && buf_byte(b, p + 3) == 116 && buf_byte(b, p + 4) == 95 && buf_byte(b, p + 5) == 103 && buf_byte(b, p + 6) == 114 && buf_byte(b, p + 7) == 111 && buf_byte(b, p + 8) == 117 && buf_byte(b, p + 9) == 112)) ? 0 : -1;

effect(mmap)
fn ef_name_to_bit_g1_3(b:int, p:int, len:int) -> int =
  ((len == 4 && buf_byte(b, p + 0) == 115 && buf_byte(b, p + 1) == 116 && buf_byte(b, p + 2) == 97 && buf_byte(b, p + 3) == 116) || (len == 6 && buf_byte(b, p + 0) == 97 && buf_byte(b, p + 1) == 99 && buf_byte(b, p + 2) == 99 && buf_byte(b, p + 3) == 101 && buf_byte(b, p + 4) == 115 && buf_byte(b, p + 5) == 115)) ? 16 : -1;

effect(mmap)
fn ef_name_to_bit_g2_3(b:int, p:int, len:int) -> int =
  ((len == 9 && buf_byte(b, p + 0) == 102 && buf_byte(b, p + 1) == 97 && buf_byte(b, p + 2) == 108 && buf_byte(b, p + 3) == 108 && buf_byte(b, p + 4) == 111 && buf_byte(b, p + 5) == 99 && buf_byte(b, p + 6) == 97 && buf_byte(b, p + 7) == 116 && buf_byte(b, p + 8) == 101) || (len == 6 && buf_byte(b, p + 0) == 108 && buf_byte(b, p + 1) == 99 && buf_byte(b, p + 2) == 104 && buf_byte(b, p + 3) == 111 && buf_byte(b, p + 4) == 119 && buf_byte(b, p + 5) == 110) || (len == 5 && buf_byte(b, p + 0) == 114 && buf_byte(b, p + 1) == 109 && buf_byte(b, p + 2) == 100 && buf_byte(b, p + 3) == 105 && buf_byte(b, p + 4) == 114) || (len == 6 && buf_byte(b, p + 0) == 115 && buf_byte(b, p + 1) == 116 && buf_byte(b, p + 2) == 97 && buf_byte(b, p + 3) == 116 && buf_byte(b, p + 4) == 102 && buf_byte(b, p + 5) == 115) || (len == 9 && buf_byte(b, p + 0) == 115 && buf_byte(b, p + 1) == 121 && buf_byte(b, p + 2) == 109 && buf_byte(b, p + 3) == 108 && buf_byte(b, p + 4) == 105 && buf_byte(b, p + 5) == 110 && buf_byte(b, p + 6) == 107 && buf_byte(b, p + 7) == 97 && buf_byte(b, p + 8) == 116) || (len == 6 && buf_byte(b, p + 0) == 115 && buf_byte(b, p + 1) == 121 && buf_byte(b, p + 2) == 110 && buf_byte(b, p + 3) == 99 && buf_byte(b, p + 4) == 102 && buf_byte(b, p + 5) == 115) || (len == 8 && buf_byte(b, p + 0) == 116 && buf_byte(b, p + 1) == 114 && buf_byte(b, p + 2) == 117 && buf_byte(b, p + 3) == 110 && buf_byte(b, p + 4) == 99 && buf_byte(b, p + 5) == 97 && buf_byte(b, p + 6) == 116 && buf_byte(b, p + 7) == 101) || (len == 5 && buf_byte(b, p + 0) == 117 && buf_byte(b, p + 1) == 109 && buf_byte(b, p + 2) == 97 && buf_byte(b, p + 3) == 115 && buf_byte(b, p + 4) == 107)) ? 32 : -1;

effect(mmap)
fn ef_name_to_bit(b:int, p:int, len:int) -> int =
  (let _r = ef_name_to_bit_g0_0(b, p, len) in _r != -1 ? _r : ((let _r = ef_name_to_bit_g1_0(b, p, len) in _r != -1 ? _r : ((let _r = ef_name_to_bit_g1_1(b, p, len) in _r != -1 ? _r : ((let _r = ef_name_to_bit_g1_2(b, p, len) in _r != -1 ? _r : ((let _r = ef_name_to_bit_g1_3(b, p, len) in _r != -1 ? _r : ((let _r = ef_name_to_bit_g2_0(b, p, len) in _r != -1 ? _r : ((let _r = ef_name_to_bit_g2_1(b, p, len) in _r != -1 ? _r : ((let _r = ef_name_to_bit_g2_2(b, p, len) in _r != -1 ? _r : ((let _r = ef_name_to_bit_g2_3(b, p, len) in _r != -1 ? _r : ((let _r = ef_name_to_bit_g3_0(b, p, len) in _r != -1 ? _r : ((let _r = ef_name_to_bit_g3_1(b, p, len) in _r != -1 ? _r : ((let _r = ef_name_to_bit_g4_0(b, p, len) in _r != -1 ? _r : ((let _r = ef_name_to_bit_g5_0(b, p, len) in _r != -1 ? _r : ((let _r = ef_name_to_bit_g5_1(b, p, len) in _r != -1 ? _r : ((let _r = ef_name_to_bit_g6_0(b, p, len) in _r != -1 ? _r : (-1))))))))))))))))))))))))))))));

effect(mmap)
fn ef_intrinsic_req_g0_0(b:int, p:int, len:int) -> int =
  ((len == 17 && buf_byte(b, p + 0) == 115 && buf_byte(b, p + 1) == 121 && buf_byte(b, p + 2) == 115 && buf_byte(b, p + 3) == 95 && buf_byte(b, p + 4) == 99 && buf_byte(b, p + 5) == 108 && buf_byte(b, p + 6) == 111 && buf_byte(b, p + 7) == 99 && buf_byte(b, p + 8) == 107 && buf_byte(b, p + 9) == 95 && buf_byte(b, p + 10) == 103 && buf_byte(b, p + 11) == 101 && buf_byte(b, p + 12) == 116 && buf_byte(b, p + 13) == 116 && buf_byte(b, p + 14) == 105 && buf_byte(b, p + 15) == 109 && buf_byte(b, p + 16) == 101) || (len == 13 && buf_byte(b, p + 0) == 115 && buf_byte(b, p + 1) == 121 && buf_byte(b, p + 2) == 115 && buf_byte(b, p + 3) == 95 && buf_byte(b, p + 4) == 110 && buf_byte(b, p + 5) == 97 && buf_byte(b, p + 6) == 110 && buf_byte(b, p + 7) == 111 && buf_byte(b, p + 8) == 115 && buf_byte(b, p + 9) == 108 && buf_byte(b, p + 10) == 101 && buf_byte(b, p + 11) == 101 && buf_byte(b, p + 12) == 112) || (len == 19 && buf_byte(b, p + 0) == 115 && buf_byte(b, p + 1) == 121 && buf_byte(b, p + 2) == 115 && buf_byte(b, p + 3) == 95 && buf_byte(b, p + 4) == 99 && buf_byte(b, p + 5) == 108 && buf_byte(b, p + 6) == 111 && buf_byte(b, p + 7) == 99 && buf_byte(b, p + 8) == 107 && buf_byte(b, p + 9) == 95 && buf_byte(b, p + 10) == 110 && buf_byte(b, p + 11) == 97 && buf_byte(b, p + 12) == 110 && buf_byte(b, p + 13) == 111 && buf_byte(b, p + 14) == 115 && buf_byte(b, p + 15) == 108 && buf_byte(b, p + 16) == 101 && buf_byte(b, p + 17) == 101 && buf_byte(b, p + 18) == 112) || (len == 13 && buf_byte(b, p + 0) == 115 && buf_byte(b, p + 1) == 121 && buf_byte(b, p + 2) == 115 && buf_byte(b, p + 3) == 95 && buf_byte(b, p + 4) == 103 && buf_byte(b, p + 5) == 101 && buf_byte(b, p + 6) == 116 && buf_byte(b, p + 7) == 114 && buf_byte(b, p + 8) == 97 && buf_byte(b, p + 9) == 110 && buf_byte(b, p + 10) == 100 && buf_byte(b, p + 11) == 111 && buf_byte(b, p + 12) == 109)) ? 8 : 0;

effect(mmap)
fn ef_intrinsic_req_g1_0(b:int, p:int, len:int) -> int =
  ((len == 13 && buf_byte(b, p + 0) == 115 && buf_byte(b, p + 1) == 121 && buf_byte(b, p + 2) == 115 && buf_byte(b, p + 3) == 95 && buf_byte(b, p + 4) == 111 && buf_byte(b, p + 5) == 112 && buf_byte(b, p + 6) == 101 && buf_byte(b, p + 7) == 110 && buf_byte(b, p + 8) == 97 && buf_byte(b, p + 9) == 116 && buf_byte(b, p + 10) == 95 && buf_byte(b, p + 11) == 114 && buf_byte(b, p + 12) == 111) || (len == 11 && buf_byte(b, p + 0) == 115 && buf_byte(b, p + 1) == 121 && buf_byte(b, p + 2) == 115 && buf_byte(b, p + 3) == 95 && buf_byte(b, p + 4) == 111 && buf_byte(b, p + 5) == 112 && buf_byte(b, p + 6) == 101 && buf_byte(b, p + 7) == 110 && buf_byte(b, p + 8) == 97 && buf_byte(b, p + 9) == 116 && buf_byte(b, p + 10) == 50) || (len == 9 && buf_byte(b, p + 0) == 115 && buf_byte(b, p + 1) == 121 && buf_byte(b, p + 2) == 115 && buf_byte(b, p + 3) == 95 && buf_byte(b, p + 4) == 102 && buf_byte(b, p + 5) == 99 && buf_byte(b, p + 6) == 110 && buf_byte(b, p + 7) == 116 && buf_byte(b, p + 8) == 108) || (len == 9 && buf_byte(b, p + 0) == 115 && buf_byte(b, p + 1) == 121 && buf_byte(b, p + 2) == 115 && buf_byte(b, p + 3) == 95 && buf_byte(b, p + 4) == 115 && buf_byte(b, p + 5) == 116 && buf_byte(b, p + 6) == 97 && buf_byte(b, p + 7) == 116 && buf_byte(b, p + 8) == 120) || (len == 11 && buf_byte(b, p + 0) == 115 && buf_byte(b, p + 1) == 121 && buf_byte(b, p + 2) == 115 && buf_byte(b, p + 3) == 95 && buf_byte(b, p + 4) == 102 && buf_byte(b, p + 5) == 115 && buf_byte(b, p + 6) == 116 && buf_byte(b, p + 7) == 97 && buf_byte(b, p + 8) == 116 && buf_byte(b, p + 9) == 102 && buf_byte(b, p + 10) == 115) || (len == 11 && buf_byte(b, p + 0) == 115 && buf_byte(b, p + 1) == 121 && buf_byte(b, p + 2) == 115 && buf_byte(b, p + 3) == 95 && buf_byte(b, p + 4) == 112 && buf_byte(b, p + 5) == 114 && buf_byte(b, p + 6) == 101 && buf_byte(b, p + 7) == 97 && buf_byte(b, p + 8) == 100 && buf_byte(b, p + 9) == 54 && buf_byte(b, p + 10) == 52) || (len == 14 && buf_byte(b, p + 0) == 115 && buf_byte(b, p + 1) == 121 && buf_byte(b, p + 2) == 115 && buf_byte(b, p + 3) == 95 && buf_byte(b, p + 4) == 103 && buf_byte(b, p + 5) == 101 && buf_byte(b, p + 6) == 116 && buf_byte(b, p + 7) == 100 && buf_byte(b, p + 8) == 101 && buf_byte(b, p + 9) == 110 && buf_byte(b, p + 10) == 116 && buf_byte(b, p + 11) == 115 && buf_byte(b, p + 12) == 54 && buf_byte(b, p + 13) == 52) || (len == 10 && buf_byte(b, p + 0) == 115 && buf_byte(b, p + 1) == 121 && buf_byte(b, p + 2) == 115 && buf_byte(b, p + 3) == 95 && buf_byte(b, p + 4) == 111 && buf_byte(b, p + 5) == 112 && buf_byte(b, p + 6) == 101 && buf_byte(b, p + 7) == 110 && buf_byte(b, p + 8) == 97 && buf_byte(b, p + 9) == 116)) ? 48 : 0;

effect(mmap)
fn ef_intrinsic_req_g1_1(b:int, p:int, len:int) -> int =
  ((len == 12 && buf_byte(b, p + 0) == 115 && buf_byte(b, p + 1) == 121 && buf_byte(b, p + 2) == 115 && buf_byte(b, p + 3) == 95 && buf_byte(b, p + 4) == 114 && buf_byte(b, p + 5) == 101 && buf_byte(b, p + 6) == 97 && buf_byte(b, p + 7) == 100 && buf_byte(b, p + 8) == 108 && buf_byte(b, p + 9) == 105 && buf_byte(b, p + 10) == 110 && buf_byte(b, p + 11) == 107) || (len == 14 && buf_byte(b, p + 0) == 115 && buf_byte(b, p + 1) == 121 && buf_byte(b, p + 2) == 115 && buf_byte(b, p + 3) == 95 && buf_byte(b, p + 4) == 114 && buf_byte(b, p + 5) == 101 && buf_byte(b, p + 6) == 97 && buf_byte(b, p + 7) == 100 && buf_byte(b, p + 8) == 108 && buf_byte(b, p + 9) == 105 && buf_byte(b, p + 10) == 110 && buf_byte(b, p + 11) == 107 && buf_byte(b, p + 12) == 97 && buf_byte(b, p + 13) == 116) || (len == 10 && buf_byte(b, p + 0) == 115 && buf_byte(b, p + 1) == 121 && buf_byte(b, p + 2) == 115 && buf_byte(b, p + 3) == 95 && buf_byte(b, p + 4) == 103 && buf_byte(b, p + 5) == 101 && buf_byte(b, p + 6) == 116 && buf_byte(b, p + 7) == 99 && buf_byte(b, p + 8) == 119 && buf_byte(b, p + 9) == 100) || (len == 14 && buf_byte(b, p + 0) == 115 && buf_byte(b, p + 1) == 121 && buf_byte(b, p + 2) == 115 && buf_byte(b, p + 3) == 95 && buf_byte(b, p + 4) == 110 && buf_byte(b, p + 5) == 101 && buf_byte(b, p + 6) == 119 && buf_byte(b, p + 7) == 102 && buf_byte(b, p + 8) == 115 && buf_byte(b, p + 9) == 116 && buf_byte(b, p + 10) == 97 && buf_byte(b, p + 11) == 116 && buf_byte(b, p + 12) == 97 && buf_byte(b, p + 13) == 116) || (len == 9 && buf_byte(b, p + 0) == 115 && buf_byte(b, p + 1) == 121 && buf_byte(b, p + 2) == 115 && buf_byte(b, p + 3) == 95 && buf_byte(b, p + 4) == 108 && buf_byte(b, p + 5) == 115 && buf_byte(b, p + 6) == 101 && buf_byte(b, p + 7) == 101 && buf_byte(b, p + 8) == 107) || (len == 9 && buf_byte(b, p + 0) == 115 && buf_byte(b, p + 1) == 121 && buf_byte(b, p + 2) == 115 && buf_byte(b, p + 3) == 95 && buf_byte(b, p + 4) == 102 && buf_byte(b, p + 5) == 108 && buf_byte(b, p + 6) == 111 && buf_byte(b, p + 7) == 99 && buf_byte(b, p + 8) == 107)) ? 48 : 0;

effect(mmap)
fn ef_intrinsic_req_g2_0(b:int, p:int, len:int) -> int =
  ((len == 12 && buf_byte(b, p + 0) == 115 && buf_byte(b, p + 1) == 121 && buf_byte(b, p + 2) == 115 && buf_byte(b, p + 3) == 95 && buf_byte(b, p + 4) == 112 && buf_byte(b, p + 5) == 119 && buf_byte(b, p + 6) == 114 && buf_byte(b, p + 7) == 105 && buf_byte(b, p + 8) == 116 && buf_byte(b, p + 9) == 101 && buf_byte(b, p + 10) == 54 && buf_byte(b, p + 11) == 52) || (len == 13 && buf_byte(b, p + 0) == 115 && buf_byte(b, p + 1) == 121 && buf_byte(b, p + 2) == 115 && buf_byte(b, p + 3) == 95 && buf_byte(b, p + 4) == 111 && buf_byte(b, p + 5) == 112 && buf_byte(b, p + 6) == 101 && buf_byte(b, p + 7) == 110 && buf_byte(b, p + 8) == 97 && buf_byte(b, p + 9) == 116 && buf_byte(b, p + 10) == 95 && buf_byte(b, p + 11) == 114 && buf_byte(b, p + 12) == 119) || (len == 9 && buf_byte(b, p + 0) == 115 && buf_byte(b, p + 1) == 121 && buf_byte(b, p + 2) == 115 && buf_byte(b, p + 3) == 95 && buf_byte(b, p + 4) == 102 && buf_byte(b, p + 5) == 115 && buf_byte(b, p + 6) == 121 && buf_byte(b, p + 7) == 110 && buf_byte(b, p + 8) == 99) || (len == 13 && buf_byte(b, p + 0) == 115 && buf_byte(b, p + 1) == 121 && buf_byte(b, p + 2) == 115 && buf_byte(b, p + 3) == 95 && buf_byte(b, p + 4) == 102 && buf_byte(b, p + 5) == 100 && buf_byte(b, p + 6) == 97 && buf_byte(b, p + 7) == 116 && buf_byte(b, p + 8) == 97 && buf_byte(b, p + 9) == 115 && buf_byte(b, p + 10) == 121 && buf_byte(b, p + 11) == 110 && buf_byte(b, p + 12) == 99) || (len == 9 && buf_byte(b, p + 0) == 115 && buf_byte(b, p + 1) == 121 && buf_byte(b, p + 2) == 115 && buf_byte(b, p + 3) == 95 && buf_byte(b, p + 4) == 109 && buf_byte(b, p + 5) == 107 && buf_byte(b, p + 6) == 100 && buf_byte(b, p + 7) == 105 && buf_byte(b, p + 8) == 114) || (len == 10 && buf_byte(b, p + 0) == 115 && buf_byte(b, p + 1) == 121 && buf_byte(b, p + 2) == 115 && buf_byte(b, p + 3) == 95 && buf_byte(b, p + 4) == 117 && buf_byte(b, p + 5) == 110 && buf_byte(b, p + 6) == 108 && buf_byte(b, p + 7) == 105 && buf_byte(b, p + 8) == 110 && buf_byte(b, p + 9) == 107) || (len == 10 && buf_byte(b, p + 0) == 115 && buf_byte(b, p + 1) == 121 && buf_byte(b, p + 2) == 115 && buf_byte(b, p + 3) == 95 && buf_byte(b, p + 4) == 114 && buf_byte(b, p + 5) == 101 && buf_byte(b, p + 6) == 110 && buf_byte(b, p + 7) == 97 && buf_byte(b, p + 8) == 109 && buf_byte(b, p + 9) == 101) || (len == 9 && buf_byte(b, p + 0) == 115 && buf_byte(b, p + 1) == 121 && buf_byte(b, p + 2) == 115 && buf_byte(b, p + 3) == 95 && buf_byte(b, p + 4) == 99 && buf_byte(b, p + 5) == 104 && buf_byte(b, p + 6) == 109 && buf_byte(b, p + 7) == 111 && buf_byte(b, p + 8) == 100)) ? 32 : 0;

effect(mmap)
fn ef_intrinsic_req_g2_1(b:int, p:int, len:int) -> int =
  ((len == 10 && buf_byte(b, p + 0) == 115 && buf_byte(b, p + 1) == 121 && buf_byte(b, p + 2) == 115 && buf_byte(b, p + 3) == 95 && buf_byte(b, p + 4) == 102 && buf_byte(b, p + 5) == 99 && buf_byte(b, p + 6) == 104 && buf_byte(b, p + 7) == 109 && buf_byte(b, p + 8) == 111 && buf_byte(b, p + 9) == 100) || (len == 12 && buf_byte(b, p + 0) == 115 && buf_byte(b, p + 1) == 121 && buf_byte(b, p + 2) == 115 && buf_byte(b, p + 3) == 95 && buf_byte(b, p + 4) == 102 && buf_byte(b, p + 5) == 99 && buf_byte(b, p + 6) == 104 && buf_byte(b, p + 7) == 109 && buf_byte(b, p + 8) == 111 && buf_byte(b, p + 9) == 100 && buf_byte(b, p + 10) == 97 && buf_byte(b, p + 11) == 116) || (len == 9 && buf_byte(b, p + 0) == 115 && buf_byte(b, p + 1) == 121 && buf_byte(b, p + 2) == 115 && buf_byte(b, p + 3) == 95 && buf_byte(b, p + 4) == 99 && buf_byte(b, p + 5) == 104 && buf_byte(b, p + 6) == 111 && buf_byte(b, p + 7) == 119 && buf_byte(b, p + 8) == 110) || (len == 10 && buf_byte(b, p + 0) == 115 && buf_byte(b, p + 1) == 121 && buf_byte(b, p + 2) == 115 && buf_byte(b, p + 3) == 95 && buf_byte(b, p + 4) == 102 && buf_byte(b, p + 5) == 99 && buf_byte(b, p + 6) == 104 && buf_byte(b, p + 7) == 111 && buf_byte(b, p + 8) == 119 && buf_byte(b, p + 9) == 110) || (len == 13 && buf_byte(b, p + 0) == 115 && buf_byte(b, p + 1) == 121 && buf_byte(b, p + 2) == 115 && buf_byte(b, p + 3) == 95 && buf_byte(b, p + 4) == 117 && buf_byte(b, p + 5) == 116 && buf_byte(b, p + 6) == 105 && buf_byte(b, p + 7) == 109 && buf_byte(b, p + 8) == 101 && buf_byte(b, p + 9) == 110 && buf_byte(b, p + 10) == 115 && buf_byte(b, p + 11) == 97 && buf_byte(b, p + 12) == 116) || (len == 13 && buf_byte(b, p + 0) == 115 && buf_byte(b, p + 1) == 121 && buf_byte(b, p + 2) == 115 && buf_byte(b, p + 3) == 95 && buf_byte(b, p + 4) == 102 && buf_byte(b, p + 5) == 116 && buf_byte(b, p + 6) == 114 && buf_byte(b, p + 7) == 117 && buf_byte(b, p + 8) == 110 && buf_byte(b, p + 9) == 99 && buf_byte(b, p + 10) == 97 && buf_byte(b, p + 11) == 116 && buf_byte(b, p + 12) == 101) || (len == 16 && buf_byte(b, p + 0) == 115 && buf_byte(b, p + 1) == 121 && buf_byte(b, p + 2) == 115 && buf_byte(b, p + 3) == 95 && buf_byte(b, p + 4) == 109 && buf_byte(b, p + 5) == 101 && buf_byte(b, p + 6) == 109 && buf_byte(b, p + 7) == 102 && buf_byte(b, p + 8) == 100 && buf_byte(b, p + 9) == 95 && buf_byte(b, p + 10) == 99 && buf_byte(b, p + 11) == 114 && buf_byte(b, p + 12) == 101 && buf_byte(b, p + 13) == 97 && buf_byte(b, p + 14) == 116 && buf_byte(b, p + 15) == 101) || (len == 11 && buf_byte(b, p + 0) == 115 && buf_byte(b, p + 1) == 121 && buf_byte(b, p + 2) == 115 && buf_byte(b, p + 3) == 95 && buf_byte(b, p + 4) == 115 && buf_byte(b, p + 5) == 121 && buf_byte(b, p + 6) == 109 && buf_byte(b, p + 7) == 108 && buf_byte(b, p + 8) == 105 && buf_byte(b, p + 9) == 110 && buf_byte(b, p + 10) == 107)) ? 32 : 0;

effect(mmap)
fn ef_intrinsic_req_g2_2(b:int, p:int, len:int) -> int =
  ((len == 11 && buf_byte(b, p + 0) == 115 && buf_byte(b, p + 1) == 121 && buf_byte(b, p + 2) == 115 && buf_byte(b, p + 3) == 95 && buf_byte(b, p + 4) == 109 && buf_byte(b, p + 5) == 107 && buf_byte(b, p + 6) == 100 && buf_byte(b, p + 7) == 105 && buf_byte(b, p + 8) == 114 && buf_byte(b, p + 9) == 97 && buf_byte(b, p + 10) == 116) || (len == 12 && buf_byte(b, p + 0) == 115 && buf_byte(b, p + 1) == 121 && buf_byte(b, p + 2) == 115 && buf_byte(b, p + 3) == 95 && buf_byte(b, p + 4) == 117 && buf_byte(b, p + 5) == 110 && buf_byte(b, p + 6) == 108 && buf_byte(b, p + 7) == 105 && buf_byte(b, p + 8) == 110 && buf_byte(b, p + 9) == 107 && buf_byte(b, p + 10) == 97 && buf_byte(b, p + 11) == 116) || (len == 13 && buf_byte(b, p + 0) == 115 && buf_byte(b, p + 1) == 121 && buf_byte(b, p + 2) == 115 && buf_byte(b, p + 3) == 95 && buf_byte(b, p + 4) == 114 && buf_byte(b, p + 5) == 101 && buf_byte(b, p + 6) == 110 && buf_byte(b, p + 7) == 97 && buf_byte(b, p + 8) == 109 && buf_byte(b, p + 9) == 101 && buf_byte(b, p + 10) == 97 && buf_byte(b, p + 11) == 116 && buf_byte(b, p + 12) == 50)) ? 32 : 0;

effect(mmap)
fn ef_intrinsic_req_g3_0(b:int, p:int, len:int) -> int =
  ((len == 8 && buf_byte(b, p + 0) == 115 && buf_byte(b, p + 1) == 121 && buf_byte(b, p + 2) == 115 && buf_byte(b, p + 3) == 95 && buf_byte(b, p + 4) == 114 && buf_byte(b, p + 5) == 101 && buf_byte(b, p + 6) == 97 && buf_byte(b, p + 7) == 100) || (len == 9 && buf_byte(b, p + 0) == 115 && buf_byte(b, p + 1) == 121 && buf_byte(b, p + 2) == 115 && buf_byte(b, p + 3) == 95 && buf_byte(b, p + 4) == 99 && buf_byte(b, p + 5) == 108 && buf_byte(b, p + 6) == 111 && buf_byte(b, p + 7) == 115 && buf_byte(b, p + 8) == 101)) ? 112 : 0;

effect(mmap)
fn ef_intrinsic_req_g4_0(b:int, p:int, len:int) -> int =
  ((len == 9 && buf_byte(b, p + 0) == 115 && buf_byte(b, p + 1) == 121 && buf_byte(b, p + 2) == 115 && buf_byte(b, p + 3) == 95 && buf_byte(b, p + 4) == 119 && buf_byte(b, p + 5) == 114 && buf_byte(b, p + 6) == 105 && buf_byte(b, p + 7) == 116 && buf_byte(b, p + 8) == 101)) ? 96 : 0;

effect(mmap)
fn ef_intrinsic_req_g5_0(b:int, p:int, len:int) -> int =
  ((len == 10 && buf_byte(b, p + 0) == 115 && buf_byte(b, p + 1) == 121 && buf_byte(b, p + 2) == 115 && buf_byte(b, p + 3) == 95 && buf_byte(b, p + 4) == 115 && buf_byte(b, p + 5) == 111 && buf_byte(b, p + 6) == 99 && buf_byte(b, p + 7) == 107 && buf_byte(b, p + 8) == 101 && buf_byte(b, p + 9) == 116) || (len == 11 && buf_byte(b, p + 0) == 115 && buf_byte(b, p + 1) == 121 && buf_byte(b, p + 2) == 115 && buf_byte(b, p + 3) == 95 && buf_byte(b, p + 4) == 99 && buf_byte(b, p + 5) == 111 && buf_byte(b, p + 6) == 110 && buf_byte(b, p + 7) == 110 && buf_byte(b, p + 8) == 101 && buf_byte(b, p + 9) == 99 && buf_byte(b, p + 10) == 116) || (len == 8 && buf_byte(b, p + 0) == 115 && buf_byte(b, p + 1) == 121 && buf_byte(b, p + 2) == 115 && buf_byte(b, p + 3) == 95 && buf_byte(b, p + 4) == 98 && buf_byte(b, p + 5) == 105 && buf_byte(b, p + 6) == 110 && buf_byte(b, p + 7) == 100) || (len == 10 && buf_byte(b, p + 0) == 115 && buf_byte(b, p + 1) == 121 && buf_byte(b, p + 2) == 115 && buf_byte(b, p + 3) == 95 && buf_byte(b, p + 4) == 108 && buf_byte(b, p + 5) == 105 && buf_byte(b, p + 6) == 115 && buf_byte(b, p + 7) == 116 && buf_byte(b, p + 8) == 101 && buf_byte(b, p + 9) == 110) || (len == 11 && buf_byte(b, p + 0) == 115 && buf_byte(b, p + 1) == 121 && buf_byte(b, p + 2) == 115 && buf_byte(b, p + 3) == 95 && buf_byte(b, p + 4) == 97 && buf_byte(b, p + 5) == 99 && buf_byte(b, p + 6) == 99 && buf_byte(b, p + 7) == 101 && buf_byte(b, p + 8) == 112 && buf_byte(b, p + 9) == 116 && buf_byte(b, p + 10) == 52) || (len == 14 && buf_byte(b, p + 0) == 115 && buf_byte(b, p + 1) == 121 && buf_byte(b, p + 2) == 115 && buf_byte(b, p + 3) == 95 && buf_byte(b, p + 4) == 115 && buf_byte(b, p + 5) == 101 && buf_byte(b, p + 6) == 116 && buf_byte(b, p + 7) == 115 && buf_byte(b, p + 8) == 111 && buf_byte(b, p + 9) == 99 && buf_byte(b, p + 10) == 107 && buf_byte(b, p + 11) == 111 && buf_byte(b, p + 12) == 112 && buf_byte(b, p + 13) == 116) || (len == 10 && buf_byte(b, p + 0) == 115 && buf_byte(b, p + 1) == 121 && buf_byte(b, p + 2) == 115 && buf_byte(b, p + 3) == 95 && buf_byte(b, p + 4) == 115 && buf_byte(b, p + 5) == 101 && buf_byte(b, p + 6) == 110 && buf_byte(b, p + 7) == 100 && buf_byte(b, p + 8) == 116 && buf_byte(b, p + 9) == 111) || (len == 12 && buf_byte(b, p + 0) == 115 && buf_byte(b, p + 1) == 121 && buf_byte(b, p + 2) == 115 && buf_byte(b, p + 3) == 95 && buf_byte(b, p + 4) == 114 && buf_byte(b, p + 5) == 101 && buf_byte(b, p + 6) == 99 && buf_byte(b, p + 7) == 118 && buf_byte(b, p + 8) == 102 && buf_byte(b, p + 9) == 114 && buf_byte(b, p + 10) == 111 && buf_byte(b, p + 11) == 109)) ? 64 : 0;

effect(mmap)
fn ef_intrinsic_req_g5_1(b:int, p:int, len:int) -> int =
  ((len == 17 && buf_byte(b, p + 0) == 115 && buf_byte(b, p + 1) == 121 && buf_byte(b, p + 2) == 115 && buf_byte(b, p + 3) == 95 && buf_byte(b, p + 4) == 101 && buf_byte(b, p + 5) == 112 && buf_byte(b, p + 6) == 111 && buf_byte(b, p + 7) == 108 && buf_byte(b, p + 8) == 108 && buf_byte(b, p + 9) == 95 && buf_byte(b, p + 10) == 99 && buf_byte(b, p + 11) == 114 && buf_byte(b, p + 12) == 101 && buf_byte(b, p + 13) == 97 && buf_byte(b, p + 14) == 116 && buf_byte(b, p + 15) == 101 && buf_byte(b, p + 16) == 49) || (len == 13 && buf_byte(b, p + 0) == 115 && buf_byte(b, p + 1) == 121 && buf_byte(b, p + 2) == 115 && buf_byte(b, p + 3) == 95 && buf_byte(b, p + 4) == 101 && buf_byte(b, p + 5) == 112 && buf_byte(b, p + 6) == 111 && buf_byte(b, p + 7) == 108 && buf_byte(b, p + 8) == 108 && buf_byte(b, p + 9) == 95 && buf_byte(b, p + 10) == 99 && buf_byte(b, p + 11) == 116 && buf_byte(b, p + 12) == 108) || (len == 14 && buf_byte(b, p + 0) == 115 && buf_byte(b, p + 1) == 121 && buf_byte(b, p + 2) == 115 && buf_byte(b, p + 3) == 95 && buf_byte(b, p + 4) == 101 && buf_byte(b, p + 5) == 112 && buf_byte(b, p + 6) == 111 && buf_byte(b, p + 7) == 108 && buf_byte(b, p + 8) == 108 && buf_byte(b, p + 9) == 95 && buf_byte(b, p + 10) == 119 && buf_byte(b, p + 11) == 97 && buf_byte(b, p + 12) == 105 && buf_byte(b, p + 13) == 116)) ? 64 : 0;

effect(mmap)
fn ef_intrinsic_req_g6_0(b:int, p:int, len:int) -> int =
  ((len == 8 && buf_byte(b, p + 0) == 115 && buf_byte(b, p + 1) == 121 && buf_byte(b, p + 2) == 115 && buf_byte(b, p + 3) == 95 && buf_byte(b, p + 4) == 109 && buf_byte(b, p + 5) == 109 && buf_byte(b, p + 6) == 97 && buf_byte(b, p + 7) == 112) || (len == 10 && buf_byte(b, p + 0) == 115 && buf_byte(b, p + 1) == 121 && buf_byte(b, p + 2) == 115 && buf_byte(b, p + 3) == 95 && buf_byte(b, p + 4) == 109 && buf_byte(b, p + 5) == 117 && buf_byte(b, p + 6) == 110 && buf_byte(b, p + 7) == 109 && buf_byte(b, p + 8) == 97 && buf_byte(b, p + 9) == 112) || (len == 11 && buf_byte(b, p + 0) == 115 && buf_byte(b, p + 1) == 121 && buf_byte(b, p + 2) == 115 && buf_byte(b, p + 3) == 95 && buf_byte(b, p + 4) == 109 && buf_byte(b, p + 5) == 109 && buf_byte(b, p + 6) == 97 && buf_byte(b, p + 7) == 112 && buf_byte(b, p + 8) == 95 && buf_byte(b, p + 9) == 102 && buf_byte(b, p + 10) == 100) || (len == 7 && buf_byte(b, p + 0) == 115 && buf_byte(b, p + 1) == 121 && buf_byte(b, p + 2) == 115 && buf_byte(b, p + 3) == 95 && buf_byte(b, p + 4) == 98 && buf_byte(b, p + 5) == 114 && buf_byte(b, p + 6) == 107)) ? 128 : 0;

effect(mmap)
fn ef_intrinsic_req_g7_0(b:int, p:int, len:int) -> int =
  ((len == 8 && buf_byte(b, p + 0) == 115 && buf_byte(b, p + 1) == 121 && buf_byte(b, p + 2) == 115 && buf_byte(b, p + 3) == 95 && buf_byte(b, p + 4) == 112 && buf_byte(b, p + 5) == 105 && buf_byte(b, p + 6) == 112 && buf_byte(b, p + 7) == 101) || (len == 9 && buf_byte(b, p + 0) == 115 && buf_byte(b, p + 1) == 121 && buf_byte(b, p + 2) == 115 && buf_byte(b, p + 3) == 95 && buf_byte(b, p + 4) == 112 && buf_byte(b, p + 5) == 105 && buf_byte(b, p + 6) == 112 && buf_byte(b, p + 7) == 101 && buf_byte(b, p + 8) == 50) || (len == 8 && buf_byte(b, p + 0) == 115 && buf_byte(b, p + 1) == 121 && buf_byte(b, p + 2) == 115 && buf_byte(b, p + 3) == 95 && buf_byte(b, p + 4) == 102 && buf_byte(b, p + 5) == 111 && buf_byte(b, p + 6) == 114 && buf_byte(b, p + 7) == 107) || (len == 9 && buf_byte(b, p + 0) == 115 && buf_byte(b, p + 1) == 121 && buf_byte(b, p + 2) == 115 && buf_byte(b, p + 3) == 95 && buf_byte(b, p + 4) == 118 && buf_byte(b, p + 5) == 102 && buf_byte(b, p + 6) == 111 && buf_byte(b, p + 7) == 114 && buf_byte(b, p + 8) == 107) || (len == 9 && buf_byte(b, p + 0) == 115 && buf_byte(b, p + 1) == 121 && buf_byte(b, p + 2) == 115 && buf_byte(b, p + 3) == 95 && buf_byte(b, p + 4) == 99 && buf_byte(b, p + 5) == 108 && buf_byte(b, p + 6) == 111 && buf_byte(b, p + 7) == 110 && buf_byte(b, p + 8) == 101) || (len == 10 && buf_byte(b, p + 0) == 115 && buf_byte(b, p + 1) == 121 && buf_byte(b, p + 2) == 115 && buf_byte(b, p + 3) == 95 && buf_byte(b, p + 4) == 101 && buf_byte(b, p + 5) == 120 && buf_byte(b, p + 6) == 101 && buf_byte(b, p + 7) == 99 && buf_byte(b, p + 8) == 118 && buf_byte(b, p + 9) == 101) || (len == 9 && buf_byte(b, p + 0) == 115 && buf_byte(b, p + 1) == 121 && buf_byte(b, p + 2) == 115 && buf_byte(b, p + 3) == 95 && buf_byte(b, p + 4) == 119 && buf_byte(b, p + 5) == 97 && buf_byte(b, p + 6) == 105 && buf_byte(b, p + 7) == 116 && buf_byte(b, p + 8) == 52) || (len == 10 && buf_byte(b, p + 0) == 115 && buf_byte(b, p + 1) == 121 && buf_byte(b, p + 2) == 115 && buf_byte(b, p + 3) == 95 && buf_byte(b, p + 4) == 119 && buf_byte(b, p + 5) == 97 && buf_byte(b, p + 6) == 105 && buf_byte(b, p + 7) == 116 && buf_byte(b, p + 8) == 105 && buf_byte(b, p + 9) == 100)) ? 256 : 0;

effect(mmap)
