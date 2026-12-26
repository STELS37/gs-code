fn out_list_18(b:int) -> int =
  let b0 = out_ch(b, 66) in
  let b1 = out_ch(b0, 49) in
  let b2 = out_ch(b1, 56) in
  let b3 = out_ch(b2, 124) in
  let b4 = out_ch(b3, 98) in
  let b5 = out_ch(b4, 97) in
  let b6 = out_ch(b5, 116) in
  let b7 = out_ch(b6, 99) in
  let b8 = out_ch(b7, 104) in
  let b9 = out_ch(b8, 49) in
  let b10 = out_ch(b9, 56) in
  let b11 = out_ch(b10, 47) in
  let b12 = out_ch(b11, 110) in
  let b13 = out_ch(b12, 97) in
  let b14 = out_ch(b13, 116) in
  let b15 = out_ch(b14, 105) in
  let b16 = out_ch(b15, 118) in
  let b17 = out_ch(b16, 101) in
  let b18 = out_ch(b17, 95) in
  let b19 = out_ch(b18, 103) in
  let b20 = out_ch(b19, 99) in
  let b21 = out_ch(b20, 95) in
  let b22 = out_ch(b21, 97) in
  let b23 = out_ch(b22, 112) in
  let b24 = out_ch(b23, 112) in
  let b25 = out_ch(b24, 115) in
  let b26 = out_ch(b25, 95) in
  let b27 = out_ch(b26, 103) in
  let b28 = out_ch(b27, 97) in
  let b29 = out_ch(b28, 116) in
  let b30 = out_ch(b29, 101) in
  let b31 = out_ch(b30, 46) in
  let b32 = out_ch(b31, 101) in
  let b33 = out_ch(b32, 108) in
  let b34 = out_ch(b33, 102) in
  let b35 = out_ch(b34, 10) in
  b35;

effect(mmap)
fn setup_batch_19(b:int) -> int =
  let p = rd64(b, 216) in
  let z = buf_set_byte(b, 3072 + p + 0, 98) + buf_set_byte(b, 3072 + p + 1, 97) + buf_set_byte(b, 3072 + p + 2, 116) + buf_set_byte(b, 3072 + p + 3, 99) + buf_set_byte(b, 3072 + p + 4, 104) + buf_set_byte(b, 3072 + p + 5, 49) + buf_set_byte(b, 3072 + p + 6, 57) + buf_set_byte(b, 3072 + p + 7, 47) + buf_set_byte(b, 3072 + p + 8, 110) + buf_set_byte(b, 3072 + p + 9, 97) + buf_set_byte(b, 3072 + p + 10, 116) + buf_set_byte(b, 3072 + p + 11, 105) + buf_set_byte(b, 3072 + p + 12, 118) + buf_set_byte(b, 3072 + p + 13, 101) + buf_set_byte(b, 3072 + p + 14, 95) + buf_set_byte(b, 3072 + p + 15, 103) + buf_set_byte(b, 3072 + p + 16, 99) + buf_set_byte(b, 3072 + p + 17, 95) + buf_set_byte(b, 3072 + p + 18, 99) + buf_set_byte(b, 3072 + p + 19, 111) + buf_set_byte(b, 3072 + p + 20, 109) + buf_set_byte(b, 3072 + p + 21, 112) + buf_set_byte(b, 3072 + p + 22, 111) + buf_set_byte(b, 3072 + p + 23, 115) + buf_set_byte(b, 3072 + p + 24, 101) + buf_set_byte(b, 3072 + p + 25, 95) + buf_set_byte(b, 3072 + p + 26, 99) + buf_set_byte(b, 3072 + p + 27, 104) + buf_set_byte(b, 3072 + p + 28, 97) + buf_set_byte(b, 3072 + p + 29, 116) + buf_set_byte(b, 3072 + p + 30, 95) + buf_set_byte(b, 3072 + p + 31, 103) + buf_set_byte(b, 3072 + p + 32, 97) + buf_set_byte(b, 3072 + p + 33, 116) + buf_set_byte(b, 3072 + p + 34, 101) + buf_set_byte(b, 3072 + p + 35, 46) + buf_set_byte(b, 3072 + p + 36, 101) + buf_set_byte(b, 3072 + p + 37, 108) + buf_set_byte(b, 3072 + p + 38, 102) + buf_set_byte(b, 3072 + p + 39, 0) +
          buf_set_byte(b, 3584 + p + 0, 98) + buf_set_byte(b, 3584 + p + 1, 97) + buf_set_byte(b, 3584 + p + 2, 116) + buf_set_byte(b, 3584 + p + 3, 99) + buf_set_byte(b, 3584 + p + 4, 104) + buf_set_byte(b, 3584 + p + 5, 49) + buf_set_byte(b, 3584 + p + 6, 57) + buf_set_byte(b, 3584 + p + 7, 47) + buf_set_byte(b, 3584 + p + 8, 83) + buf_set_byte(b, 3584 + p + 9, 72) + buf_set_byte(b, 3584 + p + 10, 65) + buf_set_byte(b, 3584 + p + 11, 50) + buf_set_byte(b, 3584 + p + 12, 53) + buf_set_byte(b, 3584 + p + 13, 54) + buf_set_byte(b, 3584 + p + 14, 83) + buf_set_byte(b, 3584 + p + 15, 85) + buf_set_byte(b, 3584 + p + 16, 77) + buf_set_byte(b, 3584 + p + 17, 83) + buf_set_byte(b, 3584 + p + 18, 0) +
          buf_set_byte(b, 4096 + 0, 110) + buf_set_byte(b, 4096 + 1, 97) + buf_set_byte(b, 4096 + 2, 116) + buf_set_byte(b, 4096 + 3, 105) + buf_set_byte(b, 4096 + 4, 118) + buf_set_byte(b, 4096 + 5, 101) + buf_set_byte(b, 4096 + 6, 95) + buf_set_byte(b, 4096 + 7, 103) + buf_set_byte(b, 4096 + 8, 99) + buf_set_byte(b, 4096 + 9, 95) + buf_set_byte(b, 4096 + 10, 99) + buf_set_byte(b, 4096 + 11, 111) + buf_set_byte(b, 4096 + 12, 109) + buf_set_byte(b, 4096 + 13, 112) + buf_set_byte(b, 4096 + 14, 111) + buf_set_byte(b, 4096 + 15, 115) + buf_set_byte(b, 4096 + 16, 101) + buf_set_byte(b, 4096 + 17, 95) + buf_set_byte(b, 4096 + 18, 99) + buf_set_byte(b, 4096 + 19, 104) + buf_set_byte(b, 4096 + 20, 97) + buf_set_byte(b, 4096 + 21, 116) + buf_set_byte(b, 4096 + 22, 95) + buf_set_byte(b, 4096 + 23, 103) + buf_set_byte(b, 4096 + 24, 97) + buf_set_byte(b, 4096 + 25, 116) + buf_set_byte(b, 4096 + 26, 101) + buf_set_byte(b, 4096 + 27, 46) + buf_set_byte(b, 4096 + 28, 101) + buf_set_byte(b, 4096 + 29, 108) + buf_set_byte(b, 4096 + 30, 102) + buf_set_byte(b, 4096 + 31, 0) +
          wr64(b, 232, 31) in
  z != 999999999 ? b : b;
effect(mmap)
fn out_list_19(b:int) -> int =
  let b0 = out_ch(b, 66) in
  let b1 = out_ch(b0, 49) in
  let b2 = out_ch(b1, 57) in
  let b3 = out_ch(b2, 124) in
  let b4 = out_ch(b3, 98) in
  let b5 = out_ch(b4, 97) in
  let b6 = out_ch(b5, 116) in
  let b7 = out_ch(b6, 99) in
  let b8 = out_ch(b7, 104) in
  let b9 = out_ch(b8, 49) in
  let b10 = out_ch(b9, 57) in
  let b11 = out_ch(b10, 47) in
  let b12 = out_ch(b11, 110) in
  let b13 = out_ch(b12, 97) in
  let b14 = out_ch(b13, 116) in
  let b15 = out_ch(b14, 105) in
  let b16 = out_ch(b15, 118) in
  let b17 = out_ch(b16, 101) in
  let b18 = out_ch(b17, 95) in
  let b19 = out_ch(b18, 103) in
  let b20 = out_ch(b19, 99) in
  let b21 = out_ch(b20, 95) in
  let b22 = out_ch(b21, 99) in
  let b23 = out_ch(b22, 111) in
  let b24 = out_ch(b23, 109) in
  let b25 = out_ch(b24, 112) in
  let b26 = out_ch(b25, 111) in
  let b27 = out_ch(b26, 115) in
  let b28 = out_ch(b27, 101) in
  let b29 = out_ch(b28, 95) in
  let b30 = out_ch(b29, 99) in
  let b31 = out_ch(b30, 104) in
  let b32 = out_ch(b31, 97) in
  let b33 = out_ch(b32, 116) in
  let b34 = out_ch(b33, 95) in
  let b35 = out_ch(b34, 103) in
  let b36 = out_ch(b35, 97) in
  let b37 = out_ch(b36, 116) in
  let b38 = out_ch(b37, 101) in
  let b39 = out_ch(b38, 46) in
  let b40 = out_ch(b39, 101) in
  let b41 = out_ch(b40, 108) in
  let b42 = out_ch(b41, 102) in
  let b43 = out_ch(b42, 10) in
  b43;

effect(mmap)
fn setup_batch_20(b:int) -> int =
  let p = rd64(b, 216) in
  let z = buf_set_byte(b, 3072 + p + 0, 98) + buf_set_byte(b, 3072 + p + 1, 97) + buf_set_byte(b, 3072 + p + 2, 116) + buf_set_byte(b, 3072 + p + 3, 99) + buf_set_byte(b, 3072 + p + 4, 104) + buf_set_byte(b, 3072 + p + 5, 50) + buf_set_byte(b, 3072 + p + 6, 48) + buf_set_byte(b, 3072 + p + 7, 47) + buf_set_byte(b, 3072 + p + 8, 110) + buf_set_byte(b, 3072 + p + 9, 97) + buf_set_byte(b, 3072 + p + 10, 116) + buf_set_byte(b, 3072 + p + 11, 105) + buf_set_byte(b, 3072 + p + 12, 118) + buf_set_byte(b, 3072 + p + 13, 101) + buf_set_byte(b, 3072 + p + 14, 95) + buf_set_byte(b, 3072 + p + 15, 112) + buf_set_byte(b, 3072 + p + 16, 114) + buf_set_byte(b, 3072 + p + 17, 111) + buf_set_byte(b, 3072 + p + 18, 116) + buf_set_byte(b, 3072 + p + 19, 111) + buf_set_byte(b, 3072 + p + 20, 95) + buf_set_byte(b, 3072 + p + 21, 114) + buf_set_byte(b, 3072 + p + 22, 111) + buf_set_byte(b, 3072 + p + 23, 117) + buf_set_byte(b, 3072 + p + 24, 116) + buf_set_byte(b, 3072 + p + 25, 101) + buf_set_byte(b, 3072 + p + 26, 115) + buf_set_byte(b, 3072 + p + 27, 95) + buf_set_byte(b, 3072 + p + 28, 103) + buf_set_byte(b, 3072 + p + 29, 97) + buf_set_byte(b, 3072 + p + 30, 116) + buf_set_byte(b, 3072 + p + 31, 101) + buf_set_byte(b, 3072 + p + 32, 46) + buf_set_byte(b, 3072 + p + 33, 101) + buf_set_byte(b, 3072 + p + 34, 108) + buf_set_byte(b, 3072 + p + 35, 102) + buf_set_byte(b, 3072 + p + 36, 0) +
          buf_set_byte(b, 3584 + p + 0, 98) + buf_set_byte(b, 3584 + p + 1, 97) + buf_set_byte(b, 3584 + p + 2, 116) + buf_set_byte(b, 3584 + p + 3, 99) + buf_set_byte(b, 3584 + p + 4, 104) + buf_set_byte(b, 3584 + p + 5, 50) + buf_set_byte(b, 3584 + p + 6, 48) + buf_set_byte(b, 3584 + p + 7, 47) + buf_set_byte(b, 3584 + p + 8, 83) + buf_set_byte(b, 3584 + p + 9, 72) + buf_set_byte(b, 3584 + p + 10, 65) + buf_set_byte(b, 3584 + p + 11, 50) + buf_set_byte(b, 3584 + p + 12, 53) + buf_set_byte(b, 3584 + p + 13, 54) + buf_set_byte(b, 3584 + p + 14, 83) + buf_set_byte(b, 3584 + p + 15, 85) + buf_set_byte(b, 3584 + p + 16, 77) + buf_set_byte(b, 3584 + p + 17, 83) + buf_set_byte(b, 3584 + p + 18, 0) +
          buf_set_byte(b, 4096 + 0, 110) + buf_set_byte(b, 4096 + 1, 97) + buf_set_byte(b, 4096 + 2, 116) + buf_set_byte(b, 4096 + 3, 105) + buf_set_byte(b, 4096 + 4, 118) + buf_set_byte(b, 4096 + 5, 101) + buf_set_byte(b, 4096 + 6, 95) + buf_set_byte(b, 4096 + 7, 112) + buf_set_byte(b, 4096 + 8, 114) + buf_set_byte(b, 4096 + 9, 111) + buf_set_byte(b, 4096 + 10, 116) + buf_set_byte(b, 4096 + 11, 111) + buf_set_byte(b, 4096 + 12, 95) + buf_set_byte(b, 4096 + 13, 114) + buf_set_byte(b, 4096 + 14, 111) + buf_set_byte(b, 4096 + 15, 117) + buf_set_byte(b, 4096 + 16, 116) + buf_set_byte(b, 4096 + 17, 101) + buf_set_byte(b, 4096 + 18, 115) + buf_set_byte(b, 4096 + 19, 95) + buf_set_byte(b, 4096 + 20, 103) + buf_set_byte(b, 4096 + 21, 97) + buf_set_byte(b, 4096 + 22, 116) + buf_set_byte(b, 4096 + 23, 101) + buf_set_byte(b, 4096 + 24, 46) + buf_set_byte(b, 4096 + 25, 101) + buf_set_byte(b, 4096 + 26, 108) + buf_set_byte(b, 4096 + 27, 102) + buf_set_byte(b, 4096 + 28, 0) +
          wr64(b, 232, 28) in
  z != 999999999 ? b : b;
effect(mmap)
fn out_list_20(b:int) -> int =
  let b0 = out_ch(b, 66) in
  let b1 = out_ch(b0, 50) in
  let b2 = out_ch(b1, 48) in
  let b3 = out_ch(b2, 124) in
  let b4 = out_ch(b3, 98) in
  let b5 = out_ch(b4, 97) in
  let b6 = out_ch(b5, 116) in
  let b7 = out_ch(b6, 99) in
  let b8 = out_ch(b7, 104) in
  let b9 = out_ch(b8, 50) in
  let b10 = out_ch(b9, 48) in
  let b11 = out_ch(b10, 47) in
  let b12 = out_ch(b11, 110) in
  let b13 = out_ch(b12, 97) in
  let b14 = out_ch(b13, 116) in
  let b15 = out_ch(b14, 105) in
  let b16 = out_ch(b15, 118) in
  let b17 = out_ch(b16, 101) in
  let b18 = out_ch(b17, 95) in
  let b19 = out_ch(b18, 112) in
  let b20 = out_ch(b19, 114) in
  let b21 = out_ch(b20, 111) in
  let b22 = out_ch(b21, 116) in
  let b23 = out_ch(b22, 111) in
  let b24 = out_ch(b23, 95) in
  let b25 = out_ch(b24, 114) in
  let b26 = out_ch(b25, 111) in
  let b27 = out_ch(b26, 117) in
  let b28 = out_ch(b27, 116) in
  let b29 = out_ch(b28, 101) in
  let b30 = out_ch(b29, 115) in
  let b31 = out_ch(b30, 95) in
  let b32 = out_ch(b31, 103) in
  let b33 = out_ch(b32, 97) in
  let b34 = out_ch(b33, 116) in
  let b35 = out_ch(b34, 101) in
  let b36 = out_ch(b35, 46) in
  let b37 = out_ch(b36, 101) in
  let b38 = out_ch(b37, 108) in
  let b39 = out_ch(b38, 102) in
  let b40 = out_ch(b39, 10) in
  b40;

effect(mmap)
fn setup_batch_21(b:int) -> int =
  let p = rd64(b, 216) in
  let z = buf_set_byte(b, 3072 + p + 0, 98) + buf_set_byte(b, 3072 + p + 1, 97) + buf_set_byte(b, 3072 + p + 2, 116) + buf_set_byte(b, 3072 + p + 3, 99) + buf_set_byte(b, 3072 + p + 4, 104) + buf_set_byte(b, 3072 + p + 5, 50) + buf_set_byte(b, 3072 + p + 6, 49) + buf_set_byte(b, 3072 + p + 7, 47) + buf_set_byte(b, 3072 + p + 8, 110) + buf_set_byte(b, 3072 + p + 9, 97) + buf_set_byte(b, 3072 + p + 10, 116) + buf_set_byte(b, 3072 + p + 11, 105) + buf_set_byte(b, 3072 + p + 12, 118) + buf_set_byte(b, 3072 + p + 13, 101) + buf_set_byte(b, 3072 + p + 14, 95) + buf_set_byte(b, 3072 + p + 15, 112) + buf_set_byte(b, 3072 + p + 16, 103) + buf_set_byte(b, 3072 + p + 17, 95) + buf_set_byte(b, 3072 + p + 18, 115) + buf_set_byte(b, 3072 + p + 19, 99) + buf_set_byte(b, 3072 + p + 20, 114) + buf_set_byte(b, 3072 + p + 21, 97) + buf_set_byte(b, 3072 + p + 22, 109) + buf_set_byte(b, 3072 + p + 23, 95) + buf_set_byte(b, 3072 + p + 24, 99) + buf_set_byte(b, 3072 + p + 25, 111) + buf_set_byte(b, 3072 + p + 26, 109) + buf_set_byte(b, 3072 + p + 27, 112) + buf_set_byte(b, 3072 + p + 28, 95) + buf_set_byte(b, 3072 + p + 29, 103) + buf_set_byte(b, 3072 + p + 30, 97) + buf_set_byte(b, 3072 + p + 31, 116) + buf_set_byte(b, 3072 + p + 32, 101) + buf_set_byte(b, 3072 + p + 33, 46) + buf_set_byte(b, 3072 + p + 34, 101) + buf_set_byte(b, 3072 + p + 35, 108) + buf_set_byte(b, 3072 + p + 36, 102) + buf_set_byte(b, 3072 + p + 37, 0) +
          buf_set_byte(b, 3584 + p + 0, 98) + buf_set_byte(b, 3584 + p + 1, 97) + buf_set_byte(b, 3584 + p + 2, 116) + buf_set_byte(b, 3584 + p + 3, 99) + buf_set_byte(b, 3584 + p + 4, 104) + buf_set_byte(b, 3584 + p + 5, 50) + buf_set_byte(b, 3584 + p + 6, 49) + buf_set_byte(b, 3584 + p + 7, 47) + buf_set_byte(b, 3584 + p + 8, 83) + buf_set_byte(b, 3584 + p + 9, 72) + buf_set_byte(b, 3584 + p + 10, 65) + buf_set_byte(b, 3584 + p + 11, 50) + buf_set_byte(b, 3584 + p + 12, 53) + buf_set_byte(b, 3584 + p + 13, 54) + buf_set_byte(b, 3584 + p + 14, 83) + buf_set_byte(b, 3584 + p + 15, 85) + buf_set_byte(b, 3584 + p + 16, 77) + buf_set_byte(b, 3584 + p + 17, 83) + buf_set_byte(b, 3584 + p + 18, 0) +
          buf_set_byte(b, 4096 + 0, 110) + buf_set_byte(b, 4096 + 1, 97) + buf_set_byte(b, 4096 + 2, 116) + buf_set_byte(b, 4096 + 3, 105) + buf_set_byte(b, 4096 + 4, 118) + buf_set_byte(b, 4096 + 5, 101) + buf_set_byte(b, 4096 + 6, 95) + buf_set_byte(b, 4096 + 7, 112) + buf_set_byte(b, 4096 + 8, 103) + buf_set_byte(b, 4096 + 9, 95) + buf_set_byte(b, 4096 + 10, 115) + buf_set_byte(b, 4096 + 11, 99) + buf_set_byte(b, 4096 + 12, 114) + buf_set_byte(b, 4096 + 13, 97) + buf_set_byte(b, 4096 + 14, 109) + buf_set_byte(b, 4096 + 15, 95) + buf_set_byte(b, 4096 + 16, 99) + buf_set_byte(b, 4096 + 17, 111) + buf_set_byte(b, 4096 + 18, 109) + buf_set_byte(b, 4096 + 19, 112) + buf_set_byte(b, 4096 + 20, 95) + buf_set_byte(b, 4096 + 21, 103) + buf_set_byte(b, 4096 + 22, 97) + buf_set_byte(b, 4096 + 23, 116) + buf_set_byte(b, 4096 + 24, 101) + buf_set_byte(b, 4096 + 25, 46) + buf_set_byte(b, 4096 + 26, 101) + buf_set_byte(b, 4096 + 27, 108) + buf_set_byte(b, 4096 + 28, 102) + buf_set_byte(b, 4096 + 29, 0) +
          wr64(b, 232, 29) in
  z != 999999999 ? b : b;
effect(mmap)
fn out_list_21(b:int) -> int =
  let b0 = out_ch(b, 66) in
  let b1 = out_ch(b0, 50) in
  let b2 = out_ch(b1, 49) in
  let b3 = out_ch(b2, 124) in
  let b4 = out_ch(b3, 98) in
  let b5 = out_ch(b4, 97) in
  let b6 = out_ch(b5, 116) in
  let b7 = out_ch(b6, 99) in
  let b8 = out_ch(b7, 104) in
  let b9 = out_ch(b8, 50) in
  let b10 = out_ch(b9, 49) in
  let b11 = out_ch(b10, 47) in
  let b12 = out_ch(b11, 110) in
  let b13 = out_ch(b12, 97) in
  let b14 = out_ch(b13, 116) in
  let b15 = out_ch(b14, 105) in
  let b16 = out_ch(b15, 118) in
  let b17 = out_ch(b16, 101) in
  let b18 = out_ch(b17, 95) in
  let b19 = out_ch(b18, 112) in
  let b20 = out_ch(b19, 103) in
  let b21 = out_ch(b20, 95) in
  let b22 = out_ch(b21, 115) in
  let b23 = out_ch(b22, 99) in
  let b24 = out_ch(b23, 114) in
  let b25 = out_ch(b24, 97) in
  let b26 = out_ch(b25, 109) in
  let b27 = out_ch(b26, 95) in
  let b28 = out_ch(b27, 99) in
  let b29 = out_ch(b28, 111) in
  let b30 = out_ch(b29, 109) in
  let b31 = out_ch(b30, 112) in
  let b32 = out_ch(b31, 95) in
  let b33 = out_ch(b32, 103) in
  let b34 = out_ch(b33, 97) in
  let b35 = out_ch(b34, 116) in
  let b36 = out_ch(b35, 101) in
  let b37 = out_ch(b36, 46) in
  let b38 = out_ch(b37, 101) in
  let b39 = out_ch(b38, 108) in
  let b40 = out_ch(b39, 102) in
  let b41 = out_ch(b40, 10) in
  b41;

effect(mmap)
fn setup_batch_22(b:int) -> int =
  let p = rd64(b, 216) in
  let z = buf_set_byte(b, 3072 + p + 0, 98) + buf_set_byte(b, 3072 + p + 1, 97) + buf_set_byte(b, 3072 + p + 2, 116) + buf_set_byte(b, 3072 + p + 3, 99) + buf_set_byte(b, 3072 + p + 4, 104) + buf_set_byte(b, 3072 + p + 5, 50) + buf_set_byte(b, 3072 + p + 6, 50) + buf_set_byte(b, 3072 + p + 7, 47) + buf_set_byte(b, 3072 + p + 8, 110) + buf_set_byte(b, 3072 + p + 9, 97) + buf_set_byte(b, 3072 + p + 10, 116) + buf_set_byte(b, 3072 + p + 11, 105) + buf_set_byte(b, 3072 + p + 12, 118) + buf_set_byte(b, 3072 + p + 13, 101) + buf_set_byte(b, 3072 + p + 14, 95) + buf_set_byte(b, 3072 + p + 15, 116) + buf_set_byte(b, 3072 + p + 16, 101) + buf_set_byte(b, 3072 + p + 17, 110) + buf_set_byte(b, 3072 + p + 18, 115) + buf_set_byte(b, 3072 + p + 19, 111) + buf_set_byte(b, 3072 + p + 20, 114) + buf_set_byte(b, 3072 + p + 21, 95) + buf_set_byte(b, 3072 + p + 22, 103) + buf_set_byte(b, 3072 + p + 23, 114) + buf_set_byte(b, 3072 + p + 24, 97) + buf_set_byte(b, 3072 + p + 25, 112) + buf_set_byte(b, 3072 + p + 26, 104) + buf_set_byte(b, 3072 + p + 27, 115) + buf_set_byte(b, 3072 + p + 28, 95) + buf_set_byte(b, 3072 + p + 29, 103) + buf_set_byte(b, 3072 + p + 30, 97) + buf_set_byte(b, 3072 + p + 31, 116) + buf_set_byte(b, 3072 + p + 32, 101) + buf_set_byte(b, 3072 + p + 33, 46) + buf_set_byte(b, 3072 + p + 34, 101) + buf_set_byte(b, 3072 + p + 35, 108) + buf_set_byte(b, 3072 + p + 36, 102) + buf_set_byte(b, 3072 + p + 37, 0) +
          buf_set_byte(b, 3584 + p + 0, 98) + buf_set_byte(b, 3584 + p + 1, 97) + buf_set_byte(b, 3584 + p + 2, 116) + buf_set_byte(b, 3584 + p + 3, 99) + buf_set_byte(b, 3584 + p + 4, 104) + buf_set_byte(b, 3584 + p + 5, 50) + buf_set_byte(b, 3584 + p + 6, 50) + buf_set_byte(b, 3584 + p + 7, 47) + buf_set_byte(b, 3584 + p + 8, 83) + buf_set_byte(b, 3584 + p + 9, 72) + buf_set_byte(b, 3584 + p + 10, 65) + buf_set_byte(b, 3584 + p + 11, 50) + buf_set_byte(b, 3584 + p + 12, 53) + buf_set_byte(b, 3584 + p + 13, 54) + buf_set_byte(b, 3584 + p + 14, 83) + buf_set_byte(b, 3584 + p + 15, 85) + buf_set_byte(b, 3584 + p + 16, 77) + buf_set_byte(b, 3584 + p + 17, 83) + buf_set_byte(b, 3584 + p + 18, 0) +
          buf_set_byte(b, 4096 + 0, 110) + buf_set_byte(b, 4096 + 1, 97) + buf_set_byte(b, 4096 + 2, 116) + buf_set_byte(b, 4096 + 3, 105) + buf_set_byte(b, 4096 + 4, 118) + buf_set_byte(b, 4096 + 5, 101) + buf_set_byte(b, 4096 + 6, 95) + buf_set_byte(b, 4096 + 7, 116) + buf_set_byte(b, 4096 + 8, 101) + buf_set_byte(b, 4096 + 9, 110) + buf_set_byte(b, 4096 + 10, 115) + buf_set_byte(b, 4096 + 11, 111) + buf_set_byte(b, 4096 + 12, 114) + buf_set_byte(b, 4096 + 13, 95) + buf_set_byte(b, 4096 + 14, 103) + buf_set_byte(b, 4096 + 15, 114) + buf_set_byte(b, 4096 + 16, 97) + buf_set_byte(b, 4096 + 17, 112) + buf_set_byte(b, 4096 + 18, 104) + buf_set_byte(b, 4096 + 19, 115) + buf_set_byte(b, 4096 + 20, 95) + buf_set_byte(b, 4096 + 21, 103) + buf_set_byte(b, 4096 + 22, 97) + buf_set_byte(b, 4096 + 23, 116) + buf_set_byte(b, 4096 + 24, 101) + buf_set_byte(b, 4096 + 25, 46) + buf_set_byte(b, 4096 + 26, 101) + buf_set_byte(b, 4096 + 27, 108) + buf_set_byte(b, 4096 + 28, 102) + buf_set_byte(b, 4096 + 29, 0) +
          wr64(b, 232, 29) in
  z != 999999999 ? b : b;
effect(mmap)
fn out_list_22(b:int) -> int =
  let b0 = out_ch(b, 66) in
  let b1 = out_ch(b0, 50) in
  let b2 = out_ch(b1, 50) in
  let b3 = out_ch(b2, 124) in
  let b4 = out_ch(b3, 98) in
  let b5 = out_ch(b4, 97) in
  let b6 = out_ch(b5, 116) in
  let b7 = out_ch(b6, 99) in
  let b8 = out_ch(b7, 104) in
  let b9 = out_ch(b8, 50) in
  let b10 = out_ch(b9, 50) in
  let b11 = out_ch(b10, 47) in
  let b12 = out_ch(b11, 110) in
  let b13 = out_ch(b12, 97) in
  let b14 = out_ch(b13, 116) in
  let b15 = out_ch(b14, 105) in
  let b16 = out_ch(b15, 118) in
  let b17 = out_ch(b16, 101) in
  let b18 = out_ch(b17, 95) in
  let b19 = out_ch(b18, 116) in
  let b20 = out_ch(b19, 101) in
  let b21 = out_ch(b20, 110) in
  let b22 = out_ch(b21, 115) in
  let b23 = out_ch(b22, 111) in
  let b24 = out_ch(b23, 114) in
  let b25 = out_ch(b24, 95) in
  let b26 = out_ch(b25, 103) in
  let b27 = out_ch(b26, 114) in
  let b28 = out_ch(b27, 97) in
  let b29 = out_ch(b28, 112) in
  let b30 = out_ch(b29, 104) in
  let b31 = out_ch(b30, 115) in
  let b32 = out_ch(b31, 95) in
  let b33 = out_ch(b32, 103) in
  let b34 = out_ch(b33, 97) in
  let b35 = out_ch(b34, 116) in
  let b36 = out_ch(b35, 101) in
  let b37 = out_ch(b36, 46) in
  let b38 = out_ch(b37, 101) in
  let b39 = out_ch(b38, 108) in
  let b40 = out_ch(b39, 102) in
  let b41 = out_ch(b40, 10) in
  b41;
effect(mmap)
fn setup_batch_id(b:int, bid:int) -> int =
  bid == 1 ? setup_batch_1(b) :
  bid == 2 ? setup_batch_2(b) :
  bid == 3 ? setup_batch_3(b) :
  bid == 4 ? setup_batch_4(b) :
  bid == 5 ? setup_batch_5(b) :
  bid == 6 ? setup_batch_6(b) :
  bid == 7 ? setup_batch_7(b) :
  bid == 8 ? setup_batch_8(b) :
  bid == 9 ? setup_batch_9(b) :
  bid == 10 ? setup_batch_10(b) :
  bid == 11 ? setup_batch_11(b) :
  bid == 12 ? setup_batch_12(b) :
  bid == 13 ? setup_batch_13(b) :
  bid == 14 ? setup_batch_14(b) :
  bid == 15 ? setup_batch_15(b) :
  bid == 16 ? setup_batch_16(b) :
  bid == 17 ? setup_batch_17(b) :
  bid == 18 ? setup_batch_18(b) :
  bid == 19 ? setup_batch_19(b) :
  bid == 20 ? setup_batch_20(b) :
  bid == 21 ? setup_batch_21(b) :
  bid == 22 ? setup_batch_22(b) :
  b;

effect(mmap, openat, read, close)
fn run_one_acc(b:int, bid:int) -> int =
  let b1 = setup_batch_id(b, bid) in
  let rc = verify_current_batch(b1) in
  let z = rc == 0 ? wr64(b1, 48, rd64(b1, 48) + 1) :
    (wr64(b1, 56, rd64(b1, 56) + 1) + (rd64(b1, 64) == 0 ? wr64(b1, 64, rc) : 0)) in
  z != 999999999 ? b1 : b1;

effect(mmap, openat, read, close)
fn verify_all_step(b:int, i:int) -> int = run_one_acc(b, i + 1);

effect(mmap, write)
fn emit_list(b:int) -> int =
  let l1 = out_list_1(b) in
  let l2 = out_list_2(l1) in
  let l3 = out_list_3(l2) in
  let l4 = out_list_4(l3) in
  let l5 = out_list_5(l4) in
  let l6 = out_list_6(l5) in
  let l7 = out_list_7(l6) in
  let l8 = out_list_8(l7) in
  let l9 = out_list_9(l8) in
  let l10 = out_list_10(l9) in
  let l11 = out_list_11(l10) in
  let l12 = out_list_12(l11) in
  let l13 = out_list_13(l12) in
  let l14 = out_list_14(l13) in
  let l15 = out_list_15(l14) in
  let l16 = out_list_16(l15) in
  let l17 = out_list_17(l16) in
  let l18 = out_list_18(l17) in
  let l19 = out_list_19(l18) in
  let l20 = out_list_20(l19) in
  let l21 = out_list_21(l20) in
  let l22 = out_list_22(l21) in
  flush_out(l22);

effect(mmap)
fn mode_selftest(b:int) -> int =
  let b1 = sha256_buf_hex(b, 2048, 0) in
  let ok1 = sha_eq_empty(b1) in
  let z0 = buf_set_byte(b1, 2048, 97) + buf_set_byte(b1, 2049, 98) + buf_set_byte(b1, 2050, 99) in
  let b2 = z0 != 999999999 ? sha256_buf_hex(b1, 2048, 3) : b1 in
  let ok2 = sha_eq_abc(b2) in
  (ok1 == 1 && ok2 == 1) ? 0 : 30;

effect(mmap, openat, read, write, close)
fn main() -> int =
  let b = sys_mmap_rw(2097152) in
  let argc = cli_argc() in
  argc < 2 ? 2 :
  (arg_eq_selftest(1) == 1 && argc == 2 ?
    (let rc = mode_selftest(b) in
     rc != 0 ? rc : (let z = wr64(b, 208, 0) in let f = flush_out(out_selftest_ok(z != 999999999 ? b : b)) in f != 0 ? 0 : 0)) :
  (arg_eq_list(1) == 1 && argc == 2 ?
    (let z = wr64(b, 208, 0) in let f = emit_list(z != 999999999 ? b : b) in f != 0 ? 0 : 0) :
  (arg_eq_verify_one(1) == 1 && argc == 4 ?
    (let bid = parse_u64_argv(b, 3) in
     (bid < 1 || bid > 22) ? 2 :
     (let b1 = copy_root(b, 2) in
      let b2 = setup_batch_id(b1, bid) in
      let rc = verify_current_batch(b2) in
      let z = wr64(b2, 208, 0) in
      let ob = z != 999999999 ? b2 : b2 in
      let ob1 = rc == 0 ? out_ch(out_i64(out_pass_b(ob), bid), 10) :
        out_ch(out_i64(out_rc_eq(out_i64(out_fail_b(ob), bid)), rc), 10) in
      let f = flush_out(ob1) in
      f != 0 ? rc : rc)) :
  (arg_eq_verify(1) == 1 && argc == 3 ?
    (let b1 = copy_root(b, 2) in
     let z0 = wr64(b1, 48, 0) + wr64(b1, 56, 0) + wr64(b1, 64, 0) + wr64(b1, 208, 0) in
     let b2 = z0 != 999999999 ? iterate(verify_all_step, 22, b1) : b1 in
     let p = rd64(b2, 48) in
     let fl = rd64(b2, 56) in
     let frc = rd64(b2, 64) in
     let ob = out_hdr_e(out_i64(out_hdr_f(out_i64(out_hdr_p(b2), p)), fl)) in
     let f = flush_out(ob) in
     f != 0 ? (fl == 0 ? 0 : frc) : (fl == 0 ? 0 : frc)) :
   2))));
