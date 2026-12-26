// splunk_outputs_conf_hdr_pure_gs_gate.gs
// Pure-GS zero-libc ELF64 validator for Splunk outputs.conf forwarder config headers.
// Allowlisted stanzas/keys (12):
//   1  tcpout                 (bit 1)
//   2  defaultGroup           (bit 2)
//   3  server                 (bit 4)
//   4  compressed             (bit 8)
//   5  sslCertPath            (bit 16)
//   6  sslPassword            (bit 32)
//   7  sslRootCAPath          (bit 64)
//   8  sslVerifyServerCert    (bit 128)
//   9  maxQueueSize           (bit 256)
//  10  autoLB                 (bit 512)
//  11  autoLBFrequency        (bit 1024)
//  12  dropEventsOnQueueFull  (bit 2048)
// Magic header: 0x53504F55 ("SPOU" = 1397772117)

fn rd(s:ints, i:int) -> int = ints_get(s, i, 0);
fn wr(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn is_key_char(c:int) -> int =
  ((c >= 97) && (c <= 122)) ? 1 :
  ((c >= 65) && (c <= 90)) ? 1 :
  ((c >= 48) && (c <= 57)) ? 1 :
  (c == 95) ? 1 : (c == 45) ? 1 : 0;

fn kb(s:ints, j:int) -> int = rd(s, 216 + j);

fn is_k1(s:ints, l:int) -> int =
  (l != 6) ? 0 :
  ((kb(s,0)==116)&&(kb(s,1)==99)&&(kb(s,2)==112)&&(kb(s,3)==111)&&(kb(s,4)==117)&&
   (kb(s,5)==116)) ? 1 : 0;

fn is_k2(s:ints, l:int) -> int =
  (l != 12) ? 0 :
  ((kb(s,0)==100)&&(kb(s,1)==101)&&(kb(s,2)==102)&&(kb(s,3)==97)&&(kb(s,4)==117)&&
   (kb(s,5)==108)&&(kb(s,6)==116)&&(kb(s,7)==71)&&(kb(s,8)==114)&&(kb(s,9)==111)&&
   (kb(s,10)==117)&&(kb(s,11)==112)) ? 1 : 0;

fn is_k3(s:ints, l:int) -> int =
  (l != 6) ? 0 :
  ((kb(s,0)==115)&&(kb(s,1)==101)&&(kb(s,2)==114)&&(kb(s,3)==118)&&(kb(s,4)==101)&&
   (kb(s,5)==114)) ? 1 : 0;

fn is_k4(s:ints, l:int) -> int =
  (l != 10) ? 0 :
  ((kb(s,0)==99)&&(kb(s,1)==111)&&(kb(s,2)==109)&&(kb(s,3)==112)&&(kb(s,4)==114)&&
   (kb(s,5)==101)&&(kb(s,6)==115)&&(kb(s,7)==115)&&(kb(s,8)==101)&&(kb(s,9)==100)) ? 1 : 0;

fn is_k5(s:ints, l:int) -> int =
  (l != 11) ? 0 :
  ((kb(s,0)==115)&&(kb(s,1)==115)&&(kb(s,2)==108)&&(kb(s,3)==67)&&(kb(s,4)==101)&&
   (kb(s,5)==114)&&(kb(s,6)==116)&&(kb(s,7)==80)&&(kb(s,8)==97)&&(kb(s,9)==116)&&
   (kb(s,10)==104)) ? 1 : 0;

fn is_k6(s:ints, l:int) -> int =
  (l != 11) ? 0 :
  ((kb(s,0)==115)&&(kb(s,1)==115)&&(kb(s,2)==108)&&(kb(s,3)==80)&&(kb(s,4)==97)&&
   (kb(s,5)==115)&&(kb(s,6)==115)&&(kb(s,7)==119)&&(kb(s,8)==111)&&(kb(s,9)==114)&&
   (kb(s,10)==100)) ? 1 : 0;

fn is_k7(s:ints, l:int) -> int =
  (l != 13) ? 0 :
  ((kb(s,0)==115)&&(kb(s,1)==115)&&(kb(s,2)==108)&&(kb(s,3)==82)&&(kb(s,4)==111)&&
   (kb(s,5)==111)&&(kb(s,6)==116)&&(kb(s,7)==67)&&(kb(s,8)==65)&&(kb(s,9)==80)&&
   (kb(s,10)==97)&&(kb(s,11)==116)&&(kb(s,12)==104)) ? 1 : 0;

fn is_k8(s:ints, l:int) -> int =
  (l != 19) ? 0 :
  ((kb(s,0)==115)&&(kb(s,1)==115)&&(kb(s,2)==108)&&(kb(s,3)==86)&&(kb(s,4)==101)&&
   (kb(s,5)==114)&&(kb(s,6)==105)&&(kb(s,7)==102)&&(kb(s,8)==121)&&(kb(s,9)==83)&&
   (kb(s,10)==101)&&(kb(s,11)==114)&&(kb(s,12)==118)&&(kb(s,13)==101)&&(kb(s,14)==114)&&
   (kb(s,15)==67)&&(kb(s,16)==101)&&(kb(s,17)==114)&&(kb(s,18)==116)) ? 1 : 0;

fn is_k9(s:ints, l:int) -> int =
  (l != 12) ? 0 :
  ((kb(s,0)==109)&&(kb(s,1)==97)&&(kb(s,2)==120)&&(kb(s,3)==81)&&(kb(s,4)==117)&&
   (kb(s,5)==101)&&(kb(s,6)==117)&&(kb(s,7)==101)&&(kb(s,8)==83)&&(kb(s,9)==105)&&
   (kb(s,10)==122)&&(kb(s,11)==101)) ? 1 : 0;

fn is_k10(s:ints, l:int) -> int =
  (l != 6) ? 0 :
  ((kb(s,0)==97)&&(kb(s,1)==117)&&(kb(s,2)==116)&&(kb(s,3)==111)&&(kb(s,4)==76)&&
   (kb(s,5)==66)) ? 1 : 0;

fn is_k11(s:ints, l:int) -> int =
  (l != 15) ? 0 :
  ((kb(s,0)==97)&&(kb(s,1)==117)&&(kb(s,2)==116)&&(kb(s,3)==111)&&(kb(s,4)==76)&&
   (kb(s,5)==66)&&(kb(s,6)==70)&&(kb(s,7)==114)&&(kb(s,8)==101)&&(kb(s,9)==113)&&
   (kb(s,10)==117)&&(kb(s,11)==101)&&(kb(s,12)==110)&&(kb(s,13)==99)&&(kb(s,14)==121)) ? 1 : 0;

fn is_k12(s:ints, l:int) -> int =
  (l != 21) ? 0 :
  ((kb(s,0)==100)&&(kb(s,1)==114)&&(kb(s,2)==111)&&(kb(s,3)==112)&&(kb(s,4)==69)&&
   (kb(s,5)==118)&&(kb(s,6)==101)&&(kb(s,7)==110)&&(kb(s,8)==116)&&(kb(s,9)==115)&&
   (kb(s,10)==79)&&(kb(s,11)==110)&&(kb(s,12)==81)&&(kb(s,13)==117)&&(kb(s,14)==101)&&
   (kb(s,15)==117)&&(kb(s,16)==101)&&(kb(s,17)==70)&&(kb(s,18)==117)&&(kb(s,19)==108)&&
   (kb(s,20)==108)) ? 1 : 0;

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
//   4: reading stanza name after '[' (stops at ':' or ']')
//   5: saw CR (must be followed by LF)
//   6: after key whitespace, expecting '='
//   7: inside [tcpout:group] after ':', waiting for ']'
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
  let commit_kv = ((err == 0) && (cerr == 0) && ((mode == 1) || (mode == 6)) && (c == 61)) ? 1 : 0 in
  let commit_stanza = ((err == 0) && (cerr == 0) && (mode == 4) && ((c == 93) || (c == 58))) ? 1 : 0 in
  let commit = ((commit_kv == 1) || (commit_stanza == 1)) ? 1 : 0 in
  let kid = (commit == 1) ? classify_key(s, klen) : 0 in
  let b = bit_of(kid) in
  let dup = (commit == 1) ? is_bit_set(mask, b) : 0 in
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
      (((c == 93) || (c == 58)) ? ((kid != 1) ? 5 : ((dup == 1) ? 6 : 0)) :
       ((c == 10) || (c == 13)) ? 4 :
       (is_key_char(c) == 1) ? ((klen >= 31) ? 5 : 0) : 3) :
    (mode == 7) ?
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
    (mode == 4) ? ((c == 93) ? 2 : (c == 58) ? 7 : 4) :
    (mode == 7) ? ((c == 93) ? 2 : 7) :
    (mode == 2) ? ((c == 10) ? 0 : (c == 13) ? 5 : ((c == 35) || (c == 59)) ? 3 : 2) :
    (mode == 3) ? ((c == 10) ? 0 : (c == 13) ? 5 : 3) : mode in
  let store_idx =
    ((new_err == 0) && (mode == 0) && (is_key_char(c) == 1)) ? 216 :
    ((new_err == 0) && ((mode == 1) || (mode == 4)) && (is_key_char(c) == 1) && (klen < 31)) ? (216 + klen) :
    247 in
  let store_val = (store_idx == 247) ? 0 : c in
  let new_klen =
    (new_err != 0) ? klen :
    ((mode == 0) && (c == 91)) ? 0 :
    ((mode == 0) && (is_key_char(c) == 1)) ? 1 :
    (commit == 1) ? 0 :
    (((mode == 1) || (mode == 4)) && (is_key_char(c) == 1)) ? (klen + 1) : klen in
  let staged_bit = ((new_err == 0) && (commit == 1)) ? b : 0 in
  let new_kcnt = ((new_err == 0) && (commit == 1)) ? (kcnt + 1) : kcnt in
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
    ((mode == 1) || (mode == 4) || (mode == 6) || (mode == 7)) ? 4 :
    (mode == 5) ? 7 :
    (kcnt == 0) ? 8 : 0 in
  let ok = (final_err == exp) ? 1 : 0 in
  let s = wr(s, 260 + tid, final_err) in
  wr(s, 320 + tid, ok);

fn run_case(s:ints, tid:int, n:int, exp:int) -> ints =
  finish_validate(iterate(step_byte, n, reset_state(s), 0), tid, exp);

fn p(s:ints, i:int, v:int) -> ints = wr(s, 16 + i, v);

fn t0(s:ints) -> ints =
  let s = p(s,0,91) in let s = p(s,1,116) in let s = p(s,2,99) in let s = p(s,3,112) in let s = p(s,4,111) in let s = p(s,5,117) in
  let s = p(s,6,116) in let s = p(s,7,93) in let s = p(s,8,10) in
  run_case(s, 0, 9, 0);

fn t1(s:ints) -> ints =
  let s = p(s,0,100) in let s = p(s,1,101) in let s = p(s,2,102) in let s = p(s,3,97) in let s = p(s,4,117) in let s = p(s,5,108) in
  let s = p(s,6,116) in let s = p(s,7,71) in let s = p(s,8,114) in let s = p(s,9,111) in let s = p(s,10,117) in let s = p(s,11,112) in
  let s = p(s,12,32) in let s = p(s,13,61) in let s = p(s,14,32) in let s = p(s,15,105) in let s = p(s,16,100) in let s = p(s,17,120) in
  let s = p(s,18,95) in let s = p(s,19,103) in let s = p(s,20,114) in let s = p(s,21,112) in let s = p(s,22,10) in
  run_case(s, 1, 23, 0);

fn t2(s:ints) -> ints =
  let s = p(s,0,115) in let s = p(s,1,101) in let s = p(s,2,114) in let s = p(s,3,118) in let s = p(s,4,101) in let s = p(s,5,114) in
  let s = p(s,6,32) in let s = p(s,7,61) in let s = p(s,8,32) in let s = p(s,9,49) in let s = p(s,10,48) in let s = p(s,11,46) in
  let s = p(s,12,48) in let s = p(s,13,46) in let s = p(s,14,48) in let s = p(s,15,46) in let s = p(s,16,49) in let s = p(s,17,58) in
  let s = p(s,18,57) in let s = p(s,19,57) in let s = p(s,20,57) in let s = p(s,21,55) in let s = p(s,22,10) in
  run_case(s, 2, 23, 0);

fn t3(s:ints) -> ints =
  let s = p(s,0,99) in let s = p(s,1,111) in let s = p(s,2,109) in let s = p(s,3,112) in let s = p(s,4,114) in let s = p(s,5,101) in
  let s = p(s,6,115) in let s = p(s,7,115) in let s = p(s,8,101) in let s = p(s,9,100) in let s = p(s,10,32) in let s = p(s,11,61) in
  let s = p(s,12,32) in let s = p(s,13,116) in let s = p(s,14,114) in let s = p(s,15,117) in let s = p(s,16,101) in let s = p(s,17,10) in
  run_case(s, 3, 18, 0);

fn t4(s:ints) -> ints =
  let s = p(s,0,115) in let s = p(s,1,115) in let s = p(s,2,108) in let s = p(s,3,67) in let s = p(s,4,101) in let s = p(s,5,114) in
  let s = p(s,6,116) in let s = p(s,7,80) in let s = p(s,8,97) in let s = p(s,9,116) in let s = p(s,10,104) in let s = p(s,11,32) in
  let s = p(s,12,61) in let s = p(s,13,32) in let s = p(s,14,47) in let s = p(s,15,101) in let s = p(s,16,116) in let s = p(s,17,99) in
  let s = p(s,18,47) in let s = p(s,19,115) in let s = p(s,20,115) in let s = p(s,21,108) in let s = p(s,22,47) in let s = p(s,23,99) in
  let s = p(s,24,46) in let s = p(s,25,112) in let s = p(s,26,101) in let s = p(s,27,109) in let s = p(s,28,10) in
  run_case(s, 4, 29, 0);

fn t5(s:ints) -> ints =
  let s = p(s,0,115) in let s = p(s,1,115) in let s = p(s,2,108) in let s = p(s,3,80) in let s = p(s,4,97) in let s = p(s,5,115) in
  let s = p(s,6,115) in let s = p(s,7,119) in let s = p(s,8,111) in let s = p(s,9,114) in let s = p(s,10,100) in let s = p(s,11,32) in
  let s = p(s,12,61) in let s = p(s,13,32) in let s = p(s,14,115) in let s = p(s,15,101) in let s = p(s,16,99) in let s = p(s,17,114) in
  let s = p(s,18,101) in let s = p(s,19,116) in let s = p(s,20,10) in
  run_case(s, 5, 21, 0);

fn t6(s:ints) -> ints =
  let s = p(s,0,115) in let s = p(s,1,115) in let s = p(s,2,108) in let s = p(s,3,82) in let s = p(s,4,111) in let s = p(s,5,111) in
  let s = p(s,6,116) in let s = p(s,7,67) in let s = p(s,8,65) in let s = p(s,9,80) in let s = p(s,10,97) in let s = p(s,11,116) in
  let s = p(s,12,104) in let s = p(s,13,32) in let s = p(s,14,61) in let s = p(s,15,32) in let s = p(s,16,47) in let s = p(s,17,101) in
  let s = p(s,18,116) in let s = p(s,19,99) in let s = p(s,20,47) in let s = p(s,21,115) in let s = p(s,22,115) in let s = p(s,23,108) in
  let s = p(s,24,47) in let s = p(s,25,99) in let s = p(s,26,97) in let s = p(s,27,46) in let s = p(s,28,112) in let s = p(s,29,101) in
  let s = p(s,30,109) in let s = p(s,31,10) in
  run_case(s, 6, 32, 0);

fn t7(s:ints) -> ints =
  let s = p(s,0,115) in let s = p(s,1,115) in let s = p(s,2,108) in let s = p(s,3,86) in let s = p(s,4,101) in let s = p(s,5,114) in
  let s = p(s,6,105) in let s = p(s,7,102) in let s = p(s,8,121) in let s = p(s,9,83) in let s = p(s,10,101) in let s = p(s,11,114) in
  let s = p(s,12,118) in let s = p(s,13,101) in let s = p(s,14,114) in let s = p(s,15,67) in let s = p(s,16,101) in let s = p(s,17,114) in
  let s = p(s,18,116) in let s = p(s,19,32) in let s = p(s,20,61) in let s = p(s,21,32) in let s = p(s,22,116) in let s = p(s,23,114) in
  let s = p(s,24,117) in let s = p(s,25,101) in let s = p(s,26,10) in
  run_case(s, 7, 27, 0);

fn t8(s:ints) -> ints =
  let s = p(s,0,109) in let s = p(s,1,97) in let s = p(s,2,120) in let s = p(s,3,81) in let s = p(s,4,117) in let s = p(s,5,101) in
  let s = p(s,6,117) in let s = p(s,7,101) in let s = p(s,8,83) in let s = p(s,9,105) in let s = p(s,10,122) in let s = p(s,11,101) in
  let s = p(s,12,32) in let s = p(s,13,61) in let s = p(s,14,32) in let s = p(s,15,53) in let s = p(s,16,48) in let s = p(s,17,77) in
  let s = p(s,18,66) in let s = p(s,19,10) in
  run_case(s, 8, 20, 0);

fn t9(s:ints) -> ints =
  let s = p(s,0,97) in let s = p(s,1,117) in let s = p(s,2,116) in let s = p(s,3,111) in let s = p(s,4,76) in let s = p(s,5,66) in
  let s = p(s,6,32) in let s = p(s,7,61) in let s = p(s,8,32) in let s = p(s,9,116) in let s = p(s,10,114) in let s = p(s,11,117) in
  let s = p(s,12,101) in let s = p(s,13,10) in
  run_case(s, 9, 14, 0);

fn t10(s:ints) -> ints =
  let s = p(s,0,97) in let s = p(s,1,117) in let s = p(s,2,116) in let s = p(s,3,111) in let s = p(s,4,76) in let s = p(s,5,66) in
  let s = p(s,6,70) in let s = p(s,7,114) in let s = p(s,8,101) in let s = p(s,9,113) in let s = p(s,10,117) in let s = p(s,11,101) in
  let s = p(s,12,110) in let s = p(s,13,99) in let s = p(s,14,121) in let s = p(s,15,32) in let s = p(s,16,61) in let s = p(s,17,32) in
  let s = p(s,18,51) in let s = p(s,19,48) in let s = p(s,20,10) in
  run_case(s, 10, 21, 0);

fn t11(s:ints) -> ints =
  let s = p(s,0,100) in let s = p(s,1,114) in let s = p(s,2,111) in let s = p(s,3,112) in let s = p(s,4,69) in let s = p(s,5,118) in
  let s = p(s,6,101) in let s = p(s,7,110) in let s = p(s,8,116) in let s = p(s,9,115) in let s = p(s,10,79) in let s = p(s,11,110) in
  let s = p(s,12,81) in let s = p(s,13,117) in let s = p(s,14,101) in let s = p(s,15,117) in let s = p(s,16,101) in let s = p(s,17,70) in
  let s = p(s,18,117) in let s = p(s,19,108) in let s = p(s,20,108) in let s = p(s,21,32) in let s = p(s,22,61) in let s = p(s,23,32) in
  let s = p(s,24,45) in let s = p(s,25,49) in let s = p(s,26,10) in
  run_case(s, 11, 27, 0);

fn t12(s:ints) -> ints =
  let s = p(s,0,35) in let s = p(s,1,32) in let s = p(s,2,115) in let s = p(s,3,112) in let s = p(s,4,108) in let s = p(s,5,117) in
  let s = p(s,6,110) in let s = p(s,7,107) in let s = p(s,8,32) in let s = p(s,9,111) in let s = p(s,10,117) in let s = p(s,11,116) in
  let s = p(s,12,112) in let s = p(s,13,117) in let s = p(s,14,116) in let s = p(s,15,115) in let s = p(s,16,46) in let s = p(s,17,99) in
  let s = p(s,18,111) in let s = p(s,19,110) in let s = p(s,20,102) in let s = p(s,21,10) in let s = p(s,22,91) in let s = p(s,23,116) in
  let s = p(s,24,99) in let s = p(s,25,112) in let s = p(s,26,111) in let s = p(s,27,117) in let s = p(s,28,116) in let s = p(s,29,93) in
  let s = p(s,30,10) in let s = p(s,31,100) in let s = p(s,32,101) in let s = p(s,33,102) in let s = p(s,34,97) in let s = p(s,35,117) in
  let s = p(s,36,108) in let s = p(s,37,116) in let s = p(s,38,71) in let s = p(s,39,114) in let s = p(s,40,111) in let s = p(s,41,117) in
  let s = p(s,42,112) in let s = p(s,43,32) in let s = p(s,44,61) in let s = p(s,45,32) in let s = p(s,46,112) in let s = p(s,47,114) in
  let s = p(s,48,111) in let s = p(s,49,100) in let s = p(s,50,10) in
  run_case(s, 12, 51, 0);

fn t13(s:ints) -> ints =
  let s = p(s,0,59) in let s = p(s,1,32) in let s = p(s,2,115) in let s = p(s,3,101) in let s = p(s,4,109) in let s = p(s,5,105) in
  let s = p(s,6,99) in let s = p(s,7,111) in let s = p(s,8,108) in let s = p(s,9,111) in let s = p(s,10,110) in let s = p(s,11,10) in
  let s = p(s,12,91) in let s = p(s,13,116) in let s = p(s,14,99) in let s = p(s,15,112) in let s = p(s,16,111) in let s = p(s,17,117) in
  let s = p(s,18,116) in let s = p(s,19,58) in let s = p(s,20,112) in let s = p(s,21,114) in let s = p(s,22,111) in let s = p(s,23,100) in
  let s = p(s,24,93) in let s = p(s,25,32) in let s = p(s,26,35) in let s = p(s,27,32) in let s = p(s,28,105) in let s = p(s,29,110) in
  let s = p(s,30,108) in let s = p(s,31,105) in let s = p(s,32,110) in let s = p(s,33,101) in let s = p(s,34,10) in let s = p(s,35,115) in
  let s = p(s,36,101) in let s = p(s,37,114) in let s = p(s,38,118) in let s = p(s,39,101) in let s = p(s,40,114) in let s = p(s,41,32) in
  let s = p(s,42,61) in let s = p(s,43,32) in let s = p(s,44,105) in let s = p(s,45,100) in let s = p(s,46,120) in let s = p(s,47,49) in
  let s = p(s,48,58) in let s = p(s,49,57) in let s = p(s,50,57) in let s = p(s,51,57) in let s = p(s,52,55) in let s = p(s,53,10) in
  run_case(s, 13, 54, 0);

fn t14(s:ints) -> ints =
  let s = p(s,0,91) in let s = p(s,1,116) in let s = p(s,2,99) in let s = p(s,3,112) in let s = p(s,4,111) in let s = p(s,5,117) in
  let s = p(s,6,116) in let s = p(s,7,93) in let s = p(s,8,13) in let s = p(s,9,10) in let s = p(s,10,99) in let s = p(s,11,111) in
  let s = p(s,12,109) in let s = p(s,13,112) in let s = p(s,14,114) in let s = p(s,15,101) in let s = p(s,16,115) in let s = p(s,17,115) in
  let s = p(s,18,101) in let s = p(s,19,100) in let s = p(s,20,32) in let s = p(s,21,61) in let s = p(s,22,32) in let s = p(s,23,102) in
  let s = p(s,24,97) in let s = p(s,25,108) in let s = p(s,26,115) in let s = p(s,27,101) in let s = p(s,28,13) in let s = p(s,29,10) in
  let s = p(s,30,97) in let s = p(s,31,117) in let s = p(s,32,116) in let s = p(s,33,111) in let s = p(s,34,76) in let s = p(s,35,66) in
  let s = p(s,36,32) in let s = p(s,37,61) in let s = p(s,38,32) in let s = p(s,39,116) in let s = p(s,40,114) in let s = p(s,41,117) in
  let s = p(s,42,101) in let s = p(s,43,13) in let s = p(s,44,10) in
  run_case(s, 14, 45, 0);

fn t15(s:ints) -> ints =
  let s = p(s,0,10) in let s = p(s,1,10) in let s = p(s,2,35) in let s = p(s,3,32) in let s = p(s,4,104) in let s = p(s,5,101) in
  let s = p(s,6,97) in let s = p(s,7,100) in let s = p(s,8,101) in let s = p(s,9,114) in let s = p(s,10,10) in let s = p(s,11,10) in
  let s = p(s,12,115) in let s = p(s,13,115) in let s = p(s,14,108) in let s = p(s,15,86) in let s = p(s,16,101) in let s = p(s,17,114) in
  let s = p(s,18,105) in let s = p(s,19,102) in let s = p(s,20,121) in let s = p(s,21,83) in let s = p(s,22,101) in let s = p(s,23,114) in
  let s = p(s,24,118) in let s = p(s,25,101) in let s = p(s,26,114) in let s = p(s,27,67) in let s = p(s,28,101) in let s = p(s,29,114) in
  let s = p(s,30,116) in let s = p(s,31,32) in let s = p(s,32,61) in let s = p(s,33,32) in let s = p(s,34,116) in let s = p(s,35,114) in
  let s = p(s,36,117) in let s = p(s,37,101) in let s = p(s,38,13) in let s = p(s,39,10) in
  run_case(s, 15, 40, 0);

fn t16(s:ints) -> ints =
  let s = p(s,0,32) in let s = p(s,1,32) in let s = p(s,2,109) in let s = p(s,3,97) in let s = p(s,4,120) in let s = p(s,5,81) in
  let s = p(s,6,117) in let s = p(s,7,101) in let s = p(s,8,117) in let s = p(s,9,101) in let s = p(s,10,83) in let s = p(s,11,105) in
  let s = p(s,12,122) in let s = p(s,13,101) in let s = p(s,14,32) in let s = p(s,15,61) in let s = p(s,16,32) in let s = p(s,17,49) in
  let s = p(s,18,48) in let s = p(s,19,77) in let s = p(s,20,66) in let s = p(s,21,10) in let s = p(s,22,32) in let s = p(s,23,32) in
  let s = p(s,24,97) in let s = p(s,25,117) in let s = p(s,26,116) in let s = p(s,27,111) in let s = p(s,28,76) in let s = p(s,29,66) in
  let s = p(s,30,70) in let s = p(s,31,114) in let s = p(s,32,101) in let s = p(s,33,113) in let s = p(s,34,117) in let s = p(s,35,101) in
  let s = p(s,36,110) in let s = p(s,37,99) in let s = p(s,38,121) in let s = p(s,39,32) in let s = p(s,40,61) in let s = p(s,41,32) in
  let s = p(s,42,49) in let s = p(s,43,53) in let s = p(s,44,10) in
  run_case(s, 16, 45, 0);

fn t17(s:ints) -> ints =
  let s = p(s,0,115) in let s = p(s,1,115) in let s = p(s,2,108) in let s = p(s,3,67) in let s = p(s,4,101) in let s = p(s,5,114) in
  let s = p(s,6,116) in let s = p(s,7,80) in let s = p(s,8,97) in let s = p(s,9,116) in let s = p(s,10,104) in let s = p(s,11,61) in
  let s = p(s,12,47) in let s = p(s,13,97) in let s = p(s,14,10) in let s = p(s,15,115) in let s = p(s,16,115) in let s = p(s,17,108) in
  let s = p(s,18,80) in let s = p(s,19,97) in let s = p(s,20,115) in let s = p(s,21,115) in let s = p(s,22,119) in let s = p(s,23,111) in
  let s = p(s,24,114) in let s = p(s,25,100) in let s = p(s,26,61) in let s = p(s,27,112) in let s = p(s,28,10) in let s = p(s,29,115) in
  let s = p(s,30,115) in let s = p(s,31,108) in let s = p(s,32,82) in let s = p(s,33,111) in let s = p(s,34,111) in let s = p(s,35,116) in
  let s = p(s,36,67) in let s = p(s,37,65) in let s = p(s,38,80) in let s = p(s,39,97) in let s = p(s,40,116) in let s = p(s,41,104) in
  let s = p(s,42,61) in let s = p(s,43,47) in let s = p(s,44,99) in let s = p(s,45,97) in let s = p(s,46,10) in
  run_case(s, 17, 47, 0);

fn t18(s:ints) -> ints =
  let s = p(s,0,97) in let s = p(s,1,117) in let s = p(s,2,116) in let s = p(s,3,111) in let s = p(s,4,76) in let s = p(s,5,66) in
  let s = p(s,6,32) in let s = p(s,7,61) in let s = p(s,8,32) in let s = p(s,9,102) in let s = p(s,10,97) in let s = p(s,11,108) in
  let s = p(s,12,115) in let s = p(s,13,101) in
  run_case(s, 18, 14, 0);

fn t19(s:ints) -> ints =
  let s = p(s,0,91) in let s = p(s,1,116) in let s = p(s,2,99) in let s = p(s,3,112) in let s = p(s,4,111) in let s = p(s,5,117) in
  let s = p(s,6,116) in let s = p(s,7,93) in let s = p(s,8,10) in let s = p(s,9,100) in let s = p(s,10,101) in let s = p(s,11,102) in
  let s = p(s,12,97) in let s = p(s,13,117) in let s = p(s,14,108) in let s = p(s,15,116) in let s = p(s,16,71) in let s = p(s,17,114) in
  let s = p(s,18,111) in let s = p(s,19,117) in let s = p(s,20,112) in let s = p(s,21,61) in let s = p(s,22,103) in let s = p(s,23,10) in
  let s = p(s,24,115) in let s = p(s,25,101) in let s = p(s,26,114) in let s = p(s,27,118) in let s = p(s,28,101) in let s = p(s,29,114) in
  let s = p(s,30,61) in let s = p(s,31,115) in let s = p(s,32,10) in let s = p(s,33,99) in let s = p(s,34,111) in let s = p(s,35,109) in
  let s = p(s,36,112) in let s = p(s,37,114) in let s = p(s,38,101) in let s = p(s,39,115) in let s = p(s,40,115) in let s = p(s,41,101) in
  let s = p(s,42,100) in let s = p(s,43,61) in let s = p(s,44,49) in let s = p(s,45,10) in let s = p(s,46,115) in let s = p(s,47,115) in
  let s = p(s,48,108) in let s = p(s,49,67) in let s = p(s,50,101) in let s = p(s,51,114) in let s = p(s,52,116) in let s = p(s,53,80) in
  let s = p(s,54,97) in let s = p(s,55,116) in let s = p(s,56,104) in let s = p(s,57,61) in let s = p(s,58,99) in let s = p(s,59,10) in
  let s = p(s,60,115) in let s = p(s,61,115) in let s = p(s,62,108) in let s = p(s,63,80) in let s = p(s,64,97) in let s = p(s,65,115) in
  let s = p(s,66,115) in let s = p(s,67,119) in let s = p(s,68,111) in let s = p(s,69,114) in let s = p(s,70,100) in let s = p(s,71,61) in
  let s = p(s,72,112) in let s = p(s,73,10) in let s = p(s,74,115) in let s = p(s,75,115) in let s = p(s,76,108) in let s = p(s,77,82) in
  let s = p(s,78,111) in let s = p(s,79,111) in let s = p(s,80,116) in let s = p(s,81,67) in let s = p(s,82,65) in let s = p(s,83,80) in
  let s = p(s,84,97) in let s = p(s,85,116) in let s = p(s,86,104) in let s = p(s,87,61) in let s = p(s,88,114) in let s = p(s,89,10) in
  let s = p(s,90,115) in let s = p(s,91,115) in let s = p(s,92,108) in let s = p(s,93,86) in let s = p(s,94,101) in let s = p(s,95,114) in
  let s = p(s,96,105) in let s = p(s,97,102) in let s = p(s,98,121) in let s = p(s,99,83) in let s = p(s,100,101) in let s = p(s,101,114) in
  let s = p(s,102,118) in let s = p(s,103,101) in let s = p(s,104,114) in let s = p(s,105,67) in let s = p(s,106,101) in let s = p(s,107,114) in
  let s = p(s,108,116) in let s = p(s,109,61) in let s = p(s,110,49) in let s = p(s,111,10) in let s = p(s,112,109) in let s = p(s,113,97) in
  let s = p(s,114,120) in let s = p(s,115,81) in let s = p(s,116,117) in let s = p(s,117,101) in let s = p(s,118,117) in let s = p(s,119,101) in
  let s = p(s,120,83) in let s = p(s,121,105) in let s = p(s,122,122) in let s = p(s,123,101) in let s = p(s,124,61) in let s = p(s,125,49) in
  let s = p(s,126,77) in let s = p(s,127,10) in let s = p(s,128,97) in let s = p(s,129,117) in let s = p(s,130,116) in let s = p(s,131,111) in
  let s = p(s,132,76) in let s = p(s,133,66) in let s = p(s,134,61) in let s = p(s,135,49) in let s = p(s,136,10) in let s = p(s,137,97) in
  let s = p(s,138,117) in let s = p(s,139,116) in let s = p(s,140,111) in let s = p(s,141,76) in let s = p(s,142,66) in let s = p(s,143,70) in
  let s = p(s,144,114) in let s = p(s,145,101) in let s = p(s,146,113) in let s = p(s,147,117) in let s = p(s,148,101) in let s = p(s,149,110) in
  let s = p(s,150,99) in let s = p(s,151,121) in let s = p(s,152,61) in let s = p(s,153,49) in let s = p(s,154,48) in let s = p(s,155,10) in
  let s = p(s,156,100) in let s = p(s,157,114) in let s = p(s,158,111) in let s = p(s,159,112) in let s = p(s,160,69) in let s = p(s,161,118) in
  let s = p(s,162,101) in let s = p(s,163,110) in let s = p(s,164,116) in let s = p(s,165,115) in let s = p(s,166,79) in let s = p(s,167,110) in
  let s = p(s,168,81) in let s = p(s,169,117) in let s = p(s,170,101) in let s = p(s,171,117) in let s = p(s,172,101) in let s = p(s,173,70) in
  let s = p(s,174,117) in let s = p(s,175,108) in let s = p(s,176,108) in let s = p(s,177,61) in let s = p(s,178,48) in let s = p(s,179,10) in
  run_case(s, 19, 180, 0);

fn t20(s:ints) -> ints =
  let s = p(s,0,117) in let s = p(s,1,110) in let s = p(s,2,107) in let s = p(s,3,110) in let s = p(s,4,111) in let s = p(s,5,119) in
  let s = p(s,6,110) in let s = p(s,7,32) in let s = p(s,8,61) in let s = p(s,9,32) in let s = p(s,10,49) in let s = p(s,11,10) in
  run_case(s, 20, 12, 5);

fn t21(s:ints) -> ints =
  let s = p(s,0,91) in let s = p(s,1,115) in let s = p(s,2,121) in let s = p(s,3,115) in let s = p(s,4,108) in let s = p(s,5,111) in
  let s = p(s,6,103) in let s = p(s,7,93) in let s = p(s,8,10) in
  run_case(s, 21, 9, 5);

fn t22(s:ints) -> ints =
  let s = p(s,0,91) in let s = p(s,1,105) in let s = p(s,2,110) in let s = p(s,3,100) in let s = p(s,4,101) in let s = p(s,5,120) in
  let s = p(s,6,65) in let s = p(s,7,110) in let s = p(s,8,100) in let s = p(s,9,70) in let s = p(s,10,111) in let s = p(s,11,114) in
  let s = p(s,12,119) in let s = p(s,13,97) in let s = p(s,14,114) in let s = p(s,15,100) in let s = p(s,16,93) in let s = p(s,17,10) in
  run_case(s, 22, 18, 5);

fn t23(s:ints) -> ints =
  let s = p(s,0,100) in let s = p(s,1,101) in let s = p(s,2,102) in let s = p(s,3,97) in let s = p(s,4,117) in let s = p(s,5,108) in
  let s = p(s,6,116) in let s = p(s,7,103) in let s = p(s,8,114) in let s = p(s,9,111) in let s = p(s,10,117) in let s = p(s,11,112) in
  let s = p(s,12,32) in let s = p(s,13,61) in let s = p(s,14,32) in let s = p(s,15,103) in let s = p(s,16,10) in
  run_case(s, 23, 17, 5);

fn t24(s:ints) -> ints =
  let s = p(s,0,115) in let s = p(s,1,101) in let s = p(s,2,114) in let s = p(s,3,118) in let s = p(s,4,101) in let s = p(s,5,114) in
  let s = p(s,6,115) in let s = p(s,7,32) in let s = p(s,8,61) in let s = p(s,9,32) in let s = p(s,10,49) in let s = p(s,11,46) in
  let s = p(s,12,50) in let s = p(s,13,46) in let s = p(s,14,51) in let s = p(s,15,46) in let s = p(s,16,52) in let s = p(s,17,58) in
  let s = p(s,18,57) in let s = p(s,19,57) in let s = p(s,20,57) in let s = p(s,21,55) in let s = p(s,22,10) in
  run_case(s, 24, 23, 5);

fn t25(s:ints) -> ints =
  let s = p(s,0,120) in let s = p(s,1,120) in let s = p(s,2,120) in let s = p(s,3,120) in let s = p(s,4,120) in let s = p(s,5,120) in
  let s = p(s,6,120) in let s = p(s,7,120) in let s = p(s,8,120) in let s = p(s,9,120) in let s = p(s,10,120) in let s = p(s,11,120) in
  let s = p(s,12,120) in let s = p(s,13,120) in let s = p(s,14,120) in let s = p(s,15,120) in let s = p(s,16,120) in let s = p(s,17,120) in
  let s = p(s,18,120) in let s = p(s,19,120) in let s = p(s,20,120) in let s = p(s,21,120) in let s = p(s,22,120) in let s = p(s,23,120) in
  let s = p(s,24,120) in let s = p(s,25,120) in let s = p(s,26,120) in let s = p(s,27,120) in let s = p(s,28,120) in let s = p(s,29,120) in
  let s = p(s,30,120) in let s = p(s,31,120) in let s = p(s,32,32) in let s = p(s,33,61) in let s = p(s,34,32) in let s = p(s,35,49) in
  let s = p(s,36,10) in
  run_case(s, 25, 37, 5);

fn t26(s:ints) -> ints =
  let s = p(s,0,91) in let s = p(s,1,116) in let s = p(s,2,99) in let s = p(s,3,112) in let s = p(s,4,111) in let s = p(s,5,117) in
  let s = p(s,6,116) in let s = p(s,7,93) in let s = p(s,8,10) in let s = p(s,9,91) in let s = p(s,10,116) in let s = p(s,11,99) in
  let s = p(s,12,112) in let s = p(s,13,111) in let s = p(s,14,117) in let s = p(s,15,116) in let s = p(s,16,93) in let s = p(s,17,10) in
  run_case(s, 26, 18, 6);

fn t27(s:ints) -> ints =
  let s = p(s,0,91) in let s = p(s,1,116) in let s = p(s,2,99) in let s = p(s,3,112) in let s = p(s,4,111) in let s = p(s,5,117) in
  let s = p(s,6,116) in let s = p(s,7,58) in let s = p(s,8,97) in let s = p(s,9,93) in let s = p(s,10,10) in let s = p(s,11,91) in
  let s = p(s,12,116) in let s = p(s,13,99) in let s = p(s,14,112) in let s = p(s,15,111) in let s = p(s,16,117) in let s = p(s,17,116) in
  let s = p(s,18,58) in let s = p(s,19,98) in let s = p(s,20,93) in let s = p(s,21,10) in
  run_case(s, 27, 22, 6);

fn t28(s:ints) -> ints =
  let s = p(s,0,115) in let s = p(s,1,101) in let s = p(s,2,114) in let s = p(s,3,118) in let s = p(s,4,101) in let s = p(s,5,114) in
  let s = p(s,6,32) in let s = p(s,7,61) in let s = p(s,8,32) in let s = p(s,9,97) in let s = p(s,10,10) in let s = p(s,11,99) in
  let s = p(s,12,111) in let s = p(s,13,109) in let s = p(s,14,112) in let s = p(s,15,114) in let s = p(s,16,101) in let s = p(s,17,115) in
  let s = p(s,18,115) in let s = p(s,19,101) in let s = p(s,20,100) in let s = p(s,21,32) in let s = p(s,22,61) in let s = p(s,23,32) in
  let s = p(s,24,116) in let s = p(s,25,114) in let s = p(s,26,117) in let s = p(s,27,101) in let s = p(s,28,10) in let s = p(s,29,115) in
  let s = p(s,30,101) in let s = p(s,31,114) in let s = p(s,32,118) in let s = p(s,33,101) in let s = p(s,34,114) in let s = p(s,35,32) in
  let s = p(s,36,61) in let s = p(s,37,32) in let s = p(s,38,98) in let s = p(s,39,10) in
  run_case(s, 28, 40, 6);

fn t29(s:ints) -> ints =
  let s = p(s,0,97) in let s = p(s,1,117) in let s = p(s,2,116) in let s = p(s,3,111) in let s = p(s,4,76) in let s = p(s,5,66) in
  let s = p(s,6,32) in let s = p(s,7,61) in let s = p(s,8,32) in let s = p(s,9,116) in let s = p(s,10,114) in let s = p(s,11,117) in
  let s = p(s,12,101) in let s = p(s,13,10) in let s = p(s,14,97) in let s = p(s,15,117) in let s = p(s,16,116) in let s = p(s,17,111) in
  let s = p(s,18,76) in let s = p(s,19,66) in let s = p(s,20,32) in let s = p(s,21,61) in let s = p(s,22,32) in let s = p(s,23,102) in
  let s = p(s,24,97) in let s = p(s,25,108) in let s = p(s,26,115) in let s = p(s,27,101) in let s = p(s,28,10) in
  run_case(s, 29, 29, 6);

fn t30(s:ints) -> ints =
  let s = p(s,0,109) in let s = p(s,1,97) in let s = p(s,2,120) in let s = p(s,3,81) in let s = p(s,4,117) in let s = p(s,5,101) in
  let s = p(s,6,117) in let s = p(s,7,101) in let s = p(s,8,83) in let s = p(s,9,105) in let s = p(s,10,122) in let s = p(s,11,101) in
  let s = p(s,12,32) in let s = p(s,13,61) in let s = p(s,14,32) in let s = p(s,15,49) in let s = p(s,16,77) in let s = p(s,17,13) in
  let s = p(s,18,10) in let s = p(s,19,109) in let s = p(s,20,97) in let s = p(s,21,120) in let s = p(s,22,81) in let s = p(s,23,117) in
  let s = p(s,24,101) in let s = p(s,25,117) in let s = p(s,26,101) in let s = p(s,27,83) in let s = p(s,28,105) in let s = p(s,29,122) in
  let s = p(s,30,101) in let s = p(s,31,32) in let s = p(s,32,61) in let s = p(s,33,32) in let s = p(s,34,50) in let s = p(s,35,77) in
  let s = p(s,36,13) in let s = p(s,37,10) in
  run_case(s, 30, 38, 6);

fn t31(s:ints) -> ints =
  let s = p(s,0,9) in let s = p(s,1,91) in let s = p(s,2,116) in let s = p(s,3,99) in let s = p(s,4,112) in let s = p(s,5,111) in
  let s = p(s,6,117) in let s = p(s,7,116) in let s = p(s,8,93) in let s = p(s,9,10) in
  run_case(s, 31, 10, 2);

fn t32(s:ints) -> ints =
  let s = p(s,0,115) in let s = p(s,1,101) in let s = p(s,2,114) in let s = p(s,3,118) in let s = p(s,4,101) in let s = p(s,5,114) in
  let s = p(s,6,9) in let s = p(s,7,61) in let s = p(s,8,32) in let s = p(s,9,49) in let s = p(s,10,46) in let s = p(s,11,50) in
  let s = p(s,12,46) in let s = p(s,13,51) in let s = p(s,14,46) in let s = p(s,15,52) in let s = p(s,16,58) in let s = p(s,17,57) in
  let s = p(s,18,57) in let s = p(s,19,57) in let s = p(s,20,55) in let s = p(s,21,10) in
  run_case(s, 32, 22, 2);

fn t33(s:ints) -> ints =
  let s = p(s,0,91) in let s = p(s,1,116) in let s = p(s,2,99) in let s = p(s,3,112) in let s = p(s,4,111) in let s = p(s,5,117) in
  let s = p(s,6,116) in let s = p(s,7,93) in let s = p(s,8,9) in let s = p(s,9,35) in let s = p(s,10,32) in let s = p(s,11,99) in
  let s = p(s,12,10) in
  run_case(s, 33, 13, 2);

fn t34(s:ints) -> ints =
  let s = p(s,0,115) in let s = p(s,1,101) in let s = p(s,2,114) in let s = p(s,3,118) in let s = p(s,4,101) in let s = p(s,5,114) in
  let s = p(s,6,32) in let s = p(s,7,61) in let s = p(s,8,32) in let s = p(s,9,0) in let s = p(s,10,10) in
  run_case(s, 34, 11, 1);

fn t35(s:ints) -> ints =
  let s = p(s,0,7) in let s = p(s,1,91) in let s = p(s,2,116) in let s = p(s,3,99) in let s = p(s,4,112) in let s = p(s,5,111) in
  let s = p(s,6,117) in let s = p(s,7,116) in let s = p(s,8,93) in let s = p(s,9,10) in
  run_case(s, 35, 10, 1);

fn t36(s:ints) -> ints =
  let s = p(s,0,97) in let s = p(s,1,117) in let s = p(s,2,116) in let s = p(s,3,111) in let s = p(s,4,76) in let s = p(s,5,66) in
  let s = p(s,6,32) in let s = p(s,7,61) in let s = p(s,8,32) in let s = p(s,9,27) in let s = p(s,10,10) in
  run_case(s, 36, 11, 1);

fn t37(s:ints) -> ints =
  let s = p(s,0,97) in let s = p(s,1,117) in let s = p(s,2,116) in let s = p(s,3,111) in let s = p(s,4,76) in let s = p(s,5,66) in
  let s = p(s,6,32) in let s = p(s,7,61) in let s = p(s,8,32) in let s = p(s,9,127) in let s = p(s,10,10) in
  run_case(s, 37, 11, 1);

fn t38(s:ints) -> ints =
  let s = p(s,0,97) in let s = p(s,1,117) in let s = p(s,2,116) in let s = p(s,3,111) in let s = p(s,4,76) in let s = p(s,5,66) in
  let s = p(s,6,32) in let s = p(s,7,61) in let s = p(s,8,32) in let s = p(s,9,116) in let s = p(s,10,114) in let s = p(s,11,117) in
  let s = p(s,12,101) in let s = p(s,13,13) in
  run_case(s, 38, 14, 7);

fn t39(s:ints) -> ints =
  let s = p(s,0,97) in let s = p(s,1,117) in let s = p(s,2,116) in let s = p(s,3,111) in let s = p(s,4,76) in let s = p(s,5,66) in
  let s = p(s,6,32) in let s = p(s,7,61) in let s = p(s,8,32) in let s = p(s,9,116) in let s = p(s,10,114) in let s = p(s,11,117) in
  let s = p(s,12,101) in let s = p(s,13,13) in let s = p(s,14,91) in let s = p(s,15,116) in let s = p(s,16,99) in let s = p(s,17,112) in
  let s = p(s,18,111) in let s = p(s,19,117) in let s = p(s,20,116) in let s = p(s,21,93) in let s = p(s,22,10) in
  run_case(s, 39, 23, 7);

fn t40(s:ints) -> ints =
  run_case(s, 40, 0, 8);

fn t41(s:ints) -> ints =
  let s = p(s,0,35) in let s = p(s,1,32) in let s = p(s,2,99) in let s = p(s,3,111) in let s = p(s,4,109) in let s = p(s,5,109) in
  let s = p(s,6,101) in let s = p(s,7,110) in let s = p(s,8,116) in let s = p(s,9,32) in let s = p(s,10,111) in let s = p(s,11,110) in
  let s = p(s,12,108) in let s = p(s,13,121) in let s = p(s,14,10) in let s = p(s,15,59) in let s = p(s,16,32) in let s = p(s,17,97) in
  let s = p(s,18,110) in let s = p(s,19,111) in let s = p(s,20,116) in let s = p(s,21,104) in let s = p(s,22,101) in let s = p(s,23,114) in
  let s = p(s,24,10) in
  run_case(s, 41, 25, 8);

fn t42(s:ints) -> ints =
  let s = p(s,0,91) in let s = p(s,1,116) in let s = p(s,2,99) in let s = p(s,3,112) in let s = p(s,4,111) in let s = p(s,5,117) in
  let s = p(s,6,116) in let s = p(s,7,58) in let s = p(s,8,117) in let s = p(s,9,110) in let s = p(s,10,99) in let s = p(s,11,108) in
  let s = p(s,12,111) in let s = p(s,13,115) in let s = p(s,14,101) in let s = p(s,15,100) in let s = p(s,16,10) in
  run_case(s, 42, 17, 4);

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
  wr(s, 7, 1397772117);

fn main(s:ints) -> ints =
  finish_main(iterate(sum_pass_step, 44, wr(run_all_d(run_all_c(run_all_b(run_all_a(s)))), 1, 0), 0));
