// splunk_authentication_conf_hdr_pure_gs_gate.gs
// Pure-GS zero-libc ELF64 validator for Splunk authentication.conf headers.
// Allowlisted keys (12):
//  1  authType             (bit 1)
//  2  authSettings         (bit 2)
//  3  host                 (bit 4)
//  4  port                 (bit 8)
//  5  SSLEnabled           (bit 16)
//  6  bindDN               (bit 32)
//  7  userBaseDN           (bit 64)
//  8  groupBaseDN          (bit 128)
//  9  userNameAttribute    (bit 256)
// 10  groupNameAttribute   (bit 512)
// 11  realNameAttribute    (bit 1024)
// 12  minPasswordLength    (bit 2048)
// Magic header: 0x53504154 ("SPAT" = 1397768532)

fn rd(s:ints, i:int) -> int = ints_get(s, i, 0);
fn wr(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn is_key_char(c:int) -> int =
  ((c >= 97) && (c <= 122)) ? 1 :
  ((c >= 65) && (c <= 90)) ? 1 :
  ((c >= 48) && (c <= 57)) ? 1 :
  (c == 95) ? 1 : (c == 45) ? 1 : 0;

fn kb(s:ints, j:int) -> int = rd(s, 216 + j);

fn is_k1(s:ints, l:int) -> int =
  (l != 8) ? 0 : ((kb(s,0)==97)&&(kb(s,1)==117)&&(kb(s,2)==116)&&(kb(s,3)==104)&&(kb(s,4)==84)&&(kb(s,5)==121)&&(kb(s,6)==112)&&(kb(s,7)==101)) ? 1 : 0;

fn is_k2(s:ints, l:int) -> int =
  (l != 12) ? 0 : ((kb(s,0)==97)&&(kb(s,1)==117)&&(kb(s,2)==116)&&(kb(s,3)==104)&&(kb(s,4)==83)&&(kb(s,5)==101)&&(kb(s,6)==116)&&(kb(s,7)==116)&&(kb(s,8)==105)&&(kb(s,9)==110)&&(kb(s,10)==103)&&(kb(s,11)==115)) ? 1 : 0;

fn is_k3(s:ints, l:int) -> int =
  (l != 4) ? 0 : ((kb(s,0)==104)&&(kb(s,1)==111)&&(kb(s,2)==115)&&(kb(s,3)==116)) ? 1 : 0;

fn is_k4(s:ints, l:int) -> int =
  (l != 4) ? 0 : ((kb(s,0)==112)&&(kb(s,1)==111)&&(kb(s,2)==114)&&(kb(s,3)==116)) ? 1 : 0;

fn is_k5(s:ints, l:int) -> int =
  (l != 10) ? 0 : ((kb(s,0)==83)&&(kb(s,1)==83)&&(kb(s,2)==76)&&(kb(s,3)==69)&&(kb(s,4)==110)&&(kb(s,5)==97)&&(kb(s,6)==98)&&(kb(s,7)==108)&&(kb(s,8)==101)&&(kb(s,9)==100)) ? 1 : 0;

fn is_k6(s:ints, l:int) -> int =
  (l != 6) ? 0 : ((kb(s,0)==98)&&(kb(s,1)==105)&&(kb(s,2)==110)&&(kb(s,3)==100)&&(kb(s,4)==68)&&(kb(s,5)==78)) ? 1 : 0;

fn is_k7(s:ints, l:int) -> int =
  (l != 10) ? 0 : ((kb(s,0)==117)&&(kb(s,1)==115)&&(kb(s,2)==101)&&(kb(s,3)==114)&&(kb(s,4)==66)&&(kb(s,5)==97)&&(kb(s,6)==115)&&(kb(s,7)==101)&&(kb(s,8)==68)&&(kb(s,9)==78)) ? 1 : 0;

fn is_k8(s:ints, l:int) -> int =
  (l != 11) ? 0 : ((kb(s,0)==103)&&(kb(s,1)==114)&&(kb(s,2)==111)&&(kb(s,3)==117)&&(kb(s,4)==112)&&(kb(s,5)==66)&&(kb(s,6)==97)&&(kb(s,7)==115)&&(kb(s,8)==101)&&(kb(s,9)==68)&&(kb(s,10)==78)) ? 1 : 0;

fn is_k9(s:ints, l:int) -> int =
  (l != 17) ? 0 : ((kb(s,0)==117)&&(kb(s,1)==115)&&(kb(s,2)==101)&&(kb(s,3)==114)&&(kb(s,4)==78)&&(kb(s,5)==97)&&(kb(s,6)==109)&&(kb(s,7)==101)&&(kb(s,8)==65)&&(kb(s,9)==116)&&(kb(s,10)==116)&&(kb(s,11)==114)&&(kb(s,12)==105)&&(kb(s,13)==98)&&(kb(s,14)==117)&&(kb(s,15)==116)&&(kb(s,16)==101)) ? 1 : 0;

fn is_k10(s:ints, l:int) -> int =
  (l != 18) ? 0 : ((kb(s,0)==103)&&(kb(s,1)==114)&&(kb(s,2)==111)&&(kb(s,3)==117)&&(kb(s,4)==112)&&(kb(s,5)==78)&&(kb(s,6)==97)&&(kb(s,7)==109)&&(kb(s,8)==101)&&(kb(s,9)==65)&&(kb(s,10)==116)&&(kb(s,11)==116)&&(kb(s,12)==114)&&(kb(s,13)==105)&&(kb(s,14)==98)&&(kb(s,15)==117)&&(kb(s,16)==116)&&(kb(s,17)==101)) ? 1 : 0;

fn is_k11(s:ints, l:int) -> int =
  (l != 17) ? 0 : ((kb(s,0)==114)&&(kb(s,1)==101)&&(kb(s,2)==97)&&(kb(s,3)==108)&&(kb(s,4)==78)&&(kb(s,5)==97)&&(kb(s,6)==109)&&(kb(s,7)==101)&&(kb(s,8)==65)&&(kb(s,9)==116)&&(kb(s,10)==116)&&(kb(s,11)==114)&&(kb(s,12)==105)&&(kb(s,13)==98)&&(kb(s,14)==117)&&(kb(s,15)==116)&&(kb(s,16)==101)) ? 1 : 0;

fn is_k12(s:ints, l:int) -> int =
  (l != 17) ? 0 : ((kb(s,0)==109)&&(kb(s,1)==105)&&(kb(s,2)==110)&&(kb(s,3)==80)&&(kb(s,4)==97)&&(kb(s,5)==115)&&(kb(s,6)==115)&&(kb(s,7)==119)&&(kb(s,8)==111)&&(kb(s,9)==114)&&(kb(s,10)==100)&&(kb(s,11)==76)&&(kb(s,12)==101)&&(kb(s,13)==110)&&(kb(s,14)==103)&&(kb(s,15)==116)&&(kb(s,16)==104)) ? 1 : 0;

fn classify_key(s:ints, l:int) -> int =
  (is_k1(s,l)==1) ? 1 :
  (is_k2(s,l)==1) ? 2 :
  (is_k3(s,l)==1) ? 3 :
  (is_k4(s,l)==1) ? 4 :
  (is_k5(s,l)==1) ? 5 :
  (is_k6(s,l)==1) ? 6 :
  (is_k7(s,l)==1) ? 7 :
  (is_k8(s,l)==1) ? 8 :
  (is_k9(s,l)==1) ? 9 :
  (is_k10(s,l)==1) ? 10 :
  (is_k11(s,l)==1) ? 11 :
  (is_k12(s,l)==1) ? 12 : 0;

fn bit_of(kid:int) -> int =
  (kid==1) ? 1 :
  (kid==2) ? 2 :
  (kid==3) ? 4 :
  (kid==4) ? 8 :
  (kid==5) ? 16 :
  (kid==6) ? 32 :
  (kid==7) ? 64 :
  (kid==8) ? 128 :
  (kid==9) ? 256 :
  (kid==10) ? 512 :
  (kid==11) ? 1024 :
  (kid==12) ? 2048 : 0;

fn is_bit_set(mask:int, b:int) -> int =
  (b == 0) ? 0 : (((mask / b) % 2) == 1) ? 1 : 0;

fn is_ctrl_err(c:int) -> int =
  (c == 9) ? 2 :
  (((c < 32) && (c != 10) && (c != 13)) || (c == 127)) ? 1 : 0;

fn flush_pending(s:ints) -> ints =
  let mask = rd(s, 203) in
  let pbit = rd(s, 207) in
  let next_mask = (pbit != 0) ? (mask + pbit) : mask in
  let s = wr(s, 203, next_mask) in
  wr(s, 207, 0);

// Modes:
//   0: start of line
//   1: reading key (expects '=')
//   2: rest of line after '=' or ']' (until LF/CR or #/;)
//   3: comment (# or ;) until LF/CR
//   4: inside [stanza] header until ']'
//   5: saw CR (must be followed by LF)
//   6: after key whitespace, expecting '='
fn step_byte(s:ints, i:int, arg:int) -> ints =
  let c = rd(s, 16 + i) in
  let mode = rd(s, 200) in
  let err = rd(s, 201) in
  let klen = rd(s, 202) in
  let mask = rd(s, 203) in
  let kcnt = rd(s, 204) in
  let ccnt = rd(s, 205) in
  let crlf = rd(s, 206) in
  let cerr = is_ctrl_err(c) in
  let is_eq = ((err == 0) && (cerr == 0) && ((mode == 1) || (mode == 6)) && (c == 61)) ? 1 : 0 in
  let kid = (is_eq == 1) ? classify_key(s, klen) : 0 in
  let b = bit_of(kid) in
  let dup = (is_eq == 1) ? is_bit_set(mask, b) : 0 in
  let new_err =
    (err != 0) ? err :
    (cerr != 0) ? cerr :
    (mode == 5) ? ((c == 10) ? 0 : 7) :
    (mode == 0) ?
      ((c == 32) || (c == 35) || (c == 59) || (c == 10) || (c == 13) || (c == 91) || (is_key_char(c) == 1) ? 0 : 3) :
    (mode == 1) ?
      ((c == 61) ? ((kid == 0) ? 5 : ((dup == 1) ? 6 : 0)) :
       (c == 32) ? 0 :
       ((c == 10) || (c == 13)) ? 4 :
       (is_key_char(c) == 1) ? ((klen >= 31) ? 5 : 0) : 3) :
    (mode == 6) ?
      ((c == 61) ? ((kid == 0) ? 5 : ((dup == 1) ? 6 : 0)) :
       (c == 32) ? 0 : 4) :
    (mode == 4) ?
      (((c == 10) || (c == 13)) ? 4 : 0) :
    0 in
  let new_mode =
    (new_err != 0) ? mode :
    (mode == 5) ? 0 :
    (mode == 0) ?
      ((c == 32) ? 0 :
       ((c == 35) || (c == 59)) ? 3 :
       (c == 10) ? 0 :
       (c == 13) ? 5 :
       (c == 91) ? 4 : 1) :
    (mode == 1) ? ((c == 61) ? 2 : (c == 32) ? 6 : 1) :
    (mode == 6) ? ((c == 61) ? 2 : 6) :
    (mode == 4) ? ((c == 93) ? 2 : 4) :
    (mode == 2) ? ((c == 10) ? 0 : (c == 13) ? 5 : ((c == 35) || (c == 59)) ? 3 : 2) :
    (mode == 3) ? ((c == 10) ? 0 : (c == 13) ? 5 : 3) : mode in
  let store_idx =
    ((new_err == 0) && (mode == 0) && (is_key_char(c) == 1)) ? 216 :
    ((new_err == 0) && (mode == 1) && (is_key_char(c) == 1) && (klen < 31)) ? (216 + klen) :
    247 in
  let store_val = (store_idx == 247) ? 0 : c in
  let new_klen =
    (new_err != 0) ? klen :
    ((mode == 0) && (is_key_char(c) == 1)) ? 1 :
    (is_eq == 1) ? 0 :
    ((mode == 1) && (is_key_char(c) == 1)) ? (klen + 1) : klen in
  let staged_bit = ((new_err == 0) && (is_eq == 1)) ? b : 0 in
  let new_kcnt = ((new_err == 0) && (is_eq == 1)) ? (kcnt + 1) : kcnt in
  let new_ccnt = ((new_err == 0) && ((c == 35) || (c == 59)) && ((mode == 0) || (mode == 2))) ? (ccnt + 1) : ccnt in
  let new_crlf = ((new_err == 0) && (mode == 5) && (c == 10)) ? 1 : crlf in
  let s = wr(s, store_idx, store_val) in
  let s = wr(s, 200, new_mode) in
  let s = wr(s, 201, new_err) in
  let s = wr(s, 202, new_klen) in
  let s = wr(s, 204, new_kcnt) in
  let s = wr(s, 205, new_ccnt) in
  let s = wr(s, 206, new_crlf) in
  let s = wr(s, 207, staged_bit) in
  flush_pending(s);

fn reset_state(s:ints) -> ints =
  let s = wr(s, 200, 0) in
  let s = wr(s, 201, 0) in
  let s = wr(s, 202, 0) in
  let s = wr(s, 203, 0) in
  let s = wr(s, 204, 0) in
  let s = wr(s, 205, 0) in
  let s = wr(s, 206, 0) in
  wr(s, 207, 0);

fn finish_validate(s:ints, tid:int, exp:int) -> ints =
  let mode = rd(s, 200) in
  let err = rd(s, 201) in
  let kcnt = rd(s, 204) in
  let final_err =
    (err != 0) ? err :
    ((mode == 1) || (mode == 4) || (mode == 6)) ? 4 :
    (mode == 5) ? 7 :
    (kcnt == 0) ? 8 : 0 in
  let ok = (final_err == exp) ? 1 : 0 in
  let s = wr(s, 260 + tid, final_err) in
  wr(s, 320 + tid, ok);

fn run_case(s:ints, tid:int, n:int, exp:int) -> ints =
  finish_validate(iterate(step_byte, n, reset_state(s), 0), tid, exp);

fn p(s:ints, i:int, v:int) -> ints = wr(s, 16 + i, v);

fn t0(s:ints) -> ints =
  let s = p(s,0,97) in let s = p(s,1,117) in let s = p(s,2,116) in let s = p(s,3,104) in let s = p(s,4,84) in let s = p(s,5,121) in
  let s = p(s,6,112) in let s = p(s,7,101) in let s = p(s,8,32) in let s = p(s,9,61) in let s = p(s,10,32) in let s = p(s,11,76) in
  let s = p(s,12,68) in let s = p(s,13,65) in let s = p(s,14,80) in let s = p(s,15,10) in
  run_case(s, 0, 16, 0);

fn t1(s:ints) -> ints =
  let s = p(s,0,97) in let s = p(s,1,117) in let s = p(s,2,116) in let s = p(s,3,104) in let s = p(s,4,83) in let s = p(s,5,101) in
  let s = p(s,6,116) in let s = p(s,7,116) in let s = p(s,8,105) in let s = p(s,9,110) in let s = p(s,10,103) in let s = p(s,11,115) in
  let s = p(s,12,32) in let s = p(s,13,61) in let s = p(s,14,32) in let s = p(s,15,99) in let s = p(s,16,111) in let s = p(s,17,114) in
  let s = p(s,18,112) in let s = p(s,19,95) in let s = p(s,20,108) in let s = p(s,21,100) in let s = p(s,22,97) in let s = p(s,23,112) in
  let s = p(s,24,10) in
  run_case(s, 1, 25, 0);

fn t2(s:ints) -> ints =
  let s = p(s,0,104) in let s = p(s,1,111) in let s = p(s,2,115) in let s = p(s,3,116) in let s = p(s,4,32) in let s = p(s,5,61) in
  let s = p(s,6,32) in let s = p(s,7,108) in let s = p(s,8,100) in let s = p(s,9,97) in let s = p(s,10,112) in let s = p(s,11,46) in
  let s = p(s,12,99) in let s = p(s,13,111) in let s = p(s,14,114) in let s = p(s,15,112) in let s = p(s,16,46) in let s = p(s,17,108) in
  let s = p(s,18,111) in let s = p(s,19,99) in let s = p(s,20,97) in let s = p(s,21,108) in let s = p(s,22,10) in
  run_case(s, 2, 23, 0);

fn t3(s:ints) -> ints =
  let s = p(s,0,112) in let s = p(s,1,111) in let s = p(s,2,114) in let s = p(s,3,116) in let s = p(s,4,32) in let s = p(s,5,61) in
  let s = p(s,6,32) in let s = p(s,7,54) in let s = p(s,8,51) in let s = p(s,9,54) in let s = p(s,10,10) in
  run_case(s, 3, 11, 0);

fn t4(s:ints) -> ints =
  let s = p(s,0,83) in let s = p(s,1,83) in let s = p(s,2,76) in let s = p(s,3,69) in let s = p(s,4,110) in let s = p(s,5,97) in
  let s = p(s,6,98) in let s = p(s,7,108) in let s = p(s,8,101) in let s = p(s,9,100) in let s = p(s,10,32) in let s = p(s,11,61) in
  let s = p(s,12,32) in let s = p(s,13,49) in let s = p(s,14,10) in
  run_case(s, 4, 15, 0);

fn t5(s:ints) -> ints =
  let s = p(s,0,98) in let s = p(s,1,105) in let s = p(s,2,110) in let s = p(s,3,100) in let s = p(s,4,68) in let s = p(s,5,78) in
  let s = p(s,6,32) in let s = p(s,7,61) in let s = p(s,8,32) in let s = p(s,9,99) in let s = p(s,10,110) in let s = p(s,11,61) in
  let s = p(s,12,115) in let s = p(s,13,118) in let s = p(s,14,99) in let s = p(s,15,44) in let s = p(s,16,100) in let s = p(s,17,99) in
  let s = p(s,18,61) in let s = p(s,19,99) in let s = p(s,20,111) in let s = p(s,21,114) in let s = p(s,22,112) in let s = p(s,23,10) in
  run_case(s, 5, 24, 0);

fn t6(s:ints) -> ints =
  let s = p(s,0,117) in let s = p(s,1,115) in let s = p(s,2,101) in let s = p(s,3,114) in let s = p(s,4,66) in let s = p(s,5,97) in
  let s = p(s,6,115) in let s = p(s,7,101) in let s = p(s,8,68) in let s = p(s,9,78) in let s = p(s,10,32) in let s = p(s,11,61) in
  let s = p(s,12,32) in let s = p(s,13,111) in let s = p(s,14,117) in let s = p(s,15,61) in let s = p(s,16,117) in let s = p(s,17,115) in
  let s = p(s,18,101) in let s = p(s,19,114) in let s = p(s,20,115) in let s = p(s,21,44) in let s = p(s,22,100) in let s = p(s,23,99) in
  let s = p(s,24,61) in let s = p(s,25,99) in let s = p(s,26,111) in let s = p(s,27,114) in let s = p(s,28,112) in let s = p(s,29,10) in
  run_case(s, 6, 30, 0);

fn t7(s:ints) -> ints =
  let s = p(s,0,103) in let s = p(s,1,114) in let s = p(s,2,111) in let s = p(s,3,117) in let s = p(s,4,112) in let s = p(s,5,66) in
  let s = p(s,6,97) in let s = p(s,7,115) in let s = p(s,8,101) in let s = p(s,9,68) in let s = p(s,10,78) in let s = p(s,11,32) in
  let s = p(s,12,61) in let s = p(s,13,32) in let s = p(s,14,111) in let s = p(s,15,117) in let s = p(s,16,61) in let s = p(s,17,103) in
  let s = p(s,18,114) in let s = p(s,19,111) in let s = p(s,20,117) in let s = p(s,21,112) in let s = p(s,22,115) in let s = p(s,23,44) in
  let s = p(s,24,100) in let s = p(s,25,99) in let s = p(s,26,61) in let s = p(s,27,99) in let s = p(s,28,111) in let s = p(s,29,114) in
  let s = p(s,30,112) in let s = p(s,31,10) in
  run_case(s, 7, 32, 0);

fn t8(s:ints) -> ints =
  let s = p(s,0,117) in let s = p(s,1,115) in let s = p(s,2,101) in let s = p(s,3,114) in let s = p(s,4,78) in let s = p(s,5,97) in
  let s = p(s,6,109) in let s = p(s,7,101) in let s = p(s,8,65) in let s = p(s,9,116) in let s = p(s,10,116) in let s = p(s,11,114) in
  let s = p(s,12,105) in let s = p(s,13,98) in let s = p(s,14,117) in let s = p(s,15,116) in let s = p(s,16,101) in let s = p(s,17,32) in
  let s = p(s,18,61) in let s = p(s,19,32) in let s = p(s,20,117) in let s = p(s,21,105) in let s = p(s,22,100) in let s = p(s,23,10) in
  run_case(s, 8, 24, 0);

fn t9(s:ints) -> ints =
  let s = p(s,0,103) in let s = p(s,1,114) in let s = p(s,2,111) in let s = p(s,3,117) in let s = p(s,4,112) in let s = p(s,5,78) in
  let s = p(s,6,97) in let s = p(s,7,109) in let s = p(s,8,101) in let s = p(s,9,65) in let s = p(s,10,116) in let s = p(s,11,116) in
  let s = p(s,12,114) in let s = p(s,13,105) in let s = p(s,14,98) in let s = p(s,15,117) in let s = p(s,16,116) in let s = p(s,17,101) in
  let s = p(s,18,32) in let s = p(s,19,61) in let s = p(s,20,32) in let s = p(s,21,99) in let s = p(s,22,110) in let s = p(s,23,10) in
  run_case(s, 9, 24, 0);

fn t10(s:ints) -> ints =
  let s = p(s,0,114) in let s = p(s,1,101) in let s = p(s,2,97) in let s = p(s,3,108) in let s = p(s,4,78) in let s = p(s,5,97) in
  let s = p(s,6,109) in let s = p(s,7,101) in let s = p(s,8,65) in let s = p(s,9,116) in let s = p(s,10,116) in let s = p(s,11,114) in
  let s = p(s,12,105) in let s = p(s,13,98) in let s = p(s,14,117) in let s = p(s,15,116) in let s = p(s,16,101) in let s = p(s,17,32) in
  let s = p(s,18,61) in let s = p(s,19,32) in let s = p(s,20,100) in let s = p(s,21,105) in let s = p(s,22,115) in let s = p(s,23,112) in
  let s = p(s,24,108) in let s = p(s,25,97) in let s = p(s,26,121) in let s = p(s,27,78) in let s = p(s,28,97) in let s = p(s,29,109) in
  let s = p(s,30,101) in let s = p(s,31,10) in
  run_case(s, 10, 32, 0);

fn t11(s:ints) -> ints =
  let s = p(s,0,109) in let s = p(s,1,105) in let s = p(s,2,110) in let s = p(s,3,80) in let s = p(s,4,97) in let s = p(s,5,115) in
  let s = p(s,6,115) in let s = p(s,7,119) in let s = p(s,8,111) in let s = p(s,9,114) in let s = p(s,10,100) in let s = p(s,11,76) in
  let s = p(s,12,101) in let s = p(s,13,110) in let s = p(s,14,103) in let s = p(s,15,116) in let s = p(s,16,104) in let s = p(s,17,32) in
  let s = p(s,18,61) in let s = p(s,19,32) in let s = p(s,20,49) in let s = p(s,21,50) in let s = p(s,22,10) in
  run_case(s, 11, 23, 0);

fn t12(s:ints) -> ints =
  let s = p(s,0,91) in let s = p(s,1,97) in let s = p(s,2,117) in let s = p(s,3,116) in let s = p(s,4,104) in let s = p(s,5,101) in
  let s = p(s,6,110) in let s = p(s,7,116) in let s = p(s,8,105) in let s = p(s,9,99) in let s = p(s,10,97) in let s = p(s,11,116) in
  let s = p(s,12,105) in let s = p(s,13,111) in let s = p(s,14,110) in let s = p(s,15,93) in let s = p(s,16,10) in let s = p(s,17,97) in
  let s = p(s,18,117) in let s = p(s,19,116) in let s = p(s,20,104) in let s = p(s,21,84) in let s = p(s,22,121) in let s = p(s,23,112) in
  let s = p(s,24,101) in let s = p(s,25,32) in let s = p(s,26,61) in let s = p(s,27,32) in let s = p(s,28,76) in let s = p(s,29,68) in
  let s = p(s,30,65) in let s = p(s,31,80) in let s = p(s,32,10) in let s = p(s,33,97) in let s = p(s,34,117) in let s = p(s,35,116) in
  let s = p(s,36,104) in let s = p(s,37,83) in let s = p(s,38,101) in let s = p(s,39,116) in let s = p(s,40,116) in let s = p(s,41,105) in
  let s = p(s,42,110) in let s = p(s,43,103) in let s = p(s,44,115) in let s = p(s,45,32) in let s = p(s,46,61) in let s = p(s,47,32) in
  let s = p(s,48,99) in let s = p(s,49,111) in let s = p(s,50,114) in let s = p(s,51,112) in let s = p(s,52,10) in
  run_case(s, 12, 53, 0);

fn t13(s:ints) -> ints =
  let s = p(s,0,91) in let s = p(s,1,99) in let s = p(s,2,111) in let s = p(s,3,114) in let s = p(s,4,112) in let s = p(s,5,93) in
  let s = p(s,6,13) in let s = p(s,7,10) in let s = p(s,8,104) in let s = p(s,9,111) in let s = p(s,10,115) in let s = p(s,11,116) in
  let s = p(s,12,32) in let s = p(s,13,61) in let s = p(s,14,32) in let s = p(s,15,108) in let s = p(s,16,100) in let s = p(s,17,97) in
  let s = p(s,18,112) in let s = p(s,19,46) in let s = p(s,20,108) in let s = p(s,21,111) in let s = p(s,22,99) in let s = p(s,23,97) in
  let s = p(s,24,108) in let s = p(s,25,13) in let s = p(s,26,10) in let s = p(s,27,112) in let s = p(s,28,111) in let s = p(s,29,114) in
  let s = p(s,30,116) in let s = p(s,31,32) in let s = p(s,32,61) in let s = p(s,33,32) in let s = p(s,34,54) in let s = p(s,35,51) in
  let s = p(s,36,54) in let s = p(s,37,13) in let s = p(s,38,10) in
  run_case(s, 13, 39, 0);

fn t14(s:ints) -> ints =
  let s = p(s,0,35) in let s = p(s,1,32) in let s = p(s,2,104) in let s = p(s,3,97) in let s = p(s,4,115) in let s = p(s,5,104) in
  let s = p(s,6,32) in let s = p(s,7,99) in let s = p(s,8,111) in let s = p(s,9,109) in let s = p(s,10,109) in let s = p(s,11,101) in
  let s = p(s,12,110) in let s = p(s,13,116) in let s = p(s,14,10) in let s = p(s,15,112) in let s = p(s,16,111) in let s = p(s,17,114) in
  let s = p(s,18,116) in let s = p(s,19,32) in let s = p(s,20,61) in let s = p(s,21,32) in let s = p(s,22,51) in let s = p(s,23,56) in
  let s = p(s,24,57) in let s = p(s,25,10) in
  run_case(s, 14, 26, 0);

fn t15(s:ints) -> ints =
  let s = p(s,0,59) in let s = p(s,1,32) in let s = p(s,2,115) in let s = p(s,3,101) in let s = p(s,4,109) in let s = p(s,5,105) in
  let s = p(s,6,32) in let s = p(s,7,99) in let s = p(s,8,111) in let s = p(s,9,109) in let s = p(s,10,109) in let s = p(s,11,101) in
  let s = p(s,12,110) in let s = p(s,13,116) in let s = p(s,14,10) in let s = p(s,15,83) in let s = p(s,16,83) in let s = p(s,17,76) in
  let s = p(s,18,69) in let s = p(s,19,110) in let s = p(s,20,97) in let s = p(s,21,98) in let s = p(s,22,108) in let s = p(s,23,101) in
  let s = p(s,24,100) in let s = p(s,25,32) in let s = p(s,26,61) in let s = p(s,27,32) in let s = p(s,28,49) in let s = p(s,29,10) in
  run_case(s, 15, 30, 0);

fn t16(s:ints) -> ints =
  let s = p(s,0,112) in let s = p(s,1,111) in let s = p(s,2,114) in let s = p(s,3,116) in let s = p(s,4,32) in let s = p(s,5,61) in
  let s = p(s,6,32) in let s = p(s,7,54) in let s = p(s,8,51) in let s = p(s,9,54) in let s = p(s,10,32) in let s = p(s,11,59) in
  let s = p(s,12,32) in let s = p(s,13,105) in let s = p(s,14,110) in let s = p(s,15,108) in let s = p(s,16,105) in let s = p(s,17,110) in
  let s = p(s,18,101) in let s = p(s,19,10) in let s = p(s,20,83) in let s = p(s,21,83) in let s = p(s,22,76) in let s = p(s,23,69) in
  let s = p(s,24,110) in let s = p(s,25,97) in let s = p(s,26,98) in let s = p(s,27,108) in let s = p(s,28,101) in let s = p(s,29,100) in
  let s = p(s,30,32) in let s = p(s,31,61) in let s = p(s,32,32) in let s = p(s,33,49) in let s = p(s,34,10) in
  run_case(s, 16, 35, 0);

fn t17(s:ints) -> ints =
  let s = p(s,0,32) in let s = p(s,1,32) in let s = p(s,2,83) in let s = p(s,3,83) in let s = p(s,4,76) in let s = p(s,5,69) in
  let s = p(s,6,110) in let s = p(s,7,97) in let s = p(s,8,98) in let s = p(s,9,108) in let s = p(s,10,101) in let s = p(s,11,100) in
  let s = p(s,12,32) in let s = p(s,13,32) in let s = p(s,14,32) in let s = p(s,15,61) in let s = p(s,16,32) in let s = p(s,17,32) in
  let s = p(s,18,32) in let s = p(s,19,49) in let s = p(s,20,10) in
  run_case(s, 17, 21, 0);

fn t18(s:ints) -> ints =
  let s = p(s,0,104) in let s = p(s,1,111) in let s = p(s,2,115) in let s = p(s,3,116) in let s = p(s,4,61) in let s = p(s,5,104) in
  let s = p(s,6,10) in let s = p(s,7,112) in let s = p(s,8,111) in let s = p(s,9,114) in let s = p(s,10,116) in let s = p(s,11,61) in
  let s = p(s,12,54) in let s = p(s,13,51) in let s = p(s,14,54) in let s = p(s,15,10) in
  run_case(s, 18, 16, 0);

fn t19(s:ints) -> ints =
  let s = p(s,0,109) in let s = p(s,1,105) in let s = p(s,2,110) in let s = p(s,3,80) in let s = p(s,4,97) in let s = p(s,5,115) in
  let s = p(s,6,115) in let s = p(s,7,119) in let s = p(s,8,111) in let s = p(s,9,114) in let s = p(s,10,100) in let s = p(s,11,76) in
  let s = p(s,12,101) in let s = p(s,13,110) in let s = p(s,14,103) in let s = p(s,15,116) in let s = p(s,16,104) in let s = p(s,17,32) in
  let s = p(s,18,61) in let s = p(s,19,32) in let s = p(s,20,49) in let s = p(s,21,52) in
  run_case(s, 19, 22, 0);

fn t20(s:ints) -> ints =
  let s = p(s,0,91) in let s = p(s,1,115) in let s = p(s,2,112) in let s = p(s,3,108) in let s = p(s,4,117) in let s = p(s,5,110) in
  let s = p(s,6,107) in let s = p(s,7,95) in let s = p(s,8,97) in let s = p(s,9,117) in let s = p(s,10,116) in let s = p(s,11,104) in
  let s = p(s,12,93) in let s = p(s,13,10) in let s = p(s,14,109) in let s = p(s,15,105) in let s = p(s,16,110) in let s = p(s,17,80) in
  let s = p(s,18,97) in let s = p(s,19,115) in let s = p(s,20,115) in let s = p(s,21,119) in let s = p(s,22,111) in let s = p(s,23,114) in
  let s = p(s,24,100) in let s = p(s,25,76) in let s = p(s,26,101) in let s = p(s,27,110) in let s = p(s,28,103) in let s = p(s,29,116) in
  let s = p(s,30,104) in let s = p(s,31,32) in let s = p(s,32,61) in let s = p(s,33,32) in let s = p(s,34,49) in let s = p(s,35,50) in
  let s = p(s,36,10) in let s = p(s,37,83) in let s = p(s,38,83) in let s = p(s,39,76) in let s = p(s,40,69) in let s = p(s,41,110) in
  let s = p(s,42,97) in let s = p(s,43,98) in let s = p(s,44,108) in let s = p(s,45,101) in let s = p(s,46,100) in let s = p(s,47,32) in
  let s = p(s,48,61) in let s = p(s,49,32) in let s = p(s,50,49) in let s = p(s,51,10) in
  run_case(s, 20, 52, 0);

fn t21(s:ints) -> ints =
  let s = p(s,0,91) in let s = p(s,1,97) in let s = p(s,2,93) in let s = p(s,3,13) in let s = p(s,4,10) in let s = p(s,5,97) in
  let s = p(s,6,117) in let s = p(s,7,116) in let s = p(s,8,104) in let s = p(s,9,84) in let s = p(s,10,121) in let s = p(s,11,112) in
  let s = p(s,12,101) in let s = p(s,13,61) in let s = p(s,14,76) in let s = p(s,15,68) in let s = p(s,16,65) in let s = p(s,17,80) in
  let s = p(s,18,13) in let s = p(s,19,10) in let s = p(s,20,97) in let s = p(s,21,117) in let s = p(s,22,116) in let s = p(s,23,104) in
  let s = p(s,24,83) in let s = p(s,25,101) in let s = p(s,26,116) in let s = p(s,27,116) in let s = p(s,28,105) in let s = p(s,29,110) in
  let s = p(s,30,103) in let s = p(s,31,115) in let s = p(s,32,61) in let s = p(s,33,115) in let s = p(s,34,13) in let s = p(s,35,10) in
  let s = p(s,36,104) in let s = p(s,37,111) in let s = p(s,38,115) in let s = p(s,39,116) in let s = p(s,40,61) in let s = p(s,41,104) in
  let s = p(s,42,13) in let s = p(s,43,10) in let s = p(s,44,112) in let s = p(s,45,111) in let s = p(s,46,114) in let s = p(s,47,116) in
  let s = p(s,48,61) in let s = p(s,49,54) in let s = p(s,50,51) in let s = p(s,51,54) in let s = p(s,52,13) in let s = p(s,53,10) in
  let s = p(s,54,83) in let s = p(s,55,83) in let s = p(s,56,76) in let s = p(s,57,69) in let s = p(s,58,110) in let s = p(s,59,97) in
  let s = p(s,60,98) in let s = p(s,61,108) in let s = p(s,62,101) in let s = p(s,63,100) in let s = p(s,64,61) in let s = p(s,65,49) in
  let s = p(s,66,13) in let s = p(s,67,10) in let s = p(s,68,98) in let s = p(s,69,105) in let s = p(s,70,110) in let s = p(s,71,100) in
  let s = p(s,72,68) in let s = p(s,73,78) in let s = p(s,74,61) in let s = p(s,75,99) in let s = p(s,76,110) in let s = p(s,77,61) in
  let s = p(s,78,97) in let s = p(s,79,13) in let s = p(s,80,10) in
  run_case(s, 21, 81, 0);

fn t22(s:ints) -> ints =
  let s = p(s,0,91) in let s = p(s,1,98) in let s = p(s,2,93) in let s = p(s,3,13) in let s = p(s,4,10) in let s = p(s,5,117) in
  let s = p(s,6,115) in let s = p(s,7,101) in let s = p(s,8,114) in let s = p(s,9,66) in let s = p(s,10,97) in let s = p(s,11,115) in
  let s = p(s,12,101) in let s = p(s,13,68) in let s = p(s,14,78) in let s = p(s,15,61) in let s = p(s,16,117) in let s = p(s,17,13) in
  let s = p(s,18,10) in let s = p(s,19,103) in let s = p(s,20,114) in let s = p(s,21,111) in let s = p(s,22,117) in let s = p(s,23,112) in
  let s = p(s,24,66) in let s = p(s,25,97) in let s = p(s,26,115) in let s = p(s,27,101) in let s = p(s,28,68) in let s = p(s,29,78) in
  let s = p(s,30,61) in let s = p(s,31,103) in let s = p(s,32,13) in let s = p(s,33,10) in let s = p(s,34,117) in let s = p(s,35,115) in
  let s = p(s,36,101) in let s = p(s,37,114) in let s = p(s,38,78) in let s = p(s,39,97) in let s = p(s,40,109) in let s = p(s,41,101) in
  let s = p(s,42,65) in let s = p(s,43,116) in let s = p(s,44,116) in let s = p(s,45,114) in let s = p(s,46,105) in let s = p(s,47,98) in
  let s = p(s,48,117) in let s = p(s,49,116) in let s = p(s,50,101) in let s = p(s,51,61) in let s = p(s,52,117) in let s = p(s,53,105) in
  let s = p(s,54,100) in let s = p(s,55,13) in let s = p(s,56,10) in let s = p(s,57,103) in let s = p(s,58,114) in let s = p(s,59,111) in
  let s = p(s,60,117) in let s = p(s,61,112) in let s = p(s,62,78) in let s = p(s,63,97) in let s = p(s,64,109) in let s = p(s,65,101) in
  let s = p(s,66,65) in let s = p(s,67,116) in let s = p(s,68,116) in let s = p(s,69,114) in let s = p(s,70,105) in let s = p(s,71,98) in
  let s = p(s,72,117) in let s = p(s,73,116) in let s = p(s,74,101) in let s = p(s,75,61) in let s = p(s,76,99) in let s = p(s,77,110) in
  let s = p(s,78,13) in let s = p(s,79,10) in let s = p(s,80,114) in let s = p(s,81,101) in let s = p(s,82,97) in let s = p(s,83,108) in
  let s = p(s,84,78) in let s = p(s,85,97) in let s = p(s,86,109) in let s = p(s,87,101) in let s = p(s,88,65) in let s = p(s,89,116) in
  let s = p(s,90,116) in let s = p(s,91,114) in let s = p(s,92,105) in let s = p(s,93,98) in let s = p(s,94,117) in let s = p(s,95,116) in
  let s = p(s,96,101) in let s = p(s,97,61) in let s = p(s,98,99) in let s = p(s,99,110) in let s = p(s,100,13) in let s = p(s,101,10) in
  let s = p(s,102,109) in let s = p(s,103,105) in let s = p(s,104,110) in let s = p(s,105,80) in let s = p(s,106,97) in let s = p(s,107,115) in
  let s = p(s,108,115) in let s = p(s,109,119) in let s = p(s,110,111) in let s = p(s,111,114) in let s = p(s,112,100) in let s = p(s,113,76) in
  let s = p(s,114,101) in let s = p(s,115,110) in let s = p(s,116,103) in let s = p(s,117,116) in let s = p(s,118,104) in let s = p(s,119,61) in
  let s = p(s,120,49) in let s = p(s,121,50) in let s = p(s,122,13) in let s = p(s,123,10) in
  run_case(s, 22, 124, 0);

fn t23(s:ints) -> ints =
  let s = p(s,0,72) in let s = p(s,1,79) in let s = p(s,2,83) in let s = p(s,3,84) in let s = p(s,4,32) in let s = p(s,5,61) in
  let s = p(s,6,32) in let s = p(s,7,108) in let s = p(s,8,100) in let s = p(s,9,97) in let s = p(s,10,112) in let s = p(s,11,10) in
  run_case(s, 23, 12, 5);

fn t24(s:ints) -> ints =
  let s = p(s,0,117) in let s = p(s,1,110) in let s = p(s,2,107) in let s = p(s,3,110) in let s = p(s,4,111) in let s = p(s,5,119) in
  let s = p(s,6,110) in let s = p(s,7,75) in let s = p(s,8,101) in let s = p(s,9,121) in let s = p(s,10,32) in let s = p(s,11,61) in
  let s = p(s,12,32) in let s = p(s,13,49) in let s = p(s,14,10) in
  run_case(s, 24, 15, 5);

fn t25(s:ints) -> ints =
  let s = p(s,0,112) in let s = p(s,1,111) in let s = p(s,2,114) in let s = p(s,3,116) in let s = p(s,4,69) in let s = p(s,5,120) in
  let s = p(s,6,116) in let s = p(s,7,114) in let s = p(s,8,97) in let s = p(s,9,32) in let s = p(s,10,61) in let s = p(s,11,32) in
  let s = p(s,12,54) in let s = p(s,13,51) in let s = p(s,14,54) in let s = p(s,15,10) in
  run_case(s, 25, 16, 5);

fn t26(s:ints) -> ints =
  let s = p(s,0,112) in let s = p(s,1,114) in let s = p(s,2,116) in let s = p(s,3,32) in let s = p(s,4,61) in let s = p(s,5,32) in
  let s = p(s,6,54) in let s = p(s,7,51) in let s = p(s,8,54) in let s = p(s,9,10) in
  run_case(s, 26, 10, 5);

fn t27(s:ints) -> ints =
  let s = p(s,0,112) in let s = p(s,1,111) in let s = p(s,2,114) in let s = p(s,3,116) in let s = p(s,4,32) in let s = p(s,5,61) in
  let s = p(s,6,32) in let s = p(s,7,51) in let s = p(s,8,56) in let s = p(s,9,57) in let s = p(s,10,10) in let s = p(s,11,112) in
  let s = p(s,12,111) in let s = p(s,13,114) in let s = p(s,14,116) in let s = p(s,15,32) in let s = p(s,16,61) in let s = p(s,17,32) in
  let s = p(s,18,54) in let s = p(s,19,51) in let s = p(s,20,54) in let s = p(s,21,10) in
  run_case(s, 27, 22, 6);

fn t28(s:ints) -> ints =
  let s = p(s,0,104) in let s = p(s,1,111) in let s = p(s,2,115) in let s = p(s,3,116) in let s = p(s,4,32) in let s = p(s,5,61) in
  let s = p(s,6,32) in let s = p(s,7,97) in let s = p(s,8,10) in let s = p(s,9,112) in let s = p(s,10,111) in let s = p(s,11,114) in
  let s = p(s,12,116) in let s = p(s,13,32) in let s = p(s,14,61) in let s = p(s,15,32) in let s = p(s,16,54) in let s = p(s,17,51) in
  let s = p(s,18,54) in let s = p(s,19,10) in let s = p(s,20,104) in let s = p(s,21,111) in let s = p(s,22,115) in let s = p(s,23,116) in
  let s = p(s,24,32) in let s = p(s,25,61) in let s = p(s,26,32) in let s = p(s,27,98) in let s = p(s,28,10) in
  run_case(s, 28, 29, 6);

fn t29(s:ints) -> ints =
  let s = p(s,0,83) in let s = p(s,1,83) in let s = p(s,2,76) in let s = p(s,3,69) in let s = p(s,4,110) in let s = p(s,5,97) in
  let s = p(s,6,98) in let s = p(s,7,108) in let s = p(s,8,101) in let s = p(s,9,100) in let s = p(s,10,32) in let s = p(s,11,61) in
  let s = p(s,12,32) in let s = p(s,13,48) in let s = p(s,14,10) in let s = p(s,15,83) in let s = p(s,16,83) in let s = p(s,17,76) in
  let s = p(s,18,69) in let s = p(s,19,110) in let s = p(s,20,97) in let s = p(s,21,98) in let s = p(s,22,108) in let s = p(s,23,101) in
  let s = p(s,24,100) in let s = p(s,25,32) in let s = p(s,26,61) in let s = p(s,27,32) in let s = p(s,28,49) in let s = p(s,29,10) in
  run_case(s, 29, 30, 6);

fn t30(s:ints) -> ints =
  let s = p(s,0,97) in let s = p(s,1,117) in let s = p(s,2,116) in let s = p(s,3,104) in let s = p(s,4,84) in let s = p(s,5,121) in
  let s = p(s,6,112) in let s = p(s,7,101) in let s = p(s,8,32) in let s = p(s,9,61) in let s = p(s,10,32) in let s = p(s,11,76) in
  let s = p(s,12,68) in let s = p(s,13,65) in let s = p(s,14,80) in let s = p(s,15,13) in let s = p(s,16,10) in let s = p(s,17,112) in
  let s = p(s,18,111) in let s = p(s,19,114) in let s = p(s,20,116) in let s = p(s,21,32) in let s = p(s,22,61) in let s = p(s,23,32) in
  let s = p(s,24,54) in let s = p(s,25,51) in let s = p(s,26,54) in let s = p(s,27,13) in let s = p(s,28,10) in let s = p(s,29,97) in
  let s = p(s,30,117) in let s = p(s,31,116) in let s = p(s,32,104) in let s = p(s,33,84) in let s = p(s,34,121) in let s = p(s,35,112) in
  let s = p(s,36,101) in let s = p(s,37,32) in let s = p(s,38,61) in let s = p(s,39,32) in let s = p(s,40,83) in let s = p(s,41,65) in
  let s = p(s,42,77) in let s = p(s,43,76) in let s = p(s,44,13) in let s = p(s,45,10) in
  run_case(s, 30, 46, 6);

fn t31(s:ints) -> ints =
  let s = p(s,0,98) in let s = p(s,1,105) in let s = p(s,2,110) in let s = p(s,3,100) in let s = p(s,4,68) in let s = p(s,5,78) in
  let s = p(s,6,32) in let s = p(s,7,61) in let s = p(s,8,32) in let s = p(s,9,97) in let s = p(s,10,10) in let s = p(s,11,98) in
  let s = p(s,12,105) in let s = p(s,13,110) in let s = p(s,14,100) in let s = p(s,15,68) in let s = p(s,16,78) in let s = p(s,17,32) in
  let s = p(s,18,61) in let s = p(s,19,32) in let s = p(s,20,98) in let s = p(s,21,10) in
  run_case(s, 31, 22, 6);

fn t32(s:ints) -> ints =
  let s = p(s,0,9) in let s = p(s,1,112) in let s = p(s,2,111) in let s = p(s,3,114) in let s = p(s,4,116) in let s = p(s,5,32) in
  let s = p(s,6,61) in let s = p(s,7,32) in let s = p(s,8,54) in let s = p(s,9,51) in let s = p(s,10,54) in let s = p(s,11,10) in
  run_case(s, 32, 12, 2);

fn t33(s:ints) -> ints =
  let s = p(s,0,112) in let s = p(s,1,111) in let s = p(s,2,114) in let s = p(s,3,116) in let s = p(s,4,32) in let s = p(s,5,61) in
  let s = p(s,6,9) in let s = p(s,7,54) in let s = p(s,8,51) in let s = p(s,9,54) in let s = p(s,10,10) in
  run_case(s, 33, 11, 2);

fn t34(s:ints) -> ints =
  let s = p(s,0,112) in let s = p(s,1,111) in let s = p(s,2,114) in let s = p(s,3,116) in let s = p(s,4,32) in let s = p(s,5,61) in
  let s = p(s,6,32) in let s = p(s,7,54) in let s = p(s,8,51) in let s = p(s,9,54) in let s = p(s,10,1) in let s = p(s,11,10) in
  run_case(s, 34, 12, 1);

fn t35(s:ints) -> ints =
  let s = p(s,0,112) in let s = p(s,1,111) in let s = p(s,2,114) in let s = p(s,3,116) in let s = p(s,4,32) in let s = p(s,5,61) in
  let s = p(s,6,32) in let s = p(s,7,7) in let s = p(s,8,54) in let s = p(s,9,51) in let s = p(s,10,54) in let s = p(s,11,10) in
  run_case(s, 35, 12, 1);

fn t36(s:ints) -> ints =
  let s = p(s,0,104) in let s = p(s,1,111) in let s = p(s,2,115) in let s = p(s,3,116) in let s = p(s,4,32) in let s = p(s,5,61) in
  let s = p(s,6,32) in let s = p(s,7,27) in let s = p(s,8,104) in let s = p(s,9,10) in
  run_case(s, 36, 10, 1);

fn t37(s:ints) -> ints =
  let s = p(s,0,98) in let s = p(s,1,105) in let s = p(s,2,110) in let s = p(s,3,100) in let s = p(s,4,68) in let s = p(s,5,78) in
  let s = p(s,6,32) in let s = p(s,7,61) in let s = p(s,8,32) in let s = p(s,9,97) in let s = p(s,10,127) in let s = p(s,11,10) in
  run_case(s, 37, 12, 1);

fn t38(s:ints) -> ints =
  let s = p(s,0,112) in let s = p(s,1,111) in let s = p(s,2,114) in let s = p(s,3,116) in let s = p(s,4,32) in let s = p(s,5,61) in
  let s = p(s,6,32) in let s = p(s,7,54) in let s = p(s,8,51) in let s = p(s,9,54) in let s = p(s,10,13) in let s = p(s,11,104) in
  let s = p(s,12,111) in let s = p(s,13,115) in let s = p(s,14,116) in let s = p(s,15,32) in let s = p(s,16,61) in let s = p(s,17,32) in
  let s = p(s,18,97) in let s = p(s,19,10) in
  run_case(s, 38, 20, 7);

fn t39(s:ints) -> ints =
  let s = p(s,0,112) in let s = p(s,1,111) in let s = p(s,2,114) in let s = p(s,3,116) in let s = p(s,4,32) in let s = p(s,5,61) in
  let s = p(s,6,32) in let s = p(s,7,54) in let s = p(s,8,51) in let s = p(s,9,54) in let s = p(s,10,13) in
  run_case(s, 39, 11, 7);

fn t40(s:ints) -> ints =
  run_case(s, 40, 0, 8);

fn t41(s:ints) -> ints =
  let s = p(s,0,35) in let s = p(s,1,32) in let s = p(s,2,99) in let s = p(s,3,111) in let s = p(s,4,109) in let s = p(s,5,109) in
  let s = p(s,6,101) in let s = p(s,7,110) in let s = p(s,8,116) in let s = p(s,9,32) in let s = p(s,10,111) in let s = p(s,11,110) in
  let s = p(s,12,108) in let s = p(s,13,121) in let s = p(s,14,10) in let s = p(s,15,91) in let s = p(s,16,97) in let s = p(s,17,117) in
  let s = p(s,18,116) in let s = p(s,19,104) in let s = p(s,20,101) in let s = p(s,21,110) in let s = p(s,22,116) in let s = p(s,23,105) in
  let s = p(s,24,99) in let s = p(s,25,97) in let s = p(s,26,116) in let s = p(s,27,105) in let s = p(s,28,111) in let s = p(s,29,110) in
  let s = p(s,30,93) in let s = p(s,31,10) in
  run_case(s, 41, 32, 8);

fn t42(s:ints) -> ints =
  let s = p(s,0,91) in let s = p(s,1,117) in let s = p(s,2,110) in let s = p(s,3,99) in let s = p(s,4,108) in let s = p(s,5,111) in
  let s = p(s,6,115) in let s = p(s,7,101) in let s = p(s,8,100) in let s = p(s,9,10) in
  run_case(s, 42, 10, 4);

fn t43(s:ints) -> ints =
  let s = p(s,0,61) in let s = p(s,1,98) in let s = p(s,2,97) in let s = p(s,3,100) in let s = p(s,4,10) in
  run_case(s, 43, 5, 3);

fn run_all_a(s:ints) -> ints =
  t11(t10(t9(t8(t7(t6(t5(t4(t3(t2(t1(t0(s))))))))))));
fn run_all_b(s:ints) -> ints =
  t23(t22(t21(t20(t19(t18(t17(t16(t15(t14(t13(t12(s))))))))))));
fn run_all_c(s:ints) -> ints =
  t33(t32(t31(t30(t29(t28(t27(t26(t25(t24(s))))))))));
fn run_all_d(s:ints) -> ints =
  t43(t42(t41(t40(t39(t38(t37(t36(t35(t34(s))))))))));

fn sum_pass_step(s:ints, i:int, arg:int) -> ints =
  let cur = rd(s, 1) in
  let pf = rd(s, 320 + i) in
  wr(s, 1, cur + pf);

fn finish_main(s:ints) -> ints =
  let passed = rd(s, 1) in
  let s = wr(s, 0, 1) in
  let s = wr(s, 2, 44) in
  let s = wr(s, 3, 999) in
  let s = wr(s, 4, (passed == 44) ? 1 : 0) in
  let s = wr(s, 5, 1) in
  let s = wr(s, 6, 1) in
  wr(s, 7, 1397768532);

fn main(s:ints) -> ints =
  finish_main(iterate(sum_pass_step, 44, wr(run_all_d(run_all_c(run_all_b(run_all_a(s)))), 1, 0), 0));
