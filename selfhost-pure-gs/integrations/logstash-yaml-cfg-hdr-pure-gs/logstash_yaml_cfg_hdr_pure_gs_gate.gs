// logstash_yaml_cfg_hdr_pure_gs_gate.gs
// Pure-GS zero-libc ELF64 validator for Elastic Logstash logstash.yml config headers.
// Allowlisted top-level keys (12):
//   1  node.name             (bit 1)
//   2  path.data             (bit 2)
//   3  path.logs             (bit 4)
//   4  path.config           (bit 8)
//   5  pipeline.workers      (bit 16)
//   6  pipeline.batch.size   (bit 32)
//   7  pipeline.batch.delay  (bit 64)
//   8  http.host             (bit 128)
//   9  http.port             (bit 256)
//  10  log.level             (bit 512)
//  11  queue.type            (bit 1024)
//  12  monitoring.enabled    (bit 2048)
// Magic header: 0x4C53594D ("LSYM" = 1280530765)

fn rd(s:ints, i:int) -> int = ints_get(s, i, 0);
fn wr(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn is_key_char(c:int) -> int =
  ((c >= 97) && (c <= 122)) ? 1 :
  ((c >= 65) && (c <= 90)) ? 1 :
  ((c >= 48) && (c <= 57)) ? 1 :
  (c == 95) ? 1 :
  (c == 45) ? 1 :
  (c == 46) ? 1 : 0;

fn kb(s:ints, j:int) -> int = rd(s, 216 + j);

fn is_k1(s:ints, l:int) -> int =
  (l != 9) ? 0 :
  ((kb(s,0)==110)&&(kb(s,1)==111)&&(kb(s,2)==100)&&(kb(s,3)==101)&&(kb(s,4)==46)&&
   (kb(s,5)==110)&&(kb(s,6)==97)&&(kb(s,7)==109)&&(kb(s,8)==101)) ? 1 : 0;

fn is_k2(s:ints, l:int) -> int =
  (l != 9) ? 0 :
  ((kb(s,0)==112)&&(kb(s,1)==97)&&(kb(s,2)==116)&&(kb(s,3)==104)&&(kb(s,4)==46)&&
   (kb(s,5)==100)&&(kb(s,6)==97)&&(kb(s,7)==116)&&(kb(s,8)==97)) ? 1 : 0;

fn is_k3(s:ints, l:int) -> int =
  (l != 9) ? 0 :
  ((kb(s,0)==112)&&(kb(s,1)==97)&&(kb(s,2)==116)&&(kb(s,3)==104)&&(kb(s,4)==46)&&
   (kb(s,5)==108)&&(kb(s,6)==111)&&(kb(s,7)==103)&&(kb(s,8)==115)) ? 1 : 0;

fn is_k4(s:ints, l:int) -> int =
  (l != 11) ? 0 :
  ((kb(s,0)==112)&&(kb(s,1)==97)&&(kb(s,2)==116)&&(kb(s,3)==104)&&(kb(s,4)==46)&&
   (kb(s,5)==99)&&(kb(s,6)==111)&&(kb(s,7)==110)&&(kb(s,8)==102)&&(kb(s,9)==105)&&
   (kb(s,10)==103)) ? 1 : 0;

fn is_k5(s:ints, l:int) -> int =
  (l != 16) ? 0 :
  ((kb(s,0)==112)&&(kb(s,1)==105)&&(kb(s,2)==112)&&(kb(s,3)==101)&&(kb(s,4)==108)&&
   (kb(s,5)==105)&&(kb(s,6)==110)&&(kb(s,7)==101)&&(kb(s,8)==46)&&(kb(s,9)==119)&&
   (kb(s,10)==111)&&(kb(s,11)==114)&&(kb(s,12)==107)&&(kb(s,13)==101)&&(kb(s,14)==114)&&
   (kb(s,15)==115)) ? 1 : 0;

fn is_k6(s:ints, l:int) -> int =
  (l != 19) ? 0 :
  ((kb(s,0)==112)&&(kb(s,1)==105)&&(kb(s,2)==112)&&(kb(s,3)==101)&&(kb(s,4)==108)&&
   (kb(s,5)==105)&&(kb(s,6)==110)&&(kb(s,7)==101)&&(kb(s,8)==46)&&(kb(s,9)==98)&&
   (kb(s,10)==97)&&(kb(s,11)==116)&&(kb(s,12)==99)&&(kb(s,13)==104)&&(kb(s,14)==46)&&
   (kb(s,15)==115)&&(kb(s,16)==105)&&(kb(s,17)==122)&&(kb(s,18)==101)) ? 1 : 0;

fn is_k7(s:ints, l:int) -> int =
  (l != 20) ? 0 :
  ((kb(s,0)==112)&&(kb(s,1)==105)&&(kb(s,2)==112)&&(kb(s,3)==101)&&(kb(s,4)==108)&&
   (kb(s,5)==105)&&(kb(s,6)==110)&&(kb(s,7)==101)&&(kb(s,8)==46)&&(kb(s,9)==98)&&
   (kb(s,10)==97)&&(kb(s,11)==116)&&(kb(s,12)==99)&&(kb(s,13)==104)&&(kb(s,14)==46)&&
   (kb(s,15)==100)&&(kb(s,16)==101)&&(kb(s,17)==108)&&(kb(s,18)==97)&&(kb(s,19)==121)) ? 1 : 0;

fn is_k8(s:ints, l:int) -> int =
  (l != 9) ? 0 :
  ((kb(s,0)==104)&&(kb(s,1)==116)&&(kb(s,2)==116)&&(kb(s,3)==112)&&(kb(s,4)==46)&&
   (kb(s,5)==104)&&(kb(s,6)==111)&&(kb(s,7)==115)&&(kb(s,8)==116)) ? 1 : 0;

fn is_k9(s:ints, l:int) -> int =
  (l != 9) ? 0 :
  ((kb(s,0)==104)&&(kb(s,1)==116)&&(kb(s,2)==116)&&(kb(s,3)==112)&&(kb(s,4)==46)&&
   (kb(s,5)==112)&&(kb(s,6)==111)&&(kb(s,7)==114)&&(kb(s,8)==116)) ? 1 : 0;

fn is_k10(s:ints, l:int) -> int =
  (l != 9) ? 0 :
  ((kb(s,0)==108)&&(kb(s,1)==111)&&(kb(s,2)==103)&&(kb(s,3)==46)&&(kb(s,4)==108)&&
   (kb(s,5)==101)&&(kb(s,6)==118)&&(kb(s,7)==101)&&(kb(s,8)==108)) ? 1 : 0;

fn is_k11(s:ints, l:int) -> int =
  (l != 10) ? 0 :
  ((kb(s,0)==113)&&(kb(s,1)==117)&&(kb(s,2)==101)&&(kb(s,3)==117)&&(kb(s,4)==101)&&
   (kb(s,5)==46)&&(kb(s,6)==116)&&(kb(s,7)==121)&&(kb(s,8)==112)&&(kb(s,9)==101)) ? 1 : 0;

fn is_k12(s:ints, l:int) -> int =
  (l != 18) ? 0 :
  ((kb(s,0)==109)&&(kb(s,1)==111)&&(kb(s,2)==110)&&(kb(s,3)==105)&&(kb(s,4)==116)&&
   (kb(s,5)==111)&&(kb(s,6)==114)&&(kb(s,7)==105)&&(kb(s,8)==110)&&(kb(s,9)==103)&&
   (kb(s,10)==46)&&(kb(s,11)==101)&&(kb(s,12)==110)&&(kb(s,13)==97)&&(kb(s,14)==98)&&
   (kb(s,15)==108)&&(kb(s,16)==101)&&(kb(s,17)==100)) ? 1 : 0;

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
       (is_key_char(c) == 1) ? ((klen >= 28) ? 5 : 0) : 3) :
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
    ((new_err == 0) && (mode == 1) && (is_key_char(c) == 1) && (c != 58) && (klen < 28)) ? (216 + klen) :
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
  let s = p(s,0,110) in let s = p(s,1,111) in let s = p(s,2,100) in let s = p(s,3,101) in let s = p(s,4,46) in let s = p(s,5,110) in
  let s = p(s,6,97) in let s = p(s,7,109) in let s = p(s,8,101) in let s = p(s,9,58) in
  run_case(s, 0, 10, 0);

fn t1(s:ints) -> ints =
  let s = p(s,0,112) in let s = p(s,1,97) in let s = p(s,2,116) in let s = p(s,3,104) in let s = p(s,4,46) in let s = p(s,5,100) in
  let s = p(s,6,97) in let s = p(s,7,116) in let s = p(s,8,97) in let s = p(s,9,58) in
  run_case(s, 1, 10, 0);

fn t2(s:ints) -> ints =
  let s = p(s,0,112) in let s = p(s,1,97) in let s = p(s,2,116) in let s = p(s,3,104) in let s = p(s,4,46) in let s = p(s,5,108) in
  let s = p(s,6,111) in let s = p(s,7,103) in let s = p(s,8,115) in let s = p(s,9,58) in let s = p(s,10,10) in
  run_case(s, 2, 11, 0);

fn t3(s:ints) -> ints =
  let s = p(s,0,112) in let s = p(s,1,97) in let s = p(s,2,116) in let s = p(s,3,104) in let s = p(s,4,46) in let s = p(s,5,99) in
  let s = p(s,6,111) in let s = p(s,7,110) in let s = p(s,8,102) in let s = p(s,9,105) in let s = p(s,10,103) in let s = p(s,11,58) in
  let s = p(s,12,10) in
  run_case(s, 3, 13, 0);

fn t4(s:ints) -> ints =
  let s = p(s,0,112) in let s = p(s,1,105) in let s = p(s,2,112) in let s = p(s,3,101) in let s = p(s,4,108) in let s = p(s,5,105) in
  let s = p(s,6,110) in let s = p(s,7,101) in let s = p(s,8,46) in let s = p(s,9,119) in let s = p(s,10,111) in let s = p(s,11,114) in
  let s = p(s,12,107) in let s = p(s,13,101) in let s = p(s,14,114) in let s = p(s,15,115) in let s = p(s,16,58) in let s = p(s,17,10) in
  run_case(s, 4, 18, 0);

fn t5(s:ints) -> ints =
  let s = p(s,0,112) in let s = p(s,1,105) in let s = p(s,2,112) in let s = p(s,3,101) in let s = p(s,4,108) in let s = p(s,5,105) in
  let s = p(s,6,110) in let s = p(s,7,101) in let s = p(s,8,46) in let s = p(s,9,98) in let s = p(s,10,97) in let s = p(s,11,116) in
  let s = p(s,12,99) in let s = p(s,13,104) in let s = p(s,14,46) in let s = p(s,15,115) in let s = p(s,16,105) in let s = p(s,17,122) in
  let s = p(s,18,101) in let s = p(s,19,58) in let s = p(s,20,10) in
  run_case(s, 5, 21, 0);

fn t6(s:ints) -> ints =
  let s = p(s,0,112) in let s = p(s,1,105) in let s = p(s,2,112) in let s = p(s,3,101) in let s = p(s,4,108) in let s = p(s,5,105) in
  let s = p(s,6,110) in let s = p(s,7,101) in let s = p(s,8,46) in let s = p(s,9,98) in let s = p(s,10,97) in let s = p(s,11,116) in
  let s = p(s,12,99) in let s = p(s,13,104) in let s = p(s,14,46) in let s = p(s,15,100) in let s = p(s,16,101) in let s = p(s,17,108) in
  let s = p(s,18,97) in let s = p(s,19,121) in let s = p(s,20,58) in let s = p(s,21,10) in
  run_case(s, 6, 22, 0);

fn t7(s:ints) -> ints =
  let s = p(s,0,104) in let s = p(s,1,116) in let s = p(s,2,116) in let s = p(s,3,112) in let s = p(s,4,46) in let s = p(s,5,104) in
  let s = p(s,6,111) in let s = p(s,7,115) in let s = p(s,8,116) in let s = p(s,9,58) in let s = p(s,10,10) in
  run_case(s, 7, 11, 0);

fn t8(s:ints) -> ints =
  let s = p(s,0,104) in let s = p(s,1,116) in let s = p(s,2,116) in let s = p(s,3,112) in let s = p(s,4,46) in let s = p(s,5,112) in
  let s = p(s,6,111) in let s = p(s,7,114) in let s = p(s,8,116) in let s = p(s,9,58) in let s = p(s,10,32) in let s = p(s,11,57) in
  let s = p(s,12,54) in let s = p(s,13,48) in let s = p(s,14,48) in let s = p(s,15,10) in
  run_case(s, 8, 16, 0);

fn t9(s:ints) -> ints =
  let s = p(s,0,108) in let s = p(s,1,111) in let s = p(s,2,103) in let s = p(s,3,46) in let s = p(s,4,108) in let s = p(s,5,101) in
  let s = p(s,6,118) in let s = p(s,7,101) in let s = p(s,8,108) in let s = p(s,9,58) in let s = p(s,10,32) in let s = p(s,11,105) in
  let s = p(s,12,110) in let s = p(s,13,102) in let s = p(s,14,111) in let s = p(s,15,10) in
  run_case(s, 9, 16, 0);

fn t10(s:ints) -> ints =
  let s = p(s,0,113) in let s = p(s,1,117) in let s = p(s,2,101) in let s = p(s,3,117) in let s = p(s,4,101) in let s = p(s,5,46) in
  let s = p(s,6,116) in let s = p(s,7,121) in let s = p(s,8,112) in let s = p(s,9,101) in let s = p(s,10,58) in let s = p(s,11,32) in
  let s = p(s,12,109) in let s = p(s,13,101) in let s = p(s,14,109) in let s = p(s,15,111) in let s = p(s,16,114) in let s = p(s,17,121) in
  let s = p(s,18,10) in
  run_case(s, 10, 19, 0);

fn t11(s:ints) -> ints =
  let s = p(s,0,109) in let s = p(s,1,111) in let s = p(s,2,110) in let s = p(s,3,105) in let s = p(s,4,116) in let s = p(s,5,111) in
  let s = p(s,6,114) in let s = p(s,7,105) in let s = p(s,8,110) in let s = p(s,9,103) in let s = p(s,10,46) in let s = p(s,11,101) in
  let s = p(s,12,110) in let s = p(s,13,97) in let s = p(s,14,98) in let s = p(s,15,108) in let s = p(s,16,101) in let s = p(s,17,100) in
  let s = p(s,18,58) in let s = p(s,19,32) in let s = p(s,20,116) in let s = p(s,21,114) in let s = p(s,22,117) in let s = p(s,23,101) in
  let s = p(s,24,10) in
  run_case(s, 11, 25, 0);

fn t12(s:ints) -> ints =
  let s = p(s,0,110) in let s = p(s,1,111) in let s = p(s,2,100) in let s = p(s,3,101) in let s = p(s,4,46) in let s = p(s,5,110) in
  let s = p(s,6,97) in let s = p(s,7,109) in let s = p(s,8,101) in let s = p(s,9,58) in let s = p(s,10,13) in let s = p(s,11,10) in
  run_case(s, 12, 12, 0);

fn t13(s:ints) -> ints =
  let s = p(s,0,104) in let s = p(s,1,116) in let s = p(s,2,116) in let s = p(s,3,112) in let s = p(s,4,46) in let s = p(s,5,104) in
  let s = p(s,6,111) in let s = p(s,7,115) in let s = p(s,8,116) in let s = p(s,9,58) in let s = p(s,10,13) in let s = p(s,11,10) in
  let s = p(s,12,104) in let s = p(s,13,116) in let s = p(s,14,116) in let s = p(s,15,112) in let s = p(s,16,46) in let s = p(s,17,112) in
  let s = p(s,18,111) in let s = p(s,19,114) in let s = p(s,20,116) in let s = p(s,21,58) in let s = p(s,22,13) in let s = p(s,23,10) in
  run_case(s, 13, 24, 0);

fn t14(s:ints) -> ints =
  let s = p(s,0,35) in let s = p(s,1,32) in let s = p(s,2,99) in let s = p(s,3,111) in let s = p(s,4,109) in let s = p(s,5,109) in
  let s = p(s,6,101) in let s = p(s,7,110) in let s = p(s,8,116) in let s = p(s,9,10) in let s = p(s,10,110) in let s = p(s,11,111) in
  let s = p(s,12,100) in let s = p(s,13,101) in let s = p(s,14,46) in let s = p(s,15,110) in let s = p(s,16,97) in let s = p(s,17,109) in
  let s = p(s,18,101) in let s = p(s,19,58) in let s = p(s,20,32) in let s = p(s,21,111) in let s = p(s,22,107) in let s = p(s,23,10) in
  run_case(s, 14, 24, 0);

fn t15(s:ints) -> ints =
  let s = p(s,0,112) in let s = p(s,1,97) in let s = p(s,2,116) in let s = p(s,3,104) in let s = p(s,4,46) in let s = p(s,5,100) in
  let s = p(s,6,97) in let s = p(s,7,116) in let s = p(s,8,97) in let s = p(s,9,58) in let s = p(s,10,10) in let s = p(s,11,32) in
  let s = p(s,12,32) in let s = p(s,13,45) in let s = p(s,14,32) in let s = p(s,15,47) in let s = p(s,16,118) in let s = p(s,17,97) in
  let s = p(s,18,114) in let s = p(s,19,47) in let s = p(s,20,108) in let s = p(s,21,105) in let s = p(s,22,98) in let s = p(s,23,10) in
  run_case(s, 15, 24, 0);

fn t16(s:ints) -> ints =
  let s = p(s,0,104) in let s = p(s,1,116) in let s = p(s,2,116) in let s = p(s,3,112) in let s = p(s,4,46) in let s = p(s,5,104) in
  let s = p(s,6,111) in let s = p(s,7,115) in let s = p(s,8,116) in let s = p(s,9,58) in let s = p(s,10,10) in let s = p(s,11,32) in
  let s = p(s,12,32) in let s = p(s,13,98) in let s = p(s,14,105) in let s = p(s,15,110) in let s = p(s,16,100) in let s = p(s,17,58) in
  let s = p(s,18,32) in let s = p(s,19,48) in let s = p(s,20,10) in
  run_case(s, 16, 21, 0);

fn t17(s:ints) -> ints =
  let s = p(s,0,108) in let s = p(s,1,111) in let s = p(s,2,103) in let s = p(s,3,46) in let s = p(s,4,108) in let s = p(s,5,101) in
  let s = p(s,6,118) in let s = p(s,7,101) in let s = p(s,8,108) in let s = p(s,9,58) in let s = p(s,10,32) in let s = p(s,11,35) in
  let s = p(s,12,32) in let s = p(s,13,99) in let s = p(s,14,10) in let s = p(s,15,32) in let s = p(s,16,32) in let s = p(s,17,105) in
  let s = p(s,18,110) in let s = p(s,19,102) in let s = p(s,20,111) in let s = p(s,21,10) in
  run_case(s, 17, 22, 0);

fn t18(s:ints) -> ints =
  let s = p(s,0,10) in let s = p(s,1,10) in let s = p(s,2,35) in let s = p(s,3,32) in let s = p(s,4,99) in let s = p(s,5,10) in
  let s = p(s,6,110) in let s = p(s,7,111) in let s = p(s,8,100) in let s = p(s,9,101) in let s = p(s,10,46) in let s = p(s,11,110) in
  let s = p(s,12,97) in let s = p(s,13,109) in let s = p(s,14,101) in let s = p(s,15,58) in let s = p(s,16,32) in let s = p(s,17,111) in
  let s = p(s,18,107) in
  run_case(s, 18, 19, 0);

fn t19(s:ints) -> ints =
  let s = p(s,0,110) in let s = p(s,1,111) in let s = p(s,2,100) in let s = p(s,3,101) in let s = p(s,4,46) in let s = p(s,5,110) in
  let s = p(s,6,97) in let s = p(s,7,109) in let s = p(s,8,101) in let s = p(s,9,58) in let s = p(s,10,32) in let s = p(s,11,111) in
  let s = p(s,12,107) in let s = p(s,13,10) in let s = p(s,14,32) in let s = p(s,15,32) in let s = p(s,16,32) in let s = p(s,17,35) in
  let s = p(s,18,32) in let s = p(s,19,99) in let s = p(s,20,10) in let s = p(s,21,32) in let s = p(s,22,32) in let s = p(s,23,97) in
  let s = p(s,24,58) in let s = p(s,25,32) in let s = p(s,26,49) in let s = p(s,27,10) in
  run_case(s, 19, 28, 0);

fn t20(s:ints) -> ints =
  let s = p(s,0,112) in let s = p(s,1,97) in let s = p(s,2,116) in let s = p(s,3,104) in let s = p(s,4,46) in let s = p(s,5,100) in
  let s = p(s,6,97) in let s = p(s,7,116) in let s = p(s,8,97) in let s = p(s,9,58) in let s = p(s,10,10) in let s = p(s,11,112) in
  let s = p(s,12,97) in let s = p(s,13,116) in let s = p(s,14,104) in let s = p(s,15,46) in let s = p(s,16,108) in let s = p(s,17,111) in
  let s = p(s,18,103) in let s = p(s,19,115) in let s = p(s,20,58) in let s = p(s,21,10) in
  run_case(s, 20, 22, 0);

fn t21(s:ints) -> ints =
  let s = p(s,0,112) in let s = p(s,1,105) in let s = p(s,2,112) in let s = p(s,3,101) in let s = p(s,4,108) in let s = p(s,5,105) in
  let s = p(s,6,110) in let s = p(s,7,101) in let s = p(s,8,46) in let s = p(s,9,119) in let s = p(s,10,111) in let s = p(s,11,114) in
  let s = p(s,12,107) in let s = p(s,13,101) in let s = p(s,14,114) in let s = p(s,15,115) in let s = p(s,16,58) in let s = p(s,17,10) in
  let s = p(s,18,104) in let s = p(s,19,116) in let s = p(s,20,116) in let s = p(s,21,112) in let s = p(s,22,46) in let s = p(s,23,112) in
  let s = p(s,24,111) in let s = p(s,25,114) in let s = p(s,26,116) in let s = p(s,27,58) in let s = p(s,28,10) in
  run_case(s, 21, 29, 0);

fn t22(s:ints) -> ints =
  let s = p(s,0,113) in let s = p(s,1,117) in let s = p(s,2,101) in let s = p(s,3,117) in let s = p(s,4,101) in let s = p(s,5,46) in
  let s = p(s,6,116) in let s = p(s,7,121) in let s = p(s,8,112) in let s = p(s,9,101) in let s = p(s,10,58) in let s = p(s,11,10) in
  let s = p(s,12,109) in let s = p(s,13,111) in let s = p(s,14,110) in let s = p(s,15,105) in let s = p(s,16,116) in let s = p(s,17,111) in
  let s = p(s,18,114) in let s = p(s,19,105) in let s = p(s,20,110) in let s = p(s,21,103) in let s = p(s,22,46) in let s = p(s,23,101) in
  let s = p(s,24,110) in let s = p(s,25,97) in let s = p(s,26,98) in let s = p(s,27,108) in let s = p(s,28,101) in let s = p(s,29,100) in
  let s = p(s,30,58) in let s = p(s,31,10) in
  run_case(s, 22, 32, 0);

fn t23(s:ints) -> ints =
  let s = p(s,0,112) in let s = p(s,1,97) in let s = p(s,2,116) in let s = p(s,3,104) in let s = p(s,4,46) in let s = p(s,5,99) in
  let s = p(s,6,111) in let s = p(s,7,110) in let s = p(s,8,102) in let s = p(s,9,105) in let s = p(s,10,103) in let s = p(s,11,58) in
  let s = p(s,12,10) in let s = p(s,13,108) in let s = p(s,14,111) in let s = p(s,15,103) in let s = p(s,16,46) in let s = p(s,17,108) in
  let s = p(s,18,101) in let s = p(s,19,118) in let s = p(s,20,101) in let s = p(s,21,108) in let s = p(s,22,58) in let s = p(s,23,10) in
  run_case(s, 23, 24, 0);

fn t24(s:ints) -> ints = run_case(s, 24, 0, 8);

fn t25(s:ints) -> ints =
  let s = p(s,0,35) in let s = p(s,1,32) in let s = p(s,2,99) in let s = p(s,3,111) in let s = p(s,4,109) in let s = p(s,5,109) in
  let s = p(s,6,101) in let s = p(s,7,110) in let s = p(s,8,116) in let s = p(s,9,10) in
  run_case(s, 25, 10, 8);

fn t26(s:ints) -> ints =
  let s = p(s,0,32) in let s = p(s,1,32) in let s = p(s,2,32) in let s = p(s,3,10) in
  run_case(s, 26, 4, 8);

fn t27(s:ints) -> ints =
  let s = p(s,0,110) in let s = p(s,1,111) in let s = p(s,2,100) in let s = p(s,3,101) in let s = p(s,4,46) in let s = p(s,5,110) in
  let s = p(s,6,97) in let s = p(s,7,109) in let s = p(s,8,101) in let s = p(s,9,58) in let s = p(s,10,9) in let s = p(s,11,118) in
  let s = p(s,12,97) in let s = p(s,13,108) in let s = p(s,14,10) in
  run_case(s, 27, 15, 2);

fn t28(s:ints) -> ints =
  let s = p(s,0,9) in let s = p(s,1,104) in let s = p(s,2,116) in let s = p(s,3,116) in let s = p(s,4,112) in let s = p(s,5,46) in
  let s = p(s,6,112) in let s = p(s,7,111) in let s = p(s,8,114) in let s = p(s,9,116) in let s = p(s,10,58) in let s = p(s,11,10) in
  run_case(s, 28, 12, 2);

fn t29(s:ints) -> ints =
  let s = p(s,0,110) in let s = p(s,1,111) in let s = p(s,2,100) in let s = p(s,3,101) in let s = p(s,4,46) in let s = p(s,5,110) in
  let s = p(s,6,97) in let s = p(s,7,109) in let s = p(s,8,101) in let s = p(s,9,58) in let s = p(s,10,0) in let s = p(s,11,120) in
  let s = p(s,12,10) in
  run_case(s, 29, 13, 1);

fn t30(s:ints) -> ints =
  let s = p(s,0,110) in let s = p(s,1,111) in let s = p(s,2,100) in let s = p(s,3,101) in let s = p(s,4,46) in let s = p(s,5,110) in
  let s = p(s,6,97) in let s = p(s,7,109) in let s = p(s,8,101) in let s = p(s,9,58) in let s = p(s,10,7) in let s = p(s,11,10) in
  run_case(s, 30, 12, 1);

fn t31(s:ints) -> ints =
  let s = p(s,0,110) in let s = p(s,1,111) in let s = p(s,2,100) in let s = p(s,3,101) in let s = p(s,4,46) in let s = p(s,5,110) in
  let s = p(s,6,97) in let s = p(s,7,109) in let s = p(s,8,101) in let s = p(s,9,58) in let s = p(s,10,127) in let s = p(s,11,10) in
  run_case(s, 31, 12, 1);

fn t32(s:ints) -> ints =
  let s = p(s,0,110) in let s = p(s,1,111) in let s = p(s,2,100) in let s = p(s,3,101) in let s = p(s,4,46) in let s = p(s,5,110) in
  let s = p(s,6,97) in let s = p(s,7,109) in let s = p(s,8,101) in let s = p(s,9,58) in let s = p(s,10,13) in let s = p(s,11,120) in
  run_case(s, 32, 12, 7);

fn t33(s:ints) -> ints =
  let s = p(s,0,110) in let s = p(s,1,111) in let s = p(s,2,100) in let s = p(s,3,101) in let s = p(s,4,46) in let s = p(s,5,110) in
  let s = p(s,6,97) in let s = p(s,7,109) in let s = p(s,8,101) in let s = p(s,9,58) in let s = p(s,10,13) in
  run_case(s, 33, 11, 7);

fn t34(s:ints) -> ints =
  let s = p(s,0,102) in let s = p(s,1,111) in let s = p(s,2,111) in let s = p(s,3,58) in let s = p(s,4,10) in
  run_case(s, 34, 5, 5);

fn t35(s:ints) -> ints =
  let s = p(s,0,110) in let s = p(s,1,111) in let s = p(s,2,100) in let s = p(s,3,101) in let s = p(s,4,46) in let s = p(s,5,110) in
  let s = p(s,6,97) in let s = p(s,7,109) in let s = p(s,8,101) in let s = p(s,9,115) in let s = p(s,10,58) in let s = p(s,11,10) in
  run_case(s, 35, 12, 5);

fn t36(s:ints) -> ints =
  let s = p(s,0,112) in let s = p(s,1,105) in let s = p(s,2,112) in let s = p(s,3,101) in let s = p(s,4,108) in let s = p(s,5,105) in
  let s = p(s,6,110) in let s = p(s,7,101) in let s = p(s,8,46) in let s = p(s,9,119) in let s = p(s,10,111) in let s = p(s,11,114) in
  let s = p(s,12,107) in let s = p(s,13,101) in let s = p(s,14,114) in let s = p(s,15,58) in let s = p(s,16,10) in
  run_case(s, 36, 17, 5);

fn t37(s:ints) -> ints =
  let s = p(s,0,104) in let s = p(s,1,116) in let s = p(s,2,116) in let s = p(s,3,112) in let s = p(s,4,46) in let s = p(s,5,112) in
  let s = p(s,6,111) in let s = p(s,7,114) in let s = p(s,8,116) in let s = p(s,9,115) in let s = p(s,10,58) in let s = p(s,11,10) in
  run_case(s, 37, 12, 5);

fn t38(s:ints) -> ints =
  let s = p(s,0,110) in let s = p(s,1,111) in let s = p(s,2,100) in let s = p(s,3,101) in let s = p(s,4,46) in let s = p(s,5,110) in
  let s = p(s,6,97) in let s = p(s,7,109) in let s = p(s,8,101) in let s = p(s,9,10) in
  run_case(s, 38, 10, 4);

fn t39(s:ints) -> ints =
  let s = p(s,0,104) in let s = p(s,1,116) in let s = p(s,2,116) in let s = p(s,3,112) in let s = p(s,4,46) in let s = p(s,5,112) in
  let s = p(s,6,111) in let s = p(s,7,114) in let s = p(s,8,116) in
  run_case(s, 39, 9, 4);

fn t40(s:ints) -> ints =
  let s = p(s,0,58) in let s = p(s,1,120) in let s = p(s,2,10) in
  run_case(s, 40, 3, 3);

fn t41(s:ints) -> ints =
  let s = p(s,0,104) in let s = p(s,1,116) in let s = p(s,2,116) in let s = p(s,3,112) in let s = p(s,4,32) in let s = p(s,5,112) in
  let s = p(s,6,111) in let s = p(s,7,114) in let s = p(s,8,116) in let s = p(s,9,58) in let s = p(s,10,10) in
  run_case(s, 41, 11, 3);

fn t42(s:ints) -> ints =
  let s = p(s,0,104) in let s = p(s,1,116) in let s = p(s,2,116) in let s = p(s,3,112) in let s = p(s,4,46) in let s = p(s,5,112) in
  let s = p(s,6,111) in let s = p(s,7,114) in let s = p(s,8,116) in let s = p(s,9,58) in let s = p(s,10,10) in let s = p(s,11,104) in
  let s = p(s,12,116) in let s = p(s,13,116) in let s = p(s,14,112) in let s = p(s,15,46) in let s = p(s,16,112) in let s = p(s,17,111) in
  let s = p(s,18,114) in let s = p(s,19,116) in let s = p(s,20,58) in let s = p(s,21,10) in
  run_case(s, 42, 22, 6);

fn t43(s:ints) -> ints =
  let s = p(s,0,110) in let s = p(s,1,111) in let s = p(s,2,100) in let s = p(s,3,101) in let s = p(s,4,46) in let s = p(s,5,110) in
  let s = p(s,6,97) in let s = p(s,7,109) in let s = p(s,8,101) in let s = p(s,9,58) in let s = p(s,10,10) in let s = p(s,11,110) in
  let s = p(s,12,111) in let s = p(s,13,100) in let s = p(s,14,101) in let s = p(s,15,46) in let s = p(s,16,110) in let s = p(s,17,97) in
  let s = p(s,18,109) in let s = p(s,19,101) in let s = p(s,20,58) in let s = p(s,21,10) in
  run_case(s, 43, 22, 6);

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
  wr(s, 7, 1280530765);

fn main(s:ints) -> ints =
  finish_main(iterate(sum_pass_step, 44, wr(run_all_d(run_all_c(run_all_b(run_all_a(s)))), 1, 0), 0));
