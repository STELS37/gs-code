// filebeat_yaml_cfg_hdr_pure_gs_gate.gs
// Pure-GS zero-libc ELF64 validator for Elastic Filebeat filebeat.yml config headers.
// Allowlisted top-level keys (12):
//   1  filebeat.inputs         (bit 1)
//   2  filebeat.config.modules (bit 2)
//   3  setup.template.settings (bit 4)
//   4  setup.kibana            (bit 8)
//   5  output.elasticsearch    (bit 16)
//   6  output.logstash         (bit 32)
//   7  output.console          (bit 64)
//   8  processors              (bit 128)
//   9  logging                 (bit 256)
//  10  monitoring              (bit 512)
//  11  name                    (bit 1024)
//  12  tags                    (bit 2048)
// Magic header: 0x4642594D ("FBYM" = 1178753357)
// Layout:
//   s[0..7]     result header (ver=1, pass, total, 999, ok, 1, 1, magic)
//   s[16..143]  test input buffer (max 128 B)
//   s[200]      mode (0=BOL,1=KEY,2=AFTER_COLON,3=COMMENT,4=INDENTED,5=AFTER_CR)
//   s[201]      err (0=OK,1=CTRL,2=TAB,3=BAD_KEY_CH,4=NO_COLON,5=UNK_KEY,6=DUP_KEY,7=BAD_CR,8=EMPTY)
//   s[202]      klen (0..28)
//   s[203]      seen_mask (bits 0..11)
//   s[204]      key_count
//   s[205]      comment_count
//   s[206]      crlf_seen
//   s[216..247] key buffer (max 32 B)
//   s[260..303] per-test actual error code (0..43)
//   s[320..363] per-test pass flag (0/1)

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

// Pure int classifiers for each of the 12 allowlisted top-level keys
fn is_k1(s:ints, l:int) -> int =
  (l != 15) ? 0 :
  ((kb(s,0)==102)&&(kb(s,1)==105)&&(kb(s,2)==108)&&(kb(s,3)==101)&&(kb(s,4)==98)&&
   (kb(s,5)==101)&&(kb(s,6)==97)&&(kb(s,7)==116)&&(kb(s,8)==46)&&(kb(s,9)==105)&&
   (kb(s,10)==110)&&(kb(s,11)==112)&&(kb(s,12)==117)&&(kb(s,13)==116)&&(kb(s,14)==115)) ? 1 : 0;

fn is_k2(s:ints, l:int) -> int =
  (l != 23) ? 0 :
  ((kb(s,0)==102)&&(kb(s,1)==105)&&(kb(s,2)==108)&&(kb(s,3)==101)&&(kb(s,4)==98)&&
   (kb(s,5)==101)&&(kb(s,6)==97)&&(kb(s,7)==116)&&(kb(s,8)==46)&&(kb(s,9)==99)&&
   (kb(s,10)==111)&&(kb(s,11)==110)&&(kb(s,12)==102)&&(kb(s,13)==105)&&(kb(s,14)==103)&&
   (kb(s,15)==46)&&(kb(s,16)==109)&&(kb(s,17)==111)&&(kb(s,18)==100)&&(kb(s,19)==117)&&
   (kb(s,20)==108)&&(kb(s,21)==101)&&(kb(s,22)==115)) ? 1 : 0;

fn is_k3(s:ints, l:int) -> int =
  (l != 23) ? 0 :
  ((kb(s,0)==115)&&(kb(s,1)==101)&&(kb(s,2)==116)&&(kb(s,3)==117)&&(kb(s,4)==112)&&
   (kb(s,5)==46)&&(kb(s,6)==116)&&(kb(s,7)==101)&&(kb(s,8)==109)&&(kb(s,9)==112)&&
   (kb(s,10)==108)&&(kb(s,11)==97)&&(kb(s,12)==116)&&(kb(s,13)==101)&&(kb(s,14)==46)&&
   (kb(s,15)==115)&&(kb(s,16)==101)&&(kb(s,17)==116)&&(kb(s,18)==116)&&(kb(s,19)==105)&&
   (kb(s,20)==110)&&(kb(s,21)==103)&&(kb(s,22)==115)) ? 1 : 0;

fn is_k4(s:ints, l:int) -> int =
  (l != 12) ? 0 :
  ((kb(s,0)==115)&&(kb(s,1)==101)&&(kb(s,2)==116)&&(kb(s,3)==117)&&(kb(s,4)==112)&&
   (kb(s,5)==46)&&(kb(s,6)==107)&&(kb(s,7)==105)&&(kb(s,8)==98)&&(kb(s,9)==97)&&
   (kb(s,10)==110)&&(kb(s,11)==97)) ? 1 : 0;

fn is_k5(s:ints, l:int) -> int =
  (l != 20) ? 0 :
  ((kb(s,0)==111)&&(kb(s,1)==117)&&(kb(s,2)==116)&&(kb(s,3)==112)&&(kb(s,4)==117)&&
   (kb(s,5)==116)&&(kb(s,6)==46)&&(kb(s,7)==101)&&(kb(s,8)==108)&&(kb(s,9)==97)&&
   (kb(s,10)==115)&&(kb(s,11)==116)&&(kb(s,12)==105)&&(kb(s,13)==99)&&(kb(s,14)==115)&&
   (kb(s,15)==101)&&(kb(s,16)==97)&&(kb(s,17)==114)&&(kb(s,18)==99)&&(kb(s,19)==104)) ? 1 : 0;

fn is_k6(s:ints, l:int) -> int =
  (l != 15) ? 0 :
  ((kb(s,0)==111)&&(kb(s,1)==117)&&(kb(s,2)==116)&&(kb(s,3)==112)&&(kb(s,4)==117)&&
   (kb(s,5)==116)&&(kb(s,6)==46)&&(kb(s,7)==108)&&(kb(s,8)==111)&&(kb(s,9)==103)&&
   (kb(s,10)==115)&&(kb(s,11)==116)&&(kb(s,12)==97)&&(kb(s,13)==115)&&(kb(s,14)==104)) ? 1 : 0;

fn is_k7(s:ints, l:int) -> int =
  (l != 14) ? 0 :
  ((kb(s,0)==111)&&(kb(s,1)==117)&&(kb(s,2)==116)&&(kb(s,3)==112)&&(kb(s,4)==117)&&
   (kb(s,5)==116)&&(kb(s,6)==46)&&(kb(s,7)==99)&&(kb(s,8)==111)&&(kb(s,9)==110)&&
   (kb(s,10)==115)&&(kb(s,11)==111)&&(kb(s,12)==108)&&(kb(s,13)==101)) ? 1 : 0;

fn is_k8(s:ints, l:int) -> int =
  (l != 10) ? 0 :
  ((kb(s,0)==112)&&(kb(s,1)==114)&&(kb(s,2)==111)&&(kb(s,3)==99)&&(kb(s,4)==101)&&
   (kb(s,5)==115)&&(kb(s,6)==115)&&(kb(s,7)==111)&&(kb(s,8)==114)&&(kb(s,9)==115)) ? 1 : 0;

fn is_k9(s:ints, l:int) -> int =
  (l != 7) ? 0 :
  ((kb(s,0)==108)&&(kb(s,1)==111)&&(kb(s,2)==103)&&(kb(s,3)==103)&&(kb(s,4)==105)&&
   (kb(s,5)==110)&&(kb(s,6)==103)) ? 1 : 0;

fn is_k10(s:ints, l:int) -> int =
  (l != 10) ? 0 :
  ((kb(s,0)==109)&&(kb(s,1)==111)&&(kb(s,2)==110)&&(kb(s,3)==105)&&(kb(s,4)==116)&&
   (kb(s,5)==111)&&(kb(s,6)==114)&&(kb(s,7)==105)&&(kb(s,8)==110)&&(kb(s,9)==103)) ? 1 : 0;

fn is_k11(s:ints, l:int) -> int =
  (l != 4) ? 0 :
  ((kb(s,0)==110)&&(kb(s,1)==97)&&(kb(s,2)==109)&&(kb(s,3)==101)) ? 1 : 0;

fn is_k12(s:ints, l:int) -> int =
  (l != 4) ? 0 :
  ((kb(s,0)==116)&&(kb(s,1)==97)&&(kb(s,2)==103)&&(kb(s,3)==115)) ? 1 : 0;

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

// Pure next-state computation helpers
fn is_ctrl_err(c:int) -> int =
  (c == 9) ? 2 :
  (((c < 32) && (c != 10) && (c != 13)) || (c == 127)) ? 1 : 0;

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
  let new_mask = ((new_err == 0) && (is_colon_in_key == 1)) ? (mask + b) : mask in
  let new_kcnt = ((new_err == 0) && (is_colon_in_key == 1)) ? (kcnt + 1) : kcnt in
  let new_ccnt = ((new_err == 0) && (c == 35) && ((mode == 0) || (mode == 2) || (mode == 4))) ? (ccnt + 1) : ccnt in
  let new_crlf = ((new_err == 0) && (mode == 5) && (c == 10)) ? 1 : crlf in
  let s = wr(s, store_idx, store_val) in
  let s = wr(s, 200, new_mode) in
  let s = wr(s, 201, new_err) in
  let s = wr(s, 202, new_klen) in
  let s = wr(s, 203, new_mask) in
  let s = wr(s, 204, new_kcnt) in
  let s = wr(s, 205, new_ccnt) in
  wr(s, 206, new_crlf);

fn reset_state(s:ints) -> ints =
  let s = wr(s, 200, 0) in
  let s = wr(s, 201, 0) in
  let s = wr(s, 202, 0) in
  let s = wr(s, 203, 0) in
  let s = wr(s, 204, 0) in
  let s = wr(s, 205, 0) in
  wr(s, 206, 0);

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

// Byte-write helpers
fn p(s:ints, i:int, v:int) -> ints = wr(s, 16 + i, v);

// Key snippet writers at offset o
fn w_filebeat_inputs(s:ints, o:int) -> ints =
  let s = p(s,o+0,102) in let s = p(s,o+1,105) in let s = p(s,o+2,108) in let s = p(s,o+3,101) in
  let s = p(s,o+4,98) in let s = p(s,o+5,101) in let s = p(s,o+6,97) in let s = p(s,o+7,116) in
  let s = p(s,o+8,46) in let s = p(s,o+9,105) in let s = p(s,o+10,110) in let s = p(s,o+11,112) in
  let s = p(s,o+12,117) in let s = p(s,o+13,116) in p(s,o+14,115);

fn w_filebeat_config_modules(s:ints, o:int) -> ints =
  let s = p(s,o+0,102) in let s = p(s,o+1,105) in let s = p(s,o+2,108) in let s = p(s,o+3,101) in
  let s = p(s,o+4,98) in let s = p(s,o+5,101) in let s = p(s,o+6,97) in let s = p(s,o+7,116) in
  let s = p(s,o+8,46) in let s = p(s,o+9,99) in let s = p(s,o+10,111) in let s = p(s,o+11,110) in
  let s = p(s,o+12,102) in let s = p(s,o+13,105) in let s = p(s,o+14,103) in let s = p(s,o+15,46) in
  let s = p(s,o+16,109) in let s = p(s,o+17,111) in let s = p(s,o+18,100) in let s = p(s,o+19,117) in
  let s = p(s,o+20,108) in let s = p(s,o+21,101) in p(s,o+22,115);

fn w_setup_template_settings(s:ints, o:int) -> ints =
  let s = p(s,o+0,115) in let s = p(s,o+1,101) in let s = p(s,o+2,116) in let s = p(s,o+3,117) in
  let s = p(s,o+4,112) in let s = p(s,o+5,46) in let s = p(s,o+6,116) in let s = p(s,o+7,101) in
  let s = p(s,o+8,109) in let s = p(s,o+9,112) in let s = p(s,o+10,108) in let s = p(s,o+11,97) in
  let s = p(s,o+12,116) in let s = p(s,o+13,101) in let s = p(s,o+14,46) in let s = p(s,o+15,115) in
  let s = p(s,o+16,101) in let s = p(s,o+17,116) in let s = p(s,o+18,116) in let s = p(s,o+19,105) in
  let s = p(s,o+20,110) in let s = p(s,o+21,103) in p(s,o+22,115);

fn w_setup_kibana(s:ints, o:int) -> ints =
  let s = p(s,o+0,115) in let s = p(s,o+1,101) in let s = p(s,o+2,116) in let s = p(s,o+3,117) in
  let s = p(s,o+4,112) in let s = p(s,o+5,46) in let s = p(s,o+6,107) in let s = p(s,o+7,105) in
  let s = p(s,o+8,98) in let s = p(s,o+9,97) in let s = p(s,o+10,110) in p(s,o+11,97);

fn w_output_es(s:ints, o:int) -> ints =
  let s = p(s,o+0,111) in let s = p(s,o+1,117) in let s = p(s,o+2,116) in let s = p(s,o+3,112) in
  let s = p(s,o+4,117) in let s = p(s,o+5,116) in let s = p(s,o+6,46) in let s = p(s,o+7,101) in
  let s = p(s,o+8,108) in let s = p(s,o+9,97) in let s = p(s,o+10,115) in let s = p(s,o+11,116) in
  let s = p(s,o+12,105) in let s = p(s,o+13,99) in let s = p(s,o+14,115) in let s = p(s,o+15,101) in
  let s = p(s,o+16,97) in let s = p(s,o+17,114) in let s = p(s,o+18,99) in p(s,o+19,104);

fn w_output_ls(s:ints, o:int) -> ints =
  let s = p(s,o+0,111) in let s = p(s,o+1,117) in let s = p(s,o+2,116) in let s = p(s,o+3,112) in
  let s = p(s,o+4,117) in let s = p(s,o+5,116) in let s = p(s,o+6,46) in let s = p(s,o+7,108) in
  let s = p(s,o+8,111) in let s = p(s,o+9,103) in let s = p(s,o+10,115) in let s = p(s,o+11,116) in
  let s = p(s,o+12,97) in let s = p(s,o+13,115) in p(s,o+14,104);

fn w_output_con(s:ints, o:int) -> ints =
  let s = p(s,o+0,111) in let s = p(s,o+1,117) in let s = p(s,o+2,116) in let s = p(s,o+3,112) in
  let s = p(s,o+4,117) in let s = p(s,o+5,116) in let s = p(s,o+6,46) in let s = p(s,o+7,99) in
  let s = p(s,o+8,111) in let s = p(s,o+9,110) in let s = p(s,o+10,115) in let s = p(s,o+11,111) in
  let s = p(s,o+12,108) in p(s,o+13,101);

fn w_processors(s:ints, o:int) -> ints =
  let s = p(s,o+0,112) in let s = p(s,o+1,114) in let s = p(s,o+2,111) in let s = p(s,o+3,99) in
  let s = p(s,o+4,101) in let s = p(s,o+5,115) in let s = p(s,o+6,115) in let s = p(s,o+7,111) in
  let s = p(s,o+8,114) in p(s,o+9,115);

fn w_logging(s:ints, o:int) -> ints =
  let s = p(s,o+0,108) in let s = p(s,o+1,111) in let s = p(s,o+2,103) in let s = p(s,o+3,103) in
  let s = p(s,o+4,105) in let s = p(s,o+5,110) in p(s,o+6,103);

fn w_monitoring(s:ints, o:int) -> ints =
  let s = p(s,o+0,109) in let s = p(s,o+1,111) in let s = p(s,o+2,110) in let s = p(s,o+3,105) in
  let s = p(s,o+4,116) in let s = p(s,o+5,111) in let s = p(s,o+6,114) in let s = p(s,o+7,105) in
  let s = p(s,o+8,110) in p(s,o+9,103);

fn w_name(s:ints, o:int) -> ints =
  let s = p(s,o+0,110) in let s = p(s,o+1,97) in let s = p(s,o+2,109) in p(s,o+3,101);

fn w_tags(s:ints, o:int) -> ints =
  let s = p(s,o+0,116) in let s = p(s,o+1,97) in let s = p(s,o+2,103) in p(s,o+3,115);

// Reusable short snippet: "  a: 1\n" (7 B)
fn w_ind_a1(s:ints, o:int) -> ints =
  let s = p(s,o+0,32) in let s = p(s,o+1,32) in let s = p(s,o+2,97) in let s = p(s,o+3,58) in
  let s = p(s,o+4,32) in let s = p(s,o+5,49) in p(s,o+6,10);

// Tests 0..11: all 12 valid single allowlisted top-level keys
fn t0(s:ints) -> ints = run_case(p(w_filebeat_inputs(s,0),15,58), 0, 16, 0);
fn t1(s:ints) -> ints = run_case(p(w_filebeat_config_modules(s,0),23,58), 1, 24, 0);
fn t2(s:ints) -> ints = run_case(p(w_setup_template_settings(s,0),23,58), 2, 24, 0);
fn t3(s:ints) -> ints = run_case(p(w_setup_kibana(s,0),12,58), 3, 13, 0);
fn t4(s:ints) -> ints = run_case(p(w_output_es(s,0),20,58), 4, 21, 0);
fn t5(s:ints) -> ints = run_case(p(w_output_ls(s,0),15,58), 5, 16, 0);
fn t6(s:ints) -> ints = run_case(p(w_output_con(s,0),14,58), 6, 15, 0);
fn t7(s:ints) -> ints = run_case(p(w_processors(s,0),10,58), 7, 11, 0);
fn t8(s:ints) -> ints = run_case(p(w_logging(s,0),7,58), 8, 8, 0);
fn t9(s:ints) -> ints = run_case(p(w_monitoring(s,0),10,58), 9, 11, 0);
fn t10(s:ints) -> ints = run_case(p(w_name(s,0),4,58), 10, 5, 0);
fn t11(s:ints) -> ints = run_case(p(w_tags(s,0),4,58), 11, 5, 0);

// Tests 12..19: multi-key, comments, CRLF, indentation
fn t12(s:ints) -> ints = // name: x\ntags: y\n (16 B)
  let s = w_name(s,0) in let s = p(s,4,58) in let s = p(s,5,32) in let s = p(s,6,120) in let s = p(s,7,10) in
  let s = w_tags(s,8) in let s = p(s,12,58) in let s = p(s,13,32) in let s = p(s,14,121) in let s = p(s,15,10) in
  run_case(s, 12, 16, 0);

fn t13(s:ints) -> ints = // # c\nname: x\n (12 B)
  let s = p(s,0,35) in let s = p(s,1,32) in let s = p(s,2,99) in let s = p(s,3,10) in
  let s = w_name(s,4) in let s = p(s,8,58) in let s = p(s,9,32) in let s = p(s,10,120) in let s = p(s,11,10) in
  run_case(s, 13, 12, 0);

fn t14(s:ints) -> ints = // name: x\r\ntags: y\r\n (18 B)
  let s = w_name(s,0) in let s = p(s,4,58) in let s = p(s,5,32) in let s = p(s,6,120) in let s = p(s,7,13) in let s = p(s,8,10) in
  let s = w_tags(s,9) in let s = p(s,13,58) in let s = p(s,14,32) in let s = p(s,15,121) in let s = p(s,16,13) in let s = p(s,17,10) in
  run_case(s, 14, 18, 0);

fn t15(s:ints) -> ints = // filebeat.inputs:\n  a: 1\n (24 B)
  let s = w_filebeat_inputs(s,0) in let s = p(s,15,58) in let s = p(s,16,10) in let s = w_ind_a1(s,17) in
  run_case(s, 15, 24, 0);

fn t16(s:ints) -> ints = // output.elasticsearch:\n  a: 1\n (29 B)
  let s = w_output_es(s,0) in let s = p(s,20,58) in let s = p(s,21,10) in let s = w_ind_a1(s,22) in
  run_case(s, 16, 29, 0);

fn t17(s:ints) -> ints = // logging: # c\n  a: 1\n (20 B)
  let s = w_logging(s,0) in let s = p(s,7,58) in let s = p(s,8,32) in let s = p(s,9,35) in
  let s = p(s,10,32) in let s = p(s,11,99) in let s = p(s,12,10) in let s = w_ind_a1(s,13) in
  run_case(s, 17, 20, 0);

fn t18(s:ints) -> ints = // \n\n# c\nname: ok (14 B)
  let s = p(s,0,10) in let s = p(s,1,10) in let s = p(s,2,35) in let s = p(s,3,32) in
  let s = p(s,4,99) in let s = p(s,5,10) in let s = w_name(s,6) in let s = p(s,10,58) in
  let s = p(s,11,32) in let s = p(s,12,111) in let s = p(s,13,107) in
  run_case(s, 18, 14, 0);

fn t19(s:ints) -> ints = // name: ok\n   # c\n  a: 1\n (23 B)
  let s = w_name(s,0) in let s = p(s,4,58) in let s = p(s,5,32) in let s = p(s,6,111) in let s = p(s,7,107) in
  let s = p(s,8,10) in let s = p(s,9,32) in let s = p(s,10,32) in let s = p(s,11,32) in
  let s = p(s,12,35) in let s = p(s,13,32) in let s = p(s,14,99) in let s = p(s,15,10) in
  let s = w_ind_a1(s,16) in
  run_case(s, 19, 23, 0);

// Tests 20..23: paired full-style configs
fn t20(s:ints) -> ints = // filebeat.inputs:\noutput.logstash:\n (34 B)
  let s = w_filebeat_inputs(s,0) in let s = p(s,15,58) in let s = p(s,16,10) in
  let s = w_output_ls(s,17) in let s = p(s,32,58) in let s = p(s,33,10) in
  run_case(s, 20, 34, 0);

fn t21(s:ints) -> ints = // setup.template.settings:\nsetup.kibana:\n (39 B)
  let s = w_setup_template_settings(s,0) in let s = p(s,23,58) in let s = p(s,24,10) in
  let s = w_setup_kibana(s,25) in let s = p(s,37,58) in let s = p(s,38,10) in
  run_case(s, 21, 39, 0);

fn t22(s:ints) -> ints = // processors:\nmonitoring:\n (24 B)
  let s = w_processors(s,0) in let s = p(s,10,58) in let s = p(s,11,10) in
  let s = w_monitoring(s,12) in let s = p(s,22,58) in let s = p(s,23,10) in
  run_case(s, 22, 24, 0);

fn t23(s:ints) -> ints = // filebeat.config.modules:\noutput.console:\n (41 B)
  let s = w_filebeat_config_modules(s,0) in let s = p(s,23,58) in let s = p(s,24,10) in
  let s = w_output_con(s,25) in let s = p(s,39,58) in let s = p(s,40,10) in
  run_case(s, 23, 41, 0);

// Tests 24..43: negative / rejection cases
fn t24(s:ints) -> ints = run_case(s, 24, 0, 8); // empty

fn t25(s:ints) -> ints = // # c\n (4 B) -> 8
  let s = p(s,0,35) in let s = p(s,1,32) in let s = p(s,2,99) in let s = p(s,3,10) in
  run_case(s, 25, 4, 8);

fn t26(s:ints) -> ints = // "  \n" (3 B) -> 8
  let s = p(s,0,32) in let s = p(s,1,32) in let s = p(s,2,10) in
  run_case(s, 26, 3, 8);

fn t27(s:ints) -> ints = // "\tname:\n" (7 B) -> 2 (tab)
  let s = p(s,0,9) in let s = w_name(s,1) in let s = p(s,5,58) in let s = p(s,6,10) in
  run_case(s, 27, 7, 2);

fn t28(s:ints) -> ints = // "name:\n\ta\n" (9 B) -> 2 (tab)
  let s = w_name(s,0) in let s = p(s,4,58) in let s = p(s,5,10) in let s = p(s,6,9) in let s = p(s,7,97) in let s = p(s,8,10) in
  run_case(s, 28, 9, 2);

fn t29(s:ints) -> ints = // "name: \x00\n" (8 B) -> 1 (ctrl)
  let s = w_name(s,0) in let s = p(s,4,58) in let s = p(s,5,32) in let s = p(s,6,0) in let s = p(s,7,10) in
  run_case(s, 29, 8, 1);

fn t30(s:ints) -> ints = // "name: \x07\n" (8 B) -> 1 (ctrl)
  let s = w_name(s,0) in let s = p(s,4,58) in let s = p(s,5,32) in let s = p(s,6,7) in let s = p(s,7,10) in
  run_case(s, 30, 8, 1);

fn t31(s:ints) -> ints = // "name: \x7f\n" (8 B) -> 1 (DEL)
  let s = w_name(s,0) in let s = p(s,4,58) in let s = p(s,5,32) in let s = p(s,6,127) in let s = p(s,7,10) in
  run_case(s, 31, 8, 1);

fn t32(s:ints) -> ints = // "name:\ra\n" (8 B) -> 7 (stray CR)
  let s = w_name(s,0) in let s = p(s,4,58) in let s = p(s,5,13) in let s = p(s,6,97) in let s = p(s,7,10) in
  run_case(s, 32, 8, 7);

fn t33(s:ints) -> ints = // "name:\r" (6 B) -> 7 (trailing CR)
  let s = w_name(s,0) in let s = p(s,4,58) in let s = p(s,5,13) in
  run_case(s, 33, 6, 7);

fn t34(s:ints) -> ints = // "foo:\n" (5 B) -> 5 (unknown)
  let s = p(s,0,102) in let s = p(s,1,111) in let s = p(s,2,111) in let s = p(s,3,58) in let s = p(s,4,10) in
  run_case(s, 34, 5, 5);

fn t35(s:ints) -> ints = // "filebeat.input:\n" (16 B) -> 5 (near miss)
  let s = w_filebeat_inputs(s,0) in let s = p(s,14,58) in let s = p(s,15,10) in
  run_case(s, 35, 16, 5);

fn t36(s:ints) -> ints = // "output.elastic:\n" (16 B) -> 5 (near miss)
  let s = w_output_es(s,0) in let s = p(s,14,58) in let s = p(s,15,10) in
  run_case(s, 36, 16, 5);

fn t37(s:ints) -> ints = // "setup.kibanas:\n" (15 B) -> 5 (near miss)
  let s = w_setup_kibana(s,0) in let s = p(s,12,115) in let s = p(s,13,58) in let s = p(s,14,10) in
  run_case(s, 37, 15, 5);

fn t38(s:ints) -> ints = // "name\n" (5 B) -> 4 (missing colon LF)
  let s = w_name(s,0) in let s = p(s,4,10) in
  run_case(s, 38, 5, 4);

fn t39(s:ints) -> ints = // "name" (4 B) -> 4 (missing colon EOF)
  run_case(w_name(s,0), 39, 4, 4);

fn t40(s:ints) -> ints = // ":x\n" (3 B) -> 3 (bad char at BOL)
  let s = p(s,0,58) in let s = p(s,1,120) in let s = p(s,2,10) in
  run_case(s, 40, 3, 3);

fn t41(s:ints) -> ints = // "na me:\n" (7 B) -> 3 (bad char in key)
  let s = p(s,0,110) in let s = p(s,1,97) in let s = p(s,2,32) in let s = p(s,3,109) in
  let s = p(s,4,101) in let s = p(s,5,58) in let s = p(s,6,10) in
  run_case(s, 41, 7, 3);

fn t42(s:ints) -> ints = // "name:\nname:\n" (12 B) -> 6 (dup key)
  let s = w_name(s,0) in let s = p(s,4,58) in let s = p(s,5,10) in
  let s = w_name(s,6) in let s = p(s,10,58) in let s = p(s,11,10) in
  run_case(s, 42, 12, 6);

fn t43(s:ints) -> ints = // "output.logstash:\noutput.logstash:\n" (34 B) -> 6 (dup key)
  let s = w_output_ls(s,0) in let s = p(s,15,58) in let s = p(s,16,10) in
  let s = w_output_ls(s,17) in let s = p(s,32,58) in let s = p(s,33,10) in
  run_case(s, 43, 34, 6);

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
  wr(s, 7, 1178753357);

fn main(s:ints) -> ints =
  finish_main(iterate(sum_pass_step, 44, wr(run_all_d(run_all_c(run_all_b(run_all_a(s)))), 1, 0), 0));
