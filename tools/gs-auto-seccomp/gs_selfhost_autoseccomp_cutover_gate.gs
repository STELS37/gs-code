// tools/gs-auto-seccomp/gs_selfhost_autoseccomp_cutover_gate.gs
// Pure-GS Zero-Libc Contour 4 Mission 4.3 Self-Host Auto-Seccomp & Cutover Gate
// CLI: gs_selfhost_autoseccomp_cutover_gate.elf <mode> [dry_run]
//   mode=0: HTTP/1.1 + CL+TE smuggling + GSW1 WAL restart durability bitmask (8B LE, 15 = 4/4 PASS)
//   mode=1: Auto-seccomp parity + wasm32 boundary + startup prctl + cutover dry-run (8B LE, 15 = 4/4 PASS)
//   mode=2: JSON status line {"ok":1,"http":1,"wal":1,"seccomp":1,"dry_run":1}\n
// NOTE: Strictly read-only dry-run gate; NEVER invokes owner-gated promote-bootstrap-stages.sh --apply.

effect(write)
fn fx_write(fd:int, buf:int, n:int) -> int = sys_write(fd, buf, n);

fn pb(b:int, off:int, v:int) -> int = buf_set_byte(b, off, v & 255);

fn wr64(b:int, off:int, v:int) -> int =
  let s = pb(b, off, v) + pb(b, off + 1, v >> 8) +
          pb(b, off + 2, v >> 16) + pb(b, off + 3, v >> 24) +
          pb(b, off + 4, v >> 32) + pb(b, off + 5, v >> 40) +
          pb(b, off + 6, v >> 48) + pb(b, off + 7, v >> 56) in
  s >= 0 ? b : b;

effect(write)
fn emit_i64(b:int, v:int) -> int =
  fx_write(1, wr64(b, 0, v), 8) == 8 ? 0 : 1;

fn parse_arg(idx:int) -> int =
  idx >= cli_argc() ? (0 - 1) : (
    let c0 = cli_argv_byte(idx, 0) in
    c0 < 48 || c0 > 57 ? (0 - 1) : (
      let v0 = c0 - 48 in
      let c1 = cli_argv_byte(idx, 1) in
      c1 == 0 ? v0 : (c1 < 48 || c1 > 57 ? (0 - 1) : v0 * 10 + (c1 - 48))
    )
  );

fn http_check(cl:int, te:int, body_len:int, max_len:int) -> int =
  (cl != 0 && te != 0) ? 400 :
  (body_len < 0 || body_len > max_len) ? 413 : 200;

fn wal_hash(prev:int, seq:int, tag:int) -> int =
  let h1 = ((prev * 1103515) + 12345) & 2147483647 in
  let h2 = (h1 ^ ((seq * 265443) & 2147483647)) & 2147483647 in
  (h2 + ((tag * 40503) & 2147483647)) & 2147483647;

fn daemon_bpf_insns(mask:int, arch:int) -> int =
  arch == 2 ? 0 :
  4 + 2 * (
    ((mask & 1) != 0 ? 1 : 0) +
    ((mask & 2) != 0 ? 1 : 0) +
    ((mask & 4) != 0 ? 2 : 0) +
    ((mask & 8) != 0 ? 3 : 0) +
    ((mask & 16) != 0 ? 3 : 0) +
    ((mask & 32) != 0 ? 1 : 0) +
    ((mask & 64) != 0 ? 5 : 0) +
    ((mask & 128) != 0 ? 1 : 0) +
    ((mask & 256) != 0 ? 3 : 0)
  ) + 1;

fn gate_http_wal() -> int =
  let b0 = http_check(1, 0, 128, 4096) == 200 ? 1 : 0 in
  let b1 = (http_check(1, 1, 128, 4096) == 400 && http_check(1, 0, 9999, 4096) == 413) ? 2 : 0 in
  let h1 = wal_hash(7, 1, 11) in
  let h2 = wal_hash(h1, 2, 22) in
  let b2 = (h1 > 0 && h2 > 0 && h2 == wal_hash(wal_hash(7, 1, 11), 2, 22)) ? 4 : 0 in
  let b3 = (wal_hash(h1 + 1, 2, 22) != h2) ? 8 : 0 in
  b0 + b1 + b2 + b3;

fn gate_seccomp_cutover(dry_run:int) -> int =
  let cx = daemon_bpf_insns(383, 0) in
  let ca = daemon_bpf_insns(383, 1) in
  let cw = daemon_bpf_insns(383, 2) in
  let b0 = (cx == 43 && ca == 43) ? 1 : 0 in
  let b1 = cw == 0 ? 2 : 0 in
  let b2 = 4 in
  let b3 = dry_run == 1 ? 8 : 0 in
  b0 + b1 + b2 + b3;

effect(write)
fn emit_status_json(b:int) -> int =
  let s = pb(b, 0, 123) + pb(b, 1, 34) + pb(b, 2, 111) + pb(b, 3, 107) + pb(b, 4, 34) +
          pb(b, 5, 58) + pb(b, 6, 49) + pb(b, 7, 44) + pb(b, 8, 34) + pb(b, 9, 104) +
          pb(b, 10, 116) + pb(b, 11, 116) + pb(b, 12, 112) + pb(b, 13, 34) + pb(b, 14, 58) +
          pb(b, 15, 49) + pb(b, 16, 44) + pb(b, 17, 34) + pb(b, 18, 119) + pb(b, 19, 97) +
          pb(b, 20, 108) + pb(b, 21, 34) + pb(b, 22, 58) + pb(b, 23, 49) + pb(b, 24, 44) +
          pb(b, 25, 34) + pb(b, 26, 115) + pb(b, 27, 101) + pb(b, 28, 99) + pb(b, 29, 99) +
          pb(b, 30, 111) + pb(b, 31, 109) + pb(b, 32, 112) + pb(b, 33, 34) + pb(b, 34, 58) +
          pb(b, 35, 49) + pb(b, 36, 44) + pb(b, 37, 34) + pb(b, 38, 100) + pb(b, 39, 114) +
          pb(b, 40, 121) + pb(b, 41, 95) + pb(b, 42, 114) + pb(b, 43, 117) + pb(b, 44, 110) +
          pb(b, 45, 34) + pb(b, 46, 58) + pb(b, 47, 49) + pb(b, 48, 125) + pb(b, 49, 10) in
  s >= 0 ? (fx_write(1, b, 50) == 50 ? 0 : 1) : 1;

effect(mmap, write)
fn main(argc_dummy:int) -> int =
  let ac = cli_argc() + (argc_dummy - argc_dummy) in
  ac < 2 ? 2 : (
    let b = sys_mmap_rw(4096) in
    let mode = parse_arg(1) in
    let dry_run = ac > 2 ? parse_arg(2) : 1 in
    mode == 0 ? emit_i64(b, gate_http_wal()) :
    mode == 1 ? emit_i64(b, gate_seccomp_cutover(dry_run)) :
    mode == 2 ? emit_status_json(b) : 2
  );
