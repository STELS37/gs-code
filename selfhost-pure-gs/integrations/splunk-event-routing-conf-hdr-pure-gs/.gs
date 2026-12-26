// splunk_lookups_conf_hdr_pure_gs_gate.gs
// Pure-GS zero-libc ELF64 validator for Splunk event_routing.conf headers.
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
// Magic header: 0x53504441 ("SPDA" = 1397769281)

fn rd(s:ints, i:int) -> int = ints_get(s, i, 0);
fn wr(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn is_key_char(c:int) -> int =
  ((c >= 97) && (c <= 122)) ? 1 :
  ((c >= 65) && (c <= 90)) ? 1 :
  ((c >= 48) && (c <= 57)) ? 1 :
  (c == 95) ? 1 : (c == 45) ? 1 : (c == 46) ? 1 : 0;

fn kb(s:ints, j:int) -> int = rd(s, 216 + j);

fn is_k1(s:ints, l:int) -> int =
  (l != 5) ? 0 : ((kb(s,0)==114)&&(kb(s,1)==111)&&(kb(s,2)==117)&&(kb(s,3)==116)&&(kb(s,4)==101)) ? 1 : 0;

fn is_k2(s:ints, l:int) -> int =
  (l != 4) ? 0 : ((kb(s,0)==100)&&(kb(s,1)==101)&&(kb(s,2)==115)&&(kb(s,3)==116)) ? 1 : 0;

fn is_k3(s:ints, l:int) -> int =
  (l != 5) ? 0 : ((kb(s,0)==105)&&(kb(s,1)==110)&&(kb(s,2)==100)&&(kb(s,3)==101)&&(kb(s,4)==120)) ? 1 : 0;

fn is_k4(s:ints, l:int) -> int =
  (l != 10) ? 0 : ((kb(s,0)==115)&&(kb(s,1)==111)&&(kb(s,2)==117)&&(kb(s,3)==114)&&(kb(s,4)==99)&&(kb(s,5)==101)&&(kb(s,6)==116)&&(kb(s,7)==121)&&(kb(s,8)==112)&&(kb(s,9)==101)) ? 1 : 0;

fn is_k5(s:ints, l:int) -> int =
  (l != 6) ? 0 : ((kb(s,0)==115)&&(kb(s,1)==111)&&(kb(s,2)==117)&&(kb(s,3)==114)&&(kb(s,4)==99)&&(kb(s,5)==101)) ? 1 : 0;

fn is_k6(s:ints, l:int) -> int =
  (l != 4) ? 0 : ((kb(s,0)==104)&&(kb(s,1)==111)&&(kb(s,2)==115)&&(kb(s,3)==116)) ? 1 : 0;

fn is_k7(s:ints, l:int) -> int =
  (l != 9) ? 0 : ((kb(s,0)==116)&&(kb(s,1)==114)&&(kb(s,2)==97)&&(kb(s,3)==110)&&(kb(s,4)==115)&&(kb(s,5)==102)&&(kb(s,6)==111)&&(kb(s,7)==114)&&(kb(s,8)==109)) ? 1 : 0;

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
  let s = p(s,0,91) in let s = p(s,1,100) in let s = p(s,2,101) in let s = p(s,3,102) in let s = p(s,4,97) in let s = p(s,5,117) in
  let s = p(s,6,108) in let s = p(s,7,116) in let s = p(s,8,93) in let s = p(s,9,10) in let s = p(s,10,114) in let s = p(s,11,111) in
  let s = p(s,12,117) in let s = p(s,13,116) in let s = p(s,14,101) in let s = p(s,15,32) in let s = p(s,16,61) in let s = p(s,17,32) in
  let s = p(s,18,118) in let s = p(s,19,97) in let s = p(s,20,108) in let s = p(s,21,48) in let s = p(s,22,10) in
  run_case(s, 0, 23, 0);

fn t1(s:ints) -> ints =
  let s = p(s,0,91) in let s = p(s,1,100) in let s = p(s,2,101) in let s = p(s,3,102) in let s = p(s,4,97) in let s = p(s,5,117) in
  let s = p(s,6,108) in let s = p(s,7,116) in let s = p(s,8,93) in let s = p(s,9,10) in let s = p(s,10,100) in let s = p(s,11,101) in
  let s = p(s,12,115) in let s = p(s,13,116) in let s = p(s,14,32) in let s = p(s,15,61) in let s = p(s,16,32) in let s = p(s,17,118) in
  let s = p(s,18,97) in let s = p(s,19,108) in let s = p(s,20,49) in let s = p(s,21,10) in
  run_case(s, 1, 22, 0);

fn t2(s:ints) -> ints =
  let s = p(s,0,91) in let s = p(s,1,100) in let s = p(s,2,101) in let s = p(s,3,102) in let s = p(s,4,97) in let s = p(s,5,117) in
  let s = p(s,6,108) in let s = p(s,7,116) in let s = p(s,8,93) in let s = p(s,9,10) in let s = p(s,10,105) in let s = p(s,11,110) in
  let s = p(s,12,100) in let s = p(s,13,101) in let s = p(s,14,120) in let s = p(s,15,32) in let s = p(s,16,61) in let s = p(s,17,32) in
  let s = p(s,18,118) in let s = p(s,19,97) in let s = p(s,20,108) in let s = p(s,21,50) in let s = p(s,22,10) in
  run_case(s, 2, 23, 0);

fn t3(s:ints) -> ints =
  let s = p(s,0,91) in let s = p(s,1,100) in let s = p(s,2,101) in let s = p(s,3,102) in let s = p(s,4,97) in let s = p(s,5,117) in
  let s = p(s,6,108) in let s = p(s,7,116) in let s = p(s,8,93) in let s = p(s,9,10) in let s = p(s,10,115) in let s = p(s,11,111) in
  let s = p(s,12,117) in let s = p(s,13,114) in let s = p(s,14,99) in let s = p(s,15,101) in let s = p(s,16,116) in let s = p(s,17,121) in
  let s = p(s,18,112) in let s = p(s,19,101) in let s = p(s,20,32) in let s = p(s,21,61) in let s = p(s,22,32) in let s = p(s,23,118) in
  let s = p(s,24,97) in let s = p(s,25,108) in let s = p(s,26,51) in let s = p(s,27,10) in
  run_case(s, 3, 28, 0);

fn t4(s:ints) -> ints =
  let s = p(s,0,91) in let s = p(s,1,100) in let s = p(s,2,101) in let s = p(s,3,102) in let s = p(s,4,97) in let s = p(s,5,117) in
  let s = p(s,6,108) in let s = p(s,7,116) in let s = p(s,8,93) in let s = p(s,9,10) in let s = p(s,10,115) in let s = p(s,11,111) in
  let s = p(s,12,117) in let s = p(s,13,114) in let s = p(s,14,99) in let s = p(s,15,101) in let s = p(s,16,32) in let s = p(s,17,61) in
  let s = p(s,18,32) in let s = p(s,19,118) in let s = p(s,20,97) in let s = p(s,21,108) in let s = p(s,22,52) in let s = p(s,23,10) in
  run_case(s, 4, 24, 0);

fn t5(s:ints) -> ints =
  let s = p(s,0,91) in let s = p(s,1,100) in let s = p(s,2,101) in let s = p(s,3,102) in let s = p(s,4,97) in let s = p(s,5,117) in
  let s = p(s,6,108) in let s = p(s,7,116) in let s = p(s,8,93) in let s = p(s,9,10) in let s = p(s,10,104) in let s = p(s,11,111) in
  let s = p(s,12,115) in let s = p(s,13,116) in let s = p(s,14,32) in let s = p(s,15,61) in let s = p(s,16,32) in let s = p(s,17,118) in
  let s = p(s,18,97) in let s = p(s,19,108) in let s = p(s,20,53) in let s = p(s,21,10) in
  run_case(s, 5, 22, 0);

fn t6(s:ints) -> ints =
  let s = p(s,0,91) in let s = p(s,1,100) in let s = p(s,2,101) in let s = p(s,3,102) in let s = p(s,4,97) in let s = p(s,5,117) in
  let s = p(s,6,108) in let s = p(s,7,116) in let s = p(s,8,93) in let s = p(s,9,10) in let s = p(s,10,116) in let s = p(s,11,114) in
  let s = p(s,12,97) in let s = p(s,13,110) in let s = p(s,14,115) in let s = p(s,15,102) in let s = p(s,16,111) in let s = p(s,17,114) in
  let s = p(s,18,109) in let s = p(s,19,32) in let s = p(s,20,61) in let s = p(s,21,32) in let s = p(s,22,118) in let s = p(s,23,97) in
  let s = p(s,24,108) in let s = p(s,25,54) in let s = p(s,26,10) in
  run_case(s, 6, 27, 0);

fn t7(s:ints) -> ints =
  let s = p(s,0,91) in let s = p(s,1,100) in let s = p(s,2,101) in let s = p(s,3,102) in let s = p(s,4,97) in let s = p(s,5,117) in
  let s = p(s,6,108) in let s = p(s,7,116) in let s = p(s,8,93) in let s = p(s,9,10) in let s = p(s,10,100) in let s = p(s,11,105) in
  let s = p(s,12,115) in let s = p(s,13,97) in let s = p(s,14,98) in let s = p(s,15,108) in let s = p(s,16,101) in let s = p(s,17,100) in
  let s = p(s,18,32) in let s = p(s,19,61) in let s = p(s,20,32) in let s = p(s,21,118) in let s = p(s,22,97) in let s = p(s,23,108) in
  let s = p(s,24,55) in let s = p(s,25,10) in
  run_case(s, 7, 26, 0);

fn t8(s:ints) -> ints =
  let s = p(s,0,91) in let s = p(s,1,100) in let s = p(s,2,101) in let s = p(s,3,102) in let s = p(s,4,97) in let s = p(s,5,117) in
  let s = p(s,6,108) in let s = p(s,7,116) in let s = p(s,8,93) in let s = p(s,9,10) in let s = p(s,10,100) in let s = p(s,11,101) in
  let s = p(s,12,115) in let s = p(s,13,99) in let s = p(s,14,114) in let s = p(s,15,105) in let s = p(s,16,112) in let s = p(s,17,116) in
  let s = p(s,18,105) in let s = p(s,19,111) in let s = p(s,20,110) in let s = p(s,21,32) in let s = p(s,22,61) in let s = p(s,23,32) in
  let s = p(s,24,118) in let s = p(s,25,97) in let s = p(s,26,108) in let s = p(s,27,56) in let s = p(s,28,10) in
  run_case(s, 8, 29, 0);

fn t9(s:ints) -> ints =
  let s = p(s,0,91) in let s = p(s,1,100) in let s = p(s,2,101) in let s = p(s,3,102) in let s = p(s,4,97) in let s = p(s,5,117) in
  let s = p(s,6,108) in let s = p(s,7,116) in let s = p(s,8,93) in let s = p(s,9,10) in let s = p(s,10,111) in let s = p(s,11,119) in
  let s = p(s,12,110) in let s = p(s,13,101) in let s = p(s,14,114) in let s = p(s,15,32) in let s = p(s,16,61) in let s = p(s,17,32) in
  let s = p(s,18,118) in let s = p(s,19,97) in let s = p(s,20,108) in let s = p(s,21,57) in let s = p(s,22,10) in
  run_case(s, 9, 23, 0);

fn t10(s:ints) -> ints =
  let s = p(s,0,91) in let s = p(s,1,100) in let s = p(s,2,101) in let s = p(s,3,102) in let s = p(s,4,97) in let s = p(s,5,117) in
  let s = p(s,6,108) in let s = p(s,7,116) in let s = p(s,8,93) in let s = p(s,9,10) in let s = p(s,10,97) in let s = p(s,11,112) in
  let s = p(s,12,112) in let s = p(s,13,32) in let s = p(s,14,61) in let s = p(s,15,32) in let s = p(s,16,118) in let s = p(s,17,97) in
  let s = p(s,18,108) in let s = p(s,19,49) in let s = p(s,20,48) in let s = p(s,21,10) in
  run_case(s, 10, 22, 0);

fn t11(s:ints) -> ints =
  let s = p(s,0,91) in let s = p(s,1,100) in let s = p(s,2,101) in let s = p(s,3,102) in let s = p(s,4,97) in let s = p(s,5,117) in
  let s = p(s,6,108) in let s = p(s,7,116) in let s = p(s,8,93) in let s = p(s,9,10) in let s = p(s,10,115) in let s = p(s,11,104) in
  let s = p(s,12,97) in let s = p(s,13,114) in let s = p(s,14,105) in let s = p(s,15,110) in let s = p(s,16,103) in let s = p(s,17,32) in
  let s = p(s,18,61) in let s = p(s,19,32) in let s = p(s,20,118) in let s = p(s,21,97) in let s = p(s,22,108) in let s = p(s,23,49) in
  let s = p(s,24,49) in let s = p(s,25,10) in
  run_case(s, 11, 26, 0);

fn t12(s:ints) -> ints =
  let s = p(s,0,91) in let s = p(s,1,114) in let s = p(s,2,49) in let s = p(s,3,93) in let s = p(s,4,13) in let s = p(s,5,10) in
  let s = p(s,6,114) in let s = p(s,7,111) in let s = p(s,8,117) in let s = p(s,9,116) in let s = p(s,10,101) in let s = p(s,11,32) in
  let s = p(s,12,61) in let s = p(s,13,32) in let s = p(s,14,112) in let s = p(s,15,114) in let s = p(s,16,105) in let s = p(s,17,109) in
  let s = p(s,18,97) in let s = p(s,19,114) in let s = p(s,20,121) in let s = p(s,21,13) in let s = p(s,22,10) in let s = p(s,23,100) in
  let s = p(s,24,101) in let s = p(s,25,115) in let s = p(s,26,116) in let s = p(s,27,32) in let s = p(s,28,61) in let s = p(s,29,32) in
  let s = p(s,30,105) in let s = p(s,31,100) in let s = p(s,32,120) in let s = p(s,33,49) in let s = p(s,34,13) in let s = p(s,35,10) in
  run_case(s, 12, 36, 0);

fn t13(s:ints) -> ints =
  let s = p(s,0,35) in let s = p(s,1,32) in let s = p(s,2,116) in let s = p(s,3,111) in let s = p(s,4,112) in let s = p(s,5,32) in
  let s = p(s,6,99) in let s = p(s,7,111) in let s = p(s,8,109) in let s = p(s,9,109) in let s = p(s,10,101) in let s = p(s,11,110) in
  let s = p(s,12,116) in let s = p(s,13,10) in let s = p(s,14,91) in let s = p(s,15,114) in let s = p(s,16,50) in let s = p(s,17,93) in
  let s = p(s,18,10) in let s = p(s,19,105) in let s = p(s,20,110) in let s = p(s,21,100) in let s = p(s,22,101) in let s = p(s,23,120) in
  let s = p(s,24,32) in let s = p(s,25,61) in let s = p(s,26,32) in let s = p(s,27,109) in let s = p(s,28,97) in let s = p(s,29,105) in
  let s = p(s,30,110) in let s = p(s,31,10) in
  run_case(s, 13, 32, 0);

fn t14(s:ints) -> ints =
  let s = p(s,0,59) in let s = p(s,1,32) in let s = p(s,2,115) in let s = p(s,3,101) in let s = p(s,4,109) in let s = p(s,5,105) in
  let s = p(s,6,32) in let s = p(s,7,99) in let s = p(s,8,111) in let s = p(s,9,109) in let s = p(s,10,109) in let s = p(s,11,101) in
  let s = p(s,12,110) in let s = p(s,13,116) in let s = p(s,14,10) in let s = p(s,15,91) in let s = p(s,16,114) in let s = p(s,17,51) in
  let s = p(s,18,93) in let s = p(s,19,10) in let s = p(s,20,115) in let s = p(s,21,111) in let s = p(s,22,117) in let s = p(s,23,114) in
  let s = p(s,24,99) in let s = p(s,25,101) in let s = p(s,26,116) in let s = p(s,27,121) in let s = p(s,28,112) in let s = p(s,29,101) in
  let s = p(s,30,32) in let s = p(s,31,61) in let s = p(s,32,32) in let s = p(s,33,115) in let s = p(s,34,121) in let s = p(s,35,115) in
  let s = p(s,36,108) in let s = p(s,37,111) in let s = p(s,38,103) in let s = p(s,39,10) in
  run_case(s, 14, 40, 0);

fn t15(s:ints) -> ints =
  let s = p(s,0,91) in let s = p(s,1,114) in let s = p(s,2,52) in let s = p(s,3,93) in let s = p(s,4,10) in let s = p(s,5,114) in
  let s = p(s,6,111) in let s = p(s,7,117) in let s = p(s,8,116) in let s = p(s,9,101) in let s = p(s,10,32) in let s = p(s,11,61) in
  let s = p(s,12,32) in let s = p(s,13,97) in let s = p(s,14,10) in let s = p(s,15,100) in let s = p(s,16,101) in let s = p(s,17,115) in
  let s = p(s,18,116) in let s = p(s,19,32) in let s = p(s,20,61) in let s = p(s,21,32) in let s = p(s,22,98) in let s = p(s,23,10) in
  let s = p(s,24,105) in let s = p(s,25,110) in let s = p(s,26,100) in let s = p(s,27,101) in let s = p(s,28,120) in let s = p(s,29,32) in
  let s = p(s,30,61) in let s = p(s,31,32) in let s = p(s,32,99) in let s = p(s,33,10) in let s = p(s,34,100) in let s = p(s,35,105) in
  let s = p(s,36,115) in let s = p(s,37,97) in let s = p(s,38,98) in let s = p(s,39,108) in let s = p(s,40,101) in let s = p(s,41,100) in
  let s = p(s,42,32) in let s = p(s,43,61) in let s = p(s,44,32) in let s = p(s,45,48) in let s = p(s,46,10) in
  run_case(s, 15, 47, 0);

fn t16(s:ints) -> ints =
  let s = p(s,0,91) in let s = p(s,1,114) in let s = p(s,2,53) in let s = p(s,3,93) in let s = p(s,4,10) in let s = p(s,5,115) in
  let s = p(s,6,111) in let s = p(s,7,117) in let s = p(s,8,114) in let s = p(s,9,99) in let s = p(s,10,101) in let s = p(s,11,32) in
  let s = p(s,12,32) in let s = p(s,13,32) in let s = p(s,14,61) in let s = p(s,15,32) in let s = p(s,16,32) in let s = p(s,17,32) in
  let s = p(s,18,47) in let s = p(s,19,118) in let s = p(s,20,97) in let s = p(s,21,114) in let s = p(s,22,47) in let s = p(s,23,108) in
  let s = p(s,24,111) in let s = p(s,25,103) in let s = p(s,26,47) in let s = p(s,27,97) in let s = p(s,28,10) in let s = p(s,29,104) in
  let s = p(s,30,111) in let s = p(s,31,115) in let s = p(s,32,116) in let s = p(s,33,32) in let s = p(s,34,61) in let s = p(s,35,32) in
  let s = p(s,36,104) in let s = p(s,37,49) in let s = p(s,38,10) in
  run_case(s, 16, 39, 0);

fn t17(s:ints) -> ints =
  let s = p(s,0,91) in let s = p(s,1,114) in let s = p(s,2,54) in let s = p(s,3,93) in let s = p(s,4,10) in let s = p(s,5,116) in
  let s = p(s,6,114) in let s = p(s,7,97) in let s = p(s,8,110) in let s = p(s,9,115) in let s = p(s,10,102) in let s = p(s,11,111) in
  let s = p(s,12,114) in let s = p(s,13,109) in let s = p(s,14,32) in let s = p(s,15,61) in let s = p(s,16,10) in
  run_case(s, 17, 17, 0);

fn t18(s:ints) -> ints =
  let s = p(s,0,91) in let s = p(s,1,114) in let s = p(s,2,55) in let s = p(s,3,93) in let s = p(s,4,10) in let s = p(s,5,100) in
  let s = p(s,6,101) in let s = p(s,7,115) in let s = p(s,8,99) in let s = p(s,9,114) in let s = p(s,10,105) in let s = p(s,11,112) in
  let s = p(s,12,116) in let s = p(s,13,105) in let s = p(s,14,111) in let s = p(s,15,110) in let s = p(s,16,32) in let s = p(s,17,61) in
  let s = p(s,18,32) in let s = p(s,19,114) in let s = p(s,20,111) in let s = p(s,21,117) in let s = p(s,22,116) in let s = p(s,23,105) in
  let s = p(s,24,110) in let s = p(s,25,103) in let s = p(s,26,32) in let s = p(s,27,114) in let s = p(s,28,117) in let s = p(s,29,108) in
  let s = p(s,30,101) in let s = p(s,31,10) in let s = p(s,32,35) in let s = p(s,33,32) in let s = p(s,34,116) in let s = p(s,35,114) in
  let s = p(s,36,97) in let s = p(s,37,105) in let s = p(s,38,108) in let s = p(s,39,105) in let s = p(s,40,110) in let s = p(s,41,103) in
  let s = p(s,42,10) in
  run_case(s, 18, 43, 0);

fn t19(s:ints) -> ints =
  let s = p(s,0,91) in let s = p(s,1,114) in let s = p(s,2,56) in let s = p(s,3,93) in let s = p(s,4,10) in let s = p(s,5,111) in
  let s = p(s,6,119) in let s = p(s,7,110) in let s = p(s,8,101) in let s = p(s,9,114) in let s = p(s,10,32) in let s = p(s,11,61) in
  let s = p(s,12,32) in let s = p(s,13,97) in let s = p(s,14,100) in let s = p(s,15,109) in let s = p(s,16,105) in let s = p(s,17,110) in
  let s = p(s,18,10) in let s = p(s,19,97) in let s = p(s,20,112) in let s = p(s,21,112) in let s = p(s,22,32) in let s = p(s,23,61) in
  let s = p(s,24,32) in let s = p(s,25,115) in let s = p(s,26,101) in let s = p(s,27,97) in let s = p(s,28,114) in let s = p(s,29,99) in
  let s = p(s,30,104) in let s = p(s,31,10) in let s = p(s,32,115) in let s = p(s,33,104) in let s = p(s,34,97) in let s = p(s,35,114) in
  let s = p(s,36,105) in let s = p(s,37,110) in let s = p(s,38,103) in let s = p(s,39,32) in let s = p(s,40,61) in let s = p(s,41,32) in
  let s = p(s,42,97) in let s = p(s,43,112) in let s = p(s,44,112) in let s = p(s,45,10) in
  run_case(s, 19, 46, 0);

fn t20(s:ints) -> ints =
  let s = p(s,0,91) in let s = p(s,1,114) in let s = p(s,2,57) in let s = p(s,3,93) in let s = p(s,4,13) in let s = p(s,5,10) in
  let s = p(s,6,115) in let s = p(s,7,111) in let s = p(s,8,117) in let s = p(s,9,114) in let s = p(s,10,99) in let s = p(s,11,101) in
  let s = p(s,12,32) in let s = p(s,13,61) in let s = p(s,14,32) in let s = p(s,15,115) in let s = p(s,16,49) in let s = p(s,17,13) in
  let s = p(s,18,10) in let s = p(s,19,104) in let s = p(s,20,111) in let s = p(s,21,115) in let s = p(s,22,116) in let s = p(s,23,32) in
  let s = p(s,24,61) in let s = p(s,25,32) in let s = p(s,26,104) in let s = p(s,27,50) in let s = p(s,28,13) in let s = p(s,29,10) in
  run_case(s, 20, 30, 0);

fn t21(s:ints) -> ints =
  let s = p(s,0,91) in let s = p(s,1,114) in let s = p(s,2,49) in let s = p(s,3,48) in let s = p(s,4,93) in let s = p(s,5,13) in
  let s = p(s,6,10) in let s = p(s,7,116) in let s = p(s,8,114) in let s = p(s,9,97) in let s = p(s,10,110) in let s = p(s,11,115) in
  let s = p(s,12,102) in let s = p(s,13,111) in let s = p(s,14,114) in let s = p(s,15,109) in let s = p(s,16,32) in let s = p(s,17,61) in
  let s = p(s,18,32) in let s = p(s,19,116) in let s = p(s,20,49) in let s = p(s,21,13) in let s = p(s,22,10) in let s = p(s,23,100) in
  let s = p(s,24,105) in let s = p(s,25,115) in let s = p(s,26,97) in let s = p(s,27,98) in let s = p(s,28,108) in let s = p(s,29,101) in
  let s = p(s,30,100) in let s = p(s,31,32) in let s = p(s,32,61) in let s = p(s,33,32) in let s = p(s,34,49) in let s = p(s,35,13) in
  let s = p(s,36,10) in
  run_case(s, 21, 37, 0);

fn t22(s:ints) -> ints =
  let s = p(s,0,91) in let s = p(s,1,114) in let s = p(s,2,49) in let s = p(s,3,49) in let s = p(s,4,93) in let s = p(s,5,10) in
  let s = p(s,6,100) in let s = p(s,7,101) in let s = p(s,8,115) in let s = p(s,9,99) in let s = p(s,10,114) in let s = p(s,11,105) in
  let s = p(s,12,112) in let s = p(s,13,116) in let s = p(s,14,105) in let s = p(s,15,111) in let s = p(s,16,110) in let s = p(s,17,32) in
  let s = p(s,18,61) in let s = p(s,19,32) in let s = p(s,20,111) in let s = p(s,21,107) in let s = p(s,22,10) in let s = p(s,23,111) in
  let s = p(s,24,119) in let s = p(s,25,110) in let s = p(s,26,101) in let s = p(s,27,114) in let s = p(s,28,32) in let s = p(s,29,61) in
  let s = p(s,30,32) in let s = p(s,31,110) in let s = p(s,32,111) in let s = p(s,33,98) in let s = p(s,34,111) in let s = p(s,35,100) in
  let s = p(s,36,121) in let s = p(s,37,10) in
  run_case(s, 22, 38, 0);

fn t23(s:ints) -> ints =
  let s = p(s,0,91) in let s = p(s,1,114) in let s = p(s,2,49) in let s = p(s,3,50) in let s = p(s,4,93) in let s = p(s,5,10) in
  let s = p(s,6,97) in let s = p(s,7,112) in let s = p(s,8,112) in let s = p(s,9,32) in let s = p(s,10,61) in let s = p(s,11,32) in
  let s = p(s,12,115) in let s = p(s,13,121) in let s = p(s,14,115) in let s = p(s,15,116) in let s = p(s,16,101) in let s = p(s,17,109) in
  let s = p(s,18,10) in let s = p(s,19,115) in let s = p(s,20,104) in let s = p(s,21,97) in let s = p(s,22,114) in let s = p(s,23,105) in
  let s = p(s,24,110) in let s = p(s,25,103) in let s = p(s,26,32) in let s = p(s,27,61) in let s = p(s,28,32) in let s = p(s,29,103) in
  let s = p(s,30,108) in let s = p(s,31,111) in let s = p(s,32,98) in let s = p(s,33,97) in let s = p(s,34,108) in let s = p(s,35,10) in
  run_case(s, 23, 36, 0);

fn t24(s:ints) -> ints =
  let s = p(s,0,91) in let s = p(s,1,101) in let s = p(s,2,49) in let s = p(s,3,93) in let s = p(s,4,10) in let s = p(s,5,114) in
  let s = p(s,6,111) in let s = p(s,7,117) in let s = p(s,8,116) in let s = p(s,9,101) in let s = p(s,10,32) in let s = p(s,11,61) in
  let s = p(s,12,32) in let s = p(s,13,97) in let s = p(s,14,1) in let s = p(s,15,98) in let s = p(s,16,10) in
  run_case(s, 24, 17, 1);

fn t25(s:ints) -> ints =
  let s = p(s,0,91) in let s = p(s,1,101) in let s = p(s,2,50) in let s = p(s,3,93) in let s = p(s,4,10) in let s = p(s,5,114) in
  let s = p(s,6,111) in let s = p(s,7,117) in let s = p(s,8,116) in let s = p(s,9,101) in let s = p(s,10,32) in let s = p(s,11,61) in
  let s = p(s,12,32) in let s = p(s,13,97) in let s = p(s,14,0) in let s = p(s,15,98) in let s = p(s,16,10) in
  run_case(s, 25, 17, 1);

fn t26(s:ints) -> ints =
  let s = p(s,0,91) in let s = p(s,1,101) in let s = p(s,2,51) in let s = p(s,3,93) in let s = p(s,4,10) in let s = p(s,5,114) in
  let s = p(s,6,111) in let s = p(s,7,117) in let s = p(s,8,116) in let s = p(s,9,101) in let s = p(s,10,32) in let s = p(s,11,61) in
  let s = p(s,12,32) in let s = p(s,13,97) in let s = p(s,14,127) in let s = p(s,15,98) in let s = p(s,16,10) in
  run_case(s, 26, 17, 1);

fn t27(s:ints) -> ints =
  let s = p(s,0,91) in let s = p(s,1,101) in let s = p(s,2,52) in let s = p(s,3,93) in let s = p(s,4,10) in let s = p(s,5,114) in
  let s = p(s,6,111) in let s = p(s,7,117) in let s = p(s,8,116) in let s = p(s,9,101) in let s = p(s,10,9) in let s = p(s,11,61) in
  let s = p(s,12,32) in let s = p(s,13,118) in let s = p(s,14,10) in
  run_case(s, 27, 15, 2);

fn t28(s:ints) -> ints =
  let s = p(s,0,91) in let s = p(s,1,101) in let s = p(s,2,53) in let s = p(s,3,93) in let s = p(s,4,10) in let s = p(s,5,100) in
  let s = p(s,6,101) in let s = p(s,7,115) in let s = p(s,8,116) in let s = p(s,9,32) in let s = p(s,10,61) in let s = p(s,11,32) in
  let s = p(s,12,97) in let s = p(s,13,9) in let s = p(s,14,98) in let s = p(s,15,10) in
  run_case(s, 28, 16, 2);

fn t29(s:ints) -> ints =
  let s = p(s,0,91) in let s = p(s,1,101) in let s = p(s,2,54) in let s = p(s,3,93) in let s = p(s,4,10) in let s = p(s,5,61) in
  let s = p(s,6,32) in let s = p(s,7,118) in let s = p(s,8,97) in let s = p(s,9,108) in let s = p(s,10,117) in let s = p(s,11,101) in
  let s = p(s,12,10) in
  run_case(s, 29, 13, 3);

fn t30(s:ints) -> ints =
  let s = p(s,0,91) in let s = p(s,1,101) in let s = p(s,2,55) in let s = p(s,3,93) in let s = p(s,4,10) in let s = p(s,5,32) in
  let s = p(s,6,32) in let s = p(s,7,32) in let s = p(s,8,61) in let s = p(s,9,32) in let s = p(s,10,118) in let s = p(s,11,97) in
  let s = p(s,12,108) in let s = p(s,13,117) in let s = p(s,14,101) in let s = p(s,15,10) in
  run_case(s, 30, 16, 3);

fn t31(s:ints) -> ints =
  let s = p(s,0,91) in let s = p(s,1,101) in let s = p(s,2,56) in let s = p(s,3,93) in let s = p(s,4,10) in let s = p(s,5,114) in
  let s = p(s,6,111) in let s = p(s,7,117) in let s = p(s,8,116) in let s = p(s,9,101) in let s = p(s,10,10) in
  run_case(s, 31, 11, 4);

fn t32(s:ints) -> ints =
  let s = p(s,0,91) in let s = p(s,1,117) in let s = p(s,2,110) in let s = p(s,3,99) in let s = p(s,4,108) in let s = p(s,5,111) in
  let s = p(s,6,115) in let s = p(s,7,101) in let s = p(s,8,100) in let s = p(s,9,10) in let s = p(s,10,114) in let s = p(s,11,111) in
  let s = p(s,12,117) in let s = p(s,13,116) in let s = p(s,14,101) in let s = p(s,15,32) in let s = p(s,16,61) in let s = p(s,17,32) in
  let s = p(s,18,118) in let s = p(s,19,10) in
  run_case(s, 32, 20, 4);

fn t33(s:ints) -> ints =
  let s = p(s,0,91) in let s = p(s,1,101) in let s = p(s,2,57) in let s = p(s,3,93) in let s = p(s,4,10) in let s = p(s,5,98) in
  let s = p(s,6,97) in let s = p(s,7,100) in let s = p(s,8,32) in let s = p(s,9,107) in let s = p(s,10,101) in let s = p(s,11,121) in
  let s = p(s,12,32) in let s = p(s,13,61) in let s = p(s,14,32) in let s = p(s,15,118) in let s = p(s,16,10) in
  run_case(s, 33, 17, 4);

fn t34(s:ints) -> ints =
  let s = p(s,0,91) in let s = p(s,1,101) in let s = p(s,2,49) in let s = p(s,3,48) in let s = p(s,4,93) in let s = p(s,5,10) in
  let s = p(s,6,117) in let s = p(s,7,110) in let s = p(s,8,107) in let s = p(s,9,110) in let s = p(s,10,111) in let s = p(s,11,119) in
  let s = p(s,12,110) in let s = p(s,13,95) in let s = p(s,14,120) in let s = p(s,15,121) in let s = p(s,16,122) in let s = p(s,17,32) in
  let s = p(s,18,61) in let s = p(s,19,32) in let s = p(s,20,49) in let s = p(s,21,10) in
  run_case(s, 34, 22, 5);

fn t35(s:ints) -> ints =
  let s = p(s,0,91) in let s = p(s,1,101) in let s = p(s,2,49) in let s = p(s,3,49) in let s = p(s,4,93) in let s = p(s,5,10) in
  let s = p(s,6,82) in let s = p(s,7,79) in let s = p(s,8,85) in let s = p(s,9,84) in let s = p(s,10,69) in let s = p(s,11,32) in
  let s = p(s,12,61) in let s = p(s,13,32) in let s = p(s,14,49) in let s = p(s,15,10) in
  run_case(s, 35, 16, 5);

fn t36(s:ints) -> ints =
  let s = p(s,0,91) in let s = p(s,1,101) in let s = p(s,2,49) in let s = p(s,3,50) in let s = p(s,4,93) in let s = p(s,5,10) in
  let s = p(s,6,102) in let s = p(s,7,111) in let s = p(s,8,111) in let s = p(s,9,32) in let s = p(s,10,61) in let s = p(s,11,32) in
  let s = p(s,12,98) in let s = p(s,13,97) in let s = p(s,14,114) in let s = p(s,15,10) in
  run_case(s, 36, 16, 5);

fn t37(s:ints) -> ints =
  let s = p(s,0,91) in let s = p(s,1,101) in let s = p(s,2,49) in let s = p(s,3,51) in let s = p(s,4,93) in let s = p(s,5,10) in
  let s = p(s,6,114) in let s = p(s,7,111) in let s = p(s,8,117) in let s = p(s,9,116) in let s = p(s,10,101) in let s = p(s,11,32) in
  let s = p(s,12,61) in let s = p(s,13,32) in let s = p(s,14,49) in let s = p(s,15,10) in let s = p(s,16,114) in let s = p(s,17,111) in
  let s = p(s,18,117) in let s = p(s,19,116) in let s = p(s,20,101) in let s = p(s,21,32) in let s = p(s,22,61) in let s = p(s,23,32) in
  let s = p(s,24,50) in let s = p(s,25,10) in
  run_case(s, 37, 26, 6);

fn t38(s:ints) -> ints =
  let s = p(s,0,91) in let s = p(s,1,115) in let s = p(s,2,49) in let s = p(s,3,93) in let s = p(s,4,10) in let s = p(s,5,115) in
  let s = p(s,6,104) in let s = p(s,7,97) in let s = p(s,8,114) in let s = p(s,9,105) in let s = p(s,10,110) in let s = p(s,11,103) in
  let s = p(s,12,32) in let s = p(s,13,61) in let s = p(s,14,32) in let s = p(s,15,97) in let s = p(s,16,112) in let s = p(s,17,112) in
  let s = p(s,18,10) in let s = p(s,19,91) in let s = p(s,20,115) in let s = p(s,21,50) in let s = p(s,22,93) in let s = p(s,23,10) in
  let s = p(s,24,115) in let s = p(s,25,104) in let s = p(s,26,97) in let s = p(s,27,114) in let s = p(s,28,105) in let s = p(s,29,110) in
  let s = p(s,30,103) in let s = p(s,31,32) in let s = p(s,32,61) in let s = p(s,33,32) in let s = p(s,34,103) in let s = p(s,35,108) in
  let s = p(s,36,111) in let s = p(s,37,98) in let s = p(s,38,97) in let s = p(s,39,108) in let s = p(s,40,10) in
  run_case(s, 38, 41, 6);

fn t39(s:ints) -> ints =
  let s = p(s,0,91) in let s = p(s,1,101) in let s = p(s,2,49) in let s = p(s,3,52) in let s = p(s,4,93) in let s = p(s,5,10) in
  let s = p(s,6,104) in let s = p(s,7,111) in let s = p(s,8,115) in let s = p(s,9,116) in let s = p(s,10,32) in let s = p(s,11,61) in
  let s = p(s,12,32) in let s = p(s,13,104) in let s = p(s,14,49) in let s = p(s,15,10) in let s = p(s,16,105) in let s = p(s,17,110) in
  let s = p(s,18,100) in let s = p(s,19,101) in let s = p(s,20,120) in let s = p(s,21,32) in let s = p(s,22,61) in let s = p(s,23,32) in
  let s = p(s,24,105) in let s = p(s,25,49) in let s = p(s,26,10) in let s = p(s,27,104) in let s = p(s,28,111) in let s = p(s,29,115) in
  let s = p(s,30,116) in let s = p(s,31,32) in let s = p(s,32,61) in let s = p(s,33,32) in let s = p(s,34,104) in let s = p(s,35,50) in
  let s = p(s,36,10) in
  run_case(s, 39, 37, 6);

fn t40(s:ints) -> ints =
  let s = p(s,0,91) in let s = p(s,1,101) in let s = p(s,2,49) in let s = p(s,3,53) in let s = p(s,4,93) in let s = p(s,5,13) in
  let s = p(s,6,114) in let s = p(s,7,111) in let s = p(s,8,117) in let s = p(s,9,116) in let s = p(s,10,101) in let s = p(s,11,32) in
  let s = p(s,12,61) in let s = p(s,13,32) in let s = p(s,14,49) in let s = p(s,15,10) in
  run_case(s, 40, 16, 7);

fn t41(s:ints) -> ints =
  let s = p(s,0,91) in let s = p(s,1,101) in let s = p(s,2,49) in let s = p(s,3,54) in let s = p(s,4,93) in let s = p(s,5,10) in
  let s = p(s,6,114) in let s = p(s,7,111) in let s = p(s,8,117) in let s = p(s,9,116) in let s = p(s,10,101) in let s = p(s,11,32) in
  let s = p(s,12,61) in let s = p(s,13,32) in let s = p(s,14,49) in let s = p(s,15,13) in
  run_case(s, 41, 16, 7);

fn t42(s:ints) -> ints =
  let s = p(s,0,35) in let s = p(s,1,32) in let s = p(s,2,111) in let s = p(s,3,110) in let s = p(s,4,108) in let s = p(s,5,121) in
  let s = p(s,6,32) in let s = p(s,7,99) in let s = p(s,8,111) in let s = p(s,9,109) in let s = p(s,10,109) in let s = p(s,11,101) in
  let s = p(s,12,110) in let s = p(s,13,116) in let s = p(s,14,10) in let s = p(s,15,59) in let s = p(s,16,32) in let s = p(s,17,97) in
  let s = p(s,18,110) in let s = p(s,19,111) in let s = p(s,20,116) in let s = p(s,21,104) in let s = p(s,22,101) in let s = p(s,23,114) in
  let s = p(s,24,10) in
  run_case(s, 42, 25, 8);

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
  wr(s, 7, 1397769554);

fn main(s:ints) -> ints =
  finish_main(iterate(sum_pass_step, 44, wr(run_all_d(run_all_c(run_all_b(run_all_a(s)))), 1, 0), 0));
