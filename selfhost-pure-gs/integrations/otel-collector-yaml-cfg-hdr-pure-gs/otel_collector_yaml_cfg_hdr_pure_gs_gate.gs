// otel_collector_yaml_cfg_hdr_pure_gs_gate.gs
// Pure-GS zero-libc ELF64 validator for OpenTelemetry Collector YAML config headers.
// Allowlisted top-level keys (12):
//   1  receivers        (bit 1)
//   2  processors       (bit 2)
//   3  exporters        (bit 4)
//   4  extensions       (bit 8)
//   5  connectors       (bit 16)
//   6  service          (bit 32)
//   7  telemetry        (bit 64)
//   8  pipelines        (bit 128)
//   9  config_sources   (bit 256)
//  10  debug            (bit 512)
//  11  zpages           (bit 1024)
//  12  health_check     (bit 2048)
// Magic header: 0x4F54454C ("OTEL" = 1330922828)

fn rd(s:ints, i:int) -> int = ints_get(s, i, 0);
fn wr(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn is_key_char(c:int) -> int =
  ((c >= 97) && (c <= 122)) ? 1 :
  ((c >= 65) && (c <= 90)) ? 1 :
  ((c >= 48) && (c <= 57)) ? 1 :
  (c == 95) ? 1 : (c == 45) ? 1 : (c == 46) ? 1 : 0;

fn kb(s:ints, j:int) -> int = rd(s, 216 + j);

fn is_k1(s:ints, l:int) -> int =
  (l != 9) ? 0 :
  ((kb(s,0)==114)&&(kb(s,1)==101)&&(kb(s,2)==99)&&(kb(s,3)==101)&&(kb(s,4)==105)&&
   (kb(s,5)==118)&&(kb(s,6)==101)&&(kb(s,7)==114)&&(kb(s,8)==115)) ? 1 : 0;

fn is_k2(s:ints, l:int) -> int =
  (l != 10) ? 0 :
  ((kb(s,0)==112)&&(kb(s,1)==114)&&(kb(s,2)==111)&&(kb(s,3)==99)&&(kb(s,4)==101)&&
   (kb(s,5)==115)&&(kb(s,6)==115)&&(kb(s,7)==111)&&(kb(s,8)==114)&&(kb(s,9)==115)) ? 1 : 0;

fn is_k3(s:ints, l:int) -> int =
  (l != 9) ? 0 :
  ((kb(s,0)==101)&&(kb(s,1)==120)&&(kb(s,2)==112)&&(kb(s,3)==111)&&(kb(s,4)==114)&&
   (kb(s,5)==116)&&(kb(s,6)==101)&&(kb(s,7)==114)&&(kb(s,8)==115)) ? 1 : 0;

fn is_k4(s:ints, l:int) -> int =
  (l != 10) ? 0 :
  ((kb(s,0)==101)&&(kb(s,1)==120)&&(kb(s,2)==116)&&(kb(s,3)==101)&&(kb(s,4)==110)&&
   (kb(s,5)==115)&&(kb(s,6)==105)&&(kb(s,7)==111)&&(kb(s,8)==110)&&(kb(s,9)==115)) ? 1 : 0;

fn is_k5(s:ints, l:int) -> int =
  (l != 10) ? 0 :
  ((kb(s,0)==99)&&(kb(s,1)==111)&&(kb(s,2)==110)&&(kb(s,3)==110)&&(kb(s,4)==101)&&
   (kb(s,5)==99)&&(kb(s,6)==116)&&(kb(s,7)==111)&&(kb(s,8)==114)&&(kb(s,9)==115)) ? 1 : 0;

fn is_k6(s:ints, l:int) -> int =
  (l != 7) ? 0 :
  ((kb(s,0)==115)&&(kb(s,1)==101)&&(kb(s,2)==114)&&(kb(s,3)==118)&&(kb(s,4)==105)&&
   (kb(s,5)==99)&&(kb(s,6)==101)) ? 1 : 0;

fn is_k7(s:ints, l:int) -> int =
  (l != 9) ? 0 :
  ((kb(s,0)==116)&&(kb(s,1)==101)&&(kb(s,2)==108)&&(kb(s,3)==101)&&(kb(s,4)==109)&&
   (kb(s,5)==101)&&(kb(s,6)==116)&&(kb(s,7)==114)&&(kb(s,8)==121)) ? 1 : 0;

fn is_k8(s:ints, l:int) -> int =
  (l != 9) ? 0 :
  ((kb(s,0)==112)&&(kb(s,1)==105)&&(kb(s,2)==112)&&(kb(s,3)==101)&&(kb(s,4)==108)&&
   (kb(s,5)==105)&&(kb(s,6)==110)&&(kb(s,7)==101)&&(kb(s,8)==115)) ? 1 : 0;

fn is_k9(s:ints, l:int) -> int =
  (l != 14) ? 0 :
  ((kb(s,0)==99)&&(kb(s,1)==111)&&(kb(s,2)==110)&&(kb(s,3)==102)&&(kb(s,4)==105)&&
   (kb(s,5)==103)&&(kb(s,6)==95)&&(kb(s,7)==115)&&(kb(s,8)==111)&&(kb(s,9)==117)&&
   (kb(s,10)==114)&&(kb(s,11)==99)&&(kb(s,12)==101)&&(kb(s,13)==115)) ? 1 : 0;

fn is_k10(s:ints, l:int) -> int =
  (l != 5) ? 0 :
  ((kb(s,0)==100)&&(kb(s,1)==101)&&(kb(s,2)==98)&&(kb(s,3)==117)&&(kb(s,4)==103)) ? 1 : 0;

fn is_k11(s:ints, l:int) -> int =
  (l != 6) ? 0 :
  ((kb(s,0)==122)&&(kb(s,1)==112)&&(kb(s,2)==97)&&(kb(s,3)==103)&&(kb(s,4)==101)&&
   (kb(s,5)==115)) ? 1 : 0;

fn is_k12(s:ints, l:int) -> int =
  (l != 12) ? 0 :
  ((kb(s,0)==104)&&(kb(s,1)==101)&&(kb(s,2)==97)&&(kb(s,3)==108)&&(kb(s,4)==116)&&
   (kb(s,5)==104)&&(kb(s,6)==95)&&(kb(s,7)==99)&&(kb(s,8)==104)&&(kb(s,9)==101)&&
   (kb(s,10)==99)&&(kb(s,11)==107)) ? 1 : 0;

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
  let s = p(s,0,114) in let s = p(s,1,101) in let s = p(s,2,99) in let s = p(s,3,101) in let s = p(s,4,105) in let s = p(s,5,118) in
  let s = p(s,6,101) in let s = p(s,7,114) in let s = p(s,8,115) in let s = p(s,9,58) in
  run_case(s, 0, 10, 0);

fn t1(s:ints) -> ints =
  let s = p(s,0,112) in let s = p(s,1,114) in let s = p(s,2,111) in let s = p(s,3,99) in let s = p(s,4,101) in let s = p(s,5,115) in
  let s = p(s,6,115) in let s = p(s,7,111) in let s = p(s,8,114) in let s = p(s,9,115) in let s = p(s,10,58) in
  run_case(s, 1, 11, 0);

fn t2(s:ints) -> ints =
  let s = p(s,0,101) in let s = p(s,1,120) in let s = p(s,2,112) in let s = p(s,3,111) in let s = p(s,4,114) in let s = p(s,5,116) in
  let s = p(s,6,101) in let s = p(s,7,114) in let s = p(s,8,115) in let s = p(s,9,58) in let s = p(s,10,10) in
  run_case(s, 2, 11, 0);

fn t3(s:ints) -> ints =
  let s = p(s,0,101) in let s = p(s,1,120) in let s = p(s,2,116) in let s = p(s,3,101) in let s = p(s,4,110) in let s = p(s,5,115) in
  let s = p(s,6,105) in let s = p(s,7,111) in let s = p(s,8,110) in let s = p(s,9,115) in let s = p(s,10,58) in let s = p(s,11,10) in
  run_case(s, 3, 12, 0);

fn t4(s:ints) -> ints =
  let s = p(s,0,99) in let s = p(s,1,111) in let s = p(s,2,110) in let s = p(s,3,110) in let s = p(s,4,101) in let s = p(s,5,99) in
  let s = p(s,6,116) in let s = p(s,7,111) in let s = p(s,8,114) in let s = p(s,9,115) in let s = p(s,10,58) in let s = p(s,11,10) in
  run_case(s, 4, 12, 0);

fn t5(s:ints) -> ints =
  let s = p(s,0,115) in let s = p(s,1,101) in let s = p(s,2,114) in let s = p(s,3,118) in let s = p(s,4,105) in let s = p(s,5,99) in
  let s = p(s,6,101) in let s = p(s,7,58) in let s = p(s,8,10) in
  run_case(s, 5, 9, 0);

fn t6(s:ints) -> ints =
  let s = p(s,0,116) in let s = p(s,1,101) in let s = p(s,2,108) in let s = p(s,3,101) in let s = p(s,4,109) in let s = p(s,5,101) in
  let s = p(s,6,116) in let s = p(s,7,114) in let s = p(s,8,121) in let s = p(s,9,58) in let s = p(s,10,10) in
  run_case(s, 6, 11, 0);

fn t7(s:ints) -> ints =
  let s = p(s,0,112) in let s = p(s,1,105) in let s = p(s,2,112) in let s = p(s,3,101) in let s = p(s,4,108) in let s = p(s,5,105) in
  let s = p(s,6,110) in let s = p(s,7,101) in let s = p(s,8,115) in let s = p(s,9,58) in let s = p(s,10,10) in
  run_case(s, 7, 11, 0);

fn t8(s:ints) -> ints =
  let s = p(s,0,99) in let s = p(s,1,111) in let s = p(s,2,110) in let s = p(s,3,102) in let s = p(s,4,105) in let s = p(s,5,103) in
  let s = p(s,6,95) in let s = p(s,7,115) in let s = p(s,8,111) in let s = p(s,9,117) in let s = p(s,10,114) in let s = p(s,11,99) in
  let s = p(s,12,101) in let s = p(s,13,115) in let s = p(s,14,58) in let s = p(s,15,10) in
  run_case(s, 8, 16, 0);

fn t9(s:ints) -> ints =
  let s = p(s,0,100) in let s = p(s,1,101) in let s = p(s,2,98) in let s = p(s,3,117) in let s = p(s,4,103) in let s = p(s,5,58) in
  let s = p(s,6,10) in
  run_case(s, 9, 7, 0);

fn t10(s:ints) -> ints =
  let s = p(s,0,122) in let s = p(s,1,112) in let s = p(s,2,97) in let s = p(s,3,103) in let s = p(s,4,101) in let s = p(s,5,115) in
  let s = p(s,6,58) in let s = p(s,7,10) in
  run_case(s, 10, 8, 0);

fn t11(s:ints) -> ints =
  let s = p(s,0,104) in let s = p(s,1,101) in let s = p(s,2,97) in let s = p(s,3,108) in let s = p(s,4,116) in let s = p(s,5,104) in
  let s = p(s,6,95) in let s = p(s,7,99) in let s = p(s,8,104) in let s = p(s,9,101) in let s = p(s,10,99) in let s = p(s,11,107) in
  let s = p(s,12,58) in let s = p(s,13,10) in
  run_case(s, 11, 14, 0);

fn t12(s:ints) -> ints =
  let s = p(s,0,35) in let s = p(s,1,32) in let s = p(s,2,111) in let s = p(s,3,116) in let s = p(s,4,101) in let s = p(s,5,108) in
  let s = p(s,6,32) in let s = p(s,7,99) in let s = p(s,8,111) in let s = p(s,9,108) in let s = p(s,10,108) in let s = p(s,11,101) in
  let s = p(s,12,99) in let s = p(s,13,116) in let s = p(s,14,111) in let s = p(s,15,114) in let s = p(s,16,32) in let s = p(s,17,99) in
  let s = p(s,18,111) in let s = p(s,19,110) in let s = p(s,20,102) in let s = p(s,21,105) in let s = p(s,22,103) in let s = p(s,23,10) in
  let s = p(s,24,114) in let s = p(s,25,101) in let s = p(s,26,99) in let s = p(s,27,101) in let s = p(s,28,105) in let s = p(s,29,118) in
  let s = p(s,30,101) in let s = p(s,31,114) in let s = p(s,32,115) in let s = p(s,33,58) in let s = p(s,34,10) in let s = p(s,35,32) in
  let s = p(s,36,32) in let s = p(s,37,111) in let s = p(s,38,116) in let s = p(s,39,108) in let s = p(s,40,112) in let s = p(s,41,58) in
  let s = p(s,42,10) in
  run_case(s, 12, 43, 0);

fn t13(s:ints) -> ints =
  let s = p(s,0,115) in let s = p(s,1,101) in let s = p(s,2,114) in let s = p(s,3,118) in let s = p(s,4,105) in let s = p(s,5,99) in
  let s = p(s,6,101) in let s = p(s,7,58) in let s = p(s,8,32) in let s = p(s,9,35) in let s = p(s,10,32) in let s = p(s,11,105) in
  let s = p(s,12,110) in let s = p(s,13,108) in let s = p(s,14,105) in let s = p(s,15,110) in let s = p(s,16,101) in let s = p(s,17,10) in
  let s = p(s,18,32) in let s = p(s,19,32) in let s = p(s,20,112) in let s = p(s,21,105) in let s = p(s,22,112) in let s = p(s,23,101) in
  let s = p(s,24,108) in let s = p(s,25,105) in let s = p(s,26,110) in let s = p(s,27,101) in let s = p(s,28,115) in let s = p(s,29,58) in
  let s = p(s,30,10) in
  run_case(s, 13, 31, 0);

fn t14(s:ints) -> ints =
  let s = p(s,0,114) in let s = p(s,1,101) in let s = p(s,2,99) in let s = p(s,3,101) in let s = p(s,4,105) in let s = p(s,5,118) in
  let s = p(s,6,101) in let s = p(s,7,114) in let s = p(s,8,115) in let s = p(s,9,58) in let s = p(s,10,13) in let s = p(s,11,10) in
  let s = p(s,12,112) in let s = p(s,13,114) in let s = p(s,14,111) in let s = p(s,15,99) in let s = p(s,16,101) in let s = p(s,17,115) in
  let s = p(s,18,115) in let s = p(s,19,111) in let s = p(s,20,114) in let s = p(s,21,115) in let s = p(s,22,58) in let s = p(s,23,13) in
  let s = p(s,24,10) in let s = p(s,25,101) in let s = p(s,26,120) in let s = p(s,27,112) in let s = p(s,28,111) in let s = p(s,29,114) in
  let s = p(s,30,116) in let s = p(s,31,101) in let s = p(s,32,114) in let s = p(s,33,115) in let s = p(s,34,58) in let s = p(s,35,13) in
  let s = p(s,36,10) in
  run_case(s, 14, 37, 0);

fn t15(s:ints) -> ints =
  let s = p(s,0,10) in let s = p(s,1,10) in let s = p(s,2,35) in let s = p(s,3,32) in let s = p(s,4,104) in let s = p(s,5,101) in
  let s = p(s,6,97) in let s = p(s,7,100) in let s = p(s,8,101) in let s = p(s,9,114) in let s = p(s,10,10) in let s = p(s,11,10) in
  let s = p(s,12,115) in let s = p(s,13,101) in let s = p(s,14,114) in let s = p(s,15,118) in let s = p(s,16,105) in let s = p(s,17,99) in
  let s = p(s,18,101) in let s = p(s,19,58) in let s = p(s,20,13) in let s = p(s,21,10) in let s = p(s,22,32) in let s = p(s,23,32) in
  let s = p(s,24,101) in let s = p(s,25,120) in let s = p(s,26,116) in let s = p(s,27,101) in let s = p(s,28,110) in let s = p(s,29,115) in
  let s = p(s,30,105) in let s = p(s,31,111) in let s = p(s,32,110) in let s = p(s,33,115) in let s = p(s,34,58) in let s = p(s,35,32) in
  let s = p(s,36,91) in let s = p(s,37,104) in let s = p(s,38,101) in let s = p(s,39,97) in let s = p(s,40,108) in let s = p(s,41,116) in
  let s = p(s,42,104) in let s = p(s,43,95) in let s = p(s,44,99) in let s = p(s,45,104) in let s = p(s,46,101) in let s = p(s,47,99) in
  let s = p(s,48,107) in let s = p(s,49,93) in let s = p(s,50,13) in let s = p(s,51,10) in
  run_case(s, 15, 52, 0);

fn t16(s:ints) -> ints =
  let s = p(s,0,116) in let s = p(s,1,101) in let s = p(s,2,108) in let s = p(s,3,101) in let s = p(s,4,109) in let s = p(s,5,101) in
  let s = p(s,6,116) in let s = p(s,7,114) in let s = p(s,8,121) in let s = p(s,9,58) in let s = p(s,10,10) in let s = p(s,11,32) in
  let s = p(s,12,32) in let s = p(s,13,108) in let s = p(s,14,111) in let s = p(s,15,103) in let s = p(s,16,115) in let s = p(s,17,58) in
  let s = p(s,18,10) in let s = p(s,19,32) in let s = p(s,20,32) in let s = p(s,21,32) in let s = p(s,22,32) in let s = p(s,23,108) in
  let s = p(s,24,101) in let s = p(s,25,118) in let s = p(s,26,101) in let s = p(s,27,108) in let s = p(s,28,58) in let s = p(s,29,32) in
  let s = p(s,30,105) in let s = p(s,31,110) in let s = p(s,32,102) in let s = p(s,33,111) in let s = p(s,34,10) in
  run_case(s, 16, 35, 0);

fn t17(s:ints) -> ints =
  let s = p(s,0,99) in let s = p(s,1,111) in let s = p(s,2,110) in let s = p(s,3,110) in let s = p(s,4,101) in let s = p(s,5,99) in
  let s = p(s,6,116) in let s = p(s,7,111) in let s = p(s,8,114) in let s = p(s,9,115) in let s = p(s,10,58) in let s = p(s,11,10) in
  let s = p(s,12,32) in let s = p(s,13,32) in let s = p(s,14,115) in let s = p(s,15,112) in let s = p(s,16,97) in let s = p(s,17,110) in
  let s = p(s,18,109) in let s = p(s,19,101) in let s = p(s,20,116) in let s = p(s,21,114) in let s = p(s,22,105) in let s = p(s,23,99) in
  let s = p(s,24,115) in let s = p(s,25,58) in let s = p(s,26,10) in
  run_case(s, 17, 27, 0);

fn t18(s:ints) -> ints =
  let s = p(s,0,99) in let s = p(s,1,111) in let s = p(s,2,110) in let s = p(s,3,102) in let s = p(s,4,105) in let s = p(s,5,103) in
  let s = p(s,6,95) in let s = p(s,7,115) in let s = p(s,8,111) in let s = p(s,9,117) in let s = p(s,10,114) in let s = p(s,11,99) in
  let s = p(s,12,101) in let s = p(s,13,115) in let s = p(s,14,58) in let s = p(s,15,10) in let s = p(s,16,32) in let s = p(s,17,32) in
  let s = p(s,18,101) in let s = p(s,19,110) in let s = p(s,20,118) in let s = p(s,21,58) in let s = p(s,22,10) in
  run_case(s, 18, 23, 0);

fn t19(s:ints) -> ints =
  let s = p(s,0,114) in let s = p(s,1,101) in let s = p(s,2,99) in let s = p(s,3,101) in let s = p(s,4,105) in let s = p(s,5,118) in
  let s = p(s,6,101) in let s = p(s,7,114) in let s = p(s,8,115) in let s = p(s,9,58) in let s = p(s,10,10) in let s = p(s,11,112) in
  let s = p(s,12,114) in let s = p(s,13,111) in let s = p(s,14,99) in let s = p(s,15,101) in let s = p(s,16,115) in let s = p(s,17,115) in
  let s = p(s,18,111) in let s = p(s,19,114) in let s = p(s,20,115) in let s = p(s,21,58) in let s = p(s,22,10) in let s = p(s,23,101) in
  let s = p(s,24,120) in let s = p(s,25,112) in let s = p(s,26,111) in let s = p(s,27,114) in let s = p(s,28,116) in let s = p(s,29,101) in
  let s = p(s,30,114) in let s = p(s,31,115) in let s = p(s,32,58) in let s = p(s,33,10) in let s = p(s,34,101) in let s = p(s,35,120) in
  let s = p(s,36,116) in let s = p(s,37,101) in let s = p(s,38,110) in let s = p(s,39,115) in let s = p(s,40,105) in let s = p(s,41,111) in
  let s = p(s,42,110) in let s = p(s,43,115) in let s = p(s,44,58) in let s = p(s,45,10) in let s = p(s,46,99) in let s = p(s,47,111) in
  let s = p(s,48,110) in let s = p(s,49,110) in let s = p(s,50,101) in let s = p(s,51,99) in let s = p(s,52,116) in let s = p(s,53,111) in
  let s = p(s,54,114) in let s = p(s,55,115) in let s = p(s,56,58) in let s = p(s,57,10) in let s = p(s,58,115) in let s = p(s,59,101) in
  let s = p(s,60,114) in let s = p(s,61,118) in let s = p(s,62,105) in let s = p(s,63,99) in let s = p(s,64,101) in let s = p(s,65,58) in
  let s = p(s,66,10) in let s = p(s,67,116) in let s = p(s,68,101) in let s = p(s,69,108) in let s = p(s,70,101) in let s = p(s,71,109) in
  let s = p(s,72,101) in let s = p(s,73,116) in let s = p(s,74,114) in let s = p(s,75,121) in let s = p(s,76,58) in let s = p(s,77,10) in
  let s = p(s,78,112) in let s = p(s,79,105) in let s = p(s,80,112) in let s = p(s,81,101) in let s = p(s,82,108) in let s = p(s,83,105) in
  let s = p(s,84,110) in let s = p(s,85,101) in let s = p(s,86,115) in let s = p(s,87,58) in let s = p(s,88,10) in let s = p(s,89,99) in
  let s = p(s,90,111) in let s = p(s,91,110) in let s = p(s,92,102) in let s = p(s,93,105) in let s = p(s,94,103) in let s = p(s,95,95) in
  let s = p(s,96,115) in let s = p(s,97,111) in let s = p(s,98,117) in let s = p(s,99,114) in let s = p(s,100,99) in let s = p(s,101,101) in
  let s = p(s,102,115) in let s = p(s,103,58) in let s = p(s,104,10) in let s = p(s,105,100) in let s = p(s,106,101) in let s = p(s,107,98) in
  let s = p(s,108,117) in let s = p(s,109,103) in let s = p(s,110,58) in let s = p(s,111,10) in let s = p(s,112,122) in let s = p(s,113,112) in
  let s = p(s,114,97) in let s = p(s,115,103) in let s = p(s,116,101) in let s = p(s,117,115) in let s = p(s,118,58) in let s = p(s,119,10) in
  let s = p(s,120,104) in let s = p(s,121,101) in let s = p(s,122,97) in let s = p(s,123,108) in let s = p(s,124,116) in let s = p(s,125,104) in
  let s = p(s,126,95) in let s = p(s,127,99) in let s = p(s,128,104) in let s = p(s,129,101) in let s = p(s,130,99) in let s = p(s,131,107) in
  let s = p(s,132,58) in let s = p(s,133,10) in
  run_case(s, 19, 134, 0);

fn t20(s:ints) -> ints =
  let s = p(s,0,117) in let s = p(s,1,110) in let s = p(s,2,107) in let s = p(s,3,110) in let s = p(s,4,111) in let s = p(s,5,119) in
  let s = p(s,6,110) in let s = p(s,7,58) in let s = p(s,8,10) in
  run_case(s, 20, 9, 5);

fn t21(s:ints) -> ints =
  let s = p(s,0,114) in let s = p(s,1,101) in let s = p(s,2,99) in let s = p(s,3,101) in let s = p(s,4,105) in let s = p(s,5,118) in
  let s = p(s,6,101) in let s = p(s,7,114) in let s = p(s,8,58) in let s = p(s,9,10) in
  run_case(s, 21, 10, 5);

fn t22(s:ints) -> ints =
  let s = p(s,0,101) in let s = p(s,1,120) in let s = p(s,2,112) in let s = p(s,3,111) in let s = p(s,4,114) in let s = p(s,5,116) in
  let s = p(s,6,101) in let s = p(s,7,114) in let s = p(s,8,58) in let s = p(s,9,10) in
  run_case(s, 22, 10, 5);

fn t23(s:ints) -> ints =
  let s = p(s,0,109) in let s = p(s,1,101) in let s = p(s,2,116) in let s = p(s,3,114) in let s = p(s,4,105) in let s = p(s,5,99) in
  let s = p(s,6,115) in let s = p(s,7,58) in let s = p(s,8,10) in
  run_case(s, 23, 9, 5);

fn t24(s:ints) -> ints =
  let s = p(s,0,108) in let s = p(s,1,111) in let s = p(s,2,103) in let s = p(s,3,115) in let s = p(s,4,58) in let s = p(s,5,10) in
  run_case(s, 24, 6, 5);

fn t25(s:ints) -> ints =
  let s = p(s,0,120) in let s = p(s,1,120) in let s = p(s,2,120) in let s = p(s,3,120) in let s = p(s,4,120) in let s = p(s,5,120) in
  let s = p(s,6,120) in let s = p(s,7,120) in let s = p(s,8,120) in let s = p(s,9,120) in let s = p(s,10,120) in let s = p(s,11,120) in
  let s = p(s,12,120) in let s = p(s,13,120) in let s = p(s,14,120) in let s = p(s,15,120) in let s = p(s,16,120) in let s = p(s,17,120) in
  let s = p(s,18,120) in let s = p(s,19,120) in let s = p(s,20,120) in let s = p(s,21,120) in let s = p(s,22,120) in let s = p(s,23,120) in
  let s = p(s,24,120) in let s = p(s,25,120) in let s = p(s,26,120) in let s = p(s,27,120) in let s = p(s,28,120) in let s = p(s,29,120) in
  let s = p(s,30,120) in let s = p(s,31,120) in let s = p(s,32,58) in let s = p(s,33,10) in
  run_case(s, 25, 34, 5);

fn t26(s:ints) -> ints =
  let s = p(s,0,114) in let s = p(s,1,101) in let s = p(s,2,99) in let s = p(s,3,101) in let s = p(s,4,105) in let s = p(s,5,118) in
  let s = p(s,6,101) in let s = p(s,7,114) in let s = p(s,8,115) in let s = p(s,9,58) in let s = p(s,10,10) in let s = p(s,11,114) in
  let s = p(s,12,101) in let s = p(s,13,99) in let s = p(s,14,101) in let s = p(s,15,105) in let s = p(s,16,118) in let s = p(s,17,101) in
  let s = p(s,18,114) in let s = p(s,19,115) in let s = p(s,20,58) in let s = p(s,21,10) in
  run_case(s, 26, 22, 6);

fn t27(s:ints) -> ints =
  let s = p(s,0,115) in let s = p(s,1,101) in let s = p(s,2,114) in let s = p(s,3,118) in let s = p(s,4,105) in let s = p(s,5,99) in
  let s = p(s,6,101) in let s = p(s,7,58) in let s = p(s,8,10) in let s = p(s,9,101) in let s = p(s,10,120) in let s = p(s,11,112) in
  let s = p(s,12,111) in let s = p(s,13,114) in let s = p(s,14,116) in let s = p(s,15,101) in let s = p(s,16,114) in let s = p(s,17,115) in
  let s = p(s,18,58) in let s = p(s,19,10) in let s = p(s,20,115) in let s = p(s,21,101) in let s = p(s,22,114) in let s = p(s,23,118) in
  let s = p(s,24,105) in let s = p(s,25,99) in let s = p(s,26,101) in let s = p(s,27,58) in let s = p(s,28,10) in
  run_case(s, 27, 29, 6);

fn t28(s:ints) -> ints =
  let s = p(s,0,112) in let s = p(s,1,114) in let s = p(s,2,111) in let s = p(s,3,99) in let s = p(s,4,101) in let s = p(s,5,115) in
  let s = p(s,6,115) in let s = p(s,7,111) in let s = p(s,8,114) in let s = p(s,9,115) in let s = p(s,10,58) in let s = p(s,11,10) in
  let s = p(s,12,32) in let s = p(s,13,32) in let s = p(s,14,98) in let s = p(s,15,97) in let s = p(s,16,116) in let s = p(s,17,99) in
  let s = p(s,18,104) in let s = p(s,19,58) in let s = p(s,20,10) in let s = p(s,21,112) in let s = p(s,22,114) in let s = p(s,23,111) in
  let s = p(s,24,99) in let s = p(s,25,101) in let s = p(s,26,115) in let s = p(s,27,115) in let s = p(s,28,111) in let s = p(s,29,114) in
  let s = p(s,30,115) in let s = p(s,31,58) in let s = p(s,32,10) in let s = p(s,33,32) in let s = p(s,34,32) in let s = p(s,35,109) in
  let s = p(s,36,101) in let s = p(s,37,109) in let s = p(s,38,111) in let s = p(s,39,114) in let s = p(s,40,121) in let s = p(s,41,95) in
  let s = p(s,42,108) in let s = p(s,43,105) in let s = p(s,44,109) in let s = p(s,45,105) in let s = p(s,46,116) in let s = p(s,47,101) in
  let s = p(s,48,114) in let s = p(s,49,58) in let s = p(s,50,10) in
  run_case(s, 28, 51, 6);

fn t29(s:ints) -> ints =
  let s = p(s,0,116) in let s = p(s,1,101) in let s = p(s,2,108) in let s = p(s,3,101) in let s = p(s,4,109) in let s = p(s,5,101) in
  let s = p(s,6,116) in let s = p(s,7,114) in let s = p(s,8,121) in let s = p(s,9,58) in let s = p(s,10,10) in let s = p(s,11,116) in
  let s = p(s,12,101) in let s = p(s,13,108) in let s = p(s,14,101) in let s = p(s,15,109) in let s = p(s,16,101) in let s = p(s,17,116) in
  let s = p(s,18,114) in let s = p(s,19,121) in let s = p(s,20,58) in let s = p(s,21,10) in
  run_case(s, 29, 22, 6);

fn t30(s:ints) -> ints =
  let s = p(s,0,100) in let s = p(s,1,101) in let s = p(s,2,98) in let s = p(s,3,117) in let s = p(s,4,103) in let s = p(s,5,58) in
  let s = p(s,6,13) in let s = p(s,7,10) in let s = p(s,8,100) in let s = p(s,9,101) in let s = p(s,10,98) in let s = p(s,11,117) in
  let s = p(s,12,103) in let s = p(s,13,58) in let s = p(s,14,13) in let s = p(s,15,10) in
  run_case(s, 30, 16, 6);

fn t31(s:ints) -> ints =
  let s = p(s,0,9) in let s = p(s,1,114) in let s = p(s,2,101) in let s = p(s,3,99) in let s = p(s,4,101) in let s = p(s,5,105) in
  let s = p(s,6,118) in let s = p(s,7,101) in let s = p(s,8,114) in let s = p(s,9,115) in let s = p(s,10,58) in let s = p(s,11,10) in
  run_case(s, 31, 12, 2);

fn t32(s:ints) -> ints =
  let s = p(s,0,115) in let s = p(s,1,101) in let s = p(s,2,114) in let s = p(s,3,118) in let s = p(s,4,105) in let s = p(s,5,99) in
  let s = p(s,6,101) in let s = p(s,7,58) in let s = p(s,8,9) in let s = p(s,9,118) in let s = p(s,10,97) in let s = p(s,11,108) in
  let s = p(s,12,117) in let s = p(s,13,101) in let s = p(s,14,10) in
  run_case(s, 32, 15, 2);

fn t33(s:ints) -> ints =
  let s = p(s,0,114) in let s = p(s,1,101) in let s = p(s,2,99) in let s = p(s,3,101) in let s = p(s,4,105) in let s = p(s,5,118) in
  let s = p(s,6,101) in let s = p(s,7,114) in let s = p(s,8,115) in let s = p(s,9,58) in let s = p(s,10,10) in let s = p(s,11,9) in
  let s = p(s,12,111) in let s = p(s,13,116) in let s = p(s,14,108) in let s = p(s,15,112) in let s = p(s,16,58) in let s = p(s,17,10) in
  run_case(s, 33, 18, 2);

fn t34(s:ints) -> ints =
  let s = p(s,0,115) in let s = p(s,1,101) in let s = p(s,2,114) in let s = p(s,3,118) in let s = p(s,4,105) in let s = p(s,5,99) in
  let s = p(s,6,101) in let s = p(s,7,58) in let s = p(s,8,0) in let s = p(s,9,10) in
  run_case(s, 34, 10, 1);

fn t35(s:ints) -> ints =
  let s = p(s,0,7) in let s = p(s,1,115) in let s = p(s,2,101) in let s = p(s,3,114) in let s = p(s,4,118) in let s = p(s,5,105) in
  let s = p(s,6,99) in let s = p(s,7,101) in let s = p(s,8,58) in let s = p(s,9,10) in
  run_case(s, 35, 10, 1);

fn t36(s:ints) -> ints =
  let s = p(s,0,115) in let s = p(s,1,101) in let s = p(s,2,114) in let s = p(s,3,118) in let s = p(s,4,105) in let s = p(s,5,99) in
  let s = p(s,6,101) in let s = p(s,7,58) in let s = p(s,8,27) in let s = p(s,9,91) in let s = p(s,10,48) in let s = p(s,11,109) in
  let s = p(s,12,10) in
  run_case(s, 36, 13, 1);

fn t37(s:ints) -> ints =
  let s = p(s,0,115) in let s = p(s,1,101) in let s = p(s,2,114) in let s = p(s,3,118) in let s = p(s,4,105) in let s = p(s,5,99) in
  let s = p(s,6,101) in let s = p(s,7,58) in let s = p(s,8,127) in let s = p(s,9,10) in
  run_case(s, 37, 10, 1);

fn t38(s:ints) -> ints =
  let s = p(s,0,115) in let s = p(s,1,101) in let s = p(s,2,114) in let s = p(s,3,118) in let s = p(s,4,105) in let s = p(s,5,99) in
  let s = p(s,6,101) in let s = p(s,7,58) in let s = p(s,8,13) in
  run_case(s, 38, 9, 7);

fn t39(s:ints) -> ints =
  let s = p(s,0,115) in let s = p(s,1,101) in let s = p(s,2,114) in let s = p(s,3,118) in let s = p(s,4,105) in let s = p(s,5,99) in
  let s = p(s,6,101) in let s = p(s,7,58) in let s = p(s,8,13) in let s = p(s,9,100) in let s = p(s,10,101) in let s = p(s,11,98) in
  let s = p(s,12,117) in let s = p(s,13,103) in let s = p(s,14,58) in let s = p(s,15,10) in
  run_case(s, 39, 16, 7);

fn t40(s:ints) -> ints =
  run_case(s, 40, 0, 8);

fn t41(s:ints) -> ints =
  let s = p(s,0,35) in let s = p(s,1,32) in let s = p(s,2,111) in let s = p(s,3,110) in let s = p(s,4,108) in let s = p(s,5,121) in
  let s = p(s,6,32) in let s = p(s,7,99) in let s = p(s,8,111) in let s = p(s,9,109) in let s = p(s,10,109) in let s = p(s,11,101) in
  let s = p(s,12,110) in let s = p(s,13,116) in let s = p(s,14,10) in let s = p(s,15,32) in let s = p(s,16,32) in let s = p(s,17,32) in
  let s = p(s,18,10) in
  run_case(s, 41, 19, 8);

fn t42(s:ints) -> ints =
  let s = p(s,0,115) in let s = p(s,1,101) in let s = p(s,2,114) in let s = p(s,3,118) in let s = p(s,4,105) in let s = p(s,5,99) in
  let s = p(s,6,101) in let s = p(s,7,10) in
  run_case(s, 42, 8, 4);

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
  wr(s, 7, 1330922828);

fn main(s:ints) -> ints =
  finish_main(iterate(sum_pass_step, 44, wr(run_all_d(run_all_c(run_all_b(run_all_a(s)))), 1, 0), 0));
