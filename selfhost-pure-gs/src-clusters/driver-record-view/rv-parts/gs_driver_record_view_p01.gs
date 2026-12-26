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
