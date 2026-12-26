// splunk_server_conf_hdr_pure_gs_gate.gs
// Pure-GS zero-libc ELF64 validator for Splunk server.conf instance/cluster headers.
// Allowlisted keys (12):
//  1  serverName         (bit 1)
//  2  pass4SymmKey       (bit 2)
//  3  sessionTimeout     (bit 4)
//  4  connectTimeout     (bit 8)
//  5  minFreeSpace       (bit 16)
//  6  allowRemoteLogin   (bit 32)
//  7  sslVersions        (bit 64)
//  8  cipherSuite        (bit 128)
//  9  ecdhCurves         (bit 256)
// 10  enableSplunkdSSL   (bit 512)
// 11  mgmtHostPort       (bit 1024)
// 12  mode               (bit 2048)
// Magic header: 0x53505356 ("SPSV" = 1397773142)

fn rd(s:ints, i:int) -> int = ints_get(s, i, 0);
fn wr(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn is_key_char(c:int) -> int =
  ((c >= 97) && (c <= 122)) ? 1 :
  ((c >= 65) && (c <= 90)) ? 1 :
  ((c >= 48) && (c <= 57)) ? 1 :
  (c == 95) ? 1 : (c == 45) ? 1 : 0;

fn kb(s:ints, j:int) -> int = rd(s, 216 + j);

fn is_k1(s:ints, l:int) -> int =
  (l != 10) ? 0 : ((kb(s,0)==115)&&(kb(s,1)==101)&&(kb(s,2)==114)&&(kb(s,3)==118)&&(kb(s,4)==101)&&(kb(s,5)==114)&&(kb(s,6)==78)&&(kb(s,7)==97)&&(kb(s,8)==109)&&(kb(s,9)==101)) ? 1 : 0;

fn is_k2(s:ints, l:int) -> int =
  (l != 12) ? 0 : ((kb(s,0)==112)&&(kb(s,1)==97)&&(kb(s,2)==115)&&(kb(s,3)==115)&&(kb(s,4)==52)&&(kb(s,5)==83)&&(kb(s,6)==121)&&(kb(s,7)==109)&&(kb(s,8)==109)&&(kb(s,9)==75)&&(kb(s,10)==101)&&(kb(s,11)==121)) ? 1 : 0;

fn is_k3(s:ints, l:int) -> int =
  (l != 14) ? 0 : ((kb(s,0)==115)&&(kb(s,1)==101)&&(kb(s,2)==115)&&(kb(s,3)==115)&&(kb(s,4)==105)&&(kb(s,5)==111)&&(kb(s,6)==110)&&(kb(s,7)==84)&&(kb(s,8)==105)&&(kb(s,9)==109)&&(kb(s,10)==101)&&(kb(s,11)==111)&&(kb(s,12)==117)&&(kb(s,13)==116)) ? 1 : 0;

fn is_k4(s:ints, l:int) -> int =
  (l != 14) ? 0 : ((kb(s,0)==99)&&(kb(s,1)==111)&&(kb(s,2)==110)&&(kb(s,3)==110)&&(kb(s,4)==101)&&(kb(s,5)==99)&&(kb(s,6)==116)&&(kb(s,7)==84)&&(kb(s,8)==105)&&(kb(s,9)==109)&&(kb(s,10)==101)&&(kb(s,11)==111)&&(kb(s,12)==117)&&(kb(s,13)==116)) ? 1 : 0;

fn is_k5(s:ints, l:int) -> int =
  (l != 12) ? 0 : ((kb(s,0)==109)&&(kb(s,1)==105)&&(kb(s,2)==110)&&(kb(s,3)==70)&&(kb(s,4)==114)&&(kb(s,5)==101)&&(kb(s,6)==101)&&(kb(s,7)==83)&&(kb(s,8)==112)&&(kb(s,9)==97)&&(kb(s,10)==99)&&(kb(s,11)==101)) ? 1 : 0;

fn is_k6(s:ints, l:int) -> int =
  (l != 16) ? 0 : ((kb(s,0)==97)&&(kb(s,1)==108)&&(kb(s,2)==108)&&(kb(s,3)==111)&&(kb(s,4)==119)&&(kb(s,5)==82)&&(kb(s,6)==101)&&(kb(s,7)==109)&&(kb(s,8)==111)&&(kb(s,9)==116)&&(kb(s,10)==101)&&(kb(s,11)==76)&&(kb(s,12)==111)&&(kb(s,13)==103)&&(kb(s,14)==105)&&(kb(s,15)==110)) ? 1 : 0;

fn is_k7(s:ints, l:int) -> int =
  (l != 11) ? 0 : ((kb(s,0)==115)&&(kb(s,1)==115)&&(kb(s,2)==108)&&(kb(s,3)==86)&&(kb(s,4)==101)&&(kb(s,5)==114)&&(kb(s,6)==115)&&(kb(s,7)==105)&&(kb(s,8)==111)&&(kb(s,9)==110)&&(kb(s,10)==115)) ? 1 : 0;

fn is_k8(s:ints, l:int) -> int =
  (l != 11) ? 0 : ((kb(s,0)==99)&&(kb(s,1)==105)&&(kb(s,2)==112)&&(kb(s,3)==104)&&(kb(s,4)==101)&&(kb(s,5)==114)&&(kb(s,6)==83)&&(kb(s,7)==117)&&(kb(s,8)==105)&&(kb(s,9)==116)&&(kb(s,10)==101)) ? 1 : 0;

fn is_k9(s:ints, l:int) -> int =
  (l != 10) ? 0 : ((kb(s,0)==101)&&(kb(s,1)==99)&&(kb(s,2)==100)&&(kb(s,3)==104)&&(kb(s,4)==67)&&(kb(s,5)==117)&&(kb(s,6)==114)&&(kb(s,7)==118)&&(kb(s,8)==101)&&(kb(s,9)==115)) ? 1 : 0;

fn is_k10(s:ints, l:int) -> int =
  (l != 16) ? 0 : ((kb(s,0)==101)&&(kb(s,1)==110)&&(kb(s,2)==97)&&(kb(s,3)==98)&&(kb(s,4)==108)&&(kb(s,5)==101)&&(kb(s,6)==83)&&(kb(s,7)==112)&&(kb(s,8)==108)&&(kb(s,9)==117)&&(kb(s,10)==110)&&(kb(s,11)==107)&&(kb(s,12)==100)&&(kb(s,13)==83)&&(kb(s,14)==83)&&(kb(s,15)==76)) ? 1 : 0;

fn is_k11(s:ints, l:int) -> int =
  (l != 12) ? 0 : ((kb(s,0)==109)&&(kb(s,1)==103)&&(kb(s,2)==109)&&(kb(s,3)==116)&&(kb(s,4)==72)&&(kb(s,5)==111)&&(kb(s,6)==115)&&(kb(s,7)==116)&&(kb(s,8)==80)&&(kb(s,9)==111)&&(kb(s,10)==114)&&(kb(s,11)==116)) ? 1 : 0;

fn is_k12(s:ints, l:int) -> int =
  (l != 4) ? 0 : ((kb(s,0)==109)&&(kb(s,1)==111)&&(kb(s,2)==100)&&(kb(s,3)==101)) ? 1 : 0;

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
  let s = p(s,0,115) in let s = p(s,1,101) in let s = p(s,2,114) in let s = p(s,3,118) in let s = p(s,4,101) in let s = p(s,5,114) in
  let s = p(s,6,78) in let s = p(s,7,97) in let s = p(s,8,109) in let s = p(s,9,101) in let s = p(s,10,32) in let s = p(s,11,61) in
  let s = p(s,12,32) in let s = p(s,13,105) in let s = p(s,14,100) in let s = p(s,15,120) in let s = p(s,16,45) in let s = p(s,17,48) in
  let s = p(s,18,49) in let s = p(s,19,46) in let s = p(s,20,112) in let s = p(s,21,114) in let s = p(s,22,111) in let s = p(s,23,100) in
  let s = p(s,24,10) in
  run_case(s, 0, 25, 0);

fn t1(s:ints) -> ints =
  let s = p(s,0,112) in let s = p(s,1,97) in let s = p(s,2,115) in let s = p(s,3,115) in let s = p(s,4,52) in let s = p(s,5,83) in
  let s = p(s,6,121) in let s = p(s,7,109) in let s = p(s,8,109) in let s = p(s,9,75) in let s = p(s,10,101) in let s = p(s,11,121) in
  let s = p(s,12,32) in let s = p(s,13,61) in let s = p(s,14,32) in let s = p(s,15,36) in let s = p(s,16,55) in let s = p(s,17,36) in
  let s = p(s,18,114) in let s = p(s,19,101) in let s = p(s,20,100) in let s = p(s,21,97) in let s = p(s,22,99) in let s = p(s,23,116) in
  let s = p(s,24,101) in let s = p(s,25,100) in let s = p(s,26,10) in
  run_case(s, 1, 27, 0);

fn t2(s:ints) -> ints =
  let s = p(s,0,115) in let s = p(s,1,101) in let s = p(s,2,115) in let s = p(s,3,115) in let s = p(s,4,105) in let s = p(s,5,111) in
  let s = p(s,6,110) in let s = p(s,7,84) in let s = p(s,8,105) in let s = p(s,9,109) in let s = p(s,10,101) in let s = p(s,11,111) in
  let s = p(s,12,117) in let s = p(s,13,116) in let s = p(s,14,32) in let s = p(s,15,61) in let s = p(s,16,32) in let s = p(s,17,49) in
  let s = p(s,18,104) in let s = p(s,19,10) in
  run_case(s, 2, 20, 0);

fn t3(s:ints) -> ints =
  let s = p(s,0,99) in let s = p(s,1,111) in let s = p(s,2,110) in let s = p(s,3,110) in let s = p(s,4,101) in let s = p(s,5,99) in
  let s = p(s,6,116) in let s = p(s,7,84) in let s = p(s,8,105) in let s = p(s,9,109) in let s = p(s,10,101) in let s = p(s,11,111) in
  let s = p(s,12,117) in let s = p(s,13,116) in let s = p(s,14,32) in let s = p(s,15,61) in let s = p(s,16,32) in let s = p(s,17,53) in
  let s = p(s,18,10) in
  run_case(s, 3, 19, 0);

fn t4(s:ints) -> ints =
  let s = p(s,0,109) in let s = p(s,1,105) in let s = p(s,2,110) in let s = p(s,3,70) in let s = p(s,4,114) in let s = p(s,5,101) in
  let s = p(s,6,101) in let s = p(s,7,83) in let s = p(s,8,112) in let s = p(s,9,97) in let s = p(s,10,99) in let s = p(s,11,101) in
  let s = p(s,12,32) in let s = p(s,13,61) in let s = p(s,14,32) in let s = p(s,15,53) in let s = p(s,16,48) in let s = p(s,17,48) in
  let s = p(s,18,48) in let s = p(s,19,10) in
  run_case(s, 4, 20, 0);

fn t5(s:ints) -> ints =
  let s = p(s,0,97) in let s = p(s,1,108) in let s = p(s,2,108) in let s = p(s,3,111) in let s = p(s,4,119) in let s = p(s,5,82) in
  let s = p(s,6,101) in let s = p(s,7,109) in let s = p(s,8,111) in let s = p(s,9,116) in let s = p(s,10,101) in let s = p(s,11,76) in
  let s = p(s,12,111) in let s = p(s,13,103) in let s = p(s,14,105) in let s = p(s,15,110) in let s = p(s,16,32) in let s = p(s,17,61) in
  let s = p(s,18,32) in let s = p(s,19,114) in let s = p(s,20,101) in let s = p(s,21,113) in let s = p(s,22,117) in let s = p(s,23,105) in
  let s = p(s,24,114) in let s = p(s,25,101) in let s = p(s,26,83) in let s = p(s,27,101) in let s = p(s,28,116) in let s = p(s,29,80) in
  let s = p(s,30,97) in let s = p(s,31,115) in let s = p(s,32,115) in let s = p(s,33,119) in let s = p(s,34,111) in let s = p(s,35,114) in
  let s = p(s,36,100) in let s = p(s,37,10) in
  run_case(s, 5, 38, 0);

fn t6(s:ints) -> ints =
  let s = p(s,0,115) in let s = p(s,1,115) in let s = p(s,2,108) in let s = p(s,3,86) in let s = p(s,4,101) in let s = p(s,5,114) in
  let s = p(s,6,115) in let s = p(s,7,105) in let s = p(s,8,111) in let s = p(s,9,110) in let s = p(s,10,115) in let s = p(s,11,32) in
  let s = p(s,12,61) in let s = p(s,13,32) in let s = p(s,14,116) in let s = p(s,15,108) in let s = p(s,16,115) in let s = p(s,17,49) in
  let s = p(s,18,46) in let s = p(s,19,50) in let s = p(s,20,44) in let s = p(s,21,32) in let s = p(s,22,116) in let s = p(s,23,108) in
  let s = p(s,24,115) in let s = p(s,25,49) in let s = p(s,26,46) in let s = p(s,27,51) in let s = p(s,28,10) in
  run_case(s, 6, 29, 0);

fn t7(s:ints) -> ints =
  let s = p(s,0,99) in let s = p(s,1,105) in let s = p(s,2,112) in let s = p(s,3,104) in let s = p(s,4,101) in let s = p(s,5,114) in
  let s = p(s,6,83) in let s = p(s,7,117) in let s = p(s,8,105) in let s = p(s,9,116) in let s = p(s,10,101) in let s = p(s,11,32) in
  let s = p(s,12,61) in let s = p(s,13,32) in let s = p(s,14,69) in let s = p(s,15,67) in let s = p(s,16,68) in let s = p(s,17,72) in
  let s = p(s,18,69) in let s = p(s,19,45) in let s = p(s,20,69) in let s = p(s,21,67) in let s = p(s,22,68) in let s = p(s,23,83) in
  let s = p(s,24,65) in let s = p(s,25,45) in let s = p(s,26,65) in let s = p(s,27,69) in let s = p(s,28,83) in let s = p(s,29,50) in
  let s = p(s,30,53) in let s = p(s,31,54) in let s = p(s,32,45) in let s = p(s,33,71) in let s = p(s,34,67) in let s = p(s,35,77) in
  let s = p(s,36,45) in let s = p(s,37,83) in let s = p(s,38,72) in let s = p(s,39,65) in let s = p(s,40,51) in let s = p(s,41,56) in
  let s = p(s,42,52) in let s = p(s,43,10) in
  run_case(s, 7, 44, 0);

fn t8(s:ints) -> ints =
  let s = p(s,0,101) in let s = p(s,1,99) in let s = p(s,2,100) in let s = p(s,3,104) in let s = p(s,4,67) in let s = p(s,5,117) in
  let s = p(s,6,114) in let s = p(s,7,118) in let s = p(s,8,101) in let s = p(s,9,115) in let s = p(s,10,32) in let s = p(s,11,61) in
  let s = p(s,12,32) in let s = p(s,13,112) in let s = p(s,14,114) in let s = p(s,15,105) in let s = p(s,16,109) in let s = p(s,17,101) in
  let s = p(s,18,50) in let s = p(s,19,53) in let s = p(s,20,54) in let s = p(s,21,118) in let s = p(s,22,49) in let s = p(s,23,44) in
  let s = p(s,24,32) in let s = p(s,25,115) in let s = p(s,26,101) in let s = p(s,27,99) in let s = p(s,28,112) in let s = p(s,29,51) in
  let s = p(s,30,56) in let s = p(s,31,52) in let s = p(s,32,114) in let s = p(s,33,49) in let s = p(s,34,10) in
  run_case(s, 8, 35, 0);

fn t9(s:ints) -> ints =
  let s = p(s,0,101) in let s = p(s,1,110) in let s = p(s,2,97) in let s = p(s,3,98) in let s = p(s,4,108) in let s = p(s,5,101) in
  let s = p(s,6,83) in let s = p(s,7,112) in let s = p(s,8,108) in let s = p(s,9,117) in let s = p(s,10,110) in let s = p(s,11,107) in
  let s = p(s,12,100) in let s = p(s,13,83) in let s = p(s,14,83) in let s = p(s,15,76) in let s = p(s,16,32) in let s = p(s,17,61) in
  let s = p(s,18,32) in let s = p(s,19,116) in let s = p(s,20,114) in let s = p(s,21,117) in let s = p(s,22,101) in let s = p(s,23,10) in
  run_case(s, 9, 24, 0);

fn t10(s:ints) -> ints =
  let s = p(s,0,109) in let s = p(s,1,103) in let s = p(s,2,109) in let s = p(s,3,116) in let s = p(s,4,72) in let s = p(s,5,111) in
  let s = p(s,6,115) in let s = p(s,7,116) in let s = p(s,8,80) in let s = p(s,9,111) in let s = p(s,10,114) in let s = p(s,11,116) in
  let s = p(s,12,32) in let s = p(s,13,61) in let s = p(s,14,32) in let s = p(s,15,49) in let s = p(s,16,50) in let s = p(s,17,55) in
  let s = p(s,18,46) in let s = p(s,19,48) in let s = p(s,20,46) in let s = p(s,21,48) in let s = p(s,22,46) in let s = p(s,23,49) in
  let s = p(s,24,58) in let s = p(s,25,56) in let s = p(s,26,48) in let s = p(s,27,56) in let s = p(s,28,57) in let s = p(s,29,10) in
  run_case(s, 10, 30, 0);

fn t11(s:ints) -> ints =
  let s = p(s,0,109) in let s = p(s,1,111) in let s = p(s,2,100) in let s = p(s,3,101) in let s = p(s,4,32) in let s = p(s,5,61) in
  let s = p(s,6,32) in let s = p(s,7,109) in let s = p(s,8,97) in let s = p(s,9,115) in let s = p(s,10,116) in let s = p(s,11,101) in
  let s = p(s,12,114) in let s = p(s,13,10) in
  run_case(s, 11, 14, 0);

fn t12(s:ints) -> ints =
  let s = p(s,0,91) in let s = p(s,1,103) in let s = p(s,2,101) in let s = p(s,3,110) in let s = p(s,4,101) in let s = p(s,5,114) in
  let s = p(s,6,97) in let s = p(s,7,108) in let s = p(s,8,93) in let s = p(s,9,10) in let s = p(s,10,115) in let s = p(s,11,101) in
  let s = p(s,12,114) in let s = p(s,13,118) in let s = p(s,14,101) in let s = p(s,15,114) in let s = p(s,16,78) in let s = p(s,17,97) in
  let s = p(s,18,109) in let s = p(s,19,101) in let s = p(s,20,32) in let s = p(s,21,61) in let s = p(s,22,32) in let s = p(s,23,115) in
  let s = p(s,24,104) in let s = p(s,25,45) in let s = p(s,26,48) in let s = p(s,27,49) in let s = p(s,28,10) in let s = p(s,29,115) in
  let s = p(s,30,101) in let s = p(s,31,115) in let s = p(s,32,115) in let s = p(s,33,105) in let s = p(s,34,111) in let s = p(s,35,110) in
  let s = p(s,36,84) in let s = p(s,37,105) in let s = p(s,38,109) in let s = p(s,39,101) in let s = p(s,40,111) in let s = p(s,41,117) in
  let s = p(s,42,116) in let s = p(s,43,32) in let s = p(s,44,61) in let s = p(s,45,32) in let s = p(s,46,50) in let s = p(s,47,104) in
  let s = p(s,48,10) in
  run_case(s, 12, 49, 0);

fn t13(s:ints) -> ints =
  let s = p(s,0,91) in let s = p(s,1,115) in let s = p(s,2,115) in let s = p(s,3,108) in let s = p(s,4,67) in let s = p(s,5,111) in
  let s = p(s,6,110) in let s = p(s,7,102) in let s = p(s,8,105) in let s = p(s,9,103) in let s = p(s,10,93) in let s = p(s,11,13) in
  let s = p(s,12,10) in let s = p(s,13,101) in let s = p(s,14,110) in let s = p(s,15,97) in let s = p(s,16,98) in let s = p(s,17,108) in
  let s = p(s,18,101) in let s = p(s,19,83) in let s = p(s,20,112) in let s = p(s,21,108) in let s = p(s,22,117) in let s = p(s,23,110) in
  let s = p(s,24,107) in let s = p(s,25,100) in let s = p(s,26,83) in let s = p(s,27,83) in let s = p(s,28,76) in let s = p(s,29,32) in
  let s = p(s,30,61) in let s = p(s,31,32) in let s = p(s,32,116) in let s = p(s,33,114) in let s = p(s,34,117) in let s = p(s,35,101) in
  let s = p(s,36,13) in let s = p(s,37,10) in let s = p(s,38,115) in let s = p(s,39,115) in let s = p(s,40,108) in let s = p(s,41,86) in
  let s = p(s,42,101) in let s = p(s,43,114) in let s = p(s,44,115) in let s = p(s,45,105) in let s = p(s,46,111) in let s = p(s,47,110) in
  let s = p(s,48,115) in let s = p(s,49,32) in let s = p(s,50,61) in let s = p(s,51,32) in let s = p(s,52,116) in let s = p(s,53,108) in
  let s = p(s,54,115) in let s = p(s,55,49) in let s = p(s,56,46) in let s = p(s,57,51) in let s = p(s,58,13) in let s = p(s,59,10) in
  run_case(s, 13, 60, 0);

fn t14(s:ints) -> ints =
  let s = p(s,0,35) in let s = p(s,1,32) in let s = p(s,2,104) in let s = p(s,3,97) in let s = p(s,4,115) in let s = p(s,5,104) in
  let s = p(s,6,32) in let s = p(s,7,99) in let s = p(s,8,111) in let s = p(s,9,109) in let s = p(s,10,109) in let s = p(s,11,101) in
  let s = p(s,12,110) in let s = p(s,13,116) in let s = p(s,14,10) in let s = p(s,15,115) in let s = p(s,16,101) in let s = p(s,17,114) in
  let s = p(s,18,118) in let s = p(s,19,101) in let s = p(s,20,114) in let s = p(s,21,78) in let s = p(s,22,97) in let s = p(s,23,109) in
  let s = p(s,24,101) in let s = p(s,25,32) in let s = p(s,26,61) in let s = p(s,27,32) in let s = p(s,28,104) in let s = p(s,29,102) in
  let s = p(s,30,45) in let s = p(s,31,48) in let s = p(s,32,49) in let s = p(s,33,10) in
  run_case(s, 14, 34, 0);

fn t15(s:ints) -> ints =
  let s = p(s,0,59) in let s = p(s,1,32) in let s = p(s,2,115) in let s = p(s,3,101) in let s = p(s,4,109) in let s = p(s,5,105) in
  let s = p(s,6,32) in let s = p(s,7,99) in let s = p(s,8,111) in let s = p(s,9,109) in let s = p(s,10,109) in let s = p(s,11,101) in
  let s = p(s,12,110) in let s = p(s,13,116) in let s = p(s,14,10) in let s = p(s,15,109) in let s = p(s,16,105) in let s = p(s,17,110) in
  let s = p(s,18,70) in let s = p(s,19,114) in let s = p(s,20,101) in let s = p(s,21,101) in let s = p(s,22,83) in let s = p(s,23,112) in
  let s = p(s,24,97) in let s = p(s,25,99) in let s = p(s,26,101) in let s = p(s,27,32) in let s = p(s,28,61) in let s = p(s,29,32) in
  let s = p(s,30,49) in let s = p(s,31,48) in let s = p(s,32,48) in let s = p(s,33,48) in let s = p(s,34,48) in let s = p(s,35,10) in
  run_case(s, 15, 36, 0);

fn t16(s:ints) -> ints =
  let s = p(s,0,109) in let s = p(s,1,111) in let s = p(s,2,100) in let s = p(s,3,101) in let s = p(s,4,32) in let s = p(s,5,61) in
  let s = p(s,6,32) in let s = p(s,7,112) in let s = p(s,8,101) in let s = p(s,9,101) in let s = p(s,10,114) in let s = p(s,11,32) in
  let s = p(s,12,59) in let s = p(s,13,32) in let s = p(s,14,105) in let s = p(s,15,110) in let s = p(s,16,108) in let s = p(s,17,105) in
  let s = p(s,18,110) in let s = p(s,19,101) in let s = p(s,20,10) in let s = p(s,21,99) in let s = p(s,22,111) in let s = p(s,23,110) in
  let s = p(s,24,110) in let s = p(s,25,101) in let s = p(s,26,99) in let s = p(s,27,116) in let s = p(s,28,84) in let s = p(s,29,105) in
  let s = p(s,30,109) in let s = p(s,31,101) in let s = p(s,32,111) in let s = p(s,33,117) in let s = p(s,34,116) in let s = p(s,35,32) in
  let s = p(s,36,61) in let s = p(s,37,32) in let s = p(s,38,49) in let s = p(s,39,48) in let s = p(s,40,10) in
  run_case(s, 16, 41, 0);

fn t17(s:ints) -> ints =
  let s = p(s,0,32) in let s = p(s,1,32) in let s = p(s,2,101) in let s = p(s,3,110) in let s = p(s,4,97) in let s = p(s,5,98) in
  let s = p(s,6,108) in let s = p(s,7,101) in let s = p(s,8,83) in let s = p(s,9,112) in let s = p(s,10,108) in let s = p(s,11,117) in
  let s = p(s,12,110) in let s = p(s,13,107) in let s = p(s,14,100) in let s = p(s,15,83) in let s = p(s,16,83) in let s = p(s,17,76) in
  let s = p(s,18,32) in let s = p(s,19,32) in let s = p(s,20,32) in let s = p(s,21,61) in let s = p(s,22,32) in let s = p(s,23,32) in
  let s = p(s,24,32) in let s = p(s,25,102) in let s = p(s,26,97) in let s = p(s,27,108) in let s = p(s,28,115) in let s = p(s,29,101) in
  let s = p(s,30,10) in
  run_case(s, 17, 31, 0);

fn t18(s:ints) -> ints =
  let s = p(s,0,109) in let s = p(s,1,103) in let s = p(s,2,109) in let s = p(s,3,116) in let s = p(s,4,72) in let s = p(s,5,111) in
  let s = p(s,6,115) in let s = p(s,7,116) in let s = p(s,8,80) in let s = p(s,9,111) in let s = p(s,10,114) in let s = p(s,11,116) in
  let s = p(s,12,61) in let s = p(s,13,48) in let s = p(s,14,46) in let s = p(s,15,48) in let s = p(s,16,46) in let s = p(s,17,48) in
  let s = p(s,18,46) in let s = p(s,19,48) in let s = p(s,20,58) in let s = p(s,21,56) in let s = p(s,22,48) in let s = p(s,23,56) in
  let s = p(s,24,57) in let s = p(s,25,10) in let s = p(s,26,99) in let s = p(s,27,111) in let s = p(s,28,110) in let s = p(s,29,110) in
  let s = p(s,30,101) in let s = p(s,31,99) in let s = p(s,32,116) in let s = p(s,33,84) in let s = p(s,34,105) in let s = p(s,35,109) in
  let s = p(s,36,101) in let s = p(s,37,111) in let s = p(s,38,117) in let s = p(s,39,116) in let s = p(s,40,61) in let s = p(s,41,51) in
  let s = p(s,42,10) in
  run_case(s, 18, 43, 0);

fn t19(s:ints) -> ints =
  let s = p(s,0,97) in let s = p(s,1,108) in let s = p(s,2,108) in let s = p(s,3,111) in let s = p(s,4,119) in let s = p(s,5,82) in
  let s = p(s,6,101) in let s = p(s,7,109) in let s = p(s,8,111) in let s = p(s,9,116) in let s = p(s,10,101) in let s = p(s,11,76) in
  let s = p(s,12,111) in let s = p(s,13,103) in let s = p(s,14,105) in let s = p(s,15,110) in let s = p(s,16,32) in let s = p(s,17,61) in
  let s = p(s,18,32) in let s = p(s,19,110) in let s = p(s,20,101) in let s = p(s,21,118) in let s = p(s,22,101) in let s = p(s,23,114) in
  run_case(s, 19, 24, 0);

fn t20(s:ints) -> ints =
  let s = p(s,0,91) in let s = p(s,1,99) in let s = p(s,2,108) in let s = p(s,3,117) in let s = p(s,4,115) in let s = p(s,5,116) in
  let s = p(s,6,101) in let s = p(s,7,114) in let s = p(s,8,105) in let s = p(s,9,110) in let s = p(s,10,103) in let s = p(s,11,93) in
  let s = p(s,12,10) in let s = p(s,13,109) in let s = p(s,14,111) in let s = p(s,15,100) in let s = p(s,16,101) in let s = p(s,17,32) in
  let s = p(s,18,61) in let s = p(s,19,32) in let s = p(s,20,109) in let s = p(s,21,97) in let s = p(s,22,110) in let s = p(s,23,97) in
  let s = p(s,24,103) in let s = p(s,25,101) in let s = p(s,26,114) in let s = p(s,27,10) in let s = p(s,28,112) in let s = p(s,29,97) in
  let s = p(s,30,115) in let s = p(s,31,115) in let s = p(s,32,52) in let s = p(s,33,83) in let s = p(s,34,121) in let s = p(s,35,109) in
  let s = p(s,36,109) in let s = p(s,37,75) in let s = p(s,38,101) in let s = p(s,39,121) in let s = p(s,40,32) in let s = p(s,41,61) in
  let s = p(s,42,32) in let s = p(s,43,115) in let s = p(s,44,101) in let s = p(s,45,99) in let s = p(s,46,114) in let s = p(s,47,101) in
  let s = p(s,48,116) in let s = p(s,49,10) in let s = p(s,50,109) in let s = p(s,51,103) in let s = p(s,52,109) in let s = p(s,53,116) in
  let s = p(s,54,72) in let s = p(s,55,111) in let s = p(s,56,115) in let s = p(s,57,116) in let s = p(s,58,80) in let s = p(s,59,111) in
  let s = p(s,60,114) in let s = p(s,61,116) in let s = p(s,62,32) in let s = p(s,63,61) in let s = p(s,64,32) in let s = p(s,65,49) in
  let s = p(s,66,48) in let s = p(s,67,46) in let s = p(s,68,48) in let s = p(s,69,46) in let s = p(s,70,48) in let s = p(s,71,46) in
  let s = p(s,72,49) in let s = p(s,73,58) in let s = p(s,74,56) in let s = p(s,75,48) in let s = p(s,76,56) in let s = p(s,77,57) in
  let s = p(s,78,10) in
  run_case(s, 20, 79, 0);

fn t21(s:ints) -> ints =
  let s = p(s,0,91) in let s = p(s,1,97) in let s = p(s,2,93) in let s = p(s,3,13) in let s = p(s,4,10) in let s = p(s,5,115) in
  let s = p(s,6,101) in let s = p(s,7,114) in let s = p(s,8,118) in let s = p(s,9,101) in let s = p(s,10,114) in let s = p(s,11,78) in
  let s = p(s,12,97) in let s = p(s,13,109) in let s = p(s,14,101) in let s = p(s,15,61) in let s = p(s,16,97) in let s = p(s,17,13) in
  let s = p(s,18,10) in let s = p(s,19,112) in let s = p(s,20,97) in let s = p(s,21,115) in let s = p(s,22,115) in let s = p(s,23,52) in
  let s = p(s,24,83) in let s = p(s,25,121) in let s = p(s,26,109) in let s = p(s,27,109) in let s = p(s,28,75) in let s = p(s,29,101) in
  let s = p(s,30,121) in let s = p(s,31,61) in let s = p(s,32,98) in let s = p(s,33,13) in let s = p(s,34,10) in let s = p(s,35,115) in
  let s = p(s,36,101) in let s = p(s,37,115) in let s = p(s,38,115) in let s = p(s,39,105) in let s = p(s,40,111) in let s = p(s,41,110) in
  let s = p(s,42,84) in let s = p(s,43,105) in let s = p(s,44,109) in let s = p(s,45,101) in let s = p(s,46,111) in let s = p(s,47,117) in
  let s = p(s,48,116) in let s = p(s,49,61) in let s = p(s,50,49) in let s = p(s,51,104) in let s = p(s,52,13) in let s = p(s,53,10) in
  let s = p(s,54,99) in let s = p(s,55,111) in let s = p(s,56,110) in let s = p(s,57,110) in let s = p(s,58,101) in let s = p(s,59,99) in
  let s = p(s,60,116) in let s = p(s,61,84) in let s = p(s,62,105) in let s = p(s,63,109) in let s = p(s,64,101) in let s = p(s,65,111) in
  let s = p(s,66,117) in let s = p(s,67,116) in let s = p(s,68,61) in let s = p(s,69,53) in let s = p(s,70,13) in let s = p(s,71,10) in
  let s = p(s,72,109) in let s = p(s,73,105) in let s = p(s,74,110) in let s = p(s,75,70) in let s = p(s,76,114) in let s = p(s,77,101) in
  let s = p(s,78,101) in let s = p(s,79,83) in let s = p(s,80,112) in let s = p(s,81,97) in let s = p(s,82,99) in let s = p(s,83,101) in
  let s = p(s,84,61) in let s = p(s,85,53) in let s = p(s,86,48) in let s = p(s,87,48) in let s = p(s,88,48) in let s = p(s,89,13) in
  let s = p(s,90,10) in let s = p(s,91,97) in let s = p(s,92,108) in let s = p(s,93,108) in let s = p(s,94,111) in let s = p(s,95,119) in
  let s = p(s,96,82) in let s = p(s,97,101) in let s = p(s,98,109) in let s = p(s,99,111) in let s = p(s,100,116) in let s = p(s,101,101) in
  let s = p(s,102,76) in let s = p(s,103,111) in let s = p(s,104,103) in let s = p(s,105,105) in let s = p(s,106,110) in let s = p(s,107,61) in
  let s = p(s,108,97) in let s = p(s,109,108) in let s = p(s,110,119) in let s = p(s,111,97) in let s = p(s,112,121) in let s = p(s,113,115) in
  let s = p(s,114,13) in let s = p(s,115,10) in
  run_case(s, 21, 116, 0);

fn t22(s:ints) -> ints =
  let s = p(s,0,91) in let s = p(s,1,98) in let s = p(s,2,93) in let s = p(s,3,13) in let s = p(s,4,10) in let s = p(s,5,115) in
  let s = p(s,6,115) in let s = p(s,7,108) in let s = p(s,8,86) in let s = p(s,9,101) in let s = p(s,10,114) in let s = p(s,11,115) in
  let s = p(s,12,105) in let s = p(s,13,111) in let s = p(s,14,110) in let s = p(s,15,115) in let s = p(s,16,61) in let s = p(s,17,116) in
  let s = p(s,18,108) in let s = p(s,19,115) in let s = p(s,20,49) in let s = p(s,21,46) in let s = p(s,22,51) in let s = p(s,23,13) in
  let s = p(s,24,10) in let s = p(s,25,99) in let s = p(s,26,105) in let s = p(s,27,112) in let s = p(s,28,104) in let s = p(s,29,101) in
  let s = p(s,30,114) in let s = p(s,31,83) in let s = p(s,32,117) in let s = p(s,33,105) in let s = p(s,34,116) in let s = p(s,35,101) in
  let s = p(s,36,61) in let s = p(s,37,120) in let s = p(s,38,13) in let s = p(s,39,10) in let s = p(s,40,101) in let s = p(s,41,99) in
  let s = p(s,42,100) in let s = p(s,43,104) in let s = p(s,44,67) in let s = p(s,45,117) in let s = p(s,46,114) in let s = p(s,47,118) in
  let s = p(s,48,101) in let s = p(s,49,115) in let s = p(s,50,61) in let s = p(s,51,112) in let s = p(s,52,50) in let s = p(s,53,53) in
  let s = p(s,54,54) in let s = p(s,55,13) in let s = p(s,56,10) in let s = p(s,57,101) in let s = p(s,58,110) in let s = p(s,59,97) in
  let s = p(s,60,98) in let s = p(s,61,108) in let s = p(s,62,101) in let s = p(s,63,83) in let s = p(s,64,112) in let s = p(s,65,108) in
  let s = p(s,66,117) in let s = p(s,67,110) in let s = p(s,68,107) in let s = p(s,69,100) in let s = p(s,70,83) in let s = p(s,71,83) in
  let s = p(s,72,76) in let s = p(s,73,61) in let s = p(s,74,49) in let s = p(s,75,13) in let s = p(s,76,10) in let s = p(s,77,109) in
  let s = p(s,78,103) in let s = p(s,79,109) in let s = p(s,80,116) in let s = p(s,81,72) in let s = p(s,82,111) in let s = p(s,83,115) in
  let s = p(s,84,116) in let s = p(s,85,80) in let s = p(s,86,111) in let s = p(s,87,114) in let s = p(s,88,116) in let s = p(s,89,61) in
  let s = p(s,90,56) in let s = p(s,91,48) in let s = p(s,92,56) in let s = p(s,93,57) in let s = p(s,94,13) in let s = p(s,95,10) in
  let s = p(s,96,109) in let s = p(s,97,111) in let s = p(s,98,100) in let s = p(s,99,101) in let s = p(s,100,61) in let s = p(s,101,112) in
  let s = p(s,102,101) in let s = p(s,103,101) in let s = p(s,104,114) in let s = p(s,105,13) in let s = p(s,106,10) in
  run_case(s, 22, 107, 0);

fn t23(s:ints) -> ints =
  let s = p(s,0,115) in let s = p(s,1,101) in let s = p(s,2,114) in let s = p(s,3,118) in let s = p(s,4,101) in let s = p(s,5,114) in
  let s = p(s,6,110) in let s = p(s,7,97) in let s = p(s,8,109) in let s = p(s,9,101) in let s = p(s,10,32) in let s = p(s,11,61) in
  let s = p(s,12,32) in let s = p(s,13,105) in let s = p(s,14,100) in let s = p(s,15,120) in let s = p(s,16,45) in let s = p(s,17,48) in
  let s = p(s,18,49) in let s = p(s,19,10) in
  run_case(s, 23, 20, 5);

fn t24(s:ints) -> ints =
  let s = p(s,0,117) in let s = p(s,1,110) in let s = p(s,2,107) in let s = p(s,3,110) in let s = p(s,4,111) in let s = p(s,5,119) in
  let s = p(s,6,110) in let s = p(s,7,75) in let s = p(s,8,101) in let s = p(s,9,121) in let s = p(s,10,32) in let s = p(s,11,61) in
  let s = p(s,12,32) in let s = p(s,13,49) in let s = p(s,14,10) in
  run_case(s, 24, 15, 5);

fn t25(s:ints) -> ints =
  let s = p(s,0,115) in let s = p(s,1,115) in let s = p(s,2,108) in let s = p(s,3,86) in let s = p(s,4,101) in let s = p(s,5,114) in
  let s = p(s,6,115) in let s = p(s,7,105) in let s = p(s,8,111) in let s = p(s,9,110) in let s = p(s,10,115) in let s = p(s,11,65) in
  let s = p(s,12,108) in let s = p(s,13,108) in let s = p(s,14,32) in let s = p(s,15,61) in let s = p(s,16,32) in let s = p(s,17,116) in
  let s = p(s,18,108) in let s = p(s,19,115) in let s = p(s,20,49) in let s = p(s,21,46) in let s = p(s,22,51) in let s = p(s,23,10) in
  run_case(s, 25, 24, 5);

fn t26(s:ints) -> ints =
  let s = p(s,0,109) in let s = p(s,1,111) in let s = p(s,2,100) in let s = p(s,3,32) in let s = p(s,4,61) in let s = p(s,5,32) in
  let s = p(s,6,112) in let s = p(s,7,101) in let s = p(s,8,101) in let s = p(s,9,114) in let s = p(s,10,10) in
  run_case(s, 26, 11, 5);

fn t27(s:ints) -> ints =
  let s = p(s,0,115) in let s = p(s,1,101) in let s = p(s,2,114) in let s = p(s,3,118) in let s = p(s,4,101) in let s = p(s,5,114) in
  let s = p(s,6,78) in let s = p(s,7,97) in let s = p(s,8,109) in let s = p(s,9,101) in let s = p(s,10,32) in let s = p(s,11,61) in
  let s = p(s,12,32) in let s = p(s,13,97) in let s = p(s,14,10) in let s = p(s,15,115) in let s = p(s,16,101) in let s = p(s,17,114) in
  let s = p(s,18,118) in let s = p(s,19,101) in let s = p(s,20,114) in let s = p(s,21,78) in let s = p(s,22,97) in let s = p(s,23,109) in
  let s = p(s,24,101) in let s = p(s,25,32) in let s = p(s,26,61) in let s = p(s,27,32) in let s = p(s,28,98) in let s = p(s,29,10) in
  run_case(s, 27, 30, 6);

fn t28(s:ints) -> ints =
  let s = p(s,0,109) in let s = p(s,1,111) in let s = p(s,2,100) in let s = p(s,3,101) in let s = p(s,4,32) in let s = p(s,5,61) in
  let s = p(s,6,32) in let s = p(s,7,112) in let s = p(s,8,101) in let s = p(s,9,101) in let s = p(s,10,114) in let s = p(s,11,10) in
  let s = p(s,12,109) in let s = p(s,13,105) in let s = p(s,14,110) in let s = p(s,15,70) in let s = p(s,16,114) in let s = p(s,17,101) in
  let s = p(s,18,101) in let s = p(s,19,83) in let s = p(s,20,112) in let s = p(s,21,97) in let s = p(s,22,99) in let s = p(s,23,101) in
  let s = p(s,24,32) in let s = p(s,25,61) in let s = p(s,26,32) in let s = p(s,27,53) in let s = p(s,28,48) in let s = p(s,29,48) in
  let s = p(s,30,48) in let s = p(s,31,10) in let s = p(s,32,109) in let s = p(s,33,111) in let s = p(s,34,100) in let s = p(s,35,101) in
  let s = p(s,36,32) in let s = p(s,37,61) in let s = p(s,38,32) in let s = p(s,39,109) in let s = p(s,40,97) in let s = p(s,41,115) in
  let s = p(s,42,116) in let s = p(s,43,101) in let s = p(s,44,114) in let s = p(s,45,10) in
  run_case(s, 28, 46, 6);

fn t29(s:ints) -> ints =
  let s = p(s,0,115) in let s = p(s,1,115) in let s = p(s,2,108) in let s = p(s,3,86) in let s = p(s,4,101) in let s = p(s,5,114) in
  let s = p(s,6,115) in let s = p(s,7,105) in let s = p(s,8,111) in let s = p(s,9,110) in let s = p(s,10,115) in let s = p(s,11,32) in
  let s = p(s,12,61) in let s = p(s,13,32) in let s = p(s,14,116) in let s = p(s,15,108) in let s = p(s,16,115) in let s = p(s,17,49) in
  let s = p(s,18,46) in let s = p(s,19,50) in let s = p(s,20,10) in let s = p(s,21,115) in let s = p(s,22,115) in let s = p(s,23,108) in
  let s = p(s,24,86) in let s = p(s,25,101) in let s = p(s,26,114) in let s = p(s,27,115) in let s = p(s,28,105) in let s = p(s,29,111) in
  let s = p(s,30,110) in let s = p(s,31,115) in let s = p(s,32,32) in let s = p(s,33,61) in let s = p(s,34,32) in let s = p(s,35,116) in
  let s = p(s,36,108) in let s = p(s,37,115) in let s = p(s,38,49) in let s = p(s,39,46) in let s = p(s,40,51) in let s = p(s,41,10) in
  run_case(s, 29, 42, 6);

fn t30(s:ints) -> ints =
  let s = p(s,0,99) in let s = p(s,1,111) in let s = p(s,2,110) in let s = p(s,3,110) in let s = p(s,4,101) in let s = p(s,5,99) in
  let s = p(s,6,116) in let s = p(s,7,84) in let s = p(s,8,105) in let s = p(s,9,109) in let s = p(s,10,101) in let s = p(s,11,111) in
  let s = p(s,12,117) in let s = p(s,13,116) in let s = p(s,14,32) in let s = p(s,15,61) in let s = p(s,16,32) in let s = p(s,17,53) in
  let s = p(s,18,13) in let s = p(s,19,10) in let s = p(s,20,109) in let s = p(s,21,103) in let s = p(s,22,109) in let s = p(s,23,116) in
  let s = p(s,24,72) in let s = p(s,25,111) in let s = p(s,26,115) in let s = p(s,27,116) in let s = p(s,28,80) in let s = p(s,29,111) in
  let s = p(s,30,114) in let s = p(s,31,116) in let s = p(s,32,32) in let s = p(s,33,61) in let s = p(s,34,32) in let s = p(s,35,56) in
  let s = p(s,36,48) in let s = p(s,37,56) in let s = p(s,38,57) in let s = p(s,39,13) in let s = p(s,40,10) in let s = p(s,41,99) in
  let s = p(s,42,111) in let s = p(s,43,110) in let s = p(s,44,110) in let s = p(s,45,101) in let s = p(s,46,99) in let s = p(s,47,116) in
  let s = p(s,48,84) in let s = p(s,49,105) in let s = p(s,50,109) in let s = p(s,51,101) in let s = p(s,52,111) in let s = p(s,53,117) in
  let s = p(s,54,116) in let s = p(s,55,32) in let s = p(s,56,61) in let s = p(s,57,32) in let s = p(s,58,49) in let s = p(s,59,48) in
  let s = p(s,60,13) in let s = p(s,61,10) in
  run_case(s, 30, 62, 6);

fn t31(s:ints) -> ints =
  let s = p(s,0,101) in let s = p(s,1,110) in let s = p(s,2,97) in let s = p(s,3,98) in let s = p(s,4,108) in let s = p(s,5,101) in
  let s = p(s,6,83) in let s = p(s,7,112) in let s = p(s,8,108) in let s = p(s,9,117) in let s = p(s,10,110) in let s = p(s,11,107) in
  let s = p(s,12,100) in let s = p(s,13,83) in let s = p(s,14,83) in let s = p(s,15,76) in let s = p(s,16,32) in let s = p(s,17,61) in
  let s = p(s,18,32) in let s = p(s,19,116) in let s = p(s,20,114) in let s = p(s,21,117) in let s = p(s,22,101) in let s = p(s,23,10) in
  let s = p(s,24,101) in let s = p(s,25,110) in let s = p(s,26,97) in let s = p(s,27,98) in let s = p(s,28,108) in let s = p(s,29,101) in
  let s = p(s,30,83) in let s = p(s,31,112) in let s = p(s,32,108) in let s = p(s,33,117) in let s = p(s,34,110) in let s = p(s,35,107) in
  let s = p(s,36,100) in let s = p(s,37,83) in let s = p(s,38,83) in let s = p(s,39,76) in let s = p(s,40,32) in let s = p(s,41,61) in
  let s = p(s,42,32) in let s = p(s,43,102) in let s = p(s,44,97) in let s = p(s,45,108) in let s = p(s,46,115) in let s = p(s,47,101) in
  let s = p(s,48,10) in
  run_case(s, 31, 49, 6);

fn t32(s:ints) -> ints =
  let s = p(s,0,9) in let s = p(s,1,115) in let s = p(s,2,101) in let s = p(s,3,114) in let s = p(s,4,118) in let s = p(s,5,101) in
  let s = p(s,6,114) in let s = p(s,7,78) in let s = p(s,8,97) in let s = p(s,9,109) in let s = p(s,10,101) in let s = p(s,11,32) in
  let s = p(s,12,61) in let s = p(s,13,32) in let s = p(s,14,97) in let s = p(s,15,10) in
  run_case(s, 32, 16, 2);

fn t33(s:ints) -> ints =
  let s = p(s,0,109) in let s = p(s,1,111) in let s = p(s,2,100) in let s = p(s,3,101) in let s = p(s,4,32) in let s = p(s,5,61) in
  let s = p(s,6,9) in let s = p(s,7,112) in let s = p(s,8,101) in let s = p(s,9,101) in let s = p(s,10,114) in let s = p(s,11,10) in
  run_case(s, 33, 12, 2);

fn t34(s:ints) -> ints =
  let s = p(s,0,115) in let s = p(s,1,101) in let s = p(s,2,114) in let s = p(s,3,118) in let s = p(s,4,101) in let s = p(s,5,114) in
  let s = p(s,6,78) in let s = p(s,7,97) in let s = p(s,8,109) in let s = p(s,9,101) in let s = p(s,10,32) in let s = p(s,11,61) in
  let s = p(s,12,32) in let s = p(s,13,97) in let s = p(s,14,1) in let s = p(s,15,10) in
  run_case(s, 34, 16, 1);

fn t35(s:ints) -> ints =
  let s = p(s,0,109) in let s = p(s,1,111) in let s = p(s,2,100) in let s = p(s,3,101) in let s = p(s,4,32) in let s = p(s,5,61) in
  let s = p(s,6,32) in let s = p(s,7,7) in let s = p(s,8,112) in let s = p(s,9,101) in let s = p(s,10,101) in let s = p(s,11,114) in
  let s = p(s,12,10) in
  run_case(s, 35, 13, 1);

fn t36(s:ints) -> ints =
  let s = p(s,0,115) in let s = p(s,1,115) in let s = p(s,2,108) in let s = p(s,3,86) in let s = p(s,4,101) in let s = p(s,5,114) in
  let s = p(s,6,115) in let s = p(s,7,105) in let s = p(s,8,111) in let s = p(s,9,110) in let s = p(s,10,115) in let s = p(s,11,32) in
  let s = p(s,12,61) in let s = p(s,13,32) in let s = p(s,14,27) in let s = p(s,15,116) in let s = p(s,16,108) in let s = p(s,17,115) in
  let s = p(s,18,10) in
  run_case(s, 36, 19, 1);

fn t37(s:ints) -> ints =
  let s = p(s,0,99) in let s = p(s,1,105) in let s = p(s,2,112) in let s = p(s,3,104) in let s = p(s,4,101) in let s = p(s,5,114) in
  let s = p(s,6,83) in let s = p(s,7,117) in let s = p(s,8,105) in let s = p(s,9,116) in let s = p(s,10,101) in let s = p(s,11,32) in
  let s = p(s,12,61) in let s = p(s,13,32) in let s = p(s,14,97) in let s = p(s,15,127) in let s = p(s,16,10) in
  run_case(s, 37, 17, 1);

fn t38(s:ints) -> ints =
  let s = p(s,0,109) in let s = p(s,1,111) in let s = p(s,2,100) in let s = p(s,3,101) in let s = p(s,4,32) in let s = p(s,5,61) in
  let s = p(s,6,32) in let s = p(s,7,112) in let s = p(s,8,101) in let s = p(s,9,101) in let s = p(s,10,114) in let s = p(s,11,13) in
  let s = p(s,12,115) in let s = p(s,13,101) in let s = p(s,14,114) in let s = p(s,15,118) in let s = p(s,16,101) in let s = p(s,17,114) in
  let s = p(s,18,78) in let s = p(s,19,97) in let s = p(s,20,109) in let s = p(s,21,101) in let s = p(s,22,32) in let s = p(s,23,61) in
  let s = p(s,24,32) in let s = p(s,25,97) in let s = p(s,26,10) in
  run_case(s, 38, 27, 7);

fn t39(s:ints) -> ints =
  let s = p(s,0,109) in let s = p(s,1,111) in let s = p(s,2,100) in let s = p(s,3,101) in let s = p(s,4,32) in let s = p(s,5,61) in
  let s = p(s,6,32) in let s = p(s,7,112) in let s = p(s,8,101) in let s = p(s,9,101) in let s = p(s,10,114) in let s = p(s,11,13) in
  run_case(s, 39, 12, 7);

fn t40(s:ints) -> ints =
  run_case(s, 40, 0, 8);

fn t41(s:ints) -> ints =
  let s = p(s,0,35) in let s = p(s,1,32) in let s = p(s,2,99) in let s = p(s,3,111) in let s = p(s,4,109) in let s = p(s,5,109) in
  let s = p(s,6,101) in let s = p(s,7,110) in let s = p(s,8,116) in let s = p(s,9,32) in let s = p(s,10,111) in let s = p(s,11,110) in
  let s = p(s,12,108) in let s = p(s,13,121) in let s = p(s,14,10) in let s = p(s,15,91) in let s = p(s,16,103) in let s = p(s,17,101) in
  let s = p(s,18,110) in let s = p(s,19,101) in let s = p(s,20,114) in let s = p(s,21,97) in let s = p(s,22,108) in let s = p(s,23,93) in
  let s = p(s,24,10) in
  run_case(s, 41, 25, 8);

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
  wr(s, 7, 1397773142);

fn main(s:ints) -> ints =
  finish_main(iterate(sum_pass_step, 44, wr(run_all_d(run_all_c(run_all_b(run_all_a(s)))), 1, 0), 0));
