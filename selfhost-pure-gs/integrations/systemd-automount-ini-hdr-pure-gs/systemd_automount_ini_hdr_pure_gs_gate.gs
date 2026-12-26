// systemd .automount unit INI validator
// Pure-GS Zero-Libc ELF64. Strict linear s:ints, flat iterate, zero recursion, no bit-31 shifts.
// All state writes are eager-safe (no conditional wr() in nested ternaries).
// ABI: --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
// Magic: 0x5344414D ("SDAM" = 1396982093), 46 self-test vectors.

fn rd(s:ints, idx:int) -> int = ints_get(s, idx, 0);
fn wr(s:ints, idx:int, val:int) -> ints = ints_set(s, idx, val);

fn is_ws(c:int) -> int = ((c == 32) || (c == 9)) ? 1 : 0;
fn is_cmt(c:int) -> int = ((c == 35) || (c == 59)) ? 1 : 0;
fn is_digit(c:int) -> int = ((c >= 48) && (c <= 57)) ? 1 : 0;
fn is_oct(c:int) -> int = ((c >= 48) && (c <= 55)) ? 1 : 0;
fn is_tunit(c:int) -> int = ((c == 115) || (c == 109) || (c == 104) || (c == 100)) ? 1 : 0;
fn is_valid_byte(c:int) -> int =
  ((c == 9) || (c == 10) || (c == 13) || ((c >= 32) && (c <= 126))) ? 1 : 0;

fn kb(s:ints, k:int) -> int = rd(s, 7700 + k);
fn vb(s:ints, k:int) -> int = rd(s, 7740 + k);

// Sections
fn is_s_unit(s:ints, kl:int) -> int =
  ((kl == 4) && (kb(s,0)==85)&&(kb(s,1)==110)&&(kb(s,2)==105)&&(kb(s,3)==116)) ? 1 : 0;
fn is_s_automount(s:ints, kl:int) -> int =
  ((kl == 9) && (kb(s,0)==65)&&(kb(s,1)==117)&&(kb(s,2)==116)&&(kb(s,3)==111)&&(kb(s,4)==109)&&(kb(s,5)==111)&&(kb(s,6)==117)&&(kb(s,7)==110)&&(kb(s,8)==116)) ? 1 : 0;
fn is_s_install(s:ints, kl:int) -> int =
  ((kl == 7) && (kb(s,0)==73)&&(kb(s,1)==110)&&(kb(s,2)==115)&&(kb(s,3)==116)&&(kb(s,4)==97)&&(kb(s,5)==108)&&(kb(s,6)==108)) ? 1 : 0;

fn classify_section(s:ints) -> int =
  let kl = rd(s, 7904) in
  (is_s_unit(s, kl) == 1) ? 1 :
  ((is_s_automount(s, kl) == 1) ? 2 :
  ((is_s_install(s, kl) == 1) ? 3 : 0));

// [Unit] keys
fn is_k_desc(s:ints, kl:int) -> int =
  ((kl == 11) && (kb(s,0)==68)&&(kb(s,1)==101)&&(kb(s,2)==115)&&(kb(s,3)==99)&&(kb(s,4)==114)&&(kb(s,5)==105)&&(kb(s,6)==112)&&(kb(s,7)==116)&&(kb(s,8)==105)&&(kb(s,9)==111)&&(kb(s,10)==110)) ? 1 : 0;
fn is_k_after(s:ints, kl:int) -> int =
  ((kl == 5) && (kb(s,0)==65)&&(kb(s,1)==102)&&(kb(s,2)==116)&&(kb(s,3)==101)&&(kb(s,4)==114)) ? 1 : 0;
fn is_k_requires(s:ints, kl:int) -> int =
  ((kl == 8) && (kb(s,0)==82)&&(kb(s,1)==101)&&(kb(s,2)==113)&&(kb(s,3)==117)&&(kb(s,4)==105)&&(kb(s,5)==114)&&(kb(s,6)==101)&&(kb(s,7)==115)) ? 1 : 0;
fn is_k_before(s:ints, kl:int) -> int =
  ((kl == 6) && (kb(s,0)==66)&&(kb(s,1)==101)&&(kb(s,2)==102)&&(kb(s,3)==111)&&(kb(s,4)==114)&&(kb(s,5)==101)) ? 1 : 0;

// [Automount] keys
fn is_k_where(s:ints, kl:int) -> int =
  ((kl == 5) && (kb(s,0)==87)&&(kb(s,1)==104)&&(kb(s,2)==101)&&(kb(s,3)==114)&&(kb(s,4)==101)) ? 1 : 0;
fn is_k_extraopts(s:ints, kl:int) -> int =
  ((kl == 12) && (kb(s,0)==69)&&(kb(s,1)==120)&&(kb(s,2)==116)&&(kb(s,3)==114)&&(kb(s,4)==97)&&(kb(s,5)==79)&&(kb(s,6)==112)&&(kb(s,7)==116)&&(kb(s,8)==105)&&(kb(s,9)==111)&&(kb(s,10)==110)&&(kb(s,11)==115)) ? 1 : 0;
fn is_k_dirmode(s:ints, kl:int) -> int =
  ((kl == 13) && (kb(s,0)==68)&&(kb(s,1)==105)&&(kb(s,2)==114)&&(kb(s,3)==101)&&(kb(s,4)==99)&&(kb(s,5)==116)&&(kb(s,6)==111)&&(kb(s,7)==114)&&(kb(s,8)==121)&&(kb(s,9)==77)&&(kb(s,10)==111)&&(kb(s,11)==100)&&(kb(s,12)==101)) ? 1 : 0;
fn is_k_timeout(s:ints, kl:int) -> int =
  ((kl == 14) && (kb(s,0)==84)&&(kb(s,1)==105)&&(kb(s,2)==109)&&(kb(s,3)==101)&&(kb(s,4)==111)&&(kb(s,5)==117)&&(kb(s,6)==116)&&(kb(s,7)==73)&&(kb(s,8)==100)&&(kb(s,9)==108)&&(kb(s,10)==101)&&(kb(s,11)==83)&&(kb(s,12)==101)&&(kb(s,13)==99)) ? 1 : 0;

// [Install] keys
fn is_k_wantedby(s:ints, kl:int) -> int =
  ((kl == 8) && (kb(s,0)==87)&&(kb(s,1)==97)&&(kb(s,2)==110)&&(kb(s,3)==116)&&(kb(s,4)==101)&&(kb(s,5)==100)&&(kb(s,6)==66)&&(kb(s,7)==121)) ? 1 : 0;
fn is_k_requiredby(s:ints, kl:int) -> int =
  ((kl == 10) && (kb(s,0)==82)&&(kb(s,1)==101)&&(kb(s,2)==113)&&(kb(s,3)==117)&&(kb(s,4)==105)&&(kb(s,5)==114)&&(kb(s,6)==101)&&(kb(s,7)==100)&&(kb(s,8)==66)&&(kb(s,9)==121)) ? 1 : 0;

fn classify_key(s:ints) -> int =
  let kl = rd(s, 7904) in
  (is_k_desc(s, kl) == 1) ? 10 :
  ((is_k_after(s, kl) == 1) ? 11 :
  ((is_k_requires(s, kl) == 1) ? 12 :
  ((is_k_before(s, kl) == 1) ? 13 :
  ((is_k_where(s, kl) == 1) ? 20 :
  ((is_k_extraopts(s, kl) == 1) ? 21 :
  ((is_k_dirmode(s, kl) == 1) ? 22 :
  ((is_k_timeout(s, kl) == 1) ? 23 :
  ((is_k_wantedby(s, kl) == 1) ? 30 :
  ((is_k_requiredby(s, kl) == 1) ? 31 : 0)))))))));

fn is_abs_path(s:ints, vl:int) -> int =
  ((vl >= 1) && (vb(s, 0) == 47)) ? 1 : 0;

fn is_octal_mode(s:ints, vl:int) -> int =
  (((vl == 3) && (is_oct(vb(s,0))==1) && (is_oct(vb(s,1))==1) && (is_oct(vb(s,2))==1)) ||
   ((vl == 4) && (is_oct(vb(s,0))==1) && (is_oct(vb(s,1))==1) && (is_oct(vb(s,2))==1) && (is_oct(vb(s,3))==1))) ? 1 : 0;

// TimeoutIdleSec: 1..6 digits + optional single unit (s/m/h/d)
fn is_timeout_val(s:ints, vl:int) -> int =
  ((vl < 1) || (vl > 7)) ? 0 :
  let last = vb(s, vl - 1) in
  let has_u = is_tunit(last) in
  let dlen = (has_u == 1) ? (vl - 1) : vl in
  ((dlen < 1) || (dlen > 6)) ? 0 :
  let ok0 = is_digit(vb(s, 0)) in
  let ok1 = ((dlen < 2) || (is_digit(vb(s, 1)) == 1)) ? 1 : 0 in
  let ok2 = ((dlen < 3) || (is_digit(vb(s, 2)) == 1)) ? 1 : 0 in
  let ok3 = ((dlen < 4) || (is_digit(vb(s, 3)) == 1)) ? 1 : 0 in
  let ok4 = ((dlen < 5) || (is_digit(vb(s, 4)) == 1)) ? 1 : 0 in
  let ok5 = ((dlen < 6) || (is_digit(vb(s, 5)) == 1)) ? 1 : 0 in
  ((ok0 == 1) && (ok1 == 1) && (ok2 == 1) && (ok3 == 1) && (ok4 == 1) && (ok5 == 1)) ? 1 : 0;

fn finalize_line_do(s:ints, active:int) -> ints =
  let err = rd(s, 7900) in
  let ph = rd(s, 7901) in
  let cur_sec = rd(s, 7903) in
  let sc = rd(s, 7908) in
  let kc = rd(s, 7909) in
  let akc = rd(s, 7910) in
  let saw_am = rd(s, 7911) in
  let vl = rd(s, 7905) in
  let do_eval = ((active == 1) && (err == 0)) ? 1 : 0 in
  let is_sec = ((do_eval == 1) && (ph == 3)) ? 1 : 0 in
  let is_kv  = ((do_eval == 1) && (ph == 4)) ? 1 : 0 in
  let is_bad_ph = ((do_eval == 1) && ((ph == 1) || (ph == 2))) ? 1 : 0 in
  let sec = (is_sec == 1) ? classify_section(s) : 0 in
  let k = (is_kv == 1) ? classify_key(s) : 0 in
  let kv_ok =
    (is_kv == 0) ? 1 :
    (((cur_sec == 0) || (vl <= 0)) ? 0 :
    (((cur_sec == 1) && (k >= 10) && (k <= 13)) ? 1 :
    (((cur_sec == 2) && (k == 20)) ? is_abs_path(s, vl) :
    (((cur_sec == 2) && (k == 21)) ? 1 :
    (((cur_sec == 2) && (k == 22)) ? is_octal_mode(s, vl) :
    (((cur_sec == 2) && (k == 23)) ? is_timeout_val(s, vl) :
    (((cur_sec == 3) && ((k == 30) || (k == 31))) ? 1 : 0))))))) in
  let new_err = (err != 0) ? err :
                (((is_bad_ph == 1) || ((is_sec == 1) && (sec == 0)) || ((is_kv == 1) && (kv_ok == 0))) ? 1 : 0) in
  let new_sec = ((is_sec == 1) && (sec > 0)) ? sec : cur_sec in
  let new_sc  = ((is_sec == 1) && (sec > 0)) ? (sc + 1) : sc in
  let new_kc  = ((is_kv == 1) && (kv_ok == 1)) ? (kc + 1) : kc in
  let new_akc = ((is_kv == 1) && (kv_ok == 1) && (k >= 20) && (k <= 23)) ? (akc + 1) : akc in
  let new_sam = ((is_sec == 1) && (sec == 2)) ? 1 : saw_am in
  let s1 = wr(s, 7900, new_err) in
  let s2 = wr(s1, 7903, new_sec) in
  let s3 = wr(s2, 7908, new_sc) in
  let s4 = wr(s3, 7909, new_kc) in
  let s5 = wr(s4, 7910, new_akc) in
  let s6 = wr(s5, 7911, new_sam) in
  let s7 = wr(s6, 7901, (active == 1) ? 0 : ph) in
  let s8 = wr(s7, 7904, (active == 1) ? 0 : rd(s7, 7904)) in
  wr(s8, 7905, (active == 1) ? 0 : vl);

fn trim_val_once(s:ints, active:int) -> ints =
  let vl = rd(s, 7905) in
  let do_t = ((active == 1) && (vl > 0) && (is_ws(vb(s, vl - 1)) == 1)) ? 1 : 0 in
  wr(s, 7905, (do_t == 1) ? (vl - 1) : vl);

fn trim_val_4(s:ints, active:int) -> ints =
  trim_val_once(trim_val_once(trim_val_once(trim_val_once(s, active), active), active), active);

fn scan_step(s:ints, i:int, ln:int) -> ints =
  let err = rd(s, 7900) in
  let c = (i < ln) ? rd(s, i) : 0 in
  let pcr = rd(s, 7902) in
  let ph = rd(s, 7901) in
  let kl = rd(s, 7904) in
  let vl = rd(s, 7905) in
  let active = ((err == 0) && (i < ln)) ? 1 : 0 in

  let bad_byte = ((active == 1) && ((is_valid_byte(c) == 0) || ((pcr == 1) && (c != 10)))) ? 1 : 0 in
  let is_nl = ((active == 1) && (bad_byte == 0) && (c == 10)) ? 1 : 0 in
  let norm  = ((active == 1) && (bad_byte == 0) && (c != 13) && (c != 10)) ? 1 : 0 in
  let ws    = is_ws(c) in
  let cmt   = is_cmt(c) in
  let lb    = (c == 91) ? 1 : 0 in
  let rb    = (c == 93) ? 1 : 0 in
  let eq    = (c == 61) ? 1 : 0 in

  let do_sk = ((norm == 1) && (
    ((ph == 0) && (ws == 0) && (cmt == 0) && (lb == 0) && (rb == 0) && (eq == 0)) ||
    ((ph == 1) && (ws == 0) && (eq == 0)) ||
    ((ph == 2) && (rb == 0) && (ws == 0)))) ? 1 : 0 in

  let do_sv = ((norm == 1) && (ph == 4) && (((vl > 0) || (ws == 0)))) ? 1 : 0 in

  let ph_err = ((norm == 1) && (
    ((ph == 0) && ((rb == 1) || (eq == 1))) ||
    ((ph == 1) && (ws == 1)) ||
    ((ph == 2) && (ws == 1)) ||
    ((ph == 3) && (ws == 0)))) ? 1 : 0 in

  let k_ovf = ((do_sk == 1) && (kl >= 32)) ? 1 : 0 in
  let v_ovf = ((do_sv == 1) && (vl >= 64)) ? 1 : 0 in

  let next_ph =
    (norm == 0) ? ph :
    ((ph == 5) ? 5 :
    ((ph == 0) ? ((ws == 1) ? 0 : ((cmt == 1) ? 5 : ((lb == 1) ? 2 : 1))) :
    ((ph == 1) ? ((eq == 1) ? 4 : 1) :
    ((ph == 2) ? ((rb == 1) ? 3 : 2) :
    ((ph == 3) ? 3 :
    ((ph == 4) ? 4 : ph)))))) in

  let next_pcr = (active == 1) ? ((c == 13) ? 1 : 0) : pcr in
  let next_err = (err != 0) ? err : (((bad_byte == 1) || (ph_err == 1) || (k_ovf == 1) || (v_ovf == 1)) ? 1 : 0) in

  let k_idx = 7700 + (((do_sk == 1) && (kl < 32)) ? kl : 0) in
  let k_val = ((do_sk == 1) && (kl < 32)) ? c : rd(s, k_idx) in
  let next_kl = ((do_sk == 1) && (kl < 32)) ? (kl + 1) : kl in

  let v_idx = 7740 + (((do_sv == 1) && (vl < 64)) ? vl : 0) in
  let v_val = ((do_sv == 1) && (vl < 64)) ? c : rd(s, v_idx) in
  let next_vl = ((do_sv == 1) && (vl < 64)) ? (vl + 1) : vl in

  let s1 = wr(s, 7900, next_err) in
  let s2 = wr(s1, 7902, next_pcr) in
  let s3 = wr(s2, 7901, next_ph) in
  let s4 = wr(s3, k_idx, k_val) in
  let s5 = wr(s4, 7904, next_kl) in
  let s6 = wr(s5, v_idx, v_val) in
  let s7 = wr(s6, 7905, next_vl) in
  let s8 = trim_val_4(s7, ((is_nl == 1) && (ph == 4)) ? 1 : 0) in
  finalize_line_do(s8, is_nl);

fn validate(s:ints, ln:int) -> ints =
  let s0 = wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s,
    7900, 0), 7901, 0), 7902, 0), 7903, 0), 7904, 0), 7905, 0),
    7908, 0), 7909, 0), 7910, 0), 7911, 0), 7907, ln) in
  let bad_len = ((ln <= 0) || (ln > 4096)) ? 1 : 0 in
  let s1 = wr(s0, 7900, bad_len) in
  let run_ln = (bad_len == 0) ? ln : 0 in
  let sa = iterate(scan_step, run_ln, s1, ln) in
  let pcr_end = rd(sa, 7902) in
  let err_end = rd(sa, 7900) in
  let sb = wr(sa, 7900, ((err_end == 0) && (pcr_end == 1)) ? 1 : err_end) in
  let sc = trim_val_4(sb, (rd(sb, 7901) == 4) ? 1 : 0) in
  let sd = finalize_line_do(sc, (bad_len == 0) ? 1 : 0) in
  let e_f = rd(sd, 7900) in
  let sam_f = rd(sd, 7911) in
  wr(sd, 7900, ((e_f == 0) && (sam_f == 0)) ? 1 : e_f);

fn wb(s:ints, pos:int, b:int) -> ints = wr(s, pos, b);

// Writers
// "[Unit]\n" (7)
fn w_unit_hdr(s:ints, p:int) -> ints =
  wb(wb(wb(wb(wb(wb(wb(s,p,91),p+1,85),p+2,110),p+3,105),p+4,116),p+5,93),p+6,10);
// "[Automount]\n" (12)
fn w_am_hdr(s:ints, p:int) -> ints =
  let a = wb(wb(wb(wb(wb(wb(s,p,91),p+1,65),p+2,117),p+3,116),p+4,111),p+5,109) in
  wb(wb(wb(wb(wb(wb(a,p+6,111),p+7,117),p+8,110),p+9,116),p+10,93),p+11,10);
// "[Install]\n" (10)
fn w_inst_hdr(s:ints, p:int) -> ints =
  wb(wb(wb(wb(wb(wb(wb(wb(wb(wb(s,p,91),p+1,73),p+2,110),p+3,115),p+4,116),p+5,97),p+6,108),p+7,108),p+8,93),p+9,10);

// "Where=/mnt/a\n" (13)
fn w_where(s:ints, p:int) -> ints =
  let a = wb(wb(wb(wb(wb(wb(s,p,87),p+1,104),p+2,101),p+3,114),p+4,101),p+5,61) in
  wb(wb(wb(wb(wb(wb(wb(a,p+6,47),p+7,109),p+8,110),p+9,116),p+10,47),p+11,97),p+12,10);

// "ExtraOptions=noauto\n" (20)
fn w_extra(s:ints, p:int) -> ints =
  let a = wb(wb(wb(wb(wb(wb(wb(s,p,69),p+1,120),p+2,116),p+3,114),p+4,97),p+5,79),p+6,112) in
  let b = wb(wb(wb(wb(wb(wb(a,p+7,116),p+8,105),p+9,111),p+10,110),p+11,115),p+12,61) in
  wb(wb(wb(wb(wb(wb(wb(b,p+13,110),p+14,111),p+15,97),p+16,117),p+17,116),p+18,111),p+19,10);

// "DirectoryMode=" (14)
fn w_dirm_pfx(s:ints, p:int) -> ints =
  let a = wb(wb(wb(wb(wb(wb(wb(wb(s,p,68),p+1,105),p+2,114),p+3,101),p+4,99),p+5,116),p+6,111),p+7,114) in
  wb(wb(wb(wb(wb(wb(a,p+8,121),p+9,77),p+10,111),p+11,100),p+12,101),p+13,61);

// "TimeoutIdleSec=" (15)
fn w_tmo_pfx(s:ints, p:int) -> ints =
  let a = wb(wb(wb(wb(wb(wb(wb(wb(s,p,84),p+1,105),p+2,109),p+3,101),p+4,111),p+5,117),p+6,116),p+7,73) in
  wb(wb(wb(wb(wb(wb(wb(a,p+8,100),p+9,108),p+10,101),p+11,83),p+12,101),p+13,99),p+14,61);

// "Description=w\n" (14)
fn w_desc(s:ints, p:int) -> ints =
  let a = wb(wb(wb(wb(wb(wb(wb(wb(s,p,68),p+1,101),p+2,115),p+3,99),p+4,114),p+5,105),p+6,112),p+7,116) in
  wb(wb(wb(wb(wb(wb(a,p+8,105),p+9,111),p+10,110),p+11,61),p+12,119),p+13,10);

// "After=x\n" (8)
fn w_after(s:ints, p:int) -> ints =
  wb(wb(wb(wb(wb(wb(wb(wb(s,p,65),p+1,102),p+2,116),p+3,101),p+4,114),p+5,61),p+6,120),p+7,10);

// "Requires=x\n" (11)
fn w_requires(s:ints, p:int) -> ints =
  wb(wb(wb(wb(wb(wb(wb(wb(wb(wb(wb(s,p,82),p+1,101),p+2,113),p+3,117),p+4,105),p+5,114),p+6,101),p+7,115),p+8,61),p+9,120),p+10,10);

// "Before=x\n" (9)
fn w_before(s:ints, p:int) -> ints =
  wb(wb(wb(wb(wb(wb(wb(wb(wb(s,p,66),p+1,101),p+2,102),p+3,111),p+4,114),p+5,101),p+6,61),p+7,120),p+8,10);

// "WantedBy=t\n" (11)
fn w_wantedby(s:ints, p:int) -> ints =
  wb(wb(wb(wb(wb(wb(wb(wb(wb(wb(wb(s,p,87),p+1,97),p+2,110),p+3,116),p+4,101),p+5,100),p+6,66),p+7,121),p+8,61),p+9,116),p+10,10);

// "RequiredBy=t\n" (13)
fn w_requiredby(s:ints, p:int) -> ints =
  wb(wb(wb(wb(wb(wb(wb(wb(wb(wb(wb(wb(wb(s,p,82),p+1,101),p+2,113),p+3,117),p+4,105),p+5,114),p+6,101),p+7,100),p+8,66),p+9,121),p+10,61),p+11,116),p+12,10);

fn run_case(s:ints, id:int, ln:int, exp_ok:int) -> ints =
  let s1 = validate(s, ln) in
  let got_ok = (rd(s1, 7900) == 0) ? 1 : 0 in
  let pass = (got_ok == exp_ok) ? 1 : 0 in
  wr(s1, 8000 + id, pass);

fn sum46(s:ints) -> int =
  rd(s,8000)+rd(s,8001)+rd(s,8002)+rd(s,8003)+rd(s,8004)+rd(s,8005)+rd(s,8006)+rd(s,8007)+rd(s,8008)+rd(s,8009)+
  rd(s,8010)+rd(s,8011)+rd(s,8012)+rd(s,8013)+rd(s,8014)+rd(s,8015)+rd(s,8016)+rd(s,8017)+rd(s,8018)+rd(s,8019)+
  rd(s,8020)+rd(s,8021)+rd(s,8022)+rd(s,8023)+rd(s,8024)+rd(s,8025)+rd(s,8026)+rd(s,8027)+rd(s,8028)+rd(s,8029)+
  rd(s,8030)+rd(s,8031)+rd(s,8032)+rd(s,8033)+rd(s,8034)+rd(s,8035)+rd(s,8036)+rd(s,8037)+rd(s,8038)+rd(s,8039)+
  rd(s,8040)+rd(s,8041)+rd(s,8042)+rd(s,8043)+rd(s,8044)+rd(s,8045);

fn run_tests(s:ints) -> ints =
  // T0..T1: Where, ExtraOptions
  let t0 = run_case(w_where(w_am_hdr(s, 0), 12), 0, 25, 1) in
  let t1 = run_case(w_extra(w_am_hdr(t0, 0), 12), 1, 32, 1) in
  // T2..T4: DirectoryMode octal (0755, 755, 0700)
  let s2 = wb(wb(wb(wb(wb(w_dirm_pfx(w_am_hdr(t1, 0), 12), 26, 48), 27, 55), 28, 53), 29, 53), 30, 10) in
  let t2 = run_case(s2, 2, 31, 1) in
  let s3 = wb(wb(wb(wb(w_dirm_pfx(w_am_hdr(t2, 0), 12), 26, 55), 27, 53), 28, 53), 29, 10) in
  let t3 = run_case(s3, 3, 30, 1) in
  let s4 = wb(wb(wb(wb(wb(w_dirm_pfx(w_am_hdr(t3, 0), 12), 26, 48), 27, 55), 28, 48), 29, 48), 30, 10) in
  let t4 = run_case(s4, 4, 31, 1) in
  // T5..T11: TimeoutIdleSec (0, 30, 30s, 5m, 2h, 1d, 120)
  let t5 = run_case(wb(wb(w_tmo_pfx(w_am_hdr(t4, 0), 12), 27, 48), 28, 10), 5, 29, 1) in
  let t6 = run_case(wb(wb(wb(w_tmo_pfx(w_am_hdr(t5, 0), 12), 27, 51), 28, 48), 29, 10), 6, 30, 1) in
  let t7 = run_case(wb(wb(wb(wb(w_tmo_pfx(w_am_hdr(t6, 0), 12), 27, 51), 28, 48), 29, 115), 30, 10), 7, 31, 1) in
  let t8 = run_case(wb(wb(wb(w_tmo_pfx(w_am_hdr(t7, 0), 12), 27, 53), 28, 109), 29, 10), 8, 30, 1) in
  let t9 = run_case(wb(wb(wb(w_tmo_pfx(w_am_hdr(t8, 0), 12), 27, 50), 28, 104), 29, 10), 9, 30, 1) in
  let t10 = run_case(wb(wb(wb(w_tmo_pfx(w_am_hdr(t9, 0), 12), 27, 49), 28, 100), 29, 10), 10, 30, 1) in
  let t11 = run_case(wb(wb(wb(wb(w_tmo_pfx(w_am_hdr(t10, 0), 12), 27, 49), 28, 50), 29, 48), 30, 10), 11, 31, 1) in
  // T12: Where=/ (root)
  let t12 = run_case(wb(wb(w_where(w_am_hdr(t11, 0), 12), 19, 10), 19, 10), 12, 20, 1) in
  // T13: [Unit] keys + [Automount]
  let s13 = w_am_hdr(w_before(w_requires(w_after(w_desc(w_unit_hdr(t12, 0), 7), 21), 29), 40), 49) in
  let t13 = run_case(s13, 13, 61, 1) in
  // T14: [Install] keys + [Automount]
  let s14 = w_requiredby(w_wantedby(w_inst_hdr(w_am_hdr(t13, 0), 12), 22), 33) in
  let t14 = run_case(s14, 14, 46, 1) in
  // T15: # comment
  let t15 = run_case(w_am_hdr(wb(wb(wb(t14,0,35),1,99),2,10), 3), 15, 15, 1) in
  // T16: ; comment
  let t16 = run_case(w_am_hdr(wb(wb(wb(t15,0,59),1,99),2,10), 3), 16, 15, 1) in
  // T17: blank line + tab indent
  let s17 = wb(w_am_hdr(wb(t16, 0, 10), 1), 13, 9) in
  let t17 = run_case(w_where(s17, 14), 17, 27, 1) in
  // T18: CRLF
  let t18 = run_case(wb(wb(w_am_hdr(t17, 0), 11, 13), 12, 10), 18, 13, 1) in
  // T19: Trailing spaces on value
  let s19 = wb(wb(wb(w_where(w_am_hdr(t18, 0), 12), 24, 32), 25, 32), 26, 10) in
  let t19 = run_case(s19, 19, 27, 1) in
  // T20: Leading spaces after '='
  let s20 = wb(wb(wb(w_where(w_am_hdr(t19, 0), 12), 18, 32), 19, 47), 20, 97) in
  let t20 = run_case(wb(s20, 21, 10), 20, 22, 1) in
  // T21: Full [Unit]+[Automount]+[Install] (capture summary tuple)
  let s21 = w_desc(w_unit_hdr(t20, 0), 7) in
  let s21a = w_where(w_am_hdr(s21, 21), 33) in
  let s21b = wb(wb(wb(wb(wb(w_dirm_pfx(s21a, 46), 60, 48), 61, 55), 62, 53), 63, 53), 64, 10) in
  let s21c = w_wantedby(w_inst_hdr(s21b, 65), 75) in
  let t21 = run_case(s21c, 21, 86, 1) in
  let sv_sc  = rd(t21, 7908) in
  let sv_kc  = rd(t21, 7909) in
  let sv_akc = rd(t21, 7910) in
  let sv_sam = rd(t21, 7911) in

  // Invalid cases 22..45
  let t22 = run_case(t21, 22, 0, 0) in
  let t23 = run_case(t22, 23, 4097, 0) in
  let t24 = run_case(wb(w_am_hdr(t23, 0), 1, 1), 24, 12, 0) in
  let t25 = run_case(wb(w_am_hdr(t24, 0), 11, 13), 25, 12, 0) in
  let t26 = run_case(wb(w_am_hdr(t25, 0), 1, 128), 26, 12, 0) in
  // T27: missing [Automount]
  let t27 = run_case(w_desc(w_unit_hdr(t26, 0), 7), 27, 21, 0) in
  // T28: unknown section [Foo]\n
  let t28 = run_case(wb(wb(wb(wb(wb(wb(t27,0,91),1,70),2,111),3,111),4,93),5,10), 28, 6, 0) in
  // T29: unclosed section [Automount\n
  let t29 = run_case(wb(w_am_hdr(t28, 0), 10, 10), 29, 11, 0) in
  // T30: trailing garbage [Automount]x\n
  let t30 = run_case(wb(wb(w_am_hdr(t29, 0), 11, 120), 12, 10), 30, 13, 0) in
  // T31: key before section
  let t31 = run_case(w_where(t30, 0), 31, 13, 0) in
  // T32: unknown key in [Automount]
  let s32 = wb(wb(wb(wb(wb(wb(wb(wb(w_am_hdr(t31, 0),12,70),13,111),14,111),15,61),16,98),17,97),18,114),19,10) in
  let t32 = run_case(s32, 32, 20, 0) in
  // T33: wrong section key Description in [Automount]
  let t33 = run_case(w_desc(w_am_hdr(t32, 0), 12), 33, 26, 0) in
  // T34: wrong section key WantedBy in [Unit]
  let t34 = run_case(w_wantedby(w_unit_hdr(t33, 0), 7), 34, 18, 0) in
  // T35: missing = ("Where\n")
  let t35 = run_case(wb(w_where(w_am_hdr(t34, 0), 12), 17, 10), 35, 18, 0) in
  // T36: empty value ("Where=\n")
  let t36 = run_case(wb(w_where(w_am_hdr(t35, 0), 12), 18, 10), 36, 19, 0) in
  // T37: relative Where=mnt/a
  let t37 = run_case(wb(w_where(w_am_hdr(t36, 0), 12), 18, 109), 37, 25, 0) in
  // T38: invalid DirectoryMode=0789
  let s38 = wb(wb(wb(wb(wb(w_dirm_pfx(w_am_hdr(t37, 0), 12), 26, 48), 27, 55), 28, 56), 29, 57), 30, 10) in
  let t38 = run_case(s38, 38, 31, 0) in
  // T39: DirectoryMode too short (75)
  let s39 = wb(wb(wb(w_dirm_pfx(w_am_hdr(t38, 0), 12), 26, 55), 27, 53), 28, 10) in
  let t39 = run_case(s39, 39, 29, 0) in
  // T40: DirectoryMode too long (07555)
  let s40 = wb(wb(wb(wb(wb(wb(w_dirm_pfx(w_am_hdr(t39, 0), 12), 26, 48), 27, 55), 28, 53), 29, 53), 30, 53), 31, 10) in
  let t40 = run_case(s40, 40, 32, 0) in
  // T41: TimeoutIdleSec=abc
  let s41 = wb(wb(wb(wb(w_tmo_pfx(w_am_hdr(t40, 0), 12), 27, 97), 28, 98), 29, 99), 30, 10) in
  let t41 = run_case(s41, 41, 31, 0) in
  // T42: TimeoutIdleSec=30x (bad unit)
  let s42 = wb(wb(wb(wb(w_tmo_pfx(w_am_hdr(t41, 0), 12), 27, 51), 28, 48), 29, 120), 30, 10) in
  let t42 = run_case(s42, 42, 31, 0) in
  // T43: TimeoutIdleSec=-5
  let s43 = wb(wb(wb(w_tmo_pfx(w_am_hdr(t42, 0), 12), 27, 45), 28, 53), 29, 10) in
  let t43 = run_case(s43, 43, 30, 0) in
  // T44: TimeoutIdleSec=s (unit without digits)
  let t44 = run_case(wb(wb(w_tmo_pfx(w_am_hdr(t43, 0), 12), 27, 115), 28, 10), 44, 29, 0) in
  // T45: TimeoutIdleSec=12345678 (too long)
  let s45a = wb(wb(wb(wb(w_tmo_pfx(w_am_hdr(t44, 0), 12), 27, 49), 28, 50), 29, 51), 30, 52) in
  let s45b = wb(wb(wb(wb(wb(s45a, 31, 53), 32, 54), 33, 55), 34, 56), 35, 10) in
  let t45 = run_case(s45b, 45, 36, 0) in

  let total = 46 in
  let passed = sum46(t45) in
  let failed = total - passed in
  let r0 = wr(t45, 7936, 1396982093) in
  let r1 = wr(r0, 7937, passed) in
  let r2 = wr(r1, 7938, total) in
  let r3 = wr(r2, 7939, failed) in
  let r4 = wr(r3, 7940, sv_sc) in
  let r5 = wr(r4, 7941, sv_kc) in
  let r6 = wr(r5, 7942, sv_akc) in
  wr(r6, 7943, sv_sam);

fn main(s:ints) -> ints = run_tests(s);
