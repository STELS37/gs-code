// splunk_transforms_conf_hdr_pure_gs_gate.gs
// Pure-GS zero-libc ELF64 validator for Splunk transforms.conf extraction/routing headers.
// Allowlisted keys (12):
//  1  REGEX            (bit 1)
//  2  FORMAT           (bit 2)
//  3  DEST_KEY         (bit 4)
//  4  WRITE_META       (bit 8)
//  5  MV_ADD           (bit 16)
//  6  CLEAN_KEYS       (bit 32)
//  7  DEFAULT_VALUE    (bit 64)
//  8  LOOKAHEAD        (bit 128)
//  9  REPEAT_MATCH     (bit 256)
// 10  SOURCE_KEY       (bit 512)
// 11  DELIMS           (bit 1024)
// 12  FIELDS           (bit 2048)
// Magic header: 0x53505452 ("SPTR" = 1397773394)

fn rd(s:ints, i:int) -> int = ints_get(s, i, 0);
fn wr(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn is_key_char(c:int) -> int =
  ((c >= 97) && (c <= 122)) ? 1 :
  ((c >= 65) && (c <= 90)) ? 1 :
  ((c >= 48) && (c <= 57)) ? 1 :
  (c == 95) ? 1 : (c == 45) ? 1 : 0;

fn kb(s:ints, j:int) -> int = rd(s, 216 + j);

fn is_k1(s:ints, l:int) -> int =
  (l != 5) ? 0 : ((kb(s,0)==82)&&(kb(s,1)==69)&&(kb(s,2)==71)&&(kb(s,3)==69)&&(kb(s,4)==88)) ? 1 : 0;

fn is_k2(s:ints, l:int) -> int =
  (l != 6) ? 0 : ((kb(s,0)==70)&&(kb(s,1)==79)&&(kb(s,2)==82)&&(kb(s,3)==77)&&(kb(s,4)==65)&&(kb(s,5)==84)) ? 1 : 0;

fn is_k3(s:ints, l:int) -> int =
  (l != 8) ? 0 : ((kb(s,0)==68)&&(kb(s,1)==69)&&(kb(s,2)==83)&&(kb(s,3)==84)&&(kb(s,4)==95)&&(kb(s,5)==75)&&(kb(s,6)==69)&&(kb(s,7)==89)) ? 1 : 0;

fn is_k4(s:ints, l:int) -> int =
  (l != 10) ? 0 : ((kb(s,0)==87)&&(kb(s,1)==82)&&(kb(s,2)==73)&&(kb(s,3)==84)&&(kb(s,4)==69)&&(kb(s,5)==95)&&(kb(s,6)==77)&&(kb(s,7)==69)&&(kb(s,8)==84)&&(kb(s,9)==65)) ? 1 : 0;

fn is_k5(s:ints, l:int) -> int =
  (l != 6) ? 0 : ((kb(s,0)==77)&&(kb(s,1)==86)&&(kb(s,2)==95)&&(kb(s,3)==65)&&(kb(s,4)==68)&&(kb(s,5)==68)) ? 1 : 0;

fn is_k6(s:ints, l:int) -> int =
  (l != 10) ? 0 : ((kb(s,0)==67)&&(kb(s,1)==76)&&(kb(s,2)==69)&&(kb(s,3)==65)&&(kb(s,4)==78)&&(kb(s,5)==95)&&(kb(s,6)==75)&&(kb(s,7)==69)&&(kb(s,8)==89)&&(kb(s,9)==83)) ? 1 : 0;

fn is_k7(s:ints, l:int) -> int =
  (l != 13) ? 0 : ((kb(s,0)==68)&&(kb(s,1)==69)&&(kb(s,2)==70)&&(kb(s,3)==65)&&(kb(s,4)==85)&&(kb(s,5)==76)&&(kb(s,6)==84)&&(kb(s,7)==95)&&(kb(s,8)==86)&&(kb(s,9)==65)&&(kb(s,10)==76)&&(kb(s,11)==85)&&(kb(s,12)==69)) ? 1 : 0;

fn is_k8(s:ints, l:int) -> int =
  (l != 9) ? 0 : ((kb(s,0)==76)&&(kb(s,1)==79)&&(kb(s,2)==79)&&(kb(s,3)==75)&&(kb(s,4)==65)&&(kb(s,5)==72)&&(kb(s,6)==69)&&(kb(s,7)==65)&&(kb(s,8)==68)) ? 1 : 0;

fn is_k9(s:ints, l:int) -> int =
  (l != 12) ? 0 : ((kb(s,0)==82)&&(kb(s,1)==69)&&(kb(s,2)==80)&&(kb(s,3)==69)&&(kb(s,4)==65)&&(kb(s,5)==84)&&(kb(s,6)==95)&&(kb(s,7)==77)&&(kb(s,8)==65)&&(kb(s,9)==84)&&(kb(s,10)==67)&&(kb(s,11)==72)) ? 1 : 0;

fn is_k10(s:ints, l:int) -> int =
  (l != 10) ? 0 : ((kb(s,0)==83)&&(kb(s,1)==79)&&(kb(s,2)==85)&&(kb(s,3)==82)&&(kb(s,4)==67)&&(kb(s,5)==69)&&(kb(s,6)==95)&&(kb(s,7)==75)&&(kb(s,8)==69)&&(kb(s,9)==89)) ? 1 : 0;

fn is_k11(s:ints, l:int) -> int =
  (l != 6) ? 0 : ((kb(s,0)==68)&&(kb(s,1)==69)&&(kb(s,2)==76)&&(kb(s,3)==73)&&(kb(s,4)==77)&&(kb(s,5)==83)) ? 1 : 0;

fn is_k12(s:ints, l:int) -> int =
  (l != 6) ? 0 : ((kb(s,0)==70)&&(kb(s,1)==73)&&(kb(s,2)==69)&&(kb(s,3)==76)&&(kb(s,4)==68)&&(kb(s,5)==83)) ? 1 : 0;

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
  let s = p(s,0,82) in let s = p(s,1,69) in let s = p(s,2,71) in let s = p(s,3,69) in let s = p(s,4,88) in let s = p(s,5,32) in
  let s = p(s,6,61) in let s = p(s,7,32) in let s = p(s,8,94) in let s = p(s,9,117) in let s = p(s,10,115) in let s = p(s,11,101) in
  let s = p(s,12,114) in let s = p(s,13,61) in let s = p(s,14,40) in let s = p(s,15,92) in let s = p(s,16,119) in let s = p(s,17,43) in
  let s = p(s,18,41) in let s = p(s,19,10) in
  run_case(s, 0, 20, 0);

fn t1(s:ints) -> ints =
  let s = p(s,0,70) in let s = p(s,1,79) in let s = p(s,2,82) in let s = p(s,3,77) in let s = p(s,4,65) in let s = p(s,5,84) in
  let s = p(s,6,32) in let s = p(s,7,61) in let s = p(s,8,32) in let s = p(s,9,36) in let s = p(s,10,49) in let s = p(s,11,58) in
  let s = p(s,12,58) in let s = p(s,13,36) in let s = p(s,14,50) in let s = p(s,15,10) in
  run_case(s, 1, 16, 0);

fn t2(s:ints) -> ints =
  let s = p(s,0,68) in let s = p(s,1,69) in let s = p(s,2,83) in let s = p(s,3,84) in let s = p(s,4,95) in let s = p(s,5,75) in
  let s = p(s,6,69) in let s = p(s,7,89) in let s = p(s,8,32) in let s = p(s,9,61) in let s = p(s,10,32) in let s = p(s,11,113) in
  let s = p(s,12,117) in let s = p(s,13,101) in let s = p(s,14,117) in let s = p(s,15,101) in let s = p(s,16,10) in
  run_case(s, 2, 17, 0);

fn t3(s:ints) -> ints =
  let s = p(s,0,87) in let s = p(s,1,82) in let s = p(s,2,73) in let s = p(s,3,84) in let s = p(s,4,69) in let s = p(s,5,95) in
  let s = p(s,6,77) in let s = p(s,7,69) in let s = p(s,8,84) in let s = p(s,9,65) in let s = p(s,10,32) in let s = p(s,11,61) in
  let s = p(s,12,32) in let s = p(s,13,116) in let s = p(s,14,114) in let s = p(s,15,117) in let s = p(s,16,101) in let s = p(s,17,10) in
  run_case(s, 3, 18, 0);

fn t4(s:ints) -> ints =
  let s = p(s,0,77) in let s = p(s,1,86) in let s = p(s,2,95) in let s = p(s,3,65) in let s = p(s,4,68) in let s = p(s,5,68) in
  let s = p(s,6,32) in let s = p(s,7,61) in let s = p(s,8,32) in let s = p(s,9,102) in let s = p(s,10,97) in let s = p(s,11,108) in
  let s = p(s,12,115) in let s = p(s,13,101) in let s = p(s,14,10) in
  run_case(s, 4, 15, 0);

fn t5(s:ints) -> ints =
  let s = p(s,0,67) in let s = p(s,1,76) in let s = p(s,2,69) in let s = p(s,3,65) in let s = p(s,4,78) in let s = p(s,5,95) in
  let s = p(s,6,75) in let s = p(s,7,69) in let s = p(s,8,89) in let s = p(s,9,83) in let s = p(s,10,32) in let s = p(s,11,61) in
  let s = p(s,12,32) in let s = p(s,13,116) in let s = p(s,14,114) in let s = p(s,15,117) in let s = p(s,16,101) in let s = p(s,17,10) in
  run_case(s, 5, 18, 0);

fn t6(s:ints) -> ints =
  let s = p(s,0,68) in let s = p(s,1,69) in let s = p(s,2,70) in let s = p(s,3,65) in let s = p(s,4,85) in let s = p(s,5,76) in
  let s = p(s,6,84) in let s = p(s,7,95) in let s = p(s,8,86) in let s = p(s,9,65) in let s = p(s,10,76) in let s = p(s,11,85) in
  let s = p(s,12,69) in let s = p(s,13,32) in let s = p(s,14,61) in let s = p(s,15,32) in let s = p(s,16,117) in let s = p(s,17,110) in
  let s = p(s,18,107) in let s = p(s,19,110) in let s = p(s,20,111) in let s = p(s,21,119) in let s = p(s,22,110) in let s = p(s,23,10) in
  run_case(s, 6, 24, 0);

fn t7(s:ints) -> ints =
  let s = p(s,0,76) in let s = p(s,1,79) in let s = p(s,2,79) in let s = p(s,3,75) in let s = p(s,4,65) in let s = p(s,5,72) in
  let s = p(s,6,69) in let s = p(s,7,65) in let s = p(s,8,68) in let s = p(s,9,32) in let s = p(s,10,61) in let s = p(s,11,32) in
  let s = p(s,12,52) in let s = p(s,13,48) in let s = p(s,14,57) in let s = p(s,15,54) in let s = p(s,16,10) in
  run_case(s, 7, 17, 0);

fn t8(s:ints) -> ints =
  let s = p(s,0,82) in let s = p(s,1,69) in let s = p(s,2,80) in let s = p(s,3,69) in let s = p(s,4,65) in let s = p(s,5,84) in
  let s = p(s,6,95) in let s = p(s,7,77) in let s = p(s,8,65) in let s = p(s,9,84) in let s = p(s,10,67) in let s = p(s,11,72) in
  let s = p(s,12,32) in let s = p(s,13,61) in let s = p(s,14,32) in let s = p(s,15,102) in let s = p(s,16,97) in let s = p(s,17,108) in
  let s = p(s,18,115) in let s = p(s,19,101) in let s = p(s,20,10) in
  run_case(s, 8, 21, 0);

fn t9(s:ints) -> ints =
  let s = p(s,0,83) in let s = p(s,1,79) in let s = p(s,2,85) in let s = p(s,3,82) in let s = p(s,4,67) in let s = p(s,5,69) in
  let s = p(s,6,95) in let s = p(s,7,75) in let s = p(s,8,69) in let s = p(s,9,89) in let s = p(s,10,32) in let s = p(s,11,61) in
  let s = p(s,12,32) in let s = p(s,13,95) in let s = p(s,14,114) in let s = p(s,15,97) in let s = p(s,16,119) in let s = p(s,17,10) in
  run_case(s, 9, 18, 0);

fn t10(s:ints) -> ints =
  let s = p(s,0,68) in let s = p(s,1,69) in let s = p(s,2,76) in let s = p(s,3,73) in let s = p(s,4,77) in let s = p(s,5,83) in
  let s = p(s,6,32) in let s = p(s,7,61) in let s = p(s,8,32) in let s = p(s,9,34) in let s = p(s,10,44) in let s = p(s,11,34) in
  let s = p(s,12,10) in
  run_case(s, 10, 13, 0);

fn t11(s:ints) -> ints =
  let s = p(s,0,70) in let s = p(s,1,73) in let s = p(s,2,69) in let s = p(s,3,76) in let s = p(s,4,68) in let s = p(s,5,83) in
  let s = p(s,6,32) in let s = p(s,7,61) in let s = p(s,8,32) in let s = p(s,9,116) in let s = p(s,10,115) in let s = p(s,11,44) in
  let s = p(s,12,104) in let s = p(s,13,111) in let s = p(s,14,115) in let s = p(s,15,116) in let s = p(s,16,44) in let s = p(s,17,109) in
  let s = p(s,18,115) in let s = p(s,19,103) in let s = p(s,20,10) in
  run_case(s, 11, 21, 0);

fn t12(s:ints) -> ints =
  let s = p(s,0,91) in let s = p(s,1,101) in let s = p(s,2,120) in let s = p(s,3,116) in let s = p(s,4,114) in let s = p(s,5,97) in
  let s = p(s,6,99) in let s = p(s,7,116) in let s = p(s,8,95) in let s = p(s,9,107) in let s = p(s,10,118) in let s = p(s,11,93) in
  let s = p(s,12,10) in let s = p(s,13,82) in let s = p(s,14,69) in let s = p(s,15,71) in let s = p(s,16,69) in let s = p(s,17,88) in
  let s = p(s,18,32) in let s = p(s,19,61) in let s = p(s,20,32) in let s = p(s,21,40) in let s = p(s,22,92) in let s = p(s,23,119) in
  let s = p(s,24,43) in let s = p(s,25,41) in let s = p(s,26,61) in let s = p(s,27,40) in let s = p(s,28,92) in let s = p(s,29,119) in
  let s = p(s,30,43) in let s = p(s,31,41) in let s = p(s,32,10) in let s = p(s,33,70) in let s = p(s,34,79) in let s = p(s,35,82) in
  let s = p(s,36,77) in let s = p(s,37,65) in let s = p(s,38,84) in let s = p(s,39,32) in let s = p(s,40,61) in let s = p(s,41,32) in
  let s = p(s,42,36) in let s = p(s,43,49) in let s = p(s,44,58) in let s = p(s,45,58) in let s = p(s,46,36) in let s = p(s,47,50) in
  let s = p(s,48,10) in
  run_case(s, 12, 49, 0);

fn t13(s:ints) -> ints =
  let s = p(s,0,91) in let s = p(s,1,114) in let s = p(s,2,111) in let s = p(s,3,117) in let s = p(s,4,116) in let s = p(s,5,101) in
  let s = p(s,6,95) in let s = p(s,7,110) in let s = p(s,8,117) in let s = p(s,9,108) in let s = p(s,10,108) in let s = p(s,11,93) in
  let s = p(s,12,13) in let s = p(s,13,10) in let s = p(s,14,82) in let s = p(s,15,69) in let s = p(s,16,71) in let s = p(s,17,69) in
  let s = p(s,18,88) in let s = p(s,19,32) in let s = p(s,20,61) in let s = p(s,21,32) in let s = p(s,22,68) in let s = p(s,23,69) in
  let s = p(s,24,66) in let s = p(s,25,85) in let s = p(s,26,71) in let s = p(s,27,13) in let s = p(s,28,10) in let s = p(s,29,68) in
  let s = p(s,30,69) in let s = p(s,31,83) in let s = p(s,32,84) in let s = p(s,33,95) in let s = p(s,34,75) in let s = p(s,35,69) in
  let s = p(s,36,89) in let s = p(s,37,32) in let s = p(s,38,61) in let s = p(s,39,32) in let s = p(s,40,113) in let s = p(s,41,117) in
  let s = p(s,42,101) in let s = p(s,43,117) in let s = p(s,44,101) in let s = p(s,45,13) in let s = p(s,46,10) in let s = p(s,47,70) in
  let s = p(s,48,79) in let s = p(s,49,82) in let s = p(s,50,77) in let s = p(s,51,65) in let s = p(s,52,84) in let s = p(s,53,32) in
  let s = p(s,54,61) in let s = p(s,55,32) in let s = p(s,56,110) in let s = p(s,57,117) in let s = p(s,58,108) in let s = p(s,59,108) in
  let s = p(s,60,81) in let s = p(s,61,117) in let s = p(s,62,101) in let s = p(s,63,117) in let s = p(s,64,101) in let s = p(s,65,13) in
  let s = p(s,66,10) in
  run_case(s, 13, 67, 0);

fn t14(s:ints) -> ints =
  let s = p(s,0,35) in let s = p(s,1,32) in let s = p(s,2,104) in let s = p(s,3,97) in let s = p(s,4,115) in let s = p(s,5,104) in
  let s = p(s,6,32) in let s = p(s,7,99) in let s = p(s,8,111) in let s = p(s,9,109) in let s = p(s,10,109) in let s = p(s,11,101) in
  let s = p(s,12,110) in let s = p(s,13,116) in let s = p(s,14,10) in let s = p(s,15,82) in let s = p(s,16,69) in let s = p(s,17,71) in
  let s = p(s,18,69) in let s = p(s,19,88) in let s = p(s,20,32) in let s = p(s,21,61) in let s = p(s,22,32) in let s = p(s,23,102) in
  let s = p(s,24,111) in let s = p(s,25,111) in let s = p(s,26,10) in
  run_case(s, 14, 27, 0);

fn t15(s:ints) -> ints =
  let s = p(s,0,59) in let s = p(s,1,32) in let s = p(s,2,115) in let s = p(s,3,101) in let s = p(s,4,109) in let s = p(s,5,105) in
  let s = p(s,6,32) in let s = p(s,7,99) in let s = p(s,8,111) in let s = p(s,9,109) in let s = p(s,10,109) in let s = p(s,11,101) in
  let s = p(s,12,110) in let s = p(s,13,116) in let s = p(s,14,10) in let s = p(s,15,83) in let s = p(s,16,79) in let s = p(s,17,85) in
  let s = p(s,18,82) in let s = p(s,19,67) in let s = p(s,20,69) in let s = p(s,21,95) in let s = p(s,22,75) in let s = p(s,23,69) in
  let s = p(s,24,89) in let s = p(s,25,32) in let s = p(s,26,61) in let s = p(s,27,32) in let s = p(s,28,95) in let s = p(s,29,114) in
  let s = p(s,30,97) in let s = p(s,31,119) in let s = p(s,32,10) in
  run_case(s, 15, 33, 0);

fn t16(s:ints) -> ints =
  let s = p(s,0,68) in let s = p(s,1,69) in let s = p(s,2,76) in let s = p(s,3,73) in let s = p(s,4,77) in let s = p(s,5,83) in
  let s = p(s,6,32) in let s = p(s,7,61) in let s = p(s,8,32) in let s = p(s,9,34) in let s = p(s,10,59) in let s = p(s,11,34) in
  let s = p(s,12,32) in let s = p(s,13,59) in let s = p(s,14,32) in let s = p(s,15,105) in let s = p(s,16,110) in let s = p(s,17,108) in
  let s = p(s,18,105) in let s = p(s,19,110) in let s = p(s,20,101) in let s = p(s,21,10) in let s = p(s,22,70) in let s = p(s,23,73) in
  let s = p(s,24,69) in let s = p(s,25,76) in let s = p(s,26,68) in let s = p(s,27,83) in let s = p(s,28,32) in let s = p(s,29,61) in
  let s = p(s,30,32) in let s = p(s,31,97) in let s = p(s,32,44) in let s = p(s,33,98) in let s = p(s,34,10) in
  run_case(s, 16, 35, 0);

fn t17(s:ints) -> ints =
  let s = p(s,0,32) in let s = p(s,1,32) in let s = p(s,2,87) in let s = p(s,3,82) in let s = p(s,4,73) in let s = p(s,5,84) in
  let s = p(s,6,69) in let s = p(s,7,95) in let s = p(s,8,77) in let s = p(s,9,69) in let s = p(s,10,84) in let s = p(s,11,65) in
  let s = p(s,12,32) in let s = p(s,13,32) in let s = p(s,14,32) in let s = p(s,15,61) in let s = p(s,16,32) in let s = p(s,17,32) in
  let s = p(s,18,32) in let s = p(s,19,116) in let s = p(s,20,114) in let s = p(s,21,117) in let s = p(s,22,101) in let s = p(s,23,10) in
  run_case(s, 17, 24, 0);

fn t18(s:ints) -> ints =
  let s = p(s,0,76) in let s = p(s,1,79) in let s = p(s,2,79) in let s = p(s,3,75) in let s = p(s,4,65) in let s = p(s,5,72) in
  let s = p(s,6,69) in let s = p(s,7,65) in let s = p(s,8,68) in let s = p(s,9,61) in let s = p(s,10,56) in let s = p(s,11,49) in
  let s = p(s,12,57) in let s = p(s,13,50) in let s = p(s,14,10) in let s = p(s,15,82) in let s = p(s,16,69) in let s = p(s,17,80) in
  let s = p(s,18,69) in let s = p(s,19,65) in let s = p(s,20,84) in let s = p(s,21,95) in let s = p(s,22,77) in let s = p(s,23,65) in
  let s = p(s,24,84) in let s = p(s,25,67) in let s = p(s,26,72) in let s = p(s,27,61) in let s = p(s,28,116) in let s = p(s,29,114) in
  let s = p(s,30,117) in let s = p(s,31,101) in let s = p(s,32,10) in
  run_case(s, 18, 33, 0);

fn t19(s:ints) -> ints =
  let s = p(s,0,68) in let s = p(s,1,69) in let s = p(s,2,70) in let s = p(s,3,65) in let s = p(s,4,85) in let s = p(s,5,76) in
  let s = p(s,6,84) in let s = p(s,7,95) in let s = p(s,8,86) in let s = p(s,9,65) in let s = p(s,10,76) in let s = p(s,11,85) in
  let s = p(s,12,69) in let s = p(s,13,32) in let s = p(s,14,61) in let s = p(s,15,32) in let s = p(s,16,110) in let s = p(s,17,111) in
  let s = p(s,18,110) in let s = p(s,19,101) in
  run_case(s, 19, 20, 0);

fn t20(s:ints) -> ints =
  let s = p(s,0,91) in let s = p(s,1,99) in let s = p(s,2,115) in let s = p(s,3,118) in let s = p(s,4,95) in let s = p(s,5,112) in
  let s = p(s,6,97) in let s = p(s,7,114) in let s = p(s,8,115) in let s = p(s,9,101) in let s = p(s,10,93) in let s = p(s,11,10) in
  let s = p(s,12,68) in let s = p(s,13,69) in let s = p(s,14,76) in let s = p(s,15,73) in let s = p(s,16,77) in let s = p(s,17,83) in
  let s = p(s,18,32) in let s = p(s,19,61) in let s = p(s,20,32) in let s = p(s,21,34) in let s = p(s,22,44) in let s = p(s,23,34) in
  let s = p(s,24,10) in let s = p(s,25,70) in let s = p(s,26,73) in let s = p(s,27,69) in let s = p(s,28,76) in let s = p(s,29,68) in
  let s = p(s,30,83) in let s = p(s,31,32) in let s = p(s,32,61) in let s = p(s,33,32) in let s = p(s,34,116) in let s = p(s,35,115) in
  let s = p(s,36,44) in let s = p(s,37,115) in let s = p(s,38,114) in let s = p(s,39,99) in let s = p(s,40,44) in let s = p(s,41,100) in
  let s = p(s,42,115) in let s = p(s,43,116) in let s = p(s,44,10) in let s = p(s,45,67) in let s = p(s,46,76) in let s = p(s,47,69) in
  let s = p(s,48,65) in let s = p(s,49,78) in let s = p(s,50,95) in let s = p(s,51,75) in let s = p(s,52,69) in let s = p(s,53,89) in
  let s = p(s,54,83) in let s = p(s,55,32) in let s = p(s,56,61) in let s = p(s,57,32) in let s = p(s,58,116) in let s = p(s,59,114) in
  let s = p(s,60,117) in let s = p(s,61,101) in let s = p(s,62,10) in let s = p(s,63,77) in let s = p(s,64,86) in let s = p(s,65,95) in
  let s = p(s,66,65) in let s = p(s,67,68) in let s = p(s,68,68) in let s = p(s,69,32) in let s = p(s,70,61) in let s = p(s,71,32) in
  let s = p(s,72,102) in let s = p(s,73,97) in let s = p(s,74,108) in let s = p(s,75,115) in let s = p(s,76,101) in let s = p(s,77,10) in
  run_case(s, 20, 78, 0);

fn t21(s:ints) -> ints =
  let s = p(s,0,91) in let s = p(s,1,97) in let s = p(s,2,108) in let s = p(s,3,108) in let s = p(s,4,95) in let s = p(s,5,107) in
  let s = p(s,6,101) in let s = p(s,7,121) in let s = p(s,8,115) in let s = p(s,9,93) in let s = p(s,10,13) in let s = p(s,11,10) in
  let s = p(s,12,82) in let s = p(s,13,69) in let s = p(s,14,71) in let s = p(s,15,69) in let s = p(s,16,88) in let s = p(s,17,61) in
  let s = p(s,18,97) in let s = p(s,19,13) in let s = p(s,20,10) in let s = p(s,21,70) in let s = p(s,22,79) in let s = p(s,23,82) in
  let s = p(s,24,77) in let s = p(s,25,65) in let s = p(s,26,84) in let s = p(s,27,61) in let s = p(s,28,98) in let s = p(s,29,13) in
  let s = p(s,30,10) in let s = p(s,31,68) in let s = p(s,32,69) in let s = p(s,33,83) in let s = p(s,34,84) in let s = p(s,35,95) in
  let s = p(s,36,75) in let s = p(s,37,69) in let s = p(s,38,89) in let s = p(s,39,61) in let s = p(s,40,99) in let s = p(s,41,13) in
  let s = p(s,42,10) in let s = p(s,43,87) in let s = p(s,44,82) in let s = p(s,45,73) in let s = p(s,46,84) in let s = p(s,47,69) in
  let s = p(s,48,95) in let s = p(s,49,77) in let s = p(s,50,69) in let s = p(s,51,84) in let s = p(s,52,65) in let s = p(s,53,61) in
  let s = p(s,54,49) in let s = p(s,55,13) in let s = p(s,56,10) in let s = p(s,57,77) in let s = p(s,58,86) in let s = p(s,59,95) in
  let s = p(s,60,65) in let s = p(s,61,68) in let s = p(s,62,68) in let s = p(s,63,61) in let s = p(s,64,48) in let s = p(s,65,13) in
  let s = p(s,66,10) in let s = p(s,67,67) in let s = p(s,68,76) in let s = p(s,69,69) in let s = p(s,70,65) in let s = p(s,71,78) in
  let s = p(s,72,95) in let s = p(s,73,75) in let s = p(s,74,69) in let s = p(s,75,89) in let s = p(s,76,83) in let s = p(s,77,61) in
  let s = p(s,78,49) in let s = p(s,79,13) in let s = p(s,80,10) in let s = p(s,81,68) in let s = p(s,82,69) in let s = p(s,83,70) in
  let s = p(s,84,65) in let s = p(s,85,85) in let s = p(s,86,76) in let s = p(s,87,84) in let s = p(s,88,95) in let s = p(s,89,86) in
  let s = p(s,90,65) in let s = p(s,91,76) in let s = p(s,92,85) in let s = p(s,93,69) in let s = p(s,94,61) in let s = p(s,95,100) in
  let s = p(s,96,13) in let s = p(s,97,10) in let s = p(s,98,76) in let s = p(s,99,79) in let s = p(s,100,79) in let s = p(s,101,75) in
  let s = p(s,102,65) in let s = p(s,103,72) in let s = p(s,104,69) in let s = p(s,105,65) in let s = p(s,106,68) in let s = p(s,107,61) in
  let s = p(s,108,49) in let s = p(s,109,50) in let s = p(s,110,56) in let s = p(s,111,13) in let s = p(s,112,10) in let s = p(s,113,82) in
  let s = p(s,114,69) in let s = p(s,115,80) in let s = p(s,116,69) in let s = p(s,117,65) in let s = p(s,118,84) in let s = p(s,119,95) in
  let s = p(s,120,77) in let s = p(s,121,65) in let s = p(s,122,84) in let s = p(s,123,67) in let s = p(s,124,72) in let s = p(s,125,61) in
  let s = p(s,126,49) in let s = p(s,127,13) in let s = p(s,128,10) in let s = p(s,129,83) in let s = p(s,130,79) in let s = p(s,131,85) in
  let s = p(s,132,82) in let s = p(s,133,67) in let s = p(s,134,69) in let s = p(s,135,95) in let s = p(s,136,75) in let s = p(s,137,69) in
  let s = p(s,138,89) in let s = p(s,139,61) in let s = p(s,140,95) in let s = p(s,141,114) in let s = p(s,142,97) in let s = p(s,143,119) in
  let s = p(s,144,13) in let s = p(s,145,10) in let s = p(s,146,68) in let s = p(s,147,69) in let s = p(s,148,76) in let s = p(s,149,73) in
  let s = p(s,150,77) in let s = p(s,151,83) in let s = p(s,152,61) in let s = p(s,153,44) in let s = p(s,154,13) in let s = p(s,155,10) in
  let s = p(s,156,70) in let s = p(s,157,73) in let s = p(s,158,69) in let s = p(s,159,76) in let s = p(s,160,68) in let s = p(s,161,83) in
  let s = p(s,162,61) in let s = p(s,163,120) in let s = p(s,164,13) in let s = p(s,165,10) in
  run_case(s, 21, 166, 0);

fn t22(s:ints) -> ints =
  let s = p(s,0,91) in let s = p(s,1,109) in let s = p(s,2,97) in let s = p(s,3,115) in let s = p(s,4,107) in let s = p(s,5,95) in
  let s = p(s,6,115) in let s = p(s,7,115) in let s = p(s,8,110) in let s = p(s,9,93) in let s = p(s,10,10) in let s = p(s,11,35) in
  let s = p(s,12,32) in let s = p(s,13,104) in let s = p(s,14,105) in let s = p(s,15,100) in let s = p(s,16,101) in let s = p(s,17,32) in
  let s = p(s,18,115) in let s = p(s,19,115) in let s = p(s,20,110) in let s = p(s,21,10) in let s = p(s,22,82) in let s = p(s,23,69) in
  let s = p(s,24,71) in let s = p(s,25,69) in let s = p(s,26,88) in let s = p(s,27,32) in let s = p(s,28,61) in let s = p(s,29,32) in
  let s = p(s,30,92) in let s = p(s,31,100) in let s = p(s,32,123) in let s = p(s,33,51) in let s = p(s,34,125) in let s = p(s,35,45) in
  let s = p(s,36,92) in let s = p(s,37,100) in let s = p(s,38,123) in let s = p(s,39,50) in let s = p(s,40,125) in let s = p(s,41,45) in
  let s = p(s,42,92) in let s = p(s,43,100) in let s = p(s,44,123) in let s = p(s,45,52) in let s = p(s,46,125) in let s = p(s,47,10) in
  let s = p(s,48,70) in let s = p(s,49,79) in let s = p(s,50,82) in let s = p(s,51,77) in let s = p(s,52,65) in let s = p(s,53,84) in
  let s = p(s,54,32) in let s = p(s,55,61) in let s = p(s,56,32) in let s = p(s,57,88) in let s = p(s,58,88) in let s = p(s,59,88) in
  let s = p(s,60,45) in let s = p(s,61,88) in let s = p(s,62,88) in let s = p(s,63,45) in let s = p(s,64,88) in let s = p(s,65,88) in
  let s = p(s,66,88) in let s = p(s,67,88) in let s = p(s,68,10) in let s = p(s,69,68) in let s = p(s,70,69) in let s = p(s,71,83) in
  let s = p(s,72,84) in let s = p(s,73,95) in let s = p(s,74,75) in let s = p(s,75,69) in let s = p(s,76,89) in let s = p(s,77,32) in
  let s = p(s,78,61) in let s = p(s,79,32) in let s = p(s,80,95) in let s = p(s,81,114) in let s = p(s,82,97) in let s = p(s,83,119) in
  let s = p(s,84,10) in
  run_case(s, 22, 85, 0);

fn t23(s:ints) -> ints =
  let s = p(s,0,114) in let s = p(s,1,101) in let s = p(s,2,103) in let s = p(s,3,101) in let s = p(s,4,120) in let s = p(s,5,32) in
  let s = p(s,6,61) in let s = p(s,7,32) in let s = p(s,8,102) in let s = p(s,9,111) in let s = p(s,10,111) in let s = p(s,11,10) in
  run_case(s, 23, 12, 5);

fn t24(s:ints) -> ints =
  let s = p(s,0,85) in let s = p(s,1,78) in let s = p(s,2,75) in let s = p(s,3,78) in let s = p(s,4,79) in let s = p(s,5,87) in
  let s = p(s,6,78) in let s = p(s,7,95) in let s = p(s,8,75) in let s = p(s,9,69) in let s = p(s,10,89) in let s = p(s,11,32) in
  let s = p(s,12,61) in let s = p(s,13,32) in let s = p(s,14,49) in let s = p(s,15,10) in
  run_case(s, 24, 16, 5);

fn t25(s:ints) -> ints =
  let s = p(s,0,70) in let s = p(s,1,79) in let s = p(s,2,82) in let s = p(s,3,77) in let s = p(s,4,65) in let s = p(s,5,84) in
  let s = p(s,6,95) in let s = p(s,7,69) in let s = p(s,8,88) in let s = p(s,9,84) in let s = p(s,10,82) in let s = p(s,11,65) in
  let s = p(s,12,32) in let s = p(s,13,61) in let s = p(s,14,32) in let s = p(s,15,120) in let s = p(s,16,10) in
  run_case(s, 25, 17, 5);

fn t26(s:ints) -> ints =
  let s = p(s,0,82) in let s = p(s,1,69) in let s = p(s,2,71) in let s = p(s,3,32) in let s = p(s,4,61) in let s = p(s,5,32) in
  let s = p(s,6,120) in let s = p(s,7,10) in
  run_case(s, 26, 8, 5);

fn t27(s:ints) -> ints =
  let s = p(s,0,82) in let s = p(s,1,69) in let s = p(s,2,71) in let s = p(s,3,69) in let s = p(s,4,88) in let s = p(s,5,32) in
  let s = p(s,6,61) in let s = p(s,7,32) in let s = p(s,8,97) in let s = p(s,9,10) in let s = p(s,10,82) in let s = p(s,11,69) in
  let s = p(s,12,71) in let s = p(s,13,69) in let s = p(s,14,88) in let s = p(s,15,32) in let s = p(s,16,61) in let s = p(s,17,32) in
  let s = p(s,18,98) in let s = p(s,19,10) in
  run_case(s, 27, 20, 6);

fn t28(s:ints) -> ints =
  let s = p(s,0,70) in let s = p(s,1,79) in let s = p(s,2,82) in let s = p(s,3,77) in let s = p(s,4,65) in let s = p(s,5,84) in
  let s = p(s,6,32) in let s = p(s,7,61) in let s = p(s,8,32) in let s = p(s,9,97) in let s = p(s,10,10) in let s = p(s,11,68) in
  let s = p(s,12,69) in let s = p(s,13,83) in let s = p(s,14,84) in let s = p(s,15,95) in let s = p(s,16,75) in let s = p(s,17,69) in
  let s = p(s,18,89) in let s = p(s,19,32) in let s = p(s,20,61) in let s = p(s,21,32) in let s = p(s,22,98) in let s = p(s,23,10) in
  let s = p(s,24,70) in let s = p(s,25,79) in let s = p(s,26,82) in let s = p(s,27,77) in let s = p(s,28,65) in let s = p(s,29,84) in
  let s = p(s,30,32) in let s = p(s,31,61) in let s = p(s,32,32) in let s = p(s,33,99) in let s = p(s,34,10) in
  run_case(s, 28, 35, 6);

fn t29(s:ints) -> ints =
  let s = p(s,0,68) in let s = p(s,1,69) in let s = p(s,2,76) in let s = p(s,3,73) in let s = p(s,4,77) in let s = p(s,5,83) in
  let s = p(s,6,32) in let s = p(s,7,61) in let s = p(s,8,32) in let s = p(s,9,44) in let s = p(s,10,10) in let s = p(s,11,68) in
  let s = p(s,12,69) in let s = p(s,13,76) in let s = p(s,14,73) in let s = p(s,15,77) in let s = p(s,16,83) in let s = p(s,17,32) in
  let s = p(s,18,61) in let s = p(s,19,32) in let s = p(s,20,59) in let s = p(s,21,10) in
  run_case(s, 29, 22, 6);

fn t30(s:ints) -> ints =
  let s = p(s,0,76) in let s = p(s,1,79) in let s = p(s,2,79) in let s = p(s,3,75) in let s = p(s,4,65) in let s = p(s,5,72) in
  let s = p(s,6,69) in let s = p(s,7,65) in let s = p(s,8,68) in let s = p(s,9,32) in let s = p(s,10,61) in let s = p(s,11,32) in
  let s = p(s,12,49) in let s = p(s,13,48) in let s = p(s,14,13) in let s = p(s,15,10) in let s = p(s,16,70) in let s = p(s,17,73) in
  let s = p(s,18,69) in let s = p(s,19,76) in let s = p(s,20,68) in let s = p(s,21,83) in let s = p(s,22,32) in let s = p(s,23,61) in
  let s = p(s,24,32) in let s = p(s,25,97) in let s = p(s,26,13) in let s = p(s,27,10) in let s = p(s,28,76) in let s = p(s,29,79) in
  let s = p(s,30,79) in let s = p(s,31,75) in let s = p(s,32,65) in let s = p(s,33,72) in let s = p(s,34,69) in let s = p(s,35,65) in
  let s = p(s,36,68) in let s = p(s,37,32) in let s = p(s,38,61) in let s = p(s,39,32) in let s = p(s,40,50) in let s = p(s,41,48) in
  let s = p(s,42,13) in let s = p(s,43,10) in
  run_case(s, 30, 44, 6);

fn t31(s:ints) -> ints =
  let s = p(s,0,83) in let s = p(s,1,79) in let s = p(s,2,85) in let s = p(s,3,82) in let s = p(s,4,67) in let s = p(s,5,69) in
  let s = p(s,6,95) in let s = p(s,7,75) in let s = p(s,8,69) in let s = p(s,9,89) in let s = p(s,10,32) in let s = p(s,11,61) in
  let s = p(s,12,32) in let s = p(s,13,120) in let s = p(s,14,10) in let s = p(s,15,83) in let s = p(s,16,79) in let s = p(s,17,85) in
  let s = p(s,18,82) in let s = p(s,19,67) in let s = p(s,20,69) in let s = p(s,21,95) in let s = p(s,22,75) in let s = p(s,23,69) in
  let s = p(s,24,89) in let s = p(s,25,32) in let s = p(s,26,61) in let s = p(s,27,32) in let s = p(s,28,121) in let s = p(s,29,10) in
  run_case(s, 31, 30, 6);

fn t32(s:ints) -> ints =
  let s = p(s,0,9) in let s = p(s,1,82) in let s = p(s,2,69) in let s = p(s,3,71) in let s = p(s,4,69) in let s = p(s,5,88) in
  let s = p(s,6,32) in let s = p(s,7,61) in let s = p(s,8,32) in let s = p(s,9,97) in let s = p(s,10,10) in
  run_case(s, 32, 11, 2);

fn t33(s:ints) -> ints =
  let s = p(s,0,70) in let s = p(s,1,79) in let s = p(s,2,82) in let s = p(s,3,77) in let s = p(s,4,65) in let s = p(s,5,84) in
  let s = p(s,6,32) in let s = p(s,7,61) in let s = p(s,8,9) in let s = p(s,9,36) in let s = p(s,10,49) in let s = p(s,11,10) in
  run_case(s, 33, 12, 2);

fn t34(s:ints) -> ints =
  let s = p(s,0,82) in let s = p(s,1,69) in let s = p(s,2,71) in let s = p(s,3,69) in let s = p(s,4,88) in let s = p(s,5,32) in
  let s = p(s,6,61) in let s = p(s,7,32) in let s = p(s,8,97) in let s = p(s,9,1) in let s = p(s,10,10) in
  run_case(s, 34, 11, 1);

fn t35(s:ints) -> ints =
  let s = p(s,0,70) in let s = p(s,1,79) in let s = p(s,2,82) in let s = p(s,3,77) in let s = p(s,4,65) in let s = p(s,5,84) in
  let s = p(s,6,32) in let s = p(s,7,61) in let s = p(s,8,32) in let s = p(s,9,7) in let s = p(s,10,120) in let s = p(s,11,10) in
  run_case(s, 35, 12, 1);

fn t36(s:ints) -> ints =
  let s = p(s,0,68) in let s = p(s,1,69) in let s = p(s,2,83) in let s = p(s,3,84) in let s = p(s,4,95) in let s = p(s,5,75) in
  let s = p(s,6,69) in let s = p(s,7,89) in let s = p(s,8,32) in let s = p(s,9,61) in let s = p(s,10,32) in let s = p(s,11,27) in
  let s = p(s,12,120) in let s = p(s,13,10) in
  run_case(s, 36, 14, 1);

fn t37(s:ints) -> ints =
  let s = p(s,0,70) in let s = p(s,1,73) in let s = p(s,2,69) in let s = p(s,3,76) in let s = p(s,4,68) in let s = p(s,5,83) in
  let s = p(s,6,32) in let s = p(s,7,61) in let s = p(s,8,32) in let s = p(s,9,97) in let s = p(s,10,127) in let s = p(s,11,10) in
  run_case(s, 37, 12, 1);

fn t38(s:ints) -> ints =
  let s = p(s,0,82) in let s = p(s,1,69) in let s = p(s,2,71) in let s = p(s,3,69) in let s = p(s,4,88) in let s = p(s,5,32) in
  let s = p(s,6,61) in let s = p(s,7,32) in let s = p(s,8,97) in let s = p(s,9,13) in let s = p(s,10,70) in let s = p(s,11,79) in
  let s = p(s,12,82) in let s = p(s,13,77) in let s = p(s,14,65) in let s = p(s,15,84) in let s = p(s,16,32) in let s = p(s,17,61) in
  let s = p(s,18,32) in let s = p(s,19,98) in let s = p(s,20,10) in
  run_case(s, 38, 21, 7);

fn t39(s:ints) -> ints =
  let s = p(s,0,82) in let s = p(s,1,69) in let s = p(s,2,71) in let s = p(s,3,69) in let s = p(s,4,88) in let s = p(s,5,32) in
  let s = p(s,6,61) in let s = p(s,7,32) in let s = p(s,8,97) in let s = p(s,9,13) in
  run_case(s, 39, 10, 7);

fn t40(s:ints) -> ints =
  run_case(s, 40, 0, 8);

fn t41(s:ints) -> ints =
  let s = p(s,0,35) in let s = p(s,1,32) in let s = p(s,2,99) in let s = p(s,3,111) in let s = p(s,4,109) in let s = p(s,5,109) in
  let s = p(s,6,101) in let s = p(s,7,110) in let s = p(s,8,116) in let s = p(s,9,32) in let s = p(s,10,111) in let s = p(s,11,110) in
  let s = p(s,12,108) in let s = p(s,13,121) in let s = p(s,14,10) in let s = p(s,15,91) in let s = p(s,16,114) in let s = p(s,17,111) in
  let s = p(s,18,117) in let s = p(s,19,116) in let s = p(s,20,101) in let s = p(s,21,95) in let s = p(s,22,110) in let s = p(s,23,117) in
  let s = p(s,24,108) in let s = p(s,25,108) in let s = p(s,26,93) in let s = p(s,27,10) in
  run_case(s, 41, 28, 8);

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
  wr(s, 7, 1397773394);

fn main(s:ints) -> ints =
  finish_main(iterate(sum_pass_step, 44, wr(run_all_d(run_all_c(run_all_b(run_all_a(s)))), 1, 0), 0));
