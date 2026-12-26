// splunk_distsearch_conf_hdr_pure_gs_gate.gs
// Pure-GS zero-libc ELF64 validator for Splunk distsearch.conf distributed search headers.
// Allowlisted keys (12):
//  1  servers                  (bit 1)
//  2  disabled                 (bit 2)
//  3  shareBundlesWithPeers    (bit 4)
//  4  replicationWhitelist     (bit 8)
//  5  replicationBlacklist     (bit 16)
//  6  connectionTimeout        (bit 32)
//  7  sendTimeout              (bit 64)
//  8  receiveTimeout           (bit 128)
//  9  statusTimeout            (bit 256)
// 10  heartbeatFrequency       (bit 512)
// 11  bestEffortSearch         (bit 1024)
// 12  authTokenForPeer         (bit 2048)
// Magic header: 0x53504453 ("SPDS" = 1397769299)

fn rd(s:ints, i:int) -> int = ints_get(s, i, 0);
fn wr(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn is_key_char(c:int) -> int =
  ((c >= 97) && (c <= 122)) ? 1 :
  ((c >= 65) && (c <= 90)) ? 1 :
  ((c >= 48) && (c <= 57)) ? 1 :
  (c == 95) ? 1 : (c == 45) ? 1 : 0;

fn kb(s:ints, j:int) -> int = rd(s, 216 + j);

fn is_k1(s:ints, l:int) -> int =
  (l != 7) ? 0 : ((kb(s,0)==115)&&(kb(s,1)==101)&&(kb(s,2)==114)&&(kb(s,3)==118)&&(kb(s,4)==101)&&(kb(s,5)==114)&&(kb(s,6)==115)) ? 1 : 0;

fn is_k2(s:ints, l:int) -> int =
  (l != 8) ? 0 : ((kb(s,0)==100)&&(kb(s,1)==105)&&(kb(s,2)==115)&&(kb(s,3)==97)&&(kb(s,4)==98)&&(kb(s,5)==108)&&(kb(s,6)==101)&&(kb(s,7)==100)) ? 1 : 0;

fn is_k3(s:ints, l:int) -> int =
  (l != 21) ? 0 : ((kb(s,0)==115)&&(kb(s,1)==104)&&(kb(s,2)==97)&&(kb(s,3)==114)&&(kb(s,4)==101)&&(kb(s,5)==66)&&(kb(s,6)==117)&&(kb(s,7)==110)&&(kb(s,8)==100)&&(kb(s,9)==108)&&(kb(s,10)==101)&&(kb(s,11)==115)&&(kb(s,12)==87)&&(kb(s,13)==105)&&(kb(s,14)==116)&&(kb(s,15)==104)&&(kb(s,16)==80)&&(kb(s,17)==101)&&(kb(s,18)==101)&&(kb(s,19)==114)&&(kb(s,20)==115)) ? 1 : 0;

fn is_k4(s:ints, l:int) -> int =
  (l != 20) ? 0 : ((kb(s,0)==114)&&(kb(s,1)==101)&&(kb(s,2)==112)&&(kb(s,3)==108)&&(kb(s,4)==105)&&(kb(s,5)==99)&&(kb(s,6)==97)&&(kb(s,7)==116)&&(kb(s,8)==105)&&(kb(s,9)==111)&&(kb(s,10)==110)&&(kb(s,11)==87)&&(kb(s,12)==104)&&(kb(s,13)==105)&&(kb(s,14)==116)&&(kb(s,15)==101)&&(kb(s,16)==108)&&(kb(s,17)==105)&&(kb(s,18)==115)&&(kb(s,19)==116)) ? 1 : 0;

fn is_k5(s:ints, l:int) -> int =
  (l != 20) ? 0 : ((kb(s,0)==114)&&(kb(s,1)==101)&&(kb(s,2)==112)&&(kb(s,3)==108)&&(kb(s,4)==105)&&(kb(s,5)==99)&&(kb(s,6)==97)&&(kb(s,7)==116)&&(kb(s,8)==105)&&(kb(s,9)==111)&&(kb(s,10)==110)&&(kb(s,11)==66)&&(kb(s,12)==108)&&(kb(s,13)==97)&&(kb(s,14)==99)&&(kb(s,15)==107)&&(kb(s,16)==108)&&(kb(s,17)==105)&&(kb(s,18)==115)&&(kb(s,19)==116)) ? 1 : 0;

fn is_k6(s:ints, l:int) -> int =
  (l != 17) ? 0 : ((kb(s,0)==99)&&(kb(s,1)==111)&&(kb(s,2)==110)&&(kb(s,3)==110)&&(kb(s,4)==101)&&(kb(s,5)==99)&&(kb(s,6)==116)&&(kb(s,7)==105)&&(kb(s,8)==111)&&(kb(s,9)==110)&&(kb(s,10)==84)&&(kb(s,11)==105)&&(kb(s,12)==109)&&(kb(s,13)==101)&&(kb(s,14)==111)&&(kb(s,15)==117)&&(kb(s,16)==116)) ? 1 : 0;

fn is_k7(s:ints, l:int) -> int =
  (l != 11) ? 0 : ((kb(s,0)==115)&&(kb(s,1)==101)&&(kb(s,2)==110)&&(kb(s,3)==100)&&(kb(s,4)==84)&&(kb(s,5)==105)&&(kb(s,6)==109)&&(kb(s,7)==101)&&(kb(s,8)==111)&&(kb(s,9)==117)&&(kb(s,10)==116)) ? 1 : 0;

fn is_k8(s:ints, l:int) -> int =
  (l != 14) ? 0 : ((kb(s,0)==114)&&(kb(s,1)==101)&&(kb(s,2)==99)&&(kb(s,3)==101)&&(kb(s,4)==105)&&(kb(s,5)==118)&&(kb(s,6)==101)&&(kb(s,7)==84)&&(kb(s,8)==105)&&(kb(s,9)==109)&&(kb(s,10)==101)&&(kb(s,11)==111)&&(kb(s,12)==117)&&(kb(s,13)==116)) ? 1 : 0;

fn is_k9(s:ints, l:int) -> int =
  (l != 13) ? 0 : ((kb(s,0)==115)&&(kb(s,1)==116)&&(kb(s,2)==97)&&(kb(s,3)==116)&&(kb(s,4)==117)&&(kb(s,5)==115)&&(kb(s,6)==84)&&(kb(s,7)==105)&&(kb(s,8)==109)&&(kb(s,9)==101)&&(kb(s,10)==111)&&(kb(s,11)==117)&&(kb(s,12)==116)) ? 1 : 0;

fn is_k10(s:ints, l:int) -> int =
  (l != 18) ? 0 : ((kb(s,0)==104)&&(kb(s,1)==101)&&(kb(s,2)==97)&&(kb(s,3)==114)&&(kb(s,4)==116)&&(kb(s,5)==98)&&(kb(s,6)==101)&&(kb(s,7)==97)&&(kb(s,8)==116)&&(kb(s,9)==70)&&(kb(s,10)==114)&&(kb(s,11)==101)&&(kb(s,12)==113)&&(kb(s,13)==117)&&(kb(s,14)==101)&&(kb(s,15)==110)&&(kb(s,16)==99)&&(kb(s,17)==121)) ? 1 : 0;

fn is_k11(s:ints, l:int) -> int =
  (l != 16) ? 0 : ((kb(s,0)==98)&&(kb(s,1)==101)&&(kb(s,2)==115)&&(kb(s,3)==116)&&(kb(s,4)==69)&&(kb(s,5)==102)&&(kb(s,6)==102)&&(kb(s,7)==111)&&(kb(s,8)==114)&&(kb(s,9)==116)&&(kb(s,10)==83)&&(kb(s,11)==101)&&(kb(s,12)==97)&&(kb(s,13)==114)&&(kb(s,14)==99)&&(kb(s,15)==104)) ? 1 : 0;

fn is_k12(s:ints, l:int) -> int =
  (l != 16) ? 0 : ((kb(s,0)==97)&&(kb(s,1)==117)&&(kb(s,2)==116)&&(kb(s,3)==104)&&(kb(s,4)==84)&&(kb(s,5)==111)&&(kb(s,6)==107)&&(kb(s,7)==101)&&(kb(s,8)==110)&&(kb(s,9)==70)&&(kb(s,10)==111)&&(kb(s,11)==114)&&(kb(s,12)==80)&&(kb(s,13)==101)&&(kb(s,14)==101)&&(kb(s,15)==114)) ? 1 : 0;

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
  let s = p(s,6,115) in let s = p(s,7,32) in let s = p(s,8,61) in let s = p(s,9,32) in let s = p(s,10,104) in let s = p(s,11,116) in
  let s = p(s,12,116) in let s = p(s,13,112) in let s = p(s,14,115) in let s = p(s,15,58) in let s = p(s,16,47) in let s = p(s,17,47) in
  let s = p(s,18,105) in let s = p(s,19,100) in let s = p(s,20,120) in let s = p(s,21,49) in let s = p(s,22,58) in let s = p(s,23,56) in
  let s = p(s,24,48) in let s = p(s,25,56) in let s = p(s,26,57) in let s = p(s,27,10) in
  run_case(s, 0, 28, 0);

fn t1(s:ints) -> ints =
  let s = p(s,0,100) in let s = p(s,1,105) in let s = p(s,2,115) in let s = p(s,3,97) in let s = p(s,4,98) in let s = p(s,5,108) in
  let s = p(s,6,101) in let s = p(s,7,100) in let s = p(s,8,32) in let s = p(s,9,61) in let s = p(s,10,32) in let s = p(s,11,102) in
  let s = p(s,12,97) in let s = p(s,13,108) in let s = p(s,14,115) in let s = p(s,15,101) in let s = p(s,16,10) in
  run_case(s, 1, 17, 0);

fn t2(s:ints) -> ints =
  let s = p(s,0,115) in let s = p(s,1,104) in let s = p(s,2,97) in let s = p(s,3,114) in let s = p(s,4,101) in let s = p(s,5,66) in
  let s = p(s,6,117) in let s = p(s,7,110) in let s = p(s,8,100) in let s = p(s,9,108) in let s = p(s,10,101) in let s = p(s,11,115) in
  let s = p(s,12,87) in let s = p(s,13,105) in let s = p(s,14,116) in let s = p(s,15,104) in let s = p(s,16,80) in let s = p(s,17,101) in
  let s = p(s,18,101) in let s = p(s,19,114) in let s = p(s,20,115) in let s = p(s,21,32) in let s = p(s,22,61) in let s = p(s,23,32) in
  let s = p(s,24,116) in let s = p(s,25,114) in let s = p(s,26,117) in let s = p(s,27,101) in let s = p(s,28,10) in
  run_case(s, 2, 29, 0);

fn t3(s:ints) -> ints =
  let s = p(s,0,114) in let s = p(s,1,101) in let s = p(s,2,112) in let s = p(s,3,108) in let s = p(s,4,105) in let s = p(s,5,99) in
  let s = p(s,6,97) in let s = p(s,7,116) in let s = p(s,8,105) in let s = p(s,9,111) in let s = p(s,10,110) in let s = p(s,11,87) in
  let s = p(s,12,104) in let s = p(s,13,105) in let s = p(s,14,116) in let s = p(s,15,101) in let s = p(s,16,108) in let s = p(s,17,105) in
  let s = p(s,18,115) in let s = p(s,19,116) in let s = p(s,20,32) in let s = p(s,21,61) in let s = p(s,22,32) in let s = p(s,23,42) in
  let s = p(s,24,46) in let s = p(s,25,99) in let s = p(s,26,111) in let s = p(s,27,110) in let s = p(s,28,102) in let s = p(s,29,10) in
  run_case(s, 3, 30, 0);

fn t4(s:ints) -> ints =
  let s = p(s,0,114) in let s = p(s,1,101) in let s = p(s,2,112) in let s = p(s,3,108) in let s = p(s,4,105) in let s = p(s,5,99) in
  let s = p(s,6,97) in let s = p(s,7,116) in let s = p(s,8,105) in let s = p(s,9,111) in let s = p(s,10,110) in let s = p(s,11,66) in
  let s = p(s,12,108) in let s = p(s,13,97) in let s = p(s,14,99) in let s = p(s,15,107) in let s = p(s,16,108) in let s = p(s,17,105) in
  let s = p(s,18,115) in let s = p(s,19,116) in let s = p(s,20,32) in let s = p(s,21,61) in let s = p(s,22,32) in let s = p(s,23,42) in
  let s = p(s,24,46) in let s = p(s,25,116) in let s = p(s,26,109) in let s = p(s,27,112) in let s = p(s,28,10) in
  run_case(s, 4, 29, 0);

fn t5(s:ints) -> ints =
  let s = p(s,0,99) in let s = p(s,1,111) in let s = p(s,2,110) in let s = p(s,3,110) in let s = p(s,4,101) in let s = p(s,5,99) in
  let s = p(s,6,116) in let s = p(s,7,105) in let s = p(s,8,111) in let s = p(s,9,110) in let s = p(s,10,84) in let s = p(s,11,105) in
  let s = p(s,12,109) in let s = p(s,13,101) in let s = p(s,14,111) in let s = p(s,15,117) in let s = p(s,16,116) in let s = p(s,17,32) in
  let s = p(s,18,61) in let s = p(s,19,32) in let s = p(s,20,49) in let s = p(s,21,48) in let s = p(s,22,10) in
  run_case(s, 5, 23, 0);

fn t6(s:ints) -> ints =
  let s = p(s,0,115) in let s = p(s,1,101) in let s = p(s,2,110) in let s = p(s,3,100) in let s = p(s,4,84) in let s = p(s,5,105) in
  let s = p(s,6,109) in let s = p(s,7,101) in let s = p(s,8,111) in let s = p(s,9,117) in let s = p(s,10,116) in let s = p(s,11,32) in
  let s = p(s,12,61) in let s = p(s,13,32) in let s = p(s,14,54) in let s = p(s,15,48) in let s = p(s,16,10) in
  run_case(s, 6, 17, 0);

fn t7(s:ints) -> ints =
  let s = p(s,0,114) in let s = p(s,1,101) in let s = p(s,2,99) in let s = p(s,3,101) in let s = p(s,4,105) in let s = p(s,5,118) in
  let s = p(s,6,101) in let s = p(s,7,84) in let s = p(s,8,105) in let s = p(s,9,109) in let s = p(s,10,101) in let s = p(s,11,111) in
  let s = p(s,12,117) in let s = p(s,13,116) in let s = p(s,14,32) in let s = p(s,15,61) in let s = p(s,16,32) in let s = p(s,17,54) in
  let s = p(s,18,48) in let s = p(s,19,48) in let s = p(s,20,10) in
  run_case(s, 7, 21, 0);

fn t8(s:ints) -> ints =
  let s = p(s,0,115) in let s = p(s,1,116) in let s = p(s,2,97) in let s = p(s,3,116) in let s = p(s,4,117) in let s = p(s,5,115) in
  let s = p(s,6,84) in let s = p(s,7,105) in let s = p(s,8,109) in let s = p(s,9,101) in let s = p(s,10,111) in let s = p(s,11,117) in
  let s = p(s,12,116) in let s = p(s,13,32) in let s = p(s,14,61) in let s = p(s,15,32) in let s = p(s,16,49) in let s = p(s,17,48) in
  let s = p(s,18,10) in
  run_case(s, 8, 19, 0);

fn t9(s:ints) -> ints =
  let s = p(s,0,104) in let s = p(s,1,101) in let s = p(s,2,97) in let s = p(s,3,114) in let s = p(s,4,116) in let s = p(s,5,98) in
  let s = p(s,6,101) in let s = p(s,7,97) in let s = p(s,8,116) in let s = p(s,9,70) in let s = p(s,10,114) in let s = p(s,11,101) in
  let s = p(s,12,113) in let s = p(s,13,117) in let s = p(s,14,101) in let s = p(s,15,110) in let s = p(s,16,99) in let s = p(s,17,121) in
  let s = p(s,18,32) in let s = p(s,19,61) in let s = p(s,20,32) in let s = p(s,21,54) in let s = p(s,22,48) in let s = p(s,23,10) in
  run_case(s, 9, 24, 0);

fn t10(s:ints) -> ints =
  let s = p(s,0,98) in let s = p(s,1,101) in let s = p(s,2,115) in let s = p(s,3,116) in let s = p(s,4,69) in let s = p(s,5,102) in
  let s = p(s,6,102) in let s = p(s,7,111) in let s = p(s,8,114) in let s = p(s,9,116) in let s = p(s,10,83) in let s = p(s,11,101) in
  let s = p(s,12,97) in let s = p(s,13,114) in let s = p(s,14,99) in let s = p(s,15,104) in let s = p(s,16,32) in let s = p(s,17,61) in
  let s = p(s,18,32) in let s = p(s,19,102) in let s = p(s,20,97) in let s = p(s,21,108) in let s = p(s,22,115) in let s = p(s,23,101) in
  let s = p(s,24,10) in
  run_case(s, 10, 25, 0);

fn t11(s:ints) -> ints =
  let s = p(s,0,97) in let s = p(s,1,117) in let s = p(s,2,116) in let s = p(s,3,104) in let s = p(s,4,84) in let s = p(s,5,111) in
  let s = p(s,6,107) in let s = p(s,7,101) in let s = p(s,8,110) in let s = p(s,9,70) in let s = p(s,10,111) in let s = p(s,11,114) in
  let s = p(s,12,80) in let s = p(s,13,101) in let s = p(s,14,101) in let s = p(s,15,114) in let s = p(s,16,32) in let s = p(s,17,61) in
  let s = p(s,18,32) in let s = p(s,19,115) in let s = p(s,20,101) in let s = p(s,21,99) in let s = p(s,22,114) in let s = p(s,23,101) in
  let s = p(s,24,116) in let s = p(s,25,10) in
  run_case(s, 11, 26, 0);

fn t12(s:ints) -> ints =
  let s = p(s,0,91) in let s = p(s,1,100) in let s = p(s,2,105) in let s = p(s,3,115) in let s = p(s,4,116) in let s = p(s,5,114) in
  let s = p(s,6,105) in let s = p(s,7,98) in let s = p(s,8,117) in let s = p(s,9,116) in let s = p(s,10,101) in let s = p(s,11,100) in
  let s = p(s,12,83) in let s = p(s,13,101) in let s = p(s,14,97) in let s = p(s,15,114) in let s = p(s,16,99) in let s = p(s,17,104) in
  let s = p(s,18,93) in let s = p(s,19,10) in let s = p(s,20,115) in let s = p(s,21,101) in let s = p(s,22,114) in let s = p(s,23,118) in
  let s = p(s,24,101) in let s = p(s,25,114) in let s = p(s,26,115) in let s = p(s,27,32) in let s = p(s,28,61) in let s = p(s,29,32) in
  let s = p(s,30,104) in let s = p(s,31,116) in let s = p(s,32,116) in let s = p(s,33,112) in let s = p(s,34,115) in let s = p(s,35,58) in
  let s = p(s,36,47) in let s = p(s,37,47) in let s = p(s,38,112) in let s = p(s,39,49) in let s = p(s,40,58) in let s = p(s,41,56) in
  let s = p(s,42,48) in let s = p(s,43,56) in let s = p(s,44,57) in let s = p(s,45,10) in let s = p(s,46,100) in let s = p(s,47,105) in
  let s = p(s,48,115) in let s = p(s,49,97) in let s = p(s,50,98) in let s = p(s,51,108) in let s = p(s,52,101) in let s = p(s,53,100) in
  let s = p(s,54,32) in let s = p(s,55,61) in let s = p(s,56,32) in let s = p(s,57,48) in let s = p(s,58,10) in
  run_case(s, 12, 59, 0);

fn t13(s:ints) -> ints =
  let s = p(s,0,91) in let s = p(s,1,114) in let s = p(s,2,101) in let s = p(s,3,112) in let s = p(s,4,108) in let s = p(s,5,105) in
  let s = p(s,6,99) in let s = p(s,7,97) in let s = p(s,8,116) in let s = p(s,9,105) in let s = p(s,10,111) in let s = p(s,11,110) in
  let s = p(s,12,83) in let s = p(s,13,101) in let s = p(s,14,116) in let s = p(s,15,116) in let s = p(s,16,105) in let s = p(s,17,110) in
  let s = p(s,18,103) in let s = p(s,19,115) in let s = p(s,20,93) in let s = p(s,21,13) in let s = p(s,22,10) in let s = p(s,23,115) in
  let s = p(s,24,104) in let s = p(s,25,97) in let s = p(s,26,114) in let s = p(s,27,101) in let s = p(s,28,66) in let s = p(s,29,117) in
  let s = p(s,30,110) in let s = p(s,31,100) in let s = p(s,32,108) in let s = p(s,33,101) in let s = p(s,34,115) in let s = p(s,35,87) in
  let s = p(s,36,105) in let s = p(s,37,116) in let s = p(s,38,104) in let s = p(s,39,80) in let s = p(s,40,101) in let s = p(s,41,101) in
  let s = p(s,42,114) in let s = p(s,43,115) in let s = p(s,44,32) in let s = p(s,45,61) in let s = p(s,46,32) in let s = p(s,47,116) in
  let s = p(s,48,114) in let s = p(s,49,117) in let s = p(s,50,101) in let s = p(s,51,13) in let s = p(s,52,10) in
  run_case(s, 13, 53, 0);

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
  let s = p(s,12,110) in let s = p(s,13,116) in let s = p(s,14,10) in let s = p(s,15,115) in let s = p(s,16,116) in let s = p(s,17,97) in
  let s = p(s,18,116) in let s = p(s,19,117) in let s = p(s,20,115) in let s = p(s,21,84) in let s = p(s,22,105) in let s = p(s,23,109) in
  let s = p(s,24,101) in let s = p(s,25,111) in let s = p(s,26,117) in let s = p(s,27,116) in let s = p(s,28,32) in let s = p(s,29,61) in
  let s = p(s,30,32) in let s = p(s,31,49) in let s = p(s,32,53) in let s = p(s,33,10) in
  run_case(s, 15, 34, 0);

fn t16(s:ints) -> ints =
  let s = p(s,0,115) in let s = p(s,1,101) in let s = p(s,2,110) in let s = p(s,3,100) in let s = p(s,4,84) in let s = p(s,5,105) in
  let s = p(s,6,109) in let s = p(s,7,101) in let s = p(s,8,111) in let s = p(s,9,117) in let s = p(s,10,116) in let s = p(s,11,32) in
  let s = p(s,12,61) in let s = p(s,13,32) in let s = p(s,14,51) in let s = p(s,15,48) in let s = p(s,16,32) in let s = p(s,17,59) in
  let s = p(s,18,32) in let s = p(s,19,105) in let s = p(s,20,110) in let s = p(s,21,108) in let s = p(s,22,105) in let s = p(s,23,110) in
  let s = p(s,24,101) in let s = p(s,25,10) in let s = p(s,26,114) in let s = p(s,27,101) in let s = p(s,28,99) in let s = p(s,29,101) in
  let s = p(s,30,105) in let s = p(s,31,118) in let s = p(s,32,101) in let s = p(s,33,84) in let s = p(s,34,105) in let s = p(s,35,109) in
  let s = p(s,36,101) in let s = p(s,37,111) in let s = p(s,38,117) in let s = p(s,39,116) in let s = p(s,40,32) in let s = p(s,41,61) in
  let s = p(s,42,32) in let s = p(s,43,51) in let s = p(s,44,48) in let s = p(s,45,48) in let s = p(s,46,10) in
  run_case(s, 16, 47, 0);

fn t17(s:ints) -> ints =
  let s = p(s,0,32) in let s = p(s,1,32) in let s = p(s,2,98) in let s = p(s,3,101) in let s = p(s,4,115) in let s = p(s,5,116) in
  let s = p(s,6,69) in let s = p(s,7,102) in let s = p(s,8,102) in let s = p(s,9,111) in let s = p(s,10,114) in let s = p(s,11,116) in
  let s = p(s,12,83) in let s = p(s,13,101) in let s = p(s,14,97) in let s = p(s,15,114) in let s = p(s,16,99) in let s = p(s,17,104) in
  let s = p(s,18,32) in let s = p(s,19,32) in let s = p(s,20,32) in let s = p(s,21,61) in let s = p(s,22,32) in let s = p(s,23,32) in
  let s = p(s,24,32) in let s = p(s,25,116) in let s = p(s,26,114) in let s = p(s,27,117) in let s = p(s,28,101) in let s = p(s,29,10) in
  run_case(s, 17, 30, 0);

fn t18(s:ints) -> ints =
  let s = p(s,0,115) in let s = p(s,1,101) in let s = p(s,2,110) in let s = p(s,3,100) in let s = p(s,4,84) in let s = p(s,5,105) in
  let s = p(s,6,109) in let s = p(s,7,101) in let s = p(s,8,111) in let s = p(s,9,117) in let s = p(s,10,116) in let s = p(s,11,61) in
  let s = p(s,12,51) in let s = p(s,13,48) in let s = p(s,14,10) in let s = p(s,15,115) in let s = p(s,16,116) in let s = p(s,17,97) in
  let s = p(s,18,116) in let s = p(s,19,117) in let s = p(s,20,115) in let s = p(s,21,84) in let s = p(s,22,105) in let s = p(s,23,109) in
  let s = p(s,24,101) in let s = p(s,25,111) in let s = p(s,26,117) in let s = p(s,27,116) in let s = p(s,28,61) in let s = p(s,29,53) in
  let s = p(s,30,10) in
  run_case(s, 18, 31, 0);

fn t19(s:ints) -> ints =
  let s = p(s,0,97) in let s = p(s,1,117) in let s = p(s,2,116) in let s = p(s,3,104) in let s = p(s,4,84) in let s = p(s,5,111) in
  let s = p(s,6,107) in let s = p(s,7,101) in let s = p(s,8,110) in let s = p(s,9,70) in let s = p(s,10,111) in let s = p(s,11,114) in
  let s = p(s,12,80) in let s = p(s,13,101) in let s = p(s,14,101) in let s = p(s,15,114) in let s = p(s,16,32) in let s = p(s,17,61) in
  let s = p(s,18,32) in let s = p(s,19,116) in let s = p(s,20,111) in let s = p(s,21,107) in let s = p(s,22,49) in let s = p(s,23,50) in
  let s = p(s,24,51) in
  run_case(s, 19, 25, 0);

fn t20(s:ints) -> ints =
  let s = p(s,0,91) in let s = p(s,1,100) in let s = p(s,2,105) in let s = p(s,3,115) in let s = p(s,4,116) in let s = p(s,5,114) in
  let s = p(s,6,105) in let s = p(s,7,98) in let s = p(s,8,117) in let s = p(s,9,116) in let s = p(s,10,101) in let s = p(s,11,100) in
  let s = p(s,12,83) in let s = p(s,13,101) in let s = p(s,14,97) in let s = p(s,15,114) in let s = p(s,16,99) in let s = p(s,17,104) in
  let s = p(s,18,93) in let s = p(s,19,10) in let s = p(s,20,104) in let s = p(s,21,101) in let s = p(s,22,97) in let s = p(s,23,114) in
  let s = p(s,24,116) in let s = p(s,25,98) in let s = p(s,26,101) in let s = p(s,27,97) in let s = p(s,28,116) in let s = p(s,29,70) in
  let s = p(s,30,114) in let s = p(s,31,101) in let s = p(s,32,113) in let s = p(s,33,117) in let s = p(s,34,101) in let s = p(s,35,110) in
  let s = p(s,36,99) in let s = p(s,37,121) in let s = p(s,38,32) in let s = p(s,39,61) in let s = p(s,40,32) in let s = p(s,41,51) in
  let s = p(s,42,48) in let s = p(s,43,10) in let s = p(s,44,99) in let s = p(s,45,111) in let s = p(s,46,110) in let s = p(s,47,110) in
  let s = p(s,48,101) in let s = p(s,49,99) in let s = p(s,50,116) in let s = p(s,51,105) in let s = p(s,52,111) in let s = p(s,53,110) in
  let s = p(s,54,84) in let s = p(s,55,105) in let s = p(s,56,109) in let s = p(s,57,101) in let s = p(s,58,111) in let s = p(s,59,117) in
  let s = p(s,60,116) in let s = p(s,61,32) in let s = p(s,62,61) in let s = p(s,63,32) in let s = p(s,64,49) in let s = p(s,65,48) in
  let s = p(s,66,10) in
  run_case(s, 20, 67, 0);

fn t21(s:ints) -> ints =
  let s = p(s,0,91) in let s = p(s,1,97) in let s = p(s,2,93) in let s = p(s,3,13) in let s = p(s,4,10) in let s = p(s,5,115) in
  let s = p(s,6,101) in let s = p(s,7,114) in let s = p(s,8,118) in let s = p(s,9,101) in let s = p(s,10,114) in let s = p(s,11,115) in
  let s = p(s,12,61) in let s = p(s,13,112) in let s = p(s,14,49) in let s = p(s,15,13) in let s = p(s,16,10) in let s = p(s,17,100) in
  let s = p(s,18,105) in let s = p(s,19,115) in let s = p(s,20,97) in let s = p(s,21,98) in let s = p(s,22,108) in let s = p(s,23,101) in
  let s = p(s,24,100) in let s = p(s,25,61) in let s = p(s,26,48) in let s = p(s,27,13) in let s = p(s,28,10) in let s = p(s,29,115) in
  let s = p(s,30,104) in let s = p(s,31,97) in let s = p(s,32,114) in let s = p(s,33,101) in let s = p(s,34,66) in let s = p(s,35,117) in
  let s = p(s,36,110) in let s = p(s,37,100) in let s = p(s,38,108) in let s = p(s,39,101) in let s = p(s,40,115) in let s = p(s,41,87) in
  let s = p(s,42,105) in let s = p(s,43,116) in let s = p(s,44,104) in let s = p(s,45,80) in let s = p(s,46,101) in let s = p(s,47,101) in
  let s = p(s,48,114) in let s = p(s,49,115) in let s = p(s,50,61) in let s = p(s,51,49) in let s = p(s,52,13) in let s = p(s,53,10) in
  let s = p(s,54,114) in let s = p(s,55,101) in let s = p(s,56,112) in let s = p(s,57,108) in let s = p(s,58,105) in let s = p(s,59,99) in
  let s = p(s,60,97) in let s = p(s,61,116) in let s = p(s,62,105) in let s = p(s,63,111) in let s = p(s,64,110) in let s = p(s,65,87) in
  let s = p(s,66,104) in let s = p(s,67,105) in let s = p(s,68,116) in let s = p(s,69,101) in let s = p(s,70,108) in let s = p(s,71,105) in
  let s = p(s,72,115) in let s = p(s,73,116) in let s = p(s,74,61) in let s = p(s,75,97) in let s = p(s,76,13) in let s = p(s,77,10) in
  let s = p(s,78,114) in let s = p(s,79,101) in let s = p(s,80,112) in let s = p(s,81,108) in let s = p(s,82,105) in let s = p(s,83,99) in
  let s = p(s,84,97) in let s = p(s,85,116) in let s = p(s,86,105) in let s = p(s,87,111) in let s = p(s,88,110) in let s = p(s,89,66) in
  let s = p(s,90,108) in let s = p(s,91,97) in let s = p(s,92,99) in let s = p(s,93,107) in let s = p(s,94,108) in let s = p(s,95,105) in
  let s = p(s,96,115) in let s = p(s,97,116) in let s = p(s,98,61) in let s = p(s,99,98) in let s = p(s,100,13) in let s = p(s,101,10) in
  let s = p(s,102,99) in let s = p(s,103,111) in let s = p(s,104,110) in let s = p(s,105,110) in let s = p(s,106,101) in let s = p(s,107,99) in
  let s = p(s,108,116) in let s = p(s,109,105) in let s = p(s,110,111) in let s = p(s,111,110) in let s = p(s,112,84) in let s = p(s,113,105) in
  let s = p(s,114,109) in let s = p(s,115,101) in let s = p(s,116,111) in let s = p(s,117,117) in let s = p(s,118,116) in let s = p(s,119,61) in
  let s = p(s,120,49) in let s = p(s,121,48) in let s = p(s,122,13) in let s = p(s,123,10) in
  run_case(s, 21, 124, 0);

fn t22(s:ints) -> ints =
  let s = p(s,0,91) in let s = p(s,1,98) in let s = p(s,2,93) in let s = p(s,3,13) in let s = p(s,4,10) in let s = p(s,5,115) in
  let s = p(s,6,101) in let s = p(s,7,110) in let s = p(s,8,100) in let s = p(s,9,84) in let s = p(s,10,105) in let s = p(s,11,109) in
  let s = p(s,12,101) in let s = p(s,13,111) in let s = p(s,14,117) in let s = p(s,15,116) in let s = p(s,16,61) in let s = p(s,17,54) in
  let s = p(s,18,48) in let s = p(s,19,13) in let s = p(s,20,10) in let s = p(s,21,114) in let s = p(s,22,101) in let s = p(s,23,99) in
  let s = p(s,24,101) in let s = p(s,25,105) in let s = p(s,26,118) in let s = p(s,27,101) in let s = p(s,28,84) in let s = p(s,29,105) in
  let s = p(s,30,109) in let s = p(s,31,101) in let s = p(s,32,111) in let s = p(s,33,117) in let s = p(s,34,116) in let s = p(s,35,61) in
  let s = p(s,36,54) in let s = p(s,37,48) in let s = p(s,38,48) in let s = p(s,39,13) in let s = p(s,40,10) in let s = p(s,41,115) in
  let s = p(s,42,116) in let s = p(s,43,97) in let s = p(s,44,116) in let s = p(s,45,117) in let s = p(s,46,115) in let s = p(s,47,84) in
  let s = p(s,48,105) in let s = p(s,49,109) in let s = p(s,50,101) in let s = p(s,51,111) in let s = p(s,52,117) in let s = p(s,53,116) in
  let s = p(s,54,61) in let s = p(s,55,49) in let s = p(s,56,48) in let s = p(s,57,13) in let s = p(s,58,10) in let s = p(s,59,104) in
  let s = p(s,60,101) in let s = p(s,61,97) in let s = p(s,62,114) in let s = p(s,63,116) in let s = p(s,64,98) in let s = p(s,65,101) in
  let s = p(s,66,97) in let s = p(s,67,116) in let s = p(s,68,70) in let s = p(s,69,114) in let s = p(s,70,101) in let s = p(s,71,113) in
  let s = p(s,72,117) in let s = p(s,73,101) in let s = p(s,74,110) in let s = p(s,75,99) in let s = p(s,76,121) in let s = p(s,77,61) in
  let s = p(s,78,54) in let s = p(s,79,48) in let s = p(s,80,13) in let s = p(s,81,10) in let s = p(s,82,98) in let s = p(s,83,101) in
  let s = p(s,84,115) in let s = p(s,85,116) in let s = p(s,86,69) in let s = p(s,87,102) in let s = p(s,88,102) in let s = p(s,89,111) in
  let s = p(s,90,114) in let s = p(s,91,116) in let s = p(s,92,83) in let s = p(s,93,101) in let s = p(s,94,97) in let s = p(s,95,114) in
  let s = p(s,96,99) in let s = p(s,97,104) in let s = p(s,98,61) in let s = p(s,99,48) in let s = p(s,100,13) in let s = p(s,101,10) in
  let s = p(s,102,97) in let s = p(s,103,117) in let s = p(s,104,116) in let s = p(s,105,104) in let s = p(s,106,84) in let s = p(s,107,111) in
  let s = p(s,108,107) in let s = p(s,109,101) in let s = p(s,110,110) in let s = p(s,111,70) in let s = p(s,112,111) in let s = p(s,113,114) in
  let s = p(s,114,80) in let s = p(s,115,101) in let s = p(s,116,101) in let s = p(s,117,114) in let s = p(s,118,61) in let s = p(s,119,116) in
  let s = p(s,120,13) in let s = p(s,121,10) in
  run_case(s, 22, 122, 0);

fn t23(s:ints) -> ints =
  let s = p(s,0,83) in let s = p(s,1,69) in let s = p(s,2,82) in let s = p(s,3,86) in let s = p(s,4,69) in let s = p(s,5,82) in
  let s = p(s,6,83) in let s = p(s,7,32) in let s = p(s,8,61) in let s = p(s,9,32) in let s = p(s,10,112) in let s = p(s,11,49) in
  let s = p(s,12,10) in
  run_case(s, 23, 13, 5);

fn t24(s:ints) -> ints =
  let s = p(s,0,117) in let s = p(s,1,110) in let s = p(s,2,107) in let s = p(s,3,110) in let s = p(s,4,111) in let s = p(s,5,119) in
  let s = p(s,6,110) in let s = p(s,7,75) in let s = p(s,8,101) in let s = p(s,9,121) in let s = p(s,10,32) in let s = p(s,11,61) in
  let s = p(s,12,32) in let s = p(s,13,49) in let s = p(s,14,10) in
  run_case(s, 24, 15, 5);

fn t25(s:ints) -> ints =
  let s = p(s,0,115) in let s = p(s,1,101) in let s = p(s,2,114) in let s = p(s,3,118) in let s = p(s,4,101) in let s = p(s,5,114) in
  let s = p(s,6,115) in let s = p(s,7,69) in let s = p(s,8,120) in let s = p(s,9,116) in let s = p(s,10,114) in let s = p(s,11,97) in
  let s = p(s,12,32) in let s = p(s,13,61) in let s = p(s,14,32) in let s = p(s,15,112) in let s = p(s,16,49) in let s = p(s,17,10) in
  run_case(s, 25, 18, 5);

fn t26(s:ints) -> ints =
  let s = p(s,0,115) in let s = p(s,1,114) in let s = p(s,2,118) in let s = p(s,3,32) in let s = p(s,4,61) in let s = p(s,5,32) in
  let s = p(s,6,112) in let s = p(s,7,49) in let s = p(s,8,10) in
  run_case(s, 26, 9, 5);

fn t27(s:ints) -> ints =
  let s = p(s,0,115) in let s = p(s,1,101) in let s = p(s,2,114) in let s = p(s,3,118) in let s = p(s,4,101) in let s = p(s,5,114) in
  let s = p(s,6,115) in let s = p(s,7,32) in let s = p(s,8,61) in let s = p(s,9,32) in let s = p(s,10,112) in let s = p(s,11,49) in
  let s = p(s,12,10) in let s = p(s,13,115) in let s = p(s,14,101) in let s = p(s,15,114) in let s = p(s,16,118) in let s = p(s,17,101) in
  let s = p(s,18,114) in let s = p(s,19,115) in let s = p(s,20,32) in let s = p(s,21,61) in let s = p(s,22,32) in let s = p(s,23,112) in
  let s = p(s,24,50) in let s = p(s,25,10) in
  run_case(s, 27, 26, 6);

fn t28(s:ints) -> ints =
  let s = p(s,0,100) in let s = p(s,1,105) in let s = p(s,2,115) in let s = p(s,3,97) in let s = p(s,4,98) in let s = p(s,5,108) in
  let s = p(s,6,101) in let s = p(s,7,100) in let s = p(s,8,32) in let s = p(s,9,61) in let s = p(s,10,32) in let s = p(s,11,48) in
  let s = p(s,12,10) in let s = p(s,13,115) in let s = p(s,14,101) in let s = p(s,15,110) in let s = p(s,16,100) in let s = p(s,17,84) in
  let s = p(s,18,105) in let s = p(s,19,109) in let s = p(s,20,101) in let s = p(s,21,111) in let s = p(s,22,117) in let s = p(s,23,116) in
  let s = p(s,24,32) in let s = p(s,25,61) in let s = p(s,26,32) in let s = p(s,27,54) in let s = p(s,28,48) in let s = p(s,29,10) in
  let s = p(s,30,100) in let s = p(s,31,105) in let s = p(s,32,115) in let s = p(s,33,97) in let s = p(s,34,98) in let s = p(s,35,108) in
  let s = p(s,36,101) in let s = p(s,37,100) in let s = p(s,38,32) in let s = p(s,39,61) in let s = p(s,40,32) in let s = p(s,41,49) in
  let s = p(s,42,10) in
  run_case(s, 28, 43, 6);

fn t29(s:ints) -> ints =
  let s = p(s,0,115) in let s = p(s,1,116) in let s = p(s,2,97) in let s = p(s,3,116) in let s = p(s,4,117) in let s = p(s,5,115) in
  let s = p(s,6,84) in let s = p(s,7,105) in let s = p(s,8,109) in let s = p(s,9,101) in let s = p(s,10,111) in let s = p(s,11,117) in
  let s = p(s,12,116) in let s = p(s,13,32) in let s = p(s,14,61) in let s = p(s,15,32) in let s = p(s,16,53) in let s = p(s,17,10) in
  let s = p(s,18,115) in let s = p(s,19,116) in let s = p(s,20,97) in let s = p(s,21,116) in let s = p(s,22,117) in let s = p(s,23,115) in
  let s = p(s,24,84) in let s = p(s,25,105) in let s = p(s,26,109) in let s = p(s,27,101) in let s = p(s,28,111) in let s = p(s,29,117) in
  let s = p(s,30,116) in let s = p(s,31,32) in let s = p(s,32,61) in let s = p(s,33,32) in let s = p(s,34,49) in let s = p(s,35,48) in
  let s = p(s,36,10) in
  run_case(s, 29, 37, 6);

fn t30(s:ints) -> ints =
  let s = p(s,0,98) in let s = p(s,1,101) in let s = p(s,2,115) in let s = p(s,3,116) in let s = p(s,4,69) in let s = p(s,5,102) in
  let s = p(s,6,102) in let s = p(s,7,111) in let s = p(s,8,114) in let s = p(s,9,116) in let s = p(s,10,83) in let s = p(s,11,101) in
  let s = p(s,12,97) in let s = p(s,13,114) in let s = p(s,14,99) in let s = p(s,15,104) in let s = p(s,16,32) in let s = p(s,17,61) in
  let s = p(s,18,32) in let s = p(s,19,48) in let s = p(s,20,13) in let s = p(s,21,10) in let s = p(s,22,100) in let s = p(s,23,105) in
  let s = p(s,24,115) in let s = p(s,25,97) in let s = p(s,26,98) in let s = p(s,27,108) in let s = p(s,28,101) in let s = p(s,29,100) in
  let s = p(s,30,32) in let s = p(s,31,61) in let s = p(s,32,32) in let s = p(s,33,48) in let s = p(s,34,13) in let s = p(s,35,10) in
  let s = p(s,36,98) in let s = p(s,37,101) in let s = p(s,38,115) in let s = p(s,39,116) in let s = p(s,40,69) in let s = p(s,41,102) in
  let s = p(s,42,102) in let s = p(s,43,111) in let s = p(s,44,114) in let s = p(s,45,116) in let s = p(s,46,83) in let s = p(s,47,101) in
  let s = p(s,48,97) in let s = p(s,49,114) in let s = p(s,50,99) in let s = p(s,51,104) in let s = p(s,52,32) in let s = p(s,53,61) in
  let s = p(s,54,32) in let s = p(s,55,49) in let s = p(s,56,13) in let s = p(s,57,10) in
  run_case(s, 30, 58, 6);

fn t31(s:ints) -> ints =
  let s = p(s,0,114) in let s = p(s,1,101) in let s = p(s,2,99) in let s = p(s,3,101) in let s = p(s,4,105) in let s = p(s,5,118) in
  let s = p(s,6,101) in let s = p(s,7,84) in let s = p(s,8,105) in let s = p(s,9,109) in let s = p(s,10,101) in let s = p(s,11,111) in
  let s = p(s,12,117) in let s = p(s,13,116) in let s = p(s,14,32) in let s = p(s,15,61) in let s = p(s,16,32) in let s = p(s,17,49) in
  let s = p(s,18,48) in let s = p(s,19,48) in let s = p(s,20,10) in let s = p(s,21,114) in let s = p(s,22,101) in let s = p(s,23,99) in
  let s = p(s,24,101) in let s = p(s,25,105) in let s = p(s,26,118) in let s = p(s,27,101) in let s = p(s,28,84) in let s = p(s,29,105) in
  let s = p(s,30,109) in let s = p(s,31,101) in let s = p(s,32,111) in let s = p(s,33,117) in let s = p(s,34,116) in let s = p(s,35,32) in
  let s = p(s,36,61) in let s = p(s,37,32) in let s = p(s,38,50) in let s = p(s,39,48) in let s = p(s,40,48) in let s = p(s,41,10) in
  run_case(s, 31, 42, 6);

fn t32(s:ints) -> ints =
  let s = p(s,0,9) in let s = p(s,1,115) in let s = p(s,2,101) in let s = p(s,3,114) in let s = p(s,4,118) in let s = p(s,5,101) in
  let s = p(s,6,114) in let s = p(s,7,115) in let s = p(s,8,32) in let s = p(s,9,61) in let s = p(s,10,32) in let s = p(s,11,112) in
  let s = p(s,12,49) in let s = p(s,13,10) in
  run_case(s, 32, 14, 2);

fn t33(s:ints) -> ints =
  let s = p(s,0,100) in let s = p(s,1,105) in let s = p(s,2,115) in let s = p(s,3,97) in let s = p(s,4,98) in let s = p(s,5,108) in
  let s = p(s,6,101) in let s = p(s,7,100) in let s = p(s,8,32) in let s = p(s,9,61) in let s = p(s,10,9) in let s = p(s,11,48) in
  let s = p(s,12,10) in
  run_case(s, 33, 13, 2);

fn t34(s:ints) -> ints =
  let s = p(s,0,115) in let s = p(s,1,101) in let s = p(s,2,114) in let s = p(s,3,118) in let s = p(s,4,101) in let s = p(s,5,114) in
  let s = p(s,6,115) in let s = p(s,7,32) in let s = p(s,8,61) in let s = p(s,9,32) in let s = p(s,10,112) in let s = p(s,11,49) in
  let s = p(s,12,1) in let s = p(s,13,10) in
  run_case(s, 34, 14, 1);

fn t35(s:ints) -> ints =
  let s = p(s,0,100) in let s = p(s,1,105) in let s = p(s,2,115) in let s = p(s,3,97) in let s = p(s,4,98) in let s = p(s,5,108) in
  let s = p(s,6,101) in let s = p(s,7,100) in let s = p(s,8,32) in let s = p(s,9,61) in let s = p(s,10,32) in let s = p(s,11,7) in
  let s = p(s,12,48) in let s = p(s,13,10) in
  run_case(s, 35, 14, 1);

fn t36(s:ints) -> ints =
  let s = p(s,0,115) in let s = p(s,1,101) in let s = p(s,2,110) in let s = p(s,3,100) in let s = p(s,4,84) in let s = p(s,5,105) in
  let s = p(s,6,109) in let s = p(s,7,101) in let s = p(s,8,111) in let s = p(s,9,117) in let s = p(s,10,116) in let s = p(s,11,32) in
  let s = p(s,12,61) in let s = p(s,13,32) in let s = p(s,14,27) in let s = p(s,15,54) in let s = p(s,16,48) in let s = p(s,17,10) in
  run_case(s, 36, 18, 1);

fn t37(s:ints) -> ints =
  let s = p(s,0,115) in let s = p(s,1,116) in let s = p(s,2,97) in let s = p(s,3,116) in let s = p(s,4,117) in let s = p(s,5,115) in
  let s = p(s,6,84) in let s = p(s,7,105) in let s = p(s,8,109) in let s = p(s,9,101) in let s = p(s,10,111) in let s = p(s,11,117) in
  let s = p(s,12,116) in let s = p(s,13,32) in let s = p(s,14,61) in let s = p(s,15,32) in let s = p(s,16,49) in let s = p(s,17,127) in
  let s = p(s,18,10) in
  run_case(s, 37, 19, 1);

fn t38(s:ints) -> ints =
  let s = p(s,0,100) in let s = p(s,1,105) in let s = p(s,2,115) in let s = p(s,3,97) in let s = p(s,4,98) in let s = p(s,5,108) in
  let s = p(s,6,101) in let s = p(s,7,100) in let s = p(s,8,32) in let s = p(s,9,61) in let s = p(s,10,32) in let s = p(s,11,48) in
  let s = p(s,12,13) in let s = p(s,13,115) in let s = p(s,14,101) in let s = p(s,15,114) in let s = p(s,16,118) in let s = p(s,17,101) in
  let s = p(s,18,114) in let s = p(s,19,115) in let s = p(s,20,32) in let s = p(s,21,61) in let s = p(s,22,32) in let s = p(s,23,112) in
  let s = p(s,24,49) in let s = p(s,25,10) in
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
  let s = p(s,12,108) in let s = p(s,13,121) in let s = p(s,14,10) in let s = p(s,15,91) in let s = p(s,16,100) in let s = p(s,17,105) in
  let s = p(s,18,115) in let s = p(s,19,116) in let s = p(s,20,114) in let s = p(s,21,105) in let s = p(s,22,98) in let s = p(s,23,117) in
  let s = p(s,24,116) in let s = p(s,25,101) in let s = p(s,26,100) in let s = p(s,27,83) in let s = p(s,28,101) in let s = p(s,29,97) in
  let s = p(s,30,114) in let s = p(s,31,99) in let s = p(s,32,104) in let s = p(s,33,93) in let s = p(s,34,10) in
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
  wr(s, 7, 1397769299);

fn main(s:ints) -> ints =
  finish_main(iterate(sum_pass_step, 44, wr(run_all_d(run_all_c(run_all_b(run_all_a(s)))), 1, 0), 0));
