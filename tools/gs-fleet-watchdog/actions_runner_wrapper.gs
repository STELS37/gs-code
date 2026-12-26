// Pure-GS zero-libc replacement for GitHub Actions runner runsvc.sh
// Reads optional .path in CWD, prints ".path=<value>\n", overrides/sets PATH in envp
// from /proc/self/environ, and execve()s ./externals/node24/bin/node ./bin/RunnerService.js.
import "std/slice.gs"

effect(mmap) fn ar_sb(dst:int, off:int, v:int) -> int =
  buf_set_byte(dst, off, v);

effect(mmap) fn ar_put64(buf:int, off:int, v:int) -> int =
  let b0 = buf_set_byte(buf, off, v & 255) in
  let b1 = buf_set_byte(buf, off + 1, (v >> 8) & 255) in
  let b2 = buf_set_byte(buf, off + 2, (v >> 16) & 255) in
  let b3 = buf_set_byte(buf, off + 3, (v >> 24) & 255) in
  let b4 = buf_set_byte(buf, off + 4, (v >> 32) & 255) in
  let b5 = buf_set_byte(buf, off + 5, (v >> 40) & 255) in
  let b6 = buf_set_byte(buf, off + 6, (v >> 48) & 255) in
  let b7 = buf_set_byte(buf, off + 7, (v >> 56) & 255) in
  (b0 + b1 + b2 + b3 + b4 + b5 + b6 + b7) & 0;

effect(mmap) fn ar_get64(buf:int, off:int) -> int =
  (buf_byte(buf, off) & 255) |
  ((buf_byte(buf, off + 1) & 255) << 8) |
  ((buf_byte(buf, off + 2) & 255) << 16) |
  ((buf_byte(buf, off + 3) & 255) << 24) |
  ((buf_byte(buf, off + 4) & 255) << 32) |
  ((buf_byte(buf, off + 5) & 255) << 40) |
  ((buf_byte(buf, off + 6) & 255) << 48) |
  ((buf_byte(buf, off + 7) & 255) << 56);

effect(mmap) fn ar_is_selftest(argc:int) -> int =
  argc < 2 ? 0 : (
    let a = cli_argv_ptr(1) in
    (buf_byte(a, 0) & 255) == 45 && (buf_byte(a, 1) & 255) == 45 &&
    (buf_byte(a, 2) & 255) == 115 && (buf_byte(a, 3) & 255) == 101 &&
    (buf_byte(a, 4) & 255) == 108 && (buf_byte(a, 5) & 255) == 102 &&
    (buf_byte(a, 6) & 255) == 116 && (buf_byte(a, 7) & 255) == 101 &&
    (buf_byte(a, 8) & 255) == 115 && (buf_byte(a, 9) & 255) == 116 &&
    (buf_byte(a, 10) & 255) == 0 ? 1 : 0
  );

effect(mmap) fn ar_is_path_eq(p:int, off:int) -> int =
  (buf_byte(p, off) & 255) == 80 &&
  (buf_byte(p, off + 1) & 255) == 65 &&
  (buf_byte(p, off + 2) & 255) == 84 &&
  (buf_byte(p, off + 3) & 255) == 72 &&
  (buf_byte(p, off + 4) & 255) == 61 ? 1 : 0;

effect(mmap) fn ar_trim_step(len:int, i:int, buf:int) -> int =
  len <= 0 ? 0 : (
    let c = buf_byte(buf, len - 1) & 255 in
    c == 10 || c == 13 ? len - 1 : len
  );

effect(mmap) fn ar_trim_len(buf:int, n:int) -> int =
  n <= 0 ? 0 : iterate(ar_trim_step, 16, n, buf);

effect(mmap) fn ar_env_next_nul_step(acc:int, i:int, cfg:int) -> int =
  let done = acc >> 32 in
  done != 0 ? acc : (
    let raw = ar_get64(cfg, 0) in
    let elen = ar_get64(cfg, 8) in
    let pos = acc & 4294967295 in
    pos >= elen ? ((1 << 32) | pos) : (
      (buf_byte(raw, pos) & 255) == 0 ? ((1 << 32) | pos) : (pos + 1)
    )
  );

// acc packs: bits 0..31 = pos in eraw, bits 32..47 = cnt in envp, bit 48 = replaced flag
effect(mmap) fn ar_env_scan_step(acc:int, i:int, cfg:int) -> int =
  let raw = ar_get64(cfg, 0) in
  let elen = ar_get64(cfg, 8) in
  let envp = ar_get64(cfg, 16) in
  let pstr = ar_get64(cfg, 24) in
  let has_p = ar_get64(cfg, 32) in
  let pos = acc & 4294967295 in
  let cnt = (acc >> 32) & 65535 in
  let rep = (acc >> 48) & 1 in
  pos >= elen || cnt >= 240 ? acc : (
    let is_p = has_p == 1 && ar_is_path_eq(raw, pos) == 1 ? 1 : 0 in
    let ptr = is_p == 1 ? pstr : raw + pos in
    let wp = ar_put64(envp, cnt * 8, ptr) in
    let nul = iterate(ar_env_next_nul_step, 4096, pos + (wp & 0), cfg) & 4294967295 in
    let nrep = is_p == 1 ? 1 : rep in
    (nrep << 48) | ((cnt + 1) << 32) | (nul + 1)
  );

effect(mmap) fn ar_w_dotpath(d:int) -> int =
  (ar_sb(d,0,46) + ar_sb(d,1,112) + ar_sb(d,2,97) + ar_sb(d,3,116) + ar_sb(d,4,104) + ar_sb(d,5,0)) & 0;

effect(mmap) fn ar_w_ep(d:int) -> int =
  let c0 = ar_sb(d,0,47) + ar_sb(d,1,112) + ar_sb(d,2,114) + ar_sb(d,3,111) + ar_sb(d,4,99) + ar_sb(d,5,47) + ar_sb(d,6,115) + ar_sb(d,7,101) in
  let c1 = ar_sb(d,8,108) + ar_sb(d,9,102) + ar_sb(d,10,47) + ar_sb(d,11,101) + ar_sb(d,12,110) + ar_sb(d,13,118) + ar_sb(d,14,105) + ar_sb(d,15,114) in
  let c2 = ar_sb(d,16,111) + ar_sb(d,17,110) + ar_sb(d,18,0) in
  (c0 + c1 + c2) & 0;

effect(mmap) fn ar_w_node(d:int) -> int =
  let c0 = ar_sb(d,0,46) + ar_sb(d,1,47) + ar_sb(d,2,101) + ar_sb(d,3,120) + ar_sb(d,4,116) + ar_sb(d,5,101) + ar_sb(d,6,114) + ar_sb(d,7,110) in
  let c1 = ar_sb(d,8,97) + ar_sb(d,9,108) + ar_sb(d,10,115) + ar_sb(d,11,47) + ar_sb(d,12,110) + ar_sb(d,13,111) + ar_sb(d,14,100) + ar_sb(d,15,101) in
  let c2 = ar_sb(d,16,50) + ar_sb(d,17,52) + ar_sb(d,18,47) + ar_sb(d,19,98) + ar_sb(d,20,105) + ar_sb(d,21,110) + ar_sb(d,22,47) + ar_sb(d,23,110) in
  let c3 = ar_sb(d,24,111) + ar_sb(d,25,100) + ar_sb(d,26,101) + ar_sb(d,27,0) in
  (c0 + c1 + c2 + c3) & 0;

effect(mmap) fn ar_w_script(d:int) -> int =
  let c0 = ar_sb(d,0,46) + ar_sb(d,1,47) + ar_sb(d,2,98) + ar_sb(d,3,105) + ar_sb(d,4,110) + ar_sb(d,5,47) + ar_sb(d,6,82) + ar_sb(d,7,117) in
  let c1 = ar_sb(d,8,110) + ar_sb(d,9,110) + ar_sb(d,10,101) + ar_sb(d,11,114) + ar_sb(d,12,83) + ar_sb(d,13,101) + ar_sb(d,14,114) + ar_sb(d,15,118) in
  let c2 = ar_sb(d,16,105) + ar_sb(d,17,99) + ar_sb(d,18,101) + ar_sb(d,19,46) + ar_sb(d,20,106) + ar_sb(d,21,115) + ar_sb(d,22,0) in
  (c0 + c1 + c2) & 0;

effect(mmap) fn ar_w_path_prefix(d:int) -> int =
  (ar_sb(d,0,80) + ar_sb(d,1,65) + ar_sb(d,2,84) + ar_sb(d,3,72) + ar_sb(d,4,61)) & 0;

effect(mmap, openat, read, write, close, fs_ro, proc, execve, exit_group)
fn ar_run_selftest(mem:int) -> int =
  let b = mem + 256 in
  let w0 = ar_sb(b,0,47) + ar_sb(b,1,98) + ar_sb(b,2,105) + ar_sb(b,3,110) + ar_sb(b,4,13) + ar_sb(b,5,10) in
  let tl = ar_trim_len(b, 6 + (w0 & 0)) in
  let wp = ar_w_path_prefix(b + 32) in
  let eq1 = ar_is_path_eq(b + 32 + (wp & 0), 0) in
  let eq0 = ar_is_path_eq(b, 0) in
  tl != 4 || eq1 != 1 || eq0 != 0 ? sys_exit(11) : (
    let ow = sys_write(1, "ACTIONS_RUNNER_WRAPPER_SELFTEST=PASS\n", 37) in
    sys_exit(ow == 37 ? 0 : 16)
  );

effect(mmap, openat, read, write, close, fs_ro, proc, execve, exit_group)
fn ar_run_exec(mem:int, cfg:int) -> int =
  let dp = mem + 256 in
  let ep = mem + 320 in
  let node = mem + 384 in
  let script = mem + 448 in
  let argv = mem + 1024 in
  let envp = mem + 2048 in
  let pstr = mem + 12288 in
  let eraw = mem + 32768 in
  let wdp = ar_w_dotpath(dp) in
  let pfd = sys_openat(0 - 100, dp + (wdp & 0), 0, 0) in
  let pp0 = ar_w_path_prefix(pstr) in
  let pnr = pfd >= 0 ? sys_read(pfd, pstr + 5 + (pp0 & 0), 8000) : 0 in
  let pcl = pfd >= 0 ? sys_close(pfd) : 0 in
  let plen = pnr > 0 ? ar_trim_len(pstr + 5, pnr + (pcl & 0)) : 0 in
  let has_p = plen > 0 ? 1 : 0 in
  let pterm = has_p == 1 ? ar_sb(pstr, 5 + plen, 0) : 0 in
  let plog1 = has_p == 1 ? sys_write(1, ".path=", 6) : 0 in
  let plog2 = has_p == 1 ? sys_write(1, pstr + 5, plen) : 0 in
  let plog3 = has_p == 1 ? sys_write(1, "\n", 1) : 0 in
  let wep = ar_w_ep(ep) in
  let efd = sys_openat(0 - 100, ep + ((wep + pterm + plog1 + plog2 + plog3) & 0), 0, 0) in
  let enr = efd >= 0 ? sys_read(efd, eraw, 24000) : 0 in
  let ecl = efd >= 0 ? sys_close(efd) : 0 in
  let eterm = enr > 0 ? ar_sb(eraw, enr, 0) : 0 in
  let c0 = ar_put64(cfg, 0, eraw) in
  let c1 = ar_put64(cfg, 8, enr > 0 ? enr : 0) in
  let c2 = ar_put64(cfg, 16, envp) in
  let c3 = ar_put64(cfg, 24, pstr) in
  let c4 = ar_put64(cfg, 32, has_p) in
  let scan = enr > 0 ? iterate(ar_env_scan_step, 240, (c0 + c1 + c2 + c3 + c4 + ecl + eterm) & 0, cfg) : 0 in
  let cnt0 = (scan >> 32) & 65535 in
  let rep0 = (scan >> 48) & 1 in
  let app = has_p == 1 && rep0 == 0 && cnt0 < 241 ? ar_put64(envp, cnt0 * 8, pstr) : 0 in
  let cnt = has_p == 1 && rep0 == 0 && cnt0 < 241 ? cnt0 + 1 : cnt0 in
  let pend = ar_put64(envp, cnt * 8, 0) in
  let wn = ar_w_node(node) in
  let ws = ar_w_script(script) in
  let a0 = ar_put64(argv, 0, node) in
  let a1 = ar_put64(argv, 8, script) in
  let a2 = ar_put64(argv, 16, 0) in
  let ex = sys_execve(node + ((app + pend + wn + ws + a0 + a1 + a2) & 0), argv, envp) in
  let ew = sys_write(2, "actions_runner_wrapper: execve node failed\n", 43) in
  sys_exit(ex != 0 ? 127 + (ew & 0) : 0);

effect(mmap, openat, read, write, close, fs_ro, proc, execve, exit_group)
fn main() -> int =
  let mem = sys_mmap_rw(65536) in
  let cfg = mem in
  let argc = cli_argc() in
  ar_is_selftest(argc) == 1 ? ar_run_selftest(mem) : ar_run_exec(mem, cfg);
