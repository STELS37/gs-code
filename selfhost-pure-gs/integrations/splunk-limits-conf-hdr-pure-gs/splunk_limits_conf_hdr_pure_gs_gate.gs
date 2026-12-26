// splunk_limits_conf_hdr_pure_gs_gate.gs
// Pure-GS zero-libc ELF64 validator for Splunk limits.conf resource limit headers.
// Allowlisted keys (12):
//  1  max_searches_per_cpu       (bit 1)
//  2  base_max_searches          (bit 2)
//  3  max_rt_search_multiplier   (bit 4)
//  4  max_macro_depth            (bit 8)
//  5  max_subsearch_results      (bit 16)
//  6  max_result_rows            (bit 32)
//  7  max_mem_usage_mb           (bit 64)
//  8  ttl                        (bit 128)
//  9  search_process_mode        (bit 256)
// 10  enable_lookups             (bit 512)
// 11  max_rawsize_perchunk       (bit 1024)
// 12  allow_batch_mode           (bit 2048)
// Magic header: 0x53504C4D ("SPLM" = 1397771341)

fn rd(s:ints, i:int) -> int = ints_get(s, i, 0);
fn wr(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn is_key_char(c:int) -> int =
  ((c >= 97) && (c <= 122)) ? 1 :
  ((c >= 65) && (c <= 90)) ? 1 :
  ((c >= 48) && (c <= 57)) ? 1 :
  (c == 95) ? 1 : (c == 45) ? 1 : 0;

fn kb(s:ints, j:int) -> int = rd(s, 216 + j);

fn is_k1(s:ints, l:int) -> int =
  (l != 20) ? 0 : ((kb(s,0)==109)&&(kb(s,1)==97)&&(kb(s,2)==120)&&(kb(s,3)==95)&&(kb(s,4)==115)&&(kb(s,5)==101)&&(kb(s,6)==97)&&(kb(s,7)==114)&&(kb(s,8)==99)&&(kb(s,9)==104)&&(kb(s,10)==101)&&(kb(s,11)==115)&&(kb(s,12)==95)&&(kb(s,13)==112)&&(kb(s,14)==101)&&(kb(s,15)==114)&&(kb(s,16)==95)&&(kb(s,17)==99)&&(kb(s,18)==112)&&(kb(s,19)==117)) ? 1 : 0;

fn is_k2(s:ints, l:int) -> int =
  (l != 17) ? 0 : ((kb(s,0)==98)&&(kb(s,1)==97)&&(kb(s,2)==115)&&(kb(s,3)==101)&&(kb(s,4)==95)&&(kb(s,5)==109)&&(kb(s,6)==97)&&(kb(s,7)==120)&&(kb(s,8)==95)&&(kb(s,9)==115)&&(kb(s,10)==101)&&(kb(s,11)==97)&&(kb(s,12)==114)&&(kb(s,13)==99)&&(kb(s,14)==104)&&(kb(s,15)==101)&&(kb(s,16)==115)) ? 1 : 0;

fn is_k3(s:ints, l:int) -> int =
  (l != 24) ? 0 : ((kb(s,0)==109)&&(kb(s,1)==97)&&(kb(s,2)==120)&&(kb(s,3)==95)&&(kb(s,4)==114)&&(kb(s,5)==116)&&(kb(s,6)==95)&&(kb(s,7)==115)&&(kb(s,8)==101)&&(kb(s,9)==97)&&(kb(s,10)==114)&&(kb(s,11)==99)&&(kb(s,12)==104)&&(kb(s,13)==95)&&(kb(s,14)==109)&&(kb(s,15)==117)&&(kb(s,16)==108)&&(kb(s,17)==116)&&(kb(s,18)==105)&&(kb(s,19)==112)&&(kb(s,20)==108)&&(kb(s,21)==105)&&(kb(s,22)==101)&&(kb(s,23)==114)) ? 1 : 0;

fn is_k4(s:ints, l:int) -> int =
  (l != 15) ? 0 : ((kb(s,0)==109)&&(kb(s,1)==97)&&(kb(s,2)==120)&&(kb(s,3)==95)&&(kb(s,4)==109)&&(kb(s,5)==97)&&(kb(s,6)==99)&&(kb(s,7)==114)&&(kb(s,8)==111)&&(kb(s,9)==95)&&(kb(s,10)==100)&&(kb(s,11)==101)&&(kb(s,12)==112)&&(kb(s,13)==116)&&(kb(s,14)==104)) ? 1 : 0;

fn is_k5(s:ints, l:int) -> int =
  (l != 21) ? 0 : ((kb(s,0)==109)&&(kb(s,1)==97)&&(kb(s,2)==120)&&(kb(s,3)==95)&&(kb(s,4)==115)&&(kb(s,5)==117)&&(kb(s,6)==98)&&(kb(s,7)==115)&&(kb(s,8)==101)&&(kb(s,9)==97)&&(kb(s,10)==114)&&(kb(s,11)==99)&&(kb(s,12)==104)&&(kb(s,13)==95)&&(kb(s,14)==114)&&(kb(s,15)==101)&&(kb(s,16)==115)&&(kb(s,17)==117)&&(kb(s,18)==108)&&(kb(s,19)==116)&&(kb(s,20)==115)) ? 1 : 0;

fn is_k6(s:ints, l:int) -> int =
  (l != 15) ? 0 : ((kb(s,0)==109)&&(kb(s,1)==97)&&(kb(s,2)==120)&&(kb(s,3)==95)&&(kb(s,4)==114)&&(kb(s,5)==101)&&(kb(s,6)==115)&&(kb(s,7)==117)&&(kb(s,8)==108)&&(kb(s,9)==116)&&(kb(s,10)==95)&&(kb(s,11)==114)&&(kb(s,12)==111)&&(kb(s,13)==119)&&(kb(s,14)==115)) ? 1 : 0;

fn is_k7(s:ints, l:int) -> int =
  (l != 16) ? 0 : ((kb(s,0)==109)&&(kb(s,1)==97)&&(kb(s,2)==120)&&(kb(s,3)==95)&&(kb(s,4)==109)&&(kb(s,5)==101)&&(kb(s,6)==109)&&(kb(s,7)==95)&&(kb(s,8)==117)&&(kb(s,9)==115)&&(kb(s,10)==97)&&(kb(s,11)==103)&&(kb(s,12)==101)&&(kb(s,13)==95)&&(kb(s,14)==109)&&(kb(s,15)==98)) ? 1 : 0;

fn is_k8(s:ints, l:int) -> int =
  (l != 3) ? 0 : ((kb(s,0)==116)&&(kb(s,1)==116)&&(kb(s,2)==108)) ? 1 : 0;

fn is_k9(s:ints, l:int) -> int =
  (l != 19) ? 0 : ((kb(s,0)==115)&&(kb(s,1)==101)&&(kb(s,2)==97)&&(kb(s,3)==114)&&(kb(s,4)==99)&&(kb(s,5)==104)&&(kb(s,6)==95)&&(kb(s,7)==112)&&(kb(s,8)==114)&&(kb(s,9)==111)&&(kb(s,10)==99)&&(kb(s,11)==101)&&(kb(s,12)==115)&&(kb(s,13)==115)&&(kb(s,14)==95)&&(kb(s,15)==109)&&(kb(s,16)==111)&&(kb(s,17)==100)&&(kb(s,18)==101)) ? 1 : 0;

fn is_k10(s:ints, l:int) -> int =
  (l != 14) ? 0 : ((kb(s,0)==101)&&(kb(s,1)==110)&&(kb(s,2)==97)&&(kb(s,3)==98)&&(kb(s,4)==108)&&(kb(s,5)==101)&&(kb(s,6)==95)&&(kb(s,7)==108)&&(kb(s,8)==111)&&(kb(s,9)==111)&&(kb(s,10)==107)&&(kb(s,11)==117)&&(kb(s,12)==112)&&(kb(s,13)==115)) ? 1 : 0;

fn is_k11(s:ints, l:int) -> int =
  (l != 20) ? 0 : ((kb(s,0)==109)&&(kb(s,1)==97)&&(kb(s,2)==120)&&(kb(s,3)==95)&&(kb(s,4)==114)&&(kb(s,5)==97)&&(kb(s,6)==119)&&(kb(s,7)==115)&&(kb(s,8)==105)&&(kb(s,9)==122)&&(kb(s,10)==101)&&(kb(s,11)==95)&&(kb(s,12)==112)&&(kb(s,13)==101)&&(kb(s,14)==114)&&(kb(s,15)==99)&&(kb(s,16)==104)&&(kb(s,17)==117)&&(kb(s,18)==110)&&(kb(s,19)==107)) ? 1 : 0;

fn is_k12(s:ints, l:int) -> int =
  (l != 16) ? 0 : ((kb(s,0)==97)&&(kb(s,1)==108)&&(kb(s,2)==108)&&(kb(s,3)==111)&&(kb(s,4)==119)&&(kb(s,5)==95)&&(kb(s,6)==98)&&(kb(s,7)==97)&&(kb(s,8)==116)&&(kb(s,9)==99)&&(kb(s,10)==104)&&(kb(s,11)==95)&&(kb(s,12)==109)&&(kb(s,13)==111)&&(kb(s,14)==100)&&(kb(s,15)==101)) ? 1 : 0;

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
  let s = p(s,0,109) in let s = p(s,1,97) in let s = p(s,2,120) in let s = p(s,3,95) in let s = p(s,4,115) in let s = p(s,5,101) in
  let s = p(s,6,97) in let s = p(s,7,114) in let s = p(s,8,99) in let s = p(s,9,104) in let s = p(s,10,101) in let s = p(s,11,115) in
  let s = p(s,12,95) in let s = p(s,13,112) in let s = p(s,14,101) in let s = p(s,15,114) in let s = p(s,16,95) in let s = p(s,17,99) in
  let s = p(s,18,112) in let s = p(s,19,117) in let s = p(s,20,32) in let s = p(s,21,61) in let s = p(s,22,32) in let s = p(s,23,49) in
  let s = p(s,24,10) in
  run_case(s, 0, 25, 0);

fn t1(s:ints) -> ints =
  let s = p(s,0,98) in let s = p(s,1,97) in let s = p(s,2,115) in let s = p(s,3,101) in let s = p(s,4,95) in let s = p(s,5,109) in
  let s = p(s,6,97) in let s = p(s,7,120) in let s = p(s,8,95) in let s = p(s,9,115) in let s = p(s,10,101) in let s = p(s,11,97) in
  let s = p(s,12,114) in let s = p(s,13,99) in let s = p(s,14,104) in let s = p(s,15,101) in let s = p(s,16,115) in let s = p(s,17,32) in
  let s = p(s,18,61) in let s = p(s,19,32) in let s = p(s,20,54) in let s = p(s,21,10) in
  run_case(s, 1, 22, 0);

fn t2(s:ints) -> ints =
  let s = p(s,0,109) in let s = p(s,1,97) in let s = p(s,2,120) in let s = p(s,3,95) in let s = p(s,4,114) in let s = p(s,5,116) in
  let s = p(s,6,95) in let s = p(s,7,115) in let s = p(s,8,101) in let s = p(s,9,97) in let s = p(s,10,114) in let s = p(s,11,99) in
  let s = p(s,12,104) in let s = p(s,13,95) in let s = p(s,14,109) in let s = p(s,15,117) in let s = p(s,16,108) in let s = p(s,17,116) in
  let s = p(s,18,105) in let s = p(s,19,112) in let s = p(s,20,108) in let s = p(s,21,105) in let s = p(s,22,101) in let s = p(s,23,114) in
  let s = p(s,24,32) in let s = p(s,25,61) in let s = p(s,26,32) in let s = p(s,27,49) in let s = p(s,28,10) in
  run_case(s, 2, 29, 0);

fn t3(s:ints) -> ints =
  let s = p(s,0,109) in let s = p(s,1,97) in let s = p(s,2,120) in let s = p(s,3,95) in let s = p(s,4,109) in let s = p(s,5,97) in
  let s = p(s,6,99) in let s = p(s,7,114) in let s = p(s,8,111) in let s = p(s,9,95) in let s = p(s,10,100) in let s = p(s,11,101) in
  let s = p(s,12,112) in let s = p(s,13,116) in let s = p(s,14,104) in let s = p(s,15,32) in let s = p(s,16,61) in let s = p(s,17,32) in
  let s = p(s,18,49) in let s = p(s,19,48) in let s = p(s,20,48) in let s = p(s,21,10) in
  run_case(s, 3, 22, 0);

fn t4(s:ints) -> ints =
  let s = p(s,0,109) in let s = p(s,1,97) in let s = p(s,2,120) in let s = p(s,3,95) in let s = p(s,4,115) in let s = p(s,5,117) in
  let s = p(s,6,98) in let s = p(s,7,115) in let s = p(s,8,101) in let s = p(s,9,97) in let s = p(s,10,114) in let s = p(s,11,99) in
  let s = p(s,12,104) in let s = p(s,13,95) in let s = p(s,14,114) in let s = p(s,15,101) in let s = p(s,16,115) in let s = p(s,17,117) in
  let s = p(s,18,108) in let s = p(s,19,116) in let s = p(s,20,115) in let s = p(s,21,32) in let s = p(s,22,61) in let s = p(s,23,32) in
  let s = p(s,24,49) in let s = p(s,25,48) in let s = p(s,26,48) in let s = p(s,27,48) in let s = p(s,28,48) in let s = p(s,29,10) in
  run_case(s, 4, 30, 0);

fn t5(s:ints) -> ints =
  let s = p(s,0,109) in let s = p(s,1,97) in let s = p(s,2,120) in let s = p(s,3,95) in let s = p(s,4,114) in let s = p(s,5,101) in
  let s = p(s,6,115) in let s = p(s,7,117) in let s = p(s,8,108) in let s = p(s,9,116) in let s = p(s,10,95) in let s = p(s,11,114) in
  let s = p(s,12,111) in let s = p(s,13,119) in let s = p(s,14,115) in let s = p(s,15,32) in let s = p(s,16,61) in let s = p(s,17,32) in
  let s = p(s,18,53) in let s = p(s,19,48) in let s = p(s,20,48) in let s = p(s,21,48) in let s = p(s,22,48) in let s = p(s,23,10) in
  run_case(s, 5, 24, 0);

fn t6(s:ints) -> ints =
  let s = p(s,0,109) in let s = p(s,1,97) in let s = p(s,2,120) in let s = p(s,3,95) in let s = p(s,4,109) in let s = p(s,5,101) in
  let s = p(s,6,109) in let s = p(s,7,95) in let s = p(s,8,117) in let s = p(s,9,115) in let s = p(s,10,97) in let s = p(s,11,103) in
  let s = p(s,12,101) in let s = p(s,13,95) in let s = p(s,14,109) in let s = p(s,15,98) in let s = p(s,16,32) in let s = p(s,17,61) in
  let s = p(s,18,32) in let s = p(s,19,50) in let s = p(s,20,48) in let s = p(s,21,48) in let s = p(s,22,10) in
  run_case(s, 6, 23, 0);

fn t7(s:ints) -> ints =
  let s = p(s,0,116) in let s = p(s,1,116) in let s = p(s,2,108) in let s = p(s,3,32) in let s = p(s,4,61) in let s = p(s,5,32) in
  let s = p(s,6,54) in let s = p(s,7,48) in let s = p(s,8,48) in let s = p(s,9,10) in
  run_case(s, 7, 10, 0);

fn t8(s:ints) -> ints =
  let s = p(s,0,115) in let s = p(s,1,101) in let s = p(s,2,97) in let s = p(s,3,114) in let s = p(s,4,99) in let s = p(s,5,104) in
  let s = p(s,6,95) in let s = p(s,7,112) in let s = p(s,8,114) in let s = p(s,9,111) in let s = p(s,10,99) in let s = p(s,11,101) in
  let s = p(s,12,115) in let s = p(s,13,115) in let s = p(s,14,95) in let s = p(s,15,109) in let s = p(s,16,111) in let s = p(s,17,100) in
  let s = p(s,18,101) in let s = p(s,19,32) in let s = p(s,20,61) in let s = p(s,21,32) in let s = p(s,22,97) in let s = p(s,23,117) in
  let s = p(s,24,116) in let s = p(s,25,111) in let s = p(s,26,10) in
  run_case(s, 8, 27, 0);

fn t9(s:ints) -> ints =
  let s = p(s,0,101) in let s = p(s,1,110) in let s = p(s,2,97) in let s = p(s,3,98) in let s = p(s,4,108) in let s = p(s,5,101) in
  let s = p(s,6,95) in let s = p(s,7,108) in let s = p(s,8,111) in let s = p(s,9,111) in let s = p(s,10,107) in let s = p(s,11,117) in
  let s = p(s,12,112) in let s = p(s,13,115) in let s = p(s,14,32) in let s = p(s,15,61) in let s = p(s,16,32) in let s = p(s,17,116) in
  let s = p(s,18,114) in let s = p(s,19,117) in let s = p(s,20,101) in let s = p(s,21,10) in
  run_case(s, 9, 22, 0);

fn t10(s:ints) -> ints =
  let s = p(s,0,109) in let s = p(s,1,97) in let s = p(s,2,120) in let s = p(s,3,95) in let s = p(s,4,114) in let s = p(s,5,97) in
  let s = p(s,6,119) in let s = p(s,7,115) in let s = p(s,8,105) in let s = p(s,9,122) in let s = p(s,10,101) in let s = p(s,11,95) in
  let s = p(s,12,112) in let s = p(s,13,101) in let s = p(s,14,114) in let s = p(s,15,99) in let s = p(s,16,104) in let s = p(s,17,117) in
  let s = p(s,18,110) in let s = p(s,19,107) in let s = p(s,20,32) in let s = p(s,21,61) in let s = p(s,22,32) in let s = p(s,23,49) in
  let s = p(s,24,48) in let s = p(s,25,48) in let s = p(s,26,48) in let s = p(s,27,48) in let s = p(s,28,48) in let s = p(s,29,48) in
  let s = p(s,30,48) in let s = p(s,31,48) in let s = p(s,32,10) in
  run_case(s, 10, 33, 0);

fn t11(s:ints) -> ints =
  let s = p(s,0,97) in let s = p(s,1,108) in let s = p(s,2,108) in let s = p(s,3,111) in let s = p(s,4,119) in let s = p(s,5,95) in
  let s = p(s,6,98) in let s = p(s,7,97) in let s = p(s,8,116) in let s = p(s,9,99) in let s = p(s,10,104) in let s = p(s,11,95) in
  let s = p(s,12,109) in let s = p(s,13,111) in let s = p(s,14,100) in let s = p(s,15,101) in let s = p(s,16,32) in let s = p(s,17,61) in
  let s = p(s,18,32) in let s = p(s,19,49) in let s = p(s,20,10) in
  run_case(s, 11, 21, 0);

fn t12(s:ints) -> ints =
  let s = p(s,0,91) in let s = p(s,1,115) in let s = p(s,2,101) in let s = p(s,3,97) in let s = p(s,4,114) in let s = p(s,5,99) in
  let s = p(s,6,104) in let s = p(s,7,93) in let s = p(s,8,10) in let s = p(s,9,116) in let s = p(s,10,116) in let s = p(s,11,108) in
  let s = p(s,12,32) in let s = p(s,13,61) in let s = p(s,14,32) in let s = p(s,15,51) in let s = p(s,16,48) in let s = p(s,17,48) in
  let s = p(s,18,10) in let s = p(s,19,109) in let s = p(s,20,97) in let s = p(s,21,120) in let s = p(s,22,95) in let s = p(s,23,109) in
  let s = p(s,24,101) in let s = p(s,25,109) in let s = p(s,26,95) in let s = p(s,27,117) in let s = p(s,28,115) in let s = p(s,29,97) in
  let s = p(s,30,103) in let s = p(s,31,101) in let s = p(s,32,95) in let s = p(s,33,109) in let s = p(s,34,98) in let s = p(s,35,32) in
  let s = p(s,36,61) in let s = p(s,37,32) in let s = p(s,38,53) in let s = p(s,39,49) in let s = p(s,40,50) in let s = p(s,41,10) in
  run_case(s, 12, 42, 0);

fn t13(s:ints) -> ints =
  let s = p(s,0,91) in let s = p(s,1,115) in let s = p(s,2,117) in let s = p(s,3,98) in let s = p(s,4,115) in let s = p(s,5,101) in
  let s = p(s,6,97) in let s = p(s,7,114) in let s = p(s,8,99) in let s = p(s,9,104) in let s = p(s,10,93) in let s = p(s,11,13) in
  let s = p(s,12,10) in let s = p(s,13,109) in let s = p(s,14,97) in let s = p(s,15,120) in let s = p(s,16,95) in let s = p(s,17,114) in
  let s = p(s,18,101) in let s = p(s,19,115) in let s = p(s,20,117) in let s = p(s,21,108) in let s = p(s,22,116) in let s = p(s,23,95) in
  let s = p(s,24,114) in let s = p(s,25,111) in let s = p(s,26,119) in let s = p(s,27,115) in let s = p(s,28,32) in let s = p(s,29,61) in
  let s = p(s,30,32) in let s = p(s,31,49) in let s = p(s,32,48) in let s = p(s,33,48) in let s = p(s,34,48) in let s = p(s,35,48) in
  let s = p(s,36,13) in let s = p(s,37,10) in let s = p(s,38,116) in let s = p(s,39,116) in let s = p(s,40,108) in let s = p(s,41,32) in
  let s = p(s,42,61) in let s = p(s,43,32) in let s = p(s,44,54) in let s = p(s,45,48) in let s = p(s,46,13) in let s = p(s,47,10) in
  run_case(s, 13, 48, 0);

fn t14(s:ints) -> ints =
  let s = p(s,0,35) in let s = p(s,1,32) in let s = p(s,2,104) in let s = p(s,3,97) in let s = p(s,4,115) in let s = p(s,5,104) in
  let s = p(s,6,32) in let s = p(s,7,99) in let s = p(s,8,111) in let s = p(s,9,109) in let s = p(s,10,109) in let s = p(s,11,101) in
  let s = p(s,12,110) in let s = p(s,13,116) in let s = p(s,14,10) in let s = p(s,15,116) in let s = p(s,16,116) in let s = p(s,17,108) in
  let s = p(s,18,32) in let s = p(s,19,61) in let s = p(s,20,32) in let s = p(s,21,54) in let s = p(s,22,48) in let s = p(s,23,48) in
  let s = p(s,24,10) in
  run_case(s, 14, 25, 0);

fn t15(s:ints) -> ints =
  let s = p(s,0,59) in let s = p(s,1,32) in let s = p(s,2,115) in let s = p(s,3,101) in let s = p(s,4,109) in let s = p(s,5,105) in
  let s = p(s,6,32) in let s = p(s,7,99) in let s = p(s,8,111) in let s = p(s,9,109) in let s = p(s,10,109) in let s = p(s,11,101) in
  let s = p(s,12,110) in let s = p(s,13,116) in let s = p(s,14,10) in let s = p(s,15,97) in let s = p(s,16,108) in let s = p(s,17,108) in
  let s = p(s,18,111) in let s = p(s,19,119) in let s = p(s,20,95) in let s = p(s,21,98) in let s = p(s,22,97) in let s = p(s,23,116) in
  let s = p(s,24,99) in let s = p(s,25,104) in let s = p(s,26,95) in let s = p(s,27,109) in let s = p(s,28,111) in let s = p(s,29,100) in
  let s = p(s,30,101) in let s = p(s,31,32) in let s = p(s,32,61) in let s = p(s,33,32) in let s = p(s,34,48) in let s = p(s,35,10) in
  run_case(s, 15, 36, 0);

fn t16(s:ints) -> ints =
  let s = p(s,0,101) in let s = p(s,1,110) in let s = p(s,2,97) in let s = p(s,3,98) in let s = p(s,4,108) in let s = p(s,5,101) in
  let s = p(s,6,95) in let s = p(s,7,108) in let s = p(s,8,111) in let s = p(s,9,111) in let s = p(s,10,107) in let s = p(s,11,117) in
  let s = p(s,12,112) in let s = p(s,13,115) in let s = p(s,14,32) in let s = p(s,15,61) in let s = p(s,16,32) in let s = p(s,17,116) in
  let s = p(s,18,114) in let s = p(s,19,117) in let s = p(s,20,101) in let s = p(s,21,32) in let s = p(s,22,59) in let s = p(s,23,32) in
  let s = p(s,24,105) in let s = p(s,25,110) in let s = p(s,26,108) in let s = p(s,27,105) in let s = p(s,28,110) in let s = p(s,29,101) in
  let s = p(s,30,10) in let s = p(s,31,116) in let s = p(s,32,116) in let s = p(s,33,108) in let s = p(s,34,32) in let s = p(s,35,61) in
  let s = p(s,36,32) in let s = p(s,37,49) in let s = p(s,38,50) in let s = p(s,39,48) in let s = p(s,40,10) in
  run_case(s, 16, 41, 0);

fn t17(s:ints) -> ints =
  let s = p(s,0,32) in let s = p(s,1,32) in let s = p(s,2,116) in let s = p(s,3,116) in let s = p(s,4,108) in let s = p(s,5,32) in
  let s = p(s,6,32) in let s = p(s,7,32) in let s = p(s,8,61) in let s = p(s,9,32) in let s = p(s,10,32) in let s = p(s,11,32) in
  let s = p(s,12,57) in let s = p(s,13,48) in let s = p(s,14,48) in let s = p(s,15,10) in
  run_case(s, 17, 16, 0);

fn t18(s:ints) -> ints =
  let s = p(s,0,109) in let s = p(s,1,97) in let s = p(s,2,120) in let s = p(s,3,95) in let s = p(s,4,109) in let s = p(s,5,97) in
  let s = p(s,6,99) in let s = p(s,7,114) in let s = p(s,8,111) in let s = p(s,9,95) in let s = p(s,10,100) in let s = p(s,11,101) in
  let s = p(s,12,112) in let s = p(s,13,116) in let s = p(s,14,104) in let s = p(s,15,61) in let s = p(s,16,53) in let s = p(s,17,48) in
  let s = p(s,18,10) in let s = p(s,19,97) in let s = p(s,20,108) in let s = p(s,21,108) in let s = p(s,22,111) in let s = p(s,23,119) in
  let s = p(s,24,95) in let s = p(s,25,98) in let s = p(s,26,97) in let s = p(s,27,116) in let s = p(s,28,99) in let s = p(s,29,104) in
  let s = p(s,30,95) in let s = p(s,31,109) in let s = p(s,32,111) in let s = p(s,33,100) in let s = p(s,34,101) in let s = p(s,35,61) in
  let s = p(s,36,49) in let s = p(s,37,10) in
  run_case(s, 18, 38, 0);

fn t19(s:ints) -> ints =
  let s = p(s,0,115) in let s = p(s,1,101) in let s = p(s,2,97) in let s = p(s,3,114) in let s = p(s,4,99) in let s = p(s,5,104) in
  let s = p(s,6,95) in let s = p(s,7,112) in let s = p(s,8,114) in let s = p(s,9,111) in let s = p(s,10,99) in let s = p(s,11,101) in
  let s = p(s,12,115) in let s = p(s,13,115) in let s = p(s,14,95) in let s = p(s,15,109) in let s = p(s,16,111) in let s = p(s,17,100) in
  let s = p(s,18,101) in let s = p(s,19,32) in let s = p(s,20,61) in let s = p(s,21,32) in let s = p(s,22,115) in let s = p(s,23,101) in
  let s = p(s,24,112) in let s = p(s,25,97) in let s = p(s,26,114) in let s = p(s,27,97) in let s = p(s,28,116) in let s = p(s,29,101) in
  run_case(s, 19, 30, 0);

fn t20(s:ints) -> ints =
  let s = p(s,0,91) in let s = p(s,1,115) in let s = p(s,2,101) in let s = p(s,3,97) in let s = p(s,4,114) in let s = p(s,5,99) in
  let s = p(s,6,104) in let s = p(s,7,93) in let s = p(s,8,10) in let s = p(s,9,116) in let s = p(s,10,116) in let s = p(s,11,108) in
  let s = p(s,12,32) in let s = p(s,13,61) in let s = p(s,14,32) in let s = p(s,15,54) in let s = p(s,16,48) in let s = p(s,17,48) in
  let s = p(s,18,10) in let s = p(s,19,109) in let s = p(s,20,97) in let s = p(s,21,120) in let s = p(s,22,95) in let s = p(s,23,109) in
  let s = p(s,24,101) in let s = p(s,25,109) in let s = p(s,26,95) in let s = p(s,27,117) in let s = p(s,28,115) in let s = p(s,29,97) in
  let s = p(s,30,103) in let s = p(s,31,101) in let s = p(s,32,95) in let s = p(s,33,109) in let s = p(s,34,98) in let s = p(s,35,32) in
  let s = p(s,36,61) in let s = p(s,37,32) in let s = p(s,38,50) in let s = p(s,39,53) in let s = p(s,40,54) in let s = p(s,41,10) in
  let s = p(s,42,101) in let s = p(s,43,110) in let s = p(s,44,97) in let s = p(s,45,98) in let s = p(s,46,108) in let s = p(s,47,101) in
  let s = p(s,48,95) in let s = p(s,49,108) in let s = p(s,50,111) in let s = p(s,51,111) in let s = p(s,52,107) in let s = p(s,53,117) in
  let s = p(s,54,112) in let s = p(s,55,115) in let s = p(s,56,32) in let s = p(s,57,61) in let s = p(s,58,32) in let s = p(s,59,49) in
  let s = p(s,60,10) in
  run_case(s, 20, 61, 0);

fn t21(s:ints) -> ints =
  let s = p(s,0,91) in let s = p(s,1,97) in let s = p(s,2,93) in let s = p(s,3,13) in let s = p(s,4,10) in let s = p(s,5,109) in
  let s = p(s,6,97) in let s = p(s,7,120) in let s = p(s,8,95) in let s = p(s,9,115) in let s = p(s,10,101) in let s = p(s,11,97) in
  let s = p(s,12,114) in let s = p(s,13,99) in let s = p(s,14,104) in let s = p(s,15,101) in let s = p(s,16,115) in let s = p(s,17,95) in
  let s = p(s,18,112) in let s = p(s,19,101) in let s = p(s,20,114) in let s = p(s,21,95) in let s = p(s,22,99) in let s = p(s,23,112) in
  let s = p(s,24,117) in let s = p(s,25,61) in let s = p(s,26,50) in let s = p(s,27,13) in let s = p(s,28,10) in let s = p(s,29,98) in
  let s = p(s,30,97) in let s = p(s,31,115) in let s = p(s,32,101) in let s = p(s,33,95) in let s = p(s,34,109) in let s = p(s,35,97) in
  let s = p(s,36,120) in let s = p(s,37,95) in let s = p(s,38,115) in let s = p(s,39,101) in let s = p(s,40,97) in let s = p(s,41,114) in
  let s = p(s,42,99) in let s = p(s,43,104) in let s = p(s,44,101) in let s = p(s,45,115) in let s = p(s,46,61) in let s = p(s,47,54) in
  let s = p(s,48,13) in let s = p(s,49,10) in let s = p(s,50,109) in let s = p(s,51,97) in let s = p(s,52,120) in let s = p(s,53,95) in
  let s = p(s,54,114) in let s = p(s,55,116) in let s = p(s,56,95) in let s = p(s,57,115) in let s = p(s,58,101) in let s = p(s,59,97) in
  let s = p(s,60,114) in let s = p(s,61,99) in let s = p(s,62,104) in let s = p(s,63,95) in let s = p(s,64,109) in let s = p(s,65,117) in
  let s = p(s,66,108) in let s = p(s,67,116) in let s = p(s,68,105) in let s = p(s,69,112) in let s = p(s,70,108) in let s = p(s,71,105) in
  let s = p(s,72,101) in let s = p(s,73,114) in let s = p(s,74,61) in let s = p(s,75,49) in let s = p(s,76,13) in let s = p(s,77,10) in
  let s = p(s,78,109) in let s = p(s,79,97) in let s = p(s,80,120) in let s = p(s,81,95) in let s = p(s,82,109) in let s = p(s,83,97) in
  let s = p(s,84,99) in let s = p(s,85,114) in let s = p(s,86,111) in let s = p(s,87,95) in let s = p(s,88,100) in let s = p(s,89,101) in
  let s = p(s,90,112) in let s = p(s,91,116) in let s = p(s,92,104) in let s = p(s,93,61) in let s = p(s,94,49) in let s = p(s,95,48) in
  let s = p(s,96,48) in let s = p(s,97,13) in let s = p(s,98,10) in let s = p(s,99,109) in let s = p(s,100,97) in let s = p(s,101,120) in
  let s = p(s,102,95) in let s = p(s,103,115) in let s = p(s,104,117) in let s = p(s,105,98) in let s = p(s,106,115) in let s = p(s,107,101) in
  let s = p(s,108,97) in let s = p(s,109,114) in let s = p(s,110,99) in let s = p(s,111,104) in let s = p(s,112,95) in let s = p(s,113,114) in
  let s = p(s,114,101) in let s = p(s,115,115) in let s = p(s,116,117) in let s = p(s,117,108) in let s = p(s,118,116) in let s = p(s,119,115) in
  let s = p(s,120,61) in let s = p(s,121,49) in let s = p(s,122,48) in let s = p(s,123,48) in let s = p(s,124,48) in let s = p(s,125,48) in
  let s = p(s,126,13) in let s = p(s,127,10) in let s = p(s,128,109) in let s = p(s,129,97) in let s = p(s,130,120) in let s = p(s,131,95) in
  let s = p(s,132,114) in let s = p(s,133,101) in let s = p(s,134,115) in let s = p(s,135,117) in let s = p(s,136,108) in let s = p(s,137,116) in
  let s = p(s,138,95) in let s = p(s,139,114) in let s = p(s,140,111) in let s = p(s,141,119) in let s = p(s,142,115) in let s = p(s,143,61) in
  let s = p(s,144,53) in let s = p(s,145,48) in let s = p(s,146,48) in let s = p(s,147,48) in let s = p(s,148,48) in let s = p(s,149,13) in
  let s = p(s,150,10) in
  run_case(s, 21, 151, 0);

fn t22(s:ints) -> ints =
  let s = p(s,0,91) in let s = p(s,1,98) in let s = p(s,2,93) in let s = p(s,3,13) in let s = p(s,4,10) in let s = p(s,5,109) in
  let s = p(s,6,97) in let s = p(s,7,120) in let s = p(s,8,95) in let s = p(s,9,109) in let s = p(s,10,101) in let s = p(s,11,109) in
  let s = p(s,12,95) in let s = p(s,13,117) in let s = p(s,14,115) in let s = p(s,15,97) in let s = p(s,16,103) in let s = p(s,17,101) in
  let s = p(s,18,95) in let s = p(s,19,109) in let s = p(s,20,98) in let s = p(s,21,61) in let s = p(s,22,50) in let s = p(s,23,48) in
  let s = p(s,24,48) in let s = p(s,25,13) in let s = p(s,26,10) in let s = p(s,27,116) in let s = p(s,28,116) in let s = p(s,29,108) in
  let s = p(s,30,61) in let s = p(s,31,54) in let s = p(s,32,48) in let s = p(s,33,48) in let s = p(s,34,13) in let s = p(s,35,10) in
  let s = p(s,36,115) in let s = p(s,37,101) in let s = p(s,38,97) in let s = p(s,39,114) in let s = p(s,40,99) in let s = p(s,41,104) in
  let s = p(s,42,95) in let s = p(s,43,112) in let s = p(s,44,114) in let s = p(s,45,111) in let s = p(s,46,99) in let s = p(s,47,101) in
  let s = p(s,48,115) in let s = p(s,49,115) in let s = p(s,50,95) in let s = p(s,51,109) in let s = p(s,52,111) in let s = p(s,53,100) in
  let s = p(s,54,101) in let s = p(s,55,61) in let s = p(s,56,97) in let s = p(s,57,117) in let s = p(s,58,116) in let s = p(s,59,111) in
  let s = p(s,60,13) in let s = p(s,61,10) in let s = p(s,62,101) in let s = p(s,63,110) in let s = p(s,64,97) in let s = p(s,65,98) in
  let s = p(s,66,108) in let s = p(s,67,101) in let s = p(s,68,95) in let s = p(s,69,108) in let s = p(s,70,111) in let s = p(s,71,111) in
  let s = p(s,72,107) in let s = p(s,73,117) in let s = p(s,74,112) in let s = p(s,75,115) in let s = p(s,76,61) in let s = p(s,77,116) in
  let s = p(s,78,114) in let s = p(s,79,117) in let s = p(s,80,101) in let s = p(s,81,13) in let s = p(s,82,10) in let s = p(s,83,109) in
  let s = p(s,84,97) in let s = p(s,85,120) in let s = p(s,86,95) in let s = p(s,87,114) in let s = p(s,88,97) in let s = p(s,89,119) in
  let s = p(s,90,115) in let s = p(s,91,105) in let s = p(s,92,122) in let s = p(s,93,101) in let s = p(s,94,95) in let s = p(s,95,112) in
  let s = p(s,96,101) in let s = p(s,97,114) in let s = p(s,98,99) in let s = p(s,99,104) in let s = p(s,100,117) in let s = p(s,101,110) in
  let s = p(s,102,107) in let s = p(s,103,61) in let s = p(s,104,49) in let s = p(s,105,48) in let s = p(s,106,48) in let s = p(s,107,48) in
  let s = p(s,108,48) in let s = p(s,109,13) in let s = p(s,110,10) in let s = p(s,111,97) in let s = p(s,112,108) in let s = p(s,113,108) in
  let s = p(s,114,111) in let s = p(s,115,119) in let s = p(s,116,95) in let s = p(s,117,98) in let s = p(s,118,97) in let s = p(s,119,116) in
  let s = p(s,120,99) in let s = p(s,121,104) in let s = p(s,122,95) in let s = p(s,123,109) in let s = p(s,124,111) in let s = p(s,125,100) in
  let s = p(s,126,101) in let s = p(s,127,61) in let s = p(s,128,49) in let s = p(s,129,13) in let s = p(s,130,10) in
  run_case(s, 22, 131, 0);

fn t23(s:ints) -> ints =
  let s = p(s,0,84) in let s = p(s,1,84) in let s = p(s,2,76) in let s = p(s,3,32) in let s = p(s,4,61) in let s = p(s,5,32) in
  let s = p(s,6,54) in let s = p(s,7,48) in let s = p(s,8,48) in let s = p(s,9,10) in
  run_case(s, 23, 10, 5);

fn t24(s:ints) -> ints =
  let s = p(s,0,117) in let s = p(s,1,110) in let s = p(s,2,107) in let s = p(s,3,110) in let s = p(s,4,111) in let s = p(s,5,119) in
  let s = p(s,6,110) in let s = p(s,7,95) in let s = p(s,8,107) in let s = p(s,9,101) in let s = p(s,10,121) in let s = p(s,11,32) in
  let s = p(s,12,61) in let s = p(s,13,32) in let s = p(s,14,49) in let s = p(s,15,10) in
  run_case(s, 24, 16, 5);

fn t25(s:ints) -> ints =
  let s = p(s,0,116) in let s = p(s,1,116) in let s = p(s,2,108) in let s = p(s,3,95) in let s = p(s,4,101) in let s = p(s,5,120) in
  let s = p(s,6,116) in let s = p(s,7,114) in let s = p(s,8,97) in let s = p(s,9,32) in let s = p(s,10,61) in let s = p(s,11,32) in
  let s = p(s,12,53) in let s = p(s,13,10) in
  run_case(s, 25, 14, 5);

fn t26(s:ints) -> ints =
  let s = p(s,0,116) in let s = p(s,1,116) in let s = p(s,2,32) in let s = p(s,3,61) in let s = p(s,4,32) in let s = p(s,5,49) in
  let s = p(s,6,48) in let s = p(s,7,10) in
  run_case(s, 26, 8, 5);

fn t27(s:ints) -> ints =
  let s = p(s,0,116) in let s = p(s,1,116) in let s = p(s,2,108) in let s = p(s,3,32) in let s = p(s,4,61) in let s = p(s,5,32) in
  let s = p(s,6,49) in let s = p(s,7,48) in let s = p(s,8,10) in let s = p(s,9,116) in let s = p(s,10,116) in let s = p(s,11,108) in
  let s = p(s,12,32) in let s = p(s,13,61) in let s = p(s,14,32) in let s = p(s,15,50) in let s = p(s,16,48) in let s = p(s,17,10) in
  run_case(s, 27, 18, 6);

fn t28(s:ints) -> ints =
  let s = p(s,0,101) in let s = p(s,1,110) in let s = p(s,2,97) in let s = p(s,3,98) in let s = p(s,4,108) in let s = p(s,5,101) in
  let s = p(s,6,95) in let s = p(s,7,108) in let s = p(s,8,111) in let s = p(s,9,111) in let s = p(s,10,107) in let s = p(s,11,117) in
  let s = p(s,12,112) in let s = p(s,13,115) in let s = p(s,14,32) in let s = p(s,15,61) in let s = p(s,16,32) in let s = p(s,17,49) in
  let s = p(s,18,10) in let s = p(s,19,116) in let s = p(s,20,116) in let s = p(s,21,108) in let s = p(s,22,32) in let s = p(s,23,61) in
  let s = p(s,24,32) in let s = p(s,25,54) in let s = p(s,26,48) in let s = p(s,27,10) in let s = p(s,28,101) in let s = p(s,29,110) in
  let s = p(s,30,97) in let s = p(s,31,98) in let s = p(s,32,108) in let s = p(s,33,101) in let s = p(s,34,95) in let s = p(s,35,108) in
  let s = p(s,36,111) in let s = p(s,37,111) in let s = p(s,38,107) in let s = p(s,39,117) in let s = p(s,40,112) in let s = p(s,41,115) in
  let s = p(s,42,32) in let s = p(s,43,61) in let s = p(s,44,32) in let s = p(s,45,48) in let s = p(s,46,10) in
  run_case(s, 28, 47, 6);

fn t29(s:ints) -> ints =
  let s = p(s,0,109) in let s = p(s,1,97) in let s = p(s,2,120) in let s = p(s,3,95) in let s = p(s,4,109) in let s = p(s,5,101) in
  let s = p(s,6,109) in let s = p(s,7,95) in let s = p(s,8,117) in let s = p(s,9,115) in let s = p(s,10,97) in let s = p(s,11,103) in
  let s = p(s,12,101) in let s = p(s,13,95) in let s = p(s,14,109) in let s = p(s,15,98) in let s = p(s,16,32) in let s = p(s,17,61) in
  let s = p(s,18,32) in let s = p(s,19,49) in let s = p(s,20,48) in let s = p(s,21,48) in let s = p(s,22,10) in let s = p(s,23,109) in
  let s = p(s,24,97) in let s = p(s,25,120) in let s = p(s,26,95) in let s = p(s,27,109) in let s = p(s,28,101) in let s = p(s,29,109) in
  let s = p(s,30,95) in let s = p(s,31,117) in let s = p(s,32,115) in let s = p(s,33,97) in let s = p(s,34,103) in let s = p(s,35,101) in
  let s = p(s,36,95) in let s = p(s,37,109) in let s = p(s,38,98) in let s = p(s,39,32) in let s = p(s,40,61) in let s = p(s,41,32) in
  let s = p(s,42,50) in let s = p(s,43,48) in let s = p(s,44,48) in let s = p(s,45,10) in
  run_case(s, 29, 46, 6);

fn t30(s:ints) -> ints =
  let s = p(s,0,97) in let s = p(s,1,108) in let s = p(s,2,108) in let s = p(s,3,111) in let s = p(s,4,119) in let s = p(s,5,95) in
  let s = p(s,6,98) in let s = p(s,7,97) in let s = p(s,8,116) in let s = p(s,9,99) in let s = p(s,10,104) in let s = p(s,11,95) in
  let s = p(s,12,109) in let s = p(s,13,111) in let s = p(s,14,100) in let s = p(s,15,101) in let s = p(s,16,32) in let s = p(s,17,61) in
  let s = p(s,18,32) in let s = p(s,19,49) in let s = p(s,20,13) in let s = p(s,21,10) in let s = p(s,22,116) in let s = p(s,23,116) in
  let s = p(s,24,108) in let s = p(s,25,32) in let s = p(s,26,61) in let s = p(s,27,32) in let s = p(s,28,54) in let s = p(s,29,48) in
  let s = p(s,30,13) in let s = p(s,31,10) in let s = p(s,32,97) in let s = p(s,33,108) in let s = p(s,34,108) in let s = p(s,35,111) in
  let s = p(s,36,119) in let s = p(s,37,95) in let s = p(s,38,98) in let s = p(s,39,97) in let s = p(s,40,116) in let s = p(s,41,99) in
  let s = p(s,42,104) in let s = p(s,43,95) in let s = p(s,44,109) in let s = p(s,45,111) in let s = p(s,46,100) in let s = p(s,47,101) in
  let s = p(s,48,32) in let s = p(s,49,61) in let s = p(s,50,32) in let s = p(s,51,48) in let s = p(s,52,13) in let s = p(s,53,10) in
  run_case(s, 30, 54, 6);

fn t31(s:ints) -> ints =
  let s = p(s,0,109) in let s = p(s,1,97) in let s = p(s,2,120) in let s = p(s,3,95) in let s = p(s,4,109) in let s = p(s,5,97) in
  let s = p(s,6,99) in let s = p(s,7,114) in let s = p(s,8,111) in let s = p(s,9,95) in let s = p(s,10,100) in let s = p(s,11,101) in
  let s = p(s,12,112) in let s = p(s,13,116) in let s = p(s,14,104) in let s = p(s,15,32) in let s = p(s,16,61) in let s = p(s,17,32) in
  let s = p(s,18,49) in let s = p(s,19,48) in let s = p(s,20,10) in let s = p(s,21,109) in let s = p(s,22,97) in let s = p(s,23,120) in
  let s = p(s,24,95) in let s = p(s,25,109) in let s = p(s,26,97) in let s = p(s,27,99) in let s = p(s,28,114) in let s = p(s,29,111) in
  let s = p(s,30,95) in let s = p(s,31,100) in let s = p(s,32,101) in let s = p(s,33,112) in let s = p(s,34,116) in let s = p(s,35,104) in
  let s = p(s,36,32) in let s = p(s,37,61) in let s = p(s,38,32) in let s = p(s,39,50) in let s = p(s,40,48) in let s = p(s,41,10) in
  run_case(s, 31, 42, 6);

fn t32(s:ints) -> ints =
  let s = p(s,0,9) in let s = p(s,1,116) in let s = p(s,2,116) in let s = p(s,3,108) in let s = p(s,4,32) in let s = p(s,5,61) in
  let s = p(s,6,32) in let s = p(s,7,54) in let s = p(s,8,48) in let s = p(s,9,10) in
  run_case(s, 32, 10, 2);

fn t33(s:ints) -> ints =
  let s = p(s,0,116) in let s = p(s,1,116) in let s = p(s,2,108) in let s = p(s,3,32) in let s = p(s,4,61) in let s = p(s,5,9) in
  let s = p(s,6,54) in let s = p(s,7,48) in let s = p(s,8,10) in
  run_case(s, 33, 9, 2);

fn t34(s:ints) -> ints =
  let s = p(s,0,116) in let s = p(s,1,116) in let s = p(s,2,108) in let s = p(s,3,32) in let s = p(s,4,61) in let s = p(s,5,32) in
  let s = p(s,6,54) in let s = p(s,7,48) in let s = p(s,8,1) in let s = p(s,9,10) in
  run_case(s, 34, 10, 1);

fn t35(s:ints) -> ints =
  let s = p(s,0,116) in let s = p(s,1,116) in let s = p(s,2,108) in let s = p(s,3,32) in let s = p(s,4,61) in let s = p(s,5,32) in
  let s = p(s,6,7) in let s = p(s,7,54) in let s = p(s,8,48) in let s = p(s,9,10) in
  run_case(s, 35, 10, 1);

fn t36(s:ints) -> ints =
  let s = p(s,0,116) in let s = p(s,1,116) in let s = p(s,2,108) in let s = p(s,3,32) in let s = p(s,4,61) in let s = p(s,5,32) in
  let s = p(s,6,27) in let s = p(s,7,54) in let s = p(s,8,48) in let s = p(s,9,10) in
  run_case(s, 36, 10, 1);

fn t37(s:ints) -> ints =
  let s = p(s,0,116) in let s = p(s,1,116) in let s = p(s,2,108) in let s = p(s,3,32) in let s = p(s,4,61) in let s = p(s,5,32) in
  let s = p(s,6,54) in let s = p(s,7,48) in let s = p(s,8,127) in let s = p(s,9,10) in
  run_case(s, 37, 10, 1);

fn t38(s:ints) -> ints =
  let s = p(s,0,116) in let s = p(s,1,116) in let s = p(s,2,108) in let s = p(s,3,32) in let s = p(s,4,61) in let s = p(s,5,32) in
  let s = p(s,6,54) in let s = p(s,7,48) in let s = p(s,8,13) in let s = p(s,9,97) in let s = p(s,10,108) in let s = p(s,11,108) in
  let s = p(s,12,111) in let s = p(s,13,119) in let s = p(s,14,95) in let s = p(s,15,98) in let s = p(s,16,97) in let s = p(s,17,116) in
  let s = p(s,18,99) in let s = p(s,19,104) in let s = p(s,20,95) in let s = p(s,21,109) in let s = p(s,22,111) in let s = p(s,23,100) in
  let s = p(s,24,101) in let s = p(s,25,32) in let s = p(s,26,61) in let s = p(s,27,32) in let s = p(s,28,49) in let s = p(s,29,10) in
  run_case(s, 38, 30, 7);

fn t39(s:ints) -> ints =
  let s = p(s,0,116) in let s = p(s,1,116) in let s = p(s,2,108) in let s = p(s,3,32) in let s = p(s,4,61) in let s = p(s,5,32) in
  let s = p(s,6,54) in let s = p(s,7,48) in let s = p(s,8,13) in
  run_case(s, 39, 9, 7);

fn t40(s:ints) -> ints =
  run_case(s, 40, 0, 8);

fn t41(s:ints) -> ints =
  let s = p(s,0,35) in let s = p(s,1,32) in let s = p(s,2,99) in let s = p(s,3,111) in let s = p(s,4,109) in let s = p(s,5,109) in
  let s = p(s,6,101) in let s = p(s,7,110) in let s = p(s,8,116) in let s = p(s,9,32) in let s = p(s,10,111) in let s = p(s,11,110) in
  let s = p(s,12,108) in let s = p(s,13,121) in let s = p(s,14,10) in let s = p(s,15,91) in let s = p(s,16,115) in let s = p(s,17,101) in
  let s = p(s,18,97) in let s = p(s,19,114) in let s = p(s,20,99) in let s = p(s,21,104) in let s = p(s,22,93) in let s = p(s,23,10) in
  run_case(s, 41, 24, 8);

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
  wr(s, 7, 1397771341);

fn main(s:ints) -> ints =
  finish_main(iterate(sum_pass_step, 44, wr(run_all_d(run_all_c(run_all_b(run_all_a(s)))), 1, 0), 0));
