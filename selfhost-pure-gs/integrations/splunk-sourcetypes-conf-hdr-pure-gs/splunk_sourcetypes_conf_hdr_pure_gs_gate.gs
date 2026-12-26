// splunk_sourcetypes_conf_hdr_pure_gs_gate.gs
// Pure-GS zero-libc ELF64 validator for Splunk sourcetypes.conf headers.
// Allowlisted keys (12):
//   1  description               (bit 1)
//   2  category                  (bit 2)
//   3  disabled                  (bit 4)
//   4  pulldown_type             (bit 8)
//   5  SHOULD_LINEMERGE          (bit 16)
//   6  LINE_BREAKER              (bit 32)
//   7  TIME_FORMAT               (bit 64)
//   8  TIME_PREFIX               (bit 128)
//   9  MAX_TIMESTAMP_LOOKAHEAD   (bit 256)
//  10  TRUNCATE                  (bit 512)
//  11  CHARSET                   (bit 1024)
//  12  KV_MODE                   (bit 2048)
// Magic header: 0x53505354 ("SPST" = 1397773140)

fn rd(s:ints, i:int) -> int = ints_get(s, i, 0);
fn wr(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn is_key_char(c:int) -> int =
  ((c >= 97) && (c <= 122)) ? 1 :
  ((c >= 65) && (c <= 90)) ? 1 :
  ((c >= 48) && (c <= 57)) ? 1 :
  (c == 95) ? 1 : (c == 45) ? 1 : (c == 46) ? 1 : 0;

fn kb(s:ints, j:int) -> int = rd(s, 216 + j);

fn is_k1(s:ints, l:int) -> int =
  (l != 11) ? 0 : ((kb(s,0)==100)&&(kb(s,1)==101)&&(kb(s,2)==115)&&(kb(s,3)==99)&&(kb(s,4)==114)&&(kb(s,5)==105)&&(kb(s,6)==112)&&(kb(s,7)==116)&&(kb(s,8)==105)&&(kb(s,9)==111)&&(kb(s,10)==110)) ? 1 : 0;

fn is_k2(s:ints, l:int) -> int =
  (l != 8) ? 0 : ((kb(s,0)==99)&&(kb(s,1)==97)&&(kb(s,2)==116)&&(kb(s,3)==101)&&(kb(s,4)==103)&&(kb(s,5)==111)&&(kb(s,6)==114)&&(kb(s,7)==121)) ? 1 : 0;

fn is_k3(s:ints, l:int) -> int =
  (l != 8) ? 0 : ((kb(s,0)==100)&&(kb(s,1)==105)&&(kb(s,2)==115)&&(kb(s,3)==97)&&(kb(s,4)==98)&&(kb(s,5)==108)&&(kb(s,6)==101)&&(kb(s,7)==100)) ? 1 : 0;

fn is_k4(s:ints, l:int) -> int =
  (l != 13) ? 0 : ((kb(s,0)==112)&&(kb(s,1)==117)&&(kb(s,2)==108)&&(kb(s,3)==108)&&(kb(s,4)==100)&&(kb(s,5)==111)&&(kb(s,6)==119)&&(kb(s,7)==110)&&(kb(s,8)==95)&&(kb(s,9)==116)&&(kb(s,10)==121)&&(kb(s,11)==112)&&(kb(s,12)==101)) ? 1 : 0;

fn is_k5(s:ints, l:int) -> int =
  (l != 16) ? 0 : ((kb(s,0)==83)&&(kb(s,1)==72)&&(kb(s,2)==79)&&(kb(s,3)==85)&&(kb(s,4)==76)&&(kb(s,5)==68)&&(kb(s,6)==95)&&(kb(s,7)==76)&&(kb(s,8)==73)&&(kb(s,9)==78)&&(kb(s,10)==69)&&(kb(s,11)==77)&&(kb(s,12)==69)&&(kb(s,13)==82)&&(kb(s,14)==71)&&(kb(s,15)==69)) ? 1 : 0;

fn is_k6(s:ints, l:int) -> int =
  (l != 12) ? 0 : ((kb(s,0)==76)&&(kb(s,1)==73)&&(kb(s,2)==78)&&(kb(s,3)==69)&&(kb(s,4)==95)&&(kb(s,5)==66)&&(kb(s,6)==82)&&(kb(s,7)==69)&&(kb(s,8)==65)&&(kb(s,9)==75)&&(kb(s,10)==69)&&(kb(s,11)==82)) ? 1 : 0;

fn is_k7(s:ints, l:int) -> int =
  (l != 11) ? 0 : ((kb(s,0)==84)&&(kb(s,1)==73)&&(kb(s,2)==77)&&(kb(s,3)==69)&&(kb(s,4)==95)&&(kb(s,5)==70)&&(kb(s,6)==79)&&(kb(s,7)==82)&&(kb(s,8)==77)&&(kb(s,9)==65)&&(kb(s,10)==84)) ? 1 : 0;

fn is_k8(s:ints, l:int) -> int =
  (l != 11) ? 0 : ((kb(s,0)==84)&&(kb(s,1)==73)&&(kb(s,2)==77)&&(kb(s,3)==69)&&(kb(s,4)==95)&&(kb(s,5)==80)&&(kb(s,6)==82)&&(kb(s,7)==69)&&(kb(s,8)==70)&&(kb(s,9)==73)&&(kb(s,10)==88)) ? 1 : 0;

fn is_k9(s:ints, l:int) -> int =
  (l != 23) ? 0 : ((kb(s,0)==77)&&(kb(s,1)==65)&&(kb(s,2)==88)&&(kb(s,3)==95)&&(kb(s,4)==84)&&(kb(s,5)==73)&&(kb(s,6)==77)&&(kb(s,7)==69)&&(kb(s,8)==83)&&(kb(s,9)==84)&&(kb(s,10)==65)&&(kb(s,11)==77)&&(kb(s,12)==80)&&(kb(s,13)==95)&&(kb(s,14)==76)&&(kb(s,15)==79)&&(kb(s,16)==79)&&(kb(s,17)==75)&&(kb(s,18)==65)&&(kb(s,19)==72)&&(kb(s,20)==69)&&(kb(s,21)==65)&&(kb(s,22)==68)) ? 1 : 0;

fn is_k10(s:ints, l:int) -> int =
  (l != 8) ? 0 : ((kb(s,0)==84)&&(kb(s,1)==82)&&(kb(s,2)==85)&&(kb(s,3)==78)&&(kb(s,4)==67)&&(kb(s,5)==65)&&(kb(s,6)==84)&&(kb(s,7)==69)) ? 1 : 0;

fn is_k11(s:ints, l:int) -> int =
  (l != 7) ? 0 : ((kb(s,0)==67)&&(kb(s,1)==72)&&(kb(s,2)==65)&&(kb(s,3)==82)&&(kb(s,4)==83)&&(kb(s,5)==69)&&(kb(s,6)==84)) ? 1 : 0;

fn is_k12(s:ints, l:int) -> int =
  (l != 7) ? 0 : ((kb(s,0)==75)&&(kb(s,1)==86)&&(kb(s,2)==95)&&(kb(s,3)==77)&&(kb(s,4)==79)&&(kb(s,5)==68)&&(kb(s,6)==69)) ? 1 : 0;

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
  let s = p(s,0,100) in let s = p(s,1,101) in let s = p(s,2,115) in let s = p(s,3,99) in let s = p(s,4,114) in let s = p(s,5,105) in
  let s = p(s,6,112) in let s = p(s,7,116) in let s = p(s,8,105) in let s = p(s,9,111) in let s = p(s,10,110) in let s = p(s,11,32) in
  let s = p(s,12,61) in let s = p(s,13,32) in let s = p(s,14,78) in let s = p(s,15,103) in let s = p(s,16,105) in let s = p(s,17,110) in
  let s = p(s,18,120) in let s = p(s,19,32) in let s = p(s,20,97) in let s = p(s,21,99) in let s = p(s,22,99) in let s = p(s,23,101) in
  let s = p(s,24,115) in let s = p(s,25,115) in let s = p(s,26,32) in let s = p(s,27,108) in let s = p(s,28,111) in let s = p(s,29,103) in
  let s = p(s,30,10) in
  run_case(s, 0, 31, 0);

fn t1(s:ints) -> ints =
  let s = p(s,0,99) in let s = p(s,1,97) in let s = p(s,2,116) in let s = p(s,3,101) in let s = p(s,4,103) in let s = p(s,5,111) in
  let s = p(s,6,114) in let s = p(s,7,121) in let s = p(s,8,32) in let s = p(s,9,61) in let s = p(s,10,32) in let s = p(s,11,87) in
  let s = p(s,12,101) in let s = p(s,13,98) in let s = p(s,14,10) in
  run_case(s, 1, 15, 0);

fn t2(s:ints) -> ints =
  let s = p(s,0,100) in let s = p(s,1,105) in let s = p(s,2,115) in let s = p(s,3,97) in let s = p(s,4,98) in let s = p(s,5,108) in
  let s = p(s,6,101) in let s = p(s,7,100) in let s = p(s,8,32) in let s = p(s,9,61) in let s = p(s,10,32) in let s = p(s,11,48) in
  let s = p(s,12,10) in
  run_case(s, 2, 13, 0);

fn t3(s:ints) -> ints =
  let s = p(s,0,112) in let s = p(s,1,117) in let s = p(s,2,108) in let s = p(s,3,108) in let s = p(s,4,100) in let s = p(s,5,111) in
  let s = p(s,6,119) in let s = p(s,7,110) in let s = p(s,8,95) in let s = p(s,9,116) in let s = p(s,10,121) in let s = p(s,11,112) in
  let s = p(s,12,101) in let s = p(s,13,32) in let s = p(s,14,61) in let s = p(s,15,32) in let s = p(s,16,116) in let s = p(s,17,114) in
  let s = p(s,18,117) in let s = p(s,19,101) in let s = p(s,20,10) in
  run_case(s, 3, 21, 0);

fn t4(s:ints) -> ints =
  let s = p(s,0,83) in let s = p(s,1,72) in let s = p(s,2,79) in let s = p(s,3,85) in let s = p(s,4,76) in let s = p(s,5,68) in
  let s = p(s,6,95) in let s = p(s,7,76) in let s = p(s,8,73) in let s = p(s,9,78) in let s = p(s,10,69) in let s = p(s,11,77) in
  let s = p(s,12,69) in let s = p(s,13,82) in let s = p(s,14,71) in let s = p(s,15,69) in let s = p(s,16,32) in let s = p(s,17,61) in
  let s = p(s,18,32) in let s = p(s,19,102) in let s = p(s,20,97) in let s = p(s,21,108) in let s = p(s,22,115) in let s = p(s,23,101) in
  let s = p(s,24,10) in
  run_case(s, 4, 25, 0);

fn t5(s:ints) -> ints =
  let s = p(s,0,76) in let s = p(s,1,73) in let s = p(s,2,78) in let s = p(s,3,69) in let s = p(s,4,95) in let s = p(s,5,66) in
  let s = p(s,6,82) in let s = p(s,7,69) in let s = p(s,8,65) in let s = p(s,9,75) in let s = p(s,10,69) in let s = p(s,11,82) in
  let s = p(s,12,32) in let s = p(s,13,61) in let s = p(s,14,32) in let s = p(s,15,40) in let s = p(s,16,91) in let s = p(s,17,92) in
  let s = p(s,18,114) in let s = p(s,19,92) in let s = p(s,20,110) in let s = p(s,21,93) in let s = p(s,22,43) in let s = p(s,23,41) in
  let s = p(s,24,10) in
  run_case(s, 5, 25, 0);

fn t6(s:ints) -> ints =
  let s = p(s,0,84) in let s = p(s,1,73) in let s = p(s,2,77) in let s = p(s,3,69) in let s = p(s,4,95) in let s = p(s,5,70) in
  let s = p(s,6,79) in let s = p(s,7,82) in let s = p(s,8,77) in let s = p(s,9,65) in let s = p(s,10,84) in let s = p(s,11,32) in
  let s = p(s,12,61) in let s = p(s,13,32) in let s = p(s,14,37) in let s = p(s,15,89) in let s = p(s,16,45) in let s = p(s,17,37) in
  let s = p(s,18,109) in let s = p(s,19,45) in let s = p(s,20,37) in let s = p(s,21,100) in let s = p(s,22,32) in let s = p(s,23,37) in
  let s = p(s,24,72) in let s = p(s,25,58) in let s = p(s,26,37) in let s = p(s,27,77) in let s = p(s,28,58) in let s = p(s,29,37) in
  let s = p(s,30,83) in let s = p(s,31,10) in
  run_case(s, 6, 32, 0);

fn t7(s:ints) -> ints =
  let s = p(s,0,84) in let s = p(s,1,73) in let s = p(s,2,77) in let s = p(s,3,69) in let s = p(s,4,95) in let s = p(s,5,80) in
  let s = p(s,6,82) in let s = p(s,7,69) in let s = p(s,8,70) in let s = p(s,9,73) in let s = p(s,10,88) in let s = p(s,11,32) in
  let s = p(s,12,61) in let s = p(s,13,32) in let s = p(s,14,94) in let s = p(s,15,10) in
  run_case(s, 7, 16, 0);

fn t8(s:ints) -> ints =
  let s = p(s,0,77) in let s = p(s,1,65) in let s = p(s,2,88) in let s = p(s,3,95) in let s = p(s,4,84) in let s = p(s,5,73) in
  let s = p(s,6,77) in let s = p(s,7,69) in let s = p(s,8,83) in let s = p(s,9,84) in let s = p(s,10,65) in let s = p(s,11,77) in
  let s = p(s,12,80) in let s = p(s,13,95) in let s = p(s,14,76) in let s = p(s,15,79) in let s = p(s,16,79) in let s = p(s,17,75) in
  let s = p(s,18,65) in let s = p(s,19,72) in let s = p(s,20,69) in let s = p(s,21,65) in let s = p(s,22,68) in let s = p(s,23,32) in
  let s = p(s,24,61) in let s = p(s,25,32) in let s = p(s,26,51) in let s = p(s,27,50) in let s = p(s,28,10) in
  run_case(s, 8, 29, 0);

fn t9(s:ints) -> ints =
  let s = p(s,0,84) in let s = p(s,1,82) in let s = p(s,2,85) in let s = p(s,3,78) in let s = p(s,4,67) in let s = p(s,5,65) in
  let s = p(s,6,84) in let s = p(s,7,69) in let s = p(s,8,32) in let s = p(s,9,61) in let s = p(s,10,32) in let s = p(s,11,49) in
  let s = p(s,12,48) in let s = p(s,13,48) in let s = p(s,14,48) in let s = p(s,15,48) in let s = p(s,16,10) in
  run_case(s, 9, 17, 0);

fn t10(s:ints) -> ints =
  let s = p(s,0,67) in let s = p(s,1,72) in let s = p(s,2,65) in let s = p(s,3,82) in let s = p(s,4,83) in let s = p(s,5,69) in
  let s = p(s,6,84) in let s = p(s,7,32) in let s = p(s,8,61) in let s = p(s,9,32) in let s = p(s,10,85) in let s = p(s,11,84) in
  let s = p(s,12,70) in let s = p(s,13,45) in let s = p(s,14,56) in let s = p(s,15,10) in
  run_case(s, 10, 16, 0);

fn t11(s:ints) -> ints =
  let s = p(s,0,75) in let s = p(s,1,86) in let s = p(s,2,95) in let s = p(s,3,77) in let s = p(s,4,79) in let s = p(s,5,68) in
  let s = p(s,6,69) in let s = p(s,7,32) in let s = p(s,8,61) in let s = p(s,9,32) in let s = p(s,10,106) in let s = p(s,11,115) in
  let s = p(s,12,111) in let s = p(s,13,110) in let s = p(s,14,10) in
  run_case(s, 11, 15, 0);

fn t12(s:ints) -> ints =
  let s = p(s,0,91) in let s = p(s,1,97) in let s = p(s,2,112) in let s = p(s,3,112) in let s = p(s,4,58) in let s = p(s,5,106) in
  let s = p(s,6,115) in let s = p(s,7,111) in let s = p(s,8,110) in let s = p(s,9,93) in let s = p(s,10,10) in let s = p(s,11,75) in
  let s = p(s,12,86) in let s = p(s,13,95) in let s = p(s,14,77) in let s = p(s,15,79) in let s = p(s,16,68) in let s = p(s,17,69) in
  let s = p(s,18,32) in let s = p(s,19,61) in let s = p(s,20,32) in let s = p(s,21,106) in let s = p(s,22,115) in let s = p(s,23,111) in
  let s = p(s,24,110) in let s = p(s,25,10) in let s = p(s,26,67) in let s = p(s,27,72) in let s = p(s,28,65) in let s = p(s,29,82) in
  let s = p(s,30,83) in let s = p(s,31,69) in let s = p(s,32,84) in let s = p(s,33,32) in let s = p(s,34,61) in let s = p(s,35,32) in
  let s = p(s,36,85) in let s = p(s,37,84) in let s = p(s,38,70) in let s = p(s,39,45) in let s = p(s,40,56) in let s = p(s,41,10) in
  let s = p(s,42,100) in let s = p(s,43,105) in let s = p(s,44,115) in let s = p(s,45,97) in let s = p(s,46,98) in let s = p(s,47,108) in
  let s = p(s,48,101) in let s = p(s,49,100) in let s = p(s,50,32) in let s = p(s,51,61) in let s = p(s,52,32) in let s = p(s,53,48) in
  let s = p(s,54,10) in
  run_case(s, 12, 55, 0);

fn t13(s:ints) -> ints =
  let s = p(s,0,91) in let s = p(s,1,115) in let s = p(s,2,121) in let s = p(s,3,115) in let s = p(s,4,58) in let s = p(s,5,108) in
  let s = p(s,6,111) in let s = p(s,7,103) in let s = p(s,8,93) in let s = p(s,9,13) in let s = p(s,10,10) in let s = p(s,11,84) in
  let s = p(s,12,82) in let s = p(s,13,85) in let s = p(s,14,78) in let s = p(s,15,67) in let s = p(s,16,65) in let s = p(s,17,84) in
  let s = p(s,18,69) in let s = p(s,19,32) in let s = p(s,20,61) in let s = p(s,21,32) in let s = p(s,22,53) in let s = p(s,23,48) in
  let s = p(s,24,48) in let s = p(s,25,48) in let s = p(s,26,13) in let s = p(s,27,10) in let s = p(s,28,83) in let s = p(s,29,72) in
  let s = p(s,30,79) in let s = p(s,31,85) in let s = p(s,32,76) in let s = p(s,33,68) in let s = p(s,34,95) in let s = p(s,35,76) in
  let s = p(s,36,73) in let s = p(s,37,78) in let s = p(s,38,69) in let s = p(s,39,77) in let s = p(s,40,69) in let s = p(s,41,82) in
  let s = p(s,42,71) in let s = p(s,43,69) in let s = p(s,44,32) in let s = p(s,45,61) in let s = p(s,46,32) in let s = p(s,47,102) in
  let s = p(s,48,97) in let s = p(s,49,108) in let s = p(s,50,115) in let s = p(s,51,101) in let s = p(s,52,13) in let s = p(s,53,10) in
  run_case(s, 13, 54, 0);

fn t14(s:ints) -> ints =
  let s = p(s,0,35) in let s = p(s,1,32) in let s = p(s,2,108) in let s = p(s,3,101) in let s = p(s,4,97) in let s = p(s,5,100) in
  let s = p(s,6,105) in let s = p(s,7,110) in let s = p(s,8,103) in let s = p(s,9,32) in let s = p(s,10,104) in let s = p(s,11,97) in
  let s = p(s,12,115) in let s = p(s,13,104) in let s = p(s,14,32) in let s = p(s,15,99) in let s = p(s,16,111) in let s = p(s,17,109) in
  let s = p(s,18,109) in let s = p(s,19,101) in let s = p(s,20,110) in let s = p(s,21,116) in let s = p(s,22,10) in let s = p(s,23,91) in
  let s = p(s,24,119) in let s = p(s,25,101) in let s = p(s,26,98) in let s = p(s,27,93) in let s = p(s,28,10) in let s = p(s,29,99) in
  let s = p(s,30,97) in let s = p(s,31,116) in let s = p(s,32,101) in let s = p(s,33,103) in let s = p(s,34,111) in let s = p(s,35,114) in
  let s = p(s,36,121) in let s = p(s,37,32) in let s = p(s,38,61) in let s = p(s,39,32) in let s = p(s,40,87) in let s = p(s,41,101) in
  let s = p(s,42,98) in let s = p(s,43,10) in
  run_case(s, 14, 44, 0);

fn t15(s:ints) -> ints =
  let s = p(s,0,59) in let s = p(s,1,32) in let s = p(s,2,108) in let s = p(s,3,101) in let s = p(s,4,97) in let s = p(s,5,100) in
  let s = p(s,6,105) in let s = p(s,7,110) in let s = p(s,8,103) in let s = p(s,9,32) in let s = p(s,10,115) in let s = p(s,11,101) in
  let s = p(s,12,109) in let s = p(s,13,105) in let s = p(s,14,32) in let s = p(s,15,99) in let s = p(s,16,111) in let s = p(s,17,109) in
  let s = p(s,18,109) in let s = p(s,19,101) in let s = p(s,20,110) in let s = p(s,21,116) in let s = p(s,22,10) in let s = p(s,23,91) in
  let s = p(s,24,100) in let s = p(s,25,98) in let s = p(s,26,93) in let s = p(s,27,10) in let s = p(s,28,112) in let s = p(s,29,117) in
  let s = p(s,30,108) in let s = p(s,31,108) in let s = p(s,32,100) in let s = p(s,33,111) in let s = p(s,34,119) in let s = p(s,35,110) in
  let s = p(s,36,95) in let s = p(s,37,116) in let s = p(s,38,121) in let s = p(s,39,112) in let s = p(s,40,101) in let s = p(s,41,32) in
  let s = p(s,42,61) in let s = p(s,43,32) in let s = p(s,44,49) in let s = p(s,45,10) in
  run_case(s, 15, 46, 0);

fn t16(s:ints) -> ints =
  let s = p(s,0,91) in let s = p(s,1,115) in let s = p(s,2,49) in let s = p(s,3,93) in let s = p(s,4,10) in let s = p(s,5,67) in
  let s = p(s,6,72) in let s = p(s,7,65) in let s = p(s,8,82) in let s = p(s,9,83) in let s = p(s,10,69) in let s = p(s,11,84) in
  let s = p(s,12,32) in let s = p(s,13,61) in let s = p(s,14,32) in let s = p(s,15,85) in let s = p(s,16,84) in let s = p(s,17,70) in
  let s = p(s,18,45) in let s = p(s,19,56) in let s = p(s,20,10) in let s = p(s,21,91) in let s = p(s,22,115) in let s = p(s,23,50) in
  let s = p(s,24,93) in let s = p(s,25,10) in let s = p(s,26,84) in let s = p(s,27,82) in let s = p(s,28,85) in let s = p(s,29,78) in
  let s = p(s,30,67) in let s = p(s,31,65) in let s = p(s,32,84) in let s = p(s,33,69) in let s = p(s,34,32) in let s = p(s,35,61) in
  let s = p(s,36,32) in let s = p(s,37,49) in let s = p(s,38,48) in let s = p(s,39,48) in let s = p(s,40,10) in
  run_case(s, 16, 41, 0);

fn t17(s:ints) -> ints =
  let s = p(s,0,91) in let s = p(s,1,115) in let s = p(s,2,49) in let s = p(s,3,93) in let s = p(s,4,10) in let s = p(s,5,100) in
  let s = p(s,6,105) in let s = p(s,7,115) in let s = p(s,8,97) in let s = p(s,9,98) in let s = p(s,10,108) in let s = p(s,11,101) in
  let s = p(s,12,100) in let s = p(s,13,32) in let s = p(s,14,61) in let s = p(s,15,32) in let s = p(s,16,48) in let s = p(s,17,10) in
  let s = p(s,18,35) in let s = p(s,19,32) in let s = p(s,20,105) in let s = p(s,21,110) in let s = p(s,22,108) in let s = p(s,23,105) in
  let s = p(s,24,110) in let s = p(s,25,101) in let s = p(s,26,10) in let s = p(s,27,59) in let s = p(s,28,32) in let s = p(s,29,99) in
  let s = p(s,30,111) in let s = p(s,31,109) in let s = p(s,32,109) in let s = p(s,33,101) in let s = p(s,34,110) in let s = p(s,35,116) in
  let s = p(s,36,10) in let s = p(s,37,75) in let s = p(s,38,86) in let s = p(s,39,95) in let s = p(s,40,77) in let s = p(s,41,79) in
  let s = p(s,42,68) in let s = p(s,43,69) in let s = p(s,44,32) in let s = p(s,45,61) in let s = p(s,46,32) in let s = p(s,47,97) in
  let s = p(s,48,117) in let s = p(s,49,116) in let s = p(s,50,111) in let s = p(s,51,10) in
  run_case(s, 17, 52, 0);

fn t18(s:ints) -> ints =
  let s = p(s,0,91) in let s = p(s,1,115) in let s = p(s,2,49) in let s = p(s,3,93) in let s = p(s,4,10) in let s = p(s,5,84) in
  let s = p(s,6,73) in let s = p(s,7,77) in let s = p(s,8,69) in let s = p(s,9,95) in let s = p(s,10,80) in let s = p(s,11,82) in
  let s = p(s,12,69) in let s = p(s,13,70) in let s = p(s,14,73) in let s = p(s,15,88) in let s = p(s,16,32) in let s = p(s,17,61) in
  let s = p(s,18,32) in let s = p(s,19,94) in let s = p(s,20,10) in let s = p(s,21,84) in let s = p(s,22,73) in let s = p(s,23,77) in
  let s = p(s,24,69) in let s = p(s,25,95) in let s = p(s,26,70) in let s = p(s,27,79) in let s = p(s,28,82) in let s = p(s,29,77) in
  let s = p(s,30,65) in let s = p(s,31,84) in let s = p(s,32,32) in let s = p(s,33,61) in let s = p(s,34,32) in let s = p(s,35,37) in
  let s = p(s,36,115) in let s = p(s,37,10) in
  run_case(s, 18, 38, 0);

fn t19(s:ints) -> ints =
  let s = p(s,0,91) in let s = p(s,1,115) in let s = p(s,2,49) in let s = p(s,3,93) in let s = p(s,4,10) in let s = p(s,5,76) in
  let s = p(s,6,73) in let s = p(s,7,78) in let s = p(s,8,69) in let s = p(s,9,95) in let s = p(s,10,66) in let s = p(s,11,82) in
  let s = p(s,12,69) in let s = p(s,13,65) in let s = p(s,14,75) in let s = p(s,15,69) in let s = p(s,16,82) in let s = p(s,17,32) in
  let s = p(s,18,61) in let s = p(s,19,32) in let s = p(s,20,92) in let s = p(s,21,110) in let s = p(s,22,10) in let s = p(s,23,77) in
  let s = p(s,24,65) in let s = p(s,25,88) in let s = p(s,26,95) in let s = p(s,27,84) in let s = p(s,28,73) in let s = p(s,29,77) in
  let s = p(s,30,69) in let s = p(s,31,83) in let s = p(s,32,84) in let s = p(s,33,65) in let s = p(s,34,77) in let s = p(s,35,80) in
  let s = p(s,36,95) in let s = p(s,37,76) in let s = p(s,38,79) in let s = p(s,39,79) in let s = p(s,40,75) in let s = p(s,41,65) in
  let s = p(s,42,72) in let s = p(s,43,69) in let s = p(s,44,65) in let s = p(s,45,68) in let s = p(s,46,32) in let s = p(s,47,61) in
  let s = p(s,48,32) in let s = p(s,49,50) in let s = p(s,50,48) in let s = p(s,51,10) in
  run_case(s, 19, 52, 0);

fn t20(s:ints) -> ints =
  let s = p(s,0,91) in let s = p(s,1,100) in let s = p(s,2,49) in let s = p(s,3,93) in let s = p(s,4,10) in let s = p(s,5,100) in
  let s = p(s,6,101) in let s = p(s,7,115) in let s = p(s,8,99) in let s = p(s,9,114) in let s = p(s,10,105) in let s = p(s,11,112) in
  let s = p(s,12,116) in let s = p(s,13,105) in let s = p(s,14,111) in let s = p(s,15,110) in let s = p(s,16,32) in let s = p(s,17,61) in
  let s = p(s,18,32) in let s = p(s,19,108) in let s = p(s,20,111) in let s = p(s,21,103) in let s = p(s,22,32) in let s = p(s,23,35) in
  let s = p(s,24,32) in let s = p(s,25,104) in let s = p(s,26,97) in let s = p(s,27,115) in let s = p(s,28,104) in let s = p(s,29,32) in
  let s = p(s,30,105) in let s = p(s,31,110) in let s = p(s,32,32) in let s = p(s,33,118) in let s = p(s,34,97) in let s = p(s,35,108) in
  let s = p(s,36,117) in let s = p(s,37,101) in let s = p(s,38,10) in
  run_case(s, 20, 39, 0);

fn t21(s:ints) -> ints =
  let s = p(s,0,100) in let s = p(s,1,101) in let s = p(s,2,115) in let s = p(s,3,99) in let s = p(s,4,114) in let s = p(s,5,105) in
  let s = p(s,6,112) in let s = p(s,7,116) in let s = p(s,8,105) in let s = p(s,9,111) in let s = p(s,10,110) in let s = p(s,11,61) in
  let s = p(s,12,100) in let s = p(s,13,10) in let s = p(s,14,99) in let s = p(s,15,97) in let s = p(s,16,116) in let s = p(s,17,101) in
  let s = p(s,18,103) in let s = p(s,19,111) in let s = p(s,20,114) in let s = p(s,21,121) in let s = p(s,22,61) in let s = p(s,23,99) in
  let s = p(s,24,10) in let s = p(s,25,100) in let s = p(s,26,105) in let s = p(s,27,115) in let s = p(s,28,97) in let s = p(s,29,98) in
  let s = p(s,30,108) in let s = p(s,31,101) in let s = p(s,32,100) in let s = p(s,33,61) in let s = p(s,34,48) in let s = p(s,35,10) in
  let s = p(s,36,112) in let s = p(s,37,117) in let s = p(s,38,108) in let s = p(s,39,108) in let s = p(s,40,100) in let s = p(s,41,111) in
  let s = p(s,42,119) in let s = p(s,43,110) in let s = p(s,44,95) in let s = p(s,45,116) in let s = p(s,46,121) in let s = p(s,47,112) in
  let s = p(s,48,101) in let s = p(s,49,61) in let s = p(s,50,49) in let s = p(s,51,10) in let s = p(s,52,83) in let s = p(s,53,72) in
  let s = p(s,54,79) in let s = p(s,55,85) in let s = p(s,56,76) in let s = p(s,57,68) in let s = p(s,58,95) in let s = p(s,59,76) in
  let s = p(s,60,73) in let s = p(s,61,78) in let s = p(s,62,69) in let s = p(s,63,77) in let s = p(s,64,69) in let s = p(s,65,82) in
  let s = p(s,66,71) in let s = p(s,67,69) in let s = p(s,68,61) in let s = p(s,69,48) in let s = p(s,70,10) in let s = p(s,71,76) in
  let s = p(s,72,73) in let s = p(s,73,78) in let s = p(s,74,69) in let s = p(s,75,95) in let s = p(s,76,66) in let s = p(s,77,82) in
  let s = p(s,78,69) in let s = p(s,79,65) in let s = p(s,80,75) in let s = p(s,81,69) in let s = p(s,82,82) in let s = p(s,83,61) in
  let s = p(s,84,110) in let s = p(s,85,10) in let s = p(s,86,84) in let s = p(s,87,73) in let s = p(s,88,77) in let s = p(s,89,69) in
  let s = p(s,90,95) in let s = p(s,91,70) in let s = p(s,92,79) in let s = p(s,93,82) in let s = p(s,94,77) in let s = p(s,95,65) in
  let s = p(s,96,84) in let s = p(s,97,61) in let s = p(s,98,115) in let s = p(s,99,10) in let s = p(s,100,84) in let s = p(s,101,73) in
  let s = p(s,102,77) in let s = p(s,103,69) in let s = p(s,104,95) in let s = p(s,105,80) in let s = p(s,106,82) in let s = p(s,107,69) in
  let s = p(s,108,70) in let s = p(s,109,73) in let s = p(s,110,88) in let s = p(s,111,61) in let s = p(s,112,112) in let s = p(s,113,10) in
  let s = p(s,114,84) in let s = p(s,115,82) in let s = p(s,116,85) in let s = p(s,117,78) in let s = p(s,118,67) in let s = p(s,119,65) in
  let s = p(s,120,84) in let s = p(s,121,69) in let s = p(s,122,61) in let s = p(s,123,57) in let s = p(s,124,10) in let s = p(s,125,67) in
  let s = p(s,126,72) in let s = p(s,127,65) in let s = p(s,128,82) in let s = p(s,129,83) in let s = p(s,130,69) in let s = p(s,131,84) in
  let s = p(s,132,61) in let s = p(s,133,117) in let s = p(s,134,10) in let s = p(s,135,75) in let s = p(s,136,86) in let s = p(s,137,95) in
  let s = p(s,138,77) in let s = p(s,139,79) in let s = p(s,140,68) in let s = p(s,141,69) in let s = p(s,142,61) in let s = p(s,143,106) in
  let s = p(s,144,10) in
  run_case(s, 21, 145, 0);

fn t22(s:ints) -> ints =
  let s = p(s,0,10) in let s = p(s,1,10) in let s = p(s,2,35) in let s = p(s,3,32) in let s = p(s,4,111) in let s = p(s,5,110) in
  let s = p(s,6,108) in let s = p(s,7,121) in let s = p(s,8,32) in let s = p(s,9,99) in let s = p(s,10,111) in let s = p(s,11,109) in
  let s = p(s,12,109) in let s = p(s,13,101) in let s = p(s,14,110) in let s = p(s,15,116) in let s = p(s,16,115) in let s = p(s,17,10) in
  let s = p(s,18,59) in let s = p(s,19,32) in let s = p(s,20,115) in let s = p(s,21,101) in let s = p(s,22,99) in let s = p(s,23,111) in
  let s = p(s,24,110) in let s = p(s,25,100) in let s = p(s,26,32) in let s = p(s,27,99) in let s = p(s,28,111) in let s = p(s,29,109) in
  let s = p(s,30,109) in let s = p(s,31,101) in let s = p(s,32,110) in let s = p(s,33,116) in let s = p(s,34,10) in
  run_case(s, 22, 35, 8);

fn t23(s:ints) -> ints =
  let s = p(s,0,67) in let s = p(s,1,72) in let s = p(s,2,65) in let s = p(s,3,82) in let s = p(s,4,83) in let s = p(s,5,69) in
  let s = p(s,6,84) in let s = p(s,7,32) in let s = p(s,8,32) in let s = p(s,9,32) in let s = p(s,10,61) in let s = p(s,11,32) in
  let s = p(s,12,65) in let s = p(s,13,83) in let s = p(s,14,67) in let s = p(s,15,73) in let s = p(s,16,73) in
  run_case(s, 23, 17, 0);

fn t24(s:ints) -> ints =
  let s = p(s,0,117) in let s = p(s,1,110) in let s = p(s,2,107) in let s = p(s,3,110) in let s = p(s,4,111) in let s = p(s,5,119) in
  let s = p(s,6,110) in let s = p(s,7,75) in let s = p(s,8,101) in let s = p(s,9,121) in let s = p(s,10,32) in let s = p(s,11,61) in
  let s = p(s,12,32) in let s = p(s,13,49) in let s = p(s,14,10) in
  run_case(s, 24, 15, 5);

fn t25(s:ints) -> ints =
  let s = p(s,0,99) in let s = p(s,1,104) in let s = p(s,2,97) in let s = p(s,3,114) in let s = p(s,4,115) in let s = p(s,5,101) in
  let s = p(s,6,116) in let s = p(s,7,32) in let s = p(s,8,61) in let s = p(s,9,32) in let s = p(s,10,85) in let s = p(s,11,84) in
  let s = p(s,12,70) in let s = p(s,13,45) in let s = p(s,14,56) in let s = p(s,15,10) in
  run_case(s, 25, 16, 5);

fn t26(s:ints) -> ints =
  let s = p(s,0,107) in let s = p(s,1,118) in let s = p(s,2,95) in let s = p(s,3,109) in let s = p(s,4,111) in let s = p(s,5,100) in
  let s = p(s,6,101) in let s = p(s,7,32) in let s = p(s,8,61) in let s = p(s,9,32) in let s = p(s,10,106) in let s = p(s,11,115) in
  let s = p(s,12,111) in let s = p(s,13,110) in let s = p(s,14,10) in
  run_case(s, 26, 15, 5);

fn t27(s:ints) -> ints =
  let s = p(s,0,116) in let s = p(s,1,114) in let s = p(s,2,117) in let s = p(s,3,110) in let s = p(s,4,99) in let s = p(s,5,97) in
  let s = p(s,6,116) in let s = p(s,7,101) in let s = p(s,8,32) in let s = p(s,9,61) in let s = p(s,10,32) in let s = p(s,11,49) in
  let s = p(s,12,48) in let s = p(s,13,48) in let s = p(s,14,10) in
  run_case(s, 27, 15, 5);

fn t28(s:ints) -> ints =
  let s = p(s,0,109) in let s = p(s,1,97) in let s = p(s,2,120) in let s = p(s,3,95) in let s = p(s,4,101) in let s = p(s,5,118) in
  let s = p(s,6,101) in let s = p(s,7,110) in let s = p(s,8,116) in let s = p(s,9,115) in let s = p(s,10,32) in let s = p(s,11,61) in
  let s = p(s,12,32) in let s = p(s,13,49) in let s = p(s,14,48) in let s = p(s,15,10) in
  run_case(s, 28, 16, 5);

fn t29(s:ints) -> ints =
  let s = p(s,0,67) in let s = p(s,1,72) in let s = p(s,2,65) in let s = p(s,3,82) in let s = p(s,4,83) in let s = p(s,5,69) in
  let s = p(s,6,84) in let s = p(s,7,32) in let s = p(s,8,61) in let s = p(s,9,32) in let s = p(s,10,85) in let s = p(s,11,84) in
  let s = p(s,12,70) in let s = p(s,13,45) in let s = p(s,14,56) in let s = p(s,15,10) in let s = p(s,16,67) in let s = p(s,17,72) in
  let s = p(s,18,65) in let s = p(s,19,82) in let s = p(s,20,83) in let s = p(s,21,69) in let s = p(s,22,84) in let s = p(s,23,32) in
  let s = p(s,24,61) in let s = p(s,25,32) in let s = p(s,26,65) in let s = p(s,27,83) in let s = p(s,28,67) in let s = p(s,29,73) in
  let s = p(s,30,73) in let s = p(s,31,10) in
  run_case(s, 29, 32, 6);

fn t30(s:ints) -> ints =
  let s = p(s,0,84) in let s = p(s,1,82) in let s = p(s,2,85) in let s = p(s,3,78) in let s = p(s,4,67) in let s = p(s,5,65) in
  let s = p(s,6,84) in let s = p(s,7,69) in let s = p(s,8,32) in let s = p(s,9,61) in let s = p(s,10,32) in let s = p(s,11,49) in
  let s = p(s,12,13) in let s = p(s,13,10) in let s = p(s,14,100) in let s = p(s,15,105) in let s = p(s,16,115) in let s = p(s,17,97) in
  let s = p(s,18,98) in let s = p(s,19,108) in let s = p(s,20,101) in let s = p(s,21,100) in let s = p(s,22,32) in let s = p(s,23,61) in
  let s = p(s,24,32) in let s = p(s,25,48) in let s = p(s,26,13) in let s = p(s,27,10) in let s = p(s,28,84) in let s = p(s,29,82) in
  let s = p(s,30,85) in let s = p(s,31,78) in let s = p(s,32,67) in let s = p(s,33,65) in let s = p(s,34,84) in let s = p(s,35,69) in
  let s = p(s,36,32) in let s = p(s,37,61) in let s = p(s,38,32) in let s = p(s,39,50) in let s = p(s,40,13) in let s = p(s,41,10) in
  run_case(s, 30, 42, 6);

fn t31(s:ints) -> ints =
  let s = p(s,0,75) in let s = p(s,1,86) in let s = p(s,2,95) in let s = p(s,3,77) in let s = p(s,4,79) in let s = p(s,5,68) in
  let s = p(s,6,69) in let s = p(s,7,32) in let s = p(s,8,61) in let s = p(s,9,32) in let s = p(s,10,106) in let s = p(s,11,115) in
  let s = p(s,12,111) in let s = p(s,13,110) in let s = p(s,14,10) in let s = p(s,15,75) in let s = p(s,16,86) in let s = p(s,17,95) in
  let s = p(s,18,77) in let s = p(s,19,79) in let s = p(s,20,68) in let s = p(s,21,69) in let s = p(s,22,32) in let s = p(s,23,61) in
  let s = p(s,24,32) in let s = p(s,25,110) in let s = p(s,26,111) in let s = p(s,27,110) in let s = p(s,28,101) in let s = p(s,29,10) in
  run_case(s, 31, 30, 6);

fn t32(s:ints) -> ints =
  let s = p(s,0,91) in let s = p(s,1,115) in let s = p(s,2,49) in let s = p(s,3,93) in let s = p(s,4,10) in let s = p(s,5,99) in
  let s = p(s,6,97) in let s = p(s,7,116) in let s = p(s,8,101) in let s = p(s,9,103) in let s = p(s,10,111) in let s = p(s,11,114) in
  let s = p(s,12,121) in let s = p(s,13,32) in let s = p(s,14,61) in let s = p(s,15,32) in let s = p(s,16,97) in let s = p(s,17,10) in
  let s = p(s,18,99) in let s = p(s,19,97) in let s = p(s,20,116) in let s = p(s,21,101) in let s = p(s,22,103) in let s = p(s,23,111) in
  let s = p(s,24,114) in let s = p(s,25,121) in let s = p(s,26,32) in let s = p(s,27,61) in let s = p(s,28,32) in let s = p(s,29,98) in
  let s = p(s,30,10) in
  run_case(s, 32, 31, 6);

fn t33(s:ints) -> ints =
  let s = p(s,0,67) in let s = p(s,1,72) in let s = p(s,2,65) in let s = p(s,3,82) in let s = p(s,4,83) in let s = p(s,5,69) in
  let s = p(s,6,84) in let s = p(s,7,9) in let s = p(s,8,61) in let s = p(s,9,32) in let s = p(s,10,85) in let s = p(s,11,84) in
  let s = p(s,12,70) in let s = p(s,13,45) in let s = p(s,14,56) in let s = p(s,15,10) in
  run_case(s, 33, 16, 2);

fn t34(s:ints) -> ints =
  let s = p(s,0,67) in let s = p(s,1,72) in let s = p(s,2,65) in let s = p(s,3,82) in let s = p(s,4,83) in let s = p(s,5,69) in
  let s = p(s,6,84) in let s = p(s,7,32) in let s = p(s,8,61) in let s = p(s,9,32) in let s = p(s,10,120) in let s = p(s,11,1) in
  let s = p(s,12,121) in let s = p(s,13,10) in
  run_case(s, 34, 14, 1);

fn t35(s:ints) -> ints =
  let s = p(s,0,67) in let s = p(s,1,72) in let s = p(s,2,65) in let s = p(s,3,82) in let s = p(s,4,83) in let s = p(s,5,69) in
  let s = p(s,6,84) in let s = p(s,7,32) in let s = p(s,8,61) in let s = p(s,9,32) in let s = p(s,10,120) in let s = p(s,11,127) in
  let s = p(s,12,121) in let s = p(s,13,10) in
  run_case(s, 35, 14, 1);

fn t36(s:ints) -> ints =
  let s = p(s,0,67) in let s = p(s,1,72) in let s = p(s,2,65) in let s = p(s,3,82) in let s = p(s,4,83) in let s = p(s,5,69) in
  let s = p(s,6,84) in let s = p(s,7,32) in let s = p(s,8,61) in let s = p(s,9,32) in let s = p(s,10,97) in let s = p(s,11,13) in
  let s = p(s,12,84) in let s = p(s,13,82) in let s = p(s,14,85) in let s = p(s,15,78) in let s = p(s,16,67) in let s = p(s,17,65) in
  let s = p(s,18,84) in let s = p(s,19,69) in let s = p(s,20,32) in let s = p(s,21,61) in let s = p(s,22,32) in let s = p(s,23,49) in
  let s = p(s,24,10) in
  run_case(s, 36, 25, 7);

fn t37(s:ints) -> ints =
  let s = p(s,0,84) in let s = p(s,1,82) in let s = p(s,2,85) in let s = p(s,3,78) in let s = p(s,4,67) in let s = p(s,5,65) in
  let s = p(s,6,84) in let s = p(s,7,69) in let s = p(s,8,32) in let s = p(s,9,61) in let s = p(s,10,32) in let s = p(s,11,49) in
  let s = p(s,12,13) in
  run_case(s, 37, 13, 7);

fn t38(s:ints) -> ints =
  let s = p(s,0,91) in let s = p(s,1,93) in let s = p(s,2,10) in
  run_case(s, 38, 3, 8);

fn t39(s:ints) -> ints =
  let s = p(s,0,91) in let s = p(s,1,117) in let s = p(s,2,110) in let s = p(s,3,99) in let s = p(s,4,108) in let s = p(s,5,111) in
  let s = p(s,6,115) in let s = p(s,7,101) in let s = p(s,8,100) in let s = p(s,9,10) in
  run_case(s, 39, 10, 4);

fn t40(s:ints) -> ints =
  let s = p(s,0,67) in let s = p(s,1,72) in let s = p(s,2,65) in let s = p(s,3,82) in let s = p(s,4,83) in let s = p(s,5,69) in
  let s = p(s,6,84) in let s = p(s,7,10) in
  run_case(s, 40, 8, 4);

fn t41(s:ints) -> ints =
  let s = p(s,0,61) in let s = p(s,1,32) in let s = p(s,2,118) in let s = p(s,3,97) in let s = p(s,4,108) in let s = p(s,5,117) in
  let s = p(s,6,101) in let s = p(s,7,10) in
  run_case(s, 41, 8, 3);

fn t42(s:ints) -> ints =
  let s = p(s,0,98) in let s = p(s,1,97) in let s = p(s,2,100) in let s = p(s,3,32) in let s = p(s,4,107) in let s = p(s,5,101) in
  let s = p(s,6,121) in let s = p(s,7,32) in let s = p(s,8,61) in let s = p(s,9,32) in let s = p(s,10,49) in let s = p(s,11,10) in
  run_case(s, 42, 12, 4);

fn t43(s:ints) -> ints =
  let s = p(s,0,67) in let s = p(s,1,72) in let s = p(s,2,65) in let s = p(s,3,82) in let s = p(s,4,83) in let s = p(s,5,69) in
  let s = p(s,6,84) in let s = p(s,7,32) in let s = p(s,8,61) in let s = p(s,9,32) in let s = p(s,10,49) in let s = p(s,11,10) in
  let s = p(s,12,84) in let s = p(s,13,82) in let s = p(s,14,85) in let s = p(s,15,78) in let s = p(s,16,67) in let s = p(s,17,65) in
  let s = p(s,18,84) in let s = p(s,19,69) in let s = p(s,20,32) in let s = p(s,21,61) in let s = p(s,22,32) in let s = p(s,23,50) in
  let s = p(s,24,10) in let s = p(s,25,0) in let s = p(s,26,10) in
  run_case(s, 43, 27, 1);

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
  wr(s, 7, 1397773140);

fn main(s:ints) -> ints =
  finish_main(iterate(sum_pass_step, 44, wr(run_all_d(run_all_c(run_all_b(run_all_a(s)))), 1, 0), 0));
