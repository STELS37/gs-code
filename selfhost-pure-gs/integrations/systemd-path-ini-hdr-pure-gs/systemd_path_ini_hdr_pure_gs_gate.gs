// systemd .path unit INI validator
// Pure-GS Zero-Libc ELF64. Strict linear s:ints, flat iterate, zero recursion, no bit-31 shifts.
// All state writes are eager-safe (no conditional wr() in nested ternaries).
// ABI: --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
// Magic: 0x53445054 ("SDPT" = 1396985940), 46 self-test vectors.

fn rd(s:ints, idx:int) -> int = ints_get(s, idx, 0);
fn wr(s:ints, idx:int, val:int) -> ints = ints_set(s, idx, val);

fn is_ws(c:int) -> int = ((c == 32) || (c == 9)) ? 1 : 0;
fn is_cmt(c:int) -> int = ((c == 35) || (c == 59)) ? 1 : 0;
fn is_oct(c:int) -> int = ((c >= 48) && (c <= 55)) ? 1 : 0;
fn is_valid_byte(c:int) -> int =
  ((c == 9) || (c == 10) || (c == 13) || ((c >= 32) && (c <= 126))) ? 1 : 0;

fn kb(s:ints, k:int) -> int = rd(s, 7700 + k);
fn vb(s:ints, k:int) -> int = rd(s, 7740 + k);

// Section names (stored in key buffer 7700..)
fn is_s_unit(s:ints, kl:int) -> int =
  ((kl == 4) && (kb(s,0)==85)&&(kb(s,1)==110)&&(kb(s,2)==105)&&(kb(s,3)==116)) ? 1 : 0;
fn is_s_path(s:ints, kl:int) -> int =
  ((kl == 4) && (kb(s,0)==80)&&(kb(s,1)==97)&&(kb(s,2)==116)&&(kb(s,3)==104)) ? 1 : 0;
fn is_s_install(s:ints, kl:int) -> int =
  ((kl == 7) && (kb(s,0)==73)&&(kb(s,1)==110)&&(kb(s,2)==115)&&(kb(s,3)==116)&&(kb(s,4)==97)&&(kb(s,5)==108)&&(kb(s,6)==108)) ? 1 : 0;

fn classify_section(s:ints) -> int =
  let kl = rd(s, 7904) in
  (is_s_unit(s, kl) == 1) ? 1 :
  ((is_s_path(s, kl) == 1) ? 2 :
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

// [Path] keys
fn is_k_pexists(s:ints, kl:int) -> int =
  ((kl == 10) && (kb(s,0)==80)&&(kb(s,1)==97)&&(kb(s,2)==116)&&(kb(s,3)==104)&&(kb(s,4)==69)&&(kb(s,5)==120)&&(kb(s,6)==105)&&(kb(s,7)==115)&&(kb(s,8)==116)&&(kb(s,9)==115)) ? 1 : 0;
fn is_k_pexistsglob(s:ints, kl:int) -> int =
  ((kl == 14) && (kb(s,0)==80)&&(kb(s,1)==97)&&(kb(s,2)==116)&&(kb(s,3)==104)&&(kb(s,4)==69)&&(kb(s,5)==120)&&(kb(s,6)==105)&&(kb(s,7)==115)&&(kb(s,8)==116)&&(kb(s,9)==115)&&(kb(s,10)==71)&&(kb(s,11)==108)&&(kb(s,12)==111)&&(kb(s,13)==98)) ? 1 : 0;
fn is_k_pchanged(s:ints, kl:int) -> int =
  ((kl == 11) && (kb(s,0)==80)&&(kb(s,1)==97)&&(kb(s,2)==116)&&(kb(s,3)==104)&&(kb(s,4)==67)&&(kb(s,5)==104)&&(kb(s,6)==97)&&(kb(s,7)==110)&&(kb(s,8)==103)&&(kb(s,9)==101)&&(kb(s,10)==100)) ? 1 : 0;
fn is_k_pmodified(s:ints, kl:int) -> int =
  ((kl == 12) && (kb(s,0)==80)&&(kb(s,1)==97)&&(kb(s,2)==116)&&(kb(s,3)==104)&&(kb(s,4)==77)&&(kb(s,5)==111)&&(kb(s,6)==100)&&(kb(s,7)==105)&&(kb(s,8)==102)&&(kb(s,9)==105)&&(kb(s,10)==101)&&(kb(s,11)==100)) ? 1 : 0;
fn is_k_dirnotempty(s:ints, kl:int) -> int =
  ((kl == 17) && (kb(s,0)==68)&&(kb(s,1)==105)&&(kb(s,2)==114)&&(kb(s,3)==101)&&(kb(s,4)==99)&&(kb(s,5)==116)&&(kb(s,6)==111)&&(kb(s,7)==114)&&(kb(s,8)==121)&&(kb(s,9)==78)&&(kb(s,10)==111)&&(kb(s,11)==116)&&(kb(s,12)==69)&&(kb(s,13)==109)&&(kb(s,14)==112)&&(kb(s,15)==116)&&(kb(s,16)==121)) ? 1 : 0;
fn is_k_unit(s:ints, kl:int) -> int =
  ((kl == 4) && (kb(s,0)==85)&&(kb(s,1)==110)&&(kb(s,2)==105)&&(kb(s,3)==116)) ? 1 : 0;
fn is_k_mkdir(s:ints, kl:int) -> int =
  ((kl == 13) && (kb(s,0)==77)&&(kb(s,1)==97)&&(kb(s,2)==107)&&(kb(s,3)==101)&&(kb(s,4)==68)&&(kb(s,5)==105)&&(kb(s,6)==114)&&(kb(s,7)==101)&&(kb(s,8)==99)&&(kb(s,9)==116)&&(kb(s,10)==111)&&(kb(s,11)==114)&&(kb(s,12)==121)) ? 1 : 0;
fn is_k_dirmode(s:ints, kl:int) -> int =
  ((kl == 13) && (kb(s,0)==68)&&(kb(s,1)==105)&&(kb(s,2)==114)&&(kb(s,3)==101)&&(kb(s,4)==99)&&(kb(s,5)==116)&&(kb(s,6)==111)&&(kb(s,7)==114)&&(kb(s,8)==121)&&(kb(s,9)==77)&&(kb(s,10)==111)&&(kb(s,11)==100)&&(kb(s,12)==101)) ? 1 : 0;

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
  ((is_k_pexists(s, kl) == 1) ? 20 :
  ((is_k_pexistsglob(s, kl) == 1) ? 21 :
  ((is_k_pchanged(s, kl) == 1) ? 22 :
  ((is_k_pmodified(s, kl) == 1) ? 23 :
  ((is_k_dirnotempty(s, kl) == 1) ? 24 :
  ((is_k_unit(s, kl) == 1) ? 25 :
  ((is_k_mkdir(s, kl) == 1) ? 26 :
  ((is_k_dirmode(s, kl) == 1) ? 27 :
  ((is_k_wantedby(s, kl) == 1) ? 30 :
  ((is_k_requiredby(s, kl) == 1) ? 31 : 0)))))))))))));

// Value validators
fn is_bool_val(s:ints, vl:int) -> int =
  (((vl == 3) && (vb(s,0)==121)&&(vb(s,1)==101)&&(vb(s,2)==115)) ||
   ((vl == 2) && (vb(s,0)==110)&&(vb(s,1)==111)) ||
   ((vl == 4) && (vb(s,0)==116)&&(vb(s,1)==114)&&(vb(s,2)==117)&&(vb(s,3)==101)) ||
   ((vl == 5) && (vb(s,0)==102)&&(vb(s,1)==97)&&(vb(s,2)==108)&&(vb(s,3)==115)&&(vb(s,4)==101)) ||
   ((vl == 1) && ((vb(s,0)==48) || (vb(s,0)==49)))) ? 1 : 0;

fn is_octal_mode(s:ints, vl:int) -> int =
  (((vl == 3) && (is_oct(vb(s,0))==1) && (is_oct(vb(s,1))==1) && (is_oct(vb(s,2))==1)) ||
   ((vl == 4) && (is_oct(vb(s,0))==1) && (is_oct(vb(s,1))==1) && (is_oct(vb(s,2))==1) && (is_oct(vb(s,3))==1))) ? 1 : 0;

fn is_abs_path(s:ints, vl:int) -> int =
  ((vl >= 1) && (vb(s, 0) == 47)) ? 1 : 0;

// Eager-safe line finalizer
// phase: 0=leading ws, 1=reading key, 2=reading section name (after '['), 3=after ']', 4=reading val, 5=comment
fn finalize_line_do(s:ints, active:int) -> ints =
  let err = rd(s, 7900) in
  let ph = rd(s, 7901) in
  let cur_sec = rd(s, 7903) in
  let sc = rd(s, 7908) in
  let kc = rd(s, 7909) in
  let pkc = rd(s, 7910) in
  let saw_p = rd(s, 7911) in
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
    (((cur_sec == 2) && (k >= 20) && (k <= 24)) ? is_abs_path(s, vl) :
    (((cur_sec == 2) && (k == 25)) ? 1 :
    (((cur_sec == 2) && (k == 26)) ? is_bool_val(s, vl) :
    (((cur_sec == 2) && (k == 27)) ? is_octal_mode(s, vl) :
    (((cur_sec == 3) && ((k == 30) || (k == 31))) ? 1 : 0))))))) in
  let new_err = (err != 0) ? err :
                (((is_bad_ph == 1) || ((is_sec == 1) && (sec == 0)) || ((is_kv == 1) && (kv_ok == 0))) ? 1 : 0) in
  let new_sec = ((is_sec == 1) && (sec > 0)) ? sec : cur_sec in
  let new_sc  = ((is_sec == 1) && (sec > 0)) ? (sc + 1) : sc in
  let new_kc  = ((is_kv == 1) && (kv_ok == 1)) ? (kc + 1) : kc in
  let new_pkc = ((is_kv == 1) && (kv_ok == 1) && (k >= 20) && (k <= 24)) ? (pkc + 1) : pkc in
  let new_sp  = ((is_sec == 1) && (sec == 2)) ? 1 : saw_p in
  let s1 = wr(s, 7900, new_err) in
  let s2 = wr(s1, 7903, new_sec) in
  let s3 = wr(s2, 7908, new_sc) in
  let s4 = wr(s3, 7909, new_kc) in
  let s5 = wr(s4, 7910, new_pkc) in
  let s6 = wr(s5, 7911, new_sp) in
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
  let sp_f = rd(sd, 7911) in
  wr(sd, 7900, ((e_f == 0) && (sp_f == 0)) ? 1 : e_f);

fn wb(s:ints, pos:int, b:int) -> ints = wr(s, pos, b);

// Writers
// "[Unit]\n" (7)
fn w_unit_hdr(s:ints, p:int) -> ints =
  wb(wb(wb(wb(wb(wb(wb(s,p,91),p+1,85),p+2,110),p+3,105),p+4,116),p+5,93),p+6,10);
// "[Path]\n" (7)
fn w_path_hdr(s:ints, p:int) -> ints =
  wb(wb(wb(wb(wb(wb(wb(s,p,91),p+1,80),p+2,97),p+3,116),p+4,104),p+5,93),p+6,10);
// "[Install]\n" (10)
fn w_inst_hdr(s:ints, p:int) -> ints =
  wb(wb(wb(wb(wb(wb(wb(wb(wb(wb(s,p,91),p+1,73),p+2,110),p+3,115),p+4,116),p+5,97),p+6,108),p+7,108),p+8,93),p+9,10);

// "PathExists=/tmp/a\n" (18)
fn w_pexists(s:ints, p:int) -> ints =
  let a = wb(wb(wb(wb(wb(wb(wb(wb(wb(wb(s,p,80),p+1,97),p+2,116),p+3,104),p+4,69),p+5,120),p+6,105),p+7,115),p+8,116),p+9,115) in
  wb(wb(wb(wb(wb(wb(wb(wb(a,p+10,61),p+11,47),p+12,116),p+13,109),p+14,112),p+15,47),p+16,97),p+17,10);

// "PathExistsGlob=/a\n" (18)
fn w_pglob(s:ints, p:int) -> ints =
  let a = wb(wb(wb(wb(wb(wb(wb(wb(wb(wb(s,p,80),p+1,97),p+2,116),p+3,104),p+4,69),p+5,120),p+6,105),p+7,115),p+8,116),p+9,115) in
  wb(wb(wb(wb(wb(wb(wb(wb(a,p+10,71),p+11,108),p+12,111),p+13,98),p+14,61),p+15,47),p+16,97),p+17,10);

// "PathChanged=/a\n" (15)
fn w_pchanged(s:ints, p:int) -> ints =
  let a = wb(wb(wb(wb(wb(wb(wb(wb(s,p,80),p+1,97),p+2,116),p+3,104),p+4,67),p+5,104),p+6,97),p+7,110) in
  wb(wb(wb(wb(wb(wb(wb(a,p+8,103),p+9,101),p+10,100),p+11,61),p+12,47),p+13,97),p+14,10);

// "PathModified=/a\n" (16)
fn w_pmodified(s:ints, p:int) -> ints =
  let a = wb(wb(wb(wb(wb(wb(wb(wb(s,p,80),p+1,97),p+2,116),p+3,104),p+4,77),p+5,111),p+6,100),p+7,105) in
  wb(wb(wb(wb(wb(wb(wb(wb(a,p+8,102),p+9,105),p+10,101),p+11,100),p+12,61),p+13,47),p+14,97),p+15,10);

// "DirectoryNotEmpty=/a\n" (21)
fn w_dirne(s:ints, p:int) -> ints =
  let a = wb(wb(wb(wb(wb(wb(wb(wb(wb(s,p,68),p+1,105),p+2,114),p+3,101),p+4,99),p+5,116),p+6,111),p+7,114),p+8,121) in
  let b = wb(wb(wb(wb(wb(wb(wb(wb(a,p+9,78),p+10,111),p+11,116),p+12,69),p+13,109),p+14,112),p+15,116),p+16,121) in
  wb(wb(wb(wb(b,p+17,61),p+18,47),p+19,97),p+20,10);

// "Unit=a.service\n" (15)
fn w_kunit(s:ints, p:int) -> ints =
  let a = wb(wb(wb(wb(wb(s,p,85),p+1,110),p+2,105),p+3,116),p+4,61) in
  wb(wb(wb(wb(wb(wb(wb(wb(wb(wb(a,p+5,97),p+6,46),p+7,115),p+8,101),p+9,114),p+10,118),p+11,105),p+12,99),p+13,101),p+14,10);

// "MakeDirectory=" (14)
fn w_mkdir_pfx(s:ints, p:int) -> ints =
  let a = wb(wb(wb(wb(wb(wb(wb(wb(s,p,77),p+1,97),p+2,107),p+3,101),p+4,68),p+5,105),p+6,114),p+7,101) in
  wb(wb(wb(wb(wb(wb(a,p+8,99),p+9,116),p+10,111),p+11,114),p+12,121),p+13,61);

// "DirectoryMode=" (14)
fn w_dirm_pfx(s:ints, p:int) -> ints =
  let a = wb(wb(wb(wb(wb(wb(wb(wb(s,p,68),p+1,105),p+2,114),p+3,101),p+4,99),p+5,116),p+6,111),p+7,114) in
  wb(wb(wb(wb(wb(wb(a,p+8,121),p+9,77),p+10,111),p+11,100),p+12,101),p+13,61);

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
  // T0..T5: path keys + Unit
  let t0 = run_case(w_pexists(w_path_hdr(s, 0), 7), 0, 25, 1) in
  let t1 = run_case(w_pglob(w_path_hdr(t0, 0), 7), 1, 25, 1) in
  let t2 = run_case(w_pchanged(w_path_hdr(t1, 0), 7), 2, 22, 1) in
  let t3 = run_case(w_pmodified(w_path_hdr(t2, 0), 7), 3, 23, 1) in
  let t4 = run_case(w_dirne(w_path_hdr(t3, 0), 7), 4, 28, 1) in
  let t5 = run_case(w_kunit(w_path_hdr(t4, 0), 7), 5, 22, 1) in
  // T6..T11: MakeDirectory booleans (yes, no, true, false, 1, 0)
  let s6 = wb(wb(wb(wb(w_mkdir_pfx(w_path_hdr(t5, 0), 7), 21, 121), 22, 101), 23, 115), 24, 10) in
  let t6 = run_case(s6, 6, 25, 1) in
  let s7 = wb(wb(wb(w_mkdir_pfx(w_path_hdr(t6, 0), 7), 21, 110), 22, 111), 23, 10) in
  let t7 = run_case(s7, 7, 24, 1) in
  let s8 = wb(wb(wb(wb(wb(w_mkdir_pfx(w_path_hdr(t7, 0), 7), 21, 116), 22, 114), 23, 117), 24, 101), 25, 10) in
  let t8 = run_case(s8, 8, 26, 1) in
  let s9 = wb(wb(wb(wb(wb(wb(w_mkdir_pfx(w_path_hdr(t8, 0), 7), 21, 102), 22, 97), 23, 108), 24, 115), 25, 101), 26, 10) in
  let t9 = run_case(s9, 9, 27, 1) in
  let t10 = run_case(wb(wb(w_mkdir_pfx(w_path_hdr(t9, 0), 7), 21, 49), 22, 10), 10, 23, 1) in
  let t11 = run_case(wb(wb(w_mkdir_pfx(w_path_hdr(t10, 0), 7), 21, 48), 22, 10), 11, 23, 1) in
  // T12..T14: DirectoryMode octal (0755, 755, 0700)
  let s12 = wb(wb(wb(wb(wb(w_dirm_pfx(w_path_hdr(t11, 0), 7), 21, 48), 22, 55), 23, 53), 24, 53), 25, 10) in
  let t12 = run_case(s12, 12, 26, 1) in
  let s13 = wb(wb(wb(wb(w_dirm_pfx(w_path_hdr(t12, 0), 7), 21, 55), 22, 53), 23, 53), 24, 10) in
  let t13 = run_case(s13, 13, 25, 1) in
  let s14 = wb(wb(wb(wb(wb(w_dirm_pfx(w_path_hdr(t13, 0), 7), 21, 48), 22, 55), 23, 48), 24, 48), 25, 10) in
  let t14 = run_case(s14, 14, 26, 1) in
  // T15: [Unit] keys + [Path]
  let s15 = w_path_hdr(w_before(w_requires(w_after(w_desc(w_unit_hdr(t14, 0), 7), 21), 29), 40), 49) in
  let t15 = run_case(s15, 15, 56, 1) in
  // T16: [Install] keys + [Path]
  let s16 = w_requiredby(w_wantedby(w_inst_hdr(w_path_hdr(t15, 0), 7), 17), 28) in
  let t16 = run_case(s16, 16, 41, 1) in
  // T17: # comment
  let s17 = w_path_hdr(wb(wb(wb(t16, 0, 35), 1, 99), 2, 10), 3) in
  let t17 = run_case(s17, 17, 10, 1) in
  // T18: ; comment
  let s18 = w_path_hdr(wb(wb(wb(t17, 0, 59), 1, 99), 2, 10), 3) in
  let t18 = run_case(s18, 18, 10, 1) in
  // T19: blank line + tab indent
  let s19 = wb(w_path_hdr(wb(t18, 0, 10), 1), 8, 9) in
  let t19 = run_case(w_pexists(s19, 9), 19, 27, 1) in
  // T20: CRLF
  let s20 = wb(wb(w_path_hdr(t19, 0), 6, 13), 7, 10) in
  let t20 = run_case(s20, 20, 8, 1) in
  // T21: Full [Unit]+[Path]+[Install] (capture summary tuple)
  let s21 = w_desc(w_unit_hdr(t20, 0), 7) in
  let s21a = w_kunit(w_pexists(w_path_hdr(s21, 21), 28), 46) in
  let s21b = w_wantedby(w_inst_hdr(s21a, 61), 71) in
  let t21 = run_case(s21b, 21, 82, 1) in
  let sv_sc  = rd(t21, 7908) in
  let sv_kc  = rd(t21, 7909) in
  let sv_pkc = rd(t21, 7910) in
  let sv_sp  = rd(t21, 7911) in

  // Invalid cases 22..45
  let t22 = run_case(t21, 22, 0, 0) in
  let t23 = run_case(t22, 23, 4097, 0) in
  let t24 = run_case(wb(w_path_hdr(t23, 0), 1, 1), 24, 7, 0) in
  let t25 = run_case(wb(w_path_hdr(t24, 0), 6, 13), 25, 7, 0) in
  let t26 = run_case(wb(w_path_hdr(t25, 0), 1, 128), 26, 7, 0) in
  // T27: missing [Path]
  let t27 = run_case(w_desc(w_unit_hdr(t26, 0), 7), 27, 21, 0) in
  // T28: unknown section [Foo]\n
  let t28 = run_case(wb(wb(wb(wb(wb(wb(t27,0,91),1,70),2,111),3,111),4,93),5,10), 28, 6, 0) in
  // T29: unclosed section [Path\n
  let t29 = run_case(wb(w_path_hdr(t28, 0), 5, 10), 29, 6, 0) in
  // T30: trailing garbage [Path]x\n
  let t30 = run_case(wb(wb(w_path_hdr(t29, 0), 6, 120), 7, 10), 30, 8, 0) in
  // T31: key before section
  let t31 = run_case(w_pexists(t30, 0), 31, 18, 0) in
  // T32: unknown key in [Path]
  let s32 = wb(wb(wb(wb(wb(wb(wb(wb(w_path_hdr(t31, 0),7,70),8,111),9,111),10,61),11,98),12,97),13,114),14,10) in
  let t32 = run_case(s32, 32, 15, 0) in
  // T33: wrong section key Description in [Path]
  let t33 = run_case(w_desc(w_path_hdr(t32, 0), 7), 33, 21, 0) in
  // T34: wrong section key WantedBy in [Unit]
  let t34 = run_case(w_wantedby(w_unit_hdr(t33, 0), 7), 34, 18, 0) in
  // T35: missing = ("PathExists\n")
  let t35 = run_case(wb(w_pexists(w_path_hdr(t34, 0), 7), 17, 10), 35, 18, 0) in
  // T36: empty value ("PathExists=\n")
  let t36 = run_case(wb(w_pexists(w_path_hdr(t35, 0), 7), 18, 10), 36, 19, 0) in
  // T37..T41: relative paths
  let t37 = run_case(wb(w_pexists(w_path_hdr(t36, 0), 7), 18, 97), 37, 25, 0) in
  let t38 = run_case(wb(w_pglob(w_path_hdr(t37, 0), 7), 22, 97), 38, 25, 0) in
  let t39 = run_case(wb(w_pchanged(w_path_hdr(t38, 0), 7), 19, 97), 39, 22, 0) in
  let t40 = run_case(wb(w_pmodified(w_path_hdr(t39, 0), 7), 20, 97), 40, 23, 0) in
  let t41 = run_case(wb(w_dirne(w_path_hdr(t40, 0), 7), 25, 97), 41, 28, 0) in
  // T42: invalid MakeDirectory=maybe
  let s42 = wb(wb(wb(wb(wb(wb(w_mkdir_pfx(w_path_hdr(t41, 0), 7), 21, 109), 22, 97), 23, 121), 24, 98), 25, 101), 26, 10) in
  let t42 = run_case(s42, 42, 27, 0) in
  // T43: invalid DirectoryMode=0789
  let s43 = wb(wb(wb(wb(wb(w_dirm_pfx(w_path_hdr(t42, 0), 7), 21, 48), 22, 55), 23, 56), 24, 57), 25, 10) in
  let t43 = run_case(s43, 43, 26, 0) in
  // T44: invalid DirectoryMode=75 (too short)
  let s44 = wb(wb(wb(w_dirm_pfx(w_path_hdr(t43, 0), 7), 21, 55), 22, 53), 23, 10) in
  let t44 = run_case(s44, 44, 24, 0) in
  // T45: invalid DirectoryMode=07555 (too long)
  let s45 = wb(wb(wb(wb(wb(wb(w_dirm_pfx(w_path_hdr(t44, 0), 7), 21, 48), 22, 55), 23, 53), 24, 53), 25, 53), 26, 10) in
  let t45 = run_case(s45, 45, 27, 0) in

  let total = 46 in
  let passed = sum46(t45) in
  let failed = total - passed in
  let r0 = wr(t45, 7936, 1396985940) in
  let r1 = wr(r0, 7937, passed) in
  let r2 = wr(r1, 7938, total) in
  let r3 = wr(r2, 7939, failed) in
  let r4 = wr(r3, 7940, sv_sc) in
  let r5 = wr(r4, 7941, sv_kc) in
  let r6 = wr(r5, 7942, sv_pkc) in
  wr(r6, 7943, sv_sp);

fn main(s:ints) -> ints = run_tests(s);
