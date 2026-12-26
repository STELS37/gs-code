// splunk_web_conf_hdr_pure_gs_gate.gs
// Pure-GS zero-libc ELF64 validator for Splunk web.conf UI/TLS configuration headers.
// Allowlisted keys (12):
//  1  httpport                     (bit 1)
//  2  enableSplunkWebSSL           (bit 2)
//  3  privKeyPath                  (bit 4)
//  4  serverCert                   (bit 8)
//  5  sslVersions                  (bit 16)
//  6  cipherSuite                  (bit 32)
//  7  ecdhCurves                   (bit 64)
//  8  mgmtHostPort                 (bit 128)
//  9  root_endpoint                (bit 256)
// 10  login_content                (bit 512)
// 11  x_frame_options_sameorigin   (bit 1024)
// 12  enable_insecure_login        (bit 2048)
// Magic header: 0x53505742 ("SPWB" = 1397774146)

fn rd(s:ints, i:int) -> int = ints_get(s, i, 0);
fn wr(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn is_key_char(c:int) -> int =
  ((c >= 97) && (c <= 122)) ? 1 :
  ((c >= 65) && (c <= 90)) ? 1 :
  ((c >= 48) && (c <= 57)) ? 1 :
  (c == 95) ? 1 : (c == 45) ? 1 : 0;

fn kb(s:ints, j:int) -> int = rd(s, 216 + j);

fn is_k1(s:ints, l:int) -> int =
  (l != 8) ? 0 : ((kb(s,0)==104)&&(kb(s,1)==116)&&(kb(s,2)==116)&&(kb(s,3)==112)&&(kb(s,4)==112)&&(kb(s,5)==111)&&(kb(s,6)==114)&&(kb(s,7)==116)) ? 1 : 0;

fn is_k2(s:ints, l:int) -> int =
  (l != 18) ? 0 : ((kb(s,0)==101)&&(kb(s,1)==110)&&(kb(s,2)==97)&&(kb(s,3)==98)&&(kb(s,4)==108)&&(kb(s,5)==101)&&(kb(s,6)==83)&&(kb(s,7)==112)&&(kb(s,8)==108)&&(kb(s,9)==117)&&(kb(s,10)==110)&&(kb(s,11)==107)&&(kb(s,12)==87)&&(kb(s,13)==101)&&(kb(s,14)==98)&&(kb(s,15)==83)&&(kb(s,16)==83)&&(kb(s,17)==76)) ? 1 : 0;

fn is_k3(s:ints, l:int) -> int =
  (l != 11) ? 0 : ((kb(s,0)==112)&&(kb(s,1)==114)&&(kb(s,2)==105)&&(kb(s,3)==118)&&(kb(s,4)==75)&&(kb(s,5)==101)&&(kb(s,6)==121)&&(kb(s,7)==80)&&(kb(s,8)==97)&&(kb(s,9)==116)&&(kb(s,10)==104)) ? 1 : 0;

fn is_k4(s:ints, l:int) -> int =
  (l != 10) ? 0 : ((kb(s,0)==115)&&(kb(s,1)==101)&&(kb(s,2)==114)&&(kb(s,3)==118)&&(kb(s,4)==101)&&(kb(s,5)==114)&&(kb(s,6)==67)&&(kb(s,7)==101)&&(kb(s,8)==114)&&(kb(s,9)==116)) ? 1 : 0;

fn is_k5(s:ints, l:int) -> int =
  (l != 11) ? 0 : ((kb(s,0)==115)&&(kb(s,1)==115)&&(kb(s,2)==108)&&(kb(s,3)==86)&&(kb(s,4)==101)&&(kb(s,5)==114)&&(kb(s,6)==115)&&(kb(s,7)==105)&&(kb(s,8)==111)&&(kb(s,9)==110)&&(kb(s,10)==115)) ? 1 : 0;

fn is_k6(s:ints, l:int) -> int =
  (l != 11) ? 0 : ((kb(s,0)==99)&&(kb(s,1)==105)&&(kb(s,2)==112)&&(kb(s,3)==104)&&(kb(s,4)==101)&&(kb(s,5)==114)&&(kb(s,6)==83)&&(kb(s,7)==117)&&(kb(s,8)==105)&&(kb(s,9)==116)&&(kb(s,10)==101)) ? 1 : 0;

fn is_k7(s:ints, l:int) -> int =
  (l != 10) ? 0 : ((kb(s,0)==101)&&(kb(s,1)==99)&&(kb(s,2)==100)&&(kb(s,3)==104)&&(kb(s,4)==67)&&(kb(s,5)==117)&&(kb(s,6)==114)&&(kb(s,7)==118)&&(kb(s,8)==101)&&(kb(s,9)==115)) ? 1 : 0;

fn is_k8(s:ints, l:int) -> int =
  (l != 12) ? 0 : ((kb(s,0)==109)&&(kb(s,1)==103)&&(kb(s,2)==109)&&(kb(s,3)==116)&&(kb(s,4)==72)&&(kb(s,5)==111)&&(kb(s,6)==115)&&(kb(s,7)==116)&&(kb(s,8)==80)&&(kb(s,9)==111)&&(kb(s,10)==114)&&(kb(s,11)==116)) ? 1 : 0;

fn is_k9(s:ints, l:int) -> int =
  (l != 13) ? 0 : ((kb(s,0)==114)&&(kb(s,1)==111)&&(kb(s,2)==111)&&(kb(s,3)==116)&&(kb(s,4)==95)&&(kb(s,5)==101)&&(kb(s,6)==110)&&(kb(s,7)==100)&&(kb(s,8)==112)&&(kb(s,9)==111)&&(kb(s,10)==105)&&(kb(s,11)==110)&&(kb(s,12)==116)) ? 1 : 0;

fn is_k10(s:ints, l:int) -> int =
  (l != 13) ? 0 : ((kb(s,0)==108)&&(kb(s,1)==111)&&(kb(s,2)==103)&&(kb(s,3)==105)&&(kb(s,4)==110)&&(kb(s,5)==95)&&(kb(s,6)==99)&&(kb(s,7)==111)&&(kb(s,8)==110)&&(kb(s,9)==116)&&(kb(s,10)==101)&&(kb(s,11)==110)&&(kb(s,12)==116)) ? 1 : 0;

fn is_k11(s:ints, l:int) -> int =
  (l != 26) ? 0 : ((kb(s,0)==120)&&(kb(s,1)==95)&&(kb(s,2)==102)&&(kb(s,3)==114)&&(kb(s,4)==97)&&(kb(s,5)==109)&&(kb(s,6)==101)&&(kb(s,7)==95)&&(kb(s,8)==111)&&(kb(s,9)==112)&&(kb(s,10)==116)&&(kb(s,11)==105)&&(kb(s,12)==111)&&(kb(s,13)==110)&&(kb(s,14)==115)&&(kb(s,15)==95)&&(kb(s,16)==115)&&(kb(s,17)==97)&&(kb(s,18)==109)&&(kb(s,19)==101)&&(kb(s,20)==111)&&(kb(s,21)==114)&&(kb(s,22)==105)&&(kb(s,23)==103)&&(kb(s,24)==105)&&(kb(s,25)==110)) ? 1 : 0;

fn is_k12(s:ints, l:int) -> int =
  (l != 21) ? 0 : ((kb(s,0)==101)&&(kb(s,1)==110)&&(kb(s,2)==97)&&(kb(s,3)==98)&&(kb(s,4)==108)&&(kb(s,5)==101)&&(kb(s,6)==95)&&(kb(s,7)==105)&&(kb(s,8)==110)&&(kb(s,9)==115)&&(kb(s,10)==101)&&(kb(s,11)==99)&&(kb(s,12)==117)&&(kb(s,13)==114)&&(kb(s,14)==101)&&(kb(s,15)==95)&&(kb(s,16)==108)&&(kb(s,17)==111)&&(kb(s,18)==103)&&(kb(s,19)==105)&&(kb(s,20)==110)) ? 1 : 0;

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
  let s = p(s,0,104) in let s = p(s,1,116) in let s = p(s,2,116) in let s = p(s,3,112) in let s = p(s,4,112) in let s = p(s,5,111) in
  let s = p(s,6,114) in let s = p(s,7,116) in let s = p(s,8,32) in let s = p(s,9,61) in let s = p(s,10,32) in let s = p(s,11,56) in
  let s = p(s,12,48) in let s = p(s,13,48) in let s = p(s,14,48) in let s = p(s,15,10) in
  run_case(s, 0, 16, 0);

fn t1(s:ints) -> ints =
  let s = p(s,0,101) in let s = p(s,1,110) in let s = p(s,2,97) in let s = p(s,3,98) in let s = p(s,4,108) in let s = p(s,5,101) in
  let s = p(s,6,83) in let s = p(s,7,112) in let s = p(s,8,108) in let s = p(s,9,117) in let s = p(s,10,110) in let s = p(s,11,107) in
  let s = p(s,12,87) in let s = p(s,13,101) in let s = p(s,14,98) in let s = p(s,15,83) in let s = p(s,16,83) in let s = p(s,17,76) in
  let s = p(s,18,32) in let s = p(s,19,61) in let s = p(s,20,32) in let s = p(s,21,116) in let s = p(s,22,114) in let s = p(s,23,117) in
  let s = p(s,24,101) in let s = p(s,25,10) in
  run_case(s, 1, 26, 0);

fn t2(s:ints) -> ints =
  let s = p(s,0,112) in let s = p(s,1,114) in let s = p(s,2,105) in let s = p(s,3,118) in let s = p(s,4,75) in let s = p(s,5,101) in
  let s = p(s,6,121) in let s = p(s,7,80) in let s = p(s,8,97) in let s = p(s,9,116) in let s = p(s,10,104) in let s = p(s,11,32) in
  let s = p(s,12,61) in let s = p(s,13,32) in let s = p(s,14,47) in let s = p(s,15,101) in let s = p(s,16,116) in let s = p(s,17,99) in
  let s = p(s,18,47) in let s = p(s,19,115) in let s = p(s,20,115) in let s = p(s,21,108) in let s = p(s,22,47) in let s = p(s,23,112) in
  let s = p(s,24,114) in let s = p(s,25,105) in let s = p(s,26,118) in let s = p(s,27,107) in let s = p(s,28,101) in let s = p(s,29,121) in
  let s = p(s,30,46) in let s = p(s,31,112) in let s = p(s,32,101) in let s = p(s,33,109) in let s = p(s,34,10) in
  run_case(s, 2, 35, 0);

fn t3(s:ints) -> ints =
  let s = p(s,0,115) in let s = p(s,1,101) in let s = p(s,2,114) in let s = p(s,3,118) in let s = p(s,4,101) in let s = p(s,5,114) in
  let s = p(s,6,67) in let s = p(s,7,101) in let s = p(s,8,114) in let s = p(s,9,116) in let s = p(s,10,32) in let s = p(s,11,61) in
  let s = p(s,12,32) in let s = p(s,13,47) in let s = p(s,14,101) in let s = p(s,15,116) in let s = p(s,16,99) in let s = p(s,17,47) in
  let s = p(s,18,115) in let s = p(s,19,115) in let s = p(s,20,108) in let s = p(s,21,47) in let s = p(s,22,99) in let s = p(s,23,101) in
  let s = p(s,24,114) in let s = p(s,25,116) in let s = p(s,26,46) in let s = p(s,27,112) in let s = p(s,28,101) in let s = p(s,29,109) in
  let s = p(s,30,10) in
  run_case(s, 3, 31, 0);

fn t4(s:ints) -> ints =
  let s = p(s,0,115) in let s = p(s,1,115) in let s = p(s,2,108) in let s = p(s,3,86) in let s = p(s,4,101) in let s = p(s,5,114) in
  let s = p(s,6,115) in let s = p(s,7,105) in let s = p(s,8,111) in let s = p(s,9,110) in let s = p(s,10,115) in let s = p(s,11,32) in
  let s = p(s,12,61) in let s = p(s,13,32) in let s = p(s,14,116) in let s = p(s,15,108) in let s = p(s,16,115) in let s = p(s,17,49) in
  let s = p(s,18,46) in let s = p(s,19,50) in let s = p(s,20,44) in let s = p(s,21,32) in let s = p(s,22,116) in let s = p(s,23,108) in
  let s = p(s,24,115) in let s = p(s,25,49) in let s = p(s,26,46) in let s = p(s,27,51) in let s = p(s,28,10) in
  run_case(s, 4, 29, 0);

fn t5(s:ints) -> ints =
  let s = p(s,0,99) in let s = p(s,1,105) in let s = p(s,2,112) in let s = p(s,3,104) in let s = p(s,4,101) in let s = p(s,5,114) in
  let s = p(s,6,83) in let s = p(s,7,117) in let s = p(s,8,105) in let s = p(s,9,116) in let s = p(s,10,101) in let s = p(s,11,32) in
  let s = p(s,12,61) in let s = p(s,13,32) in let s = p(s,14,69) in let s = p(s,15,67) in let s = p(s,16,68) in let s = p(s,17,72) in
  let s = p(s,18,69) in let s = p(s,19,45) in let s = p(s,20,69) in let s = p(s,21,67) in let s = p(s,22,68) in let s = p(s,23,83) in
  let s = p(s,24,65) in let s = p(s,25,45) in let s = p(s,26,65) in let s = p(s,27,69) in let s = p(s,28,83) in let s = p(s,29,50) in
  let s = p(s,30,53) in let s = p(s,31,54) in let s = p(s,32,45) in let s = p(s,33,71) in let s = p(s,34,67) in let s = p(s,35,77) in
  let s = p(s,36,45) in let s = p(s,37,83) in let s = p(s,38,72) in let s = p(s,39,65) in let s = p(s,40,51) in let s = p(s,41,56) in
  let s = p(s,42,52) in let s = p(s,43,10) in
  run_case(s, 5, 44, 0);

fn t6(s:ints) -> ints =
  let s = p(s,0,101) in let s = p(s,1,99) in let s = p(s,2,100) in let s = p(s,3,104) in let s = p(s,4,67) in let s = p(s,5,117) in
  let s = p(s,6,114) in let s = p(s,7,118) in let s = p(s,8,101) in let s = p(s,9,115) in let s = p(s,10,32) in let s = p(s,11,61) in
  let s = p(s,12,32) in let s = p(s,13,112) in let s = p(s,14,114) in let s = p(s,15,105) in let s = p(s,16,109) in let s = p(s,17,101) in
  let s = p(s,18,50) in let s = p(s,19,53) in let s = p(s,20,54) in let s = p(s,21,118) in let s = p(s,22,49) in let s = p(s,23,44) in
  let s = p(s,24,32) in let s = p(s,25,115) in let s = p(s,26,101) in let s = p(s,27,99) in let s = p(s,28,112) in let s = p(s,29,51) in
  let s = p(s,30,56) in let s = p(s,31,52) in let s = p(s,32,114) in let s = p(s,33,49) in let s = p(s,34,10) in
  run_case(s, 6, 35, 0);

fn t7(s:ints) -> ints =
  let s = p(s,0,109) in let s = p(s,1,103) in let s = p(s,2,109) in let s = p(s,3,116) in let s = p(s,4,72) in let s = p(s,5,111) in
  let s = p(s,6,115) in let s = p(s,7,116) in let s = p(s,8,80) in let s = p(s,9,111) in let s = p(s,10,114) in let s = p(s,11,116) in
  let s = p(s,12,32) in let s = p(s,13,61) in let s = p(s,14,32) in let s = p(s,15,49) in let s = p(s,16,50) in let s = p(s,17,55) in
  let s = p(s,18,46) in let s = p(s,19,48) in let s = p(s,20,46) in let s = p(s,21,48) in let s = p(s,22,46) in let s = p(s,23,49) in
  let s = p(s,24,58) in let s = p(s,25,56) in let s = p(s,26,48) in let s = p(s,27,56) in let s = p(s,28,57) in let s = p(s,29,10) in
  run_case(s, 7, 30, 0);

fn t8(s:ints) -> ints =
  let s = p(s,0,114) in let s = p(s,1,111) in let s = p(s,2,111) in let s = p(s,3,116) in let s = p(s,4,95) in let s = p(s,5,101) in
  let s = p(s,6,110) in let s = p(s,7,100) in let s = p(s,8,112) in let s = p(s,9,111) in let s = p(s,10,105) in let s = p(s,11,110) in
  let s = p(s,12,116) in let s = p(s,13,32) in let s = p(s,14,61) in let s = p(s,15,32) in let s = p(s,16,47) in let s = p(s,17,115) in
  let s = p(s,18,112) in let s = p(s,19,108) in let s = p(s,20,117) in let s = p(s,21,110) in let s = p(s,22,107) in let s = p(s,23,10) in
  run_case(s, 8, 24, 0);

fn t9(s:ints) -> ints =
  let s = p(s,0,108) in let s = p(s,1,111) in let s = p(s,2,103) in let s = p(s,3,105) in let s = p(s,4,110) in let s = p(s,5,95) in
  let s = p(s,6,99) in let s = p(s,7,111) in let s = p(s,8,110) in let s = p(s,9,116) in let s = p(s,10,101) in let s = p(s,11,110) in
  let s = p(s,12,116) in let s = p(s,13,32) in let s = p(s,14,61) in let s = p(s,15,32) in let s = p(s,16,65) in let s = p(s,17,117) in
  let s = p(s,18,116) in let s = p(s,19,104) in let s = p(s,20,111) in let s = p(s,21,114) in let s = p(s,22,105) in let s = p(s,23,122) in
  let s = p(s,24,101) in let s = p(s,25,100) in let s = p(s,26,32) in let s = p(s,27,97) in let s = p(s,28,99) in let s = p(s,29,99) in
  let s = p(s,30,101) in let s = p(s,31,115) in let s = p(s,32,115) in let s = p(s,33,32) in let s = p(s,34,111) in let s = p(s,35,110) in
  let s = p(s,36,108) in let s = p(s,37,121) in let s = p(s,38,10) in
  run_case(s, 9, 39, 0);

fn t10(s:ints) -> ints =
  let s = p(s,0,120) in let s = p(s,1,95) in let s = p(s,2,102) in let s = p(s,3,114) in let s = p(s,4,97) in let s = p(s,5,109) in
  let s = p(s,6,101) in let s = p(s,7,95) in let s = p(s,8,111) in let s = p(s,9,112) in let s = p(s,10,116) in let s = p(s,11,105) in
  let s = p(s,12,111) in let s = p(s,13,110) in let s = p(s,14,115) in let s = p(s,15,95) in let s = p(s,16,115) in let s = p(s,17,97) in
  let s = p(s,18,109) in let s = p(s,19,101) in let s = p(s,20,111) in let s = p(s,21,114) in let s = p(s,22,105) in let s = p(s,23,103) in
  let s = p(s,24,105) in let s = p(s,25,110) in let s = p(s,26,32) in let s = p(s,27,61) in let s = p(s,28,32) in let s = p(s,29,116) in
  let s = p(s,30,114) in let s = p(s,31,117) in let s = p(s,32,101) in let s = p(s,33,10) in
  run_case(s, 10, 34, 0);

fn t11(s:ints) -> ints =
  let s = p(s,0,101) in let s = p(s,1,110) in let s = p(s,2,97) in let s = p(s,3,98) in let s = p(s,4,108) in let s = p(s,5,101) in
  let s = p(s,6,95) in let s = p(s,7,105) in let s = p(s,8,110) in let s = p(s,9,115) in let s = p(s,10,101) in let s = p(s,11,99) in
  let s = p(s,12,117) in let s = p(s,13,114) in let s = p(s,14,101) in let s = p(s,15,95) in let s = p(s,16,108) in let s = p(s,17,111) in
  let s = p(s,18,103) in let s = p(s,19,105) in let s = p(s,20,110) in let s = p(s,21,32) in let s = p(s,22,61) in let s = p(s,23,32) in
  let s = p(s,24,102) in let s = p(s,25,97) in let s = p(s,26,108) in let s = p(s,27,115) in let s = p(s,28,101) in let s = p(s,29,10) in
  run_case(s, 11, 30, 0);

fn t12(s:ints) -> ints =
  let s = p(s,0,91) in let s = p(s,1,115) in let s = p(s,2,101) in let s = p(s,3,116) in let s = p(s,4,116) in let s = p(s,5,105) in
  let s = p(s,6,110) in let s = p(s,7,103) in let s = p(s,8,115) in let s = p(s,9,93) in let s = p(s,10,10) in let s = p(s,11,104) in
  let s = p(s,12,116) in let s = p(s,13,116) in let s = p(s,14,112) in let s = p(s,15,112) in let s = p(s,16,111) in let s = p(s,17,114) in
  let s = p(s,18,116) in let s = p(s,19,32) in let s = p(s,20,61) in let s = p(s,21,32) in let s = p(s,22,56) in let s = p(s,23,52) in
  let s = p(s,24,52) in let s = p(s,25,51) in let s = p(s,26,10) in let s = p(s,27,101) in let s = p(s,28,110) in let s = p(s,29,97) in
  let s = p(s,30,98) in let s = p(s,31,108) in let s = p(s,32,101) in let s = p(s,33,83) in let s = p(s,34,112) in let s = p(s,35,108) in
  let s = p(s,36,117) in let s = p(s,37,110) in let s = p(s,38,107) in let s = p(s,39,87) in let s = p(s,40,101) in let s = p(s,41,98) in
  let s = p(s,42,83) in let s = p(s,43,83) in let s = p(s,44,76) in let s = p(s,45,32) in let s = p(s,46,61) in let s = p(s,47,32) in
  let s = p(s,48,49) in let s = p(s,49,10) in
  run_case(s, 12, 50, 0);

fn t13(s:ints) -> ints =
  let s = p(s,0,91) in let s = p(s,1,115) in let s = p(s,2,101) in let s = p(s,3,116) in let s = p(s,4,116) in let s = p(s,5,105) in
  let s = p(s,6,110) in let s = p(s,7,103) in let s = p(s,8,115) in let s = p(s,9,93) in let s = p(s,10,13) in let s = p(s,11,10) in
  let s = p(s,12,104) in let s = p(s,13,116) in let s = p(s,14,116) in let s = p(s,15,112) in let s = p(s,16,112) in let s = p(s,17,111) in
  let s = p(s,18,114) in let s = p(s,19,116) in let s = p(s,20,32) in let s = p(s,21,61) in let s = p(s,22,32) in let s = p(s,23,56) in
  let s = p(s,24,48) in let s = p(s,25,48) in let s = p(s,26,48) in let s = p(s,27,13) in let s = p(s,28,10) in let s = p(s,29,114) in
  let s = p(s,30,111) in let s = p(s,31,111) in let s = p(s,32,116) in let s = p(s,33,95) in let s = p(s,34,101) in let s = p(s,35,110) in
  let s = p(s,36,100) in let s = p(s,37,112) in let s = p(s,38,111) in let s = p(s,39,105) in let s = p(s,40,110) in let s = p(s,41,116) in
  let s = p(s,42,32) in let s = p(s,43,61) in let s = p(s,44,32) in let s = p(s,45,47) in let s = p(s,46,13) in let s = p(s,47,10) in
  run_case(s, 13, 48, 0);

fn t14(s:ints) -> ints =
  let s = p(s,0,35) in let s = p(s,1,32) in let s = p(s,2,104) in let s = p(s,3,97) in let s = p(s,4,115) in let s = p(s,5,104) in
  let s = p(s,6,32) in let s = p(s,7,99) in let s = p(s,8,111) in let s = p(s,9,109) in let s = p(s,10,109) in let s = p(s,11,101) in
  let s = p(s,12,110) in let s = p(s,13,116) in let s = p(s,14,10) in let s = p(s,15,104) in let s = p(s,16,116) in let s = p(s,17,116) in
  let s = p(s,18,112) in let s = p(s,19,112) in let s = p(s,20,111) in let s = p(s,21,114) in let s = p(s,22,116) in let s = p(s,23,32) in
  let s = p(s,24,61) in let s = p(s,25,32) in let s = p(s,26,56) in let s = p(s,27,48) in let s = p(s,28,48) in let s = p(s,29,48) in
  let s = p(s,30,10) in
  run_case(s, 14, 31, 0);

fn t15(s:ints) -> ints =
  let s = p(s,0,59) in let s = p(s,1,32) in let s = p(s,2,115) in let s = p(s,3,101) in let s = p(s,4,109) in let s = p(s,5,105) in
  let s = p(s,6,32) in let s = p(s,7,99) in let s = p(s,8,111) in let s = p(s,9,109) in let s = p(s,10,109) in let s = p(s,11,101) in
  let s = p(s,12,110) in let s = p(s,13,116) in let s = p(s,14,10) in let s = p(s,15,115) in let s = p(s,16,115) in let s = p(s,17,108) in
  let s = p(s,18,86) in let s = p(s,19,101) in let s = p(s,20,114) in let s = p(s,21,115) in let s = p(s,22,105) in let s = p(s,23,111) in
  let s = p(s,24,110) in let s = p(s,25,115) in let s = p(s,26,32) in let s = p(s,27,61) in let s = p(s,28,32) in let s = p(s,29,116) in
  let s = p(s,30,108) in let s = p(s,31,115) in let s = p(s,32,49) in let s = p(s,33,46) in let s = p(s,34,51) in let s = p(s,35,10) in
  run_case(s, 15, 36, 0);

fn t16(s:ints) -> ints =
  let s = p(s,0,104) in let s = p(s,1,116) in let s = p(s,2,116) in let s = p(s,3,112) in let s = p(s,4,112) in let s = p(s,5,111) in
  let s = p(s,6,114) in let s = p(s,7,116) in let s = p(s,8,32) in let s = p(s,9,61) in let s = p(s,10,32) in let s = p(s,11,56) in
  let s = p(s,12,48) in let s = p(s,13,48) in let s = p(s,14,48) in let s = p(s,15,32) in let s = p(s,16,59) in let s = p(s,17,32) in
  let s = p(s,18,105) in let s = p(s,19,110) in let s = p(s,20,108) in let s = p(s,21,105) in let s = p(s,22,110) in let s = p(s,23,101) in
  let s = p(s,24,10) in let s = p(s,25,109) in let s = p(s,26,103) in let s = p(s,27,109) in let s = p(s,28,116) in let s = p(s,29,72) in
  let s = p(s,30,111) in let s = p(s,31,115) in let s = p(s,32,116) in let s = p(s,33,80) in let s = p(s,34,111) in let s = p(s,35,114) in
  let s = p(s,36,116) in let s = p(s,37,32) in let s = p(s,38,61) in let s = p(s,39,32) in let s = p(s,40,49) in let s = p(s,41,50) in
  let s = p(s,42,55) in let s = p(s,43,46) in let s = p(s,44,48) in let s = p(s,45,46) in let s = p(s,46,48) in let s = p(s,47,46) in
  let s = p(s,48,49) in let s = p(s,49,58) in let s = p(s,50,56) in let s = p(s,51,48) in let s = p(s,52,56) in let s = p(s,53,57) in
  let s = p(s,54,10) in
  run_case(s, 16, 55, 0);

fn t17(s:ints) -> ints =
  let s = p(s,0,32) in let s = p(s,1,32) in let s = p(s,2,101) in let s = p(s,3,110) in let s = p(s,4,97) in let s = p(s,5,98) in
  let s = p(s,6,108) in let s = p(s,7,101) in let s = p(s,8,95) in let s = p(s,9,105) in let s = p(s,10,110) in let s = p(s,11,115) in
  let s = p(s,12,101) in let s = p(s,13,99) in let s = p(s,14,117) in let s = p(s,15,114) in let s = p(s,16,101) in let s = p(s,17,95) in
  let s = p(s,18,108) in let s = p(s,19,111) in let s = p(s,20,103) in let s = p(s,21,105) in let s = p(s,22,110) in let s = p(s,23,32) in
  let s = p(s,24,32) in let s = p(s,25,32) in let s = p(s,26,61) in let s = p(s,27,32) in let s = p(s,28,32) in let s = p(s,29,32) in
  let s = p(s,30,102) in let s = p(s,31,97) in let s = p(s,32,108) in let s = p(s,33,115) in let s = p(s,34,101) in let s = p(s,35,10) in
  run_case(s, 17, 36, 0);

fn t18(s:ints) -> ints =
  let s = p(s,0,104) in let s = p(s,1,116) in let s = p(s,2,116) in let s = p(s,3,112) in let s = p(s,4,112) in let s = p(s,5,111) in
  let s = p(s,6,114) in let s = p(s,7,116) in let s = p(s,8,61) in let s = p(s,9,56) in let s = p(s,10,48) in let s = p(s,11,48) in
  let s = p(s,12,48) in let s = p(s,13,10) in let s = p(s,14,115) in let s = p(s,15,101) in let s = p(s,16,114) in let s = p(s,17,118) in
  let s = p(s,18,101) in let s = p(s,19,114) in let s = p(s,20,67) in let s = p(s,21,101) in let s = p(s,22,114) in let s = p(s,23,116) in
  let s = p(s,24,61) in let s = p(s,25,47) in let s = p(s,26,99) in let s = p(s,27,46) in let s = p(s,28,112) in let s = p(s,29,101) in
  let s = p(s,30,109) in let s = p(s,31,10) in
  run_case(s, 18, 32, 0);

fn t19(s:ints) -> ints =
  let s = p(s,0,114) in let s = p(s,1,111) in let s = p(s,2,111) in let s = p(s,3,116) in let s = p(s,4,95) in let s = p(s,5,101) in
  let s = p(s,6,110) in let s = p(s,7,100) in let s = p(s,8,112) in let s = p(s,9,111) in let s = p(s,10,105) in let s = p(s,11,110) in
  let s = p(s,12,116) in let s = p(s,13,32) in let s = p(s,14,61) in let s = p(s,15,32) in let s = p(s,16,47) in let s = p(s,17,117) in
  let s = p(s,18,105) in
  run_case(s, 19, 19, 0);

fn t20(s:ints) -> ints =
  let s = p(s,0,91) in let s = p(s,1,115) in let s = p(s,2,101) in let s = p(s,3,116) in let s = p(s,4,116) in let s = p(s,5,105) in
  let s = p(s,6,110) in let s = p(s,7,103) in let s = p(s,8,115) in let s = p(s,9,93) in let s = p(s,10,10) in let s = p(s,11,101) in
  let s = p(s,12,110) in let s = p(s,13,97) in let s = p(s,14,98) in let s = p(s,15,108) in let s = p(s,16,101) in let s = p(s,17,83) in
  let s = p(s,18,112) in let s = p(s,19,108) in let s = p(s,20,117) in let s = p(s,21,110) in let s = p(s,22,107) in let s = p(s,23,87) in
  let s = p(s,24,101) in let s = p(s,25,98) in let s = p(s,26,83) in let s = p(s,27,83) in let s = p(s,28,76) in let s = p(s,29,32) in
  let s = p(s,30,61) in let s = p(s,31,32) in let s = p(s,32,49) in let s = p(s,33,10) in let s = p(s,34,112) in let s = p(s,35,114) in
  let s = p(s,36,105) in let s = p(s,37,118) in let s = p(s,38,75) in let s = p(s,39,101) in let s = p(s,40,121) in let s = p(s,41,80) in
  let s = p(s,42,97) in let s = p(s,43,116) in let s = p(s,44,104) in let s = p(s,45,32) in let s = p(s,46,61) in let s = p(s,47,32) in
  let s = p(s,48,47) in let s = p(s,49,107) in let s = p(s,50,10) in let s = p(s,51,115) in let s = p(s,52,101) in let s = p(s,53,114) in
  let s = p(s,54,118) in let s = p(s,55,101) in let s = p(s,56,114) in let s = p(s,57,67) in let s = p(s,58,101) in let s = p(s,59,114) in
  let s = p(s,60,116) in let s = p(s,61,32) in let s = p(s,62,61) in let s = p(s,63,32) in let s = p(s,64,47) in let s = p(s,65,99) in
  let s = p(s,66,10) in
  run_case(s, 20, 67, 0);

fn t21(s:ints) -> ints =
  let s = p(s,0,91) in let s = p(s,1,97) in let s = p(s,2,93) in let s = p(s,3,13) in let s = p(s,4,10) in let s = p(s,5,104) in
  let s = p(s,6,116) in let s = p(s,7,116) in let s = p(s,8,112) in let s = p(s,9,112) in let s = p(s,10,111) in let s = p(s,11,114) in
  let s = p(s,12,116) in let s = p(s,13,61) in let s = p(s,14,56) in let s = p(s,15,48) in let s = p(s,16,48) in let s = p(s,17,48) in
  let s = p(s,18,13) in let s = p(s,19,10) in let s = p(s,20,101) in let s = p(s,21,110) in let s = p(s,22,97) in let s = p(s,23,98) in
  let s = p(s,24,108) in let s = p(s,25,101) in let s = p(s,26,83) in let s = p(s,27,112) in let s = p(s,28,108) in let s = p(s,29,117) in
  let s = p(s,30,110) in let s = p(s,31,107) in let s = p(s,32,87) in let s = p(s,33,101) in let s = p(s,34,98) in let s = p(s,35,83) in
  let s = p(s,36,83) in let s = p(s,37,76) in let s = p(s,38,61) in let s = p(s,39,49) in let s = p(s,40,13) in let s = p(s,41,10) in
  let s = p(s,42,112) in let s = p(s,43,114) in let s = p(s,44,105) in let s = p(s,45,118) in let s = p(s,46,75) in let s = p(s,47,101) in
  let s = p(s,48,121) in let s = p(s,49,80) in let s = p(s,50,97) in let s = p(s,51,116) in let s = p(s,52,104) in let s = p(s,53,61) in
  let s = p(s,54,47) in let s = p(s,55,107) in let s = p(s,56,13) in let s = p(s,57,10) in let s = p(s,58,115) in let s = p(s,59,101) in
  let s = p(s,60,114) in let s = p(s,61,118) in let s = p(s,62,101) in let s = p(s,63,114) in let s = p(s,64,67) in let s = p(s,65,101) in
  let s = p(s,66,114) in let s = p(s,67,116) in let s = p(s,68,61) in let s = p(s,69,47) in let s = p(s,70,99) in let s = p(s,71,13) in
  let s = p(s,72,10) in let s = p(s,73,115) in let s = p(s,74,115) in let s = p(s,75,108) in let s = p(s,76,86) in let s = p(s,77,101) in
  let s = p(s,78,114) in let s = p(s,79,115) in let s = p(s,80,105) in let s = p(s,81,111) in let s = p(s,82,110) in let s = p(s,83,115) in
  let s = p(s,84,61) in let s = p(s,85,116) in let s = p(s,86,108) in let s = p(s,87,115) in let s = p(s,88,49) in let s = p(s,89,46) in
  let s = p(s,90,51) in let s = p(s,91,13) in let s = p(s,92,10) in let s = p(s,93,99) in let s = p(s,94,105) in let s = p(s,95,112) in
  let s = p(s,96,104) in let s = p(s,97,101) in let s = p(s,98,114) in let s = p(s,99,83) in let s = p(s,100,117) in let s = p(s,101,105) in
  let s = p(s,102,116) in let s = p(s,103,101) in let s = p(s,104,61) in let s = p(s,105,120) in let s = p(s,106,13) in let s = p(s,107,10) in
  run_case(s, 21, 108, 0);

fn t22(s:ints) -> ints =
  let s = p(s,0,91) in let s = p(s,1,98) in let s = p(s,2,93) in let s = p(s,3,13) in let s = p(s,4,10) in let s = p(s,5,101) in
  let s = p(s,6,99) in let s = p(s,7,100) in let s = p(s,8,104) in let s = p(s,9,67) in let s = p(s,10,117) in let s = p(s,11,114) in
  let s = p(s,12,118) in let s = p(s,13,101) in let s = p(s,14,115) in let s = p(s,15,61) in let s = p(s,16,112) in let s = p(s,17,50) in
  let s = p(s,18,53) in let s = p(s,19,54) in let s = p(s,20,13) in let s = p(s,21,10) in let s = p(s,22,109) in let s = p(s,23,103) in
  let s = p(s,24,109) in let s = p(s,25,116) in let s = p(s,26,72) in let s = p(s,27,111) in let s = p(s,28,115) in let s = p(s,29,116) in
  let s = p(s,30,80) in let s = p(s,31,111) in let s = p(s,32,114) in let s = p(s,33,116) in let s = p(s,34,61) in let s = p(s,35,56) in
  let s = p(s,36,48) in let s = p(s,37,56) in let s = p(s,38,57) in let s = p(s,39,13) in let s = p(s,40,10) in let s = p(s,41,114) in
  let s = p(s,42,111) in let s = p(s,43,111) in let s = p(s,44,116) in let s = p(s,45,95) in let s = p(s,46,101) in let s = p(s,47,110) in
  let s = p(s,48,100) in let s = p(s,49,112) in let s = p(s,50,111) in let s = p(s,51,105) in let s = p(s,52,110) in let s = p(s,53,116) in
  let s = p(s,54,61) in let s = p(s,55,47) in let s = p(s,56,115) in let s = p(s,57,13) in let s = p(s,58,10) in let s = p(s,59,108) in
  let s = p(s,60,111) in let s = p(s,61,103) in let s = p(s,62,105) in let s = p(s,63,110) in let s = p(s,64,95) in let s = p(s,65,99) in
  let s = p(s,66,111) in let s = p(s,67,110) in let s = p(s,68,116) in let s = p(s,69,101) in let s = p(s,70,110) in let s = p(s,71,116) in
  let s = p(s,72,61) in let s = p(s,73,104) in let s = p(s,74,105) in let s = p(s,75,13) in let s = p(s,76,10) in let s = p(s,77,120) in
  let s = p(s,78,95) in let s = p(s,79,102) in let s = p(s,80,114) in let s = p(s,81,97) in let s = p(s,82,109) in let s = p(s,83,101) in
  let s = p(s,84,95) in let s = p(s,85,111) in let s = p(s,86,112) in let s = p(s,87,116) in let s = p(s,88,105) in let s = p(s,89,111) in
  let s = p(s,90,110) in let s = p(s,91,115) in let s = p(s,92,95) in let s = p(s,93,115) in let s = p(s,94,97) in let s = p(s,95,109) in
  let s = p(s,96,101) in let s = p(s,97,111) in let s = p(s,98,114) in let s = p(s,99,105) in let s = p(s,100,103) in let s = p(s,101,105) in
  let s = p(s,102,110) in let s = p(s,103,61) in let s = p(s,104,49) in let s = p(s,105,13) in let s = p(s,106,10) in let s = p(s,107,101) in
  let s = p(s,108,110) in let s = p(s,109,97) in let s = p(s,110,98) in let s = p(s,111,108) in let s = p(s,112,101) in let s = p(s,113,95) in
  let s = p(s,114,105) in let s = p(s,115,110) in let s = p(s,116,115) in let s = p(s,117,101) in let s = p(s,118,99) in let s = p(s,119,117) in
  let s = p(s,120,114) in let s = p(s,121,101) in let s = p(s,122,95) in let s = p(s,123,108) in let s = p(s,124,111) in let s = p(s,125,103) in
  let s = p(s,126,105) in let s = p(s,127,110) in let s = p(s,128,61) in let s = p(s,129,48) in let s = p(s,130,13) in let s = p(s,131,10) in
  run_case(s, 22, 132, 0);

fn t23(s:ints) -> ints =
  let s = p(s,0,72) in let s = p(s,1,84) in let s = p(s,2,84) in let s = p(s,3,80) in let s = p(s,4,80) in let s = p(s,5,79) in
  let s = p(s,6,82) in let s = p(s,7,84) in let s = p(s,8,32) in let s = p(s,9,61) in let s = p(s,10,32) in let s = p(s,11,56) in
  let s = p(s,12,48) in let s = p(s,13,48) in let s = p(s,14,48) in let s = p(s,15,10) in
  run_case(s, 23, 16, 5);

fn t24(s:ints) -> ints =
  let s = p(s,0,117) in let s = p(s,1,110) in let s = p(s,2,107) in let s = p(s,3,110) in let s = p(s,4,111) in let s = p(s,5,119) in
  let s = p(s,6,110) in let s = p(s,7,95) in let s = p(s,8,107) in let s = p(s,9,101) in let s = p(s,10,121) in let s = p(s,11,32) in
  let s = p(s,12,61) in let s = p(s,13,32) in let s = p(s,14,49) in let s = p(s,15,10) in
  run_case(s, 24, 16, 5);

fn t25(s:ints) -> ints =
  let s = p(s,0,104) in let s = p(s,1,116) in let s = p(s,2,116) in let s = p(s,3,112) in let s = p(s,4,112) in let s = p(s,5,111) in
  let s = p(s,6,114) in let s = p(s,7,116) in let s = p(s,8,95) in let s = p(s,9,101) in let s = p(s,10,120) in let s = p(s,11,116) in
  let s = p(s,12,114) in let s = p(s,13,97) in let s = p(s,14,32) in let s = p(s,15,61) in let s = p(s,16,32) in let s = p(s,17,53) in
  let s = p(s,18,10) in
  run_case(s, 25, 19, 5);

fn t26(s:ints) -> ints =
  let s = p(s,0,104) in let s = p(s,1,116) in let s = p(s,2,116) in let s = p(s,3,112) in let s = p(s,4,32) in let s = p(s,5,61) in
  let s = p(s,6,32) in let s = p(s,7,56) in let s = p(s,8,48) in let s = p(s,9,10) in
  run_case(s, 26, 10, 5);

fn t27(s:ints) -> ints =
  let s = p(s,0,104) in let s = p(s,1,116) in let s = p(s,2,116) in let s = p(s,3,112) in let s = p(s,4,112) in let s = p(s,5,111) in
  let s = p(s,6,114) in let s = p(s,7,116) in let s = p(s,8,32) in let s = p(s,9,61) in let s = p(s,10,32) in let s = p(s,11,56) in
  let s = p(s,12,48) in let s = p(s,13,48) in let s = p(s,14,48) in let s = p(s,15,10) in let s = p(s,16,104) in let s = p(s,17,116) in
  let s = p(s,18,116) in let s = p(s,19,112) in let s = p(s,20,112) in let s = p(s,21,111) in let s = p(s,22,114) in let s = p(s,23,116) in
  let s = p(s,24,32) in let s = p(s,25,61) in let s = p(s,26,32) in let s = p(s,27,56) in let s = p(s,28,52) in let s = p(s,29,52) in
  let s = p(s,30,51) in let s = p(s,31,10) in
  run_case(s, 27, 32, 6);

fn t28(s:ints) -> ints =
  let s = p(s,0,101) in let s = p(s,1,110) in let s = p(s,2,97) in let s = p(s,3,98) in let s = p(s,4,108) in let s = p(s,5,101) in
  let s = p(s,6,83) in let s = p(s,7,112) in let s = p(s,8,108) in let s = p(s,9,117) in let s = p(s,10,110) in let s = p(s,11,107) in
  let s = p(s,12,87) in let s = p(s,13,101) in let s = p(s,14,98) in let s = p(s,15,83) in let s = p(s,16,83) in let s = p(s,17,76) in
  let s = p(s,18,32) in let s = p(s,19,61) in let s = p(s,20,32) in let s = p(s,21,49) in let s = p(s,22,10) in let s = p(s,23,104) in
  let s = p(s,24,116) in let s = p(s,25,116) in let s = p(s,26,112) in let s = p(s,27,112) in let s = p(s,28,111) in let s = p(s,29,114) in
  let s = p(s,30,116) in let s = p(s,31,32) in let s = p(s,32,61) in let s = p(s,33,32) in let s = p(s,34,56) in let s = p(s,35,48) in
  let s = p(s,36,48) in let s = p(s,37,48) in let s = p(s,38,10) in let s = p(s,39,101) in let s = p(s,40,110) in let s = p(s,41,97) in
  let s = p(s,42,98) in let s = p(s,43,108) in let s = p(s,44,101) in let s = p(s,45,83) in let s = p(s,46,112) in let s = p(s,47,108) in
  let s = p(s,48,117) in let s = p(s,49,110) in let s = p(s,50,107) in let s = p(s,51,87) in let s = p(s,52,101) in let s = p(s,53,98) in
  let s = p(s,54,83) in let s = p(s,55,83) in let s = p(s,56,76) in let s = p(s,57,32) in let s = p(s,58,61) in let s = p(s,59,32) in
  let s = p(s,60,48) in let s = p(s,61,10) in
  run_case(s, 28, 62, 6);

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
  let s = p(s,0,114) in let s = p(s,1,111) in let s = p(s,2,111) in let s = p(s,3,116) in let s = p(s,4,95) in let s = p(s,5,101) in
  let s = p(s,6,110) in let s = p(s,7,100) in let s = p(s,8,112) in let s = p(s,9,111) in let s = p(s,10,105) in let s = p(s,11,110) in
  let s = p(s,12,116) in let s = p(s,13,32) in let s = p(s,14,61) in let s = p(s,15,32) in let s = p(s,16,47) in let s = p(s,17,97) in
  let s = p(s,18,13) in let s = p(s,19,10) in let s = p(s,20,104) in let s = p(s,21,116) in let s = p(s,22,116) in let s = p(s,23,112) in
  let s = p(s,24,112) in let s = p(s,25,111) in let s = p(s,26,114) in let s = p(s,27,116) in let s = p(s,28,32) in let s = p(s,29,61) in
  let s = p(s,30,32) in let s = p(s,31,56) in let s = p(s,32,48) in let s = p(s,33,48) in let s = p(s,34,48) in let s = p(s,35,13) in
  let s = p(s,36,10) in let s = p(s,37,114) in let s = p(s,38,111) in let s = p(s,39,111) in let s = p(s,40,116) in let s = p(s,41,95) in
  let s = p(s,42,101) in let s = p(s,43,110) in let s = p(s,44,100) in let s = p(s,45,112) in let s = p(s,46,111) in let s = p(s,47,105) in
  let s = p(s,48,110) in let s = p(s,49,116) in let s = p(s,50,32) in let s = p(s,51,61) in let s = p(s,52,32) in let s = p(s,53,47) in
  let s = p(s,54,98) in let s = p(s,55,13) in let s = p(s,56,10) in
  run_case(s, 30, 57, 6);

fn t31(s:ints) -> ints =
  let s = p(s,0,101) in let s = p(s,1,110) in let s = p(s,2,97) in let s = p(s,3,98) in let s = p(s,4,108) in let s = p(s,5,101) in
  let s = p(s,6,95) in let s = p(s,7,105) in let s = p(s,8,110) in let s = p(s,9,115) in let s = p(s,10,101) in let s = p(s,11,99) in
  let s = p(s,12,117) in let s = p(s,13,114) in let s = p(s,14,101) in let s = p(s,15,95) in let s = p(s,16,108) in let s = p(s,17,111) in
  let s = p(s,18,103) in let s = p(s,19,105) in let s = p(s,20,110) in let s = p(s,21,32) in let s = p(s,22,61) in let s = p(s,23,32) in
  let s = p(s,24,48) in let s = p(s,25,10) in let s = p(s,26,101) in let s = p(s,27,110) in let s = p(s,28,97) in let s = p(s,29,98) in
  let s = p(s,30,108) in let s = p(s,31,101) in let s = p(s,32,95) in let s = p(s,33,105) in let s = p(s,34,110) in let s = p(s,35,115) in
  let s = p(s,36,101) in let s = p(s,37,99) in let s = p(s,38,117) in let s = p(s,39,114) in let s = p(s,40,101) in let s = p(s,41,95) in
  let s = p(s,42,108) in let s = p(s,43,111) in let s = p(s,44,103) in let s = p(s,45,105) in let s = p(s,46,110) in let s = p(s,47,32) in
  let s = p(s,48,61) in let s = p(s,49,32) in let s = p(s,50,49) in let s = p(s,51,10) in
  run_case(s, 31, 52, 6);

fn t32(s:ints) -> ints =
  let s = p(s,0,9) in let s = p(s,1,104) in let s = p(s,2,116) in let s = p(s,3,116) in let s = p(s,4,112) in let s = p(s,5,112) in
  let s = p(s,6,111) in let s = p(s,7,114) in let s = p(s,8,116) in let s = p(s,9,32) in let s = p(s,10,61) in let s = p(s,11,32) in
  let s = p(s,12,56) in let s = p(s,13,48) in let s = p(s,14,48) in let s = p(s,15,48) in let s = p(s,16,10) in
  run_case(s, 32, 17, 2);

fn t33(s:ints) -> ints =
  let s = p(s,0,104) in let s = p(s,1,116) in let s = p(s,2,116) in let s = p(s,3,112) in let s = p(s,4,112) in let s = p(s,5,111) in
  let s = p(s,6,114) in let s = p(s,7,116) in let s = p(s,8,32) in let s = p(s,9,61) in let s = p(s,10,9) in let s = p(s,11,56) in
  let s = p(s,12,48) in let s = p(s,13,48) in let s = p(s,14,48) in let s = p(s,15,10) in
  run_case(s, 33, 16, 2);

fn t34(s:ints) -> ints =
  let s = p(s,0,104) in let s = p(s,1,116) in let s = p(s,2,116) in let s = p(s,3,112) in let s = p(s,4,112) in let s = p(s,5,111) in
  let s = p(s,6,114) in let s = p(s,7,116) in let s = p(s,8,32) in let s = p(s,9,61) in let s = p(s,10,32) in let s = p(s,11,56) in
  let s = p(s,12,48) in let s = p(s,13,48) in let s = p(s,14,48) in let s = p(s,15,1) in let s = p(s,16,10) in
  run_case(s, 34, 17, 1);

fn t35(s:ints) -> ints =
  let s = p(s,0,104) in let s = p(s,1,116) in let s = p(s,2,116) in let s = p(s,3,112) in let s = p(s,4,112) in let s = p(s,5,111) in
  let s = p(s,6,114) in let s = p(s,7,116) in let s = p(s,8,32) in let s = p(s,9,61) in let s = p(s,10,32) in let s = p(s,11,7) in
  let s = p(s,12,56) in let s = p(s,13,48) in let s = p(s,14,48) in let s = p(s,15,48) in let s = p(s,16,10) in
  run_case(s, 35, 17, 1);

fn t36(s:ints) -> ints =
  let s = p(s,0,104) in let s = p(s,1,116) in let s = p(s,2,116) in let s = p(s,3,112) in let s = p(s,4,112) in let s = p(s,5,111) in
  let s = p(s,6,114) in let s = p(s,7,116) in let s = p(s,8,32) in let s = p(s,9,61) in let s = p(s,10,32) in let s = p(s,11,27) in
  let s = p(s,12,56) in let s = p(s,13,48) in let s = p(s,14,48) in let s = p(s,15,48) in let s = p(s,16,10) in
  run_case(s, 36, 17, 1);

fn t37(s:ints) -> ints =
  let s = p(s,0,104) in let s = p(s,1,116) in let s = p(s,2,116) in let s = p(s,3,112) in let s = p(s,4,112) in let s = p(s,5,111) in
  let s = p(s,6,114) in let s = p(s,7,116) in let s = p(s,8,32) in let s = p(s,9,61) in let s = p(s,10,32) in let s = p(s,11,56) in
  let s = p(s,12,48) in let s = p(s,13,48) in let s = p(s,14,48) in let s = p(s,15,127) in let s = p(s,16,10) in
  run_case(s, 37, 17, 1);

fn t38(s:ints) -> ints =
  let s = p(s,0,104) in let s = p(s,1,116) in let s = p(s,2,116) in let s = p(s,3,112) in let s = p(s,4,112) in let s = p(s,5,111) in
  let s = p(s,6,114) in let s = p(s,7,116) in let s = p(s,8,32) in let s = p(s,9,61) in let s = p(s,10,32) in let s = p(s,11,56) in
  let s = p(s,12,48) in let s = p(s,13,48) in let s = p(s,14,48) in let s = p(s,15,13) in let s = p(s,16,115) in let s = p(s,17,115) in
  let s = p(s,18,108) in let s = p(s,19,86) in let s = p(s,20,101) in let s = p(s,21,114) in let s = p(s,22,115) in let s = p(s,23,105) in
  let s = p(s,24,111) in let s = p(s,25,110) in let s = p(s,26,115) in let s = p(s,27,32) in let s = p(s,28,61) in let s = p(s,29,32) in
  let s = p(s,30,116) in let s = p(s,31,108) in let s = p(s,32,115) in let s = p(s,33,49) in let s = p(s,34,46) in let s = p(s,35,51) in
  let s = p(s,36,10) in
  run_case(s, 38, 37, 7);

fn t39(s:ints) -> ints =
  let s = p(s,0,104) in let s = p(s,1,116) in let s = p(s,2,116) in let s = p(s,3,112) in let s = p(s,4,112) in let s = p(s,5,111) in
  let s = p(s,6,114) in let s = p(s,7,116) in let s = p(s,8,32) in let s = p(s,9,61) in let s = p(s,10,32) in let s = p(s,11,56) in
  let s = p(s,12,48) in let s = p(s,13,48) in let s = p(s,14,48) in let s = p(s,15,13) in
  run_case(s, 39, 16, 7);

fn t40(s:ints) -> ints =
  run_case(s, 40, 0, 8);

fn t41(s:ints) -> ints =
  let s = p(s,0,35) in let s = p(s,1,32) in let s = p(s,2,99) in let s = p(s,3,111) in let s = p(s,4,109) in let s = p(s,5,109) in
  let s = p(s,6,101) in let s = p(s,7,110) in let s = p(s,8,116) in let s = p(s,9,32) in let s = p(s,10,111) in let s = p(s,11,110) in
  let s = p(s,12,108) in let s = p(s,13,121) in let s = p(s,14,10) in let s = p(s,15,91) in let s = p(s,16,115) in let s = p(s,17,101) in
  let s = p(s,18,116) in let s = p(s,19,116) in let s = p(s,20,105) in let s = p(s,21,110) in let s = p(s,22,103) in let s = p(s,23,115) in
  let s = p(s,24,93) in let s = p(s,25,10) in
  run_case(s, 41, 26, 8);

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
  wr(s, 7, 1397774146);

fn main(s:ints) -> ints =
  finish_main(iterate(sum_pass_step, 44, wr(run_all_d(run_all_c(run_all_b(run_all_a(s)))), 1, 0), 0));
