fn setup_batch_7(b:int) -> int =
  let p = rd64(b, 216) in
  let z = buf_set_byte(b, 3072 + p + 0, 98) + buf_set_byte(b, 3072 + p + 1, 97) + buf_set_byte(b, 3072 + p + 2, 116) + buf_set_byte(b, 3072 + p + 3, 99) + buf_set_byte(b, 3072 + p + 4, 104) + buf_set_byte(b, 3072 + p + 5, 55) + buf_set_byte(b, 3072 + p + 6, 47) + buf_set_byte(b, 3072 + p + 7, 110) + buf_set_byte(b, 3072 + p + 8, 97) + buf_set_byte(b, 3072 + p + 9, 116) + buf_set_byte(b, 3072 + p + 10, 105) + buf_set_byte(b, 3072 + p + 11, 118) + buf_set_byte(b, 3072 + p + 12, 101) + buf_set_byte(b, 3072 + p + 13, 95) + buf_set_byte(b, 3072 + p + 14, 97) + buf_set_byte(b, 3072 + p + 15, 99) + buf_set_byte(b, 3072 + p + 16, 99) + buf_set_byte(b, 3072 + p + 17, 117) + buf_set_byte(b, 3072 + p + 18, 109) + buf_set_byte(b, 3072 + p + 19, 95) + buf_set_byte(b, 3072 + p + 20, 111) + buf_set_byte(b, 3072 + p + 21, 114) + buf_set_byte(b, 3072 + p + 22, 100) + buf_set_byte(b, 3072 + p + 23, 101) + buf_set_byte(b, 3072 + p + 24, 114) + buf_set_byte(b, 3072 + p + 25, 95) + buf_set_byte(b, 3072 + p + 26, 97) + buf_set_byte(b, 3072 + p + 27, 102) + buf_set_byte(b, 3072 + p + 28, 102) + buf_set_byte(b, 3072 + p + 29, 105) + buf_set_byte(b, 3072 + p + 30, 110) + buf_set_byte(b, 3072 + p + 31, 101) + buf_set_byte(b, 3072 + p + 32, 95) + buf_set_byte(b, 3072 + p + 33, 103) + buf_set_byte(b, 3072 + p + 34, 97) + buf_set_byte(b, 3072 + p + 35, 116) + buf_set_byte(b, 3072 + p + 36, 101) + buf_set_byte(b, 3072 + p + 37, 46) + buf_set_byte(b, 3072 + p + 38, 101) + buf_set_byte(b, 3072 + p + 39, 108) + buf_set_byte(b, 3072 + p + 40, 102) + buf_set_byte(b, 3072 + p + 41, 0) +
          buf_set_byte(b, 3584 + p + 0, 98) + buf_set_byte(b, 3584 + p + 1, 97) + buf_set_byte(b, 3584 + p + 2, 116) + buf_set_byte(b, 3584 + p + 3, 99) + buf_set_byte(b, 3584 + p + 4, 104) + buf_set_byte(b, 3584 + p + 5, 55) + buf_set_byte(b, 3584 + p + 6, 47) + buf_set_byte(b, 3584 + p + 7, 83) + buf_set_byte(b, 3584 + p + 8, 72) + buf_set_byte(b, 3584 + p + 9, 65) + buf_set_byte(b, 3584 + p + 10, 50) + buf_set_byte(b, 3584 + p + 11, 53) + buf_set_byte(b, 3584 + p + 12, 54) + buf_set_byte(b, 3584 + p + 13, 83) + buf_set_byte(b, 3584 + p + 14, 85) + buf_set_byte(b, 3584 + p + 15, 77) + buf_set_byte(b, 3584 + p + 16, 83) + buf_set_byte(b, 3584 + p + 17, 0) +
          buf_set_byte(b, 4096 + 0, 110) + buf_set_byte(b, 4096 + 1, 97) + buf_set_byte(b, 4096 + 2, 116) + buf_set_byte(b, 4096 + 3, 105) + buf_set_byte(b, 4096 + 4, 118) + buf_set_byte(b, 4096 + 5, 101) + buf_set_byte(b, 4096 + 6, 95) + buf_set_byte(b, 4096 + 7, 97) + buf_set_byte(b, 4096 + 8, 99) + buf_set_byte(b, 4096 + 9, 99) + buf_set_byte(b, 4096 + 10, 117) + buf_set_byte(b, 4096 + 11, 109) + buf_set_byte(b, 4096 + 12, 95) + buf_set_byte(b, 4096 + 13, 111) + buf_set_byte(b, 4096 + 14, 114) + buf_set_byte(b, 4096 + 15, 100) + buf_set_byte(b, 4096 + 16, 101) + buf_set_byte(b, 4096 + 17, 114) + buf_set_byte(b, 4096 + 18, 95) + buf_set_byte(b, 4096 + 19, 97) + buf_set_byte(b, 4096 + 20, 102) + buf_set_byte(b, 4096 + 21, 102) + buf_set_byte(b, 4096 + 22, 105) + buf_set_byte(b, 4096 + 23, 110) + buf_set_byte(b, 4096 + 24, 101) + buf_set_byte(b, 4096 + 25, 95) + buf_set_byte(b, 4096 + 26, 103) + buf_set_byte(b, 4096 + 27, 97) + buf_set_byte(b, 4096 + 28, 116) + buf_set_byte(b, 4096 + 29, 101) + buf_set_byte(b, 4096 + 30, 46) + buf_set_byte(b, 4096 + 31, 101) + buf_set_byte(b, 4096 + 32, 108) + buf_set_byte(b, 4096 + 33, 102) + buf_set_byte(b, 4096 + 34, 0) +
          wr64(b, 232, 34) in
  z != 999999999 ? b : b;
effect(mmap)
fn out_list_7(b:int) -> int =
  let b0 = out_ch(b, 66) in
  let b1 = out_ch(b0, 55) in
  let b2 = out_ch(b1, 124) in
  let b3 = out_ch(b2, 98) in
  let b4 = out_ch(b3, 97) in
  let b5 = out_ch(b4, 116) in
  let b6 = out_ch(b5, 99) in
  let b7 = out_ch(b6, 104) in
  let b8 = out_ch(b7, 55) in
  let b9 = out_ch(b8, 47) in
  let b10 = out_ch(b9, 110) in
  let b11 = out_ch(b10, 97) in
  let b12 = out_ch(b11, 116) in
  let b13 = out_ch(b12, 105) in
  let b14 = out_ch(b13, 118) in
  let b15 = out_ch(b14, 101) in
  let b16 = out_ch(b15, 95) in
  let b17 = out_ch(b16, 97) in
  let b18 = out_ch(b17, 99) in
  let b19 = out_ch(b18, 99) in
  let b20 = out_ch(b19, 117) in
  let b21 = out_ch(b20, 109) in
  let b22 = out_ch(b21, 95) in
  let b23 = out_ch(b22, 111) in
  let b24 = out_ch(b23, 114) in
  let b25 = out_ch(b24, 100) in
  let b26 = out_ch(b25, 101) in
  let b27 = out_ch(b26, 114) in
  let b28 = out_ch(b27, 95) in
  let b29 = out_ch(b28, 97) in
  let b30 = out_ch(b29, 102) in
  let b31 = out_ch(b30, 102) in
  let b32 = out_ch(b31, 105) in
  let b33 = out_ch(b32, 110) in
  let b34 = out_ch(b33, 101) in
  let b35 = out_ch(b34, 95) in
  let b36 = out_ch(b35, 103) in
  let b37 = out_ch(b36, 97) in
  let b38 = out_ch(b37, 116) in
  let b39 = out_ch(b38, 101) in
  let b40 = out_ch(b39, 46) in
  let b41 = out_ch(b40, 101) in
  let b42 = out_ch(b41, 108) in
  let b43 = out_ch(b42, 102) in
  let b44 = out_ch(b43, 10) in
  b44;

effect(mmap)
fn setup_batch_8(b:int) -> int =
  let p = rd64(b, 216) in
  let z = buf_set_byte(b, 3072 + p + 0, 98) + buf_set_byte(b, 3072 + p + 1, 97) + buf_set_byte(b, 3072 + p + 2, 116) + buf_set_byte(b, 3072 + p + 3, 99) + buf_set_byte(b, 3072 + p + 4, 104) + buf_set_byte(b, 3072 + p + 5, 56) + buf_set_byte(b, 3072 + p + 6, 47) + buf_set_byte(b, 3072 + p + 7, 110) + buf_set_byte(b, 3072 + p + 8, 97) + buf_set_byte(b, 3072 + p + 9, 116) + buf_set_byte(b, 3072 + p + 10, 105) + buf_set_byte(b, 3072 + p + 11, 118) + buf_set_byte(b, 3072 + p + 12, 101) + buf_set_byte(b, 3072 + p + 13, 95) + buf_set_byte(b, 3072 + p + 14, 112) + buf_set_byte(b, 3072 + p + 15, 104) + buf_set_byte(b, 3072 + p + 16, 121) + buf_set_byte(b, 3072 + p + 17, 115) + buf_set_byte(b, 3072 + p + 18, 105) + buf_set_byte(b, 3072 + p + 19, 99) + buf_set_byte(b, 3072 + p + 20, 97) + buf_set_byte(b, 3072 + p + 21, 108) + buf_set_byte(b, 3072 + p + 22, 95) + buf_set_byte(b, 3072 + p + 23, 112) + buf_set_byte(b, 3072 + p + 24, 111) + buf_set_byte(b, 3072 + p + 25, 115) + buf_set_byte(b, 3072 + p + 26, 116) + buf_set_byte(b, 3072 + p + 27, 105) + buf_set_byte(b, 3072 + p + 28, 110) + buf_set_byte(b, 3072 + p + 29, 103) + buf_set_byte(b, 3072 + p + 30, 95) + buf_set_byte(b, 3072 + p + 31, 103) + buf_set_byte(b, 3072 + p + 32, 97) + buf_set_byte(b, 3072 + p + 33, 116) + buf_set_byte(b, 3072 + p + 34, 101) + buf_set_byte(b, 3072 + p + 35, 46) + buf_set_byte(b, 3072 + p + 36, 101) + buf_set_byte(b, 3072 + p + 37, 108) + buf_set_byte(b, 3072 + p + 38, 102) + buf_set_byte(b, 3072 + p + 39, 0) +
          buf_set_byte(b, 3584 + p + 0, 98) + buf_set_byte(b, 3584 + p + 1, 97) + buf_set_byte(b, 3584 + p + 2, 116) + buf_set_byte(b, 3584 + p + 3, 99) + buf_set_byte(b, 3584 + p + 4, 104) + buf_set_byte(b, 3584 + p + 5, 56) + buf_set_byte(b, 3584 + p + 6, 47) + buf_set_byte(b, 3584 + p + 7, 83) + buf_set_byte(b, 3584 + p + 8, 72) + buf_set_byte(b, 3584 + p + 9, 65) + buf_set_byte(b, 3584 + p + 10, 50) + buf_set_byte(b, 3584 + p + 11, 53) + buf_set_byte(b, 3584 + p + 12, 54) + buf_set_byte(b, 3584 + p + 13, 83) + buf_set_byte(b, 3584 + p + 14, 85) + buf_set_byte(b, 3584 + p + 15, 77) + buf_set_byte(b, 3584 + p + 16, 83) + buf_set_byte(b, 3584 + p + 17, 0) +
          buf_set_byte(b, 4096 + 0, 110) + buf_set_byte(b, 4096 + 1, 97) + buf_set_byte(b, 4096 + 2, 116) + buf_set_byte(b, 4096 + 3, 105) + buf_set_byte(b, 4096 + 4, 118) + buf_set_byte(b, 4096 + 5, 101) + buf_set_byte(b, 4096 + 6, 95) + buf_set_byte(b, 4096 + 7, 112) + buf_set_byte(b, 4096 + 8, 104) + buf_set_byte(b, 4096 + 9, 121) + buf_set_byte(b, 4096 + 10, 115) + buf_set_byte(b, 4096 + 11, 105) + buf_set_byte(b, 4096 + 12, 99) + buf_set_byte(b, 4096 + 13, 97) + buf_set_byte(b, 4096 + 14, 108) + buf_set_byte(b, 4096 + 15, 95) + buf_set_byte(b, 4096 + 16, 112) + buf_set_byte(b, 4096 + 17, 111) + buf_set_byte(b, 4096 + 18, 115) + buf_set_byte(b, 4096 + 19, 116) + buf_set_byte(b, 4096 + 20, 105) + buf_set_byte(b, 4096 + 21, 110) + buf_set_byte(b, 4096 + 22, 103) + buf_set_byte(b, 4096 + 23, 95) + buf_set_byte(b, 4096 + 24, 103) + buf_set_byte(b, 4096 + 25, 97) + buf_set_byte(b, 4096 + 26, 116) + buf_set_byte(b, 4096 + 27, 101) + buf_set_byte(b, 4096 + 28, 46) + buf_set_byte(b, 4096 + 29, 101) + buf_set_byte(b, 4096 + 30, 108) + buf_set_byte(b, 4096 + 31, 102) + buf_set_byte(b, 4096 + 32, 0) +
          wr64(b, 232, 32) in
  z != 999999999 ? b : b;
effect(mmap)
fn out_list_8(b:int) -> int =
  let b0 = out_ch(b, 66) in
  let b1 = out_ch(b0, 56) in
  let b2 = out_ch(b1, 124) in
  let b3 = out_ch(b2, 98) in
  let b4 = out_ch(b3, 97) in
  let b5 = out_ch(b4, 116) in
  let b6 = out_ch(b5, 99) in
  let b7 = out_ch(b6, 104) in
  let b8 = out_ch(b7, 56) in
  let b9 = out_ch(b8, 47) in
  let b10 = out_ch(b9, 110) in
  let b11 = out_ch(b10, 97) in
  let b12 = out_ch(b11, 116) in
  let b13 = out_ch(b12, 105) in
  let b14 = out_ch(b13, 118) in
  let b15 = out_ch(b14, 101) in
  let b16 = out_ch(b15, 95) in
  let b17 = out_ch(b16, 112) in
  let b18 = out_ch(b17, 104) in
  let b19 = out_ch(b18, 121) in
  let b20 = out_ch(b19, 115) in
  let b21 = out_ch(b20, 105) in
  let b22 = out_ch(b21, 99) in
  let b23 = out_ch(b22, 97) in
  let b24 = out_ch(b23, 108) in
  let b25 = out_ch(b24, 95) in
  let b26 = out_ch(b25, 112) in
  let b27 = out_ch(b26, 111) in
  let b28 = out_ch(b27, 115) in
  let b29 = out_ch(b28, 116) in
  let b30 = out_ch(b29, 105) in
  let b31 = out_ch(b30, 110) in
  let b32 = out_ch(b31, 103) in
  let b33 = out_ch(b32, 95) in
  let b34 = out_ch(b33, 103) in
  let b35 = out_ch(b34, 97) in
  let b36 = out_ch(b35, 116) in
  let b37 = out_ch(b36, 101) in
  let b38 = out_ch(b37, 46) in
  let b39 = out_ch(b38, 101) in
  let b40 = out_ch(b39, 108) in
  let b41 = out_ch(b40, 102) in
  let b42 = out_ch(b41, 10) in
  b42;

effect(mmap)
fn setup_batch_9(b:int) -> int =
  let p = rd64(b, 216) in
  let z = buf_set_byte(b, 3072 + p + 0, 98) + buf_set_byte(b, 3072 + p + 1, 97) + buf_set_byte(b, 3072 + p + 2, 116) + buf_set_byte(b, 3072 + p + 3, 99) + buf_set_byte(b, 3072 + p + 4, 104) + buf_set_byte(b, 3072 + p + 5, 57) + buf_set_byte(b, 3072 + p + 6, 47) + buf_set_byte(b, 3072 + p + 7, 110) + buf_set_byte(b, 3072 + p + 8, 97) + buf_set_byte(b, 3072 + p + 9, 116) + buf_set_byte(b, 3072 + p + 10, 105) + buf_set_byte(b, 3072 + p + 11, 118) + buf_set_byte(b, 3072 + p + 12, 101) + buf_set_byte(b, 3072 + p + 13, 95) + buf_set_byte(b, 3072 + p + 14, 112) + buf_set_byte(b, 3072 + p + 15, 104) + buf_set_byte(b, 3072 + p + 16, 121) + buf_set_byte(b, 3072 + p + 17, 115) + buf_set_byte(b, 3072 + p + 18, 105) + buf_set_byte(b, 3072 + p + 19, 99) + buf_set_byte(b, 3072 + p + 20, 97) + buf_set_byte(b, 3072 + p + 21, 108) + buf_set_byte(b, 3072 + p + 22, 95) + buf_set_byte(b, 3072 + p + 23, 100) + buf_set_byte(b, 3072 + p + 24, 101) + buf_set_byte(b, 3072 + p + 25, 97) + buf_set_byte(b, 3072 + p + 26, 100) + buf_set_byte(b, 3072 + p + 27, 108) + buf_set_byte(b, 3072 + p + 28, 105) + buf_set_byte(b, 3072 + p + 29, 110) + buf_set_byte(b, 3072 + p + 30, 101) + buf_set_byte(b, 3072 + p + 31, 95) + buf_set_byte(b, 3072 + p + 32, 103) + buf_set_byte(b, 3072 + p + 33, 97) + buf_set_byte(b, 3072 + p + 34, 116) + buf_set_byte(b, 3072 + p + 35, 101) + buf_set_byte(b, 3072 + p + 36, 46) + buf_set_byte(b, 3072 + p + 37, 101) + buf_set_byte(b, 3072 + p + 38, 108) + buf_set_byte(b, 3072 + p + 39, 102) + buf_set_byte(b, 3072 + p + 40, 0) +
          buf_set_byte(b, 3584 + p + 0, 98) + buf_set_byte(b, 3584 + p + 1, 97) + buf_set_byte(b, 3584 + p + 2, 116) + buf_set_byte(b, 3584 + p + 3, 99) + buf_set_byte(b, 3584 + p + 4, 104) + buf_set_byte(b, 3584 + p + 5, 57) + buf_set_byte(b, 3584 + p + 6, 47) + buf_set_byte(b, 3584 + p + 7, 83) + buf_set_byte(b, 3584 + p + 8, 72) + buf_set_byte(b, 3584 + p + 9, 65) + buf_set_byte(b, 3584 + p + 10, 50) + buf_set_byte(b, 3584 + p + 11, 53) + buf_set_byte(b, 3584 + p + 12, 54) + buf_set_byte(b, 3584 + p + 13, 83) + buf_set_byte(b, 3584 + p + 14, 85) + buf_set_byte(b, 3584 + p + 15, 77) + buf_set_byte(b, 3584 + p + 16, 83) + buf_set_byte(b, 3584 + p + 17, 0) +
          buf_set_byte(b, 4096 + 0, 110) + buf_set_byte(b, 4096 + 1, 97) + buf_set_byte(b, 4096 + 2, 116) + buf_set_byte(b, 4096 + 3, 105) + buf_set_byte(b, 4096 + 4, 118) + buf_set_byte(b, 4096 + 5, 101) + buf_set_byte(b, 4096 + 6, 95) + buf_set_byte(b, 4096 + 7, 112) + buf_set_byte(b, 4096 + 8, 104) + buf_set_byte(b, 4096 + 9, 121) + buf_set_byte(b, 4096 + 10, 115) + buf_set_byte(b, 4096 + 11, 105) + buf_set_byte(b, 4096 + 12, 99) + buf_set_byte(b, 4096 + 13, 97) + buf_set_byte(b, 4096 + 14, 108) + buf_set_byte(b, 4096 + 15, 95) + buf_set_byte(b, 4096 + 16, 100) + buf_set_byte(b, 4096 + 17, 101) + buf_set_byte(b, 4096 + 18, 97) + buf_set_byte(b, 4096 + 19, 100) + buf_set_byte(b, 4096 + 20, 108) + buf_set_byte(b, 4096 + 21, 105) + buf_set_byte(b, 4096 + 22, 110) + buf_set_byte(b, 4096 + 23, 101) + buf_set_byte(b, 4096 + 24, 95) + buf_set_byte(b, 4096 + 25, 103) + buf_set_byte(b, 4096 + 26, 97) + buf_set_byte(b, 4096 + 27, 116) + buf_set_byte(b, 4096 + 28, 101) + buf_set_byte(b, 4096 + 29, 46) + buf_set_byte(b, 4096 + 30, 101) + buf_set_byte(b, 4096 + 31, 108) + buf_set_byte(b, 4096 + 32, 102) + buf_set_byte(b, 4096 + 33, 0) +
          wr64(b, 232, 33) in
  z != 999999999 ? b : b;
effect(mmap)
fn out_list_9(b:int) -> int =
  let b0 = out_ch(b, 66) in
  let b1 = out_ch(b0, 57) in
  let b2 = out_ch(b1, 124) in
  let b3 = out_ch(b2, 98) in
  let b4 = out_ch(b3, 97) in
  let b5 = out_ch(b4, 116) in
  let b6 = out_ch(b5, 99) in
  let b7 = out_ch(b6, 104) in
  let b8 = out_ch(b7, 57) in
  let b9 = out_ch(b8, 47) in
  let b10 = out_ch(b9, 110) in
  let b11 = out_ch(b10, 97) in
  let b12 = out_ch(b11, 116) in
  let b13 = out_ch(b12, 105) in
  let b14 = out_ch(b13, 118) in
  let b15 = out_ch(b14, 101) in
  let b16 = out_ch(b15, 95) in
  let b17 = out_ch(b16, 112) in
  let b18 = out_ch(b17, 104) in
  let b19 = out_ch(b18, 121) in
  let b20 = out_ch(b19, 115) in
  let b21 = out_ch(b20, 105) in
  let b22 = out_ch(b21, 99) in
  let b23 = out_ch(b22, 97) in
  let b24 = out_ch(b23, 108) in
  let b25 = out_ch(b24, 95) in
  let b26 = out_ch(b25, 100) in
  let b27 = out_ch(b26, 101) in
  let b28 = out_ch(b27, 97) in
  let b29 = out_ch(b28, 100) in
  let b30 = out_ch(b29, 108) in
  let b31 = out_ch(b30, 105) in
  let b32 = out_ch(b31, 110) in
  let b33 = out_ch(b32, 101) in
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
fn setup_batch_10(b:int) -> int =
  let p = rd64(b, 216) in
  let z = buf_set_byte(b, 3072 + p + 0, 98) + buf_set_byte(b, 3072 + p + 1, 97) + buf_set_byte(b, 3072 + p + 2, 116) + buf_set_byte(b, 3072 + p + 3, 99) + buf_set_byte(b, 3072 + p + 4, 104) + buf_set_byte(b, 3072 + p + 5, 49) + buf_set_byte(b, 3072 + p + 6, 48) + buf_set_byte(b, 3072 + p + 7, 47) + buf_set_byte(b, 3072 + p + 8, 110) + buf_set_byte(b, 3072 + p + 9, 97) + buf_set_byte(b, 3072 + p + 10, 116) + buf_set_byte(b, 3072 + p + 11, 105) + buf_set_byte(b, 3072 + p + 12, 118) + buf_set_byte(b, 3072 + p + 13, 101) + buf_set_byte(b, 3072 + p + 14, 95) + buf_set_byte(b, 3072 + p + 15, 99) + buf_set_byte(b, 3072 + p + 16, 109) + buf_set_byte(b, 3072 + p + 17, 100) + buf_set_byte(b, 3072 + p + 18, 95) + buf_set_byte(b, 3072 + p + 19, 118) + buf_set_byte(b, 3072 + p + 20, 101) + buf_set_byte(b, 3072 + p + 21, 99) + buf_set_byte(b, 3072 + p + 22, 102) + buf_set_byte(b, 3072 + p + 23, 111) + buf_set_byte(b, 3072 + p + 24, 108) + buf_set_byte(b, 3072 + p + 25, 100) + buf_set_byte(b, 3072 + p + 26, 95) + buf_set_byte(b, 3072 + p + 27, 114) + buf_set_byte(b, 3072 + p + 28, 101) + buf_set_byte(b, 3072 + p + 29, 112) + buf_set_byte(b, 3072 + p + 30, 97) + buf_set_byte(b, 3072 + p + 31, 105) + buf_set_byte(b, 3072 + p + 32, 114) + buf_set_byte(b, 3072 + p + 33, 95) + buf_set_byte(b, 3072 + p + 34, 103) + buf_set_byte(b, 3072 + p + 35, 97) + buf_set_byte(b, 3072 + p + 36, 116) + buf_set_byte(b, 3072 + p + 37, 101) + buf_set_byte(b, 3072 + p + 38, 46) + buf_set_byte(b, 3072 + p + 39, 101) + buf_set_byte(b, 3072 + p + 40, 108) + buf_set_byte(b, 3072 + p + 41, 102) + buf_set_byte(b, 3072 + p + 42, 0) +
          buf_set_byte(b, 3584 + p + 0, 98) + buf_set_byte(b, 3584 + p + 1, 97) + buf_set_byte(b, 3584 + p + 2, 116) + buf_set_byte(b, 3584 + p + 3, 99) + buf_set_byte(b, 3584 + p + 4, 104) + buf_set_byte(b, 3584 + p + 5, 49) + buf_set_byte(b, 3584 + p + 6, 48) + buf_set_byte(b, 3584 + p + 7, 47) + buf_set_byte(b, 3584 + p + 8, 83) + buf_set_byte(b, 3584 + p + 9, 72) + buf_set_byte(b, 3584 + p + 10, 65) + buf_set_byte(b, 3584 + p + 11, 50) + buf_set_byte(b, 3584 + p + 12, 53) + buf_set_byte(b, 3584 + p + 13, 54) + buf_set_byte(b, 3584 + p + 14, 83) + buf_set_byte(b, 3584 + p + 15, 85) + buf_set_byte(b, 3584 + p + 16, 77) + buf_set_byte(b, 3584 + p + 17, 83) + buf_set_byte(b, 3584 + p + 18, 0) +
          buf_set_byte(b, 4096 + 0, 110) + buf_set_byte(b, 4096 + 1, 97) + buf_set_byte(b, 4096 + 2, 116) + buf_set_byte(b, 4096 + 3, 105) + buf_set_byte(b, 4096 + 4, 118) + buf_set_byte(b, 4096 + 5, 101) + buf_set_byte(b, 4096 + 6, 95) + buf_set_byte(b, 4096 + 7, 99) + buf_set_byte(b, 4096 + 8, 109) + buf_set_byte(b, 4096 + 9, 100) + buf_set_byte(b, 4096 + 10, 95) + buf_set_byte(b, 4096 + 11, 118) + buf_set_byte(b, 4096 + 12, 101) + buf_set_byte(b, 4096 + 13, 99) + buf_set_byte(b, 4096 + 14, 102) + buf_set_byte(b, 4096 + 15, 111) + buf_set_byte(b, 4096 + 16, 108) + buf_set_byte(b, 4096 + 17, 100) + buf_set_byte(b, 4096 + 18, 95) + buf_set_byte(b, 4096 + 19, 114) + buf_set_byte(b, 4096 + 20, 101) + buf_set_byte(b, 4096 + 21, 112) + buf_set_byte(b, 4096 + 22, 97) + buf_set_byte(b, 4096 + 23, 105) + buf_set_byte(b, 4096 + 24, 114) + buf_set_byte(b, 4096 + 25, 95) + buf_set_byte(b, 4096 + 26, 103) + buf_set_byte(b, 4096 + 27, 97) + buf_set_byte(b, 4096 + 28, 116) + buf_set_byte(b, 4096 + 29, 101) + buf_set_byte(b, 4096 + 30, 46) + buf_set_byte(b, 4096 + 31, 101) + buf_set_byte(b, 4096 + 32, 108) + buf_set_byte(b, 4096 + 33, 102) + buf_set_byte(b, 4096 + 34, 0) +
          wr64(b, 232, 34) in
  z != 999999999 ? b : b;
effect(mmap)
fn out_list_10(b:int) -> int =
  let b0 = out_ch(b, 66) in
  let b1 = out_ch(b0, 49) in
  let b2 = out_ch(b1, 48) in
  let b3 = out_ch(b2, 124) in
  let b4 = out_ch(b3, 98) in
  let b5 = out_ch(b4, 97) in
  let b6 = out_ch(b5, 116) in
  let b7 = out_ch(b6, 99) in
  let b8 = out_ch(b7, 104) in
  let b9 = out_ch(b8, 49) in
  let b10 = out_ch(b9, 48) in
  let b11 = out_ch(b10, 47) in
  let b12 = out_ch(b11, 110) in
  let b13 = out_ch(b12, 97) in
  let b14 = out_ch(b13, 116) in
  let b15 = out_ch(b14, 105) in
  let b16 = out_ch(b15, 118) in
  let b17 = out_ch(b16, 101) in
  let b18 = out_ch(b17, 95) in
  let b19 = out_ch(b18, 99) in
  let b20 = out_ch(b19, 109) in
  let b21 = out_ch(b20, 100) in
  let b22 = out_ch(b21, 95) in
  let b23 = out_ch(b22, 118) in
  let b24 = out_ch(b23, 101) in
  let b25 = out_ch(b24, 99) in
  let b26 = out_ch(b25, 102) in
  let b27 = out_ch(b26, 111) in
  let b28 = out_ch(b27, 108) in
  let b29 = out_ch(b28, 100) in
  let b30 = out_ch(b29, 95) in
  let b31 = out_ch(b30, 114) in
  let b32 = out_ch(b31, 101) in
  let b33 = out_ch(b32, 112) in
  let b34 = out_ch(b33, 97) in
  let b35 = out_ch(b34, 105) in
  let b36 = out_ch(b35, 114) in
  let b37 = out_ch(b36, 95) in
  let b38 = out_ch(b37, 103) in
  let b39 = out_ch(b38, 97) in
  let b40 = out_ch(b39, 116) in
  let b41 = out_ch(b40, 101) in
  let b42 = out_ch(b41, 46) in
  let b43 = out_ch(b42, 101) in
  let b44 = out_ch(b43, 108) in
  let b45 = out_ch(b44, 102) in
  let b46 = out_ch(b45, 10) in
  b46;

effect(mmap)
fn setup_batch_11(b:int) -> int =
  let p = rd64(b, 216) in
  let z = buf_set_byte(b, 3072 + p + 0, 98) + buf_set_byte(b, 3072 + p + 1, 97) + buf_set_byte(b, 3072 + p + 2, 116) + buf_set_byte(b, 3072 + p + 3, 99) + buf_set_byte(b, 3072 + p + 4, 104) + buf_set_byte(b, 3072 + p + 5, 49) + buf_set_byte(b, 3072 + p + 6, 49) + buf_set_byte(b, 3072 + p + 7, 47) + buf_set_byte(b, 3072 + p + 8, 110) + buf_set_byte(b, 3072 + p + 9, 97) + buf_set_byte(b, 3072 + p + 10, 116) + buf_set_byte(b, 3072 + p + 11, 105) + buf_set_byte(b, 3072 + p + 12, 118) + buf_set_byte(b, 3072 + p + 13, 101) + buf_set_byte(b, 3072 + p + 14, 95) + buf_set_byte(b, 3072 + p + 15, 114) + buf_set_byte(b, 3072 + p + 16, 101) + buf_set_byte(b, 3072 + p + 17, 99) + buf_set_byte(b, 3072 + p + 18, 117) + buf_set_byte(b, 3072 + p + 19, 114) + buf_set_byte(b, 3072 + p + 20, 114) + buf_set_byte(b, 3072 + p + 21, 101) + buf_set_byte(b, 3072 + p + 22, 110) + buf_set_byte(b, 3072 + p + 23, 99) + buf_set_byte(b, 3072 + p + 24, 101) + buf_set_byte(b, 3072 + p + 25, 95) + buf_set_byte(b, 3072 + p + 26, 109) + buf_set_byte(b, 3072 + p + 27, 97) + buf_set_byte(b, 3072 + p + 28, 99) + buf_set_byte(b, 3072 + p + 29, 104) + buf_set_byte(b, 3072 + p + 30, 105) + buf_set_byte(b, 3072 + p + 31, 110) + buf_set_byte(b, 3072 + p + 32, 101) + buf_set_byte(b, 3072 + p + 33, 95) + buf_set_byte(b, 3072 + p + 34, 103) + buf_set_byte(b, 3072 + p + 35, 97) + buf_set_byte(b, 3072 + p + 36, 116) + buf_set_byte(b, 3072 + p + 37, 101) + buf_set_byte(b, 3072 + p + 38, 46) + buf_set_byte(b, 3072 + p + 39, 101) + buf_set_byte(b, 3072 + p + 40, 108) + buf_set_byte(b, 3072 + p + 41, 102) + buf_set_byte(b, 3072 + p + 42, 0) +
          buf_set_byte(b, 3584 + p + 0, 98) + buf_set_byte(b, 3584 + p + 1, 97) + buf_set_byte(b, 3584 + p + 2, 116) + buf_set_byte(b, 3584 + p + 3, 99) + buf_set_byte(b, 3584 + p + 4, 104) + buf_set_byte(b, 3584 + p + 5, 49) + buf_set_byte(b, 3584 + p + 6, 49) + buf_set_byte(b, 3584 + p + 7, 47) + buf_set_byte(b, 3584 + p + 8, 83) + buf_set_byte(b, 3584 + p + 9, 72) + buf_set_byte(b, 3584 + p + 10, 65) + buf_set_byte(b, 3584 + p + 11, 50) + buf_set_byte(b, 3584 + p + 12, 53) + buf_set_byte(b, 3584 + p + 13, 54) + buf_set_byte(b, 3584 + p + 14, 83) + buf_set_byte(b, 3584 + p + 15, 85) + buf_set_byte(b, 3584 + p + 16, 77) + buf_set_byte(b, 3584 + p + 17, 83) + buf_set_byte(b, 3584 + p + 18, 0) +
          buf_set_byte(b, 4096 + 0, 110) + buf_set_byte(b, 4096 + 1, 97) + buf_set_byte(b, 4096 + 2, 116) + buf_set_byte(b, 4096 + 3, 105) + buf_set_byte(b, 4096 + 4, 118) + buf_set_byte(b, 4096 + 5, 101) + buf_set_byte(b, 4096 + 6, 95) + buf_set_byte(b, 4096 + 7, 114) + buf_set_byte(b, 4096 + 8, 101) + buf_set_byte(b, 4096 + 9, 99) + buf_set_byte(b, 4096 + 10, 117) + buf_set_byte(b, 4096 + 11, 114) + buf_set_byte(b, 4096 + 12, 114) + buf_set_byte(b, 4096 + 13, 101) + buf_set_byte(b, 4096 + 14, 110) + buf_set_byte(b, 4096 + 15, 99) + buf_set_byte(b, 4096 + 16, 101) + buf_set_byte(b, 4096 + 17, 95) + buf_set_byte(b, 4096 + 18, 109) + buf_set_byte(b, 4096 + 19, 97) + buf_set_byte(b, 4096 + 20, 99) + buf_set_byte(b, 4096 + 21, 104) + buf_set_byte(b, 4096 + 22, 105) + buf_set_byte(b, 4096 + 23, 110) + buf_set_byte(b, 4096 + 24, 101) + buf_set_byte(b, 4096 + 25, 95) + buf_set_byte(b, 4096 + 26, 103) + buf_set_byte(b, 4096 + 27, 97) + buf_set_byte(b, 4096 + 28, 116) + buf_set_byte(b, 4096 + 29, 101) + buf_set_byte(b, 4096 + 30, 46) + buf_set_byte(b, 4096 + 31, 101) + buf_set_byte(b, 4096 + 32, 108) + buf_set_byte(b, 4096 + 33, 102) + buf_set_byte(b, 4096 + 34, 0) +
          wr64(b, 232, 34) in
  z != 999999999 ? b : b;
effect(mmap)
fn out_list_11(b:int) -> int =
  let b0 = out_ch(b, 66) in
  let b1 = out_ch(b0, 49) in
  let b2 = out_ch(b1, 49) in
  let b3 = out_ch(b2, 124) in
  let b4 = out_ch(b3, 98) in
  let b5 = out_ch(b4, 97) in
  let b6 = out_ch(b5, 116) in
  let b7 = out_ch(b6, 99) in
  let b8 = out_ch(b7, 104) in
  let b9 = out_ch(b8, 49) in
  let b10 = out_ch(b9, 49) in
  let b11 = out_ch(b10, 47) in
  let b12 = out_ch(b11, 110) in
  let b13 = out_ch(b12, 97) in
  let b14 = out_ch(b13, 116) in
  let b15 = out_ch(b14, 105) in
  let b16 = out_ch(b15, 118) in
  let b17 = out_ch(b16, 101) in
  let b18 = out_ch(b17, 95) in
  let b19 = out_ch(b18, 114) in
  let b20 = out_ch(b19, 101) in
  let b21 = out_ch(b20, 99) in
  let b22 = out_ch(b21, 117) in
  let b23 = out_ch(b22, 114) in
  let b24 = out_ch(b23, 114) in
  let b25 = out_ch(b24, 101) in
  let b26 = out_ch(b25, 110) in
  let b27 = out_ch(b26, 99) in
  let b28 = out_ch(b27, 101) in
  let b29 = out_ch(b28, 95) in
  let b30 = out_ch(b29, 109) in
  let b31 = out_ch(b30, 97) in
  let b32 = out_ch(b31, 99) in
  let b33 = out_ch(b32, 104) in
  let b34 = out_ch(b33, 105) in
  let b35 = out_ch(b34, 110) in
  let b36 = out_ch(b35, 101) in
  let b37 = out_ch(b36, 95) in
  let b38 = out_ch(b37, 103) in
  let b39 = out_ch(b38, 97) in
  let b40 = out_ch(b39, 116) in
  let b41 = out_ch(b40, 101) in
  let b42 = out_ch(b41, 46) in
  let b43 = out_ch(b42, 101) in
  let b44 = out_ch(b43, 108) in
  let b45 = out_ch(b44, 102) in
  let b46 = out_ch(b45, 10) in
  b46;

effect(mmap)
fn setup_batch_12(b:int) -> int =
  let p = rd64(b, 216) in
  let z = buf_set_byte(b, 3072 + p + 0, 98) + buf_set_byte(b, 3072 + p + 1, 97) + buf_set_byte(b, 3072 + p + 2, 116) + buf_set_byte(b, 3072 + p + 3, 99) + buf_set_byte(b, 3072 + p + 4, 104) + buf_set_byte(b, 3072 + p + 5, 49) + buf_set_byte(b, 3072 + p + 6, 50) + buf_set_byte(b, 3072 + p + 7, 47) + buf_set_byte(b, 3072 + p + 8, 110) + buf_set_byte(b, 3072 + p + 9, 97) + buf_set_byte(b, 3072 + p + 10, 116) + buf_set_byte(b, 3072 + p + 11, 105) + buf_set_byte(b, 3072 + p + 12, 118) + buf_set_byte(b, 3072 + p + 13, 101) + buf_set_byte(b, 3072 + p + 14, 95) + buf_set_byte(b, 3072 + p + 15, 115) + buf_set_byte(b, 3072 + p + 16, 116) + buf_set_byte(b, 3072 + p + 17, 97) + buf_set_byte(b, 3072 + p + 18, 116) + buf_set_byte(b, 3072 + p + 19, 101) + buf_set_byte(b, 3072 + p + 20, 95) + buf_set_byte(b, 3072 + p + 21, 110) + buf_set_byte(b, 3072 + p + 22, 111) + buf_set_byte(b, 3072 + p + 23, 110) + buf_set_byte(b, 3072 + p + 24, 108) + buf_set_byte(b, 3072 + p + 25, 105) + buf_set_byte(b, 3072 + p + 26, 110) + buf_set_byte(b, 3072 + p + 27, 95) + buf_set_byte(b, 3072 + p + 28, 101) + buf_set_byte(b, 3072 + p + 29, 118) + buf_set_byte(b, 3072 + p + 30, 101) + buf_set_byte(b, 3072 + p + 31, 110) + buf_set_byte(b, 3072 + p + 32, 116) + buf_set_byte(b, 3072 + p + 33, 95) + buf_set_byte(b, 3072 + p + 34, 103) + buf_set_byte(b, 3072 + p + 35, 97) + buf_set_byte(b, 3072 + p + 36, 116) + buf_set_byte(b, 3072 + p + 37, 101) + buf_set_byte(b, 3072 + p + 38, 46) + buf_set_byte(b, 3072 + p + 39, 101) + buf_set_byte(b, 3072 + p + 40, 108) + buf_set_byte(b, 3072 + p + 41, 102) + buf_set_byte(b, 3072 + p + 42, 0) +
          buf_set_byte(b, 3584 + p + 0, 98) + buf_set_byte(b, 3584 + p + 1, 97) + buf_set_byte(b, 3584 + p + 2, 116) + buf_set_byte(b, 3584 + p + 3, 99) + buf_set_byte(b, 3584 + p + 4, 104) + buf_set_byte(b, 3584 + p + 5, 49) + buf_set_byte(b, 3584 + p + 6, 50) + buf_set_byte(b, 3584 + p + 7, 47) + buf_set_byte(b, 3584 + p + 8, 83) + buf_set_byte(b, 3584 + p + 9, 72) + buf_set_byte(b, 3584 + p + 10, 65) + buf_set_byte(b, 3584 + p + 11, 50) + buf_set_byte(b, 3584 + p + 12, 53) + buf_set_byte(b, 3584 + p + 13, 54) + buf_set_byte(b, 3584 + p + 14, 83) + buf_set_byte(b, 3584 + p + 15, 85) + buf_set_byte(b, 3584 + p + 16, 77) + buf_set_byte(b, 3584 + p + 17, 83) + buf_set_byte(b, 3584 + p + 18, 0) +
          buf_set_byte(b, 4096 + 0, 110) + buf_set_byte(b, 4096 + 1, 97) + buf_set_byte(b, 4096 + 2, 116) + buf_set_byte(b, 4096 + 3, 105) + buf_set_byte(b, 4096 + 4, 118) + buf_set_byte(b, 4096 + 5, 101) + buf_set_byte(b, 4096 + 6, 95) + buf_set_byte(b, 4096 + 7, 115) + buf_set_byte(b, 4096 + 8, 116) + buf_set_byte(b, 4096 + 9, 97) + buf_set_byte(b, 4096 + 10, 116) + buf_set_byte(b, 4096 + 11, 101) + buf_set_byte(b, 4096 + 12, 95) + buf_set_byte(b, 4096 + 13, 110) + buf_set_byte(b, 4096 + 14, 111) + buf_set_byte(b, 4096 + 15, 110) + buf_set_byte(b, 4096 + 16, 108) + buf_set_byte(b, 4096 + 17, 105) + buf_set_byte(b, 4096 + 18, 110) + buf_set_byte(b, 4096 + 19, 95) + buf_set_byte(b, 4096 + 20, 101) + buf_set_byte(b, 4096 + 21, 118) + buf_set_byte(b, 4096 + 22, 101) + buf_set_byte(b, 4096 + 23, 110) + buf_set_byte(b, 4096 + 24, 116) + buf_set_byte(b, 4096 + 25, 95) + buf_set_byte(b, 4096 + 26, 103) + buf_set_byte(b, 4096 + 27, 97) + buf_set_byte(b, 4096 + 28, 116) + buf_set_byte(b, 4096 + 29, 101) + buf_set_byte(b, 4096 + 30, 46) + buf_set_byte(b, 4096 + 31, 101) + buf_set_byte(b, 4096 + 32, 108) + buf_set_byte(b, 4096 + 33, 102) + buf_set_byte(b, 4096 + 34, 0) +
          wr64(b, 232, 34) in
  z != 999999999 ? b : b;
effect(mmap)
fn out_list_12(b:int) -> int =
  let b0 = out_ch(b, 66) in
  let b1 = out_ch(b0, 49) in
  let b2 = out_ch(b1, 50) in
  let b3 = out_ch(b2, 124) in
  let b4 = out_ch(b3, 98) in
  let b5 = out_ch(b4, 97) in
  let b6 = out_ch(b5, 116) in
  let b7 = out_ch(b6, 99) in
  let b8 = out_ch(b7, 104) in
  let b9 = out_ch(b8, 49) in
  let b10 = out_ch(b9, 50) in
  let b11 = out_ch(b10, 47) in
  let b12 = out_ch(b11, 110) in
  let b13 = out_ch(b12, 97) in
  let b14 = out_ch(b13, 116) in
  let b15 = out_ch(b14, 105) in
  let b16 = out_ch(b15, 118) in
  let b17 = out_ch(b16, 101) in
  let b18 = out_ch(b17, 95) in
  let b19 = out_ch(b18, 115) in
  let b20 = out_ch(b19, 116) in
  let b21 = out_ch(b20, 97) in
  let b22 = out_ch(b21, 116) in
  let b23 = out_ch(b22, 101) in
  let b24 = out_ch(b23, 95) in
  let b25 = out_ch(b24, 110) in
  let b26 = out_ch(b25, 111) in
  let b27 = out_ch(b26, 110) in
  let b28 = out_ch(b27, 108) in
  let b29 = out_ch(b28, 105) in
  let b30 = out_ch(b29, 110) in
  let b31 = out_ch(b30, 95) in
  let b32 = out_ch(b31, 101) in
  let b33 = out_ch(b32, 118) in
  let b34 = out_ch(b33, 101) in
  let b35 = out_ch(b34, 110) in
  let b36 = out_ch(b35, 116) in
  let b37 = out_ch(b36, 95) in
  let b38 = out_ch(b37, 103) in
  let b39 = out_ch(b38, 97) in
  let b40 = out_ch(b39, 116) in
  let b41 = out_ch(b40, 101) in
  let b42 = out_ch(b41, 46) in
  let b43 = out_ch(b42, 101) in
  let b44 = out_ch(b43, 108) in
  let b45 = out_ch(b44, 102) in
  let b46 = out_ch(b45, 10) in
  b46;

effect(mmap)
fn setup_batch_13(b:int) -> int =
  let p = rd64(b, 216) in
  let z = buf_set_byte(b, 3072 + p + 0, 98) + buf_set_byte(b, 3072 + p + 1, 97) + buf_set_byte(b, 3072 + p + 2, 116) + buf_set_byte(b, 3072 + p + 3, 99) + buf_set_byte(b, 3072 + p + 4, 104) + buf_set_byte(b, 3072 + p + 5, 49) + buf_set_byte(b, 3072 + p + 6, 51) + buf_set_byte(b, 3072 + p + 7, 47) + buf_set_byte(b, 3072 + p + 8, 110) + buf_set_byte(b, 3072 + p + 9, 97) + buf_set_byte(b, 3072 + p + 10, 116) + buf_set_byte(b, 3072 + p + 11, 105) + buf_set_byte(b, 3072 + p + 12, 118) + buf_set_byte(b, 3072 + p + 13, 101) + buf_set_byte(b, 3072 + p + 14, 95) + buf_set_byte(b, 3072 + p + 15, 97) + buf_set_byte(b, 3072 + p + 16, 99) + buf_set_byte(b, 3072 + p + 17, 99) + buf_set_byte(b, 3072 + p + 18, 117) + buf_set_byte(b, 3072 + p + 19, 109) + buf_set_byte(b, 3072 + p + 20, 95) + buf_set_byte(b, 3072 + p + 21, 99) + buf_set_byte(b, 3072 + p + 22, 121) + buf_set_byte(b, 3072 + p + 23, 99) + buf_set_byte(b, 3072 + p + 24, 108) + buf_set_byte(b, 3072 + p + 25, 101) + buf_set_byte(b, 3072 + p + 26, 95) + buf_set_byte(b, 3072 + p + 27, 119) + buf_set_byte(b, 3072 + p + 28, 97) + buf_set_byte(b, 3072 + p + 29, 108) + buf_set_byte(b, 3072 + p + 30, 108) + buf_set_byte(b, 3072 + p + 31, 101) + buf_set_byte(b, 3072 + p + 32, 116) + buf_set_byte(b, 3072 + p + 33, 95) + buf_set_byte(b, 3072 + p + 34, 103) + buf_set_byte(b, 3072 + p + 35, 97) + buf_set_byte(b, 3072 + p + 36, 116) + buf_set_byte(b, 3072 + p + 37, 101) + buf_set_byte(b, 3072 + p + 38, 46) + buf_set_byte(b, 3072 + p + 39, 101) + buf_set_byte(b, 3072 + p + 40, 108) + buf_set_byte(b, 3072 + p + 41, 102) + buf_set_byte(b, 3072 + p + 42, 0) +
          buf_set_byte(b, 3584 + p + 0, 98) + buf_set_byte(b, 3584 + p + 1, 97) + buf_set_byte(b, 3584 + p + 2, 116) + buf_set_byte(b, 3584 + p + 3, 99) + buf_set_byte(b, 3584 + p + 4, 104) + buf_set_byte(b, 3584 + p + 5, 49) + buf_set_byte(b, 3584 + p + 6, 51) + buf_set_byte(b, 3584 + p + 7, 47) + buf_set_byte(b, 3584 + p + 8, 83) + buf_set_byte(b, 3584 + p + 9, 72) + buf_set_byte(b, 3584 + p + 10, 65) + buf_set_byte(b, 3584 + p + 11, 50) + buf_set_byte(b, 3584 + p + 12, 53) + buf_set_byte(b, 3584 + p + 13, 54) + buf_set_byte(b, 3584 + p + 14, 83) + buf_set_byte(b, 3584 + p + 15, 85) + buf_set_byte(b, 3584 + p + 16, 77) + buf_set_byte(b, 3584 + p + 17, 83) + buf_set_byte(b, 3584 + p + 18, 0) +
          buf_set_byte(b, 4096 + 0, 110) + buf_set_byte(b, 4096 + 1, 97) + buf_set_byte(b, 4096 + 2, 116) + buf_set_byte(b, 4096 + 3, 105) + buf_set_byte(b, 4096 + 4, 118) + buf_set_byte(b, 4096 + 5, 101) + buf_set_byte(b, 4096 + 6, 95) + buf_set_byte(b, 4096 + 7, 97) + buf_set_byte(b, 4096 + 8, 99) + buf_set_byte(b, 4096 + 9, 99) + buf_set_byte(b, 4096 + 10, 117) + buf_set_byte(b, 4096 + 11, 109) + buf_set_byte(b, 4096 + 12, 95) + buf_set_byte(b, 4096 + 13, 99) + buf_set_byte(b, 4096 + 14, 121) + buf_set_byte(b, 4096 + 15, 99) + buf_set_byte(b, 4096 + 16, 108) + buf_set_byte(b, 4096 + 17, 101) + buf_set_byte(b, 4096 + 18, 95) + buf_set_byte(b, 4096 + 19, 119) + buf_set_byte(b, 4096 + 20, 97) + buf_set_byte(b, 4096 + 21, 108) + buf_set_byte(b, 4096 + 22, 108) + buf_set_byte(b, 4096 + 23, 101) + buf_set_byte(b, 4096 + 24, 116) + buf_set_byte(b, 4096 + 25, 95) + buf_set_byte(b, 4096 + 26, 103) + buf_set_byte(b, 4096 + 27, 97) + buf_set_byte(b, 4096 + 28, 116) + buf_set_byte(b, 4096 + 29, 101) + buf_set_byte(b, 4096 + 30, 46) + buf_set_byte(b, 4096 + 31, 101) + buf_set_byte(b, 4096 + 32, 108) + buf_set_byte(b, 4096 + 33, 102) + buf_set_byte(b, 4096 + 34, 0) +
          wr64(b, 232, 34) in
  z != 999999999 ? b : b;
effect(mmap)
fn out_list_13(b:int) -> int =
  let b0 = out_ch(b, 66) in
  let b1 = out_ch(b0, 49) in
  let b2 = out_ch(b1, 51) in
  let b3 = out_ch(b2, 124) in
  let b4 = out_ch(b3, 98) in
  let b5 = out_ch(b4, 97) in
  let b6 = out_ch(b5, 116) in
  let b7 = out_ch(b6, 99) in
  let b8 = out_ch(b7, 104) in
  let b9 = out_ch(b8, 49) in
  let b10 = out_ch(b9, 51) in
  let b11 = out_ch(b10, 47) in
  let b12 = out_ch(b11, 110) in
  let b13 = out_ch(b12, 97) in
  let b14 = out_ch(b13, 116) in
  let b15 = out_ch(b14, 105) in
  let b16 = out_ch(b15, 118) in
  let b17 = out_ch(b16, 101) in
  let b18 = out_ch(b17, 95) in
  let b19 = out_ch(b18, 97) in
  let b20 = out_ch(b19, 99) in
  let b21 = out_ch(b20, 99) in
  let b22 = out_ch(b21, 117) in
  let b23 = out_ch(b22, 109) in
  let b24 = out_ch(b23, 95) in
  let b25 = out_ch(b24, 99) in
  let b26 = out_ch(b25, 121) in
  let b27 = out_ch(b26, 99) in
  let b28 = out_ch(b27, 108) in
  let b29 = out_ch(b28, 101) in
  let b30 = out_ch(b29, 95) in
  let b31 = out_ch(b30, 119) in
  let b32 = out_ch(b31, 97) in
  let b33 = out_ch(b32, 108) in
  let b34 = out_ch(b33, 108) in
  let b35 = out_ch(b34, 101) in
  let b36 = out_ch(b35, 116) in
  let b37 = out_ch(b36, 95) in
  let b38 = out_ch(b37, 103) in
  let b39 = out_ch(b38, 97) in
  let b40 = out_ch(b39, 116) in
  let b41 = out_ch(b40, 101) in
  let b42 = out_ch(b41, 46) in
  let b43 = out_ch(b42, 101) in
  let b44 = out_ch(b43, 108) in
  let b45 = out_ch(b44, 102) in
  let b46 = out_ch(b45, 10) in
  b46;

effect(mmap)
fn setup_batch_14(b:int) -> int =
  let p = rd64(b, 216) in
  let z = buf_set_byte(b, 3072 + p + 0, 98) + buf_set_byte(b, 3072 + p + 1, 97) + buf_set_byte(b, 3072 + p + 2, 116) + buf_set_byte(b, 3072 + p + 3, 99) + buf_set_byte(b, 3072 + p + 4, 104) + buf_set_byte(b, 3072 + p + 5, 49) + buf_set_byte(b, 3072 + p + 6, 52) + buf_set_byte(b, 3072 + p + 7, 47) + buf_set_byte(b, 3072 + p + 8, 110) + buf_set_byte(b, 3072 + p + 9, 97) + buf_set_byte(b, 3072 + p + 10, 116) + buf_set_byte(b, 3072 + p + 11, 105) + buf_set_byte(b, 3072 + p + 12, 118) + buf_set_byte(b, 3072 + p + 13, 101) + buf_set_byte(b, 3072 + p + 14, 95) + buf_set_byte(b, 3072 + p + 15, 108) + buf_set_byte(b, 3072 + p + 16, 101) + buf_set_byte(b, 3072 + p + 17, 100) + buf_set_byte(b, 3072 + p + 18, 103) + buf_set_byte(b, 3072 + p + 19, 101) + buf_set_byte(b, 3072 + p + 20, 114) + buf_set_byte(b, 3072 + p + 21, 95) + buf_set_byte(b, 3072 + p + 22, 115) + buf_set_byte(b, 3072 + p + 23, 117) + buf_set_byte(b, 3072 + p + 24, 105) + buf_set_byte(b, 3072 + p + 25, 116) + buf_set_byte(b, 3072 + p + 26, 101) + buf_set_byte(b, 3072 + p + 27, 95) + buf_set_byte(b, 3072 + p + 28, 103) + buf_set_byte(b, 3072 + p + 29, 97) + buf_set_byte(b, 3072 + p + 30, 116) + buf_set_byte(b, 3072 + p + 31, 101) + buf_set_byte(b, 3072 + p + 32, 46) + buf_set_byte(b, 3072 + p + 33, 101) + buf_set_byte(b, 3072 + p + 34, 108) + buf_set_byte(b, 3072 + p + 35, 102) + buf_set_byte(b, 3072 + p + 36, 0) +
          buf_set_byte(b, 3584 + p + 0, 98) + buf_set_byte(b, 3584 + p + 1, 97) + buf_set_byte(b, 3584 + p + 2, 116) + buf_set_byte(b, 3584 + p + 3, 99) + buf_set_byte(b, 3584 + p + 4, 104) + buf_set_byte(b, 3584 + p + 5, 49) + buf_set_byte(b, 3584 + p + 6, 52) + buf_set_byte(b, 3584 + p + 7, 47) + buf_set_byte(b, 3584 + p + 8, 83) + buf_set_byte(b, 3584 + p + 9, 72) + buf_set_byte(b, 3584 + p + 10, 65) + buf_set_byte(b, 3584 + p + 11, 50) + buf_set_byte(b, 3584 + p + 12, 53) + buf_set_byte(b, 3584 + p + 13, 54) + buf_set_byte(b, 3584 + p + 14, 83) + buf_set_byte(b, 3584 + p + 15, 85) + buf_set_byte(b, 3584 + p + 16, 77) + buf_set_byte(b, 3584 + p + 17, 83) + buf_set_byte(b, 3584 + p + 18, 0) +
          buf_set_byte(b, 4096 + 0, 110) + buf_set_byte(b, 4096 + 1, 97) + buf_set_byte(b, 4096 + 2, 116) + buf_set_byte(b, 4096 + 3, 105) + buf_set_byte(b, 4096 + 4, 118) + buf_set_byte(b, 4096 + 5, 101) + buf_set_byte(b, 4096 + 6, 95) + buf_set_byte(b, 4096 + 7, 108) + buf_set_byte(b, 4096 + 8, 101) + buf_set_byte(b, 4096 + 9, 100) + buf_set_byte(b, 4096 + 10, 103) + buf_set_byte(b, 4096 + 11, 101) + buf_set_byte(b, 4096 + 12, 114) + buf_set_byte(b, 4096 + 13, 95) + buf_set_byte(b, 4096 + 14, 115) + buf_set_byte(b, 4096 + 15, 117) + buf_set_byte(b, 4096 + 16, 105) + buf_set_byte(b, 4096 + 17, 116) + buf_set_byte(b, 4096 + 18, 101) + buf_set_byte(b, 4096 + 19, 95) + buf_set_byte(b, 4096 + 20, 103) + buf_set_byte(b, 4096 + 21, 97) + buf_set_byte(b, 4096 + 22, 116) + buf_set_byte(b, 4096 + 23, 101) + buf_set_byte(b, 4096 + 24, 46) + buf_set_byte(b, 4096 + 25, 101) + buf_set_byte(b, 4096 + 26, 108) + buf_set_byte(b, 4096 + 27, 102) + buf_set_byte(b, 4096 + 28, 0) +
          wr64(b, 232, 28) in
  z != 999999999 ? b : b;
effect(mmap)
fn out_list_14(b:int) -> int =
  let b0 = out_ch(b, 66) in
  let b1 = out_ch(b0, 49) in
  let b2 = out_ch(b1, 52) in
  let b3 = out_ch(b2, 124) in
  let b4 = out_ch(b3, 98) in
  let b5 = out_ch(b4, 97) in
  let b6 = out_ch(b5, 116) in
  let b7 = out_ch(b6, 99) in
  let b8 = out_ch(b7, 104) in
  let b9 = out_ch(b8, 49) in
  let b10 = out_ch(b9, 52) in
  let b11 = out_ch(b10, 47) in
  let b12 = out_ch(b11, 110) in
  let b13 = out_ch(b12, 97) in
  let b14 = out_ch(b13, 116) in
  let b15 = out_ch(b14, 105) in
  let b16 = out_ch(b15, 118) in
  let b17 = out_ch(b16, 101) in
  let b18 = out_ch(b17, 95) in
  let b19 = out_ch(b18, 108) in
  let b20 = out_ch(b19, 101) in
  let b21 = out_ch(b20, 100) in
  let b22 = out_ch(b21, 103) in
  let b23 = out_ch(b22, 101) in
  let b24 = out_ch(b23, 114) in
  let b25 = out_ch(b24, 95) in
  let b26 = out_ch(b25, 115) in
  let b27 = out_ch(b26, 117) in
  let b28 = out_ch(b27, 105) in
  let b29 = out_ch(b28, 116) in
  let b30 = out_ch(b29, 101) in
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
fn setup_batch_15(b:int) -> int =
  let p = rd64(b, 216) in
  let z = buf_set_byte(b, 3072 + p + 0, 98) + buf_set_byte(b, 3072 + p + 1, 97) + buf_set_byte(b, 3072 + p + 2, 116) + buf_set_byte(b, 3072 + p + 3, 99) + buf_set_byte(b, 3072 + p + 4, 104) + buf_set_byte(b, 3072 + p + 5, 49) + buf_set_byte(b, 3072 + p + 6, 53) + buf_set_byte(b, 3072 + p + 7, 47) + buf_set_byte(b, 3072 + p + 8, 110) + buf_set_byte(b, 3072 + p + 9, 97) + buf_set_byte(b, 3072 + p + 10, 116) + buf_set_byte(b, 3072 + p + 11, 105) + buf_set_byte(b, 3072 + p + 12, 118) + buf_set_byte(b, 3072 + p + 13, 101) + buf_set_byte(b, 3072 + p + 14, 95) + buf_set_byte(b, 3072 + p + 15, 108) + buf_set_byte(b, 3072 + p + 16, 101) + buf_set_byte(b, 3072 + p + 17, 100) + buf_set_byte(b, 3072 + p + 18, 103) + buf_set_byte(b, 3072 + p + 19, 101) + buf_set_byte(b, 3072 + p + 20, 114) + buf_set_byte(b, 3072 + p + 21, 95) + buf_set_byte(b, 3072 + p + 22, 115) + buf_set_byte(b, 3072 + p + 23, 121) + buf_set_byte(b, 3072 + p + 24, 110) + buf_set_byte(b, 3072 + p + 25, 116) + buf_set_byte(b, 3072 + p + 26, 104) + buf_set_byte(b, 3072 + p + 27, 95) + buf_set_byte(b, 3072 + p + 28, 107) + buf_set_byte(b, 3072 + p + 29, 101) + buf_set_byte(b, 3072 + p + 30, 121) + buf_set_byte(b, 3072 + p + 31, 101) + buf_set_byte(b, 3072 + p + 32, 100) + buf_set_byte(b, 3072 + p + 33, 95) + buf_set_byte(b, 3072 + p + 34, 103) + buf_set_byte(b, 3072 + p + 35, 97) + buf_set_byte(b, 3072 + p + 36, 116) + buf_set_byte(b, 3072 + p + 37, 101) + buf_set_byte(b, 3072 + p + 38, 46) + buf_set_byte(b, 3072 + p + 39, 101) + buf_set_byte(b, 3072 + p + 40, 108) + buf_set_byte(b, 3072 + p + 41, 102) + buf_set_byte(b, 3072 + p + 42, 0) +
          buf_set_byte(b, 3584 + p + 0, 98) + buf_set_byte(b, 3584 + p + 1, 97) + buf_set_byte(b, 3584 + p + 2, 116) + buf_set_byte(b, 3584 + p + 3, 99) + buf_set_byte(b, 3584 + p + 4, 104) + buf_set_byte(b, 3584 + p + 5, 49) + buf_set_byte(b, 3584 + p + 6, 53) + buf_set_byte(b, 3584 + p + 7, 47) + buf_set_byte(b, 3584 + p + 8, 83) + buf_set_byte(b, 3584 + p + 9, 72) + buf_set_byte(b, 3584 + p + 10, 65) + buf_set_byte(b, 3584 + p + 11, 50) + buf_set_byte(b, 3584 + p + 12, 53) + buf_set_byte(b, 3584 + p + 13, 54) + buf_set_byte(b, 3584 + p + 14, 83) + buf_set_byte(b, 3584 + p + 15, 85) + buf_set_byte(b, 3584 + p + 16, 77) + buf_set_byte(b, 3584 + p + 17, 83) + buf_set_byte(b, 3584 + p + 18, 0) +
          buf_set_byte(b, 4096 + 0, 110) + buf_set_byte(b, 4096 + 1, 97) + buf_set_byte(b, 4096 + 2, 116) + buf_set_byte(b, 4096 + 3, 105) + buf_set_byte(b, 4096 + 4, 118) + buf_set_byte(b, 4096 + 5, 101) + buf_set_byte(b, 4096 + 6, 95) + buf_set_byte(b, 4096 + 7, 108) + buf_set_byte(b, 4096 + 8, 101) + buf_set_byte(b, 4096 + 9, 100) + buf_set_byte(b, 4096 + 10, 103) + buf_set_byte(b, 4096 + 11, 101) + buf_set_byte(b, 4096 + 12, 114) + buf_set_byte(b, 4096 + 13, 95) + buf_set_byte(b, 4096 + 14, 115) + buf_set_byte(b, 4096 + 15, 121) + buf_set_byte(b, 4096 + 16, 110) + buf_set_byte(b, 4096 + 17, 116) + buf_set_byte(b, 4096 + 18, 104) + buf_set_byte(b, 4096 + 19, 95) + buf_set_byte(b, 4096 + 20, 107) + buf_set_byte(b, 4096 + 21, 101) + buf_set_byte(b, 4096 + 22, 121) + buf_set_byte(b, 4096 + 23, 101) + buf_set_byte(b, 4096 + 24, 100) + buf_set_byte(b, 4096 + 25, 95) + buf_set_byte(b, 4096 + 26, 103) + buf_set_byte(b, 4096 + 27, 97) + buf_set_byte(b, 4096 + 28, 116) + buf_set_byte(b, 4096 + 29, 101) + buf_set_byte(b, 4096 + 30, 46) + buf_set_byte(b, 4096 + 31, 101) + buf_set_byte(b, 4096 + 32, 108) + buf_set_byte(b, 4096 + 33, 102) + buf_set_byte(b, 4096 + 34, 0) +
          wr64(b, 232, 34) in
  z != 999999999 ? b : b;
effect(mmap)
fn out_list_15(b:int) -> int =
  let b0 = out_ch(b, 66) in
  let b1 = out_ch(b0, 49) in
  let b2 = out_ch(b1, 53) in
  let b3 = out_ch(b2, 124) in
  let b4 = out_ch(b3, 98) in
  let b5 = out_ch(b4, 97) in
  let b6 = out_ch(b5, 116) in
  let b7 = out_ch(b6, 99) in
  let b8 = out_ch(b7, 104) in
  let b9 = out_ch(b8, 49) in
  let b10 = out_ch(b9, 53) in
  let b11 = out_ch(b10, 47) in
  let b12 = out_ch(b11, 110) in
  let b13 = out_ch(b12, 97) in
  let b14 = out_ch(b13, 116) in
  let b15 = out_ch(b14, 105) in
  let b16 = out_ch(b15, 118) in
  let b17 = out_ch(b16, 101) in
  let b18 = out_ch(b17, 95) in
  let b19 = out_ch(b18, 108) in
  let b20 = out_ch(b19, 101) in
  let b21 = out_ch(b20, 100) in
  let b22 = out_ch(b21, 103) in
  let b23 = out_ch(b22, 101) in
  let b24 = out_ch(b23, 114) in
  let b25 = out_ch(b24, 95) in
  let b26 = out_ch(b25, 115) in
  let b27 = out_ch(b26, 121) in
  let b28 = out_ch(b27, 110) in
  let b29 = out_ch(b28, 116) in
  let b30 = out_ch(b29, 104) in
  let b31 = out_ch(b30, 95) in
  let b32 = out_ch(b31, 107) in
  let b33 = out_ch(b32, 101) in
  let b34 = out_ch(b33, 121) in
  let b35 = out_ch(b34, 101) in
  let b36 = out_ch(b35, 100) in
  let b37 = out_ch(b36, 95) in
  let b38 = out_ch(b37, 103) in
  let b39 = out_ch(b38, 97) in
  let b40 = out_ch(b39, 116) in
  let b41 = out_ch(b40, 101) in
  let b42 = out_ch(b41, 46) in
  let b43 = out_ch(b42, 101) in
  let b44 = out_ch(b43, 108) in
  let b45 = out_ch(b44, 102) in
  let b46 = out_ch(b45, 10) in
  b46;

effect(mmap)
fn setup_batch_16(b:int) -> int =
  let p = rd64(b, 216) in
  let z = buf_set_byte(b, 3072 + p + 0, 98) + buf_set_byte(b, 3072 + p + 1, 97) + buf_set_byte(b, 3072 + p + 2, 116) + buf_set_byte(b, 3072 + p + 3, 99) + buf_set_byte(b, 3072 + p + 4, 104) + buf_set_byte(b, 3072 + p + 5, 49) + buf_set_byte(b, 3072 + p + 6, 54) + buf_set_byte(b, 3072 + p + 7, 47) + buf_set_byte(b, 3072 + p + 8, 110) + buf_set_byte(b, 3072 + p + 9, 97) + buf_set_byte(b, 3072 + p + 10, 116) + buf_set_byte(b, 3072 + p + 11, 105) + buf_set_byte(b, 3072 + p + 12, 118) + buf_set_byte(b, 3072 + p + 13, 101) + buf_set_byte(b, 3072 + p + 14, 95) + buf_set_byte(b, 3072 + p + 15, 103) + buf_set_byte(b, 3072 + p + 16, 101) + buf_set_byte(b, 3072 + p + 17, 111) + buf_set_byte(b, 3072 + p + 18, 109) + buf_set_byte(b, 3072 + p + 19, 95) + buf_set_byte(b, 3072 + p + 20, 97) + buf_set_byte(b, 3072 + p + 21, 112) + buf_set_byte(b, 3072 + p + 22, 112) + buf_set_byte(b, 3072 + p + 23, 115) + buf_set_byte(b, 3072 + p + 24, 95) + buf_set_byte(b, 3072 + p + 25, 103) + buf_set_byte(b, 3072 + p + 26, 97) + buf_set_byte(b, 3072 + p + 27, 116) + buf_set_byte(b, 3072 + p + 28, 101) + buf_set_byte(b, 3072 + p + 29, 46) + buf_set_byte(b, 3072 + p + 30, 101) + buf_set_byte(b, 3072 + p + 31, 108) + buf_set_byte(b, 3072 + p + 32, 102) + buf_set_byte(b, 3072 + p + 33, 0) +
          buf_set_byte(b, 3584 + p + 0, 98) + buf_set_byte(b, 3584 + p + 1, 97) + buf_set_byte(b, 3584 + p + 2, 116) + buf_set_byte(b, 3584 + p + 3, 99) + buf_set_byte(b, 3584 + p + 4, 104) + buf_set_byte(b, 3584 + p + 5, 49) + buf_set_byte(b, 3584 + p + 6, 54) + buf_set_byte(b, 3584 + p + 7, 47) + buf_set_byte(b, 3584 + p + 8, 83) + buf_set_byte(b, 3584 + p + 9, 72) + buf_set_byte(b, 3584 + p + 10, 65) + buf_set_byte(b, 3584 + p + 11, 50) + buf_set_byte(b, 3584 + p + 12, 53) + buf_set_byte(b, 3584 + p + 13, 54) + buf_set_byte(b, 3584 + p + 14, 83) + buf_set_byte(b, 3584 + p + 15, 85) + buf_set_byte(b, 3584 + p + 16, 77) + buf_set_byte(b, 3584 + p + 17, 83) + buf_set_byte(b, 3584 + p + 18, 0) +
          buf_set_byte(b, 4096 + 0, 110) + buf_set_byte(b, 4096 + 1, 97) + buf_set_byte(b, 4096 + 2, 116) + buf_set_byte(b, 4096 + 3, 105) + buf_set_byte(b, 4096 + 4, 118) + buf_set_byte(b, 4096 + 5, 101) + buf_set_byte(b, 4096 + 6, 95) + buf_set_byte(b, 4096 + 7, 103) + buf_set_byte(b, 4096 + 8, 101) + buf_set_byte(b, 4096 + 9, 111) + buf_set_byte(b, 4096 + 10, 109) + buf_set_byte(b, 4096 + 11, 95) + buf_set_byte(b, 4096 + 12, 97) + buf_set_byte(b, 4096 + 13, 112) + buf_set_byte(b, 4096 + 14, 112) + buf_set_byte(b, 4096 + 15, 115) + buf_set_byte(b, 4096 + 16, 95) + buf_set_byte(b, 4096 + 17, 103) + buf_set_byte(b, 4096 + 18, 97) + buf_set_byte(b, 4096 + 19, 116) + buf_set_byte(b, 4096 + 20, 101) + buf_set_byte(b, 4096 + 21, 46) + buf_set_byte(b, 4096 + 22, 101) + buf_set_byte(b, 4096 + 23, 108) + buf_set_byte(b, 4096 + 24, 102) + buf_set_byte(b, 4096 + 25, 0) +
          wr64(b, 232, 25) in
  z != 999999999 ? b : b;
effect(mmap)
fn out_list_16(b:int) -> int =
  let b0 = out_ch(b, 66) in
  let b1 = out_ch(b0, 49) in
  let b2 = out_ch(b1, 54) in
  let b3 = out_ch(b2, 124) in
  let b4 = out_ch(b3, 98) in
  let b5 = out_ch(b4, 97) in
  let b6 = out_ch(b5, 116) in
  let b7 = out_ch(b6, 99) in
  let b8 = out_ch(b7, 104) in
  let b9 = out_ch(b8, 49) in
  let b10 = out_ch(b9, 54) in
  let b11 = out_ch(b10, 47) in
  let b12 = out_ch(b11, 110) in
  let b13 = out_ch(b12, 97) in
  let b14 = out_ch(b13, 116) in
  let b15 = out_ch(b14, 105) in
  let b16 = out_ch(b15, 118) in
  let b17 = out_ch(b16, 101) in
  let b18 = out_ch(b17, 95) in
  let b19 = out_ch(b18, 103) in
  let b20 = out_ch(b19, 101) in
  let b21 = out_ch(b20, 111) in
  let b22 = out_ch(b21, 109) in
  let b23 = out_ch(b22, 95) in
  let b24 = out_ch(b23, 97) in
  let b25 = out_ch(b24, 112) in
  let b26 = out_ch(b25, 112) in
  let b27 = out_ch(b26, 115) in
  let b28 = out_ch(b27, 95) in
  let b29 = out_ch(b28, 103) in
  let b30 = out_ch(b29, 97) in
  let b31 = out_ch(b30, 116) in
  let b32 = out_ch(b31, 101) in
  let b33 = out_ch(b32, 46) in
  let b34 = out_ch(b33, 101) in
  let b35 = out_ch(b34, 108) in
  let b36 = out_ch(b35, 102) in
  let b37 = out_ch(b36, 10) in
  b37;

effect(mmap)
fn setup_batch_17(b:int) -> int =
  let p = rd64(b, 216) in
  let z = buf_set_byte(b, 3072 + p + 0, 98) + buf_set_byte(b, 3072 + p + 1, 97) + buf_set_byte(b, 3072 + p + 2, 116) + buf_set_byte(b, 3072 + p + 3, 99) + buf_set_byte(b, 3072 + p + 4, 104) + buf_set_byte(b, 3072 + p + 5, 49) + buf_set_byte(b, 3072 + p + 6, 55) + buf_set_byte(b, 3072 + p + 7, 47) + buf_set_byte(b, 3072 + p + 8, 110) + buf_set_byte(b, 3072 + p + 9, 97) + buf_set_byte(b, 3072 + p + 10, 116) + buf_set_byte(b, 3072 + p + 11, 105) + buf_set_byte(b, 3072 + p + 12, 118) + buf_set_byte(b, 3072 + p + 13, 101) + buf_set_byte(b, 3072 + p + 14, 95) + buf_set_byte(b, 3072 + p + 15, 99) + buf_set_byte(b, 3072 + p + 16, 117) + buf_set_byte(b, 3072 + p + 17, 114) + buf_set_byte(b, 3072 + p + 18, 118) + buf_set_byte(b, 3072 + p + 19, 101) + buf_set_byte(b, 3072 + p + 20, 95) + buf_set_byte(b, 3072 + p + 21, 109) + buf_set_byte(b, 3072 + p + 22, 97) + buf_set_byte(b, 3072 + p + 23, 116) + buf_set_byte(b, 3072 + p + 24, 95) + buf_set_byte(b, 3072 + p + 25, 108) + buf_set_byte(b, 3072 + p + 26, 111) + buf_set_byte(b, 3072 + p + 27, 103) + buf_set_byte(b, 3072 + p + 28, 105) + buf_set_byte(b, 3072 + p + 29, 115) + buf_set_byte(b, 3072 + p + 30, 116) + buf_set_byte(b, 3072 + p + 31, 105) + buf_set_byte(b, 3072 + p + 32, 99) + buf_set_byte(b, 3072 + p + 33, 115) + buf_set_byte(b, 3072 + p + 34, 95) + buf_set_byte(b, 3072 + p + 35, 103) + buf_set_byte(b, 3072 + p + 36, 97) + buf_set_byte(b, 3072 + p + 37, 116) + buf_set_byte(b, 3072 + p + 38, 101) + buf_set_byte(b, 3072 + p + 39, 46) + buf_set_byte(b, 3072 + p + 40, 101) + buf_set_byte(b, 3072 + p + 41, 108) + buf_set_byte(b, 3072 + p + 42, 102) + buf_set_byte(b, 3072 + p + 43, 0) +
          buf_set_byte(b, 3584 + p + 0, 98) + buf_set_byte(b, 3584 + p + 1, 97) + buf_set_byte(b, 3584 + p + 2, 116) + buf_set_byte(b, 3584 + p + 3, 99) + buf_set_byte(b, 3584 + p + 4, 104) + buf_set_byte(b, 3584 + p + 5, 49) + buf_set_byte(b, 3584 + p + 6, 55) + buf_set_byte(b, 3584 + p + 7, 47) + buf_set_byte(b, 3584 + p + 8, 83) + buf_set_byte(b, 3584 + p + 9, 72) + buf_set_byte(b, 3584 + p + 10, 65) + buf_set_byte(b, 3584 + p + 11, 50) + buf_set_byte(b, 3584 + p + 12, 53) + buf_set_byte(b, 3584 + p + 13, 54) + buf_set_byte(b, 3584 + p + 14, 83) + buf_set_byte(b, 3584 + p + 15, 85) + buf_set_byte(b, 3584 + p + 16, 77) + buf_set_byte(b, 3584 + p + 17, 83) + buf_set_byte(b, 3584 + p + 18, 0) +
          buf_set_byte(b, 4096 + 0, 110) + buf_set_byte(b, 4096 + 1, 97) + buf_set_byte(b, 4096 + 2, 116) + buf_set_byte(b, 4096 + 3, 105) + buf_set_byte(b, 4096 + 4, 118) + buf_set_byte(b, 4096 + 5, 101) + buf_set_byte(b, 4096 + 6, 95) + buf_set_byte(b, 4096 + 7, 99) + buf_set_byte(b, 4096 + 8, 117) + buf_set_byte(b, 4096 + 9, 114) + buf_set_byte(b, 4096 + 10, 118) + buf_set_byte(b, 4096 + 11, 101) + buf_set_byte(b, 4096 + 12, 95) + buf_set_byte(b, 4096 + 13, 109) + buf_set_byte(b, 4096 + 14, 97) + buf_set_byte(b, 4096 + 15, 116) + buf_set_byte(b, 4096 + 16, 95) + buf_set_byte(b, 4096 + 17, 108) + buf_set_byte(b, 4096 + 18, 111) + buf_set_byte(b, 4096 + 19, 103) + buf_set_byte(b, 4096 + 20, 105) + buf_set_byte(b, 4096 + 21, 115) + buf_set_byte(b, 4096 + 22, 116) + buf_set_byte(b, 4096 + 23, 105) + buf_set_byte(b, 4096 + 24, 99) + buf_set_byte(b, 4096 + 25, 115) + buf_set_byte(b, 4096 + 26, 95) + buf_set_byte(b, 4096 + 27, 103) + buf_set_byte(b, 4096 + 28, 97) + buf_set_byte(b, 4096 + 29, 116) + buf_set_byte(b, 4096 + 30, 101) + buf_set_byte(b, 4096 + 31, 46) + buf_set_byte(b, 4096 + 32, 101) + buf_set_byte(b, 4096 + 33, 108) + buf_set_byte(b, 4096 + 34, 102) + buf_set_byte(b, 4096 + 35, 0) +
          wr64(b, 232, 35) in
  z != 999999999 ? b : b;
effect(mmap)
fn out_list_17(b:int) -> int =
  let b0 = out_ch(b, 66) in
  let b1 = out_ch(b0, 49) in
  let b2 = out_ch(b1, 55) in
  let b3 = out_ch(b2, 124) in
  let b4 = out_ch(b3, 98) in
  let b5 = out_ch(b4, 97) in
  let b6 = out_ch(b5, 116) in
  let b7 = out_ch(b6, 99) in
  let b8 = out_ch(b7, 104) in
  let b9 = out_ch(b8, 49) in
  let b10 = out_ch(b9, 55) in
  let b11 = out_ch(b10, 47) in
  let b12 = out_ch(b11, 110) in
  let b13 = out_ch(b12, 97) in
  let b14 = out_ch(b13, 116) in
  let b15 = out_ch(b14, 105) in
  let b16 = out_ch(b15, 118) in
  let b17 = out_ch(b16, 101) in
  let b18 = out_ch(b17, 95) in
  let b19 = out_ch(b18, 99) in
  let b20 = out_ch(b19, 117) in
  let b21 = out_ch(b20, 114) in
  let b22 = out_ch(b21, 118) in
  let b23 = out_ch(b22, 101) in
  let b24 = out_ch(b23, 95) in
  let b25 = out_ch(b24, 109) in
  let b26 = out_ch(b25, 97) in
  let b27 = out_ch(b26, 116) in
  let b28 = out_ch(b27, 95) in
  let b29 = out_ch(b28, 108) in
  let b30 = out_ch(b29, 111) in
  let b31 = out_ch(b30, 103) in
  let b32 = out_ch(b31, 105) in
  let b33 = out_ch(b32, 115) in
  let b34 = out_ch(b33, 116) in
  let b35 = out_ch(b34, 105) in
  let b36 = out_ch(b35, 99) in
  let b37 = out_ch(b36, 115) in
  let b38 = out_ch(b37, 95) in
  let b39 = out_ch(b38, 103) in
  let b40 = out_ch(b39, 97) in
  let b41 = out_ch(b40, 116) in
  let b42 = out_ch(b41, 101) in
  let b43 = out_ch(b42, 46) in
  let b44 = out_ch(b43, 101) in
  let b45 = out_ch(b44, 108) in
  let b46 = out_ch(b45, 102) in
  let b47 = out_ch(b46, 10) in
  b47;

effect(mmap)
fn setup_batch_18(b:int) -> int =
  let p = rd64(b, 216) in
  let z = buf_set_byte(b, 3072 + p + 0, 98) + buf_set_byte(b, 3072 + p + 1, 97) + buf_set_byte(b, 3072 + p + 2, 116) + buf_set_byte(b, 3072 + p + 3, 99) + buf_set_byte(b, 3072 + p + 4, 104) + buf_set_byte(b, 3072 + p + 5, 49) + buf_set_byte(b, 3072 + p + 6, 56) + buf_set_byte(b, 3072 + p + 7, 47) + buf_set_byte(b, 3072 + p + 8, 110) + buf_set_byte(b, 3072 + p + 9, 97) + buf_set_byte(b, 3072 + p + 10, 116) + buf_set_byte(b, 3072 + p + 11, 105) + buf_set_byte(b, 3072 + p + 12, 118) + buf_set_byte(b, 3072 + p + 13, 101) + buf_set_byte(b, 3072 + p + 14, 95) + buf_set_byte(b, 3072 + p + 15, 103) + buf_set_byte(b, 3072 + p + 16, 99) + buf_set_byte(b, 3072 + p + 17, 95) + buf_set_byte(b, 3072 + p + 18, 97) + buf_set_byte(b, 3072 + p + 19, 112) + buf_set_byte(b, 3072 + p + 20, 112) + buf_set_byte(b, 3072 + p + 21, 115) + buf_set_byte(b, 3072 + p + 22, 95) + buf_set_byte(b, 3072 + p + 23, 103) + buf_set_byte(b, 3072 + p + 24, 97) + buf_set_byte(b, 3072 + p + 25, 116) + buf_set_byte(b, 3072 + p + 26, 101) + buf_set_byte(b, 3072 + p + 27, 46) + buf_set_byte(b, 3072 + p + 28, 101) + buf_set_byte(b, 3072 + p + 29, 108) + buf_set_byte(b, 3072 + p + 30, 102) + buf_set_byte(b, 3072 + p + 31, 0) +
          buf_set_byte(b, 3584 + p + 0, 98) + buf_set_byte(b, 3584 + p + 1, 97) + buf_set_byte(b, 3584 + p + 2, 116) + buf_set_byte(b, 3584 + p + 3, 99) + buf_set_byte(b, 3584 + p + 4, 104) + buf_set_byte(b, 3584 + p + 5, 49) + buf_set_byte(b, 3584 + p + 6, 56) + buf_set_byte(b, 3584 + p + 7, 47) + buf_set_byte(b, 3584 + p + 8, 83) + buf_set_byte(b, 3584 + p + 9, 72) + buf_set_byte(b, 3584 + p + 10, 65) + buf_set_byte(b, 3584 + p + 11, 50) + buf_set_byte(b, 3584 + p + 12, 53) + buf_set_byte(b, 3584 + p + 13, 54) + buf_set_byte(b, 3584 + p + 14, 83) + buf_set_byte(b, 3584 + p + 15, 85) + buf_set_byte(b, 3584 + p + 16, 77) + buf_set_byte(b, 3584 + p + 17, 83) + buf_set_byte(b, 3584 + p + 18, 0) +
          buf_set_byte(b, 4096 + 0, 110) + buf_set_byte(b, 4096 + 1, 97) + buf_set_byte(b, 4096 + 2, 116) + buf_set_byte(b, 4096 + 3, 105) + buf_set_byte(b, 4096 + 4, 118) + buf_set_byte(b, 4096 + 5, 101) + buf_set_byte(b, 4096 + 6, 95) + buf_set_byte(b, 4096 + 7, 103) + buf_set_byte(b, 4096 + 8, 99) + buf_set_byte(b, 4096 + 9, 95) + buf_set_byte(b, 4096 + 10, 97) + buf_set_byte(b, 4096 + 11, 112) + buf_set_byte(b, 4096 + 12, 112) + buf_set_byte(b, 4096 + 13, 115) + buf_set_byte(b, 4096 + 14, 95) + buf_set_byte(b, 4096 + 15, 103) + buf_set_byte(b, 4096 + 16, 97) + buf_set_byte(b, 4096 + 17, 116) + buf_set_byte(b, 4096 + 18, 101) + buf_set_byte(b, 4096 + 19, 46) + buf_set_byte(b, 4096 + 20, 101) + buf_set_byte(b, 4096 + 21, 108) + buf_set_byte(b, 4096 + 22, 102) + buf_set_byte(b, 4096 + 23, 0) +
          wr64(b, 232, 23) in
  z != 999999999 ? b : b;
effect(mmap)
