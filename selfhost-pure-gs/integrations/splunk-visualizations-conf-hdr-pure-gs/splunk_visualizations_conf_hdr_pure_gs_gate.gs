// splunk_visualizations_conf_hdr_pure_gs_gate.gs
// Pure-GS zero-libc ELF64 validator for Splunk visualizations.conf headers.
// Allowlisted keys (12):
//   1  label                     (bit 1)
//   2  description               (bit 2)
//   3  default_height            (bit 4)
//   4  allow_user_selection      (bit 8)
//   5  disabled                  (bit 16)
//   6  search_fragment           (bit 32)
//   7  supports_trellis          (bit 64)
//   8  supports_drilldown        (bit 128)
//   9  supports_export           (bit 256)
//  10  icon                      (bit 512)
//  11  version                   (bit 1024)
//  12  category                  (bit 2048)
// Magic header: 0x5350565A ("SPVZ" = 1397773914)

fn rd(s:ints, i:int) -> int = ints_get(s, i, 0);
fn wr(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn is_key_char(c:int) -> int =
  ((c >= 97) && (c <= 122)) ? 1 :
  ((c >= 65) && (c <= 90)) ? 1 :
  ((c >= 48) && (c <= 57)) ? 1 :
  (c == 95) ? 1 : (c == 45) ? 1 : (c == 46) ? 1 : 0;

fn kb(s:ints, j:int) -> int = rd(s, 216 + j);

fn is_k1(s:ints, l:int) -> int =
  (l != 5) ? 0 : ((kb(s,0)==108)&&(kb(s,1)==97)&&(kb(s,2)==98)&&(kb(s,3)==101)&&(kb(s,4)==108)) ? 1 : 0;

fn is_k2(s:ints, l:int) -> int =
  (l != 11) ? 0 : ((kb(s,0)==100)&&(kb(s,1)==101)&&(kb(s,2)==115)&&(kb(s,3)==99)&&(kb(s,4)==114)&&(kb(s,5)==105)&&(kb(s,6)==112)&&(kb(s,7)==116)&&(kb(s,8)==105)&&(kb(s,9)==111)&&(kb(s,10)==110)) ? 1 : 0;

fn is_k3(s:ints, l:int) -> int =
  (l != 14) ? 0 : ((kb(s,0)==100)&&(kb(s,1)==101)&&(kb(s,2)==102)&&(kb(s,3)==97)&&(kb(s,4)==117)&&(kb(s,5)==108)&&(kb(s,6)==116)&&(kb(s,7)==95)&&(kb(s,8)==104)&&(kb(s,9)==101)&&(kb(s,10)==105)&&(kb(s,11)==103)&&(kb(s,12)==104)&&(kb(s,13)==116)) ? 1 : 0;

fn is_k4(s:ints, l:int) -> int =
  (l != 20) ? 0 : ((kb(s,0)==97)&&(kb(s,1)==108)&&(kb(s,2)==108)&&(kb(s,3)==111)&&(kb(s,4)==119)&&(kb(s,5)==95)&&(kb(s,6)==117)&&(kb(s,7)==115)&&(kb(s,8)==101)&&(kb(s,9)==114)&&(kb(s,10)==95)&&(kb(s,11)==115)&&(kb(s,12)==101)&&(kb(s,13)==108)&&(kb(s,14)==101)&&(kb(s,15)==99)&&(kb(s,16)==116)&&(kb(s,17)==105)&&(kb(s,18)==111)&&(kb(s,19)==110)) ? 1 : 0;

fn is_k5(s:ints, l:int) -> int =
  (l != 8) ? 0 : ((kb(s,0)==100)&&(kb(s,1)==105)&&(kb(s,2)==115)&&(kb(s,3)==97)&&(kb(s,4)==98)&&(kb(s,5)==108)&&(kb(s,6)==101)&&(kb(s,7)==100)) ? 1 : 0;

fn is_k6(s:ints, l:int) -> int =
  (l != 15) ? 0 : ((kb(s,0)==115)&&(kb(s,1)==101)&&(kb(s,2)==97)&&(kb(s,3)==114)&&(kb(s,4)==99)&&(kb(s,5)==104)&&(kb(s,6)==95)&&(kb(s,7)==102)&&(kb(s,8)==114)&&(kb(s,9)==97)&&(kb(s,10)==103)&&(kb(s,11)==109)&&(kb(s,12)==101)&&(kb(s,13)==110)&&(kb(s,14)==116)) ? 1 : 0;

fn is_k7(s:ints, l:int) -> int =
  (l != 16) ? 0 : ((kb(s,0)==115)&&(kb(s,1)==117)&&(kb(s,2)==112)&&(kb(s,3)==112)&&(kb(s,4)==111)&&(kb(s,5)==114)&&(kb(s,6)==116)&&(kb(s,7)==115)&&(kb(s,8)==95)&&(kb(s,9)==116)&&(kb(s,10)==114)&&(kb(s,11)==101)&&(kb(s,12)==108)&&(kb(s,13)==108)&&(kb(s,14)==105)&&(kb(s,15)==115)) ? 1 : 0;

fn is_k8(s:ints, l:int) -> int =
  (l != 18) ? 0 : ((kb(s,0)==115)&&(kb(s,1)==117)&&(kb(s,2)==112)&&(kb(s,3)==112)&&(kb(s,4)==111)&&(kb(s,5)==114)&&(kb(s,6)==116)&&(kb(s,7)==115)&&(kb(s,8)==95)&&(kb(s,9)==100)&&(kb(s,10)==114)&&(kb(s,11)==105)&&(kb(s,12)==108)&&(kb(s,13)==108)&&(kb(s,14)==100)&&(kb(s,15)==111)&&(kb(s,16)==119)&&(kb(s,17)==110)) ? 1 : 0;

fn is_k9(s:ints, l:int) -> int =
  (l != 15) ? 0 : ((kb(s,0)==115)&&(kb(s,1)==117)&&(kb(s,2)==112)&&(kb(s,3)==112)&&(kb(s,4)==111)&&(kb(s,5)==114)&&(kb(s,6)==116)&&(kb(s,7)==115)&&(kb(s,8)==95)&&(kb(s,9)==101)&&(kb(s,10)==120)&&(kb(s,11)==112)&&(kb(s,12)==111)&&(kb(s,13)==114)&&(kb(s,14)==116)) ? 1 : 0;

fn is_k10(s:ints, l:int) -> int =
  (l != 4) ? 0 : ((kb(s,0)==105)&&(kb(s,1)==99)&&(kb(s,2)==111)&&(kb(s,3)==110)) ? 1 : 0;

fn is_k11(s:ints, l:int) -> int =
  (l != 7) ? 0 : ((kb(s,0)==118)&&(kb(s,1)==101)&&(kb(s,2)==114)&&(kb(s,3)==115)&&(kb(s,4)==105)&&(kb(s,5)==111)&&(kb(s,6)==110)) ? 1 : 0;

fn is_k12(s:ints, l:int) -> int =
  (l != 8) ? 0 : ((kb(s,0)==99)&&(kb(s,1)==97)&&(kb(s,2)==116)&&(kb(s,3)==101)&&(kb(s,4)==103)&&(kb(s,5)==111)&&(kb(s,6)==114)&&(kb(s,7)==121)) ? 1 : 0;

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
  let s = p(s,0,108) in let s = p(s,1,97) in let s = p(s,2,98) in let s = p(s,3,101) in let s = p(s,4,108) in let s = p(s,5,32) in
  let s = p(s,6,61) in let s = p(s,7,32) in let s = p(s,8,84) in let s = p(s,9,105) in let s = p(s,10,109) in let s = p(s,11,101) in
  let s = p(s,12,108) in let s = p(s,13,105) in let s = p(s,14,110) in let s = p(s,15,101) in let s = p(s,16,10) in
  run_case(s, 0, 17, 0);

fn t1(s:ints) -> ints =
  let s = p(s,0,100) in let s = p(s,1,101) in let s = p(s,2,115) in let s = p(s,3,99) in let s = p(s,4,114) in let s = p(s,5,105) in
  let s = p(s,6,112) in let s = p(s,7,116) in let s = p(s,8,105) in let s = p(s,9,111) in let s = p(s,10,110) in let s = p(s,11,32) in
  let s = p(s,12,61) in let s = p(s,13,32) in let s = p(s,14,67) in let s = p(s,15,117) in let s = p(s,16,115) in let s = p(s,17,116) in
  let s = p(s,18,111) in let s = p(s,19,109) in let s = p(s,20,32) in let s = p(s,21,101) in let s = p(s,22,118) in let s = p(s,23,101) in
  let s = p(s,24,110) in let s = p(s,25,116) in let s = p(s,26,32) in let s = p(s,27,116) in let s = p(s,28,105) in let s = p(s,29,109) in
  let s = p(s,30,101) in let s = p(s,31,108) in let s = p(s,32,105) in let s = p(s,33,110) in let s = p(s,34,101) in let s = p(s,35,10) in
  run_case(s, 1, 36, 0);

fn t2(s:ints) -> ints =
  let s = p(s,0,100) in let s = p(s,1,101) in let s = p(s,2,102) in let s = p(s,3,97) in let s = p(s,4,117) in let s = p(s,5,108) in
  let s = p(s,6,116) in let s = p(s,7,95) in let s = p(s,8,104) in let s = p(s,9,101) in let s = p(s,10,105) in let s = p(s,11,103) in
  let s = p(s,12,104) in let s = p(s,13,116) in let s = p(s,14,32) in let s = p(s,15,61) in let s = p(s,16,32) in let s = p(s,17,50) in
  let s = p(s,18,53) in let s = p(s,19,48) in let s = p(s,20,10) in
  run_case(s, 2, 21, 0);

fn t3(s:ints) -> ints =
  let s = p(s,0,97) in let s = p(s,1,108) in let s = p(s,2,108) in let s = p(s,3,111) in let s = p(s,4,119) in let s = p(s,5,95) in
  let s = p(s,6,117) in let s = p(s,7,115) in let s = p(s,8,101) in let s = p(s,9,114) in let s = p(s,10,95) in let s = p(s,11,115) in
  let s = p(s,12,101) in let s = p(s,13,108) in let s = p(s,14,101) in let s = p(s,15,99) in let s = p(s,16,116) in let s = p(s,17,105) in
  let s = p(s,18,111) in let s = p(s,19,110) in let s = p(s,20,32) in let s = p(s,21,61) in let s = p(s,22,32) in let s = p(s,23,116) in
  let s = p(s,24,114) in let s = p(s,25,117) in let s = p(s,26,101) in let s = p(s,27,10) in
  run_case(s, 3, 28, 0);

fn t4(s:ints) -> ints =
  let s = p(s,0,100) in let s = p(s,1,105) in let s = p(s,2,115) in let s = p(s,3,97) in let s = p(s,4,98) in let s = p(s,5,108) in
  let s = p(s,6,101) in let s = p(s,7,100) in let s = p(s,8,32) in let s = p(s,9,61) in let s = p(s,10,32) in let s = p(s,11,48) in
  let s = p(s,12,10) in
  run_case(s, 4, 13, 0);

fn t5(s:ints) -> ints =
  let s = p(s,0,115) in let s = p(s,1,101) in let s = p(s,2,97) in let s = p(s,3,114) in let s = p(s,4,99) in let s = p(s,5,104) in
  let s = p(s,6,95) in let s = p(s,7,102) in let s = p(s,8,114) in let s = p(s,9,97) in let s = p(s,10,103) in let s = p(s,11,109) in
  let s = p(s,12,101) in let s = p(s,13,110) in let s = p(s,14,116) in let s = p(s,15,32) in let s = p(s,16,61) in let s = p(s,17,32) in
  let s = p(s,18,124) in let s = p(s,19,32) in let s = p(s,20,115) in let s = p(s,21,116) in let s = p(s,22,97) in let s = p(s,23,116) in
  let s = p(s,24,115) in let s = p(s,25,32) in let s = p(s,26,99) in let s = p(s,27,111) in let s = p(s,28,117) in let s = p(s,29,110) in
  let s = p(s,30,116) in let s = p(s,31,32) in let s = p(s,32,98) in let s = p(s,33,121) in let s = p(s,34,32) in let s = p(s,35,95) in
  let s = p(s,36,116) in let s = p(s,37,105) in let s = p(s,38,109) in let s = p(s,39,101) in let s = p(s,40,10) in
  run_case(s, 5, 41, 0);

fn t6(s:ints) -> ints =
  let s = p(s,0,115) in let s = p(s,1,117) in let s = p(s,2,112) in let s = p(s,3,112) in let s = p(s,4,111) in let s = p(s,5,114) in
  let s = p(s,6,116) in let s = p(s,7,115) in let s = p(s,8,95) in let s = p(s,9,116) in let s = p(s,10,114) in let s = p(s,11,101) in
  let s = p(s,12,108) in let s = p(s,13,108) in let s = p(s,14,105) in let s = p(s,15,115) in let s = p(s,16,32) in let s = p(s,17,61) in
  let s = p(s,18,32) in let s = p(s,19,116) in let s = p(s,20,114) in let s = p(s,21,117) in let s = p(s,22,101) in let s = p(s,23,10) in
  run_case(s, 6, 24, 0);

fn t7(s:ints) -> ints =
  let s = p(s,0,115) in let s = p(s,1,117) in let s = p(s,2,112) in let s = p(s,3,112) in let s = p(s,4,111) in let s = p(s,5,114) in
  let s = p(s,6,116) in let s = p(s,7,115) in let s = p(s,8,95) in let s = p(s,9,100) in let s = p(s,10,114) in let s = p(s,11,105) in
  let s = p(s,12,108) in let s = p(s,13,108) in let s = p(s,14,100) in let s = p(s,15,111) in let s = p(s,16,119) in let s = p(s,17,110) in
  let s = p(s,18,32) in let s = p(s,19,61) in let s = p(s,20,32) in let s = p(s,21,116) in let s = p(s,22,114) in let s = p(s,23,117) in
  let s = p(s,24,101) in let s = p(s,25,10) in
  run_case(s, 7, 26, 0);

fn t8(s:ints) -> ints =
  let s = p(s,0,115) in let s = p(s,1,117) in let s = p(s,2,112) in let s = p(s,3,112) in let s = p(s,4,111) in let s = p(s,5,114) in
  let s = p(s,6,116) in let s = p(s,7,115) in let s = p(s,8,95) in let s = p(s,9,101) in let s = p(s,10,120) in let s = p(s,11,112) in
  let s = p(s,12,111) in let s = p(s,13,114) in let s = p(s,14,116) in let s = p(s,15,32) in let s = p(s,16,61) in let s = p(s,17,32) in
  let s = p(s,18,102) in let s = p(s,19,97) in let s = p(s,20,108) in let s = p(s,21,115) in let s = p(s,22,101) in let s = p(s,23,10) in
  run_case(s, 8, 24, 0);

fn t9(s:ints) -> ints =
  let s = p(s,0,105) in let s = p(s,1,99) in let s = p(s,2,111) in let s = p(s,3,110) in let s = p(s,4,32) in let s = p(s,5,61) in
  let s = p(s,6,32) in let s = p(s,7,116) in let s = p(s,8,105) in let s = p(s,9,109) in let s = p(s,10,101) in let s = p(s,11,108) in
  let s = p(s,12,105) in let s = p(s,13,110) in let s = p(s,14,101) in let s = p(s,15,10) in
  run_case(s, 9, 16, 0);

fn t10(s:ints) -> ints =
  let s = p(s,0,118) in let s = p(s,1,101) in let s = p(s,2,114) in let s = p(s,3,115) in let s = p(s,4,105) in let s = p(s,5,111) in
  let s = p(s,6,110) in let s = p(s,7,32) in let s = p(s,8,61) in let s = p(s,9,32) in let s = p(s,10,49) in let s = p(s,11,46) in
  let s = p(s,12,52) in let s = p(s,13,46) in let s = p(s,14,48) in let s = p(s,15,10) in
  run_case(s, 10, 16, 0);

fn t11(s:ints) -> ints =
  let s = p(s,0,99) in let s = p(s,1,97) in let s = p(s,2,116) in let s = p(s,3,101) in let s = p(s,4,103) in let s = p(s,5,111) in
  let s = p(s,6,114) in let s = p(s,7,121) in let s = p(s,8,32) in let s = p(s,9,61) in let s = p(s,10,32) in let s = p(s,11,99) in
  let s = p(s,12,104) in let s = p(s,13,97) in let s = p(s,14,114) in let s = p(s,15,116) in let s = p(s,16,115) in let s = p(s,17,10) in
  run_case(s, 11, 18, 0);

fn t12(s:ints) -> ints =
  let s = p(s,0,91) in let s = p(s,1,115) in let s = p(s,2,97) in let s = p(s,3,110) in let s = p(s,4,107) in let s = p(s,5,101) in
  let s = p(s,6,121) in let s = p(s,7,93) in let s = p(s,8,10) in let s = p(s,9,108) in let s = p(s,10,97) in let s = p(s,11,98) in
  let s = p(s,12,101) in let s = p(s,13,108) in let s = p(s,14,32) in let s = p(s,15,61) in let s = p(s,16,32) in let s = p(s,17,83) in
  let s = p(s,18,97) in let s = p(s,19,110) in let s = p(s,20,107) in let s = p(s,21,101) in let s = p(s,22,121) in let s = p(s,23,10) in
  let s = p(s,24,100) in let s = p(s,25,101) in let s = p(s,26,102) in let s = p(s,27,97) in let s = p(s,28,117) in let s = p(s,29,108) in
  let s = p(s,30,116) in let s = p(s,31,95) in let s = p(s,32,104) in let s = p(s,33,101) in let s = p(s,34,105) in let s = p(s,35,103) in
  let s = p(s,36,104) in let s = p(s,37,116) in let s = p(s,38,32) in let s = p(s,39,61) in let s = p(s,40,32) in let s = p(s,41,51) in
  let s = p(s,42,48) in let s = p(s,43,48) in let s = p(s,44,10) in let s = p(s,45,100) in let s = p(s,46,105) in let s = p(s,47,115) in
  let s = p(s,48,97) in let s = p(s,49,98) in let s = p(s,50,108) in let s = p(s,51,101) in let s = p(s,52,100) in let s = p(s,53,32) in
  let s = p(s,54,61) in let s = p(s,55,32) in let s = p(s,56,48) in let s = p(s,57,10) in
  run_case(s, 12, 58, 0);

fn t13(s:ints) -> ints =
  let s = p(s,0,91) in let s = p(s,1,116) in let s = p(s,2,114) in let s = p(s,3,101) in let s = p(s,4,101) in let s = p(s,5,109) in
  let s = p(s,6,97) in let s = p(s,7,112) in let s = p(s,8,93) in let s = p(s,9,13) in let s = p(s,10,10) in let s = p(s,11,108) in
  let s = p(s,12,97) in let s = p(s,13,98) in let s = p(s,14,101) in let s = p(s,15,108) in let s = p(s,16,32) in let s = p(s,17,61) in
  let s = p(s,18,32) in let s = p(s,19,84) in let s = p(s,20,114) in let s = p(s,21,101) in let s = p(s,22,101) in let s = p(s,23,109) in
  let s = p(s,24,97) in let s = p(s,25,112) in let s = p(s,26,13) in let s = p(s,27,10) in let s = p(s,28,115) in let s = p(s,29,117) in
  let s = p(s,30,112) in let s = p(s,31,112) in let s = p(s,32,111) in let s = p(s,33,114) in let s = p(s,34,116) in let s = p(s,35,115) in
  let s = p(s,36,95) in let s = p(s,37,116) in let s = p(s,38,114) in let s = p(s,39,101) in let s = p(s,40,108) in let s = p(s,41,108) in
  let s = p(s,42,105) in let s = p(s,43,115) in let s = p(s,44,32) in let s = p(s,45,61) in let s = p(s,46,32) in let s = p(s,47,116) in
  let s = p(s,48,114) in let s = p(s,49,117) in let s = p(s,50,101) in let s = p(s,51,13) in let s = p(s,52,10) in
  run_case(s, 13, 53, 0);

fn t14(s:ints) -> ints =
  let s = p(s,0,35) in let s = p(s,1,32) in let s = p(s,2,108) in let s = p(s,3,101) in let s = p(s,4,97) in let s = p(s,5,100) in
  let s = p(s,6,105) in let s = p(s,7,110) in let s = p(s,8,103) in let s = p(s,9,32) in let s = p(s,10,104) in let s = p(s,11,97) in
  let s = p(s,12,115) in let s = p(s,13,104) in let s = p(s,14,32) in let s = p(s,15,99) in let s = p(s,16,111) in let s = p(s,17,109) in
  let s = p(s,18,109) in let s = p(s,19,101) in let s = p(s,20,110) in let s = p(s,21,116) in let s = p(s,22,10) in let s = p(s,23,91) in
  let s = p(s,24,104) in let s = p(s,25,111) in let s = p(s,26,114) in let s = p(s,27,105) in let s = p(s,28,122) in let s = p(s,29,111) in
  let s = p(s,30,110) in let s = p(s,31,93) in let s = p(s,32,10) in let s = p(s,33,105) in let s = p(s,34,99) in let s = p(s,35,111) in
  let s = p(s,36,110) in let s = p(s,37,32) in let s = p(s,38,61) in let s = p(s,39,32) in let s = p(s,40,99) in let s = p(s,41,104) in
  let s = p(s,42,97) in let s = p(s,43,114) in let s = p(s,44,116) in let s = p(s,45,10) in
  run_case(s, 14, 46, 0);

fn t15(s:ints) -> ints =
  let s = p(s,0,59) in let s = p(s,1,32) in let s = p(s,2,108) in let s = p(s,3,101) in let s = p(s,4,97) in let s = p(s,5,100) in
  let s = p(s,6,105) in let s = p(s,7,110) in let s = p(s,8,103) in let s = p(s,9,32) in let s = p(s,10,115) in let s = p(s,11,101) in
  let s = p(s,12,109) in let s = p(s,13,105) in let s = p(s,14,32) in let s = p(s,15,99) in let s = p(s,16,111) in let s = p(s,17,109) in
  let s = p(s,18,109) in let s = p(s,19,101) in let s = p(s,20,110) in let s = p(s,21,116) in let s = p(s,22,10) in let s = p(s,23,91) in
  let s = p(s,24,114) in let s = p(s,25,97) in let s = p(s,26,100) in let s = p(s,27,97) in let s = p(s,28,114) in let s = p(s,29,93) in
  let s = p(s,30,10) in let s = p(s,31,99) in let s = p(s,32,97) in let s = p(s,33,116) in let s = p(s,34,101) in let s = p(s,35,103) in
  let s = p(s,36,111) in let s = p(s,37,114) in let s = p(s,38,121) in let s = p(s,39,32) in let s = p(s,40,61) in let s = p(s,41,32) in
  let s = p(s,42,99) in let s = p(s,43,117) in let s = p(s,44,115) in let s = p(s,45,116) in let s = p(s,46,111) in let s = p(s,47,109) in
  let s = p(s,48,10) in
  run_case(s, 15, 49, 0);

fn t16(s:ints) -> ints =
  let s = p(s,0,91) in let s = p(s,1,115) in let s = p(s,2,49) in let s = p(s,3,93) in let s = p(s,4,10) in let s = p(s,5,108) in
  let s = p(s,6,97) in let s = p(s,7,98) in let s = p(s,8,101) in let s = p(s,9,108) in let s = p(s,10,32) in let s = p(s,11,61) in
  let s = p(s,12,32) in let s = p(s,13,65) in let s = p(s,14,10) in let s = p(s,15,91) in let s = p(s,16,115) in let s = p(s,17,50) in
  let s = p(s,18,93) in let s = p(s,19,10) in let s = p(s,20,105) in let s = p(s,21,99) in let s = p(s,22,111) in let s = p(s,23,110) in
  let s = p(s,24,32) in let s = p(s,25,61) in let s = p(s,26,32) in let s = p(s,27,66) in let s = p(s,28,10) in
  run_case(s, 16, 29, 0);

fn t17(s:ints) -> ints =
  let s = p(s,0,91) in let s = p(s,1,115) in let s = p(s,2,49) in let s = p(s,3,93) in let s = p(s,4,10) in let s = p(s,5,100) in
  let s = p(s,6,105) in let s = p(s,7,115) in let s = p(s,8,97) in let s = p(s,9,98) in let s = p(s,10,108) in let s = p(s,11,101) in
  let s = p(s,12,100) in let s = p(s,13,32) in let s = p(s,14,61) in let s = p(s,15,32) in let s = p(s,16,48) in let s = p(s,17,10) in
  let s = p(s,18,35) in let s = p(s,19,32) in let s = p(s,20,105) in let s = p(s,21,110) in let s = p(s,22,108) in let s = p(s,23,105) in
  let s = p(s,24,110) in let s = p(s,25,101) in let s = p(s,26,10) in let s = p(s,27,59) in let s = p(s,28,32) in let s = p(s,29,99) in
  let s = p(s,30,111) in let s = p(s,31,109) in let s = p(s,32,109) in let s = p(s,33,101) in let s = p(s,34,110) in let s = p(s,35,116) in
  let s = p(s,36,10) in let s = p(s,37,118) in let s = p(s,38,101) in let s = p(s,39,114) in let s = p(s,40,115) in let s = p(s,41,105) in
  let s = p(s,42,111) in let s = p(s,43,110) in let s = p(s,44,32) in let s = p(s,45,61) in let s = p(s,46,32) in let s = p(s,47,50) in
  let s = p(s,48,46) in let s = p(s,49,48) in let s = p(s,50,10) in
  run_case(s, 17, 51, 0);

fn t18(s:ints) -> ints =
  let s = p(s,0,91) in let s = p(s,1,115) in let s = p(s,2,49) in let s = p(s,3,93) in let s = p(s,4,10) in let s = p(s,5,115) in
  let s = p(s,6,117) in let s = p(s,7,112) in let s = p(s,8,112) in let s = p(s,9,111) in let s = p(s,10,114) in let s = p(s,11,116) in
  let s = p(s,12,115) in let s = p(s,13,95) in let s = p(s,14,100) in let s = p(s,15,114) in let s = p(s,16,105) in let s = p(s,17,108) in
  let s = p(s,18,108) in let s = p(s,19,100) in let s = p(s,20,111) in let s = p(s,21,119) in let s = p(s,22,110) in let s = p(s,23,32) in
  let s = p(s,24,61) in let s = p(s,25,32) in let s = p(s,26,116) in let s = p(s,27,114) in let s = p(s,28,117) in let s = p(s,29,101) in
  let s = p(s,30,10) in let s = p(s,31,115) in let s = p(s,32,117) in let s = p(s,33,112) in let s = p(s,34,112) in let s = p(s,35,111) in
  let s = p(s,36,114) in let s = p(s,37,116) in let s = p(s,38,115) in let s = p(s,39,95) in let s = p(s,40,101) in let s = p(s,41,120) in
  let s = p(s,42,112) in let s = p(s,43,111) in let s = p(s,44,114) in let s = p(s,45,116) in let s = p(s,46,32) in let s = p(s,47,61) in
  let s = p(s,48,32) in let s = p(s,49,116) in let s = p(s,50,114) in let s = p(s,51,117) in let s = p(s,52,101) in let s = p(s,53,10) in
  run_case(s, 18, 54, 0);

fn t19(s:ints) -> ints =
  let s = p(s,0,91) in let s = p(s,1,115) in let s = p(s,2,49) in let s = p(s,3,93) in let s = p(s,4,10) in let s = p(s,5,97) in
  let s = p(s,6,108) in let s = p(s,7,108) in let s = p(s,8,111) in let s = p(s,9,119) in let s = p(s,10,95) in let s = p(s,11,117) in
  let s = p(s,12,115) in let s = p(s,13,101) in let s = p(s,14,114) in let s = p(s,15,95) in let s = p(s,16,115) in let s = p(s,17,101) in
  let s = p(s,18,108) in let s = p(s,19,101) in let s = p(s,20,99) in let s = p(s,21,116) in let s = p(s,22,105) in let s = p(s,23,111) in
  let s = p(s,24,110) in let s = p(s,25,32) in let s = p(s,26,61) in let s = p(s,27,32) in let s = p(s,28,102) in let s = p(s,29,97) in
  let s = p(s,30,108) in let s = p(s,31,115) in let s = p(s,32,101) in let s = p(s,33,10) in let s = p(s,34,115) in let s = p(s,35,101) in
  let s = p(s,36,97) in let s = p(s,37,114) in let s = p(s,38,99) in let s = p(s,39,104) in let s = p(s,40,95) in let s = p(s,41,102) in
  let s = p(s,42,114) in let s = p(s,43,97) in let s = p(s,44,103) in let s = p(s,45,109) in let s = p(s,46,101) in let s = p(s,47,110) in
  let s = p(s,48,116) in let s = p(s,49,32) in let s = p(s,50,61) in let s = p(s,51,32) in let s = p(s,52,124) in let s = p(s,53,32) in
  let s = p(s,54,116) in let s = p(s,55,105) in let s = p(s,56,109) in let s = p(s,57,101) in let s = p(s,58,99) in let s = p(s,59,104) in
  let s = p(s,60,97) in let s = p(s,61,114) in let s = p(s,62,116) in let s = p(s,63,10) in
  run_case(s, 19, 64, 0);

fn t20(s:ints) -> ints =
  let s = p(s,0,91) in let s = p(s,1,100) in let s = p(s,2,49) in let s = p(s,3,93) in let s = p(s,4,10) in let s = p(s,5,100) in
  let s = p(s,6,101) in let s = p(s,7,115) in let s = p(s,8,99) in let s = p(s,9,114) in let s = p(s,10,105) in let s = p(s,11,112) in
  let s = p(s,12,116) in let s = p(s,13,105) in let s = p(s,14,111) in let s = p(s,15,110) in let s = p(s,16,32) in let s = p(s,17,61) in
  let s = p(s,18,32) in let s = p(s,19,118) in let s = p(s,20,105) in let s = p(s,21,122) in let s = p(s,22,32) in let s = p(s,23,35) in
  let s = p(s,24,32) in let s = p(s,25,104) in let s = p(s,26,97) in let s = p(s,27,115) in let s = p(s,28,104) in let s = p(s,29,32) in
  let s = p(s,30,105) in let s = p(s,31,110) in let s = p(s,32,32) in let s = p(s,33,118) in let s = p(s,34,97) in let s = p(s,35,108) in
  let s = p(s,36,117) in let s = p(s,37,101) in let s = p(s,38,10) in
  run_case(s, 20, 39, 0);

fn t21(s:ints) -> ints =
  let s = p(s,0,108) in let s = p(s,1,97) in let s = p(s,2,98) in let s = p(s,3,101) in let s = p(s,4,108) in let s = p(s,5,61) in
  let s = p(s,6,97) in let s = p(s,7,10) in let s = p(s,8,100) in let s = p(s,9,101) in let s = p(s,10,115) in let s = p(s,11,99) in
  let s = p(s,12,114) in let s = p(s,13,105) in let s = p(s,14,112) in let s = p(s,15,116) in let s = p(s,16,105) in let s = p(s,17,111) in
  let s = p(s,18,110) in let s = p(s,19,61) in let s = p(s,20,98) in let s = p(s,21,10) in let s = p(s,22,100) in let s = p(s,23,101) in
  let s = p(s,24,102) in let s = p(s,25,97) in let s = p(s,26,117) in let s = p(s,27,108) in let s = p(s,28,116) in let s = p(s,29,95) in
  let s = p(s,30,104) in let s = p(s,31,101) in let s = p(s,32,105) in let s = p(s,33,103) in let s = p(s,34,104) in let s = p(s,35,116) in
  let s = p(s,36,61) in let s = p(s,37,50) in let s = p(s,38,10) in let s = p(s,39,97) in let s = p(s,40,108) in let s = p(s,41,108) in
  let s = p(s,42,111) in let s = p(s,43,119) in let s = p(s,44,95) in let s = p(s,45,117) in let s = p(s,46,115) in let s = p(s,47,101) in
  let s = p(s,48,114) in let s = p(s,49,95) in let s = p(s,50,115) in let s = p(s,51,101) in let s = p(s,52,108) in let s = p(s,53,101) in
  let s = p(s,54,99) in let s = p(s,55,116) in let s = p(s,56,105) in let s = p(s,57,111) in let s = p(s,58,110) in let s = p(s,59,61) in
  let s = p(s,60,49) in let s = p(s,61,10) in let s = p(s,62,100) in let s = p(s,63,105) in let s = p(s,64,115) in let s = p(s,65,97) in
  let s = p(s,66,98) in let s = p(s,67,108) in let s = p(s,68,101) in let s = p(s,69,100) in let s = p(s,70,61) in let s = p(s,71,48) in
  let s = p(s,72,10) in let s = p(s,73,115) in let s = p(s,74,101) in let s = p(s,75,97) in let s = p(s,76,114) in let s = p(s,77,99) in
  let s = p(s,78,104) in let s = p(s,79,95) in let s = p(s,80,102) in let s = p(s,81,114) in let s = p(s,82,97) in let s = p(s,83,103) in
  let s = p(s,84,109) in let s = p(s,85,101) in let s = p(s,86,110) in let s = p(s,87,116) in let s = p(s,88,61) in let s = p(s,89,115) in
  let s = p(s,90,10) in let s = p(s,91,115) in let s = p(s,92,117) in let s = p(s,93,112) in let s = p(s,94,112) in let s = p(s,95,111) in
  let s = p(s,96,114) in let s = p(s,97,116) in let s = p(s,98,115) in let s = p(s,99,95) in let s = p(s,100,116) in let s = p(s,101,114) in
  let s = p(s,102,101) in let s = p(s,103,108) in let s = p(s,104,108) in let s = p(s,105,105) in let s = p(s,106,115) in let s = p(s,107,61) in
  let s = p(s,108,49) in let s = p(s,109,10) in let s = p(s,110,115) in let s = p(s,111,117) in let s = p(s,112,112) in let s = p(s,113,112) in
  let s = p(s,114,111) in let s = p(s,115,114) in let s = p(s,116,116) in let s = p(s,117,115) in let s = p(s,118,95) in let s = p(s,119,100) in
  let s = p(s,120,114) in let s = p(s,121,105) in let s = p(s,122,108) in let s = p(s,123,108) in let s = p(s,124,100) in let s = p(s,125,111) in
  let s = p(s,126,119) in let s = p(s,127,110) in let s = p(s,128,61) in let s = p(s,129,49) in let s = p(s,130,10) in let s = p(s,131,115) in
  let s = p(s,132,117) in let s = p(s,133,112) in let s = p(s,134,112) in let s = p(s,135,111) in let s = p(s,136,114) in let s = p(s,137,116) in
  let s = p(s,138,115) in let s = p(s,139,95) in let s = p(s,140,101) in let s = p(s,141,120) in let s = p(s,142,112) in let s = p(s,143,111) in
  let s = p(s,144,114) in let s = p(s,145,116) in let s = p(s,146,61) in let s = p(s,147,48) in let s = p(s,148,10) in let s = p(s,149,105) in
  let s = p(s,150,99) in let s = p(s,151,111) in let s = p(s,152,110) in let s = p(s,153,61) in let s = p(s,154,105) in let s = p(s,155,10) in
  let s = p(s,156,118) in let s = p(s,157,101) in let s = p(s,158,114) in let s = p(s,159,115) in let s = p(s,160,105) in let s = p(s,161,111) in
  let s = p(s,162,110) in let s = p(s,163,61) in let s = p(s,164,49) in let s = p(s,165,10) in let s = p(s,166,99) in let s = p(s,167,97) in
  let s = p(s,168,116) in let s = p(s,169,101) in let s = p(s,170,103) in let s = p(s,171,111) in let s = p(s,172,114) in let s = p(s,173,121) in
  let s = p(s,174,61) in let s = p(s,175,99) in let s = p(s,176,10) in
  run_case(s, 21, 177, 0);

fn t22(s:ints) -> ints =
  let s = p(s,0,10) in let s = p(s,1,10) in let s = p(s,2,35) in let s = p(s,3,32) in let s = p(s,4,111) in let s = p(s,5,110) in
  let s = p(s,6,108) in let s = p(s,7,121) in let s = p(s,8,32) in let s = p(s,9,99) in let s = p(s,10,111) in let s = p(s,11,109) in
  let s = p(s,12,109) in let s = p(s,13,101) in let s = p(s,14,110) in let s = p(s,15,116) in let s = p(s,16,115) in let s = p(s,17,10) in
  let s = p(s,18,59) in let s = p(s,19,32) in let s = p(s,20,115) in let s = p(s,21,101) in let s = p(s,22,99) in let s = p(s,23,111) in
  let s = p(s,24,110) in let s = p(s,25,100) in let s = p(s,26,32) in let s = p(s,27,99) in let s = p(s,28,111) in let s = p(s,29,109) in
  let s = p(s,30,109) in let s = p(s,31,101) in let s = p(s,32,110) in let s = p(s,33,116) in let s = p(s,34,10) in
  run_case(s, 22, 35, 8);

fn t23(s:ints) -> ints =
  let s = p(s,0,99) in let s = p(s,1,97) in let s = p(s,2,116) in let s = p(s,3,101) in let s = p(s,4,103) in let s = p(s,5,111) in
  let s = p(s,6,114) in let s = p(s,7,121) in let s = p(s,8,32) in let s = p(s,9,32) in let s = p(s,10,32) in let s = p(s,11,61) in
  let s = p(s,12,32) in let s = p(s,13,109) in let s = p(s,14,97) in let s = p(s,15,112) in let s = p(s,16,115) in
  run_case(s, 23, 17, 0);

fn t24(s:ints) -> ints =
  let s = p(s,0,117) in let s = p(s,1,110) in let s = p(s,2,107) in let s = p(s,3,110) in let s = p(s,4,111) in let s = p(s,5,119) in
  let s = p(s,6,110) in let s = p(s,7,75) in let s = p(s,8,101) in let s = p(s,9,121) in let s = p(s,10,32) in let s = p(s,11,61) in
  let s = p(s,12,32) in let s = p(s,13,49) in let s = p(s,14,10) in
  run_case(s, 24, 15, 5);

fn t25(s:ints) -> ints =
  let s = p(s,0,76) in let s = p(s,1,65) in let s = p(s,2,66) in let s = p(s,3,69) in let s = p(s,4,76) in let s = p(s,5,32) in
  let s = p(s,6,61) in let s = p(s,7,32) in let s = p(s,8,97) in let s = p(s,9,10) in
  run_case(s, 25, 10, 5);

fn t26(s:ints) -> ints =
  let s = p(s,0,73) in let s = p(s,1,67) in let s = p(s,2,79) in let s = p(s,3,78) in let s = p(s,4,32) in let s = p(s,5,61) in
  let s = p(s,6,32) in let s = p(s,7,120) in let s = p(s,8,10) in
  run_case(s, 26, 9, 5);

fn t27(s:ints) -> ints =
  let s = p(s,0,108) in let s = p(s,1,97) in let s = p(s,2,98) in let s = p(s,3,101) in let s = p(s,4,108) in let s = p(s,5,115) in
  let s = p(s,6,32) in let s = p(s,7,61) in let s = p(s,8,32) in let s = p(s,9,97) in let s = p(s,10,10) in
  run_case(s, 27, 11, 5);

fn t28(s:ints) -> ints =
  let s = p(s,0,104) in let s = p(s,1,101) in let s = p(s,2,105) in let s = p(s,3,103) in let s = p(s,4,104) in let s = p(s,5,116) in
  let s = p(s,6,32) in let s = p(s,7,61) in let s = p(s,8,32) in let s = p(s,9,49) in let s = p(s,10,48) in let s = p(s,11,48) in
  let s = p(s,12,10) in
  run_case(s, 28, 13, 5);

fn t29(s:ints) -> ints =
  let s = p(s,0,108) in let s = p(s,1,97) in let s = p(s,2,98) in let s = p(s,3,101) in let s = p(s,4,108) in let s = p(s,5,32) in
  let s = p(s,6,61) in let s = p(s,7,32) in let s = p(s,8,97) in let s = p(s,9,10) in let s = p(s,10,108) in let s = p(s,11,97) in
  let s = p(s,12,98) in let s = p(s,13,101) in let s = p(s,14,108) in let s = p(s,15,32) in let s = p(s,16,61) in let s = p(s,17,32) in
  let s = p(s,18,98) in let s = p(s,19,10) in
  run_case(s, 29, 20, 6);

fn t30(s:ints) -> ints =
  let s = p(s,0,105) in let s = p(s,1,99) in let s = p(s,2,111) in let s = p(s,3,110) in let s = p(s,4,32) in let s = p(s,5,61) in
  let s = p(s,6,32) in let s = p(s,7,97) in let s = p(s,8,13) in let s = p(s,9,10) in let s = p(s,10,100) in let s = p(s,11,105) in
  let s = p(s,12,115) in let s = p(s,13,97) in let s = p(s,14,98) in let s = p(s,15,108) in let s = p(s,16,101) in let s = p(s,17,100) in
  let s = p(s,18,32) in let s = p(s,19,61) in let s = p(s,20,32) in let s = p(s,21,48) in let s = p(s,22,13) in let s = p(s,23,10) in
  let s = p(s,24,105) in let s = p(s,25,99) in let s = p(s,26,111) in let s = p(s,27,110) in let s = p(s,28,32) in let s = p(s,29,61) in
  let s = p(s,30,32) in let s = p(s,31,98) in let s = p(s,32,13) in let s = p(s,33,10) in
  run_case(s, 30, 34, 6);

fn t31(s:ints) -> ints =
  let s = p(s,0,118) in let s = p(s,1,101) in let s = p(s,2,114) in let s = p(s,3,115) in let s = p(s,4,105) in let s = p(s,5,111) in
  let s = p(s,6,110) in let s = p(s,7,32) in let s = p(s,8,61) in let s = p(s,9,32) in let s = p(s,10,49) in let s = p(s,11,10) in
  let s = p(s,12,118) in let s = p(s,13,101) in let s = p(s,14,114) in let s = p(s,15,115) in let s = p(s,16,105) in let s = p(s,17,111) in
  let s = p(s,18,110) in let s = p(s,19,32) in let s = p(s,20,61) in let s = p(s,21,32) in let s = p(s,22,50) in let s = p(s,23,10) in
  run_case(s, 31, 24, 6);

fn t32(s:ints) -> ints =
  let s = p(s,0,91) in let s = p(s,1,115) in let s = p(s,2,49) in let s = p(s,3,93) in let s = p(s,4,10) in let s = p(s,5,99) in
  let s = p(s,6,97) in let s = p(s,7,116) in let s = p(s,8,101) in let s = p(s,9,103) in let s = p(s,10,111) in let s = p(s,11,114) in
  let s = p(s,12,121) in let s = p(s,13,32) in let s = p(s,14,61) in let s = p(s,15,32) in let s = p(s,16,97) in let s = p(s,17,10) in
  let s = p(s,18,99) in let s = p(s,19,97) in let s = p(s,20,116) in let s = p(s,21,101) in let s = p(s,22,103) in let s = p(s,23,111) in
  let s = p(s,24,114) in let s = p(s,25,121) in let s = p(s,26,32) in let s = p(s,27,61) in let s = p(s,28,32) in let s = p(s,29,98) in
  let s = p(s,30,10) in
  run_case(s, 32, 31, 6);

fn t33(s:ints) -> ints =
  let s = p(s,0,108) in let s = p(s,1,97) in let s = p(s,2,98) in let s = p(s,3,101) in let s = p(s,4,108) in let s = p(s,5,9) in
  let s = p(s,6,61) in let s = p(s,7,32) in let s = p(s,8,97) in let s = p(s,9,10) in
  run_case(s, 33, 10, 2);

fn t34(s:ints) -> ints =
  let s = p(s,0,108) in let s = p(s,1,97) in let s = p(s,2,98) in let s = p(s,3,101) in let s = p(s,4,108) in let s = p(s,5,32) in
  let s = p(s,6,61) in let s = p(s,7,32) in let s = p(s,8,120) in let s = p(s,9,1) in let s = p(s,10,121) in let s = p(s,11,10) in
  run_case(s, 34, 12, 1);

fn t35(s:ints) -> ints =
  let s = p(s,0,108) in let s = p(s,1,97) in let s = p(s,2,98) in let s = p(s,3,101) in let s = p(s,4,108) in let s = p(s,5,32) in
  let s = p(s,6,61) in let s = p(s,7,32) in let s = p(s,8,120) in let s = p(s,9,127) in let s = p(s,10,121) in let s = p(s,11,10) in
  run_case(s, 35, 12, 1);

fn t36(s:ints) -> ints =
  let s = p(s,0,108) in let s = p(s,1,97) in let s = p(s,2,98) in let s = p(s,3,101) in let s = p(s,4,108) in let s = p(s,5,32) in
  let s = p(s,6,61) in let s = p(s,7,32) in let s = p(s,8,120) in let s = p(s,9,13) in let s = p(s,10,118) in let s = p(s,11,101) in
  let s = p(s,12,114) in let s = p(s,13,115) in let s = p(s,14,105) in let s = p(s,15,111) in let s = p(s,16,110) in let s = p(s,17,32) in
  let s = p(s,18,61) in let s = p(s,19,32) in let s = p(s,20,49) in let s = p(s,21,10) in
  run_case(s, 36, 22, 7);

fn t37(s:ints) -> ints =
  let s = p(s,0,118) in let s = p(s,1,101) in let s = p(s,2,114) in let s = p(s,3,115) in let s = p(s,4,105) in let s = p(s,5,111) in
  let s = p(s,6,110) in let s = p(s,7,32) in let s = p(s,8,61) in let s = p(s,9,32) in let s = p(s,10,49) in let s = p(s,11,13) in
  run_case(s, 37, 12, 7);

fn t38(s:ints) -> ints =
  let s = p(s,0,91) in let s = p(s,1,93) in let s = p(s,2,10) in
  run_case(s, 38, 3, 8);

fn t39(s:ints) -> ints =
  let s = p(s,0,91) in let s = p(s,1,117) in let s = p(s,2,110) in let s = p(s,3,99) in let s = p(s,4,108) in let s = p(s,5,111) in
  let s = p(s,6,115) in let s = p(s,7,101) in let s = p(s,8,100) in let s = p(s,9,10) in
  run_case(s, 39, 10, 4);

fn t40(s:ints) -> ints =
  let s = p(s,0,108) in let s = p(s,1,97) in let s = p(s,2,98) in let s = p(s,3,101) in let s = p(s,4,108) in let s = p(s,5,10) in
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
  let s = p(s,0,108) in let s = p(s,1,97) in let s = p(s,2,98) in let s = p(s,3,101) in let s = p(s,4,108) in let s = p(s,5,32) in
  let s = p(s,6,61) in let s = p(s,7,32) in let s = p(s,8,49) in let s = p(s,9,10) in let s = p(s,10,118) in let s = p(s,11,101) in
  let s = p(s,12,114) in let s = p(s,13,115) in let s = p(s,14,105) in let s = p(s,15,111) in let s = p(s,16,110) in let s = p(s,17,32) in
  let s = p(s,18,61) in let s = p(s,19,32) in let s = p(s,20,50) in let s = p(s,21,10) in let s = p(s,22,0) in let s = p(s,23,10) in
  run_case(s, 43, 24, 1);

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
  wr(s, 7, 1397773914);

fn main(s:ints) -> ints =
  finish_main(iterate(sum_pass_step, 44, wr(run_all_d(run_all_c(run_all_b(run_all_a(s)))), 1, 0), 0));
