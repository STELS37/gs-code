effect(mmap)
fn app_b11_s2(b:int, p0:int) -> int =
  let z = buf_set_byte(b, p0 + 0, 98) + buf_set_byte(b, p0 + 1, 97) + buf_set_byte(b, p0 + 2, 116) + buf_set_byte(b, p0 + 3, 99) + buf_set_byte(b, p0 + 4, 104) + buf_set_byte(b, p0 + 5, 49) + buf_set_byte(b, p0 + 6, 49) + buf_set_byte(b, p0 + 7, 47) + buf_set_byte(b, p0 + 8, 118) + buf_set_byte(b, p0 + 9, 101) + buf_set_byte(b, p0 + 10, 114) + buf_set_byte(b, p0 + 11, 105) + buf_set_byte(b, p0 + 12, 102) + buf_set_byte(b, p0 + 13, 121) + buf_set_byte(b, p0 + 14, 95) + buf_set_byte(b, p0 + 15, 101) + buf_set_byte(b, p0 + 16, 109) + buf_set_byte(b, p0 + 17, 97) + buf_set_byte(b, p0 + 18, 105) + buf_set_byte(b, p0 + 19, 108) + buf_set_byte(b, p0 + 20, 95) + buf_set_byte(b, p0 + 21, 112) + buf_set_byte(b, p0 + 22, 111) + buf_set_byte(b, p0 + 23, 111) + buf_set_byte(b, p0 + 24, 108) + buf_set_byte(b, p0 + 25, 95) + buf_set_byte(b, p0 + 26, 99) + buf_set_byte(b, p0 + 27, 97) + buf_set_byte(b, p0 + 28, 112) + buf_set_byte(b, p0 + 29, 97) + buf_set_byte(b, p0 + 30, 99) + buf_set_byte(b, p0 + 31, 105) + buf_set_byte(b, p0 + 32, 116) + buf_set_byte(b, p0 + 33, 121) + buf_set_byte(b, p0 + 34, 46) + buf_set_byte(b, p0 + 35, 101) + buf_set_byte(b, p0 + 36, 108) + buf_set_byte(b, p0 + 37, 102) + buf_set_byte(b, p0 + 38, 0) in
  (z & 0) + ((p0 + 39));

effect(mmap, openat, read, close)
fn chk_b11_dir(b:int, p0:int) -> int =
  let _p0 = app_b11_e0(b, p0) in
  let b0 = (_p0 & 0) + (add_pf(b, verify_path_at_3072(b), 4)) in
  let _p1 = app_b11_e1(b0, p0) in
  let b1 = (_p1 & 0) + (add_pf(b0, verify_path_at_3072(b0), 4)) in
  let _p2 = app_b11_e2(b1, p0) in
  let b2 = (_p2 & 0) + (add_pf(b1, verify_path_at_3072(b1), 4)) in
  b2;

effect(mmap, openat, read, close)
fn chk_b11_root(b:int, p0:int) -> int =
  let _p0 = app_b11_s0(b, p0) in
  let b0 = (_p0 & 0) + (add_pf(b, verify_path_at_3072(b), 4)) in
  let _p1 = app_b11_s1(b0, p0) in
  let b1 = (_p1 & 0) + (add_pf(b0, verify_path_at_3072(b0), 4)) in
  let _p2 = app_b11_s2(b1, p0) in
  let b2 = (_p2 & 0) + (add_pf(b1, verify_path_at_3072(b1), 4)) in
  b2;

effect(mmap)
fn app_b12_e0(b:int, p0:int) -> int =
  let z = buf_set_byte(b, p0 + 0, 118) + buf_set_byte(b, p0 + 1, 101) + buf_set_byte(b, p0 + 2, 114) + buf_set_byte(b, p0 + 3, 105) + buf_set_byte(b, p0 + 4, 102) + buf_set_byte(b, p0 + 5, 121) + buf_set_byte(b, p0 + 6, 95) + buf_set_byte(b, p0 + 7, 111) + buf_set_byte(b, p0 + 8, 112) + buf_set_byte(b, p0 + 9, 112) + buf_set_byte(b, p0 + 10, 111) + buf_set_byte(b, p0 + 11, 114) + buf_set_byte(b, p0 + 12, 116) + buf_set_byte(b, p0 + 13, 117) + buf_set_byte(b, p0 + 14, 110) + buf_set_byte(b, p0 + 15, 105) + buf_set_byte(b, p0 + 16, 116) + buf_set_byte(b, p0 + 17, 121) + buf_set_byte(b, p0 + 18, 95) + buf_set_byte(b, p0 + 19, 112) + buf_set_byte(b, p0 + 20, 111) + buf_set_byte(b, p0 + 21, 108) + buf_set_byte(b, p0 + 22, 105) + buf_set_byte(b, p0 + 23, 99) + buf_set_byte(b, p0 + 24, 121) + buf_set_byte(b, p0 + 25, 46) + buf_set_byte(b, p0 + 26, 101) + buf_set_byte(b, p0 + 27, 108) + buf_set_byte(b, p0 + 28, 102) + buf_set_byte(b, p0 + 29, 0) in
  (z & 0) + ((p0 + 30));

effect(mmap)
fn app_b12_s0(b:int, p0:int) -> int =
  let z = buf_set_byte(b, p0 + 0, 98) + buf_set_byte(b, p0 + 1, 97) + buf_set_byte(b, p0 + 2, 116) + buf_set_byte(b, p0 + 3, 99) + buf_set_byte(b, p0 + 4, 104) + buf_set_byte(b, p0 + 5, 49) + buf_set_byte(b, p0 + 6, 50) + buf_set_byte(b, p0 + 7, 47) + buf_set_byte(b, p0 + 8, 118) + buf_set_byte(b, p0 + 9, 101) + buf_set_byte(b, p0 + 10, 114) + buf_set_byte(b, p0 + 11, 105) + buf_set_byte(b, p0 + 12, 102) + buf_set_byte(b, p0 + 13, 121) + buf_set_byte(b, p0 + 14, 95) + buf_set_byte(b, p0 + 15, 111) + buf_set_byte(b, p0 + 16, 112) + buf_set_byte(b, p0 + 17, 112) + buf_set_byte(b, p0 + 18, 111) + buf_set_byte(b, p0 + 19, 114) + buf_set_byte(b, p0 + 20, 116) + buf_set_byte(b, p0 + 21, 117) + buf_set_byte(b, p0 + 22, 110) + buf_set_byte(b, p0 + 23, 105) + buf_set_byte(b, p0 + 24, 116) + buf_set_byte(b, p0 + 25, 121) + buf_set_byte(b, p0 + 26, 95) + buf_set_byte(b, p0 + 27, 112) + buf_set_byte(b, p0 + 28, 111) + buf_set_byte(b, p0 + 29, 108) + buf_set_byte(b, p0 + 30, 105) + buf_set_byte(b, p0 + 31, 99) + buf_set_byte(b, p0 + 32, 121) + buf_set_byte(b, p0 + 33, 46) + buf_set_byte(b, p0 + 34, 101) + buf_set_byte(b, p0 + 35, 108) + buf_set_byte(b, p0 + 36, 102) + buf_set_byte(b, p0 + 37, 0) in
  (z & 0) + ((p0 + 38));

effect(mmap)
fn app_b12_e1(b:int, p0:int) -> int =
  let z = buf_set_byte(b, p0 + 0, 118) + buf_set_byte(b, p0 + 1, 101) + buf_set_byte(b, p0 + 2, 114) + buf_set_byte(b, p0 + 3, 105) + buf_set_byte(b, p0 + 4, 102) + buf_set_byte(b, p0 + 5, 121) + buf_set_byte(b, p0 + 6, 95) + buf_set_byte(b, p0 + 7, 116) + buf_set_byte(b, p0 + 8, 101) + buf_set_byte(b, p0 + 9, 110) + buf_set_byte(b, p0 + 10, 100) + buf_set_byte(b, p0 + 11, 101) + buf_set_byte(b, p0 + 12, 114) + buf_set_byte(b, p0 + 13, 95) + buf_set_byte(b, p0 + 14, 115) + buf_set_byte(b, p0 + 15, 101) + buf_set_byte(b, p0 + 16, 115) + buf_set_byte(b, p0 + 17, 115) + buf_set_byte(b, p0 + 18, 105) + buf_set_byte(b, p0 + 19, 111) + buf_set_byte(b, p0 + 20, 110) + buf_set_byte(b, p0 + 21, 95) + buf_set_byte(b, p0 + 22, 97) + buf_set_byte(b, p0 + 23, 108) + buf_set_byte(b, p0 + 24, 101) + buf_set_byte(b, p0 + 25, 114) + buf_set_byte(b, p0 + 26, 116) + buf_set_byte(b, p0 + 27, 46) + buf_set_byte(b, p0 + 28, 101) + buf_set_byte(b, p0 + 29, 108) + buf_set_byte(b, p0 + 30, 102) + buf_set_byte(b, p0 + 31, 0) in
  (z & 0) + ((p0 + 32));

effect(mmap)
fn app_b12_s1(b:int, p0:int) -> int =
  let z = buf_set_byte(b, p0 + 0, 98) + buf_set_byte(b, p0 + 1, 97) + buf_set_byte(b, p0 + 2, 116) + buf_set_byte(b, p0 + 3, 99) + buf_set_byte(b, p0 + 4, 104) + buf_set_byte(b, p0 + 5, 49) + buf_set_byte(b, p0 + 6, 50) + buf_set_byte(b, p0 + 7, 47) + buf_set_byte(b, p0 + 8, 118) + buf_set_byte(b, p0 + 9, 101) + buf_set_byte(b, p0 + 10, 114) + buf_set_byte(b, p0 + 11, 105) + buf_set_byte(b, p0 + 12, 102) + buf_set_byte(b, p0 + 13, 121) + buf_set_byte(b, p0 + 14, 95) + buf_set_byte(b, p0 + 15, 116) + buf_set_byte(b, p0 + 16, 101) + buf_set_byte(b, p0 + 17, 110) + buf_set_byte(b, p0 + 18, 100) + buf_set_byte(b, p0 + 19, 101) + buf_set_byte(b, p0 + 20, 114) + buf_set_byte(b, p0 + 21, 95) + buf_set_byte(b, p0 + 22, 115) + buf_set_byte(b, p0 + 23, 101) + buf_set_byte(b, p0 + 24, 115) + buf_set_byte(b, p0 + 25, 115) + buf_set_byte(b, p0 + 26, 105) + buf_set_byte(b, p0 + 27, 111) + buf_set_byte(b, p0 + 28, 110) + buf_set_byte(b, p0 + 29, 95) + buf_set_byte(b, p0 + 30, 97) + buf_set_byte(b, p0 + 31, 108) + buf_set_byte(b, p0 + 32, 101) + buf_set_byte(b, p0 + 33, 114) + buf_set_byte(b, p0 + 34, 116) + buf_set_byte(b, p0 + 35, 46) + buf_set_byte(b, p0 + 36, 101) + buf_set_byte(b, p0 + 37, 108) + buf_set_byte(b, p0 + 38, 102) + buf_set_byte(b, p0 + 39, 0) in
  (z & 0) + ((p0 + 40));

effect(mmap)
fn app_b12_e2(b:int, p0:int) -> int =
  let z = buf_set_byte(b, p0 + 0, 118) + buf_set_byte(b, p0 + 1, 101) + buf_set_byte(b, p0 + 2, 114) + buf_set_byte(b, p0 + 3, 105) + buf_set_byte(b, p0 + 4, 102) + buf_set_byte(b, p0 + 5, 121) + buf_set_byte(b, p0 + 6, 95) + buf_set_byte(b, p0 + 7, 101) + buf_set_byte(b, p0 + 8, 120) + buf_set_byte(b, p0 + 9, 101) + buf_set_byte(b, p0 + 10, 99) + buf_set_byte(b, p0 + 11, 117) + buf_set_byte(b, p0 + 12, 116) + buf_set_byte(b, p0 + 13, 105) + buf_set_byte(b, p0 + 14, 111) + buf_set_byte(b, p0 + 15, 110) + buf_set_byte(b, p0 + 16, 95) + buf_set_byte(b, p0 + 17, 108) + buf_set_byte(b, p0 + 18, 105) + buf_set_byte(b, p0 + 19, 110) + buf_set_byte(b, p0 + 20, 101) + buf_set_byte(b, p0 + 21, 97) + buf_set_byte(b, p0 + 22, 103) + buf_set_byte(b, p0 + 23, 101) + buf_set_byte(b, p0 + 24, 95) + buf_set_byte(b, p0 + 25, 104) + buf_set_byte(b, p0 + 26, 101) + buf_set_byte(b, p0 + 27, 97) + buf_set_byte(b, p0 + 28, 108) + buf_set_byte(b, p0 + 29, 116) + buf_set_byte(b, p0 + 30, 104) + buf_set_byte(b, p0 + 31, 46) + buf_set_byte(b, p0 + 32, 101) + buf_set_byte(b, p0 + 33, 108) + buf_set_byte(b, p0 + 34, 102) + buf_set_byte(b, p0 + 35, 0) in
  (z & 0) + ((p0 + 36));

effect(mmap)
fn app_b12_s2(b:int, p0:int) -> int =
  let z = buf_set_byte(b, p0 + 0, 98) + buf_set_byte(b, p0 + 1, 97) + buf_set_byte(b, p0 + 2, 116) + buf_set_byte(b, p0 + 3, 99) + buf_set_byte(b, p0 + 4, 104) + buf_set_byte(b, p0 + 5, 49) + buf_set_byte(b, p0 + 6, 50) + buf_set_byte(b, p0 + 7, 47) + buf_set_byte(b, p0 + 8, 118) + buf_set_byte(b, p0 + 9, 101) + buf_set_byte(b, p0 + 10, 114) + buf_set_byte(b, p0 + 11, 105) + buf_set_byte(b, p0 + 12, 102) + buf_set_byte(b, p0 + 13, 121) + buf_set_byte(b, p0 + 14, 95) + buf_set_byte(b, p0 + 15, 101) + buf_set_byte(b, p0 + 16, 120) + buf_set_byte(b, p0 + 17, 101) + buf_set_byte(b, p0 + 18, 99) + buf_set_byte(b, p0 + 19, 117) + buf_set_byte(b, p0 + 20, 116) + buf_set_byte(b, p0 + 21, 105) + buf_set_byte(b, p0 + 22, 111) + buf_set_byte(b, p0 + 23, 110) + buf_set_byte(b, p0 + 24, 95) + buf_set_byte(b, p0 + 25, 108) + buf_set_byte(b, p0 + 26, 105) + buf_set_byte(b, p0 + 27, 110) + buf_set_byte(b, p0 + 28, 101) + buf_set_byte(b, p0 + 29, 97) + buf_set_byte(b, p0 + 30, 103) + buf_set_byte(b, p0 + 31, 101) + buf_set_byte(b, p0 + 32, 95) + buf_set_byte(b, p0 + 33, 104) + buf_set_byte(b, p0 + 34, 101) + buf_set_byte(b, p0 + 35, 97) + buf_set_byte(b, p0 + 36, 108) + buf_set_byte(b, p0 + 37, 116) + buf_set_byte(b, p0 + 38, 104) + buf_set_byte(b, p0 + 39, 46) + buf_set_byte(b, p0 + 40, 101) + buf_set_byte(b, p0 + 41, 108) + buf_set_byte(b, p0 + 42, 102) + buf_set_byte(b, p0 + 43, 0) in
  (z & 0) + ((p0 + 44));

effect(mmap, openat, read, close)
fn chk_b12_dir(b:int, p0:int) -> int =
  let _p0 = app_b12_e0(b, p0) in
  let b0 = (_p0 & 0) + (add_pf(b, verify_path_at_3072(b), 4)) in
  let _p1 = app_b12_e1(b0, p0) in
  let b1 = (_p1 & 0) + (add_pf(b0, verify_path_at_3072(b0), 4)) in
  let _p2 = app_b12_e2(b1, p0) in
  let b2 = (_p2 & 0) + (add_pf(b1, verify_path_at_3072(b1), 4)) in
  b2;

effect(mmap, openat, read, close)
fn chk_b12_root(b:int, p0:int) -> int =
  let _p0 = app_b12_s0(b, p0) in
  let b0 = (_p0 & 0) + (add_pf(b, verify_path_at_3072(b), 4)) in
  let _p1 = app_b12_s1(b0, p0) in
  let b1 = (_p1 & 0) + (add_pf(b0, verify_path_at_3072(b0), 4)) in
  let _p2 = app_b12_s2(b1, p0) in
  let b2 = (_p2 & 0) + (add_pf(b1, verify_path_at_3072(b1), 4)) in
  b2;

effect(mmap)
fn app_b13_e0(b:int, p0:int) -> int =
  let z = buf_set_byte(b, p0 + 0, 118) + buf_set_byte(b, p0 + 1, 101) + buf_set_byte(b, p0 + 2, 114) + buf_set_byte(b, p0 + 3, 105) + buf_set_byte(b, p0 + 4, 102) + buf_set_byte(b, p0 + 5, 121) + buf_set_byte(b, p0 + 6, 95) + buf_set_byte(b, p0 + 7, 112) + buf_set_byte(b, p0 + 8, 114) + buf_set_byte(b, p0 + 9, 111) + buf_set_byte(b, p0 + 10, 118) + buf_set_byte(b, p0 + 11, 105) + buf_set_byte(b, p0 + 12, 100) + buf_set_byte(b, p0 + 13, 101) + buf_set_byte(b, p0 + 14, 114) + buf_set_byte(b, p0 + 15, 95) + buf_set_byte(b, p0 + 16, 114) + buf_set_byte(b, p0 + 17, 101) + buf_set_byte(b, p0 + 18, 102) + buf_set_byte(b, p0 + 19, 95) + buf_set_byte(b, p0 + 20, 112) + buf_set_byte(b, p0 + 21, 111) + buf_set_byte(b, p0 + 22, 108) + buf_set_byte(b, p0 + 23, 105) + buf_set_byte(b, p0 + 24, 99) + buf_set_byte(b, p0 + 25, 121) + buf_set_byte(b, p0 + 26, 46) + buf_set_byte(b, p0 + 27, 101) + buf_set_byte(b, p0 + 28, 108) + buf_set_byte(b, p0 + 29, 102) + buf_set_byte(b, p0 + 30, 0) in
  (z & 0) + ((p0 + 31));

effect(mmap)
fn app_b13_s0(b:int, p0:int) -> int =
  let z = buf_set_byte(b, p0 + 0, 98) + buf_set_byte(b, p0 + 1, 97) + buf_set_byte(b, p0 + 2, 116) + buf_set_byte(b, p0 + 3, 99) + buf_set_byte(b, p0 + 4, 104) + buf_set_byte(b, p0 + 5, 49) + buf_set_byte(b, p0 + 6, 51) + buf_set_byte(b, p0 + 7, 47) + buf_set_byte(b, p0 + 8, 118) + buf_set_byte(b, p0 + 9, 101) + buf_set_byte(b, p0 + 10, 114) + buf_set_byte(b, p0 + 11, 105) + buf_set_byte(b, p0 + 12, 102) + buf_set_byte(b, p0 + 13, 121) + buf_set_byte(b, p0 + 14, 95) + buf_set_byte(b, p0 + 15, 112) + buf_set_byte(b, p0 + 16, 114) + buf_set_byte(b, p0 + 17, 111) + buf_set_byte(b, p0 + 18, 118) + buf_set_byte(b, p0 + 19, 105) + buf_set_byte(b, p0 + 20, 100) + buf_set_byte(b, p0 + 21, 101) + buf_set_byte(b, p0 + 22, 114) + buf_set_byte(b, p0 + 23, 95) + buf_set_byte(b, p0 + 24, 114) + buf_set_byte(b, p0 + 25, 101) + buf_set_byte(b, p0 + 26, 102) + buf_set_byte(b, p0 + 27, 95) + buf_set_byte(b, p0 + 28, 112) + buf_set_byte(b, p0 + 29, 111) + buf_set_byte(b, p0 + 30, 108) + buf_set_byte(b, p0 + 31, 105) + buf_set_byte(b, p0 + 32, 99) + buf_set_byte(b, p0 + 33, 121) + buf_set_byte(b, p0 + 34, 46) + buf_set_byte(b, p0 + 35, 101) + buf_set_byte(b, p0 + 36, 108) + buf_set_byte(b, p0 + 37, 102) + buf_set_byte(b, p0 + 38, 0) in
  (z & 0) + ((p0 + 39));

effect(mmap)
fn app_b13_e1(b:int, p0:int) -> int =
  let z = buf_set_byte(b, p0 + 0, 118) + buf_set_byte(b, p0 + 1, 101) + buf_set_byte(b, p0 + 2, 114) + buf_set_byte(b, p0 + 3, 105) + buf_set_byte(b, p0 + 4, 102) + buf_set_byte(b, p0 + 5, 121) + buf_set_byte(b, p0 + 6, 95) + buf_set_byte(b, p0 + 7, 105) + buf_set_byte(b, p0 + 8, 110) + buf_set_byte(b, p0 + 9, 98) + buf_set_byte(b, p0 + 10, 111) + buf_set_byte(b, p0 + 11, 117) + buf_set_byte(b, p0 + 12, 110) + buf_set_byte(b, p0 + 13, 100) + buf_set_byte(b, p0 + 14, 95) + buf_set_byte(b, p0 + 15, 112) + buf_set_byte(b, p0 + 16, 111) + buf_set_byte(b, p0 + 17, 108) + buf_set_byte(b, p0 + 18, 105) + buf_set_byte(b, p0 + 19, 99) + buf_set_byte(b, p0 + 20, 121) + buf_set_byte(b, p0 + 21, 46) + buf_set_byte(b, p0 + 22, 101) + buf_set_byte(b, p0 + 23, 108) + buf_set_byte(b, p0 + 24, 102) + buf_set_byte(b, p0 + 25, 0) in
  (z & 0) + ((p0 + 26));

effect(mmap)
fn app_b13_s1(b:int, p0:int) -> int =
  let z = buf_set_byte(b, p0 + 0, 98) + buf_set_byte(b, p0 + 1, 97) + buf_set_byte(b, p0 + 2, 116) + buf_set_byte(b, p0 + 3, 99) + buf_set_byte(b, p0 + 4, 104) + buf_set_byte(b, p0 + 5, 49) + buf_set_byte(b, p0 + 6, 51) + buf_set_byte(b, p0 + 7, 47) + buf_set_byte(b, p0 + 8, 118) + buf_set_byte(b, p0 + 9, 101) + buf_set_byte(b, p0 + 10, 114) + buf_set_byte(b, p0 + 11, 105) + buf_set_byte(b, p0 + 12, 102) + buf_set_byte(b, p0 + 13, 121) + buf_set_byte(b, p0 + 14, 95) + buf_set_byte(b, p0 + 15, 105) + buf_set_byte(b, p0 + 16, 110) + buf_set_byte(b, p0 + 17, 98) + buf_set_byte(b, p0 + 18, 111) + buf_set_byte(b, p0 + 19, 117) + buf_set_byte(b, p0 + 20, 110) + buf_set_byte(b, p0 + 21, 100) + buf_set_byte(b, p0 + 22, 95) + buf_set_byte(b, p0 + 23, 112) + buf_set_byte(b, p0 + 24, 111) + buf_set_byte(b, p0 + 25, 108) + buf_set_byte(b, p0 + 26, 105) + buf_set_byte(b, p0 + 27, 99) + buf_set_byte(b, p0 + 28, 121) + buf_set_byte(b, p0 + 29, 46) + buf_set_byte(b, p0 + 30, 101) + buf_set_byte(b, p0 + 31, 108) + buf_set_byte(b, p0 + 32, 102) + buf_set_byte(b, p0 + 33, 0) in
  (z & 0) + ((p0 + 34));

effect(mmap)
fn app_b13_e2(b:int, p0:int) -> int =
  let z = buf_set_byte(b, p0 + 0, 118) + buf_set_byte(b, p0 + 1, 101) + buf_set_byte(b, p0 + 2, 114) + buf_set_byte(b, p0 + 3, 105) + buf_set_byte(b, p0 + 4, 102) + buf_set_byte(b, p0 + 5, 121) + buf_set_byte(b, p0 + 6, 95) + buf_set_byte(b, p0 + 7, 109) + buf_set_byte(b, p0 + 8, 97) + buf_set_byte(b, p0 + 9, 110) + buf_set_byte(b, p0 + 10, 97) + buf_set_byte(b, p0 + 11, 103) + buf_set_byte(b, p0 + 12, 101) + buf_set_byte(b, p0 + 13, 114) + buf_set_byte(b, p0 + 14, 95) + buf_set_byte(b, p0 + 15, 104) + buf_set_byte(b, p0 + 16, 111) + buf_set_byte(b, p0 + 17, 115) + buf_set_byte(b, p0 + 18, 116) + buf_set_byte(b, p0 + 19, 95) + buf_set_byte(b, p0 + 20, 112) + buf_set_byte(b, p0 + 21, 111) + buf_set_byte(b, p0 + 22, 108) + buf_set_byte(b, p0 + 23, 105) + buf_set_byte(b, p0 + 24, 99) + buf_set_byte(b, p0 + 25, 121) + buf_set_byte(b, p0 + 26, 46) + buf_set_byte(b, p0 + 27, 101) + buf_set_byte(b, p0 + 28, 108) + buf_set_byte(b, p0 + 29, 102) + buf_set_byte(b, p0 + 30, 0) in
  (z & 0) + ((p0 + 31));

effect(mmap)
fn app_b13_s2(b:int, p0:int) -> int =
  let z = buf_set_byte(b, p0 + 0, 98) + buf_set_byte(b, p0 + 1, 97) + buf_set_byte(b, p0 + 2, 116) + buf_set_byte(b, p0 + 3, 99) + buf_set_byte(b, p0 + 4, 104) + buf_set_byte(b, p0 + 5, 49) + buf_set_byte(b, p0 + 6, 51) + buf_set_byte(b, p0 + 7, 47) + buf_set_byte(b, p0 + 8, 118) + buf_set_byte(b, p0 + 9, 101) + buf_set_byte(b, p0 + 10, 114) + buf_set_byte(b, p0 + 11, 105) + buf_set_byte(b, p0 + 12, 102) + buf_set_byte(b, p0 + 13, 121) + buf_set_byte(b, p0 + 14, 95) + buf_set_byte(b, p0 + 15, 109) + buf_set_byte(b, p0 + 16, 97) + buf_set_byte(b, p0 + 17, 110) + buf_set_byte(b, p0 + 18, 97) + buf_set_byte(b, p0 + 19, 103) + buf_set_byte(b, p0 + 20, 101) + buf_set_byte(b, p0 + 21, 114) + buf_set_byte(b, p0 + 22, 95) + buf_set_byte(b, p0 + 23, 104) + buf_set_byte(b, p0 + 24, 111) + buf_set_byte(b, p0 + 25, 115) + buf_set_byte(b, p0 + 26, 116) + buf_set_byte(b, p0 + 27, 95) + buf_set_byte(b, p0 + 28, 112) + buf_set_byte(b, p0 + 29, 111) + buf_set_byte(b, p0 + 30, 108) + buf_set_byte(b, p0 + 31, 105) + buf_set_byte(b, p0 + 32, 99) + buf_set_byte(b, p0 + 33, 121) + buf_set_byte(b, p0 + 34, 46) + buf_set_byte(b, p0 + 35, 101) + buf_set_byte(b, p0 + 36, 108) + buf_set_byte(b, p0 + 37, 102) + buf_set_byte(b, p0 + 38, 0) in
  (z & 0) + ((p0 + 39));

effect(mmap, openat, read, close)
fn chk_b13_dir(b:int, p0:int) -> int =
  let _p0 = app_b13_e0(b, p0) in
  let b0 = (_p0 & 0) + (add_pf(b, verify_path_at_3072(b), 4)) in
  let _p1 = app_b13_e1(b0, p0) in
  let b1 = (_p1 & 0) + (add_pf(b0, verify_path_at_3072(b0), 4)) in
  let _p2 = app_b13_e2(b1, p0) in
  let b2 = (_p2 & 0) + (add_pf(b1, verify_path_at_3072(b1), 4)) in
  b2;

effect(mmap, openat, read, close)
fn chk_b13_root(b:int, p0:int) -> int =
  let _p0 = app_b13_s0(b, p0) in
  let b0 = (_p0 & 0) + (add_pf(b, verify_path_at_3072(b), 4)) in
  let _p1 = app_b13_s1(b0, p0) in
  let b1 = (_p1 & 0) + (add_pf(b0, verify_path_at_3072(b0), 4)) in
  let _p2 = app_b13_s2(b1, p0) in
  let b2 = (_p2 & 0) + (add_pf(b1, verify_path_at_3072(b1), 4)) in
  b2;

effect(mmap)
fn app_b14_e0(b:int, p0:int) -> int =
  let z = buf_set_byte(b, p0 + 0, 118) + buf_set_byte(b, p0 + 1, 101) + buf_set_byte(b, p0 + 2, 114) + buf_set_byte(b, p0 + 3, 105) + buf_set_byte(b, p0 + 4, 102) + buf_set_byte(b, p0 + 5, 121) + buf_set_byte(b, p0 + 6, 95) + buf_set_byte(b, p0 + 7, 99) + buf_set_byte(b, p0 + 8, 97) + buf_set_byte(b, p0 + 9, 114) + buf_set_byte(b, p0 + 10, 114) + buf_set_byte(b, p0 + 11, 105) + buf_set_byte(b, p0 + 12, 101) + buf_set_byte(b, p0 + 13, 114) + buf_set_byte(b, p0 + 14, 95) + buf_set_byte(b, p0 + 15, 100) + buf_set_byte(b, p0 + 16, 105) + buf_set_byte(b, p0 + 17, 97) + buf_set_byte(b, p0 + 18, 108) + buf_set_byte(b, p0 + 19, 111) + buf_set_byte(b, p0 + 20, 103) + buf_set_byte(b, p0 + 21, 117) + buf_set_byte(b, p0 + 22, 101) + buf_set_byte(b, p0 + 23, 95) + buf_set_byte(b, p0 + 24, 112) + buf_set_byte(b, p0 + 25, 111) + buf_set_byte(b, p0 + 26, 108) + buf_set_byte(b, p0 + 27, 105) + buf_set_byte(b, p0 + 28, 99) + buf_set_byte(b, p0 + 29, 121) + buf_set_byte(b, p0 + 30, 46) + buf_set_byte(b, p0 + 31, 101) + buf_set_byte(b, p0 + 32, 108) + buf_set_byte(b, p0 + 33, 102) + buf_set_byte(b, p0 + 34, 0) in
  (z & 0) + ((p0 + 35));

effect(mmap)
fn app_b14_s0(b:int, p0:int) -> int =
  let z = buf_set_byte(b, p0 + 0, 98) + buf_set_byte(b, p0 + 1, 97) + buf_set_byte(b, p0 + 2, 116) + buf_set_byte(b, p0 + 3, 99) + buf_set_byte(b, p0 + 4, 104) + buf_set_byte(b, p0 + 5, 49) + buf_set_byte(b, p0 + 6, 52) + buf_set_byte(b, p0 + 7, 47) + buf_set_byte(b, p0 + 8, 118) + buf_set_byte(b, p0 + 9, 101) + buf_set_byte(b, p0 + 10, 114) + buf_set_byte(b, p0 + 11, 105) + buf_set_byte(b, p0 + 12, 102) + buf_set_byte(b, p0 + 13, 121) + buf_set_byte(b, p0 + 14, 95) + buf_set_byte(b, p0 + 15, 99) + buf_set_byte(b, p0 + 16, 97) + buf_set_byte(b, p0 + 17, 114) + buf_set_byte(b, p0 + 18, 114) + buf_set_byte(b, p0 + 19, 105) + buf_set_byte(b, p0 + 20, 101) + buf_set_byte(b, p0 + 21, 114) + buf_set_byte(b, p0 + 22, 95) + buf_set_byte(b, p0 + 23, 100) + buf_set_byte(b, p0 + 24, 105) + buf_set_byte(b, p0 + 25, 97) + buf_set_byte(b, p0 + 26, 108) + buf_set_byte(b, p0 + 27, 111) + buf_set_byte(b, p0 + 28, 103) + buf_set_byte(b, p0 + 29, 117) + buf_set_byte(b, p0 + 30, 101) + buf_set_byte(b, p0 + 31, 95) + buf_set_byte(b, p0 + 32, 112) + buf_set_byte(b, p0 + 33, 111) + buf_set_byte(b, p0 + 34, 108) + buf_set_byte(b, p0 + 35, 105) + buf_set_byte(b, p0 + 36, 99) + buf_set_byte(b, p0 + 37, 121) + buf_set_byte(b, p0 + 38, 46) + buf_set_byte(b, p0 + 39, 101) + buf_set_byte(b, p0 + 40, 108) + buf_set_byte(b, p0 + 41, 102) + buf_set_byte(b, p0 + 42, 0) in
  (z & 0) + ((p0 + 43));

effect(mmap)
fn app_b14_e1(b:int, p0:int) -> int =
  let z = buf_set_byte(b, p0 + 0, 118) + buf_set_byte(b, p0 + 1, 101) + buf_set_byte(b, p0 + 2, 114) + buf_set_byte(b, p0 + 3, 105) + buf_set_byte(b, p0 + 4, 102) + buf_set_byte(b, p0 + 5, 121) + buf_set_byte(b, p0 + 6, 95) + buf_set_byte(b, p0 + 7, 99) + buf_set_byte(b, p0 + 8, 97) + buf_set_byte(b, p0 + 9, 114) + buf_set_byte(b, p0 + 10, 114) + buf_set_byte(b, p0 + 11, 105) + buf_set_byte(b, p0 + 12, 101) + buf_set_byte(b, p0 + 13, 114) + buf_set_byte(b, p0 + 14, 95) + buf_set_byte(b, p0 + 15, 112) + buf_set_byte(b, p0 + 16, 97) + buf_set_byte(b, p0 + 17, 121) + buf_set_byte(b, p0 + 18, 109) + buf_set_byte(b, p0 + 19, 101) + buf_set_byte(b, p0 + 20, 110) + buf_set_byte(b, p0 + 21, 116) + buf_set_byte(b, p0 + 22, 95) + buf_set_byte(b, p0 + 23, 112) + buf_set_byte(b, p0 + 24, 111) + buf_set_byte(b, p0 + 25, 108) + buf_set_byte(b, p0 + 26, 105) + buf_set_byte(b, p0 + 27, 99) + buf_set_byte(b, p0 + 28, 121) + buf_set_byte(b, p0 + 29, 46) + buf_set_byte(b, p0 + 30, 101) + buf_set_byte(b, p0 + 31, 108) + buf_set_byte(b, p0 + 32, 102) + buf_set_byte(b, p0 + 33, 0) in
  (z & 0) + ((p0 + 34));

effect(mmap)
fn app_b14_s1(b:int, p0:int) -> int =
  let z = buf_set_byte(b, p0 + 0, 98) + buf_set_byte(b, p0 + 1, 97) + buf_set_byte(b, p0 + 2, 116) + buf_set_byte(b, p0 + 3, 99) + buf_set_byte(b, p0 + 4, 104) + buf_set_byte(b, p0 + 5, 49) + buf_set_byte(b, p0 + 6, 52) + buf_set_byte(b, p0 + 7, 47) + buf_set_byte(b, p0 + 8, 118) + buf_set_byte(b, p0 + 9, 101) + buf_set_byte(b, p0 + 10, 114) + buf_set_byte(b, p0 + 11, 105) + buf_set_byte(b, p0 + 12, 102) + buf_set_byte(b, p0 + 13, 121) + buf_set_byte(b, p0 + 14, 95) + buf_set_byte(b, p0 + 15, 99) + buf_set_byte(b, p0 + 16, 97) + buf_set_byte(b, p0 + 17, 114) + buf_set_byte(b, p0 + 18, 114) + buf_set_byte(b, p0 + 19, 105) + buf_set_byte(b, p0 + 20, 101) + buf_set_byte(b, p0 + 21, 114) + buf_set_byte(b, p0 + 22, 95) + buf_set_byte(b, p0 + 23, 112) + buf_set_byte(b, p0 + 24, 97) + buf_set_byte(b, p0 + 25, 121) + buf_set_byte(b, p0 + 26, 109) + buf_set_byte(b, p0 + 27, 101) + buf_set_byte(b, p0 + 28, 110) + buf_set_byte(b, p0 + 29, 116) + buf_set_byte(b, p0 + 30, 95) + buf_set_byte(b, p0 + 31, 112) + buf_set_byte(b, p0 + 32, 111) + buf_set_byte(b, p0 + 33, 108) + buf_set_byte(b, p0 + 34, 105) + buf_set_byte(b, p0 + 35, 99) + buf_set_byte(b, p0 + 36, 121) + buf_set_byte(b, p0 + 37, 46) + buf_set_byte(b, p0 + 38, 101) + buf_set_byte(b, p0 + 39, 108) + buf_set_byte(b, p0 + 40, 102) + buf_set_byte(b, p0 + 41, 0) in
  (z & 0) + ((p0 + 42));

effect(mmap)
fn app_b14_e2(b:int, p0:int) -> int =
  let z = buf_set_byte(b, p0 + 0, 118) + buf_set_byte(b, p0 + 1, 101) + buf_set_byte(b, p0 + 2, 114) + buf_set_byte(b, p0 + 3, 105) + buf_set_byte(b, p0 + 4, 102) + buf_set_byte(b, p0 + 5, 121) + buf_set_byte(b, p0 + 6, 95) + buf_set_byte(b, p0 + 7, 99) + buf_set_byte(b, p0 + 8, 108) + buf_set_byte(b, p0 + 9, 105) + buf_set_byte(b, p0 + 10, 101) + buf_set_byte(b, p0 + 11, 110) + buf_set_byte(b, p0 + 12, 116) + buf_set_byte(b, p0 + 13, 95) + buf_set_byte(b, p0 + 14, 114) + buf_set_byte(b, p0 + 15, 101) + buf_set_byte(b, p0 + 16, 113) + buf_set_byte(b, p0 + 17, 117) + buf_set_byte(b, p0 + 18, 101) + buf_set_byte(b, p0 + 19, 115) + buf_set_byte(b, p0 + 20, 116) + buf_set_byte(b, p0 + 21, 95) + buf_set_byte(b, p0 + 22, 99) + buf_set_byte(b, p0 + 23, 97) + buf_set_byte(b, p0 + 24, 112) + buf_set_byte(b, p0 + 25, 97) + buf_set_byte(b, p0 + 26, 99) + buf_set_byte(b, p0 + 27, 105) + buf_set_byte(b, p0 + 28, 116) + buf_set_byte(b, p0 + 29, 121) + buf_set_byte(b, p0 + 30, 46) + buf_set_byte(b, p0 + 31, 101) + buf_set_byte(b, p0 + 32, 108) + buf_set_byte(b, p0 + 33, 102) + buf_set_byte(b, p0 + 34, 0) in
  (z & 0) + ((p0 + 35));

effect(mmap)
fn app_b14_s2(b:int, p0:int) -> int =
  let z = buf_set_byte(b, p0 + 0, 98) + buf_set_byte(b, p0 + 1, 97) + buf_set_byte(b, p0 + 2, 116) + buf_set_byte(b, p0 + 3, 99) + buf_set_byte(b, p0 + 4, 104) + buf_set_byte(b, p0 + 5, 49) + buf_set_byte(b, p0 + 6, 52) + buf_set_byte(b, p0 + 7, 47) + buf_set_byte(b, p0 + 8, 118) + buf_set_byte(b, p0 + 9, 101) + buf_set_byte(b, p0 + 10, 114) + buf_set_byte(b, p0 + 11, 105) + buf_set_byte(b, p0 + 12, 102) + buf_set_byte(b, p0 + 13, 121) + buf_set_byte(b, p0 + 14, 95) + buf_set_byte(b, p0 + 15, 99) + buf_set_byte(b, p0 + 16, 108) + buf_set_byte(b, p0 + 17, 105) + buf_set_byte(b, p0 + 18, 101) + buf_set_byte(b, p0 + 19, 110) + buf_set_byte(b, p0 + 20, 116) + buf_set_byte(b, p0 + 21, 95) + buf_set_byte(b, p0 + 22, 114) + buf_set_byte(b, p0 + 23, 101) + buf_set_byte(b, p0 + 24, 113) + buf_set_byte(b, p0 + 25, 117) + buf_set_byte(b, p0 + 26, 101) + buf_set_byte(b, p0 + 27, 115) + buf_set_byte(b, p0 + 28, 116) + buf_set_byte(b, p0 + 29, 95) + buf_set_byte(b, p0 + 30, 99) + buf_set_byte(b, p0 + 31, 97) + buf_set_byte(b, p0 + 32, 112) + buf_set_byte(b, p0 + 33, 97) + buf_set_byte(b, p0 + 34, 99) + buf_set_byte(b, p0 + 35, 105) + buf_set_byte(b, p0 + 36, 116) + buf_set_byte(b, p0 + 37, 121) + buf_set_byte(b, p0 + 38, 46) + buf_set_byte(b, p0 + 39, 101) + buf_set_byte(b, p0 + 40, 108) + buf_set_byte(b, p0 + 41, 102) + buf_set_byte(b, p0 + 42, 0) in
  (z & 0) + ((p0 + 43));

effect(mmap, openat, read, close)
fn chk_b14_dir(b:int, p0:int) -> int =
  let _p0 = app_b14_e0(b, p0) in
  let b0 = (_p0 & 0) + (add_pf(b, verify_path_at_3072(b), 4)) in
  let _p1 = app_b14_e1(b0, p0) in
  let b1 = (_p1 & 0) + (add_pf(b0, verify_path_at_3072(b0), 4)) in
  let _p2 = app_b14_e2(b1, p0) in
  let b2 = (_p2 & 0) + (add_pf(b1, verify_path_at_3072(b1), 4)) in
  b2;

effect(mmap, openat, read, close)
fn chk_b14_root(b:int, p0:int) -> int =
  let _p0 = app_b14_s0(b, p0) in
  let b0 = (_p0 & 0) + (add_pf(b, verify_path_at_3072(b), 4)) in
  let _p1 = app_b14_s1(b0, p0) in
  let b1 = (_p1 & 0) + (add_pf(b0, verify_path_at_3072(b0), 4)) in
  let _p2 = app_b14_s2(b1, p0) in
  let b2 = (_p2 & 0) + (add_pf(b1, verify_path_at_3072(b1), 4)) in
  b2;

effect(mmap)
fn app_b15_e0(b:int, p0:int) -> int =
  let z = buf_set_byte(b, p0 + 0, 118) + buf_set_byte(b, p0 + 1, 101) + buf_set_byte(b, p0 + 2, 114) + buf_set_byte(b, p0 + 3, 105) + buf_set_byte(b, p0 + 4, 102) + buf_set_byte(b, p0 + 5, 121) + buf_set_byte(b, p0 + 6, 95) + buf_set_byte(b, p0 + 7, 99) + buf_set_byte(b, p0 + 8, 111) + buf_set_byte(b, p0 + 9, 109) + buf_set_byte(b, p0 + 10, 109) + buf_set_byte(b, p0 + 11, 101) + buf_set_byte(b, p0 + 12, 114) + buf_set_byte(b, p0 + 13, 99) + buf_set_byte(b, p0 + 14, 105) + buf_set_byte(b, p0 + 15, 97) + buf_set_byte(b, p0 + 16, 108) + buf_set_byte(b, p0 + 17, 95) + buf_set_byte(b, p0 + 18, 99) + buf_set_byte(b, p0 + 19, 97) + buf_set_byte(b, p0 + 20, 114) + buf_set_byte(b, p0 + 21, 103) + buf_set_byte(b, p0 + 22, 111) + buf_set_byte(b, p0 + 23, 95) + buf_set_byte(b, p0 + 24, 114) + buf_set_byte(b, p0 + 25, 105) + buf_set_byte(b, p0 + 26, 115) + buf_set_byte(b, p0 + 27, 107) + buf_set_byte(b, p0 + 28, 46) + buf_set_byte(b, p0 + 29, 101) + buf_set_byte(b, p0 + 30, 108) + buf_set_byte(b, p0 + 31, 102) + buf_set_byte(b, p0 + 32, 0) in
  (z & 0) + ((p0 + 33));

effect(mmap)
fn app_b15_s0(b:int, p0:int) -> int =
  let z = buf_set_byte(b, p0 + 0, 98) + buf_set_byte(b, p0 + 1, 97) + buf_set_byte(b, p0 + 2, 116) + buf_set_byte(b, p0 + 3, 99) + buf_set_byte(b, p0 + 4, 104) + buf_set_byte(b, p0 + 5, 49) + buf_set_byte(b, p0 + 6, 53) + buf_set_byte(b, p0 + 7, 47) + buf_set_byte(b, p0 + 8, 118) + buf_set_byte(b, p0 + 9, 101) + buf_set_byte(b, p0 + 10, 114) + buf_set_byte(b, p0 + 11, 105) + buf_set_byte(b, p0 + 12, 102) + buf_set_byte(b, p0 + 13, 121) + buf_set_byte(b, p0 + 14, 95) + buf_set_byte(b, p0 + 15, 99) + buf_set_byte(b, p0 + 16, 111) + buf_set_byte(b, p0 + 17, 109) + buf_set_byte(b, p0 + 18, 109) + buf_set_byte(b, p0 + 19, 101) + buf_set_byte(b, p0 + 20, 114) + buf_set_byte(b, p0 + 21, 99) + buf_set_byte(b, p0 + 22, 105) + buf_set_byte(b, p0 + 23, 97) + buf_set_byte(b, p0 + 24, 108) + buf_set_byte(b, p0 + 25, 95) + buf_set_byte(b, p0 + 26, 99) + buf_set_byte(b, p0 + 27, 97) + buf_set_byte(b, p0 + 28, 114) + buf_set_byte(b, p0 + 29, 103) + buf_set_byte(b, p0 + 30, 111) + buf_set_byte(b, p0 + 31, 95) + buf_set_byte(b, p0 + 32, 114) + buf_set_byte(b, p0 + 33, 105) + buf_set_byte(b, p0 + 34, 115) + buf_set_byte(b, p0 + 35, 107) + buf_set_byte(b, p0 + 36, 46) + buf_set_byte(b, p0 + 37, 101) + buf_set_byte(b, p0 + 38, 108) + buf_set_byte(b, p0 + 39, 102) + buf_set_byte(b, p0 + 40, 0) in
  (z & 0) + ((p0 + 41));

effect(mmap)
fn app_b15_e1(b:int, p0:int) -> int =
  let z = buf_set_byte(b, p0 + 0, 118) + buf_set_byte(b, p0 + 1, 101) + buf_set_byte(b, p0 + 2, 114) + buf_set_byte(b, p0 + 3, 105) + buf_set_byte(b, p0 + 4, 102) + buf_set_byte(b, p0 + 5, 121) + buf_set_byte(b, p0 + 6, 95) + buf_set_byte(b, p0 + 7, 99) + buf_set_byte(b, p0 + 8, 111) + buf_set_byte(b, p0 + 9, 109) + buf_set_byte(b, p0 + 10, 109) + buf_set_byte(b, p0 + 11, 101) + buf_set_byte(b, p0 + 12, 114) + buf_set_byte(b, p0 + 13, 99) + buf_set_byte(b, p0 + 14, 105) + buf_set_byte(b, p0 + 15, 97) + buf_set_byte(b, p0 + 16, 108) + buf_set_byte(b, p0 + 17, 95) + buf_set_byte(b, p0 + 18, 103) + buf_set_byte(b, p0 + 19, 117) + buf_set_byte(b, p0 + 20, 97) + buf_set_byte(b, p0 + 21, 114) + buf_set_byte(b, p0 + 22, 100) + buf_set_byte(b, p0 + 23, 46) + buf_set_byte(b, p0 + 24, 101) + buf_set_byte(b, p0 + 25, 108) + buf_set_byte(b, p0 + 26, 102) + buf_set_byte(b, p0 + 27, 0) in
  (z & 0) + ((p0 + 28));

effect(mmap)
fn app_b15_s1(b:int, p0:int) -> int =
  let z = buf_set_byte(b, p0 + 0, 98) + buf_set_byte(b, p0 + 1, 97) + buf_set_byte(b, p0 + 2, 116) + buf_set_byte(b, p0 + 3, 99) + buf_set_byte(b, p0 + 4, 104) + buf_set_byte(b, p0 + 5, 49) + buf_set_byte(b, p0 + 6, 53) + buf_set_byte(b, p0 + 7, 47) + buf_set_byte(b, p0 + 8, 118) + buf_set_byte(b, p0 + 9, 101) + buf_set_byte(b, p0 + 10, 114) + buf_set_byte(b, p0 + 11, 105) + buf_set_byte(b, p0 + 12, 102) + buf_set_byte(b, p0 + 13, 121) + buf_set_byte(b, p0 + 14, 95) + buf_set_byte(b, p0 + 15, 99) + buf_set_byte(b, p0 + 16, 111) + buf_set_byte(b, p0 + 17, 109) + buf_set_byte(b, p0 + 18, 109) + buf_set_byte(b, p0 + 19, 101) + buf_set_byte(b, p0 + 20, 114) + buf_set_byte(b, p0 + 21, 99) + buf_set_byte(b, p0 + 22, 105) + buf_set_byte(b, p0 + 23, 97) + buf_set_byte(b, p0 + 24, 108) + buf_set_byte(b, p0 + 25, 95) + buf_set_byte(b, p0 + 26, 103) + buf_set_byte(b, p0 + 27, 117) + buf_set_byte(b, p0 + 28, 97) + buf_set_byte(b, p0 + 29, 114) + buf_set_byte(b, p0 + 30, 100) + buf_set_byte(b, p0 + 31, 46) + buf_set_byte(b, p0 + 32, 101) + buf_set_byte(b, p0 + 33, 108) + buf_set_byte(b, p0 + 34, 102) + buf_set_byte(b, p0 + 35, 0) in
  (z & 0) + ((p0 + 36));

effect(mmap)
fn app_b15_e2(b:int, p0:int) -> int =
  let z = buf_set_byte(b, p0 + 0, 118) + buf_set_byte(b, p0 + 1, 101) + buf_set_byte(b, p0 + 2, 114) + buf_set_byte(b, p0 + 3, 105) + buf_set_byte(b, p0 + 4, 102) + buf_set_byte(b, p0 + 5, 121) + buf_set_byte(b, p0 + 6, 95) + buf_set_byte(b, p0 + 7, 99) + buf_set_byte(b, p0 + 8, 111) + buf_set_byte(b, p0 + 9, 109) + buf_set_byte(b, p0 + 10, 109) + buf_set_byte(b, p0 + 11, 101) + buf_set_byte(b, p0 + 12, 114) + buf_set_byte(b, p0 + 13, 99) + buf_set_byte(b, p0 + 14, 105) + buf_set_byte(b, p0 + 15, 97) + buf_set_byte(b, p0 + 16, 108) + buf_set_byte(b, p0 + 17, 95) + buf_set_byte(b, p0 + 18, 104) + buf_set_byte(b, p0 + 19, 111) + buf_set_byte(b, p0 + 20, 108) + buf_set_byte(b, p0 + 21, 100) + buf_set_byte(b, p0 + 22, 95) + buf_set_byte(b, p0 + 23, 114) + buf_set_byte(b, p0 + 24, 101) + buf_set_byte(b, p0 + 25, 118) + buf_set_byte(b, p0 + 26, 97) + buf_set_byte(b, p0 + 27, 108) + buf_set_byte(b, p0 + 28, 105) + buf_set_byte(b, p0 + 29, 100) + buf_set_byte(b, p0 + 30, 97) + buf_set_byte(b, p0 + 31, 116) + buf_set_byte(b, p0 + 32, 105) + buf_set_byte(b, p0 + 33, 111) + buf_set_byte(b, p0 + 34, 110) + buf_set_byte(b, p0 + 35, 46) + buf_set_byte(b, p0 + 36, 101) + buf_set_byte(b, p0 + 37, 108) + buf_set_byte(b, p0 + 38, 102) + buf_set_byte(b, p0 + 39, 0) in
  (z & 0) + ((p0 + 40));

effect(mmap)
fn app_b15_s2(b:int, p0:int) -> int =
  let z = buf_set_byte(b, p0 + 0, 98) + buf_set_byte(b, p0 + 1, 97) + buf_set_byte(b, p0 + 2, 116) + buf_set_byte(b, p0 + 3, 99) + buf_set_byte(b, p0 + 4, 104) + buf_set_byte(b, p0 + 5, 49) + buf_set_byte(b, p0 + 6, 53) + buf_set_byte(b, p0 + 7, 47) + buf_set_byte(b, p0 + 8, 118) + buf_set_byte(b, p0 + 9, 101) + buf_set_byte(b, p0 + 10, 114) + buf_set_byte(b, p0 + 11, 105) + buf_set_byte(b, p0 + 12, 102) + buf_set_byte(b, p0 + 13, 121) + buf_set_byte(b, p0 + 14, 95) + buf_set_byte(b, p0 + 15, 99) + buf_set_byte(b, p0 + 16, 111) + buf_set_byte(b, p0 + 17, 109) + buf_set_byte(b, p0 + 18, 109) + buf_set_byte(b, p0 + 19, 101) + buf_set_byte(b, p0 + 20, 114) + buf_set_byte(b, p0 + 21, 99) + buf_set_byte(b, p0 + 22, 105) + buf_set_byte(b, p0 + 23, 97) + buf_set_byte(b, p0 + 24, 108) + buf_set_byte(b, p0 + 25, 95) + buf_set_byte(b, p0 + 26, 104) + buf_set_byte(b, p0 + 27, 111) + buf_set_byte(b, p0 + 28, 108) + buf_set_byte(b, p0 + 29, 100) + buf_set_byte(b, p0 + 30, 95) + buf_set_byte(b, p0 + 31, 114) + buf_set_byte(b, p0 + 32, 101) + buf_set_byte(b, p0 + 33, 118) + buf_set_byte(b, p0 + 34, 97) + buf_set_byte(b, p0 + 35, 108) + buf_set_byte(b, p0 + 36, 105) + buf_set_byte(b, p0 + 37, 100) + buf_set_byte(b, p0 + 38, 97) + buf_set_byte(b, p0 + 39, 116) + buf_set_byte(b, p0 + 40, 105) + buf_set_byte(b, p0 + 41, 111) + buf_set_byte(b, p0 + 42, 110) + buf_set_byte(b, p0 + 43, 46) + buf_set_byte(b, p0 + 44, 101) + buf_set_byte(b, p0 + 45, 108) + buf_set_byte(b, p0 + 46, 102) + buf_set_byte(b, p0 + 47, 0) in
  (z & 0) + ((p0 + 48));

effect(mmap, openat, read, close)
fn chk_b15_dir(b:int, p0:int) -> int =
  let _p0 = app_b15_e0(b, p0) in
  let b0 = (_p0 & 0) + (add_pf(b, verify_path_at_3072(b), 4)) in
  let _p1 = app_b15_e1(b0, p0) in
  let b1 = (_p1 & 0) + (add_pf(b0, verify_path_at_3072(b0), 4)) in
  let _p2 = app_b15_e2(b1, p0) in
  let b2 = (_p2 & 0) + (add_pf(b1, verify_path_at_3072(b1), 4)) in
  b2;

effect(mmap, openat, read, close)
fn chk_b15_root(b:int, p0:int) -> int =
  let _p0 = app_b15_s0(b, p0) in
  let b0 = (_p0 & 0) + (add_pf(b, verify_path_at_3072(b), 4)) in
  let _p1 = app_b15_s1(b0, p0) in
  let b1 = (_p1 & 0) + (add_pf(b0, verify_path_at_3072(b0), 4)) in
  let _p2 = app_b15_s2(b1, p0) in
  let b2 = (_p2 & 0) + (add_pf(b1, verify_path_at_3072(b1), 4)) in
  b2;

effect(mmap)
fn app_b16_e0(b:int, p0:int) -> int =
  let z = buf_set_byte(b, p0 + 0, 118) + buf_set_byte(b, p0 + 1, 101) + buf_set_byte(b, p0 + 2, 114) + buf_set_byte(b, p0 + 3, 105) + buf_set_byte(b, p0 + 4, 102) + buf_set_byte(b, p0 + 5, 121) + buf_set_byte(b, p0 + 6, 95) + buf_set_byte(b, p0 + 7, 99) + buf_set_byte(b, p0 + 8, 117) + buf_set_byte(b, p0 + 9, 115) + buf_set_byte(b, p0 + 10, 116) + buf_set_byte(b, p0 + 11, 111) + buf_set_byte(b, p0 + 12, 109) + buf_set_byte(b, p0 + 13, 101) + buf_set_byte(b, p0 + 14, 114) + buf_set_byte(b, p0 + 15, 95) + buf_set_byte(b, p0 + 16, 99) + buf_set_byte(b, p0 + 17, 111) + buf_set_byte(b, p0 + 18, 117) + buf_set_byte(b, p0 + 19, 110) + buf_set_byte(b, p0 + 20, 116) + buf_set_byte(b, p0 + 21, 101) + buf_set_byte(b, p0 + 22, 114) + buf_set_byte(b, p0 + 23, 111) + buf_set_byte(b, p0 + 24, 102) + buf_set_byte(b, p0 + 25, 102) + buf_set_byte(b, p0 + 26, 101) + buf_set_byte(b, p0 + 27, 114) + buf_set_byte(b, p0 + 28, 95) + buf_set_byte(b, p0 + 29, 112) + buf_set_byte(b, p0 + 30, 111) + buf_set_byte(b, p0 + 31, 108) + buf_set_byte(b, p0 + 32, 105) + buf_set_byte(b, p0 + 33, 99) + buf_set_byte(b, p0 + 34, 121) + buf_set_byte(b, p0 + 35, 46) + buf_set_byte(b, p0 + 36, 101) + buf_set_byte(b, p0 + 37, 108) + buf_set_byte(b, p0 + 38, 102) + buf_set_byte(b, p0 + 39, 0) in
  (z & 0) + ((p0 + 40));

effect(mmap)
fn app_b16_s0(b:int, p0:int) -> int =
  let z = buf_set_byte(b, p0 + 0, 98) + buf_set_byte(b, p0 + 1, 97) + buf_set_byte(b, p0 + 2, 116) + buf_set_byte(b, p0 + 3, 99) + buf_set_byte(b, p0 + 4, 104) + buf_set_byte(b, p0 + 5, 49) + buf_set_byte(b, p0 + 6, 54) + buf_set_byte(b, p0 + 7, 47) + buf_set_byte(b, p0 + 8, 118) + buf_set_byte(b, p0 + 9, 101) + buf_set_byte(b, p0 + 10, 114) + buf_set_byte(b, p0 + 11, 105) + buf_set_byte(b, p0 + 12, 102) + buf_set_byte(b, p0 + 13, 121) + buf_set_byte(b, p0 + 14, 95) + buf_set_byte(b, p0 + 15, 99) + buf_set_byte(b, p0 + 16, 117) + buf_set_byte(b, p0 + 17, 115) + buf_set_byte(b, p0 + 18, 116) + buf_set_byte(b, p0 + 19, 111) + buf_set_byte(b, p0 + 20, 109) + buf_set_byte(b, p0 + 21, 101) + buf_set_byte(b, p0 + 22, 114) + buf_set_byte(b, p0 + 23, 95) + buf_set_byte(b, p0 + 24, 99) + buf_set_byte(b, p0 + 25, 111) + buf_set_byte(b, p0 + 26, 117) + buf_set_byte(b, p0 + 27, 110) + buf_set_byte(b, p0 + 28, 116) + buf_set_byte(b, p0 + 29, 101) + buf_set_byte(b, p0 + 30, 114) + buf_set_byte(b, p0 + 31, 111) + buf_set_byte(b, p0 + 32, 102) + buf_set_byte(b, p0 + 33, 102) + buf_set_byte(b, p0 + 34, 101) + buf_set_byte(b, p0 + 35, 114) + buf_set_byte(b, p0 + 36, 95) + buf_set_byte(b, p0 + 37, 112) + buf_set_byte(b, p0 + 38, 111) + buf_set_byte(b, p0 + 39, 108) + buf_set_byte(b, p0 + 40, 105) + buf_set_byte(b, p0 + 41, 99) + buf_set_byte(b, p0 + 42, 121) + buf_set_byte(b, p0 + 43, 46) + buf_set_byte(b, p0 + 44, 101) + buf_set_byte(b, p0 + 45, 108) + buf_set_byte(b, p0 + 46, 102) + buf_set_byte(b, p0 + 47, 0) in
  (z & 0) + ((p0 + 48));

effect(mmap)
fn app_b16_e1(b:int, p0:int) -> int =
  let z = buf_set_byte(b, p0 + 0, 118) + buf_set_byte(b, p0 + 1, 101) + buf_set_byte(b, p0 + 2, 114) + buf_set_byte(b, p0 + 3, 105) + buf_set_byte(b, p0 + 4, 102) + buf_set_byte(b, p0 + 5, 121) + buf_set_byte(b, p0 + 6, 95) + buf_set_byte(b, p0 + 7, 105) + buf_set_byte(b, p0 + 8, 110) + buf_set_byte(b, p0 + 9, 116) + buf_set_byte(b, p0 + 10, 101) + buf_set_byte(b, p0 + 11, 114) + buf_set_byte(b, p0 + 12, 110) + buf_set_byte(b, p0 + 13, 97) + buf_set_byte(b, p0 + 14, 116) + buf_set_byte(b, p0 + 15, 105) + buf_set_byte(b, p0 + 16, 111) + buf_set_byte(b, p0 + 17, 110) + buf_set_byte(b, p0 + 18, 97) + buf_set_byte(b, p0 + 19, 108) + buf_set_byte(b, p0 + 20, 95) + buf_set_byte(b, p0 + 21, 113) + buf_set_byte(b, p0 + 22, 117) + buf_set_byte(b, p0 + 23, 111) + buf_set_byte(b, p0 + 24, 116) + buf_set_byte(b, p0 + 25, 101) + buf_set_byte(b, p0 + 26, 95) + buf_set_byte(b, p0 + 27, 99) + buf_set_byte(b, p0 + 28, 117) + buf_set_byte(b, p0 + 29, 114) + buf_set_byte(b, p0 + 30, 114) + buf_set_byte(b, p0 + 31, 101) + buf_set_byte(b, p0 + 32, 110) + buf_set_byte(b, p0 + 33, 99) + buf_set_byte(b, p0 + 34, 121) + buf_set_byte(b, p0 + 35, 46) + buf_set_byte(b, p0 + 36, 101) + buf_set_byte(b, p0 + 37, 108) + buf_set_byte(b, p0 + 38, 102) + buf_set_byte(b, p0 + 39, 0) in
  (z & 0) + ((p0 + 40));

effect(mmap)
fn app_b16_s1(b:int, p0:int) -> int =
  let z = buf_set_byte(b, p0 + 0, 98) + buf_set_byte(b, p0 + 1, 97) + buf_set_byte(b, p0 + 2, 116) + buf_set_byte(b, p0 + 3, 99) + buf_set_byte(b, p0 + 4, 104) + buf_set_byte(b, p0 + 5, 49) + buf_set_byte(b, p0 + 6, 54) + buf_set_byte(b, p0 + 7, 47) + buf_set_byte(b, p0 + 8, 118) + buf_set_byte(b, p0 + 9, 101) + buf_set_byte(b, p0 + 10, 114) + buf_set_byte(b, p0 + 11, 105) + buf_set_byte(b, p0 + 12, 102) + buf_set_byte(b, p0 + 13, 121) + buf_set_byte(b, p0 + 14, 95) + buf_set_byte(b, p0 + 15, 105) + buf_set_byte(b, p0 + 16, 110) + buf_set_byte(b, p0 + 17, 116) + buf_set_byte(b, p0 + 18, 101) + buf_set_byte(b, p0 + 19, 114) + buf_set_byte(b, p0 + 20, 110) + buf_set_byte(b, p0 + 21, 97) + buf_set_byte(b, p0 + 22, 116) + buf_set_byte(b, p0 + 23, 105) + buf_set_byte(b, p0 + 24, 111) + buf_set_byte(b, p0 + 25, 110) + buf_set_byte(b, p0 + 26, 97) + buf_set_byte(b, p0 + 27, 108) + buf_set_byte(b, p0 + 28, 95) + buf_set_byte(b, p0 + 29, 113) + buf_set_byte(b, p0 + 30, 117) + buf_set_byte(b, p0 + 31, 111) + buf_set_byte(b, p0 + 32, 116) + buf_set_byte(b, p0 + 33, 101) + buf_set_byte(b, p0 + 34, 95) + buf_set_byte(b, p0 + 35, 99) + buf_set_byte(b, p0 + 36, 117) + buf_set_byte(b, p0 + 37, 114) + buf_set_byte(b, p0 + 38, 114) + buf_set_byte(b, p0 + 39, 101) + buf_set_byte(b, p0 + 40, 110) + buf_set_byte(b, p0 + 41, 99) + buf_set_byte(b, p0 + 42, 121) + buf_set_byte(b, p0 + 43, 46) + buf_set_byte(b, p0 + 44, 101) + buf_set_byte(b, p0 + 45, 108) + buf_set_byte(b, p0 + 46, 102) + buf_set_byte(b, p0 + 47, 0) in
  (z & 0) + ((p0 + 48));

effect(mmap)
fn app_b16_e2(b:int, p0:int) -> int =
  let z = buf_set_byte(b, p0 + 0, 118) + buf_set_byte(b, p0 + 1, 101) + buf_set_byte(b, p0 + 2, 114) + buf_set_byte(b, p0 + 3, 105) + buf_set_byte(b, p0 + 4, 102) + buf_set_byte(b, p0 + 5, 121) + buf_set_byte(b, p0 + 6, 95) + buf_set_byte(b, p0 + 7, 109) + buf_set_byte(b, p0 + 8, 97) + buf_set_byte(b, p0 + 9, 110) + buf_set_byte(b, p0 + 10, 97) + buf_set_byte(b, p0 + 11, 103) + buf_set_byte(b, p0 + 12, 101) + buf_set_byte(b, p0 + 13, 114) + buf_set_byte(b, p0 + 14, 95) + buf_set_byte(b, p0 + 15, 99) + buf_set_byte(b, p0 + 16, 97) + buf_set_byte(b, p0 + 17, 115) + buf_set_byte(b, p0 + 18, 101) + buf_set_byte(b, p0 + 19, 95) + buf_set_byte(b, p0 + 20, 112) + buf_set_byte(b, p0 + 21, 111) + buf_set_byte(b, p0 + 22, 108) + buf_set_byte(b, p0 + 23, 105) + buf_set_byte(b, p0 + 24, 99) + buf_set_byte(b, p0 + 25, 121) + buf_set_byte(b, p0 + 26, 46) + buf_set_byte(b, p0 + 27, 101) + buf_set_byte(b, p0 + 28, 108) + buf_set_byte(b, p0 + 29, 102) + buf_set_byte(b, p0 + 30, 0) in
  (z & 0) + ((p0 + 31));

effect(mmap)
fn app_b16_s2(b:int, p0:int) -> int =
  let z = buf_set_byte(b, p0 + 0, 98) + buf_set_byte(b, p0 + 1, 97) + buf_set_byte(b, p0 + 2, 116) + buf_set_byte(b, p0 + 3, 99) + buf_set_byte(b, p0 + 4, 104) + buf_set_byte(b, p0 + 5, 49) + buf_set_byte(b, p0 + 6, 54) + buf_set_byte(b, p0 + 7, 47) + buf_set_byte(b, p0 + 8, 118) + buf_set_byte(b, p0 + 9, 101) + buf_set_byte(b, p0 + 10, 114) + buf_set_byte(b, p0 + 11, 105) + buf_set_byte(b, p0 + 12, 102) + buf_set_byte(b, p0 + 13, 121) + buf_set_byte(b, p0 + 14, 95) + buf_set_byte(b, p0 + 15, 109) + buf_set_byte(b, p0 + 16, 97) + buf_set_byte(b, p0 + 17, 110) + buf_set_byte(b, p0 + 18, 97) + buf_set_byte(b, p0 + 19, 103) + buf_set_byte(b, p0 + 20, 101) + buf_set_byte(b, p0 + 21, 114) + buf_set_byte(b, p0 + 22, 95) + buf_set_byte(b, p0 + 23, 99) + buf_set_byte(b, p0 + 24, 97) + buf_set_byte(b, p0 + 25, 115) + buf_set_byte(b, p0 + 26, 101) + buf_set_byte(b, p0 + 27, 95) + buf_set_byte(b, p0 + 28, 112) + buf_set_byte(b, p0 + 29, 111) + buf_set_byte(b, p0 + 30, 108) + buf_set_byte(b, p0 + 31, 105) + buf_set_byte(b, p0 + 32, 99) + buf_set_byte(b, p0 + 33, 121) + buf_set_byte(b, p0 + 34, 46) + buf_set_byte(b, p0 + 35, 101) + buf_set_byte(b, p0 + 36, 108) + buf_set_byte(b, p0 + 37, 102) + buf_set_byte(b, p0 + 38, 0) in
  (z & 0) + ((p0 + 39));

effect(mmap, openat, read, close)
fn chk_b16_dir(b:int, p0:int) -> int =
  let _p0 = app_b16_e0(b, p0) in
  let b0 = (_p0 & 0) + (add_pf(b, verify_path_at_3072(b), 4)) in
  let _p1 = app_b16_e1(b0, p0) in
  let b1 = (_p1 & 0) + (add_pf(b0, verify_path_at_3072(b0), 4)) in
  let _p2 = app_b16_e2(b1, p0) in
  let b2 = (_p2 & 0) + (add_pf(b1, verify_path_at_3072(b1), 4)) in
  b2;

effect(mmap, openat, read, close)
fn chk_b16_root(b:int, p0:int) -> int =
  let _p0 = app_b16_s0(b, p0) in
  let b0 = (_p0 & 0) + (add_pf(b, verify_path_at_3072(b), 4)) in
  let _p1 = app_b16_s1(b0, p0) in
  let b1 = (_p1 & 0) + (add_pf(b0, verify_path_at_3072(b0), 4)) in
  let _p2 = app_b16_s2(b1, p0) in
  let b2 = (_p2 & 0) + (add_pf(b1, verify_path_at_3072(b1), 4)) in
  b2;

effect(mmap)
fn app_b17_e0(b:int, p0:int) -> int =
  let z = buf_set_byte(b, p0 + 0, 118) + buf_set_byte(b, p0 + 1, 101) + buf_set_byte(b, p0 + 2, 114) + buf_set_byte(b, p0 + 3, 105) + buf_set_byte(b, p0 + 4, 102) + buf_set_byte(b, p0 + 5, 121) + buf_set_byte(b, p0 + 6, 95) + buf_set_byte(b, p0 + 7, 109) + buf_set_byte(b, p0 + 8, 101) + buf_set_byte(b, p0 + 9, 115) + buf_set_byte(b, p0 + 10, 115) + buf_set_byte(b, p0 + 11, 101) + buf_set_byte(b, p0 + 12, 110) + buf_set_byte(b, p0 + 13, 103) + buf_set_byte(b, p0 + 14, 101) + buf_set_byte(b, p0 + 15, 114) + buf_set_byte(b, p0 + 16, 95) + buf_set_byte(b, p0 + 17, 105) + buf_set_byte(b, p0 + 18, 100) + buf_set_byte(b, p0 + 19, 101) + buf_set_byte(b, p0 + 20, 110) + buf_set_byte(b, p0 + 21, 116) + buf_set_byte(b, p0 + 22, 105) + buf_set_byte(b, p0 + 23, 116) + buf_set_byte(b, p0 + 24, 121) + buf_set_byte(b, p0 + 25, 95) + buf_set_byte(b, p0 + 26, 112) + buf_set_byte(b, p0 + 27, 111) + buf_set_byte(b, p0 + 28, 108) + buf_set_byte(b, p0 + 29, 105) + buf_set_byte(b, p0 + 30, 99) + buf_set_byte(b, p0 + 31, 121) + buf_set_byte(b, p0 + 32, 46) + buf_set_byte(b, p0 + 33, 101) + buf_set_byte(b, p0 + 34, 108) + buf_set_byte(b, p0 + 35, 102) + buf_set_byte(b, p0 + 36, 0) in
  (z & 0) + ((p0 + 37));

effect(mmap)
fn app_b17_s0(b:int, p0:int) -> int =
  let z = buf_set_byte(b, p0 + 0, 98) + buf_set_byte(b, p0 + 1, 97) + buf_set_byte(b, p0 + 2, 116) + buf_set_byte(b, p0 + 3, 99) + buf_set_byte(b, p0 + 4, 104) + buf_set_byte(b, p0 + 5, 49) + buf_set_byte(b, p0 + 6, 55) + buf_set_byte(b, p0 + 7, 47) + buf_set_byte(b, p0 + 8, 118) + buf_set_byte(b, p0 + 9, 101) + buf_set_byte(b, p0 + 10, 114) + buf_set_byte(b, p0 + 11, 105) + buf_set_byte(b, p0 + 12, 102) + buf_set_byte(b, p0 + 13, 121) + buf_set_byte(b, p0 + 14, 95) + buf_set_byte(b, p0 + 15, 109) + buf_set_byte(b, p0 + 16, 101) + buf_set_byte(b, p0 + 17, 115) + buf_set_byte(b, p0 + 18, 115) + buf_set_byte(b, p0 + 19, 101) + buf_set_byte(b, p0 + 20, 110) + buf_set_byte(b, p0 + 21, 103) + buf_set_byte(b, p0 + 22, 101) + buf_set_byte(b, p0 + 23, 114) + buf_set_byte(b, p0 + 24, 95) + buf_set_byte(b, p0 + 25, 105) + buf_set_byte(b, p0 + 26, 100) + buf_set_byte(b, p0 + 27, 101) + buf_set_byte(b, p0 + 28, 110) + buf_set_byte(b, p0 + 29, 116) + buf_set_byte(b, p0 + 30, 105) + buf_set_byte(b, p0 + 31, 116) + buf_set_byte(b, p0 + 32, 121) + buf_set_byte(b, p0 + 33, 95) + buf_set_byte(b, p0 + 34, 112) + buf_set_byte(b, p0 + 35, 111) + buf_set_byte(b, p0 + 36, 108) + buf_set_byte(b, p0 + 37, 105) + buf_set_byte(b, p0 + 38, 99) + buf_set_byte(b, p0 + 39, 121) + buf_set_byte(b, p0 + 40, 46) + buf_set_byte(b, p0 + 41, 101) + buf_set_byte(b, p0 + 42, 108) + buf_set_byte(b, p0 + 43, 102) + buf_set_byte(b, p0 + 44, 0) in
  (z & 0) + ((p0 + 45));

effect(mmap)
fn app_b17_e1(b:int, p0:int) -> int =
  let z = buf_set_byte(b, p0 + 0, 118) + buf_set_byte(b, p0 + 1, 101) + buf_set_byte(b, p0 + 2, 114) + buf_set_byte(b, p0 + 3, 105) + buf_set_byte(b, p0 + 4, 102) + buf_set_byte(b, p0 + 5, 121) + buf_set_byte(b, p0 + 6, 95) + buf_set_byte(b, p0 + 7, 109) + buf_set_byte(b, p0 + 8, 105) + buf_set_byte(b, p0 + 9, 110) + buf_set_byte(b, p0 + 10, 105) + buf_set_byte(b, p0 + 11, 110) + buf_set_byte(b, p0 + 12, 103) + buf_set_byte(b, p0 + 13, 95) + buf_set_byte(b, p0 + 14, 112) + buf_set_byte(b, p0 + 15, 114) + buf_set_byte(b, p0 + 16, 111) + buf_set_byte(b, p0 + 17, 106) + buf_set_byte(b, p0 + 18, 101) + buf_set_byte(b, p0 + 19, 99) + buf_set_byte(b, p0 + 20, 116) + buf_set_byte(b, p0 + 21, 95) + buf_set_byte(b, p0 + 22, 112) + buf_set_byte(b, p0 + 23, 114) + buf_set_byte(b, p0 + 24, 105) + buf_set_byte(b, p0 + 25, 99) + buf_set_byte(b, p0 + 26, 105) + buf_set_byte(b, p0 + 27, 110) + buf_set_byte(b, p0 + 28, 103) + buf_set_byte(b, p0 + 29, 46) + buf_set_byte(b, p0 + 30, 101) + buf_set_byte(b, p0 + 31, 108) + buf_set_byte(b, p0 + 32, 102) + buf_set_byte(b, p0 + 33, 0) in
  (z & 0) + ((p0 + 34));

effect(mmap)
fn app_b17_s1(b:int, p0:int) -> int =
  let z = buf_set_byte(b, p0 + 0, 98) + buf_set_byte(b, p0 + 1, 97) + buf_set_byte(b, p0 + 2, 116) + buf_set_byte(b, p0 + 3, 99) + buf_set_byte(b, p0 + 4, 104) + buf_set_byte(b, p0 + 5, 49) + buf_set_byte(b, p0 + 6, 55) + buf_set_byte(b, p0 + 7, 47) + buf_set_byte(b, p0 + 8, 118) + buf_set_byte(b, p0 + 9, 101) + buf_set_byte(b, p0 + 10, 114) + buf_set_byte(b, p0 + 11, 105) + buf_set_byte(b, p0 + 12, 102) + buf_set_byte(b, p0 + 13, 121) + buf_set_byte(b, p0 + 14, 95) + buf_set_byte(b, p0 + 15, 109) + buf_set_byte(b, p0 + 16, 105) + buf_set_byte(b, p0 + 17, 110) + buf_set_byte(b, p0 + 18, 105) + buf_set_byte(b, p0 + 19, 110) + buf_set_byte(b, p0 + 20, 103) + buf_set_byte(b, p0 + 21, 95) + buf_set_byte(b, p0 + 22, 112) + buf_set_byte(b, p0 + 23, 114) + buf_set_byte(b, p0 + 24, 111) + buf_set_byte(b, p0 + 25, 106) + buf_set_byte(b, p0 + 26, 101) + buf_set_byte(b, p0 + 27, 99) + buf_set_byte(b, p0 + 28, 116) + buf_set_byte(b, p0 + 29, 95) + buf_set_byte(b, p0 + 30, 112) + buf_set_byte(b, p0 + 31, 114) + buf_set_byte(b, p0 + 32, 105) + buf_set_byte(b, p0 + 33, 99) + buf_set_byte(b, p0 + 34, 105) + buf_set_byte(b, p0 + 35, 110) + buf_set_byte(b, p0 + 36, 103) + buf_set_byte(b, p0 + 37, 46) + buf_set_byte(b, p0 + 38, 101) + buf_set_byte(b, p0 + 39, 108) + buf_set_byte(b, p0 + 40, 102) + buf_set_byte(b, p0 + 41, 0) in
  (z & 0) + ((p0 + 42));

effect(mmap)
fn app_b17_e2(b:int, p0:int) -> int =
  let z = buf_set_byte(b, p0 + 0, 118) + buf_set_byte(b, p0 + 1, 101) + buf_set_byte(b, p0 + 2, 114) + buf_set_byte(b, p0 + 3, 105) + buf_set_byte(b, p0 + 4, 102) + buf_set_byte(b, p0 + 5, 121) + buf_set_byte(b, p0 + 6, 95) + buf_set_byte(b, p0 + 7, 111) + buf_set_byte(b, p0 + 8, 112) + buf_set_byte(b, p0 + 9, 112) + buf_set_byte(b, p0 + 10, 111) + buf_set_byte(b, p0 + 11, 114) + buf_set_byte(b, p0 + 12, 116) + buf_set_byte(b, p0 + 13, 117) + buf_set_byte(b, p0 + 14, 110) + buf_set_byte(b, p0 + 15, 105) + buf_set_byte(b, p0 + 16, 116) + buf_set_byte(b, p0 + 17, 121) + buf_set_byte(b, p0 + 18, 95) + buf_set_byte(b, p0 + 19, 102) + buf_set_byte(b, p0 + 20, 114) + buf_set_byte(b, p0 + 21, 101) + buf_set_byte(b, p0 + 22, 115) + buf_set_byte(b, p0 + 23, 104) + buf_set_byte(b, p0 + 24, 110) + buf_set_byte(b, p0 + 25, 101) + buf_set_byte(b, p0 + 26, 115) + buf_set_byte(b, p0 + 27, 115) + buf_set_byte(b, p0 + 28, 46) + buf_set_byte(b, p0 + 29, 101) + buf_set_byte(b, p0 + 30, 108) + buf_set_byte(b, p0 + 31, 102) + buf_set_byte(b, p0 + 32, 0) in
  (z & 0) + ((p0 + 33));

effect(mmap)
fn app_b17_s2(b:int, p0:int) -> int =
  let z = buf_set_byte(b, p0 + 0, 98) + buf_set_byte(b, p0 + 1, 97) + buf_set_byte(b, p0 + 2, 116) + buf_set_byte(b, p0 + 3, 99) + buf_set_byte(b, p0 + 4, 104) + buf_set_byte(b, p0 + 5, 49) + buf_set_byte(b, p0 + 6, 55) + buf_set_byte(b, p0 + 7, 47) + buf_set_byte(b, p0 + 8, 118) + buf_set_byte(b, p0 + 9, 101) + buf_set_byte(b, p0 + 10, 114) + buf_set_byte(b, p0 + 11, 105) + buf_set_byte(b, p0 + 12, 102) + buf_set_byte(b, p0 + 13, 121) + buf_set_byte(b, p0 + 14, 95) + buf_set_byte(b, p0 + 15, 111) + buf_set_byte(b, p0 + 16, 112) + buf_set_byte(b, p0 + 17, 112) + buf_set_byte(b, p0 + 18, 111) + buf_set_byte(b, p0 + 19, 114) + buf_set_byte(b, p0 + 20, 116) + buf_set_byte(b, p0 + 21, 117) + buf_set_byte(b, p0 + 22, 110) + buf_set_byte(b, p0 + 23, 105) + buf_set_byte(b, p0 + 24, 116) + buf_set_byte(b, p0 + 25, 121) + buf_set_byte(b, p0 + 26, 95) + buf_set_byte(b, p0 + 27, 102) + buf_set_byte(b, p0 + 28, 114) + buf_set_byte(b, p0 + 29, 101) + buf_set_byte(b, p0 + 30, 115) + buf_set_byte(b, p0 + 31, 104) + buf_set_byte(b, p0 + 32, 110) + buf_set_byte(b, p0 + 33, 101) + buf_set_byte(b, p0 + 34, 115) + buf_set_byte(b, p0 + 35, 115) + buf_set_byte(b, p0 + 36, 46) + buf_set_byte(b, p0 + 37, 101) + buf_set_byte(b, p0 + 38, 108) + buf_set_byte(b, p0 + 39, 102) + buf_set_byte(b, p0 + 40, 0) in
  (z & 0) + ((p0 + 41));

effect(mmap, openat, read, close)
fn chk_b17_dir(b:int, p0:int) -> int =
  let _p0 = app_b17_e0(b, p0) in
  let b0 = (_p0 & 0) + (add_pf(b, verify_path_at_3072(b), 4)) in
  let _p1 = app_b17_e1(b0, p0) in
  let b1 = (_p1 & 0) + (add_pf(b0, verify_path_at_3072(b0), 6)) in
  let _p2 = app_b17_e2(b1, p0) in
  let b2 = (_p2 & 0) + (add_pf(b1, verify_path_at_3072(b1), 4)) in
  b2;

effect(mmap, openat, read, close)
fn chk_b17_root(b:int, p0:int) -> int =
  let _p0 = app_b17_s0(b, p0) in
  let b0 = (_p0 & 0) + (add_pf(b, verify_path_at_3072(b), 4)) in
  let _p1 = app_b17_s1(b0, p0) in
  let b1 = (_p1 & 0) + (add_pf(b0, verify_path_at_3072(b0), 6)) in
  let _p2 = app_b17_s2(b1, p0) in
  let b2 = (_p2 & 0) + (add_pf(b1, verify_path_at_3072(b1), 4)) in
  b2;

effect(mmap)
fn app_b18_e0(b:int, p0:int) -> int =
  let z = buf_set_byte(b, p0 + 0, 118) + buf_set_byte(b, p0 + 1, 101) + buf_set_byte(b, p0 + 2, 114) + buf_set_byte(b, p0 + 3, 105) + buf_set_byte(b, p0 + 4, 102) + buf_set_byte(b, p0 + 5, 121) + buf_set_byte(b, p0 + 6, 95) + buf_set_byte(b, p0 + 7, 111) + buf_set_byte(b, p0 + 8, 117) + buf_set_byte(b, p0 + 9, 116) + buf_set_byte(b, p0 + 10, 114) + buf_set_byte(b, p0 + 11, 101) + buf_set_byte(b, p0 + 12, 97) + buf_set_byte(b, p0 + 13, 99) + buf_set_byte(b, p0 + 14, 104) + buf_set_byte(b, p0 + 15, 95) + buf_set_byte(b, p0 + 16, 99) + buf_set_byte(b, p0 + 17, 111) + buf_set_byte(b, p0 + 18, 112) + buf_set_byte(b, p0 + 19, 121) + buf_set_byte(b, p0 + 20, 95) + buf_set_byte(b, p0 + 21, 97) + buf_set_byte(b, p0 + 22, 117) + buf_set_byte(b, p0 + 23, 100) + buf_set_byte(b, p0 + 24, 105) + buf_set_byte(b, p0 + 25, 116) + buf_set_byte(b, p0 + 26, 46) + buf_set_byte(b, p0 + 27, 101) + buf_set_byte(b, p0 + 28, 108) + buf_set_byte(b, p0 + 29, 102) + buf_set_byte(b, p0 + 30, 0) in
  (z & 0) + ((p0 + 31));

