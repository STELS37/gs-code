// splunk_segmenters_conf_hdr_pure_gs_gate.gs
// Pure-GS zero-libc ELF64 validator for Splunk segmenters.conf headers.
// Allowlisted keys (12):
//   1  MAJOR                     (bit 1)
//   2  MINOR                     (bit 2)
//   3  FILTER                    (bit 4)
//   4  INTER                     (bit 8)
//   5  LOOKAHEAD                 (bit 16)
//   6  MAX_LEN                   (bit 32)
//   7  MIN_LEN                   (bit 64)
//   8  INDEXED_TOKENS            (bit 128)
//   9  DEFAULT                   (bit 256)
//  10  DISABLED                  (bit 512)
//  11  WORDS_ONLY                (bit 1024)
//  12  DESCRIPTION               (bit 2048)
// Magic header: 0x53505347 ("SPSG" = 1397773127)

fn rd(s:ints, i:int) -> int = ints_get(s, i, 0);
fn wr(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn is_key_char(c:int) -> int =
  ((c >= 97) && (c <= 122)) ? 1 :
  ((c >= 65) && (c <= 90)) ? 1 :
  ((c >= 48) && (c <= 57)) ? 1 :
  (c == 95) ? 1 : (c == 45) ? 1 : (c == 46) ? 1 : 0;

fn kb(s:ints, j:int) -> int = rd(s, 216 + j);

fn is_k1(s:ints, l:int) -> int =
  (l != 5) ? 0 : ((kb(s,0)==77)&&(kb(s,1)==65)&&(kb(s,2)==74)&&(kb(s,3)==79)&&(kb(s,4)==82)) ? 1 : 0;

fn is_k2(s:ints, l:int) -> int =
  (l != 5) ? 0 : ((kb(s,0)==77)&&(kb(s,1)==73)&&(kb(s,2)==78)&&(kb(s,3)==79)&&(kb(s,4)==82)) ? 1 : 0;

fn is_k3(s:ints, l:int) -> int =
  (l != 6) ? 0 : ((kb(s,0)==70)&&(kb(s,1)==73)&&(kb(s,2)==76)&&(kb(s,3)==84)&&(kb(s,4)==69)&&(kb(s,5)==82)) ? 1 : 0;

fn is_k4(s:ints, l:int) -> int =
  (l != 5) ? 0 : ((kb(s,0)==73)&&(kb(s,1)==78)&&(kb(s,2)==84)&&(kb(s,3)==69)&&(kb(s,4)==82)) ? 1 : 0;

fn is_k5(s:ints, l:int) -> int =
  (l != 9) ? 0 : ((kb(s,0)==76)&&(kb(s,1)==79)&&(kb(s,2)==79)&&(kb(s,3)==75)&&(kb(s,4)==65)&&(kb(s,5)==72)&&(kb(s,6)==69)&&(kb(s,7)==65)&&(kb(s,8)==68)) ? 1 : 0;

fn is_k6(s:ints, l:int) -> int =
  (l != 7) ? 0 : ((kb(s,0)==77)&&(kb(s,1)==65)&&(kb(s,2)==88)&&(kb(s,3)==95)&&(kb(s,4)==76)&&(kb(s,5)==69)&&(kb(s,6)==78)) ? 1 : 0;

fn is_k7(s:ints, l:int) -> int =
  (l != 7) ? 0 : ((kb(s,0)==77)&&(kb(s,1)==73)&&(kb(s,2)==78)&&(kb(s,3)==95)&&(kb(s,4)==76)&&(kb(s,5)==69)&&(kb(s,6)==78)) ? 1 : 0;

fn is_k8(s:ints, l:int) -> int =
  (l != 14) ? 0 : ((kb(s,0)==73)&&(kb(s,1)==78)&&(kb(s,2)==68)&&(kb(s,3)==69)&&(kb(s,4)==88)&&(kb(s,5)==69)&&(kb(s,6)==68)&&(kb(s,7)==95)&&(kb(s,8)==84)&&(kb(s,9)==79)&&(kb(s,10)==75)&&(kb(s,11)==69)&&(kb(s,12)==78)&&(kb(s,13)==83)) ? 1 : 0;

fn is_k9(s:ints, l:int) -> int =
  (l != 7) ? 0 : ((kb(s,0)==68)&&(kb(s,1)==69)&&(kb(s,2)==70)&&(kb(s,3)==65)&&(kb(s,4)==85)&&(kb(s,5)==76)&&(kb(s,6)==84)) ? 1 : 0;

fn is_k10(s:ints, l:int) -> int =
  (l != 8) ? 0 : ((kb(s,0)==68)&&(kb(s,1)==73)&&(kb(s,2)==83)&&(kb(s,3)==65)&&(kb(s,4)==66)&&(kb(s,5)==76)&&(kb(s,6)==69)&&(kb(s,7)==68)) ? 1 : 0;

fn is_k11(s:ints, l:int) -> int =
  (l != 10) ? 0 : ((kb(s,0)==87)&&(kb(s,1)==79)&&(kb(s,2)==82)&&(kb(s,3)==68)&&(kb(s,4)==83)&&(kb(s,5)==95)&&(kb(s,6)==79)&&(kb(s,7)==78)&&(kb(s,8)==76)&&(kb(s,9)==89)) ? 1 : 0;

fn is_k12(s:ints, l:int) -> int =
  (l != 11) ? 0 : ((kb(s,0)==68)&&(kb(s,1)==69)&&(kb(s,2)==83)&&(kb(s,3)==67)&&(kb(s,4)==82)&&(kb(s,5)==73)&&(kb(s,6)==80)&&(kb(s,7)==84)&&(kb(s,8)==73)&&(kb(s,9)==79)&&(kb(s,10)==78)) ? 1 : 0;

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
  let s = p(s,0,77) in let s = p(s,1,65) in let s = p(s,2,74) in let s = p(s,3,79) in let s = p(s,4,82) in let s = p(s,5,32) in
  let s = p(s,6,61) in let s = p(s,7,32) in let s = p(s,8,91) in let s = p(s,9,93) in let s = p(s,10,32) in let s = p(s,11,60) in
  let s = p(s,12,62) in let s = p(s,13,40) in let s = p(s,14,41) in let s = p(s,15,10) in
  run_case(s, 0, 16, 0);

fn t1(s:ints) -> ints =
  let s = p(s,0,77) in let s = p(s,1,73) in let s = p(s,2,78) in let s = p(s,3,79) in let s = p(s,4,82) in let s = p(s,5,32) in
  let s = p(s,6,61) in let s = p(s,7,32) in let s = p(s,8,47) in let s = p(s,9,32) in let s = p(s,10,58) in let s = p(s,11,32) in
  let s = p(s,12,61) in let s = p(s,13,32) in let s = p(s,14,64) in let s = p(s,15,10) in
  run_case(s, 1, 16, 0);

fn t2(s:ints) -> ints =
  let s = p(s,0,70) in let s = p(s,1,73) in let s = p(s,2,76) in let s = p(s,3,84) in let s = p(s,4,69) in let s = p(s,5,82) in
  let s = p(s,6,32) in let s = p(s,7,61) in let s = p(s,8,32) in let s = p(s,9,94) in let s = p(s,10,92) in let s = p(s,11,115) in
  let s = p(s,12,42) in let s = p(s,13,92) in let s = p(s,14,119) in let s = p(s,15,43) in let s = p(s,16,10) in
  run_case(s, 2, 17, 0);

fn t3(s:ints) -> ints =
  let s = p(s,0,73) in let s = p(s,1,78) in let s = p(s,2,84) in let s = p(s,3,69) in let s = p(s,4,82) in let s = p(s,5,32) in
  let s = p(s,6,61) in let s = p(s,7,32) in let s = p(s,8,48) in let s = p(s,9,10) in
  run_case(s, 3, 10, 0);

fn t4(s:ints) -> ints =
  let s = p(s,0,76) in let s = p(s,1,79) in let s = p(s,2,79) in let s = p(s,3,75) in let s = p(s,4,65) in let s = p(s,5,72) in
  let s = p(s,6,69) in let s = p(s,7,65) in let s = p(s,8,68) in let s = p(s,9,32) in let s = p(s,10,61) in let s = p(s,11,32) in
  let s = p(s,12,49) in let s = p(s,13,48) in let s = p(s,14,48) in let s = p(s,15,10) in
  run_case(s, 4, 16, 0);

fn t5(s:ints) -> ints =
  let s = p(s,0,77) in let s = p(s,1,65) in let s = p(s,2,88) in let s = p(s,3,95) in let s = p(s,4,76) in let s = p(s,5,69) in
  let s = p(s,6,78) in let s = p(s,7,32) in let s = p(s,8,61) in let s = p(s,9,32) in let s = p(s,10,50) in let s = p(s,11,53) in
  let s = p(s,12,54) in let s = p(s,13,10) in
  run_case(s, 5, 14, 0);

fn t6(s:ints) -> ints =
  let s = p(s,0,77) in let s = p(s,1,73) in let s = p(s,2,78) in let s = p(s,3,95) in let s = p(s,4,76) in let s = p(s,5,69) in
  let s = p(s,6,78) in let s = p(s,7,32) in let s = p(s,8,61) in let s = p(s,9,32) in let s = p(s,10,50) in let s = p(s,11,10) in
  run_case(s, 6, 12, 0);

fn t7(s:ints) -> ints =
  let s = p(s,0,73) in let s = p(s,1,78) in let s = p(s,2,68) in let s = p(s,3,69) in let s = p(s,4,88) in let s = p(s,5,69) in
  let s = p(s,6,68) in let s = p(s,7,95) in let s = p(s,8,84) in let s = p(s,9,79) in let s = p(s,10,75) in let s = p(s,11,69) in
  let s = p(s,12,78) in let s = p(s,13,83) in let s = p(s,14,32) in let s = p(s,15,61) in let s = p(s,16,32) in let s = p(s,17,49) in
  let s = p(s,18,10) in
  run_case(s, 7, 19, 0);

fn t8(s:ints) -> ints =
  let s = p(s,0,68) in let s = p(s,1,69) in let s = p(s,2,70) in let s = p(s,3,65) in let s = p(s,4,85) in let s = p(s,5,76) in
  let s = p(s,6,84) in let s = p(s,7,32) in let s = p(s,8,61) in let s = p(s,9,32) in let s = p(s,10,49) in let s = p(s,11,10) in
  run_case(s, 8, 12, 0);

fn t9(s:ints) -> ints =
  let s = p(s,0,68) in let s = p(s,1,73) in let s = p(s,2,83) in let s = p(s,3,65) in let s = p(s,4,66) in let s = p(s,5,76) in
  let s = p(s,6,69) in let s = p(s,7,68) in let s = p(s,8,32) in let s = p(s,9,61) in let s = p(s,10,32) in let s = p(s,11,48) in
  let s = p(s,12,10) in
  run_case(s, 9, 13, 0);

fn t10(s:ints) -> ints =
  let s = p(s,0,87) in let s = p(s,1,79) in let s = p(s,2,82) in let s = p(s,3,68) in let s = p(s,4,83) in let s = p(s,5,95) in
  let s = p(s,6,79) in let s = p(s,7,78) in let s = p(s,8,76) in let s = p(s,9,89) in let s = p(s,10,32) in let s = p(s,11,61) in
  let s = p(s,12,32) in let s = p(s,13,48) in let s = p(s,14,10) in
  run_case(s, 10, 15, 0);

fn t11(s:ints) -> ints =
  let s = p(s,0,68) in let s = p(s,1,69) in let s = p(s,2,83) in let s = p(s,3,67) in let s = p(s,4,82) in let s = p(s,5,73) in
  let s = p(s,6,80) in let s = p(s,7,84) in let s = p(s,8,73) in let s = p(s,9,79) in let s = p(s,10,78) in let s = p(s,11,32) in
  let s = p(s,12,61) in let s = p(s,13,32) in let s = p(s,14,83) in let s = p(s,15,116) in let s = p(s,16,97) in let s = p(s,17,110) in
  let s = p(s,18,100) in let s = p(s,19,97) in let s = p(s,20,114) in let s = p(s,21,100) in let s = p(s,22,32) in let s = p(s,23,115) in
  let s = p(s,24,101) in let s = p(s,25,103) in let s = p(s,26,109) in let s = p(s,27,101) in let s = p(s,28,110) in let s = p(s,29,116) in
  let s = p(s,30,101) in let s = p(s,31,114) in let s = p(s,32,10) in
  run_case(s, 11, 33, 0);

fn t12(s:ints) -> ints =
  let s = p(s,0,91) in let s = p(s,1,115) in let s = p(s,2,116) in let s = p(s,3,97) in let s = p(s,4,110) in let s = p(s,5,100) in
  let s = p(s,6,97) in let s = p(s,7,114) in let s = p(s,8,100) in let s = p(s,9,93) in let s = p(s,10,10) in let s = p(s,11,77) in
  let s = p(s,12,65) in let s = p(s,13,74) in let s = p(s,14,79) in let s = p(s,15,82) in let s = p(s,16,32) in let s = p(s,17,61) in
  let s = p(s,18,32) in let s = p(s,19,91) in let s = p(s,20,93) in let s = p(s,21,32) in let s = p(s,22,60) in let s = p(s,23,62) in
  let s = p(s,24,10) in let s = p(s,25,77) in let s = p(s,26,73) in let s = p(s,27,78) in let s = p(s,28,79) in let s = p(s,29,82) in
  let s = p(s,30,32) in let s = p(s,31,61) in let s = p(s,32,32) in let s = p(s,33,47) in let s = p(s,34,32) in let s = p(s,35,58) in
  let s = p(s,36,10) in
  run_case(s, 12, 37, 0);

fn t13(s:ints) -> ints =
  let s = p(s,0,91) in let s = p(s,1,102) in let s = p(s,2,117) in let s = p(s,3,108) in let s = p(s,4,108) in let s = p(s,5,93) in
  let s = p(s,6,13) in let s = p(s,7,10) in let s = p(s,8,77) in let s = p(s,9,65) in let s = p(s,10,74) in let s = p(s,11,79) in
  let s = p(s,12,82) in let s = p(s,13,32) in let s = p(s,14,61) in let s = p(s,15,32) in let s = p(s,16,91) in let s = p(s,17,93) in
  let s = p(s,18,13) in let s = p(s,19,10) in let s = p(s,20,77) in let s = p(s,21,73) in let s = p(s,22,78) in let s = p(s,23,79) in
  let s = p(s,24,82) in let s = p(s,25,32) in let s = p(s,26,61) in let s = p(s,27,32) in let s = p(s,28,59) in let s = p(s,29,13) in
  let s = p(s,30,10) in let s = p(s,31,68) in let s = p(s,32,73) in let s = p(s,33,83) in let s = p(s,34,65) in let s = p(s,35,66) in
  let s = p(s,36,76) in let s = p(s,37,69) in let s = p(s,38,68) in let s = p(s,39,32) in let s = p(s,40,61) in let s = p(s,41,32) in
  let s = p(s,42,48) in let s = p(s,43,13) in let s = p(s,44,10) in
  run_case(s, 13, 45, 0);

fn t14(s:ints) -> ints =
  let s = p(s,0,35) in let s = p(s,1,32) in let s = p(s,2,108) in let s = p(s,3,101) in let s = p(s,4,97) in let s = p(s,5,100) in
  let s = p(s,6,105) in let s = p(s,7,110) in let s = p(s,8,103) in let s = p(s,9,32) in let s = p(s,10,104) in let s = p(s,11,97) in
  let s = p(s,12,115) in let s = p(s,13,104) in let s = p(s,14,32) in let s = p(s,15,99) in let s = p(s,16,111) in let s = p(s,17,109) in
  let s = p(s,18,109) in let s = p(s,19,101) in let s = p(s,20,110) in let s = p(s,21,116) in let s = p(s,22,10) in let s = p(s,23,91) in
  let s = p(s,24,115) in let s = p(s,25,101) in let s = p(s,26,103) in let s = p(s,27,49) in let s = p(s,28,93) in let s = p(s,29,10) in
  let s = p(s,30,76) in let s = p(s,31,79) in let s = p(s,32,79) in let s = p(s,33,75) in let s = p(s,34,65) in let s = p(s,35,72) in
  let s = p(s,36,69) in let s = p(s,37,65) in let s = p(s,38,68) in let s = p(s,39,32) in let s = p(s,40,61) in let s = p(s,41,32) in
  let s = p(s,42,54) in let s = p(s,43,52) in let s = p(s,44,10) in
  run_case(s, 14, 45, 0);

fn t15(s:ints) -> ints =
  let s = p(s,0,59) in let s = p(s,1,32) in let s = p(s,2,108) in let s = p(s,3,101) in let s = p(s,4,97) in let s = p(s,5,100) in
  let s = p(s,6,105) in let s = p(s,7,110) in let s = p(s,8,103) in let s = p(s,9,32) in let s = p(s,10,115) in let s = p(s,11,101) in
  let s = p(s,12,109) in let s = p(s,13,105) in let s = p(s,14,32) in let s = p(s,15,99) in let s = p(s,16,111) in let s = p(s,17,109) in
  let s = p(s,18,109) in let s = p(s,19,101) in let s = p(s,20,110) in let s = p(s,21,116) in let s = p(s,22,10) in let s = p(s,23,91) in
  let s = p(s,24,115) in let s = p(s,25,101) in let s = p(s,26,103) in let s = p(s,27,50) in let s = p(s,28,93) in let s = p(s,29,10) in
  let s = p(s,30,77) in let s = p(s,31,65) in let s = p(s,32,88) in let s = p(s,33,95) in let s = p(s,34,76) in let s = p(s,35,69) in
  let s = p(s,36,78) in let s = p(s,37,32) in let s = p(s,38,61) in let s = p(s,39,32) in let s = p(s,40,49) in let s = p(s,41,50) in
  let s = p(s,42,56) in let s = p(s,43,10) in
  run_case(s, 15, 44, 0);

fn t16(s:ints) -> ints =
  let s = p(s,0,91) in let s = p(s,1,115) in let s = p(s,2,49) in let s = p(s,3,93) in let s = p(s,4,10) in let s = p(s,5,77) in
  let s = p(s,6,65) in let s = p(s,7,74) in let s = p(s,8,79) in let s = p(s,9,82) in let s = p(s,10,32) in let s = p(s,11,61) in
  let s = p(s,12,32) in let s = p(s,13,46) in let s = p(s,14,10) in let s = p(s,15,91) in let s = p(s,16,115) in let s = p(s,17,50) in
  let s = p(s,18,93) in let s = p(s,19,10) in let s = p(s,20,77) in let s = p(s,21,73) in let s = p(s,22,78) in let s = p(s,23,79) in
  let s = p(s,24,82) in let s = p(s,25,32) in let s = p(s,26,61) in let s = p(s,27,32) in let s = p(s,28,44) in let s = p(s,29,10) in
  run_case(s, 16, 30, 0);

fn t17(s:ints) -> ints =
  let s = p(s,0,91) in let s = p(s,1,115) in let s = p(s,2,49) in let s = p(s,3,93) in let s = p(s,4,10) in let s = p(s,5,68) in
  let s = p(s,6,73) in let s = p(s,7,83) in let s = p(s,8,65) in let s = p(s,9,66) in let s = p(s,10,76) in let s = p(s,11,69) in
  let s = p(s,12,68) in let s = p(s,13,32) in let s = p(s,14,61) in let s = p(s,15,32) in let s = p(s,16,48) in let s = p(s,17,10) in
  let s = p(s,18,35) in let s = p(s,19,32) in let s = p(s,20,105) in let s = p(s,21,110) in let s = p(s,22,108) in let s = p(s,23,105) in
  let s = p(s,24,110) in let s = p(s,25,101) in let s = p(s,26,10) in let s = p(s,27,59) in let s = p(s,28,32) in let s = p(s,29,99) in
  let s = p(s,30,111) in let s = p(s,31,109) in let s = p(s,32,109) in let s = p(s,33,101) in let s = p(s,34,110) in let s = p(s,35,116) in
  let s = p(s,36,10) in let s = p(s,37,77) in let s = p(s,38,73) in let s = p(s,39,78) in let s = p(s,40,95) in let s = p(s,41,76) in
  let s = p(s,42,69) in let s = p(s,43,78) in let s = p(s,44,32) in let s = p(s,45,61) in let s = p(s,46,32) in let s = p(s,47,49) in
  let s = p(s,48,10) in
  run_case(s, 17, 49, 0);

fn t18(s:ints) -> ints =
  let s = p(s,0,91) in let s = p(s,1,97) in let s = p(s,2,108) in let s = p(s,3,112) in let s = p(s,4,104) in let s = p(s,5,97) in
  let s = p(s,6,93) in let s = p(s,7,10) in let s = p(s,8,87) in let s = p(s,9,79) in let s = p(s,10,82) in let s = p(s,11,68) in
  let s = p(s,12,83) in let s = p(s,13,95) in let s = p(s,14,79) in let s = p(s,15,78) in let s = p(s,16,76) in let s = p(s,17,89) in
  let s = p(s,18,32) in let s = p(s,19,61) in let s = p(s,20,32) in let s = p(s,21,49) in let s = p(s,22,10) in let s = p(s,23,73) in
  let s = p(s,24,78) in let s = p(s,25,68) in let s = p(s,26,69) in let s = p(s,27,88) in let s = p(s,28,69) in let s = p(s,29,68) in
  let s = p(s,30,95) in let s = p(s,31,84) in let s = p(s,32,79) in let s = p(s,33,75) in let s = p(s,34,69) in let s = p(s,35,78) in
  let s = p(s,36,83) in let s = p(s,37,32) in let s = p(s,38,61) in let s = p(s,39,32) in let s = p(s,40,48) in let s = p(s,41,10) in
  run_case(s, 18, 42, 0);

fn t19(s:ints) -> ints =
  let s = p(s,0,91) in let s = p(s,1,99) in let s = p(s,2,117) in let s = p(s,3,115) in let s = p(s,4,116) in let s = p(s,5,111) in
  let s = p(s,6,109) in let s = p(s,7,93) in let s = p(s,8,10) in let s = p(s,9,68) in let s = p(s,10,69) in let s = p(s,11,70) in
  let s = p(s,12,65) in let s = p(s,13,85) in let s = p(s,14,76) in let s = p(s,15,84) in let s = p(s,16,32) in let s = p(s,17,61) in
  let s = p(s,18,32) in let s = p(s,19,48) in let s = p(s,20,10) in let s = p(s,21,73) in let s = p(s,22,78) in let s = p(s,23,84) in
  let s = p(s,24,69) in let s = p(s,25,82) in let s = p(s,26,32) in let s = p(s,27,61) in let s = p(s,28,32) in let s = p(s,29,49) in
  let s = p(s,30,10) in let s = p(s,31,70) in let s = p(s,32,73) in let s = p(s,33,76) in let s = p(s,34,84) in let s = p(s,35,69) in
  let s = p(s,36,82) in let s = p(s,37,32) in let s = p(s,38,61) in let s = p(s,39,32) in let s = p(s,40,46) in let s = p(s,41,42) in
  let s = p(s,42,10) in
  run_case(s, 19, 43, 0);

fn t20(s:ints) -> ints =
  let s = p(s,0,91) in let s = p(s,1,100) in let s = p(s,2,49) in let s = p(s,3,93) in let s = p(s,4,10) in let s = p(s,5,68) in
  let s = p(s,6,69) in let s = p(s,7,83) in let s = p(s,8,67) in let s = p(s,9,82) in let s = p(s,10,73) in let s = p(s,11,80) in
  let s = p(s,12,84) in let s = p(s,13,73) in let s = p(s,14,79) in let s = p(s,15,78) in let s = p(s,16,32) in let s = p(s,17,61) in
  let s = p(s,18,32) in let s = p(s,19,115) in let s = p(s,20,101) in let s = p(s,21,103) in let s = p(s,22,32) in let s = p(s,23,35) in
  let s = p(s,24,32) in let s = p(s,25,104) in let s = p(s,26,97) in let s = p(s,27,115) in let s = p(s,28,104) in let s = p(s,29,32) in
  let s = p(s,30,105) in let s = p(s,31,110) in let s = p(s,32,32) in let s = p(s,33,118) in let s = p(s,34,97) in let s = p(s,35,108) in
  let s = p(s,36,117) in let s = p(s,37,101) in let s = p(s,38,10) in
  run_case(s, 20, 39, 0);

fn t21(s:ints) -> ints =
  let s = p(s,0,77) in let s = p(s,1,65) in let s = p(s,2,74) in let s = p(s,3,79) in let s = p(s,4,82) in let s = p(s,5,61) in
  let s = p(s,6,97) in let s = p(s,7,10) in let s = p(s,8,77) in let s = p(s,9,73) in let s = p(s,10,78) in let s = p(s,11,79) in
  let s = p(s,12,82) in let s = p(s,13,61) in let s = p(s,14,98) in let s = p(s,15,10) in let s = p(s,16,70) in let s = p(s,17,73) in
  let s = p(s,18,76) in let s = p(s,19,84) in let s = p(s,20,69) in let s = p(s,21,82) in let s = p(s,22,61) in let s = p(s,23,99) in
  let s = p(s,24,10) in let s = p(s,25,73) in let s = p(s,26,78) in let s = p(s,27,84) in let s = p(s,28,69) in let s = p(s,29,82) in
  let s = p(s,30,61) in let s = p(s,31,48) in let s = p(s,32,10) in let s = p(s,33,76) in let s = p(s,34,79) in let s = p(s,35,79) in
  let s = p(s,36,75) in let s = p(s,37,65) in let s = p(s,38,72) in let s = p(s,39,69) in let s = p(s,40,65) in let s = p(s,41,68) in
  let s = p(s,42,61) in let s = p(s,43,53) in let s = p(s,44,10) in let s = p(s,45,77) in let s = p(s,46,65) in let s = p(s,47,88) in
  let s = p(s,48,95) in let s = p(s,49,76) in let s = p(s,50,69) in let s = p(s,51,78) in let s = p(s,52,61) in let s = p(s,53,57) in
  let s = p(s,54,10) in let s = p(s,55,77) in let s = p(s,56,73) in let s = p(s,57,78) in let s = p(s,58,95) in let s = p(s,59,76) in
  let s = p(s,60,69) in let s = p(s,61,78) in let s = p(s,62,61) in let s = p(s,63,49) in let s = p(s,64,10) in let s = p(s,65,73) in
  let s = p(s,66,78) in let s = p(s,67,68) in let s = p(s,68,69) in let s = p(s,69,88) in let s = p(s,70,69) in let s = p(s,71,68) in
  let s = p(s,72,95) in let s = p(s,73,84) in let s = p(s,74,79) in let s = p(s,75,75) in let s = p(s,76,69) in let s = p(s,77,78) in
  let s = p(s,78,83) in let s = p(s,79,61) in let s = p(s,80,49) in let s = p(s,81,10) in let s = p(s,82,68) in let s = p(s,83,69) in
  let s = p(s,84,70) in let s = p(s,85,65) in let s = p(s,86,85) in let s = p(s,87,76) in let s = p(s,88,84) in let s = p(s,89,61) in
  let s = p(s,90,48) in let s = p(s,91,10) in let s = p(s,92,68) in let s = p(s,93,73) in let s = p(s,94,83) in let s = p(s,95,65) in
  let s = p(s,96,66) in let s = p(s,97,76) in let s = p(s,98,69) in let s = p(s,99,68) in let s = p(s,100,61) in let s = p(s,101,48) in
  let s = p(s,102,10) in let s = p(s,103,87) in let s = p(s,104,79) in let s = p(s,105,82) in let s = p(s,106,68) in let s = p(s,107,83) in
  let s = p(s,108,95) in let s = p(s,109,79) in let s = p(s,110,78) in let s = p(s,111,76) in let s = p(s,112,89) in let s = p(s,113,61) in
  let s = p(s,114,49) in let s = p(s,115,10) in let s = p(s,116,68) in let s = p(s,117,69) in let s = p(s,118,83) in let s = p(s,119,67) in
  let s = p(s,120,82) in let s = p(s,121,73) in let s = p(s,122,80) in let s = p(s,123,84) in let s = p(s,124,73) in let s = p(s,125,79) in
  let s = p(s,126,78) in let s = p(s,127,61) in let s = p(s,128,111) in let s = p(s,129,107) in let s = p(s,130,10) in
  run_case(s, 21, 131, 0);

fn t22(s:ints) -> ints =
  let s = p(s,0,10) in let s = p(s,1,10) in let s = p(s,2,35) in let s = p(s,3,32) in let s = p(s,4,111) in let s = p(s,5,110) in
  let s = p(s,6,108) in let s = p(s,7,121) in let s = p(s,8,32) in let s = p(s,9,99) in let s = p(s,10,111) in let s = p(s,11,109) in
  let s = p(s,12,109) in let s = p(s,13,101) in let s = p(s,14,110) in let s = p(s,15,116) in let s = p(s,16,115) in let s = p(s,17,10) in
  let s = p(s,18,59) in let s = p(s,19,32) in let s = p(s,20,115) in let s = p(s,21,101) in let s = p(s,22,99) in let s = p(s,23,111) in
  let s = p(s,24,110) in let s = p(s,25,100) in let s = p(s,26,32) in let s = p(s,27,99) in let s = p(s,28,111) in let s = p(s,29,109) in
  let s = p(s,30,109) in let s = p(s,31,101) in let s = p(s,32,110) in let s = p(s,33,116) in let s = p(s,34,10) in
  run_case(s, 22, 35, 8);

fn t23(s:ints) -> ints =
  let s = p(s,0,87) in let s = p(s,1,79) in let s = p(s,2,82) in let s = p(s,3,68) in let s = p(s,4,83) in let s = p(s,5,95) in
  let s = p(s,6,79) in let s = p(s,7,78) in let s = p(s,8,76) in let s = p(s,9,89) in let s = p(s,10,32) in let s = p(s,11,32) in
  let s = p(s,12,32) in let s = p(s,13,61) in let s = p(s,14,32) in let s = p(s,15,49) in
  run_case(s, 23, 16, 0);

fn t24(s:ints) -> ints =
  let s = p(s,0,117) in let s = p(s,1,110) in let s = p(s,2,107) in let s = p(s,3,110) in let s = p(s,4,111) in let s = p(s,5,119) in
  let s = p(s,6,110) in let s = p(s,7,75) in let s = p(s,8,101) in let s = p(s,9,121) in let s = p(s,10,32) in let s = p(s,11,61) in
  let s = p(s,12,32) in let s = p(s,13,49) in let s = p(s,14,10) in
  run_case(s, 24, 15, 5);

fn t25(s:ints) -> ints =
  let s = p(s,0,109) in let s = p(s,1,97) in let s = p(s,2,106) in let s = p(s,3,111) in let s = p(s,4,114) in let s = p(s,5,32) in
  let s = p(s,6,61) in let s = p(s,7,32) in let s = p(s,8,91) in let s = p(s,9,93) in let s = p(s,10,10) in
  run_case(s, 25, 11, 5);

fn t26(s:ints) -> ints =
  let s = p(s,0,109) in let s = p(s,1,105) in let s = p(s,2,110) in let s = p(s,3,111) in let s = p(s,4,114) in let s = p(s,5,32) in
  let s = p(s,6,61) in let s = p(s,7,32) in let s = p(s,8,47) in let s = p(s,9,10) in
  run_case(s, 26, 10, 5);

fn t27(s:ints) -> ints =
  let s = p(s,0,77) in let s = p(s,1,65) in let s = p(s,2,74) in let s = p(s,3,79) in let s = p(s,4,82) in let s = p(s,5,83) in
  let s = p(s,6,32) in let s = p(s,7,61) in let s = p(s,8,32) in let s = p(s,9,91) in let s = p(s,10,93) in let s = p(s,11,10) in
  run_case(s, 27, 12, 5);

fn t28(s:ints) -> ints =
  let s = p(s,0,77) in let s = p(s,1,73) in let s = p(s,2,78) in let s = p(s,3,76) in let s = p(s,4,69) in let s = p(s,5,78) in
  let s = p(s,6,32) in let s = p(s,7,61) in let s = p(s,8,32) in let s = p(s,9,49) in let s = p(s,10,10) in
  run_case(s, 28, 11, 5);

fn t29(s:ints) -> ints =
  let s = p(s,0,77) in let s = p(s,1,65) in let s = p(s,2,74) in let s = p(s,3,79) in let s = p(s,4,82) in let s = p(s,5,32) in
  let s = p(s,6,61) in let s = p(s,7,32) in let s = p(s,8,46) in let s = p(s,9,10) in let s = p(s,10,77) in let s = p(s,11,65) in
  let s = p(s,12,74) in let s = p(s,13,79) in let s = p(s,14,82) in let s = p(s,15,32) in let s = p(s,16,61) in let s = p(s,17,32) in
  let s = p(s,18,44) in let s = p(s,19,10) in
  run_case(s, 29, 20, 6);

fn t30(s:ints) -> ints =
  let s = p(s,0,77) in let s = p(s,1,73) in let s = p(s,2,78) in let s = p(s,3,79) in let s = p(s,4,82) in let s = p(s,5,32) in
  let s = p(s,6,61) in let s = p(s,7,32) in let s = p(s,8,97) in let s = p(s,9,13) in let s = p(s,10,10) in let s = p(s,11,68) in
  let s = p(s,12,73) in let s = p(s,13,83) in let s = p(s,14,65) in let s = p(s,15,66) in let s = p(s,16,76) in let s = p(s,17,69) in
  let s = p(s,18,68) in let s = p(s,19,32) in let s = p(s,20,61) in let s = p(s,21,32) in let s = p(s,22,48) in let s = p(s,23,13) in
  let s = p(s,24,10) in let s = p(s,25,77) in let s = p(s,26,73) in let s = p(s,27,78) in let s = p(s,28,79) in let s = p(s,29,82) in
  let s = p(s,30,32) in let s = p(s,31,61) in let s = p(s,32,32) in let s = p(s,33,98) in let s = p(s,34,13) in let s = p(s,35,10) in
  run_case(s, 30, 36, 6);

fn t31(s:ints) -> ints =
  let s = p(s,0,68) in let s = p(s,1,69) in let s = p(s,2,70) in let s = p(s,3,65) in let s = p(s,4,85) in let s = p(s,5,76) in
  let s = p(s,6,84) in let s = p(s,7,32) in let s = p(s,8,61) in let s = p(s,9,32) in let s = p(s,10,49) in let s = p(s,11,10) in
  let s = p(s,12,68) in let s = p(s,13,69) in let s = p(s,14,70) in let s = p(s,15,65) in let s = p(s,16,85) in let s = p(s,17,76) in
  let s = p(s,18,84) in let s = p(s,19,32) in let s = p(s,20,61) in let s = p(s,21,32) in let s = p(s,22,48) in let s = p(s,23,10) in
  run_case(s, 31, 24, 6);

fn t32(s:ints) -> ints =
  let s = p(s,0,91) in let s = p(s,1,115) in let s = p(s,2,49) in let s = p(s,3,93) in let s = p(s,4,10) in let s = p(s,5,77) in
  let s = p(s,6,65) in let s = p(s,7,88) in let s = p(s,8,95) in let s = p(s,9,76) in let s = p(s,10,69) in let s = p(s,11,78) in
  let s = p(s,12,32) in let s = p(s,13,61) in let s = p(s,14,32) in let s = p(s,15,49) in let s = p(s,16,48) in let s = p(s,17,10) in
  let s = p(s,18,77) in let s = p(s,19,65) in let s = p(s,20,88) in let s = p(s,21,95) in let s = p(s,22,76) in let s = p(s,23,69) in
  let s = p(s,24,78) in let s = p(s,25,32) in let s = p(s,26,61) in let s = p(s,27,32) in let s = p(s,28,50) in let s = p(s,29,48) in
  let s = p(s,30,10) in
  run_case(s, 32, 31, 6);

fn t33(s:ints) -> ints =
  let s = p(s,0,77) in let s = p(s,1,65) in let s = p(s,2,74) in let s = p(s,3,79) in let s = p(s,4,82) in let s = p(s,5,9) in
  let s = p(s,6,61) in let s = p(s,7,32) in let s = p(s,8,46) in let s = p(s,9,10) in
  run_case(s, 33, 10, 2);

fn t34(s:ints) -> ints =
  let s = p(s,0,77) in let s = p(s,1,65) in let s = p(s,2,74) in let s = p(s,3,79) in let s = p(s,4,82) in let s = p(s,5,32) in
  let s = p(s,6,61) in let s = p(s,7,32) in let s = p(s,8,120) in let s = p(s,9,1) in let s = p(s,10,121) in let s = p(s,11,10) in
  run_case(s, 34, 12, 1);

fn t35(s:ints) -> ints =
  let s = p(s,0,77) in let s = p(s,1,65) in let s = p(s,2,74) in let s = p(s,3,79) in let s = p(s,4,82) in let s = p(s,5,32) in
  let s = p(s,6,61) in let s = p(s,7,32) in let s = p(s,8,120) in let s = p(s,9,127) in let s = p(s,10,121) in let s = p(s,11,10) in
  run_case(s, 35, 12, 1);

fn t36(s:ints) -> ints =
  let s = p(s,0,77) in let s = p(s,1,65) in let s = p(s,2,74) in let s = p(s,3,79) in let s = p(s,4,82) in let s = p(s,5,32) in
  let s = p(s,6,61) in let s = p(s,7,32) in let s = p(s,8,120) in let s = p(s,9,13) in let s = p(s,10,77) in let s = p(s,11,73) in
  let s = p(s,12,78) in let s = p(s,13,79) in let s = p(s,14,82) in let s = p(s,15,32) in let s = p(s,16,61) in let s = p(s,17,32) in
  let s = p(s,18,121) in let s = p(s,19,10) in
  run_case(s, 36, 20, 7);

fn t37(s:ints) -> ints =
  let s = p(s,0,77) in let s = p(s,1,73) in let s = p(s,2,78) in let s = p(s,3,79) in let s = p(s,4,82) in let s = p(s,5,32) in
  let s = p(s,6,61) in let s = p(s,7,32) in let s = p(s,8,121) in let s = p(s,9,13) in
  run_case(s, 37, 10, 7);

fn t38(s:ints) -> ints =
  let s = p(s,0,91) in let s = p(s,1,93) in let s = p(s,2,10) in
  run_case(s, 38, 3, 8);

fn t39(s:ints) -> ints =
  let s = p(s,0,91) in let s = p(s,1,117) in let s = p(s,2,110) in let s = p(s,3,99) in let s = p(s,4,108) in let s = p(s,5,111) in
  let s = p(s,6,115) in let s = p(s,7,101) in let s = p(s,8,100) in let s = p(s,9,10) in
  run_case(s, 39, 10, 4);

fn t40(s:ints) -> ints =
  let s = p(s,0,77) in let s = p(s,1,65) in let s = p(s,2,74) in let s = p(s,3,79) in let s = p(s,4,82) in let s = p(s,5,10) in
  run_case(s, 40, 6, 4);

fn t41(s:ints) -> ints =
  let s = p(s,0,61) in let s = p(s,1,32) in let s = p(s,2,118) in let s = p(s,3,97) in let s = p(s,4,108) in let s = p(s,5,117) in
  let s = p(s,6,101) in let s = p(s,7,10) in
  run_case(s, 41, 8, 3);

fn t42(s:ints) -> ints =
  let s = p(s,0,98) in let s = p(s,1,97) in let s = p(s,2,100) in let s = p(s,3,32) in let s = p(s,4,107) in let s = p(s,5,101) in
  let s = p(s,6,121) in let s = p(s,7,32) in let s = p(s,8,61) in let s = p(s,9,32) in let s = p(s,10,49) in let s = p(s,11,10) in
  run_case(s, 42, 12, 4);

fn t43(s:ints) -> ints =
  let s = p(s,0,77) in let s = p(s,1,65) in let s = p(s,2,74) in let s = p(s,3,79) in let s = p(s,4,82) in let s = p(s,5,32) in
  let s = p(s,6,61) in let s = p(s,7,32) in let s = p(s,8,49) in let s = p(s,9,10) in let s = p(s,10,77) in let s = p(s,11,73) in
  let s = p(s,12,78) in let s = p(s,13,79) in let s = p(s,14,82) in let s = p(s,15,32) in let s = p(s,16,61) in let s = p(s,17,32) in
  let s = p(s,18,50) in let s = p(s,19,10) in let s = p(s,20,0) in let s = p(s,21,10) in
  run_case(s, 43, 22, 1);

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
  wr(s, 7, 1397773127);

fn main(s:ints) -> ints =
  finish_main(iterate(sum_pass_step, 44, wr(run_all_d(run_all_c(run_all_b(run_all_a(s)))), 1, 0), 0));
