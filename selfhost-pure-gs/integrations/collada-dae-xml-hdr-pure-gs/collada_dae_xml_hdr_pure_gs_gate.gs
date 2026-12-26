// collada_dae_xml_hdr_pure_gs_gate.gs
// COLLADA 1.4/1.5 (.DAE) XML framing validator in pure GS zero-libc ELF64.
// Checks: optional <?xml ...?>, root <COLLADA xmlns="...collada.org/..." version="1.4.0|1.4.1|1.5.0">,
// required <asset><up_axis>(X_UP|Y_UP|Z_UP)</up_axis></asset>, optional <library_geometries>,
// tag balance (depth <= 16), closing </COLLADA>, and control-byte rejection.
//
// Memory map (s:ints, --geo 16384,0,0 --region-result):
//   0..255      : raw ASCII/UTF-8 .DAE buffer
//   1024        : parse error code (0=OK, 1..12=reject)
//   1025        : version code (1=1.4.0, 2=1.4.1, 3=1.5.0, 0=invalid)
//   1026        : up_axis code (1=X_UP, 2=Y_UP, 3=Z_UP, 0=invalid)
//   1027        : library_geometries seen flag
//   1028        : tag open count
//   1029        : tag close count
//   1030        : max tag depth
//   1031        : current tag depth
//   4096..4139  : per-test pass flag (1=PASS, 0=FAIL) for tid 0..43
//   4200..4243  : per-test actual value
//   16000..16006: (all_ok, passed, 44, first_fail, group_a_passed, group_b_ok, 0x444145)

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn is_ctrl(c:int) -> int =
  ((c < 32 && c != 9 && c != 10 && c != 13) || c == 127) ? 1 : 0;

fn eq4(s:ints, o:int, a:int, b:int, c:int, d:int) -> int =
  (r(s, o) == a && r(s, o + 1) == b && r(s, o + 2) == c && r(s, o + 3) == d) ? 1 : 0;
fn eq5(s:ints, o:int, a:int, b:int, c:int, d:int, e:int) -> int =
  (eq4(s, o, a, b, c, d) == 1 && r(s, o + 4) == e) ? 1 : 0;
fn eq6(s:ints, o:int, a:int, b:int, c:int, d:int, e:int, f:int) -> int =
  (eq5(s, o, a, b, c, d, e) == 1 && r(s, o + 5) == f) ? 1 : 0;
fn eq8(s:ints, o:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int, h:int) -> int =
  (eq4(s, o, a, b, c, d) == 1 && eq4(s, o + 4, e, f, g, h) == 1) ? 1 : 0;

// Keyword matchers at offset o
fn m_xml(s:ints, o:int) -> int = eq5(s, o, 60, 63, 120, 109, 108); // "<?xml"
fn m_collada(s:ints, o:int) -> int = eq8(s, o, 60, 67, 79, 76, 76, 65, 68, 65); // "<COLLADA"
fn m_end_collada(s:ints, o:int) -> int =
  (r(s, o) == 60 && r(s, o + 1) == 47 && eq8(s, o + 2, 67, 79, 76, 76, 65, 68, 65, 62) == 1) ? 1 : 0; // "</COLLADA>"
fn m_xmlns(s:ints, o:int) -> int = eq6(s, o, 120, 109, 108, 110, 115, 61); // "xmlns="
fn m_collada_org(s:ints, o:int) -> int =
  (eq8(s, o, 99, 111, 108, 108, 97, 100, 97, 46) == 1 && eq4(s, o + 8, 111, 114, 103, 47) == 1) ? 1 : 0; // "collada.org/"
fn m_ver_pfx(s:ints, o:int) -> int = eq8(s, o, 118, 101, 114, 115, 105, 111, 110, 61); // "version="
fn m_ver_code(s:ints, o:int) -> int =
  (r(s, o) == 34 && r(s, o + 6) == 34 && r(s, o + 2) == 46 && r(s, o + 4) == 46) ? (
    (r(s, o + 1) == 49 && r(s, o + 3) == 52 && r(s, o + 5) == 48) ? 1 : // "1.4.0"
    (r(s, o + 1) == 49 && r(s, o + 3) == 52 && r(s, o + 5) == 49) ? 2 : // "1.4.1"
    (r(s, o + 1) == 49 && r(s, o + 3) == 53 && r(s, o + 5) == 48) ? 3 : 0 // "1.5.0"
  ) : 0;
fn m_asset(s:ints, o:int) -> int =
  (eq6(s, o, 60, 97, 115, 115, 101, 116) == 1 && r(s, o + 6) == 62) ? 1 : 0; // "<asset>"
fn m_end_asset(s:ints, o:int) -> int =
  eq8(s, o, 60, 47, 97, 115, 115, 101, 116, 62); // "</asset>"
fn m_up_axis(s:ints, o:int) -> int =
  (eq8(s, o, 60, 117, 112, 95, 97, 120, 105, 115) == 1 && r(s, o + 8) == 62) ? 1 : 0; // "<up_axis>"
fn m_end_up_axis(s:ints, o:int) -> int =
  (eq6(s, o, 60, 47, 117, 112, 95, 97) == 1 && eq4(s, o + 6, 120, 105, 115, 62) == 1) ? 1 : 0; // "</up_axis>"
fn m_axis_code(s:ints, o:int) -> int =
  (eq4(s, o, 88, 95, 85, 80) == 1) ? 1 : // X_UP
  (eq4(s, o, 89, 95, 85, 80) == 1) ? 2 : // Y_UP
  (eq4(s, o, 90, 95, 85, 80) == 1) ? 3 : 0; // Z_UP
fn m_lib_geom(s:ints, o:int) -> int =
  (eq8(s, o, 60, 108, 105, 98, 114, 97, 114, 121) == 1 && eq4(s, o + 8, 95, 103, 101, 111) == 1) ? 1 : 0; // "<library_geo"

// Control byte scan (0..lim up to 192 bytes)
fn ct1(s:ints, i:int, lim:int, b:int) -> int =
  (b == 1 || i >= lim) ? b : is_ctrl(r(s, i));
fn ct8(s:ints, o:int, lim:int, b:int) -> int =
  let b0 = ct1(s, o, lim, b) in let b1 = ct1(s, o + 1, lim, b0) in
  let b2 = ct1(s, o + 2, lim, b1) in let b3 = ct1(s, o + 3, lim, b2) in
  let b4 = ct1(s, o + 4, lim, b3) in let b5 = ct1(s, o + 5, lim, b4) in
  let b6 = ct1(s, o + 6, lim, b5) in ct1(s, o + 7, lim, b6);
fn has_ctrl(s:ints, lim:int) -> int =
  let b0 = ct8(s, 0, lim, 0) in let b1 = ct8(s, 8, lim, b0) in
  let b2 = ct8(s, 16, lim, b1) in let b3 = ct8(s, 24, lim, b2) in
  let b4 = ct8(s, 32, lim, b3) in let b5 = ct8(s, 40, lim, b4) in
  let b6 = ct8(s, 48, lim, b5) in let b7 = ct8(s, 56, lim, b6) in
  let b8 = ct8(s, 64, lim, b7) in let b9 = ct8(s, 72, lim, b8) in
  let b10 = ct8(s, 80, lim, b9) in let b11 = ct8(s, 88, lim, b10) in
  let b12 = ct8(s, 96, lim, b11) in let b13 = ct8(s, 104, lim, b12) in
  let b14 = ct8(s, 112, lim, b13) in let b15 = ct8(s, 120, lim, b14) in
  let b16 = ct8(s, 128, lim, b15) in let b17 = ct8(s, 136, lim, b16) in
  let b18 = ct8(s, 144, lim, b17) in let b19 = ct8(s, 152, lim, b18) in
  let b20 = ct8(s, 160, lim, b19) in let b21 = ct8(s, 168, lim, b20) in
  let b22 = ct8(s, 176, lim, b21) in ct8(s, 184, lim, b22);

// Scan a single byte position for XML tag depth & tokens
fn st_step(s:ints, i:int, lim:int) -> ints =
  let c = i < lim ? r(s, i) : 0 in
  let c1 = (i + 1) < lim ? r(s, i + 1) : 0 in
  let is_open = (i < lim && c == 60 && c1 != 47 && c1 != 63 && c1 != 33) ? 1 : 0 in
  let is_close = (i < lim && c == 60 && c1 == 47) ? 1 : 0 in
  let oc = r(s, 1028) + is_open in
  let cc = r(s, 1029) + is_close in
  let d = r(s, 1031) + is_open - is_close in
  let md = r(s, 1030) in
  let nmd = d > md ? d : md in
  let f_root = (i < lim && m_collada(s, i) == 1) ? 1 : r(s, 1032) in
  let f_endroot = (i < lim && m_end_collada(s, i) == 1) ? 1 : r(s, 1033) in
  let f_xmlns = (i < lim && m_xmlns(s, i) == 1) ? 1 : r(s, 1034) in
  let f_org = (i < lim && m_collada_org(s, i) == 1) ? 1 : r(s, 1035) in
  let vc = (i + 14 < lim && m_ver_pfx(s, i) == 1) ? m_ver_code(s, i + 8) : r(s, 1025) in
  let f_asset = (i < lim && m_asset(s, i) == 1) ? 1 : r(s, 1036) in
  let f_easset = (i < lim && m_end_asset(s, i) == 1) ? 1 : r(s, 1037) in
  let f_up = (i < lim && m_up_axis(s, i) == 1) ? 1 : r(s, 1038) in
  let f_eup = (i < lim && m_end_up_axis(s, i) == 1) ? 1 : r(s, 1039) in
  let ac = (i + 12 < lim && m_up_axis(s, i) == 1) ? m_axis_code(s, i + 9) : r(s, 1026) in
  let f_lg = (i < lim && m_lib_geom(s, i) == 1) ? 1 : r(s, 1027) in
  let s0 = w(s, 1028, oc) in let s1 = w(s0, 1029, cc) in
  let s2 = w(s1, 1031, d) in let s3 = w(s2, 1030, nmd) in
  let s4 = w(s3, 1032, f_root) in let s5 = w(s4, 1033, f_endroot) in
  let s6 = w(s5, 1034, f_xmlns) in let s7 = w(s6, 1035, f_org) in
  let s8 = w(s7, 1025, vc) in let s9 = w(s8, 1036, f_asset) in
  let s10 = w(s9, 1037, f_easset) in let s11 = w(s10, 1038, f_up) in
  let s12 = w(s11, 1039, f_eup) in let s13 = w(s12, 1026, ac) in
  w(s13, 1027, f_lg);

fn st_8(s:ints, o:int, lim:int) -> ints =
  let s0 = st_step(s, o, lim) in let s1 = st_step(s0, o + 1, lim) in
  let s2 = st_step(s1, o + 2, lim) in let s3 = st_step(s2, o + 3, lim) in
  let s4 = st_step(s3, o + 4, lim) in let s5 = st_step(s4, o + 5, lim) in
  let s6 = st_step(s5, o + 6, lim) in st_step(s6, o + 7, lim);

fn scan_all(s:ints, lim:int) -> ints =
  let s0 = st_8(s, 0, lim) in let s1 = st_8(s0, 8, lim) in
  let s2 = st_8(s1, 16, lim) in let s3 = st_8(s2, 24, lim) in
  let s4 = st_8(s3, 32, lim) in let s5 = st_8(s4, 40, lim) in
  let s6 = st_8(s5, 48, lim) in let s7 = st_8(s6, 56, lim) in
  let s8 = st_8(s7, 64, lim) in let s9 = st_8(s8, 72, lim) in
  let s10 = st_8(s9, 80, lim) in let s11 = st_8(s10, 88, lim) in
  let s12 = st_8(s11, 96, lim) in let s13 = st_8(s12, 104, lim) in
  let s14 = st_8(s13, 112, lim) in let s15 = st_8(s14, 120, lim) in
  let s16 = st_8(s15, 128, lim) in let s17 = st_8(s16, 136, lim) in
  let s18 = st_8(s17, 144, lim) in let s19 = st_8(s18, 152, lim) in
  let s20 = st_8(s19, 160, lim) in let s21 = st_8(s20, 168, lim) in
  let s22 = st_8(s21, 176, lim) in st_8(s22, 184, lim);

fn reset_state(s:ints) -> ints =
  let s0 = w(s, 1024, 0) in let s1 = w(s0, 1025, 0) in
  let s2 = w(s1, 1026, 0) in let s3 = w(s2, 1027, 0) in
  let s4 = w(s3, 1028, 0) in let s5 = w(s4, 1029, 0) in
  let s6 = w(s5, 1030, 0) in let s7 = w(s6, 1031, 0) in
  let s8 = w(s7, 1032, 0) in let s9 = w(s8, 1033, 0) in
  let s10 = w(s9, 1034, 0) in let s11 = w(s10, 1035, 0) in
  let s12 = w(s11, 1036, 0) in let s13 = w(s12, 1037, 0) in
  let s14 = w(s13, 1038, 0) in w(s14, 1039, 0);

fn parse_dae(s:ints, buf_len:int) -> ints =
  let s0 = reset_state(s) in
  let ctrl = buf_len >= 40 ? has_ctrl(s0, buf_len) : 0 in
  let s1 = scan_all(s0, buf_len) in
  let err = buf_len < 40 ? 1 :
            ctrl == 1 ? 2 :
            r(s1, 1032) == 0 ? 3 :
            (r(s1, 1034) == 0 || r(s1, 1035) == 0) ? 4 :
            r(s1, 1025) == 0 ? 5 :
            r(s1, 1036) == 0 ? 6 :
            (r(s1, 1038) == 0 || r(s1, 1039) == 0) ? 7 :
            r(s1, 1026) == 0 ? 8 :
            r(s1, 1037) == 0 ? 9 :
            r(s1, 1030) > 16 ? 10 :
            r(s1, 1028) != r(s1, 1029) ? 11 :
            r(s1, 1033) == 0 ? 12 : 0 in
  w(s1, 1024, err);

// Byte writers for canonical minimal COLLADA .DAE document (109 bytes):
// '<COLLADA xmlns="http://www.collada.org/" version="1.4.1"><asset><up_axis>Y_UP</up_axis></asset></COLLADA>'
fn ws4(s:ints, o:int, a:int, b:int, c:int, d:int) -> ints =
  let s0 = w(s, o, a) in let s1 = w(s0, o + 1, b) in
  let s2 = w(s1, o + 2, c) in w(s2, o + 3, d);

fn build_base_a(s:ints) -> ints =
  let s0 = ws4(s, 0, 60, 67, 79, 76) in       // <COL
  let s1 = ws4(s0, 4, 76, 65, 68, 65) in      // LADA
  let s2 = ws4(s1, 8, 32, 120, 109, 108) in   //  xml
  let s3 = ws4(s2, 12, 110, 115, 61, 34) in   // ns="
  let s4 = ws4(s3, 16, 104, 116, 116, 112) in // http
  let s5 = ws4(s4, 20, 58, 47, 47, 119) in    // ://w
  let s6 = ws4(s5, 24, 119, 119, 46, 99) in   // ww.c
  let s7 = ws4(s6, 28, 111, 108, 108, 97) in  // olla
  let s8 = ws4(s7, 32, 100, 97, 46, 111) in   // da.o
  let s9 = ws4(s8, 36, 114, 103, 47, 34) in   // rg/"
  let s10 = ws4(s9, 40, 32, 118, 101, 114) in //  ver
  let s11 = ws4(s10, 44, 115, 105, 111, 110) in // sion
  let s12 = ws4(s11, 48, 61, 34, 49, 46) in   // ="1.
  ws4(s12, 52, 52, 46, 49, 34);               // 4.1"

fn build_base_b(s:ints) -> ints =
  let s0 = ws4(s, 56, 62, 60, 97, 115) in     // ><as
  let s1 = ws4(s0, 60, 115, 101, 116, 62) in  // set>
  let s2 = ws4(s1, 64, 60, 117, 112, 95) in   // <up_
  let s3 = ws4(s2, 68, 97, 120, 105, 115) in  // axis
  let s4 = ws4(s3, 72, 62, 89, 95, 85) in     // >Y_U
  let s5 = ws4(s4, 76, 80, 60, 47, 117) in    // P</u
  let s6 = ws4(s5, 80, 112, 95, 97, 120) in   // p_ax
  let s7 = ws4(s6, 84, 105, 115, 62, 60) in   // is><
  let s8 = ws4(s7, 88, 47, 97, 115, 115) in   // /ass
  let s9 = ws4(s8, 92, 101, 116, 62, 60) in   // et><
  let s10 = ws4(s9, 96, 47, 67, 79, 76) in    // /COL
  let s11 = ws4(s10, 100, 76, 65, 68, 65) in  // LADA
  w(s11, 104, 62);                            // >  (len=105)

fn build_base(s:ints) -> ints =
  let s0 = build_base_a(s) in
  build_base_b(s0);

// Build base with extra <g></g> tag (112 bytes) or 17-deep nested <a> tags
fn wr_deep17(s:ints, o:int) -> ints =
  let s0 = ws4(s, o, 60, 97, 62, 60) in
  let s1 = ws4(s0, o + 4, 97, 62, 60, 97) in
  let s2 = ws4(s1, o + 8, 62, 60, 97, 62) in
  let s3 = ws4(s2, o + 12, 60, 97, 62, 60) in
  let s4 = ws4(s3, o + 16, 97, 62, 60, 97) in
  let s5 = ws4(s4, o + 20, 62, 60, 97, 62) in
  let s6 = ws4(s5, o + 24, 60, 97, 62, 60) in
  let s7 = ws4(s6, o + 28, 97, 62, 60, 97) in
  let s8 = ws4(s7, o + 32, 62, 60, 97, 62) in
  let s9 = ws4(s8, o + 36, 60, 97, 62, 60) in
  let s10 = ws4(s9, o + 40, 97, 62, 60, 97) in
  let s11 = ws4(s10, o + 44, 62, 60, 97, 62) in
  let s12 = ws4(s11, o + 48, 60, 97, 62, 60) in
  let s13 = ws4(s12, o + 52, 97, 62, 60, 97) in
  ws4(s13, o + 56, 62, 60, 97, 62); // 20x "<a>"

fn wr_lg(s:ints, o:int) -> ints =
  let s0 = ws4(s, o, 60, 108, 105, 98) in
  let s1 = ws4(s0, o + 4, 114, 97, 114, 121) in
  let s2 = ws4(s1, o + 8, 95, 103, 101, 111) in
  let s3 = ws4(s2, o + 12, 62, 60, 47, 108) in
  let s4 = ws4(s3, o + 16, 105, 98, 114, 97) in
  let s5 = ws4(s4, o + 20, 114, 121, 95, 103) in
  let s6 = ws4(s5, o + 24, 101, 111, 62, 60) in
  let s7 = ws4(s6, o + 28, 47, 67, 79, 76) in
  let s8 = ws4(s7, o + 32, 76, 65, 68, 65) in
  w(s8, o + 36, 62); // 37B: 95+37 = 132

fn set_ver_140(s:ints) -> ints = w(s, 54, 48);
fn set_ver_150(s:ints) -> ints = let s0 = w(s, 52, 53) in w(s0, 54, 48);
fn set_ver_130(s:ints) -> ints = w(s, 52, 51);
fn set_ver_200(s:ints) -> ints = w(s, 50, 50);
fn set_ver_142(s:ints) -> ints = w(s, 54, 50);

fn mut_a(s:ints, tid:int) -> ints =
  tid == 1 ? set_ver_140(s) :
  tid == 2 ? set_ver_150(s) :
  tid == 3 ? w(s, 73, 88) :       // X_UP
  tid == 4 ? w(s, 73, 90) :       // Z_UP
  tid == 5 ? wr_lg(s, 95) :       // add <library_geo></library_geo>
  tid == 11 ? w(s, 10, 1) :       // ctrl 0x01
  tid == 12 ? w(s, 10, 127) :     // DEL 0x7F
  tid == 13 ? w(s, 10, 7) :       // BEL 0x07
  tid == 14 ? w(s, 1, 88) :       // <XOLLADA
  tid == 15 ? w(s, 0, 32) :       // missing '<'
  tid == 16 ? w(s, 9, 88) :       // Xmlns
  tid == 17 ? w(s, 27, 88) :      // cXllada.org/
  tid == 18 ? w(s, 36, 88) :      // .oXg/
  tid == 19 ? set_ver_130(s) :
  tid == 20 ? set_ver_200(s) :
  tid == 21 ? set_ver_142(s) : s;

fn mut_b(s:ints, tid:int) -> ints =
  tid == 22 ? w(s, 41, 88) :      // xersion=
  tid == 23 ? w(s, 58, 88) :      // <Xsset>
  tid == 24 ? w(s, 65, 88) :      // <Xp_axis>
  tid == 25 ? w(s, 79, 88) :      // </Xp_axis>
  tid == 26 ? w(s, 73, 87) :      // W_UP
  tid == 27 ? w(s, 73, 121) :     // y_UP
  tid == 28 ? w(s, 75, 88) :      // Y_XP
  tid == 29 ? w(s, 89, 88) :      // </Xsset>
  tid == 30 ? wr_deep17(s, 105) : // depth > 16
  tid == 31 ? w(s, 96, 32) :      // unbalanced (drop '/')
  tid == 32 ? w(s, 100, 88) :     // </COLXADA>
  tid == 33 ? w(s, 97, 88) :      // </XOLLADA>
  tid == 34 ? w(s, 3, 88) :       // <COXLADA
  tid == 35 ? w(s, 14, 32) :      // xmlns missing '='
  tid == 36 ? w(s, 35, 32) :      // collada.org broken
  tid == 37 ? w(s, 49, 32) :      // version missing '"'
  tid == 38 ? w(s, 51, 44) :      // version "1,4.1"
  tid == 39 ? w(s, 74, 32) :      // "Y UP"
  tid == 40 ? w(s, 59, 88) :      // <aXset>
  s;

fn case_len(tid:int) -> int =
  tid == 5 ? 132 :
  tid == 8 ? 0 :
  tid == 9 ? 20 :
  tid == 10 ? 39 :
  tid == 30 ? 165 :
  tid == 32 ? 105 :
  105;

fn case_exp(tid:int) -> int =
  tid <= 7 ? 0 :
  tid <= 10 ? 1 :
  tid <= 13 ? 2 :
  tid <= 15 ? 3 :
  tid <= 18 ? 4 :
  tid <= 22 ? 5 :
  tid == 23 ? 6 :
  tid <= 25 ? 7 :
  tid <= 28 ? 8 :
  tid == 29 ? 9 :
  tid == 30 ? 10 :
  tid == 31 ? 11 :
  tid <= 33 ? 12 :
  tid == 34 ? 3 :
  tid <= 36 ? 4 :
  tid <= 38 ? 5 :
  tid == 39 ? 8 :
  tid == 40 ? 6 :
  tid == 41 ? 2 :   // version code on base == 2 (1.4.1)
  tid == 42 ? 2 :   // up_axis code on base == 2 (Y_UP)
  1;                // lib_geom seen on tid 43

fn test_step(s:ints, tid:int) -> ints =
  let s0 = build_base(s) in
  let s1 = tid == 43 ? wr_lg(s0, 95) : mut_a(s0, tid) in
  let s2 = mut_b(s1, tid) in
  let ln = tid == 43 ? 132 : case_len(tid) in
  let s3 = parse_dae(s2, ln) in
  let actual = tid == 41 ? r(s3, 1025) :
               tid == 42 ? r(s3, 1026) :
               tid == 43 ? r(s3, 1027) : r(s3, 1024) in
  let exp = case_exp(tid) in
  let ok = actual == exp ? 1 : 0 in
  w(w(s3, 4096 + tid, ok), 4200 + tid, actual);

fn sum_a_step(s:ints, i:int) -> ints =
  let cur = r(s, 16004) in
  let v = r(s, 4096 + i) in
  w(s, 16004, cur + v);

fn sum_b_step(s:ints, i:int) -> ints =
  let cur = r(s, 16005) in
  let v = r(s, 4096 + 22 + i) in
  w(s, 16005, cur + v);

fn first_fail_step(s:ints, i:int) -> ints =
  let cur = r(s, 16003) in
  let ok = r(s, 4096 + i) in
  w(s, 16003, (cur == 0 && ok == 0) ? (i + 1) : cur);

fn main(s:ints) -> ints =
  let s0 = iterate(test_step, 44, s) in
  let s1 = w(w(w(s0, 16003, 0), 16004, 0), 16005, 0) in
  let s2 = iterate(sum_a_step, 22, s1) in
  let s3 = iterate(sum_b_step, 22, s2) in
  let s4 = iterate(first_fail_step, 44, s3) in
  let ga = r(s4, 16004) in
  let gb = r(s4, 16005) in
  let tot = ga + gb in
  let gb_ok = gb == 22 ? 1 : 0 in
  let all_ok = tot == 44 ? 1 : 0 in
  let s5 = w(w(w(s4, 16000, all_ok), 16001, tot), 16002, 44) in
  w(w(w(s5, 16004, ga), 16005, gb_ok), 16006, 4473157); // 0x444145 ("DAE")
