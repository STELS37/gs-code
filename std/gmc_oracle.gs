// Consolidated domain module: std/gmc_oracle.gs
// Members: std/gmc-oracle-parts/gmc_oracle_p01.gs, std/gmc-oracle-parts/gmc_oracle_p02.gs

// === begin std/gmc-oracle-parts/gmc_oracle_p01.gs ===
// std/gmc_oracle.gs — Contour 3 AI Co-Compiler Oracle (gs_spec, gs_context, gs_hole).
// Slots 32..41 in st arena; target file buffer at st + 163840 (up to 96 KB); query at st + 147700.
/// [GMC oracle] gmo oc. Params: (st, ch). Returns: int (negative/non-zero signals contract error).
fn gmo_oc(st:int, ch:int) -> int =
let jm = gmc_get(st, 34) in
jm == 0 ? gmc_oc(st, ch) :
ch == 34 ? gmc_o2(st, 92, 34) :
ch == 92 ? gmc_o2(st, 92, 92) :
ch == 10 ? gmc_o2(st, 92, 110) :
ch == 13 ? st :
ch == 9 ? gmc_o2(st, 92, 116) :
gmc_oc(st, ch);
/// [GMC oracle] gmo o2. Params: (st, a, b). Returns: int (negative/non-zero signals contract error).
fn gmo_o2(st:int, a:int, b:int) -> int = gmo_oc(gmo_oc(st, a), b);
/// [GMC oracle] gmo o3. Params: (st, a, b, c). Returns: int (negative/non-zero signals contract error).
fn gmo_o3(st:int, a:int, b:int, c:int) -> int = gmo_oc(gmo_o2(st, a, b), c);
/// [GMC oracle] gmo o4. Params: (st, a, b, c, d). Returns: int (negative/non-zero signals contract error).
fn gmo_o4(st:int, a:int, b:int, c:int, d:int) -> int = gmo_o2(gmo_o2(st, a, b), c, d);
/// [GMC oracle] gmo emit ok pfx. Params: (st). Returns: int (negative/non-zero signals contract error).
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
/// [GMC oracle] gmo emit ok sfx. Params: (st). Returns: int (negative/non-zero signals contract error).
fn gmo_emit_ok_sfx(st:int) -> int =
let s1 = gmc_o4(st, 34, 125, 93, 125) in
gmc_o2(s1, 125, 10);
/// [GMC oracle] gmo emit open err. Params: (st, path_ptr). Returns: int (negative/non-zero signals contract error).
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
/// [GMC oracle] gmo emit spec body c0. Params: (st). Returns: int (negative/non-zero signals contract error).
fn gmo_emit_spec_body_c0(st:int) -> int =
let k0 = gmo_o4(st, 71, 83, 32, 118) in
let k1 = gmo_o4(k0, 50, 32, 67, 65) in
let k2 = gmo_o4(k1, 78, 79, 78, 73) in
let k3 = gmo_o4(k2, 67, 65, 76, 32) in
let k4 = gmo_o4(k3, 83, 80, 69, 67) in
let k5 = gmo_o4(k4, 32, 40, 112, 117) in
let k6 = gmo_o4(k5, 114, 101, 45, 71) in
let k7 = gmo_o4(k6, 83, 32, 122, 101) in
let k8 = gmo_o4(k7, 114, 111, 45, 108) in
let k9 = gmo_o4(k8, 105, 98, 99, 44) in
let k10 = gmo_o4(k9, 32, 68, 69, 84) in
let k11 = gmo_o4(k10, 61, 50, 47, 50) in
k11;
/// [GMC oracle] gmo emit spec body c1. Params: (st). Returns: int (negative/non-zero signals contract error).
fn gmo_emit_spec_body_c1(st:int) -> int =
let k0 = gmo_o4(st, 44, 32, 97, 117) in
let k1 = gmo_o4(k0, 116, 111, 45, 103) in
let k2 = gmo_o4(k1, 101, 110, 101, 114) in
let k3 = gmo_o4(k2, 97, 116, 101, 100) in
let k4 = gmo_o4(k3, 41, 10, 49, 46) in
let k5 = gmo_o4(k4, 32, 83, 89, 78) in
let k6 = gmo_o4(k5, 84, 65, 88, 58) in
let k7 = gmo_o4(k6, 32, 102, 110, 32) in
let k8 = gmo_o4(k7, 110, 97, 109, 101) in
let k9 = gmo_o4(k8, 40, 97, 58, 105) in
let k10 = gmo_o4(k9, 110, 116, 44, 98) in
let k11 = gmo_o4(k10, 58, 105, 110, 116) in
k11;
/// [GMC oracle] gmo emit spec body c2. Params: (st). Returns: int (negative/non-zero signals contract error).
fn gmo_emit_spec_body_c2(st:int) -> int =
let k0 = gmo_o4(st, 41, 45, 62, 105) in
let k1 = gmo_o4(k0, 110, 116, 32, 61) in
let k2 = gmo_o4(k1, 32, 101, 120, 112) in
let k3 = gmo_o4(k2, 114, 59, 32, 124) in
let k4 = gmo_o4(k3, 32, 108, 101, 116) in
let k5 = gmo_o4(k4, 32, 120, 61, 101) in
let k6 = gmo_o4(k5, 32, 105, 110, 32) in
let k7 = gmo_o4(k6, 98, 111, 100, 121) in
let k8 = gmo_o4(k7, 32, 124, 32, 99) in
let k9 = gmo_o4(k8, 111, 110, 100, 63) in
let k10 = gmo_o4(k9, 97, 58, 98, 32) in
let k11 = gmo_o4(k10, 124, 32, 105, 116) in
k11;
/// [GMC oracle] gmo emit spec body c3. Params: (st). Returns: int (negative/non-zero signals contract error).
fn gmo_emit_spec_body_c3(st:int) -> int =
let k0 = gmo_o4(st, 101, 114, 97, 116) in
let k1 = gmo_o4(k0, 101, 40, 115, 116) in
let k2 = gmo_o4(k1, 101, 112, 44, 110) in
let k3 = gmo_o4(k2, 44, 97, 99, 99) in
let k4 = gmo_o4(k3, 44, 99, 116, 120) in
let k5 = gmo_o4(k4, 41, 10, 50, 46) in
let k6 = gmo_o4(k5, 32, 68, 69, 67) in
let k7 = gmo_o4(k6, 76, 83, 58, 32) in
let k8 = gmo_o4(k7, 101, 102, 102, 101) in
let k9 = gmo_o4(k8, 99, 116, 40, 109) in
let k10 = gmo_o4(k9, 109, 97, 112, 44) in
let k11 = gmo_o4(k10, 114, 101, 97, 100) in
k11;
/// [GMC oracle] gmo emit spec body c4. Params: (st). Returns: int (negative/non-zero signals contract error).
fn gmo_emit_spec_body_c4(st:int) -> int =
let k0 = gmo_o4(st, 44, 119, 114, 105) in
let k1 = gmo_o4(k0, 116, 101, 44, 111) in
let k2 = gmo_o4(k1, 112, 101, 110, 97) in
let k3 = gmo_o4(k2, 116, 44, 99, 108) in
let k4 = gmo_o4(k3, 111, 115, 101, 44) in
let k5 = gmo_o4(k4, 115, 111, 99, 107) in
let k6 = gmo_o4(k5, 101, 116, 44, 99) in
let k7 = gmo_o4(k6, 111, 110, 110, 101) in
let k8 = gmo_o4(k7, 99, 116, 44, 98) in
let k9 = gmo_o4(k8, 105, 110, 100, 44) in
let k10 = gmo_o4(k9, 108, 105, 115, 116) in
let k11 = gmo_o4(k10, 101, 110, 44, 97) in
k11;
/// [GMC oracle] gmo emit spec body c5. Params: (st). Returns: int (negative/non-zero signals contract error).
fn gmo_emit_spec_body_c5(st:int) -> int =
let k0 = gmo_o4(st, 99, 99, 101, 112) in
let k1 = gmo_o4(k0, 116, 52, 44, 101) in
let k2 = gmo_o4(k1, 112, 111, 108, 108) in
let k3 = gmo_o4(k2, 95, 119, 97, 105) in
let k4 = gmo_o4(k3, 116, 44, 112, 105) in
let k5 = gmo_o4(k4, 112, 101, 50, 44) in
let k6 = gmo_o4(k5, 102, 111, 114, 107) in
let k7 = gmo_o4(k6, 44, 100, 117, 112) in
let k8 = gmo_o4(k7, 50, 44, 101, 120) in
let k9 = gmo_o4(k8, 101, 99, 118, 101) in
let k10 = gmo_o4(k9, 44, 119, 97, 105) in
let k11 = gmo_o4(k10, 116, 52, 44, 107) in
k11;
/// [GMC oracle] gmo emit spec body c6. Params: (st). Returns: int (negative/non-zero signals contract error).
fn gmo_emit_spec_body_c6(st:int) -> int =
let k0 = gmo_o4(st, 105, 108, 108, 44) in
let k1 = gmo_o4(k0, 110, 97, 110, 111) in
let k2 = gmo_o4(k1, 115, 108, 101, 101) in
let k3 = gmo_o4(k2, 112, 44, 116, 105) in
let k4 = gmo_o4(k3, 109, 101, 44, 101) in
let k5 = gmo_o4(k4, 120, 105, 116, 95) in
let k6 = gmo_o4(k5, 103, 114, 111, 117) in
let k7 = gmo_o4(k6, 112, 41, 32, 124) in
let k8 = gmo_o4(k7, 32, 114, 101, 99) in
let k9 = gmo_o4(k8, 111, 114, 100, 32) in
let k10 = gmo_o4(k9, 124, 32, 101, 110) in
let k11 = gmo_o4(k10, 117, 109, 32, 124) in
k11;
/// [GMC oracle] gmo emit spec body c7. Params: (st). Returns: int (negative/non-zero signals contract error).
fn gmo_emit_spec_body_c7(st:int) -> int =
let k0 = gmo_o4(st, 32, 109, 97, 116) in
let k1 = gmo_o4(k0, 99, 104, 32, 124) in
let k2 = gmo_o4(k1, 32, 108, 97, 119) in
let k3 = gmo_o4(k2, 32, 124, 32, 105) in
let k4 = gmo_o4(k3, 109, 112, 111, 114) in
let k5 = gmo_o4(k4, 116, 10, 51, 46) in
let k6 = gmo_o4(k5, 32, 73, 78, 84) in
let k7 = gmo_o4(k6, 82, 73, 78, 83) in
let k8 = gmo_o4(k7, 73, 67, 83, 58) in
let k9 = gmo_o4(k8, 32, 98, 117, 102) in
let k10 = gmo_o4(k9, 95, 98, 121, 116) in
let k11 = gmo_o4(k10, 101, 40, 112, 44) in
k11;
/// [GMC oracle] gmo emit spec body c8. Params: (st). Returns: int (negative/non-zero signals contract error).
fn gmo_emit_spec_body_c8(st:int) -> int =
let k0 = gmo_o4(st, 111, 41, 32, 98) in
let k1 = gmo_o4(k0, 117, 102, 95, 115) in
let k2 = gmo_o4(k1, 101, 116, 95, 98) in
let k3 = gmo_o4(k2, 121, 116, 101, 40) in
let k4 = gmo_o4(k3, 112, 44, 111, 44) in
let k5 = gmo_o4(k4, 118, 41, 32, 115) in
let k6 = gmo_o4(k5, 121, 115, 95, 109) in
let k7 = gmo_o4(k6, 109, 97, 112, 95) in
let k8 = gmo_o4(k7, 114, 119, 40, 110) in
let k9 = gmo_o4(k8, 41, 32, 115, 121) in
let k10 = gmo_o4(k9, 115, 95, 111, 112) in
let k11 = gmo_o4(k10, 101, 110, 97, 116) in
k11;
/// [GMC oracle] gmo emit spec body c9. Params: (st). Returns: int (negative/non-zero signals contract error).
fn gmo_emit_spec_body_c9(st:int) -> int =
let k0 = gmo_o4(st, 40, 100, 102, 100) in
let k1 = gmo_o4(k0, 44, 112, 44, 102) in
let k2 = gmo_o4(k1, 44, 109, 41, 32) in
let k3 = gmo_o4(k2, 115, 121, 115, 95) in
let k4 = gmo_o4(k3, 114, 101, 97, 100) in
let k5 = gmo_o4(k4, 40, 102, 100, 44) in
let k6 = gmo_o4(k5, 112, 44, 110, 41) in
let k7 = gmo_o4(k6, 32, 115, 121, 115) in
let k8 = gmo_o4(k7, 95, 119, 114, 105) in
let k9 = gmo_o4(k8, 116, 101, 40, 102) in
let k10 = gmo_o4(k9, 100, 44, 112, 44) in
let k11 = gmo_o4(k10, 110, 41, 32, 115) in
k11;
/// [GMC oracle] gmo emit spec body c10. Params: (st). Returns: int (negative/non-zero signals contract error).
fn gmo_emit_spec_body_c10(st:int) -> int =
let k0 = gmo_o4(st, 121, 115, 95, 99) in
let k1 = gmo_o4(k0, 108, 111, 115, 101) in
let k2 = gmo_o4(k1, 40, 102, 100, 41) in
let k3 = gmo_o4(k2, 32, 115, 121, 115) in
let k4 = gmo_o4(k3, 95, 101, 120, 105) in
let k5 = gmo_o4(k4, 116, 40, 114, 99) in
let k6 = gmo_o4(k5, 41, 32, 99, 108) in
let k7 = gmo_o4(k6, 105, 95, 97, 114) in
let k8 = gmo_o4(k7, 103, 99, 40, 41) in
let k9 = gmo_o4(k8, 32, 99, 108, 105) in
let k10 = gmo_o4(k9, 95, 97, 114, 103) in
let k11 = gmo_o4(k10, 118, 95, 112, 116) in
k11;
/// [GMC oracle] gmo emit spec body c11. Params: (st). Returns: int (negative/non-zero signals contract error).
fn gmo_emit_spec_body_c11(st:int) -> int =
let k0 = gmo_o4(st, 114, 40, 105, 41) in
let k1 = gmo_o4(k0, 10, 52, 46, 32) in
let k2 = gmo_o4(k1, 77, 69, 77, 79) in
let k3 = gmo_o4(k2, 82, 89, 58, 32) in
let k4 = gmo_o4(k3, 83, 99, 111, 112) in
let k5 = gmo_o4(k4, 101, 100, 32, 97) in
let k6 = gmo_o4(k5, 114, 101, 110, 97) in
let k7 = gmo_o4(k6, 115, 32, 118, 105) in
let k8 = gmo_o4(k7, 97, 32, 115, 121) in
let k9 = gmo_o4(k8, 115, 95, 109, 109) in
let k10 = gmo_o4(k9, 97, 112, 95, 114) in
let k11 = gmo_o4(k10, 119, 43, 115, 116) in
k11;
/// [GMC oracle] gmo emit spec body c12. Params: (st). Returns: int (negative/non-zero signals contract error).
fn gmo_emit_spec_body_c12(st:int) -> int =
let k0 = gmo_o4(st, 100, 47, 97, 114) in
let k1 = gmo_o4(k0, 101, 110, 97, 43) in
let k2 = gmo_o4(k1, 115, 116, 100, 47) in
let k3 = gmo_o4(k2, 115, 108, 105, 99) in
let k4 = gmo_o4(k3, 101, 32, 40, 122) in
let k5 = gmo_o4(k4, 101, 114, 111, 32) in
let k6 = gmo_o4(k5, 71, 67, 44, 32) in
let k7 = gmo_o4(k6, 122, 101, 114, 111) in
let k8 = gmo_o4(k7, 32, 108, 105, 98) in
let k9 = gmo_o4(k8, 99, 44, 32, 122) in
let k10 = gmo_o4(k9, 101, 114, 111, 32) in
let k11 = gmo_o4(k10, 85, 66, 41, 46) in
k11;
/// [GMC oracle] gmo emit spec body c13. Params: (st). Returns: int (negative/non-zero signals contract error).
fn gmo_emit_spec_body_c13(st:int) -> int =
let k0 = gmo_o4(st, 10, 53, 46, 32) in
let k1 = gmo_o4(k0, 83, 84, 68, 58) in
let k2 = gmo_o4(k1, 32, 97, 114, 101) in
let k3 = gmo_o4(k2, 110, 97, 44, 32) in
let k4 = gmo_o4(k3, 115, 108, 105, 99) in
let k5 = gmo_o4(k4, 101, 44, 32, 105) in
let k6 = gmo_o4(k5, 111, 44, 32, 110) in
let k7 = gmo_o4(k6, 101, 116, 44, 32) in
let k8 = gmo_o4(k7, 104, 116, 116, 112) in
let k9 = gmo_o4(k8, 49, 44, 32, 116) in
let k10 = gmo_o4(k9, 108, 115, 49, 51) in
let k11 = gmo_o4(k10, 44, 32, 107, 118) in
k11;
/// [GMC oracle] gmo emit spec body c14. Params: (st). Returns: int (negative/non-zero signals contract error).
fn gmo_emit_spec_body_c14(st:int) -> int =
let k0 = gmo_o4(st, 95, 119, 97, 108) in
let k1 = gmo_o4(k0, 44, 32, 116, 97) in
let k2 = gmo_o4(k1, 114, 103, 101, 116) in
let k3 = gmo_o4(k2, 95, 101, 109, 105) in
let k4 = gmo_o4(k3, 116, 44, 32, 103) in
let k5 = gmo_o4(k4, 115, 95, 109, 117) in
let k6 = gmo_o4(k5, 108, 116, 105, 99) in
let k7 = gmo_o4(k6, 97, 108, 108, 10) in
let k8 = gmo_o4(k7, 54, 46, 32, 68) in
let k9 = gmo_o4(k8, 73, 65, 71, 45) in
let k10 = gmo_o4(k9, 74, 83, 79, 78) in
let k11 = gmo_o4(k10, 32, 40, 45, 45) in
k11;
/// [GMC oracle] gmo emit spec body c15. Params: (st). Returns: int (negative/non-zero signals contract error).
fn gmo_emit_spec_body_c15(st:int) -> int =
let k0 = gmo_o4(st, 100, 105, 97, 103) in
let k1 = gmo_o4(k0, 45, 106, 115, 111) in
let k2 = gmo_o4(k1, 110, 41, 58, 32) in
let k3 = gmo_o4(k2, 123, 99, 111, 100) in
let k4 = gmo_o4(k3, 101, 44, 102, 105) in
let k5 = gmo_o4(k4, 108, 101, 44, 108) in
let k6 = gmo_o4(k5, 105, 110, 101, 44) in
let k7 = gmo_o4(k6, 99, 111, 108, 44) in
let k8 = gmo_o4(k7, 101, 120, 112, 101) in
let k9 = gmo_o4(k8, 99, 116, 101, 100) in
let k10 = gmo_o4(k9, 44, 97, 99, 116) in
let k11 = gmo_o4(k10, 117, 97, 108, 44) in
k11;
/// [GMC oracle] gmo emit spec body c16. Params: (st). Returns: int (negative/non-zero signals contract error).
fn gmo_emit_spec_body_c16(st:int) -> int =
let k0 = gmo_o4(st, 99, 111, 117, 110) in
let k1 = gmo_o4(k0, 116, 101, 114, 101) in
let k2 = gmo_o4(k1, 120, 97, 109, 112) in
let k3 = gmo_o4(k2, 108, 101, 44, 102) in
let k4 = gmo_o4(k3, 105, 120, 101, 115) in
let k5 = gmo_o4(k4, 91, 93, 125, 10) in
let k6 = gmo_o4(k5, 32, 32, 32, 67) in
let k7 = gmo_o4(k6, 79, 68, 69, 83) in
let k8 = gmo_o4(k7, 58, 32, 69, 95) in
let k9 = gmo_o4(k8, 65, 82, 73, 84) in
let k10 = gmo_o4(k9, 89, 44, 69, 95) in
let k11 = gmo_o4(k10, 69, 70, 70, 69) in
k11;
/// [GMC oracle] gmo emit spec body c17. Params: (st). Returns: int (negative/non-zero signals contract error).
fn gmo_emit_spec_body_c17(st:int) -> int =
let k0 = gmo_o4(st, 67, 84, 95, 77) in
let k1 = gmo_o4(k0, 73, 83, 83, 73) in
let k2 = gmo_o4(k1, 78, 71, 44, 69) in
let k3 = gmo_o4(k2, 95, 69, 70, 70) in
let k4 = gmo_o4(k3, 69, 67, 84, 95) in
let k5 = gmo_o4(k4, 85, 78, 75, 78) in
let k6 = gmo_o4(k5, 79, 87, 78, 44) in
let k7 = gmo_o4(k6, 69, 95, 69, 70) in
let k8 = gmo_o4(k7, 70, 69, 67, 84) in
let k9 = gmo_o4(k8, 95, 86, 73, 79) in
let k10 = gmo_o4(k9, 76, 65, 84, 73) in
let k11 = gmo_o4(k10, 79, 78, 44, 69) in
k11;
/// [GMC oracle] gmo emit spec body c18. Params: (st). Returns: int (negative/non-zero signals contract error).
fn gmo_emit_spec_body_c18(st:int) -> int =
let k0 = gmo_o4(st, 95, 69, 78, 84) in
let k1 = gmo_o4(k0, 82, 89, 80, 79) in
let k2 = gmo_o4(k1, 73, 78, 84, 44) in
let k3 = gmo_o4(k2, 69, 95, 73, 77) in
let k4 = gmo_o4(k3, 80, 79, 82, 84) in
let k5 = gmo_o4(k4, 95, 67, 89, 67) in
let k6 = gmo_o4(k5, 76, 69, 44, 69) in
let k7 = gmo_o4(k6, 95, 73, 77, 80) in
let k8 = gmo_o4(k7, 79, 82, 84, 95) in
let k9 = gmo_o4(k8, 77, 73, 83, 83) in
let k10 = gmo_o4(k9, 73, 78, 71, 44) in
let k11 = gmo_o4(k10, 69, 95, 73, 79) in
k11;
/// [GMC oracle] gmo emit spec body c19. Params: (st). Returns: int (negative/non-zero signals contract error).
fn gmo_emit_spec_body_c19(st:int) -> int =
let k0 = gmo_o4(st, 95, 82, 69, 65) in
let k1 = gmo_o4(k0, 68, 44, 69, 95) in
let k2 = gmo_o4(k1, 73, 79, 95, 87) in
let k3 = gmo_o4(k2, 82, 73, 84, 69) in
let k4 = gmo_o4(k3, 44, 69, 95, 77) in
let k5 = gmo_o4(k4, 73, 83, 83, 73) in
let k6 = gmo_o4(k5, 78, 71, 95, 70) in
let k7 = gmo_o4(k6, 73, 76, 69, 44) in
let k8 = gmo_o4(k7, 69, 95, 82, 69) in
let k9 = gmo_o4(k8, 67, 79, 82, 68) in
let k10 = gmo_o4(k9, 95, 65, 76, 73) in
let k11 = gmo_o4(k10, 71, 78, 44, 69) in
k11;
/// [GMC oracle] gmo emit spec body c20. Params: (st). Returns: int (negative/non-zero signals contract error).
fn gmo_emit_spec_body_c20(st:int) -> int =
let k0 = gmo_o4(st, 95, 82, 69, 67) in
let k1 = gmo_o4(k0, 79, 82, 68, 95) in
let k2 = gmo_o4(k1, 68, 85, 80, 95) in
let k3 = gmo_o4(k2, 70, 73, 69, 76) in
let k4 = gmo_o4(k3, 68, 44, 69, 95) in
let k5 = gmo_o4(k4, 82, 69, 67, 79) in
let k6 = gmo_o4(k5, 82, 68, 95, 83) in
let k7 = gmo_o4(k6, 89, 78, 84, 65) in
let k8 = gmo_o4(k7, 88, 44, 69, 95) in
let k9 = gmo_o4(k8, 82, 69, 67, 79) in
let k10 = gmo_o4(k9, 82, 68, 95, 85) in
let k11 = gmo_o4(k10, 78, 75, 78, 79) in
k11;
/// [GMC oracle] gmo emit spec body c21. Params: (st). Returns: int (negative/non-zero signals contract error).
fn gmo_emit_spec_body_c21(st:int) -> int =
let k0 = gmo_o4(st, 87, 78, 95, 70) in
let k1 = gmo_o4(k0, 73, 69, 76, 68) in
let k2 = gmo_o4(k1, 44, 69, 95, 82) in
let k3 = gmo_o4(k2, 69, 67, 79, 82) in
let k4 = gmo_o4(k3, 68, 95, 85, 78) in
let k5 = gmo_o4(k4, 75, 78, 79, 87) in
let k6 = gmo_o4(k5, 78, 95, 84, 89) in
let k7 = gmo_o4(k6, 80, 69, 44, 69) in
let k8 = gmo_o4(k7, 95, 82, 69, 67) in
let k9 = gmo_o4(k8, 85, 82, 83, 73) in
let k10 = gmo_o4(k9, 79, 78, 44, 69) in
let k11 = gmo_o4(k10, 95, 83, 49, 95) in
k11;
/// [GMC oracle] gmo emit spec body c22. Params: (st). Returns: int (negative/non-zero signals contract error).
fn gmo_emit_spec_body_c22(st:int) -> int =
let k0 = gmo_o4(st, 80, 65, 82, 83) in
let k1 = gmo_o4(k0, 69, 44, 69, 95) in
let k2 = gmo_o4(k1, 83, 50, 95, 82) in
let k3 = gmo_o4(k2, 69, 83, 79, 76) in
let k4 = gmo_o4(k3, 86, 69, 44, 69) in
let k5 = gmo_o4(k4, 95, 83, 51, 95) in
let k6 = gmo_o4(k5, 80, 82, 79, 74) in
let k7 = gmo_o4(k6, 69, 67, 84, 44) in
let k8 = gmo_o4(k7, 69, 95, 83, 52) in
let k9 = gmo_o4(k8, 95, 69, 77, 73) in
let k10 = gmo_o4(k9, 84, 44, 69, 95) in
let k11 = gmo_o4(k10, 83, 53, 95, 76) in
k11;
/// [GMC oracle] gmo emit spec body c23. Params: (st). Returns: int (negative/non-zero signals contract error).
fn gmo_emit_spec_body_c23(st:int) -> int =
let k0 = gmo_o4(st, 73, 78, 75, 44) in
let k1 = gmo_o4(k0, 69, 95, 85, 78) in
let k2 = gmo_o4(k1, 68, 69, 70, 73) in
let k3 = gmo_o4(k2, 78, 69, 68, 95) in
let k4 = gmo_o4(k3, 83, 89, 77, 66) in
let k5 = gmo_o4(k4, 79, 76, 32, 40) in
let k6 = gmo_o4(k5, 43, 52, 48, 32) in
let k7 = gmo_o4(k6, 109, 111, 114, 101) in
let k8 = gmo_o4(k7, 41, 10, 55, 46) in
let k9 = gmo_o4(k8, 32, 78, 79, 82) in
let k10 = gmo_o4(k9, 77, 65, 76, 73) in
let k11 = gmo_o4(k10, 90, 69, 32, 40) in
k11;
/// [GMC oracle] gmo emit spec body c24. Params: (st). Returns: int (negative/non-zero signals contract error).
fn gmo_emit_spec_body_c24(st:int) -> int =
let k0 = gmo_o4(st, 45, 45, 110, 111) in
let k1 = gmo_o4(k0, 114, 109, 97, 108) in
let k2 = gmo_o4(k1, 105, 122, 101, 32) in
let k3 = gmo_o4(k2, 91, 45, 45, 105) in
let k4 = gmo_o4(k3, 110, 45, 112, 108) in
let k5 = gmo_o4(k4, 97, 99, 101, 93) in
let k6 = gmo_o4(k5, 32, 91, 45, 45) in
let k7 = gmo_o4(k6, 106, 115, 111, 110) in
let k8 = gmo_o4(k7, 93, 41, 58, 32) in
let k9 = gmo_o4(k8, 67, 82, 76, 70) in
let k10 = gmo_o4(k9, 45, 62, 76, 70) in
let k11 = gmo_o4(k10, 44, 32, 116, 114) in
k11;
/// [GMC oracle] gmo emit spec body c25. Params: (st). Returns: int (negative/non-zero signals contract error).
fn gmo_emit_spec_body_c25(st:int) -> int =
let k0 = gmo_o4(st, 105, 109, 44, 32) in
let k1 = gmo_o4(k0, 115, 111, 114, 116) in
let k2 = gmo_o4(k1, 47, 100, 101, 100) in
let k3 = gmo_o4(k2, 117, 112, 32, 105) in
let k4 = gmo_o4(k3, 109, 112, 111, 114) in
let k5 = gmo_o4(k4, 116, 115, 43, 101) in
let k6 = gmo_o4(k5, 102, 102, 101, 99) in
let k7 = gmo_o4(k6, 116, 40, 41, 46) in
let k8 = gmo_o4(k7, 10, 56, 46, 32) in
let k9 = gmo_o4(k8, 77, 67, 80, 32) in
let k10 = gmo_o4(k9, 86, 50, 32, 40) in
let k11 = gmo_o4(k10, 49, 54, 32, 116) in
k11;
/// [GMC oracle] gmo emit spec body c26. Params: (st). Returns: int (negative/non-zero signals contract error).
fn gmo_emit_spec_body_c26(st:int) -> int =
let k0 = gmo_o4(st, 111, 111, 108, 115) in
let k1 = gmo_o4(k0, 41, 58, 32, 103) in
let k2 = gmo_o4(k1, 115, 95, 115, 112) in
let k3 = gmo_o4(k2, 101, 99, 44, 32) in
let k4 = gmo_o4(k3, 103, 115, 95, 99) in
let k5 = gmo_o4(k4, 111, 110, 116, 101) in
let k6 = gmo_o4(k5, 120, 116, 44, 32) in
let k7 = gmo_o4(k6, 103, 115, 95, 104) in
let k8 = gmo_o4(k7, 111, 108, 101, 44) in
let k9 = gmo_o4(k8, 32, 103, 115, 95) in
let k10 = gmo_o4(k9, 99, 104, 101, 99) in
let k11 = gmo_o4(k10, 107, 44, 32, 103) in
k11;
/// [GMC oracle] gmo emit spec body c27. Params: (st). Returns: int (negative/non-zero signals contract error).
fn gmo_emit_spec_body_c27(st:int) -> int =
let k0 = gmo_o4(st, 115, 95, 110, 111) in
let k1 = gmo_o4(k0, 114, 109, 97, 108) in
let k2 = gmo_o4(k1, 105, 122, 101, 44) in
let k3 = gmo_o4(k2, 32, 103, 115, 95) in
let k4 = gmo_o4(k3, 118, 101, 114, 105) in
let k5 = gmo_o4(k4, 102, 121, 95, 108) in
let k6 = gmo_o4(k5, 97, 119, 115, 44) in
let k7 = gmo_o4(k6, 32, 103, 115, 95) in
let k8 = gmo_o4(k7, 101, 118, 97, 108) in
let k9 = gmo_o4(k8, 44, 32, 103, 115) in
let k10 = gmo_o4(k9, 95, 98, 117, 105) in
let k11 = gmo_o4(k10, 108, 100, 44, 32) in
k11;
/// [GMC oracle] gmo emit spec body c28. Params: (st). Returns: int (negative/non-zero signals contract error).
fn gmo_emit_spec_body_c28(st:int) -> int =
let k0 = gmo_o4(st, 103, 115, 95, 116) in
let k1 = gmo_o4(k0, 101, 115, 116, 44) in
let k2 = gmo_o4(k1, 32, 103, 115, 95) in
let k3 = gmo_o4(k2, 100, 111, 99, 116) in
let k4 = gmo_o4(k3, 111, 114, 44, 32) in
let k5 = gmo_o4(k4, 103, 115, 95, 115) in
let k6 = gmo_o4(k5, 121, 109, 95, 113) in
let k7 = gmo_o4(k6, 117, 101, 114, 121) in
let k8 = gmo_o4(k7, 44, 32, 103, 115) in
let k9 = gmo_o4(k8, 95, 115, 121, 109) in
let k10 = gmo_o4(k9, 95, 108, 101, 97) in
let k11 = gmo_o4(k10, 115, 101, 44, 32) in
k11;
/// [GMC oracle] gmo emit spec body c29. Params: (st). Returns: int (negative/non-zero signals contract error).
fn gmo_emit_spec_body_c29(st:int) -> int =
let k0 = gmo_o4(st, 103, 115, 95, 115) in
let k1 = gmo_o4(k0, 121, 109, 95, 99) in
let k2 = gmo_o4(k1, 111, 109, 109, 105) in
let k3 = gmo_o4(k2, 116, 44, 32, 103) in
let k4 = gmo_o4(k3, 115, 95, 115, 121) in
let k5 = gmo_o4(k4, 109, 95, 114, 101) in
let k6 = gmo_o4(k5, 108, 101, 97, 115) in
let k7 = gmo_o4(k6, 101, 44, 32, 103) in
let k8 = gmo_o4(k7, 115, 95, 115, 121) in
let k9 = gmo_o4(k8, 109, 95, 108, 97) in
let k10 = gmo_o4(k9, 110, 100, 44, 32) in
let k11 = gmo_o4(k10, 103, 115, 95, 99) in
k11;
/// [GMC oracle] gmo emit spec body c30. Params: (st). Returns: int (negative/non-zero signals contract error).
fn gmo_emit_spec_body_c30(st:int) -> int =
let k0 = gmo_o4(st, 97, 115, 95, 103) in
let k1 = gmo_o4(k0, 101, 116, 10, 57) in
let k2 = gmo_o4(k1, 46, 32, 76, 79) in
let k3 = gmo_o4(k2, 79, 80, 58, 32) in
let k4 = gmo_o4(k3, 103, 115, 95, 115) in
let k5 = gmo_o4(k4, 112, 101, 99, 45) in
let k6 = gmo_o4(k5, 62, 103, 115, 95) in
let k7 = gmo_o4(k6, 99, 111, 110, 116) in
let k8 = gmo_o4(k7, 101, 120, 116, 45) in
let k9 = gmo_o4(k8, 62, 103, 115, 95) in
let k10 = gmo_o4(k9, 104, 111, 108, 101) in
let k11 = gmo_o4(k10, 45, 62, 103, 115) in
k11;
/// [GMC oracle] gmo emit spec body c31. Params: (st). Returns: int (negative/non-zero signals contract error).
fn gmo_emit_spec_body_c31(st:int) -> int =
let k0 = gmo_o4(st, 95, 115, 121, 109) in
let k1 = gmo_o4(k0, 95, 108, 101, 97) in
let k2 = gmo_o4(k1, 115, 101, 45, 62) in
let k3 = gmo_o4(k2, 103, 115, 95, 110) in
let k4 = gmo_o4(k3, 111, 114, 109, 97) in
let k5 = gmo_o4(k4, 108, 105, 122, 101) in
let k6 = gmo_o4(k5, 45, 62, 103, 115) in
let k7 = gmo_o4(k6, 95, 118, 101, 114) in
let k8 = gmo_o4(k7, 105, 102, 121, 95) in
let k9 = gmo_o4(k8, 108, 97, 119, 115) in
let k10 = gmo_o4(k9, 45, 62, 103, 115) in
let k11 = gmo_o4(k10, 95, 101, 118, 97) in
k11;
/// [GMC oracle] gmo emit spec body c32. Params: (st). Returns: int (negative/non-zero signals contract error).
fn gmo_emit_spec_body_c32(st:int) -> int =
let k0 = gmo_o4(st, 108, 45, 62, 103) in
let k1 = gmo_o4(k0, 115, 95, 99, 104) in
let k2 = gmo_o4(k1, 101, 99, 107, 45) in
let k3 = gmo_o4(k2, 62, 103, 115, 95) in
let k4 = gmo_o4(k3, 115, 121, 109, 95) in
let k5 = gmo_o4(k4, 99, 111, 109, 109) in
let k6 = gmo_o4(k5, 105, 116, 45, 62) in
let k7 = gmo_o4(k6, 103, 115, 95, 115) in
let k8 = gmo_o4(k7, 121, 109, 95, 108) in
let k9 = gmo_o4(k8, 97, 110, 100, 10) in
k9;
/// [GMC oracle] gmo emit spec body g0. Params: (st). Returns: int (negative/non-zero signals contract error).
fn gmo_emit_spec_body_g0(st:int) -> int =
let g0 = gmo_emit_spec_body_c0(st) in
let g1 = gmo_emit_spec_body_c1(g0) in
let g2 = gmo_emit_spec_body_c2(g1) in
let g3 = gmo_emit_spec_body_c3(g2) in
let g4 = gmo_emit_spec_body_c4(g3) in
let g5 = gmo_emit_spec_body_c5(g4) in
let g6 = gmo_emit_spec_body_c6(g5) in
let g7 = gmo_emit_spec_body_c7(g6) in
let g8 = gmo_emit_spec_body_c8(g7) in
let g9 = gmo_emit_spec_body_c9(g8) in
g9;
/// [GMC oracle] gmo emit spec body g1. Params: (st). Returns: int (negative/non-zero signals contract error).
fn gmo_emit_spec_body_g1(st:int) -> int =
let g0 = gmo_emit_spec_body_c10(st) in
let g1 = gmo_emit_spec_body_c11(g0) in
let g2 = gmo_emit_spec_body_c12(g1) in
let g3 = gmo_emit_spec_body_c13(g2) in
let g4 = gmo_emit_spec_body_c14(g3) in
let g5 = gmo_emit_spec_body_c15(g4) in
let g6 = gmo_emit_spec_body_c16(g5) in
let g7 = gmo_emit_spec_body_c17(g6) in
let g8 = gmo_emit_spec_body_c18(g7) in
let g9 = gmo_emit_spec_body_c19(g8) in
g9;
/// [GMC oracle] gmo emit spec body g2. Params: (st). Returns: int (negative/non-zero signals contract error).
fn gmo_emit_spec_body_g2(st:int) -> int =
let g0 = gmo_emit_spec_body_c20(st) in
let g1 = gmo_emit_spec_body_c21(g0) in
let g2 = gmo_emit_spec_body_c22(g1) in
let g3 = gmo_emit_spec_body_c23(g2) in
let g4 = gmo_emit_spec_body_c24(g3) in
let g5 = gmo_emit_spec_body_c25(g4) in
let g6 = gmo_emit_spec_body_c26(g5) in
let g7 = gmo_emit_spec_body_c27(g6) in
let g8 = gmo_emit_spec_body_c28(g7) in
let g9 = gmo_emit_spec_body_c29(g8) in
g9;
/// [GMC oracle] gmo emit spec body c33. Params: (st). Returns: int (negative/non-zero signals contract error).
fn gmo_emit_spec_body_c33(st:int) -> int =
let k0 = gmo_o4(st, 49, 48, 46, 32) in
let k1 = gmo_o4(k0, 69, 78, 84, 82) in
let k2 = gmo_o4(k1, 89, 58, 32, 112) in
let k3 = gmo_o4(k2, 117, 114, 101, 32) in
let k4 = gmo_o4(k3, 102, 110, 32, 109) in
let k5 = gmo_o4(k4, 97, 105, 110, 40) in
let k6 = gmo_o4(k5, 41, 45, 62, 105) in
let k7 = gmo_o4(k6, 110, 116, 32, 117) in
let k8 = gmo_o4(k7, 115, 101, 115, 32) in
let k9 = gmo_o4(k8, 70, 114, 97, 109) in
let k10 = gmo_o4(k9, 101, 45, 65, 66) in
let k11 = gmo_o4(k10, 73, 32, 40, 114) in
k11;
/// [GMC oracle] gmo emit spec body c34. Params: (st). Returns: int (negative/non-zero signals contract error).
fn gmo_emit_spec_body_c34(st:int) -> int =
let k0 = gmo_o4(st, 99, 61, 54, 52) in
let k1 = gmo_o4(k0, 41, 59, 32, 112) in
let k2 = gmo_o4(k1, 97, 115, 115, 32) in
let k3 = gmo_o4(k2, 45, 45, 99, 108) in
let k4 = gmo_o4(k3, 105, 32, 45, 45) in
let k5 = gmo_o4(k4, 114, 101, 103, 105) in
let k6 = gmo_o4(k5, 111, 110, 115, 32) in
let k7 = gmo_o4(k6, 48, 32, 45, 45) in
let k8 = gmo_o4(k7, 115, 99, 97, 108) in
let k9 = gmo_o4(k8, 97, 114, 115, 32) in
let k10 = gmo_o4(k9, 48, 32, 40, 111) in
let k11 = gmo_o4(k10, 114, 32, 115, 121) in
k11;
/// [GMC oracle] gmo emit spec body c35. Params: (st). Returns: int (negative/non-zero signals contract error).
fn gmo_emit_spec_body_c35(st:int) -> int =
let k0 = gmo_o4(st, 115, 95, 101, 120) in
let k1 = gmo_o4(k0, 105, 116, 47, 105) in
let k2 = gmo_o4(k1, 109, 112, 111, 114) in
let k3 = gmo_o4(k2, 116, 32, 115, 116) in
let k4 = gmo_o4(k3, 100, 47, 107, 105) in
let k5 = gmo_o4(k4, 116, 41, 32, 102) in
let k6 = gmo_o4(k5, 111, 114, 32, 115) in
let k7 = gmo_o4(k6, 116, 97, 110, 100) in
let k8 = gmo_o4(k7, 97, 108, 111, 110) in
let k9 = gmo_o4(k8, 101, 32, 114, 99) in
let k10 = gmo_o4(k9, 32, 32, 32, 10) in
k10;
/// [GMC oracle] gmo emit spec body g3. Params: (st). Returns: int (negative/non-zero signals contract error).
fn gmo_emit_spec_body_g3(st:int) -> int =
let g0 = gmo_emit_spec_body_c30(st) in
let g1 = gmo_emit_spec_body_c31(g0) in
let g2 = gmo_emit_spec_body_c32(g1) in
let g3 = gmo_emit_spec_body_c33(g2) in
let g4 = gmo_emit_spec_body_c34(g3) in
let g5 = gmo_emit_spec_body_c35(g4) in
g5;
/// [GMC oracle] gmo emit spec body. Params: (st). Returns: int (negative/non-zero signals contract error).
fn gmo_emit_spec_body(st:int) -> int =
let z0 = gmo_emit_spec_body_g0(st) in
let z1 = gmo_emit_spec_body_g1(z0) in
let z2 = gmo_emit_spec_body_g2(z1) in
let z3 = gmo_emit_spec_body_g3(z2) in
z3;
/// [GMC oracle] gmo handle spec mcp. Params: (st). Returns: int (negative/non-zero signals contract error).
fn gmo_handle_spec_mcp(st:int) -> int =
let s0 = gmo_emit_ok_pfx(st) in
let s1 = gmc_set(s0, 34, 1) in
let s2 = gmo_emit_spec_body(s1) in
let s3 = gmc_set(s2, 34, 0) in
gmo_emit_ok_sfx(s3);
/// [GMC oracle] gmo handle spec cli. Params: (st). Returns: int (negative/non-zero signals contract error).
fn gmo_handle_spec_cli(st:int) -> int =
let s0 = gmc_set(st, 34, 0) in
gmo_emit_spec_body(s0);
/// [GMC oracle] gmo sb. Params: (st, off). Returns: int (negative/non-zero signals contract error).
fn gmo_sb(st:int, off:int) -> int = gmc_ub(st, 163840 + off);
effect(read)
/// [GMC oracle] gmo read file step. Params: (acc, i, st). Returns: int (negative/non-zero signals contract error).
fn gmo_read_file_step(acc:int, i:int, st:int) -> int =
let done = gmc_get(st, 33) in
done != 0 ? acc :
acc >= 96000 ? (let u = gmc_set(st, 33, 1) in acc + (u & 0)) :
let fd = gmc_get(st, 32) in
let n = sys_read(fd, st + 163840 + acc, 96000 - acc) in
n <= 0 ? (let u = gmc_set(st, 33, 1) in acc + (u & 0)) :
acc + n;
/// [GMC oracle] gmo is decl. Params: (st, off, llen). Returns: int (negative/non-zero signals contract error).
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
/// [GMC oracle] gmo find nl step. Params: (found, i, st). Returns: int (negative/non-zero signals contract error).
fn gmo_find_nl_step(found:int, i:int, st:int) -> int =
found >= 0 ? found :
let pos = gmc_get(st, 33) in
let total = gmc_get(st, 32) in
pos + i >= total ? total :
gmo_sb(st, pos + i) == 10 ? (pos + i) : (0 - 1);
/// [GMC oracle] gmo find eq step. Params: (found, i, st). Returns: int (negative/non-zero signals contract error).
fn gmo_find_eq_step(found:int, i:int, st:int) -> int =
found >= 0 ? found :
let ls = gmc_get(st, 38) in
let le = gmc_get(st, 39) in
ls + i >= le ? (0 - 1) :
gmo_sb(st, ls + i) == 61 ? i : (0 - 1);
/// [GMC oracle] gmo emit slice step. Params: (acc, i, st). Returns: int (negative/non-zero signals contract error).
fn gmo_emit_slice_step(acc:int, i:int, st:int) -> int =
let ls = gmc_get(st, 38) in
let c = gmo_sb(st, ls + i) in
let s1 = gmo_oc(st, c) in
acc + 1 + (s1 & 0);
/// [GMC oracle] gmo emit sig line. Params: (st, ls, slen). Returns: int (negative/non-zero signals contract error).
fn gmo_emit_sig_line(st:int, ls:int, slen:int) -> int =
let s0 = gmc_set(st, 38, ls) in
let n = iterate(gmo_emit_slice_step, slen, 0, s0) in
gmo_oc(s0 + (n & 0), 10);
/// [GMC oracle] gmo match at step. Params: (ok, j, st). Returns: int (negative/non-zero signals contract error).
fn gmo_match_at_step(ok:int, j:int, st:int) -> int =
ok == 0 ? 0 :
let base = gmc_get(st, 42) in
let c1 = gmo_sb(st, base + j) in
let c2 = gmc_ub(st, 147700 + j) in
c1 == c2 ? 1 : 0;
/// [GMC oracle] gmo sub step. Params: (found, i, st). Returns: int (negative/non-zero signals contract error).
fn gmo_sub_step(found:int, i:int, st:int) -> int =
found != 0 ? 1 :
let ls = gmc_get(st, 38) in
let ql = gmc_get(st, 36) in
let s0 = gmc_set(st, 42, ls + i) in
iterate(gmo_match_at_step, ql, 1, s0);
/// [GMC oracle] gmo line matches. Params: (st, ls, slen). Returns: int (negative/non-zero signals contract error).
fn gmo_line_matches(st:int, ls:int, slen:int) -> int =
let fm = gmc_get(st, 35) in
fm == 0 ? 1 :
let ql = gmc_get(st, 36) in
ql <= 0 ? 1 :
slen < ql ? 0 :
let s0 = gmc_set(st, 38, ls) in
iterate(gmo_sub_step, slen - ql + 1, 0, s0);
/// [GMC oracle] gmo emit with eff. Params: (st, ls, slen). Returns: int (negative/non-zero signals contract error).
fn gmo_emit_with_eff(st:int, ls:int, slen:int) -> int =
let pe = gmc_get(st, 40) in
let pel = gmc_get(st, 41) in
let s1 = (pe >= 0 && pel > 0) ? gmo_emit_sig_line(st, pe, pel) : st in
let s2 = gmc_set(s1, 40, 0 - 1) in
let s3 = gmo_emit_sig_line(s2, ls, slen) in
gmc_set(s3, 37, gmc_get(s3, 37) + 1);
/// [GMC oracle] gmo process line. Params: (st, ls, le). Returns: int (negative/non-zero signals contract error).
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
/// [GMC oracle] gmo scan step. Params: (acc, i, st). Returns: int (negative/non-zero signals contract error).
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
/// [GMC oracle] gmo scan file. Params: (st, path_ptr, json_mode, filter_mode, q_len). Returns: int (negative/non-zero signals contract error).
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
/// [GMC oracle] gmo handle context mcp. Params: (st, path_ptr). Returns: int (negative/non-zero signals contract error).
fn gmo_handle_context_mcp(st:int, path_ptr:int) -> int =
let s0 = gmo_emit_ok_pfx(st) in
let s1 = gmo_scan_file(s0, path_ptr, 1, 0, 0) in
gmo_emit_ok_sfx(s1);
effect(openat, read, close, mmap)
/// [GMC oracle] gmo handle hole mcp. Params: (st, path_ptr). Returns: int (negative/non-zero signals contract error).
fn gmo_handle_hole_mcp(st:int, path_ptr:int) -> int =
let ql = gmc_clen(st + 147700) in
let s0 = gmo_emit_ok_pfx(st) in
let s1 = gmo_scan_file(s0, path_ptr, 1, 1, ql) in
gmo_emit_ok_sfx(s1);
/// [GMC oracle] gmo copy cli q step. Params: (acc, i, st). Returns: int (negative/non-zero signals contract error).
fn gmo_copy_cli_q_step(acc:int, i:int, st:int) -> int =
acc < 0 ? acc :
let ptr = gmc_get(st, 11) in
let c = gmc_ub(ptr, i) in
(c == 0 || i >= 191) ? (let u = gmc_wr_b(st, 147700 + i, 0) in (0 - 1 - i) + (u & 0)) :
(let u = gmc_wr_b(st, 147700 + i, c) in i + 1 + (u & 0));
effect(openat, read, close, mmap)
/// [GMC oracle] gmo handle hole cli. Params: (st, path_ptr, q_ptr). Returns: int (negative/non-zero signals contract error).
fn gmo_handle_hole_cli(st:int, path_ptr:int, q_ptr:int) -> int =
let s0 = gmc_set(st, 11, q_ptr) in
let c = iterate(gmo_copy_cli_q_step, 192, 0, s0) in
let ql = gmc_clen(s0 + 147700 + (c & 0)) in
gmo_scan_file(s0, path_ptr, 0, 1, ql);
/// [GMC oracle] gmo tool eq spec. Params: (st). Returns: int (negative/non-zero signals contract error).
fn gmo_tool_eq_spec(st:int) -> int =
let o = gmc_get(st, 13) in let l = gmc_get(st, 14) in
(l == 7 && gmc_b(st, o) == 103 && gmc_b(st, o+1) == 115 && gmc_b(st, o+2) == 95 &&
gmc_b(st, o+3) == 115 && gmc_b(st, o+4) == 112 && gmc_b(st, o+5) == 101 && gmc_b(st, o+6) == 99) ? 1 : 0;
/// [GMC oracle] gmo tool eq context. Params: (st). Returns: int (negative/non-zero signals contract error).
fn gmo_tool_eq_context(st:int) -> int =
let o = gmc_get(st, 13) in let l = gmc_get(st, 14) in
(l == 10 && gmc_b(st, o) == 103 && gmc_b(st, o+1) == 115 && gmc_b(st, o+2) == 95 &&
gmc_b(st, o+3) == 99 && gmc_b(st, o+4) == 111 && gmc_b(st, o+5) == 110 && gmc_b(st, o+6) == 116 &&
gmc_b(st, o+7) == 101 && gmc_b(st, o+8) == 120 && gmc_b(st, o+9) == 116) ? 1 : 0;
/// [GMC oracle] gmo tool eq hole. Params: (st). Returns: int (negative/non-zero signals contract error).
fn gmo_tool_eq_hole(st:int) -> int =
let o = gmc_get(st, 13) in let l = gmc_get(st, 14) in
(l == 7 && gmc_b(st, o) == 103 && gmc_b(st, o+1) == 115 && gmc_b(st, o+2) == 95 &&
gmc_b(st, o+3) == 104 && gmc_b(st, o+4) == 111 && gmc_b(st, o+5) == 108 && gmc_b(st, o+6) == 101) ? 1 : 0;
/// [GMC oracle] gmo match query key. Params: (st, p, endp). Returns: int (negative/non-zero signals contract error).
fn gmo_match_query_key(st:int, p:int, endp:int) -> int =
p + 8 > endp ? 0 :
(gmc_b(st, p) == 34 && gmc_b(st, p+1) == 113 && gmc_b(st, p+2) == 117 &&
gmc_b(st, p+3) == 101 && gmc_b(st, p+4) == 114 && gmc_b(st, p+5) == 121 &&
gmc_b(st, p+6) == 34 && gmc_b(st, p+7) == 58) ?
(let q = (p + 8 < endp && gmc_b(st, p+8) == 32) ? (p + 9) : (p + 8) in
(q < endp && gmc_b(st, q) == 34) ? (q + 1) : 0) : 0;

// --- Mission 3.2: gs mcp v2 co-compiler oracle (v2 driver: --diag-json / --normalize / verify_laws / eval) ---
/// [GMC oracle] gmo put v2 driver path. Params: (st, off). Returns: int (negative/non-zero signals contract error).
fn gmo_put_v2_driver_path(st:int, off:int) -> int =
let p0 = gmc_wr_b(st, off+0, 47) in
let p1 = gmc_wr_b(p0, off+1, 115) in
let p2 = gmc_wr_b(p1, off+2, 114) in
let p3 = gmc_wr_b(p2, off+3, 118) in
let p4 = gmc_wr_b(p3, off+4, 47) in
let p5 = gmc_wr_b(p4, off+5, 112) in
let p6 = gmc_wr_b(p5, off+6, 114) in
let p7 = gmc_wr_b(p6, off+7, 111) in
let p8 = gmc_wr_b(p7, off+8, 106) in
let p9 = gmc_wr_b(p8, off+9, 101) in
let p10 = gmc_wr_b(p9, off+10, 99) in
let p11 = gmc_wr_b(p10, off+11, 116) in
let p12 = gmc_wr_b(p11, off+12, 115) in
let p13 = gmc_wr_b(p12, off+13, 47) in
let p14 = gmc_wr_b(p13, off+14, 103) in
let p15 = gmc_wr_b(p14, off+15, 115) in
let p16 = gmc_wr_b(p15, off+16, 45) in
let p17 = gmc_wr_b(p16, off+17, 99) in
let p18 = gmc_wr_b(p17, off+18, 111) in
let p19 = gmc_wr_b(p18, off+19, 100) in
let p20 = gmc_wr_b(p19, off+20, 101) in
let p21 = gmc_wr_b(p20, off+21, 47) in
let p22 = gmc_wr_b(p21, off+22, 46) in
let p23 = gmc_wr_b(p22, off+23, 103) in
let p24 = gmc_wr_b(p23, off+24, 115) in
let p25 = gmc_wr_b(p24, off+25, 45) in
let p26 = gmc_wr_b(p25, off+26, 99) in
let p27 = gmc_wr_b(p26, off+27, 97) in
let p28 = gmc_wr_b(p27, off+28, 99) in
let p29 = gmc_wr_b(p28, off+29, 104) in
let p30 = gmc_wr_b(p29, off+30, 101) in
let p31 = gmc_wr_b(p30, off+31, 47) in
let p32 = gmc_wr_b(p31, off+32, 99) in
let p33 = gmc_wr_b(p32, off+33, 97) in
let p34 = gmc_wr_b(p33, off+34, 115) in
let p35 = gmc_wr_b(p34, off+35, 47) in
let p36 = gmc_wr_b(p35, off+36, 103) in
let p37 = gmc_wr_b(p36, off+37, 115) in
let p38 = gmc_wr_b(p37, off+38, 95) in
let p39 = gmc_wr_b(p38, off+39, 100) in
let p40 = gmc_wr_b(p39, off+40, 114) in
let p41 = gmc_wr_b(p40, off+41, 105) in
let p42 = gmc_wr_b(p41, off+42, 118) in
let p43 = gmc_wr_b(p42, off+43, 101) in
let p44 = gmc_wr_b(p43, off+44, 114) in
let p45 = gmc_wr_b(p44, off+45, 95) in
let p46 = gmc_wr_b(p45, off+46, 112) in
let p47 = gmc_wr_b(p46, off+47, 51) in
let p48 = gmc_wr_b(p47, off+48, 95) in
let p49 = gmc_wr_b(p48, off+49, 118) in
let p50 = gmc_wr_b(p49, off+50, 50) in
let p51 = gmc_wr_b(p50, off+51, 46) in
let p52 = gmc_wr_b(p51, off+52, 101) in
let p53 = gmc_wr_b(p52, off+53, 108) in
let p54 = gmc_wr_b(p53, off+54, 102) in
gmc_wr_b(p54, off+55, 0);
/// [GMC oracle] gmo put flag compile. Params: (st, off). Returns: int (negative/non-zero signals contract error).
fn gmo_put_flag_compile(st:int, off:int) -> int =
let p0 = gmc_wr_b(st, off+0, 45) in
let p1 = gmc_wr_b(p0, off+1, 45) in
let p2 = gmc_wr_b(p1, off+2, 99) in
let p3 = gmc_wr_b(p2, off+3, 111) in
let p4 = gmc_wr_b(p3, off+4, 109) in
let p5 = gmc_wr_b(p4, off+5, 112) in
let p6 = gmc_wr_b(p5, off+6, 105) in
let p7 = gmc_wr_b(p6, off+7, 108) in
let p8 = gmc_wr_b(p7, off+8, 101) in
gmc_wr_b(p8, off+9, 0);
/// [GMC oracle] gmo put flag diag json. Params: (st, off). Returns: int (negative/non-zero signals contract error).
fn gmo_put_flag_diag_json(st:int, off:int) -> int =
let p0 = gmc_wr_b(st, off+0, 45) in
let p1 = gmc_wr_b(p0, off+1, 45) in
let p2 = gmc_wr_b(p1, off+2, 100) in
let p3 = gmc_wr_b(p2, off+3, 105) in
let p4 = gmc_wr_b(p3, off+4, 97) in
let p5 = gmc_wr_b(p4, off+5, 103) in
let p6 = gmc_wr_b(p5, off+6, 45) in
let p7 = gmc_wr_b(p6, off+7, 106) in
let p8 = gmc_wr_b(p7, off+8, 115) in
let p9 = gmc_wr_b(p8, off+9, 111) in
let p10 = gmc_wr_b(p9, off+10, 110) in
gmc_wr_b(p10, off+11, 0);
/// [GMC oracle] gmo put flag normalize. Params: (st, off). Returns: int (negative/non-zero signals contract error).
fn gmo_put_flag_normalize(st:int, off:int) -> int =
let p0 = gmc_wr_b(st, off+0, 45) in
let p1 = gmc_wr_b(p0, off+1, 45) in
let p2 = gmc_wr_b(p1, off+2, 110) in
let p3 = gmc_wr_b(p2, off+3, 111) in
let p4 = gmc_wr_b(p3, off+4, 114) in
let p5 = gmc_wr_b(p4, off+5, 109) in
let p6 = gmc_wr_b(p5, off+6, 97) in
let p7 = gmc_wr_b(p6, off+7, 108) in
let p8 = gmc_wr_b(p7, off+8, 105) in
let p9 = gmc_wr_b(p8, off+9, 122) in
let p10 = gmc_wr_b(p9, off+10, 101) in
gmc_wr_b(p10, off+11, 0);
/// [GMC oracle] gmo put flag json. Params: (st, off). Returns: int (negative/non-zero signals contract error).
fn gmo_put_flag_json(st:int, off:int) -> int =
let p0 = gmc_wr_b(st, off+0, 45) in
let p1 = gmc_wr_b(p0, off+1, 45) in
let p2 = gmc_wr_b(p1, off+2, 106) in
let p3 = gmc_wr_b(p2, off+3, 115) in
let p4 = gmc_wr_b(p3, off+4, 111) in
let p5 = gmc_wr_b(p4, off+5, 110) in
gmc_wr_b(p5, off+6, 0);
/// [GMC oracle] gmo put tmp chk elf. Params: (st, off). Returns: int (negative/non-zero signals contract error).
fn gmo_put_tmp_chk_elf(st:int, off:int) -> int =
let p0 = gmc_wr_b(st, off+0, 47) in
let p1 = gmc_wr_b(p0, off+1, 116) in
let p2 = gmc_wr_b(p1, off+2, 109) in
let p3 = gmc_wr_b(p2, off+3, 112) in
let p4 = gmc_wr_b(p3, off+4, 47) in
let p5 = gmc_wr_b(p4, off+5, 46) in
let p6 = gmc_wr_b(p5, off+6, 103) in
let p7 = gmc_wr_b(p6, off+7, 109) in
let p8 = gmc_wr_b(p7, off+8, 99) in
let p9 = gmc_wr_b(p8, off+9, 95) in
let p10 = gmc_wr_b(p9, off+10, 118) in
let p11 = gmc_wr_b(p10, off+11, 50) in
let p12 = gmc_wr_b(p11, off+12, 95) in
let p13 = gmc_wr_b(p12, off+13, 99) in
let p14 = gmc_wr_b(p13, off+14, 104) in
let p15 = gmc_wr_b(p14, off+15, 107) in
let p16 = gmc_wr_b(p15, off+16, 46) in
let p17 = gmc_wr_b(p16, off+17, 101) in
let p18 = gmc_wr_b(p17, off+18, 108) in
let p19 = gmc_wr_b(p18, off+19, 102) in
gmc_wr_b(p19, off+20, 0);
/// [GMC oracle] gmo tool eq normalize. Params: (st). Returns: int (negative/non-zero signals contract error).
fn gmo_tool_eq_normalize(st:int) -> int =
let o = gmc_get(st, 13) in let l = gmc_get(st, 14) in
(l == 12 && gmc_b(st, o+0) == 103 && gmc_b(st, o+1) == 115 && gmc_b(st, o+2) == 95 && gmc_b(st, o+3) == 110 && gmc_b(st, o+4) == 111 && gmc_b(st, o+5) == 114 && gmc_b(st, o+6) == 109 && gmc_b(st, o+7) == 97 && gmc_b(st, o+8) == 108 && gmc_b(st, o+9) == 105 && gmc_b(st, o+10) == 122 && gmc_b(st, o+11) == 101) ? 1 : 0;
/// [GMC oracle] gmo tool eq verify laws. Params: (st). Returns: int (negative/non-zero signals contract error).
fn gmo_tool_eq_verify_laws(st:int) -> int =
let o = gmc_get(st, 13) in let l = gmc_get(st, 14) in
(l == 14 && gmc_b(st, o+0) == 103 && gmc_b(st, o+1) == 115 && gmc_b(st, o+2) == 95 && gmc_b(st, o+3) == 118 && gmc_b(st, o+4) == 101 && gmc_b(st, o+5) == 114 && gmc_b(st, o+6) == 105 && gmc_b(st, o+7) == 102 && gmc_b(st, o+8) == 121 && gmc_b(st, o+9) == 95 && gmc_b(st, o+10) == 108 && gmc_b(st, o+11) == 97 && gmc_b(st, o+12) == 119 && gmc_b(st, o+13) == 115) ? 1 : 0;
/// [GMC oracle] gmo tool eq eval. Params: (st). Returns: int (negative/non-zero signals contract error).
fn gmo_tool_eq_eval(st:int) -> int =
let o = gmc_get(st, 13) in let l = gmc_get(st, 14) in
(l == 7 && gmc_b(st, o+0) == 103 && gmc_b(st, o+1) == 115 && gmc_b(st, o+2) == 95 && gmc_b(st, o+3) == 101 && gmc_b(st, o+4) == 118 && gmc_b(st, o+5) == 97 && gmc_b(st, o+6) == 108) ? 1 : 0;
/// [GMC oracle] gmo is gs ext. Params: (p). Returns: int (negative/non-zero signals contract error).
fn gmo_is_gs_ext(p:int) -> int =
let n = gmc_clen(p) in
(n >= 3 && gmc_ub(p, n-3) == 46 && gmc_ub(p, n-2) == 103 && gmc_ub(p, n-1) == 115) ? 1 : 0;

/// [GMC oracle] gmo put seed rel. Params: (st, off). Returns: int (negative/non-zero signals contract error).
fn gmo_put_seed_rel(st:int, off:int) -> int =
let p0 = gmc_wr_b(st, off+0, 98) in
let p1 = gmc_wr_b(p0, off+1, 111) in
let p2 = gmc_wr_b(p1, off+2, 111) in
let p3 = gmc_wr_b(p2, off+3, 116) in
let p4 = gmc_wr_b(p3, off+4, 115) in
let p5 = gmc_wr_b(p4, off+5, 116) in
let p6 = gmc_wr_b(p5, off+6, 114) in
let p7 = gmc_wr_b(p6, off+7, 97) in
let p8 = gmc_wr_b(p7, off+8, 112) in
let p9 = gmc_wr_b(p8, off+9, 47) in
let p10 = gmc_wr_b(p9, off+10, 103) in
let p11 = gmc_wr_b(p10, off+11, 115) in
let p12 = gmc_wr_b(p11, off+12, 45) in
let p13 = gmc_wr_b(p12, off+13, 115) in
let p14 = gmc_wr_b(p13, off+14, 101) in
let p15 = gmc_wr_b(p14, off+15, 101) in
let p16 = gmc_wr_b(p15, off+16, 100) in
let p17 = gmc_wr_b(p16, off+17, 46) in
let p18 = gmc_wr_b(p17, off+18, 120) in
let p19 = gmc_wr_b(p18, off+19, 56) in
let p20 = gmc_wr_b(p19, off+20, 54) in
let p21 = gmc_wr_b(p20, off+21, 95) in
let p22 = gmc_wr_b(p21, off+22, 54) in
let p23 = gmc_wr_b(p22, off+23, 52) in
let p24 = gmc_wr_b(p23, off+24, 46) in
let p25 = gmc_wr_b(p24, off+25, 101) in
let p26 = gmc_wr_b(p25, off+26, 108) in
let p27 = gmc_wr_b(p26, off+27, 102) in
gmc_wr_b(p27, off+28, 0);

/// [GMC oracle] gmo put seed up. Params: (st, off). Returns: int (negative/non-zero signals contract error).
fn gmo_put_seed_up(st:int, off:int) -> int =
let p0 = gmc_wr_b(st, off+0, 46) in
let p1 = gmc_wr_b(p0, off+1, 46) in
let p2 = gmc_wr_b(p1, off+2, 47) in
let p3 = gmc_wr_b(p2, off+3, 98) in
let p4 = gmc_wr_b(p3, off+4, 111) in
let p5 = gmc_wr_b(p4, off+5, 111) in
let p6 = gmc_wr_b(p5, off+6, 116) in
let p7 = gmc_wr_b(p6, off+7, 115) in
let p8 = gmc_wr_b(p7, off+8, 116) in
let p9 = gmc_wr_b(p8, off+9, 114) in
let p10 = gmc_wr_b(p9, off+10, 97) in
let p11 = gmc_wr_b(p10, off+11, 112) in
let p12 = gmc_wr_b(p11, off+12, 47) in
let p13 = gmc_wr_b(p12, off+13, 103) in
let p14 = gmc_wr_b(p13, off+14, 115) in
let p15 = gmc_wr_b(p14, off+15, 45) in
let p16 = gmc_wr_b(p15, off+16, 115) in
let p17 = gmc_wr_b(p16, off+17, 101) in
let p18 = gmc_wr_b(p17, off+18, 101) in
let p19 = gmc_wr_b(p18, off+19, 100) in
let p20 = gmc_wr_b(p19, off+20, 46) in
let p21 = gmc_wr_b(p20, off+21, 120) in
let p22 = gmc_wr_b(p21, off+22, 56) in
let p23 = gmc_wr_b(p22, off+23, 54) in
let p24 = gmc_wr_b(p23, off+24, 95) in
let p25 = gmc_wr_b(p24, off+25, 54) in
let p26 = gmc_wr_b(p25, off+26, 52) in
let p27 = gmc_wr_b(p26, off+27, 46) in
let p28 = gmc_wr_b(p27, off+28, 101) in
let p29 = gmc_wr_b(p28, off+29, 108) in
let p30 = gmc_wr_b(p29, off+30, 102) in
gmc_wr_b(p30, off+31, 0);

/// [GMC oracle] gmo put seed abs. Params: (st, off). Returns: int (negative/non-zero signals contract error).
fn gmo_put_seed_abs(st:int, off:int) -> int =
let p0 = gmc_wr_b(st, off+0, 47) in
let p1 = gmc_wr_b(p0, off+1, 115) in
let p2 = gmc_wr_b(p1, off+2, 114) in
let p3 = gmc_wr_b(p2, off+3, 118) in
let p4 = gmc_wr_b(p3, off+4, 47) in
let p5 = gmc_wr_b(p4, off+5, 112) in
let p6 = gmc_wr_b(p5, off+6, 114) in
let p7 = gmc_wr_b(p6, off+7, 111) in
let p8 = gmc_wr_b(p7, off+8, 106) in
let p9 = gmc_wr_b(p8, off+9, 101) in
let p10 = gmc_wr_b(p9, off+10, 99) in
let p11 = gmc_wr_b(p10, off+11, 116) in
let p12 = gmc_wr_b(p11, off+12, 115) in
let p13 = gmc_wr_b(p12, off+13, 47) in
let p14 = gmc_wr_b(p13, off+14, 103) in
let p15 = gmc_wr_b(p14, off+15, 115) in
let p16 = gmc_wr_b(p15, off+16, 45) in
let p17 = gmc_wr_b(p16, off+17, 99) in
let p18 = gmc_wr_b(p17, off+18, 111) in
let p19 = gmc_wr_b(p18, off+19, 100) in
let p20 = gmc_wr_b(p19, off+20, 101) in
let p21 = gmc_wr_b(p20, off+21, 47) in
let p22 = gmc_wr_b(p21, off+22, 98) in
let p23 = gmc_wr_b(p22, off+23, 111) in
let p24 = gmc_wr_b(p23, off+24, 111) in
let p25 = gmc_wr_b(p24, off+25, 116) in
let p26 = gmc_wr_b(p25, off+26, 115) in
let p27 = gmc_wr_b(p26, off+27, 116) in
let p28 = gmc_wr_b(p27, off+28, 114) in
let p29 = gmc_wr_b(p28, off+29, 97) in
let p30 = gmc_wr_b(p29, off+30, 112) in
let p31 = gmc_wr_b(p30, off+31, 47) in
let p32 = gmc_wr_b(p31, off+32, 103) in
let p33 = gmc_wr_b(p32, off+33, 115) in
let p34 = gmc_wr_b(p33, off+34, 45) in
let p35 = gmc_wr_b(p34, off+35, 115) in
let p36 = gmc_wr_b(p35, off+36, 101) in
let p37 = gmc_wr_b(p36, off+37, 101) in
let p38 = gmc_wr_b(p37, off+38, 100) in
let p39 = gmc_wr_b(p38, off+39, 46) in
let p40 = gmc_wr_b(p39, off+40, 120) in
let p41 = gmc_wr_b(p40, off+41, 56) in
let p42 = gmc_wr_b(p41, off+42, 54) in
let p43 = gmc_wr_b(p42, off+43, 95) in
let p44 = gmc_wr_b(p43, off+44, 54) in
let p45 = gmc_wr_b(p44, off+45, 52) in
let p46 = gmc_wr_b(p45, off+46, 46) in
let p47 = gmc_wr_b(p46, off+47, 101) in
let p48 = gmc_wr_b(p47, off+48, 108) in
let p49 = gmc_wr_b(p48, off+49, 102) in
gmc_wr_b(p49, off+50, 0);

/// [GMC oracle] gmo put flag compile s. Params: (st, off). Returns: int (negative/non-zero signals contract error).
fn gmo_put_flag_compile_s(st:int, off:int) -> int =
let p0 = gmc_wr_b(st, off+0, 45) in
let p1 = gmc_wr_b(p0, off+1, 45) in
let p2 = gmc_wr_b(p1, off+2, 99) in
let p3 = gmc_wr_b(p2, off+3, 111) in
let p4 = gmc_wr_b(p3, off+4, 109) in
let p5 = gmc_wr_b(p4, off+5, 112) in
let p6 = gmc_wr_b(p5, off+6, 105) in
let p7 = gmc_wr_b(p6, off+7, 108) in
let p8 = gmc_wr_b(p7, off+8, 101) in
gmc_wr_b(p8, off+9, 0);
/// [GMC oracle] gmo put harness gs. Params: (st, off). Returns: int (negative/non-zero signals contract error).
fn gmo_put_harness_gs(st:int, off:int) -> int =
let p0 = gmc_wr_b(st, off+0, 47) in
let p1 = gmc_wr_b(p0, off+1, 116) in
let p2 = gmc_wr_b(p1, off+2, 109) in
let p3 = gmc_wr_b(p2, off+3, 112) in
let p4 = gmc_wr_b(p3, off+4, 47) in
let p5 = gmc_wr_b(p4, off+5, 103) in
let p6 = gmc_wr_b(p5, off+6, 115) in
let p7 = gmc_wr_b(p6, off+7, 95) in
let p8 = gmc_wr_b(p7, off+8, 109) in
let p9 = gmc_wr_b(p8, off+9, 99) in
let p10 = gmc_wr_b(p9, off+10, 112) in
let p11 = gmc_wr_b(p10, off+11, 95) in
let p12 = gmc_wr_b(p11, off+12, 104) in
let p13 = gmc_wr_b(p12, off+13, 97) in
let p14 = gmc_wr_b(p13, off+14, 114) in
let p15 = gmc_wr_b(p14, off+15, 110) in
let p16 = gmc_wr_b(p15, off+16, 101) in
let p17 = gmc_wr_b(p16, off+17, 115) in
let p18 = gmc_wr_b(p17, off+18, 115) in
let p19 = gmc_wr_b(p18, off+19, 46) in
let p20 = gmc_wr_b(p19, off+20, 103) in
let p21 = gmc_wr_b(p20, off+21, 115) in
gmc_wr_b(p21, off+22, 0);

/// [GMC oracle] gmo put harness elf. Params: (st, off). Returns: int (negative/non-zero signals contract error).
fn gmo_put_harness_elf(st:int, off:int) -> int =
let p0 = gmc_wr_b(st, off+0, 47) in
let p1 = gmc_wr_b(p0, off+1, 116) in
let p2 = gmc_wr_b(p1, off+2, 109) in
let p3 = gmc_wr_b(p2, off+3, 112) in
let p4 = gmc_wr_b(p3, off+4, 47) in
let p5 = gmc_wr_b(p4, off+5, 103) in
let p6 = gmc_wr_b(p5, off+6, 115) in
let p7 = gmc_wr_b(p6, off+7, 95) in
let p8 = gmc_wr_b(p7, off+8, 109) in
let p9 = gmc_wr_b(p8, off+9, 99) in
let p10 = gmc_wr_b(p9, off+10, 112) in
let p11 = gmc_wr_b(p10, off+11, 95) in
let p12 = gmc_wr_b(p11, off+12, 104) in
let p13 = gmc_wr_b(p12, off+13, 97) in
let p14 = gmc_wr_b(p13, off+14, 114) in
let p15 = gmc_wr_b(p14, off+15, 110) in
let p16 = gmc_wr_b(p15, off+16, 101) in
let p17 = gmc_wr_b(p16, off+17, 115) in
let p18 = gmc_wr_b(p17, off+18, 115) in
let p19 = gmc_wr_b(p18, off+19, 46) in
let p20 = gmc_wr_b(p19, off+20, 101) in
let p21 = gmc_wr_b(p20, off+21, 108) in
let p22 = gmc_wr_b(p21, off+22, 102) in
gmc_wr_b(p22, off+23, 0);

/// [GMC oracle] gmo put flag cli. Params: (st, off). Returns: int (negative/non-zero signals contract error).
fn gmo_put_flag_cli(st:int, off:int) -> int =
let p0 = gmc_wr_b(st, off+0, 45) in
let p1 = gmc_wr_b(p0, off+1, 45) in
let p2 = gmc_wr_b(p1, off+2, 99) in
let p3 = gmc_wr_b(p2, off+3, 108) in
let p4 = gmc_wr_b(p3, off+4, 105) in
gmc_wr_b(p4, off+5, 0);

/// [GMC oracle] gmo put flag no isolate. Params: (st, off). Returns: int (negative/non-zero signals contract error).
fn gmo_put_flag_no_isolate(st:int, off:int) -> int =
let p0 = gmc_wr_b(st, off+0, 45) in
let p1 = gmc_wr_b(p0, off+1, 45) in
let p2 = gmc_wr_b(p1, off+2, 110) in
let p3 = gmc_wr_b(p2, off+3, 111) in
let p4 = gmc_wr_b(p3, off+4, 45) in
let p5 = gmc_wr_b(p4, off+5, 105) in
let p6 = gmc_wr_b(p5, off+6, 115) in
let p7 = gmc_wr_b(p6, off+7, 111) in
let p8 = gmc_wr_b(p7, off+8, 108) in
let p9 = gmc_wr_b(p8, off+9, 97) in
let p10 = gmc_wr_b(p9, off+10, 116) in
let p11 = gmc_wr_b(p10, off+11, 101) in
gmc_wr_b(p11, off+12, 0);

/// [GMC oracle] gmo put eval pfx. Params: (st, off). Returns: int (negative/non-zero signals contract error).
fn gmo_put_eval_pfx(st:int, off:int) -> int =
let p0 = gmc_wr_b(st, off+0, 10) in
let p1 = gmc_wr_b(p0, off+1, 101) in
let p2 = gmc_wr_b(p1, off+2, 102) in
let p3 = gmc_wr_b(p2, off+3, 102) in
let p4 = gmc_wr_b(p3, off+4, 101) in
let p5 = gmc_wr_b(p4, off+5, 99) in
let p6 = gmc_wr_b(p5, off+6, 116) in
let p7 = gmc_wr_b(p6, off+7, 40) in
let p8 = gmc_wr_b(p7, off+8, 101) in
let p9 = gmc_wr_b(p8, off+9, 120) in
let p10 = gmc_wr_b(p9, off+10, 105) in
let p11 = gmc_wr_b(p10, off+11, 116) in
let p12 = gmc_wr_b(p11, off+12, 95) in
let p13 = gmc_wr_b(p12, off+13, 103) in
let p14 = gmc_wr_b(p13, off+14, 114) in
let p15 = gmc_wr_b(p14, off+15, 111) in
let p16 = gmc_wr_b(p15, off+16, 117) in
let p17 = gmc_wr_b(p16, off+17, 112) in
let p18 = gmc_wr_b(p17, off+18, 41) in
let p19 = gmc_wr_b(p18, off+19, 32) in
let p20 = gmc_wr_b(p19, off+20, 102) in
let p21 = gmc_wr_b(p20, off+21, 110) in
let p22 = gmc_wr_b(p21, off+22, 32) in
let p23 = gmc_wr_b(p22, off+23, 103) in
let p24 = gmc_wr_b(p23, off+24, 109) in
let p25 = gmc_wr_b(p24, off+25, 99) in
let p26 = gmc_wr_b(p25, off+26, 95) in
let p27 = gmc_wr_b(p26, off+27, 101) in
let p28 = gmc_wr_b(p27, off+28, 120) in
let p29 = gmc_wr_b(p28, off+29, 40) in
let p30 = gmc_wr_b(p29, off+30, 99) in
let p31 = gmc_wr_b(p30, off+31, 58) in
let p32 = gmc_wr_b(p31, off+32, 32) in
let p33 = gmc_wr_b(p32, off+33, 105) in
let p34 = gmc_wr_b(p33, off+34, 110) in
let p35 = gmc_wr_b(p34, off+35, 116) in
let p36 = gmc_wr_b(p35, off+36, 41) in
let p37 = gmc_wr_b(p36, off+37, 32) in
let p38 = gmc_wr_b(p37, off+38, 45) in
let p39 = gmc_wr_b(p38, off+39, 62) in
let p40 = gmc_wr_b(p39, off+40, 32) in
let p41 = gmc_wr_b(p40, off+41, 105) in
let p42 = gmc_wr_b(p41, off+42, 110) in
let p43 = gmc_wr_b(p42, off+43, 116) in
let p44 = gmc_wr_b(p43, off+44, 32) in
let p45 = gmc_wr_b(p44, off+45, 61) in
let p46 = gmc_wr_b(p45, off+46, 32) in
let p47 = gmc_wr_b(p46, off+47, 115) in
let p48 = gmc_wr_b(p47, off+48, 121) in
let p49 = gmc_wr_b(p48, off+49, 115) in
let p50 = gmc_wr_b(p49, off+50, 95) in
let p51 = gmc_wr_b(p50, off+51, 101) in
let p52 = gmc_wr_b(p51, off+52, 120) in
let p53 = gmc_wr_b(p52, off+53, 105) in
let p54 = gmc_wr_b(p53, off+54, 116) in
let p55 = gmc_wr_b(p54, off+55, 40) in
let p56 = gmc_wr_b(p55, off+56, 99) in
let p57 = gmc_wr_b(p56, off+57, 41) in
let p58 = gmc_wr_b(p57, off+58, 59) in
let p59 = gmc_wr_b(p58, off+59, 10) in
let p60 = gmc_wr_b(p59, off+60, 102) in
let p61 = gmc_wr_b(p60, off+61, 110) in
let p62 = gmc_wr_b(p61, off+62, 32) in
let p63 = gmc_wr_b(p62, off+63, 109) in
let p64 = gmc_wr_b(p63, off+64, 97) in
let p65 = gmc_wr_b(p64, off+65, 105) in
let p66 = gmc_wr_b(p65, off+66, 110) in
let p67 = gmc_wr_b(p66, off+67, 40) in
let p68 = gmc_wr_b(p67, off+68, 120) in
let p69 = gmc_wr_b(p68, off+69, 58) in
let p70 = gmc_wr_b(p69, off+70, 32) in
let p71 = gmc_wr_b(p70, off+71, 105) in
let p72 = gmc_wr_b(p71, off+72, 110) in
let p73 = gmc_wr_b(p72, off+73, 116) in
let p74 = gmc_wr_b(p73, off+74, 41) in
let p75 = gmc_wr_b(p74, off+75, 32) in
let p76 = gmc_wr_b(p75, off+76, 45) in
let p77 = gmc_wr_b(p76, off+77, 62) in
let p78 = gmc_wr_b(p77, off+78, 32) in
let p79 = gmc_wr_b(p78, off+79, 105) in
let p80 = gmc_wr_b(p79, off+80, 110) in
let p81 = gmc_wr_b(p80, off+81, 116) in
let p82 = gmc_wr_b(p81, off+82, 32) in
let p83 = gmc_wr_b(p82, off+83, 61) in
let p84 = gmc_wr_b(p83, off+84, 32) in
let p85 = gmc_wr_b(p84, off+85, 103) in
let p86 = gmc_wr_b(p85, off+86, 109) in
let p87 = gmc_wr_b(p86, off+87, 99) in
let p88 = gmc_wr_b(p87, off+88, 95) in
let p89 = gmc_wr_b(p88, off+89, 101) in
let p90 = gmc_wr_b(p89, off+90, 120) in
let p91 = gmc_wr_b(p90, off+91, 40) in
gmc_wr_b(p91, off+92, 0);

/// [GMC oracle] gmo put eval sfx. Params: (st, off). Returns: int (negative/non-zero signals contract error).
fn gmo_put_eval_sfx(st:int, off:int) -> int =
let p0 = gmc_wr_b(st, off+0, 41) in
let p1 = gmc_wr_b(p0, off+1, 41) in
let p2 = gmc_wr_b(p1, off+2, 59) in
let p3 = gmc_wr_b(p2, off+3, 10) in
gmc_wr_b(p3, off+4, 0);

/// [GMC oracle] gmo put law sfx. Params: (st, off). Returns: int (negative/non-zero signals contract error).
fn gmo_put_law_sfx(st:int, off:int) -> int =
let p0 = gmc_wr_b(st, off+0, 41) in
let p1 = gmc_wr_b(p0, off+1, 32) in
let p2 = gmc_wr_b(p1, off+2, 61) in
let p3 = gmc_wr_b(p2, off+3, 61) in
let p4 = gmc_wr_b(p3, off+4, 32) in
let p5 = gmc_wr_b(p4, off+5, 49) in
let p6 = gmc_wr_b(p5, off+6, 32) in
let p7 = gmc_wr_b(p6, off+7, 63) in
let p8 = gmc_wr_b(p7, off+8, 32) in
let p9 = gmc_wr_b(p8, off+9, 48) in
let p10 = gmc_wr_b(p9, off+10, 32) in
let p11 = gmc_wr_b(p10, off+11, 58) in
let p12 = gmc_wr_b(p11, off+12, 32) in
let p13 = gmc_wr_b(p12, off+13, 49) in
let p14 = gmc_wr_b(p13, off+14, 41) in
let p15 = gmc_wr_b(p14, off+15, 59) in
let p16 = gmc_wr_b(p15, off+16, 10) in
gmc_wr_b(p16, off+17, 0);

/// [GMC oracle] gmo put zero arg. Params: (st, off). Returns: int (negative/non-zero signals contract error).
fn gmo_put_zero_arg(st:int, off:int) -> int =
let p0 = gmc_wr_b(st, off+0, 48) in
gmc_wr_b(p0, off+1, 0);

effect(openat, close, mmap)
/// [GMC oracle] gmo probe file ok. Params: (st, off). Returns: int (negative/non-zero signals contract error).
fn gmo_probe_file_ok(st:int, off:int) -> int =
let fd = sys_openat(0 - 100, st + off, 0, 0) in
fd < 0 ? 0 : (let c = sys_close(fd) in 1 + (c & 0));
effect(openat, close, mmap)
/// [GMC oracle] gmo resolve seed path. Params: (st, off). Returns: int (negative/non-zero signals contract error).
fn gmo_resolve_seed_path(st:int, off:int) -> int =
let s1 = gmo_put_seed_rel(st, off) in
gmo_probe_file_ok(s1, off) == 1 ? s1 :
(let s2 = gmo_put_seed_up(s1, off) in
gmo_probe_file_ok(s2, off) == 1 ? s2 :
gmo_put_seed_abs(s2, off));
/// [GMC oracle] gmo append b. Params: (st, pos, b). Returns: int (negative/non-zero signals contract error).
fn gmo_append_b(st:int, pos:int, b:int) -> int =
pos >= 98000 ? pos : (let u = gmc_wr_b(st, 163840 + pos, b) in pos + 1 + (u & 0));
/// [GMC oracle] gmo append cstr step. Params: (pos, i, st). Returns: int (negative/non-zero signals contract error).
fn gmo_append_cstr_step(pos:int, i:int, st:int) -> int =
gmc_get(st, 40) != 0 ? pos :
let src = gmc_get(st, 39) in
let b = gmc_ub(src, i) in
b == 0 ? (let d = gmc_set(st, 40, 1) in pos + (d & 0)) : gmo_append_b(st, pos, b);
/// [GMC oracle] gmo append cstr. Params: (st, pos, src_ptr). Returns: int (negative/non-zero signals contract error).
fn gmo_append_cstr(st:int, pos:int, src_ptr:int) -> int =
let s0 = gmc_set(st, 39, src_ptr) in
let s1 = gmc_set(s0, 40, 0) in
iterate(gmo_append_cstr_step, 256, pos, s1);
effect(write, mmap)
/// [GMC oracle] gmo write harness step. Params: (acc, i, st). Returns: int (negative/non-zero signals contract error).
fn gmo_write_harness_step(acc:int, i:int, st:int) -> int =
let total = gmc_get(st, 32) in
acc >= total ? acc :
let fd = gmc_get(st, 38) in
let n = sys_write(fd, st + 163840 + acc, total - acc) in
n <= 0 ? total : (acc + n);
effect(pipe2, fork, dup2, close, execve, exit_group, read, wait4, kill, nanosleep, time, mmap)
/// [GMC oracle] gmo capture bin. Params: (st, bin_ptr, timeout_ms). Returns: int (negative/non-zero signals contract error).
fn gmo_capture_bin(st:int, bin_ptr:int, timeout_ms:int) -> int =
let av0 = gmc_wr64(st, 140512, bin_ptr) in
let av1 = gmc_wr64(av0, 140520, 0) in
let ep0 = gmc_wr64(av1, 140608, 0) in
let p_rc = gmc_fx_pipe2(ep0 + 140640, 0) in
p_rc != 0 ? (let s1 = gmc_set(ep0, 15, 0) in let s2 = gmc_set(s1, 23, 0) in gmc_set(s2, 18, 125)) :
let r_fd = gmc_rd32(ep0, 140640) & 4294967295 in
let w_fd = gmc_rd32(ep0, 140644) & 4294967295 in
let pid = gmc_fx_fork() in
pid < 0 ?
(let c1 = sys_close(r_fd) in let c2 = sys_close(w_fd + (c1 & 0)) in
let s1 = gmc_set(ep0 + (c2 & 0), 15, 0) in let s2 = gmc_set(s1, 23, 0) in gmc_set(s2, 18, 126)) :
pid == 0 ?
(let d1 = gmc_fx_dup2(w_fd, 1) in let d2 = gmc_fx_dup2(w_fd, 2) in
let c1 = sys_close(r_fd) in let c2 = sys_close(w_fd) in
let ex = gmc_fx_execve(bin_ptr, ep0 + 140512, ep0 + 140608 + ((d1 + d2 + c1 + c2) & 0)) in
gmc_fx_exit(127 + (ex & 0))) :
(let cw = sys_close(w_fd) in
let ticks = timeout_ms <= 0 ? 500 : (timeout_ms / 10) in
let s0 = gmc_set(ep0 + (cw & 0), 23, 0) in
let s1 = gmc_set(s0, 24, pid) in
let s2 = gmc_set(s1, 25, 0) in
let s3 = gmc_set(s2, 26, ticks < 1 ? 1 : ticks) in
let s4 = iterate(gmc_watch_step, 500, s3, 0) in
let s5 = gmc_set(s4, 16, gmc_get(s4, 23)) in
let s6 = gmc_set(s5, 17, r_fd) in
let clen = iterate(gmc_cap_drain_step, 32, 0, s6) in
let cr = sys_close(r_fd) in
let to = gmc_get(s6 + (cr & 0), 23) in
let ws = gmc_rd32(s6, 140656) in
let code = to == 1 ? 124 : ((ws & 127) == 0 ? ((ws >> 8) & 255) : (128 + (ws & 127))) in
let s7 = gmc_set(s6, 15, clen) in
gmc_set(s7, 18, code));
effect(pipe2, fork, dup2, close, execve, exit_group, read, openat, wait4, kill, nanosleep, time, mmap)
/// [GMC oracle] gmo capture compile harness. Params: (st, src_ptr, out_ptr, timeout_ms). Returns: int (negative/non-zero signals contract error).
fn gmo_capture_compile_harness(st:int, src_ptr:int, out_ptr:int, timeout_ms:int) -> int =
let d0 = gmo_resolve_seed_path(st, 140000) in
let d1 = gmo_put_flag_compile_s(d0, 147600) in
let d2 = gmo_put_flag_cli(d1, 147664) in
let d3 = gmo_put_flag_no_isolate(d2, 147672) in
let d4 = gmo_put_flag_diag_json(d3, 147648) in
let av0 = gmc_wr64(d4, 140512, d4 + 140000) in
let av1 = gmc_wr64(av0, 140520, av0 + 147600) in
let av2 = gmc_wr64(av1, 140528, src_ptr) in
let av3 = gmc_wr64(av2, 140536, out_ptr) in
let av4 = gmc_wr64(av3, 140544, av3 + 147664) in
let av5 = gmc_wr64(av4, 140552, av4 + 147672) in
let av6 = gmc_wr64(av5, 140560, av5 + 147648) in
let av7 = gmc_wr64(av6, 140568, 0) in
let ep0 = gmc_wr64(av7, 140608, 0) in
let p_rc = gmc_fx_pipe2(ep0 + 140640, 0) in
p_rc != 0 ? (let s1 = gmc_set(ep0, 15, 0) in let s2 = gmc_set(s1, 23, 0) in gmc_set(s2, 18, 125)) :
let r_fd = gmc_rd32(ep0, 140640) & 4294967295 in
let w_fd = gmc_rd32(ep0, 140644) & 4294967295 in
let pid = gmc_fx_fork() in
pid < 0 ?
(let c1 = sys_close(r_fd) in let c2 = sys_close(w_fd + (c1 & 0)) in
let s1 = gmc_set(ep0 + (c2 & 0), 15, 0) in let s2 = gmc_set(s1, 23, 0) in gmc_set(s2, 18, 126)) :
pid == 0 ?
(let d_1 = gmc_fx_dup2(w_fd, 1) in let d_2 = gmc_fx_dup2(w_fd, 2) in
let c1 = sys_close(r_fd) in let c2 = sys_close(w_fd) in
let ex = gmc_fx_execve(ep0 + 140000, ep0 + 140512, ep0 + 140608 + ((d_1 + d_2 + c1 + c2) & 0)) in
gmc_fx_exit(127 + (ex & 0))) :
(let cw = sys_close(w_fd) in
let ticks = timeout_ms <= 0 ? 500 : (timeout_ms / 10) in
let s0 = gmc_set(ep0 + (cw & 0), 23, 0) in
let s1 = gmc_set(s0, 24, pid) in
let s2 = gmc_set(s1, 25, 0) in
let s3 = gmc_set(s2, 26, ticks < 1 ? 1 : ticks) in
let s4 = iterate(gmc_watch_step, 500, s3, 0) in
let s5 = gmc_set(s4, 16, gmc_get(s4, 23)) in
let s6 = gmc_set(s5, 17, r_fd) in
let clen = iterate(gmc_cap_drain_step, 32, 0, s6) in
let cr = sys_close(r_fd) in
let to = gmc_get(s6 + (cr & 0), 23) in
let ws = gmc_rd32(s6, 140656) in
let code = to == 1 ? 124 : ((ws & 127) == 0 ? ((ws >> 8) & 255) : (128 + (ws & 127))) in
let s7 = gmc_set(s6, 15, clen) in
gmc_set(s7, 18, code));
/// [GMC oracle] gmo put harness chk gs. Params: (st, off). Returns: int (negative/non-zero signals contract error).
fn gmo_put_harness_chk_gs(st:int, off:int) -> int =
let p0 = gmc_wr_b(st, off+0, 47) in
let p1 = gmc_wr_b(p0, off+1, 116) in
let p2 = gmc_wr_b(p1, off+2, 109) in
let p3 = gmc_wr_b(p2, off+3, 112) in
let p4 = gmc_wr_b(p3, off+4, 47) in
let p5 = gmc_wr_b(p4, off+5, 103) in
let p6 = gmc_wr_b(p5, off+6, 115) in
let p7 = gmc_wr_b(p6, off+7, 95) in
let p8 = gmc_wr_b(p7, off+8, 109) in
let p9 = gmc_wr_b(p8, off+9, 99) in
let p10 = gmc_wr_b(p9, off+10, 112) in
let p11 = gmc_wr_b(p10, off+11, 95) in
let p12 = gmc_wr_b(p11, off+12, 104) in
let p13 = gmc_wr_b(p12, off+13, 97) in
let p14 = gmc_wr_b(p13, off+14, 114) in
let p15 = gmc_wr_b(p14, off+15, 110) in
let p16 = gmc_wr_b(p15, off+16, 101) in
let p17 = gmc_wr_b(p16, off+17, 115) in
let p18 = gmc_wr_b(p17, off+18, 115) in
let p19 = gmc_wr_b(p18, off+19, 95) in
let p20 = gmc_wr_b(p19, off+20, 99) in
let p21 = gmc_wr_b(p20, off+21, 104) in
let p22 = gmc_wr_b(p21, off+22, 107) in
let p23 = gmc_wr_b(p22, off+23, 46) in
let p24 = gmc_wr_b(p23, off+24, 103) in
let p25 = gmc_wr_b(p24, off+25, 115) in
gmc_wr_b(p25, off+26, 0);
/// [GMC oracle] gmo put pure eval pfx. Params: (st, off). Returns: int (negative/non-zero signals contract error).
fn gmo_put_pure_eval_pfx(st:int, off:int) -> int =
let p0 = gmc_wr_b(st, off+0, 10) in
let p1 = gmc_wr_b(p0, off+1, 102) in
let p2 = gmc_wr_b(p1, off+2, 110) in
let p3 = gmc_wr_b(p2, off+3, 32) in
let p4 = gmc_wr_b(p3, off+4, 109) in
let p5 = gmc_wr_b(p4, off+5, 97) in
let p6 = gmc_wr_b(p5, off+6, 105) in
let p7 = gmc_wr_b(p6, off+7, 110) in
let p8 = gmc_wr_b(p7, off+8, 40) in
let p9 = gmc_wr_b(p8, off+9, 120) in
let p10 = gmc_wr_b(p9, off+10, 58) in
let p11 = gmc_wr_b(p10, off+11, 32) in
let p12 = gmc_wr_b(p11, off+12, 105) in
let p13 = gmc_wr_b(p12, off+13, 110) in
let p14 = gmc_wr_b(p13, off+14, 116) in
let p15 = gmc_wr_b(p14, off+15, 41) in
let p16 = gmc_wr_b(p15, off+16, 32) in
let p17 = gmc_wr_b(p16, off+17, 45) in
let p18 = gmc_wr_b(p17, off+18, 62) in
let p19 = gmc_wr_b(p18, off+19, 32) in
let p20 = gmc_wr_b(p19, off+20, 105) in
let p21 = gmc_wr_b(p20, off+21, 110) in
let p22 = gmc_wr_b(p21, off+22, 116) in
let p23 = gmc_wr_b(p22, off+23, 32) in
let p24 = gmc_wr_b(p23, off+24, 61) in
// === end std/gmc-oracle-parts/gmc_oracle_p01.gs ===

// === begin std/gmc-oracle-parts/gmc_oracle_p02.gs ===
let p25 = gmc_wr_b(p24, off+25, 32) in
gmc_wr_b(p25, off+26, 0);
/// [GMC oracle] gmo put pure eval sfx. Params: (st, off). Returns: int (negative/non-zero signals contract error).
fn gmo_put_pure_eval_sfx(st:int, off:int) -> int =
let p0 = gmc_wr_b(st, off+0, 41) in
let p1 = gmc_wr_b(p0, off+1, 59) in
let p2 = gmc_wr_b(p1, off+2, 10) in
gmc_wr_b(p2, off+3, 0);
/// [GMC oracle] gmo put pure law sfx. Params: (st, off). Returns: int (negative/non-zero signals contract error).
fn gmo_put_pure_law_sfx(st:int, off:int) -> int =
let p0 = gmc_wr_b(st, off+0, 41) in
let p1 = gmc_wr_b(p0, off+1, 32) in
let p2 = gmc_wr_b(p1, off+2, 61) in
let p3 = gmc_wr_b(p2, off+3, 61) in
let p4 = gmc_wr_b(p3, off+4, 32) in
let p5 = gmc_wr_b(p4, off+5, 49) in
let p6 = gmc_wr_b(p5, off+6, 32) in
let p7 = gmc_wr_b(p6, off+7, 63) in
let p8 = gmc_wr_b(p7, off+8, 32) in
let p9 = gmc_wr_b(p8, off+9, 48) in
let p10 = gmc_wr_b(p9, off+10, 32) in
let p11 = gmc_wr_b(p10, off+11, 58) in
let p12 = gmc_wr_b(p11, off+12, 32) in
let p13 = gmc_wr_b(p12, off+13, 49) in
let p14 = gmc_wr_b(p13, off+14, 59) in
let p15 = gmc_wr_b(p14, off+15, 10) in
gmc_wr_b(p15, off+16, 0);
effect(unlinkat)
/// [GMC oracle] gmo wipe file. Params: (st, path_ptr). Returns: int (negative/non-zero signals contract error).
fn gmo_wipe_file(st:int, path_ptr:int) -> int =
let rc = sys_unlinkat(0 - 100, path_ptr, 0) in
st + (rc & 0);
effect(pipe2, fork, dup2, close, execve, exit_group, read, openat, wait4, kill, nanosleep, time, mmap)
/// [GMC oracle] gmo capture det compile diag. Params: (st, src_ptr, out_ptr, timeout_ms). Returns: int (negative/non-zero signals contract error).
fn gmo_capture_det_compile_diag(st:int, src_ptr:int, out_ptr:int, timeout_ms:int) -> int =
let d0 = gmo_resolve_seed_path(st, 140000) in
let d1 = gmo_put_flag_compile(d0, 147600) in
let d2 = gmo_put_flag_diag_json(d1, 147648) in
let av0 = gmc_wr64(d2, 140512, d2 + 140000) in
let av1 = gmc_wr64(av0, 140520, av0 + 147600) in
let av2 = gmc_wr64(av1, 140528, src_ptr) in
let av3 = gmc_wr64(av2, 140536, out_ptr) in
let av4 = gmc_wr64(av3, 140544, av3 + 147648) in
let av5 = gmc_wr64(av4, 140552, 0) in
let ep0 = gmc_wr64(av5, 140608, 0) in
let p_rc = gmc_fx_pipe2(ep0 + 140640, 0) in
p_rc != 0 ? (let s1 = gmc_set(ep0, 15, 0) in let s2 = gmc_set(s1, 23, 0) in gmc_set(s2, 18, 125)) :
let r_fd = gmc_rd32(ep0, 140640) & 4294967295 in
let w_fd = gmc_rd32(ep0, 140644) & 4294967295 in
let pid = gmc_fx_fork() in
pid < 0 ?
(let c1 = sys_close(r_fd) in let c2 = sys_close(w_fd + (c1 & 0)) in
let s1 = gmc_set(ep0 + (c2 & 0), 15, 0) in let s2 = gmc_set(s1, 23, 0) in gmc_set(s2, 18, 126)) :
pid == 0 ?
(let d_1 = gmc_fx_dup2(w_fd, 1) in let d_2 = gmc_fx_dup2(w_fd, 2) in
let c1 = sys_close(r_fd) in let c2 = sys_close(w_fd) in
let ex = gmc_fx_execve(ep0 + 140000, ep0 + 140512, ep0 + 140608 + ((d_1 + d_2 + c1 + c2) & 0)) in
gmc_fx_exit(127 + (ex & 0))) :
(let cw = sys_close(w_fd) in
let ticks = timeout_ms <= 0 ? 500 : (timeout_ms / 10) in
let s0 = gmc_set(ep0 + (cw & 0), 23, 0) in
let s1 = gmc_set(s0, 24, pid) in
let s2 = gmc_set(s1, 25, 0) in
let s3 = gmc_set(s2, 26, ticks < 1 ? 1 : ticks) in
let s4 = iterate(gmc_watch_step, 500, s3, 0) in
let s5 = gmc_set(s4, 16, gmc_get(s4, 23)) in
let s6 = gmc_set(s5, 17, r_fd) in
let clen = iterate(gmc_cap_drain_step, 32, 0, s6) in
let cr = sys_close(r_fd) in
let to = gmc_get(s6 + (cr & 0), 23) in
let ws = gmc_rd32(s6, 140656) in
let code = to == 1 ? 124 : ((ws & 127) == 0 ? ((ws >> 8) & 255) : (128 + (ws & 127))) in
let s7 = gmc_set(s6, 15, clen) in
gmc_set(s7, 18, code));
effect(pipe2, fork, dup2, close, execve, exit_group, read, write, openat, wait4, kill, nanosleep, time, mmap)
/// [GMC oracle] gmo fallback diag mcp. Params: (st, cs, tm2, sym_ptr, aptr, is_law). Returns: int (negative/non-zero signals contract error).
fn gmo_fallback_diag_mcp(st:int, cs:int, tm2:int, sym_ptr:int, aptr:int, is_law:int) -> int =
let s_chk = gmo_put_harness_chk_gs(cs, 152560) in
let s_pfx = gmo_put_pure_eval_pfx(s_chk, 152600) in
let s_sfx = is_law == 1 ? gmo_put_pure_law_sfx(s_pfx, 152640) : gmo_put_pure_eval_sfx(s_pfx, 152640) in
let u1 = gmo_append_cstr(s_sfx, tm2, s_sfx + 152600) in
let u2 = gmo_append_cstr(s_sfx, u1, sym_ptr) in
let u3 = gmo_append_b(s_sfx, u2, 40) in
let u4 = gmo_append_cstr(s_sfx, u3, aptr) in
let u5 = gmo_append_cstr(s_sfx, u4, s_sfx + 152640) in
let wfd = sys_openat(0 - 100, s_sfx + 152560, 577, 420) in
wfd < 0 ? cs :
(let s2 = gmc_set(s_sfx, 32, u5) in
let s3 = gmc_set(s2, 38, wfd) in
let wn = iterate(gmo_write_harness_step, 16, 0, s3) in
let wc = sys_close(wfd + (wn & 0)) in
let cs2 = gmo_capture_det_compile_diag(s3 + (wc & 0), s3 + 152560, s3 + 148200, 5000) in
gmc_get(cs2, 18) != 0 ? cs2 : cs);
effect(pipe2, fork, dup2, close, execve, exit_group, read, write, openat, wait4, kill, nanosleep, time, mmap)
/// [GMC oracle] gmo emit and wipe harness. Params: (st). Returns: int (negative/non-zero signals contract error).
fn gmo_emit_and_wipe_harness(st:int) -> int =
let e = gmc_emit_cap_response(st) in
let w1 = gmo_wipe_file(e, e + 148160) in
let w2 = gmo_wipe_file(w1, w1 + 148200) in
gmo_wipe_file(w2, w2 + 152560);
effect(pipe2, fork, dup2, close, execve, exit_group, read, write, openat, wait4, kill, nanosleep, time, mmap)
/// [GMC oracle] gmo run harness mcp. Params: (st, path_ptr, has_sym, sym_ptr, has_args, args_ptr, has_mock, mock_ptr, is_law). Returns: int (negative/non-zero signals contract error).
fn gmo_run_harness_mcp(st:int, path_ptr:int, has_sym:int, sym_ptr:int, has_args:int, args_ptr:int, has_mock:int, mock_ptr:int, is_law:int) -> int =
let hgs = gmo_put_harness_gs(st, 148160) in
let helf = gmo_put_harness_elf(hgs, 148200) in
let hchk = gmo_put_harness_chk_gs(helf, 152560) in
let s_pfx = gmo_put_eval_pfx(hchk, 148240) in
let s_sfx = is_law == 1 ? gmo_put_law_sfx(s_pfx, 148360) : gmo_put_eval_sfx(s_pfx, 148360) in
let s_za = gmo_put_zero_arg(s_sfx, 148392) in
let rfd = sys_openat(0 - 100, path_ptr, 0, 0) in
rfd < 0 ? gmc_emit_cap_response(gmo_capture_compile_harness(s_za, path_ptr, s_za + 148200, 5000)) :
let s0 = gmc_set(s_za, 32, rfd) in
let s1 = gmc_set(s0, 33, 0) in
let total0 = iterate(gmo_read_file_step, 32, 0, s1) in
let rc0 = sys_close(rfd) in
let tm0 = has_mock == 1 ? gmo_append_b(s1 + (rc0 & 0), total0, 10) : (total0 + (rc0 & 0)) in
let tm1 = has_mock == 1 ? gmo_append_cstr(s1, tm0, mock_ptr) : tm0 in
let tm2 = has_mock == 1 ? gmo_append_b(s1, tm1, 10) : tm1 in
let t1 = has_sym == 1 ? gmo_append_cstr(s1, tm2, s1 + 148240) : tm2 in
let t2 = has_sym == 1 ? gmo_append_cstr(s1, t1, sym_ptr) : t1 in
let t3 = has_sym == 1 ? gmo_append_b(s1, t2, 40) : t2 in
let aptr = has_args == 1 ? args_ptr : (s1 + 148392) in
let t4 = has_sym == 1 ? gmo_append_cstr(s1, t3, aptr) : t3 in
let t5 = has_sym == 1 ? gmo_append_cstr(s1, t4, s1 + 148360) : t4 in
let wfd = sys_openat(0 - 100, s1 + 148160, 577, 420) in
wfd < 0 ? (let s_err = gmc_set(s1, 15, 0) in let s_e2 = gmc_set(s_err, 23, 0) in gmc_emit_cap_response(gmc_set(s_e2, 18, 125))) :
let s2 = gmc_set(s1, 32, t5) in
let s3 = gmc_set(s2, 38, wfd) in
let wn = iterate(gmo_write_harness_step, 16, 0, s3) in
let wc = sys_close(wfd + (wn & 0)) in
let cs = gmo_capture_compile_harness(s3 + (wc & 0), s3 + 148160, s3 + 148200, 5000) in
gmc_get(cs, 18) != 0 ?
gmo_emit_and_wipe_harness(has_sym == 1 ? gmo_fallback_diag_mcp(cs, cs, tm2, sym_ptr, aptr, is_law) : cs) :
gmo_emit_and_wipe_harness(gmo_capture_bin(cs, cs + 148200, 2000));

effect(pipe2, fork, dup2, close, execve, exit_group, read, openat, wait4, kill, nanosleep, time, mmap)
/// [GMC oracle] gmo capture v2. Params: (st, f1, a1, a2, f2, timeout_ms). Returns: int (negative/non-zero signals contract error).
fn gmo_capture_v2(st:int, f1:int, a1:int, a2:int, f2:int, timeout_ms:int) -> int =
let d = gmo_resolve_seed_path(st, 140000) in
let av0 = gmc_wr64(d, 140512, st + 140000) in
let av1 = gmc_wr64(av0, 140520, f1) in
let av2 = gmc_wr64(av1, 140528, a1) in
let av3 = gmc_wr64(av2, 140536, a2) in
let av4 = gmc_wr64(av3, 140544, f2) in
let av5 = gmc_wr64(av4, 140552, 0) in
let ep0 = gmc_wr64(av5, 140608, 0) in
let p_rc = gmc_fx_pipe2(ep0 + 140640, 0) in
p_rc != 0 ? (let s1 = gmc_set(ep0, 15, 0) in let s2 = gmc_set(s1, 23, 0) in gmc_set(s2, 18, 125)) :
let r_fd = gmc_rd32(ep0, 140640) & 4294967295 in
let w_fd = gmc_rd32(ep0, 140644) & 4294967295 in
let pid = gmc_fx_fork() in
pid < 0 ?
(let c1 = sys_close(r_fd) in let c2 = sys_close(w_fd + (c1 & 0)) in
let s1 = gmc_set(ep0 + (c2 & 0), 15, 0) in let s2 = gmc_set(s1, 23, 0) in gmc_set(s2, 18, 126)) :
pid == 0 ?
(let d1 = gmc_fx_dup2(w_fd, 1) in let d2 = gmc_fx_dup2(w_fd, 2) in
let c1 = sys_close(r_fd) in let c2 = sys_close(w_fd) in
let ex = gmc_fx_execve(ep0 + 140000, ep0 + 140512, ep0 + 140608 + ((d1 + d2 + c1 + c2) & 0)) in
gmc_fx_exit(127 + (ex & 0))) :
(let cw = sys_close(w_fd) in
let ticks = timeout_ms <= 0 ? 500 : (timeout_ms / 10) in
let s0 = gmc_set(ep0 + (cw & 0), 23, 0) in
let s1 = gmc_set(s0, 24, pid) in
let s2 = gmc_set(s1, 25, 0) in
let s3 = gmc_set(s2, 26, ticks < 1 ? 1 : ticks) in
let s4 = iterate(gmc_watch_step, 500, s3, 0) in
let s5 = gmc_set(s4, 16, gmc_get(s4, 23)) in
let s6 = gmc_set(s5, 17, r_fd) in
let clen = iterate(gmc_cap_drain_step, 32, 0, s6) in
let cr = sys_close(r_fd) in
let to = gmc_get(s6 + (cr & 0), 23) in
let ws = gmc_rd32(s6, 140656) in
let code = to == 1 ? 124 : ((ws & 127) == 0 ? ((ws >> 8) & 255) : (128 + (ws & 127))) in
let s7 = gmc_set(s6, 15, clen) in
gmc_set(s7, 18, code));
effect(pipe2, fork, dup2, close, execve, exit_group, read, openat, wait4, kill, nanosleep, time, mmap)
/// [GMC oracle] gmo run check json. Params: (st, path_ptr). Returns: int (negative/non-zero signals contract error).
fn gmo_run_check_json(st:int, path_ptr:int) -> int =
let s0 = gmo_put_flag_compile(st, 147600) in
let s1 = gmo_put_tmp_chk_elf(s0, 147616) in
let s2 = gmo_put_flag_diag_json(s1, 147648) in
gmo_capture_v2(s2, s2 + 147600, path_ptr, s2 + 147616, s2 + 147648, 5000);
effect(pipe2, fork, dup2, close, execve, exit_group, read, openat, wait4, kill, nanosleep, time, mmap)
/// [GMC oracle] gmo run normalize json. Params: (st, path_ptr). Returns: int (negative/non-zero signals contract error).
fn gmo_run_normalize_json(st:int, path_ptr:int) -> int =
let s0 = gmo_put_flag_normalize(st, 147600) in
let s1 = gmo_put_flag_json(s0, 147616) in
gmo_capture_v2(s1, s1 + 147600, path_ptr, s1 + 147616, 0, 5000);
/// [GMC oracle] gmo is law line. Params: (st, off, llen). Returns: int (negative/non-zero signals contract error).
fn gmo_is_law_line(st:int, off:int, llen:int) -> int =
(llen >= 4 && gmo_sb(st, off) == 108 && gmo_sb(st, off+1) == 97 && gmo_sb(st, off+2) == 119 && gmo_sb(st, off+3) == 32) ? 1 : 0;
/// [GMC oracle] gmo is eff line. Params: (st, off, llen). Returns: int (negative/non-zero signals contract error).
fn gmo_is_eff_line(st:int, off:int, llen:int) -> int =
(llen >= 7 && gmo_sb(st, off) == 101 && gmo_sb(st, off+1) == 102 && gmo_sb(st, off+2) == 102 && gmo_sb(st, off+3) == 101 && gmo_sb(st, off+4) == 99 && gmo_sb(st, off+5) == 116 && gmo_sb(st, off+6) == 40) ? 1 : 0;
/// [GMC oracle] gmo law scan step. Params: (acc, i, st). Returns: int (negative/non-zero signals contract error).
fn gmo_law_scan_step(acc:int, i:int, st:int) -> int =
let pos = gmc_get(st, 33) in
let total = gmc_get(st, 32) in
pos >= total ? acc :
let rem = total - pos in
let cap = rem > 512 ? 512 : rem in
let nl = iterate(gmo_find_nl_step, cap, 0 - 1, st) in
let endp = nl < 0 ? (pos + cap) : nl in
let llen = endp - pos in
let s1 = gmo_is_law_line(st, pos, llen) == 1 ? gmc_set(st, 36, gmc_get(st, 36) + 1) : st in
let s2 = gmo_is_eff_line(s1, pos, llen) == 1 ? gmc_set(s1, 37, gmc_get(s1, 37) + 1) : s1 in
let nextp = (endp < total && gmo_sb(s2, endp) == 10) ? (endp + 1) : endp in
let s3 = gmc_set(s2, 33, nextp) in
acc + 1 + (s3 & 0);
effect(pipe2, fork, dup2, close, execve, exit_group, read, openat, wait4, kill, nanosleep, time, mmap)
/// [GMC oracle] gmo handle verify laws core. Params: (st, path_ptr). Returns: int (negative/non-zero signals contract error).
fn gmo_handle_verify_laws_core(st:int, path_ptr:int) -> int =
let fd = sys_openat(0 - 100, path_ptr, 0, 0) in
fd < 0 ? (let s1 = gmo_run_check_json(st, path_ptr) in gmc_set(s1, 28, 1)) :
let s0 = gmc_set(st, 32, fd) in
let s1 = gmc_set(s0, 33, 0) in
let total = iterate(gmo_read_file_step, 32, 0, s1) in
let cl = sys_close(fd) in
let s2 = gmc_set(s1 + (cl & 0), 32, total) in
let s3 = gmc_set(s2, 33, 0) in
let s4 = gmc_set(s3, 36, 0) in
let s5 = gmc_set(s4, 37, 0) in
let n = iterate(gmo_law_scan_step, 2048, 0, s5) in
let laws = gmc_get(s5 + (n & 0), 36) in
let effs = gmc_get(s5, 37) in
let s6 = gmo_run_check_json(s5, path_ptr) in
let s7 = gmc_set(s6, 36, laws) in
let s8 = gmc_set(s7, 37, effs) in
gmc_set(s8, 28, gmc_get(s8, 18));
/// [GMC oracle] gmo emit cap esc byte. Params: (st, b). Returns: int (negative/non-zero signals contract error).
fn gmo_emit_cap_esc_byte(st:int, b:int) -> int =
b == 34 ? gmo_o2(st, 92, 34) :
b == 92 ? gmo_o2(st, 92, 92) :
b == 10 ? gmo_o2(st, 92, 110) :
b == 13 ? st :
b == 9 ? gmo_o2(st, 92, 116) :
(b < 32 ? gmo_oc(st, 32) : gmo_oc(st, b));
/// [GMC oracle] gmo emit cap esc step. Params: (st, i, cap_len). Returns: int (negative/non-zero signals contract error).
fn gmo_emit_cap_esc_step(st:int, i:int, cap_len:int) -> int =
i >= cap_len ? st : gmo_emit_cap_esc_byte(st, gmc_ub(st, 141024 + i));
/// [GMC oracle] gmo emit laws json. Params: (st, is_mcp). Returns: int (negative/non-zero signals contract error).
fn gmo_emit_laws_json(st:int, is_mcp:int) -> int =
let s0 = is_mcp == 1 ? gmo_emit_ok_pfx(st) : st in
let s1 = gmc_set(s0, 34, is_mcp) in
let s2 = gmo_o4(s1, 123, 34, 111, 107) in
let s3 = gmo_o2(s2, 34, 58) in
let rc = gmc_get(s3, 18) in
let s4 = rc == 0 ? gmo_o4(s3, 116, 114, 117, 101) : (let x = gmo_o4(s3, 102, 97, 108, 115) in gmo_oc(x, 101)) in
let s5 = gmo_o4(s4, 44, 34, 108, 97) in
let s6 = gmo_o4(s5, 119, 115, 34, 58) in
let s7 = gmc_emit_u(s6, gmc_get(s6, 36)) in
let s8 = gmo_o4(s7, 44, 34, 101, 102) in
let s9 = gmo_o4(s8, 102, 101, 99, 116) in
let s10 = gmo_o3(s9, 115, 34, 58) in
let s11 = gmc_emit_u(s10, gmc_get(s10, 37)) in
let s12 = gmo_o4(s11, 44, 34, 114, 99) in
let s13 = gmo_o2(s12, 34, 58) in
let s14 = gmc_emit_u(s13, rc) in
let s15 = gmo_o4(s14, 44, 34, 100, 105) in
let s16 = gmo_o4(s15, 97, 103, 34, 58) in
let s17 = gmo_oc(s16, 34) in
let clen = gmc_get(s17, 15) in
let s18 = iterate(gmo_emit_cap_esc_step, clen > 4096 ? 4096 : clen, s17, clen) in
let s19 = gmo_o2(s18, 34, 125) in
let s20 = gmc_set(s19, 34, 0) in
is_mcp == 1 ? gmo_emit_ok_sfx(s20) : gmc_oc(s20, 10);
effect(pipe2, fork, dup2, close, execve, exit_group, read, write, openat, wait4, kill, nanosleep, time, mmap)
/// [GMC oracle] gmo handle verify laws mcp. Params: (st, path_ptr, has_sym, sym_ptr, has_args, args_ptr, has_mock, mock_ptr). Returns: int (negative/non-zero signals contract error).
fn gmo_handle_verify_laws_mcp(st:int, path_ptr:int, has_sym:int, sym_ptr:int, has_args:int, args_ptr:int, has_mock:int, mock_ptr:int) -> int =
gmo_run_harness_mcp(st, path_ptr, has_sym, sym_ptr, has_args, args_ptr, has_mock, mock_ptr, 1);
effect(pipe2, fork, dup2, close, execve, exit_group, read, openat, wait4, kill, nanosleep, time, mmap)
/// [GMC oracle] gmo handle verify laws cli. Params: (st, path_ptr). Returns: int (negative/non-zero signals contract error).
fn gmo_handle_verify_laws_cli(st:int, path_ptr:int) -> int =
gmo_emit_laws_json(gmo_handle_verify_laws_core(st, path_ptr), 0);
effect(pipe2, fork, dup2, close, execve, exit_group, read, openat, wait4, kill, nanosleep, time, mmap)
/// [GMC oracle] gmo handle normalize mcp. Params: (st, path_ptr). Returns: int (negative/non-zero signals contract error).
fn gmo_handle_normalize_mcp(st:int, path_ptr:int) -> int =
gmc_emit_cap_response(gmo_run_normalize_json(st, path_ptr));
effect(pipe2, fork, dup2, close, execve, exit_group, read, write, openat, wait4, kill, nanosleep, time, mmap)
/// [GMC oracle] gmo handle eval mcp. Params: (st, path_ptr, has_sym, sym_ptr, has_args, args_ptr, has_mock, mock_ptr). Returns: int (negative/non-zero signals contract error).
fn gmo_handle_eval_mcp(st:int, path_ptr:int, has_sym:int, sym_ptr:int, has_args:int, args_ptr:int, has_mock:int, mock_ptr:int) -> int =
gmo_run_harness_mcp(st, path_ptr, has_sym, sym_ptr, has_args, args_ptr, has_mock, mock_ptr, 0);
effect(pipe2, fork, dup2, close, execve, exit_group, read, openat, wait4, kill, nanosleep, time, mmap)
/// [GMC oracle] gmo handle check auto mcp. Params: (st, path_ptr). Returns: int (negative/non-zero signals contract error).
fn gmo_handle_check_auto_mcp(st:int, path_ptr:int) -> int =
gmo_is_gs_ext(path_ptr) == 1 ? gmc_emit_cap_response(gmo_run_check_json(st, path_ptr)) :
(let s0 = gmc_put_flag_check(st, 140128) in gmc_emit_cap_response(gmc_capture_driver3(s0, s0 + 140128, path_ptr, 0, 5000)));

/// [GMC oracle] gmo agg step. Params: (acc, i, codes_buf). Returns: int (negative/non-zero signals contract error).
fn gmo_agg_step(acc:int, i:int, codes_buf:int) -> int =
let c = gmc_ub(codes_buf, i) in
let passed = (acc >> 16) & 65535 in
let failed = (acc >> 32) & 65535 in
let total = acc & 65535 in
c == 0 ? ((failed << 32) | ((passed + 1) << 16) | (total + 1)) :
         (((failed + 1) << 32) | (passed << 16) | (total + 1));
/// [GMC oracle] gmo batch impact aggregate. Params: (codes_buf, count). Returns: int (negative/non-zero signals contract error).
fn gmo_batch_impact_aggregate(codes_buf:int, count:int) -> int =
(count < 0 || count > 256) ? (0 - 1) :
iterate(gmo_agg_step, count, 0, codes_buf);
/// [GMC oracle] gmo copy bytes step. Params: (st, i, spec). Returns: int (negative/non-zero signals contract error).
fn gmo_copy_bytes_step(st:int, i:int, spec:int) -> int =
let dst = spec >> 32 in
let src = spec & 4294967295 in
gmc_wr_b(st, dst + i, gmc_ub(st, src + i));
/// [GMC oracle] gmo copy cstr step. Params: (st, i, spec). Returns: int (negative/non-zero signals contract error).
fn gmo_copy_cstr_step(st:int, i:int, spec:int) -> int =
let dst = spec >> 32 in
let src = spec & 4294967295 in
let b = gmc_ub(st, src + i) in
b == 0 ? st : gmc_wr_b(st, dst + i, b);
/// [GMC oracle] gmo imp find nl step. Params: (acc, i, st). Returns: int (negative/non-zero signals contract error).
fn gmo_imp_find_nl_step(acc:int, i:int, st:int) -> int =
acc >= 0 ? acc :
let p = gmc_get(st, 45) + i in
gmc_ub(st, 163840 + p) == 10 ? p : acc;
/// [GMC oracle] gmo imp is summary. Params: (st, pos, llen). Returns: int (negative/non-zero signals contract error).
fn gmo_imp_is_summary(st:int, pos:int, llen:int) -> int =
(llen >= 9 &&
 gmc_ub(st, 163840 + pos + 0) == 71 &&
 gmc_ub(st, 163840 + pos + 1) == 83 &&
 gmc_ub(st, 163840 + pos + 2) == 95 &&
 gmc_ub(st, 163840 + pos + 3) == 73 &&
 gmc_ub(st, 163840 + pos + 4) == 77 &&
 gmc_ub(st, 163840 + pos + 5) == 80 &&
 gmc_ub(st, 163840 + pos + 6) == 95 &&
 gmc_ub(st, 163840 + pos + 7) == 79 &&
 gmc_ub(st, 163840 + pos + 8) == 75) ? 1 : 0;
/// [GMC oracle] gmo imp tok step. Params: (acc, i, st). Returns: int (negative/non-zero signals contract error).
fn gmo_imp_tok_step(acc:int, i:int, st:int) -> int =
let stop = acc >> 32 in
stop == 1 ? acc :
let pos = gmc_get(st, 45) in
let b = gmc_ub(st, 163840 + pos + i) in
(b == 0 || b == 32 || b == 9 || b == 10 || b == 13) ? ((1 << 32) | (acc & 65535)) :
let w = gmc_wr_b(st, 168320 + i, b) in
((0 << 32) | (i + 1)) + (w & 0);
/// [GMC oracle] gmo imp eq step. Params: (acc, i, st). Returns: int (negative/non-zero signals contract error).
fn gmo_imp_eq_step(acc:int, i:int, st:int) -> int =
acc == 0 ? 0 : (gmc_ub(st, 168320 + i) == gmc_ub(st, 168640 + i) ? 1 : 0);
/// [GMC oracle] gmo imp paths eq. Params: (st, dlen, tlen). Returns: int (negative/non-zero signals contract error).
fn gmo_imp_paths_eq(st:int, dlen:int, tlen:int) -> int =
dlen != tlen ? 0 : iterate(gmo_imp_eq_step, dlen, 1, st);
effect(openat, read, write, close)
/// [GMC oracle] gmo imp copy fd step. Params: (st, i, fd_in). Returns: int (negative/non-zero signals contract error).
fn gmo_imp_copy_fd_step(st:int, i:int, fd_in:int) -> int =
let fd_out = gmc_get(st, 49) in
let n = sys_read(fd_in, st + 172032, 4096) in
n <= 0 ? st :
let w = sys_write(fd_out, st + 172032, n) in
st + (w & 0);
effect(openat, read, write, close)
/// [GMC oracle] gmo imp append file. Params: (st, fd_out, path_ptr). Returns: int (negative/non-zero signals contract error).
fn gmo_imp_append_file(st:int, fd_out:int, path_ptr:int) -> int =
let fd_in = sys_openat(0 - 100, path_ptr, 0, 0) in
fd_in < 0 ? (0 - 1) :
let s0 = gmc_set(st, 49, fd_out) in
let s1 = iterate(gmo_imp_copy_fd_step, 32, s0, fd_in) in
let cl = sys_close(fd_in) in
0 + ((s1 + cl) & 0);
effect(openat, read, write, close, unlinkat)
/// [GMC oracle] gmo imp build pair. Params: (st, tgt_ptr, dep_ptr, out_ptr). Returns: int (negative/non-zero signals contract error).
fn gmo_imp_build_pair(st:int, tgt_ptr:int, dep_ptr:int, out_ptr:int) -> int =
let fd = sys_openat(0 - 100, out_ptr, 577, 420) in
fd < 0 ? (0 - 1) :
let r1 = gmo_imp_append_file(st, fd, tgt_ptr) in
let nl = gmc_wr_b(st, 172032, 10) in
let wn = sys_write(fd, nl + 172032, 1) in
let r2 = gmo_imp_append_file(nl, fd, dep_ptr) in
let cl = sys_close(fd) in
(r1 < 0 || r2 < 0) ? (let u = gmo_wipe_file(nl, out_ptr) in (0 - 1) + ((wn + cl + u) & 0)) : (0 + ((wn + cl) & 0));
effect(pipe2, fork, dup2, close, execve, exit_group, read, write, openat, wait4, kill, nanosleep, time, mmap, unlinkat)
/// [GMC oracle] gmo imp check one. Params: (st, dlen). Returns: int (negative/non-zero signals contract error).
fn gmo_imp_check_one(st:int, dlen:int) -> int =
let tlen = gmc_get(st, 47) in
let is_self = gmo_imp_paths_eq(st, dlen, tlen) in
is_self == 1 ? (let cs = gmo_run_check_json(st, st + 168320) in gmc_get(cs, 18) == 0 ? 0 : 1) :
let s_chk = gmo_put_harness_chk_gs(st, 152560) in
let pr = gmo_imp_build_pair(s_chk, s_chk + 168640, s_chk + 168320, s_chk + 152560) in
pr < 0 ? 1 :
let cs = gmo_run_check_json(s_chk, s_chk + 152560) in
let rc = gmc_get(cs, 18) in
let w = gmo_wipe_file(cs, cs + 152560) in
(rc == 0 ? 0 : 1) + (w & 0);
effect(pipe2, fork, dup2, close, execve, exit_group, read, write, openat, wait4, kill, nanosleep, time, mmap, unlinkat)
/// [GMC oracle] gmo imp batch step. Params: (st, i, dummy). Returns: int (negative/non-zero signals contract error).
fn gmo_imp_batch_step(st:int, i:int, dummy:int) -> int =
let pos = gmc_get(st, 45) in
let total = gmc_get(st, 44) in
pos >= total ? st :
let rem = total - pos in
let cap = rem > 512 ? 512 : rem in
let nl = iterate(gmo_imp_find_nl_step, cap, 0 - 1, st) in
let endp = nl < 0 ? (pos + cap) : nl in
let llen = endp - pos in
let nextp = (endp < total && gmc_ub(st, 163840 + endp) == 10) ? (endp + 1) : endp in
let skip = (llen == 0 || gmo_imp_is_summary(st, pos, llen) == 1) ? 1 : 0 in
skip == 1 ? gmc_set(st, 45, nextp) :
let cnt = gmc_get(st, 46) in
cnt >= 64 ? gmc_set(st, 45, nextp) :
let tcap = llen > 255 ? 255 : llen in
let tok = iterate(gmo_imp_tok_step, tcap, 0, st) in
let dlen = tok & 65535 in
let s0 = gmc_wr_b(st, 168320 + dlen, 0) in
dlen == 0 ? gmc_set(s0, 45, nextp) :
let code = gmo_imp_check_one(s0, dlen) in
let s1 = gmc_wr_b(s0, 168000 + cnt, code) in
let s2 = gmc_set(s1, 46, cnt + 1) in
gmc_set(s2, 45, nextp);
/// [GMC oracle] gmo imp emit u cap. Params: (st, pos, v). Returns: int (negative/non-zero signals contract error).
fn gmo_imp_emit_u_cap(st:int, pos:int, v:int) -> int =
v == 0 ? (let s1 = gmc_wr_b(st, 141024 + pos, 48) in pos + 1 + (s1 & 0)) :
v >= 100 ? (let d0 = v / 100 in let r0 = v - d0 * 100 in let d1 = r0 / 10 in let d2 = r0 - d1 * 10 in let s1 = gmc_wr_b(st, 141024 + pos, 48 + d0) in let s2 = gmc_wr_b(s1, 141024 + pos + 1, 48 + d1) in let s3 = gmc_wr_b(s2, 141024 + pos + 2, 48 + d2) in pos + 3 + (s3 & 0)) :
v >= 10 ? (let d0 = v / 10 in let d1 = v - d0 * 10 in let s1 = gmc_wr_b(st, 141024 + pos, 48 + d0) in let s2 = gmc_wr_b(s1, 141024 + pos + 1, 48 + d1) in pos + 2 + (s2 & 0)) :
(let s1 = gmc_wr_b(st, 141024 + pos, 48 + v) in pos + 1 + (s1 & 0));
/// [GMC oracle] gmo imp append summary. Params: (st, base, tot, pass, fail). Returns: int (negative/non-zero signals contract error).
fn gmo_imp_append_summary(st:int, base:int, tot:int, pass:int, fail:int) -> int =
let p = 141024 + base in
let s0 = gmc_wr_b(st, p+0, 71) in
let s1 = gmc_wr_b(s0, p+1, 83) in
let s2 = gmc_wr_b(s1, p+2, 95) in
let s3 = gmc_wr_b(s2, p+3, 66) in
let s4 = gmc_wr_b(s3, p+4, 65) in
let s5 = gmc_wr_b(s4, p+5, 84) in
let s6 = gmc_wr_b(s5, p+6, 67) in
let s7 = gmc_wr_b(s6, p+7, 72) in
let s8 = gmc_wr_b(s7, p+8, 95) in
let s9 = gmc_wr_b(s8, p+9, 73) in
let s10 = gmc_wr_b(s9, p+10, 77) in
let s11 = gmc_wr_b(s10, p+11, 80) in
let s12 = gmc_wr_b(s11, p+12, 32) in
let s13 = gmc_wr_b(s12, p+13, 116) in
let s14 = gmc_wr_b(s13, p+14, 111) in
let s15 = gmc_wr_b(s14, p+15, 116) in
let s16 = gmc_wr_b(s15, p+16, 61) in
let k1 = gmo_imp_emit_u_cap(s16, base + 17, tot) in
let q1 = 141024 + k1 in
let t0 = gmc_wr_b(s16, q1+0, 32) in
let t1 = gmc_wr_b(t0, q1+1, 112) in
let t2 = gmc_wr_b(t1, q1+2, 97) in
let t3 = gmc_wr_b(t2, q1+3, 115) in
let t4 = gmc_wr_b(t3, q1+4, 115) in
let t5 = gmc_wr_b(t4, q1+5, 61) in
let k2 = gmo_imp_emit_u_cap(t5, k1 + 6, pass) in
let q2 = 141024 + k2 in
let u0 = gmc_wr_b(t5, q2+0, 32) in
let u1 = gmc_wr_b(u0, q2+1, 102) in
let u2 = gmc_wr_b(u1, q2+2, 97) in
let u3 = gmc_wr_b(u2, q2+3, 105) in
let u4 = gmc_wr_b(u3, q2+4, 108) in
let u5 = gmc_wr_b(u4, q2+5, 61) in
let k3 = gmo_imp_emit_u_cap(u5, k2 + 6, fail) in
let q3 = 141024 + k3 in
let f0 = gmc_wr_b(u5, q3, 10) in
(k3 + 1) + (f0 & 0);
/// [GMC oracle] gmo gsd copy code step. Params: (st, i, spec). Returns: int (negative/non-zero signals contract error).
fn gmo_gsd_copy_code_step(st:int, i:int, spec:int) -> int =
let dst = spec >> 32 in
let src = spec & 4294967295 in
gmc_wr_b(st, dst + i, gmc_ub(st, src + i));
effect(read, write, close, mmap, time, proc)
/// [GMC oracle] gmo gsd batch impact transport. Params: (st, sock_fd, codes_buf, count). Returns: int (negative/non-zero signals contract error).
fn gmo_gsd_batch_impact_transport(st:int, sock_fd:int, codes_buf:int, count:int) -> int =
(count < 0 || count > 256) ? (0 - 1) :
sock_fd < 0 ? gmo_batch_impact_aggregate(codes_buf, count) :
let tx = 169216 in
let rx = 169600 in
let s0 = gmc_wr_b(st, tx + 0, 71) in
let s1 = gmc_wr_b(s0, tx + 1, 83) in
let s2 = gmc_wr_b(s1, tx + 2, 68) in
let s3 = gmc_wr_b(s2, tx + 3, 49) in
let s4 = gmc_wr_b(s3, tx + 4, 4) in
let s5 = gmc_wr_b(s4, tx + 5, 0) in
let s6 = gmc_wr_b(s5, tx + 6, (count >> 8) & 255) in
let s7 = gmc_wr_b(s6, tx + 7, count & 255) in
let s8 = iterate(gmo_gsd_copy_code_step, count, s7, ((tx + 8) << 32) | (codes_buf - st)) in
let flen = 8 + count in
let wr = sys_write(sock_fd, s8 + tx, flen) in
wr != flen ? (let cl = sys_close(sock_fd) in let z = gmc_set(s8, 50, 0) in gmo_batch_impact_aggregate(codes_buf + ((cl + z) & 0), count)) :
let rr = sys_read(sock_fd, s8 + rx, 24) in
rr != 24 ? (let cl = sys_close(sock_fd) in let z = gmc_set(s8, 50, 0) in gmo_batch_impact_aggregate(codes_buf + ((cl + z) & 0), count)) :
let mag_ok = (gmc_ub(s8, rx + 0) == 71 && gmc_ub(s8, rx + 1) == 83 &&
              gmc_ub(s8, rx + 2) == 68 && gmc_ub(s8, rx + 3) == 49) ? 1 : 0 in
let op_ok = gmc_ub(s8, rx + 4) == 4 ? 1 : 0 in
let st_be = (gmc_ub(s8, rx + 8) << 24) | (gmc_ub(s8, rx + 9) << 16) |
            (gmc_ub(s8, rx + 10) << 8) | gmc_ub(s8, rx + 11) in
(mag_ok == 0 || op_ok == 0 || st_be != 0) ? (0 - 1) :
let a0 = gmc_ub(s8, rx + 16) | (gmc_ub(s8, rx + 17) << 8) |
         (gmc_ub(s8, rx + 18) << 16) | (gmc_ub(s8, rx + 19) << 24) in
let a1 = gmc_ub(s8, rx + 20) | (gmc_ub(s8, rx + 21) << 8) |
         (gmc_ub(s8, rx + 22) << 16) | (gmc_ub(s8, rx + 23) << 24) in
a0 | (a1 << 32);
effect(pipe2, fork, dup2, close, execve, exit_group, read, write, openat, wait4, kill, nanosleep, time, mmap, unlinkat)
/// [GMC oracle] gmo handle impact batch mcp. Params: (st, has_store). Returns: int (negative/non-zero signals contract error).
fn gmo_handle_impact_batch_mcp(st:int, has_store:int) -> int =
let s0 = gmc_capture_impact(st, has_store, 5000) in
gmc_get(s0, 18) != 0 ? gmc_emit_cap_response(s0) :
let clen0 = gmc_get(s0, 15) in
let clen = clen0 > 4096 ? 4096 : clen0 in
let s1 = iterate(gmo_copy_bytes_step, clen, s0, (163840 << 32) | 141024) in
let tlen0 = gmc_clen(s1 + 145120) in
let tlen = tlen0 > 255 ? 255 : tlen0 in
let s2 = iterate(gmo_copy_cstr_step, tlen, s1, (168640 << 32) | 145120) in
let s3 = gmc_wr_b(s2, 168640 + tlen, 0) in
let s4 = gmc_set(s3, 44, clen) in
let s5 = gmc_set(s4, 45, 0) in
let s6 = gmc_set(s5, 46, 0) in
let s7 = gmc_set(s6, 47, tlen) in
let s8 = iterate(gmo_imp_batch_step, 64, s7, 0) in
let cnt = gmc_get(s8, 46) in
let sfd_enc = gmc_get(s8, 50) in
let sfd = sfd_enc > 0 ? (sfd_enc - 1) : (0 - 1) in
let agg = gmo_gsd_batch_impact_transport(s8, sfd, s8 + 168000, cnt) in
let tot = agg < 0 ? 0 : (agg & 65535) in
let pass = agg < 0 ? 0 : ((agg >> 16) & 65535) in
let fail = agg < 0 ? 1 : ((agg >> 32) & 65535) in
let s_elf = gmo_put_tmp_chk_elf(s8, 147616) in
let s_w = gmo_wipe_file(s_elf, s_elf + 147616) in
let s9 = iterate(gmo_copy_bytes_step, clen, s_w, (141024 << 32) | 163840) in
let nlen = gmo_imp_append_summary(s9, clen, tot, pass, fail) in
let s10 = gmc_set(s9, 15, nlen) in
let s11 = gmc_set(s10, 18, fail == 0 ? 0 : 1) in
let s12 = gmc_set(s11, 23, 0) in
gmc_emit_cap_response(s12);
// === end std/gmc-oracle-parts/gmc_oracle_p02.gs ===

