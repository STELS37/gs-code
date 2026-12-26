// Migrated onto std/kit (--dep std/arena.gs: k_get_u32_le, k_put_u32_le, k_get_u64_le, k_put_u64_le)
fn cstr_len_step(acc:int, i:int, p:int) -> int =
  acc >= 0 ? acc :
  (buf_byte(p, i) == 0 ? i : acc);

fn cstr_len(p:int) -> int =
  let r = iterate(cstr_len_step, 4096, 0 - 1, p) in
  r < 0 ? 4096 : r;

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
fn init_s_0(p:int) -> int = set_b(p, 0, 115) + set_b(p, 1, 116) + set_b(p, 2, 100) + set_b(p, 3, 47) + set_b(p, 4, 0);
fn init_s_1(p:int) -> int = set_b(p, 5, 115) + set_b(p, 6, 116) + set_b(p, 7, 100) + set_b(p, 8, 0);
fn init_s_2(p:int) -> int = set_b(p, 9, 45) + set_b(p, 10, 45) + set_b(p, 11, 119) + set_b(p, 12, 114) + set_b(p, 13, 105) + set_b(p, 14, 116) + set_b(p, 15, 101) + set_b(p, 16, 0);
fn init_s_3(p:int) -> int = set_b(p, 17, 45) + set_b(p, 18, 45) + set_b(p, 19, 101) + set_b(p, 20, 109) + set_b(p, 21, 105) + set_b(p, 22, 116) + set_b(p, 23, 45) + set_b(p, 24, 105) + set_b(p, 25, 110) + set_b(p, 26, 100) + set_b(p, 27, 101) + set_b(p, 28, 120) + set_b(p, 29, 0);
fn init_s_4(p:int) -> int = set_b(p, 30, 45) + set_b(p, 31, 45) + set_b(p, 32, 99) + set_b(p, 33, 111) + set_b(p, 34, 117) + set_b(p, 35, 110) + set_b(p, 36, 116) + set_b(p, 37, 0);
fn init_s_5(p:int) -> int = set_b(p, 38, 116) + set_b(p, 39, 111) + set_b(p, 40, 111) + set_b(p, 41, 108) + set_b(p, 42, 115) + set_b(p, 43, 47) + set_b(p, 44, 103) + set_b(p, 45, 115) + set_b(p, 46, 45) + set_b(p, 47, 115) + set_b(p, 48, 116) + set_b(p, 49, 100) + set_b(p, 50, 45) + set_b(p, 51, 100) + set_b(p, 52, 101) + set_b(p, 53, 100) + set_b(p, 54, 117) + set_b(p, 55, 112) + set_b(p, 56, 47) + set_b(p, 57, 103) + set_b(p, 58, 115) + set_b(p, 59, 95) + set_b(p, 60, 115) + set_b(p, 61, 116) + set_b(p, 62, 100) + set_b(p, 63, 95) + set_b(p, 64, 100) + set_b(p, 65, 101) + set_b(p, 66, 100) + set_b(p, 67, 117) + set_b(p, 68, 112) + set_b(p, 69, 46) + set_b(p, 70, 101) + set_b(p, 71, 108) + set_b(p, 72, 102) + set_b(p, 73, 0);
fn init_s_6(p:int) -> int = set_b(p, 74, 115) + set_b(p, 75, 99) + set_b(p, 76, 114) + set_b(p, 77, 105) + set_b(p, 78, 112) + set_b(p, 79, 116) + set_b(p, 80, 115) + set_b(p, 81, 47) + set_b(p, 82, 112) + set_b(p, 83, 117) + set_b(p, 84, 114) + set_b(p, 85, 101) + set_b(p, 86, 45) + set_b(p, 87, 103) + set_b(p, 88, 115) + set_b(p, 89, 47) + set_b(p, 90, 103) + set_b(p, 91, 115) + set_b(p, 92, 95) + set_b(p, 93, 115) + set_b(p, 94, 116) + set_b(p, 95, 100) + set_b(p, 96, 95) + set_b(p, 97, 105) + set_b(p, 98, 110) + set_b(p, 99, 100) + set_b(p, 100, 101) + set_b(p, 101, 120) + set_b(p, 102, 95) + set_b(p, 103, 118) + set_b(p, 104, 101) + set_b(p, 105, 114) + set_b(p, 106, 105) + set_b(p, 107, 102) + set_b(p, 108, 121) + set_b(p, 109, 46) + set_b(p, 110, 101) + set_b(p, 111, 108) + set_b(p, 112, 102) + set_b(p, 113, 0);
fn init_s_7(p:int) -> int = set_b(p, 114, 101) + set_b(p, 115, 118) + set_b(p, 116, 111) + set_b(p, 117, 108) + set_b(p, 118, 117) + set_b(p, 119, 116) + set_b(p, 120, 105) + set_b(p, 121, 111) + set_b(p, 122, 110) + set_b(p, 123, 47) + set_b(p, 124, 115) + set_b(p, 125, 116) + set_b(p, 126, 100) + set_b(p, 127, 45) + set_b(p, 128, 115) + set_b(p, 129, 101) + set_b(p, 130, 109) + set_b(p, 131, 97) + set_b(p, 132, 110) + set_b(p, 133, 116) + set_b(p, 134, 105) + set_b(p, 135, 99) + set_b(p, 136, 45) + set_b(p, 137, 105) + set_b(p, 138, 110) + set_b(p, 139, 100) + set_b(p, 140, 101) + set_b(p, 141, 120) + set_b(p, 142, 46) + set_b(p, 143, 116) + set_b(p, 144, 115) + set_b(p, 145, 118) + set_b(p, 146, 0);
fn init_s_8(p:int) -> int = set_b(p, 147, 46) + set_b(p, 148, 103) + set_b(p, 149, 115) + set_b(p, 150, 45) + set_b(p, 151, 99) + set_b(p, 152, 97) + set_b(p, 153, 99) + set_b(p, 154, 104) + set_b(p, 155, 101) + set_b(p, 156, 47) + set_b(p, 157, 46) + set_b(p, 158, 115) + set_b(p, 159, 116) + set_b(p, 160, 100) + set_b(p, 161, 45) + set_b(p, 162, 105) + set_b(p, 163, 100) + set_b(p, 164, 120) + set_b(p, 165, 45) + set_b(p, 166, 103) + set_b(p, 167, 115) + set_b(p, 168, 46) + set_b(p, 169, 116) + set_b(p, 170, 115) + set_b(p, 171, 118) + set_b(p, 172, 0);
fn init_pool(p:int) -> int = init_s_0(p) + init_s_1(p) + init_s_2(p) + init_s_3(p) + init_s_4(p) + init_s_5(p) + init_s_6(p) + init_s_7(p) + init_s_8(p);

fn rd_u16(b:int, off:int) -> int =
  buf_byte(b, off) + buf_byte(b, off + 1) * 256;

fn ends_with_gs(p:int, len:int) -> int =
  len < 4 ? 0 :
  buf_byte(p, len - 3) == 46 && buf_byte(p, len - 2) == 103 && buf_byte(p, len - 1) == 115 ? 1 : 0;

effect(mmap) fn cmp_str_step(acc:int, i:int, st:int) -> int =
  acc != 0 ? acc :
  let a = k_get_u64_le(st, 0) in
  let b = k_get_u64_le(st, 8) in
  let ca = buf_byte(a, i) in
  let cb = buf_byte(b, i) in
  ca < cb ? (0 - 1) :
  ca > cb ? 1 : 0;

effect(mmap) fn cmp_cstr(a:int, b:int, tmp:int) -> int =
  let u = k_put_u64_le(tmp, 0, a) + k_put_u64_le(tmp, 8, b) in
  iterate(cmp_str_step, 256 + u * 0, 0, tmp);

effect(mmap) fn dent_step(acc:int, i:int, st:int) -> int =
  let pos = k_get_u64_le(st, 0) in
  let dlen = k_get_u64_le(st, 8) in
  pos >= dlen ? acc :
  let dbuf = k_get_u64_le(st, 16) in
  let reclen = rd_u16(dbuf, pos + 16) in
  reclen <= 0 ? (let u = k_put_u64_le(st, 0, dlen) in acc + u * 0) :
  let name = dbuf + pos + 19 in
  let nlen = cstr_len(name) in
  let unext = k_put_u64_le(st, 0, pos + reclen) in
  ends_with_gs(name, nlen) == 0 ? (acc + unext * 0) :
  let cnt = k_get_u64_le(st, 24) in
  cnt >= 512 ? (acc + unext * 0) :
  let strpool = k_get_u64_le(st, 32) in
  let pooloff = k_get_u64_le(st, 40) in
  let ptrs = k_get_u64_le(st, 48) in
  let tmp = k_get_u64_le(st, 56) in
  let pref = k_get_u64_le(st, 64) in
  let dst = strpool + pooloff in
  let w0 = mem_cpy(dst, pref, 4, tmp) in
  let w1 = mem_cpy(dst + 4 + w0 * 0, name, nlen, tmp) in
  let wz = buf_set_byte(dst, 4 + nlen + w1 * 0, 0) in
  let wp = k_put_u64_le(ptrs, cnt * 8, dst + wz * 0) in
  let u2 = k_put_u64_le(st, 24, cnt + 1) + k_put_u64_le(st, 40, pooloff + 4 + nlen + 1) in
  acc + 1 + (unext + wp + u2) * 0;

effect(mmap) fn sort_inner(acc:int, j:int, st:int) -> int =
  let i = k_get_u64_le(st, 0) in
  let ptrs = k_get_u64_le(st, 8) in
  let tmp = k_get_u64_le(st, 16) in
  let k = i + 1 + j in
  let pa = k_get_u64_le(ptrs, i * 8) in
  let pb = k_get_u64_le(ptrs, k * 8) in
  cmp_cstr(pa, pb, tmp) > 0 ? (
    let s = k_put_u64_le(ptrs, i * 8, pb) + k_put_u64_le(ptrs, k * 8, pa) in
    acc + s * 0
  ) : acc;

effect(mmap) fn sort_outer(acc:int, i:int, st:int) -> int =
  let cnt = k_get_u64_le(st, 24) in
  let u = k_put_u64_le(st, 0, i) in
  let rem = cnt - 1 - i in
  rem <= 0 ? (acc + u * 0) :
  let r = iterate(sort_inner, rem + u * 0, 0, st) in
  acc + r * 0;

effect(mmap) fn fill_argv_step(acc:int, i:int, st:int) -> int =
  let ptrs = k_get_u64_le(st, 0) in
  let argv = k_get_u64_le(st, 8) in
  let p = k_get_u64_le(ptrs, i * 8) in
  let w = k_put_u64_le(argv, (i + 1) * 8, p) in
  acc + w * 0;

effect(read, mmap) fn read_all_fd(acc:int, i:int, st:int) -> int =
  let done = k_get_u64_le(st, 0) in
  done != 0 ? acc :
  let fd = k_get_u64_le(st, 8) in
  let buf = k_get_u64_le(st, 16) in
  let n = sys_read(fd, buf + acc, 4096) in
  n <= 0 ? (let u = k_put_u64_le(st, 0, 1) in acc + u * 0) :
  acc + n;

effect(proc, close, mmap) fn run_to_fd(path:int, argv:int, envp:int, outfd:int, wst:int) -> int =
  let pid = sys_fork() in
  pid < 0 ? (0 - 1) :
  pid == 0 ? (
    let d1 = outfd >= 0 ? sys_dup2(outfd, 1) : 0 in
    let c1 = outfd >= 0 ? sys_close(outfd + d1 * 0) : 0 in
    let er = sys_execve(path + c1 * 0, argv, envp) in
    sys_exit(127 + er * 0)
  ) : (
    let uw = k_put_u32_le(wst, 0, 0) in
    let wr = sys_wait4(pid + uw * 0, wst, 0, 0) in
    let status = k_get_u32_le(wst, 0 + wr * 0) in
    (status >> 8) & 255
  );

effect(openat, getdents64, read, write, close, unlink, proc, mmap, exit_group)
fn main(argc_dummy:int) -> int =
  let argc = cli_argc() in
  let mem = sys_mmap_rw(1048576) in
  let st = mem in
  let tmp = mem + 256 in
  let wst = mem + 512 in
  let pfd = mem + 576 in
  let pool = mem + 640 in
  let ip = init_pool(pool) in
  let ptrs = mem + 2048 in
  let argv = mem + 8192 in
  let envp = mem + 16384 in
  let dbuf = mem + 32768 in
  let strpool = mem + 131072 in
  let outbuf = mem + 262144 in
  let is_write = argc >= 2 ? (cstr_len(cli_argv_ptr(1)) == 7 && mem_eq(cli_argv_ptr(1), pool + ip * 0 + 9, 7, tmp) == 1 ? 1 : 0) : 0 in
  let dedup = pool + ip * 0 + 38 in
  let verify = pool + ip * 0 + 74 in
  let index_path = pool + ip * 0 + 114 in
  let tmp_path = pool + ip * 0 + 147 in
  let fd_d = sys_openat(0 - 100, dedup, 0, 0) in
  fd_d < 0 ? (let w = sys_write(2, "STD_INDEX_CHECK=FAIL missing=tools/gs-std-dedup/gs_std_dedup.elf
", 65) in sys_exit(2 + w * 0)) :
  let cd0 = sys_close(fd_d) in
  let fd_v = sys_openat(0 - 100, verify + cd0 * 0, 0, 0) in
  fd_v < 0 ? (let w = sys_write(2, "STD_INDEX_CHECK=FAIL missing=scripts/pure-gs/gs_std_index_verify.elf
", 69) in sys_exit(2 + w * 0)) :
  let cv0 = sys_close(fd_v) in
  let dfd = sys_openat(0 - 100, pool + cv0 * 0 + 5, 65536, 0) in
  dfd < 0 ? (let w = sys_write(2, "STD_INDEX_CHECK=FAIL missing=std
", 33) in sys_exit(2 + w * 0)) :
  let dlen = sys_getdents64(dfd, dbuf, 98304) in
  let cdir = sys_close(dfd + dlen * 0) in
  dlen <= 0 ? (let w = sys_write(2, "STD_INDEX_CHECK=FAIL empty=std
", 31) in sys_exit(2 + (w + cdir) * 0)) :
  let ust = k_put_u64_le(st, 0, 0) + k_put_u64_le(st, 8, dlen) + k_put_u64_le(st, 16, dbuf) + k_put_u64_le(st, 24, 0) + k_put_u64_le(st, 32, strpool) + k_put_u64_le(st, 40, 0) + k_put_u64_le(st, 48, ptrs) + k_put_u64_le(st, 56, tmp) + k_put_u64_le(st, 64, pool + 0) in
  let cnt = iterate(dent_step, 1024 + (ust + cdir) * 0, 0, st) in
  let usrt = k_put_u64_le(st, 8, ptrs) + k_put_u64_le(st, 16, tmp) + k_put_u64_le(st, 24, cnt) in
  let sr = cnt > 1 ? iterate(sort_outer, cnt - 1 + usrt * 0, 0, st) : 0 in
  let ua0 = k_put_u64_le(argv, 0, dedup) in
  let uaf = k_put_u64_le(st, 0, ptrs) + k_put_u64_le(st, 8, argv) in
  let fa = iterate(fill_argv_step, cnt + (sr + ua0 + uaf) * 0, 0, st) in
  let uat = k_put_u64_le(argv, (cnt + 1) * 8, pool + 17) + k_put_u64_le(argv, (cnt + 2) * 8, 0) + k_put_u64_le(envp, 0, 0) in
  let out_target = is_write == 1 ? index_path : tmp_path in
  let ofd = sys_openat(0 - 100, out_target + (fa + uat) * 0, 577, 420) in
  ofd < 0 ? (let w = sys_write(2, "STD_INDEX_CHECK=FAIL open_out
", 30) in sys_exit(2 + w * 0)) :
  let rc_dedup = run_to_fd(dedup, argv, envp, ofd, wst) in
  let cof = sys_close(ofd + rc_dedup * 0) in
  rc_dedup != 0 ? (
    let ul = is_write == 0 ? sys_unlink(tmp_path + cof * 0) : 0 in
    sys_exit(rc_dedup + ul * 0)
  ) :
  is_write == 1 ? (
    let uav = k_put_u64_le(argv, 0, verify) + k_put_u64_le(argv, 8, pool + 30) + k_put_u64_le(argv, 16, index_path) + k_put_u64_le(argv, 24, 0) in
    let pr = sys_pipe2(pfd + (cof + uav) * 0, 0) in
    let rfd = k_get_u32_le(pfd, 0 + pr * 0) in
    let wfd = k_get_u32_le(pfd, 4) in
    let pid = sys_fork() in
    pid == 0 ? (
      let c0 = sys_close(rfd) in
      let d1 = sys_dup2(wfd + c0 * 0, 1) in
      let c1 = sys_close(wfd + d1 * 0) in
      let er = sys_execve(verify + c1 * 0, argv, envp) in
      sys_exit(127 + er * 0)
    ) : (
      let c0 = sys_close(wfd) in
      let ur = k_put_u64_le(st, 0, 0) + k_put_u64_le(st, 8, rfd) + k_put_u64_le(st, 16, outbuf) in
      let rn = iterate(read_all_fd, 64 + (c0 + ur) * 0, 0, st) in
      let c1 = sys_close(rfd + rn * 0) in
      let wr = sys_wait4(pid + c1 * 0, wst, 0, 0) in
      let trim = rn > 0 && buf_byte(outbuf, rn - 1 + wr * 0) == 10 ? rn - 1 : rn in
      let w0 = sys_write(1, "STD_INDEX_WRITE=OK rows=", 24) in
      let w1 = sys_write(1, outbuf + w0 * 0, trim) in
      let w2 = sys_write(1, " path=evolution/std-semantic-index.tsv
", 39) in
      sys_exit(0 + (w1 + w2) * 0)
    )
  ) : (
    let uav = k_put_u64_le(argv, 0, verify) + k_put_u64_le(argv, 8, tmp_path) + k_put_u64_le(argv, 16, index_path) + k_put_u64_le(argv, 24, 0) in
    let rc_v = run_to_fd(verify + (cof + uav) * 0, argv, envp, 0 - 1, wst) in
    let ul = sys_unlink(tmp_path + rc_v * 0) in
    sys_exit(rc_v + ul * 0)
  );
