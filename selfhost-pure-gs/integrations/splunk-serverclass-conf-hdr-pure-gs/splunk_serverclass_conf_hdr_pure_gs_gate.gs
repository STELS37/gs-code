// splunk_serverclass_conf_hdr_pure_gs_gate.gs
// Pure-GS zero-libc ELF64 validator for Splunk serverclass.conf headers.
// Allowlisted keys (12):
//   1  whitelist.0               (bit 1)
//   2  blacklist.0               (bit 2)
//   3  stateOnClient             (bit 4)
//   4  restartSplunkd            (bit 8)
//   5  repositoryLocation        (bit 16)
//   6  targetRepositoryLocation  (bit 32)
//   7  machineTypesFilter        (bit 64)
//   8  disabled                  (bit 128)
//   9  issueReload               (bit 256)
//  10  restartIfNeeded           (bit 512)
//  11  continueMatching          (bit 1024)
//  12  excludeFromUpdate         (bit 2048)
// Magic header: 0x53505343 ("SPSC" = 1397773123)

fn rd(s:ints, i:int) -> int = ints_get(s, i, 0);
fn wr(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn is_key_char(c:int) -> int =
  ((c >= 97) && (c <= 122)) ? 1 :
  ((c >= 65) && (c <= 90)) ? 1 :
  ((c >= 48) && (c <= 57)) ? 1 :
  (c == 95) ? 1 : (c == 45) ? 1 : (c == 46) ? 1 : 0;

fn kb(s:ints, j:int) -> int = rd(s, 216 + j);

fn is_k1(s:ints, l:int) -> int =
  (l != 11) ? 0 : ((kb(s,0)==119)&&(kb(s,1)==104)&&(kb(s,2)==105)&&(kb(s,3)==116)&&(kb(s,4)==101)&&(kb(s,5)==108)&&(kb(s,6)==105)&&(kb(s,7)==115)&&(kb(s,8)==116)&&(kb(s,9)==46)&&(kb(s,10)==48)) ? 1 : 0;

fn is_k2(s:ints, l:int) -> int =
  (l != 11) ? 0 : ((kb(s,0)==98)&&(kb(s,1)==108)&&(kb(s,2)==97)&&(kb(s,3)==99)&&(kb(s,4)==107)&&(kb(s,5)==108)&&(kb(s,6)==105)&&(kb(s,7)==115)&&(kb(s,8)==116)&&(kb(s,9)==46)&&(kb(s,10)==48)) ? 1 : 0;

fn is_k3(s:ints, l:int) -> int =
  (l != 13) ? 0 : ((kb(s,0)==115)&&(kb(s,1)==116)&&(kb(s,2)==97)&&(kb(s,3)==116)&&(kb(s,4)==101)&&(kb(s,5)==79)&&(kb(s,6)==110)&&(kb(s,7)==67)&&(kb(s,8)==108)&&(kb(s,9)==105)&&(kb(s,10)==101)&&(kb(s,11)==110)&&(kb(s,12)==116)) ? 1 : 0;

fn is_k4(s:ints, l:int) -> int =
  (l != 14) ? 0 : ((kb(s,0)==114)&&(kb(s,1)==101)&&(kb(s,2)==115)&&(kb(s,3)==116)&&(kb(s,4)==97)&&(kb(s,5)==114)&&(kb(s,6)==116)&&(kb(s,7)==83)&&(kb(s,8)==112)&&(kb(s,9)==108)&&(kb(s,10)==117)&&(kb(s,11)==110)&&(kb(s,12)==107)&&(kb(s,13)==100)) ? 1 : 0;

fn is_k5(s:ints, l:int) -> int =
  (l != 18) ? 0 : ((kb(s,0)==114)&&(kb(s,1)==101)&&(kb(s,2)==112)&&(kb(s,3)==111)&&(kb(s,4)==115)&&(kb(s,5)==105)&&(kb(s,6)==116)&&(kb(s,7)==111)&&(kb(s,8)==114)&&(kb(s,9)==121)&&(kb(s,10)==76)&&(kb(s,11)==111)&&(kb(s,12)==99)&&(kb(s,13)==97)&&(kb(s,14)==116)&&(kb(s,15)==105)&&(kb(s,16)==111)&&(kb(s,17)==110)) ? 1 : 0;

fn is_k6(s:ints, l:int) -> int =
  (l != 24) ? 0 : ((kb(s,0)==116)&&(kb(s,1)==97)&&(kb(s,2)==114)&&(kb(s,3)==103)&&(kb(s,4)==101)&&(kb(s,5)==116)&&(kb(s,6)==82)&&(kb(s,7)==101)&&(kb(s,8)==112)&&(kb(s,9)==111)&&(kb(s,10)==115)&&(kb(s,11)==105)&&(kb(s,12)==116)&&(kb(s,13)==111)&&(kb(s,14)==114)&&(kb(s,15)==121)&&(kb(s,16)==76)&&(kb(s,17)==111)&&(kb(s,18)==99)&&(kb(s,19)==97)&&(kb(s,20)==116)&&(kb(s,21)==105)&&(kb(s,22)==111)&&(kb(s,23)==110)) ? 1 : 0;

fn is_k7(s:ints, l:int) -> int =
  (l != 18) ? 0 : ((kb(s,0)==109)&&(kb(s,1)==97)&&(kb(s,2)==99)&&(kb(s,3)==104)&&(kb(s,4)==105)&&(kb(s,5)==110)&&(kb(s,6)==101)&&(kb(s,7)==84)&&(kb(s,8)==121)&&(kb(s,9)==112)&&(kb(s,10)==101)&&(kb(s,11)==115)&&(kb(s,12)==70)&&(kb(s,13)==105)&&(kb(s,14)==108)&&(kb(s,15)==116)&&(kb(s,16)==101)&&(kb(s,17)==114)) ? 1 : 0;

fn is_k8(s:ints, l:int) -> int =
  (l != 8) ? 0 : ((kb(s,0)==100)&&(kb(s,1)==105)&&(kb(s,2)==115)&&(kb(s,3)==97)&&(kb(s,4)==98)&&(kb(s,5)==108)&&(kb(s,6)==101)&&(kb(s,7)==100)) ? 1 : 0;

fn is_k9(s:ints, l:int) -> int =
  (l != 11) ? 0 : ((kb(s,0)==105)&&(kb(s,1)==115)&&(kb(s,2)==115)&&(kb(s,3)==117)&&(kb(s,4)==101)&&(kb(s,5)==82)&&(kb(s,6)==101)&&(kb(s,7)==108)&&(kb(s,8)==111)&&(kb(s,9)==97)&&(kb(s,10)==100)) ? 1 : 0;

fn is_k10(s:ints, l:int) -> int =
  (l != 15) ? 0 : ((kb(s,0)==114)&&(kb(s,1)==101)&&(kb(s,2)==115)&&(kb(s,3)==116)&&(kb(s,4)==97)&&(kb(s,5)==114)&&(kb(s,6)==116)&&(kb(s,7)==73)&&(kb(s,8)==102)&&(kb(s,9)==78)&&(kb(s,10)==101)&&(kb(s,11)==101)&&(kb(s,12)==100)&&(kb(s,13)==101)&&(kb(s,14)==100)) ? 1 : 0;

fn is_k11(s:ints, l:int) -> int =
  (l != 16) ? 0 : ((kb(s,0)==99)&&(kb(s,1)==111)&&(kb(s,2)==110)&&(kb(s,3)==116)&&(kb(s,4)==105)&&(kb(s,5)==110)&&(kb(s,6)==117)&&(kb(s,7)==101)&&(kb(s,8)==77)&&(kb(s,9)==97)&&(kb(s,10)==116)&&(kb(s,11)==99)&&(kb(s,12)==104)&&(kb(s,13)==105)&&(kb(s,14)==110)&&(kb(s,15)==103)) ? 1 : 0;

fn is_k12(s:ints, l:int) -> int =
  (l != 17) ? 0 : ((kb(s,0)==101)&&(kb(s,1)==120)&&(kb(s,2)==99)&&(kb(s,3)==108)&&(kb(s,4)==117)&&(kb(s,5)==100)&&(kb(s,6)==101)&&(kb(s,7)==70)&&(kb(s,8)==114)&&(kb(s,9)==111)&&(kb(s,10)==109)&&(kb(s,11)==85)&&(kb(s,12)==112)&&(kb(s,13)==100)&&(kb(s,14)==97)&&(kb(s,15)==116)&&(kb(s,16)==101)) ? 1 : 0;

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
  let s = p(s,0,119) in let s = p(s,1,104) in let s = p(s,2,105) in let s = p(s,3,116) in let s = p(s,4,101) in let s = p(s,5,108) in
  let s = p(s,6,105) in let s = p(s,7,115) in let s = p(s,8,116) in let s = p(s,9,46) in let s = p(s,10,48) in let s = p(s,11,32) in
  let s = p(s,12,61) in let s = p(s,13,32) in let s = p(s,14,119) in let s = p(s,15,101) in let s = p(s,16,98) in let s = p(s,17,45) in
  let s = p(s,18,42) in let s = p(s,19,10) in
  run_case(s, 0, 20, 0);

fn t1(s:ints) -> ints =
  let s = p(s,0,98) in let s = p(s,1,108) in let s = p(s,2,97) in let s = p(s,3,99) in let s = p(s,4,107) in let s = p(s,5,108) in
  let s = p(s,6,105) in let s = p(s,7,115) in let s = p(s,8,116) in let s = p(s,9,46) in let s = p(s,10,48) in let s = p(s,11,32) in
  let s = p(s,12,61) in let s = p(s,13,32) in let s = p(s,14,100) in let s = p(s,15,101) in let s = p(s,16,118) in let s = p(s,17,45) in
  let s = p(s,18,42) in let s = p(s,19,10) in
  run_case(s, 1, 20, 0);

fn t2(s:ints) -> ints =
  let s = p(s,0,115) in let s = p(s,1,116) in let s = p(s,2,97) in let s = p(s,3,116) in let s = p(s,4,101) in let s = p(s,5,79) in
  let s = p(s,6,110) in let s = p(s,7,67) in let s = p(s,8,108) in let s = p(s,9,105) in let s = p(s,10,101) in let s = p(s,11,110) in
  let s = p(s,12,116) in let s = p(s,13,32) in let s = p(s,14,61) in let s = p(s,15,32) in let s = p(s,16,101) in let s = p(s,17,110) in
  let s = p(s,18,97) in let s = p(s,19,98) in let s = p(s,20,108) in let s = p(s,21,101) in let s = p(s,22,100) in let s = p(s,23,10) in
  run_case(s, 2, 24, 0);

fn t3(s:ints) -> ints =
  let s = p(s,0,114) in let s = p(s,1,101) in let s = p(s,2,115) in let s = p(s,3,116) in let s = p(s,4,97) in let s = p(s,5,114) in
  let s = p(s,6,116) in let s = p(s,7,83) in let s = p(s,8,112) in let s = p(s,9,108) in let s = p(s,10,117) in let s = p(s,11,110) in
  let s = p(s,12,107) in let s = p(s,13,100) in let s = p(s,14,32) in let s = p(s,15,61) in let s = p(s,16,32) in let s = p(s,17,116) in
  let s = p(s,18,114) in let s = p(s,19,117) in let s = p(s,20,101) in let s = p(s,21,10) in
  run_case(s, 3, 22, 0);

fn t4(s:ints) -> ints =
  let s = p(s,0,114) in let s = p(s,1,101) in let s = p(s,2,112) in let s = p(s,3,111) in let s = p(s,4,115) in let s = p(s,5,105) in
  let s = p(s,6,116) in let s = p(s,7,111) in let s = p(s,8,114) in let s = p(s,9,121) in let s = p(s,10,76) in let s = p(s,11,111) in
  let s = p(s,12,99) in let s = p(s,13,97) in let s = p(s,14,116) in let s = p(s,15,105) in let s = p(s,16,111) in let s = p(s,17,110) in
  let s = p(s,18,32) in let s = p(s,19,61) in let s = p(s,20,32) in let s = p(s,21,36) in let s = p(s,22,83) in let s = p(s,23,80) in
  let s = p(s,24,76) in let s = p(s,25,85) in let s = p(s,26,78) in let s = p(s,27,75) in let s = p(s,28,95) in let s = p(s,29,72) in
  let s = p(s,30,79) in let s = p(s,31,77) in let s = p(s,32,69) in let s = p(s,33,47) in let s = p(s,34,101) in let s = p(s,35,116) in
  let s = p(s,36,99) in let s = p(s,37,47) in let s = p(s,38,100) in let s = p(s,39,101) in let s = p(s,40,112) in let s = p(s,41,108) in
  let s = p(s,42,111) in let s = p(s,43,121) in let s = p(s,44,109) in let s = p(s,45,101) in let s = p(s,46,110) in let s = p(s,47,116) in
  let s = p(s,48,45) in let s = p(s,49,97) in let s = p(s,50,112) in let s = p(s,51,112) in let s = p(s,52,115) in let s = p(s,53,10) in
  run_case(s, 4, 54, 0);

fn t5(s:ints) -> ints =
  let s = p(s,0,116) in let s = p(s,1,97) in let s = p(s,2,114) in let s = p(s,3,103) in let s = p(s,4,101) in let s = p(s,5,116) in
  let s = p(s,6,82) in let s = p(s,7,101) in let s = p(s,8,112) in let s = p(s,9,111) in let s = p(s,10,115) in let s = p(s,11,105) in
  let s = p(s,12,116) in let s = p(s,13,111) in let s = p(s,14,114) in let s = p(s,15,121) in let s = p(s,16,76) in let s = p(s,17,111) in
  let s = p(s,18,99) in let s = p(s,19,97) in let s = p(s,20,116) in let s = p(s,21,105) in let s = p(s,22,111) in let s = p(s,23,110) in
  let s = p(s,24,32) in let s = p(s,25,61) in let s = p(s,26,32) in let s = p(s,27,36) in let s = p(s,28,83) in let s = p(s,29,80) in
  let s = p(s,30,76) in let s = p(s,31,85) in let s = p(s,32,78) in let s = p(s,33,75) in let s = p(s,34,95) in let s = p(s,35,72) in
  let s = p(s,36,79) in let s = p(s,37,77) in let s = p(s,38,69) in let s = p(s,39,47) in let s = p(s,40,101) in let s = p(s,41,116) in
  let s = p(s,42,99) in let s = p(s,43,47) in let s = p(s,44,97) in let s = p(s,45,112) in let s = p(s,46,112) in let s = p(s,47,115) in
  let s = p(s,48,10) in
  run_case(s, 5, 49, 0);

fn t6(s:ints) -> ints =
  let s = p(s,0,109) in let s = p(s,1,97) in let s = p(s,2,99) in let s = p(s,3,104) in let s = p(s,4,105) in let s = p(s,5,110) in
  let s = p(s,6,101) in let s = p(s,7,84) in let s = p(s,8,121) in let s = p(s,9,112) in let s = p(s,10,101) in let s = p(s,11,115) in
  let s = p(s,12,70) in let s = p(s,13,105) in let s = p(s,14,108) in let s = p(s,15,116) in let s = p(s,16,101) in let s = p(s,17,114) in
  let s = p(s,18,32) in let s = p(s,19,61) in let s = p(s,20,32) in let s = p(s,21,108) in let s = p(s,22,105) in let s = p(s,23,110) in
  let s = p(s,24,117) in let s = p(s,25,120) in let s = p(s,26,45) in let s = p(s,27,120) in let s = p(s,28,56) in let s = p(s,29,54) in
  let s = p(s,30,95) in let s = p(s,31,54) in let s = p(s,32,52) in let s = p(s,33,10) in
  run_case(s, 6, 34, 0);

fn t7(s:ints) -> ints =
  let s = p(s,0,100) in let s = p(s,1,105) in let s = p(s,2,115) in let s = p(s,3,97) in let s = p(s,4,98) in let s = p(s,5,108) in
  let s = p(s,6,101) in let s = p(s,7,100) in let s = p(s,8,32) in let s = p(s,9,61) in let s = p(s,10,32) in let s = p(s,11,48) in
  let s = p(s,12,10) in
  run_case(s, 7, 13, 0);

fn t8(s:ints) -> ints =
  let s = p(s,0,105) in let s = p(s,1,115) in let s = p(s,2,115) in let s = p(s,3,117) in let s = p(s,4,101) in let s = p(s,5,82) in
  let s = p(s,6,101) in let s = p(s,7,108) in let s = p(s,8,111) in let s = p(s,9,97) in let s = p(s,10,100) in let s = p(s,11,32) in
  let s = p(s,12,61) in let s = p(s,13,32) in let s = p(s,14,116) in let s = p(s,15,114) in let s = p(s,16,117) in let s = p(s,17,101) in
  let s = p(s,18,10) in
  run_case(s, 8, 19, 0);

fn t9(s:ints) -> ints =
  let s = p(s,0,114) in let s = p(s,1,101) in let s = p(s,2,115) in let s = p(s,3,116) in let s = p(s,4,97) in let s = p(s,5,114) in
  let s = p(s,6,116) in let s = p(s,7,73) in let s = p(s,8,102) in let s = p(s,9,78) in let s = p(s,10,101) in let s = p(s,11,101) in
  let s = p(s,12,100) in let s = p(s,13,101) in let s = p(s,14,100) in let s = p(s,15,32) in let s = p(s,16,61) in let s = p(s,17,32) in
  let s = p(s,18,102) in let s = p(s,19,97) in let s = p(s,20,108) in let s = p(s,21,115) in let s = p(s,22,101) in let s = p(s,23,10) in
  run_case(s, 9, 24, 0);

fn t10(s:ints) -> ints =
  let s = p(s,0,99) in let s = p(s,1,111) in let s = p(s,2,110) in let s = p(s,3,116) in let s = p(s,4,105) in let s = p(s,5,110) in
  let s = p(s,6,117) in let s = p(s,7,101) in let s = p(s,8,77) in let s = p(s,9,97) in let s = p(s,10,116) in let s = p(s,11,99) in
  let s = p(s,12,104) in let s = p(s,13,105) in let s = p(s,14,110) in let s = p(s,15,103) in let s = p(s,16,32) in let s = p(s,17,61) in
  let s = p(s,18,32) in let s = p(s,19,116) in let s = p(s,20,114) in let s = p(s,21,117) in let s = p(s,22,101) in let s = p(s,23,10) in
  run_case(s, 10, 24, 0);

fn t11(s:ints) -> ints =
  let s = p(s,0,101) in let s = p(s,1,120) in let s = p(s,2,99) in let s = p(s,3,108) in let s = p(s,4,117) in let s = p(s,5,100) in
  let s = p(s,6,101) in let s = p(s,7,70) in let s = p(s,8,114) in let s = p(s,9,111) in let s = p(s,10,109) in let s = p(s,11,85) in
  let s = p(s,12,112) in let s = p(s,13,100) in let s = p(s,14,97) in let s = p(s,15,116) in let s = p(s,16,101) in let s = p(s,17,32) in
  let s = p(s,18,61) in let s = p(s,19,32) in let s = p(s,20,36) in let s = p(s,21,97) in let s = p(s,22,112) in let s = p(s,23,112) in
  let s = p(s,24,95) in let s = p(s,25,114) in let s = p(s,26,111) in let s = p(s,27,111) in let s = p(s,28,116) in let s = p(s,29,36) in
  let s = p(s,30,47) in let s = p(s,31,108) in let s = p(s,32,111) in let s = p(s,33,99) in let s = p(s,34,97) in let s = p(s,35,108) in
  let s = p(s,36,10) in
  run_case(s, 11, 37, 0);

fn t12(s:ints) -> ints =
  let s = p(s,0,91) in let s = p(s,1,115) in let s = p(s,2,101) in let s = p(s,3,114) in let s = p(s,4,118) in let s = p(s,5,101) in
  let s = p(s,6,114) in let s = p(s,7,67) in let s = p(s,8,108) in let s = p(s,9,97) in let s = p(s,10,115) in let s = p(s,11,115) in
  let s = p(s,12,58) in let s = p(s,13,119) in let s = p(s,14,101) in let s = p(s,15,98) in let s = p(s,16,95) in let s = p(s,17,116) in
  let s = p(s,18,105) in let s = p(s,19,101) in let s = p(s,20,114) in let s = p(s,21,93) in let s = p(s,22,10) in let s = p(s,23,119) in
  let s = p(s,24,104) in let s = p(s,25,105) in let s = p(s,26,116) in let s = p(s,27,101) in let s = p(s,28,108) in let s = p(s,29,105) in
  let s = p(s,30,115) in let s = p(s,31,116) in let s = p(s,32,46) in let s = p(s,33,48) in let s = p(s,34,32) in let s = p(s,35,61) in
  let s = p(s,36,32) in let s = p(s,37,119) in let s = p(s,38,101) in let s = p(s,39,98) in let s = p(s,40,45) in let s = p(s,41,42) in
  let s = p(s,42,46) in let s = p(s,43,112) in let s = p(s,44,114) in let s = p(s,45,111) in let s = p(s,46,100) in let s = p(s,47,10) in
  run_case(s, 12, 48, 0);

fn t13(s:ints) -> ints =
  let s = p(s,0,91) in let s = p(s,1,115) in let s = p(s,2,101) in let s = p(s,3,114) in let s = p(s,4,118) in let s = p(s,5,101) in
  let s = p(s,6,114) in let s = p(s,7,67) in let s = p(s,8,108) in let s = p(s,9,97) in let s = p(s,10,115) in let s = p(s,11,115) in
  let s = p(s,12,58) in let s = p(s,13,119) in let s = p(s,14,101) in let s = p(s,15,98) in let s = p(s,16,95) in let s = p(s,17,116) in
  let s = p(s,18,105) in let s = p(s,19,101) in let s = p(s,20,114) in let s = p(s,21,58) in let s = p(s,22,97) in let s = p(s,23,112) in
  let s = p(s,24,112) in let s = p(s,25,58) in let s = p(s,26,109) in let s = p(s,27,121) in let s = p(s,28,95) in let s = p(s,29,97) in
  let s = p(s,30,112) in let s = p(s,31,112) in let s = p(s,32,93) in let s = p(s,33,10) in let s = p(s,34,114) in let s = p(s,35,101) in
  let s = p(s,36,115) in let s = p(s,37,116) in let s = p(s,38,97) in let s = p(s,39,114) in let s = p(s,40,116) in let s = p(s,41,83) in
  let s = p(s,42,112) in let s = p(s,43,108) in let s = p(s,44,117) in let s = p(s,45,110) in let s = p(s,46,107) in let s = p(s,47,100) in
  let s = p(s,48,32) in let s = p(s,49,61) in let s = p(s,50,32) in let s = p(s,51,49) in let s = p(s,52,10) in
  run_case(s, 13, 53, 0);

fn t14(s:ints) -> ints =
  let s = p(s,0,91) in let s = p(s,1,103) in let s = p(s,2,108) in let s = p(s,3,111) in let s = p(s,4,98) in let s = p(s,5,97) in
  let s = p(s,6,108) in let s = p(s,7,93) in let s = p(s,8,10) in let s = p(s,9,114) in let s = p(s,10,101) in let s = p(s,11,112) in
  let s = p(s,12,111) in let s = p(s,13,115) in let s = p(s,14,105) in let s = p(s,15,116) in let s = p(s,16,111) in let s = p(s,17,114) in
  let s = p(s,18,121) in let s = p(s,19,76) in let s = p(s,20,111) in let s = p(s,21,99) in let s = p(s,22,97) in let s = p(s,23,116) in
  let s = p(s,24,105) in let s = p(s,25,111) in let s = p(s,26,110) in let s = p(s,27,32) in let s = p(s,28,61) in let s = p(s,29,32) in
  let s = p(s,30,47) in let s = p(s,31,111) in let s = p(s,32,112) in let s = p(s,33,116) in let s = p(s,34,47) in let s = p(s,35,115) in
  let s = p(s,36,112) in let s = p(s,37,108) in let s = p(s,38,117) in let s = p(s,39,110) in let s = p(s,40,107) in let s = p(s,41,47) in
  let s = p(s,42,97) in let s = p(s,43,112) in let s = p(s,44,112) in let s = p(s,45,115) in let s = p(s,46,10) in let s = p(s,47,100) in
  let s = p(s,48,105) in let s = p(s,49,115) in let s = p(s,50,97) in let s = p(s,51,98) in let s = p(s,52,108) in let s = p(s,53,101) in
  let s = p(s,54,100) in let s = p(s,55,32) in let s = p(s,56,61) in let s = p(s,57,32) in let s = p(s,58,48) in let s = p(s,59,10) in
  run_case(s, 14, 60, 0);

fn t15(s:ints) -> ints =
  let s = p(s,0,91) in let s = p(s,1,115) in let s = p(s,2,101) in let s = p(s,3,114) in let s = p(s,4,118) in let s = p(s,5,101) in
  let s = p(s,6,114) in let s = p(s,7,67) in let s = p(s,8,108) in let s = p(s,9,97) in let s = p(s,10,115) in let s = p(s,11,115) in
  let s = p(s,12,58) in let s = p(s,13,100) in let s = p(s,14,98) in let s = p(s,15,93) in let s = p(s,16,10) in let s = p(s,17,98) in
  let s = p(s,18,108) in let s = p(s,19,97) in let s = p(s,20,99) in let s = p(s,21,107) in let s = p(s,22,108) in let s = p(s,23,105) in
  let s = p(s,24,115) in let s = p(s,25,116) in let s = p(s,26,46) in let s = p(s,27,48) in let s = p(s,28,32) in let s = p(s,29,61) in
  let s = p(s,30,32) in let s = p(s,31,115) in let s = p(s,32,116) in let s = p(s,33,97) in let s = p(s,34,103) in let s = p(s,35,105) in
  let s = p(s,36,110) in let s = p(s,37,103) in let s = p(s,38,45) in let s = p(s,39,42) in let s = p(s,40,10) in let s = p(s,41,115) in
  let s = p(s,42,116) in let s = p(s,43,97) in let s = p(s,44,116) in let s = p(s,45,101) in let s = p(s,46,79) in let s = p(s,47,110) in
  let s = p(s,48,67) in let s = p(s,49,108) in let s = p(s,50,105) in let s = p(s,51,101) in let s = p(s,52,110) in let s = p(s,53,116) in
  let s = p(s,54,32) in let s = p(s,55,61) in let s = p(s,56,32) in let s = p(s,57,110) in let s = p(s,58,111) in let s = p(s,59,111) in
  let s = p(s,60,112) in let s = p(s,61,10) in
  run_case(s, 15, 62, 0);

fn t16(s:ints) -> ints =
  let s = p(s,0,35) in let s = p(s,1,32) in let s = p(s,2,115) in let s = p(s,3,101) in let s = p(s,4,114) in let s = p(s,5,118) in
  let s = p(s,6,101) in let s = p(s,7,114) in let s = p(s,8,99) in let s = p(s,9,108) in let s = p(s,10,97) in let s = p(s,11,115) in
  let s = p(s,12,115) in let s = p(s,13,46) in let s = p(s,14,99) in let s = p(s,15,111) in let s = p(s,16,110) in let s = p(s,17,102) in
  let s = p(s,18,10) in let s = p(s,19,119) in let s = p(s,20,104) in let s = p(s,21,105) in let s = p(s,22,116) in let s = p(s,23,101) in
  let s = p(s,24,108) in let s = p(s,25,105) in let s = p(s,26,115) in let s = p(s,27,116) in let s = p(s,28,46) in let s = p(s,29,48) in
  let s = p(s,30,32) in let s = p(s,31,61) in let s = p(s,32,32) in let s = p(s,33,97) in let s = p(s,34,112) in let s = p(s,35,112) in
  let s = p(s,36,45) in let s = p(s,37,42) in let s = p(s,38,10) in
  run_case(s, 16, 39, 0);

fn t17(s:ints) -> ints =
  let s = p(s,0,59) in let s = p(s,1,32) in let s = p(s,2,115) in let s = p(s,3,101) in let s = p(s,4,109) in let s = p(s,5,105) in
  let s = p(s,6,99) in let s = p(s,7,111) in let s = p(s,8,108) in let s = p(s,9,111) in let s = p(s,10,110) in let s = p(s,11,32) in
  let s = p(s,12,99) in let s = p(s,13,111) in let s = p(s,14,109) in let s = p(s,15,109) in let s = p(s,16,101) in let s = p(s,17,110) in
  let s = p(s,18,116) in let s = p(s,19,10) in let s = p(s,20,105) in let s = p(s,21,115) in let s = p(s,22,115) in let s = p(s,23,117) in
  let s = p(s,24,101) in let s = p(s,25,82) in let s = p(s,26,101) in let s = p(s,27,108) in let s = p(s,28,111) in let s = p(s,29,97) in
  let s = p(s,30,100) in let s = p(s,31,32) in let s = p(s,32,61) in let s = p(s,33,32) in let s = p(s,34,49) in let s = p(s,35,10) in
  run_case(s, 17, 36, 0);

fn t18(s:ints) -> ints =
  let s = p(s,0,10) in let s = p(s,1,35) in let s = p(s,2,32) in let s = p(s,3,99) in let s = p(s,4,49) in let s = p(s,5,10) in
  let s = p(s,6,59) in let s = p(s,7,32) in let s = p(s,8,99) in let s = p(s,9,50) in let s = p(s,10,10) in let s = p(s,11,91) in
  let s = p(s,12,115) in let s = p(s,13,101) in let s = p(s,14,114) in let s = p(s,15,118) in let s = p(s,16,101) in let s = p(s,17,114) in
  let s = p(s,18,67) in let s = p(s,19,108) in let s = p(s,20,97) in let s = p(s,21,115) in let s = p(s,22,115) in let s = p(s,23,58) in
  let s = p(s,24,97) in let s = p(s,25,108) in let s = p(s,26,108) in let s = p(s,27,93) in let s = p(s,28,10) in let s = p(s,29,99) in
  let s = p(s,30,111) in let s = p(s,31,110) in let s = p(s,32,116) in let s = p(s,33,105) in let s = p(s,34,110) in let s = p(s,35,117) in
  let s = p(s,36,101) in let s = p(s,37,77) in let s = p(s,38,97) in let s = p(s,39,116) in let s = p(s,40,99) in let s = p(s,41,104) in
  let s = p(s,42,105) in let s = p(s,43,110) in let s = p(s,44,103) in let s = p(s,45,32) in let s = p(s,46,61) in let s = p(s,47,32) in
  let s = p(s,48,49) in let s = p(s,49,10) in
  run_case(s, 18, 50, 0);

fn t19(s:ints) -> ints =
  let s = p(s,0,91) in let s = p(s,1,115) in let s = p(s,2,101) in let s = p(s,3,114) in let s = p(s,4,118) in let s = p(s,5,101) in
  let s = p(s,6,114) in let s = p(s,7,67) in let s = p(s,8,108) in let s = p(s,9,97) in let s = p(s,10,115) in let s = p(s,11,115) in
  let s = p(s,12,58) in let s = p(s,13,119) in let s = p(s,14,105) in let s = p(s,15,110) in let s = p(s,16,93) in let s = p(s,17,13) in
  let s = p(s,18,10) in let s = p(s,19,119) in let s = p(s,20,104) in let s = p(s,21,105) in let s = p(s,22,116) in let s = p(s,23,101) in
  let s = p(s,24,108) in let s = p(s,25,105) in let s = p(s,26,115) in let s = p(s,27,116) in let s = p(s,28,46) in let s = p(s,29,48) in
  let s = p(s,30,32) in let s = p(s,31,61) in let s = p(s,32,32) in let s = p(s,33,119) in let s = p(s,34,105) in let s = p(s,35,110) in
  let s = p(s,36,45) in let s = p(s,37,42) in let s = p(s,38,13) in let s = p(s,39,10) in let s = p(s,40,100) in let s = p(s,41,105) in
  let s = p(s,42,115) in let s = p(s,43,97) in let s = p(s,44,98) in let s = p(s,45,108) in let s = p(s,46,101) in let s = p(s,47,100) in
  let s = p(s,48,32) in let s = p(s,49,61) in let s = p(s,50,32) in let s = p(s,51,48) in let s = p(s,52,13) in let s = p(s,53,10) in
  run_case(s, 19, 54, 0);

fn t20(s:ints) -> ints =
  let s = p(s,0,114) in let s = p(s,1,101) in let s = p(s,2,115) in let s = p(s,3,116) in let s = p(s,4,97) in let s = p(s,5,114) in
  let s = p(s,6,116) in let s = p(s,7,83) in let s = p(s,8,112) in let s = p(s,9,108) in let s = p(s,10,117) in let s = p(s,11,110) in
  let s = p(s,12,107) in let s = p(s,13,100) in let s = p(s,14,32) in let s = p(s,15,61) in let s = p(s,16,32) in let s = p(s,17,48) in
  let s = p(s,18,13) in let s = p(s,19,10) in let s = p(s,20,114) in let s = p(s,21,101) in let s = p(s,22,115) in let s = p(s,23,116) in
  let s = p(s,24,97) in let s = p(s,25,114) in let s = p(s,26,116) in let s = p(s,27,73) in let s = p(s,28,102) in let s = p(s,29,78) in
  let s = p(s,30,101) in let s = p(s,31,101) in let s = p(s,32,100) in let s = p(s,33,101) in let s = p(s,34,100) in let s = p(s,35,32) in
  let s = p(s,36,61) in let s = p(s,37,32) in let s = p(s,38,49) in let s = p(s,39,13) in let s = p(s,40,10) in
  run_case(s, 20, 41, 0);

fn t21(s:ints) -> ints =
  let s = p(s,0,119) in let s = p(s,1,104) in let s = p(s,2,105) in let s = p(s,3,116) in let s = p(s,4,101) in let s = p(s,5,108) in
  let s = p(s,6,105) in let s = p(s,7,115) in let s = p(s,8,116) in let s = p(s,9,46) in let s = p(s,10,48) in let s = p(s,11,32) in
  let s = p(s,12,61) in let s = p(s,13,32) in let s = p(s,14,42) in let s = p(s,15,10) in let s = p(s,16,98) in let s = p(s,17,108) in
  let s = p(s,18,97) in let s = p(s,19,99) in let s = p(s,20,107) in let s = p(s,21,108) in let s = p(s,22,105) in let s = p(s,23,115) in
  let s = p(s,24,116) in let s = p(s,25,46) in let s = p(s,26,48) in let s = p(s,27,32) in let s = p(s,28,61) in let s = p(s,29,32) in
  let s = p(s,30,98) in let s = p(s,31,97) in let s = p(s,32,100) in let s = p(s,33,45) in let s = p(s,34,42) in let s = p(s,35,10) in
  let s = p(s,36,115) in let s = p(s,37,116) in let s = p(s,38,97) in let s = p(s,39,116) in let s = p(s,40,101) in let s = p(s,41,79) in
  let s = p(s,42,110) in let s = p(s,43,67) in let s = p(s,44,108) in let s = p(s,45,105) in let s = p(s,46,101) in let s = p(s,47,110) in
  let s = p(s,48,116) in let s = p(s,49,32) in let s = p(s,50,61) in let s = p(s,51,32) in let s = p(s,52,101) in let s = p(s,53,110) in
  let s = p(s,54,97) in let s = p(s,55,98) in let s = p(s,56,108) in let s = p(s,57,101) in let s = p(s,58,100) in let s = p(s,59,10) in
  let s = p(s,60,114) in let s = p(s,61,101) in let s = p(s,62,115) in let s = p(s,63,116) in let s = p(s,64,97) in let s = p(s,65,114) in
  let s = p(s,66,116) in let s = p(s,67,83) in let s = p(s,68,112) in let s = p(s,69,108) in let s = p(s,70,117) in let s = p(s,71,110) in
  let s = p(s,72,107) in let s = p(s,73,100) in let s = p(s,74,32) in let s = p(s,75,61) in let s = p(s,76,32) in let s = p(s,77,116) in
  let s = p(s,78,114) in let s = p(s,79,117) in let s = p(s,80,101) in let s = p(s,81,10) in let s = p(s,82,100) in let s = p(s,83,105) in
  let s = p(s,84,115) in let s = p(s,85,97) in let s = p(s,86,98) in let s = p(s,87,108) in let s = p(s,88,101) in let s = p(s,89,100) in
  let s = p(s,90,32) in let s = p(s,91,61) in let s = p(s,92,32) in let s = p(s,93,48) in let s = p(s,94,10) in let s = p(s,95,105) in
  let s = p(s,96,115) in let s = p(s,97,115) in let s = p(s,98,117) in let s = p(s,99,101) in let s = p(s,100,82) in let s = p(s,101,101) in
  let s = p(s,102,108) in let s = p(s,103,111) in let s = p(s,104,97) in let s = p(s,105,100) in let s = p(s,106,32) in let s = p(s,107,61) in
  let s = p(s,108,32) in let s = p(s,109,102) in let s = p(s,110,97) in let s = p(s,111,108) in let s = p(s,112,115) in let s = p(s,113,101) in
  let s = p(s,114,10) in
  run_case(s, 21, 115, 0);

fn t22(s:ints) -> ints =
  let s = p(s,0,114) in let s = p(s,1,101) in let s = p(s,2,112) in let s = p(s,3,111) in let s = p(s,4,115) in let s = p(s,5,105) in
  let s = p(s,6,116) in let s = p(s,7,111) in let s = p(s,8,114) in let s = p(s,9,121) in let s = p(s,10,76) in let s = p(s,11,111) in
  let s = p(s,12,99) in let s = p(s,13,97) in let s = p(s,14,116) in let s = p(s,15,105) in let s = p(s,16,111) in let s = p(s,17,110) in
  let s = p(s,18,32) in let s = p(s,19,61) in let s = p(s,20,32) in let s = p(s,21,47) in let s = p(s,22,114) in let s = p(s,23,10) in
  let s = p(s,24,116) in let s = p(s,25,97) in let s = p(s,26,114) in let s = p(s,27,103) in let s = p(s,28,101) in let s = p(s,29,116) in
  let s = p(s,30,82) in let s = p(s,31,101) in let s = p(s,32,112) in let s = p(s,33,111) in let s = p(s,34,115) in let s = p(s,35,105) in
  let s = p(s,36,116) in let s = p(s,37,111) in let s = p(s,38,114) in let s = p(s,39,121) in let s = p(s,40,76) in let s = p(s,41,111) in
  let s = p(s,42,99) in let s = p(s,43,97) in let s = p(s,44,116) in let s = p(s,45,105) in let s = p(s,46,111) in let s = p(s,47,110) in
  let s = p(s,48,32) in let s = p(s,49,61) in let s = p(s,50,32) in let s = p(s,51,47) in let s = p(s,52,116) in let s = p(s,53,10) in
  let s = p(s,54,109) in let s = p(s,55,97) in let s = p(s,56,99) in let s = p(s,57,104) in let s = p(s,58,105) in let s = p(s,59,110) in
  let s = p(s,60,101) in let s = p(s,61,84) in let s = p(s,62,121) in let s = p(s,63,112) in let s = p(s,64,101) in let s = p(s,65,115) in
  let s = p(s,66,70) in let s = p(s,67,105) in let s = p(s,68,108) in let s = p(s,69,116) in let s = p(s,70,101) in let s = p(s,71,114) in
  let s = p(s,72,32) in let s = p(s,73,61) in let s = p(s,74,32) in let s = p(s,75,108) in let s = p(s,76,105) in let s = p(s,77,110) in
  let s = p(s,78,117) in let s = p(s,79,120) in let s = p(s,80,10) in let s = p(s,81,114) in let s = p(s,82,101) in let s = p(s,83,115) in
  let s = p(s,84,116) in let s = p(s,85,97) in let s = p(s,86,114) in let s = p(s,87,116) in let s = p(s,88,73) in let s = p(s,89,102) in
  let s = p(s,90,78) in let s = p(s,91,101) in let s = p(s,92,101) in let s = p(s,93,100) in let s = p(s,94,101) in let s = p(s,95,100) in
  let s = p(s,96,32) in let s = p(s,97,61) in let s = p(s,98,32) in let s = p(s,99,48) in let s = p(s,100,10) in let s = p(s,101,99) in
  let s = p(s,102,111) in let s = p(s,103,110) in let s = p(s,104,116) in let s = p(s,105,105) in let s = p(s,106,110) in let s = p(s,107,117) in
  let s = p(s,108,101) in let s = p(s,109,77) in let s = p(s,110,97) in let s = p(s,111,116) in let s = p(s,112,99) in let s = p(s,113,104) in
  let s = p(s,114,105) in let s = p(s,115,110) in let s = p(s,116,103) in let s = p(s,117,32) in let s = p(s,118,61) in let s = p(s,119,32) in
  let s = p(s,120,49) in let s = p(s,121,10) in let s = p(s,122,101) in let s = p(s,123,120) in let s = p(s,124,99) in let s = p(s,125,108) in
  let s = p(s,126,117) in let s = p(s,127,100) in let s = p(s,128,101) in let s = p(s,129,70) in let s = p(s,130,114) in let s = p(s,131,111) in
  let s = p(s,132,109) in let s = p(s,133,85) in let s = p(s,134,112) in let s = p(s,135,100) in let s = p(s,136,97) in let s = p(s,137,116) in
  let s = p(s,138,101) in let s = p(s,139,32) in let s = p(s,140,61) in let s = p(s,141,32) in let s = p(s,142,108) in let s = p(s,143,111) in
  let s = p(s,144,99) in let s = p(s,145,97) in let s = p(s,146,108) in let s = p(s,147,10) in
  run_case(s, 22, 148, 0);

fn t23(s:ints) -> ints =
  let s = p(s,0,100) in let s = p(s,1,105) in let s = p(s,2,115) in let s = p(s,3,97) in let s = p(s,4,98) in let s = p(s,5,108) in
  let s = p(s,6,101) in let s = p(s,7,100) in let s = p(s,8,32) in let s = p(s,9,32) in let s = p(s,10,32) in let s = p(s,11,61) in
  let s = p(s,12,32) in let s = p(s,13,49) in
  run_case(s, 23, 14, 0);

fn t24(s:ints) -> ints =
  let s = p(s,0,117) in let s = p(s,1,110) in let s = p(s,2,107) in let s = p(s,3,110) in let s = p(s,4,111) in let s = p(s,5,119) in
  let s = p(s,6,110) in let s = p(s,7,75) in let s = p(s,8,101) in let s = p(s,9,121) in let s = p(s,10,32) in let s = p(s,11,61) in
  let s = p(s,12,32) in let s = p(s,13,49) in let s = p(s,14,10) in
  run_case(s, 24, 15, 5);

fn t25(s:ints) -> ints =
  let s = p(s,0,119) in let s = p(s,1,104) in let s = p(s,2,105) in let s = p(s,3,116) in let s = p(s,4,101) in let s = p(s,5,108) in
  let s = p(s,6,105) in let s = p(s,7,115) in let s = p(s,8,116) in let s = p(s,9,46) in let s = p(s,10,49) in let s = p(s,11,32) in
  let s = p(s,12,61) in let s = p(s,13,32) in let s = p(s,14,119) in let s = p(s,15,101) in let s = p(s,16,98) in let s = p(s,17,45) in
  let s = p(s,18,42) in let s = p(s,19,10) in
  run_case(s, 25, 20, 5);

fn t26(s:ints) -> ints =
  let s = p(s,0,98) in let s = p(s,1,108) in let s = p(s,2,97) in let s = p(s,3,99) in let s = p(s,4,107) in let s = p(s,5,108) in
  let s = p(s,6,105) in let s = p(s,7,115) in let s = p(s,8,116) in let s = p(s,9,46) in let s = p(s,10,49) in let s = p(s,11,32) in
  let s = p(s,12,61) in let s = p(s,13,32) in let s = p(s,14,100) in let s = p(s,15,101) in let s = p(s,16,118) in let s = p(s,17,45) in
  let s = p(s,18,42) in let s = p(s,19,10) in
  run_case(s, 26, 20, 5);

fn t27(s:ints) -> ints =
  let s = p(s,0,68) in let s = p(s,1,73) in let s = p(s,2,83) in let s = p(s,3,65) in let s = p(s,4,66) in let s = p(s,5,76) in
  let s = p(s,6,69) in let s = p(s,7,68) in let s = p(s,8,32) in let s = p(s,9,61) in let s = p(s,10,32) in let s = p(s,11,48) in
  let s = p(s,12,10) in
  run_case(s, 27, 13, 5);

fn t28(s:ints) -> ints =
  let s = p(s,0,114) in let s = p(s,1,101) in let s = p(s,2,115) in let s = p(s,3,116) in let s = p(s,4,97) in let s = p(s,5,114) in
  let s = p(s,6,116) in let s = p(s,7,115) in let s = p(s,8,112) in let s = p(s,9,108) in let s = p(s,10,117) in let s = p(s,11,110) in
  let s = p(s,12,107) in let s = p(s,13,100) in let s = p(s,14,32) in let s = p(s,15,61) in let s = p(s,16,32) in let s = p(s,17,49) in
  let s = p(s,18,10) in
  run_case(s, 28, 19, 5);

fn t29(s:ints) -> ints =
  let s = p(s,0,119) in let s = p(s,1,104) in let s = p(s,2,105) in let s = p(s,3,116) in let s = p(s,4,101) in let s = p(s,5,108) in
  let s = p(s,6,105) in let s = p(s,7,115) in let s = p(s,8,116) in let s = p(s,9,46) in let s = p(s,10,48) in let s = p(s,11,32) in
  let s = p(s,12,61) in let s = p(s,13,32) in let s = p(s,14,97) in let s = p(s,15,10) in let s = p(s,16,119) in let s = p(s,17,104) in
  let s = p(s,18,105) in let s = p(s,19,116) in let s = p(s,20,101) in let s = p(s,21,108) in let s = p(s,22,105) in let s = p(s,23,115) in
  let s = p(s,24,116) in let s = p(s,25,46) in let s = p(s,26,48) in let s = p(s,27,32) in let s = p(s,28,61) in let s = p(s,29,32) in
  let s = p(s,30,98) in let s = p(s,31,10) in
  run_case(s, 29, 32, 6);

fn t30(s:ints) -> ints =
  let s = p(s,0,105) in let s = p(s,1,115) in let s = p(s,2,115) in let s = p(s,3,117) in let s = p(s,4,101) in let s = p(s,5,82) in
  let s = p(s,6,101) in let s = p(s,7,108) in let s = p(s,8,111) in let s = p(s,9,97) in let s = p(s,10,100) in let s = p(s,11,32) in
  let s = p(s,12,61) in let s = p(s,13,32) in let s = p(s,14,49) in let s = p(s,15,13) in let s = p(s,16,10) in let s = p(s,17,100) in
  let s = p(s,18,105) in let s = p(s,19,115) in let s = p(s,20,97) in let s = p(s,21,98) in let s = p(s,22,108) in let s = p(s,23,101) in
  let s = p(s,24,100) in let s = p(s,25,32) in let s = p(s,26,61) in let s = p(s,27,32) in let s = p(s,28,48) in let s = p(s,29,13) in
  let s = p(s,30,10) in let s = p(s,31,105) in let s = p(s,32,115) in let s = p(s,33,115) in let s = p(s,34,117) in let s = p(s,35,101) in
  let s = p(s,36,82) in let s = p(s,37,101) in let s = p(s,38,108) in let s = p(s,39,111) in let s = p(s,40,97) in let s = p(s,41,100) in
  let s = p(s,42,32) in let s = p(s,43,61) in let s = p(s,44,32) in let s = p(s,45,48) in let s = p(s,46,13) in let s = p(s,47,10) in
  run_case(s, 30, 48, 6);

fn t31(s:ints) -> ints =
  let s = p(s,0,101) in let s = p(s,1,120) in let s = p(s,2,99) in let s = p(s,3,108) in let s = p(s,4,117) in let s = p(s,5,100) in
  let s = p(s,6,101) in let s = p(s,7,70) in let s = p(s,8,114) in let s = p(s,9,111) in let s = p(s,10,109) in let s = p(s,11,85) in
  let s = p(s,12,112) in let s = p(s,13,100) in let s = p(s,14,97) in let s = p(s,15,116) in let s = p(s,16,101) in let s = p(s,17,32) in
  let s = p(s,18,61) in let s = p(s,19,32) in let s = p(s,20,97) in let s = p(s,21,10) in let s = p(s,22,101) in let s = p(s,23,120) in
  let s = p(s,24,99) in let s = p(s,25,108) in let s = p(s,26,117) in let s = p(s,27,100) in let s = p(s,28,101) in let s = p(s,29,70) in
  let s = p(s,30,114) in let s = p(s,31,111) in let s = p(s,32,109) in let s = p(s,33,85) in let s = p(s,34,112) in let s = p(s,35,100) in
  let s = p(s,36,97) in let s = p(s,37,116) in let s = p(s,38,101) in let s = p(s,39,32) in let s = p(s,40,61) in let s = p(s,41,32) in
  let s = p(s,42,98) in let s = p(s,43,10) in
  run_case(s, 31, 44, 6);

fn t32(s:ints) -> ints =
  let s = p(s,0,9) in let s = p(s,1,100) in let s = p(s,2,105) in let s = p(s,3,115) in let s = p(s,4,97) in let s = p(s,5,98) in
  let s = p(s,6,108) in let s = p(s,7,101) in let s = p(s,8,100) in let s = p(s,9,32) in let s = p(s,10,61) in let s = p(s,11,32) in
  let s = p(s,12,48) in let s = p(s,13,10) in
  run_case(s, 32, 14, 2);

fn t33(s:ints) -> ints =
  let s = p(s,0,119) in let s = p(s,1,104) in let s = p(s,2,105) in let s = p(s,3,116) in let s = p(s,4,101) in let s = p(s,5,108) in
  let s = p(s,6,105) in let s = p(s,7,115) in let s = p(s,8,116) in let s = p(s,9,46) in let s = p(s,10,48) in let s = p(s,11,32) in
  let s = p(s,12,61) in let s = p(s,13,9) in let s = p(s,14,42) in let s = p(s,15,10) in
  run_case(s, 33, 16, 2);

fn t34(s:ints) -> ints =
  let s = p(s,0,100) in let s = p(s,1,105) in let s = p(s,2,115) in let s = p(s,3,97) in let s = p(s,4,98) in let s = p(s,5,108) in
  let s = p(s,6,101) in let s = p(s,7,100) in let s = p(s,8,32) in let s = p(s,9,61) in let s = p(s,10,32) in let s = p(s,11,48) in
  let s = p(s,12,1) in let s = p(s,13,10) in
  run_case(s, 34, 14, 1);

fn t35(s:ints) -> ints =
  let s = p(s,0,105) in let s = p(s,1,115) in let s = p(s,2,115) in let s = p(s,3,117) in let s = p(s,4,101) in let s = p(s,5,82) in
  let s = p(s,6,101) in let s = p(s,7,108) in let s = p(s,8,111) in let s = p(s,9,97) in let s = p(s,10,100) in let s = p(s,11,32) in
  let s = p(s,12,61) in let s = p(s,13,32) in let s = p(s,14,7) in let s = p(s,15,49) in let s = p(s,16,10) in
  run_case(s, 35, 17, 1);

fn t36(s:ints) -> ints =
  let s = p(s,0,115) in let s = p(s,1,116) in let s = p(s,2,97) in let s = p(s,3,116) in let s = p(s,4,101) in let s = p(s,5,79) in
  let s = p(s,6,110) in let s = p(s,7,67) in let s = p(s,8,108) in let s = p(s,9,105) in let s = p(s,10,101) in let s = p(s,11,110) in
  let s = p(s,12,116) in let s = p(s,13,32) in let s = p(s,14,61) in let s = p(s,15,32) in let s = p(s,16,27) in let s = p(s,17,110) in
  let s = p(s,18,111) in let s = p(s,19,111) in let s = p(s,20,112) in let s = p(s,21,10) in
  run_case(s, 36, 22, 1);

fn t37(s:ints) -> ints =
  let s = p(s,0,114) in let s = p(s,1,101) in let s = p(s,2,115) in let s = p(s,3,116) in let s = p(s,4,97) in let s = p(s,5,114) in
  let s = p(s,6,116) in let s = p(s,7,83) in let s = p(s,8,112) in let s = p(s,9,108) in let s = p(s,10,117) in let s = p(s,11,110) in
  let s = p(s,12,107) in let s = p(s,13,100) in let s = p(s,14,32) in let s = p(s,15,61) in let s = p(s,16,32) in let s = p(s,17,49) in
  let s = p(s,18,127) in let s = p(s,19,10) in
  run_case(s, 37, 20, 1);

fn t38(s:ints) -> ints =
  let s = p(s,0,100) in let s = p(s,1,105) in let s = p(s,2,115) in let s = p(s,3,97) in let s = p(s,4,98) in let s = p(s,5,108) in
  let s = p(s,6,101) in let s = p(s,7,100) in let s = p(s,8,32) in let s = p(s,9,61) in let s = p(s,10,32) in let s = p(s,11,48) in
  let s = p(s,12,13) in let s = p(s,13,105) in let s = p(s,14,115) in let s = p(s,15,115) in let s = p(s,16,117) in let s = p(s,17,101) in
  let s = p(s,18,82) in let s = p(s,19,101) in let s = p(s,20,108) in let s = p(s,21,111) in let s = p(s,22,97) in let s = p(s,23,100) in
  let s = p(s,24,32) in let s = p(s,25,61) in let s = p(s,26,32) in let s = p(s,27,49) in let s = p(s,28,10) in
  run_case(s, 38, 29, 7);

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
  let s = p(s,12,108) in let s = p(s,13,121) in let s = p(s,14,10) in let s = p(s,15,91) in let s = p(s,16,115) in let s = p(s,17,101) in
  let s = p(s,18,114) in let s = p(s,19,118) in let s = p(s,20,101) in let s = p(s,21,114) in let s = p(s,22,67) in let s = p(s,23,108) in
  let s = p(s,24,97) in let s = p(s,25,115) in let s = p(s,26,115) in let s = p(s,27,58) in let s = p(s,28,101) in let s = p(s,29,109) in
  let s = p(s,30,112) in let s = p(s,31,116) in let s = p(s,32,121) in let s = p(s,33,93) in let s = p(s,34,10) in
  run_case(s, 41, 35, 8);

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
  wr(s, 7, 1397773123);

fn main(s:ints) -> ints =
  finish_main(iterate(sum_pass_step, 44, wr(run_all_d(run_all_c(run_all_b(run_all_a(s)))), 1, 0), 0));
