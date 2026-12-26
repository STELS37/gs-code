// splunk_ui_prefs_conf_hdr_pure_gs_gate.gs
// Pure-GS zero-libc ELF64 validator for Splunk ui-prefs.conf headers.
// Allowlisted keys (12):
//   1  default_namespace                       (bit 1)
//   2  display.page.search.mode                (bit 2)
//   3  display.page.search.timeline.format     (bit 4)
//   4  display.events.type                     (bit 8)
//   5  display.events.maxLines                 (bit 16)
//   6  display.events.rowNumbers               (bit 32)
//   7  display.events.wrap                     (bit 64)
//   8  display.prefs.showDataSummary           (bit 128)
//   9  display.prefs.enableMetaData            (bit 256)
//  10  display.prefs.autoOpenSearchAssistant   (bit 512)
//  11  dispatch.earliest_time                  (bit 1024)
//  12  dispatch.latest_time                    (bit 2048)
// Magic header: 0x53505549 ("SPUI" = 1397773641)

fn rd(s:ints, i:int) -> int = ints_get(s, i, 0);
fn wr(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn is_key_char(c:int) -> int =
  ((c >= 97) && (c <= 122)) ? 1 :
  ((c >= 65) && (c <= 90)) ? 1 :
  ((c >= 48) && (c <= 57)) ? 1 :
  (c == 95) ? 1 : (c == 45) ? 1 : (c == 46) ? 1 : 0;

fn kb(s:ints, j:int) -> int = rd(s, 216 + j);

fn is_k1(s:ints, l:int) -> int =
  (l != 17) ? 0 : ((kb(s,0)==100)&&(kb(s,1)==101)&&(kb(s,2)==102)&&(kb(s,3)==97)&&(kb(s,4)==117)&&(kb(s,5)==108)&&(kb(s,6)==116)&&(kb(s,7)==95)&&(kb(s,8)==110)&&(kb(s,9)==97)&&(kb(s,10)==109)&&(kb(s,11)==101)&&(kb(s,12)==115)&&(kb(s,13)==112)&&(kb(s,14)==97)&&(kb(s,15)==99)&&(kb(s,16)==101)) ? 1 : 0;

fn is_k2(s:ints, l:int) -> int =
  (l != 24) ? 0 : ((kb(s,0)==100)&&(kb(s,1)==105)&&(kb(s,2)==115)&&(kb(s,3)==112)&&(kb(s,4)==108)&&(kb(s,5)==97)&&(kb(s,6)==121)&&(kb(s,7)==46)&&(kb(s,8)==112)&&(kb(s,9)==97)&&(kb(s,10)==103)&&(kb(s,11)==101)&&(kb(s,12)==46)&&(kb(s,13)==115)&&(kb(s,14)==101)&&(kb(s,15)==97)&&(kb(s,16)==114)&&(kb(s,17)==99)&&(kb(s,18)==104)&&(kb(s,19)==46)&&(kb(s,20)==109)&&(kb(s,21)==111)&&(kb(s,22)==100)&&(kb(s,23)==101)) ? 1 : 0;

fn is_k3(s:ints, l:int) -> int =
  (l != 35) ? 0 : ((kb(s,0)==100)&&(kb(s,1)==105)&&(kb(s,2)==115)&&(kb(s,3)==112)&&(kb(s,4)==108)&&(kb(s,5)==97)&&(kb(s,6)==121)&&(kb(s,7)==46)&&(kb(s,8)==112)&&(kb(s,9)==97)&&(kb(s,10)==103)&&(kb(s,11)==101)&&(kb(s,12)==46)&&(kb(s,13)==115)&&(kb(s,14)==101)&&(kb(s,15)==97)&&(kb(s,16)==114)&&(kb(s,17)==99)&&(kb(s,18)==104)&&(kb(s,19)==46)&&(kb(s,20)==116)&&(kb(s,21)==105)&&(kb(s,22)==109)&&(kb(s,23)==101)&&(kb(s,24)==108)&&(kb(s,25)==105)&&(kb(s,26)==110)&&(kb(s,27)==101)&&(kb(s,28)==46)&&(kb(s,29)==102)&&(kb(s,30)==111)&&(kb(s,31)==114)&&(kb(s,32)==109)&&(kb(s,33)==97)&&(kb(s,34)==116)) ? 1 : 0;

fn is_k4(s:ints, l:int) -> int =
  (l != 19) ? 0 : ((kb(s,0)==100)&&(kb(s,1)==105)&&(kb(s,2)==115)&&(kb(s,3)==112)&&(kb(s,4)==108)&&(kb(s,5)==97)&&(kb(s,6)==121)&&(kb(s,7)==46)&&(kb(s,8)==101)&&(kb(s,9)==118)&&(kb(s,10)==101)&&(kb(s,11)==110)&&(kb(s,12)==116)&&(kb(s,13)==115)&&(kb(s,14)==46)&&(kb(s,15)==116)&&(kb(s,16)==121)&&(kb(s,17)==112)&&(kb(s,18)==101)) ? 1 : 0;

fn is_k5(s:ints, l:int) -> int =
  (l != 23) ? 0 : ((kb(s,0)==100)&&(kb(s,1)==105)&&(kb(s,2)==115)&&(kb(s,3)==112)&&(kb(s,4)==108)&&(kb(s,5)==97)&&(kb(s,6)==121)&&(kb(s,7)==46)&&(kb(s,8)==101)&&(kb(s,9)==118)&&(kb(s,10)==101)&&(kb(s,11)==110)&&(kb(s,12)==116)&&(kb(s,13)==115)&&(kb(s,14)==46)&&(kb(s,15)==109)&&(kb(s,16)==97)&&(kb(s,17)==120)&&(kb(s,18)==76)&&(kb(s,19)==105)&&(kb(s,20)==110)&&(kb(s,21)==101)&&(kb(s,22)==115)) ? 1 : 0;

fn is_k6(s:ints, l:int) -> int =
  (l != 25) ? 0 : ((kb(s,0)==100)&&(kb(s,1)==105)&&(kb(s,2)==115)&&(kb(s,3)==112)&&(kb(s,4)==108)&&(kb(s,5)==97)&&(kb(s,6)==121)&&(kb(s,7)==46)&&(kb(s,8)==101)&&(kb(s,9)==118)&&(kb(s,10)==101)&&(kb(s,11)==110)&&(kb(s,12)==116)&&(kb(s,13)==115)&&(kb(s,14)==46)&&(kb(s,15)==114)&&(kb(s,16)==111)&&(kb(s,17)==119)&&(kb(s,18)==78)&&(kb(s,19)==117)&&(kb(s,20)==109)&&(kb(s,21)==98)&&(kb(s,22)==101)&&(kb(s,23)==114)&&(kb(s,24)==115)) ? 1 : 0;

fn is_k7(s:ints, l:int) -> int =
  (l != 19) ? 0 : ((kb(s,0)==100)&&(kb(s,1)==105)&&(kb(s,2)==115)&&(kb(s,3)==112)&&(kb(s,4)==108)&&(kb(s,5)==97)&&(kb(s,6)==121)&&(kb(s,7)==46)&&(kb(s,8)==101)&&(kb(s,9)==118)&&(kb(s,10)==101)&&(kb(s,11)==110)&&(kb(s,12)==116)&&(kb(s,13)==115)&&(kb(s,14)==46)&&(kb(s,15)==119)&&(kb(s,16)==114)&&(kb(s,17)==97)&&(kb(s,18)==112)) ? 1 : 0;

fn is_k8(s:ints, l:int) -> int =
  (l != 29) ? 0 : ((kb(s,0)==100)&&(kb(s,1)==105)&&(kb(s,2)==115)&&(kb(s,3)==112)&&(kb(s,4)==108)&&(kb(s,5)==97)&&(kb(s,6)==121)&&(kb(s,7)==46)&&(kb(s,8)==112)&&(kb(s,9)==114)&&(kb(s,10)==101)&&(kb(s,11)==102)&&(kb(s,12)==115)&&(kb(s,13)==46)&&(kb(s,14)==115)&&(kb(s,15)==104)&&(kb(s,16)==111)&&(kb(s,17)==119)&&(kb(s,18)==68)&&(kb(s,19)==97)&&(kb(s,20)==116)&&(kb(s,21)==97)&&(kb(s,22)==83)&&(kb(s,23)==117)&&(kb(s,24)==109)&&(kb(s,25)==109)&&(kb(s,26)==97)&&(kb(s,27)==114)&&(kb(s,28)==121)) ? 1 : 0;

fn is_k9(s:ints, l:int) -> int =
  (l != 28) ? 0 : ((kb(s,0)==100)&&(kb(s,1)==105)&&(kb(s,2)==115)&&(kb(s,3)==112)&&(kb(s,4)==108)&&(kb(s,5)==97)&&(kb(s,6)==121)&&(kb(s,7)==46)&&(kb(s,8)==112)&&(kb(s,9)==114)&&(kb(s,10)==101)&&(kb(s,11)==102)&&(kb(s,12)==115)&&(kb(s,13)==46)&&(kb(s,14)==101)&&(kb(s,15)==110)&&(kb(s,16)==97)&&(kb(s,17)==98)&&(kb(s,18)==108)&&(kb(s,19)==101)&&(kb(s,20)==77)&&(kb(s,21)==101)&&(kb(s,22)==116)&&(kb(s,23)==97)&&(kb(s,24)==68)&&(kb(s,25)==97)&&(kb(s,26)==116)&&(kb(s,27)==97)) ? 1 : 0;

fn is_k10(s:ints, l:int) -> int =
  (l != 37) ? 0 : ((kb(s,0)==100)&&(kb(s,1)==105)&&(kb(s,2)==115)&&(kb(s,3)==112)&&(kb(s,4)==108)&&(kb(s,5)==97)&&(kb(s,6)==121)&&(kb(s,7)==46)&&(kb(s,8)==112)&&(kb(s,9)==114)&&(kb(s,10)==101)&&(kb(s,11)==102)&&(kb(s,12)==115)&&(kb(s,13)==46)&&(kb(s,14)==97)&&(kb(s,15)==117)&&(kb(s,16)==116)&&(kb(s,17)==111)&&(kb(s,18)==79)&&(kb(s,19)==112)&&(kb(s,20)==101)&&(kb(s,21)==110)&&(kb(s,22)==83)&&(kb(s,23)==101)&&(kb(s,24)==97)&&(kb(s,25)==114)&&(kb(s,26)==99)&&(kb(s,27)==104)&&(kb(s,28)==65)&&(kb(s,29)==115)&&(kb(s,30)==115)&&(kb(s,31)==105)&&(kb(s,32)==115)&&(kb(s,33)==116)&&(kb(s,34)==97)&&(kb(s,35)==110)&&(kb(s,36)==116)) ? 1 : 0;

fn is_k11(s:ints, l:int) -> int =
  (l != 22) ? 0 : ((kb(s,0)==100)&&(kb(s,1)==105)&&(kb(s,2)==115)&&(kb(s,3)==112)&&(kb(s,4)==97)&&(kb(s,5)==116)&&(kb(s,6)==99)&&(kb(s,7)==104)&&(kb(s,8)==46)&&(kb(s,9)==101)&&(kb(s,10)==97)&&(kb(s,11)==114)&&(kb(s,12)==108)&&(kb(s,13)==105)&&(kb(s,14)==101)&&(kb(s,15)==115)&&(kb(s,16)==116)&&(kb(s,17)==95)&&(kb(s,18)==116)&&(kb(s,19)==105)&&(kb(s,20)==109)&&(kb(s,21)==101)) ? 1 : 0;

fn is_k12(s:ints, l:int) -> int =
  (l != 20) ? 0 : ((kb(s,0)==100)&&(kb(s,1)==105)&&(kb(s,2)==115)&&(kb(s,3)==112)&&(kb(s,4)==97)&&(kb(s,5)==116)&&(kb(s,6)==99)&&(kb(s,7)==104)&&(kb(s,8)==46)&&(kb(s,9)==108)&&(kb(s,10)==97)&&(kb(s,11)==116)&&(kb(s,12)==101)&&(kb(s,13)==115)&&(kb(s,14)==116)&&(kb(s,15)==95)&&(kb(s,16)==116)&&(kb(s,17)==105)&&(kb(s,18)==109)&&(kb(s,19)==101)) ? 1 : 0;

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
  let s = p(s,0,100) in let s = p(s,1,101) in let s = p(s,2,102) in let s = p(s,3,97) in let s = p(s,4,117) in let s = p(s,5,108) in
  let s = p(s,6,116) in let s = p(s,7,95) in let s = p(s,8,110) in let s = p(s,9,97) in let s = p(s,10,109) in let s = p(s,11,101) in
  let s = p(s,12,115) in let s = p(s,13,112) in let s = p(s,14,97) in let s = p(s,15,99) in let s = p(s,16,101) in let s = p(s,17,32) in
  let s = p(s,18,61) in let s = p(s,19,32) in let s = p(s,20,115) in let s = p(s,21,101) in let s = p(s,22,97) in let s = p(s,23,114) in
  let s = p(s,24,99) in let s = p(s,25,104) in let s = p(s,26,10) in
  run_case(s, 0, 27, 0);

fn t1(s:ints) -> ints =
  let s = p(s,0,100) in let s = p(s,1,105) in let s = p(s,2,115) in let s = p(s,3,112) in let s = p(s,4,108) in let s = p(s,5,97) in
  let s = p(s,6,121) in let s = p(s,7,46) in let s = p(s,8,112) in let s = p(s,9,97) in let s = p(s,10,103) in let s = p(s,11,101) in
  let s = p(s,12,46) in let s = p(s,13,115) in let s = p(s,14,101) in let s = p(s,15,97) in let s = p(s,16,114) in let s = p(s,17,99) in
  let s = p(s,18,104) in let s = p(s,19,46) in let s = p(s,20,109) in let s = p(s,21,111) in let s = p(s,22,100) in let s = p(s,23,101) in
  let s = p(s,24,32) in let s = p(s,25,61) in let s = p(s,26,32) in let s = p(s,27,115) in let s = p(s,28,109) in let s = p(s,29,97) in
  let s = p(s,30,114) in let s = p(s,31,116) in let s = p(s,32,10) in
  run_case(s, 1, 33, 0);

fn t2(s:ints) -> ints =
  let s = p(s,0,100) in let s = p(s,1,105) in let s = p(s,2,115) in let s = p(s,3,112) in let s = p(s,4,108) in let s = p(s,5,97) in
  let s = p(s,6,121) in let s = p(s,7,46) in let s = p(s,8,112) in let s = p(s,9,97) in let s = p(s,10,103) in let s = p(s,11,101) in
  let s = p(s,12,46) in let s = p(s,13,115) in let s = p(s,14,101) in let s = p(s,15,97) in let s = p(s,16,114) in let s = p(s,17,99) in
  let s = p(s,18,104) in let s = p(s,19,46) in let s = p(s,20,116) in let s = p(s,21,105) in let s = p(s,22,109) in let s = p(s,23,101) in
  let s = p(s,24,108) in let s = p(s,25,105) in let s = p(s,26,110) in let s = p(s,27,101) in let s = p(s,28,46) in let s = p(s,29,102) in
  let s = p(s,30,111) in let s = p(s,31,114) in let s = p(s,32,109) in let s = p(s,33,97) in let s = p(s,34,116) in let s = p(s,35,32) in
  let s = p(s,36,61) in let s = p(s,37,32) in let s = p(s,38,99) in let s = p(s,39,111) in let s = p(s,40,109) in let s = p(s,41,112) in
  let s = p(s,42,97) in let s = p(s,43,99) in let s = p(s,44,116) in let s = p(s,45,10) in
  run_case(s, 2, 46, 0);

fn t3(s:ints) -> ints =
  let s = p(s,0,100) in let s = p(s,1,105) in let s = p(s,2,115) in let s = p(s,3,112) in let s = p(s,4,108) in let s = p(s,5,97) in
  let s = p(s,6,121) in let s = p(s,7,46) in let s = p(s,8,101) in let s = p(s,9,118) in let s = p(s,10,101) in let s = p(s,11,110) in
  let s = p(s,12,116) in let s = p(s,13,115) in let s = p(s,14,46) in let s = p(s,15,116) in let s = p(s,16,121) in let s = p(s,17,112) in
  let s = p(s,18,101) in let s = p(s,19,32) in let s = p(s,20,61) in let s = p(s,21,32) in let s = p(s,22,108) in let s = p(s,23,105) in
  let s = p(s,24,115) in let s = p(s,25,116) in let s = p(s,26,10) in
  run_case(s, 3, 27, 0);

fn t4(s:ints) -> ints =
  let s = p(s,0,100) in let s = p(s,1,105) in let s = p(s,2,115) in let s = p(s,3,112) in let s = p(s,4,108) in let s = p(s,5,97) in
  let s = p(s,6,121) in let s = p(s,7,46) in let s = p(s,8,101) in let s = p(s,9,118) in let s = p(s,10,101) in let s = p(s,11,110) in
  let s = p(s,12,116) in let s = p(s,13,115) in let s = p(s,14,46) in let s = p(s,15,109) in let s = p(s,16,97) in let s = p(s,17,120) in
  let s = p(s,18,76) in let s = p(s,19,105) in let s = p(s,20,110) in let s = p(s,21,101) in let s = p(s,22,115) in let s = p(s,23,32) in
  let s = p(s,24,61) in let s = p(s,25,32) in let s = p(s,26,50) in let s = p(s,27,48) in let s = p(s,28,10) in
  run_case(s, 4, 29, 0);

fn t5(s:ints) -> ints =
  let s = p(s,0,100) in let s = p(s,1,105) in let s = p(s,2,115) in let s = p(s,3,112) in let s = p(s,4,108) in let s = p(s,5,97) in
  let s = p(s,6,121) in let s = p(s,7,46) in let s = p(s,8,101) in let s = p(s,9,118) in let s = p(s,10,101) in let s = p(s,11,110) in
  let s = p(s,12,116) in let s = p(s,13,115) in let s = p(s,14,46) in let s = p(s,15,114) in let s = p(s,16,111) in let s = p(s,17,119) in
  let s = p(s,18,78) in let s = p(s,19,117) in let s = p(s,20,109) in let s = p(s,21,98) in let s = p(s,22,101) in let s = p(s,23,114) in
  let s = p(s,24,115) in let s = p(s,25,32) in let s = p(s,26,61) in let s = p(s,27,32) in let s = p(s,28,49) in let s = p(s,29,10) in
  run_case(s, 5, 30, 0);

fn t6(s:ints) -> ints =
  let s = p(s,0,100) in let s = p(s,1,105) in let s = p(s,2,115) in let s = p(s,3,112) in let s = p(s,4,108) in let s = p(s,5,97) in
  let s = p(s,6,121) in let s = p(s,7,46) in let s = p(s,8,101) in let s = p(s,9,118) in let s = p(s,10,101) in let s = p(s,11,110) in
  let s = p(s,12,116) in let s = p(s,13,115) in let s = p(s,14,46) in let s = p(s,15,119) in let s = p(s,16,114) in let s = p(s,17,97) in
  let s = p(s,18,112) in let s = p(s,19,32) in let s = p(s,20,61) in let s = p(s,21,32) in let s = p(s,22,49) in let s = p(s,23,10) in
  run_case(s, 6, 24, 0);

fn t7(s:ints) -> ints =
  let s = p(s,0,100) in let s = p(s,1,105) in let s = p(s,2,115) in let s = p(s,3,112) in let s = p(s,4,108) in let s = p(s,5,97) in
  let s = p(s,6,121) in let s = p(s,7,46) in let s = p(s,8,112) in let s = p(s,9,114) in let s = p(s,10,101) in let s = p(s,11,102) in
  let s = p(s,12,115) in let s = p(s,13,46) in let s = p(s,14,115) in let s = p(s,15,104) in let s = p(s,16,111) in let s = p(s,17,119) in
  let s = p(s,18,68) in let s = p(s,19,97) in let s = p(s,20,116) in let s = p(s,21,97) in let s = p(s,22,83) in let s = p(s,23,117) in
  let s = p(s,24,109) in let s = p(s,25,109) in let s = p(s,26,97) in let s = p(s,27,114) in let s = p(s,28,121) in let s = p(s,29,32) in
  let s = p(s,30,61) in let s = p(s,31,32) in let s = p(s,32,49) in let s = p(s,33,10) in
  run_case(s, 7, 34, 0);

fn t8(s:ints) -> ints =
  let s = p(s,0,100) in let s = p(s,1,105) in let s = p(s,2,115) in let s = p(s,3,112) in let s = p(s,4,108) in let s = p(s,5,97) in
  let s = p(s,6,121) in let s = p(s,7,46) in let s = p(s,8,112) in let s = p(s,9,114) in let s = p(s,10,101) in let s = p(s,11,102) in
  let s = p(s,12,115) in let s = p(s,13,46) in let s = p(s,14,101) in let s = p(s,15,110) in let s = p(s,16,97) in let s = p(s,17,98) in
  let s = p(s,18,108) in let s = p(s,19,101) in let s = p(s,20,77) in let s = p(s,21,101) in let s = p(s,22,116) in let s = p(s,23,97) in
  let s = p(s,24,68) in let s = p(s,25,97) in let s = p(s,26,116) in let s = p(s,27,97) in let s = p(s,28,32) in let s = p(s,29,61) in
  let s = p(s,30,32) in let s = p(s,31,49) in let s = p(s,32,10) in
  run_case(s, 8, 33, 0);

fn t9(s:ints) -> ints =
  let s = p(s,0,100) in let s = p(s,1,105) in let s = p(s,2,115) in let s = p(s,3,112) in let s = p(s,4,108) in let s = p(s,5,97) in
  let s = p(s,6,121) in let s = p(s,7,46) in let s = p(s,8,112) in let s = p(s,9,114) in let s = p(s,10,101) in let s = p(s,11,102) in
  let s = p(s,12,115) in let s = p(s,13,46) in let s = p(s,14,97) in let s = p(s,15,117) in let s = p(s,16,116) in let s = p(s,17,111) in
  let s = p(s,18,79) in let s = p(s,19,112) in let s = p(s,20,101) in let s = p(s,21,110) in let s = p(s,22,83) in let s = p(s,23,101) in
  let s = p(s,24,97) in let s = p(s,25,114) in let s = p(s,26,99) in let s = p(s,27,104) in let s = p(s,28,65) in let s = p(s,29,115) in
  let s = p(s,30,115) in let s = p(s,31,105) in let s = p(s,32,115) in let s = p(s,33,116) in let s = p(s,34,97) in let s = p(s,35,110) in
  let s = p(s,36,116) in let s = p(s,37,32) in let s = p(s,38,61) in let s = p(s,39,32) in let s = p(s,40,49) in let s = p(s,41,10) in
  run_case(s, 9, 42, 0);

fn t10(s:ints) -> ints =
  let s = p(s,0,100) in let s = p(s,1,105) in let s = p(s,2,115) in let s = p(s,3,112) in let s = p(s,4,97) in let s = p(s,5,116) in
  let s = p(s,6,99) in let s = p(s,7,104) in let s = p(s,8,46) in let s = p(s,9,101) in let s = p(s,10,97) in let s = p(s,11,114) in
  let s = p(s,12,108) in let s = p(s,13,105) in let s = p(s,14,101) in let s = p(s,15,115) in let s = p(s,16,116) in let s = p(s,17,95) in
  let s = p(s,18,116) in let s = p(s,19,105) in let s = p(s,20,109) in let s = p(s,21,101) in let s = p(s,22,32) in let s = p(s,23,61) in
  let s = p(s,24,32) in let s = p(s,25,45) in let s = p(s,26,50) in let s = p(s,27,52) in let s = p(s,28,104) in let s = p(s,29,10) in
  run_case(s, 10, 30, 0);

fn t11(s:ints) -> ints =
  let s = p(s,0,100) in let s = p(s,1,105) in let s = p(s,2,115) in let s = p(s,3,112) in let s = p(s,4,97) in let s = p(s,5,116) in
  let s = p(s,6,99) in let s = p(s,7,104) in let s = p(s,8,46) in let s = p(s,9,108) in let s = p(s,10,97) in let s = p(s,11,116) in
  let s = p(s,12,101) in let s = p(s,13,115) in let s = p(s,14,116) in let s = p(s,15,95) in let s = p(s,16,116) in let s = p(s,17,105) in
  let s = p(s,18,109) in let s = p(s,19,101) in let s = p(s,20,32) in let s = p(s,21,61) in let s = p(s,22,32) in let s = p(s,23,110) in
  let s = p(s,24,111) in let s = p(s,25,119) in let s = p(s,26,10) in
  run_case(s, 11, 27, 0);

fn t12(s:ints) -> ints =
  let s = p(s,0,91) in let s = p(s,1,100) in let s = p(s,2,101) in let s = p(s,3,102) in let s = p(s,4,97) in let s = p(s,5,117) in
  let s = p(s,6,108) in let s = p(s,7,116) in let s = p(s,8,93) in let s = p(s,9,10) in let s = p(s,10,100) in let s = p(s,11,101) in
  let s = p(s,12,102) in let s = p(s,13,97) in let s = p(s,14,117) in let s = p(s,15,108) in let s = p(s,16,116) in let s = p(s,17,95) in
  let s = p(s,18,110) in let s = p(s,19,97) in let s = p(s,20,109) in let s = p(s,21,101) in let s = p(s,22,115) in let s = p(s,23,112) in
  let s = p(s,24,97) in let s = p(s,25,99) in let s = p(s,26,101) in let s = p(s,27,32) in let s = p(s,28,61) in let s = p(s,29,32) in
  let s = p(s,30,108) in let s = p(s,31,97) in let s = p(s,32,117) in let s = p(s,33,110) in let s = p(s,34,99) in let s = p(s,35,104) in
  let s = p(s,36,101) in let s = p(s,37,114) in let s = p(s,38,10) in
  run_case(s, 12, 39, 0);

fn t13(s:ints) -> ints =
  let s = p(s,0,91) in let s = p(s,1,115) in let s = p(s,2,101) in let s = p(s,3,97) in let s = p(s,4,114) in let s = p(s,5,99) in
  let s = p(s,6,104) in let s = p(s,7,93) in let s = p(s,8,10) in let s = p(s,9,100) in let s = p(s,10,105) in let s = p(s,11,115) in
  let s = p(s,12,112) in let s = p(s,13,108) in let s = p(s,14,97) in let s = p(s,15,121) in let s = p(s,16,46) in let s = p(s,17,112) in
  let s = p(s,18,97) in let s = p(s,19,103) in let s = p(s,20,101) in let s = p(s,21,46) in let s = p(s,22,115) in let s = p(s,23,101) in
  let s = p(s,24,97) in let s = p(s,25,114) in let s = p(s,26,99) in let s = p(s,27,104) in let s = p(s,28,46) in let s = p(s,29,109) in
  let s = p(s,30,111) in let s = p(s,31,100) in let s = p(s,32,101) in let s = p(s,33,32) in let s = p(s,34,61) in let s = p(s,35,32) in
  let s = p(s,36,118) in let s = p(s,37,101) in let s = p(s,38,114) in let s = p(s,39,98) in let s = p(s,40,111) in let s = p(s,41,115) in
  let s = p(s,42,101) in let s = p(s,43,10) in
  run_case(s, 13, 44, 0);

fn t14(s:ints) -> ints =
  let s = p(s,0,91) in let s = p(s,1,101) in let s = p(s,2,118) in let s = p(s,3,101) in let s = p(s,4,110) in let s = p(s,5,116) in
  let s = p(s,6,115) in let s = p(s,7,93) in let s = p(s,8,10) in let s = p(s,9,100) in let s = p(s,10,105) in let s = p(s,11,115) in
  let s = p(s,12,112) in let s = p(s,13,108) in let s = p(s,14,97) in let s = p(s,15,121) in let s = p(s,16,46) in let s = p(s,17,101) in
  let s = p(s,18,118) in let s = p(s,19,101) in let s = p(s,20,110) in let s = p(s,21,116) in let s = p(s,22,115) in let s = p(s,23,46) in
  let s = p(s,24,109) in let s = p(s,25,97) in let s = p(s,26,120) in let s = p(s,27,76) in let s = p(s,28,105) in let s = p(s,29,110) in
  let s = p(s,30,101) in let s = p(s,31,115) in let s = p(s,32,32) in let s = p(s,33,61) in let s = p(s,34,32) in let s = p(s,35,53) in
  let s = p(s,36,48) in let s = p(s,37,10) in let s = p(s,38,100) in let s = p(s,39,105) in let s = p(s,40,115) in let s = p(s,41,112) in
  let s = p(s,42,108) in let s = p(s,43,97) in let s = p(s,44,121) in let s = p(s,45,46) in let s = p(s,46,101) in let s = p(s,47,118) in
  let s = p(s,48,101) in let s = p(s,49,110) in let s = p(s,50,116) in let s = p(s,51,115) in let s = p(s,52,46) in let s = p(s,53,119) in
  let s = p(s,54,114) in let s = p(s,55,97) in let s = p(s,56,112) in let s = p(s,57,32) in let s = p(s,58,61) in let s = p(s,59,32) in
  let s = p(s,60,48) in let s = p(s,61,10) in
  run_case(s, 14, 62, 0);

fn t15(s:ints) -> ints =
  let s = p(s,0,91) in let s = p(s,1,100) in let s = p(s,2,105) in let s = p(s,3,115) in let s = p(s,4,112) in let s = p(s,5,97) in
  let s = p(s,6,116) in let s = p(s,7,99) in let s = p(s,8,104) in let s = p(s,9,93) in let s = p(s,10,10) in let s = p(s,11,100) in
  let s = p(s,12,105) in let s = p(s,13,115) in let s = p(s,14,112) in let s = p(s,15,97) in let s = p(s,16,116) in let s = p(s,17,99) in
  let s = p(s,18,104) in let s = p(s,19,46) in let s = p(s,20,101) in let s = p(s,21,97) in let s = p(s,22,114) in let s = p(s,23,108) in
  let s = p(s,24,105) in let s = p(s,25,101) in let s = p(s,26,115) in let s = p(s,27,116) in let s = p(s,28,95) in let s = p(s,29,116) in
  let s = p(s,30,105) in let s = p(s,31,109) in let s = p(s,32,101) in let s = p(s,33,32) in let s = p(s,34,61) in let s = p(s,35,32) in
  let s = p(s,36,45) in let s = p(s,37,49) in let s = p(s,38,104) in let s = p(s,39,10) in let s = p(s,40,100) in let s = p(s,41,105) in
  let s = p(s,42,115) in let s = p(s,43,112) in let s = p(s,44,97) in let s = p(s,45,116) in let s = p(s,46,99) in let s = p(s,47,104) in
  let s = p(s,48,46) in let s = p(s,49,108) in let s = p(s,50,97) in let s = p(s,51,116) in let s = p(s,52,101) in let s = p(s,53,115) in
  let s = p(s,54,116) in let s = p(s,55,95) in let s = p(s,56,116) in let s = p(s,57,105) in let s = p(s,58,109) in let s = p(s,59,101) in
  let s = p(s,60,32) in let s = p(s,61,61) in let s = p(s,62,32) in let s = p(s,63,110) in let s = p(s,64,111) in let s = p(s,65,119) in
  let s = p(s,66,10) in
  run_case(s, 15, 67, 0);

fn t16(s:ints) -> ints =
  let s = p(s,0,35) in let s = p(s,1,32) in let s = p(s,2,117) in let s = p(s,3,105) in let s = p(s,4,45) in let s = p(s,5,112) in
  let s = p(s,6,114) in let s = p(s,7,101) in let s = p(s,8,102) in let s = p(s,9,115) in let s = p(s,10,46) in let s = p(s,11,99) in
  let s = p(s,12,111) in let s = p(s,13,110) in let s = p(s,14,102) in let s = p(s,15,10) in let s = p(s,16,100) in let s = p(s,17,101) in
  let s = p(s,18,102) in let s = p(s,19,97) in let s = p(s,20,117) in let s = p(s,21,108) in let s = p(s,22,116) in let s = p(s,23,95) in
  let s = p(s,24,110) in let s = p(s,25,97) in let s = p(s,26,109) in let s = p(s,27,101) in let s = p(s,28,115) in let s = p(s,29,112) in
  let s = p(s,30,97) in let s = p(s,31,99) in let s = p(s,32,101) in let s = p(s,33,32) in let s = p(s,34,61) in let s = p(s,35,32) in
  let s = p(s,36,115) in let s = p(s,37,101) in let s = p(s,38,97) in let s = p(s,39,114) in let s = p(s,40,99) in let s = p(s,41,104) in
  let s = p(s,42,10) in
  run_case(s, 16, 43, 0);

fn t17(s:ints) -> ints =
  let s = p(s,0,59) in let s = p(s,1,32) in let s = p(s,2,115) in let s = p(s,3,101) in let s = p(s,4,109) in let s = p(s,5,105) in
  let s = p(s,6,99) in let s = p(s,7,111) in let s = p(s,8,108) in let s = p(s,9,111) in let s = p(s,10,110) in let s = p(s,11,32) in
  let s = p(s,12,99) in let s = p(s,13,111) in let s = p(s,14,109) in let s = p(s,15,109) in let s = p(s,16,101) in let s = p(s,17,110) in
  let s = p(s,18,116) in let s = p(s,19,10) in let s = p(s,20,100) in let s = p(s,21,105) in let s = p(s,22,115) in let s = p(s,23,112) in
  let s = p(s,24,108) in let s = p(s,25,97) in let s = p(s,26,121) in let s = p(s,27,46) in let s = p(s,28,101) in let s = p(s,29,118) in
  let s = p(s,30,101) in let s = p(s,31,110) in let s = p(s,32,116) in let s = p(s,33,115) in let s = p(s,34,46) in let s = p(s,35,116) in
  let s = p(s,36,121) in let s = p(s,37,112) in let s = p(s,38,101) in let s = p(s,39,32) in let s = p(s,40,61) in let s = p(s,41,32) in
  let s = p(s,42,116) in let s = p(s,43,97) in let s = p(s,44,98) in let s = p(s,45,108) in let s = p(s,46,101) in let s = p(s,47,10) in
  run_case(s, 17, 48, 0);

fn t18(s:ints) -> ints =
  let s = p(s,0,10) in let s = p(s,1,35) in let s = p(s,2,32) in let s = p(s,3,99) in let s = p(s,4,49) in let s = p(s,5,10) in
  let s = p(s,6,59) in let s = p(s,7,32) in let s = p(s,8,99) in let s = p(s,9,50) in let s = p(s,10,10) in let s = p(s,11,91) in
  let s = p(s,12,117) in let s = p(s,13,105) in let s = p(s,14,93) in let s = p(s,15,10) in let s = p(s,16,100) in let s = p(s,17,105) in
  let s = p(s,18,115) in let s = p(s,19,112) in let s = p(s,20,108) in let s = p(s,21,97) in let s = p(s,22,121) in let s = p(s,23,46) in
  let s = p(s,24,101) in let s = p(s,25,118) in let s = p(s,26,101) in let s = p(s,27,110) in let s = p(s,28,116) in let s = p(s,29,115) in
  let s = p(s,30,46) in let s = p(s,31,114) in let s = p(s,32,111) in let s = p(s,33,119) in let s = p(s,34,78) in let s = p(s,35,117) in
  let s = p(s,36,109) in let s = p(s,37,98) in let s = p(s,38,101) in let s = p(s,39,114) in let s = p(s,40,115) in let s = p(s,41,32) in
  let s = p(s,42,61) in let s = p(s,43,32) in let s = p(s,44,48) in let s = p(s,45,10) in
  run_case(s, 18, 46, 0);

fn t19(s:ints) -> ints =
  let s = p(s,0,91) in let s = p(s,1,100) in let s = p(s,2,101) in let s = p(s,3,102) in let s = p(s,4,97) in let s = p(s,5,117) in
  let s = p(s,6,108) in let s = p(s,7,116) in let s = p(s,8,93) in let s = p(s,9,13) in let s = p(s,10,10) in let s = p(s,11,100) in
  let s = p(s,12,101) in let s = p(s,13,102) in let s = p(s,14,97) in let s = p(s,15,117) in let s = p(s,16,108) in let s = p(s,17,116) in
  let s = p(s,18,95) in let s = p(s,19,110) in let s = p(s,20,97) in let s = p(s,21,109) in let s = p(s,22,101) in let s = p(s,23,115) in
  let s = p(s,24,112) in let s = p(s,25,97) in let s = p(s,26,99) in let s = p(s,27,101) in let s = p(s,28,32) in let s = p(s,29,61) in
  let s = p(s,30,32) in let s = p(s,31,115) in let s = p(s,32,101) in let s = p(s,33,97) in let s = p(s,34,114) in let s = p(s,35,99) in
  let s = p(s,36,104) in let s = p(s,37,13) in let s = p(s,38,10) in let s = p(s,39,100) in let s = p(s,40,105) in let s = p(s,41,115) in
  let s = p(s,42,112) in let s = p(s,43,108) in let s = p(s,44,97) in let s = p(s,45,121) in let s = p(s,46,46) in let s = p(s,47,101) in
  let s = p(s,48,118) in let s = p(s,49,101) in let s = p(s,50,110) in let s = p(s,51,116) in let s = p(s,52,115) in let s = p(s,53,46) in
  let s = p(s,54,119) in let s = p(s,55,114) in let s = p(s,56,97) in let s = p(s,57,112) in let s = p(s,58,32) in let s = p(s,59,61) in
  let s = p(s,60,32) in let s = p(s,61,49) in let s = p(s,62,13) in let s = p(s,63,10) in
  run_case(s, 19, 64, 0);

fn t20(s:ints) -> ints =
  let s = p(s,0,100) in let s = p(s,1,105) in let s = p(s,2,115) in let s = p(s,3,112) in let s = p(s,4,97) in let s = p(s,5,116) in
  let s = p(s,6,99) in let s = p(s,7,104) in let s = p(s,8,46) in let s = p(s,9,101) in let s = p(s,10,97) in let s = p(s,11,114) in
  let s = p(s,12,108) in let s = p(s,13,105) in let s = p(s,14,101) in let s = p(s,15,115) in let s = p(s,16,116) in let s = p(s,17,95) in
  let s = p(s,18,116) in let s = p(s,19,105) in let s = p(s,20,109) in let s = p(s,21,101) in let s = p(s,22,32) in let s = p(s,23,61) in
  let s = p(s,24,32) in let s = p(s,25,45) in let s = p(s,26,55) in let s = p(s,27,100) in let s = p(s,28,13) in let s = p(s,29,10) in
  let s = p(s,30,100) in let s = p(s,31,105) in let s = p(s,32,115) in let s = p(s,33,112) in let s = p(s,34,97) in let s = p(s,35,116) in
  let s = p(s,36,99) in let s = p(s,37,104) in let s = p(s,38,46) in let s = p(s,39,108) in let s = p(s,40,97) in let s = p(s,41,116) in
  let s = p(s,42,101) in let s = p(s,43,115) in let s = p(s,44,116) in let s = p(s,45,95) in let s = p(s,46,116) in let s = p(s,47,105) in
  let s = p(s,48,109) in let s = p(s,49,101) in let s = p(s,50,32) in let s = p(s,51,61) in let s = p(s,52,32) in let s = p(s,53,110) in
  let s = p(s,54,111) in let s = p(s,55,119) in let s = p(s,56,13) in let s = p(s,57,10) in
  run_case(s, 20, 58, 0);

fn t21(s:ints) -> ints =
  let s = p(s,0,100) in let s = p(s,1,101) in let s = p(s,2,102) in let s = p(s,3,97) in let s = p(s,4,117) in let s = p(s,5,108) in
  let s = p(s,6,116) in let s = p(s,7,95) in let s = p(s,8,110) in let s = p(s,9,97) in let s = p(s,10,109) in let s = p(s,11,101) in
  let s = p(s,12,115) in let s = p(s,13,112) in let s = p(s,14,97) in let s = p(s,15,99) in let s = p(s,16,101) in let s = p(s,17,32) in
  let s = p(s,18,61) in let s = p(s,19,32) in let s = p(s,20,115) in let s = p(s,21,101) in let s = p(s,22,97) in let s = p(s,23,114) in
  let s = p(s,24,99) in let s = p(s,25,104) in let s = p(s,26,10) in let s = p(s,27,100) in let s = p(s,28,105) in let s = p(s,29,115) in
  let s = p(s,30,112) in let s = p(s,31,108) in let s = p(s,32,97) in let s = p(s,33,121) in let s = p(s,34,46) in let s = p(s,35,112) in
  let s = p(s,36,97) in let s = p(s,37,103) in let s = p(s,38,101) in let s = p(s,39,46) in let s = p(s,40,115) in let s = p(s,41,101) in
  let s = p(s,42,97) in let s = p(s,43,114) in let s = p(s,44,99) in let s = p(s,45,104) in let s = p(s,46,46) in let s = p(s,47,109) in
  let s = p(s,48,111) in let s = p(s,49,100) in let s = p(s,50,101) in let s = p(s,51,32) in let s = p(s,52,61) in let s = p(s,53,32) in
  let s = p(s,54,102) in let s = p(s,55,97) in let s = p(s,56,115) in let s = p(s,57,116) in let s = p(s,58,10) in let s = p(s,59,100) in
  let s = p(s,60,105) in let s = p(s,61,115) in let s = p(s,62,112) in let s = p(s,63,108) in let s = p(s,64,97) in let s = p(s,65,121) in
  let s = p(s,66,46) in let s = p(s,67,101) in let s = p(s,68,118) in let s = p(s,69,101) in let s = p(s,70,110) in let s = p(s,71,116) in
  let s = p(s,72,115) in let s = p(s,73,46) in let s = p(s,74,116) in let s = p(s,75,121) in let s = p(s,76,112) in let s = p(s,77,101) in
  let s = p(s,78,32) in let s = p(s,79,61) in let s = p(s,80,32) in let s = p(s,81,108) in let s = p(s,82,105) in let s = p(s,83,115) in
  let s = p(s,84,116) in let s = p(s,85,10) in let s = p(s,86,100) in let s = p(s,87,105) in let s = p(s,88,115) in let s = p(s,89,112) in
  let s = p(s,90,108) in let s = p(s,91,97) in let s = p(s,92,121) in let s = p(s,93,46) in let s = p(s,94,101) in let s = p(s,95,118) in
  let s = p(s,96,101) in let s = p(s,97,110) in let s = p(s,98,116) in let s = p(s,99,115) in let s = p(s,100,46) in let s = p(s,101,109) in
  let s = p(s,102,97) in let s = p(s,103,120) in let s = p(s,104,76) in let s = p(s,105,105) in let s = p(s,106,110) in let s = p(s,107,101) in
  let s = p(s,108,115) in let s = p(s,109,32) in let s = p(s,110,61) in let s = p(s,111,32) in let s = p(s,112,49) in let s = p(s,113,48) in
  let s = p(s,114,10) in let s = p(s,115,100) in let s = p(s,116,105) in let s = p(s,117,115) in let s = p(s,118,112) in let s = p(s,119,108) in
  let s = p(s,120,97) in let s = p(s,121,121) in let s = p(s,122,46) in let s = p(s,123,101) in let s = p(s,124,118) in let s = p(s,125,101) in
  let s = p(s,126,110) in let s = p(s,127,116) in let s = p(s,128,115) in let s = p(s,129,46) in let s = p(s,130,119) in let s = p(s,131,114) in
  let s = p(s,132,97) in let s = p(s,133,112) in let s = p(s,134,32) in let s = p(s,135,61) in let s = p(s,136,32) in let s = p(s,137,49) in
  let s = p(s,138,10) in
  run_case(s, 21, 139, 0);

fn t22(s:ints) -> ints =
  let s = p(s,0,100) in let s = p(s,1,105) in let s = p(s,2,115) in let s = p(s,3,112) in let s = p(s,4,108) in let s = p(s,5,97) in
  let s = p(s,6,121) in let s = p(s,7,46) in let s = p(s,8,101) in let s = p(s,9,118) in let s = p(s,10,101) in let s = p(s,11,110) in
  let s = p(s,12,116) in let s = p(s,13,115) in let s = p(s,14,46) in let s = p(s,15,114) in let s = p(s,16,111) in let s = p(s,17,119) in
  let s = p(s,18,78) in let s = p(s,19,117) in let s = p(s,20,109) in let s = p(s,21,98) in let s = p(s,22,101) in let s = p(s,23,114) in
  let s = p(s,24,115) in let s = p(s,25,32) in let s = p(s,26,61) in let s = p(s,27,32) in let s = p(s,28,49) in let s = p(s,29,10) in
  let s = p(s,30,100) in let s = p(s,31,105) in let s = p(s,32,115) in let s = p(s,33,112) in let s = p(s,34,108) in let s = p(s,35,97) in
  let s = p(s,36,121) in let s = p(s,37,46) in let s = p(s,38,112) in let s = p(s,39,114) in let s = p(s,40,101) in let s = p(s,41,102) in
  let s = p(s,42,115) in let s = p(s,43,46) in let s = p(s,44,115) in let s = p(s,45,104) in let s = p(s,46,111) in let s = p(s,47,119) in
  let s = p(s,48,68) in let s = p(s,49,97) in let s = p(s,50,116) in let s = p(s,51,97) in let s = p(s,52,83) in let s = p(s,53,117) in
  let s = p(s,54,109) in let s = p(s,55,109) in let s = p(s,56,97) in let s = p(s,57,114) in let s = p(s,58,121) in let s = p(s,59,32) in
  let s = p(s,60,61) in let s = p(s,61,32) in let s = p(s,62,48) in let s = p(s,63,10) in let s = p(s,64,100) in let s = p(s,65,105) in
  let s = p(s,66,115) in let s = p(s,67,112) in let s = p(s,68,108) in let s = p(s,69,97) in let s = p(s,70,121) in let s = p(s,71,46) in
  let s = p(s,72,112) in let s = p(s,73,114) in let s = p(s,74,101) in let s = p(s,75,102) in let s = p(s,76,115) in let s = p(s,77,46) in
  let s = p(s,78,101) in let s = p(s,79,110) in let s = p(s,80,97) in let s = p(s,81,98) in let s = p(s,82,108) in let s = p(s,83,101) in
  let s = p(s,84,77) in let s = p(s,85,101) in let s = p(s,86,116) in let s = p(s,87,97) in let s = p(s,88,68) in let s = p(s,89,97) in
  let s = p(s,90,116) in let s = p(s,91,97) in let s = p(s,92,32) in let s = p(s,93,61) in let s = p(s,94,32) in let s = p(s,95,49) in
  let s = p(s,96,10) in let s = p(s,97,100) in let s = p(s,98,105) in let s = p(s,99,115) in let s = p(s,100,112) in let s = p(s,101,97) in
  let s = p(s,102,116) in let s = p(s,103,99) in let s = p(s,104,104) in let s = p(s,105,46) in let s = p(s,106,101) in let s = p(s,107,97) in
  let s = p(s,108,114) in let s = p(s,109,108) in let s = p(s,110,105) in let s = p(s,111,101) in let s = p(s,112,115) in let s = p(s,113,116) in
  let s = p(s,114,95) in let s = p(s,115,116) in let s = p(s,116,105) in let s = p(s,117,109) in let s = p(s,118,101) in let s = p(s,119,32) in
  let s = p(s,120,61) in let s = p(s,121,32) in let s = p(s,122,45) in let s = p(s,123,49) in let s = p(s,124,104) in let s = p(s,125,10) in
  let s = p(s,126,100) in let s = p(s,127,105) in let s = p(s,128,115) in let s = p(s,129,112) in let s = p(s,130,97) in let s = p(s,131,116) in
  let s = p(s,132,99) in let s = p(s,133,104) in let s = p(s,134,46) in let s = p(s,135,108) in let s = p(s,136,97) in let s = p(s,137,116) in
  let s = p(s,138,101) in let s = p(s,139,115) in let s = p(s,140,116) in let s = p(s,141,95) in let s = p(s,142,116) in let s = p(s,143,105) in
  let s = p(s,144,109) in let s = p(s,145,101) in let s = p(s,146,32) in let s = p(s,147,61) in let s = p(s,148,32) in let s = p(s,149,110) in
  let s = p(s,150,111) in let s = p(s,151,119) in let s = p(s,152,10) in
  run_case(s, 22, 153, 0);

fn t23(s:ints) -> ints =
  let s = p(s,0,100) in let s = p(s,1,101) in let s = p(s,2,102) in let s = p(s,3,97) in let s = p(s,4,117) in let s = p(s,5,108) in
  let s = p(s,6,116) in let s = p(s,7,95) in let s = p(s,8,110) in let s = p(s,9,97) in let s = p(s,10,109) in let s = p(s,11,101) in
  let s = p(s,12,115) in let s = p(s,13,112) in let s = p(s,14,97) in let s = p(s,15,99) in let s = p(s,16,101) in let s = p(s,17,32) in
  let s = p(s,18,32) in let s = p(s,19,32) in let s = p(s,20,61) in let s = p(s,21,32) in let s = p(s,22,115) in let s = p(s,23,101) in
  let s = p(s,24,97) in let s = p(s,25,114) in let s = p(s,26,99) in let s = p(s,27,104) in
  run_case(s, 23, 28, 0);

fn t24(s:ints) -> ints =
  let s = p(s,0,117) in let s = p(s,1,110) in let s = p(s,2,107) in let s = p(s,3,110) in let s = p(s,4,111) in let s = p(s,5,119) in
  let s = p(s,6,110) in let s = p(s,7,75) in let s = p(s,8,101) in let s = p(s,9,121) in let s = p(s,10,32) in let s = p(s,11,61) in
  let s = p(s,12,32) in let s = p(s,13,49) in let s = p(s,14,10) in
  run_case(s, 24, 15, 5);

fn t25(s:ints) -> ints =
  let s = p(s,0,100) in let s = p(s,1,105) in let s = p(s,2,115) in let s = p(s,3,112) in let s = p(s,4,108) in let s = p(s,5,97) in
  let s = p(s,6,121) in let s = p(s,7,46) in let s = p(s,8,117) in let s = p(s,9,110) in let s = p(s,10,107) in let s = p(s,11,110) in
  let s = p(s,12,111) in let s = p(s,13,119) in let s = p(s,14,110) in let s = p(s,15,32) in let s = p(s,16,61) in let s = p(s,17,32) in
  let s = p(s,18,49) in let s = p(s,19,10) in
  run_case(s, 25, 20, 5);

fn t26(s:ints) -> ints =
  let s = p(s,0,68) in let s = p(s,1,69) in let s = p(s,2,70) in let s = p(s,3,65) in let s = p(s,4,85) in let s = p(s,5,76) in
  let s = p(s,6,84) in let s = p(s,7,95) in let s = p(s,8,78) in let s = p(s,9,65) in let s = p(s,10,77) in let s = p(s,11,69) in
  let s = p(s,12,83) in let s = p(s,13,80) in let s = p(s,14,65) in let s = p(s,15,67) in let s = p(s,16,69) in let s = p(s,17,32) in
  let s = p(s,18,61) in let s = p(s,19,32) in let s = p(s,20,120) in let s = p(s,21,10) in
  run_case(s, 26, 22, 5);

fn t27(s:ints) -> ints =
  let s = p(s,0,100) in let s = p(s,1,105) in let s = p(s,2,115) in let s = p(s,3,112) in let s = p(s,4,97) in let s = p(s,5,116) in
  let s = p(s,6,99) in let s = p(s,7,104) in let s = p(s,8,46) in let s = p(s,9,109) in let s = p(s,10,97) in let s = p(s,11,120) in
  let s = p(s,12,95) in let s = p(s,13,116) in let s = p(s,14,105) in let s = p(s,15,109) in let s = p(s,16,101) in let s = p(s,17,32) in
  let s = p(s,18,61) in let s = p(s,19,32) in let s = p(s,20,49) in let s = p(s,21,48) in let s = p(s,22,10) in
  run_case(s, 27, 23, 5);

fn t28(s:ints) -> ints =
  let s = p(s,0,100) in let s = p(s,1,105) in let s = p(s,2,115) in let s = p(s,3,112) in let s = p(s,4,108) in let s = p(s,5,97) in
  let s = p(s,6,121) in let s = p(s,7,46) in let s = p(s,8,101) in let s = p(s,9,118) in let s = p(s,10,101) in let s = p(s,11,110) in
  let s = p(s,12,116) in let s = p(s,13,115) in let s = p(s,14,46) in let s = p(s,15,102) in let s = p(s,16,111) in let s = p(s,17,111) in
  let s = p(s,18,32) in let s = p(s,19,61) in let s = p(s,20,32) in let s = p(s,21,49) in let s = p(s,22,10) in
  run_case(s, 28, 23, 5);

fn t29(s:ints) -> ints =
  let s = p(s,0,100) in let s = p(s,1,101) in let s = p(s,2,102) in let s = p(s,3,97) in let s = p(s,4,117) in let s = p(s,5,108) in
  let s = p(s,6,116) in let s = p(s,7,95) in let s = p(s,8,110) in let s = p(s,9,97) in let s = p(s,10,109) in let s = p(s,11,101) in
  let s = p(s,12,115) in let s = p(s,13,112) in let s = p(s,14,97) in let s = p(s,15,99) in let s = p(s,16,101) in let s = p(s,17,32) in
  let s = p(s,18,61) in let s = p(s,19,32) in let s = p(s,20,97) in let s = p(s,21,10) in let s = p(s,22,100) in let s = p(s,23,101) in
  let s = p(s,24,102) in let s = p(s,25,97) in let s = p(s,26,117) in let s = p(s,27,108) in let s = p(s,28,116) in let s = p(s,29,95) in
  let s = p(s,30,110) in let s = p(s,31,97) in let s = p(s,32,109) in let s = p(s,33,101) in let s = p(s,34,115) in let s = p(s,35,112) in
  let s = p(s,36,97) in let s = p(s,37,99) in let s = p(s,38,101) in let s = p(s,39,32) in let s = p(s,40,61) in let s = p(s,41,32) in
  let s = p(s,42,98) in let s = p(s,43,10) in
  run_case(s, 29, 44, 6);

fn t30(s:ints) -> ints =
  let s = p(s,0,100) in let s = p(s,1,105) in let s = p(s,2,115) in let s = p(s,3,112) in let s = p(s,4,108) in let s = p(s,5,97) in
  let s = p(s,6,121) in let s = p(s,7,46) in let s = p(s,8,101) in let s = p(s,9,118) in let s = p(s,10,101) in let s = p(s,11,110) in
  let s = p(s,12,116) in let s = p(s,13,115) in let s = p(s,14,46) in let s = p(s,15,119) in let s = p(s,16,114) in let s = p(s,17,97) in
  let s = p(s,18,112) in let s = p(s,19,32) in let s = p(s,20,61) in let s = p(s,21,32) in let s = p(s,22,48) in let s = p(s,23,13) in
  let s = p(s,24,10) in let s = p(s,25,100) in let s = p(s,26,105) in let s = p(s,27,115) in let s = p(s,28,112) in let s = p(s,29,108) in
  let s = p(s,30,97) in let s = p(s,31,121) in let s = p(s,32,46) in let s = p(s,33,101) in let s = p(s,34,118) in let s = p(s,35,101) in
  let s = p(s,36,110) in let s = p(s,37,116) in let s = p(s,38,115) in let s = p(s,39,46) in let s = p(s,40,116) in let s = p(s,41,121) in
  let s = p(s,42,112) in let s = p(s,43,101) in let s = p(s,44,32) in let s = p(s,45,61) in let s = p(s,46,32) in let s = p(s,47,108) in
  let s = p(s,48,105) in let s = p(s,49,115) in let s = p(s,50,116) in let s = p(s,51,13) in let s = p(s,52,10) in let s = p(s,53,100) in
  let s = p(s,54,105) in let s = p(s,55,115) in let s = p(s,56,112) in let s = p(s,57,108) in let s = p(s,58,97) in let s = p(s,59,121) in
  let s = p(s,60,46) in let s = p(s,61,101) in let s = p(s,62,118) in let s = p(s,63,101) in let s = p(s,64,110) in let s = p(s,65,116) in
  let s = p(s,66,115) in let s = p(s,67,46) in let s = p(s,68,119) in let s = p(s,69,114) in let s = p(s,70,97) in let s = p(s,71,112) in
  let s = p(s,72,32) in let s = p(s,73,61) in let s = p(s,74,32) in let s = p(s,75,49) in let s = p(s,76,13) in let s = p(s,77,10) in
  run_case(s, 30, 78, 6);

fn t31(s:ints) -> ints =
  let s = p(s,0,100) in let s = p(s,1,105) in let s = p(s,2,115) in let s = p(s,3,112) in let s = p(s,4,97) in let s = p(s,5,116) in
  let s = p(s,6,99) in let s = p(s,7,104) in let s = p(s,8,46) in let s = p(s,9,108) in let s = p(s,10,97) in let s = p(s,11,116) in
  let s = p(s,12,101) in let s = p(s,13,115) in let s = p(s,14,116) in let s = p(s,15,95) in let s = p(s,16,116) in let s = p(s,17,105) in
  let s = p(s,18,109) in let s = p(s,19,101) in let s = p(s,20,32) in let s = p(s,21,61) in let s = p(s,22,32) in let s = p(s,23,110) in
  let s = p(s,24,111) in let s = p(s,25,119) in let s = p(s,26,10) in let s = p(s,27,100) in let s = p(s,28,105) in let s = p(s,29,115) in
  let s = p(s,30,112) in let s = p(s,31,97) in let s = p(s,32,116) in let s = p(s,33,99) in let s = p(s,34,104) in let s = p(s,35,46) in
  let s = p(s,36,108) in let s = p(s,37,97) in let s = p(s,38,116) in let s = p(s,39,101) in let s = p(s,40,115) in let s = p(s,41,116) in
  let s = p(s,42,95) in let s = p(s,43,116) in let s = p(s,44,105) in let s = p(s,45,109) in let s = p(s,46,101) in let s = p(s,47,32) in
  let s = p(s,48,61) in let s = p(s,49,32) in let s = p(s,50,45) in let s = p(s,51,49) in let s = p(s,52,109) in let s = p(s,53,10) in
  run_case(s, 31, 54, 6);

fn t32(s:ints) -> ints =
  let s = p(s,0,9) in let s = p(s,1,100) in let s = p(s,2,101) in let s = p(s,3,102) in let s = p(s,4,97) in let s = p(s,5,117) in
  let s = p(s,6,108) in let s = p(s,7,116) in let s = p(s,8,95) in let s = p(s,9,110) in let s = p(s,10,97) in let s = p(s,11,109) in
  let s = p(s,12,101) in let s = p(s,13,115) in let s = p(s,14,112) in let s = p(s,15,97) in let s = p(s,16,99) in let s = p(s,17,101) in
  let s = p(s,18,32) in let s = p(s,19,61) in let s = p(s,20,32) in let s = p(s,21,115) in let s = p(s,22,101) in let s = p(s,23,97) in
  let s = p(s,24,114) in let s = p(s,25,99) in let s = p(s,26,104) in let s = p(s,27,10) in
  run_case(s, 32, 28, 2);

fn t33(s:ints) -> ints =
  let s = p(s,0,100) in let s = p(s,1,105) in let s = p(s,2,115) in let s = p(s,3,112) in let s = p(s,4,108) in let s = p(s,5,97) in
  let s = p(s,6,121) in let s = p(s,7,46) in let s = p(s,8,101) in let s = p(s,9,118) in let s = p(s,10,101) in let s = p(s,11,110) in
  let s = p(s,12,116) in let s = p(s,13,115) in let s = p(s,14,46) in let s = p(s,15,119) in let s = p(s,16,114) in let s = p(s,17,97) in
  let s = p(s,18,112) in let s = p(s,19,32) in let s = p(s,20,61) in let s = p(s,21,9) in let s = p(s,22,49) in let s = p(s,23,10) in
  run_case(s, 33, 24, 2);

fn t34(s:ints) -> ints =
  let s = p(s,0,100) in let s = p(s,1,105) in let s = p(s,2,115) in let s = p(s,3,112) in let s = p(s,4,108) in let s = p(s,5,97) in
  let s = p(s,6,121) in let s = p(s,7,46) in let s = p(s,8,101) in let s = p(s,9,118) in let s = p(s,10,101) in let s = p(s,11,110) in
  let s = p(s,12,116) in let s = p(s,13,115) in let s = p(s,14,46) in let s = p(s,15,119) in let s = p(s,16,114) in let s = p(s,17,97) in
  let s = p(s,18,112) in let s = p(s,19,32) in let s = p(s,20,61) in let s = p(s,21,32) in let s = p(s,22,49) in let s = p(s,23,1) in
  let s = p(s,24,10) in
  run_case(s, 34, 25, 1);

fn t35(s:ints) -> ints =
  let s = p(s,0,100) in let s = p(s,1,101) in let s = p(s,2,102) in let s = p(s,3,97) in let s = p(s,4,117) in let s = p(s,5,108) in
  let s = p(s,6,116) in let s = p(s,7,95) in let s = p(s,8,110) in let s = p(s,9,97) in let s = p(s,10,109) in let s = p(s,11,101) in
  let s = p(s,12,115) in let s = p(s,13,112) in let s = p(s,14,97) in let s = p(s,15,99) in let s = p(s,16,101) in let s = p(s,17,32) in
  let s = p(s,18,61) in let s = p(s,19,32) in let s = p(s,20,7) in let s = p(s,21,97) in let s = p(s,22,10) in
  run_case(s, 35, 23, 1);

fn t36(s:ints) -> ints =
  let s = p(s,0,100) in let s = p(s,1,105) in let s = p(s,2,115) in let s = p(s,3,112) in let s = p(s,4,97) in let s = p(s,5,116) in
  let s = p(s,6,99) in let s = p(s,7,104) in let s = p(s,8,46) in let s = p(s,9,108) in let s = p(s,10,97) in let s = p(s,11,116) in
  let s = p(s,12,101) in let s = p(s,13,115) in let s = p(s,14,116) in let s = p(s,15,95) in let s = p(s,16,116) in let s = p(s,17,105) in
  let s = p(s,18,109) in let s = p(s,19,101) in let s = p(s,20,32) in let s = p(s,21,61) in let s = p(s,22,32) in let s = p(s,23,27) in
  let s = p(s,24,110) in let s = p(s,25,10) in
  run_case(s, 36, 26, 1);

fn t37(s:ints) -> ints =
  let s = p(s,0,100) in let s = p(s,1,105) in let s = p(s,2,115) in let s = p(s,3,112) in let s = p(s,4,108) in let s = p(s,5,97) in
  let s = p(s,6,121) in let s = p(s,7,46) in let s = p(s,8,101) in let s = p(s,9,118) in let s = p(s,10,101) in let s = p(s,11,110) in
  let s = p(s,12,116) in let s = p(s,13,115) in let s = p(s,14,46) in let s = p(s,15,116) in let s = p(s,16,121) in let s = p(s,17,112) in
  let s = p(s,18,101) in let s = p(s,19,32) in let s = p(s,20,61) in let s = p(s,21,32) in let s = p(s,22,108) in let s = p(s,23,105) in
  let s = p(s,24,115) in let s = p(s,25,116) in let s = p(s,26,127) in let s = p(s,27,10) in
  run_case(s, 37, 28, 1);

fn t38(s:ints) -> ints =
  let s = p(s,0,100) in let s = p(s,1,105) in let s = p(s,2,115) in let s = p(s,3,112) in let s = p(s,4,108) in let s = p(s,5,97) in
  let s = p(s,6,121) in let s = p(s,7,46) in let s = p(s,8,101) in let s = p(s,9,118) in let s = p(s,10,101) in let s = p(s,11,110) in
  let s = p(s,12,116) in let s = p(s,13,115) in let s = p(s,14,46) in let s = p(s,15,119) in let s = p(s,16,114) in let s = p(s,17,97) in
  let s = p(s,18,112) in let s = p(s,19,32) in let s = p(s,20,61) in let s = p(s,21,32) in let s = p(s,22,48) in let s = p(s,23,13) in
  let s = p(s,24,100) in let s = p(s,25,105) in let s = p(s,26,115) in let s = p(s,27,112) in let s = p(s,28,108) in let s = p(s,29,97) in
  let s = p(s,30,121) in let s = p(s,31,46) in let s = p(s,32,101) in let s = p(s,33,118) in let s = p(s,34,101) in let s = p(s,35,110) in
  let s = p(s,36,116) in let s = p(s,37,115) in let s = p(s,38,46) in let s = p(s,39,119) in let s = p(s,40,114) in let s = p(s,41,97) in
  let s = p(s,42,112) in let s = p(s,43,32) in let s = p(s,44,61) in let s = p(s,45,32) in let s = p(s,46,49) in let s = p(s,47,10) in
  run_case(s, 38, 48, 7);

fn t39(s:ints) -> ints =
  let s = p(s,0,100) in let s = p(s,1,105) in let s = p(s,2,115) in let s = p(s,3,112) in let s = p(s,4,108) in let s = p(s,5,97) in
  let s = p(s,6,121) in let s = p(s,7,46) in let s = p(s,8,101) in let s = p(s,9,118) in let s = p(s,10,101) in let s = p(s,11,110) in
  let s = p(s,12,116) in let s = p(s,13,115) in let s = p(s,14,46) in let s = p(s,15,119) in let s = p(s,16,114) in let s = p(s,17,97) in
  let s = p(s,18,112) in let s = p(s,19,32) in let s = p(s,20,61) in let s = p(s,21,32) in let s = p(s,22,48) in let s = p(s,23,13) in
  run_case(s, 39, 24, 7);

fn t40(s:ints) -> ints =
  run_case(s, 40, 0, 8);

fn t41(s:ints) -> ints =
  let s = p(s,0,35) in let s = p(s,1,32) in let s = p(s,2,99) in let s = p(s,3,111) in let s = p(s,4,109) in let s = p(s,5,109) in
  let s = p(s,6,101) in let s = p(s,7,110) in let s = p(s,8,116) in let s = p(s,9,32) in let s = p(s,10,111) in let s = p(s,11,110) in
  let s = p(s,12,108) in let s = p(s,13,121) in let s = p(s,14,10) in let s = p(s,15,91) in let s = p(s,16,117) in let s = p(s,17,105) in
  let s = p(s,18,95) in let s = p(s,19,101) in let s = p(s,20,109) in let s = p(s,21,112) in let s = p(s,22,116) in let s = p(s,23,121) in
  let s = p(s,24,93) in let s = p(s,25,10) in
  run_case(s, 41, 26, 8);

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
  wr(s, 7, 1397773641);

fn main(s:ints) -> ints =
  finish_main(iterate(sum_pass_step, 44, wr(run_all_d(run_all_c(run_all_b(run_all_a(s)))), 1, 0), 0));
