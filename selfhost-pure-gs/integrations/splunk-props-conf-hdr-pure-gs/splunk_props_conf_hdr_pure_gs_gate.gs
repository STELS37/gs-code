// splunk_props_conf_hdr_pure_gs_gate.gs
// Pure-GS zero-libc ELF64 validator for Splunk props.conf parsing/line-breaking headers.
// Allowlisted keys (12):
//   1  SHOULD_LINEMERGE          (bit 1)
//   2  LINE_BREAKER              (bit 2)
//   3  TIME_PREFIX               (bit 4)
//   4  TIME_FORMAT               (bit 8)
//   5  MAX_TIMESTAMP_LOOKAHEAD   (bit 16)
//   6  TRUNCATE                  (bit 32)
//   7  TZ                        (bit 64)
//   8  KV_MODE                   (bit 128)
//   9  CHARSET                   (bit 256)
//  10  EVENT_BREAKER             (bit 512)
//  11  MAX_EVENTS                (bit 1024)
//  12  TRANSFORMS                (bit 2048)
// Magic header: 0x53505052 ("SPPR" = 1397772370)

fn rd(s:ints, i:int) -> int = ints_get(s, i, 0);
fn wr(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn is_key_char(c:int) -> int =
  ((c >= 97) && (c <= 122)) ? 1 :
  ((c >= 65) && (c <= 90)) ? 1 :
  ((c >= 48) && (c <= 57)) ? 1 :
  (c == 95) ? 1 : (c == 45) ? 1 : 0;

fn kb(s:ints, j:int) -> int = rd(s, 216 + j);

fn is_k1(s:ints, l:int) -> int =
  (l != 16) ? 0 :
  ((kb(s,0)==83)&&(kb(s,1)==72)&&(kb(s,2)==79)&&(kb(s,3)==85)&&(kb(s,4)==76)&&
   (kb(s,5)==68)&&(kb(s,6)==95)&&(kb(s,7)==76)&&(kb(s,8)==73)&&(kb(s,9)==78)&&
   (kb(s,10)==69)&&(kb(s,11)==77)&&(kb(s,12)==69)&&(kb(s,13)==82)&&(kb(s,14)==71)&&
   (kb(s,15)==69)) ? 1 : 0;

fn is_k2(s:ints, l:int) -> int =
  (l != 12) ? 0 :
  ((kb(s,0)==76)&&(kb(s,1)==73)&&(kb(s,2)==78)&&(kb(s,3)==69)&&(kb(s,4)==95)&&
   (kb(s,5)==66)&&(kb(s,6)==82)&&(kb(s,7)==69)&&(kb(s,8)==65)&&(kb(s,9)==75)&&
   (kb(s,10)==69)&&(kb(s,11)==82)) ? 1 : 0;

fn is_k3(s:ints, l:int) -> int =
  (l != 11) ? 0 :
  ((kb(s,0)==84)&&(kb(s,1)==73)&&(kb(s,2)==77)&&(kb(s,3)==69)&&(kb(s,4)==95)&&
   (kb(s,5)==80)&&(kb(s,6)==82)&&(kb(s,7)==69)&&(kb(s,8)==70)&&(kb(s,9)==73)&&
   (kb(s,10)==88)) ? 1 : 0;

fn is_k4(s:ints, l:int) -> int =
  (l != 11) ? 0 :
  ((kb(s,0)==84)&&(kb(s,1)==73)&&(kb(s,2)==77)&&(kb(s,3)==69)&&(kb(s,4)==95)&&
   (kb(s,5)==70)&&(kb(s,6)==79)&&(kb(s,7)==82)&&(kb(s,8)==77)&&(kb(s,9)==65)&&
   (kb(s,10)==84)) ? 1 : 0;

fn is_k5(s:ints, l:int) -> int =
  (l != 23) ? 0 :
  ((kb(s,0)==77)&&(kb(s,1)==65)&&(kb(s,2)==88)&&(kb(s,3)==95)&&(kb(s,4)==84)&&
   (kb(s,5)==73)&&(kb(s,6)==77)&&(kb(s,7)==69)&&(kb(s,8)==83)&&(kb(s,9)==84)&&
   (kb(s,10)==65)&&(kb(s,11)==77)&&(kb(s,12)==80)&&(kb(s,13)==95)&&(kb(s,14)==76)&&
   (kb(s,15)==79)&&(kb(s,16)==79)&&(kb(s,17)==75)&&(kb(s,18)==65)&&(kb(s,19)==72)&&
   (kb(s,20)==69)&&(kb(s,21)==65)&&(kb(s,22)==68)) ? 1 : 0;

fn is_k6(s:ints, l:int) -> int =
  (l != 8) ? 0 :
  ((kb(s,0)==84)&&(kb(s,1)==82)&&(kb(s,2)==85)&&(kb(s,3)==78)&&(kb(s,4)==67)&&
   (kb(s,5)==65)&&(kb(s,6)==84)&&(kb(s,7)==69)) ? 1 : 0;

fn is_k7(s:ints, l:int) -> int =
  (l != 2) ? 0 :
  ((kb(s,0)==84)&&(kb(s,1)==90)) ? 1 : 0;

fn is_k8(s:ints, l:int) -> int =
  (l != 7) ? 0 :
  ((kb(s,0)==75)&&(kb(s,1)==86)&&(kb(s,2)==95)&&(kb(s,3)==77)&&(kb(s,4)==79)&&
   (kb(s,5)==68)&&(kb(s,6)==69)) ? 1 : 0;

fn is_k9(s:ints, l:int) -> int =
  (l != 7) ? 0 :
  ((kb(s,0)==67)&&(kb(s,1)==72)&&(kb(s,2)==65)&&(kb(s,3)==82)&&(kb(s,4)==83)&&
   (kb(s,5)==69)&&(kb(s,6)==84)) ? 1 : 0;

fn is_k10(s:ints, l:int) -> int =
  (l != 13) ? 0 :
  ((kb(s,0)==69)&&(kb(s,1)==86)&&(kb(s,2)==69)&&(kb(s,3)==78)&&(kb(s,4)==84)&&
   (kb(s,5)==95)&&(kb(s,6)==66)&&(kb(s,7)==82)&&(kb(s,8)==69)&&(kb(s,9)==65)&&
   (kb(s,10)==75)&&(kb(s,11)==69)&&(kb(s,12)==82)) ? 1 : 0;

fn is_k11(s:ints, l:int) -> int =
  (l != 10) ? 0 :
  ((kb(s,0)==77)&&(kb(s,1)==65)&&(kb(s,2)==88)&&(kb(s,3)==95)&&(kb(s,4)==69)&&
   (kb(s,5)==86)&&(kb(s,6)==69)&&(kb(s,7)==78)&&(kb(s,8)==84)&&(kb(s,9)==83)) ? 1 : 0;

fn is_k12(s:ints, l:int) -> int =
  (l != 10) ? 0 :
  ((kb(s,0)==84)&&(kb(s,1)==82)&&(kb(s,2)==65)&&(kb(s,3)==78)&&(kb(s,4)==83)&&
   (kb(s,5)==70)&&(kb(s,6)==79)&&(kb(s,7)==82)&&(kb(s,8)==77)&&(kb(s,9)==83)) ? 1 : 0;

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
  let s = p(s,0,83) in let s = p(s,1,72) in let s = p(s,2,79) in let s = p(s,3,85) in let s = p(s,4,76) in let s = p(s,5,68) in
  let s = p(s,6,95) in let s = p(s,7,76) in let s = p(s,8,73) in let s = p(s,9,78) in let s = p(s,10,69) in let s = p(s,11,77) in
  let s = p(s,12,69) in let s = p(s,13,82) in let s = p(s,14,71) in let s = p(s,15,69) in let s = p(s,16,32) in let s = p(s,17,61) in
  let s = p(s,18,32) in let s = p(s,19,102) in let s = p(s,20,97) in let s = p(s,21,108) in let s = p(s,22,115) in let s = p(s,23,101) in
  let s = p(s,24,10) in
  run_case(s, 0, 25, 0);

fn t1(s:ints) -> ints =
  let s = p(s,0,76) in let s = p(s,1,73) in let s = p(s,2,78) in let s = p(s,3,69) in let s = p(s,4,95) in let s = p(s,5,66) in
  let s = p(s,6,82) in let s = p(s,7,69) in let s = p(s,8,65) in let s = p(s,9,75) in let s = p(s,10,69) in let s = p(s,11,82) in
  let s = p(s,12,32) in let s = p(s,13,61) in let s = p(s,14,32) in let s = p(s,15,40) in let s = p(s,16,91) in let s = p(s,17,92) in
  let s = p(s,18,114) in let s = p(s,19,92) in let s = p(s,20,110) in let s = p(s,21,93) in let s = p(s,22,43) in let s = p(s,23,41) in
  let s = p(s,24,10) in
  run_case(s, 1, 25, 0);

fn t2(s:ints) -> ints =
  let s = p(s,0,84) in let s = p(s,1,73) in let s = p(s,2,77) in let s = p(s,3,69) in let s = p(s,4,95) in let s = p(s,5,80) in
  let s = p(s,6,82) in let s = p(s,7,69) in let s = p(s,8,70) in let s = p(s,9,73) in let s = p(s,10,88) in let s = p(s,11,32) in
  let s = p(s,12,61) in let s = p(s,13,32) in let s = p(s,14,94) in let s = p(s,15,10) in
  run_case(s, 2, 16, 0);

fn t3(s:ints) -> ints =
  let s = p(s,0,84) in let s = p(s,1,73) in let s = p(s,2,77) in let s = p(s,3,69) in let s = p(s,4,95) in let s = p(s,5,70) in
  let s = p(s,6,79) in let s = p(s,7,82) in let s = p(s,8,77) in let s = p(s,9,65) in let s = p(s,10,84) in let s = p(s,11,32) in
  let s = p(s,12,61) in let s = p(s,13,32) in let s = p(s,14,37) in let s = p(s,15,89) in let s = p(s,16,45) in let s = p(s,17,37) in
  let s = p(s,18,109) in let s = p(s,19,45) in let s = p(s,20,37) in let s = p(s,21,100) in let s = p(s,22,32) in let s = p(s,23,37) in
  let s = p(s,24,72) in let s = p(s,25,58) in let s = p(s,26,37) in let s = p(s,27,77) in let s = p(s,28,58) in let s = p(s,29,37) in
  let s = p(s,30,83) in let s = p(s,31,10) in
  run_case(s, 3, 32, 0);

fn t4(s:ints) -> ints =
  let s = p(s,0,77) in let s = p(s,1,65) in let s = p(s,2,88) in let s = p(s,3,95) in let s = p(s,4,84) in let s = p(s,5,73) in
  let s = p(s,6,77) in let s = p(s,7,69) in let s = p(s,8,83) in let s = p(s,9,84) in let s = p(s,10,65) in let s = p(s,11,77) in
  let s = p(s,12,80) in let s = p(s,13,95) in let s = p(s,14,76) in let s = p(s,15,79) in let s = p(s,16,79) in let s = p(s,17,75) in
  let s = p(s,18,65) in let s = p(s,19,72) in let s = p(s,20,69) in let s = p(s,21,65) in let s = p(s,22,68) in let s = p(s,23,32) in
  let s = p(s,24,61) in let s = p(s,25,32) in let s = p(s,26,51) in let s = p(s,27,50) in let s = p(s,28,10) in
  run_case(s, 4, 29, 0);

fn t5(s:ints) -> ints =
  let s = p(s,0,84) in let s = p(s,1,82) in let s = p(s,2,85) in let s = p(s,3,78) in let s = p(s,4,67) in let s = p(s,5,65) in
  let s = p(s,6,84) in let s = p(s,7,69) in let s = p(s,8,32) in let s = p(s,9,61) in let s = p(s,10,32) in let s = p(s,11,49) in
  let s = p(s,12,48) in let s = p(s,13,48) in let s = p(s,14,48) in let s = p(s,15,48) in let s = p(s,16,10) in
  run_case(s, 5, 17, 0);

fn t6(s:ints) -> ints =
  let s = p(s,0,84) in let s = p(s,1,90) in let s = p(s,2,32) in let s = p(s,3,61) in let s = p(s,4,32) in let s = p(s,5,85) in
  let s = p(s,6,84) in let s = p(s,7,67) in let s = p(s,8,10) in
  run_case(s, 6, 9, 0);

fn t7(s:ints) -> ints =
  let s = p(s,0,75) in let s = p(s,1,86) in let s = p(s,2,95) in let s = p(s,3,77) in let s = p(s,4,79) in let s = p(s,5,68) in
  let s = p(s,6,69) in let s = p(s,7,32) in let s = p(s,8,61) in let s = p(s,9,32) in let s = p(s,10,106) in let s = p(s,11,115) in
  let s = p(s,12,111) in let s = p(s,13,110) in let s = p(s,14,10) in
  run_case(s, 7, 15, 0);

fn t8(s:ints) -> ints =
  let s = p(s,0,67) in let s = p(s,1,72) in let s = p(s,2,65) in let s = p(s,3,82) in let s = p(s,4,83) in let s = p(s,5,69) in
  let s = p(s,6,84) in let s = p(s,7,32) in let s = p(s,8,61) in let s = p(s,9,32) in let s = p(s,10,85) in let s = p(s,11,84) in
  let s = p(s,12,70) in let s = p(s,13,45) in let s = p(s,14,56) in let s = p(s,15,10) in
  run_case(s, 8, 16, 0);

fn t9(s:ints) -> ints =
  let s = p(s,0,69) in let s = p(s,1,86) in let s = p(s,2,69) in let s = p(s,3,78) in let s = p(s,4,84) in let s = p(s,5,95) in
  let s = p(s,6,66) in let s = p(s,7,82) in let s = p(s,8,69) in let s = p(s,9,65) in let s = p(s,10,75) in let s = p(s,11,69) in
  let s = p(s,12,82) in let s = p(s,13,32) in let s = p(s,14,61) in let s = p(s,15,32) in let s = p(s,16,40) in let s = p(s,17,91) in
  let s = p(s,18,92) in let s = p(s,19,114) in let s = p(s,20,92) in let s = p(s,21,110) in let s = p(s,22,93) in let s = p(s,23,43) in
  let s = p(s,24,41) in let s = p(s,25,10) in
  run_case(s, 9, 26, 0);

fn t10(s:ints) -> ints =
  let s = p(s,0,77) in let s = p(s,1,65) in let s = p(s,2,88) in let s = p(s,3,95) in let s = p(s,4,69) in let s = p(s,5,86) in
  let s = p(s,6,69) in let s = p(s,7,78) in let s = p(s,8,84) in let s = p(s,9,83) in let s = p(s,10,32) in let s = p(s,11,61) in
  let s = p(s,12,32) in let s = p(s,13,50) in let s = p(s,14,53) in let s = p(s,15,54) in let s = p(s,16,10) in
  run_case(s, 10, 17, 0);

fn t11(s:ints) -> ints =
  let s = p(s,0,84) in let s = p(s,1,82) in let s = p(s,2,65) in let s = p(s,3,78) in let s = p(s,4,83) in let s = p(s,5,70) in
  let s = p(s,6,79) in let s = p(s,7,82) in let s = p(s,8,77) in let s = p(s,9,83) in let s = p(s,10,32) in let s = p(s,11,61) in
  let s = p(s,12,32) in let s = p(s,13,116) in let s = p(s,14,95) in let s = p(s,15,99) in let s = p(s,16,108) in let s = p(s,17,101) in
  let s = p(s,18,97) in let s = p(s,19,110) in let s = p(s,20,10) in
  run_case(s, 11, 21, 0);

fn t12(s:ints) -> ints =
  let s = p(s,0,35) in let s = p(s,1,32) in let s = p(s,2,115) in let s = p(s,3,112) in let s = p(s,4,108) in let s = p(s,5,117) in
  let s = p(s,6,110) in let s = p(s,7,107) in let s = p(s,8,32) in let s = p(s,9,112) in let s = p(s,10,114) in let s = p(s,11,111) in
  let s = p(s,12,112) in let s = p(s,13,115) in let s = p(s,14,46) in let s = p(s,15,99) in let s = p(s,16,111) in let s = p(s,17,110) in
  let s = p(s,18,102) in let s = p(s,19,10) in let s = p(s,20,91) in let s = p(s,21,115) in let s = p(s,22,121) in let s = p(s,23,115) in
  let s = p(s,24,108) in let s = p(s,25,111) in let s = p(s,26,103) in let s = p(s,27,93) in let s = p(s,28,10) in let s = p(s,29,84) in
  let s = p(s,30,90) in let s = p(s,31,32) in let s = p(s,32,61) in let s = p(s,33,32) in let s = p(s,34,85) in let s = p(s,35,84) in
  let s = p(s,36,67) in let s = p(s,37,10) in
  run_case(s, 12, 38, 0);

fn t13(s:ints) -> ints =
  let s = p(s,0,59) in let s = p(s,1,32) in let s = p(s,2,115) in let s = p(s,3,101) in let s = p(s,4,109) in let s = p(s,5,105) in
  let s = p(s,6,99) in let s = p(s,7,111) in let s = p(s,8,108) in let s = p(s,9,111) in let s = p(s,10,110) in let s = p(s,11,10) in
  let s = p(s,12,91) in let s = p(s,13,100) in let s = p(s,14,101) in let s = p(s,15,102) in let s = p(s,16,97) in let s = p(s,17,117) in
  let s = p(s,18,108) in let s = p(s,19,116) in let s = p(s,20,93) in let s = p(s,21,32) in let s = p(s,22,35) in let s = p(s,23,32) in
  let s = p(s,24,105) in let s = p(s,25,110) in let s = p(s,26,108) in let s = p(s,27,105) in let s = p(s,28,110) in let s = p(s,29,101) in
  let s = p(s,30,10) in let s = p(s,31,75) in let s = p(s,32,86) in let s = p(s,33,95) in let s = p(s,34,77) in let s = p(s,35,79) in
  let s = p(s,36,68) in let s = p(s,37,69) in let s = p(s,38,32) in let s = p(s,39,61) in let s = p(s,40,32) in let s = p(s,41,97) in
  let s = p(s,42,117) in let s = p(s,43,116) in let s = p(s,44,111) in let s = p(s,45,10) in
  run_case(s, 13, 46, 0);

fn t14(s:ints) -> ints =
  let s = p(s,0,83) in let s = p(s,1,72) in let s = p(s,2,79) in let s = p(s,3,85) in let s = p(s,4,76) in let s = p(s,5,68) in
  let s = p(s,6,95) in let s = p(s,7,76) in let s = p(s,8,73) in let s = p(s,9,78) in let s = p(s,10,69) in let s = p(s,11,77) in
  let s = p(s,12,69) in let s = p(s,13,82) in let s = p(s,14,71) in let s = p(s,15,69) in let s = p(s,16,32) in let s = p(s,17,61) in
  let s = p(s,18,32) in let s = p(s,19,102) in let s = p(s,20,97) in let s = p(s,21,108) in let s = p(s,22,115) in let s = p(s,23,101) in
  let s = p(s,24,13) in let s = p(s,25,10) in let s = p(s,26,84) in let s = p(s,27,82) in let s = p(s,28,85) in let s = p(s,29,78) in
  let s = p(s,30,67) in let s = p(s,31,65) in let s = p(s,32,84) in let s = p(s,33,69) in let s = p(s,34,32) in let s = p(s,35,61) in
  let s = p(s,36,32) in let s = p(s,37,57) in let s = p(s,38,57) in let s = p(s,39,57) in let s = p(s,40,13) in let s = p(s,41,10) in
  run_case(s, 14, 42, 0);

fn t15(s:ints) -> ints =
  let s = p(s,0,10) in let s = p(s,1,10) in let s = p(s,2,35) in let s = p(s,3,32) in let s = p(s,4,104) in let s = p(s,5,101) in
  let s = p(s,6,97) in let s = p(s,7,100) in let s = p(s,8,101) in let s = p(s,9,114) in let s = p(s,10,10) in let s = p(s,11,10) in
  let s = p(s,12,91) in let s = p(s,13,97) in let s = p(s,14,99) in let s = p(s,15,99) in let s = p(s,16,101) in let s = p(s,17,115) in
  let s = p(s,18,115) in let s = p(s,19,95) in let s = p(s,20,99) in let s = p(s,21,111) in let s = p(s,22,109) in let s = p(s,23,98) in
  let s = p(s,24,105) in let s = p(s,25,110) in let s = p(s,26,101) in let s = p(s,27,100) in let s = p(s,28,93) in let s = p(s,29,13) in
  let s = p(s,30,10) in let s = p(s,31,67) in let s = p(s,32,72) in let s = p(s,33,65) in let s = p(s,34,82) in let s = p(s,35,83) in
  let s = p(s,36,69) in let s = p(s,37,84) in let s = p(s,38,32) in let s = p(s,39,61) in let s = p(s,40,32) in let s = p(s,41,85) in
  let s = p(s,42,84) in let s = p(s,43,70) in let s = p(s,44,45) in let s = p(s,45,56) in let s = p(s,46,13) in let s = p(s,47,10) in
  run_case(s, 15, 48, 0);

fn t16(s:ints) -> ints =
  let s = p(s,0,32) in let s = p(s,1,32) in let s = p(s,2,84) in let s = p(s,3,90) in let s = p(s,4,32) in let s = p(s,5,61) in
  let s = p(s,6,32) in let s = p(s,7,65) in let s = p(s,8,109) in let s = p(s,9,101) in let s = p(s,10,114) in let s = p(s,11,105) in
  let s = p(s,12,99) in let s = p(s,13,97) in let s = p(s,14,47) in let s = p(s,15,78) in let s = p(s,16,101) in let s = p(s,17,119) in
  let s = p(s,18,95) in let s = p(s,19,89) in let s = p(s,20,111) in let s = p(s,21,114) in let s = p(s,22,107) in let s = p(s,23,10) in
  let s = p(s,24,32) in let s = p(s,25,32) in let s = p(s,26,77) in let s = p(s,27,65) in let s = p(s,28,88) in let s = p(s,29,95) in
  let s = p(s,30,69) in let s = p(s,31,86) in let s = p(s,32,69) in let s = p(s,33,78) in let s = p(s,34,84) in let s = p(s,35,83) in
  let s = p(s,36,32) in let s = p(s,37,61) in let s = p(s,38,32) in let s = p(s,39,53) in let s = p(s,40,48) in let s = p(s,41,48) in
  let s = p(s,42,10) in
  run_case(s, 16, 43, 0);

fn t17(s:ints) -> ints =
  let s = p(s,0,84) in let s = p(s,1,73) in let s = p(s,2,77) in let s = p(s,3,69) in let s = p(s,4,95) in let s = p(s,5,80) in
  let s = p(s,6,82) in let s = p(s,7,69) in let s = p(s,8,70) in let s = p(s,9,73) in let s = p(s,10,88) in let s = p(s,11,61) in
  let s = p(s,12,94) in let s = p(s,13,10) in let s = p(s,14,84) in let s = p(s,15,73) in let s = p(s,16,77) in let s = p(s,17,69) in
  let s = p(s,18,95) in let s = p(s,19,70) in let s = p(s,20,79) in let s = p(s,21,82) in let s = p(s,22,77) in let s = p(s,23,65) in
  let s = p(s,24,84) in let s = p(s,25,61) in let s = p(s,26,37) in let s = p(s,27,115) in let s = p(s,28,10) in
  run_case(s, 17, 29, 0);

fn t18(s:ints) -> ints =
  let s = p(s,0,75) in let s = p(s,1,86) in let s = p(s,2,95) in let s = p(s,3,77) in let s = p(s,4,79) in let s = p(s,5,68) in
  let s = p(s,6,69) in let s = p(s,7,32) in let s = p(s,8,61) in let s = p(s,9,32) in let s = p(s,10,110) in let s = p(s,11,111) in
  let s = p(s,12,110) in let s = p(s,13,101) in
  run_case(s, 18, 14, 0);

fn t19(s:ints) -> ints =
  let s = p(s,0,83) in let s = p(s,1,72) in let s = p(s,2,79) in let s = p(s,3,85) in let s = p(s,4,76) in let s = p(s,5,68) in
  let s = p(s,6,95) in let s = p(s,7,76) in let s = p(s,8,73) in let s = p(s,9,78) in let s = p(s,10,69) in let s = p(s,11,77) in
  let s = p(s,12,69) in let s = p(s,13,82) in let s = p(s,14,71) in let s = p(s,15,69) in let s = p(s,16,61) in let s = p(s,17,48) in
  let s = p(s,18,10) in let s = p(s,19,76) in let s = p(s,20,73) in let s = p(s,21,78) in let s = p(s,22,69) in let s = p(s,23,95) in
  let s = p(s,24,66) in let s = p(s,25,82) in let s = p(s,26,69) in let s = p(s,27,65) in let s = p(s,28,75) in let s = p(s,29,69) in
  let s = p(s,30,82) in let s = p(s,31,61) in let s = p(s,32,120) in let s = p(s,33,10) in let s = p(s,34,84) in let s = p(s,35,73) in
  let s = p(s,36,77) in let s = p(s,37,69) in let s = p(s,38,95) in let s = p(s,39,80) in let s = p(s,40,82) in let s = p(s,41,69) in
  let s = p(s,42,70) in let s = p(s,43,73) in let s = p(s,44,88) in let s = p(s,45,61) in let s = p(s,46,94) in let s = p(s,47,10) in
  let s = p(s,48,84) in let s = p(s,49,73) in let s = p(s,50,77) in let s = p(s,51,69) in let s = p(s,52,95) in let s = p(s,53,70) in
  let s = p(s,54,79) in let s = p(s,55,82) in let s = p(s,56,77) in let s = p(s,57,65) in let s = p(s,58,84) in let s = p(s,59,61) in
  let s = p(s,60,37) in let s = p(s,61,115) in let s = p(s,62,10) in let s = p(s,63,77) in let s = p(s,64,65) in let s = p(s,65,88) in
  let s = p(s,66,95) in let s = p(s,67,84) in let s = p(s,68,73) in let s = p(s,69,77) in let s = p(s,70,69) in let s = p(s,71,83) in
  let s = p(s,72,84) in let s = p(s,73,65) in let s = p(s,74,77) in let s = p(s,75,80) in let s = p(s,76,95) in let s = p(s,77,76) in
  let s = p(s,78,79) in let s = p(s,79,79) in let s = p(s,80,75) in let s = p(s,81,65) in let s = p(s,82,72) in let s = p(s,83,69) in
  let s = p(s,84,65) in let s = p(s,85,68) in let s = p(s,86,61) in let s = p(s,87,50) in let s = p(s,88,48) in let s = p(s,89,10) in
  let s = p(s,90,84) in let s = p(s,91,82) in let s = p(s,92,85) in let s = p(s,93,78) in let s = p(s,94,67) in let s = p(s,95,65) in
  let s = p(s,96,84) in let s = p(s,97,69) in let s = p(s,98,61) in let s = p(s,99,49) in let s = p(s,100,48) in let s = p(s,101,48) in
  let s = p(s,102,10) in let s = p(s,103,84) in let s = p(s,104,90) in let s = p(s,105,61) in let s = p(s,106,85) in let s = p(s,107,84) in
  let s = p(s,108,67) in let s = p(s,109,10) in let s = p(s,110,75) in let s = p(s,111,86) in let s = p(s,112,95) in let s = p(s,113,77) in
  let s = p(s,114,79) in let s = p(s,115,68) in let s = p(s,116,69) in let s = p(s,117,61) in let s = p(s,118,97) in let s = p(s,119,117) in
  let s = p(s,120,116) in let s = p(s,121,111) in let s = p(s,122,10) in let s = p(s,123,67) in let s = p(s,124,72) in let s = p(s,125,65) in
  let s = p(s,126,82) in let s = p(s,127,83) in let s = p(s,128,69) in let s = p(s,129,84) in let s = p(s,130,61) in let s = p(s,131,85) in
  let s = p(s,132,84) in let s = p(s,133,70) in let s = p(s,134,45) in let s = p(s,135,56) in let s = p(s,136,10) in let s = p(s,137,77) in
  let s = p(s,138,65) in let s = p(s,139,88) in let s = p(s,140,95) in let s = p(s,141,69) in let s = p(s,142,86) in let s = p(s,143,69) in
  let s = p(s,144,78) in let s = p(s,145,84) in let s = p(s,146,83) in let s = p(s,147,61) in let s = p(s,148,49) in let s = p(s,149,48) in
  let s = p(s,150,10) in let s = p(s,151,84) in let s = p(s,152,82) in let s = p(s,153,65) in let s = p(s,154,78) in let s = p(s,155,83) in
  let s = p(s,156,70) in let s = p(s,157,79) in let s = p(s,158,82) in let s = p(s,159,77) in let s = p(s,160,83) in let s = p(s,161,61) in
  let s = p(s,162,116) in let s = p(s,163,10) in
  run_case(s, 19, 164, 0);

fn t20(s:ints) -> ints =
  let s = p(s,0,85) in let s = p(s,1,78) in let s = p(s,2,75) in let s = p(s,3,78) in let s = p(s,4,79) in let s = p(s,5,87) in
  let s = p(s,6,78) in let s = p(s,7,95) in let s = p(s,8,75) in let s = p(s,9,69) in let s = p(s,10,89) in let s = p(s,11,32) in
  let s = p(s,12,61) in let s = p(s,13,32) in let s = p(s,14,49) in let s = p(s,15,10) in
  run_case(s, 20, 16, 5);

fn t21(s:ints) -> ints =
  let s = p(s,0,115) in let s = p(s,1,104) in let s = p(s,2,111) in let s = p(s,3,117) in let s = p(s,4,108) in let s = p(s,5,100) in
  let s = p(s,6,95) in let s = p(s,7,108) in let s = p(s,8,105) in let s = p(s,9,110) in let s = p(s,10,101) in let s = p(s,11,109) in
  let s = p(s,12,101) in let s = p(s,13,114) in let s = p(s,14,103) in let s = p(s,15,101) in let s = p(s,16,32) in let s = p(s,17,61) in
  let s = p(s,18,32) in let s = p(s,19,102) in let s = p(s,20,97) in let s = p(s,21,108) in let s = p(s,22,115) in let s = p(s,23,101) in
  let s = p(s,24,10) in
  run_case(s, 21, 25, 5);

fn t22(s:ints) -> ints =
  let s = p(s,0,66) in let s = p(s,1,82) in let s = p(s,2,69) in let s = p(s,3,65) in let s = p(s,4,75) in let s = p(s,5,95) in
  let s = p(s,6,79) in let s = p(s,7,78) in let s = p(s,8,76) in let s = p(s,9,89) in let s = p(s,10,95) in let s = p(s,11,66) in
  let s = p(s,12,69) in let s = p(s,13,70) in let s = p(s,14,79) in let s = p(s,15,82) in let s = p(s,16,69) in let s = p(s,17,32) in
  let s = p(s,18,61) in let s = p(s,19,32) in let s = p(s,20,94) in let s = p(s,21,10) in
  run_case(s, 22, 22, 5);

fn t23(s:ints) -> ints =
  let s = p(s,0,78) in let s = p(s,1,79) in let s = p(s,2,95) in let s = p(s,3,66) in let s = p(s,4,73) in let s = p(s,5,78) in
  let s = p(s,6,65) in let s = p(s,7,82) in let s = p(s,8,89) in let s = p(s,9,95) in let s = p(s,10,67) in let s = p(s,11,72) in
  let s = p(s,12,69) in let s = p(s,13,67) in let s = p(s,14,75) in let s = p(s,15,32) in let s = p(s,16,61) in let s = p(s,17,32) in
  let s = p(s,18,116) in let s = p(s,19,114) in let s = p(s,20,117) in let s = p(s,21,101) in let s = p(s,22,10) in
  run_case(s, 23, 23, 5);

fn t24(s:ints) -> ints =
  let s = p(s,0,65) in let s = p(s,1,85) in let s = p(s,2,84) in let s = p(s,3,79) in let s = p(s,4,95) in let s = p(s,5,75) in
  let s = p(s,6,86) in let s = p(s,7,95) in let s = p(s,8,74) in let s = p(s,9,83) in let s = p(s,10,79) in let s = p(s,11,78) in
  let s = p(s,12,32) in let s = p(s,13,61) in let s = p(s,14,32) in let s = p(s,15,116) in let s = p(s,16,114) in let s = p(s,17,117) in
  let s = p(s,18,101) in let s = p(s,19,10) in
  run_case(s, 24, 20, 5);

fn t25(s:ints) -> ints =
  let s = p(s,0,88) in let s = p(s,1,88) in let s = p(s,2,88) in let s = p(s,3,88) in let s = p(s,4,88) in let s = p(s,5,88) in
  let s = p(s,6,88) in let s = p(s,7,88) in let s = p(s,8,88) in let s = p(s,9,88) in let s = p(s,10,88) in let s = p(s,11,88) in
  let s = p(s,12,88) in let s = p(s,13,88) in let s = p(s,14,88) in let s = p(s,15,88) in let s = p(s,16,88) in let s = p(s,17,88) in
  let s = p(s,18,88) in let s = p(s,19,88) in let s = p(s,20,88) in let s = p(s,21,88) in let s = p(s,22,88) in let s = p(s,23,88) in
  let s = p(s,24,88) in let s = p(s,25,88) in let s = p(s,26,88) in let s = p(s,27,88) in let s = p(s,28,88) in let s = p(s,29,88) in
  let s = p(s,30,88) in let s = p(s,31,88) in let s = p(s,32,32) in let s = p(s,33,61) in let s = p(s,34,32) in let s = p(s,35,49) in
  let s = p(s,36,10) in
  run_case(s, 25, 37, 5);

fn t26(s:ints) -> ints =
  let s = p(s,0,84) in let s = p(s,1,90) in let s = p(s,2,32) in let s = p(s,3,61) in let s = p(s,4,32) in let s = p(s,5,85) in
  let s = p(s,6,84) in let s = p(s,7,67) in let s = p(s,8,10) in let s = p(s,9,84) in let s = p(s,10,90) in let s = p(s,11,32) in
  let s = p(s,12,61) in let s = p(s,13,32) in let s = p(s,14,80) in let s = p(s,15,83) in let s = p(s,16,84) in let s = p(s,17,10) in
  run_case(s, 26, 18, 6);

fn t27(s:ints) -> ints =
  let s = p(s,0,84) in let s = p(s,1,82) in let s = p(s,2,85) in let s = p(s,3,78) in let s = p(s,4,67) in let s = p(s,5,65) in
  let s = p(s,6,84) in let s = p(s,7,69) in let s = p(s,8,32) in let s = p(s,9,61) in let s = p(s,10,32) in let s = p(s,11,49) in
  let s = p(s,12,48) in let s = p(s,13,48) in let s = p(s,14,10) in let s = p(s,15,75) in let s = p(s,16,86) in let s = p(s,17,95) in
  let s = p(s,18,77) in let s = p(s,19,79) in let s = p(s,20,68) in let s = p(s,21,69) in let s = p(s,22,32) in let s = p(s,23,61) in
  let s = p(s,24,32) in let s = p(s,25,110) in let s = p(s,26,111) in let s = p(s,27,110) in let s = p(s,28,101) in let s = p(s,29,10) in
  let s = p(s,30,84) in let s = p(s,31,82) in let s = p(s,32,85) in let s = p(s,33,78) in let s = p(s,34,67) in let s = p(s,35,65) in
  let s = p(s,36,84) in let s = p(s,37,69) in let s = p(s,38,32) in let s = p(s,39,61) in let s = p(s,40,32) in let s = p(s,41,50) in
  let s = p(s,42,48) in let s = p(s,43,48) in let s = p(s,44,10) in
  run_case(s, 27, 45, 6);

fn t28(s:ints) -> ints =
  let s = p(s,0,83) in let s = p(s,1,72) in let s = p(s,2,79) in let s = p(s,3,85) in let s = p(s,4,76) in let s = p(s,5,68) in
  let s = p(s,6,95) in let s = p(s,7,76) in let s = p(s,8,73) in let s = p(s,9,78) in let s = p(s,10,69) in let s = p(s,11,77) in
  let s = p(s,12,69) in let s = p(s,13,82) in let s = p(s,14,71) in let s = p(s,15,69) in let s = p(s,16,32) in let s = p(s,17,61) in
  let s = p(s,18,32) in let s = p(s,19,116) in let s = p(s,20,114) in let s = p(s,21,117) in let s = p(s,22,101) in let s = p(s,23,10) in
  let s = p(s,24,83) in let s = p(s,25,72) in let s = p(s,26,79) in let s = p(s,27,85) in let s = p(s,28,76) in let s = p(s,29,68) in
  let s = p(s,30,95) in let s = p(s,31,76) in let s = p(s,32,73) in let s = p(s,33,78) in let s = p(s,34,69) in let s = p(s,35,77) in
  let s = p(s,36,69) in let s = p(s,37,82) in let s = p(s,38,71) in let s = p(s,39,69) in let s = p(s,40,32) in let s = p(s,41,61) in
  let s = p(s,42,32) in let s = p(s,43,102) in let s = p(s,44,97) in let s = p(s,45,108) in let s = p(s,46,115) in let s = p(s,47,101) in
  let s = p(s,48,10) in
  run_case(s, 28, 49, 6);

fn t29(s:ints) -> ints =
  let s = p(s,0,67) in let s = p(s,1,72) in let s = p(s,2,65) in let s = p(s,3,82) in let s = p(s,4,83) in let s = p(s,5,69) in
  let s = p(s,6,84) in let s = p(s,7,32) in let s = p(s,8,61) in let s = p(s,9,32) in let s = p(s,10,85) in let s = p(s,11,84) in
  let s = p(s,12,70) in let s = p(s,13,45) in let s = p(s,14,56) in let s = p(s,15,10) in let s = p(s,16,67) in let s = p(s,17,72) in
  let s = p(s,18,65) in let s = p(s,19,82) in let s = p(s,20,83) in let s = p(s,21,69) in let s = p(s,22,84) in let s = p(s,23,32) in
  let s = p(s,24,61) in let s = p(s,25,32) in let s = p(s,26,76) in let s = p(s,27,65) in let s = p(s,28,84) in let s = p(s,29,73) in
  let s = p(s,30,78) in let s = p(s,31,45) in let s = p(s,32,49) in let s = p(s,33,10) in
  run_case(s, 29, 34, 6);

fn t30(s:ints) -> ints =
  let s = p(s,0,77) in let s = p(s,1,65) in let s = p(s,2,88) in let s = p(s,3,95) in let s = p(s,4,69) in let s = p(s,5,86) in
  let s = p(s,6,69) in let s = p(s,7,78) in let s = p(s,8,84) in let s = p(s,9,83) in let s = p(s,10,32) in let s = p(s,11,61) in
  let s = p(s,12,32) in let s = p(s,13,49) in let s = p(s,14,13) in let s = p(s,15,10) in let s = p(s,16,77) in let s = p(s,17,65) in
  let s = p(s,18,88) in let s = p(s,19,95) in let s = p(s,20,69) in let s = p(s,21,86) in let s = p(s,22,69) in let s = p(s,23,78) in
  let s = p(s,24,84) in let s = p(s,25,83) in let s = p(s,26,32) in let s = p(s,27,61) in let s = p(s,28,32) in let s = p(s,29,50) in
  let s = p(s,30,13) in let s = p(s,31,10) in
  run_case(s, 30, 32, 6);

fn t31(s:ints) -> ints =
  let s = p(s,0,9) in let s = p(s,1,84) in let s = p(s,2,90) in let s = p(s,3,32) in let s = p(s,4,61) in let s = p(s,5,32) in
  let s = p(s,6,85) in let s = p(s,7,84) in let s = p(s,8,67) in let s = p(s,9,10) in
  run_case(s, 31, 10, 2);

fn t32(s:ints) -> ints =
  let s = p(s,0,84) in let s = p(s,1,90) in let s = p(s,2,9) in let s = p(s,3,61) in let s = p(s,4,32) in let s = p(s,5,85) in
  let s = p(s,6,84) in let s = p(s,7,67) in let s = p(s,8,10) in
  run_case(s, 32, 9, 2);

fn t33(s:ints) -> ints =
  let s = p(s,0,84) in let s = p(s,1,90) in let s = p(s,2,32) in let s = p(s,3,61) in let s = p(s,4,32) in let s = p(s,5,85) in
  let s = p(s,6,84) in let s = p(s,7,67) in let s = p(s,8,9) in let s = p(s,9,35) in let s = p(s,10,32) in let s = p(s,11,99) in
  let s = p(s,12,10) in
  run_case(s, 33, 13, 2);

fn t34(s:ints) -> ints =
  let s = p(s,0,84) in let s = p(s,1,90) in let s = p(s,2,32) in let s = p(s,3,61) in let s = p(s,4,32) in let s = p(s,5,0) in
  let s = p(s,6,10) in
  run_case(s, 34, 7, 1);

fn t35(s:ints) -> ints =
  let s = p(s,0,7) in let s = p(s,1,84) in let s = p(s,2,90) in let s = p(s,3,32) in let s = p(s,4,61) in let s = p(s,5,32) in
  let s = p(s,6,85) in let s = p(s,7,84) in let s = p(s,8,67) in let s = p(s,9,10) in
  run_case(s, 35, 10, 1);

fn t36(s:ints) -> ints =
  let s = p(s,0,84) in let s = p(s,1,90) in let s = p(s,2,32) in let s = p(s,3,61) in let s = p(s,4,32) in let s = p(s,5,27) in
  let s = p(s,6,10) in
  run_case(s, 36, 7, 1);

fn t37(s:ints) -> ints =
  let s = p(s,0,84) in let s = p(s,1,90) in let s = p(s,2,32) in let s = p(s,3,61) in let s = p(s,4,32) in let s = p(s,5,127) in
  let s = p(s,6,10) in
  run_case(s, 37, 7, 1);

fn t38(s:ints) -> ints =
  let s = p(s,0,84) in let s = p(s,1,90) in let s = p(s,2,32) in let s = p(s,3,61) in let s = p(s,4,32) in let s = p(s,5,85) in
  let s = p(s,6,84) in let s = p(s,7,67) in let s = p(s,8,13) in
  run_case(s, 38, 9, 7);

fn t39(s:ints) -> ints =
  let s = p(s,0,84) in let s = p(s,1,90) in let s = p(s,2,32) in let s = p(s,3,61) in let s = p(s,4,32) in let s = p(s,5,85) in
  let s = p(s,6,84) in let s = p(s,7,67) in let s = p(s,8,13) in let s = p(s,9,75) in let s = p(s,10,86) in let s = p(s,11,95) in
  let s = p(s,12,77) in let s = p(s,13,79) in let s = p(s,14,68) in let s = p(s,15,69) in let s = p(s,16,32) in let s = p(s,17,61) in
  let s = p(s,18,32) in let s = p(s,19,97) in let s = p(s,20,117) in let s = p(s,21,116) in let s = p(s,22,111) in let s = p(s,23,10) in
  run_case(s, 39, 24, 7);

fn t40(s:ints) -> ints =
  run_case(s, 40, 0, 8);

fn t41(s:ints) -> ints =
  let s = p(s,0,35) in let s = p(s,1,32) in let s = p(s,2,99) in let s = p(s,3,111) in let s = p(s,4,109) in let s = p(s,5,109) in
  let s = p(s,6,101) in let s = p(s,7,110) in let s = p(s,8,116) in let s = p(s,9,32) in let s = p(s,10,111) in let s = p(s,11,110) in
  let s = p(s,12,108) in let s = p(s,13,121) in let s = p(s,14,10) in let s = p(s,15,91) in let s = p(s,16,115) in let s = p(s,17,121) in
  let s = p(s,18,115) in let s = p(s,19,108) in let s = p(s,20,111) in let s = p(s,21,103) in let s = p(s,22,93) in let s = p(s,23,10) in
  run_case(s, 41, 24, 8);

fn t42(s:ints) -> ints =
  let s = p(s,0,91) in let s = p(s,1,115) in let s = p(s,2,121) in let s = p(s,3,115) in let s = p(s,4,108) in let s = p(s,5,111) in
  let s = p(s,6,103) in let s = p(s,7,10) in
  run_case(s, 42, 8, 4);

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
  wr(s, 7, 1397772370);

fn main(s:ints) -> ints =
  finish_main(iterate(sum_pass_step, 44, wr(run_all_d(run_all_c(run_all_b(run_all_a(s)))), 1, 0), 0));
