// ---- string literals ----
effect(mmap)
fn lit_cmd_lower(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 45) + buf_set_byte(b, 1, 45) + buf_set_byte(b, 2, 108) + buf_set_byte(b, 3, 111)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 119) + buf_set_byte(b, 5, 101) + buf_set_byte(b, 6, 114) + buf_set_byte(b, 7, 0)) & 0 in
  8 + ((_k0 + _k1) & 0);

effect(mmap)
fn lit_usage(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 85) + buf_set_byte(b, 1, 115) + buf_set_byte(b, 2, 97) + buf_set_byte(b, 3, 103)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 101) + buf_set_byte(b, 5, 58) + buf_set_byte(b, 6, 32) + buf_set_byte(b, 7, 103)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 115) + buf_set_byte(b, 9, 95) + buf_set_byte(b, 10, 100) + buf_set_byte(b, 11, 114)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 105) + buf_set_byte(b, 13, 118) + buf_set_byte(b, 14, 101) + buf_set_byte(b, 15, 114)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 95) + buf_set_byte(b, 17, 114) + buf_set_byte(b, 18, 101) + buf_set_byte(b, 19, 99)) & 0 in
  let _k5 = (buf_set_byte(b, 20, 111) + buf_set_byte(b, 21, 114) + buf_set_byte(b, 22, 100) + buf_set_byte(b, 23, 95)) & 0 in
  let _k6 = (buf_set_byte(b, 24, 118) + buf_set_byte(b, 25, 105) + buf_set_byte(b, 26, 101) + buf_set_byte(b, 27, 119)) & 0 in
  let _k7 = (buf_set_byte(b, 28, 46) + buf_set_byte(b, 29, 101) + buf_set_byte(b, 30, 108) + buf_set_byte(b, 31, 102)) & 0 in
  let _k8 = (buf_set_byte(b, 32, 32) + buf_set_byte(b, 33, 45) + buf_set_byte(b, 34, 45) + buf_set_byte(b, 35, 108)) & 0 in
  let _k9 = (buf_set_byte(b, 36, 111) + buf_set_byte(b, 37, 119) + buf_set_byte(b, 38, 101) + buf_set_byte(b, 39, 114)) & 0 in
  let _k10 = (buf_set_byte(b, 40, 32) + buf_set_byte(b, 41, 60) + buf_set_byte(b, 42, 115) + buf_set_byte(b, 43, 114)) & 0 in
  let _k11 = (buf_set_byte(b, 44, 99) + buf_set_byte(b, 45, 46) + buf_set_byte(b, 46, 103) + buf_set_byte(b, 47, 115)) & 0 in
  let _k12 = (buf_set_byte(b, 48, 62) + buf_set_byte(b, 49, 10)) & 0 in
  50 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5 + _k6 + _k7 + _k8 + _k9 + _k10 + _k11 + _k12) & 0);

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
fn lit_e_syntax(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 69) + buf_set_byte(b, 1, 95) + buf_set_byte(b, 2, 82) + buf_set_byte(b, 3, 69)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 67) + buf_set_byte(b, 5, 79) + buf_set_byte(b, 6, 82) + buf_set_byte(b, 7, 68)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 95) + buf_set_byte(b, 9, 83) + buf_set_byte(b, 10, 89) + buf_set_byte(b, 11, 78)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 84) + buf_set_byte(b, 13, 65) + buf_set_byte(b, 14, 88)) & 0 in
  15 + ((_k0 + _k1 + _k2 + _k3) & 0);

effect(mmap)
fn lit_e_dup_name(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 69) + buf_set_byte(b, 1, 95) + buf_set_byte(b, 2, 82) + buf_set_byte(b, 3, 69)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 67) + buf_set_byte(b, 5, 79) + buf_set_byte(b, 6, 82) + buf_set_byte(b, 7, 68)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 95) + buf_set_byte(b, 9, 68) + buf_set_byte(b, 10, 85) + buf_set_byte(b, 11, 80)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 95) + buf_set_byte(b, 13, 78) + buf_set_byte(b, 14, 65) + buf_set_byte(b, 15, 77)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 69)) & 0 in
  17 + ((_k0 + _k1 + _k2 + _k3 + _k4) & 0);

effect(mmap)
fn lit_e_dup_field(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 69) + buf_set_byte(b, 1, 95) + buf_set_byte(b, 2, 82) + buf_set_byte(b, 3, 69)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 67) + buf_set_byte(b, 5, 79) + buf_set_byte(b, 6, 82) + buf_set_byte(b, 7, 68)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 95) + buf_set_byte(b, 9, 68) + buf_set_byte(b, 10, 85) + buf_set_byte(b, 11, 80)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 95) + buf_set_byte(b, 13, 70) + buf_set_byte(b, 14, 73) + buf_set_byte(b, 15, 69)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 76) + buf_set_byte(b, 17, 68)) & 0 in
  18 + ((_k0 + _k1 + _k2 + _k3 + _k4) & 0);

effect(mmap)
fn lit_e_dup_view(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 69) + buf_set_byte(b, 1, 95) + buf_set_byte(b, 2, 82) + buf_set_byte(b, 3, 69)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 67) + buf_set_byte(b, 5, 79) + buf_set_byte(b, 6, 82) + buf_set_byte(b, 7, 68)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 95) + buf_set_byte(b, 9, 68) + buf_set_byte(b, 10, 85) + buf_set_byte(b, 11, 80)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 95) + buf_set_byte(b, 13, 86) + buf_set_byte(b, 14, 73) + buf_set_byte(b, 15, 69)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 87)) & 0 in
  17 + ((_k0 + _k1 + _k2 + _k3 + _k4) & 0);

effect(mmap)
fn lit_e_align(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 69) + buf_set_byte(b, 1, 95) + buf_set_byte(b, 2, 82) + buf_set_byte(b, 3, 69)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 67) + buf_set_byte(b, 5, 79) + buf_set_byte(b, 6, 82) + buf_set_byte(b, 7, 68)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 95) + buf_set_byte(b, 9, 65) + buf_set_byte(b, 10, 76) + buf_set_byte(b, 11, 73)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 71) + buf_set_byte(b, 13, 78)) & 0 in
  14 + ((_k0 + _k1 + _k2 + _k3) & 0);

effect(mmap)
fn lit_e_bfrange(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 69) + buf_set_byte(b, 1, 95) + buf_set_byte(b, 2, 82) + buf_set_byte(b, 3, 69)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 67) + buf_set_byte(b, 5, 79) + buf_set_byte(b, 6, 82) + buf_set_byte(b, 7, 68)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 95) + buf_set_byte(b, 9, 66) + buf_set_byte(b, 10, 73) + buf_set_byte(b, 11, 84)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 70) + buf_set_byte(b, 13, 73) + buf_set_byte(b, 14, 69) + buf_set_byte(b, 15, 76)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 68) + buf_set_byte(b, 17, 95) + buf_set_byte(b, 18, 82) + buf_set_byte(b, 19, 65)) & 0 in
  let _k5 = (buf_set_byte(b, 20, 78) + buf_set_byte(b, 21, 71) + buf_set_byte(b, 22, 69)) & 0 in
  23 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5) & 0);

effect(mmap)
fn lit_e_bfov(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 69) + buf_set_byte(b, 1, 95) + buf_set_byte(b, 2, 82) + buf_set_byte(b, 3, 69)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 67) + buf_set_byte(b, 5, 79) + buf_set_byte(b, 6, 82) + buf_set_byte(b, 7, 68)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 95) + buf_set_byte(b, 9, 66) + buf_set_byte(b, 10, 73) + buf_set_byte(b, 11, 84)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 70) + buf_set_byte(b, 13, 73) + buf_set_byte(b, 14, 69) + buf_set_byte(b, 15, 76)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 68) + buf_set_byte(b, 17, 95) + buf_set_byte(b, 18, 79) + buf_set_byte(b, 19, 86)) & 0 in
  let _k5 = (buf_set_byte(b, 20, 69) + buf_set_byte(b, 21, 82) + buf_set_byte(b, 22, 76) + buf_set_byte(b, 23, 65)) & 0 in
  let _k6 = (buf_set_byte(b, 24, 80)) & 0 in
  25 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5 + _k6) & 0);

effect(mmap)
fn lit_e_unktype(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 69) + buf_set_byte(b, 1, 95) + buf_set_byte(b, 2, 82) + buf_set_byte(b, 3, 69)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 67) + buf_set_byte(b, 5, 79) + buf_set_byte(b, 6, 82) + buf_set_byte(b, 7, 68)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 95) + buf_set_byte(b, 9, 85) + buf_set_byte(b, 10, 78) + buf_set_byte(b, 11, 75)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 78) + buf_set_byte(b, 13, 79) + buf_set_byte(b, 14, 87) + buf_set_byte(b, 15, 78)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 95) + buf_set_byte(b, 17, 84) + buf_set_byte(b, 18, 89) + buf_set_byte(b, 19, 80)) & 0 in
  let _k5 = (buf_set_byte(b, 20, 69)) & 0 in
  21 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5) & 0);

effect(mmap)
fn lit_e_idxkind(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 69) + buf_set_byte(b, 1, 95) + buf_set_byte(b, 2, 82) + buf_set_byte(b, 3, 69)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 67) + buf_set_byte(b, 5, 79) + buf_set_byte(b, 6, 82) + buf_set_byte(b, 7, 68)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 95) + buf_set_byte(b, 9, 73) + buf_set_byte(b, 10, 78) + buf_set_byte(b, 11, 68)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 69) + buf_set_byte(b, 13, 88) + buf_set_byte(b, 14, 95) + buf_set_byte(b, 15, 75)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 73) + buf_set_byte(b, 17, 78) + buf_set_byte(b, 18, 68)) & 0 in
  19 + ((_k0 + _k1 + _k2 + _k3 + _k4) & 0);

effect(mmap)
fn lit_e_unkfld(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 69) + buf_set_byte(b, 1, 95) + buf_set_byte(b, 2, 82) + buf_set_byte(b, 3, 69)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 67) + buf_set_byte(b, 5, 79) + buf_set_byte(b, 6, 82) + buf_set_byte(b, 7, 68)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 95) + buf_set_byte(b, 9, 85) + buf_set_byte(b, 10, 78) + buf_set_byte(b, 11, 75)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 78) + buf_set_byte(b, 13, 79) + buf_set_byte(b, 14, 87) + buf_set_byte(b, 15, 78)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 95) + buf_set_byte(b, 17, 70) + buf_set_byte(b, 18, 73) + buf_set_byte(b, 19, 69)) & 0 in
  let _k5 = (buf_set_byte(b, 20, 76) + buf_set_byte(b, 21, 68)) & 0 in
  22 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5) & 0);

effect(mmap)
fn lit_e_miss(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 69) + buf_set_byte(b, 1, 95) + buf_set_byte(b, 2, 77) + buf_set_byte(b, 3, 73)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 83) + buf_set_byte(b, 5, 83) + buf_set_byte(b, 6, 73) + buf_set_byte(b, 7, 78)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 71) + buf_set_byte(b, 9, 95) + buf_set_byte(b, 10, 70) + buf_set_byte(b, 11, 73)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 76) + buf_set_byte(b, 13, 69)) & 0 in
  14 + ((_k0 + _k1 + _k2 + _k3) & 0);

effect(mmap)
fn lit_e_ioread(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 69) + buf_set_byte(b, 1, 95) + buf_set_byte(b, 2, 73) + buf_set_byte(b, 3, 79)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 95) + buf_set_byte(b, 5, 82) + buf_set_byte(b, 6, 69) + buf_set_byte(b, 7, 65)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 68)) & 0 in
  9 + ((_k0 + _k1 + _k2) & 0);

effect(mmap)
fn lit_h_miss(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 99) + buf_set_byte(b, 1, 104) + buf_set_byte(b, 2, 101) + buf_set_byte(b, 3, 99)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 107) + buf_set_byte(b, 5, 95) + buf_set_byte(b, 6, 115) + buf_set_byte(b, 7, 111)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 117) + buf_set_byte(b, 9, 114) + buf_set_byte(b, 10, 99) + buf_set_byte(b, 11, 101)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 95) + buf_set_byte(b, 13, 102) + buf_set_byte(b, 14, 105) + buf_set_byte(b, 15, 108)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 101) + buf_set_byte(b, 17, 95) + buf_set_byte(b, 18, 112) + buf_set_byte(b, 19, 97)) & 0 in
  let _k5 = (buf_set_byte(b, 20, 116) + buf_set_byte(b, 21, 104)) & 0 in
  22 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5) & 0);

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
fn lit_h_exp_rname(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 101) + buf_set_byte(b, 1, 120) + buf_set_byte(b, 2, 112) + buf_set_byte(b, 3, 101)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 99) + buf_set_byte(b, 5, 116) + buf_set_byte(b, 6, 101) + buf_set_byte(b, 7, 100)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 95) + buf_set_byte(b, 9, 114) + buf_set_byte(b, 10, 101) + buf_set_byte(b, 11, 99)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 111) + buf_set_byte(b, 13, 114) + buf_set_byte(b, 14, 100) + buf_set_byte(b, 15, 95)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 110) + buf_set_byte(b, 17, 97) + buf_set_byte(b, 18, 109) + buf_set_byte(b, 19, 101)) & 0 in
  20 + ((_k0 + _k1 + _k2 + _k3 + _k4) & 0);

effect(mmap)
fn lit_h_dup_rname(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 100) + buf_set_byte(b, 1, 117) + buf_set_byte(b, 2, 112) + buf_set_byte(b, 3, 108)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 105) + buf_set_byte(b, 5, 99) + buf_set_byte(b, 6, 97) + buf_set_byte(b, 7, 116)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 101) + buf_set_byte(b, 9, 95) + buf_set_byte(b, 10, 114) + buf_set_byte(b, 11, 101)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 99) + buf_set_byte(b, 13, 111) + buf_set_byte(b, 14, 114) + buf_set_byte(b, 15, 100)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 95) + buf_set_byte(b, 17, 110) + buf_set_byte(b, 18, 97) + buf_set_byte(b, 19, 109)) & 0 in
  let _k5 = (buf_set_byte(b, 20, 101)) & 0 in
  21 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5) & 0);

effect(mmap)
fn lit_h_exp_lbrace(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 101) + buf_set_byte(b, 1, 120) + buf_set_byte(b, 2, 112) + buf_set_byte(b, 3, 101)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 99) + buf_set_byte(b, 5, 116) + buf_set_byte(b, 6, 101) + buf_set_byte(b, 7, 100)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 95) + buf_set_byte(b, 9, 108) + buf_set_byte(b, 10, 98) + buf_set_byte(b, 11, 114)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 97) + buf_set_byte(b, 13, 99) + buf_set_byte(b, 14, 101) + buf_set_byte(b, 15, 95)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 105) + buf_set_byte(b, 17, 110) + buf_set_byte(b, 18, 95) + buf_set_byte(b, 19, 114)) & 0 in
  let _k5 = (buf_set_byte(b, 20, 101) + buf_set_byte(b, 21, 99) + buf_set_byte(b, 22, 111) + buf_set_byte(b, 23, 114)) & 0 in
  let _k6 = (buf_set_byte(b, 24, 100)) & 0 in
  25 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5 + _k6) & 0);

effect(mmap)
fn lit_h_uncl_rec(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 117) + buf_set_byte(b, 1, 110) + buf_set_byte(b, 2, 99) + buf_set_byte(b, 3, 108)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 111) + buf_set_byte(b, 5, 115) + buf_set_byte(b, 6, 101) + buf_set_byte(b, 7, 100)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 95) + buf_set_byte(b, 9, 114) + buf_set_byte(b, 10, 101) + buf_set_byte(b, 11, 99)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 111) + buf_set_byte(b, 13, 114) + buf_set_byte(b, 14, 100) + buf_set_byte(b, 15, 95)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 98) + buf_set_byte(b, 17, 114) + buf_set_byte(b, 18, 97) + buf_set_byte(b, 19, 99)) & 0 in
  let _k5 = (buf_set_byte(b, 20, 101)) & 0 in
  21 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5) & 0);

effect(mmap)
fn lit_h_empty_rec(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 101) + buf_set_byte(b, 1, 109) + buf_set_byte(b, 2, 112) + buf_set_byte(b, 3, 116)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 121) + buf_set_byte(b, 5, 95) + buf_set_byte(b, 6, 114) + buf_set_byte(b, 7, 101)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 99) + buf_set_byte(b, 9, 111) + buf_set_byte(b, 10, 114) + buf_set_byte(b, 11, 100)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 95) + buf_set_byte(b, 13, 98) + buf_set_byte(b, 14, 111) + buf_set_byte(b, 15, 100)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 121)) & 0 in
  17 + ((_k0 + _k1 + _k2 + _k3 + _k4) & 0);

effect(mmap)
fn lit_h_stride_pos(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 115) + buf_set_byte(b, 1, 116) + buf_set_byte(b, 2, 114) + buf_set_byte(b, 3, 105)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 100) + buf_set_byte(b, 5, 101) + buf_set_byte(b, 6, 95) + buf_set_byte(b, 7, 109)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 117) + buf_set_byte(b, 9, 115) + buf_set_byte(b, 10, 116) + buf_set_byte(b, 11, 95)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 98) + buf_set_byte(b, 13, 101) + buf_set_byte(b, 14, 95) + buf_set_byte(b, 15, 112)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 111) + buf_set_byte(b, 17, 115) + buf_set_byte(b, 18, 105) + buf_set_byte(b, 19, 116)) & 0 in
  let _k5 = (buf_set_byte(b, 20, 105) + buf_set_byte(b, 21, 118) + buf_set_byte(b, 22, 101) + buf_set_byte(b, 23, 95)) & 0 in
  let _k6 = (buf_set_byte(b, 24, 105) + buf_set_byte(b, 25, 110) + buf_set_byte(b, 26, 116)) & 0 in
  27 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5 + _k6) & 0);

effect(mmap)
fn lit_h_stride_sm(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 115) + buf_set_byte(b, 1, 116) + buf_set_byte(b, 2, 114) + buf_set_byte(b, 3, 105)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 100) + buf_set_byte(b, 5, 101) + buf_set_byte(b, 6, 95) + buf_set_byte(b, 7, 115)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 109) + buf_set_byte(b, 9, 97) + buf_set_byte(b, 10, 108) + buf_set_byte(b, 11, 108)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 101) + buf_set_byte(b, 13, 114) + buf_set_byte(b, 14, 95) + buf_set_byte(b, 15, 116)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 104) + buf_set_byte(b, 17, 97) + buf_set_byte(b, 18, 110) + buf_set_byte(b, 19, 95)) & 0 in
  let _k5 = (buf_set_byte(b, 20, 114) + buf_set_byte(b, 21, 101) + buf_set_byte(b, 22, 99) + buf_set_byte(b, 23, 111)) & 0 in
  let _k6 = (buf_set_byte(b, 24, 114) + buf_set_byte(b, 25, 100) + buf_set_byte(b, 26, 95) + buf_set_byte(b, 27, 108)) & 0 in
  let _k7 = (buf_set_byte(b, 28, 97) + buf_set_byte(b, 29, 121) + buf_set_byte(b, 30, 111) + buf_set_byte(b, 31, 117)) & 0 in
  let _k8 = (buf_set_byte(b, 32, 116)) & 0 in
  33 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5 + _k6 + _k7 + _k8) & 0);

effect(mmap)
fn lit_h_exp_strlb(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 101) + buf_set_byte(b, 1, 120) + buf_set_byte(b, 2, 112) + buf_set_byte(b, 3, 101)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 99) + buf_set_byte(b, 5, 116) + buf_set_byte(b, 6, 101) + buf_set_byte(b, 7, 100)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 95) + buf_set_byte(b, 9, 115) + buf_set_byte(b, 10, 116) + buf_set_byte(b, 11, 114)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 105) + buf_set_byte(b, 13, 100) + buf_set_byte(b, 14, 101) + buf_set_byte(b, 15, 95)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 111) + buf_set_byte(b, 17, 114) + buf_set_byte(b, 18, 95) + buf_set_byte(b, 19, 108)) & 0 in
  let _k5 = (buf_set_byte(b, 20, 98) + buf_set_byte(b, 21, 114) + buf_set_byte(b, 22, 97) + buf_set_byte(b, 23, 99)) & 0 in
  let _k6 = (buf_set_byte(b, 24, 101)) & 0 in
  25 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5 + _k6) & 0);

effect(mmap)
fn lit_h_exp_fname(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 101) + buf_set_byte(b, 1, 120) + buf_set_byte(b, 2, 112) + buf_set_byte(b, 3, 101)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 99) + buf_set_byte(b, 5, 116) + buf_set_byte(b, 6, 101) + buf_set_byte(b, 7, 100)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 95) + buf_set_byte(b, 9, 102) + buf_set_byte(b, 10, 105) + buf_set_byte(b, 11, 101)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 108) + buf_set_byte(b, 13, 100) + buf_set_byte(b, 14, 95) + buf_set_byte(b, 15, 110)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 97) + buf_set_byte(b, 17, 109) + buf_set_byte(b, 18, 101)) & 0 in
  19 + ((_k0 + _k1 + _k2 + _k3 + _k4) & 0);

effect(mmap)
fn lit_h_dup_fname(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 100) + buf_set_byte(b, 1, 117) + buf_set_byte(b, 2, 112) + buf_set_byte(b, 3, 108)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 105) + buf_set_byte(b, 5, 99) + buf_set_byte(b, 6, 97) + buf_set_byte(b, 7, 116)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 101) + buf_set_byte(b, 9, 95) + buf_set_byte(b, 10, 102) + buf_set_byte(b, 11, 105)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 101) + buf_set_byte(b, 13, 108) + buf_set_byte(b, 14, 100) + buf_set_byte(b, 15, 95)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 110) + buf_set_byte(b, 17, 97) + buf_set_byte(b, 18, 109) + buf_set_byte(b, 19, 101)) & 0 in
  20 + ((_k0 + _k1 + _k2 + _k3 + _k4) & 0);

effect(mmap)
fn lit_h_exp_fcol(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 101) + buf_set_byte(b, 1, 120) + buf_set_byte(b, 2, 112) + buf_set_byte(b, 3, 101)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 99) + buf_set_byte(b, 5, 116) + buf_set_byte(b, 6, 101) + buf_set_byte(b, 7, 100)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 95) + buf_set_byte(b, 9, 99) + buf_set_byte(b, 10, 111) + buf_set_byte(b, 11, 108)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 111) + buf_set_byte(b, 13, 110) + buf_set_byte(b, 14, 95) + buf_set_byte(b, 15, 97)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 102) + buf_set_byte(b, 17, 116) + buf_set_byte(b, 18, 101) + buf_set_byte(b, 19, 114)) & 0 in
  let _k5 = (buf_set_byte(b, 20, 95) + buf_set_byte(b, 21, 102) + buf_set_byte(b, 22, 105) + buf_set_byte(b, 23, 101)) & 0 in
  let _k6 = (buf_set_byte(b, 24, 108) + buf_set_byte(b, 25, 100)) & 0 in
  26 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5 + _k6) & 0);

effect(mmap)
fn lit_h_woff_nn(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 119) + buf_set_byte(b, 1, 111) + buf_set_byte(b, 2, 114) + buf_set_byte(b, 3, 100)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 95) + buf_set_byte(b, 5, 111) + buf_set_byte(b, 6, 102) + buf_set_byte(b, 7, 102)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 115) + buf_set_byte(b, 9, 101) + buf_set_byte(b, 10, 116) + buf_set_byte(b, 11, 95)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 109) + buf_set_byte(b, 13, 117) + buf_set_byte(b, 14, 115) + buf_set_byte(b, 15, 116)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 95) + buf_set_byte(b, 17, 98) + buf_set_byte(b, 18, 101) + buf_set_byte(b, 19, 95)) & 0 in
  let _k5 = (buf_set_byte(b, 20, 110) + buf_set_byte(b, 21, 111) + buf_set_byte(b, 22, 110) + buf_set_byte(b, 23, 110)) & 0 in
  let _k6 = (buf_set_byte(b, 24, 101) + buf_set_byte(b, 25, 103) + buf_set_byte(b, 26, 95) + buf_set_byte(b, 27, 105)) & 0 in
  let _k7 = (buf_set_byte(b, 28, 110) + buf_set_byte(b, 29, 116)) & 0 in
  30 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5 + _k6 + _k7) & 0);

effect(mmap)
fn lit_h_dup_woff(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 100) + buf_set_byte(b, 1, 117) + buf_set_byte(b, 2, 112) + buf_set_byte(b, 3, 108)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 105) + buf_set_byte(b, 5, 99) + buf_set_byte(b, 6, 97) + buf_set_byte(b, 7, 116)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 101) + buf_set_byte(b, 9, 95) + buf_set_byte(b, 10, 119) + buf_set_byte(b, 11, 111)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 114) + buf_set_byte(b, 13, 100) + buf_set_byte(b, 14, 95) + buf_set_byte(b, 15, 111)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 102) + buf_set_byte(b, 17, 102) + buf_set_byte(b, 18, 115) + buf_set_byte(b, 19, 101)) & 0 in
  let _k5 = (buf_set_byte(b, 20, 116)) & 0 in
  21 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5) & 0);

effect(mmap)
fn lit_h_uncl_bf(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 117) + buf_set_byte(b, 1, 110) + buf_set_byte(b, 2, 99) + buf_set_byte(b, 3, 108)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 111) + buf_set_byte(b, 5, 115) + buf_set_byte(b, 6, 101) + buf_set_byte(b, 7, 100)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 95) + buf_set_byte(b, 9, 98) + buf_set_byte(b, 10, 105) + buf_set_byte(b, 11, 116)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 102) + buf_set_byte(b, 13, 105) + buf_set_byte(b, 14, 101) + buf_set_byte(b, 15, 108)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 100) + buf_set_byte(b, 17, 95) + buf_set_byte(b, 18, 98) + buf_set_byte(b, 19, 114)) & 0 in
  let _k5 = (buf_set_byte(b, 20, 97) + buf_set_byte(b, 21, 99) + buf_set_byte(b, 22, 101)) & 0 in
  23 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5) & 0);

effect(mmap)
fn lit_h_exp_bfname(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 101) + buf_set_byte(b, 1, 120) + buf_set_byte(b, 2, 112) + buf_set_byte(b, 3, 101)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 99) + buf_set_byte(b, 5, 116) + buf_set_byte(b, 6, 101) + buf_set_byte(b, 7, 100)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 95) + buf_set_byte(b, 9, 98) + buf_set_byte(b, 10, 105) + buf_set_byte(b, 11, 116)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 102) + buf_set_byte(b, 13, 105) + buf_set_byte(b, 14, 101) + buf_set_byte(b, 15, 108)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 100) + buf_set_byte(b, 17, 95) + buf_set_byte(b, 18, 110) + buf_set_byte(b, 19, 97)) & 0 in
  let _k5 = (buf_set_byte(b, 20, 109) + buf_set_byte(b, 21, 101)) & 0 in
  22 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5) & 0);

effect(mmap)
fn lit_h_dup_bfname(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 100) + buf_set_byte(b, 1, 117) + buf_set_byte(b, 2, 112) + buf_set_byte(b, 3, 108)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 105) + buf_set_byte(b, 5, 99) + buf_set_byte(b, 6, 97) + buf_set_byte(b, 7, 116)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 101) + buf_set_byte(b, 9, 95) + buf_set_byte(b, 10, 98) + buf_set_byte(b, 11, 105)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 116) + buf_set_byte(b, 13, 102) + buf_set_byte(b, 14, 105) + buf_set_byte(b, 15, 101)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 108) + buf_set_byte(b, 17, 100) + buf_set_byte(b, 18, 95) + buf_set_byte(b, 19, 110)) & 0 in
  let _k5 = (buf_set_byte(b, 20, 97) + buf_set_byte(b, 21, 109) + buf_set_byte(b, 22, 101)) & 0 in
  23 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5) & 0);

effect(mmap)
fn lit_h_exp_bfcol(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 101) + buf_set_byte(b, 1, 120) + buf_set_byte(b, 2, 112) + buf_set_byte(b, 3, 101)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 99) + buf_set_byte(b, 5, 116) + buf_set_byte(b, 6, 101) + buf_set_byte(b, 7, 100)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 95) + buf_set_byte(b, 9, 99) + buf_set_byte(b, 10, 111) + buf_set_byte(b, 11, 108)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 111) + buf_set_byte(b, 13, 110) + buf_set_byte(b, 14, 95) + buf_set_byte(b, 15, 97)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 102) + buf_set_byte(b, 17, 116) + buf_set_byte(b, 18, 101) + buf_set_byte(b, 19, 114)) & 0 in
  let _k5 = (buf_set_byte(b, 20, 95) + buf_set_byte(b, 21, 98) + buf_set_byte(b, 22, 105) + buf_set_byte(b, 23, 116)) & 0 in
  let _k6 = (buf_set_byte(b, 24, 102) + buf_set_byte(b, 25, 105) + buf_set_byte(b, 26, 101) + buf_set_byte(b, 27, 108)) & 0 in
  let _k7 = (buf_set_byte(b, 28, 100)) & 0 in
  29 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5 + _k6 + _k7) & 0);

effect(mmap)
fn lit_h_boff_rng(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 98) + buf_set_byte(b, 1, 105) + buf_set_byte(b, 2, 116) + buf_set_byte(b, 3, 95)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 111) + buf_set_byte(b, 5, 102) + buf_set_byte(b, 6, 102) + buf_set_byte(b, 7, 115)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 101) + buf_set_byte(b, 9, 116) + buf_set_byte(b, 10, 95) + buf_set_byte(b, 11, 109)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 117) + buf_set_byte(b, 13, 115) + buf_set_byte(b, 14, 116) + buf_set_byte(b, 15, 95)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 98) + buf_set_byte(b, 17, 101) + buf_set_byte(b, 18, 95) + buf_set_byte(b, 19, 48)) & 0 in
  let _k5 = (buf_set_byte(b, 20, 95) + buf_set_byte(b, 21, 116) + buf_set_byte(b, 22, 111) + buf_set_byte(b, 23, 95)) & 0 in
  let _k6 = (buf_set_byte(b, 24, 54) + buf_set_byte(b, 25, 51)) & 0 in
  26 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5 + _k6) & 0);

effect(mmap)
fn lit_h_exp_bwcol(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 101) + buf_set_byte(b, 1, 120) + buf_set_byte(b, 2, 112) + buf_set_byte(b, 3, 101)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 99) + buf_set_byte(b, 5, 116) + buf_set_byte(b, 6, 101) + buf_set_byte(b, 7, 100)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 95) + buf_set_byte(b, 9, 99) + buf_set_byte(b, 10, 111) + buf_set_byte(b, 11, 108)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 111) + buf_set_byte(b, 13, 110) + buf_set_byte(b, 14, 95) + buf_set_byte(b, 15, 98)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 101) + buf_set_byte(b, 17, 102) + buf_set_byte(b, 18, 111) + buf_set_byte(b, 19, 114)) & 0 in
  let _k5 = (buf_set_byte(b, 20, 101) + buf_set_byte(b, 21, 95) + buf_set_byte(b, 22, 98) + buf_set_byte(b, 23, 105)) & 0 in
  let _k6 = (buf_set_byte(b, 24, 116) + buf_set_byte(b, 25, 95) + buf_set_byte(b, 26, 119) + buf_set_byte(b, 27, 105)) & 0 in
  let _k7 = (buf_set_byte(b, 28, 100) + buf_set_byte(b, 29, 116) + buf_set_byte(b, 30, 104)) & 0 in
  31 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5 + _k6 + _k7) & 0);

effect(mmap)
fn lit_h_bw_rng(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 98) + buf_set_byte(b, 1, 105) + buf_set_byte(b, 2, 116) + buf_set_byte(b, 3, 95)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 119) + buf_set_byte(b, 5, 105) + buf_set_byte(b, 6, 100) + buf_set_byte(b, 7, 116)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 104) + buf_set_byte(b, 9, 95) + buf_set_byte(b, 10, 111) + buf_set_byte(b, 11, 117)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 116) + buf_set_byte(b, 13, 95) + buf_set_byte(b, 14, 111) + buf_set_byte(b, 15, 102)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 95) + buf_set_byte(b, 17, 114) + buf_set_byte(b, 18, 97) + buf_set_byte(b, 19, 110)) & 0 in
  let _k5 = (buf_set_byte(b, 20, 103) + buf_set_byte(b, 21, 101)) & 0 in
  22 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5) & 0);

effect(mmap)
fn lit_h_bf_ov(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 111) + buf_set_byte(b, 1, 118) + buf_set_byte(b, 2, 101) + buf_set_byte(b, 3, 114)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 108) + buf_set_byte(b, 5, 97) + buf_set_byte(b, 6, 112) + buf_set_byte(b, 7, 112)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 105) + buf_set_byte(b, 9, 110) + buf_set_byte(b, 10, 103) + buf_set_byte(b, 11, 95)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 98) + buf_set_byte(b, 13, 105) + buf_set_byte(b, 14, 116) + buf_set_byte(b, 15, 102)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 105) + buf_set_byte(b, 17, 101) + buf_set_byte(b, 18, 108) + buf_set_byte(b, 19, 100)) & 0 in
  let _k5 = (buf_set_byte(b, 20, 95) + buf_set_byte(b, 21, 98) + buf_set_byte(b, 22, 105) + buf_set_byte(b, 23, 116)) & 0 in
  let _k6 = (buf_set_byte(b, 24, 115)) & 0 in
  25 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5 + _k6) & 0);

effect(mmap)
fn lit_h_exp_vname(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 101) + buf_set_byte(b, 1, 120) + buf_set_byte(b, 2, 112) + buf_set_byte(b, 3, 101)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 99) + buf_set_byte(b, 5, 116) + buf_set_byte(b, 6, 101) + buf_set_byte(b, 7, 100)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 95) + buf_set_byte(b, 9, 118) + buf_set_byte(b, 10, 105) + buf_set_byte(b, 11, 101)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 119) + buf_set_byte(b, 13, 95) + buf_set_byte(b, 14, 110) + buf_set_byte(b, 15, 97)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 109) + buf_set_byte(b, 17, 101)) & 0 in
  18 + ((_k0 + _k1 + _k2 + _k3 + _k4) & 0);

effect(mmap)
fn lit_h_dup_vname(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 100) + buf_set_byte(b, 1, 117) + buf_set_byte(b, 2, 112) + buf_set_byte(b, 3, 108)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 105) + buf_set_byte(b, 5, 99) + buf_set_byte(b, 6, 97) + buf_set_byte(b, 7, 116)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 101) + buf_set_byte(b, 9, 95) + buf_set_byte(b, 10, 118) + buf_set_byte(b, 11, 105)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 101) + buf_set_byte(b, 13, 119) + buf_set_byte(b, 14, 95) + buf_set_byte(b, 15, 110)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 97) + buf_set_byte(b, 17, 109) + buf_set_byte(b, 18, 101)) & 0 in
  19 + ((_k0 + _k1 + _k2 + _k3 + _k4) & 0);

effect(mmap)
fn lit_h_exp_vcol(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 101) + buf_set_byte(b, 1, 120) + buf_set_byte(b, 2, 112) + buf_set_byte(b, 3, 101)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 99) + buf_set_byte(b, 5, 116) + buf_set_byte(b, 6, 101) + buf_set_byte(b, 7, 100)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 95) + buf_set_byte(b, 9, 99) + buf_set_byte(b, 10, 111) + buf_set_byte(b, 11, 108)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 111) + buf_set_byte(b, 13, 110) + buf_set_byte(b, 14, 95) + buf_set_byte(b, 15, 97)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 102) + buf_set_byte(b, 17, 116) + buf_set_byte(b, 18, 101) + buf_set_byte(b, 19, 114)) & 0 in
  let _k5 = (buf_set_byte(b, 20, 95) + buf_set_byte(b, 21, 118) + buf_set_byte(b, 22, 105) + buf_set_byte(b, 23, 101)) & 0 in
  let _k6 = (buf_set_byte(b, 24, 119) + buf_set_byte(b, 25, 95) + buf_set_byte(b, 26, 110) + buf_set_byte(b, 27, 97)) & 0 in
  let _k7 = (buf_set_byte(b, 28, 109) + buf_set_byte(b, 29, 101)) & 0 in
  30 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5 + _k6 + _k7) & 0);

effect(mmap)
fn lit_h_exp_vtype(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 101) + buf_set_byte(b, 1, 120) + buf_set_byte(b, 2, 112) + buf_set_byte(b, 3, 101)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 99) + buf_set_byte(b, 5, 116) + buf_set_byte(b, 6, 101) + buf_set_byte(b, 7, 100)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 95) + buf_set_byte(b, 9, 114) + buf_set_byte(b, 10, 101) + buf_set_byte(b, 11, 99)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 111) + buf_set_byte(b, 13, 114) + buf_set_byte(b, 14, 100) + buf_set_byte(b, 15, 95)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 116) + buf_set_byte(b, 17, 121) + buf_set_byte(b, 18, 112) + buf_set_byte(b, 19, 101)) & 0 in
  let _k5 = (buf_set_byte(b, 20, 95) + buf_set_byte(b, 21, 105) + buf_set_byte(b, 22, 110) + buf_set_byte(b, 23, 95)) & 0 in
  let _k6 = (buf_set_byte(b, 24, 118) + buf_set_byte(b, 25, 105) + buf_set_byte(b, 26, 101) + buf_set_byte(b, 27, 119)) & 0 in
  28 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5 + _k6) & 0);

effect(mmap)
fn lit_h_undef_type(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 117) + buf_set_byte(b, 1, 110) + buf_set_byte(b, 2, 100) + buf_set_byte(b, 3, 101)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 102) + buf_set_byte(b, 5, 105) + buf_set_byte(b, 6, 110) + buf_set_byte(b, 7, 101)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 100) + buf_set_byte(b, 9, 95) + buf_set_byte(b, 10, 114) + buf_set_byte(b, 11, 101)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 99) + buf_set_byte(b, 13, 111) + buf_set_byte(b, 14, 114) + buf_set_byte(b, 15, 100)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 95) + buf_set_byte(b, 17, 116) + buf_set_byte(b, 18, 121) + buf_set_byte(b, 19, 112)) & 0 in
  let _k5 = (buf_set_byte(b, 20, 101)) & 0 in
  21 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5) & 0);

effect(mmap)
fn lit_h_exp_rbr(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 101) + buf_set_byte(b, 1, 120) + buf_set_byte(b, 2, 112) + buf_set_byte(b, 3, 101)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 99) + buf_set_byte(b, 5, 116) + buf_set_byte(b, 6, 101) + buf_set_byte(b, 7, 100)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 95) + buf_set_byte(b, 9, 114) + buf_set_byte(b, 10, 98) + buf_set_byte(b, 11, 114)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 97) + buf_set_byte(b, 13, 99) + buf_set_byte(b, 14, 107) + buf_set_byte(b, 15, 101)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 116) + buf_set_byte(b, 17, 95) + buf_set_byte(b, 18, 105) + buf_set_byte(b, 19, 110)) & 0 in
  let _k5 = (buf_set_byte(b, 20, 95) + buf_set_byte(b, 21, 97) + buf_set_byte(b, 22, 114) + buf_set_byte(b, 23, 114)) & 0 in
  let _k6 = (buf_set_byte(b, 24, 97) + buf_set_byte(b, 25, 121) + buf_set_byte(b, 26, 95) + buf_set_byte(b, 27, 118)) & 0 in
  let _k7 = (buf_set_byte(b, 28, 105) + buf_set_byte(b, 29, 101) + buf_set_byte(b, 30, 119)) & 0 in
  31 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5 + _k6 + _k7) & 0);

effect(mmap)
fn lit_h_exp_veq(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 101) + buf_set_byte(b, 1, 120) + buf_set_byte(b, 2, 112) + buf_set_byte(b, 3, 101)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 99) + buf_set_byte(b, 5, 116) + buf_set_byte(b, 6, 101) + buf_set_byte(b, 7, 100)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 95) + buf_set_byte(b, 9, 101) + buf_set_byte(b, 10, 113) + buf_set_byte(b, 11, 95)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 105) + buf_set_byte(b, 13, 110) + buf_set_byte(b, 14, 95) + buf_set_byte(b, 15, 118)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 105) + buf_set_byte(b, 17, 101) + buf_set_byte(b, 18, 119)) & 0 in
  19 + ((_k0 + _k1 + _k2 + _k3 + _k4) & 0);

effect(mmap)
fn lit_h_exp_vreg(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 101) + buf_set_byte(b, 1, 120) + buf_set_byte(b, 2, 112) + buf_set_byte(b, 3, 101)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 99) + buf_set_byte(b, 5, 116) + buf_set_byte(b, 6, 101) + buf_set_byte(b, 7, 100)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 95) + buf_set_byte(b, 9, 114) + buf_set_byte(b, 10, 101) + buf_set_byte(b, 11, 103)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 105) + buf_set_byte(b, 13, 111) + buf_set_byte(b, 14, 110) + buf_set_byte(b, 15, 95)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 105) + buf_set_byte(b, 17, 100) + buf_set_byte(b, 18, 101) + buf_set_byte(b, 19, 110)) & 0 in
  let _k5 = (buf_set_byte(b, 20, 116) + buf_set_byte(b, 21, 95) + buf_set_byte(b, 22, 105) + buf_set_byte(b, 23, 110)) & 0 in
  let _k6 = (buf_set_byte(b, 24, 95) + buf_set_byte(b, 25, 118) + buf_set_byte(b, 26, 105) + buf_set_byte(b, 27, 101)) & 0 in
  let _k7 = (buf_set_byte(b, 28, 119)) & 0 in
  29 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5 + _k6 + _k7) & 0);

effect(mmap)
fn lit_h_vbase_nn(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 118) + buf_set_byte(b, 1, 105) + buf_set_byte(b, 2, 101) + buf_set_byte(b, 3, 119)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 95) + buf_set_byte(b, 5, 98) + buf_set_byte(b, 6, 97) + buf_set_byte(b, 7, 115)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 101) + buf_set_byte(b, 9, 95) + buf_set_byte(b, 10, 111) + buf_set_byte(b, 11, 102)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 102) + buf_set_byte(b, 13, 115) + buf_set_byte(b, 14, 101) + buf_set_byte(b, 15, 116)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 95) + buf_set_byte(b, 17, 109) + buf_set_byte(b, 18, 117) + buf_set_byte(b, 19, 115)) & 0 in
  let _k5 = (buf_set_byte(b, 20, 116) + buf_set_byte(b, 21, 95) + buf_set_byte(b, 22, 98) + buf_set_byte(b, 23, 101)) & 0 in
  let _k6 = (buf_set_byte(b, 24, 95) + buf_set_byte(b, 25, 110) + buf_set_byte(b, 26, 111) + buf_set_byte(b, 27, 110)) & 0 in
  let _k7 = (buf_set_byte(b, 28, 110) + buf_set_byte(b, 29, 101) + buf_set_byte(b, 30, 103) + buf_set_byte(b, 31, 95)) & 0 in
  let _k8 = (buf_set_byte(b, 32, 105) + buf_set_byte(b, 33, 110) + buf_set_byte(b, 34, 116)) & 0 in
  35 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5 + _k6 + _k7 + _k8) & 0);

effect(mmap)
fn lit_h_exp_vsemi(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 101) + buf_set_byte(b, 1, 120) + buf_set_byte(b, 2, 112) + buf_set_byte(b, 3, 101)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 99) + buf_set_byte(b, 5, 116) + buf_set_byte(b, 6, 101) + buf_set_byte(b, 7, 100)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 95) + buf_set_byte(b, 9, 115) + buf_set_byte(b, 10, 101) + buf_set_byte(b, 11, 109)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 105) + buf_set_byte(b, 13, 99) + buf_set_byte(b, 14, 111) + buf_set_byte(b, 15, 108)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 111) + buf_set_byte(b, 17, 110) + buf_set_byte(b, 18, 95) + buf_set_byte(b, 19, 97)) & 0 in
  let _k5 = (buf_set_byte(b, 20, 102) + buf_set_byte(b, 21, 116) + buf_set_byte(b, 22, 101) + buf_set_byte(b, 23, 114)) & 0 in
  let _k6 = (buf_set_byte(b, 24, 95) + buf_set_byte(b, 25, 118) + buf_set_byte(b, 26, 105) + buf_set_byte(b, 27, 101)) & 0 in
  let _k7 = (buf_set_byte(b, 28, 119)) & 0 in
  29 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5 + _k6 + _k7) & 0);

effect(mmap)
fn lit_h_no_idx(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 110) + buf_set_byte(b, 1, 111) + buf_set_byte(b, 2, 110) + buf_set_byte(b, 3, 95)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 97) + buf_set_byte(b, 5, 114) + buf_set_byte(b, 6, 114) + buf_set_byte(b, 7, 97)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 121) + buf_set_byte(b, 9, 95) + buf_set_byte(b, 10, 118) + buf_set_byte(b, 11, 105)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 101) + buf_set_byte(b, 13, 119) + buf_set_byte(b, 14, 95) + buf_set_byte(b, 15, 99)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 97) + buf_set_byte(b, 17, 110) + buf_set_byte(b, 18, 110) + buf_set_byte(b, 19, 111)) & 0 in
  let _k5 = (buf_set_byte(b, 20, 116) + buf_set_byte(b, 21, 95) + buf_set_byte(b, 22, 98) + buf_set_byte(b, 23, 101)) & 0 in
  let _k6 = (buf_set_byte(b, 24, 95) + buf_set_byte(b, 25, 105) + buf_set_byte(b, 26, 110) + buf_set_byte(b, 27, 100)) & 0 in
  let _k7 = (buf_set_byte(b, 28, 101) + buf_set_byte(b, 29, 120) + buf_set_byte(b, 30, 101) + buf_set_byte(b, 31, 100)) & 0 in
  32 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5 + _k6 + _k7) & 0);

effect(mmap)
fn lit_h_need_idx(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 97) + buf_set_byte(b, 1, 114) + buf_set_byte(b, 2, 114) + buf_set_byte(b, 3, 97)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 121) + buf_set_byte(b, 5, 95) + buf_set_byte(b, 6, 118) + buf_set_byte(b, 7, 105)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 101) + buf_set_byte(b, 9, 119) + buf_set_byte(b, 10, 95) + buf_set_byte(b, 11, 114)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 101) + buf_set_byte(b, 13, 113) + buf_set_byte(b, 14, 117) + buf_set_byte(b, 15, 105)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 114) + buf_set_byte(b, 17, 101) + buf_set_byte(b, 18, 115) + buf_set_byte(b, 19, 95)) & 0 in
  let _k5 = (buf_set_byte(b, 20, 105) + buf_set_byte(b, 21, 110) + buf_set_byte(b, 22, 100) + buf_set_byte(b, 23, 101)) & 0 in
  let _k6 = (buf_set_byte(b, 24, 120)) & 0 in
  25 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5 + _k6) & 0);

effect(mmap)
fn lit_h_exp_dot(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 101) + buf_set_byte(b, 1, 120) + buf_set_byte(b, 2, 112) + buf_set_byte(b, 3, 101)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 99) + buf_set_byte(b, 5, 116) + buf_set_byte(b, 6, 101) + buf_set_byte(b, 7, 100)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 95) + buf_set_byte(b, 9, 100) + buf_set_byte(b, 10, 111) + buf_set_byte(b, 11, 116)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 95) + buf_set_byte(b, 13, 102) + buf_set_byte(b, 14, 105) + buf_set_byte(b, 15, 101)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 108) + buf_set_byte(b, 17, 100) + buf_set_byte(b, 18, 95) + buf_set_byte(b, 19, 97)) & 0 in
  let _k5 = (buf_set_byte(b, 20, 102) + buf_set_byte(b, 21, 116) + buf_set_byte(b, 22, 101) + buf_set_byte(b, 23, 114)) & 0 in
  let _k6 = (buf_set_byte(b, 24, 95) + buf_set_byte(b, 25, 105) + buf_set_byte(b, 26, 110) + buf_set_byte(b, 27, 100)) & 0 in
  let _k7 = (buf_set_byte(b, 28, 101) + buf_set_byte(b, 29, 120)) & 0 in
  30 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5 + _k6 + _k7) & 0);

effect(mmap)
fn lit_h_exp_fdot(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 101) + buf_set_byte(b, 1, 120) + buf_set_byte(b, 2, 112) + buf_set_byte(b, 3, 101)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 99) + buf_set_byte(b, 5, 116) + buf_set_byte(b, 6, 101) + buf_set_byte(b, 7, 100)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 95) + buf_set_byte(b, 9, 102) + buf_set_byte(b, 10, 105) + buf_set_byte(b, 11, 101)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 108) + buf_set_byte(b, 13, 100) + buf_set_byte(b, 14, 95) + buf_set_byte(b, 15, 110)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 97) + buf_set_byte(b, 17, 109) + buf_set_byte(b, 18, 101) + buf_set_byte(b, 19, 95)) & 0 in
  let _k5 = (buf_set_byte(b, 20, 97) + buf_set_byte(b, 21, 102) + buf_set_byte(b, 22, 116) + buf_set_byte(b, 23, 101)) & 0 in
  let _k6 = (buf_set_byte(b, 24, 114) + buf_set_byte(b, 25, 95) + buf_set_byte(b, 26, 100) + buf_set_byte(b, 27, 111)) & 0 in
  let _k7 = (buf_set_byte(b, 28, 116)) & 0 in
  29 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5 + _k6 + _k7) & 0);

effect(mmap)
fn lit_h_unk_fld(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 117) + buf_set_byte(b, 1, 110) + buf_set_byte(b, 2, 107) + buf_set_byte(b, 3, 110)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 111) + buf_set_byte(b, 5, 119) + buf_set_byte(b, 6, 110) + buf_set_byte(b, 7, 95)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 102) + buf_set_byte(b, 9, 105) + buf_set_byte(b, 10, 101) + buf_set_byte(b, 11, 108)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 100) + buf_set_byte(b, 13, 95) + buf_set_byte(b, 14, 111) + buf_set_byte(b, 15, 110)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 95) + buf_set_byte(b, 17, 114) + buf_set_byte(b, 18, 101) + buf_set_byte(b, 19, 99)) & 0 in
  let _k5 = (buf_set_byte(b, 20, 111) + buf_set_byte(b, 21, 114) + buf_set_byte(b, 22, 100) + buf_set_byte(b, 23, 95)) & 0 in
  let _k6 = (buf_set_byte(b, 24, 118) + buf_set_byte(b, 25, 105) + buf_set_byte(b, 26, 101) + buf_set_byte(b, 27, 119)) & 0 in
  28 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5 + _k6) & 0);

effect(mmap)
fn lit_h_max_recs(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 109) + buf_set_byte(b, 1, 97) + buf_set_byte(b, 2, 120) + buf_set_byte(b, 3, 95)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 54) + buf_set_byte(b, 5, 52) + buf_set_byte(b, 6, 95) + buf_set_byte(b, 7, 114)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 101) + buf_set_byte(b, 9, 99) + buf_set_byte(b, 10, 111) + buf_set_byte(b, 11, 114)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 100) + buf_set_byte(b, 13, 115) + buf_set_byte(b, 14, 95) + buf_set_byte(b, 15, 101)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 120) + buf_set_byte(b, 17, 99) + buf_set_byte(b, 18, 101) + buf_set_byte(b, 19, 101)) & 0 in
  let _k5 = (buf_set_byte(b, 20, 100) + buf_set_byte(b, 21, 101) + buf_set_byte(b, 22, 100)) & 0 in
  23 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5) & 0);

effect(mmap)
fn lit_h_max_flds(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 109) + buf_set_byte(b, 1, 97) + buf_set_byte(b, 2, 120) + buf_set_byte(b, 3, 95)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 54) + buf_set_byte(b, 5, 52) + buf_set_byte(b, 6, 95) + buf_set_byte(b, 7, 102)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 105) + buf_set_byte(b, 9, 101) + buf_set_byte(b, 10, 108) + buf_set_byte(b, 11, 100)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 115) + buf_set_byte(b, 13, 95) + buf_set_byte(b, 14, 101) + buf_set_byte(b, 15, 120)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 99) + buf_set_byte(b, 17, 101) + buf_set_byte(b, 18, 101) + buf_set_byte(b, 19, 100)) & 0 in
  let _k5 = (buf_set_byte(b, 20, 101) + buf_set_byte(b, 21, 100)) & 0 in
  22 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5) & 0);

effect(mmap)
fn lit_h_max_views(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 109) + buf_set_byte(b, 1, 97) + buf_set_byte(b, 2, 120) + buf_set_byte(b, 3, 95)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 54) + buf_set_byte(b, 5, 52) + buf_set_byte(b, 6, 95) + buf_set_byte(b, 7, 118)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 105) + buf_set_byte(b, 9, 101) + buf_set_byte(b, 10, 119) + buf_set_byte(b, 11, 115)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 95) + buf_set_byte(b, 13, 101) + buf_set_byte(b, 14, 120) + buf_set_byte(b, 15, 99)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 101) + buf_set_byte(b, 17, 101) + buf_set_byte(b, 18, 100) + buf_set_byte(b, 19, 101)) & 0 in
  let _k5 = (buf_set_byte(b, 20, 100)) & 0 in
  21 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5) & 0);

effect(mmap)
fn lit_kw_ig(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 105) + buf_set_byte(b, 1, 110) + buf_set_byte(b, 2, 116) + buf_set_byte(b, 3, 115)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 95) + buf_set_byte(b, 5, 103) + buf_set_byte(b, 6, 101) + buf_set_byte(b, 7, 116)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 40)) & 0 in
  9 + ((_k0 + _k1 + _k2) & 0);

effect(mmap)
fn lit_kw_is(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 105) + buf_set_byte(b, 1, 110) + buf_set_byte(b, 2, 116) + buf_set_byte(b, 3, 115)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 95) + buf_set_byte(b, 5, 115) + buf_set_byte(b, 6, 101) + buf_set_byte(b, 7, 116)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 40)) & 0 in
  9 + ((_k0 + _k1 + _k2) & 0);

effect(mmap)
fn lit_kw_letbf(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 40) + buf_set_byte(b, 1, 108) + buf_set_byte(b, 2, 101) + buf_set_byte(b, 3, 116)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 32) + buf_set_byte(b, 5, 95) + buf_set_byte(b, 6, 103) + buf_set_byte(b, 7, 115)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 98) + buf_set_byte(b, 9, 102)) & 0 in
  10 + ((_k0 + _k1 + _k2) & 0);

effect(mmap)
fn lit_kw_in_is(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 32) + buf_set_byte(b, 1, 105) + buf_set_byte(b, 2, 110) + buf_set_byte(b, 3, 32)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 105) + buf_set_byte(b, 5, 110) + buf_set_byte(b, 6, 116) + buf_set_byte(b, 7, 115)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 95) + buf_set_byte(b, 9, 115) + buf_set_byte(b, 10, 101) + buf_set_byte(b, 11, 116)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 40)) & 0 in
  13 + ((_k0 + _k1 + _k2 + _k3) & 0);

effect(mmap)
fn lit_kw_xor(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 44) + buf_set_byte(b, 1, 32) + buf_set_byte(b, 2, 40) + buf_set_byte(b, 3, 95)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 103) + buf_set_byte(b, 5, 115) + buf_set_byte(b, 6, 98) + buf_set_byte(b, 7, 102)) & 0 in
  8 + ((_k0 + _k1) & 0);

effect(mmap)
fn lit_kw_xor2(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 32) + buf_set_byte(b, 1, 94) + buf_set_byte(b, 2, 32) + buf_set_byte(b, 3, 40)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 95) + buf_set_byte(b, 5, 103) + buf_set_byte(b, 6, 115) + buf_set_byte(b, 7, 98)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 102)) & 0 in
  9 + ((_k0 + _k1 + _k2) & 0);

effect(mmap)
fn lit_kw_rmw_m(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 41) + buf_set_byte(b, 1, 41) + buf_set_byte(b, 2, 32) + buf_set_byte(b, 3, 124)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 32) + buf_set_byte(b, 5, 40) + buf_set_byte(b, 6, 40) + buf_set_byte(b, 7, 40)) & 0 in
  8 + ((_k0 + _k1) & 0);

// ---- arena layout (m = 16 MiB) ----
effect(mmap)
fn o_tmp(m:int) -> int = m;
effect(mmap)
fn o_err(m:int) -> int = m + 8192;
effect(mmap)
fn o_stat(m:int) -> int = m + 24576;
effect(mmap)
fn o_hdr(m:int) -> int = m + 28672;
// hdr offsets:
//  0: rec_cnt
//  8: view_cnt
// 16: tmp_seq
// 24: err_flag
// 32: pos
// 40: line
// 48: col
// 56: opos
// 64: flen
effect(mmap)
fn o_idx(m:int) -> int = m + 32768;       // 2048 B index expr scratch
effect(mmap)
fn o_rhs(m:int) -> int = m + 34816;       // 4096 B rhs expr scratch
effect(mmap)
fn o_recs(m:int) -> int = m + 65536;      // 64 * 4096 = 262144 B
// rec layout (4096 B):
//  0..47: name
//  48: stride
//  56: stride_explicit
//  64: max_word
//  72: has_word
//  80: field_cnt
//  88..151: word_seen[8] (64 B for word offsets 0..511)
//  256..: fields[64], each 56 B: (name@0[48], word_off@48, is_bf@52[u8], bf_off@53[u8], bf_width@54[u8])
effect(mmap)
fn o_views(m:int) -> int = m + 327680;    // 64 * 128 = 8192 B
// view layout (128 B):
//  0..47: name
//  48..95: region
//  96: rec_idx
// 104: is_array
// 112: base_off
effect(mmap)
fn o_fbuf(m:int) -> int = m + 2097152;    // 4 MiB input buffer
effect(mmap)
fn o_obuf(m:int) -> int = m + 6291456;    // 4 MiB output buffer
fn fbuf_cap() -> int = 4194304;

// ---- primitive LE/u64 helpers ----
effect(mmap)
fn rd_u32_le(b:int, o:int) -> int =
  buf_byte(b, o) | (buf_byte(b, o + 1) << 8) | (buf_byte(b, o + 2) << 16) | (buf_byte(b, o + 3) << 24);
effect(mmap)
fn rd_u64_le(b:int, o:int) -> int =
  rd_u32_le(b, o) | (rd_u32_le(b, o + 4) << 32);
effect(mmap)
fn wr_u64_le(b:int, o:int, v:int) -> int =
  let _0 = buf_set_byte(b, o, v & 255) in
  let _1 = buf_set_byte(b, o + 1, (v >> 8) & 255) in
  let _2 = buf_set_byte(b, o + 2, (v >> 16) & 255) in
  let _3 = buf_set_byte(b, o + 3, (v >> 24) & 255) in
  let _4 = buf_set_byte(b, o + 4, (v >> 32) & 255) in
  let _5 = buf_set_byte(b, o + 5, (v >> 40) & 255) in
  let _6 = buf_set_byte(b, o + 6, (v >> 48) & 255) in
  let _7 = buf_set_byte(b, o + 7, (v >> 56) & 255) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7) & 0;

// ---- buf/cstr helpers ----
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
fn mem_zero_step(acc:int, i:int, d:int) -> int =
  acc + (buf_set_byte(d, i, 0) & 0);
effect(mmap)
fn mem_zero(d:int, n:int) -> int =
  n <= 0 ? 0 : iterate(mem_zero_step, n, 0, d);

effect(mmap)
fn mem_copy_step(acc:int, i:int, d:int, s:int) -> int =
  acc + (buf_set_byte(d, i, buf_byte(s, i)) & 0);
effect(mmap)
fn mem_copy(d:int, s:int, n:int) -> int =
  n <= 0 ? 0 : iterate(mem_copy_step, n, 0, d, s);

effect(mmap)
fn copy_name(dst:int, src:int, n:int) -> int =
  let k = n < 47 ? n : 47 in
  let _c = mem_copy(dst, src, k) in
  let _z = buf_set_byte(dst, k, 0) in
  (_c + _z) & 0;

effect(mmap)
fn span_eq_cstr_step(ok:int, i:int, s:int, c:int) -> int =
  ok != 1 ? 0 : (buf_byte(s, i) == buf_byte(c, i) ? 1 : 0);
effect(mmap)
fn span_eq_cstr(s:int, slen:int, c:int) -> int =
  let ok = slen > 0 ? iterate(span_eq_cstr_step, slen, 1, s, c) : 1 in
  (ok == 1 && buf_byte(c, slen) == 0) ? 1 : 0;

effect(mmap)
fn sbuf_byte(dst:int, pos:int, v:int) -> int =
  pos + 1 + (buf_set_byte(dst, pos, v) & 0);

effect(mmap)
fn sbuf_cstr_step(st:int, i:int, dst:int, src:int) -> int =
  st < 0 ? st :
  let c = buf_byte(src, i) in
  c == 0 ? (-1 - st) : sbuf_byte(dst, st, c);
effect(mmap)
fn sbuf_cstr(dst:int, pos:int, src:int) -> int =
  let st = iterate(sbuf_cstr_step, 512, pos, dst, src) in
  st < 0 ? (-1 - st) : st;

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
fn out_byte(m:int, c:int) -> int =
  let h = o_hdr(m) in
  let op = rd_u64_le(h, 56) in
  op >= fbuf_cap() ? 0 :
  let _w = buf_set_byte(o_obuf(m), op, c) in
  wr_u64_le(h, 56, op + 1) + (_w & 0);

effect(mmap)
fn out_bytes(m:int, src:int, n:int) -> int =
  let h = o_hdr(m) in
  let op = rd_u64_le(h, 56) in
  (n <= 0 || op + n > fbuf_cap()) ? 0 :
  let _c = mem_copy(o_obuf(m) + op, src, n) in
  wr_u64_le(h, 56, op + n) + (_c & 0);

effect(mmap)
fn out_cstr(m:int, src:int) -> int =
  let h = o_hdr(m) in
  let op = rd_u64_le(h, 56) in
  let np = sbuf_cstr(o_obuf(m), op, src) in
  wr_u64_le(h, 56, np);

effect(mmap)
fn out_u64(m:int, v:int) -> int =
  let h = o_hdr(m) in
  let op = rd_u64_le(h, 56) in
  let np = sbuf_u64(o_obuf(m), op, v, o_tmp(m)) in
  wr_u64_le(h, 56, np);

effect(mmap)
fn out_nl_step(acc:int, _i:int, m:int) -> int =
  acc + (out_byte(m, 10) & 0);
effect(mmap)
fn out_newlines(m:int, cnt:int) -> int =
  cnt <= 0 ? 0 : iterate(out_nl_step, cnt, 0, m);

effect(write)
fn write_all(fd:int, buf:int, n:int) -> int =
  n <= 0 ? 0 : sys_write(fd, buf, n);

// ---- file I/O (O_NOFOLLOW) ----
effect(mmap, openat, read, close, fstat)
fn read_loop_step(st:int, _i:int, fd:int, buf:int, target:int) -> int =
  st < 0 ? st :
  st >= target ? st :
  let rem = target - st in
  let chunk = rem > 65536 ? 65536 : rem in
  let got = sys_read(fd, buf + st, chunk) in
  got < 0 ? got : (got == 0 ? st : st + got);

effect(mmap, openat, read, close, fstat)
fn read_file_raw(m:int, path:int, buf:int, cap:int) -> int =
  let fd = sys_openat(-100, path, 131072, 0) in
  fd < 0 ? fd :
  let st = o_stat(m) in
  let sr = sys_fstat(fd, st) in
  sr < 0 ? (sr + (sys_close(fd) & 0)) :
  let sz = rd_u64_le(st, 48) in
  sz > cap ? (-2002 + (sys_close(fd) & 0)) :
  let got = sz == 0 ? 0 : iterate(read_loop_step, 1024, 0, fd, buf, sz) in
  let _cl = sys_close(fd) in
  got < 0 ? (got + (_cl & 0)) :
  got != sz ? (-2003 + (_cl & 0)) :
  sz + (_cl & 0);

// ---- error emission ----
effect(mmap, write)
fn emit_err(m:int, code_id:int, src:int, line:int, col:int, hint_id:int) -> int =
  let b = o_err(m) in
  let tmp = o_tmp(m) in
  let p0 = lit_gs_err(b) in
  let p1 = code_id == 1 ? (p0 + lit_e_syntax(b + p0)) :
           code_id == 2 ? (p0 + lit_e_dup_name(b + p0)) :
           code_id == 3 ? (p0 + lit_e_dup_field(b + p0)) :
           code_id == 4 ? (p0 + lit_e_dup_view(b + p0)) :
           code_id == 5 ? (p0 + lit_e_align(b + p0)) :
           code_id == 6 ? (p0 + lit_e_bfrange(b + p0)) :
           code_id == 7 ? (p0 + lit_e_bfov(b + p0)) :
           code_id == 8 ? (p0 + lit_e_unktype(b + p0)) :
           code_id == 9 ? (p0 + lit_e_idxkind(b + p0)) :
           code_id == 10 ? (p0 + lit_e_unkfld(b + p0)) :
           code_id == 11 ? (p0 + lit_e_miss(b + p0)) :
           (p0 + lit_e_ioread(b + p0)) in
  let p2 = sbuf_byte(b, p1, 124) in
  let p3 = sbuf_cstr(b, p2, src) in
  let p4 = sbuf_byte(b, p3, 58) in
  let p5 = sbuf_u64(b, p4, line > 0 ? line : 1, tmp) in
  let p6 = sbuf_byte(b, p5, 58) in
  let p7 = sbuf_u64(b, p6, col > 0 ? col : 1, tmp) in
  let p8 = sbuf_byte(b, p7, 124) in
  let p9 = hint_id == 1 ? (p8 + lit_h_exp_rname(b + p8)) :
           hint_id == 2 ? (p8 + lit_h_dup_rname(b + p8)) :
           hint_id == 3 ? (p8 + lit_h_exp_lbrace(b + p8)) :
           hint_id == 4 ? (p8 + lit_h_uncl_rec(b + p8)) :
           hint_id == 5 ? (p8 + lit_h_empty_rec(b + p8)) :
           hint_id == 6 ? (p8 + lit_h_stride_pos(b + p8)) :
           hint_id == 7 ? (p8 + lit_h_stride_sm(b + p8)) :
           hint_id == 8 ? (p8 + lit_h_exp_strlb(b + p8)) :
           hint_id == 9 ? (p8 + lit_h_exp_fname(b + p8)) :
           hint_id == 10 ? (p8 + lit_h_dup_fname(b + p8)) :
           hint_id == 11 ? (p8 + lit_h_exp_fcol(b + p8)) :
           hint_id == 12 ? (p8 + lit_h_woff_nn(b + p8)) :
           hint_id == 13 ? (p8 + lit_h_dup_woff(b + p8)) :
           hint_id == 14 ? (p8 + lit_h_uncl_bf(b + p8)) :
           hint_id == 15 ? (p8 + lit_h_exp_bfname(b + p8)) :
           hint_id == 16 ? (p8 + lit_h_dup_bfname(b + p8)) :
           hint_id == 17 ? (p8 + lit_h_exp_bfcol(b + p8)) :
           hint_id == 18 ? (p8 + lit_h_boff_rng(b + p8)) :
           hint_id == 19 ? (p8 + lit_h_exp_bwcol(b + p8)) :
           hint_id == 20 ? (p8 + lit_h_bw_rng(b + p8)) :
           hint_id == 21 ? (p8 + lit_h_bf_ov(b + p8)) :
           hint_id == 22 ? (p8 + lit_h_exp_vname(b + p8)) :
           hint_id == 23 ? (p8 + lit_h_dup_vname(b + p8)) :
           hint_id == 24 ? (p8 + lit_h_exp_vcol(b + p8)) :
           hint_id == 25 ? (p8 + lit_h_exp_vtype(b + p8)) :
           hint_id == 26 ? (p8 + lit_h_undef_type(b + p8)) :
           hint_id == 27 ? (p8 + lit_h_exp_rbr(b + p8)) :
           hint_id == 28 ? (p8 + lit_h_exp_veq(b + p8)) :
           hint_id == 29 ? (p8 + lit_h_exp_vreg(b + p8)) :
           hint_id == 30 ? (p8 + lit_h_vbase_nn(b + p8)) :
           hint_id == 31 ? (p8 + lit_h_exp_vsemi(b + p8)) :
           hint_id == 32 ? (p8 + lit_h_no_idx(b + p8)) :
           hint_id == 33 ? (p8 + lit_h_need_idx(b + p8)) :
           hint_id == 34 ? (p8 + lit_h_exp_dot(b + p8)) :
           hint_id == 35 ? (p8 + lit_h_exp_fdot(b + p8)) :
           hint_id == 36 ? (p8 + lit_h_unk_fld(b + p8)) :
           hint_id == 37 ? (p8 + lit_h_max_recs(b + p8)) :
           hint_id == 38 ? (p8 + lit_h_max_flds(b + p8)) :
           hint_id == 39 ? (p8 + lit_h_max_views(b + p8)) :
           hint_id == 40 ? (p8 + lit_h_miss(b + p8)) :
           (p8 + lit_h_ioread(b + p8)) in
  let p10 = sbuf_byte(b, p9, 10) in
  let _w = write_all(2, b, p10) in
  let _ef = wr_u64_le(o_hdr(m), 24, 1) in
  -1 + ((_w + _ef) & 0);

// ---- character classes & cursor helpers ----
fn is_alpha(c:int) -> int =
  ((c >= 97 && c <= 122) || (c >= 65 && c <= 90) || c == 95) ? 1 : 0;
fn is_digit(c:int) -> int = (c >= 48 && c <= 57) ? 1 : 0;
fn is_ident(c:int) -> int = (is_alpha(c) == 1 || is_digit(c) == 1) ? 1 : 0;
fn is_ws(c:int) -> int = (c == 32 || c == 9 || c == 13 || c == 10) ? 1 : 0;

effect(mmap)
fn cur_adv(h:int, c:int) -> int =
  let p = rd_u64_le(h, 32) in
  let l = rd_u64_le(h, 40) in
  let co = rd_u64_le(h, 48) in
  let _wp = wr_u64_le(h, 32, p + 1) in
  let _wl = c == 10 ? wr_u64_le(h, 40, l + 1) : 0 in
  let _wc = wr_u64_le(h, 48, c == 10 ? 1 : co + 1) in
  (_wp + _wl + _wc) & 0;

effect(mmap)
fn skip_line_cmt_step(acc:int, _i:int, m:int, fb:int, flen:int) -> int =
  let h = o_hdr(m) in
  let p = rd_u64_le(h, 32) in
  (p >= flen || buf_byte(fb, p) == 10) ? acc : (acc + (cur_adv(h, buf_byte(fb, p)) & 0));

effect(mmap)
fn skip_blk_cmt_step(acc:int, _i:int, m:int, fb:int, flen:int) -> int =
  let h = o_hdr(m) in
  let p = rd_u64_le(h, 32) in
  (p + 1 >= flen || (buf_byte(fb, p) == 42 && buf_byte(fb, p + 1) == 47)) ? acc :
  (acc + (cur_adv(h, buf_byte(fb, p)) & 0));

effect(mmap)
fn skip_ws_cmt_step(acc:int, _i:int, m:int, fb:int, flen:int) -> int =
  let h = o_hdr(m) in
  let p = rd_u64_le(h, 32) in
  p >= flen ? acc :
  let c = buf_byte(fb, p) in
  is_ws(c) == 1 ? (acc + (cur_adv(h, c) & 0)) :
  (c == 47 && p + 1 < flen && buf_byte(fb, p + 1) == 47) ?
    (let _a = cur_adv(h, 47) + cur_adv(h, 47) in
     let _s = iterate(skip_line_cmt_step, 4096, 0, m, fb, flen) in acc + ((_a + _s) & 0)) :
  (c == 47 && p + 1 < flen && buf_byte(fb, p + 1) == 42) ?
    (let _a = cur_adv(h, 47) + cur_adv(h, 42) in
     let _s = iterate(skip_blk_cmt_step, 4096, 0, m, fb, flen) in
     let p2 = rd_u64_le(h, 32) in
     let _e = (p2 + 1 < flen) ? (cur_adv(h, 42) + cur_adv(h, 47)) : 0 in
     acc + ((_a + _s + _e) & 0)) :
  acc;

effect(mmap)
fn rv_skip_ws(m:int, fb:int, flen:int) -> int =
  iterate(skip_ws_cmt_step, 1024, 0, m, fb, flen);

effect(mmap)
fn scan_id_end_step(p:int, _i:int, fb:int, flen:int) -> int =
  p >= flen ? flen : (is_ident(buf_byte(fb, p)) == 1 ? p + 1 : p);

effect(mmap)
fn rv_read_ident(m:int, fb:int, flen:int, dst:int) -> int =
  // Returns length (>=1) or -1
  let _sw = rv_skip_ws(m, fb, flen) in
  let h = o_hdr(m) in
  let p = rd_u64_le(h, 32) + (_sw & 0) in
  (p >= flen || is_alpha(buf_byte(fb, p)) == 0) ? -1 :
  let pe = iterate(scan_id_end_step, 128, p, fb, flen) in
  let n = pe - p in
  let _wp = wr_u64_le(h, 32, pe) in
  let _wc = wr_u64_le(h, 48, rd_u64_le(h, 48) + n) in
  let _cn = copy_name(dst, fb + p, n) in
  n + ((_wp + _wc + _cn) & 0);

effect(mmap)
fn scan_u64_step(st:int, _i:int, h:int, fb:int, flen:int) -> int =
  // st: val (0..55) | ok (56) | done (57)
  (st & (1 << 57)) != 0 ? st :
  let p = rd_u64_le(h, 32) in
  (p >= flen || is_digit(buf_byte(fb, p)) == 0) ? (st | (1 << 57)) :
  let d = buf_byte(fb, p) - 48 in
  let v = st & 72057594037927935 in
  let _a = cur_adv(h, buf_byte(fb, p)) in
  ((v * 10 + d) & 72057594037927935) | (1 << 56) + (_a & 0);

effect(mmap)
fn rv_read_u64(m:int, fb:int, flen:int) -> int =
  // Returns non-negative value, or -1 (bad/neg)
  let _sw = rv_skip_ws(m, fb, flen) in
  let h = o_hdr(m) in
  let p = rd_u64_le(h, 32) + (_sw & 0) in
  p >= flen ? -1 :
  buf_byte(fb, p) == 45 ? -1 :
  is_digit(buf_byte(fb, p)) == 0 ? -1 :
  let st = iterate(scan_u64_step, 24, 0, h, fb, flen) in
  (st & (1 << 56)) == 0 ? -1 : (st & 72057594037927935);

// ---- lookup helpers ----
effect(mmap)
fn find_rec_step(f:int, i:int, m:int, nm:int) -> int =
  f >= 0 ? f : (cstr_eq(o_recs(m) + i * 4096, nm) == 1 ? i : -1);
effect(mmap)
fn rv_find_rec(m:int, nm:int) -> int =
  let c = rd_u64_le(o_hdr(m), 0) in
  c <= 0 ? -1 : iterate(find_rec_step, c, -1, m, nm);

effect(mmap)
fn find_view_step(f:int, i:int, m:int, nm:int) -> int =
  f >= 0 ? f : (cstr_eq(o_views(m) + i * 128, nm) == 1 ? i : -1);
effect(mmap)
fn rv_find_view(m:int, nm:int) -> int =
  let c = rd_u64_le(o_hdr(m), 8) in
  c <= 0 ? -1 : iterate(find_view_step, c, -1, m, nm);

effect(mmap)
fn find_fld_step(f:int, i:int, rec:int, nm:int) -> int =
  f >= 0 ? f : (cstr_eq(rec + 256 + i * 56, nm) == 1 ? i : -1);
effect(mmap)
fn rv_find_fld(rec:int, nm:int) -> int =
  let c = rd_u64_le(rec, 80) in
  c <= 0 ? -1 : iterate(find_fld_step, c, -1, rec, nm);

// ---- record decl parser ----
effect(mmap, write)
fn parse_bf_step(st:int, _i:int, m:int, fb:int, flen:int, rec:int, woff:int, src:int) -> int =
  // st: bf_union (low 64 via separate tmp slot at o_tmp+512), return 0=cont, 1=done, -1=err
  st != 0 ? st :
  let h = o_hdr(m) in
  let _sw = rv_skip_ws(m, fb, flen) in
  let p = rd_u64_le(h, 32) + (_sw & 0) in
  p >= flen ? emit_err(m, 1, src, rd_u64_le(h, 40), rd_u64_le(h, 48), 14) :
  let c = buf_byte(fb, p) in
  (c == 44 || c == 59) ? (cur_adv(h, c) & 0) :
  c == 125 ? (1 + (cur_adv(h, 125) & 0)) :
  (let bln = rd_u64_le(h, 40) in
   let bco = rd_u64_le(h, 48) in
   let bname = o_tmp(m) + 1024 in
   let bl = rv_read_ident(m, fb, flen, bname) in
   (bl < 0 || bl >= 48) ? emit_err(m, 1, src, bln, bco, 15) :
   rv_find_fld(rec, bname + (bl & 0)) >= 0 ? emit_err(m, 3, src, bln, bco, 16) :
   let _sw1 = rv_skip_ws(m, fb, flen) in
   let p1 = rd_u64_le(h, 32) + (_sw1 & 0) in
   (p1 >= flen || buf_byte(fb, p1) != 58) ? emit_err(m, 1, src, rd_u64_le(h, 40), rd_u64_le(h, 48), 17) :
   let _ac1 = cur_adv(h, 58) in
   let rln = rd_u64_le(h, 40) + (_ac1 & 0) in
   let rco = rd_u64_le(h, 48) in
   let boff = rv_read_u64(m, fb, flen) in
   (boff < 0 || boff >= 64) ? emit_err(m, 6, src, rln, rco, 18) :
   let _sw2 = rv_skip_ws(m, fb, flen) in
   let p2 = rd_u64_le(h, 32) + (_sw2 & 0) in
   (p2 >= flen || buf_byte(fb, p2) != 58) ? emit_err(m, 1, src, rd_u64_le(h, 40), rd_u64_le(h, 48), 19) :
   let _ac2 = cur_adv(h, 58) in
   let bw = rv_read_u64(m, fb, flen + (_ac2 & 0)) in
   (bw <= 0 || bw > 64 || boff + bw > 64) ? emit_err(m, 6, src, rln, rco, 20) :
   let mask = bw == 64 ? -1 : (((1 << bw) - 1) << boff) in
   let bfu = rd_u64_le(o_tmp(m), 512) in
   (bfu & mask) != 0 ? emit_err(m, 7, src, bln, bco, 21) :
   let _wbfu = wr_u64_le(o_tmp(m), 512, bfu | mask) in
   let fc = rd_u64_le(rec, 80) in
   fc >= 64 ? emit_err(m, 1, src, bln, bco, 38) :
   let fld = rec + 256 + fc * 56 in
   let _cn = copy_name(fld, bname, bl) in
   let _ww = wr_u64_le(fld, 48, woff) in
   let _wib = buf_set_byte(fld, 52, 1) in
   let _wbo = buf_set_byte(fld, 53, boff) in
   let _wbw = buf_set_byte(fld, 54, bw) in
   let _wfc = wr_u64_le(rec, 80, fc + 1) in
   (_wbfu + _cn + _ww + _wib + _wbo + _wbw + _wfc) & 0);

effect(mmap, write)
fn parse_rec_fld_step(st:int, _i:int, m:int, fb:int, flen:int, rec:int, src:int) -> int =
  st != 0 ? st :
  let h = o_hdr(m) in
  let _sw = rv_skip_ws(m, fb, flen) in
  let p = rd_u64_le(h, 32) + (_sw & 0) in
  p >= flen ? emit_err(m, 1, src, rd_u64_le(h, 40), rd_u64_le(h, 48), 4) :
  let c = buf_byte(fb, p) in
  (c == 44 || c == 59) ? (cur_adv(h, c) & 0) :
  c == 125 ? (1 + (cur_adv(h, 125) & 0)) :
  (let fln = rd_u64_le(h, 40) in
   let fco = rd_u64_le(h, 48) in
   let fname = o_tmp(m) + 768 in
   let fl = rv_read_ident(m, fb, flen, fname) in
   (fl < 0 || fl >= 48) ? emit_err(m, 1, src, fln, fco, 9) :
   rv_find_fld(rec, fname + (fl & 0)) >= 0 ? emit_err(m, 3, src, fln, fco, 10) :
   let _sw1 = rv_skip_ws(m, fb, flen) in
   let p1 = rd_u64_le(h, 32) + (_sw1 & 0) in
   (p1 >= flen || buf_byte(fb, p1) != 58) ? emit_err(m, 1, src, rd_u64_le(h, 40), rd_u64_le(h, 48), 11) :
   let _ac1 = cur_adv(h, 58) in
   let oln = rd_u64_le(h, 40) + (_ac1 & 0) in
   let oco = rd_u64_le(h, 48) in
   let woff = rv_read_u64(m, fb, flen) in
   woff < 0 ? emit_err(m, 5, src, oln, oco, 12) :
   let dup = (woff < 512 && ((rd_u64_le(rec + 88, (woff >> 6) * 8) & (1 << (woff & 63))) != 0)) ? 1 : 0 in
   dup == 1 ? emit_err(m, 5, src, oln, oco, 13) :
   let _ws = woff < 512 ? wr_u64_le(rec + 88, (woff >> 6) * 8, rd_u64_le(rec + 88, (woff >> 6) * 8) | (1 << (woff & 63))) : 0 in
   let hw = rd_u64_le(rec, 72) in
   let mw = rd_u64_le(rec, 64) in
   let _wmw = (hw == 0 || woff > mw) ? (wr_u64_le(rec, 72, 1) + wr_u64_le(rec, 64, woff)) & 0 : 0 in
   let fc = rd_u64_le(rec, 80) in
   fc >= 64 ? emit_err(m, 1, src, fln, fco, 38) :
   let fld = rec + 256 + fc * 56 in
   let _cn = copy_name(fld, fname, fl) in
   let _ww = wr_u64_le(fld, 48, woff) in
   let _wib = buf_set_byte(fld, 52, 0) in
   let _wbo = buf_set_byte(fld, 53, 0) in
   let _wbw = buf_set_byte(fld, 54, 64) in
   let _wfc = wr_u64_le(rec, 80, fc + 1) in
   let _sw2 = rv_skip_ws(m, fb, flen) in
   let p2 = rd_u64_le(h, 32) + ((_ws + _wmw + _cn + _ww + _wib + _wbo + _wbw + _wfc + _sw2) & 0) in
   (p2 < flen && buf_byte(fb, p2) == 123) ?
     (let _a2 = cur_adv(h, 123) in
      let _zb = wr_u64_le(o_tmp(m), 512, 0) in
      let br = iterate(parse_bf_step, 128, 0, m, fb, flen, rec + ((_a2 + _zb) & 0), woff, src) in
      br < 0 ? br : 0) :
     0);

effect(mmap, write)
fn parse_record_decl(m:int, fb:int, flen:int, src:int) -> int =
  let h = o_hdr(m) in
  let rc = rd_u64_le(h, 0) in
  rc >= 64 ? emit_err(m, 1, src, rd_u64_le(h, 40), rd_u64_le(h, 48), 37) :
  let rec = o_recs(m) + rc * 4096 in
  let _zr = mem_zero(rec, 256) in
  let nl = rv_read_ident(m, fb, flen, rec + (_zr & 0)) in
  (nl < 0 || nl >= 48) ? emit_err(m, 1, src, rd_u64_le(h, 40), rd_u64_le(h, 48), 1) :
  rv_find_rec(m, rec + (nl & 0)) >= 0 ? emit_err(m, 2, src, rd_u64_le(h, 40), rd_u64_le(h, 48), 2) :
  let _sw = rv_skip_ws(m, fb, flen) in
  let p0 = rd_u64_le(h, 32) + (_sw & 0) in
  let sr = (p0 < flen && is_alpha(buf_byte(fb, p0)) == 1) ?
    (let sln = rd_u64_le(h, 40) in
     let sco = rd_u64_le(h, 48) in
     let kn = o_tmp(m) + 640 in
     let kl = rv_read_ident(m, fb, flen, kn) in
     span_eq_cstr(kn, kl, kn + 64) == 0 ?
       (let _k = (buf_set_byte(kn, 64, 115) + buf_set_byte(kn, 65, 116) + buf_set_byte(kn, 66, 114) + buf_set_byte(kn, 67, 105) + buf_set_byte(kn, 68, 100) + buf_set_byte(kn, 69, 101) + buf_set_byte(kn, 70, 0)) & 0 in
        (kl == 6 && buf_byte(kn, 0) == 115 && buf_byte(kn, 1) == 116 && buf_byte(kn, 2) == 114 && buf_byte(kn, 3) == 105 && buf_byte(kn, 4) == 100 && buf_byte(kn, 5) == 101) ?
          (let sv = rv_read_u64(m, fb, flen) in
           sv <= 0 ? emit_err(m, 5, src, rd_u64_le(h, 40), rd_u64_le(h, 48), 6) :
           ((wr_u64_le(rec, 48, sv) + wr_u64_le(rec, 56, 1) + _k) & 0)) :
          emit_err(m, 1, src, sln, sco, 8)) : 0) : 0 in
  sr < 0 ? sr :
  let _sw2 = rv_skip_ws(m, fb, flen) in
  let p1 = rd_u64_le(h, 32) + (_sw2 & 0) in
  (p1 >= flen || buf_byte(fb, p1) != 123) ? emit_err(m, 1, src, rd_u64_le(h, 40), rd_u64_le(h, 48), 3) :
  let _ac = cur_adv(h, 123) in
  let fr = iterate(parse_rec_fld_step, 256, 0, m, fb, flen, rec + (_ac & 0), src) in
  fr < 0 ? fr :
  rd_u64_le(rec, 72) == 0 ? emit_err(m, 1, src, rd_u64_le(h, 40), rd_u64_le(h, 48), 5) :
  let min_s = rd_u64_le(rec, 64) + 1 in
  let se = rd_u64_le(rec, 56) in
  (se == 1 && rd_u64_le(rec, 48) < min_s) ? emit_err(m, 5, src, rd_u64_le(h, 40), rd_u64_le(h, 48), 7) :
  let _ws = se == 0 ? wr_u64_le(rec, 48, min_s) : 0 in
  let _sw3 = rv_skip_ws(m, fb, flen) in
  let p2 = rd_u64_le(h, 32) + (_sw3 & 0) in
  let _sc = (p2 < flen && buf_byte(fb, p2) == 59) ? cur_adv(h, 59) : 0 in
  let _wrc = wr_u64_le(h, 0, rc + 1) in
  (_ws + _sc + _wrc) & 0;

// ---- view decl parser ----
effect(mmap, write)
fn parse_view_decl(m:int, fb:int, flen:int, src:int) -> int =
  let h = o_hdr(m) in
  let vc = rd_u64_le(h, 8) in
  vc >= 64 ? emit_err(m, 1, src, rd_u64_le(h, 40), rd_u64_le(h, 48), 39) :
  let vw = o_views(m) + vc * 128 in
  let _zv = mem_zero(vw, 128) in
  let vln = rd_u64_le(h, 40) in
  let vco = rd_u64_le(h, 48) in
  let vl = rv_read_ident(m, fb, flen, vw + (_zv & 0)) in
  (vl < 0 || vl >= 48) ? emit_err(m, 1, src, vln, vco, 22) :
  rv_find_view(m, vw + (vl & 0)) >= 0 ? emit_err(m, 4, src, vln, vco, 23) :
  let _sw1 = rv_skip_ws(m, fb, flen) in
  let p1 = rd_u64_le(h, 32) + (_sw1 & 0) in
  (p1 >= flen || buf_byte(fb, p1) != 58) ? emit_err(m, 1, src, rd_u64_le(h, 40), rd_u64_le(h, 48), 24) :
  let _ac1 = cur_adv(h, 58) in
  let tname = o_tmp(m) + 1280 in
  let tln = rd_u64_le(h, 40) + (_ac1 & 0) in
  let tco = rd_u64_le(h, 48) in
  let tl = rv_read_ident(m, fb, flen + (_ac1 & 0), tname) in
  (tl < 0 || tl >= 48) ? emit_err(m, 1, src, tln, tco, 25) :
  let ridx = rv_find_rec(m, tname + (tl & 0)) in
  ridx < 0 ? emit_err(m, 8, src, tln, tco, 26) :
  let _wri = wr_u64_le(vw, 96, ridx) in
  let _sw2 = rv_skip_ws(m, fb, flen) in
  let p2 = rd_u64_le(h, 32) + ((_wri + _sw2) & 0) in
  let arr = (p2 < flen && buf_byte(fb, p2) == 91) ?
    (let _a1 = cur_adv(h, 91) in
     let _sw3 = rv_skip_ws(m, fb, flen) in
     let p3 = rd_u64_le(h, 32) + ((_a1 + _sw3) & 0) in
     (p3 >= flen || buf_byte(fb, p3) != 93) ? emit_err(m, 1, src, rd_u64_le(h, 40), rd_u64_le(h, 48), 27) :
     (wr_u64_le(vw, 104, 1) + cur_adv(h, 93)) & 0) : 0 in
  arr < 0 ? arr :
  let _sw4 = rv_skip_ws(m, fb, flen) in
  let p4 = rd_u64_le(h, 32) + (_sw4 & 0) in
  (p4 >= flen || buf_byte(fb, p4) != 61) ? emit_err(m, 1, src, rd_u64_le(h, 40), rd_u64_le(h, 48), 28) :
  let _ac4 = cur_adv(h, 61) in
  let rln = rd_u64_le(h, 40) + (_ac4 & 0) in
  let rco = rd_u64_le(h, 48) in
  let rl = rv_read_ident(m, fb, flen + (_ac4 & 0), vw + 48) in
  (rl < 0 || rl >= 48) ? emit_err(m, 1, src, rln, rco, 29) :
  let _sw5 = rv_skip_ws(m, fb, flen) in
  let p5 = rd_u64_le(h, 32) + ((rl + _sw5) & 0) in
  let bo = (p5 < flen && buf_byte(fb, p5) == 64) ?
    (let _a5 = cur_adv(h, 64) in
     let bv = rv_read_u64(m, fb, flen + (_a5 & 0)) in
     bv < 0 ? emit_err(m, 5, src, rd_u64_le(h, 40), rd_u64_le(h, 48), 30) :
     wr_u64_le(vw, 112, bv)) : 0 in
  bo < 0 ? bo :
  let _sw6 = rv_skip_ws(m, fb, flen) in
  let p6 = rd_u64_le(h, 32) + (_sw6 & 0) in
  (p6 >= flen || buf_byte(fb, p6) != 59) ? emit_err(m, 1, src, rd_u64_le(h, 40), rd_u64_le(h, 48), 31) :
  let _ac6 = cur_adv(h, 59) in
  let _wvc = wr_u64_le(h, 8, vc + 1) in
  (_ac6 + _wvc) & 0;

// ---- index & ints_get/set emission ----
effect(mmap)
fn is_all_dig_step(ok:int, i:int, b:int) -> int =
  ok == 0 ? 0 : (is_digit(buf_byte(b, i)) == 1 ? 1 : 0);
effect(mmap)
fn fold_dig_step(v:int, i:int, b:int) -> int =
  v * 10 + (buf_byte(b, i) - 48);
effect(mmap)
fn is_simp_id_step(ok:int, i:int, b:int) -> int =
  ok == 0 ? 0 : (is_ident(buf_byte(b, i)) == 1 ? 1 : 0);

effect(mmap)
fn emit_idx_expr(m:int, vw:int, fld:int, idx_b:int, idx_l:int) -> int =
  let tot = rd_u64_le(vw, 112) + rd_u32_le(fld, 48) in
  rd_u64_le(vw, 104) == 0 ? out_u64(m, tot) :
  let alld = idx_l > 0 ? iterate(is_all_dig_step, idx_l, 1, idx_b) : 0 in
  let stride = rd_u64_le(o_recs(m) + rd_u64_le(vw, 96) * 4096, 48) in
  alld == 1 ?
    (let iv = iterate(fold_dig_step, idx_l, 0, idx_b) in out_u64(m, iv * stride + tot)) :
  let simp = (idx_l > 0 && is_alpha(buf_byte(idx_b, 0)) == 1) ? iterate(is_simp_id_step, idx_l, 1, idx_b) : 0 in
  let _o1 = simp == 0 ? out_byte(m, 40) : 0 in
  let _o2 = out_bytes(m, idx_b, idx_l) in
  let _o3 = simp == 0 ? out_byte(m, 41) : 0 in
  let _o4 = stride != 1 ? (out_byte(m, 42) + out_u64(m, stride)) & 0 : 0 in
  let _o5 = tot != 0 ? (out_byte(m, 43) + out_u64(m, tot)) & 0 : 0 in
  (_o1 + _o2 + _o3 + _o4 + _o5) & 0;

effect(mmap)
fn emit_ints_get(m:int, vw:int, fld:int, idx_b:int, idx_l:int) -> int =
  let _0 = out_bytes(m, o_tmp(m) + 1536, lit_kw_ig(o_tmp(m) + 1536)) in
  let _1 = out_cstr(m, vw + 48) in
  let _2 = out_byte(m, 44) + out_byte(m, 32) in
  let _3 = emit_idx_expr(m, vw, fld, idx_b, idx_l) in
  let _4 = out_byte(m, 44) + out_byte(m, 32) + out_byte(m, 48) + out_byte(m, 41) in
  (_0 + _1 + _2 + _3 + _4) & 0;

// ---- view access lowering ----
effect(mmap)
fn cap_idx_step(st:int, _i:int, m:int, fb:int, flen:int, idx_b:int) -> int =
  // st: len (0..15) | depth (16..27) | done (28)
  (st & (1 << 28)) != 0 ? st :
  let h = o_hdr(m) in
  let p = rd_u64_le(h, 32) in
  let il = st & 65535 in
  let dp = (st >> 16) & 4095 in
  p >= flen ? (st | (1 << 28)) :
  let c = buf_byte(fb, p) in
  let _a = cur_adv(h, c) in
  c == 91 ? (let _w = il < 1023 ? buf_set_byte(idx_b, il, 91) : 0 in ((il + 1) | ((dp + 1) << 16) + ((_a + _w) & 0))) :
  c == 93 ? (dp <= 1 ? (il | (0 << 16) | (1 << 28) + (_a & 0)) :
             (let _w = il < 1023 ? buf_set_byte(idx_b, il, 93) : 0 in ((il + 1) | ((dp - 1) << 16) + ((_a + _w) & 0)))) :
  (let _w = il < 1023 ? buf_set_byte(idx_b, il, c) : 0 in ((il + 1) | (dp << 16) + ((_a + _w) & 0)));

effect(mmap)
fn cap_rhs_step(st:int, _i:int, m:int, fb:int, flen:int, rhs_b:int) -> int =
  // st: len (0..15) | pdepth (16..27) | done (28)
  (st & (1 << 28)) != 0 ? st :
  let h = o_hdr(m) in
  let p = rd_u64_le(h, 32) in
  let rl = st & 65535 in
  let dp = (st >> 16) & 4095 in
  p >= flen ? (st | (1 << 28)) :
  let c = buf_byte(fb, p) in
  (dp == 0 && (c == 44 || c == 59 || c == 41 || c == 93 || c == 125)) ? (st | (1 << 28)) :
  (dp == 0 && c == 105 && p + 1 < flen && buf_byte(fb, p + 1) == 110 &&
   (p + 2 >= flen || is_ident(buf_byte(fb, p + 2)) == 0) &&
   (p == 0 || is_ident(buf_byte(fb, p - 1)) == 0)) ? (st | (1 << 28)) :
  let _a = cur_adv(h, c) in
  let ndp = (c == 40 || c == 91) ? dp + 1 : (((c == 41 || c == 93) && dp > 0) ? dp - 1 : dp) in
  let _w = rl < 2047 ? buf_set_byte(rhs_b, rl, c) : 0 in
  ((rl + 1) | (ndp << 16) + ((_a + _w) & 0));

effect(mmap)
fn rtrim_rhs_step(rl:int, _i:int, rhs_b:int) -> int =
  rl <= 0 ? 0 : (is_ws(buf_byte(rhs_b, rl - 1)) == 1 ? rl - 1 : rl);

effect(mmap, write)
fn lower_view_access(m:int, fb:int, flen:int, vidx:int, src:int) -> int =
  let h = o_hdr(m) in
  let vw = o_views(m) + vidx * 128 in
  let rec = o_recs(m) + rd_u64_le(vw, 96) * 4096 in
  let _sw = rv_skip_ws(m, fb, flen) in
  let p = rd_u64_le(h, 32) + (_sw & 0) in
  let idx_b = o_idx(m) in
  (p < flen && buf_byte(fb, p) == 91) ?
    (rd_u64_le(vw, 104) == 0 ? emit_err(m, 9, src, rd_u64_le(h, 40), rd_u64_le(h, 48), 32) :
     let _ac = cur_adv(h, 91) in
     let ist = iterate(cap_idx_step, 1024, 1 << 16, m, fb, flen, idx_b + (_ac & 0)) in
     let il = ist & 65535 in
     let _sw2 = rv_skip_ws(m, fb, flen + (ist & 0)) in
     let p2 = rd_u64_le(h, 32) + (_sw2 & 0) + (ist & 0) in
     (p2 >= flen || buf_byte(fb, p2) != 46) ? emit_err(m, 1, src, rd_u64_le(h, 40), rd_u64_le(h, 48), 34) :
     let _ad = cur_adv(h, 46) in
     lower_view_field(m, fb, flen, vw, rec, idx_b, il + (_ad & 0), src)) :
  (p < flen && buf_byte(fb, p) == 46) ?
    (rd_u64_le(vw, 104) == 1 ? emit_err(m, 9, src, rd_u64_le(h, 40), rd_u64_le(h, 48), 33) :
     let _ad = cur_adv(h, 46) in
     lower_view_field(m, fb, flen, vw, rec, idx_b, 0 + (_ad & 0), src)) :
  out_cstr(m, vw);

effect(mmap, write)
fn lower_view_field(m:int, fb:int, flen:int, vw:int, rec:int, idx_b:int, idx_l:int, src:int) -> int =
  let h = o_hdr(m) in
  let fln = rd_u64_le(h, 40) in
  let fco = rd_u64_le(h, 48) in
  let fname = o_tmp(m) + 1792 in
  let fl = rv_read_ident(m, fb, flen, fname) in
  (fl < 0 || fl >= 48) ? emit_err(m, 1, src, fln, fco, 35) :
  let fidx = rv_find_fld(rec, fname + (fl & 0)) in
  fidx < 0 ? emit_err(m, 10, src, fln, fco, 36) :
  let fld = rec + 256 + fidx * 56 in
  let is_bf = buf_byte(fld, 52) in
  let boff = buf_byte(fld, 53) in
  let bw = buf_byte(fld, 54) in
  // Check write '=' (not '==' or '=>')
  let sp = rd_u64_le(h, 32) in
  let sl = rd_u64_le(h, 40) in
  let sc = rd_u64_le(h, 48) in
  let _sw = rv_skip_ws(m, fb, flen) in
  let ap = rd_u64_le(h, 32) + (_sw & 0) in
  let is_wr = (ap < flen && buf_byte(fb, ap) == 61 &&
               !((ap + 1 < flen) && (buf_byte(fb, ap + 1) == 61 || buf_byte(fb, ap + 1) == 62))) ? 1 : 0 in
  is_wr == 0 ?
    (let _rp = wr_u64_le(h, 32, sp) in
     let _rl = wr_u64_le(h, 40, sl) in
     let _rc = wr_u64_le(h, 48, sc) in
     let _dep = (_rp + _rl + _rc) & 0 in
     (is_bf == 0 || (boff == 0 && bw == 64)) ? emit_ints_get(m, vw, fld, idx_b, idx_l + _dep) :
     let mask = (1 << bw) - 1 in
     boff == 0 ?
       (out_byte(m, 40) + emit_ints_get(m, vw, fld, idx_b, idx_l + _dep) + out_byte(m, 32) + out_byte(m, 38) + out_byte(m, 32) + out_u64(m, mask) + out_byte(m, 41)) & 0 :
     (boff + bw == 64) ?
       (out_byte(m, 40) + emit_ints_get(m, vw, fld, idx_b, idx_l + _dep) + out_byte(m, 32) + out_byte(m, 62) + out_byte(m, 62) + out_byte(m, 32) + out_u64(m, boff) + out_byte(m, 41)) & 0 :
       (out_byte(m, 40) + out_byte(m, 40) + emit_ints_get(m, vw, fld, idx_b, idx_l + _dep) + out_byte(m, 32) + out_byte(m, 62) + out_byte(m, 62) + out_byte(m, 32) + out_u64(m, boff) + out_byte(m, 41) + out_byte(m, 32) + out_byte(m, 38) + out_byte(m, 32) + out_u64(m, mask) + out_byte(m, 41)) & 0) :
    (let _aeq = cur_adv(h, 61) in
     let _swr = rv_skip_ws(m, fb, flen + (_aeq & 0)) in
     let rhs_b = o_rhs(m) in
     let rst = iterate(cap_rhs_step, 2048, 0, m, fb, flen, rhs_b + ((_aeq + _swr) & 0)) in
     let rl0 = rst & 65535 in
     let rl = iterate(rtrim_rhs_step, 64, rl0, rhs_b) in
     (is_bf == 0 || (boff == 0 && bw == 64)) ?
       (let _0 = out_bytes(m, o_tmp(m) + 1536, lit_kw_is(o_tmp(m) + 1536)) in
        let _1 = out_cstr(m, vw + 48) in
        let _2 = out_byte(m, 44) + out_byte(m, 32) in
        let _3 = emit_idx_expr(m, vw, fld, idx_b, idx_l) in
        let _4 = out_byte(m, 44) + out_byte(m, 32) in
        let _5 = out_bytes(m, rhs_b, rl) in
        let _6 = out_byte(m, 41) in
        (_0 + _1 + _2 + _3 + _4 + _5 + _6) & 0) :
       (let mask = (1 << bw) - 1 in
        let smask = mask << boff in
        let tid = rd_u64_le(h, 16) in
        let _wtid = wr_u64_le(h, 16, tid + 1) in
        let _0 = out_bytes(m, o_tmp(m) + 1536, lit_kw_letbf(o_tmp(m) + 1536)) in
        let _1 = out_u64(m, tid) in
        let _2 = out_byte(m, 32) + out_byte(m, 61) + out_byte(m, 32) in
        let _3 = emit_ints_get(m, vw, fld, idx_b, idx_l) in
        let _4 = out_bytes(m, o_tmp(m) + 1536, lit_kw_in_is(o_tmp(m) + 1536)) in
        let _5 = out_cstr(m, vw + 48) in
        let _6 = out_byte(m, 44) + out_byte(m, 32) in
        let _7 = emit_idx_expr(m, vw, fld, idx_b, idx_l) in
        let _8 = out_bytes(m, o_tmp(m) + 1536, lit_kw_xor(o_tmp(m) + 1536)) in
        let _9 = out_u64(m, tid) in
        let _a = out_bytes(m, o_tmp(m) + 1536, lit_kw_xor2(o_tmp(m) + 1536)) in
        let _b = out_u64(m, tid) in
        let _c = out_byte(m, 32) + out_byte(m, 38) + out_byte(m, 32) + out_u64(m, smask) in
        let _d = out_bytes(m, o_tmp(m) + 1536, lit_kw_rmw_m(o_tmp(m) + 1536)) in
        let _e = out_bytes(m, rhs_b, rl) in
        let _f = out_byte(m, 41) + out_byte(m, 32) + out_byte(m, 38) + out_byte(m, 32) + out_u64(m, mask) in
        let _g = boff > 0 ?
          (out_byte(m, 41) + out_byte(m, 32) + out_byte(m, 60) + out_byte(m, 60) + out_byte(m, 32) + out_u64(m, boff) + out_byte(m, 41) + out_byte(m, 41) + out_byte(m, 41)) & 0 :
          (out_byte(m, 41) + out_byte(m, 41) + out_byte(m, 41)) & 0 in
        (_wtid + _0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _a + _b + _c + _d + _e + _f + _g) & 0));

// ---- decl context check ----
effect(mmap)
fn is_decl_ctx_step(st:int, _i:int, fb:int) -> int =
  // st: p (0..31) | ok (32..33: 1=cont, 0=false, 2=true)
  let ok = (st >> 32) & 3 in
  ok != 1 ? st :
  let p = st & 4294967295 in
  p == 0 ? (0 | (2 << 32)) :
  let c = buf_byte(fb, p - 1) in
  c == 10 ? (p | (2 << 32)) :
  (c == 32 || c == 9 || c == 13) ? ((p - 1) | (1 << 32)) :
  (p | (0 << 32));

effect(mmap)
fn is_decl_context(fb:int, flen:int, ist:int, after_p:int) -> int =
  let st = iterate(is_decl_ctx_step, 128, ist | (1 << 32), fb) in
  ((st >> 32) & 3) != 2 ? 0 : 1;

// ---- main lowering loop ----
effect(mmap)
fn copy_cmt_step(acc:int, _i:int, m:int, fb:int, flen:int) -> int =
  let h = o_hdr(m) in
  let p = rd_u64_le(h, 32) in
  (p >= flen || buf_byte(fb, p) == 10) ? acc :
  (acc + ((out_byte(m, buf_byte(fb, p)) + cur_adv(h, buf_byte(fb, p))) & 0));

effect(mmap)
fn copy_str_step(st:int, _i:int, m:int, fb:int, flen:int) -> int =
  st != 0 ? st :
  let h = o_hdr(m) in
  let p = rd_u64_le(h, 32) in
  p >= flen ? 1 :
  let c = buf_byte(fb, p) in
  let _o = out_byte(m, c) + cur_adv(h, c) in
  (c == 92 && p + 1 < flen) ?
    (let c2 = buf_byte(fb, p + 1) in
     (out_byte(m, c2) + cur_adv(h, c2) + _o) & 0) :
  c == 34 ? (1 + (_o & 0)) : (0 + (_o & 0));

effect(mmap, write)
fn lower_step(acc:int, _i:int, m:int, fb:int, flen:int, src:int) -> int =
  let h = o_hdr(m) in
  rd_u64_le(h, 24) != 0 ? flen :
  let p = rd_u64_le(h, 32) in
  p >= flen ? flen :
  let c = buf_byte(fb, p) in
  // line comment
  (c == 47 && p + 1 < flen && buf_byte(fb, p + 1) == 47) ?
    (iterate(copy_cmt_step, 4096, 0, m, fb, flen) & 0) :
  // string literal
  c == 34 ?
    (let _o = out_byte(m, 34) + cur_adv(h, 34) in
     (iterate(copy_str_step, 4096, 0, m, fb, flen) + _o) & 0) :
  // identifier
  is_alpha(c) == 1 ?
    (let ist = p in
     let iln = rd_u64_le(h, 40) in
     let pe = iterate(scan_id_end_step, 128, ist, fb, flen) in
     let ilen = pe - ist in
     let _wp = wr_u64_le(h, 32, pe) in
     let _wc = wr_u64_le(h, 48, rd_u64_le(h, 48) + ilen) in
     let _dep = (_wp + _wc) & 0 in
     (ilen == 6 && buf_byte(fb, ist) == 114 && buf_byte(fb, ist + 1) == 101 && buf_byte(fb, ist + 2) == 99 &&
      buf_byte(fb, ist + 3) == 111 && buf_byte(fb, ist + 4) == 114 && buf_byte(fb, ist + 5) == 100 &&
      is_decl_context(fb, flen, ist, pe + _dep) == 1) ?
       (let r = parse_record_decl(m, fb, flen, src) in
        r < 0 ? r : out_newlines(m, rd_u64_le(h, 40) - iln)) :
     (ilen == 4 && buf_byte(fb, ist) == 118 && buf_byte(fb, ist + 1) == 105 && buf_byte(fb, ist + 2) == 101 &&
      buf_byte(fb, ist + 3) == 119 &&
      is_decl_context(fb, flen, ist, pe + _dep) == 1) ?
       (let r = parse_view_decl(m, fb, flen, src) in
        r < 0 ? r : out_newlines(m, rd_u64_le(h, 40) - iln)) :
     (let idn = o_tmp(m) + 1920 in
      let _cn = copy_name(idn, fb + ist, ilen) in
      let vidx = (ilen < 48 && rd_u64_le(h, 8) > 0) ? rv_find_view(m, idn + (_cn & 0)) : -1 in
      vidx >= 0 ? lower_view_access(m, fb, flen, vidx, src) :
      out_bytes(m, fb + ist, ilen + _dep))) :
  (out_byte(m, c) + cur_adv(h, c)) & 0;

// ---- command ----
effect(mmap, openat, read, write, close, fstat)
fn cmd_lower(m:int, src:int) -> int =
  let h = o_hdr(m) in
  let _hz = mem_zero(h, 128) in
  let _wl = wr_u64_le(h + (_hz & 0), 40, 1) in
  let _wc = wr_u64_le(h + (_wl & 0), 48, 1) in
  let fb = o_fbuf(m) in
  let flen = read_file_raw(m, src, fb, fbuf_cap()) in
  (flen == -2 || flen == -40) ? ((emit_err(m, 11, src, 1, 1, 40) & 0) + 1) :
  flen < 0 ? ((emit_err(m, 12, src, 1, 1, 41) & 0) + 1) :
  let _wf = wr_u64_le(h + (_wc & 0), 64, flen) in
  let _run = flen > 0 ? iterate(lower_step, 32768, 0, m, fb, flen + (_wf & 0), src) : 0 in
  rd_u64_le(h + (_run & 0), 24) != 0 ? 1 :
  let olen = rd_u64_le(h, 56) in
  let _w = olen > 0 ? write_all(1, o_obuf(m), olen) : 0 in
  0 + (_w & 0);

// ---- main ----
effect(mmap, openat, read, write, close, fstat, exit_group)
fn main(argc_in:int) -> int =
  let m = sys_mmap_rw(16777216) in
  m <= 0 ? sys_exit(1) :
  let argc = cli_argc() in
  let t = o_tmp(m) in
  argc < 2 ?
    (let _w = write_all(2, o_err(m), lit_usage(o_err(m))) in sys_exit(2 + (_w & 0))) :
  cstr_eq(cli_argv_ptr(1), t + (lit_cmd_lower(t) & 0)) == 1 ?
    (argc < 3 ?
      (let _w = write_all(2, o_err(m), lit_usage(o_err(m))) in sys_exit(2 + (_w & 0))) :
      sys_exit(cmd_lower(m, cli_argv_ptr(2)))) :
  (let b = o_err(m) in
   let p0 = lit_unk_pfx(b) in
   let p1 = sbuf_cstr(b, p0, cli_argv_ptr(1)) in
   let p2 = p1 + lit_unk_sfx(b + p1) in
   let _w = write_all(2, b, p2) in sys_exit(2 + (_w & 0)));
