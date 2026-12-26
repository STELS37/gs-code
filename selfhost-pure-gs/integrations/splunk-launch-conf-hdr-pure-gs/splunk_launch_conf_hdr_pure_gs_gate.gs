// splunk_launch_conf_hdr_pure_gs_gate.gs
// Pure-GS zero-libc ELF64 validator for Splunk splunk-launch.conf headers.
// Allowlisted keys (12):
//   1  SPLUNK_HOME                    (bit 1)
//   2  SPLUNK_DB                      (bit 2)
//   3  SPLUNK_SERVER_NAME             (bit 4)
//   4  SPLUNK_WEB_NAME                (bit 8)
//   5  SPLUNK_OS_USER                 (bit 16)
//   6  SPLUNK_BINDIP                  (bit 32)
//   7  SPLUNK_FIPS                    (bit 64)
//   8  PYTHONUTF8                     (bit 128)
//   9  OPTIMISTIC_ABOUT_FILE_LOCKING  (bit 256)
//  10  SPLUNK_IGNORE_SELINUX          (bit 512)
//  11  SPLUNK_TOK_KEY                 (bit 1024)
//  12  disabled                       (bit 2048)
// Magic header: 0x53504C4E ("SPLN" = 1397771342)

fn rd(s:ints, i:int) -> int = ints_get(s, i, 0);
fn wr(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn is_key_char(c:int) -> int =
  ((c >= 97) && (c <= 122)) ? 1 :
  ((c >= 65) && (c <= 90)) ? 1 :
  ((c >= 48) && (c <= 57)) ? 1 :
  (c == 95) ? 1 : (c == 45) ? 1 : (c == 46) ? 1 : 0;

fn kb(s:ints, j:int) -> int = rd(s, 216 + j);

fn is_k1(s:ints, l:int) -> int =
  (l != 11) ? 0 : ((kb(s,0)==83)&&(kb(s,1)==80)&&(kb(s,2)==76)&&(kb(s,3)==85)&&(kb(s,4)==78)&&(kb(s,5)==75)&&(kb(s,6)==95)&&(kb(s,7)==72)&&(kb(s,8)==79)&&(kb(s,9)==77)&&(kb(s,10)==69)) ? 1 : 0;

fn is_k2(s:ints, l:int) -> int =
  (l != 9) ? 0 : ((kb(s,0)==83)&&(kb(s,1)==80)&&(kb(s,2)==76)&&(kb(s,3)==85)&&(kb(s,4)==78)&&(kb(s,5)==75)&&(kb(s,6)==95)&&(kb(s,7)==68)&&(kb(s,8)==66)) ? 1 : 0;

fn is_k3(s:ints, l:int) -> int =
  (l != 18) ? 0 : ((kb(s,0)==83)&&(kb(s,1)==80)&&(kb(s,2)==76)&&(kb(s,3)==85)&&(kb(s,4)==78)&&(kb(s,5)==75)&&(kb(s,6)==95)&&(kb(s,7)==83)&&(kb(s,8)==69)&&(kb(s,9)==82)&&(kb(s,10)==86)&&(kb(s,11)==69)&&(kb(s,12)==82)&&(kb(s,13)==95)&&(kb(s,14)==78)&&(kb(s,15)==65)&&(kb(s,16)==77)&&(kb(s,17)==69)) ? 1 : 0;

fn is_k4(s:ints, l:int) -> int =
  (l != 15) ? 0 : ((kb(s,0)==83)&&(kb(s,1)==80)&&(kb(s,2)==76)&&(kb(s,3)==85)&&(kb(s,4)==78)&&(kb(s,5)==75)&&(kb(s,6)==95)&&(kb(s,7)==87)&&(kb(s,8)==69)&&(kb(s,9)==66)&&(kb(s,10)==95)&&(kb(s,11)==78)&&(kb(s,12)==65)&&(kb(s,13)==77)&&(kb(s,14)==69)) ? 1 : 0;

fn is_k5(s:ints, l:int) -> int =
  (l != 14) ? 0 : ((kb(s,0)==83)&&(kb(s,1)==80)&&(kb(s,2)==76)&&(kb(s,3)==85)&&(kb(s,4)==78)&&(kb(s,5)==75)&&(kb(s,6)==95)&&(kb(s,7)==79)&&(kb(s,8)==83)&&(kb(s,9)==95)&&(kb(s,10)==85)&&(kb(s,11)==83)&&(kb(s,12)==69)&&(kb(s,13)==82)) ? 1 : 0;

fn is_k6(s:ints, l:int) -> int =
  (l != 13) ? 0 : ((kb(s,0)==83)&&(kb(s,1)==80)&&(kb(s,2)==76)&&(kb(s,3)==85)&&(kb(s,4)==78)&&(kb(s,5)==75)&&(kb(s,6)==95)&&(kb(s,7)==66)&&(kb(s,8)==73)&&(kb(s,9)==78)&&(kb(s,10)==68)&&(kb(s,11)==73)&&(kb(s,12)==80)) ? 1 : 0;

fn is_k7(s:ints, l:int) -> int =
  (l != 11) ? 0 : ((kb(s,0)==83)&&(kb(s,1)==80)&&(kb(s,2)==76)&&(kb(s,3)==85)&&(kb(s,4)==78)&&(kb(s,5)==75)&&(kb(s,6)==95)&&(kb(s,7)==70)&&(kb(s,8)==73)&&(kb(s,9)==80)&&(kb(s,10)==83)) ? 1 : 0;

fn is_k8(s:ints, l:int) -> int =
  (l != 10) ? 0 : ((kb(s,0)==80)&&(kb(s,1)==89)&&(kb(s,2)==84)&&(kb(s,3)==72)&&(kb(s,4)==79)&&(kb(s,5)==78)&&(kb(s,6)==85)&&(kb(s,7)==84)&&(kb(s,8)==70)&&(kb(s,9)==56)) ? 1 : 0;

fn is_k9(s:ints, l:int) -> int =
  (l != 29) ? 0 : ((kb(s,0)==79)&&(kb(s,1)==80)&&(kb(s,2)==84)&&(kb(s,3)==73)&&(kb(s,4)==77)&&(kb(s,5)==73)&&(kb(s,6)==83)&&(kb(s,7)==84)&&(kb(s,8)==73)&&(kb(s,9)==67)&&(kb(s,10)==95)&&(kb(s,11)==65)&&(kb(s,12)==66)&&(kb(s,13)==79)&&(kb(s,14)==85)&&(kb(s,15)==84)&&(kb(s,16)==95)&&(kb(s,17)==70)&&(kb(s,18)==73)&&(kb(s,19)==76)&&(kb(s,20)==69)&&(kb(s,21)==95)&&(kb(s,22)==76)&&(kb(s,23)==79)&&(kb(s,24)==67)&&(kb(s,25)==75)&&(kb(s,26)==73)&&(kb(s,27)==78)&&(kb(s,28)==71)) ? 1 : 0;

fn is_k10(s:ints, l:int) -> int =
  (l != 21) ? 0 : ((kb(s,0)==83)&&(kb(s,1)==80)&&(kb(s,2)==76)&&(kb(s,3)==85)&&(kb(s,4)==78)&&(kb(s,5)==75)&&(kb(s,6)==95)&&(kb(s,7)==73)&&(kb(s,8)==71)&&(kb(s,9)==78)&&(kb(s,10)==79)&&(kb(s,11)==82)&&(kb(s,12)==69)&&(kb(s,13)==95)&&(kb(s,14)==83)&&(kb(s,15)==69)&&(kb(s,16)==76)&&(kb(s,17)==73)&&(kb(s,18)==78)&&(kb(s,19)==85)&&(kb(s,20)==88)) ? 1 : 0;

fn is_k11(s:ints, l:int) -> int =
  (l != 14) ? 0 : ((kb(s,0)==83)&&(kb(s,1)==80)&&(kb(s,2)==76)&&(kb(s,3)==85)&&(kb(s,4)==78)&&(kb(s,5)==75)&&(kb(s,6)==95)&&(kb(s,7)==84)&&(kb(s,8)==79)&&(kb(s,9)==75)&&(kb(s,10)==95)&&(kb(s,11)==75)&&(kb(s,12)==69)&&(kb(s,13)==89)) ? 1 : 0;

fn is_k12(s:ints, l:int) -> int =
  (l != 8) ? 0 : ((kb(s,0)==100)&&(kb(s,1)==105)&&(kb(s,2)==115)&&(kb(s,3)==97)&&(kb(s,4)==98)&&(kb(s,5)==108)&&(kb(s,6)==101)&&(kb(s,7)==100)) ? 1 : 0;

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

fn finalize_case(s:ints, tid:int, exp:int) -> ints =
  let mode = rd(s, 200) in
  let err = rd(s, 201) in
  let kcnt = rd(s, 204) in
  let final_err =
    (err != 0) ? err :
    (mode == 5) ? 7 :
    ((mode == 1) || (mode == 4) || (mode == 6)) ? 4 :
    (kcnt == 0) ? 8 : 0 in
  let ok = (final_err == exp) ? 1 : 0 in
  let s = wr(s, 260 + tid, final_err) in
  wr(s, 320 + tid, ok);

fn run_case(s:ints, tid:int, n:int, exp:int) -> ints =
  finalize_case(iterate(step_byte, n, reset_state(s), 0), tid, exp);

fn p(s:ints, idx:int, v:int) -> ints = wr(s, 16 + idx, v);

fn t0(s:ints) -> ints =
  let s = p(s,0,83) in let s = p(s,1,80) in let s = p(s,2,76) in let s = p(s,3,85) in let s = p(s,4,78) in let s = p(s,5,75) in
  let s = p(s,6,95) in let s = p(s,7,72) in let s = p(s,8,79) in let s = p(s,9,77) in let s = p(s,10,69) in let s = p(s,11,32) in
  let s = p(s,12,61) in let s = p(s,13,32) in let s = p(s,14,47) in let s = p(s,15,111) in let s = p(s,16,112) in let s = p(s,17,116) in
  let s = p(s,18,47) in let s = p(s,19,115) in let s = p(s,20,112) in let s = p(s,21,108) in let s = p(s,22,117) in let s = p(s,23,110) in
  let s = p(s,24,107) in let s = p(s,25,10) in
  run_case(s, 0, 26, 0);

fn t1(s:ints) -> ints =
  let s = p(s,0,83) in let s = p(s,1,80) in let s = p(s,2,76) in let s = p(s,3,85) in let s = p(s,4,78) in let s = p(s,5,75) in
  let s = p(s,6,95) in let s = p(s,7,68) in let s = p(s,8,66) in let s = p(s,9,32) in let s = p(s,10,61) in let s = p(s,11,32) in
  let s = p(s,12,47) in let s = p(s,13,111) in let s = p(s,14,112) in let s = p(s,15,116) in let s = p(s,16,47) in let s = p(s,17,115) in
  let s = p(s,18,112) in let s = p(s,19,108) in let s = p(s,20,117) in let s = p(s,21,110) in let s = p(s,22,107) in let s = p(s,23,47) in
  let s = p(s,24,118) in let s = p(s,25,97) in let s = p(s,26,114) in let s = p(s,27,47) in let s = p(s,28,108) in let s = p(s,29,105) in
  let s = p(s,30,98) in let s = p(s,31,47) in let s = p(s,32,115) in let s = p(s,33,112) in let s = p(s,34,108) in let s = p(s,35,117) in
  let s = p(s,36,110) in let s = p(s,37,107) in let s = p(s,38,10) in
  run_case(s, 1, 39, 0);

fn t2(s:ints) -> ints =
  let s = p(s,0,83) in let s = p(s,1,80) in let s = p(s,2,76) in let s = p(s,3,85) in let s = p(s,4,78) in let s = p(s,5,75) in
  let s = p(s,6,95) in let s = p(s,7,83) in let s = p(s,8,69) in let s = p(s,9,82) in let s = p(s,10,86) in let s = p(s,11,69) in
  let s = p(s,12,82) in let s = p(s,13,95) in let s = p(s,14,78) in let s = p(s,15,65) in let s = p(s,16,77) in let s = p(s,17,69) in
  let s = p(s,18,32) in let s = p(s,19,61) in let s = p(s,20,32) in let s = p(s,21,83) in let s = p(s,22,112) in let s = p(s,23,108) in
  let s = p(s,24,117) in let s = p(s,25,110) in let s = p(s,26,107) in let s = p(s,27,100) in let s = p(s,28,10) in
  run_case(s, 2, 29, 0);

fn t3(s:ints) -> ints =
  let s = p(s,0,83) in let s = p(s,1,80) in let s = p(s,2,76) in let s = p(s,3,85) in let s = p(s,4,78) in let s = p(s,5,75) in
  let s = p(s,6,95) in let s = p(s,7,87) in let s = p(s,8,69) in let s = p(s,9,66) in let s = p(s,10,95) in let s = p(s,11,78) in
  let s = p(s,12,65) in let s = p(s,13,77) in let s = p(s,14,69) in let s = p(s,15,32) in let s = p(s,16,61) in let s = p(s,17,32) in
  let s = p(s,18,115) in let s = p(s,19,112) in let s = p(s,20,108) in let s = p(s,21,117) in let s = p(s,22,110) in let s = p(s,23,107) in
  let s = p(s,24,119) in let s = p(s,25,101) in let s = p(s,26,98) in let s = p(s,27,10) in
  run_case(s, 3, 28, 0);

fn t4(s:ints) -> ints =
  let s = p(s,0,83) in let s = p(s,1,80) in let s = p(s,2,76) in let s = p(s,3,85) in let s = p(s,4,78) in let s = p(s,5,75) in
  let s = p(s,6,95) in let s = p(s,7,79) in let s = p(s,8,83) in let s = p(s,9,95) in let s = p(s,10,85) in let s = p(s,11,83) in
  let s = p(s,12,69) in let s = p(s,13,82) in let s = p(s,14,32) in let s = p(s,15,61) in let s = p(s,16,32) in let s = p(s,17,115) in
  let s = p(s,18,112) in let s = p(s,19,108) in let s = p(s,20,117) in let s = p(s,21,110) in let s = p(s,22,107) in let s = p(s,23,10) in
  run_case(s, 4, 24, 0);

fn t5(s:ints) -> ints =
  let s = p(s,0,83) in let s = p(s,1,80) in let s = p(s,2,76) in let s = p(s,3,85) in let s = p(s,4,78) in let s = p(s,5,75) in
  let s = p(s,6,95) in let s = p(s,7,66) in let s = p(s,8,73) in let s = p(s,9,78) in let s = p(s,10,68) in let s = p(s,11,73) in
  let s = p(s,12,80) in let s = p(s,13,32) in let s = p(s,14,61) in let s = p(s,15,32) in let s = p(s,16,49) in let s = p(s,17,50) in
  let s = p(s,18,55) in let s = p(s,19,46) in let s = p(s,20,48) in let s = p(s,21,46) in let s = p(s,22,48) in let s = p(s,23,46) in
  let s = p(s,24,49) in let s = p(s,25,10) in
  run_case(s, 5, 26, 0);

fn t6(s:ints) -> ints =
  let s = p(s,0,83) in let s = p(s,1,80) in let s = p(s,2,76) in let s = p(s,3,85) in let s = p(s,4,78) in let s = p(s,5,75) in
  let s = p(s,6,95) in let s = p(s,7,70) in let s = p(s,8,73) in let s = p(s,9,80) in let s = p(s,10,83) in let s = p(s,11,32) in
  let s = p(s,12,61) in let s = p(s,13,32) in let s = p(s,14,48) in let s = p(s,15,10) in
  run_case(s, 6, 16, 0);

fn t7(s:ints) -> ints =
  let s = p(s,0,80) in let s = p(s,1,89) in let s = p(s,2,84) in let s = p(s,3,72) in let s = p(s,4,79) in let s = p(s,5,78) in
  let s = p(s,6,85) in let s = p(s,7,84) in let s = p(s,8,70) in let s = p(s,9,56) in let s = p(s,10,32) in let s = p(s,11,61) in
  let s = p(s,12,32) in let s = p(s,13,49) in let s = p(s,14,10) in
  run_case(s, 7, 15, 0);

fn t8(s:ints) -> ints =
  let s = p(s,0,79) in let s = p(s,1,80) in let s = p(s,2,84) in let s = p(s,3,73) in let s = p(s,4,77) in let s = p(s,5,73) in
  let s = p(s,6,83) in let s = p(s,7,84) in let s = p(s,8,73) in let s = p(s,9,67) in let s = p(s,10,95) in let s = p(s,11,65) in
  let s = p(s,12,66) in let s = p(s,13,79) in let s = p(s,14,85) in let s = p(s,15,84) in let s = p(s,16,95) in let s = p(s,17,70) in
  let s = p(s,18,73) in let s = p(s,19,76) in let s = p(s,20,69) in let s = p(s,21,95) in let s = p(s,22,76) in let s = p(s,23,79) in
  let s = p(s,24,67) in let s = p(s,25,75) in let s = p(s,26,73) in let s = p(s,27,78) in let s = p(s,28,71) in let s = p(s,29,32) in
  let s = p(s,30,61) in let s = p(s,31,32) in let s = p(s,32,49) in let s = p(s,33,10) in
  run_case(s, 8, 34, 0);

fn t9(s:ints) -> ints =
  let s = p(s,0,83) in let s = p(s,1,80) in let s = p(s,2,76) in let s = p(s,3,85) in let s = p(s,4,78) in let s = p(s,5,75) in
  let s = p(s,6,95) in let s = p(s,7,73) in let s = p(s,8,71) in let s = p(s,9,78) in let s = p(s,10,79) in let s = p(s,11,82) in
  let s = p(s,12,69) in let s = p(s,13,95) in let s = p(s,14,83) in let s = p(s,15,69) in let s = p(s,16,76) in let s = p(s,17,73) in
  let s = p(s,18,78) in let s = p(s,19,85) in let s = p(s,20,88) in let s = p(s,21,32) in let s = p(s,22,61) in let s = p(s,23,32) in
  let s = p(s,24,49) in let s = p(s,25,10) in
  run_case(s, 9, 26, 0);

fn t10(s:ints) -> ints =
  let s = p(s,0,83) in let s = p(s,1,80) in let s = p(s,2,76) in let s = p(s,3,85) in let s = p(s,4,78) in let s = p(s,5,75) in
  let s = p(s,6,95) in let s = p(s,7,84) in let s = p(s,8,79) in let s = p(s,9,75) in let s = p(s,10,95) in let s = p(s,11,75) in
  let s = p(s,12,69) in let s = p(s,13,89) in let s = p(s,14,32) in let s = p(s,15,61) in let s = p(s,16,32) in let s = p(s,17,97) in
  let s = p(s,18,98) in let s = p(s,19,99) in let s = p(s,20,10) in
  run_case(s, 10, 21, 0);

fn t11(s:ints) -> ints =
  let s = p(s,0,100) in let s = p(s,1,105) in let s = p(s,2,115) in let s = p(s,3,97) in let s = p(s,4,98) in let s = p(s,5,108) in
  let s = p(s,6,101) in let s = p(s,7,100) in let s = p(s,8,32) in let s = p(s,9,61) in let s = p(s,10,32) in let s = p(s,11,48) in
  let s = p(s,12,10) in
  run_case(s, 11, 13, 0);

fn t12(s:ints) -> ints =
  let s = p(s,0,91) in let s = p(s,1,108) in let s = p(s,2,97) in let s = p(s,3,117) in let s = p(s,4,110) in let s = p(s,5,99) in
  let s = p(s,6,104) in let s = p(s,7,93) in let s = p(s,8,10) in let s = p(s,9,83) in let s = p(s,10,80) in let s = p(s,11,76) in
  let s = p(s,12,85) in let s = p(s,13,78) in let s = p(s,14,75) in let s = p(s,15,95) in let s = p(s,16,72) in let s = p(s,17,79) in
  let s = p(s,18,77) in let s = p(s,19,69) in let s = p(s,20,32) in let s = p(s,21,61) in let s = p(s,22,32) in let s = p(s,23,47) in
  let s = p(s,24,111) in let s = p(s,25,112) in let s = p(s,26,116) in let s = p(s,27,47) in let s = p(s,28,115) in let s = p(s,29,112) in
  let s = p(s,30,108) in let s = p(s,31,117) in let s = p(s,32,110) in let s = p(s,33,107) in let s = p(s,34,10) in let s = p(s,35,83) in
  let s = p(s,36,80) in let s = p(s,37,76) in let s = p(s,38,85) in let s = p(s,39,78) in let s = p(s,40,75) in let s = p(s,41,95) in
  let s = p(s,42,79) in let s = p(s,43,83) in let s = p(s,44,95) in let s = p(s,45,85) in let s = p(s,46,83) in let s = p(s,47,69) in
  let s = p(s,48,82) in let s = p(s,49,32) in let s = p(s,50,61) in let s = p(s,51,32) in let s = p(s,52,115) in let s = p(s,53,112) in
  let s = p(s,54,108) in let s = p(s,55,117) in let s = p(s,56,110) in let s = p(s,57,107) in let s = p(s,58,10) in
  run_case(s, 12, 59, 0);

fn t13(s:ints) -> ints =
  let s = p(s,0,35) in let s = p(s,1,32) in let s = p(s,2,104) in let s = p(s,3,97) in let s = p(s,4,115) in let s = p(s,5,104) in
  let s = p(s,6,32) in let s = p(s,7,99) in let s = p(s,8,111) in let s = p(s,9,109) in let s = p(s,10,109) in let s = p(s,11,101) in
  let s = p(s,12,110) in let s = p(s,13,116) in let s = p(s,14,10) in let s = p(s,15,59) in let s = p(s,16,32) in let s = p(s,17,115) in
  let s = p(s,18,101) in let s = p(s,19,109) in let s = p(s,20,105) in let s = p(s,21,32) in let s = p(s,22,99) in let s = p(s,23,111) in
  let s = p(s,24,109) in let s = p(s,25,109) in let s = p(s,26,101) in let s = p(s,27,110) in let s = p(s,28,116) in let s = p(s,29,10) in
  let s = p(s,30,83) in let s = p(s,31,80) in let s = p(s,32,76) in let s = p(s,33,85) in let s = p(s,34,78) in let s = p(s,35,75) in
  let s = p(s,36,95) in let s = p(s,37,70) in let s = p(s,38,73) in let s = p(s,39,80) in let s = p(s,40,83) in let s = p(s,41,61) in
  let s = p(s,42,49) in let s = p(s,43,10) in let s = p(s,44,80) in let s = p(s,45,89) in let s = p(s,46,84) in let s = p(s,47,72) in
  let s = p(s,48,79) in let s = p(s,49,78) in let s = p(s,50,85) in let s = p(s,51,84) in let s = p(s,52,70) in let s = p(s,53,56) in
  let s = p(s,54,61) in let s = p(s,55,49) in let s = p(s,56,10) in
  run_case(s, 13, 57, 0);

fn t14(s:ints) -> ints =
  let s = p(s,0,91) in let s = p(s,1,108) in let s = p(s,2,97) in let s = p(s,3,117) in let s = p(s,4,110) in let s = p(s,5,99) in
  let s = p(s,6,104) in let s = p(s,7,93) in let s = p(s,8,13) in let s = p(s,9,10) in let s = p(s,10,83) in let s = p(s,11,80) in
  let s = p(s,12,76) in let s = p(s,13,85) in let s = p(s,14,78) in let s = p(s,15,75) in let s = p(s,16,95) in let s = p(s,17,72) in
  let s = p(s,18,79) in let s = p(s,19,77) in let s = p(s,20,69) in let s = p(s,21,32) in let s = p(s,22,61) in let s = p(s,23,32) in
  let s = p(s,24,47) in let s = p(s,25,111) in let s = p(s,26,112) in let s = p(s,27,116) in let s = p(s,28,47) in let s = p(s,29,115) in
  let s = p(s,30,112) in let s = p(s,31,108) in let s = p(s,32,117) in let s = p(s,33,110) in let s = p(s,34,107) in let s = p(s,35,13) in
  let s = p(s,36,10) in let s = p(s,37,83) in let s = p(s,38,80) in let s = p(s,39,76) in let s = p(s,40,85) in let s = p(s,41,78) in
  let s = p(s,42,75) in let s = p(s,43,95) in let s = p(s,44,68) in let s = p(s,45,66) in let s = p(s,46,32) in let s = p(s,47,61) in
  let s = p(s,48,32) in let s = p(s,49,47) in let s = p(s,50,100) in let s = p(s,51,97) in let s = p(s,52,116) in let s = p(s,53,97) in
  let s = p(s,54,13) in let s = p(s,55,10) in
  run_case(s, 14, 56, 0);

fn t15(s:ints) -> ints =
  let s = p(s,0,32) in let s = p(s,1,32) in let s = p(s,2,83) in let s = p(s,3,80) in let s = p(s,4,76) in let s = p(s,5,85) in
  let s = p(s,6,78) in let s = p(s,7,75) in let s = p(s,8,95) in let s = p(s,9,66) in let s = p(s,10,73) in let s = p(s,11,78) in
  let s = p(s,12,68) in let s = p(s,13,73) in let s = p(s,14,80) in let s = p(s,15,32) in let s = p(s,16,61) in let s = p(s,17,32) in
  let s = p(s,18,48) in let s = p(s,19,46) in let s = p(s,20,48) in let s = p(s,21,46) in let s = p(s,22,48) in let s = p(s,23,46) in
  let s = p(s,24,48) in let s = p(s,25,32) in let s = p(s,26,32) in let s = p(s,27,35) in let s = p(s,28,32) in let s = p(s,29,105) in
  let s = p(s,30,110) in let s = p(s,31,108) in let s = p(s,32,105) in let s = p(s,33,110) in let s = p(s,34,101) in let s = p(s,35,32) in
  let s = p(s,36,104) in let s = p(s,37,97) in let s = p(s,38,115) in let s = p(s,39,104) in let s = p(s,40,10) in let s = p(s,41,32) in
  let s = p(s,42,32) in let s = p(s,43,100) in let s = p(s,44,105) in let s = p(s,45,115) in let s = p(s,46,97) in let s = p(s,47,98) in
  let s = p(s,48,108) in let s = p(s,49,101) in let s = p(s,50,100) in let s = p(s,51,32) in let s = p(s,52,61) in let s = p(s,53,32) in
  let s = p(s,54,48) in let s = p(s,55,32) in let s = p(s,56,32) in let s = p(s,57,59) in let s = p(s,58,32) in let s = p(s,59,105) in
  let s = p(s,60,110) in let s = p(s,61,108) in let s = p(s,62,105) in let s = p(s,63,110) in let s = p(s,64,101) in let s = p(s,65,32) in
  let s = p(s,66,115) in let s = p(s,67,101) in let s = p(s,68,109) in let s = p(s,69,105) in let s = p(s,70,10) in
  run_case(s, 15, 71, 0);

fn t16(s:ints) -> ints =
  let s = p(s,0,83) in let s = p(s,1,80) in let s = p(s,2,76) in let s = p(s,3,85) in let s = p(s,4,78) in let s = p(s,5,75) in
  let s = p(s,6,95) in let s = p(s,7,83) in let s = p(s,8,69) in let s = p(s,9,82) in let s = p(s,10,86) in let s = p(s,11,69) in
  let s = p(s,12,82) in let s = p(s,13,95) in let s = p(s,14,78) in let s = p(s,15,65) in let s = p(s,16,77) in let s = p(s,17,69) in
  let s = p(s,18,32) in let s = p(s,19,61) in let s = p(s,20,32) in let s = p(s,21,115) in let s = p(s,22,49) in let s = p(s,23,10) in
  let s = p(s,24,83) in let s = p(s,25,80) in let s = p(s,26,76) in let s = p(s,27,85) in let s = p(s,28,78) in let s = p(s,29,75) in
  let s = p(s,30,95) in let s = p(s,31,87) in let s = p(s,32,69) in let s = p(s,33,66) in let s = p(s,34,95) in let s = p(s,35,78) in
  let s = p(s,36,65) in let s = p(s,37,77) in let s = p(s,38,69) in let s = p(s,39,32) in let s = p(s,40,61) in let s = p(s,41,32) in
  let s = p(s,42,119) in let s = p(s,43,49) in let s = p(s,44,10) in let s = p(s,45,100) in let s = p(s,46,105) in let s = p(s,47,115) in
  let s = p(s,48,97) in let s = p(s,49,98) in let s = p(s,50,108) in let s = p(s,51,101) in let s = p(s,52,100) in let s = p(s,53,32) in
  let s = p(s,54,61) in let s = p(s,55,32) in let s = p(s,56,102) in let s = p(s,57,97) in let s = p(s,58,108) in let s = p(s,59,115) in
  let s = p(s,60,101) in let s = p(s,61,10) in
  run_case(s, 16, 62, 0);

fn t17(s:ints) -> ints =
  let s = p(s,0,79) in let s = p(s,1,80) in let s = p(s,2,84) in let s = p(s,3,73) in let s = p(s,4,77) in let s = p(s,5,73) in
  let s = p(s,6,83) in let s = p(s,7,84) in let s = p(s,8,73) in let s = p(s,9,67) in let s = p(s,10,95) in let s = p(s,11,65) in
  let s = p(s,12,66) in let s = p(s,13,79) in let s = p(s,14,85) in let s = p(s,15,84) in let s = p(s,16,95) in let s = p(s,17,70) in
  let s = p(s,18,73) in let s = p(s,19,76) in let s = p(s,20,69) in let s = p(s,21,95) in let s = p(s,22,76) in let s = p(s,23,79) in
  let s = p(s,24,67) in let s = p(s,25,75) in let s = p(s,26,73) in let s = p(s,27,78) in let s = p(s,28,71) in let s = p(s,29,32) in
  let s = p(s,30,61) in let s = p(s,31,32) in let s = p(s,32,48) in let s = p(s,33,10) in let s = p(s,34,83) in let s = p(s,35,80) in
  let s = p(s,36,76) in let s = p(s,37,85) in let s = p(s,38,78) in let s = p(s,39,75) in let s = p(s,40,95) in let s = p(s,41,73) in
  let s = p(s,42,71) in let s = p(s,43,78) in let s = p(s,44,79) in let s = p(s,45,82) in let s = p(s,46,69) in let s = p(s,47,95) in
  let s = p(s,48,83) in let s = p(s,49,69) in let s = p(s,50,76) in let s = p(s,51,73) in let s = p(s,52,78) in let s = p(s,53,85) in
  let s = p(s,54,88) in let s = p(s,55,32) in let s = p(s,56,61) in let s = p(s,57,32) in let s = p(s,58,48) in let s = p(s,59,10) in
  run_case(s, 17, 60, 0);

fn t18(s:ints) -> ints =
  let s = p(s,0,83) in let s = p(s,1,80) in let s = p(s,2,76) in let s = p(s,3,85) in let s = p(s,4,78) in let s = p(s,5,75) in
  let s = p(s,6,95) in let s = p(s,7,84) in let s = p(s,8,79) in let s = p(s,9,75) in let s = p(s,10,95) in let s = p(s,11,75) in
  let s = p(s,12,69) in let s = p(s,13,89) in let s = p(s,14,32) in let s = p(s,15,61) in let s = p(s,16,32) in let s = p(s,17,107) in
  let s = p(s,18,49) in let s = p(s,19,10) in let s = p(s,20,80) in let s = p(s,21,89) in let s = p(s,22,84) in let s = p(s,23,72) in
  let s = p(s,24,79) in let s = p(s,25,78) in let s = p(s,26,85) in let s = p(s,27,84) in let s = p(s,28,70) in let s = p(s,29,56) in
  let s = p(s,30,32) in let s = p(s,31,61) in let s = p(s,32,32) in let s = p(s,33,48) in let s = p(s,34,10) in let s = p(s,35,100) in
  let s = p(s,36,105) in let s = p(s,37,115) in let s = p(s,38,97) in let s = p(s,39,98) in let s = p(s,40,108) in let s = p(s,41,101) in
  let s = p(s,42,100) in let s = p(s,43,32) in let s = p(s,44,61) in let s = p(s,45,32) in let s = p(s,46,49) in let s = p(s,47,10) in
  run_case(s, 18, 48, 0);

fn t19(s:ints) -> ints =
  let s = p(s,0,91) in let s = p(s,1,100) in let s = p(s,2,101) in let s = p(s,3,102) in let s = p(s,4,97) in let s = p(s,5,117) in
  let s = p(s,6,108) in let s = p(s,7,116) in let s = p(s,8,93) in let s = p(s,9,10) in let s = p(s,10,100) in let s = p(s,11,105) in
  let s = p(s,12,115) in let s = p(s,13,97) in let s = p(s,14,98) in let s = p(s,15,108) in let s = p(s,16,101) in let s = p(s,17,100) in
  let s = p(s,18,32) in let s = p(s,19,61) in let s = p(s,20,32) in let s = p(s,21,48) in let s = p(s,22,10) in
  run_case(s, 19, 23, 0);

fn t20(s:ints) -> ints =
  let s = p(s,0,100) in let s = p(s,1,105) in let s = p(s,2,115) in let s = p(s,3,97) in let s = p(s,4,98) in let s = p(s,5,108) in
  let s = p(s,6,101) in let s = p(s,7,100) in let s = p(s,8,32) in let s = p(s,9,61) in let s = p(s,10,32) in let s = p(s,11,48) in
  let s = p(s,12,10) in let s = p(s,13,100) in let s = p(s,14,105) in let s = p(s,15,115) in let s = p(s,16,97) in let s = p(s,17,98) in
  let s = p(s,18,108) in let s = p(s,19,101) in let s = p(s,20,100) in let s = p(s,21,32) in let s = p(s,22,61) in let s = p(s,23,32) in
  let s = p(s,24,49) in let s = p(s,25,10) in
  run_case(s, 20, 26, 6);

fn t21(s:ints) -> ints =
  let s = p(s,0,91) in let s = p(s,1,108) in let s = p(s,2,49) in let s = p(s,3,93) in let s = p(s,4,10) in let s = p(s,5,83) in
  let s = p(s,6,80) in let s = p(s,7,76) in let s = p(s,8,85) in let s = p(s,9,78) in let s = p(s,10,75) in let s = p(s,11,95) in
  let s = p(s,12,70) in let s = p(s,13,73) in let s = p(s,14,80) in let s = p(s,15,83) in let s = p(s,16,32) in let s = p(s,17,61) in
  let s = p(s,18,32) in let s = p(s,19,48) in let s = p(s,20,10) in let s = p(s,21,91) in let s = p(s,22,108) in let s = p(s,23,50) in
  let s = p(s,24,93) in let s = p(s,25,10) in let s = p(s,26,83) in let s = p(s,27,80) in let s = p(s,28,76) in let s = p(s,29,85) in
  let s = p(s,30,78) in let s = p(s,31,75) in let s = p(s,32,95) in let s = p(s,33,70) in let s = p(s,34,73) in let s = p(s,35,80) in
  let s = p(s,36,83) in let s = p(s,37,32) in let s = p(s,38,61) in let s = p(s,39,32) in let s = p(s,40,49) in let s = p(s,41,10) in
  run_case(s, 21, 42, 6);

fn t22(s:ints) -> ints =
  let s = p(s,0,79) in let s = p(s,1,80) in let s = p(s,2,84) in let s = p(s,3,73) in let s = p(s,4,77) in let s = p(s,5,73) in
  let s = p(s,6,83) in let s = p(s,7,84) in let s = p(s,8,73) in let s = p(s,9,67) in let s = p(s,10,95) in let s = p(s,11,65) in
  let s = p(s,12,66) in let s = p(s,13,79) in let s = p(s,14,85) in let s = p(s,15,84) in let s = p(s,16,95) in let s = p(s,17,70) in
  let s = p(s,18,73) in let s = p(s,19,76) in let s = p(s,20,69) in let s = p(s,21,95) in let s = p(s,22,76) in let s = p(s,23,79) in
  let s = p(s,24,67) in let s = p(s,25,75) in let s = p(s,26,73) in let s = p(s,27,78) in let s = p(s,28,71) in let s = p(s,29,32) in
  let s = p(s,30,61) in let s = p(s,31,32) in let s = p(s,32,48) in let s = p(s,33,10) in let s = p(s,34,100) in let s = p(s,35,105) in
  let s = p(s,36,115) in let s = p(s,37,97) in let s = p(s,38,98) in let s = p(s,39,108) in let s = p(s,40,101) in let s = p(s,41,100) in
  let s = p(s,42,32) in let s = p(s,43,61) in let s = p(s,44,32) in let s = p(s,45,48) in let s = p(s,46,10) in let s = p(s,47,79) in
  let s = p(s,48,80) in let s = p(s,49,84) in let s = p(s,50,73) in let s = p(s,51,77) in let s = p(s,52,73) in let s = p(s,53,83) in
  let s = p(s,54,84) in let s = p(s,55,73) in let s = p(s,56,67) in let s = p(s,57,95) in let s = p(s,58,65) in let s = p(s,59,66) in
  let s = p(s,60,79) in let s = p(s,61,85) in let s = p(s,62,84) in let s = p(s,63,95) in let s = p(s,64,70) in let s = p(s,65,73) in
  let s = p(s,66,76) in let s = p(s,67,69) in let s = p(s,68,95) in let s = p(s,69,76) in let s = p(s,70,79) in let s = p(s,71,67) in
  let s = p(s,72,75) in let s = p(s,73,73) in let s = p(s,74,78) in let s = p(s,75,71) in let s = p(s,76,32) in let s = p(s,77,61) in
  let s = p(s,78,32) in let s = p(s,79,49) in let s = p(s,80,10) in
  run_case(s, 22, 81, 6);

fn t23(s:ints) -> ints =
  let s = p(s,0,115) in let s = p(s,1,112) in let s = p(s,2,108) in let s = p(s,3,117) in let s = p(s,4,110) in let s = p(s,5,107) in
  let s = p(s,6,95) in let s = p(s,7,104) in let s = p(s,8,111) in let s = p(s,9,109) in let s = p(s,10,101) in let s = p(s,11,32) in
  let s = p(s,12,61) in let s = p(s,13,32) in let s = p(s,14,47) in let s = p(s,15,111) in let s = p(s,16,112) in let s = p(s,17,116) in
  let s = p(s,18,47) in let s = p(s,19,115) in let s = p(s,20,112) in let s = p(s,21,108) in let s = p(s,22,117) in let s = p(s,23,110) in
  let s = p(s,24,107) in let s = p(s,25,10) in
  run_case(s, 23, 26, 5);

fn t24(s:ints) -> ints =
  let s = p(s,0,117) in let s = p(s,1,110) in let s = p(s,2,107) in let s = p(s,3,110) in let s = p(s,4,111) in let s = p(s,5,119) in
  let s = p(s,6,110) in let s = p(s,7,95) in let s = p(s,8,107) in let s = p(s,9,101) in let s = p(s,10,121) in let s = p(s,11,32) in
  let s = p(s,12,61) in let s = p(s,13,32) in let s = p(s,14,49) in let s = p(s,15,10) in
  run_case(s, 24, 16, 5);

fn t25(s:ints) -> ints =
  let s = p(s,0,83) in let s = p(s,1,80) in let s = p(s,2,76) in let s = p(s,3,85) in let s = p(s,4,78) in let s = p(s,5,75) in
  let s = p(s,6,95) in let s = p(s,7,72) in let s = p(s,8,79) in let s = p(s,9,77) in let s = p(s,10,69) in let s = p(s,11,83) in
  let s = p(s,12,32) in let s = p(s,13,61) in let s = p(s,14,32) in let s = p(s,15,47) in let s = p(s,16,111) in let s = p(s,17,112) in
  let s = p(s,18,116) in let s = p(s,19,10) in
  run_case(s, 25, 20, 5);

fn t26(s:ints) -> ints =
  let s = p(s,0,112) in let s = p(s,1,121) in let s = p(s,2,116) in let s = p(s,3,104) in let s = p(s,4,111) in let s = p(s,5,110) in
  let s = p(s,6,117) in let s = p(s,7,116) in let s = p(s,8,102) in let s = p(s,9,56) in let s = p(s,10,32) in let s = p(s,11,61) in
  let s = p(s,12,32) in let s = p(s,13,49) in let s = p(s,14,10) in
  run_case(s, 26, 15, 5);

fn t27(s:ints) -> ints =
  let s = p(s,0,83) in let s = p(s,1,80) in let s = p(s,2,76) in let s = p(s,3,85) in let s = p(s,4,78) in let s = p(s,5,75) in
  let s = p(s,6,95) in let s = p(s,7,70) in let s = p(s,8,73) in let s = p(s,9,80) in let s = p(s,10,32) in let s = p(s,11,61) in
  let s = p(s,12,32) in let s = p(s,13,48) in let s = p(s,14,10) in
  run_case(s, 27, 15, 5);

fn t28(s:ints) -> ints =
  let s = p(s,0,68) in let s = p(s,1,73) in let s = p(s,2,83) in let s = p(s,3,65) in let s = p(s,4,66) in let s = p(s,5,76) in
  let s = p(s,6,69) in let s = p(s,7,68) in let s = p(s,8,32) in let s = p(s,9,61) in let s = p(s,10,32) in let s = p(s,11,48) in
  let s = p(s,12,10) in
  run_case(s, 28, 13, 5);

fn t29(s:ints) -> ints =
  let s = p(s,0,100) in let s = p(s,1,105) in let s = p(s,2,115) in let s = p(s,3,97) in let s = p(s,4,98) in let s = p(s,5,108) in
  let s = p(s,6,101) in let s = p(s,7,100) in let s = p(s,8,32) in let s = p(s,9,61) in let s = p(s,10,32) in let s = p(s,11,48) in
  let s = p(s,12,9) in let s = p(s,13,35) in let s = p(s,14,116) in let s = p(s,15,97) in let s = p(s,16,98) in let s = p(s,17,10) in
  run_case(s, 29, 18, 2);

fn t30(s:ints) -> ints =
  let s = p(s,0,9) in let s = p(s,1,83) in let s = p(s,2,80) in let s = p(s,3,76) in let s = p(s,4,85) in let s = p(s,5,78) in
  let s = p(s,6,75) in let s = p(s,7,95) in let s = p(s,8,70) in let s = p(s,9,73) in let s = p(s,10,80) in let s = p(s,11,83) in
  let s = p(s,12,32) in let s = p(s,13,61) in let s = p(s,14,32) in let s = p(s,15,48) in let s = p(s,16,10) in
  run_case(s, 30, 17, 2);

fn t31(s:ints) -> ints =
  let s = p(s,0,100) in let s = p(s,1,105) in let s = p(s,2,115) in let s = p(s,3,97) in let s = p(s,4,98) in let s = p(s,5,108) in
  let s = p(s,6,101) in let s = p(s,7,100) in let s = p(s,8,32) in let s = p(s,9,61) in let s = p(s,10,32) in let s = p(s,11,97) in
  let s = p(s,12,0) in let s = p(s,13,98) in let s = p(s,14,10) in
  run_case(s, 31, 15, 1);

fn t32(s:ints) -> ints =
  let s = p(s,0,100) in let s = p(s,1,105) in let s = p(s,2,115) in let s = p(s,3,97) in let s = p(s,4,98) in let s = p(s,5,108) in
  let s = p(s,6,101) in let s = p(s,7,100) in let s = p(s,8,32) in let s = p(s,9,61) in let s = p(s,10,32) in let s = p(s,11,97) in
  let s = p(s,12,7) in let s = p(s,13,98) in let s = p(s,14,10) in
  run_case(s, 32, 15, 1);

fn t33(s:ints) -> ints =
  let s = p(s,0,100) in let s = p(s,1,105) in let s = p(s,2,115) in let s = p(s,3,97) in let s = p(s,4,98) in let s = p(s,5,108) in
  let s = p(s,6,101) in let s = p(s,7,100) in let s = p(s,8,32) in let s = p(s,9,61) in let s = p(s,10,32) in let s = p(s,11,97) in
  let s = p(s,12,127) in let s = p(s,13,98) in let s = p(s,14,10) in
  run_case(s, 33, 15, 1);

fn t34(s:ints) -> ints =
  let s = p(s,0,100) in let s = p(s,1,105) in let s = p(s,2,115) in let s = p(s,3,97) in let s = p(s,4,98) in let s = p(s,5,108) in
  let s = p(s,6,101) in let s = p(s,7,100) in let s = p(s,8,32) in let s = p(s,9,61) in let s = p(s,10,32) in let s = p(s,11,48) in
  let s = p(s,12,13) in
  run_case(s, 34, 13, 7);

fn t35(s:ints) -> ints =
  let s = p(s,0,100) in let s = p(s,1,105) in let s = p(s,2,115) in let s = p(s,3,97) in let s = p(s,4,98) in let s = p(s,5,108) in
  let s = p(s,6,101) in let s = p(s,7,100) in let s = p(s,8,32) in let s = p(s,9,61) in let s = p(s,10,32) in let s = p(s,11,48) in
  let s = p(s,12,13) in let s = p(s,13,102) in let s = p(s,14,111) in let s = p(s,15,111) in let s = p(s,16,32) in let s = p(s,17,61) in
  let s = p(s,18,32) in let s = p(s,19,49) in let s = p(s,20,10) in
  run_case(s, 35, 21, 7);

fn t36(s:ints) -> ints =
  let s = p(s,0,91) in let s = p(s,1,108) in let s = p(s,2,49) in let s = p(s,3,93) in let s = p(s,4,13) in let s = p(s,5,100) in
  let s = p(s,6,105) in let s = p(s,7,115) in let s = p(s,8,97) in let s = p(s,9,98) in let s = p(s,10,108) in let s = p(s,11,101) in
  let s = p(s,12,100) in let s = p(s,13,32) in let s = p(s,14,61) in let s = p(s,15,32) in let s = p(s,16,48) in let s = p(s,17,10) in
  run_case(s, 36, 18, 7);

fn t37(s:ints) -> ints =
  let s = p(s,0,100) in let s = p(s,1,105) in let s = p(s,2,115) in let s = p(s,3,97) in let s = p(s,4,98) in let s = p(s,5,108) in
  let s = p(s,6,101) in let s = p(s,7,100) in let s = p(s,8,32) in let s = p(s,9,61) in let s = p(s,10,32) in let s = p(s,11,49) in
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
  let s = p(s,0,100) in let s = p(s,1,105) in let s = p(s,2,115) in let s = p(s,3,97) in let s = p(s,4,98) in let s = p(s,5,108) in
  let s = p(s,6,101) in let s = p(s,7,100) in let s = p(s,8,10) in
  run_case(s, 40, 9, 4);

fn t41(s:ints) -> ints =
  let s = p(s,0,61) in let s = p(s,1,32) in let s = p(s,2,118) in let s = p(s,3,97) in let s = p(s,4,108) in let s = p(s,5,117) in
  let s = p(s,6,101) in let s = p(s,7,10) in
  run_case(s, 41, 8, 3);

fn t42(s:ints) -> ints =
  let s = p(s,0,98) in let s = p(s,1,97) in let s = p(s,2,100) in let s = p(s,3,32) in let s = p(s,4,107) in let s = p(s,5,101) in
  let s = p(s,6,121) in let s = p(s,7,32) in let s = p(s,8,61) in let s = p(s,9,32) in let s = p(s,10,49) in let s = p(s,11,10) in
  run_case(s, 42, 12, 4);

fn t43(s:ints) -> ints =
  let s = p(s,0,100) in let s = p(s,1,105) in let s = p(s,2,115) in let s = p(s,3,97) in let s = p(s,4,98) in let s = p(s,5,108) in
  let s = p(s,6,101) in let s = p(s,7,100) in let s = p(s,8,32) in let s = p(s,9,61) in let s = p(s,10,32) in let s = p(s,11,49) in
  let s = p(s,12,10) in let s = p(s,13,80) in let s = p(s,14,89) in let s = p(s,15,84) in let s = p(s,16,72) in let s = p(s,17,79) in
  let s = p(s,18,78) in let s = p(s,19,85) in let s = p(s,20,84) in let s = p(s,21,70) in let s = p(s,22,56) in let s = p(s,23,32) in
  let s = p(s,24,61) in let s = p(s,25,32) in let s = p(s,26,49) in let s = p(s,27,10) in let s = p(s,28,0) in let s = p(s,29,10) in
  run_case(s, 43, 30, 1);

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
  wr(s, 7, 1397771342);

fn main(s:ints) -> ints =
  finish_main(iterate(sum_pass_step, 44, wr(run_all_d(run_all_c(run_all_b(run_all_a(s)))), 1, 0), 0));
