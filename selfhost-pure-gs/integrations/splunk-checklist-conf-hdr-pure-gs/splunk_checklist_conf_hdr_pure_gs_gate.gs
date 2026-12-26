// splunk_checklist_conf_hdr_pure_gs_gate.gs
// Pure-GS zero-libc ELF64 validator for Splunk checklist.conf headers.
// Allowlisted keys (12):
//   1  title                     (bit 1)
//   2  description               (bit 2)
//   3  applicable_to_groups      (bit 4)
//   4  category                  (bit 8)
//   5  tags                      (bit 16)
//   6  search                    (bit 32)
//   7  drilldown                 (bit 64)
//   8  failure_text              (bit 128)
//   9  disabled                  (bit 256)
//  10  doc_link                  (bit 512)
//  11  doc_title                 (bit 1024)
//  12  severity                  (bit 2048)
// Magic header: 0x5350434B ("SPCK" = 1397769035)

fn rd(s:ints, i:int) -> int = ints_get(s, i, 0);
fn wr(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn is_key_char(c:int) -> int =
  ((c >= 97) && (c <= 122)) ? 1 :
  ((c >= 65) && (c <= 90)) ? 1 :
  ((c >= 48) && (c <= 57)) ? 1 :
  (c == 95) ? 1 : (c == 45) ? 1 : (c == 46) ? 1 : 0;

fn kb(s:ints, j:int) -> int = rd(s, 216 + j);

fn is_k1(s:ints, l:int) -> int =
  (l != 5) ? 0 : ((kb(s,0)==116)&&(kb(s,1)==105)&&(kb(s,2)==116)&&(kb(s,3)==108)&&(kb(s,4)==101)) ? 1 : 0;

fn is_k2(s:ints, l:int) -> int =
  (l != 11) ? 0 : ((kb(s,0)==100)&&(kb(s,1)==101)&&(kb(s,2)==115)&&(kb(s,3)==99)&&(kb(s,4)==114)&&(kb(s,5)==105)&&(kb(s,6)==112)&&(kb(s,7)==116)&&(kb(s,8)==105)&&(kb(s,9)==111)&&(kb(s,10)==110)) ? 1 : 0;

fn is_k3(s:ints, l:int) -> int =
  (l != 20) ? 0 : ((kb(s,0)==97)&&(kb(s,1)==112)&&(kb(s,2)==112)&&(kb(s,3)==108)&&(kb(s,4)==105)&&(kb(s,5)==99)&&(kb(s,6)==97)&&(kb(s,7)==98)&&(kb(s,8)==108)&&(kb(s,9)==101)&&(kb(s,10)==95)&&(kb(s,11)==116)&&(kb(s,12)==111)&&(kb(s,13)==95)&&(kb(s,14)==103)&&(kb(s,15)==114)&&(kb(s,16)==111)&&(kb(s,17)==117)&&(kb(s,18)==112)&&(kb(s,19)==115)) ? 1 : 0;

fn is_k4(s:ints, l:int) -> int =
  (l != 8) ? 0 : ((kb(s,0)==99)&&(kb(s,1)==97)&&(kb(s,2)==116)&&(kb(s,3)==101)&&(kb(s,4)==103)&&(kb(s,5)==111)&&(kb(s,6)==114)&&(kb(s,7)==121)) ? 1 : 0;

fn is_k5(s:ints, l:int) -> int =
  (l != 4) ? 0 : ((kb(s,0)==116)&&(kb(s,1)==97)&&(kb(s,2)==103)&&(kb(s,3)==115)) ? 1 : 0;

fn is_k6(s:ints, l:int) -> int =
  (l != 6) ? 0 : ((kb(s,0)==115)&&(kb(s,1)==101)&&(kb(s,2)==97)&&(kb(s,3)==114)&&(kb(s,4)==99)&&(kb(s,5)==104)) ? 1 : 0;

fn is_k7(s:ints, l:int) -> int =
  (l != 9) ? 0 : ((kb(s,0)==100)&&(kb(s,1)==114)&&(kb(s,2)==105)&&(kb(s,3)==108)&&(kb(s,4)==108)&&(kb(s,5)==100)&&(kb(s,6)==111)&&(kb(s,7)==119)&&(kb(s,8)==110)) ? 1 : 0;

fn is_k8(s:ints, l:int) -> int =
  (l != 12) ? 0 : ((kb(s,0)==102)&&(kb(s,1)==97)&&(kb(s,2)==105)&&(kb(s,3)==108)&&(kb(s,4)==117)&&(kb(s,5)==114)&&(kb(s,6)==101)&&(kb(s,7)==95)&&(kb(s,8)==116)&&(kb(s,9)==101)&&(kb(s,10)==120)&&(kb(s,11)==116)) ? 1 : 0;

fn is_k9(s:ints, l:int) -> int =
  (l != 8) ? 0 : ((kb(s,0)==100)&&(kb(s,1)==105)&&(kb(s,2)==115)&&(kb(s,3)==97)&&(kb(s,4)==98)&&(kb(s,5)==108)&&(kb(s,6)==101)&&(kb(s,7)==100)) ? 1 : 0;

fn is_k10(s:ints, l:int) -> int =
  (l != 8) ? 0 : ((kb(s,0)==100)&&(kb(s,1)==111)&&(kb(s,2)==99)&&(kb(s,3)==95)&&(kb(s,4)==108)&&(kb(s,5)==105)&&(kb(s,6)==110)&&(kb(s,7)==107)) ? 1 : 0;

fn is_k11(s:ints, l:int) -> int =
  (l != 9) ? 0 : ((kb(s,0)==100)&&(kb(s,1)==111)&&(kb(s,2)==99)&&(kb(s,3)==95)&&(kb(s,4)==116)&&(kb(s,5)==105)&&(kb(s,6)==116)&&(kb(s,7)==108)&&(kb(s,8)==101)) ? 1 : 0;

fn is_k12(s:ints, l:int) -> int =
  (l != 8) ? 0 : ((kb(s,0)==115)&&(kb(s,1)==101)&&(kb(s,2)==118)&&(kb(s,3)==101)&&(kb(s,4)==114)&&(kb(s,5)==105)&&(kb(s,6)==116)&&(kb(s,7)==121)) ? 1 : 0;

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
  let s = p(s,0,116) in let s = p(s,1,105) in let s = p(s,2,116) in let s = p(s,3,108) in let s = p(s,4,101) in let s = p(s,5,32) in
  let s = p(s,6,61) in let s = p(s,7,32) in let s = p(s,8,67) in let s = p(s,9,104) in let s = p(s,10,101) in let s = p(s,11,99) in
  let s = p(s,12,107) in let s = p(s,13,32) in let s = p(s,14,73) in let s = p(s,15,110) in let s = p(s,16,100) in let s = p(s,17,101) in
  let s = p(s,18,120) in let s = p(s,19,101) in let s = p(s,20,114) in let s = p(s,21,32) in let s = p(s,22,68) in let s = p(s,23,105) in
  let s = p(s,24,115) in let s = p(s,25,107) in let s = p(s,26,10) in
  run_case(s, 0, 27, 0);

fn t1(s:ints) -> ints =
  let s = p(s,0,100) in let s = p(s,1,101) in let s = p(s,2,115) in let s = p(s,3,99) in let s = p(s,4,114) in let s = p(s,5,105) in
  let s = p(s,6,112) in let s = p(s,7,116) in let s = p(s,8,105) in let s = p(s,9,111) in let s = p(s,10,110) in let s = p(s,11,32) in
  let s = p(s,12,61) in let s = p(s,13,32) in let s = p(s,14,86) in let s = p(s,15,101) in let s = p(s,16,114) in let s = p(s,17,105) in
  let s = p(s,18,102) in let s = p(s,19,121) in let s = p(s,20,32) in let s = p(s,21,100) in let s = p(s,22,105) in let s = p(s,23,115) in
  let s = p(s,24,107) in let s = p(s,25,32) in let s = p(s,26,115) in let s = p(s,27,112) in let s = p(s,28,97) in let s = p(s,29,99) in
  let s = p(s,30,101) in let s = p(s,31,10) in
  run_case(s, 1, 32, 0);

fn t2(s:ints) -> ints =
  let s = p(s,0,97) in let s = p(s,1,112) in let s = p(s,2,112) in let s = p(s,3,108) in let s = p(s,4,105) in let s = p(s,5,99) in
  let s = p(s,6,97) in let s = p(s,7,98) in let s = p(s,8,108) in let s = p(s,9,101) in let s = p(s,10,95) in let s = p(s,11,116) in
  let s = p(s,12,111) in let s = p(s,13,95) in let s = p(s,14,103) in let s = p(s,15,114) in let s = p(s,16,111) in let s = p(s,17,117) in
  let s = p(s,18,112) in let s = p(s,19,115) in let s = p(s,20,32) in let s = p(s,21,61) in let s = p(s,22,32) in let s = p(s,23,100) in
  let s = p(s,24,109) in let s = p(s,25,99) in let s = p(s,26,95) in let s = p(s,27,103) in let s = p(s,28,114) in let s = p(s,29,111) in
  let s = p(s,30,117) in let s = p(s,31,112) in let s = p(s,32,95) in let s = p(s,33,105) in let s = p(s,34,110) in let s = p(s,35,100) in
  let s = p(s,36,101) in let s = p(s,37,120) in let s = p(s,38,101) in let s = p(s,39,114) in let s = p(s,40,10) in
  run_case(s, 2, 41, 0);

fn t3(s:ints) -> ints =
  let s = p(s,0,99) in let s = p(s,1,97) in let s = p(s,2,116) in let s = p(s,3,101) in let s = p(s,4,103) in let s = p(s,5,111) in
  let s = p(s,6,114) in let s = p(s,7,121) in let s = p(s,8,32) in let s = p(s,9,61) in let s = p(s,10,32) in let s = p(s,11,115) in
  let s = p(s,12,116) in let s = p(s,13,111) in let s = p(s,14,114) in let s = p(s,15,97) in let s = p(s,16,103) in let s = p(s,17,101) in
  let s = p(s,18,10) in
  run_case(s, 3, 19, 0);

fn t4(s:ints) -> ints =
  let s = p(s,0,116) in let s = p(s,1,97) in let s = p(s,2,103) in let s = p(s,3,115) in let s = p(s,4,32) in let s = p(s,5,61) in
  let s = p(s,6,32) in let s = p(s,7,100) in let s = p(s,8,105) in let s = p(s,9,115) in let s = p(s,10,107) in let s = p(s,11,44) in
  let s = p(s,12,99) in let s = p(s,13,97) in let s = p(s,14,112) in let s = p(s,15,97) in let s = p(s,16,99) in let s = p(s,17,105) in
  let s = p(s,18,116) in let s = p(s,19,121) in let s = p(s,20,10) in
  run_case(s, 4, 21, 0);

fn t5(s:ints) -> ints =
  let s = p(s,0,115) in let s = p(s,1,101) in let s = p(s,2,97) in let s = p(s,3,114) in let s = p(s,4,99) in let s = p(s,5,104) in
  let s = p(s,6,32) in let s = p(s,7,61) in let s = p(s,8,32) in let s = p(s,9,124) in let s = p(s,10,32) in let s = p(s,11,114) in
  let s = p(s,12,101) in let s = p(s,13,115) in let s = p(s,14,116) in let s = p(s,15,32) in let s = p(s,16,47) in let s = p(s,17,115) in
  let s = p(s,18,101) in let s = p(s,19,114) in let s = p(s,20,118) in let s = p(s,21,105) in let s = p(s,22,99) in let s = p(s,23,101) in
  let s = p(s,24,115) in let s = p(s,25,47) in let s = p(s,26,115) in let s = p(s,27,101) in let s = p(s,28,114) in let s = p(s,29,118) in
  let s = p(s,30,101) in let s = p(s,31,114) in let s = p(s,32,47) in let s = p(s,33,115) in let s = p(s,34,116) in let s = p(s,35,97) in
  let s = p(s,36,116) in let s = p(s,37,117) in let s = p(s,38,115) in let s = p(s,39,10) in
  run_case(s, 5, 40, 0);

fn t6(s:ints) -> ints =
  let s = p(s,0,100) in let s = p(s,1,114) in let s = p(s,2,105) in let s = p(s,3,108) in let s = p(s,4,108) in let s = p(s,5,100) in
  let s = p(s,6,111) in let s = p(s,7,119) in let s = p(s,8,110) in let s = p(s,9,32) in let s = p(s,10,61) in let s = p(s,11,32) in
  let s = p(s,12,47) in let s = p(s,13,97) in let s = p(s,14,112) in let s = p(s,15,112) in let s = p(s,16,47) in let s = p(s,17,115) in
  let s = p(s,18,112) in let s = p(s,19,108) in let s = p(s,20,117) in let s = p(s,21,110) in let s = p(s,22,107) in let s = p(s,23,95) in
  let s = p(s,24,109) in let s = p(s,25,111) in let s = p(s,26,110) in let s = p(s,27,105) in let s = p(s,28,116) in let s = p(s,29,111) in
  let s = p(s,30,114) in let s = p(s,31,105) in let s = p(s,32,110) in let s = p(s,33,103) in let s = p(s,34,95) in let s = p(s,35,99) in
  let s = p(s,36,111) in let s = p(s,37,110) in let s = p(s,38,115) in let s = p(s,39,111) in let s = p(s,40,108) in let s = p(s,41,101) in
  let s = p(s,42,10) in
  run_case(s, 6, 43, 0);

fn t7(s:ints) -> ints =
  let s = p(s,0,102) in let s = p(s,1,97) in let s = p(s,2,105) in let s = p(s,3,108) in let s = p(s,4,117) in let s = p(s,5,114) in
  let s = p(s,6,101) in let s = p(s,7,95) in let s = p(s,8,116) in let s = p(s,9,101) in let s = p(s,10,120) in let s = p(s,11,116) in
  let s = p(s,12,32) in let s = p(s,13,61) in let s = p(s,14,32) in let s = p(s,15,68) in let s = p(s,16,105) in let s = p(s,17,115) in
  let s = p(s,18,107) in let s = p(s,19,32) in let s = p(s,20,105) in let s = p(s,21,115) in let s = p(s,22,32) in let s = p(s,23,108) in
  let s = p(s,24,111) in let s = p(s,25,119) in let s = p(s,26,10) in
  run_case(s, 7, 27, 0);

fn t8(s:ints) -> ints =
  let s = p(s,0,100) in let s = p(s,1,105) in let s = p(s,2,115) in let s = p(s,3,97) in let s = p(s,4,98) in let s = p(s,5,108) in
  let s = p(s,6,101) in let s = p(s,7,100) in let s = p(s,8,32) in let s = p(s,9,61) in let s = p(s,10,32) in let s = p(s,11,48) in
  let s = p(s,12,10) in
  run_case(s, 8, 13, 0);

fn t9(s:ints) -> ints =
  let s = p(s,0,100) in let s = p(s,1,111) in let s = p(s,2,99) in let s = p(s,3,95) in let s = p(s,4,108) in let s = p(s,5,105) in
  let s = p(s,6,110) in let s = p(s,7,107) in let s = p(s,8,32) in let s = p(s,9,61) in let s = p(s,10,32) in let s = p(s,11,104) in
  let s = p(s,12,116) in let s = p(s,13,116) in let s = p(s,14,112) in let s = p(s,15,115) in let s = p(s,16,58) in let s = p(s,17,47) in
  let s = p(s,18,47) in let s = p(s,19,100) in let s = p(s,20,111) in let s = p(s,21,99) in let s = p(s,22,115) in let s = p(s,23,46) in
  let s = p(s,24,115) in let s = p(s,25,112) in let s = p(s,26,108) in let s = p(s,27,117) in let s = p(s,28,110) in let s = p(s,29,107) in
  let s = p(s,30,46) in let s = p(s,31,99) in let s = p(s,32,111) in let s = p(s,33,109) in let s = p(s,34,10) in
  run_case(s, 9, 35, 0);

fn t10(s:ints) -> ints =
  let s = p(s,0,100) in let s = p(s,1,111) in let s = p(s,2,99) in let s = p(s,3,95) in let s = p(s,4,116) in let s = p(s,5,105) in
  let s = p(s,6,116) in let s = p(s,7,108) in let s = p(s,8,101) in let s = p(s,9,32) in let s = p(s,10,61) in let s = p(s,11,32) in
  let s = p(s,12,67) in let s = p(s,13,97) in let s = p(s,14,112) in let s = p(s,15,97) in let s = p(s,16,99) in let s = p(s,17,105) in
  let s = p(s,18,116) in let s = p(s,19,121) in let s = p(s,20,32) in let s = p(s,21,71) in let s = p(s,22,117) in let s = p(s,23,105) in
  let s = p(s,24,100) in let s = p(s,25,101) in let s = p(s,26,10) in
  run_case(s, 10, 27, 0);

fn t11(s:ints) -> ints =
  let s = p(s,0,115) in let s = p(s,1,101) in let s = p(s,2,118) in let s = p(s,3,101) in let s = p(s,4,114) in let s = p(s,5,105) in
  let s = p(s,6,116) in let s = p(s,7,121) in let s = p(s,8,32) in let s = p(s,9,61) in let s = p(s,10,32) in let s = p(s,11,104) in
  let s = p(s,12,105) in let s = p(s,13,103) in let s = p(s,14,104) in let s = p(s,15,10) in
  run_case(s, 11, 16, 0);

fn t12(s:ints) -> ints =
  let s = p(s,0,91) in let s = p(s,1,100) in let s = p(s,2,105) in let s = p(s,3,115) in let s = p(s,4,107) in let s = p(s,5,95) in
  let s = p(s,6,99) in let s = p(s,7,104) in let s = p(s,8,101) in let s = p(s,9,99) in let s = p(s,10,107) in let s = p(s,11,93) in
  let s = p(s,12,10) in let s = p(s,13,116) in let s = p(s,14,105) in let s = p(s,15,116) in let s = p(s,16,108) in let s = p(s,17,101) in
  let s = p(s,18,32) in let s = p(s,19,61) in let s = p(s,20,32) in let s = p(s,21,68) in let s = p(s,22,105) in let s = p(s,23,115) in
  let s = p(s,24,107) in let s = p(s,25,10) in let s = p(s,26,115) in let s = p(s,27,101) in let s = p(s,28,118) in let s = p(s,29,101) in
  let s = p(s,30,114) in let s = p(s,31,105) in let s = p(s,32,116) in let s = p(s,33,121) in let s = p(s,34,32) in let s = p(s,35,61) in
  let s = p(s,36,32) in let s = p(s,37,104) in let s = p(s,38,105) in let s = p(s,39,103) in let s = p(s,40,104) in let s = p(s,41,10) in
  let s = p(s,42,100) in let s = p(s,43,105) in let s = p(s,44,115) in let s = p(s,45,97) in let s = p(s,46,98) in let s = p(s,47,108) in
  let s = p(s,48,101) in let s = p(s,49,100) in let s = p(s,50,32) in let s = p(s,51,61) in let s = p(s,52,32) in let s = p(s,53,48) in
  let s = p(s,54,10) in
  run_case(s, 12, 55, 0);

fn t13(s:ints) -> ints =
  let s = p(s,0,91) in let s = p(s,1,99) in let s = p(s,2,112) in let s = p(s,3,117) in let s = p(s,4,95) in let s = p(s,5,99) in
  let s = p(s,6,104) in let s = p(s,7,101) in let s = p(s,8,99) in let s = p(s,9,107) in let s = p(s,10,93) in let s = p(s,11,13) in
  let s = p(s,12,10) in let s = p(s,13,116) in let s = p(s,14,105) in let s = p(s,15,116) in let s = p(s,16,108) in let s = p(s,17,101) in
  let s = p(s,18,32) in let s = p(s,19,61) in let s = p(s,20,32) in let s = p(s,21,67) in let s = p(s,22,80) in let s = p(s,23,85) in
  let s = p(s,24,13) in let s = p(s,25,10) in let s = p(s,26,99) in let s = p(s,27,97) in let s = p(s,28,116) in let s = p(s,29,101) in
  let s = p(s,30,103) in let s = p(s,31,111) in let s = p(s,32,114) in let s = p(s,33,121) in let s = p(s,34,32) in let s = p(s,35,61) in
  let s = p(s,36,32) in let s = p(s,37,99) in let s = p(s,38,111) in let s = p(s,39,109) in let s = p(s,40,112) in let s = p(s,41,117) in
  let s = p(s,42,116) in let s = p(s,43,101) in let s = p(s,44,13) in let s = p(s,45,10) in let s = p(s,46,100) in let s = p(s,47,105) in
  let s = p(s,48,115) in let s = p(s,49,97) in let s = p(s,50,98) in let s = p(s,51,108) in let s = p(s,52,101) in let s = p(s,53,100) in
  let s = p(s,54,32) in let s = p(s,55,61) in let s = p(s,56,32) in let s = p(s,57,48) in let s = p(s,58,13) in let s = p(s,59,10) in
  run_case(s, 13, 60, 0);

fn t14(s:ints) -> ints =
  let s = p(s,0,35) in let s = p(s,1,32) in let s = p(s,2,108) in let s = p(s,3,101) in let s = p(s,4,97) in let s = p(s,5,100) in
  let s = p(s,6,105) in let s = p(s,7,110) in let s = p(s,8,103) in let s = p(s,9,32) in let s = p(s,10,104) in let s = p(s,11,97) in
  let s = p(s,12,115) in let s = p(s,13,104) in let s = p(s,14,32) in let s = p(s,15,99) in let s = p(s,16,111) in let s = p(s,17,109) in
  let s = p(s,18,109) in let s = p(s,19,101) in let s = p(s,20,110) in let s = p(s,21,116) in let s = p(s,22,10) in let s = p(s,23,91) in
  let s = p(s,24,109) in let s = p(s,25,101) in let s = p(s,26,109) in let s = p(s,27,95) in let s = p(s,28,99) in let s = p(s,29,104) in
  let s = p(s,30,101) in let s = p(s,31,99) in let s = p(s,32,107) in let s = p(s,33,93) in let s = p(s,34,10) in let s = p(s,35,116) in
  let s = p(s,36,97) in let s = p(s,37,103) in let s = p(s,38,115) in let s = p(s,39,32) in let s = p(s,40,61) in let s = p(s,41,32) in
  let s = p(s,42,114) in let s = p(s,43,97) in let s = p(s,44,109) in let s = p(s,45,10) in
  run_case(s, 14, 46, 0);

fn t15(s:ints) -> ints =
  let s = p(s,0,59) in let s = p(s,1,32) in let s = p(s,2,108) in let s = p(s,3,101) in let s = p(s,4,97) in let s = p(s,5,100) in
  let s = p(s,6,105) in let s = p(s,7,110) in let s = p(s,8,103) in let s = p(s,9,32) in let s = p(s,10,115) in let s = p(s,11,101) in
  let s = p(s,12,109) in let s = p(s,13,105) in let s = p(s,14,32) in let s = p(s,15,99) in let s = p(s,16,111) in let s = p(s,17,109) in
  let s = p(s,18,109) in let s = p(s,19,101) in let s = p(s,20,110) in let s = p(s,21,116) in let s = p(s,22,10) in let s = p(s,23,91) in
  let s = p(s,24,110) in let s = p(s,25,101) in let s = p(s,26,116) in let s = p(s,27,95) in let s = p(s,28,99) in let s = p(s,29,104) in
  let s = p(s,30,101) in let s = p(s,31,99) in let s = p(s,32,107) in let s = p(s,33,93) in let s = p(s,34,10) in let s = p(s,35,115) in
  let s = p(s,36,101) in let s = p(s,37,118) in let s = p(s,38,101) in let s = p(s,39,114) in let s = p(s,40,105) in let s = p(s,41,116) in
  let s = p(s,42,121) in let s = p(s,43,32) in let s = p(s,44,61) in let s = p(s,45,32) in let s = p(s,46,108) in let s = p(s,47,111) in
  let s = p(s,48,119) in let s = p(s,49,10) in
  run_case(s, 15, 50, 0);

fn t16(s:ints) -> ints =
  let s = p(s,0,91) in let s = p(s,1,115) in let s = p(s,2,49) in let s = p(s,3,93) in let s = p(s,4,10) in let s = p(s,5,116) in
  let s = p(s,6,105) in let s = p(s,7,116) in let s = p(s,8,108) in let s = p(s,9,101) in let s = p(s,10,32) in let s = p(s,11,61) in
  let s = p(s,12,32) in let s = p(s,13,65) in let s = p(s,14,10) in let s = p(s,15,91) in let s = p(s,16,115) in let s = p(s,17,50) in
  let s = p(s,18,93) in let s = p(s,19,10) in let s = p(s,20,99) in let s = p(s,21,97) in let s = p(s,22,116) in let s = p(s,23,101) in
  let s = p(s,24,103) in let s = p(s,25,111) in let s = p(s,26,114) in let s = p(s,27,121) in let s = p(s,28,32) in let s = p(s,29,61) in
  let s = p(s,30,32) in let s = p(s,31,66) in let s = p(s,32,10) in
  run_case(s, 16, 33, 0);

fn t17(s:ints) -> ints =
  let s = p(s,0,91) in let s = p(s,1,115) in let s = p(s,2,49) in let s = p(s,3,93) in let s = p(s,4,10) in let s = p(s,5,100) in
  let s = p(s,6,105) in let s = p(s,7,115) in let s = p(s,8,97) in let s = p(s,9,98) in let s = p(s,10,108) in let s = p(s,11,101) in
  let s = p(s,12,100) in let s = p(s,13,32) in let s = p(s,14,61) in let s = p(s,15,32) in let s = p(s,16,48) in let s = p(s,17,10) in
  let s = p(s,18,35) in let s = p(s,19,32) in let s = p(s,20,105) in let s = p(s,21,110) in let s = p(s,22,108) in let s = p(s,23,105) in
  let s = p(s,24,110) in let s = p(s,25,101) in let s = p(s,26,10) in let s = p(s,27,59) in let s = p(s,28,32) in let s = p(s,29,99) in
  let s = p(s,30,111) in let s = p(s,31,109) in let s = p(s,32,109) in let s = p(s,33,101) in let s = p(s,34,110) in let s = p(s,35,116) in
  let s = p(s,36,10) in let s = p(s,37,115) in let s = p(s,38,101) in let s = p(s,39,97) in let s = p(s,40,114) in let s = p(s,41,99) in
  let s = p(s,42,104) in let s = p(s,43,32) in let s = p(s,44,61) in let s = p(s,45,32) in let s = p(s,46,42) in let s = p(s,47,32) in
  let s = p(s,48,124) in let s = p(s,49,32) in let s = p(s,50,115) in let s = p(s,51,116) in let s = p(s,52,97) in let s = p(s,53,116) in
  let s = p(s,54,115) in let s = p(s,55,32) in let s = p(s,56,99) in let s = p(s,57,111) in let s = p(s,58,117) in let s = p(s,59,110) in
  let s = p(s,60,116) in let s = p(s,61,10) in
  run_case(s, 17, 62, 0);

fn t18(s:ints) -> ints =
  let s = p(s,0,91) in let s = p(s,1,115) in let s = p(s,2,49) in let s = p(s,3,93) in let s = p(s,4,10) in let s = p(s,5,100) in
  let s = p(s,6,111) in let s = p(s,7,99) in let s = p(s,8,95) in let s = p(s,9,108) in let s = p(s,10,105) in let s = p(s,11,110) in
  let s = p(s,12,107) in let s = p(s,13,32) in let s = p(s,14,61) in let s = p(s,15,32) in let s = p(s,16,47) in let s = p(s,17,100) in
  let s = p(s,18,111) in let s = p(s,19,99) in let s = p(s,20,115) in let s = p(s,21,10) in let s = p(s,22,100) in let s = p(s,23,111) in
  let s = p(s,24,99) in let s = p(s,25,95) in let s = p(s,26,116) in let s = p(s,27,105) in let s = p(s,28,116) in let s = p(s,29,108) in
  let s = p(s,30,101) in let s = p(s,31,32) in let s = p(s,32,61) in let s = p(s,33,32) in let s = p(s,34,72) in let s = p(s,35,101) in
  let s = p(s,36,108) in let s = p(s,37,112) in let s = p(s,38,10) in
  run_case(s, 18, 39, 0);

fn t19(s:ints) -> ints =
  let s = p(s,0,91) in let s = p(s,1,115) in let s = p(s,2,49) in let s = p(s,3,93) in let s = p(s,4,10) in let s = p(s,5,100) in
  let s = p(s,6,114) in let s = p(s,7,105) in let s = p(s,8,108) in let s = p(s,9,108) in let s = p(s,10,100) in let s = p(s,11,111) in
  let s = p(s,12,119) in let s = p(s,13,110) in let s = p(s,14,32) in let s = p(s,15,61) in let s = p(s,16,32) in let s = p(s,17,47) in
  let s = p(s,18,118) in let s = p(s,19,105) in let s = p(s,20,101) in let s = p(s,21,119) in let s = p(s,22,10) in let s = p(s,23,102) in
  let s = p(s,24,97) in let s = p(s,25,105) in let s = p(s,26,108) in let s = p(s,27,117) in let s = p(s,28,114) in let s = p(s,29,101) in
  let s = p(s,30,95) in let s = p(s,31,116) in let s = p(s,32,101) in let s = p(s,33,120) in let s = p(s,34,116) in let s = p(s,35,32) in
  let s = p(s,36,61) in let s = p(s,37,32) in let s = p(s,38,70) in let s = p(s,39,97) in let s = p(s,40,105) in let s = p(s,41,108) in
  let s = p(s,42,101) in let s = p(s,43,100) in let s = p(s,44,10) in
  run_case(s, 19, 45, 0);

fn t20(s:ints) -> ints =
  let s = p(s,0,91) in let s = p(s,1,100) in let s = p(s,2,49) in let s = p(s,3,93) in let s = p(s,4,10) in let s = p(s,5,100) in
  let s = p(s,6,101) in let s = p(s,7,115) in let s = p(s,8,99) in let s = p(s,9,114) in let s = p(s,10,105) in let s = p(s,11,112) in
  let s = p(s,12,116) in let s = p(s,13,105) in let s = p(s,14,111) in let s = p(s,15,110) in let s = p(s,16,32) in let s = p(s,17,61) in
  let s = p(s,18,32) in let s = p(s,19,99) in let s = p(s,20,104) in let s = p(s,21,101) in let s = p(s,22,99) in let s = p(s,23,107) in
  let s = p(s,24,32) in let s = p(s,25,35) in let s = p(s,26,32) in let s = p(s,27,104) in let s = p(s,28,97) in let s = p(s,29,115) in
  let s = p(s,30,104) in let s = p(s,31,32) in let s = p(s,32,105) in let s = p(s,33,110) in let s = p(s,34,32) in let s = p(s,35,118) in
  let s = p(s,36,97) in let s = p(s,37,108) in let s = p(s,38,117) in let s = p(s,39,101) in let s = p(s,40,10) in
  run_case(s, 20, 41, 0);

fn t21(s:ints) -> ints =
  let s = p(s,0,116) in let s = p(s,1,105) in let s = p(s,2,116) in let s = p(s,3,108) in let s = p(s,4,101) in let s = p(s,5,61) in
  let s = p(s,6,97) in let s = p(s,7,10) in let s = p(s,8,100) in let s = p(s,9,101) in let s = p(s,10,115) in let s = p(s,11,99) in
  let s = p(s,12,114) in let s = p(s,13,105) in let s = p(s,14,112) in let s = p(s,15,116) in let s = p(s,16,105) in let s = p(s,17,111) in
  let s = p(s,18,110) in let s = p(s,19,61) in let s = p(s,20,98) in let s = p(s,21,10) in let s = p(s,22,97) in let s = p(s,23,112) in
  let s = p(s,24,112) in let s = p(s,25,108) in let s = p(s,26,105) in let s = p(s,27,99) in let s = p(s,28,97) in let s = p(s,29,98) in
  let s = p(s,30,108) in let s = p(s,31,101) in let s = p(s,32,95) in let s = p(s,33,116) in let s = p(s,34,111) in let s = p(s,35,95) in
  let s = p(s,36,103) in let s = p(s,37,114) in let s = p(s,38,111) in let s = p(s,39,117) in let s = p(s,40,112) in let s = p(s,41,115) in
  let s = p(s,42,61) in let s = p(s,43,103) in let s = p(s,44,10) in let s = p(s,45,99) in let s = p(s,46,97) in let s = p(s,47,116) in
  let s = p(s,48,101) in let s = p(s,49,103) in let s = p(s,50,111) in let s = p(s,51,114) in let s = p(s,52,121) in let s = p(s,53,61) in
  let s = p(s,54,99) in let s = p(s,55,10) in let s = p(s,56,116) in let s = p(s,57,97) in let s = p(s,58,103) in let s = p(s,59,115) in
  let s = p(s,60,61) in let s = p(s,61,116) in let s = p(s,62,10) in let s = p(s,63,115) in let s = p(s,64,101) in let s = p(s,65,97) in
  let s = p(s,66,114) in let s = p(s,67,99) in let s = p(s,68,104) in let s = p(s,69,61) in let s = p(s,70,115) in let s = p(s,71,10) in
  let s = p(s,72,100) in let s = p(s,73,114) in let s = p(s,74,105) in let s = p(s,75,108) in let s = p(s,76,108) in let s = p(s,77,100) in
  let s = p(s,78,111) in let s = p(s,79,119) in let s = p(s,80,110) in let s = p(s,81,61) in let s = p(s,82,100) in let s = p(s,83,10) in
  let s = p(s,84,102) in let s = p(s,85,97) in let s = p(s,86,105) in let s = p(s,87,108) in let s = p(s,88,117) in let s = p(s,89,114) in
  let s = p(s,90,101) in let s = p(s,91,95) in let s = p(s,92,116) in let s = p(s,93,101) in let s = p(s,94,120) in let s = p(s,95,116) in
  let s = p(s,96,61) in let s = p(s,97,102) in let s = p(s,98,10) in let s = p(s,99,100) in let s = p(s,100,105) in let s = p(s,101,115) in
  let s = p(s,102,97) in let s = p(s,103,98) in let s = p(s,104,108) in let s = p(s,105,101) in let s = p(s,106,100) in let s = p(s,107,61) in
  let s = p(s,108,48) in let s = p(s,109,10) in let s = p(s,110,100) in let s = p(s,111,111) in let s = p(s,112,99) in let s = p(s,113,95) in
  let s = p(s,114,108) in let s = p(s,115,105) in let s = p(s,116,110) in let s = p(s,117,107) in let s = p(s,118,61) in let s = p(s,119,108) in
  let s = p(s,120,10) in let s = p(s,121,100) in let s = p(s,122,111) in let s = p(s,123,99) in let s = p(s,124,95) in let s = p(s,125,116) in
  let s = p(s,126,105) in let s = p(s,127,116) in let s = p(s,128,108) in let s = p(s,129,101) in let s = p(s,130,61) in let s = p(s,131,117) in
  let s = p(s,132,10) in let s = p(s,133,115) in let s = p(s,134,101) in let s = p(s,135,118) in let s = p(s,136,101) in let s = p(s,137,114) in
  let s = p(s,138,105) in let s = p(s,139,116) in let s = p(s,140,121) in let s = p(s,141,61) in let s = p(s,142,50) in let s = p(s,143,10) in
  run_case(s, 21, 144, 0);

fn t22(s:ints) -> ints =
  let s = p(s,0,10) in let s = p(s,1,10) in let s = p(s,2,35) in let s = p(s,3,32) in let s = p(s,4,111) in let s = p(s,5,110) in
  let s = p(s,6,108) in let s = p(s,7,121) in let s = p(s,8,32) in let s = p(s,9,99) in let s = p(s,10,111) in let s = p(s,11,109) in
  let s = p(s,12,109) in let s = p(s,13,101) in let s = p(s,14,110) in let s = p(s,15,116) in let s = p(s,16,115) in let s = p(s,17,10) in
  let s = p(s,18,59) in let s = p(s,19,32) in let s = p(s,20,115) in let s = p(s,21,101) in let s = p(s,22,99) in let s = p(s,23,111) in
  let s = p(s,24,110) in let s = p(s,25,100) in let s = p(s,26,32) in let s = p(s,27,99) in let s = p(s,28,111) in let s = p(s,29,109) in
  let s = p(s,30,109) in let s = p(s,31,101) in let s = p(s,32,110) in let s = p(s,33,116) in let s = p(s,34,10) in
  run_case(s, 22, 35, 8);

fn t23(s:ints) -> ints =
  let s = p(s,0,115) in let s = p(s,1,101) in let s = p(s,2,118) in let s = p(s,3,101) in let s = p(s,4,114) in let s = p(s,5,105) in
  let s = p(s,6,116) in let s = p(s,7,121) in let s = p(s,8,32) in let s = p(s,9,32) in let s = p(s,10,32) in let s = p(s,11,61) in
  let s = p(s,12,32) in let s = p(s,13,99) in let s = p(s,14,114) in let s = p(s,15,105) in let s = p(s,16,116) in let s = p(s,17,105) in
  let s = p(s,18,99) in let s = p(s,19,97) in let s = p(s,20,108) in
  run_case(s, 23, 21, 0);

fn t24(s:ints) -> ints =
  let s = p(s,0,117) in let s = p(s,1,110) in let s = p(s,2,107) in let s = p(s,3,110) in let s = p(s,4,111) in let s = p(s,5,119) in
  let s = p(s,6,110) in let s = p(s,7,75) in let s = p(s,8,101) in let s = p(s,9,121) in let s = p(s,10,32) in let s = p(s,11,61) in
  let s = p(s,12,32) in let s = p(s,13,49) in let s = p(s,14,10) in
  run_case(s, 24, 15, 5);

fn t25(s:ints) -> ints =
  let s = p(s,0,84) in let s = p(s,1,73) in let s = p(s,2,84) in let s = p(s,3,76) in let s = p(s,4,69) in let s = p(s,5,32) in
  let s = p(s,6,61) in let s = p(s,7,32) in let s = p(s,8,97) in let s = p(s,9,10) in
  run_case(s, 25, 10, 5);

fn t26(s:ints) -> ints =
  let s = p(s,0,83) in let s = p(s,1,69) in let s = p(s,2,86) in let s = p(s,3,69) in let s = p(s,4,82) in let s = p(s,5,73) in
  let s = p(s,6,84) in let s = p(s,7,89) in let s = p(s,8,32) in let s = p(s,9,61) in let s = p(s,10,32) in let s = p(s,11,104) in
  let s = p(s,12,105) in let s = p(s,13,103) in let s = p(s,14,104) in let s = p(s,15,10) in
  run_case(s, 26, 16, 5);

fn t27(s:ints) -> ints =
  let s = p(s,0,116) in let s = p(s,1,105) in let s = p(s,2,116) in let s = p(s,3,108) in let s = p(s,4,101) in let s = p(s,5,115) in
  let s = p(s,6,32) in let s = p(s,7,61) in let s = p(s,8,32) in let s = p(s,9,97) in let s = p(s,10,10) in
  run_case(s, 27, 11, 5);

fn t28(s:ints) -> ints =
  let s = p(s,0,112) in let s = p(s,1,114) in let s = p(s,2,105) in let s = p(s,3,111) in let s = p(s,4,114) in let s = p(s,5,105) in
  let s = p(s,6,116) in let s = p(s,7,121) in let s = p(s,8,32) in let s = p(s,9,61) in let s = p(s,10,32) in let s = p(s,11,49) in
  let s = p(s,12,10) in
  run_case(s, 28, 13, 5);

fn t29(s:ints) -> ints =
  let s = p(s,0,116) in let s = p(s,1,105) in let s = p(s,2,116) in let s = p(s,3,108) in let s = p(s,4,101) in let s = p(s,5,32) in
  let s = p(s,6,61) in let s = p(s,7,32) in let s = p(s,8,97) in let s = p(s,9,10) in let s = p(s,10,116) in let s = p(s,11,105) in
  let s = p(s,12,116) in let s = p(s,13,108) in let s = p(s,14,101) in let s = p(s,15,32) in let s = p(s,16,61) in let s = p(s,17,32) in
  let s = p(s,18,98) in let s = p(s,19,10) in
  run_case(s, 29, 20, 6);

fn t30(s:ints) -> ints =
  let s = p(s,0,115) in let s = p(s,1,101) in let s = p(s,2,118) in let s = p(s,3,101) in let s = p(s,4,114) in let s = p(s,5,105) in
  let s = p(s,6,116) in let s = p(s,7,121) in let s = p(s,8,32) in let s = p(s,9,61) in let s = p(s,10,32) in let s = p(s,11,108) in
  let s = p(s,12,111) in let s = p(s,13,119) in let s = p(s,14,13) in let s = p(s,15,10) in let s = p(s,16,100) in let s = p(s,17,105) in
  let s = p(s,18,115) in let s = p(s,19,97) in let s = p(s,20,98) in let s = p(s,21,108) in let s = p(s,22,101) in let s = p(s,23,100) in
  let s = p(s,24,32) in let s = p(s,25,61) in let s = p(s,26,32) in let s = p(s,27,48) in let s = p(s,28,13) in let s = p(s,29,10) in
  let s = p(s,30,115) in let s = p(s,31,101) in let s = p(s,32,118) in let s = p(s,33,101) in let s = p(s,34,114) in let s = p(s,35,105) in
  let s = p(s,36,116) in let s = p(s,37,121) in let s = p(s,38,32) in let s = p(s,39,61) in let s = p(s,40,32) in let s = p(s,41,104) in
  let s = p(s,42,105) in let s = p(s,43,103) in let s = p(s,44,104) in let s = p(s,45,13) in let s = p(s,46,10) in
  run_case(s, 30, 47, 6);

fn t31(s:ints) -> ints =
  let s = p(s,0,116) in let s = p(s,1,97) in let s = p(s,2,103) in let s = p(s,3,115) in let s = p(s,4,32) in let s = p(s,5,61) in
  let s = p(s,6,32) in let s = p(s,7,97) in let s = p(s,8,10) in let s = p(s,9,116) in let s = p(s,10,97) in let s = p(s,11,103) in
  let s = p(s,12,115) in let s = p(s,13,32) in let s = p(s,14,61) in let s = p(s,15,32) in let s = p(s,16,98) in let s = p(s,17,10) in
  run_case(s, 31, 18, 6);

fn t32(s:ints) -> ints =
  let s = p(s,0,91) in let s = p(s,1,115) in let s = p(s,2,49) in let s = p(s,3,93) in let s = p(s,4,10) in let s = p(s,5,99) in
  let s = p(s,6,97) in let s = p(s,7,116) in let s = p(s,8,101) in let s = p(s,9,103) in let s = p(s,10,111) in let s = p(s,11,114) in
  let s = p(s,12,121) in let s = p(s,13,32) in let s = p(s,14,61) in let s = p(s,15,32) in let s = p(s,16,97) in let s = p(s,17,10) in
  let s = p(s,18,99) in let s = p(s,19,97) in let s = p(s,20,116) in let s = p(s,21,101) in let s = p(s,22,103) in let s = p(s,23,111) in
  let s = p(s,24,114) in let s = p(s,25,121) in let s = p(s,26,32) in let s = p(s,27,61) in let s = p(s,28,32) in let s = p(s,29,98) in
  let s = p(s,30,10) in
  run_case(s, 32, 31, 6);

fn t33(s:ints) -> ints =
  let s = p(s,0,116) in let s = p(s,1,105) in let s = p(s,2,116) in let s = p(s,3,108) in let s = p(s,4,101) in let s = p(s,5,9) in
  let s = p(s,6,61) in let s = p(s,7,32) in let s = p(s,8,97) in let s = p(s,9,10) in
  run_case(s, 33, 10, 2);

fn t34(s:ints) -> ints =
  let s = p(s,0,116) in let s = p(s,1,105) in let s = p(s,2,116) in let s = p(s,3,108) in let s = p(s,4,101) in let s = p(s,5,32) in
  let s = p(s,6,61) in let s = p(s,7,32) in let s = p(s,8,120) in let s = p(s,9,1) in let s = p(s,10,121) in let s = p(s,11,10) in
  run_case(s, 34, 12, 1);

fn t35(s:ints) -> ints =
  let s = p(s,0,116) in let s = p(s,1,105) in let s = p(s,2,116) in let s = p(s,3,108) in let s = p(s,4,101) in let s = p(s,5,32) in
  let s = p(s,6,61) in let s = p(s,7,32) in let s = p(s,8,120) in let s = p(s,9,127) in let s = p(s,10,121) in let s = p(s,11,10) in
  run_case(s, 35, 12, 1);

fn t36(s:ints) -> ints =
  let s = p(s,0,116) in let s = p(s,1,105) in let s = p(s,2,116) in let s = p(s,3,108) in let s = p(s,4,101) in let s = p(s,5,32) in
  let s = p(s,6,61) in let s = p(s,7,32) in let s = p(s,8,120) in let s = p(s,9,13) in let s = p(s,10,99) in let s = p(s,11,97) in
  let s = p(s,12,116) in let s = p(s,13,101) in let s = p(s,14,103) in let s = p(s,15,111) in let s = p(s,16,114) in let s = p(s,17,121) in
  let s = p(s,18,32) in let s = p(s,19,61) in let s = p(s,20,32) in let s = p(s,21,121) in let s = p(s,22,10) in
  run_case(s, 36, 23, 7);

fn t37(s:ints) -> ints =
  let s = p(s,0,99) in let s = p(s,1,97) in let s = p(s,2,116) in let s = p(s,3,101) in let s = p(s,4,103) in let s = p(s,5,111) in
  let s = p(s,6,114) in let s = p(s,7,121) in let s = p(s,8,32) in let s = p(s,9,61) in let s = p(s,10,32) in let s = p(s,11,121) in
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
  let s = p(s,0,116) in let s = p(s,1,105) in let s = p(s,2,116) in let s = p(s,3,108) in let s = p(s,4,101) in let s = p(s,5,10) in
  run_case(s, 40, 6, 4);

fn t41(s:ints) -> ints =
  let s = p(s,0,61) in let s = p(s,1,32) in let s = p(s,2,118) in let s = p(s,3,97) in let s = p(s,4,108) in let s = p(s,5,117) in
  let s = p(s,6,101) in let s = p(s,7,10) in
  run_case(s, 41, 8, 3);

fn t42(s:ints) -> ints =
  let s = p(s,0,98) in let s = p(s,1,97) in let s = p(s,2,100) in let s = p(s,3,32) in let s = p(s,4,107) in let s = p(s,5,101) in
  let s = p(s,6,121) in let s = p(s,7,32) in let s = p(s,8,61) in let s = p(s,9,32) in let s = p(s,10,49) in let s = p(s,11,10) in
  run_case(s, 42, 12, 4);

fn t43(s:ints) -> ints =
  let s = p(s,0,116) in let s = p(s,1,105) in let s = p(s,2,116) in let s = p(s,3,108) in let s = p(s,4,101) in let s = p(s,5,32) in
  let s = p(s,6,61) in let s = p(s,7,32) in let s = p(s,8,49) in let s = p(s,9,10) in let s = p(s,10,99) in let s = p(s,11,97) in
  let s = p(s,12,116) in let s = p(s,13,101) in let s = p(s,14,103) in let s = p(s,15,111) in let s = p(s,16,114) in let s = p(s,17,121) in
  let s = p(s,18,32) in let s = p(s,19,61) in let s = p(s,20,32) in let s = p(s,21,50) in let s = p(s,22,10) in let s = p(s,23,0) in
  let s = p(s,24,10) in
  run_case(s, 43, 25, 1);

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
  wr(s, 7, 1397769035);

fn main(s:ints) -> ints =
  finish_main(iterate(sum_pass_step, 44, wr(run_all_d(run_all_c(run_all_b(run_all_a(s)))), 1, 0), 0));
