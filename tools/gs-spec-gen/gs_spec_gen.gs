// Pure-GS zero-libc live-extracted <2K-token GS spec generator (Mission 3.3).
// Reads std/manifest.tsv and selfhost-pure-gs/runtime/gs_driver_p3.c directly.
// Usage: gs_spec_gen.elf [--check|--json]

effect(mmap) fn emit_b(out:int, pos:int, c:int) -> int =
  let w = buf_set_byte(out, pos, c) in pos + 1 + w * 0;

effect(mmap) fn emit_u(out:int, pos:int, n:int) -> int =
  n >= 1000 ? emit_b(out, emit_b(out, emit_b(out, emit_b(out, pos, 48 + ((n / 1000) % 10)), 48 + ((n / 100) % 10)), 48 + ((n / 10) % 10)), 48 + (n % 10)) :
  n >= 100 ? emit_b(out, emit_b(out, emit_b(out, pos, 48 + ((n / 100) % 10)), 48 + ((n / 10) % 10)), 48 + (n % 10)) :
  n >= 10 ? emit_b(out, emit_b(out, pos, 48 + ((n / 10) % 10)), 48 + (n % 10)) :
  emit_b(out, pos, 48 + (n <= 0 ? 0 : n));

fn flag_mode(ac:int) -> int =
  ac < 2 ? 0 :
  let p = cli_argv_ptr(1) in
  (buf_byte(p, 0) == 45 && buf_byte(p, 1) == 45 && buf_byte(p, 2) == 99 &&
   buf_byte(p, 3) == 104 && buf_byte(p, 4) == 101 && buf_byte(p, 5) == 99 &&
   buf_byte(p, 6) == 107 && buf_byte(p, 7) == 0) ? 1 :
  (buf_byte(p, 0) == 45 && buf_byte(p, 1) == 45 && buf_byte(p, 2) == 106 &&
   buf_byte(p, 3) == 115 && buf_byte(p, 4) == 111 && buf_byte(p, 5) == 110 &&
   buf_byte(p, 6) == 0) ? 2 : 0;

fn is_tier_at(b:int, i:int, d:int) -> int =
  (buf_byte(b, i) == 116 && buf_byte(b, i + 1) == 105 &&
   buf_byte(b, i + 2) == 101 && buf_byte(b, i + 3) == 114 &&
   buf_byte(b, i + 4) == d) ? 1 : 0;

effect(mmap) fn scan_manifest(st:int, i:int, inbuf:int) -> int =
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

// Check "#define EF_" at start of line i (skipping "EF_MAX_FNS")
fn is_ef_def_at(b:int, i:int) -> int =
  (buf_byte(b, i) == 35 && buf_byte(b, i + 1) == 100 && buf_byte(b, i + 2) == 101 &&
   buf_byte(b, i + 3) == 102 && buf_byte(b, i + 4) == 105 && buf_byte(b, i + 5) == 110 &&
   buf_byte(b, i + 6) == 101 && buf_byte(b, i + 7) == 32 &&
   buf_byte(b, i + 8) == 69 && buf_byte(b, i + 9) == 70 && buf_byte(b, i + 10) == 95) ? 1 : 0;

fn is_ef_max_at(b:int, i:int) -> int =
  (buf_byte(b, i + 11) == 77 && buf_byte(b, i + 12) == 65 && buf_byte(b, i + 13) == 88) ? 1 : 0;

// State offsets in st: 64=ef_lstart 72=ef_mode(0=scan,1=name,2=gap,3=val) 80=ef_count 88=ef_emitted 96=ef_pos 104=ef_buf_ptr
effect(mmap) fn ef_put(st:int, ch:int) -> int =
  let pos = k_get_u64_le(st, 96) in
  pos >= 500 ? 0 :
  let eb = k_get_u64_le(st, 104) in
  let w = buf_set_byte(eb, pos, ch) in
  k_put_u64_le(st, 96, pos + 1 + w * 0);

effect(mmap) fn scan_ef_step(st:int, i:int, src:int) -> int =
  let c = buf_byte(src, i) in
  let mode = k_get_u64_le(st, 72) in
  let ls = k_get_u64_le(st, 64) in
  let u_ls = k_put_u64_le(st, 64, c == 10 ? 1 : 0) in
  mode == 0 ? (
    (ls == 1 && is_ef_def_at(src, i) == 1 && is_ef_max_at(src, i) == 0) ? (
      let cnt = k_get_u64_le(st, 80) in
      let u_sep = cnt > 0 ? (ef_put(st, 44) + ef_put(st, 32)) : 0 in
      let u_cnt = k_put_u64_le(st, 80, cnt + 1) in
      let u_em = k_put_u64_le(st, 96, k_get_u64_le(st, 96)) in
      let u_f = (k_get_u64_le(st, 96) < 490) ? k_put_u64_le(st, 88, k_get_u64_le(st, 88) + 1) : 0 in
      let u_w = ef_put(st, 69) in
      let u_m = k_put_u64_le(st, 72, 1) in
      let u_skip = k_put_u64_le(st, 112, i + 8) in
      st + (u_ls + u_sep + u_cnt + u_em + u_f + u_w + u_m + u_skip) * 0
    ) : st + u_ls * 0
  ) :
  let sk = k_get_u64_le(st, 112) in
  i <= sk ? st + u_ls * 0 :
  mode == 1 ? (
    (c == 32 || c == 9) ? (
      let u_eq = ef_put(st, 61) in
      let u_m = k_put_u64_le(st, 72, 2) in
      st + (u_ls + u_eq + u_m) * 0
    ) : (
      let u_w = ef_put(st, c) in
      st + (u_ls + u_w) * 0
    )
  ) :
  mode == 2 ? (
    (c == 32 || c == 9) ? st + u_ls * 0 :
    (c == 10 || c == 13) ? (let u_m = k_put_u64_le(st, 72, 0) in st + (u_ls + u_m) * 0) :
    (let u_w = ef_put(st, c) in let u_m = k_put_u64_le(st, 72, 3) in st + (u_ls + u_w + u_m) * 0)
  ) : (
    (c >= 48 && c <= 57) ? (let u_w = ef_put(st, c) in st + (u_ls + u_w) * 0) :
    (let u_m = k_put_u64_le(st, 72, 0) in st + (u_ls + u_m) * 0)
  );

effect(read, mmap) fn read_all_step(st:int, k:int, ctx:int) -> int =
  let done = k_get_u64_le(st, 128) in
  done == 1 ? st :
  let fd = k_get_u64_le(st, 120) in
  let pos = k_get_u64_le(st, 136) in
  let rem = 524280 - pos in
  rem <= 0 ? (let u = k_put_u64_le(st, 128, 1) in st + u * 0) :
  let n = sys_read(fd, ctx + pos, rem > 65535 ? 65535 : rem) in
  n <= 0 ? (let u = k_put_u64_le(st, 128, 1) in st + u * 0) :
  let u = k_put_u64_le(st, 136, pos + n) in
  st + u * 0;

effect(write, mmap) fn wr_summary(st:int, mode:int, nhead:int, nmid:int, ntail:int) -> int =
  let tot = k_get_u64_le(st, 0) in
  let t0 = k_get_u64_le(st, 8) in
  let t1 = k_get_u64_le(st, 16) in
  let t2 = k_get_u64_le(st, 24) in
  let efc = k_get_u64_le(st, 80) in
  let efe = k_get_u64_le(st, 88) in
  let efl = k_get_u64_le(st, 96) in
  let eb = k_get_u64_le(st, 104) in
  let b = sys_mmap_rw(256) in
  let p0 = emit_u(b, 0, tot) in
  let p1 = emit_u(b, 16, t0) - 16 in
  let p2 = emit_u(b, 32, t1) - 32 in
  let p3 = emit_u(b, 48, t2) - 48 in
  let p4 = emit_u(b, 64, efc) - 64 in
  let tot_bytes = nhead + efl + nmid + ntail + 37 + p0 + p1 + p2 + p3 in
  let tok_est = (tot_bytes + 3) / 4 in
  let ok = (tot > 0 && efc > 0 && efe == efc && tok_est < 2000) ? 1 : 0 in
  mode == 1 ? (
    ok == 0 ? (
      let w = sys_write(2, "GS_SPEC=FAIL reason=completeness_or_budget\n", 43) in
      1 + w * 0
    ) : (
      let w0 = sys_write(1, "GS_SPEC=PASS modules=", 21) in
      let w1 = sys_write(1, b, p0) in
      let w2 = sys_write(1, " tier0=", 7) in
      let w3 = sys_write(1, b + 16, p1) in
      let w4 = sys_write(1, " tier1=", 7) in
      let w5 = sys_write(1, b + 32, p2) in
      let w6 = sys_write(1, " tier2=", 7) in
      let w7 = sys_write(1, b + 48, p3) in
      let w8 = sys_write(1, " effects=", 9) in
      let w9 = sys_write(1, b + 64, p4) in
      let w10 = sys_write(1, " tokens_est=", 12) in
      let p5 = emit_u(b, 80, tok_est) - 80 in
      let w11 = sys_write(1, b + 80, p5) in
      let w12 = sys_write(1, " bytes=", 7) in
      let p6 = emit_u(b, 96, tot_bytes) - 96 in
      let w13 = sys_write(1, b + 96, p6) in
      let w14 = sys_write(1, " zero_libc=1\n", 13) in
      (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14) * 0
    )
  ) :
  mode == 2 ? (
    let p5 = emit_u(b, 80, tok_est) - 80 in
    let p6 = emit_u(b, 96, tot_bytes) - 96 in
    let w0 = sys_write(1, "{\"status\":\"", 11) in
    let w1 = sys_write(1, ok == 1 ? "PASS" : "FAIL", 4) in
    let w2 = sys_write(1, "\",\"modules\":", 12) in
    let w3 = sys_write(1, b, p0) in
    let w4 = sys_write(1, ",\"tier0\":", 9) in
    let w5 = sys_write(1, b + 16, p1) in
    let w6 = sys_write(1, ",\"tier1\":", 9) in
    let w7 = sys_write(1, b + 32, p2) in
    let w8 = sys_write(1, ",\"tier2\":", 9) in
    let w9 = sys_write(1, b + 48, p3) in
    let w10 = sys_write(1, ",\"effects\":", 11) in
    let w11 = sys_write(1, b + 64, p4) in
    let w12 = sys_write(1, ",\"tokens_est\":", 14) in
    let w13 = sys_write(1, b + 80, p5) in
    let w14 = sys_write(1, ",\"bytes\":", 9) in
    let w15 = sys_write(1, b + 96, p6) in
    let w16 = sys_write(1, ",\"effect_list\":\"", 16) in
    let w17 = sys_write(1, eb, efl) in
    let w18 = sys_write(1, "\",\"zero_libc\":1}\n", 17) in
    (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18) * 0 + (ok == 1 ? 0 : 1)
  ) : (
    let w0 = sys_write(1, "# GS Canonical Language Spec (<2K tokens, live-extracted)\nPure-functional, zero-libc, deterministic ELF64 language.\nGenerated live from `std/manifest.tsv` and `gs_driver_p3.c`.\n\n## 1. Core Syntax & Types\n- Functions: `fn name(a:int, b:int) -> int = expr;` (immutable, expression-oriented).\n- Bindings: `let x = e1 in e2` (single-assignment, no mutable globals or loops).\n- Branching: `cond ? then_e : else_e` (ternary; chain with `let ... in`).\n- Types: `int` (64-bit signed), buffer pointers (`sys_mmap_rw(n)`), slices `(ptr, len)`.\n- Iteration: `iterate(step_fn, count, init_acc, ctx)` calls `step_fn(acc, i, ctx)`.\n\n## 2. ADTs: `record`, `enum`, `match`\n- `record Point { x:int, y:int }` — immutable product type.\n- `enum State { Idle, Running, Done(int) }` — tagged sum type.\n- `match s { Idle => 0, Running => 1, Done(v) => v }` — exhaustive match.\n\n## 3. Live Compiler Effect Lattice & `law` Contracts\n- Impure fns declare `effect(cap1, cap2) fn ...`; pure fns omit `effect(...)`.\n- Live `EF_*` bits (extracted from compiler): ", 1039) in
    let w1 = sys_write(1, eb, efl) in
    let w2 = sys_write(1, "\n- Syscalls: `sys_openat`, `sys_read`, `sys_write`, `sys_close`, `sys_mmap_rw`, `sys_mkdir`, `sys_getdents64`, `sys_socket`, `sys_connect`, `sys_poll`, `sys_accept`, `sys_vfork`, `sys_execve`, `sys_wait4`, `sys_pipe2`, `sys_exit`.\n- Sandbox: `fs_ro` `openat` (`0x20643`), `SOCK_STREAM` only, `pipe2` mask `0x80800`; `effect-bpf` emits seccomp-BPF.\n- `law` contracts encode pre/post invariants checked by gates and proofs.\n\n## 4. Arenas, Slices & CLI ABI\n- Kit helpers (`--dep std/arena.gs`): `k_get_u32_le`, `k_put_u32_le`, `k_get_u64_le`, `k_put_u64_le`.\n- Byte ops: `buf_byte(ptr, off)`, `buf_set_byte(ptr, off, v)` (no libc `memcpy`/`strlen`).\n- CLI args: `cli_argc()`, `cli_argv_ptr(i)` (NUL-terminated C strings).\n- Build: `--det-compile <src> <out.elf> --no-isolate --cli --regions 0 --scalars 0 [--dep <f>]`.\n- ABI: `--regions R --scalars S [--scalar-result | --region-result] [--geo N]`.\n\n## 5. Unified `scripts/gs` CLI\n- Core 8: `build`, `run`, `test`, `check`, `land`, `query`, `doctor`, `mcp`.\n- Tools: `impact`, `dedup`, `replay` (`--selftest` / `<exp> <act>`), `init <dir> [name]`, `cap`, `arena`, `effect-check`, `effect-bpf`, `spec [--check|--json]`.\n\n## 6. Traps & Contracts\n- String literals are NOT NUL-terminated for `sys_openat`; copy path into `mmap` with trailing `0` and use `0 - 100` for `AT_FDCWD`.\n- Run binaries under `env -i PATH=\"\"` and verify 2-run SHA-256 parity (`DET=1`).\n- Never hardcode `/srv/projects/...`; resolve paths dynamically from repo root.\n- No tracked derived `.elf`/`.wasm` or new `.py`/`.sh`/`.mjs`/`.c`; compile lazily into `.gs-cache/cas/`.\n- Push branchless fast-forward to `origin/main`, strictly without `--no-verify`.\n- Tie unused side-effect bindings with `x * 0` so DCE preserves syscalls.\n\n## 7. Live std/ Manifest\n", 1772) in
    let w3 = sys_write(1, "- total_modules: ", 17) in
    let w4 = sys_write(1, b, p0) in
    let w5 = sys_write(1, "\n- tier0: ", 10) in
    let w6 = sys_write(1, b + 16, p1) in
    let w7 = sys_write(1, " | tier1: ", 10) in
    let w8 = sys_write(1, b + 32, p2) in
    let w9 = sys_write(1, " | tier2: ", 10) in
    let w10 = sys_write(1, b + 48, p3) in
    let w11 = sys_write(1, "\n- core_tier0: std/math, std/checksum, std/binary, std/utf8, std/base64, std/cli, std/path, std/arena\n\n## 8. Canonical std/kit Idioms\n- Stream state: keep accumulators in `st` (`k_get_u64_le`/`k_put_u64_le` + `iterate(step, n, st, buf)`) — no manual bit-packing.\n- Cross-mod: `import \"std/kit\"` auto-enables `--cli --regions 0 --scalars 0 --no-isolate --scalar-result`; add `--dep mod.gs` for shared fns.\n- Pure entry: `fn main() -> int = expr;` needs explicit `--cli --regions 0 --scalars 0` (or `import \"std/kit\"`).\n", 520) in
    (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11) * 0 + (ok == 1 ? 0 : 1)
  );

effect(openat, read, write, close, mmap, exit_group)
fn main(x:int) -> int =
  let mode = flag_mode(cli_argc()) in
  let st = sys_mmap_rw(4096) in
  let mbuf = sys_mmap_rw(65536) in
  let cbuf = sys_mmap_rw(524288) in
  let eb = sys_mmap_rw(1024) in
  let pm_1024_0 = k_put_u64_le(st, 1024, 7597116742995047539) in
  let pm_1024_1 = k_put_u64_le(st, 1032, 8535293461668259174) in
  let pm_1024_2 = buf_set_byte(st, 1040, 0) in
  let fd1 = sys_openat(0 - 100, st + 1024 + (pm_1024_0 + pm_1024_1 + pm_1024_2) * 0, 0, 0) in
  fd1 < 0 ? (let e = sys_write(2, "GS_SPEC=FAIL reason=missing_std_manifest\n", 41) in sys_exit(1 + e * 0)) :
  let nr1 = sys_read(fd1, mbuf, 65535) in
  let cl1 = sys_close(fd1) in
  nr1 <= 0 ? (let e = sys_write(2, "GS_SPEC=FAIL reason=empty_std_manifest\n", 39) in sys_exit(1 + (e + cl1) * 0)) :
  let um0 = k_put_u64_le(st, 32, 1) in
  let sr1 = iterate(scan_manifest, nr1 + um0 * 0, st, mbuf) in
  let pm_1152_0 = k_put_u64_le(st, 1152, 8391173024907027827) in
  let pm_1152_1 = k_put_u64_le(st, 1160, 8315665150698156077) in
  let pm_1152_2 = k_put_u64_le(st, 1168, 7308613719082496559) in
  let pm_1152_3 = k_put_u64_le(st, 1176, 8532476744453809967) in
  let pm_1152_4 = k_put_u64_le(st, 1184, 27916821157868133) in
  let fd2 = sys_openat(0 - 100, st + 1152 + (pm_1152_0 + pm_1152_1 + pm_1152_2 + pm_1152_3 + pm_1152_4) * 0, 0, 0) in
  fd2 < 0 ? (let e = sys_write(2, "GS_SPEC=FAIL reason=missing_compiler_src\n", 41) in sys_exit(1 + (e + sr1) * 0)) :
  let uc0 = k_put_u64_le(st, 120, fd2) in
  let uc1 = k_put_u64_le(st, 128, 0) in
  let uc2 = k_put_u64_le(st, 136, 0) in
  let rr = iterate(read_all_step, 16 + (uc0 + uc1 + uc2) * 0, st, cbuf) in
  let nr2 = k_get_u64_le(st, 136) + rr * 0 in
  let cl2 = sys_close(fd2) in
  let ue0 = k_put_u64_le(st, 64, 1) in
  let ue1 = k_put_u64_le(st, 72, 0) in
  let ue2 = k_put_u64_le(st, 104, eb) in
  let sr2 = iterate(scan_ef_step, nr2 + (cl2 + ue0 + ue1 + ue2) * 0, st, cbuf) in
  let rc = wr_summary(st, mode, 1039, 1772, 520) + sr2 * 0 in
  sys_exit(rc);
