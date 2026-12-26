// tools/gs-auto-seccomp/ref_seccomp_http_wal_daemon.gs
// Compact Reference Pure-GS Zero-Libc HTTP/JSON + WAL Daemon Contract
// CLI: ref_seccomp_http_wal_daemon.elf <mode> <a1> <a2> <a3> <a4> <a5>
//   mode=0 http_check(cl, te, content_len, max_len) -> 8B LE (200/400/413)
//   mode=1 wal_hash(prev, seq, tag)                 -> 8B LE chained hash
//   mode=2 emit_json                                -> {"ok":1,"seq":2}\n
//   mode=3 wal_verify(h0, s1, t1, s2, t2)           -> 8B LE 1/0
//   mode=4 effect_mask                              -> 8B LE 367

effect(write)
fn fx_write(fd:int, buf:int, n:int) -> int = sys_write(fd, buf, n);

fn wr64(b:int, off:int, v:int) -> int =
  let s0 = buf_set_byte(b, off, v & 255) in
  let s1 = buf_set_byte(b, off + 1, (v >> 8) & 255) in
  let s2 = buf_set_byte(b, off + 2, (v >> 16) & 255) in
  let s3 = buf_set_byte(b, off + 3, (v >> 24) & 255) in
  let s4 = buf_set_byte(b, off + 4, (v >> 32) & 255) in
  let s5 = buf_set_byte(b, off + 5, (v >> 40) & 255) in
  let s6 = buf_set_byte(b, off + 6, (v >> 48) & 255) in
  let s7 = buf_set_byte(b, off + 7, (v >> 56) & 255) in
  (s0 + s1 + s2 + s3 + s4 + s5 + s6 + s7) >= 0 ? b : b;



fn parse_arg(idx:int) -> int =
  idx >= cli_argc() ? (0 - 1) : (
    let c0 = cli_argv_byte(idx, 0) in
    c0 < 48 || c0 > 57 ? (0 - 1) : (
      let v0 = c0 - 48 in
      let c1 = cli_argv_byte(idx, 1) in
      c1 == 0 ? v0 : (c1 < 48 || c1 > 57 ? (0 - 1) : (
        let v1 = v0 * 10 + (c1 - 48) in
        let c2 = cli_argv_byte(idx, 2) in
        c2 == 0 ? v1 : (c2 < 48 || c2 > 57 ? (0 - 1) : (
          let v2 = v1 * 10 + (c2 - 48) in
          let c3 = cli_argv_byte(idx, 3) in
          c3 == 0 ? v2 : (c3 < 48 || c3 > 57 ? (0 - 1) : (
            let v3 = v2 * 10 + (c3 - 48) in
            let c4 = cli_argv_byte(idx, 4) in
            c4 == 0 ? v3 : (c4 < 48 || c4 > 57 ? (0 - 1) : v3 * 10 + (c4 - 48))
          ))
        ))
      ))
    )
  );

effect(write)
fn emit_i64(b:int, v:int) -> int =
  fx_write(1, wr64(b, 0, v), 8) == 8 ? 0 : 1;

fn http_check_request(cl:int, te:int, len:int, max_len:int) -> int =
  (cl != 0 && te != 0) ? 400 :
  (len < 0 || len > max_len) ? 413 : 200;

fn wal_chain_hash(prev:int, seq:int, tag:int) -> int =
  let h1 = ((prev * 1103515) + 12345) & 2147483647 in
  let h2 = (h1 ^ ((seq * 265443) & 2147483647)) & 2147483647 in
  (h2 + ((tag * 40503) & 2147483647)) & 2147483647;

effect(write)
fn emit_json_ok(b:int) -> int =
  let s = buf_set_byte(b, 0, 123) + buf_set_byte(b, 1, 34) + buf_set_byte(b, 2, 111) +
          buf_set_byte(b, 3, 107) + buf_set_byte(b, 4, 34) + buf_set_byte(b, 5, 58) +
          buf_set_byte(b, 6, 49) + buf_set_byte(b, 7, 44) + buf_set_byte(b, 8, 34) +
          buf_set_byte(b, 9, 115) + buf_set_byte(b, 10, 101) + buf_set_byte(b, 11, 113) +
          buf_set_byte(b, 12, 34) + buf_set_byte(b, 13, 58) + buf_set_byte(b, 14, 50) +
          buf_set_byte(b, 15, 125) + buf_set_byte(b, 16, 10) in
  s >= 0 ? (fx_write(1, b, 17) == 17 ? 0 : 1) : 1;

effect(mmap, write)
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
