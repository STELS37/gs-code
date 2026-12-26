// splunk_fields_conf_hdr_pure_gs_gate.gs
// Pure-GS zero-libc ELF64 validator for Splunk fields.conf headers.
// Allowlisted keys (12):
//   1  INDEXED              (bit 1)
//   2  INDEXED_VALUE        (bit 2)
//   3  TOKENIZER            (bit 4)
//   4  MAX_LEN              (bit 8)
//   5  WRITE_META           (bit 16)
//   6  FORMAT               (bit 32)
//   7  SOURCE_KEY           (bit 64)
//   8  REGEX                (bit 128)
//   9  LOOKAHEAD            (bit 256)
//  10  CLEAN_KEYS           (bit 512)
//  11  MV_ADD               (bit 1024)
//  12  REPEAT_MATCH         (bit 2048)
// Magic header: 0x53504644 ("SPFD" = 1397769796)

fn rd(s:ints, i:int) -> int = ints_get(s, i, 0);
fn wr(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn is_key_char(c:int) -> int =
  ((c >= 97) && (c <= 122)) ? 1 :
  ((c >= 65) && (c <= 90)) ? 1 :
  ((c >= 48) && (c <= 57)) ? 1 :
  (c == 95) ? 1 : (c == 45) ? 1 : (c == 46) ? 1 : 0;

fn kb(s:ints, j:int) -> int = rd(s, 216 + j);

fn is_k1(s:ints, l:int) -> int =
  (l != 7) ? 0 : ((kb(s,0)==73)&&(kb(s,1)==78)&&(kb(s,2)==68)&&(kb(s,3)==69)&&(kb(s,4)==88)&&(kb(s,5)==69)&&(kb(s,6)==68)) ? 1 : 0;

fn is_k2(s:ints, l:int) -> int =
  (l != 13) ? 0 : ((kb(s,0)==73)&&(kb(s,1)==78)&&(kb(s,2)==68)&&(kb(s,3)==69)&&(kb(s,4)==88)&&(kb(s,5)==69)&&(kb(s,6)==68)&&(kb(s,7)==95)&&(kb(s,8)==86)&&(kb(s,9)==65)&&(kb(s,10)==76)&&(kb(s,11)==85)&&(kb(s,12)==69)) ? 1 : 0;

fn is_k3(s:ints, l:int) -> int =
  (l != 9) ? 0 : ((kb(s,0)==84)&&(kb(s,1)==79)&&(kb(s,2)==75)&&(kb(s,3)==69)&&(kb(s,4)==78)&&(kb(s,5)==73)&&(kb(s,6)==90)&&(kb(s,7)==69)&&(kb(s,8)==82)) ? 1 : 0;

fn is_k4(s:ints, l:int) -> int =
  (l != 7) ? 0 : ((kb(s,0)==77)&&(kb(s,1)==65)&&(kb(s,2)==88)&&(kb(s,3)==95)&&(kb(s,4)==76)&&(kb(s,5)==69)&&(kb(s,6)==78)) ? 1 : 0;

fn is_k5(s:ints, l:int) -> int =
  (l != 10) ? 0 : ((kb(s,0)==87)&&(kb(s,1)==82)&&(kb(s,2)==73)&&(kb(s,3)==84)&&(kb(s,4)==69)&&(kb(s,5)==95)&&(kb(s,6)==77)&&(kb(s,7)==69)&&(kb(s,8)==84)&&(kb(s,9)==65)) ? 1 : 0;

fn is_k6(s:ints, l:int) -> int =
  (l != 6) ? 0 : ((kb(s,0)==70)&&(kb(s,1)==79)&&(kb(s,2)==82)&&(kb(s,3)==77)&&(kb(s,4)==65)&&(kb(s,5)==84)) ? 1 : 0;

fn is_k7(s:ints, l:int) -> int =
  (l != 10) ? 0 : ((kb(s,0)==83)&&(kb(s,1)==79)&&(kb(s,2)==85)&&(kb(s,3)==82)&&(kb(s,4)==67)&&(kb(s,5)==69)&&(kb(s,6)==95)&&(kb(s,7)==75)&&(kb(s,8)==69)&&(kb(s,9)==89)) ? 1 : 0;

fn is_k8(s:ints, l:int) -> int =
  (l != 5) ? 0 : ((kb(s,0)==82)&&(kb(s,1)==69)&&(kb(s,2)==71)&&(kb(s,3)==69)&&(kb(s,4)==88)) ? 1 : 0;

fn is_k9(s:ints, l:int) -> int =
  (l != 9) ? 0 : ((kb(s,0)==76)&&(kb(s,1)==79)&&(kb(s,2)==79)&&(kb(s,3)==75)&&(kb(s,4)==65)&&(kb(s,5)==72)&&(kb(s,6)==69)&&(kb(s,7)==65)&&(kb(s,8)==68)) ? 1 : 0;

fn is_k10(s:ints, l:int) -> int =
  (l != 10) ? 0 : ((kb(s,0)==67)&&(kb(s,1)==76)&&(kb(s,2)==69)&&(kb(s,3)==65)&&(kb(s,4)==78)&&(kb(s,5)==95)&&(kb(s,6)==75)&&(kb(s,7)==69)&&(kb(s,8)==89)&&(kb(s,9)==83)) ? 1 : 0;

fn is_k11(s:ints, l:int) -> int =
  (l != 6) ? 0 : ((kb(s,0)==77)&&(kb(s,1)==86)&&(kb(s,2)==95)&&(kb(s,3)==65)&&(kb(s,4)==68)&&(kb(s,5)==68)) ? 1 : 0;

fn is_k12(s:ints, l:int) -> int =
  (l != 12) ? 0 : ((kb(s,0)==82)&&(kb(s,1)==69)&&(kb(s,2)==80)&&(kb(s,3)==69)&&(kb(s,4)==65)&&(kb(s,5)==84)&&(kb(s,6)==95)&&(kb(s,7)==77)&&(kb(s,8)==65)&&(kb(s,9)==84)&&(kb(s,10)==67)&&(kb(s,11)==72)) ? 1 : 0;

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
  let s = p(s,0,73) in let s = p(s,1,78) in let s = p(s,2,68) in let s = p(s,3,69) in let s = p(s,4,88) in let s = p(s,5,69) in
  let s = p(s,6,68) in let s = p(s,7,32) in let s = p(s,8,61) in let s = p(s,9,32) in let s = p(s,10,116) in let s = p(s,11,114) in
  let s = p(s,12,117) in let s = p(s,13,101) in let s = p(s,14,10) in
  run_case(s, 0, 15, 0);

fn t1(s:ints) -> ints =
  let s = p(s,0,73) in let s = p(s,1,78) in let s = p(s,2,68) in let s = p(s,3,69) in let s = p(s,4,88) in let s = p(s,5,69) in
  let s = p(s,6,68) in let s = p(s,7,95) in let s = p(s,8,86) in let s = p(s,9,65) in let s = p(s,10,76) in let s = p(s,11,85) in
  let s = p(s,12,69) in let s = p(s,13,32) in let s = p(s,14,61) in let s = p(s,15,32) in let s = p(s,16,102) in let s = p(s,17,97) in
  let s = p(s,18,108) in let s = p(s,19,115) in let s = p(s,20,101) in let s = p(s,21,10) in
  run_case(s, 1, 22, 0);

fn t2(s:ints) -> ints =
  let s = p(s,0,84) in let s = p(s,1,79) in let s = p(s,2,75) in let s = p(s,3,69) in let s = p(s,4,78) in let s = p(s,5,73) in
  let s = p(s,6,90) in let s = p(s,7,69) in let s = p(s,8,82) in let s = p(s,9,32) in let s = p(s,10,61) in let s = p(s,11,32) in
  let s = p(s,12,40) in let s = p(s,13,92) in let s = p(s,14,119) in let s = p(s,15,43) in let s = p(s,16,41) in let s = p(s,17,10) in
  run_case(s, 2, 18, 0);

fn t3(s:ints) -> ints =
  let s = p(s,0,77) in let s = p(s,1,65) in let s = p(s,2,88) in let s = p(s,3,95) in let s = p(s,4,76) in let s = p(s,5,69) in
  let s = p(s,6,78) in let s = p(s,7,32) in let s = p(s,8,61) in let s = p(s,9,32) in let s = p(s,10,50) in let s = p(s,11,53) in
  let s = p(s,12,54) in let s = p(s,13,10) in
  run_case(s, 3, 14, 0);

fn t4(s:ints) -> ints =
  let s = p(s,0,87) in let s = p(s,1,82) in let s = p(s,2,73) in let s = p(s,3,84) in let s = p(s,4,69) in let s = p(s,5,95) in
  let s = p(s,6,77) in let s = p(s,7,69) in let s = p(s,8,84) in let s = p(s,9,65) in let s = p(s,10,32) in let s = p(s,11,61) in
  let s = p(s,12,32) in let s = p(s,13,116) in let s = p(s,14,114) in let s = p(s,15,117) in let s = p(s,16,101) in let s = p(s,17,10) in
  run_case(s, 4, 18, 0);

fn t5(s:ints) -> ints =
  let s = p(s,0,70) in let s = p(s,1,79) in let s = p(s,2,82) in let s = p(s,3,77) in let s = p(s,4,65) in let s = p(s,5,84) in
  let s = p(s,6,32) in let s = p(s,7,61) in let s = p(s,8,32) in let s = p(s,9,107) in let s = p(s,10,101) in let s = p(s,11,121) in
  let s = p(s,12,58) in let s = p(s,13,58) in let s = p(s,14,36) in let s = p(s,15,49) in let s = p(s,16,10) in
  run_case(s, 5, 17, 0);

fn t6(s:ints) -> ints =
  let s = p(s,0,83) in let s = p(s,1,79) in let s = p(s,2,85) in let s = p(s,3,82) in let s = p(s,4,67) in let s = p(s,5,69) in
  let s = p(s,6,95) in let s = p(s,7,75) in let s = p(s,8,69) in let s = p(s,9,89) in let s = p(s,10,32) in let s = p(s,11,61) in
  let s = p(s,12,32) in let s = p(s,13,95) in let s = p(s,14,114) in let s = p(s,15,97) in let s = p(s,16,119) in let s = p(s,17,10) in
  run_case(s, 6, 18, 0);

fn t7(s:ints) -> ints =
  let s = p(s,0,82) in let s = p(s,1,69) in let s = p(s,2,71) in let s = p(s,3,69) in let s = p(s,4,88) in let s = p(s,5,32) in
  let s = p(s,6,61) in let s = p(s,7,32) in let s = p(s,8,40) in let s = p(s,9,92) in let s = p(s,10,100) in let s = p(s,11,43) in
  let s = p(s,12,41) in let s = p(s,13,10) in
  run_case(s, 7, 14, 0);

fn t8(s:ints) -> ints =
  let s = p(s,0,76) in let s = p(s,1,79) in let s = p(s,2,79) in let s = p(s,3,75) in let s = p(s,4,65) in let s = p(s,5,72) in
  let s = p(s,6,69) in let s = p(s,7,65) in let s = p(s,8,68) in let s = p(s,9,32) in let s = p(s,10,61) in let s = p(s,11,32) in
  let s = p(s,12,52) in let s = p(s,13,48) in let s = p(s,14,57) in let s = p(s,15,54) in let s = p(s,16,10) in
  run_case(s, 8, 17, 0);

fn t9(s:ints) -> ints =
  let s = p(s,0,67) in let s = p(s,1,76) in let s = p(s,2,69) in let s = p(s,3,65) in let s = p(s,4,78) in let s = p(s,5,95) in
  let s = p(s,6,75) in let s = p(s,7,69) in let s = p(s,8,89) in let s = p(s,9,83) in let s = p(s,10,32) in let s = p(s,11,61) in
  let s = p(s,12,32) in let s = p(s,13,116) in let s = p(s,14,114) in let s = p(s,15,117) in let s = p(s,16,101) in let s = p(s,17,10) in
  run_case(s, 9, 18, 0);

fn t10(s:ints) -> ints =
  let s = p(s,0,77) in let s = p(s,1,86) in let s = p(s,2,95) in let s = p(s,3,65) in let s = p(s,4,68) in let s = p(s,5,68) in
  let s = p(s,6,32) in let s = p(s,7,61) in let s = p(s,8,32) in let s = p(s,9,116) in let s = p(s,10,114) in let s = p(s,11,117) in
  let s = p(s,12,101) in let s = p(s,13,10) in
  run_case(s, 10, 14, 0);

fn t11(s:ints) -> ints =
  let s = p(s,0,82) in let s = p(s,1,69) in let s = p(s,2,80) in let s = p(s,3,69) in let s = p(s,4,65) in let s = p(s,5,84) in
  let s = p(s,6,95) in let s = p(s,7,77) in let s = p(s,8,65) in let s = p(s,9,84) in let s = p(s,10,67) in let s = p(s,11,72) in
  let s = p(s,12,32) in let s = p(s,13,61) in let s = p(s,14,32) in let s = p(s,15,102) in let s = p(s,16,97) in let s = p(s,17,108) in
  let s = p(s,18,115) in let s = p(s,19,101) in let s = p(s,20,10) in
  run_case(s, 11, 21, 0);

fn t12(s:ints) -> ints =
  let s = p(s,0,91) in let s = p(s,1,115) in let s = p(s,2,114) in let s = p(s,3,99) in let s = p(s,4,95) in let s = p(s,5,105) in
  let s = p(s,6,112) in let s = p(s,7,93) in let s = p(s,8,10) in let s = p(s,9,73) in let s = p(s,10,78) in let s = p(s,11,68) in
  let s = p(s,12,69) in let s = p(s,13,88) in let s = p(s,14,69) in let s = p(s,15,68) in let s = p(s,16,32) in let s = p(s,17,61) in
  let s = p(s,18,32) in let s = p(s,19,116) in let s = p(s,20,114) in let s = p(s,21,117) in let s = p(s,22,101) in let s = p(s,23,10) in
  run_case(s, 12, 24, 0);

fn t13(s:ints) -> ints =
  let s = p(s,0,91) in let s = p(s,1,117) in let s = p(s,2,115) in let s = p(s,3,101) in let s = p(s,4,114) in let s = p(s,5,95) in
  let s = p(s,6,97) in let s = p(s,7,103) in let s = p(s,8,101) in let s = p(s,9,110) in let s = p(s,10,116) in let s = p(s,11,93) in
  let s = p(s,12,10) in let s = p(s,13,84) in let s = p(s,14,79) in let s = p(s,15,75) in let s = p(s,16,69) in let s = p(s,17,78) in
  let s = p(s,18,73) in let s = p(s,19,90) in let s = p(s,20,69) in let s = p(s,21,82) in let s = p(s,22,32) in let s = p(s,23,61) in
  let s = p(s,24,32) in let s = p(s,25,40) in let s = p(s,26,92) in let s = p(s,27,83) in let s = p(s,28,43) in let s = p(s,29,41) in
  let s = p(s,30,10) in let s = p(s,31,77) in let s = p(s,32,65) in let s = p(s,33,88) in let s = p(s,34,95) in let s = p(s,35,76) in
  let s = p(s,36,69) in let s = p(s,37,78) in let s = p(s,38,32) in let s = p(s,39,61) in let s = p(s,40,32) in let s = p(s,41,53) in
  let s = p(s,42,49) in let s = p(s,43,50) in let s = p(s,44,10) in
  run_case(s, 13, 45, 0);

fn t14(s:ints) -> ints =
  let s = p(s,0,91) in let s = p(s,1,115) in let s = p(s,2,101) in let s = p(s,3,115) in let s = p(s,4,115) in let s = p(s,5,105) in
  let s = p(s,6,111) in let s = p(s,7,110) in let s = p(s,8,95) in let s = p(s,9,105) in let s = p(s,10,100) in let s = p(s,11,93) in
  let s = p(s,12,10) in let s = p(s,13,83) in let s = p(s,14,79) in let s = p(s,15,85) in let s = p(s,16,82) in let s = p(s,17,67) in
  let s = p(s,18,69) in let s = p(s,19,95) in let s = p(s,20,75) in let s = p(s,21,69) in let s = p(s,22,89) in let s = p(s,23,32) in
  let s = p(s,24,61) in let s = p(s,25,32) in let s = p(s,26,95) in let s = p(s,27,114) in let s = p(s,28,97) in let s = p(s,29,119) in
  let s = p(s,30,10) in let s = p(s,31,87) in let s = p(s,32,82) in let s = p(s,33,73) in let s = p(s,34,84) in let s = p(s,35,69) in
  let s = p(s,36,95) in let s = p(s,37,77) in let s = p(s,38,69) in let s = p(s,39,84) in let s = p(s,40,65) in let s = p(s,41,32) in
  let s = p(s,42,61) in let s = p(s,43,32) in let s = p(s,44,116) in let s = p(s,45,114) in let s = p(s,46,117) in let s = p(s,47,101) in
  let s = p(s,48,10) in
  run_case(s, 14, 49, 0);

fn t15(s:ints) -> ints =
  let s = p(s,0,91) in let s = p(s,1,116) in let s = p(s,2,97) in let s = p(s,3,103) in let s = p(s,4,95) in let s = p(s,5,102) in
  let s = p(s,6,105) in let s = p(s,7,101) in let s = p(s,8,108) in let s = p(s,9,100) in let s = p(s,10,93) in let s = p(s,11,10) in
  let s = p(s,12,77) in let s = p(s,13,86) in let s = p(s,14,95) in let s = p(s,15,65) in let s = p(s,16,68) in let s = p(s,17,68) in
  let s = p(s,18,32) in let s = p(s,19,61) in let s = p(s,20,32) in let s = p(s,21,116) in let s = p(s,22,114) in let s = p(s,23,117) in
  let s = p(s,24,101) in let s = p(s,25,10) in let s = p(s,26,67) in let s = p(s,27,76) in let s = p(s,28,69) in let s = p(s,29,65) in
  let s = p(s,30,78) in let s = p(s,31,95) in let s = p(s,32,75) in let s = p(s,33,69) in let s = p(s,34,89) in let s = p(s,35,83) in
  let s = p(s,36,32) in let s = p(s,37,61) in let s = p(s,38,32) in let s = p(s,39,102) in let s = p(s,40,97) in let s = p(s,41,108) in
  let s = p(s,42,115) in let s = p(s,43,101) in let s = p(s,44,10) in
  run_case(s, 15, 45, 0);

fn t16(s:ints) -> ints =
  let s = p(s,0,35) in let s = p(s,1,32) in let s = p(s,2,102) in let s = p(s,3,105) in let s = p(s,4,101) in let s = p(s,5,108) in
  let s = p(s,6,100) in let s = p(s,7,115) in let s = p(s,8,46) in let s = p(s,9,99) in let s = p(s,10,111) in let s = p(s,11,110) in
  let s = p(s,12,102) in let s = p(s,13,10) in let s = p(s,14,73) in let s = p(s,15,78) in let s = p(s,16,68) in let s = p(s,17,69) in
  let s = p(s,18,88) in let s = p(s,19,69) in let s = p(s,20,68) in let s = p(s,21,32) in let s = p(s,22,61) in let s = p(s,23,32) in
  let s = p(s,24,116) in let s = p(s,25,114) in let s = p(s,26,117) in let s = p(s,27,101) in let s = p(s,28,10) in
  run_case(s, 16, 29, 0);

fn t17(s:ints) -> ints =
  let s = p(s,0,59) in let s = p(s,1,32) in let s = p(s,2,115) in let s = p(s,3,101) in let s = p(s,4,109) in let s = p(s,5,105) in
  let s = p(s,6,99) in let s = p(s,7,111) in let s = p(s,8,108) in let s = p(s,9,111) in let s = p(s,10,110) in let s = p(s,11,32) in
  let s = p(s,12,99) in let s = p(s,13,111) in let s = p(s,14,109) in let s = p(s,15,109) in let s = p(s,16,101) in let s = p(s,17,110) in
  let s = p(s,18,116) in let s = p(s,19,10) in let s = p(s,20,77) in let s = p(s,21,65) in let s = p(s,22,88) in let s = p(s,23,95) in
  let s = p(s,24,76) in let s = p(s,25,69) in let s = p(s,26,78) in let s = p(s,27,32) in let s = p(s,28,61) in let s = p(s,29,32) in
  let s = p(s,30,54) in let s = p(s,31,52) in let s = p(s,32,10) in
  run_case(s, 17, 33, 0);

fn t18(s:ints) -> ints =
  let s = p(s,0,10) in let s = p(s,1,35) in let s = p(s,2,32) in let s = p(s,3,99) in let s = p(s,4,49) in let s = p(s,5,10) in
  let s = p(s,6,59) in let s = p(s,7,32) in let s = p(s,8,99) in let s = p(s,9,50) in let s = p(s,10,10) in let s = p(s,11,91) in
  let s = p(s,12,114) in let s = p(s,13,101) in let s = p(s,14,113) in let s = p(s,15,95) in let s = p(s,16,105) in let s = p(s,17,100) in
  let s = p(s,18,93) in let s = p(s,19,10) in let s = p(s,20,70) in let s = p(s,21,79) in let s = p(s,22,82) in let s = p(s,23,77) in
  let s = p(s,24,65) in let s = p(s,25,84) in let s = p(s,26,32) in let s = p(s,27,61) in let s = p(s,28,32) in let s = p(s,29,105) in
  let s = p(s,30,100) in let s = p(s,31,58) in let s = p(s,32,58) in let s = p(s,33,36) in let s = p(s,34,49) in let s = p(s,35,10) in
  run_case(s, 18, 36, 0);

fn t19(s:ints) -> ints =
  let s = p(s,0,91) in let s = p(s,1,116) in let s = p(s,2,114) in let s = p(s,3,97) in let s = p(s,4,99) in let s = p(s,5,101) in
  let s = p(s,6,95) in let s = p(s,7,105) in let s = p(s,8,100) in let s = p(s,9,93) in let s = p(s,10,13) in let s = p(s,11,10) in
  let s = p(s,12,73) in let s = p(s,13,78) in let s = p(s,14,68) in let s = p(s,15,69) in let s = p(s,16,88) in let s = p(s,17,69) in
  let s = p(s,18,68) in let s = p(s,19,32) in let s = p(s,20,61) in let s = p(s,21,32) in let s = p(s,22,116) in let s = p(s,23,114) in
  let s = p(s,24,117) in let s = p(s,25,101) in let s = p(s,26,13) in let s = p(s,27,10) in let s = p(s,28,77) in let s = p(s,29,65) in
  let s = p(s,30,88) in let s = p(s,31,95) in let s = p(s,32,76) in let s = p(s,33,69) in let s = p(s,34,78) in let s = p(s,35,32) in
  let s = p(s,36,61) in let s = p(s,37,32) in let s = p(s,38,49) in let s = p(s,39,50) in let s = p(s,40,56) in let s = p(s,41,13) in
  let s = p(s,42,10) in
  run_case(s, 19, 43, 0);

fn t20(s:ints) -> ints =
  let s = p(s,0,82) in let s = p(s,1,69) in let s = p(s,2,71) in let s = p(s,3,69) in let s = p(s,4,88) in let s = p(s,5,32) in
  let s = p(s,6,61) in let s = p(s,7,32) in let s = p(s,8,91) in let s = p(s,9,97) in let s = p(s,10,45) in let s = p(s,11,122) in
  let s = p(s,12,93) in let s = p(s,13,43) in let s = p(s,14,13) in let s = p(s,15,10) in let s = p(s,16,76) in let s = p(s,17,79) in
  let s = p(s,18,79) in let s = p(s,19,75) in let s = p(s,20,65) in let s = p(s,21,72) in let s = p(s,22,69) in let s = p(s,23,65) in
  let s = p(s,24,68) in let s = p(s,25,32) in let s = p(s,26,61) in let s = p(s,27,32) in let s = p(s,28,49) in let s = p(s,29,48) in
  let s = p(s,30,50) in let s = p(s,31,52) in let s = p(s,32,13) in let s = p(s,33,10) in
  run_case(s, 20, 34, 0);

fn t21(s:ints) -> ints =
  let s = p(s,0,73) in let s = p(s,1,78) in let s = p(s,2,68) in let s = p(s,3,69) in let s = p(s,4,88) in let s = p(s,5,69) in
  let s = p(s,6,68) in let s = p(s,7,32) in let s = p(s,8,61) in let s = p(s,9,32) in let s = p(s,10,116) in let s = p(s,11,114) in
  let s = p(s,12,117) in let s = p(s,13,101) in let s = p(s,14,10) in let s = p(s,15,73) in let s = p(s,16,78) in let s = p(s,17,68) in
  let s = p(s,18,69) in let s = p(s,19,88) in let s = p(s,20,69) in let s = p(s,21,68) in let s = p(s,22,95) in let s = p(s,23,86) in
  let s = p(s,24,65) in let s = p(s,25,76) in let s = p(s,26,85) in let s = p(s,27,69) in let s = p(s,28,32) in let s = p(s,29,61) in
  let s = p(s,30,32) in let s = p(s,31,116) in let s = p(s,32,114) in let s = p(s,33,117) in let s = p(s,34,101) in let s = p(s,35,10) in
  let s = p(s,36,84) in let s = p(s,37,79) in let s = p(s,38,75) in let s = p(s,39,69) in let s = p(s,40,78) in let s = p(s,41,73) in
  let s = p(s,42,90) in let s = p(s,43,69) in let s = p(s,44,82) in let s = p(s,45,32) in let s = p(s,46,61) in let s = p(s,47,32) in
  let s = p(s,48,40) in let s = p(s,49,92) in let s = p(s,50,119) in let s = p(s,51,43) in let s = p(s,52,41) in let s = p(s,53,10) in
  let s = p(s,54,77) in let s = p(s,55,65) in let s = p(s,56,88) in let s = p(s,57,95) in let s = p(s,58,76) in let s = p(s,59,69) in
  let s = p(s,60,78) in let s = p(s,61,32) in let s = p(s,62,61) in let s = p(s,63,32) in let s = p(s,64,49) in let s = p(s,65,50) in
  let s = p(s,66,56) in let s = p(s,67,10) in let s = p(s,68,87) in let s = p(s,69,82) in let s = p(s,70,73) in let s = p(s,71,84) in
  let s = p(s,72,69) in let s = p(s,73,95) in let s = p(s,74,77) in let s = p(s,75,69) in let s = p(s,76,84) in let s = p(s,77,65) in
  let s = p(s,78,32) in let s = p(s,79,61) in let s = p(s,80,32) in let s = p(s,81,49) in let s = p(s,82,10) in let s = p(s,83,70) in
  let s = p(s,84,79) in let s = p(s,85,82) in let s = p(s,86,77) in let s = p(s,87,65) in let s = p(s,88,84) in let s = p(s,89,32) in
  let s = p(s,90,61) in let s = p(s,91,32) in let s = p(s,92,107) in let s = p(s,93,58) in let s = p(s,94,58) in let s = p(s,95,36) in
  let s = p(s,96,49) in let s = p(s,97,10) in
  run_case(s, 21, 98, 0);

fn t22(s:ints) -> ints =
  let s = p(s,0,83) in let s = p(s,1,79) in let s = p(s,2,85) in let s = p(s,3,82) in let s = p(s,4,67) in let s = p(s,5,69) in
  let s = p(s,6,95) in let s = p(s,7,75) in let s = p(s,8,69) in let s = p(s,9,89) in let s = p(s,10,32) in let s = p(s,11,61) in
  let s = p(s,12,32) in let s = p(s,13,95) in let s = p(s,14,114) in let s = p(s,15,97) in let s = p(s,16,119) in let s = p(s,17,10) in
  let s = p(s,18,82) in let s = p(s,19,69) in let s = p(s,20,71) in let s = p(s,21,69) in let s = p(s,22,88) in let s = p(s,23,32) in
  let s = p(s,24,61) in let s = p(s,25,32) in let s = p(s,26,102) in let s = p(s,27,111) in let s = p(s,28,111) in let s = p(s,29,10) in
  let s = p(s,30,76) in let s = p(s,31,79) in let s = p(s,32,79) in let s = p(s,33,75) in let s = p(s,34,65) in let s = p(s,35,72) in
  let s = p(s,36,69) in let s = p(s,37,65) in let s = p(s,38,68) in let s = p(s,39,32) in let s = p(s,40,61) in let s = p(s,41,32) in
  let s = p(s,42,53) in let s = p(s,43,49) in let s = p(s,44,50) in let s = p(s,45,10) in let s = p(s,46,67) in let s = p(s,47,76) in
  let s = p(s,48,69) in let s = p(s,49,65) in let s = p(s,50,78) in let s = p(s,51,95) in let s = p(s,52,75) in let s = p(s,53,69) in
  let s = p(s,54,89) in let s = p(s,55,83) in let s = p(s,56,32) in let s = p(s,57,61) in let s = p(s,58,32) in let s = p(s,59,49) in
  let s = p(s,60,10) in let s = p(s,61,77) in let s = p(s,62,86) in let s = p(s,63,95) in let s = p(s,64,65) in let s = p(s,65,68) in
  let s = p(s,66,68) in let s = p(s,67,32) in let s = p(s,68,61) in let s = p(s,69,32) in let s = p(s,70,48) in let s = p(s,71,10) in
  let s = p(s,72,82) in let s = p(s,73,69) in let s = p(s,74,80) in let s = p(s,75,69) in let s = p(s,76,65) in let s = p(s,77,84) in
  let s = p(s,78,95) in let s = p(s,79,77) in let s = p(s,80,65) in let s = p(s,81,84) in let s = p(s,82,67) in let s = p(s,83,72) in
  let s = p(s,84,32) in let s = p(s,85,61) in let s = p(s,86,32) in let s = p(s,87,48) in let s = p(s,88,10) in
  run_case(s, 22, 89, 0);

fn t23(s:ints) -> ints =
  let s = p(s,0,73) in let s = p(s,1,78) in let s = p(s,2,68) in let s = p(s,3,69) in let s = p(s,4,88) in let s = p(s,5,69) in
  let s = p(s,6,68) in let s = p(s,7,32) in let s = p(s,8,32) in let s = p(s,9,32) in let s = p(s,10,61) in let s = p(s,11,32) in
  let s = p(s,12,102) in let s = p(s,13,97) in let s = p(s,14,108) in let s = p(s,15,115) in let s = p(s,16,101) in
  run_case(s, 23, 17, 0);

fn t24(s:ints) -> ints =
  let s = p(s,0,117) in let s = p(s,1,110) in let s = p(s,2,107) in let s = p(s,3,110) in let s = p(s,4,111) in let s = p(s,5,119) in
  let s = p(s,6,110) in let s = p(s,7,75) in let s = p(s,8,101) in let s = p(s,9,121) in let s = p(s,10,32) in let s = p(s,11,61) in
  let s = p(s,12,32) in let s = p(s,13,49) in let s = p(s,14,10) in
  run_case(s, 24, 15, 5);

fn t25(s:ints) -> ints =
  let s = p(s,0,105) in let s = p(s,1,110) in let s = p(s,2,100) in let s = p(s,3,101) in let s = p(s,4,120) in let s = p(s,5,101) in
  let s = p(s,6,100) in let s = p(s,7,32) in let s = p(s,8,61) in let s = p(s,9,32) in let s = p(s,10,116) in let s = p(s,11,114) in
  let s = p(s,12,117) in let s = p(s,13,101) in let s = p(s,14,10) in
  run_case(s, 25, 15, 5);

fn t26(s:ints) -> ints =
  let s = p(s,0,114) in let s = p(s,1,101) in let s = p(s,2,103) in let s = p(s,3,101) in let s = p(s,4,120) in let s = p(s,5,32) in
  let s = p(s,6,61) in let s = p(s,7,32) in let s = p(s,8,97) in let s = p(s,9,98) in let s = p(s,10,99) in let s = p(s,11,10) in
  run_case(s, 26, 12, 5);

fn t27(s:ints) -> ints =
  let s = p(s,0,77) in let s = p(s,1,65) in let s = p(s,2,88) in let s = p(s,3,95) in let s = p(s,4,76) in let s = p(s,5,69) in
  let s = p(s,6,78) in let s = p(s,7,71) in let s = p(s,8,84) in let s = p(s,9,72) in let s = p(s,10,32) in let s = p(s,11,61) in
  let s = p(s,12,32) in let s = p(s,13,49) in let s = p(s,14,48) in let s = p(s,15,10) in
  run_case(s, 27, 16, 5);

fn t28(s:ints) -> ints =
  let s = p(s,0,70) in let s = p(s,1,79) in let s = p(s,2,82) in let s = p(s,3,77) in let s = p(s,4,65) in let s = p(s,5,84) in
  let s = p(s,6,84) in let s = p(s,7,69) in let s = p(s,8,82) in let s = p(s,9,32) in let s = p(s,10,61) in let s = p(s,11,32) in
  let s = p(s,12,120) in let s = p(s,13,10) in
  run_case(s, 28, 14, 5);

fn t29(s:ints) -> ints =
  let s = p(s,0,73) in let s = p(s,1,78) in let s = p(s,2,68) in let s = p(s,3,69) in let s = p(s,4,88) in let s = p(s,5,69) in
  let s = p(s,6,68) in let s = p(s,7,32) in let s = p(s,8,61) in let s = p(s,9,32) in let s = p(s,10,116) in let s = p(s,11,114) in
  let s = p(s,12,117) in let s = p(s,13,101) in let s = p(s,14,10) in let s = p(s,15,73) in let s = p(s,16,78) in let s = p(s,17,68) in
  let s = p(s,18,69) in let s = p(s,19,88) in let s = p(s,20,69) in let s = p(s,21,68) in let s = p(s,22,32) in let s = p(s,23,61) in
  let s = p(s,24,32) in let s = p(s,25,102) in let s = p(s,26,97) in let s = p(s,27,108) in let s = p(s,28,115) in let s = p(s,29,101) in
  let s = p(s,30,10) in
  run_case(s, 29, 31, 6);

fn t30(s:ints) -> ints =
  let s = p(s,0,77) in let s = p(s,1,65) in let s = p(s,2,88) in let s = p(s,3,95) in let s = p(s,4,76) in let s = p(s,5,69) in
  let s = p(s,6,78) in let s = p(s,7,32) in let s = p(s,8,61) in let s = p(s,9,32) in let s = p(s,10,49) in let s = p(s,11,48) in
  let s = p(s,12,13) in let s = p(s,13,10) in let s = p(s,14,77) in let s = p(s,15,86) in let s = p(s,16,95) in let s = p(s,17,65) in
  let s = p(s,18,68) in let s = p(s,19,68) in let s = p(s,20,32) in let s = p(s,21,61) in let s = p(s,22,32) in let s = p(s,23,49) in
  let s = p(s,24,13) in let s = p(s,25,10) in let s = p(s,26,77) in let s = p(s,27,65) in let s = p(s,28,88) in let s = p(s,29,95) in
  let s = p(s,30,76) in let s = p(s,31,69) in let s = p(s,32,78) in let s = p(s,33,32) in let s = p(s,34,61) in let s = p(s,35,32) in
  let s = p(s,36,50) in let s = p(s,37,48) in let s = p(s,38,13) in let s = p(s,39,10) in
  run_case(s, 30, 40, 6);

fn t31(s:ints) -> ints =
  let s = p(s,0,82) in let s = p(s,1,69) in let s = p(s,2,71) in let s = p(s,3,69) in let s = p(s,4,88) in let s = p(s,5,32) in
  let s = p(s,6,61) in let s = p(s,7,32) in let s = p(s,8,97) in let s = p(s,9,10) in let s = p(s,10,82) in let s = p(s,11,69) in
  let s = p(s,12,71) in let s = p(s,13,69) in let s = p(s,14,88) in let s = p(s,15,32) in let s = p(s,16,61) in let s = p(s,17,32) in
  let s = p(s,18,98) in let s = p(s,19,10) in
  run_case(s, 31, 20, 6);

fn t32(s:ints) -> ints =
  let s = p(s,0,9) in let s = p(s,1,73) in let s = p(s,2,78) in let s = p(s,3,68) in let s = p(s,4,69) in let s = p(s,5,88) in
  let s = p(s,6,69) in let s = p(s,7,68) in let s = p(s,8,32) in let s = p(s,9,61) in let s = p(s,10,32) in let s = p(s,11,116) in
  let s = p(s,12,114) in let s = p(s,13,117) in let s = p(s,14,101) in let s = p(s,15,10) in
  run_case(s, 32, 16, 2);

fn t33(s:ints) -> ints =
  let s = p(s,0,77) in let s = p(s,1,65) in let s = p(s,2,88) in let s = p(s,3,95) in let s = p(s,4,76) in let s = p(s,5,69) in
  let s = p(s,6,78) in let s = p(s,7,32) in let s = p(s,8,61) in let s = p(s,9,9) in let s = p(s,10,54) in let s = p(s,11,52) in
  let s = p(s,12,10) in
  run_case(s, 33, 13, 2);

fn t34(s:ints) -> ints =
  let s = p(s,0,73) in let s = p(s,1,78) in let s = p(s,2,68) in let s = p(s,3,69) in let s = p(s,4,88) in let s = p(s,5,69) in
  let s = p(s,6,68) in let s = p(s,7,32) in let s = p(s,8,61) in let s = p(s,9,32) in let s = p(s,10,116) in let s = p(s,11,114) in
  let s = p(s,12,117) in let s = p(s,13,101) in let s = p(s,14,1) in let s = p(s,15,10) in
  run_case(s, 34, 16, 1);

fn t35(s:ints) -> ints =
  let s = p(s,0,70) in let s = p(s,1,79) in let s = p(s,2,82) in let s = p(s,3,77) in let s = p(s,4,65) in let s = p(s,5,84) in
  let s = p(s,6,32) in let s = p(s,7,61) in let s = p(s,8,32) in let s = p(s,9,7) in let s = p(s,10,120) in let s = p(s,11,10) in
  run_case(s, 35, 12, 1);

fn t36(s:ints) -> ints =
  let s = p(s,0,82) in let s = p(s,1,69) in let s = p(s,2,71) in let s = p(s,3,69) in let s = p(s,4,88) in let s = p(s,5,32) in
  let s = p(s,6,61) in let s = p(s,7,32) in let s = p(s,8,27) in let s = p(s,9,97) in let s = p(s,10,10) in
  run_case(s, 36, 11, 1);

fn t37(s:ints) -> ints =
  let s = p(s,0,77) in let s = p(s,1,86) in let s = p(s,2,95) in let s = p(s,3,65) in let s = p(s,4,68) in let s = p(s,5,68) in
  let s = p(s,6,32) in let s = p(s,7,61) in let s = p(s,8,32) in let s = p(s,9,49) in let s = p(s,10,127) in let s = p(s,11,10) in
  run_case(s, 37, 12, 1);

fn t38(s:ints) -> ints =
  let s = p(s,0,73) in let s = p(s,1,78) in let s = p(s,2,68) in let s = p(s,3,69) in let s = p(s,4,88) in let s = p(s,5,69) in
  let s = p(s,6,68) in let s = p(s,7,32) in let s = p(s,8,61) in let s = p(s,9,32) in let s = p(s,10,116) in let s = p(s,11,114) in
  let s = p(s,12,117) in let s = p(s,13,101) in let s = p(s,14,13) in let s = p(s,15,77) in let s = p(s,16,86) in let s = p(s,17,95) in
  let s = p(s,18,65) in let s = p(s,19,68) in let s = p(s,20,68) in let s = p(s,21,32) in let s = p(s,22,61) in let s = p(s,23,32) in
  let s = p(s,24,48) in let s = p(s,25,10) in
  run_case(s, 38, 26, 7);

fn t39(s:ints) -> ints =
  let s = p(s,0,73) in let s = p(s,1,78) in let s = p(s,2,68) in let s = p(s,3,69) in let s = p(s,4,88) in let s = p(s,5,69) in
  let s = p(s,6,68) in let s = p(s,7,32) in let s = p(s,8,61) in let s = p(s,9,32) in let s = p(s,10,116) in let s = p(s,11,114) in
  let s = p(s,12,117) in let s = p(s,13,101) in let s = p(s,14,13) in
  run_case(s, 39, 15, 7);

fn t40(s:ints) -> ints =
  run_case(s, 40, 0, 8);

fn t41(s:ints) -> ints =
  let s = p(s,0,35) in let s = p(s,1,32) in let s = p(s,2,99) in let s = p(s,3,111) in let s = p(s,4,109) in let s = p(s,5,109) in
  let s = p(s,6,101) in let s = p(s,7,110) in let s = p(s,8,116) in let s = p(s,9,32) in let s = p(s,10,111) in let s = p(s,11,110) in
  let s = p(s,12,108) in let s = p(s,13,121) in let s = p(s,14,10) in let s = p(s,15,91) in let s = p(s,16,101) in let s = p(s,17,109) in
  let s = p(s,18,112) in let s = p(s,19,116) in let s = p(s,20,121) in let s = p(s,21,95) in let s = p(s,22,102) in let s = p(s,23,105) in
  let s = p(s,24,101) in let s = p(s,25,108) in let s = p(s,26,100) in let s = p(s,27,93) in let s = p(s,28,10) in
  run_case(s, 41, 29, 8);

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
  wr(s, 7, 1397769796);

fn main(s:ints) -> ints =
  finish_main(iterate(sum_pass_step, 44, wr(run_all_d(run_all_c(run_all_b(run_all_a(s)))), 1, 0), 0));
