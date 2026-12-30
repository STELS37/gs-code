/// Pure-GS zero-libc rewrite of /usr/local/bin/gs-precommit-preflight (Goal #4 Wave 3, 297740).
/// Replaces shell forks (date, flock, sha256sum, cut, env, mkdir) with direct syscalls:
/// - CLI flags: --sync-only, --passport-check, --run-hook, --lock-wait <sec>, -h/--help
/// - Unknown arg -> stderr PREFLIGHT_FAIL: unknown arg: <arg> (rc=2)
/// - Native flock(LOCK_EX|LOCK_NB) poll with CLOCK_MONOTONIC + 50ms nanosleep
/// - Direct execve with minimal envp (PATH= / PATH=/usr/bin:/bin / GS_ALLOW_PERIPHERAL_STD=1)
/// Zero libc, strict W^X, fn params <= 6, iterate() nargs <= 6.

/// Read one unsigned byte from arena[off].
effect(mmap) fn pf_rd8(b: int, off: int) -> int =
  (buf_u64(b, off & (0 - 8)) >> ((off & 7) * 8)) & 255;

/// Overwrite one byte at arena[off] via masked 8-byte RMW.
effect(mmap) fn pf_wr8(b: int, off: int, val: int) -> int =
  let a = off & (0 - 8) in
  let sh = (off & 7) * 8 in
  let m = (0 - 1) ^ (255 << sh) in
  let cur = buf_u64(b, a) in
  let _p = buf_set_u64(b, a, (cur & m) | ((val & 255) << sh)) in
  b;

/// Write one 64-bit word at arena[off] and return arena base.
effect(mmap) fn pf_put64(b: int, off: int, v: int) -> int =
  let _p = buf_set_u64(b, off, v) in b;

/// Copy one byte of cli_argv(idx) into arena[dst+i], stopping at NUL.
effect(mmap) fn pf_argv_step(b: int, i: int) -> int =
  let idx = buf_u64(b, 0) in
  let dst = buf_u64(b, 8) in
  let done = buf_u64(b, 16) in
  done != 0 ? b :
  (let c = cli_argv_byte(idx, i) in
   c == 0 ?
     (let _w = pf_wr8(b, dst + i, 0) in
      let _d = pf_put64(b, 16, 1) in
      pf_put64(b, 24, i)) :
     (let _w = pf_wr8(b, dst + i, c) in
      pf_put64(b, 24, i + 1)));

/// Copy NUL-terminated cli_argv(idx) into arena[dst..dst+maxn), returning length.
effect(mmap) fn pf_copy_argv(b: int, idx: int, dst: int, maxn: int) -> int =
  let _p0 = pf_put64(b, 0, idx) in
  let _p1 = pf_put64(b, 8, dst) in
  let _p2 = pf_put64(b, 16, 0) in
  let _p3 = pf_put64(b, 24, 0) in
  let _it = iterate(pf_argv_step, maxn, b) in
  let _z = pf_wr8(b, dst + buf_u64(b, 24), 0) in
  buf_u64(b, 24);

/// Copy one byte from arena[src+i] to arena[dst+i].
effect(mmap) fn pf_copy_step(b: int, i: int) -> int =
  pf_wr8(b, buf_u64(b, 40) + i, pf_rd8(b, buf_u64(b, 32) + i));

/// Copy n bytes from arena[src..src+n) to arena[dst..dst+n).
effect(mmap) fn pf_copy_mem(b: int, src: int, dst: int, n: int) -> int =
  let _p0 = pf_put64(b, 32, src) in
  let _p1 = pf_put64(b, 40, dst) in
  let _it = iterate(pf_copy_step, n, b) in
  b;

/// Measure NUL-terminated string length step.
effect(mmap) fn pf_slen_step(b: int, i: int) -> int =
  let done = buf_u64(b, 56) in
  done != 0 ? b :
  (pf_rd8(b, buf_u64(b, 48) + i) == 0 ?
     (let _d = pf_put64(b, 56, 1) in pf_put64(b, 64, i)) :
     pf_put64(b, 64, i + 1));

/// Return length of NUL-terminated string at arena[off].
effect(mmap) fn pf_slen(b: int, off: int, maxn: int) -> int =
  let _p0 = pf_put64(b, 48, off) in
  let _p1 = pf_put64(b, 56, 0) in
  let _p2 = pf_put64(b, 64, 0) in
  let _it = iterate(pf_slen_step, maxn, b) in
  buf_u64(b, 64);

/// Byte equality step between arena[a+i] and arena[b+i].
effect(mmap) fn pf_eq_step(b: int, i: int) -> int =
  let c1 = pf_rd8(b, buf_u64(b, 72) + i) in
  let c2 = pf_rd8(b, buf_u64(b, 80) + i) in
  c1 != c2 ? pf_put64(b, 88, 0) : b;

/// Return 1 if NUL-terminated strings at arena[off1] and arena[off2] are equal.
effect(mmap) fn pf_streq(b: int, off1: int, off2: int) -> int =
  let n1 = pf_slen(b, off1, 255) in
  let n2 = pf_slen(b, off2, 255) in
  n1 != n2 ? 0 :
  (let _p0 = pf_put64(b, 72, off1) in
   let _p1 = pf_put64(b, 80, off2) in
   let _p2 = pf_put64(b, 88, 1) in
   let _it = iterate(pf_eq_step, n1 + 1, b) in
   buf_u64(b, 88));

/// Parse decimal ASCII digit step.
effect(mmap) fn pf_atoi_step(b: int, i: int) -> int =
  let c = pf_rd8(b, buf_u64(b, 96) + i) in
  (c < 48 || c > 57) ? pf_put64(b, 112, 1) :
  pf_put64(b, 104, buf_u64(b, 104) * 10 + (c - 48));

/// Parse decimal uint at arena[off], returning -1 if empty or non-digit.
effect(mmap) fn pf_parse_u64(b: int, off: int) -> int =
  let n = pf_slen(b, off, 32) in
  n == 0 ? (0 - 1) :
  (let _p0 = pf_put64(b, 96, off) in
   let _p1 = pf_put64(b, 104, 0) in
   let _p2 = pf_put64(b, 112, 0) in
   let _it = iterate(pf_atoi_step, n, b) in
   buf_u64(b, 112) != 0 ? (0 - 1) : buf_u64(b, 104));

/// Format unsigned integer reverse digit step.
effect(mmap) fn pf_itoa_rev(b: int, i: int) -> int =
  let v = buf_u64(b, 120) in
  let cnt = buf_u64(b, 136) in
  (v == 0 && cnt > 0) ? b :
  (let _w = pf_wr8(b, buf_u64(b, 128) + cnt, 48 + (v % 10)) in
   let _nv = pf_put64(b, 120, v / 10) in
   pf_put64(b, 136, cnt + 1));

/// Reverse formatted digits into dst.
effect(mmap) fn pf_itoa_flip(b: int, i: int) -> int =
  let cnt = buf_u64(b, 136) in
  pf_wr8(b, buf_u64(b, 144) + i, pf_rd8(b, buf_u64(b, 128) + (cnt - 1 - i)));

/// Format unsigned integer val into NUL-terminated string at arena[dst], returning length.
effect(mmap) fn pf_itoa(b: int, val: int, dst: int) -> int =
  let tmp = 256 in
  let _p0 = pf_put64(b, 120, val) in
  let _p1 = pf_put64(b, 128, tmp) in
  let _p2 = pf_put64(b, 136, 0) in
  let _p3 = pf_put64(b, 144, dst) in
  let _r = iterate(pf_itoa_rev, 24, b) in
  let cnt = buf_u64(b, 136) in
  let _f = iterate(pf_itoa_flip, cnt, b) in
  let _z = pf_wr8(b, dst + cnt, 0) in
  cnt;

/// Write NUL-terminated string at arena[off] to fd.
effect(mmap, write) fn pf_write_cstr(b: int, fd: int, off: int) -> int =
  let n = pf_slen(b, off, 4096) in
  sys_write(fd, b + off, n);

/// Join dir/rel into arena[dst], returning length.
effect(mmap) fn pf_join(b: int, dir_off: int, rel_off: int, dst: int) -> int =
  let n1 = pf_slen(b, dir_off, 511) in
  let n2 = pf_slen(b, rel_off, 511) in
  let _c1 = pf_copy_mem(b, dir_off, dst, n1) in
  let _sl = pf_wr8(b, dst + n1, 47) in
  let _c2 = pf_copy_mem(b, rel_off, dst + n1 + 1, n2) in
  let _z = pf_wr8(b, dst + n1 + 1 + n2, 0) in
  n1 + 1 + n2;

/// Return 1 if path at arena[off] is readable via openat(O_RDONLY).
effect(mmap, fs_ro, close) fn pf_exists(b: int, off: int) -> int =
  let fd = sys_openat(0 - 100, b + off, 131072, 0) in
  fd < 0 ? 0 : (let _c = sys_close(fd) in 1);

/// Monotonic clock seconds via sys_clock_gettime(CLOCK_MONOTONIC=1).
effect(mmap, clock_gettime) fn pf_now_sec(b: int) -> int =
  let _rc = sys_clock_gettime(1, b + 512) in
  buf_u64(b, 512);

/// Sleep 50ms via sys_nanosleep.
effect(mmap, nanosleep) fn pf_sleep_50ms(b: int) -> int =
  let _s = pf_put64(b, 528, 0) in
  let _n = pf_put64(b, 536, 50000000) in
  sys_nanosleep(b + 528, 0);

/// Extract child exit code from Linux wait4 wstatus word.
effect(mmap) fn pf_wexit(st: int) -> int =
  (st >> 8) & 255;

/// Spawn binary with argv pointer table at ap_off and envp pointer table at ep_off (or 0).
/// If cap!=0, capture stdout into arena[8192..8703] and store byte count at arena[480].
effect(proc, mmap, pipe2, fork, dup2, close, execve, read, wait4, exit_group) fn pf_spawn(b: int, bin_off: int, ap_off: int, ep_off: int, cap: int) -> int =
  let pfd_off = 600 in
  let _pr = cap != 0 ? sys_pipe2(b + pfd_off, 0) : 0 in
  let rfd = cap != 0 ? (buf_u64(b, pfd_off) & 4294967295) : (0 - 1) in
  let wfd = cap != 0 ? ((buf_u64(b, pfd_off) >> 32) & 4294967295) : (0 - 1) in
  let pid = sys_fork() in
  pid < 0 ? 1 :
  (pid == 0 ?
     (let _d1 = cap != 0 ? sys_dup2(wfd, 1) : 0 in
      let _c1 = cap != 0 ? sys_close(rfd) : 0 in
      let _c2 = cap != 0 ? sys_close(wfd) : 0 in
      let ep_ptr = ep_off == 0 ? 0 : (b + ep_off) in
      let _ex = sys_execve(b + bin_off, b + ap_off, ep_ptr) in
      sys_exit(127)) :
     (let _cw = cap != 0 ? sys_close(wfd) : 0 in
      let _nr = cap != 0 ?
        (let n = sys_read(rfd, b + 8192, 511) in
         let nn = n > 0 ? n : 0 in
         let _z = pf_wr8(b, 8192 + nn, 0) in
         let _cr = sys_close(rfd) in
         pf_put64(b, 480, nn)) : b in
      let _zw = pf_put64(b, 544, 0) in
      let _w = sys_wait4(pid, b + 544, 0, 0) in
      pf_wexit(buf_u64(b, 544) & 4294967295)));

/// Write static NUL-terminated string '/usr/bin/git' into arena[off].
effect(mmap) fn pf_str_git(b: int, off: int) -> int =
  let _w0 = pf_put64(b, off + 0, 7955998172649846063) in
  pf_put64(b, off + 8, 1953064751);
/// Write static NUL-terminated string 'rev-parse' into arena[off].
effect(mmap) fn pf_str_rev_parse(b: int, off: int) -> int =
  let _w0 = pf_put64(b, off + 0, 8318818596133692786) in
  pf_put64(b, off + 8, 101);
/// Write static NUL-terminated string '--show-toplevel' into arena[off].
effect(mmap) fn pf_str_show_top(b: int, off: int) -> int =
  let _w0 = pf_put64(b, off + 0, 8371478602729073965) in
  pf_put64(b, off + 8, 30510856666902639);
/// Write static NUL-terminated string '/var/lock/gs-atlas-live.lock' into arena[off].
effect(mmap) fn pf_str_lock_path(b: int, off: int) -> int =
  let _w0 = pf_put64(b, off + 0, 7165064483208001071) in
  let _w1 = pf_put64(b, off + 8, 7814978101232217963) in
  let _w2 = pf_put64(b, off + 16, 3343208493551022945) in
  pf_put64(b, off + 24, 1801678700);
/// Write static NUL-terminated string '.gs-cache/cas/gs_passport_integrity.elf' into arena[off].
effect(mmap) fn pf_str_cas_pi(b: int, off: int) -> int =
  let _w0 = pf_put64(b, off + 0, 7521962881231054638) in
  let _w1 = pf_put64(b, off + 8, 8315667409564544869) in
  let _w2 = pf_put64(b, off + 16, 8245933083897983071) in
  let _w3 = pf_put64(b, off + 24, 8243669193667993460) in
  pf_put64(b, off + 32, 28829629451695209);
/// Write static NUL-terminated string '/usr/local/libexec/gs/gs_passport_integrity.elf' into arena[off].
effect(mmap) fn pf_str_sys_pi(b: int, off: int) -> int =
  let _w0 = pf_put64(b, off + 0, 7165064483209180463) in
  let _w1 = pf_put64(b, off + 8, 8675448462125263969) in
  let _w2 = pf_put64(b, off + 16, 8315667409661813605) in
  let _w3 = pf_put64(b, off + 24, 8245933083897983071) in
  let _w4 = pf_put64(b, off + 32, 8243669193667993460) in
  pf_put64(b, off + 40, 28829629451695209);
/// Write static NUL-terminated string 'apps/pure-gs/gs.projects.jsonl' into arena[off].
effect(mmap) fn pf_str_pj(b: int, off: int) -> int =
  let _w0 = pf_put64(b, off + 0, 8247621641701453921) in
  let _w1 = pf_put64(b, off + 8, 3347132401563676005) in
  let _w2 = pf_put64(b, off + 16, 8319383698888684144) in
  pf_put64(b, off + 24, 119221572037166);
/// Write static NUL-terminated string '.gs-cache/cas/gs_atlas.elf' into arena[off].
effect(mmap) fn pf_str_cas_atlas(b: int, off: int) -> int =
  let _w0 = pf_put64(b, off + 0, 7521962881231054638) in
  let _w1 = pf_put64(b, off + 8, 8315667409564544869) in
  let _w2 = pf_put64(b, off + 16, 7290891709028000095) in
  pf_put64(b, off + 24, 26220);
/// Write static NUL-terminated string '/usr/local/libexec/gs/gs_atlas.elf' into arena[off].
effect(mmap) fn pf_str_sys_atlas(b: int, off: int) -> int =
  let _w0 = pf_put64(b, off + 0, 7165064483209180463) in
  let _w1 = pf_put64(b, off + 8, 8675448462125263969) in
  let _w2 = pf_put64(b, off + 16, 8315667409661813605) in
  let _w3 = pf_put64(b, off + 24, 7290891709028000095) in
  pf_put64(b, off + 32, 26220);
/// Write static NUL-terminated string '/usr/local/bin/gs-atlas' into arena[off].
effect(mmap) fn pf_str_bin_atlas(b: int, off: int) -> int =
  let _w0 = pf_put64(b, off + 0, 7165064483209180463) in
  let _w1 = pf_put64(b, off + 8, 7435282908709874785) in
  pf_put64(b, off + 16, 32476740758613363);
/// Write static NUL-terminated string 'sync' into arena[off].
effect(mmap) fn pf_str_sync(b: int, off: int) -> int =
  pf_put64(b, off + 0, 1668184435);
/// Write static NUL-terminated string 'check' into arena[off].
effect(mmap) fn pf_str_check(b: int, off: int) -> int =
  pf_put64(b, off + 0, 461229090915);
/// Write static NUL-terminated string '--roadmap-convergence-guard' into arena[off].
effect(mmap) fn pf_str_rm_guard(b: int, off: int) -> int =
  let _w0 = pf_put64(b, off + 0, 7020377763784830253) in
  let _w1 = pf_put64(b, off + 8, 8243124909658811760) in
  let _w2 = pf_put64(b, off + 16, 8459780338521892199) in
  pf_put64(b, off + 24, 6582881);
/// Write static NUL-terminated string '.gs-cache/cas/gs_schema_gate.elf' into arena[off].
effect(mmap) fn pf_str_sg(b: int, off: int) -> int =
  let _w0 = pf_put64(b, off + 0, 7521962881231054638) in
  let _w1 = pf_put64(b, off + 8, 8315667409564544869) in
  let _w2 = pf_put64(b, off + 16, 6872894788654560095) in
  let _w3 = pf_put64(b, off + 24, 7380385139298427239) in
  pf_put64(b, off + 32, 0);
/// Write static NUL-terminated string 'std/manifest.tsv' into arena[off].
effect(mmap) fn pf_str_manifest(b: int, off: int) -> int =
  let _w0 = pf_put64(b, off + 0, 7597116742995047539) in
  let _w1 = pf_put64(b, off + 8, 8535293461668259174) in
  pf_put64(b, off + 16, 0);
/// Write static NUL-terminated string 'bootstrap/stages/SHA256SUMS' into arena[off].
effect(mmap) fn pf_str_stages_sha(b: int, off: int) -> int =
  let _w0 = pf_put64(b, off + 0, 7021802808247545698) in
  let _w1 = pf_put64(b, off + 8, 8315165955272683376) in
  let _w2 = pf_put64(b, off + 16, 5996038443850289967) in
  pf_put64(b, off + 24, 5459285);
/// Write static NUL-terminated string 'evolution/atlas-roadmap.tsv' into arena[off].
effect(mmap) fn pf_str_rm_tsv(b: int, off: int) -> int =
  let _w0 = pf_put64(b, off + 0, 8028075858443859557) in
  let _w1 = pf_put64(b, off + 8, 3275068472465370990) in
  let _w2 = pf_put64(b, off + 16, 3346281645599715186) in
  pf_put64(b, off + 24, 7762804);
/// Write static NUL-terminated string 'evolution/atlas-boot.txt' into arena[off].
effect(mmap) fn pf_str_boot_txt(b: int, off: int) -> int =
  let _w0 = pf_put64(b, off + 0, 8028075858443859557) in
  let _w1 = pf_put64(b, off + 8, 3275068472465370990) in
  let _w2 = pf_put64(b, off + 16, 8392585648475696994) in
  pf_put64(b, off + 24, 0);
/// Write static NUL-terminated string '.githooks/pre-commit' into arena[off].
effect(mmap) fn pf_str_hook(b: int, off: int) -> int =
  let _w0 = pf_put64(b, off + 0, 7741528778893518638) in
  let _w1 = pf_put64(b, off + 8, 8026308874639257459) in
  pf_put64(b, off + 16, 1953066349);
/// Write static NUL-terminated string 'GS_ALLOW_PERIPHERAL_STD=1' into arena[off].
effect(mmap) fn pf_str_env_hook(b: int, off: int) -> int =
  let _w0 = pf_put64(b, off + 0, 6291331094857864007) in
  let _w1 = pf_put64(b, off + 8, 4992328462783303775) in
  let _w2 = pf_put64(b, off + 16, 4414746251787780434) in
  pf_put64(b, off + 24, 49);
/// Write static NUL-terminated string 'PATH=/usr/bin:/bin' into arena[off].
effect(mmap) fn pf_str_env_path_bin(b: int, off: int) -> int =
  let _w0 = pf_put64(b, off + 0, 8319607826889851216) in
  let _w1 = pf_put64(b, off + 8, 7074937785511194482) in
  pf_put64(b, off + 16, 28265);
/// Write static NUL-terminated string 'PATH=' into arena[off].
effect(mmap) fn pf_str_env_path_empty(b: int, off: int) -> int =
  pf_put64(b, off + 0, 263206486352);
/// Write static NUL-terminated string '--sync-only' into arena[off].
effect(mmap) fn pf_str_m_sync(b: int, off: int) -> int =
  let _w0 = pf_put64(b, off + 0, 8011168638297124141) in
  pf_put64(b, off + 8, 7957614);
/// Write static NUL-terminated string '--passport-check' into arena[off].
effect(mmap) fn pf_str_m_pi(b: int, off: int) -> int =
  let _w0 = pf_put64(b, off + 0, 8030045074994769197) in
  let _w1 = pf_put64(b, off + 8, 7738140083767571570) in
  pf_put64(b, off + 16, 0);
/// Write static NUL-terminated string '--run-hook' into arena[off].
effect(mmap) fn pf_str_m_hook(b: int, off: int) -> int =
  let _w0 = pf_put64(b, off + 0, 8027716288227978541) in
  pf_put64(b, off + 8, 27503);
/// Write static NUL-terminated string '--lock-wait' into arena[off].
effect(mmap) fn pf_str_m_lw(b: int, off: int) -> int =
  let _w0 = pf_put64(b, off + 0, 8587638139280698669) in
  pf_put64(b, off + 8, 7629153);
/// Write static NUL-terminated string '--help' into arena[off].
effect(mmap) fn pf_str_m_help(b: int, off: int) -> int =
  pf_put64(b, off + 0, 123610860105005);
/// Write static NUL-terminated string '-h' into arena[off].
effect(mmap) fn pf_str_m_h(b: int, off: int) -> int =
  pf_put64(b, off + 0, 26669);
/// Write static NUL-terminated string '-C' into arena[off].
effect(mmap) fn pf_str_dash_c(b: int, off: int) -> int =
  pf_put64(b, off + 0, 17197);
/// Write 'Usage: gs-precommit-preflight [--sync-only|--passport-check|--run-hook] [--lock-wait <sec>]\n' to fd 1.
effect(mmap, write) fn pf_emit_usage(b: int) -> int =
  let _w0 = pf_put64(b, 2048 + 0, 7431003592361866069) in
  let _w1 = pf_put64(b, 2048 + 8, 7885630759911828851) in
  let _w2 = pf_put64(b, 2048 + 16, 7378429390640933229) in
  let _w3 = pf_put64(b, 2048 + 24, 3268241638927329644) in
  let _w4 = pf_put64(b, 2048 + 32, 7957628971665421101) in
  let _w5 = pf_put64(b, 2048 + 40, 8314049726441617772) in
  let _w6 = pf_put64(b, 2048 + 48, 7521905780798222451) in
  let _w7 = pf_put64(b, 2048 + 56, 8462876323166774117) in
  let _w8 = pf_put64(b, 2048 + 64, 2332138308402425198) in
  let _w9 = pf_put64(b, 2048 + 72, 3272818884422217051) in
  let _w10 = pf_put64(b, 2048 + 80, 7310252730242130295) in
  let _w11 = pf_put64(b, 2048 + 88, 173882979) in
  sys_write(1, b + 2048, 92);
/// Write 'PREFLIGHT_FAIL: unknown arg: ' to fd 2.
effect(mmap, write) fn pf_emit_unknown_pfx(b: int) -> int =
  let _w0 = pf_put64(b, 2048 + 0, 5208212086022558288) in
  let _w1 = pf_put64(b, 2048 + 8, 2322252435374366548) in
  let _w2 = pf_put64(b, 2048 + 16, 2336936577129475701) in
  let _w3 = pf_put64(b, 2048 + 24, 138418811489) in
  sys_write(2, b + 2048, 29);
/// Write '\n' to fd 2.
effect(mmap, write) fn pf_emit_nl_err(b: int) -> int =
  let _w0 = pf_put64(b, 2048 + 0, 10) in
  sys_write(2, b + 2048, 1);
/// Write '\n' to fd 1.
effect(mmap, write) fn pf_emit_nl(b: int) -> int =
  let _w0 = pf_put64(b, 2048 + 0, 10) in
  sys_write(1, b + 2048, 1);
/// Write 'PREFLIGHT_LOCK_WAIT_SEC=' to fd 1.
effect(mmap, write) fn pf_emit_lw_pfx(b: int) -> int =
  let _w0 = pf_put64(b, 2048 + 0, 5208212086022558288) in
  let _w1 = pf_put64(b, 2048 + 8, 6295833556552539988) in
  let _w2 = pf_put64(b, 2048 + 16, 4414448284137179457) in
  sys_write(1, b + 2048, 24);
/// Write ' MAX=' to fd 1.
effect(mmap, write) fn pf_emit_lw_max(b: int) -> int =
  let _w0 = pf_put64(b, 2048 + 0, 263473679648) in
  sys_write(1, b + 2048, 5);
/// Write ' PATH=/var/lock/gs-atlas-live.lock' to fd 1.
effect(mmap, write) fn pf_emit_lw_path(b: int) -> int =
  let _w0 = pf_put64(b, 2048 + 0, 8516092801241403424) in
  let _w1 = pf_put64(b, 2048 + 8, 3416934072498221665) in
  let _w2 = pf_put64(b, 2048 + 16, 8314045634205021031) in
  let _w3 = pf_put64(b, 2048 + 24, 8028843249007946797) in
  let _w4 = pf_put64(b, 2048 + 32, 27491) in
  sys_write(1, b + 2048, 34);
/// Write ' (absent)\n' to fd 1.
effect(mmap, write) fn pf_emit_lw_abs(b: int) -> int =
  let _w0 = pf_put64(b, 2048 + 0, 8389754702083991584) in
  let _w1 = pf_put64(b, 2048 + 8, 2601) in
  sys_write(1, b + 2048, 10);
/// Write 'PREFLIGHT_PASSPORT_BIN=' to fd 1.
effect(mmap, write) fn pf_emit_pi_bin(b: int) -> int =
  let _w0 = pf_put64(b, 2048 + 0, 5208212086022558288) in
  let _w1 = pf_put64(b, 2048 + 8, 5715159544176336724) in
  let _w2 = pf_put64(b, 2048 + 16, 17256050132472914) in
  sys_write(1, b + 2048, 23);
/// Write 'PREFLIGHT_PASSPORT_CHECK=OK\n' to fd 1.
effect(mmap, write) fn pf_emit_pi_ok(b: int) -> int =
  let _w0 = pf_put64(b, 2048 + 0, 5208212086022558288) in
  let _w1 = pf_put64(b, 2048 + 8, 5715159544176336724) in
  let _w2 = pf_put64(b, 2048 + 16, 5423254552954491986) in
  let _w3 = pf_put64(b, 2048 + 24, 172707645) in
  sys_write(1, b + 2048, 28);
/// Write 'PREFLIGHT_PASSPORT_FAIL: missing gs_passport_integrity.elf\n' to fd 2.
effect(mmap, write) fn pf_emit_pi_fail(b: int) -> int =
  let _w0 = pf_put64(b, 2048 + 0, 5208212086022558288) in
  let _w1 = pf_put64(b, 2048 + 8, 5715159544176336724) in
  let _w2 = pf_put64(b, 2048 + 16, 4200813097132184658) in
  let _w3 = pf_put64(b, 2048 + 24, 7453010377923194144) in
  let _w4 = pf_put64(b, 2048 + 32, 8319100071949068064) in
  let _w5 = pf_put64(b, 2048 + 40, 8389759014534279024) in
  let _w6 = pf_put64(b, 2048 + 48, 7290898387651684197) in
  let _w7 = pf_put64(b, 2048 + 56, 681580) in
  sys_write(2, b + 2048, 59);
/// Write 'PREFLIGHT_ATLAS_BIN=' to fd 1.
effect(mmap, write) fn pf_emit_at_bin(b: int) -> int =
  let _w0 = pf_put64(b, 2048 + 0, 5208212086022558288) in
  let _w1 = pf_put64(b, 2048 + 8, 6868905652757028692) in
  let _w2 = pf_put64(b, 2048 + 16, 1028540738) in
  sys_write(1, b + 2048, 20);
/// Write 'PREFLIGHT_FAIL: no gs_atlas binary\n' to fd 2.
effect(mmap, write) fn pf_emit_at_fail(b: int) -> int =
  let _w0 = pf_put64(b, 2048 + 0, 5208212086022558288) in
  let _w1 = pf_put64(b, 2048 + 8, 2322252435374366548) in
  let _w2 = pf_put64(b, 2048 + 16, 8386088930396630894) in
  let _w3 = pf_put64(b, 2048 + 24, 7020664739289325932) in
  let _w4 = pf_put64(b, 2048 + 32, 686450) in
  sys_write(2, b + 2048, 35);
/// Write 'PREFLIGHT_ATLAS_SYNC=OK\n' to fd 1.
effect(mmap, write) fn pf_emit_at_sync(b: int) -> int =
  let _w0 = pf_put64(b, 2048 + 0, 5208212086022558288) in
  let _w1 = pf_put64(b, 2048 + 8, 6868905652757028692) in
  let _w2 = pf_put64(b, 2048 + 16, 741773688173386067) in
  sys_write(1, b + 2048, 24);
/// Write 'PREFLIGHT_ATLAS_CHECK=OK\n' to fd 1.
effect(mmap, write) fn pf_emit_at_chk(b: int) -> int =
  let _w0 = pf_put64(b, 2048 + 0, 5208212086022558288) in
  let _w1 = pf_put64(b, 2048 + 8, 6868905652757028692) in
  let _w2 = pf_put64(b, 2048 + 16, 5426623469465192515) in
  let _w3 = pf_put64(b, 2048 + 24, 10) in
  sys_write(1, b + 2048, 25);
/// Write 'PREFLIGHT_SCHEMA_GATE=OK\n' to fd 1.
effect(mmap, write) fn pf_emit_sg_ok(b: int) -> int =
  let _w0 = pf_put64(b, 2048 + 0, 5208212086022558288) in
  let _w1 = pf_put64(b, 2048 + 8, 4705493362341535572) in
  let _w2 = pf_put64(b, 2048 + 16, 5426623443980339039) in
  let _w3 = pf_put64(b, 2048 + 24, 10) in
  sys_write(1, b + 2048, 25);
/// Write 'PREFLIGHT_ROADMAP_GUARD=OK\n' to fd 1.
effect(mmap, write) fn pf_emit_rm_ok(b: int) -> int =
  let _w0 = pf_put64(b, 2048 + 0, 5208212086022558288) in
  let _w1 = pf_put64(b, 2048 + 8, 4705492232966397780) in
  let _w2 = pf_put64(b, 2048 + 16, 4414743975287021392) in
  let _w3 = pf_put64(b, 2048 + 24, 674639) in
  sys_write(1, b + 2048, 27);
/// Write 'PREFLIGHT_HOOK=OK\n' to fd 1.
effect(mmap, write) fn pf_emit_hk_ok(b: int) -> int =
  let _w0 = pf_put64(b, 2048 + 0, 5208212086022558288) in
  let _w1 = pf_put64(b, 2048 + 8, 5709802706580299604) in
  let _w2 = pf_put64(b, 2048 + 16, 2635) in
  sys_write(1, b + 2048, 18);
/// Write 'PREFLIGHT_STATUS=PASS\n' to fd 1.
effect(mmap, write) fn pf_emit_pass(b: int) -> int =
  let _w0 = pf_put64(b, 2048 + 0, 5208212086022558288) in
  let _w1 = pf_put64(b, 2048 + 8, 6004798317732781908) in
  let _w2 = pf_put64(b, 2048 + 16, 11352995352637) in
  sys_write(1, b + 2048, 22);
/// Seed all static strings into arena[1024..1860).
effect(mmap) fn pf_seed_strings(b: int) -> int =
  let _s0 = pf_str_git(b, 1024) in
  let _s1 = pf_str_rev_parse(b, 1048) in
  let _s2 = pf_str_show_top(b, 1064) in
  let _s3 = pf_str_lock_path(b, 1088) in
  let _s4 = pf_str_cas_pi(b, 1128) in
  let _s5 = pf_str_sys_pi(b, 1176) in
  let _s6 = pf_str_pj(b, 1232) in
  let _s7 = pf_str_cas_atlas(b, 1272) in
  let _s8 = pf_str_sys_atlas(b, 1312) in
  let _s9 = pf_str_bin_atlas(b, 1360) in
  let _s10 = pf_str_sync(b, 1392) in
  let _s11 = pf_str_check(b, 1408) in
  let _s12 = pf_str_rm_guard(b, 1424) in
  let _s13 = pf_str_sg(b, 1464) in
  let _s14 = pf_str_manifest(b, 1504) in
  let _s15 = pf_str_stages_sha(b, 1528) in
  let _s16 = pf_str_rm_tsv(b, 1568) in
  let _s17 = pf_str_boot_txt(b, 1600) in
  let _s18 = pf_str_hook(b, 1632) in
  let _s19 = pf_str_env_hook(b, 1664) in
  let _s20 = pf_str_env_path_bin(b, 1696) in
  let _s21 = pf_str_env_path_empty(b, 1720) in
  let _s22 = pf_str_m_sync(b, 1736) in
  let _s23 = pf_str_m_pi(b, 1752) in
  let _s24 = pf_str_m_hook(b, 1776) in
  let _s25 = pf_str_m_lw(b, 1792) in
  let _s26 = pf_str_m_help(b, 1808) in
  let _s27 = pf_str_m_h(b, 1824) in
  pf_str_dash_c(b, 1840);

/// Parse CLI arguments step: pos in arena[416], done in arena[424], mode in arena[432]
/// (0=preflight, 1=sync-only, 2=passport-check, 3=run-hook, 4=help, 5=bad-arg),
/// has_lock_wait in arena[440], lock_wait_sec in arena[448].
effect(mmap) fn pf_parse_step(b: int, i: int) -> int =
  let argc = buf_u64(b, 400) in
  let pos = buf_u64(b, 416) in
  let done = buf_u64(b, 424) in
  (done != 0 || pos >= argc) ? b :
  (let _cp = pf_copy_argv(b, pos, 6144, 255) in
   pf_streq(b, 6144, 1736) == 1 ?
     (let _m = pf_put64(b, 432, 1) in pf_put64(b, 416, pos + 1)) :
   (pf_streq(b, 6144, 1752) == 1 ?
      (let _m = pf_put64(b, 432, 2) in pf_put64(b, 416, pos + 1)) :
    (pf_streq(b, 6144, 1776) == 1 ?
       (let _m = pf_put64(b, 432, 3) in pf_put64(b, 416, pos + 1)) :
     ((pf_streq(b, 6144, 1808) == 1 || pf_streq(b, 6144, 1824) == 1) ?
        (let _m = pf_put64(b, 432, 4) in pf_put64(b, 424, 1)) :
      ((pf_streq(b, 6144, 1792) == 1 && (pos + 1 < argc)) ?
         (let _cp2 = pf_copy_argv(b, pos + 1, 6400, 31) in
          let wv = pf_parse_u64(b, 6400) in
          let _h = pf_put64(b, 440, 1) in
          let _v = pf_put64(b, 448, wv >= 0 ? wv : 0) in
          pf_put64(b, 416, pos + 2)) :
       (let _m = pf_put64(b, 432, 5) in pf_put64(b, 424, 1)))))));

/// Poll flock(LOCK_EX|LOCK_NB) step until acquired (arena[472]=1) or deadline (arena[472]=2).
effect(mmap, fs_ro, close, clock_gettime, nanosleep) fn pf_lock_step(b: int, i: int) -> int =
  let st = buf_u64(b, 472) in
  st != 0 ? b :
  (let fd = buf_u64(b, 460) in
   let r = sys_flock(fd, 6) in
   r == 0 ?
     (let _u = sys_flock(fd, 8) in pf_put64(b, 472, 1)) :
     (pf_now_sec(b) >= buf_u64(b, 464) ? pf_put64(b, 472, 2) :
      pf_sleep_50ms(b)));

/// Handle --lock-wait <sec> using native flock + CLOCK_MONOTONIC.
effect(mmap, fs_ro, close, write, clock_gettime, nanosleep) fn pf_do_lock_wait(b: int, max_sec: int) -> int =
  let fd = sys_openat(0 - 100, b + 1088, 131072, 0) in
  fd < 0 ?
    (let _a = pf_emit_lw_pfx(b) in
     let _z = pf_itoa(b, 0, 6656) in
     let _b = pf_write_cstr(b, 1, 6656) in
     let _c = pf_emit_lw_max(b) in
     let _m = pf_itoa(b, max_sec, 6656) in
     let _d = pf_write_cstr(b, 1, 6656) in
     let _e = pf_emit_lw_path(b) in
     let _f = pf_emit_lw_abs(b) in
     0) :
    (let t0 = pf_now_sec(b) in
     let _f0 = pf_put64(b, 460, fd) in
     let _dl = pf_put64(b, 464, t0 + max_sec) in
     let _st = pf_put64(b, 472, 0) in
     let _it = iterate(pf_lock_step, 400, b) in
     let t1 = pf_now_sec(b) in
     let _cl = sys_close(fd) in
     let dt = t1 - t0 in
     let _a = pf_emit_lw_pfx(b) in
     let _z = pf_itoa(b, dt >= 0 ? dt : 0, 6656) in
     let _b = pf_write_cstr(b, 1, 6656) in
     let _c = pf_emit_lw_max(b) in
     let _m = pf_itoa(b, max_sec, 6656) in
     let _d = pf_write_cstr(b, 1, 6656) in
     let _e = pf_emit_lw_path(b) in
     let _f = pf_emit_nl(b) in
     buf_u64(b, 472) == 2 ? 1 : 0);

/// Resolve git repo root via /usr/bin/git rev-parse --show-toplevel into arena[8192].
effect(proc, mmap, pipe2, fork, dup2, close, execve, read, wait4, exit_group) fn pf_find_root(b: int) -> int =
  let ap = 4096 in
  let _p0 = pf_put64(b, ap, b + 1024) in
  let _p1 = pf_put64(b, ap + 8, b + 1048) in
  let _p2 = pf_put64(b, ap + 16, b + 1064) in
  let _p3 = pf_put64(b, ap + 24, 0) in
  let rc = pf_spawn(b, 1024, ap, 0, 1) in
  rc != 0 ? rc :
  (let n = buf_u64(b, 480) in
   let _tr = (n > 0 && pf_rd8(b, 8192 + n - 1) == 10) ? pf_wr8(b, 8192 + n - 1, 0) : 0 in
   0);

/// Run --passport-check against ROOT/.gs-cache/cas/gs_passport_integrity.elf or /usr/local/libexec/gs/gs_passport_integrity.elf.
effect(proc, mmap, fs_ro, pipe2, fork, dup2, close, execve, read, write, wait4, exit_group) fn pf_run_passport_check(b: int) -> int =
  let _j1 = pf_join(b, 8192, 1128, 9216) in
  let has_cas = pf_exists(b, 9216) in
  let has_sys = has_cas == 1 ? 0 : pf_exists(b, 1176) in
  (has_cas == 0 && has_sys == 0) ?
    (let _e = pf_emit_pi_fail(b) in 1) :
    (let bin_off = has_cas == 1 ? 9216 : 1176 in
     let _j2 = pf_join(b, 8192, 1232, 9728) in
     let _a = pf_emit_pi_bin(b) in
     let _b = pf_write_cstr(b, 1, bin_off) in
     let _c = pf_emit_nl(b) in
     let ap = 4096 in
     let ep = 4224 in
     let _p0 = pf_put64(b, ap, b + bin_off) in
     let _p1 = pf_put64(b, ap + 8, b + 9728) in
     let _p2 = pf_put64(b, ap + 16, 0) in
     let _e0 = pf_put64(b, ep, b + 1720) in
     let _e1 = pf_put64(b, ep + 8, 0) in
     let rc = pf_spawn(b, bin_off, ap, ep, 0) in
     rc != 0 ? rc :
     (let _ok = pf_emit_pi_ok(b) in 0));

/// Run atlas subcommand (arg_off) with minimal envp (PATH= or PATH=/usr/bin:/bin for wrapper).
effect(proc, mmap, pipe2, fork, dup2, close, execve, read, wait4, exit_group) fn pf_run_atlas_cmd(b: int, bin_off: int, arg_off: int, is_wrap: int) -> int =
  let ap = 4096 in
  let ep = 4224 in
  let _p0 = pf_put64(b, ap, b + bin_off) in
  let _p1 = pf_put64(b, ap + 8, b + arg_off) in
  let _p2 = pf_put64(b, ap + 16, 0) in
  let _e0 = pf_put64(b, ep, b + (is_wrap == 1 ? 1696 : 1720)) in
  let _e1 = pf_put64(b, ep + 8, 0) in
  pf_spawn(b, bin_off, ap, ep, 0);

/// Run full preflight / --sync-only / --run-hook pipeline.
effect(proc, mmap, fs_ro, pipe2, fork, dup2, close, execve, read, write, wait4, exit_group) fn pf_run_preflight(b: int, mode: int) -> int =
  let _j1 = pf_join(b, 8192, 1272, 9216) in
  let h1 = pf_exists(b, 9216) in
  let h2 = h1 == 1 ? 0 : pf_exists(b, 1312) in
  let h3 = (h1 == 1 || h2 == 1) ? 0 : pf_exists(b, 1360) in
  (h1 == 0 && h2 == 0 && h3 == 0) ?
    (let _e = pf_emit_at_fail(b) in 1) :
    (let bin_off = h1 == 1 ? 9216 : (h2 == 1 ? 1312 : 1360) in
     let is_wrap = h3 in
     let _a = pf_emit_at_bin(b) in
     let _b = pf_write_cstr(b, 1, bin_off) in
     let _c = pf_emit_nl(b) in
     let rc_s = pf_run_atlas_cmd(b, bin_off, 1392, is_wrap) in
     rc_s != 0 ? rc_s :
     (let _os = pf_emit_at_sync(b) in
      let rc_c = pf_run_atlas_cmd(b, bin_off, 1408, is_wrap) in
      rc_c != 0 ? rc_c :
      (let _oc = pf_emit_at_chk(b) in
       mode == 1 ? 0 :
       (let _jg = pf_join(b, 8192, 1464, 9728) in
        let _jm = pf_join(b, 8192, 1504, 10240) in
        let _js = pf_join(b, 8192, 1528, 10752) in
        let sg_rc = (pf_exists(b, 9728) == 1 && pf_exists(b, 10240) == 1 && pf_exists(b, 10752) == 1) ?
          (let ap = 4096 in
           let _q0 = pf_put64(b, ap, b + 9728) in
           let _q1 = pf_put64(b, ap + 8, b + 10240) in
           let _q2 = pf_put64(b, ap + 16, b + 10752) in
           let _q3 = pf_put64(b, ap + 24, 0) in
           let rr = pf_spawn(b, 9728, ap, 0, 0) in
           rr == 0 ? (let _ok = pf_emit_sg_ok(b) in 0) : rr) : 0 in
        sg_rc != 0 ? sg_rc :
        (let _jr = pf_join(b, 8192, 1568, 11264) in
         let _jb = pf_join(b, 8192, 1600, 11776) in
         let rm_rc = (pf_exists(b, 11264) == 1 && pf_exists(b, 11776) == 1) ?
           (let rr2 = pf_run_atlas_cmd(b, bin_off, 1424, is_wrap) in
            rr2 == 0 ? (let _okr = pf_emit_rm_ok(b) in 0) : rr2) : 0 in
         rm_rc != 0 ? rm_rc :
         (mode != 3 ? 0 :
          (let _jh = pf_join(b, 8192, 1632, 12288) in
           let ap = 4096 in
           let ep = 4224 in
           let _h0 = pf_put64(b, ap, b + 12288) in
           let _h1 = pf_put64(b, ap + 8, 0) in
           let _he0 = pf_put64(b, ep, b + 1664) in
           let _he1 = pf_put64(b, ep + 8, b + 1696) in
           let _he2 = pf_put64(b, ep + 16, 0) in
           let rh = pf_spawn(b, 12288, ap, ep, 0) in
           rh == 0 ? (let _okh = pf_emit_hk_ok(b) in 0) : rh)))))));

/// Main entrypoint for gs-precommit-preflight pure-GS replacement.
effect(proc, mmap, fs_ro, pipe2, fork, dup2, close, execve, read, write, wait4, clock_gettime, nanosleep, exit_group) fn main() -> int =
  let b = sys_mmap_rw(131072) in
  let _sd = pf_seed_strings(b) in
  let argc = cli_argc() in
  let _ac = pf_put64(b, 400, argc) in
  let _p1 = pf_put64(b, 416, 1) in
  let _p2 = pf_put64(b, 424, 0) in
  let _p3 = pf_put64(b, 432, 0) in
  let _p4 = pf_put64(b, 440, 0) in
  let _p5 = pf_put64(b, 448, 0) in
  let _ps = iterate(pf_parse_step, 16, b) in
  let mode = buf_u64(b, 432) in
  mode == 4 ? (let _u = pf_emit_usage(b) in 0) :
  (mode == 5 ?
     (let _a = pf_emit_unknown_pfx(b) in
      let _b = pf_write_cstr(b, 2, 6144) in
      let _c = pf_emit_nl_err(b) in
      2) :
     (let rrc = pf_find_root(b) in
      rrc != 0 ? rrc :
      (let lrc = buf_u64(b, 440) == 1 ? pf_do_lock_wait(b, buf_u64(b, 448)) : 0 in
       lrc != 0 ? lrc :
       (let rc = mode == 2 ? pf_run_passport_check(b) : pf_run_preflight(b, mode) in
        rc != 0 ? rc :
        (mode == 1 ? 0 : (let _p = pf_emit_pass(b) in 0))))));

