// graylog_conf_hdr_pure_gs_gate.gs
// Pure-GS zero-libc ELF64 validator for Graylog server.conf configuration headers.
// Pivoted from fluent-bit-conf-hdr-pure-gs (fluentbit-ini-cfg-hdr-pure-gs exists on origin/main).
// Allowlisted keys (12):
//   1  is_leader                        (bit 1)
//   2  node_id_file                     (bit 2)
//   3  password_secret                  (bit 4)
//   4  root_password_sha2               (bit 8)
//   5  http_bind_address                (bit 16)
//   6  http_external_uri                (bit 32)
//   7  mongodb_uri                      (bit 64)
//   8  elasticsearch_hosts              (bit 128)
//   9  allow_leading_wildcard_searches  (bit 256)
//  10  allow_highlighting               (bit 512)
//  11  message_journal_enabled          (bit 1024)
//  12  message_journal_dir              (bit 2048)
// Magic header: 0x4752594C ("GRYL" = 1196579148)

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
  ((kb(s,0)==105)&&(kb(s,1)==115)&&(kb(s,2)==95)&&(kb(s,3)==108)&&(kb(s,4)==101)&&
   (kb(s,5)==97)&&(kb(s,6)==100)&&(kb(s,7)==101)&&(kb(s,8)==114)) ? 1 : 0;

fn is_k2(s:ints, l:int) -> int =
  (l != 12) ? 0 :
  ((kb(s,0)==110)&&(kb(s,1)==111)&&(kb(s,2)==100)&&(kb(s,3)==101)&&(kb(s,4)==95)&&
   (kb(s,5)==105)&&(kb(s,6)==100)&&(kb(s,7)==95)&&(kb(s,8)==102)&&(kb(s,9)==105)&&
   (kb(s,10)==108)&&(kb(s,11)==101)) ? 1 : 0;

fn is_k3(s:ints, l:int) -> int =
  (l != 15) ? 0 :
  ((kb(s,0)==112)&&(kb(s,1)==97)&&(kb(s,2)==115)&&(kb(s,3)==115)&&(kb(s,4)==119)&&
   (kb(s,5)==111)&&(kb(s,6)==114)&&(kb(s,7)==100)&&(kb(s,8)==95)&&(kb(s,9)==115)&&
   (kb(s,10)==101)&&(kb(s,11)==99)&&(kb(s,12)==114)&&(kb(s,13)==101)&&(kb(s,14)==116)) ? 1 : 0;

fn is_k4(s:ints, l:int) -> int =
  (l != 18) ? 0 :
  ((kb(s,0)==114)&&(kb(s,1)==111)&&(kb(s,2)==111)&&(kb(s,3)==116)&&(kb(s,4)==95)&&
   (kb(s,5)==112)&&(kb(s,6)==97)&&(kb(s,7)==115)&&(kb(s,8)==115)&&(kb(s,9)==119)&&
   (kb(s,10)==111)&&(kb(s,11)==114)&&(kb(s,12)==100)&&(kb(s,13)==95)&&(kb(s,14)==115)&&
   (kb(s,15)==104)&&(kb(s,16)==97)&&(kb(s,17)==50)) ? 1 : 0;

fn is_k5(s:ints, l:int) -> int =
  (l != 17) ? 0 :
  ((kb(s,0)==104)&&(kb(s,1)==116)&&(kb(s,2)==116)&&(kb(s,3)==112)&&(kb(s,4)==95)&&
   (kb(s,5)==98)&&(kb(s,6)==105)&&(kb(s,7)==110)&&(kb(s,8)==100)&&(kb(s,9)==95)&&
   (kb(s,10)==97)&&(kb(s,11)==100)&&(kb(s,12)==100)&&(kb(s,13)==114)&&(kb(s,14)==101)&&
   (kb(s,15)==115)&&(kb(s,16)==115)) ? 1 : 0;

fn is_k6(s:ints, l:int) -> int =
  (l != 17) ? 0 :
  ((kb(s,0)==104)&&(kb(s,1)==116)&&(kb(s,2)==116)&&(kb(s,3)==112)&&(kb(s,4)==95)&&
   (kb(s,5)==101)&&(kb(s,6)==120)&&(kb(s,7)==116)&&(kb(s,8)==101)&&(kb(s,9)==114)&&
   (kb(s,10)==110)&&(kb(s,11)==97)&&(kb(s,12)==108)&&(kb(s,13)==95)&&(kb(s,14)==117)&&
   (kb(s,15)==114)&&(kb(s,16)==105)) ? 1 : 0;

fn is_k7(s:ints, l:int) -> int =
  (l != 11) ? 0 :
  ((kb(s,0)==109)&&(kb(s,1)==111)&&(kb(s,2)==110)&&(kb(s,3)==103)&&(kb(s,4)==111)&&
   (kb(s,5)==100)&&(kb(s,6)==98)&&(kb(s,7)==95)&&(kb(s,8)==117)&&(kb(s,9)==114)&&
   (kb(s,10)==105)) ? 1 : 0;

fn is_k8(s:ints, l:int) -> int =
  (l != 19) ? 0 :
  ((kb(s,0)==101)&&(kb(s,1)==108)&&(kb(s,2)==97)&&(kb(s,3)==115)&&(kb(s,4)==116)&&
   (kb(s,5)==105)&&(kb(s,6)==99)&&(kb(s,7)==115)&&(kb(s,8)==101)&&(kb(s,9)==97)&&
   (kb(s,10)==114)&&(kb(s,11)==99)&&(kb(s,12)==104)&&(kb(s,13)==95)&&(kb(s,14)==104)&&
   (kb(s,15)==111)&&(kb(s,16)==115)&&(kb(s,17)==116)&&(kb(s,18)==115)) ? 1 : 0;

fn is_k9(s:ints, l:int) -> int =
  (l != 31) ? 0 :
  ((kb(s,0)==97)&&(kb(s,1)==108)&&(kb(s,2)==108)&&(kb(s,3)==111)&&(kb(s,4)==119)&&
   (kb(s,5)==95)&&(kb(s,6)==108)&&(kb(s,7)==101)&&(kb(s,8)==97)&&(kb(s,9)==100)&&
   (kb(s,10)==105)&&(kb(s,11)==110)&&(kb(s,12)==103)&&(kb(s,13)==95)&&(kb(s,14)==119)&&
   (kb(s,15)==105)&&(kb(s,16)==108)&&(kb(s,17)==100)&&(kb(s,18)==99)&&(kb(s,19)==97)&&
   (kb(s,20)==114)&&(kb(s,21)==100)&&(kb(s,22)==95)&&(kb(s,23)==115)&&(kb(s,24)==101)&&
   (kb(s,25)==97)&&(kb(s,26)==114)&&(kb(s,27)==99)&&(kb(s,28)==104)&&(kb(s,29)==101)&&
   (kb(s,30)==115)) ? 1 : 0;

fn is_k10(s:ints, l:int) -> int =
  (l != 18) ? 0 :
  ((kb(s,0)==97)&&(kb(s,1)==108)&&(kb(s,2)==108)&&(kb(s,3)==111)&&(kb(s,4)==119)&&
   (kb(s,5)==95)&&(kb(s,6)==104)&&(kb(s,7)==105)&&(kb(s,8)==103)&&(kb(s,9)==104)&&
   (kb(s,10)==108)&&(kb(s,11)==105)&&(kb(s,12)==103)&&(kb(s,13)==104)&&(kb(s,14)==116)&&
   (kb(s,15)==105)&&(kb(s,16)==110)&&(kb(s,17)==103)) ? 1 : 0;

fn is_k11(s:ints, l:int) -> int =
  (l != 23) ? 0 :
  ((kb(s,0)==109)&&(kb(s,1)==101)&&(kb(s,2)==115)&&(kb(s,3)==115)&&(kb(s,4)==97)&&
   (kb(s,5)==103)&&(kb(s,6)==101)&&(kb(s,7)==95)&&(kb(s,8)==106)&&(kb(s,9)==111)&&
   (kb(s,10)==117)&&(kb(s,11)==114)&&(kb(s,12)==110)&&(kb(s,13)==97)&&(kb(s,14)==108)&&
   (kb(s,15)==95)&&(kb(s,16)==101)&&(kb(s,17)==110)&&(kb(s,18)==97)&&(kb(s,19)==98)&&
   (kb(s,20)==108)&&(kb(s,21)==101)&&(kb(s,22)==100)) ? 1 : 0;

fn is_k12(s:ints, l:int) -> int =
  (l != 19) ? 0 :
  ((kb(s,0)==109)&&(kb(s,1)==101)&&(kb(s,2)==115)&&(kb(s,3)==115)&&(kb(s,4)==97)&&
   (kb(s,5)==103)&&(kb(s,6)==101)&&(kb(s,7)==95)&&(kb(s,8)==106)&&(kb(s,9)==111)&&
   (kb(s,10)==117)&&(kb(s,11)==114)&&(kb(s,12)==110)&&(kb(s,13)==97)&&(kb(s,14)==108)&&
   (kb(s,15)==95)&&(kb(s,16)==100)&&(kb(s,17)==105)&&(kb(s,18)==114)) ? 1 : 0;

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
  let is_eq = ((err == 0) && (cerr == 0) && ((mode == 1) || (mode == 6)) && (c == 61)) ? 1 : 0 in
  let kid = (is_eq == 1) ? classify_key(s, klen) : 0 in
  let b = bit_of(kid) in
  let dup = (is_eq == 1) ? is_bit_set(mask, b) : 0 in
  let new_err =
    (err != 0) ? err :
    (cerr != 0) ? cerr :
    (mode == 5) ? ((c == 10) ? 0 : 7) :
    (mode == 0) ?
      ((c == 32) || (c == 35) || (c == 10) || (c == 13) || (is_key_char(c) == 1) ? 0 : 3) :
    (mode == 1) ?
      ((c == 61) ? ((kid == 0) ? 5 : ((dup == 1) ? 6 : 0)) :
       (c == 32) ? 0 :
       ((c == 10) || (c == 13)) ? 4 :
       (is_key_char(c) == 1) ? ((klen >= 32) ? 5 : 0) : 3) :
    (mode == 6) ?
      ((c == 61) ? ((kid == 0) ? 5 : ((dup == 1) ? 6 : 0)) :
       (c == 32) ? 0 : 4) :
    0 in
  let new_mode =
    (new_err != 0) ? mode :
    (mode == 5) ? 0 :
    (mode == 0) ?
      ((c == 32) ? 0 :
       (c == 35) ? 3 :
       (c == 10) ? 0 :
       (c == 13) ? 5 : 1) :
    (mode == 1) ? ((c == 61) ? 2 : (c == 32) ? 6 : 1) :
    (mode == 6) ? ((c == 61) ? 2 : 6) :
    (mode == 2) ? ((c == 10) ? 0 : (c == 13) ? 5 : (c == 35) ? 3 : 2) :
    (mode == 3) ? ((c == 10) ? 0 : (c == 13) ? 5 : 3) : mode in
  let store_idx =
    ((new_err == 0) && (mode == 0) && (is_key_char(c) == 1)) ? 216 :
    ((new_err == 0) && (mode == 1) && (is_key_char(c) == 1) && (klen < 32)) ? (216 + klen) :
    248 in
  let store_val = (store_idx == 248) ? 0 : c in
  let new_klen =
    (new_err != 0) ? klen :
    ((mode == 0) && (is_key_char(c) == 1)) ? 1 :
    (is_eq == 1) ? 0 :
    ((mode == 1) && (is_key_char(c) == 1)) ? (klen + 1) : klen in
  let staged_bit = ((new_err == 0) && (is_eq == 1)) ? b : 0 in
  let new_kcnt = ((new_err == 0) && (is_eq == 1)) ? (kcnt + 1) : kcnt in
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
    ((mode == 1) || (mode == 6)) ? 4 :
    (mode == 5) ? 7 :
    (kcnt == 0) ? 8 : 0 in
  let ok = (final_err == exp) ? 1 : 0 in
  let s = wr(s, 260 + tid, final_err) in
  wr(s, 320 + tid, ok);

fn run_case(s:ints, tid:int, n:int, exp:int) -> ints =
  finish_validate(iterate(step_byte, n, reset_state(s), 0), tid, exp);

fn p(s:ints, i:int, v:int) -> ints = wr(s, 16 + i, v);

fn t0(s:ints) -> ints =
  let s = p(s,0,105) in let s = p(s,1,115) in let s = p(s,2,95) in let s = p(s,3,108) in let s = p(s,4,101) in let s = p(s,5,97) in
  let s = p(s,6,100) in let s = p(s,7,101) in let s = p(s,8,114) in let s = p(s,9,32) in let s = p(s,10,61) in let s = p(s,11,32) in
  let s = p(s,12,116) in let s = p(s,13,114) in let s = p(s,14,117) in let s = p(s,15,101) in let s = p(s,16,10) in
  run_case(s, 0, 17, 0);

fn t1(s:ints) -> ints =
  let s = p(s,0,110) in let s = p(s,1,111) in let s = p(s,2,100) in let s = p(s,3,101) in let s = p(s,4,95) in let s = p(s,5,105) in
  let s = p(s,6,100) in let s = p(s,7,95) in let s = p(s,8,102) in let s = p(s,9,105) in let s = p(s,10,108) in let s = p(s,11,101) in
  let s = p(s,12,32) in let s = p(s,13,61) in let s = p(s,14,32) in let s = p(s,15,47) in let s = p(s,16,101) in let s = p(s,17,116) in
  let s = p(s,18,99) in let s = p(s,19,47) in let s = p(s,20,103) in let s = p(s,21,114) in let s = p(s,22,97) in let s = p(s,23,121) in
  let s = p(s,24,108) in let s = p(s,25,111) in let s = p(s,26,103) in let s = p(s,27,47) in let s = p(s,28,115) in let s = p(s,29,101) in
  let s = p(s,30,114) in let s = p(s,31,118) in let s = p(s,32,101) in let s = p(s,33,114) in let s = p(s,34,47) in let s = p(s,35,110) in
  let s = p(s,36,111) in let s = p(s,37,100) in let s = p(s,38,101) in let s = p(s,39,45) in let s = p(s,40,105) in let s = p(s,41,100) in
  let s = p(s,42,10) in
  run_case(s, 1, 43, 0);

fn t2(s:ints) -> ints =
  let s = p(s,0,112) in let s = p(s,1,97) in let s = p(s,2,115) in let s = p(s,3,115) in let s = p(s,4,119) in let s = p(s,5,111) in
  let s = p(s,6,114) in let s = p(s,7,100) in let s = p(s,8,95) in let s = p(s,9,115) in let s = p(s,10,101) in let s = p(s,11,99) in
  let s = p(s,12,114) in let s = p(s,13,101) in let s = p(s,14,116) in let s = p(s,15,32) in let s = p(s,16,61) in let s = p(s,17,32) in
  let s = p(s,18,115) in let s = p(s,19,111) in let s = p(s,20,109) in let s = p(s,21,101) in let s = p(s,22,95) in let s = p(s,23,108) in
  let s = p(s,24,111) in let s = p(s,25,110) in let s = p(s,26,103) in let s = p(s,27,95) in let s = p(s,28,115) in let s = p(s,29,101) in
  let s = p(s,30,99) in let s = p(s,31,114) in let s = p(s,32,101) in let s = p(s,33,116) in let s = p(s,34,10) in
  run_case(s, 2, 35, 0);

fn t3(s:ints) -> ints =
  let s = p(s,0,114) in let s = p(s,1,111) in let s = p(s,2,111) in let s = p(s,3,116) in let s = p(s,4,95) in let s = p(s,5,112) in
  let s = p(s,6,97) in let s = p(s,7,115) in let s = p(s,8,115) in let s = p(s,9,119) in let s = p(s,10,111) in let s = p(s,11,114) in
  let s = p(s,12,100) in let s = p(s,13,95) in let s = p(s,14,115) in let s = p(s,15,104) in let s = p(s,16,97) in let s = p(s,17,50) in
  let s = p(s,18,32) in let s = p(s,19,61) in let s = p(s,20,32) in let s = p(s,21,100) in let s = p(s,22,101) in let s = p(s,23,97) in
  let s = p(s,24,100) in let s = p(s,25,98) in let s = p(s,26,101) in let s = p(s,27,101) in let s = p(s,28,102) in let s = p(s,29,10) in
  run_case(s, 3, 30, 0);

fn t4(s:ints) -> ints =
  let s = p(s,0,104) in let s = p(s,1,116) in let s = p(s,2,116) in let s = p(s,3,112) in let s = p(s,4,95) in let s = p(s,5,98) in
  let s = p(s,6,105) in let s = p(s,7,110) in let s = p(s,8,100) in let s = p(s,9,95) in let s = p(s,10,97) in let s = p(s,11,100) in
  let s = p(s,12,100) in let s = p(s,13,114) in let s = p(s,14,101) in let s = p(s,15,115) in let s = p(s,16,115) in let s = p(s,17,32) in
  let s = p(s,18,61) in let s = p(s,19,32) in let s = p(s,20,49) in let s = p(s,21,50) in let s = p(s,22,55) in let s = p(s,23,46) in
  let s = p(s,24,48) in let s = p(s,25,46) in let s = p(s,26,48) in let s = p(s,27,46) in let s = p(s,28,49) in let s = p(s,29,58) in
  let s = p(s,30,57) in let s = p(s,31,48) in let s = p(s,32,48) in let s = p(s,33,48) in let s = p(s,34,10) in
  run_case(s, 4, 35, 0);

fn t5(s:ints) -> ints =
  let s = p(s,0,104) in let s = p(s,1,116) in let s = p(s,2,116) in let s = p(s,3,112) in let s = p(s,4,95) in let s = p(s,5,101) in
  let s = p(s,6,120) in let s = p(s,7,116) in let s = p(s,8,101) in let s = p(s,9,114) in let s = p(s,10,110) in let s = p(s,11,97) in
  let s = p(s,12,108) in let s = p(s,13,95) in let s = p(s,14,117) in let s = p(s,15,114) in let s = p(s,16,105) in let s = p(s,17,32) in
  let s = p(s,18,61) in let s = p(s,19,32) in let s = p(s,20,104) in let s = p(s,21,116) in let s = p(s,22,116) in let s = p(s,23,112) in
  let s = p(s,24,115) in let s = p(s,25,58) in let s = p(s,26,47) in let s = p(s,27,47) in let s = p(s,28,103) in let s = p(s,29,114) in
  let s = p(s,30,97) in let s = p(s,31,121) in let s = p(s,32,108) in let s = p(s,33,111) in let s = p(s,34,103) in let s = p(s,35,46) in
  let s = p(s,36,101) in let s = p(s,37,120) in let s = p(s,38,97) in let s = p(s,39,109) in let s = p(s,40,112) in let s = p(s,41,108) in
  let s = p(s,42,101) in let s = p(s,43,47) in let s = p(s,44,10) in
  run_case(s, 5, 45, 0);

fn t6(s:ints) -> ints =
  let s = p(s,0,109) in let s = p(s,1,111) in let s = p(s,2,110) in let s = p(s,3,103) in let s = p(s,4,111) in let s = p(s,5,100) in
  let s = p(s,6,98) in let s = p(s,7,95) in let s = p(s,8,117) in let s = p(s,9,114) in let s = p(s,10,105) in let s = p(s,11,32) in
  let s = p(s,12,61) in let s = p(s,13,32) in let s = p(s,14,109) in let s = p(s,15,111) in let s = p(s,16,110) in let s = p(s,17,103) in
  let s = p(s,18,111) in let s = p(s,19,100) in let s = p(s,20,98) in let s = p(s,21,58) in let s = p(s,22,47) in let s = p(s,23,47) in
  let s = p(s,24,108) in let s = p(s,25,111) in let s = p(s,26,99) in let s = p(s,27,97) in let s = p(s,28,108) in let s = p(s,29,104) in
  let s = p(s,30,111) in let s = p(s,31,115) in let s = p(s,32,116) in let s = p(s,33,47) in let s = p(s,34,103) in let s = p(s,35,114) in
  let s = p(s,36,97) in let s = p(s,37,121) in let s = p(s,38,108) in let s = p(s,39,111) in let s = p(s,40,103) in let s = p(s,41,10) in
  run_case(s, 6, 42, 0);

fn t7(s:ints) -> ints =
  let s = p(s,0,101) in let s = p(s,1,108) in let s = p(s,2,97) in let s = p(s,3,115) in let s = p(s,4,116) in let s = p(s,5,105) in
  let s = p(s,6,99) in let s = p(s,7,115) in let s = p(s,8,101) in let s = p(s,9,97) in let s = p(s,10,114) in let s = p(s,11,99) in
  let s = p(s,12,104) in let s = p(s,13,95) in let s = p(s,14,104) in let s = p(s,15,111) in let s = p(s,16,115) in let s = p(s,17,116) in
  let s = p(s,18,115) in let s = p(s,19,32) in let s = p(s,20,61) in let s = p(s,21,32) in let s = p(s,22,104) in let s = p(s,23,116) in
  let s = p(s,24,116) in let s = p(s,25,112) in let s = p(s,26,58) in let s = p(s,27,47) in let s = p(s,28,47) in let s = p(s,29,49) in
  let s = p(s,30,50) in let s = p(s,31,55) in let s = p(s,32,46) in let s = p(s,33,48) in let s = p(s,34,46) in let s = p(s,35,48) in
  let s = p(s,36,46) in let s = p(s,37,49) in let s = p(s,38,58) in let s = p(s,39,57) in let s = p(s,40,50) in let s = p(s,41,48) in
  let s = p(s,42,48) in let s = p(s,43,10) in
  run_case(s, 7, 44, 0);

fn t8(s:ints) -> ints =
  let s = p(s,0,97) in let s = p(s,1,108) in let s = p(s,2,108) in let s = p(s,3,111) in let s = p(s,4,119) in let s = p(s,5,95) in
  let s = p(s,6,108) in let s = p(s,7,101) in let s = p(s,8,97) in let s = p(s,9,100) in let s = p(s,10,105) in let s = p(s,11,110) in
  let s = p(s,12,103) in let s = p(s,13,95) in let s = p(s,14,119) in let s = p(s,15,105) in let s = p(s,16,108) in let s = p(s,17,100) in
  let s = p(s,18,99) in let s = p(s,19,97) in let s = p(s,20,114) in let s = p(s,21,100) in let s = p(s,22,95) in let s = p(s,23,115) in
  let s = p(s,24,101) in let s = p(s,25,97) in let s = p(s,26,114) in let s = p(s,27,99) in let s = p(s,28,104) in let s = p(s,29,101) in
  let s = p(s,30,115) in let s = p(s,31,32) in let s = p(s,32,61) in let s = p(s,33,32) in let s = p(s,34,102) in let s = p(s,35,97) in
  let s = p(s,36,108) in let s = p(s,37,115) in let s = p(s,38,101) in let s = p(s,39,10) in
  run_case(s, 8, 40, 0);

fn t9(s:ints) -> ints =
  let s = p(s,0,97) in let s = p(s,1,108) in let s = p(s,2,108) in let s = p(s,3,111) in let s = p(s,4,119) in let s = p(s,5,95) in
  let s = p(s,6,104) in let s = p(s,7,105) in let s = p(s,8,103) in let s = p(s,9,104) in let s = p(s,10,108) in let s = p(s,11,105) in
  let s = p(s,12,103) in let s = p(s,13,104) in let s = p(s,14,116) in let s = p(s,15,105) in let s = p(s,16,110) in let s = p(s,17,103) in
  let s = p(s,18,32) in let s = p(s,19,61) in let s = p(s,20,32) in let s = p(s,21,102) in let s = p(s,22,97) in let s = p(s,23,108) in
  let s = p(s,24,115) in let s = p(s,25,101) in let s = p(s,26,10) in
  run_case(s, 9, 27, 0);

fn t10(s:ints) -> ints =
  let s = p(s,0,109) in let s = p(s,1,101) in let s = p(s,2,115) in let s = p(s,3,115) in let s = p(s,4,97) in let s = p(s,5,103) in
  let s = p(s,6,101) in let s = p(s,7,95) in let s = p(s,8,106) in let s = p(s,9,111) in let s = p(s,10,117) in let s = p(s,11,114) in
  let s = p(s,12,110) in let s = p(s,13,97) in let s = p(s,14,108) in let s = p(s,15,95) in let s = p(s,16,101) in let s = p(s,17,110) in
  let s = p(s,18,97) in let s = p(s,19,98) in let s = p(s,20,108) in let s = p(s,21,101) in let s = p(s,22,100) in let s = p(s,23,32) in
  let s = p(s,24,61) in let s = p(s,25,32) in let s = p(s,26,116) in let s = p(s,27,114) in let s = p(s,28,117) in let s = p(s,29,101) in
  let s = p(s,30,10) in
  run_case(s, 10, 31, 0);

fn t11(s:ints) -> ints =
  let s = p(s,0,109) in let s = p(s,1,101) in let s = p(s,2,115) in let s = p(s,3,115) in let s = p(s,4,97) in let s = p(s,5,103) in
  let s = p(s,6,101) in let s = p(s,7,95) in let s = p(s,8,106) in let s = p(s,9,111) in let s = p(s,10,117) in let s = p(s,11,114) in
  let s = p(s,12,110) in let s = p(s,13,97) in let s = p(s,14,108) in let s = p(s,15,95) in let s = p(s,16,100) in let s = p(s,17,105) in
  let s = p(s,18,114) in let s = p(s,19,32) in let s = p(s,20,61) in let s = p(s,21,32) in let s = p(s,22,47) in let s = p(s,23,118) in
  let s = p(s,24,97) in let s = p(s,25,114) in let s = p(s,26,47) in let s = p(s,27,108) in let s = p(s,28,105) in let s = p(s,29,98) in
  let s = p(s,30,47) in let s = p(s,31,103) in let s = p(s,32,114) in let s = p(s,33,97) in let s = p(s,34,121) in let s = p(s,35,108) in
  let s = p(s,36,111) in let s = p(s,37,103) in let s = p(s,38,47) in let s = p(s,39,106) in let s = p(s,40,111) in let s = p(s,41,117) in
  let s = p(s,42,114) in let s = p(s,43,110) in let s = p(s,44,97) in let s = p(s,45,108) in let s = p(s,46,10) in
  run_case(s, 11, 47, 0);

fn t12(s:ints) -> ints =
  let s = p(s,0,35) in let s = p(s,1,32) in let s = p(s,2,103) in let s = p(s,3,114) in let s = p(s,4,97) in let s = p(s,5,121) in
  let s = p(s,6,108) in let s = p(s,7,111) in let s = p(s,8,103) in let s = p(s,9,32) in let s = p(s,10,115) in let s = p(s,11,101) in
  let s = p(s,12,114) in let s = p(s,13,118) in let s = p(s,14,101) in let s = p(s,15,114) in let s = p(s,16,46) in let s = p(s,17,99) in
  let s = p(s,18,111) in let s = p(s,19,110) in let s = p(s,20,102) in let s = p(s,21,10) in let s = p(s,22,105) in let s = p(s,23,115) in
  let s = p(s,24,95) in let s = p(s,25,108) in let s = p(s,26,101) in let s = p(s,27,97) in let s = p(s,28,100) in let s = p(s,29,101) in
  let s = p(s,30,114) in let s = p(s,31,32) in let s = p(s,32,61) in let s = p(s,33,32) in let s = p(s,34,116) in let s = p(s,35,114) in
  let s = p(s,36,117) in let s = p(s,37,101) in let s = p(s,38,10) in
  run_case(s, 12, 39, 0);

fn t13(s:ints) -> ints =
  let s = p(s,0,105) in let s = p(s,1,115) in let s = p(s,2,95) in let s = p(s,3,108) in let s = p(s,4,101) in let s = p(s,5,97) in
  let s = p(s,6,100) in let s = p(s,7,101) in let s = p(s,8,114) in let s = p(s,9,61) in let s = p(s,10,116) in let s = p(s,11,114) in
  let s = p(s,12,117) in let s = p(s,13,101) in let s = p(s,14,32) in let s = p(s,15,35) in let s = p(s,16,32) in let s = p(s,17,105) in
  let s = p(s,18,110) in let s = p(s,19,108) in let s = p(s,20,105) in let s = p(s,21,110) in let s = p(s,22,101) in let s = p(s,23,10) in
  let s = p(s,24,97) in let s = p(s,25,108) in let s = p(s,26,108) in let s = p(s,27,111) in let s = p(s,28,119) in let s = p(s,29,95) in
  let s = p(s,30,104) in let s = p(s,31,105) in let s = p(s,32,103) in let s = p(s,33,104) in let s = p(s,34,108) in let s = p(s,35,105) in
  let s = p(s,36,103) in let s = p(s,37,104) in let s = p(s,38,116) in let s = p(s,39,105) in let s = p(s,40,110) in let s = p(s,41,103) in
  let s = p(s,42,61) in let s = p(s,43,102) in let s = p(s,44,97) in let s = p(s,45,108) in let s = p(s,46,115) in let s = p(s,47,101) in
  let s = p(s,48,10) in
  run_case(s, 13, 49, 0);

fn t14(s:ints) -> ints =
  let s = p(s,0,105) in let s = p(s,1,115) in let s = p(s,2,95) in let s = p(s,3,108) in let s = p(s,4,101) in let s = p(s,5,97) in
  let s = p(s,6,100) in let s = p(s,7,101) in let s = p(s,8,114) in let s = p(s,9,32) in let s = p(s,10,61) in let s = p(s,11,32) in
  let s = p(s,12,116) in let s = p(s,13,114) in let s = p(s,14,117) in let s = p(s,15,101) in let s = p(s,16,13) in let s = p(s,17,10) in
  let s = p(s,18,109) in let s = p(s,19,111) in let s = p(s,20,110) in let s = p(s,21,103) in let s = p(s,22,111) in let s = p(s,23,100) in
  let s = p(s,24,98) in let s = p(s,25,95) in let s = p(s,26,117) in let s = p(s,27,114) in let s = p(s,28,105) in let s = p(s,29,32) in
  let s = p(s,30,61) in let s = p(s,31,32) in let s = p(s,32,109) in let s = p(s,33,111) in let s = p(s,34,110) in let s = p(s,35,103) in
  let s = p(s,36,111) in let s = p(s,37,100) in let s = p(s,38,98) in let s = p(s,39,58) in let s = p(s,40,47) in let s = p(s,41,47) in
  let s = p(s,42,100) in let s = p(s,43,98) in let s = p(s,44,47) in let s = p(s,45,103) in let s = p(s,46,13) in let s = p(s,47,10) in
  run_case(s, 14, 48, 0);

fn t15(s:ints) -> ints =
  let s = p(s,0,10) in let s = p(s,1,10) in let s = p(s,2,35) in let s = p(s,3,32) in let s = p(s,4,104) in let s = p(s,5,101) in
  let s = p(s,6,97) in let s = p(s,7,100) in let s = p(s,8,101) in let s = p(s,9,114) in let s = p(s,10,10) in let s = p(s,11,10) in
  let s = p(s,12,104) in let s = p(s,13,116) in let s = p(s,14,116) in let s = p(s,15,112) in let s = p(s,16,95) in let s = p(s,17,98) in
  let s = p(s,18,105) in let s = p(s,19,110) in let s = p(s,20,100) in let s = p(s,21,95) in let s = p(s,22,97) in let s = p(s,23,100) in
  let s = p(s,24,100) in let s = p(s,25,114) in let s = p(s,26,101) in let s = p(s,27,115) in let s = p(s,28,115) in let s = p(s,29,32) in
  let s = p(s,30,61) in let s = p(s,31,32) in let s = p(s,32,48) in let s = p(s,33,46) in let s = p(s,34,48) in let s = p(s,35,46) in
  let s = p(s,36,48) in let s = p(s,37,46) in let s = p(s,38,48) in let s = p(s,39,58) in let s = p(s,40,57) in let s = p(s,41,48) in
  let s = p(s,42,48) in let s = p(s,43,48) in let s = p(s,44,13) in let s = p(s,45,10) in
  run_case(s, 15, 46, 0);

fn t16(s:ints) -> ints =
  let s = p(s,0,32) in let s = p(s,1,32) in let s = p(s,2,105) in let s = p(s,3,115) in let s = p(s,4,95) in let s = p(s,5,108) in
  let s = p(s,6,101) in let s = p(s,7,97) in let s = p(s,8,100) in let s = p(s,9,101) in let s = p(s,10,114) in let s = p(s,11,32) in
  let s = p(s,12,61) in let s = p(s,13,32) in let s = p(s,14,102) in let s = p(s,15,97) in let s = p(s,16,108) in let s = p(s,17,115) in
  let s = p(s,18,101) in let s = p(s,19,10) in let s = p(s,20,32) in let s = p(s,21,32) in let s = p(s,22,110) in let s = p(s,23,111) in
  let s = p(s,24,100) in let s = p(s,25,101) in let s = p(s,26,95) in let s = p(s,27,105) in let s = p(s,28,100) in let s = p(s,29,95) in
  let s = p(s,30,102) in let s = p(s,31,105) in let s = p(s,32,108) in let s = p(s,33,101) in let s = p(s,34,32) in let s = p(s,35,61) in
  let s = p(s,36,32) in let s = p(s,37,47) in let s = p(s,38,116) in let s = p(s,39,109) in let s = p(s,40,112) in let s = p(s,41,47) in
  let s = p(s,42,110) in let s = p(s,43,105) in let s = p(s,44,100) in let s = p(s,45,10) in
  run_case(s, 16, 46, 0);

fn t17(s:ints) -> ints =
  let s = p(s,0,112) in let s = p(s,1,97) in let s = p(s,2,115) in let s = p(s,3,115) in let s = p(s,4,119) in let s = p(s,5,111) in
  let s = p(s,6,114) in let s = p(s,7,100) in let s = p(s,8,95) in let s = p(s,9,115) in let s = p(s,10,101) in let s = p(s,11,99) in
  let s = p(s,12,114) in let s = p(s,13,101) in let s = p(s,14,116) in let s = p(s,15,61) in let s = p(s,16,97) in let s = p(s,17,98) in
  let s = p(s,18,99) in let s = p(s,19,10) in let s = p(s,20,114) in let s = p(s,21,111) in let s = p(s,22,111) in let s = p(s,23,116) in
  let s = p(s,24,95) in let s = p(s,25,112) in let s = p(s,26,97) in let s = p(s,27,115) in let s = p(s,28,115) in let s = p(s,29,119) in
  let s = p(s,30,111) in let s = p(s,31,114) in let s = p(s,32,100) in let s = p(s,33,95) in let s = p(s,34,115) in let s = p(s,35,104) in
  let s = p(s,36,97) in let s = p(s,37,50) in let s = p(s,38,61) in let s = p(s,39,120) in let s = p(s,40,121) in let s = p(s,41,122) in
  let s = p(s,42,10) in
  run_case(s, 17, 43, 0);

fn t18(s:ints) -> ints =
  let s = p(s,0,105) in let s = p(s,1,115) in let s = p(s,2,95) in let s = p(s,3,108) in let s = p(s,4,101) in let s = p(s,5,97) in
  let s = p(s,6,100) in let s = p(s,7,101) in let s = p(s,8,114) in let s = p(s,9,32) in let s = p(s,10,61) in let s = p(s,11,32) in
  let s = p(s,12,116) in let s = p(s,13,114) in let s = p(s,14,117) in let s = p(s,15,101) in
  run_case(s, 18, 16, 0);

fn t19(s:ints) -> ints =
  let s = p(s,0,105) in let s = p(s,1,115) in let s = p(s,2,95) in let s = p(s,3,108) in let s = p(s,4,101) in let s = p(s,5,97) in
  let s = p(s,6,100) in let s = p(s,7,101) in let s = p(s,8,114) in let s = p(s,9,61) in let s = p(s,10,49) in let s = p(s,11,10) in
  let s = p(s,12,110) in let s = p(s,13,111) in let s = p(s,14,100) in let s = p(s,15,101) in let s = p(s,16,95) in let s = p(s,17,105) in
  let s = p(s,18,100) in let s = p(s,19,95) in let s = p(s,20,102) in let s = p(s,21,105) in let s = p(s,22,108) in let s = p(s,23,101) in
  let s = p(s,24,61) in let s = p(s,25,97) in let s = p(s,26,10) in let s = p(s,27,112) in let s = p(s,28,97) in let s = p(s,29,115) in
  let s = p(s,30,115) in let s = p(s,31,119) in let s = p(s,32,111) in let s = p(s,33,114) in let s = p(s,34,100) in let s = p(s,35,95) in
  let s = p(s,36,115) in let s = p(s,37,101) in let s = p(s,38,99) in let s = p(s,39,114) in let s = p(s,40,101) in let s = p(s,41,116) in
  let s = p(s,42,61) in let s = p(s,43,98) in let s = p(s,44,10) in let s = p(s,45,114) in let s = p(s,46,111) in let s = p(s,47,111) in
  let s = p(s,48,116) in let s = p(s,49,95) in let s = p(s,50,112) in let s = p(s,51,97) in let s = p(s,52,115) in let s = p(s,53,115) in
  let s = p(s,54,119) in let s = p(s,55,111) in let s = p(s,56,114) in let s = p(s,57,100) in let s = p(s,58,95) in let s = p(s,59,115) in
  let s = p(s,60,104) in let s = p(s,61,97) in let s = p(s,62,50) in let s = p(s,63,61) in let s = p(s,64,99) in let s = p(s,65,10) in
  let s = p(s,66,104) in let s = p(s,67,116) in let s = p(s,68,116) in let s = p(s,69,112) in let s = p(s,70,95) in let s = p(s,71,98) in
  let s = p(s,72,105) in let s = p(s,73,110) in let s = p(s,74,100) in let s = p(s,75,95) in let s = p(s,76,97) in let s = p(s,77,100) in
  let s = p(s,78,100) in let s = p(s,79,114) in let s = p(s,80,101) in let s = p(s,81,115) in let s = p(s,82,115) in let s = p(s,83,61) in
  let s = p(s,84,100) in let s = p(s,85,10) in let s = p(s,86,104) in let s = p(s,87,116) in let s = p(s,88,116) in let s = p(s,89,112) in
  let s = p(s,90,95) in let s = p(s,91,101) in let s = p(s,92,120) in let s = p(s,93,116) in let s = p(s,94,101) in let s = p(s,95,114) in
  let s = p(s,96,110) in let s = p(s,97,97) in let s = p(s,98,108) in let s = p(s,99,95) in let s = p(s,100,117) in let s = p(s,101,114) in
  let s = p(s,102,105) in let s = p(s,103,61) in let s = p(s,104,101) in let s = p(s,105,10) in let s = p(s,106,109) in let s = p(s,107,111) in
  let s = p(s,108,110) in let s = p(s,109,103) in let s = p(s,110,111) in let s = p(s,111,100) in let s = p(s,112,98) in let s = p(s,113,95) in
  let s = p(s,114,117) in let s = p(s,115,114) in let s = p(s,116,105) in let s = p(s,117,61) in let s = p(s,118,102) in let s = p(s,119,10) in
  let s = p(s,120,101) in let s = p(s,121,108) in let s = p(s,122,97) in let s = p(s,123,115) in let s = p(s,124,116) in let s = p(s,125,105) in
  let s = p(s,126,99) in let s = p(s,127,115) in let s = p(s,128,101) in let s = p(s,129,97) in let s = p(s,130,114) in let s = p(s,131,99) in
  let s = p(s,132,104) in let s = p(s,133,95) in let s = p(s,134,104) in let s = p(s,135,111) in let s = p(s,136,115) in let s = p(s,137,116) in
  let s = p(s,138,115) in let s = p(s,139,61) in let s = p(s,140,103) in let s = p(s,141,10) in
  run_case(s, 19, 142, 0);

fn t20(s:ints) -> ints =
  let s = p(s,0,117) in let s = p(s,1,110) in let s = p(s,2,107) in let s = p(s,3,110) in let s = p(s,4,111) in let s = p(s,5,119) in
  let s = p(s,6,110) in let s = p(s,7,95) in let s = p(s,8,107) in let s = p(s,9,101) in let s = p(s,10,121) in let s = p(s,11,32) in
  let s = p(s,12,61) in let s = p(s,13,32) in let s = p(s,14,49) in let s = p(s,15,10) in
  run_case(s, 20, 16, 5);

fn t21(s:ints) -> ints =
  let s = p(s,0,114) in let s = p(s,1,101) in let s = p(s,2,115) in let s = p(s,3,116) in let s = p(s,4,95) in let s = p(s,5,108) in
  let s = p(s,6,105) in let s = p(s,7,115) in let s = p(s,8,116) in let s = p(s,9,101) in let s = p(s,10,110) in let s = p(s,11,95) in
  let s = p(s,12,117) in let s = p(s,13,114) in let s = p(s,14,105) in let s = p(s,15,32) in let s = p(s,16,61) in let s = p(s,17,32) in
  let s = p(s,18,104) in let s = p(s,19,116) in let s = p(s,20,116) in let s = p(s,21,112) in let s = p(s,22,58) in let s = p(s,23,47) in
  let s = p(s,24,47) in let s = p(s,25,48) in let s = p(s,26,46) in let s = p(s,27,48) in let s = p(s,28,46) in let s = p(s,29,48) in
  let s = p(s,30,46) in let s = p(s,31,48) in let s = p(s,32,10) in
  run_case(s, 21, 33, 5);

fn t22(s:ints) -> ints =
  let s = p(s,0,105) in let s = p(s,1,115) in let s = p(s,2,95) in let s = p(s,3,109) in let s = p(s,4,97) in let s = p(s,5,115) in
  let s = p(s,6,116) in let s = p(s,7,101) in let s = p(s,8,114) in let s = p(s,9,32) in let s = p(s,10,61) in let s = p(s,11,32) in
  let s = p(s,12,116) in let s = p(s,13,114) in let s = p(s,14,117) in let s = p(s,15,101) in let s = p(s,16,10) in
  run_case(s, 22, 17, 5);

fn t23(s:ints) -> ints =
  let s = p(s,0,109) in let s = p(s,1,111) in let s = p(s,2,110) in let s = p(s,3,103) in let s = p(s,4,111) in let s = p(s,5,100) in
  let s = p(s,6,98) in let s = p(s,7,95) in let s = p(s,8,109) in let s = p(s,9,97) in let s = p(s,10,120) in let s = p(s,11,95) in
  let s = p(s,12,99) in let s = p(s,13,111) in let s = p(s,14,110) in let s = p(s,15,110) in let s = p(s,16,101) in let s = p(s,17,99) in
  let s = p(s,18,116) in let s = p(s,19,105) in let s = p(s,20,111) in let s = p(s,21,110) in let s = p(s,22,115) in let s = p(s,23,32) in
  let s = p(s,24,61) in let s = p(s,25,32) in let s = p(s,26,49) in let s = p(s,27,48) in let s = p(s,28,48) in let s = p(s,29,10) in
  run_case(s, 23, 30, 5);

fn t24(s:ints) -> ints =
  let s = p(s,0,104) in let s = p(s,1,116) in let s = p(s,2,116) in let s = p(s,3,112) in let s = p(s,4,95) in let s = p(s,5,116) in
  let s = p(s,6,104) in let s = p(s,7,114) in let s = p(s,8,101) in let s = p(s,9,97) in let s = p(s,10,100) in let s = p(s,11,115) in
  let s = p(s,12,32) in let s = p(s,13,61) in let s = p(s,14,32) in let s = p(s,15,56) in let s = p(s,16,10) in
  run_case(s, 24, 17, 5);

fn t25(s:ints) -> ints =
  let s = p(s,0,120) in let s = p(s,1,120) in let s = p(s,2,120) in let s = p(s,3,120) in let s = p(s,4,120) in let s = p(s,5,120) in
  let s = p(s,6,120) in let s = p(s,7,120) in let s = p(s,8,120) in let s = p(s,9,120) in let s = p(s,10,120) in let s = p(s,11,120) in
  let s = p(s,12,120) in let s = p(s,13,120) in let s = p(s,14,120) in let s = p(s,15,120) in let s = p(s,16,120) in let s = p(s,17,120) in
  let s = p(s,18,120) in let s = p(s,19,120) in let s = p(s,20,120) in let s = p(s,21,120) in let s = p(s,22,120) in let s = p(s,23,120) in
  let s = p(s,24,120) in let s = p(s,25,120) in let s = p(s,26,120) in let s = p(s,27,120) in let s = p(s,28,120) in let s = p(s,29,120) in
  let s = p(s,30,120) in let s = p(s,31,120) in let s = p(s,32,120) in let s = p(s,33,32) in let s = p(s,34,61) in let s = p(s,35,32) in
  let s = p(s,36,49) in let s = p(s,37,10) in
  run_case(s, 25, 38, 5);

fn t26(s:ints) -> ints =
  let s = p(s,0,105) in let s = p(s,1,115) in let s = p(s,2,95) in let s = p(s,3,108) in let s = p(s,4,101) in let s = p(s,5,97) in
  let s = p(s,6,100) in let s = p(s,7,101) in let s = p(s,8,114) in let s = p(s,9,32) in let s = p(s,10,61) in let s = p(s,11,32) in
  let s = p(s,12,116) in let s = p(s,13,114) in let s = p(s,14,117) in let s = p(s,15,101) in let s = p(s,16,10) in let s = p(s,17,105) in
  let s = p(s,18,115) in let s = p(s,19,95) in let s = p(s,20,108) in let s = p(s,21,101) in let s = p(s,22,97) in let s = p(s,23,100) in
  let s = p(s,24,101) in let s = p(s,25,114) in let s = p(s,26,32) in let s = p(s,27,61) in let s = p(s,28,32) in let s = p(s,29,102) in
  let s = p(s,30,97) in let s = p(s,31,108) in let s = p(s,32,115) in let s = p(s,33,101) in let s = p(s,34,10) in
  run_case(s, 26, 35, 6);

fn t27(s:ints) -> ints =
  let s = p(s,0,109) in let s = p(s,1,111) in let s = p(s,2,110) in let s = p(s,3,103) in let s = p(s,4,111) in let s = p(s,5,100) in
  let s = p(s,6,98) in let s = p(s,7,95) in let s = p(s,8,117) in let s = p(s,9,114) in let s = p(s,10,105) in let s = p(s,11,32) in
  let s = p(s,12,61) in let s = p(s,13,32) in let s = p(s,14,97) in let s = p(s,15,10) in let s = p(s,16,97) in let s = p(s,17,108) in
  let s = p(s,18,108) in let s = p(s,19,111) in let s = p(s,20,119) in let s = p(s,21,95) in let s = p(s,22,104) in let s = p(s,23,105) in
  let s = p(s,24,103) in let s = p(s,25,104) in let s = p(s,26,108) in let s = p(s,27,105) in let s = p(s,28,103) in let s = p(s,29,104) in
  let s = p(s,30,116) in let s = p(s,31,105) in let s = p(s,32,110) in let s = p(s,33,103) in let s = p(s,34,32) in let s = p(s,35,61) in
  let s = p(s,36,32) in let s = p(s,37,116) in let s = p(s,38,114) in let s = p(s,39,117) in let s = p(s,40,101) in let s = p(s,41,10) in
  let s = p(s,42,109) in let s = p(s,43,111) in let s = p(s,44,110) in let s = p(s,45,103) in let s = p(s,46,111) in let s = p(s,47,100) in
  let s = p(s,48,98) in let s = p(s,49,95) in let s = p(s,50,117) in let s = p(s,51,114) in let s = p(s,52,105) in let s = p(s,53,32) in
  let s = p(s,54,61) in let s = p(s,55,32) in let s = p(s,56,98) in let s = p(s,57,10) in
  run_case(s, 27, 58, 6);

fn t28(s:ints) -> ints =
  let s = p(s,0,110) in let s = p(s,1,111) in let s = p(s,2,100) in let s = p(s,3,101) in let s = p(s,4,95) in let s = p(s,5,105) in
  let s = p(s,6,100) in let s = p(s,7,95) in let s = p(s,8,102) in let s = p(s,9,105) in let s = p(s,10,108) in let s = p(s,11,101) in
  let s = p(s,12,32) in let s = p(s,13,61) in let s = p(s,14,32) in let s = p(s,15,47) in let s = p(s,16,97) in let s = p(s,17,10) in
  let s = p(s,18,110) in let s = p(s,19,111) in let s = p(s,20,100) in let s = p(s,21,101) in let s = p(s,22,95) in let s = p(s,23,105) in
  let s = p(s,24,100) in let s = p(s,25,95) in let s = p(s,26,102) in let s = p(s,27,105) in let s = p(s,28,108) in let s = p(s,29,101) in
  let s = p(s,30,32) in let s = p(s,31,61) in let s = p(s,32,32) in let s = p(s,33,47) in let s = p(s,34,98) in let s = p(s,35,10) in
  run_case(s, 28, 36, 6);

fn t29(s:ints) -> ints =
  let s = p(s,0,109) in let s = p(s,1,101) in let s = p(s,2,115) in let s = p(s,3,115) in let s = p(s,4,97) in let s = p(s,5,103) in
  let s = p(s,6,101) in let s = p(s,7,95) in let s = p(s,8,106) in let s = p(s,9,111) in let s = p(s,10,117) in let s = p(s,11,114) in
  let s = p(s,12,110) in let s = p(s,13,97) in let s = p(s,14,108) in let s = p(s,15,95) in let s = p(s,16,100) in let s = p(s,17,105) in
  let s = p(s,18,114) in let s = p(s,19,32) in let s = p(s,20,61) in let s = p(s,21,32) in let s = p(s,22,47) in let s = p(s,23,97) in
  let s = p(s,24,10) in let s = p(s,25,109) in let s = p(s,26,101) in let s = p(s,27,115) in let s = p(s,28,115) in let s = p(s,29,97) in
  let s = p(s,30,103) in let s = p(s,31,101) in let s = p(s,32,95) in let s = p(s,33,106) in let s = p(s,34,111) in let s = p(s,35,117) in
  let s = p(s,36,114) in let s = p(s,37,110) in let s = p(s,38,97) in let s = p(s,39,108) in let s = p(s,40,95) in let s = p(s,41,100) in
  let s = p(s,42,105) in let s = p(s,43,114) in let s = p(s,44,32) in let s = p(s,45,61) in let s = p(s,46,32) in let s = p(s,47,47) in
  let s = p(s,48,98) in let s = p(s,49,10) in
  run_case(s, 29, 50, 6);

fn t30(s:ints) -> ints =
  let s = p(s,0,97) in let s = p(s,1,108) in let s = p(s,2,108) in let s = p(s,3,111) in let s = p(s,4,119) in let s = p(s,5,95) in
  let s = p(s,6,104) in let s = p(s,7,105) in let s = p(s,8,103) in let s = p(s,9,104) in let s = p(s,10,108) in let s = p(s,11,105) in
  let s = p(s,12,103) in let s = p(s,13,104) in let s = p(s,14,116) in let s = p(s,15,105) in let s = p(s,16,110) in let s = p(s,17,103) in
  let s = p(s,18,32) in let s = p(s,19,61) in let s = p(s,20,32) in let s = p(s,21,116) in let s = p(s,22,114) in let s = p(s,23,117) in
  let s = p(s,24,101) in let s = p(s,25,13) in let s = p(s,26,10) in let s = p(s,27,97) in let s = p(s,28,108) in let s = p(s,29,108) in
  let s = p(s,30,111) in let s = p(s,31,119) in let s = p(s,32,95) in let s = p(s,33,104) in let s = p(s,34,105) in let s = p(s,35,103) in
  let s = p(s,36,104) in let s = p(s,37,108) in let s = p(s,38,105) in let s = p(s,39,103) in let s = p(s,40,104) in let s = p(s,41,116) in
  let s = p(s,42,105) in let s = p(s,43,110) in let s = p(s,44,103) in let s = p(s,45,32) in let s = p(s,46,61) in let s = p(s,47,32) in
  let s = p(s,48,102) in let s = p(s,49,97) in let s = p(s,50,108) in let s = p(s,51,115) in let s = p(s,52,101) in let s = p(s,53,13) in
  let s = p(s,54,10) in
  run_case(s, 30, 55, 6);

fn t31(s:ints) -> ints =
  let s = p(s,0,9) in let s = p(s,1,105) in let s = p(s,2,115) in let s = p(s,3,95) in let s = p(s,4,108) in let s = p(s,5,101) in
  let s = p(s,6,97) in let s = p(s,7,100) in let s = p(s,8,101) in let s = p(s,9,114) in let s = p(s,10,32) in let s = p(s,11,61) in
  let s = p(s,12,32) in let s = p(s,13,116) in let s = p(s,14,114) in let s = p(s,15,117) in let s = p(s,16,101) in let s = p(s,17,10) in
  run_case(s, 31, 18, 2);

fn t32(s:ints) -> ints =
  let s = p(s,0,105) in let s = p(s,1,115) in let s = p(s,2,95) in let s = p(s,3,108) in let s = p(s,4,101) in let s = p(s,5,97) in
  let s = p(s,6,100) in let s = p(s,7,101) in let s = p(s,8,114) in let s = p(s,9,9) in let s = p(s,10,61) in let s = p(s,11,32) in
  let s = p(s,12,116) in let s = p(s,13,114) in let s = p(s,14,117) in let s = p(s,15,101) in let s = p(s,16,10) in
  run_case(s, 32, 17, 2);

fn t33(s:ints) -> ints =
  let s = p(s,0,105) in let s = p(s,1,115) in let s = p(s,2,95) in let s = p(s,3,108) in let s = p(s,4,101) in let s = p(s,5,97) in
  let s = p(s,6,100) in let s = p(s,7,101) in let s = p(s,8,114) in let s = p(s,9,32) in let s = p(s,10,61) in let s = p(s,11,32) in
  let s = p(s,12,116) in let s = p(s,13,114) in let s = p(s,14,117) in let s = p(s,15,101) in let s = p(s,16,9) in let s = p(s,17,35) in
  let s = p(s,18,32) in let s = p(s,19,99) in let s = p(s,20,10) in
  run_case(s, 33, 21, 2);

fn t34(s:ints) -> ints =
  let s = p(s,0,105) in let s = p(s,1,115) in let s = p(s,2,95) in let s = p(s,3,108) in let s = p(s,4,101) in let s = p(s,5,97) in
  let s = p(s,6,100) in let s = p(s,7,101) in let s = p(s,8,114) in let s = p(s,9,32) in let s = p(s,10,61) in let s = p(s,11,32) in
  let s = p(s,12,0) in let s = p(s,13,10) in
  run_case(s, 34, 14, 1);

fn t35(s:ints) -> ints =
  let s = p(s,0,7) in let s = p(s,1,105) in let s = p(s,2,115) in let s = p(s,3,95) in let s = p(s,4,108) in let s = p(s,5,101) in
  let s = p(s,6,97) in let s = p(s,7,100) in let s = p(s,8,101) in let s = p(s,9,114) in let s = p(s,10,32) in let s = p(s,11,61) in
  let s = p(s,12,32) in let s = p(s,13,116) in let s = p(s,14,114) in let s = p(s,15,117) in let s = p(s,16,101) in let s = p(s,17,10) in
  run_case(s, 35, 18, 1);

fn t36(s:ints) -> ints =
  let s = p(s,0,105) in let s = p(s,1,115) in let s = p(s,2,95) in let s = p(s,3,108) in let s = p(s,4,101) in let s = p(s,5,97) in
  let s = p(s,6,100) in let s = p(s,7,101) in let s = p(s,8,114) in let s = p(s,9,32) in let s = p(s,10,61) in let s = p(s,11,32) in
  let s = p(s,12,27) in let s = p(s,13,10) in
  run_case(s, 36, 14, 1);

fn t37(s:ints) -> ints =
  let s = p(s,0,105) in let s = p(s,1,115) in let s = p(s,2,95) in let s = p(s,3,108) in let s = p(s,4,101) in let s = p(s,5,97) in
  let s = p(s,6,100) in let s = p(s,7,101) in let s = p(s,8,114) in let s = p(s,9,32) in let s = p(s,10,61) in let s = p(s,11,32) in
  let s = p(s,12,127) in let s = p(s,13,10) in
  run_case(s, 37, 14, 1);

fn t38(s:ints) -> ints =
  let s = p(s,0,105) in let s = p(s,1,115) in let s = p(s,2,95) in let s = p(s,3,108) in let s = p(s,4,101) in let s = p(s,5,97) in
  let s = p(s,6,100) in let s = p(s,7,101) in let s = p(s,8,114) in let s = p(s,9,32) in let s = p(s,10,61) in let s = p(s,11,32) in
  let s = p(s,12,116) in let s = p(s,13,114) in let s = p(s,14,117) in let s = p(s,15,101) in let s = p(s,16,13) in
  run_case(s, 38, 17, 7);

fn t39(s:ints) -> ints =
  let s = p(s,0,105) in let s = p(s,1,115) in let s = p(s,2,95) in let s = p(s,3,108) in let s = p(s,4,101) in let s = p(s,5,97) in
  let s = p(s,6,100) in let s = p(s,7,101) in let s = p(s,8,114) in let s = p(s,9,32) in let s = p(s,10,61) in let s = p(s,11,32) in
  let s = p(s,12,116) in let s = p(s,13,114) in let s = p(s,14,117) in let s = p(s,15,101) in let s = p(s,16,13) in let s = p(s,17,97) in
  let s = p(s,18,108) in let s = p(s,19,108) in let s = p(s,20,111) in let s = p(s,21,119) in let s = p(s,22,95) in let s = p(s,23,104) in
  let s = p(s,24,105) in let s = p(s,25,103) in let s = p(s,26,104) in let s = p(s,27,108) in let s = p(s,28,105) in let s = p(s,29,103) in
  let s = p(s,30,104) in let s = p(s,31,116) in let s = p(s,32,105) in let s = p(s,33,110) in let s = p(s,34,103) in let s = p(s,35,32) in
  let s = p(s,36,61) in let s = p(s,37,32) in let s = p(s,38,102) in let s = p(s,39,97) in let s = p(s,40,108) in let s = p(s,41,115) in
  let s = p(s,42,101) in let s = p(s,43,10) in
  run_case(s, 39, 44, 7);

fn t40(s:ints) -> ints =
  run_case(s, 40, 0, 8);

fn t41(s:ints) -> ints =
  let s = p(s,0,35) in let s = p(s,1,32) in let s = p(s,2,111) in let s = p(s,3,110) in let s = p(s,4,108) in let s = p(s,5,121) in
  let s = p(s,6,32) in let s = p(s,7,99) in let s = p(s,8,111) in let s = p(s,9,109) in let s = p(s,10,109) in let s = p(s,11,101) in
  let s = p(s,12,110) in let s = p(s,13,116) in let s = p(s,14,10) in let s = p(s,15,32) in let s = p(s,16,32) in let s = p(s,17,32) in
  let s = p(s,18,10) in
  run_case(s, 41, 19, 8);

fn t42(s:ints) -> ints =
  let s = p(s,0,105) in let s = p(s,1,115) in let s = p(s,2,95) in let s = p(s,3,108) in let s = p(s,4,101) in let s = p(s,5,97) in
  let s = p(s,6,100) in let s = p(s,7,101) in let s = p(s,8,114) in let s = p(s,9,10) in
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
  wr(s, 7, 1196579148);

fn main(s:ints) -> ints =
  finish_main(iterate(sum_pass_step, 44, wr(run_all_d(run_all_c(run_all_b(run_all_a(s)))), 1, 0), 0));
