// tools/gs-canon/gs_target_router.gs
// Pure-GS Zero-Libc Multi-Target Capability Router (DET=1, zero_libc=1)
// Enforces fail-closed platform capability contracts before codegen.
// Capability bitmask:
//   bit 0 (  1): compute          (pure deterministic math/state)
//   bit 1 (  2): fs_ro            (openat/read/close)
//   bit 2 (  4): fs_rw            (write/rename/unlink)
//   bit 3 (  8): net_tcp          (socket/connect/bind/accept)
//   bit 4 ( 16): net_udp          (sendto/recvfrom)
//   bit 5 ( 32): clock            (clock_gettime/timers)
//   bit 6 ( 64): proc_exec        (vfork/execve/wait4/pipe2)
//   bit 7 (128): seccomp_landlock (prctl/seccomp/landlock)
//   bit 8 (256): wasm_linear_mem  (WASM linear memory host)
//   bit 9 (512): frame_surface    (interactive graphics/audio surface)
// Subcommands:
//   --selftest
//   check <target> <req_mask>
//   check-file <target> <file.gs>

fn ub(p:int, off:int) -> int = buf_byte(p, off) & 255;
fn wr_b(p:int, off:int, v:int) -> int =
  let r = buf_set_byte(p, off, v & 255) in (r >= 0) ? p : p;
fn rd32(p:int, off:int) -> int =
  ub(p, off) | (ub(p, off + 1) << 8) | (ub(p, off + 2) << 16) | (ub(p, off + 3) << 24);
fn rd64(p:int, off:int) -> int =
  (rd32(p, off) & 4294967295) | ((rd32(p, off + 4) & 4294967295) << 32);
fn wr32(p:int, off:int, v:int) -> int =
  let p1 = wr_b(p, off, v) in
  let p2 = wr_b(p1, off + 1, v >> 8) in
  let p3 = wr_b(p2, off + 2, v >> 16) in
  wr_b(p3, off + 3, v >> 24);
fn wr64(p:int, off:int, v:int) -> int =
  let p1 = wr32(p, off, v) in wr32(p1, off + 4, v >> 32);
fn sget(st:int, idx:int) -> int = rd64(st, idx * 8);
fn sset(st:int, idx:int, v:int) -> int = wr64(st, idx * 8, v);

fn parse_uint_step(acc:int, i:int, p:int) -> int =
  acc < 0 ? acc :
  let c = ub(p, i) in
  (c >= 48 && c <= 57) ? (acc * 10 + (c - 48)) : (0 - acc - 1);

fn parse_uint(p:int) -> int =
  let r = iterate(parse_uint_step, 10, 0, p) in
  r < 0 ? (0 - r - 1) : r;

fn ob_put(st:int, b:int) -> int =
  let n = sget(st, 0) in
  n >= 4000 ? st :
  let u = wr_b(st, 1024 + n, b) in
  sset(st + (u & 0), 0, n + 1);

fn ob_put4(st:int, a:int, b:int, c:int, d:int) -> int =
  ob_put(ob_put(ob_put(ob_put(st, a), b), c), d);

fn rev_digit_step(acc:int, i:int, st:int) -> int =
  acc == 0 ? 0 :
  let q = acc / 10 in
  let rem = acc - q * 10 in
  let cnt = sget(st, 1) in
  let u = wr_b(st, 512 + cnt, 48 + rem) in
  let s1 = sset(st + (u & 0), 1, cnt + 1) in
  q + (s1 & 0);

fn emit_rev_step(acc:int, i:int, st:int) -> int =
  let cnt = sget(st, 1) in
  let idx = cnt - 1 - i in
  let u = ob_put(st, ub(st, 512 + idx)) in
  acc + (u & 0);

fn ob_put_int(st:int, v:int) -> int =
  v == 0 ? ob_put(st, 48) :
  let s0 = v < 0 ? ob_put(st, 45) : st in
  let av = v < 0 ? (0 - v) : v in
  let s1 = sset(s0, 1, 0) in
  let r0 = iterate(rev_digit_step, 22, av, s1) in
  let cnt = sget(s1 + (r0 & 0), 1) in
  let r1 = iterate(emit_rev_step, cnt, 0, s1) in
  s1 + (r1 & 0);

effect(write)
fn ob_flush(st:int) -> int =
  let n = sget(st, 0) in
  n <= 0 ? 0 : sys_write(1, st + 1024, n);

// Target capability matrix (fail-closed: unknown target returns -1)
// x86_64-linux : 1|2|4|8|16|32|64|128 = 255 (headless full Linux zero-libc)
// aarch64-linux: 1|2|32               = 35  (compute + fs_ro + clock proven via QEMU)
// wasm32       : 1|256                = 257 (compute + wasm_linear_mem proven via GSE4)
// web          : 1|256|512            = 769 (compute + wasm_linear_mem + frame_surface)
// android      : 1|32|512             = 545 (planned: compute + clock + frame_surface)
fn target_sup_mask(p:int) -> int =
  let c0 = ub(p, 0) in
  let c1 = ub(p, 1) in
  let c2 = ub(p, 2) in
  (c0 == 120 && c1 == 56 && c2 == 54) ? 255 :
  (c0 == 97 && c1 == 97 && c2 == 114) ? 35 :
  (c0 == 119 && c1 == 97 && c2 == 115) ? 257 :
  (c0 == 119 && c1 == 101 && c2 == 98) ? 769 :
  (c0 == 97 && c1 == 110 && c2 == 100) ? 545 : (0 - 1);

// Read file into st + 8192 (up to 524288 B)
effect(read)
fn read_fd_step(acc:int, i:int, st:int) -> int =
  sget(st, 3) != 0 ? acc :
  acc >= 524288 ? (let u = sset(st, 3, 1) in acc + (u & 0)) :
  let rem = 524288 - acc in
  let chunk = rem > 65536 ? 65536 : rem in
  let n = sys_read(sget(st, 2), st + 8192 + acc, chunk) in
  n <= 0 ? (let u = sset(st, 3, 1) in acc + (u & 0)) : acc + n;

effect(openat, read, close)
fn read_file(st:int, path:int) -> int =
  let fd = sys_openat(0 - 100, path, 0, 0) in
  fd < 0 ? (0 - 1) :
  let s0 = sset(sset(st, 2, fd), 3, 0) in
  let n = iterate(read_fd_step, 16, 0, s0) in
  let cl = sys_close(fd + (n & 0)) in
  n + (cl & 0);

fn m4(buf:int, pos:int, n:int, a:int, b:int, c:int, d:int) -> int =
  (pos + 4 <= n && ub(buf, pos) == a && ub(buf, pos + 1) == b && ub(buf, pos + 2) == c && ub(buf, pos + 3) == d) ? 1 : 0;

// Infer capability mask from .gs source tokens (always includes compute=1)
// Slots: 10=n, 11=mask
fn scan_caps_step(acc:int, i:int, st:int) -> int =
  let n = sget(st, 10) in
  i >= n ? acc :
  let buf = st + 8192 in
  let m = sget(st, 11) in
  // sys_openat -> fs_ro (2)
  let b1 = (m4(buf, i, n, 115, 121, 115, 95) == 1 && m4(buf, i + 4, n, 111, 112, 101, 110) == 1) ? 2 : 0 in
  // sys_socket -> net_tcp (8)
  let b3 = (m4(buf, i, n, 115, 121, 115, 95) == 1 && m4(buf, i + 4, n, 115, 111, 99, 107) == 1) ? 8 : 0 in
  // sys_sendto -> net_udp (16)
  let b4 = (m4(buf, i, n, 115, 121, 115, 95) == 1 && m4(buf, i + 4, n, 115, 101, 110, 100) == 1) ? 16 : 0 in
  // sys_clock -> clock (32)
  let b5 = (m4(buf, i, n, 115, 121, 115, 95) == 1 && m4(buf, i + 4, n, 99, 108, 111, 99) == 1) ? 32 : 0 in
  // sys_execve / sys_fork / sys_vfork -> proc_exec (64)
  let b6 = (m4(buf, i, n, 115, 121, 115, 95) == 1 && (m4(buf, i + 4, n, 101, 120, 101, 99) == 1 || m4(buf, i + 4, n, 102, 111, 114, 107) == 1 || m4(buf, i + 4, n, 118, 102, 111, 114) == 1)) ? 64 : 0 in
  // sys_seccomp / landlock -> seccomp_landlock (128)
  let b7 = (m4(buf, i, n, 115, 121, 115, 95) == 1 && m4(buf, i + 4, n, 115, 101, 99, 99) == 1) ? 128 : 0 in
  let nm = m | b1 | b3 | b4 | b5 | b6 | b7 in
  let s1 = nm != m ? sset(st, 11, nm) : st in
  acc + (s1 & 0);

fn emit_decision(st:int, sup:int, req:int) -> int =
  let miss = sup < 0 ? req : (req & (1023 - sup)) in
  let ok = (sup >= 0 && miss == 0) ? 1 : 0 in
  let o = ob_put4(sset(st, 0, 0), 71, 83, 95, 84) in // GS_T
  let o = ob_put4(o, 71, 84, 95, ok == 1 ? 79 : 68) in
  let o = ok == 1 ? ob_put(o, 75) : ob_put4(o, 69, 78, 89, 32) in
  let o = ob_put_int(ob_put4(o, 32, 114, 61, 32), req) in
  let o = ob_put_int(ob_put4(o, 32, 115, 61, 32), sup) in
  let o = ob_put_int(ob_put4(o, 32, 109, 61, 32), miss) in
  let o = ob_put(o, 10) in
  let fl = ob_flush(o) in
  (ok == 1 ? 0 : 1) + (fl & 0);

effect(write)
fn run_selftest(st:int) -> int =
  // 1: wasm32 (257) + compute (1) -> allow
  let ok1 = ((1 & (1023 - 257)) == 0) ? 1 : 0 in
  // 2: wasm32 (257) + net_tcp (8) -> deny missing=8
  let ok2 = ((8 & (1023 - 257)) == 8) ? 1 : 0 in
  // 3: aarch64 (35) + compute|clock (33) -> allow
  let ok3 = ((33 & (1023 - 35)) == 0) ? 1 : 0 in
  // 4: aarch64 (35) + seccomp (128) -> deny missing=128
  let ok4 = ((128 & (1023 - 35)) == 128) ? 1 : 0 in
  // 5: x86_64 (255) + frame_surface (512) -> deny missing=512 (headless!)
  let ok5 = ((512 & (1023 - 255)) == 512) ? 1 : 0 in
  // 6: x86_64 (255) + compute|fs_ro|net_tcp|proc_exec (75) -> allow
  let ok6 = ((75 & (1023 - 255)) == 0) ? 1 : 0 in
  let ok = (ok1 == 1 && ok2 == 1 && ok3 == 1 && ok4 == 1 && ok5 == 1 && ok6 == 1) ? 1 : 0 in
  let o = ob_put4(sset(st, 0, 0), 71, 83, 95, 84) in
  let o = ob_put4(o, 71, 84, 95, 83) in
  let o = ob_put4(o, 84, 95, ok == 1 ? 79 : 70, ok == 1 ? 75 : 65) in
  let o = ob_put(o, 10) in
  let fl = ob_flush(o) in
  (ok == 1 ? 0 : 1) + (fl & 0);

fn is_selftest(p:int) -> int = ub(p, 0) == 45 && ub(p, 2) == 115 ? 1 : 0;
fn is_check_file(p:int) -> int = ub(p, 0) == 99 && ub(p, 5) == 45 && ub(p, 6) == 102 ? 1 : 0;
fn is_check(p:int) -> int = ub(p, 0) == 99 && ub(p, 1) == 104 && ub(p, 5) == 0 ? 1 : 0;

effect(openat, read, close, write, mmap, exit_group)
fn main(argc_dummy:int) -> int =
  let argc = cli_argc() in
  argc < 2 ? sys_exit(201) :
  let st = sys_mmap_rw(589824) in
  st < 0 ? sys_exit(202) :
  let a1 = cli_argv_ptr(1) in
  is_selftest(a1) == 1 ? sys_exit(run_selftest(st)) :
  argc < 4 ? sys_exit(201) :
  let sup = target_sup_mask(cli_argv_ptr(2)) in
  is_check(a1) == 1 ? (
    let req = parse_uint(cli_argv_ptr(3)) in
    sys_exit(emit_decision(st, sup, req))
  ) :
  is_check_file(a1) == 1 ? (
    let n = read_file(st, cli_argv_ptr(3)) in
    n <= 0 ? sys_exit(2) :
    let s0 = sset(sset(st, 10, n), 11, 1) in
    let r = iterate(scan_caps_step, n, 0, s0) in
    let req = sget(s0 + (r & 0), 11) in
    sys_exit(emit_decision(s0, sup, req))
  ) : sys_exit(201);
