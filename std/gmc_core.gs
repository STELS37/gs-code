// std/gmc_core.gs — Multicall core: arena, cmd parser, JSON-RPC 2.0 emitters & scanners.
import "std/binary.gs"
/// [gmc core] gmc ub. Params: (p, off). Returns: int (negative/non-zero signals contract error).
fn gmc_ub(p:int, off:int) -> int = buf_byte(p, off) & 255;
/// [gmc core] gmc wr b. Params: (p, off, v). Returns: int (negative/non-zero signals contract error).
fn gmc_wr_b(p:int, off:int, v:int) -> int =
let rc = buf_set_byte(p, off, v & 255) in (rc >= 0) ? p : p;
/// [gmc core] gmc rd32. Params: (p, off). Returns: int (negative/non-zero signals contract error).
fn gmc_rd32(p:int, off:int) -> int =
std_bin_pack_u32_le(gmc_ub(p, off), gmc_ub(p, off + 1), gmc_ub(p, off + 2), gmc_ub(p, off + 3));
/// [gmc core] gmc rd64. Params: (p, off). Returns: int (negative/non-zero signals contract error).
fn gmc_rd64(p:int, off:int) -> int =
(gmc_rd32(p, off) & 4294967295) | ((gmc_rd32(p, off + 4) & 4294967295) << 32);
/// [gmc core] gmc wr32. Params: (p, off, v). Returns: int (negative/non-zero signals contract error).
fn gmc_wr32(p:int, off:int, v:int) -> int =
let p1 = gmc_wr_b(p, off, v) in
let p2 = gmc_wr_b(p1, off + 1, v >> 8) in
let p3 = gmc_wr_b(p2, off + 2, v >> 16) in
gmc_wr_b(p3, off + 3, v >> 24);
/// [gmc core] gmc wr64. Params: (p, off, v). Returns: int (negative/non-zero signals contract error).
fn gmc_wr64(p:int, off:int, v:int) -> int =
let p1 = gmc_wr32(p, off, v & 4294967295) in
gmc_wr32(p1, off + 4, (v >> 32) & 4294967295);
/// [gmc core] gmc get. Params: (st, slot). Returns: int (negative/non-zero signals contract error).
fn gmc_get(st:int, slot:int) -> int = gmc_rd64(st, slot * 8);
/// [gmc core] gmc set. Params: (st, slot, v). Returns: int (negative/non-zero signals contract error).
fn gmc_set(st:int, slot:int, v:int) -> int = gmc_wr64(st, slot * 8, v);
/// [gmc core] gmc oc. Params: (st, ch). Returns: int (negative/non-zero signals contract error).
fn gmc_oc(st:int, ch:int) -> int =
let p = gmc_get(st, 0) in
p >= 65500 ? st :
let s1 = gmc_wr_b(st, 69632 + p, ch) in
gmc_set(s1, 0, p + 1);
/// [gmc core] gmc o2. Params: (st, a, b). Returns: int (negative/non-zero signals contract error).
fn gmc_o2(st:int, a:int, b:int) -> int = gmc_oc(gmc_oc(st, a), b);
/// [gmc core] gmc o3. Params: (st, a, b, c). Returns: int (negative/non-zero signals contract error).
fn gmc_o3(st:int, a:int, b:int, c:int) -> int = gmc_oc(gmc_o2(st, a, b), c);
/// [gmc core] gmc o4. Params: (st, a, b, c, d). Returns: int (negative/non-zero signals contract error).
fn gmc_o4(st:int, a:int, b:int, c:int, d:int) -> int = gmc_o2(gmc_o2(st, a, b), c, d);
/// [gmc core] gmc copy step. Params: (acc, i, st). Returns: int (negative/non-zero signals contract error).
fn gmc_copy_step(acc:int, i:int, st:int) -> int =
let src = gmc_get(st, 11) in
let c = gmc_ub(st, 4096 + src + i) in
let s1 = gmc_oc(st, c) in
acc + 1 + (s1 & 0);
/// [gmc core] gmc copy in. Params: (st, off, len). Returns: int (negative/non-zero signals contract error).
fn gmc_copy_in(st:int, off:int, len:int) -> int =
len <= 0 ? st :
let s0 = gmc_set(st, 11, off) in
let n = iterate(gmc_copy_step, len, 0, s0) in
s0 + (n & 0);
/// [gmc core] gmc emit cstr step. Params: (acc, i, st). Returns: int (negative/non-zero signals contract error).
fn gmc_emit_cstr_step(acc:int, i:int, st:int) -> int =
acc < 0 ? acc :
let ptr = gmc_get(st, 11) in
let c = gmc_ub(ptr, i) in
c == 0 ? (0 - 1) :
let s1 = gmc_oc(st, c) in
acc + 1 + (s1 & 0);
/// [gmc core] gmc emit cstr. Params: (st, ptr). Returns: int (negative/non-zero signals contract error).
fn gmc_emit_cstr(st:int, ptr:int) -> int =
let s0 = gmc_set(st, 11, ptr) in
let n = iterate(gmc_emit_cstr_step, 128, 0, s0) in
s0 + (n & 0);
/// [gmc core] gmc emit u. Params: (st, v). Returns: int (negative/non-zero signals contract error).
fn gmc_emit_u(st:int, v:int) -> int =
v >= 100 ? gmc_o3(st, 48 + (v / 100), 48 + ((v / 10) % 10), 48 + (v % 10)) :
v >= 10 ? gmc_o2(st, 48 + (v / 10), 48 + (v % 10)) :
gmc_oc(st, 48 + v);
/// [gmc core] gmc clen step. Params: (acc, i, ptr). Returns: int (negative/non-zero signals contract error).
fn gmc_clen_step(acc:int, i:int, ptr:int) -> int =
acc != i ? acc :
gmc_ub(ptr, i) == 0 ? acc : acc + 1;
/// [gmc core] gmc clen. Params: (ptr). Returns: int (negative/non-zero signals contract error).
fn gmc_clen(ptr:int) -> int = iterate(gmc_clen_step, 64, 0, ptr);
/// [gmc core] gmc eq3. Params: (p, a, b, c). Returns: int (negative/non-zero signals contract error).
fn gmc_eq3(p:int, a:int, b:int, c:int) -> int =
(gmc_ub(p, 0) == a && gmc_ub(p, 1) == b && gmc_ub(p, 2) == c && gmc_ub(p, 3) == 0) ? 1 : 0;
/// [gmc core] gmc eq4. Params: (p, a, b, c, d). Returns: int (negative/non-zero signals contract error).
fn gmc_eq4(p:int, a:int, b:int, c:int, d:int) -> int =
(gmc_ub(p, 0) == a && gmc_ub(p, 1) == b && gmc_ub(p, 2) == c && gmc_ub(p, 3) == d && gmc_ub(p, 4) == 0) ? 1 : 0;
/// [gmc core] gmc eq5. Params: (p, a, b, c, d, e). Returns: int (negative/non-zero signals contract error).
fn gmc_eq5(p:int, a:int, b:int, c:int, d:int, e:int) -> int =
(gmc_ub(p, 0) == a && gmc_ub(p, 1) == b && gmc_ub(p, 2) == c && gmc_ub(p, 3) == d && gmc_ub(p, 4) == e && gmc_ub(p, 5) == 0) ? 1 : 0;
/// [gmc core] gmc eq6. Params: (p, a, b, c, d, e, f). Returns: int (negative/non-zero signals contract error).
fn gmc_eq6(p:int, a:int, b:int, c:int, d:int, e:int, f:int) -> int =
(gmc_ub(p, 0) == a && gmc_ub(p, 1) == b && gmc_ub(p, 2) == c && gmc_ub(p, 3) == d && gmc_ub(p, 4) == e && gmc_ub(p, 5) == f && gmc_ub(p, 6) == 0) ? 1 : 0;
/// [gmc core] gmc parse cmd. Params: (p). Returns: int (negative/non-zero signals contract error).
fn gmc_parse_cmd(p:int) -> int =
gmc_eq3(p, 110, 101, 119) == 1 ? 1 :                                                     // "new"
gmc_eq5(p, 98, 117, 105, 108, 100) == 1 ? 2 :                                            // "build"
(gmc_ub(p, 0) == 99 && gmc_ub(p, 1) == 111 && gmc_ub(p, 2) == 109 && gmc_ub(p, 3) == 112 && gmc_ub(p, 4) == 105 && gmc_ub(p, 5) == 108 && gmc_ub(p, 6) == 101 && gmc_ub(p, 7) == 0) ? 2 : // "compile"
gmc_eq3(p, 114, 117, 110) == 1 ? 3 :                                                     // "run"
gmc_eq4(p, 116, 101, 115, 116) == 1 ? 4 :                                                // "test"
gmc_eq5(p, 99, 104, 101, 99, 107) == 1 ? 5 :                                             // "check"
gmc_eq3(p, 115, 121, 109) == 1 ? 6 :                                                     // "sym"
gmc_eq3(p, 99, 97, 115) == 1 ? 7 :                                                       // "cas"
gmc_eq6(p, 100, 111, 99, 116, 111, 114) == 1 ? 8 :                                       // "doctor"
gmc_eq3(p, 109, 99, 112) == 1 ? 9 :                                                      // "mcp"
(gmc_ub(p, 0) == 98 && gmc_ub(p, 1) == 111 && gmc_ub(p, 2) == 111 && gmc_ub(p, 3) == 116 &&
gmc_ub(p, 4) == 115 && gmc_ub(p, 5) == 116 && gmc_ub(p, 6) == 114 && gmc_ub(p, 7) == 97 &&
gmc_ub(p, 8) == 112 && gmc_ub(p, 9) == 0) ? 10 :                                        // "bootstrap"
(gmc_ub(p, 0) == 45 && gmc_ub(p, 1) == 104 && gmc_ub(p, 2) == 0) ? 90 :                  // "-h"
gmc_eq6(p, 45, 45, 104, 101, 108, 112) == 1 ? 90 :                                       // "--help"
(gmc_ub(p, 0) == 45 && gmc_ub(p, 1) == 45 && gmc_ub(p, 2) == 118 && gmc_ub(p, 3) == 101 &&
gmc_ub(p, 4) == 114 && gmc_ub(p, 5) == 115 && gmc_ub(p, 6) == 105 && gmc_ub(p, 7) == 111 &&
gmc_ub(p, 8) == 110 && gmc_ub(p, 9) == 0) ? 91 :                                        // "--version"
gmc_eq4(p, 115, 112, 101, 99) == 1 ? 11 :                                                // "spec"
(gmc_ub(p, 0) == 99 && gmc_ub(p, 1) == 111 && gmc_ub(p, 2) == 110 && gmc_ub(p, 3) == 116 &&
gmc_ub(p, 4) == 101 && gmc_ub(p, 5) == 120 && gmc_ub(p, 6) == 116 && gmc_ub(p, 7) == 0) ? 12 : // "context"
gmc_eq4(p, 104, 111, 108, 101) == 1 ? 13 :                                               // "hole"
(gmc_ub(p, 0) == 110 && gmc_ub(p, 1) == 111 && gmc_ub(p, 2) == 114 && gmc_ub(p, 3) == 109 && gmc_ub(p, 4) == 97 && gmc_ub(p, 5) == 108 && gmc_ub(p, 6) == 105 && gmc_ub(p, 7) == 122 && gmc_ub(p, 8) == 101 && gmc_ub(p, 9) == 0) ? 14 :
(gmc_ub(p, 0) == 118 && gmc_ub(p, 1) == 101 && gmc_ub(p, 2) == 114 && gmc_ub(p, 3) == 105 && gmc_ub(p, 4) == 102 && gmc_ub(p, 5) == 121 && gmc_ub(p, 6) == 45 && gmc_ub(p, 7) == 108 && gmc_ub(p, 8) == 97 && gmc_ub(p, 9) == 119 && gmc_ub(p, 10) == 115 && gmc_ub(p, 11) == 0) ? 15 :
0;
/// [gmc core] gmc emit jsonrpc pfx. Params: (st). Returns: int (negative/non-zero signals contract error).
fn gmc_emit_jsonrpc_pfx(st:int) -> int =
let s1 = gmc_o4(st, 123, 34, 106, 115) in
let s2 = gmc_o4(s1, 111, 110, 114, 112) in
let s3 = gmc_o4(s2, 99, 34, 58, 34) in
let s4 = gmc_o4(s3, 50, 46, 48, 34) in
let s5 = gmc_o4(s4, 44, 34, 105, 100) in
gmc_o2(s5, 34, 58);
/// [gmc core] gmc emit err parse. Params: (st). Returns: int (negative/non-zero signals contract error).
fn gmc_emit_err_parse(st:int) -> int =
let s0 = gmc_emit_jsonrpc_pfx(st) in
let s1 = gmc_o4(s0, 110, 117, 108, 108) in
let s2 = gmc_o4(s1, 44, 34, 101, 114) in
let s3 = gmc_o4(s2, 114, 111, 114, 34) in
let s4 = gmc_o4(s3, 58, 123, 34, 99) in
let s5 = gmc_o4(s4, 111, 100, 101, 34) in
let s6 = gmc_o4(s5, 58, 45, 51, 50) in
let s7 = gmc_o4(s6, 55, 48, 48, 44) in
let s8 = gmc_o4(s7, 34, 109, 101, 115) in
let s9 = gmc_o4(s8, 115, 97, 103, 101) in
let s10 = gmc_o4(s9, 34, 58, 34, 80) in
let s11 = gmc_o4(s10, 97, 114, 115, 101) in
let s12 = gmc_o4(s11, 32, 101, 114, 114) in
let s13 = gmc_o4(s12, 111, 114, 34, 125) in gmc_o2(s13, 125, 10);
/// [gmc core] gmc emit close nl. Params: (st). Returns: int (negative/non-zero signals contract error).
fn gmc_emit_close_nl(st:int) -> int = gmc_o2(st, 125, 10);
/// [gmc core] gmc emit id or null. Params: (st). Returns: int (negative/non-zero signals contract error).
fn gmc_emit_id_or_null(st:int) -> int =
let pres = gmc_get(st, 8) in
pres == 0 ? gmc_o4(st, 110, 117, 108, 108) :
gmc_copy_in(st, gmc_get(st, 6), gmc_get(st, 7));
/// [gmc core] gmc emit err invalid. Params: (st). Returns: int (negative/non-zero signals contract error).
fn gmc_emit_err_invalid(st:int) -> int =
let s0 = gmc_emit_jsonrpc_pfx(st) in
let s1 = gmc_emit_id_or_null(s0) in
let s2 = gmc_o4(s1, 44, 34, 101, 114) in
let s3 = gmc_o4(s2, 114, 111, 114, 34) in
let s4 = gmc_o4(s3, 58, 123, 34, 99) in
let s5 = gmc_o4(s4, 111, 100, 101, 34) in
let s6 = gmc_o4(s5, 58, 45, 51, 50) in
let s7 = gmc_o4(s6, 54, 48, 48, 44) in
let s8 = gmc_o4(s7, 34, 109, 101, 115) in
let s9 = gmc_o4(s8, 115, 97, 103, 101) in
let s10 = gmc_o4(s9, 34, 58, 34, 73) in
let s11 = gmc_o4(s10, 110, 118, 97, 108) in
let s12 = gmc_o4(s11, 105, 100, 32, 82) in
let s13 = gmc_o4(s12, 101, 113, 117, 101) in
let s14 = gmc_o4(s13, 115, 116, 34, 125) in
gmc_o2(s14, 125, 10);
/// [gmc core] gmc emit err method. Params: (st). Returns: int (negative/non-zero signals contract error).
fn gmc_emit_err_method(st:int) -> int =
let s0 = gmc_emit_jsonrpc_pfx(st) in
let s1 = gmc_emit_id_or_null(s0) in
let s2 = gmc_o4(s1, 44, 34, 101, 114) in
let s3 = gmc_o4(s2, 114, 111, 114, 34) in
let s4 = gmc_o4(s3, 58, 123, 34, 99) in
let s5 = gmc_o4(s4, 111, 100, 101, 34) in
let s6 = gmc_o4(s5, 58, 45, 51, 50) in
let s7 = gmc_o4(s6, 54, 48, 49, 44) in
let s8 = gmc_o4(s7, 34, 109, 101, 115) in
let s9 = gmc_o4(s8, 115, 97, 103, 101) in
let s10 = gmc_o4(s9, 34, 58, 34, 77) in
let s11 = gmc_o4(s10, 101, 116, 104, 111) in
let s12 = gmc_o4(s11, 100, 32, 110, 111) in
let s13 = gmc_o4(s12, 116, 32, 102, 111) in
let s14 = gmc_o4(s13, 117, 110, 100, 34) in
gmc_o3(s14, 125, 125, 10);
/// [gmc core] gmc emit res pfx. Params: (st). Returns: int (negative/non-zero signals contract error).
fn gmc_emit_res_pfx(st:int) -> int =
let s0 = gmc_emit_jsonrpc_pfx(st) in
let s1 = gmc_emit_id_or_null(s0) in
let s2 = gmc_o4(s1, 44, 34, 114, 101) in
let s3 = gmc_o4(s2, 115, 117, 108, 116) in
gmc_o2(s3, 34, 58);
/// [gmc core] gmc emit ping. Params: (st). Returns: int (negative/non-zero signals contract error).
fn gmc_emit_ping(st:int) -> int =
let s0 = gmc_emit_res_pfx(st) in
gmc_o4(s0, 123, 125, 125, 10);
/// [gmc core] gmc emit init. Params: (st). Returns: int (negative/non-zero signals contract error).
fn gmc_emit_init(st:int) -> int =
let s0 = gmc_emit_res_pfx(st) in
let s1 = gmc_o4(s0, 123, 34, 112, 114) in
let s2 = gmc_o4(s1, 111, 116, 111, 99) in
let s3 = gmc_o4(s2, 111, 108, 86, 101) in
let s4 = gmc_o4(s3, 114, 115, 105, 111) in
let s5 = gmc_o4(s4, 110, 34, 58, 34) in
let s6 = gmc_o4(s5, 50, 48, 50, 52) in
let s7 = gmc_o4(s6, 45, 49, 49, 45) in
let s8 = gmc_o4(s7, 48, 53, 34, 44) in
let s9 = gmc_o4(s8, 34, 99, 97, 112) in
let s10 = gmc_o4(s9, 97, 98, 105, 108) in
let s11 = gmc_o4(s10, 105, 116, 105, 101) in
let s12 = gmc_o4(s11, 115, 34, 58, 123) in
let s13 = gmc_o4(s12, 34, 116, 111, 111) in
let s14 = gmc_o4(s13, 108, 115, 34, 58) in
let s15 = gmc_o4(s14, 123, 125, 44, 34) in
let s16 = gmc_o4(s15, 114, 101, 115, 111) in
let s17 = gmc_o4(s16, 117, 114, 99, 101) in
let s18 = gmc_o4(s17, 115, 34, 58, 123) in
let s19 = gmc_o4(s18, 125, 125, 44, 34) in
let s20 = gmc_o4(s19, 115, 101, 114, 118) in
let s21 = gmc_o4(s20, 101, 114, 73, 110) in
let s22 = gmc_o4(s21, 102, 111, 34, 58) in
let s23 = gmc_o4(s22, 123, 34, 110, 97) in
let s24 = gmc_o4(s23, 109, 101, 34, 58) in
let s25 = gmc_o4(s24, 34, 103, 115, 45) in
let s26 = gmc_o4(s25, 109, 99, 112, 45) in
let s27 = gmc_o4(s26, 110, 97, 116, 105) in
let s28 = gmc_o4(s27, 118, 101, 34, 44) in
let s29 = gmc_o4(s28, 34, 118, 101, 114) in
let s30 = gmc_o4(s29, 115, 105, 111, 110) in
let s31 = gmc_o4(s30, 34, 58, 34, 48) in
let s32 = gmc_o4(s31, 46, 49, 46, 48) in
let s33 = gmc_o4(s32, 34, 125, 125, 125) in gmc_oc(s33, 10);
/// [gmc core] gmc emit nl. Params: (st). Returns: int (negative/non-zero signals contract error).
fn gmc_emit_nl(st:int) -> int = gmc_oc(st, 10);
/// [gmc core] gmc emit tools oracle a. Params: (st). Returns: int (negative/non-zero signals contract error).
fn gmc_emit_tools_oracle_a(st:int) -> int =
let t1 = gmc_o4(st, 125, 44, 123, 34) in
let t2 = gmc_o4(t1, 110, 97, 109, 101) in
let t3 = gmc_o4(t2, 34, 58, 34, 103) in
let t4 = gmc_o4(t3, 115, 95, 115, 112) in
let t5 = gmc_o4(t4, 101, 99, 34, 125) in
let t6 = gmc_o4(t5, 44, 123, 34, 110) in
let t7 = gmc_o4(t6, 97, 109, 101, 34) in
let t8 = gmc_o4(t7, 58, 34, 103, 115) in
t8;
/// [gmc core] gmc emit tools oracle b. Params: (st). Returns: int (negative/non-zero signals contract error).
fn gmc_emit_tools_oracle_b(st:int) -> int =
let u0 = gmc_o4(st, 95, 99, 111, 110) in
let u1 = gmc_o4(u0, 116, 101, 120, 116) in
let u2 = gmc_o4(u1, 34, 125, 44, 123) in
let u3 = gmc_o4(u2, 34, 110, 97, 109) in
let u4 = gmc_o4(u3, 101, 34, 58, 34) in
let u5 = gmc_o4(u4, 103, 115, 95, 104) in
let u6 = gmc_o4(u5, 111, 108, 101, 34) in
let u7 = gmc_o4(u6, 125, 44, 123, 34) in
let u8 = gmc_o4(u7, 110, 97, 109, 101) in
let u9 = gmc_o4(u8, 34, 58, 34, 103) in
let u10 = gmc_o4(u9, 115, 95, 110, 111) in
let u11 = gmc_o4(u10, 114, 109, 97, 108) in
let u12 = gmc_o4(u11, 105, 122, 101, 34) in
let u13 = gmc_o4(u12, 125, 44, 123, 34) in
let u14 = gmc_o4(u13, 110, 97, 109, 101) in
let u15 = gmc_o4(u14, 34, 58, 34, 103) in
let u16 = gmc_o4(u15, 115, 95, 118, 101) in
let u17 = gmc_o4(u16, 114, 105, 102, 121) in
let u18 = gmc_o4(u17, 95, 108, 97, 119) in
let u19 = gmc_o4(u18, 115, 34, 125, 44) in
let u20 = gmc_o4(u19, 123, 34, 110, 97) in
let u21 = gmc_o4(u20, 109, 101, 34, 58) in
let u22 = gmc_o4(u21, 34, 103, 115, 95) in
let u23 = gmc_o4(u22, 101, 118, 97, 108) in
let u24 = gmc_o4(u23, 34, 125, 93, 125) in
u24;
/// [gmc core] gmc emit tools list. Params: (st). Returns: int (negative/non-zero signals contract error).
fn gmc_emit_tools_list(st:int) -> int =
let s0 = gmc_emit_res_pfx(st) in
let s10 = gmc_o4(s0, 123, 34, 116, 111) in
let s11 = gmc_o4(s10, 111, 108, 115, 34) in
let s12 = gmc_o4(s11, 58, 91, 123, 34) in
let s13 = gmc_o4(s12, 110, 97, 109, 101) in
let s14 = gmc_o4(s13, 34, 58, 34, 103) in
let s15 = gmc_o4(s14, 115, 95, 115, 121) in
let s16 = gmc_o4(s15, 109, 95, 113, 117) in
let s17 = gmc_o4(s16, 101, 114, 121, 34) in
let s18 = gmc_o4(s17, 125, 44, 123, 34) in
let s19 = gmc_o4(s18, 110, 97, 109, 101) in
let s110 = gmc_o4(s19, 34, 58, 34, 103) in
let s111 = gmc_o4(s110, 115, 95, 99, 104) in
let s112 = gmc_o4(s111, 101, 99, 107, 34) in
let s113 = gmc_o4(s112, 125, 44, 123, 34) in
let s114 = gmc_o4(s113, 110, 97, 109, 101) in
let s115 = gmc_o4(s114, 34, 58, 34, 103) in
let s116 = gmc_o4(s115, 115, 95, 98, 117) in
let s117 = gmc_o4(s116, 105, 108, 100, 34) in
let s118 = gmc_o4(s117, 125, 44, 123, 34) in
let s119 = gmc_o4(s118, 110, 97, 109, 101) in
let s120 = gmc_o4(s119, 34, 58, 34, 103) in
let s121 = gmc_o4(s120, 115, 95, 100, 111) in
let s122 = gmc_o4(s121, 99, 116, 111, 114) in
let s123 = gmc_o4(s122, 34, 125, 44, 123) in
let s124 = gmc_o4(s123, 34, 110, 97, 109) in
let s125 = gmc_o4(s124, 101, 34, 58, 34) in
let s126 = gmc_o4(s125, 103, 115, 95, 115) in
let s127 = gmc_o4(s126, 121, 109, 95, 108) in
let s128 = gmc_o4(s127, 101, 97, 115, 101) in
let s129 = gmc_o4(s128, 34, 125, 44, 123) in
let s130 = gmc_o4(s129, 34, 110, 97, 109) in
let s131 = gmc_o4(s130, 101, 34, 58, 34) in
let s132 = gmc_o4(s131, 103, 115, 95, 115) in
let s133 = gmc_o4(s132, 121, 109, 95, 99) in
let s134 = gmc_o4(s133, 111, 109, 109, 105) in
let s135 = gmc_o4(s134, 116, 34, 125, 44) in
let s136 = gmc_o4(s135, 123, 34, 110, 97) in
let s137 = gmc_o4(s136, 109, 101, 34, 58) in
let s138 = gmc_o4(s137, 34, 103, 115, 95) in
let s139 = gmc_o4(s138, 115, 121, 109, 95) in
let s140 = gmc_o4(s139, 114, 101, 108, 101) in
let s141 = gmc_o4(s140, 97, 115, 101, 34) in
let s142 = gmc_o4(s141, 125, 44, 123, 34) in
let s143 = gmc_o4(s142, 110, 97, 109, 101) in
let s144 = gmc_o4(s143, 34, 58, 34, 103) in
let s145 = gmc_o4(s144, 115, 95, 115, 121) in
let s146 = gmc_o4(s145, 109, 95, 108, 97) in
let s147 = gmc_o4(s146, 110, 100, 34, 125) in
let s148 = gmc_o4(s147, 44, 123, 34, 110) in
let s149 = gmc_o4(s148, 97, 109, 101, 34) in
let s150 = gmc_o4(s149, 58, 34, 103, 115) in
let s151 = gmc_o4(s150, 95, 99, 97, 115) in
let s152 = gmc_o4(s151, 95, 103, 101, 116) in
let s153 = gmc_o4(s152, 34, 125, 44, 123) in
let s154 = gmc_o4(s153, 34, 110, 97, 109) in
let s155 = gmc_o4(s154, 101, 34, 58, 34) in
let s156 = gmc_o4(s155, 103, 115, 95, 116) in
let s157 = gmc_o4(s156, 101, 115, 116, 34) in
let s1 = gmc_emit_tools_oracle_a(s157) in
let s2 = gmc_emit_tools_oracle_b(s1) in
gmc_o2(s2, 125, 10);

/// [gmc core] gmc emit resources list. Params: (st). Returns: int (negative/non-zero signals contract error).
fn gmc_emit_resources_list(st:int) -> int =
let s0 = gmc_emit_res_pfx(st) in
let s1 = gmc_o4(s0, 123, 34, 114, 101) in
let s2 = gmc_o4(s1, 115, 111, 117, 114) in
let s3 = gmc_o4(s2, 99, 101, 115, 34) in
let s4 = gmc_o4(s3, 58, 91, 93, 125) in
gmc_o2(s4, 125, 10);
/// [gmc core] gmc is ws. Params: (c). Returns: int (negative/non-zero signals contract error).
fn gmc_is_ws(c:int) -> int =
(c == 32 || c == 9 || c == 13 || c == 10) ? 1 : 0;
/// [gmc core] gmc b. Params: (st, off). Returns: int (negative/non-zero signals contract error).
fn gmc_b(st:int, off:int) -> int = gmc_ub(st, 4096 + off);
/// [gmc core] gmc brace step. Params: (bal, i, st). Returns: int (negative/non-zero signals contract error).
fn gmc_brace_step(bal:int, i:int, st:int) -> int =
bal < 0 ? bal :
let loff = gmc_get(st, 3) in
let c = gmc_b(st, loff + i) in
c == 123 ? bal + 1 :
c == 125 ? bal - 1 :
bal;
/// [gmc core] gmc trim start step. Params: (pos, i, st). Returns: int (negative/non-zero signals contract error).
fn gmc_trim_start_step(pos:int, i:int, st:int) -> int =
let loff = gmc_get(st, 3) in
let llen = gmc_get(st, 4) in
pos >= llen ? pos :
gmc_is_ws(gmc_b(st, loff + pos)) == 1 ? pos + 1 : pos;
/// [gmc core] gmc trim end step. Params: (pos, i, st). Returns: int (negative/non-zero signals contract error).
fn gmc_trim_end_step(pos:int, i:int, st:int) -> int =
let loff = gmc_get(st, 3) in
pos <= 0 ? 0 :
gmc_is_ws(gmc_b(st, loff + pos - 1)) == 1 ? pos - 1 : pos;
/// [gmc core] gmc match jsonrpc at. Params: (st, p, endp). Returns: int (negative/non-zero signals contract error).
fn gmc_match_jsonrpc_at(st:int, p:int, endp:int) -> int =
p + 15 > endp ? 0 :
(gmc_b(st, p) == 34 && gmc_b(st, p + 1) == 106 && gmc_b(st, p + 2) == 115 &&
gmc_b(st, p + 3) == 111 && gmc_b(st, p + 4) == 110 && gmc_b(st, p + 5) == 114 &&
gmc_b(st, p + 6) == 112 && gmc_b(st, p + 7) == 99 && gmc_b(st, p + 8) == 34 &&
gmc_b(st, p + 9) == 58) ?
(let q = (gmc_b(st, p + 10) == 32) ? (p + 11) : (p + 10) in
(q + 5 <= endp && gmc_b(st, q) == 34 && gmc_b(st, q + 1) == 50 &&
gmc_b(st, q + 2) == 46 && gmc_b(st, q + 3) == 48 && gmc_b(st, q + 4) == 34) ? 1 : 0) :
0;
/// [gmc core] gmc find jsonrpc step. Params: (found, i, st). Returns: int (negative/non-zero signals contract error).
fn gmc_find_jsonrpc_step(found:int, i:int, st:int) -> int =
found != 0 ? 1 :
let loff = gmc_get(st, 3) in
let llen = gmc_get(st, 4) in
gmc_match_jsonrpc_at(st, loff + i, loff + llen);
/// [gmc core] gmc match method key. Params: (st, p, endp). Returns: int (negative/non-zero signals contract error).
fn gmc_match_method_key(st:int, p:int, endp:int) -> int =
p + 9 > endp ? 0 :
(gmc_b(st, p) == 34 && gmc_b(st, p + 1) == 109 && gmc_b(st, p + 2) == 101 &&
gmc_b(st, p + 3) == 116 && gmc_b(st, p + 4) == 104 && gmc_b(st, p + 5) == 111 &&
gmc_b(st, p + 6) == 100 && gmc_b(st, p + 7) == 34 && gmc_b(st, p + 8) == 58) ?
(let q = (p + 9 < endp && gmc_b(st, p + 9) == 32) ? (p + 10) : (p + 9) in
(q < endp && gmc_b(st, q) == 34) ? (q + 1) : 0) :
0;
/// [gmc core] gmc scan qstr step. Params: (acc, i, st). Returns: int (negative/non-zero signals contract error).
fn gmc_scan_qstr_step(acc:int, i:int, st:int) -> int =
acc != i ? acc :
let start = gmc_get(st, 11) in
let c = gmc_b(st, start + i) in
(c == 34 || c == 0 || c == 10) ? acc : acc + 1;
/// [gmc core] gmc find method step. Params: (found, i, st). Returns: int (negative/non-zero signals contract error).
fn gmc_find_method_step(found:int, i:int, st:int) -> int =
found != 0 ? found :
let loff = gmc_get(st, 3) in
let llen = gmc_get(st, 4) in
let vstart = gmc_match_method_key(st, loff + i, loff + llen) in
vstart == 0 ? 0 :
let s0 = gmc_set(st, 11, vstart) in
let vlen = iterate(gmc_scan_qstr_step, 64, 0, s0) in
let s1 = gmc_set(s0, 9, vstart) in
let s2 = gmc_set(s1, 10, vlen) in
1 + (s2 & 0);
/// [gmc core] gmc match id key. Params: (st, p, endp). Returns: int (negative/non-zero signals contract error).
fn gmc_match_id_key(st:int, p:int, endp:int) -> int =
p + 5 > endp ? 0 :
(gmc_b(st, p) == 34 && gmc_b(st, p + 1) == 105 && gmc_b(st, p + 2) == 100 &&
gmc_b(st, p + 3) == 34 && gmc_b(st, p + 4) == 58) ?
(let q = (p + 5 < endp && gmc_b(st, p + 5) == 32) ? (p + 6) : (p + 5) in
q < endp ? q : 0) :
0;
/// [gmc core] gmc scan id step. Params: (acc, i, st). Returns: int (negative/non-zero signals contract error).
fn gmc_scan_id_step(acc:int, i:int, st:int) -> int =
acc != i ? acc :
let start = gmc_get(st, 11) in
let c = gmc_b(st, start + i) in
(c == 44 || c == 125 || c == 32 || c == 10 || c == 13 || c == 0) ? acc : acc + 1;
/// [gmc core] gmc find id step. Params: (found, i, st). Returns: int (negative/non-zero signals contract error).
fn gmc_find_id_step(found:int, i:int, st:int) -> int =
found != 0 ? found :
let loff = gmc_get(st, 3) in
let llen = gmc_get(st, 4) in
let vstart = gmc_match_id_key(st, loff + i, loff + llen) in
vstart == 0 ? 0 :
let first = gmc_b(st, vstart) in
first == 34 ?
(let s0 = gmc_set(st, 11, vstart + 1) in
let inner = iterate(gmc_scan_qstr_step, 48, 0, s0) in
let s1 = gmc_set(s0, 6, vstart) in
let s2 = gmc_set(s1, 7, inner + 2) in
let s3 = gmc_set(s2, 8, 1) in
1 + (s3 & 0)) :
(let s0 = gmc_set(st, 11, vstart) in
let tlen = iterate(gmc_scan_id_step, 32, 0, s0) in
let s1 = gmc_set(s0, 6, vstart) in
let s2 = gmc_set(s1, 7, tlen) in
let s3 = gmc_set(s2, 8, tlen > 0 ? 1 : 0) in
1 + (s3 & 0));
/// [gmc core] gmc meth is init. Params: (st). Returns: int (negative/non-zero signals contract error).
fn gmc_meth_is_init(st:int) -> int =
let o = gmc_get(st, 9) in let l = gmc_get(st, 10) in
(l == 10 && gmc_b(st, o) == 105 && gmc_b(st, o+1) == 110 && gmc_b(st, o+2) == 105 &&
gmc_b(st, o+3) == 116 && gmc_b(st, o+4) == 105 && gmc_b(st, o+5) == 97 &&
gmc_b(st, o+6) == 108 && gmc_b(st, o+7) == 105 && gmc_b(st, o+8) == 122 && gmc_b(st, o+9) == 101) ? 1 : 0;
/// [gmc core] gmc meth is ping. Params: (st). Returns: int (negative/non-zero signals contract error).
fn gmc_meth_is_ping(st:int) -> int =
let o = gmc_get(st, 9) in let l = gmc_get(st, 10) in
(l == 4 && gmc_b(st, o) == 112 && gmc_b(st, o+1) == 105 && gmc_b(st, o+2) == 110 && gmc_b(st, o+3) == 103) ? 1 : 0;
/// [gmc core] gmc meth is tools list. Params: (st). Returns: int (negative/non-zero signals contract error).
fn gmc_meth_is_tools_list(st:int) -> int =
let o = gmc_get(st, 9) in let l = gmc_get(st, 10) in
(l == 10 && gmc_b(st, o) == 116 && gmc_b(st, o+1) == 111 && gmc_b(st, o+2) == 111 &&
gmc_b(st, o+3) == 108 && gmc_b(st, o+4) == 115 && gmc_b(st, o+5) == 47 &&
gmc_b(st, o+6) == 108 && gmc_b(st, o+7) == 105 && gmc_b(st, o+8) == 115 && gmc_b(st, o+9) == 116) ? 1 : 0;
/// [gmc core] gmc meth is res list. Params: (st). Returns: int (negative/non-zero signals contract error).
fn gmc_meth_is_res_list(st:int) -> int =
let o = gmc_get(st, 9) in let l = gmc_get(st, 10) in
(l == 14 && gmc_b(st, o) == 114 && gmc_b(st, o+1) == 101 && gmc_b(st, o+2) == 115 &&
gmc_b(st, o+3) == 111 && gmc_b(st, o+4) == 117 && gmc_b(st, o+5) == 114 &&
gmc_b(st, o+6) == 99 && gmc_b(st, o+7) == 101 && gmc_b(st, o+8) == 115 &&
gmc_b(st, o+9) == 47 && gmc_b(st, o+10) == 108 && gmc_b(st, o+11) == 105 &&
gmc_b(st, o+12) == 115 && gmc_b(st, o+13) == 116) ? 1 : 0;
/// [gmc core] gmc meth is notif. Params: (st). Returns: int (negative/non-zero signals contract error).
fn gmc_meth_is_notif(st:int) -> int =
let o = gmc_get(st, 9) in let l = gmc_get(st, 10) in
(l >= 14 && gmc_b(st, o) == 110 && gmc_b(st, o+1) == 111 && gmc_b(st, o+2) == 116 &&
gmc_b(st, o+3) == 105 && gmc_b(st, o+4) == 102 && gmc_b(st, o+5) == 105 &&
gmc_b(st, o+6) == 99 && gmc_b(st, o+7) == 97 && gmc_b(st, o+8) == 116 &&
gmc_b(st, o+9) == 105 && gmc_b(st, o+10) == 111 && gmc_b(st, o+11) == 110 &&
gmc_b(st, o+12) == 115 && gmc_b(st, o+13) == 47) ? 1 : 0;
/// [gmc core] gmc meth is tools call. Params: (st). Returns: int (negative/non-zero signals contract error).
fn gmc_meth_is_tools_call(st:int) -> int =
let o = gmc_get(st, 9) in let l = gmc_get(st, 10) in
(l == 10 && gmc_b(st, o) == 116 && gmc_b(st, o+1) == 111 && gmc_b(st, o+2) == 111 &&
gmc_b(st, o+3) == 108 && gmc_b(st, o+4) == 115 && gmc_b(st, o+5) == 47 &&
gmc_b(st, o+6) == 99 && gmc_b(st, o+7) == 97 && gmc_b(st, o+8) == 108 && gmc_b(st, o+9) == 108) ? 1 : 0;
/// [gmc core] gmc match name key. Params: (st, p, endp). Returns: int (negative/non-zero signals contract error).
fn gmc_match_name_key(st:int, p:int, endp:int) -> int =
p + 7 > endp ? 0 :
(gmc_b(st, p) == 34 && gmc_b(st, p+1) == 110 && gmc_b(st, p+2) == 97 &&
gmc_b(st, p+3) == 109 && gmc_b(st, p+4) == 101 && gmc_b(st, p+5) == 34 &&
gmc_b(st, p+6) == 58) ?
(let q = (p + 7 < endp && gmc_b(st, p+7) == 32) ? (p + 8) : (p + 7) in
(q < endp && gmc_b(st, q) == 34) ? (q + 1) : 0) :
0;
/// [gmc core] gmc find name step. Params: (found, i, st). Returns: int (negative/non-zero signals contract error).
fn gmc_find_name_step(found:int, i:int, st:int) -> int =
found != 0 ? found :
let loff = gmc_get(st, 3) in
let llen = gmc_get(st, 4) in
let vstart = gmc_match_name_key(st, loff + i, loff + llen) in
vstart == 0 ? 0 :
let s0 = gmc_set(st, 11, vstart) in
let vlen = iterate(gmc_scan_qstr_step, 64, 0, s0) in
let s1 = gmc_set(s0, 13, vstart) in
let s2 = gmc_set(s1, 14, vlen) in
1 + (s2 & 0);
