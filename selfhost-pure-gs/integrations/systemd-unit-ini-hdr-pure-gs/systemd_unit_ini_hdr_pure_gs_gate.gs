// systemd_unit_ini_hdr_pure_gs_gate.gs
// Pure-GS zero-libc systemd (.service/.timer/.socket) unit file INI parser
// & [Unit]/[Service]/[Install]/[Timer]/[Socket] directive validator.
// Single-pass flat iterate parser (zero nested iterate).
// Output header at s[0..4]: MAGIC=0x53595344 ("SYSD"), PASS, FAIL, TOTAL, ALL_OK.
// Scratch: s[10]=code, s[11]=len, s[12]=ctrl_bad, s[13]=line_start, s[14]=cur_sec
//          (0=none,1=Unit,2=Service,3=Timer,4=Socket,5=Install),
//          s[15]=seen_mask (bits 1..5), s[16]=err_code,
//          s[17]=has_exec_start, s[18]=has_exec_stop, s[19]=is_oneshot,
//          s[20]=eq_pos, s[21]=key_ok.
// Per-case actual status at s[100..143]. Scratch unit buffer at s[1000..1511].

fn b(s: ints, idx: int) -> int = ints_get(s, 1000 + idx, 0) & 255;

fn setb(s: ints, idx: int, v: int) -> ints = ints_set(s, 1000 + idx, v & 255);

fn clear_step(s: ints, i: int, _p: int) -> ints = setb(s, i, 0);

fn clear_buf(s: ints, n: int) -> ints = iterate(clear_step, n, s, 0);

fn is_alpha(c: int) -> int =
  (c >= 65 ? (c <= 90 ? 1 : 0) : 0) == 1 ? 1 :
  (c >= 97 ? (c <= 122 ? 1 : 0) : 0);

fn is_digit(c: int) -> int =
  c >= 48 ? (c <= 57 ? 1 : 0) : 0;

fn is_alnum(c: int) -> int =
  is_alpha(c) == 1 ? 1 : is_digit(c);

fn is_ctrl_bad(c: int) -> int =
  c == 127 ? 1 :
  c < 32 ? ((c == 9 ? 1 : (c == 10 ? 1 : (c == 13 ? 1 : 0))) == 1 ? 0 : 1) : 0;

fn ex_unit(s: ints, off: int, end_off: int) -> int =
  (end_off - off) != 6 ? 0 :
  b(s, off + 0) != 91 ? 0 :
  b(s, off + 1) != 85 ? 0 :
  b(s, off + 2) != 110 ? 0 :
  b(s, off + 3) != 105 ? 0 :
  b(s, off + 4) != 116 ? 0 :
  b(s, off + 5) != 93 ? 0 : 1;

fn ex_service(s: ints, off: int, end_off: int) -> int =
  (end_off - off) != 9 ? 0 :
  b(s, off + 0) != 91 ? 0 :
  b(s, off + 1) != 83 ? 0 :
  b(s, off + 2) != 101 ? 0 :
  b(s, off + 3) != 114 ? 0 :
  b(s, off + 4) != 118 ? 0 :
  b(s, off + 5) != 105 ? 0 :
  b(s, off + 6) != 99 ? 0 :
  b(s, off + 7) != 101 ? 0 :
  b(s, off + 8) != 93 ? 0 : 1;

fn ex_timer(s: ints, off: int, end_off: int) -> int =
  (end_off - off) != 7 ? 0 :
  b(s, off + 0) != 91 ? 0 :
  b(s, off + 1) != 84 ? 0 :
  b(s, off + 2) != 105 ? 0 :
  b(s, off + 3) != 109 ? 0 :
  b(s, off + 4) != 101 ? 0 :
  b(s, off + 5) != 114 ? 0 :
  b(s, off + 6) != 93 ? 0 : 1;

fn ex_socket(s: ints, off: int, end_off: int) -> int =
  (end_off - off) != 8 ? 0 :
  b(s, off + 0) != 91 ? 0 :
  b(s, off + 1) != 83 ? 0 :
  b(s, off + 2) != 111 ? 0 :
  b(s, off + 3) != 99 ? 0 :
  b(s, off + 4) != 107 ? 0 :
  b(s, off + 5) != 101 ? 0 :
  b(s, off + 6) != 116 ? 0 :
  b(s, off + 7) != 93 ? 0 : 1;

fn ex_install(s: ints, off: int, end_off: int) -> int =
  (end_off - off) != 9 ? 0 :
  b(s, off + 0) != 91 ? 0 :
  b(s, off + 1) != 73 ? 0 :
  b(s, off + 2) != 110 ? 0 :
  b(s, off + 3) != 115 ? 0 :
  b(s, off + 4) != 116 ? 0 :
  b(s, off + 5) != 97 ? 0 :
  b(s, off + 6) != 108 ? 0 :
  b(s, off + 7) != 108 ? 0 :
  b(s, off + 8) != 93 ? 0 : 1;

fn ex_k_type(s: ints, off: int, end_off: int) -> int =
  (end_off - off) != 4 ? 0 :
  b(s, off + 0) != 84 ? 0 :
  b(s, off + 1) != 121 ? 0 :
  b(s, off + 2) != 112 ? 0 :
  b(s, off + 3) != 101 ? 0 : 1;

fn ex_k_restart(s: ints, off: int, end_off: int) -> int =
  (end_off - off) != 7 ? 0 :
  b(s, off + 0) != 82 ? 0 :
  b(s, off + 1) != 101 ? 0 :
  b(s, off + 2) != 115 ? 0 :
  b(s, off + 3) != 116 ? 0 :
  b(s, off + 4) != 97 ? 0 :
  b(s, off + 5) != 114 ? 0 :
  b(s, off + 6) != 116 ? 0 : 1;

fn ex_k_execstart(s: ints, off: int, end_off: int) -> int =
  (end_off - off) != 9 ? 0 :
  b(s, off + 0) != 69 ? 0 :
  b(s, off + 1) != 120 ? 0 :
  b(s, off + 2) != 101 ? 0 :
  b(s, off + 3) != 99 ? 0 :
  b(s, off + 4) != 83 ? 0 :
  b(s, off + 5) != 116 ? 0 :
  b(s, off + 6) != 97 ? 0 :
  b(s, off + 7) != 114 ? 0 :
  b(s, off + 8) != 116 ? 0 : 1;

fn ex_k_execstop(s: ints, off: int, end_off: int) -> int =
  (end_off - off) != 8 ? 0 :
  b(s, off + 0) != 69 ? 0 :
  b(s, off + 1) != 120 ? 0 :
  b(s, off + 2) != 101 ? 0 :
  b(s, off + 3) != 99 ? 0 :
  b(s, off + 4) != 83 ? 0 :
  b(s, off + 5) != 116 ? 0 :
  b(s, off + 6) != 111 ? 0 :
  b(s, off + 7) != 112 ? 0 : 1;

fn ex_t_simple(s: ints, off: int, end_off: int) -> int =
  (end_off - off) != 6 ? 0 :
  b(s, off + 0) != 115 ? 0 :
  b(s, off + 1) != 105 ? 0 :
  b(s, off + 2) != 109 ? 0 :
  b(s, off + 3) != 112 ? 0 :
  b(s, off + 4) != 108 ? 0 :
  b(s, off + 5) != 101 ? 0 : 1;

fn ex_t_exec(s: ints, off: int, end_off: int) -> int =
  (end_off - off) != 4 ? 0 :
  b(s, off + 0) != 101 ? 0 :
  b(s, off + 1) != 120 ? 0 :
  b(s, off + 2) != 101 ? 0 :
  b(s, off + 3) != 99 ? 0 : 1;

fn ex_t_forking(s: ints, off: int, end_off: int) -> int =
  (end_off - off) != 7 ? 0 :
  b(s, off + 0) != 102 ? 0 :
  b(s, off + 1) != 111 ? 0 :
  b(s, off + 2) != 114 ? 0 :
  b(s, off + 3) != 107 ? 0 :
  b(s, off + 4) != 105 ? 0 :
  b(s, off + 5) != 110 ? 0 :
  b(s, off + 6) != 103 ? 0 : 1;

fn ex_t_oneshot(s: ints, off: int, end_off: int) -> int =
  (end_off - off) != 7 ? 0 :
  b(s, off + 0) != 111 ? 0 :
  b(s, off + 1) != 110 ? 0 :
  b(s, off + 2) != 101 ? 0 :
  b(s, off + 3) != 115 ? 0 :
  b(s, off + 4) != 104 ? 0 :
  b(s, off + 5) != 111 ? 0 :
  b(s, off + 6) != 116 ? 0 : 1;

fn ex_t_dbus(s: ints, off: int, end_off: int) -> int =
  (end_off - off) != 4 ? 0 :
  b(s, off + 0) != 100 ? 0 :
  b(s, off + 1) != 98 ? 0 :
  b(s, off + 2) != 117 ? 0 :
  b(s, off + 3) != 115 ? 0 : 1;

fn ex_t_notify(s: ints, off: int, end_off: int) -> int =
  (end_off - off) != 6 ? 0 :
  b(s, off + 0) != 110 ? 0 :
  b(s, off + 1) != 111 ? 0 :
  b(s, off + 2) != 116 ? 0 :
  b(s, off + 3) != 105 ? 0 :
  b(s, off + 4) != 102 ? 0 :
  b(s, off + 5) != 121 ? 0 : 1;

fn ex_t_idle(s: ints, off: int, end_off: int) -> int =
  (end_off - off) != 4 ? 0 :
  b(s, off + 0) != 105 ? 0 :
  b(s, off + 1) != 100 ? 0 :
  b(s, off + 2) != 108 ? 0 :
  b(s, off + 3) != 101 ? 0 : 1;

fn ex_r_no(s: ints, off: int, end_off: int) -> int =
  (end_off - off) != 2 ? 0 :
  b(s, off + 0) != 110 ? 0 :
  b(s, off + 1) != 111 ? 0 : 1;

fn ex_r_onsucc(s: ints, off: int, end_off: int) -> int =
  (end_off - off) != 10 ? 0 :
  b(s, off + 0) != 111 ? 0 :
  b(s, off + 1) != 110 ? 0 :
  b(s, off + 2) != 45 ? 0 :
  b(s, off + 3) != 115 ? 0 :
  b(s, off + 4) != 117 ? 0 :
  b(s, off + 5) != 99 ? 0 :
  b(s, off + 6) != 99 ? 0 :
  b(s, off + 7) != 101 ? 0 :
  b(s, off + 8) != 115 ? 0 :
  b(s, off + 9) != 115 ? 0 : 1;

fn ex_r_onfail(s: ints, off: int, end_off: int) -> int =
  (end_off - off) != 10 ? 0 :
  b(s, off + 0) != 111 ? 0 :
  b(s, off + 1) != 110 ? 0 :
  b(s, off + 2) != 45 ? 0 :
  b(s, off + 3) != 102 ? 0 :
  b(s, off + 4) != 97 ? 0 :
  b(s, off + 5) != 105 ? 0 :
  b(s, off + 6) != 108 ? 0 :
  b(s, off + 7) != 117 ? 0 :
  b(s, off + 8) != 114 ? 0 :
  b(s, off + 9) != 101 ? 0 : 1;

fn ex_r_onabn(s: ints, off: int, end_off: int) -> int =
  (end_off - off) != 11 ? 0 :
  b(s, off + 0) != 111 ? 0 :
  b(s, off + 1) != 110 ? 0 :
  b(s, off + 2) != 45 ? 0 :
  b(s, off + 3) != 97 ? 0 :
  b(s, off + 4) != 98 ? 0 :
  b(s, off + 5) != 110 ? 0 :
  b(s, off + 6) != 111 ? 0 :
  b(s, off + 7) != 114 ? 0 :
  b(s, off + 8) != 109 ? 0 :
  b(s, off + 9) != 97 ? 0 :
  b(s, off + 10) != 108 ? 0 : 1;

fn ex_r_onwd(s: ints, off: int, end_off: int) -> int =
  (end_off - off) != 11 ? 0 :
  b(s, off + 0) != 111 ? 0 :
  b(s, off + 1) != 110 ? 0 :
  b(s, off + 2) != 45 ? 0 :
  b(s, off + 3) != 119 ? 0 :
  b(s, off + 4) != 97 ? 0 :
  b(s, off + 5) != 116 ? 0 :
  b(s, off + 6) != 99 ? 0 :
  b(s, off + 7) != 104 ? 0 :
  b(s, off + 8) != 100 ? 0 :
  b(s, off + 9) != 111 ? 0 :
  b(s, off + 10) != 103 ? 0 : 1;

fn ex_r_onabrt(s: ints, off: int, end_off: int) -> int =
  (end_off - off) != 8 ? 0 :
  b(s, off + 0) != 111 ? 0 :
  b(s, off + 1) != 110 ? 0 :
  b(s, off + 2) != 45 ? 0 :
  b(s, off + 3) != 97 ? 0 :
  b(s, off + 4) != 98 ? 0 :
  b(s, off + 5) != 111 ? 0 :
  b(s, off + 6) != 114 ? 0 :
  b(s, off + 7) != 116 ? 0 : 1;

fn ex_r_always(s: ints, off: int, end_off: int) -> int =
  (end_off - off) != 6 ? 0 :
  b(s, off + 0) != 97 ? 0 :
  b(s, off + 1) != 108 ? 0 :
  b(s, off + 2) != 119 ? 0 :
  b(s, off + 3) != 97 ? 0 :
  b(s, off + 4) != 121 ? 0 :
  b(s, off + 5) != 115 ? 0 : 1;

fn p_c_hash(s: ints, off: int) -> ints =
  setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(s, off + 0, 35), off + 1, 32), off + 2, 99), off + 3, 111), off + 4, 109), off + 5, 109), off + 6, 101), off + 7, 110), off + 8, 116), off + 9, 10);

fn p_c_semi(s: ints, off: int) -> ints =
  setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(s, off + 0, 59), off + 1, 32), off + 2, 99), off + 3, 111), off + 4, 109), off + 5, 109), off + 6, 101), off + 7, 110), off + 8, 116), off + 9, 13), off + 10, 10);

fn p_sec_u(s: ints, off: int) -> ints =
  setb(setb(setb(setb(setb(setb(setb(s, off + 0, 91), off + 1, 85), off + 2, 110), off + 3, 105), off + 4, 116), off + 5, 93), off + 6, 10);

fn p_sec_u_crlf(s: ints, off: int) -> ints =
  setb(setb(setb(setb(setb(setb(setb(setb(s, off + 0, 91), off + 1, 85), off + 2, 110), off + 3, 105), off + 4, 116), off + 5, 93), off + 6, 13), off + 7, 10);

fn p_sec_s(s: ints, off: int) -> ints =
  setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(s, off + 0, 91), off + 1, 83), off + 2, 101), off + 3, 114), off + 4, 118), off + 5, 105), off + 6, 99), off + 7, 101), off + 8, 93), off + 9, 10);

fn p_sec_s_crlf(s: ints, off: int) -> ints =
  setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(s, off + 0, 91), off + 1, 83), off + 2, 101), off + 3, 114), off + 4, 118), off + 5, 105), off + 6, 99), off + 7, 101), off + 8, 93), off + 9, 13), off + 10, 10);

fn p_sec_t(s: ints, off: int) -> ints =
  setb(setb(setb(setb(setb(setb(setb(setb(s, off + 0, 91), off + 1, 84), off + 2, 105), off + 3, 109), off + 4, 101), off + 5, 114), off + 6, 93), off + 7, 10);

fn p_sec_sk(s: ints, off: int) -> ints =
  setb(setb(setb(setb(setb(setb(setb(setb(setb(s, off + 0, 91), off + 1, 83), off + 2, 111), off + 3, 99), off + 4, 107), off + 5, 101), off + 6, 116), off + 7, 93), off + 8, 10);

fn p_sec_i(s: ints, off: int) -> ints =
  setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(s, off + 0, 91), off + 1, 73), off + 2, 110), off + 3, 115), off + 4, 116), off + 5, 97), off + 6, 108), off + 7, 108), off + 8, 93), off + 9, 10);

fn p_sec_bad(s: ints, off: int) -> ints =
  setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(s, off + 0, 91), off + 1, 85), off + 2, 110), off + 3, 107), off + 4, 110), off + 5, 111), off + 6, 119), off + 7, 110), off + 8, 93), off + 9, 10);

fn p_sec_unclosed(s: ints, off: int) -> ints =
  setb(setb(setb(setb(setb(setb(setb(setb(setb(s, off + 0, 91), off + 1, 83), off + 2, 101), off + 3, 114), off + 4, 118), off + 5, 105), off + 6, 99), off + 7, 101), off + 8, 10);

fn p_sec_junk(s: ints, off: int) -> ints =
  setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(s, off + 0, 91), off + 1, 85), off + 2, 110), off + 3, 105), off + 4, 116), off + 5, 93), off + 6, 32), off + 7, 106), off + 8, 117), off + 9, 110), off + 10, 107), off + 11, 10);

fn p_desc(s: ints, off: int) -> ints =
  let s = setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(s, off + 0, 68), off + 1, 101), off + 2, 115), off + 3, 99), off + 4, 114), off + 5, 105), off + 6, 112), off + 7, 116), off + 8, 105), off + 9, 111), off + 10, 110), off + 11, 61) in
  setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(s, off + 12, 84), off + 13, 101), off + 14, 115), off + 15, 116), off + 16, 32), off + 17, 85), off + 18, 110), off + 19, 105), off + 20, 116), off + 21, 10);

fn p_after(s: ints, off: int) -> ints =
  let s = setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(s, off + 0, 65), off + 1, 102), off + 2, 116), off + 3, 101), off + 4, 114), off + 5, 61), off + 6, 110), off + 7, 101), off + 8, 116), off + 9, 119), off + 10, 111), off + 11, 114) in
  setb(setb(setb(setb(setb(setb(setb(setb(setb(s, off + 12, 107), off + 13, 46), off + 14, 116), off + 15, 97), off + 16, 114), off + 17, 103), off + 18, 101), off + 19, 116), off + 20, 10);

fn p_exec(s: ints, off: int) -> ints =
  let s = setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(s, off + 0, 69), off + 1, 120), off + 2, 101), off + 3, 99), off + 4, 83), off + 5, 116), off + 6, 97), off + 7, 114), off + 8, 116), off + 9, 61), off + 10, 47), off + 11, 117) in
  setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(s, off + 12, 115), off + 13, 114), off + 14, 47), off + 15, 98), off + 16, 105), off + 17, 110), off + 18, 47), off + 19, 97), off + 20, 112), off + 21, 112), off + 22, 10);

fn p_exec_empty(s: ints, off: int) -> ints =
  setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(s, off + 0, 69), off + 1, 120), off + 2, 101), off + 3, 99), off + 4, 83), off + 5, 116), off + 6, 97), off + 7, 114), off + 8, 116), off + 9, 61), off + 10, 10);

fn p_execstop(s: ints, off: int) -> ints =
  let s = setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(s, off + 0, 69), off + 1, 120), off + 2, 101), off + 3, 99), off + 4, 83), off + 5, 116), off + 6, 111), off + 7, 112), off + 8, 61), off + 9, 47), off + 10, 117), off + 11, 115) in
  setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(s, off + 12, 114), off + 13, 47), off + 14, 98), off + 15, 105), off + 16, 110), off + 17, 47), off + 18, 115), off + 19, 116), off + 20, 111), off + 21, 112), off + 22, 10);

fn p_t_simple(s: ints, off: int) -> ints =
  setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(s, off + 0, 84), off + 1, 121), off + 2, 112), off + 3, 101), off + 4, 61), off + 5, 115), off + 6, 105), off + 7, 109), off + 8, 112), off + 9, 108), off + 10, 101), off + 11, 10);

fn p_t_exec(s: ints, off: int) -> ints =
  setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(s, off + 0, 84), off + 1, 121), off + 2, 112), off + 3, 101), off + 4, 61), off + 5, 101), off + 6, 120), off + 7, 101), off + 8, 99), off + 9, 10);

fn p_t_forking(s: ints, off: int) -> ints =
  let s = setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(s, off + 0, 84), off + 1, 121), off + 2, 112), off + 3, 101), off + 4, 61), off + 5, 102), off + 6, 111), off + 7, 114), off + 8, 107), off + 9, 105), off + 10, 110), off + 11, 103) in
  setb(s, off + 12, 10);

fn p_t_oneshot(s: ints, off: int) -> ints =
  let s = setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(s, off + 0, 84), off + 1, 121), off + 2, 112), off + 3, 101), off + 4, 61), off + 5, 111), off + 6, 110), off + 7, 101), off + 8, 115), off + 9, 104), off + 10, 111), off + 11, 116) in
  setb(s, off + 12, 10);

fn p_t_dbus(s: ints, off: int) -> ints =
  setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(s, off + 0, 84), off + 1, 121), off + 2, 112), off + 3, 101), off + 4, 61), off + 5, 100), off + 6, 98), off + 7, 117), off + 8, 115), off + 9, 10);

fn p_t_notify(s: ints, off: int) -> ints =
  setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(s, off + 0, 84), off + 1, 121), off + 2, 112), off + 3, 101), off + 4, 61), off + 5, 110), off + 6, 111), off + 7, 116), off + 8, 105), off + 9, 102), off + 10, 121), off + 11, 10);

fn p_t_idle(s: ints, off: int) -> ints =
  setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(s, off + 0, 84), off + 1, 121), off + 2, 112), off + 3, 101), off + 4, 61), off + 5, 105), off + 6, 100), off + 7, 108), off + 8, 101), off + 9, 10);

fn p_t_bad(s: ints, off: int) -> ints =
  setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(s, off + 0, 84), off + 1, 121), off + 2, 112), off + 3, 101), off + 4, 61), off + 5, 100), off + 6, 97), off + 7, 101), off + 8, 109), off + 9, 111), off + 10, 110), off + 11, 10);

fn p_r_no(s: ints, off: int) -> ints =
  setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(s, off + 0, 82), off + 1, 101), off + 2, 115), off + 3, 116), off + 4, 97), off + 5, 114), off + 6, 116), off + 7, 61), off + 8, 110), off + 9, 111), off + 10, 10);

fn p_r_onsucc(s: ints, off: int) -> ints =
  let s = setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(s, off + 0, 82), off + 1, 101), off + 2, 115), off + 3, 116), off + 4, 97), off + 5, 114), off + 6, 116), off + 7, 61), off + 8, 111), off + 9, 110), off + 10, 45), off + 11, 115) in
  setb(setb(setb(setb(setb(setb(setb(s, off + 12, 117), off + 13, 99), off + 14, 99), off + 15, 101), off + 16, 115), off + 17, 115), off + 18, 10);

fn p_r_onfail(s: ints, off: int) -> ints =
  let s = setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(s, off + 0, 82), off + 1, 101), off + 2, 115), off + 3, 116), off + 4, 97), off + 5, 114), off + 6, 116), off + 7, 61), off + 8, 111), off + 9, 110), off + 10, 45), off + 11, 102) in
  setb(setb(setb(setb(setb(setb(setb(s, off + 12, 97), off + 13, 105), off + 14, 108), off + 15, 117), off + 16, 114), off + 17, 101), off + 18, 10);

fn p_r_onabn(s: ints, off: int) -> ints =
  let s = setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(s, off + 0, 82), off + 1, 101), off + 2, 115), off + 3, 116), off + 4, 97), off + 5, 114), off + 6, 116), off + 7, 61), off + 8, 111), off + 9, 110), off + 10, 45), off + 11, 97) in
  setb(setb(setb(setb(setb(setb(setb(setb(s, off + 12, 98), off + 13, 110), off + 14, 111), off + 15, 114), off + 16, 109), off + 17, 97), off + 18, 108), off + 19, 10);

fn p_r_onwd(s: ints, off: int) -> ints =
  let s = setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(s, off + 0, 82), off + 1, 101), off + 2, 115), off + 3, 116), off + 4, 97), off + 5, 114), off + 6, 116), off + 7, 61), off + 8, 111), off + 9, 110), off + 10, 45), off + 11, 119) in
  setb(setb(setb(setb(setb(setb(setb(setb(s, off + 12, 97), off + 13, 116), off + 14, 99), off + 15, 104), off + 16, 100), off + 17, 111), off + 18, 103), off + 19, 10);

fn p_r_onabrt(s: ints, off: int) -> ints =
  let s = setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(s, off + 0, 82), off + 1, 101), off + 2, 115), off + 3, 116), off + 4, 97), off + 5, 114), off + 6, 116), off + 7, 61), off + 8, 111), off + 9, 110), off + 10, 45), off + 11, 97) in
  setb(setb(setb(setb(setb(s, off + 12, 98), off + 13, 111), off + 14, 114), off + 15, 116), off + 16, 10);

fn p_r_always(s: ints, off: int) -> ints =
  let s = setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(s, off + 0, 82), off + 1, 101), off + 2, 115), off + 3, 116), off + 4, 97), off + 5, 114), off + 6, 116), off + 7, 61), off + 8, 97), off + 9, 108), off + 10, 119), off + 11, 97) in
  setb(setb(setb(s, off + 12, 121), off + 13, 115), off + 14, 10);

fn p_r_bad(s: ints, off: int) -> ints =
  let s = setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(s, off + 0, 82), off + 1, 101), off + 2, 115), off + 3, 116), off + 4, 97), off + 5, 114), off + 6, 116), off + 7, 61), off + 8, 115), off + 9, 111), off + 10, 109), off + 11, 101) in
  setb(setb(setb(setb(setb(setb(s, off + 12, 116), off + 13, 105), off + 14, 109), off + 15, 101), off + 16, 115), off + 17, 10);

fn p_onboot(s: ints, off: int) -> ints =
  let s = setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(s, off + 0, 79), off + 1, 110), off + 2, 66), off + 3, 111), off + 4, 111), off + 5, 116), off + 6, 83), off + 7, 101), off + 8, 99), off + 9, 61), off + 10, 53), off + 11, 109) in
  setb(setb(setb(s, off + 12, 105), off + 13, 110), off + 14, 10);

fn p_listen(s: ints, off: int) -> ints =
  let s = setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(s, off + 0, 76), off + 1, 105), off + 2, 115), off + 3, 116), off + 4, 101), off + 5, 110), off + 6, 83), off + 7, 116), off + 8, 114), off + 9, 101), off + 10, 97), off + 11, 109) in
  setb(setb(setb(setb(setb(setb(s, off + 12, 61), off + 13, 56), off + 14, 48), off + 15, 56), off + 16, 48), off + 17, 10);

fn p_wanted(s: ints, off: int) -> ints =
  let s = setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(s, off + 0, 87), off + 1, 97), off + 2, 110), off + 3, 116), off + 4, 101), off + 5, 100), off + 6, 66), off + 7, 121), off + 8, 61), off + 9, 109), off + 10, 117), off + 11, 108) in
  let s = setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(s, off + 12, 116), off + 13, 105), off + 14, 45), off + 15, 117), off + 16, 115), off + 17, 101), off + 18, 114), off + 19, 46), off + 20, 116), off + 21, 97), off + 22, 114), off + 23, 103) in
  setb(setb(setb(s, off + 24, 101), off + 25, 116), off + 26, 10);

fn p_noeq(s: ints, off: int) -> ints =
  let s = setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(s, off + 0, 66), off + 1, 97), off + 2, 100), off + 3, 76), off + 4, 105), off + 5, 110), off + 6, 101), off + 7, 87), off + 8, 105), off + 9, 116), off + 10, 104), off + 11, 111) in
  setb(setb(setb(setb(setb(setb(setb(setb(setb(s, off + 12, 117), off + 13, 116), off + 14, 69), off + 15, 113), off + 16, 117), off + 17, 97), off + 18, 108), off + 19, 115), off + 20, 10);

fn p_emptykey(s: ints, off: int) -> ints =
  setb(setb(setb(setb(setb(setb(setb(s, off + 0, 61), off + 1, 118), off + 2, 97), off + 3, 108), off + 4, 117), off + 5, 101), off + 6, 10);

fn p_badkey_dig(s: ints, off: int) -> ints =
  setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(s, off + 0, 49), off + 1, 75), off + 2, 101), off + 3, 121), off + 4, 61), off + 5, 118), off + 6, 97), off + 7, 108), off + 8, 117), off + 9, 101), off + 10, 10);

fn p_badkey_sym(s: ints, off: int) -> ints =
  let s = setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(setb(s, off + 0, 66), off + 1, 97), off + 2, 100), off + 3, 45), off + 4, 75), off + 5, 101), off + 6, 121), off + 7, 61), off + 8, 118), off + 9, 97), off + 10, 108), off + 11, 117) in
  setb(setb(s, off + 12, 101), off + 13, 10);


fn scan_ctrl_step(s: ints, i: int, n: int) -> ints =
  i >= n ? s :
  is_ctrl_bad(b(s, i)) == 1 ? ints_set(s, 12, 1) : s;

fn sec_id(s: ints, lo: int, hi: int) -> int =
  ex_unit(s, lo, hi) == 1 ? 1 :
  ex_service(s, lo, hi) == 1 ? 2 :
  ex_timer(s, lo, hi) == 1 ? 3 :
  ex_socket(s, lo, hi) == 1 ? 4 :
  ex_install(s, lo, hi) == 1 ? 5 : 0;

fn is_type_ok(s: ints, lo: int, hi: int) -> int =
  ex_t_simple(s, lo, hi) == 1 ? 1 :
  ex_t_exec(s, lo, hi) == 1 ? 1 :
  ex_t_forking(s, lo, hi) == 1 ? 1 :
  ex_t_oneshot(s, lo, hi) == 1 ? 1 :
  ex_t_dbus(s, lo, hi) == 1 ? 1 :
  ex_t_notify(s, lo, hi) == 1 ? 1 :
  ex_t_idle(s, lo, hi) == 1 ? 1 : 0;

fn is_restart_ok(s: ints, lo: int, hi: int) -> int =
  ex_r_no(s, lo, hi) == 1 ? 1 :
  ex_r_onsucc(s, lo, hi) == 1 ? 1 :
  ex_r_onfail(s, lo, hi) == 1 ? 1 :
  ex_r_onabn(s, lo, hi) == 1 ? 1 :
  ex_r_onwd(s, lo, hi) == 1 ? 1 :
  ex_r_onabrt(s, lo, hi) == 1 ? 1 :
  ex_r_always(s, lo, hi) == 1 ? 1 : 0;

fn sec_bit(sid: int) -> int =
  sid == 1 ? 2 :
  sid == 2 ? 4 :
  sid == 3 ? 8 :
  sid == 4 ? 16 :
  sid == 5 ? 32 : 0;

fn handle_section(s: ints, lo: int, hi: int) -> ints =
  let sid = sec_id(s, lo, hi) in
  let bit = sec_bit(sid) in
  let mask = ints_get(s, 15, 0) in
  let dup = (bit != 0 ? ((mask & bit) != 0 ? 1 : 0) : 0) in
  let err =
    (hi - lo < 2 ? 1 : (b(s, hi - 1) != 93 ? 1 : 0)) == 1 ? 2 :
    sid == 0 ? 3 :
    dup == 1 ? 4 : 0 in
  let s1 = err != 0 ? ints_set(s, 16, err) : s in
  let s2 = err == 0 ? ints_set(s1, 14, sid) : s1 in
  err == 0 ? ints_set(s2, 15, mask | bit) : s2;

fn handle_assign(s: ints, lo: int, hi: int) -> ints =
  let sec = ints_get(s, 14, 0) in
  let eq = ints_get(s, 20, -1) in
  let k_ok = ints_get(s, 21, 0) in
  let val_lo = eq + 1 in
  let val_len = hi - val_lo in
  let is_svc = sec == 2 ? 1 : 0 in
  let is_t = (is_svc == 1 ? (eq > lo ? ex_k_type(s, lo, eq) : 0) : 0) in
  let is_r = (is_svc == 1 ? (eq > lo ? ex_k_restart(s, lo, eq) : 0) : 0) in
  let is_es = (is_svc == 1 ? (eq > lo ? ex_k_execstart(s, lo, eq) : 0) : 0) in
  let is_ep = (is_svc == 1 ? (eq > lo ? ex_k_execstop(s, lo, eq) : 0) : 0) in
  let err =
    sec == 0 ? 5 :
    eq < 0 ? 6 :
    eq == lo ? 6 :
    k_ok == 0 ? 6 :
    (is_t == 1 ? (is_type_ok(s, val_lo, hi) == 0 ? 1 : 0) : 0) == 1 ? 7 :
    (is_r == 1 ? (is_restart_ok(s, val_lo, hi) == 0 ? 1 : 0) : 0) == 1 ? 8 : 0 in
  let s1 = err != 0 ? ints_set(s, 16, err) : s in
  let s2 = (is_es == 1 ? (val_len > 0 ? ints_set(s1, 17, 1) : s1) : s1) in
  let s3 = (is_ep == 1 ? (val_len > 0 ? ints_set(s2, 18, 1) : s2) : s2) in
  (is_t == 1 ? (ex_t_oneshot(s3, val_lo, hi) == 1 ? ints_set(s3, 19, 1) : s3) : s3);

fn process_line(s: ints, lo: int, hi_raw: int) -> ints =
  let hi = (hi_raw > lo ? (b(s, hi_raw - 1) == 13 ? (hi_raw - 1) : hi_raw) : hi_raw) in
  let len = hi - lo in
  let c0 = len > 0 ? b(s, lo) : 0 in
  let is_blank = len == 0 ? 1 : 0 in
  let is_comment = (c0 == 35 ? 1 : (c0 == 59 ? 1 : 0)) in
  let is_sec = c0 == 91 ? 1 : 0 in
  ints_get(s, 16, 0) != 0 ? s :
  is_blank == 1 ? s :
  is_comment == 1 ? s :
  is_sec == 1 ? handle_section(s, lo, hi) :
  handle_assign(s, lo, hi);

fn line_step(s: ints, i: int, n: int) -> ints =
  let is_nl = (i == n ? 1 : (b(s, i) == 10 ? 1 : 0)) in
  let lo = ints_get(s, 13, 0) in
  let eq = ints_get(s, 20, -1) in
  let ch = i < n ? b(s, i) : 0 in
  let upd_eq = (is_nl == 0 ? (eq < 0 ? (ch == 61 ? 1 : 0) : 0) : 0) in
  let chk_k = (is_nl == 0 ? (eq < 0 ? (ch != 61 ? (ch != 13 ? 1 : 0) : 0) : 0) : 0) in
  let k_char_ok = (i == lo ? is_alpha(ch) : is_alnum(ch)) in
  let s0 = upd_eq == 1 ? ints_set(s, 20, i) : s in
  let s1 = (chk_k == 1 ? (k_char_ok == 0 ? ints_set(s0, 21, 0) : s0) : s0) in
  let s2 = is_nl == 1 ? process_line(s1, lo, i) : s1 in
  let s3 = is_nl == 1 ? ints_set(s2, 13, i + 1) : s2 in
  let s4 = is_nl == 1 ? ints_set(s3, 20, -1) : s3 in
  is_nl == 1 ? ints_set(s4, 21, 1) : s4;

fn validate_unit(s: ints) -> ints =
  let n = ints_get(s, 11, 0) in
  let s = ints_set(s, 12, 0) in
  let s = ints_set(s, 13, 0) in
  let s = ints_set(s, 14, 0) in
  let s = ints_set(s, 15, 0) in
  let s = ints_set(s, 16, 0) in
  let s = ints_set(s, 17, 0) in
  let s = ints_set(s, 18, 0) in
  let s = ints_set(s, 19, 0) in
  let s = ints_set(s, 20, -1) in
  let s = ints_set(s, 21, 1) in
  let s = iterate(scan_ctrl_step, n, s, n) in
  let s = (n > 0 ? (n <= 512 ? iterate(line_step, n + 1, s, n) : s) : s) in
  let mask = ints_get(s, 15, 0) in
  let has_unit = (mask & 2) != 0 ? 1 : 0 in
  let has_svc = (mask & 4) != 0 ? 1 : 0 in
  let has_kind = (mask & 28) != 0 ? 1 : 0 in
  let svc_ok =
    has_svc == 0 ? 1 :
    ints_get(s, 17, 0) == 1 ? 1 :
    ints_get(s, 19, 0) == 1 ? 1 :
    ints_get(s, 18, 0) == 1 ? 1 : 0 in
  let code =
    n < 1 ? 1 :
    n > 512 ? 1 :
    ints_get(s, 12, 0) == 1 ? 1 :
    ints_get(s, 16, 0) != 0 ? ints_get(s, 16, 0) :
    has_unit == 0 ? 10 :
    has_kind == 0 ? 11 :
    svc_ok == 0 ? 12 : 0 in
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
  let st = ints_set(ints_set(ints_set(ints_set(ints_set(s, 0, 1398362948), 1, 0), 2, 0), 3, 0), 4, 0) in
  let st = (let s = clear_buf(st, 512) in   let s = p_sec_u(s, 0) in   let s = p_desc(s, 7) in   let s = p_sec_s(s, 29) in   let s = p_exec(s, 39) in   let s = p_sec_i(s, 62) in   let s = p_wanted(s, 72) in   ints_set(s, 11, 99)) in
  let st = rec_vec(validate_unit(st), 0, 0) in
  let st = (let s = clear_buf(st, 512) in   let s = p_c_hash(s, 0) in   let s = p_c_semi(s, 10) in   let s = p_sec_u_crlf(s, 21) in   let s = p_after(s, 29) in   let s = p_sec_s_crlf(s, 50) in   let s = p_exec(s, 61) in   ints_set(s, 11, 84)) in
  let st = rec_vec(validate_unit(st), 1, 0) in
  let st = (let s = clear_buf(st, 512) in   let s = p_sec_u(s, 0) in   let s = p_sec_s(s, 7) in   let s = p_t_simple(s, 17) in   let s = p_exec(s, 29) in   ints_set(s, 11, 52)) in
  let st = rec_vec(validate_unit(st), 2, 0) in
  let st = (let s = clear_buf(st, 512) in   let s = p_sec_u(s, 0) in   let s = p_sec_s(s, 7) in   let s = p_t_exec(s, 17) in   let s = p_exec(s, 27) in   ints_set(s, 11, 50)) in
  let st = rec_vec(validate_unit(st), 3, 0) in
  let st = (let s = clear_buf(st, 512) in   let s = p_sec_u(s, 0) in   let s = p_sec_s(s, 7) in   let s = p_t_forking(s, 17) in   let s = p_exec(s, 30) in   ints_set(s, 11, 53)) in
  let st = rec_vec(validate_unit(st), 4, 0) in
  let st = (let s = clear_buf(st, 512) in   let s = p_sec_u(s, 0) in   let s = p_sec_s(s, 7) in   let s = p_t_oneshot(s, 17) in   ints_set(s, 11, 30)) in
  let st = rec_vec(validate_unit(st), 5, 0) in
  let st = (let s = clear_buf(st, 512) in   let s = p_sec_u(s, 0) in   let s = p_sec_s(s, 7) in   let s = p_t_dbus(s, 17) in   let s = p_exec(s, 27) in   ints_set(s, 11, 50)) in
  let st = rec_vec(validate_unit(st), 6, 0) in
  let st = (let s = clear_buf(st, 512) in   let s = p_sec_u(s, 0) in   let s = p_sec_s(s, 7) in   let s = p_t_notify(s, 17) in   let s = p_exec(s, 29) in   ints_set(s, 11, 52)) in
  let st = rec_vec(validate_unit(st), 7, 0) in
  let st = (let s = clear_buf(st, 512) in   let s = p_sec_u(s, 0) in   let s = p_sec_s(s, 7) in   let s = p_t_idle(s, 17) in   let s = p_exec(s, 27) in   ints_set(s, 11, 50)) in
  let st = rec_vec(validate_unit(st), 8, 0) in
  let st = (let s = clear_buf(st, 512) in   let s = p_sec_u(s, 0) in   let s = p_sec_s(s, 7) in   let s = p_r_no(s, 17) in   let s = p_exec(s, 28) in   ints_set(s, 11, 51)) in
  let st = rec_vec(validate_unit(st), 9, 0) in
  let st = (let s = clear_buf(st, 512) in   let s = p_sec_u(s, 0) in   let s = p_sec_s(s, 7) in   let s = p_r_onsucc(s, 17) in   let s = p_exec(s, 36) in   ints_set(s, 11, 59)) in
  let st = rec_vec(validate_unit(st), 10, 0) in
  let st = (let s = clear_buf(st, 512) in   let s = p_sec_u(s, 0) in   let s = p_sec_s(s, 7) in   let s = p_r_onfail(s, 17) in   let s = p_exec(s, 36) in   ints_set(s, 11, 59)) in
  let st = rec_vec(validate_unit(st), 11, 0) in
  let st = (let s = clear_buf(st, 512) in   let s = p_sec_u(s, 0) in   let s = p_sec_s(s, 7) in   let s = p_r_onabn(s, 17) in   let s = p_exec(s, 37) in   ints_set(s, 11, 60)) in
  let st = rec_vec(validate_unit(st), 12, 0) in
  let st = (let s = clear_buf(st, 512) in   let s = p_sec_u(s, 0) in   let s = p_sec_s(s, 7) in   let s = p_r_onwd(s, 17) in   let s = p_exec(s, 37) in   ints_set(s, 11, 60)) in
  let st = rec_vec(validate_unit(st), 13, 0) in
  let st = (let s = clear_buf(st, 512) in   let s = p_sec_u(s, 0) in   let s = p_sec_s(s, 7) in   let s = p_r_onabrt(s, 17) in   let s = p_exec(s, 34) in   ints_set(s, 11, 57)) in
  let st = rec_vec(validate_unit(st), 14, 0) in
  let st = (let s = clear_buf(st, 512) in   let s = p_sec_u(s, 0) in   let s = p_sec_s(s, 7) in   let s = p_r_always(s, 17) in   let s = p_execstop(s, 32) in   ints_set(s, 11, 55)) in
  let st = rec_vec(validate_unit(st), 15, 0) in
  let st = (let s = clear_buf(st, 512) in   let s = p_sec_u(s, 0) in   let s = p_desc(s, 7) in   let s = p_sec_t(s, 29) in   let s = p_onboot(s, 37) in   let s = p_sec_i(s, 52) in   let s = p_wanted(s, 62) in   ints_set(s, 11, 89)) in
  let st = rec_vec(validate_unit(st), 16, 0) in
  let st = (let s = clear_buf(st, 512) in   let s = p_sec_u(s, 0) in   let s = p_desc(s, 7) in   let s = p_sec_sk(s, 29) in   let s = p_listen(s, 38) in   let s = p_sec_i(s, 56) in   let s = p_wanted(s, 66) in   ints_set(s, 11, 93)) in
  let st = rec_vec(validate_unit(st), 17, 0) in
  let st = (let s = clear_buf(st, 512) in   ints_set(s, 11, 0)) in
  let st = rec_vec(validate_unit(st), 18, 1) in
  let st = (let s = clear_buf(st, 512) in   let s = p_sec_u(s, 0) in   let s = p_sec_s(s, 7) in   let s = p_exec(s, 17) in   let s = setb(s, 40, 0) in   ints_set(s, 11, 41)) in
  let st = rec_vec(validate_unit(st), 19, 1) in
  let st = (let s = clear_buf(st, 512) in   let s = p_sec_u(s, 0) in   let s = p_sec_s(s, 7) in   let s = p_exec(s, 17) in   let s = setb(s, 40, 7) in   ints_set(s, 11, 41)) in
  let st = rec_vec(validate_unit(st), 20, 1) in
  let st = (let s = clear_buf(st, 512) in   let s = p_sec_u(s, 0) in   let s = p_sec_s(s, 7) in   let s = p_exec(s, 17) in   let s = setb(s, 40, 127) in   ints_set(s, 11, 41)) in
  let st = rec_vec(validate_unit(st), 21, 1) in
  let st = (let s = clear_buf(st, 512) in   let s = p_sec_u(s, 0) in   let s = p_sec_unclosed(s, 7) in   let s = p_exec(s, 16) in   ints_set(s, 11, 39)) in
  let st = rec_vec(validate_unit(st), 22, 2) in
  let st = (let s = clear_buf(st, 512) in   let s = p_sec_junk(s, 0) in   let s = p_sec_s(s, 12) in   let s = p_exec(s, 22) in   ints_set(s, 11, 45)) in
  let st = rec_vec(validate_unit(st), 23, 2) in
  let st = (let s = clear_buf(st, 512) in   let s = p_sec_u(s, 0) in   let s = p_sec_bad(s, 7) in   let s = p_exec(s, 17) in   ints_set(s, 11, 40)) in
  let st = rec_vec(validate_unit(st), 24, 3) in
  let st = (let s = clear_buf(st, 512) in   let s = p_sec_bad(s, 0) in   let s = p_sec_s(s, 10) in   let s = p_exec(s, 20) in   ints_set(s, 11, 43)) in
  let st = rec_vec(validate_unit(st), 25, 3) in
  let st = (let s = clear_buf(st, 512) in   let s = p_sec_u(s, 0) in   let s = p_sec_u(s, 7) in   let s = p_sec_s(s, 14) in   let s = p_exec(s, 24) in   ints_set(s, 11, 47)) in
  let st = rec_vec(validate_unit(st), 26, 4) in
  let st = (let s = clear_buf(st, 512) in   let s = p_sec_u(s, 0) in   let s = p_sec_s(s, 7) in   let s = p_exec(s, 17) in   let s = p_sec_s(s, 40) in   ints_set(s, 11, 50)) in
  let st = rec_vec(validate_unit(st), 27, 4) in
  let st = (let s = clear_buf(st, 512) in   let s = p_desc(s, 0) in   let s = p_sec_u(s, 22) in   let s = p_sec_s(s, 29) in   let s = p_exec(s, 39) in   ints_set(s, 11, 62)) in
  let st = rec_vec(validate_unit(st), 28, 5) in
  let st = (let s = clear_buf(st, 512) in   let s = p_exec(s, 0) in   let s = p_sec_u(s, 23) in   let s = p_sec_s(s, 30) in   ints_set(s, 11, 40)) in
  let st = rec_vec(validate_unit(st), 29, 5) in
  let st = (let s = clear_buf(st, 512) in   let s = p_sec_u(s, 0) in   let s = p_noeq(s, 7) in   let s = p_sec_s(s, 28) in   let s = p_exec(s, 38) in   ints_set(s, 11, 61)) in
  let st = rec_vec(validate_unit(st), 30, 6) in
  let st = (let s = clear_buf(st, 512) in   let s = p_sec_u(s, 0) in   let s = p_emptykey(s, 7) in   let s = p_sec_s(s, 14) in   let s = p_exec(s, 24) in   ints_set(s, 11, 47)) in
  let st = rec_vec(validate_unit(st), 31, 6) in
  let st = (let s = clear_buf(st, 512) in   let s = p_sec_u(s, 0) in   let s = p_badkey_dig(s, 7) in   let s = p_sec_s(s, 18) in   let s = p_exec(s, 28) in   ints_set(s, 11, 51)) in
  let st = rec_vec(validate_unit(st), 32, 6) in
  let st = (let s = clear_buf(st, 512) in   let s = p_sec_u(s, 0) in   let s = p_badkey_sym(s, 7) in   let s = p_sec_s(s, 21) in   let s = p_exec(s, 31) in   ints_set(s, 11, 54)) in
  let st = rec_vec(validate_unit(st), 33, 6) in
  let st = (let s = clear_buf(st, 512) in   let s = p_sec_u(s, 0) in   let s = p_sec_s(s, 7) in   let s = p_t_bad(s, 17) in   let s = p_exec(s, 29) in   ints_set(s, 11, 52)) in
  let st = rec_vec(validate_unit(st), 34, 7) in
  let st = (let s = clear_buf(st, 512) in   let s = p_sec_u(s, 0) in   let s = p_sec_s(s, 7) in   let s = p_r_bad(s, 17) in   let s = p_exec(s, 35) in   ints_set(s, 11, 58)) in
  let st = rec_vec(validate_unit(st), 35, 8) in
  let st = (let s = clear_buf(st, 512) in   let s = p_sec_s(s, 0) in   let s = p_exec(s, 10) in   ints_set(s, 11, 33)) in
  let st = rec_vec(validate_unit(st), 36, 10) in
  let st = (let s = clear_buf(st, 512) in   let s = p_sec_t(s, 0) in   let s = p_onboot(s, 8) in   ints_set(s, 11, 23)) in
  let st = rec_vec(validate_unit(st), 37, 10) in
  let st = (let s = clear_buf(st, 512) in   let s = p_sec_u(s, 0) in   let s = p_desc(s, 7) in   ints_set(s, 11, 29)) in
  let st = rec_vec(validate_unit(st), 38, 11) in
  let st = (let s = clear_buf(st, 512) in   let s = p_sec_u(s, 0) in   let s = p_sec_i(s, 7) in   let s = p_wanted(s, 17) in   ints_set(s, 11, 44)) in
  let st = rec_vec(validate_unit(st), 39, 11) in
  let st = (let s = clear_buf(st, 512) in   let s = p_sec_u(s, 0) in   let s = p_sec_s(s, 7) in   let s = p_t_simple(s, 17) in   ints_set(s, 11, 29)) in
  let st = rec_vec(validate_unit(st), 40, 12) in
  let st = (let s = clear_buf(st, 512) in   let s = p_sec_u(s, 0) in   let s = p_sec_s(s, 7) in   let s = p_exec_empty(s, 17) in   ints_set(s, 11, 28)) in
  let st = rec_vec(validate_unit(st), 41, 12) in
  let st = (let s = clear_buf(st, 512) in   let s = p_sec_u(s, 0) in   let s = p_sec_s(s, 7) in   let s = p_r_always(s, 17) in   ints_set(s, 11, 32)) in
  let st = rec_vec(validate_unit(st), 42, 12) in
  let st = (let s = clear_buf(st, 512) in   let s = p_sec_u(s, 0) in   let s = p_sec_s(s, 7) in   ints_set(s, 11, 17)) in
  let st = rec_vec(validate_unit(st), 43, 12) in
  let ok_all = (ints_get(st, 2, 1) == 0 ? (ints_get(st, 3, 0) == 44 ? 1 : 0) : 0) in
  ints_set(st, 4, ok_all);
