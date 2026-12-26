// Pure-GS zero-libc validator for KiCad .kicad_pcb / .kicad_sch S-expression headers.
// Validates root token (kicad_pcb / kicad_sch), required (version YYYYMMDD) with
// year 2010..2035 / month 01..12 / day 01..31, required (generator <atom|"str">),
// balanced parentheses with max depth <= 32, quoted strings with \" and \\ escapes,
// and no trailing non-whitespace bytes after root ')'.
// Strict linear s:ints, flat iterate, no nested iterate, no bit-31 shifts, no libc.
// Output slots: [0..43] per-check flags (1=PASS), [60]=passed, [61]=total (44).
// Scratch slots:
//   70=len, 71=depth, 72=instr, 73=esc, 74=err, 75=rclosed, 76=hver, 77=hgen,
//   78=valid, 79=mode, 80=kidx, 81=vdig, 82=vy, 83=vm, 84=vd, 85=glen,
//   86=gesc, 87=kkind
// Input buffer: slots 100..355 (up to 256 bytes).

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn is_ws(c:int) -> int = (c == 32 || c == 9 || c == 10 || c == 13) ? 1 : 0;
fn is_digit(c:int) -> int = (c >= 48 && c <= 57) ? 1 : 0;
fn is_atom_ch(c:int) -> int = (c > 32 && c < 127 && c != 40 && c != 41 && c != 34) ? 1 : 0;

fn ver_ok(d:int, y:int, m:int, dy:int) -> int =
  (d == 8 && y >= 2010 && y <= 2035 && m >= 1 && m <= 12 && dy >= 1 && dy <= 31) ? 1 : 0;

fn exp_root(idx:int, kind:int) -> int =
  idx == 0 ? 107 :
  idx == 1 ? 105 :
  idx == 2 ? 99 :
  idx == 3 ? 97 :
  idx == 4 ? 100 :
  idx == 5 ? 95 :
  idx == 6 ? (kind == 1 ? 112 : 115) :
  idx == 7 ? 99 :
  idx == 8 ? (kind == 1 ? 98 : 104) :
  0;

fn exp_ver(idx:int) -> int =
  idx == 0 ? 118 :
  idx == 1 ? 101 :
  idx == 2 ? 114 :
  idx == 3 ? 115 :
  idx == 4 ? 105 :
  idx == 5 ? 111 :
  idx == 6 ? 110 :
  0;

fn exp_gen(idx:int) -> int =
  idx == 0 ? 103 :
  idx == 1 ? 101 :
  idx == 2 ? 110 :
  idx == 3 ? 101 :
  idx == 4 ? 114 :
  idx == 5 ? 97 :
  idx == 6 ? 116 :
  idx == 7 ? 111 :
  idx == 8 ? 114 :
  0;

fn set_state(s:ints, depth:int, instr:int, esc:int, err:int, rclosed:int,
             hver:int, hgen:int, mode:int, kidx:int, vdig:int,
             vy:int, vm:int, vd:int, glen:int, gesc:int, kkind:int) -> ints =
  let s1 = w(s, 71, depth) in
  let s2 = w(s1, 72, instr) in
  let s3 = w(s2, 73, esc) in
  let s4 = w(s3, 74, err) in
  let s5 = w(s4, 75, rclosed) in
  let s6 = w(s5, 76, hver) in
  let s7 = w(s6, 77, hgen) in
  let s8 = w(s7, 79, mode) in
  let s9 = w(s8, 80, kidx) in
  let s10 = w(s9, 81, vdig) in
  let s11 = w(s10, 82, vy) in
  let s12 = w(s11, 83, vm) in
  let s13 = w(s12, 84, vd) in
  let s14 = w(s13, 85, glen) in
  let s15 = w(s14, 86, gesc) in
  w(s15, 87, kkind);

fn step_byte(s:ints, pos:int) -> ints =
  let len = r(s, 70) in
  let depth = r(s, 71) in
  let instr = r(s, 72) in
  let esc = r(s, 73) in
  let err = r(s, 74) in
  let rclosed = r(s, 75) in
  let hver = r(s, 76) in
  let hgen = r(s, 77) in
  let mode = r(s, 79) in
  let kidx = r(s, 80) in
  let vdig = r(s, 81) in
  let vy = r(s, 82) in
  let vm = r(s, 83) in
  let vd = r(s, 84) in
  let glen = r(s, 85) in
  let gesc = r(s, 86) in
  let kkind = r(s, 87) in
  let active = (err == 0 && pos < len) ? 1 : 0 in
  let c = active == 1 ? r(s, 100 + pos) : 0 in
  let ws = is_ws(c) in
  let dg = is_digit(c) in
  let ac = is_atom_ch(c) in

  let m0_ok_open = (mode == 0 && c == 40) ? 1 : 0 in
  let m0_err = (mode == 0 && ws == 0 && c != 40) ? 1 : 0 in

  let m1_p6 = (mode == 1 && kidx == 6 && c == 112) ? 1 : 0 in
  let m1_s6 = (mode == 1 && kidx == 6 && c == 115) ? 1 : 0 in
  let m1_mid = (mode == 1 && kidx < 9 && kidx != 6 && c == exp_root(kidx, kkind)) ? 1 : 0 in
  let m1_match = (m1_p6 == 1 || m1_s6 == 1 || m1_mid == 1) ? 1 : 0 in
  let m1_end_ws = (mode == 1 && kidx == 9 && ws == 1) ? 1 : 0 in
  let m1_end_cp = (mode == 1 && kidx == 9 && c == 41) ? 1 : 0 in
  let m1_err = (mode == 1 && m1_match == 0 && m1_end_ws == 0 && m1_end_cp == 0) ? 1 : 0 in

  let m2_str = (mode == 2 && instr == 1) ? 1 : 0 in
  let m2_str_esc_end = (m2_str == 1 && esc == 1) ? 1 : 0 in
  let m2_str_esc_start = (m2_str == 1 && esc == 0 && c == 92) ? 1 : 0 in
  let m2_str_close = (m2_str == 1 && esc == 0 && c == 34) ? 1 : 0 in
  let m2_str_ok_ch = (m2_str == 1 && esc == 0 && c != 92 && c != 34 && ((c >= 32 && c <= 126) || c == 9 || c == 10 || c == 13)) ? 1 : 0 in
  let m2_str_err = (m2_str == 1 && m2_str_esc_end == 0 && m2_str_esc_start == 0 && m2_str_close == 0 && m2_str_ok_ch == 0) ? 1 : 0 in

  let m2_raw = (mode == 2 && instr == 0) ? 1 : 0 in
  let m2_open_str = (m2_raw == 1 && c == 34) ? 1 : 0 in
  let m2_lp = (m2_raw == 1 && c == 40) ? 1 : 0 in
  let m2_lp_ovf = (m2_lp == 1 && depth >= 32) ? 1 : 0 in
  let m2_lp_d2 = (m2_lp == 1 && depth == 1) ? 1 : 0 in
  let m2_lp_ok = (m2_lp == 1 && depth < 32 && depth != 1) ? 1 : 0 in
  let m2_rp = (m2_raw == 1 && c == 41) ? 1 : 0 in
  let m2_rp_err = (m2_rp == 1 && depth == 0) ? 1 : 0 in
  let m2_rp_root = (m2_rp == 1 && depth == 1) ? 1 : 0 in
  let m2_rp_ok = (m2_rp == 1 && depth > 1) ? 1 : 0 in
  let m2_bad_ch = (m2_raw == 1 && c != 34 && c != 40 && c != 41 && ws == 0 && ac == 0) ? 1 : 0 in

  let m12_v = (mode == 12 && c == 118) ? 1 : 0 in
  let m12_g = (mode == 12 && c == 103) ? 1 : 0 in
  let m12_lp = (mode == 12 && c == 40) ? 1 : 0 in
  let m12_rp = (mode == 12 && c == 41) ? 1 : 0 in
  let m12_q = (mode == 12 && c == 34) ? 1 : 0 in
  let m12_ok = (mode == 12 && m12_v == 0 && m12_g == 0 && m12_lp == 0 && m12_rp == 0 && m12_q == 0 && (ws == 1 || ac == 1)) ? 1 : 0 in
  let m12_err = (mode == 12 && m12_v == 0 && m12_g == 0 && m12_lp == 0 && m12_rp == 0 && m12_q == 0 && ws == 0 && ac == 0) ? 1 : 0 in

  let m3_ver = (mode == 3 && kkind == 3) ? 1 : 0 in
  let m3_ver_m = (m3_ver == 1 && kidx < 7 && c == exp_ver(kidx)) ? 1 : 0 in
  let m3_ver_end_ws = (m3_ver == 1 && kidx == 7 && ws == 1) ? 1 : 0 in
  let m3_ver_end_cp = (m3_ver == 1 && kidx == 7 && c == 41) ? 1 : 0 in
  let m3_ver_div = (m3_ver == 1 && m3_ver_m == 0 && m3_ver_end_ws == 0 && m3_ver_end_cp == 0) ? 1 : 0 in

  let m3_gen = (mode == 3 && kkind == 4) ? 1 : 0 in
  let m3_gen_m = (m3_gen == 1 && kidx < 9 && c == exp_gen(kidx)) ? 1 : 0 in
  let m3_gen_end_ws = (m3_gen == 1 && kidx == 9 && ws == 1) ? 1 : 0 in
  let m3_gen_end_cp = (m3_gen == 1 && kidx == 9 && c == 41) ? 1 : 0 in
  let m3_gen_div = (m3_gen == 1 && m3_gen_m == 0 && m3_gen_end_ws == 0 && m3_gen_end_cp == 0) ? 1 : 0 in

  let m3_div = (m3_ver_div == 1 || m3_gen_div == 1) ? 1 : 0 in
  let m3_div_lp = (m3_div == 1 && c == 40) ? 1 : 0 in
  let m3_div_rp = (m3_div == 1 && c == 41) ? 1 : 0 in
  let m3_div_q = (m3_div == 1 && c == 34) ? 1 : 0 in
  let m3_div_bad = (m3_div == 1 && c != 40 && c != 41 && c != 34 && ws == 0 && ac == 0) ? 1 : 0 in

  let m4_dg = (mode == 4 && dg == 1) ? 1 : 0 in
  let m4_err = (mode == 4 && ws == 0 && dg == 0) ? 1 : 0 in

  let m5_dg_ok = (mode == 5 && dg == 1 && vdig < 8) ? 1 : 0 in
  let m5_dg_ovf = (mode == 5 && dg == 1 && vdig >= 8) ? 1 : 0 in
  let m5_ws = (mode == 5 && ws == 1) ? 1 : 0 in
  let m5_cp = (mode == 5 && c == 41) ? 1 : 0 in
  let m5_vvalid = ver_ok(vdig, vy, vm, vd) in
  let m5_ws_ok = (m5_ws == 1 && m5_vvalid == 1) ? 1 : 0 in
  let m5_ws_err = (m5_ws == 1 && m5_vvalid == 0) ? 1 : 0 in
  let m5_cp_ok = (m5_cp == 1 && m5_vvalid == 1) ? 1 : 0 in
  let m5_cp_err = (m5_cp == 1 && m5_vvalid == 0) ? 1 : 0 in
  let m5_bad = (mode == 5 && dg == 0 && ws == 0 && c != 41) ? 1 : 0 in

  let m6_cp = (mode == 6 && c == 41) ? 1 : 0 in
  let m6_err = (mode == 6 && ws == 0 && c != 41) ? 1 : 0 in

  let m7_q = (mode == 7 && c == 34) ? 1 : 0 in
  let m7_ac = (mode == 7 && ac == 1) ? 1 : 0 in
  let m7_err = (mode == 7 && ws == 0 && c != 34 && ac == 0) ? 1 : 0 in

  let m8_ws = (mode == 8 && ws == 1) ? 1 : 0 in
  let m8_cp = (mode == 8 && c == 41) ? 1 : 0 in
  let m8_err = (mode == 8 && ac == 0 && ws == 0 && c != 41) ? 1 : 0 in

  let m9_esc_end = (mode == 9 && gesc == 1) ? 1 : 0 in
  let m9_esc_start = (mode == 9 && gesc == 0 && c == 92) ? 1 : 0 in
  let m9_q = (mode == 9 && gesc == 0 && c == 34) ? 1 : 0 in
  let m9_q_ok = (m9_q == 1 && glen > 0) ? 1 : 0 in
  let m9_q_err = (m9_q == 1 && glen == 0) ? 1 : 0 in
  let m9_ok_ch = (mode == 9 && gesc == 0 && c != 92 && c != 34 && c >= 32 && c <= 126) ? 1 : 0 in
  let m9_err = (mode == 9 && m9_esc_end == 0 && m9_esc_start == 0 && m9_q == 0 && m9_ok_ch == 0) ? 1 : 0 in

  let m10_cp = (mode == 10 && c == 41) ? 1 : 0 in
  let m10_err = (mode == 10 && ws == 0 && c != 41) ? 1 : 0 in

  let m11_err = (mode == 11 && ws == 0) ? 1 : 0 in

  let n_err =
    m0_err == 1 ? 1 :
    m1_err == 1 ? 2 :
    (m3_ver_end_cp == 1 || m4_err == 1 || m5_dg_ovf == 1 || m5_bad == 1) ? 3 :
    (m5_ws_err == 1 || m5_cp_err == 1 || m6_err == 1) ? 4 :
    (m3_gen_end_cp == 1 || m7_err == 1 || m8_err == 1) ? 5 :
    (m9_q_err == 1 || m9_err == 1 || m10_err == 1) ? 6 :
    m2_str_err == 1 ? 7 :
    m2_lp_ovf == 1 ? 8 :
    m2_rp_err == 1 ? 9 :
    (m2_bad_ch == 1 || m12_err == 1 || m3_div_bad == 1) ? 10 :
    m11_err == 1 ? 11 :
    err in

  let n_depth =
    m0_ok_open == 1 ? 1 :
    m1_end_cp == 1 ? 0 :
    m2_lp_d2 == 1 ? 2 :
    m2_lp_ok == 1 ? depth + 1 :
    m2_rp_root == 1 ? 0 :
    m2_rp_ok == 1 ? depth - 1 :
    m12_lp == 1 ? 3 :
    m12_rp == 1 ? 1 :
    m3_div_lp == 1 ? 3 :
    m3_div_rp == 1 ? 1 :
    (m5_cp_ok == 1 || m6_cp == 1 || m8_cp == 1 || m10_cp == 1) ? 1 :
    depth in

  let n_instr =
    m2_str_close == 1 ? 0 :
    (m2_open_str == 1 || m12_q == 1 || m3_div_q == 1) ? 1 :
    instr in

  let n_esc =
    m2_str_esc_end == 1 ? 0 :
    m2_str_esc_start == 1 ? 1 :
    esc in

  let n_rclosed = (m1_end_cp == 1 || m2_rp_root == 1) ? 1 : rclosed in
  let n_hver = (m5_cp_ok == 1 || m6_cp == 1) ? 1 : hver in
  let n_hgen = (m8_cp == 1 || m10_cp == 1) ? 1 : hgen in

  let n_mode =
    m0_ok_open == 1 ? 1 :
    m1_end_ws == 1 ? 2 :
    m1_end_cp == 1 ? 11 :
    m2_lp_d2 == 1 ? 12 :
    m2_rp_root == 1 ? 11 :
    (m12_v == 1 || m12_g == 1) ? 3 :
    (m12_lp == 1 || m12_rp == 1 || m12_q == 1 || m12_ok == 1) ? 2 :
    m3_ver_end_ws == 1 ? 4 :
    m3_gen_end_ws == 1 ? 7 :
    m3_div == 1 ? 2 :
    m4_dg == 1 ? 5 :
    m5_ws_ok == 1 ? 6 :
    m5_cp_ok == 1 ? 2 :
    m6_cp == 1 ? 2 :
    m7_ac == 1 ? 8 :
    m7_q == 1 ? 9 :
    m8_ws == 1 ? 10 :
    m8_cp == 1 ? 2 :
    m9_q_ok == 1 ? 10 :
    m10_cp == 1 ? 2 :
    mode in

  let n_kidx =
    m0_ok_open == 1 ? 0 :
    m1_match == 1 ? kidx + 1 :
    (m12_v == 1 || m12_g == 1) ? 1 :
    (m3_ver_m == 1 || m3_gen_m == 1) ? kidx + 1 :
    kidx in

  let n_kkind =
    m0_ok_open == 1 ? 0 :
    m1_p6 == 1 ? 1 :
    m1_s6 == 1 ? 2 :
    m12_v == 1 ? 3 :
    m12_g == 1 ? 4 :
    kkind in

  let n_vdig =
    m3_ver_end_ws == 1 ? 0 :
    m4_dg == 1 ? 1 :
    m5_dg_ok == 1 ? vdig + 1 :
    vdig in

  let n_vy =
    m3_ver_end_ws == 1 ? 0 :
    m4_dg == 1 ? c - 48 :
    (m5_dg_ok == 1 && vdig < 4) ? vy * 10 + (c - 48) :
    vy in

  let n_vm =
    m3_ver_end_ws == 1 ? 0 :
    (m5_dg_ok == 1 && vdig >= 4 && vdig < 6) ? vm * 10 + (c - 48) :
    vm in

  let n_vd =
    m3_ver_end_ws == 1 ? 0 :
    (m5_dg_ok == 1 && vdig >= 6 && vdig < 8) ? vd * 10 + (c - 48) :
    vd in

  let n_glen =
    m3_gen_end_ws == 1 ? 0 :
    m7_q == 1 ? 0 :
    m7_ac == 1 ? 1 :
    (mode == 8 && ac == 1) ? glen + 1 :
    (m9_esc_end == 1 || m9_ok_ch == 1) ? glen + 1 :
    glen in

  let n_gesc =
    m7_q == 1 ? 0 :
    m9_esc_end == 1 ? 0 :
    m9_esc_start == 1 ? 1 :
    gesc in

  active == 1 ? set_state(s, n_depth, n_instr, n_esc, n_err, n_rclosed, n_hver, n_hgen, n_mode, n_kidx, n_vdig, n_vy, n_vm, n_vd, n_glen, n_gesc, n_kkind) : s;

fn validate(s:ints) -> ints =
  let s1 = set_state(s, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0) in
  let len = r(s1, 70) in
  let s2 = iterate(step_byte, 200, s1) in
  let ok = (
    len > 0 &&
    r(s2, 74) == 0 &&
    r(s2, 75) == 1 &&
    r(s2, 71) == 0 &&
    r(s2, 72) == 0 &&
    r(s2, 73) == 0 &&
    r(s2, 79) == 11 &&
    r(s2, 76) == 1 &&
    r(s2, 77) == 1
  ) ? 1 : 0 in
  w(s2, 78, ok);

fn run_case(s:ints, tid:int, expect:int) -> ints =
  let s1 = validate(s) in
  let got = r(s1, 78) in
  let pass = (got == expect) ? 1 : 0 in
  w(s1, tid, pass);

fn load_c0(s:ints) -> ints =
  let b0 = w(s, 100, 40) in
  let b1 = w(b0, 101, 107) in
  let b2 = w(b1, 102, 105) in
  let b3 = w(b2, 103, 99) in
  let b4 = w(b3, 104, 97) in
  let b5 = w(b4, 105, 100) in
  let b6 = w(b5, 106, 95) in
  let b7 = w(b6, 107, 112) in
  let b8 = w(b7, 108, 99) in
  let b9 = w(b8, 109, 98) in
  let b10 = w(b9, 110, 32) in
  let b11 = w(b10, 111, 40) in
  let b12 = w(b11, 112, 118) in
  let b13 = w(b12, 113, 101) in
  let b14 = w(b13, 114, 114) in
  let b15 = w(b14, 115, 115) in
  let b16 = w(b15, 116, 105) in
  let b17 = w(b16, 117, 111) in
  let b18 = w(b17, 118, 110) in
  let b19 = w(b18, 119, 32) in
  let b20 = w(b19, 120, 50) in
  let b21 = w(b20, 121, 48) in
  let b22 = w(b21, 122, 50) in
  let b23 = w(b22, 123, 52) in
  let b24 = w(b23, 124, 48) in
  let b25 = w(b24, 125, 49) in
  let b26 = w(b25, 126, 48) in
  let b27 = w(b26, 127, 49) in
  let b28 = w(b27, 128, 41) in
  let b29 = w(b28, 129, 32) in
  let b30 = w(b29, 130, 40) in
  let b31 = w(b30, 131, 103) in
  let b32 = w(b31, 132, 101) in
  let b33 = w(b32, 133, 110) in
  let b34 = w(b33, 134, 101) in
  let b35 = w(b34, 135, 114) in
  let b36 = w(b35, 136, 97) in
  let b37 = w(b36, 137, 116) in
  let b38 = w(b37, 138, 111) in
  let b39 = w(b38, 139, 114) in
  let b40 = w(b39, 140, 32) in
  let b41 = w(b40, 141, 112) in
  let b42 = w(b41, 142, 99) in
  let b43 = w(b42, 143, 98) in
  let b44 = w(b43, 144, 110) in
  let b45 = w(b44, 145, 101) in
  let b46 = w(b45, 146, 119) in
  let b47 = w(b46, 147, 41) in
  let b48 = w(b47, 148, 41) in
  w(b48, 70, 49);

fn load_c1(s:ints) -> ints =
  let b0 = w(s, 100, 40) in
  let b1 = w(b0, 101, 107) in
  let b2 = w(b1, 102, 105) in
  let b3 = w(b2, 103, 99) in
  let b4 = w(b3, 104, 97) in
  let b5 = w(b4, 105, 100) in
  let b6 = w(b5, 106, 95) in
  let b7 = w(b6, 107, 115) in
  let b8 = w(b7, 108, 99) in
  let b9 = w(b8, 109, 104) in
  let b10 = w(b9, 110, 32) in
  let b11 = w(b10, 111, 40) in
  let b12 = w(b11, 112, 118) in
  let b13 = w(b12, 113, 101) in
  let b14 = w(b13, 114, 114) in
  let b15 = w(b14, 115, 115) in
  let b16 = w(b15, 116, 105) in
  let b17 = w(b16, 117, 111) in
  let b18 = w(b17, 118, 110) in
  let b19 = w(b18, 119, 32) in
  let b20 = w(b19, 120, 50) in
  let b21 = w(b20, 121, 48) in
  let b22 = w(b21, 122, 50) in
  let b23 = w(b22, 123, 51) in
  let b24 = w(b23, 124, 49) in
  let b25 = w(b24, 125, 49) in
  let b26 = w(b25, 126, 50) in
  let b27 = w(b26, 127, 48) in
  let b28 = w(b27, 128, 41) in
  let b29 = w(b28, 129, 32) in
  let b30 = w(b29, 130, 40) in
  let b31 = w(b30, 131, 103) in
  let b32 = w(b31, 132, 101) in
  let b33 = w(b32, 133, 110) in
  let b34 = w(b33, 134, 101) in
  let b35 = w(b34, 135, 114) in
  let b36 = w(b35, 136, 97) in
  let b37 = w(b36, 137, 116) in
  let b38 = w(b37, 138, 111) in
  let b39 = w(b38, 139, 114) in
  let b40 = w(b39, 140, 32) in
  let b41 = w(b40, 141, 101) in
  let b42 = w(b41, 142, 101) in
  let b43 = w(b42, 143, 115) in
  let b44 = w(b43, 144, 99) in
  let b45 = w(b44, 145, 104) in
  let b46 = w(b45, 146, 101) in
  let b47 = w(b46, 147, 109) in
  let b48 = w(b47, 148, 97) in
  let b49 = w(b48, 149, 41) in
  let b50 = w(b49, 150, 41) in
  w(b50, 70, 51);

fn load_c2(s:ints) -> ints =
  let b0 = w(s, 100, 40) in
  let b1 = w(b0, 101, 107) in
  let b2 = w(b1, 102, 105) in
  let b3 = w(b2, 103, 99) in
  let b4 = w(b3, 104, 97) in
  let b5 = w(b4, 105, 100) in
  let b6 = w(b5, 106, 95) in
  let b7 = w(b6, 107, 112) in
  let b8 = w(b7, 108, 99) in
  let b9 = w(b8, 109, 98) in
  let b10 = w(b9, 110, 32) in
  let b11 = w(b10, 111, 40) in
  let b12 = w(b11, 112, 118) in
  let b13 = w(b12, 113, 101) in
  let b14 = w(b13, 114, 114) in
  let b15 = w(b14, 115, 115) in
  let b16 = w(b15, 116, 105) in
  let b17 = w(b16, 117, 111) in
  let b18 = w(b17, 118, 110) in
  let b19 = w(b18, 119, 32) in
  let b20 = w(b19, 120, 50) in
  let b21 = w(b20, 121, 48) in
  let b22 = w(b21, 122, 50) in
  let b23 = w(b22, 123, 52) in
  let b24 = w(b23, 124, 48) in
  let b25 = w(b24, 125, 49) in
  let b26 = w(b25, 126, 48) in
  let b27 = w(b26, 127, 49) in
  let b28 = w(b27, 128, 41) in
  let b29 = w(b28, 129, 32) in
  let b30 = w(b29, 130, 40) in
  let b31 = w(b30, 131, 103) in
  let b32 = w(b31, 132, 101) in
  let b33 = w(b32, 133, 110) in
  let b34 = w(b33, 134, 101) in
  let b35 = w(b34, 135, 114) in
  let b36 = w(b35, 136, 97) in
  let b37 = w(b36, 137, 116) in
  let b38 = w(b37, 138, 111) in
  let b39 = w(b38, 139, 114) in
  let b40 = w(b39, 140, 32) in
  let b41 = w(b40, 141, 34) in
  let b42 = w(b41, 142, 112) in
  let b43 = w(b42, 143, 99) in
  let b44 = w(b43, 144, 98) in
  let b45 = w(b44, 145, 110) in
  let b46 = w(b45, 146, 101) in
  let b47 = w(b46, 147, 119) in
  let b48 = w(b47, 148, 34) in
  let b49 = w(b48, 149, 41) in
  let b50 = w(b49, 150, 41) in
  w(b50, 70, 51);

fn load_c3(s:ints) -> ints =
  let b0 = w(s, 100, 40) in
  let b1 = w(b0, 101, 107) in
  let b2 = w(b1, 102, 105) in
  let b3 = w(b2, 103, 99) in
  let b4 = w(b3, 104, 97) in
  let b5 = w(b4, 105, 100) in
  let b6 = w(b5, 106, 95) in
  let b7 = w(b6, 107, 112) in
  let b8 = w(b7, 108, 99) in
  let b9 = w(b8, 109, 98) in
  let b10 = w(b9, 110, 32) in
  let b11 = w(b10, 111, 40) in
  let b12 = w(b11, 112, 118) in
  let b13 = w(b12, 113, 101) in
  let b14 = w(b13, 114, 114) in
  let b15 = w(b14, 115, 115) in
  let b16 = w(b15, 116, 105) in
  let b17 = w(b16, 117, 111) in
  let b18 = w(b17, 118, 110) in
  let b19 = w(b18, 119, 32) in
  let b20 = w(b19, 120, 50) in
  let b21 = w(b20, 121, 48) in
  let b22 = w(b21, 122, 50) in
  let b23 = w(b22, 123, 52) in
  let b24 = w(b23, 124, 48) in
  let b25 = w(b24, 125, 49) in
  let b26 = w(b25, 126, 48) in
  let b27 = w(b26, 127, 49) in
  let b28 = w(b27, 128, 41) in
  let b29 = w(b28, 129, 32) in
  let b30 = w(b29, 130, 40) in
  let b31 = w(b30, 131, 103) in
  let b32 = w(b31, 132, 101) in
  let b33 = w(b32, 133, 110) in
  let b34 = w(b33, 134, 101) in
  let b35 = w(b34, 135, 114) in
  let b36 = w(b35, 136, 97) in
  let b37 = w(b36, 137, 116) in
  let b38 = w(b37, 138, 111) in
  let b39 = w(b38, 139, 114) in
  let b40 = w(b39, 140, 32) in
  let b41 = w(b40, 141, 34) in
  let b42 = w(b41, 142, 107) in
  let b43 = w(b42, 143, 105) in
  let b44 = w(b43, 144, 92) in
  let b45 = w(b44, 145, 34) in
  let b46 = w(b45, 146, 99) in
  let b47 = w(b46, 147, 97) in
  let b48 = w(b47, 148, 100) in
  let b49 = w(b48, 149, 92) in
  let b50 = w(b49, 150, 92) in
  let b51 = w(b50, 151, 56) in
  let b52 = w(b51, 152, 34) in
  let b53 = w(b52, 153, 41) in
  let b54 = w(b53, 154, 41) in
  w(b54, 70, 55);

fn load_c4(s:ints) -> ints =
  let b0 = w(s, 100, 32) in
  let b1 = w(b0, 101, 9) in
  let b2 = w(b1, 102, 13) in
  let b3 = w(b2, 103, 10) in
  let b4 = w(b3, 104, 40) in
  let b5 = w(b4, 105, 107) in
  let b6 = w(b5, 106, 105) in
  let b7 = w(b6, 107, 99) in
  let b8 = w(b7, 108, 97) in
  let b9 = w(b8, 109, 100) in
  let b10 = w(b9, 110, 95) in
  let b11 = w(b10, 111, 112) in
  let b12 = w(b11, 112, 99) in
  let b13 = w(b12, 113, 98) in
  let b14 = w(b13, 114, 10) in
  let b15 = w(b14, 115, 32) in
  let b16 = w(b15, 116, 32) in
  let b17 = w(b16, 117, 40) in
  let b18 = w(b17, 118, 118) in
  let b19 = w(b18, 119, 101) in
  let b20 = w(b19, 120, 114) in
  let b21 = w(b20, 121, 115) in
  let b22 = w(b21, 122, 105) in
  let b23 = w(b22, 123, 111) in
  let b24 = w(b23, 124, 110) in
  let b25 = w(b24, 125, 32) in
  let b26 = w(b25, 126, 50) in
  let b27 = w(b26, 127, 48) in
  let b28 = w(b27, 128, 50) in
  let b29 = w(b28, 129, 52) in
  let b30 = w(b29, 130, 48) in
  let b31 = w(b30, 131, 49) in
  let b32 = w(b31, 132, 48) in
  let b33 = w(b32, 133, 49) in
  let b34 = w(b33, 134, 41) in
  let b35 = w(b34, 135, 13) in
  let b36 = w(b35, 136, 10) in
  let b37 = w(b36, 137, 32) in
  let b38 = w(b37, 138, 32) in
  let b39 = w(b38, 139, 40) in
  let b40 = w(b39, 140, 103) in
  let b41 = w(b40, 141, 101) in
  let b42 = w(b41, 142, 110) in
  let b43 = w(b42, 143, 101) in
  let b44 = w(b43, 144, 114) in
  let b45 = w(b44, 145, 97) in
  let b46 = w(b45, 146, 116) in
  let b47 = w(b46, 147, 111) in
  let b48 = w(b47, 148, 114) in
  let b49 = w(b48, 149, 32) in
  let b50 = w(b49, 150, 112) in
  let b51 = w(b50, 151, 99) in
  let b52 = w(b51, 152, 98) in
  let b53 = w(b52, 153, 110) in
  let b54 = w(b53, 154, 101) in
  let b55 = w(b54, 155, 119) in
  let b56 = w(b55, 156, 41) in
  let b57 = w(b56, 157, 9) in
  let b58 = w(b57, 158, 41) in
  let b59 = w(b58, 159, 13) in
  let b60 = w(b59, 160, 10) in
  let b61 = w(b60, 161, 32) in
  w(b61, 70, 62);

fn load_c5(s:ints) -> ints =
  let b0 = w(s, 100, 40) in
  let b1 = w(b0, 101, 107) in
  let b2 = w(b1, 102, 105) in
  let b3 = w(b2, 103, 99) in
  let b4 = w(b3, 104, 97) in
  let b5 = w(b4, 105, 100) in
  let b6 = w(b5, 106, 95) in
  let b7 = w(b6, 107, 112) in
  let b8 = w(b7, 108, 99) in
  let b9 = w(b8, 109, 98) in
  let b10 = w(b9, 110, 32) in
  let b11 = w(b10, 111, 40) in
  let b12 = w(b11, 112, 103) in
  let b13 = w(b12, 113, 101) in
  let b14 = w(b13, 114, 110) in
  let b15 = w(b14, 115, 101) in
  let b16 = w(b15, 116, 114) in
  let b17 = w(b16, 117, 97) in
  let b18 = w(b17, 118, 116) in
  let b19 = w(b18, 119, 111) in
  let b20 = w(b19, 120, 114) in
  let b21 = w(b20, 121, 32) in
  let b22 = w(b21, 122, 112) in
  let b23 = w(b22, 123, 99) in
  let b24 = w(b23, 124, 98) in
  let b25 = w(b24, 125, 110) in
  let b26 = w(b25, 126, 101) in
  let b27 = w(b26, 127, 119) in
  let b28 = w(b27, 128, 41) in
  let b29 = w(b28, 129, 32) in
  let b30 = w(b29, 130, 40) in
  let b31 = w(b30, 131, 118) in
  let b32 = w(b31, 132, 101) in
  let b33 = w(b32, 133, 114) in
  let b34 = w(b33, 134, 115) in
  let b35 = w(b34, 135, 105) in
  let b36 = w(b35, 136, 111) in
  let b37 = w(b36, 137, 110) in
  let b38 = w(b37, 138, 32) in
  let b39 = w(b38, 139, 50) in
  let b40 = w(b39, 140, 48) in
  let b41 = w(b40, 141, 50) in
  let b42 = w(b41, 142, 52) in
  let b43 = w(b42, 143, 48) in
  let b44 = w(b43, 144, 49) in
  let b45 = w(b44, 145, 48) in
  let b46 = w(b45, 146, 49) in
  let b47 = w(b46, 147, 41) in
  let b48 = w(b47, 148, 41) in
  w(b48, 70, 49);

fn load_c6(s:ints) -> ints =
  let b0 = w(s, 100, 40) in
  let b1 = w(b0, 101, 107) in
  let b2 = w(b1, 102, 105) in
  let b3 = w(b2, 103, 99) in
  let b4 = w(b3, 104, 97) in
  let b5 = w(b4, 105, 100) in
  let b6 = w(b5, 106, 95) in
  let b7 = w(b6, 107, 112) in
  let b8 = w(b7, 108, 99) in
  let b9 = w(b8, 109, 98) in
  let b10 = w(b9, 110, 32) in
  let b11 = w(b10, 111, 40) in
  let b12 = w(b11, 112, 118) in
  let b13 = w(b12, 113, 101) in
  let b14 = w(b13, 114, 114) in
  let b15 = w(b14, 115, 115) in
  let b16 = w(b15, 116, 105) in
  let b17 = w(b16, 117, 111) in
  let b18 = w(b17, 118, 110) in
  let b19 = w(b18, 119, 32) in
  let b20 = w(b19, 120, 50) in
  let b21 = w(b20, 121, 48) in
  let b22 = w(b21, 122, 50) in
  let b23 = w(b22, 123, 52) in
  let b24 = w(b23, 124, 48) in
  let b25 = w(b24, 125, 49) in
  let b26 = w(b25, 126, 48) in
  let b27 = w(b26, 127, 49) in
  let b28 = w(b27, 128, 41) in
  let b29 = w(b28, 129, 32) in
  let b30 = w(b29, 130, 40) in
  let b31 = w(b30, 131, 103) in
  let b32 = w(b31, 132, 101) in
  let b33 = w(b32, 133, 110) in
  let b34 = w(b33, 134, 101) in
  let b35 = w(b34, 135, 114) in
  let b36 = w(b35, 136, 97) in
  let b37 = w(b36, 137, 116) in
  let b38 = w(b37, 138, 111) in
  let b39 = w(b38, 139, 114) in
  let b40 = w(b39, 140, 32) in
  let b41 = w(b40, 141, 112) in
  let b42 = w(b41, 142, 99) in
  let b43 = w(b42, 143, 98) in
  let b44 = w(b43, 144, 110) in
  let b45 = w(b44, 145, 101) in
  let b46 = w(b45, 146, 119) in
  let b47 = w(b46, 147, 41) in
  let b48 = w(b47, 148, 32) in
  let b49 = w(b48, 149, 40) in
  let b50 = w(b49, 150, 103) in
  let b51 = w(b50, 151, 101) in
  let b52 = w(b51, 152, 110) in
  let b53 = w(b52, 153, 101) in
  let b54 = w(b53, 154, 114) in
  let b55 = w(b54, 155, 97) in
  let b56 = w(b55, 156, 108) in
  let b57 = w(b56, 157, 32) in
  let b58 = w(b57, 158, 40) in
  let b59 = w(b58, 159, 116) in
  let b60 = w(b59, 160, 104) in
  let b61 = w(b60, 161, 105) in
  let b62 = w(b61, 162, 99) in
  let b63 = w(b62, 163, 107) in
  let b64 = w(b63, 164, 110) in
  let b65 = w(b64, 165, 101) in
  let b66 = w(b65, 166, 115) in
  let b67 = w(b66, 167, 115) in
  let b68 = w(b67, 168, 32) in
  let b69 = w(b68, 169, 49) in
  let b70 = w(b69, 170, 46) in
  let b71 = w(b70, 171, 54) in
  let b72 = w(b71, 172, 41) in
  let b73 = w(b72, 173, 41) in
  let b74 = w(b73, 174, 32) in
  let b75 = w(b74, 175, 40) in
  let b76 = w(b75, 176, 103) in
  let b77 = w(b76, 177, 101) in
  let b78 = w(b77, 178, 110) in
  let b79 = w(b78, 179, 101) in
  let b80 = w(b79, 180, 114) in
  let b81 = w(b80, 181, 97) in
  let b82 = w(b81, 182, 116) in
  let b83 = w(b82, 183, 111) in
  let b84 = w(b83, 184, 114) in
  let b85 = w(b84, 185, 95) in
  let b86 = w(b85, 186, 118) in
  let b87 = w(b86, 187, 101) in
  let b88 = w(b87, 188, 114) in
  let b89 = w(b88, 189, 115) in
  let b90 = w(b89, 190, 105) in
  let b91 = w(b90, 191, 111) in
  let b92 = w(b91, 192, 110) in
  let b93 = w(b92, 193, 32) in
  let b94 = w(b93, 194, 34) in
  let b95 = w(b94, 195, 56) in
  let b96 = w(b95, 196, 46) in
  let b97 = w(b96, 197, 48) in
  let b98 = w(b97, 198, 34) in
  let b99 = w(b98, 199, 41) in
  let b100 = w(b99, 200, 32) in
  let b101 = w(b100, 201, 40) in
  let b102 = w(b101, 202, 112) in
  let b103 = w(b102, 203, 97) in
  let b104 = w(b103, 204, 112) in
  let b105 = w(b104, 205, 101) in
  let b106 = w(b105, 206, 114) in
  let b107 = w(b106, 207, 32) in
  let b108 = w(b107, 208, 34) in
  let b109 = w(b108, 209, 65) in
  let b110 = w(b109, 210, 52) in
  let b111 = w(b110, 211, 34) in
  let b112 = w(b111, 212, 41) in
  let b113 = w(b112, 213, 41) in
  w(b113, 70, 114);

fn load_c7(s:ints) -> ints =
  let b0 = w(s, 100, 40) in
  let b1 = w(b0, 101, 107) in
  let b2 = w(b1, 102, 105) in
  let b3 = w(b2, 103, 99) in
  let b4 = w(b3, 104, 97) in
  let b5 = w(b4, 105, 100) in
  let b6 = w(b5, 106, 95) in
  let b7 = w(b6, 107, 112) in
  let b8 = w(b7, 108, 99) in
  let b9 = w(b8, 109, 98) in
  let b10 = w(b9, 110, 32) in
  let b11 = w(b10, 111, 40) in
  let b12 = w(b11, 112, 118) in
  let b13 = w(b12, 113, 101) in
  let b14 = w(b13, 114, 114) in
  let b15 = w(b14, 115, 115) in
  let b16 = w(b15, 116, 105) in
  let b17 = w(b16, 117, 111) in
  let b18 = w(b17, 118, 110) in
  let b19 = w(b18, 119, 32) in
  let b20 = w(b19, 120, 50) in
  let b21 = w(b20, 121, 48) in
  let b22 = w(b21, 122, 50) in
  let b23 = w(b22, 123, 52) in
  let b24 = w(b23, 124, 48) in
  let b25 = w(b24, 125, 49) in
  let b26 = w(b25, 126, 48) in
  let b27 = w(b26, 127, 49) in
  let b28 = w(b27, 128, 41) in
  let b29 = w(b28, 129, 32) in
  let b30 = w(b29, 130, 40) in
  let b31 = w(b30, 131, 103) in
  let b32 = w(b31, 132, 101) in
  let b33 = w(b32, 133, 110) in
  let b34 = w(b33, 134, 101) in
  let b35 = w(b34, 135, 114) in
  let b36 = w(b35, 136, 97) in
  let b37 = w(b36, 137, 116) in
  let b38 = w(b37, 138, 111) in
  let b39 = w(b38, 139, 114) in
  let b40 = w(b39, 140, 32) in
  let b41 = w(b40, 141, 34) in
  let b42 = w(b41, 142, 97) in
  let b43 = w(b42, 143, 40) in
  let b44 = w(b43, 144, 98) in
  let b45 = w(b44, 145, 41) in
  let b46 = w(b45, 146, 99) in
  let b47 = w(b46, 147, 34) in
  let b48 = w(b47, 148, 41) in
  let b49 = w(b48, 149, 32) in
  let b50 = w(b49, 150, 40) in
  let b51 = w(b50, 151, 100) in
  let b52 = w(b51, 152, 101) in
  let b53 = w(b52, 153, 115) in
  let b54 = w(b53, 154, 99) in
  let b55 = w(b54, 155, 114) in
  let b56 = w(b55, 156, 32) in
  let b57 = w(b56, 157, 34) in
  let b58 = w(b57, 158, 120) in
  let b59 = w(b58, 159, 41) in
  let b60 = w(b59, 160, 40) in
  let b61 = w(b60, 161, 121) in
  let b62 = w(b61, 162, 34) in
  let b63 = w(b62, 163, 41) in
  let b64 = w(b63, 164, 41) in
  w(b64, 70, 65);

fn load_c8(s:ints) -> ints =
  let b0 = w(s, 100, 40) in
  let b1 = w(b0, 101, 107) in
  let b2 = w(b1, 102, 105) in
  let b3 = w(b2, 103, 99) in
  let b4 = w(b3, 104, 97) in
  let b5 = w(b4, 105, 100) in
  let b6 = w(b5, 106, 95) in
  let b7 = w(b6, 107, 112) in
  let b8 = w(b7, 108, 99) in
  let b9 = w(b8, 109, 98) in
  let b10 = w(b9, 110, 32) in
  let b11 = w(b10, 111, 40) in
  let b12 = w(b11, 112, 118) in
  let b13 = w(b12, 113, 101) in
  let b14 = w(b13, 114, 114) in
  let b15 = w(b14, 115, 115) in
  let b16 = w(b15, 116, 105) in
  let b17 = w(b16, 117, 111) in
  let b18 = w(b17, 118, 110) in
  let b19 = w(b18, 119, 32) in
  let b20 = w(b19, 120, 50) in
  let b21 = w(b20, 121, 48) in
  let b22 = w(b21, 122, 50) in
  let b23 = w(b22, 123, 52) in
  let b24 = w(b23, 124, 48) in
  let b25 = w(b24, 125, 49) in
  let b26 = w(b25, 126, 48) in
  let b27 = w(b26, 127, 49) in
  let b28 = w(b27, 128, 41) in
  let b29 = w(b28, 129, 32) in
  let b30 = w(b29, 130, 40) in
  let b31 = w(b30, 131, 103) in
  let b32 = w(b31, 132, 101) in
  let b33 = w(b32, 133, 110) in
  let b34 = w(b33, 134, 101) in
  let b35 = w(b34, 135, 114) in
  let b36 = w(b35, 136, 97) in
  let b37 = w(b36, 137, 116) in
  let b38 = w(b37, 138, 111) in
  let b39 = w(b38, 139, 114) in
  let b40 = w(b39, 140, 32) in
  let b41 = w(b40, 141, 112) in
  let b42 = w(b41, 142, 99) in
  let b43 = w(b42, 143, 98) in
  let b44 = w(b43, 144, 110) in
  let b45 = w(b44, 145, 101) in
  let b46 = w(b45, 146, 119) in
  let b47 = w(b46, 147, 41) in
  let b48 = w(b47, 148, 32) in
  let b49 = w(b48, 149, 40) in
  let b50 = w(b49, 150, 40) in
  let b51 = w(b50, 151, 40) in
  let b52 = w(b51, 152, 40) in
  let b53 = w(b52, 153, 40) in
  let b54 = w(b53, 154, 40) in
  let b55 = w(b54, 155, 40) in
  let b56 = w(b55, 156, 40) in
  let b57 = w(b56, 157, 40) in
  let b58 = w(b57, 158, 40) in
  let b59 = w(b58, 159, 40) in
  let b60 = w(b59, 160, 40) in
  let b61 = w(b60, 161, 40) in
  let b62 = w(b61, 162, 40) in
  let b63 = w(b62, 163, 40) in
  let b64 = w(b63, 164, 40) in
  let b65 = w(b64, 165, 40) in
  let b66 = w(b65, 166, 40) in
  let b67 = w(b66, 167, 40) in
  let b68 = w(b67, 168, 40) in
  let b69 = w(b68, 169, 40) in
  let b70 = w(b69, 170, 40) in
  let b71 = w(b70, 171, 40) in
  let b72 = w(b71, 172, 40) in
  let b73 = w(b72, 173, 40) in
  let b74 = w(b73, 174, 40) in
  let b75 = w(b74, 175, 40) in
  let b76 = w(b75, 176, 40) in
  let b77 = w(b76, 177, 40) in
  let b78 = w(b77, 178, 40) in
  let b79 = w(b78, 179, 40) in
  let b80 = w(b79, 180, 97) in
  let b81 = w(b80, 181, 41) in
  let b82 = w(b81, 182, 41) in
  let b83 = w(b82, 183, 41) in
  let b84 = w(b83, 184, 41) in
  let b85 = w(b84, 185, 41) in
  let b86 = w(b85, 186, 41) in
  let b87 = w(b86, 187, 41) in
  let b88 = w(b87, 188, 41) in
  let b89 = w(b88, 189, 41) in
  let b90 = w(b89, 190, 41) in
  let b91 = w(b90, 191, 41) in
  let b92 = w(b91, 192, 41) in
  let b93 = w(b92, 193, 41) in
  let b94 = w(b93, 194, 41) in
  let b95 = w(b94, 195, 41) in
  let b96 = w(b95, 196, 41) in
  let b97 = w(b96, 197, 41) in
  let b98 = w(b97, 198, 41) in
  let b99 = w(b98, 199, 41) in
  let b100 = w(b99, 200, 41) in
  let b101 = w(b100, 201, 41) in
  let b102 = w(b101, 202, 41) in
  let b103 = w(b102, 203, 41) in
  let b104 = w(b103, 204, 41) in
  let b105 = w(b104, 205, 41) in
  let b106 = w(b105, 206, 41) in
  let b107 = w(b106, 207, 41) in
  let b108 = w(b107, 208, 41) in
  let b109 = w(b108, 209, 41) in
  let b110 = w(b109, 210, 41) in
  let b111 = w(b110, 211, 41) in
  let b112 = w(b111, 212, 41) in
  w(b112, 70, 113);

fn load_c9(s:ints) -> ints =
  let b0 = w(s, 100, 40) in
  let b1 = w(b0, 101, 107) in
  let b2 = w(b1, 102, 105) in
  let b3 = w(b2, 103, 99) in
  let b4 = w(b3, 104, 97) in
  let b5 = w(b4, 105, 100) in
  let b6 = w(b5, 106, 95) in
  let b7 = w(b6, 107, 112) in
  let b8 = w(b7, 108, 99) in
  let b9 = w(b8, 109, 98) in
  let b10 = w(b9, 110, 32) in
  let b11 = w(b10, 111, 40) in
  let b12 = w(b11, 112, 118) in
  let b13 = w(b12, 113, 101) in
  let b14 = w(b13, 114, 114) in
  let b15 = w(b14, 115, 115) in
  let b16 = w(b15, 116, 105) in
  let b17 = w(b16, 117, 111) in
  let b18 = w(b17, 118, 110) in
  let b19 = w(b18, 119, 32) in
  let b20 = w(b19, 120, 50) in
  let b21 = w(b20, 121, 48) in
  let b22 = w(b21, 122, 49) in
  let b23 = w(b22, 123, 48) in
  let b24 = w(b23, 124, 48) in
  let b25 = w(b24, 125, 49) in
  let b26 = w(b25, 126, 48) in
  let b27 = w(b26, 127, 49) in
  let b28 = w(b27, 128, 41) in
  let b29 = w(b28, 129, 32) in
  let b30 = w(b29, 130, 40) in
  let b31 = w(b30, 131, 103) in
  let b32 = w(b31, 132, 101) in
  let b33 = w(b32, 133, 110) in
  let b34 = w(b33, 134, 101) in
  let b35 = w(b34, 135, 114) in
  let b36 = w(b35, 136, 97) in
  let b37 = w(b36, 137, 116) in
  let b38 = w(b37, 138, 111) in
  let b39 = w(b38, 139, 114) in
  let b40 = w(b39, 140, 32) in
  let b41 = w(b40, 141, 112) in
  let b42 = w(b41, 142, 99) in
  let b43 = w(b42, 143, 98) in
  let b44 = w(b43, 144, 110) in
  let b45 = w(b44, 145, 101) in
  let b46 = w(b45, 146, 119) in
  let b47 = w(b46, 147, 41) in
  let b48 = w(b47, 148, 41) in
  w(b48, 70, 49);

fn load_c10(s:ints) -> ints =
  let b0 = w(s, 100, 40) in
  let b1 = w(b0, 101, 107) in
  let b2 = w(b1, 102, 105) in
  let b3 = w(b2, 103, 99) in
  let b4 = w(b3, 104, 97) in
  let b5 = w(b4, 105, 100) in
  let b6 = w(b5, 106, 95) in
  let b7 = w(b6, 107, 112) in
  let b8 = w(b7, 108, 99) in
  let b9 = w(b8, 109, 98) in
  let b10 = w(b9, 110, 32) in
  let b11 = w(b10, 111, 40) in
  let b12 = w(b11, 112, 118) in
  let b13 = w(b12, 113, 101) in
  let b14 = w(b13, 114, 114) in
  let b15 = w(b14, 115, 115) in
  let b16 = w(b15, 116, 105) in
  let b17 = w(b16, 117, 111) in
  let b18 = w(b17, 118, 110) in
  let b19 = w(b18, 119, 32) in
  let b20 = w(b19, 120, 50) in
  let b21 = w(b20, 121, 48) in
  let b22 = w(b21, 122, 51) in
  let b23 = w(b22, 123, 53) in
  let b24 = w(b23, 124, 49) in
  let b25 = w(b24, 125, 50) in
  let b26 = w(b25, 126, 51) in
  let b27 = w(b26, 127, 49) in
  let b28 = w(b27, 128, 41) in
  let b29 = w(b28, 129, 32) in
  let b30 = w(b29, 130, 40) in
  let b31 = w(b30, 131, 103) in
  let b32 = w(b31, 132, 101) in
  let b33 = w(b32, 133, 110) in
  let b34 = w(b33, 134, 101) in
  let b35 = w(b34, 135, 114) in
  let b36 = w(b35, 136, 97) in
  let b37 = w(b36, 137, 116) in
  let b38 = w(b37, 138, 111) in
  let b39 = w(b38, 139, 114) in
  let b40 = w(b39, 140, 32) in
  let b41 = w(b40, 141, 112) in
  let b42 = w(b41, 142, 99) in
  let b43 = w(b42, 143, 98) in
  let b44 = w(b43, 144, 110) in
  let b45 = w(b44, 145, 101) in
  let b46 = w(b45, 146, 119) in
  let b47 = w(b46, 147, 41) in
  let b48 = w(b47, 148, 41) in
  w(b48, 70, 49);

fn load_c11(s:ints) -> ints =
  let b0 = w(s, 100, 40) in
  let b1 = w(b0, 101, 107) in
  let b2 = w(b1, 102, 105) in
  let b3 = w(b2, 103, 99) in
  let b4 = w(b3, 104, 97) in
  let b5 = w(b4, 105, 100) in
  let b6 = w(b5, 106, 95) in
  let b7 = w(b6, 107, 112) in
  let b8 = w(b7, 108, 99) in
  let b9 = w(b8, 109, 98) in
  let b10 = w(b9, 110, 32) in
  let b11 = w(b10, 111, 40) in
  let b12 = w(b11, 112, 118) in
  let b13 = w(b12, 113, 101) in
  let b14 = w(b13, 114, 114) in
  let b15 = w(b14, 115, 115) in
  let b16 = w(b15, 116, 105) in
  let b17 = w(b16, 117, 111) in
  let b18 = w(b17, 118, 110) in
  let b19 = w(b18, 119, 32) in
  let b20 = w(b19, 120, 32) in
  let b21 = w(b20, 121, 50) in
  let b22 = w(b21, 122, 48) in
  let b23 = w(b22, 123, 50) in
  let b24 = w(b23, 124, 52) in
  let b25 = w(b24, 125, 48) in
  let b26 = w(b25, 126, 49) in
  let b27 = w(b26, 127, 48) in
  let b28 = w(b27, 128, 49) in
  let b29 = w(b28, 129, 32) in
  let b30 = w(b29, 130, 41) in
  let b31 = w(b30, 131, 32) in
  let b32 = w(b31, 132, 40) in
  let b33 = w(b32, 133, 103) in
  let b34 = w(b33, 134, 101) in
  let b35 = w(b34, 135, 110) in
  let b36 = w(b35, 136, 101) in
  let b37 = w(b36, 137, 114) in
  let b38 = w(b37, 138, 97) in
  let b39 = w(b38, 139, 116) in
  let b40 = w(b39, 140, 111) in
  let b41 = w(b40, 141, 114) in
  let b42 = w(b41, 142, 32) in
  let b43 = w(b42, 143, 32) in
  let b44 = w(b43, 144, 112) in
  let b45 = w(b44, 145, 99) in
  let b46 = w(b45, 146, 98) in
  let b47 = w(b46, 147, 110) in
  let b48 = w(b47, 148, 101) in
  let b49 = w(b48, 149, 119) in
  let b50 = w(b49, 150, 32) in
  let b51 = w(b50, 151, 41) in
  let b52 = w(b51, 152, 41) in
  w(b52, 70, 53);

fn load_c12(s:ints) -> ints =
  w(s, 70, 0);

fn load_c13(s:ints) -> ints =
  let b0 = w(s, 100, 32) in
  let b1 = w(b0, 101, 32) in
  let b2 = w(b1, 102, 32) in
  let b3 = w(b2, 103, 9) in
  let b4 = w(b3, 104, 13) in
  let b5 = w(b4, 105, 10) in
  let b6 = w(b5, 106, 32) in
  let b7 = w(b6, 107, 32) in
  w(b7, 70, 8);

fn load_c14(s:ints) -> ints =
  let b0 = w(s, 100, 107) in
  let b1 = w(b0, 101, 105) in
  let b2 = w(b1, 102, 99) in
  let b3 = w(b2, 103, 97) in
  let b4 = w(b3, 104, 100) in
  let b5 = w(b4, 105, 95) in
  let b6 = w(b5, 106, 112) in
  let b7 = w(b6, 107, 99) in
  let b8 = w(b7, 108, 98) in
  let b9 = w(b8, 109, 32) in
  let b10 = w(b9, 110, 40) in
  let b11 = w(b10, 111, 118) in
  let b12 = w(b11, 112, 101) in
  let b13 = w(b12, 113, 114) in
  let b14 = w(b13, 114, 115) in
  let b15 = w(b14, 115, 105) in
  let b16 = w(b15, 116, 111) in
  let b17 = w(b16, 117, 110) in
  let b18 = w(b17, 118, 32) in
  let b19 = w(b18, 119, 50) in
  let b20 = w(b19, 120, 48) in
  let b21 = w(b20, 121, 50) in
  let b22 = w(b21, 122, 52) in
  let b23 = w(b22, 123, 48) in
  let b24 = w(b23, 124, 49) in
  let b25 = w(b24, 125, 48) in
  let b26 = w(b25, 126, 49) in
  let b27 = w(b26, 127, 41) in
  let b28 = w(b27, 128, 32) in
  let b29 = w(b28, 129, 40) in
  let b30 = w(b29, 130, 103) in
  let b31 = w(b30, 131, 101) in
  let b32 = w(b31, 132, 110) in
  let b33 = w(b32, 133, 101) in
  let b34 = w(b33, 134, 114) in
  let b35 = w(b34, 135, 97) in
  let b36 = w(b35, 136, 116) in
  let b37 = w(b36, 137, 111) in
  let b38 = w(b37, 138, 114) in
  let b39 = w(b38, 139, 32) in
  let b40 = w(b39, 140, 112) in
  let b41 = w(b40, 141, 99) in
  let b42 = w(b41, 142, 98) in
  let b43 = w(b42, 143, 110) in
  let b44 = w(b43, 144, 101) in
  let b45 = w(b44, 145, 119) in
  let b46 = w(b45, 146, 41) in
  let b47 = w(b46, 147, 41) in
  w(b47, 70, 48);

fn load_c15(s:ints) -> ints =
  let b0 = w(s, 100, 40) in
  let b1 = w(b0, 101, 107) in
  let b2 = w(b1, 102, 105) in
  let b3 = w(b2, 103, 99) in
  let b4 = w(b3, 104, 97) in
  let b5 = w(b4, 105, 100) in
  let b6 = w(b5, 106, 95) in
  let b7 = w(b6, 107, 108) in
  let b8 = w(b7, 108, 105) in
  let b9 = w(b8, 109, 98) in
  let b10 = w(b9, 110, 32) in
  let b11 = w(b10, 111, 40) in
  let b12 = w(b11, 112, 118) in
  let b13 = w(b12, 113, 101) in
  let b14 = w(b13, 114, 114) in
  let b15 = w(b14, 115, 115) in
  let b16 = w(b15, 116, 105) in
  let b17 = w(b16, 117, 111) in
  let b18 = w(b17, 118, 110) in
  let b19 = w(b18, 119, 32) in
  let b20 = w(b19, 120, 50) in
  let b21 = w(b20, 121, 48) in
  let b22 = w(b21, 122, 50) in
  let b23 = w(b22, 123, 52) in
  let b24 = w(b23, 124, 48) in
  let b25 = w(b24, 125, 49) in
  let b26 = w(b25, 126, 48) in
  let b27 = w(b26, 127, 49) in
  let b28 = w(b27, 128, 41) in
  let b29 = w(b28, 129, 32) in
  let b30 = w(b29, 130, 40) in
  let b31 = w(b30, 131, 103) in
  let b32 = w(b31, 132, 101) in
  let b33 = w(b32, 133, 110) in
  let b34 = w(b33, 134, 101) in
  let b35 = w(b34, 135, 114) in
  let b36 = w(b35, 136, 97) in
  let b37 = w(b36, 137, 116) in
  let b38 = w(b37, 138, 111) in
  let b39 = w(b38, 139, 114) in
  let b40 = w(b39, 140, 32) in
  let b41 = w(b40, 141, 112) in
  let b42 = w(b41, 142, 99) in
  let b43 = w(b42, 143, 98) in
  let b44 = w(b43, 144, 110) in
  let b45 = w(b44, 145, 101) in
  let b46 = w(b45, 146, 119) in
  let b47 = w(b46, 147, 41) in
  let b48 = w(b47, 148, 41) in
  w(b48, 70, 49);

fn load_c16(s:ints) -> ints =
  let b0 = w(s, 100, 40) in
  let b1 = w(b0, 101, 107) in
  let b2 = w(b1, 102, 105) in
  let b3 = w(b2, 103, 99) in
  let b4 = w(b3, 104, 97) in
  let b5 = w(b4, 105, 100) in
  let b6 = w(b5, 106, 95) in
  let b7 = w(b6, 107, 112) in
  let b8 = w(b7, 108, 99) in
  w(b8, 70, 9);

fn load_c17(s:ints) -> ints =
  let b0 = w(s, 100, 40) in
  let b1 = w(b0, 101, 107) in
  let b2 = w(b1, 102, 105) in
  let b3 = w(b2, 103, 99) in
  let b4 = w(b3, 104, 97) in
  let b5 = w(b4, 105, 100) in
  let b6 = w(b5, 106, 95) in
  let b7 = w(b6, 107, 112) in
  let b8 = w(b7, 108, 99) in
  let b9 = w(b8, 109, 107) in
  let b10 = w(b9, 110, 32) in
  let b11 = w(b10, 111, 40) in
  let b12 = w(b11, 112, 118) in
  let b13 = w(b12, 113, 101) in
  let b14 = w(b13, 114, 114) in
  let b15 = w(b14, 115, 115) in
  let b16 = w(b15, 116, 105) in
  let b17 = w(b16, 117, 111) in
  let b18 = w(b17, 118, 110) in
  let b19 = w(b18, 119, 32) in
  let b20 = w(b19, 120, 50) in
  let b21 = w(b20, 121, 48) in
  let b22 = w(b21, 122, 50) in
  let b23 = w(b22, 123, 52) in
  let b24 = w(b23, 124, 48) in
  let b25 = w(b24, 125, 49) in
  let b26 = w(b25, 126, 48) in
  let b27 = w(b26, 127, 49) in
  let b28 = w(b27, 128, 41) in
  let b29 = w(b28, 129, 32) in
  let b30 = w(b29, 130, 40) in
  let b31 = w(b30, 131, 103) in
  let b32 = w(b31, 132, 101) in
  let b33 = w(b32, 133, 110) in
  let b34 = w(b33, 134, 101) in
  let b35 = w(b34, 135, 114) in
  let b36 = w(b35, 136, 97) in
  let b37 = w(b36, 137, 116) in
  let b38 = w(b37, 138, 111) in
  let b39 = w(b38, 139, 114) in
  let b40 = w(b39, 140, 32) in
  let b41 = w(b40, 141, 112) in
  let b42 = w(b41, 142, 99) in
  let b43 = w(b42, 143, 98) in
  let b44 = w(b43, 144, 110) in
  let b45 = w(b44, 145, 101) in
  let b46 = w(b45, 146, 119) in
  let b47 = w(b46, 147, 41) in
  let b48 = w(b47, 148, 41) in
  w(b48, 70, 49);

fn load_c18(s:ints) -> ints =
  let b0 = w(s, 100, 40) in
  let b1 = w(b0, 101, 107) in
  let b2 = w(b1, 102, 105) in
  let b3 = w(b2, 103, 99) in
  let b4 = w(b3, 104, 97) in
  let b5 = w(b4, 105, 100) in
  let b6 = w(b5, 106, 95) in
  let b7 = w(b6, 107, 112) in
  let b8 = w(b7, 108, 99) in
  let b9 = w(b8, 109, 98) in
  let b10 = w(b9, 110, 32) in
  let b11 = w(b10, 111, 40) in
  let b12 = w(b11, 112, 103) in
  let b13 = w(b12, 113, 101) in
  let b14 = w(b13, 114, 110) in
  let b15 = w(b14, 115, 101) in
  let b16 = w(b15, 116, 114) in
  let b17 = w(b16, 117, 97) in
  let b18 = w(b17, 118, 116) in
  let b19 = w(b18, 119, 111) in
  let b20 = w(b19, 120, 114) in
  let b21 = w(b20, 121, 32) in
  let b22 = w(b21, 122, 112) in
  let b23 = w(b22, 123, 99) in
  let b24 = w(b23, 124, 98) in
  let b25 = w(b24, 125, 110) in
  let b26 = w(b25, 126, 101) in
  let b27 = w(b26, 127, 119) in
  let b28 = w(b27, 128, 41) in
  let b29 = w(b28, 129, 41) in
  w(b29, 70, 30);

fn load_c19(s:ints) -> ints =
  let b0 = w(s, 100, 40) in
  let b1 = w(b0, 101, 107) in
  let b2 = w(b1, 102, 105) in
  let b3 = w(b2, 103, 99) in
  let b4 = w(b3, 104, 97) in
  let b5 = w(b4, 105, 100) in
  let b6 = w(b5, 106, 95) in
  let b7 = w(b6, 107, 112) in
  let b8 = w(b7, 108, 99) in
  let b9 = w(b8, 109, 98) in
  let b10 = w(b9, 110, 32) in
  let b11 = w(b10, 111, 40) in
  let b12 = w(b11, 112, 118) in
  let b13 = w(b12, 113, 101) in
  let b14 = w(b13, 114, 114) in
  let b15 = w(b14, 115, 115) in
  let b16 = w(b15, 116, 105) in
  let b17 = w(b16, 117, 111) in
  let b18 = w(b17, 118, 110) in
  let b19 = w(b18, 119, 32) in
  let b20 = w(b19, 120, 50) in
  let b21 = w(b20, 121, 48) in
  let b22 = w(b21, 122, 50) in
  let b23 = w(b22, 123, 52) in
  let b24 = w(b23, 124, 48) in
  let b25 = w(b24, 125, 49) in
  let b26 = w(b25, 126, 48) in
  let b27 = w(b26, 127, 49) in
  let b28 = w(b27, 128, 41) in
  let b29 = w(b28, 129, 41) in
  w(b29, 70, 30);

fn load_c20(s:ints) -> ints =
  let b0 = w(s, 100, 40) in
  let b1 = w(b0, 101, 107) in
  let b2 = w(b1, 102, 105) in
  let b3 = w(b2, 103, 99) in
  let b4 = w(b3, 104, 97) in
  let b5 = w(b4, 105, 100) in
  let b6 = w(b5, 106, 95) in
  let b7 = w(b6, 107, 112) in
  let b8 = w(b7, 108, 99) in
  let b9 = w(b8, 109, 98) in
  let b10 = w(b9, 110, 32) in
  let b11 = w(b10, 111, 40) in
  let b12 = w(b11, 112, 118) in
  let b13 = w(b12, 113, 101) in
  let b14 = w(b13, 114, 114) in
  let b15 = w(b14, 115, 115) in
  let b16 = w(b15, 116, 105) in
  let b17 = w(b16, 117, 111) in
  let b18 = w(b17, 118, 110) in
  let b19 = w(b18, 119, 41) in
  let b20 = w(b19, 120, 32) in
  let b21 = w(b20, 121, 40) in
  let b22 = w(b21, 122, 103) in
  let b23 = w(b22, 123, 101) in
  let b24 = w(b23, 124, 110) in
  let b25 = w(b24, 125, 101) in
  let b26 = w(b25, 126, 114) in
  let b27 = w(b26, 127, 97) in
  let b28 = w(b27, 128, 116) in
  let b29 = w(b28, 129, 111) in
  let b30 = w(b29, 130, 114) in
  let b31 = w(b30, 131, 32) in
  let b32 = w(b31, 132, 112) in
  let b33 = w(b32, 133, 99) in
  let b34 = w(b33, 134, 98) in
  let b35 = w(b34, 135, 110) in
  let b36 = w(b35, 136, 101) in
  let b37 = w(b36, 137, 119) in
  let b38 = w(b37, 138, 41) in
  let b39 = w(b38, 139, 41) in
  w(b39, 70, 40);

fn load_c21(s:ints) -> ints =
  let b0 = w(s, 100, 40) in
  let b1 = w(b0, 101, 107) in
  let b2 = w(b1, 102, 105) in
  let b3 = w(b2, 103, 99) in
  let b4 = w(b3, 104, 97) in
  let b5 = w(b4, 105, 100) in
  let b6 = w(b5, 106, 95) in
  let b7 = w(b6, 107, 112) in
  let b8 = w(b7, 108, 99) in
  let b9 = w(b8, 109, 98) in
  let b10 = w(b9, 110, 32) in
  let b11 = w(b10, 111, 40) in
  let b12 = w(b11, 112, 118) in
  let b13 = w(b12, 113, 101) in
  let b14 = w(b13, 114, 114) in
  let b15 = w(b14, 115, 115) in
  let b16 = w(b15, 116, 105) in
  let b17 = w(b16, 117, 111) in
  let b18 = w(b17, 118, 110) in
  let b19 = w(b18, 119, 32) in
  let b20 = w(b19, 120, 50) in
  let b21 = w(b20, 121, 48) in
  let b22 = w(b21, 122, 50) in
  let b23 = w(b22, 123, 52) in
  let b24 = w(b23, 124, 48) in
  let b25 = w(b24, 125, 49) in
  let b26 = w(b25, 126, 48) in
  let b27 = w(b26, 127, 41) in
  let b28 = w(b27, 128, 32) in
  let b29 = w(b28, 129, 40) in
  let b30 = w(b29, 130, 103) in
  let b31 = w(b30, 131, 101) in
  let b32 = w(b31, 132, 110) in
  let b33 = w(b32, 133, 101) in
  let b34 = w(b33, 134, 114) in
  let b35 = w(b34, 135, 97) in
  let b36 = w(b35, 136, 116) in
  let b37 = w(b36, 137, 111) in
  let b38 = w(b37, 138, 114) in
  let b39 = w(b38, 139, 32) in
  let b40 = w(b39, 140, 112) in
  let b41 = w(b40, 141, 99) in
  let b42 = w(b41, 142, 98) in
  let b43 = w(b42, 143, 110) in
  let b44 = w(b43, 144, 101) in
  let b45 = w(b44, 145, 119) in
  let b46 = w(b45, 146, 41) in
  let b47 = w(b46, 147, 41) in
  w(b47, 70, 48);

fn load_c22(s:ints) -> ints =
  let b0 = w(s, 100, 40) in
  let b1 = w(b0, 101, 107) in
  let b2 = w(b1, 102, 105) in
  let b3 = w(b2, 103, 99) in
  let b4 = w(b3, 104, 97) in
  let b5 = w(b4, 105, 100) in
  let b6 = w(b5, 106, 95) in
  let b7 = w(b6, 107, 112) in
  let b8 = w(b7, 108, 99) in
  let b9 = w(b8, 109, 98) in
  let b10 = w(b9, 110, 32) in
  let b11 = w(b10, 111, 40) in
  let b12 = w(b11, 112, 118) in
  let b13 = w(b12, 113, 101) in
  let b14 = w(b13, 114, 114) in
  let b15 = w(b14, 115, 115) in
  let b16 = w(b15, 116, 105) in
  let b17 = w(b16, 117, 111) in
  let b18 = w(b17, 118, 110) in
  let b19 = w(b18, 119, 32) in
  let b20 = w(b19, 120, 50) in
  let b21 = w(b20, 121, 48) in
  let b22 = w(b21, 122, 50) in
  let b23 = w(b22, 123, 52) in
  let b24 = w(b23, 124, 48) in
  let b25 = w(b24, 125, 49) in
  let b26 = w(b25, 126, 48) in
  let b27 = w(b26, 127, 49) in
  let b28 = w(b27, 128, 48) in
  let b29 = w(b28, 129, 41) in
  let b30 = w(b29, 130, 32) in
  let b31 = w(b30, 131, 40) in
  let b32 = w(b31, 132, 103) in
  let b33 = w(b32, 133, 101) in
  let b34 = w(b33, 134, 110) in
  let b35 = w(b34, 135, 101) in
  let b36 = w(b35, 136, 114) in
  let b37 = w(b36, 137, 97) in
  let b38 = w(b37, 138, 116) in
  let b39 = w(b38, 139, 111) in
  let b40 = w(b39, 140, 114) in
  let b41 = w(b40, 141, 32) in
  let b42 = w(b41, 142, 112) in
  let b43 = w(b42, 143, 99) in
  let b44 = w(b43, 144, 98) in
  let b45 = w(b44, 145, 110) in
  let b46 = w(b45, 146, 101) in
  let b47 = w(b46, 147, 119) in
  let b48 = w(b47, 148, 41) in
  let b49 = w(b48, 149, 41) in
  w(b49, 70, 50);

fn load_c23(s:ints) -> ints =
  let b0 = w(s, 100, 40) in
  let b1 = w(b0, 101, 107) in
  let b2 = w(b1, 102, 105) in
  let b3 = w(b2, 103, 99) in
  let b4 = w(b3, 104, 97) in
  let b5 = w(b4, 105, 100) in
  let b6 = w(b5, 106, 95) in
  let b7 = w(b6, 107, 112) in
  let b8 = w(b7, 108, 99) in
  let b9 = w(b8, 109, 98) in
  let b10 = w(b9, 110, 32) in
  let b11 = w(b10, 111, 40) in
  let b12 = w(b11, 112, 118) in
  let b13 = w(b12, 113, 101) in
  let b14 = w(b13, 114, 114) in
  let b15 = w(b14, 115, 115) in
  let b16 = w(b15, 116, 105) in
  let b17 = w(b16, 117, 111) in
  let b18 = w(b17, 118, 110) in
  let b19 = w(b18, 119, 32) in
  let b20 = w(b19, 120, 50) in
  let b21 = w(b20, 121, 48) in
  let b22 = w(b21, 122, 50) in
  let b23 = w(b22, 123, 52) in
  let b24 = w(b23, 124, 48) in
  let b25 = w(b24, 125, 49) in
  let b26 = w(b25, 126, 48) in
  let b27 = w(b26, 127, 97) in
  let b28 = w(b27, 128, 41) in
  let b29 = w(b28, 129, 32) in
  let b30 = w(b29, 130, 40) in
  let b31 = w(b30, 131, 103) in
  let b32 = w(b31, 132, 101) in
  let b33 = w(b32, 133, 110) in
  let b34 = w(b33, 134, 101) in
  let b35 = w(b34, 135, 114) in
  let b36 = w(b35, 136, 97) in
  let b37 = w(b36, 137, 116) in
  let b38 = w(b37, 138, 111) in
  let b39 = w(b38, 139, 114) in
  let b40 = w(b39, 140, 32) in
  let b41 = w(b40, 141, 112) in
  let b42 = w(b41, 142, 99) in
  let b43 = w(b42, 143, 98) in
  let b44 = w(b43, 144, 110) in
  let b45 = w(b44, 145, 101) in
  let b46 = w(b45, 146, 119) in
  let b47 = w(b46, 147, 41) in
  let b48 = w(b47, 148, 41) in
  w(b48, 70, 49);

fn load_c24(s:ints) -> ints =
  let b0 = w(s, 100, 40) in
  let b1 = w(b0, 101, 107) in
  let b2 = w(b1, 102, 105) in
  let b3 = w(b2, 103, 99) in
  let b4 = w(b3, 104, 97) in
  let b5 = w(b4, 105, 100) in
  let b6 = w(b5, 106, 95) in
  let b7 = w(b6, 107, 112) in
  let b8 = w(b7, 108, 99) in
  let b9 = w(b8, 109, 98) in
  let b10 = w(b9, 110, 32) in
  let b11 = w(b10, 111, 40) in
  let b12 = w(b11, 112, 118) in
  let b13 = w(b12, 113, 101) in
  let b14 = w(b13, 114, 114) in
  let b15 = w(b14, 115, 115) in
  let b16 = w(b15, 116, 105) in
  let b17 = w(b16, 117, 111) in
  let b18 = w(b17, 118, 110) in
  let b19 = w(b18, 119, 32) in
  let b20 = w(b19, 120, 50) in
  let b21 = w(b20, 121, 48) in
  let b22 = w(b21, 122, 48) in
  let b23 = w(b22, 123, 57) in
  let b24 = w(b23, 124, 49) in
  let b25 = w(b24, 125, 50) in
  let b26 = w(b25, 126, 51) in
  let b27 = w(b26, 127, 49) in
  let b28 = w(b27, 128, 41) in
  let b29 = w(b28, 129, 32) in
  let b30 = w(b29, 130, 40) in
  let b31 = w(b30, 131, 103) in
  let b32 = w(b31, 132, 101) in
  let b33 = w(b32, 133, 110) in
  let b34 = w(b33, 134, 101) in
  let b35 = w(b34, 135, 114) in
  let b36 = w(b35, 136, 97) in
  let b37 = w(b36, 137, 116) in
  let b38 = w(b37, 138, 111) in
  let b39 = w(b38, 139, 114) in
  let b40 = w(b39, 140, 32) in
  let b41 = w(b40, 141, 112) in
  let b42 = w(b41, 142, 99) in
  let b43 = w(b42, 143, 98) in
  let b44 = w(b43, 144, 110) in
  let b45 = w(b44, 145, 101) in
  let b46 = w(b45, 146, 119) in
  let b47 = w(b46, 147, 41) in
  let b48 = w(b47, 148, 41) in
  w(b48, 70, 49);

fn load_c25(s:ints) -> ints =
  let b0 = w(s, 100, 40) in
  let b1 = w(b0, 101, 107) in
  let b2 = w(b1, 102, 105) in
  let b3 = w(b2, 103, 99) in
  let b4 = w(b3, 104, 97) in
  let b5 = w(b4, 105, 100) in
  let b6 = w(b5, 106, 95) in
  let b7 = w(b6, 107, 112) in
  let b8 = w(b7, 108, 99) in
  let b9 = w(b8, 109, 98) in
  let b10 = w(b9, 110, 32) in
  let b11 = w(b10, 111, 40) in
  let b12 = w(b11, 112, 118) in
  let b13 = w(b12, 113, 101) in
  let b14 = w(b13, 114, 114) in
  let b15 = w(b14, 115, 115) in
  let b16 = w(b15, 116, 105) in
  let b17 = w(b16, 117, 111) in
  let b18 = w(b17, 118, 110) in
  let b19 = w(b18, 119, 32) in
  let b20 = w(b19, 120, 50) in
  let b21 = w(b20, 121, 48) in
  let b22 = w(b21, 122, 51) in
  let b23 = w(b22, 123, 54) in
  let b24 = w(b23, 124, 48) in
  let b25 = w(b24, 125, 49) in
  let b26 = w(b25, 126, 48) in
  let b27 = w(b26, 127, 49) in
  let b28 = w(b27, 128, 41) in
  let b29 = w(b28, 129, 32) in
  let b30 = w(b29, 130, 40) in
  let b31 = w(b30, 131, 103) in
  let b32 = w(b31, 132, 101) in
  let b33 = w(b32, 133, 110) in
  let b34 = w(b33, 134, 101) in
  let b35 = w(b34, 135, 114) in
  let b36 = w(b35, 136, 97) in
  let b37 = w(b36, 137, 116) in
  let b38 = w(b37, 138, 111) in
  let b39 = w(b38, 139, 114) in
  let b40 = w(b39, 140, 32) in
  let b41 = w(b40, 141, 112) in
  let b42 = w(b41, 142, 99) in
  let b43 = w(b42, 143, 98) in
  let b44 = w(b43, 144, 110) in
  let b45 = w(b44, 145, 101) in
  let b46 = w(b45, 146, 119) in
  let b47 = w(b46, 147, 41) in
  let b48 = w(b47, 148, 41) in
  w(b48, 70, 49);

fn load_c26(s:ints) -> ints =
  let b0 = w(s, 100, 40) in
  let b1 = w(b0, 101, 107) in
  let b2 = w(b1, 102, 105) in
  let b3 = w(b2, 103, 99) in
  let b4 = w(b3, 104, 97) in
  let b5 = w(b4, 105, 100) in
  let b6 = w(b5, 106, 95) in
  let b7 = w(b6, 107, 112) in
  let b8 = w(b7, 108, 99) in
  let b9 = w(b8, 109, 98) in
  let b10 = w(b9, 110, 32) in
  let b11 = w(b10, 111, 40) in
  let b12 = w(b11, 112, 118) in
  let b13 = w(b12, 113, 101) in
  let b14 = w(b13, 114, 114) in
  let b15 = w(b14, 115, 115) in
  let b16 = w(b15, 116, 105) in
  let b17 = w(b16, 117, 111) in
  let b18 = w(b17, 118, 110) in
  let b19 = w(b18, 119, 32) in
  let b20 = w(b19, 120, 50) in
  let b21 = w(b20, 121, 48) in
  let b22 = w(b21, 122, 50) in
  let b23 = w(b22, 123, 52) in
  let b24 = w(b23, 124, 48) in
  let b25 = w(b24, 125, 48) in
  let b26 = w(b25, 126, 49) in
  let b27 = w(b26, 127, 53) in
  let b28 = w(b27, 128, 41) in
  let b29 = w(b28, 129, 32) in
  let b30 = w(b29, 130, 40) in
  let b31 = w(b30, 131, 103) in
  let b32 = w(b31, 132, 101) in
  let b33 = w(b32, 133, 110) in
  let b34 = w(b33, 134, 101) in
  let b35 = w(b34, 135, 114) in
  let b36 = w(b35, 136, 97) in
  let b37 = w(b36, 137, 116) in
  let b38 = w(b37, 138, 111) in
  let b39 = w(b38, 139, 114) in
  let b40 = w(b39, 140, 32) in
  let b41 = w(b40, 141, 112) in
  let b42 = w(b41, 142, 99) in
  let b43 = w(b42, 143, 98) in
  let b44 = w(b43, 144, 110) in
  let b45 = w(b44, 145, 101) in
  let b46 = w(b45, 146, 119) in
  let b47 = w(b46, 147, 41) in
  let b48 = w(b47, 148, 41) in
  w(b48, 70, 49);

fn load_c27(s:ints) -> ints =
  let b0 = w(s, 100, 40) in
  let b1 = w(b0, 101, 107) in
  let b2 = w(b1, 102, 105) in
  let b3 = w(b2, 103, 99) in
  let b4 = w(b3, 104, 97) in
  let b5 = w(b4, 105, 100) in
  let b6 = w(b5, 106, 95) in
  let b7 = w(b6, 107, 112) in
  let b8 = w(b7, 108, 99) in
  let b9 = w(b8, 109, 98) in
  let b10 = w(b9, 110, 32) in
  let b11 = w(b10, 111, 40) in
  let b12 = w(b11, 112, 118) in
  let b13 = w(b12, 113, 101) in
  let b14 = w(b13, 114, 114) in
  let b15 = w(b14, 115, 115) in
  let b16 = w(b15, 116, 105) in
  let b17 = w(b16, 117, 111) in
  let b18 = w(b17, 118, 110) in
  let b19 = w(b18, 119, 32) in
  let b20 = w(b19, 120, 50) in
  let b21 = w(b20, 121, 48) in
  let b22 = w(b21, 122, 50) in
  let b23 = w(b22, 123, 52) in
  let b24 = w(b23, 124, 49) in
  let b25 = w(b24, 125, 51) in
  let b26 = w(b25, 126, 49) in
  let b27 = w(b26, 127, 53) in
  let b28 = w(b27, 128, 41) in
  let b29 = w(b28, 129, 32) in
  let b30 = w(b29, 130, 40) in
  let b31 = w(b30, 131, 103) in
  let b32 = w(b31, 132, 101) in
  let b33 = w(b32, 133, 110) in
  let b34 = w(b33, 134, 101) in
  let b35 = w(b34, 135, 114) in
  let b36 = w(b35, 136, 97) in
  let b37 = w(b36, 137, 116) in
  let b38 = w(b37, 138, 111) in
  let b39 = w(b38, 139, 114) in
  let b40 = w(b39, 140, 32) in
  let b41 = w(b40, 141, 112) in
  let b42 = w(b41, 142, 99) in
  let b43 = w(b42, 143, 98) in
  let b44 = w(b43, 144, 110) in
  let b45 = w(b44, 145, 101) in
  let b46 = w(b45, 146, 119) in
  let b47 = w(b46, 147, 41) in
  let b48 = w(b47, 148, 41) in
  w(b48, 70, 49);

fn load_c28(s:ints) -> ints =
  let b0 = w(s, 100, 40) in
  let b1 = w(b0, 101, 107) in
  let b2 = w(b1, 102, 105) in
  let b3 = w(b2, 103, 99) in
  let b4 = w(b3, 104, 97) in
  let b5 = w(b4, 105, 100) in
  let b6 = w(b5, 106, 95) in
  let b7 = w(b6, 107, 112) in
  let b8 = w(b7, 108, 99) in
  let b9 = w(b8, 109, 98) in
  let b10 = w(b9, 110, 32) in
  let b11 = w(b10, 111, 40) in
  let b12 = w(b11, 112, 118) in
  let b13 = w(b12, 113, 101) in
  let b14 = w(b13, 114, 114) in
  let b15 = w(b14, 115, 115) in
  let b16 = w(b15, 116, 105) in
  let b17 = w(b16, 117, 111) in
  let b18 = w(b17, 118, 110) in
  let b19 = w(b18, 119, 32) in
  let b20 = w(b19, 120, 50) in
  let b21 = w(b20, 121, 48) in
  let b22 = w(b21, 122, 50) in
  let b23 = w(b22, 123, 52) in
  let b24 = w(b23, 124, 48) in
  let b25 = w(b24, 125, 49) in
  let b26 = w(b25, 126, 48) in
  let b27 = w(b26, 127, 48) in
  let b28 = w(b27, 128, 41) in
  let b29 = w(b28, 129, 32) in
  let b30 = w(b29, 130, 40) in
  let b31 = w(b30, 131, 103) in
  let b32 = w(b31, 132, 101) in
  let b33 = w(b32, 133, 110) in
  let b34 = w(b33, 134, 101) in
  let b35 = w(b34, 135, 114) in
  let b36 = w(b35, 136, 97) in
  let b37 = w(b36, 137, 116) in
  let b38 = w(b37, 138, 111) in
  let b39 = w(b38, 139, 114) in
  let b40 = w(b39, 140, 32) in
  let b41 = w(b40, 141, 112) in
  let b42 = w(b41, 142, 99) in
  let b43 = w(b42, 143, 98) in
  let b44 = w(b43, 144, 110) in
  let b45 = w(b44, 145, 101) in
  let b46 = w(b45, 146, 119) in
  let b47 = w(b46, 147, 41) in
  let b48 = w(b47, 148, 41) in
  w(b48, 70, 49);

fn load_c29(s:ints) -> ints =
  let b0 = w(s, 100, 40) in
  let b1 = w(b0, 101, 107) in
  let b2 = w(b1, 102, 105) in
  let b3 = w(b2, 103, 99) in
  let b4 = w(b3, 104, 97) in
  let b5 = w(b4, 105, 100) in
  let b6 = w(b5, 106, 95) in
  let b7 = w(b6, 107, 112) in
  let b8 = w(b7, 108, 99) in
  let b9 = w(b8, 109, 98) in
  let b10 = w(b9, 110, 32) in
  let b11 = w(b10, 111, 40) in
  let b12 = w(b11, 112, 118) in
  let b13 = w(b12, 113, 101) in
  let b14 = w(b13, 114, 114) in
  let b15 = w(b14, 115, 115) in
  let b16 = w(b15, 116, 105) in
  let b17 = w(b16, 117, 111) in
  let b18 = w(b17, 118, 110) in
  let b19 = w(b18, 119, 32) in
  let b20 = w(b19, 120, 50) in
  let b21 = w(b20, 121, 48) in
  let b22 = w(b21, 122, 50) in
  let b23 = w(b22, 123, 52) in
  let b24 = w(b23, 124, 48) in
  let b25 = w(b24, 125, 49) in
  let b26 = w(b25, 126, 51) in
  let b27 = w(b26, 127, 50) in
  let b28 = w(b27, 128, 41) in
  let b29 = w(b28, 129, 32) in
  let b30 = w(b29, 130, 40) in
  let b31 = w(b30, 131, 103) in
  let b32 = w(b31, 132, 101) in
  let b33 = w(b32, 133, 110) in
  let b34 = w(b33, 134, 101) in
  let b35 = w(b34, 135, 114) in
  let b36 = w(b35, 136, 97) in
  let b37 = w(b36, 137, 116) in
  let b38 = w(b37, 138, 111) in
  let b39 = w(b38, 139, 114) in
  let b40 = w(b39, 140, 32) in
  let b41 = w(b40, 141, 112) in
  let b42 = w(b41, 142, 99) in
  let b43 = w(b42, 143, 98) in
  let b44 = w(b43, 144, 110) in
  let b45 = w(b44, 145, 101) in
  let b46 = w(b45, 146, 119) in
  let b47 = w(b46, 147, 41) in
  let b48 = w(b47, 148, 41) in
  w(b48, 70, 49);

fn load_c30(s:ints) -> ints =
  let b0 = w(s, 100, 40) in
  let b1 = w(b0, 101, 107) in
  let b2 = w(b1, 102, 105) in
  let b3 = w(b2, 103, 99) in
  let b4 = w(b3, 104, 97) in
  let b5 = w(b4, 105, 100) in
  let b6 = w(b5, 106, 95) in
  let b7 = w(b6, 107, 112) in
  let b8 = w(b7, 108, 99) in
  let b9 = w(b8, 109, 98) in
  let b10 = w(b9, 110, 32) in
  let b11 = w(b10, 111, 40) in
  let b12 = w(b11, 112, 118) in
  let b13 = w(b12, 113, 101) in
  let b14 = w(b13, 114, 114) in
  let b15 = w(b14, 115, 115) in
  let b16 = w(b15, 116, 105) in
  let b17 = w(b16, 117, 111) in
  let b18 = w(b17, 118, 110) in
  let b19 = w(b18, 119, 32) in
  let b20 = w(b19, 120, 50) in
  let b21 = w(b20, 121, 48) in
  let b22 = w(b21, 122, 50) in
  let b23 = w(b22, 123, 52) in
  let b24 = w(b23, 124, 48) in
  let b25 = w(b24, 125, 49) in
  let b26 = w(b25, 126, 48) in
  let b27 = w(b26, 127, 49) in
  let b28 = w(b27, 128, 32) in
  let b29 = w(b28, 129, 101) in
  let b30 = w(b29, 130, 120) in
  let b31 = w(b30, 131, 116) in
  let b32 = w(b31, 132, 114) in
  let b33 = w(b32, 133, 97) in
  let b34 = w(b33, 134, 41) in
  let b35 = w(b34, 135, 32) in
  let b36 = w(b35, 136, 40) in
  let b37 = w(b36, 137, 103) in
  let b38 = w(b37, 138, 101) in
  let b39 = w(b38, 139, 110) in
  let b40 = w(b39, 140, 101) in
  let b41 = w(b40, 141, 114) in
  let b42 = w(b41, 142, 97) in
  let b43 = w(b42, 143, 116) in
  let b44 = w(b43, 144, 111) in
  let b45 = w(b44, 145, 114) in
  let b46 = w(b45, 146, 32) in
  let b47 = w(b46, 147, 112) in
  let b48 = w(b47, 148, 99) in
  let b49 = w(b48, 149, 98) in
  let b50 = w(b49, 150, 110) in
  let b51 = w(b50, 151, 101) in
  let b52 = w(b51, 152, 119) in
  let b53 = w(b52, 153, 41) in
  let b54 = w(b53, 154, 41) in
  w(b54, 70, 55);

fn load_c31(s:ints) -> ints =
  let b0 = w(s, 100, 40) in
  let b1 = w(b0, 101, 107) in
  let b2 = w(b1, 102, 105) in
  let b3 = w(b2, 103, 99) in
  let b4 = w(b3, 104, 97) in
  let b5 = w(b4, 105, 100) in
  let b6 = w(b5, 106, 95) in
  let b7 = w(b6, 107, 112) in
  let b8 = w(b7, 108, 99) in
  let b9 = w(b8, 109, 98) in
  let b10 = w(b9, 110, 32) in
  let b11 = w(b10, 111, 40) in
  let b12 = w(b11, 112, 118) in
  let b13 = w(b12, 113, 101) in
  let b14 = w(b13, 114, 114) in
  let b15 = w(b14, 115, 115) in
  let b16 = w(b15, 116, 105) in
  let b17 = w(b16, 117, 111) in
  let b18 = w(b17, 118, 110) in
  let b19 = w(b18, 119, 32) in
  let b20 = w(b19, 120, 50) in
  let b21 = w(b20, 121, 48) in
  let b22 = w(b21, 122, 50) in
  let b23 = w(b22, 123, 52) in
  let b24 = w(b23, 124, 48) in
  let b25 = w(b24, 125, 49) in
  let b26 = w(b25, 126, 48) in
  let b27 = w(b26, 127, 49) in
  let b28 = w(b27, 128, 41) in
  let b29 = w(b28, 129, 32) in
  let b30 = w(b29, 130, 40) in
  let b31 = w(b30, 131, 103) in
  let b32 = w(b31, 132, 101) in
  let b33 = w(b32, 133, 110) in
  let b34 = w(b33, 134, 101) in
  let b35 = w(b34, 135, 114) in
  let b36 = w(b35, 136, 97) in
  let b37 = w(b36, 137, 116) in
  let b38 = w(b37, 138, 111) in
  let b39 = w(b38, 139, 114) in
  let b40 = w(b39, 140, 41) in
  let b41 = w(b40, 141, 41) in
  w(b41, 70, 42);

fn load_c32(s:ints) -> ints =
  let b0 = w(s, 100, 40) in
  let b1 = w(b0, 101, 107) in
  let b2 = w(b1, 102, 105) in
  let b3 = w(b2, 103, 99) in
  let b4 = w(b3, 104, 97) in
  let b5 = w(b4, 105, 100) in
  let b6 = w(b5, 106, 95) in
  let b7 = w(b6, 107, 112) in
  let b8 = w(b7, 108, 99) in
  let b9 = w(b8, 109, 98) in
  let b10 = w(b9, 110, 32) in
  let b11 = w(b10, 111, 40) in
  let b12 = w(b11, 112, 118) in
  let b13 = w(b12, 113, 101) in
  let b14 = w(b13, 114, 114) in
  let b15 = w(b14, 115, 115) in
  let b16 = w(b15, 116, 105) in
  let b17 = w(b16, 117, 111) in
  let b18 = w(b17, 118, 110) in
  let b19 = w(b18, 119, 32) in
  let b20 = w(b19, 120, 50) in
  let b21 = w(b20, 121, 48) in
  let b22 = w(b21, 122, 50) in
  let b23 = w(b22, 123, 52) in
  let b24 = w(b23, 124, 48) in
  let b25 = w(b24, 125, 49) in
  let b26 = w(b25, 126, 48) in
  let b27 = w(b26, 127, 49) in
  let b28 = w(b27, 128, 41) in
  let b29 = w(b28, 129, 32) in
  let b30 = w(b29, 130, 40) in
  let b31 = w(b30, 131, 103) in
  let b32 = w(b31, 132, 101) in
  let b33 = w(b32, 133, 110) in
  let b34 = w(b33, 134, 101) in
  let b35 = w(b34, 135, 114) in
  let b36 = w(b35, 136, 97) in
  let b37 = w(b36, 137, 116) in
  let b38 = w(b37, 138, 111) in
  let b39 = w(b38, 139, 114) in
  let b40 = w(b39, 140, 32) in
  let b41 = w(b40, 141, 34) in
  let b42 = w(b41, 142, 34) in
  let b43 = w(b42, 143, 41) in
  let b44 = w(b43, 144, 41) in
  w(b44, 70, 45);

fn load_c33(s:ints) -> ints =
  let b0 = w(s, 100, 40) in
  let b1 = w(b0, 101, 107) in
  let b2 = w(b1, 102, 105) in
  let b3 = w(b2, 103, 99) in
  let b4 = w(b3, 104, 97) in
  let b5 = w(b4, 105, 100) in
  let b6 = w(b5, 106, 95) in
  let b7 = w(b6, 107, 112) in
  let b8 = w(b7, 108, 99) in
  let b9 = w(b8, 109, 98) in
  let b10 = w(b9, 110, 32) in
  let b11 = w(b10, 111, 40) in
  let b12 = w(b11, 112, 118) in
  let b13 = w(b12, 113, 101) in
  let b14 = w(b13, 114, 114) in
  let b15 = w(b14, 115, 115) in
  let b16 = w(b15, 116, 105) in
  let b17 = w(b16, 117, 111) in
  let b18 = w(b17, 118, 110) in
  let b19 = w(b18, 119, 32) in
  let b20 = w(b19, 120, 50) in
  let b21 = w(b20, 121, 48) in
  let b22 = w(b21, 122, 50) in
  let b23 = w(b22, 123, 52) in
  let b24 = w(b23, 124, 48) in
  let b25 = w(b24, 125, 49) in
  let b26 = w(b25, 126, 48) in
  let b27 = w(b26, 127, 49) in
  let b28 = w(b27, 128, 41) in
  let b29 = w(b28, 129, 32) in
  let b30 = w(b29, 130, 40) in
  let b31 = w(b30, 131, 103) in
  let b32 = w(b31, 132, 101) in
  let b33 = w(b32, 133, 110) in
  let b34 = w(b33, 134, 101) in
  let b35 = w(b34, 135, 114) in
  let b36 = w(b35, 136, 97) in
  let b37 = w(b36, 137, 116) in
  let b38 = w(b37, 138, 111) in
  let b39 = w(b38, 139, 114) in
  let b40 = w(b39, 140, 32) in
  let b41 = w(b40, 141, 112) in
  let b42 = w(b41, 142, 99) in
  let b43 = w(b42, 143, 98) in
  let b44 = w(b43, 144, 110) in
  let b45 = w(b44, 145, 101) in
  let b46 = w(b45, 146, 119) in
  let b47 = w(b46, 147, 32) in
  let b48 = w(b47, 148, 101) in
  let b49 = w(b48, 149, 120) in
  let b50 = w(b49, 150, 116) in
  let b51 = w(b50, 151, 114) in
  let b52 = w(b51, 152, 97) in
  let b53 = w(b52, 153, 41) in
  let b54 = w(b53, 154, 41) in
  w(b54, 70, 55);

fn load_c34(s:ints) -> ints =
  let b0 = w(s, 100, 40) in
  let b1 = w(b0, 101, 107) in
  let b2 = w(b1, 102, 105) in
  let b3 = w(b2, 103, 99) in
  let b4 = w(b3, 104, 97) in
  let b5 = w(b4, 105, 100) in
  let b6 = w(b5, 106, 95) in
  let b7 = w(b6, 107, 112) in
  let b8 = w(b7, 108, 99) in
  let b9 = w(b8, 109, 98) in
  let b10 = w(b9, 110, 32) in
  let b11 = w(b10, 111, 40) in
  let b12 = w(b11, 112, 118) in
  let b13 = w(b12, 113, 101) in
  let b14 = w(b13, 114, 114) in
  let b15 = w(b14, 115, 115) in
  let b16 = w(b15, 116, 105) in
  let b17 = w(b16, 117, 111) in
  let b18 = w(b17, 118, 110) in
  let b19 = w(b18, 119, 32) in
  let b20 = w(b19, 120, 50) in
  let b21 = w(b20, 121, 48) in
  let b22 = w(b21, 122, 50) in
  let b23 = w(b22, 123, 52) in
  let b24 = w(b23, 124, 48) in
  let b25 = w(b24, 125, 49) in
  let b26 = w(b25, 126, 48) in
  let b27 = w(b26, 127, 49) in
  let b28 = w(b27, 128, 41) in
  let b29 = w(b28, 129, 32) in
  let b30 = w(b29, 130, 40) in
  let b31 = w(b30, 131, 103) in
  let b32 = w(b31, 132, 101) in
  let b33 = w(b32, 133, 110) in
  let b34 = w(b33, 134, 101) in
  let b35 = w(b34, 135, 114) in
  let b36 = w(b35, 136, 97) in
  let b37 = w(b36, 137, 116) in
  let b38 = w(b37, 138, 111) in
  let b39 = w(b38, 139, 114) in
  let b40 = w(b39, 140, 32) in
  let b41 = w(b40, 141, 112) in
  let b42 = w(b41, 142, 99) in
  let b43 = w(b42, 143, 98) in
  let b44 = w(b43, 144, 110) in
  let b45 = w(b44, 145, 101) in
  let b46 = w(b45, 146, 119) in
  let b47 = w(b46, 147, 41) in
  w(b47, 70, 48);

fn load_c35(s:ints) -> ints =
  let b0 = w(s, 100, 40) in
  let b1 = w(b0, 101, 107) in
  let b2 = w(b1, 102, 105) in
  let b3 = w(b2, 103, 99) in
  let b4 = w(b3, 104, 97) in
  let b5 = w(b4, 105, 100) in
  let b6 = w(b5, 106, 95) in
  let b7 = w(b6, 107, 112) in
  let b8 = w(b7, 108, 99) in
  let b9 = w(b8, 109, 98) in
  let b10 = w(b9, 110, 32) in
  let b11 = w(b10, 111, 40) in
  let b12 = w(b11, 112, 118) in
  let b13 = w(b12, 113, 101) in
  let b14 = w(b13, 114, 114) in
  let b15 = w(b14, 115, 115) in
  let b16 = w(b15, 116, 105) in
  let b17 = w(b16, 117, 111) in
  let b18 = w(b17, 118, 110) in
  let b19 = w(b18, 119, 32) in
  let b20 = w(b19, 120, 50) in
  let b21 = w(b20, 121, 48) in
  let b22 = w(b21, 122, 50) in
  let b23 = w(b22, 123, 52) in
  let b24 = w(b23, 124, 48) in
  let b25 = w(b24, 125, 49) in
  let b26 = w(b25, 126, 48) in
  let b27 = w(b26, 127, 49) in
  let b28 = w(b27, 128, 41) in
  let b29 = w(b28, 129, 32) in
  let b30 = w(b29, 130, 40) in
  let b31 = w(b30, 131, 103) in
  let b32 = w(b31, 132, 101) in
  let b33 = w(b32, 133, 110) in
  let b34 = w(b33, 134, 101) in
  let b35 = w(b34, 135, 114) in
  let b36 = w(b35, 136, 97) in
  let b37 = w(b36, 137, 116) in
  let b38 = w(b37, 138, 111) in
  let b39 = w(b38, 139, 114) in
  let b40 = w(b39, 140, 32) in
  let b41 = w(b40, 141, 112) in
  let b42 = w(b41, 142, 99) in
  let b43 = w(b42, 143, 98) in
  let b44 = w(b43, 144, 110) in
  let b45 = w(b44, 145, 101) in
  let b46 = w(b45, 146, 119) in
  let b47 = w(b46, 147, 41) in
  let b48 = w(b47, 148, 41) in
  let b49 = w(b48, 149, 41) in
  w(b49, 70, 50);

fn load_c36(s:ints) -> ints =
  let b0 = w(s, 100, 40) in
  let b1 = w(b0, 101, 107) in
  let b2 = w(b1, 102, 105) in
  let b3 = w(b2, 103, 99) in
  let b4 = w(b3, 104, 97) in
  let b5 = w(b4, 105, 100) in
  let b6 = w(b5, 106, 95) in
  let b7 = w(b6, 107, 112) in
  let b8 = w(b7, 108, 99) in
  let b9 = w(b8, 109, 98) in
  let b10 = w(b9, 110, 32) in
  let b11 = w(b10, 111, 40) in
  let b12 = w(b11, 112, 118) in
  let b13 = w(b12, 113, 101) in
  let b14 = w(b13, 114, 114) in
  let b15 = w(b14, 115, 115) in
  let b16 = w(b15, 116, 105) in
  let b17 = w(b16, 117, 111) in
  let b18 = w(b17, 118, 110) in
  let b19 = w(b18, 119, 32) in
  let b20 = w(b19, 120, 50) in
  let b21 = w(b20, 121, 48) in
  let b22 = w(b21, 122, 50) in
  let b23 = w(b22, 123, 52) in
  let b24 = w(b23, 124, 48) in
  let b25 = w(b24, 125, 49) in
  let b26 = w(b25, 126, 48) in
  let b27 = w(b26, 127, 49) in
  let b28 = w(b27, 128, 41) in
  let b29 = w(b28, 129, 32) in
  let b30 = w(b29, 130, 40) in
  let b31 = w(b30, 131, 103) in
  let b32 = w(b31, 132, 101) in
  let b33 = w(b32, 133, 110) in
  let b34 = w(b33, 134, 101) in
  let b35 = w(b34, 135, 114) in
  let b36 = w(b35, 136, 97) in
  let b37 = w(b36, 137, 116) in
  let b38 = w(b37, 138, 111) in
  let b39 = w(b38, 139, 114) in
  let b40 = w(b39, 140, 32) in
  let b41 = w(b40, 141, 34) in
  let b42 = w(b41, 142, 117) in
  let b43 = w(b42, 143, 110) in
  let b44 = w(b43, 144, 116) in
  let b45 = w(b44, 145, 101) in
  let b46 = w(b45, 146, 114) in
  let b47 = w(b46, 147, 109) in
  let b48 = w(b47, 148, 105) in
  let b49 = w(b48, 149, 110) in
  let b50 = w(b49, 150, 97) in
  let b51 = w(b50, 151, 116) in
  let b52 = w(b51, 152, 101) in
  let b53 = w(b52, 153, 100) in
  let b54 = w(b53, 154, 41) in
  let b55 = w(b54, 155, 41) in
  w(b55, 70, 56);

fn load_c37(s:ints) -> ints =
  let b0 = w(s, 100, 40) in
  let b1 = w(b0, 101, 107) in
  let b2 = w(b1, 102, 105) in
  let b3 = w(b2, 103, 99) in
  let b4 = w(b3, 104, 97) in
  let b5 = w(b4, 105, 100) in
  let b6 = w(b5, 106, 95) in
  let b7 = w(b6, 107, 112) in
  let b8 = w(b7, 108, 99) in
  let b9 = w(b8, 109, 98) in
  let b10 = w(b9, 110, 32) in
  let b11 = w(b10, 111, 40) in
  let b12 = w(b11, 112, 118) in
  let b13 = w(b12, 113, 101) in
  let b14 = w(b13, 114, 114) in
  let b15 = w(b14, 115, 115) in
  let b16 = w(b15, 116, 105) in
  let b17 = w(b16, 117, 111) in
  let b18 = w(b17, 118, 110) in
  let b19 = w(b18, 119, 32) in
  let b20 = w(b19, 120, 50) in
  let b21 = w(b20, 121, 48) in
  let b22 = w(b21, 122, 50) in
  let b23 = w(b22, 123, 52) in
  let b24 = w(b23, 124, 48) in
  let b25 = w(b24, 125, 49) in
  let b26 = w(b25, 126, 48) in
  let b27 = w(b26, 127, 49) in
  let b28 = w(b27, 128, 41) in
  let b29 = w(b28, 129, 32) in
  let b30 = w(b29, 130, 40) in
  let b31 = w(b30, 131, 103) in
  let b32 = w(b31, 132, 101) in
  let b33 = w(b32, 133, 110) in
  let b34 = w(b33, 134, 101) in
  let b35 = w(b34, 135, 114) in
  let b36 = w(b35, 136, 97) in
  let b37 = w(b36, 137, 116) in
  let b38 = w(b37, 138, 111) in
  let b39 = w(b38, 139, 114) in
  let b40 = w(b39, 140, 32) in
  let b41 = w(b40, 141, 34) in
  let b42 = w(b41, 142, 97) in
  let b43 = w(b42, 143, 98) in
  let b44 = w(b43, 144, 99) in
  let b45 = w(b44, 145, 92) in
  w(b45, 70, 46);

fn load_c38(s:ints) -> ints =
  let b0 = w(s, 100, 40) in
  let b1 = w(b0, 101, 107) in
  let b2 = w(b1, 102, 105) in
  let b3 = w(b2, 103, 99) in
  let b4 = w(b3, 104, 97) in
  let b5 = w(b4, 105, 100) in
  let b6 = w(b5, 106, 95) in
  let b7 = w(b6, 107, 112) in
  let b8 = w(b7, 108, 99) in
  let b9 = w(b8, 109, 98) in
  let b10 = w(b9, 110, 32) in
  let b11 = w(b10, 111, 40) in
  let b12 = w(b11, 112, 118) in
  let b13 = w(b12, 113, 101) in
  let b14 = w(b13, 114, 114) in
  let b15 = w(b14, 115, 115) in
  let b16 = w(b15, 116, 105) in
  let b17 = w(b16, 117, 111) in
  let b18 = w(b17, 118, 110) in
  let b19 = w(b18, 119, 32) in
  let b20 = w(b19, 120, 50) in
  let b21 = w(b20, 121, 48) in
  let b22 = w(b21, 122, 50) in
  let b23 = w(b22, 123, 52) in
  let b24 = w(b23, 124, 48) in
  let b25 = w(b24, 125, 49) in
  let b26 = w(b25, 126, 48) in
  let b27 = w(b26, 127, 49) in
  let b28 = w(b27, 128, 41) in
  let b29 = w(b28, 129, 32) in
  let b30 = w(b29, 130, 40) in
  let b31 = w(b30, 131, 103) in
  let b32 = w(b31, 132, 101) in
  let b33 = w(b32, 133, 110) in
  let b34 = w(b33, 134, 101) in
  let b35 = w(b34, 135, 114) in
  let b36 = w(b35, 136, 97) in
  let b37 = w(b36, 137, 116) in
  let b38 = w(b37, 138, 111) in
  let b39 = w(b38, 139, 114) in
  let b40 = w(b39, 140, 32) in
  let b41 = w(b40, 141, 112) in
  let b42 = w(b41, 142, 99) in
  let b43 = w(b42, 143, 98) in
  let b44 = w(b43, 144, 110) in
  let b45 = w(b44, 145, 101) in
  let b46 = w(b45, 146, 119) in
  let b47 = w(b46, 147, 41) in
  let b48 = w(b47, 148, 32) in
  let b49 = w(b48, 149, 40) in
  let b50 = w(b49, 150, 40) in
  let b51 = w(b50, 151, 40) in
  let b52 = w(b51, 152, 40) in
  let b53 = w(b52, 153, 40) in
  let b54 = w(b53, 154, 40) in
  let b55 = w(b54, 155, 40) in
  let b56 = w(b55, 156, 40) in
  let b57 = w(b56, 157, 40) in
  let b58 = w(b57, 158, 40) in
  let b59 = w(b58, 159, 40) in
  let b60 = w(b59, 160, 40) in
  let b61 = w(b60, 161, 40) in
  let b62 = w(b61, 162, 40) in
  let b63 = w(b62, 163, 40) in
  let b64 = w(b63, 164, 40) in
  let b65 = w(b64, 165, 40) in
  let b66 = w(b65, 166, 40) in
  let b67 = w(b66, 167, 40) in
  let b68 = w(b67, 168, 40) in
  let b69 = w(b68, 169, 40) in
  let b70 = w(b69, 170, 40) in
  let b71 = w(b70, 171, 40) in
  let b72 = w(b71, 172, 40) in
  let b73 = w(b72, 173, 40) in
  let b74 = w(b73, 174, 40) in
  let b75 = w(b74, 175, 40) in
  let b76 = w(b75, 176, 40) in
  let b77 = w(b76, 177, 40) in
  let b78 = w(b77, 178, 40) in
  let b79 = w(b78, 179, 40) in
  let b80 = w(b79, 180, 40) in
  let b81 = w(b80, 181, 97) in
  let b82 = w(b81, 182, 41) in
  let b83 = w(b82, 183, 41) in
  let b84 = w(b83, 184, 41) in
  let b85 = w(b84, 185, 41) in
  let b86 = w(b85, 186, 41) in
  let b87 = w(b86, 187, 41) in
  let b88 = w(b87, 188, 41) in
  let b89 = w(b88, 189, 41) in
  let b90 = w(b89, 190, 41) in
  let b91 = w(b90, 191, 41) in
  let b92 = w(b91, 192, 41) in
  let b93 = w(b92, 193, 41) in
  let b94 = w(b93, 194, 41) in
  let b95 = w(b94, 195, 41) in
  let b96 = w(b95, 196, 41) in
  let b97 = w(b96, 197, 41) in
  let b98 = w(b97, 198, 41) in
  let b99 = w(b98, 199, 41) in
  let b100 = w(b99, 200, 41) in
  let b101 = w(b100, 201, 41) in
  let b102 = w(b101, 202, 41) in
  let b103 = w(b102, 203, 41) in
  let b104 = w(b103, 204, 41) in
  let b105 = w(b104, 205, 41) in
  let b106 = w(b105, 206, 41) in
  let b107 = w(b106, 207, 41) in
  let b108 = w(b107, 208, 41) in
  let b109 = w(b108, 209, 41) in
  let b110 = w(b109, 210, 41) in
  let b111 = w(b110, 211, 41) in
  let b112 = w(b111, 212, 41) in
  let b113 = w(b112, 213, 41) in
  let b114 = w(b113, 214, 41) in
  w(b114, 70, 115);

fn load_c39(s:ints) -> ints =
  let b0 = w(s, 100, 40) in
  let b1 = w(b0, 101, 107) in
  let b2 = w(b1, 102, 105) in
  let b3 = w(b2, 103, 99) in
  let b4 = w(b3, 104, 97) in
  let b5 = w(b4, 105, 100) in
  let b6 = w(b5, 106, 95) in
  let b7 = w(b6, 107, 112) in
  let b8 = w(b7, 108, 99) in
  let b9 = w(b8, 109, 98) in
  let b10 = w(b9, 110, 32) in
  let b11 = w(b10, 111, 40) in
  let b12 = w(b11, 112, 118) in
  let b13 = w(b12, 113, 101) in
  let b14 = w(b13, 114, 114) in
  let b15 = w(b14, 115, 115) in
  let b16 = w(b15, 116, 105) in
  let b17 = w(b16, 117, 111) in
  let b18 = w(b17, 118, 110) in
  let b19 = w(b18, 119, 32) in
  let b20 = w(b19, 120, 50) in
  let b21 = w(b20, 121, 48) in
  let b22 = w(b21, 122, 50) in
  let b23 = w(b22, 123, 52) in
  let b24 = w(b23, 124, 48) in
  let b25 = w(b24, 125, 49) in
  let b26 = w(b25, 126, 48) in
  let b27 = w(b26, 127, 49) in
  let b28 = w(b27, 128, 41) in
  let b29 = w(b28, 129, 32) in
  let b30 = w(b29, 130, 40) in
  let b31 = w(b30, 131, 103) in
  let b32 = w(b31, 132, 101) in
  let b33 = w(b32, 133, 110) in
  let b34 = w(b33, 134, 101) in
  let b35 = w(b34, 135, 114) in
  let b36 = w(b35, 136, 97) in
  let b37 = w(b36, 137, 116) in
  let b38 = w(b37, 138, 111) in
  let b39 = w(b38, 139, 114) in
  let b40 = w(b39, 140, 32) in
  let b41 = w(b40, 141, 112) in
  let b42 = w(b41, 142, 99) in
  let b43 = w(b42, 143, 98) in
  let b44 = w(b43, 144, 110) in
  let b45 = w(b44, 145, 101) in
  let b46 = w(b45, 146, 119) in
  let b47 = w(b46, 147, 41) in
  let b48 = w(b47, 148, 41) in
  let b49 = w(b48, 149, 120) in
  w(b49, 70, 50);

fn load_c40(s:ints) -> ints =
  let b0 = w(s, 100, 40) in
  let b1 = w(b0, 101, 107) in
  let b2 = w(b1, 102, 105) in
  let b3 = w(b2, 103, 99) in
  let b4 = w(b3, 104, 97) in
  let b5 = w(b4, 105, 100) in
  let b6 = w(b5, 106, 95) in
  let b7 = w(b6, 107, 112) in
  let b8 = w(b7, 108, 99) in
  let b9 = w(b8, 109, 98) in
  let b10 = w(b9, 110, 32) in
  let b11 = w(b10, 111, 40) in
  let b12 = w(b11, 112, 119) in
  let b13 = w(b12, 113, 114) in
  let b14 = w(b13, 114, 97) in
  let b15 = w(b14, 115, 112) in
  let b16 = w(b15, 116, 32) in
  let b17 = w(b16, 117, 40) in
  let b18 = w(b17, 118, 118) in
  let b19 = w(b18, 119, 101) in
  let b20 = w(b19, 120, 114) in
  let b21 = w(b20, 121, 115) in
  let b22 = w(b21, 122, 105) in
  let b23 = w(b22, 123, 111) in
  let b24 = w(b23, 124, 110) in
  let b25 = w(b24, 125, 32) in
  let b26 = w(b25, 126, 50) in
  let b27 = w(b26, 127, 48) in
  let b28 = w(b27, 128, 50) in
  let b29 = w(b28, 129, 52) in
  let b30 = w(b29, 130, 48) in
  let b31 = w(b30, 131, 49) in
  let b32 = w(b31, 132, 48) in
  let b33 = w(b32, 133, 49) in
  let b34 = w(b33, 134, 41) in
  let b35 = w(b34, 135, 41) in
  let b36 = w(b35, 136, 32) in
  let b37 = w(b36, 137, 40) in
  let b38 = w(b37, 138, 103) in
  let b39 = w(b38, 139, 101) in
  let b40 = w(b39, 140, 110) in
  let b41 = w(b40, 141, 101) in
  let b42 = w(b41, 142, 114) in
  let b43 = w(b42, 143, 97) in
  let b44 = w(b43, 144, 116) in
  let b45 = w(b44, 145, 111) in
  let b46 = w(b45, 146, 114) in
  let b47 = w(b46, 147, 32) in
  let b48 = w(b47, 148, 112) in
  let b49 = w(b48, 149, 99) in
  let b50 = w(b49, 150, 98) in
  let b51 = w(b50, 151, 110) in
  let b52 = w(b51, 152, 101) in
  let b53 = w(b52, 153, 119) in
  let b54 = w(b53, 154, 41) in
  let b55 = w(b54, 155, 41) in
  w(b55, 70, 56);

fn load_c41(s:ints) -> ints =
  let b0 = w(s, 100, 40) in
  let b1 = w(b0, 101, 107) in
  let b2 = w(b1, 102, 105) in
  let b3 = w(b2, 103, 99) in
  let b4 = w(b3, 104, 97) in
  let b5 = w(b4, 105, 100) in
  let b6 = w(b5, 106, 95) in
  let b7 = w(b6, 107, 112) in
  let b8 = w(b7, 108, 99) in
  let b9 = w(b8, 109, 98) in
  let b10 = w(b9, 110, 32) in
  let b11 = w(b10, 111, 40) in
  let b12 = w(b11, 112, 118) in
  let b13 = w(b12, 113, 101) in
  let b14 = w(b13, 114, 114) in
  let b15 = w(b14, 115, 115) in
  let b16 = w(b15, 116, 105) in
  let b17 = w(b16, 117, 111) in
  let b18 = w(b17, 118, 110) in
  let b19 = w(b18, 119, 32) in
  let b20 = w(b19, 120, 50) in
  let b21 = w(b20, 121, 48) in
  let b22 = w(b21, 122, 50) in
  let b23 = w(b22, 123, 52) in
  let b24 = w(b23, 124, 48) in
  let b25 = w(b24, 125, 49) in
  let b26 = w(b25, 126, 48) in
  let b27 = w(b26, 127, 49) in
  let b28 = w(b27, 128, 41) in
  let b29 = w(b28, 129, 32) in
  let b30 = w(b29, 130, 40) in
  let b31 = w(b30, 131, 119) in
  let b32 = w(b31, 132, 114) in
  let b33 = w(b32, 133, 97) in
  let b34 = w(b33, 134, 112) in
  let b35 = w(b34, 135, 32) in
  let b36 = w(b35, 136, 40) in
  let b37 = w(b36, 137, 103) in
  let b38 = w(b37, 138, 101) in
  let b39 = w(b38, 139, 110) in
  let b40 = w(b39, 140, 101) in
  let b41 = w(b40, 141, 114) in
  let b42 = w(b41, 142, 97) in
  let b43 = w(b42, 143, 116) in
  let b44 = w(b43, 144, 111) in
  let b45 = w(b44, 145, 114) in
  let b46 = w(b45, 146, 32) in
  let b47 = w(b46, 147, 112) in
  let b48 = w(b47, 148, 99) in
  let b49 = w(b48, 149, 98) in
  let b50 = w(b49, 150, 110) in
  let b51 = w(b50, 151, 101) in
  let b52 = w(b51, 152, 119) in
  let b53 = w(b52, 153, 41) in
  let b54 = w(b53, 154, 41) in
  let b55 = w(b54, 155, 41) in
  w(b55, 70, 56);

fn load_c42(s:ints) -> ints =
  let b0 = w(s, 100, 40) in
  let b1 = w(b0, 101, 107) in
  let b2 = w(b1, 102, 105) in
  let b3 = w(b2, 103, 99) in
  let b4 = w(b3, 104, 97) in
  let b5 = w(b4, 105, 100) in
  let b6 = w(b5, 106, 95) in
  let b7 = w(b6, 107, 112) in
  let b8 = w(b7, 108, 99) in
  let b9 = w(b8, 109, 98) in
  let b10 = w(b9, 110, 32) in
  let b11 = w(b10, 111, 40) in
  let b12 = w(b11, 112, 118) in
  let b13 = w(b12, 113, 101) in
  let b14 = w(b13, 114, 114) in
  let b15 = w(b14, 115, 115) in
  let b16 = w(b15, 116, 105) in
  let b17 = w(b16, 117, 111) in
  let b18 = w(b17, 118, 110) in
  let b19 = w(b18, 119, 32) in
  let b20 = w(b19, 120, 50) in
  let b21 = w(b20, 121, 48) in
  let b22 = w(b21, 122, 50) in
  let b23 = w(b22, 123, 52) in
  let b24 = w(b23, 124, 48) in
  let b25 = w(b24, 125, 49) in
  let b26 = w(b25, 126, 48) in
  let b27 = w(b26, 127, 49) in
  let b28 = w(b27, 128, 41) in
  let b29 = w(b28, 129, 32) in
  let b30 = w(b29, 130, 40) in
  let b31 = w(b30, 131, 103) in
  let b32 = w(b31, 132, 101) in
  let b33 = w(b32, 133, 110) in
  let b34 = w(b33, 134, 101) in
  let b35 = w(b34, 135, 114) in
  let b36 = w(b35, 136, 97) in
  let b37 = w(b36, 137, 116) in
  let b38 = w(b37, 138, 111) in
  let b39 = w(b38, 139, 114) in
  let b40 = w(b39, 140, 32) in
  let b41 = w(b40, 141, 112) in
  let b42 = w(b41, 142, 99) in
  let b43 = w(b42, 143, 98) in
  let b44 = w(b43, 144, 110) in
  let b45 = w(b44, 145, 101) in
  let b46 = w(b45, 146, 119) in
  let b47 = w(b46, 147, 41) in
  let b48 = w(b47, 148, 32) in
  let b49 = w(b48, 149, 128) in
  let b50 = w(b49, 150, 41) in
  w(b50, 70, 51);

fn load_c43(s:ints) -> ints =
  let b0 = w(s, 100, 40) in
  let b1 = w(b0, 101, 107) in
  let b2 = w(b1, 102, 105) in
  let b3 = w(b2, 103, 99) in
  let b4 = w(b3, 104, 97) in
  let b5 = w(b4, 105, 100) in
  let b6 = w(b5, 106, 95) in
  let b7 = w(b6, 107, 112) in
  let b8 = w(b7, 108, 99) in
  let b9 = w(b8, 109, 98) in
  let b10 = w(b9, 110, 32) in
  let b11 = w(b10, 111, 40) in
  let b12 = w(b11, 112, 118) in
  let b13 = w(b12, 113, 101) in
  let b14 = w(b13, 114, 114) in
  let b15 = w(b14, 115, 115) in
  let b16 = w(b15, 116, 105) in
  let b17 = w(b16, 117, 111) in
  let b18 = w(b17, 118, 110) in
  let b19 = w(b18, 119, 32) in
  let b20 = w(b19, 120, 50) in
  let b21 = w(b20, 121, 48) in
  let b22 = w(b21, 122, 50) in
  let b23 = w(b22, 123, 52) in
  let b24 = w(b23, 124, 48) in
  let b25 = w(b24, 125, 49) in
  let b26 = w(b25, 126, 48) in
  let b27 = w(b26, 127, 49) in
  let b28 = w(b27, 128, 41) in
  let b29 = w(b28, 129, 32) in
  let b30 = w(b29, 130, 40) in
  let b31 = w(b30, 131, 103) in
  let b32 = w(b31, 132, 101) in
  let b33 = w(b32, 133, 110) in
  let b34 = w(b33, 134, 101) in
  let b35 = w(b34, 135, 114) in
  let b36 = w(b35, 136, 97) in
  let b37 = w(b36, 137, 116) in
  let b38 = w(b37, 138, 111) in
  let b39 = w(b38, 139, 114) in
  let b40 = w(b39, 140, 32) in
  let b41 = w(b40, 141, 34) in
  let b42 = w(b41, 142, 97) in
  let b43 = w(b42, 143, 1) in
  let b44 = w(b43, 144, 98) in
  let b45 = w(b44, 145, 34) in
  let b46 = w(b45, 146, 41) in
  let b47 = w(b46, 147, 41) in
  w(b47, 70, 48);

fn sum_step(s:ints, i:int) -> ints = w(s, 60, r(s, 60) + r(s, i));

fn main(s:ints) -> ints =
  let l0 = load_c0(s) in
  let r0 = run_case(l0, 0, 1) in
  let l1 = load_c1(r0) in
  let r1 = run_case(l1, 1, 1) in
  let l2 = load_c2(r1) in
  let r2 = run_case(l2, 2, 1) in
  let l3 = load_c3(r2) in
  let r3 = run_case(l3, 3, 1) in
  let l4 = load_c4(r3) in
  let r4 = run_case(l4, 4, 1) in
  let l5 = load_c5(r4) in
  let r5 = run_case(l5, 5, 1) in
  let l6 = load_c6(r5) in
  let r6 = run_case(l6, 6, 1) in
  let l7 = load_c7(r6) in
  let r7 = run_case(l7, 7, 1) in
  let l8 = load_c8(r7) in
  let r8 = run_case(l8, 8, 1) in
  let l9 = load_c9(r8) in
  let r9 = run_case(l9, 9, 1) in
  let l10 = load_c10(r9) in
  let r10 = run_case(l10, 10, 1) in
  let l11 = load_c11(r10) in
  let r11 = run_case(l11, 11, 1) in
  let l12 = load_c12(r11) in
  let r12 = run_case(l12, 12, 0) in
  let l13 = load_c13(r12) in
  let r13 = run_case(l13, 13, 0) in
  let l14 = load_c14(r13) in
  let r14 = run_case(l14, 14, 0) in
  let l15 = load_c15(r14) in
  let r15 = run_case(l15, 15, 0) in
  let l16 = load_c16(r15) in
  let r16 = run_case(l16, 16, 0) in
  let l17 = load_c17(r16) in
  let r17 = run_case(l17, 17, 0) in
  let l18 = load_c18(r17) in
  let r18 = run_case(l18, 18, 0) in
  let l19 = load_c19(r18) in
  let r19 = run_case(l19, 19, 0) in
  let l20 = load_c20(r19) in
  let r20 = run_case(l20, 20, 0) in
  let l21 = load_c21(r20) in
  let r21 = run_case(l21, 21, 0) in
  let l22 = load_c22(r21) in
  let r22 = run_case(l22, 22, 0) in
  let l23 = load_c23(r22) in
  let r23 = run_case(l23, 23, 0) in
  let l24 = load_c24(r23) in
  let r24 = run_case(l24, 24, 0) in
  let l25 = load_c25(r24) in
  let r25 = run_case(l25, 25, 0) in
  let l26 = load_c26(r25) in
  let r26 = run_case(l26, 26, 0) in
  let l27 = load_c27(r26) in
  let r27 = run_case(l27, 27, 0) in
  let l28 = load_c28(r27) in
  let r28 = run_case(l28, 28, 0) in
  let l29 = load_c29(r28) in
  let r29 = run_case(l29, 29, 0) in
  let l30 = load_c30(r29) in
  let r30 = run_case(l30, 30, 0) in
  let l31 = load_c31(r30) in
  let r31 = run_case(l31, 31, 0) in
  let l32 = load_c32(r31) in
  let r32 = run_case(l32, 32, 0) in
  let l33 = load_c33(r32) in
  let r33 = run_case(l33, 33, 0) in
  let l34 = load_c34(r33) in
  let r34 = run_case(l34, 34, 0) in
  let l35 = load_c35(r34) in
  let r35 = run_case(l35, 35, 0) in
  let l36 = load_c36(r35) in
  let r36 = run_case(l36, 36, 0) in
  let l37 = load_c37(r36) in
  let r37 = run_case(l37, 37, 0) in
  let l38 = load_c38(r37) in
  let r38 = run_case(l38, 38, 0) in
  let l39 = load_c39(r38) in
  let r39 = run_case(l39, 39, 0) in
  let l40 = load_c40(r39) in
  let r40 = run_case(l40, 40, 0) in
  let l41 = load_c41(r40) in
  let r41 = run_case(l41, 41, 0) in
  let l42 = load_c42(r41) in
  let r42 = run_case(l42, 42, 0) in
  let l43 = load_c43(r42) in
  let r43 = run_case(l43, 43, 0) in
  let sc0 = w(r43, 60, 0) in
  let sc1 = iterate(sum_step, 44, sc0) in
  w(sc1, 61, 44);
