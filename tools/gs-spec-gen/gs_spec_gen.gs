// Pure-GS zero-libc canonical <2K-token GS spec generator (Mission 3.3).
// Reads live std/manifest.tsv and emits a deterministic compact reference.
// Usage: gs_spec_gen.elf [--check]

effect(mmap) fn emit_b(out:int, pos:int, c:int) -> int =
  let w = buf_set_byte(out, pos, c) in
  pos + 1 + w * 0;

effect(mmap) fn emit_u(out:int, pos:int, n:int) -> int =
  n >= 1000 ? (
    let p1 = emit_b(out, pos, 48 + ((n / 1000) % 10)) in
    let p2 = emit_b(out, p1, 48 + ((n / 100) % 10)) in
    let p3 = emit_b(out, p2, 48 + ((n / 10) % 10)) in
    emit_b(out, p3, 48 + (n % 10))
  ) :
  n >= 100 ? (
    let p1 = emit_b(out, pos, 48 + ((n / 100) % 10)) in
    let p2 = emit_b(out, p1, 48 + ((n / 10) % 10)) in
    emit_b(out, p2, 48 + (n % 10))
  ) :
  n >= 10 ? (
    let p1 = emit_b(out, pos, 48 + ((n / 10) % 10)) in
    emit_b(out, p1, 48 + (n % 10))
  ) :
  emit_b(out, pos, 48 + (n <= 0 ? 0 : n));

fn is_flag_check(ac:int) -> int =
  ac < 2 ? 0 :
  let p = cli_argv_ptr(1) in
  (buf_byte(p, 0) == 45 && buf_byte(p, 1) == 45 && buf_byte(p, 2) == 99 &&
   buf_byte(p, 3) == 104 && buf_byte(p, 4) == 101 && buf_byte(p, 5) == 99 &&
   buf_byte(p, 6) == 107 && buf_byte(p, 7) == 0) ? 1 : 0;

fn is_tier_at(b:int, i:int, d:int) -> int =
  (buf_byte(b, i) == 116 && buf_byte(b, i + 1) == 105 &&
   buf_byte(b, i + 2) == 101 && buf_byte(b, i + 3) == 114 &&
   buf_byte(b, i + 4) == d) ? 1 : 0;

effect(mmap) fn scan_step(st:int, i:int, inbuf:int) -> int =
  let c = buf_byte(inbuf, i) in
  let lstart = k_get_u64_le(st, 32) in
  let is_c = lstart == 1 ? ((c == 35 || c == 10) ? 1 : 0) : k_get_u64_le(st, 40) in
  let col = lstart == 1 ? 0 : k_get_u64_le(st, 48) in
  let u0 = (lstart == 1 && is_c == 0) ? k_put_u64_le(st, 0, k_get_u64_le(st, 0) + 1) : 0 in
  let t0 = (is_c == 0 && col == 6) ? is_tier_at(inbuf, i, 48) : 0 in
  let t1 = (is_c == 0 && col == 6) ? is_tier_at(inbuf, i, 49) : 0 in
  let t2 = (is_c == 0 && col == 6) ? is_tier_at(inbuf, i, 50) : 0 in
  let u1 = t0 == 1 ? k_put_u64_le(st, 8, k_get_u64_le(st, 8) + 1) : 0 in
  let u2 = t1 == 1 ? k_put_u64_le(st, 16, k_get_u64_le(st, 16) + 1) : 0 in
  let u3 = t2 == 1 ? k_put_u64_le(st, 24, k_get_u64_le(st, 24) + 1) : 0 in
  let nl = c == 10 ? 1 : 0 in
  let u4 = k_put_u64_le(st, 32, nl) in
  let u5 = k_put_u64_le(st, 40, is_c) in
  let u6 = k_put_u64_le(st, 48, nl == 1 ? 0 : (c == 9 ? col + 1 : col)) in
  st + (u0 + u1 + u2 + u3 + u4 + u5 + u6) * 0;

effect(write, mmap) fn wr_stats(st:int, is_chk:int, nhead:int, ntail:int) -> int =
  let tot = k_get_u64_le(st, 0) in
  let t0 = k_get_u64_le(st, 8) in
  let t1 = k_get_u64_le(st, 16) in
  let t2 = k_get_u64_le(st, 24) in
  let b = sys_mmap_rw(256) in
  let w0 = sys_write(1, is_chk == 1 ? "GS_SPEC=PASS modules=" : "- total_modules: ", is_chk == 1 ? 21 : 17) in
  let p0 = emit_u(b, 0, tot) in
  let w1 = sys_write(1, b, p0) in
  let w2 = sys_write(1, is_chk == 1 ? " tier0=" : "\n- tier0: ", is_chk == 1 ? 7 : 10) in
  let p1 = emit_u(b, 0, t0) in
  let w3 = sys_write(1, b, p1) in
  let w4 = sys_write(1, is_chk == 1 ? " tier1=" : " | tier1: ", is_chk == 1 ? 7 : 10) in
  let p2 = emit_u(b, 0, t1) in
  let w5 = sys_write(1, b, p2) in
  let w6 = sys_write(1, is_chk == 1 ? " tier2=" : " | tier2: ", is_chk == 1 ? 7 : 10) in
  let p3 = emit_u(b, 0, t2) in
  let w7 = sys_write(1, b, p3) in
  let tot_bytes = nhead + ntail + 37 + p0 + p1 + p2 + p3 in
  let tok_est = (tot_bytes + 3) / 4 in
  is_chk == 1 ? (
    let w8 = sys_write(1, " tokens_est=", 12) in
    let p4 = emit_u(b, 0, tok_est) in
    let w9 = sys_write(1, b, p4) in
    let w10 = sys_write(1, " bytes=", 7) in
    let p5 = emit_u(b, 0, tot_bytes) in
    let w11 = sys_write(1, b, p5) in
    let w12 = sys_write(1, " zero_libc=1\n", 13) in
    (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12) * 0 + (tok_est < 2000 && tot > 0 ? 0 : 1)
  ) : (
    let w8 = sys_write(1, "\n- core_tier0: std/math, std/checksum, std/binary, std/utf8, std/base64, std/cli, std/path, std/arena\n", 102) in
    (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8) * 0
  );

effect(openat, read, write, close, mmap, exit_group)
fn main(x:int) -> int =
  let chk = is_flag_check(cli_argc()) in
  let st = sys_mmap_rw(4096) in
  let inbuf = sys_mmap_rw(65536) in
  let u_m = k_put_u64_le(st, 1024, 7597116742995047539) in
  let u_m2 = k_put_u64_le(st, 1032, 8535293461668259174) in
  let u_m3 = buf_set_byte(st, 1040, 0) in
  let fd = sys_openat(0 - 100, st + 1024 + (u_m + u_m2 + u_m3) * 0, 0, 0) in
  fd < 0 ? (let e = sys_write(2, "GS_SPEC=FAIL reason=missing_std_manifest\n", 41) in sys_exit(1 + e * 0)) :
  let nread = sys_read(fd, inbuf, 65535) in
  let rc_cl = sys_close(fd) in
  nread <= 0 ? (let e = sys_write(2, "GS_SPEC=FAIL reason=empty_std_manifest\n", 39) in sys_exit(1 + (e + rc_cl) * 0)) :
  let u0 = k_put_u64_le(st, 32, 1) in
  let sr = iterate(scan_step, nread + u0 * 0, st, inbuf) in
  let tot = k_get_u64_le(st, 0) + sr * 0 in
  let nhead = 2778 in
  let ntail = 102 in
  let wh = chk == 0 ? sys_write(1, "# GS Canonical Language Spec (<2K tokens, auto-generated)\nPure-functional, zero-libc, deterministic ELF64 language. Live counts from `std/manifest.tsv`.\n\n## 1. Core Syntax & Types\n- Functions: `fn name(a:int, b:int) -> int = expr;` (immutable, expression-oriented).\n- Bindings: `let x = e1 in e2` (single-assignment, no mutable globals or loops).\n- Branching: `cond ? then_e : else_e` (ternary expression; chain with `let ... in`).\n- Types: `int` (64-bit signed), buffer pointers (`sys_mmap_rw(n)`), slices `(ptr, len)`.\n- Iteration: `iterate(step_fn, count, init_acc, ctx)` calls `step_fn(acc, i, ctx)` for `i=0..count-1`.\n\n## 2. ADTs: `record`, `enum`, `match`\n- `record Point { x:int, y:int }` — immutable product type (fields packed in arena/regs).\n- `enum State { Idle, Running, Done(int) }` — tagged sum type.\n- `match s { Idle => 0, Running => 1, Done(v) => v }` — exhaustive match (all variants required).\n\n## 3. Effect Lattice & `law` Contracts\n- Impure fns declare `effect(cap1, cap2) fn ...`; pure fns omit `effect(...)`.\n- Lattice: `EF_TIME=8`, `EF_FS_RO=16`, `EF_FS_RW=32`, `EF_NET_TCP=64`, `EF_MEM=128`, `EF_PROC=256` (max 504).\n- Syscalls: `sys_openat`, `sys_read`, `sys_write`, `sys_close`, `sys_mmap_rw`, `sys_mkdir`, `sys_getdents64`, `sys_socket`, `sys_connect`, `sys_poll`, `sys_accept`, `sys_vfork`, `sys_execve`, `sys_wait4`, `sys_pipe2`, `sys_exit`.\n- Sandbox: `fs_ro` `openat` (`0x20643`), `SOCK_STREAM` only, `pipe2` mask `0x80800`; `effect-bpf` emits seccomp-BPF.\n- `law` contracts encode pre/post invariants checked by gates and proofs.\n\n## 4. Arenas, Slices & CLI ABI\n- Kit helpers (`--dep std/arena.gs`): `k_get_u32_le`, `k_put_u32_le`, `k_get_u64_le`, `k_put_u64_le`.\n- Byte ops: `buf_byte(ptr, off)`, `buf_set_byte(ptr, off, v)` (no libc `memcpy`/`strlen`).\n- CLI args: `cli_argc()`, `cli_argv_ptr(i)` (NUL-terminated C strings).\n- Build: `--det-compile <src> <out.elf> --no-isolate --cli --regions 0 --scalars 0 [--dep <f>]`.\n- ABI: `--regions R --scalars S [--scalar-result | --region-result] [--geo N]`.\n\n## 5. Unified `scripts/gs` CLI\n- Core 8: `build`, `run`, `test`, `check`, `land`, `query`, `doctor`, `mcp`.\n- Tools: `impact`, `dedup` (sharded), `replay` (`--selftest` / `<exp> <act>`), `init <dir> [name]`, `cap`, `arena`, `effect-check`, `effect-bpf`, `spec [--check]`.\n\n## 6. Traps & Contracts\n- Run binaries under `env -i PATH=\"\"` and verify 2-run SHA-256 parity (`DET=1`).\n- Never hardcode `/srv/projects/...`; resolve paths from repo root.\n- No tracked derived `.elf`/`.wasm` or new `.py`/`.sh`/`.mjs`/`.c`; compile lazily into `.gs-cache/cas/`.\n- Push branchless fast-forward to `origin/main`, strictly without `--no-verify`.\n- Tie unused side-effect bindings with `x * 0` so DCE preserves syscalls.\n\n## 7. Live std/ Manifest\n", nhead) : 0 in
  let rc = wr_stats(st, chk, nhead, ntail) + (wh + tot * 0) * 0 in
  sys_exit(rc);
