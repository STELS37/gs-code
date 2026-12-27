import "std/arena.gs"
// Pure-GS zero-libc live-extracted <2K-token GS spec generator (Mission 3.3).
// Reads std/manifest.tsv and tools/gs-spec-gen/gs_compiler_decl.gs directly.
// Extracts live std/ module counts, EF_* effect lattice, and E_* diagnostic codes.
// Usage: gs_spec_gen.elf [--llm|--check|--json]

/// Append one byte to output buffer at position.
effect(mmap) fn emit_b(out:int, pos:int, c:int) -> int =
  let w = buf_set_byte(out, pos, c) in pos + 1 + w * 0;

/// Format unsigned decimal integer into output buffer at position.
effect(mmap) fn emit_u(out:int, pos:int, n:int) -> int =
  n >= 1000 ? emit_b(out, emit_b(out, emit_b(out, emit_b(out, pos, 48 + ((n / 1000) % 10)), 48 + ((n / 100) % 10)), 48 + ((n / 10) % 10)), 48 + (n % 10)) :
  n >= 100 ? emit_b(out, emit_b(out, emit_b(out, pos, 48 + ((n / 100) % 10)), 48 + ((n / 10) % 10)), 48 + (n % 10)) :
  n >= 10 ? emit_b(out, emit_b(out, pos, 48 + ((n / 10) % 10)), 48 + (n % 10)) :
  emit_b(out, pos, 48 + (n <= 0 ? 0 : n));

/// Parse CLI argument count ac into the spec generator operating mode.
fn flag_mode(ac:int) -> int =
  ac < 2 ? 0 :
  let p = cli_argv_ptr(1) in
  (buf_byte(p, 0) == 45 && buf_byte(p, 1) == 45 && buf_byte(p, 2) == 99 &&
   buf_byte(p, 3) == 104 && buf_byte(p, 4) == 101 && buf_byte(p, 5) == 99 &&
   buf_byte(p, 6) == 107 && buf_byte(p, 7) == 0) ? 1 :
  (buf_byte(p, 0) == 45 && buf_byte(p, 1) == 45 && buf_byte(p, 2) == 106 &&
   buf_byte(p, 3) == 115 && buf_byte(p, 4) == 111 && buf_byte(p, 5) == 110 &&
   buf_byte(p, 6) == 0) ? 2 :
  (buf_byte(p, 0) == 45 && buf_byte(p, 1) == 45 && buf_byte(p, 2) == 108 &&
   buf_byte(p, 3) == 108 && buf_byte(p, 4) == 109 && buf_byte(p, 5) == 0) ? 3 :
  (buf_byte(p, 0) == 45 ? 4 : 0);

/// Check whether buffer b at offset i matches the tier directive prefix.
fn is_tier_at(b:int, i:int, d:int) -> int =
  (buf_byte(b, i) == 116 && buf_byte(b, i + 1) == 105 &&
   buf_byte(b, i + 2) == 101 && buf_byte(b, i + 3) == 114 &&
   buf_byte(b, i + 4) == d) ? 1 : 0;

/// Scan manifest input buffer bytes and count catalog entries.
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

// Check pure-GS "fn EF_" declaration at start of line i (skipping "EF_MAX_*")
/// Check whether buffer b at offset i matches the default effect directive.
fn is_ef_def_at(b:int, i:int) -> int =
  (buf_byte(b, i) == 102 && buf_byte(b, i + 1) == 110 && buf_byte(b, i + 2) == 32 &&
   buf_byte(b, i + 3) == 69 && buf_byte(b, i + 4) == 70 && buf_byte(b, i + 5) == 95) ? 1 : 0;

/// Check whether buffer b at offset i matches the maximum effect directive.
fn is_ef_max_at(b:int, i:int) -> int =
  (buf_byte(b, i + 6) == 77 && buf_byte(b, i + 7) == 65 && buf_byte(b, i + 8) == 88) ? 1 : 0;

// State offsets in st: 64=ef_lstart 72=ef_mode 80=ef_count 88=ef_emitted 96=ef_pos 104=ef_buf_ptr 112=ef_skip
/// Append one byte into the effect-token staging buffer.
effect(mmap) fn ef_put(st:int, ch:int) -> int =
  let pos = k_get_u64_le(st, 96) in
  pos >= 500 ? 0 :
  let eb = k_get_u64_le(st, 104) in
  let w = buf_set_byte(eb, pos, ch) in
  k_put_u64_le(st, 96, pos + 1 + w * 0);

/// Iteration step scanning source bytes for effect declarations.
effect(mmap) fn scan_ef_step(st:int, i:int, src:int) -> int =
  let c = buf_byte(src, i) in
  let mode = k_get_u64_le(st, 72) in
  let ls = k_get_u64_le(st, 64) in
  let u_ls = k_put_u64_le(st, 64, c == 10 ? 1 : 0) in
  let _hit = (ls == 1 && c == 35) ? k_put_u64_le(st, 280, k_get_u64_le(st, 280) + 1) : 0 in
  mode == 0 ? (
    ((i == 0 || ls == 1) && is_ef_def_at(src, i) == 1 && is_ef_max_at(src, i) == 0) ? (
      let cnt = k_get_u64_le(st, 80) in
      let u_sep = cnt > 0 ? (ef_put(st, 44) + ef_put(st, 32)) : 0 in
      let u_cnt = k_put_u64_le(st, 80, cnt + 1) in
      let u_f = (k_get_u64_le(st, 96) < 490) ? k_put_u64_le(st, 88, k_get_u64_le(st, 88) + 1) : 0 in
      let u_w = ef_put(st, 69) in
      let u_m = k_put_u64_le(st, 72, 1) in
      let u_skip = k_put_u64_le(st, 112, i + 3) in
      st + (_hit + u_ls + u_sep + u_cnt + u_f + u_w + u_m + u_skip) * 0
    ) : st + (_hit + u_ls) * 0
  ) :
  let sk = k_get_u64_le(st, 112) in
  i <= sk ? st + (_hit + u_ls) * 0 :
  mode == 1 ? (
    (c == 40 || c == 32 || c == 9) ? (
      let u_eq = ef_put(st, 61) in
      let u_m = k_put_u64_le(st, 72, 2) in
      st + (_hit + u_ls + u_eq + u_m) * 0
    ) : (
      let u_w = ef_put(st, c) in
      st + (_hit + u_ls + u_w) * 0
    )
  ) :
  mode == 2 ? (
    (c == 10 || c == 13) ? (let u_m = k_put_u64_le(st, 72, 0) in st + (_hit + u_ls + u_m) * 0) :
    (c >= 48 && c <= 57) ? (let u_w = ef_put(st, c) in let u_m = k_put_u64_le(st, 72, 3) in st + (_hit + u_ls + u_w + u_m) * 0) :
    st + (_hit + u_ls) * 0
  ) : (
    (c >= 48 && c <= 57) ? (let u_w = ef_put(st, c) in st + (_hit + u_ls + u_w) * 0) :
    (let u_m = k_put_u64_le(st, 72, 0) in st + (_hit + u_ls + u_m) * 0)
  );

// Live E_* diagnostic code scanner & deduplicator.
// State offsets in st:
//   200=d_count 208=d_pos 216=dbuf_ptr 224=d_mode 232=d_hash_ptr
//   240=d_start 248=d_hash 256=d_len 264=d_emitted 272=d_seen
/// Check whether byte c is a valid effect identifier character.
fn is_e_ch(c:int) -> int =
  ((c >= 65 && c <= 90) || (c >= 48 && c <= 57) || c == 95) ? 1 : 0;

/// Append one byte into the diagnostic-code staging buffer.
effect(mmap) fn d_put(st:int, ch:int) -> int =
  let pos = k_get_u64_le(st, 208) in
  pos >= 2000 ? 0 :
  let db = k_get_u64_le(st, 216) in
  let w = buf_set_byte(db, pos, ch) in
  k_put_u64_le(st, 208, pos + 1 + w * 0);

/// Iteration step checking whether diagnostic code was already seen.
effect(mmap) fn d_seen_step(st:int, k:int, ctx:int) -> int =
  let ht = k_get_u64_le(st, 232) in
  let h = k_get_u64_le(st, 248) in
  k_get_u64_le(ht, k * 8) == h ? (let u = k_put_u64_le(st, 272, 1) in st + (u + ctx) * 0) : st + ctx * 0;

/// Iteration step copying diagnostic code bytes into table slot.
effect(mmap) fn d_copy_step(st:int, k:int, src:int) -> int =
  let ds = k_get_u64_le(st, 240) in
  let u = d_put(st, buf_byte(src, ds + k)) in
  st + u * 0;

/// Deduplicate and commit staged diagnostic code into table.
effect(mmap) fn d_commit(st:int, src:int) -> int =
  let cnt = k_get_u64_le(st, 200) in
  let dlen = k_get_u64_le(st, 256) in
  let u0 = k_put_u64_le(st, 272, 0) in
  let s1 = iterate(d_seen_step, cnt + u0 * 0, st, 0) in
  let seen = k_get_u64_le(s1, 272) in
  (seen == 1 || cnt >= 128) ? s1 :
  let ht = k_get_u64_le(s1, 232) in
  let h = k_get_u64_le(s1, 248) in
  let uh = k_put_u64_le(ht, cnt * 8, h) in
  let usep = cnt > 0 ? (d_put(s1, 44) + d_put(s1, 32)) : 0 in
  let s2 = iterate(d_copy_step, dlen + (uh + usep) * 0, s1, src) in
  let uc = k_put_u64_le(s2, 200, cnt + 1) in
  let ue = k_get_u64_le(s2, 208) < 1990 ? k_put_u64_le(s2, 264, k_get_u64_le(s2, 264) + 1) : 0 in
  s2 + (uc + ue) * 0;

/// Iteration step scanning source bytes for diagnostic code literals.
effect(mmap) fn scan_diag_step(st:int, i:int, src:int) -> int =
  let c = buf_byte(src, i) in
  let dm = k_get_u64_le(st, 224) in
  dm == 0 ? (
    (c == 34 && buf_byte(src, i + 1) == 69 && buf_byte(src, i + 2) == 95 && is_e_ch(buf_byte(src, i + 3)) == 1) ? (
      let u1 = k_put_u64_le(st, 224, 1) in
      let u2 = k_put_u64_le(st, 240, i + 1) in
      let u3 = k_put_u64_le(st, 248, 5381) in
      let u4 = k_put_u64_le(st, 256, 0) in
      st + (u1 + u2 + u3 + u4) * 0
    ) : st
  ) : (
    (is_e_ch(c) == 1 && k_get_u64_le(st, 256) < 40) ? (
      let nh = ((k_get_u64_le(st, 248) * 33) + c) & 281474976710655 in
      let u1 = k_put_u64_le(st, 248, nh) in
      let u2 = k_put_u64_le(st, 256, k_get_u64_le(st, 256) + 1) in
      st + (u1 + u2) * 0
    ) : (
      let s1 = (c == 34 && k_get_u64_le(st, 256) >= 4) ? d_commit(st, src) : st in
      let ur = k_put_u64_le(s1, 224, 0) in
      s1 + ur * 0
    )
  );

/// Iteration step reading input specification bytes from stdin.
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

/// Write spec generation mode and section counts to stdout.
effect(write, mmap) fn wr_summary(st:int, mode:int, nhead:int, nmid:int, ntail:int) -> int =
  let tot = k_get_u64_le(st, 0) in
  let t0 = k_get_u64_le(st, 8) in
  let t1 = k_get_u64_le(st, 16) in
  let t2 = k_get_u64_le(st, 24) in
  let efc = k_get_u64_le(st, 80) in
  let efe = k_get_u64_le(st, 88) in
  let efl = k_get_u64_le(st, 96) in
  let eb = k_get_u64_le(st, 104) in
  let dc = k_get_u64_le(st, 200) in
  let dl = k_get_u64_le(st, 208) in
  let db = k_get_u64_le(st, 216) in
  let de = k_get_u64_le(st, 264) in
  let b = sys_mmap_rw(256) in
  let p0 = emit_u(b, 0, tot) in
  let p1 = emit_u(b, 16, t0) - 16 in
  let p2 = emit_u(b, 32, t1) - 32 in
  let p3 = emit_u(b, 48, t2) - 48 in
  let p4 = emit_u(b, 64, efc) - 64 in
  let p7 = emit_u(b, 112, dc) - 112 in
  let tot_bytes = nhead + efl + nmid + 47 + p0 + p1 + p2 + p3 + ntail + dl + 1 in
  let tok_est = (tot_bytes + 3) / 4 in
  let ok = (tot > 0 && efc > 0 && efe == efc && dc > 0 && de == dc && tok_est < 2000) ? 1 : 0 in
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
      let w9b = sys_write(1, " diags=", 7) in
      let w9c = sys_write(1, b + 112, p7) in
      let w10 = sys_write(1, " tokens_est=", 12) in
      let p5 = emit_u(b, 80, tok_est) - 80 in
      let w11 = sys_write(1, b + 80, p5) in
      let w12 = sys_write(1, " bytes=", 7) in
      let p6 = emit_u(b, 96, tot_bytes) - 96 in
      let w13 = sys_write(1, b + 96, p6) in
      let w14 = sys_write(1, " zero_libc=1\n", 13) in
      (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w9b + w9c + w10 + w11 + w12 + w13 + w14) * 0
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
    let w11b = sys_write(1, ",\"diags\":", 9) in
    let w11c = sys_write(1, b + 112, p7) in
    let w12 = sys_write(1, ",\"tokens_est\":", 14) in
    let w13 = sys_write(1, b + 80, p5) in
    let w14 = sys_write(1, ",\"bytes\":", 9) in
    let w15 = sys_write(1, b + 96, p6) in
    let w16 = sys_write(1, ",\"effect_list\":\"", 16) in
    let w17 = sys_write(1, eb, efl) in
    let w17b = sys_write(1, "\",\"diag_list\":\"", 15) in
    let w17c = sys_write(1, db, dl) in
    let w18 = sys_write(1, "\",\"zero_libc\":1}\n", 17) in
    (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w11b + w11c + w12 + w13 + w14 + w15 + w16 + w17 + w17b + w17c + w18) * 0 + (ok == 1 ? 0 : 1)
  ) : (
    let w0 = sys_write(1, "# GS Canonical Language Spec (<2K tokens, live-extracted)\nPure-functional, zero-libc, deterministic ELF64 language.\nGenerated live from `std/manifest.tsv` and `gs_compiler_decl.gs`.\n\n## 1. Core Syntax & Types\n- Functions: `fn name(a:int, b:int) -> int = expr;` (immutable, expression-oriented).\n- Bindings: `let x = e1 in e2` (single-assignment, no mutable globals or loops).\n- Branching: `cond ? then_e : else_e` (ternary; chain with `let ... in`).\n- Types: `int` (64-bit signed), buffer pointers (`sys_mmap_rw(n)`), slices `(ptr, len)`.\n- Iteration: `iterate(step_fn, count, init_acc, ctx)` calls `step_fn(acc, i, ctx)`.\n\n## 2. ADTs: `record`, `enum`, `match`\n- `record Point { x:int, y:int }` — immutable product type.\n- `enum State { Idle, Running, Done(int) }` — tagged sum type.\n- `match s { Idle => 0, Running => 1, Done(v) => v }` — exhaustive match.\n\n## 3. Live Compiler Effect Lattice & `law` Contracts\n- Impure fns declare `effect(cap1, cap2) fn ...`; pure fns omit `effect(...)`.\n- Live `EF_*` bits (extracted from compiler): ", 1044) in
    let w1 = sys_write(1, eb, efl) in
    let w2 = sys_write(1, "\n- Syscalls: `sys_openat`, `sys_read`, `sys_write`, `sys_close`, `sys_mmap_rw`, `sys_mkdir`, `sys_getdents64`, `sys_socket`, `sys_connect`, `sys_poll`, `sys_accept`, `sys_vfork`, `sys_execve`, `sys_wait4`, `sys_pipe2`, `sys_fsync`, `sys_statfs`, `sys_exit`.\n- Sandbox: `fs_ro` `openat` (`0x20643`), `SOCK_STREAM` only, `pipe2` mask `0x80800`; `effect-bpf` emits seccomp-BPF.\n- `law` contracts encode pre/post invariants checked by gates and proofs.\n\n## 4. Arenas, Slices & CLI ABI\n- Kit helpers (`--dep std/arena.gs`): `k_get_u32_le`, `k_put_u32_le`, `k_get_u64_le`, `k_put_u64_le`.\n- Byte ops: `buf_byte(ptr, off)`, `buf_set_byte(ptr, off, v)` (no libc `memcpy`/`strlen`).\n- CLI args: `cli_argc()`, `cli_argv_ptr(i)` (NUL-terminated C strings).\n- Build: `--det-compile <src> <out.elf> --no-isolate --cli --regions 0 --scalars 0 [--dep <f>]`.\n- ABI: `--regions R --scalars S [--scalar-result | --region-result] [--geo N]`.\n\n## 5. Monolithic `gs` CLI\n- Live cmds: `brief <sym|file>`, `status [sock] [key]`, `doctor`, `build`, `run`, `test`, `check`, `verify`, `land`, `query`, `patch`, `graph`, `replay`, `spec [--llm|--check|--json]`, `help`.\n- Spec/oracle: `gs-spec [--llm|--check|--json]`; targets: `x86_64`, `aarch64`, `wasm32`.\n\n## 6. Traps & Contracts\n- String literals are NOT NUL-terminated for `sys_openat`; copy path into `mmap` with trailing `0` and use `0 - 100` for `AT_FDCWD`.\n- Run binaries under `env -i PATH=\"\"` and verify 2-run SHA-256 parity (`DET=1`).\n- Never hardcode `/srv/projects/...`; resolve paths dynamically from repo root.\n- No tracked derived `.elf`/`.wasm` or new `.py`/`.sh`/`.mjs`/`.c`; compile lazily into `.gs-cache/cas/`.\n- Push branchless fast-forward to `origin/main`, strictly without `--no-verify`.\n- Tie unused side-effect bindings with `x * 0` so DCE preserves syscalls.\n- String literals cannot be passed to user fns (even via `let s = \"lit\"`; triggers opaque `E_S2_RESOLVE`). Use literals only in direct `sys_write(fd, \"lit\", len)`, or write bytes via `buf_set_byte`/`k_put_u64_le` into an `mmap` buf and pass `(ptr, len)`.\n- Standalone executables require `effect(...)` on `fn main`; without `--cli`, pure `fn main` compiles as an 8-byte stdin filter and exits `2` on EOF.\n\n## 7. Live std/ Manifest\n", 2243) in
    let w3 = sys_write(1, "- total_modules: ", 17) in
    let w4 = sys_write(1, b, p0) in
    let w5 = sys_write(1, "\n- tier0: ", 10) in
    let w6 = sys_write(1, b + 16, p1) in
    let w7 = sys_write(1, " | tier1: ", 10) in
    let w8 = sys_write(1, b + 32, p2) in
    let w9 = sys_write(1, " | tier2: ", 10) in
    let w10 = sys_write(1, b + 48, p3) in
    let w11 = sys_write(1, "\n- core_tier0: std/math, std/checksum, std/binary, std/utf8, std/base64, std/cli, std/path, std/arena\n\n## 8. Canonical std/kit Idioms\n- Stream state: keep accumulators in `st` (`k_get_u64_le`/`k_put_u64_le` + `iterate(step, n, st, buf)`) — no manual bit-packing.\n- Cross-mod: `import \"std/kit\"` auto-enables `--cli --regions 0 --scalars 0 --no-isolate --scalar-result`; add `--dep mod.gs` for shared fns.\n- Pure entry: `fn main() -> int = expr;` needs explicit `--cli --regions 0 --scalars 0` (or `import \"std/kit\"`).\n\n## 9. Live Diagnostics & Seccomp Flags\n- Error line: `GS_ERR|<code>|<file>:<line>:<col>|<hint>`.\n- Isolation flags: `--isolate`, `--no-isolate`, `--sys-fs-dir`, `--effect-mask`.\n- Live `E_*` codes (extracted from compiler): ", 745) in
    let w12 = sys_write(1, db, dl) in
    let w13 = sys_write(1, "\n", 1) in
    (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13) * 0 + (ok == 1 ? 0 : 1)
  );

effect(openat, read, write, close, mmap, exit_group)
/// Entry point for generating GS compiler specification declarations.
fn main(x:int) -> int =
  let mode = flag_mode(cli_argc()) in
  mode == 4 ? (let e = sys_write(2, "GS_SPEC=FAIL reason=unknown_flag usage=[--llm|--check|--json]\n", 62) in sys_exit(2 + e * 0)) :
  let st = sys_mmap_rw(4096) in
  let mbuf = sys_mmap_rw(65536) in
  let cbuf = sys_mmap_rw(524288) in
  let eb = sys_mmap_rw(1024) in
  let db = sys_mmap_rw(2048) in
  let dht = sys_mmap_rw(2048) in
  let pm_1024_0 = k_put_u64_le(st, 1024, 7597116742995047539) in
  let pm_1024_1 = k_put_u64_le(st, 1032, 8535293461668259174) in
  let pm_1024_2 = buf_set_byte(st, 1040, 0) in
  let fd1 = sys_openat(0 - 100, st + 1024 + (pm_1024_0 + pm_1024_1 + pm_1024_2) * 0, 131072, 0) in
  fd1 < 0 ? (let e = sys_write(2, "GS_SPEC=FAIL reason=missing_std_manifest (run from repo root)\n", 62) in sys_exit(1 + e * 0)) :
  let nr1 = sys_read(fd1, mbuf, 65535) in
  let cl1 = sys_close(fd1) in
  nr1 <= 0 ? (let e = sys_write(2, "GS_SPEC=FAIL reason=empty_std_manifest\n", 39) in sys_exit(1 + (e + cl1) * 0)) :
  let um0 = k_put_u64_le(st, 32, 1) in
  let sr1 = iterate(scan_manifest, nr1, st + um0 * 0, mbuf) in
  let pm_1152_0 = k_put_u64_le(sr1, 1152, 8315667409749897076) in
  let pm_1152_1 = k_put_u64_le(sr1, 1160, 7306858825358799661) in
  let pm_1152_2 = k_put_u64_le(sr1, 1168, 7885630734158212974) in
  let pm_1152_3 = k_put_u64_le(sr1, 1176, 7306069440434301296) in
  let pm_1152_4 = k_put_u64_le(sr1, 1184, 495652334691) in
  let fd2 = sys_openat(0 - 100, sr1 + 1152 + (pm_1152_0 + pm_1152_1 + pm_1152_2 + pm_1152_3 + pm_1152_4) * 0, 131072, 0) in
  fd2 < 0 ? (let e = sys_write(2, "GS_SPEC=FAIL reason=missing_compiler_src\n", 41) in sys_exit(1 + (e + sr1) * 0)) :
  let nr2 = sys_read(fd2, cbuf, 65535) in
  let cl2 = sys_close(fd2) in
  nr2 <= 0 ? (let e = sys_write(2, "GS_SPEC=FAIL reason=empty_compiler_src\n", 39) in sys_exit(1 + (e + cl2 + sr1) * 0)) :
  let ue0 = k_put_u64_le(sr1, 64, 1) in
  let ue1 = k_put_u64_le(sr1, 72, 0) in
  let ue2 = k_put_u64_le(sr1, 104, eb) in
  let sr2 = iterate(scan_ef_step, nr2, sr1 + (cl2 + ue0 + ue1 + ue2) * 0, cbuf) in
  let ud0 = k_put_u64_le(sr2, 200, 0) in
  let ud1 = k_put_u64_le(sr2, 208, 0) in
  let ud2 = k_put_u64_le(sr2, 216, db) in
  let ud3 = k_put_u64_le(sr2, 224, 0) in
  let ud4 = k_put_u64_le(sr2, 232, dht) in
  let ud5 = k_put_u64_le(sr2, 264, 0) in
  let sr3 = iterate(scan_diag_step, nr2, sr2 + (ud0 + ud1 + ud2 + ud3 + ud4 + ud5) * 0, cbuf) in
  let rc = wr_summary(sr3, mode, 1044, 2093, 745) in
  sys_exit(rc);
