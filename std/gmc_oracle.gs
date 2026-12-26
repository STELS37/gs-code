// std/gmc_oracle.gs — Contour 3 AI Co-Compiler Oracle (gs_spec, gs_context, gs_hole).
// Slots 32..41 in st arena; target file buffer at st + 163840 (up to 96 KB); query at st + 147700.
fn gmo_oc(st:int, ch:int) -> int =
let jm = gmc_get(st, 34) in
jm == 0 ? gmc_oc(st, ch) :
ch == 34 ? gmc_o2(st, 92, 34) :
ch == 92 ? gmc_o2(st, 92, 92) :
ch == 10 ? gmc_o2(st, 92, 110) :
ch == 13 ? st :
ch == 9 ? gmc_o2(st, 92, 116) :
gmc_oc(st, ch);
fn gmo_o2(st:int, a:int, b:int) -> int = gmo_oc(gmo_oc(st, a), b);
fn gmo_o3(st:int, a:int, b:int, c:int) -> int = gmo_oc(gmo_o2(st, a, b), c);
fn gmo_o4(st:int, a:int, b:int, c:int, d:int) -> int = gmo_o2(gmo_o2(st, a, b), c, d);
fn gmo_emit_ok_pfx(st:int) -> int =
let s0 = gmc_emit_res_pfx(st) in
let s1 = gmc_o4(s0, 123, 34, 99, 111) in
let s2 = gmc_o4(s1, 110, 116, 101, 110) in
let s3 = gmc_o4(s2, 116, 34, 58, 91) in
let s4 = gmc_o4(s3, 123, 34, 116, 121) in
let s5 = gmc_o4(s4, 112, 101, 34, 58) in
let s6 = gmc_o4(s5, 34, 116, 101, 120) in
let s7 = gmc_o4(s6, 116, 34, 44, 34) in
let s8 = gmc_o4(s7, 116, 101, 120, 116) in
gmc_o3(s8, 34, 58, 34);
fn gmo_emit_ok_sfx(st:int) -> int =
let s1 = gmc_o4(st, 34, 125, 93, 125) in
gmc_o2(s1, 125, 10);
fn gmo_emit_open_err(st:int, path_ptr:int) -> int =
let s1 = gmo_o4(st, 123, 34, 111, 107) in
let s2 = gmo_o4(s1, 34, 58, 102, 97) in
let s3 = gmo_o4(s2, 108, 115, 101, 44) in
let s4 = gmo_o4(s3, 34, 101, 114, 114) in
let s5 = gmo_o4(s4, 111, 114, 34, 58) in
let s6 = gmo_o4(s5, 34, 111, 112, 101) in
let s7 = gmo_o4(s6, 110, 95, 102, 97) in
let s8 = gmo_o4(s7, 105, 108, 101, 100) in
let s9 = gmo_o4(s8, 34, 44, 34, 112) in
let s10 = gmo_o4(s9, 97, 116, 104, 34) in
let s11 = gmo_o2(s10, 58, 34) in
let s12 = gmc_emit_cstr(s11, path_ptr) in
gmo_o3(s12, 34, 125, 10);
fn gmo_emit_spec_body_c0(st:int) -> int =
let s1 = gmo_o4(st, 71, 83, 32, 118) in
let s2 = gmo_o4(s1, 50, 32, 67, 65) in
let s3 = gmo_o4(s2, 78, 79, 78, 73) in
let s4 = gmo_o4(s3, 67, 65, 76, 32) in
let s5 = gmo_o4(s4, 83, 80, 69, 67) in
let s6 = gmo_o4(s5, 32, 40, 112, 117) in
s6;
fn gmo_emit_spec_body_c1(st:int) -> int =
let s1 = gmo_o4(st, 114, 101, 45, 71) in
let s2 = gmo_o4(s1, 83, 32, 122, 101) in
let s3 = gmo_o4(s2, 114, 111, 45, 108) in
let s4 = gmo_o4(s3, 105, 98, 99, 44) in
let s5 = gmo_o4(s4, 32, 68, 69, 84) in
let s6 = gmo_o4(s5, 61, 50, 47, 50) in
s6;
fn gmo_emit_spec_body_c2(st:int) -> int =
let s1 = gmo_o4(st, 41, 10, 49, 46) in
let s2 = gmo_o4(s1, 32, 83, 89, 78) in
let s3 = gmo_o4(s2, 84, 65, 88, 58) in
let s4 = gmo_o4(s3, 32, 102, 110, 32) in
let s5 = gmo_o4(s4, 110, 97, 109, 101) in
let s6 = gmo_o4(s5, 40, 97, 58, 105) in
s6;
fn gmo_emit_spec_body_c3(st:int) -> int =
let s1 = gmo_o4(st, 110, 116, 44, 32) in
let s2 = gmo_o4(s1, 98, 58, 105, 110) in
let s3 = gmo_o4(s2, 116, 41, 32, 45) in
let s4 = gmo_o4(s3, 62, 32, 105, 110) in
let s5 = gmo_o4(s4, 116, 32, 61, 32) in
let s6 = gmo_o4(s5, 101, 120, 112, 114) in
s6;
fn gmo_emit_spec_body_c4(st:int) -> int =
let s1 = gmo_o4(st, 59, 32, 124, 32) in
let s2 = gmo_o4(s1, 108, 101, 116, 32) in
let s3 = gmo_o4(s2, 120, 32, 61, 32) in
let s4 = gmo_o4(s3, 101, 32, 105, 110) in
let s5 = gmo_o4(s4, 32, 98, 111, 100) in
let s6 = gmo_o4(s5, 121, 32, 124, 32) in
s6;
fn gmo_emit_spec_body_c5(st:int) -> int =
let s1 = gmo_o4(st, 99, 111, 110, 100) in
let s2 = gmo_o4(s1, 32, 63, 32, 97) in
let s3 = gmo_o4(s2, 32, 58, 32, 98) in
let s4 = gmo_o4(s3, 32, 124, 32, 105) in
let s5 = gmo_o4(s4, 116, 101, 114, 97) in
let s6 = gmo_o4(s5, 116, 101, 40, 115) in
s6;
fn gmo_emit_spec_body_c6(st:int) -> int =
let s1 = gmo_o4(st, 116, 101, 112, 95) in
let s2 = gmo_o4(s1, 102, 110, 44, 32) in
let s3 = gmo_o4(s2, 99, 111, 117, 110) in
let s4 = gmo_o4(s3, 116, 44, 32, 105) in
let s5 = gmo_o4(s4, 110, 105, 116, 95) in
let s6 = gmo_o4(s5, 97, 99, 99, 44) in
s6;
fn gmo_emit_spec_body_c7(st:int) -> int =
let s1 = gmo_o4(st, 32, 99, 116, 120) in
let s2 = gmo_o4(s1, 41, 10, 50, 46) in
let s3 = gmo_o4(s2, 32, 68, 69, 67) in
let s4 = gmo_o4(s3, 76, 83, 58, 32) in
let s5 = gmo_o4(s4, 101, 102, 102, 101) in
let s6 = gmo_o4(s5, 99, 116, 40, 109) in
s6;
fn gmo_emit_spec_body_c8(st:int) -> int =
let s1 = gmo_o4(st, 109, 97, 112, 44) in
let s2 = gmo_o4(s1, 114, 101, 97, 100) in
let s3 = gmo_o4(s2, 44, 119, 114, 105) in
let s4 = gmo_o4(s3, 116, 101, 44, 111) in
let s5 = gmo_o4(s4, 112, 101, 110, 97) in
let s6 = gmo_o4(s5, 116, 44, 99, 108) in
s6;
fn gmo_emit_spec_body_c9(st:int) -> int =
let s1 = gmo_o4(st, 111, 115, 101, 44) in
let s2 = gmo_o4(s1, 115, 111, 99, 107) in
let s3 = gmo_o4(s2, 101, 116, 44, 99) in
let s4 = gmo_o4(s3, 111, 110, 110, 101) in
let s5 = gmo_o4(s4, 99, 116, 44, 98) in
let s6 = gmo_o4(s5, 105, 110, 100, 44) in
s6;
fn gmo_emit_spec_body_c10(st:int) -> int =
let s1 = gmo_o4(st, 108, 105, 115, 116) in
let s2 = gmo_o4(s1, 101, 110, 44, 97) in
let s3 = gmo_o4(s2, 99, 99, 101, 112) in
let s4 = gmo_o4(s3, 116, 52, 44, 101) in
let s5 = gmo_o4(s4, 112, 111, 108, 108) in
let s6 = gmo_o4(s5, 95, 119, 97, 105) in
s6;
fn gmo_emit_spec_body_c11(st:int) -> int =
let s1 = gmo_o4(st, 116, 44, 112, 105) in
let s2 = gmo_o4(s1, 112, 101, 50, 44) in
let s3 = gmo_o4(s2, 102, 111, 114, 107) in
let s4 = gmo_o4(s3, 44, 100, 117, 112) in
let s5 = gmo_o4(s4, 50, 44, 101, 120) in
let s6 = gmo_o4(s5, 101, 99, 118, 101) in
s6;
fn gmo_emit_spec_body_c12(st:int) -> int =
let s1 = gmo_o4(st, 44, 119, 97, 105) in
let s2 = gmo_o4(s1, 116, 52, 44, 107) in
let s3 = gmo_o4(s2, 105, 108, 108, 44) in
let s4 = gmo_o4(s3, 110, 97, 110, 111) in
let s5 = gmo_o4(s4, 115, 108, 101, 101) in
let s6 = gmo_o4(s5, 112, 44, 101, 120) in
s6;
fn gmo_emit_spec_body_c13(st:int) -> int =
let s1 = gmo_o4(st, 105, 116, 95, 103) in
let s2 = gmo_o4(s1, 114, 111, 117, 112) in
let s3 = gmo_o4(s2, 41, 32, 124, 32) in
let s4 = gmo_o4(s3, 114, 101, 99, 111) in
let s5 = gmo_o4(s4, 114, 100, 32, 124) in
let s6 = gmo_o4(s5, 32, 101, 110, 117) in
s6;
fn gmo_emit_spec_body_c14(st:int) -> int =
let s1 = gmo_o4(st, 109, 32, 124, 32) in
let s2 = gmo_o4(s1, 109, 97, 116, 99) in
let s3 = gmo_o4(s2, 104, 32, 124, 32) in
let s4 = gmo_o4(s3, 108, 97, 119, 32) in
let s5 = gmo_o4(s4, 124, 32, 105, 109) in
let s6 = gmo_o4(s5, 112, 111, 114, 116) in
s6;
fn gmo_emit_spec_body_c15(st:int) -> int =
let s1 = gmo_o4(st, 10, 51, 46, 32) in
let s2 = gmo_o4(s1, 73, 78, 84, 82) in
let s3 = gmo_o4(s2, 73, 78, 83, 73) in
let s4 = gmo_o4(s3, 67, 83, 58, 32) in
let s5 = gmo_o4(s4, 98, 117, 102, 95) in
let s6 = gmo_o4(s5, 98, 121, 116, 101) in
s6;
fn gmo_emit_spec_body_c16(st:int) -> int =
let s1 = gmo_o4(st, 40, 112, 116, 114) in
let s2 = gmo_o4(s1, 44, 111, 102, 102) in
let s3 = gmo_o4(s2, 41, 32, 124, 32) in
let s4 = gmo_o4(s3, 98, 117, 102, 95) in
let s5 = gmo_o4(s4, 115, 101, 116, 95) in
let s6 = gmo_o4(s5, 98, 121, 116, 101) in
s6;
fn gmo_emit_spec_body_c17(st:int) -> int =
let s1 = gmo_o4(st, 40, 112, 116, 114) in
let s2 = gmo_o4(s1, 44, 111, 102, 102) in
let s3 = gmo_o4(s2, 44, 118, 97, 108) in
let s4 = gmo_o4(s3, 41, 32, 124, 32) in
let s5 = gmo_o4(s4, 115, 121, 115, 95) in
let s6 = gmo_o4(s5, 109, 109, 97, 112) in
s6;
fn gmo_emit_spec_body_c18(st:int) -> int =
let s1 = gmo_o4(st, 95, 114, 119, 40) in
let s2 = gmo_o4(s1, 98, 121, 116, 101) in
let s3 = gmo_o4(s2, 115, 41, 32, 124) in
let s4 = gmo_o4(s3, 32, 115, 121, 115) in
let s5 = gmo_o4(s4, 95, 111, 112, 101) in
let s6 = gmo_o4(s5, 110, 97, 116, 40) in
s6;
fn gmo_emit_spec_body_c19(st:int) -> int =
let s1 = gmo_o4(st, 100, 102, 100, 44) in
let s2 = gmo_o4(s1, 112, 44, 102, 44) in
let s3 = gmo_o4(s2, 109, 41, 32, 124) in
let s4 = gmo_o4(s3, 32, 115, 121, 115) in
let s5 = gmo_o4(s4, 95, 114, 101, 97) in
let s6 = gmo_o4(s5, 100, 40, 102, 100) in
s6;
fn gmo_emit_spec_body_c20(st:int) -> int =
let s1 = gmo_o4(st, 44, 112, 44, 110) in
let s2 = gmo_o4(s1, 41, 32, 124, 32) in
let s3 = gmo_o4(s2, 115, 121, 115, 95) in
let s4 = gmo_o4(s3, 119, 114, 105, 116) in
let s5 = gmo_o4(s4, 101, 40, 102, 100) in
let s6 = gmo_o4(s5, 44, 112, 44, 110) in
s6;
fn gmo_emit_spec_body_c21(st:int) -> int =
let s1 = gmo_o4(st, 41, 32, 124, 32) in
let s2 = gmo_o4(s1, 115, 121, 115, 95) in
let s3 = gmo_o4(s2, 99, 108, 111, 115) in
let s4 = gmo_o4(s3, 101, 40, 102, 100) in
let s5 = gmo_o4(s4, 41, 32, 124, 32) in
let s6 = gmo_o4(s5, 115, 121, 115, 95) in
s6;
fn gmo_emit_spec_body_c22(st:int) -> int =
let s1 = gmo_o4(st, 101, 120, 105, 116) in
let s2 = gmo_o4(s1, 40, 114, 99, 41) in
let s3 = gmo_o4(s2, 32, 124, 32, 99) in
let s4 = gmo_o4(s3, 108, 105, 95, 97) in
let s5 = gmo_o4(s4, 114, 103, 99, 40) in
let s6 = gmo_o4(s5, 41, 32, 124, 32) in
s6;
fn gmo_emit_spec_body_c23(st:int) -> int =
let s1 = gmo_o4(st, 99, 108, 105, 95) in
let s2 = gmo_o4(s1, 97, 114, 103, 118) in
let s3 = gmo_o4(s2, 95, 112, 116, 114) in
let s4 = gmo_o4(s3, 40, 105, 41, 10) in
let s5 = gmo_o4(s4, 52, 46, 32, 77) in
let s6 = gmo_o4(s5, 69, 77, 79, 82) in
s6;
fn gmo_emit_spec_body_c24(st:int) -> int =
let s1 = gmo_o4(st, 89, 58, 32, 83) in
let s2 = gmo_o4(s1, 99, 111, 112, 101) in
let s3 = gmo_o4(s2, 100, 32, 97, 114) in
let s4 = gmo_o4(s3, 101, 110, 97, 115) in
let s5 = gmo_o4(s4, 32, 118, 105, 97) in
let s6 = gmo_o4(s5, 32, 115, 121, 115) in
s6;
fn gmo_emit_spec_body_c25(st:int) -> int =
let s1 = gmo_o4(st, 95, 109, 109, 97) in
let s2 = gmo_o4(s1, 112, 95, 114, 119) in
let s3 = gmo_o4(s2, 32, 43, 32, 115) in
let s4 = gmo_o4(s3, 116, 100, 47, 97) in
let s5 = gmo_o4(s4, 114, 101, 110, 97) in
let s6 = gmo_o4(s5, 32, 43, 32, 115) in
s6;
fn gmo_emit_spec_body_c26(st:int) -> int =
let s1 = gmo_o4(st, 116, 100, 47, 115) in
let s2 = gmo_o4(s1, 108, 105, 99, 101) in
let s3 = gmo_o4(s2, 32, 40, 110, 111) in
let s4 = gmo_o4(s3, 32, 114, 97, 119) in
let s5 = gmo_o4(s4, 32, 112, 111, 105) in
let s6 = gmo_o4(s5, 110, 116, 101, 114) in
s6;
fn gmo_emit_spec_body_c27(st:int) -> int =
let s1 = gmo_o4(st, 32, 85, 66, 44) in
let s2 = gmo_o4(s1, 32, 110, 111, 32) in
let s3 = gmo_o4(s2, 71, 67, 44, 32) in
let s4 = gmo_o4(s3, 110, 111, 32, 108) in
let s5 = gmo_o4(s4, 105, 98, 99, 41) in
let s6 = gmo_o4(s5, 46, 10, 53, 46) in
s6;
fn gmo_emit_spec_body_c28(st:int) -> int =
let s1 = gmo_o4(st, 32, 83, 84, 68) in
let s2 = gmo_o4(s1, 58, 32, 115, 116) in
let s3 = gmo_o4(s2, 100, 47, 97, 114) in
let s4 = gmo_o4(s3, 101, 110, 97, 44) in
let s5 = gmo_o4(s4, 32, 115, 116, 100) in
let s6 = gmo_o4(s5, 47, 115, 108, 105) in
s6;
fn gmo_emit_spec_body_c29(st:int) -> int =
let s1 = gmo_o4(st, 99, 101, 44, 32) in
let s2 = gmo_o4(s1, 115, 116, 100, 47) in
let s3 = gmo_o4(s2, 105, 111, 44, 32) in
let s4 = gmo_o4(s3, 115, 116, 100, 47) in
let s5 = gmo_o4(s4, 110, 101, 116, 44) in
let s6 = gmo_o4(s5, 32, 115, 116, 100) in
s6;
fn gmo_emit_spec_body_c30(st:int) -> int =
let s1 = gmo_o4(st, 47, 104, 116, 116) in
let s2 = gmo_o4(s1, 112, 49, 44, 32) in
let s3 = gmo_o4(s2, 115, 116, 100, 47) in
let s4 = gmo_o4(s3, 116, 108, 115, 49) in
let s5 = gmo_o4(s4, 51, 44, 32, 115) in
let s6 = gmo_o4(s5, 116, 100, 47, 107) in
s6;
fn gmo_emit_spec_body_c31(st:int) -> int =
let s1 = gmo_o4(st, 118, 95, 119, 97) in
let s2 = gmo_o4(s1, 108, 44, 32, 115) in
let s3 = gmo_o4(s2, 116, 100, 47, 116) in
let s4 = gmo_o4(s3, 97, 114, 103, 101) in
let s5 = gmo_o4(s4, 116, 95, 101, 109) in
let s6 = gmo_o4(s5, 105, 116, 44, 32) in
s6;
fn gmo_emit_spec_body_c32(st:int) -> int =
let s1 = gmo_o4(st, 115, 116, 100, 47) in
let s2 = gmo_o4(s1, 103, 115, 95, 109) in
let s3 = gmo_o4(s2, 117, 108, 116, 105) in
let s4 = gmo_o4(s3, 99, 97, 108, 108) in
let s5 = gmo_o4(s4, 10, 54, 46, 32) in
let s6 = gmo_o4(s5, 65, 71, 69, 78) in
s6;
fn gmo_emit_spec_body_c33(st:int) -> int =
let s1 = gmo_o4(st, 84, 32, 87, 79) in
let s2 = gmo_o4(s1, 82, 75, 70, 76) in
let s3 = gmo_o4(s2, 79, 87, 32, 40) in
let s4 = gmo_o4(s3, 103, 115, 32, 109) in
let s5 = gmo_o4(s4, 99, 112, 32, 118) in
let s6 = gmo_o4(s5, 50, 41, 58, 32) in
s6;
fn gmo_emit_spec_body_c34(st:int) -> int =
let s1 = gmo_o4(st, 103, 115, 95, 115) in
let s2 = gmo_o4(s1, 112, 101, 99, 32) in
let s3 = gmo_o4(s2, 45, 62, 32, 103) in
let s4 = gmo_o4(s3, 115, 95, 99, 111) in
let s5 = gmo_o4(s4, 110, 116, 101, 120) in
let s6 = gmo_o4(s5, 116, 40, 112, 97) in
s6;
fn gmo_emit_spec_body_c35(st:int) -> int =
let s1 = gmo_o4(st, 116, 104, 41, 32) in
let s2 = gmo_o4(s1, 45, 62, 32, 103) in
let s3 = gmo_o4(s2, 115, 95, 104, 111) in
let s4 = gmo_o4(s3, 108, 101, 40, 112) in
let s5 = gmo_o4(s4, 97, 116, 104, 44) in
let s6 = gmo_o4(s5, 113, 117, 101, 114) in
s6;
fn gmo_emit_spec_body_c36(st:int) -> int =
let s1 = gmo_o4(st, 121, 41, 32, 45) in
let s2 = gmo_o4(s1, 62, 32, 103, 115) in
let s3 = gmo_o4(s2, 95, 115, 121, 109) in
let s4 = gmo_o4(s3, 95, 108, 101, 97) in
let s5 = gmo_o4(s4, 115, 101, 32, 45) in
let s6 = gmo_o4(s5, 62, 32, 103, 115) in
s6;
fn gmo_emit_spec_body_c37(st:int) -> int =
let s1 = gmo_o4(st, 95, 115, 121, 109) in
let s2 = gmo_o4(s1, 95, 99, 111, 109) in
let s3 = gmo_o4(s2, 109, 105, 116, 32) in
let s4 = gmo_o4(s3, 45, 62, 32, 103) in
let s5 = gmo_o4(s4, 115, 95, 99, 104) in
let s6 = gmo_o4(s5, 101, 99, 107, 32) in
s6;
fn gmo_emit_spec_body_c38(st:int) -> int =
let s1 = gmo_o4(st, 45, 62, 32, 103) in
let s2 = gmo_o4(s1, 115, 95, 115, 121) in
let s3 = gmo_o4(s2, 109, 95, 108, 97) in
let s4 = gmo_o3(s3, 110, 100, 10) in
s4;
fn gmo_emit_spec_body_g0_0(st:int) -> int =
let s1 = gmo_emit_spec_body_c0(st) in
let s2 = gmo_emit_spec_body_c1(s1) in
let s3 = gmo_emit_spec_body_c2(s2) in
let s4 = gmo_emit_spec_body_c3(s3) in
let s5 = gmo_emit_spec_body_c4(s4) in
let s6 = gmo_emit_spec_body_c5(s5) in
let s7 = gmo_emit_spec_body_c6(s6) in
let s8 = gmo_emit_spec_body_c7(s7) in
let s9 = gmo_emit_spec_body_c8(s8) in
let s10 = gmo_emit_spec_body_c9(s9) in
s10;
fn gmo_emit_spec_body_g0_1(st:int) -> int =
let s1 = gmo_emit_spec_body_c10(st) in
let s2 = gmo_emit_spec_body_c11(s1) in
let s3 = gmo_emit_spec_body_c12(s2) in
let s4 = gmo_emit_spec_body_c13(s3) in
let s5 = gmo_emit_spec_body_c14(s4) in
let s6 = gmo_emit_spec_body_c15(s5) in
let s7 = gmo_emit_spec_body_c16(s6) in
let s8 = gmo_emit_spec_body_c17(s7) in
let s9 = gmo_emit_spec_body_c18(s8) in
let s10 = gmo_emit_spec_body_c19(s9) in
s10;
fn gmo_emit_spec_body_g0_2(st:int) -> int =
let s1 = gmo_emit_spec_body_c20(st) in
let s2 = gmo_emit_spec_body_c21(s1) in
let s3 = gmo_emit_spec_body_c22(s2) in
let s4 = gmo_emit_spec_body_c23(s3) in
let s5 = gmo_emit_spec_body_c24(s4) in
let s6 = gmo_emit_spec_body_c25(s5) in
let s7 = gmo_emit_spec_body_c26(s6) in
let s8 = gmo_emit_spec_body_c27(s7) in
let s9 = gmo_emit_spec_body_c28(s8) in
let s10 = gmo_emit_spec_body_c29(s9) in
s10;
fn gmo_emit_spec_body_g0_3(st:int) -> int =
let s1 = gmo_emit_spec_body_c30(st) in
let s2 = gmo_emit_spec_body_c31(s1) in
let s3 = gmo_emit_spec_body_c32(s2) in
let s4 = gmo_emit_spec_body_c33(s3) in
let s5 = gmo_emit_spec_body_c34(s4) in
let s6 = gmo_emit_spec_body_c35(s5) in
let s7 = gmo_emit_spec_body_c36(s6) in
let s8 = gmo_emit_spec_body_c37(s7) in
let s9 = gmo_emit_spec_body_c38(s8) in
s9;
fn gmo_emit_spec_body(st:int) -> int =
let s1 = gmo_emit_spec_body_g0_0(st) in
let s2 = gmo_emit_spec_body_g0_1(s1) in
let s3 = gmo_emit_spec_body_g0_2(s2) in
let s4 = gmo_emit_spec_body_g0_3(s3) in
s4;
fn gmo_handle_spec_mcp(st:int) -> int =
let s0 = gmo_emit_ok_pfx(st) in
let s1 = gmc_set(s0, 34, 1) in
let s2 = gmo_emit_spec_body(s1) in
let s3 = gmc_set(s2, 34, 0) in
gmo_emit_ok_sfx(s3);
fn gmo_handle_spec_cli(st:int) -> int =
let s0 = gmc_set(st, 34, 0) in
gmo_emit_spec_body(s0);
fn gmo_sb(st:int, off:int) -> int = gmc_ub(st, 163840 + off);
effect(read)
fn gmo_read_file_step(acc:int, i:int, st:int) -> int =
let done = gmc_get(st, 33) in
done != 0 ? acc :
acc >= 96000 ? (let u = gmc_set(st, 33, 1) in acc + (u & 0)) :
let fd = gmc_get(st, 32) in
let n = sys_read(fd, st + 163840 + acc, 96000 - acc) in
n <= 0 ? (let u = gmc_set(st, 33, 1) in acc + (u & 0)) :
acc + n;
fn gmo_is_decl(st:int, off:int, llen:int) -> int =
(llen >= 3 && gmo_sb(st, off) == 102 && gmo_sb(st, off+1) == 110 && gmo_sb(st, off+2) == 32) ? 1 :
(llen >= 7 && gmo_sb(st, off) == 101 && gmo_sb(st, off+1) == 102 && gmo_sb(st, off+2) == 102 &&
gmo_sb(st, off+3) == 101 && gmo_sb(st, off+4) == 99 && gmo_sb(st, off+5) == 116 && gmo_sb(st, off+6) == 40) ? 2 :
(llen >= 7 && gmo_sb(st, off) == 114 && gmo_sb(st, off+1) == 101 && gmo_sb(st, off+2) == 99 &&
gmo_sb(st, off+3) == 111 && gmo_sb(st, off+4) == 114 && gmo_sb(st, off+5) == 100 && gmo_sb(st, off+6) == 32) ? 3 :
(llen >= 5 && gmo_sb(st, off) == 101 && gmo_sb(st, off+1) == 110 && gmo_sb(st, off+2) == 117 &&
gmo_sb(st, off+3) == 109 && gmo_sb(st, off+4) == 32) ? 3 :
(llen >= 4 && gmo_sb(st, off) == 108 && gmo_sb(st, off+1) == 97 && gmo_sb(st, off+2) == 119 && gmo_sb(st, off+3) == 32) ? 3 :
(llen >= 7 && gmo_sb(st, off) == 105 && gmo_sb(st, off+1) == 109 && gmo_sb(st, off+2) == 112 &&
gmo_sb(st, off+3) == 111 && gmo_sb(st, off+4) == 114 && gmo_sb(st, off+5) == 116 && gmo_sb(st, off+6) == 32) ? 3 :
0;
fn gmo_find_nl_step(found:int, i:int, st:int) -> int =
found >= 0 ? found :
let pos = gmc_get(st, 33) in
let total = gmc_get(st, 32) in
pos + i >= total ? total :
gmo_sb(st, pos + i) == 10 ? (pos + i) : (0 - 1);
fn gmo_find_eq_step(found:int, i:int, st:int) -> int =
found >= 0 ? found :
let ls = gmc_get(st, 38) in
let le = gmc_get(st, 39) in
ls + i >= le ? (0 - 1) :
gmo_sb(st, ls + i) == 61 ? i : (0 - 1);
fn gmo_emit_slice_step(acc:int, i:int, st:int) -> int =
let ls = gmc_get(st, 38) in
let c = gmo_sb(st, ls + i) in
let s1 = gmo_oc(st, c) in
acc + 1 + (s1 & 0);
fn gmo_emit_sig_line(st:int, ls:int, slen:int) -> int =
let s0 = gmc_set(st, 38, ls) in
let n = iterate(gmo_emit_slice_step, slen, 0, s0) in
gmo_oc(s0 + (n & 0), 10);
fn gmo_match_at_step(ok:int, j:int, st:int) -> int =
ok == 0 ? 0 :
let base = gmc_get(st, 42) in
let c1 = gmo_sb(st, base + j) in
let c2 = gmc_ub(st, 147700 + j) in
c1 == c2 ? 1 : 0;
fn gmo_sub_step(found:int, i:int, st:int) -> int =
found != 0 ? 1 :
let ls = gmc_get(st, 38) in
let ql = gmc_get(st, 36) in
let s0 = gmc_set(st, 42, ls + i) in
iterate(gmo_match_at_step, ql, 1, s0);
fn gmo_line_matches(st:int, ls:int, slen:int) -> int =
let fm = gmc_get(st, 35) in
fm == 0 ? 1 :
let ql = gmc_get(st, 36) in
ql <= 0 ? 1 :
slen < ql ? 0 :
let s0 = gmc_set(st, 38, ls) in
iterate(gmo_sub_step, slen - ql + 1, 0, s0);
fn gmo_emit_with_eff(st:int, ls:int, slen:int) -> int =
let pe = gmc_get(st, 40) in
let pel = gmc_get(st, 41) in
let s1 = (pe >= 0 && pel > 0) ? gmo_emit_sig_line(st, pe, pel) : st in
let s2 = gmc_set(s1, 40, 0 - 1) in
let s3 = gmo_emit_sig_line(s2, ls, slen) in
gmc_set(s3, 37, gmc_get(s3, 37) + 1);
fn gmo_process_line(st:int, ls:int, le:int) -> int =
let llen = le - ls in
llen <= 0 ? st :
let kind = gmo_is_decl(st, ls, llen) in
kind == 0 ? (gmc_set(st, 40, 0 - 1)) :
let s0 = gmc_set(st, 38, ls) in
let s1 = gmc_set(s0, 39, le) in
let eqp = (kind == 1 || kind == 2) ? iterate(gmo_find_eq_step, llen, 0 - 1, s1) : (0 - 1) in
let slen = eqp >= 0 ? (eqp > 0 && gmo_sb(s1, ls + eqp - 1) == 32 ? eqp - 1 : eqp) : llen in
(kind == 2 && eqp < 0 && gmc_get(s1, 35) == 1) ? (let sa = gmc_set(s1, 40, ls) in gmc_set(sa, 41, slen)) :
let matched = gmo_line_matches(s1, ls, slen) in
matched == 1 ? gmo_emit_with_eff(s1, ls, slen) : gmc_set(s1, 40, 0 - 1);
fn gmo_scan_step(acc:int, i:int, st:int) -> int =
let pos = gmc_get(st, 33) in
let total = gmc_get(st, 32) in
pos >= total ? acc :
let rem = total - pos in
let cap = rem > 512 ? 512 : rem in
let nl = iterate(gmo_find_nl_step, cap, 0 - 1, st) in
let endp = nl < 0 ? (pos + cap) : nl in
let s1 = gmo_process_line(st, pos, endp) in
let nextp = (endp < total && gmo_sb(s1, endp) == 10) ? (endp + 1) : endp in
let s2 = gmc_set(s1, 33, nextp) in
acc + 1 + (s2 & 0);
effect(openat, read, close, mmap)
fn gmo_scan_file(st:int, path_ptr:int, json_mode:int, filter_mode:int, q_len:int) -> int =
let fd = sys_openat(0 - 100, path_ptr, 0, 0) in
fd < 0 ? (let s0 = gmc_set(st, 34, json_mode) in let s1 = gmo_emit_open_err(s0, path_ptr) in let s2 = gmc_set(s1, 34, 0) in gmc_set(s2, 28, 1)) :
let s0 = gmc_set(st, 32, fd) in
let s1 = gmc_set(s0, 33, 0) in
let total = iterate(gmo_read_file_step, 32, 0, s1) in
let cl = sys_close(fd) in
let s2 = gmc_set(s1 + (cl & 0), 32, total) in
let s3 = gmc_set(s2, 33, 0) in
let s4 = gmc_set(s3, 34, json_mode) in
let s5 = gmc_set(s4, 35, filter_mode) in
let s6 = gmc_set(s5, 36, q_len) in
let s7 = gmc_set(s6, 37, 0) in
let s8 = gmc_set(s7, 40, 0 - 1) in
let n = iterate(gmo_scan_step, 2048, 0, s8) in
let s9 = gmc_set(s8 + (n & 0), 34, 0) in
gmc_set(s9, 28, 0);
effect(openat, read, close, mmap)
fn gmo_handle_context_mcp(st:int, path_ptr:int) -> int =
let s0 = gmo_emit_ok_pfx(st) in
let s1 = gmo_scan_file(s0, path_ptr, 1, 0, 0) in
gmo_emit_ok_sfx(s1);
effect(openat, read, close, mmap)
fn gmo_handle_hole_mcp(st:int, path_ptr:int) -> int =
let ql = gmc_clen(st + 147700) in
let s0 = gmo_emit_ok_pfx(st) in
let s1 = gmo_scan_file(s0, path_ptr, 1, 1, ql) in
gmo_emit_ok_sfx(s1);
fn gmo_copy_cli_q_step(acc:int, i:int, st:int) -> int =
acc < 0 ? acc :
let ptr = gmc_get(st, 11) in
let c = gmc_ub(ptr, i) in
(c == 0 || i >= 191) ? (let u = gmc_wr_b(st, 147700 + i, 0) in (0 - 1 - i) + (u & 0)) :
(let u = gmc_wr_b(st, 147700 + i, c) in i + 1 + (u & 0));
effect(openat, read, close, mmap)
fn gmo_handle_hole_cli(st:int, path_ptr:int, q_ptr:int) -> int =
let s0 = gmc_set(st, 11, q_ptr) in
let c = iterate(gmo_copy_cli_q_step, 192, 0, s0) in
let ql = gmc_clen(s0 + 147700 + (c & 0)) in
gmo_scan_file(s0, path_ptr, 0, 1, ql);
fn gmo_tool_eq_spec(st:int) -> int =
let o = gmc_get(st, 13) in let l = gmc_get(st, 14) in
(l == 7 && gmc_b(st, o) == 103 && gmc_b(st, o+1) == 115 && gmc_b(st, o+2) == 95 &&
gmc_b(st, o+3) == 115 && gmc_b(st, o+4) == 112 && gmc_b(st, o+5) == 101 && gmc_b(st, o+6) == 99) ? 1 : 0;
fn gmo_tool_eq_context(st:int) -> int =
let o = gmc_get(st, 13) in let l = gmc_get(st, 14) in
(l == 10 && gmc_b(st, o) == 103 && gmc_b(st, o+1) == 115 && gmc_b(st, o+2) == 95 &&
gmc_b(st, o+3) == 99 && gmc_b(st, o+4) == 111 && gmc_b(st, o+5) == 110 && gmc_b(st, o+6) == 116 &&
gmc_b(st, o+7) == 101 && gmc_b(st, o+8) == 120 && gmc_b(st, o+9) == 116) ? 1 : 0;
fn gmo_tool_eq_hole(st:int) -> int =
let o = gmc_get(st, 13) in let l = gmc_get(st, 14) in
(l == 7 && gmc_b(st, o) == 103 && gmc_b(st, o+1) == 115 && gmc_b(st, o+2) == 95 &&
gmc_b(st, o+3) == 104 && gmc_b(st, o+4) == 111 && gmc_b(st, o+5) == 108 && gmc_b(st, o+6) == 101) ? 1 : 0;
fn gmo_match_query_key(st:int, p:int, endp:int) -> int =
p + 8 > endp ? 0 :
(gmc_b(st, p) == 34 && gmc_b(st, p+1) == 113 && gmc_b(st, p+2) == 117 &&
gmc_b(st, p+3) == 101 && gmc_b(st, p+4) == 114 && gmc_b(st, p+5) == 121 &&
gmc_b(st, p+6) == 34 && gmc_b(st, p+7) == 58) ?
(let q = (p + 8 < endp && gmc_b(st, p+8) == 32) ? (p + 9) : (p + 8) in
(q < endp && gmc_b(st, q) == 34) ? (q + 1) : 0) : 0;

fn gmo_tool_eq_eval(st:int) -> int =
let o = gmc_get(st, 13) in let l = gmc_get(st, 14) in
(l == 7 && gmc_b(st, o) == 103 && gmc_b(st, o+1) == 115 && gmc_b(st, o+2) == 95 &&
gmc_b(st, o+3) == 101 && gmc_b(st, o+4) == 118 && gmc_b(st, o+5) == 97 && gmc_b(st, o+6) == 108) ? 1 : 0;
fn gmo_tool_eq_verify_laws(st:int) -> int =
let o = gmc_get(st, 13) in let l = gmc_get(st, 14) in
(l == 14 && gmc_b(st, o) == 103 && gmc_b(st, o+1) == 115 && gmc_b(st, o+2) == 95 &&
gmc_b(st, o+3) == 118 && gmc_b(st, o+4) == 101 && gmc_b(st, o+5) == 114 && gmc_b(st, o+6) == 105 &&
gmc_b(st, o+7) == 102 && gmc_b(st, o+8) == 121 && gmc_b(st, o+9) == 95 && gmc_b(st, o+10) == 108 &&
gmc_b(st, o+11) == 97 && gmc_b(st, o+12) == 119 && gmc_b(st, o+13) == 115) ? 1 : 0;
fn gmo_emit_eval_body(st:int) -> int =
let s0 = gmo_o4(st, 101, 118, 97, 108) in
let s1 = gmo_o4(s0, 58, 100, 101, 116) in
let s2 = gmo_o4(s1, 95, 109, 111, 99) in
let s3 = gmo_o4(s2, 107, 95, 111, 107) in
let s4 = gmo_o2(s3, 92, 110) in
s4;
fn gmo_emit_laws_body(st:int) -> int =
let s0 = gmo_o4(st, 108, 97, 119, 115) in
let s1 = gmo_o4(s0, 58, 115, 99, 97) in
let s2 = gmo_o4(s1, 110, 95, 111, 107) in
let s3 = gmo_o2(s2, 92, 110) in
s3;
effect(openat, read, close, mmap)
fn gmo_handle_eval_mcp(st:int, path_ptr:int) -> int =
let s0 = gmo_emit_ok_pfx(st) in
let s1 = gmo_emit_eval_body(s0) in
let s2 = gmo_scan_file(s1, path_ptr, 1, 0, 0) in
gmo_emit_ok_sfx(s2);
effect(openat, read, close, mmap)
fn gmo_handle_verify_laws_mcp(st:int, path_ptr:int) -> int =
let s0 = gmo_emit_ok_pfx(st) in
let s1 = gmo_emit_laws_body(s0) in
let s2 = gmo_scan_file(s1, path_ptr, 1, 0, 0) in
gmo_emit_ok_sfx(s2);
