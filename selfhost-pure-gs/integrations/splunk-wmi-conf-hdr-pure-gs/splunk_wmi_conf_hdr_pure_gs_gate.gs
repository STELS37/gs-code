// splunk_wmi_conf_hdr_pure_gs_gate.gs
// Pure-GS zero-libc ELF64 validator for Splunk wmi.conf headers.
// Allowlisted keys (12):
//   1  interval             (bit 1)
//   2  server               (bit 2)
//   3  wql                  (bit 4)
//   4  index                (bit 8)
//   5  sourcetype           (bit 16)
//   6  disabled             (bit 32)
//   7  current_only         (bit 64)
//   8  event_types          (bit 128)
//   9  checkpoint_dir       (bit 256)
//  10  batch_size           (bit 512)
//  11  namespace            (bit 1024)
//  12  host                 (bit 2048)
// Magic header: 0x5350574D ("SPWM" = 1397774157)

fn rd(s:ints, i:int) -> int = ints_get(s, i, 0);
fn wr(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn is_key_char(c:int) -> int =
  ((c >= 97) && (c <= 122)) ? 1 :
  ((c >= 65) && (c <= 90)) ? 1 :
  ((c >= 48) && (c <= 57)) ? 1 :
  (c == 95) ? 1 : (c == 45) ? 1 : (c == 46) ? 1 : 0;

fn kb(s:ints, j:int) -> int = rd(s, 216 + j);

fn is_k1(s:ints, l:int) -> int =
  (l != 8) ? 0 : ((kb(s,0)==105)&&(kb(s,1)==110)&&(kb(s,2)==116)&&(kb(s,3)==101)&&(kb(s,4)==114)&&(kb(s,5)==118)&&(kb(s,6)==97)&&(kb(s,7)==108)) ? 1 : 0;

fn is_k2(s:ints, l:int) -> int =
  (l != 6) ? 0 : ((kb(s,0)==115)&&(kb(s,1)==101)&&(kb(s,2)==114)&&(kb(s,3)==118)&&(kb(s,4)==101)&&(kb(s,5)==114)) ? 1 : 0;

fn is_k3(s:ints, l:int) -> int =
  (l != 3) ? 0 : ((kb(s,0)==119)&&(kb(s,1)==113)&&(kb(s,2)==108)) ? 1 : 0;

fn is_k4(s:ints, l:int) -> int =
  (l != 5) ? 0 : ((kb(s,0)==105)&&(kb(s,1)==110)&&(kb(s,2)==100)&&(kb(s,3)==101)&&(kb(s,4)==120)) ? 1 : 0;

fn is_k5(s:ints, l:int) -> int =
  (l != 10) ? 0 : ((kb(s,0)==115)&&(kb(s,1)==111)&&(kb(s,2)==117)&&(kb(s,3)==114)&&(kb(s,4)==99)&&(kb(s,5)==101)&&(kb(s,6)==116)&&(kb(s,7)==121)&&(kb(s,8)==112)&&(kb(s,9)==101)) ? 1 : 0;

fn is_k6(s:ints, l:int) -> int =
  (l != 8) ? 0 : ((kb(s,0)==100)&&(kb(s,1)==105)&&(kb(s,2)==115)&&(kb(s,3)==97)&&(kb(s,4)==98)&&(kb(s,5)==108)&&(kb(s,6)==101)&&(kb(s,7)==100)) ? 1 : 0;

fn is_k7(s:ints, l:int) -> int =
  (l != 12) ? 0 : ((kb(s,0)==99)&&(kb(s,1)==117)&&(kb(s,2)==114)&&(kb(s,3)==114)&&(kb(s,4)==101)&&(kb(s,5)==110)&&(kb(s,6)==116)&&(kb(s,7)==95)&&(kb(s,8)==111)&&(kb(s,9)==110)&&(kb(s,10)==108)&&(kb(s,11)==121)) ? 1 : 0;

fn is_k8(s:ints, l:int) -> int =
  (l != 11) ? 0 : ((kb(s,0)==101)&&(kb(s,1)==118)&&(kb(s,2)==101)&&(kb(s,3)==110)&&(kb(s,4)==116)&&(kb(s,5)==95)&&(kb(s,6)==116)&&(kb(s,7)==121)&&(kb(s,8)==112)&&(kb(s,9)==101)&&(kb(s,10)==115)) ? 1 : 0;

fn is_k9(s:ints, l:int) -> int =
  (l != 14) ? 0 : ((kb(s,0)==99)&&(kb(s,1)==104)&&(kb(s,2)==101)&&(kb(s,3)==99)&&(kb(s,4)==107)&&(kb(s,5)==112)&&(kb(s,6)==111)&&(kb(s,7)==105)&&(kb(s,8)==110)&&(kb(s,9)==116)&&(kb(s,10)==95)&&(kb(s,11)==100)&&(kb(s,12)==105)&&(kb(s,13)==114)) ? 1 : 0;

fn is_k10(s:ints, l:int) -> int =
  (l != 10) ? 0 : ((kb(s,0)==98)&&(kb(s,1)==97)&&(kb(s,2)==116)&&(kb(s,3)==99)&&(kb(s,4)==104)&&(kb(s,5)==95)&&(kb(s,6)==115)&&(kb(s,7)==105)&&(kb(s,8)==122)&&(kb(s,9)==101)) ? 1 : 0;

fn is_k11(s:ints, l:int) -> int =
  (l != 9) ? 0 : ((kb(s,0)==110)&&(kb(s,1)==97)&&(kb(s,2)==109)&&(kb(s,3)==101)&&(kb(s,4)==115)&&(kb(s,5)==112)&&(kb(s,6)==97)&&(kb(s,7)==99)&&(kb(s,8)==101)) ? 1 : 0;

fn is_k12(s:ints, l:int) -> int =
  (l != 4) ? 0 : ((kb(s,0)==104)&&(kb(s,1)==111)&&(kb(s,2)==115)&&(kb(s,3)==116)) ? 1 : 0;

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
  let s = p(s,0,105) in let s = p(s,1,110) in let s = p(s,2,116) in let s = p(s,3,101) in let s = p(s,4,114) in let s = p(s,5,118) in
  let s = p(s,6,97) in let s = p(s,7,108) in let s = p(s,8,32) in let s = p(s,9,61) in let s = p(s,10,32) in let s = p(s,11,49) in
  let s = p(s,12,48) in let s = p(s,13,10) in
  run_case(s, 0, 14, 0);

fn t1(s:ints) -> ints =
  let s = p(s,0,115) in let s = p(s,1,101) in let s = p(s,2,114) in let s = p(s,3,118) in let s = p(s,4,101) in let s = p(s,5,114) in
  let s = p(s,6,32) in let s = p(s,7,61) in let s = p(s,8,32) in let s = p(s,9,119) in let s = p(s,10,105) in let s = p(s,11,110) in
  let s = p(s,12,45) in let s = p(s,13,100) in let s = p(s,14,99) in let s = p(s,15,48) in let s = p(s,16,49) in let s = p(s,17,46) in
  let s = p(s,18,99) in let s = p(s,19,111) in let s = p(s,20,114) in let s = p(s,21,112) in let s = p(s,22,46) in let s = p(s,23,108) in
  let s = p(s,24,111) in let s = p(s,25,99) in let s = p(s,26,97) in let s = p(s,27,108) in let s = p(s,28,10) in
  run_case(s, 1, 29, 0);

fn t2(s:ints) -> ints =
  let s = p(s,0,119) in let s = p(s,1,113) in let s = p(s,2,108) in let s = p(s,3,32) in let s = p(s,4,61) in let s = p(s,5,32) in
  let s = p(s,6,83) in let s = p(s,7,69) in let s = p(s,8,76) in let s = p(s,9,69) in let s = p(s,10,67) in let s = p(s,11,84) in
  let s = p(s,12,32) in let s = p(s,13,42) in let s = p(s,14,32) in let s = p(s,15,70) in let s = p(s,16,82) in let s = p(s,17,79) in
  let s = p(s,18,77) in let s = p(s,19,32) in let s = p(s,20,87) in let s = p(s,21,105) in let s = p(s,22,110) in let s = p(s,23,51) in
  let s = p(s,24,50) in let s = p(s,25,95) in let s = p(s,26,76) in let s = p(s,27,111) in let s = p(s,28,103) in let s = p(s,29,105) in
  let s = p(s,30,99) in let s = p(s,31,97) in let s = p(s,32,108) in let s = p(s,33,68) in let s = p(s,34,105) in let s = p(s,35,115) in
  let s = p(s,36,107) in let s = p(s,37,10) in
  run_case(s, 2, 38, 0);

fn t3(s:ints) -> ints =
  let s = p(s,0,105) in let s = p(s,1,110) in let s = p(s,2,100) in let s = p(s,3,101) in let s = p(s,4,120) in let s = p(s,5,32) in
  let s = p(s,6,61) in let s = p(s,7,32) in let s = p(s,8,119) in let s = p(s,9,105) in let s = p(s,10,110) in let s = p(s,11,101) in
  let s = p(s,12,118) in let s = p(s,13,101) in let s = p(s,14,110) in let s = p(s,15,116) in let s = p(s,16,108) in let s = p(s,17,111) in
  let s = p(s,18,103) in let s = p(s,19,10) in
  run_case(s, 3, 20, 0);

fn t4(s:ints) -> ints =
  let s = p(s,0,115) in let s = p(s,1,111) in let s = p(s,2,117) in let s = p(s,3,114) in let s = p(s,4,99) in let s = p(s,5,101) in
  let s = p(s,6,116) in let s = p(s,7,121) in let s = p(s,8,112) in let s = p(s,9,101) in let s = p(s,10,32) in let s = p(s,11,61) in
  let s = p(s,12,32) in let s = p(s,13,87) in let s = p(s,14,105) in let s = p(s,15,110) in let s = p(s,16,69) in let s = p(s,17,118) in
  let s = p(s,18,101) in let s = p(s,19,110) in let s = p(s,20,116) in let s = p(s,21,76) in let s = p(s,22,111) in let s = p(s,23,103) in
  let s = p(s,24,58) in let s = p(s,25,83) in let s = p(s,26,101) in let s = p(s,27,99) in let s = p(s,28,117) in let s = p(s,29,114) in
  let s = p(s,30,105) in let s = p(s,31,116) in let s = p(s,32,121) in let s = p(s,33,10) in
  run_case(s, 4, 34, 0);

fn t5(s:ints) -> ints =
  let s = p(s,0,100) in let s = p(s,1,105) in let s = p(s,2,115) in let s = p(s,3,97) in let s = p(s,4,98) in let s = p(s,5,108) in
  let s = p(s,6,101) in let s = p(s,7,100) in let s = p(s,8,32) in let s = p(s,9,61) in let s = p(s,10,32) in let s = p(s,11,48) in
  let s = p(s,12,10) in
  run_case(s, 5, 13, 0);

fn t6(s:ints) -> ints =
  let s = p(s,0,99) in let s = p(s,1,117) in let s = p(s,2,114) in let s = p(s,3,114) in let s = p(s,4,101) in let s = p(s,5,110) in
  let s = p(s,6,116) in let s = p(s,7,95) in let s = p(s,8,111) in let s = p(s,9,110) in let s = p(s,10,108) in let s = p(s,11,121) in
  let s = p(s,12,32) in let s = p(s,13,61) in let s = p(s,14,32) in let s = p(s,15,49) in let s = p(s,16,10) in
  run_case(s, 6, 17, 0);

fn t7(s:ints) -> ints =
  let s = p(s,0,101) in let s = p(s,1,118) in let s = p(s,2,101) in let s = p(s,3,110) in let s = p(s,4,116) in let s = p(s,5,95) in
  let s = p(s,6,116) in let s = p(s,7,121) in let s = p(s,8,112) in let s = p(s,9,101) in let s = p(s,10,115) in let s = p(s,11,32) in
  let s = p(s,12,61) in let s = p(s,13,32) in let s = p(s,14,49) in let s = p(s,15,44) in let s = p(s,16,50) in let s = p(s,17,44) in
  let s = p(s,18,51) in let s = p(s,19,10) in
  run_case(s, 7, 20, 0);

fn t8(s:ints) -> ints =
  let s = p(s,0,99) in let s = p(s,1,104) in let s = p(s,2,101) in let s = p(s,3,99) in let s = p(s,4,107) in let s = p(s,5,112) in
  let s = p(s,6,111) in let s = p(s,7,105) in let s = p(s,8,110) in let s = p(s,9,116) in let s = p(s,10,95) in let s = p(s,11,100) in
  let s = p(s,12,105) in let s = p(s,13,114) in let s = p(s,14,32) in let s = p(s,15,61) in let s = p(s,16,32) in let s = p(s,17,67) in
  let s = p(s,18,58) in let s = p(s,19,92) in let s = p(s,20,83) in let s = p(s,21,112) in let s = p(s,22,108) in let s = p(s,23,117) in
  let s = p(s,24,110) in let s = p(s,25,107) in let s = p(s,26,92) in let s = p(s,27,118) in let s = p(s,28,97) in let s = p(s,29,114) in
  let s = p(s,30,92) in let s = p(s,31,108) in let s = p(s,32,105) in let s = p(s,33,98) in let s = p(s,34,92) in let s = p(s,35,119) in
  let s = p(s,36,109) in let s = p(s,37,105) in let s = p(s,38,10) in
  run_case(s, 8, 39, 0);

fn t9(s:ints) -> ints =
  let s = p(s,0,98) in let s = p(s,1,97) in let s = p(s,2,116) in let s = p(s,3,99) in let s = p(s,4,104) in let s = p(s,5,95) in
  let s = p(s,6,115) in let s = p(s,7,105) in let s = p(s,8,122) in let s = p(s,9,101) in let s = p(s,10,32) in let s = p(s,11,61) in
  let s = p(s,12,32) in let s = p(s,13,49) in let s = p(s,14,48) in let s = p(s,15,48) in let s = p(s,16,10) in
  run_case(s, 9, 17, 0);

fn t10(s:ints) -> ints =
  let s = p(s,0,110) in let s = p(s,1,97) in let s = p(s,2,109) in let s = p(s,3,101) in let s = p(s,4,115) in let s = p(s,5,112) in
  let s = p(s,6,97) in let s = p(s,7,99) in let s = p(s,8,101) in let s = p(s,9,32) in let s = p(s,10,61) in let s = p(s,11,32) in
  let s = p(s,12,114) in let s = p(s,13,111) in let s = p(s,14,111) in let s = p(s,15,116) in let s = p(s,16,92) in let s = p(s,17,99) in
  let s = p(s,18,105) in let s = p(s,19,109) in let s = p(s,20,118) in let s = p(s,21,50) in let s = p(s,22,10) in
  run_case(s, 10, 23, 0);

fn t11(s:ints) -> ints =
  let s = p(s,0,104) in let s = p(s,1,111) in let s = p(s,2,115) in let s = p(s,3,116) in let s = p(s,4,32) in let s = p(s,5,61) in
  let s = p(s,6,32) in let s = p(s,7,119) in let s = p(s,8,105) in let s = p(s,9,110) in let s = p(s,10,45) in let s = p(s,11,97) in
  let s = p(s,12,112) in let s = p(s,13,112) in let s = p(s,14,48) in let s = p(s,15,49) in let s = p(s,16,10) in
  run_case(s, 11, 17, 0);

fn t12(s:ints) -> ints =
  let s = p(s,0,91) in let s = p(s,1,87) in let s = p(s,2,77) in let s = p(s,3,73) in let s = p(s,4,58) in let s = p(s,5,76) in
  let s = p(s,6,111) in let s = p(s,7,99) in let s = p(s,8,97) in let s = p(s,9,108) in let s = p(s,10,65) in let s = p(s,11,112) in
  let s = p(s,12,112) in let s = p(s,13,108) in let s = p(s,14,105) in let s = p(s,15,99) in let s = p(s,16,97) in let s = p(s,17,116) in
  let s = p(s,18,105) in let s = p(s,19,111) in let s = p(s,20,110) in let s = p(s,21,93) in let s = p(s,22,10) in let s = p(s,23,105) in
  let s = p(s,24,110) in let s = p(s,25,116) in let s = p(s,26,101) in let s = p(s,27,114) in let s = p(s,28,118) in let s = p(s,29,97) in
  let s = p(s,30,108) in let s = p(s,31,32) in let s = p(s,32,61) in let s = p(s,33,32) in let s = p(s,34,49) in let s = p(s,35,53) in
  let s = p(s,36,10) in
  run_case(s, 12, 37, 0);

fn t13(s:ints) -> ints =
  let s = p(s,0,91) in let s = p(s,1,87) in let s = p(s,2,77) in let s = p(s,3,73) in let s = p(s,4,58) in let s = p(s,5,76) in
  let s = p(s,6,111) in let s = p(s,7,99) in let s = p(s,8,97) in let s = p(s,9,108) in let s = p(s,10,83) in let s = p(s,11,101) in
  let s = p(s,12,99) in let s = p(s,13,117) in let s = p(s,14,114) in let s = p(s,15,105) in let s = p(s,16,116) in let s = p(s,17,121) in
  let s = p(s,18,93) in let s = p(s,19,10) in let s = p(s,20,99) in let s = p(s,21,117) in let s = p(s,22,114) in let s = p(s,23,114) in
  let s = p(s,24,101) in let s = p(s,25,110) in let s = p(s,26,116) in let s = p(s,27,95) in let s = p(s,28,111) in let s = p(s,29,110) in
  let s = p(s,30,108) in let s = p(s,31,121) in let s = p(s,32,32) in let s = p(s,33,61) in let s = p(s,34,32) in let s = p(s,35,49) in
  let s = p(s,36,10) in
  run_case(s, 13, 37, 0);

fn t14(s:ints) -> ints =
  let s = p(s,0,91) in let s = p(s,1,87) in let s = p(s,2,77) in let s = p(s,3,73) in let s = p(s,4,58) in let s = p(s,5,70) in
  let s = p(s,6,114) in let s = p(s,7,101) in let s = p(s,8,101) in let s = p(s,9,68) in let s = p(s,10,105) in let s = p(s,11,115) in
  let s = p(s,12,107) in let s = p(s,13,83) in let s = p(s,14,112) in let s = p(s,15,97) in let s = p(s,16,99) in let s = p(s,17,101) in
  let s = p(s,18,93) in let s = p(s,19,10) in let s = p(s,20,115) in let s = p(s,21,101) in let s = p(s,22,114) in let s = p(s,23,118) in
  let s = p(s,24,101) in let s = p(s,25,114) in let s = p(s,26,32) in let s = p(s,27,61) in let s = p(s,28,32) in let s = p(s,29,108) in
  let s = p(s,30,111) in let s = p(s,31,99) in let s = p(s,32,97) in let s = p(s,33,108) in let s = p(s,34,104) in let s = p(s,35,111) in
  let s = p(s,36,115) in let s = p(s,37,116) in let s = p(s,38,10) in let s = p(s,39,100) in let s = p(s,40,105) in let s = p(s,41,115) in
  let s = p(s,42,97) in let s = p(s,43,98) in let s = p(s,44,108) in let s = p(s,45,101) in let s = p(s,46,100) in let s = p(s,47,32) in
  let s = p(s,48,61) in let s = p(s,49,32) in let s = p(s,50,48) in let s = p(s,51,10) in
  run_case(s, 14, 52, 0);

fn t15(s:ints) -> ints =
  let s = p(s,0,91) in let s = p(s,1,87) in let s = p(s,2,77) in let s = p(s,3,73) in let s = p(s,4,58) in let s = p(s,5,67) in
  let s = p(s,6,80) in let s = p(s,7,85) in let s = p(s,8,84) in let s = p(s,9,105) in let s = p(s,10,109) in let s = p(s,11,101) in
  let s = p(s,12,93) in let s = p(s,13,10) in let s = p(s,14,105) in let s = p(s,15,110) in let s = p(s,16,100) in let s = p(s,17,101) in
  let s = p(s,18,120) in let s = p(s,19,32) in let s = p(s,20,61) in let s = p(s,21,32) in let s = p(s,22,112) in let s = p(s,23,101) in
  let s = p(s,24,114) in let s = p(s,25,102) in let s = p(s,26,10) in let s = p(s,27,98) in let s = p(s,28,97) in let s = p(s,29,116) in
  let s = p(s,30,99) in let s = p(s,31,104) in let s = p(s,32,95) in let s = p(s,33,115) in let s = p(s,34,105) in let s = p(s,35,122) in
  let s = p(s,36,101) in let s = p(s,37,32) in let s = p(s,38,61) in let s = p(s,39,32) in let s = p(s,40,53) in let s = p(s,41,48) in
  let s = p(s,42,10) in
  run_case(s, 15, 43, 0);

fn t16(s:ints) -> ints =
  let s = p(s,0,35) in let s = p(s,1,32) in let s = p(s,2,119) in let s = p(s,3,109) in let s = p(s,4,105) in let s = p(s,5,46) in
  let s = p(s,6,99) in let s = p(s,7,111) in let s = p(s,8,110) in let s = p(s,9,102) in let s = p(s,10,10) in let s = p(s,11,105) in
  let s = p(s,12,110) in let s = p(s,13,116) in let s = p(s,14,101) in let s = p(s,15,114) in let s = p(s,16,118) in let s = p(s,17,97) in
  let s = p(s,18,108) in let s = p(s,19,32) in let s = p(s,20,61) in let s = p(s,21,32) in let s = p(s,22,51) in let s = p(s,23,48) in
  let s = p(s,24,10) in
  run_case(s, 16, 25, 0);

fn t17(s:ints) -> ints =
  let s = p(s,0,59) in let s = p(s,1,32) in let s = p(s,2,115) in let s = p(s,3,101) in let s = p(s,4,109) in let s = p(s,5,105) in
  let s = p(s,6,99) in let s = p(s,7,111) in let s = p(s,8,108) in let s = p(s,9,111) in let s = p(s,10,110) in let s = p(s,11,32) in
  let s = p(s,12,99) in let s = p(s,13,111) in let s = p(s,14,109) in let s = p(s,15,109) in let s = p(s,16,101) in let s = p(s,17,110) in
  let s = p(s,18,116) in let s = p(s,19,10) in let s = p(s,20,104) in let s = p(s,21,111) in let s = p(s,22,115) in let s = p(s,23,116) in
  let s = p(s,24,32) in let s = p(s,25,61) in let s = p(s,26,32) in let s = p(s,27,110) in let s = p(s,28,111) in let s = p(s,29,100) in
  let s = p(s,30,101) in let s = p(s,31,49) in let s = p(s,32,10) in
  run_case(s, 17, 33, 0);

fn t18(s:ints) -> ints =
  let s = p(s,0,10) in let s = p(s,1,35) in let s = p(s,2,32) in let s = p(s,3,99) in let s = p(s,4,49) in let s = p(s,5,10) in
  let s = p(s,6,59) in let s = p(s,7,32) in let s = p(s,8,99) in let s = p(s,9,50) in let s = p(s,10,10) in let s = p(s,11,91) in
  let s = p(s,12,87) in let s = p(s,13,77) in let s = p(s,14,73) in let s = p(s,15,58) in let s = p(s,16,83) in let s = p(s,17,121) in
  let s = p(s,18,115) in let s = p(s,19,93) in let s = p(s,20,10) in let s = p(s,21,110) in let s = p(s,22,97) in let s = p(s,23,109) in
  let s = p(s,24,101) in let s = p(s,25,115) in let s = p(s,26,112) in let s = p(s,27,97) in let s = p(s,28,99) in let s = p(s,29,101) in
  let s = p(s,30,32) in let s = p(s,31,61) in let s = p(s,32,32) in let s = p(s,33,114) in let s = p(s,34,111) in let s = p(s,35,111) in
  let s = p(s,36,116) in let s = p(s,37,92) in let s = p(s,38,100) in let s = p(s,39,101) in let s = p(s,40,102) in let s = p(s,41,97) in
  let s = p(s,42,117) in let s = p(s,43,108) in let s = p(s,44,116) in let s = p(s,45,10) in
  run_case(s, 18, 46, 0);

fn t19(s:ints) -> ints =
  let s = p(s,0,91) in let s = p(s,1,87) in let s = p(s,2,77) in let s = p(s,3,73) in let s = p(s,4,58) in let s = p(s,5,87) in
  let s = p(s,6,105) in let s = p(s,7,110) in let s = p(s,8,93) in let s = p(s,9,13) in let s = p(s,10,10) in let s = p(s,11,105) in
  let s = p(s,12,110) in let s = p(s,13,116) in let s = p(s,14,101) in let s = p(s,15,114) in let s = p(s,16,118) in let s = p(s,17,97) in
  let s = p(s,18,108) in let s = p(s,19,32) in let s = p(s,20,61) in let s = p(s,21,32) in let s = p(s,22,53) in let s = p(s,23,13) in
  let s = p(s,24,10) in let s = p(s,25,100) in let s = p(s,26,105) in let s = p(s,27,115) in let s = p(s,28,97) in let s = p(s,29,98) in
  let s = p(s,30,108) in let s = p(s,31,101) in let s = p(s,32,100) in let s = p(s,33,32) in let s = p(s,34,61) in let s = p(s,35,32) in
  let s = p(s,36,48) in let s = p(s,37,13) in let s = p(s,38,10) in
  run_case(s, 19, 39, 0);

fn t20(s:ints) -> ints =
  let s = p(s,0,115) in let s = p(s,1,101) in let s = p(s,2,114) in let s = p(s,3,118) in let s = p(s,4,101) in let s = p(s,5,114) in
  let s = p(s,6,32) in let s = p(s,7,61) in let s = p(s,8,32) in let s = p(s,9,115) in let s = p(s,10,49) in let s = p(s,11,13) in
  let s = p(s,12,10) in let s = p(s,13,98) in let s = p(s,14,97) in let s = p(s,15,116) in let s = p(s,16,99) in let s = p(s,17,104) in
  let s = p(s,18,95) in let s = p(s,19,115) in let s = p(s,20,105) in let s = p(s,21,122) in let s = p(s,22,101) in let s = p(s,23,32) in
  let s = p(s,24,61) in let s = p(s,25,32) in let s = p(s,26,50) in let s = p(s,27,48) in let s = p(s,28,48) in let s = p(s,29,13) in
  let s = p(s,30,10) in
  run_case(s, 20, 31, 0);

fn t21(s:ints) -> ints =
  let s = p(s,0,105) in let s = p(s,1,110) in let s = p(s,2,116) in let s = p(s,3,101) in let s = p(s,4,114) in let s = p(s,5,118) in
  let s = p(s,6,97) in let s = p(s,7,108) in let s = p(s,8,32) in let s = p(s,9,61) in let s = p(s,10,32) in let s = p(s,11,49) in
  let s = p(s,12,48) in let s = p(s,13,10) in let s = p(s,14,115) in let s = p(s,15,101) in let s = p(s,16,114) in let s = p(s,17,118) in
  let s = p(s,18,101) in let s = p(s,19,114) in let s = p(s,20,32) in let s = p(s,21,61) in let s = p(s,22,32) in let s = p(s,23,100) in
  let s = p(s,24,99) in let s = p(s,25,49) in let s = p(s,26,10) in let s = p(s,27,119) in let s = p(s,28,113) in let s = p(s,29,108) in
  let s = p(s,30,32) in let s = p(s,31,61) in let s = p(s,32,32) in let s = p(s,33,83) in let s = p(s,34,69) in let s = p(s,35,76) in
  let s = p(s,36,69) in let s = p(s,37,67) in let s = p(s,38,84) in let s = p(s,39,32) in let s = p(s,40,78) in let s = p(s,41,97) in
  let s = p(s,42,109) in let s = p(s,43,101) in let s = p(s,44,32) in let s = p(s,45,70) in let s = p(s,46,82) in let s = p(s,47,79) in
  let s = p(s,48,77) in let s = p(s,49,32) in let s = p(s,50,87) in let s = p(s,51,105) in let s = p(s,52,110) in let s = p(s,53,51) in
  let s = p(s,54,50) in let s = p(s,55,95) in let s = p(s,56,83) in let s = p(s,57,101) in let s = p(s,58,114) in let s = p(s,59,118) in
  let s = p(s,60,105) in let s = p(s,61,99) in let s = p(s,62,101) in let s = p(s,63,10) in let s = p(s,64,105) in let s = p(s,65,110) in
  let s = p(s,66,100) in let s = p(s,67,101) in let s = p(s,68,120) in let s = p(s,69,32) in let s = p(s,70,61) in let s = p(s,71,32) in
  let s = p(s,72,109) in let s = p(s,73,97) in let s = p(s,74,105) in let s = p(s,75,110) in let s = p(s,76,10) in let s = p(s,77,115) in
  let s = p(s,78,111) in let s = p(s,79,117) in let s = p(s,80,114) in let s = p(s,81,99) in let s = p(s,82,101) in let s = p(s,83,116) in
  let s = p(s,84,121) in let s = p(s,85,112) in let s = p(s,86,101) in let s = p(s,87,32) in let s = p(s,88,61) in let s = p(s,89,32) in
  let s = p(s,90,119) in let s = p(s,91,109) in let s = p(s,92,105) in let s = p(s,93,10) in let s = p(s,94,100) in let s = p(s,95,105) in
  let s = p(s,96,115) in let s = p(s,97,97) in let s = p(s,98,98) in let s = p(s,99,108) in let s = p(s,100,101) in let s = p(s,101,100) in
  let s = p(s,102,32) in let s = p(s,103,61) in let s = p(s,104,32) in let s = p(s,105,48) in let s = p(s,106,10) in
  run_case(s, 21, 107, 0);

fn t22(s:ints) -> ints =
  let s = p(s,0,99) in let s = p(s,1,117) in let s = p(s,2,114) in let s = p(s,3,114) in let s = p(s,4,101) in let s = p(s,5,110) in
  let s = p(s,6,116) in let s = p(s,7,95) in let s = p(s,8,111) in let s = p(s,9,110) in let s = p(s,10,108) in let s = p(s,11,121) in
  let s = p(s,12,32) in let s = p(s,13,61) in let s = p(s,14,32) in let s = p(s,15,49) in let s = p(s,16,10) in let s = p(s,17,101) in
  let s = p(s,18,118) in let s = p(s,19,101) in let s = p(s,20,110) in let s = p(s,21,116) in let s = p(s,22,95) in let s = p(s,23,116) in
  let s = p(s,24,121) in let s = p(s,25,112) in let s = p(s,26,101) in let s = p(s,27,115) in let s = p(s,28,32) in let s = p(s,29,61) in
  let s = p(s,30,32) in let s = p(s,31,49) in let s = p(s,32,10) in let s = p(s,33,99) in let s = p(s,34,104) in let s = p(s,35,101) in
  let s = p(s,36,99) in let s = p(s,37,107) in let s = p(s,38,112) in let s = p(s,39,111) in let s = p(s,40,105) in let s = p(s,41,110) in
  let s = p(s,42,116) in let s = p(s,43,95) in let s = p(s,44,100) in let s = p(s,45,105) in let s = p(s,46,114) in let s = p(s,47,32) in
  let s = p(s,48,61) in let s = p(s,49,32) in let s = p(s,50,47) in let s = p(s,51,118) in let s = p(s,52,97) in let s = p(s,53,114) in
  let s = p(s,54,47) in let s = p(s,55,119) in let s = p(s,56,109) in let s = p(s,57,105) in let s = p(s,58,10) in let s = p(s,59,98) in
  let s = p(s,60,97) in let s = p(s,61,116) in let s = p(s,62,99) in let s = p(s,63,104) in let s = p(s,64,95) in let s = p(s,65,115) in
  let s = p(s,66,105) in let s = p(s,67,122) in let s = p(s,68,101) in let s = p(s,69,32) in let s = p(s,70,61) in let s = p(s,71,32) in
  let s = p(s,72,50) in let s = p(s,73,53) in let s = p(s,74,10) in let s = p(s,75,110) in let s = p(s,76,97) in let s = p(s,77,109) in
  let s = p(s,78,101) in let s = p(s,79,115) in let s = p(s,80,112) in let s = p(s,81,97) in let s = p(s,82,99) in let s = p(s,83,101) in
  let s = p(s,84,32) in let s = p(s,85,61) in let s = p(s,86,32) in let s = p(s,87,114) in let s = p(s,88,111) in let s = p(s,89,111) in
  let s = p(s,90,116) in let s = p(s,91,92) in let s = p(s,92,99) in let s = p(s,93,105) in let s = p(s,94,109) in let s = p(s,95,118) in
  let s = p(s,96,50) in let s = p(s,97,10) in let s = p(s,98,104) in let s = p(s,99,111) in let s = p(s,100,115) in let s = p(s,101,116) in
  let s = p(s,102,32) in let s = p(s,103,61) in let s = p(s,104,32) in let s = p(s,105,104) in let s = p(s,106,49) in let s = p(s,107,10) in
  run_case(s, 22, 108, 0);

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
  let s = p(s,0,105) in let s = p(s,1,110) in let s = p(s,2,116) in let s = p(s,3,101) in let s = p(s,4,114) in let s = p(s,5,118) in
  let s = p(s,6,97) in let s = p(s,7,108) in let s = p(s,8,115) in let s = p(s,9,32) in let s = p(s,10,61) in let s = p(s,11,32) in
  let s = p(s,12,49) in let s = p(s,13,48) in let s = p(s,14,10) in
  run_case(s, 25, 15, 5);

fn t26(s:ints) -> ints =
  let s = p(s,0,87) in let s = p(s,1,81) in let s = p(s,2,76) in let s = p(s,3,32) in let s = p(s,4,61) in let s = p(s,5,32) in
  let s = p(s,6,83) in let s = p(s,7,69) in let s = p(s,8,76) in let s = p(s,9,69) in let s = p(s,10,67) in let s = p(s,11,84) in
  let s = p(s,12,32) in let s = p(s,13,49) in let s = p(s,14,10) in
  run_case(s, 26, 15, 5);

fn t27(s:ints) -> ints =
  let s = p(s,0,68) in let s = p(s,1,73) in let s = p(s,2,83) in let s = p(s,3,65) in let s = p(s,4,66) in let s = p(s,5,76) in
  let s = p(s,6,69) in let s = p(s,7,68) in let s = p(s,8,32) in let s = p(s,9,61) in let s = p(s,10,32) in let s = p(s,11,48) in
  let s = p(s,12,10) in
  run_case(s, 27, 13, 5);

fn t28(s:ints) -> ints =
  let s = p(s,0,98) in let s = p(s,1,97) in let s = p(s,2,116) in let s = p(s,3,99) in let s = p(s,4,104) in let s = p(s,5,83) in
  let s = p(s,6,105) in let s = p(s,7,122) in let s = p(s,8,101) in let s = p(s,9,32) in let s = p(s,10,61) in let s = p(s,11,32) in
  let s = p(s,12,49) in let s = p(s,13,48) in let s = p(s,14,10) in
  run_case(s, 28, 15, 5);

fn t29(s:ints) -> ints =
  let s = p(s,0,105) in let s = p(s,1,110) in let s = p(s,2,116) in let s = p(s,3,101) in let s = p(s,4,114) in let s = p(s,5,118) in
  let s = p(s,6,97) in let s = p(s,7,108) in let s = p(s,8,32) in let s = p(s,9,61) in let s = p(s,10,32) in let s = p(s,11,49) in
  let s = p(s,12,48) in let s = p(s,13,10) in let s = p(s,14,105) in let s = p(s,15,110) in let s = p(s,16,116) in let s = p(s,17,101) in
  let s = p(s,18,114) in let s = p(s,19,118) in let s = p(s,20,97) in let s = p(s,21,108) in let s = p(s,22,32) in let s = p(s,23,61) in
  let s = p(s,24,32) in let s = p(s,25,50) in let s = p(s,26,48) in let s = p(s,27,10) in
  run_case(s, 29, 28, 6);

fn t30(s:ints) -> ints =
  let s = p(s,0,100) in let s = p(s,1,105) in let s = p(s,2,115) in let s = p(s,3,97) in let s = p(s,4,98) in let s = p(s,5,108) in
  let s = p(s,6,101) in let s = p(s,7,100) in let s = p(s,8,32) in let s = p(s,9,61) in let s = p(s,10,32) in let s = p(s,11,48) in
  let s = p(s,12,13) in let s = p(s,13,10) in let s = p(s,14,104) in let s = p(s,15,111) in let s = p(s,16,115) in let s = p(s,17,116) in
  let s = p(s,18,32) in let s = p(s,19,61) in let s = p(s,20,32) in let s = p(s,21,104) in let s = p(s,22,49) in let s = p(s,23,13) in
  let s = p(s,24,10) in let s = p(s,25,100) in let s = p(s,26,105) in let s = p(s,27,115) in let s = p(s,28,97) in let s = p(s,29,98) in
  let s = p(s,30,108) in let s = p(s,31,101) in let s = p(s,32,100) in let s = p(s,33,32) in let s = p(s,34,61) in let s = p(s,35,32) in
  let s = p(s,36,49) in let s = p(s,37,13) in let s = p(s,38,10) in
  run_case(s, 30, 39, 6);

fn t31(s:ints) -> ints =
  let s = p(s,0,115) in let s = p(s,1,111) in let s = p(s,2,117) in let s = p(s,3,114) in let s = p(s,4,99) in let s = p(s,5,101) in
  let s = p(s,6,116) in let s = p(s,7,121) in let s = p(s,8,112) in let s = p(s,9,101) in let s = p(s,10,32) in let s = p(s,11,61) in
  let s = p(s,12,32) in let s = p(s,13,97) in let s = p(s,14,10) in let s = p(s,15,115) in let s = p(s,16,111) in let s = p(s,17,117) in
  let s = p(s,18,114) in let s = p(s,19,99) in let s = p(s,20,101) in let s = p(s,21,116) in let s = p(s,22,121) in let s = p(s,23,112) in
  let s = p(s,24,101) in let s = p(s,25,32) in let s = p(s,26,61) in let s = p(s,27,32) in let s = p(s,28,98) in let s = p(s,29,10) in
  run_case(s, 31, 30, 6);

fn t32(s:ints) -> ints =
  let s = p(s,0,9) in let s = p(s,1,100) in let s = p(s,2,105) in let s = p(s,3,115) in let s = p(s,4,97) in let s = p(s,5,98) in
  let s = p(s,6,108) in let s = p(s,7,101) in let s = p(s,8,100) in let s = p(s,9,32) in let s = p(s,10,61) in let s = p(s,11,32) in
  let s = p(s,12,48) in let s = p(s,13,10) in
  run_case(s, 32, 14, 2);

fn t33(s:ints) -> ints =
  let s = p(s,0,105) in let s = p(s,1,110) in let s = p(s,2,116) in let s = p(s,3,101) in let s = p(s,4,114) in let s = p(s,5,118) in
  let s = p(s,6,97) in let s = p(s,7,108) in let s = p(s,8,32) in let s = p(s,9,61) in let s = p(s,10,9) in let s = p(s,11,49) in
  let s = p(s,12,48) in let s = p(s,13,10) in
  run_case(s, 33, 14, 2);

fn t34(s:ints) -> ints =
  let s = p(s,0,100) in let s = p(s,1,105) in let s = p(s,2,115) in let s = p(s,3,97) in let s = p(s,4,98) in let s = p(s,5,108) in
  let s = p(s,6,101) in let s = p(s,7,100) in let s = p(s,8,32) in let s = p(s,9,61) in let s = p(s,10,32) in let s = p(s,11,48) in
  let s = p(s,12,1) in let s = p(s,13,10) in
  run_case(s, 34, 14, 1);

fn t35(s:ints) -> ints =
  let s = p(s,0,104) in let s = p(s,1,111) in let s = p(s,2,115) in let s = p(s,3,116) in let s = p(s,4,32) in let s = p(s,5,61) in
  let s = p(s,6,32) in let s = p(s,7,7) in let s = p(s,8,104) in let s = p(s,9,49) in let s = p(s,10,10) in
  run_case(s, 35, 11, 1);

fn t36(s:ints) -> ints =
  let s = p(s,0,105) in let s = p(s,1,110) in let s = p(s,2,100) in let s = p(s,3,101) in let s = p(s,4,120) in let s = p(s,5,32) in
  let s = p(s,6,61) in let s = p(s,7,32) in let s = p(s,8,27) in let s = p(s,9,109) in let s = p(s,10,97) in let s = p(s,11,105) in
  let s = p(s,12,110) in let s = p(s,13,10) in
  run_case(s, 36, 14, 1);

fn t37(s:ints) -> ints =
  let s = p(s,0,115) in let s = p(s,1,101) in let s = p(s,2,114) in let s = p(s,3,118) in let s = p(s,4,101) in let s = p(s,5,114) in
  let s = p(s,6,32) in let s = p(s,7,61) in let s = p(s,8,32) in let s = p(s,9,115) in let s = p(s,10,49) in let s = p(s,11,127) in
  let s = p(s,12,10) in
  run_case(s, 37, 13, 1);

fn t38(s:ints) -> ints =
  let s = p(s,0,100) in let s = p(s,1,105) in let s = p(s,2,115) in let s = p(s,3,97) in let s = p(s,4,98) in let s = p(s,5,108) in
  let s = p(s,6,101) in let s = p(s,7,100) in let s = p(s,8,32) in let s = p(s,9,61) in let s = p(s,10,32) in let s = p(s,11,48) in
  let s = p(s,12,13) in let s = p(s,13,104) in let s = p(s,14,111) in let s = p(s,15,115) in let s = p(s,16,116) in let s = p(s,17,32) in
  let s = p(s,18,61) in let s = p(s,19,32) in let s = p(s,20,104) in let s = p(s,21,49) in let s = p(s,22,10) in
  run_case(s, 38, 23, 7);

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
  let s = p(s,12,108) in let s = p(s,13,121) in let s = p(s,14,10) in let s = p(s,15,91) in let s = p(s,16,87) in let s = p(s,17,77) in
  let s = p(s,18,73) in let s = p(s,19,58) in let s = p(s,20,101) in let s = p(s,21,109) in let s = p(s,22,112) in let s = p(s,23,116) in
  let s = p(s,24,121) in let s = p(s,25,93) in let s = p(s,26,10) in
  run_case(s, 41, 27, 8);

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
  wr(s, 7, 1397774157);

fn main(s:ints) -> ints =
  finish_main(iterate(sum_pass_step, 44, wr(run_all_d(run_all_c(run_all_b(run_all_a(s)))), 1, 0), 0));
