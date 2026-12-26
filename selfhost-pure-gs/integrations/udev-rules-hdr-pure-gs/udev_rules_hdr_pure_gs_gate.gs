// udev_rules_hdr_pure_gs_gate.gs
// Linux /etc/udev/rules.d/*.rules validator in pure GS zero-libc ELF64.
// Magic: 0x55444556 ('UDEV'), 48/48 self-test vectors (20 valid, 28 invalid).

fn band(a: int, b: int) -> int = (a + b) == 2 ? 1 : 0;
fn bor(a: int, b: int) -> int = (a + b) > 0 ? 1 : 0;
fn is_ws(b: int) -> int = bor(b == 32 ? 1 : 0, b == 9 ? 1 : 0);
fn hstep(h: int, b: int) -> int = (h * 31 + b) % 1000003;

fn is_alpha(b: int) -> int =
  let lo = band(b >= 97 ? 1 : 0, b <= 122 ? 1 : 0) in
  let hi = band(b >= 65 ? 1 : 0, b <= 90 ? 1 : 0) in
  bor(lo, hi);

fn is_digit(b: int) -> int = band(b >= 48 ? 1 : 0, b <= 57 ? 1 : 0);

fn is_key_char(b: int) -> int =
  let hi = band(b >= 65 ? 1 : 0, b <= 90 ? 1 : 0) in
  bor(bor(hi, b == 95 ? 1 : 0), is_digit(b));

fn is_sub_char(b: int) -> int =
  let al = is_alpha(b) in
  let dg = is_digit(b) in
  let extra = bor(bor(b == 95 ? 1 : 0, b == 46 ? 1 : 0), bor(b == 58 ? 1 : 0, bor(b == 47 ? 1 : 0, b == 45 ? 1 : 0))) in
  bor(bor(al, dg), extra);

fn is_op_char(b: int) -> int =
  bor(bor(b == 61 ? 1 : 0, b == 33 ? 1 : 0), bor(b == 43 ? 1 : 0, bor(b == 58 ? 1 : 0, b == 45 ? 1 : 0)));

fn is_bad_ctrl(b: int) -> int =
  let hi = b >= 127 ? 1 : 0 in
  let lt32 = b < 32 ? 1 : 0 in
  let ok_ws = (b == 9 ? 1 : 0) + (b == 10 ? 1 : 0) + (b == 13 ? 1 : 0) in
  let lo = band(lt32, ok_ws == 0 ? 1 : 0) in
  bor(hi, lo);
fn kcat_g1(h: int, ln: int) -> int =
  let k_ACTION = band(h == 340071 ? 1 : 0, ln == 6 ? 1 : 0) == 1 ? 1 : 0 in
  let k_KERNEL = band(h == 422670 ? 1 : 0, ln == 6 ? 1 : 0) == 1 ? 1 : 0 in
  let k_KERNELS = band(h == 102814 ? 1 : 0, ln == 7 ? 1 : 0) == 1 ? 1 : 0 in
  let k_SUBSYSTEM = band(h == 950447 ? 1 : 0, ln == 9 ? 1 : 0) == 1 ? 1 : 0 in
  let k_SUBSYSTEMS = band(h == 463853 ? 1 : 0, ln == 10 ? 1 : 0) == 1 ? 1 : 0 in
  let k_DRIVER = band(h == 764528 ? 1 : 0, ln == 6 ? 1 : 0) == 1 ? 1 : 0 in
  let k_DRIVERS = band(h == 700382 ? 1 : 0, ln == 7 ? 1 : 0) == 1 ? 1 : 0 in
  let k_DEVPATH = band(h == 345733 ? 1 : 0, ln == 7 ? 1 : 0) == 1 ? 1 : 0 in
  k_ACTION + k_KERNEL + k_KERNELS + k_SUBSYSTEM + k_SUBSYSTEMS + k_DRIVER + k_DRIVERS + k_DEVPATH;
fn kcat_g2(h: int, ln: int) -> int =
  let k_SYMLINK = band(h == 18989 ? 1 : 0, ln == 7 ? 1 : 0) == 1 ? 2 : 0 in
  let k_OWNER = band(h == 626930 ? 1 : 0, ln == 5 ? 1 : 0) == 1 ? 2 : 0 in
  let k_GROUP = band(h == 91283 ? 1 : 0, ln == 5 ? 1 : 0) == 1 ? 2 : 0 in
  let k_MODE = band(h == 371997 ? 1 : 0, ln == 4 ? 1 : 0) == 1 ? 2 : 0 in
  let k_TAG = band(h == 82810 ? 1 : 0, ln == 3 ? 1 : 0) == 1 ? 2 : 0 in
  let k_OPTIONS = band(h == 734360 ? 1 : 0, ln == 7 ? 1 : 0) == 1 ? 2 : 0 in
  let k_NAME = band(h == 388613 ? 1 : 0, ln == 4 ? 1 : 0) == 1 ? 2 : 0 in
  let k_PROGRAM = band(h == 818810 ? 1 : 0, ln == 7 ? 1 : 0) == 1 ? 2 : 0 in
  let k_RESULT = band(h == 862870 ? 1 : 0, ln == 6 ? 1 : 0) == 1 ? 2 : 0 in
  k_SYMLINK + k_OWNER + k_GROUP + k_MODE + k_TAG + k_OPTIONS + k_NAME + k_PROGRAM + k_RESULT;
fn kcat_g3(h: int, ln: int) -> int =
  let k_LABEL = band(h == 189436 ? 1 : 0, ln == 5 ? 1 : 0) == 1 ? 3 : 0 in
  let k_GOTO = band(h == 193757 ? 1 : 0, ln == 4 ? 1 : 0) == 1 ? 3 : 0 in
  let k_ATTR = band(h == 19819 ? 1 : 0, ln == 4 ? 1 : 0) == 1 ? 4 : 0 in
  let k_ATTRS = band(h == 614472 ? 1 : 0, ln == 5 ? 1 : 0) == 1 ? 4 : 0 in
  let k_ENV = band(h == 68813 ? 1 : 0, ln == 3 ? 1 : 0) == 1 ? 4 : 0 in
  let k_SYSCTL = band(h == 945242 ? 1 : 0, ln == 6 ? 1 : 0) == 1 ? 4 : 0 in
  let k_IMPORT = band(h == 494476 ? 1 : 0, ln == 6 ? 1 : 0) == 1 ? 4 : 0 in
  let k_TEST = band(h == 571404 ? 1 : 0, ln == 4 ? 1 : 0) == 1 ? 4 : 0 in
  k_LABEL + k_GOTO + k_ATTR + k_ATTRS + k_ENV + k_SYSCTL + k_IMPORT + k_TEST;
fn kcat_g4(h: int, ln: int) -> int =
  let k_RUN = band(h == 81515 ? 1 : 0, ln == 3 ? 1 : 0) == 1 ? 5 : 0 in
  let k_CONST = band(h == 306819 ? 1 : 0, ln == 5 ? 1 : 0) == 1 ? 5 : 0 in
  k_RUN + k_CONST;

fn key_cat_of(h: int, ln: int) -> int =
  kcat_g1(h, ln) + kcat_g2(h, ln) + kcat_g3(h, ln) + kcat_g4(h, ln);

fn op_id_of(c1: int, c2: int, ln: int) -> int =
  let is1 = ln == 1 ? 1 : 0 in
  let is2 = ln == 2 ? 1 : 0 in
  let eq1 = band(is1, c1 == 61 ? 1 : 0) in
  let eq2 = band(is2, band(c1 == 61 ? 1 : 0, c2 == 61 ? 1 : 0)) in
  let ne2 = band(is2, band(c1 == 33 ? 1 : 0, c2 == 61 ? 1 : 0)) in
  let pe2 = band(is2, band(c1 == 43 ? 1 : 0, c2 == 61 ? 1 : 0)) in
  let ce2 = band(is2, band(c1 == 58 ? 1 : 0, c2 == 61 ? 1 : 0)) in
  let me2 = band(is2, band(c1 == 45 ? 1 : 0, c2 == 61 ? 1 : 0)) in
  eq2 == 1 ? 1 : (ne2 == 1 ? 2 : (eq1 == 1 ? 3 : (pe2 == 1 ? 4 : (ce2 == 1 ? 5 : (me2 == 1 ? 6 : 0)))));

fn check_key_op(kcat: int, has_sub: int, opid: int) -> int =
  let ok_op = opid > 0 ? 1 : 0 in
  let c1 = band(kcat == 1 ? 1 : 0, band(has_sub == 0 ? 1 : 0, bor(opid == 1 ? 1 : 0, opid == 2 ? 1 : 0))) in
  let c2 = band(kcat == 2 ? 1 : 0, has_sub == 0 ? 1 : 0) in
  let c3 = band(kcat == 3 ? 1 : 0, band(has_sub == 0 ? 1 : 0, opid == 3 ? 1 : 0)) in
  let c4 = band(kcat == 4 ? 1 : 0, has_sub == 1 ? 1 : 0) in
  let c5 = kcat == 5 ? 1 : 0 in
  let match_cat = bor(bor(c1, c2), bor(c3, bor(c4, c5))) in
  band(ok_op, match_cat);

fn reset_step(s: ints, i: int, d: int) -> ints = ints_set(s, 1000 + i, 0);
fn reset_state(s: ints) -> ints = iterate(reset_step, 32, s, 0);

fn clear_clause(s: ints) -> ints =
  let s = ints_set(s, 1005, 0) in
  let s = ints_set(s, 1006, 0) in
  let s = ints_set(s, 1007, 0) in
  let s = ints_set(s, 1008, 0) in
  let s = ints_set(s, 1009, 0) in
  let s = ints_set(s, 1010, 0) in
  let s = ints_set(s, 1011, 0) in
  let s = ints_set(s, 1012, 0) in
  let s = ints_set(s, 1013, 0) in
  let s = ints_set(s, 1014, 0) in
  let s = ints_set(s, 1015, 0) in
  s;

fn start_key(s: ints, b: int) -> ints =
  let s = clear_clause(s) in
  let s = ints_set(s, 1005, hstep(0, b)) in
  let s = ints_set(s, 1006, 1) in
  let s = ints_set(s, 1001, 1) in
  s;

fn do_s0(s: ints, b: int) -> ints =
  let ws = is_ws(b) in
  let is_lf = b == 10 ? 1 : 0 in
  let is_hash = b == 35 ? 1 : 0 in
  let is_kc = is_key_char(b) in
  let s = is_hash == 1 ? ints_set(s, 1001, 9) : s in
  let s = is_kc == 1 ? start_key(s, b) : s in
  let bad = band(ws == 0 ? 1 : 0, band(is_lf == 0 ? 1 : 0, band(is_hash == 0 ? 1 : 0, is_kc == 0 ? 1 : 0))) in
  bad == 1 ? ints_set(s, 1002, 1) : s;

fn do_s1_end_key(s: ints, b: int, kind: int) -> ints =
  let kh = ints_get(s, 1005, 0) in
  let kl = ints_get(s, 1006, 0) in
  let kc = key_cat_of(kh, kl) in
  let s = ints_set(s, 1007, kc) in
  let s = kind == 1 ? ints_set(s, 1008, 1) : s in
  let s = kind == 1 ? ints_set(s, 1009, 0) : s in
  let s = kind == 1 ? ints_set(s, 1001, 2) : s in
  let s = kind == 2 ? ints_set(s, 1001, 3) : s in
  let s = kind == 3 ? ints_set(s, 1010, b) : s in
  let s = kind == 3 ? ints_set(s, 1012, 1) : s in
  let s = kind == 3 ? ints_set(s, 1001, 4) : s in
  s;

fn do_s1(s: ints, b: int) -> ints =
  let kh = ints_get(s, 1005, 0) in
  let kl = ints_get(s, 1006, 0) in
  let is_kc = is_key_char(b) in
  let is_lb = b == 123 ? 1 : 0 in
  let ws = is_ws(b) in
  let is_oc = is_op_char(b) in
  let kind = is_lb == 1 ? 1 : (ws == 1 ? 2 : (is_oc == 1 ? 3 : 0)) in
  let s = is_kc == 1 ? ints_set(s, 1005, hstep(kh, b)) : s in
  let s = is_kc == 1 ? ints_set(s, 1006, kl + 1) : s in
  let s = kind > 0 ? do_s1_end_key(s, b, kind) : s in
  let bad = band(is_kc == 0 ? 1 : 0, kind == 0 ? 1 : 0) in
  bad == 1 ? ints_set(s, 1002, 1) : s;

fn do_s2(s: ints, b: int) -> ints =
  let sub_len = ints_get(s, 1009, 0) in
  let is_sc = is_sub_char(b) in
  let is_rb = band(b == 125 ? 1 : 0, sub_len > 0 ? 1 : 0) in
  let s = is_sc == 1 ? ints_set(s, 1009, sub_len + 1) : s in
  let s = is_rb == 1 ? ints_set(s, 1001, 3) : s in
  let bad = band(is_sc == 0 ? 1 : 0, is_rb == 0 ? 1 : 0) in
  bad == 1 ? ints_set(s, 1002, 1) : s;

fn do_s3(s: ints, b: int) -> ints =
  let ws = is_ws(b) in
  let is_oc = is_op_char(b) in
  let s = is_oc == 1 ? ints_set(s, 1010, b) : s in
  let s = is_oc == 1 ? ints_set(s, 1012, 1) : s in
  let s = is_oc == 1 ? ints_set(s, 1001, 4) : s in
  let bad = band(ws == 0 ? 1 : 0, is_oc == 0 ? 1 : 0) in
  bad == 1 ? ints_set(s, 1002, 1) : s;

fn do_s4_finish(s: ints, is_qt: int) -> ints =
  let kcat = ints_get(s, 1007, 0) in
  let has_sub = ints_get(s, 1008, 0) in
  let op1 = ints_get(s, 1010, 0) in
  let op2 = ints_get(s, 1011, 0) in
  let opl = ints_get(s, 1012, 0) in
  let fin_opid = op_id_of(op1, op2, opl) in
  let kop_ok = check_key_op(kcat, has_sub, fin_opid) in
  let s = ints_set(s, 1013, fin_opid) in
  let s = is_qt == 1 ? ints_set(s, 1014, 0) : s in
  let s = is_qt == 1 ? ints_set(s, 1015, 0) : s in
  let s = is_qt == 1 ? ints_set(s, 1001, 6) : ints_set(s, 1001, 5) in
  kop_ok == 0 ? ints_set(s, 1002, 1) : s;

fn do_s4(s: ints, b: int) -> ints =
  let opl = ints_get(s, 1012, 0) in
  let ws = is_ws(b) in
  let is_oc = is_op_char(b) in
  let is_qt = b == 34 ? 1 : 0 in
  let more = band(is_oc, opl == 1 ? 1 : 0) in
  let more_bad = band(is_oc, opl >= 2 ? 1 : 0) in
  let fin = bor(ws, is_qt) in
  let bad = band(is_oc == 0 ? 1 : 0, fin == 0 ? 1 : 0) in
  let s = more == 1 ? ints_set(s, 1011, b) : s in
  let s = more == 1 ? ints_set(s, 1012, 2) : s in
  let s = fin == 1 ? do_s4_finish(s, is_qt) : s in
  let any_err = bor(more_bad, bad) in
  any_err == 1 ? ints_set(s, 1002, 1) : s;

fn do_s5(s: ints, b: int) -> ints =
  let ws = is_ws(b) in
  let is_qt = b == 34 ? 1 : 0 in
  let s = is_qt == 1 ? ints_set(s, 1014, 0) : s in
  let s = is_qt == 1 ? ints_set(s, 1015, 0) : s in
  let s = is_qt == 1 ? ints_set(s, 1001, 6) : s in
  let bad = band(ws == 0 ? 1 : 0, is_qt == 0 ? 1 : 0) in
  bad == 1 ? ints_set(s, 1002, 1) : s;

fn do_s6(s: ints, b: int) -> ints =
  let val_len = ints_get(s, 1014, 0) in
  let esc = ints_get(s, 1015, 0) in
  let cc = ints_get(s, 1004, 0) in
  let is_lf = b == 10 ? 1 : 0 in
  let noesc = band(is_lf == 0 ? 1 : 0, esc == 0 ? 1 : 0) in
  let is_qt = band(noesc, b == 34 ? 1 : 0) in
  let is_bs = band(noesc, b == 92 ? 1 : 0) in
  let is_ch = band(noesc, band(is_qt == 0 ? 1 : 0, is_bs == 0 ? 1 : 0)) in
  let esc_cur = band(is_lf == 0 ? 1 : 0, esc) in
  let grow = bor(esc_cur, is_ch) in
  let too_long = band(grow, val_len >= 128 ? 1 : 0) in
  let s = esc_cur == 1 ? ints_set(s, 1015, 0) : s in
  let s = is_bs == 1 ? ints_set(s, 1015, 1) : s in
  let s = grow == 1 ? ints_set(s, 1014, val_len + 1) : s in
  let s = is_qt == 1 ? ints_set(s, 1001, 7) : s in
  let s = is_qt == 1 ? ints_set(s, 1004, cc + 1) : s in
  let any_err = bor(is_lf, too_long) in
  any_err == 1 ? ints_set(s, 1002, 1) : s;

fn do_s7(s: ints, b: int) -> ints =
  let rc = ints_get(s, 1003, 0) in
  let ws = is_ws(b) in
  let is_cm = b == 44 ? 1 : 0 in
  let is_lf = b == 10 ? 1 : 0 in
  let s = is_cm == 1 ? ints_set(s, 1001, 8) : s in
  let s = is_lf == 1 ? ints_set(s, 1003, rc + 1) : s in
  let s = is_lf == 1 ? ints_set(s, 1004, 0) : s in
  let s = is_lf == 1 ? ints_set(s, 1001, 0) : s in
  let bad = band(ws == 0 ? 1 : 0, band(is_cm == 0 ? 1 : 0, is_lf == 0 ? 1 : 0)) in
  bad == 1 ? ints_set(s, 1002, 1) : s;

fn do_s8(s: ints, b: int) -> ints =
  let ws = is_ws(b) in
  let is_kc = is_key_char(b) in
  let s = is_kc == 1 ? start_key(s, b) : s in
  let bad = band(ws == 0 ? 1 : 0, is_kc == 0 ? 1 : 0) in
  bad == 1 ? ints_set(s, 1002, 1) : s;

fn do_s9(s: ints, b: int) -> ints =
  let is_lf = b == 10 ? 1 : 0 in
  is_lf == 1 ? ints_set(s, 1001, 0) : s;

fn dispatch_state(s: ints, b: int, st: int) -> ints =
  let s = st == 0 ? do_s0(s, b) : s in
  let s = st == 1 ? do_s1(s, b) : s in
  let s = st == 2 ? do_s2(s, b) : s in
  let s = st == 3 ? do_s3(s, b) : s in
  let s = st == 4 ? do_s4(s, b) : s in
  let s = st == 5 ? do_s5(s, b) : s in
  let s = st == 6 ? do_s6(s, b) : s in
  let s = st == 7 ? do_s7(s, b) : s in
  let s = st == 8 ? do_s8(s, b) : s in
  let s = st == 9 ? do_s9(s, b) : s in
  s;

fn parse_step(s: ints, i: int, blen: int) -> ints =
  let b = i < blen ? ints_get(s, 2000 + i, 0) : 10 in
  let st = ints_get(s, 1001, 0) in
  let err = ints_get(s, 1002, 0) in
  let prev_cr = ints_get(s, 1016, 0) in
  let cont_from = ints_get(s, 1017, 0) in

  let is_bad = is_bad_ctrl(b) in
  let is_cr = b == 13 ? 1 : 0 in
  let is_lf = b == 10 ? 1 : 0 in
  let bad_cr = band(prev_cr, is_lf == 0 ? 1 : 0) in
  let nerr0 = bor(err, bor(is_bad, bad_cr)) in
  let skip_cr = band(is_cr, bad_cr == 0 ? 1 : 0) in

  let s = ints_set(s, 1002, nerr0) in
  let s = ints_set(s, 1016, is_cr) in
  let active = band(nerr0 == 0 ? 1 : 0, skip_cr == 0 ? 1 : 0) in

  let s10_ok = band(active, band(st == 10 ? 1 : 0, is_lf)) in
  let s10_bad = band(active, band(st == 10 ? 1 : 0, is_lf == 0 ? 1 : 0)) in
  let s = s10_ok == 1 ? ints_set(s, 1001, cont_from) : s in
  let s = s10_bad == 1 ? ints_set(s, 1002, 1) : s in

  let act = band(active, st == 10 ? 0 : 1) in
  let is_bs = b == 92 ? 1 : 0 in
  let can_cont = bor(bor(st == 0 ? 1 : 0, st == 3 ? 1 : 0), bor(st == 5 ? 1 : 0, bor(st == 7 ? 1 : 0, st == 8 ? 1 : 0))) in
  let do_cont = band(act, band(is_bs, can_cont)) in
  let s = do_cont == 1 ? ints_set(s, 1017, st) : s in
  let s = do_cont == 1 ? ints_set(s, 1001, 10) : s in
  let act2 = band(act, do_cont == 0 ? 1 : 0) in
  act2 == 1 ? dispatch_state(s, b, st) : s;

fn rec_vec(s: ints, idx: int, exp: int) -> ints =
  let err = ints_get(s, 1002, 0) in
  let rc = ints_get(s, 1003, 0) in
  let st = ints_get(s, 1001, 0) in
  let actual = band(err == 0 ? 1 : 0, band(rc >= 1 ? 1 : 0, st == 0 ? 1 : 0)) in
  let ok = actual == exp ? 1 : 0 in
  let p = ints_get(s, 1, 0) in
  let f = ints_get(s, 2, 0) in
  let t = ints_get(s, 3, 0) in
  let np = ok == 1 ? p + 1 : p in
  let nf = ok == 1 ? f : f + 1 in
  let nt = t + 1 in
  let s = ints_set(s, 1, np) in
  let s = ints_set(s, 2, nf) in
  let s = ints_set(s, 3, nt) in
  let s = ints_set(s, 100 + idx, ok) in
  s;

fn run_v0(s: ints) -> ints =
  let s = reset_state(s) in
  let s = ints_set(s, 2000, 65) in
  let s = ints_set(s, 2001, 67) in
  let s = ints_set(s, 2002, 84) in
  let s = ints_set(s, 2003, 73) in
  let s = ints_set(s, 2004, 79) in
  let s = ints_set(s, 2005, 78) in
  let s = ints_set(s, 2006, 61) in
  let s = ints_set(s, 2007, 61) in
  let s = ints_set(s, 2008, 34) in
  let s = ints_set(s, 2009, 97) in
  let s = ints_set(s, 2010, 100) in
  let s = ints_set(s, 2011, 100) in
  let s = ints_set(s, 2012, 34) in
  let s = ints_set(s, 2013, 10) in
  let s = iterate(parse_step, 15, s, 14) in
  rec_vec(s, 0, 1);

fn run_v1(s: ints) -> ints =
  let s = reset_state(s) in
  let s = ints_set(s, 2000, 65) in
  let s = ints_set(s, 2001, 67) in
  let s = ints_set(s, 2002, 84) in
  let s = ints_set(s, 2003, 73) in
  let s = ints_set(s, 2004, 79) in
  let s = ints_set(s, 2005, 78) in
  let s = ints_set(s, 2006, 61) in
  let s = ints_set(s, 2007, 61) in
  let s = ints_set(s, 2008, 34) in
  let s = ints_set(s, 2009, 97) in
  let s = ints_set(s, 2010, 100) in
  let s = ints_set(s, 2011, 100) in
  let s = ints_set(s, 2012, 34) in
  let s = ints_set(s, 2013, 44) in
  let s = ints_set(s, 2014, 32) in
  let s = ints_set(s, 2015, 75) in
  let s = ints_set(s, 2016, 69) in
  let s = ints_set(s, 2017, 82) in
  let s = ints_set(s, 2018, 78) in
  let s = ints_set(s, 2019, 69) in
  let s = ints_set(s, 2020, 76) in
  let s = ints_set(s, 2021, 61) in
  let s = ints_set(s, 2022, 61) in
  let s = ints_set(s, 2023, 34) in
  let s = ints_set(s, 2024, 115) in
  let s = ints_set(s, 2025, 100) in
  let s = ints_set(s, 2026, 97) in
  let s = ints_set(s, 2027, 42) in
  let s = ints_set(s, 2028, 34) in
  let s = ints_set(s, 2029, 44) in
  let s = ints_set(s, 2030, 32) in
  let s = ints_set(s, 2031, 83) in
  let s = ints_set(s, 2032, 85) in
  let s = ints_set(s, 2033, 66) in
  let s = ints_set(s, 2034, 83) in
  let s = ints_set(s, 2035, 89) in
  let s = ints_set(s, 2036, 83) in
  let s = ints_set(s, 2037, 84) in
  let s = ints_set(s, 2038, 69) in
  let s = ints_set(s, 2039, 77) in
  let s = ints_set(s, 2040, 61) in
  let s = ints_set(s, 2041, 61) in
  let s = ints_set(s, 2042, 34) in
  let s = ints_set(s, 2043, 98) in
  let s = ints_set(s, 2044, 108) in
  let s = ints_set(s, 2045, 111) in
  let s = ints_set(s, 2046, 99) in
  let s = ints_set(s, 2047, 107) in
  let s = ints_set(s, 2048, 34) in
  let s = ints_set(s, 2049, 10) in
  let s = iterate(parse_step, 51, s, 50) in
  rec_vec(s, 1, 1);

fn run_v2(s: ints) -> ints =
  let s = reset_state(s) in
  let s = ints_set(s, 2000, 75) in
  let s = ints_set(s, 2001, 69) in
  let s = ints_set(s, 2002, 82) in
  let s = ints_set(s, 2003, 78) in
  let s = ints_set(s, 2004, 69) in
  let s = ints_set(s, 2005, 76) in
  let s = ints_set(s, 2006, 33) in
  let s = ints_set(s, 2007, 61) in
  let s = ints_set(s, 2008, 34) in
  let s = ints_set(s, 2009, 108) in
  let s = ints_set(s, 2010, 111) in
  let s = ints_set(s, 2011, 111) in
  let s = ints_set(s, 2012, 112) in
  let s = ints_set(s, 2013, 42) in
  let s = ints_set(s, 2014, 34) in
  let s = ints_set(s, 2015, 44) in
  let s = ints_set(s, 2016, 32) in
  let s = ints_set(s, 2017, 83) in
  let s = ints_set(s, 2018, 85) in
  let s = ints_set(s, 2019, 66) in
  let s = ints_set(s, 2020, 83) in
  let s = ints_set(s, 2021, 89) in
  let s = ints_set(s, 2022, 83) in
  let s = ints_set(s, 2023, 84) in
  let s = ints_set(s, 2024, 69) in
  let s = ints_set(s, 2025, 77) in
  let s = ints_set(s, 2026, 61) in
  let s = ints_set(s, 2027, 61) in
  let s = ints_set(s, 2028, 34) in
  let s = ints_set(s, 2029, 98) in
  let s = ints_set(s, 2030, 108) in
  let s = ints_set(s, 2031, 111) in
  let s = ints_set(s, 2032, 99) in
  let s = ints_set(s, 2033, 107) in
  let s = ints_set(s, 2034, 34) in
  let s = ints_set(s, 2035, 44) in
  let s = ints_set(s, 2036, 32) in
  let s = ints_set(s, 2037, 77) in
  let s = ints_set(s, 2038, 79) in
  let s = ints_set(s, 2039, 68) in
  let s = ints_set(s, 2040, 69) in
  let s = ints_set(s, 2041, 61) in
  let s = ints_set(s, 2042, 34) in
  let s = ints_set(s, 2043, 48) in
  let s = ints_set(s, 2044, 54) in
  let s = ints_set(s, 2045, 54) in
  let s = ints_set(s, 2046, 48) in
  let s = ints_set(s, 2047, 34) in
  let s = ints_set(s, 2048, 13) in
  let s = ints_set(s, 2049, 10) in
  let s = iterate(parse_step, 51, s, 50) in
  rec_vec(s, 2, 1);

fn run_v3(s: ints) -> ints =
  let s = reset_state(s) in
  let s = ints_set(s, 2000, 79) in
  let s = ints_set(s, 2001, 87) in
  let s = ints_set(s, 2002, 78) in
  let s = ints_set(s, 2003, 69) in
  let s = ints_set(s, 2004, 82) in
  let s = ints_set(s, 2005, 61) in
  let s = ints_set(s, 2006, 34) in
  let s = ints_set(s, 2007, 114) in
  let s = ints_set(s, 2008, 111) in
  let s = ints_set(s, 2009, 111) in
  let s = ints_set(s, 2010, 116) in
  let s = ints_set(s, 2011, 34) in
  let s = ints_set(s, 2012, 44) in
  let s = ints_set(s, 2013, 32) in
  let s = ints_set(s, 2014, 71) in
  let s = ints_set(s, 2015, 82) in
  let s = ints_set(s, 2016, 79) in
  let s = ints_set(s, 2017, 85) in
  let s = ints_set(s, 2018, 80) in
  let s = ints_set(s, 2019, 61) in
  let s = ints_set(s, 2020, 34) in
  let s = ints_set(s, 2021, 100) in
  let s = ints_set(s, 2022, 105) in
  let s = ints_set(s, 2023, 115) in
  let s = ints_set(s, 2024, 107) in
  let s = ints_set(s, 2025, 34) in
  let s = ints_set(s, 2026, 44) in
  let s = ints_set(s, 2027, 32) in
  let s = ints_set(s, 2028, 77) in
  let s = ints_set(s, 2029, 79) in
  let s = ints_set(s, 2030, 68) in
  let s = ints_set(s, 2031, 69) in
  let s = ints_set(s, 2032, 61) in
  let s = ints_set(s, 2033, 34) in
  let s = ints_set(s, 2034, 48) in
  let s = ints_set(s, 2035, 54) in
  let s = ints_set(s, 2036, 54) in
  let s = ints_set(s, 2037, 48) in
  let s = ints_set(s, 2038, 34) in
  let s = iterate(parse_step, 40, s, 39) in
  rec_vec(s, 3, 1);

fn run_v4(s: ints) -> ints =
  let s = reset_state(s) in
  let s = ints_set(s, 2000, 35) in
  let s = ints_set(s, 2001, 32) in
  let s = ints_set(s, 2002, 99) in
  let s = ints_set(s, 2003, 111) in
  let s = ints_set(s, 2004, 109) in
  let s = ints_set(s, 2005, 109) in
  let s = ints_set(s, 2006, 101) in
  let s = ints_set(s, 2007, 110) in
  let s = ints_set(s, 2008, 116) in
  let s = ints_set(s, 2009, 32) in
  let s = ints_set(s, 2010, 108) in
  let s = ints_set(s, 2011, 105) in
  let s = ints_set(s, 2012, 110) in
  let s = ints_set(s, 2013, 101) in
  let s = ints_set(s, 2014, 10) in
  let s = ints_set(s, 2015, 65) in
  let s = ints_set(s, 2016, 67) in
  let s = ints_set(s, 2017, 84) in
  let s = ints_set(s, 2018, 73) in
  let s = ints_set(s, 2019, 79) in
  let s = ints_set(s, 2020, 78) in
  let s = ints_set(s, 2021, 61) in
  let s = ints_set(s, 2022, 61) in
  let s = ints_set(s, 2023, 34) in
  let s = ints_set(s, 2024, 99) in
  let s = ints_set(s, 2025, 104) in
  let s = ints_set(s, 2026, 97) in
  let s = ints_set(s, 2027, 110) in
  let s = ints_set(s, 2028, 103) in
  let s = ints_set(s, 2029, 101) in
  let s = ints_set(s, 2030, 34) in
  let s = ints_set(s, 2031, 44) in
  let s = ints_set(s, 2032, 32) in
  let s = ints_set(s, 2033, 84) in
  let s = ints_set(s, 2034, 65) in
  let s = ints_set(s, 2035, 71) in
  let s = ints_set(s, 2036, 43) in
  let s = ints_set(s, 2037, 61) in
  let s = ints_set(s, 2038, 34) in
  let s = ints_set(s, 2039, 115) in
  let s = ints_set(s, 2040, 121) in
  let s = ints_set(s, 2041, 115) in
  let s = ints_set(s, 2042, 116) in
  let s = ints_set(s, 2043, 101) in
  let s = ints_set(s, 2044, 109) in
  let s = ints_set(s, 2045, 100) in
  let s = ints_set(s, 2046, 34) in
  let s = ints_set(s, 2047, 10) in
  let s = iterate(parse_step, 49, s, 48) in
  rec_vec(s, 4, 1);

fn run_v5(s: ints) -> ints =
  let s = reset_state(s) in
  let s = ints_set(s, 2000, 10) in
  let s = ints_set(s, 2001, 32) in
  let s = ints_set(s, 2002, 32) in
  let s = ints_set(s, 2003, 35) in
  let s = ints_set(s, 2004, 32) in
  let s = ints_set(s, 2005, 105) in
  let s = ints_set(s, 2006, 110) in
  let s = ints_set(s, 2007, 100) in
  let s = ints_set(s, 2008, 101) in
  let s = ints_set(s, 2009, 110) in
  let s = ints_set(s, 2010, 116) in
  let s = ints_set(s, 2011, 101) in
  let s = ints_set(s, 2012, 100) in
  let s = ints_set(s, 2013, 32) in
  let s = ints_set(s, 2014, 99) in
  let s = ints_set(s, 2015, 111) in
  let s = ints_set(s, 2016, 109) in
  let s = ints_set(s, 2017, 109) in
  let s = ints_set(s, 2018, 101) in
  let s = ints_set(s, 2019, 110) in
  let s = ints_set(s, 2020, 116) in
  let s = ints_set(s, 2021, 10) in
  let s = ints_set(s, 2022, 9) in
  let s = ints_set(s, 2023, 83) in
  let s = ints_set(s, 2024, 85) in
  let s = ints_set(s, 2025, 66) in
  let s = ints_set(s, 2026, 83) in
  let s = ints_set(s, 2027, 89) in
  let s = ints_set(s, 2028, 83) in
  let s = ints_set(s, 2029, 84) in
  let s = ints_set(s, 2030, 69) in
  let s = ints_set(s, 2031, 77) in
  let s = ints_set(s, 2032, 61) in
  let s = ints_set(s, 2033, 61) in
  let s = ints_set(s, 2034, 34) in
  let s = ints_set(s, 2035, 110) in
  let s = ints_set(s, 2036, 101) in
  let s = ints_set(s, 2037, 116) in
  let s = ints_set(s, 2038, 34) in
  let s = ints_set(s, 2039, 44) in
  let s = ints_set(s, 2040, 32) in
  let s = ints_set(s, 2041, 78) in
  let s = ints_set(s, 2042, 65) in
  let s = ints_set(s, 2043, 77) in
  let s = ints_set(s, 2044, 69) in
  let s = ints_set(s, 2045, 61) in
  let s = ints_set(s, 2046, 34) in
  let s = ints_set(s, 2047, 101) in
  let s = ints_set(s, 2048, 116) in
  let s = ints_set(s, 2049, 104) in
  let s = ints_set(s, 2050, 48) in
  let s = ints_set(s, 2051, 34) in
  let s = ints_set(s, 2052, 10) in
  let s = ints_set(s, 2053, 10) in
  let s = iterate(parse_step, 55, s, 54) in
  rec_vec(s, 5, 1);

fn run_v6(s: ints) -> ints =
  let s = reset_state(s) in
  let s = ints_set(s, 2000, 65) in
  let s = ints_set(s, 2001, 84) in
  let s = ints_set(s, 2002, 84) in
  let s = ints_set(s, 2003, 82) in
  let s = ints_set(s, 2004, 123) in
  let s = ints_set(s, 2005, 105) in
  let s = ints_set(s, 2006, 100) in
  let s = ints_set(s, 2007, 86) in
  let s = ints_set(s, 2008, 101) in
  let s = ints_set(s, 2009, 110) in
  let s = ints_set(s, 2010, 100) in
  let s = ints_set(s, 2011, 111) in
  let s = ints_set(s, 2012, 114) in
  let s = ints_set(s, 2013, 125) in
  let s = ints_set(s, 2014, 61) in
  let s = ints_set(s, 2015, 61) in
  let s = ints_set(s, 2016, 34) in
  let s = ints_set(s, 2017, 49) in
  let s = ints_set(s, 2018, 100) in
  let s = ints_set(s, 2019, 54) in
  let s = ints_set(s, 2020, 98) in
  let s = ints_set(s, 2021, 34) in
  let s = ints_set(s, 2022, 44) in
  let s = ints_set(s, 2023, 32) in
  let s = ints_set(s, 2024, 65) in
  let s = ints_set(s, 2025, 84) in
  let s = ints_set(s, 2026, 84) in
  let s = ints_set(s, 2027, 82) in
  let s = ints_set(s, 2028, 123) in
  let s = ints_set(s, 2029, 105) in
  let s = ints_set(s, 2030, 100) in
  let s = ints_set(s, 2031, 80) in
  let s = ints_set(s, 2032, 114) in
  let s = ints_set(s, 2033, 111) in
  let s = ints_set(s, 2034, 100) in
  let s = ints_set(s, 2035, 117) in
  let s = ints_set(s, 2036, 99) in
  let s = ints_set(s, 2037, 116) in
  let s = ints_set(s, 2038, 125) in
  let s = ints_set(s, 2039, 61) in
  let s = ints_set(s, 2040, 61) in
  let s = ints_set(s, 2041, 34) in
  let s = ints_set(s, 2042, 48) in
  let s = ints_set(s, 2043, 48) in
  let s = ints_set(s, 2044, 48) in
  let s = ints_set(s, 2045, 50) in
  let s = ints_set(s, 2046, 34) in
  let s = ints_set(s, 2047, 44) in
  let s = ints_set(s, 2048, 32) in
  let s = ints_set(s, 2049, 77) in
  let s = ints_set(s, 2050, 79) in
  let s = ints_set(s, 2051, 68) in
  let s = ints_set(s, 2052, 69) in
  let s = ints_set(s, 2053, 61) in
  let s = ints_set(s, 2054, 34) in
  let s = ints_set(s, 2055, 48) in
  let s = ints_set(s, 2056, 54) in
  let s = ints_set(s, 2057, 52) in
  let s = ints_set(s, 2058, 52) in
  let s = ints_set(s, 2059, 34) in
  let s = ints_set(s, 2060, 10) in
  let s = iterate(parse_step, 62, s, 61) in
  rec_vec(s, 6, 1);

fn run_v7(s: ints) -> ints =
  let s = reset_state(s) in
  let s = ints_set(s, 2000, 65) in
  let s = ints_set(s, 2001, 84) in
  let s = ints_set(s, 2002, 84) in
  let s = ints_set(s, 2003, 82) in
  let s = ints_set(s, 2004, 83) in
  let s = ints_set(s, 2005, 123) in
  let s = ints_set(s, 2006, 118) in
  let s = ints_set(s, 2007, 101) in
  let s = ints_set(s, 2008, 110) in
  let s = ints_set(s, 2009, 100) in
  let s = ints_set(s, 2010, 111) in
  let s = ints_set(s, 2011, 114) in
  let s = ints_set(s, 2012, 125) in
  let s = ints_set(s, 2013, 61) in
  let s = ints_set(s, 2014, 61) in
  let s = ints_set(s, 2015, 34) in
  let s = ints_set(s, 2016, 73) in
  let s = ints_set(s, 2017, 110) in
  let s = ints_set(s, 2018, 116) in
  let s = ints_set(s, 2019, 101) in
  let s = ints_set(s, 2020, 108) in
  let s = ints_set(s, 2021, 34) in
  let s = ints_set(s, 2022, 44) in
  let s = ints_set(s, 2023, 32) in
  let s = ints_set(s, 2024, 68) in
  let s = ints_set(s, 2025, 82) in
  let s = ints_set(s, 2026, 73) in
  let s = ints_set(s, 2027, 86) in
  let s = ints_set(s, 2028, 69) in
  let s = ints_set(s, 2029, 82) in
  let s = ints_set(s, 2030, 61) in
  let s = ints_set(s, 2031, 61) in
  let s = ints_set(s, 2032, 34) in
  let s = ints_set(s, 2033, 101) in
  let s = ints_set(s, 2034, 49) in
  let s = ints_set(s, 2035, 48) in
  let s = ints_set(s, 2036, 48) in
  let s = ints_set(s, 2037, 48) in
  let s = ints_set(s, 2038, 101) in
  let s = ints_set(s, 2039, 34) in
  let s = ints_set(s, 2040, 10) in
  let s = iterate(parse_step, 42, s, 41) in
  rec_vec(s, 7, 1);

fn run_v8(s: ints) -> ints =
  let s = reset_state(s) in
  let s = ints_set(s, 2000, 69) in
  let s = ints_set(s, 2001, 78) in
  let s = ints_set(s, 2002, 86) in
  let s = ints_set(s, 2003, 123) in
  let s = ints_set(s, 2004, 68) in
  let s = ints_set(s, 2005, 69) in
  let s = ints_set(s, 2006, 86) in
  let s = ints_set(s, 2007, 84) in
  let s = ints_set(s, 2008, 89) in
  let s = ints_set(s, 2009, 80) in
  let s = ints_set(s, 2010, 69) in
  let s = ints_set(s, 2011, 125) in
  let s = ints_set(s, 2012, 61) in
  let s = ints_set(s, 2013, 61) in
  let s = ints_set(s, 2014, 34) in
  let s = ints_set(s, 2015, 100) in
  let s = ints_set(s, 2016, 105) in
  let s = ints_set(s, 2017, 115) in
  let s = ints_set(s, 2018, 107) in
  let s = ints_set(s, 2019, 34) in
  let s = ints_set(s, 2020, 44) in
  let s = ints_set(s, 2021, 32) in
  let s = ints_set(s, 2022, 69) in
  let s = ints_set(s, 2023, 78) in
  let s = ints_set(s, 2024, 86) in
  let s = ints_set(s, 2025, 123) in
  let s = ints_set(s, 2026, 77) in
  let s = ints_set(s, 2027, 89) in
  let s = ints_set(s, 2028, 95) in
  let s = ints_set(s, 2029, 70) in
  let s = ints_set(s, 2030, 76) in
  let s = ints_set(s, 2031, 65) in
  let s = ints_set(s, 2032, 71) in
  let s = ints_set(s, 2033, 125) in
  let s = ints_set(s, 2034, 61) in
  let s = ints_set(s, 2035, 34) in
  let s = ints_set(s, 2036, 49) in
  let s = ints_set(s, 2037, 34) in
  let s = ints_set(s, 2038, 10) in
  let s = iterate(parse_step, 40, s, 39) in
  rec_vec(s, 8, 1);

fn run_v9(s: ints) -> ints =
  let s = reset_state(s) in
  let s = ints_set(s, 2000, 69) in
  let s = ints_set(s, 2001, 78) in
  let s = ints_set(s, 2002, 86) in
  let s = ints_set(s, 2003, 123) in
  let s = ints_set(s, 2004, 73) in
  let s = ints_set(s, 2005, 68) in
  let s = ints_set(s, 2006, 95) in
  let s = ints_set(s, 2007, 83) in
  let s = ints_set(s, 2008, 69) in
  let s = ints_set(s, 2009, 82) in
  let s = ints_set(s, 2010, 73) in
  let s = ints_set(s, 2011, 65) in
  let s = ints_set(s, 2012, 76) in
  let s = ints_set(s, 2013, 125) in
  let s = ints_set(s, 2014, 33) in
  let s = ints_set(s, 2015, 61) in
  let s = ints_set(s, 2016, 34) in
  let s = ints_set(s, 2017, 34) in
  let s = ints_set(s, 2018, 44) in
  let s = ints_set(s, 2019, 32) in
  let s = ints_set(s, 2020, 83) in
  let s = ints_set(s, 2021, 89) in
  let s = ints_set(s, 2022, 77) in
  let s = ints_set(s, 2023, 76) in
  let s = ints_set(s, 2024, 73) in
  let s = ints_set(s, 2025, 78) in
  let s = ints_set(s, 2026, 75) in
  let s = ints_set(s, 2027, 43) in
  let s = ints_set(s, 2028, 61) in
  let s = ints_set(s, 2029, 34) in
  let s = ints_set(s, 2030, 100) in
  let s = ints_set(s, 2031, 105) in
  let s = ints_set(s, 2032, 115) in
  let s = ints_set(s, 2033, 107) in
  let s = ints_set(s, 2034, 47) in
  let s = ints_set(s, 2035, 98) in
  let s = ints_set(s, 2036, 121) in
  let s = ints_set(s, 2037, 45) in
  let s = ints_set(s, 2038, 105) in
  let s = ints_set(s, 2039, 100) in
  let s = ints_set(s, 2040, 47) in
  let s = ints_set(s, 2041, 109) in
  let s = ints_set(s, 2042, 121) in
  let s = ints_set(s, 2043, 100) in
  let s = ints_set(s, 2044, 101) in
  let s = ints_set(s, 2045, 118) in
  let s = ints_set(s, 2046, 34) in
  let s = ints_set(s, 2047, 10) in
  let s = iterate(parse_step, 49, s, 48) in
  rec_vec(s, 9, 1);

fn run_v10(s: ints) -> ints =
  let s = reset_state(s) in
  let s = ints_set(s, 2000, 83) in
  let s = ints_set(s, 2001, 89) in
  let s = ints_set(s, 2002, 77) in
  let s = ints_set(s, 2003, 76) in
  let s = ints_set(s, 2004, 73) in
  let s = ints_set(s, 2005, 78) in
  let s = ints_set(s, 2006, 75) in
  let s = ints_set(s, 2007, 45) in
  let s = ints_set(s, 2008, 61) in
  let s = ints_set(s, 2009, 34) in
  let s = ints_set(s, 2010, 111) in
  let s = ints_set(s, 2011, 108) in
  let s = ints_set(s, 2012, 100) in
  let s = ints_set(s, 2013, 108) in
  let s = ints_set(s, 2014, 105) in
  let s = ints_set(s, 2015, 110) in
  let s = ints_set(s, 2016, 107) in
  let s = ints_set(s, 2017, 34) in
  let s = ints_set(s, 2018, 44) in
  let s = ints_set(s, 2019, 32) in
  let s = ints_set(s, 2020, 84) in
  let s = ints_set(s, 2021, 65) in
  let s = ints_set(s, 2022, 71) in
  let s = ints_set(s, 2023, 45) in
  let s = ints_set(s, 2024, 61) in
  let s = ints_set(s, 2025, 34) in
  let s = ints_set(s, 2026, 108) in
  let s = ints_set(s, 2027, 101) in
  let s = ints_set(s, 2028, 103) in
  let s = ints_set(s, 2029, 97) in
  let s = ints_set(s, 2030, 99) in
  let s = ints_set(s, 2031, 121) in
  let s = ints_set(s, 2032, 34) in
  let s = ints_set(s, 2033, 10) in
  let s = iterate(parse_step, 35, s, 34) in
  rec_vec(s, 10, 1);

fn run_v11(s: ints) -> ints =
  let s = reset_state(s) in
  let s = ints_set(s, 2000, 77) in
  let s = ints_set(s, 2001, 79) in
  let s = ints_set(s, 2002, 68) in
  let s = ints_set(s, 2003, 69) in
  let s = ints_set(s, 2004, 58) in
  let s = ints_set(s, 2005, 61) in
  let s = ints_set(s, 2006, 34) in
  let s = ints_set(s, 2007, 48) in
  let s = ints_set(s, 2008, 54) in
  let s = ints_set(s, 2009, 48) in
  let s = ints_set(s, 2010, 48) in
  let s = ints_set(s, 2011, 34) in
  let s = ints_set(s, 2012, 44) in
  let s = ints_set(s, 2013, 32) in
  let s = ints_set(s, 2014, 79) in
  let s = ints_set(s, 2015, 87) in
  let s = ints_set(s, 2016, 78) in
  let s = ints_set(s, 2017, 69) in
  let s = ints_set(s, 2018, 82) in
  let s = ints_set(s, 2019, 58) in
  let s = ints_set(s, 2020, 61) in
  let s = ints_set(s, 2021, 34) in
  let s = ints_set(s, 2022, 114) in
  let s = ints_set(s, 2023, 111) in
  let s = ints_set(s, 2024, 111) in
  let s = ints_set(s, 2025, 116) in
  let s = ints_set(s, 2026, 34) in
  let s = ints_set(s, 2027, 44) in
  let s = ints_set(s, 2028, 32) in
  let s = ints_set(s, 2029, 71) in
  let s = ints_set(s, 2030, 82) in
  let s = ints_set(s, 2031, 79) in
  let s = ints_set(s, 2032, 85) in
  let s = ints_set(s, 2033, 80) in
  let s = ints_set(s, 2034, 58) in
  let s = ints_set(s, 2035, 61) in
  let s = ints_set(s, 2036, 34) in
  let s = ints_set(s, 2037, 114) in
  let s = ints_set(s, 2038, 111) in
  let s = ints_set(s, 2039, 111) in
  let s = ints_set(s, 2040, 116) in
  let s = ints_set(s, 2041, 34) in
  let s = ints_set(s, 2042, 10) in
  let s = iterate(parse_step, 44, s, 43) in
  rec_vec(s, 11, 1);

fn run_v12(s: ints) -> ints =
  let s = reset_state(s) in
  let s = ints_set(s, 2000, 82) in
  let s = ints_set(s, 2001, 85) in
  let s = ints_set(s, 2002, 78) in
  let s = ints_set(s, 2003, 43) in
  let s = ints_set(s, 2004, 61) in
  let s = ints_set(s, 2005, 34) in
  let s = ints_set(s, 2006, 47) in
  let s = ints_set(s, 2007, 98) in
  let s = ints_set(s, 2008, 105) in
  let s = ints_set(s, 2009, 110) in
  let s = ints_set(s, 2010, 47) in
  let s = ints_set(s, 2011, 116) in
  let s = ints_set(s, 2012, 114) in
  let s = ints_set(s, 2013, 117) in
  let s = ints_set(s, 2014, 101) in
  let s = ints_set(s, 2015, 34) in
  let s = ints_set(s, 2016, 10) in
  let s = iterate(parse_step, 18, s, 17) in
  rec_vec(s, 12, 1);

fn run_v13(s: ints) -> ints =
  let s = reset_state(s) in
  let s = ints_set(s, 2000, 82) in
  let s = ints_set(s, 2001, 85) in
  let s = ints_set(s, 2002, 78) in
  let s = ints_set(s, 2003, 123) in
  let s = ints_set(s, 2004, 98) in
  let s = ints_set(s, 2005, 117) in
  let s = ints_set(s, 2006, 105) in
  let s = ints_set(s, 2007, 108) in
  let s = ints_set(s, 2008, 116) in
  let s = ints_set(s, 2009, 105) in
  let s = ints_set(s, 2010, 110) in
  let s = ints_set(s, 2011, 125) in
  let s = ints_set(s, 2012, 43) in
  let s = ints_set(s, 2013, 61) in
  let s = ints_set(s, 2014, 34) in
  let s = ints_set(s, 2015, 107) in
  let s = ints_set(s, 2016, 109) in
  let s = ints_set(s, 2017, 111) in
  let s = ints_set(s, 2018, 100) in
  let s = ints_set(s, 2019, 32) in
  let s = ints_set(s, 2020, 108) in
  let s = ints_set(s, 2021, 111) in
  let s = ints_set(s, 2022, 97) in
  let s = ints_set(s, 2023, 100) in
  let s = ints_set(s, 2024, 34) in
  let s = ints_set(s, 2025, 10) in
  let s = iterate(parse_step, 27, s, 26) in
  rec_vec(s, 13, 1);

fn run_v14(s: ints) -> ints =
  let s = reset_state(s) in
  let s = ints_set(s, 2000, 76) in
  let s = ints_set(s, 2001, 65) in
  let s = ints_set(s, 2002, 66) in
  let s = ints_set(s, 2003, 69) in
  let s = ints_set(s, 2004, 76) in
  let s = ints_set(s, 2005, 61) in
  let s = ints_set(s, 2006, 34) in
  let s = ints_set(s, 2007, 109) in
  let s = ints_set(s, 2008, 121) in
  let s = ints_set(s, 2009, 95) in
  let s = ints_set(s, 2010, 101) in
  let s = ints_set(s, 2011, 110) in
  let s = ints_set(s, 2012, 100) in
  let s = ints_set(s, 2013, 34) in
  let s = ints_set(s, 2014, 10) in
  let s = iterate(parse_step, 16, s, 15) in
  rec_vec(s, 14, 1);

fn run_v15(s: ints) -> ints =
  let s = reset_state(s) in
  let s = ints_set(s, 2000, 65) in
  let s = ints_set(s, 2001, 67) in
  let s = ints_set(s, 2002, 84) in
  let s = ints_set(s, 2003, 73) in
  let s = ints_set(s, 2004, 79) in
  let s = ints_set(s, 2005, 78) in
  let s = ints_set(s, 2006, 61) in
  let s = ints_set(s, 2007, 61) in
  let s = ints_set(s, 2008, 34) in
  let s = ints_set(s, 2009, 114) in
  let s = ints_set(s, 2010, 101) in
  let s = ints_set(s, 2011, 109) in
  let s = ints_set(s, 2012, 111) in
  let s = ints_set(s, 2013, 118) in
  let s = ints_set(s, 2014, 101) in
  let s = ints_set(s, 2015, 34) in
  let s = ints_set(s, 2016, 44) in
  let s = ints_set(s, 2017, 32) in
  let s = ints_set(s, 2018, 71) in
  let s = ints_set(s, 2019, 79) in
  let s = ints_set(s, 2020, 84) in
  let s = ints_set(s, 2021, 79) in
  let s = ints_set(s, 2022, 61) in
  let s = ints_set(s, 2023, 34) in
  let s = ints_set(s, 2024, 109) in
  let s = ints_set(s, 2025, 121) in
  let s = ints_set(s, 2026, 95) in
  let s = ints_set(s, 2027, 101) in
  let s = ints_set(s, 2028, 110) in
  let s = ints_set(s, 2029, 100) in
  let s = ints_set(s, 2030, 34) in
  let s = ints_set(s, 2031, 10) in
  let s = iterate(parse_step, 33, s, 32) in
  rec_vec(s, 15, 1);

fn run_v16(s: ints) -> ints =
  let s = reset_state(s) in
  let s = ints_set(s, 2000, 65) in
  let s = ints_set(s, 2001, 67) in
  let s = ints_set(s, 2002, 84) in
  let s = ints_set(s, 2003, 73) in
  let s = ints_set(s, 2004, 79) in
  let s = ints_set(s, 2005, 78) in
  let s = ints_set(s, 2006, 61) in
  let s = ints_set(s, 2007, 61) in
  let s = ints_set(s, 2008, 34) in
  let s = ints_set(s, 2009, 97) in
  let s = ints_set(s, 2010, 100) in
  let s = ints_set(s, 2011, 100) in
  let s = ints_set(s, 2012, 34) in
  let s = ints_set(s, 2013, 44) in
  let s = ints_set(s, 2014, 32) in
  let s = ints_set(s, 2015, 92) in
  let s = ints_set(s, 2016, 10) in
  let s = ints_set(s, 2017, 32) in
  let s = ints_set(s, 2018, 32) in
  let s = ints_set(s, 2019, 75) in
  let s = ints_set(s, 2020, 69) in
  let s = ints_set(s, 2021, 82) in
  let s = ints_set(s, 2022, 78) in
  let s = ints_set(s, 2023, 69) in
  let s = ints_set(s, 2024, 76) in
  let s = ints_set(s, 2025, 61) in
  let s = ints_set(s, 2026, 61) in
  let s = ints_set(s, 2027, 34) in
  let s = ints_set(s, 2028, 116) in
  let s = ints_set(s, 2029, 116) in
  let s = ints_set(s, 2030, 121) in
  let s = ints_set(s, 2031, 85) in
  let s = ints_set(s, 2032, 83) in
  let s = ints_set(s, 2033, 66) in
  let s = ints_set(s, 2034, 42) in
  let s = ints_set(s, 2035, 34) in
  let s = ints_set(s, 2036, 44) in
  let s = ints_set(s, 2037, 32) in
  let s = ints_set(s, 2038, 77) in
  let s = ints_set(s, 2039, 79) in
  let s = ints_set(s, 2040, 68) in
  let s = ints_set(s, 2041, 69) in
  let s = ints_set(s, 2042, 61) in
  let s = ints_set(s, 2043, 34) in
  let s = ints_set(s, 2044, 48) in
  let s = ints_set(s, 2045, 54) in
  let s = ints_set(s, 2046, 54) in
  let s = ints_set(s, 2047, 54) in
  let s = ints_set(s, 2048, 34) in
  let s = ints_set(s, 2049, 10) in
  let s = iterate(parse_step, 51, s, 50) in
  rec_vec(s, 16, 1);

fn run_v17(s: ints) -> ints =
  let s = reset_state(s) in
  let s = ints_set(s, 2000, 65) in
  let s = ints_set(s, 2001, 67) in
  let s = ints_set(s, 2002, 84) in
  let s = ints_set(s, 2003, 73) in
  let s = ints_set(s, 2004, 79) in
  let s = ints_set(s, 2005, 78) in
  let s = ints_set(s, 2006, 61) in
  let s = ints_set(s, 2007, 61) in
  let s = ints_set(s, 2008, 34) in
  let s = ints_set(s, 2009, 97) in
  let s = ints_set(s, 2010, 100) in
  let s = ints_set(s, 2011, 100) in
  let s = ints_set(s, 2012, 34) in
  let s = ints_set(s, 2013, 44) in
  let s = ints_set(s, 2014, 32) in
  let s = ints_set(s, 2015, 92) in
  let s = ints_set(s, 2016, 13) in
  let s = ints_set(s, 2017, 10) in
  let s = ints_set(s, 2018, 32) in
  let s = ints_set(s, 2019, 32) in
  let s = ints_set(s, 2020, 83) in
  let s = ints_set(s, 2021, 89) in
  let s = ints_set(s, 2022, 77) in
  let s = ints_set(s, 2023, 76) in
  let s = ints_set(s, 2024, 73) in
  let s = ints_set(s, 2025, 78) in
  let s = ints_set(s, 2026, 75) in
  let s = ints_set(s, 2027, 43) in
  let s = ints_set(s, 2028, 61) in
  let s = ints_set(s, 2029, 34) in
  let s = ints_set(s, 2030, 116) in
  let s = ints_set(s, 2031, 116) in
  let s = ints_set(s, 2032, 121) in
  let s = ints_set(s, 2033, 71) in
  let s = ints_set(s, 2034, 80) in
  let s = ints_set(s, 2035, 83) in
  let s = ints_set(s, 2036, 34) in
  let s = ints_set(s, 2037, 13) in
  let s = ints_set(s, 2038, 10) in
  let s = iterate(parse_step, 40, s, 39) in
  rec_vec(s, 17, 1);

fn run_v18(s: ints) -> ints =
  let s = reset_state(s) in
  let s = ints_set(s, 2000, 69) in
  let s = ints_set(s, 2001, 78) in
  let s = ints_set(s, 2002, 86) in
  let s = ints_set(s, 2003, 123) in
  let s = ints_set(s, 2004, 77) in
  let s = ints_set(s, 2005, 83) in
  let s = ints_set(s, 2006, 71) in
  let s = ints_set(s, 2007, 125) in
  let s = ints_set(s, 2008, 61) in
  let s = ints_set(s, 2009, 34) in
  let s = ints_set(s, 2010, 104) in
  let s = ints_set(s, 2011, 101) in
  let s = ints_set(s, 2012, 108) in
  let s = ints_set(s, 2013, 108) in
  let s = ints_set(s, 2014, 111) in
  let s = ints_set(s, 2015, 32) in
  let s = ints_set(s, 2016, 92) in
  let s = ints_set(s, 2017, 34) in
  let s = ints_set(s, 2018, 119) in
  let s = ints_set(s, 2019, 111) in
  let s = ints_set(s, 2020, 114) in
  let s = ints_set(s, 2021, 108) in
  let s = ints_set(s, 2022, 100) in
  let s = ints_set(s, 2023, 92) in
  let s = ints_set(s, 2024, 34) in
  let s = ints_set(s, 2025, 34) in
  let s = ints_set(s, 2026, 44) in
  let s = ints_set(s, 2027, 32) in
  let s = ints_set(s, 2028, 84) in
  let s = ints_set(s, 2029, 65) in
  let s = ints_set(s, 2030, 71) in
  let s = ints_set(s, 2031, 43) in
  let s = ints_set(s, 2032, 61) in
  let s = ints_set(s, 2033, 34) in
  let s = ints_set(s, 2034, 117) in
  let s = ints_set(s, 2035, 97) in
  let s = ints_set(s, 2036, 99) in
  let s = ints_set(s, 2037, 99) in
  let s = ints_set(s, 2038, 101) in
  let s = ints_set(s, 2039, 115) in
  let s = ints_set(s, 2040, 115) in
  let s = ints_set(s, 2041, 34) in
  let s = ints_set(s, 2042, 10) in
  let s = iterate(parse_step, 44, s, 43) in
  rec_vec(s, 18, 1);

fn run_v19(s: ints) -> ints =
  let s = reset_state(s) in
  let s = ints_set(s, 2000, 73) in
  let s = ints_set(s, 2001, 77) in
  let s = ints_set(s, 2002, 80) in
  let s = ints_set(s, 2003, 79) in
  let s = ints_set(s, 2004, 82) in
  let s = ints_set(s, 2005, 84) in
  let s = ints_set(s, 2006, 123) in
  let s = ints_set(s, 2007, 98) in
  let s = ints_set(s, 2008, 117) in
  let s = ints_set(s, 2009, 105) in
  let s = ints_set(s, 2010, 108) in
  let s = ints_set(s, 2011, 116) in
  let s = ints_set(s, 2012, 105) in
  let s = ints_set(s, 2013, 110) in
  let s = ints_set(s, 2014, 125) in
  let s = ints_set(s, 2015, 61) in
  let s = ints_set(s, 2016, 34) in
  let s = ints_set(s, 2017, 117) in
  let s = ints_set(s, 2018, 115) in
  let s = ints_set(s, 2019, 98) in
  let s = ints_set(s, 2020, 95) in
  let s = ints_set(s, 2021, 105) in
  let s = ints_set(s, 2022, 100) in
  let s = ints_set(s, 2023, 34) in
  let s = ints_set(s, 2024, 44) in
  let s = ints_set(s, 2025, 32) in
  let s = ints_set(s, 2026, 84) in
  let s = ints_set(s, 2027, 69) in
  let s = ints_set(s, 2028, 83) in
  let s = ints_set(s, 2029, 84) in
  let s = ints_set(s, 2030, 123) in
  let s = ints_set(s, 2031, 48) in
  let s = ints_set(s, 2032, 49) in
  let s = ints_set(s, 2033, 49) in
  let s = ints_set(s, 2034, 49) in
  let s = ints_set(s, 2035, 125) in
  let s = ints_set(s, 2036, 61) in
  let s = ints_set(s, 2037, 61) in
  let s = ints_set(s, 2038, 34) in
  let s = ints_set(s, 2039, 47) in
  let s = ints_set(s, 2040, 98) in
  let s = ints_set(s, 2041, 105) in
  let s = ints_set(s, 2042, 110) in
  let s = ints_set(s, 2043, 47) in
  let s = ints_set(s, 2044, 115) in
  let s = ints_set(s, 2045, 104) in
  let s = ints_set(s, 2046, 34) in
  let s = ints_set(s, 2047, 44) in
  let s = ints_set(s, 2048, 32) in
  let s = ints_set(s, 2049, 67) in
  let s = ints_set(s, 2050, 79) in
  let s = ints_set(s, 2051, 78) in
  let s = ints_set(s, 2052, 83) in
  let s = ints_set(s, 2053, 84) in
  let s = ints_set(s, 2054, 123) in
  let s = ints_set(s, 2055, 97) in
  let s = ints_set(s, 2056, 114) in
  let s = ints_set(s, 2057, 99) in
  let s = ints_set(s, 2058, 104) in
  let s = ints_set(s, 2059, 125) in
  let s = ints_set(s, 2060, 61) in
  let s = ints_set(s, 2061, 61) in
  let s = ints_set(s, 2062, 34) in
  let s = ints_set(s, 2063, 120) in
  let s = ints_set(s, 2064, 56) in
  let s = ints_set(s, 2065, 54) in
  let s = ints_set(s, 2066, 95) in
  let s = ints_set(s, 2067, 54) in
  let s = ints_set(s, 2068, 52) in
  let s = ints_set(s, 2069, 34) in
  let s = ints_set(s, 2070, 10) in
  let s = iterate(parse_step, 72, s, 71) in
  rec_vec(s, 19, 1);

fn run_v20(s: ints) -> ints =
  let s = reset_state(s) in
  let s = iterate(parse_step, 1, s, 0) in
  rec_vec(s, 20, 0);

fn run_v21(s: ints) -> ints =
  let s = reset_state(s) in
  let s = ints_set(s, 2000, 32) in
  let s = ints_set(s, 2001, 32) in
  let s = ints_set(s, 2002, 32) in
  let s = ints_set(s, 2003, 10) in
  let s = ints_set(s, 2004, 9) in
  let s = ints_set(s, 2005, 13) in
  let s = ints_set(s, 2006, 10) in
  let s = iterate(parse_step, 8, s, 7) in
  rec_vec(s, 21, 0);

fn run_v22(s: ints) -> ints =
  let s = reset_state(s) in
  let s = ints_set(s, 2000, 35) in
  let s = ints_set(s, 2001, 32) in
  let s = ints_set(s, 2002, 111) in
  let s = ints_set(s, 2003, 110) in
  let s = ints_set(s, 2004, 108) in
  let s = ints_set(s, 2005, 121) in
  let s = ints_set(s, 2006, 32) in
  let s = ints_set(s, 2007, 99) in
  let s = ints_set(s, 2008, 111) in
  let s = ints_set(s, 2009, 109) in
  let s = ints_set(s, 2010, 109) in
  let s = ints_set(s, 2011, 101) in
  let s = ints_set(s, 2012, 110) in
  let s = ints_set(s, 2013, 116) in
  let s = ints_set(s, 2014, 115) in
  let s = ints_set(s, 2015, 10) in
  let s = ints_set(s, 2016, 35) in
  let s = ints_set(s, 2017, 32) in
  let s = ints_set(s, 2018, 108) in
  let s = ints_set(s, 2019, 105) in
  let s = ints_set(s, 2020, 110) in
  let s = ints_set(s, 2021, 101) in
  let s = ints_set(s, 2022, 32) in
  let s = ints_set(s, 2023, 50) in
  let s = ints_set(s, 2024, 10) in
  let s = iterate(parse_step, 26, s, 25) in
  rec_vec(s, 22, 0);

fn run_v23(s: ints) -> ints =
  let s = reset_state(s) in
  let s = ints_set(s, 2000, 70) in
  let s = ints_set(s, 2001, 79) in
  let s = ints_set(s, 2002, 79) in
  let s = ints_set(s, 2003, 66) in
  let s = ints_set(s, 2004, 65) in
  let s = ints_set(s, 2005, 82) in
  let s = ints_set(s, 2006, 61) in
  let s = ints_set(s, 2007, 61) in
  let s = ints_set(s, 2008, 34) in
  let s = ints_set(s, 2009, 98) in
  let s = ints_set(s, 2010, 97) in
  let s = ints_set(s, 2011, 122) in
  let s = ints_set(s, 2012, 34) in
  let s = ints_set(s, 2013, 10) in
  let s = iterate(parse_step, 15, s, 14) in
  rec_vec(s, 23, 0);

fn run_v24(s: ints) -> ints =
  let s = reset_state(s) in
  let s = ints_set(s, 2000, 65) in
  let s = ints_set(s, 2001, 67) in
  let s = ints_set(s, 2002, 84) in
  let s = ints_set(s, 2003, 73) in
  let s = ints_set(s, 2004, 79) in
  let s = ints_set(s, 2005, 78) in
  let s = ints_set(s, 2006, 61) in
  let s = ints_set(s, 2007, 34) in
  let s = ints_set(s, 2008, 97) in
  let s = ints_set(s, 2009, 100) in
  let s = ints_set(s, 2010, 100) in
  let s = ints_set(s, 2011, 34) in
  let s = ints_set(s, 2012, 10) in
  let s = iterate(parse_step, 14, s, 13) in
  rec_vec(s, 24, 0);

fn run_v25(s: ints) -> ints =
  let s = reset_state(s) in
  let s = ints_set(s, 2000, 75) in
  let s = ints_set(s, 2001, 69) in
  let s = ints_set(s, 2002, 82) in
  let s = ints_set(s, 2003, 78) in
  let s = ints_set(s, 2004, 69) in
  let s = ints_set(s, 2005, 76) in
  let s = ints_set(s, 2006, 43) in
  let s = ints_set(s, 2007, 61) in
  let s = ints_set(s, 2008, 34) in
  let s = ints_set(s, 2009, 115) in
  let s = ints_set(s, 2010, 100) in
  let s = ints_set(s, 2011, 97) in
  let s = ints_set(s, 2012, 34) in
  let s = ints_set(s, 2013, 10) in
  let s = iterate(parse_step, 15, s, 14) in
  rec_vec(s, 25, 0);

fn run_v26(s: ints) -> ints =
  let s = reset_state(s) in
  let s = ints_set(s, 2000, 83) in
  let s = ints_set(s, 2001, 85) in
  let s = ints_set(s, 2002, 66) in
  let s = ints_set(s, 2003, 83) in
  let s = ints_set(s, 2004, 89) in
  let s = ints_set(s, 2005, 83) in
  let s = ints_set(s, 2006, 84) in
  let s = ints_set(s, 2007, 69) in
  let s = ints_set(s, 2008, 77) in
  let s = ints_set(s, 2009, 58) in
  let s = ints_set(s, 2010, 61) in
  let s = ints_set(s, 2011, 34) in
  let s = ints_set(s, 2012, 110) in
  let s = ints_set(s, 2013, 101) in
  let s = ints_set(s, 2014, 116) in
  let s = ints_set(s, 2015, 34) in
  let s = ints_set(s, 2016, 10) in
  let s = iterate(parse_step, 18, s, 17) in
  rec_vec(s, 26, 0);

fn run_v27(s: ints) -> ints =
  let s = reset_state(s) in
  let s = ints_set(s, 2000, 76) in
  let s = ints_set(s, 2001, 65) in
  let s = ints_set(s, 2002, 66) in
  let s = ints_set(s, 2003, 69) in
  let s = ints_set(s, 2004, 76) in
  let s = ints_set(s, 2005, 61) in
  let s = ints_set(s, 2006, 61) in
  let s = ints_set(s, 2007, 34) in
  let s = ints_set(s, 2008, 101) in
  let s = ints_set(s, 2009, 110) in
  let s = ints_set(s, 2010, 100) in
  let s = ints_set(s, 2011, 34) in
  let s = ints_set(s, 2012, 10) in
  let s = iterate(parse_step, 14, s, 13) in
  rec_vec(s, 27, 0);

fn run_v28(s: ints) -> ints =
  let s = reset_state(s) in
  let s = ints_set(s, 2000, 71) in
  let s = ints_set(s, 2001, 79) in
  let s = ints_set(s, 2002, 84) in
  let s = ints_set(s, 2003, 79) in
  let s = ints_set(s, 2004, 43) in
  let s = ints_set(s, 2005, 61) in
  let s = ints_set(s, 2006, 34) in
  let s = ints_set(s, 2007, 101) in
  let s = ints_set(s, 2008, 110) in
  let s = ints_set(s, 2009, 100) in
  let s = ints_set(s, 2010, 34) in
  let s = ints_set(s, 2011, 10) in
  let s = iterate(parse_step, 13, s, 12) in
  rec_vec(s, 28, 0);

fn run_v29(s: ints) -> ints =
  let s = reset_state(s) in
  let s = ints_set(s, 2000, 65) in
  let s = ints_set(s, 2001, 67) in
  let s = ints_set(s, 2002, 84) in
  let s = ints_set(s, 2003, 73) in
  let s = ints_set(s, 2004, 79) in
  let s = ints_set(s, 2005, 78) in
  let s = ints_set(s, 2006, 123) in
  let s = ints_set(s, 2007, 115) in
  let s = ints_set(s, 2008, 117) in
  let s = ints_set(s, 2009, 98) in
  let s = ints_set(s, 2010, 125) in
  let s = ints_set(s, 2011, 61) in
  let s = ints_set(s, 2012, 61) in
  let s = ints_set(s, 2013, 34) in
  let s = ints_set(s, 2014, 97) in
  let s = ints_set(s, 2015, 100) in
  let s = ints_set(s, 2016, 100) in
  let s = ints_set(s, 2017, 34) in
  let s = ints_set(s, 2018, 10) in
  let s = iterate(parse_step, 20, s, 19) in
  rec_vec(s, 29, 0);

fn run_v30(s: ints) -> ints =
  let s = reset_state(s) in
  let s = ints_set(s, 2000, 65) in
  let s = ints_set(s, 2001, 84) in
  let s = ints_set(s, 2002, 84) in
  let s = ints_set(s, 2003, 82) in
  let s = ints_set(s, 2004, 61) in
  let s = ints_set(s, 2005, 61) in
  let s = ints_set(s, 2006, 34) in
  let s = ints_set(s, 2007, 118) in
  let s = ints_set(s, 2008, 97) in
  let s = ints_set(s, 2009, 108) in
  let s = ints_set(s, 2010, 117) in
  let s = ints_set(s, 2011, 101) in
  let s = ints_set(s, 2012, 34) in
  let s = ints_set(s, 2013, 10) in
  let s = iterate(parse_step, 15, s, 14) in
  rec_vec(s, 30, 0);

fn run_v31(s: ints) -> ints =
  let s = reset_state(s) in
  let s = ints_set(s, 2000, 69) in
  let s = ints_set(s, 2001, 78) in
  let s = ints_set(s, 2002, 86) in
  let s = ints_set(s, 2003, 61) in
  let s = ints_set(s, 2004, 34) in
  let s = ints_set(s, 2005, 49) in
  let s = ints_set(s, 2006, 34) in
  let s = ints_set(s, 2007, 10) in
  let s = iterate(parse_step, 9, s, 8) in
  rec_vec(s, 31, 0);

fn run_v32(s: ints) -> ints =
  let s = reset_state(s) in
  let s = ints_set(s, 2000, 65) in
  let s = ints_set(s, 2001, 84) in
  let s = ints_set(s, 2002, 84) in
  let s = ints_set(s, 2003, 82) in
  let s = ints_set(s, 2004, 123) in
  let s = ints_set(s, 2005, 125) in
  let s = ints_set(s, 2006, 61) in
  let s = ints_set(s, 2007, 61) in
  let s = ints_set(s, 2008, 34) in
  let s = ints_set(s, 2009, 118) in
  let s = ints_set(s, 2010, 97) in
  let s = ints_set(s, 2011, 108) in
  let s = ints_set(s, 2012, 117) in
  let s = ints_set(s, 2013, 101) in
  let s = ints_set(s, 2014, 34) in
  let s = ints_set(s, 2015, 10) in
  let s = iterate(parse_step, 17, s, 16) in
  rec_vec(s, 32, 0);

fn run_v33(s: ints) -> ints =
  let s = reset_state(s) in
  let s = ints_set(s, 2000, 65) in
  let s = ints_set(s, 2001, 84) in
  let s = ints_set(s, 2002, 84) in
  let s = ints_set(s, 2003, 82) in
  let s = ints_set(s, 2004, 123) in
  let s = ints_set(s, 2005, 98) in
  let s = ints_set(s, 2006, 97) in
  let s = ints_set(s, 2007, 100) in
  let s = ints_set(s, 2008, 32) in
  let s = ints_set(s, 2009, 107) in
  let s = ints_set(s, 2010, 101) in
  let s = ints_set(s, 2011, 121) in
  let s = ints_set(s, 2012, 125) in
  let s = ints_set(s, 2013, 61) in
  let s = ints_set(s, 2014, 61) in
  let s = ints_set(s, 2015, 34) in
  let s = ints_set(s, 2016, 118) in
  let s = ints_set(s, 2017, 97) in
  let s = ints_set(s, 2018, 108) in
  let s = ints_set(s, 2019, 117) in
  let s = ints_set(s, 2020, 101) in
  let s = ints_set(s, 2021, 34) in
  let s = ints_set(s, 2022, 10) in
  let s = iterate(parse_step, 24, s, 23) in
  rec_vec(s, 33, 0);

fn run_v34(s: ints) -> ints =
  let s = reset_state(s) in
  let s = ints_set(s, 2000, 65) in
  let s = ints_set(s, 2001, 84) in
  let s = ints_set(s, 2002, 84) in
  let s = ints_set(s, 2003, 82) in
  let s = ints_set(s, 2004, 123) in
  let s = ints_set(s, 2005, 117) in
  let s = ints_set(s, 2006, 110) in
  let s = ints_set(s, 2007, 99) in
  let s = ints_set(s, 2008, 108) in
  let s = ints_set(s, 2009, 111) in
  let s = ints_set(s, 2010, 115) in
  let s = ints_set(s, 2011, 101) in
  let s = ints_set(s, 2012, 100) in
  let s = ints_set(s, 2013, 61) in
  let s = ints_set(s, 2014, 61) in
  let s = ints_set(s, 2015, 34) in
  let s = ints_set(s, 2016, 118) in
  let s = ints_set(s, 2017, 97) in
  let s = ints_set(s, 2018, 108) in
  let s = ints_set(s, 2019, 117) in
  let s = ints_set(s, 2020, 101) in
  let s = ints_set(s, 2021, 34) in
  let s = ints_set(s, 2022, 10) in
  let s = iterate(parse_step, 24, s, 23) in
  rec_vec(s, 34, 0);

fn run_v35(s: ints) -> ints =
  let s = reset_state(s) in
  let s = ints_set(s, 2000, 65) in
  let s = ints_set(s, 2001, 67) in
  let s = ints_set(s, 2002, 84) in
  let s = ints_set(s, 2003, 73) in
  let s = ints_set(s, 2004, 79) in
  let s = ints_set(s, 2005, 78) in
  let s = ints_set(s, 2006, 61) in
  let s = ints_set(s, 2007, 61) in
  let s = ints_set(s, 2008, 61) in
  let s = ints_set(s, 2009, 34) in
  let s = ints_set(s, 2010, 97) in
  let s = ints_set(s, 2011, 100) in
  let s = ints_set(s, 2012, 100) in
  let s = ints_set(s, 2013, 34) in
  let s = ints_set(s, 2014, 10) in
  let s = iterate(parse_step, 16, s, 15) in
  rec_vec(s, 35, 0);

fn run_v36(s: ints) -> ints =
  let s = reset_state(s) in
  let s = ints_set(s, 2000, 65) in
  let s = ints_set(s, 2001, 67) in
  let s = ints_set(s, 2002, 84) in
  let s = ints_set(s, 2003, 73) in
  let s = ints_set(s, 2004, 79) in
  let s = ints_set(s, 2005, 78) in
  let s = ints_set(s, 2006, 33) in
  let s = ints_set(s, 2007, 61) in
  let s = ints_set(s, 2008, 61) in
  let s = ints_set(s, 2009, 34) in
  let s = ints_set(s, 2010, 97) in
  let s = ints_set(s, 2011, 100) in
  let s = ints_set(s, 2012, 100) in
  let s = ints_set(s, 2013, 34) in
  let s = ints_set(s, 2014, 10) in
  let s = iterate(parse_step, 16, s, 15) in
  rec_vec(s, 36, 0);

fn run_v37(s: ints) -> ints =
  let s = reset_state(s) in
  let s = ints_set(s, 2000, 65) in
  let s = ints_set(s, 2001, 67) in
  let s = ints_set(s, 2002, 84) in
  let s = ints_set(s, 2003, 73) in
  let s = ints_set(s, 2004, 79) in
  let s = ints_set(s, 2005, 78) in
  let s = ints_set(s, 2006, 61) in
  let s = ints_set(s, 2007, 62) in
  let s = ints_set(s, 2008, 34) in
  let s = ints_set(s, 2009, 97) in
  let s = ints_set(s, 2010, 100) in
  let s = ints_set(s, 2011, 100) in
  let s = ints_set(s, 2012, 34) in
  let s = ints_set(s, 2013, 10) in
  let s = iterate(parse_step, 15, s, 14) in
  rec_vec(s, 37, 0);

fn run_v38(s: ints) -> ints =
  let s = reset_state(s) in
  let s = ints_set(s, 2000, 65) in
  let s = ints_set(s, 2001, 67) in
  let s = ints_set(s, 2002, 84) in
  let s = ints_set(s, 2003, 73) in
  let s = ints_set(s, 2004, 79) in
  let s = ints_set(s, 2005, 78) in
  let s = ints_set(s, 2006, 61) in
  let s = ints_set(s, 2007, 61) in
  let s = ints_set(s, 2008, 34) in
  let s = ints_set(s, 2009, 117) in
  let s = ints_set(s, 2010, 110) in
  let s = ints_set(s, 2011, 116) in
  let s = ints_set(s, 2012, 101) in
  let s = ints_set(s, 2013, 114) in
  let s = ints_set(s, 2014, 109) in
  let s = ints_set(s, 2015, 105) in
  let s = ints_set(s, 2016, 110) in
  let s = ints_set(s, 2017, 97) in
  let s = ints_set(s, 2018, 116) in
  let s = ints_set(s, 2019, 101) in
  let s = ints_set(s, 2020, 100) in
  let s = ints_set(s, 2021, 10) in
  let s = iterate(parse_step, 23, s, 22) in
  rec_vec(s, 38, 0);

fn run_v39(s: ints) -> ints =
  let s = reset_state(s) in
  let s = ints_set(s, 2000, 65) in
  let s = ints_set(s, 2001, 67) in
  let s = ints_set(s, 2002, 84) in
  let s = ints_set(s, 2003, 73) in
  let s = ints_set(s, 2004, 79) in
  let s = ints_set(s, 2005, 78) in
  let s = ints_set(s, 2006, 61) in
  let s = ints_set(s, 2007, 61) in
  let s = ints_set(s, 2008, 117) in
  let s = ints_set(s, 2009, 110) in
  let s = ints_set(s, 2010, 113) in
  let s = ints_set(s, 2011, 117) in
  let s = ints_set(s, 2012, 111) in
  let s = ints_set(s, 2013, 116) in
  let s = ints_set(s, 2014, 101) in
  let s = ints_set(s, 2015, 100) in
  let s = ints_set(s, 2016, 10) in
  let s = iterate(parse_step, 18, s, 17) in
  rec_vec(s, 39, 0);

fn run_v40(s: ints) -> ints =
  let s = reset_state(s) in
  let s = ints_set(s, 2000, 65) in
  let s = ints_set(s, 2001, 67) in
  let s = ints_set(s, 2002, 84) in
  let s = ints_set(s, 2003, 73) in
  let s = ints_set(s, 2004, 79) in
  let s = ints_set(s, 2005, 78) in
  let s = ints_set(s, 2006, 61) in
  let s = ints_set(s, 2007, 61) in
  let s = ints_set(s, 2008, 34) in
  let s = ints_set(s, 2009, 97) in
  let s = ints_set(s, 2010, 100) in
  let s = ints_set(s, 2011, 100) in
  let s = ints_set(s, 2012, 34) in
  let s = ints_set(s, 2013, 32) in
  let s = ints_set(s, 2014, 101) in
  let s = ints_set(s, 2015, 120) in
  let s = ints_set(s, 2016, 116) in
  let s = ints_set(s, 2017, 114) in
  let s = ints_set(s, 2018, 97) in
  let s = ints_set(s, 2019, 10) in
  let s = iterate(parse_step, 21, s, 20) in
  rec_vec(s, 40, 0);

fn run_v41(s: ints) -> ints =
  let s = reset_state(s) in
  let s = ints_set(s, 2000, 44) in
  let s = ints_set(s, 2001, 32) in
  let s = ints_set(s, 2002, 65) in
  let s = ints_set(s, 2003, 67) in
  let s = ints_set(s, 2004, 84) in
  let s = ints_set(s, 2005, 73) in
  let s = ints_set(s, 2006, 79) in
  let s = ints_set(s, 2007, 78) in
  let s = ints_set(s, 2008, 61) in
  let s = ints_set(s, 2009, 61) in
  let s = ints_set(s, 2010, 34) in
  let s = ints_set(s, 2011, 97) in
  let s = ints_set(s, 2012, 100) in
  let s = ints_set(s, 2013, 100) in
  let s = ints_set(s, 2014, 34) in
  let s = ints_set(s, 2015, 10) in
  let s = iterate(parse_step, 17, s, 16) in
  rec_vec(s, 41, 0);

fn run_v42(s: ints) -> ints =
  let s = reset_state(s) in
  let s = ints_set(s, 2000, 65) in
  let s = ints_set(s, 2001, 67) in
  let s = ints_set(s, 2002, 84) in
  let s = ints_set(s, 2003, 73) in
  let s = ints_set(s, 2004, 79) in
  let s = ints_set(s, 2005, 78) in
  let s = ints_set(s, 2006, 61) in
  let s = ints_set(s, 2007, 61) in
  let s = ints_set(s, 2008, 34) in
  let s = ints_set(s, 2009, 97) in
  let s = ints_set(s, 2010, 100) in
  let s = ints_set(s, 2011, 100) in
  let s = ints_set(s, 2012, 34) in
  let s = ints_set(s, 2013, 44) in
  let s = ints_set(s, 2014, 10) in
  let s = iterate(parse_step, 16, s, 15) in
  rec_vec(s, 42, 0);

fn run_v43(s: ints) -> ints =
  let s = reset_state(s) in
  let s = ints_set(s, 2000, 65) in
  let s = ints_set(s, 2001, 67) in
  let s = ints_set(s, 2002, 84) in
  let s = ints_set(s, 2003, 73) in
  let s = ints_set(s, 2004, 79) in
  let s = ints_set(s, 2005, 78) in
  let s = ints_set(s, 2006, 61) in
  let s = ints_set(s, 2007, 61) in
  let s = ints_set(s, 2008, 34) in
  let s = ints_set(s, 2009, 97) in
  let s = ints_set(s, 2010, 100) in
  let s = ints_set(s, 2011, 100) in
  let s = ints_set(s, 2012, 34) in
  let s = ints_set(s, 2013, 44) in
  let s = ints_set(s, 2014, 32) in
  let s = ints_set(s, 2015, 44) in
  let s = ints_set(s, 2016, 10) in
  let s = iterate(parse_step, 18, s, 17) in
  rec_vec(s, 43, 0);

fn run_v44(s: ints) -> ints =
  let s = reset_state(s) in
  let s = ints_set(s, 2000, 65) in
  let s = ints_set(s, 2001, 67) in
  let s = ints_set(s, 2002, 84) in
  let s = ints_set(s, 2003, 73) in
  let s = ints_set(s, 2004, 79) in
  let s = ints_set(s, 2005, 78) in
  let s = ints_set(s, 2006, 61) in
  let s = ints_set(s, 2007, 61) in
  let s = ints_set(s, 2008, 34) in
  let s = ints_set(s, 2009, 97) in
  let s = ints_set(s, 2010, 100) in
  let s = ints_set(s, 2011, 100) in
  let s = ints_set(s, 2012, 34) in
  let s = ints_set(s, 2013, 32) in
  let s = ints_set(s, 2014, 92) in
  let s = ints_set(s, 2015, 120) in
  let s = ints_set(s, 2016, 10) in
  let s = iterate(parse_step, 18, s, 17) in
  rec_vec(s, 44, 0);

fn run_v45(s: ints) -> ints =
  let s = reset_state(s) in
  let s = ints_set(s, 2000, 65) in
  let s = ints_set(s, 2001, 67) in
  let s = ints_set(s, 2002, 84) in
  let s = ints_set(s, 2003, 73) in
  let s = ints_set(s, 2004, 79) in
  let s = ints_set(s, 2005, 78) in
  let s = ints_set(s, 2006, 61) in
  let s = ints_set(s, 2007, 61) in
  let s = ints_set(s, 2008, 34) in
  let s = ints_set(s, 2009, 97) in
  let s = ints_set(s, 2010, 100) in
  let s = ints_set(s, 2011, 100) in
  let s = ints_set(s, 2012, 34) in
  let s = ints_set(s, 2013, 0) in
  let s = ints_set(s, 2014, 10) in
  let s = iterate(parse_step, 16, s, 15) in
  rec_vec(s, 45, 0);

fn run_v46(s: ints) -> ints =
  let s = reset_state(s) in
  let s = ints_set(s, 2000, 65) in
  let s = ints_set(s, 2001, 67) in
  let s = ints_set(s, 2002, 84) in
  let s = ints_set(s, 2003, 73) in
  let s = ints_set(s, 2004, 79) in
  let s = ints_set(s, 2005, 78) in
  let s = ints_set(s, 2006, 61) in
  let s = ints_set(s, 2007, 61) in
  let s = ints_set(s, 2008, 34) in
  let s = ints_set(s, 2009, 97) in
  let s = ints_set(s, 2010, 100) in
  let s = ints_set(s, 2011, 100) in
  let s = ints_set(s, 2012, 34) in
  let s = ints_set(s, 2013, 13) in
  let s = ints_set(s, 2014, 75) in
  let s = ints_set(s, 2015, 69) in
  let s = ints_set(s, 2016, 82) in
  let s = ints_set(s, 2017, 78) in
  let s = ints_set(s, 2018, 69) in
  let s = ints_set(s, 2019, 76) in
  let s = ints_set(s, 2020, 61) in
  let s = ints_set(s, 2021, 61) in
  let s = ints_set(s, 2022, 34) in
  let s = ints_set(s, 2023, 115) in
  let s = ints_set(s, 2024, 100) in
  let s = ints_set(s, 2025, 97) in
  let s = ints_set(s, 2026, 34) in
  let s = ints_set(s, 2027, 10) in
  let s = iterate(parse_step, 29, s, 28) in
  rec_vec(s, 46, 0);

fn run_v47(s: ints) -> ints =
  let s = reset_state(s) in
  let s = ints_set(s, 2000, 69) in
  let s = ints_set(s, 2001, 78) in
  let s = ints_set(s, 2002, 86) in
  let s = ints_set(s, 2003, 123) in
  let s = ints_set(s, 2004, 76) in
  let s = ints_set(s, 2005, 79) in
  let s = ints_set(s, 2006, 78) in
  let s = ints_set(s, 2007, 71) in
  let s = ints_set(s, 2008, 125) in
  let s = ints_set(s, 2009, 61) in
  let s = ints_set(s, 2010, 34) in
  let s = ints_set(s, 2011, 97) in
  let s = ints_set(s, 2012, 97) in
  let s = ints_set(s, 2013, 97) in
  let s = ints_set(s, 2014, 97) in
  let s = ints_set(s, 2015, 97) in
  let s = ints_set(s, 2016, 97) in
  let s = ints_set(s, 2017, 97) in
  let s = ints_set(s, 2018, 97) in
  let s = ints_set(s, 2019, 97) in
  let s = ints_set(s, 2020, 97) in
  let s = ints_set(s, 2021, 97) in
  let s = ints_set(s, 2022, 97) in
  let s = ints_set(s, 2023, 97) in
  let s = ints_set(s, 2024, 97) in
  let s = ints_set(s, 2025, 97) in
  let s = ints_set(s, 2026, 97) in
  let s = ints_set(s, 2027, 97) in
  let s = ints_set(s, 2028, 97) in
  let s = ints_set(s, 2029, 97) in
  let s = ints_set(s, 2030, 97) in
  let s = ints_set(s, 2031, 97) in
  let s = ints_set(s, 2032, 97) in
  let s = ints_set(s, 2033, 97) in
  let s = ints_set(s, 2034, 97) in
  let s = ints_set(s, 2035, 97) in
  let s = ints_set(s, 2036, 97) in
  let s = ints_set(s, 2037, 97) in
  let s = ints_set(s, 2038, 97) in
  let s = ints_set(s, 2039, 97) in
  let s = ints_set(s, 2040, 97) in
  let s = ints_set(s, 2041, 97) in
  let s = ints_set(s, 2042, 97) in
  let s = ints_set(s, 2043, 97) in
  let s = ints_set(s, 2044, 97) in
  let s = ints_set(s, 2045, 97) in
  let s = ints_set(s, 2046, 97) in
  let s = ints_set(s, 2047, 97) in
  let s = ints_set(s, 2048, 97) in
  let s = ints_set(s, 2049, 97) in
  let s = ints_set(s, 2050, 97) in
  let s = ints_set(s, 2051, 97) in
  let s = ints_set(s, 2052, 97) in
  let s = ints_set(s, 2053, 97) in
  let s = ints_set(s, 2054, 97) in
  let s = ints_set(s, 2055, 97) in
  let s = ints_set(s, 2056, 97) in
  let s = ints_set(s, 2057, 97) in
  let s = ints_set(s, 2058, 97) in
  let s = ints_set(s, 2059, 97) in
  let s = ints_set(s, 2060, 97) in
  let s = ints_set(s, 2061, 97) in
  let s = ints_set(s, 2062, 97) in
  let s = ints_set(s, 2063, 97) in
  let s = ints_set(s, 2064, 97) in
  let s = ints_set(s, 2065, 97) in
  let s = ints_set(s, 2066, 97) in
  let s = ints_set(s, 2067, 97) in
  let s = ints_set(s, 2068, 97) in
  let s = ints_set(s, 2069, 97) in
  let s = ints_set(s, 2070, 97) in
  let s = ints_set(s, 2071, 97) in
  let s = ints_set(s, 2072, 97) in
  let s = ints_set(s, 2073, 97) in
  let s = ints_set(s, 2074, 97) in
  let s = ints_set(s, 2075, 97) in
  let s = ints_set(s, 2076, 97) in
  let s = ints_set(s, 2077, 97) in
  let s = ints_set(s, 2078, 97) in
  let s = ints_set(s, 2079, 97) in
  let s = ints_set(s, 2080, 97) in
  let s = ints_set(s, 2081, 97) in
  let s = ints_set(s, 2082, 97) in
  let s = ints_set(s, 2083, 97) in
  let s = ints_set(s, 2084, 97) in
  let s = ints_set(s, 2085, 97) in
  let s = ints_set(s, 2086, 97) in
  let s = ints_set(s, 2087, 97) in
  let s = ints_set(s, 2088, 97) in
  let s = ints_set(s, 2089, 97) in
  let s = ints_set(s, 2090, 97) in
  let s = ints_set(s, 2091, 97) in
  let s = ints_set(s, 2092, 97) in
  let s = ints_set(s, 2093, 97) in
  let s = ints_set(s, 2094, 97) in
  let s = ints_set(s, 2095, 97) in
  let s = ints_set(s, 2096, 97) in
  let s = ints_set(s, 2097, 97) in
  let s = ints_set(s, 2098, 97) in
  let s = ints_set(s, 2099, 97) in
  let s = ints_set(s, 2100, 97) in
  let s = ints_set(s, 2101, 97) in
  let s = ints_set(s, 2102, 97) in
  let s = ints_set(s, 2103, 97) in
  let s = ints_set(s, 2104, 97) in
  let s = ints_set(s, 2105, 97) in
  let s = ints_set(s, 2106, 97) in
  let s = ints_set(s, 2107, 97) in
  let s = ints_set(s, 2108, 97) in
  let s = ints_set(s, 2109, 97) in
  let s = ints_set(s, 2110, 97) in
  let s = ints_set(s, 2111, 97) in
  let s = ints_set(s, 2112, 97) in
  let s = ints_set(s, 2113, 97) in
  let s = ints_set(s, 2114, 97) in
  let s = ints_set(s, 2115, 97) in
  let s = ints_set(s, 2116, 97) in
  let s = ints_set(s, 2117, 97) in
  let s = ints_set(s, 2118, 97) in
  let s = ints_set(s, 2119, 97) in
  let s = ints_set(s, 2120, 97) in
  let s = ints_set(s, 2121, 97) in
  let s = ints_set(s, 2122, 97) in
  let s = ints_set(s, 2123, 97) in
  let s = ints_set(s, 2124, 97) in
  let s = ints_set(s, 2125, 97) in
  let s = ints_set(s, 2126, 97) in
  let s = ints_set(s, 2127, 97) in
  let s = ints_set(s, 2128, 97) in
  let s = ints_set(s, 2129, 97) in
  let s = ints_set(s, 2130, 97) in
  let s = ints_set(s, 2131, 97) in
  let s = ints_set(s, 2132, 97) in
  let s = ints_set(s, 2133, 97) in
  let s = ints_set(s, 2134, 97) in
  let s = ints_set(s, 2135, 97) in
  let s = ints_set(s, 2136, 97) in
  let s = ints_set(s, 2137, 97) in
  let s = ints_set(s, 2138, 97) in
  let s = ints_set(s, 2139, 97) in
  let s = ints_set(s, 2140, 97) in
  let s = ints_set(s, 2141, 97) in
  let s = ints_set(s, 2142, 97) in
  let s = ints_set(s, 2143, 97) in
  let s = ints_set(s, 2144, 97) in
  let s = ints_set(s, 2145, 97) in
  let s = ints_set(s, 2146, 97) in
  let s = ints_set(s, 2147, 97) in
  let s = ints_set(s, 2148, 97) in
  let s = ints_set(s, 2149, 97) in
  let s = ints_set(s, 2150, 97) in
  let s = ints_set(s, 2151, 34) in
  let s = ints_set(s, 2152, 10) in
  let s = iterate(parse_step, 154, s, 153) in
  rec_vec(s, 47, 0);

fn main(s: ints) -> ints =
  let s = ints_set(s, 0, 1430537558) in
  let s = ints_set(s, 1, 0) in
  let s = ints_set(s, 2, 0) in
  let s = ints_set(s, 3, 0) in
  let s = ints_set(s, 4, 0) in
  let s = run_v0(s) in
  let s = run_v1(s) in
  let s = run_v2(s) in
  let s = run_v3(s) in
  let s = run_v4(s) in
  let s = run_v5(s) in
  let s = run_v6(s) in
  let s = run_v7(s) in
  let s = run_v8(s) in
  let s = run_v9(s) in
  let s = run_v10(s) in
  let s = run_v11(s) in
  let s = run_v12(s) in
  let s = run_v13(s) in
  let s = run_v14(s) in
  let s = run_v15(s) in
  let s = run_v16(s) in
  let s = run_v17(s) in
  let s = run_v18(s) in
  let s = run_v19(s) in
  let s = run_v20(s) in
  let s = run_v21(s) in
  let s = run_v22(s) in
  let s = run_v23(s) in
  let s = run_v24(s) in
  let s = run_v25(s) in
  let s = run_v26(s) in
  let s = run_v27(s) in
  let s = run_v28(s) in
  let s = run_v29(s) in
  let s = run_v30(s) in
  let s = run_v31(s) in
  let s = run_v32(s) in
  let s = run_v33(s) in
  let s = run_v34(s) in
  let s = run_v35(s) in
  let s = run_v36(s) in
  let s = run_v37(s) in
  let s = run_v38(s) in
  let s = run_v39(s) in
  let s = run_v40(s) in
  let s = run_v41(s) in
  let s = run_v42(s) in
  let s = run_v43(s) in
  let s = run_v44(s) in
  let s = run_v45(s) in
  let s = run_v46(s) in
  let s = run_v47(s) in
  let p = ints_get(s, 1, 0) in
  let f = ints_get(s, 2, 0) in
  let t = ints_get(s, 3, 0) in
  let all_ok = p == t ? (f == 0 ? 1 : 0) : 0 in
  let s = ints_set(s, 4, all_ok) in
  s;
