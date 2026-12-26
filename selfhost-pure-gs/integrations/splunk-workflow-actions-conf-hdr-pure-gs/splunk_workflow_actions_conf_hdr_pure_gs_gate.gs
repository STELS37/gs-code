// splunk_workflow_actions_conf_hdr_pure_gs_gate.gs
// Pure-GS zero-libc ELF64 validator for Splunk workflow_actions.conf headers.
// Allowlisted keys (12):
//   1  display_location          (bit 1)
//   2  fields                    (bit 2)
//   3  label                     (bit 4)
//   4  type                      (bit 8)
//   5  link.method               (bit 16)
//   6  link.target               (bit 32)
//   7  link.uri                  (bit 64)
//   8  search.search_string      (bit 128)
//   9  search.target             (bit 256)
//  10  search.preserve_timerange (bit 512)
//  11  disabled                  (bit 1024)
//  12  eventtypes                (bit 2048)
// Magic header: 0x53505741 ("SPWA" = 1397774145)

fn rd(s:ints, i:int) -> int = ints_get(s, i, 0);
fn wr(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn is_key_char(c:int) -> int =
  ((c >= 97) && (c <= 122)) ? 1 :
  ((c >= 65) && (c <= 90)) ? 1 :
  ((c >= 48) && (c <= 57)) ? 1 :
  (c == 95) ? 1 : (c == 45) ? 1 : (c == 46) ? 1 : 0;

fn kb(s:ints, j:int) -> int = rd(s, 216 + j);

fn is_k1(s:ints, l:int) -> int =
  (l != 16) ? 0 : ((kb(s,0)==100)&&(kb(s,1)==105)&&(kb(s,2)==115)&&(kb(s,3)==112)&&(kb(s,4)==108)&&(kb(s,5)==97)&&(kb(s,6)==121)&&(kb(s,7)==95)&&(kb(s,8)==108)&&(kb(s,9)==111)&&(kb(s,10)==99)&&(kb(s,11)==97)&&(kb(s,12)==116)&&(kb(s,13)==105)&&(kb(s,14)==111)&&(kb(s,15)==110)) ? 1 : 0;

fn is_k2(s:ints, l:int) -> int =
  (l != 6) ? 0 : ((kb(s,0)==102)&&(kb(s,1)==105)&&(kb(s,2)==101)&&(kb(s,3)==108)&&(kb(s,4)==100)&&(kb(s,5)==115)) ? 1 : 0;

fn is_k3(s:ints, l:int) -> int =
  (l != 5) ? 0 : ((kb(s,0)==108)&&(kb(s,1)==97)&&(kb(s,2)==98)&&(kb(s,3)==101)&&(kb(s,4)==108)) ? 1 : 0;

fn is_k4(s:ints, l:int) -> int =
  (l != 4) ? 0 : ((kb(s,0)==116)&&(kb(s,1)==121)&&(kb(s,2)==112)&&(kb(s,3)==101)) ? 1 : 0;

fn is_k5(s:ints, l:int) -> int =
  (l != 11) ? 0 : ((kb(s,0)==108)&&(kb(s,1)==105)&&(kb(s,2)==110)&&(kb(s,3)==107)&&(kb(s,4)==46)&&(kb(s,5)==109)&&(kb(s,6)==101)&&(kb(s,7)==116)&&(kb(s,8)==104)&&(kb(s,9)==111)&&(kb(s,10)==100)) ? 1 : 0;

fn is_k6(s:ints, l:int) -> int =
  (l != 11) ? 0 : ((kb(s,0)==108)&&(kb(s,1)==105)&&(kb(s,2)==110)&&(kb(s,3)==107)&&(kb(s,4)==46)&&(kb(s,5)==116)&&(kb(s,6)==97)&&(kb(s,7)==114)&&(kb(s,8)==103)&&(kb(s,9)==101)&&(kb(s,10)==116)) ? 1 : 0;

fn is_k7(s:ints, l:int) -> int =
  (l != 8) ? 0 : ((kb(s,0)==108)&&(kb(s,1)==105)&&(kb(s,2)==110)&&(kb(s,3)==107)&&(kb(s,4)==46)&&(kb(s,5)==117)&&(kb(s,6)==114)&&(kb(s,7)==105)) ? 1 : 0;

fn is_k8(s:ints, l:int) -> int =
  (l != 20) ? 0 : ((kb(s,0)==115)&&(kb(s,1)==101)&&(kb(s,2)==97)&&(kb(s,3)==114)&&(kb(s,4)==99)&&(kb(s,5)==104)&&(kb(s,6)==46)&&(kb(s,7)==115)&&(kb(s,8)==101)&&(kb(s,9)==97)&&(kb(s,10)==114)&&(kb(s,11)==99)&&(kb(s,12)==104)&&(kb(s,13)==95)&&(kb(s,14)==115)&&(kb(s,15)==116)&&(kb(s,16)==114)&&(kb(s,17)==105)&&(kb(s,18)==110)&&(kb(s,19)==103)) ? 1 : 0;

fn is_k9(s:ints, l:int) -> int =
  (l != 13) ? 0 : ((kb(s,0)==115)&&(kb(s,1)==101)&&(kb(s,2)==97)&&(kb(s,3)==114)&&(kb(s,4)==99)&&(kb(s,5)==104)&&(kb(s,6)==46)&&(kb(s,7)==116)&&(kb(s,8)==97)&&(kb(s,9)==114)&&(kb(s,10)==103)&&(kb(s,11)==101)&&(kb(s,12)==116)) ? 1 : 0;

fn is_k10(s:ints, l:int) -> int =
  (l != 25) ? 0 : ((kb(s,0)==115)&&(kb(s,1)==101)&&(kb(s,2)==97)&&(kb(s,3)==114)&&(kb(s,4)==99)&&(kb(s,5)==104)&&(kb(s,6)==46)&&(kb(s,7)==112)&&(kb(s,8)==114)&&(kb(s,9)==101)&&(kb(s,10)==115)&&(kb(s,11)==101)&&(kb(s,12)==114)&&(kb(s,13)==118)&&(kb(s,14)==101)&&(kb(s,15)==95)&&(kb(s,16)==116)&&(kb(s,17)==105)&&(kb(s,18)==109)&&(kb(s,19)==101)&&(kb(s,20)==114)&&(kb(s,21)==97)&&(kb(s,22)==110)&&(kb(s,23)==103)&&(kb(s,24)==101)) ? 1 : 0;

fn is_k11(s:ints, l:int) -> int =
  (l != 8) ? 0 : ((kb(s,0)==100)&&(kb(s,1)==105)&&(kb(s,2)==115)&&(kb(s,3)==97)&&(kb(s,4)==98)&&(kb(s,5)==108)&&(kb(s,6)==101)&&(kb(s,7)==100)) ? 1 : 0;

fn is_k12(s:ints, l:int) -> int =
  (l != 10) ? 0 : ((kb(s,0)==101)&&(kb(s,1)==118)&&(kb(s,2)==101)&&(kb(s,3)==110)&&(kb(s,4)==116)&&(kb(s,5)==116)&&(kb(s,6)==121)&&(kb(s,7)==112)&&(kb(s,8)==101)&&(kb(s,9)==115)) ? 1 : 0;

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
  let s = p(s,0,100) in let s = p(s,1,105) in let s = p(s,2,115) in let s = p(s,3,112) in let s = p(s,4,108) in let s = p(s,5,97) in
  let s = p(s,6,121) in let s = p(s,7,95) in let s = p(s,8,108) in let s = p(s,9,111) in let s = p(s,10,99) in let s = p(s,11,97) in
  let s = p(s,12,116) in let s = p(s,13,105) in let s = p(s,14,111) in let s = p(s,15,110) in let s = p(s,16,32) in let s = p(s,17,61) in
  let s = p(s,18,32) in let s = p(s,19,98) in let s = p(s,20,111) in let s = p(s,21,116) in let s = p(s,22,104) in let s = p(s,23,10) in
  run_case(s, 0, 24, 0);

fn t1(s:ints) -> ints =
  let s = p(s,0,102) in let s = p(s,1,105) in let s = p(s,2,101) in let s = p(s,3,108) in let s = p(s,4,100) in let s = p(s,5,115) in
  let s = p(s,6,32) in let s = p(s,7,61) in let s = p(s,8,32) in let s = p(s,9,115) in let s = p(s,10,114) in let s = p(s,11,99) in
  let s = p(s,12,95) in let s = p(s,13,105) in let s = p(s,14,112) in let s = p(s,15,44) in let s = p(s,16,100) in let s = p(s,17,101) in
  let s = p(s,18,115) in let s = p(s,19,116) in let s = p(s,20,95) in let s = p(s,21,105) in let s = p(s,22,112) in let s = p(s,23,10) in
  run_case(s, 1, 24, 0);

fn t2(s:ints) -> ints =
  let s = p(s,0,108) in let s = p(s,1,97) in let s = p(s,2,98) in let s = p(s,3,101) in let s = p(s,4,108) in let s = p(s,5,32) in
  let s = p(s,6,61) in let s = p(s,7,32) in let s = p(s,8,76) in let s = p(s,9,111) in let s = p(s,10,111) in let s = p(s,11,107) in
  let s = p(s,12,117) in let s = p(s,13,112) in let s = p(s,14,32) in let s = p(s,15,73) in let s = p(s,16,80) in let s = p(s,17,10) in
  run_case(s, 2, 18, 0);

fn t3(s:ints) -> ints =
  let s = p(s,0,116) in let s = p(s,1,121) in let s = p(s,2,112) in let s = p(s,3,101) in let s = p(s,4,32) in let s = p(s,5,61) in
  let s = p(s,6,32) in let s = p(s,7,108) in let s = p(s,8,105) in let s = p(s,9,110) in let s = p(s,10,107) in let s = p(s,11,10) in
  run_case(s, 3, 12, 0);

fn t4(s:ints) -> ints =
  let s = p(s,0,108) in let s = p(s,1,105) in let s = p(s,2,110) in let s = p(s,3,107) in let s = p(s,4,46) in let s = p(s,5,109) in
  let s = p(s,6,101) in let s = p(s,7,116) in let s = p(s,8,104) in let s = p(s,9,111) in let s = p(s,10,100) in let s = p(s,11,32) in
  let s = p(s,12,61) in let s = p(s,13,32) in let s = p(s,14,103) in let s = p(s,15,101) in let s = p(s,16,116) in let s = p(s,17,10) in
  run_case(s, 4, 18, 0);

fn t5(s:ints) -> ints =
  let s = p(s,0,108) in let s = p(s,1,105) in let s = p(s,2,110) in let s = p(s,3,107) in let s = p(s,4,46) in let s = p(s,5,116) in
  let s = p(s,6,97) in let s = p(s,7,114) in let s = p(s,8,103) in let s = p(s,9,101) in let s = p(s,10,116) in let s = p(s,11,32) in
  let s = p(s,12,61) in let s = p(s,13,32) in let s = p(s,14,98) in let s = p(s,15,108) in let s = p(s,16,97) in let s = p(s,17,110) in
  let s = p(s,18,107) in let s = p(s,19,10) in
  run_case(s, 5, 20, 0);

fn t6(s:ints) -> ints =
  let s = p(s,0,108) in let s = p(s,1,105) in let s = p(s,2,110) in let s = p(s,3,107) in let s = p(s,4,46) in let s = p(s,5,117) in
  let s = p(s,6,114) in let s = p(s,7,105) in let s = p(s,8,32) in let s = p(s,9,61) in let s = p(s,10,32) in let s = p(s,11,104) in
  let s = p(s,12,116) in let s = p(s,13,116) in let s = p(s,14,112) in let s = p(s,15,115) in let s = p(s,16,58) in let s = p(s,17,47) in
  let s = p(s,18,47) in let s = p(s,19,101) in let s = p(s,20,120) in let s = p(s,21,97) in let s = p(s,22,109) in let s = p(s,23,112) in
  let s = p(s,24,108) in let s = p(s,25,101) in let s = p(s,26,46) in let s = p(s,27,99) in let s = p(s,28,111) in let s = p(s,29,109) in
  let s = p(s,30,47) in let s = p(s,31,105) in let s = p(s,32,112) in let s = p(s,33,10) in
  run_case(s, 6, 34, 0);

fn t7(s:ints) -> ints =
  let s = p(s,0,115) in let s = p(s,1,101) in let s = p(s,2,97) in let s = p(s,3,114) in let s = p(s,4,99) in let s = p(s,5,104) in
  let s = p(s,6,46) in let s = p(s,7,115) in let s = p(s,8,101) in let s = p(s,9,97) in let s = p(s,10,114) in let s = p(s,11,99) in
  let s = p(s,12,104) in let s = p(s,13,95) in let s = p(s,14,115) in let s = p(s,15,116) in let s = p(s,16,114) in let s = p(s,17,105) in
  let s = p(s,18,110) in let s = p(s,19,103) in let s = p(s,20,32) in let s = p(s,21,61) in let s = p(s,22,32) in let s = p(s,23,105) in
  let s = p(s,24,110) in let s = p(s,25,100) in let s = p(s,26,101) in let s = p(s,27,120) in let s = p(s,28,61) in let s = p(s,29,110) in
  let s = p(s,30,101) in let s = p(s,31,116) in let s = p(s,32,32) in let s = p(s,33,115) in let s = p(s,34,114) in let s = p(s,35,99) in
  let s = p(s,36,61) in let s = p(s,37,36) in let s = p(s,38,115) in let s = p(s,39,114) in let s = p(s,40,99) in let s = p(s,41,36) in
  let s = p(s,42,10) in
  run_case(s, 7, 43, 0);

fn t8(s:ints) -> ints =
  let s = p(s,0,115) in let s = p(s,1,101) in let s = p(s,2,97) in let s = p(s,3,114) in let s = p(s,4,99) in let s = p(s,5,104) in
  let s = p(s,6,46) in let s = p(s,7,116) in let s = p(s,8,97) in let s = p(s,9,114) in let s = p(s,10,103) in let s = p(s,11,101) in
  let s = p(s,12,116) in let s = p(s,13,32) in let s = p(s,14,61) in let s = p(s,15,32) in let s = p(s,16,98) in let s = p(s,17,108) in
  let s = p(s,18,97) in let s = p(s,19,110) in let s = p(s,20,107) in let s = p(s,21,10) in
  run_case(s, 8, 22, 0);

fn t9(s:ints) -> ints =
  let s = p(s,0,115) in let s = p(s,1,101) in let s = p(s,2,97) in let s = p(s,3,114) in let s = p(s,4,99) in let s = p(s,5,104) in
  let s = p(s,6,46) in let s = p(s,7,112) in let s = p(s,8,114) in let s = p(s,9,101) in let s = p(s,10,115) in let s = p(s,11,101) in
  let s = p(s,12,114) in let s = p(s,13,118) in let s = p(s,14,101) in let s = p(s,15,95) in let s = p(s,16,116) in let s = p(s,17,105) in
  let s = p(s,18,109) in let s = p(s,19,101) in let s = p(s,20,114) in let s = p(s,21,97) in let s = p(s,22,110) in let s = p(s,23,103) in
  let s = p(s,24,101) in let s = p(s,25,32) in let s = p(s,26,61) in let s = p(s,27,32) in let s = p(s,28,116) in let s = p(s,29,114) in
  let s = p(s,30,117) in let s = p(s,31,101) in let s = p(s,32,10) in
  run_case(s, 9, 33, 0);

fn t10(s:ints) -> ints =
  let s = p(s,0,100) in let s = p(s,1,105) in let s = p(s,2,115) in let s = p(s,3,97) in let s = p(s,4,98) in let s = p(s,5,108) in
  let s = p(s,6,101) in let s = p(s,7,100) in let s = p(s,8,32) in let s = p(s,9,61) in let s = p(s,10,32) in let s = p(s,11,48) in
  let s = p(s,12,10) in
  run_case(s, 10, 13, 0);

fn t11(s:ints) -> ints =
  let s = p(s,0,101) in let s = p(s,1,118) in let s = p(s,2,101) in let s = p(s,3,110) in let s = p(s,4,116) in let s = p(s,5,116) in
  let s = p(s,6,121) in let s = p(s,7,112) in let s = p(s,8,101) in let s = p(s,9,115) in let s = p(s,10,32) in let s = p(s,11,61) in
  let s = p(s,12,32) in let s = p(s,13,110) in let s = p(s,14,101) in let s = p(s,15,116) in let s = p(s,16,95) in let s = p(s,17,116) in
  let s = p(s,18,114) in let s = p(s,19,97) in let s = p(s,20,102) in let s = p(s,21,102) in let s = p(s,22,105) in let s = p(s,23,99) in
  let s = p(s,24,10) in
  run_case(s, 11, 25, 0);

fn t12(s:ints) -> ints =
  let s = p(s,0,91) in let s = p(s,1,119) in let s = p(s,2,104) in let s = p(s,3,111) in let s = p(s,4,105) in let s = p(s,5,115) in
  let s = p(s,6,95) in let s = p(s,7,108) in let s = p(s,8,111) in let s = p(s,9,111) in let s = p(s,10,107) in let s = p(s,11,117) in
  let s = p(s,12,112) in let s = p(s,13,93) in let s = p(s,14,10) in let s = p(s,15,100) in let s = p(s,16,105) in let s = p(s,17,115) in
  let s = p(s,18,112) in let s = p(s,19,108) in let s = p(s,20,97) in let s = p(s,21,121) in let s = p(s,22,95) in let s = p(s,23,108) in
  let s = p(s,24,111) in let s = p(s,25,99) in let s = p(s,26,97) in let s = p(s,27,116) in let s = p(s,28,105) in let s = p(s,29,111) in
  let s = p(s,30,110) in let s = p(s,31,32) in let s = p(s,32,61) in let s = p(s,33,32) in let s = p(s,34,102) in let s = p(s,35,105) in
  let s = p(s,36,101) in let s = p(s,37,108) in let s = p(s,38,100) in let s = p(s,39,95) in let s = p(s,40,109) in let s = p(s,41,101) in
  let s = p(s,42,110) in let s = p(s,43,117) in let s = p(s,44,10) in
  run_case(s, 12, 45, 0);

fn t13(s:ints) -> ints =
  let s = p(s,0,91) in let s = p(s,1,112) in let s = p(s,2,105) in let s = p(s,3,118) in let s = p(s,4,111) in let s = p(s,5,116) in
  let s = p(s,6,95) in let s = p(s,7,117) in let s = p(s,8,115) in let s = p(s,9,101) in let s = p(s,10,114) in let s = p(s,11,93) in
  let s = p(s,12,10) in let s = p(s,13,116) in let s = p(s,14,121) in let s = p(s,15,112) in let s = p(s,16,101) in let s = p(s,17,32) in
  let s = p(s,18,61) in let s = p(s,19,32) in let s = p(s,20,115) in let s = p(s,21,101) in let s = p(s,22,97) in let s = p(s,23,114) in
  let s = p(s,24,99) in let s = p(s,25,104) in let s = p(s,26,10) in let s = p(s,27,115) in let s = p(s,28,101) in let s = p(s,29,97) in
  let s = p(s,30,114) in let s = p(s,31,99) in let s = p(s,32,104) in let s = p(s,33,46) in let s = p(s,34,116) in let s = p(s,35,97) in
  let s = p(s,36,114) in let s = p(s,37,103) in let s = p(s,38,101) in let s = p(s,39,116) in let s = p(s,40,32) in let s = p(s,41,61) in
  let s = p(s,42,32) in let s = p(s,43,115) in let s = p(s,44,101) in let s = p(s,45,108) in let s = p(s,46,102) in let s = p(s,47,10) in
  run_case(s, 13, 48, 0);

fn t14(s:ints) -> ints =
  let s = p(s,0,91) in let s = p(s,1,111) in let s = p(s,2,112) in let s = p(s,3,101) in let s = p(s,4,110) in let s = p(s,5,95) in
  let s = p(s,6,116) in let s = p(s,7,105) in let s = p(s,8,99) in let s = p(s,9,107) in let s = p(s,10,101) in let s = p(s,11,116) in
  let s = p(s,12,93) in let s = p(s,13,10) in let s = p(s,14,108) in let s = p(s,15,105) in let s = p(s,16,110) in let s = p(s,17,107) in
  let s = p(s,18,46) in let s = p(s,19,109) in let s = p(s,20,101) in let s = p(s,21,116) in let s = p(s,22,104) in let s = p(s,23,111) in
  let s = p(s,24,100) in let s = p(s,25,32) in let s = p(s,26,61) in let s = p(s,27,32) in let s = p(s,28,112) in let s = p(s,29,111) in
  let s = p(s,30,115) in let s = p(s,31,116) in let s = p(s,32,10) in let s = p(s,33,108) in let s = p(s,34,105) in let s = p(s,35,110) in
  let s = p(s,36,107) in let s = p(s,37,46) in let s = p(s,38,116) in let s = p(s,39,97) in let s = p(s,40,114) in let s = p(s,41,103) in
  let s = p(s,42,101) in let s = p(s,43,116) in let s = p(s,44,32) in let s = p(s,45,61) in let s = p(s,46,32) in let s = p(s,47,98) in
  let s = p(s,48,108) in let s = p(s,49,97) in let s = p(s,50,110) in let s = p(s,51,107) in let s = p(s,52,10) in
  run_case(s, 14, 53, 0);

fn t15(s:ints) -> ints =
  let s = p(s,0,91) in let s = p(s,1,116) in let s = p(s,2,114) in let s = p(s,3,97) in let s = p(s,4,99) in let s = p(s,5,101) in
  let s = p(s,6,95) in let s = p(s,7,104) in let s = p(s,8,111) in let s = p(s,9,115) in let s = p(s,10,116) in let s = p(s,11,93) in
  let s = p(s,12,10) in let s = p(s,13,101) in let s = p(s,14,118) in let s = p(s,15,101) in let s = p(s,16,110) in let s = p(s,17,116) in
  let s = p(s,18,116) in let s = p(s,19,121) in let s = p(s,20,112) in let s = p(s,21,101) in let s = p(s,22,115) in let s = p(s,23,32) in
  let s = p(s,24,61) in let s = p(s,25,32) in let s = p(s,26,119) in let s = p(s,27,101) in let s = p(s,28,98) in let s = p(s,29,95) in
  let s = p(s,30,101) in let s = p(s,31,114) in let s = p(s,32,114) in let s = p(s,33,10) in let s = p(s,34,100) in let s = p(s,35,105) in
  let s = p(s,36,115) in let s = p(s,37,97) in let s = p(s,38,98) in let s = p(s,39,108) in let s = p(s,40,101) in let s = p(s,41,100) in
  let s = p(s,42,32) in let s = p(s,43,61) in let s = p(s,44,32) in let s = p(s,45,48) in let s = p(s,46,10) in
  run_case(s, 15, 47, 0);

fn t16(s:ints) -> ints =
  let s = p(s,0,35) in let s = p(s,1,32) in let s = p(s,2,119) in let s = p(s,3,111) in let s = p(s,4,114) in let s = p(s,5,107) in
  let s = p(s,6,102) in let s = p(s,7,108) in let s = p(s,8,111) in let s = p(s,9,119) in let s = p(s,10,95) in let s = p(s,11,97) in
  let s = p(s,12,99) in let s = p(s,13,116) in let s = p(s,14,105) in let s = p(s,15,111) in let s = p(s,16,110) in let s = p(s,17,115) in
  let s = p(s,18,46) in let s = p(s,19,99) in let s = p(s,20,111) in let s = p(s,21,110) in let s = p(s,22,102) in let s = p(s,23,10) in
  let s = p(s,24,116) in let s = p(s,25,121) in let s = p(s,26,112) in let s = p(s,27,101) in let s = p(s,28,32) in let s = p(s,29,61) in
  let s = p(s,30,32) in let s = p(s,31,108) in let s = p(s,32,105) in let s = p(s,33,110) in let s = p(s,34,107) in let s = p(s,35,10) in
  run_case(s, 16, 36, 0);

fn t17(s:ints) -> ints =
  let s = p(s,0,59) in let s = p(s,1,32) in let s = p(s,2,115) in let s = p(s,3,101) in let s = p(s,4,109) in let s = p(s,5,105) in
  let s = p(s,6,99) in let s = p(s,7,111) in let s = p(s,8,108) in let s = p(s,9,111) in let s = p(s,10,110) in let s = p(s,11,32) in
  let s = p(s,12,99) in let s = p(s,13,111) in let s = p(s,14,109) in let s = p(s,15,109) in let s = p(s,16,101) in let s = p(s,17,110) in
  let s = p(s,18,116) in let s = p(s,19,10) in let s = p(s,20,108) in let s = p(s,21,97) in let s = p(s,22,98) in let s = p(s,23,101) in
  let s = p(s,24,108) in let s = p(s,25,32) in let s = p(s,26,61) in let s = p(s,27,32) in let s = p(s,28,73) in let s = p(s,29,110) in
  let s = p(s,30,115) in let s = p(s,31,112) in let s = p(s,32,101) in let s = p(s,33,99) in let s = p(s,34,116) in let s = p(s,35,10) in
  run_case(s, 17, 36, 0);

fn t18(s:ints) -> ints =
  let s = p(s,0,10) in let s = p(s,1,35) in let s = p(s,2,32) in let s = p(s,3,99) in let s = p(s,4,49) in let s = p(s,5,10) in
  let s = p(s,6,59) in let s = p(s,7,32) in let s = p(s,8,99) in let s = p(s,9,50) in let s = p(s,10,10) in let s = p(s,11,91) in
  let s = p(s,12,119) in let s = p(s,13,97) in let s = p(s,14,95) in let s = p(s,15,111) in let s = p(s,16,107) in let s = p(s,17,93) in
  let s = p(s,18,10) in let s = p(s,19,100) in let s = p(s,20,105) in let s = p(s,21,115) in let s = p(s,22,97) in let s = p(s,23,98) in
  let s = p(s,24,108) in let s = p(s,25,101) in let s = p(s,26,100) in let s = p(s,27,32) in let s = p(s,28,61) in let s = p(s,29,32) in
  let s = p(s,30,48) in let s = p(s,31,10) in
  run_case(s, 18, 32, 0);

fn t19(s:ints) -> ints =
  let s = p(s,0,91) in let s = p(s,1,119) in let s = p(s,2,97) in let s = p(s,3,95) in let s = p(s,4,119) in let s = p(s,5,105) in
  let s = p(s,6,110) in let s = p(s,7,93) in let s = p(s,8,13) in let s = p(s,9,10) in let s = p(s,10,116) in let s = p(s,11,121) in
  let s = p(s,12,112) in let s = p(s,13,101) in let s = p(s,14,32) in let s = p(s,15,61) in let s = p(s,16,32) in let s = p(s,17,108) in
  let s = p(s,18,105) in let s = p(s,19,110) in let s = p(s,20,107) in let s = p(s,21,13) in let s = p(s,22,10) in let s = p(s,23,100) in
  let s = p(s,24,105) in let s = p(s,25,115) in let s = p(s,26,97) in let s = p(s,27,98) in let s = p(s,28,108) in let s = p(s,29,101) in
  let s = p(s,30,100) in let s = p(s,31,32) in let s = p(s,32,61) in let s = p(s,33,32) in let s = p(s,34,48) in let s = p(s,35,13) in
  let s = p(s,36,10) in
  run_case(s, 19, 37, 0);

fn t20(s:ints) -> ints =
  let s = p(s,0,108) in let s = p(s,1,105) in let s = p(s,2,110) in let s = p(s,3,107) in let s = p(s,4,46) in let s = p(s,5,109) in
  let s = p(s,6,101) in let s = p(s,7,116) in let s = p(s,8,104) in let s = p(s,9,111) in let s = p(s,10,100) in let s = p(s,11,32) in
  let s = p(s,12,61) in let s = p(s,13,32) in let s = p(s,14,103) in let s = p(s,15,101) in let s = p(s,16,116) in let s = p(s,17,13) in
  let s = p(s,18,10) in let s = p(s,19,108) in let s = p(s,20,105) in let s = p(s,21,110) in let s = p(s,22,107) in let s = p(s,23,46) in
  let s = p(s,24,116) in let s = p(s,25,97) in let s = p(s,26,114) in let s = p(s,27,103) in let s = p(s,28,101) in let s = p(s,29,116) in
  let s = p(s,30,32) in let s = p(s,31,61) in let s = p(s,32,32) in let s = p(s,33,98) in let s = p(s,34,108) in let s = p(s,35,97) in
  let s = p(s,36,110) in let s = p(s,37,107) in let s = p(s,38,13) in let s = p(s,39,10) in
  run_case(s, 20, 40, 0);

fn t21(s:ints) -> ints =
  let s = p(s,0,100) in let s = p(s,1,105) in let s = p(s,2,115) in let s = p(s,3,112) in let s = p(s,4,108) in let s = p(s,5,97) in
  let s = p(s,6,121) in let s = p(s,7,95) in let s = p(s,8,108) in let s = p(s,9,111) in let s = p(s,10,99) in let s = p(s,11,97) in
  let s = p(s,12,116) in let s = p(s,13,105) in let s = p(s,14,111) in let s = p(s,15,110) in let s = p(s,16,32) in let s = p(s,17,61) in
  let s = p(s,18,32) in let s = p(s,19,98) in let s = p(s,20,111) in let s = p(s,21,116) in let s = p(s,22,104) in let s = p(s,23,10) in
  let s = p(s,24,102) in let s = p(s,25,105) in let s = p(s,26,101) in let s = p(s,27,108) in let s = p(s,28,100) in let s = p(s,29,115) in
  let s = p(s,30,32) in let s = p(s,31,61) in let s = p(s,32,32) in let s = p(s,33,104) in let s = p(s,34,111) in let s = p(s,35,115) in
  let s = p(s,36,116) in let s = p(s,37,10) in let s = p(s,38,108) in let s = p(s,39,97) in let s = p(s,40,98) in let s = p(s,41,101) in
  let s = p(s,42,108) in let s = p(s,43,32) in let s = p(s,44,61) in let s = p(s,45,32) in let s = p(s,46,67) in let s = p(s,47,104) in
  let s = p(s,48,101) in let s = p(s,49,99) in let s = p(s,50,107) in let s = p(s,51,10) in let s = p(s,52,116) in let s = p(s,53,121) in
  let s = p(s,54,112) in let s = p(s,55,101) in let s = p(s,56,32) in let s = p(s,57,61) in let s = p(s,58,32) in let s = p(s,59,108) in
  let s = p(s,60,105) in let s = p(s,61,110) in let s = p(s,62,107) in let s = p(s,63,10) in let s = p(s,64,108) in let s = p(s,65,105) in
  let s = p(s,66,110) in let s = p(s,67,107) in let s = p(s,68,46) in let s = p(s,69,109) in let s = p(s,70,101) in let s = p(s,71,116) in
  let s = p(s,72,104) in let s = p(s,73,111) in let s = p(s,74,100) in let s = p(s,75,32) in let s = p(s,76,61) in let s = p(s,77,32) in
  let s = p(s,78,103) in let s = p(s,79,101) in let s = p(s,80,116) in let s = p(s,81,10) in let s = p(s,82,108) in let s = p(s,83,105) in
  let s = p(s,84,110) in let s = p(s,85,107) in let s = p(s,86,46) in let s = p(s,87,116) in let s = p(s,88,97) in let s = p(s,89,114) in
  let s = p(s,90,103) in let s = p(s,91,101) in let s = p(s,92,116) in let s = p(s,93,32) in let s = p(s,94,61) in let s = p(s,95,32) in
  let s = p(s,96,98) in let s = p(s,97,108) in let s = p(s,98,97) in let s = p(s,99,110) in let s = p(s,100,107) in let s = p(s,101,10) in
  run_case(s, 21, 102, 0);

fn t22(s:ints) -> ints =
  let s = p(s,0,108) in let s = p(s,1,105) in let s = p(s,2,110) in let s = p(s,3,107) in let s = p(s,4,46) in let s = p(s,5,117) in
  let s = p(s,6,114) in let s = p(s,7,105) in let s = p(s,8,32) in let s = p(s,9,61) in let s = p(s,10,32) in let s = p(s,11,104) in
  let s = p(s,12,116) in let s = p(s,13,116) in let s = p(s,14,112) in let s = p(s,15,115) in let s = p(s,16,58) in let s = p(s,17,47) in
  let s = p(s,18,47) in let s = p(s,19,97) in let s = p(s,20,10) in let s = p(s,21,115) in let s = p(s,22,101) in let s = p(s,23,97) in
  let s = p(s,24,114) in let s = p(s,25,99) in let s = p(s,26,104) in let s = p(s,27,46) in let s = p(s,28,115) in let s = p(s,29,101) in
  let s = p(s,30,97) in let s = p(s,31,114) in let s = p(s,32,99) in let s = p(s,33,104) in let s = p(s,34,95) in let s = p(s,35,115) in
  let s = p(s,36,116) in let s = p(s,37,114) in let s = p(s,38,105) in let s = p(s,39,110) in let s = p(s,40,103) in let s = p(s,41,32) in
  let s = p(s,42,61) in let s = p(s,43,32) in let s = p(s,44,101) in let s = p(s,45,114) in let s = p(s,46,114) in let s = p(s,47,10) in
  let s = p(s,48,115) in let s = p(s,49,101) in let s = p(s,50,97) in let s = p(s,51,114) in let s = p(s,52,99) in let s = p(s,53,104) in
  let s = p(s,54,46) in let s = p(s,55,116) in let s = p(s,56,97) in let s = p(s,57,114) in let s = p(s,58,103) in let s = p(s,59,101) in
  let s = p(s,60,116) in let s = p(s,61,32) in let s = p(s,62,61) in let s = p(s,63,32) in let s = p(s,64,98) in let s = p(s,65,108) in
  let s = p(s,66,97) in let s = p(s,67,110) in let s = p(s,68,107) in let s = p(s,69,10) in let s = p(s,70,115) in let s = p(s,71,101) in
  let s = p(s,72,97) in let s = p(s,73,114) in let s = p(s,74,99) in let s = p(s,75,104) in let s = p(s,76,46) in let s = p(s,77,112) in
  let s = p(s,78,114) in let s = p(s,79,101) in let s = p(s,80,115) in let s = p(s,81,101) in let s = p(s,82,114) in let s = p(s,83,118) in
  let s = p(s,84,101) in let s = p(s,85,95) in let s = p(s,86,116) in let s = p(s,87,105) in let s = p(s,88,109) in let s = p(s,89,101) in
  let s = p(s,90,114) in let s = p(s,91,97) in let s = p(s,92,110) in let s = p(s,93,103) in let s = p(s,94,101) in let s = p(s,95,32) in
  let s = p(s,96,61) in let s = p(s,97,32) in let s = p(s,98,49) in let s = p(s,99,10) in let s = p(s,100,100) in let s = p(s,101,105) in
  let s = p(s,102,115) in let s = p(s,103,97) in let s = p(s,104,98) in let s = p(s,105,108) in let s = p(s,106,101) in let s = p(s,107,100) in
  let s = p(s,108,32) in let s = p(s,109,61) in let s = p(s,110,32) in let s = p(s,111,48) in let s = p(s,112,10) in let s = p(s,113,101) in
  let s = p(s,114,118) in let s = p(s,115,101) in let s = p(s,116,110) in let s = p(s,117,116) in let s = p(s,118,116) in let s = p(s,119,121) in
  let s = p(s,120,112) in let s = p(s,121,101) in let s = p(s,122,115) in let s = p(s,123,32) in let s = p(s,124,61) in let s = p(s,125,32) in
  let s = p(s,126,101) in let s = p(s,127,49) in let s = p(s,128,10) in
  run_case(s, 22, 129, 0);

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
  let s = p(s,0,108) in let s = p(s,1,105) in let s = p(s,2,110) in let s = p(s,3,107) in let s = p(s,4,46) in let s = p(s,5,104) in
  let s = p(s,6,101) in let s = p(s,7,97) in let s = p(s,8,100) in let s = p(s,9,101) in let s = p(s,10,114) in let s = p(s,11,115) in
  let s = p(s,12,32) in let s = p(s,13,61) in let s = p(s,14,32) in let s = p(s,15,120) in let s = p(s,16,10) in
  run_case(s, 25, 17, 5);

fn t26(s:ints) -> ints =
  let s = p(s,0,115) in let s = p(s,1,101) in let s = p(s,2,97) in let s = p(s,3,114) in let s = p(s,4,99) in let s = p(s,5,104) in
  let s = p(s,6,46) in let s = p(s,7,101) in let s = p(s,8,97) in let s = p(s,9,114) in let s = p(s,10,108) in let s = p(s,11,105) in
  let s = p(s,12,101) in let s = p(s,13,115) in let s = p(s,14,116) in let s = p(s,15,32) in let s = p(s,16,61) in let s = p(s,17,32) in
  let s = p(s,18,45) in let s = p(s,19,49) in let s = p(s,20,104) in let s = p(s,21,10) in
  run_case(s, 26, 22, 5);

fn t27(s:ints) -> ints =
  let s = p(s,0,68) in let s = p(s,1,73) in let s = p(s,2,83) in let s = p(s,3,65) in let s = p(s,4,66) in let s = p(s,5,76) in
  let s = p(s,6,69) in let s = p(s,7,68) in let s = p(s,8,32) in let s = p(s,9,61) in let s = p(s,10,32) in let s = p(s,11,48) in
  let s = p(s,12,10) in
  run_case(s, 27, 13, 5);

fn t28(s:ints) -> ints =
  let s = p(s,0,101) in let s = p(s,1,118) in let s = p(s,2,101) in let s = p(s,3,110) in let s = p(s,4,116) in let s = p(s,5,116) in
  let s = p(s,6,121) in let s = p(s,7,112) in let s = p(s,8,101) in let s = p(s,9,32) in let s = p(s,10,61) in let s = p(s,11,32) in
  let s = p(s,12,119) in let s = p(s,13,101) in let s = p(s,14,98) in let s = p(s,15,10) in
  run_case(s, 28, 16, 5);

fn t29(s:ints) -> ints =
  let s = p(s,0,108) in let s = p(s,1,97) in let s = p(s,2,98) in let s = p(s,3,101) in let s = p(s,4,108) in let s = p(s,5,32) in
  let s = p(s,6,61) in let s = p(s,7,32) in let s = p(s,8,97) in let s = p(s,9,10) in let s = p(s,10,108) in let s = p(s,11,97) in
  let s = p(s,12,98) in let s = p(s,13,101) in let s = p(s,14,108) in let s = p(s,15,32) in let s = p(s,16,61) in let s = p(s,17,32) in
  let s = p(s,18,98) in let s = p(s,19,10) in
  run_case(s, 29, 20, 6);

fn t30(s:ints) -> ints =
  let s = p(s,0,100) in let s = p(s,1,105) in let s = p(s,2,115) in let s = p(s,3,97) in let s = p(s,4,98) in let s = p(s,5,108) in
  let s = p(s,6,101) in let s = p(s,7,100) in let s = p(s,8,32) in let s = p(s,9,61) in let s = p(s,10,32) in let s = p(s,11,48) in
  let s = p(s,12,13) in let s = p(s,13,10) in let s = p(s,14,116) in let s = p(s,15,121) in let s = p(s,16,112) in let s = p(s,17,101) in
  let s = p(s,18,32) in let s = p(s,19,61) in let s = p(s,20,32) in let s = p(s,21,108) in let s = p(s,22,105) in let s = p(s,23,110) in
  let s = p(s,24,107) in let s = p(s,25,13) in let s = p(s,26,10) in let s = p(s,27,100) in let s = p(s,28,105) in let s = p(s,29,115) in
  let s = p(s,30,97) in let s = p(s,31,98) in let s = p(s,32,108) in let s = p(s,33,101) in let s = p(s,34,100) in let s = p(s,35,32) in
  let s = p(s,36,61) in let s = p(s,37,32) in let s = p(s,38,49) in let s = p(s,39,13) in let s = p(s,40,10) in
  run_case(s, 30, 41, 6);

fn t31(s:ints) -> ints =
  let s = p(s,0,108) in let s = p(s,1,105) in let s = p(s,2,110) in let s = p(s,3,107) in let s = p(s,4,46) in let s = p(s,5,109) in
  let s = p(s,6,101) in let s = p(s,7,116) in let s = p(s,8,104) in let s = p(s,9,111) in let s = p(s,10,100) in let s = p(s,11,32) in
  let s = p(s,12,61) in let s = p(s,13,32) in let s = p(s,14,103) in let s = p(s,15,101) in let s = p(s,16,116) in let s = p(s,17,10) in
  let s = p(s,18,108) in let s = p(s,19,105) in let s = p(s,20,110) in let s = p(s,21,107) in let s = p(s,22,46) in let s = p(s,23,109) in
  let s = p(s,24,101) in let s = p(s,25,116) in let s = p(s,26,104) in let s = p(s,27,111) in let s = p(s,28,100) in let s = p(s,29,32) in
  let s = p(s,30,61) in let s = p(s,31,32) in let s = p(s,32,112) in let s = p(s,33,111) in let s = p(s,34,115) in let s = p(s,35,116) in
  let s = p(s,36,10) in
  run_case(s, 31, 37, 6);

fn t32(s:ints) -> ints =
  let s = p(s,0,9) in let s = p(s,1,100) in let s = p(s,2,105) in let s = p(s,3,115) in let s = p(s,4,97) in let s = p(s,5,98) in
  let s = p(s,6,108) in let s = p(s,7,101) in let s = p(s,8,100) in let s = p(s,9,32) in let s = p(s,10,61) in let s = p(s,11,32) in
  let s = p(s,12,48) in let s = p(s,13,10) in
  run_case(s, 32, 14, 2);

fn t33(s:ints) -> ints =
  let s = p(s,0,116) in let s = p(s,1,121) in let s = p(s,2,112) in let s = p(s,3,101) in let s = p(s,4,32) in let s = p(s,5,61) in
  let s = p(s,6,9) in let s = p(s,7,108) in let s = p(s,8,105) in let s = p(s,9,110) in let s = p(s,10,107) in let s = p(s,11,10) in
  run_case(s, 33, 12, 2);

fn t34(s:ints) -> ints =
  let s = p(s,0,100) in let s = p(s,1,105) in let s = p(s,2,115) in let s = p(s,3,97) in let s = p(s,4,98) in let s = p(s,5,108) in
  let s = p(s,6,101) in let s = p(s,7,100) in let s = p(s,8,32) in let s = p(s,9,61) in let s = p(s,10,32) in let s = p(s,11,48) in
  let s = p(s,12,1) in let s = p(s,13,10) in
  run_case(s, 34, 14, 1);

fn t35(s:ints) -> ints =
  let s = p(s,0,108) in let s = p(s,1,97) in let s = p(s,2,98) in let s = p(s,3,101) in let s = p(s,4,108) in let s = p(s,5,32) in
  let s = p(s,6,61) in let s = p(s,7,32) in let s = p(s,8,7) in let s = p(s,9,97) in let s = p(s,10,10) in
  run_case(s, 35, 11, 1);

fn t36(s:ints) -> ints =
  let s = p(s,0,116) in let s = p(s,1,121) in let s = p(s,2,112) in let s = p(s,3,101) in let s = p(s,4,32) in let s = p(s,5,61) in
  let s = p(s,6,32) in let s = p(s,7,27) in let s = p(s,8,108) in let s = p(s,9,105) in let s = p(s,10,110) in let s = p(s,11,107) in
  let s = p(s,12,10) in
  run_case(s, 36, 13, 1);

fn t37(s:ints) -> ints =
  let s = p(s,0,102) in let s = p(s,1,105) in let s = p(s,2,101) in let s = p(s,3,108) in let s = p(s,4,100) in let s = p(s,5,115) in
  let s = p(s,6,32) in let s = p(s,7,61) in let s = p(s,8,32) in let s = p(s,9,104) in let s = p(s,10,111) in let s = p(s,11,115) in
  let s = p(s,12,116) in let s = p(s,13,127) in let s = p(s,14,10) in
  run_case(s, 37, 15, 1);

fn t38(s:ints) -> ints =
  let s = p(s,0,100) in let s = p(s,1,105) in let s = p(s,2,115) in let s = p(s,3,97) in let s = p(s,4,98) in let s = p(s,5,108) in
  let s = p(s,6,101) in let s = p(s,7,100) in let s = p(s,8,32) in let s = p(s,9,61) in let s = p(s,10,32) in let s = p(s,11,48) in
  let s = p(s,12,13) in let s = p(s,13,116) in let s = p(s,14,121) in let s = p(s,15,112) in let s = p(s,16,101) in let s = p(s,17,32) in
  let s = p(s,18,61) in let s = p(s,19,32) in let s = p(s,20,108) in let s = p(s,21,105) in let s = p(s,22,110) in let s = p(s,23,107) in
  let s = p(s,24,10) in
  run_case(s, 38, 25, 7);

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
  let s = p(s,12,108) in let s = p(s,13,121) in let s = p(s,14,10) in let s = p(s,15,91) in let s = p(s,16,119) in let s = p(s,17,97) in
  let s = p(s,18,95) in let s = p(s,19,101) in let s = p(s,20,109) in let s = p(s,21,112) in let s = p(s,22,116) in let s = p(s,23,121) in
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
  wr(s, 7, 1397774145);

fn main(s:ints) -> ints =
  finish_main(iterate(sum_pass_step, 44, wr(run_all_d(run_all_c(run_all_b(run_all_a(s)))), 1, 0), 0));
