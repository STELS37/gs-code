// Keepalived keepalived.conf VRRP block & bounds validator
// Pure-GS Zero-Libc ELF64. Strict linear s:ints, flat iterate, zero recursion, no bit-31 shifts.
// ABI: --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
// Magic: 0x4B415650 ("KAVP" = 1262573136), 44 self-test vectors.
//
// State layout in s:ints (8192 elements):
//   0..1023     : input ASCII bytes buffer
//   7800..7839  : current token byte buffer (max 32 chars)
//   7900        : err (0=ok, >0 error code)
//   7901        : mode (0=ws, 1=tok, 2=comment)
//   7902        : inst_count (max 8)
//   7903        : cur_flags (1=state,2=iface,4=vrid,8=prio,16=advert,32=vip_block)
//   7904        : vip_count (in current virtual_ipaddress block)
//   7905        : tok_len
//   7906        : total_vips
//   7907        : last_vrid
//   7908        : last_prio
//   7909        : last_advert
//   7910        : last_state (1=MASTER, 2=BACKUP)
//   7911        : cur_vrid
//   7912        : tok_hash
//   7913        : pstate (0=top, 1=name, 2=open_brace, 10=in_inst, 11=state, 12=iface,
//                         13=vrid, 14=prio, 15=advert, 16=vip_open, 20=in_vip)
//   7914        : tok_uint (-1 if non-digit/overflow)
//   7915        : tok_name_ok (1 if all [A-Za-z0-9_-])
//   7916        : tok_iface_ok (1 if all [A-Za-z0-9._-])
//   7917        : ip_ok (1 while valid IPv4/CIDR prefix)
//   7918        : ip_dots
//   7919        : ip_slash
//   7920..7927  : inst_name_hashes[0..7]
//   7928..7935  : inst_vrids[0..7]
//   7936..7943  : summary [magic, pass_cnt, total, fail_cnt, inst_cnt, total_vips, last_vrid, last_prio]
//   7944        : ip_digs
//   7945        : ip_val
//   8000..8043  : per-test pass bits

fn rd(s:ints, idx:int) -> int = ints_get(s, idx, 0);
fn wr(s:ints, idx:int, val:int) -> ints = ints_set(s, idx, val);

fn is_ws(c:int) -> int = ((c == 32) || (c == 9) || (c == 13)) ? 1 : 0;
fn is_nl(c:int) -> int = (c == 10) ? 1 : 0;
fn is_cmt(c:int) -> int = ((c == 35) || (c == 33)) ? 1 : 0;
fn is_digit(c:int) -> int = ((c >= 48) && (c <= 57)) ? 1 : 0;
fn is_alpha(c:int) -> int = (((c >= 65) && (c <= 90)) || ((c >= 97) && (c <= 122))) ? 1 : 0;
fn is_valid_byte(c:int) -> int =
  ((c == 9) || (c == 10) || (c == 13) || ((c >= 32) && (c <= 126))) ? 1 : 0;
fn is_name_char(c:int) -> int =
  ((is_alpha(c) == 1) || (is_digit(c) == 1) || (c == 95) || (c == 45)) ? 1 : 0;
fn is_iface_char(c:int) -> int =
  ((is_name_char(c) == 1) || (c == 46)) ? 1 : 0;

fn tb(s:ints, k:int) -> int = rd(s, 7800 + k);

fn kw_eq1(s:ints, tl:int, c0:int) -> int =
  ((tl == 1) && (tb(s, 0) == c0)) ? 1 : 0;

fn kw_eq5(s:ints, tl:int, c0:int, c1:int, c2:int, c3:int, c4:int) -> int =
  ((tl == 5) && (tb(s, 0) == c0) && (tb(s, 1) == c1) && (tb(s, 2) == c2) && (tb(s, 3) == c3) && (tb(s, 4) == c4)) ? 1 : 0;

fn kw_eq6(s:ints, tl:int, c0:int, c1:int, c2:int, c3:int, c4:int, c5:int) -> int =
  ((tl == 6) && (tb(s, 0) == c0) && (tb(s, 1) == c1) && (tb(s, 2) == c2) && (tb(s, 3) == c3) && (tb(s, 4) == c4) && (tb(s, 5) == c5)) ? 1 : 0;

fn kw_eq8(s:ints, tl:int, c0:int, c1:int, c2:int, c3:int, c4:int, c5:int, c6:int, c7:int) -> int =
  ((tl == 8) && (tb(s, 0) == c0) && (tb(s, 1) == c1) && (tb(s, 2) == c2) && (tb(s, 3) == c3) &&
   (tb(s, 4) == c4) && (tb(s, 5) == c5) && (tb(s, 6) == c6) && (tb(s, 7) == c7)) ? 1 : 0;

fn kw_eq9(s:ints, tl:int, c0:int, c1:int, c2:int, c3:int, c4:int, c5:int, c6:int, c7:int, c8:int) -> int =
  ((tl == 9) && (tb(s, 0) == c0) && (tb(s, 1) == c1) && (tb(s, 2) == c2) && (tb(s, 3) == c3) &&
   (tb(s, 4) == c4) && (tb(s, 5) == c5) && (tb(s, 6) == c6) && (tb(s, 7) == c7) && (tb(s, 8) == c8)) ? 1 : 0;

fn kw_eq10(s:ints, tl:int, c0:int, c1:int, c2:int, c3:int, c4:int, c5:int, c6:int, c7:int, c8:int, c9:int) -> int =
  ((tl == 10) && (tb(s, 0) == c0) && (tb(s, 1) == c1) && (tb(s, 2) == c2) && (tb(s, 3) == c3) &&
   (tb(s, 4) == c4) && (tb(s, 5) == c5) && (tb(s, 6) == c6) && (tb(s, 7) == c7) && (tb(s, 8) == c8) && (tb(s, 9) == c9)) ? 1 : 0;

fn is_kw_vrrp_instance(s:ints, tl:int) -> int =
  ((tl == 13) && (tb(s, 0) == 118) && (tb(s, 1) == 114) && (tb(s, 2) == 114) && (tb(s, 3) == 112) &&
   (tb(s, 4) == 95) && (tb(s, 5) == 105) && (tb(s, 6) == 110) && (tb(s, 7) == 115) && (tb(s, 8) == 116) &&
   (tb(s, 9) == 97) && (tb(s, 10) == 110) && (tb(s, 11) == 99) && (tb(s, 12) == 101)) ? 1 : 0;

fn is_kw_vrid(s:ints, tl:int) -> int =
  ((tl == 17) && (tb(s, 0) == 118) && (tb(s, 1) == 105) && (tb(s, 2) == 114) && (tb(s, 3) == 116) &&
   (tb(s, 4) == 117) && (tb(s, 5) == 97) && (tb(s, 6) == 108) && (tb(s, 7) == 95) && (tb(s, 8) == 114) &&
   (tb(s, 9) == 111) && (tb(s, 10) == 117) && (tb(s, 11) == 116) && (tb(s, 12) == 101) && (tb(s, 13) == 114) &&
   (tb(s, 14) == 95) && (tb(s, 15) == 105) && (tb(s, 16) == 100)) ? 1 : 0;

fn is_kw_vip(s:ints, tl:int) -> int =
  ((tl == 17) && (tb(s, 0) == 118) && (tb(s, 1) == 105) && (tb(s, 2) == 114) && (tb(s, 3) == 116) &&
   (tb(s, 4) == 117) && (tb(s, 5) == 97) && (tb(s, 6) == 108) && (tb(s, 7) == 95) && (tb(s, 8) == 105) &&
   (tb(s, 9) == 112) && (tb(s, 10) == 97) && (tb(s, 11) == 100) && (tb(s, 12) == 100) && (tb(s, 13) == 114) &&
   (tb(s, 14) == 101) && (tb(s, 15) == 115) && (tb(s, 16) == 115)) ? 1 : 0;

fn is_dup_slot(s:ints, base:int, k:int, cnt:int, val:int) -> int =
  ((k < cnt) && (rd(s, base + k) == val)) ? 1 : 0;

fn is_dup8(s:ints, base:int, cnt:int, val:int) -> int =
  ((is_dup_slot(s, base, 0, cnt, val) + is_dup_slot(s, base, 1, cnt, val) +
    is_dup_slot(s, base, 2, cnt, val) + is_dup_slot(s, base, 3, cnt, val) +
    is_dup_slot(s, base, 4, cnt, val) + is_dup_slot(s, base, 5, cnt, val) +
    is_dup_slot(s, base, 6, cnt, val) + is_dup_slot(s, base, 7, cnt, val)) > 0) ? 1 : 0;

fn wr_slot(s:ints, k:int, base:int, idx:int, val:int) -> ints =
  let old = rd(s, base + k) in
  wr(s, base + k, (k == idx) ? val : old);

fn wr_all_slots(s:ints, base:int, idx:int, val:int) -> ints =
  let w0 = wr_slot(s, 0, base, idx, val) in
  let w1 = wr_slot(w0, 1, base, idx, val) in
  let w2 = wr_slot(w1, 2, base, idx, val) in
  let w3 = wr_slot(w2, 3, base, idx, val) in
  let w4 = wr_slot(w3, 4, base, idx, val) in
  let w5 = wr_slot(w4, 5, base, idx, val) in
  let w6 = wr_slot(w5, 6, base, idx, val) in
  wr_slot(w6, 7, base, idx, val);

fn reset_tok(s:ints) -> ints =
  let s0 = wr(s, 7905, 0) in
  let s1 = wr(s0, 7912, 5381) in
  let s2 = wr(s1, 7914, 0) in
  let s3 = wr(s2, 7915, 1) in
  let s4 = wr(s3, 7916, 1) in
  let s5 = wr(s4, 7917, 1) in
  let s6 = wr(s5, 7918, 0) in
  let s7 = wr(s6, 7919, 0) in
  let s8 = wr(s7, 7944, 0) in
  wr(s8, 7945, 0);

fn on_token(s:ints) -> ints =
  let o_e = rd(s, 7900) in
  let ps = rd(s, 7913) in
  let tl = rd(s, 7905) in
  let fl = rd(s, 7903) in
  let cnt = rd(s, 7902) in
  let vc = rd(s, 7904) in
  let tv = rd(s, 7906) in
  let th = rd(s, 7912) in
  let th_nz = (th == 0) ? 1 : th in
  let tu = rd(s, 7914) in
  let tu_ok = ((tu >= 1) && (tu <= 255)) ? 1 : 0 in
  let nok = rd(s, 7915) in
  let iok = rd(s, 7916) in
  let ip_ok = rd(s, 7917) in
  let ip_dots = rd(s, 7918) in
  let ip_digs = rd(s, 7944) in
  let lvr = rd(s, 7911) in

  let is_lb = kw_eq1(s, tl, 123) in
  let is_rb = kw_eq1(s, tl, 125) in
  let is_inst = is_kw_vrrp_instance(s, tl) in
  let is_st = kw_eq5(s, tl, 115, 116, 97, 116, 101) in
  let is_m = kw_eq6(s, tl, 77, 65, 83, 84, 69, 82) in
  let is_b = kw_eq6(s, tl, 66, 65, 67, 75, 85, 80) in
  let is_if = kw_eq9(s, tl, 105, 110, 116, 101, 114, 102, 97, 99, 101) in
  let is_vr = is_kw_vrid(s, tl) in
  let is_pr = kw_eq8(s, tl, 112, 114, 105, 111, 114, 105, 116, 121) in
  let is_ad = kw_eq10(s, tl, 97, 100, 118, 101, 114, 116, 95, 105, 110, 116) in
  let is_vp = is_kw_vip(s, tl) in

  let t0_ok = ((ps == 0) && (is_inst == 1)) ? 1 : 0 in
  let t1_ok = ((ps == 1) && (tl >= 1) && (tl <= 31) && (nok == 1) && (cnt < 8) && (is_dup8(s, 7920, cnt, th_nz) == 0)) ? 1 : 0 in
  let t2_ok = ((ps == 2) && (is_lb == 1)) ? 1 : 0 in

  let t10_close = ((ps == 10) && (is_rb == 1) && (fl == 63) && (is_dup8(s, 7928, cnt, lvr) == 0)) ? 1 : 0 in
  let t10_st = ((ps == 10) && (is_st == 1) && ((fl % 2) == 0)) ? 1 : 0 in
  let t10_if = ((ps == 10) && (is_if == 1) && (((fl / 2) % 2) == 0)) ? 1 : 0 in
  let t10_vr = ((ps == 10) && (is_vr == 1) && (((fl / 4) % 2) == 0)) ? 1 : 0 in
  let t10_pr = ((ps == 10) && (is_pr == 1) && (((fl / 8) % 2) == 0)) ? 1 : 0 in
  let t10_ad = ((ps == 10) && (is_ad == 1) && (((fl / 16) % 2) == 0)) ? 1 : 0 in
  let t10_vp = ((ps == 10) && (is_vp == 1) && (((fl / 32) % 2) == 0)) ? 1 : 0 in

  let t11_m = ((ps == 11) && (is_m == 1)) ? 1 : 0 in
  let t11_b = ((ps == 11) && (is_b == 1)) ? 1 : 0 in
  let t12_ok = ((ps == 12) && (tl >= 1) && (tl <= 15) && (iok == 1)) ? 1 : 0 in
  let t13_ok = ((ps == 13) && (tu_ok == 1) && (is_dup8(s, 7928, cnt, tu) == 0)) ? 1 : 0 in
  let t14_ok = ((ps == 14) && (tu_ok == 1)) ? 1 : 0 in
  let t15_ok = ((ps == 15) && (tu_ok == 1)) ? 1 : 0 in
  let t16_ok = ((ps == 16) && (is_lb == 1)) ? 1 : 0 in

  let t20_close = ((ps == 20) && (is_rb == 1) && (vc >= 1)) ? 1 : 0 in
  let t20_ip = ((ps == 20) && (is_rb == 0) && (ip_ok == 1) && (ip_dots == 3) && (ip_digs >= 1)) ? 1 : 0 in

  let any_ok = ((t0_ok + t1_ok + t2_ok + t10_close + t10_st + t10_if + t10_vr + t10_pr + t10_ad + t10_vp +
                 t11_m + t11_b + t12_ok + t13_ok + t14_ok + t15_ok + t16_ok + t20_close + t20_ip) > 0) ? 1 : 0 in

  let next_ps =
    (t0_ok == 1) ? 1 :
    ((t1_ok == 1) ? 2 :
    ((t2_ok == 1) ? 10 :
    ((t10_close == 1) ? 0 :
    ((t10_st == 1) ? 11 :
    ((t10_if == 1) ? 12 :
    ((t10_vr == 1) ? 13 :
    ((t10_pr == 1) ? 14 :
    ((t10_ad == 1) ? 15 :
    ((t10_vp == 1) ? 16 :
    (((t11_m + t11_b + t12_ok + t13_ok + t14_ok + t15_ok) > 0) ? 10 :
    ((t16_ok == 1) ? 20 :
    ((t20_close == 1) ? 10 : ps)))))))))))) in

  let add_fl = (t11_m + t11_b) * 1 + t12_ok * 2 + t13_ok * 4 + t14_ok * 8 + t15_ok * 16 + t16_ok * 32 in
  let new_fl = (t2_ok == 1) ? 0 : (fl + add_fl) in
  let new_e = ((o_e == 0) && (any_ok == 0)) ? (10 + ps) : o_e in

  let s1 = wr_all_slots(s, 7920, ((o_e == 0) && (t1_ok == 1)) ? cnt : -1, th_nz) in
  let s2 = wr_all_slots(s1, 7928, ((o_e == 0) && (t10_close == 1)) ? cnt : -1, lvr) in
  let o_lvr = rd(s2, 7907) in
  let o_lpr = rd(s2, 7908) in
  let o_lad = rd(s2, 7909) in
  let o_lst = rd(s2, 7910) in
  let o_cvr = rd(s2, 7911) in
  let s3 = wr(s2, 7900, new_e) in
  let s4 = wr(s3, 7913, (o_e == 0) ? next_ps : ps) in
  let s5 = wr(s4, 7903, (o_e == 0) ? new_fl : fl) in
  let s6 = wr(s5, 7902, ((o_e == 0) && (t10_close == 1)) ? (cnt + 1) : cnt) in
  let s7 = wr(s6, 7904, ((o_e == 0) && (t16_ok == 1)) ? 0 : (((o_e == 0) && (t20_ip == 1)) ? (vc + 1) : vc)) in
  let s8 = wr(s7, 7906, ((o_e == 0) && (t20_ip == 1)) ? (tv + 1) : tv) in
  let s9 = wr(s8, 7911, ((o_e == 0) && (t2_ok == 1)) ? 0 : (((o_e == 0) && (t13_ok == 1)) ? tu : o_cvr)) in
  let s10 = wr(s9, 7907, ((o_e == 0) && (t13_ok == 1)) ? tu : o_lvr) in
  let s11 = wr(s10, 7908, ((o_e == 0) && (t14_ok == 1)) ? tu : o_lpr) in
  let s12 = wr(s11, 7909, ((o_e == 0) && (t15_ok == 1)) ? tu : o_lad) in
  let s13 = wr(s12, 7910, ((o_e == 0) && (t11_m == 1)) ? 1 : (((o_e == 0) && (t11_b == 1)) ? 2 : o_lst)) in
  reset_tok(s13);

fn append_tok_byte(s:ints, c:int) -> ints =
  let tl = rd(s, 7905) in
  let o_e = rd(s, 7900) in
  let o_h = rd(s, 7912) in
  let o_u = rd(s, 7914) in
  let o_n = rd(s, 7915) in
  let o_i = rd(s, 7916) in
  let o_ipok = rd(s, 7917) in
  let o_dots = rd(s, 7918) in
  let o_sl = rd(s, 7919) in
  let o_digs = rd(s, 7944) in
  let o_val = rd(s, 7945) in
  let too_long = (tl >= 32) ? 1 : 0 in
  let s0 = wr(s, 7800 + ((tl < 32) ? tl : 32), c) in
  let s1 = wr(s0, 7905, tl + 1) in
  let s2 = wr(s1, 7912, ((o_h * 131) + c) % 1073741821) in
  let nu = ((is_digit(c) == 1) && (o_u >= 0) && (tl < 4)) ? (o_u * 10 + (c - 48)) : -1 in
  let s3 = wr(s2, 7914, nu) in
  let s4 = wr(s3, 7915, ((o_n == 1) && (is_name_char(c) == 1)) ? 1 : 0) in
  let s5 = wr(s4, 7916, ((o_i == 1) && (is_iface_char(c) == 1)) ? 1 : 0) in

  let is_d = is_digit(c) in
  let is_dot = (c == 46) ? 1 : 0 in
  let is_sl = (c == 47) ? 1 : 0 in
  let nval = o_val * 10 + (c - 48) in
  let lim = (o_sl == 1) ? 32 : 255 in
  let dig_ok = ((is_d == 1) && (nval <= lim)) ? 1 : 0 in
  let dot_ok = ((is_dot == 1) && (o_sl == 0) && (o_digs >= 1) && (o_dots < 3)) ? 1 : 0 in
  let sl_ok = ((is_sl == 1) && (o_sl == 0) && (o_digs >= 1) && (o_dots == 3)) ? 1 : 0 in
  let nip_ok = ((o_ipok == 1) && ((dig_ok + dot_ok + sl_ok) == 1)) ? 1 : 0 in
  let s6 = wr(s5, 7917, nip_ok) in
  let s7 = wr(s6, 7918, (dot_ok == 1) ? (o_dots + 1) : o_dots) in
  let s8 = wr(s7, 7919, (sl_ok == 1) ? 1 : o_sl) in
  let s9 = wr(s8, 7944, (dig_ok == 1) ? (o_digs + 1) : 0) in
  let s10 = wr(s9, 7945, (dig_ok == 1) ? nval : 0) in
  wr(s10, 7900, ((o_e == 0) && (too_long == 1)) ? 3 : o_e);

fn scan_step(s:ints, i:int, ln:int) -> ints =
  let c = rd(s, i) in
  let o_e = rd(s, 7900) in
  let s0 = wr(s, 7900, ((is_valid_byte(c) == 0) && (o_e == 0)) ? 1 : o_e) in
  let mode = rd(s0, 7901) in
  let nl = is_nl(c) in
  let ws = is_ws(c) in
  let cm = is_cmt(c) in
  let is_last = (i == (ln - 1)) ? 1 : 0 in

  let in_cmt = (mode == 2) ? 1 : 0 in
  let is_delim = ((in_cmt == 0) && ((ws == 1) || (nl == 1) || (cm == 1))) ? 1 : 0 in
  let s1 = ((in_cmt == 0) && (is_delim == 0)) ? append_tok_byte(s0, c) : s0 in
  let flush_tok = (((mode == 1) && (is_delim == 1)) || ((is_last == 1) && (in_cmt == 0) && (is_delim == 0))) ? 1 : 0 in
  let s2 = (flush_tok == 1) ? on_token(s1) : s1 in
  let new_mode =
    (in_cmt == 1) ? ((nl == 1) ? 0 : 2) :
    ((cm == 1) ? 2 :
    ((is_delim == 1) ? 0 : 1)) in
  wr(s2, 7901, new_mode);

fn reset_state(s:ints) -> ints =
  let s0 = wr(s, 7900, 0) in
  let s1 = wr(s0, 7901, 0) in
  let s2 = wr(s1, 7902, 0) in
  let s3 = wr(s2, 7903, 0) in
  let s4 = wr(s3, 7904, 0) in
  let s5 = wr(s4, 7906, 0) in
  let s6 = wr(s5, 7907, 0) in
  let s7 = wr(s6, 7908, 0) in
  let s8 = wr(s7, 7909, 0) in
  let s9 = wr(s8, 7910, 0) in
  let s10 = wr(s9, 7911, 0) in
  let s11 = wr(s10, 7913, 0) in
  reset_tok(s11);

fn validate_buf(s:ints, ln:int) -> ints =
  let s0 = reset_state(s) in
  let s1 = (ln <= 0) ? wr(s0, 7900, 2) : iterate(scan_step, ln, s0, ln) in
  let e = rd(s1, 7900) in
  let ps = rd(s1, 7913) in
  let cnt = rd(s1, 7902) in
  let final_e = (e != 0) ? e : ((ps != 0) ? 60 : ((cnt < 1) ? 61 : 0)) in
  wr(s1, 7900, final_e);

fn run_case(s:ints, tid:int, ln:int, exp_ok:int) -> ints =
  let s1 = validate_buf(s, ln) in
  let ok = (rd(s1, 7900) == 0) ? 1 : 0 in
  let pass = (ok == exp_ok) ? 1 : 0 in
  wr(s1, 8000 + tid, pass);

fn wb(s:ints, pos:int, b:int) -> ints = wr(s, pos, b);

fn w_hdr(s:ints, p:int) -> ints =
  let s0 = wb(s, p+0, 118) in let s1 = wb(s0, p+1, 114) in let s2 = wb(s1, p+2, 114) in let s3 = wb(s2, p+3, 112) in
  let s4 = wb(s3, p+4, 95) in let s5 = wb(s4, p+5, 105) in let s6 = wb(s5, p+6, 110) in let s7 = wb(s6, p+7, 115) in
  let s8 = wb(s7, p+8, 116) in let s9 = wb(s8, p+9, 97) in let s10 = wb(s9, p+10, 110) in let s11 = wb(s10, p+11, 99) in
  let s12 = wb(s11, p+12, 101) in let s13 = wb(s12, p+13, 32) in let s14 = wb(s13, p+14, 86) in let s15 = wb(s14, p+15, 73) in
  let s16 = wb(s15, p+16, 95) in let s17 = wb(s16, p+17, 49) in let s18 = wb(s17, p+18, 32) in let s19 = wb(s18, p+19, 123) in
  wb(s19, p+20, 10);

fn w_str_state_m(s:ints, p:int) -> ints =
  let s0 = wb(s, p+0, 115) in let s1 = wb(s0, p+1, 116) in let s2 = wb(s1, p+2, 97) in let s3 = wb(s2, p+3, 116) in
  let s4 = wb(s3, p+4, 101) in let s5 = wb(s4, p+5, 32) in let s6 = wb(s5, p+6, 77) in let s7 = wb(s6, p+7, 65) in
  let s8 = wb(s7, p+8, 83) in let s9 = wb(s8, p+9, 84) in let s10 = wb(s9, p+10, 69) in let s11 = wb(s10, p+11, 82) in
  wb(s11, p+12, 10);

fn w_str_state_b(s:ints, p:int) -> ints =
  let s0 = wb(s, p+0, 115) in let s1 = wb(s0, p+1, 116) in let s2 = wb(s1, p+2, 97) in let s3 = wb(s2, p+3, 116) in
  let s4 = wb(s3, p+4, 101) in let s5 = wb(s4, p+5, 32) in let s6 = wb(s5, p+6, 66) in let s7 = wb(s6, p+7, 65) in
  let s8 = wb(s7, p+8, 67) in let s9 = wb(s8, p+9, 75) in let s10 = wb(s9, p+10, 85) in let s11 = wb(s10, p+11, 80) in
  wb(s11, p+12, 10);

fn w_str_iface(s:ints, p:int) -> ints =
  let s0 = wb(s, p+0, 105) in let s1 = wb(s0, p+1, 110) in let s2 = wb(s1, p+2, 116) in let s3 = wb(s2, p+3, 101) in
  let s4 = wb(s3, p+4, 114) in let s5 = wb(s4, p+5, 102) in let s6 = wb(s5, p+6, 97) in let s7 = wb(s6, p+7, 99) in
  let s8 = wb(s7, p+8, 101) in let s9 = wb(s8, p+9, 32) in let s10 = wb(s9, p+10, 101) in let s11 = wb(s10, p+11, 116) in
  let s12 = wb(s11, p+12, 104) in let s13 = wb(s12, p+13, 48) in wb(s13, p+14, 10);

fn w_str_vrid51(s:ints, p:int) -> ints =
  let s0 = wb(s, p+0, 118) in let s1 = wb(s0, p+1, 105) in let s2 = wb(s1, p+2, 114) in let s3 = wb(s2, p+3, 116) in
  let s4 = wb(s3, p+4, 117) in let s5 = wb(s4, p+5, 97) in let s6 = wb(s5, p+6, 108) in let s7 = wb(s6, p+7, 95) in
  let s8 = wb(s7, p+8, 114) in let s9 = wb(s8, p+9, 111) in let s10 = wb(s9, p+10, 117) in let s11 = wb(s10, p+11, 116) in
  let s12 = wb(s11, p+12, 101) in let s13 = wb(s12, p+13, 114) in let s14 = wb(s13, p+14, 95) in let s15 = wb(s14, p+15, 105) in
  let s16 = wb(s15, p+16, 100) in let s17 = wb(s16, p+17, 32) in let s18 = wb(s17, p+18, 53) in let s19 = wb(s18, p+19, 49) in
  wb(s19, p+20, 10);

fn w_str_prio100(s:ints, p:int) -> ints =
  let s0 = wb(s, p+0, 112) in let s1 = wb(s0, p+1, 114) in let s2 = wb(s1, p+2, 105) in let s3 = wb(s2, p+3, 111) in
  let s4 = wb(s3, p+4, 114) in let s5 = wb(s4, p+5, 105) in let s6 = wb(s5, p+6, 116) in let s7 = wb(s6, p+7, 121) in
  let s8 = wb(s7, p+8, 32) in let s9 = wb(s8, p+9, 49) in let s10 = wb(s9, p+10, 48) in let s11 = wb(s10, p+11, 48) in
  wb(s11, p+12, 10);

fn w_str_adv1(s:ints, p:int) -> ints =
  let s0 = wb(s, p+0, 97) in let s1 = wb(s0, p+1, 100) in let s2 = wb(s1, p+2, 118) in let s3 = wb(s2, p+3, 101) in
  let s4 = wb(s3, p+4, 114) in let s5 = wb(s4, p+5, 116) in let s6 = wb(s5, p+6, 95) in let s7 = wb(s6, p+7, 105) in
  let s8 = wb(s7, p+8, 110) in let s9 = wb(s8, p+9, 116) in let s10 = wb(s9, p+10, 32) in let s11 = wb(s10, p+11, 49) in
  wb(s11, p+12, 10);

fn w_str_vip_open(s:ints, p:int) -> ints =
  let s0 = wb(s, p+0, 118) in let s1 = wb(s0, p+1, 105) in let s2 = wb(s1, p+2, 114) in let s3 = wb(s2, p+3, 116) in
  let s4 = wb(s3, p+4, 117) in let s5 = wb(s4, p+5, 97) in let s6 = wb(s5, p+6, 108) in let s7 = wb(s6, p+7, 95) in
  let s8 = wb(s7, p+8, 105) in let s9 = wb(s8, p+9, 112) in let s10 = wb(s9, p+10, 97) in let s11 = wb(s10, p+11, 100) in
  let s12 = wb(s11, p+12, 100) in let s13 = wb(s12, p+13, 114) in let s14 = wb(s13, p+14, 101) in let s15 = wb(s14, p+15, 115) in
  let s16 = wb(s15, p+16, 115) in let s17 = wb(s16, p+17, 32) in let s18 = wb(s17, p+18, 123) in wb(s18, p+19, 10);

fn w_str_ip1(s:ints, p:int) -> ints =
  let s0 = wb(s, p+0, 49) in let s1 = wb(s0, p+1, 48) in let s2 = wb(s1, p+2, 46) in let s3 = wb(s2, p+3, 48) in
  let s4 = wb(s3, p+4, 46) in let s5 = wb(s4, p+5, 48) in let s6 = wb(s5, p+6, 46) in let s7 = wb(s6, p+7, 49) in
  let s8 = wb(s7, p+8, 48) in let s9 = wb(s8, p+9, 47) in let s10 = wb(s9, p+10, 50) in let s11 = wb(s10, p+11, 52) in
  wb(s11, p+12, 10);

fn w_str_ip2(s:ints, p:int) -> ints =
  let s0 = wb(s, p+0, 49) in let s1 = wb(s0, p+1, 57) in let s2 = wb(s1, p+2, 50) in let s3 = wb(s2, p+3, 46) in
  let s4 = wb(s3, p+4, 49) in let s5 = wb(s4, p+5, 54) in let s6 = wb(s5, p+6, 56) in let s7 = wb(s6, p+7, 46) in
  let s8 = wb(s7, p+8, 49) in let s9 = wb(s8, p+9, 46) in let s10 = wb(s9, p+10, 53) in let s11 = wb(s10, p+11, 48) in
  wb(s11, p+12, 10);

fn w_close(s:ints, p:int) -> ints = let s0 = wb(s, p, 125) in wb(s0, p+1, 10);

fn w_valid_std(s:ints, p:int) -> ints =
  let s0 = w_hdr(s, p) in
  let s1 = w_str_state_m(s0, p+21) in
  let s2 = w_str_iface(s1, p+34) in
  let s3 = w_str_vrid51(s2, p+49) in
  let s4 = w_str_prio100(s3, p+70) in
  let s5 = w_str_adv1(s4, p+83) in
  let s6 = w_str_vip_open(s5, p+96) in
  let s7 = w_str_ip1(s6, p+116) in
  let s8 = w_close(s7, p+129) in
  w_close(s8, p+131);

fn w_valid_vrid3(s:ints, p:int, d0:int, d1:int, d2:int) -> ints =
  let s0 = w_hdr(s, p) in
  let s1 = w_str_state_m(s0, p+21) in
  let s2 = w_str_iface(s1, p+34) in
  let s3a = w_str_vrid51(s2, p+49) in
  let s3 = wb(wb(wb(wb(s3a, p+67, d0), p+68, d1), p+69, d2), p+70, 10) in
  let s4 = w_str_prio100(s3, p+71) in
  let s5 = w_str_adv1(s4, p+84) in
  let s6 = w_str_vip_open(s5, p+97) in
  let s7 = w_str_ip1(s6, p+117) in
  let s8 = w_close(s7, p+130) in
  w_close(s8, p+132);

fn w_comment_line(s:ints, p:int) -> ints =
  let s0 = wb(s, p+0, 35) in let s1 = wb(s0, p+1, 32) in let s2 = wb(s1, p+2, 107) in let s3 = wb(s2, p+3, 101) in
  let s4 = wb(s3, p+4, 101) in let s5 = wb(s4, p+5, 112) in let s6 = wb(s5, p+6, 97) in let s7 = wb(s6, p+7, 108) in
  let s8 = wb(s7, p+8, 105) in let s9 = wb(s8, p+9, 118) in let s10 = wb(s9, p+10, 101) in let s11 = wb(s10, p+11, 100) in
  let s12 = wb(s11, p+12, 32) in let s13 = wb(s12, p+13, 99) in let s14 = wb(s13, p+14, 102) in let s15 = wb(s14, p+15, 103) in
  wb(s15, p+16, 10);

fn w_bang_comment(s:ints, p:int) -> ints =
  let s0 = wb(s, p+0, 33) in let s1 = wb(s0, p+1, 32) in let s2 = wb(s1, p+2, 98) in let s3 = wb(s2, p+3, 97) in
  let s4 = wb(s3, p+4, 110) in let s5 = wb(s4, p+5, 103) in wb(s5, p+6, 10);

fn sum44(s:ints) -> int =
  rd(s, 8000)+rd(s, 8001)+rd(s, 8002)+rd(s, 8003)+rd(s, 8004)+rd(s, 8005)+rd(s, 8006)+rd(s, 8007)+
  rd(s, 8008)+rd(s, 8009)+rd(s, 8010)+rd(s, 8011)+rd(s, 8012)+rd(s, 8013)+rd(s, 8014)+rd(s, 8015)+
  rd(s, 8016)+rd(s, 8017)+rd(s, 8018)+rd(s, 8019)+rd(s, 8020)+rd(s, 8021)+rd(s, 8022)+rd(s, 8023)+
  rd(s, 8024)+rd(s, 8025)+rd(s, 8026)+rd(s, 8027)+rd(s, 8028)+rd(s, 8029)+rd(s, 8030)+rd(s, 8031)+
  rd(s, 8032)+rd(s, 8033)+rd(s, 8034)+rd(s, 8035)+rd(s, 8036)+rd(s, 8037)+rd(s, 8038)+rd(s, 8039)+
  rd(s, 8040)+rd(s, 8041)+rd(s, 8042)+rd(s, 8043);

fn run_tests(s:ints) -> ints =
  let t0 = run_case(w_valid_std(s, 0), 0, 133, 1) in
  let saved_inst = rd(t0, 7902) in
  let saved_vips = rd(t0, 7906) in
  let saved_vrid = rd(t0, 7907) in
  let saved_prio = rd(t0, 7908) in

  let t1 = run_case(w_str_state_b(w_valid_std(t0, 0), 21), 1, 133, 1) in
  let t2 = run_case(w_valid_std(t1, 0), 2, 132, 1) in
  let t3 = run_case(w_str_ip2(w_valid_std(t2, 0), 116), 3, 133, 1) in
  let t4 = run_case(wb(wb(w_valid_std(t3, 0), 126, 48), 127, 32), 4, 133, 1) in
  let t5 = run_case(wb(wb(w_valid_std(t4, 0), 126, 51), 127, 50), 5, 133, 1) in
  let t6 = run_case(wb(wb(w_valid_std(t5, 0), 67, 32), 68, 49), 6, 133, 1) in
  let t7 = run_case(w_valid_vrid3(t6, 0, 50, 53, 53), 7, 134, 1) in
  let t8 = run_case(wb(wb(wb(w_valid_std(t7, 0), 79, 32), 80, 32), 81, 49), 8, 133, 1) in
  let t9 = run_case(wb(wb(wb(w_valid_std(t8, 0), 79, 50), 80, 53), 81, 53), 9, 133, 1) in
  let t10 = run_case(wb(w_valid_std(t9, 0), 94, 57), 10, 133, 1) in
  let t11 = run_case(w_valid_std(w_comment_line(t10, 0), 17), 11, 150, 1) in
  let t12 = run_case(w_valid_std(w_bang_comment(t11, 0), 7), 12, 140, 1) in
  let t13 = run_case(wb(wb(w_valid_std(w_comment_line(t12, 0), 17), 0, 9), 1, 35), 13, 150, 1) in
  let t14 = run_case(wb(wb(w_valid_std(w_valid_std(t13, 0), 133), 150, 50), 201, 50), 14, 266, 1) in
  let t15 = run_case(wb(w_valid_std(t14, 0), 47, 46), 15, 133, 1) in
  let t16 = run_case(wb(w_valid_std(t15, 0), 132, 13), 16, 133, 1) in
  let t17 = run_case(w_close(w_close(w_str_ip2(w_valid_std(t16, 0), 129), 142), 144), 17, 146, 1) in
  let b18 = wb(wb(wb(wb(wb(wb(wb(wb(wb(wb(w_valid_std(t17, 0), 116, 48), 117, 46), 118, 48), 119, 46), 120, 48), 121, 46), 122, 48), 123, 32), 124, 32), 125, 32) in
  let t18 = run_case(wb(wb(b18, 126, 32), 127, 32), 18, 133, 1) in
  let b19 = wb(wb(wb(wb(wb(wb(wb(wb(wb(wb(wb(wb(w_valid_std(t18, 0), 116, 50), 117, 53), 118, 53), 119, 46), 120, 48), 121, 46), 122, 48), 123, 46), 124, 49), 125, 47), 126, 50), 127, 52) in
  let t19 = run_case(b19, 19, 133, 1) in
  let t20 = run_case(wb(w_valid_std(t19, 0), 16, 45), 20, 133, 1) in

  let t21 = run_case(t20, 21, 0, 0) in
  let t22 = run_case(w_comment_line(t21, 0), 22, 17, 0) in
  let t23 = run_case(wb(w_valid_std(t22, 0), 5, 0), 23, 133, 0) in
  let t24 = run_case(wb(w_valid_std(t23, 0), 5, 200), 24, 133, 0) in
  let t25 = run_case(w_valid_std(t24, 0), 25, 130, 0) in
  let t26 = run_case(w_valid_std(t25, 0), 26, 128, 0) in
  let t27 = run_case(w_close(w_valid_std(t26, 0), 133), 27, 135, 0) in
  let t28 = run_case(wb(w_valid_std(t27, 0), 3, 120), 28, 133, 0) in
  let t29 = run_case(wb(w_valid_std(t28, 0), 19, 32), 29, 133, 0) in
  let t30 = run_case(wb(w_valid_std(t29, 0), 16, 36), 30, 133, 0) in
  let t31 = run_case(wb(w_valid_std(t30, 0), 32, 88), 31, 133, 0) in
  let t32 = run_case(wb(w_valid_std(t31, 0), 23, 120), 32, 133, 0) in
  let t33 = run_case(wb(wb(w_valid_std(t32, 0), 67, 32), 68, 48), 33, 133, 0) in
  let t34 = run_case(w_valid_vrid3(t33, 0, 50, 53, 54), 34, 134, 0) in
  let t35 = run_case(wb(w_valid_std(t34, 0), 68, 65), 35, 133, 0) in
  let t36 = run_case(wb(wb(wb(w_valid_std(t35, 0), 79, 48), 80, 48), 81, 48), 36, 133, 0) in
  let t37 = run_case(wb(wb(wb(w_valid_std(t36, 0), 79, 50), 80, 53), 81, 54), 37, 133, 0) in
  let t38 = run_case(wb(w_valid_std(t37, 0), 94, 48), 38, 133, 0) in
  let t39 = run_case(wb(w_valid_std(t38, 0), 116, 35), 39, 133, 0) in
  let t40 = run_case(wb(wb(w_valid_std(t39, 0), 126, 51), 127, 51), 40, 133, 0) in
  let b41 = wb(wb(wb(wb(wb(wb(wb(wb(wb(wb(wb(wb(w_valid_std(t40, 0), 116, 57), 117, 57), 118, 57), 119, 46), 120, 48), 121, 46), 122, 48), 123, 46), 124, 49), 125, 47), 126, 50), 127, 52) in
  let t41 = run_case(b41, 41, 133, 0) in
  let t42 = run_case(wb(w_valid_std(w_valid_std(t41, 0), 133), 201, 50), 42, 266, 0) in
  let t43 = run_case(wb(w_valid_std(w_valid_std(t42, 0), 133), 150, 50), 43, 266, 0) in

  let total = 44 in
  let passed = sum44(t43) in
  let failed = total - passed in
  let r0 = wr(t43, 7936, 1262573136) in
  let r1 = wr(r0, 7937, passed) in
  let r2 = wr(r1, 7938, total) in
  let r3 = wr(r2, 7939, failed) in
  let r4 = wr(r3, 7940, saved_inst) in
  let r5 = wr(r4, 7941, saved_vips) in
  let r6 = wr(r5, 7942, saved_vrid) in
  wr(r6, 7943, saved_prio);

fn main(s:ints) -> ints = run_tests(s);
