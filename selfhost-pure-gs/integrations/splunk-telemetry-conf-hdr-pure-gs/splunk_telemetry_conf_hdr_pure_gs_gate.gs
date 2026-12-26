// splunk_telemetry_conf_hdr_pure_gs_gate.gs
// Pure-GS zero-libc ELF64 validator for Splunk telemetry.conf headers.
// Allowlisted keys (12):
//   1  sendAnonymizedUsage    (bit 1)
//   2  sendSupportUsage       (bit 2)
//   3  sendLicenseUsage       (bit 4)
//   4  optInVersion           (bit 8)
//   5  optInRequiredVersion   (bit 16)
//   6  showOptInModal         (bit 32)
//   7  prePopulated           (bit 64)
//   8  on_demand_opt_in       (bit 128)
//   9  deployment_id          (bit 256)
//  10  telemetry_endpoint     (bit 512)
//  11  batch_interval         (bit 1024)
//  12  max_retries            (bit 2048)
// Magic header: 0x5350544C ("SPTL" = 1397773388)

fn rd(s:ints, i:int) -> int = ints_get(s, i, 0);
fn wr(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn is_key_char(c:int) -> int =
  ((c >= 97) && (c <= 122)) ? 1 :
  ((c >= 65) && (c <= 90)) ? 1 :
  ((c >= 48) && (c <= 57)) ? 1 :
  (c == 95) ? 1 : (c == 45) ? 1 : (c == 46) ? 1 : 0;

fn kb(s:ints, j:int) -> int = rd(s, 216 + j);

fn is_k1(s:ints, l:int) -> int =
  (l != 19) ? 0 : ((kb(s,0)==115)&&(kb(s,1)==101)&&(kb(s,2)==110)&&(kb(s,3)==100)&&(kb(s,4)==65)&&(kb(s,5)==110)&&(kb(s,6)==111)&&(kb(s,7)==110)&&(kb(s,8)==121)&&(kb(s,9)==109)&&(kb(s,10)==105)&&(kb(s,11)==122)&&(kb(s,12)==101)&&(kb(s,13)==100)&&(kb(s,14)==85)&&(kb(s,15)==115)&&(kb(s,16)==97)&&(kb(s,17)==103)&&(kb(s,18)==101)) ? 1 : 0;

fn is_k2(s:ints, l:int) -> int =
  (l != 16) ? 0 : ((kb(s,0)==115)&&(kb(s,1)==101)&&(kb(s,2)==110)&&(kb(s,3)==100)&&(kb(s,4)==83)&&(kb(s,5)==117)&&(kb(s,6)==112)&&(kb(s,7)==112)&&(kb(s,8)==111)&&(kb(s,9)==114)&&(kb(s,10)==116)&&(kb(s,11)==85)&&(kb(s,12)==115)&&(kb(s,13)==97)&&(kb(s,14)==103)&&(kb(s,15)==101)) ? 1 : 0;

fn is_k3(s:ints, l:int) -> int =
  (l != 16) ? 0 : ((kb(s,0)==115)&&(kb(s,1)==101)&&(kb(s,2)==110)&&(kb(s,3)==100)&&(kb(s,4)==76)&&(kb(s,5)==105)&&(kb(s,6)==99)&&(kb(s,7)==101)&&(kb(s,8)==110)&&(kb(s,9)==115)&&(kb(s,10)==101)&&(kb(s,11)==85)&&(kb(s,12)==115)&&(kb(s,13)==97)&&(kb(s,14)==103)&&(kb(s,15)==101)) ? 1 : 0;

fn is_k4(s:ints, l:int) -> int =
  (l != 12) ? 0 : ((kb(s,0)==111)&&(kb(s,1)==112)&&(kb(s,2)==116)&&(kb(s,3)==73)&&(kb(s,4)==110)&&(kb(s,5)==86)&&(kb(s,6)==101)&&(kb(s,7)==114)&&(kb(s,8)==115)&&(kb(s,9)==105)&&(kb(s,10)==111)&&(kb(s,11)==110)) ? 1 : 0;

fn is_k5(s:ints, l:int) -> int =
  (l != 20) ? 0 : ((kb(s,0)==111)&&(kb(s,1)==112)&&(kb(s,2)==116)&&(kb(s,3)==73)&&(kb(s,4)==110)&&(kb(s,5)==82)&&(kb(s,6)==101)&&(kb(s,7)==113)&&(kb(s,8)==117)&&(kb(s,9)==105)&&(kb(s,10)==114)&&(kb(s,11)==101)&&(kb(s,12)==100)&&(kb(s,13)==86)&&(kb(s,14)==101)&&(kb(s,15)==114)&&(kb(s,16)==115)&&(kb(s,17)==105)&&(kb(s,18)==111)&&(kb(s,19)==110)) ? 1 : 0;

fn is_k6(s:ints, l:int) -> int =
  (l != 14) ? 0 : ((kb(s,0)==115)&&(kb(s,1)==104)&&(kb(s,2)==111)&&(kb(s,3)==119)&&(kb(s,4)==79)&&(kb(s,5)==112)&&(kb(s,6)==116)&&(kb(s,7)==73)&&(kb(s,8)==110)&&(kb(s,9)==77)&&(kb(s,10)==111)&&(kb(s,11)==100)&&(kb(s,12)==97)&&(kb(s,13)==108)) ? 1 : 0;

fn is_k7(s:ints, l:int) -> int =
  (l != 12) ? 0 : ((kb(s,0)==112)&&(kb(s,1)==114)&&(kb(s,2)==101)&&(kb(s,3)==80)&&(kb(s,4)==111)&&(kb(s,5)==112)&&(kb(s,6)==117)&&(kb(s,7)==108)&&(kb(s,8)==97)&&(kb(s,9)==116)&&(kb(s,10)==101)&&(kb(s,11)==100)) ? 1 : 0;

fn is_k8(s:ints, l:int) -> int =
  (l != 16) ? 0 : ((kb(s,0)==111)&&(kb(s,1)==110)&&(kb(s,2)==95)&&(kb(s,3)==100)&&(kb(s,4)==101)&&(kb(s,5)==109)&&(kb(s,6)==97)&&(kb(s,7)==110)&&(kb(s,8)==100)&&(kb(s,9)==95)&&(kb(s,10)==111)&&(kb(s,11)==112)&&(kb(s,12)==116)&&(kb(s,13)==95)&&(kb(s,14)==105)&&(kb(s,15)==110)) ? 1 : 0;

fn is_k9(s:ints, l:int) -> int =
  (l != 13) ? 0 : ((kb(s,0)==100)&&(kb(s,1)==101)&&(kb(s,2)==112)&&(kb(s,3)==108)&&(kb(s,4)==111)&&(kb(s,5)==121)&&(kb(s,6)==109)&&(kb(s,7)==101)&&(kb(s,8)==110)&&(kb(s,9)==116)&&(kb(s,10)==95)&&(kb(s,11)==105)&&(kb(s,12)==100)) ? 1 : 0;

fn is_k10(s:ints, l:int) -> int =
  (l != 18) ? 0 : ((kb(s,0)==116)&&(kb(s,1)==101)&&(kb(s,2)==108)&&(kb(s,3)==101)&&(kb(s,4)==109)&&(kb(s,5)==101)&&(kb(s,6)==116)&&(kb(s,7)==114)&&(kb(s,8)==121)&&(kb(s,9)==95)&&(kb(s,10)==101)&&(kb(s,11)==110)&&(kb(s,12)==100)&&(kb(s,13)==112)&&(kb(s,14)==111)&&(kb(s,15)==105)&&(kb(s,16)==110)&&(kb(s,17)==116)) ? 1 : 0;

fn is_k11(s:ints, l:int) -> int =
  (l != 14) ? 0 : ((kb(s,0)==98)&&(kb(s,1)==97)&&(kb(s,2)==116)&&(kb(s,3)==99)&&(kb(s,4)==104)&&(kb(s,5)==95)&&(kb(s,6)==105)&&(kb(s,7)==110)&&(kb(s,8)==116)&&(kb(s,9)==101)&&(kb(s,10)==114)&&(kb(s,11)==118)&&(kb(s,12)==97)&&(kb(s,13)==108)) ? 1 : 0;

fn is_k12(s:ints, l:int) -> int =
  (l != 11) ? 0 : ((kb(s,0)==109)&&(kb(s,1)==97)&&(kb(s,2)==120)&&(kb(s,3)==95)&&(kb(s,4)==114)&&(kb(s,5)==101)&&(kb(s,6)==116)&&(kb(s,7)==114)&&(kb(s,8)==105)&&(kb(s,9)==101)&&(kb(s,10)==115)) ? 1 : 0;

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
  let s = p(s,0,115) in let s = p(s,1,101) in let s = p(s,2,110) in let s = p(s,3,100) in let s = p(s,4,65) in let s = p(s,5,110) in
  let s = p(s,6,111) in let s = p(s,7,110) in let s = p(s,8,121) in let s = p(s,9,109) in let s = p(s,10,105) in let s = p(s,11,122) in
  let s = p(s,12,101) in let s = p(s,13,100) in let s = p(s,14,85) in let s = p(s,15,115) in let s = p(s,16,97) in let s = p(s,17,103) in
  let s = p(s,18,101) in let s = p(s,19,32) in let s = p(s,20,61) in let s = p(s,21,32) in let s = p(s,22,116) in let s = p(s,23,114) in
  let s = p(s,24,117) in let s = p(s,25,101) in let s = p(s,26,10) in
  run_case(s, 0, 27, 0);

fn t1(s:ints) -> ints =
  let s = p(s,0,115) in let s = p(s,1,101) in let s = p(s,2,110) in let s = p(s,3,100) in let s = p(s,4,83) in let s = p(s,5,117) in
  let s = p(s,6,112) in let s = p(s,7,112) in let s = p(s,8,111) in let s = p(s,9,114) in let s = p(s,10,116) in let s = p(s,11,85) in
  let s = p(s,12,115) in let s = p(s,13,97) in let s = p(s,14,103) in let s = p(s,15,101) in let s = p(s,16,32) in let s = p(s,17,61) in
  let s = p(s,18,32) in let s = p(s,19,102) in let s = p(s,20,97) in let s = p(s,21,108) in let s = p(s,22,115) in let s = p(s,23,101) in
  let s = p(s,24,10) in
  run_case(s, 1, 25, 0);

fn t2(s:ints) -> ints =
  let s = p(s,0,115) in let s = p(s,1,101) in let s = p(s,2,110) in let s = p(s,3,100) in let s = p(s,4,76) in let s = p(s,5,105) in
  let s = p(s,6,99) in let s = p(s,7,101) in let s = p(s,8,110) in let s = p(s,9,115) in let s = p(s,10,101) in let s = p(s,11,85) in
  let s = p(s,12,115) in let s = p(s,13,97) in let s = p(s,14,103) in let s = p(s,15,101) in let s = p(s,16,32) in let s = p(s,17,61) in
  let s = p(s,18,32) in let s = p(s,19,116) in let s = p(s,20,114) in let s = p(s,21,117) in let s = p(s,22,101) in let s = p(s,23,10) in
  run_case(s, 2, 24, 0);

fn t3(s:ints) -> ints =
  let s = p(s,0,111) in let s = p(s,1,112) in let s = p(s,2,116) in let s = p(s,3,73) in let s = p(s,4,110) in let s = p(s,5,86) in
  let s = p(s,6,101) in let s = p(s,7,114) in let s = p(s,8,115) in let s = p(s,9,105) in let s = p(s,10,111) in let s = p(s,11,110) in
  let s = p(s,12,32) in let s = p(s,13,61) in let s = p(s,14,32) in let s = p(s,15,50) in let s = p(s,16,10) in
  run_case(s, 3, 17, 0);

fn t4(s:ints) -> ints =
  let s = p(s,0,111) in let s = p(s,1,112) in let s = p(s,2,116) in let s = p(s,3,73) in let s = p(s,4,110) in let s = p(s,5,82) in
  let s = p(s,6,101) in let s = p(s,7,113) in let s = p(s,8,117) in let s = p(s,9,105) in let s = p(s,10,114) in let s = p(s,11,101) in
  let s = p(s,12,100) in let s = p(s,13,86) in let s = p(s,14,101) in let s = p(s,15,114) in let s = p(s,16,115) in let s = p(s,17,105) in
  let s = p(s,18,111) in let s = p(s,19,110) in let s = p(s,20,32) in let s = p(s,21,61) in let s = p(s,22,32) in let s = p(s,23,50) in
  let s = p(s,24,10) in
  run_case(s, 4, 25, 0);

fn t5(s:ints) -> ints =
  let s = p(s,0,115) in let s = p(s,1,104) in let s = p(s,2,111) in let s = p(s,3,119) in let s = p(s,4,79) in let s = p(s,5,112) in
  let s = p(s,6,116) in let s = p(s,7,73) in let s = p(s,8,110) in let s = p(s,9,77) in let s = p(s,10,111) in let s = p(s,11,100) in
  let s = p(s,12,97) in let s = p(s,13,108) in let s = p(s,14,32) in let s = p(s,15,61) in let s = p(s,16,32) in let s = p(s,17,102) in
  let s = p(s,18,97) in let s = p(s,19,108) in let s = p(s,20,115) in let s = p(s,21,101) in let s = p(s,22,10) in
  run_case(s, 5, 23, 0);

fn t6(s:ints) -> ints =
  let s = p(s,0,112) in let s = p(s,1,114) in let s = p(s,2,101) in let s = p(s,3,80) in let s = p(s,4,111) in let s = p(s,5,112) in
  let s = p(s,6,117) in let s = p(s,7,108) in let s = p(s,8,97) in let s = p(s,9,116) in let s = p(s,10,101) in let s = p(s,11,100) in
  let s = p(s,12,32) in let s = p(s,13,61) in let s = p(s,14,32) in let s = p(s,15,116) in let s = p(s,16,114) in let s = p(s,17,117) in
  let s = p(s,18,101) in let s = p(s,19,10) in
  run_case(s, 6, 20, 0);

fn t7(s:ints) -> ints =
  let s = p(s,0,111) in let s = p(s,1,110) in let s = p(s,2,95) in let s = p(s,3,100) in let s = p(s,4,101) in let s = p(s,5,109) in
  let s = p(s,6,97) in let s = p(s,7,110) in let s = p(s,8,100) in let s = p(s,9,95) in let s = p(s,10,111) in let s = p(s,11,112) in
  let s = p(s,12,116) in let s = p(s,13,95) in let s = p(s,14,105) in let s = p(s,15,110) in let s = p(s,16,32) in let s = p(s,17,61) in
  let s = p(s,18,32) in let s = p(s,19,49) in let s = p(s,20,10) in
  run_case(s, 7, 21, 0);

fn t8(s:ints) -> ints =
  let s = p(s,0,100) in let s = p(s,1,101) in let s = p(s,2,112) in let s = p(s,3,108) in let s = p(s,4,111) in let s = p(s,5,121) in
  let s = p(s,6,109) in let s = p(s,7,101) in let s = p(s,8,110) in let s = p(s,9,116) in let s = p(s,10,95) in let s = p(s,11,105) in
  let s = p(s,12,100) in let s = p(s,13,32) in let s = p(s,14,61) in let s = p(s,15,32) in let s = p(s,16,100) in let s = p(s,17,101) in
  let s = p(s,18,112) in let s = p(s,19,45) in let s = p(s,20,48) in let s = p(s,21,48) in let s = p(s,22,49) in let s = p(s,23,10) in
  run_case(s, 8, 24, 0);

fn t9(s:ints) -> ints =
  let s = p(s,0,116) in let s = p(s,1,101) in let s = p(s,2,108) in let s = p(s,3,101) in let s = p(s,4,109) in let s = p(s,5,101) in
  let s = p(s,6,116) in let s = p(s,7,114) in let s = p(s,8,121) in let s = p(s,9,95) in let s = p(s,10,101) in let s = p(s,11,110) in
  let s = p(s,12,100) in let s = p(s,13,112) in let s = p(s,14,111) in let s = p(s,15,105) in let s = p(s,16,110) in let s = p(s,17,116) in
  let s = p(s,18,32) in let s = p(s,19,61) in let s = p(s,20,32) in let s = p(s,21,104) in let s = p(s,22,116) in let s = p(s,23,116) in
  let s = p(s,24,112) in let s = p(s,25,115) in let s = p(s,26,58) in let s = p(s,27,47) in let s = p(s,28,47) in let s = p(s,29,116) in
  let s = p(s,30,101) in let s = p(s,31,108) in let s = p(s,32,46) in let s = p(s,33,101) in let s = p(s,34,120) in let s = p(s,35,97) in
  let s = p(s,36,109) in let s = p(s,37,112) in let s = p(s,38,108) in let s = p(s,39,101) in let s = p(s,40,46) in let s = p(s,41,99) in
  let s = p(s,42,111) in let s = p(s,43,109) in let s = p(s,44,10) in
  run_case(s, 9, 45, 0);

fn t10(s:ints) -> ints =
  let s = p(s,0,98) in let s = p(s,1,97) in let s = p(s,2,116) in let s = p(s,3,99) in let s = p(s,4,104) in let s = p(s,5,95) in
  let s = p(s,6,105) in let s = p(s,7,110) in let s = p(s,8,116) in let s = p(s,9,101) in let s = p(s,10,114) in let s = p(s,11,118) in
  let s = p(s,12,97) in let s = p(s,13,108) in let s = p(s,14,32) in let s = p(s,15,61) in let s = p(s,16,32) in let s = p(s,17,54) in
  let s = p(s,18,48) in let s = p(s,19,10) in
  run_case(s, 10, 20, 0);

fn t11(s:ints) -> ints =
  let s = p(s,0,109) in let s = p(s,1,97) in let s = p(s,2,120) in let s = p(s,3,95) in let s = p(s,4,114) in let s = p(s,5,101) in
  let s = p(s,6,116) in let s = p(s,7,114) in let s = p(s,8,105) in let s = p(s,9,101) in let s = p(s,10,115) in let s = p(s,11,32) in
  let s = p(s,12,61) in let s = p(s,13,32) in let s = p(s,14,51) in let s = p(s,15,10) in
  run_case(s, 11, 16, 0);

fn t12(s:ints) -> ints =
  let s = p(s,0,91) in let s = p(s,1,103) in let s = p(s,2,101) in let s = p(s,3,110) in let s = p(s,4,101) in let s = p(s,5,114) in
  let s = p(s,6,97) in let s = p(s,7,108) in let s = p(s,8,93) in let s = p(s,9,10) in let s = p(s,10,115) in let s = p(s,11,101) in
  let s = p(s,12,110) in let s = p(s,13,100) in let s = p(s,14,65) in let s = p(s,15,110) in let s = p(s,16,111) in let s = p(s,17,110) in
  let s = p(s,18,121) in let s = p(s,19,109) in let s = p(s,20,105) in let s = p(s,21,122) in let s = p(s,22,101) in let s = p(s,23,100) in
  let s = p(s,24,85) in let s = p(s,25,115) in let s = p(s,26,97) in let s = p(s,27,103) in let s = p(s,28,101) in let s = p(s,29,32) in
  let s = p(s,30,61) in let s = p(s,31,32) in let s = p(s,32,102) in let s = p(s,33,97) in let s = p(s,34,108) in let s = p(s,35,115) in
  let s = p(s,36,101) in let s = p(s,37,10) in
  run_case(s, 12, 38, 0);

fn t13(s:ints) -> ints =
  let s = p(s,0,91) in let s = p(s,1,103) in let s = p(s,2,101) in let s = p(s,3,110) in let s = p(s,4,101) in let s = p(s,5,114) in
  let s = p(s,6,97) in let s = p(s,7,108) in let s = p(s,8,93) in let s = p(s,9,10) in let s = p(s,10,111) in let s = p(s,11,112) in
  let s = p(s,12,116) in let s = p(s,13,73) in let s = p(s,14,110) in let s = p(s,15,86) in let s = p(s,16,101) in let s = p(s,17,114) in
  let s = p(s,18,115) in let s = p(s,19,105) in let s = p(s,20,111) in let s = p(s,21,110) in let s = p(s,22,32) in let s = p(s,23,61) in
  let s = p(s,24,32) in let s = p(s,25,51) in let s = p(s,26,10) in let s = p(s,27,115) in let s = p(s,28,104) in let s = p(s,29,111) in
  let s = p(s,30,119) in let s = p(s,31,79) in let s = p(s,32,112) in let s = p(s,33,116) in let s = p(s,34,73) in let s = p(s,35,110) in
  let s = p(s,36,77) in let s = p(s,37,111) in let s = p(s,38,100) in let s = p(s,39,97) in let s = p(s,40,108) in let s = p(s,41,32) in
  let s = p(s,42,61) in let s = p(s,43,32) in let s = p(s,44,48) in let s = p(s,45,10) in
  run_case(s, 13, 46, 0);

fn t14(s:ints) -> ints =
  let s = p(s,0,91) in let s = p(s,1,108) in let s = p(s,2,105) in let s = p(s,3,99) in let s = p(s,4,101) in let s = p(s,5,110) in
  let s = p(s,6,115) in let s = p(s,7,101) in let s = p(s,8,93) in let s = p(s,9,10) in let s = p(s,10,115) in let s = p(s,11,101) in
  let s = p(s,12,110) in let s = p(s,13,100) in let s = p(s,14,76) in let s = p(s,15,105) in let s = p(s,16,99) in let s = p(s,17,101) in
  let s = p(s,18,110) in let s = p(s,19,115) in let s = p(s,20,101) in let s = p(s,21,85) in let s = p(s,22,115) in let s = p(s,23,97) in
  let s = p(s,24,103) in let s = p(s,25,101) in let s = p(s,26,32) in let s = p(s,27,61) in let s = p(s,28,32) in let s = p(s,29,116) in
  let s = p(s,30,114) in let s = p(s,31,117) in let s = p(s,32,101) in let s = p(s,33,10) in let s = p(s,34,98) in let s = p(s,35,97) in
  let s = p(s,36,116) in let s = p(s,37,99) in let s = p(s,38,104) in let s = p(s,39,95) in let s = p(s,40,105) in let s = p(s,41,110) in
  let s = p(s,42,116) in let s = p(s,43,101) in let s = p(s,44,114) in let s = p(s,45,118) in let s = p(s,46,97) in let s = p(s,47,108) in
  let s = p(s,48,32) in let s = p(s,49,61) in let s = p(s,50,32) in let s = p(s,51,49) in let s = p(s,52,50) in let s = p(s,53,48) in
  let s = p(s,54,10) in
  run_case(s, 14, 55, 0);

fn t15(s:ints) -> ints =
  let s = p(s,0,91) in let s = p(s,1,101) in let s = p(s,2,110) in let s = p(s,3,100) in let s = p(s,4,112) in let s = p(s,5,111) in
  let s = p(s,6,105) in let s = p(s,7,110) in let s = p(s,8,116) in let s = p(s,9,93) in let s = p(s,10,10) in let s = p(s,11,100) in
  let s = p(s,12,101) in let s = p(s,13,112) in let s = p(s,14,108) in let s = p(s,15,111) in let s = p(s,16,121) in let s = p(s,17,109) in
  let s = p(s,18,101) in let s = p(s,19,110) in let s = p(s,20,116) in let s = p(s,21,95) in let s = p(s,22,105) in let s = p(s,23,100) in
  let s = p(s,24,32) in let s = p(s,25,61) in let s = p(s,26,32) in let s = p(s,27,112) in let s = p(s,28,114) in let s = p(s,29,111) in
  let s = p(s,30,100) in let s = p(s,31,45) in let s = p(s,32,49) in let s = p(s,33,10) in let s = p(s,34,109) in let s = p(s,35,97) in
  let s = p(s,36,120) in let s = p(s,37,95) in let s = p(s,38,114) in let s = p(s,39,101) in let s = p(s,40,116) in let s = p(s,41,114) in
  let s = p(s,42,105) in let s = p(s,43,101) in let s = p(s,44,115) in let s = p(s,45,32) in let s = p(s,46,61) in let s = p(s,47,32) in
  let s = p(s,48,53) in let s = p(s,49,10) in
  run_case(s, 15, 50, 0);

fn t16(s:ints) -> ints =
  let s = p(s,0,35) in let s = p(s,1,32) in let s = p(s,2,116) in let s = p(s,3,101) in let s = p(s,4,108) in let s = p(s,5,101) in
  let s = p(s,6,109) in let s = p(s,7,101) in let s = p(s,8,116) in let s = p(s,9,114) in let s = p(s,10,121) in let s = p(s,11,46) in
  let s = p(s,12,99) in let s = p(s,13,111) in let s = p(s,14,110) in let s = p(s,15,102) in let s = p(s,16,10) in let s = p(s,17,111) in
  let s = p(s,18,112) in let s = p(s,19,116) in let s = p(s,20,73) in let s = p(s,21,110) in let s = p(s,22,86) in let s = p(s,23,101) in
  let s = p(s,24,114) in let s = p(s,25,115) in let s = p(s,26,105) in let s = p(s,27,111) in let s = p(s,28,110) in let s = p(s,29,32) in
  let s = p(s,30,61) in let s = p(s,31,32) in let s = p(s,32,49) in let s = p(s,33,10) in
  run_case(s, 16, 34, 0);

fn t17(s:ints) -> ints =
  let s = p(s,0,59) in let s = p(s,1,32) in let s = p(s,2,115) in let s = p(s,3,101) in let s = p(s,4,109) in let s = p(s,5,105) in
  let s = p(s,6,99) in let s = p(s,7,111) in let s = p(s,8,108) in let s = p(s,9,111) in let s = p(s,10,110) in let s = p(s,11,32) in
  let s = p(s,12,99) in let s = p(s,13,111) in let s = p(s,14,109) in let s = p(s,15,109) in let s = p(s,16,101) in let s = p(s,17,110) in
  let s = p(s,18,116) in let s = p(s,19,10) in let s = p(s,20,109) in let s = p(s,21,97) in let s = p(s,22,120) in let s = p(s,23,95) in
  let s = p(s,24,114) in let s = p(s,25,101) in let s = p(s,26,116) in let s = p(s,27,114) in let s = p(s,28,105) in let s = p(s,29,101) in
  let s = p(s,30,115) in let s = p(s,31,32) in let s = p(s,32,61) in let s = p(s,33,32) in let s = p(s,34,50) in let s = p(s,35,10) in
  run_case(s, 17, 36, 0);

fn t18(s:ints) -> ints =
  let s = p(s,0,10) in let s = p(s,1,35) in let s = p(s,2,32) in let s = p(s,3,99) in let s = p(s,4,49) in let s = p(s,5,10) in
  let s = p(s,6,59) in let s = p(s,7,32) in let s = p(s,8,99) in let s = p(s,9,50) in let s = p(s,10,10) in let s = p(s,11,91) in
  let s = p(s,12,103) in let s = p(s,13,101) in let s = p(s,14,110) in let s = p(s,15,101) in let s = p(s,16,114) in let s = p(s,17,97) in
  let s = p(s,18,108) in let s = p(s,19,93) in let s = p(s,20,10) in let s = p(s,21,112) in let s = p(s,22,114) in let s = p(s,23,101) in
  let s = p(s,24,80) in let s = p(s,25,111) in let s = p(s,26,112) in let s = p(s,27,117) in let s = p(s,28,108) in let s = p(s,29,97) in
  let s = p(s,30,116) in let s = p(s,31,101) in let s = p(s,32,100) in let s = p(s,33,32) in let s = p(s,34,61) in let s = p(s,35,32) in
  let s = p(s,36,116) in let s = p(s,37,114) in let s = p(s,38,117) in let s = p(s,39,101) in let s = p(s,40,10) in
  run_case(s, 18, 41, 0);

fn t19(s:ints) -> ints =
  let s = p(s,0,91) in let s = p(s,1,103) in let s = p(s,2,101) in let s = p(s,3,110) in let s = p(s,4,101) in let s = p(s,5,114) in
  let s = p(s,6,97) in let s = p(s,7,108) in let s = p(s,8,93) in let s = p(s,9,13) in let s = p(s,10,10) in let s = p(s,11,111) in
  let s = p(s,12,112) in let s = p(s,13,116) in let s = p(s,14,73) in let s = p(s,15,110) in let s = p(s,16,86) in let s = p(s,17,101) in
  let s = p(s,18,114) in let s = p(s,19,115) in let s = p(s,20,105) in let s = p(s,21,111) in let s = p(s,22,110) in let s = p(s,23,32) in
  let s = p(s,24,61) in let s = p(s,25,32) in let s = p(s,26,50) in let s = p(s,27,13) in let s = p(s,28,10) in let s = p(s,29,109) in
  let s = p(s,30,97) in let s = p(s,31,120) in let s = p(s,32,95) in let s = p(s,33,114) in let s = p(s,34,101) in let s = p(s,35,116) in
  let s = p(s,36,114) in let s = p(s,37,105) in let s = p(s,38,101) in let s = p(s,39,115) in let s = p(s,40,32) in let s = p(s,41,61) in
  let s = p(s,42,32) in let s = p(s,43,51) in let s = p(s,44,13) in let s = p(s,45,10) in
  run_case(s, 19, 46, 0);

fn t20(s:ints) -> ints =
  let s = p(s,0,98) in let s = p(s,1,97) in let s = p(s,2,116) in let s = p(s,3,99) in let s = p(s,4,104) in let s = p(s,5,95) in
  let s = p(s,6,105) in let s = p(s,7,110) in let s = p(s,8,116) in let s = p(s,9,101) in let s = p(s,10,114) in let s = p(s,11,118) in
  let s = p(s,12,97) in let s = p(s,13,108) in let s = p(s,14,32) in let s = p(s,15,61) in let s = p(s,16,32) in let s = p(s,17,51) in
  let s = p(s,18,48) in let s = p(s,19,13) in let s = p(s,20,10) in let s = p(s,21,111) in let s = p(s,22,110) in let s = p(s,23,95) in
  let s = p(s,24,100) in let s = p(s,25,101) in let s = p(s,26,109) in let s = p(s,27,97) in let s = p(s,28,110) in let s = p(s,29,100) in
  let s = p(s,30,95) in let s = p(s,31,111) in let s = p(s,32,112) in let s = p(s,33,116) in let s = p(s,34,95) in let s = p(s,35,105) in
  let s = p(s,36,110) in let s = p(s,37,32) in let s = p(s,38,61) in let s = p(s,39,32) in let s = p(s,40,48) in let s = p(s,41,13) in
  let s = p(s,42,10) in
  run_case(s, 20, 43, 0);

fn t21(s:ints) -> ints =
  let s = p(s,0,115) in let s = p(s,1,101) in let s = p(s,2,110) in let s = p(s,3,100) in let s = p(s,4,65) in let s = p(s,5,110) in
  let s = p(s,6,111) in let s = p(s,7,110) in let s = p(s,8,121) in let s = p(s,9,109) in let s = p(s,10,105) in let s = p(s,11,122) in
  let s = p(s,12,101) in let s = p(s,13,100) in let s = p(s,14,85) in let s = p(s,15,115) in let s = p(s,16,97) in let s = p(s,17,103) in
  let s = p(s,18,101) in let s = p(s,19,32) in let s = p(s,20,61) in let s = p(s,21,32) in let s = p(s,22,48) in let s = p(s,23,10) in
  let s = p(s,24,115) in let s = p(s,25,101) in let s = p(s,26,110) in let s = p(s,27,100) in let s = p(s,28,83) in let s = p(s,29,117) in
  let s = p(s,30,112) in let s = p(s,31,112) in let s = p(s,32,111) in let s = p(s,33,114) in let s = p(s,34,116) in let s = p(s,35,85) in
  let s = p(s,36,115) in let s = p(s,37,97) in let s = p(s,38,103) in let s = p(s,39,101) in let s = p(s,40,32) in let s = p(s,41,61) in
  let s = p(s,42,32) in let s = p(s,43,48) in let s = p(s,44,10) in let s = p(s,45,115) in let s = p(s,46,101) in let s = p(s,47,110) in
  let s = p(s,48,100) in let s = p(s,49,76) in let s = p(s,50,105) in let s = p(s,51,99) in let s = p(s,52,101) in let s = p(s,53,110) in
  let s = p(s,54,115) in let s = p(s,55,101) in let s = p(s,56,85) in let s = p(s,57,115) in let s = p(s,58,97) in let s = p(s,59,103) in
  let s = p(s,60,101) in let s = p(s,61,32) in let s = p(s,62,61) in let s = p(s,63,32) in let s = p(s,64,49) in let s = p(s,65,10) in
  let s = p(s,66,111) in let s = p(s,67,112) in let s = p(s,68,116) in let s = p(s,69,73) in let s = p(s,70,110) in let s = p(s,71,86) in
  let s = p(s,72,101) in let s = p(s,73,114) in let s = p(s,74,115) in let s = p(s,75,105) in let s = p(s,76,111) in let s = p(s,77,110) in
  let s = p(s,78,32) in let s = p(s,79,61) in let s = p(s,80,32) in let s = p(s,81,50) in let s = p(s,82,10) in let s = p(s,83,111) in
  let s = p(s,84,112) in let s = p(s,85,116) in let s = p(s,86,73) in let s = p(s,87,110) in let s = p(s,88,82) in let s = p(s,89,101) in
  let s = p(s,90,113) in let s = p(s,91,117) in let s = p(s,92,105) in let s = p(s,93,114) in let s = p(s,94,101) in let s = p(s,95,100) in
  let s = p(s,96,86) in let s = p(s,97,101) in let s = p(s,98,114) in let s = p(s,99,115) in let s = p(s,100,105) in let s = p(s,101,111) in
  let s = p(s,102,110) in let s = p(s,103,32) in let s = p(s,104,61) in let s = p(s,105,32) in let s = p(s,106,50) in let s = p(s,107,10) in
  let s = p(s,108,115) in let s = p(s,109,104) in let s = p(s,110,111) in let s = p(s,111,119) in let s = p(s,112,79) in let s = p(s,113,112) in
  let s = p(s,114,116) in let s = p(s,115,73) in let s = p(s,116,110) in let s = p(s,117,77) in let s = p(s,118,111) in let s = p(s,119,100) in
  let s = p(s,120,97) in let s = p(s,121,108) in let s = p(s,122,32) in let s = p(s,123,61) in let s = p(s,124,32) in let s = p(s,125,48) in
  let s = p(s,126,10) in
  run_case(s, 21, 127, 0);

fn t22(s:ints) -> ints =
  let s = p(s,0,112) in let s = p(s,1,114) in let s = p(s,2,101) in let s = p(s,3,80) in let s = p(s,4,111) in let s = p(s,5,112) in
  let s = p(s,6,117) in let s = p(s,7,108) in let s = p(s,8,97) in let s = p(s,9,116) in let s = p(s,10,101) in let s = p(s,11,100) in
  let s = p(s,12,32) in let s = p(s,13,61) in let s = p(s,14,32) in let s = p(s,15,49) in let s = p(s,16,10) in let s = p(s,17,111) in
  let s = p(s,18,110) in let s = p(s,19,95) in let s = p(s,20,100) in let s = p(s,21,101) in let s = p(s,22,109) in let s = p(s,23,97) in
  let s = p(s,24,110) in let s = p(s,25,100) in let s = p(s,26,95) in let s = p(s,27,111) in let s = p(s,28,112) in let s = p(s,29,116) in
  let s = p(s,30,95) in let s = p(s,31,105) in let s = p(s,32,110) in let s = p(s,33,32) in let s = p(s,34,61) in let s = p(s,35,32) in
  let s = p(s,36,49) in let s = p(s,37,10) in let s = p(s,38,100) in let s = p(s,39,101) in let s = p(s,40,112) in let s = p(s,41,108) in
  let s = p(s,42,111) in let s = p(s,43,121) in let s = p(s,44,109) in let s = p(s,45,101) in let s = p(s,46,110) in let s = p(s,47,116) in
  let s = p(s,48,95) in let s = p(s,49,105) in let s = p(s,50,100) in let s = p(s,51,32) in let s = p(s,52,61) in let s = p(s,53,32) in
  let s = p(s,54,100) in let s = p(s,55,49) in let s = p(s,56,10) in let s = p(s,57,116) in let s = p(s,58,101) in let s = p(s,59,108) in
  let s = p(s,60,101) in let s = p(s,61,109) in let s = p(s,62,101) in let s = p(s,63,116) in let s = p(s,64,114) in let s = p(s,65,121) in
  let s = p(s,66,95) in let s = p(s,67,101) in let s = p(s,68,110) in let s = p(s,69,100) in let s = p(s,70,112) in let s = p(s,71,111) in
  let s = p(s,72,105) in let s = p(s,73,110) in let s = p(s,74,116) in let s = p(s,75,32) in let s = p(s,76,61) in let s = p(s,77,32) in
  let s = p(s,78,104) in let s = p(s,79,116) in let s = p(s,80,116) in let s = p(s,81,112) in let s = p(s,82,115) in let s = p(s,83,58) in
  let s = p(s,84,47) in let s = p(s,85,47) in let s = p(s,86,97) in let s = p(s,87,10) in let s = p(s,88,98) in let s = p(s,89,97) in
  let s = p(s,90,116) in let s = p(s,91,99) in let s = p(s,92,104) in let s = p(s,93,95) in let s = p(s,94,105) in let s = p(s,95,110) in
  let s = p(s,96,116) in let s = p(s,97,101) in let s = p(s,98,114) in let s = p(s,99,118) in let s = p(s,100,97) in let s = p(s,101,108) in
  let s = p(s,102,32) in let s = p(s,103,61) in let s = p(s,104,32) in let s = p(s,105,54) in let s = p(s,106,48) in let s = p(s,107,10) in
  let s = p(s,108,109) in let s = p(s,109,97) in let s = p(s,110,120) in let s = p(s,111,95) in let s = p(s,112,114) in let s = p(s,113,101) in
  let s = p(s,114,116) in let s = p(s,115,114) in let s = p(s,116,105) in let s = p(s,117,101) in let s = p(s,118,115) in let s = p(s,119,32) in
  let s = p(s,120,61) in let s = p(s,121,32) in let s = p(s,122,51) in let s = p(s,123,10) in
  run_case(s, 22, 124, 0);

fn t23(s:ints) -> ints =
  let s = p(s,0,109) in let s = p(s,1,97) in let s = p(s,2,120) in let s = p(s,3,95) in let s = p(s,4,114) in let s = p(s,5,101) in
  let s = p(s,6,116) in let s = p(s,7,114) in let s = p(s,8,105) in let s = p(s,9,101) in let s = p(s,10,115) in let s = p(s,11,32) in
  let s = p(s,12,32) in let s = p(s,13,32) in let s = p(s,14,61) in let s = p(s,15,32) in let s = p(s,16,52) in
  run_case(s, 23, 17, 0);

fn t24(s:ints) -> ints =
  let s = p(s,0,117) in let s = p(s,1,110) in let s = p(s,2,107) in let s = p(s,3,110) in let s = p(s,4,111) in let s = p(s,5,119) in
  let s = p(s,6,110) in let s = p(s,7,75) in let s = p(s,8,101) in let s = p(s,9,121) in let s = p(s,10,32) in let s = p(s,11,61) in
  let s = p(s,12,32) in let s = p(s,13,49) in let s = p(s,14,10) in
  run_case(s, 24, 15, 5);

fn t25(s:ints) -> ints =
  let s = p(s,0,111) in let s = p(s,1,112) in let s = p(s,2,116) in let s = p(s,3,105) in let s = p(s,4,110) in let s = p(s,5,86) in
  let s = p(s,6,101) in let s = p(s,7,114) in let s = p(s,8,115) in let s = p(s,9,105) in let s = p(s,10,111) in let s = p(s,11,110) in
  let s = p(s,12,32) in let s = p(s,13,61) in let s = p(s,14,32) in let s = p(s,15,50) in let s = p(s,16,10) in
  run_case(s, 25, 17, 5);

fn t26(s:ints) -> ints =
  let s = p(s,0,77) in let s = p(s,1,65) in let s = p(s,2,88) in let s = p(s,3,95) in let s = p(s,4,82) in let s = p(s,5,69) in
  let s = p(s,6,84) in let s = p(s,7,82) in let s = p(s,8,73) in let s = p(s,9,69) in let s = p(s,10,83) in let s = p(s,11,32) in
  let s = p(s,12,61) in let s = p(s,13,32) in let s = p(s,14,51) in let s = p(s,15,10) in
  run_case(s, 26, 16, 5);

fn t27(s:ints) -> ints =
  let s = p(s,0,98) in let s = p(s,1,97) in let s = p(s,2,116) in let s = p(s,3,99) in let s = p(s,4,104) in let s = p(s,5,95) in
  let s = p(s,6,115) in let s = p(s,7,105) in let s = p(s,8,122) in let s = p(s,9,101) in let s = p(s,10,32) in let s = p(s,11,61) in
  let s = p(s,12,32) in let s = p(s,13,49) in let s = p(s,14,48) in let s = p(s,15,10) in
  run_case(s, 27, 16, 5);

fn t28(s:ints) -> ints =
  let s = p(s,0,100) in let s = p(s,1,101) in let s = p(s,2,112) in let s = p(s,3,108) in let s = p(s,4,111) in let s = p(s,5,121) in
  let s = p(s,6,109) in let s = p(s,7,101) in let s = p(s,8,110) in let s = p(s,9,116) in let s = p(s,10,73) in let s = p(s,11,100) in
  let s = p(s,12,32) in let s = p(s,13,61) in let s = p(s,14,32) in let s = p(s,15,100) in let s = p(s,16,49) in let s = p(s,17,10) in
  run_case(s, 28, 18, 5);

fn t29(s:ints) -> ints =
  let s = p(s,0,111) in let s = p(s,1,112) in let s = p(s,2,116) in let s = p(s,3,73) in let s = p(s,4,110) in let s = p(s,5,86) in
  let s = p(s,6,101) in let s = p(s,7,114) in let s = p(s,8,115) in let s = p(s,9,105) in let s = p(s,10,111) in let s = p(s,11,110) in
  let s = p(s,12,32) in let s = p(s,13,61) in let s = p(s,14,32) in let s = p(s,15,49) in let s = p(s,16,10) in let s = p(s,17,111) in
  let s = p(s,18,112) in let s = p(s,19,116) in let s = p(s,20,73) in let s = p(s,21,110) in let s = p(s,22,86) in let s = p(s,23,101) in
  let s = p(s,24,114) in let s = p(s,25,115) in let s = p(s,26,105) in let s = p(s,27,111) in let s = p(s,28,110) in let s = p(s,29,32) in
  let s = p(s,30,61) in let s = p(s,31,32) in let s = p(s,32,50) in let s = p(s,33,10) in
  run_case(s, 29, 34, 6);

fn t30(s:ints) -> ints =
  let s = p(s,0,109) in let s = p(s,1,97) in let s = p(s,2,120) in let s = p(s,3,95) in let s = p(s,4,114) in let s = p(s,5,101) in
  let s = p(s,6,116) in let s = p(s,7,114) in let s = p(s,8,105) in let s = p(s,9,101) in let s = p(s,10,115) in let s = p(s,11,32) in
  let s = p(s,12,61) in let s = p(s,13,32) in let s = p(s,14,49) in let s = p(s,15,13) in let s = p(s,16,10) in let s = p(s,17,98) in
  let s = p(s,18,97) in let s = p(s,19,116) in let s = p(s,20,99) in let s = p(s,21,104) in let s = p(s,22,95) in let s = p(s,23,105) in
  let s = p(s,24,110) in let s = p(s,25,116) in let s = p(s,26,101) in let s = p(s,27,114) in let s = p(s,28,118) in let s = p(s,29,97) in
  let s = p(s,30,108) in let s = p(s,31,32) in let s = p(s,32,61) in let s = p(s,33,32) in let s = p(s,34,54) in let s = p(s,35,48) in
  let s = p(s,36,13) in let s = p(s,37,10) in let s = p(s,38,109) in let s = p(s,39,97) in let s = p(s,40,120) in let s = p(s,41,95) in
  let s = p(s,42,114) in let s = p(s,43,101) in let s = p(s,44,116) in let s = p(s,45,114) in let s = p(s,46,105) in let s = p(s,47,101) in
  let s = p(s,48,115) in let s = p(s,49,32) in let s = p(s,50,61) in let s = p(s,51,32) in let s = p(s,52,50) in let s = p(s,53,13) in
  let s = p(s,54,10) in
  run_case(s, 30, 55, 6);

fn t31(s:ints) -> ints =
  let s = p(s,0,112) in let s = p(s,1,114) in let s = p(s,2,101) in let s = p(s,3,80) in let s = p(s,4,111) in let s = p(s,5,112) in
  let s = p(s,6,117) in let s = p(s,7,108) in let s = p(s,8,97) in let s = p(s,9,116) in let s = p(s,10,101) in let s = p(s,11,100) in
  let s = p(s,12,32) in let s = p(s,13,61) in let s = p(s,14,32) in let s = p(s,15,116) in let s = p(s,16,114) in let s = p(s,17,117) in
  let s = p(s,18,101) in let s = p(s,19,10) in let s = p(s,20,112) in let s = p(s,21,114) in let s = p(s,22,101) in let s = p(s,23,80) in
  let s = p(s,24,111) in let s = p(s,25,112) in let s = p(s,26,117) in let s = p(s,27,108) in let s = p(s,28,97) in let s = p(s,29,116) in
  let s = p(s,30,101) in let s = p(s,31,100) in let s = p(s,32,32) in let s = p(s,33,61) in let s = p(s,34,32) in let s = p(s,35,102) in
  let s = p(s,36,97) in let s = p(s,37,108) in let s = p(s,38,115) in let s = p(s,39,101) in let s = p(s,40,10) in
  run_case(s, 31, 41, 6);

fn t32(s:ints) -> ints =
  let s = p(s,0,9) in let s = p(s,1,109) in let s = p(s,2,97) in let s = p(s,3,120) in let s = p(s,4,95) in let s = p(s,5,114) in
  let s = p(s,6,101) in let s = p(s,7,116) in let s = p(s,8,114) in let s = p(s,9,105) in let s = p(s,10,101) in let s = p(s,11,115) in
  let s = p(s,12,32) in let s = p(s,13,61) in let s = p(s,14,32) in let s = p(s,15,51) in let s = p(s,16,10) in
  run_case(s, 32, 17, 2);

fn t33(s:ints) -> ints =
  let s = p(s,0,111) in let s = p(s,1,112) in let s = p(s,2,116) in let s = p(s,3,73) in let s = p(s,4,110) in let s = p(s,5,86) in
  let s = p(s,6,101) in let s = p(s,7,114) in let s = p(s,8,115) in let s = p(s,9,105) in let s = p(s,10,111) in let s = p(s,11,110) in
  let s = p(s,12,32) in let s = p(s,13,61) in let s = p(s,14,9) in let s = p(s,15,50) in let s = p(s,16,10) in
  run_case(s, 33, 17, 2);

fn t34(s:ints) -> ints =
  let s = p(s,0,109) in let s = p(s,1,97) in let s = p(s,2,120) in let s = p(s,3,95) in let s = p(s,4,114) in let s = p(s,5,101) in
  let s = p(s,6,116) in let s = p(s,7,114) in let s = p(s,8,105) in let s = p(s,9,101) in let s = p(s,10,115) in let s = p(s,11,32) in
  let s = p(s,12,61) in let s = p(s,13,32) in let s = p(s,14,51) in let s = p(s,15,1) in let s = p(s,16,10) in
  run_case(s, 34, 17, 1);

fn t35(s:ints) -> ints =
  let s = p(s,0,111) in let s = p(s,1,112) in let s = p(s,2,116) in let s = p(s,3,73) in let s = p(s,4,110) in let s = p(s,5,86) in
  let s = p(s,6,101) in let s = p(s,7,114) in let s = p(s,8,115) in let s = p(s,9,105) in let s = p(s,10,111) in let s = p(s,11,110) in
  let s = p(s,12,32) in let s = p(s,13,61) in let s = p(s,14,32) in let s = p(s,15,7) in let s = p(s,16,50) in let s = p(s,17,10) in
  run_case(s, 35, 18, 1);

fn t36(s:ints) -> ints =
  let s = p(s,0,100) in let s = p(s,1,101) in let s = p(s,2,112) in let s = p(s,3,108) in let s = p(s,4,111) in let s = p(s,5,121) in
  let s = p(s,6,109) in let s = p(s,7,101) in let s = p(s,8,110) in let s = p(s,9,116) in let s = p(s,10,95) in let s = p(s,11,105) in
  let s = p(s,12,100) in let s = p(s,13,32) in let s = p(s,14,61) in let s = p(s,15,32) in let s = p(s,16,27) in let s = p(s,17,100) in
  let s = p(s,18,49) in let s = p(s,19,10) in
  run_case(s, 36, 20, 1);

fn t37(s:ints) -> ints =
  let s = p(s,0,112) in let s = p(s,1,114) in let s = p(s,2,101) in let s = p(s,3,80) in let s = p(s,4,111) in let s = p(s,5,112) in
  let s = p(s,6,117) in let s = p(s,7,108) in let s = p(s,8,97) in let s = p(s,9,116) in let s = p(s,10,101) in let s = p(s,11,100) in
  let s = p(s,12,32) in let s = p(s,13,61) in let s = p(s,14,32) in let s = p(s,15,49) in let s = p(s,16,127) in let s = p(s,17,10) in
  run_case(s, 37, 18, 1);

fn t38(s:ints) -> ints =
  let s = p(s,0,109) in let s = p(s,1,97) in let s = p(s,2,120) in let s = p(s,3,95) in let s = p(s,4,114) in let s = p(s,5,101) in
  let s = p(s,6,116) in let s = p(s,7,114) in let s = p(s,8,105) in let s = p(s,9,101) in let s = p(s,10,115) in let s = p(s,11,32) in
  let s = p(s,12,61) in let s = p(s,13,32) in let s = p(s,14,49) in let s = p(s,15,13) in let s = p(s,16,98) in let s = p(s,17,97) in
  let s = p(s,18,116) in let s = p(s,19,99) in let s = p(s,20,104) in let s = p(s,21,95) in let s = p(s,22,105) in let s = p(s,23,110) in
  let s = p(s,24,116) in let s = p(s,25,101) in let s = p(s,26,114) in let s = p(s,27,118) in let s = p(s,28,97) in let s = p(s,29,108) in
  let s = p(s,30,32) in let s = p(s,31,61) in let s = p(s,32,32) in let s = p(s,33,54) in let s = p(s,34,48) in let s = p(s,35,10) in
  run_case(s, 38, 36, 7);

fn t39(s:ints) -> ints =
  let s = p(s,0,109) in let s = p(s,1,97) in let s = p(s,2,120) in let s = p(s,3,95) in let s = p(s,4,114) in let s = p(s,5,101) in
  let s = p(s,6,116) in let s = p(s,7,114) in let s = p(s,8,105) in let s = p(s,9,101) in let s = p(s,10,115) in let s = p(s,11,32) in
  let s = p(s,12,61) in let s = p(s,13,32) in let s = p(s,14,49) in let s = p(s,15,13) in
  run_case(s, 39, 16, 7);

fn t40(s:ints) -> ints =
  run_case(s, 40, 0, 8);

fn t41(s:ints) -> ints =
  let s = p(s,0,35) in let s = p(s,1,32) in let s = p(s,2,99) in let s = p(s,3,111) in let s = p(s,4,109) in let s = p(s,5,109) in
  let s = p(s,6,101) in let s = p(s,7,110) in let s = p(s,8,116) in let s = p(s,9,32) in let s = p(s,10,111) in let s = p(s,11,110) in
  let s = p(s,12,108) in let s = p(s,13,121) in let s = p(s,14,10) in let s = p(s,15,91) in let s = p(s,16,103) in let s = p(s,17,101) in
  let s = p(s,18,110) in let s = p(s,19,101) in let s = p(s,20,114) in let s = p(s,21,97) in let s = p(s,22,108) in let s = p(s,23,93) in
  let s = p(s,24,10) in
  run_case(s, 41, 25, 8);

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
  wr(s, 7, 1397773388);

fn main(s:ints) -> ints =
  finish_main(iterate(sum_pass_step, 44, wr(run_all_d(run_all_c(run_all_b(run_all_a(s)))), 1, 0), 0));
