// splunk_indexes_conf_hdr_pure_gs_gate.gs
// Pure-GS zero-libc ELF64 validator for Splunk indexes.conf storage/retention headers.
// Allowlisted keys (12):
//  1  homePath                     (bit 1)
//  2  coldPath                     (bit 2)
//  3  thawedPath                   (bit 4)
//  4  maxTotalDataSizeMB           (bit 8)
//  5  frozenTimePeriodInSecs       (bit 16)
//  6  coldToFrozenDir              (bit 32)
//  7  maxHotBuckets                (bit 64)
//  8  maxWarmDBCount               (bit 128)
//  9  maxDataSize                  (bit 256)
// 10  repFactor                    (bit 512)
// 11  enableDataIntegrityControl   (bit 1024)
// 12  disabled                     (bit 2048)
// Magic header: 0x53504958 ("SPIX" = 1397770584)

fn rd(s:ints, i:int) -> int = ints_get(s, i, 0);
fn wr(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn is_key_char(c:int) -> int =
  ((c >= 97) && (c <= 122)) ? 1 :
  ((c >= 65) && (c <= 90)) ? 1 :
  ((c >= 48) && (c <= 57)) ? 1 :
  (c == 95) ? 1 : (c == 45) ? 1 : 0;

fn kb(s:ints, j:int) -> int = rd(s, 216 + j);

fn is_k1(s:ints, l:int) -> int =
  (l != 8) ? 0 : ((kb(s,0)==104)&&(kb(s,1)==111)&&(kb(s,2)==109)&&(kb(s,3)==101)&&(kb(s,4)==80)&&(kb(s,5)==97)&&(kb(s,6)==116)&&(kb(s,7)==104)) ? 1 : 0;

fn is_k2(s:ints, l:int) -> int =
  (l != 8) ? 0 : ((kb(s,0)==99)&&(kb(s,1)==111)&&(kb(s,2)==108)&&(kb(s,3)==100)&&(kb(s,4)==80)&&(kb(s,5)==97)&&(kb(s,6)==116)&&(kb(s,7)==104)) ? 1 : 0;

fn is_k3(s:ints, l:int) -> int =
  (l != 10) ? 0 : ((kb(s,0)==116)&&(kb(s,1)==104)&&(kb(s,2)==97)&&(kb(s,3)==119)&&(kb(s,4)==101)&&(kb(s,5)==100)&&(kb(s,6)==80)&&(kb(s,7)==97)&&(kb(s,8)==116)&&(kb(s,9)==104)) ? 1 : 0;

fn is_k4(s:ints, l:int) -> int =
  (l != 18) ? 0 : ((kb(s,0)==109)&&(kb(s,1)==97)&&(kb(s,2)==120)&&(kb(s,3)==84)&&(kb(s,4)==111)&&(kb(s,5)==116)&&(kb(s,6)==97)&&(kb(s,7)==108)&&(kb(s,8)==68)&&(kb(s,9)==97)&&(kb(s,10)==116)&&(kb(s,11)==97)&&(kb(s,12)==83)&&(kb(s,13)==105)&&(kb(s,14)==122)&&(kb(s,15)==101)&&(kb(s,16)==77)&&(kb(s,17)==66)) ? 1 : 0;

fn is_k5(s:ints, l:int) -> int =
  (l != 22) ? 0 : ((kb(s,0)==102)&&(kb(s,1)==114)&&(kb(s,2)==111)&&(kb(s,3)==122)&&(kb(s,4)==101)&&(kb(s,5)==110)&&(kb(s,6)==84)&&(kb(s,7)==105)&&(kb(s,8)==109)&&(kb(s,9)==101)&&(kb(s,10)==80)&&(kb(s,11)==101)&&(kb(s,12)==114)&&(kb(s,13)==105)&&(kb(s,14)==111)&&(kb(s,15)==100)&&(kb(s,16)==73)&&(kb(s,17)==110)&&(kb(s,18)==83)&&(kb(s,19)==101)&&(kb(s,20)==99)&&(kb(s,21)==115)) ? 1 : 0;

fn is_k6(s:ints, l:int) -> int =
  (l != 15) ? 0 : ((kb(s,0)==99)&&(kb(s,1)==111)&&(kb(s,2)==108)&&(kb(s,3)==100)&&(kb(s,4)==84)&&(kb(s,5)==111)&&(kb(s,6)==70)&&(kb(s,7)==114)&&(kb(s,8)==111)&&(kb(s,9)==122)&&(kb(s,10)==101)&&(kb(s,11)==110)&&(kb(s,12)==68)&&(kb(s,13)==105)&&(kb(s,14)==114)) ? 1 : 0;

fn is_k7(s:ints, l:int) -> int =
  (l != 13) ? 0 : ((kb(s,0)==109)&&(kb(s,1)==97)&&(kb(s,2)==120)&&(kb(s,3)==72)&&(kb(s,4)==111)&&(kb(s,5)==116)&&(kb(s,6)==66)&&(kb(s,7)==117)&&(kb(s,8)==99)&&(kb(s,9)==107)&&(kb(s,10)==101)&&(kb(s,11)==116)&&(kb(s,12)==115)) ? 1 : 0;

fn is_k8(s:ints, l:int) -> int =
  (l != 14) ? 0 : ((kb(s,0)==109)&&(kb(s,1)==97)&&(kb(s,2)==120)&&(kb(s,3)==87)&&(kb(s,4)==97)&&(kb(s,5)==114)&&(kb(s,6)==109)&&(kb(s,7)==68)&&(kb(s,8)==66)&&(kb(s,9)==67)&&(kb(s,10)==111)&&(kb(s,11)==117)&&(kb(s,12)==110)&&(kb(s,13)==116)) ? 1 : 0;

fn is_k9(s:ints, l:int) -> int =
  (l != 11) ? 0 : ((kb(s,0)==109)&&(kb(s,1)==97)&&(kb(s,2)==120)&&(kb(s,3)==68)&&(kb(s,4)==97)&&(kb(s,5)==116)&&(kb(s,6)==97)&&(kb(s,7)==83)&&(kb(s,8)==105)&&(kb(s,9)==122)&&(kb(s,10)==101)) ? 1 : 0;

fn is_k10(s:ints, l:int) -> int =
  (l != 9) ? 0 : ((kb(s,0)==114)&&(kb(s,1)==101)&&(kb(s,2)==112)&&(kb(s,3)==70)&&(kb(s,4)==97)&&(kb(s,5)==99)&&(kb(s,6)==116)&&(kb(s,7)==111)&&(kb(s,8)==114)) ? 1 : 0;

fn is_k11(s:ints, l:int) -> int =
  (l != 26) ? 0 : ((kb(s,0)==101)&&(kb(s,1)==110)&&(kb(s,2)==97)&&(kb(s,3)==98)&&(kb(s,4)==108)&&(kb(s,5)==101)&&(kb(s,6)==68)&&(kb(s,7)==97)&&(kb(s,8)==116)&&(kb(s,9)==97)&&(kb(s,10)==73)&&(kb(s,11)==110)&&(kb(s,12)==116)&&(kb(s,13)==101)&&(kb(s,14)==103)&&(kb(s,15)==114)&&(kb(s,16)==105)&&(kb(s,17)==116)&&(kb(s,18)==121)&&(kb(s,19)==67)&&(kb(s,20)==111)&&(kb(s,21)==110)&&(kb(s,22)==116)&&(kb(s,23)==114)&&(kb(s,24)==111)&&(kb(s,25)==108)) ? 1 : 0;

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
  let s = p(s,0,104) in let s = p(s,1,111) in let s = p(s,2,109) in let s = p(s,3,101) in let s = p(s,4,80) in let s = p(s,5,97) in
  let s = p(s,6,116) in let s = p(s,7,104) in let s = p(s,8,32) in let s = p(s,9,61) in let s = p(s,10,32) in let s = p(s,11,36) in
  let s = p(s,12,83) in let s = p(s,13,80) in let s = p(s,14,76) in let s = p(s,15,85) in let s = p(s,16,78) in let s = p(s,17,75) in
  let s = p(s,18,95) in let s = p(s,19,68) in let s = p(s,20,66) in let s = p(s,21,47) in let s = p(s,22,109) in let s = p(s,23,97) in
  let s = p(s,24,105) in let s = p(s,25,110) in let s = p(s,26,47) in let s = p(s,27,100) in let s = p(s,28,98) in let s = p(s,29,10) in
  run_case(s, 0, 30, 0);

fn t1(s:ints) -> ints =
  let s = p(s,0,99) in let s = p(s,1,111) in let s = p(s,2,108) in let s = p(s,3,100) in let s = p(s,4,80) in let s = p(s,5,97) in
  let s = p(s,6,116) in let s = p(s,7,104) in let s = p(s,8,32) in let s = p(s,9,61) in let s = p(s,10,32) in let s = p(s,11,36) in
  let s = p(s,12,83) in let s = p(s,13,80) in let s = p(s,14,76) in let s = p(s,15,85) in let s = p(s,16,78) in let s = p(s,17,75) in
  let s = p(s,18,95) in let s = p(s,19,68) in let s = p(s,20,66) in let s = p(s,21,47) in let s = p(s,22,109) in let s = p(s,23,97) in
  let s = p(s,24,105) in let s = p(s,25,110) in let s = p(s,26,47) in let s = p(s,27,99) in let s = p(s,28,111) in let s = p(s,29,108) in
  let s = p(s,30,100) in let s = p(s,31,100) in let s = p(s,32,98) in let s = p(s,33,10) in
  run_case(s, 1, 34, 0);

fn t2(s:ints) -> ints =
  let s = p(s,0,116) in let s = p(s,1,104) in let s = p(s,2,97) in let s = p(s,3,119) in let s = p(s,4,101) in let s = p(s,5,100) in
  let s = p(s,6,80) in let s = p(s,7,97) in let s = p(s,8,116) in let s = p(s,9,104) in let s = p(s,10,32) in let s = p(s,11,61) in
  let s = p(s,12,32) in let s = p(s,13,36) in let s = p(s,14,83) in let s = p(s,15,80) in let s = p(s,16,76) in let s = p(s,17,85) in
  let s = p(s,18,78) in let s = p(s,19,75) in let s = p(s,20,95) in let s = p(s,21,68) in let s = p(s,22,66) in let s = p(s,23,47) in
  let s = p(s,24,109) in let s = p(s,25,97) in let s = p(s,26,105) in let s = p(s,27,110) in let s = p(s,28,47) in let s = p(s,29,116) in
  let s = p(s,30,104) in let s = p(s,31,97) in let s = p(s,32,119) in let s = p(s,33,101) in let s = p(s,34,100) in let s = p(s,35,100) in
  let s = p(s,36,98) in let s = p(s,37,10) in
  run_case(s, 2, 38, 0);

fn t3(s:ints) -> ints =
  let s = p(s,0,109) in let s = p(s,1,97) in let s = p(s,2,120) in let s = p(s,3,84) in let s = p(s,4,111) in let s = p(s,5,116) in
  let s = p(s,6,97) in let s = p(s,7,108) in let s = p(s,8,68) in let s = p(s,9,97) in let s = p(s,10,116) in let s = p(s,11,97) in
  let s = p(s,12,83) in let s = p(s,13,105) in let s = p(s,14,122) in let s = p(s,15,101) in let s = p(s,16,77) in let s = p(s,17,66) in
  let s = p(s,18,32) in let s = p(s,19,61) in let s = p(s,20,32) in let s = p(s,21,53) in let s = p(s,22,48) in let s = p(s,23,48) in
  let s = p(s,24,48) in let s = p(s,25,48) in let s = p(s,26,48) in let s = p(s,27,10) in
  run_case(s, 3, 28, 0);

fn t4(s:ints) -> ints =
  let s = p(s,0,102) in let s = p(s,1,114) in let s = p(s,2,111) in let s = p(s,3,122) in let s = p(s,4,101) in let s = p(s,5,110) in
  let s = p(s,6,84) in let s = p(s,7,105) in let s = p(s,8,109) in let s = p(s,9,101) in let s = p(s,10,80) in let s = p(s,11,101) in
  let s = p(s,12,114) in let s = p(s,13,105) in let s = p(s,14,111) in let s = p(s,15,100) in let s = p(s,16,73) in let s = p(s,17,110) in
  let s = p(s,18,83) in let s = p(s,19,101) in let s = p(s,20,99) in let s = p(s,21,115) in let s = p(s,22,32) in let s = p(s,23,61) in
  let s = p(s,24,32) in let s = p(s,25,49) in let s = p(s,26,56) in let s = p(s,27,56) in let s = p(s,28,54) in let s = p(s,29,57) in
  let s = p(s,30,55) in let s = p(s,31,54) in let s = p(s,32,48) in let s = p(s,33,48) in let s = p(s,34,10) in
  run_case(s, 4, 35, 0);

fn t5(s:ints) -> ints =
  let s = p(s,0,99) in let s = p(s,1,111) in let s = p(s,2,108) in let s = p(s,3,100) in let s = p(s,4,84) in let s = p(s,5,111) in
  let s = p(s,6,70) in let s = p(s,7,114) in let s = p(s,8,111) in let s = p(s,9,122) in let s = p(s,10,101) in let s = p(s,11,110) in
  let s = p(s,12,68) in let s = p(s,13,105) in let s = p(s,14,114) in let s = p(s,15,32) in let s = p(s,16,61) in let s = p(s,17,32) in
  let s = p(s,18,47) in let s = p(s,19,97) in let s = p(s,20,114) in let s = p(s,21,99) in let s = p(s,22,104) in let s = p(s,23,105) in
  let s = p(s,24,118) in let s = p(s,25,101) in let s = p(s,26,47) in let s = p(s,27,109) in let s = p(s,28,97) in let s = p(s,29,105) in
  let s = p(s,30,110) in let s = p(s,31,10) in
  run_case(s, 5, 32, 0);

fn t6(s:ints) -> ints =
  let s = p(s,0,109) in let s = p(s,1,97) in let s = p(s,2,120) in let s = p(s,3,72) in let s = p(s,4,111) in let s = p(s,5,116) in
  let s = p(s,6,66) in let s = p(s,7,117) in let s = p(s,8,99) in let s = p(s,9,107) in let s = p(s,10,101) in let s = p(s,11,116) in
  let s = p(s,12,115) in let s = p(s,13,32) in let s = p(s,14,61) in let s = p(s,15,32) in let s = p(s,16,49) in let s = p(s,17,48) in
  let s = p(s,18,10) in
  run_case(s, 6, 19, 0);

fn t7(s:ints) -> ints =
  let s = p(s,0,109) in let s = p(s,1,97) in let s = p(s,2,120) in let s = p(s,3,87) in let s = p(s,4,97) in let s = p(s,5,114) in
  let s = p(s,6,109) in let s = p(s,7,68) in let s = p(s,8,66) in let s = p(s,9,67) in let s = p(s,10,111) in let s = p(s,11,117) in
  let s = p(s,12,110) in let s = p(s,13,116) in let s = p(s,14,32) in let s = p(s,15,61) in let s = p(s,16,32) in let s = p(s,17,51) in
  let s = p(s,18,48) in let s = p(s,19,48) in let s = p(s,20,10) in
  run_case(s, 7, 21, 0);

fn t8(s:ints) -> ints =
  let s = p(s,0,109) in let s = p(s,1,97) in let s = p(s,2,120) in let s = p(s,3,68) in let s = p(s,4,97) in let s = p(s,5,116) in
  let s = p(s,6,97) in let s = p(s,7,83) in let s = p(s,8,105) in let s = p(s,9,122) in let s = p(s,10,101) in let s = p(s,11,32) in
  let s = p(s,12,61) in let s = p(s,13,32) in let s = p(s,14,97) in let s = p(s,15,117) in let s = p(s,16,116) in let s = p(s,17,111) in
  let s = p(s,18,95) in let s = p(s,19,104) in let s = p(s,20,105) in let s = p(s,21,103) in let s = p(s,22,104) in let s = p(s,23,95) in
  let s = p(s,24,118) in let s = p(s,25,111) in let s = p(s,26,108) in let s = p(s,27,117) in let s = p(s,28,109) in let s = p(s,29,101) in
  let s = p(s,30,10) in
  run_case(s, 8, 31, 0);

fn t9(s:ints) -> ints =
  let s = p(s,0,114) in let s = p(s,1,101) in let s = p(s,2,112) in let s = p(s,3,70) in let s = p(s,4,97) in let s = p(s,5,99) in
  let s = p(s,6,116) in let s = p(s,7,111) in let s = p(s,8,114) in let s = p(s,9,32) in let s = p(s,10,61) in let s = p(s,11,32) in
  let s = p(s,12,97) in let s = p(s,13,117) in let s = p(s,14,116) in let s = p(s,15,111) in let s = p(s,16,10) in
  run_case(s, 9, 17, 0);

fn t10(s:ints) -> ints =
  let s = p(s,0,101) in let s = p(s,1,110) in let s = p(s,2,97) in let s = p(s,3,98) in let s = p(s,4,108) in let s = p(s,5,101) in
  let s = p(s,6,68) in let s = p(s,7,97) in let s = p(s,8,116) in let s = p(s,9,97) in let s = p(s,10,73) in let s = p(s,11,110) in
  let s = p(s,12,116) in let s = p(s,13,101) in let s = p(s,14,103) in let s = p(s,15,114) in let s = p(s,16,105) in let s = p(s,17,116) in
  let s = p(s,18,121) in let s = p(s,19,67) in let s = p(s,20,111) in let s = p(s,21,110) in let s = p(s,22,116) in let s = p(s,23,114) in
  let s = p(s,24,111) in let s = p(s,25,108) in let s = p(s,26,32) in let s = p(s,27,61) in let s = p(s,28,32) in let s = p(s,29,116) in
  let s = p(s,30,114) in let s = p(s,31,117) in let s = p(s,32,101) in let s = p(s,33,10) in
  run_case(s, 10, 34, 0);

fn t11(s:ints) -> ints =
  let s = p(s,0,100) in let s = p(s,1,105) in let s = p(s,2,115) in let s = p(s,3,97) in let s = p(s,4,98) in let s = p(s,5,108) in
  let s = p(s,6,101) in let s = p(s,7,100) in let s = p(s,8,32) in let s = p(s,9,61) in let s = p(s,10,32) in let s = p(s,11,102) in
  let s = p(s,12,97) in let s = p(s,13,108) in let s = p(s,14,115) in let s = p(s,15,101) in let s = p(s,16,10) in
  run_case(s, 11, 17, 0);

fn t12(s:ints) -> ints =
  let s = p(s,0,91) in let s = p(s,1,109) in let s = p(s,2,97) in let s = p(s,3,105) in let s = p(s,4,110) in let s = p(s,5,93) in
  let s = p(s,6,10) in let s = p(s,7,104) in let s = p(s,8,111) in let s = p(s,9,109) in let s = p(s,10,101) in let s = p(s,11,80) in
  let s = p(s,12,97) in let s = p(s,13,116) in let s = p(s,14,104) in let s = p(s,15,32) in let s = p(s,16,61) in let s = p(s,17,32) in
  let s = p(s,18,47) in let s = p(s,19,100) in let s = p(s,20,98) in let s = p(s,21,47) in let s = p(s,22,104) in let s = p(s,23,111) in
  let s = p(s,24,116) in let s = p(s,25,10) in let s = p(s,26,99) in let s = p(s,27,111) in let s = p(s,28,108) in let s = p(s,29,100) in
  let s = p(s,30,80) in let s = p(s,31,97) in let s = p(s,32,116) in let s = p(s,33,104) in let s = p(s,34,32) in let s = p(s,35,61) in
  let s = p(s,36,32) in let s = p(s,37,47) in let s = p(s,38,100) in let s = p(s,39,98) in let s = p(s,40,47) in let s = p(s,41,99) in
  let s = p(s,42,111) in let s = p(s,43,108) in let s = p(s,44,100) in let s = p(s,45,10) in
  run_case(s, 12, 46, 0);

fn t13(s:ints) -> ints =
  let s = p(s,0,91) in let s = p(s,1,115) in let s = p(s,2,101) in let s = p(s,3,99) in let s = p(s,4,93) in let s = p(s,5,13) in
  let s = p(s,6,10) in let s = p(s,7,114) in let s = p(s,8,101) in let s = p(s,9,112) in let s = p(s,10,70) in let s = p(s,11,97) in
  let s = p(s,12,99) in let s = p(s,13,116) in let s = p(s,14,111) in let s = p(s,15,114) in let s = p(s,16,32) in let s = p(s,17,61) in
  let s = p(s,18,32) in let s = p(s,19,97) in let s = p(s,20,117) in let s = p(s,21,116) in let s = p(s,22,111) in let s = p(s,23,13) in
  let s = p(s,24,10) in let s = p(s,25,100) in let s = p(s,26,105) in let s = p(s,27,115) in let s = p(s,28,97) in let s = p(s,29,98) in
  let s = p(s,30,108) in let s = p(s,31,101) in let s = p(s,32,100) in let s = p(s,33,32) in let s = p(s,34,61) in let s = p(s,35,32) in
  let s = p(s,36,48) in let s = p(s,37,13) in let s = p(s,38,10) in
  run_case(s, 13, 39, 0);

fn t14(s:ints) -> ints =
  let s = p(s,0,35) in let s = p(s,1,32) in let s = p(s,2,104) in let s = p(s,3,97) in let s = p(s,4,115) in let s = p(s,5,104) in
  let s = p(s,6,32) in let s = p(s,7,99) in let s = p(s,8,111) in let s = p(s,9,109) in let s = p(s,10,109) in let s = p(s,11,101) in
  let s = p(s,12,110) in let s = p(s,13,116) in let s = p(s,14,10) in let s = p(s,15,104) in let s = p(s,16,111) in let s = p(s,17,109) in
  let s = p(s,18,101) in let s = p(s,19,80) in let s = p(s,20,97) in let s = p(s,21,116) in let s = p(s,22,104) in let s = p(s,23,32) in
  let s = p(s,24,61) in let s = p(s,25,32) in let s = p(s,26,47) in let s = p(s,27,100) in let s = p(s,28,98) in let s = p(s,29,47) in
  let s = p(s,30,104) in let s = p(s,31,10) in
  run_case(s, 14, 32, 0);

fn t15(s:ints) -> ints =
  let s = p(s,0,59) in let s = p(s,1,32) in let s = p(s,2,115) in let s = p(s,3,101) in let s = p(s,4,109) in let s = p(s,5,105) in
  let s = p(s,6,32) in let s = p(s,7,99) in let s = p(s,8,111) in let s = p(s,9,109) in let s = p(s,10,109) in let s = p(s,11,101) in
  let s = p(s,12,110) in let s = p(s,13,116) in let s = p(s,14,10) in let s = p(s,15,99) in let s = p(s,16,111) in let s = p(s,17,108) in
  let s = p(s,18,100) in let s = p(s,19,80) in let s = p(s,20,97) in let s = p(s,21,116) in let s = p(s,22,104) in let s = p(s,23,32) in
  let s = p(s,24,61) in let s = p(s,25,32) in let s = p(s,26,47) in let s = p(s,27,100) in let s = p(s,28,98) in let s = p(s,29,47) in
  let s = p(s,30,99) in let s = p(s,31,10) in
  run_case(s, 15, 32, 0);

fn t16(s:ints) -> ints =
  let s = p(s,0,109) in let s = p(s,1,97) in let s = p(s,2,120) in let s = p(s,3,72) in let s = p(s,4,111) in let s = p(s,5,116) in
  let s = p(s,6,66) in let s = p(s,7,117) in let s = p(s,8,99) in let s = p(s,9,107) in let s = p(s,10,101) in let s = p(s,11,116) in
  let s = p(s,12,115) in let s = p(s,13,32) in let s = p(s,14,61) in let s = p(s,15,32) in let s = p(s,16,54) in let s = p(s,17,32) in
  let s = p(s,18,59) in let s = p(s,19,32) in let s = p(s,20,105) in let s = p(s,21,110) in let s = p(s,22,108) in let s = p(s,23,105) in
  let s = p(s,24,110) in let s = p(s,25,101) in let s = p(s,26,10) in let s = p(s,27,109) in let s = p(s,28,97) in let s = p(s,29,120) in
  let s = p(s,30,87) in let s = p(s,31,97) in let s = p(s,32,114) in let s = p(s,33,109) in let s = p(s,34,68) in let s = p(s,35,66) in
  let s = p(s,36,67) in let s = p(s,37,111) in let s = p(s,38,117) in let s = p(s,39,110) in let s = p(s,40,116) in let s = p(s,41,32) in
  let s = p(s,42,61) in let s = p(s,43,32) in let s = p(s,44,49) in let s = p(s,45,48) in let s = p(s,46,48) in let s = p(s,47,10) in
  run_case(s, 16, 48, 0);

fn t17(s:ints) -> ints =
  let s = p(s,0,32) in let s = p(s,1,32) in let s = p(s,2,100) in let s = p(s,3,105) in let s = p(s,4,115) in let s = p(s,5,97) in
  let s = p(s,6,98) in let s = p(s,7,108) in let s = p(s,8,101) in let s = p(s,9,100) in let s = p(s,10,32) in let s = p(s,11,32) in
  let s = p(s,12,32) in let s = p(s,13,61) in let s = p(s,14,32) in let s = p(s,15,32) in let s = p(s,16,32) in let s = p(s,17,116) in
  let s = p(s,18,114) in let s = p(s,19,117) in let s = p(s,20,101) in let s = p(s,21,10) in
  run_case(s, 17, 22, 0);

fn t18(s:ints) -> ints =
  let s = p(s,0,114) in let s = p(s,1,101) in let s = p(s,2,112) in let s = p(s,3,70) in let s = p(s,4,97) in let s = p(s,5,99) in
  let s = p(s,6,116) in let s = p(s,7,111) in let s = p(s,8,114) in let s = p(s,9,61) in let s = p(s,10,49) in let s = p(s,11,10) in
  let s = p(s,12,109) in let s = p(s,13,97) in let s = p(s,14,120) in let s = p(s,15,68) in let s = p(s,16,97) in let s = p(s,17,116) in
  let s = p(s,18,97) in let s = p(s,19,83) in let s = p(s,20,105) in let s = p(s,21,122) in let s = p(s,22,101) in let s = p(s,23,61) in
  let s = p(s,24,97) in let s = p(s,25,117) in let s = p(s,26,116) in let s = p(s,27,111) in let s = p(s,28,10) in
  run_case(s, 18, 29, 0);

fn t19(s:ints) -> ints =
  let s = p(s,0,99) in let s = p(s,1,111) in let s = p(s,2,108) in let s = p(s,3,100) in let s = p(s,4,84) in let s = p(s,5,111) in
  let s = p(s,6,70) in let s = p(s,7,114) in let s = p(s,8,111) in let s = p(s,9,122) in let s = p(s,10,101) in let s = p(s,11,110) in
  let s = p(s,12,68) in let s = p(s,13,105) in let s = p(s,14,114) in let s = p(s,15,32) in let s = p(s,16,61) in let s = p(s,17,32) in
  let s = p(s,18,47) in let s = p(s,19,102) in let s = p(s,20,114) in let s = p(s,21,111) in let s = p(s,22,122) in let s = p(s,23,101) in
  let s = p(s,24,110) in
  run_case(s, 19, 25, 0);

fn t20(s:ints) -> ints =
  let s = p(s,0,91) in let s = p(s,1,100) in let s = p(s,2,101) in let s = p(s,3,102) in let s = p(s,4,97) in let s = p(s,5,117) in
  let s = p(s,6,108) in let s = p(s,7,116) in let s = p(s,8,93) in let s = p(s,9,10) in let s = p(s,10,114) in let s = p(s,11,101) in
  let s = p(s,12,112) in let s = p(s,13,70) in let s = p(s,14,97) in let s = p(s,15,99) in let s = p(s,16,116) in let s = p(s,17,111) in
  let s = p(s,18,114) in let s = p(s,19,32) in let s = p(s,20,61) in let s = p(s,21,32) in let s = p(s,22,97) in let s = p(s,23,117) in
  let s = p(s,24,116) in let s = p(s,25,111) in let s = p(s,26,10) in let s = p(s,27,101) in let s = p(s,28,110) in let s = p(s,29,97) in
  let s = p(s,30,98) in let s = p(s,31,108) in let s = p(s,32,101) in let s = p(s,33,68) in let s = p(s,34,97) in let s = p(s,35,116) in
  let s = p(s,36,97) in let s = p(s,37,73) in let s = p(s,38,110) in let s = p(s,39,116) in let s = p(s,40,101) in let s = p(s,41,103) in
  let s = p(s,42,114) in let s = p(s,43,105) in let s = p(s,44,116) in let s = p(s,45,121) in let s = p(s,46,67) in let s = p(s,47,111) in
  let s = p(s,48,110) in let s = p(s,49,116) in let s = p(s,50,114) in let s = p(s,51,111) in let s = p(s,52,108) in let s = p(s,53,32) in
  let s = p(s,54,61) in let s = p(s,55,32) in let s = p(s,56,49) in let s = p(s,57,10) in let s = p(s,58,109) in let s = p(s,59,97) in
  let s = p(s,60,120) in let s = p(s,61,72) in let s = p(s,62,111) in let s = p(s,63,116) in let s = p(s,64,66) in let s = p(s,65,117) in
  let s = p(s,66,99) in let s = p(s,67,107) in let s = p(s,68,101) in let s = p(s,69,116) in let s = p(s,70,115) in let s = p(s,71,32) in
  let s = p(s,72,61) in let s = p(s,73,32) in let s = p(s,74,51) in let s = p(s,75,10) in
  run_case(s, 20, 76, 0);

fn t21(s:ints) -> ints =
  let s = p(s,0,91) in let s = p(s,1,97) in let s = p(s,2,93) in let s = p(s,3,13) in let s = p(s,4,10) in let s = p(s,5,104) in
  let s = p(s,6,111) in let s = p(s,7,109) in let s = p(s,8,101) in let s = p(s,9,80) in let s = p(s,10,97) in let s = p(s,11,116) in
  let s = p(s,12,104) in let s = p(s,13,61) in let s = p(s,14,104) in let s = p(s,15,13) in let s = p(s,16,10) in let s = p(s,17,99) in
  let s = p(s,18,111) in let s = p(s,19,108) in let s = p(s,20,100) in let s = p(s,21,80) in let s = p(s,22,97) in let s = p(s,23,116) in
  let s = p(s,24,104) in let s = p(s,25,61) in let s = p(s,26,99) in let s = p(s,27,13) in let s = p(s,28,10) in let s = p(s,29,116) in
  let s = p(s,30,104) in let s = p(s,31,97) in let s = p(s,32,119) in let s = p(s,33,101) in let s = p(s,34,100) in let s = p(s,35,80) in
  let s = p(s,36,97) in let s = p(s,37,116) in let s = p(s,38,104) in let s = p(s,39,61) in let s = p(s,40,116) in let s = p(s,41,13) in
  let s = p(s,42,10) in let s = p(s,43,109) in let s = p(s,44,97) in let s = p(s,45,120) in let s = p(s,46,84) in let s = p(s,47,111) in
  let s = p(s,48,116) in let s = p(s,49,97) in let s = p(s,50,108) in let s = p(s,51,68) in let s = p(s,52,97) in let s = p(s,53,116) in
  let s = p(s,54,97) in let s = p(s,55,83) in let s = p(s,56,105) in let s = p(s,57,122) in let s = p(s,58,101) in let s = p(s,59,77) in
  let s = p(s,60,66) in let s = p(s,61,61) in let s = p(s,62,49) in let s = p(s,63,48) in let s = p(s,64,48) in let s = p(s,65,13) in
  let s = p(s,66,10) in let s = p(s,67,102) in let s = p(s,68,114) in let s = p(s,69,111) in let s = p(s,70,122) in let s = p(s,71,101) in
  let s = p(s,72,110) in let s = p(s,73,84) in let s = p(s,74,105) in let s = p(s,75,109) in let s = p(s,76,101) in let s = p(s,77,80) in
  let s = p(s,78,101) in let s = p(s,79,114) in let s = p(s,80,105) in let s = p(s,81,111) in let s = p(s,82,100) in let s = p(s,83,73) in
  let s = p(s,84,110) in let s = p(s,85,83) in let s = p(s,86,101) in let s = p(s,87,99) in let s = p(s,88,115) in let s = p(s,89,61) in
  let s = p(s,90,56) in let s = p(s,91,54) in let s = p(s,92,52) in let s = p(s,93,48) in let s = p(s,94,48) in let s = p(s,95,13) in
  let s = p(s,96,10) in let s = p(s,97,99) in let s = p(s,98,111) in let s = p(s,99,108) in let s = p(s,100,100) in let s = p(s,101,84) in
  let s = p(s,102,111) in let s = p(s,103,70) in let s = p(s,104,114) in let s = p(s,105,111) in let s = p(s,106,122) in let s = p(s,107,101) in
  let s = p(s,108,110) in let s = p(s,109,68) in let s = p(s,110,105) in let s = p(s,111,114) in let s = p(s,112,61) in let s = p(s,113,47) in
  let s = p(s,114,102) in let s = p(s,115,13) in let s = p(s,116,10) in
  run_case(s, 21, 117, 0);

fn t22(s:ints) -> ints =
  let s = p(s,0,91) in let s = p(s,1,98) in let s = p(s,2,93) in let s = p(s,3,13) in let s = p(s,4,10) in let s = p(s,5,109) in
  let s = p(s,6,97) in let s = p(s,7,120) in let s = p(s,8,72) in let s = p(s,9,111) in let s = p(s,10,116) in let s = p(s,11,66) in
  let s = p(s,12,117) in let s = p(s,13,99) in let s = p(s,14,107) in let s = p(s,15,101) in let s = p(s,16,116) in let s = p(s,17,115) in
  let s = p(s,18,61) in let s = p(s,19,51) in let s = p(s,20,13) in let s = p(s,21,10) in let s = p(s,22,109) in let s = p(s,23,97) in
  let s = p(s,24,120) in let s = p(s,25,87) in let s = p(s,26,97) in let s = p(s,27,114) in let s = p(s,28,109) in let s = p(s,29,68) in
  let s = p(s,30,66) in let s = p(s,31,67) in let s = p(s,32,111) in let s = p(s,33,117) in let s = p(s,34,110) in let s = p(s,35,116) in
  let s = p(s,36,61) in let s = p(s,37,51) in let s = p(s,38,48) in let s = p(s,39,48) in let s = p(s,40,13) in let s = p(s,41,10) in
  let s = p(s,42,109) in let s = p(s,43,97) in let s = p(s,44,120) in let s = p(s,45,68) in let s = p(s,46,97) in let s = p(s,47,116) in
  let s = p(s,48,97) in let s = p(s,49,83) in let s = p(s,50,105) in let s = p(s,51,122) in let s = p(s,52,101) in let s = p(s,53,61) in
  let s = p(s,54,97) in let s = p(s,55,117) in let s = p(s,56,116) in let s = p(s,57,111) in let s = p(s,58,13) in let s = p(s,59,10) in
  let s = p(s,60,114) in let s = p(s,61,101) in let s = p(s,62,112) in let s = p(s,63,70) in let s = p(s,64,97) in let s = p(s,65,99) in
  let s = p(s,66,116) in let s = p(s,67,111) in let s = p(s,68,114) in let s = p(s,69,61) in let s = p(s,70,97) in let s = p(s,71,117) in
  let s = p(s,72,116) in let s = p(s,73,111) in let s = p(s,74,13) in let s = p(s,75,10) in let s = p(s,76,101) in let s = p(s,77,110) in
  let s = p(s,78,97) in let s = p(s,79,98) in let s = p(s,80,108) in let s = p(s,81,101) in let s = p(s,82,68) in let s = p(s,83,97) in
  let s = p(s,84,116) in let s = p(s,85,97) in let s = p(s,86,73) in let s = p(s,87,110) in let s = p(s,88,116) in let s = p(s,89,101) in
  let s = p(s,90,103) in let s = p(s,91,114) in let s = p(s,92,105) in let s = p(s,93,116) in let s = p(s,94,121) in let s = p(s,95,67) in
  let s = p(s,96,111) in let s = p(s,97,110) in let s = p(s,98,116) in let s = p(s,99,114) in let s = p(s,100,111) in let s = p(s,101,108) in
  let s = p(s,102,61) in let s = p(s,103,116) in let s = p(s,104,114) in let s = p(s,105,117) in let s = p(s,106,101) in let s = p(s,107,13) in
  let s = p(s,108,10) in let s = p(s,109,100) in let s = p(s,110,105) in let s = p(s,111,115) in let s = p(s,112,97) in let s = p(s,113,98) in
  let s = p(s,114,108) in let s = p(s,115,101) in let s = p(s,116,100) in let s = p(s,117,61) in let s = p(s,118,48) in let s = p(s,119,13) in
  let s = p(s,120,10) in
  run_case(s, 22, 121, 0);

fn t23(s:ints) -> ints =
  let s = p(s,0,104) in let s = p(s,1,111) in let s = p(s,2,109) in let s = p(s,3,101) in let s = p(s,4,112) in let s = p(s,5,97) in
  let s = p(s,6,116) in let s = p(s,7,104) in let s = p(s,8,32) in let s = p(s,9,61) in let s = p(s,10,32) in let s = p(s,11,47) in
  let s = p(s,12,100) in let s = p(s,13,98) in let s = p(s,14,47) in let s = p(s,15,104) in let s = p(s,16,10) in
  run_case(s, 23, 17, 5);

fn t24(s:ints) -> ints =
  let s = p(s,0,117) in let s = p(s,1,110) in let s = p(s,2,107) in let s = p(s,3,110) in let s = p(s,4,111) in let s = p(s,5,119) in
  let s = p(s,6,110) in let s = p(s,7,75) in let s = p(s,8,101) in let s = p(s,9,121) in let s = p(s,10,32) in let s = p(s,11,61) in
  let s = p(s,12,32) in let s = p(s,13,49) in let s = p(s,14,10) in
  run_case(s, 24, 15, 5);

fn t25(s:ints) -> ints =
  let s = p(s,0,109) in let s = p(s,1,97) in let s = p(s,2,120) in let s = p(s,3,72) in let s = p(s,4,111) in let s = p(s,5,116) in
  let s = p(s,6,66) in let s = p(s,7,117) in let s = p(s,8,99) in let s = p(s,9,107) in let s = p(s,10,101) in let s = p(s,11,116) in
  let s = p(s,12,115) in let s = p(s,13,69) in let s = p(s,14,120) in let s = p(s,15,116) in let s = p(s,16,114) in let s = p(s,17,97) in
  let s = p(s,18,32) in let s = p(s,19,61) in let s = p(s,20,32) in let s = p(s,21,53) in let s = p(s,22,10) in
  run_case(s, 25, 23, 5);

fn t26(s:ints) -> ints =
  let s = p(s,0,100) in let s = p(s,1,105) in let s = p(s,2,115) in let s = p(s,3,32) in let s = p(s,4,61) in let s = p(s,5,32) in
  let s = p(s,6,48) in let s = p(s,7,10) in
  run_case(s, 26, 8, 5);

fn t27(s:ints) -> ints =
  let s = p(s,0,104) in let s = p(s,1,111) in let s = p(s,2,109) in let s = p(s,3,101) in let s = p(s,4,80) in let s = p(s,5,97) in
  let s = p(s,6,116) in let s = p(s,7,104) in let s = p(s,8,32) in let s = p(s,9,61) in let s = p(s,10,32) in let s = p(s,11,97) in
  let s = p(s,12,10) in let s = p(s,13,104) in let s = p(s,14,111) in let s = p(s,15,109) in let s = p(s,16,101) in let s = p(s,17,80) in
  let s = p(s,18,97) in let s = p(s,19,116) in let s = p(s,20,104) in let s = p(s,21,32) in let s = p(s,22,61) in let s = p(s,23,32) in
  let s = p(s,24,98) in let s = p(s,25,10) in
  run_case(s, 27, 26, 6);

fn t28(s:ints) -> ints =
  let s = p(s,0,100) in let s = p(s,1,105) in let s = p(s,2,115) in let s = p(s,3,97) in let s = p(s,4,98) in let s = p(s,5,108) in
  let s = p(s,6,101) in let s = p(s,7,100) in let s = p(s,8,32) in let s = p(s,9,61) in let s = p(s,10,32) in let s = p(s,11,48) in
  let s = p(s,12,10) in let s = p(s,13,114) in let s = p(s,14,101) in let s = p(s,15,112) in let s = p(s,16,70) in let s = p(s,17,97) in
  let s = p(s,18,99) in let s = p(s,19,116) in let s = p(s,20,111) in let s = p(s,21,114) in let s = p(s,22,32) in let s = p(s,23,61) in
  let s = p(s,24,32) in let s = p(s,25,97) in let s = p(s,26,117) in let s = p(s,27,116) in let s = p(s,28,111) in let s = p(s,29,10) in
  let s = p(s,30,100) in let s = p(s,31,105) in let s = p(s,32,115) in let s = p(s,33,97) in let s = p(s,34,98) in let s = p(s,35,108) in
  let s = p(s,36,101) in let s = p(s,37,100) in let s = p(s,38,32) in let s = p(s,39,61) in let s = p(s,40,32) in let s = p(s,41,49) in
  let s = p(s,42,10) in
  run_case(s, 28, 43, 6);

fn t29(s:ints) -> ints =
  let s = p(s,0,109) in let s = p(s,1,97) in let s = p(s,2,120) in let s = p(s,3,72) in let s = p(s,4,111) in let s = p(s,5,116) in
  let s = p(s,6,66) in let s = p(s,7,117) in let s = p(s,8,99) in let s = p(s,9,107) in let s = p(s,10,101) in let s = p(s,11,116) in
  let s = p(s,12,115) in let s = p(s,13,32) in let s = p(s,14,61) in let s = p(s,15,32) in let s = p(s,16,51) in let s = p(s,17,10) in
  let s = p(s,18,109) in let s = p(s,19,97) in let s = p(s,20,120) in let s = p(s,21,72) in let s = p(s,22,111) in let s = p(s,23,116) in
  let s = p(s,24,66) in let s = p(s,25,117) in let s = p(s,26,99) in let s = p(s,27,107) in let s = p(s,28,101) in let s = p(s,29,116) in
  let s = p(s,30,115) in let s = p(s,31,32) in let s = p(s,32,61) in let s = p(s,33,32) in let s = p(s,34,54) in let s = p(s,35,10) in
  run_case(s, 29, 36, 6);

fn t30(s:ints) -> ints =
  let s = p(s,0,99) in let s = p(s,1,111) in let s = p(s,2,108) in let s = p(s,3,100) in let s = p(s,4,80) in let s = p(s,5,97) in
  let s = p(s,6,116) in let s = p(s,7,104) in let s = p(s,8,32) in let s = p(s,9,61) in let s = p(s,10,32) in let s = p(s,11,97) in
  let s = p(s,12,13) in let s = p(s,13,10) in let s = p(s,14,116) in let s = p(s,15,104) in let s = p(s,16,97) in let s = p(s,17,119) in
  let s = p(s,18,101) in let s = p(s,19,100) in let s = p(s,20,80) in let s = p(s,21,97) in let s = p(s,22,116) in let s = p(s,23,104) in
  let s = p(s,24,32) in let s = p(s,25,61) in let s = p(s,26,32) in let s = p(s,27,98) in let s = p(s,28,13) in let s = p(s,29,10) in
  let s = p(s,30,99) in let s = p(s,31,111) in let s = p(s,32,108) in let s = p(s,33,100) in let s = p(s,34,80) in let s = p(s,35,97) in
  let s = p(s,36,116) in let s = p(s,37,104) in let s = p(s,38,32) in let s = p(s,39,61) in let s = p(s,40,32) in let s = p(s,41,99) in
  let s = p(s,42,13) in let s = p(s,43,10) in
  run_case(s, 30, 44, 6);

fn t31(s:ints) -> ints =
  let s = p(s,0,109) in let s = p(s,1,97) in let s = p(s,2,120) in let s = p(s,3,68) in let s = p(s,4,97) in let s = p(s,5,116) in
  let s = p(s,6,97) in let s = p(s,7,83) in let s = p(s,8,105) in let s = p(s,9,122) in let s = p(s,10,101) in let s = p(s,11,32) in
  let s = p(s,12,61) in let s = p(s,13,32) in let s = p(s,14,97) in let s = p(s,15,117) in let s = p(s,16,116) in let s = p(s,17,111) in
  let s = p(s,18,10) in let s = p(s,19,109) in let s = p(s,20,97) in let s = p(s,21,120) in let s = p(s,22,68) in let s = p(s,23,97) in
  let s = p(s,24,116) in let s = p(s,25,97) in let s = p(s,26,83) in let s = p(s,27,105) in let s = p(s,28,122) in let s = p(s,29,101) in
  let s = p(s,30,32) in let s = p(s,31,61) in let s = p(s,32,32) in let s = p(s,33,49) in let s = p(s,34,48) in let s = p(s,35,48) in
  let s = p(s,36,48) in let s = p(s,37,10) in
  run_case(s, 31, 38, 6);

fn t32(s:ints) -> ints =
  let s = p(s,0,9) in let s = p(s,1,104) in let s = p(s,2,111) in let s = p(s,3,109) in let s = p(s,4,101) in let s = p(s,5,80) in
  let s = p(s,6,97) in let s = p(s,7,116) in let s = p(s,8,104) in let s = p(s,9,32) in let s = p(s,10,61) in let s = p(s,11,32) in
  let s = p(s,12,97) in let s = p(s,13,10) in
  run_case(s, 32, 14, 2);

fn t33(s:ints) -> ints =
  let s = p(s,0,100) in let s = p(s,1,105) in let s = p(s,2,115) in let s = p(s,3,97) in let s = p(s,4,98) in let s = p(s,5,108) in
  let s = p(s,6,101) in let s = p(s,7,100) in let s = p(s,8,32) in let s = p(s,9,61) in let s = p(s,10,9) in let s = p(s,11,48) in
  let s = p(s,12,10) in
  run_case(s, 33, 13, 2);

fn t34(s:ints) -> ints =
  let s = p(s,0,104) in let s = p(s,1,111) in let s = p(s,2,109) in let s = p(s,3,101) in let s = p(s,4,80) in let s = p(s,5,97) in
  let s = p(s,6,116) in let s = p(s,7,104) in let s = p(s,8,32) in let s = p(s,9,61) in let s = p(s,10,32) in let s = p(s,11,97) in
  let s = p(s,12,1) in let s = p(s,13,10) in
  run_case(s, 34, 14, 1);

fn t35(s:ints) -> ints =
  let s = p(s,0,100) in let s = p(s,1,105) in let s = p(s,2,115) in let s = p(s,3,97) in let s = p(s,4,98) in let s = p(s,5,108) in
  let s = p(s,6,101) in let s = p(s,7,100) in let s = p(s,8,32) in let s = p(s,9,61) in let s = p(s,10,32) in let s = p(s,11,7) in
  let s = p(s,12,48) in let s = p(s,13,10) in
  run_case(s, 35, 14, 1);

fn t36(s:ints) -> ints =
  let s = p(s,0,99) in let s = p(s,1,111) in let s = p(s,2,108) in let s = p(s,3,100) in let s = p(s,4,80) in let s = p(s,5,97) in
  let s = p(s,6,116) in let s = p(s,7,104) in let s = p(s,8,32) in let s = p(s,9,61) in let s = p(s,10,32) in let s = p(s,11,27) in
  let s = p(s,12,99) in let s = p(s,13,10) in
  run_case(s, 36, 14, 1);

fn t37(s:ints) -> ints =
  let s = p(s,0,114) in let s = p(s,1,101) in let s = p(s,2,112) in let s = p(s,3,70) in let s = p(s,4,97) in let s = p(s,5,99) in
  let s = p(s,6,116) in let s = p(s,7,111) in let s = p(s,8,114) in let s = p(s,9,32) in let s = p(s,10,61) in let s = p(s,11,32) in
  let s = p(s,12,97) in let s = p(s,13,127) in let s = p(s,14,10) in
  run_case(s, 37, 15, 1);

fn t38(s:ints) -> ints =
  let s = p(s,0,100) in let s = p(s,1,105) in let s = p(s,2,115) in let s = p(s,3,97) in let s = p(s,4,98) in let s = p(s,5,108) in
  let s = p(s,6,101) in let s = p(s,7,100) in let s = p(s,8,32) in let s = p(s,9,61) in let s = p(s,10,32) in let s = p(s,11,48) in
  let s = p(s,12,13) in let s = p(s,13,104) in let s = p(s,14,111) in let s = p(s,15,109) in let s = p(s,16,101) in let s = p(s,17,80) in
  let s = p(s,18,97) in let s = p(s,19,116) in let s = p(s,20,104) in let s = p(s,21,32) in let s = p(s,22,61) in let s = p(s,23,32) in
  let s = p(s,24,97) in let s = p(s,25,10) in
  run_case(s, 38, 26, 7);

fn t39(s:ints) -> ints =
  let s = p(s,0,100) in let s = p(s,1,105) in let s = p(s,2,115) in let s = p(s,3,97) in let s = p(s,4,98) in let s = p(s,5,108) in
  let s = p(s,6,101) in let s = p(s,7,100) in let s = p(s,8,32) in let s = p(s,9,61) in let s = p(s,10,32) in let s = p(s,11,48) in
  let s = p(s,12,13) in
  run_case(s, 39, 13, 7);

fn t40(s:ints) -> ints =
  run_case(s, 40, 0, 8);

fn t41(s:ints) -> ints =
  let s = p(s,0,35) in let s = p(s,1,32) in let s = p(s,2,99) in let s = p(s,3,111) in let s = p(s,4,109) in let s = p(s,5,109) in
  let s = p(s,6,101) in let s = p(s,7,110) in let s = p(s,8,116) in let s = p(s,9,32) in let s = p(s,10,111) in let s = p(s,11,110) in
  let s = p(s,12,108) in let s = p(s,13,121) in let s = p(s,14,10) in let s = p(s,15,91) in let s = p(s,16,109) in let s = p(s,17,97) in
  let s = p(s,18,105) in let s = p(s,19,110) in let s = p(s,20,93) in let s = p(s,21,10) in
  run_case(s, 41, 22, 8);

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
  wr(s, 7, 1397770584);

fn main(s:ints) -> ints =
  finish_main(iterate(sum_pass_step, 44, wr(run_all_d(run_all_c(run_all_b(run_all_a(s)))), 1, 0), 0));
