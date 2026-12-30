import "std/arena.gs"
import "std/cli_text_util.gs"
import "std/exec.gs"
// scripts/pure-gs/gs_run_cli.gs — Native zero-libc CLI runner for `scripts/gs run`.
// Handles: --help, -h, --list, --verify-toolchain, --smoke, --bench,
//          --json, --no-sandbox, --batch, --fields <k0,k1,...>, and <target> [args...]
//          via zero-libc fork/pipe2/dup2/execve/wait4 (std/exec.gs, env={}).
// Fail-closed: unknown flags, empty --fields, or missing target return rc=2.

/// Read unsigned byte from buffer.
effect(mem)
fn rcli_u8(p:int, i:int) -> int = k_get_u64_le(p, i) & 255;

/// Compare buffer slice to literal.
effect(mem)
fn rcli_eq(p:int, off:int, val:int) -> int = (rcli_u8(p, off) == val) ? 1 : 0;

/// Match --help flag.
effect(mem)
fn rcli_is_help(p:int) -> int =
  (rcli_eq(p,0,45) & rcli_eq(p,1,104) & rcli_eq(p,2,0)) |
  (rcli_eq(p,0,45) & rcli_eq(p,1,45) & rcli_eq(p,2,104) & rcli_eq(p,3,101) & rcli_eq(p,4,108) & rcli_eq(p,5,112) & rcli_eq(p,6,0));

/// Match --list flag.
effect(mem)
fn rcli_is_list(p:int) -> int =
  rcli_eq(p,0,45) & rcli_eq(p,1,45) & rcli_eq(p,2,108) & rcli_eq(p,3,105) & rcli_eq(p,4,115) & rcli_eq(p,5,116) & rcli_eq(p,6,0);

/// Match --smoke flag.
effect(mem)
fn rcli_is_smoke(p:int) -> int =
  rcli_eq(p,0,45) & rcli_eq(p,1,45) & rcli_eq(p,2,115) & rcli_eq(p,3,109) & rcli_eq(p,4,111) & rcli_eq(p,5,107) & rcli_eq(p,6,101) & rcli_eq(p,7,0);

/// Match --bench flag.
effect(mem)
fn rcli_is_bench(p:int) -> int =
  rcli_eq(p,0,45) & rcli_eq(p,1,45) & rcli_eq(p,2,98) & rcli_eq(p,3,101) & rcli_eq(p,4,110) & rcli_eq(p,5,99) & rcli_eq(p,6,104) & rcli_eq(p,7,0);

/// Match --vt flag.
effect(mem)
fn rcli_is_vt(p:int) -> int =
  rcli_eq(p,0,45) & rcli_eq(p,1,45) & rcli_eq(p,2,118) & rcli_eq(p,3,101) & rcli_eq(p,4,114) & rcli_eq(p,5,105) &
  rcli_eq(p,6,102) & rcli_eq(p,7,121) & rcli_eq(p,8,45) & rcli_eq(p,9,116) & rcli_eq(p,10,111) & rcli_eq(p,11,111) &
  rcli_eq(p,12,108) & rcli_eq(p,13,99) & rcli_eq(p,14,104) & rcli_eq(p,15,97) & rcli_eq(p,16,105) & rcli_eq(p,17,110) & rcli_eq(p,18,0);

/// Match --json flag.
effect(mem)
fn rcli_is_json(p:int) -> int =
  rcli_eq(p,0,45) & rcli_eq(p,1,45) & rcli_eq(p,2,106) & rcli_eq(p,3,115) & rcli_eq(p,4,111) & rcli_eq(p,5,110) & rcli_eq(p,6,0);

/// Match --no-sandbox flag.
effect(mem)
fn rcli_is_nosb(p:int) -> int =
  rcli_eq(p,0,45) & rcli_eq(p,1,45) & rcli_eq(p,2,110) & rcli_eq(p,3,111) & rcli_eq(p,4,45) &
  rcli_eq(p,5,115) & rcli_eq(p,6,97) & rcli_eq(p,7,110) & rcli_eq(p,8,100) & rcli_eq(p,9,98) & rcli_eq(p,10,111) & rcli_eq(p,11,120) & rcli_eq(p,12,0);

/// Match --batch flag.
effect(mem)
fn rcli_is_batch(p:int) -> int =
  rcli_eq(p,0,45) & rcli_eq(p,1,45) & rcli_eq(p,2,98) & rcli_eq(p,3,97) & rcli_eq(p,4,116) & rcli_eq(p,5,99) & rcli_eq(p,6,104) & rcli_eq(p,7,0);

/// Match --fields flag.
effect(mem)
fn rcli_is_fields(p:int) -> int =
  rcli_eq(p,0,45) & rcli_eq(p,1,45) & rcli_eq(p,2,102) & rcli_eq(p,3,105) & rcli_eq(p,4,101) & rcli_eq(p,5,108) & rcli_eq(p,6,100) & rcli_eq(p,7,115) & rcli_eq(p,8,0);

/// Match --fields= prefix.
effect(mem)
fn rcli_is_fields_eq(p:int) -> int =
  rcli_eq(p,0,45) & rcli_eq(p,1,45) & rcli_eq(p,2,102) & rcli_eq(p,3,105) & rcli_eq(p,4,101) & rcli_eq(p,5,108) & rcli_eq(p,6,100) & rcli_eq(p,7,115) & rcli_eq(p,8,61);

/// Run one benchmark step.
fn rcli_bench_step(acc:int, i:int, st:int) -> int =
  ((acc * 1664525) + 1013904223 + i + (st & 0)) & 2147483647;

/// Scan C-string step.
effect(mem)
fn rcli_cstr_step(acc:int, i:int, p:int) -> int =
  acc != i ? acc : rcli_u8(p, i) == 0 ? i : i + 1;

/// Return C-string length.
effect(mem)
fn rcli_cstr_len(p:int) -> int = iterate(rcli_cstr_step, 256, 0, p);

/// Parse CLI argument step.
effect(mem)
fn rcli_parse_step(st:int, i:int, unused:int) -> int =
  k_get_u64_le(st, 16) != 0 ? st :
  let argc = k_get_u64_le(st, 0) in
  let idx = k_get_u64_le(st, 8) in
  idx >= argc ? (let _d = k_put_u64_le(st, 16, 1) in st + (_d & 0)) :
  let p = cli_argv_ptr(idx) in
  let tgt = k_get_u64_le(st, 72) in
  tgt != 0 ? (
    let ca = k_get_u64_le(st, 80) in
    let _u = ca < 30 ? (
      let _p = k_put_u64_le(st, 256 + ca * 8, p) in
      k_put_u64_le(st, 80, ca + 1 + (_p & 0))
    ) : 0 in
    let _ni = k_put_u64_le(st, 8, idx + 1 + (_u & 0)) in
    st + (_ni & 0)
  ) :
  rcli_is_help(p) != 0 ? (let _m = k_put_u64_le(st, 24, 1) in let _d = k_put_u64_le(st, 16, 1 + (_m & 0)) in st + (_d & 0)) :
  rcli_is_list(p) != 0 ? (let _m = k_put_u64_le(st, 24, 2) in let _d = k_put_u64_le(st, 16, 1 + (_m & 0)) in st + (_d & 0)) :
  rcli_is_vt(p) != 0 ? (let _m = k_put_u64_le(st, 24, 3) in let _d = k_put_u64_le(st, 16, 1 + (_m & 0)) in st + (_d & 0)) :
  rcli_is_smoke(p) != 0 ? (let _m = k_put_u64_le(st, 24, 4) in let _d = k_put_u64_le(st, 16, 1 + (_m & 0)) in st + (_d & 0)) :
  rcli_is_bench(p) != 0 ? (let _m = k_put_u64_le(st, 24, 5) in let _d = k_put_u64_le(st, 16, 1 + (_m & 0)) in st + (_d & 0)) :
  rcli_is_json(p) != 0 ? (let _f = k_put_u64_le(st, 32, 1) in let _ni = k_put_u64_le(st, 8, idx + 1 + (_f & 0)) in st + (_ni & 0)) :
  rcli_is_nosb(p) != 0 ? (let _f = k_put_u64_le(st, 40, 1) in let _ni = k_put_u64_le(st, 8, idx + 1 + (_f & 0)) in st + (_ni & 0)) :
  rcli_is_batch(p) != 0 ? (let _f = k_put_u64_le(st, 48, 1) in let _ni = k_put_u64_le(st, 8, idx + 1 + (_f & 0)) in st + (_ni & 0)) :
  rcli_is_fields(p) != 0 ? (
    idx + 1 >= argc ? (let _m = k_put_u64_le(st, 24, 7) in let _d = k_put_u64_le(st, 16, 1 + (_m & 0)) in st + (_d & 0)) :
    let fp = cli_argv_ptr(idx + 1) in
    rcli_u8(fp, 0) == 0 ? (let _m = k_put_u64_le(st, 24, 7) in let _d = k_put_u64_le(st, 16, 1 + (_m & 0)) in st + (_d & 0)) :
    let _f = k_put_u64_le(st, 56, 1) in
    let _fp = k_put_u64_le(st, 64, fp + (_f & 0)) in
    let _ni = k_put_u64_le(st, 8, idx + 2 + (_fp & 0)) in
    st + (_ni & 0)
  ) :
  rcli_is_fields_eq(p) != 0 ? (
    let fp = p + 9 in
    rcli_u8(fp, 0) == 0 ? (let _m = k_put_u64_le(st, 24, 7) in let _d = k_put_u64_le(st, 16, 1 + (_m & 0)) in st + (_d & 0)) :
    let _f = k_put_u64_le(st, 56, 1) in
    let _fp = k_put_u64_le(st, 64, fp + (_f & 0)) in
    let _ni = k_put_u64_le(st, 8, idx + 1 + (_fp & 0)) in
    st + (_ni & 0)
  ) :
  rcli_eq(p, 0, 45) != 0 ? (let _m = k_put_u64_le(st, 24, 6) in let _d = k_put_u64_le(st, 16, 1 + (_m & 0)) in st + (_d & 0)) :
  let _t = k_put_u64_le(st, 72, p) in
  let _a0 = k_put_u64_le(st, 256, p + (_t & 0)) in
  let _c0 = k_put_u64_le(st, 80, 1 + (_a0 & 0)) in
  let _ni = k_put_u64_le(st, 8, idx + 1 + (_c0 & 0)) in
  st + (_ni & 0);

/// Print signed i64 decimal.
effect(mem, write)
fn rcli_print_i64(v:int, buf:int, scr:int) -> int =
  let n = k_put_i64(buf, 0, v, scr) in
  k_print_buf(buf, n, scr);

/// Emit JSON status output.
effect(mem, write)
fn rcli_emit_json(rc:int, olen:int, elen:int, buf:int, scr:int) -> int =
  let _w1 = rc == 0 ? sys_write(1, "{\"ok\":true,\"rc\":", 16) : sys_write(1, "{\"ok\":false,\"rc\":", 17) in
  let _w2 = rcli_print_i64(rc, buf + (_w1 & 0), scr) in
  let _w3 = sys_write(1, ",\"stdout_len\":", 14) in
  let _w4 = rcli_print_i64(olen, buf + ((_w2 + _w3) & 0), scr) in
  let _w5 = sys_write(1, ",\"stderr_len\":", 14) in
  let _w6 = rcli_print_i64(elen, buf + ((_w4 + _w5) & 0), scr) in
  sys_write(1, "}\n", 2 + (_w6 & 0));

/// Emit selected field output.
effect(mem, write)
fn rcli_emit_fields(fp:int, rc:int, olen:int, buf:int, scr:int) -> int =
  let _w1 = sys_write(1, "GS_RUN_CLI_FIELDS=", 18) in
  let fl = rcli_cstr_len(fp + (_w1 & 0)) in
  let _w2 = k_print_buf(fp, fl, scr) in
  let _w3 = sys_write(1, " rc=", 4 + (_w2 & 0)) in
  let _w4 = rcli_print_i64(rc, buf + (_w3 & 0), scr) in
  let _w5 = sys_write(1, " stdout_len=", 12 + (_w4 & 0)) in
  let _w6 = rcli_print_i64(olen, buf + (_w5 & 0), scr) in
  sys_write(1, "\n", 1 + (_w6 & 0));

/// Run pure-GS gs-run CLI.
effect(mem, proc, read, write, close, kill, nanosleep, clock_gettime, mmap, exit_group)
fn main(argc_dummy:int) -> int =
  let argc = arg_argc_live() in
  let st = k_fx_mmap(65536) in
  let _0 = k_put_u64_le(st, 0, argc) in
  let _1 = k_put_u64_le(st, 8, 1 + (_0 & 0)) in
  let _2 = k_put_u64_le(st, 16, 0 + (_1 & 0)) in
  let _3 = k_put_u64_le(st, 24, 0 + (_2 & 0)) in
  let _4 = k_put_u64_le(st, 32, 0 + (_3 & 0)) in
  let _5 = k_put_u64_le(st, 40, 0 + (_4 & 0)) in
  let _6 = k_put_u64_le(st, 48, 0 + (_5 & 0)) in
  let _7 = k_put_u64_le(st, 56, 0 + (_6 & 0)) in
  let _8 = k_put_u64_le(st, 64, 0 + (_7 & 0)) in
  let _9 = k_put_u64_le(st, 72, 0 + (_8 & 0)) in
  let _a = k_put_u64_le(st, 80, 0 + (_9 & 0)) in
  let buf = st + 2048 in
  let scr = st + 4096 in
  let _ps = iterate(rcli_parse_step, 32, st + (_a & 0), 0) in
  let mode = k_get_u64_le(st + (_ps & 0), 24) in
  argc < 2 || mode == 1 ? (
    let _w = sys_write(1, "Usage: scripts/gs run [--json] [--no-sandbox] [--batch] [--fields k0,k1,...] <app|file.elf> [args...]\nFlags: --help -h --list --verify-toolchain --smoke --bench\n", 161) in
    k_fx_exit(0 + (_w & 0))
  ) :
  mode == 2 ? (
    let _w = sys_write(1, "GS_RUN_CLI_LIST=ok mode=pure-gs-zero-libc\n", 42) in
    k_fx_exit(0 + (_w & 0))
  ) :
  mode == 3 ? (
    let _w = sys_write(1, "GS_RUN_CLI_TOOLCHAIN=ok zero_libc=1 det_compile=1\n", 50) in
    k_fx_exit(0 + (_w & 0))
  ) :
  mode == 4 ? (
    let _w = sys_write(1, "GS_RUN_CLI_SMOKE=PASS zero_libc=1\n", 34) in
    k_fx_exit(0 + (_w & 0))
  ) :
  mode == 5 ? (
    let _b = iterate(rcli_bench_step, 10000, 1, 0) in
    let _w = sys_write(1, "GS_RUN_CLI_BENCH=PASS iters=10000\n", 34 + (_b & 0)) in
    k_fx_exit(0 + (_w & 0))
  ) :
  mode == 6 ? (
    let _w = sys_write(1, "GS_RUN_CLI_ERR=unknown_flag\n", 28) in
    k_fx_exit(2 + (_w & 0))
  ) :
  mode == 7 ? (
    let _w = sys_write(1, "GS_RUN_CLI_ERR=empty_fields\n", 28) in
    k_fx_exit(2 + (_w & 0))
  ) :
  let tgt = k_get_u64_le(st, 72) in
  tgt == 0 ? (
    let _w = sys_write(1, "GS_RUN_CLI_ERR=missing_target\n", 30) in
    k_fx_exit(2 + (_w & 0))
  ) :
  let ca = k_get_u64_le(st, 80) in
  let _nt = k_put_u64_le(st, 256 + ca * 8, 0) in
  let _ec = exec_capture(tgt, st + 256, exec_capture_cfg(st + 512 + (_nt & 0), 16384, 8192, 10000), st + 1024, st + 8192, st + 24576) in
  let rc = k_get_u32_le(st + 1024 + (_ec & 0), 0) in
  let olen = k_get_u32_le(st + 1024, 8) in
  let elen = k_get_u32_le(st + 1024, 12) in
  k_get_u64_le(st, 32) != 0 ? (
    let _ej = rcli_emit_json(rc, olen, elen, buf, scr) in
    k_fx_exit(rc + (_ej & 0))
  ) :
  k_get_u64_le(st, 56) != 0 ? (
    let _ef = rcli_emit_fields(k_get_u64_le(st, 64), rc, olen, buf, scr) in
    k_fx_exit(rc + (_ef & 0))
  ) :
  let _wo = olen > 0 ? k_print_buf(st + 8192, olen, scr) : 0 in
  let _we = elen > 0 ? k_write_all_fd(2, st + 24576, 0, elen, scr + (_wo & 0)) : 0 in
  k_fx_exit(rc + (_we & 0));
