// ethers_etc_linux_hdr_pure_gs_gate.gs
// Standalone pure-GS zero-libc ELF64 Linux /etc/ethers (ethers(5)) validator gate.
// Rules:
//   - Format: <mac> <hostname|ipv4> [# comment]
//   - MAC: strict IEEE 802 6-octet hex xx:xx:xx:xx:xx:xx (exact len 17, 0-9A-Fa-f)
//   - Target: hostname (1..63 [A-Za-z0-9.-], no leading/trailing '-' or '.', no '..',
//             no label starting/ending with '-') OR valid IPv4 dotted-quad (0..255, no leading zeros)
//   - Duplicate MAC rejection & case-insensitive duplicate target rejection (up to 16 entries/doc, O(1) gen-stamped)
//   - '#' comments (full-line and inline), LF/CRLF, control-byte/DEL/bare-CR rejection
//   - doc_len 1..512
// Error codes:
//   0=valid, 1=bad doc_len, 2=ctrl/DEL/bare-CR, 3=bad MAC, 4=bad target/IPv4,
//   5=extra token, 6=dup MAC, 7=dup target, 8=too many entries, 9=missing target
// Magic: 1163151442 ("ETHR")

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn is_ws(b:int) -> int = (b == 32 || b == 9) ? 1 : 0;
fn is_digit(b:int) -> int = (b >= 48 && b <= 57) ? 1 : 0;
fn is_upper(b:int) -> int = (b >= 65 && b <= 90) ? 1 : 0;
fn is_lower(b:int) -> int = (b >= 97 && b <= 122) ? 1 : 0;
fn is_alnum(b:int) -> int = (is_upper(b) == 1 || is_lower(b) == 1 || is_digit(b) == 1) ? 1 : 0;
fn is_hex(b:int) -> int = (is_digit(b) == 1 || (b >= 65 && b <= 70) || (b >= 97 && b <= 102)) ? 1 : 0;
fn hex_val(b:int) -> int =
  is_digit(b) == 1 ? (b - 48) :
  (b >= 65 && b <= 70) ? (b - 55) :
  (b >= 97 && b <= 102) ? (b - 87) : -1;
fn to_lower(b:int) -> int = is_upper(b) == 1 ? (b + 32) : b;
fn is_tgt_char(b:int) -> int = (is_alnum(b) == 1 || b == 45 || b == 46) ? 1 : 0;
fn is_ctrl_bad(b:int) -> int = ((b >= 0 && b <= 8) || b == 11 || b == 12 || (b >= 14 && b <= 31) || b == 127 || b > 127) ? 1 : 0;

// Unrolled 16-slot dedup helpers (pure int)
fn slot_mac_match(s:ints, k:int, g:int, mh:int, ml:int) -> int =
  (r(s, 1100 + k) == g && r(s, 1120 + k) == mh && r(s, 1140 + k) == ml) ? 1 : 0;

fn slot_tgt_match(s:ints, k:int, g:int, th:int, tl:int) -> int =
  (r(s, 1100 + k) == g && r(s, 1160 + k) == th && r(s, 1180 + k) == tl) ? 1 : 0;

fn has_dup_mac(s:ints) -> int =
  let g = r(s, 1016) in
  let mh = r(s, 1003) in
  let ml = r(s, 1004) in
  (slot_mac_match(s,0,g,mh,ml) + slot_mac_match(s,1,g,mh,ml) +
   slot_mac_match(s,2,g,mh,ml) + slot_mac_match(s,3,g,mh,ml) +
   slot_mac_match(s,4,g,mh,ml) + slot_mac_match(s,5,g,mh,ml) +
   slot_mac_match(s,6,g,mh,ml) + slot_mac_match(s,7,g,mh,ml) +
   slot_mac_match(s,8,g,mh,ml) + slot_mac_match(s,9,g,mh,ml) +
   slot_mac_match(s,10,g,mh,ml) + slot_mac_match(s,11,g,mh,ml) +
   slot_mac_match(s,12,g,mh,ml) + slot_mac_match(s,13,g,mh,ml) +
   slot_mac_match(s,14,g,mh,ml) + slot_mac_match(s,15,g,mh,ml)) > 0 ? 1 : 0;

fn has_dup_tgt(s:ints) -> int =
  let g = r(s, 1016) in
  let th = r(s, 1012) in
  let tl = r(s, 1008) in
  (slot_tgt_match(s,0,g,th,tl) + slot_tgt_match(s,1,g,th,tl) +
   slot_tgt_match(s,2,g,th,tl) + slot_tgt_match(s,3,g,th,tl) +
   slot_tgt_match(s,4,g,th,tl) + slot_tgt_match(s,5,g,th,tl) +
   slot_tgt_match(s,6,g,th,tl) + slot_tgt_match(s,7,g,th,tl) +
   slot_tgt_match(s,8,g,th,tl) + slot_tgt_match(s,9,g,th,tl) +
   slot_tgt_match(s,10,g,th,tl) + slot_tgt_match(s,11,g,th,tl) +
   slot_tgt_match(s,12,g,th,tl) + slot_tgt_match(s,13,g,th,tl) +
   slot_tgt_match(s,14,g,th,tl) + slot_tgt_match(s,15,g,th,tl)) > 0 ? 1 : 0;

// Pure int line-end error classifier
fn line_err(s:ints) -> int =
  let ph = r(s, 1001) in
  let hmac = r(s, 1025) in
  let ml = r(s, 1002) in
  let mcol = r(s, 1006) in
  let mhg = r(s, 1007) in
  let tl = r(s, 1008) in
  let tf = r(s, 1009) in
  let tlast = r(s, 1010) in
  let tall = r(s, 1011) in
  let iocts = r(s, 1017) in
  let icur = r(s, 1018) in
  let idig = r(s, 1019) in
  let ilead = r(s, 1020) in
  let ibad = r(s, 1021) in
  let tdd = r(s, 1023) in
  let tbadl = r(s, 1024) in
  let cnt = r(s, 1014) in
  hmac == 0 ? 0 :
  (ml != 17 || mcol != 5 || mhg != 2) ? 3 :
  (ph == 1 || ph == 2) ? 9 :
  (tl < 1 || tl > 63 || tf == 45 || tf == 46 || tlast == 45 || tlast == 46 || tdd == 1 || tbadl == 1) ? 4 :
  (tall == 1 && (iocts != 4 || idig == 0 || idig > 3 || icur > 255 || ilead == 1 || ibad == 1)) ? 4 :
  cnt >= 16 ? 8 :
  has_dup_mac(s) == 1 ? 6 :
  has_dup_tgt(s) == 1 ? 7 : 0;

fn reset_line(s:ints) -> ints =
  let s1 = w(s, 1001, 0) in
  let s2 = w(s1, 1002, 0) in
  let s3 = w(s2, 1003, 0) in
  let s4 = w(s3, 1004, 0) in
  let s5 = w(s4, 1005, 0) in
  let s6 = w(s5, 1006, 0) in
  let s7 = w(s6, 1007, 0) in
  let s8 = w(s7, 1008, 0) in
  let s9 = w(s8, 1009, 0) in
  let s10 = w(s9, 1010, 0) in
  let s11 = w(s10, 1011, 1) in
  let s12 = w(s11, 1012, 216613626) in
  let s13 = w(s12, 1017, 1) in
  let s14 = w(s13, 1018, 0) in
  let s15 = w(s14, 1019, 0) in
  let s16 = w(s15, 1020, 0) in
  let s17 = w(s16, 1021, 0) in
  let s18 = w(s17, 1022, 0) in
  let s19 = w(s18, 1023, 0) in
  let s20 = w(s19, 1024, 0) in
  w(s20, 1025, 0);

fn do_store_entry(s:ints) -> ints =
  let idx = r(s, 1014) in
  let g = r(s, 1016) in
  let mh = r(s, 1003) in
  let ml = r(s, 1004) in
  let th = r(s, 1012) in
  let tl = r(s, 1008) in
  let s1 = w(s, 1100 + idx, g) in
  let s2 = w(s1, 1120 + idx, mh) in
  let s3 = w(s2, 1140 + idx, ml) in
  let s4 = w(s3, 1160 + idx, th) in
  let s5 = w(s4, 1180 + idx, tl) in
  w(s5, 1014, idx + 1);

fn commit_line(s:ints) -> ints =
  let hmac = r(s, 1025) in
  let e = line_err(s) in
  let cur_e = r(s, 1013) in
  let s1 = (e != 0 && cur_e == 0) ? w(s, 1013, e) : s in
  let s2 = (e == 0 && hmac == 1) ? do_store_entry(s1) : s1 in
  reset_line(s2);

// Mutation handlers (single-level dispatch only)
fn act_set_err(s:ints, code:int) -> ints =
  r(s, 1013) == 0 ? w(s, 1013, code) : s;

fn act_cr(s:ints) -> ints = w(s, 1015, 1);

fn act_lf(s:ints) -> ints =
  let s1 = w(s, 1015, 0) in
  commit_line(s1);

fn act_comment(s:ints) -> ints = w(s, 1001, 5);

fn act_start_mac(s:ints, b:int) -> ints =
  let hv = hex_val(b) in
  let s1 = w(s, 1001, 1) in
  let s2 = w(s1, 1025, 1) in
  let s3 = w(s2, 1002, 1) in
  let s4 = w(s3, 1005, hv) in
  let s5 = w(s4, 1006, 0) in
  let s6 = w(s5, 1007, 1) in
  let s7 = w(s6, 1003, 0) in
  w(s7, 1004, 0);

fn act_mac_hex(s:ints, b:int) -> ints =
  let hv = hex_val(b) in
  let hg = r(s, 1007) in
  let ml = r(s, 1002) in
  let cv = r(s, 1005) in
  let s1 = w(s, 1002, ml + 1) in
  let s2 = w(s1, 1007, hg + 1) in
  w(s2, 1005, cv * 16 + hv);

fn act_mac_colon(s:ints) -> ints =
  let ml = r(s, 1002) in
  let col = r(s, 1006) in
  let cv = r(s, 1005) in
  let mh = r(s, 1003) in
  let mlo = r(s, 1004) in
  let nh = col < 3 ? (mh * 256 + cv) : mh in
  let nlo = col >= 3 ? (mlo * 256 + cv) : mlo in
  let s1 = w(s, 1002, ml + 1) in
  let s2 = w(s1, 1006, col + 1) in
  let s3 = w(s2, 1007, 0) in
  let s4 = w(s3, 1005, 0) in
  let s5 = w(s4, 1003, nh) in
  w(s5, 1004, nlo);

fn act_mac_done_ws(s:ints) -> ints =
  let cv = r(s, 1005) in
  let mlo = r(s, 1004) in
  let s1 = w(s, 1004, mlo * 256 + cv) in
  w(s1, 1001, 2);

fn act_ipv4_step(s:ints, b:int) -> ints =
  let octs = r(s, 1017) in
  let cur = r(s, 1018) in
  let dig = r(s, 1019) in
  let is_d = is_digit(b) in
  let is_dot = b == 46 ? 1 : 0 in
  let s1 = (is_d == 1 && dig == 1 && cur == 0) ? w(s, 1020, 1) : s in
  let s2 = is_d == 1 ? w(s1, 1018, cur * 10 + (b - 48)) : s1 in
  let s3 = is_d == 1 ? w(s2, 1019, dig + 1) : s2 in
  let s4 = (is_d == 1 && (dig + 1) > 3) ? w(s3, 1021, 1) : s3 in
  let s5 = (is_dot == 1 && (dig == 0 || cur > 255)) ? w(s4, 1021, 1) : s4 in
  let s6 = is_dot == 1 ? w(s5, 1017, octs + 1) : s5 in
  let s7 = is_dot == 1 ? w(s6, 1018, 0) : s6 in
  is_dot == 1 ? w(s7, 1019, 0) : s7;

fn act_tgt_byte(s:ints, b:int) -> ints =
  let tl = r(s, 1008) in
  let lb = to_lower(b) in
  let prev = r(s, 1010) in
  let prev_dot = r(s, 1022) in
  let h0 = r(s, 1012) in
  let h1 = (h0 * 131 + lb) % 1073741823 in
  let s1 = w(s, 1001, 3) in
  let s2 = w(s1, 1008, tl + 1) in
  let s3 = tl == 0 ? w(s2, 1009, b) : s2 in
  let s4 = w(s3, 1010, b) in
  let s5 = w(s4, 1012, h1) in
  let is_nd = (is_digit(b) == 1 || b == 46) ? 1 : 0 in
  let s6 = is_nd == 0 ? w(s5, 1011, 0) : s5 in
  let s7 = (b == 46 && prev_dot == 1) ? w(s6, 1023, 1) : s6 in
  let s8 = (b == 45 && prev_dot == 1) ? w(s7, 1024, 1) : s7 in
  let s9 = (b == 46 && prev == 45) ? w(s8, 1024, 1) : s8 in
  let s10 = w(s9, 1022, b == 46 ? 1 : 0) in
  act_ipv4_step(s10, b);

fn act_after_tgt_ws(s:ints) -> ints = w(s, 1001, 4);

// Pure int byte classifier (ZERO mutation inside)
fn byte_act(s:ints, b:int) -> int =
  let err = r(s, 1013) in
  let ph = r(s, 1001) in
  let pcr = r(s, 1015) in
  let ml = r(s, 1002) in
  let mcol = r(s, 1006) in
  let mhg = r(s, 1007) in
  let tl = r(s, 1008) in
  err != 0 ? 0 :
  (pcr == 1 && b != 10) ? 1 :
  b == 13 ? 2 :
  b == 10 ? 3 :
  is_ctrl_bad(b) == 1 ? 1 :
  ph == 5 ? 0 :
  b == 35 ? ((ph == 0 || ph == 2 || ph == 4) ? 4 : (ph == 1 ? 9 : 12)) :
  ph == 0 ? (is_ws(b) == 1 ? 0 : (is_hex(b) == 1 ? 5 : 9)) :
  ph == 1 ? (
    is_ws(b) == 1 ? ((ml == 17 && mcol == 5 && mhg == 2) ? 8 : 9) :
    b == 58 ? ((mhg == 2 && mcol < 5) ? 7 : 9) :
    (is_hex(b) == 1 && mhg < 2 && ml < 17) ? 6 : 9
  ) :
  ph == 2 ? (is_ws(b) == 1 ? 0 : (is_tgt_char(b) == 1 ? 10 : 12)) :
  ph == 3 ? (is_ws(b) == 1 ? 11 : ((is_tgt_char(b) == 1 && tl < 63) ? 10 : 12)) :
  ph == 4 ? (is_ws(b) == 1 ? 0 : 13) : 0;

fn do_act(s:ints, b:int, act:int) -> ints =
  let s1 = act == 1 ? act_set_err(s, 2) : s in
  let s2 = act == 2 ? act_cr(s1) : s1 in
  let s3 = act == 3 ? act_lf(s2) : s2 in
  let s4 = act == 4 ? act_comment(s3) : s3 in
  let s5 = act == 5 ? act_start_mac(s4, b) : s4 in
  let s6 = act == 6 ? act_mac_hex(s5, b) : s5 in
  let s7 = act == 7 ? act_mac_colon(s6) : s6 in
  let s8 = act == 8 ? act_mac_done_ws(s7) : s7 in
  let s9 = act == 9 ? act_set_err(s8, 3) : s8 in
  let s10 = act == 10 ? act_tgt_byte(s9, b) : s9 in
  let s11 = act == 11 ? act_after_tgt_ws(s10) : s10 in
  let s12 = act == 12 ? act_set_err(s11, 4) : s11 in
  act == 13 ? act_set_err(s12, 5) : s12;

fn scan_byte(s:ints, i:int) -> ints =
  let b = r(s, i) in
  let act = byte_act(s, b) in
  do_act(s, b, act);

fn finalize_doc(s:ints) -> ints =
  let s1 = (r(s, 1015) == 1 && r(s, 1013) == 0) ? w(s, 1013, 2) : s in
  r(s1, 1013) == 0 ? commit_line(s1) : s1;

fn run_validate(s:ints, n:int) -> ints =
  let g = r(s, 1016) + 1 in
  let s0 = w(s, 1016, g) in
  let s1 = w(s0, 1000, n) in
  let s2 = w(s1, 1013, 0) in
  let s3 = w(s2, 1014, 0) in
  let s4 = w(s3, 1015, 0) in
  let s5 = reset_line(s4) in
  (n < 1 || n > 512) ? w(s5, 1013, 1) :
  finalize_doc(iterate(scan_byte, n, s5));

// Compact buffer writers
fn w4(s:ints, p:int, a:int, b:int, c:int, d:int) -> ints =
  let s1 = w(s, p, a) in
  let s2 = w(s1, p + 1, b) in
  let s3 = w(s2, p + 2, c) in
  w(s3, p + 3, d);

fn wmac(s:ints, p:int, d0:int, d1:int, d2:int, d3:int, d4:int, d5:int, d6:int, d7:int, d8:int, d9:int, d10:int, d11:int) -> ints =
  let s1 = w(s, p, d0) in
  let s2 = w(s1, p + 1, d1) in
  let s3 = w(s2, p + 2, 58) in
  let s4 = w(s3, p + 3, d2) in
  let s5 = w(s4, p + 4, d3) in
  let s6 = w(s5, p + 5, 58) in
  let s7 = w(s6, p + 6, d4) in
  let s8 = w(s7, p + 7, d5) in
  let s9 = w(s8, p + 8, 58) in
  let s10 = w(s9, p + 9, d6) in
  let s11 = w(s10, p + 10, d7) in
  let s12 = w(s11, p + 11, 58) in
  let s13 = w(s12, p + 12, d8) in
  let s14 = w(s13, p + 13, d9) in
  let s15 = w(s14, p + 14, 58) in
  let s16 = w(s15, p + 15, d10) in
  w(s16, p + 16, d11);

fn w_mac_std(s:ints, p:int, x:int, y:int) -> ints =
  wmac(s, p, 48,48, 49,49, 50,50, 51,51, 52,52, x,y);

fn w_entry_std(s:ints, p:int, x:int, y:int) -> ints =
  let s1 = w_mac_std(s, p, x, y) in
  let s2 = w(s1, p + 17, 32) in
  let s3 = w4(s2, p + 18, 110, 111, 100, x) in
  w(s3, p + 22, 10);

fn w_ip1(s:ints, p:int) -> ints =
  w4(w4(s, p, 49, 48, 46, 48), p + 4, 46, 48, 46, 49);

fn w_ip2(s:ints, p:int) -> ints =
  w4(w4(s, p, 49, 48, 46, 48), p + 4, 46, 48, 46, 50);

fn rec(s:ints, tid:int, n:int, exp:int) -> ints =
  let s1 = run_validate(s, n) in
  let got = r(s1, 1013) in
  let ok = got == exp ? 1 : 0 in
  let s2 = w(s1, 16010 + tid, got) in
  let s3 = w(s2, 16060 + tid, ok) in
  w(s3, 16110 + tid, exp);

// Positive tests 0..19
fn t00_09(s:ints) -> ints =
  let s0 = rec(w(w4(w(w_mac_std(s,0,53,53),17,32),18,104,111,115,116),22,10), 0, 23, 0) in
  let s1 = rec(w(w4(w(wmac(s0,0,97,97,98,98,99,99,100,100,101,101,102,102),17,9),18,115,114,118,49),22,10), 1, 23, 0) in
  let s2 = rec(w(w_ip1(w(wmac(s1,0,65,65,66,66,67,67,68,68,69,69,70,70),17,32),18),26,10), 2, 27, 0) in
  let s3 = rec(w4(w(w_mac_std(s2,0,53,55),17,32),18,115,114,118,49), 3, 22, 0) in
  let s4 = rec(w(w(w4(w(w_mac_std(s3,0,53,53),17,32),18,115,114,118,49),22,13),23,10), 4, 24, 0) in
  let s5 = rec(w(w4(w(s4,0,35),1,104,111,115,116),5,10), 5, 6, 0) in
  let s6 = rec(w(w4(w(w_mac_std(w(w(s5,0,35),1,10),2,53,53),19,32),20,115,114,118,49),24,10), 6, 25, 0) in
  let s7 = rec(w4(w4(w(w_mac_std(s6,0,53,53),17,32),18,115,114,118,49),22,32,35,120,10), 7, 26, 0) in
  let s8 = rec(w_entry_std(w_entry_std(s7,0,48,49),23,49,50), 8, 46, 0) in
  rec(w4(w(w_mac_std(s8,0,53,53),17,32),18,97,46,98,10), 9, 22, 0);

fn t10_19(s:ints) -> ints =
  let s10 = rec(w4(w(w_mac_std(s,0,53,53),17,32),18,119,45,49,10), 10, 22, 0) in
  let s11 = rec(w(w(w4(w(w_mac_std(w(w(s10,0,32),1,9),2,53,53),19,32),20,115,114,118,49),24,32),25,10), 11, 26, 0) in
  let s12 = rec(w4(w4(w(wmac(s11,0,102,102,102,102,102,102,102,102,102,102,102,102),17,32),18,48,46,48,46),22,48,46,48,10), 12, 26, 0) in
  let s13 = rec(w4(w4(w4(w4(w(wmac(s12,0,48,48,48,48,48,48,48,48,48,48,48,48),17,32),18,50,53,53,46),22,50,53,53,46),26,50,53,53,46),30,50,53,53,10), 13, 34, 0) in
  let s14 = rec(w(w_ip2(w(wmac(s13,0,48,49,50,51,52,53,54,55,56,57,97,66),17,32),18),26,10), 14, 27, 0) in
  let s15 = rec(w(w(w(w_mac_std(s14,0,53,53),17,32),18,97),19,10), 15, 20, 0) in
  let s16 = rec(w(w(w(w_mac_std(s15,0,53,53),17,32),18,65),19,10), 16, 20, 0) in
  let s17 = rec(w4(w4(w(w_mac_std(s16,0,53,53),17,32),18,97,46,98,46),22,99,46,100,10), 17, 26, 0) in
  let s18 = rec(w(w(s17,0,10),1,10), 18, 2, 0) in
  rec(w_entry_std(w_entry_std(w_entry_std(w_entry_std(s18,0,48,49),23,49,50),46,50,51),69,51,52), 19, 92, 0);

// Negative tests 20..31
fn t20_31(s:ints) -> ints =
  let s20 = rec(s, 20, 0, 1) in
  let s21 = rec(s20, 21, 513, 1) in
  let s22 = rec(w4(w(w_mac_std(s21,0,53,53),17,0),18,115,114,118,49), 22, 22, 2) in
  let s23 = rec(w(w4(w(w_mac_std(s22,0,53,53),17,32),18,115,114,118,49),22,127), 23, 23, 2) in
  let s24 = rec(w4(w(w_mac_std(s23,0,53,53),17,13),18,115,114,118,49), 24, 22, 2) in
  let s25 = rec(w(w4(w(w_mac_std(s24,0,53,53),17,32),18,115,114,118,49),22,13), 25, 23, 2) in
  let s26 = rec(w4(w(w_mac_std(s25,0,53,103),17,32),18,115,114,118,49), 26, 22, 3) in
  let s27 = rec(w4(w4(s26,0,48,48,58,49),4,49,32,115,10), 27, 8, 3) in
  let s28 = rec(w(w(w(w_mac_std(s27,0,53,53),17,58),18,48),19,48), 28, 20, 3) in
  let s29 = rec(w4(w(w(w_mac_std(s28,0,53,53),2,45),17,32),18,115,114,118,49), 29, 22, 3) in
  let s30 = rec(w(w(w_mac_std(s29,0,53,53),17,32),18,10), 30, 19, 9) in
  rec(w4(w(w_mac_std(s30,0,53,53),17,32),18,45,97,98,10), 31, 22, 4);

// Negative tests 32..43
fn t32_43(s:ints) -> ints =
  let s32 = rec(w4(w(w_mac_std(s,0,53,53),17,32),18,97,98,45,10), 32, 22, 4) in
  let s33 = rec(w4(w(w_mac_std(s32,0,53,53),17,32),18,46,97,98,10), 33, 22, 4) in
  let s34 = rec(w(w4(w(w_mac_std(s33,0,53,53),17,32),18,97,46,46,98),22,10), 34, 23, 4) in
  let s35 = rec(w4(w(w_mac_std(s34,0,53,53),17,32),18,97,95,98,10), 35, 22, 4) in
  let s36 = rec(w(w4(w4(w(w_mac_std(s35,0,53,53),17,32),18,57,57,57,46),22,48,46,48,46),26,49), 36, 27, 4) in
  let s37 = rec(w4(w4(w(w_mac_std(s36,0,53,53),17,32),18,48,49,46,48),22,46,48,46,49), 37, 26, 4) in
  let s38 = rec(w(w4(w(w_mac_std(s37,0,53,53),17,32),18,49,48,46,48),22,10), 38, 23, 4) in
  let s39 = rec(w4(w(w4(w(w_mac_std(s38,0,53,53),17,32),18,115,114,118,49),22,32),23,115,114,118,50), 39, 27, 5) in
  let a40 = w(w4(w(w_mac_std(s39,0,53,53),17,32),18,115,114,118,49),22,10) in
  let s40 = rec(w(w4(w(w_mac_std(a40,23,53,53),40,32),41,115,114,118,50),45,10), 40, 46, 6) in
  let a41 = w(w4(w(w_mac_std(s40,0,53,53),17,32),18,115,114,118,49),22,10) in
  let s41 = rec(w(w4(w(w_mac_std(a41,23,53,54),40,32),41,115,114,118,49),45,10), 41, 46, 7) in
  let a42 = w(w4(w(w_mac_std(s41,0,53,53),17,32),18,115,114,118,49),22,10) in
  let s42 = rec(w(w4(w(w_mac_std(a42,23,53,54),40,32),41,83,82,86,49),45,10), 42, 46, 7) in
  rec(w(w4(w(w_mac_std(s42,0,53,53),17,32),18,97,46,45,98),22,10), 43, 23, 4);

fn sum_step(s:ints, i:int) -> ints =
  let ok = r(s, 16060 + i) in
  let passed = r(s, 16001) in
  let ff = r(s, 16003) in
  let ga = r(s, 16004) in
  let gb = r(s, 16005) in
  let s1 = w(s, 16001, passed + ok) in
  let s2 = w(s1, 16003, (ok == 0 && ff == 0) ? (i + 1) : ff) in
  let s3 = w(s2, 16004, (i < 20 && ok == 1) ? (ga + 1) : ga) in
  w(s3, 16005, (i >= 20 && ok == 0) ? 0 : gb);

fn main(s:ints) -> ints =
  let s0 = t00_09(s) in
  let s1 = t10_19(s0) in
  let s2 = t20_31(s1) in
  let s3 = t32_43(s2) in
  let u0 = w(s3, 16000, 0) in
  let u1 = w(u0, 16001, 0) in
  let u2 = w(u1, 16002, 44) in
  let u3 = w(u2, 16003, 0) in
  let u4 = w(u3, 16004, 0) in
  let u5 = w(u4, 16005, 1) in
  let u6 = w(u5, 16006, 1163151442) in
  let u7 = iterate(sum_step, 44, u6) in
  let passed = r(u7, 16001) in
  w(u7, 16000, passed == 44 ? 1 : 0);
