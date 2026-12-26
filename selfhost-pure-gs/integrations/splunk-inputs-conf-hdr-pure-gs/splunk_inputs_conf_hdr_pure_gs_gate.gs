// splunk_inputs_conf_hdr_pure_gs_gate.gs
// Pure-GS zero-libc ELF64 validator for Splunk inputs.conf INI stanza headers.
// Pivoted from logstash-conf-hdr-pure-gs (already exists on origin/main).
// Allowlisted stanza types (12):
//   1  default        (bit 1)
//   2  monitor        (bit 2)
//   3  batch          (bit 4)
//   4  tcp            (bit 8)
//   5  udp            (bit 16)
//   6  script         (bit 32)
//   7  http           (bit 64)
//   8  splunktcp      (bit 128)
//   9  WinEventLog    (bit 256)
//  10  perfmon        (bit 512)
//  11  fschange       (bit 1024)
//  12  fifo           (bit 2048)
// Magic header: 0x53504C4B ("SPLK" = 1397771339)

fn rd(s:ints, i:int) -> int = ints_get(s, i, 0);
fn wr(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn is_key_char(c:int) -> int =
  ((c >= 97) && (c <= 122)) ? 1 :
  ((c >= 65) && (c <= 90)) ? 1 :
  ((c >= 48) && (c <= 57)) ? 1 :
  (c == 95) ? 1 : (c == 45) ? 1 : 0;

fn kb(s:ints, j:int) -> int = rd(s, 216 + j);

fn is_k1(s:ints, l:int) -> int =
  (l != 7) ? 0 :
  ((kb(s,0)==100)&&(kb(s,1)==101)&&(kb(s,2)==102)&&(kb(s,3)==97)&&(kb(s,4)==117)&&
   (kb(s,5)==108)&&(kb(s,6)==116)) ? 1 : 0;

fn is_k2(s:ints, l:int) -> int =
  (l != 7) ? 0 :
  ((kb(s,0)==109)&&(kb(s,1)==111)&&(kb(s,2)==110)&&(kb(s,3)==105)&&(kb(s,4)==116)&&
   (kb(s,5)==111)&&(kb(s,6)==114)) ? 1 : 0;

fn is_k3(s:ints, l:int) -> int =
  (l != 5) ? 0 :
  ((kb(s,0)==98)&&(kb(s,1)==97)&&(kb(s,2)==116)&&(kb(s,3)==99)&&(kb(s,4)==104)) ? 1 : 0;

fn is_k4(s:ints, l:int) -> int =
  (l != 3) ? 0 :
  ((kb(s,0)==116)&&(kb(s,1)==99)&&(kb(s,2)==112)) ? 1 : 0;

fn is_k5(s:ints, l:int) -> int =
  (l != 3) ? 0 :
  ((kb(s,0)==117)&&(kb(s,1)==100)&&(kb(s,2)==112)) ? 1 : 0;

fn is_k6(s:ints, l:int) -> int =
  (l != 6) ? 0 :
  ((kb(s,0)==115)&&(kb(s,1)==99)&&(kb(s,2)==114)&&(kb(s,3)==105)&&(kb(s,4)==112)&&
   (kb(s,5)==116)) ? 1 : 0;

fn is_k7(s:ints, l:int) -> int =
  (l != 4) ? 0 :
  ((kb(s,0)==104)&&(kb(s,1)==116)&&(kb(s,2)==116)&&(kb(s,3)==112)) ? 1 : 0;

fn is_k8(s:ints, l:int) -> int =
  (l != 9) ? 0 :
  ((kb(s,0)==115)&&(kb(s,1)==112)&&(kb(s,2)==108)&&(kb(s,3)==117)&&(kb(s,4)==110)&&
   (kb(s,5)==107)&&(kb(s,6)==116)&&(kb(s,7)==99)&&(kb(s,8)==112)) ? 1 : 0;

fn is_k9(s:ints, l:int) -> int =
  (l != 11) ? 0 :
  ((kb(s,0)==87)&&(kb(s,1)==105)&&(kb(s,2)==110)&&(kb(s,3)==69)&&(kb(s,4)==118)&&
   (kb(s,5)==101)&&(kb(s,6)==110)&&(kb(s,7)==116)&&(kb(s,8)==76)&&(kb(s,9)==111)&&
   (kb(s,10)==103)) ? 1 : 0;

fn is_k10(s:ints, l:int) -> int =
  (l != 7) ? 0 :
  ((kb(s,0)==112)&&(kb(s,1)==101)&&(kb(s,2)==114)&&(kb(s,3)==102)&&(kb(s,4)==109)&&
   (kb(s,5)==111)&&(kb(s,6)==110)) ? 1 : 0;

fn is_k11(s:ints, l:int) -> int =
  (l != 8) ? 0 :
  ((kb(s,0)==102)&&(kb(s,1)==115)&&(kb(s,2)==99)&&(kb(s,3)==104)&&(kb(s,4)==97)&&
   (kb(s,5)==110)&&(kb(s,6)==103)&&(kb(s,7)==101)) ? 1 : 0;

fn is_k12(s:ints, l:int) -> int =
  (l != 4) ? 0 :
  ((kb(s,0)==102)&&(kb(s,1)==105)&&(kb(s,2)==102)&&(kb(s,3)==111)) ? 1 : 0;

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
//   1: reading stanza name after '[' (stops at ':' or ']')
//   2: rest of stanza header after ':' until ']'
//   3: comment (# or ;) until LF/CR
//   4: key=value line key part (expects '=')
//   5: saw CR (must be followed by LF)
//   6: rest of line after ']' or '=' (until LF/CR or comment)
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
  let commit_stanza = ((err == 0) && (cerr == 0) && (mode == 1) && ((c == 93) || (c == 58))) ? 1 : 0 in
  let kid = (commit_stanza == 1) ? classify_key(s, klen) : 0 in
  let b = bit_of(kid) in
  let dup = (commit_stanza == 1) ? is_bit_set(mask, b) : 0 in
  let new_err =
    (err != 0) ? err :
    (cerr != 0) ? cerr :
    (mode == 5) ? ((c == 10) ? 0 : 7) :
    (mode == 0) ?
      ((c == 32) || (c == 35) || (c == 59) || (c == 10) || (c == 13) || (c == 91) || (is_key_char(c) == 1) ? 0 : 3) :
    (mode == 1) ?
      (((c == 93) || (c == 58)) ? ((kid == 0) ? 5 : ((dup == 1) ? 6 : 0)) :
       ((c == 10) || (c == 13)) ? 4 :
       (is_key_char(c) == 1) ? ((klen >= 31) ? 5 : 0) : 3) :
    (mode == 2) ?
      (((c == 10) || (c == 13)) ? 4 : 0) :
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
       (c == 91) ? 1 : 4) :
    (mode == 1) ? ((c == 93) ? 6 : (c == 58) ? 2 : 1) :
    (mode == 2) ? ((c == 93) ? 6 : 2) :
    (mode == 4) ? ((c == 61) ? 6 : 4) :
    (mode == 6) ? ((c == 10) ? 0 : (c == 13) ? 5 : ((c == 35) || (c == 59)) ? 3 : 6) :
    (mode == 3) ? ((c == 10) ? 0 : (c == 13) ? 5 : 3) : mode in
  let store_idx =
    ((new_err == 0) && (mode == 1) && (is_key_char(c) == 1) && (klen < 31)) ? (216 + klen) :
    247 in
  let store_val = (store_idx == 247) ? 0 : c in
  let new_klen =
    (new_err != 0) ? klen :
    ((mode == 0) && (c == 91)) ? 0 :
    (commit_stanza == 1) ? 0 :
    ((mode == 1) && (is_key_char(c) == 1)) ? (klen + 1) : klen in
  let staged_bit = ((new_err == 0) && (commit_stanza == 1)) ? b : 0 in
  let new_kcnt = ((new_err == 0) && (commit_stanza == 1)) ? (kcnt + 1) : kcnt in
  let new_ccnt = ((new_err == 0) && ((c == 35) || (c == 59)) && ((mode == 0) || (mode == 6))) ? (ccnt + 1) : ccnt in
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
    ((mode == 1) || (mode == 2) || (mode == 4)) ? 4 :
    (mode == 5) ? 7 :
    (kcnt == 0) ? 8 : 0 in
  let ok = (final_err == exp) ? 1 : 0 in
  let s = wr(s, 260 + tid, final_err) in
  wr(s, 320 + tid, ok);

fn run_case(s:ints, tid:int, n:int, exp:int) -> ints =
  finish_validate(iterate(step_byte, n, reset_state(s), 0), tid, exp);

fn p(s:ints, i:int, v:int) -> ints = wr(s, 16 + i, v);

fn t0(s:ints) -> ints =
  let s = p(s,0,91) in let s = p(s,1,100) in let s = p(s,2,101) in let s = p(s,3,102) in let s = p(s,4,97) in let s = p(s,5,117) in
  let s = p(s,6,108) in let s = p(s,7,116) in let s = p(s,8,93) in let s = p(s,9,10) in let s = p(s,10,104) in let s = p(s,11,111) in
  let s = p(s,12,115) in let s = p(s,13,116) in let s = p(s,14,32) in let s = p(s,15,61) in let s = p(s,16,32) in let s = p(s,17,115) in
  let s = p(s,18,114) in let s = p(s,19,118) in let s = p(s,20,49) in let s = p(s,21,10) in
  run_case(s, 0, 22, 0);

fn t1(s:ints) -> ints =
  let s = p(s,0,91) in let s = p(s,1,109) in let s = p(s,2,111) in let s = p(s,3,110) in let s = p(s,4,105) in let s = p(s,5,116) in
  let s = p(s,6,111) in let s = p(s,7,114) in let s = p(s,8,58) in let s = p(s,9,47) in let s = p(s,10,47) in let s = p(s,11,47) in
  let s = p(s,12,118) in let s = p(s,13,97) in let s = p(s,14,114) in let s = p(s,15,47) in let s = p(s,16,108) in let s = p(s,17,111) in
  let s = p(s,18,103) in let s = p(s,19,47) in let s = p(s,20,115) in let s = p(s,21,121) in let s = p(s,22,115) in let s = p(s,23,108) in
  let s = p(s,24,111) in let s = p(s,25,103) in let s = p(s,26,93) in let s = p(s,27,10) in
  run_case(s, 1, 28, 0);

fn t2(s:ints) -> ints =
  let s = p(s,0,91) in let s = p(s,1,98) in let s = p(s,2,97) in let s = p(s,3,116) in let s = p(s,4,99) in let s = p(s,5,104) in
  let s = p(s,6,58) in let s = p(s,7,47) in let s = p(s,8,47) in let s = p(s,9,47) in let s = p(s,10,116) in let s = p(s,11,109) in
  let s = p(s,12,112) in let s = p(s,13,47) in let s = p(s,14,98) in let s = p(s,15,93) in let s = p(s,16,10) in
  run_case(s, 2, 17, 0);

fn t3(s:ints) -> ints =
  let s = p(s,0,91) in let s = p(s,1,116) in let s = p(s,2,99) in let s = p(s,3,112) in let s = p(s,4,58) in let s = p(s,5,47) in
  let s = p(s,6,47) in let s = p(s,7,57) in let s = p(s,8,57) in let s = p(s,9,57) in let s = p(s,10,55) in let s = p(s,11,93) in
  let s = p(s,12,10) in
  run_case(s, 3, 13, 0);

fn t4(s:ints) -> ints =
  let s = p(s,0,91) in let s = p(s,1,117) in let s = p(s,2,100) in let s = p(s,3,112) in let s = p(s,4,58) in let s = p(s,5,47) in
  let s = p(s,6,47) in let s = p(s,7,53) in let s = p(s,8,49) in let s = p(s,9,52) in let s = p(s,10,93) in let s = p(s,11,10) in
  run_case(s, 4, 12, 0);

fn t5(s:ints) -> ints =
  let s = p(s,0,91) in let s = p(s,1,115) in let s = p(s,2,99) in let s = p(s,3,114) in let s = p(s,4,105) in let s = p(s,5,112) in
  let s = p(s,6,116) in let s = p(s,7,58) in let s = p(s,8,47) in let s = p(s,9,47) in let s = p(s,10,46) in let s = p(s,11,47) in
  let s = p(s,12,98) in let s = p(s,13,105) in let s = p(s,14,110) in let s = p(s,15,47) in let s = p(s,16,99) in let s = p(s,17,104) in
  let s = p(s,18,101) in let s = p(s,19,99) in let s = p(s,20,107) in let s = p(s,21,46) in let s = p(s,22,115) in let s = p(s,23,104) in
  let s = p(s,24,93) in let s = p(s,25,10) in
  run_case(s, 5, 26, 0);

fn t6(s:ints) -> ints =
  let s = p(s,0,91) in let s = p(s,1,104) in let s = p(s,2,116) in let s = p(s,3,116) in let s = p(s,4,112) in let s = p(s,5,58) in
  let s = p(s,6,47) in let s = p(s,7,47) in let s = p(s,8,116) in let s = p(s,9,111) in let s = p(s,10,107) in let s = p(s,11,49) in
  let s = p(s,12,93) in let s = p(s,13,10) in
  run_case(s, 6, 14, 0);

fn t7(s:ints) -> ints =
  let s = p(s,0,91) in let s = p(s,1,115) in let s = p(s,2,112) in let s = p(s,3,108) in let s = p(s,4,117) in let s = p(s,5,110) in
  let s = p(s,6,107) in let s = p(s,7,116) in let s = p(s,8,99) in let s = p(s,9,112) in let s = p(s,10,58) in let s = p(s,11,47) in
  let s = p(s,12,47) in let s = p(s,13,57) in let s = p(s,14,57) in let s = p(s,15,57) in let s = p(s,16,55) in let s = p(s,17,93) in
  let s = p(s,18,10) in
  run_case(s, 7, 19, 0);

fn t8(s:ints) -> ints =
  let s = p(s,0,91) in let s = p(s,1,87) in let s = p(s,2,105) in let s = p(s,3,110) in let s = p(s,4,69) in let s = p(s,5,118) in
  let s = p(s,6,101) in let s = p(s,7,110) in let s = p(s,8,116) in let s = p(s,9,76) in let s = p(s,10,111) in let s = p(s,11,103) in
  let s = p(s,12,58) in let s = p(s,13,47) in let s = p(s,14,47) in let s = p(s,15,83) in let s = p(s,16,101) in let s = p(s,17,99) in
  let s = p(s,18,117) in let s = p(s,19,114) in let s = p(s,20,105) in let s = p(s,21,116) in let s = p(s,22,121) in let s = p(s,23,93) in
  let s = p(s,24,10) in
  run_case(s, 8, 25, 0);

fn t9(s:ints) -> ints =
  let s = p(s,0,91) in let s = p(s,1,112) in let s = p(s,2,101) in let s = p(s,3,114) in let s = p(s,4,102) in let s = p(s,5,109) in
  let s = p(s,6,111) in let s = p(s,7,110) in let s = p(s,8,58) in let s = p(s,9,47) in let s = p(s,10,47) in let s = p(s,11,67) in
  let s = p(s,12,80) in let s = p(s,13,85) in let s = p(s,14,93) in let s = p(s,15,10) in
  run_case(s, 9, 16, 0);

fn t10(s:ints) -> ints =
  let s = p(s,0,91) in let s = p(s,1,102) in let s = p(s,2,115) in let s = p(s,3,99) in let s = p(s,4,104) in let s = p(s,5,97) in
  let s = p(s,6,110) in let s = p(s,7,103) in let s = p(s,8,101) in let s = p(s,9,58) in let s = p(s,10,47) in let s = p(s,11,101) in
  let s = p(s,12,116) in let s = p(s,13,99) in let s = p(s,14,93) in let s = p(s,15,10) in
  run_case(s, 10, 16, 0);

fn t11(s:ints) -> ints =
  let s = p(s,0,91) in let s = p(s,1,102) in let s = p(s,2,105) in let s = p(s,3,102) in let s = p(s,4,111) in let s = p(s,5,58) in
  let s = p(s,6,47) in let s = p(s,7,47) in let s = p(s,8,47) in let s = p(s,9,116) in let s = p(s,10,109) in let s = p(s,11,112) in
  let s = p(s,12,47) in let s = p(s,13,112) in let s = p(s,14,93) in let s = p(s,15,10) in
  run_case(s, 11, 16, 0);

fn t12(s:ints) -> ints =
  let s = p(s,0,35) in let s = p(s,1,32) in let s = p(s,2,115) in let s = p(s,3,112) in let s = p(s,4,108) in let s = p(s,5,117) in
  let s = p(s,6,110) in let s = p(s,7,107) in let s = p(s,8,32) in let s = p(s,9,105) in let s = p(s,10,110) in let s = p(s,11,112) in
  let s = p(s,12,117) in let s = p(s,13,116) in let s = p(s,14,115) in let s = p(s,15,46) in let s = p(s,16,99) in let s = p(s,17,111) in
  let s = p(s,18,110) in let s = p(s,19,102) in let s = p(s,20,10) in let s = p(s,21,91) in let s = p(s,22,100) in let s = p(s,23,101) in
  let s = p(s,24,102) in let s = p(s,25,97) in let s = p(s,26,117) in let s = p(s,27,108) in let s = p(s,28,116) in let s = p(s,29,93) in
  let s = p(s,30,10) in let s = p(s,31,100) in let s = p(s,32,105) in let s = p(s,33,115) in let s = p(s,34,97) in let s = p(s,35,98) in
  let s = p(s,36,108) in let s = p(s,37,101) in let s = p(s,38,100) in let s = p(s,39,32) in let s = p(s,40,61) in let s = p(s,41,32) in
  let s = p(s,42,48) in let s = p(s,43,10) in
  run_case(s, 12, 44, 0);

fn t13(s:ints) -> ints =
  let s = p(s,0,59) in let s = p(s,1,32) in let s = p(s,2,115) in let s = p(s,3,101) in let s = p(s,4,109) in let s = p(s,5,105) in
  let s = p(s,6,99) in let s = p(s,7,111) in let s = p(s,8,108) in let s = p(s,9,111) in let s = p(s,10,110) in let s = p(s,11,32) in
  let s = p(s,12,99) in let s = p(s,13,111) in let s = p(s,14,109) in let s = p(s,15,109) in let s = p(s,16,101) in let s = p(s,17,110) in
  let s = p(s,18,116) in let s = p(s,19,10) in let s = p(s,20,91) in let s = p(s,21,116) in let s = p(s,22,99) in let s = p(s,23,112) in
  let s = p(s,24,58) in let s = p(s,25,47) in let s = p(s,26,47) in let s = p(s,27,49) in let s = p(s,28,53) in let s = p(s,29,49) in
  let s = p(s,30,52) in let s = p(s,31,93) in let s = p(s,32,32) in let s = p(s,33,35) in let s = p(s,34,32) in let s = p(s,35,105) in
  let s = p(s,36,110) in let s = p(s,37,108) in let s = p(s,38,105) in let s = p(s,39,110) in let s = p(s,40,101) in let s = p(s,41,10) in
  run_case(s, 13, 42, 0);

fn t14(s:ints) -> ints =
  let s = p(s,0,91) in let s = p(s,1,100) in let s = p(s,2,101) in let s = p(s,3,102) in let s = p(s,4,97) in let s = p(s,5,117) in
  let s = p(s,6,108) in let s = p(s,7,116) in let s = p(s,8,93) in let s = p(s,9,13) in let s = p(s,10,10) in let s = p(s,11,104) in
  let s = p(s,12,111) in let s = p(s,13,115) in let s = p(s,14,116) in let s = p(s,15,32) in let s = p(s,16,61) in let s = p(s,17,32) in
  let s = p(s,18,119) in let s = p(s,19,105) in let s = p(s,20,110) in let s = p(s,21,49) in let s = p(s,22,13) in let s = p(s,23,10) in
  let s = p(s,24,91) in let s = p(s,25,117) in let s = p(s,26,100) in let s = p(s,27,112) in let s = p(s,28,58) in let s = p(s,29,47) in
  let s = p(s,30,47) in let s = p(s,31,53) in let s = p(s,32,49) in let s = p(s,33,52) in let s = p(s,34,93) in let s = p(s,35,13) in
  let s = p(s,36,10) in
  run_case(s, 14, 37, 0);

fn t15(s:ints) -> ints =
  let s = p(s,0,10) in let s = p(s,1,10) in let s = p(s,2,35) in let s = p(s,3,32) in let s = p(s,4,104) in let s = p(s,5,101) in
  let s = p(s,6,97) in let s = p(s,7,100) in let s = p(s,8,101) in let s = p(s,9,114) in let s = p(s,10,10) in let s = p(s,11,10) in
  let s = p(s,12,91) in let s = p(s,13,109) in let s = p(s,14,111) in let s = p(s,15,110) in let s = p(s,16,105) in let s = p(s,17,116) in
  let s = p(s,18,111) in let s = p(s,19,114) in let s = p(s,20,58) in let s = p(s,21,47) in let s = p(s,22,47) in let s = p(s,23,47) in
  let s = p(s,24,97) in let s = p(s,25,93) in let s = p(s,26,13) in let s = p(s,27,10) in let s = p(s,28,105) in let s = p(s,29,110) in
  let s = p(s,30,100) in let s = p(s,31,101) in let s = p(s,32,120) in let s = p(s,33,32) in let s = p(s,34,61) in let s = p(s,35,32) in
  let s = p(s,36,109) in let s = p(s,37,97) in let s = p(s,38,105) in let s = p(s,39,110) in let s = p(s,40,13) in let s = p(s,41,10) in
  run_case(s, 15, 42, 0);

fn t16(s:ints) -> ints =
  let s = p(s,0,32) in let s = p(s,1,32) in let s = p(s,2,91) in let s = p(s,3,100) in let s = p(s,4,101) in let s = p(s,5,102) in
  let s = p(s,6,97) in let s = p(s,7,117) in let s = p(s,8,108) in let s = p(s,9,116) in let s = p(s,10,93) in let s = p(s,11,10) in
  let s = p(s,12,32) in let s = p(s,13,32) in let s = p(s,14,104) in let s = p(s,15,111) in let s = p(s,16,115) in let s = p(s,17,116) in
  let s = p(s,18,32) in let s = p(s,19,61) in let s = p(s,20,32) in let s = p(s,21,97) in let s = p(s,22,10) in
  run_case(s, 16, 23, 0);

fn t17(s:ints) -> ints =
  let s = p(s,0,91) in let s = p(s,1,104) in let s = p(s,2,116) in let s = p(s,3,116) in let s = p(s,4,112) in let s = p(s,5,93) in
  let s = p(s,6,10) in let s = p(s,7,100) in let s = p(s,8,105) in let s = p(s,9,115) in let s = p(s,10,97) in let s = p(s,11,98) in
  let s = p(s,12,108) in let s = p(s,13,101) in let s = p(s,14,100) in let s = p(s,15,32) in let s = p(s,16,61) in let s = p(s,17,32) in
  let s = p(s,18,48) in let s = p(s,19,10) in let s = p(s,20,91) in let s = p(s,21,115) in let s = p(s,22,112) in let s = p(s,23,108) in
  let s = p(s,24,117) in let s = p(s,25,110) in let s = p(s,26,107) in let s = p(s,27,116) in let s = p(s,28,99) in let s = p(s,29,112) in
  let s = p(s,30,93) in let s = p(s,31,10) in
  run_case(s, 17, 32, 0);

fn t18(s:ints) -> ints =
  let s = p(s,0,91) in let s = p(s,1,100) in let s = p(s,2,101) in let s = p(s,3,102) in let s = p(s,4,97) in let s = p(s,5,117) in
  let s = p(s,6,108) in let s = p(s,7,116) in let s = p(s,8,93) in
  run_case(s, 18, 9, 0);

fn t19(s:ints) -> ints =
  let s = p(s,0,91) in let s = p(s,1,100) in let s = p(s,2,101) in let s = p(s,3,102) in let s = p(s,4,97) in let s = p(s,5,117) in
  let s = p(s,6,108) in let s = p(s,7,116) in let s = p(s,8,93) in let s = p(s,9,10) in let s = p(s,10,91) in let s = p(s,11,109) in
  let s = p(s,12,111) in let s = p(s,13,110) in let s = p(s,14,105) in let s = p(s,15,116) in let s = p(s,16,111) in let s = p(s,17,114) in
  let s = p(s,18,58) in let s = p(s,19,47) in let s = p(s,20,97) in let s = p(s,21,93) in let s = p(s,22,10) in let s = p(s,23,91) in
  let s = p(s,24,98) in let s = p(s,25,97) in let s = p(s,26,116) in let s = p(s,27,99) in let s = p(s,28,104) in let s = p(s,29,58) in
  let s = p(s,30,47) in let s = p(s,31,98) in let s = p(s,32,93) in let s = p(s,33,10) in let s = p(s,34,91) in let s = p(s,35,116) in
  let s = p(s,36,99) in let s = p(s,37,112) in let s = p(s,38,58) in let s = p(s,39,47) in let s = p(s,40,47) in let s = p(s,41,49) in
  let s = p(s,42,93) in let s = p(s,43,10) in let s = p(s,44,91) in let s = p(s,45,117) in let s = p(s,46,100) in let s = p(s,47,112) in
  let s = p(s,48,58) in let s = p(s,49,47) in let s = p(s,50,47) in let s = p(s,51,50) in let s = p(s,52,93) in let s = p(s,53,10) in
  let s = p(s,54,91) in let s = p(s,55,115) in let s = p(s,56,99) in let s = p(s,57,114) in let s = p(s,58,105) in let s = p(s,59,112) in
  let s = p(s,60,116) in let s = p(s,61,58) in let s = p(s,62,47) in let s = p(s,63,47) in let s = p(s,64,99) in let s = p(s,65,93) in
  let s = p(s,66,10) in let s = p(s,67,91) in let s = p(s,68,104) in let s = p(s,69,116) in let s = p(s,70,116) in let s = p(s,71,112) in
  let s = p(s,72,58) in let s = p(s,73,47) in let s = p(s,74,47) in let s = p(s,75,100) in let s = p(s,76,93) in let s = p(s,77,10) in
  let s = p(s,78,91) in let s = p(s,79,115) in let s = p(s,80,112) in let s = p(s,81,108) in let s = p(s,82,117) in let s = p(s,83,110) in
  let s = p(s,84,107) in let s = p(s,85,116) in let s = p(s,86,99) in let s = p(s,87,112) in let s = p(s,88,58) in let s = p(s,89,47) in
  let s = p(s,90,47) in let s = p(s,91,51) in let s = p(s,92,93) in let s = p(s,93,10) in let s = p(s,94,91) in let s = p(s,95,87) in
  let s = p(s,96,105) in let s = p(s,97,110) in let s = p(s,98,69) in let s = p(s,99,118) in let s = p(s,100,101) in let s = p(s,101,110) in
  let s = p(s,102,116) in let s = p(s,103,76) in let s = p(s,104,111) in let s = p(s,105,103) in let s = p(s,106,58) in let s = p(s,107,47) in
  let s = p(s,108,47) in let s = p(s,109,83) in let s = p(s,110,93) in let s = p(s,111,10) in let s = p(s,112,91) in let s = p(s,113,112) in
  let s = p(s,114,101) in let s = p(s,115,114) in let s = p(s,116,102) in let s = p(s,117,109) in let s = p(s,118,111) in let s = p(s,119,110) in
  let s = p(s,120,58) in let s = p(s,121,47) in let s = p(s,122,47) in let s = p(s,123,67) in let s = p(s,124,93) in let s = p(s,125,10) in
  let s = p(s,126,91) in let s = p(s,127,102) in let s = p(s,128,115) in let s = p(s,129,99) in let s = p(s,130,104) in let s = p(s,131,97) in
  let s = p(s,132,110) in let s = p(s,133,103) in let s = p(s,134,101) in let s = p(s,135,58) in let s = p(s,136,47) in let s = p(s,137,101) in
  let s = p(s,138,93) in let s = p(s,139,10) in let s = p(s,140,91) in let s = p(s,141,102) in let s = p(s,142,105) in let s = p(s,143,102) in
  let s = p(s,144,111) in let s = p(s,145,58) in let s = p(s,146,47) in let s = p(s,147,102) in let s = p(s,148,93) in let s = p(s,149,10) in
  run_case(s, 19, 150, 0);

fn t20(s:ints) -> ints =
  let s = p(s,0,91) in let s = p(s,1,117) in let s = p(s,2,110) in let s = p(s,3,107) in let s = p(s,4,110) in let s = p(s,5,111) in
  let s = p(s,6,119) in let s = p(s,7,110) in let s = p(s,8,93) in let s = p(s,9,10) in
  run_case(s, 20, 10, 5);

fn t21(s:ints) -> ints =
  let s = p(s,0,91) in let s = p(s,1,115) in let s = p(s,2,121) in let s = p(s,3,115) in let s = p(s,4,108) in let s = p(s,5,111) in
  let s = p(s,6,103) in let s = p(s,7,58) in let s = p(s,8,47) in let s = p(s,9,47) in let s = p(s,10,53) in let s = p(s,11,49) in
  let s = p(s,12,52) in let s = p(s,13,93) in let s = p(s,14,10) in
  run_case(s, 21, 15, 5);

fn t22(s:ints) -> ints =
  let s = p(s,0,91) in let s = p(s,1,119) in let s = p(s,2,105) in let s = p(s,3,110) in let s = p(s,4,101) in let s = p(s,5,118) in
  let s = p(s,6,101) in let s = p(s,7,110) in let s = p(s,8,116) in let s = p(s,9,108) in let s = p(s,10,111) in let s = p(s,11,103) in
  let s = p(s,12,58) in let s = p(s,13,47) in let s = p(s,14,47) in let s = p(s,15,65) in let s = p(s,16,112) in let s = p(s,17,112) in
  let s = p(s,18,93) in let s = p(s,19,10) in
  run_case(s, 22, 20, 5);

fn t23(s:ints) -> ints =
  let s = p(s,0,91) in let s = p(s,1,109) in let s = p(s,2,111) in let s = p(s,3,110) in let s = p(s,4,105) in let s = p(s,5,116) in
  let s = p(s,6,111) in let s = p(s,7,114) in let s = p(s,8,115) in let s = p(s,9,58) in let s = p(s,10,47) in let s = p(s,11,47) in
  let s = p(s,12,47) in let s = p(s,13,97) in let s = p(s,14,93) in let s = p(s,15,10) in
  run_case(s, 23, 16, 5);

fn t24(s:ints) -> ints =
  let s = p(s,0,91) in let s = p(s,1,107) in let s = p(s,2,97) in let s = p(s,3,102) in let s = p(s,4,107) in let s = p(s,5,97) in
  let s = p(s,6,58) in let s = p(s,7,47) in let s = p(s,8,47) in let s = p(s,9,116) in let s = p(s,10,111) in let s = p(s,11,112) in
  let s = p(s,12,105) in let s = p(s,13,99) in let s = p(s,14,93) in let s = p(s,15,10) in
  run_case(s, 24, 16, 5);

fn t25(s:ints) -> ints =
  let s = p(s,0,91) in let s = p(s,1,120) in let s = p(s,2,120) in let s = p(s,3,120) in let s = p(s,4,120) in let s = p(s,5,120) in
  let s = p(s,6,120) in let s = p(s,7,120) in let s = p(s,8,120) in let s = p(s,9,120) in let s = p(s,10,120) in let s = p(s,11,120) in
  let s = p(s,12,120) in let s = p(s,13,120) in let s = p(s,14,120) in let s = p(s,15,120) in let s = p(s,16,120) in let s = p(s,17,120) in
  let s = p(s,18,120) in let s = p(s,19,120) in let s = p(s,20,120) in let s = p(s,21,120) in let s = p(s,22,120) in let s = p(s,23,120) in
  let s = p(s,24,120) in let s = p(s,25,120) in let s = p(s,26,120) in let s = p(s,27,120) in let s = p(s,28,120) in let s = p(s,29,120) in
  let s = p(s,30,120) in let s = p(s,31,120) in let s = p(s,32,120) in let s = p(s,33,93) in let s = p(s,34,10) in
  run_case(s, 25, 35, 5);

fn t26(s:ints) -> ints =
  let s = p(s,0,91) in let s = p(s,1,100) in let s = p(s,2,101) in let s = p(s,3,102) in let s = p(s,4,97) in let s = p(s,5,117) in
  let s = p(s,6,108) in let s = p(s,7,116) in let s = p(s,8,93) in let s = p(s,9,10) in let s = p(s,10,91) in let s = p(s,11,100) in
  let s = p(s,12,101) in let s = p(s,13,102) in let s = p(s,14,97) in let s = p(s,15,117) in let s = p(s,16,108) in let s = p(s,17,116) in
  let s = p(s,18,93) in let s = p(s,19,10) in
  run_case(s, 26, 20, 6);

fn t27(s:ints) -> ints =
  let s = p(s,0,91) in let s = p(s,1,116) in let s = p(s,2,99) in let s = p(s,3,112) in let s = p(s,4,58) in let s = p(s,5,47) in
  let s = p(s,6,47) in let s = p(s,7,57) in let s = p(s,8,57) in let s = p(s,9,57) in let s = p(s,10,55) in let s = p(s,11,93) in
  let s = p(s,12,10) in let s = p(s,13,91) in let s = p(s,14,116) in let s = p(s,15,99) in let s = p(s,16,112) in let s = p(s,17,58) in
  let s = p(s,18,47) in let s = p(s,19,47) in let s = p(s,20,57) in let s = p(s,21,57) in let s = p(s,22,57) in let s = p(s,23,56) in
  let s = p(s,24,93) in let s = p(s,25,10) in
  run_case(s, 27, 26, 6);

fn t28(s:ints) -> ints =
  let s = p(s,0,91) in let s = p(s,1,109) in let s = p(s,2,111) in let s = p(s,3,110) in let s = p(s,4,105) in let s = p(s,5,116) in
  let s = p(s,6,111) in let s = p(s,7,114) in let s = p(s,8,58) in let s = p(s,9,47) in let s = p(s,10,47) in let s = p(s,11,47) in
  let s = p(s,12,97) in let s = p(s,13,93) in let s = p(s,14,10) in let s = p(s,15,91) in let s = p(s,16,100) in let s = p(s,17,101) in
  let s = p(s,18,102) in let s = p(s,19,97) in let s = p(s,20,117) in let s = p(s,21,108) in let s = p(s,22,116) in let s = p(s,23,93) in
  let s = p(s,24,10) in let s = p(s,25,91) in let s = p(s,26,109) in let s = p(s,27,111) in let s = p(s,28,110) in let s = p(s,29,105) in
  let s = p(s,30,116) in let s = p(s,31,111) in let s = p(s,32,114) in let s = p(s,33,58) in let s = p(s,34,47) in let s = p(s,35,47) in
  let s = p(s,36,47) in let s = p(s,37,98) in let s = p(s,38,93) in let s = p(s,39,10) in
  run_case(s, 28, 40, 6);

fn t29(s:ints) -> ints =
  let s = p(s,0,91) in let s = p(s,1,104) in let s = p(s,2,116) in let s = p(s,3,116) in let s = p(s,4,112) in let s = p(s,5,93) in
  let s = p(s,6,10) in let s = p(s,7,91) in let s = p(s,8,104) in let s = p(s,9,116) in let s = p(s,10,116) in let s = p(s,11,112) in
  let s = p(s,12,93) in let s = p(s,13,10) in
  run_case(s, 29, 14, 6);

fn t30(s:ints) -> ints =
  let s = p(s,0,91) in let s = p(s,1,117) in let s = p(s,2,100) in let s = p(s,3,112) in let s = p(s,4,58) in let s = p(s,5,47) in
  let s = p(s,6,47) in let s = p(s,7,53) in let s = p(s,8,49) in let s = p(s,9,52) in let s = p(s,10,93) in let s = p(s,11,13) in
  let s = p(s,12,10) in let s = p(s,13,91) in let s = p(s,14,117) in let s = p(s,15,100) in let s = p(s,16,112) in let s = p(s,17,58) in
  let s = p(s,18,47) in let s = p(s,19,47) in let s = p(s,20,53) in let s = p(s,21,49) in let s = p(s,22,53) in let s = p(s,23,93) in
  let s = p(s,24,13) in let s = p(s,25,10) in
  run_case(s, 30, 26, 6);

fn t31(s:ints) -> ints =
  let s = p(s,0,9) in let s = p(s,1,91) in let s = p(s,2,100) in let s = p(s,3,101) in let s = p(s,4,102) in let s = p(s,5,97) in
  let s = p(s,6,117) in let s = p(s,7,108) in let s = p(s,8,116) in let s = p(s,9,93) in let s = p(s,10,10) in
  run_case(s, 31, 11, 2);

fn t32(s:ints) -> ints =
  let s = p(s,0,91) in let s = p(s,1,100) in let s = p(s,2,101) in let s = p(s,3,102) in let s = p(s,4,97) in let s = p(s,5,117) in
  let s = p(s,6,108) in let s = p(s,7,116) in let s = p(s,8,93) in let s = p(s,9,9) in let s = p(s,10,104) in let s = p(s,11,111) in
  let s = p(s,12,115) in let s = p(s,13,116) in let s = p(s,14,32) in let s = p(s,15,61) in let s = p(s,16,32) in let s = p(s,17,97) in
  let s = p(s,18,10) in
  run_case(s, 32, 19, 2);

fn t33(s:ints) -> ints =
  let s = p(s,0,91) in let s = p(s,1,116) in let s = p(s,2,99) in let s = p(s,3,112) in let s = p(s,4,58) in let s = p(s,5,47) in
  let s = p(s,6,47) in let s = p(s,7,57) in let s = p(s,8,57) in let s = p(s,9,57) in let s = p(s,10,55) in let s = p(s,11,93) in
  let s = p(s,12,10) in let s = p(s,13,9) in let s = p(s,14,100) in let s = p(s,15,105) in let s = p(s,16,115) in let s = p(s,17,97) in
  let s = p(s,18,98) in let s = p(s,19,108) in let s = p(s,20,101) in let s = p(s,21,100) in let s = p(s,22,32) in let s = p(s,23,61) in
  let s = p(s,24,32) in let s = p(s,25,48) in let s = p(s,26,10) in
  run_case(s, 33, 27, 2);

fn t34(s:ints) -> ints =
  let s = p(s,0,91) in let s = p(s,1,100) in let s = p(s,2,101) in let s = p(s,3,102) in let s = p(s,4,97) in let s = p(s,5,117) in
  let s = p(s,6,108) in let s = p(s,7,116) in let s = p(s,8,93) in let s = p(s,9,0) in let s = p(s,10,10) in
  run_case(s, 34, 11, 1);

fn t35(s:ints) -> ints =
  let s = p(s,0,7) in let s = p(s,1,91) in let s = p(s,2,100) in let s = p(s,3,101) in let s = p(s,4,102) in let s = p(s,5,97) in
  let s = p(s,6,117) in let s = p(s,7,108) in let s = p(s,8,116) in let s = p(s,9,93) in let s = p(s,10,10) in
  run_case(s, 35, 11, 1);

fn t36(s:ints) -> ints =
  let s = p(s,0,91) in let s = p(s,1,100) in let s = p(s,2,101) in let s = p(s,3,102) in let s = p(s,4,97) in let s = p(s,5,117) in
  let s = p(s,6,108) in let s = p(s,7,116) in let s = p(s,8,93) in let s = p(s,9,27) in let s = p(s,10,10) in
  run_case(s, 36, 11, 1);

fn t37(s:ints) -> ints =
  let s = p(s,0,91) in let s = p(s,1,100) in let s = p(s,2,101) in let s = p(s,3,102) in let s = p(s,4,97) in let s = p(s,5,117) in
  let s = p(s,6,108) in let s = p(s,7,116) in let s = p(s,8,93) in let s = p(s,9,127) in let s = p(s,10,10) in
  run_case(s, 37, 11, 1);

fn t38(s:ints) -> ints =
  let s = p(s,0,91) in let s = p(s,1,100) in let s = p(s,2,101) in let s = p(s,3,102) in let s = p(s,4,97) in let s = p(s,5,117) in
  let s = p(s,6,108) in let s = p(s,7,116) in let s = p(s,8,93) in let s = p(s,9,13) in
  run_case(s, 38, 10, 7);

fn t39(s:ints) -> ints =
  let s = p(s,0,91) in let s = p(s,1,100) in let s = p(s,2,101) in let s = p(s,3,102) in let s = p(s,4,97) in let s = p(s,5,117) in
  let s = p(s,6,108) in let s = p(s,7,116) in let s = p(s,8,93) in let s = p(s,9,13) in let s = p(s,10,91) in let s = p(s,11,116) in
  let s = p(s,12,99) in let s = p(s,13,112) in let s = p(s,14,58) in let s = p(s,15,47) in let s = p(s,16,47) in let s = p(s,17,49) in
  let s = p(s,18,93) in let s = p(s,19,10) in
  run_case(s, 39, 20, 7);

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
  let s = p(s,0,91) in let s = p(s,1,109) in let s = p(s,2,111) in let s = p(s,3,110) in let s = p(s,4,105) in let s = p(s,5,116) in
  let s = p(s,6,111) in let s = p(s,7,114) in let s = p(s,8,58) in let s = p(s,9,47) in let s = p(s,10,47) in let s = p(s,11,47) in
  let s = p(s,12,118) in let s = p(s,13,97) in let s = p(s,14,114) in let s = p(s,15,47) in let s = p(s,16,108) in let s = p(s,17,111) in
  let s = p(s,18,103) in let s = p(s,19,10) in
  run_case(s, 42, 20, 4);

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
  wr(s, 7, 1397771339);

fn main(s:ints) -> ints =
  finish_main(iterate(sum_pass_step, 44, wr(run_all_d(run_all_c(run_all_b(run_all_a(s)))), 1, 0), 0));
