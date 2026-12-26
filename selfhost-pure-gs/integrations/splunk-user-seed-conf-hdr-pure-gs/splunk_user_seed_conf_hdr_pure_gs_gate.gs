// splunk_user_seed_conf_hdr_pure_gs_gate.gs
// Pure-GS zero-libc ELF64 validator for Splunk user-seed.conf headers.
// Allowlisted keys (12):
//   1  USERNAME             (bit 1)
//   2  HASHED_PASSWORD      (bit 2)
//   3  PASSWORD             (bit 4)
//   4  FULLNAME             (bit 8)
//   5  EMAIL                (bit 16)
//   6  ROLE                 (bit 32)
//   7  TZ                   (bit 64)
//   8  DEFAULT_APP          (bit 128)
//   9  CHANGE_PASSWORD      (bit 256)
//  10  LOCKOUT              (bit 512)
//  11  AUTH_TYPE            (bit 1024)
//  12  NOTES                (bit 2048)
// Magic header: 0x53505553 ("SPUS" = 1397773651)

fn rd(s:ints, i:int) -> int = ints_get(s, i, 0);
fn wr(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn is_key_char(c:int) -> int =
  ((c >= 97) && (c <= 122)) ? 1 :
  ((c >= 65) && (c <= 90)) ? 1 :
  ((c >= 48) && (c <= 57)) ? 1 :
  (c == 95) ? 1 : (c == 45) ? 1 : (c == 46) ? 1 : 0;

fn kb(s:ints, j:int) -> int = rd(s, 216 + j);

fn is_k1(s:ints, l:int) -> int =
  (l != 8) ? 0 : ((kb(s,0)==85)&&(kb(s,1)==83)&&(kb(s,2)==69)&&(kb(s,3)==82)&&(kb(s,4)==78)&&(kb(s,5)==65)&&(kb(s,6)==77)&&(kb(s,7)==69)) ? 1 : 0;

fn is_k2(s:ints, l:int) -> int =
  (l != 15) ? 0 : ((kb(s,0)==72)&&(kb(s,1)==65)&&(kb(s,2)==83)&&(kb(s,3)==72)&&(kb(s,4)==69)&&(kb(s,5)==68)&&(kb(s,6)==95)&&(kb(s,7)==80)&&(kb(s,8)==65)&&(kb(s,9)==83)&&(kb(s,10)==83)&&(kb(s,11)==87)&&(kb(s,12)==79)&&(kb(s,13)==82)&&(kb(s,14)==68)) ? 1 : 0;

fn is_k3(s:ints, l:int) -> int =
  (l != 8) ? 0 : ((kb(s,0)==80)&&(kb(s,1)==65)&&(kb(s,2)==83)&&(kb(s,3)==83)&&(kb(s,4)==87)&&(kb(s,5)==79)&&(kb(s,6)==82)&&(kb(s,7)==68)) ? 1 : 0;

fn is_k4(s:ints, l:int) -> int =
  (l != 8) ? 0 : ((kb(s,0)==70)&&(kb(s,1)==85)&&(kb(s,2)==76)&&(kb(s,3)==76)&&(kb(s,4)==78)&&(kb(s,5)==65)&&(kb(s,6)==77)&&(kb(s,7)==69)) ? 1 : 0;

fn is_k5(s:ints, l:int) -> int =
  (l != 5) ? 0 : ((kb(s,0)==69)&&(kb(s,1)==77)&&(kb(s,2)==65)&&(kb(s,3)==73)&&(kb(s,4)==76)) ? 1 : 0;

fn is_k6(s:ints, l:int) -> int =
  (l != 4) ? 0 : ((kb(s,0)==82)&&(kb(s,1)==79)&&(kb(s,2)==76)&&(kb(s,3)==69)) ? 1 : 0;

fn is_k7(s:ints, l:int) -> int =
  (l != 2) ? 0 : ((kb(s,0)==84)&&(kb(s,1)==90)) ? 1 : 0;

fn is_k8(s:ints, l:int) -> int =
  (l != 11) ? 0 : ((kb(s,0)==68)&&(kb(s,1)==69)&&(kb(s,2)==70)&&(kb(s,3)==65)&&(kb(s,4)==85)&&(kb(s,5)==76)&&(kb(s,6)==84)&&(kb(s,7)==95)&&(kb(s,8)==65)&&(kb(s,9)==80)&&(kb(s,10)==80)) ? 1 : 0;

fn is_k9(s:ints, l:int) -> int =
  (l != 15) ? 0 : ((kb(s,0)==67)&&(kb(s,1)==72)&&(kb(s,2)==65)&&(kb(s,3)==78)&&(kb(s,4)==71)&&(kb(s,5)==69)&&(kb(s,6)==95)&&(kb(s,7)==80)&&(kb(s,8)==65)&&(kb(s,9)==83)&&(kb(s,10)==83)&&(kb(s,11)==87)&&(kb(s,12)==79)&&(kb(s,13)==82)&&(kb(s,14)==68)) ? 1 : 0;

fn is_k10(s:ints, l:int) -> int =
  (l != 7) ? 0 : ((kb(s,0)==76)&&(kb(s,1)==79)&&(kb(s,2)==67)&&(kb(s,3)==75)&&(kb(s,4)==79)&&(kb(s,5)==85)&&(kb(s,6)==84)) ? 1 : 0;

fn is_k11(s:ints, l:int) -> int =
  (l != 9) ? 0 : ((kb(s,0)==65)&&(kb(s,1)==85)&&(kb(s,2)==84)&&(kb(s,3)==72)&&(kb(s,4)==95)&&(kb(s,5)==84)&&(kb(s,6)==89)&&(kb(s,7)==80)&&(kb(s,8)==69)) ? 1 : 0;

fn is_k12(s:ints, l:int) -> int =
  (l != 5) ? 0 : ((kb(s,0)==78)&&(kb(s,1)==79)&&(kb(s,2)==84)&&(kb(s,3)==69)&&(kb(s,4)==83)) ? 1 : 0;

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
       (is_key_char(c) == 1) ? ((klen >= 43) ? 5 : 0) : 3) :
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
    ((new_err == 0) && (mode == 1) && (is_key_char(c) == 1) && (klen < 43)) ? (216 + klen) :
    259 in
  let store_val = (store_idx == 259) ? 0 : c in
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
  let s = p(s,0,85) in let s = p(s,1,83) in let s = p(s,2,69) in let s = p(s,3,82) in let s = p(s,4,78) in let s = p(s,5,65) in
  let s = p(s,6,77) in let s = p(s,7,69) in let s = p(s,8,32) in let s = p(s,9,61) in let s = p(s,10,32) in let s = p(s,11,97) in
  let s = p(s,12,100) in let s = p(s,13,109) in let s = p(s,14,105) in let s = p(s,15,110) in let s = p(s,16,10) in
  run_case(s, 0, 17, 0);

fn t1(s:ints) -> ints =
  let s = p(s,0,72) in let s = p(s,1,65) in let s = p(s,2,83) in let s = p(s,3,72) in let s = p(s,4,69) in let s = p(s,5,68) in
  let s = p(s,6,95) in let s = p(s,7,80) in let s = p(s,8,65) in let s = p(s,9,83) in let s = p(s,10,83) in let s = p(s,11,87) in
  let s = p(s,12,79) in let s = p(s,13,82) in let s = p(s,14,68) in let s = p(s,15,32) in let s = p(s,16,61) in let s = p(s,17,32) in
  let s = p(s,18,36) in let s = p(s,19,54) in let s = p(s,20,36) in let s = p(s,21,115) in let s = p(s,22,97) in let s = p(s,23,108) in
  let s = p(s,24,116) in let s = p(s,25,36) in let s = p(s,26,104) in let s = p(s,27,97) in let s = p(s,28,115) in let s = p(s,29,104) in
  let s = p(s,30,10) in
  run_case(s, 1, 31, 0);

fn t2(s:ints) -> ints =
  let s = p(s,0,80) in let s = p(s,1,65) in let s = p(s,2,83) in let s = p(s,3,83) in let s = p(s,4,87) in let s = p(s,5,79) in
  let s = p(s,6,82) in let s = p(s,7,68) in let s = p(s,8,32) in let s = p(s,9,61) in let s = p(s,10,32) in let s = p(s,11,112) in
  let s = p(s,12,108) in let s = p(s,13,97) in let s = p(s,14,99) in let s = p(s,15,101) in let s = p(s,16,104) in let s = p(s,17,111) in
  let s = p(s,18,108) in let s = p(s,19,100) in let s = p(s,20,101) in let s = p(s,21,114) in let s = p(s,22,95) in let s = p(s,23,118) in
  let s = p(s,24,97) in let s = p(s,25,108) in let s = p(s,26,117) in let s = p(s,27,101) in let s = p(s,28,10) in
  run_case(s, 2, 29, 0);

fn t3(s:ints) -> ints =
  let s = p(s,0,70) in let s = p(s,1,85) in let s = p(s,2,76) in let s = p(s,3,76) in let s = p(s,4,78) in let s = p(s,5,65) in
  let s = p(s,6,77) in let s = p(s,7,69) in let s = p(s,8,32) in let s = p(s,9,61) in let s = p(s,10,32) in let s = p(s,11,65) in
  let s = p(s,12,100) in let s = p(s,13,109) in let s = p(s,14,105) in let s = p(s,15,110) in let s = p(s,16,105) in let s = p(s,17,115) in
  let s = p(s,18,116) in let s = p(s,19,114) in let s = p(s,20,97) in let s = p(s,21,116) in let s = p(s,22,111) in let s = p(s,23,114) in
  let s = p(s,24,10) in
  run_case(s, 3, 25, 0);

fn t4(s:ints) -> ints =
  let s = p(s,0,69) in let s = p(s,1,77) in let s = p(s,2,65) in let s = p(s,3,73) in let s = p(s,4,76) in let s = p(s,5,32) in
  let s = p(s,6,61) in let s = p(s,7,32) in let s = p(s,8,97) in let s = p(s,9,100) in let s = p(s,10,109) in let s = p(s,11,105) in
  let s = p(s,12,110) in let s = p(s,13,64) in let s = p(s,14,101) in let s = p(s,15,120) in let s = p(s,16,97) in let s = p(s,17,109) in
  let s = p(s,18,112) in let s = p(s,19,108) in let s = p(s,20,101) in let s = p(s,21,46) in let s = p(s,22,99) in let s = p(s,23,111) in
  let s = p(s,24,109) in let s = p(s,25,10) in
  run_case(s, 4, 26, 0);

fn t5(s:ints) -> ints =
  let s = p(s,0,82) in let s = p(s,1,79) in let s = p(s,2,76) in let s = p(s,3,69) in let s = p(s,4,32) in let s = p(s,5,61) in
  let s = p(s,6,32) in let s = p(s,7,97) in let s = p(s,8,100) in let s = p(s,9,109) in let s = p(s,10,105) in let s = p(s,11,110) in
  let s = p(s,12,10) in
  run_case(s, 5, 13, 0);

fn t6(s:ints) -> ints =
  let s = p(s,0,84) in let s = p(s,1,90) in let s = p(s,2,32) in let s = p(s,3,61) in let s = p(s,4,32) in let s = p(s,5,85) in
  let s = p(s,6,84) in let s = p(s,7,67) in let s = p(s,8,10) in
  run_case(s, 6, 9, 0);

fn t7(s:ints) -> ints =
  let s = p(s,0,68) in let s = p(s,1,69) in let s = p(s,2,70) in let s = p(s,3,65) in let s = p(s,4,85) in let s = p(s,5,76) in
  let s = p(s,6,84) in let s = p(s,7,95) in let s = p(s,8,65) in let s = p(s,9,80) in let s = p(s,10,80) in let s = p(s,11,32) in
  let s = p(s,12,61) in let s = p(s,13,32) in let s = p(s,14,115) in let s = p(s,15,101) in let s = p(s,16,97) in let s = p(s,17,114) in
  let s = p(s,18,99) in let s = p(s,19,104) in let s = p(s,20,10) in
  run_case(s, 7, 21, 0);

fn t8(s:ints) -> ints =
  let s = p(s,0,67) in let s = p(s,1,72) in let s = p(s,2,65) in let s = p(s,3,78) in let s = p(s,4,71) in let s = p(s,5,69) in
  let s = p(s,6,95) in let s = p(s,7,80) in let s = p(s,8,65) in let s = p(s,9,83) in let s = p(s,10,83) in let s = p(s,11,87) in
  let s = p(s,12,79) in let s = p(s,13,82) in let s = p(s,14,68) in let s = p(s,15,32) in let s = p(s,16,61) in let s = p(s,17,32) in
  let s = p(s,18,102) in let s = p(s,19,97) in let s = p(s,20,108) in let s = p(s,21,115) in let s = p(s,22,101) in let s = p(s,23,10) in
  run_case(s, 8, 24, 0);

fn t9(s:ints) -> ints =
  let s = p(s,0,76) in let s = p(s,1,79) in let s = p(s,2,67) in let s = p(s,3,75) in let s = p(s,4,79) in let s = p(s,5,85) in
  let s = p(s,6,84) in let s = p(s,7,32) in let s = p(s,8,61) in let s = p(s,9,32) in let s = p(s,10,102) in let s = p(s,11,97) in
  let s = p(s,12,108) in let s = p(s,13,115) in let s = p(s,14,101) in let s = p(s,15,10) in
  run_case(s, 9, 16, 0);

fn t10(s:ints) -> ints =
  let s = p(s,0,65) in let s = p(s,1,85) in let s = p(s,2,84) in let s = p(s,3,72) in let s = p(s,4,95) in let s = p(s,5,84) in
  let s = p(s,6,89) in let s = p(s,7,80) in let s = p(s,8,69) in let s = p(s,9,32) in let s = p(s,10,61) in let s = p(s,11,32) in
  let s = p(s,12,83) in let s = p(s,13,112) in let s = p(s,14,108) in let s = p(s,15,117) in let s = p(s,16,110) in let s = p(s,17,107) in
  let s = p(s,18,10) in
  run_case(s, 10, 19, 0);

fn t11(s:ints) -> ints =
  let s = p(s,0,78) in let s = p(s,1,79) in let s = p(s,2,84) in let s = p(s,3,69) in let s = p(s,4,83) in let s = p(s,5,32) in
  let s = p(s,6,61) in let s = p(s,7,32) in let s = p(s,8,105) in let s = p(s,9,110) in let s = p(s,10,105) in let s = p(s,11,116) in
  let s = p(s,12,105) in let s = p(s,13,97) in let s = p(s,14,108) in let s = p(s,15,32) in let s = p(s,16,98) in let s = p(s,17,111) in
  let s = p(s,18,111) in let s = p(s,19,116) in let s = p(s,20,115) in let s = p(s,21,116) in let s = p(s,22,114) in let s = p(s,23,97) in
  let s = p(s,24,112) in let s = p(s,25,10) in
  run_case(s, 11, 26, 0);

fn t12(s:ints) -> ints =
  let s = p(s,0,91) in let s = p(s,1,117) in let s = p(s,2,115) in let s = p(s,3,101) in let s = p(s,4,114) in let s = p(s,5,95) in
  let s = p(s,6,105) in let s = p(s,7,110) in let s = p(s,8,102) in let s = p(s,9,111) in let s = p(s,10,93) in let s = p(s,11,10) in
  let s = p(s,12,85) in let s = p(s,13,83) in let s = p(s,14,69) in let s = p(s,15,82) in let s = p(s,16,78) in let s = p(s,17,65) in
  let s = p(s,18,77) in let s = p(s,19,69) in let s = p(s,20,32) in let s = p(s,21,61) in let s = p(s,22,32) in let s = p(s,23,97) in
  let s = p(s,24,100) in let s = p(s,25,109) in let s = p(s,26,105) in let s = p(s,27,110) in let s = p(s,28,10) in
  run_case(s, 12, 29, 0);

fn t13(s:ints) -> ints =
  let s = p(s,0,91) in let s = p(s,1,117) in let s = p(s,2,115) in let s = p(s,3,101) in let s = p(s,4,114) in let s = p(s,5,95) in
  let s = p(s,6,105) in let s = p(s,7,110) in let s = p(s,8,102) in let s = p(s,9,111) in let s = p(s,10,93) in let s = p(s,11,10) in
  let s = p(s,12,85) in let s = p(s,13,83) in let s = p(s,14,69) in let s = p(s,15,82) in let s = p(s,16,78) in let s = p(s,17,65) in
  let s = p(s,18,77) in let s = p(s,19,69) in let s = p(s,20,32) in let s = p(s,21,61) in let s = p(s,22,32) in let s = p(s,23,115) in
  let s = p(s,24,118) in let s = p(s,25,99) in let s = p(s,26,10) in let s = p(s,27,82) in let s = p(s,28,79) in let s = p(s,29,76) in
  let s = p(s,30,69) in let s = p(s,31,32) in let s = p(s,32,61) in let s = p(s,33,32) in let s = p(s,34,112) in let s = p(s,35,111) in
  let s = p(s,36,119) in let s = p(s,37,101) in let s = p(s,38,114) in let s = p(s,39,10) in
  run_case(s, 13, 40, 0);

fn t14(s:ints) -> ints =
  let s = p(s,0,91) in let s = p(s,1,117) in let s = p(s,2,115) in let s = p(s,3,101) in let s = p(s,4,114) in let s = p(s,5,95) in
  let s = p(s,6,105) in let s = p(s,7,110) in let s = p(s,8,102) in let s = p(s,9,111) in let s = p(s,10,93) in let s = p(s,11,10) in
  let s = p(s,12,69) in let s = p(s,13,77) in let s = p(s,14,65) in let s = p(s,15,73) in let s = p(s,16,76) in let s = p(s,17,32) in
  let s = p(s,18,61) in let s = p(s,19,32) in let s = p(s,20,111) in let s = p(s,21,112) in let s = p(s,22,115) in let s = p(s,23,64) in
  let s = p(s,24,101) in let s = p(s,25,120) in let s = p(s,26,97) in let s = p(s,27,109) in let s = p(s,28,112) in let s = p(s,29,108) in
  let s = p(s,30,101) in let s = p(s,31,46) in let s = p(s,32,99) in let s = p(s,33,111) in let s = p(s,34,109) in let s = p(s,35,10) in
  let s = p(s,36,84) in let s = p(s,37,90) in let s = p(s,38,32) in let s = p(s,39,61) in let s = p(s,40,32) in let s = p(s,41,85) in
  let s = p(s,42,84) in let s = p(s,43,67) in let s = p(s,44,10) in
  run_case(s, 14, 45, 0);

fn t15(s:ints) -> ints =
  let s = p(s,0,91) in let s = p(s,1,117) in let s = p(s,2,115) in let s = p(s,3,101) in let s = p(s,4,114) in let s = p(s,5,95) in
  let s = p(s,6,105) in let s = p(s,7,110) in let s = p(s,8,102) in let s = p(s,9,111) in let s = p(s,10,93) in let s = p(s,11,10) in
  let s = p(s,12,68) in let s = p(s,13,69) in let s = p(s,14,70) in let s = p(s,15,65) in let s = p(s,16,85) in let s = p(s,17,76) in
  let s = p(s,18,84) in let s = p(s,19,95) in let s = p(s,20,65) in let s = p(s,21,80) in let s = p(s,22,80) in let s = p(s,23,32) in
  let s = p(s,24,61) in let s = p(s,25,32) in let s = p(s,26,108) in let s = p(s,27,97) in let s = p(s,28,117) in let s = p(s,29,110) in
  let s = p(s,30,99) in let s = p(s,31,104) in let s = p(s,32,101) in let s = p(s,33,114) in let s = p(s,34,10) in let s = p(s,35,76) in
  let s = p(s,36,79) in let s = p(s,37,67) in let s = p(s,38,75) in let s = p(s,39,79) in let s = p(s,40,85) in let s = p(s,41,84) in
  let s = p(s,42,32) in let s = p(s,43,61) in let s = p(s,44,32) in let s = p(s,45,102) in let s = p(s,46,97) in let s = p(s,47,108) in
  let s = p(s,48,115) in let s = p(s,49,101) in let s = p(s,50,10) in
  run_case(s, 15, 51, 0);

fn t16(s:ints) -> ints =
  let s = p(s,0,35) in let s = p(s,1,32) in let s = p(s,2,117) in let s = p(s,3,115) in let s = p(s,4,101) in let s = p(s,5,114) in
  let s = p(s,6,45) in let s = p(s,7,115) in let s = p(s,8,101) in let s = p(s,9,101) in let s = p(s,10,100) in let s = p(s,11,46) in
  let s = p(s,12,99) in let s = p(s,13,111) in let s = p(s,14,110) in let s = p(s,15,102) in let s = p(s,16,10) in let s = p(s,17,85) in
  let s = p(s,18,83) in let s = p(s,19,69) in let s = p(s,20,82) in let s = p(s,21,78) in let s = p(s,22,65) in let s = p(s,23,77) in
  let s = p(s,24,69) in let s = p(s,25,32) in let s = p(s,26,61) in let s = p(s,27,32) in let s = p(s,28,97) in let s = p(s,29,100) in
  let s = p(s,30,109) in let s = p(s,31,105) in let s = p(s,32,110) in let s = p(s,33,10) in
  run_case(s, 16, 34, 0);

fn t17(s:ints) -> ints =
  let s = p(s,0,59) in let s = p(s,1,32) in let s = p(s,2,115) in let s = p(s,3,101) in let s = p(s,4,109) in let s = p(s,5,105) in
  let s = p(s,6,99) in let s = p(s,7,111) in let s = p(s,8,108) in let s = p(s,9,111) in let s = p(s,10,110) in let s = p(s,11,32) in
  let s = p(s,12,99) in let s = p(s,13,111) in let s = p(s,14,109) in let s = p(s,15,109) in let s = p(s,16,101) in let s = p(s,17,110) in
  let s = p(s,18,116) in let s = p(s,19,10) in let s = p(s,20,82) in let s = p(s,21,79) in let s = p(s,22,76) in let s = p(s,23,69) in
  let s = p(s,24,32) in let s = p(s,25,61) in let s = p(s,26,32) in let s = p(s,27,117) in let s = p(s,28,115) in let s = p(s,29,101) in
  let s = p(s,30,114) in let s = p(s,31,10) in
  run_case(s, 17, 32, 0);

fn t18(s:ints) -> ints =
  let s = p(s,0,10) in let s = p(s,1,35) in let s = p(s,2,32) in let s = p(s,3,99) in let s = p(s,4,49) in let s = p(s,5,10) in
  let s = p(s,6,59) in let s = p(s,7,32) in let s = p(s,8,99) in let s = p(s,9,50) in let s = p(s,10,10) in let s = p(s,11,91) in
  let s = p(s,12,117) in let s = p(s,13,115) in let s = p(s,14,101) in let s = p(s,15,114) in let s = p(s,16,95) in let s = p(s,17,105) in
  let s = p(s,18,110) in let s = p(s,19,102) in let s = p(s,20,111) in let s = p(s,21,93) in let s = p(s,22,10) in let s = p(s,23,65) in
  let s = p(s,24,85) in let s = p(s,25,84) in let s = p(s,26,72) in let s = p(s,27,95) in let s = p(s,28,84) in let s = p(s,29,89) in
  let s = p(s,30,80) in let s = p(s,31,69) in let s = p(s,32,32) in let s = p(s,33,61) in let s = p(s,34,32) in let s = p(s,35,83) in
  let s = p(s,36,112) in let s = p(s,37,108) in let s = p(s,38,117) in let s = p(s,39,110) in let s = p(s,40,107) in let s = p(s,41,10) in
  run_case(s, 18, 42, 0);

fn t19(s:ints) -> ints =
  let s = p(s,0,91) in let s = p(s,1,117) in let s = p(s,2,115) in let s = p(s,3,101) in let s = p(s,4,114) in let s = p(s,5,95) in
  let s = p(s,6,105) in let s = p(s,7,110) in let s = p(s,8,102) in let s = p(s,9,111) in let s = p(s,10,93) in let s = p(s,11,13) in
  let s = p(s,12,10) in let s = p(s,13,85) in let s = p(s,14,83) in let s = p(s,15,69) in let s = p(s,16,82) in let s = p(s,17,78) in
  let s = p(s,18,65) in let s = p(s,19,77) in let s = p(s,20,69) in let s = p(s,21,32) in let s = p(s,22,61) in let s = p(s,23,32) in
  let s = p(s,24,97) in let s = p(s,25,100) in let s = p(s,26,109) in let s = p(s,27,105) in let s = p(s,28,110) in let s = p(s,29,13) in
  let s = p(s,30,10) in let s = p(s,31,84) in let s = p(s,32,90) in let s = p(s,33,32) in let s = p(s,34,61) in let s = p(s,35,32) in
  let s = p(s,36,85) in let s = p(s,37,84) in let s = p(s,38,67) in let s = p(s,39,13) in let s = p(s,40,10) in
  run_case(s, 19, 41, 0);

fn t20(s:ints) -> ints =
  let s = p(s,0,82) in let s = p(s,1,79) in let s = p(s,2,76) in let s = p(s,3,69) in let s = p(s,4,32) in let s = p(s,5,61) in
  let s = p(s,6,32) in let s = p(s,7,97) in let s = p(s,8,100) in let s = p(s,9,109) in let s = p(s,10,105) in let s = p(s,11,110) in
  let s = p(s,12,13) in let s = p(s,13,10) in let s = p(s,14,76) in let s = p(s,15,79) in let s = p(s,16,67) in let s = p(s,17,75) in
  let s = p(s,18,79) in let s = p(s,19,85) in let s = p(s,20,84) in let s = p(s,21,32) in let s = p(s,22,61) in let s = p(s,23,32) in
  let s = p(s,24,102) in let s = p(s,25,97) in let s = p(s,26,108) in let s = p(s,27,115) in let s = p(s,28,101) in let s = p(s,29,13) in
  let s = p(s,30,10) in
  run_case(s, 20, 31, 0);

fn t21(s:ints) -> ints =
  let s = p(s,0,85) in let s = p(s,1,83) in let s = p(s,2,69) in let s = p(s,3,82) in let s = p(s,4,78) in let s = p(s,5,65) in
  let s = p(s,6,77) in let s = p(s,7,69) in let s = p(s,8,32) in let s = p(s,9,61) in let s = p(s,10,32) in let s = p(s,11,97) in
  let s = p(s,12,100) in let s = p(s,13,109) in let s = p(s,14,105) in let s = p(s,15,110) in let s = p(s,16,10) in let s = p(s,17,72) in
  let s = p(s,18,65) in let s = p(s,19,83) in let s = p(s,20,72) in let s = p(s,21,69) in let s = p(s,22,68) in let s = p(s,23,95) in
  let s = p(s,24,80) in let s = p(s,25,65) in let s = p(s,26,83) in let s = p(s,27,83) in let s = p(s,28,87) in let s = p(s,29,79) in
  let s = p(s,30,82) in let s = p(s,31,68) in let s = p(s,32,32) in let s = p(s,33,61) in let s = p(s,34,32) in let s = p(s,35,104) in
  let s = p(s,36,49) in let s = p(s,37,10) in let s = p(s,38,80) in let s = p(s,39,65) in let s = p(s,40,83) in let s = p(s,41,83) in
  let s = p(s,42,87) in let s = p(s,43,79) in let s = p(s,44,82) in let s = p(s,45,68) in let s = p(s,46,32) in let s = p(s,47,61) in
  let s = p(s,48,32) in let s = p(s,49,112) in let s = p(s,50,49) in let s = p(s,51,10) in let s = p(s,52,70) in let s = p(s,53,85) in
  let s = p(s,54,76) in let s = p(s,55,76) in let s = p(s,56,78) in let s = p(s,57,65) in let s = p(s,58,77) in let s = p(s,59,69) in
  let s = p(s,60,32) in let s = p(s,61,61) in let s = p(s,62,32) in let s = p(s,63,65) in let s = p(s,64,100) in let s = p(s,65,109) in
  let s = p(s,66,105) in let s = p(s,67,110) in let s = p(s,68,10) in let s = p(s,69,69) in let s = p(s,70,77) in let s = p(s,71,65) in
  let s = p(s,72,73) in let s = p(s,73,76) in let s = p(s,74,32) in let s = p(s,75,61) in let s = p(s,76,32) in let s = p(s,77,97) in
  let s = p(s,78,64) in let s = p(s,79,98) in let s = p(s,80,46) in let s = p(s,81,99) in let s = p(s,82,10) in let s = p(s,83,82) in
  let s = p(s,84,79) in let s = p(s,85,76) in let s = p(s,86,69) in let s = p(s,87,32) in let s = p(s,88,61) in let s = p(s,89,32) in
  let s = p(s,90,97) in let s = p(s,91,100) in let s = p(s,92,109) in let s = p(s,93,105) in let s = p(s,94,110) in let s = p(s,95,10) in
  run_case(s, 21, 96, 0);

fn t22(s:ints) -> ints =
  let s = p(s,0,84) in let s = p(s,1,90) in let s = p(s,2,32) in let s = p(s,3,61) in let s = p(s,4,32) in let s = p(s,5,85) in
  let s = p(s,6,84) in let s = p(s,7,67) in let s = p(s,8,10) in let s = p(s,9,68) in let s = p(s,10,69) in let s = p(s,11,70) in
  let s = p(s,12,65) in let s = p(s,13,85) in let s = p(s,14,76) in let s = p(s,15,84) in let s = p(s,16,95) in let s = p(s,17,65) in
  let s = p(s,18,80) in let s = p(s,19,80) in let s = p(s,20,32) in let s = p(s,21,61) in let s = p(s,22,32) in let s = p(s,23,115) in
  let s = p(s,24,101) in let s = p(s,25,97) in let s = p(s,26,114) in let s = p(s,27,99) in let s = p(s,28,104) in let s = p(s,29,10) in
  let s = p(s,30,67) in let s = p(s,31,72) in let s = p(s,32,65) in let s = p(s,33,78) in let s = p(s,34,71) in let s = p(s,35,69) in
  let s = p(s,36,95) in let s = p(s,37,80) in let s = p(s,38,65) in let s = p(s,39,83) in let s = p(s,40,83) in let s = p(s,41,87) in
  let s = p(s,42,79) in let s = p(s,43,82) in let s = p(s,44,68) in let s = p(s,45,32) in let s = p(s,46,61) in let s = p(s,47,32) in
  let s = p(s,48,48) in let s = p(s,49,10) in let s = p(s,50,76) in let s = p(s,51,79) in let s = p(s,52,67) in let s = p(s,53,75) in
  let s = p(s,54,79) in let s = p(s,55,85) in let s = p(s,56,84) in let s = p(s,57,32) in let s = p(s,58,61) in let s = p(s,59,32) in
  let s = p(s,60,48) in let s = p(s,61,10) in let s = p(s,62,65) in let s = p(s,63,85) in let s = p(s,64,84) in let s = p(s,65,72) in
  let s = p(s,66,95) in let s = p(s,67,84) in let s = p(s,68,89) in let s = p(s,69,80) in let s = p(s,70,69) in let s = p(s,71,32) in
  let s = p(s,72,61) in let s = p(s,73,32) in let s = p(s,74,83) in let s = p(s,75,112) in let s = p(s,76,108) in let s = p(s,77,117) in
  let s = p(s,78,110) in let s = p(s,79,107) in let s = p(s,80,10) in let s = p(s,81,78) in let s = p(s,82,79) in let s = p(s,83,84) in
  let s = p(s,84,69) in let s = p(s,85,83) in let s = p(s,86,32) in let s = p(s,87,61) in let s = p(s,88,32) in let s = p(s,89,111) in
  let s = p(s,90,107) in let s = p(s,91,10) in
  run_case(s, 22, 92, 0);

fn t23(s:ints) -> ints =
  let s = p(s,0,85) in let s = p(s,1,83) in let s = p(s,2,69) in let s = p(s,3,82) in let s = p(s,4,78) in let s = p(s,5,65) in
  let s = p(s,6,77) in let s = p(s,7,69) in let s = p(s,8,32) in let s = p(s,9,32) in let s = p(s,10,32) in let s = p(s,11,61) in
  let s = p(s,12,32) in let s = p(s,13,97) in let s = p(s,14,100) in let s = p(s,15,109) in let s = p(s,16,105) in let s = p(s,17,110) in
  run_case(s, 23, 18, 0);

fn t24(s:ints) -> ints =
  let s = p(s,0,117) in let s = p(s,1,110) in let s = p(s,2,107) in let s = p(s,3,110) in let s = p(s,4,111) in let s = p(s,5,119) in
  let s = p(s,6,110) in let s = p(s,7,75) in let s = p(s,8,101) in let s = p(s,9,121) in let s = p(s,10,32) in let s = p(s,11,61) in
  let s = p(s,12,32) in let s = p(s,13,49) in let s = p(s,14,10) in
  run_case(s, 24, 15, 5);

fn t25(s:ints) -> ints =
  let s = p(s,0,117) in let s = p(s,1,115) in let s = p(s,2,101) in let s = p(s,3,114) in let s = p(s,4,110) in let s = p(s,5,97) in
  let s = p(s,6,109) in let s = p(s,7,101) in let s = p(s,8,32) in let s = p(s,9,61) in let s = p(s,10,32) in let s = p(s,11,97) in
  let s = p(s,12,100) in let s = p(s,13,109) in let s = p(s,14,105) in let s = p(s,15,110) in let s = p(s,16,10) in
  run_case(s, 25, 17, 5);

fn t26(s:ints) -> ints =
  let s = p(s,0,112) in let s = p(s,1,97) in let s = p(s,2,115) in let s = p(s,3,115) in let s = p(s,4,119) in let s = p(s,5,111) in
  let s = p(s,6,114) in let s = p(s,7,100) in let s = p(s,8,32) in let s = p(s,9,61) in let s = p(s,10,32) in let s = p(s,11,120) in
  let s = p(s,12,10) in
  run_case(s, 26, 13, 5);

fn t27(s:ints) -> ints =
  let s = p(s,0,82) in let s = p(s,1,79) in let s = p(s,2,76) in let s = p(s,3,69) in let s = p(s,4,83) in let s = p(s,5,32) in
  let s = p(s,6,61) in let s = p(s,7,32) in let s = p(s,8,97) in let s = p(s,9,100) in let s = p(s,10,109) in let s = p(s,11,105) in
  let s = p(s,12,110) in let s = p(s,13,10) in
  run_case(s, 27, 14, 5);

fn t28(s:ints) -> ints =
  let s = p(s,0,69) in let s = p(s,1,77) in let s = p(s,2,65) in let s = p(s,3,73) in let s = p(s,4,76) in let s = p(s,5,95) in
  let s = p(s,6,65) in let s = p(s,7,68) in let s = p(s,8,68) in let s = p(s,9,82) in let s = p(s,10,32) in let s = p(s,11,61) in
  let s = p(s,12,32) in let s = p(s,13,97) in let s = p(s,14,64) in let s = p(s,15,98) in let s = p(s,16,46) in let s = p(s,17,99) in
  let s = p(s,18,10) in
  run_case(s, 28, 19, 5);

fn t29(s:ints) -> ints =
  let s = p(s,0,85) in let s = p(s,1,83) in let s = p(s,2,69) in let s = p(s,3,82) in let s = p(s,4,78) in let s = p(s,5,65) in
  let s = p(s,6,77) in let s = p(s,7,69) in let s = p(s,8,32) in let s = p(s,9,61) in let s = p(s,10,32) in let s = p(s,11,97) in
  let s = p(s,12,10) in let s = p(s,13,85) in let s = p(s,14,83) in let s = p(s,15,69) in let s = p(s,16,82) in let s = p(s,17,78) in
  let s = p(s,18,65) in let s = p(s,19,77) in let s = p(s,20,69) in let s = p(s,21,32) in let s = p(s,22,61) in let s = p(s,23,32) in
  let s = p(s,24,98) in let s = p(s,25,10) in
  run_case(s, 29, 26, 6);

fn t30(s:ints) -> ints =
  let s = p(s,0,84) in let s = p(s,1,90) in let s = p(s,2,32) in let s = p(s,3,61) in let s = p(s,4,32) in let s = p(s,5,85) in
  let s = p(s,6,84) in let s = p(s,7,67) in let s = p(s,8,13) in let s = p(s,9,10) in let s = p(s,10,82) in let s = p(s,11,79) in
  let s = p(s,12,76) in let s = p(s,13,69) in let s = p(s,14,32) in let s = p(s,15,61) in let s = p(s,16,32) in let s = p(s,17,117) in
  let s = p(s,18,115) in let s = p(s,19,101) in let s = p(s,20,114) in let s = p(s,21,13) in let s = p(s,22,10) in let s = p(s,23,84) in
  let s = p(s,24,90) in let s = p(s,25,32) in let s = p(s,26,61) in let s = p(s,27,32) in let s = p(s,28,69) in let s = p(s,29,83) in
  let s = p(s,30,84) in let s = p(s,31,13) in let s = p(s,32,10) in
  run_case(s, 30, 33, 6);

fn t31(s:ints) -> ints =
  let s = p(s,0,76) in let s = p(s,1,79) in let s = p(s,2,67) in let s = p(s,3,75) in let s = p(s,4,79) in let s = p(s,5,85) in
  let s = p(s,6,84) in let s = p(s,7,32) in let s = p(s,8,61) in let s = p(s,9,32) in let s = p(s,10,48) in let s = p(s,11,10) in
  let s = p(s,12,76) in let s = p(s,13,79) in let s = p(s,14,67) in let s = p(s,15,75) in let s = p(s,16,79) in let s = p(s,17,85) in
  let s = p(s,18,84) in let s = p(s,19,32) in let s = p(s,20,61) in let s = p(s,21,32) in let s = p(s,22,49) in let s = p(s,23,10) in
  run_case(s, 31, 24, 6);

fn t32(s:ints) -> ints =
  let s = p(s,0,9) in let s = p(s,1,85) in let s = p(s,2,83) in let s = p(s,3,69) in let s = p(s,4,82) in let s = p(s,5,78) in
  let s = p(s,6,65) in let s = p(s,7,77) in let s = p(s,8,69) in let s = p(s,9,32) in let s = p(s,10,61) in let s = p(s,11,32) in
  let s = p(s,12,97) in let s = p(s,13,100) in let s = p(s,14,109) in let s = p(s,15,105) in let s = p(s,16,110) in let s = p(s,17,10) in
  run_case(s, 32, 18, 2);

fn t33(s:ints) -> ints =
  let s = p(s,0,82) in let s = p(s,1,79) in let s = p(s,2,76) in let s = p(s,3,69) in let s = p(s,4,32) in let s = p(s,5,61) in
  let s = p(s,6,9) in let s = p(s,7,97) in let s = p(s,8,100) in let s = p(s,9,109) in let s = p(s,10,105) in let s = p(s,11,110) in
  let s = p(s,12,10) in
  run_case(s, 33, 13, 2);

fn t34(s:ints) -> ints =
  let s = p(s,0,85) in let s = p(s,1,83) in let s = p(s,2,69) in let s = p(s,3,82) in let s = p(s,4,78) in let s = p(s,5,65) in
  let s = p(s,6,77) in let s = p(s,7,69) in let s = p(s,8,32) in let s = p(s,9,61) in let s = p(s,10,32) in let s = p(s,11,97) in
  let s = p(s,12,100) in let s = p(s,13,109) in let s = p(s,14,105) in let s = p(s,15,110) in let s = p(s,16,1) in let s = p(s,17,10) in
  run_case(s, 34, 18, 1);

fn t35(s:ints) -> ints =
  let s = p(s,0,82) in let s = p(s,1,79) in let s = p(s,2,76) in let s = p(s,3,69) in let s = p(s,4,32) in let s = p(s,5,61) in
  let s = p(s,6,32) in let s = p(s,7,7) in let s = p(s,8,97) in let s = p(s,9,100) in let s = p(s,10,109) in let s = p(s,11,105) in
  let s = p(s,12,110) in let s = p(s,13,10) in
  run_case(s, 35, 14, 1);

fn t36(s:ints) -> ints =
  let s = p(s,0,84) in let s = p(s,1,90) in let s = p(s,2,32) in let s = p(s,3,61) in let s = p(s,4,32) in let s = p(s,5,27) in
  let s = p(s,6,85) in let s = p(s,7,84) in let s = p(s,8,67) in let s = p(s,9,10) in
  run_case(s, 36, 10, 1);

fn t37(s:ints) -> ints =
  let s = p(s,0,78) in let s = p(s,1,79) in let s = p(s,2,84) in let s = p(s,3,69) in let s = p(s,4,83) in let s = p(s,5,32) in
  let s = p(s,6,61) in let s = p(s,7,32) in let s = p(s,8,111) in let s = p(s,9,107) in let s = p(s,10,127) in let s = p(s,11,10) in
  run_case(s, 37, 12, 1);

fn t38(s:ints) -> ints =
  let s = p(s,0,85) in let s = p(s,1,83) in let s = p(s,2,69) in let s = p(s,3,82) in let s = p(s,4,78) in let s = p(s,5,65) in
  let s = p(s,6,77) in let s = p(s,7,69) in let s = p(s,8,32) in let s = p(s,9,61) in let s = p(s,10,32) in let s = p(s,11,97) in
  let s = p(s,12,100) in let s = p(s,13,109) in let s = p(s,14,105) in let s = p(s,15,110) in let s = p(s,16,13) in let s = p(s,17,82) in
  let s = p(s,18,79) in let s = p(s,19,76) in let s = p(s,20,69) in let s = p(s,21,32) in let s = p(s,22,61) in let s = p(s,23,32) in
  let s = p(s,24,97) in let s = p(s,25,100) in let s = p(s,26,109) in let s = p(s,27,105) in let s = p(s,28,110) in let s = p(s,29,10) in
  run_case(s, 38, 30, 7);

fn t39(s:ints) -> ints =
  let s = p(s,0,85) in let s = p(s,1,83) in let s = p(s,2,69) in let s = p(s,3,82) in let s = p(s,4,78) in let s = p(s,5,65) in
  let s = p(s,6,77) in let s = p(s,7,69) in let s = p(s,8,32) in let s = p(s,9,61) in let s = p(s,10,32) in let s = p(s,11,97) in
  let s = p(s,12,100) in let s = p(s,13,109) in let s = p(s,14,105) in let s = p(s,15,110) in let s = p(s,16,13) in
  run_case(s, 39, 17, 7);

fn t40(s:ints) -> ints =
  run_case(s, 40, 0, 8);

fn t41(s:ints) -> ints =
  let s = p(s,0,35) in let s = p(s,1,32) in let s = p(s,2,99) in let s = p(s,3,111) in let s = p(s,4,109) in let s = p(s,5,109) in
  let s = p(s,6,101) in let s = p(s,7,110) in let s = p(s,8,116) in let s = p(s,9,32) in let s = p(s,10,111) in let s = p(s,11,110) in
  let s = p(s,12,108) in let s = p(s,13,121) in let s = p(s,14,10) in let s = p(s,15,91) in let s = p(s,16,117) in let s = p(s,17,115) in
  let s = p(s,18,101) in let s = p(s,19,114) in let s = p(s,20,95) in let s = p(s,21,105) in let s = p(s,22,110) in let s = p(s,23,102) in
  let s = p(s,24,111) in let s = p(s,25,93) in let s = p(s,26,10) in
  run_case(s, 41, 27, 8);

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
  wr(s, 7, 1397773651);

fn main(s:ints) -> ints =
  finish_main(iterate(sum_pass_step, 44, wr(run_all_d(run_all_c(run_all_b(run_all_a(s)))), 1, 0), 0));
