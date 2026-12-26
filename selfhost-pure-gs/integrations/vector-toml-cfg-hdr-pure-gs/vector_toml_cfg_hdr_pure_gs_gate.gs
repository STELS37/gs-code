// vector_toml_cfg_hdr_pure_gs_gate.gs
// Pure-GS zero-libc ELF64 validator for Datadog Vector vector.toml config headers.
// Allowlisted top-level keys/tables (12):
//   1  data_dir             (bit 1)
//   2  api                  (bit 2)
//   3  sources              (bit 4)
//   4  transforms           (bit 8)
//   5  sinks                (bit 16)
//   6  enrichment_tables    (bit 32)
//   7  healthchecks         (bit 64)
//   8  log_schema           (bit 128)
//   9  expire_metrics_secs  (bit 256)
//  10  acknowledgements     (bit 512)
//  11  timezone             (bit 1024)
//  12  schema               (bit 2048)
// Magic header: 0x56544F4D ("VTOM" = 1448365901)

fn rd(s:ints, i:int) -> int = ints_get(s, i, 0);
fn wr(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn is_key_char(c:int) -> int =
  ((c >= 97) && (c <= 122)) ? 1 :
  ((c >= 65) && (c <= 90)) ? 1 :
  ((c >= 48) && (c <= 57)) ? 1 :
  (c == 95) ? 1 : (c == 45) ? 1 : 0;

fn kb(s:ints, j:int) -> int = rd(s, 216 + j);

fn is_k1(s:ints, l:int) -> int =
  (l != 8) ? 0 :
  ((kb(s,0)==100)&&(kb(s,1)==97)&&(kb(s,2)==116)&&(kb(s,3)==97)&&(kb(s,4)==95)&&
   (kb(s,5)==100)&&(kb(s,6)==105)&&(kb(s,7)==114)) ? 1 : 0;

fn is_k2(s:ints, l:int) -> int =
  (l != 3) ? 0 :
  ((kb(s,0)==97)&&(kb(s,1)==112)&&(kb(s,2)==105)) ? 1 : 0;

fn is_k3(s:ints, l:int) -> int =
  (l != 7) ? 0 :
  ((kb(s,0)==115)&&(kb(s,1)==111)&&(kb(s,2)==117)&&(kb(s,3)==114)&&(kb(s,4)==99)&&
   (kb(s,5)==101)&&(kb(s,6)==115)) ? 1 : 0;

fn is_k4(s:ints, l:int) -> int =
  (l != 10) ? 0 :
  ((kb(s,0)==116)&&(kb(s,1)==114)&&(kb(s,2)==97)&&(kb(s,3)==110)&&(kb(s,4)==115)&&
   (kb(s,5)==102)&&(kb(s,6)==111)&&(kb(s,7)==114)&&(kb(s,8)==109)&&(kb(s,9)==115)) ? 1 : 0;

fn is_k5(s:ints, l:int) -> int =
  (l != 5) ? 0 :
  ((kb(s,0)==115)&&(kb(s,1)==105)&&(kb(s,2)==110)&&(kb(s,3)==107)&&(kb(s,4)==115)) ? 1 : 0;

fn is_k6(s:ints, l:int) -> int =
  (l != 17) ? 0 :
  ((kb(s,0)==101)&&(kb(s,1)==110)&&(kb(s,2)==114)&&(kb(s,3)==105)&&(kb(s,4)==99)&&
   (kb(s,5)==104)&&(kb(s,6)==109)&&(kb(s,7)==101)&&(kb(s,8)==110)&&(kb(s,9)==116)&&
   (kb(s,10)==95)&&(kb(s,11)==116)&&(kb(s,12)==97)&&(kb(s,13)==98)&&(kb(s,14)==108)&&
   (kb(s,15)==101)&&(kb(s,16)==115)) ? 1 : 0;

fn is_k7(s:ints, l:int) -> int =
  (l != 12) ? 0 :
  ((kb(s,0)==104)&&(kb(s,1)==101)&&(kb(s,2)==97)&&(kb(s,3)==108)&&(kb(s,4)==116)&&
   (kb(s,5)==104)&&(kb(s,6)==99)&&(kb(s,7)==104)&&(kb(s,8)==101)&&(kb(s,9)==99)&&
   (kb(s,10)==107)&&(kb(s,11)==115)) ? 1 : 0;

fn is_k8(s:ints, l:int) -> int =
  (l != 10) ? 0 :
  ((kb(s,0)==108)&&(kb(s,1)==111)&&(kb(s,2)==103)&&(kb(s,3)==95)&&(kb(s,4)==115)&&
   (kb(s,5)==99)&&(kb(s,6)==104)&&(kb(s,7)==101)&&(kb(s,8)==109)&&(kb(s,9)==97)) ? 1 : 0;

fn is_k9(s:ints, l:int) -> int =
  (l != 19) ? 0 :
  ((kb(s,0)==101)&&(kb(s,1)==120)&&(kb(s,2)==112)&&(kb(s,3)==105)&&(kb(s,4)==114)&&
   (kb(s,5)==101)&&(kb(s,6)==95)&&(kb(s,7)==109)&&(kb(s,8)==101)&&(kb(s,9)==116)&&
   (kb(s,10)==114)&&(kb(s,11)==105)&&(kb(s,12)==99)&&(kb(s,13)==115)&&(kb(s,14)==95)&&
   (kb(s,15)==115)&&(kb(s,16)==101)&&(kb(s,17)==99)&&(kb(s,18)==115)) ? 1 : 0;

fn is_k10(s:ints, l:int) -> int =
  (l != 16) ? 0 :
  ((kb(s,0)==97)&&(kb(s,1)==99)&&(kb(s,2)==107)&&(kb(s,3)==110)&&(kb(s,4)==111)&&
   (kb(s,5)==119)&&(kb(s,6)==108)&&(kb(s,7)==101)&&(kb(s,8)==100)&&(kb(s,9)==103)&&
   (kb(s,10)==101)&&(kb(s,11)==109)&&(kb(s,12)==101)&&(kb(s,13)==110)&&(kb(s,14)==116)&&
   (kb(s,15)==115)) ? 1 : 0;

fn is_k11(s:ints, l:int) -> int =
  (l != 8) ? 0 :
  ((kb(s,0)==116)&&(kb(s,1)==105)&&(kb(s,2)==109)&&(kb(s,3)==101)&&(kb(s,4)==122)&&
   (kb(s,5)==111)&&(kb(s,6)==110)&&(kb(s,7)==101)) ? 1 : 0;

fn is_k12(s:ints, l:int) -> int =
  (l != 6) ? 0 :
  ((kb(s,0)==115)&&(kb(s,1)==99)&&(kb(s,2)==104)&&(kb(s,3)==101)&&(kb(s,4)==109)&&
   (kb(s,5)==97)) ? 1 : 0;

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
  let commit_kv = ((err == 0) && (cerr == 0) && ((mode == 1) || (mode == 6)) && (c == 61)) ? 1 : 0 in
  let commit_tbl = ((err == 0) && (cerr == 0) && (mode == 4) && ((c == 93) || (c == 46))) ? 1 : 0 in
  let commit = ((commit_kv == 1) || (commit_tbl == 1)) ? 1 : 0 in
  let kid = (commit == 1) ? classify_key(s, klen) : 0 in
  let b = bit_of(kid) in
  let dup = (commit == 1) ? is_bit_set(mask, b) : 0 in
  let new_err =
    (err != 0) ? err :
    (cerr != 0) ? cerr :
    (mode == 5) ? ((c == 10) ? 0 : 7) :
    (mode == 0) ?
      ((c == 32) || (c == 35) || (c == 10) || (c == 13) || (c == 91) || (is_key_char(c) == 1) ? 0 : 3) :
    (mode == 1) ?
      ((c == 61) ? ((kid == 0) ? 5 : ((dup == 1) ? 6 : 0)) :
       (c == 32) ? 0 :
       ((c == 10) || (c == 13)) ? 4 :
       (is_key_char(c) == 1) ? ((klen >= 31) ? 5 : 0) : 3) :
    (mode == 6) ?
      ((c == 61) ? ((kid == 0) ? 5 : ((dup == 1) ? 6 : 0)) :
       (c == 32) ? 0 : 4) :
    (mode == 4) ?
      (((c == 93) || (c == 46)) ? ((kid == 0) ? 5 : ((dup == 1) ? 6 : 0)) :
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
       (c == 35) ? 3 :
       (c == 10) ? 0 :
       (c == 13) ? 5 :
       (c == 91) ? 4 : 1) :
    (mode == 1) ? ((c == 61) ? 2 : (c == 32) ? 6 : 1) :
    (mode == 6) ? ((c == 61) ? 2 : 6) :
    (mode == 4) ? ((c == 93) ? 2 : (c == 46) ? 7 : 4) :
    (mode == 7) ? ((c == 93) ? 2 : 7) :
    (mode == 2) ? ((c == 10) ? 0 : (c == 13) ? 5 : (c == 35) ? 3 : 2) :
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
  let new_ccnt = ((new_err == 0) && (c == 35) && ((mode == 0) || (mode == 2))) ? (ccnt + 1) : ccnt in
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
  let s = p(s,0,100) in let s = p(s,1,97) in let s = p(s,2,116) in let s = p(s,3,97) in let s = p(s,4,95) in let s = p(s,5,100) in
  let s = p(s,6,105) in let s = p(s,7,114) in let s = p(s,8,32) in let s = p(s,9,61) in let s = p(s,10,32) in let s = p(s,11,34) in
  let s = p(s,12,47) in let s = p(s,13,118) in let s = p(s,14,97) in let s = p(s,15,114) in let s = p(s,16,47) in let s = p(s,17,108) in
  let s = p(s,18,105) in let s = p(s,19,98) in let s = p(s,20,47) in let s = p(s,21,118) in let s = p(s,22,101) in let s = p(s,23,99) in
  let s = p(s,24,116) in let s = p(s,25,111) in let s = p(s,26,114) in let s = p(s,27,34) in let s = p(s,28,10) in
  run_case(s, 0, 29, 0);

fn t1(s:ints) -> ints =
  let s = p(s,0,91) in let s = p(s,1,97) in let s = p(s,2,112) in let s = p(s,3,105) in let s = p(s,4,93) in let s = p(s,5,10) in
  run_case(s, 1, 6, 0);

fn t2(s:ints) -> ints =
  let s = p(s,0,91) in let s = p(s,1,115) in let s = p(s,2,111) in let s = p(s,3,117) in let s = p(s,4,114) in let s = p(s,5,99) in
  let s = p(s,6,101) in let s = p(s,7,115) in let s = p(s,8,46) in let s = p(s,9,105) in let s = p(s,10,110) in let s = p(s,11,93) in
  let s = p(s,12,10) in
  run_case(s, 2, 13, 0);

fn t3(s:ints) -> ints =
  let s = p(s,0,91) in let s = p(s,1,116) in let s = p(s,2,114) in let s = p(s,3,97) in let s = p(s,4,110) in let s = p(s,5,115) in
  let s = p(s,6,102) in let s = p(s,7,111) in let s = p(s,8,114) in let s = p(s,9,109) in let s = p(s,10,115) in let s = p(s,11,46) in
  let s = p(s,12,114) in let s = p(s,13,101) in let s = p(s,14,109) in let s = p(s,15,97) in let s = p(s,16,112) in let s = p(s,17,93) in
  let s = p(s,18,10) in
  run_case(s, 3, 19, 0);

fn t4(s:ints) -> ints =
  let s = p(s,0,91) in let s = p(s,1,115) in let s = p(s,2,105) in let s = p(s,3,110) in let s = p(s,4,107) in let s = p(s,5,115) in
  let s = p(s,6,46) in let s = p(s,7,111) in let s = p(s,8,117) in let s = p(s,9,116) in let s = p(s,10,93) in let s = p(s,11,10) in
  run_case(s, 4, 12, 0);

fn t5(s:ints) -> ints =
  let s = p(s,0,91) in let s = p(s,1,101) in let s = p(s,2,110) in let s = p(s,3,114) in let s = p(s,4,105) in let s = p(s,5,99) in
  let s = p(s,6,104) in let s = p(s,7,109) in let s = p(s,8,101) in let s = p(s,9,110) in let s = p(s,10,116) in let s = p(s,11,95) in
  let s = p(s,12,116) in let s = p(s,13,97) in let s = p(s,14,98) in let s = p(s,15,108) in let s = p(s,16,101) in let s = p(s,17,115) in
  let s = p(s,18,46) in let s = p(s,19,103) in let s = p(s,20,101) in let s = p(s,21,111) in let s = p(s,22,93) in let s = p(s,23,10) in
  run_case(s, 5, 24, 0);

fn t6(s:ints) -> ints =
  let s = p(s,0,91) in let s = p(s,1,104) in let s = p(s,2,101) in let s = p(s,3,97) in let s = p(s,4,108) in let s = p(s,5,116) in
  let s = p(s,6,104) in let s = p(s,7,99) in let s = p(s,8,104) in let s = p(s,9,101) in let s = p(s,10,99) in let s = p(s,11,107) in
  let s = p(s,12,115) in let s = p(s,13,93) in let s = p(s,14,10) in
  run_case(s, 6, 15, 0);

fn t7(s:ints) -> ints =
  let s = p(s,0,91) in let s = p(s,1,108) in let s = p(s,2,111) in let s = p(s,3,103) in let s = p(s,4,95) in let s = p(s,5,115) in
  let s = p(s,6,99) in let s = p(s,7,104) in let s = p(s,8,101) in let s = p(s,9,109) in let s = p(s,10,97) in let s = p(s,11,93) in
  let s = p(s,12,10) in
  run_case(s, 7, 13, 0);

fn t8(s:ints) -> ints =
  let s = p(s,0,101) in let s = p(s,1,120) in let s = p(s,2,112) in let s = p(s,3,105) in let s = p(s,4,114) in let s = p(s,5,101) in
  let s = p(s,6,95) in let s = p(s,7,109) in let s = p(s,8,101) in let s = p(s,9,116) in let s = p(s,10,114) in let s = p(s,11,105) in
  let s = p(s,12,99) in let s = p(s,13,115) in let s = p(s,14,95) in let s = p(s,15,115) in let s = p(s,16,101) in let s = p(s,17,99) in
  let s = p(s,18,115) in let s = p(s,19,32) in let s = p(s,20,61) in let s = p(s,21,32) in let s = p(s,22,54) in let s = p(s,23,48) in
  let s = p(s,24,10) in
  run_case(s, 8, 25, 0);

fn t9(s:ints) -> ints =
  let s = p(s,0,97) in let s = p(s,1,99) in let s = p(s,2,107) in let s = p(s,3,110) in let s = p(s,4,111) in let s = p(s,5,119) in
  let s = p(s,6,108) in let s = p(s,7,101) in let s = p(s,8,100) in let s = p(s,9,103) in let s = p(s,10,101) in let s = p(s,11,109) in
  let s = p(s,12,101) in let s = p(s,13,110) in let s = p(s,14,116) in let s = p(s,15,115) in let s = p(s,16,32) in let s = p(s,17,61) in
  let s = p(s,18,32) in let s = p(s,19,116) in let s = p(s,20,114) in let s = p(s,21,117) in let s = p(s,22,101) in let s = p(s,23,10) in
  run_case(s, 9, 24, 0);

fn t10(s:ints) -> ints =
  let s = p(s,0,116) in let s = p(s,1,105) in let s = p(s,2,109) in let s = p(s,3,101) in let s = p(s,4,122) in let s = p(s,5,111) in
  let s = p(s,6,110) in let s = p(s,7,101) in let s = p(s,8,32) in let s = p(s,9,61) in let s = p(s,10,32) in let s = p(s,11,34) in
  let s = p(s,12,85) in let s = p(s,13,84) in let s = p(s,14,67) in let s = p(s,15,34) in let s = p(s,16,10) in
  run_case(s, 10, 17, 0);

fn t11(s:ints) -> ints =
  let s = p(s,0,91) in let s = p(s,1,115) in let s = p(s,2,99) in let s = p(s,3,104) in let s = p(s,4,101) in let s = p(s,5,109) in
  let s = p(s,6,97) in let s = p(s,7,93) in let s = p(s,8,10) in
  run_case(s, 11, 9, 0);

fn t12(s:ints) -> ints =
  let s = p(s,0,35) in let s = p(s,1,32) in let s = p(s,2,118) in let s = p(s,3,101) in let s = p(s,4,99) in let s = p(s,5,116) in
  let s = p(s,6,111) in let s = p(s,7,114) in let s = p(s,8,32) in let s = p(s,9,116) in let s = p(s,10,111) in let s = p(s,11,109) in
  let s = p(s,12,108) in let s = p(s,13,32) in let s = p(s,14,99) in let s = p(s,15,111) in let s = p(s,16,110) in let s = p(s,17,102) in
  let s = p(s,18,105) in let s = p(s,19,103) in let s = p(s,20,10) in let s = p(s,21,100) in let s = p(s,22,97) in let s = p(s,23,116) in
  let s = p(s,24,97) in let s = p(s,25,95) in let s = p(s,26,100) in let s = p(s,27,105) in let s = p(s,28,114) in let s = p(s,29,32) in
  let s = p(s,30,61) in let s = p(s,31,32) in let s = p(s,32,34) in let s = p(s,33,47) in let s = p(s,34,100) in let s = p(s,35,97) in
  let s = p(s,36,116) in let s = p(s,37,97) in let s = p(s,38,34) in let s = p(s,39,10) in let s = p(s,40,116) in let s = p(s,41,105) in
  let s = p(s,42,109) in let s = p(s,43,101) in let s = p(s,44,122) in let s = p(s,45,111) in let s = p(s,46,110) in let s = p(s,47,101) in
  let s = p(s,48,32) in let s = p(s,49,61) in let s = p(s,50,32) in let s = p(s,51,34) in let s = p(s,52,108) in let s = p(s,53,111) in
  let s = p(s,54,99) in let s = p(s,55,97) in let s = p(s,56,108) in let s = p(s,57,34) in let s = p(s,58,10) in
  run_case(s, 12, 59, 0);

fn t13(s:ints) -> ints =
  let s = p(s,0,100) in let s = p(s,1,97) in let s = p(s,2,116) in let s = p(s,3,97) in let s = p(s,4,95) in let s = p(s,5,100) in
  let s = p(s,6,105) in let s = p(s,7,114) in let s = p(s,8,61) in let s = p(s,9,34) in let s = p(s,10,47) in let s = p(s,11,100) in
  let s = p(s,12,97) in let s = p(s,13,116) in let s = p(s,14,97) in let s = p(s,15,34) in let s = p(s,16,32) in let s = p(s,17,35) in
  let s = p(s,18,32) in let s = p(s,19,105) in let s = p(s,20,110) in let s = p(s,21,108) in let s = p(s,22,105) in let s = p(s,23,110) in
  let s = p(s,24,101) in let s = p(s,25,10) in let s = p(s,26,91) in let s = p(s,27,97) in let s = p(s,28,112) in let s = p(s,29,105) in
  let s = p(s,30,93) in let s = p(s,31,10) in
  run_case(s, 13, 32, 0);

fn t14(s:ints) -> ints =
  let s = p(s,0,100) in let s = p(s,1,97) in let s = p(s,2,116) in let s = p(s,3,97) in let s = p(s,4,95) in let s = p(s,5,100) in
  let s = p(s,6,105) in let s = p(s,7,114) in let s = p(s,8,32) in let s = p(s,9,61) in let s = p(s,10,32) in let s = p(s,11,34) in
  let s = p(s,12,47) in let s = p(s,13,100) in let s = p(s,14,97) in let s = p(s,15,116) in let s = p(s,16,97) in let s = p(s,17,34) in
  let s = p(s,18,13) in let s = p(s,19,10) in let s = p(s,20,91) in let s = p(s,21,115) in let s = p(s,22,111) in let s = p(s,23,117) in
  let s = p(s,24,114) in let s = p(s,25,99) in let s = p(s,26,101) in let s = p(s,27,115) in let s = p(s,28,46) in let s = p(s,29,104) in
  let s = p(s,30,116) in let s = p(s,31,116) in let s = p(s,32,112) in let s = p(s,33,93) in let s = p(s,34,13) in let s = p(s,35,10) in
  let s = p(s,36,91) in let s = p(s,37,115) in let s = p(s,38,105) in let s = p(s,39,110) in let s = p(s,40,107) in let s = p(s,41,115) in
  let s = p(s,42,46) in let s = p(s,43,99) in let s = p(s,44,111) in let s = p(s,45,110) in let s = p(s,46,115) in let s = p(s,47,111) in
  let s = p(s,48,108) in let s = p(s,49,101) in let s = p(s,50,93) in let s = p(s,51,13) in let s = p(s,52,10) in
  run_case(s, 14, 53, 0);

fn t15(s:ints) -> ints =
  let s = p(s,0,10) in let s = p(s,1,10) in let s = p(s,2,35) in let s = p(s,3,32) in let s = p(s,4,104) in let s = p(s,5,101) in
  let s = p(s,6,97) in let s = p(s,7,100) in let s = p(s,8,101) in let s = p(s,9,114) in let s = p(s,10,10) in let s = p(s,11,10) in
  let s = p(s,12,91) in let s = p(s,13,104) in let s = p(s,14,101) in let s = p(s,15,97) in let s = p(s,16,108) in let s = p(s,17,116) in
  let s = p(s,18,104) in let s = p(s,19,99) in let s = p(s,20,104) in let s = p(s,21,101) in let s = p(s,22,99) in let s = p(s,23,107) in
  let s = p(s,24,115) in let s = p(s,25,93) in let s = p(s,26,13) in let s = p(s,27,10) in let s = p(s,28,91) in let s = p(s,29,115) in
  let s = p(s,30,99) in let s = p(s,31,104) in let s = p(s,32,101) in let s = p(s,33,109) in let s = p(s,34,97) in let s = p(s,35,93) in
  let s = p(s,36,13) in let s = p(s,37,10) in
  run_case(s, 15, 38, 0);

fn t16(s:ints) -> ints =
  let s = p(s,0,32) in let s = p(s,1,32) in let s = p(s,2,100) in let s = p(s,3,97) in let s = p(s,4,116) in let s = p(s,5,97) in
  let s = p(s,6,95) in let s = p(s,7,100) in let s = p(s,8,105) in let s = p(s,9,114) in let s = p(s,10,32) in let s = p(s,11,61) in
  let s = p(s,12,32) in let s = p(s,13,34) in let s = p(s,14,47) in let s = p(s,15,111) in let s = p(s,16,112) in let s = p(s,17,116) in
  let s = p(s,18,47) in let s = p(s,19,118) in let s = p(s,20,101) in let s = p(s,21,99) in let s = p(s,22,116) in let s = p(s,23,111) in
  let s = p(s,24,114) in let s = p(s,25,34) in let s = p(s,26,10) in let s = p(s,27,32) in let s = p(s,28,32) in let s = p(s,29,101) in
  let s = p(s,30,120) in let s = p(s,31,112) in let s = p(s,32,105) in let s = p(s,33,114) in let s = p(s,34,101) in let s = p(s,35,95) in
  let s = p(s,36,109) in let s = p(s,37,101) in let s = p(s,38,116) in let s = p(s,39,114) in let s = p(s,40,105) in let s = p(s,41,99) in
  let s = p(s,42,115) in let s = p(s,43,95) in let s = p(s,44,115) in let s = p(s,45,101) in let s = p(s,46,99) in let s = p(s,47,115) in
  let s = p(s,48,32) in let s = p(s,49,61) in let s = p(s,50,32) in let s = p(s,51,49) in let s = p(s,52,50) in let s = p(s,53,48) in
  let s = p(s,54,10) in
  run_case(s, 16, 55, 0);

fn t17(s:ints) -> ints =
  let s = p(s,0,91) in let s = p(s,1,116) in let s = p(s,2,114) in let s = p(s,3,97) in let s = p(s,4,110) in let s = p(s,5,115) in
  let s = p(s,6,102) in let s = p(s,7,111) in let s = p(s,8,114) in let s = p(s,9,109) in let s = p(s,10,115) in let s = p(s,11,46) in
  let s = p(s,12,112) in let s = p(s,13,97) in let s = p(s,14,114) in let s = p(s,15,115) in let s = p(s,16,101) in let s = p(s,17,93) in
  let s = p(s,18,10) in let s = p(s,19,91) in let s = p(s,20,108) in let s = p(s,21,111) in let s = p(s,22,103) in let s = p(s,23,95) in
  let s = p(s,24,115) in let s = p(s,25,99) in let s = p(s,26,104) in let s = p(s,27,101) in let s = p(s,28,109) in let s = p(s,29,97) in
  let s = p(s,30,93) in let s = p(s,31,10) in let s = p(s,32,97) in let s = p(s,33,99) in let s = p(s,34,107) in let s = p(s,35,110) in
  let s = p(s,36,111) in let s = p(s,37,119) in let s = p(s,38,108) in let s = p(s,39,101) in let s = p(s,40,100) in let s = p(s,41,103) in
  let s = p(s,42,101) in let s = p(s,43,109) in let s = p(s,44,101) in let s = p(s,45,110) in let s = p(s,46,116) in let s = p(s,47,115) in
  let s = p(s,48,32) in let s = p(s,49,61) in let s = p(s,50,32) in let s = p(s,51,102) in let s = p(s,52,97) in let s = p(s,53,108) in
  let s = p(s,54,115) in let s = p(s,55,101) in let s = p(s,56,10) in
  run_case(s, 17, 57, 0);

fn t18(s:ints) -> ints =
  let s = p(s,0,116) in let s = p(s,1,105) in let s = p(s,2,109) in let s = p(s,3,101) in let s = p(s,4,122) in let s = p(s,5,111) in
  let s = p(s,6,110) in let s = p(s,7,101) in let s = p(s,8,32) in let s = p(s,9,61) in let s = p(s,10,32) in let s = p(s,11,34) in
  let s = p(s,12,85) in let s = p(s,13,84) in let s = p(s,14,67) in let s = p(s,15,34) in
  run_case(s, 18, 16, 0);

fn t19(s:ints) -> ints =
  let s = p(s,0,100) in let s = p(s,1,97) in let s = p(s,2,116) in let s = p(s,3,97) in let s = p(s,4,95) in let s = p(s,5,100) in
  let s = p(s,6,105) in let s = p(s,7,114) in let s = p(s,8,61) in let s = p(s,9,34) in let s = p(s,10,47) in let s = p(s,11,97) in
  let s = p(s,12,34) in let s = p(s,13,10) in let s = p(s,14,91) in let s = p(s,15,97) in let s = p(s,16,112) in let s = p(s,17,105) in
  let s = p(s,18,93) in let s = p(s,19,10) in let s = p(s,20,91) in let s = p(s,21,115) in let s = p(s,22,111) in let s = p(s,23,117) in
  let s = p(s,24,114) in let s = p(s,25,99) in let s = p(s,26,101) in let s = p(s,27,115) in let s = p(s,28,46) in let s = p(s,29,97) in
  let s = p(s,30,93) in let s = p(s,31,10) in let s = p(s,32,91) in let s = p(s,33,116) in let s = p(s,34,114) in let s = p(s,35,97) in
  let s = p(s,36,110) in let s = p(s,37,115) in let s = p(s,38,102) in let s = p(s,39,111) in let s = p(s,40,114) in let s = p(s,41,109) in
  let s = p(s,42,115) in let s = p(s,43,46) in let s = p(s,44,98) in let s = p(s,45,93) in let s = p(s,46,10) in let s = p(s,47,91) in
  let s = p(s,48,115) in let s = p(s,49,105) in let s = p(s,50,110) in let s = p(s,51,107) in let s = p(s,52,115) in let s = p(s,53,46) in
  let s = p(s,54,99) in let s = p(s,55,93) in let s = p(s,56,10) in let s = p(s,57,91) in let s = p(s,58,101) in let s = p(s,59,110) in
  let s = p(s,60,114) in let s = p(s,61,105) in let s = p(s,62,99) in let s = p(s,63,104) in let s = p(s,64,109) in let s = p(s,65,101) in
  let s = p(s,66,110) in let s = p(s,67,116) in let s = p(s,68,95) in let s = p(s,69,116) in let s = p(s,70,97) in let s = p(s,71,98) in
  let s = p(s,72,108) in let s = p(s,73,101) in let s = p(s,74,115) in let s = p(s,75,46) in let s = p(s,76,100) in let s = p(s,77,93) in
  let s = p(s,78,10) in let s = p(s,79,91) in let s = p(s,80,104) in let s = p(s,81,101) in let s = p(s,82,97) in let s = p(s,83,108) in
  let s = p(s,84,116) in let s = p(s,85,104) in let s = p(s,86,99) in let s = p(s,87,104) in let s = p(s,88,101) in let s = p(s,89,99) in
  let s = p(s,90,107) in let s = p(s,91,115) in let s = p(s,92,93) in let s = p(s,93,10) in let s = p(s,94,91) in let s = p(s,95,108) in
  let s = p(s,96,111) in let s = p(s,97,103) in let s = p(s,98,95) in let s = p(s,99,115) in let s = p(s,100,99) in let s = p(s,101,104) in
  let s = p(s,102,101) in let s = p(s,103,109) in let s = p(s,104,97) in let s = p(s,105,93) in let s = p(s,106,10) in let s = p(s,107,101) in
  let s = p(s,108,120) in let s = p(s,109,112) in let s = p(s,110,105) in let s = p(s,111,114) in let s = p(s,112,101) in let s = p(s,113,95) in
  let s = p(s,114,109) in let s = p(s,115,101) in let s = p(s,116,116) in let s = p(s,117,114) in let s = p(s,118,105) in let s = p(s,119,99) in
  let s = p(s,120,115) in let s = p(s,121,95) in let s = p(s,122,115) in let s = p(s,123,101) in let s = p(s,124,99) in let s = p(s,125,115) in
  let s = p(s,126,61) in let s = p(s,127,49) in let s = p(s,128,10) in let s = p(s,129,97) in let s = p(s,130,99) in let s = p(s,131,107) in
  let s = p(s,132,110) in let s = p(s,133,111) in let s = p(s,134,119) in let s = p(s,135,108) in let s = p(s,136,101) in let s = p(s,137,100) in
  let s = p(s,138,103) in let s = p(s,139,101) in let s = p(s,140,109) in let s = p(s,141,101) in let s = p(s,142,110) in let s = p(s,143,116) in
  let s = p(s,144,115) in let s = p(s,145,61) in let s = p(s,146,116) in let s = p(s,147,114) in let s = p(s,148,117) in let s = p(s,149,101) in
  let s = p(s,150,10) in let s = p(s,151,116) in let s = p(s,152,105) in let s = p(s,153,109) in let s = p(s,154,101) in let s = p(s,155,122) in
  let s = p(s,156,111) in let s = p(s,157,110) in let s = p(s,158,101) in let s = p(s,159,61) in let s = p(s,160,34) in let s = p(s,161,90) in
  let s = p(s,162,34) in let s = p(s,163,10) in let s = p(s,164,91) in let s = p(s,165,115) in let s = p(s,166,99) in let s = p(s,167,104) in
  let s = p(s,168,101) in let s = p(s,169,109) in let s = p(s,170,97) in let s = p(s,171,93) in let s = p(s,172,10) in
  run_case(s, 19, 173, 0);

fn t20(s:ints) -> ints =
  let s = p(s,0,117) in let s = p(s,1,110) in let s = p(s,2,107) in let s = p(s,3,110) in let s = p(s,4,111) in let s = p(s,5,119) in
  let s = p(s,6,110) in let s = p(s,7,32) in let s = p(s,8,61) in let s = p(s,9,32) in let s = p(s,10,49) in let s = p(s,11,10) in
  run_case(s, 20, 12, 5);

fn t21(s:ints) -> ints =
  let s = p(s,0,91) in let s = p(s,1,115) in let s = p(s,2,101) in let s = p(s,3,99) in let s = p(s,4,114) in let s = p(s,5,101) in
  let s = p(s,6,116) in let s = p(s,7,95) in let s = p(s,8,115) in let s = p(s,9,116) in let s = p(s,10,111) in let s = p(s,11,114) in
  let s = p(s,12,101) in let s = p(s,13,93) in let s = p(s,14,10) in
  run_case(s, 21, 15, 5);

fn t22(s:ints) -> ints =
  let s = p(s,0,115) in let s = p(s,1,111) in let s = p(s,2,117) in let s = p(s,3,114) in let s = p(s,4,99) in let s = p(s,5,101) in
  let s = p(s,6,115) in let s = p(s,7,95) in let s = p(s,8,98) in let s = p(s,9,97) in let s = p(s,10,100) in let s = p(s,11,32) in
  let s = p(s,12,61) in let s = p(s,13,32) in let s = p(s,14,49) in let s = p(s,15,10) in
  run_case(s, 22, 16, 5);

fn t23(s:ints) -> ints =
  let s = p(s,0,91) in let s = p(s,1,115) in let s = p(s,2,105) in let s = p(s,3,110) in let s = p(s,4,107) in let s = p(s,5,46) in
  let s = p(s,6,111) in let s = p(s,7,117) in let s = p(s,8,116) in let s = p(s,9,93) in let s = p(s,10,10) in
  run_case(s, 23, 11, 5);

fn t24(s:ints) -> ints =
  let s = p(s,0,100) in let s = p(s,1,97) in let s = p(s,2,116) in let s = p(s,3,97) in let s = p(s,4,95) in let s = p(s,5,100) in
  let s = p(s,6,105) in let s = p(s,7,114) in let s = p(s,8,115) in let s = p(s,9,32) in let s = p(s,10,61) in let s = p(s,11,32) in
  let s = p(s,12,34) in let s = p(s,13,47) in let s = p(s,14,116) in let s = p(s,15,109) in let s = p(s,16,112) in let s = p(s,17,34) in
  let s = p(s,18,10) in
  run_case(s, 24, 19, 5);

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
  let s = p(s,0,100) in let s = p(s,1,97) in let s = p(s,2,116) in let s = p(s,3,97) in let s = p(s,4,95) in let s = p(s,5,100) in
  let s = p(s,6,105) in let s = p(s,7,114) in let s = p(s,8,32) in let s = p(s,9,61) in let s = p(s,10,32) in let s = p(s,11,34) in
  let s = p(s,12,47) in let s = p(s,13,97) in let s = p(s,14,34) in let s = p(s,15,10) in let s = p(s,16,100) in let s = p(s,17,97) in
  let s = p(s,18,116) in let s = p(s,19,97) in let s = p(s,20,95) in let s = p(s,21,100) in let s = p(s,22,105) in let s = p(s,23,114) in
  let s = p(s,24,32) in let s = p(s,25,61) in let s = p(s,26,32) in let s = p(s,27,34) in let s = p(s,28,47) in let s = p(s,29,98) in
  let s = p(s,30,34) in let s = p(s,31,10) in
  run_case(s, 26, 32, 6);

fn t27(s:ints) -> ints =
  let s = p(s,0,91) in let s = p(s,1,97) in let s = p(s,2,112) in let s = p(s,3,105) in let s = p(s,4,93) in let s = p(s,5,10) in
  let s = p(s,6,91) in let s = p(s,7,97) in let s = p(s,8,112) in let s = p(s,9,105) in let s = p(s,10,93) in let s = p(s,11,10) in
  run_case(s, 27, 12, 6);

fn t28(s:ints) -> ints =
  let s = p(s,0,91) in let s = p(s,1,115) in let s = p(s,2,111) in let s = p(s,3,117) in let s = p(s,4,114) in let s = p(s,5,99) in
  let s = p(s,6,101) in let s = p(s,7,115) in let s = p(s,8,46) in let s = p(s,9,97) in let s = p(s,10,93) in let s = p(s,11,10) in
  let s = p(s,12,91) in let s = p(s,13,115) in let s = p(s,14,111) in let s = p(s,15,117) in let s = p(s,16,114) in let s = p(s,17,99) in
  let s = p(s,18,101) in let s = p(s,19,115) in let s = p(s,20,46) in let s = p(s,21,98) in let s = p(s,22,93) in let s = p(s,23,10) in
  run_case(s, 28, 24, 6);

fn t29(s:ints) -> ints =
  let s = p(s,0,116) in let s = p(s,1,105) in let s = p(s,2,109) in let s = p(s,3,101) in let s = p(s,4,122) in let s = p(s,5,111) in
  let s = p(s,6,110) in let s = p(s,7,101) in let s = p(s,8,32) in let s = p(s,9,61) in let s = p(s,10,32) in let s = p(s,11,34) in
  let s = p(s,12,85) in let s = p(s,13,84) in let s = p(s,14,67) in let s = p(s,15,34) in let s = p(s,16,10) in let s = p(s,17,91) in
  let s = p(s,18,115) in let s = p(s,19,99) in let s = p(s,20,104) in let s = p(s,21,101) in let s = p(s,22,109) in let s = p(s,23,97) in
  let s = p(s,24,93) in let s = p(s,25,10) in let s = p(s,26,116) in let s = p(s,27,105) in let s = p(s,28,109) in let s = p(s,29,101) in
  let s = p(s,30,122) in let s = p(s,31,111) in let s = p(s,32,110) in let s = p(s,33,101) in let s = p(s,34,32) in let s = p(s,35,61) in
  let s = p(s,36,32) in let s = p(s,37,34) in let s = p(s,38,69) in let s = p(s,39,83) in let s = p(s,40,84) in let s = p(s,41,34) in
  let s = p(s,42,10) in
  run_case(s, 29, 43, 6);

fn t30(s:ints) -> ints =
  let s = p(s,0,97) in let s = p(s,1,99) in let s = p(s,2,107) in let s = p(s,3,110) in let s = p(s,4,111) in let s = p(s,5,119) in
  let s = p(s,6,108) in let s = p(s,7,101) in let s = p(s,8,100) in let s = p(s,9,103) in let s = p(s,10,101) in let s = p(s,11,109) in
  let s = p(s,12,101) in let s = p(s,13,110) in let s = p(s,14,116) in let s = p(s,15,115) in let s = p(s,16,32) in let s = p(s,17,61) in
  let s = p(s,18,32) in let s = p(s,19,116) in let s = p(s,20,114) in let s = p(s,21,117) in let s = p(s,22,101) in let s = p(s,23,13) in
  let s = p(s,24,10) in let s = p(s,25,97) in let s = p(s,26,99) in let s = p(s,27,107) in let s = p(s,28,110) in let s = p(s,29,111) in
  let s = p(s,30,119) in let s = p(s,31,108) in let s = p(s,32,101) in let s = p(s,33,100) in let s = p(s,34,103) in let s = p(s,35,101) in
  let s = p(s,36,109) in let s = p(s,37,101) in let s = p(s,38,110) in let s = p(s,39,116) in let s = p(s,40,115) in let s = p(s,41,32) in
  let s = p(s,42,61) in let s = p(s,43,32) in let s = p(s,44,102) in let s = p(s,45,97) in let s = p(s,46,108) in let s = p(s,47,115) in
  let s = p(s,48,101) in let s = p(s,49,13) in let s = p(s,50,10) in
  run_case(s, 30, 51, 6);

fn t31(s:ints) -> ints =
  let s = p(s,0,9) in let s = p(s,1,100) in let s = p(s,2,97) in let s = p(s,3,116) in let s = p(s,4,97) in let s = p(s,5,95) in
  let s = p(s,6,100) in let s = p(s,7,105) in let s = p(s,8,114) in let s = p(s,9,32) in let s = p(s,10,61) in let s = p(s,11,32) in
  let s = p(s,12,34) in let s = p(s,13,47) in let s = p(s,14,97) in let s = p(s,15,34) in let s = p(s,16,10) in
  run_case(s, 31, 17, 2);

fn t32(s:ints) -> ints =
  let s = p(s,0,100) in let s = p(s,1,97) in let s = p(s,2,116) in let s = p(s,3,97) in let s = p(s,4,95) in let s = p(s,5,100) in
  let s = p(s,6,105) in let s = p(s,7,114) in let s = p(s,8,9) in let s = p(s,9,61) in let s = p(s,10,32) in let s = p(s,11,34) in
  let s = p(s,12,47) in let s = p(s,13,97) in let s = p(s,14,34) in let s = p(s,15,10) in
  run_case(s, 32, 16, 2);

fn t33(s:ints) -> ints =
  let s = p(s,0,91) in let s = p(s,1,97) in let s = p(s,2,112) in let s = p(s,3,105) in let s = p(s,4,93) in let s = p(s,5,9) in
  let s = p(s,6,35) in let s = p(s,7,32) in let s = p(s,8,99) in let s = p(s,9,111) in let s = p(s,10,109) in let s = p(s,11,109) in
  let s = p(s,12,101) in let s = p(s,13,110) in let s = p(s,14,116) in let s = p(s,15,10) in
  run_case(s, 33, 16, 2);

fn t34(s:ints) -> ints =
  let s = p(s,0,100) in let s = p(s,1,97) in let s = p(s,2,116) in let s = p(s,3,97) in let s = p(s,4,95) in let s = p(s,5,100) in
  let s = p(s,6,105) in let s = p(s,7,114) in let s = p(s,8,32) in let s = p(s,9,61) in let s = p(s,10,32) in let s = p(s,11,34) in
  let s = p(s,12,0) in let s = p(s,13,34) in let s = p(s,14,10) in
  run_case(s, 34, 15, 1);

fn t35(s:ints) -> ints =
  let s = p(s,0,7) in let s = p(s,1,91) in let s = p(s,2,97) in let s = p(s,3,112) in let s = p(s,4,105) in let s = p(s,5,93) in
  let s = p(s,6,10) in
  run_case(s, 35, 7, 1);

fn t36(s:ints) -> ints =
  let s = p(s,0,116) in let s = p(s,1,105) in let s = p(s,2,109) in let s = p(s,3,101) in let s = p(s,4,122) in let s = p(s,5,111) in
  let s = p(s,6,110) in let s = p(s,7,101) in let s = p(s,8,32) in let s = p(s,9,61) in let s = p(s,10,32) in let s = p(s,11,34) in
  let s = p(s,12,27) in let s = p(s,13,34) in let s = p(s,14,10) in
  run_case(s, 36, 15, 1);

fn t37(s:ints) -> ints =
  let s = p(s,0,115) in let s = p(s,1,99) in let s = p(s,2,104) in let s = p(s,3,101) in let s = p(s,4,109) in let s = p(s,5,97) in
  let s = p(s,6,32) in let s = p(s,7,61) in let s = p(s,8,32) in let s = p(s,9,34) in let s = p(s,10,127) in let s = p(s,11,34) in
  let s = p(s,12,10) in
  run_case(s, 37, 13, 1);

fn t38(s:ints) -> ints =
  let s = p(s,0,116) in let s = p(s,1,105) in let s = p(s,2,109) in let s = p(s,3,101) in let s = p(s,4,122) in let s = p(s,5,111) in
  let s = p(s,6,110) in let s = p(s,7,101) in let s = p(s,8,32) in let s = p(s,9,61) in let s = p(s,10,32) in let s = p(s,11,34) in
  let s = p(s,12,85) in let s = p(s,13,84) in let s = p(s,14,67) in let s = p(s,15,34) in let s = p(s,16,13) in
  run_case(s, 38, 17, 7);

fn t39(s:ints) -> ints =
  let s = p(s,0,116) in let s = p(s,1,105) in let s = p(s,2,109) in let s = p(s,3,101) in let s = p(s,4,122) in let s = p(s,5,111) in
  let s = p(s,6,110) in let s = p(s,7,101) in let s = p(s,8,32) in let s = p(s,9,61) in let s = p(s,10,32) in let s = p(s,11,34) in
  let s = p(s,12,85) in let s = p(s,13,84) in let s = p(s,14,67) in let s = p(s,15,34) in let s = p(s,16,13) in let s = p(s,17,91) in
  let s = p(s,18,97) in let s = p(s,19,112) in let s = p(s,20,105) in let s = p(s,21,93) in let s = p(s,22,10) in
  run_case(s, 39, 23, 7);

fn t40(s:ints) -> ints =
  run_case(s, 40, 0, 8);

fn t41(s:ints) -> ints =
  let s = p(s,0,35) in let s = p(s,1,32) in let s = p(s,2,111) in let s = p(s,3,110) in let s = p(s,4,108) in let s = p(s,5,121) in
  let s = p(s,6,32) in let s = p(s,7,99) in let s = p(s,8,111) in let s = p(s,9,109) in let s = p(s,10,109) in let s = p(s,11,101) in
  let s = p(s,12,110) in let s = p(s,13,116) in let s = p(s,14,10) in let s = p(s,15,32) in let s = p(s,16,32) in let s = p(s,17,32) in
  let s = p(s,18,10) in
  run_case(s, 41, 19, 8);

fn t42(s:ints) -> ints =
  let s = p(s,0,91) in let s = p(s,1,115) in let s = p(s,2,111) in let s = p(s,3,117) in let s = p(s,4,114) in let s = p(s,5,99) in
  let s = p(s,6,101) in let s = p(s,7,115) in let s = p(s,8,46) in let s = p(s,9,105) in let s = p(s,10,110) in let s = p(s,11,10) in
  run_case(s, 42, 12, 4);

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
  wr(s, 7, 1448365901);

fn main(s:ints) -> ints =
  finish_main(iterate(sum_pass_step, 44, wr(run_all_d(run_all_c(run_all_b(run_all_a(s)))), 1, 0), 0));
