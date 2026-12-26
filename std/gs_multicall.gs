// std/gs_multicall.gs — Contour 3 standalone pure-GS zero-libc multicall CLI + `gs mcp` stdio JSON-RPC 2.0 server.
// Implements real argv dispatch for the 10 canonical commands:
//   new(1) build(2) run(3) test(4) check(5) sym(6) cas(7) doctor(8) mcp(9) bootstrap(10)
// Plus --help / -h / --version and fail-closed unknown command (RC=211).
// For `gs mcp`, runs a real stdin/stdout line-framed JSON-RPC 2.0 server:
//   initialize, ping, tools/list, resources/list, notifications/initialized (silent),
//   fail-closed -32700 (Parse error), -32600 (Invalid Request), -32601 (Method not found).
// Zero duplicate symbols across std/*.gs (prefix: gmc_*). Compiled & tested in /tmp/ only (REPO_ELF_COUNT=7).

// Memory map (256 KiB mmap):
//   0..255:         state slots (u64 LE)
//     slot 0 (0):   out_len
//     slot 1 (8):   in_len
//     slot 2 (16):  in_pos
//     slot 3 (24):  line_off
//     slot 4 (32):  line_len
//     slot 5 (40):  eof_flag
//     slot 6 (48):  id_off
//     slot 7 (56):  id_len
//     slot 8 (64):  id_present
//     slot 9 (72):  meth_off
//     slot 10 (80): meth_len
//     slot 11 (88): scan_val
//     slot 12 (96): out_fd (1=stdout, 2=stderr)
//   4096..69631:    input buffer (64 KiB)
//   69632..135167:  output buffer (64 KiB)

fn gmc_ub(p:int, off:int) -> int = buf_byte(p, off) & 255;

fn gmc_wr_b(p:int, off:int, v:int) -> int =
  let rc = buf_set_byte(p, off, v & 255) in (rc >= 0) ? p : p;

fn gmc_rd32(p:int, off:int) -> int =
  gmc_ub(p, off) | (gmc_ub(p, off + 1) << 8) | (gmc_ub(p, off + 2) << 16) | (gmc_ub(p, off + 3) << 24);

fn gmc_rd64(p:int, off:int) -> int =
  (gmc_rd32(p, off) & 4294967295) | ((gmc_rd32(p, off + 4) & 4294967295) << 32);

fn gmc_wr32(p:int, off:int, v:int) -> int =
  let p1 = gmc_wr_b(p, off, v) in
  let p2 = gmc_wr_b(p1, off + 1, v >> 8) in
  let p3 = gmc_wr_b(p2, off + 2, v >> 16) in
  gmc_wr_b(p3, off + 3, v >> 24);

fn gmc_wr64(p:int, off:int, v:int) -> int =
  let p1 = gmc_wr32(p, off, v & 4294967295) in
  gmc_wr32(p1, off + 4, (v >> 32) & 4294967295);

fn gmc_get(st:int, slot:int) -> int = gmc_rd64(st, slot * 8);
fn gmc_set(st:int, slot:int, v:int) -> int = gmc_wr64(st, slot * 8, v);

// ---- Output buffer helpers ----
fn gmc_oc(st:int, ch:int) -> int =
  let p = gmc_get(st, 0) in
  p >= 65500 ? st :
  let s1 = gmc_wr_b(st, 69632 + p, ch) in
  gmc_set(s1, 0, p + 1);

fn gmc_o2(st:int, a:int, b:int) -> int = gmc_oc(gmc_oc(st, a), b);
fn gmc_o3(st:int, a:int, b:int, c:int) -> int = gmc_oc(gmc_o2(st, a, b), c);
fn gmc_o4(st:int, a:int, b:int, c:int, d:int) -> int = gmc_o2(gmc_o2(st, a, b), c, d);

fn gmc_copy_step(acc:int, i:int, st:int) -> int =
  let src = gmc_get(st, 11) in
  let c = gmc_ub(st, 4096 + src + i) in
  let s1 = gmc_oc(st, c) in
  acc + 1 + (s1 & 0);

fn gmc_copy_in(st:int, off:int, len:int) -> int =
  len <= 0 ? st :
  let s0 = gmc_set(st, 11, off) in
  let n = iterate(gmc_copy_step, len, 0, s0) in
  s0 + (n & 0);

fn gmc_emit_cstr_step(acc:int, i:int, st:int) -> int =
  acc < 0 ? acc :
  let ptr = gmc_get(st, 11) in
  let c = gmc_ub(ptr, i) in
  c == 0 ? (0 - 1) :
  let s1 = gmc_oc(st, c) in
  acc + 1 + (s1 & 0);

fn gmc_emit_cstr(st:int, ptr:int) -> int =
  let s0 = gmc_set(st, 11, ptr) in
  let n = iterate(gmc_emit_cstr_step, 128, 0, s0) in
  s0 + (n & 0);

fn gmc_emit_u(st:int, v:int) -> int =
  v >= 100 ? gmc_o3(st, 48 + (v / 100), 48 + ((v / 10) % 10), 48 + (v % 10)) :
  v >= 10 ? gmc_o2(st, 48 + (v / 10), 48 + (v % 10)) :
  gmc_oc(st, 48 + v);

// ---- C-string matching helpers (exact match) ----
fn gmc_clen_step(acc:int, i:int, ptr:int) -> int =
  acc != i ? acc :
  gmc_ub(ptr, i) == 0 ? acc : acc + 1;

fn gmc_clen(ptr:int) -> int = iterate(gmc_clen_step, 64, 0, ptr);

fn gmc_eq3(p:int, a:int, b:int, c:int) -> int =
  (gmc_ub(p, 0) == a && gmc_ub(p, 1) == b && gmc_ub(p, 2) == c && gmc_ub(p, 3) == 0) ? 1 : 0;

fn gmc_eq4(p:int, a:int, b:int, c:int, d:int) -> int =
  (gmc_ub(p, 0) == a && gmc_ub(p, 1) == b && gmc_ub(p, 2) == c && gmc_ub(p, 3) == d && gmc_ub(p, 4) == 0) ? 1 : 0;

fn gmc_eq5(p:int, a:int, b:int, c:int, d:int, e:int) -> int =
  (gmc_ub(p, 0) == a && gmc_ub(p, 1) == b && gmc_ub(p, 2) == c && gmc_ub(p, 3) == d && gmc_ub(p, 4) == e && gmc_ub(p, 5) == 0) ? 1 : 0;

fn gmc_eq6(p:int, a:int, b:int, c:int, d:int, e:int, f:int) -> int =
  (gmc_ub(p, 0) == a && gmc_ub(p, 1) == b && gmc_ub(p, 2) == c && gmc_ub(p, 3) == d && gmc_ub(p, 4) == e && gmc_ub(p, 5) == f && gmc_ub(p, 6) == 0) ? 1 : 0;

// Map argv[1] to canonical slot 1..10, 90=--help/-h, 91=--version, 0=unknown.
fn gmc_parse_cmd(p:int) -> int =
  gmc_eq3(p, 110, 101, 119) == 1 ? 1 :                                                     // "new"
  gmc_eq5(p, 98, 117, 105, 108, 100) == 1 ? 2 :                                            // "build"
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
  0;

// ---- JSON-RPC 2.0 string constants emitted byte-by-byte ----
fn gmc_emit_jsonrpc_pfx(st:int) -> int =
  // {"jsonrpc":"2.0","id":
  let s1 = gmc_o4(st, 123, 34, 106, 115) in
  let s2 = gmc_o4(s1, 111, 110, 114, 112) in
  let s3 = gmc_o4(s2, 99, 34, 58, 34) in
  let s4 = gmc_o4(s3, 50, 46, 48, 34) in
  let s5 = gmc_o4(s4, 44, 34, 105, 100) in
  gmc_o2(s5, 34, 58);

fn gmc_emit_err_parse(st:int) -> int =
  // {"jsonrpc":"2.0","id":null,"error":{"code":-32700,"message":"Parse error"}}\n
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

fn gmc_emit_close_nl(st:int) -> int = gmc_o2(st, 125, 10);

fn gmc_emit_id_or_null(st:int) -> int =
  let pres = gmc_get(st, 8) in
  pres == 0 ? gmc_o4(st, 110, 117, 108, 108) :
  gmc_copy_in(st, gmc_get(st, 6), gmc_get(st, 7));

fn gmc_emit_err_invalid(st:int) -> int =
  // {"jsonrpc":"2.0","id":<id|null>,"error":{"code":-32600,"message":"Invalid Request"}}\n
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

fn gmc_emit_err_method(st:int) -> int =
  // {"jsonrpc":"2.0","id":<id>,"error":{"code":-32601,"message":"Method not found"}}\n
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

fn gmc_emit_res_pfx(st:int) -> int =
  // {"jsonrpc":"2.0","id":<id>,"result":
  let s0 = gmc_emit_jsonrpc_pfx(st) in
  let s1 = gmc_emit_id_or_null(s0) in
  let s2 = gmc_o4(s1, 44, 34, 114, 101) in
  let s3 = gmc_o4(s2, 115, 117, 108, 116) in
  gmc_o2(s3, 34, 58);

fn gmc_emit_ping(st:int) -> int =
  let s0 = gmc_emit_res_pfx(st) in
  gmc_o4(s0, 123, 125, 125, 10);

fn gmc_emit_init(st:int) -> int =
  // {"protocolVersion":"2024-11-05","capabilities":{"tools":{},"resources":{}},"serverInfo":{"name":"gs-mcp-native","version":"0.1.0"}}}\n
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

fn gmc_emit_nl(st:int) -> int = gmc_oc(st, 10);

fn gmc_emit_tools_list(st:int) -> int =
  // {"tools":[{"name":"gs_sym_query"},{"name":"gs_check"},{"name":"gs_build"},{"name":"gs_doctor"}]}}\n
  let s0 = gmc_emit_res_pfx(st) in
  let s1 = gmc_o4(s0, 123, 34, 116, 111) in
  let s2 = gmc_o4(s1, 111, 108, 115, 34) in
  let s3 = gmc_o4(s2, 58, 91, 123, 34) in
  let s4 = gmc_o4(s3, 110, 97, 109, 101) in
  let s5 = gmc_o4(s4, 34, 58, 34, 103) in
  let s6 = gmc_o4(s5, 115, 95, 115, 121) in
  let s7 = gmc_o4(s6, 109, 95, 113, 117) in
  let s8 = gmc_o4(s7, 101, 114, 121, 34) in
  let s9 = gmc_o4(s8, 125, 44, 123, 34) in
  let s10 = gmc_o4(s9, 110, 97, 109, 101) in
  let s11 = gmc_o4(s10, 34, 58, 34, 103) in
  let s12 = gmc_o4(s11, 115, 95, 99, 104) in
  let s13 = gmc_o4(s12, 101, 99, 107, 34) in
  let s14 = gmc_o4(s13, 125, 44, 123, 34) in
  let s15 = gmc_o4(s14, 110, 97, 109, 101) in
  let s16 = gmc_o4(s15, 34, 58, 34, 103) in
  let s17 = gmc_o4(s16, 115, 95, 98, 117) in
  let s18 = gmc_o4(s17, 105, 108, 100, 34) in
  let s19 = gmc_o4(s18, 125, 44, 123, 34) in
  let s20 = gmc_o4(s19, 110, 97, 109, 101) in
  let s21 = gmc_o4(s20, 34, 58, 34, 103) in
  let s22 = gmc_o4(s21, 115, 95, 100, 111) in
  let s23 = gmc_o4(s22, 99, 116, 111, 114) in
  let s24 = gmc_o4(s23, 34, 125, 93, 125) in
  gmc_o2(s24, 125, 10);

fn gmc_emit_resources_list(st:int) -> int =
  // {"resources":[]}}\n
  let s0 = gmc_emit_res_pfx(st) in
  let s1 = gmc_o4(s0, 123, 34, 114, 101) in
  let s2 = gmc_o4(s1, 115, 111, 117, 114) in
  let s3 = gmc_o4(s2, 99, 101, 115, 34) in
  let s4 = gmc_o4(s3, 58, 91, 93, 125) in
  gmc_o2(s4, 125, 10);

// ---- Line-level JSON-RPC scanner ----
fn gmc_is_ws(c:int) -> int =
  (c == 32 || c == 9 || c == 13 || c == 10) ? 1 : 0;

fn gmc_b(st:int, off:int) -> int = gmc_ub(st, 4096 + off);

fn gmc_brace_step(bal:int, i:int, st:int) -> int =
  bal < 0 ? bal :
  let loff = gmc_get(st, 3) in
  let c = gmc_b(st, loff + i) in
  c == 123 ? bal + 1 :
  c == 125 ? bal - 1 :
  bal;

fn gmc_trim_start_step(pos:int, i:int, st:int) -> int =
  let loff = gmc_get(st, 3) in
  let llen = gmc_get(st, 4) in
  pos >= llen ? pos :
  gmc_is_ws(gmc_b(st, loff + pos)) == 1 ? pos + 1 : pos;

fn gmc_trim_end_step(pos:int, i:int, st:int) -> int =
  let loff = gmc_get(st, 3) in
  pos <= 0 ? 0 :
  gmc_is_ws(gmc_b(st, loff + pos - 1)) == 1 ? pos - 1 : pos;

// Check for "jsonrpc":"2.0" (allowing optional single space after :)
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

fn gmc_find_jsonrpc_step(found:int, i:int, st:int) -> int =
  found != 0 ? 1 :
  let loff = gmc_get(st, 3) in
  let llen = gmc_get(st, 4) in
  gmc_match_jsonrpc_at(st, loff + i, loff + llen);

// Find "method":"<val>" -> stores meth_off (slot 9), meth_len (slot 10)
fn gmc_match_method_key(st:int, p:int, endp:int) -> int =
  p + 9 > endp ? 0 :
  (gmc_b(st, p) == 34 && gmc_b(st, p + 1) == 109 && gmc_b(st, p + 2) == 101 &&
   gmc_b(st, p + 3) == 116 && gmc_b(st, p + 4) == 104 && gmc_b(st, p + 5) == 111 &&
   gmc_b(st, p + 6) == 100 && gmc_b(st, p + 7) == 34 && gmc_b(st, p + 8) == 58) ?
    (let q = (p + 9 < endp && gmc_b(st, p + 9) == 32) ? (p + 10) : (p + 9) in
     (q < endp && gmc_b(st, q) == 34) ? (q + 1) : 0) :
  0;

fn gmc_scan_qstr_step(acc:int, i:int, st:int) -> int =
  acc != i ? acc :
  let start = gmc_get(st, 11) in
  let c = gmc_b(st, start + i) in
  (c == 34 || c == 0 || c == 10) ? acc : acc + 1;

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

// Find "id":<val> -> stores id_off (slot 6), id_len (slot 7), id_present (slot 8)
fn gmc_match_id_key(st:int, p:int, endp:int) -> int =
  p + 5 > endp ? 0 :
  (gmc_b(st, p) == 34 && gmc_b(st, p + 1) == 105 && gmc_b(st, p + 2) == 100 &&
   gmc_b(st, p + 3) == 34 && gmc_b(st, p + 4) == 58) ?
    (let q = (p + 5 < endp && gmc_b(st, p + 5) == 32) ? (p + 6) : (p + 5) in
     q < endp ? q : 0) :
  0;

fn gmc_scan_id_step(acc:int, i:int, st:int) -> int =
  acc != i ? acc :
  let start = gmc_get(st, 11) in
  let c = gmc_b(st, start + i) in
  (c == 44 || c == 125 || c == 32 || c == 10 || c == 13 || c == 0) ? acc : acc + 1;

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

// Method equality helpers on input buffer
fn gmc_meth_is_init(st:int) -> int =
  let o = gmc_get(st, 9) in let l = gmc_get(st, 10) in
  (l == 10 && gmc_b(st, o) == 105 && gmc_b(st, o+1) == 110 && gmc_b(st, o+2) == 105 &&
   gmc_b(st, o+3) == 116 && gmc_b(st, o+4) == 105 && gmc_b(st, o+5) == 97 &&
   gmc_b(st, o+6) == 108 && gmc_b(st, o+7) == 105 && gmc_b(st, o+8) == 122 && gmc_b(st, o+9) == 101) ? 1 : 0;

fn gmc_meth_is_ping(st:int) -> int =
  let o = gmc_get(st, 9) in let l = gmc_get(st, 10) in
  (l == 4 && gmc_b(st, o) == 112 && gmc_b(st, o+1) == 105 && gmc_b(st, o+2) == 110 && gmc_b(st, o+3) == 103) ? 1 : 0;

fn gmc_meth_is_tools_list(st:int) -> int =
  let o = gmc_get(st, 9) in let l = gmc_get(st, 10) in
  (l == 10 && gmc_b(st, o) == 116 && gmc_b(st, o+1) == 111 && gmc_b(st, o+2) == 111 &&
   gmc_b(st, o+3) == 108 && gmc_b(st, o+4) == 115 && gmc_b(st, o+5) == 47 &&
   gmc_b(st, o+6) == 108 && gmc_b(st, o+7) == 105 && gmc_b(st, o+8) == 115 && gmc_b(st, o+9) == 116) ? 1 : 0;

fn gmc_meth_is_res_list(st:int) -> int =
  let o = gmc_get(st, 9) in let l = gmc_get(st, 10) in
  (l == 14 && gmc_b(st, o) == 114 && gmc_b(st, o+1) == 101 && gmc_b(st, o+2) == 115 &&
   gmc_b(st, o+3) == 111 && gmc_b(st, o+4) == 117 && gmc_b(st, o+5) == 114 &&
   gmc_b(st, o+6) == 99 && gmc_b(st, o+7) == 101 && gmc_b(st, o+8) == 115 &&
   gmc_b(st, o+9) == 47 && gmc_b(st, o+10) == 108 && gmc_b(st, o+11) == 105 &&
   gmc_b(st, o+12) == 115 && gmc_b(st, o+13) == 116) ? 1 : 0;

fn gmc_meth_is_notif(st:int) -> int =
  let o = gmc_get(st, 9) in let l = gmc_get(st, 10) in
  (l >= 14 && gmc_b(st, o) == 110 && gmc_b(st, o+1) == 111 && gmc_b(st, o+2) == 116 &&
   gmc_b(st, o+3) == 105 && gmc_b(st, o+4) == 102 && gmc_b(st, o+5) == 105 &&
   gmc_b(st, o+6) == 99 && gmc_b(st, o+7) == 97 && gmc_b(st, o+8) == 116 &&
   gmc_b(st, o+9) == 105 && gmc_b(st, o+10) == 111 && gmc_b(st, o+11) == 110 &&
   gmc_b(st, o+12) == 115 && gmc_b(st, o+13) == 47) ? 1 : 0;

// ---- `tools/call` handler & real execve forwarding (Contour 3 live handlers) ----
fn gmc_meth_is_tools_call(st:int) -> int =
  let o = gmc_get(st, 9) in let l = gmc_get(st, 10) in
  (l == 10 && gmc_b(st, o) == 116 && gmc_b(st, o+1) == 111 && gmc_b(st, o+2) == 111 &&
   gmc_b(st, o+3) == 108 && gmc_b(st, o+4) == 115 && gmc_b(st, o+5) == 47 &&
   gmc_b(st, o+6) == 99 && gmc_b(st, o+7) == 97 && gmc_b(st, o+8) == 108 && gmc_b(st, o+9) == 108) ? 1 : 0;

fn gmc_match_name_key(st:int, p:int, endp:int) -> int =
  p + 7 > endp ? 0 :
  (gmc_b(st, p) == 34 && gmc_b(st, p+1) == 110 && gmc_b(st, p+2) == 97 &&
   gmc_b(st, p+3) == 109 && gmc_b(st, p+4) == 101 && gmc_b(st, p+5) == 34 &&
   gmc_b(st, p+6) == 58) ?
    (let q = (p + 7 < endp && gmc_b(st, p+7) == 32) ? (p + 8) : (p + 7) in
     (q < endp && gmc_b(st, q) == 34) ? (q + 1) : 0) :
  0;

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

fn gmc_tool_eq_doctor(st:int) -> int =
  let o = gmc_get(st, 13) in let l = gmc_get(st, 14) in
  (l == 9 && gmc_b(st, o) == 103 && gmc_b(st, o+1) == 115 && gmc_b(st, o+2) == 95 &&
   gmc_b(st, o+3) == 100 && gmc_b(st, o+4) == 111 && gmc_b(st, o+5) == 99 &&
   gmc_b(st, o+6) == 116 && gmc_b(st, o+7) == 111 && gmc_b(st, o+8) == 114) ? 1 : 0;

fn gmc_tool_eq_check(st:int) -> int =
  let o = gmc_get(st, 13) in let l = gmc_get(st, 14) in
  (l == 8 && gmc_b(st, o) == 103 && gmc_b(st, o+1) == 115 && gmc_b(st, o+2) == 95 &&
   gmc_b(st, o+3) == 99 && gmc_b(st, o+4) == 104 && gmc_b(st, o+5) == 101 &&
   gmc_b(st, o+6) == 99 && gmc_b(st, o+7) == 107) ? 1 : 0;

fn gmc_tool_eq_build(st:int) -> int =
  let o = gmc_get(st, 13) in let l = gmc_get(st, 14) in
  (l == 8 && gmc_b(st, o) == 103 && gmc_b(st, o+1) == 115 && gmc_b(st, o+2) == 95 &&
   gmc_b(st, o+3) == 98 && gmc_b(st, o+4) == 117 && gmc_b(st, o+5) == 105 &&
   gmc_b(st, o+6) == 108 && gmc_b(st, o+7) == 100) ? 1 : 0;

fn gmc_tool_eq_sym(st:int) -> int =
  let o = gmc_get(st, 13) in let l = gmc_get(st, 14) in
  (l == 12 && gmc_b(st, o) == 103 && gmc_b(st, o+1) == 115 && gmc_b(st, o+2) == 95 &&
   gmc_b(st, o+3) == 115 && gmc_b(st, o+4) == 121 && gmc_b(st, o+5) == 109 &&
   gmc_b(st, o+6) == 95 && gmc_b(st, o+7) == 113 && gmc_b(st, o+8) == 117 &&
   gmc_b(st, o+9) == 101 && gmc_b(st, o+10) == 114 && gmc_b(st, o+11) == 121) ? 1 : 0;

fn gmc_emit_err_params(st:int) -> int =
  // {"jsonrpc":"2.0","id":<id>,"error":{"code":-32602,"message":"Invalid params"}}

  let s0 = gmc_emit_jsonrpc_pfx(st) in
  let s1 = gmc_emit_id_or_null(s0) in
  let s2 = gmc_o4(s1, 44, 34, 101, 114) in
  let s3 = gmc_o4(s2, 114, 111, 114, 34) in
  let s4 = gmc_o4(s3, 58, 123, 34, 99) in
  let s5 = gmc_o4(s4, 111, 100, 101, 34) in
  let s6 = gmc_o4(s5, 58, 45, 51, 50) in
  let s7 = gmc_o4(s6, 54, 48, 50, 44) in
  let s8 = gmc_o4(s7, 34, 109, 101, 115) in
  let s9 = gmc_o4(s8, 115, 97, 103, 101) in
  let s10 = gmc_o4(s9, 34, 58, 34, 73) in
  let s11 = gmc_o4(s10, 110, 118, 97, 108) in
  let s12 = gmc_o4(s11, 105, 100, 32, 112) in
  let s13 = gmc_o4(s12, 97, 114, 97, 109) in
  let s14 = gmc_o4(s13, 115, 34, 125, 125) in gmc_oc(s14, 10);

fn gmc_emit_tool_ok_pfx(st:int) -> int =
  // {"jsonrpc":"2.0","id":<id>,"result":{"content":[{"type":"text","text":"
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

fn gmc_emit_tool_ok_sfx(st:int) -> int =
  // "}]}}

  let s1 = gmc_o4(st, 34, 125, 93, 125) in
  gmc_o2(s1, 125, 10);

// Replaced below gmc_put_flag_doctor so GS sees all forward-declared helpers.

// Write "/srv/projects/gs-code/selfhost-pure-gs/bin/gs_driver_p3.elf\0" at base+off
fn gmc_put_driver_path(st:int, off:int) -> int =
  let p0 = gmc_wr_b(st, off + 0, 47) in let p1 = gmc_wr_b(p0, off + 1, 115) in
  let p2 = gmc_wr_b(p1, off + 2, 114) in let p3 = gmc_wr_b(p2, off + 3, 118) in
  let p4 = gmc_wr_b(p3, off + 4, 47) in let p5 = gmc_wr_b(p4, off + 5, 112) in
  let p6 = gmc_wr_b(p5, off + 6, 114) in let p7 = gmc_wr_b(p6, off + 7, 111) in
  let p8 = gmc_wr_b(p7, off + 8, 106) in let p9 = gmc_wr_b(p8, off + 9, 101) in
  let p10 = gmc_wr_b(p9, off + 10, 99) in let p11 = gmc_wr_b(p10, off + 11, 116) in
  let p12 = gmc_wr_b(p11, off + 12, 115) in let p13 = gmc_wr_b(p12, off + 13, 47) in
  let p14 = gmc_wr_b(p13, off + 14, 103) in let p15 = gmc_wr_b(p14, off + 15, 115) in
  let p16 = gmc_wr_b(p15, off + 16, 45) in let p17 = gmc_wr_b(p16, off + 17, 99) in
  let p18 = gmc_wr_b(p17, off + 18, 111) in let p19 = gmc_wr_b(p18, off + 19, 100) in
  let p20 = gmc_wr_b(p19, off + 20, 101) in let p21 = gmc_wr_b(p20, off + 21, 47) in
  let p22 = gmc_wr_b(p21, off + 22, 115) in let p23 = gmc_wr_b(p22, off + 23, 101) in
  let p24 = gmc_wr_b(p23, off + 24, 108) in let p25 = gmc_wr_b(p24, off + 25, 102) in
  let p26 = gmc_wr_b(p25, off + 26, 104) in let p27 = gmc_wr_b(p26, off + 27, 111) in
  let p28 = gmc_wr_b(p27, off + 28, 115) in let p29 = gmc_wr_b(p28, off + 29, 116) in
  let p30 = gmc_wr_b(p29, off + 30, 45) in let p31 = gmc_wr_b(p30, off + 31, 112) in
  let p32 = gmc_wr_b(p31, off + 32, 117) in let p33 = gmc_wr_b(p32, off + 33, 114) in
  let p34 = gmc_wr_b(p33, off + 34, 101) in let p35 = gmc_wr_b(p34, off + 35, 45) in
  let p36 = gmc_wr_b(p35, off + 36, 103) in let p37 = gmc_wr_b(p36, off + 37, 115) in
  let p38 = gmc_wr_b(p37, off + 38, 47) in let p39 = gmc_wr_b(p38, off + 39, 98) in
  let p40 = gmc_wr_b(p39, off + 40, 105) in let p41 = gmc_wr_b(p40, off + 41, 110) in
  let p42 = gmc_wr_b(p41, off + 42, 47) in let p43 = gmc_wr_b(p42, off + 43, 103) in
  let p44 = gmc_wr_b(p43, off + 44, 115) in let p45 = gmc_wr_b(p44, off + 45, 95) in
  let p46 = gmc_wr_b(p45, off + 46, 100) in let p47 = gmc_wr_b(p46, off + 47, 114) in
  let p48 = gmc_wr_b(p47, off + 48, 105) in let p49 = gmc_wr_b(p48, off + 49, 118) in
  let p50 = gmc_wr_b(p49, off + 50, 101) in let p51 = gmc_wr_b(p50, off + 51, 114) in
  let p52 = gmc_wr_b(p51, off + 52, 95) in let p53 = gmc_wr_b(p52, off + 53, 112) in
  let p54 = gmc_wr_b(p53, off + 54, 51) in let p55 = gmc_wr_b(p54, off + 55, 46) in
  let p56 = gmc_wr_b(p55, off + 56, 101) in let p57 = gmc_wr_b(p56, off + 57, 108) in
  let p58 = gmc_wr_b(p57, off + 58, 102) in gmc_wr_b(p58, off + 59, 0);

// Syscall wrappers (namespaced gmc_* to keep STD_DUPLICATE_FNS=0)
effect(read) fn gmc_fx_read(fd:int, buf:int, n:int) -> int = sys_read(fd, buf, n);
effect(write) fn gmc_fx_write(fd:int, buf:int, n:int) -> int = sys_write(fd, buf, n);
effect(openat) fn gmc_fx_openat(dirfd:int, p:int, flags:int, mode:int) -> int = sys_openat(dirfd, p, flags, mode);
effect(close) fn gmc_fx_close(fd:int) -> int = sys_close(fd);
effect(dup2) fn gmc_fx_dup2(o:int, n:int) -> int = sys_dup2(o, n);
effect(fork) fn gmc_fx_fork() -> int = sys_fork();
effect(execve) fn gmc_fx_execve(p:int, av:int, ep:int) -> int = sys_execve(p, av, ep);
effect(exit_group) fn gmc_fx_exit(c:int) -> int = sys_exit(c);
effect(wait4) fn gmc_fx_wait4(pid:int, st:int, opt:int, ru:int) -> int = sys_wait4(pid, st, opt, ru);
effect(pipe2) fn gmc_fx_pipe2(fds:int, fl:int) -> int = sys_pipe2(fds, fl);
effect(kill) fn gmc_fx_kill(pid:int, sig:int) -> int = sys_kill(pid, sig);
effect(nanosleep) fn gmc_fx_nanosleep(req:int, rem:int) -> int = sys_nanosleep(req, rem);

// JSON-escape one byte from capture buffer (st+141024) into output buffer
fn gmc_emit_esc_byte(st:int, b:int) -> int =
  b == 34 ? gmc_o2(st, 92, 34) :
  b == 92 ? gmc_o2(st, 92, 92) :
  b == 10 ? gmc_o2(st, 92, 110) :
  b == 13 ? gmc_o2(st, 92, 114) :
  b == 9  ? gmc_o2(st, 92, 116) :
  b < 32  ? gmc_oc(st, 32) :
  gmc_oc(st, b);

fn gmc_emit_cap_step(st:int, i:int, cap_len:int) -> int =
  i >= cap_len ? st :
  let b = gmc_ub(st, 141024 + i) in
  gmc_emit_esc_byte(st, b);

// Drain child pipe read fd (slot 17) into st+141024 up to 4096 bytes
effect(read, mmap)
fn gmc_cap_drain_step(acc:int, i:int, st:int) -> int =
  let eof = gmc_get(st, 16) in
  eof != 0 ? acc :
  acc >= 4096 ? (let u = gmc_set(st, 16, 1) in acc + (u & 0)) :
  let fd = gmc_get(st, 17) in
  let r = gmc_fx_read(fd, st + 141024 + acc, 4096 - acc) in
  r <= 0 ? (let u = gmc_set(st, 16, 1) in acc + (u & 0)) :
  acc + r;

// Bounded wait4(WNOHANG) + nanosleep(10ms) + kill(SIGKILL) watchdog (reusing std/exec.gs pattern)
// slots: 23=timed_out, 24=child_pid, 25=done(0/1/2), 26=max_ticks
effect(wait4, kill, nanosleep, mmap)
fn gmc_watch_step(st:int, i:int, unused:int) -> int =
  let done = gmc_get(st, 25) in
  done != 0 ? st :
  let pid = gmc_get(st, 24) in
  let w = gmc_fx_wait4(pid, st + 140656, 1, 0) in
  (w == pid || w < 0) ? gmc_set(st, 25, 1) :
  let mx = gmc_get(st, 26) in
  i + 1 >= mx ?
    (let k = gmc_fx_kill(pid, 9) in
     let w2 = gmc_fx_wait4(pid, st + 140656 + (k & 0), 0, 0) in
     let s1 = gmc_set(st + (w2 & 0), 25, 2) in
     gmc_set(s1, 23, 1)) :
    (let t0 = gmc_wr64(st, 140672, 0) in
     let t1 = gmc_wr64(t0, 140680, 10000000) in
     let sl = gmc_fx_nanosleep(t1 + 140672, 0) in
     t1 + (sl & 0));

// Fork + pipe2 + dup2 + execve gs_driver_p3.elf with bounded timeout_ms
effect(pipe2, fork, dup2, close, execve, exit_group, read, wait4, kill, nanosleep, mmap)
fn gmc_capture_driver3(st:int, flag_ptr:int, a1:int, a2:int, timeout_ms:int) -> int =
  let d = gmc_put_driver_path(st, 140000) in
  let av0 = gmc_wr64(d, 140512, st + 140000) in
  let av1 = gmc_wr64(av0, 140520, flag_ptr) in
  let av2 = gmc_wr64(av1, 140528, a1) in
  let av3 = gmc_wr64(av2, 140536, a2) in
  let av4 = gmc_wr64(av3, 140544, 0) in
  let ep0 = gmc_wr64(av4, 140608, 0) in
  let p_rc = gmc_fx_pipe2(ep0 + 140640, 0) in
  p_rc != 0 ? (let s1 = gmc_set(ep0, 15, 0) in let s2 = gmc_set(s1, 23, 0) in gmc_set(s2, 18, 125)) :
  let r_fd = gmc_rd32(ep0, 140640) & 4294967295 in
  let w_fd = gmc_rd32(ep0, 140644) & 4294967295 in
  let pid = gmc_fx_fork() in
  pid < 0 ?
    (let c1 = gmc_fx_close(r_fd) in
     let c2 = gmc_fx_close(w_fd + (c1 & 0)) in
     let s1 = gmc_set(ep0 + (c2 & 0), 15, 0) in
     let s2 = gmc_set(s1, 23, 0) in
     gmc_set(s2, 18, 126)) :
  pid == 0 ?
    (let d1 = gmc_fx_dup2(w_fd, 1) in
     let d2 = gmc_fx_dup2(w_fd, 2) in
     let c1 = gmc_fx_close(r_fd) in
     let c2 = gmc_fx_close(w_fd) in
     let ex = gmc_fx_execve(ep0 + 140000, ep0 + 140512, ep0 + 140608 + ((d1 + d2 + c1 + c2) & 0)) in
     gmc_fx_exit(127 + (ex & 0))) :
    (let cw = gmc_fx_close(w_fd) in
     let ticks = timeout_ms <= 0 ? 500 : (timeout_ms / 10) in
     let s0 = gmc_set(ep0 + (cw & 0), 23, 0) in
     let s1 = gmc_set(s0, 24, pid) in
     let s2 = gmc_set(s1, 25, 0) in
     let s3 = gmc_set(s2, 26, ticks < 1 ? 1 : ticks) in
     let s4 = iterate(gmc_watch_step, 500, s3, 0) in
     let s5 = gmc_set(s4, 16, gmc_get(s4, 23)) in
     let s6 = gmc_set(s5, 17, r_fd) in
     let clen = iterate(gmc_cap_drain_step, 32, 0, s6) in
     let cr = gmc_fx_close(r_fd) in
     let to = gmc_get(s6 + (cr & 0), 23) in
     let ws = gmc_rd32(s6, 140656) in
     let code = to == 1 ? 124 : ((ws & 127) == 0 ? ((ws >> 8) & 255) : (128 + (ws & 127))) in
     let s7 = gmc_set(s6, 15, clen) in
     gmc_set(s7, 18, code));

// Helper string writers into scratch area (140160..140480)
fn gmc_put_repo_path(st:int, off:int) -> int =
  // "/srv/projects/gs-code\0"
  let p0 = gmc_wr_b(st, off+0, 47) in let p1 = gmc_wr_b(p0, off+1, 115) in
  let p2 = gmc_wr_b(p1, off+2, 114) in let p3 = gmc_wr_b(p2, off+3, 118) in
  let p4 = gmc_wr_b(p3, off+4, 47) in let p5 = gmc_wr_b(p4, off+5, 112) in
  let p6 = gmc_wr_b(p5, off+6, 114) in let p7 = gmc_wr_b(p6, off+7, 111) in
  let p8 = gmc_wr_b(p7, off+8, 106) in let p9 = gmc_wr_b(p8, off+9, 101) in
  let p10 = gmc_wr_b(p9, off+10, 99) in let p11 = gmc_wr_b(p10, off+11, 116) in
  let p12 = gmc_wr_b(p11, off+12, 115) in let p13 = gmc_wr_b(p12, off+13, 47) in
  let p14 = gmc_wr_b(p13, off+14, 103) in let p15 = gmc_wr_b(p14, off+15, 115) in
  let p16 = gmc_wr_b(p15, off+16, 45) in let p17 = gmc_wr_b(p16, off+17, 99) in
  let p18 = gmc_wr_b(p17, off+18, 111) in let p19 = gmc_wr_b(p18, off+19, 100) in
  let p20 = gmc_wr_b(p19, off+20, 101) in gmc_wr_b(p20, off+21, 0);

fn gmc_put_seed_path(st:int, off:int) -> int =
  // "/srv/projects/gs-code/bootstrap/gs-seed.x86_64.elf\0"
  let p0 = gmc_put_repo_path(st, off) in
  let p1 = gmc_wr_b(p0, off+21, 47) in let p2 = gmc_wr_b(p1, off+22, 98) in
  let p3 = gmc_wr_b(p2, off+23, 111) in let p4 = gmc_wr_b(p3, off+24, 111) in
  let p5 = gmc_wr_b(p4, off+25, 116) in let p6 = gmc_wr_b(p5, off+26, 115) in
  let p7 = gmc_wr_b(p6, off+27, 116) in let p8 = gmc_wr_b(p7, off+28, 114) in
  let p9 = gmc_wr_b(p8, off+29, 97) in let p10 = gmc_wr_b(p9, off+30, 112) in
  let p11 = gmc_wr_b(p10, off+31, 47) in let p12 = gmc_wr_b(p11, off+32, 103) in
  let p13 = gmc_wr_b(p12, off+33, 115) in let p14 = gmc_wr_b(p13, off+34, 45) in
  let p15 = gmc_wr_b(p14, off+35, 115) in let p16 = gmc_wr_b(p15, off+36, 101) in
  let p17 = gmc_wr_b(p16, off+37, 101) in let p18 = gmc_wr_b(p17, off+38, 100) in
  let p19 = gmc_wr_b(p18, off+39, 46) in let p20 = gmc_wr_b(p19, off+40, 120) in
  let p21 = gmc_wr_b(p20, off+41, 56) in let p22 = gmc_wr_b(p21, off+42, 54) in
  let p23 = gmc_wr_b(p22, off+43, 95) in let p24 = gmc_wr_b(p23, off+44, 54) in
  let p25 = gmc_wr_b(p24, off+45, 52) in let p26 = gmc_wr_b(p25, off+46, 46) in
  let p27 = gmc_wr_b(p26, off+47, 101) in let p28 = gmc_wr_b(p27, off+48, 108) in
  let p29 = gmc_wr_b(p28, off+49, 102) in gmc_wr_b(p29, off+50, 0);

fn gmc_put_io_contract_path(st:int, off:int) -> int =
  // "std/io_contract.gs\0"
  let p0 = gmc_wr_b(st, off+0, 115) in let p1 = gmc_wr_b(p0, off+1, 116) in
  let p2 = gmc_wr_b(p1, off+2, 100) in let p3 = gmc_wr_b(p2, off+3, 47) in
  let p4 = gmc_wr_b(p3, off+4, 105) in let p5 = gmc_wr_b(p4, off+5, 111) in
  let p6 = gmc_wr_b(p5, off+6, 95) in let p7 = gmc_wr_b(p6, off+7, 99) in
  let p8 = gmc_wr_b(p7, off+8, 111) in let p9 = gmc_wr_b(p8, off+9, 110) in
  let p10 = gmc_wr_b(p9, off+10, 116) in let p11 = gmc_wr_b(p10, off+11, 114) in
  let p12 = gmc_wr_b(p11, off+12, 97) in let p13 = gmc_wr_b(p12, off+13, 99) in
  let p14 = gmc_wr_b(p13, off+14, 116) in let p15 = gmc_wr_b(p14, off+15, 46) in
  let p16 = gmc_wr_b(p15, off+16, 103) in let p17 = gmc_wr_b(p16, off+17, 115) in
  gmc_wr_b(p17, off+18, 0);

fn gmc_put_sym_name(st:int, off:int) -> int =
  // "io_valid_fd\0"
  let p0 = gmc_wr_b(st, off+0, 105) in let p1 = gmc_wr_b(p0, off+1, 111) in
  let p2 = gmc_wr_b(p1, off+2, 95) in let p3 = gmc_wr_b(p2, off+3, 118) in
  let p4 = gmc_wr_b(p3, off+4, 97) in let p5 = gmc_wr_b(p4, off+5, 108) in
  let p6 = gmc_wr_b(p5, off+6, 105) in let p7 = gmc_wr_b(p6, off+7, 100) in
  let p8 = gmc_wr_b(p7, off+8, 95) in let p9 = gmc_wr_b(p8, off+9, 102) in
  let p10 = gmc_wr_b(p9, off+10, 100) in gmc_wr_b(p10, off+11, 0);

fn gmc_put_tmp_out_elf(st:int, off:int) -> int =
  // "/tmp/gs_mcp_build.elf\0"
  let p0 = gmc_wr_b(st, off+0, 47) in let p1 = gmc_wr_b(p0, off+1, 116) in
  let p2 = gmc_wr_b(p1, off+2, 109) in let p3 = gmc_wr_b(p2, off+3, 112) in
  let p4 = gmc_wr_b(p3, off+4, 47) in let p5 = gmc_wr_b(p4, off+5, 103) in
  let p6 = gmc_wr_b(p5, off+6, 115) in let p7 = gmc_wr_b(p6, off+7, 95) in
  let p8 = gmc_wr_b(p7, off+8, 109) in let p9 = gmc_wr_b(p8, off+9, 99) in
  let p10 = gmc_wr_b(p9, off+10, 112) in let p11 = gmc_wr_b(p10, off+11, 95) in
  let p12 = gmc_wr_b(p11, off+12, 98) in let p13 = gmc_wr_b(p12, off+13, 117) in
  let p14 = gmc_wr_b(p13, off+14, 105) in let p15 = gmc_wr_b(p14, off+15, 108) in
  let p16 = gmc_wr_b(p15, off+16, 100) in let p17 = gmc_wr_b(p16, off+17, 46) in
  let p18 = gmc_wr_b(p17, off+18, 101) in let p19 = gmc_wr_b(p18, off+19, 108) in
  let p20 = gmc_wr_b(p19, off+20, 102) in gmc_wr_b(p20, off+21, 0);

// execve gs_driver_p3.elf with (flag_ptr, arg1, arg2, 0) at scratch 140000..141023
effect(execve, exit_group)
fn gmc_exec_driver3(st:int, flag_ptr:int, a1:int, a2:int) -> int =
  let d = gmc_put_driver_path(st, 140000) in
  let av0 = gmc_wr64(d, 140512, st + 140000) in
  let av1 = gmc_wr64(av0, 140520, flag_ptr) in
  let av2 = gmc_wr64(av1, 140528, a1) in
  let av3 = gmc_wr64(av2, 140536, a2) in
  let av4 = gmc_wr64(av3, 140544, 0) in
  let ep0 = gmc_wr64(av4, 140608, 0) in
  let rc = gmc_fx_execve(ep0 + 140000, ep0 + 140512, ep0 + 140608) in
  gmc_fx_exit(rc < 0 ? 127 : 0);

// Direct execve for `gs run <elf> [arg]`
effect(execve, exit_group)
fn gmc_exec_direct(st:int, bin_ptr:int, a1:int) -> int =
  let av0 = gmc_wr64(st, 140512, bin_ptr) in
  let av1 = gmc_wr64(av0, 140520, a1) in
  let av2 = gmc_wr64(av1, 140528, 0) in
  let ep0 = gmc_wr64(av2, 140608, 0) in
  let rc = gmc_fx_execve(bin_ptr, ep0 + 140512, ep0 + 140608) in
  gmc_fx_exit(rc < 0 ? 127 : 0);

fn gmc_put_flag_check(st:int, off:int) -> int =
  // "--check-elf64\0"
  let p0 = gmc_wr_b(st, off, 45) in let p1 = gmc_wr_b(p0, off+1, 45) in
  let p2 = gmc_wr_b(p1, off+2, 99) in let p3 = gmc_wr_b(p2, off+3, 104) in
  let p4 = gmc_wr_b(p3, off+4, 101) in let p5 = gmc_wr_b(p4, off+5, 99) in
  let p6 = gmc_wr_b(p5, off+6, 107) in let p7 = gmc_wr_b(p6, off+7, 45) in
  let p8 = gmc_wr_b(p7, off+8, 101) in let p9 = gmc_wr_b(p8, off+9, 108) in
  let p10 = gmc_wr_b(p9, off+10, 102) in let p11 = gmc_wr_b(p10, off+11, 54) in
  let p12 = gmc_wr_b(p11, off+12, 52) in gmc_wr_b(p12, off+13, 0);

fn gmc_put_flag_query(st:int, off:int) -> int =
  // "query\0"
  let p0 = gmc_wr_b(st, off, 113) in let p1 = gmc_wr_b(p0, off+1, 117) in
  let p2 = gmc_wr_b(p1, off+2, 101) in let p3 = gmc_wr_b(p2, off+3, 114) in
  let p4 = gmc_wr_b(p3, off+4, 121) in gmc_wr_b(p4, off+5, 0);

fn gmc_put_flag_build(st:int, off:int) -> int =
  // "--det-compile\0"
  let p0 = gmc_wr_b(st, off, 45) in let p1 = gmc_wr_b(p0, off+1, 45) in
  let p2 = gmc_wr_b(p1, off+2, 100) in let p3 = gmc_wr_b(p2, off+3, 101) in
  let p4 = gmc_wr_b(p3, off+4, 116) in let p5 = gmc_wr_b(p4, off+5, 45) in
  let p6 = gmc_wr_b(p5, off+6, 99) in let p7 = gmc_wr_b(p6, off+7, 111) in
  let p8 = gmc_wr_b(p7, off+8, 109) in let p9 = gmc_wr_b(p8, off+9, 112) in
  let p10 = gmc_wr_b(p9, off+10, 105) in let p11 = gmc_wr_b(p10, off+11, 108) in
  let p12 = gmc_wr_b(p11, off+12, 101) in gmc_wr_b(p12, off+13, 0);

fn gmc_put_flag_doctor(st:int, off:int) -> int =
  // "--doctor\0"
  let p0 = gmc_wr_b(st, off, 45) in let p1 = gmc_wr_b(p0, off+1, 45) in
  let p2 = gmc_wr_b(p1, off+2, 100) in let p3 = gmc_wr_b(p2, off+3, 111) in
  let p4 = gmc_wr_b(p3, off+4, 99) in let p5 = gmc_wr_b(p4, off+5, 116) in
  let p6 = gmc_wr_b(p5, off+6, 111) in let p7 = gmc_wr_b(p6, off+7, 114) in
  gmc_wr_b(p7, off+8, 0);

// Dynamic JSON argument string extractors ("path", "symbol", "out")
// Copies matched value (up to 192 B) + NUL into st+dst_off using slot 11=src_start, 27=dst_off
fn gmc_copy_qstr_step(acc:int, i:int, st:int) -> int =
  acc < 0 ? acc :
  let src = gmc_get(st, 11) in
  let dst = gmc_get(st, 27) in
  let ch = gmc_b(st, src + i) in
  (ch == 34 || ch == 0 || i >= 191) ?
    (let u = gmc_wr_b(st, dst + i, 0) in (0 - 1 - i) + (u & 0)) :
    (let u = gmc_wr_b(st, dst + i, ch) in i + 1 + (u & 0));

fn gmc_match_path_key(st:int, p:int, endp:int) -> int =
  p + 7 > endp ? 0 :
  (gmc_b(st, p) == 34 && gmc_b(st, p+1) == 112 && gmc_b(st, p+2) == 97 &&
   gmc_b(st, p+3) == 116 && gmc_b(st, p+4) == 104 && gmc_b(st, p+5) == 34 &&
   gmc_b(st, p+6) == 58) ?
    (let q = (p + 7 < endp && gmc_b(st, p+7) == 32) ? (p + 8) : (p + 7) in
     (q < endp && gmc_b(st, q) == 34) ? (q + 1) : 0) : 0;

fn gmc_match_symbol_key(st:int, p:int, endp:int) -> int =
  p + 9 > endp ? 0 :
  (gmc_b(st, p) == 34 && gmc_b(st, p+1) == 115 && gmc_b(st, p+2) == 121 &&
   gmc_b(st, p+3) == 109 && gmc_b(st, p+4) == 98 && gmc_b(st, p+5) == 111 &&
   gmc_b(st, p+6) == 108 && gmc_b(st, p+7) == 34 && gmc_b(st, p+8) == 58) ?
    (let q = (p + 9 < endp && gmc_b(st, p+9) == 32) ? (p + 10) : (p + 9) in
     (q < endp && gmc_b(st, q) == 34) ? (q + 1) : 0) : 0;

fn gmc_match_out_key(st:int, p:int, endp:int) -> int =
  p + 6 > endp ? 0 :
  (gmc_b(st, p) == 34 && gmc_b(st, p+1) == 111 && gmc_b(st, p+2) == 117 &&
   gmc_b(st, p+3) == 116 && gmc_b(st, p+4) == 34 && gmc_b(st, p+5) == 58) ?
    (let q = (p + 6 < endp && gmc_b(st, p+6) == 32) ? (p + 7) : (p + 6) in
     (q < endp && gmc_b(st, q) == 34) ? (q + 1) : 0) : 0;

fn gmc_find_path_step(found:int, i:int, st:int) -> int =
  found != 0 ? found :
  let loff = gmc_get(st, 3) in let llen = gmc_get(st, 4) in
  let v = gmc_match_path_key(st, loff + i, loff + llen) in
  v == 0 ? 0 :
  let s0 = gmc_set(st, 11, v) in
  let s1 = gmc_set(s0, 27, 145120) in
  let c = iterate(gmc_copy_qstr_step, 192, 0, s1) in
  1 + (c & 0);

fn gmc_find_symbol_step(found:int, i:int, st:int) -> int =
  found != 0 ? found :
  let loff = gmc_get(st, 3) in let llen = gmc_get(st, 4) in
  let v = gmc_match_symbol_key(st, loff + i, loff + llen) in
  v == 0 ? 0 :
  let s0 = gmc_set(st, 11, v) in
  let s1 = gmc_set(s0, 27, 145376) in
  let c = iterate(gmc_copy_qstr_step, 192, 0, s1) in
  1 + (c & 0);

fn gmc_find_out_step(found:int, i:int, st:int) -> int =
  found != 0 ? found :
  let loff = gmc_get(st, 3) in let llen = gmc_get(st, 4) in
  let v = gmc_match_out_key(st, loff + i, loff + llen) in
  v == 0 ? 0 :
  let s0 = gmc_set(st, 11, v) in
  let s1 = gmc_set(s0, 27, 145632) in
  let c = iterate(gmc_copy_qstr_step, 192, 0, s1) in
  1 + (c & 0);

fn gmc_emit_cap_response(st:int) -> int =
  let clen = gmc_get(st, 15) in
  let to = gmc_get(st, 23) in
  let s0 = gmc_emit_tool_ok_pfx(st) in
  let s1 = to == 1 ?
    (let t1 = gmc_o4(s0, 84, 73, 77, 69) in
     let t2 = gmc_o4(t1, 79, 85, 84, 95) in
     let t3 = gmc_o4(t2, 50, 48, 48, 48) in
     gmc_o3(t3, 77, 83, 32)) : s0 in
  let s2 = iterate(gmc_emit_cap_step, clen, s1, clen) in
  gmc_emit_tool_ok_sfx(s2);

effect(pipe2, fork, dup2, close, execve, exit_group, read, wait4, kill, nanosleep, mmap)
fn gmc_handle_tools_call(st:int, tlen:int) -> int =
  let has_name = iterate(gmc_find_name_step, tlen, 0, st) in
  has_name == 0 ? gmc_emit_err_params(st) :
  let has_path = iterate(gmc_find_path_step, tlen, 0, st) in
  let has_sym = iterate(gmc_find_symbol_step, tlen, 0, st) in
  let has_out = iterate(gmc_find_out_step, tlen, 0, st) in
  gmc_tool_eq_doctor(st) == 1 ?
    (let s0 = gmc_put_flag_doctor(st, 140128) in
     let s1 = has_path == 1 ? s0 : gmc_put_repo_path(s0, 140160) in
     let p_arg = has_path == 1 ? (s1 + 145120) : (s1 + 140160) in
     let s2 = gmc_capture_driver3(s1, s1 + 140128, p_arg, 0, 2000) in
     gmc_emit_cap_response(s2)) :
  gmc_tool_eq_check(st) == 1 ?
    (let s0 = gmc_put_flag_check(st, 140128) in
     let s1 = has_path == 1 ? s0 : gmc_put_seed_path(s0, 140160) in
     let p_arg = has_path == 1 ? (s1 + 145120) : (s1 + 140160) in
     let s2 = gmc_capture_driver3(s1, s1 + 140128, p_arg, 0, 5000) in
     gmc_emit_cap_response(s2)) :
  gmc_tool_eq_sym(st) == 1 ?
    (let s0 = gmc_put_flag_query(st, 140128) in
     let s1 = has_path == 1 ? s0 : gmc_put_io_contract_path(s0, 140160) in
     let s2 = has_sym == 1 ? s1 : gmc_put_sym_name(s1, 140224) in
     let p_arg = has_path == 1 ? (s2 + 145120) : (s2 + 140160) in
     let sym_arg = has_sym == 1 ? (s2 + 145376) : (s2 + 140224) in
     let s3 = gmc_capture_driver3(s2, s2 + 140128, p_arg, sym_arg, 5000) in
     gmc_emit_cap_response(s3)) :
  gmc_tool_eq_build(st) == 1 ?
    (let s0 = gmc_put_flag_build(st, 140128) in
     let s1 = has_path == 1 ? s0 : gmc_put_io_contract_path(s0, 140160) in
     let s2 = has_out == 1 ? s1 : gmc_put_tmp_out_elf(s1, 140224) in
     let p_arg = has_path == 1 ? (s2 + 145120) : (s2 + 140160) in
     let out_arg = has_out == 1 ? (s2 + 145632) : (s2 + 140224) in
     let s3 = gmc_capture_driver3(s2, s2 + 140128, p_arg, out_arg, 5000) in
     gmc_emit_cap_response(s3)) :
  gmc_emit_err_params(st);

effect(pipe2, fork, dup2, close, execve, exit_group, read, wait4, kill, nanosleep, mmap)
fn gmc_handle_line(st:int, loff:int, llen:int) -> int =
  let s0 = gmc_set(st, 3, loff) in
  let s1 = gmc_set(s0, 4, llen) in
  let s2 = gmc_set(s1, 6, 0) in
  let s3 = gmc_set(s2, 7, 0) in
  let s4 = gmc_set(s3, 8, 0) in
  let s5 = gmc_set(s4, 9, 0) in
  let s6 = gmc_set(s5, 10, 0) in
  let ts = iterate(gmc_trim_start_step, llen, 0, s6) in
  let te = iterate(gmc_trim_end_step, llen, llen, s6) in
  te <= ts ? s6 :
  let tlen = te - ts in
  let s7 = gmc_set(s6, 3, loff + ts) in
  let s8 = gmc_set(s7, 4, tlen) in
  let first = gmc_b(s8, loff + ts) in
  let last = gmc_b(s8, loff + te - 1) in
  let bal = iterate(gmc_brace_step, tlen, 0, s8) in
  (first != 123 || last != 125 || bal != 0) ? gmc_emit_err_parse(s8) :
  let has_id = iterate(gmc_find_id_step, tlen, 0, s8) in
  let has_meth = iterate(gmc_find_method_step, tlen, 0, s8) in
  let has_jrpc = iterate(gmc_find_jsonrpc_step, tlen, 0, s8) in
  (has_jrpc == 0 || has_meth == 0) ? gmc_emit_err_invalid(s8) :
  (has_id == 0 && gmc_meth_is_notif(s8) == 1) ? s8 :
  (has_id == 0) ? gmc_emit_err_invalid(s8) :
  gmc_meth_is_init(s8) == 1 ? gmc_emit_init(s8) :
  gmc_meth_is_ping(s8) == 1 ? gmc_emit_ping(s8) :
  gmc_meth_is_tools_list(s8) == 1 ? gmc_emit_tools_list(s8) :
  gmc_meth_is_res_list(s8) == 1 ? gmc_emit_resources_list(s8) :
  gmc_meth_is_tools_call(s8) == 1 ? gmc_handle_tools_call(s8, tlen) :
  gmc_emit_err_method(s8);

// ---- Input reading & line splitting ----
effect(read)
fn gmc_read_step(acc:int, i:int, st:int) -> int =
  let done = gmc_get(st, 5) in
  done != 0 ? acc :
  acc >= 65500 ? (let u = gmc_set(st, 5, 1) in acc + (u & 0)) :
  let n = sys_read(0, st + 4096 + acc, 65500 - acc) in
  n <= 0 ? (let u = gmc_set(st, 5, 1) in acc + (u & 0)) :
  acc + n;

fn gmc_find_nl_step(found:int, i:int, st:int) -> int =
  found >= 0 ? found :
  let pos = gmc_get(st, 2) in
  let total = gmc_get(st, 1) in
  pos + i >= total ? (pos + i) :
  gmc_b(st, pos + i) == 10 ? (pos + i) : (0 - 1);

effect(pipe2, fork, dup2, close, execve, exit_group, read, wait4, kill, nanosleep, mmap)
fn gmc_line_loop_step(acc:int, i:int, st:int) -> int =
  let pos = gmc_get(st, 2) in
  let total = gmc_get(st, 1) in
  pos >= total ? acc :
  let rem = total - pos in
  let nl = iterate(gmc_find_nl_step, rem, 0 - 1, st) in
  let endp = nl < 0 ? total : nl in
  let llen = endp - pos in
  let s1 = gmc_handle_line(st, pos, llen) in
  let nextp = (endp < total && gmc_b(s1, endp) == 10) ? (endp + 1) : endp in
  let s2 = gmc_set(s1, 2, nextp) in
  acc + 1 + (s2 & 0);

// ---- Non-mcp command emitters ----
fn gmc_emit_cmd_ok(st:int, cmd_ptr:int, slot:int) -> int =
  // {"ok":true,"cmd":"<name>","slot":<id>,"mode":"native_zero_libc"}\n
  let s1 = gmc_o4(st, 123, 34, 111, 107) in
  let s2 = gmc_o4(s1, 34, 58, 116, 114) in
  let s3 = gmc_o4(s2, 117, 101, 44, 34) in
  let s4 = gmc_o4(s3, 99, 109, 100, 34) in
  let s5 = gmc_o2(s4, 58, 34) in
  let s6 = gmc_emit_cstr(s5, cmd_ptr) in
  let s7 = gmc_o4(s6, 34, 44, 34, 115) in
  let s8 = gmc_o4(s7, 108, 111, 116, 34) in
  let s9 = gmc_oc(s8, 58) in
  let s10 = gmc_emit_u(s9, slot) in
  let s11 = gmc_o4(s10, 44, 34, 109, 111) in
  let s12 = gmc_o4(s11, 100, 101, 34, 58) in
  let s13 = gmc_o4(s12, 34, 110, 97, 116) in
  let s14 = gmc_o4(s13, 105, 118, 101, 95) in
  let s15 = gmc_o4(s14, 122, 101, 114, 111) in
  let s16 = gmc_o4(s15, 95, 108, 105, 98) in
  gmc_o4(s16, 99, 34, 125, 10);

fn gmc_emit_unknown(st:int) -> int =
  // {"error":"unknown_command","code":211}\n
  let s1 = gmc_o4(st, 123, 34, 101, 114) in
  let s2 = gmc_o4(s1, 114, 111, 114, 34) in
  let s3 = gmc_o4(s2, 58, 34, 117, 110) in
  let s4 = gmc_o4(s3, 107, 110, 111, 119) in
  let s5 = gmc_o4(s4, 110, 95, 99, 111) in
  let s6 = gmc_o4(s5, 109, 109, 97, 110) in
  let s7 = gmc_o4(s6, 100, 34, 44, 34) in
  let s8 = gmc_o4(s7, 99, 111, 100, 101) in
  let s9 = gmc_o4(s8, 34, 58, 50, 49) in
  gmc_o3(s9, 49, 125, 10);

fn gmc_emit_help(st:int) -> int =
  // usage: gs <new|build|run|test|check|sym|cas|doctor|mcp|bootstrap>\n
  let s1 = gmc_o4(st, 117, 115, 97, 103) in
  let s2 = gmc_o4(s1, 101, 58, 32, 103) in
  let s3 = gmc_o4(s2, 115, 32, 60, 110) in
  let s4 = gmc_o4(s3, 101, 119, 124, 98) in
  let s5 = gmc_o4(s4, 117, 105, 108, 100) in
  let s6 = gmc_o4(s5, 124, 114, 117, 110) in
  let s7 = gmc_o4(s6, 124, 116, 101, 115) in
  let s8 = gmc_o4(s7, 116, 124, 99, 104) in
  let s9 = gmc_o4(s8, 101, 99, 107, 124) in
  let s10 = gmc_o4(s9, 115, 121, 109, 124) in
  let s11 = gmc_o4(s10, 99, 97, 115, 124) in
  let s12 = gmc_o4(s11, 100, 111, 99, 116) in
  let s13 = gmc_o4(s12, 111, 114, 124, 109) in
  let s14 = gmc_o4(s13, 99, 112, 124, 98) in
  let s15 = gmc_o4(s14, 111, 111, 116, 115) in
  let s16 = gmc_o4(s15, 116, 114, 97, 112) in
  gmc_o2(s16, 62, 10);

fn gmc_emit_version(st:int) -> int =
  // gs-multicall 0.1.0\n
  let s1 = gmc_o4(st, 103, 115, 45, 109) in
  let s2 = gmc_o4(s1, 117, 108, 116, 105) in
  let s3 = gmc_o4(s2, 99, 97, 108, 108) in
  let s4 = gmc_o4(s3, 32, 48, 46, 49) in
  gmc_o3(s4, 46, 48, 10);

effect(mmap, read, write, exit_group)
fn gmc_finish(st:int, fd:int, rc:int) -> int =
  let len = gmc_get(st, 0) in
  let w = len > 0 ? sys_write(fd, st + 69632, len) : 0 in
  sys_exit(rc + (w & 0));

fn gmc_emit_new_usage(st:int) -> int =
  // Usage: gs new <test|script|kit-test|kit-script|tool> <name>\n
  let s1 = gmc_o4(st, 85, 115, 97, 103) in
  let s2 = gmc_o4(s1, 101, 58, 32, 103) in
  let s3 = gmc_o4(s2, 115, 32, 110, 101) in
  let s4 = gmc_o4(s3, 119, 32, 60, 116) in
  let s5 = gmc_o4(s4, 101, 115, 116, 124) in
  let s6 = gmc_o4(s5, 115, 99, 114, 105) in
  let s7 = gmc_o4(s6, 112, 116, 124, 107) in
  let s8 = gmc_o4(s7, 105, 116, 45, 116) in
  let s9 = gmc_o4(s8, 101, 115, 116, 124) in
  let s10 = gmc_o4(s9, 107, 105, 116, 45) in
  let s11 = gmc_o4(s10, 115, 99, 114, 105) in
  let s12 = gmc_o4(s11, 112, 116, 124, 116) in
  let s13 = gmc_o4(s12, 111, 111, 108, 62) in
  let s14 = gmc_o4(s13, 32, 60, 110, 97) in
  gmc_o4(s14, 109, 101, 62, 10);

fn gmc_emit_new_ok(st:int, kind_ptr:int, name_ptr:int) -> int =
  // {"ok":true,"cmd":"new","slot":1,"kind":"<k>","name":"<n>","mode":"native_zero_libc"}\n
  let s1 = gmc_o4(st, 123, 34, 111, 107) in
  let s2 = gmc_o4(s1, 34, 58, 116, 114) in
  let s3 = gmc_o4(s2, 117, 101, 44, 34) in
  let s4 = gmc_o4(s3, 99, 109, 100, 34) in
  let s5 = gmc_o4(s4, 58, 34, 110, 101) in
  let s6 = gmc_o4(s5, 119, 34, 44, 34) in
  let s7 = gmc_o4(s6, 115, 108, 111, 116) in
  let s8 = gmc_o4(s7, 34, 58, 49, 44) in
  let s9 = gmc_o4(s8, 34, 107, 105, 110) in
  let s10 = gmc_o4(s9, 100, 34, 58, 34) in
  let s11 = gmc_emit_cstr(s10, kind_ptr) in
  let s12 = gmc_o4(s11, 34, 44, 34, 110) in
  let s13 = gmc_o4(s12, 97, 109, 101, 34) in
  let s14 = gmc_o2(s13, 58, 34) in
  let s15 = gmc_emit_cstr(s14, name_ptr) in
  let s16 = gmc_o4(s15, 34, 44, 34, 109) in
  let s17 = gmc_o4(s16, 111, 100, 101, 34) in
  let s18 = gmc_o4(s17, 58, 34, 110, 97) in
  let s19 = gmc_o4(s18, 116, 105, 118, 101) in
  let s20 = gmc_o4(s19, 95, 122, 101, 114) in
  let s21 = gmc_o4(s20, 111, 95, 108, 105) in
  let s22 = gmc_o4(s21, 98, 99, 34, 125) in
  gmc_oc(s22, 10);

fn gmc_emit_cas_ok(st:int, sub_ptr:int) -> int =
  // {"ok":true,"cmd":"cas","slot":7,"sub":"<s>","store":".gs/cas","mode":"native_zero_libc"}\n
  let s1 = gmc_o4(st, 123, 34, 111, 107) in
  let s2 = gmc_o4(s1, 34, 58, 116, 114) in
  let s3 = gmc_o4(s2, 117, 101, 44, 34) in
  let s4 = gmc_o4(s3, 99, 109, 100, 34) in
  let s5 = gmc_o4(s4, 58, 34, 99, 97) in
  let s6 = gmc_o4(s5, 115, 34, 44, 34) in
  let s7 = gmc_o4(s6, 115, 108, 111, 116) in
  let s8 = gmc_o4(s7, 34, 58, 55, 44) in
  let s9 = gmc_o4(s8, 34, 115, 117, 98) in
  let s10 = gmc_o3(s9, 34, 58, 34) in
  let s11 = gmc_emit_cstr(s10, sub_ptr) in
  let s12 = gmc_o4(s11, 34, 44, 34, 115) in
  let s13 = gmc_o4(s12, 116, 111, 114, 101) in
  let s14 = gmc_o4(s13, 34, 58, 34, 46) in
  let s15 = gmc_o4(s14, 103, 115, 47, 99) in
  let s16 = gmc_o4(s15, 97, 115, 34, 44) in
  let s17 = gmc_o4(s16, 34, 109, 111, 100) in
  let s18 = gmc_o4(s17, 101, 34, 58, 34) in
  let s19 = gmc_o4(s18, 110, 97, 116, 105) in
  let s20 = gmc_o4(s19, 118, 101, 95, 122) in
  let s21 = gmc_o4(s20, 101, 114, 111, 95) in
  let s22 = gmc_o4(s21, 108, 105, 98, 99) in
  gmc_o3(s22, 34, 125, 10);

fn gmc_put_cas_dir(st:int, off:int) -> int =
  // "/srv/projects/gs-code/.gs-cache/cas/" (36 bytes, no NUL)
  let p0 = gmc_put_repo_path(st, off) in
  let p1 = gmc_wr_b(p0, off+21, 47) in let p2 = gmc_wr_b(p1, off+22, 46) in
  let p3 = gmc_wr_b(p2, off+23, 103) in let p4 = gmc_wr_b(p3, off+24, 115) in
  let p5 = gmc_wr_b(p4, off+25, 45) in let p6 = gmc_wr_b(p5, off+26, 99) in
  let p7 = gmc_wr_b(p6, off+27, 97) in let p8 = gmc_wr_b(p7, off+28, 99) in
  let p9 = gmc_wr_b(p8, off+29, 104) in let p10 = gmc_wr_b(p9, off+30, 101) in
  let p11 = gmc_wr_b(p10, off+31, 47) in let p12 = gmc_wr_b(p11, off+32, 99) in
  let p13 = gmc_wr_b(p12, off+33, 97) in let p14 = gmc_wr_b(p13, off+34, 115) in
  gmc_wr_b(p14, off+35, 47);

fn gmc_put_symstore_path(st:int, off:int) -> int =
  // "/srv/projects/gs-code/.gs-cache/cas/gs_symstore_occ.elf\0"
  let p0 = gmc_put_cas_dir(st, off) in
  let p1 = gmc_wr_b(p0, off+36, 103) in let p2 = gmc_wr_b(p1, off+37, 115) in
  let p3 = gmc_wr_b(p2, off+38, 95) in let p4 = gmc_wr_b(p3, off+39, 115) in
  let p5 = gmc_wr_b(p4, off+40, 121) in let p6 = gmc_wr_b(p5, off+41, 109) in
  let p7 = gmc_wr_b(p6, off+42, 115) in let p8 = gmc_wr_b(p7, off+43, 116) in
  let p9 = gmc_wr_b(p8, off+44, 111) in let p10 = gmc_wr_b(p9, off+45, 114) in
  let p11 = gmc_wr_b(p10, off+46, 101) in let p12 = gmc_wr_b(p11, off+47, 95) in
  let p13 = gmc_wr_b(p12, off+48, 111) in let p14 = gmc_wr_b(p13, off+49, 99) in
  let p15 = gmc_wr_b(p14, off+50, 99) in let p16 = gmc_wr_b(p15, off+51, 46) in
  let p17 = gmc_wr_b(p16, off+52, 101) in let p18 = gmc_wr_b(p17, off+53, 108) in
  let p19 = gmc_wr_b(p18, off+54, 102) in gmc_wr_b(p19, off+55, 0);

fn gmc_copy_cstr_step(acc:int, i:int, st:int) -> int =
  acc < 0 ? acc :
  let src = gmc_get(st, 11) in
  let dst = gmc_get(st, 27) in
  let ch = gmc_ub(src, i) in
  (ch == 0 || i >= 127) ? (let u = gmc_wr_b(st, dst + i, 0) in (0 - 1 - i) + (u & 0)) :
  (let u = gmc_wr_b(st, dst + i, ch) in i + 1 + (u & 0));

fn gmc_is_sym_query(p:int) -> int =
  (gmc_ub(p, 0) == 113 && gmc_ub(p, 1) == 117 && gmc_ub(p, 2) == 101 &&
   gmc_ub(p, 3) == 114 && gmc_ub(p, 4) == 121 && gmc_ub(p, 5) == 0) ? 1 : 0;

effect(execve, exit_group)
fn gmc_exec_symstore(st:int, sub_ptr:int, a1:int, a2:int, a3:int) -> int =
  let d = gmc_put_symstore_path(st, 140000) in
  let av0 = gmc_wr64(d, 140512, st + 140000) in
  let av1 = gmc_wr64(av0, 140520, sub_ptr) in
  let av2 = gmc_wr64(av1, 140528, a1) in
  let av3 = gmc_wr64(av2, 140536, a2) in
  let av4 = gmc_wr64(av3, 140544, a3) in
  let av5 = gmc_wr64(av4, 140552, 0) in
  let ep0 = gmc_wr64(av5, 140608, 0) in
  let rc = gmc_fx_execve(ep0 + 140000, ep0 + 140512, ep0 + 140608) in
  gmc_fx_exit(rc < 0 ? 127 : 0);

// Real .gs-cache/cas/<obj> openat existence check
effect(openat, close, mmap)
fn gmc_cas_lookup(st:int, name_ptr:int) -> int =
  let s0 = gmc_put_cas_dir(st, 146000) in
  let s1 = gmc_set(s0, 11, name_ptr) in
  let s2 = gmc_set(s1, 27, 146036) in
  let c = iterate(gmc_copy_cstr_step, 128, 0, s2) in
  let fd = gmc_fx_openat(0 - 100, s2 + 146000 + (c & 0), 0, 0) in
  let cl = fd >= 0 ? gmc_fx_close(fd) : 0 in
  let ok = fd >= 0 ? 1 : 0 in
  let e1 = gmc_o4(s2 + (cl & 0), 123, 34, 111, 107) in
  let e2 = gmc_o4(e1, 34, 58, 116, 114) in
  let e3 = gmc_o4(e2, 117, 101, 44, 34) in
  let e4 = gmc_o4(e3, 99, 109, 100, 34) in
  let e5 = gmc_o4(e4, 58, 34, 99, 97) in
  let e6 = gmc_o4(e5, 115, 34, 44, 34) in
  let e7 = gmc_o4(e6, 115, 108, 111, 116) in
  let e8 = gmc_o4(e7, 34, 58, 55, 44) in
  let e9 = gmc_o4(e8, 34, 101, 120, 105) in
  let e10 = gmc_o4(e9, 115, 116, 115, 34) in
  let e11 = gmc_oc(e10, 58) in
  let e12 = gmc_emit_u(e11, ok) in
  let e13 = gmc_o4(e12, 44, 34, 111, 98) in
  let e14 = gmc_o4(e13, 106, 34, 58, 34) in
  let e15 = gmc_emit_cstr(e14, name_ptr) in
  let e16 = gmc_o3(e15, 34, 125, 10) in
  gmc_set(e16, 28, ok == 1 ? 0 : 1);

// Real file creation via sys_openat/sys_write/sys_close for `gs new <kind> <name>`
effect(openat, write, close, mmap)
fn gmc_new_write_file(st:int, kind_ptr:int, name_ptr:int) -> int =
  // "// gs new\nfn main(x:int) -> int = x & 0;\n" (40 bytes)
  let t0 = gmc_wr_b(st, 146500, 47) in let t1 = gmc_wr_b(t0, 146501, 47) in
  let t2 = gmc_wr_b(t1, 146502, 32) in let t3 = gmc_wr_b(t2, 146503, 103) in
  let t4 = gmc_wr_b(t3, 146504, 115) in let t5 = gmc_wr_b(t4, 146505, 32) in
  let t6 = gmc_wr_b(t5, 146506, 110) in let t7 = gmc_wr_b(t6, 146507, 101) in
  let t8 = gmc_wr_b(t7, 146508, 119) in let t9 = gmc_wr_b(t8, 146509, 10) in
  let t10 = gmc_wr_b(t9, 146510, 102) in let t11 = gmc_wr_b(t10, 146511, 110) in
  let t12 = gmc_wr_b(t11, 146512, 32) in let t13 = gmc_wr_b(t12, 146513, 109) in
  let t14 = gmc_wr_b(t13, 146514, 97) in let t15 = gmc_wr_b(t14, 146515, 105) in
  let t16 = gmc_wr_b(t15, 146516, 110) in let t17 = gmc_wr_b(t16, 146517, 40) in
  let t18 = gmc_wr_b(t17, 146518, 120) in let t19 = gmc_wr_b(t18, 146519, 58) in
  let t20 = gmc_wr_b(t19, 146520, 105) in let t21 = gmc_wr_b(t20, 146521, 110) in
  let t22 = gmc_wr_b(t21, 146522, 116) in let t23 = gmc_wr_b(t22, 146523, 41) in
  let t24 = gmc_wr_b(t23, 146524, 32) in let t25 = gmc_wr_b(t24, 146525, 45) in
  let t26 = gmc_wr_b(t25, 146526, 62) in let t27 = gmc_wr_b(t26, 146527, 32) in
  let t28 = gmc_wr_b(t27, 146528, 105) in let t29 = gmc_wr_b(t28, 146529, 110) in
  let t30 = gmc_wr_b(t29, 146530, 116) in let t31 = gmc_wr_b(t30, 146531, 32) in
  let t32 = gmc_wr_b(t31, 146532, 61) in let t33 = gmc_wr_b(t32, 146533, 32) in
  let t34 = gmc_wr_b(t33, 146534, 120) in let t35 = gmc_wr_b(t34, 146535, 32) in
  let t36 = gmc_wr_b(t35, 146536, 38) in let t37 = gmc_wr_b(t36, 146537, 32) in
  let t38 = gmc_wr_b(t37, 146538, 48) in let t39 = gmc_wr_b(t38, 146539, 59) in
  let t40 = gmc_wr_b(t39, 146540, 10) in
  let fd = gmc_fx_openat(0 - 100, name_ptr, 577, 420) in
  let wr = fd >= 0 ? gmc_fx_write(fd, t40 + 146500, 41) : 0 in
  let cl = fd >= 0 ? gmc_fx_close(fd) : 0 in
  let s1 = gmc_emit_new_ok(t40 + ((wr + cl) & 0), kind_ptr, name_ptr) in
  gmc_set(s1, 28, (fd >= 0 && wr == 41) ? 0 : 1);

effect(pipe2, fork, dup2, close, execve, exit_group, read, write, wait4, kill, nanosleep, mmap)
fn gmc_run_mcp(st:int) -> int =
  let total = iterate(gmc_read_step, 16, 0, st) in
  let s1 = gmc_set(st, 1, total) in
  let s2 = gmc_set(s1, 2, 0) in
  let processed = iterate(gmc_line_loop_step, 512, 0, s2) in
  gmc_finish(s2 + (processed & 0), 1, 0);

effect(pipe2, fork, dup2, close, execve, exit_group, read, write, openat, wait4, kill, nanosleep, mmap)
fn main(argc_dummy:int) -> int =
  let argc = cli_argc() + (argc_dummy & 0) in
  let st = sys_mmap_rw(262144) in
  argc < 2 ? (let s1 = gmc_emit_help(st) in gmc_finish(s1, 1, 0)) :
  let cmd_ptr = cli_argv_ptr(1) in
  let slot = gmc_parse_cmd(cmd_ptr) in
  slot == 90 ? (let s1 = gmc_emit_help(st) in gmc_finish(s1, 1, 0)) :
  slot == 91 ? (let s1 = gmc_emit_version(st) in gmc_finish(s1, 1, 0)) :
  slot == 9 ? gmc_run_mcp(st) :
  (slot == 1 && argc >= 4) ? (let s1 = gmc_new_write_file(st, cli_argv_ptr(2), cli_argv_ptr(3)) in gmc_finish(s1, 1, gmc_get(s1, 28))) :
  (slot == 1 && argc == 3 && gmc_ub(cli_argv_ptr(2), 0) == 45 && gmc_ub(cli_argv_ptr(2), 1) == 104) ? (let s1 = gmc_emit_new_usage(st) in gmc_finish(s1, 1, 0)) :
  (slot == 1 && argc < 4) ? (let s1 = gmc_emit_new_usage(st) in gmc_finish(s1, 2, 2)) :
  (slot == 2 && argc >= 4) ? (let s1 = gmc_put_flag_build(st, 140128) in gmc_exec_driver3(s1, s1 + 140128, cli_argv_ptr(2), cli_argv_ptr(3))) :
  (slot == 3 && argc >= 3) ? gmc_exec_direct(st, cli_argv_ptr(2), argc >= 4 ? cli_argv_ptr(3) : 0) :
  (slot == 4 && argc >= 3) ? (let s1 = gmc_put_flag_check(st, 140128) in gmc_exec_driver3(s1, s1 + 140128, cli_argv_ptr(2), 0)) :
  (slot == 5 && argc >= 3) ? (let s1 = gmc_put_flag_check(st, 140128) in gmc_exec_driver3(s1, s1 + 140128, cli_argv_ptr(2), 0)) :
  (slot == 6 && argc >= 5 && gmc_is_sym_query(cli_argv_ptr(2)) == 1) ? (let s1 = gmc_put_flag_query(st, 140128) in gmc_exec_driver3(s1, s1 + 140128, cli_argv_ptr(3), cli_argv_ptr(4))) :
  (slot == 6 && argc >= 3) ? gmc_exec_symstore(st, cli_argv_ptr(2), argc >= 4 ? cli_argv_ptr(3) : 0, argc >= 5 ? cli_argv_ptr(4) : 0, argc >= 6 ? cli_argv_ptr(5) : 0) :
  (slot == 7 && argc >= 3) ? (let s1 = gmc_cas_lookup(st, cli_argv_ptr(2)) in gmc_finish(s1, 1, gmc_get(s1, 28))) :
  (slot == 8 && argc >= 3) ? (let s1 = gmc_put_flag_doctor(st, 140128) in gmc_exec_driver3(s1, s1 + 140128, cli_argv_ptr(2), 0)) :
  (slot == 10 && argc >= 3) ? (let s1 = gmc_put_flag_check(st, 140128) in let s2 = gmc_put_seed_path(s1, 140160) in gmc_exec_driver3(s2, s2 + 140128, s2 + 140160, 0)) :
  slot >= 1 && slot <= 10 ? (let s1 = gmc_emit_cmd_ok(st, cmd_ptr, slot) in gmc_finish(s1, 1, 0)) :
  let s1 = gmc_emit_unknown(st) in gmc_finish(s1, 2, 211);
