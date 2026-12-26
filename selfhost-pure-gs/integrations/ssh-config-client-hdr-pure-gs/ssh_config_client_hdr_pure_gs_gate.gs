// ssh_config_client_hdr_pure_gs_gate.gs
// Pure-GS zero-libc OpenSSH client ssh_config directive & safety validator.
// Single-pass flat iterate parser (zero nested iterate).
// Output header at s[0..4]: MAGIC=0x53534843 ("SSHC"), PASS, FAIL, TOTAL, ALL_OK.
// Scratch: s[10]=code, s[11]=len, s[12]=ctrl_bad, s[13]=line_start, s[14]=has_host,
//          s[15]=err_code, s[16]=key_lo, s[17]=key_hi, s[18]=val_lo, s[19]=val_hi,
//          s[20]=state (0=lead_ws,1=in_key,2=mid_ws,3=in_val),
//          s[21]=num_ok, s[22]=num_val, s[23]=shell_bad.
// Per-case actual status at s[100..143]. Scratch config buffer at s[1000..1511].

fn b(s: ints, idx: int) -> int = ints_get(s, 1000 + idx, 0) & 255;

fn setb(s: ints, idx: int, v: int) -> ints = ints_set(s, 1000 + idx, v & 255);

fn clear_step(s: ints, i: int, _p: int) -> ints = setb(s, i, 0);

fn clear_buf(s: ints, n: int) -> ints = iterate(clear_step, n, s, 0);

fn is_ws(c: int) -> int = c == 32 ? 1 : (c == 9 ? 1 : 0);

fn is_digit(c: int) -> int = c >= 48 ? (c <= 57 ? 1 : 0) : 0;

fn is_ctrl_bad(c: int) -> int =
  c == 127 ? 1 :
  c < 32 ? ((c == 9 ? 1 : (c == 10 ? 1 : (c == 13 ? 1 : 0))) == 1 ? 0 : 1) : 0;

fn k_host(s: ints, off: int, end_off: int) -> int =
  (end_off - off) != 4 ? 0 :
  b(s, off + 0) != 72 ? 0 :
  b(s, off + 1) != 111 ? 0 :
  b(s, off + 2) != 115 ? 0 :
  b(s, off + 3) != 116 ? 0 : 1;

fn k_hostname(s: ints, off: int, end_off: int) -> int =
  (end_off - off) != 8 ? 0 :
  b(s, off + 0) != 72 ? 0 :
  b(s, off + 1) != 111 ? 0 :
  b(s, off + 2) != 115 ? 0 :
  b(s, off + 3) != 116 ? 0 :
  b(s, off + 4) != 78 ? 0 :
  b(s, off + 5) != 97 ? 0 :
  b(s, off + 6) != 109 ? 0 :
  b(s, off + 7) != 101 ? 0 : 1;

fn k_port(s: ints, off: int, end_off: int) -> int =
  (end_off - off) != 4 ? 0 :
  b(s, off + 0) != 80 ? 0 :
  b(s, off + 1) != 111 ? 0 :
  b(s, off + 2) != 114 ? 0 :
  b(s, off + 3) != 116 ? 0 : 1;

fn k_user(s: ints, off: int, end_off: int) -> int =
  (end_off - off) != 4 ? 0 :
  b(s, off + 0) != 85 ? 0 :
  b(s, off + 1) != 115 ? 0 :
  b(s, off + 2) != 101 ? 0 :
  b(s, off + 3) != 114 ? 0 : 1;

fn k_idfile(s: ints, off: int, end_off: int) -> int =
  (end_off - off) != 12 ? 0 :
  b(s, off + 0) != 73 ? 0 :
  b(s, off + 1) != 100 ? 0 :
  b(s, off + 2) != 101 ? 0 :
  b(s, off + 3) != 110 ? 0 :
  b(s, off + 4) != 116 ? 0 :
  b(s, off + 5) != 105 ? 0 :
  b(s, off + 6) != 116 ? 0 :
  b(s, off + 7) != 121 ? 0 :
  b(s, off + 8) != 70 ? 0 :
  b(s, off + 9) != 105 ? 0 :
  b(s, off + 10) != 108 ? 0 :
  b(s, off + 11) != 101 ? 0 : 1;

fn k_idonly(s: ints, off: int, end_off: int) -> int =
  (end_off - off) != 14 ? 0 :
  b(s, off + 0) != 73 ? 0 :
  b(s, off + 1) != 100 ? 0 :
  b(s, off + 2) != 101 ? 0 :
  b(s, off + 3) != 110 ? 0 :
  b(s, off + 4) != 116 ? 0 :
  b(s, off + 5) != 105 ? 0 :
  b(s, off + 6) != 116 ? 0 :
  b(s, off + 7) != 105 ? 0 :
  b(s, off + 8) != 101 ? 0 :
  b(s, off + 9) != 115 ? 0 :
  b(s, off + 10) != 79 ? 0 :
  b(s, off + 11) != 110 ? 0 :
  b(s, off + 12) != 108 ? 0 :
  b(s, off + 13) != 121 ? 0 : 1;

fn k_proxyjump(s: ints, off: int, end_off: int) -> int =
  (end_off - off) != 9 ? 0 :
  b(s, off + 0) != 80 ? 0 :
  b(s, off + 1) != 114 ? 0 :
  b(s, off + 2) != 111 ? 0 :
  b(s, off + 3) != 120 ? 0 :
  b(s, off + 4) != 121 ? 0 :
  b(s, off + 5) != 74 ? 0 :
  b(s, off + 6) != 117 ? 0 :
  b(s, off + 7) != 109 ? 0 :
  b(s, off + 8) != 112 ? 0 : 1;

fn k_stricthk(s: ints, off: int, end_off: int) -> int =
  (end_off - off) != 21 ? 0 :
  b(s, off + 0) != 83 ? 0 :
  b(s, off + 1) != 116 ? 0 :
  b(s, off + 2) != 114 ? 0 :
  b(s, off + 3) != 105 ? 0 :
  b(s, off + 4) != 99 ? 0 :
  b(s, off + 5) != 116 ? 0 :
  b(s, off + 6) != 72 ? 0 :
  b(s, off + 7) != 111 ? 0 :
  b(s, off + 8) != 115 ? 0 :
  b(s, off + 9) != 116 ? 0 :
  b(s, off + 10) != 75 ? 0 :
  b(s, off + 11) != 101 ? 0 :
  b(s, off + 12) != 121 ? 0 :
  b(s, off + 13) != 67 ? 0 :
  b(s, off + 14) != 104 ? 0 :
  b(s, off + 15) != 101 ? 0 :
  b(s, off + 16) != 99 ? 0 :
  b(s, off + 17) != 107 ? 0 :
  b(s, off + 18) != 105 ? 0 :
  b(s, off + 19) != 110 ? 0 :
  b(s, off + 20) != 103 ? 0 : 1;

fn k_sai(s: ints, off: int, end_off: int) -> int =
  (end_off - off) != 19 ? 0 :
  b(s, off + 0) != 83 ? 0 :
  b(s, off + 1) != 101 ? 0 :
  b(s, off + 2) != 114 ? 0 :
  b(s, off + 3) != 118 ? 0 :
  b(s, off + 4) != 101 ? 0 :
  b(s, off + 5) != 114 ? 0 :
  b(s, off + 6) != 65 ? 0 :
  b(s, off + 7) != 108 ? 0 :
  b(s, off + 8) != 105 ? 0 :
  b(s, off + 9) != 118 ? 0 :
  b(s, off + 10) != 101 ? 0 :
  b(s, off + 11) != 73 ? 0 :
  b(s, off + 12) != 110 ? 0 :
  b(s, off + 13) != 116 ? 0 :
  b(s, off + 14) != 101 ? 0 :
  b(s, off + 15) != 114 ? 0 :
  b(s, off + 16) != 118 ? 0 :
  b(s, off + 17) != 97 ? 0 :
  b(s, off + 18) != 108 ? 0 : 1;

fn k_sacm(s: ints, off: int, end_off: int) -> int =
  (end_off - off) != 19 ? 0 :
  b(s, off + 0) != 83 ? 0 :
  b(s, off + 1) != 101 ? 0 :
  b(s, off + 2) != 114 ? 0 :
  b(s, off + 3) != 118 ? 0 :
  b(s, off + 4) != 101 ? 0 :
  b(s, off + 5) != 114 ? 0 :
  b(s, off + 6) != 65 ? 0 :
  b(s, off + 7) != 108 ? 0 :
  b(s, off + 8) != 105 ? 0 :
  b(s, off + 9) != 118 ? 0 :
  b(s, off + 10) != 101 ? 0 :
  b(s, off + 11) != 67 ? 0 :
  b(s, off + 12) != 111 ? 0 :
  b(s, off + 13) != 117 ? 0 :
  b(s, off + 14) != 110 ? 0 :
  b(s, off + 15) != 116 ? 0 :
  b(s, off + 16) != 77 ? 0 :
  b(s, off + 17) != 97 ? 0 :
  b(s, off + 18) != 120 ? 0 : 1;

fn k_fwdagent(s: ints, off: int, end_off: int) -> int =
  (end_off - off) != 12 ? 0 :
  b(s, off + 0) != 70 ? 0 :
  b(s, off + 1) != 111 ? 0 :
  b(s, off + 2) != 114 ? 0 :
  b(s, off + 3) != 119 ? 0 :
  b(s, off + 4) != 97 ? 0 :
  b(s, off + 5) != 114 ? 0 :
  b(s, off + 6) != 100 ? 0 :
  b(s, off + 7) != 65 ? 0 :
  b(s, off + 8) != 103 ? 0 :
  b(s, off + 9) != 101 ? 0 :
  b(s, off + 10) != 110 ? 0 :
  b(s, off + 11) != 116 ? 0 : 1;

fn k_comp(s: ints, off: int, end_off: int) -> int =
  (end_off - off) != 11 ? 0 :
  b(s, off + 0) != 67 ? 0 :
  b(s, off + 1) != 111 ? 0 :
  b(s, off + 2) != 109 ? 0 :
  b(s, off + 3) != 112 ? 0 :
  b(s, off + 4) != 114 ? 0 :
  b(s, off + 5) != 101 ? 0 :
  b(s, off + 6) != 115 ? 0 :
  b(s, off + 7) != 115 ? 0 :
  b(s, off + 8) != 105 ? 0 :
  b(s, off + 9) != 111 ? 0 :
  b(s, off + 10) != 110 ? 0 : 1;

fn k_ctrlm(s: ints, off: int, end_off: int) -> int =
  (end_off - off) != 13 ? 0 :
  b(s, off + 0) != 67 ? 0 :
  b(s, off + 1) != 111 ? 0 :
  b(s, off + 2) != 110 ? 0 :
  b(s, off + 3) != 116 ? 0 :
  b(s, off + 4) != 114 ? 0 :
  b(s, off + 5) != 111 ? 0 :
  b(s, off + 6) != 108 ? 0 :
  b(s, off + 7) != 77 ? 0 :
  b(s, off + 8) != 97 ? 0 :
  b(s, off + 9) != 115 ? 0 :
  b(s, off + 10) != 116 ? 0 :
  b(s, off + 11) != 101 ? 0 :
  b(s, off + 12) != 114 ? 0 : 1;

fn k_ctrlp(s: ints, off: int, end_off: int) -> int =
  (end_off - off) != 11 ? 0 :
  b(s, off + 0) != 67 ? 0 :
  b(s, off + 1) != 111 ? 0 :
  b(s, off + 2) != 110 ? 0 :
  b(s, off + 3) != 116 ? 0 :
  b(s, off + 4) != 114 ? 0 :
  b(s, off + 5) != 111 ? 0 :
  b(s, off + 6) != 108 ? 0 :
  b(s, off + 7) != 80 ? 0 :
  b(s, off + 8) != 97 ? 0 :
  b(s, off + 9) != 116 ? 0 :
  b(s, off + 10) != 104 ? 0 : 1;

fn v_yes(s: ints, off: int, end_off: int) -> int =
  (end_off - off) != 3 ? 0 :
  b(s, off + 0) != 121 ? 0 :
  b(s, off + 1) != 101 ? 0 :
  b(s, off + 2) != 115 ? 0 : 1;

fn v_no(s: ints, off: int, end_off: int) -> int =
  (end_off - off) != 2 ? 0 :
  b(s, off + 0) != 110 ? 0 :
  b(s, off + 1) != 111 ? 0 : 1;

fn v_auto(s: ints, off: int, end_off: int) -> int =
  (end_off - off) != 4 ? 0 :
  b(s, off + 0) != 97 ? 0 :
  b(s, off + 1) != 117 ? 0 :
  b(s, off + 2) != 116 ? 0 :
  b(s, off + 3) != 111 ? 0 : 1;

fn v_autoask(s: ints, off: int, end_off: int) -> int =
  (end_off - off) != 7 ? 0 :
  b(s, off + 0) != 97 ? 0 :
  b(s, off + 1) != 117 ? 0 :
  b(s, off + 2) != 116 ? 0 :
  b(s, off + 3) != 111 ? 0 :
  b(s, off + 4) != 97 ? 0 :
  b(s, off + 5) != 115 ? 0 :
  b(s, off + 6) != 107 ? 0 : 1;

fn v_ask(s: ints, off: int, end_off: int) -> int =
  (end_off - off) != 3 ? 0 :
  b(s, off + 0) != 97 ? 0 :
  b(s, off + 1) != 115 ? 0 :
  b(s, off + 2) != 107 ? 0 : 1;

fn v_acceptnew(s: ints, off: int, end_off: int) -> int =
  (end_off - off) != 10 ? 0 :
  b(s, off + 0) != 97 ? 0 :
  b(s, off + 1) != 99 ? 0 :
  b(s, off + 2) != 99 ? 0 :
  b(s, off + 3) != 101 ? 0 :
  b(s, off + 4) != 112 ? 0 :
  b(s, off + 5) != 116 ? 0 :
  b(s, off + 6) != 45 ? 0 :
  b(s, off + 7) != 110 ? 0 :
  b(s, off + 8) != 101 ? 0 :
  b(s, off + 9) != 119 ? 0 : 1;

fn p_comment(s: ints, off: int) -> ints =
  let s = setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(s, off + 0, 35), off + 1, 32), off + 2, 79), off + 3, 112), off + 4, 101), off + 5, 110), off + 6, 83), off + 7, 83), off + 8, 72), off + 9, 32), off + 10, 99), off + 11, 108) in
  setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(s, off + 12, 105), off + 13, 101), off + 14, 110), off + 15, 116), off + 16, 32), off + 17, 99), off + 18, 111), off + 19, 110), off + 20, 102), off + 21, 105), off + 22, 103), off + 23, 10);

fn p_host(s: ints, off: int) -> ints =
  setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(s, off + 0, 72), off + 1, 111), off + 2, 115), off + 3, 116), off + 4, 32), off + 5, 112), off + 6, 114), off + 7, 111), off + 8, 100), off + 9, 10);

fn p_host_crlf(s: ints, off: int) -> ints =
  setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(s, off + 0, 72), off + 1, 111), off + 2, 115), off + 3, 116), off + 4, 32), off + 5, 112), off + 6, 114), off + 7, 111), off + 8, 100), off + 9, 13), off + 10, 10);

fn p_host_noval(s: ints, off: int) -> ints =
  setb(setb(setb(setb(setb(s, off + 0, 72), off + 1, 111), off + 2, 115), off + 3, 116), off + 4, 10);

fn p_hn(s: ints, off: int) -> ints =
  let s = setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(s, off + 0, 32), off + 1, 32), off + 2, 72), off + 3, 111), off + 4, 115), off + 5, 116), off + 6, 78), off + 7, 97), off + 8, 109), off + 9, 101), off + 10, 32), off + 11, 115) in
  let s = setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(s, off + 12, 114), off + 13, 118), off + 14, 46), off + 15, 101), off + 16, 120), off + 17, 97), off + 18, 109), off + 19, 112), off + 20, 108), off + 21, 101), off + 22, 46), off + 23, 99) in
  setb(setb(setb(s, off + 24, 111), off + 25, 109), off + 26, 10);

fn p_hn_noval(s: ints, off: int) -> ints =
  let s = setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(s, off + 0, 32), off + 1, 32), off + 2, 72), off + 3, 111), off + 4, 115), off + 5, 116), off + 6, 78), off + 7, 97), off + 8, 109), off + 9, 101), off + 10, 32), off + 11, 32) in
  setb(setb(s, off + 12, 32), off + 13, 10);

fn p_hn_semi(s: ints, off: int) -> ints =
  let s = setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(s, off + 0, 32), off + 1, 32), off + 2, 72), off + 3, 111), off + 4, 115), off + 5, 116), off + 6, 78), off + 7, 97), off + 8, 109), off + 9, 101), off + 10, 32), off + 11, 97) in
  setb(setb(setb(setb(s, off + 12, 59), off + 13, 105), off + 14, 100), off + 15, 10);

fn p_hn_pipe(s: ints, off: int) -> ints =
  let s = setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(s, off + 0, 32), off + 1, 32), off + 2, 72), off + 3, 111), off + 4, 115), off + 5, 116), off + 6, 78), off + 7, 97), off + 8, 109), off + 9, 101), off + 10, 32), off + 11, 97) in
  setb(setb(setb(setb(setb(s, off + 12, 124), off + 13, 99), off + 14, 97), off + 15, 116), off + 16, 10);

fn p_hn_and(s: ints, off: int) -> ints =
  let s = setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(s, off + 0, 32), off + 1, 32), off + 2, 72), off + 3, 111), off + 4, 115), off + 5, 116), off + 6, 78), off + 7, 97), off + 8, 109), off + 9, 101), off + 10, 32), off + 11, 97) in
  setb(setb(setb(setb(setb(s, off + 12, 38), off + 13, 38), off + 14, 105), off + 15, 100), off + 16, 10);

fn p_hn_bt(s: ints, off: int) -> ints =
  let s = setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(s, off + 0, 32), off + 1, 32), off + 2, 72), off + 3, 111), off + 4, 115), off + 5, 116), off + 6, 78), off + 7, 97), off + 8, 109), off + 9, 101), off + 10, 32), off + 11, 96) in
  setb(setb(setb(setb(s, off + 12, 105), off + 13, 100), off + 14, 96), off + 15, 10);

fn p_hn_sub(s: ints, off: int) -> ints =
  let s = setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(s, off + 0, 32), off + 1, 32), off + 2, 72), off + 3, 111), off + 4, 115), off + 5, 116), off + 6, 78), off + 7, 97), off + 8, 109), off + 9, 101), off + 10, 32), off + 11, 36) in
  setb(setb(setb(setb(setb(s, off + 12, 40), off + 13, 105), off + 14, 100), off + 15, 41), off + 16, 10);

fn p_user(s: ints, off: int) -> ints =
  let s = setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(s, off + 0, 32), off + 1, 32), off + 2, 85), off + 3, 115), off + 4, 101), off + 5, 114), off + 6, 32), off + 7, 100), off + 8, 101), off + 9, 112), off + 10, 108), off + 11, 111) in
  setb(setb(s, off + 12, 121), off + 13, 10);

fn p_user_semi(s: ints, off: int) -> ints =
  let s = setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(s, off + 0, 32), off + 1, 32), off + 2, 85), off + 3, 115), off + 4, 101), off + 5, 114), off + 6, 32), off + 7, 114), off + 8, 111), off + 9, 111), off + 10, 116), off + 11, 59) in
  setb(setb(setb(s, off + 12, 115), off + 13, 104), off + 14, 10);

fn p_user_sub(s: ints, off: int) -> ints =
  let s = setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(s, off + 0, 32), off + 1, 32), off + 2, 85), off + 3, 115), off + 4, 101), off + 5, 114), off + 6, 32), off + 7, 36), off + 8, 40), off + 9, 119), off + 10, 104), off + 11, 111) in
  setb(setb(setb(setb(setb(s, off + 12, 97), off + 13, 109), off + 14, 105), off + 15, 41), off + 16, 10);

fn p_port_22(s: ints, off: int) -> ints =
  setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(s, off + 0, 32), off + 1, 32), off + 2, 80), off + 3, 111), off + 4, 114), off + 5, 116), off + 6, 32), off + 7, 50), off + 8, 50), off + 9, 10);

fn p_port_1(s: ints, off: int) -> ints =
  setb(setb(setb(setb(setb(setb(setb(setb(setb(s, off + 0, 32), off + 1, 32), off + 2, 80), off + 3, 111), off + 4, 114), off + 5, 116), off + 6, 32), off + 7, 49), off + 8, 10);

fn p_port_max(s: ints, off: int) -> ints =
  let s = setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(s, off + 0, 32), off + 1, 32), off + 2, 80), off + 3, 111), off + 4, 114), off + 5, 116), off + 6, 32), off + 7, 54), off + 8, 53), off + 9, 53), off + 10, 51), off + 11, 53) in
  setb(s, off + 12, 10);

fn p_port_0(s: ints, off: int) -> ints =
  setb(setb(setb(setb(setb(setb(setb(setb(setb(s, off + 0, 32), off + 1, 32), off + 2, 80), off + 3, 111), off + 4, 114), off + 5, 116), off + 6, 32), off + 7, 48), off + 8, 10);

fn p_port_ovf(s: ints, off: int) -> ints =
  let s = setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(s, off + 0, 32), off + 1, 32), off + 2, 80), off + 3, 111), off + 4, 114), off + 5, 116), off + 6, 32), off + 7, 54), off + 8, 53), off + 9, 53), off + 10, 51), off + 11, 54) in
  setb(s, off + 12, 10);

fn p_port_alpha(s: ints, off: int) -> ints =
  setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(s, off + 0, 32), off + 1, 32), off + 2, 80), off + 3, 111), off + 4, 114), off + 5, 116), off + 6, 32), off + 7, 115), off + 8, 115), off + 9, 104), off + 10, 10);

fn p_port_noval(s: ints, off: int) -> ints =
  setb(setb(setb(setb(setb(setb(setb(s, off + 0, 32), off + 1, 32), off + 2, 80), off + 3, 111), off + 4, 114), off + 5, 116), off + 6, 10);

fn p_idfile(s: ints, off: int) -> ints =
  let s = setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(s, off + 0, 32), off + 1, 32), off + 2, 73), off + 3, 100), off + 4, 101), off + 5, 110), off + 6, 116), off + 7, 105), off + 8, 116), off + 9, 121), off + 10, 70), off + 11, 105) in
  let s = setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(s, off + 12, 108), off + 13, 101), off + 14, 32), off + 15, 126), off + 16, 47), off + 17, 46), off + 18, 115), off + 19, 115), off + 20, 104), off + 21, 47), off + 22, 105), off + 23, 100) in
  setb(setb(setb(setb(setb(setb(setb(setb(setb(s, off + 24, 95), off + 25, 101), off + 26, 100), off + 27, 50), off + 28, 53), off + 29, 53), off + 30, 49), off + 31, 57), off + 32, 10);

fn p_idonly_y(s: ints, off: int) -> ints =
  let s = setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(s, off + 0, 32), off + 1, 32), off + 2, 73), off + 3, 100), off + 4, 101), off + 5, 110), off + 6, 116), off + 7, 105), off + 8, 116), off + 9, 105), off + 10, 101), off + 11, 115) in
  setb(setb(setb(setb(setb(setb(setb(setb(setb(s, off + 12, 79), off + 13, 110), off + 14, 108), off + 15, 121), off + 16, 32), off + 17, 121), off + 18, 101), off + 19, 115), off + 20, 10);

fn p_idonly_n(s: ints, off: int) -> ints =
  let s = setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(s, off + 0, 32), off + 1, 32), off + 2, 73), off + 3, 100), off + 4, 101), off + 5, 110), off + 6, 116), off + 7, 105), off + 8, 116), off + 9, 105), off + 10, 101), off + 11, 115) in
  setb(setb(setb(setb(setb(setb(setb(setb(s, off + 12, 79), off + 13, 110), off + 14, 108), off + 15, 121), off + 16, 32), off + 17, 110), off + 18, 111), off + 19, 10);

fn p_idonly_bad(s: ints, off: int) -> ints =
  let s = setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(s, off + 0, 32), off + 1, 32), off + 2, 73), off + 3, 100), off + 4, 101), off + 5, 110), off + 6, 116), off + 7, 105), off + 8, 116), off + 9, 105), off + 10, 101), off + 11, 115) in
  setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(s, off + 12, 79), off + 13, 110), off + 14, 108), off + 15, 121), off + 16, 32), off + 17, 109), off + 18, 97), off + 19, 121), off + 20, 98), off + 21, 101), off + 22, 10);

fn p_pj(s: ints, off: int) -> ints =
  let s = setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(s, off + 0, 32), off + 1, 32), off + 2, 80), off + 3, 114), off + 4, 111), off + 5, 120), off + 6, 121), off + 7, 74), off + 8, 117), off + 9, 109), off + 10, 112), off + 11, 32) in
  let s = setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(s, off + 12, 98), off + 13, 97), off + 14, 115), off + 15, 116), off + 16, 105), off + 17, 111), off + 18, 110), off + 19, 46), off + 20, 101), off + 21, 120), off + 22, 97), off + 23, 109) in
  setb(setb(setb(setb(setb(setb(setb(setb(s, off + 24, 112), off + 25, 108), off + 26, 101), off + 27, 46), off + 28, 99), off + 29, 111), off + 30, 109), off + 31, 10);

fn p_pj_pipe(s: ints, off: int) -> ints =
  let s = setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(s, off + 0, 32), off + 1, 32), off + 2, 80), off + 3, 114), off + 4, 111), off + 5, 120), off + 6, 121), off + 7, 74), off + 8, 117), off + 9, 109), off + 10, 112), off + 11, 32) in
  setb(setb(setb(setb(setb(setb(setb(setb(s, off + 12, 106), off + 13, 117), off + 14, 109), off + 15, 112), off + 16, 124), off + 17, 110), off + 18, 99), off + 19, 10);

fn p_pj_bt(s: ints, off: int) -> ints =
  let s = setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(s, off + 0, 32), off + 1, 32), off + 2, 80), off + 3, 114), off + 4, 111), off + 5, 120), off + 6, 121), off + 7, 74), off + 8, 117), off + 9, 109), off + 10, 112), off + 11, 32) in
  setb(setb(setb(setb(setb(setb(setb(s, off + 12, 96), off + 13, 104), off + 14, 111), off + 15, 115), off + 16, 116), off + 17, 96), off + 18, 10);

fn p_pj_and(s: ints, off: int) -> ints =
  let s = setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(s, off + 0, 32), off + 1, 32), off + 2, 80), off + 3, 114), off + 4, 111), off + 5, 120), off + 6, 121), off + 7, 74), off + 8, 117), off + 9, 109), off + 10, 112), off + 11, 32) in
  setb(setb(setb(setb(setb(s, off + 12, 97), off + 13, 38), off + 14, 38), off + 15, 98), off + 16, 10);

fn p_shk_y(s: ints, off: int) -> ints =
  let s = setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(s, off + 0, 32), off + 1, 32), off + 2, 83), off + 3, 116), off + 4, 114), off + 5, 105), off + 6, 99), off + 7, 116), off + 8, 72), off + 9, 111), off + 10, 115), off + 11, 116) in
  let s = setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(s, off + 12, 75), off + 13, 101), off + 14, 121), off + 15, 67), off + 16, 104), off + 17, 101), off + 18, 99), off + 19, 107), off + 20, 105), off + 21, 110), off + 22, 103), off + 23, 32) in
  setb(setb(setb(setb(s, off + 24, 121), off + 25, 101), off + 26, 115), off + 27, 10);

fn p_shk_n(s: ints, off: int) -> ints =
  let s = setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(s, off + 0, 32), off + 1, 32), off + 2, 83), off + 3, 116), off + 4, 114), off + 5, 105), off + 6, 99), off + 7, 116), off + 8, 72), off + 9, 111), off + 10, 115), off + 11, 116) in
  let s = setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(s, off + 12, 75), off + 13, 101), off + 14, 121), off + 15, 67), off + 16, 104), off + 17, 101), off + 18, 99), off + 19, 107), off + 20, 105), off + 21, 110), off + 22, 103), off + 23, 32) in
  setb(setb(setb(s, off + 24, 110), off + 25, 111), off + 26, 10);

fn p_shk_ask(s: ints, off: int) -> ints =
  let s = setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(s, off + 0, 32), off + 1, 32), off + 2, 83), off + 3, 116), off + 4, 114), off + 5, 105), off + 6, 99), off + 7, 116), off + 8, 72), off + 9, 111), off + 10, 115), off + 11, 116) in
  let s = setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(s, off + 12, 75), off + 13, 101), off + 14, 121), off + 15, 67), off + 16, 104), off + 17, 101), off + 18, 99), off + 19, 107), off + 20, 105), off + 21, 110), off + 22, 103), off + 23, 32) in
  setb(setb(setb(setb(s, off + 24, 97), off + 25, 115), off + 26, 107), off + 27, 10);

fn p_shk_an(s: ints, off: int) -> ints =
  let s = setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(s, off + 0, 32), off + 1, 32), off + 2, 83), off + 3, 116), off + 4, 114), off + 5, 105), off + 6, 99), off + 7, 116), off + 8, 72), off + 9, 111), off + 10, 115), off + 11, 116) in
  let s = setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(s, off + 12, 75), off + 13, 101), off + 14, 121), off + 15, 67), off + 16, 104), off + 17, 101), off + 18, 99), off + 19, 107), off + 20, 105), off + 21, 110), off + 22, 103), off + 23, 32) in
  setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(s, off + 24, 97), off + 25, 99), off + 26, 99), off + 27, 101), off + 28, 112), off + 29, 116), off + 30, 45), off + 31, 110), off + 32, 101), off + 33, 119), off + 34, 10);

fn p_shk_bad(s: ints, off: int) -> ints =
  let s = setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(s, off + 0, 32), off + 1, 32), off + 2, 83), off + 3, 116), off + 4, 114), off + 5, 105), off + 6, 99), off + 7, 116), off + 8, 72), off + 9, 111), off + 10, 115), off + 11, 116) in
  let s = setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(s, off + 12, 75), off + 13, 101), off + 14, 121), off + 15, 67), off + 16, 104), off + 17, 101), off + 18, 99), off + 19, 107), off + 20, 105), off + 21, 110), off + 22, 103), off + 23, 32) in
  setb(setb(setb(setb(setb(setb(setb(s, off + 24, 105), off + 25, 103), off + 26, 110), off + 27, 111), off + 28, 114), off + 29, 101), off + 30, 10);

fn p_sai_ok(s: ints, off: int) -> ints =
  let s = setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(s, off + 0, 32), off + 1, 32), off + 2, 83), off + 3, 101), off + 4, 114), off + 5, 118), off + 6, 101), off + 7, 114), off + 8, 65), off + 9, 108), off + 10, 105), off + 11, 118) in
  let s = setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(s, off + 12, 101), off + 13, 73), off + 14, 110), off + 15, 116), off + 16, 101), off + 17, 114), off + 18, 118), off + 19, 97), off + 20, 108), off + 21, 32), off + 22, 54), off + 23, 48) in
  setb(s, off + 24, 10);

fn p_sai_bad(s: ints, off: int) -> ints =
  let s = setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(s, off + 0, 32), off + 1, 32), off + 2, 83), off + 3, 101), off + 4, 114), off + 5, 118), off + 6, 101), off + 7, 114), off + 8, 65), off + 9, 108), off + 10, 105), off + 11, 118) in
  let s = setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(s, off + 12, 101), off + 13, 73), off + 14, 110), off + 15, 116), off + 16, 101), off + 17, 114), off + 18, 118), off + 19, 97), off + 20, 108), off + 21, 32), off + 22, 97), off + 23, 98) in
  setb(setb(s, off + 24, 99), off + 25, 10);

fn p_sacm_ok(s: ints, off: int) -> ints =
  let s = setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(s, off + 0, 32), off + 1, 32), off + 2, 83), off + 3, 101), off + 4, 114), off + 5, 118), off + 6, 101), off + 7, 114), off + 8, 65), off + 9, 108), off + 10, 105), off + 11, 118) in
  setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(s, off + 12, 101), off + 13, 67), off + 14, 111), off + 15, 117), off + 16, 110), off + 17, 116), off + 18, 77), off + 19, 97), off + 20, 120), off + 21, 32), off + 22, 51), off + 23, 10);

fn p_fwd_y(s: ints, off: int) -> ints =
  let s = setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(s, off + 0, 32), off + 1, 32), off + 2, 70), off + 3, 111), off + 4, 114), off + 5, 119), off + 6, 97), off + 7, 114), off + 8, 100), off + 9, 65), off + 10, 103), off + 11, 101) in
  setb(setb(setb(setb(setb(setb(setb(s, off + 12, 110), off + 13, 116), off + 14, 32), off + 15, 121), off + 16, 101), off + 17, 115), off + 18, 10);

fn p_fwd_n(s: ints, off: int) -> ints =
  let s = setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(s, off + 0, 32), off + 1, 32), off + 2, 70), off + 3, 111), off + 4, 114), off + 5, 119), off + 6, 97), off + 7, 114), off + 8, 100), off + 9, 65), off + 10, 103), off + 11, 101) in
  setb(setb(setb(setb(setb(setb(s, off + 12, 110), off + 13, 116), off + 14, 32), off + 15, 110), off + 16, 111), off + 17, 10);

fn p_fwd_bad(s: ints, off: int) -> ints =
  let s = setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(s, off + 0, 32), off + 1, 32), off + 2, 70), off + 3, 111), off + 4, 114), off + 5, 119), off + 6, 97), off + 7, 114), off + 8, 100), off + 9, 65), off + 10, 103), off + 11, 101) in
  setb(setb(setb(setb(setb(setb(setb(setb(s, off + 12, 110), off + 13, 116), off + 14, 32), off + 15, 116), off + 16, 114), off + 17, 117), off + 18, 101), off + 19, 10);

fn p_comp_y(s: ints, off: int) -> ints =
  let s = setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(s, off + 0, 32), off + 1, 32), off + 2, 67), off + 3, 111), off + 4, 109), off + 5, 112), off + 6, 114), off + 7, 101), off + 8, 115), off + 9, 115), off + 10, 105), off + 11, 111) in
  setb(setb(setb(setb(setb(setb(s, off + 12, 110), off + 13, 32), off + 14, 121), off + 15, 101), off + 16, 115), off + 17, 10);

fn p_comp_n(s: ints, off: int) -> ints =
  let s = setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(s, off + 0, 32), off + 1, 32), off + 2, 67), off + 3, 111), off + 4, 109), off + 5, 112), off + 6, 114), off + 7, 101), off + 8, 115), off + 9, 115), off + 10, 105), off + 11, 111) in
  setb(setb(setb(setb(setb(s, off + 12, 110), off + 13, 32), off + 14, 110), off + 15, 111), off + 16, 10);

fn p_comp_bad(s: ints, off: int) -> ints =
  let s = setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(s, off + 0, 32), off + 1, 32), off + 2, 67), off + 3, 111), off + 4, 109), off + 5, 112), off + 6, 114), off + 7, 101), off + 8, 115), off + 9, 115), off + 10, 105), off + 11, 111) in
  setb(setb(setb(setb(setb(setb(setb(s, off + 12, 110), off + 13, 32), off + 14, 103), off + 15, 122), off + 16, 105), off + 17, 112), off + 18, 10);

fn p_cm_y(s: ints, off: int) -> ints =
  let s = setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(s, off + 0, 32), off + 1, 32), off + 2, 67), off + 3, 111), off + 4, 110), off + 5, 116), off + 6, 114), off + 7, 111), off + 8, 108), off + 9, 77), off + 10, 97), off + 11, 115) in
  setb(setb(setb(setb(setb(setb(setb(setb(s, off + 12, 116), off + 13, 101), off + 14, 114), off + 15, 32), off + 16, 121), off + 17, 101), off + 18, 115), off + 19, 10);

fn p_cm_n(s: ints, off: int) -> ints =
  let s = setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(s, off + 0, 32), off + 1, 32), off + 2, 67), off + 3, 111), off + 4, 110), off + 5, 116), off + 6, 114), off + 7, 111), off + 8, 108), off + 9, 77), off + 10, 97), off + 11, 115) in
  setb(setb(setb(setb(setb(setb(setb(s, off + 12, 116), off + 13, 101), off + 14, 114), off + 15, 32), off + 16, 110), off + 17, 111), off + 18, 10);

fn p_cm_auto(s: ints, off: int) -> ints =
  let s = setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(s, off + 0, 32), off + 1, 32), off + 2, 67), off + 3, 111), off + 4, 110), off + 5, 116), off + 6, 114), off + 7, 111), off + 8, 108), off + 9, 77), off + 10, 97), off + 11, 115) in
  setb(setb(setb(setb(setb(setb(setb(setb(setb(s, off + 12, 116), off + 13, 101), off + 14, 114), off + 15, 32), off + 16, 97), off + 17, 117), off + 18, 116), off + 19, 111), off + 20, 10);

fn p_cm_autoask(s: ints, off: int) -> ints =
  let s = setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(s, off + 0, 32), off + 1, 32), off + 2, 67), off + 3, 111), off + 4, 110), off + 5, 116), off + 6, 114), off + 7, 111), off + 8, 108), off + 9, 77), off + 10, 97), off + 11, 115) in
  setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(s, off + 12, 116), off + 13, 101), off + 14, 114), off + 15, 32), off + 16, 97), off + 17, 117), off + 18, 116), off + 19, 111), off + 20, 97), off + 21, 115), off + 22, 107), off + 23, 10);

fn p_cm_bad(s: ints, off: int) -> ints =
  let s = setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(s, off + 0, 32), off + 1, 32), off + 2, 67), off + 3, 111), off + 4, 110), off + 5, 116), off + 6, 114), off + 7, 111), off + 8, 108), off + 9, 77), off + 10, 97), off + 11, 115) in
  setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(s, off + 12, 116), off + 13, 101), off + 14, 114), off + 15, 32), off + 16, 97), off + 17, 108), off + 18, 119), off + 19, 97), off + 20, 121), off + 21, 115), off + 22, 10);

fn p_cp(s: ints, off: int) -> ints =
  let s = setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(s, off + 0, 32), off + 1, 32), off + 2, 67), off + 3, 111), off + 4, 110), off + 5, 116), off + 6, 114), off + 7, 111), off + 8, 108), off + 9, 80), off + 10, 97), off + 11, 116) in
  let s = setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(s, off + 12, 104), off + 13, 32), off + 14, 126), off + 15, 47), off + 16, 46), off + 17, 115), off + 18, 115), off + 19, 104), off + 20, 47), off + 21, 99), off + 22, 109), off + 23, 45) in
  setb(setb(setb(setb(setb(setb(setb(setb(setb(s, off + 24, 37), off + 25, 114), off + 26, 64), off + 27, 37), off + 28, 104), off + 29, 58), off + 30, 37), off + 31, 112), off + 32, 10);

fn p_unknown(s: ints, off: int) -> ints =
  let s = setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(s, off + 0, 32), off + 1, 32), off + 2, 80), off + 3, 101), off + 4, 114), off + 5, 109), off + 6, 105), off + 7, 116), off + 8, 76), off + 9, 111), off + 10, 99), off + 11, 97) in
  let s = setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(s, off + 12, 108), off + 13, 67), off + 14, 111), off + 15, 109), off + 16, 109), off + 17, 97), off + 18, 110), off + 19, 100), off + 20, 32), off + 21, 121), off + 22, 101), off + 23, 115) in
  setb(s, off + 24, 10);


fn scan_ctrl_step(s: ints, i: int, n: int) -> ints =
  i >= n ? s :
  is_ctrl_bad(b(s, i)) == 1 ? ints_set(s, 12, 1) : s;

fn is_bool_ok(s: ints, lo: int, hi: int) -> int =
  v_yes(s, lo, hi) == 1 ? 1 : (v_no(s, lo, hi) == 1 ? 1 : 0);

fn is_cm_ok(s: ints, lo: int, hi: int) -> int =
  is_bool_ok(s, lo, hi) == 1 ? 1 :
  (v_auto(s, lo, hi) == 1 ? 1 : (v_autoask(s, lo, hi) == 1 ? 1 : 0));

fn is_shk_ok(s: ints, lo: int, hi: int) -> int =
  is_bool_ok(s, lo, hi) == 1 ? 1 :
  (v_ask(s, lo, hi) == 1 ? 1 : (v_acceptnew(s, lo, hi) == 1 ? 1 : 0));

fn dir_id(s: ints, lo: int, hi: int) -> int =
  k_host(s, lo, hi) == 1 ? 1 :
  k_hostname(s, lo, hi) == 1 ? 2 :
  k_port(s, lo, hi) == 1 ? 3 :
  k_user(s, lo, hi) == 1 ? 4 :
  k_idfile(s, lo, hi) == 1 ? 5 :
  k_idonly(s, lo, hi) == 1 ? 6 :
  k_proxyjump(s, lo, hi) == 1 ? 7 :
  k_stricthk(s, lo, hi) == 1 ? 8 :
  k_sai(s, lo, hi) == 1 ? 9 :
  k_sacm(s, lo, hi) == 1 ? 10 :
  k_fwdagent(s, lo, hi) == 1 ? 11 :
  k_comp(s, lo, hi) == 1 ? 12 :
  k_ctrlm(s, lo, hi) == 1 ? 13 :
  k_ctrlp(s, lo, hi) == 1 ? 14 : 0;

fn finalize_line(s: ints) -> ints =
  let klo = ints_get(s, 16, -1) in
  let khi = ints_get(s, 17, -1) in
  let vlo = ints_get(s, 18, -1) in
  let vhi = ints_get(s, 19, -1) in
  let is_skip = (klo < 0 ? 1 : (b(s, klo) == 35 ? 1 : 0)) in
  let did = klo >= 0 ? dir_id(s, klo, khi) : 0 in
  let num_ok = ints_get(s, 21, 0) in
  let num_val = ints_get(s, 22, 0) in
  let shell_bad = ints_get(s, 23, 0) in
  let port_bad = (num_ok == 0 ? 1 : (num_val < 1 ? 1 : (num_val > 65535 ? 1 : 0))) in
  let is_net = (did == 2 ? 1 : (did == 4 ? 1 : (did == 7 ? 1 : 0))) in
  let is_bool = (did == 6 ? 1 : (did == 11 ? 1 : (did == 12 ? 1 : 0))) in
  let is_int = (did == 9 ? 1 : (did == 10 ? 1 : 0)) in
  let err =
    is_skip == 1 ? 0 :
    did == 0 ? 3 :
    (vlo < 0 ? 1 : (vhi <= vlo ? 1 : 0)) == 1 ? 2 :
    (did == 3 ? port_bad : 0) == 1 ? 4 :
    (is_int == 1 ? (num_ok == 0 ? 1 : 0) : 0) == 1 ? 4 :
    (is_bool == 1 ? (is_bool_ok(s, vlo, vhi) == 0 ? 1 : 0) : 0) == 1 ? 5 :
    (did == 13 ? (is_cm_ok(s, vlo, vhi) == 0 ? 1 : 0) : 0) == 1 ? 5 :
    (did == 8 ? (is_shk_ok(s, vlo, vhi) == 0 ? 1 : 0) : 0) == 1 ? 6 :
    (is_net == 1 ? shell_bad : 0) == 1 ? 7 : 0 in
  let cur_err = ints_get(s, 15, 0) in
  let next_err = (cur_err != 0 ? cur_err : err) in
  let cur_host = ints_get(s, 14, 0) in
  let next_host = (is_skip == 0 ? (did == 1 ? (err == 0 ? 1 : cur_host) : cur_host) : cur_host) in
  let s = ints_set(s, 15, next_err) in
  let s = ints_set(s, 14, next_host) in
  let s = ints_set(s, 16, -1) in
  let s = ints_set(s, 17, -1) in
  let s = ints_set(s, 18, -1) in
  let s = ints_set(s, 19, -1) in
  let s = ints_set(s, 20, 0) in
  let s = ints_set(s, 21, 1) in
  let s = ints_set(s, 22, 0) in
  ints_set(s, 23, 0);

fn parse_step(s: ints, i: int, n: int) -> ints =
  let ch = i < n ? b(s, i) : 10 in
  let is_nl = (i == n ? 1 : (ch == 10 ? 1 : 0)) in
  let c = ch == 13 ? 32 : ch in
  let ws = is_ws(c) in
  let st = ints_get(s, 20, 0) in
  let prev = i > 0 ? b(s, i - 1) : 0 in
  let go_key = (is_nl == 0 ? (st == 0 ? (ws == 0 ? 1 : 0) : 0) : 0) in
  let end_key = (is_nl == 0 ? (st == 1 ? (ws == 1 ? 1 : 0) : 0) : 0) in
  let ext_key = (is_nl == 0 ? (st == 1 ? (ws == 0 ? 1 : 0) : 0) : 0) in
  let go_val = (is_nl == 0 ? (st == 2 ? (ws == 0 ? 1 : 0) : 0) : 0) in
  let ext_val = (is_nl == 0 ? (st == 3 ? (ws == 0 ? 1 : 0) : 0) : 0) in
  let in_val_ch = (go_val == 1 ? 1 : ext_val) in
  let klo = go_key == 1 ? i : ints_get(s, 16, -1) in
  let khi = (go_key == 1 ? (i + 1) : (ext_key == 1 ? (i + 1) : ints_get(s, 17, -1))) in
  let vlo = go_val == 1 ? i : ints_get(s, 18, -1) in
  let vhi = (go_val == 1 ? (i + 1) : (ext_val == 1 ? (i + 1) : ints_get(s, 19, -1))) in
  let nst = (go_key == 1 ? 1 : (end_key == 1 ? 2 : (go_val == 1 ? 3 : st))) in
  let old_nok = ints_get(s, 21, 1) in
  let old_nv = ints_get(s, 22, 0) in
  let dig = is_digit(c) in
  let d = c - 48 in
  let nnv = (in_val_ch == 1 ? (dig == 1 ? (old_nv < 1000000 ? (old_nv * 10 + d) : old_nv) : old_nv) : old_nv) in
  let nnok = (in_val_ch == 1 ? (dig == 1 ? (old_nv < 1000000 ? old_nok : 0) : 0) : old_nok) in
  let sb =
    c == 59 ? 1 :
    c == 124 ? 1 :
    c == 96 ? 1 :
    (prev == 38 ? (c == 38 ? 1 : 0) : 0) == 1 ? 1 :
    (prev == 36 ? (c == 40 ? 1 : 0) : 0) == 1 ? 1 : 0 in
  let old_sb = ints_get(s, 23, 0) in
  let nsb = (in_val_ch == 1 ? (sb == 1 ? 1 : old_sb) : old_sb) in
  let s = ints_set(s, 16, klo) in
  let s = ints_set(s, 17, khi) in
  let s = ints_set(s, 18, vlo) in
  let s = ints_set(s, 19, vhi) in
  let s = ints_set(s, 20, nst) in
  let s = ints_set(s, 21, nnok) in
  let s = ints_set(s, 22, nnv) in
  let s = ints_set(s, 23, nsb) in
  is_nl == 1 ? finalize_line(s) : s;

fn validate_ssh_cfg(s: ints) -> ints =
  let n = ints_get(s, 11, 0) in
  let s = ints_set(s, 12, 0) in
  let s = ints_set(s, 13, 0) in
  let s = ints_set(s, 14, 0) in
  let s = ints_set(s, 15, 0) in
  let s = ints_set(s, 16, -1) in
  let s = ints_set(s, 17, -1) in
  let s = ints_set(s, 18, -1) in
  let s = ints_set(s, 19, -1) in
  let s = ints_set(s, 20, 0) in
  let s = ints_set(s, 21, 1) in
  let s = ints_set(s, 22, 0) in
  let s = ints_set(s, 23, 0) in
  let s = iterate(scan_ctrl_step, n, s, n) in
  let s = (n > 0 ? (n <= 512 ? iterate(parse_step, n + 1, s, n) : s) : s) in
  let code =
    n < 1 ? 1 :
    n > 512 ? 1 :
    ints_get(s, 12, 0) == 1 ? 1 :
    ints_get(s, 15, 0) != 0 ? ints_get(s, 15, 0) :
    ints_get(s, 14, 0) == 0 ? 10 : 0 in
  ints_set(s, 10, code);

fn rec_vec(s: ints, vid: int, expected: int) -> ints =
  let got = ints_get(s, 10, -1) in
  let p = ints_get(s, 1, 0) in
  let f = ints_get(s, 2, 0) in
  let t = ints_get(s, 3, 0) in
  let np = got == expected ? (p + 1) : p in
  let nf = got == expected ? f : (f + 1) in
  let s1 = ints_set(s, 100 + vid, got) in
  let s2 = ints_set(s1, 1, np) in
  let s3 = ints_set(s2, 2, nf) in
  ints_set(s3, 3, t + 1);

fn main(s: ints) -> ints =
  let st = ints_set(ints_set(ints_set(ints_set(ints_set(s, 0, 1397966915), 1, 0), 2, 0), 3, 0), 4, 0) in
  let st = (let s = clear_buf(st, 512) in   let s = p_comment(s, 0) in   let s = p_host(s, 24) in   let s = p_hn(s, 34) in   let s = p_user(s, 61) in   let s = p_port_22(s, 75) in   let s = p_idfile(s, 85) in   ints_set(s, 11, 118)) in
  let st = rec_vec(validate_ssh_cfg(st), 0, 0) in
  let st = (let s = clear_buf(st, 512) in   let s = p_host_crlf(s, 0) in   let s = p_hn(s, 11) in   let s = p_port_1(s, 38) in   let s = p_idonly_y(s, 47) in   ints_set(s, 11, 68)) in
  let st = rec_vec(validate_ssh_cfg(st), 1, 0) in
  let st = (let s = clear_buf(st, 512) in   let s = p_host(s, 0) in   let s = p_port_max(s, 10) in   let s = p_idonly_n(s, 23) in   ints_set(s, 11, 43)) in
  let st = rec_vec(validate_ssh_cfg(st), 2, 0) in
  let st = (let s = clear_buf(st, 512) in   let s = p_host(s, 0) in   let s = p_pj(s, 10) in   let s = p_shk_y(s, 42) in   ints_set(s, 11, 70)) in
  let st = rec_vec(validate_ssh_cfg(st), 3, 0) in
  let st = (let s = clear_buf(st, 512) in   let s = p_host(s, 0) in   let s = p_shk_n(s, 10) in   let s = p_fwd_n(s, 37) in   ints_set(s, 11, 55)) in
  let st = rec_vec(validate_ssh_cfg(st), 4, 0) in
  let st = (let s = clear_buf(st, 512) in   let s = p_host(s, 0) in   let s = p_shk_ask(s, 10) in   let s = p_fwd_y(s, 38) in   ints_set(s, 11, 57)) in
  let st = rec_vec(validate_ssh_cfg(st), 5, 0) in
  let st = (let s = clear_buf(st, 512) in   let s = p_host(s, 0) in   let s = p_shk_an(s, 10) in   let s = p_comp_y(s, 45) in   ints_set(s, 11, 63)) in
  let st = rec_vec(validate_ssh_cfg(st), 6, 0) in
  let st = (let s = clear_buf(st, 512) in   let s = p_host(s, 0) in   let s = p_comp_n(s, 10) in   let s = p_sai_ok(s, 27) in   let s = p_sacm_ok(s, 52) in   ints_set(s, 11, 76)) in
  let st = rec_vec(validate_ssh_cfg(st), 7, 0) in
  let st = (let s = clear_buf(st, 512) in   let s = p_host(s, 0) in   let s = p_cm_y(s, 10) in   let s = p_cp(s, 30) in   ints_set(s, 11, 63)) in
  let st = rec_vec(validate_ssh_cfg(st), 8, 0) in
  let st = (let s = clear_buf(st, 512) in   let s = p_host(s, 0) in   let s = p_cm_n(s, 10) in   ints_set(s, 11, 29)) in
  let st = rec_vec(validate_ssh_cfg(st), 9, 0) in
  let st = (let s = clear_buf(st, 512) in   let s = p_host(s, 0) in   let s = p_cm_auto(s, 10) in   let s = p_cp(s, 31) in   ints_set(s, 11, 64)) in
  let st = rec_vec(validate_ssh_cfg(st), 10, 0) in
  let st = (let s = clear_buf(st, 512) in   let s = p_host(s, 0) in   let s = p_cm_autoask(s, 10) in   let s = p_cp(s, 34) in   ints_set(s, 11, 67)) in
  let st = rec_vec(validate_ssh_cfg(st), 11, 0) in
  let st = (let s = clear_buf(st, 512) in   let s = p_comment(s, 0) in   let s = p_host(s, 24) in   let s = p_user(s, 34) in   let s = p_hn(s, 48) in   let s = p_port_22(s, 75) in   ints_set(s, 11, 85)) in
  let st = rec_vec(validate_ssh_cfg(st), 12, 0) in
  let st = (let s = clear_buf(st, 512) in   let s = p_host(s, 0) in   let s = p_idfile(s, 10) in   let s = p_idonly_y(s, 43) in   let s = p_shk_an(s, 64) in   let s = p_sai_ok(s, 99) in   ints_set(s, 11, 124)) in
  let st = rec_vec(validate_ssh_cfg(st), 13, 0) in
  let st = (let s = clear_buf(st, 512) in   let s = p_host(s, 0) in   let s = p_pj(s, 10) in   let s = p_user(s, 42) in   let s = p_comp_n(s, 56) in   let s = p_fwd_n(s, 73) in   ints_set(s, 11, 91)) in
  let st = rec_vec(validate_ssh_cfg(st), 14, 0) in
  let st = (let s = clear_buf(st, 512) in   let s = p_host(s, 0) in   let s = p_hn(s, 10) in   let s = p_sacm_ok(s, 37) in   let s = p_cm_auto(s, 61) in   let s = p_cp(s, 82) in   ints_set(s, 11, 115)) in
  let st = rec_vec(validate_ssh_cfg(st), 15, 0) in
  let st = (let s = clear_buf(st, 512) in   ints_set(s, 11, 0)) in
  let st = rec_vec(validate_ssh_cfg(st), 16, 1) in
  let st = (let s = clear_buf(st, 512) in   let s = p_host(s, 0) in   let s = p_hn(s, 10) in   let s = setb(s, 37, 0) in   ints_set(s, 11, 38)) in
  let st = rec_vec(validate_ssh_cfg(st), 17, 1) in
  let st = (let s = clear_buf(st, 512) in   let s = p_host(s, 0) in   let s = p_hn(s, 10) in   let s = setb(s, 37, 7) in   ints_set(s, 11, 38)) in
  let st = rec_vec(validate_ssh_cfg(st), 18, 1) in
  let st = (let s = clear_buf(st, 512) in   let s = p_host(s, 0) in   let s = p_hn(s, 10) in   let s = setb(s, 37, 127) in   ints_set(s, 11, 38)) in
  let st = rec_vec(validate_ssh_cfg(st), 19, 1) in
  let st = (let s = clear_buf(st, 512) in   let s = p_hn(s, 0) in   let s = p_user(s, 27) in   ints_set(s, 11, 41)) in
  let st = rec_vec(validate_ssh_cfg(st), 20, 10) in
  let st = (let s = clear_buf(st, 512) in   let s = p_comment(s, 0) in   ints_set(s, 11, 24)) in
  let st = rec_vec(validate_ssh_cfg(st), 21, 10) in
  let st = (let s = clear_buf(st, 512) in   let s = p_host_noval(s, 0) in   ints_set(s, 11, 5)) in
  let st = rec_vec(validate_ssh_cfg(st), 22, 2) in
  let st = (let s = clear_buf(st, 512) in   let s = p_host(s, 0) in   let s = p_hn_noval(s, 10) in   ints_set(s, 11, 24)) in
  let st = rec_vec(validate_ssh_cfg(st), 23, 2) in
  let st = (let s = clear_buf(st, 512) in   let s = p_host(s, 0) in   let s = p_port_noval(s, 10) in   ints_set(s, 11, 17)) in
  let st = rec_vec(validate_ssh_cfg(st), 24, 2) in
  let st = (let s = clear_buf(st, 512) in   let s = p_host(s, 0) in   let s = p_unknown(s, 10) in   ints_set(s, 11, 35)) in
  let st = rec_vec(validate_ssh_cfg(st), 25, 3) in
  let st = (let s = clear_buf(st, 512) in   let s = p_host(s, 0) in   let s = p_port_0(s, 10) in   ints_set(s, 11, 19)) in
  let st = rec_vec(validate_ssh_cfg(st), 26, 4) in
  let st = (let s = clear_buf(st, 512) in   let s = p_host(s, 0) in   let s = p_port_ovf(s, 10) in   ints_set(s, 11, 23)) in
  let st = rec_vec(validate_ssh_cfg(st), 27, 4) in
  let st = (let s = clear_buf(st, 512) in   let s = p_host(s, 0) in   let s = p_port_alpha(s, 10) in   ints_set(s, 11, 21)) in
  let st = rec_vec(validate_ssh_cfg(st), 28, 4) in
  let st = (let s = clear_buf(st, 512) in   let s = p_host(s, 0) in   let s = p_sai_bad(s, 10) in   ints_set(s, 11, 36)) in
  let st = rec_vec(validate_ssh_cfg(st), 29, 4) in
  let st = (let s = clear_buf(st, 512) in   let s = p_host(s, 0) in   let s = p_idonly_bad(s, 10) in   ints_set(s, 11, 33)) in
  let st = rec_vec(validate_ssh_cfg(st), 30, 5) in
  let st = (let s = clear_buf(st, 512) in   let s = p_host(s, 0) in   let s = p_fwd_bad(s, 10) in   ints_set(s, 11, 30)) in
  let st = rec_vec(validate_ssh_cfg(st), 31, 5) in
  let st = (let s = clear_buf(st, 512) in   let s = p_host(s, 0) in   let s = p_comp_bad(s, 10) in   ints_set(s, 11, 29)) in
  let st = rec_vec(validate_ssh_cfg(st), 32, 5) in
  let st = (let s = clear_buf(st, 512) in   let s = p_host(s, 0) in   let s = p_cm_bad(s, 10) in   ints_set(s, 11, 33)) in
  let st = rec_vec(validate_ssh_cfg(st), 33, 5) in
  let st = (let s = clear_buf(st, 512) in   let s = p_host(s, 0) in   let s = p_shk_bad(s, 10) in   ints_set(s, 11, 41)) in
  let st = rec_vec(validate_ssh_cfg(st), 34, 6) in
  let st = (let s = clear_buf(st, 512) in   let s = p_host(s, 0) in   let s = p_hn_semi(s, 10) in   ints_set(s, 11, 26)) in
  let st = rec_vec(validate_ssh_cfg(st), 35, 7) in
  let st = (let s = clear_buf(st, 512) in   let s = p_host(s, 0) in   let s = p_hn_pipe(s, 10) in   ints_set(s, 11, 27)) in
  let st = rec_vec(validate_ssh_cfg(st), 36, 7) in
  let st = (let s = clear_buf(st, 512) in   let s = p_host(s, 0) in   let s = p_hn_and(s, 10) in   ints_set(s, 11, 27)) in
  let st = rec_vec(validate_ssh_cfg(st), 37, 7) in
  let st = (let s = clear_buf(st, 512) in   let s = p_host(s, 0) in   let s = p_hn_bt(s, 10) in   ints_set(s, 11, 26)) in
  let st = rec_vec(validate_ssh_cfg(st), 38, 7) in
  let st = (let s = clear_buf(st, 512) in   let s = p_host(s, 0) in   let s = p_hn_sub(s, 10) in   ints_set(s, 11, 27)) in
  let st = rec_vec(validate_ssh_cfg(st), 39, 7) in
  let st = (let s = clear_buf(st, 512) in   let s = p_host(s, 0) in   let s = p_user_semi(s, 10) in   ints_set(s, 11, 25)) in
  let st = rec_vec(validate_ssh_cfg(st), 40, 7) in
  let st = (let s = clear_buf(st, 512) in   let s = p_host(s, 0) in   let s = p_user_sub(s, 10) in   ints_set(s, 11, 27)) in
  let st = rec_vec(validate_ssh_cfg(st), 41, 7) in
  let st = (let s = clear_buf(st, 512) in   let s = p_host(s, 0) in   let s = p_pj_pipe(s, 10) in   ints_set(s, 11, 30)) in
  let st = rec_vec(validate_ssh_cfg(st), 42, 7) in
  let st = (let s = clear_buf(st, 512) in   let s = p_host(s, 0) in   let s = p_pj_bt(s, 10) in   ints_set(s, 11, 29)) in
  let st = rec_vec(validate_ssh_cfg(st), 43, 7) in
  let ok_all = (ints_get(st, 2, 1) == 0 ? (ints_get(st, 3, 0) == 44 ? 1 : 0) : 0) in
  ints_set(st, 4, ok_all);
