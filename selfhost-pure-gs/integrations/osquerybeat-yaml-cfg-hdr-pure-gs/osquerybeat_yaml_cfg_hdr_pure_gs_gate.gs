// osquerybeat_yaml_cfg_hdr_pure_gs_gate.gs
// Pure-GS zero-libc ELF64 validator for Elastic Osquerybeat osquerybeat.yml config headers.
// Allowlisted top-level keys (12):
//   1  osquerybeat.config     (bit 1)
//   2  osquerybeat.packs      (bit 2)
//   3  output.elasticsearch   (bit 4)
//   4  output.logstash        (bit 8)
//   5  setup.kibana           (bit 16)
//   6  setup.template         (bit 32)
//   7  logging.level          (bit 64)
//   8  logging.to_files       (bit 128)
//   9  name                   (bit 256)
//  10  tags                   (bit 512)
//  11  fields                 (bit 1024)
//  12  queue.mem              (bit 2048)
// Magic header: 0x4F535142 ("OSQB" = 1330860354)

fn rd(s:ints, i:int) -> int = ints_get(s, i, 0);
fn wr(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn is_key_char(c:int) -> int =
  ((c >= 97) && (c <= 122)) ? 1 :
  ((c >= 65) && (c <= 90)) ? 1 :
  ((c >= 48) && (c <= 57)) ? 1 :
  (c == 95) ? 1 : (c == 45) ? 1 : (c == 46) ? 1 : 0;

fn kb(s:ints, j:int) -> int = rd(s, 216 + j);

fn is_k1(s:ints, l:int) -> int =
  (l != 18) ? 0 :
  ((kb(s,0)==111)&&(kb(s,1)==115)&&(kb(s,2)==113)&&(kb(s,3)==117)&&(kb(s,4)==101)&&
   (kb(s,5)==114)&&(kb(s,6)==121)&&(kb(s,7)==98)&&(kb(s,8)==101)&&(kb(s,9)==97)&&
   (kb(s,10)==116)&&(kb(s,11)==46)&&(kb(s,12)==99)&&(kb(s,13)==111)&&(kb(s,14)==110)&&
   (kb(s,15)==102)&&(kb(s,16)==105)&&(kb(s,17)==103)) ? 1 : 0;

fn is_k2(s:ints, l:int) -> int =
  (l != 17) ? 0 :
  ((kb(s,0)==111)&&(kb(s,1)==115)&&(kb(s,2)==113)&&(kb(s,3)==117)&&(kb(s,4)==101)&&
   (kb(s,5)==114)&&(kb(s,6)==121)&&(kb(s,7)==98)&&(kb(s,8)==101)&&(kb(s,9)==97)&&
   (kb(s,10)==116)&&(kb(s,11)==46)&&(kb(s,12)==112)&&(kb(s,13)==97)&&(kb(s,14)==99)&&
   (kb(s,15)==107)&&(kb(s,16)==115)) ? 1 : 0;

fn is_k3(s:ints, l:int) -> int =
  (l != 20) ? 0 :
  ((kb(s,0)==111)&&(kb(s,1)==117)&&(kb(s,2)==116)&&(kb(s,3)==112)&&(kb(s,4)==117)&&
   (kb(s,5)==116)&&(kb(s,6)==46)&&(kb(s,7)==101)&&(kb(s,8)==108)&&(kb(s,9)==97)&&
   (kb(s,10)==115)&&(kb(s,11)==116)&&(kb(s,12)==105)&&(kb(s,13)==99)&&(kb(s,14)==115)&&
   (kb(s,15)==101)&&(kb(s,16)==97)&&(kb(s,17)==114)&&(kb(s,18)==99)&&(kb(s,19)==104)) ? 1 : 0;

fn is_k4(s:ints, l:int) -> int =
  (l != 15) ? 0 :
  ((kb(s,0)==111)&&(kb(s,1)==117)&&(kb(s,2)==116)&&(kb(s,3)==112)&&(kb(s,4)==117)&&
   (kb(s,5)==116)&&(kb(s,6)==46)&&(kb(s,7)==108)&&(kb(s,8)==111)&&(kb(s,9)==103)&&
   (kb(s,10)==115)&&(kb(s,11)==116)&&(kb(s,12)==97)&&(kb(s,13)==115)&&(kb(s,14)==104)) ? 1 : 0;

fn is_k5(s:ints, l:int) -> int =
  (l != 12) ? 0 :
  ((kb(s,0)==115)&&(kb(s,1)==101)&&(kb(s,2)==116)&&(kb(s,3)==117)&&(kb(s,4)==112)&&
   (kb(s,5)==46)&&(kb(s,6)==107)&&(kb(s,7)==105)&&(kb(s,8)==98)&&(kb(s,9)==97)&&
   (kb(s,10)==110)&&(kb(s,11)==97)) ? 1 : 0;

fn is_k6(s:ints, l:int) -> int =
  (l != 14) ? 0 :
  ((kb(s,0)==115)&&(kb(s,1)==101)&&(kb(s,2)==116)&&(kb(s,3)==117)&&(kb(s,4)==112)&&
   (kb(s,5)==46)&&(kb(s,6)==116)&&(kb(s,7)==101)&&(kb(s,8)==109)&&(kb(s,9)==112)&&
   (kb(s,10)==108)&&(kb(s,11)==97)&&(kb(s,12)==116)&&(kb(s,13)==101)) ? 1 : 0;

fn is_k7(s:ints, l:int) -> int =
  (l != 13) ? 0 :
  ((kb(s,0)==108)&&(kb(s,1)==111)&&(kb(s,2)==103)&&(kb(s,3)==103)&&(kb(s,4)==105)&&
   (kb(s,5)==110)&&(kb(s,6)==103)&&(kb(s,7)==46)&&(kb(s,8)==108)&&(kb(s,9)==101)&&
   (kb(s,10)==118)&&(kb(s,11)==101)&&(kb(s,12)==108)) ? 1 : 0;

fn is_k8(s:ints, l:int) -> int =
  (l != 16) ? 0 :
  ((kb(s,0)==108)&&(kb(s,1)==111)&&(kb(s,2)==103)&&(kb(s,3)==103)&&(kb(s,4)==105)&&
   (kb(s,5)==110)&&(kb(s,6)==103)&&(kb(s,7)==46)&&(kb(s,8)==116)&&(kb(s,9)==111)&&
   (kb(s,10)==95)&&(kb(s,11)==102)&&(kb(s,12)==105)&&(kb(s,13)==108)&&(kb(s,14)==101)&&
   (kb(s,15)==115)) ? 1 : 0;

fn is_k9(s:ints, l:int) -> int =
  (l != 4) ? 0 :
  ((kb(s,0)==110)&&(kb(s,1)==97)&&(kb(s,2)==109)&&(kb(s,3)==101)) ? 1 : 0;

fn is_k10(s:ints, l:int) -> int =
  (l != 4) ? 0 :
  ((kb(s,0)==116)&&(kb(s,1)==97)&&(kb(s,2)==103)&&(kb(s,3)==115)) ? 1 : 0;

fn is_k11(s:ints, l:int) -> int =
  (l != 6) ? 0 :
  ((kb(s,0)==102)&&(kb(s,1)==105)&&(kb(s,2)==101)&&(kb(s,3)==108)&&(kb(s,4)==100)&&
   (kb(s,5)==115)) ? 1 : 0;

fn is_k12(s:ints, l:int) -> int =
  (l != 9) ? 0 :
  ((kb(s,0)==113)&&(kb(s,1)==117)&&(kb(s,2)==101)&&(kb(s,3)==117)&&(kb(s,4)==101)&&
   (kb(s,5)==46)&&(kb(s,6)==109)&&(kb(s,7)==101)&&(kb(s,8)==109)) ? 1 : 0;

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
  let is_colon_in_key = ((err == 0) && (cerr == 0) && (mode == 1) && (c == 58)) ? 1 : 0 in
  let kid = (is_colon_in_key == 1) ? classify_key(s, klen) : 0 in
  let b = bit_of(kid) in
  let dup = (is_colon_in_key == 1) ? is_bit_set(mask, b) : 0 in
  let new_err =
    (err != 0) ? err :
    (cerr != 0) ? cerr :
    (mode == 5) ? ((c == 10) ? 0 : 7) :
    (mode == 0) ?
      ((c == 32) || (c == 35) || (c == 10) || (c == 13) || (is_key_char(c) == 1) ? 0 : 3) :
    (mode == 1) ?
      ((c == 58) ? ((kid == 0) ? 5 : ((dup == 1) ? 6 : 0)) :
       ((c == 10) || (c == 13)) ? 4 :
       (is_key_char(c) == 1) ? ((klen >= 31) ? 5 : 0) : 3) :
    0 in
  let new_mode =
    (new_err != 0) ? mode :
    (mode == 5) ? 0 :
    (mode == 0) ?
      ((c == 32) ? 4 :
       (c == 35) ? 3 :
       (c == 10) ? 0 :
       (c == 13) ? 5 : 1) :
    (mode == 1) ? ((c == 58) ? 2 : 1) :
    (mode == 2) ? ((c == 10) ? 0 : (c == 13) ? 5 : (c == 35) ? 3 : 2) :
    (mode == 3) ? ((c == 10) ? 0 : (c == 13) ? 5 : 3) :
    (mode == 4) ? ((c == 10) ? 0 : (c == 13) ? 5 : (c == 35) ? 3 : 4) : mode in
  let store_idx =
    ((new_err == 0) && (mode == 0) && (is_key_char(c) == 1)) ? 216 :
    ((new_err == 0) && (mode == 1) && (is_key_char(c) == 1) && (c != 58) && (klen < 31)) ? (216 + klen) :
    247 in
  let store_val = (store_idx == 247) ? 0 : c in
  let new_klen =
    (new_err != 0) ? klen :
    ((mode == 0) && (is_key_char(c) == 1)) ? 1 :
    ((mode == 1) && (c == 58)) ? 0 :
    ((mode == 1) && (is_key_char(c) == 1)) ? (klen + 1) : klen in
  let staged_bit = ((new_err == 0) && (is_colon_in_key == 1)) ? b : 0 in
  let new_kcnt = ((new_err == 0) && (is_colon_in_key == 1)) ? (kcnt + 1) : kcnt in
  let new_ccnt = ((new_err == 0) && (c == 35) && ((mode == 0) || (mode == 2) || (mode == 4))) ? (ccnt + 1) : ccnt in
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
    (mode == 1) ? 4 :
    (mode == 5) ? 7 :
    (kcnt == 0) ? 8 : 0 in
  let ok = (final_err == exp) ? 1 : 0 in
  let s = wr(s, 260 + tid, final_err) in
  wr(s, 320 + tid, ok);

fn run_case(s:ints, tid:int, n:int, exp:int) -> ints =
  finish_validate(iterate(step_byte, n, reset_state(s), 0), tid, exp);

fn p(s:ints, i:int, v:int) -> ints = wr(s, 16 + i, v);

fn t0(s:ints) -> ints =
  let s = p(s,0,111) in let s = p(s,1,115) in let s = p(s,2,113) in let s = p(s,3,117) in let s = p(s,4,101) in let s = p(s,5,114) in
  let s = p(s,6,121) in let s = p(s,7,98) in let s = p(s,8,101) in let s = p(s,9,97) in let s = p(s,10,116) in let s = p(s,11,46) in
  let s = p(s,12,99) in let s = p(s,13,111) in let s = p(s,14,110) in let s = p(s,15,102) in let s = p(s,16,105) in let s = p(s,17,103) in
  let s = p(s,18,58) in
  run_case(s, 0, 19, 0);

fn t1(s:ints) -> ints =
  let s = p(s,0,111) in let s = p(s,1,115) in let s = p(s,2,113) in let s = p(s,3,117) in let s = p(s,4,101) in let s = p(s,5,114) in
  let s = p(s,6,121) in let s = p(s,7,98) in let s = p(s,8,101) in let s = p(s,9,97) in let s = p(s,10,116) in let s = p(s,11,46) in
  let s = p(s,12,112) in let s = p(s,13,97) in let s = p(s,14,99) in let s = p(s,15,107) in let s = p(s,16,115) in let s = p(s,17,58) in
  run_case(s, 1, 18, 0);

fn t2(s:ints) -> ints =
  let s = p(s,0,111) in let s = p(s,1,117) in let s = p(s,2,116) in let s = p(s,3,112) in let s = p(s,4,117) in let s = p(s,5,116) in
  let s = p(s,6,46) in let s = p(s,7,101) in let s = p(s,8,108) in let s = p(s,9,97) in let s = p(s,10,115) in let s = p(s,11,116) in
  let s = p(s,12,105) in let s = p(s,13,99) in let s = p(s,14,115) in let s = p(s,15,101) in let s = p(s,16,97) in let s = p(s,17,114) in
  let s = p(s,18,99) in let s = p(s,19,104) in let s = p(s,20,58) in let s = p(s,21,10) in
  run_case(s, 2, 22, 0);

fn t3(s:ints) -> ints =
  let s = p(s,0,111) in let s = p(s,1,117) in let s = p(s,2,116) in let s = p(s,3,112) in let s = p(s,4,117) in let s = p(s,5,116) in
  let s = p(s,6,46) in let s = p(s,7,108) in let s = p(s,8,111) in let s = p(s,9,103) in let s = p(s,10,115) in let s = p(s,11,116) in
  let s = p(s,12,97) in let s = p(s,13,115) in let s = p(s,14,104) in let s = p(s,15,58) in let s = p(s,16,10) in
  run_case(s, 3, 17, 0);

fn t4(s:ints) -> ints =
  let s = p(s,0,115) in let s = p(s,1,101) in let s = p(s,2,116) in let s = p(s,3,117) in let s = p(s,4,112) in let s = p(s,5,46) in
  let s = p(s,6,107) in let s = p(s,7,105) in let s = p(s,8,98) in let s = p(s,9,97) in let s = p(s,10,110) in let s = p(s,11,97) in
  let s = p(s,12,58) in let s = p(s,13,10) in
  run_case(s, 4, 14, 0);

fn t5(s:ints) -> ints =
  let s = p(s,0,115) in let s = p(s,1,101) in let s = p(s,2,116) in let s = p(s,3,117) in let s = p(s,4,112) in let s = p(s,5,46) in
  let s = p(s,6,116) in let s = p(s,7,101) in let s = p(s,8,109) in let s = p(s,9,112) in let s = p(s,10,108) in let s = p(s,11,97) in
  let s = p(s,12,116) in let s = p(s,13,101) in let s = p(s,14,58) in let s = p(s,15,10) in
  run_case(s, 5, 16, 0);

fn t6(s:ints) -> ints =
  let s = p(s,0,108) in let s = p(s,1,111) in let s = p(s,2,103) in let s = p(s,3,103) in let s = p(s,4,105) in let s = p(s,5,110) in
  let s = p(s,6,103) in let s = p(s,7,46) in let s = p(s,8,108) in let s = p(s,9,101) in let s = p(s,10,118) in let s = p(s,11,101) in
  let s = p(s,12,108) in let s = p(s,13,58) in let s = p(s,14,32) in let s = p(s,15,105) in let s = p(s,16,110) in let s = p(s,17,102) in
  let s = p(s,18,111) in let s = p(s,19,10) in
  run_case(s, 6, 20, 0);

fn t7(s:ints) -> ints =
  let s = p(s,0,108) in let s = p(s,1,111) in let s = p(s,2,103) in let s = p(s,3,103) in let s = p(s,4,105) in let s = p(s,5,110) in
  let s = p(s,6,103) in let s = p(s,7,46) in let s = p(s,8,116) in let s = p(s,9,111) in let s = p(s,10,95) in let s = p(s,11,102) in
  let s = p(s,12,105) in let s = p(s,13,108) in let s = p(s,14,101) in let s = p(s,15,115) in let s = p(s,16,58) in let s = p(s,17,32) in
  let s = p(s,18,116) in let s = p(s,19,114) in let s = p(s,20,117) in let s = p(s,21,101) in let s = p(s,22,10) in
  run_case(s, 7, 23, 0);

fn t8(s:ints) -> ints =
  let s = p(s,0,110) in let s = p(s,1,97) in let s = p(s,2,109) in let s = p(s,3,101) in let s = p(s,4,58) in let s = p(s,5,32) in
  let s = p(s,6,111) in let s = p(s,7,115) in let s = p(s,8,113) in let s = p(s,9,45) in let s = p(s,10,49) in let s = p(s,11,10) in
  run_case(s, 8, 12, 0);

fn t9(s:ints) -> ints =
  let s = p(s,0,116) in let s = p(s,1,97) in let s = p(s,2,103) in let s = p(s,3,115) in let s = p(s,4,58) in let s = p(s,5,32) in
  let s = p(s,6,91) in let s = p(s,7,34) in let s = p(s,8,112) in let s = p(s,9,114) in let s = p(s,10,111) in let s = p(s,11,100) in
  let s = p(s,12,34) in let s = p(s,13,93) in let s = p(s,14,10) in
  run_case(s, 9, 15, 0);

fn t10(s:ints) -> ints =
  let s = p(s,0,102) in let s = p(s,1,105) in let s = p(s,2,101) in let s = p(s,3,108) in let s = p(s,4,100) in let s = p(s,5,115) in
  let s = p(s,6,58) in let s = p(s,7,10) in let s = p(s,8,32) in let s = p(s,9,32) in let s = p(s,10,101) in let s = p(s,11,110) in
  let s = p(s,12,118) in let s = p(s,13,58) in let s = p(s,14,32) in let s = p(s,15,112) in let s = p(s,16,114) in let s = p(s,17,111) in
  let s = p(s,18,100) in let s = p(s,19,10) in
  run_case(s, 10, 20, 0);

fn t11(s:ints) -> ints =
  let s = p(s,0,113) in let s = p(s,1,117) in let s = p(s,2,101) in let s = p(s,3,117) in let s = p(s,4,101) in let s = p(s,5,46) in
  let s = p(s,6,109) in let s = p(s,7,101) in let s = p(s,8,109) in let s = p(s,9,58) in let s = p(s,10,10) in let s = p(s,11,32) in
  let s = p(s,12,32) in let s = p(s,13,101) in let s = p(s,14,118) in let s = p(s,15,101) in let s = p(s,16,110) in let s = p(s,17,116) in
  let s = p(s,18,115) in let s = p(s,19,58) in let s = p(s,20,32) in let s = p(s,21,52) in let s = p(s,22,48) in let s = p(s,23,57) in
  let s = p(s,24,54) in let s = p(s,25,10) in
  run_case(s, 11, 26, 0);

fn t12(s:ints) -> ints =
  let s = p(s,0,35) in let s = p(s,1,32) in let s = p(s,2,101) in let s = p(s,3,108) in let s = p(s,4,97) in let s = p(s,5,115) in
  let s = p(s,6,116) in let s = p(s,7,105) in let s = p(s,8,99) in let s = p(s,9,32) in let s = p(s,10,111) in let s = p(s,11,115) in
  let s = p(s,12,113) in let s = p(s,13,117) in let s = p(s,14,101) in let s = p(s,15,114) in let s = p(s,16,121) in let s = p(s,17,98) in
  let s = p(s,18,101) in let s = p(s,19,97) in let s = p(s,20,116) in let s = p(s,21,32) in let s = p(s,22,99) in let s = p(s,23,111) in
  let s = p(s,24,110) in let s = p(s,25,102) in let s = p(s,26,105) in let s = p(s,27,103) in let s = p(s,28,10) in let s = p(s,29,111) in
  let s = p(s,30,115) in let s = p(s,31,113) in let s = p(s,32,117) in let s = p(s,33,101) in let s = p(s,34,114) in let s = p(s,35,121) in
  let s = p(s,36,98) in let s = p(s,37,101) in let s = p(s,38,97) in let s = p(s,39,116) in let s = p(s,40,46) in let s = p(s,41,99) in
  let s = p(s,42,111) in let s = p(s,43,110) in let s = p(s,44,102) in let s = p(s,45,105) in let s = p(s,46,103) in let s = p(s,47,58) in
  let s = p(s,48,10) in let s = p(s,49,32) in let s = p(s,50,32) in let s = p(s,51,112) in let s = p(s,52,97) in let s = p(s,53,116) in
  let s = p(s,54,104) in let s = p(s,55,58) in let s = p(s,56,32) in let s = p(s,57,47) in let s = p(s,58,101) in let s = p(s,59,116) in
  let s = p(s,60,99) in let s = p(s,61,47) in let s = p(s,62,111) in let s = p(s,63,115) in let s = p(s,64,113) in let s = p(s,65,117) in
  let s = p(s,66,101) in let s = p(s,67,114) in let s = p(s,68,121) in let s = p(s,69,10) in
  run_case(s, 12, 70, 0);

fn t13(s:ints) -> ints =
  let s = p(s,0,110) in let s = p(s,1,97) in let s = p(s,2,109) in let s = p(s,3,101) in let s = p(s,4,58) in let s = p(s,5,32) in
  let s = p(s,6,110) in let s = p(s,7,111) in let s = p(s,8,100) in let s = p(s,9,101) in let s = p(s,10,49) in let s = p(s,11,32) in
  let s = p(s,12,35) in let s = p(s,13,32) in let s = p(s,14,105) in let s = p(s,15,110) in let s = p(s,16,108) in let s = p(s,17,105) in
  let s = p(s,18,110) in let s = p(s,19,101) in let s = p(s,20,32) in let s = p(s,21,99) in let s = p(s,22,111) in let s = p(s,23,109) in
  let s = p(s,24,109) in let s = p(s,25,101) in let s = p(s,26,110) in let s = p(s,27,116) in let s = p(s,28,10) in let s = p(s,29,116) in
  let s = p(s,30,97) in let s = p(s,31,103) in let s = p(s,32,115) in let s = p(s,33,58) in let s = p(s,34,32) in let s = p(s,35,91) in
  let s = p(s,36,93) in let s = p(s,37,10) in
  run_case(s, 13, 38, 0);

fn t14(s:ints) -> ints =
  let s = p(s,0,110) in let s = p(s,1,97) in let s = p(s,2,109) in let s = p(s,3,101) in let s = p(s,4,58) in let s = p(s,5,32) in
  let s = p(s,6,119) in let s = p(s,7,105) in let s = p(s,8,110) in let s = p(s,9,45) in let s = p(s,10,110) in let s = p(s,11,111) in
  let s = p(s,12,100) in let s = p(s,13,101) in let s = p(s,14,13) in let s = p(s,15,10) in let s = p(s,16,116) in let s = p(s,17,97) in
  let s = p(s,18,103) in let s = p(s,19,115) in let s = p(s,20,58) in let s = p(s,21,32) in let s = p(s,22,91) in let s = p(s,23,93) in
  let s = p(s,24,13) in let s = p(s,25,10) in let s = p(s,26,102) in let s = p(s,27,105) in let s = p(s,28,101) in let s = p(s,29,108) in
  let s = p(s,30,100) in let s = p(s,31,115) in let s = p(s,32,58) in let s = p(s,33,13) in let s = p(s,34,10) in let s = p(s,35,32) in
  let s = p(s,36,32) in let s = p(s,37,116) in let s = p(s,38,105) in let s = p(s,39,101) in let s = p(s,40,114) in let s = p(s,41,58) in
  let s = p(s,42,32) in let s = p(s,43,101) in let s = p(s,44,100) in let s = p(s,45,103) in let s = p(s,46,101) in let s = p(s,47,13) in
  let s = p(s,48,10) in
  run_case(s, 14, 49, 0);

fn t15(s:ints) -> ints =
  let s = p(s,0,10) in let s = p(s,1,10) in let s = p(s,2,35) in let s = p(s,3,32) in let s = p(s,4,104) in let s = p(s,5,101) in
  let s = p(s,6,97) in let s = p(s,7,100) in let s = p(s,8,101) in let s = p(s,9,114) in let s = p(s,10,10) in let s = p(s,11,10) in
  let s = p(s,12,111) in let s = p(s,13,117) in let s = p(s,14,116) in let s = p(s,15,112) in let s = p(s,16,117) in let s = p(s,17,116) in
  let s = p(s,18,46) in let s = p(s,19,101) in let s = p(s,20,108) in let s = p(s,21,97) in let s = p(s,22,115) in let s = p(s,23,116) in
  let s = p(s,24,105) in let s = p(s,25,99) in let s = p(s,26,115) in let s = p(s,27,101) in let s = p(s,28,97) in let s = p(s,29,114) in
  let s = p(s,30,99) in let s = p(s,31,104) in let s = p(s,32,58) in let s = p(s,33,13) in let s = p(s,34,10) in let s = p(s,35,32) in
  let s = p(s,36,32) in let s = p(s,37,104) in let s = p(s,38,111) in let s = p(s,39,115) in let s = p(s,40,116) in let s = p(s,41,115) in
  let s = p(s,42,58) in let s = p(s,43,32) in let s = p(s,44,91) in let s = p(s,45,34) in let s = p(s,46,108) in let s = p(s,47,111) in
  let s = p(s,48,99) in let s = p(s,49,97) in let s = p(s,50,108) in let s = p(s,51,104) in let s = p(s,52,111) in let s = p(s,53,115) in
  let s = p(s,54,116) in let s = p(s,55,58) in let s = p(s,56,57) in let s = p(s,57,50) in let s = p(s,58,48) in let s = p(s,59,48) in
  let s = p(s,60,34) in let s = p(s,61,93) in let s = p(s,62,13) in let s = p(s,63,10) in
  run_case(s, 15, 64, 0);

fn t16(s:ints) -> ints =
  let s = p(s,0,111) in let s = p(s,1,115) in let s = p(s,2,113) in let s = p(s,3,117) in let s = p(s,4,101) in let s = p(s,5,114) in
  let s = p(s,6,121) in let s = p(s,7,98) in let s = p(s,8,101) in let s = p(s,9,97) in let s = p(s,10,116) in let s = p(s,11,46) in
  let s = p(s,12,112) in let s = p(s,13,97) in let s = p(s,14,99) in let s = p(s,15,107) in let s = p(s,16,115) in let s = p(s,17,58) in
  let s = p(s,18,10) in let s = p(s,19,32) in let s = p(s,20,32) in let s = p(s,21,45) in let s = p(s,22,32) in let s = p(s,23,110) in
  let s = p(s,24,97) in let s = p(s,25,109) in let s = p(s,26,101) in let s = p(s,27,58) in let s = p(s,28,32) in let s = p(s,29,98) in
  let s = p(s,30,97) in let s = p(s,31,115) in let s = p(s,32,101) in let s = p(s,33,10) in let s = p(s,34,108) in let s = p(s,35,111) in
  let s = p(s,36,103) in let s = p(s,37,103) in let s = p(s,38,105) in let s = p(s,39,110) in let s = p(s,40,103) in let s = p(s,41,46) in
  let s = p(s,42,108) in let s = p(s,43,101) in let s = p(s,44,118) in let s = p(s,45,101) in let s = p(s,46,108) in let s = p(s,47,58) in
  let s = p(s,48,32) in let s = p(s,49,100) in let s = p(s,50,101) in let s = p(s,51,98) in let s = p(s,52,117) in let s = p(s,53,103) in
  let s = p(s,54,10) in
  run_case(s, 16, 55, 0);

fn t17(s:ints) -> ints =
  let s = p(s,0,115) in let s = p(s,1,101) in let s = p(s,2,116) in let s = p(s,3,117) in let s = p(s,4,112) in let s = p(s,5,46) in
  let s = p(s,6,107) in let s = p(s,7,105) in let s = p(s,8,98) in let s = p(s,9,97) in let s = p(s,10,110) in let s = p(s,11,97) in
  let s = p(s,12,58) in let s = p(s,13,10) in let s = p(s,14,32) in let s = p(s,15,32) in let s = p(s,16,104) in let s = p(s,17,111) in
  let s = p(s,18,115) in let s = p(s,19,116) in let s = p(s,20,58) in let s = p(s,21,32) in let s = p(s,22,108) in let s = p(s,23,111) in
  let s = p(s,24,99) in let s = p(s,25,97) in let s = p(s,26,108) in let s = p(s,27,104) in let s = p(s,28,111) in let s = p(s,29,115) in
  let s = p(s,30,116) in let s = p(s,31,58) in let s = p(s,32,53) in let s = p(s,33,54) in let s = p(s,34,48) in let s = p(s,35,49) in
  let s = p(s,36,10) in let s = p(s,37,115) in let s = p(s,38,101) in let s = p(s,39,116) in let s = p(s,40,117) in let s = p(s,41,112) in
  let s = p(s,42,46) in let s = p(s,43,116) in let s = p(s,44,101) in let s = p(s,45,109) in let s = p(s,46,112) in let s = p(s,47,108) in
  let s = p(s,48,97) in let s = p(s,49,116) in let s = p(s,50,101) in let s = p(s,51,58) in let s = p(s,52,10) in let s = p(s,53,32) in
  let s = p(s,54,32) in let s = p(s,55,110) in let s = p(s,56,97) in let s = p(s,57,109) in let s = p(s,58,101) in let s = p(s,59,58) in
  let s = p(s,60,32) in let s = p(s,61,111) in let s = p(s,62,115) in let s = p(s,63,113) in let s = p(s,64,10) in
  run_case(s, 17, 65, 0);

fn t18(s:ints) -> ints =
  let s = p(s,0,108) in let s = p(s,1,111) in let s = p(s,2,103) in let s = p(s,3,103) in let s = p(s,4,105) in let s = p(s,5,110) in
  let s = p(s,6,103) in let s = p(s,7,46) in let s = p(s,8,116) in let s = p(s,9,111) in let s = p(s,10,95) in let s = p(s,11,102) in
  let s = p(s,12,105) in let s = p(s,13,108) in let s = p(s,14,101) in let s = p(s,15,115) in let s = p(s,16,58) in let s = p(s,17,32) in
  let s = p(s,18,102) in let s = p(s,19,97) in let s = p(s,20,108) in let s = p(s,21,115) in let s = p(s,22,101) in let s = p(s,23,10) in
  let s = p(s,24,113) in let s = p(s,25,117) in let s = p(s,26,101) in let s = p(s,27,117) in let s = p(s,28,101) in let s = p(s,29,46) in
  let s = p(s,30,109) in let s = p(s,31,101) in let s = p(s,32,109) in let s = p(s,33,58) in let s = p(s,34,10) in let s = p(s,35,32) in
  let s = p(s,36,32) in let s = p(s,37,102) in let s = p(s,38,108) in let s = p(s,39,117) in let s = p(s,40,115) in let s = p(s,41,104) in
  let s = p(s,42,46) in let s = p(s,43,109) in let s = p(s,44,105) in let s = p(s,45,110) in let s = p(s,46,95) in let s = p(s,47,101) in
  let s = p(s,48,118) in let s = p(s,49,101) in let s = p(s,50,110) in let s = p(s,51,116) in let s = p(s,52,115) in let s = p(s,53,58) in
  let s = p(s,54,32) in let s = p(s,55,53) in let s = p(s,56,49) in let s = p(s,57,50) in let s = p(s,58,10) in
  run_case(s, 18, 59, 0);

fn t19(s:ints) -> ints =
  let s = p(s,0,111) in let s = p(s,1,115) in let s = p(s,2,113) in let s = p(s,3,117) in let s = p(s,4,101) in let s = p(s,5,114) in
  let s = p(s,6,121) in let s = p(s,7,98) in let s = p(s,8,101) in let s = p(s,9,97) in let s = p(s,10,116) in let s = p(s,11,46) in
  let s = p(s,12,99) in let s = p(s,13,111) in let s = p(s,14,110) in let s = p(s,15,102) in let s = p(s,16,105) in let s = p(s,17,103) in
  let s = p(s,18,58) in let s = p(s,19,10) in let s = p(s,20,111) in let s = p(s,21,115) in let s = p(s,22,113) in let s = p(s,23,117) in
  let s = p(s,24,101) in let s = p(s,25,114) in let s = p(s,26,121) in let s = p(s,27,98) in let s = p(s,28,101) in let s = p(s,29,97) in
  let s = p(s,30,116) in let s = p(s,31,46) in let s = p(s,32,112) in let s = p(s,33,97) in let s = p(s,34,99) in let s = p(s,35,107) in
  let s = p(s,36,115) in let s = p(s,37,58) in let s = p(s,38,10) in let s = p(s,39,111) in let s = p(s,40,117) in let s = p(s,41,116) in
  let s = p(s,42,112) in let s = p(s,43,117) in let s = p(s,44,116) in let s = p(s,45,46) in let s = p(s,46,101) in let s = p(s,47,108) in
  let s = p(s,48,97) in let s = p(s,49,115) in let s = p(s,50,116) in let s = p(s,51,105) in let s = p(s,52,99) in let s = p(s,53,115) in
  let s = p(s,54,101) in let s = p(s,55,97) in let s = p(s,56,114) in let s = p(s,57,99) in let s = p(s,58,104) in let s = p(s,59,58) in
  let s = p(s,60,10) in let s = p(s,61,111) in let s = p(s,62,117) in let s = p(s,63,116) in let s = p(s,64,112) in let s = p(s,65,117) in
  let s = p(s,66,116) in let s = p(s,67,46) in let s = p(s,68,108) in let s = p(s,69,111) in let s = p(s,70,103) in let s = p(s,71,115) in
  let s = p(s,72,116) in let s = p(s,73,97) in let s = p(s,74,115) in let s = p(s,75,104) in let s = p(s,76,58) in let s = p(s,77,10) in
  let s = p(s,78,115) in let s = p(s,79,101) in let s = p(s,80,116) in let s = p(s,81,117) in let s = p(s,82,112) in let s = p(s,83,46) in
  let s = p(s,84,107) in let s = p(s,85,105) in let s = p(s,86,98) in let s = p(s,87,97) in let s = p(s,88,110) in let s = p(s,89,97) in
  let s = p(s,90,58) in let s = p(s,91,10) in let s = p(s,92,115) in let s = p(s,93,101) in let s = p(s,94,116) in let s = p(s,95,117) in
  let s = p(s,96,112) in let s = p(s,97,46) in let s = p(s,98,116) in let s = p(s,99,101) in let s = p(s,100,109) in let s = p(s,101,112) in
  let s = p(s,102,108) in let s = p(s,103,97) in let s = p(s,104,116) in let s = p(s,105,101) in let s = p(s,106,58) in let s = p(s,107,10) in
  let s = p(s,108,108) in let s = p(s,109,111) in let s = p(s,110,103) in let s = p(s,111,103) in let s = p(s,112,105) in let s = p(s,113,110) in
  let s = p(s,114,103) in let s = p(s,115,46) in let s = p(s,116,108) in let s = p(s,117,101) in let s = p(s,118,118) in let s = p(s,119,101) in
  let s = p(s,120,108) in let s = p(s,121,58) in let s = p(s,122,10) in let s = p(s,123,108) in let s = p(s,124,111) in let s = p(s,125,103) in
  let s = p(s,126,103) in let s = p(s,127,105) in let s = p(s,128,110) in let s = p(s,129,103) in let s = p(s,130,46) in let s = p(s,131,116) in
  let s = p(s,132,111) in let s = p(s,133,95) in let s = p(s,134,102) in let s = p(s,135,105) in let s = p(s,136,108) in let s = p(s,137,101) in
  let s = p(s,138,115) in let s = p(s,139,58) in let s = p(s,140,10) in let s = p(s,141,110) in let s = p(s,142,97) in let s = p(s,143,109) in
  let s = p(s,144,101) in let s = p(s,145,58) in let s = p(s,146,10) in let s = p(s,147,116) in let s = p(s,148,97) in let s = p(s,149,103) in
  let s = p(s,150,115) in let s = p(s,151,58) in let s = p(s,152,10) in let s = p(s,153,102) in let s = p(s,154,105) in let s = p(s,155,101) in
  let s = p(s,156,108) in let s = p(s,157,100) in let s = p(s,158,115) in let s = p(s,159,58) in let s = p(s,160,10) in let s = p(s,161,113) in
  let s = p(s,162,117) in let s = p(s,163,101) in let s = p(s,164,117) in let s = p(s,165,101) in let s = p(s,166,46) in let s = p(s,167,109) in
  let s = p(s,168,101) in let s = p(s,169,109) in let s = p(s,170,58) in let s = p(s,171,10) in
  run_case(s, 19, 172, 0);

fn t20(s:ints) -> ints =
  let s = p(s,0,102) in let s = p(s,1,105) in let s = p(s,2,108) in let s = p(s,3,101) in let s = p(s,4,98) in let s = p(s,5,101) in
  let s = p(s,6,97) in let s = p(s,7,116) in let s = p(s,8,46) in let s = p(s,9,105) in let s = p(s,10,110) in let s = p(s,11,112) in
  let s = p(s,12,117) in let s = p(s,13,116) in let s = p(s,14,115) in let s = p(s,15,58) in let s = p(s,16,10) in
  run_case(s, 20, 17, 5);

fn t21(s:ints) -> ints =
  let s = p(s,0,109) in let s = p(s,1,101) in let s = p(s,2,116) in let s = p(s,3,114) in let s = p(s,4,105) in let s = p(s,5,99) in
  let s = p(s,6,98) in let s = p(s,7,101) in let s = p(s,8,97) in let s = p(s,9,116) in let s = p(s,10,46) in let s = p(s,11,109) in
  let s = p(s,12,111) in let s = p(s,13,100) in let s = p(s,14,117) in let s = p(s,15,108) in let s = p(s,16,101) in let s = p(s,17,115) in
  let s = p(s,18,58) in let s = p(s,19,10) in
  run_case(s, 21, 20, 5);

fn t22(s:ints) -> ints =
  let s = p(s,0,111) in let s = p(s,1,115) in let s = p(s,2,113) in let s = p(s,3,117) in let s = p(s,4,101) in let s = p(s,5,114) in
  let s = p(s,6,121) in let s = p(s,7,98) in let s = p(s,8,101) in let s = p(s,9,97) in let s = p(s,10,116) in let s = p(s,11,46) in
  let s = p(s,12,117) in let s = p(s,13,110) in let s = p(s,14,107) in let s = p(s,15,110) in let s = p(s,16,111) in let s = p(s,17,119) in
  let s = p(s,18,110) in let s = p(s,19,58) in let s = p(s,20,10) in
  run_case(s, 22, 21, 5);

fn t23(s:ints) -> ints =
  let s = p(s,0,111) in let s = p(s,1,117) in let s = p(s,2,116) in let s = p(s,3,112) in let s = p(s,4,117) in let s = p(s,5,116) in
  let s = p(s,6,46) in let s = p(s,7,99) in let s = p(s,8,111) in let s = p(s,9,110) in let s = p(s,10,115) in let s = p(s,11,111) in
  let s = p(s,12,108) in let s = p(s,13,101) in let s = p(s,14,58) in let s = p(s,15,10) in
  run_case(s, 23, 16, 5);

fn t24(s:ints) -> ints =
  let s = p(s,0,109) in let s = p(s,1,111) in let s = p(s,2,110) in let s = p(s,3,105) in let s = p(s,4,116) in let s = p(s,5,111) in
  let s = p(s,6,114) in let s = p(s,7,105) in let s = p(s,8,110) in let s = p(s,9,103) in let s = p(s,10,58) in let s = p(s,11,10) in
  run_case(s, 24, 12, 5);

fn t25(s:ints) -> ints =
  let s = p(s,0,120) in let s = p(s,1,120) in let s = p(s,2,120) in let s = p(s,3,120) in let s = p(s,4,120) in let s = p(s,5,120) in
  let s = p(s,6,120) in let s = p(s,7,120) in let s = p(s,8,120) in let s = p(s,9,120) in let s = p(s,10,120) in let s = p(s,11,120) in
  let s = p(s,12,120) in let s = p(s,13,120) in let s = p(s,14,120) in let s = p(s,15,120) in let s = p(s,16,120) in let s = p(s,17,120) in
  let s = p(s,18,120) in let s = p(s,19,120) in let s = p(s,20,120) in let s = p(s,21,120) in let s = p(s,22,120) in let s = p(s,23,120) in
  let s = p(s,24,120) in let s = p(s,25,120) in let s = p(s,26,120) in let s = p(s,27,120) in let s = p(s,28,120) in let s = p(s,29,120) in
  let s = p(s,30,120) in let s = p(s,31,120) in let s = p(s,32,58) in let s = p(s,33,10) in
  run_case(s, 25, 34, 5);

fn t26(s:ints) -> ints =
  let s = p(s,0,110) in let s = p(s,1,97) in let s = p(s,2,109) in let s = p(s,3,101) in let s = p(s,4,58) in let s = p(s,5,32) in
  let s = p(s,6,97) in let s = p(s,7,10) in let s = p(s,8,110) in let s = p(s,9,97) in let s = p(s,10,109) in let s = p(s,11,101) in
  let s = p(s,12,58) in let s = p(s,13,32) in let s = p(s,14,98) in let s = p(s,15,10) in
  run_case(s, 26, 16, 6);

fn t27(s:ints) -> ints =
  let s = p(s,0,116) in let s = p(s,1,97) in let s = p(s,2,103) in let s = p(s,3,115) in let s = p(s,4,58) in let s = p(s,5,32) in
  let s = p(s,6,91) in let s = p(s,7,93) in let s = p(s,8,10) in let s = p(s,9,110) in let s = p(s,10,97) in let s = p(s,11,109) in
  let s = p(s,12,101) in let s = p(s,13,58) in let s = p(s,14,32) in let s = p(s,15,97) in let s = p(s,16,10) in let s = p(s,17,116) in
  let s = p(s,18,97) in let s = p(s,19,103) in let s = p(s,20,115) in let s = p(s,21,58) in let s = p(s,22,32) in let s = p(s,23,91) in
  let s = p(s,24,93) in let s = p(s,25,10) in
  run_case(s, 27, 26, 6);

fn t28(s:ints) -> ints =
  let s = p(s,0,111) in let s = p(s,1,115) in let s = p(s,2,113) in let s = p(s,3,117) in let s = p(s,4,101) in let s = p(s,5,114) in
  let s = p(s,6,121) in let s = p(s,7,98) in let s = p(s,8,101) in let s = p(s,9,97) in let s = p(s,10,116) in let s = p(s,11,46) in
  let s = p(s,12,99) in let s = p(s,13,111) in let s = p(s,14,110) in let s = p(s,15,102) in let s = p(s,16,105) in let s = p(s,17,103) in
  let s = p(s,18,58) in let s = p(s,19,10) in let s = p(s,20,32) in let s = p(s,21,32) in let s = p(s,22,97) in let s = p(s,23,58) in
  let s = p(s,24,32) in let s = p(s,25,49) in let s = p(s,26,10) in let s = p(s,27,111) in let s = p(s,28,115) in let s = p(s,29,113) in
  let s = p(s,30,117) in let s = p(s,31,101) in let s = p(s,32,114) in let s = p(s,33,121) in let s = p(s,34,98) in let s = p(s,35,101) in
  let s = p(s,36,97) in let s = p(s,37,116) in let s = p(s,38,46) in let s = p(s,39,99) in let s = p(s,40,111) in let s = p(s,41,110) in
  let s = p(s,42,102) in let s = p(s,43,105) in let s = p(s,44,103) in let s = p(s,45,58) in let s = p(s,46,10) in let s = p(s,47,32) in
  let s = p(s,48,32) in let s = p(s,49,98) in let s = p(s,50,58) in let s = p(s,51,32) in let s = p(s,52,50) in let s = p(s,53,10) in
  run_case(s, 28, 54, 6);

fn t29(s:ints) -> ints =
  let s = p(s,0,108) in let s = p(s,1,111) in let s = p(s,2,103) in let s = p(s,3,103) in let s = p(s,4,105) in let s = p(s,5,110) in
  let s = p(s,6,103) in let s = p(s,7,46) in let s = p(s,8,108) in let s = p(s,9,101) in let s = p(s,10,118) in let s = p(s,11,101) in
  let s = p(s,12,108) in let s = p(s,13,58) in let s = p(s,14,32) in let s = p(s,15,105) in let s = p(s,16,110) in let s = p(s,17,102) in
  let s = p(s,18,111) in let s = p(s,19,10) in let s = p(s,20,108) in let s = p(s,21,111) in let s = p(s,22,103) in let s = p(s,23,103) in
  let s = p(s,24,105) in let s = p(s,25,110) in let s = p(s,26,103) in let s = p(s,27,46) in let s = p(s,28,108) in let s = p(s,29,101) in
  let s = p(s,30,118) in let s = p(s,31,101) in let s = p(s,32,108) in let s = p(s,33,58) in let s = p(s,34,32) in let s = p(s,35,119) in
  let s = p(s,36,97) in let s = p(s,37,114) in let s = p(s,38,110) in let s = p(s,39,10) in
  run_case(s, 29, 40, 6);

fn t30(s:ints) -> ints =
  let s = p(s,0,113) in let s = p(s,1,117) in let s = p(s,2,101) in let s = p(s,3,117) in let s = p(s,4,101) in let s = p(s,5,46) in
  let s = p(s,6,109) in let s = p(s,7,101) in let s = p(s,8,109) in let s = p(s,9,58) in let s = p(s,10,13) in let s = p(s,11,10) in
  let s = p(s,12,113) in let s = p(s,13,117) in let s = p(s,14,101) in let s = p(s,15,117) in let s = p(s,16,101) in let s = p(s,17,46) in
  let s = p(s,18,109) in let s = p(s,19,101) in let s = p(s,20,109) in let s = p(s,21,58) in let s = p(s,22,13) in let s = p(s,23,10) in
  run_case(s, 30, 24, 6);

fn t31(s:ints) -> ints =
  let s = p(s,0,9) in let s = p(s,1,110) in let s = p(s,2,97) in let s = p(s,3,109) in let s = p(s,4,101) in let s = p(s,5,58) in
  let s = p(s,6,32) in let s = p(s,7,97) in let s = p(s,8,10) in
  run_case(s, 31, 9, 2);

fn t32(s:ints) -> ints =
  let s = p(s,0,110) in let s = p(s,1,97) in let s = p(s,2,109) in let s = p(s,3,101) in let s = p(s,4,58) in let s = p(s,5,9) in
  let s = p(s,6,118) in let s = p(s,7,97) in let s = p(s,8,108) in let s = p(s,9,117) in let s = p(s,10,101) in let s = p(s,11,10) in
  run_case(s, 32, 12, 2);

fn t33(s:ints) -> ints =
  let s = p(s,0,111) in let s = p(s,1,115) in let s = p(s,2,113) in let s = p(s,3,117) in let s = p(s,4,101) in let s = p(s,5,114) in
  let s = p(s,6,121) in let s = p(s,7,98) in let s = p(s,8,101) in let s = p(s,9,97) in let s = p(s,10,116) in let s = p(s,11,46) in
  let s = p(s,12,99) in let s = p(s,13,111) in let s = p(s,14,110) in let s = p(s,15,102) in let s = p(s,16,105) in let s = p(s,17,103) in
  let s = p(s,18,58) in let s = p(s,19,10) in let s = p(s,20,9) in let s = p(s,21,112) in let s = p(s,22,97) in let s = p(s,23,116) in
  let s = p(s,24,104) in let s = p(s,25,58) in let s = p(s,26,32) in let s = p(s,27,47) in let s = p(s,28,116) in let s = p(s,29,109) in
  let s = p(s,30,112) in let s = p(s,31,10) in
  run_case(s, 33, 32, 2);

fn t34(s:ints) -> ints =
  let s = p(s,0,110) in let s = p(s,1,97) in let s = p(s,2,109) in let s = p(s,3,101) in let s = p(s,4,58) in let s = p(s,5,32) in
  let s = p(s,6,97) in let s = p(s,7,0) in let s = p(s,8,10) in
  run_case(s, 34, 9, 1);

fn t35(s:ints) -> ints =
  let s = p(s,0,7) in let s = p(s,1,110) in let s = p(s,2,97) in let s = p(s,3,109) in let s = p(s,4,101) in let s = p(s,5,58) in
  let s = p(s,6,32) in let s = p(s,7,97) in let s = p(s,8,10) in
  run_case(s, 35, 9, 1);

fn t36(s:ints) -> ints =
  let s = p(s,0,110) in let s = p(s,1,97) in let s = p(s,2,109) in let s = p(s,3,101) in let s = p(s,4,58) in let s = p(s,5,32) in
  let s = p(s,6,97) in let s = p(s,7,27) in let s = p(s,8,91) in let s = p(s,9,48) in let s = p(s,10,109) in let s = p(s,11,10) in
  run_case(s, 36, 12, 1);

fn t37(s:ints) -> ints =
  let s = p(s,0,110) in let s = p(s,1,97) in let s = p(s,2,109) in let s = p(s,3,101) in let s = p(s,4,58) in let s = p(s,5,32) in
  let s = p(s,6,97) in let s = p(s,7,127) in let s = p(s,8,10) in
  run_case(s, 37, 9, 1);

fn t38(s:ints) -> ints =
  let s = p(s,0,110) in let s = p(s,1,97) in let s = p(s,2,109) in let s = p(s,3,101) in let s = p(s,4,58) in let s = p(s,5,32) in
  let s = p(s,6,97) in let s = p(s,7,13) in
  run_case(s, 38, 8, 7);

fn t39(s:ints) -> ints =
  let s = p(s,0,110) in let s = p(s,1,97) in let s = p(s,2,109) in let s = p(s,3,101) in let s = p(s,4,58) in let s = p(s,5,32) in
  let s = p(s,6,97) in let s = p(s,7,13) in let s = p(s,8,98) in let s = p(s,9,58) in let s = p(s,10,32) in let s = p(s,11,49) in
  let s = p(s,12,10) in
  run_case(s, 39, 13, 7);

fn t40(s:ints) -> ints =
  run_case(s, 40, 0, 8);

fn t41(s:ints) -> ints =
  let s = p(s,0,35) in let s = p(s,1,32) in let s = p(s,2,111) in let s = p(s,3,110) in let s = p(s,4,108) in let s = p(s,5,121) in
  let s = p(s,6,32) in let s = p(s,7,99) in let s = p(s,8,111) in let s = p(s,9,109) in let s = p(s,10,109) in let s = p(s,11,101) in
  let s = p(s,12,110) in let s = p(s,13,116) in let s = p(s,14,10) in let s = p(s,15,32) in let s = p(s,16,32) in let s = p(s,17,32) in
  let s = p(s,18,10) in
  run_case(s, 41, 19, 8);

fn t42(s:ints) -> ints =
  let s = p(s,0,110) in let s = p(s,1,97) in let s = p(s,2,109) in let s = p(s,3,101) in let s = p(s,4,10) in
  run_case(s, 42, 5, 4);

fn t43(s:ints) -> ints =
  let s = p(s,0,58) in let s = p(s,1,98) in let s = p(s,2,97) in let s = p(s,3,100) in let s = p(s,4,10) in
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
  wr(s, 7, 1330860354);

fn main(s:ints) -> ints =
  finish_main(iterate(sum_pass_step, 44, wr(run_all_d(run_all_c(run_all_b(run_all_a(s)))), 1, 0), 0));
