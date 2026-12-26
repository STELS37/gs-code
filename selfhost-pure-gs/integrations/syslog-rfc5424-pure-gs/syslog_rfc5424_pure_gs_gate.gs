// Pure-GS zero-libc RFC 5424 / RFC 6587 Syslog Parser & Security Verifier
// Strict linear s:ints, pure read-only scanners, no recursion, no libc, deterministic ELF64.

fn sl_magic() -> int = 1398355252; // "SY54"

fn sl_set_err(s:ints, err:int) -> ints = ints_set(s, 4002, err);
fn sl_set_val(s:ints, val:int) -> ints = ints_set(s, 4003, val);
fn sl_set_ev(s:ints, err:int, val:int) -> ints = sl_set_val(sl_set_err(s, err), val);

fn sl_finish(s:ints, ok:int, err:int, val:int, pass_n:int, tot_n:int) -> ints =
  let s0 = ints_set(s, 0, sl_magic()) in
  let s1 = ints_set(s0, 1, ok) in
  let s2 = ints_set(s1, 2, err) in
  let s3 = ints_set(s2, 3, val) in
  let s4 = ints_set(s3, 4, pass_n) in
  ints_set(s4, 5, tot_n);

fn sl_finish_err(s:ints) -> ints =
  let err = ints_get(s, 4002, 99) in
  sl_finish(s, err == 0 ? 1 : 0, err, ints_get(s, 4003, 0), 0, 0);

// Character predicates
fn sl_is_ctrl(b:int) -> int = (b < 32 || b == 127) ? 1 : 0;
fn sl_is_digit(b:int) -> int = (b >= 48 && b <= 57) ? 1 : 0;
fn sl_is_print_usascii(b:int) -> int = (b >= 33 && b <= 126) ? 1 : 0;
// SD-NAME: PRINTUSASCII excluding '=', ']', '"', SP (32)
fn sl_is_sd_name_ch(b:int) -> int =
  (b >= 33 && b <= 126 && b != 61 && b != 93 && b != 34) ? 1 : 0;

// --- Pure read-only control-char scanner (up to 512 bytes) ---
fn sl_ctrl_1(s:ints, off:int, p:int, len:int) -> int =
  p >= len ? 0 : sl_is_ctrl(ints_get(s, off + p, 0));
fn sl_ctrl_4(s:ints, off:int, p:int, len:int) -> int =
  (sl_ctrl_1(s, off, p, len) + sl_ctrl_1(s, off, p + 1, len) +
   sl_ctrl_1(s, off, p + 2, len) + sl_ctrl_1(s, off, p + 3, len)) > 0 ? 1 : 0;
fn sl_ctrl_16(s:ints, off:int, p:int, len:int) -> int =
  (sl_ctrl_4(s, off, p, len) + sl_ctrl_4(s, off, p + 4, len) +
   sl_ctrl_4(s, off, p + 8, len) + sl_ctrl_4(s, off, p + 12, len)) > 0 ? 1 : 0;
fn sl_ctrl_64(s:ints, off:int, p:int, len:int) -> int =
  (sl_ctrl_16(s, off, p, len) + sl_ctrl_16(s, off, p + 16, len) +
   sl_ctrl_16(s, off, p + 32, len) + sl_ctrl_16(s, off, p + 48, len)) > 0 ? 1 : 0;
fn sl_ctrl_256(s:ints, off:int, p:int, len:int) -> int =
  (sl_ctrl_64(s, off, p, len) + sl_ctrl_64(s, off, p + 64, len) +
   sl_ctrl_64(s, off, p + 128, len) + sl_ctrl_64(s, off, p + 192, len)) > 0 ? 1 : 0;
fn sl_has_ctrl(s:ints, off:int, len:int) -> int =
  (sl_ctrl_256(s, off, 0, len) + sl_ctrl_256(s, off, 256, len)) > 0 ? 1 : 0;

// --- Pure read-only token/digit scanners ---
fn sl_dig_1(s:ints, off:int, p:int, len:int) -> int =
  p >= len ? p : (sl_is_digit(ints_get(s, off + p, 0)) == 1 ? p + 1 : p);
fn sl_dig_4(s:ints, off:int, p:int, len:int) -> int =
  sl_dig_1(s, off, sl_dig_1(s, off, sl_dig_1(s, off, sl_dig_1(s, off, p, len), len), len), len);
fn sl_dig_end(s:ints, off:int, p:int, len:int) -> int =
  sl_dig_4(s, off, sl_dig_4(s, off, p, len), len);

fn sl_acc_1(acc:int, s:ints, off:int, p:int, ep:int) -> int =
  (p >= ep || acc < 0) ? acc :
  let d = ints_get(s, off + p, 0) - 48 in
  acc > 100000000 ? -2 : acc * 10 + d;
fn sl_acc_4(acc:int, s:ints, off:int, p:int, ep:int) -> int =
  sl_acc_1(sl_acc_1(sl_acc_1(sl_acc_1(acc, s, off, p, ep), s, off, p + 1, ep), s, off, p + 2, ep), s, off, p + 3, ep);
fn sl_uint_val(s:ints, off:int, sp:int, ep:int) -> int =
  sp >= ep ? -1 : sl_acc_4(sl_acc_4(0, s, off, sp, ep), s, off, sp + 4, ep);

// Scan non-space printable ASCII token (up to 320 bytes; returns end index)
fn sl_tok_1(s:ints, off:int, p:int, len:int) -> int =
  p >= len ? p : (ints_get(s, off + p, 0) == 32 ? p : p + 1);
fn sl_tok_4(s:ints, off:int, p:int, len:int) -> int =
  sl_tok_1(s, off, sl_tok_1(s, off, sl_tok_1(s, off, sl_tok_1(s, off, p, len), len), len), len);
fn sl_tok_16(s:ints, off:int, p:int, len:int) -> int =
  sl_tok_4(s, off, sl_tok_4(s, off, sl_tok_4(s, off, sl_tok_4(s, off, p, len), len), len), len);
fn sl_tok_64(s:ints, off:int, p:int, len:int) -> int =
  sl_tok_16(s, off, sl_tok_16(s, off, sl_tok_16(s, off, sl_tok_16(s, off, p, len), len), len), len);
fn sl_tok_end(s:ints, off:int, p:int, len:int) -> int =
  sl_tok_64(s, off, sl_tok_64(s, off, sl_tok_64(s, off, sl_tok_64(s, off, sl_tok_64(s, off, p, len), len), len), len), len);

// Validate all bytes in [sp, ep) are PRINTUSASCII (33..126)
fn sl_pa_1(s:ints, off:int, p:int, ep:int) -> int =
  p >= ep ? 0 : (sl_is_print_usascii(ints_get(s, off + p, 0)) == 0 ? 1 : 0);
fn sl_pa_4(s:ints, off:int, p:int, ep:int) -> int =
  (sl_pa_1(s, off, p, ep) + sl_pa_1(s, off, p + 1, ep) + sl_pa_1(s, off, p + 2, ep) + sl_pa_1(s, off, p + 3, ep)) > 0 ? 1 : 0;
fn sl_pa_16(s:ints, off:int, p:int, ep:int) -> int =
  (sl_pa_4(s, off, p, ep) + sl_pa_4(s, off, p + 4, ep) + sl_pa_4(s, off, p + 8, ep) + sl_pa_4(s, off, p + 12, ep)) > 0 ? 1 : 0;
fn sl_pa_64(s:ints, off:int, p:int, ep:int) -> int =
  (sl_pa_16(s, off, p, ep) + sl_pa_16(s, off, p + 16, ep) + sl_pa_16(s, off, p + 32, ep) + sl_pa_16(s, off, p + 48, ep)) > 0 ? 1 : 0;
fn sl_pa_bad(s:ints, off:int, sp:int, ep:int) -> int =
  (sl_pa_64(s, off, sp, ep) + sl_pa_64(s, off, sp + 64, ep) +
   sl_pa_64(s, off, sp + 128, ep) + sl_pa_64(s, off, sp + 192, ep)) > 0 ? 1 : 0;

// Validate SD-NAME slice (1..32 chars, PRINTUSASCII except '=', ']', '"', SP)
fn sl_sdn_1(s:ints, off:int, p:int, ep:int) -> int =
  p >= ep ? p : (sl_is_sd_name_ch(ints_get(s, off + p, 0)) == 1 ? p + 1 : p);
fn sl_sdn_4(s:ints, off:int, p:int, ep:int) -> int =
  sl_sdn_1(s, off, sl_sdn_1(s, off, sl_sdn_1(s, off, sl_sdn_1(s, off, p, ep), ep), ep), ep);
fn sl_sdn_end(s:ints, off:int, p:int, ep:int) -> int =
  sl_sdn_4(s, off, sl_sdn_4(s, off, sl_sdn_4(s, off, sl_sdn_4(s, off,
    sl_sdn_4(s, off, sl_sdn_4(s, off, sl_sdn_4(s, off, sl_sdn_4(s, off, p, ep), ep), ep), ep),
    ep), ep), ep), ep);

// Pure byte-slice equality (up to 32 bytes for SD-NAME)
fn sl_eq_1(s:ints, off:int, a:int, b:int, i:int, ln:int) -> int =
  i >= ln ? 0 : (ints_get(s, off + a + i, 0) != ints_get(s, off + b + i, 0) ? 1 : 0);
fn sl_eq_4(s:ints, off:int, a:int, b:int, i:int, ln:int) -> int =
  (sl_eq_1(s, off, a, b, i, ln) + sl_eq_1(s, off, a, b, i + 1, ln) +
   sl_eq_1(s, off, a, b, i + 2, ln) + sl_eq_1(s, off, a, b, i + 3, ln)) > 0 ? 1 : 0;
fn sl_eq_16(s:ints, off:int, a:int, b:int, i:int, ln:int) -> int =
  (sl_eq_4(s, off, a, b, i, ln) + sl_eq_4(s, off, a, b, i + 4, ln) +
   sl_eq_4(s, off, a, b, i + 8, ln) + sl_eq_4(s, off, a, b, i + 12, ln)) > 0 ? 1 : 0;
fn sl_slice_eq(s:ints, off:int, a_s:int, a_l:int, b_s:int, b_l:int) -> int =
  a_l != b_l ? 0 : ((sl_eq_16(s, off, a_s, b_s, 0, a_l) + sl_eq_16(s, off, a_s, b_s, 16, a_l)) == 0 ? 1 : 0);

// --- Duplicate checks for SD-ID (<=8, slots 3020/3030) and SD-PARAM (<=16, slots 3040/3060) ---
fn sl_dup_id_1(s:ints, off:int, i:int, cnt:int, ns:int, nl:int) -> int =
  i >= cnt ? 0 : sl_slice_eq(s, off, ints_get(s, 3020 + i, 0), ints_get(s, 3030 + i, 0), ns, nl);
fn sl_has_dup_id(s:ints, off:int, cnt:int, ns:int, nl:int) -> int =
  (sl_dup_id_1(s, off, 0, cnt, ns, nl) + sl_dup_id_1(s, off, 1, cnt, ns, nl) +
   sl_dup_id_1(s, off, 2, cnt, ns, nl) + sl_dup_id_1(s, off, 3, cnt, ns, nl) +
   sl_dup_id_1(s, off, 4, cnt, ns, nl) + sl_dup_id_1(s, off, 5, cnt, ns, nl) +
   sl_dup_id_1(s, off, 6, cnt, ns, nl) + sl_dup_id_1(s, off, 7, cnt, ns, nl)) > 0 ? 1 : 0;

fn sl_dup_pm_1(s:ints, off:int, i:int, cnt:int, ns:int, nl:int) -> int =
  i >= cnt ? 0 : sl_slice_eq(s, off, ints_get(s, 3040 + i, 0), ints_get(s, 3060 + i, 0), ns, nl);
fn sl_has_dup_pm(s:ints, off:int, cnt:int, ns:int, nl:int) -> int =
  (sl_dup_pm_1(s, off, 0, cnt, ns, nl) + sl_dup_pm_1(s, off, 1, cnt, ns, nl) +
   sl_dup_pm_1(s, off, 2, cnt, ns, nl) + sl_dup_pm_1(s, off, 3, cnt, ns, nl) +
   sl_dup_pm_1(s, off, 4, cnt, ns, nl) + sl_dup_pm_1(s, off, 5, cnt, ns, nl) +
   sl_dup_pm_1(s, off, 6, cnt, ns, nl) + sl_dup_pm_1(s, off, 7, cnt, ns, nl) +
   sl_dup_pm_1(s, off, 8, cnt, ns, nl) + sl_dup_pm_1(s, off, 9, cnt, ns, nl) +
   sl_dup_pm_1(s, off, 10, cnt, ns, nl) + sl_dup_pm_1(s, off, 11, cnt, ns, nl) +
   sl_dup_pm_1(s, off, 12, cnt, ns, nl) + sl_dup_pm_1(s, off, 13, cnt, ns, nl) +
   sl_dup_pm_1(s, off, 14, cnt, ns, nl) + sl_dup_pm_1(s, off, 15, cnt, ns, nl)) > 0 ? 1 : 0;

// --- PRI parser: <0..191>, no leading zeros except <0>. Returns -1 err13, -2 err14, else prival ---
fn sl_parse_pri(s:ints, off:int, sp:int, len:int) -> int =
  (sp >= len || ints_get(s, off + sp, 0) != 60) ? -1 :
  let dp = sp + 1 in
  let de = sl_dig_end(s, off, dp, len) in
  let dl = de - dp in
  (dl <= 0 || dl > 3) ? -2 :
  (de >= len || ints_get(s, off + de, 0) != 62) ? -1 :
  (dl > 1 && ints_get(s, off + dp, 0) == 48) ? -2 :
  let pv = sl_uint_val(s, off, dp, de) in
  (pv < 0 || pv > 191) ? -2 : pv;

fn sl_pri_end(s:ints, off:int, sp:int, len:int) -> int =
  sl_dig_end(s, off, sp + 1, len) + 1;

// --- RFC 3339 TIMESTAMP validator (NIL '-' or YYYY-MM-DDTHH:MM:SS(.frac)?(Z|±HH:MM)) ---
fn sl_d2(s:ints, off:int, p:int) -> int =
  (sl_is_digit(ints_get(s, off + p, 0)) == 1 && sl_is_digit(ints_get(s, off + p + 1, 0)) == 1) ?
    (ints_get(s, off + p, 0) - 48) * 10 + (ints_get(s, off + p + 1, 0) - 48) : -1;

fn sl_d4_ok(s:ints, off:int, p:int) -> int =
  (sl_d2(s, off, p) >= 0 && sl_d2(s, off, p + 2) >= 0) ? 1 : 0;

fn sl_tz_ok(s:ints, off:int, p:int, ep:int) -> int =
  let rem = ep - p in
  rem == 1 ? (ints_get(s, off + p, 0) == 90 ? 1 : 0) :
  rem == 6 ? (
    let sgn = ints_get(s, off + p, 0) in
    let th = sl_d2(s, off, p + 1) in
    let tm = sl_d2(s, off, p + 4) in
    ((sgn == 43 || sgn == 45) && ints_get(s, off + p + 3, 0) == 58 && th >= 0 && th <= 23 && tm >= 0 && tm <= 59) ? 1 : 0
  ) : 0;

fn sl_check_ts(s:ints, off:int, sp:int, ep:int) -> int =
  let ln = ep - sp in
  (ln == 1 && ints_get(s, off + sp, 0) == 45) ? 1 :
  ln < 20 ? 0 :
  (sl_d4_ok(s, off, sp) == 0 || ints_get(s, off + sp + 4, 0) != 45 ||
   ints_get(s, off + sp + 7, 0) != 45 || ints_get(s, off + sp + 10, 0) != 84 ||
   ints_get(s, off + sp + 13, 0) != 58 || ints_get(s, off + sp + 16, 0) != 58) ? 0 :
  let mo = sl_d2(s, off, sp + 5) in
  let dy = sl_d2(s, off, sp + 8) in
  let hh = sl_d2(s, off, sp + 11) in
  let mm = sl_d2(s, off, sp + 14) in
  let ss = sl_d2(s, off, sp + 17) in
  (mo < 1 || mo > 12 || dy < 1 || dy > 31 || hh < 0 || hh > 23 || mm < 0 || mm > 59 || ss < 0 || ss > 60) ? 0 :
  let p_after = sp + 19 in
  ints_get(s, off + p_after, 0) == 46 ? (
    let fe = sl_dig_end(s, off, p_after + 1, ep) in
    (fe <= p_after + 1) ? 0 : (sl_tz_ok(s, off, fe, ep) == 1 ? 2 : 0)
  ) : (sl_tz_ok(s, off, p_after, ep) == 1 ? 2 : 0);

// --- Header token field validator (1..max_len, PRINTUSASCII) ---
fn sl_hdr_field_ok(s:ints, off:int, sp:int, ep:int, max_len:int) -> int =
  let ln = ep - sp in
  (ln <= 0 || ln > max_len || sl_pa_bad(s, off, sp, ep) == 1) ? 0 : 1;

// --- SD-PARAM value scanner (pure read-only, packed state: p*4 + esc*2 + done) ---
fn sl_val_step(s:ints, off:int, st:int, ep:int) -> int =
  let p = st / 4 in
  let rem = st - p * 4 in
  let esc = rem / 2 in
  let dn = rem - esc * 2 in
  dn == 1 ? st :
  p >= ep ? p * 4 + 3 :
  let ch = ints_get(s, off + p, 0) in
  esc == 1 ? (
    (ch == 34 || ch == 92 || ch == 93) ? (p + 1) * 4 : p * 4 + 3
  ) : (
    ch == 34 ? (p + 1) * 4 + 1 :
    ch == 92 ? (p + 1) * 4 + 2 :
    ch == 93 ? p * 4 + 3 :
    (p + 1) * 4
  );

fn sl_val_4(s:ints, off:int, st:int, ep:int) -> int =
  sl_val_step(s, off, sl_val_step(s, off, sl_val_step(s, off, sl_val_step(s, off, st, ep), ep), ep), ep);
fn sl_val_16(s:ints, off:int, st:int, ep:int) -> int =
  sl_val_4(s, off, sl_val_4(s, off, sl_val_4(s, off, sl_val_4(s, off, st, ep), ep), ep), ep);
fn sl_val_scan(s:ints, off:int, sp:int, ep:int) -> int =
  sl_val_16(s, off, sl_val_16(s, off, sl_val_16(s, off, sl_val_16(s, off, sp * 4, ep), ep), ep), ep);

// --- SD parser (state: 3002=pos, 3010=sd_cnt, 3011=pm_total, 3012=pm_el, 3013=el_done, 3014=sd_done, 4002=err) ---
fn sl_sd_param_commit(s:ints, pm_el:int, pm_tot:int, ns:int, nl:int, p_end:int) -> ints =
  let s1 = ints_set(s, 3040 + pm_el, ns) in
  let s2 = ints_set(s1, 3060 + pm_el, nl) in
  let s3 = ints_set(s2, 3012, pm_el + 1) in
  let s4 = ints_set(s3, 3011, pm_tot + 1) in
  ints_set(s4, 3002, p_end);

fn sl_sd_param_val(s:ints, off:int, ep:int, pm_el:int, pm_tot:int, ns:int, nl:int, vp:int) -> ints =
  (vp >= ep || ints_get(s, off + vp, 0) != 34) ? sl_set_err(s, 24) :
  let res = sl_val_scan(s, off, vp + 1, ep) in
  let p_end = res / 4 in
  let flags = res - p_end * 4 in
  flags != 1 ? sl_set_err(s, 24) :
  sl_sd_param_commit(s, pm_el, pm_tot, ns, nl, p_end);

fn sl_sd_param_body(s:ints, off:int, ep:int, p:int) -> ints =
  let pm_el = ints_get(s, 3012, 0) in
  let pm_tot = ints_get(s, 3011, 0) in
  pm_tot >= 16 ? sl_set_err(s, 28) :
  let ns = p in
  let ne = sl_sdn_end(s, off, ns, ep) in
  let nl = ne - ns in
  (nl <= 0 || nl > 32) ? sl_set_err(s, 23) :
  (ne >= ep || ints_get(s, off + ne, 0) != 61) ? sl_set_err(s, 24) :
  sl_has_dup_pm(s, off, pm_el, ns, nl) == 1 ? sl_set_err(s, 26) :
  sl_sd_param_val(s, off, ep, pm_el, pm_tot, ns, nl, ne + 1);

fn sl_sd_param_close(s:ints, p:int) -> ints =
  let s1 = ints_set(s, 3013, 1) in
  ints_set(s1, 3002, p + 1);

fn sl_sd_param_one(s:ints, off:int, ep:int) -> ints =
  (ints_get(s, 3013, 0) == 1 || ints_get(s, 4002, 0) != 0) ? s :
  let p = ints_get(s, 3002, 0) in
  p >= ep ? sl_set_err(s, 22) :
  let ch = ints_get(s, off + p, 0) in
  ch == 93 ? sl_sd_param_close(s, p) :
  ch == 32 ? sl_sd_param_body(s, off, ep, p + 1) :
  sl_set_err(s, 24);

fn sl_sd_p4(s:ints, off:int, ep:int) -> ints =
  sl_sd_param_one(sl_sd_param_one(sl_sd_param_one(sl_sd_param_one(s, off, ep), off, ep), off, ep), off, ep);
fn sl_sd_p17(s:ints, off:int, ep:int) -> ints =
  sl_sd_param_one(sl_sd_p4(sl_sd_p4(sl_sd_p4(sl_sd_p4(s, off, ep), off, ep), off, ep), off, ep), off, ep);

fn sl_sd_el_run(s:ints, off:int, ep:int, cnt:int, ns:int, nl:int, ne:int) -> ints =
  let s1 = ints_set(s, 3020 + cnt, ns) in
  let s2 = ints_set(s1, 3030 + cnt, nl) in
  let s3 = ints_set(s2, 3010, cnt + 1) in
  let s4 = ints_set(s3, 3012, 0) in
  let s5 = ints_set(s4, 3013, 0) in
  let s6 = ints_set(s5, 3002, ne) in
  let s7 = sl_sd_p17(s6, off, ep) in
  ints_get(s7, 4002, 0) != 0 ? s7 :
  ints_get(s7, 3013, 0) == 0 ? sl_set_err(s7, 28) : s7;

fn sl_sd_el_body(s:ints, off:int, ep:int, p:int) -> ints =
  let cnt = ints_get(s, 3010, 0) in
  cnt >= 8 ? sl_set_err(s, 27) :
  let ns = p + 1 in
  let ne = sl_sdn_end(s, off, ns, ep) in
  let nl = ne - ns in
  (nl <= 0 || nl > 32) ? sl_set_err(s, 23) :
  ne >= ep ? sl_set_err(s, 22) :
  let dl = ints_get(s, off + ne, 0) in
  (dl != 32 && dl != 93) ? sl_set_err(s, 23) :
  sl_has_dup_id(s, off, cnt, ns, nl) == 1 ? sl_set_err(s, 25) :
  sl_sd_el_run(s, off, ep, cnt, ns, nl, ne);

fn sl_sd_el_one(s:ints, off:int, ep:int, allow_sp_end:int) -> ints =
  (ints_get(s, 3014, 0) == 1 || ints_get(s, 4002, 0) != 0) ? s :
  let p = ints_get(s, 3002, 0) in
  p >= ep ? ints_set(s, 3014, 1) :
  let ch = ints_get(s, off + p, 0) in
  ch == 91 ? sl_sd_el_body(s, off, ep, p) :
  (allow_sp_end == 1 && ch == 32) ? ints_set(s, 3014, 1) :
  sl_set_err(s, 22);

fn sl_sd_e4(s:ints, off:int, ep:int, ase:int) -> ints =
  sl_sd_el_one(sl_sd_el_one(sl_sd_el_one(sl_sd_el_one(s, off, ep, ase), off, ep, ase), off, ep, ase), off, ep, ase);
fn sl_sd_e9(s:ints, off:int, ep:int, ase:int) -> ints =
  sl_sd_el_one(sl_sd_e4(sl_sd_e4(s, off, ep, ase), off, ep, ase), off, ep, ase);

fn sl_parse_sd_list(s:ints, off:int, sp:int, ep:int, allow_sp_end:int) -> ints =
  let s0 = ints_set(s, 3002, sp) in
  let s1 = ints_set(s0, 3010, 0) in
  let s2 = ints_set(s1, 3011, 0) in
  let s3 = ints_set(s2, 3014, 0) in
  let s4 = sl_set_err(s3, 0) in
  let s5 = sl_sd_e9(s4, off, ep, allow_sp_end) in
  ints_get(s5, 4002, 0) != 0 ? s5 :
  sl_set_ev(s5, 0, ints_get(s5, 3010, 0));

fn sl_parse_sd(s:ints, off:int, sp:int, ep:int, allow_sp_end:int) -> ints =
  sp >= ep ? sl_set_err(s, 22) :
  let ch = ints_get(s, off + sp, 0) in
  ch == 45 ? (
    (sp + 1 >= ep || (allow_sp_end == 1 && ints_get(s, off + sp + 1, 0) == 32)) ?
      ints_set(sl_set_ev(s, 0, 0), 3002, sp + 1) : sl_set_err(s, 22)
  ) : (
    ch != 91 ? sl_set_err(s, 22) :
    sl_parse_sd_list(s, off, sp, ep, allow_sp_end)
  );

// --- Full RFC 5424 + optional RFC 6587 framing validator ---
fn sl_verify_5424_body(s:ints, off:int, sp:int, len:int) -> ints =
  let pv = sl_parse_pri(s, off, sp, len) in
  pv == -1 ? sl_set_err(s, 13) :
  pv == -2 ? sl_set_err(s, 14) :
  let p_ver = sl_pri_end(s, off, sp, len) in
  (p_ver >= len || ints_get(s, off + p_ver, 0) != 49) ? sl_set_err(s, 15) :
  (p_ver + 1 >= len || ints_get(s, off + p_ver + 1, 0) != 32) ? sl_set_err(s, 15) :
  let p_ts = p_ver + 2 in
  let e_ts = sl_tok_end(s, off, p_ts, len) in
  sl_check_ts(s, off, p_ts, e_ts) == 0 ? sl_set_err(s, 17) :
  (e_ts >= len || ints_get(s, off + e_ts, 0) != 32) ? sl_set_err(s, 16) :
  let p_hn = e_ts + 1 in
  let e_hn = sl_tok_end(s, off, p_hn, len) in
  sl_hdr_field_ok(s, off, p_hn, e_hn, 255) == 0 ? sl_set_err(s, 18) :
  (e_hn >= len || ints_get(s, off + e_hn, 0) != 32) ? sl_set_err(s, 16) :
  let p_app = e_hn + 1 in
  let e_app = sl_tok_end(s, off, p_app, len) in
  sl_hdr_field_ok(s, off, p_app, e_app, 48) == 0 ? sl_set_err(s, 19) :
  (e_app >= len || ints_get(s, off + e_app, 0) != 32) ? sl_set_err(s, 16) :
  let p_pid = e_app + 1 in
  let e_pid = sl_tok_end(s, off, p_pid, len) in
  sl_hdr_field_ok(s, off, p_pid, e_pid, 128) == 0 ? sl_set_err(s, 20) :
  (e_pid >= len || ints_get(s, off + e_pid, 0) != 32) ? sl_set_err(s, 16) :
  let p_mid = e_pid + 1 in
  let e_mid = sl_tok_end(s, off, p_mid, len) in
  sl_hdr_field_ok(s, off, p_mid, e_mid, 32) == 0 ? sl_set_err(s, 21) :
  (e_mid >= len || ints_get(s, off + e_mid, 0) != 32) ? sl_set_err(s, 16) :
  sl_parse_sd(s, off, e_mid + 1, len, 1);

fn sl_verify_framed(s:ints, off:int, len:int, req_frame:int) -> ints =
  (len <= 0 || len > 512) ? sl_set_err(s, 10) :
  sl_has_ctrl(s, off, len) == 1 ? sl_set_err(s, 11) :
  let b0 = ints_get(s, off, 0) in
  sl_is_digit(b0) == 1 ? (
    let de = sl_dig_end(s, off, 0, len) in
    let dl = de in
    (dl > 1 && b0 == 48) ? sl_set_err(s, 12) :
    (de >= len || ints_get(s, off + de, 0) != 32) ? sl_set_err(s, 12) :
    let mlen = sl_uint_val(s, off, 0, de) in
    let rem = len - (de + 1) in
    (mlen <= 0 || mlen != rem) ? sl_set_err(s, 12) :
    sl_verify_5424_body(s, off, de + 1, len)
  ) : (
    req_frame == 1 ? sl_set_err(s, 12) :
    sl_verify_5424_body(s, off, 0, len)
  );

// --- Standalone ops 2/3/4 ---
fn sl_verify_pri_op(s:ints, off:int, len:int) -> ints =
  (len <= 0 || len > 512) ? sl_set_err(s, 10) :
  sl_has_ctrl(s, off, len) == 1 ? sl_set_err(s, 11) :
  let pv = sl_parse_pri(s, off, 0, len) in
  pv == -1 ? sl_set_err(s, 13) :
  pv == -2 ? sl_set_err(s, 14) :
  sl_pri_end(s, off, 0, len) != len ? sl_set_err(s, 13) :
  sl_set_ev(s, 0, pv);

fn sl_verify_ts_op(s:ints, off:int, len:int) -> ints =
  (len <= 0 || len > 512) ? sl_set_err(s, 10) :
  sl_has_ctrl(s, off, len) == 1 ? sl_set_err(s, 11) :
  let r = sl_check_ts(s, off, 0, len) in
  r == 0 ? sl_set_err(s, 17) : sl_set_ev(s, 0, r);

fn sl_verify_sd_op(s:ints, off:int, len:int) -> ints =
  (len <= 0 || len > 512) ? sl_set_err(s, 10) :
  sl_has_ctrl(s, off, len) == 1 ? sl_set_err(s, 11) :
  sl_parse_sd(s, off, 0, len, 0);

// --- Selftest helpers ---
fn st_inc_pass(s:ints) -> ints = ints_set(s, 4000, ints_get(s, 4000, 0) + 1);
fn st_inc_tot(s:ints) -> ints = ints_set(s, 4001, ints_get(s, 4001, 0) + 1);
fn st_chk(s:ints, exp_err:int) -> ints =
  let g = ints_get(s, 4002, 99) in
  st_inc_tot(g == exp_err ? st_inc_pass(s) : s);
fn st_chk_ok_val(s:ints, exp_val:int) -> ints =
  let g = ints_get(s, 4002, 99) in
  let v = ints_get(s, 4003, -999) in
  st_inc_tot((g == 0 && v == exp_val) ? st_inc_pass(s) : s);

fn w(s:ints, o:int, v:int) -> ints = ints_set(s, o, v);

fn w_rep_4(s:ints, o:int, v:int) -> ints = w(w(w(w(s, o, v), o+1, v), o+2, v), o+3, v);
fn w_rep_16(s:ints, o:int, v:int) -> ints = w_rep_4(w_rep_4(w_rep_4(w_rep_4(s, o, v), o+4, v), o+8, v), o+12, v);
fn w_rep_64(s:ints, o:int, v:int) -> ints = w_rep_16(w_rep_16(w_rep_16(w_rep_16(s, o, v), o+16, v), o+32, v), o+48, v);
fn w_rep_256(s:ints, o:int, v:int) -> ints = w_rep_64(w_rep_64(w_rep_64(w_rep_64(s, o, v), o+64, v), o+128, v), o+192, v);

fn wr_min_msg(s:ints, o:int) -> ints =
  let a = w(w(w(w(w(w(s, o, 60), o+1, 49), o+2, 51), o+3, 62), o+4, 49), o+5, 32) in
  let b = w(w(w(w(w(w(a, o+6, 45), o+7, 32), o+8, 45), o+9, 32), o+10, 45), o+11, 32) in
  w(w(w(w(w(b, o+12, 45), o+13, 32), o+14, 45), o+15, 32), o+16, 45);

fn wr_ts_z(s:ints, o:int) -> ints =
  let a = w(w(w(w(w(s, o, 50), o+1, 48), o+2, 50), o+3, 54), o+4, 45) in
  let b = w(w(w(w(w(a, o+5, 49), o+6, 50), o+7, 45), o+8, 50), o+9, 54) in
  let c = w(w(w(w(w(b, o+10, 84), o+11, 48), o+12, 48), o+13, 58), o+14, 50) in
  w(w(w(w(w(c, o+15, 56), o+16, 58), o+17, 48), o+18, 48), o+19, 90);

fn wr_sd_a(s:ints, o:int) -> ints = w(w(w(s, o, 91), o+1, 97), o+2, 93);
fn wr_sd_akv(s:ints, o:int) -> ints =
  w(w(w(w(w(w(w(w(w(s, o, 91), o+1, 97), o+2, 32), o+3, 107), o+4, 61), o+5, 34), o+6, 118), o+7, 34), o+8, 93);

fn st_pri(s:ints) -> ints =
  let s1 = st_chk_ok_val(sl_verify_pri_op(w(w(w(s, 2064, 60), 2065, 48), 2066, 62), 2064, 3), 0) in
  let s2 = st_chk_ok_val(sl_verify_pri_op(w(w(w(w(s1, 2064, 60), 2065, 49), 2066, 51), 2067, 62), 2064, 4), 13) in
  let s3 = st_chk_ok_val(sl_verify_pri_op(w(w(w(w(w(s2, 2064, 60), 2065, 49), 2066, 54), 2067, 53), 2068, 62), 2064, 5), 165) in
  let s4 = st_chk_ok_val(sl_verify_pri_op(w(w(w(w(w(s3, 2064, 60), 2065, 49), 2066, 57), 2067, 49), 2068, 62), 2064, 5), 191) in
  let s5 = st_chk(sl_verify_pri_op(w(w(w(w(w(s4, 2064, 60), 2065, 49), 2066, 57), 2067, 50), 2068, 62), 2064, 5), 14) in
  let s6 = st_chk(sl_verify_pri_op(w(w(w(w(s5, 2064, 60), 2065, 48), 2066, 49), 2067, 62), 2064, 4), 14) in
  let s7 = st_chk(sl_verify_pri_op(w(w(w(w(s6, 2064, 60), 2065, 48), 2066, 48), 2067, 62), 2064, 4), 14) in
  let s8 = st_chk(sl_verify_pri_op(w(w(s7, 2064, 60), 2065, 62), 2064, 2), 14) in
  st_chk(sl_verify_pri_op(w(w(w(s8, 2064, 60), 2065, 49), 2066, 51), 2064, 3), 13);

fn st_framing(s:ints) -> ints =
  let s10 = st_chk_ok_val(sl_verify_framed(wr_min_msg(s, 2064), 2064, 17, 0), 0) in
  let s11 = st_chk_ok_val(sl_verify_framed(wr_min_msg(w(w(w(s10, 2064, 49), 2065, 55), 2066, 32), 2067), 2064, 20, 1), 0) in
  let s12 = st_chk(sl_verify_framed(wr_min_msg(w(w(w(s11, 2064, 49), 2065, 56), 2066, 32), 2067), 2064, 20, 1), 12) in
  let s13 = st_chk(sl_verify_framed(wr_min_msg(w(w(w(w(s12, 2064, 48), 2065, 49), 2066, 55), 2067, 32), 2068), 2064, 21, 1), 12) in
  let s14 = st_chk(sl_verify_framed(wr_min_msg(s13, 2064), 2064, 17, 1), 12) in
  let s15 = st_chk(sl_verify_framed(w(wr_min_msg(s14, 2064), 2068, 50), 2064, 17, 0), 15) in
  let s16 = st_chk(sl_verify_framed(w(wr_min_msg(s15, 2064), 2068, 48), 2064, 17, 0), 15) in
  let s17 = st_chk(sl_verify_framed(w(w(wr_min_msg(s16, 2064), 2081, 13), 2082, 10), 2064, 19, 0), 11) in
  let s18 = st_chk(sl_verify_framed(w(wr_min_msg(s17, 2064), 2081, 0), 2064, 18, 0), 11) in
  st_chk(sl_verify_framed(s18, 2064, 0, 0), 10);

fn st_ts(s:ints) -> ints =
  let s20 = st_chk_ok_val(sl_verify_ts_op(w(s, 2064, 45), 2064, 1), 1) in
  let s21 = st_chk_ok_val(sl_verify_ts_op(wr_ts_z(s20, 2064), 2064, 20), 2) in
  let f22 = w(w(w(w(w(w(w(w(w(w(wr_ts_z(s21, 2064), 2083, 46), 2084, 49), 2085, 50), 2086, 51), 2087, 43), 2088, 48), 2089, 51), 2090, 58), 2091, 48), 2092, 48) in
  let s22 = st_chk_ok_val(sl_verify_ts_op(f22, 2064, 29), 2) in
  let s23 = st_chk(sl_verify_ts_op(w(w(wr_ts_z(s22, 2064), 2069, 49), 2070, 51), 2064, 20), 17) in
  let s24 = st_chk(sl_verify_ts_op(w(w(wr_ts_z(s23, 2064), 2075, 50), 2076, 52), 2064, 20), 17) in
  let t25 = w(w(w(w(w(w(wr_ts_z(s24, 2064), 2083, 43), 2084, 50), 2085, 53), 2086, 58), 2087, 48), 2088, 48) in
  let s25 = st_chk(sl_verify_ts_op(t25, 2064, 25), 17) in
  st_chk(sl_verify_ts_op(w(wr_ts_z(s25, 2064), 2074, 88), 2064, 20), 17);

fn st_hdr_caps(s:ints) -> ints =
  let h0 = w(w(w(w(w(w(w(w(s, 2064, 60), 2065, 49), 2066, 51), 2067, 62), 2068, 49), 2069, 32), 2070, 45), 2071, 32) in
  let h1 = w(w_rep_256(h0, 2072, 97), 2328, 32) in
  let s27 = st_chk(sl_verify_framed(h1, 2064, 265, 0), 18) in
  let a0 = w(w(w(w(w(w(w(w(w(w(s27, 2064, 60), 2065, 49), 2066, 51), 2067, 62), 2068, 49), 2069, 32), 2070, 45), 2071, 32), 2072, 45), 2073, 32) in
  let a1 = w(w(w_rep_4(w_rep_4(w_rep_4(w_rep_16(w_rep_16(a0, 2074, 97), 2090, 97), 2106, 97), 2110, 97), 2114, 97), 2122, 97), 2123, 32) in
  let a2 = w_rep_4(w_rep_4(a1, 2114, 97), 2118, 97) in
  let s28 = st_chk(sl_verify_framed(a2, 2064, 60, 0), 19) in
  let p0 = w(w(w(w(w(w(w(w(w(w(w(w(s28, 2064, 60), 2065, 49), 2066, 51), 2067, 62), 2068, 49), 2069, 32), 2070, 45), 2071, 32), 2072, 45), 2073, 32), 2074, 45), 2075, 32) in
  let p1 = w(w(w_rep_64(w_rep_64(p0, 2076, 112), 2140, 112), 2204, 112), 2205, 32) in
  let s29 = st_chk(sl_verify_framed(p1, 2064, 142, 0), 20) in
  let m0 = w(w(w(w(w(w(w(w(w(w(w(w(w(w(s29, 2064, 60), 2065, 49), 2066, 51), 2067, 62), 2068, 49), 2069, 32), 2070, 45), 2071, 32), 2072, 45), 2073, 32), 2074, 45), 2075, 32), 2076, 45), 2077, 32) in
  let m1 = w(w(w_rep_16(w_rep_16(m0, 2078, 109), 2094, 109), 2110, 109), 2111, 32) in
  st_chk(sl_verify_framed(m1, 2064, 48, 0), 21);

fn st_sd(s:ints) -> ints =
  let s31 = st_chk_ok_val(sl_verify_sd_op(w(s, 2064, 45), 2064, 1), 0) in
  let s32 = st_chk_ok_val(sl_verify_sd_op(wr_sd_akv(s31, 2064), 2064, 9), 1) in
  let e0 = w(w(w(w(w(w(s32, 2064, 91), 2065, 97), 2066, 32), 2067, 107), 2068, 61), 2069, 34) in
  let e1 = w(w(w(w(w(w(e0, 2070, 120), 2071, 92), 2072, 34), 2073, 121), 2074, 92), 2075, 92) in
  let e2 = w(w(w(w(w(w(w(e1, 2076, 122), 2077, 92), 2078, 93), 2079, 119), 2080, 34), 2081, 93), 2082, 0) in
  let s33 = st_chk_ok_val(sl_verify_sd_op(e2, 2064, 18), 1) in
  let s34 = st_chk(sl_verify_sd_op(w(w(s33, 2064, 91), 2065, 97), 2064, 2), 22) in
  let s35 = st_chk(sl_verify_sd_op(w(w(w(w(w(s34, 2064, 91), 2065, 97), 2066, 61), 2067, 98), 2068, 93), 2064, 5), 23) in
  let s36 = st_chk(sl_verify_sd_op(w(w(w(w(w(s35, 2064, 91), 2065, 97), 2066, 34), 2067, 98), 2068, 93), 2064, 5), 23) in
  let s37 = st_chk(sl_verify_sd_op(w(wr_sd_akv(s36, 2064), 2070, 93), 2064, 9), 24) in
  let s38 = st_chk(sl_verify_sd_op(w(w(wr_sd_akv(s37, 2064), 2070, 92), 2071, 93), 2064, 8), 24) in
  let s39 = st_chk(sl_verify_sd_op(wr_sd_a(wr_sd_a(s38, 2064), 2067), 2064, 6), 25) in
  let d0 = w(w(w(w(w(w(w(w(s39, 2064, 91), 2065, 97), 2066, 32), 2067, 107), 2068, 61), 2069, 34), 2070, 49), 2071, 34) in
  let d1 = w(w(w(w(w(w(w(d0, 2072, 32), 2073, 107), 2074, 61), 2075, 34), 2076, 50), 2077, 34), 2078, 93) in
  let s40 = st_chk(sl_verify_sd_op(d1, 2064, 15), 26) in
  let s41 = st_chk(sl_verify_sd_op(w(wr_sd_akv(s40, 2064), 2070, 127), 2064, 9), 11) in
  let x0 = w(w(w(s41, 2064, 91), 2065, 49), 2066, 93) in
  let x1 = w(w(w(x0, 2067, 91), 2068, 50), 2069, 93) in
  let x2 = w(w(w(x1, 2070, 91), 2071, 51), 2072, 93) in
  let x3 = w(w(w(x2, 2073, 91), 2074, 52), 2075, 93) in
  let x4 = w(w(w(x3, 2076, 91), 2077, 53), 2078, 93) in
  let x5 = w(w(w(x4, 2079, 91), 2080, 54), 2081, 93) in
  let x6 = w(w(w(x5, 2082, 91), 2083, 55), 2084, 93) in
  let x7 = w(w(w(x6, 2085, 91), 2086, 56), 2087, 93) in
  let x8 = w(w(w(x7, 2088, 91), 2089, 57), 2090, 93) in
  let s42 = st_chk(sl_verify_sd_op(x8, 2064, 27), 27) in
  let f0 = w(w(w(w(w(w(w(w(s42, 2064, 60), 2065, 49), 2066, 51), 2067, 62), 2068, 49), 2069, 32), 2070, 45), 2071, 32) in
  let f1 = w(w(w(w(w(w(w(w(f0, 2072, 104), 2073, 32), 2074, 97), 2075, 32), 2076, 49), 2077, 32), 2078, 109), 2079, 32) in
  let f2 = w(w(w(w(w(w(wr_sd_akv(f1, 2080), 2089, 32), 2090, 104), 2091, 101), 2092, 108), 2093, 108), 2094, 111) in
  let s43 = st_chk_ok_val(sl_verify_framed(f2, 2064, 31, 0), 1) in
  st_chk(sl_verify_sd_op(w(w(s43, 2064, 45), 2065, 120), 2064, 2), 22);

fn st_selftest(s:ints) -> ints =
  let s0 = ints_set(ints_set(s, 4000, 0), 4001, 0) in
  let s1 = st_pri(s0) in
  let s2 = st_framing(s1) in
  let s3 = st_ts(s2) in
  let s4 = st_hdr_caps(s3) in
  let s5 = st_sd(s4) in
  let pass_n = ints_get(s5, 4000, 0) in
  let tot_n = ints_get(s5, 4001, 0) in
  let ok = (pass_n == tot_n && tot_n == 44) ? 1 : 0 in
  sl_finish(s5, ok, ok == 1 ? 0 : 90, 0, pass_n, tot_n);

fn sl_dispatch(s:ints, op:int) -> ints =
  let p0 = ints_get(s, 2050, 0) in
  let p1 = ints_get(s, 2051, 0) in
  op == 99 ? st_selftest(s) :
  op == 1 ? sl_finish_err(sl_verify_framed(s, 2064, p0, p1)) :
  op == 2 ? sl_finish_err(sl_verify_pri_op(s, 2064, p0)) :
  op == 3 ? sl_finish_err(sl_verify_ts_op(s, 2064, p0)) :
  op == 4 ? sl_finish_err(sl_verify_sd_op(s, 2064, p0)) :
  sl_finish(s, 0, 99, 0, 0, 0);

fn syslog_rfc5424_pure_gs_gate_main(s:ints) -> ints =
  ints_len(s) < 4096 ? s :
  ints_get(s, 2048, 0) != sl_magic() ? sl_finish(s, 0, 99, 0, 0, 0) :
  sl_dispatch(s, ints_get(s, 2049, 0));
