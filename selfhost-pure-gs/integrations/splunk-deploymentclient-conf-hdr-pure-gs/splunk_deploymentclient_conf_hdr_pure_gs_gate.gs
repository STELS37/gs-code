// splunk_deploymentclient_conf_hdr_pure_gs_gate.gs
// Pure-GS zero-libc ELF64 validator for Splunk deploymentclient.conf headers.
// Allowlisted keys (12):
//  1  disabled                       (bit 1)
//  2  phoneHomeIntervalInSecs        (bit 2)
//  3  targetUri                      (bit 4)
//  4  repositoryLocation             (bit 8)
//  5  endpoint                       (bit 16)
//  6  handshakeRetryIntervalInSecs   (bit 32)
//  7  clientName                     (bit 64)
//  8  stateOnClient                  (bit 128)
//  9  crossServerChecksum            (bit 256)
// 10  sslRootCAPath                  (bit 512)
// 11  sslVerifyServerCert            (bit 1024)
// 12  allowSslCompression            (bit 2048)
// Magic header: 0x53504443 ("SPDC" = 1397769283)

fn rd(s:ints, i:int) -> int = ints_get(s, i, 0);
fn wr(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn is_key_char(c:int) -> int =
  ((c >= 97) && (c <= 122)) ? 1 :
  ((c >= 65) && (c <= 90)) ? 1 :
  ((c >= 48) && (c <= 57)) ? 1 :
  (c == 95) ? 1 : (c == 45) ? 1 : 0;

fn kb(s:ints, j:int) -> int = rd(s, 216 + j);

fn is_k1(s:ints, l:int) -> int =
  (l != 8) ? 0 : ((kb(s,0)==100)&&(kb(s,1)==105)&&(kb(s,2)==115)&&(kb(s,3)==97)&&(kb(s,4)==98)&&(kb(s,5)==108)&&(kb(s,6)==101)&&(kb(s,7)==100)) ? 1 : 0;

fn is_k2(s:ints, l:int) -> int =
  (l != 23) ? 0 : ((kb(s,0)==112)&&(kb(s,1)==104)&&(kb(s,2)==111)&&(kb(s,3)==110)&&(kb(s,4)==101)&&(kb(s,5)==72)&&(kb(s,6)==111)&&(kb(s,7)==109)&&(kb(s,8)==101)&&(kb(s,9)==73)&&(kb(s,10)==110)&&(kb(s,11)==116)&&(kb(s,12)==101)&&(kb(s,13)==114)&&(kb(s,14)==118)&&(kb(s,15)==97)&&(kb(s,16)==108)&&(kb(s,17)==73)&&(kb(s,18)==110)&&(kb(s,19)==83)&&(kb(s,20)==101)&&(kb(s,21)==99)&&(kb(s,22)==115)) ? 1 : 0;

fn is_k3(s:ints, l:int) -> int =
  (l != 9) ? 0 : ((kb(s,0)==116)&&(kb(s,1)==97)&&(kb(s,2)==114)&&(kb(s,3)==103)&&(kb(s,4)==101)&&(kb(s,5)==116)&&(kb(s,6)==85)&&(kb(s,7)==114)&&(kb(s,8)==105)) ? 1 : 0;

fn is_k4(s:ints, l:int) -> int =
  (l != 18) ? 0 : ((kb(s,0)==114)&&(kb(s,1)==101)&&(kb(s,2)==112)&&(kb(s,3)==111)&&(kb(s,4)==115)&&(kb(s,5)==105)&&(kb(s,6)==116)&&(kb(s,7)==111)&&(kb(s,8)==114)&&(kb(s,9)==121)&&(kb(s,10)==76)&&(kb(s,11)==111)&&(kb(s,12)==99)&&(kb(s,13)==97)&&(kb(s,14)==116)&&(kb(s,15)==105)&&(kb(s,16)==111)&&(kb(s,17)==110)) ? 1 : 0;

fn is_k5(s:ints, l:int) -> int =
  (l != 8) ? 0 : ((kb(s,0)==101)&&(kb(s,1)==110)&&(kb(s,2)==100)&&(kb(s,3)==112)&&(kb(s,4)==111)&&(kb(s,5)==105)&&(kb(s,6)==110)&&(kb(s,7)==116)) ? 1 : 0;

fn is_k6(s:ints, l:int) -> int =
  (l != 28) ? 0 : ((kb(s,0)==104)&&(kb(s,1)==97)&&(kb(s,2)==110)&&(kb(s,3)==100)&&(kb(s,4)==115)&&(kb(s,5)==104)&&(kb(s,6)==97)&&(kb(s,7)==107)&&(kb(s,8)==101)&&(kb(s,9)==82)&&(kb(s,10)==101)&&(kb(s,11)==116)&&(kb(s,12)==114)&&(kb(s,13)==121)&&(kb(s,14)==73)&&(kb(s,15)==110)&&(kb(s,16)==116)&&(kb(s,17)==101)&&(kb(s,18)==114)&&(kb(s,19)==118)&&(kb(s,20)==97)&&(kb(s,21)==108)&&(kb(s,22)==73)&&(kb(s,23)==110)&&(kb(s,24)==83)&&(kb(s,25)==101)&&(kb(s,26)==99)&&(kb(s,27)==115)) ? 1 : 0;

fn is_k7(s:ints, l:int) -> int =
  (l != 10) ? 0 : ((kb(s,0)==99)&&(kb(s,1)==108)&&(kb(s,2)==105)&&(kb(s,3)==101)&&(kb(s,4)==110)&&(kb(s,5)==116)&&(kb(s,6)==78)&&(kb(s,7)==97)&&(kb(s,8)==109)&&(kb(s,9)==101)) ? 1 : 0;

fn is_k8(s:ints, l:int) -> int =
  (l != 13) ? 0 : ((kb(s,0)==115)&&(kb(s,1)==116)&&(kb(s,2)==97)&&(kb(s,3)==116)&&(kb(s,4)==101)&&(kb(s,5)==79)&&(kb(s,6)==110)&&(kb(s,7)==67)&&(kb(s,8)==108)&&(kb(s,9)==105)&&(kb(s,10)==101)&&(kb(s,11)==110)&&(kb(s,12)==116)) ? 1 : 0;

fn is_k9(s:ints, l:int) -> int =
  (l != 19) ? 0 : ((kb(s,0)==99)&&(kb(s,1)==114)&&(kb(s,2)==111)&&(kb(s,3)==115)&&(kb(s,4)==115)&&(kb(s,5)==83)&&(kb(s,6)==101)&&(kb(s,7)==114)&&(kb(s,8)==118)&&(kb(s,9)==101)&&(kb(s,10)==114)&&(kb(s,11)==67)&&(kb(s,12)==104)&&(kb(s,13)==101)&&(kb(s,14)==99)&&(kb(s,15)==107)&&(kb(s,16)==115)&&(kb(s,17)==117)&&(kb(s,18)==109)) ? 1 : 0;

fn is_k10(s:ints, l:int) -> int =
  (l != 13) ? 0 : ((kb(s,0)==115)&&(kb(s,1)==115)&&(kb(s,2)==108)&&(kb(s,3)==82)&&(kb(s,4)==111)&&(kb(s,5)==111)&&(kb(s,6)==116)&&(kb(s,7)==67)&&(kb(s,8)==65)&&(kb(s,9)==80)&&(kb(s,10)==97)&&(kb(s,11)==116)&&(kb(s,12)==104)) ? 1 : 0;

fn is_k11(s:ints, l:int) -> int =
  (l != 19) ? 0 : ((kb(s,0)==115)&&(kb(s,1)==115)&&(kb(s,2)==108)&&(kb(s,3)==86)&&(kb(s,4)==101)&&(kb(s,5)==114)&&(kb(s,6)==105)&&(kb(s,7)==102)&&(kb(s,8)==121)&&(kb(s,9)==83)&&(kb(s,10)==101)&&(kb(s,11)==114)&&(kb(s,12)==118)&&(kb(s,13)==101)&&(kb(s,14)==114)&&(kb(s,15)==67)&&(kb(s,16)==101)&&(kb(s,17)==114)&&(kb(s,18)==116)) ? 1 : 0;

fn is_k12(s:ints, l:int) -> int =
  (l != 19) ? 0 : ((kb(s,0)==97)&&(kb(s,1)==108)&&(kb(s,2)==108)&&(kb(s,3)==111)&&(kb(s,4)==119)&&(kb(s,5)==83)&&(kb(s,6)==115)&&(kb(s,7)==108)&&(kb(s,8)==67)&&(kb(s,9)==111)&&(kb(s,10)==109)&&(kb(s,11)==112)&&(kb(s,12)==114)&&(kb(s,13)==101)&&(kb(s,14)==115)&&(kb(s,15)==115)&&(kb(s,16)==105)&&(kb(s,17)==111)&&(kb(s,18)==110)) ? 1 : 0;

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
  let s = p(s,0,100) in let s = p(s,1,105) in let s = p(s,2,115) in let s = p(s,3,97) in let s = p(s,4,98) in let s = p(s,5,108) in
  let s = p(s,6,101) in let s = p(s,7,100) in let s = p(s,8,32) in let s = p(s,9,61) in let s = p(s,10,32) in let s = p(s,11,102) in
  let s = p(s,12,97) in let s = p(s,13,108) in let s = p(s,14,115) in let s = p(s,15,101) in let s = p(s,16,10) in
  run_case(s, 0, 17, 0);

fn t1(s:ints) -> ints =
  let s = p(s,0,112) in let s = p(s,1,104) in let s = p(s,2,111) in let s = p(s,3,110) in let s = p(s,4,101) in let s = p(s,5,72) in
  let s = p(s,6,111) in let s = p(s,7,109) in let s = p(s,8,101) in let s = p(s,9,73) in let s = p(s,10,110) in let s = p(s,11,116) in
  let s = p(s,12,101) in let s = p(s,13,114) in let s = p(s,14,118) in let s = p(s,15,97) in let s = p(s,16,108) in let s = p(s,17,73) in
  let s = p(s,18,110) in let s = p(s,19,83) in let s = p(s,20,101) in let s = p(s,21,99) in let s = p(s,22,115) in let s = p(s,23,32) in
  let s = p(s,24,61) in let s = p(s,25,32) in let s = p(s,26,54) in let s = p(s,27,48) in let s = p(s,28,10) in
  run_case(s, 1, 29, 0);

fn t2(s:ints) -> ints =
  let s = p(s,0,116) in let s = p(s,1,97) in let s = p(s,2,114) in let s = p(s,3,103) in let s = p(s,4,101) in let s = p(s,5,116) in
  let s = p(s,6,85) in let s = p(s,7,114) in let s = p(s,8,105) in let s = p(s,9,32) in let s = p(s,10,61) in let s = p(s,11,32) in
  let s = p(s,12,100) in let s = p(s,13,115) in let s = p(s,14,46) in let s = p(s,15,112) in let s = p(s,16,114) in let s = p(s,17,111) in
  let s = p(s,18,100) in let s = p(s,19,58) in let s = p(s,20,56) in let s = p(s,21,48) in let s = p(s,22,56) in let s = p(s,23,57) in
  let s = p(s,24,10) in
  run_case(s, 2, 25, 0);

fn t3(s:ints) -> ints =
  let s = p(s,0,114) in let s = p(s,1,101) in let s = p(s,2,112) in let s = p(s,3,111) in let s = p(s,4,115) in let s = p(s,5,105) in
  let s = p(s,6,116) in let s = p(s,7,111) in let s = p(s,8,114) in let s = p(s,9,121) in let s = p(s,10,76) in let s = p(s,11,111) in
  let s = p(s,12,99) in let s = p(s,13,97) in let s = p(s,14,116) in let s = p(s,15,105) in let s = p(s,16,111) in let s = p(s,17,110) in
  let s = p(s,18,32) in let s = p(s,19,61) in let s = p(s,20,32) in let s = p(s,21,36) in let s = p(s,22,83) in let s = p(s,23,80) in
  let s = p(s,24,76) in let s = p(s,25,85) in let s = p(s,26,78) in let s = p(s,27,75) in let s = p(s,28,95) in let s = p(s,29,72) in
  let s = p(s,30,79) in let s = p(s,31,77) in let s = p(s,32,69) in let s = p(s,33,47) in let s = p(s,34,101) in let s = p(s,35,116) in
  let s = p(s,36,99) in let s = p(s,37,47) in let s = p(s,38,97) in let s = p(s,39,112) in let s = p(s,40,112) in let s = p(s,41,115) in
  let s = p(s,42,10) in
  run_case(s, 3, 43, 0);

fn t4(s:ints) -> ints =
  let s = p(s,0,101) in let s = p(s,1,110) in let s = p(s,2,100) in let s = p(s,3,112) in let s = p(s,4,111) in let s = p(s,5,105) in
  let s = p(s,6,110) in let s = p(s,7,116) in let s = p(s,8,32) in let s = p(s,9,61) in let s = p(s,10,32) in let s = p(s,11,36) in
  let s = p(s,12,100) in let s = p(s,13,101) in let s = p(s,14,112) in let s = p(s,15,108) in let s = p(s,16,111) in let s = p(s,17,121) in
  let s = p(s,18,109) in let s = p(s,19,101) in let s = p(s,20,110) in let s = p(s,21,116) in let s = p(s,22,83) in let s = p(s,23,101) in
  let s = p(s,24,114) in let s = p(s,25,118) in let s = p(s,26,101) in let s = p(s,27,114) in let s = p(s,28,85) in let s = p(s,29,114) in
  let s = p(s,30,105) in let s = p(s,31,36) in let s = p(s,32,47) in let s = p(s,33,115) in let s = p(s,34,101) in let s = p(s,35,114) in
  let s = p(s,36,118) in let s = p(s,37,105) in let s = p(s,38,99) in let s = p(s,39,101) in let s = p(s,40,115) in let s = p(s,41,10) in
  run_case(s, 4, 42, 0);

fn t5(s:ints) -> ints =
  let s = p(s,0,104) in let s = p(s,1,97) in let s = p(s,2,110) in let s = p(s,3,100) in let s = p(s,4,115) in let s = p(s,5,104) in
  let s = p(s,6,97) in let s = p(s,7,107) in let s = p(s,8,101) in let s = p(s,9,82) in let s = p(s,10,101) in let s = p(s,11,116) in
  let s = p(s,12,114) in let s = p(s,13,121) in let s = p(s,14,73) in let s = p(s,15,110) in let s = p(s,16,116) in let s = p(s,17,101) in
  let s = p(s,18,114) in let s = p(s,19,118) in let s = p(s,20,97) in let s = p(s,21,108) in let s = p(s,22,73) in let s = p(s,23,110) in
  let s = p(s,24,83) in let s = p(s,25,101) in let s = p(s,26,99) in let s = p(s,27,115) in let s = p(s,28,32) in let s = p(s,29,61) in
  let s = p(s,30,32) in let s = p(s,31,54) in let s = p(s,32,48) in let s = p(s,33,10) in
  run_case(s, 5, 34, 0);

fn t6(s:ints) -> ints =
  let s = p(s,0,99) in let s = p(s,1,108) in let s = p(s,2,105) in let s = p(s,3,101) in let s = p(s,4,110) in let s = p(s,5,116) in
  let s = p(s,6,78) in let s = p(s,7,97) in let s = p(s,8,109) in let s = p(s,9,101) in let s = p(s,10,32) in let s = p(s,11,61) in
  let s = p(s,12,32) in let s = p(s,13,117) in let s = p(s,14,102) in let s = p(s,15,45) in let s = p(s,16,48) in let s = p(s,17,49) in
  let s = p(s,18,10) in
  run_case(s, 6, 19, 0);

fn t7(s:ints) -> ints =
  let s = p(s,0,115) in let s = p(s,1,116) in let s = p(s,2,97) in let s = p(s,3,116) in let s = p(s,4,101) in let s = p(s,5,79) in
  let s = p(s,6,110) in let s = p(s,7,67) in let s = p(s,8,108) in let s = p(s,9,105) in let s = p(s,10,101) in let s = p(s,11,110) in
  let s = p(s,12,116) in let s = p(s,13,32) in let s = p(s,14,61) in let s = p(s,15,32) in let s = p(s,16,101) in let s = p(s,17,110) in
  let s = p(s,18,97) in let s = p(s,19,98) in let s = p(s,20,108) in let s = p(s,21,101) in let s = p(s,22,100) in let s = p(s,23,10) in
  run_case(s, 7, 24, 0);

fn t8(s:ints) -> ints =
  let s = p(s,0,99) in let s = p(s,1,114) in let s = p(s,2,111) in let s = p(s,3,115) in let s = p(s,4,115) in let s = p(s,5,83) in
  let s = p(s,6,101) in let s = p(s,7,114) in let s = p(s,8,118) in let s = p(s,9,101) in let s = p(s,10,114) in let s = p(s,11,67) in
  let s = p(s,12,104) in let s = p(s,13,101) in let s = p(s,14,99) in let s = p(s,15,107) in let s = p(s,16,115) in let s = p(s,17,117) in
  let s = p(s,18,109) in let s = p(s,19,32) in let s = p(s,20,61) in let s = p(s,21,32) in let s = p(s,22,102) in let s = p(s,23,97) in
  let s = p(s,24,108) in let s = p(s,25,115) in let s = p(s,26,101) in let s = p(s,27,10) in
  run_case(s, 8, 28, 0);

fn t9(s:ints) -> ints =
  let s = p(s,0,115) in let s = p(s,1,115) in let s = p(s,2,108) in let s = p(s,3,82) in let s = p(s,4,111) in let s = p(s,5,111) in
  let s = p(s,6,116) in let s = p(s,7,67) in let s = p(s,8,65) in let s = p(s,9,80) in let s = p(s,10,97) in let s = p(s,11,116) in
  let s = p(s,12,104) in let s = p(s,13,32) in let s = p(s,14,61) in let s = p(s,15,32) in let s = p(s,16,47) in let s = p(s,17,101) in
  let s = p(s,18,116) in let s = p(s,19,99) in let s = p(s,20,47) in let s = p(s,21,115) in let s = p(s,22,115) in let s = p(s,23,108) in
  let s = p(s,24,47) in let s = p(s,25,99) in let s = p(s,26,97) in let s = p(s,27,46) in let s = p(s,28,112) in let s = p(s,29,101) in
  let s = p(s,30,109) in let s = p(s,31,10) in
  run_case(s, 9, 32, 0);

fn t10(s:ints) -> ints =
  let s = p(s,0,115) in let s = p(s,1,115) in let s = p(s,2,108) in let s = p(s,3,86) in let s = p(s,4,101) in let s = p(s,5,114) in
  let s = p(s,6,105) in let s = p(s,7,102) in let s = p(s,8,121) in let s = p(s,9,83) in let s = p(s,10,101) in let s = p(s,11,114) in
  let s = p(s,12,118) in let s = p(s,13,101) in let s = p(s,14,114) in let s = p(s,15,67) in let s = p(s,16,101) in let s = p(s,17,114) in
  let s = p(s,18,116) in let s = p(s,19,32) in let s = p(s,20,61) in let s = p(s,21,32) in let s = p(s,22,116) in let s = p(s,23,114) in
  let s = p(s,24,117) in let s = p(s,25,101) in let s = p(s,26,10) in
  run_case(s, 10, 27, 0);

fn t11(s:ints) -> ints =
  let s = p(s,0,97) in let s = p(s,1,108) in let s = p(s,2,108) in let s = p(s,3,111) in let s = p(s,4,119) in let s = p(s,5,83) in
  let s = p(s,6,115) in let s = p(s,7,108) in let s = p(s,8,67) in let s = p(s,9,111) in let s = p(s,10,109) in let s = p(s,11,112) in
  let s = p(s,12,114) in let s = p(s,13,101) in let s = p(s,14,115) in let s = p(s,15,115) in let s = p(s,16,105) in let s = p(s,17,111) in
  let s = p(s,18,110) in let s = p(s,19,32) in let s = p(s,20,61) in let s = p(s,21,32) in let s = p(s,22,102) in let s = p(s,23,97) in
  let s = p(s,24,108) in let s = p(s,25,115) in let s = p(s,26,101) in let s = p(s,27,10) in
  run_case(s, 11, 28, 0);

fn t12(s:ints) -> ints =
  let s = p(s,0,91) in let s = p(s,1,100) in let s = p(s,2,101) in let s = p(s,3,112) in let s = p(s,4,108) in let s = p(s,5,111) in
  let s = p(s,6,121) in let s = p(s,7,109) in let s = p(s,8,101) in let s = p(s,9,110) in let s = p(s,10,116) in let s = p(s,11,45) in
  let s = p(s,12,99) in let s = p(s,13,108) in let s = p(s,14,105) in let s = p(s,15,101) in let s = p(s,16,110) in let s = p(s,17,116) in
  let s = p(s,18,93) in let s = p(s,19,10) in let s = p(s,20,100) in let s = p(s,21,105) in let s = p(s,22,115) in let s = p(s,23,97) in
  let s = p(s,24,98) in let s = p(s,25,108) in let s = p(s,26,101) in let s = p(s,27,100) in let s = p(s,28,32) in let s = p(s,29,61) in
  let s = p(s,30,32) in let s = p(s,31,102) in let s = p(s,32,97) in let s = p(s,33,108) in let s = p(s,34,115) in let s = p(s,35,101) in
  let s = p(s,36,10) in let s = p(s,37,99) in let s = p(s,38,108) in let s = p(s,39,105) in let s = p(s,40,101) in let s = p(s,41,110) in
  let s = p(s,42,116) in let s = p(s,43,78) in let s = p(s,44,97) in let s = p(s,45,109) in let s = p(s,46,101) in let s = p(s,47,32) in
  let s = p(s,48,61) in let s = p(s,49,32) in let s = p(s,50,117) in let s = p(s,51,102) in let s = p(s,52,45) in let s = p(s,53,48) in
  let s = p(s,54,49) in let s = p(s,55,10) in
  run_case(s, 12, 56, 0);

fn t13(s:ints) -> ints =
  let s = p(s,0,91) in let s = p(s,1,116) in let s = p(s,2,97) in let s = p(s,3,114) in let s = p(s,4,103) in let s = p(s,5,101) in
  let s = p(s,6,116) in let s = p(s,7,45) in let s = p(s,8,98) in let s = p(s,9,114) in let s = p(s,10,111) in let s = p(s,11,107) in
  let s = p(s,12,101) in let s = p(s,13,114) in let s = p(s,14,58) in let s = p(s,15,100) in let s = p(s,16,101) in let s = p(s,17,112) in
  let s = p(s,18,108) in let s = p(s,19,111) in let s = p(s,20,121) in let s = p(s,21,109) in let s = p(s,22,101) in let s = p(s,23,110) in
  let s = p(s,24,116) in let s = p(s,25,83) in let s = p(s,26,101) in let s = p(s,27,114) in let s = p(s,28,118) in let s = p(s,29,101) in
  let s = p(s,30,114) in let s = p(s,31,93) in let s = p(s,32,13) in let s = p(s,33,10) in let s = p(s,34,116) in let s = p(s,35,97) in
  let s = p(s,36,114) in let s = p(s,37,103) in let s = p(s,38,101) in let s = p(s,39,116) in let s = p(s,40,85) in let s = p(s,41,114) in
  let s = p(s,42,105) in let s = p(s,43,32) in let s = p(s,44,61) in let s = p(s,45,32) in let s = p(s,46,100) in let s = p(s,47,115) in
  let s = p(s,48,58) in let s = p(s,49,56) in let s = p(s,50,48) in let s = p(s,51,56) in let s = p(s,52,57) in let s = p(s,53,13) in
  let s = p(s,54,10) in
  run_case(s, 13, 55, 0);

fn t14(s:ints) -> ints =
  let s = p(s,0,35) in let s = p(s,1,32) in let s = p(s,2,104) in let s = p(s,3,97) in let s = p(s,4,115) in let s = p(s,5,104) in
  let s = p(s,6,32) in let s = p(s,7,99) in let s = p(s,8,111) in let s = p(s,9,109) in let s = p(s,10,109) in let s = p(s,11,101) in
  let s = p(s,12,110) in let s = p(s,13,116) in let s = p(s,14,10) in let s = p(s,15,100) in let s = p(s,16,105) in let s = p(s,17,115) in
  let s = p(s,18,97) in let s = p(s,19,98) in let s = p(s,20,108) in let s = p(s,21,101) in let s = p(s,22,100) in let s = p(s,23,32) in
  let s = p(s,24,61) in let s = p(s,25,32) in let s = p(s,26,102) in let s = p(s,27,97) in let s = p(s,28,108) in let s = p(s,29,115) in
  let s = p(s,30,101) in let s = p(s,31,10) in
  run_case(s, 14, 32, 0);

fn t15(s:ints) -> ints =
  let s = p(s,0,59) in let s = p(s,1,32) in let s = p(s,2,115) in let s = p(s,3,101) in let s = p(s,4,109) in let s = p(s,5,105) in
  let s = p(s,6,32) in let s = p(s,7,99) in let s = p(s,8,111) in let s = p(s,9,109) in let s = p(s,10,109) in let s = p(s,11,101) in
  let s = p(s,12,110) in let s = p(s,13,116) in let s = p(s,14,10) in let s = p(s,15,99) in let s = p(s,16,108) in let s = p(s,17,105) in
  let s = p(s,18,101) in let s = p(s,19,110) in let s = p(s,20,116) in let s = p(s,21,78) in let s = p(s,22,97) in let s = p(s,23,109) in
  let s = p(s,24,101) in let s = p(s,25,32) in let s = p(s,26,61) in let s = p(s,27,32) in let s = p(s,28,104) in let s = p(s,29,102) in
  let s = p(s,30,45) in let s = p(s,31,48) in let s = p(s,32,49) in let s = p(s,33,10) in
  run_case(s, 15, 34, 0);

fn t16(s:ints) -> ints =
  let s = p(s,0,99) in let s = p(s,1,108) in let s = p(s,2,105) in let s = p(s,3,101) in let s = p(s,4,110) in let s = p(s,5,116) in
  let s = p(s,6,78) in let s = p(s,7,97) in let s = p(s,8,109) in let s = p(s,9,101) in let s = p(s,10,32) in let s = p(s,11,61) in
  let s = p(s,12,32) in let s = p(s,13,97) in let s = p(s,14,32) in let s = p(s,15,59) in let s = p(s,16,32) in let s = p(s,17,105) in
  let s = p(s,18,110) in let s = p(s,19,108) in let s = p(s,20,105) in let s = p(s,21,110) in let s = p(s,22,101) in let s = p(s,23,10) in
  let s = p(s,24,115) in let s = p(s,25,116) in let s = p(s,26,97) in let s = p(s,27,116) in let s = p(s,28,101) in let s = p(s,29,79) in
  let s = p(s,30,110) in let s = p(s,31,67) in let s = p(s,32,108) in let s = p(s,33,105) in let s = p(s,34,101) in let s = p(s,35,110) in
  let s = p(s,36,116) in let s = p(s,37,32) in let s = p(s,38,61) in let s = p(s,39,32) in let s = p(s,40,101) in let s = p(s,41,110) in
  let s = p(s,42,97) in let s = p(s,43,98) in let s = p(s,44,108) in let s = p(s,45,101) in let s = p(s,46,100) in let s = p(s,47,10) in
  run_case(s, 16, 48, 0);

fn t17(s:ints) -> ints =
  let s = p(s,0,32) in let s = p(s,1,32) in let s = p(s,2,115) in let s = p(s,3,115) in let s = p(s,4,108) in let s = p(s,5,86) in
  let s = p(s,6,101) in let s = p(s,7,114) in let s = p(s,8,105) in let s = p(s,9,102) in let s = p(s,10,121) in let s = p(s,11,83) in
  let s = p(s,12,101) in let s = p(s,13,114) in let s = p(s,14,118) in let s = p(s,15,101) in let s = p(s,16,114) in let s = p(s,17,67) in
  let s = p(s,18,101) in let s = p(s,19,114) in let s = p(s,20,116) in let s = p(s,21,32) in let s = p(s,22,32) in let s = p(s,23,32) in
  let s = p(s,24,61) in let s = p(s,25,32) in let s = p(s,26,32) in let s = p(s,27,32) in let s = p(s,28,116) in let s = p(s,29,114) in
  let s = p(s,30,117) in let s = p(s,31,101) in let s = p(s,32,10) in
  run_case(s, 17, 33, 0);

fn t18(s:ints) -> ints =
  let s = p(s,0,100) in let s = p(s,1,105) in let s = p(s,2,115) in let s = p(s,3,97) in let s = p(s,4,98) in let s = p(s,5,108) in
  let s = p(s,6,101) in let s = p(s,7,100) in let s = p(s,8,61) in let s = p(s,9,48) in let s = p(s,10,10) in let s = p(s,11,99) in
  let s = p(s,12,108) in let s = p(s,13,105) in let s = p(s,14,101) in let s = p(s,15,110) in let s = p(s,16,116) in let s = p(s,17,78) in
  let s = p(s,18,97) in let s = p(s,19,109) in let s = p(s,20,101) in let s = p(s,21,61) in let s = p(s,22,120) in let s = p(s,23,10) in
  run_case(s, 18, 24, 0);

fn t19(s:ints) -> ints =
  let s = p(s,0,116) in let s = p(s,1,97) in let s = p(s,2,114) in let s = p(s,3,103) in let s = p(s,4,101) in let s = p(s,5,116) in
  let s = p(s,6,85) in let s = p(s,7,114) in let s = p(s,8,105) in let s = p(s,9,32) in let s = p(s,10,61) in let s = p(s,11,32) in
  let s = p(s,12,100) in let s = p(s,13,115) in let s = p(s,14,58) in let s = p(s,15,56) in let s = p(s,16,48) in let s = p(s,17,56) in
  let s = p(s,18,57) in
  run_case(s, 19, 19, 0);

fn t20(s:ints) -> ints =
  let s = p(s,0,91) in let s = p(s,1,100) in let s = p(s,2,101) in let s = p(s,3,112) in let s = p(s,4,108) in let s = p(s,5,111) in
  let s = p(s,6,121) in let s = p(s,7,109) in let s = p(s,8,101) in let s = p(s,9,110) in let s = p(s,10,116) in let s = p(s,11,45) in
  let s = p(s,12,99) in let s = p(s,13,108) in let s = p(s,14,105) in let s = p(s,15,101) in let s = p(s,16,110) in let s = p(s,17,116) in
  let s = p(s,18,93) in let s = p(s,19,10) in let s = p(s,20,115) in let s = p(s,21,115) in let s = p(s,22,108) in let s = p(s,23,86) in
  let s = p(s,24,101) in let s = p(s,25,114) in let s = p(s,26,105) in let s = p(s,27,102) in let s = p(s,28,121) in let s = p(s,29,83) in
  let s = p(s,30,101) in let s = p(s,31,114) in let s = p(s,32,118) in let s = p(s,33,101) in let s = p(s,34,114) in let s = p(s,35,67) in
  let s = p(s,36,101) in let s = p(s,37,114) in let s = p(s,38,116) in let s = p(s,39,32) in let s = p(s,40,61) in let s = p(s,41,32) in
  let s = p(s,42,116) in let s = p(s,43,114) in let s = p(s,44,117) in let s = p(s,45,101) in let s = p(s,46,10) in let s = p(s,47,97) in
  let s = p(s,48,108) in let s = p(s,49,108) in let s = p(s,50,111) in let s = p(s,51,119) in let s = p(s,52,83) in let s = p(s,53,115) in
  let s = p(s,54,108) in let s = p(s,55,67) in let s = p(s,56,111) in let s = p(s,57,109) in let s = p(s,58,112) in let s = p(s,59,114) in
  let s = p(s,60,101) in let s = p(s,61,115) in let s = p(s,62,115) in let s = p(s,63,105) in let s = p(s,64,111) in let s = p(s,65,110) in
  let s = p(s,66,32) in let s = p(s,67,61) in let s = p(s,68,32) in let s = p(s,69,48) in let s = p(s,70,10) in
  run_case(s, 20, 71, 0);

fn t21(s:ints) -> ints =
  let s = p(s,0,91) in let s = p(s,1,97) in let s = p(s,2,93) in let s = p(s,3,13) in let s = p(s,4,10) in let s = p(s,5,100) in
  let s = p(s,6,105) in let s = p(s,7,115) in let s = p(s,8,97) in let s = p(s,9,98) in let s = p(s,10,108) in let s = p(s,11,101) in
  let s = p(s,12,100) in let s = p(s,13,61) in let s = p(s,14,48) in let s = p(s,15,13) in let s = p(s,16,10) in let s = p(s,17,112) in
  let s = p(s,18,104) in let s = p(s,19,111) in let s = p(s,20,110) in let s = p(s,21,101) in let s = p(s,22,72) in let s = p(s,23,111) in
  let s = p(s,24,109) in let s = p(s,25,101) in let s = p(s,26,73) in let s = p(s,27,110) in let s = p(s,28,116) in let s = p(s,29,101) in
  let s = p(s,30,114) in let s = p(s,31,118) in let s = p(s,32,97) in let s = p(s,33,108) in let s = p(s,34,73) in let s = p(s,35,110) in
  let s = p(s,36,83) in let s = p(s,37,101) in let s = p(s,38,99) in let s = p(s,39,115) in let s = p(s,40,61) in let s = p(s,41,54) in
  let s = p(s,42,48) in let s = p(s,43,13) in let s = p(s,44,10) in let s = p(s,45,116) in let s = p(s,46,97) in let s = p(s,47,114) in
  let s = p(s,48,103) in let s = p(s,49,101) in let s = p(s,50,116) in let s = p(s,51,85) in let s = p(s,52,114) in let s = p(s,53,105) in
  let s = p(s,54,61) in let s = p(s,55,117) in let s = p(s,56,13) in let s = p(s,57,10) in let s = p(s,58,114) in let s = p(s,59,101) in
  let s = p(s,60,112) in let s = p(s,61,111) in let s = p(s,62,115) in let s = p(s,63,105) in let s = p(s,64,116) in let s = p(s,65,111) in
  let s = p(s,66,114) in let s = p(s,67,121) in let s = p(s,68,76) in let s = p(s,69,111) in let s = p(s,70,99) in let s = p(s,71,97) in
  let s = p(s,72,116) in let s = p(s,73,105) in let s = p(s,74,111) in let s = p(s,75,110) in let s = p(s,76,61) in let s = p(s,77,114) in
  let s = p(s,78,13) in let s = p(s,79,10) in let s = p(s,80,101) in let s = p(s,81,110) in let s = p(s,82,100) in let s = p(s,83,112) in
  let s = p(s,84,111) in let s = p(s,85,105) in let s = p(s,86,110) in let s = p(s,87,116) in let s = p(s,88,61) in let s = p(s,89,101) in
  let s = p(s,90,13) in let s = p(s,91,10) in let s = p(s,92,104) in let s = p(s,93,97) in let s = p(s,94,110) in let s = p(s,95,100) in
  let s = p(s,96,115) in let s = p(s,97,104) in let s = p(s,98,97) in let s = p(s,99,107) in let s = p(s,100,101) in let s = p(s,101,82) in
  let s = p(s,102,101) in let s = p(s,103,116) in let s = p(s,104,114) in let s = p(s,105,121) in let s = p(s,106,73) in let s = p(s,107,110) in
  let s = p(s,108,116) in let s = p(s,109,101) in let s = p(s,110,114) in let s = p(s,111,118) in let s = p(s,112,97) in let s = p(s,113,108) in
  let s = p(s,114,73) in let s = p(s,115,110) in let s = p(s,116,83) in let s = p(s,117,101) in let s = p(s,118,99) in let s = p(s,119,115) in
  let s = p(s,120,61) in let s = p(s,121,51) in let s = p(s,122,48) in let s = p(s,123,13) in let s = p(s,124,10) in
  run_case(s, 21, 125, 0);

fn t22(s:ints) -> ints =
  let s = p(s,0,91) in let s = p(s,1,98) in let s = p(s,2,93) in let s = p(s,3,13) in let s = p(s,4,10) in let s = p(s,5,99) in
  let s = p(s,6,108) in let s = p(s,7,105) in let s = p(s,8,101) in let s = p(s,9,110) in let s = p(s,10,116) in let s = p(s,11,78) in
  let s = p(s,12,97) in let s = p(s,13,109) in let s = p(s,14,101) in let s = p(s,15,61) in let s = p(s,16,99) in let s = p(s,17,13) in
  let s = p(s,18,10) in let s = p(s,19,115) in let s = p(s,20,116) in let s = p(s,21,97) in let s = p(s,22,116) in let s = p(s,23,101) in
  let s = p(s,24,79) in let s = p(s,25,110) in let s = p(s,26,67) in let s = p(s,27,108) in let s = p(s,28,105) in let s = p(s,29,101) in
  let s = p(s,30,110) in let s = p(s,31,116) in let s = p(s,32,61) in let s = p(s,33,101) in let s = p(s,34,110) in let s = p(s,35,97) in
  let s = p(s,36,98) in let s = p(s,37,108) in let s = p(s,38,101) in let s = p(s,39,100) in let s = p(s,40,13) in let s = p(s,41,10) in
  let s = p(s,42,99) in let s = p(s,43,114) in let s = p(s,44,111) in let s = p(s,45,115) in let s = p(s,46,115) in let s = p(s,47,83) in
  let s = p(s,48,101) in let s = p(s,49,114) in let s = p(s,50,118) in let s = p(s,51,101) in let s = p(s,52,114) in let s = p(s,53,67) in
  let s = p(s,54,104) in let s = p(s,55,101) in let s = p(s,56,99) in let s = p(s,57,107) in let s = p(s,58,115) in let s = p(s,59,117) in
  let s = p(s,60,109) in let s = p(s,61,61) in let s = p(s,62,48) in let s = p(s,63,13) in let s = p(s,64,10) in let s = p(s,65,115) in
  let s = p(s,66,115) in let s = p(s,67,108) in let s = p(s,68,82) in let s = p(s,69,111) in let s = p(s,70,111) in let s = p(s,71,116) in
  let s = p(s,72,67) in let s = p(s,73,65) in let s = p(s,74,80) in let s = p(s,75,97) in let s = p(s,76,116) in let s = p(s,77,104) in
  let s = p(s,78,61) in let s = p(s,79,47) in let s = p(s,80,99) in let s = p(s,81,97) in let s = p(s,82,13) in let s = p(s,83,10) in
  let s = p(s,84,115) in let s = p(s,85,115) in let s = p(s,86,108) in let s = p(s,87,86) in let s = p(s,88,101) in let s = p(s,89,114) in
  let s = p(s,90,105) in let s = p(s,91,102) in let s = p(s,92,121) in let s = p(s,93,83) in let s = p(s,94,101) in let s = p(s,95,114) in
  let s = p(s,96,118) in let s = p(s,97,101) in let s = p(s,98,114) in let s = p(s,99,67) in let s = p(s,100,101) in let s = p(s,101,114) in
  let s = p(s,102,116) in let s = p(s,103,61) in let s = p(s,104,49) in let s = p(s,105,13) in let s = p(s,106,10) in let s = p(s,107,97) in
  let s = p(s,108,108) in let s = p(s,109,108) in let s = p(s,110,111) in let s = p(s,111,119) in let s = p(s,112,83) in let s = p(s,113,115) in
  let s = p(s,114,108) in let s = p(s,115,67) in let s = p(s,116,111) in let s = p(s,117,109) in let s = p(s,118,112) in let s = p(s,119,114) in
  let s = p(s,120,101) in let s = p(s,121,115) in let s = p(s,122,115) in let s = p(s,123,105) in let s = p(s,124,111) in let s = p(s,125,110) in
  let s = p(s,126,61) in let s = p(s,127,48) in let s = p(s,128,13) in let s = p(s,129,10) in
  run_case(s, 22, 130, 0);

fn t23(s:ints) -> ints =
  let s = p(s,0,68) in let s = p(s,1,73) in let s = p(s,2,83) in let s = p(s,3,65) in let s = p(s,4,66) in let s = p(s,5,76) in
  let s = p(s,6,69) in let s = p(s,7,68) in let s = p(s,8,32) in let s = p(s,9,61) in let s = p(s,10,32) in let s = p(s,11,102) in
  let s = p(s,12,97) in let s = p(s,13,108) in let s = p(s,14,115) in let s = p(s,15,101) in let s = p(s,16,10) in
  run_case(s, 23, 17, 5);

fn t24(s:ints) -> ints =
  let s = p(s,0,117) in let s = p(s,1,110) in let s = p(s,2,107) in let s = p(s,3,110) in let s = p(s,4,111) in let s = p(s,5,119) in
  let s = p(s,6,110) in let s = p(s,7,75) in let s = p(s,8,101) in let s = p(s,9,121) in let s = p(s,10,32) in let s = p(s,11,61) in
  let s = p(s,12,32) in let s = p(s,13,49) in let s = p(s,14,10) in
  run_case(s, 24, 15, 5);

fn t25(s:ints) -> ints =
  let s = p(s,0,99) in let s = p(s,1,108) in let s = p(s,2,105) in let s = p(s,3,101) in let s = p(s,4,110) in let s = p(s,5,116) in
  let s = p(s,6,78) in let s = p(s,7,97) in let s = p(s,8,109) in let s = p(s,9,101) in let s = p(s,10,69) in let s = p(s,11,120) in
  let s = p(s,12,116) in let s = p(s,13,114) in let s = p(s,14,97) in let s = p(s,15,32) in let s = p(s,16,61) in let s = p(s,17,32) in
  let s = p(s,18,120) in let s = p(s,19,10) in
  run_case(s, 25, 20, 5);

fn t26(s:ints) -> ints =
  let s = p(s,0,99) in let s = p(s,1,108) in let s = p(s,2,105) in let s = p(s,3,32) in let s = p(s,4,61) in let s = p(s,5,32) in
  let s = p(s,6,120) in let s = p(s,7,10) in
  run_case(s, 26, 8, 5);

fn t27(s:ints) -> ints =
  let s = p(s,0,100) in let s = p(s,1,105) in let s = p(s,2,115) in let s = p(s,3,97) in let s = p(s,4,98) in let s = p(s,5,108) in
  let s = p(s,6,101) in let s = p(s,7,100) in let s = p(s,8,32) in let s = p(s,9,61) in let s = p(s,10,32) in let s = p(s,11,48) in
  let s = p(s,12,10) in let s = p(s,13,100) in let s = p(s,14,105) in let s = p(s,15,115) in let s = p(s,16,97) in let s = p(s,17,98) in
  let s = p(s,18,108) in let s = p(s,19,101) in let s = p(s,20,100) in let s = p(s,21,32) in let s = p(s,22,61) in let s = p(s,23,32) in
  let s = p(s,24,49) in let s = p(s,25,10) in
  run_case(s, 27, 26, 6);

fn t28(s:ints) -> ints =
  let s = p(s,0,99) in let s = p(s,1,108) in let s = p(s,2,105) in let s = p(s,3,101) in let s = p(s,4,110) in let s = p(s,5,116) in
  let s = p(s,6,78) in let s = p(s,7,97) in let s = p(s,8,109) in let s = p(s,9,101) in let s = p(s,10,32) in let s = p(s,11,61) in
  let s = p(s,12,32) in let s = p(s,13,97) in let s = p(s,14,10) in let s = p(s,15,116) in let s = p(s,16,97) in let s = p(s,17,114) in
  let s = p(s,18,103) in let s = p(s,19,101) in let s = p(s,20,116) in let s = p(s,21,85) in let s = p(s,22,114) in let s = p(s,23,105) in
  let s = p(s,24,32) in let s = p(s,25,61) in let s = p(s,26,32) in let s = p(s,27,117) in let s = p(s,28,10) in let s = p(s,29,99) in
  let s = p(s,30,108) in let s = p(s,31,105) in let s = p(s,32,101) in let s = p(s,33,110) in let s = p(s,34,116) in let s = p(s,35,78) in
  let s = p(s,36,97) in let s = p(s,37,109) in let s = p(s,38,101) in let s = p(s,39,32) in let s = p(s,40,61) in let s = p(s,41,32) in
  let s = p(s,42,98) in let s = p(s,43,10) in
  run_case(s, 28, 44, 6);

fn t29(s:ints) -> ints =
  let s = p(s,0,115) in let s = p(s,1,116) in let s = p(s,2,97) in let s = p(s,3,116) in let s = p(s,4,101) in let s = p(s,5,79) in
  let s = p(s,6,110) in let s = p(s,7,67) in let s = p(s,8,108) in let s = p(s,9,105) in let s = p(s,10,101) in let s = p(s,11,110) in
  let s = p(s,12,116) in let s = p(s,13,32) in let s = p(s,14,61) in let s = p(s,15,32) in let s = p(s,16,97) in let s = p(s,17,10) in
  let s = p(s,18,115) in let s = p(s,19,116) in let s = p(s,20,97) in let s = p(s,21,116) in let s = p(s,22,101) in let s = p(s,23,79) in
  let s = p(s,24,110) in let s = p(s,25,67) in let s = p(s,26,108) in let s = p(s,27,105) in let s = p(s,28,101) in let s = p(s,29,110) in
  let s = p(s,30,116) in let s = p(s,31,32) in let s = p(s,32,61) in let s = p(s,33,32) in let s = p(s,34,98) in let s = p(s,35,10) in
  run_case(s, 29, 36, 6);

fn t30(s:ints) -> ints =
  let s = p(s,0,115) in let s = p(s,1,115) in let s = p(s,2,108) in let s = p(s,3,86) in let s = p(s,4,101) in let s = p(s,5,114) in
  let s = p(s,6,105) in let s = p(s,7,102) in let s = p(s,8,121) in let s = p(s,9,83) in let s = p(s,10,101) in let s = p(s,11,114) in
  let s = p(s,12,118) in let s = p(s,13,101) in let s = p(s,14,114) in let s = p(s,15,67) in let s = p(s,16,101) in let s = p(s,17,114) in
  let s = p(s,18,116) in let s = p(s,19,32) in let s = p(s,20,61) in let s = p(s,21,32) in let s = p(s,22,49) in let s = p(s,23,13) in
  let s = p(s,24,10) in let s = p(s,25,100) in let s = p(s,26,105) in let s = p(s,27,115) in let s = p(s,28,97) in let s = p(s,29,98) in
  let s = p(s,30,108) in let s = p(s,31,101) in let s = p(s,32,100) in let s = p(s,33,32) in let s = p(s,34,61) in let s = p(s,35,32) in
  let s = p(s,36,48) in let s = p(s,37,13) in let s = p(s,38,10) in let s = p(s,39,115) in let s = p(s,40,115) in let s = p(s,41,108) in
  let s = p(s,42,86) in let s = p(s,43,101) in let s = p(s,44,114) in let s = p(s,45,105) in let s = p(s,46,102) in let s = p(s,47,121) in
  let s = p(s,48,83) in let s = p(s,49,101) in let s = p(s,50,114) in let s = p(s,51,118) in let s = p(s,52,101) in let s = p(s,53,114) in
  let s = p(s,54,67) in let s = p(s,55,101) in let s = p(s,56,114) in let s = p(s,57,116) in let s = p(s,58,32) in let s = p(s,59,61) in
  let s = p(s,60,32) in let s = p(s,61,48) in let s = p(s,62,13) in let s = p(s,63,10) in
  run_case(s, 30, 64, 6);

fn t31(s:ints) -> ints =
  let s = p(s,0,101) in let s = p(s,1,110) in let s = p(s,2,100) in let s = p(s,3,112) in let s = p(s,4,111) in let s = p(s,5,105) in
  let s = p(s,6,110) in let s = p(s,7,116) in let s = p(s,8,32) in let s = p(s,9,61) in let s = p(s,10,32) in let s = p(s,11,97) in
  let s = p(s,12,10) in let s = p(s,13,101) in let s = p(s,14,110) in let s = p(s,15,100) in let s = p(s,16,112) in let s = p(s,17,111) in
  let s = p(s,18,105) in let s = p(s,19,110) in let s = p(s,20,116) in let s = p(s,21,32) in let s = p(s,22,61) in let s = p(s,23,32) in
  let s = p(s,24,98) in let s = p(s,25,10) in
  run_case(s, 31, 26, 6);

fn t32(s:ints) -> ints =
  let s = p(s,0,9) in let s = p(s,1,100) in let s = p(s,2,105) in let s = p(s,3,115) in let s = p(s,4,97) in let s = p(s,5,98) in
  let s = p(s,6,108) in let s = p(s,7,101) in let s = p(s,8,100) in let s = p(s,9,32) in let s = p(s,10,61) in let s = p(s,11,32) in
  let s = p(s,12,48) in let s = p(s,13,10) in
  run_case(s, 32, 14, 2);

fn t33(s:ints) -> ints =
  let s = p(s,0,100) in let s = p(s,1,105) in let s = p(s,2,115) in let s = p(s,3,97) in let s = p(s,4,98) in let s = p(s,5,108) in
  let s = p(s,6,101) in let s = p(s,7,100) in let s = p(s,8,32) in let s = p(s,9,61) in let s = p(s,10,9) in let s = p(s,11,48) in
  let s = p(s,12,10) in
  run_case(s, 33, 13, 2);

fn t34(s:ints) -> ints =
  let s = p(s,0,100) in let s = p(s,1,105) in let s = p(s,2,115) in let s = p(s,3,97) in let s = p(s,4,98) in let s = p(s,5,108) in
  let s = p(s,6,101) in let s = p(s,7,100) in let s = p(s,8,32) in let s = p(s,9,61) in let s = p(s,10,32) in let s = p(s,11,48) in
  let s = p(s,12,1) in let s = p(s,13,10) in
  run_case(s, 34, 14, 1);

fn t35(s:ints) -> ints =
  let s = p(s,0,100) in let s = p(s,1,105) in let s = p(s,2,115) in let s = p(s,3,97) in let s = p(s,4,98) in let s = p(s,5,108) in
  let s = p(s,6,101) in let s = p(s,7,100) in let s = p(s,8,32) in let s = p(s,9,61) in let s = p(s,10,32) in let s = p(s,11,7) in
  let s = p(s,12,48) in let s = p(s,13,10) in
  run_case(s, 35, 14, 1);

fn t36(s:ints) -> ints =
  let s = p(s,0,99) in let s = p(s,1,108) in let s = p(s,2,105) in let s = p(s,3,101) in let s = p(s,4,110) in let s = p(s,5,116) in
  let s = p(s,6,78) in let s = p(s,7,97) in let s = p(s,8,109) in let s = p(s,9,101) in let s = p(s,10,32) in let s = p(s,11,61) in
  let s = p(s,12,32) in let s = p(s,13,27) in let s = p(s,14,120) in let s = p(s,15,10) in
  run_case(s, 36, 16, 1);

fn t37(s:ints) -> ints =
  let s = p(s,0,116) in let s = p(s,1,97) in let s = p(s,2,114) in let s = p(s,3,103) in let s = p(s,4,101) in let s = p(s,5,116) in
  let s = p(s,6,85) in let s = p(s,7,114) in let s = p(s,8,105) in let s = p(s,9,32) in let s = p(s,10,61) in let s = p(s,11,32) in
  let s = p(s,12,97) in let s = p(s,13,127) in let s = p(s,14,10) in
  run_case(s, 37, 15, 1);

fn t38(s:ints) -> ints =
  let s = p(s,0,100) in let s = p(s,1,105) in let s = p(s,2,115) in let s = p(s,3,97) in let s = p(s,4,98) in let s = p(s,5,108) in
  let s = p(s,6,101) in let s = p(s,7,100) in let s = p(s,8,32) in let s = p(s,9,61) in let s = p(s,10,32) in let s = p(s,11,48) in
  let s = p(s,12,13) in let s = p(s,13,99) in let s = p(s,14,108) in let s = p(s,15,105) in let s = p(s,16,101) in let s = p(s,17,110) in
  let s = p(s,18,116) in let s = p(s,19,78) in let s = p(s,20,97) in let s = p(s,21,109) in let s = p(s,22,101) in let s = p(s,23,32) in
  let s = p(s,24,61) in let s = p(s,25,32) in let s = p(s,26,120) in let s = p(s,27,10) in
  run_case(s, 38, 28, 7);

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
  let s = p(s,12,108) in let s = p(s,13,121) in let s = p(s,14,10) in let s = p(s,15,91) in let s = p(s,16,100) in let s = p(s,17,101) in
  let s = p(s,18,112) in let s = p(s,19,108) in let s = p(s,20,111) in let s = p(s,21,121) in let s = p(s,22,109) in let s = p(s,23,101) in
  let s = p(s,24,110) in let s = p(s,25,116) in let s = p(s,26,45) in let s = p(s,27,99) in let s = p(s,28,108) in let s = p(s,29,105) in
  let s = p(s,30,101) in let s = p(s,31,110) in let s = p(s,32,116) in let s = p(s,33,93) in let s = p(s,34,10) in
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
  wr(s, 7, 1397769283);

fn main(s:ints) -> ints =
  finish_main(iterate(sum_pass_step, 44, wr(run_all_d(run_all_c(run_all_b(run_all_a(s)))), 1, 0), 0));
