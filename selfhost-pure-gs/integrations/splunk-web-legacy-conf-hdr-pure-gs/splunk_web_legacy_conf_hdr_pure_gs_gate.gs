// splunk_lookups_conf_hdr_pure_gs_gate.gs
// Pure-GS zero-libc ELF64 validator for Splunk web-legacy.conf headers.
// Allowlisted keys (12):
//   1  filename                  (bit 1)
//   2  external_cmd              (bit 2)
//   3  external_type             (bit 4)
//   4  fields_list               (bit 8)
//   5  max_matches               (bit 16)
//   6  min_matches               (bit 32)
//   7  default_match             (bit 64)
//   8  case_sensitive_match      (bit 128)
//   9  disabled                  (bit 256)
//  10  description               (bit 512)
//  11  owner                     (bit 1024)
//  12  app                       (bit 2048)
// Magic header: 0x5350574C ("SPWL" = 1397774156)

fn rd(s:ints, i:int) -> int = ints_get(s, i, 0);
fn wr(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn is_key_char(c:int) -> int =
  ((c >= 97) && (c <= 122)) ? 1 :
  ((c >= 65) && (c <= 90)) ? 1 :
  ((c >= 48) && (c <= 57)) ? 1 :
  (c == 95) ? 1 : (c == 45) ? 1 : (c == 46) ? 1 : 0;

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
  (l != 14) ? 0 : ((kb(s,0)==115)&&(kb(s,1)==116)&&(kb(s,2)==97)&&(kb(s,3)==114)&&(kb(s,4)==116)&&(kb(s,5)==119)&&(kb(s,6)==101)&&(kb(s,7)==98)&&(kb(s,8)==115)&&(kb(s,9)==101)&&(kb(s,10)==114)&&(kb(s,11)==118)&&(kb(s,12)==101)&&(kb(s,13)==114)) ? 1 : 0;

fn is_k6(s:ints, l:int) -> int =
  (l != 14) ? 0 : ((kb(s,0)==97)&&(kb(s,1)==112)&&(kb(s,2)==112)&&(kb(s,3)==83)&&(kb(s,4)==101)&&(kb(s,5)==114)&&(kb(s,6)==118)&&(kb(s,7)==101)&&(kb(s,8)==114)&&(kb(s,9)==80)&&(kb(s,10)==111)&&(kb(s,11)==114)&&(kb(s,12)==116)&&(kb(s,13)==115)) ? 1 : 0;

fn is_k7(s:ints, l:int) -> int =
  (l != 22) ? 0 : ((kb(s,0)==116)&&(kb(s,1)==111)&&(kb(s,2)==111)&&(kb(s,3)==108)&&(kb(s,4)==115)&&(kb(s,5)==46)&&(kb(s,6)==115)&&(kb(s,7)==101)&&(kb(s,8)==115)&&(kb(s,9)==115)&&(kb(s,10)==105)&&(kb(s,11)==111)&&(kb(s,12)==110)&&(kb(s,13)==115)&&(kb(s,14)==46)&&(kb(s,15)==116)&&(kb(s,16)==105)&&(kb(s,17)==109)&&(kb(s,18)==101)&&(kb(s,19)==111)&&(kb(s,20)==117)&&(kb(s,21)==116)) ? 1 : 0;

fn is_k8(s:ints, l:int) -> int =
  (l != 8) ? 0 : ((kb(s,0)==100)&&(kb(s,1)==105)&&(kb(s,2)==115)&&(kb(s,3)==97)&&(kb(s,4)==98)&&(kb(s,5)==108)&&(kb(s,6)==101)&&(kb(s,7)==100)) ? 1 : 0;

fn is_k9(s:ints, l:int) -> int =
  (l != 11) ? 0 : ((kb(s,0)==100)&&(kb(s,1)==101)&&(kb(s,2)==115)&&(kb(s,3)==99)&&(kb(s,4)==114)&&(kb(s,5)==105)&&(kb(s,6)==112)&&(kb(s,7)==116)&&(kb(s,8)==105)&&(kb(s,9)==111)&&(kb(s,10)==110)) ? 1 : 0;

fn is_k10(s:ints, l:int) -> int =
  (l != 5) ? 0 : ((kb(s,0)==111)&&(kb(s,1)==119)&&(kb(s,2)==110)&&(kb(s,3)==101)&&(kb(s,4)==114)) ? 1 : 0;

fn is_k11(s:ints, l:int) -> int =
  (l != 3) ? 0 : ((kb(s,0)==97)&&(kb(s,1)==112)&&(kb(s,2)==112)) ? 1 : 0;

fn is_k12(s:ints, l:int) -> int =
  (l != 7) ? 0 : ((kb(s,0)==115)&&(kb(s,1)==104)&&(kb(s,2)==97)&&(kb(s,3)==114)&&(kb(s,4)==105)&&(kb(s,5)==110)&&(kb(s,6)==103)) ? 1 : 0;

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

fn finalize_case(s:ints, tid:int, exp:int) -> ints =
  let mode = rd(s, 200) in
  let err = rd(s, 201) in
  let kcnt = rd(s, 204) in
  let final_err =
    (err != 0) ? err :
    (mode == 5) ? 7 :
    ((mode == 1) || (mode == 4) || (mode == 6)) ? 4 :
    (kcnt == 0) ? 8 : 0 in
  let ok = (final_err == exp) ? 1 : 0 in
  let s = wr(s, 260 + tid, final_err) in
  wr(s, 320 + tid, ok);

fn run_case(s:ints, tid:int, n:int, exp:int) -> ints =
  finalize_case(iterate(step_byte, n, reset_state(s), 0), tid, exp);

fn p(s:ints, idx:int, v:int) -> ints = wr(s, 16 + idx, v);

fn t0(s:ints) -> ints =
  let s = p(s,0,91) in let s = p(s,1,115) in let s = p(s,2,101) in let s = p(s,3,116) in let s = p(s,4,116) in let s = p(s,5,105) in
  let s = p(s,6,110) in let s = p(s,7,103) in let s = p(s,8,115) in let s = p(s,9,93) in let s = p(s,10,10) in let s = p(s,11,104) in
  let s = p(s,12,116) in let s = p(s,13,116) in let s = p(s,14,112) in let s = p(s,15,112) in let s = p(s,16,111) in let s = p(s,17,114) in
  let s = p(s,18,116) in let s = p(s,19,32) in let s = p(s,20,61) in let s = p(s,21,32) in let s = p(s,22,56) in let s = p(s,23,48) in
  let s = p(s,24,48) in let s = p(s,25,48) in let s = p(s,26,10) in
  run_case(s, 0, 27, 0);

fn t1(s:ints) -> ints =
  let s = p(s,0,91) in let s = p(s,1,115) in let s = p(s,2,101) in let s = p(s,3,116) in let s = p(s,4,116) in let s = p(s,5,105) in
  let s = p(s,6,110) in let s = p(s,7,103) in let s = p(s,8,115) in let s = p(s,9,93) in let s = p(s,10,10) in let s = p(s,11,101) in
  let s = p(s,12,110) in let s = p(s,13,97) in let s = p(s,14,98) in let s = p(s,15,108) in let s = p(s,16,101) in let s = p(s,17,83) in
  let s = p(s,18,112) in let s = p(s,19,108) in let s = p(s,20,117) in let s = p(s,21,110) in let s = p(s,22,107) in let s = p(s,23,87) in
  let s = p(s,24,101) in let s = p(s,25,98) in let s = p(s,26,83) in let s = p(s,27,83) in let s = p(s,28,76) in let s = p(s,29,32) in
  let s = p(s,30,61) in let s = p(s,31,32) in let s = p(s,32,116) in let s = p(s,33,114) in let s = p(s,34,117) in let s = p(s,35,101) in
  let s = p(s,36,10) in
  run_case(s, 1, 37, 0);

fn t2(s:ints) -> ints =
  let s = p(s,0,91) in let s = p(s,1,115) in let s = p(s,2,101) in let s = p(s,3,116) in let s = p(s,4,116) in let s = p(s,5,105) in
  let s = p(s,6,110) in let s = p(s,7,103) in let s = p(s,8,115) in let s = p(s,9,93) in let s = p(s,10,10) in let s = p(s,11,112) in
  let s = p(s,12,114) in let s = p(s,13,105) in let s = p(s,14,118) in let s = p(s,15,75) in let s = p(s,16,101) in let s = p(s,17,121) in
  let s = p(s,18,80) in let s = p(s,19,97) in let s = p(s,20,116) in let s = p(s,21,104) in let s = p(s,22,32) in let s = p(s,23,61) in
  let s = p(s,24,32) in let s = p(s,25,47) in let s = p(s,26,101) in let s = p(s,27,116) in let s = p(s,28,99) in let s = p(s,29,47) in
  let s = p(s,30,107) in let s = p(s,31,46) in let s = p(s,32,112) in let s = p(s,33,101) in let s = p(s,34,109) in let s = p(s,35,10) in
  run_case(s, 2, 36, 0);

fn t3(s:ints) -> ints =
  let s = p(s,0,91) in let s = p(s,1,115) in let s = p(s,2,101) in let s = p(s,3,116) in let s = p(s,4,116) in let s = p(s,5,105) in
  let s = p(s,6,110) in let s = p(s,7,103) in let s = p(s,8,115) in let s = p(s,9,93) in let s = p(s,10,10) in let s = p(s,11,115) in
  let s = p(s,12,101) in let s = p(s,13,114) in let s = p(s,14,118) in let s = p(s,15,101) in let s = p(s,16,114) in let s = p(s,17,67) in
  let s = p(s,18,101) in let s = p(s,19,114) in let s = p(s,20,116) in let s = p(s,21,32) in let s = p(s,22,61) in let s = p(s,23,32) in
  let s = p(s,24,47) in let s = p(s,25,101) in let s = p(s,26,116) in let s = p(s,27,99) in let s = p(s,28,47) in let s = p(s,29,99) in
  let s = p(s,30,46) in let s = p(s,31,112) in let s = p(s,32,101) in let s = p(s,33,109) in let s = p(s,34,10) in
  run_case(s, 3, 35, 0);

fn t4(s:ints) -> ints =
  let s = p(s,0,91) in let s = p(s,1,115) in let s = p(s,2,101) in let s = p(s,3,116) in let s = p(s,4,116) in let s = p(s,5,105) in
  let s = p(s,6,110) in let s = p(s,7,103) in let s = p(s,8,115) in let s = p(s,9,93) in let s = p(s,10,10) in let s = p(s,11,115) in
  let s = p(s,12,116) in let s = p(s,13,97) in let s = p(s,14,114) in let s = p(s,15,116) in let s = p(s,16,119) in let s = p(s,17,101) in
  let s = p(s,18,98) in let s = p(s,19,115) in let s = p(s,20,101) in let s = p(s,21,114) in let s = p(s,22,118) in let s = p(s,23,101) in
  let s = p(s,24,114) in let s = p(s,25,32) in let s = p(s,26,61) in let s = p(s,27,32) in let s = p(s,28,49) in let s = p(s,29,10) in
  run_case(s, 4, 30, 0);

fn t5(s:ints) -> ints =
  let s = p(s,0,91) in let s = p(s,1,115) in let s = p(s,2,101) in let s = p(s,3,116) in let s = p(s,4,116) in let s = p(s,5,105) in
  let s = p(s,6,110) in let s = p(s,7,103) in let s = p(s,8,115) in let s = p(s,9,93) in let s = p(s,10,10) in let s = p(s,11,97) in
  let s = p(s,12,112) in let s = p(s,13,112) in let s = p(s,14,83) in let s = p(s,15,101) in let s = p(s,16,114) in let s = p(s,17,118) in
  let s = p(s,18,101) in let s = p(s,19,114) in let s = p(s,20,80) in let s = p(s,21,111) in let s = p(s,22,114) in let s = p(s,23,116) in
  let s = p(s,24,115) in let s = p(s,25,32) in let s = p(s,26,61) in let s = p(s,27,32) in let s = p(s,28,56) in let s = p(s,29,48) in
  let s = p(s,30,54) in let s = p(s,31,53) in let s = p(s,32,10) in
  run_case(s, 5, 33, 0);

fn t6(s:ints) -> ints =
  let s = p(s,0,91) in let s = p(s,1,115) in let s = p(s,2,101) in let s = p(s,3,116) in let s = p(s,4,116) in let s = p(s,5,105) in
  let s = p(s,6,110) in let s = p(s,7,103) in let s = p(s,8,115) in let s = p(s,9,93) in let s = p(s,10,10) in let s = p(s,11,116) in
  let s = p(s,12,111) in let s = p(s,13,111) in let s = p(s,14,108) in let s = p(s,15,115) in let s = p(s,16,46) in let s = p(s,17,115) in
  let s = p(s,18,101) in let s = p(s,19,115) in let s = p(s,20,115) in let s = p(s,21,105) in let s = p(s,22,111) in let s = p(s,23,110) in
  let s = p(s,24,115) in let s = p(s,25,46) in let s = p(s,26,116) in let s = p(s,27,105) in let s = p(s,28,109) in let s = p(s,29,101) in
  let s = p(s,30,111) in let s = p(s,31,117) in let s = p(s,32,116) in let s = p(s,33,32) in let s = p(s,34,61) in let s = p(s,35,32) in
  let s = p(s,36,49) in let s = p(s,37,104) in let s = p(s,38,10) in
  run_case(s, 6, 39, 0);

fn t7(s:ints) -> ints =
  let s = p(s,0,91) in let s = p(s,1,115) in let s = p(s,2,101) in let s = p(s,3,116) in let s = p(s,4,116) in let s = p(s,5,105) in
  let s = p(s,6,110) in let s = p(s,7,103) in let s = p(s,8,115) in let s = p(s,9,93) in let s = p(s,10,10) in let s = p(s,11,100) in
  let s = p(s,12,105) in let s = p(s,13,115) in let s = p(s,14,97) in let s = p(s,15,98) in let s = p(s,16,108) in let s = p(s,17,101) in
  let s = p(s,18,100) in let s = p(s,19,32) in let s = p(s,20,61) in let s = p(s,21,32) in let s = p(s,22,48) in let s = p(s,23,10) in
  run_case(s, 7, 24, 0);

fn t8(s:ints) -> ints =
  let s = p(s,0,91) in let s = p(s,1,115) in let s = p(s,2,101) in let s = p(s,3,116) in let s = p(s,4,116) in let s = p(s,5,105) in
  let s = p(s,6,110) in let s = p(s,7,103) in let s = p(s,8,115) in let s = p(s,9,93) in let s = p(s,10,10) in let s = p(s,11,100) in
  let s = p(s,12,101) in let s = p(s,13,115) in let s = p(s,14,99) in let s = p(s,15,114) in let s = p(s,16,105) in let s = p(s,17,112) in
  let s = p(s,18,116) in let s = p(s,19,105) in let s = p(s,20,111) in let s = p(s,21,110) in let s = p(s,22,32) in let s = p(s,23,61) in
  let s = p(s,24,32) in let s = p(s,25,108) in let s = p(s,26,101) in let s = p(s,27,103) in let s = p(s,28,97) in let s = p(s,29,99) in
  let s = p(s,30,121) in let s = p(s,31,10) in
  run_case(s, 8, 32, 0);

fn t9(s:ints) -> ints =
  let s = p(s,0,91) in let s = p(s,1,115) in let s = p(s,2,101) in let s = p(s,3,116) in let s = p(s,4,116) in let s = p(s,5,105) in
  let s = p(s,6,110) in let s = p(s,7,103) in let s = p(s,8,115) in let s = p(s,9,93) in let s = p(s,10,10) in let s = p(s,11,111) in
  let s = p(s,12,119) in let s = p(s,13,110) in let s = p(s,14,101) in let s = p(s,15,114) in let s = p(s,16,32) in let s = p(s,17,61) in
  let s = p(s,18,32) in let s = p(s,19,97) in let s = p(s,20,100) in let s = p(s,21,109) in let s = p(s,22,105) in let s = p(s,23,110) in
  let s = p(s,24,10) in
  run_case(s, 9, 25, 0);

fn t10(s:ints) -> ints =
  let s = p(s,0,91) in let s = p(s,1,115) in let s = p(s,2,101) in let s = p(s,3,116) in let s = p(s,4,116) in let s = p(s,5,105) in
  let s = p(s,6,110) in let s = p(s,7,103) in let s = p(s,8,115) in let s = p(s,9,93) in let s = p(s,10,10) in let s = p(s,11,97) in
  let s = p(s,12,112) in let s = p(s,13,112) in let s = p(s,14,32) in let s = p(s,15,61) in let s = p(s,16,32) in let s = p(s,17,115) in
  let s = p(s,18,101) in let s = p(s,19,97) in let s = p(s,20,114) in let s = p(s,21,99) in let s = p(s,22,104) in let s = p(s,23,10) in
  run_case(s, 10, 24, 0);

fn t11(s:ints) -> ints =
  let s = p(s,0,91) in let s = p(s,1,115) in let s = p(s,2,101) in let s = p(s,3,116) in let s = p(s,4,116) in let s = p(s,5,105) in
  let s = p(s,6,110) in let s = p(s,7,103) in let s = p(s,8,115) in let s = p(s,9,93) in let s = p(s,10,10) in let s = p(s,11,115) in
  let s = p(s,12,104) in let s = p(s,13,97) in let s = p(s,14,114) in let s = p(s,15,105) in let s = p(s,16,110) in let s = p(s,17,103) in
  let s = p(s,18,32) in let s = p(s,19,61) in let s = p(s,20,32) in let s = p(s,21,103) in let s = p(s,22,108) in let s = p(s,23,111) in
  let s = p(s,24,98) in let s = p(s,25,97) in let s = p(s,26,108) in let s = p(s,27,10) in
  run_case(s, 11, 28, 0);

fn t12(s:ints) -> ints =
  let s = p(s,0,91) in let s = p(s,1,115) in let s = p(s,2,49) in let s = p(s,3,93) in let s = p(s,4,10) in let s = p(s,5,104) in
  let s = p(s,6,116) in let s = p(s,7,116) in let s = p(s,8,112) in let s = p(s,9,112) in let s = p(s,10,111) in let s = p(s,11,114) in
  let s = p(s,12,116) in let s = p(s,13,61) in let s = p(s,14,56) in let s = p(s,15,48) in let s = p(s,16,48) in let s = p(s,17,48) in
  let s = p(s,18,10) in let s = p(s,19,101) in let s = p(s,20,110) in let s = p(s,21,97) in let s = p(s,22,98) in let s = p(s,23,108) in
  let s = p(s,24,101) in let s = p(s,25,83) in let s = p(s,26,112) in let s = p(s,27,108) in let s = p(s,28,117) in let s = p(s,29,110) in
  let s = p(s,30,107) in let s = p(s,31,87) in let s = p(s,32,101) in let s = p(s,33,98) in let s = p(s,34,83) in let s = p(s,35,83) in
  let s = p(s,36,76) in let s = p(s,37,61) in let s = p(s,38,48) in let s = p(s,39,10) in let s = p(s,40,115) in let s = p(s,41,116) in
  let s = p(s,42,97) in let s = p(s,43,114) in let s = p(s,44,116) in let s = p(s,45,119) in let s = p(s,46,101) in let s = p(s,47,98) in
  let s = p(s,48,115) in let s = p(s,49,101) in let s = p(s,50,114) in let s = p(s,51,118) in let s = p(s,52,101) in let s = p(s,53,114) in
  let s = p(s,54,61) in let s = p(s,55,49) in let s = p(s,56,10) in
  run_case(s, 12, 57, 0);

fn t13(s:ints) -> ints =
  let s = p(s,0,91) in let s = p(s,1,115) in let s = p(s,2,49) in let s = p(s,3,93) in let s = p(s,4,13) in let s = p(s,5,10) in
  let s = p(s,6,111) in let s = p(s,7,119) in let s = p(s,8,110) in let s = p(s,9,101) in let s = p(s,10,114) in let s = p(s,11,32) in
  let s = p(s,12,61) in let s = p(s,13,32) in let s = p(s,14,97) in let s = p(s,15,13) in let s = p(s,16,10) in let s = p(s,17,97) in
  let s = p(s,18,112) in let s = p(s,19,112) in let s = p(s,20,32) in let s = p(s,21,61) in let s = p(s,22,32) in let s = p(s,23,98) in
  let s = p(s,24,13) in let s = p(s,25,10) in let s = p(s,26,115) in let s = p(s,27,104) in let s = p(s,28,97) in let s = p(s,29,114) in
  let s = p(s,30,105) in let s = p(s,31,110) in let s = p(s,32,103) in let s = p(s,33,32) in let s = p(s,34,61) in let s = p(s,35,32) in
  let s = p(s,36,97) in let s = p(s,37,112) in let s = p(s,38,112) in let s = p(s,39,13) in let s = p(s,40,10) in
  run_case(s, 13, 41, 0);

fn t14(s:ints) -> ints =
  let s = p(s,0,35) in let s = p(s,1,32) in let s = p(s,2,99) in let s = p(s,3,111) in let s = p(s,4,109) in let s = p(s,5,109) in
  let s = p(s,6,101) in let s = p(s,7,110) in let s = p(s,8,116) in let s = p(s,9,10) in let s = p(s,10,59) in let s = p(s,11,32) in
  let s = p(s,12,115) in let s = p(s,13,101) in let s = p(s,14,109) in let s = p(s,15,105) in let s = p(s,16,10) in let s = p(s,17,91) in
  let s = p(s,18,115) in let s = p(s,19,49) in let s = p(s,20,93) in let s = p(s,21,10) in let s = p(s,22,112) in let s = p(s,23,114) in
  let s = p(s,24,105) in let s = p(s,25,118) in let s = p(s,26,75) in let s = p(s,27,101) in let s = p(s,28,121) in let s = p(s,29,80) in
  let s = p(s,30,97) in let s = p(s,31,116) in let s = p(s,32,104) in let s = p(s,33,32) in let s = p(s,34,61) in let s = p(s,35,32) in
  let s = p(s,36,107) in let s = p(s,37,10) in let s = p(s,38,115) in let s = p(s,39,101) in let s = p(s,40,114) in let s = p(s,41,118) in
  let s = p(s,42,101) in let s = p(s,43,114) in let s = p(s,44,67) in let s = p(s,45,101) in let s = p(s,46,114) in let s = p(s,47,116) in
  let s = p(s,48,32) in let s = p(s,49,61) in let s = p(s,50,32) in let s = p(s,51,99) in let s = p(s,52,10) in
  run_case(s, 14, 53, 0);

fn t15(s:ints) -> ints =
  let s = p(s,0,91) in let s = p(s,1,115) in let s = p(s,2,49) in let s = p(s,3,93) in let s = p(s,4,10) in let s = p(s,5,97) in
  let s = p(s,6,112) in let s = p(s,7,112) in let s = p(s,8,83) in let s = p(s,9,101) in let s = p(s,10,114) in let s = p(s,11,118) in
  let s = p(s,12,101) in let s = p(s,13,114) in let s = p(s,14,80) in let s = p(s,15,111) in let s = p(s,16,114) in let s = p(s,17,116) in
  let s = p(s,18,115) in let s = p(s,19,32) in let s = p(s,20,61) in let s = p(s,21,32) in let s = p(s,22,56) in let s = p(s,23,48) in
  let s = p(s,24,54) in let s = p(s,25,53) in let s = p(s,26,10) in let s = p(s,27,100) in let s = p(s,28,105) in let s = p(s,29,115) in
  let s = p(s,30,97) in let s = p(s,31,98) in let s = p(s,32,108) in let s = p(s,33,101) in let s = p(s,34,100) in let s = p(s,35,32) in
  let s = p(s,36,61) in let s = p(s,37,32) in let s = p(s,38,102) in let s = p(s,39,97) in let s = p(s,40,108) in let s = p(s,41,115) in
  let s = p(s,42,101) in let s = p(s,43,10) in let s = p(s,44,35) in let s = p(s,45,32) in let s = p(s,46,101) in let s = p(s,47,110) in
  let s = p(s,48,100) in let s = p(s,49,10) in
  run_case(s, 15, 50, 0);

fn t16(s:ints) -> ints =
  let s = p(s,0,91) in let s = p(s,1,115) in let s = p(s,2,49) in let s = p(s,3,93) in let s = p(s,4,10) in let s = p(s,5,116) in
  let s = p(s,6,111) in let s = p(s,7,111) in let s = p(s,8,108) in let s = p(s,9,115) in let s = p(s,10,46) in let s = p(s,11,115) in
  let s = p(s,12,101) in let s = p(s,13,115) in let s = p(s,14,115) in let s = p(s,15,105) in let s = p(s,16,111) in let s = p(s,17,110) in
  let s = p(s,18,115) in let s = p(s,19,46) in let s = p(s,20,116) in let s = p(s,21,105) in let s = p(s,22,109) in let s = p(s,23,101) in
  let s = p(s,24,111) in let s = p(s,25,117) in let s = p(s,26,116) in let s = p(s,27,32) in let s = p(s,28,61) in let s = p(s,29,32) in
  let s = p(s,30,51) in let s = p(s,31,48) in let s = p(s,32,109) in let s = p(s,33,10) in let s = p(s,34,35) in let s = p(s,35,32) in
  let s = p(s,36,109) in let s = p(s,37,105) in let s = p(s,38,100) in let s = p(s,39,10) in let s = p(s,40,100) in let s = p(s,41,101) in
  let s = p(s,42,115) in let s = p(s,43,99) in let s = p(s,44,114) in let s = p(s,45,105) in let s = p(s,46,112) in let s = p(s,47,116) in
  let s = p(s,48,105) in let s = p(s,49,111) in let s = p(s,50,110) in let s = p(s,51,32) in let s = p(s,52,61) in let s = p(s,53,32) in
  let s = p(s,54,100) in let s = p(s,55,10) in
  run_case(s, 16, 56, 0);

fn t17(s:ints) -> ints =
  let s = p(s,0,91) in let s = p(s,1,115) in let s = p(s,2,49) in let s = p(s,3,93) in let s = p(s,4,10) in let s = p(s,5,104) in
  let s = p(s,6,116) in let s = p(s,7,116) in let s = p(s,8,112) in let s = p(s,9,112) in let s = p(s,10,111) in let s = p(s,11,114) in
  let s = p(s,12,116) in let s = p(s,13,32) in let s = p(s,14,61) in let s = p(s,15,32) in let s = p(s,16,56) in let s = p(s,17,52) in
  let s = p(s,18,52) in let s = p(s,19,51) in let s = p(s,20,10) in let s = p(s,21,111) in let s = p(s,22,119) in let s = p(s,23,110) in
  let s = p(s,24,101) in let s = p(s,25,114) in let s = p(s,26,32) in let s = p(s,27,61) in let s = p(s,28,32) in let s = p(s,29,114) in
  let s = p(s,30,111) in let s = p(s,31,111) in let s = p(s,32,116) in
  run_case(s, 17, 33, 0);

fn t18(s:ints) -> ints =
  let s = p(s,0,91) in let s = p(s,1,115) in let s = p(s,2,49) in let s = p(s,3,93) in let s = p(s,4,10) in let s = p(s,5,35) in
  let s = p(s,6,32) in let s = p(s,7,99) in let s = p(s,8,49) in let s = p(s,9,10) in let s = p(s,10,59) in let s = p(s,11,32) in
  let s = p(s,12,99) in let s = p(s,13,50) in let s = p(s,14,10) in let s = p(s,15,97) in let s = p(s,16,112) in let s = p(s,17,112) in
  let s = p(s,18,32) in let s = p(s,19,61) in let s = p(s,20,32) in let s = p(s,21,109) in let s = p(s,22,121) in let s = p(s,23,95) in
  let s = p(s,24,97) in let s = p(s,25,112) in let s = p(s,26,112) in let s = p(s,27,10) in let s = p(s,28,115) in let s = p(s,29,104) in
  let s = p(s,30,97) in let s = p(s,31,114) in let s = p(s,32,105) in let s = p(s,33,110) in let s = p(s,34,103) in let s = p(s,35,32) in
  let s = p(s,36,61) in let s = p(s,37,32) in let s = p(s,38,117) in let s = p(s,39,115) in let s = p(s,40,101) in let s = p(s,41,114) in
  let s = p(s,42,10) in
  run_case(s, 18, 43, 0);

fn t19(s:ints) -> ints =
  let s = p(s,0,91) in let s = p(s,1,115) in let s = p(s,2,49) in let s = p(s,3,93) in let s = p(s,4,13) in let s = p(s,5,10) in
  let s = p(s,6,115) in let s = p(s,7,116) in let s = p(s,8,97) in let s = p(s,9,114) in let s = p(s,10,116) in let s = p(s,11,119) in
  let s = p(s,12,101) in let s = p(s,13,98) in let s = p(s,14,115) in let s = p(s,15,101) in let s = p(s,16,114) in let s = p(s,17,118) in
  let s = p(s,18,101) in let s = p(s,19,114) in let s = p(s,20,32) in let s = p(s,21,61) in let s = p(s,22,32) in let s = p(s,23,48) in
  let s = p(s,24,13) in let s = p(s,25,10) in let s = p(s,26,100) in let s = p(s,27,105) in let s = p(s,28,115) in let s = p(s,29,97) in
  let s = p(s,30,98) in let s = p(s,31,108) in let s = p(s,32,101) in let s = p(s,33,100) in let s = p(s,34,32) in let s = p(s,35,61) in
  let s = p(s,36,32) in let s = p(s,37,49) in let s = p(s,38,13) in let s = p(s,39,10) in
  run_case(s, 19, 40, 0);

fn t20(s:ints) -> ints =
  let s = p(s,0,91) in let s = p(s,1,115) in let s = p(s,2,116) in let s = p(s,3,97) in let s = p(s,4,110) in let s = p(s,5,122) in
  let s = p(s,6,97) in let s = p(s,7,95) in let s = p(s,8,97) in let s = p(s,9,93) in let s = p(s,10,10) in let s = p(s,11,104) in
  let s = p(s,12,116) in let s = p(s,13,116) in let s = p(s,14,112) in let s = p(s,15,112) in let s = p(s,16,111) in let s = p(s,17,114) in
  let s = p(s,18,116) in let s = p(s,19,32) in let s = p(s,20,61) in let s = p(s,21,32) in let s = p(s,22,56) in let s = p(s,23,48) in
  let s = p(s,24,48) in let s = p(s,25,48) in let s = p(s,26,10) in let s = p(s,27,91) in let s = p(s,28,115) in let s = p(s,29,116) in
  let s = p(s,30,97) in let s = p(s,31,110) in let s = p(s,32,122) in let s = p(s,33,97) in let s = p(s,34,95) in let s = p(s,35,98) in
  let s = p(s,36,93) in let s = p(s,37,10) in let s = p(s,38,97) in let s = p(s,39,112) in let s = p(s,40,112) in let s = p(s,41,32) in
  let s = p(s,42,61) in let s = p(s,43,32) in let s = p(s,44,119) in let s = p(s,45,101) in let s = p(s,46,98) in let s = p(s,47,10) in
  run_case(s, 20, 48, 0);

fn t21(s:ints) -> ints =
  let s = p(s,0,91) in let s = p(s,1,100) in let s = p(s,2,101) in let s = p(s,3,102) in let s = p(s,4,97) in let s = p(s,5,117) in
  let s = p(s,6,108) in let s = p(s,7,116) in let s = p(s,8,93) in let s = p(s,9,10) in let s = p(s,10,111) in let s = p(s,11,119) in
  let s = p(s,12,110) in let s = p(s,13,101) in let s = p(s,14,114) in let s = p(s,15,32) in let s = p(s,16,61) in let s = p(s,17,32) in
  let s = p(s,18,97) in let s = p(s,19,100) in let s = p(s,20,109) in let s = p(s,21,105) in let s = p(s,22,110) in let s = p(s,23,10) in
  let s = p(s,24,115) in let s = p(s,25,104) in let s = p(s,26,97) in let s = p(s,27,114) in let s = p(s,28,105) in let s = p(s,29,110) in
  let s = p(s,30,103) in let s = p(s,31,32) in let s = p(s,32,61) in let s = p(s,33,32) in let s = p(s,34,103) in let s = p(s,35,108) in
  let s = p(s,36,111) in let s = p(s,37,98) in let s = p(s,38,97) in let s = p(s,39,108) in let s = p(s,40,10) in let s = p(s,41,100) in
  let s = p(s,42,105) in let s = p(s,43,115) in let s = p(s,44,97) in let s = p(s,45,98) in let s = p(s,46,108) in let s = p(s,47,101) in
  let s = p(s,48,100) in let s = p(s,49,32) in let s = p(s,50,61) in let s = p(s,51,32) in let s = p(s,52,48) in let s = p(s,53,10) in
  run_case(s, 21, 54, 0);

fn t22(s:ints) -> ints =
  let s = p(s,0,91) in let s = p(s,1,115) in let s = p(s,2,49) in let s = p(s,3,93) in let s = p(s,4,10) in let s = p(s,5,100) in
  let s = p(s,6,101) in let s = p(s,7,115) in let s = p(s,8,99) in let s = p(s,9,114) in let s = p(s,10,105) in let s = p(s,11,112) in
  let s = p(s,12,116) in let s = p(s,13,105) in let s = p(s,14,111) in let s = p(s,15,110) in let s = p(s,16,32) in let s = p(s,17,61) in
  let s = p(s,18,32) in let s = p(s,19,10) in
  run_case(s, 22, 20, 0);

fn t23(s:ints) -> ints =
  let s = p(s,0,91) in let s = p(s,1,115) in let s = p(s,2,49) in let s = p(s,3,93) in let s = p(s,4,10) in let s = p(s,5,117) in
  let s = p(s,6,110) in let s = p(s,7,107) in let s = p(s,8,110) in let s = p(s,9,111) in let s = p(s,10,119) in let s = p(s,11,110) in
  let s = p(s,12,75) in let s = p(s,13,101) in let s = p(s,14,121) in let s = p(s,15,32) in let s = p(s,16,61) in let s = p(s,17,32) in
  let s = p(s,18,49) in let s = p(s,19,10) in
  run_case(s, 23, 20, 5);

fn t24(s:ints) -> ints =
  let s = p(s,0,91) in let s = p(s,1,115) in let s = p(s,2,49) in let s = p(s,3,93) in let s = p(s,4,10) in let s = p(s,5,101) in
  let s = p(s,6,110) in let s = p(s,7,97) in let s = p(s,8,98) in let s = p(s,9,108) in let s = p(s,10,101) in let s = p(s,11,115) in
  let s = p(s,12,112) in let s = p(s,13,108) in let s = p(s,14,117) in let s = p(s,15,110) in let s = p(s,16,107) in let s = p(s,17,119) in
  let s = p(s,18,101) in let s = p(s,19,98) in let s = p(s,20,115) in let s = p(s,21,115) in let s = p(s,22,108) in let s = p(s,23,32) in
  let s = p(s,24,61) in let s = p(s,25,32) in let s = p(s,26,49) in let s = p(s,27,10) in
  run_case(s, 24, 28, 5);

fn t25(s:ints) -> ints =
  let s = p(s,0,91) in let s = p(s,1,115) in let s = p(s,2,49) in let s = p(s,3,93) in let s = p(s,4,10) in let s = p(s,5,72) in
  let s = p(s,6,116) in let s = p(s,7,116) in let s = p(s,8,112) in let s = p(s,9,80) in let s = p(s,10,111) in let s = p(s,11,114) in
  let s = p(s,12,116) in let s = p(s,13,32) in let s = p(s,14,61) in let s = p(s,15,32) in let s = p(s,16,56) in let s = p(s,17,48) in
  let s = p(s,18,48) in let s = p(s,19,48) in let s = p(s,20,10) in
  run_case(s, 25, 21, 5);

fn t26(s:ints) -> ints =
  let s = p(s,0,91) in let s = p(s,1,115) in let s = p(s,2,49) in let s = p(s,3,93) in let s = p(s,4,10) in let s = p(s,5,116) in
  let s = p(s,6,111) in let s = p(s,7,111) in let s = p(s,8,108) in let s = p(s,9,115) in let s = p(s,10,46) in let s = p(s,11,115) in
  let s = p(s,12,101) in let s = p(s,13,115) in let s = p(s,14,115) in let s = p(s,15,105) in let s = p(s,16,111) in let s = p(s,17,110) in
  let s = p(s,18,115) in let s = p(s,19,46) in let s = p(s,20,116) in let s = p(s,21,105) in let s = p(s,22,109) in let s = p(s,23,101) in
  let s = p(s,24,32) in let s = p(s,25,61) in let s = p(s,26,32) in let s = p(s,27,49) in let s = p(s,28,104) in let s = p(s,29,10) in
  run_case(s, 26, 30, 5);

fn t27(s:ints) -> ints =
  let s = p(s,0,91) in let s = p(s,1,115) in let s = p(s,2,49) in let s = p(s,3,93) in let s = p(s,4,10) in let s = p(s,5,104) in
  let s = p(s,6,116) in let s = p(s,7,116) in let s = p(s,8,112) in let s = p(s,9,112) in let s = p(s,10,111) in let s = p(s,11,114) in
  let s = p(s,12,116) in let s = p(s,13,32) in let s = p(s,14,61) in let s = p(s,15,32) in let s = p(s,16,56) in let s = p(s,17,48) in
  let s = p(s,18,48) in let s = p(s,19,48) in let s = p(s,20,10) in let s = p(s,21,104) in let s = p(s,22,116) in let s = p(s,23,116) in
  let s = p(s,24,112) in let s = p(s,25,112) in let s = p(s,26,111) in let s = p(s,27,114) in let s = p(s,28,116) in let s = p(s,29,32) in
  let s = p(s,30,61) in let s = p(s,31,32) in let s = p(s,32,56) in let s = p(s,33,48) in let s = p(s,34,48) in let s = p(s,35,49) in
  let s = p(s,36,10) in
  run_case(s, 27, 37, 6);

fn t28(s:ints) -> ints =
  let s = p(s,0,91) in let s = p(s,1,115) in let s = p(s,2,49) in let s = p(s,3,93) in let s = p(s,4,10) in let s = p(s,5,111) in
  let s = p(s,6,119) in let s = p(s,7,110) in let s = p(s,8,101) in let s = p(s,9,114) in let s = p(s,10,32) in let s = p(s,11,61) in
  let s = p(s,12,32) in let s = p(s,13,97) in let s = p(s,14,10) in let s = p(s,15,91) in let s = p(s,16,115) in let s = p(s,17,50) in
  let s = p(s,18,93) in let s = p(s,19,10) in let s = p(s,20,111) in let s = p(s,21,119) in let s = p(s,22,110) in let s = p(s,23,101) in
  let s = p(s,24,114) in let s = p(s,25,32) in let s = p(s,26,61) in let s = p(s,27,32) in let s = p(s,28,98) in let s = p(s,29,10) in
  run_case(s, 28, 30, 6);

fn t29(s:ints) -> ints =
  let s = p(s,0,91) in let s = p(s,1,115) in let s = p(s,2,49) in let s = p(s,3,93) in let s = p(s,4,10) in let s = p(s,5,100) in
  let s = p(s,6,105) in let s = p(s,7,115) in let s = p(s,8,97) in let s = p(s,9,98) in let s = p(s,10,108) in let s = p(s,11,101) in
  let s = p(s,12,100) in let s = p(s,13,32) in let s = p(s,14,61) in let s = p(s,15,32) in let s = p(s,16,48) in let s = p(s,17,10) in
  let s = p(s,18,100) in let s = p(s,19,105) in let s = p(s,20,115) in let s = p(s,21,97) in let s = p(s,22,98) in let s = p(s,23,108) in
  let s = p(s,24,101) in let s = p(s,25,100) in let s = p(s,26,32) in let s = p(s,27,61) in let s = p(s,28,32) in let s = p(s,29,49) in
  let s = p(s,30,10) in
  run_case(s, 29, 31, 6);

fn t30(s:ints) -> ints =
  let s = p(s,0,91) in let s = p(s,1,115) in let s = p(s,2,49) in let s = p(s,3,93) in let s = p(s,4,10) in let s = p(s,5,116) in
  let s = p(s,6,111) in let s = p(s,7,111) in let s = p(s,8,108) in let s = p(s,9,115) in let s = p(s,10,46) in let s = p(s,11,115) in
  let s = p(s,12,101) in let s = p(s,13,115) in let s = p(s,14,115) in let s = p(s,15,105) in let s = p(s,16,111) in let s = p(s,17,110) in
  let s = p(s,18,115) in let s = p(s,19,46) in let s = p(s,20,116) in let s = p(s,21,105) in let s = p(s,22,109) in let s = p(s,23,101) in
  let s = p(s,24,111) in let s = p(s,25,117) in let s = p(s,26,116) in let s = p(s,27,32) in let s = p(s,28,61) in let s = p(s,29,32) in
  let s = p(s,30,49) in let s = p(s,31,104) in let s = p(s,32,10) in let s = p(s,33,116) in let s = p(s,34,111) in let s = p(s,35,111) in
  let s = p(s,36,108) in let s = p(s,37,115) in let s = p(s,38,46) in let s = p(s,39,115) in let s = p(s,40,101) in let s = p(s,41,115) in
  let s = p(s,42,115) in let s = p(s,43,105) in let s = p(s,44,111) in let s = p(s,45,110) in let s = p(s,46,115) in let s = p(s,47,46) in
  let s = p(s,48,116) in let s = p(s,49,105) in let s = p(s,50,109) in let s = p(s,51,101) in let s = p(s,52,111) in let s = p(s,53,117) in
  let s = p(s,54,116) in let s = p(s,55,32) in let s = p(s,56,61) in let s = p(s,57,32) in let s = p(s,58,50) in let s = p(s,59,104) in
  let s = p(s,60,10) in
  run_case(s, 30, 61, 6);

fn t31(s:ints) -> ints =
  let s = p(s,0,91) in let s = p(s,1,115) in let s = p(s,2,49) in let s = p(s,3,93) in let s = p(s,4,10) in let s = p(s,5,104) in
  let s = p(s,6,116) in let s = p(s,7,116) in let s = p(s,8,112) in let s = p(s,9,112) in let s = p(s,10,111) in let s = p(s,11,114) in
  let s = p(s,12,116) in let s = p(s,13,32) in let s = p(s,14,61) in let s = p(s,15,32) in let s = p(s,16,0) in let s = p(s,17,10) in
  run_case(s, 31, 18, 1);

fn t32(s:ints) -> ints =
  let s = p(s,0,91) in let s = p(s,1,115) in let s = p(s,2,49) in let s = p(s,3,93) in let s = p(s,4,10) in let s = p(s,5,104) in
  let s = p(s,6,116) in let s = p(s,7,116) in let s = p(s,8,112) in let s = p(s,9,112) in let s = p(s,10,111) in let s = p(s,11,114) in
  let s = p(s,12,116) in let s = p(s,13,32) in let s = p(s,14,61) in let s = p(s,15,32) in let s = p(s,16,7) in let s = p(s,17,10) in
  run_case(s, 32, 18, 1);

fn t33(s:ints) -> ints =
  let s = p(s,0,91) in let s = p(s,1,115) in let s = p(s,2,49) in let s = p(s,3,93) in let s = p(s,4,10) in let s = p(s,5,104) in
  let s = p(s,6,116) in let s = p(s,7,116) in let s = p(s,8,112) in let s = p(s,9,112) in let s = p(s,10,111) in let s = p(s,11,114) in
  let s = p(s,12,116) in let s = p(s,13,32) in let s = p(s,14,61) in let s = p(s,15,32) in let s = p(s,16,127) in let s = p(s,17,10) in
  run_case(s, 33, 18, 1);

fn t34(s:ints) -> ints =
  let s = p(s,0,91) in let s = p(s,1,115) in let s = p(s,2,49) in let s = p(s,3,93) in let s = p(s,4,10) in let s = p(s,5,104) in
  let s = p(s,6,116) in let s = p(s,7,116) in let s = p(s,8,112) in let s = p(s,9,112) in let s = p(s,10,111) in let s = p(s,11,114) in
  let s = p(s,12,116) in let s = p(s,13,9) in let s = p(s,14,61) in let s = p(s,15,32) in let s = p(s,16,56) in let s = p(s,17,48) in
  let s = p(s,18,48) in let s = p(s,19,48) in let s = p(s,20,10) in
  run_case(s, 34, 21, 2);

fn t35(s:ints) -> ints =
  let s = p(s,0,91) in let s = p(s,1,115) in let s = p(s,2,49) in let s = p(s,3,93) in let s = p(s,4,10) in let s = p(s,5,104) in
  let s = p(s,6,116) in let s = p(s,7,116) in let s = p(s,8,112) in let s = p(s,9,112) in let s = p(s,10,111) in let s = p(s,11,114) in
  let s = p(s,12,116) in let s = p(s,13,32) in let s = p(s,14,61) in let s = p(s,15,32) in let s = p(s,16,9) in let s = p(s,17,56) in
  let s = p(s,18,48) in let s = p(s,19,48) in let s = p(s,20,48) in let s = p(s,21,10) in
  run_case(s, 35, 22, 2);

fn t36(s:ints) -> ints =
  let s = p(s,0,91) in let s = p(s,1,115) in let s = p(s,2,49) in let s = p(s,3,93) in let s = p(s,4,10) in let s = p(s,5,61) in
  let s = p(s,6,32) in let s = p(s,7,118) in let s = p(s,8,97) in let s = p(s,9,108) in let s = p(s,10,117) in let s = p(s,11,101) in
  let s = p(s,12,10) in
  run_case(s, 36, 13, 3);

fn t37(s:ints) -> ints =
  let s = p(s,0,91) in let s = p(s,1,115) in let s = p(s,2,49) in let s = p(s,3,93) in let s = p(s,4,10) in let s = p(s,5,104) in
  let s = p(s,6,116) in let s = p(s,7,116) in let s = p(s,8,112) in let s = p(s,9,112) in let s = p(s,10,111) in let s = p(s,11,114) in
  let s = p(s,12,116) in let s = p(s,13,32) in let s = p(s,14,56) in let s = p(s,15,48) in let s = p(s,16,48) in let s = p(s,17,48) in
  let s = p(s,18,10) in
  run_case(s, 37, 19, 4);

fn t38(s:ints) -> ints =
  let s = p(s,0,91) in let s = p(s,1,117) in let s = p(s,2,110) in let s = p(s,3,99) in let s = p(s,4,108) in let s = p(s,5,111) in
  let s = p(s,6,115) in let s = p(s,7,101) in let s = p(s,8,100) in let s = p(s,9,10) in let s = p(s,10,104) in let s = p(s,11,116) in
  let s = p(s,12,116) in let s = p(s,13,112) in let s = p(s,14,112) in let s = p(s,15,111) in let s = p(s,16,114) in let s = p(s,17,116) in
  let s = p(s,18,32) in let s = p(s,19,61) in let s = p(s,20,32) in let s = p(s,21,56) in let s = p(s,22,48) in let s = p(s,23,48) in
  let s = p(s,24,48) in let s = p(s,25,10) in
  run_case(s, 38, 26, 4);

fn t39(s:ints) -> ints =
  let s = p(s,0,91) in let s = p(s,1,115) in let s = p(s,2,49) in let s = p(s,3,93) in let s = p(s,4,10) in let s = p(s,5,109) in
  let s = p(s,6,121) in let s = p(s,7,32) in let s = p(s,8,107) in let s = p(s,9,101) in let s = p(s,10,121) in let s = p(s,11,32) in
  let s = p(s,12,61) in let s = p(s,13,32) in let s = p(s,14,49) in let s = p(s,15,10) in
  run_case(s, 39, 16, 4);

fn t40(s:ints) -> ints =
  let s = p(s,0,91) in let s = p(s,1,115) in let s = p(s,2,49) in let s = p(s,3,93) in let s = p(s,4,13) in let s = p(s,5,104) in
  let s = p(s,6,116) in let s = p(s,7,116) in let s = p(s,8,112) in let s = p(s,9,112) in let s = p(s,10,111) in let s = p(s,11,114) in
  let s = p(s,12,116) in let s = p(s,13,32) in let s = p(s,14,61) in let s = p(s,15,32) in let s = p(s,16,56) in let s = p(s,17,48) in
  let s = p(s,18,48) in let s = p(s,19,48) in let s = p(s,20,10) in
  run_case(s, 40, 21, 7);

fn t41(s:ints) -> ints =
  let s = p(s,0,91) in let s = p(s,1,115) in let s = p(s,2,49) in let s = p(s,3,93) in let s = p(s,4,10) in let s = p(s,5,104) in
  let s = p(s,6,116) in let s = p(s,7,116) in let s = p(s,8,112) in let s = p(s,9,112) in let s = p(s,10,111) in let s = p(s,11,114) in
  let s = p(s,12,116) in let s = p(s,13,32) in let s = p(s,14,61) in let s = p(s,15,32) in let s = p(s,16,56) in let s = p(s,17,13) in
  let s = p(s,18,48) in let s = p(s,19,10) in
  run_case(s, 41, 20, 7);

fn t42(s:ints) -> ints =
  let s = p(s,0,35) in let s = p(s,1,32) in let s = p(s,2,106) in let s = p(s,3,117) in let s = p(s,4,115) in let s = p(s,5,116) in
  let s = p(s,6,32) in let s = p(s,7,97) in let s = p(s,8,32) in let s = p(s,9,99) in let s = p(s,10,111) in let s = p(s,11,109) in
  let s = p(s,12,109) in let s = p(s,13,101) in let s = p(s,14,110) in let s = p(s,15,116) in let s = p(s,16,10) in let s = p(s,17,59) in
  let s = p(s,18,32) in let s = p(s,19,97) in let s = p(s,20,110) in let s = p(s,21,111) in let s = p(s,22,116) in let s = p(s,23,104) in
  let s = p(s,24,101) in let s = p(s,25,114) in let s = p(s,26,10) in
  run_case(s, 42, 27, 8);

fn t43(s:ints) -> ints =
  let s = p(s,0,91) in let s = p(s,1,101) in let s = p(s,2,109) in let s = p(s,3,112) in let s = p(s,4,116) in let s = p(s,5,121) in
  let s = p(s,6,93) in let s = p(s,7,10) in
  run_case(s, 43, 8, 8);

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
  wr(s, 7, 1397774156);

fn main(s:ints) -> ints =
  finish_main(iterate(sum_pass_step, 44, wr(run_all_d(run_all_c(run_all_b(run_all_a(s)))), 1, 0), 0));
