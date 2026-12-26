// splunk_view_conf_hdr_pure_gs_gate.gs
// Pure-GS zero-libc ELF64 validator for Splunk view.conf / views.conf headers.
// Allowlisted keys (12):
//   1  label                     (bit 1)
//   2  template                  (bit 2)
//   3  type                      (bit 4)
//   4  isVisible                 (bit 8)
//   5  isSticky                  (bit 16)
//   6  autoCancelInterval        (bit 32)
//   7  refresh                   (bit 64)
//   8  objectMode                (bit 128)
//   9  displayView               (bit 256)
//  10  disabled                  (bit 512)
//  11  description               (bit 1024)
//  12  owner                     (bit 2048)
// Magic header: 0x53505657 ("SPVW" = 1397773911)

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
  (l != 8) ? 0 : ((kb(s,0)==116)&&(kb(s,1)==101)&&(kb(s,2)==109)&&(kb(s,3)==112)&&(kb(s,4)==108)&&(kb(s,5)==97)&&(kb(s,6)==116)&&(kb(s,7)==101)) ? 1 : 0;

fn is_k3(s:ints, l:int) -> int =
  (l != 4) ? 0 : ((kb(s,0)==116)&&(kb(s,1)==121)&&(kb(s,2)==112)&&(kb(s,3)==101)) ? 1 : 0;

fn is_k4(s:ints, l:int) -> int =
  (l != 9) ? 0 : ((kb(s,0)==105)&&(kb(s,1)==115)&&(kb(s,2)==86)&&(kb(s,3)==105)&&(kb(s,4)==115)&&(kb(s,5)==105)&&(kb(s,6)==98)&&(kb(s,7)==108)&&(kb(s,8)==101)) ? 1 : 0;

fn is_k5(s:ints, l:int) -> int =
  (l != 8) ? 0 : ((kb(s,0)==105)&&(kb(s,1)==115)&&(kb(s,2)==83)&&(kb(s,3)==116)&&(kb(s,4)==105)&&(kb(s,5)==99)&&(kb(s,6)==107)&&(kb(s,7)==121)) ? 1 : 0;

fn is_k6(s:ints, l:int) -> int =
  (l != 18) ? 0 : ((kb(s,0)==97)&&(kb(s,1)==117)&&(kb(s,2)==116)&&(kb(s,3)==111)&&(kb(s,4)==67)&&(kb(s,5)==97)&&(kb(s,6)==110)&&(kb(s,7)==99)&&(kb(s,8)==101)&&(kb(s,9)==108)&&(kb(s,10)==73)&&(kb(s,11)==110)&&(kb(s,12)==116)&&(kb(s,13)==101)&&(kb(s,14)==114)&&(kb(s,15)==118)&&(kb(s,16)==97)&&(kb(s,17)==108)) ? 1 : 0;

fn is_k7(s:ints, l:int) -> int =
  (l != 7) ? 0 : ((kb(s,0)==114)&&(kb(s,1)==101)&&(kb(s,2)==102)&&(kb(s,3)==114)&&(kb(s,4)==101)&&(kb(s,5)==115)&&(kb(s,6)==104)) ? 1 : 0;

fn is_k8(s:ints, l:int) -> int =
  (l != 10) ? 0 : ((kb(s,0)==111)&&(kb(s,1)==98)&&(kb(s,2)==106)&&(kb(s,3)==101)&&(kb(s,4)==99)&&(kb(s,5)==116)&&(kb(s,6)==77)&&(kb(s,7)==111)&&(kb(s,8)==100)&&(kb(s,9)==101)) ? 1 : 0;

fn is_k9(s:ints, l:int) -> int =
  (l != 11) ? 0 : ((kb(s,0)==100)&&(kb(s,1)==105)&&(kb(s,2)==115)&&(kb(s,3)==112)&&(kb(s,4)==108)&&(kb(s,5)==97)&&(kb(s,6)==121)&&(kb(s,7)==86)&&(kb(s,8)==105)&&(kb(s,9)==101)&&(kb(s,10)==119)) ? 1 : 0;

fn is_k10(s:ints, l:int) -> int =
  (l != 8) ? 0 : ((kb(s,0)==100)&&(kb(s,1)==105)&&(kb(s,2)==115)&&(kb(s,3)==97)&&(kb(s,4)==98)&&(kb(s,5)==108)&&(kb(s,6)==101)&&(kb(s,7)==100)) ? 1 : 0;

fn is_k11(s:ints, l:int) -> int =
  (l != 11) ? 0 : ((kb(s,0)==100)&&(kb(s,1)==101)&&(kb(s,2)==115)&&(kb(s,3)==99)&&(kb(s,4)==114)&&(kb(s,5)==105)&&(kb(s,6)==112)&&(kb(s,7)==116)&&(kb(s,8)==105)&&(kb(s,9)==111)&&(kb(s,10)==110)) ? 1 : 0;

fn is_k12(s:ints, l:int) -> int =
  (l != 5) ? 0 : ((kb(s,0)==111)&&(kb(s,1)==119)&&(kb(s,2)==110)&&(kb(s,3)==101)&&(kb(s,4)==114)) ? 1 : 0;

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
  let s = p(s,0,91) in let s = p(s,1,118) in let s = p(s,2,105) in let s = p(s,3,101) in let s = p(s,4,119) in let s = p(s,5,58) in
  let s = p(s,6,115) in let s = p(s,7,101) in let s = p(s,8,97) in let s = p(s,9,114) in let s = p(s,10,99) in let s = p(s,11,104) in
  let s = p(s,12,93) in let s = p(s,13,10) in let s = p(s,14,108) in let s = p(s,15,97) in let s = p(s,16,98) in let s = p(s,17,101) in
  let s = p(s,18,108) in let s = p(s,19,32) in let s = p(s,20,61) in let s = p(s,21,32) in let s = p(s,22,83) in let s = p(s,23,101) in
  let s = p(s,24,97) in let s = p(s,25,114) in let s = p(s,26,99) in let s = p(s,27,104) in let s = p(s,28,10) in
  run_case(s, 0, 29, 0);

fn t1(s:ints) -> ints =
  let s = p(s,0,116) in let s = p(s,1,101) in let s = p(s,2,109) in let s = p(s,3,112) in let s = p(s,4,108) in let s = p(s,5,97) in
  let s = p(s,6,116) in let s = p(s,7,101) in let s = p(s,8,32) in let s = p(s,9,61) in let s = p(s,10,32) in let s = p(s,11,115) in
  let s = p(s,12,101) in let s = p(s,13,97) in let s = p(s,14,114) in let s = p(s,15,99) in let s = p(s,16,104) in let s = p(s,17,46) in
  let s = p(s,18,104) in let s = p(s,19,116) in let s = p(s,20,109) in let s = p(s,21,108) in let s = p(s,22,10) in
  run_case(s, 1, 23, 0);

fn t2(s:ints) -> ints =
  let s = p(s,0,116) in let s = p(s,1,121) in let s = p(s,2,112) in let s = p(s,3,101) in let s = p(s,4,32) in let s = p(s,5,61) in
  let s = p(s,6,32) in let s = p(s,7,88) in let s = p(s,8,77) in let s = p(s,9,76) in let s = p(s,10,10) in
  run_case(s, 2, 11, 0);

fn t3(s:ints) -> ints =
  let s = p(s,0,105) in let s = p(s,1,115) in let s = p(s,2,86) in let s = p(s,3,105) in let s = p(s,4,115) in let s = p(s,5,105) in
  let s = p(s,6,98) in let s = p(s,7,108) in let s = p(s,8,101) in let s = p(s,9,32) in let s = p(s,10,61) in let s = p(s,11,32) in
  let s = p(s,12,116) in let s = p(s,13,114) in let s = p(s,14,117) in let s = p(s,15,101) in let s = p(s,16,10) in
  run_case(s, 3, 17, 0);

fn t4(s:ints) -> ints =
  let s = p(s,0,105) in let s = p(s,1,115) in let s = p(s,2,83) in let s = p(s,3,116) in let s = p(s,4,105) in let s = p(s,5,99) in
  let s = p(s,6,107) in let s = p(s,7,121) in let s = p(s,8,32) in let s = p(s,9,61) in let s = p(s,10,32) in let s = p(s,11,102) in
  let s = p(s,12,97) in let s = p(s,13,108) in let s = p(s,14,115) in let s = p(s,15,101) in let s = p(s,16,10) in
  run_case(s, 4, 17, 0);

fn t5(s:ints) -> ints =
  let s = p(s,0,97) in let s = p(s,1,117) in let s = p(s,2,116) in let s = p(s,3,111) in let s = p(s,4,67) in let s = p(s,5,97) in
  let s = p(s,6,110) in let s = p(s,7,99) in let s = p(s,8,101) in let s = p(s,9,108) in let s = p(s,10,73) in let s = p(s,11,110) in
  let s = p(s,12,116) in let s = p(s,13,101) in let s = p(s,14,114) in let s = p(s,15,118) in let s = p(s,16,97) in let s = p(s,17,108) in
  let s = p(s,18,32) in let s = p(s,19,61) in let s = p(s,20,32) in let s = p(s,21,57) in let s = p(s,22,48) in let s = p(s,23,10) in
  run_case(s, 5, 24, 0);

fn t6(s:ints) -> ints =
  let s = p(s,0,114) in let s = p(s,1,101) in let s = p(s,2,102) in let s = p(s,3,114) in let s = p(s,4,101) in let s = p(s,5,115) in
  let s = p(s,6,104) in let s = p(s,7,32) in let s = p(s,8,61) in let s = p(s,9,32) in let s = p(s,10,51) in let s = p(s,11,48) in
  let s = p(s,12,48) in let s = p(s,13,10) in
  run_case(s, 6, 14, 0);

fn t7(s:ints) -> ints =
  let s = p(s,0,111) in let s = p(s,1,98) in let s = p(s,2,106) in let s = p(s,3,101) in let s = p(s,4,99) in let s = p(s,5,116) in
  let s = p(s,6,77) in let s = p(s,7,111) in let s = p(s,8,100) in let s = p(s,9,101) in let s = p(s,10,32) in let s = p(s,11,61) in
  let s = p(s,12,32) in let s = p(s,13,83) in let s = p(s,14,105) in let s = p(s,15,109) in let s = p(s,16,112) in let s = p(s,17,108) in
  let s = p(s,18,101) in let s = p(s,19,68) in let s = p(s,20,97) in let s = p(s,21,115) in let s = p(s,22,104) in let s = p(s,23,98) in
  let s = p(s,24,111) in let s = p(s,25,97) in let s = p(s,26,114) in let s = p(s,27,100) in let s = p(s,28,10) in
  run_case(s, 7, 29, 0);

fn t8(s:ints) -> ints =
  let s = p(s,0,100) in let s = p(s,1,105) in let s = p(s,2,115) in let s = p(s,3,112) in let s = p(s,4,108) in let s = p(s,5,97) in
  let s = p(s,6,121) in let s = p(s,7,86) in let s = p(s,8,105) in let s = p(s,9,101) in let s = p(s,10,119) in let s = p(s,11,32) in
  let s = p(s,12,61) in let s = p(s,13,32) in let s = p(s,14,102) in let s = p(s,15,108) in let s = p(s,16,97) in let s = p(s,17,115) in
  let s = p(s,18,104) in let s = p(s,19,116) in let s = p(s,20,105) in let s = p(s,21,109) in let s = p(s,22,101) in let s = p(s,23,108) in
  let s = p(s,24,105) in let s = p(s,25,110) in let s = p(s,26,101) in let s = p(s,27,10) in
  run_case(s, 8, 28, 0);

fn t9(s:ints) -> ints =
  let s = p(s,0,100) in let s = p(s,1,105) in let s = p(s,2,115) in let s = p(s,3,97) in let s = p(s,4,98) in let s = p(s,5,108) in
  let s = p(s,6,101) in let s = p(s,7,100) in let s = p(s,8,32) in let s = p(s,9,61) in let s = p(s,10,32) in let s = p(s,11,48) in
  let s = p(s,12,10) in
  run_case(s, 9, 13, 0);

fn t10(s:ints) -> ints =
  let s = p(s,0,100) in let s = p(s,1,101) in let s = p(s,2,115) in let s = p(s,3,99) in let s = p(s,4,114) in let s = p(s,5,105) in
  let s = p(s,6,112) in let s = p(s,7,116) in let s = p(s,8,105) in let s = p(s,9,111) in let s = p(s,10,110) in let s = p(s,11,32) in
  let s = p(s,12,61) in let s = p(s,13,32) in let s = p(s,14,77) in let s = p(s,15,97) in let s = p(s,16,105) in let s = p(s,17,110) in
  let s = p(s,18,32) in let s = p(s,19,115) in let s = p(s,20,101) in let s = p(s,21,97) in let s = p(s,22,114) in let s = p(s,23,99) in
  let s = p(s,24,104) in let s = p(s,25,32) in let s = p(s,26,118) in let s = p(s,27,105) in let s = p(s,28,101) in let s = p(s,29,119) in
  let s = p(s,30,10) in
  run_case(s, 10, 31, 0);

fn t11(s:ints) -> ints =
  let s = p(s,0,111) in let s = p(s,1,119) in let s = p(s,2,110) in let s = p(s,3,101) in let s = p(s,4,114) in let s = p(s,5,32) in
  let s = p(s,6,61) in let s = p(s,7,32) in let s = p(s,8,97) in let s = p(s,9,100) in let s = p(s,10,109) in let s = p(s,11,105) in
  let s = p(s,12,110) in let s = p(s,13,10) in
  run_case(s, 11, 14, 0);

fn t12(s:ints) -> ints =
  let s = p(s,0,91) in let s = p(s,1,118) in let s = p(s,2,105) in let s = p(s,3,101) in let s = p(s,4,119) in let s = p(s,5,58) in
  let s = p(s,6,100) in let s = p(s,7,97) in let s = p(s,8,115) in let s = p(s,9,104) in let s = p(s,10,93) in let s = p(s,11,10) in
  let s = p(s,12,108) in let s = p(s,13,97) in let s = p(s,14,98) in let s = p(s,15,101) in let s = p(s,16,108) in let s = p(s,17,32) in
  let s = p(s,18,61) in let s = p(s,19,32) in let s = p(s,20,68) in let s = p(s,21,97) in let s = p(s,22,115) in let s = p(s,23,104) in
  let s = p(s,24,10) in let s = p(s,25,116) in let s = p(s,26,101) in let s = p(s,27,109) in let s = p(s,28,112) in let s = p(s,29,108) in
  let s = p(s,30,97) in let s = p(s,31,116) in let s = p(s,32,101) in let s = p(s,33,32) in let s = p(s,34,61) in let s = p(s,35,32) in
  let s = p(s,36,100) in let s = p(s,37,97) in let s = p(s,38,115) in let s = p(s,39,104) in let s = p(s,40,46) in let s = p(s,41,104) in
  let s = p(s,42,116) in let s = p(s,43,109) in let s = p(s,44,108) in let s = p(s,45,10) in let s = p(s,46,116) in let s = p(s,47,121) in
  let s = p(s,48,112) in let s = p(s,49,101) in let s = p(s,50,32) in let s = p(s,51,61) in let s = p(s,52,32) in let s = p(s,53,72) in
  let s = p(s,54,84) in let s = p(s,55,77) in let s = p(s,56,76) in let s = p(s,57,10) in let s = p(s,58,105) in let s = p(s,59,115) in
  let s = p(s,60,86) in let s = p(s,61,105) in let s = p(s,62,115) in let s = p(s,63,105) in let s = p(s,64,98) in let s = p(s,65,108) in
  let s = p(s,66,101) in let s = p(s,67,32) in let s = p(s,68,61) in let s = p(s,69,32) in let s = p(s,70,49) in let s = p(s,71,10) in
  run_case(s, 12, 72, 0);

fn t13(s:ints) -> ints =
  let s = p(s,0,35) in let s = p(s,1,32) in let s = p(s,2,104) in let s = p(s,3,97) in let s = p(s,4,115) in let s = p(s,5,104) in
  let s = p(s,6,32) in let s = p(s,7,99) in let s = p(s,8,111) in let s = p(s,9,109) in let s = p(s,10,109) in let s = p(s,11,101) in
  let s = p(s,12,110) in let s = p(s,13,116) in let s = p(s,14,10) in let s = p(s,15,59) in let s = p(s,16,32) in let s = p(s,17,115) in
  let s = p(s,18,101) in let s = p(s,19,109) in let s = p(s,20,105) in let s = p(s,21,32) in let s = p(s,22,99) in let s = p(s,23,111) in
  let s = p(s,24,109) in let s = p(s,25,109) in let s = p(s,26,101) in let s = p(s,27,110) in let s = p(s,28,116) in let s = p(s,29,10) in
  let s = p(s,30,91) in let s = p(s,31,118) in let s = p(s,32,105) in let s = p(s,33,101) in let s = p(s,34,119) in let s = p(s,35,58) in
  let s = p(s,36,118) in let s = p(s,37,50) in let s = p(s,38,93) in let s = p(s,39,10) in let s = p(s,40,105) in let s = p(s,41,115) in
  let s = p(s,42,83) in let s = p(s,43,116) in let s = p(s,44,105) in let s = p(s,45,99) in let s = p(s,46,107) in let s = p(s,47,121) in
  let s = p(s,48,61) in let s = p(s,49,48) in let s = p(s,50,10) in let s = p(s,51,114) in let s = p(s,52,101) in let s = p(s,53,102) in
  let s = p(s,54,114) in let s = p(s,55,101) in let s = p(s,56,115) in let s = p(s,57,104) in let s = p(s,58,61) in let s = p(s,59,54) in
  let s = p(s,60,48) in let s = p(s,61,10) in
  run_case(s, 13, 62, 0);

fn t14(s:ints) -> ints =
  let s = p(s,0,91) in let s = p(s,1,118) in let s = p(s,2,105) in let s = p(s,3,101) in let s = p(s,4,119) in let s = p(s,5,58) in
  let s = p(s,6,99) in let s = p(s,7,114) in let s = p(s,8,108) in let s = p(s,9,102) in let s = p(s,10,93) in let s = p(s,11,13) in
  let s = p(s,12,10) in let s = p(s,13,108) in let s = p(s,14,97) in let s = p(s,15,98) in let s = p(s,16,101) in let s = p(s,17,108) in
  let s = p(s,18,32) in let s = p(s,19,61) in let s = p(s,20,32) in let s = p(s,21,67) in let s = p(s,22,82) in let s = p(s,23,76) in
  let s = p(s,24,70) in let s = p(s,25,13) in let s = p(s,26,10) in let s = p(s,27,111) in let s = p(s,28,98) in let s = p(s,29,106) in
  let s = p(s,30,101) in let s = p(s,31,99) in let s = p(s,32,116) in let s = p(s,33,77) in let s = p(s,34,111) in let s = p(s,35,100) in
  let s = p(s,36,101) in let s = p(s,37,32) in let s = p(s,38,61) in let s = p(s,39,32) in let s = p(s,40,83) in let s = p(s,41,105) in
  let s = p(s,42,109) in let s = p(s,43,112) in let s = p(s,44,108) in let s = p(s,45,101) in let s = p(s,46,82) in let s = p(s,47,101) in
  let s = p(s,48,115) in let s = p(s,49,117) in let s = p(s,50,108) in let s = p(s,51,116) in let s = p(s,52,115) in let s = p(s,53,84) in
  let s = p(s,54,97) in let s = p(s,55,98) in let s = p(s,56,108) in let s = p(s,57,101) in let s = p(s,58,13) in let s = p(s,59,10) in
  run_case(s, 14, 60, 0);

fn t15(s:ints) -> ints =
  let s = p(s,0,32) in let s = p(s,1,32) in let s = p(s,2,108) in let s = p(s,3,97) in let s = p(s,4,98) in let s = p(s,5,101) in
  let s = p(s,6,108) in let s = p(s,7,32) in let s = p(s,8,61) in let s = p(s,9,32) in let s = p(s,10,88) in let s = p(s,11,32) in
  let s = p(s,12,32) in let s = p(s,13,35) in let s = p(s,14,32) in let s = p(s,15,105) in let s = p(s,16,110) in let s = p(s,17,108) in
  let s = p(s,18,105) in let s = p(s,19,110) in let s = p(s,20,101) in let s = p(s,21,32) in let s = p(s,22,104) in let s = p(s,23,97) in
  let s = p(s,24,115) in let s = p(s,25,104) in let s = p(s,26,10) in let s = p(s,27,32) in let s = p(s,28,32) in let s = p(s,29,114) in
  let s = p(s,30,101) in let s = p(s,31,102) in let s = p(s,32,114) in let s = p(s,33,101) in let s = p(s,34,115) in let s = p(s,35,104) in
  let s = p(s,36,32) in let s = p(s,37,61) in let s = p(s,38,32) in let s = p(s,39,49) in let s = p(s,40,48) in let s = p(s,41,32) in
  let s = p(s,42,32) in let s = p(s,43,59) in let s = p(s,44,32) in let s = p(s,45,105) in let s = p(s,46,110) in let s = p(s,47,108) in
  let s = p(s,48,105) in let s = p(s,49,110) in let s = p(s,50,101) in let s = p(s,51,32) in let s = p(s,52,115) in let s = p(s,53,101) in
  let s = p(s,54,109) in let s = p(s,55,105) in let s = p(s,56,10) in
  run_case(s, 15, 57, 0);

fn t16(s:ints) -> ints =
  let s = p(s,0,100) in let s = p(s,1,105) in let s = p(s,2,115) in let s = p(s,3,112) in let s = p(s,4,108) in let s = p(s,5,97) in
  let s = p(s,6,121) in let s = p(s,7,86) in let s = p(s,8,105) in let s = p(s,9,101) in let s = p(s,10,119) in let s = p(s,11,32) in
  let s = p(s,12,61) in let s = p(s,13,32) in let s = p(s,14,114) in let s = p(s,15,101) in let s = p(s,16,112) in let s = p(s,17,111) in
  let s = p(s,18,114) in let s = p(s,19,116) in let s = p(s,20,10) in let s = p(s,21,111) in let s = p(s,22,119) in let s = p(s,23,110) in
  let s = p(s,24,101) in let s = p(s,25,114) in let s = p(s,26,32) in let s = p(s,27,61) in let s = p(s,28,32) in let s = p(s,29,110) in
  let s = p(s,30,111) in let s = p(s,31,98) in let s = p(s,32,111) in let s = p(s,33,100) in let s = p(s,34,121) in let s = p(s,35,10) in
  let s = p(s,36,100) in let s = p(s,37,105) in let s = p(s,38,115) in let s = p(s,39,97) in let s = p(s,40,98) in let s = p(s,41,108) in
  let s = p(s,42,101) in let s = p(s,43,100) in let s = p(s,44,32) in let s = p(s,45,61) in let s = p(s,46,32) in let s = p(s,47,102) in
  let s = p(s,48,97) in let s = p(s,49,108) in let s = p(s,50,115) in let s = p(s,51,101) in let s = p(s,52,10) in let s = p(s,53,105) in
  let s = p(s,54,115) in let s = p(s,55,86) in let s = p(s,56,105) in let s = p(s,57,115) in let s = p(s,58,105) in let s = p(s,59,98) in
  let s = p(s,60,108) in let s = p(s,61,101) in let s = p(s,62,32) in let s = p(s,63,61) in let s = p(s,64,32) in let s = p(s,65,116) in
  let s = p(s,66,114) in let s = p(s,67,117) in let s = p(s,68,101) in let s = p(s,69,10) in
  run_case(s, 16, 70, 0);

fn t17(s:ints) -> ints =
  let s = p(s,0,97) in let s = p(s,1,117) in let s = p(s,2,116) in let s = p(s,3,111) in let s = p(s,4,67) in let s = p(s,5,97) in
  let s = p(s,6,110) in let s = p(s,7,99) in let s = p(s,8,101) in let s = p(s,9,108) in let s = p(s,10,73) in let s = p(s,11,110) in
  let s = p(s,12,116) in let s = p(s,13,101) in let s = p(s,14,114) in let s = p(s,15,118) in let s = p(s,16,97) in let s = p(s,17,108) in
  let s = p(s,18,32) in let s = p(s,19,61) in let s = p(s,20,32) in let s = p(s,21,49) in let s = p(s,22,50) in let s = p(s,23,48) in
  let s = p(s,24,10) in let s = p(s,25,100) in let s = p(s,26,101) in let s = p(s,27,115) in let s = p(s,28,99) in let s = p(s,29,114) in
  let s = p(s,30,105) in let s = p(s,31,112) in let s = p(s,32,116) in let s = p(s,33,105) in let s = p(s,34,111) in let s = p(s,35,110) in
  let s = p(s,36,32) in let s = p(s,37,61) in let s = p(s,38,32) in let s = p(s,39,102) in let s = p(s,40,97) in let s = p(s,41,108) in
  let s = p(s,42,108) in let s = p(s,43,98) in let s = p(s,44,97) in let s = p(s,45,99) in let s = p(s,46,107) in let s = p(s,47,32) in
  let s = p(s,48,118) in let s = p(s,49,105) in let s = p(s,50,101) in let s = p(s,51,119) in let s = p(s,52,10) in let s = p(s,53,116) in
  let s = p(s,54,121) in let s = p(s,55,112) in let s = p(s,56,101) in let s = p(s,57,32) in let s = p(s,58,61) in let s = p(s,59,32) in
  let s = p(s,60,88) in let s = p(s,61,77) in let s = p(s,62,76) in let s = p(s,63,10) in
  run_case(s, 17, 64, 0);

fn t18(s:ints) -> ints =
  let s = p(s,0,114) in let s = p(s,1,101) in let s = p(s,2,102) in let s = p(s,3,114) in let s = p(s,4,101) in let s = p(s,5,115) in
  let s = p(s,6,104) in let s = p(s,7,32) in let s = p(s,8,61) in let s = p(s,9,32) in let s = p(s,10,49) in let s = p(s,11,53) in
  let s = p(s,12,10) in let s = p(s,13,105) in let s = p(s,14,115) in let s = p(s,15,83) in let s = p(s,16,116) in let s = p(s,17,105) in
  let s = p(s,18,99) in let s = p(s,19,107) in let s = p(s,20,121) in let s = p(s,21,32) in let s = p(s,22,61) in let s = p(s,23,32) in
  let s = p(s,24,49) in let s = p(s,25,10) in let s = p(s,26,100) in let s = p(s,27,105) in let s = p(s,28,115) in let s = p(s,29,97) in
  let s = p(s,30,98) in let s = p(s,31,108) in let s = p(s,32,101) in let s = p(s,33,100) in let s = p(s,34,32) in let s = p(s,35,61) in
  let s = p(s,36,32) in let s = p(s,37,49) in let s = p(s,38,10) in let s = p(s,39,116) in let s = p(s,40,101) in let s = p(s,41,109) in
  let s = p(s,42,112) in let s = p(s,43,108) in let s = p(s,44,97) in let s = p(s,45,116) in let s = p(s,46,101) in let s = p(s,47,32) in
  let s = p(s,48,61) in let s = p(s,49,32) in let s = p(s,50,98) in let s = p(s,51,97) in let s = p(s,52,115) in let s = p(s,53,101) in
  let s = p(s,54,46) in let s = p(s,55,104) in let s = p(s,56,116) in let s = p(s,57,109) in let s = p(s,58,108) in let s = p(s,59,10) in
  run_case(s, 18, 60, 0);

fn t19(s:ints) -> ints =
  let s = p(s,0,91) in let s = p(s,1,100) in let s = p(s,2,101) in let s = p(s,3,102) in let s = p(s,4,97) in let s = p(s,5,117) in
  let s = p(s,6,108) in let s = p(s,7,116) in let s = p(s,8,93) in let s = p(s,9,10) in let s = p(s,10,108) in let s = p(s,11,97) in
  let s = p(s,12,98) in let s = p(s,13,101) in let s = p(s,14,108) in let s = p(s,15,32) in let s = p(s,16,61) in let s = p(s,17,32) in
  let s = p(s,18,68) in let s = p(s,19,101) in let s = p(s,20,102) in let s = p(s,21,97) in let s = p(s,22,117) in let s = p(s,23,108) in
  let s = p(s,24,116) in let s = p(s,25,10) in
  run_case(s, 19, 26, 0);

fn t20(s:ints) -> ints =
  let s = p(s,0,108) in let s = p(s,1,97) in let s = p(s,2,98) in let s = p(s,3,101) in let s = p(s,4,108) in let s = p(s,5,32) in
  let s = p(s,6,61) in let s = p(s,7,32) in let s = p(s,8,65) in let s = p(s,9,10) in let s = p(s,10,108) in let s = p(s,11,97) in
  let s = p(s,12,98) in let s = p(s,13,101) in let s = p(s,14,108) in let s = p(s,15,32) in let s = p(s,16,61) in let s = p(s,17,32) in
  let s = p(s,18,66) in let s = p(s,19,10) in
  run_case(s, 20, 20, 6);

fn t21(s:ints) -> ints =
  let s = p(s,0,91) in let s = p(s,1,118) in let s = p(s,2,49) in let s = p(s,3,93) in let s = p(s,4,10) in let s = p(s,5,114) in
  let s = p(s,6,101) in let s = p(s,7,102) in let s = p(s,8,114) in let s = p(s,9,101) in let s = p(s,10,115) in let s = p(s,11,104) in
  let s = p(s,12,32) in let s = p(s,13,61) in let s = p(s,14,32) in let s = p(s,15,49) in let s = p(s,16,48) in let s = p(s,17,10) in
  let s = p(s,18,91) in let s = p(s,19,118) in let s = p(s,20,50) in let s = p(s,21,93) in let s = p(s,22,10) in let s = p(s,23,114) in
  let s = p(s,24,101) in let s = p(s,25,102) in let s = p(s,26,114) in let s = p(s,27,101) in let s = p(s,28,115) in let s = p(s,29,104) in
  let s = p(s,30,32) in let s = p(s,31,61) in let s = p(s,32,32) in let s = p(s,33,50) in let s = p(s,34,48) in let s = p(s,35,10) in
  run_case(s, 21, 36, 6);

fn t22(s:ints) -> ints =
  let s = p(s,0,97) in let s = p(s,1,117) in let s = p(s,2,116) in let s = p(s,3,111) in let s = p(s,4,67) in let s = p(s,5,97) in
  let s = p(s,6,110) in let s = p(s,7,99) in let s = p(s,8,101) in let s = p(s,9,108) in let s = p(s,10,73) in let s = p(s,11,110) in
  let s = p(s,12,116) in let s = p(s,13,101) in let s = p(s,14,114) in let s = p(s,15,118) in let s = p(s,16,97) in let s = p(s,17,108) in
  let s = p(s,18,32) in let s = p(s,19,61) in let s = p(s,20,32) in let s = p(s,21,49) in let s = p(s,22,10) in let s = p(s,23,111) in
  let s = p(s,24,119) in let s = p(s,25,110) in let s = p(s,26,101) in let s = p(s,27,114) in let s = p(s,28,32) in let s = p(s,29,61) in
  let s = p(s,30,32) in let s = p(s,31,98) in let s = p(s,32,10) in let s = p(s,33,97) in let s = p(s,34,117) in let s = p(s,35,116) in
  let s = p(s,36,111) in let s = p(s,37,67) in let s = p(s,38,97) in let s = p(s,39,110) in let s = p(s,40,99) in let s = p(s,41,101) in
  let s = p(s,42,108) in let s = p(s,43,73) in let s = p(s,44,110) in let s = p(s,45,116) in let s = p(s,46,101) in let s = p(s,47,114) in
  let s = p(s,48,118) in let s = p(s,49,97) in let s = p(s,50,108) in let s = p(s,51,32) in let s = p(s,52,61) in let s = p(s,53,32) in
  let s = p(s,54,50) in let s = p(s,55,10) in
  run_case(s, 22, 56, 6);

fn t23(s:ints) -> ints =
  let s = p(s,0,76) in let s = p(s,1,65) in let s = p(s,2,66) in let s = p(s,3,69) in let s = p(s,4,76) in let s = p(s,5,32) in
  let s = p(s,6,61) in let s = p(s,7,32) in let s = p(s,8,88) in let s = p(s,9,10) in
  run_case(s, 23, 10, 5);

fn t24(s:ints) -> ints =
  let s = p(s,0,105) in let s = p(s,1,115) in let s = p(s,2,118) in let s = p(s,3,105) in let s = p(s,4,115) in let s = p(s,5,105) in
  let s = p(s,6,98) in let s = p(s,7,108) in let s = p(s,8,101) in let s = p(s,9,32) in let s = p(s,10,61) in let s = p(s,11,32) in
  let s = p(s,12,116) in let s = p(s,13,114) in let s = p(s,14,117) in let s = p(s,15,101) in let s = p(s,16,10) in
  run_case(s, 24, 17, 5);

fn t25(s:ints) -> ints =
  let s = p(s,0,105) in let s = p(s,1,115) in let s = p(s,2,115) in let s = p(s,3,116) in let s = p(s,4,105) in let s = p(s,5,99) in
  let s = p(s,6,107) in let s = p(s,7,121) in let s = p(s,8,32) in let s = p(s,9,61) in let s = p(s,10,32) in let s = p(s,11,102) in
  let s = p(s,12,97) in let s = p(s,13,108) in let s = p(s,14,115) in let s = p(s,15,101) in let s = p(s,16,10) in
  run_case(s, 25, 17, 5);

fn t26(s:ints) -> ints =
  let s = p(s,0,111) in let s = p(s,1,98) in let s = p(s,2,106) in let s = p(s,3,101) in let s = p(s,4,99) in let s = p(s,5,116) in
  let s = p(s,6,109) in let s = p(s,7,111) in let s = p(s,8,100) in let s = p(s,9,101) in let s = p(s,10,32) in let s = p(s,11,61) in
  let s = p(s,12,32) in let s = p(s,13,83) in let s = p(s,14,105) in let s = p(s,15,109) in let s = p(s,16,112) in let s = p(s,17,108) in
  let s = p(s,18,101) in let s = p(s,19,10) in
  run_case(s, 26, 20, 5);

fn t27(s:ints) -> ints =
  let s = p(s,0,100) in let s = p(s,1,105) in let s = p(s,2,115) in let s = p(s,3,112) in let s = p(s,4,108) in let s = p(s,5,97) in
  let s = p(s,6,121) in let s = p(s,7,118) in let s = p(s,8,105) in let s = p(s,9,101) in let s = p(s,10,119) in let s = p(s,11,32) in
  let s = p(s,12,61) in let s = p(s,13,32) in let s = p(s,14,120) in let s = p(s,15,10) in
  run_case(s, 27, 16, 5);

fn t28(s:ints) -> ints =
  let s = p(s,0,117) in let s = p(s,1,110) in let s = p(s,2,107) in let s = p(s,3,110) in let s = p(s,4,111) in let s = p(s,5,119) in
  let s = p(s,6,110) in let s = p(s,7,95) in let s = p(s,8,107) in let s = p(s,9,101) in let s = p(s,10,121) in let s = p(s,11,32) in
  let s = p(s,12,61) in let s = p(s,13,32) in let s = p(s,14,49) in let s = p(s,15,10) in
  run_case(s, 28, 16, 5);

fn t29(s:ints) -> ints =
  let s = p(s,0,111) in let s = p(s,1,119) in let s = p(s,2,110) in let s = p(s,3,101) in let s = p(s,4,114) in let s = p(s,5,32) in
  let s = p(s,6,61) in let s = p(s,7,32) in let s = p(s,8,97) in let s = p(s,9,100) in let s = p(s,10,109) in let s = p(s,11,105) in
  let s = p(s,12,110) in let s = p(s,13,9) in let s = p(s,14,35) in let s = p(s,15,116) in let s = p(s,16,97) in let s = p(s,17,98) in
  let s = p(s,18,10) in
  run_case(s, 29, 19, 2);

fn t30(s:ints) -> ints =
  let s = p(s,0,9) in let s = p(s,1,108) in let s = p(s,2,97) in let s = p(s,3,98) in let s = p(s,4,101) in let s = p(s,5,108) in
  let s = p(s,6,32) in let s = p(s,7,61) in let s = p(s,8,32) in let s = p(s,9,120) in let s = p(s,10,10) in
  run_case(s, 30, 11, 2);

fn t31(s:ints) -> ints =
  let s = p(s,0,111) in let s = p(s,1,119) in let s = p(s,2,110) in let s = p(s,3,101) in let s = p(s,4,114) in let s = p(s,5,32) in
  let s = p(s,6,61) in let s = p(s,7,32) in let s = p(s,8,97) in let s = p(s,9,0) in let s = p(s,10,98) in let s = p(s,11,10) in
  run_case(s, 31, 12, 1);

fn t32(s:ints) -> ints =
  let s = p(s,0,111) in let s = p(s,1,119) in let s = p(s,2,110) in let s = p(s,3,101) in let s = p(s,4,114) in let s = p(s,5,32) in
  let s = p(s,6,61) in let s = p(s,7,32) in let s = p(s,8,97) in let s = p(s,9,7) in let s = p(s,10,98) in let s = p(s,11,10) in
  run_case(s, 32, 12, 1);

fn t33(s:ints) -> ints =
  let s = p(s,0,111) in let s = p(s,1,119) in let s = p(s,2,110) in let s = p(s,3,101) in let s = p(s,4,114) in let s = p(s,5,32) in
  let s = p(s,6,61) in let s = p(s,7,32) in let s = p(s,8,97) in let s = p(s,9,127) in let s = p(s,10,98) in let s = p(s,11,10) in
  run_case(s, 33, 12, 1);

fn t34(s:ints) -> ints =
  let s = p(s,0,111) in let s = p(s,1,119) in let s = p(s,2,110) in let s = p(s,3,101) in let s = p(s,4,114) in let s = p(s,5,32) in
  let s = p(s,6,61) in let s = p(s,7,32) in let s = p(s,8,97) in let s = p(s,9,100) in let s = p(s,10,109) in let s = p(s,11,105) in
  let s = p(s,12,110) in let s = p(s,13,13) in
  run_case(s, 34, 14, 7);

fn t35(s:ints) -> ints =
  let s = p(s,0,111) in let s = p(s,1,119) in let s = p(s,2,110) in let s = p(s,3,101) in let s = p(s,4,114) in let s = p(s,5,32) in
  let s = p(s,6,61) in let s = p(s,7,32) in let s = p(s,8,97) in let s = p(s,9,100) in let s = p(s,10,109) in let s = p(s,11,105) in
  let s = p(s,12,110) in let s = p(s,13,13) in let s = p(s,14,102) in let s = p(s,15,111) in let s = p(s,16,111) in let s = p(s,17,32) in
  let s = p(s,18,61) in let s = p(s,19,32) in let s = p(s,20,49) in let s = p(s,21,10) in
  run_case(s, 35, 22, 7);

fn t36(s:ints) -> ints =
  let s = p(s,0,91) in let s = p(s,1,118) in let s = p(s,2,49) in let s = p(s,3,93) in let s = p(s,4,13) in let s = p(s,5,108) in
  let s = p(s,6,97) in let s = p(s,7,98) in let s = p(s,8,101) in let s = p(s,9,108) in let s = p(s,10,32) in let s = p(s,11,61) in
  let s = p(s,12,32) in let s = p(s,13,120) in let s = p(s,14,10) in
  run_case(s, 36, 15, 7);

fn t37(s:ints) -> ints =
  let s = p(s,0,111) in let s = p(s,1,119) in let s = p(s,2,110) in let s = p(s,3,101) in let s = p(s,4,114) in let s = p(s,5,32) in
  let s = p(s,6,61) in let s = p(s,7,32) in let s = p(s,8,98) in let s = p(s,9,13) in
  run_case(s, 37, 10, 7);

fn t38(s:ints) -> ints =
  let s = p(s,0,91) in let s = p(s,1,93) in let s = p(s,2,10) in
  run_case(s, 38, 3, 8);

fn t39(s:ints) -> ints =
  let s = p(s,0,91) in let s = p(s,1,117) in let s = p(s,2,110) in let s = p(s,3,99) in let s = p(s,4,108) in let s = p(s,5,111) in
  let s = p(s,6,115) in let s = p(s,7,101) in let s = p(s,8,100) in let s = p(s,9,10) in
  run_case(s, 39, 10, 4);

fn t40(s:ints) -> ints =
  let s = p(s,0,111) in let s = p(s,1,119) in let s = p(s,2,110) in let s = p(s,3,101) in let s = p(s,4,114) in let s = p(s,5,10) in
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
  let s = p(s,0,111) in let s = p(s,1,119) in let s = p(s,2,110) in let s = p(s,3,101) in let s = p(s,4,114) in let s = p(s,5,32) in
  let s = p(s,6,61) in let s = p(s,7,32) in let s = p(s,8,49) in let s = p(s,9,10) in let s = p(s,10,108) in let s = p(s,11,97) in
  let s = p(s,12,98) in let s = p(s,13,101) in let s = p(s,14,108) in let s = p(s,15,32) in let s = p(s,16,61) in let s = p(s,17,32) in
  let s = p(s,18,50) in let s = p(s,19,10) in let s = p(s,20,0) in let s = p(s,21,10) in
  run_case(s, 43, 22, 1);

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
  wr(s, 7, 1397773911);

fn main(s:ints) -> ints =
  finish_main(iterate(sum_pass_step, 44, wr(run_all_d(run_all_c(run_all_b(run_all_a(s)))), 1, 0), 0));
