// Ansible Playbook YAML Header Validator (Pure GS, zero-libc ELF64)
// Magic: 0x414E5342 ("ANSB" = 1095652162)
// Schema: 20, Mode: 1, Vectors: 44 (22 positive + 22 negative)
// Strict single-use ints state discipline (every let-bound s_k referenced once).
//
// Error codes:
//   0 = OK
//   1 = control byte (non-ASCII or < 0x20 except LF/CR/TAB, or DEL 0x7F)
//   2 = tab indentation
//   3 = empty document (0 plays)
//   4 = bare CR (CR not followed by LF)
//   5 = content before first play
//   6 = missing or empty hosts:
//   7 = missing or empty tasks:
//   8 = invalid become: boolean (must be true|false|yes|no)

fn rd(s:ints, i:int) -> int = ints_get(s, i, 0);
fn wr(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn is_ctrl(c:int) -> int =
  ((c < 32 && c != 9 && c != 10 && c != 13) || c == 127 || c > 127) ? 1 : 0;

fn is_key_hosts(s:ints, tl:int) -> int =
  (tl == 5 && rd(s,724)==104 && rd(s,725)==111 && rd(s,726)==115 && rd(s,727)==116 && rd(s,728)==115) ? 1 : 0;

fn is_key_tasks(s:ints, tl:int) -> int =
  (tl == 5 && rd(s,724)==116 && rd(s,725)==97 && rd(s,726)==115 && rd(s,727)==107 && rd(s,728)==115) ? 1 : 0;

fn is_key_become(s:ints, tl:int) -> int =
  (tl == 6 && rd(s,724)==98 && rd(s,725)==101 && rd(s,726)==99 && rd(s,727)==111 && rd(s,728)==109 && rd(s,729)==101) ? 1 : 0;

fn is_key_vars(s:ints, tl:int) -> int =
  (tl == 4 && rd(s,724)==118 && rd(s,725)==97 && rd(s,726)==114 && rd(s,727)==115) ? 1 : 0;

fn is_key_handlers(s:ints, tl:int) -> int =
  (tl == 8 && rd(s,724)==104 && rd(s,725)==97 && rd(s,726)==110 && rd(s,727)==100 && rd(s,728)==108 && rd(s,729)==101 && rd(s,730)==114 && rd(s,731)==115) ? 1 : 0;

fn is_doc_start(s:ints, tl:int) -> int =
  (tl == 3 && rd(s,724)==45 && rd(s,725)==45 && rd(s,726)==45) ? 1 : 0;

fn is_doc_end(s:ints, tl:int) -> int =
  (tl == 3 && rd(s,724)==46 && rd(s,725)==46 && rd(s,726)==46) ? 1 : 0;

fn is_bool_valid(s:ints, vl:int) -> int =
  let b0 = rd(s, 732) in
  let b1 = rd(s, 733) in
  let b2 = rd(s, 734) in
  let b3 = rd(s, 735) in
  let b4 = rd(s, 736) in
  let is_true = (vl == 4 && b0==116 && b1==114 && b2==117 && b3==101) ? 1 : 0 in
  let is_false = (vl == 5 && b0==102 && b1==97 && b2==108 && b3==115 && b4==101) ? 1 : 0 in
  let is_yes = (vl == 3 && b0==121 && b1==101 && b2==115) ? 1 : 0 in
  let is_no = (vl == 2 && b0==110 && b1==111) ? 1 : 0 in
  (is_true != 0 || is_false != 0 || is_yes != 0 || is_no != 0) ? 1 : 0;

fn fin_play(s:ints, gate:int) -> ints =
  let cur_err = rd(s, 701) in
  let in_p = rd(s, 714) in
  let hh = rd(s, 715) in
  let ht = rd(s, 716) in
  let tc = rd(s, 717) in
  let active = (gate != 0 && in_p != 0 && cur_err == 0) ? 1 : 0 in
  let e_hosts = (active != 0 && hh == 0) ? 6 : cur_err in
  let e_tasks = (active != 0 && e_hosts == 0 && (ht == 0 || tc == 0)) ? 7 : e_hosts in
  wr(s, 701, e_tasks);

fn fin_line(s:ints, gate:int) -> ints =
  let cur_err = rd(s, 701) in
  let bol_old = rd(s, 702) in
  let tl = rd(s, 706) in
  let ti = rd(s, 707) in
  let t_dash = rd(s, 708) in
  let t_colon = rd(s, 709) in
  let role = rd(s, 710) in
  let vl = rd(s, 711) in
  let in_p = rd(s, 714) in
  let hh = rd(s, 715) in
  let ht = rd(s, 716) in
  let tc = rd(s, 717) in
  let has_ns = rd(s, 721) in
  let hdr_skip = rd(s, 741) in
  let val_tok_cnt = rd(s, 744) in
  let d_start = (is_doc_start(s, tl) != 0 && t_colon == 0 && t_dash == 0 && ti == 0) ? 1 : 0 in
  let d_end = (is_doc_end(s, tl) != 0 && t_colon == 0 && t_dash == 0 && ti == 0) ? 1 : 0 in
  let b_ok = (role == 2 && t_colon != 0) ? is_bool_valid(s, vl) : 1 in
  let active = (gate != 0 && cur_err == 0 && has_ns != 0 && hdr_skip == 0) ? 1 : 0 in
  let act2 = (active != 0 && d_start == 0 && d_end == 0) ? 1 : 0 in
  let e_doc_end = (active != 0 && d_end != 0 && in_p != 0 && hh == 0) ? 6 : cur_err in
  let e_doc_end2 = (active != 0 && d_end != 0 && e_doc_end == 0 && in_p != 0 && (ht == 0 || tc == 0)) ? 7 : e_doc_end in
  let e_become = (act2 != 0 && role == 2 && t_colon != 0 && (vl == 0 || val_tok_cnt != 1 || b_ok == 0)) ? 8 : e_doc_end2 in
  let e_hosts_val = (act2 != 0 && role == 1 && t_colon != 0 && vl == 0) ? 6 : e_become in
  let new_hh = (act2 != 0 && role == 1 && t_colon != 0 && vl > 0) ? 1 : hh in
  let s1 = wr(s, 701, e_hosts_val) in
  let s2 = wr(s1, 715, new_hh) in
  wr(s2, 702, (gate != 0) ? 1 : bol_old);

fn reset_line(s:ints, gate:int) -> ints =
  let b0 = rd(s, 702) in
  let b1 = rd(s, 703) in
  let b2 = rd(s, 704) in
  let b3 = rd(s, 706) in
  let b4 = rd(s, 707) in
  let b5 = rd(s, 708) in
  let b6 = rd(s, 709) in
  let b7 = rd(s, 710) in
  let b8 = rd(s, 711) in
  let b9 = rd(s, 721) in
  let b10 = rd(s, 722) in
  let b11 = rd(s, 741) in
  let b12 = rd(s, 742) in
  let b13 = rd(s, 743) in
  let b14 = rd(s, 744) in
  let g = (gate != 0) ? 1 : 0 in
  let s1 = wr(s, 702, (g != 0) ? 1 : b0) in
  let s2 = wr(s1, 703, (g != 0) ? 0 : b1) in
  let s3 = wr(s2, 704, (g != 0) ? 0 : b2) in
  let s4 = wr(s3, 706, (g != 0) ? 0 : b3) in
  let s5 = wr(s4, 707, (g != 0) ? 0 : b4) in
  let s6 = wr(s5, 708, (g != 0) ? 0 : b5) in
  let s7 = wr(s6, 709, (g != 0) ? 0 : b6) in
  let s8 = wr(s7, 710, (g != 0) ? 0 : b7) in
  let s9 = wr(s8, 711, (g != 0) ? 0 : b8) in
  let s10 = wr(s9, 721, (g != 0) ? 0 : b9) in
  let s11 = wr(s10, 722, (g != 0) ? 0 : b10) in
  let s12 = wr(s11, 741, (g != 0) ? 0 : b11) in
  let s13 = wr(s12, 742, (g != 0) ? 0 : b12) in
  let s14 = wr(s13, 743, (g != 0) ? 0 : b13) in
  wr(s14, 744, (g != 0) ? 0 : b14);

fn on_colon(s:ints, gate:int) -> ints =
  let cur_err = rd(s, 701) in
  let ind = rd(s, 703) in
  let tl = rd(s, 706) in
  let ti = rd(s, 707) in
  let t_dash = rd(s, 708) in
  let t_colon = rd(s, 709) in
  let old_role = rd(s, 710) in
  let old_vl = rd(s, 711) in
  let in_p = rd(s, 714) in
  let ht = rd(s, 716) in
  let sec = rd(s, 718) in
  let sec_ind = rd(s, 719) in
  let play_ind = rd(s, 720) in
  let old_vs = rd(s, 742) in
  let old_vws = rd(s, 743) in
  let old_vtc = rd(s, 744) in
  let is_h = is_key_hosts(s, tl) in
  let is_t = is_key_tasks(s, tl) in
  let is_b = is_key_become(s, tl) in
  let is_v = is_key_vars(s, tl) in
  let is_hd = is_key_handlers(s, tl) in
  let active = (gate != 0 && cur_err == 0 && t_colon == 0) ? 1 : 0 in
  let e1 = (active != 0 && in_p == 0) ? 5 : cur_err in
  let at_play_lvl = (active != 0 && e1 == 0 && in_p != 0 && ((t_dash != 0 && ind == 0) || (sec == 0 && (play_ind == 0 || ti == play_ind)) || (sec != 0 && ti <= sec_ind))) ? 1 : 0 in
  let set_pind = (at_play_lvl != 0 && play_ind == 0) ? ti : play_ind in
  let new_role = (is_h != 0) ? 1 : ((is_b != 0) ? 2 : ((is_t != 0) ? 3 : ((is_v != 0 || is_hd != 0) ? 4 : 5))) in
  let new_sec = (at_play_lvl != 0 && is_t != 0) ? 1 : ((at_play_lvl != 0 && is_v != 0) ? 2 : ((at_play_lvl != 0 && is_hd != 0) ? 3 : ((at_play_lvl != 0) ? 0 : sec))) in
  let new_sind = (at_play_lvl != 0 && (is_t != 0 || is_v != 0 || is_hd != 0)) ? ti : sec_ind in
  let new_ht = (at_play_lvl != 0 && is_t != 0) ? 1 : ht in
  let eff_role = (at_play_lvl != 0) ? new_role : 5 in
  let s1 = wr(s, 701, e1) in
  let s2 = wr(s1, 709, (active != 0) ? 1 : t_colon) in
  let s3 = wr(s2, 710, (active != 0) ? eff_role : old_role) in
  let s4 = wr(s3, 711, (active != 0) ? 0 : old_vl) in
  let s5 = wr(s4, 716, (active != 0) ? new_ht : ht) in
  let s6 = wr(s5, 718, (active != 0) ? new_sec : sec) in
  let s7 = wr(s6, 719, (active != 0) ? new_sind : sec_ind) in
  let s8 = wr(s7, 720, (active != 0) ? set_pind : play_ind) in
  let s9 = wr(s8, 742, (active != 0) ? 0 : old_vs) in
  let s10 = wr(s9, 743, (active != 0) ? 0 : old_vws) in
  wr(s10, 744, (active != 0) ? 0 : old_vtc);

fn on_dash_item(s:ints, gate:int) -> ints =
  let cur_err = rd(s, 701) in
  let ind = rd(s, 703) in
  let old_td = rd(s, 708) in
  let pc = rd(s, 713) in
  let in_p = rd(s, 714) in
  let hh = rd(s, 715) in
  let ht = rd(s, 716) in
  let tc = rd(s, 717) in
  let sec = rd(s, 718) in
  let sec_ind = rd(s, 719) in
  let play_ind = rd(s, 720) in
  let old_dw = rd(s, 722) in
  let is_new_play = (gate != 0 && cur_err == 0 && ind == 0) ? 1 : 0 in
  let is_task_item = (gate != 0 && cur_err == 0 && ind > 0 && in_p != 0 && sec == 1 && ind >= sec_ind) ? 1 : 0 in
  let e_prev_h = (is_new_play != 0 && in_p != 0 && hh == 0) ? 6 : cur_err in
  let e_prev_t = (is_new_play != 0 && e_prev_h == 0 && in_p != 0 && (ht == 0 || tc == 0)) ? 7 : e_prev_h in
  let new_pc = (is_new_play != 0) ? (pc + 1) : pc in
  let new_in_p = (is_new_play != 0) ? 1 : in_p in
  let new_hh = (is_new_play != 0) ? 0 : hh in
  let new_ht = (is_new_play != 0) ? 0 : ht in
  let new_tc = (is_new_play != 0) ? 0 : ((is_task_item != 0) ? (tc + 1) : tc) in
  let new_sec = (is_new_play != 0) ? 0 : sec in
  let new_sind = (is_new_play != 0) ? 0 : sec_ind in
  let new_pind = (is_new_play != 0) ? 0 : play_ind in
  let s1 = wr(s, 701, e_prev_t) in
  let s2 = wr(s1, 708, (gate != 0) ? 1 : old_td) in
  let s3 = wr(s2, 713, new_pc) in
  let s4 = wr(s3, 714, new_in_p) in
  let s5 = wr(s4, 715, new_hh) in
  let s6 = wr(s5, 716, new_ht) in
  let s7 = wr(s6, 717, new_tc) in
  let s8 = wr(s7, 718, new_sec) in
  let s9 = wr(s8, 719, new_sind) in
  let s10 = wr(s9, 720, new_pind) in
  wr(s10, 722, (gate != 0) ? 0 : old_dw);

fn scan_byte(s:ints, i:int, ctx:int) -> ints =
  let c = rd(s, i) in
  let cur_err = rd(s, 701) in
  let bol = rd(s, 702) in
  let ind = rd(s, 703) in
  let in_cmt = rd(s, 704) in
  let saw_cr = rd(s, 705) in
  let tl = rd(s, 706) in
  let ti = rd(s, 707) in
  let t_colon = rd(s, 709) in
  let vl = rd(s, 711) in
  let has_ns = rd(s, 721) in
  let dash_wait = rd(s, 722) in
  let k0_old = rd(s, 724) in
  let val_started = rd(s, 742) in
  let val_ws_after = rd(s, 743) in
  let val_tok_cnt = rd(s, 744) in
  let k_pos = (dash_wait != 0 && c != 32 && c != 10 && c != 13) ? 1 : tl in
  let k_slot = (k_pos < 8) ? (724 + k_pos) : 724 in
  let v_slot = (vl < 8) ? (732 + vl) : 732 in
  let k_old = rd(s, k_slot) in
  let v_old = rd(s, v_slot) in
  let e_cr = (cur_err == 0 && saw_cr != 0 && c != 10) ? 4 : cur_err in
  let e_ctrl = (e_cr == 0 && is_ctrl(c) != 0) ? 1 : e_cr in
  let e_tab = (e_ctrl == 0 && bol != 0 && c == 9) ? 2 : e_ctrl in
  let ok = (e_tab == 0) ? 1 : 0 in
  let is_lf = (c == 10) ? 1 : 0 in
  let is_cr = (c == 13) ? 1 : 0 in
  let is_sp = (c == 32) ? 1 : 0 in
  let is_hash = (c == 35) ? 1 : 0 in
  let is_dash = (c == 45) ? 1 : 0 in
  let is_col = (c == 58) ? 1 : 0 in
  let do_fin = (ok != 0 && is_lf != 0) ? 1 : 0 in
  let do_dash = (ok != 0 && dash_wait != 0 && (is_sp != 0 || is_lf != 0) && in_cmt == 0) ? 1 : 0 in
  let cancel_dw = (ok != 0 && dash_wait != 0 && is_sp == 0 && is_lf == 0 && is_cr == 0) ? 1 : 0 in
  let start_cmt = (ok != 0 && in_cmt == 0 && is_hash != 0) ? 1 : 0 in
  let new_cmt = (in_cmt != 0 || start_cmt != 0) ? 1 : 0 in
  let active_data = (ok != 0 && is_lf == 0 && is_cr == 0 && new_cmt == 0) ? 1 : 0 in
  let inc_ind = (active_data != 0 && bol != 0 && is_sp != 0) ? 1 : 0 in
  let new_ind = (inc_ind != 0) ? (ind + 1) : ind in
  let new_bol = (active_data != 0 && bol != 0 && is_sp == 0) ? 0 : bol in
  let set_dw = (active_data != 0 && bol != 0 && is_dash != 0) ? 1 : ((do_dash != 0 || cancel_dw != 0) ? 0 : dash_wait) in
  let do_col = (active_data != 0 && bol == 0 && dash_wait == 0 && t_colon == 0 && is_col != 0 && tl > 0) ? 1 : 0 in
  let add_key = (active_data != 0 && is_sp == 0 && t_colon == 0 && do_col == 0 && set_dw == 0 && do_dash == 0) ? 1 : 0 in
  let k_ti = (add_key != 0 && tl == 0) ? ind : ti in
  let k_len = (add_key != 0) ? (k_pos + 1) : tl in
  let val_is_ns = (active_data != 0 && t_colon != 0 && is_sp == 0) ? 1 : 0 in
  let val_is_sp = (active_data != 0 && t_colon != 0 && is_sp != 0) ? 1 : 0 in
  let v_new_tok = (val_is_ns != 0 && (val_started == 0 || val_ws_after != 0)) ? 1 : 0 in
  let v_tok_cnt = (v_new_tok != 0) ? (val_tok_cnt + 1) : val_tok_cnt in
  let v_len = (val_is_ns != 0) ? (vl + 1) : vl in
  let v_started = (val_is_ns != 0 || val_started != 0) ? 1 : 0 in
  let v_ws = (val_is_sp != 0) ? ((val_started != 0) ? 1 : 0) : ((val_is_ns != 0) ? 0 : val_ws_after) in
  let new_has_ns = (active_data != 0 && is_sp == 0) ? 1 : has_ns in
  let s1 = wr(s, 701, e_tab) in
  let s2 = wr(s1, 705, (ok != 0) ? is_cr : saw_cr) in
  let s3 = wr(s2, 702, (is_lf != 0) ? bol : new_bol) in
  let s4 = wr(s3, 703, new_ind) in
  let s5 = wr(s4, 704, (is_lf != 0) ? in_cmt : new_cmt) in
  let s6 = wr(s5, 722, set_dw) in
  let s7 = wr(s6, 721, new_has_ns) in
  let s8 = wr(s7, 724, (cancel_dw != 0) ? 45 : k0_old) in
  let s9 = wr(s8, k_slot, (add_key != 0 && k_pos < 8) ? c : k_old) in
  let s10 = wr(s9, 706, (add_key != 0) ? k_len : tl) in
  let s11 = wr(s10, 707, k_ti) in
  let s12 = wr(s11, v_slot, (val_is_ns != 0 && vl < 8) ? c : v_old) in
  let s13 = wr(s12, 711, v_len) in
  let s14 = wr(s13, 742, v_started) in
  let s15 = wr(s14, 743, v_ws) in
  let s16 = wr(s15, 744, v_tok_cnt) in
  let s17 = on_dash_item(s16, do_dash) in
  let s18 = on_colon(s17, do_col) in
  let s19 = fin_line(s18, do_fin) in
  reset_line(s19, do_fin);

fn reset_state(s:ints, n:int) -> ints =
  let s1 = wr(s, 700, n) in
  let s2 = wr(s1, 701, 0) in
  let s3 = wr(s2, 702, 1) in
  let s4 = wr(s3, 703, 0) in
  let s5 = wr(s4, 704, 0) in
  let s6 = wr(s5, 705, 0) in
  let s7 = wr(s6, 706, 0) in
  let s8 = wr(s7, 707, 0) in
  let s9 = wr(s8, 708, 0) in
  let s10 = wr(s9, 709, 0) in
  let s11 = wr(s10, 710, 0) in
  let s12 = wr(s11, 711, 0) in
  let s13 = wr(s12, 713, 0) in
  let s14 = wr(s13, 714, 0) in
  let s15 = wr(s14, 715, 0) in
  let s16 = wr(s15, 716, 0) in
  let s17 = wr(s16, 717, 0) in
  let s18 = wr(s17, 718, 0) in
  let s19 = wr(s18, 719, 0) in
  let s20 = wr(s19, 720, 0) in
  let s21 = wr(s20, 721, 0) in
  let s22 = wr(s21, 722, 0) in
  let s23 = wr(s22, 741, 0) in
  let s24 = wr(s23, 742, 0) in
  let s25 = wr(s24, 743, 0) in
  wr(s25, 744, 0);

fn validate_doc(s:ints, n:int) -> ints =
  let s0 = reset_state(s, n) in
  let s1 = iterate(scan_byte, n, s0, 0) in
  let old_e = rd(s1, 701) in
  let old_cr = rd(s1, 705) in
  let e_cr = (old_e == 0 && old_cr != 0) ? 4 : old_e in
  let s2 = wr(s1, 701, e_cr) in
  let s3 = fin_line(s2, 1) in
  let s4 = fin_play(s3, 1) in
  let cur_e = rd(s4, 701) in
  let pc = rd(s4, 713) in
  wr(s4, 701, (cur_e == 0 && pc == 0) ? 3 : cur_e);

fn pb(s:ints, b:int) -> ints =
  let p = rd(s, 799) in
  let s1 = wr(s, p, b) in
  wr(s1, 799, p + 1);

fn pb2(s:ints, a:int, b:int) -> ints = pb(pb(s, a), b);
fn pb3(s:ints, a:int, b:int, c:int) -> ints = pb(pb2(s, a, b), c);
fn pb4(s:ints, a:int, b:int, c:int, d:int) -> ints = pb2(pb2(s, a, b), c, d);

fn w_dash_sp(s:ints) -> ints = pb2(s, 45, 32);
fn w_sp2(s:ints) -> ints = pb2(s, 32, 32);
fn w_sp4(s:ints) -> ints = pb4(s, 32, 32, 32, 32);
fn w_lf(s:ints) -> ints = pb(s, 10);
fn w_crlf(s:ints) -> ints = pb2(s, 13, 10);
fn w_docstart(s:ints) -> ints = pb4(s, 45, 45, 45, 10);
fn w_docend(s:ints) -> ints = pb4(s, 46, 46, 46, 10);
fn w_hosts_sp(s:ints) -> ints = pb(pb2(pb4(s, 104, 111, 115, 116), 115, 58), 32);
fn w_tasks_ln(s:ints) -> ints = w_lf(pb2(pb4(s, 116, 97, 115, 107), 115, 58));
fn w_name_sp(s:ints) -> ints = pb2(pb4(s, 110, 97, 109, 101), 58, 32);
fn w_become_sp(s:ints) -> ints = pb(pb3(pb4(s, 98, 101, 99, 111), 109, 101, 58), 32);
fn w_vars_ln(s:ints) -> ints = w_lf(pb(pb4(s, 118, 97, 114, 115), 58));
fn w_handlers_ln(s:ints) -> ints = w_lf(pb(pb4(pb4(s, 104, 97, 110, 100), 108, 101, 114, 115), 58));
fn w_all(s:ints) -> ints = pb3(s, 97, 108, 108);
fn w_web(s:ints) -> ints = pb3(s, 119, 101, 98);
fn w_true(s:ints) -> ints = pb4(s, 116, 114, 117, 101);
fn w_false(s:ints) -> ints = pb(pb4(s, 102, 97, 108, 115), 101);
fn w_yes(s:ints) -> ints = pb3(s, 121, 101, 115);
fn w_no(s:ints) -> ints = pb2(s, 110, 111);
fn w_ping(s:ints) -> ints = pb(pb4(s, 112, 105, 110, 103), 58);
fn w_cmt(s:ints) -> ints = pb4(s, 35, 32, 99, 10);
fn w_task1(s:ints) -> ints = w_lf(w_ping(w_dash_sp(w_sp4(s))));
fn w_tasks_blk(s:ints) -> ints = w_task1(w_tasks_ln(w_sp2(s)));
fn w_play_hdr(s:ints) -> ints = w_lf(w_all(w_hosts_sp(w_dash_sp(s))));
fn w_play_min(s:ints) -> ints = w_tasks_blk(w_play_hdr(s));
fn w_play_become(s:ints, b:int) -> ints =
  let s1 = w_become_sp(w_sp2(w_play_hdr(s))) in
  let s2 = (b == 1) ? w_true(s1) : ((b == 2) ? w_false(s1) : ((b == 3) ? w_yes(s1) : ((b == 4) ? w_no(s1) : ((b == 5) ? pb4(s1, 109, 97, 121, 98) : ((b == 6) ? pb(s1, 49) : w_false(pb(w_true(s1), 32))))))) in
  w_tasks_blk(w_lf(s2));

fn build_p0(s:ints, tid:int) -> ints =
  (tid == 0) ? w_play_min(s) :
  (tid == 1) ? w_play_min(w_docstart(s)) :
  (tid == 2) ? w_docend(w_play_min(w_docstart(s))) :
  (tid == 3) ? w_play_min(w_cmt(s)) :
  (tid == 4) ? w_play_become(s, 1) :
  (tid == 5) ? w_play_become(s, 2) :
  (tid == 6) ? w_play_become(s, 3) :
  (tid == 7) ? w_play_become(s, 4) :
  (tid == 8) ? w_tasks_blk(w_lf(w_all(w_hosts_sp(w_sp2(w_lf(w_web(w_name_sp(w_dash_sp(s))))))))) :
  (tid == 9) ? w_play_min(w_play_min(s)) :
  w_task1(w_play_min(s));

fn build_p1(s:ints, tid:int) -> ints =
  (tid == 11) ? w_tasks_blk(w_lf(w_web(w_name_sp(w_sp4(w_vars_ln(w_sp2(w_play_hdr(s)))))))) :
  (tid == 12) ? w_task1(w_handlers_ln(w_sp2(w_play_min(s)))) :
  (tid == 13) ? w_ping(w_dash_sp(w_sp4(w_tasks_ln(w_sp2(w_play_hdr(s)))))) :
  (tid == 14) ? w_ping(w_dash_sp(w_sp4(w_crlf(pb2(pb4(w_sp2(w_crlf(w_all(w_hosts_sp(w_dash_sp(s))))), 116, 97, 115, 107), 115, 58))))) :
  (tid == 15) ? w_play_min(w_cmt(w_docstart(s))) :
  (tid == 16) ? w_tasks_blk(w_cmt(w_play_hdr(s))) :
  (tid == 17) ? w_play_min(w_lf(s)) :
  (tid == 18) ? w_tasks_blk(w_lf(w_web(pb(w_hosts_sp(w_dash_sp(s)), 32)))) :
  (tid == 19) ? w_tasks_blk(w_lf(w_yes(pb(w_become_sp(w_sp2(w_play_hdr(s))), 32)))) :
  (tid == 20) ? w_tasks_blk(w_lf(pb2(w_all(w_hosts_sp(w_dash_sp(s))), 32, 35))) :
  w_play_min(w_lf(w_cmt(s)));

fn build_n0(s:ints, tid:int) -> ints =
  (tid == 22) ? s :
  (tid == 23) ? w_cmt(w_lf(s)) :
  (tid == 24) ? w_docstart(s) :
  (tid == 25) ? w_task1(w_tasks_ln(pb(w_play_hdr(s), 9))) :
  (tid == 26) ? pb(w_play_min(s), 13) :
  (tid == 27) ? pb(w_play_min(s), 0) :
  (tid == 28) ? pb(w_play_min(s), 27) :
  (tid == 29) ? pb(w_play_min(s), 127) :
  (tid == 30) ? pb(w_play_min(s), 128) :
  (tid == 31) ? w_play_min(w_lf(w_all(w_hosts_sp(s)))) :
  w_tasks_blk(w_lf(w_web(w_name_sp(w_dash_sp(s)))));

fn build_n1(s:ints, tid:int) -> ints =
  (tid == 33) ? w_tasks_blk(w_lf(w_hosts_sp(w_dash_sp(s)))) :
  (tid == 34) ? w_play_hdr(s) :
  (tid == 35) ? w_tasks_ln(w_sp2(w_play_hdr(s))) :
  (tid == 36) ? w_play_become(s, 5) :
  (tid == 37) ? w_tasks_blk(w_lf(w_become_sp(w_sp2(w_play_hdr(s))))) :
  (tid == 38) ? w_play_become(s, 6) :
  (tid == 39) ? w_play_become(s, 7) :
  (tid == 40) ? w_tasks_blk(w_lf(w_web(w_name_sp(w_dash_sp(w_play_min(s)))))) :
  (tid == 41) ? w_play_hdr(w_play_min(s)) :
  (tid == 42) ? w_play_min(pb(s, 9)) :
  w_tasks_blk(w_lf(pb2(w_hosts_sp(w_dash_sp(s)), 32, 32)));

fn build_vec(s:ints, tid:int) -> ints =
  let s0 = wr(s, 799, 0) in
  (tid < 11) ? build_p0(s0, tid) :
  (tid < 22) ? build_p1(s0, tid) :
  (tid < 33) ? build_n0(s0, tid) :
  build_n1(s0, tid);

fn run_one(s:ints, tid:int, ctx:int) -> ints =
  let s1 = build_vec(s, tid) in
  let n = rd(s1, 799) in
  let s2 = validate_doc(s1, n) in
  let err = rd(s2, 701) in
  let exp_ok = (tid < 22) ? 1 : 0 in
  let ok = (err == 0) ? 1 : 0 in
  let pass = (ok == exp_ok) ? 1 : 0 in
  let s3 = wr(s2, 1100 + tid, ok) in
  let s4 = wr(s3, 1200 + tid, err) in
  let s5 = wr(s4, 1300 + tid, exp_ok) in
  let old_p = rd(s5, 1002) in
  let old_f = rd(s5, 1003) in
  let s6 = wr(s5, 1002, (pass != 0) ? (old_p + 1) : old_p) in
  wr(s6, 1003, (pass == 0) ? (old_f + 1) : old_f);

fn main(inp:ints) -> ints =
  let s0 = wr(inp, 1000, 1) in
  let s1 = wr(s0, 1001, 44) in
  let s2 = wr(s1, 1002, 0) in
  let s3 = wr(s2, 1003, 0) in
  let s4 = wr(s3, 1004, 20) in
  let s5 = wr(s4, 1005, 1) in
  let s6 = wr(s5, 1006, 1095652162) in
  iterate(run_one, 44, s6, 0);
