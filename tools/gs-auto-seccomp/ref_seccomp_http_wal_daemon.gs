// tools/gs-auto-seccomp/ref_seccomp_http_wal_daemon.gs
// Compact Reference Pure-GS Zero-Libc HTTP/JSON + WAL Daemon Contract
// CLI: ref_seccomp_http_wal_daemon.elf <mode> <a1> <a2> <a3> <a4> <a5>
//   mode=0 http_check(cl, te, content_len, max_len) -> 8B LE (200/400/413)
//   mode=1 wal_hash(prev, seq, tag)                 -> 8B LE chained hash
//   mode=2 emit_json                                -> {"ok":1,"seq":2}\n
//   mode=3 wal_verify(h0, s1, t1, s2, t2)           -> 8B LE 1/0
//   mode=4 effect_mask                              -> 8B LE 367

import "std/slice.gs"
import "seccomp_arg_common.gs"
effect(write)


effect(write, mmap)
/// Write signed 64-bit integer v in decimal into output buffer b.
fn emit_i64(b:int, v:int) -> int =
  fx_write(1, bslice_put_u64_le_ret(b, 0, v), 8) == 8 ? 0 : 1;

/// Validate Content-Length, Transfer-Encoding, and length limits for an HTTP request.
fn http_check_request(cl:int, te:int, len:int, max_len:int) -> int =
  (cl != 0 && te != 0) ? 400 :
  (len < 0 || len > max_len) ? 413 : 200;

/// Compute the next chained WAL hash from prev, seq, and tag.
fn wal_chain_hash(prev:int, seq:int, tag:int) -> int =
  let h1 = ((prev * 1103515) + 12345) & 2147483647 in
  let h2 = (h1 ^ ((seq * 265443) & 2147483647)) & 2147483647 in
  (h2 + ((tag * 40503) & 2147483647)) & 2147483647;

effect(write)
/// Write the JSON OK status response payload into buffer b.
fn emit_json_ok(b:int) -> int =
  let s = buf_set_byte(b, 0, 123) + buf_set_byte(b, 1, 34) + buf_set_byte(b, 2, 111) +
          buf_set_byte(b, 3, 107) + buf_set_byte(b, 4, 34) + buf_set_byte(b, 5, 58) +
          buf_set_byte(b, 6, 49) + buf_set_byte(b, 7, 44) + buf_set_byte(b, 8, 34) +
          buf_set_byte(b, 9, 115) + buf_set_byte(b, 10, 101) + buf_set_byte(b, 11, 113) +
          buf_set_byte(b, 12, 34) + buf_set_byte(b, 13, 58) + buf_set_byte(b, 14, 50) +
          buf_set_byte(b, 15, 125) + buf_set_byte(b, 16, 10) in
  s >= 0 ? (fx_write(1, b, 17) == 17 ? 0 : 1) : 1;

effect(mmap, write)
/// Entry point for the reference seccomp HTTP WAL daemon check.
fn main(argc_dummy:int) -> int =
  let ac = cli_argc() + (argc_dummy - argc_dummy) in
  ac < 2 ? 2 : (
    let b = sys_mmap_rw(4096) in
    let mode = parse_arg(1) in
    let a1 = ac > 2 ? parse_arg(2) : 0 in
    let a2 = ac > 3 ? parse_arg(3) : 0 in
    let a3 = ac > 4 ? parse_arg(4) : 0 in
    let a4 = ac > 5 ? parse_arg(5) : 0 in
    let a5 = ac > 6 ? parse_arg(6) : 0 in
    mode < 0 ? 2 :
    mode == 0 ? emit_i64(b, http_check_request(a1, a2, a3, a4)) :
    mode == 1 ? emit_i64(b, wal_chain_hash(a1, a2, a3)) :
    mode == 2 ? emit_json_ok(b) :
    mode == 3 ? emit_i64(b, a4 == a2 + 1 && wal_chain_hash(wal_chain_hash(a1, a2, a3), a4, a5) > 0 ? 1 : 0) :
    mode == 4 ? emit_i64(b, 367) : 2
  );
