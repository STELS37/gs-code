  let _s3 = buf_set_byte(p + (_s2 & 0), 3, 61) in
  let _s4 = buf_set_byte(p + (_s3 & 0), 4, 117) in
  let _s5 = buf_set_byte(p + (_s4 & 0), 5, 110) in
  let _s6 = buf_set_byte(p + (_s5 & 0), 6, 107) in
  let _s7 = buf_set_byte(p + (_s6 & 0), 7, 110) in
  let _s8 = buf_set_byte(p + (_s7 & 0), 8, 111) in
  let _s9 = buf_set_byte(p + (_s8 & 0), 9, 119) in
  let _s10 = buf_set_byte(p + (_s9 & 0), 10, 110) in
  let _s11 = buf_set_byte(p + (_s10 & 0), 11, 95) in
  let _s12 = buf_set_byte(p + (_s11 & 0), 12, 99) in
  let _s13 = buf_set_byte(p + (_s12 & 0), 13, 109) in
  let _s14 = buf_set_byte(p + (_s13 & 0), 14, 100) in
  let _s15 = buf_set_byte(p + (_s14 & 0), 15, 10) in
  let _s16 = buf_set_byte(p + (_s15 & 0), 16, 0) in
  _s16 & 0;
effect(mmap) fn str_l_ent_init(p:int) -> int =
  let _s0 = buf_set_byte(p, 0, 101) in
  let _s1 = buf_set_byte(p + (_s0 & 0), 1, 110) in
  let _s2 = buf_set_byte(p + (_s1 & 0), 2, 116) in
  let _s3 = buf_set_byte(p + (_s2 & 0), 3, 114) in
  let _s4 = buf_set_byte(p + (_s3 & 0), 4, 105) in
  let _s5 = buf_set_byte(p + (_s4 & 0), 5, 101) in
  let _s6 = buf_set_byte(p + (_s5 & 0), 6, 115) in
  let _s7 = buf_set_byte(p + (_s6 & 0), 7, 61) in
  let _s8 = buf_set_byte(p + (_s7 & 0), 8, 0) in
  _s8 & 0;
effect(mmap) fn str_l_anc_init(p:int) -> int =
  let _s0 = buf_set_byte(p, 0, 32) in
  let _s1 = buf_set_byte(p + (_s0 & 0), 1, 112) in
  let _s2 = buf_set_byte(p + (_s1 & 0), 2, 97) in
  let _s3 = buf_set_byte(p + (_s2 & 0), 3, 99) in
  let _s4 = buf_set_byte(p + (_s3 & 0), 4, 107) in
  let _s5 = buf_set_byte(p + (_s4 & 0), 5, 65) in
  let _s6 = buf_set_byte(p + (_s5 & 0), 6, 110) in
  let _s7 = buf_set_byte(p + (_s6 & 0), 7, 99) in
  let _s8 = buf_set_byte(p + (_s7 & 0), 8, 104) in
  let _s9 = buf_set_byte(p + (_s8 & 0), 9, 111) in
  let _s10 = buf_set_byte(p + (_s9 & 0), 10, 114) in
  let _s11 = buf_set_byte(p + (_s10 & 0), 11, 115) in
  let _s12 = buf_set_byte(p + (_s11 & 0), 12, 61) in
  let _s13 = buf_set_byte(p + (_s12 & 0), 13, 0) in
  _s13 & 0;
effect(mmap) fn str_l_tail_init(p:int) -> int =
  let _s0 = buf_set_byte(p, 0, 32) in
  let _s1 = buf_set_byte(p + (_s0 & 0), 1, 116) in
  let _s2 = buf_set_byte(p + (_s1 & 0), 2, 97) in
  let _s3 = buf_set_byte(p + (_s2 & 0), 3, 105) in
  let _s4 = buf_set_byte(p + (_s3 & 0), 4, 108) in
  let _s5 = buf_set_byte(p + (_s4 & 0), 5, 61) in
  let _s6 = buf_set_byte(p + (_s5 & 0), 6, 0) in
  _s6 & 0;
effect(mmap) fn str_l_pf_init(p:int) -> int =
  let _s0 = buf_set_byte(p, 0, 32) in
  let _s1 = buf_set_byte(p + (_s0 & 0), 1, 112) in
  let _s2 = buf_set_byte(p + (_s1 & 0), 2, 104) in
  let _s3 = buf_set_byte(p + (_s2 & 0), 3, 121) in
  let _s4 = buf_set_byte(p + (_s3 & 0), 4, 115) in
  let _s5 = buf_set_byte(p + (_s4 & 0), 5, 105) in
  let _s6 = buf_set_byte(p + (_s5 & 0), 6, 99) in
  let _s7 = buf_set_byte(p + (_s6 & 0), 7, 97) in
  let _s8 = buf_set_byte(p + (_s7 & 0), 8, 108) in
  let _s9 = buf_set_byte(p + (_s8 & 0), 9, 70) in
  let _s10 = buf_set_byte(p + (_s9 & 0), 10, 105) in
  let _s11 = buf_set_byte(p + (_s10 & 0), 11, 108) in
  let _s12 = buf_set_byte(p + (_s11 & 0), 12, 101) in
  let _s13 = buf_set_byte(p + (_s12 & 0), 13, 115) in
  let _s14 = buf_set_byte(p + (_s13 & 0), 14, 61) in
  let _s15 = buf_set_byte(p + (_s14 & 0), 15, 0) in
  _s15 & 0;
effect(mmap) fn str_l_tb_init(p:int) -> int =
  let _s0 = buf_set_byte(p, 0, 32) in
  let _s1 = buf_set_byte(p + (_s0 & 0), 1, 116) in
  let _s2 = buf_set_byte(p + (_s1 & 0), 2, 97) in
  let _s3 = buf_set_byte(p + (_s2 & 0), 3, 98) in
  let _s4 = buf_set_byte(p + (_s3 & 0), 4, 108) in
  let _s5 = buf_set_byte(p + (_s4 & 0), 5, 101) in
  let _s6 = buf_set_byte(p + (_s5 & 0), 6, 66) in
  let _s7 = buf_set_byte(p + (_s6 & 0), 7, 121) in
  let _s8 = buf_set_byte(p + (_s7 & 0), 8, 116) in
  let _s9 = buf_set_byte(p + (_s8 & 0), 9, 101) in
  let _s10 = buf_set_byte(p + (_s9 & 0), 10, 115) in
  let _s11 = buf_set_byte(p + (_s10 & 0), 11, 61) in
  let _s12 = buf_set_byte(p + (_s11 & 0), 12, 55) in
  let _s13 = buf_set_byte(p + (_s12 & 0), 13, 57) in
  let _s14 = buf_set_byte(p + (_s13 & 0), 14, 50) in
  let _s15 = buf_set_byte(p + (_s14 & 0), 15, 10) in
  let _s16 = buf_set_byte(p + (_s15 & 0), 16, 0) in
  _s16 & 0;
effect(mmap) fn str_h_pre_init(p:int) -> int =
  let _s0 = buf_set_byte(p, 0, 118) in
  let _s1 = buf_set_byte(p + (_s0 & 0), 1, 97) in
  let _s2 = buf_set_byte(p + (_s1 & 0), 2, 108) in
  let _s3 = buf_set_byte(p + (_s2 & 0), 3, 105) in
  let _s4 = buf_set_byte(p + (_s3 & 0), 4, 100) in
  let _s5 = buf_set_byte(p + (_s4 & 0), 5, 61) in
  let _s6 = buf_set_byte(p + (_s5 & 0), 6, 49) in
  let _s7 = buf_set_byte(p + (_s6 & 0), 7, 32) in
  let _s8 = buf_set_byte(p + (_s7 & 0), 8, 109) in
  let _s9 = buf_set_byte(p + (_s8 & 0), 9, 97) in
  let _s10 = buf_set_byte(p + (_s9 & 0), 10, 103) in
  let _s11 = buf_set_byte(p + (_s10 & 0), 11, 105) in
  let _s12 = buf_set_byte(p + (_s11 & 0), 12, 99) in
  let _s13 = buf_set_byte(p + (_s12 & 0), 13, 61) in
  let _s14 = buf_set_byte(p + (_s13 & 0), 14, 71) in
  let _s15 = buf_set_byte(p + (_s14 & 0), 15, 83) in
  let _s16 = buf_set_byte(p + (_s15 & 0), 16, 74) in
  let _s17 = buf_set_byte(p + (_s16 & 0), 17, 80) in
  let _s18 = buf_set_byte(p + (_s17 & 0), 18, 65) in
  let _s19 = buf_set_byte(p + (_s18 & 0), 19, 67) in
  let _s20 = buf_set_byte(p + (_s19 & 0), 20, 75) in
  let _s21 = buf_set_byte(p + (_s20 & 0), 21, 0) in
  _s21 & 0;
effect(mmap) fn str_h_st_init(p:int) -> int =
  let _s0 = buf_set_byte(p, 0, 32) in
  let _s1 = buf_set_byte(p + (_s0 & 0), 1, 115) in
  let _s2 = buf_set_byte(p + (_s1 & 0), 2, 116) in
  let _s3 = buf_set_byte(p + (_s2 & 0), 3, 97) in
  let _s4 = buf_set_byte(p + (_s3 & 0), 4, 114) in
  let _s5 = buf_set_byte(p + (_s4 & 0), 5, 116) in
  let _s6 = buf_set_byte(p + (_s5 & 0), 6, 61) in
  let _s7 = buf_set_byte(p + (_s6 & 0), 7, 0) in
  _s7 & 0;
effect(mmap) fn str_h_cnt_init(p:int) -> int =
  let _s0 = buf_set_byte(p, 0, 32) in
  let _s1 = buf_set_byte(p + (_s0 & 0), 1, 99) in
  let _s2 = buf_set_byte(p + (_s1 & 0), 2, 111) in
  let _s3 = buf_set_byte(p + (_s2 & 0), 3, 117) in
  let _s4 = buf_set_byte(p + (_s3 & 0), 4, 110) in
  let _s5 = buf_set_byte(p + (_s4 & 0), 5, 116) in
  let _s6 = buf_set_byte(p + (_s5 & 0), 6, 61) in
  let _s7 = buf_set_byte(p + (_s6 & 0), 7, 0) in
  _s7 & 0;
effect(mmap) fn str_o_pre_init(p:int) -> int =
  let _s0 = buf_set_byte(p, 0, 118) in
  let _s1 = buf_set_byte(p + (_s0 & 0), 1, 97) in
  let _s2 = buf_set_byte(p + (_s1 & 0), 2, 108) in
  let _s3 = buf_set_byte(p + (_s2 & 0), 3, 105) in
  let _s4 = buf_set_byte(p + (_s3 & 0), 4, 100) in
  let _s5 = buf_set_byte(p + (_s4 & 0), 5, 61) in
  let _s6 = buf_set_byte(p + (_s5 & 0), 6, 49) in
  let _s7 = buf_set_byte(p + (_s6 & 0), 7, 32) in
  let _s8 = buf_set_byte(p + (_s7 & 0), 8, 111) in
  let _s9 = buf_set_byte(p + (_s8 & 0), 9, 102) in
  let _s10 = buf_set_byte(p + (_s9 & 0), 10, 102) in
  let _s11 = buf_set_byte(p + (_s10 & 0), 11, 115) in
  let _s12 = buf_set_byte(p + (_s11 & 0), 12, 101) in
  let _s13 = buf_set_byte(p + (_s12 & 0), 13, 116) in
  let _s14 = buf_set_byte(p + (_s13 & 0), 14, 61) in
  let _s15 = buf_set_byte(p + (_s14 & 0), 15, 0) in
  _s15 & 0;
effect(mmap) fn str_g_ok_init(p:int) -> int =
  let _s0 = buf_set_byte(p, 0, 99) in
  let _s1 = buf_set_byte(p + (_s0 & 0), 1, 111) in
  let _s2 = buf_set_byte(p + (_s1 & 0), 2, 110) in
  let _s3 = buf_set_byte(p + (_s2 & 0), 3, 116) in
  let _s4 = buf_set_byte(p + (_s3 & 0), 4, 105) in
  let _s5 = buf_set_byte(p + (_s4 & 0), 5, 103) in
  let _s6 = buf_set_byte(p + (_s5 & 0), 6, 117) in
  let _s7 = buf_set_byte(p + (_s6 & 0), 7, 111) in
  let _s8 = buf_set_byte(p + (_s7 & 0), 8, 117) in
  let _s9 = buf_set_byte(p + (_s8 & 0), 9, 115) in
  let _s10 = buf_set_byte(p + (_s9 & 0), 10, 61) in
  let _s11 = buf_set_byte(p + (_s10 & 0), 11, 49) in
  let _s12 = buf_set_byte(p + (_s11 & 0), 12, 10) in
  let _s13 = buf_set_byte(p + (_s12 & 0), 13, 0) in
  _s13 & 0;
effect(mmap) fn str_rec_mix_init(p:int) -> int =
  let _s0 = buf_set_byte(p, 0, 109) in
  let _s1 = buf_set_byte(p + (_s0 & 0), 1, 105) in
  let _s2 = buf_set_byte(p + (_s1 & 0), 2, 120) in
  let _s3 = buf_set_byte(p + (_s2 & 0), 3, 101) in
  let _s4 = buf_set_byte(p + (_s3 & 0), 4, 100) in
  let _s5 = buf_set_byte(p + (_s4 & 0), 5, 61) in
  let _s6 = buf_set_byte(p + (_s5 & 0), 6, 0) in
  _s6 & 0;
effect(mmap) fn str_rec_rec_init(p:int) -> int =
  let _s0 = buf_set_byte(p, 0, 32) in
  let _s1 = buf_set_byte(p + (_s0 & 0), 1, 114) in
  let _s2 = buf_set_byte(p + (_s1 & 0), 2, 101) in
  let _s3 = buf_set_byte(p + (_s2 & 0), 3, 99) in
  let _s4 = buf_set_byte(p + (_s3 & 0), 4, 111) in
  let _s5 = buf_set_byte(p + (_s4 & 0), 5, 118) in
  let _s6 = buf_set_byte(p + (_s5 & 0), 6, 101) in
  let _s7 = buf_set_byte(p + (_s6 & 0), 7, 114) in
  let _s8 = buf_set_byte(p + (_s7 & 0), 8, 101) in
  let _s9 = buf_set_byte(p + (_s8 & 0), 9, 100) in
  let _s10 = buf_set_byte(p + (_s9 & 0), 10, 61) in
  let _s11 = buf_set_byte(p + (_s10 & 0), 11, 0) in
  _s11 & 0;
effect(mmap) fn str_rec_end_init(p:int) -> int =
  let _s0 = buf_set_byte(p, 0, 32) in
  let _s1 = buf_set_byte(p + (_s0 & 0), 1, 115) in
  let _s2 = buf_set_byte(p + (_s1 & 0), 2, 116) in
  let _s3 = buf_set_byte(p + (_s2 & 0), 3, 97) in
  let _s4 = buf_set_byte(p + (_s3 & 0), 4, 103) in
  let _s5 = buf_set_byte(p + (_s4 & 0), 5, 105) in
  let _s6 = buf_set_byte(p + (_s5 & 0), 6, 110) in
  let _s7 = buf_set_byte(p + (_s6 & 0), 7, 103) in
  let _s8 = buf_set_byte(p + (_s7 & 0), 8, 61) in
  let _s9 = buf_set_byte(p + (_s8 & 0), 9, 48) in
  let _s10 = buf_set_byte(p + (_s9 & 0), 10, 10) in
  let _s11 = buf_set_byte(p + (_s10 & 0), 11, 0) in
  _s11 & 0;
effect(mmap) fn str_race_acc_init(p:int) -> int =
  let _s0 = buf_set_byte(p, 0, 97) in
  let _s1 = buf_set_byte(p + (_s0 & 0), 1, 99) in
  let _s2 = buf_set_byte(p + (_s1 & 0), 2, 99) in
  let _s3 = buf_set_byte(p + (_s2 & 0), 3, 101) in
  let _s4 = buf_set_byte(p + (_s3 & 0), 4, 112) in
  let _s5 = buf_set_byte(p + (_s4 & 0), 5, 116) in
  let _s6 = buf_set_byte(p + (_s5 & 0), 6, 101) in
  let _s7 = buf_set_byte(p + (_s6 & 0), 7, 100) in
  let _s8 = buf_set_byte(p + (_s7 & 0), 8, 61) in
  let _s9 = buf_set_byte(p + (_s8 & 0), 9, 49) in
  let _s10 = buf_set_byte(p + (_s9 & 0), 10, 32) in
  let _s11 = buf_set_byte(p + (_s10 & 0), 11, 99) in
  let _s12 = buf_set_byte(p + (_s11 & 0), 12, 111) in
  let _s13 = buf_set_byte(p + (_s12 & 0), 13, 110) in
  let _s14 = buf_set_byte(p + (_s13 & 0), 14, 102) in
  let _s15 = buf_set_byte(p + (_s14 & 0), 15, 108) in
  let _s16 = buf_set_byte(p + (_s15 & 0), 16, 105) in
  let _s17 = buf_set_byte(p + (_s16 & 0), 17, 99) in
  let _s18 = buf_set_byte(p + (_s17 & 0), 18, 116) in
  let _s19 = buf_set_byte(p + (_s18 & 0), 19, 61) in
  let _s20 = buf_set_byte(p + (_s19 & 0), 20, 0) in
  _s20 & 0;
effect(mmap) fn str_race_ent_init(p:int) -> int =
  let _s0 = buf_set_byte(p, 0, 32) in
  let _s1 = buf_set_byte(p + (_s0 & 0), 1, 101) in
  let _s2 = buf_set_byte(p + (_s1 & 0), 2, 110) in
  let _s3 = buf_set_byte(p + (_s2 & 0), 3, 116) in
  let _s4 = buf_set_byte(p + (_s3 & 0), 4, 114) in
  let _s5 = buf_set_byte(p + (_s4 & 0), 5, 105) in
  let _s6 = buf_set_byte(p + (_s5 & 0), 6, 101) in
  let _s7 = buf_set_byte(p + (_s6 & 0), 7, 115) in
  let _s8 = buf_set_byte(p + (_s7 & 0), 8, 61) in
  let _s9 = buf_set_byte(p + (_s8 & 0), 9, 0) in
  _s9 & 0;
effect(mmap) fn str_f_err_init(p:int) -> int =
  let _s0 = buf_set_byte(p, 0, 99) in
  let _s1 = buf_set_byte(p + (_s0 & 0), 1, 111) in
  let _s2 = buf_set_byte(p + (_s1 & 0), 2, 109) in
  let _s3 = buf_set_byte(p + (_s2 & 0), 3, 112) in
  let _s4 = buf_set_byte(p + (_s3 & 0), 4, 97) in
  let _s5 = buf_set_byte(p + (_s4 & 0), 5, 99) in
  let _s6 = buf_set_byte(p + (_s5 & 0), 6, 116) in
  let _s7 = buf_set_byte(p + (_s6 & 0), 7, 105) in
  let _s8 = buf_set_byte(p + (_s7 & 0), 8, 111) in
  let _s9 = buf_set_byte(p + (_s8 & 0), 9, 110) in
  let _s10 = buf_set_byte(p + (_s9 & 0), 10, 69) in
  let _s11 = buf_set_byte(p + (_s10 & 0), 11, 114) in
  let _s12 = buf_set_byte(p + (_s11 & 0), 12, 114) in
  let _s13 = buf_set_byte(p + (_s12 & 0), 13, 111) in
  let _s14 = buf_set_byte(p + (_s13 & 0), 14, 114) in
  let _s15 = buf_set_byte(p + (_s14 & 0), 15, 61) in
  let _s16 = buf_set_byte(p + (_s15 & 0), 16, 0) in
  _s16 & 0;
effect(mmap) fn str_f_rev_init(p:int) -> int =
  let _s0 = buf_set_byte(p, 0, 32) in
  let _s1 = buf_set_byte(p + (_s0 & 0), 1, 99) in
  let _s2 = buf_set_byte(p + (_s1 & 0), 2, 111) in
  let _s3 = buf_set_byte(p + (_s2 & 0), 3, 109) in
  let _s4 = buf_set_byte(p + (_s3 & 0), 4, 109) in
  let _s5 = buf_set_byte(p + (_s4 & 0), 5, 105) in
  let _s6 = buf_set_byte(p + (_s5 & 0), 6, 116) in
  let _s7 = buf_set_byte(p + (_s6 & 0), 7, 116) in
  let _s8 = buf_set_byte(p + (_s7 & 0), 8, 101) in
  let _s9 = buf_set_byte(p + (_s8 & 0), 9, 100) in
  let _s10 = buf_set_byte(p + (_s9 & 0), 10, 82) in
  let _s11 = buf_set_byte(p + (_s10 & 0), 11, 101) in
  let _s12 = buf_set_byte(p + (_s11 & 0), 12, 118) in
  let _s13 = buf_set_byte(p + (_s12 & 0), 13, 61) in
  let _s14 = buf_set_byte(p + (_s13 & 0), 14, 0) in
  _s14 & 0;
effect(mmap) fn str_ret_rem_init(p:int) -> int =
  let _s0 = buf_set_byte(p, 0, 114) in
  let _s1 = buf_set_byte(p + (_s0 & 0), 1, 101) in
  let _s2 = buf_set_byte(p + (_s1 & 0), 2, 109) in
  let _s3 = buf_set_byte(p + (_s2 & 0), 3, 111) in
  let _s4 = buf_set_byte(p + (_s3 & 0), 4, 118) in
  let _s5 = buf_set_byte(p + (_s4 & 0), 5, 101) in
  let _s6 = buf_set_byte(p + (_s5 & 0), 6, 100) in
  let _s7 = buf_set_byte(p + (_s6 & 0), 7, 61) in
  let _s8 = buf_set_byte(p + (_s7 & 0), 8, 0) in
  _s8 & 0;
effect(mmap) fn str_ret_kf_init(p:int) -> int =
  let _s0 = buf_set_byte(p, 0, 32) in
  let _s1 = buf_set_byte(p + (_s0 & 0), 1, 107) in
  let _s2 = buf_set_byte(p + (_s1 & 0), 2, 101) in
  let _s3 = buf_set_byte(p + (_s2 & 0), 3, 112) in
  let _s4 = buf_set_byte(p + (_s3 & 0), 4, 116) in
  let _s5 = buf_set_byte(p + (_s4 & 0), 5, 70) in
  let _s6 = buf_set_byte(p + (_s5 & 0), 6, 114) in
  let _s7 = buf_set_byte(p + (_s6 & 0), 7, 111) in
  let _s8 = buf_set_byte(p + (_s7 & 0), 8, 109) in
  let _s9 = buf_set_byte(p + (_s8 & 0), 9, 61) in
  let _s10 = buf_set_byte(p + (_s9 & 0), 10, 0) in
  _s10 & 0;
effect(mmap) fn str_ret_kt_init(p:int) -> int =
  let _s0 = buf_set_byte(p, 0, 32) in
  let _s1 = buf_set_byte(p + (_s0 & 0), 1, 107) in
  let _s2 = buf_set_byte(p + (_s1 & 0), 2, 101) in
  let _s3 = buf_set_byte(p + (_s2 & 0), 3, 112) in
  let _s4 = buf_set_byte(p + (_s3 & 0), 4, 116) in
  let _s5 = buf_set_byte(p + (_s4 & 0), 5, 84) in
  let _s6 = buf_set_byte(p + (_s5 & 0), 6, 104) in
  let _s7 = buf_set_byte(p + (_s6 & 0), 7, 114) in
  let _s8 = buf_set_byte(p + (_s7 & 0), 8, 111) in
  let _s9 = buf_set_byte(p + (_s8 & 0), 9, 117) in
  let _s10 = buf_set_byte(p + (_s9 & 0), 10, 103) in
  let _s11 = buf_set_byte(p + (_s10 & 0), 11, 104) in
  let _s12 = buf_set_byte(p + (_s11 & 0), 12, 61) in
  let _s13 = buf_set_byte(p + (_s12 & 0), 13, 0) in
  _s13 & 0;
effect(mmap) fn str_fp_r_init(p:int) -> int =
  let _s0 = buf_set_byte(p, 0, 114) in
  let _s1 = buf_set_byte(p + (_s0 & 0), 1, 101) in
  let _s2 = buf_set_byte(p + (_s1 & 0), 2, 117) in
  let _s3 = buf_set_byte(p + (_s2 & 0), 3, 115) in
  let _s4 = buf_set_byte(p + (_s3 & 0), 4, 101) in
  let _s5 = buf_set_byte(p + (_s4 & 0), 5, 100) in
  let _s6 = buf_set_byte(p + (_s5 & 0), 6, 61) in
  let _s7 = buf_set_byte(p + (_s6 & 0), 7, 0) in
  _s7 & 0;
effect(mmap) fn str_fp_h_init(p:int) -> int =
  let _s0 = buf_set_byte(p, 0, 32) in
  let _s1 = buf_set_byte(p + (_s0 & 0), 1, 104) in
  let _s2 = buf_set_byte(p + (_s1 & 0), 2, 97) in
  let _s3 = buf_set_byte(p + (_s2 & 0), 3, 115) in
  let _s4 = buf_set_byte(p + (_s3 & 0), 4, 104) in
  let _s5 = buf_set_byte(p + (_s4 & 0), 5, 101) in
  let _s6 = buf_set_byte(p + (_s5 & 0), 6, 100) in
  let _s7 = buf_set_byte(p + (_s6 & 0), 7, 61) in
  let _s8 = buf_set_byte(p + (_s7 & 0), 8, 0) in
  _s8 & 0;
effect(mmap) fn str_fp_s_init(p:int) -> int =
  let _s0 = buf_set_byte(p, 0, 32) in
  let _s1 = buf_set_byte(p + (_s0 & 0), 1, 115) in
  let _s2 = buf_set_byte(p + (_s1 & 0), 2, 105) in
  let _s3 = buf_set_byte(p + (_s2 & 0), 3, 122) in
  let _s4 = buf_set_byte(p + (_s3 & 0), 4, 101) in
  let _s5 = buf_set_byte(p + (_s4 & 0), 5, 61) in
  let _s6 = buf_set_byte(p + (_s5 & 0), 6, 0) in
  _s6 & 0;
effect(mmap) fn str_pr_pre_init(p:int) -> int =
  let _s0 = buf_set_byte(p, 0, 112) in
  let _s1 = buf_set_byte(p + (_s0 & 0), 1, 114) in
  let _s2 = buf_set_byte(p + (_s1 & 0), 2, 111) in
  let _s3 = buf_set_byte(p + (_s2 & 0), 3, 111) in
  let _s4 = buf_set_byte(p + (_s3 & 0), 4, 102) in
  let _s5 = buf_set_byte(p + (_s4 & 0), 5, 86) in
  let _s6 = buf_set_byte(p + (_s5 & 0), 6, 97) in
  let _s7 = buf_set_byte(p + (_s6 & 0), 7, 108) in
  let _s8 = buf_set_byte(p + (_s7 & 0), 8, 105) in
  let _s9 = buf_set_byte(p + (_s8 & 0), 9, 100) in
  let _s10 = buf_set_byte(p + (_s9 & 0), 10, 61) in
  let _s11 = buf_set_byte(p + (_s10 & 0), 11, 49) in
  let _s12 = buf_set_byte(p + (_s11 & 0), 12, 32) in
  let _s13 = buf_set_byte(p + (_s12 & 0), 13, 115) in
  let _s14 = buf_set_byte(p + (_s13 & 0), 14, 108) in
  let _s15 = buf_set_byte(p + (_s14 & 0), 15, 111) in
  let _s16 = buf_set_byte(p + (_s15 & 0), 16, 116) in
  let _s17 = buf_set_byte(p + (_s16 & 0), 17, 61) in
  let _s18 = buf_set_byte(p + (_s17 & 0), 18, 0) in
  _s18 & 0;
effect(mmap) fn str_nl_init(p:int) -> int =
  let _s0 = buf_set_byte(p, 0, 10) in
  let _s1 = buf_set_byte(p + (_s0 & 0), 1, 0) in
  _s1 & 0;
effect(mmap) fn init_strs(base:int) -> int =
  let _i0 = str_selftest_init(base + 0) in
  let _i1 = str_layout_init(base + 16 + (_i0 & 0)) in
  let _i2 = str_hdr_init(base + 24 + (_i1 & 0)) in
  let _i3 = str_offset_init(base + 32 + (_i2 & 0)) in
  let _i4 = str_gap_init(base + 40 + (_i3 & 0)) in
  let _i5 = str_recover_init(base + 48 + (_i4 & 0)) in
  let _i6 = str_race_init(base + 56 + (_i5 & 0)) in
  let _i7 = str_fault_init(base + 64 + (_i6 & 0)) in
  let _i8 = str_retire_init(base + 72 + (_i7 & 0)) in
  let _i9 = str_fpcache_init(base + 80 + (_i8 & 0)) in
  let _i10 = str_proof_init(base + 88 + (_i9 & 0)) in
  let _i11 = str_pass_msg_init(base + 96 + (_i10 & 0)) in
  let _i12 = str_err_miss_init(base + 144 + (_i11 & 0)) in
  let _i13 = str_err_bargs_init(base + 168 + (_i12 & 0)) in
  let _i14 = str_err_bint_init(base + 184 + (_i13 & 0)) in
  let _i15 = str_err_brev_init(base + 200 + (_i14 & 0)) in
  let _i16 = str_err_bhdr_init(base + 216 + (_i15 & 0)) in
  let _i17 = str_err_bidx_init(base + 248 + (_i16 & 0)) in
  let _i18 = str_err_gap_init(base + 272 + (_i17 & 0)) in
  let _i19 = str_err_brec_init(base + 296 + (_i18 & 0)) in
  let _i20 = str_err_brace_init(base + 320 + (_i19 & 0)) in
  let _i21 = str_err_bret_init(base + 336 + (_i20 & 0)) in
  let _i22 = str_err_bcache_init(base + 352 + (_i21 & 0)) in
  let _i23 = str_err_bproof_init(base + 368 + (_i22 & 0)) in
  let _i24 = str_err_unk_init(base + 400 + (_i23 & 0)) in
  let _i25 = str_l_ent_init(base + 424 + (_i24 & 0)) in
  let _i26 = str_l_anc_init(base + 440 + (_i25 & 0)) in
  let _i27 = str_l_tail_init(base + 456 + (_i26 & 0)) in
  let _i28 = str_l_pf_init(base + 464 + (_i27 & 0)) in
  let _i29 = str_l_tb_init(base + 480 + (_i28 & 0)) in
  let _i30 = str_h_pre_init(base + 504 + (_i29 & 0)) in
  let _i31 = str_h_st_init(base + 528 + (_i30 & 0)) in
  let _i32 = str_h_cnt_init(base + 536 + (_i31 & 0)) in
  let _i33 = str_o_pre_init(base + 544 + (_i32 & 0)) in
  let _i34 = str_g_ok_init(base + 560 + (_i33 & 0)) in
  let _i35 = str_rec_mix_init(base + 576 + (_i34 & 0)) in
  let _i36 = str_rec_rec_init(base + 584 + (_i35 & 0)) in
  let _i37 = str_rec_end_init(base + 600 + (_i36 & 0)) in
  let _i38 = str_race_acc_init(base + 616 + (_i37 & 0)) in
  let _i39 = str_race_ent_init(base + 640 + (_i38 & 0)) in
  let _i40 = str_f_err_init(base + 656 + (_i39 & 0)) in
  let _i41 = str_f_rev_init(base + 680 + (_i40 & 0)) in
  let _i42 = str_ret_rem_init(base + 696 + (_i41 & 0)) in
  let _i43 = str_ret_kf_init(base + 712 + (_i42 & 0)) in
  let _i44 = str_ret_kt_init(base + 728 + (_i43 & 0)) in
  let _i45 = str_fp_r_init(base + 744 + (_i44 & 0)) in
  let _i46 = str_fp_h_init(base + 752 + (_i45 & 0)) in
  let _i47 = str_fp_s_init(base + 768 + (_i46 & 0)) in
  let _i48 = str_pr_pre_init(base + 776 + (_i47 & 0)) in
  let _i49 = str_nl_init(base + 800 + (_i48 & 0)) in
  _i49 & 0;

effect(mmap, write)
fn run_main(mem:int) -> int =
  let _si = init_strs(mem) in
  let sbase = mem + (_si & 0) in
  let box = sbase + 4096 in
  let tmp = sbase + 4160 in
  let out = sbase + 4224 in
  let argc = count_argc(box) in
  argc < 2 ? (let _w = fx_write(1, (sbase + 144), 16) in 2 + (_w & 0)) :
  let cmd = argv_ptr(box, 1) in
  c_streq(box, cmd, (sbase + 0)) != 0 ? (let _w = fx_write(1, (sbase + 96), 41) in _w & 0) :
  c_streq(box, cmd, (sbase + 16)) != 0 ? (
    argc != 3 ? (let _w = fx_write(1, (sbase + 168), 13) in 2 + (_w & 0)) :
    let ok = parse_i64_box(box, out, argv_ptr(box, 2)) in
    ok == 0 ? (let _w = fx_write(1, (sbase + 184), 12) in 2 + (_w & 0)) :
    let rev = rd64le(out, 0) in
    rev < 0 ? (let _w = fx_write(1, (sbase + 200), 12) in 2 + (_w & 0)) :
    let anc = rev / 32 in
    let tail = rev % 32 in
    let _0 = fx_write(1, (sbase + 424), 8) in
    let _1 = write_i64(1, box + (_0 & 0), tmp, rev + 1) in
    let _2 = fx_write(1, (sbase + 440) + (_1 & 0), 13) in
    let _3 = write_i64(1, box + (_2 & 0), tmp, anc) in
    let _4 = fx_write(1, (sbase + 456) + (_3 & 0), 6) in
    let _5 = write_i64(1, box + (_4 & 0), tmp, tail) in
    let _6 = fx_write(1, (sbase + 464) + (_5 & 0), 15) in
    let _7 = write_i64(1, box + (_6 & 0), tmp, 1 + anc + tail) in
    let _8 = fx_write(1, (sbase + 480) + (_7 & 0), 16) in
    _8 & 0
  ) :
  c_streq(box, cmd, (sbase + 24)) != 0 ? (
    argc != 6 ? (let _w = fx_write(1, (sbase + 168), 13) in 2 + (_w & 0)) :
    let ok1 = parse_i64_box(box, out, argv_ptr(box, 2)) in
    let mv = rd64le(out + (ok1 & 0), 0) in
    let ok2 = parse_i64_box(box + (ok1 & 0), out, argv_ptr(box, 3)) in
    let st = rd64le(out + (ok2 & 0), 0) in
    let ok3 = parse_i64_box(box + (ok2 & 0), out, argv_ptr(box, 4)) in
    let cnt = rd64le(out + (ok3 & 0), 0) in
    let ok4 = parse_i64_box(box + (ok3 & 0), out, argv_ptr(box, 5)) in
    let res = rd64le(out + (ok4 & 0), 0) in
    (ok1 == 0 || ok2 == 0 || ok3 == 0 || ok4 == 0) ? (let _w = fx_write(1, (sbase + 184), 12) in 2 + (_w & 0)) :
    ((mv != 1 && mv != 2) || cnt != 32 || st < 1 || ((st - 1) % cnt) != 0 || res != 0) ? (let _w = fx_write(1, (sbase + 216), 24) in 2 + (_w & 0)) :
    let _0 = fx_write(1, (sbase + 504), 21) in
    let _1 = write_i64(1, box + (_0 & 0), tmp, mv) in
    let _2 = fx_write(1, (sbase + 528) + (_1 & 0), 7) in
    let _3 = write_i64(1, box + (_2 & 0), tmp, st) in
    let _4 = fx_write(1, (sbase + 536) + (_3 & 0), 7) in
    let _5 = write_i64(1, box + (_4 & 0), tmp, cnt) in
    let _6 = fx_write(1, (sbase + 800) + (_5 & 0), 1) in
    _6 & 0
  ) :
  c_streq(box, cmd, (sbase + 32)) != 0 ? (
    argc != 4 ? (let _w = fx_write(1, (sbase + 168), 13) in 2 + (_w & 0)) :
    let ok1 = parse_i64_box(box, out, argv_ptr(box, 2)) in
    let off = rd64le(out + (ok1 & 0), 0) in
    let ok2 = parse_i64_box(box + (ok1 & 0), out, argv_ptr(box, 3)) in
    let dlen = rd64le(out + (ok2 & 0), 0) in
    (ok1 == 0 || ok2 == 0) ? (let _w = fx_write(1, (sbase + 184), 12) in 2 + (_w & 0)) :
    (off < 792 || off > dlen) ? (let _w = fx_write(1, (sbase + 248), 23) in 2 + (_w & 0)) :
    let _0 = fx_write(1, (sbase + 544), 15) in
    let _1 = write_i64(1, box + (_0 & 0), tmp, off) in
    let _2 = fx_write(1, (sbase + 800) + (_1 & 0), 1) in
    _2 & 0
  ) :
  c_streq(box, cmd, (sbase + 40)) != 0 ? (
    argc != 3 ? (let _w = fx_write(1, (sbase + 168), 13) in 2 + (_w & 0)) :
    let ok = parse_i64_box(box, out, argv_ptr(box, 2)) in
    ok == 0 ? (let _w = fx_write(1, (sbase + 184), 12) in 2 + (_w & 0)) :
    rd64le(out, 0) != 0 ? (let _w = fx_write(1, (sbase + 272), 16) in 2 + (_w & 0)) :
    (let _w = fx_write(1, (sbase + 560), 13) in _w & 0)
  ) :
  c_streq(box, cmd, (sbase + 48)) != 0 ? (
    argc != 4 ? (let _w = fx_write(1, (sbase + 168), 13) in 2 + (_w & 0)) :
    let ok1 = parse_i64_box(box, out, argv_ptr(box, 2)) in
    let rev = rd64le(out + (ok1 & 0), 0) in
    let ok2 = parse_i64_box(box + (ok1 & 0), out, argv_ptr(box, 3)) in
    let split = rd64le(out + (ok2 & 0), 0) in
    (ok1 == 0 || ok2 == 0) ? (let _w = fx_write(1, (sbase + 184), 12) in 2 + (_w & 0)) :
    let anc = rev / 32 in
    let pf = 1 + anc + (rev % 32) in
    (rev < 0 || split < 0 || split > anc * 32) ? (let _w = fx_write(1, (sbase + 296), 16) in 2 + (_w & 0)) :
    let _0 = fx_write(1, (sbase + 576), 6) in
    let _1 = write_i64(1, box + (_0 & 0), tmp, pf + split) in
    let _2 = fx_write(1, (sbase + 584) + (_1 & 0), 11) in
    let _3 = write_i64(1, box + (_2 & 0), tmp, pf) in
    let _4 = fx_write(1, (sbase + 600) + (_3 & 0), 11) in
    _4 & 0
  ) :
  c_streq(box, cmd, (sbase + 56)) != 0 ? (
    argc != 4 ? (let _w = fx_write(1, (sbase + 168), 13) in 2 + (_w & 0)) :
    let ok1 = parse_i64_box(box, out, argv_ptr(box, 2)) in
    let w = rd64le(out + (ok1 & 0), 0) in
    let ok2 = parse_i64_box(box + (ok1 & 0), out, argv_ptr(box, 3)) in
    let rev = rd64le(out + (ok2 & 0), 0) in
    (ok1 == 0 || ok2 == 0) ? (let _w = fx_write(1, (sbase + 184), 12) in 2 + (_w & 0)) :
    (w < 1 || rev < 0) ? (let _w = fx_write(1, (sbase + 320), 13) in 2 + (_w & 0)) :
    let nr = rev + 1 in
    let npf = 1 + (nr / 32) + (nr % 32) in
    let _0 = fx_write(1, (sbase + 616), 20) in
    let _1 = write_i64(1, box + (_0 & 0), tmp, w - 1) in
    let _2 = fx_write(1, (sbase + 640) + (_1 & 0), 9) in
    let _3 = write_i64(1, box + (_2 & 0), tmp, nr + 1) in
    let _4 = fx_write(1, (sbase + 464) + (_3 & 0), 15) in
    let _5 = write_i64(1, box + (_4 & 0), tmp, npf) in
    let _6 = fx_write(1, (sbase + 800) + (_5 & 0), 1) in
    _6 & 0
  ) :
  c_streq(box, cmd, (sbase + 64)) != 0 ? (
    argc != 4 ? (let _w = fx_write(1, (sbase + 168), 13) in 2 + (_w & 0)) :
    let ok1 = parse_i64_box(box, out, argv_ptr(box, 2)) in
    let rev = rd64le(out + (ok1 & 0), 0) in
    let ok2 = parse_i64_box(box + (ok1 & 0), out, argv_ptr(box, 3)) in
    let bad = rd64le(out + (ok2 & 0), 0) in
    (ok1 == 0 || ok2 == 0) ? (let _w = fx_write(1, (sbase + 184), 12) in 2 + (_w & 0)) :
    rev < 0 ? (let _w = fx_write(1, (sbase + 200), 12) in 2 + (_w & 0)) :
    let cerr = bad != 0 ? 1 : 0 in
    let pf = bad != 0 ? (rev + 1) : (1 + (rev / 32) + (rev % 32)) in
    let _0 = fx_write(1, (sbase + 656), 16) in
    let _1 = write_i64(1, box + (_0 & 0), tmp, cerr) in
    let _2 = fx_write(1, (sbase + 680) + (_1 & 0), 14) in
    let _3 = write_i64(1, box + (_2 & 0), tmp, rev) in
    let _4 = fx_write(1, (sbase + 464) + (_3 & 0), 15) in
    let _5 = write_i64(1, box + (_4 & 0), tmp, pf) in
    let _6 = fx_write(1, (sbase + 800) + (_5 & 0), 1) in
    _6 & 0
  ) :
  c_streq(box, cmd, (sbase + 72)) != 0 ? (
    argc != 5 ? (let _w = fx_write(1, (sbase + 168), 13) in 2 + (_w & 0)) :
    let ok1 = parse_i64_box(box, out, argv_ptr(box, 2)) in
    let rev = rd64le(out + (ok1 & 0), 0) in
    let ok2 = parse_i64_box(box + (ok1 & 0), out, argv_ptr(box, 3)) in
    let anc = rd64le(out + (ok2 & 0), 0) in
    let ok3 = parse_i64_box(box + (ok2 & 0), out, argv_ptr(box, 4)) in
    let done = rd64le(out + (ok3 & 0), 0) in
    (ok1 == 0 || ok2 == 0 || ok3 == 0) ? (let _w = fx_write(1, (sbase + 184), 12) in 2 + (_w & 0)) :
    (rev < 1 || anc < 1 || anc > rev) ? (let _w = fx_write(1, (sbase + 336), 15) in 2 + (_w & 0)) :
    let rem = done != 0 ? 0 : (anc - 1) in
    let _0 = fx_write(1, (sbase + 696), 8) in
    let _1 = write_i64(1, box + (_0 & 0), tmp, rem) in
    let _2 = fx_write(1, (sbase + 712) + (_1 & 0), 10) in
    let _3 = write_i64(1, box + (_2 & 0), tmp, anc) in
    let _4 = fx_write(1, (sbase + 728) + (_3 & 0), 13) in
    let _5 = write_i64(1, box + (_4 & 0), tmp, rev) in
    let _6 = fx_write(1, (sbase + 800) + (_5 & 0), 1) in
    _6 & 0
  ) :
  c_streq(box, cmd, (sbase + 80)) != 0 ? (
    argc != 6 ? (let _w = fx_write(1, (sbase + 168), 13) in 2 + (_w & 0)) :
    let ok1 = parse_i64_box(box, out, argv_ptr(box, 2)) in
    let pf = rd64le(out + (ok1 & 0), 0) in
    let ok2 = parse_i64_box(box + (ok1 & 0), out, argv_ptr(box, 3)) in
    let cap = rd64le(out + (ok2 & 0), 0) in
    let ok3 = parse_i64_box(box + (ok2 & 0), out, argv_ptr(box, 4)) in
    let warm = rd64le(out + (ok3 & 0), 0) in
    let ok4 = parse_i64_box(box + (ok3 & 0), out, argv_ptr(box, 5)) in
    let mut0 = rd64le(out + (ok4 & 0), 0) in
    (ok1 == 0 || ok2 == 0 || ok3 == 0 || ok4 == 0) ? (let _w = fx_write(1, (sbase + 184), 12) in 2 + (_w & 0)) :
    (pf < 1 || cap < 1) ? (let _w = fx_write(1, (sbase + 352), 14) in 2 + (_w & 0)) :
    let eff_sz = pf < cap ? pf : cap in
    let mut = mut0 > pf ? pf : mut0 in
    let reused = warm == 0 ? 0 :
                 mut != 0 ? ((pf - mut) < eff_sz ? (pf - mut) : eff_sz) :
                 (pf <= cap ? pf : 0) in
    let hashed = pf - reused in
    let _0 = fx_write(1, (sbase + 744), 7) in
    let _1 = write_i64(1, box + (_0 & 0), tmp, reused) in
    let _2 = fx_write(1, (sbase + 752) + (_1 & 0), 8) in
    let _3 = write_i64(1, box + (_2 & 0), tmp, hashed) in
    let _4 = fx_write(1, (sbase + 768) + (_3 & 0), 6) in
    let _5 = write_i64(1, box + (_4 & 0), tmp, eff_sz) in
    let _6 = fx_write(1, (sbase + 800) + (_5 & 0), 1) in
    _6 & 0
  ) :
  c_streq(box, cmd, (sbase + 88)) != 0 ? (
    argc != 5 ? (let _w = fx_write(1, (sbase + 168), 13) in 2 + (_w & 0)) :
    let ok1 = parse_i64_box(box, out, argv_ptr(box, 2)) in
    let fr = rd64le(out + (ok1 & 0), 0) in
    let ok2 = parse_i64_box(box + (ok1 & 0), out, argv_ptr(box, 3)) in
    let th = rd64le(out + (ok2 & 0), 0) in
    let ok3 = parse_i64_box(box + (ok2 & 0), out, argv_ptr(box, 4)) in
    let sl = rd64le(out + (ok3 & 0), 0) in
    (ok1 == 0 || ok2 == 0 || ok3 == 0) ? (let _w = fx_write(1, (sbase + 184), 12) in 2 + (_w & 0)) :
    (fr < 0 || th < fr || sl <= fr || sl > th) ? (let _w = fx_write(1, (sbase + 368), 29) in 2 + (_w & 0)) :
    let _0 = fx_write(1, (sbase + 776), 18) in
    let _1 = write_i64(1, box + (_0 & 0), tmp, sl) in
    let _2 = fx_write(1, (sbase + 800) + (_1 & 0), 1) in
    _2 & 0
  ) :
  (let _w = fx_write(1, (sbase + 400), 16) in 2 + (_w & 0));


effect(mmap, write)
fn main() -> int = run_main(sys_mmap_rw(65536));
