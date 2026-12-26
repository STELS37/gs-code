import std/schema_core
effect(write)
fn flush_out(st:int) -> int =
  let n = gs_get(st, 25) in
  let r = sys_write(1, st + 1024, n) in
  gs_set(st, 25, 0) + (r & 0);

effect(write)
fn emit_result(st:int, code:int, fmt:int, nlen:int) -> int =
  let keys = gs_get(st, 1) in
  let depth = gs_get(st, 3) in
  let s0 = gs_set(st, 25, 0) in
  let s1 = out_str6(s0, 83, 67, 72, 69, 77, 65) in // "SCHEMA"
  let s2 = (code == 0) ? out_str4(s1, 95, 79, 75, 32) : // "_OK "
           out_ch(out_str4(s1, 95, 69, 82, 82), 32) in  // "_ERR "
  let s3 = (code == 0) ? s2 :
           out_ch(out_uint(out_ch(out_str4(s2, 99, 111, 100, 101), 61), code), 32) in // "code=N "
  let s4 = out_ch(out_uint(out_str4(s3, 102, 109, 116, 61), fmt), 32) in // "fmt=N "
  let s5 = out_ch(out_uint(out_str6(s4, 98, 121, 116, 101, 115, 61), nlen), 32) in // "bytes=N "
  let s6 = out_ch(out_uint(out_ch(out_str4(s5, 107, 101, 121, 115), 61), keys), 32) in // "keys=N "
  let s7 = out_ch(out_uint(out_str6(s6, 100, 101, 112, 116, 104, 61), depth), 10) in // "depth=N\n"
  let r = flush_out(s7) in
  code + (r & 0);

// ============================================================
// Built-in Pure-GS Self-Test Suite (20 vectors, 0 Python)
// ============================================================
fn put_b(st:int, off:int, c:int) -> int = wr_b(st, 4096 + off, c);

fn check_vec(st:int, fmt:int, nlen:int, want:int) -> int =
  let got = validate_buffer(st, fmt, nlen) in
  (got == want) ? gs_set(st, 32, gs_get(st, 32) + 1) : gs_set(st, 33, gs_get(st, 33) + 1);

// Helper to write up to 8 bytes into input buffer at offset
fn put8(st:int, off:int, b0:int, b1:int, b2:int, b3:int) -> int =
  put_b(put_b(put_b(put_b(st, off, b0), off + 1, b1), off + 2, b2), off + 3, b3);

fn run_selftest(st:int) -> int =
  let s0 = gs_set(gs_set(st, 32, 0), 33, 0) in
  // 1. INI valid: "[s]\na=1\n" (8B) -> 0
  let s1 = check_vec(put8(put8(s0, 0, 91, 115, 93, 10), 4, 97, 61, 49, 10), 1, 8, 0) in
  // 2. INI unclosed section: "[s\na=1\n" (7B) -> 105
  let s2 = check_vec(put8(put8(s1, 0, 91, 115, 10, 97), 4, 61, 49, 10, 0), 1, 7, 105) in
  // 3. INI NUL byte: "a=\0\n" (4B) -> 106
  let s3 = check_vec(put8(s2, 0, 97, 61, 0, 10), 1, 4, 106) in
  // 4. INI unclosed quote: "a=\"x\n" (5B) -> 106
  let s4 = check_vec(put_b(put8(s3, 0, 97, 61, 34, 120), 4, 10), 1, 5, 106) in
  // 5. JSON valid obj: "{\"a\":1}\n" (8B) -> 0
  let s5 = check_vec(put8(put8(s4, 0, 123, 34, 97, 34), 4, 58, 49, 125, 10), 2, 8, 0) in
  // 6. JSON valid arr: "[1,2]\n" (6B) -> 0
  let s6 = check_vec(put8(put8(s5, 0, 91, 49, 44, 50), 4, 93, 10, 0, 0), 2, 6, 0) in
  // 7. JSON trailing comma: "{\"a\":1,}" (8B) -> 105
  let s7 = check_vec(put8(put8(s6, 0, 123, 34, 97, 34), 4, 58, 49, 44, 125), 2, 8, 105) in
  // 8. JSON mismatched bracket: "{\"a\":1]" (7B) -> 105
  let s8 = check_vec(put8(put8(s7, 0, 123, 34, 97, 34), 4, 58, 49, 93, 0), 2, 7, 105) in
  // 9. JSON unclosed string: "{\"a\":1" (6B) -> 105
  let s9 = check_vec(put8(put8(s8, 0, 123, 34, 97, 34), 4, 58, 49, 0, 0), 2, 6, 105) in
  // 10. JSON control byte in str: "\"\x01\"" (3B) -> 106
  let s10 = check_vec(put8(s9, 0, 34, 1, 34, 0), 2, 3, 106) in
  // 11. YAML valid: "a: 1\n  b: 2\n" (12B) -> 0
  let s11 = check_vec(put8(put8(put8(s10, 0, 97, 58, 32, 49), 4, 10, 32, 32, 98), 8, 58, 32, 50, 10), 3, 12, 0) in
  // 12. YAML tab indent forbidden: "\ta: 1\n" (6B) -> 105
  let s12 = check_vec(put8(put8(s11, 0, 9, 97, 58, 32), 4, 49, 10, 0, 0), 3, 6, 105) in
  // 13. YAML missing colon: "bare\n" (5B) -> 105
  let s13 = check_vec(put_b(put8(s12, 0, 98, 97, 114, 101), 4, 10), 3, 5, 105) in
  // 14. TOML valid: "[t]\nk=1\n" (8B) -> 0
  let s14 = check_vec(put8(put8(s13, 0, 91, 116, 93, 10), 4, 107, 61, 49, 10), 4, 8, 0) in
  // 15. TOML empty value: "k=\n" (3B) -> 105
  let s15 = check_vec(put8(s14, 0, 107, 61, 10, 0), 4, 3, 105) in
  // 16. TOML unclosed inline arr: "k=[1\n" (5B) -> 105
  let s16 = check_vec(put_b(put8(s15, 0, 107, 61, 91, 49), 4, 10), 4, 5, 105) in
  // 17. ENV valid: "FOO=bar\n" (8B) -> 0
  let s17 = check_vec(put8(put8(s16, 0, 70, 79, 79, 61), 4, 98, 97, 114, 10), 5, 8, 0) in
  // 18. ENV bad key start digit: "1FOO=x\n" (7B) -> 105
  let s18 = check_vec(put8(put8(s17, 0, 49, 70, 79, 79), 4, 61, 120, 10, 0), 5, 7, 105) in
  // 19. ENV raw CR smuggling: "A=1\r\n" (5B) -> 106
  let s19 = check_vec(put_b(put8(s18, 0, 65, 61, 49, 13), 4, 10), 5, 5, 106) in
  // 20. Empty buffer: -> 102
  let s20 = check_vec(s19, 2, 0, 102) in
  s20;

effect(write)
fn emit_selftest(st:int) -> int =
  let pass = gs_get(st, 32) in
  let fail = gs_get(st, 33) in
  let s0 = gs_set(st, 25, 0) in
  let s1 = out_str6(s0, 83, 67, 72, 69, 77, 65) in // "SCHEMA"
  let s2 = out_str6(s1, 95, 84, 69, 83, 84, 32) in // "_TEST "
  let s3 = out_ch(out_uint(s2, pass), 47) in       // "<pass>/"
  let s4 = out_ch(out_uint(s3, pass + fail), 10) in // "<total>\n"
  let r = flush_out(s4) in
  (fail == 0 ? 0 : 1) + (r & 0);

// ============================================================
// CLI arg parsing & streaming reader
// ============================================================
fn parse_fmt_arg(p:int) -> int =
  let c0 = ub(p, 0) in
  let c1 = ub(p, 1) in
  let c2 = ub(p, 2) in
  let c3 = ub(p, 3) in
  let c4 = ub(p, 4) in
  (c0 == 45 && c1 == 45 && c2 == 115) ? 99 : // "--s..." (--selftest)
  (c0 == 105 && c1 == 110 && c2 == 105 && c3 == 0) ? 1 :           // "ini"
  (c0 == 106 && c1 == 115 && c2 == 111 && c3 == 110 && c4 == 0) ? 2 : // "json"
  (c0 == 121 && c1 == 97 && c2 == 109 && c3 == 108 && c4 == 0) ? 3 :  // "yaml"
  (c0 == 116 && c1 == 111 && c2 == 109 && c3 == 108 && c4 == 0) ? 4 : // "toml"
  (c0 == 101 && c1 == 110 && c2 == 118 && c3 == 0) ? 5 : 0;        // "env"

effect(read)
fn read_all_step(acc:int, i:int, st:int) -> int =
  let done = gs_get(st, 19) in
  done != 0 ? acc :
  (acc >= 1048576) ? (let u = gs_set(st, 19, 1) in acc + (u & 0)) :
  let fd = gs_get(st, 20) in
  let rem = 1048576 - acc in
  let chunk = (rem > 65536) ? 65536 : rem in
  let n = sys_read(fd, st + 4096 + acc, chunk) in
  (n <= 0) ? (let u = gs_set(st, 19, n < 0 ? 2 : 1) in acc + (u & 0)) :
  acc + n;

effect(openat, read, close, write, mmap, exit_group)
fn main(argc_dummy:int) -> int =
  let argc = cli_argc() in
  argc < 2 ? sys_exit(201) :
  let st = sys_mmap_rw(2097152) in
  let fmt = parse_fmt_arg(cli_argv_ptr(1)) in
  (fmt == 99) ? (
    let s1 = run_selftest(st) in
    let rc = emit_selftest(s1) in
    sys_exit(rc)
  ) :
  (fmt == 0) ? sys_exit(101) :
  let has_file = (argc >= 3 && !(ub(cli_argv_ptr(2), 0) == 45 && ub(cli_argv_ptr(2), 1) == 0)) ? 1 : 0 in
  let fd = (has_file == 1) ? sys_openat(0 - 100, cli_argv_ptr(2), 0, 0) : 0 in
  (fd < 0) ? sys_exit(201) :
  let u0 = gs_set(gs_set(st, 19, 0), 20, fd) in
  let nlen = iterate(read_all_step, 1024 + (u0 & 0), 0, st) in
  let rc_close = (has_file == 1) ? sys_close(fd) : 0 in
  let code = validate_buffer(st + (rc_close & 0), fmt, nlen) in
  let out_rc = emit_result(st, code, fmt, nlen) in
  sys_exit(out_rc);
