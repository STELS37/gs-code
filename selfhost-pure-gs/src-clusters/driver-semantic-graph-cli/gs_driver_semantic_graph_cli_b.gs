effect(mmap)
fn lit_h_dbin(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 98) + buf_set_byte(b, 1, 117) + buf_set_byte(b, 2, 105) + buf_set_byte(b, 3, 108)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 100) + buf_set_byte(b, 5, 95) + buf_set_byte(b, 6, 103) + buf_set_byte(b, 7, 115)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 95) + buf_set_byte(b, 9, 115) + buf_set_byte(b, 10, 116) + buf_set_byte(b, 11, 100)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 95) + buf_set_byte(b, 13, 100) + buf_set_byte(b, 14, 101) + buf_set_byte(b, 15, 100)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 117) + buf_set_byte(b, 17, 112) + buf_set_byte(b, 18, 0)) & 0 in
  18 + ((_k0 + _k1 + _k2 + _k3 + _k4) & 0);

effect(mmap)
fn lit_e_pbin(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 69) + buf_set_byte(b, 1, 95) + buf_set_byte(b, 2, 80) + buf_set_byte(b, 3, 65)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 84) + buf_set_byte(b, 5, 67) + buf_set_byte(b, 6, 72) + buf_set_byte(b, 7, 95)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 66) + buf_set_byte(b, 9, 73) + buf_set_byte(b, 10, 78) + buf_set_byte(b, 11, 95)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 77) + buf_set_byte(b, 13, 73) + buf_set_byte(b, 14, 83) + buf_set_byte(b, 15, 83)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 73) + buf_set_byte(b, 17, 78) + buf_set_byte(b, 18, 71) + buf_set_byte(b, 19, 0)) & 0 in
  19 + ((_k0 + _k1 + _k2 + _k3 + _k4) & 0);

effect(mmap)
fn lit_h_pbin(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 98) + buf_set_byte(b, 1, 117) + buf_set_byte(b, 2, 105) + buf_set_byte(b, 3, 108)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 100) + buf_set_byte(b, 5, 95) + buf_set_byte(b, 6, 103) + buf_set_byte(b, 7, 115)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 95) + buf_set_byte(b, 9, 115) + buf_set_byte(b, 10, 121) + buf_set_byte(b, 11, 109)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 98) + buf_set_byte(b, 13, 111) + buf_set_byte(b, 14, 108) + buf_set_byte(b, 15, 95)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 112) + buf_set_byte(b, 17, 97) + buf_set_byte(b, 18, 116) + buf_set_byte(b, 19, 99)) & 0 in
  let _k5 = (buf_set_byte(b, 20, 104) + buf_set_byte(b, 21, 95) + buf_set_byte(b, 22, 99) + buf_set_byte(b, 23, 111)) & 0 in
  let _k6 = (buf_set_byte(b, 24, 114) + buf_set_byte(b, 25, 101) + buf_set_byte(b, 26, 0)) & 0 in
  26 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5 + _k6) & 0);

effect(mmap)
fn lit_e_dedup_rej(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 69) + buf_set_byte(b, 1, 95) + buf_set_byte(b, 2, 68) + buf_set_byte(b, 3, 69)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 68) + buf_set_byte(b, 5, 85) + buf_set_byte(b, 6, 80) + buf_set_byte(b, 7, 95)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 82) + buf_set_byte(b, 9, 69) + buf_set_byte(b, 10, 74) + buf_set_byte(b, 11, 69)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 67) + buf_set_byte(b, 13, 84) + buf_set_byte(b, 14, 69) + buf_set_byte(b, 15, 68)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 0)) & 0 in
  16 + ((_k0 + _k1 + _k2 + _k3 + _k4) & 0);

effect(mmap)
fn lit_h_dedup_rej(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 114) + buf_set_byte(b, 1, 117) + buf_set_byte(b, 2, 110) + buf_set_byte(b, 3, 95)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 103) + buf_set_byte(b, 5, 115) + buf_set_byte(b, 6, 95) + buf_set_byte(b, 7, 100)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 101) + buf_set_byte(b, 9, 100) + buf_set_byte(b, 10, 117) + buf_set_byte(b, 11, 112)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 95) + buf_set_byte(b, 13, 97) + buf_set_byte(b, 14, 117) + buf_set_byte(b, 15, 116)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 111) + buf_set_byte(b, 17, 102) + buf_set_byte(b, 18, 105) + buf_set_byte(b, 19, 120)) & 0 in
  let _k5 = (buf_set_byte(b, 20, 0)) & 0 in
  20 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5) & 0);

effect(mmap)
fn lit_u_query(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 85) + buf_set_byte(b, 1, 115) + buf_set_byte(b, 2, 97) + buf_set_byte(b, 3, 103)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 101) + buf_set_byte(b, 5, 58) + buf_set_byte(b, 6, 32) + buf_set_byte(b, 7, 103)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 115) + buf_set_byte(b, 9, 95) + buf_set_byte(b, 10, 100) + buf_set_byte(b, 11, 114)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 105) + buf_set_byte(b, 13, 118) + buf_set_byte(b, 14, 101) + buf_set_byte(b, 15, 114)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 95) + buf_set_byte(b, 17, 112) + buf_set_byte(b, 18, 51) + buf_set_byte(b, 19, 46)) & 0 in
  let _k5 = (buf_set_byte(b, 20, 101) + buf_set_byte(b, 21, 108) + buf_set_byte(b, 22, 102) + buf_set_byte(b, 23, 32)) & 0 in
  let _k6 = (buf_set_byte(b, 24, 113) + buf_set_byte(b, 25, 117) + buf_set_byte(b, 26, 101) + buf_set_byte(b, 27, 114)) & 0 in
  let _k7 = (buf_set_byte(b, 28, 121) + buf_set_byte(b, 29, 32) + buf_set_byte(b, 30, 60) + buf_set_byte(b, 31, 102)) & 0 in
  let _k8 = (buf_set_byte(b, 32, 105) + buf_set_byte(b, 33, 108) + buf_set_byte(b, 34, 101) + buf_set_byte(b, 35, 46)) & 0 in
  let _k9 = (buf_set_byte(b, 36, 103) + buf_set_byte(b, 37, 115) + buf_set_byte(b, 38, 62) + buf_set_byte(b, 39, 32)) & 0 in
  let _k10 = (buf_set_byte(b, 40, 60) + buf_set_byte(b, 41, 115) + buf_set_byte(b, 42, 121) + buf_set_byte(b, 43, 109)) & 0 in
  let _k11 = (buf_set_byte(b, 44, 98) + buf_set_byte(b, 45, 111) + buf_set_byte(b, 46, 108) + buf_set_byte(b, 47, 62)) & 0 in
  let _k12 = (buf_set_byte(b, 48, 10) + buf_set_byte(b, 49, 0)) & 0 in
  49 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5 + _k6 + _k7 + _k8 + _k9 + _k10 + _k11 + _k12) & 0);

effect(mmap)
fn lit_u_patch(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 85) + buf_set_byte(b, 1, 115) + buf_set_byte(b, 2, 97) + buf_set_byte(b, 3, 103)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 101) + buf_set_byte(b, 5, 58) + buf_set_byte(b, 6, 32) + buf_set_byte(b, 7, 103)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 115) + buf_set_byte(b, 9, 95) + buf_set_byte(b, 10, 100) + buf_set_byte(b, 11, 114)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 105) + buf_set_byte(b, 13, 118) + buf_set_byte(b, 14, 101) + buf_set_byte(b, 15, 114)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 95) + buf_set_byte(b, 17, 112) + buf_set_byte(b, 18, 51) + buf_set_byte(b, 19, 46)) & 0 in
  let _k5 = (buf_set_byte(b, 20, 101) + buf_set_byte(b, 21, 108) + buf_set_byte(b, 22, 102) + buf_set_byte(b, 23, 32)) & 0 in
  let _k6 = (buf_set_byte(b, 24, 112) + buf_set_byte(b, 25, 97) + buf_set_byte(b, 26, 116) + buf_set_byte(b, 27, 99)) & 0 in
  let _k7 = (buf_set_byte(b, 28, 104) + buf_set_byte(b, 29, 32) + buf_set_byte(b, 30, 60) + buf_set_byte(b, 31, 102)) & 0 in
  let _k8 = (buf_set_byte(b, 32, 105) + buf_set_byte(b, 33, 108) + buf_set_byte(b, 34, 101) + buf_set_byte(b, 35, 46)) & 0 in
  let _k9 = (buf_set_byte(b, 36, 103) + buf_set_byte(b, 37, 115) + buf_set_byte(b, 38, 62) + buf_set_byte(b, 39, 32)) & 0 in
  let _k10 = (buf_set_byte(b, 40, 60) + buf_set_byte(b, 41, 115) + buf_set_byte(b, 42, 121) + buf_set_byte(b, 43, 109)) & 0 in
  let _k11 = (buf_set_byte(b, 44, 98) + buf_set_byte(b, 45, 111) + buf_set_byte(b, 46, 108) + buf_set_byte(b, 47, 62)) & 0 in
  let _k12 = (buf_set_byte(b, 48, 32) + buf_set_byte(b, 49, 60) + buf_set_byte(b, 50, 101) + buf_set_byte(b, 51, 120)) & 0 in
  let _k13 = (buf_set_byte(b, 52, 112) + buf_set_byte(b, 53, 101) + buf_set_byte(b, 54, 99) + buf_set_byte(b, 55, 116)) & 0 in
  let _k14 = (buf_set_byte(b, 56, 95) + buf_set_byte(b, 57, 115) + buf_set_byte(b, 58, 104) + buf_set_byte(b, 59, 97)) & 0 in
  let _k15 = (buf_set_byte(b, 60, 50) + buf_set_byte(b, 61, 53) + buf_set_byte(b, 62, 54) + buf_set_byte(b, 63, 62)) & 0 in
  let _k16 = (buf_set_byte(b, 64, 32) + buf_set_byte(b, 65, 60) + buf_set_byte(b, 66, 114) + buf_set_byte(b, 67, 101)) & 0 in
  let _k17 = (buf_set_byte(b, 68, 112) + buf_set_byte(b, 69, 108) + buf_set_byte(b, 70, 46) + buf_set_byte(b, 71, 103)) & 0 in
  let _k18 = (buf_set_byte(b, 72, 115) + buf_set_byte(b, 73, 62) + buf_set_byte(b, 74, 32) + buf_set_byte(b, 75, 91)) & 0 in
  let _k19 = (buf_set_byte(b, 76, 45) + buf_set_byte(b, 77, 45) + buf_set_byte(b, 78, 111) + buf_set_byte(b, 79, 117)) & 0 in
  let _k20 = (buf_set_byte(b, 80, 116) + buf_set_byte(b, 81, 32) + buf_set_byte(b, 82, 60) + buf_set_byte(b, 83, 111)) & 0 in
  let _k21 = (buf_set_byte(b, 84, 117) + buf_set_byte(b, 85, 116) + buf_set_byte(b, 86, 46) + buf_set_byte(b, 87, 101)) & 0 in
  let _k22 = (buf_set_byte(b, 88, 108) + buf_set_byte(b, 89, 102) + buf_set_byte(b, 90, 62) + buf_set_byte(b, 91, 93)) & 0 in
  let _k23 = (buf_set_byte(b, 92, 32) + buf_set_byte(b, 93, 91) + buf_set_byte(b, 94, 102) + buf_set_byte(b, 95, 108)) & 0 in
  let _k24 = (buf_set_byte(b, 96, 97) + buf_set_byte(b, 97, 103) + buf_set_byte(b, 98, 115) + buf_set_byte(b, 99, 46)) & 0 in
  let _k25 = (buf_set_byte(b, 100, 46) + buf_set_byte(b, 101, 46) + buf_set_byte(b, 102, 93) + buf_set_byte(b, 103, 10)) & 0 in
  let _k26 = (buf_set_byte(b, 104, 0)) & 0 in
  104 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5 + _k6 + _k7 + _k8 + _k9 + _k10 + _k11 + _k12 + _k13 + _k14 + _k15 + _k16 + _k17 + _k18 + _k19 + _k20 + _k21 + _k22 + _k23 + _k24 + _k25 + _k26) & 0);

effect(mmap)
fn lit_u_build(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 85) + buf_set_byte(b, 1, 115) + buf_set_byte(b, 2, 97) + buf_set_byte(b, 3, 103)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 101) + buf_set_byte(b, 5, 58) + buf_set_byte(b, 6, 32) + buf_set_byte(b, 7, 103)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 115) + buf_set_byte(b, 9, 95) + buf_set_byte(b, 10, 100) + buf_set_byte(b, 11, 114)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 105) + buf_set_byte(b, 13, 118) + buf_set_byte(b, 14, 101) + buf_set_byte(b, 15, 114)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 95) + buf_set_byte(b, 17, 112) + buf_set_byte(b, 18, 51) + buf_set_byte(b, 19, 46)) & 0 in
  let _k5 = (buf_set_byte(b, 20, 101) + buf_set_byte(b, 21, 108) + buf_set_byte(b, 22, 102) + buf_set_byte(b, 23, 32)) & 0 in
  let _k6 = (buf_set_byte(b, 24, 98) + buf_set_byte(b, 25, 117) + buf_set_byte(b, 26, 105) + buf_set_byte(b, 27, 108)) & 0 in
  let _k7 = (buf_set_byte(b, 28, 100) + buf_set_byte(b, 29, 32) + buf_set_byte(b, 30, 60) + buf_set_byte(b, 31, 115)) & 0 in
  let _k8 = (buf_set_byte(b, 32, 114) + buf_set_byte(b, 33, 99) + buf_set_byte(b, 34, 46) + buf_set_byte(b, 35, 103)) & 0 in
  let _k9 = (buf_set_byte(b, 36, 115) + buf_set_byte(b, 37, 62) + buf_set_byte(b, 38, 32) + buf_set_byte(b, 39, 60)) & 0 in
  let _k10 = (buf_set_byte(b, 40, 111) + buf_set_byte(b, 41, 117) + buf_set_byte(b, 42, 116) + buf_set_byte(b, 43, 46)) & 0 in
  let _k11 = (buf_set_byte(b, 44, 101) + buf_set_byte(b, 45, 108) + buf_set_byte(b, 46, 102) + buf_set_byte(b, 47, 62)) & 0 in
  let _k12 = (buf_set_byte(b, 48, 32) + buf_set_byte(b, 49, 91) + buf_set_byte(b, 50, 102) + buf_set_byte(b, 51, 108)) & 0 in
  let _k13 = (buf_set_byte(b, 52, 97) + buf_set_byte(b, 53, 103) + buf_set_byte(b, 54, 115) + buf_set_byte(b, 55, 46)) & 0 in
  let _k14 = (buf_set_byte(b, 56, 46) + buf_set_byte(b, 57, 46) + buf_set_byte(b, 58, 93) + buf_set_byte(b, 59, 10)) & 0 in
  let _k15 = (buf_set_byte(b, 60, 0)) & 0 in
  60 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5 + _k6 + _k7 + _k8 + _k9 + _k10 + _k11 + _k12 + _k13 + _k14 + _k15) & 0);

effect(mmap)
fn lit_u_runtest(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 85) + buf_set_byte(b, 1, 115) + buf_set_byte(b, 2, 97) + buf_set_byte(b, 3, 103)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 101) + buf_set_byte(b, 5, 58) + buf_set_byte(b, 6, 32) + buf_set_byte(b, 7, 103)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 115) + buf_set_byte(b, 9, 95) + buf_set_byte(b, 10, 100) + buf_set_byte(b, 11, 114)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 105) + buf_set_byte(b, 13, 118) + buf_set_byte(b, 14, 101) + buf_set_byte(b, 15, 114)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 95) + buf_set_byte(b, 17, 112) + buf_set_byte(b, 18, 51) + buf_set_byte(b, 19, 46)) & 0 in
  let _k5 = (buf_set_byte(b, 20, 101) + buf_set_byte(b, 21, 108) + buf_set_byte(b, 22, 102) + buf_set_byte(b, 23, 32)) & 0 in
  let _k6 = (buf_set_byte(b, 24, 114) + buf_set_byte(b, 25, 117) + buf_set_byte(b, 26, 110) + buf_set_byte(b, 27, 124)) & 0 in
  let _k7 = (buf_set_byte(b, 28, 116) + buf_set_byte(b, 29, 101) + buf_set_byte(b, 30, 115) + buf_set_byte(b, 31, 116)) & 0 in
  let _k8 = (buf_set_byte(b, 32, 32) + buf_set_byte(b, 33, 60) + buf_set_byte(b, 34, 115) + buf_set_byte(b, 35, 114)) & 0 in
  let _k9 = (buf_set_byte(b, 36, 99) + buf_set_byte(b, 37, 46) + buf_set_byte(b, 38, 103) + buf_set_byte(b, 39, 115)) & 0 in
  let _k10 = (buf_set_byte(b, 40, 62) + buf_set_byte(b, 41, 32) + buf_set_byte(b, 42, 91) + buf_set_byte(b, 43, 102)) & 0 in
  let _k11 = (buf_set_byte(b, 44, 108) + buf_set_byte(b, 45, 97) + buf_set_byte(b, 46, 103) + buf_set_byte(b, 47, 115)) & 0 in
  let _k12 = (buf_set_byte(b, 48, 46) + buf_set_byte(b, 49, 46) + buf_set_byte(b, 50, 46) + buf_set_byte(b, 51, 93)) & 0 in
  let _k13 = (buf_set_byte(b, 52, 10) + buf_set_byte(b, 53, 0)) & 0 in
  53 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5 + _k6 + _k7 + _k8 + _k9 + _k10 + _k11 + _k12 + _k13) & 0);

effect(mmap)
fn lit_unk_pfx(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 69) + buf_set_byte(b, 1, 82) + buf_set_byte(b, 2, 82) + buf_set_byte(b, 3, 58)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 32) + buf_set_byte(b, 5, 117) + buf_set_byte(b, 6, 110) + buf_set_byte(b, 7, 107)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 110) + buf_set_byte(b, 9, 111) + buf_set_byte(b, 10, 119) + buf_set_byte(b, 11, 110)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 32) + buf_set_byte(b, 13, 102) + buf_set_byte(b, 14, 108) + buf_set_byte(b, 15, 97)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 103) + buf_set_byte(b, 17, 58) + buf_set_byte(b, 18, 32) + buf_set_byte(b, 19, 0)) & 0 in
  19 + ((_k0 + _k1 + _k2 + _k3 + _k4) & 0);

effect(mmap)
fn lit_unk_sfx(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 32) + buf_set_byte(b, 1, 40) + buf_set_byte(b, 2, 116) + buf_set_byte(b, 3, 114)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 121) + buf_set_byte(b, 5, 32) + buf_set_byte(b, 6, 45) + buf_set_byte(b, 7, 45)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 104) + buf_set_byte(b, 9, 101) + buf_set_byte(b, 10, 108) + buf_set_byte(b, 11, 112)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 41) + buf_set_byte(b, 13, 10) + buf_set_byte(b, 14, 0)) & 0 in
  14 + ((_k0 + _k1 + _k2 + _k3) & 0);

effect(mmap)
fn lit_version(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 103) + buf_set_byte(b, 1, 115) + buf_set_byte(b, 2, 95) + buf_set_byte(b, 3, 100)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 114) + buf_set_byte(b, 5, 105) + buf_set_byte(b, 6, 118) + buf_set_byte(b, 7, 101)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 114) + buf_set_byte(b, 9, 95) + buf_set_byte(b, 10, 112) + buf_set_byte(b, 11, 51)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 32) + buf_set_byte(b, 13, 118) + buf_set_byte(b, 14, 55) + buf_set_byte(b, 15, 32)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 40) + buf_set_byte(b, 17, 122) + buf_set_byte(b, 18, 101) + buf_set_byte(b, 19, 114)) & 0 in
  let _k5 = (buf_set_byte(b, 20, 111) + buf_set_byte(b, 21, 45) + buf_set_byte(b, 22, 108) + buf_set_byte(b, 23, 105)) & 0 in
  let _k6 = (buf_set_byte(b, 24, 98) + buf_set_byte(b, 25, 99) + buf_set_byte(b, 26, 32) + buf_set_byte(b, 27, 115)) & 0 in
  let _k7 = (buf_set_byte(b, 28, 121) + buf_set_byte(b, 29, 109) + buf_set_byte(b, 30, 103) + buf_set_byte(b, 31, 114)) & 0 in
  let _k8 = (buf_set_byte(b, 32, 97) + buf_set_byte(b, 33, 112) + buf_set_byte(b, 34, 104) + buf_set_byte(b, 35, 32)) & 0 in
  let _k9 = (buf_set_byte(b, 36, 113) + buf_set_byte(b, 37, 117) + buf_set_byte(b, 38, 101) + buf_set_byte(b, 39, 114)) & 0 in
  let _k10 = (buf_set_byte(b, 40, 121) + buf_set_byte(b, 41, 47) + buf_set_byte(b, 42, 112) + buf_set_byte(b, 43, 97)) & 0 in
  let _k11 = (buf_set_byte(b, 44, 116) + buf_set_byte(b, 45, 99) + buf_set_byte(b, 46, 104) + buf_set_byte(b, 47, 47)) & 0 in
  let _k12 = (buf_set_byte(b, 48, 100) + buf_set_byte(b, 49, 101) + buf_set_byte(b, 50, 100) + buf_set_byte(b, 51, 117)) & 0 in
  let _k13 = (buf_set_byte(b, 52, 112) + buf_set_byte(b, 53, 32) + buf_set_byte(b, 54, 43) + buf_set_byte(b, 55, 32)) & 0 in
  let _k14 = (buf_set_byte(b, 56, 99) + buf_set_byte(b, 57, 97) + buf_set_byte(b, 58, 99) + buf_set_byte(b, 59, 104)) & 0 in
  let _k15 = (buf_set_byte(b, 60, 101) + buf_set_byte(b, 61, 100) + buf_set_byte(b, 62, 32) + buf_set_byte(b, 63, 105)) & 0 in
  let _k16 = (buf_set_byte(b, 64, 109) + buf_set_byte(b, 65, 112) + buf_set_byte(b, 66, 111) + buf_set_byte(b, 67, 114)) & 0 in
  let _k17 = (buf_set_byte(b, 68, 116) + buf_set_byte(b, 69, 32) + buf_set_byte(b, 70, 115) + buf_set_byte(b, 71, 116)) & 0 in
  let _k18 = (buf_set_byte(b, 72, 100) + buf_set_byte(b, 73, 32) + buf_set_byte(b, 74, 98) + buf_set_byte(b, 75, 117)) & 0 in
  let _k19 = (buf_set_byte(b, 76, 105) + buf_set_byte(b, 77, 108) + buf_set_byte(b, 78, 100) + buf_set_byte(b, 79, 47)) & 0 in
  let _k20 = (buf_set_byte(b, 80, 114) + buf_set_byte(b, 81, 117) + buf_set_byte(b, 82, 110) + buf_set_byte(b, 83, 47)) & 0 in
  let _k21 = (buf_set_byte(b, 84, 116) + buf_set_byte(b, 85, 101) + buf_set_byte(b, 86, 115) + buf_set_byte(b, 87, 116)) & 0 in
  let _k22 = (buf_set_byte(b, 88, 41) + buf_set_byte(b, 89, 10) + buf_set_byte(b, 90, 0)) & 0 in
  90 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5 + _k6 + _k7 + _k8 + _k9 + _k10 + _k11 + _k12 + _k13 + _k14 + _k15 + _k16 + _k17 + _k18 + _k19 + _k20 + _k21 + _k22) & 0);

effect(mmap)
fn lit_help_c0(b:int) -> int =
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
  let _k22 = (buf_set_byte(b, 88, 45) + buf_set_byte(b, 89, 45) + buf_set_byte(b, 90, 100) + buf_set_byte(b, 91, 111)) & 0 in
  let _k23 = (buf_set_byte(b, 92, 99) + buf_set_byte(b, 93, 116) + buf_set_byte(b, 94, 111) + buf_set_byte(b, 95, 114)) & 0 in
  let _k24 = (buf_set_byte(b, 96, 32) + buf_set_byte(b, 97, 91) + buf_set_byte(b, 98, 114) + buf_set_byte(b, 99, 111)) & 0 in
  let _k25 = (buf_set_byte(b, 100, 111) + buf_set_byte(b, 101, 116) + buf_set_byte(b, 102, 93) + buf_set_byte(b, 103, 10)) & 0 in
  let _k26 = (buf_set_byte(b, 104, 32) + buf_set_byte(b, 105, 32) + buf_set_byte(b, 106, 32) + buf_set_byte(b, 107, 32)) & 0 in
  let _k27 = (buf_set_byte(b, 108, 32) + buf_set_byte(b, 109, 32) + buf_set_byte(b, 110, 32) + buf_set_byte(b, 111, 103)) & 0 in
  let _k28 = (buf_set_byte(b, 112, 115) + buf_set_byte(b, 113, 95) + buf_set_byte(b, 114, 100) + buf_set_byte(b, 115, 114)) & 0 in
  let _k29 = (buf_set_byte(b, 116, 105) + buf_set_byte(b, 117, 118) + buf_set_byte(b, 118, 101) + buf_set_byte(b, 119, 114)) & 0 in
  120 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5 + _k6 + _k7 + _k8 + _k9 + _k10 + _k11 + _k12 + _k13 + _k14 + _k15 + _k16 + _k17 + _k18 + _k19 + _k20 + _k21 + _k22 + _k23 + _k24 + _k25 + _k26 + _k27 + _k28 + _k29) & 0);

effect(mmap)
fn lit_help_c1(b:int) -> int =
  let _k0 = (buf_set_byte(b, 120, 95) + buf_set_byte(b, 121, 112) + buf_set_byte(b, 122, 51) + buf_set_byte(b, 123, 46)) & 0 in
  let _k1 = (buf_set_byte(b, 124, 101) + buf_set_byte(b, 125, 108) + buf_set_byte(b, 126, 102) + buf_set_byte(b, 127, 32)) & 0 in
  let _k2 = (buf_set_byte(b, 128, 45) + buf_set_byte(b, 129, 45) + buf_set_byte(b, 130, 98) + buf_set_byte(b, 131, 111)) & 0 in
  let _k3 = (buf_set_byte(b, 132, 111) + buf_set_byte(b, 133, 116) + buf_set_byte(b, 134, 115) + buf_set_byte(b, 135, 116)) & 0 in
  let _k4 = (buf_set_byte(b, 136, 114) + buf_set_byte(b, 137, 97) + buf_set_byte(b, 138, 112) + buf_set_byte(b, 139, 32)) & 0 in
  let _k5 = (buf_set_byte(b, 140, 91) + buf_set_byte(b, 141, 115) + buf_set_byte(b, 142, 101) + buf_set_byte(b, 143, 101)) & 0 in
  let _k6 = (buf_set_byte(b, 144, 100) + buf_set_byte(b, 145, 95) + buf_set_byte(b, 146, 103) + buf_set_byte(b, 147, 101)) & 0 in
  let _k7 = (buf_set_byte(b, 148, 110) + buf_set_byte(b, 149, 95) + buf_set_byte(b, 150, 100) + buf_set_byte(b, 151, 105)) & 0 in
  let _k8 = (buf_set_byte(b, 152, 114) + buf_set_byte(b, 153, 93) + buf_set_byte(b, 154, 10) + buf_set_byte(b, 155, 32)) & 0 in
  let _k9 = (buf_set_byte(b, 156, 32) + buf_set_byte(b, 157, 32) + buf_set_byte(b, 158, 32) + buf_set_byte(b, 159, 32)) & 0 in
  let _k10 = (buf_set_byte(b, 160, 32) + buf_set_byte(b, 161, 32) + buf_set_byte(b, 162, 103) + buf_set_byte(b, 163, 115)) & 0 in
  let _k11 = (buf_set_byte(b, 164, 95) + buf_set_byte(b, 165, 100) + buf_set_byte(b, 166, 114) + buf_set_byte(b, 167, 105)) & 0 in
  let _k12 = (buf_set_byte(b, 168, 118) + buf_set_byte(b, 169, 101) + buf_set_byte(b, 170, 114) + buf_set_byte(b, 171, 95)) & 0 in
  let _k13 = (buf_set_byte(b, 172, 112) + buf_set_byte(b, 173, 51) + buf_set_byte(b, 174, 46) + buf_set_byte(b, 175, 101)) & 0 in
  let _k14 = (buf_set_byte(b, 176, 108) + buf_set_byte(b, 177, 102) + buf_set_byte(b, 178, 32) + buf_set_byte(b, 179, 45)) & 0 in
  let _k15 = (buf_set_byte(b, 180, 45) + buf_set_byte(b, 181, 108) + buf_set_byte(b, 182, 105) + buf_set_byte(b, 183, 115)) & 0 in
  let _k16 = (buf_set_byte(b, 184, 116) + buf_set_byte(b, 185, 45) + buf_set_byte(b, 186, 100) + buf_set_byte(b, 187, 101)) & 0 in
  let _k17 = (buf_set_byte(b, 188, 112) + buf_set_byte(b, 189, 115) + buf_set_byte(b, 190, 32) + buf_set_byte(b, 191, 60)) & 0 in
  let _k18 = (buf_set_byte(b, 192, 115) + buf_set_byte(b, 193, 114) + buf_set_byte(b, 194, 99) + buf_set_byte(b, 195, 46)) & 0 in
  let _k19 = (buf_set_byte(b, 196, 103) + buf_set_byte(b, 197, 115) + buf_set_byte(b, 198, 62) + buf_set_byte(b, 199, 10)) & 0 in
  let _k20 = (buf_set_byte(b, 200, 32) + buf_set_byte(b, 201, 32) + buf_set_byte(b, 202, 32) + buf_set_byte(b, 203, 32)) & 0 in
  let _k21 = (buf_set_byte(b, 204, 32) + buf_set_byte(b, 205, 32) + buf_set_byte(b, 206, 32) + buf_set_byte(b, 207, 103)) & 0 in
  let _k22 = (buf_set_byte(b, 208, 115) + buf_set_byte(b, 209, 95) + buf_set_byte(b, 210, 100) + buf_set_byte(b, 211, 114)) & 0 in
  let _k23 = (buf_set_byte(b, 212, 105) + buf_set_byte(b, 213, 118) + buf_set_byte(b, 214, 101) + buf_set_byte(b, 215, 114)) & 0 in
  let _k24 = (buf_set_byte(b, 216, 95) + buf_set_byte(b, 217, 112) + buf_set_byte(b, 218, 51) + buf_set_byte(b, 219, 46)) & 0 in
  let _k25 = (buf_set_byte(b, 220, 101) + buf_set_byte(b, 221, 108) + buf_set_byte(b, 222, 102) + buf_set_byte(b, 223, 32)) & 0 in
  let _k26 = (buf_set_byte(b, 224, 45) + buf_set_byte(b, 225, 45) + buf_set_byte(b, 226, 99) + buf_set_byte(b, 227, 111)) & 0 in
  let _k27 = (buf_set_byte(b, 228, 109) + buf_set_byte(b, 229, 112) + buf_set_byte(b, 230, 105) + buf_set_byte(b, 231, 108)) & 0 in
  let _k28 = (buf_set_byte(b, 232, 101) + buf_set_byte(b, 233, 32) + buf_set_byte(b, 234, 60) + buf_set_byte(b, 235, 115)) & 0 in
  let _k29 = (buf_set_byte(b, 236, 114) + buf_set_byte(b, 237, 99) + buf_set_byte(b, 238, 46) + buf_set_byte(b, 239, 103)) & 0 in
  120 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5 + _k6 + _k7 + _k8 + _k9 + _k10 + _k11 + _k12 + _k13 + _k14 + _k15 + _k16 + _k17 + _k18 + _k19 + _k20 + _k21 + _k22 + _k23 + _k24 + _k25 + _k26 + _k27 + _k28 + _k29) & 0);

effect(mmap)
fn lit_help_c2(b:int) -> int =
  let _k0 = (buf_set_byte(b, 240, 115) + buf_set_byte(b, 241, 62) + buf_set_byte(b, 242, 32) + buf_set_byte(b, 243, 60)) & 0 in
  let _k1 = (buf_set_byte(b, 244, 111) + buf_set_byte(b, 245, 117) + buf_set_byte(b, 246, 116) + buf_set_byte(b, 247, 46)) & 0 in
  let _k2 = (buf_set_byte(b, 248, 101) + buf_set_byte(b, 249, 108) + buf_set_byte(b, 250, 102) + buf_set_byte(b, 251, 62)) & 0 in
  let _k3 = (buf_set_byte(b, 252, 32) + buf_set_byte(b, 253, 91) + buf_set_byte(b, 254, 102) + buf_set_byte(b, 255, 108)) & 0 in
  let _k4 = (buf_set_byte(b, 256, 97) + buf_set_byte(b, 257, 103) + buf_set_byte(b, 258, 115) + buf_set_byte(b, 259, 46)) & 0 in
  let _k5 = (buf_set_byte(b, 260, 46) + buf_set_byte(b, 261, 46) + buf_set_byte(b, 262, 93) + buf_set_byte(b, 263, 10)) & 0 in
  let _k6 = (buf_set_byte(b, 264, 32) + buf_set_byte(b, 265, 32) + buf_set_byte(b, 266, 32) + buf_set_byte(b, 267, 32)) & 0 in
  let _k7 = (buf_set_byte(b, 268, 32) + buf_set_byte(b, 269, 32) + buf_set_byte(b, 270, 32) + buf_set_byte(b, 271, 103)) & 0 in
  let _k8 = (buf_set_byte(b, 272, 115) + buf_set_byte(b, 273, 95) + buf_set_byte(b, 274, 100) + buf_set_byte(b, 275, 114)) & 0 in
  let _k9 = (buf_set_byte(b, 276, 105) + buf_set_byte(b, 277, 118) + buf_set_byte(b, 278, 101) + buf_set_byte(b, 279, 114)) & 0 in
  let _k10 = (buf_set_byte(b, 280, 95) + buf_set_byte(b, 281, 112) + buf_set_byte(b, 282, 51) + buf_set_byte(b, 283, 46)) & 0 in
  let _k11 = (buf_set_byte(b, 284, 101) + buf_set_byte(b, 285, 108) + buf_set_byte(b, 286, 102) + buf_set_byte(b, 287, 32)) & 0 in
  let _k12 = (buf_set_byte(b, 288, 45) + buf_set_byte(b, 289, 45) + buf_set_byte(b, 290, 100) + buf_set_byte(b, 291, 101)) & 0 in
  let _k13 = (buf_set_byte(b, 292, 116) + buf_set_byte(b, 293, 45) + buf_set_byte(b, 294, 99) + buf_set_byte(b, 295, 111)) & 0 in
  let _k14 = (buf_set_byte(b, 296, 109) + buf_set_byte(b, 297, 112) + buf_set_byte(b, 298, 105) + buf_set_byte(b, 299, 108)) & 0 in
  let _k15 = (buf_set_byte(b, 300, 101) + buf_set_byte(b, 301, 32) + buf_set_byte(b, 302, 60) + buf_set_byte(b, 303, 115)) & 0 in
  let _k16 = (buf_set_byte(b, 304, 114) + buf_set_byte(b, 305, 99) + buf_set_byte(b, 306, 46) + buf_set_byte(b, 307, 103)) & 0 in
  let _k17 = (buf_set_byte(b, 308, 115) + buf_set_byte(b, 309, 62) + buf_set_byte(b, 310, 32) + buf_set_byte(b, 311, 60)) & 0 in
  let _k18 = (buf_set_byte(b, 312, 111) + buf_set_byte(b, 313, 117) + buf_set_byte(b, 314, 116) + buf_set_byte(b, 315, 46)) & 0 in
  let _k19 = (buf_set_byte(b, 316, 101) + buf_set_byte(b, 317, 108) + buf_set_byte(b, 318, 102) + buf_set_byte(b, 319, 62)) & 0 in
  let _k20 = (buf_set_byte(b, 320, 32) + buf_set_byte(b, 321, 91) + buf_set_byte(b, 322, 102) + buf_set_byte(b, 323, 108)) & 0 in
  let _k21 = (buf_set_byte(b, 324, 97) + buf_set_byte(b, 325, 103) + buf_set_byte(b, 326, 115) + buf_set_byte(b, 327, 46)) & 0 in
  let _k22 = (buf_set_byte(b, 328, 46) + buf_set_byte(b, 329, 46) + buf_set_byte(b, 330, 93) + buf_set_byte(b, 331, 10)) & 0 in
  let _k23 = (buf_set_byte(b, 332, 32) + buf_set_byte(b, 333, 32) + buf_set_byte(b, 334, 32) + buf_set_byte(b, 335, 32)) & 0 in
  let _k24 = (buf_set_byte(b, 336, 32) + buf_set_byte(b, 337, 32) + buf_set_byte(b, 338, 32) + buf_set_byte(b, 339, 103)) & 0 in
  let _k25 = (buf_set_byte(b, 340, 115) + buf_set_byte(b, 341, 95) + buf_set_byte(b, 342, 100) + buf_set_byte(b, 343, 114)) & 0 in
  let _k26 = (buf_set_byte(b, 344, 105) + buf_set_byte(b, 345, 118) + buf_set_byte(b, 346, 101) + buf_set_byte(b, 347, 114)) & 0 in
  let _k27 = (buf_set_byte(b, 348, 95) + buf_set_byte(b, 349, 112) + buf_set_byte(b, 350, 51) + buf_set_byte(b, 351, 46)) & 0 in
  let _k28 = (buf_set_byte(b, 352, 101) + buf_set_byte(b, 353, 108) + buf_set_byte(b, 354, 102) + buf_set_byte(b, 355, 32)) & 0 in
  let _k29 = (buf_set_byte(b, 356, 98) + buf_set_byte(b, 357, 117) + buf_set_byte(b, 358, 105) + buf_set_byte(b, 359, 108)) & 0 in
  120 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5 + _k6 + _k7 + _k8 + _k9 + _k10 + _k11 + _k12 + _k13 + _k14 + _k15 + _k16 + _k17 + _k18 + _k19 + _k20 + _k21 + _k22 + _k23 + _k24 + _k25 + _k26 + _k27 + _k28 + _k29) & 0);

effect(mmap)
fn lit_help_c3(b:int) -> int =
  let _k0 = (buf_set_byte(b, 360, 100) + buf_set_byte(b, 361, 32) + buf_set_byte(b, 362, 60) + buf_set_byte(b, 363, 115)) & 0 in
  let _k1 = (buf_set_byte(b, 364, 114) + buf_set_byte(b, 365, 99) + buf_set_byte(b, 366, 46) + buf_set_byte(b, 367, 103)) & 0 in
  let _k2 = (buf_set_byte(b, 368, 115) + buf_set_byte(b, 369, 62) + buf_set_byte(b, 370, 32) + buf_set_byte(b, 371, 60)) & 0 in
  let _k3 = (buf_set_byte(b, 372, 111) + buf_set_byte(b, 373, 117) + buf_set_byte(b, 374, 116) + buf_set_byte(b, 375, 46)) & 0 in
  let _k4 = (buf_set_byte(b, 376, 101) + buf_set_byte(b, 377, 108) + buf_set_byte(b, 378, 102) + buf_set_byte(b, 379, 62)) & 0 in
  let _k5 = (buf_set_byte(b, 380, 32) + buf_set_byte(b, 381, 91) + buf_set_byte(b, 382, 102) + buf_set_byte(b, 383, 108)) & 0 in
  let _k6 = (buf_set_byte(b, 384, 97) + buf_set_byte(b, 385, 103) + buf_set_byte(b, 386, 115) + buf_set_byte(b, 387, 46)) & 0 in
  let _k7 = (buf_set_byte(b, 388, 46) + buf_set_byte(b, 389, 46) + buf_set_byte(b, 390, 93) + buf_set_byte(b, 391, 10)) & 0 in
  let _k8 = (buf_set_byte(b, 392, 32) + buf_set_byte(b, 393, 32) + buf_set_byte(b, 394, 32) + buf_set_byte(b, 395, 32)) & 0 in
  let _k9 = (buf_set_byte(b, 396, 32) + buf_set_byte(b, 397, 32) + buf_set_byte(b, 398, 32) + buf_set_byte(b, 399, 103)) & 0 in
  let _k10 = (buf_set_byte(b, 400, 115) + buf_set_byte(b, 401, 95) + buf_set_byte(b, 402, 100) + buf_set_byte(b, 403, 114)) & 0 in
  let _k11 = (buf_set_byte(b, 404, 105) + buf_set_byte(b, 405, 118) + buf_set_byte(b, 406, 101) + buf_set_byte(b, 407, 114)) & 0 in
  let _k12 = (buf_set_byte(b, 408, 95) + buf_set_byte(b, 409, 112) + buf_set_byte(b, 410, 51) + buf_set_byte(b, 411, 46)) & 0 in
  let _k13 = (buf_set_byte(b, 412, 101) + buf_set_byte(b, 413, 108) + buf_set_byte(b, 414, 102) + buf_set_byte(b, 415, 32)) & 0 in
  let _k14 = (buf_set_byte(b, 416, 114) + buf_set_byte(b, 417, 117) + buf_set_byte(b, 418, 110) + buf_set_byte(b, 419, 32)) & 0 in
  let _k15 = (buf_set_byte(b, 420, 60) + buf_set_byte(b, 421, 115) + buf_set_byte(b, 422, 114) + buf_set_byte(b, 423, 99)) & 0 in
  let _k16 = (buf_set_byte(b, 424, 46) + buf_set_byte(b, 425, 103) + buf_set_byte(b, 426, 115) + buf_set_byte(b, 427, 62)) & 0 in
  let _k17 = (buf_set_byte(b, 428, 32) + buf_set_byte(b, 429, 91) + buf_set_byte(b, 430, 102) + buf_set_byte(b, 431, 108)) & 0 in
  let _k18 = (buf_set_byte(b, 432, 97) + buf_set_byte(b, 433, 103) + buf_set_byte(b, 434, 115) + buf_set_byte(b, 435, 46)) & 0 in
  let _k19 = (buf_set_byte(b, 436, 46) + buf_set_byte(b, 437, 46) + buf_set_byte(b, 438, 93) + buf_set_byte(b, 439, 10)) & 0 in
  let _k20 = (buf_set_byte(b, 440, 32) + buf_set_byte(b, 441, 32) + buf_set_byte(b, 442, 32) + buf_set_byte(b, 443, 32)) & 0 in
  let _k21 = (buf_set_byte(b, 444, 32) + buf_set_byte(b, 445, 32) + buf_set_byte(b, 446, 32) + buf_set_byte(b, 447, 103)) & 0 in
  let _k22 = (buf_set_byte(b, 448, 115) + buf_set_byte(b, 449, 95) + buf_set_byte(b, 450, 100) + buf_set_byte(b, 451, 114)) & 0 in
  let _k23 = (buf_set_byte(b, 452, 105) + buf_set_byte(b, 453, 118) + buf_set_byte(b, 454, 101) + buf_set_byte(b, 455, 114)) & 0 in
  let _k24 = (buf_set_byte(b, 456, 95) + buf_set_byte(b, 457, 112) + buf_set_byte(b, 458, 51) + buf_set_byte(b, 459, 46)) & 0 in
  let _k25 = (buf_set_byte(b, 460, 101) + buf_set_byte(b, 461, 108) + buf_set_byte(b, 462, 102) + buf_set_byte(b, 463, 32)) & 0 in
  let _k26 = (buf_set_byte(b, 464, 116) + buf_set_byte(b, 465, 101) + buf_set_byte(b, 466, 115) + buf_set_byte(b, 467, 116)) & 0 in
  let _k27 = (buf_set_byte(b, 468, 32) + buf_set_byte(b, 469, 60) + buf_set_byte(b, 470, 115) + buf_set_byte(b, 471, 114)) & 0 in
  let _k28 = (buf_set_byte(b, 472, 99) + buf_set_byte(b, 473, 46) + buf_set_byte(b, 474, 103) + buf_set_byte(b, 475, 115)) & 0 in
  let _k29 = (buf_set_byte(b, 476, 62) + buf_set_byte(b, 477, 32) + buf_set_byte(b, 478, 91) + buf_set_byte(b, 479, 102)) & 0 in
  120 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5 + _k6 + _k7 + _k8 + _k9 + _k10 + _k11 + _k12 + _k13 + _k14 + _k15 + _k16 + _k17 + _k18 + _k19 + _k20 + _k21 + _k22 + _k23 + _k24 + _k25 + _k26 + _k27 + _k28 + _k29) & 0);

effect(mmap)
fn lit_help_c4(b:int) -> int =
  let _k0 = (buf_set_byte(b, 480, 108) + buf_set_byte(b, 481, 97) + buf_set_byte(b, 482, 103) + buf_set_byte(b, 483, 115)) & 0 in
  let _k1 = (buf_set_byte(b, 484, 46) + buf_set_byte(b, 485, 46) + buf_set_byte(b, 486, 46) + buf_set_byte(b, 487, 93)) & 0 in
  let _k2 = (buf_set_byte(b, 488, 10) + buf_set_byte(b, 489, 32) + buf_set_byte(b, 490, 32) + buf_set_byte(b, 491, 32)) & 0 in
  let _k3 = (buf_set_byte(b, 492, 32) + buf_set_byte(b, 493, 32) + buf_set_byte(b, 494, 32) + buf_set_byte(b, 495, 32)) & 0 in
  let _k4 = (buf_set_byte(b, 496, 103) + buf_set_byte(b, 497, 115) + buf_set_byte(b, 498, 95) + buf_set_byte(b, 499, 100)) & 0 in
  let _k5 = (buf_set_byte(b, 500, 114) + buf_set_byte(b, 501, 105) + buf_set_byte(b, 502, 118) + buf_set_byte(b, 503, 101)) & 0 in
  let _k6 = (buf_set_byte(b, 504, 114) + buf_set_byte(b, 505, 95) + buf_set_byte(b, 506, 112) + buf_set_byte(b, 507, 51)) & 0 in
  let _k7 = (buf_set_byte(b, 508, 46) + buf_set_byte(b, 509, 101) + buf_set_byte(b, 510, 108) + buf_set_byte(b, 511, 102)) & 0 in
  let _k8 = (buf_set_byte(b, 512, 32) + buf_set_byte(b, 513, 113) + buf_set_byte(b, 514, 117) + buf_set_byte(b, 515, 101)) & 0 in
  let _k9 = (buf_set_byte(b, 516, 114) + buf_set_byte(b, 517, 121) + buf_set_byte(b, 518, 32) + buf_set_byte(b, 519, 60)) & 0 in
  let _k10 = (buf_set_byte(b, 520, 102) + buf_set_byte(b, 521, 105) + buf_set_byte(b, 522, 108) + buf_set_byte(b, 523, 101)) & 0 in
  let _k11 = (buf_set_byte(b, 524, 46) + buf_set_byte(b, 525, 103) + buf_set_byte(b, 526, 115) + buf_set_byte(b, 527, 62)) & 0 in
  let _k12 = (buf_set_byte(b, 528, 32) + buf_set_byte(b, 529, 60) + buf_set_byte(b, 530, 115) + buf_set_byte(b, 531, 121)) & 0 in
  let _k13 = (buf_set_byte(b, 532, 109) + buf_set_byte(b, 533, 98) + buf_set_byte(b, 534, 111) + buf_set_byte(b, 535, 108)) & 0 in
  let _k14 = (buf_set_byte(b, 536, 62) + buf_set_byte(b, 537, 10) + buf_set_byte(b, 538, 32) + buf_set_byte(b, 539, 32)) & 0 in
  let _k15 = (buf_set_byte(b, 540, 32) + buf_set_byte(b, 541, 32) + buf_set_byte(b, 542, 32) + buf_set_byte(b, 543, 32)) & 0 in
  let _k16 = (buf_set_byte(b, 544, 32) + buf_set_byte(b, 545, 103) + buf_set_byte(b, 546, 115) + buf_set_byte(b, 547, 95)) & 0 in
  let _k17 = (buf_set_byte(b, 548, 100) + buf_set_byte(b, 549, 114) + buf_set_byte(b, 550, 105) + buf_set_byte(b, 551, 118)) & 0 in
  let _k18 = (buf_set_byte(b, 552, 101) + buf_set_byte(b, 553, 114) + buf_set_byte(b, 554, 95) + buf_set_byte(b, 555, 112)) & 0 in
  let _k19 = (buf_set_byte(b, 556, 51) + buf_set_byte(b, 557, 46) + buf_set_byte(b, 558, 101) + buf_set_byte(b, 559, 108)) & 0 in
  let _k20 = (buf_set_byte(b, 560, 102) + buf_set_byte(b, 561, 32) + buf_set_byte(b, 562, 112) + buf_set_byte(b, 563, 97)) & 0 in
  let _k21 = (buf_set_byte(b, 564, 116) + buf_set_byte(b, 565, 99) + buf_set_byte(b, 566, 104) + buf_set_byte(b, 567, 32)) & 0 in
  let _k22 = (buf_set_byte(b, 568, 60) + buf_set_byte(b, 569, 102) + buf_set_byte(b, 570, 105) + buf_set_byte(b, 571, 108)) & 0 in
  let _k23 = (buf_set_byte(b, 572, 101) + buf_set_byte(b, 573, 46) + buf_set_byte(b, 574, 103) + buf_set_byte(b, 575, 115)) & 0 in
  let _k24 = (buf_set_byte(b, 576, 62) + buf_set_byte(b, 577, 32) + buf_set_byte(b, 578, 60) + buf_set_byte(b, 579, 115)) & 0 in
  let _k25 = (buf_set_byte(b, 580, 121) + buf_set_byte(b, 581, 109) + buf_set_byte(b, 582, 98) + buf_set_byte(b, 583, 111)) & 0 in
  let _k26 = (buf_set_byte(b, 584, 108) + buf_set_byte(b, 585, 62) + buf_set_byte(b, 586, 32) + buf_set_byte(b, 587, 60)) & 0 in
  let _k27 = (buf_set_byte(b, 588, 101) + buf_set_byte(b, 589, 120) + buf_set_byte(b, 590, 112) + buf_set_byte(b, 591, 101)) & 0 in
  let _k28 = (buf_set_byte(b, 592, 99) + buf_set_byte(b, 593, 116) + buf_set_byte(b, 594, 95) + buf_set_byte(b, 595, 115)) & 0 in
  let _k29 = (buf_set_byte(b, 596, 104) + buf_set_byte(b, 597, 97) + buf_set_byte(b, 598, 50) + buf_set_byte(b, 599, 53)) & 0 in
  120 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5 + _k6 + _k7 + _k8 + _k9 + _k10 + _k11 + _k12 + _k13 + _k14 + _k15 + _k16 + _k17 + _k18 + _k19 + _k20 + _k21 + _k22 + _k23 + _k24 + _k25 + _k26 + _k27 + _k28 + _k29) & 0);

