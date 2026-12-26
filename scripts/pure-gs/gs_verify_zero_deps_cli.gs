import "std/slice.gs"
import "std/arena.gs"

// Migrated onto std/kit (--dep std/arena.gs: k_put_u32_le, k_get_u64_le, k_put_u64_le)
effect(mmap) fn cpy_step(acc:int, i:int, st:int) -> int =
  let src = k_get_u64_le(st, 0) in
  let dst = k_get_u64_le(st, 8) in
  let w = buf_set_byte(dst, i, buf_byte(src, i)) in
  acc + w * 0 + 1;

effect(mmap) fn mem_cpy(dst:int, src:int, n:int, tmp:int) -> int =
  n <= 0 ? 0 :
  let u = k_put_u64_le(tmp, 0, src) + k_put_u64_le(tmp, 8, dst) in
  iterate(cpy_step, n + u * 0, 0, tmp);

effect(mmap) fn eq_step(acc:int, i:int, st:int) -> int =
  acc == 0 ? 0 :
  let a = k_get_u64_le(st, 0) in
  let b = k_get_u64_le(st, 8) in
  buf_byte(a, i) == buf_byte(b, i) ? 1 : 0;

effect(mmap) fn mem_eq(a:int, b:int, n:int, tmp:int) -> int =
  let u = k_put_u64_le(tmp, 0, a) + k_put_u64_le(tmp, 8, b) in
  iterate(eq_step, n + u * 0, 1, tmp);

effect(mmap) fn find_sub_step(acc:int, i:int, st:int) -> int =
  acc >= 0 ? acc :
  let hay = k_get_u64_le(st, 0) in
  let hlen = k_get_u64_le(st, 8) in
  let ndl = k_get_u64_le(st, 16) in
  let nlen = k_get_u64_le(st, 24) in
  let off = k_get_u64_le(st, 32) in
  let pos = k_get_u64_le(st, 40) in
  pos + nlen > hlen ? (0 - 1) :
  let ch = buf_byte(hay, pos + off) in
  let cn = buf_byte(ndl, off) in
  ch == cn ? (
    off + 1 == nlen ? pos :
    let u = k_put_u64_le(st, 32, off + 1) in
    acc + u * 0
  ) : (
    let u = k_put_u64_le(st, 32, 0) + k_put_u64_le(st, 40, pos + 1) in
    acc + u * 0
  );

effect(mmap) fn find_sub(hay:int, hlen:int, ndl:int, nlen:int, st:int) -> int =
  nlen <= 0 ? 0 :
  hlen < nlen ? (0 - 1) :
  let u = k_put_u64_le(st, 0, hay) + k_put_u64_le(st, 8, hlen) + k_put_u64_le(st, 16, ndl) + k_put_u64_le(st, 24, nlen) + k_put_u64_le(st, 32, 0) + k_put_u64_le(st, 40, 0) in
  let max_it = (hlen + nlen + 4) * 2 in
  iterate(find_sub_step, max_it + u * 0, 0 - 1, st);
fn set_b(p:int, off:int, v:int) -> int = buf_set_byte(p, off, v);
fn w22_gs_verify_zero_deps_cli_20be8b_init_s_0(p:int) -> int = set_b(p, 0, 45) + set_b(p, 1, 45) + set_b(p, 2, 114) + set_b(p, 3, 111) + set_b(p, 4, 111) + set_b(p, 5, 116) + set_b(p, 6, 0);
fn w22_gs_verify_zero_deps_cli_20be8b_init_s_1(p:int) -> int = set_b(p, 7, 46) + set_b(p, 8, 0);
fn w22_gs_verify_zero_deps_cli_20be8b_init_s_2(p:int) -> int = set_b(p, 9, 115) + set_b(p, 10, 99) + set_b(p, 11, 114) + set_b(p, 12, 105) + set_b(p, 13, 112) + set_b(p, 14, 116) + set_b(p, 15, 115) + set_b(p, 16, 47) + set_b(p, 17, 122) + set_b(p, 18, 101) + set_b(p, 19, 114) + set_b(p, 20, 111) + set_b(p, 21, 45) + set_b(p, 22, 108) + set_b(p, 23, 105) + set_b(p, 24, 98) + set_b(p, 25, 99) + set_b(p, 26, 45) + set_b(p, 27, 103) + set_b(p, 28, 101) + set_b(p, 29, 110) + set_b(p, 30, 101) + set_b(p, 31, 114) + set_b(p, 32, 97) + set_b(p, 33, 116) + set_b(p, 34, 111) + set_b(p, 35, 114) + set_b(p, 36, 115) + set_b(p, 37, 47) + set_b(p, 38, 103) + set_b(p, 39, 115) + set_b(p, 40, 95) + set_b(p, 41, 118) + set_b(p, 42, 101) + set_b(p, 43, 114) + set_b(p, 44, 105) + set_b(p, 45, 102) + set_b(p, 46, 121) + set_b(p, 47, 95) + set_b(p, 48, 122) + set_b(p, 49, 101) + set_b(p, 50, 114) + set_b(p, 51, 111) + set_b(p, 52, 95) + set_b(p, 53, 100) + set_b(p, 54, 101) + set_b(p, 55, 112) + set_b(p, 56, 115) + set_b(p, 57, 46) + set_b(p, 58, 101) + set_b(p, 59, 108) + set_b(p, 60, 102) + set_b(p, 61, 0);
fn w22_gs_verify_zero_deps_cli_20be8b_init_s_3(p:int) -> int = set_b(p, 62, 115) + set_b(p, 63, 99) + set_b(p, 64, 114) + set_b(p, 65, 105) + set_b(p, 66, 112) + set_b(p, 67, 116) + set_b(p, 68, 115) + set_b(p, 69, 47) + set_b(p, 70, 122) + set_b(p, 71, 101) + set_b(p, 72, 114) + set_b(p, 73, 111) + set_b(p, 74, 45) + set_b(p, 75, 108) + set_b(p, 76, 105) + set_b(p, 77, 98) + set_b(p, 78, 99) + set_b(p, 79, 45) + set_b(p, 80, 103) + set_b(p, 81, 101) + set_b(p, 82, 110) + set_b(p, 83, 101) + set_b(p, 84, 114) + set_b(p, 85, 97) + set_b(p, 86, 116) + set_b(p, 87, 111) + set_b(p, 88, 114) + set_b(p, 89, 115) + set_b(p, 90, 47) + set_b(p, 91, 103) + set_b(p, 92, 115) + set_b(p, 93, 95) + set_b(p, 94, 97) + set_b(p, 95, 117) + set_b(p, 96, 100) + set_b(p, 97, 105) + set_b(p, 98, 116) + set_b(p, 99, 95) + set_b(p, 100, 122) + set_b(p, 101, 101) + set_b(p, 102, 114) + set_b(p, 103, 111) + set_b(p, 104, 95) + set_b(p, 105, 100) + set_b(p, 106, 101) + set_b(p, 107, 112) + set_b(p, 108, 115) + set_b(p, 109, 46) + set_b(p, 110, 101) + set_b(p, 111, 108) + set_b(p, 112, 102) + set_b(p, 113, 0);
fn w22_gs_verify_zero_deps_cli_20be8b_init_s_4(p:int) -> int = set_b(p, 114, 34) + set_b(p, 115, 111) + set_b(p, 116, 107) + set_b(p, 117, 34) + set_b(p, 118, 58) + set_b(p, 119, 34) + set_b(p, 120, 116) + set_b(p, 121, 114) + set_b(p, 122, 117) + set_b(p, 123, 101) + set_b(p, 124, 34) + set_b(p, 125, 0);
fn w22_gs_verify_zero_deps_cli_20be8b_init_s_5(p:int) -> int = set_b(p, 126, 34) + set_b(p, 127, 104) + set_b(p, 128, 97) + set_b(p, 129, 114) + set_b(p, 130, 100) + set_b(p, 131, 90) + set_b(p, 132, 101) + set_b(p, 133, 114) + set_b(p, 134, 111) + set_b(p, 135, 86) + set_b(p, 136, 105) + set_b(p, 137, 111) + set_b(p, 138, 108) + set_b(p, 139, 97) + set_b(p, 140, 116) + set_b(p, 141, 105) + set_b(p, 142, 111) + set_b(p, 143, 110) + set_b(p, 144, 115) + set_b(p, 145, 34) + set_b(p, 146, 58) + set_b(p, 147, 48) + set_b(p, 148, 0);
fn w22_gs_verify_zero_deps_cli_20be8b_init_pool(p:int) -> int = w22_gs_verify_zero_deps_cli_20be8b_init_s_0(p) + w22_gs_verify_zero_deps_cli_20be8b_init_s_1(p) + w22_gs_verify_zero_deps_cli_20be8b_init_s_2(p) + w22_gs_verify_zero_deps_cli_20be8b_init_s_3(p) + w22_gs_verify_zero_deps_cli_20be8b_init_s_4(p) + w22_gs_verify_zero_deps_cli_20be8b_init_s_5(p);

effect(read)
effect(mmap) fn read_all_step(acc:int, i:int, st:int) -> int =
  let done = k_get_u64_le(st, 0) in
  done != 0 ? acc :
  let fd = k_get_u64_le(st, 8) in
  let buf = k_get_u64_le(st, 16) in
  let cap = k_get_u64_le(st, 24) in
  acc >= cap ? (let u = k_put_u64_le(st, 0, 1) in acc + u * 0) :
  let rem = cap - acc in
  let n = sys_read(fd, buf + acc, rem > 65536 ? 65536 : rem) in
  n <= 0 ? (let u = k_put_u64_le(st, 0, 1) in acc + u * 0) :
  acc + n;

effect(mmap) fn join_path(dst:int, root:int, rlen:int, rel:int, rellen:int, tmp:int) -> int =
  let a = mem_cpy(dst, root, rlen, tmp) in
  let s = buf_set_byte(dst, rlen + a * 0, 47) in
  let b = mem_cpy(dst + rlen + 1 + s * 0, rel, rellen, tmp) in
  let z = buf_set_byte(dst, rlen + 1 + rellen + b * 0, 0) in
  rlen + 1 + rellen + z * 0;

effect(proc, read, close)
effect(mmap) fn run_capture(path:int, argv:int, envp:int, outbuf:int, cap:int, st:int) -> int =
  let pfd = st + 128 in
  let pr = sys_pipe2(pfd, 0) in
  pr < 0 ? (0 - 1) :
  let rfd = k_get_u32_le(pfd, 0) in
  let wfd = k_get_u32_le(pfd, 4) in
  let pid = sys_fork() in
  pid < 0 ? (let c = sys_close(rfd) + sys_close(wfd) in (0 - 1) + c * 0) :
  pid == 0 ? (
    let c0 = sys_close(rfd) in
    let d1 = sys_dup2(wfd + c0 * 0, 1) in
    let c1 = sys_close(wfd + d1 * 0) in
    let er = sys_execve(path + c1 * 0, argv, envp) in
    sys_exit(127 + er * 0)
  ) : (
    let c0 = sys_close(wfd) in
    let u0 = k_put_u64_le(st, 0, 0) + k_put_u64_le(st, 8, rfd) + k_put_u64_le(st, 16, outbuf) + k_put_u64_le(st, 24, cap) in
    let n = iterate(read_all_step, 1024 + (c0 + u0) * 0, 0, st) in
    let c1 = sys_close(rfd + n * 0) in
    let wst = st + 160 in
    let uw = k_put_u32_le(wst, 0, 0) in
    let wr = sys_wait4(pid + (c1 + uw) * 0, wst, 0, 0) in
    let status = k_get_u32_le(wst, 0 + wr * 0) in
    let code = (status >> 8) & 255 in
    let uo = k_put_u64_le(st, 64, n) in
    code + uo * 0
  );

effect(openat, close)
fn check_exec_exists(path:int) -> int =
  let fd = sys_openat(0 - 100, path, 131072, 0) in
  fd < 0 ? 0 :
  let c = sys_close(fd) in
  1 + c * 0;

effect(mmap) fn parse_root(argc:int, pool:int, tmp:int) -> int =
  argc >= 3 ? (
    let a1 = cli_argv_ptr(1) in
    let l1 = bslice_cstr_len(a1, 4096) in
    l1 == 6 && mem_eq(a1, pool + 0, 6, tmp) == 1 ? cli_argv_ptr(2) : pool + 7
  ) : pool + 7;

effect(openat, read, close, write, proc, mmap, exit_group)
fn main(argc_dummy:int) -> int =
  let argc = cli_argc() in
  let mem = sys_mmap_rw(1048576) in
  let st = mem in
  let tmp = mem + 512 in
  let pool = mem + 768 in
  let ip = w22_gs_verify_zero_deps_cli_20be8b_init_pool(pool) in
  let p_ver = mem + 1024 in
  let p_aud = mem + 4096 in
  let argv = mem + 8192 in
  let envp = mem + 8320 in
  let out = mem + 16384 in
  let root = parse_root(argc, pool + ip * 0, tmp) in
  let rlen = bslice_cstr_len(root, 4096) in
  let l_v = join_path(p_ver, root, rlen, pool + 9, 52, tmp) in
  let l_a = join_path(p_aud, root, rlen, pool + 62, 51, tmp) in
  let ok_v = check_exec_exists(p_ver + l_v * 0) in
  ok_v == 0 ? (
    let w = sys_write(2, "GS_VERIFY_ZERO_DEPS_NATIVE=FAIL (missing gs_verify_zero_deps.elf)
", 66) in
    sys_exit(1 + w * 0)
  ) :
  let ok_a = check_exec_exists(p_aud + l_a * 0) in
  ok_a == 0 ? (
    let w = sys_write(2, "GS_VERIFY_ZERO_DEPS_NATIVE=FAIL (missing gs_audit_zero_deps.elf)
", 65) in
    sys_exit(1 + w * 0)
  ) :
  let ue = k_put_u64_le(envp, 0, 0) in
  let ua0 = k_put_u64_le(argv, 0, p_ver) + k_put_u64_le(argv, 8, pool + 0) + k_put_u64_le(argv, 16, root) + k_put_u64_le(argv, 24, 0) in
  let rc1 = run_capture(p_ver + (ue + ua0) * 0, argv, envp, out, 524288, st) in
  let n1 = k_get_u64_le(st, 64 + rc1 * 0) in
  let w1 = sys_write(1, out, n1) in
  let f1 = find_sub(out, n1 + w1 * 0, pool + 114, 11, tmp) in
  rc1 != 0 || f1 < 0 ? (
    let we = sys_write(2, "GS_VERIFY_ZERO_DEPS_NATIVE=FAIL (verify check failed)
", 54) in
    sys_exit(1 + we * 0)
  ) :
  let ua1 = k_put_u64_le(argv, 0, p_aud) + k_put_u64_le(argv, 8, pool + 0) + k_put_u64_le(argv, 16, root) + k_put_u64_le(argv, 24, 0) in
  let rc2 = run_capture(p_aud + ua1 * 0, argv, envp, out, 524288, st) in
  let n2 = k_get_u64_le(st, 64 + rc2 * 0) in
  let w2 = sys_write(1, out, n2) in
  let f2 = find_sub(out, n2 + w2 * 0, pool + 126, 22, tmp) in
  rc2 != 0 || f2 < 0 ? (
    let we = sys_write(2, "GS_VERIFY_ZERO_DEPS_NATIVE=FAIL (hardZeroViolations != 0)
", 58) in
    sys_exit(1 + we * 0)
  ) :
  let wp = sys_write(1, "GS_VERIFY_ZERO_DEPS_NATIVE=PASS (zero_deps=true hard_violations=0)
", 67) in
  sys_exit(0 + wp * 0);
