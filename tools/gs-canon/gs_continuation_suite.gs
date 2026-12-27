import "std/slice.gs"
import "gs_ob_common.gs"

// Pure-GS zero-libc contract test suite for tools/gs-canon/gs_continuation.elf
// Migrated rd32/rd64/wr32/wr64/cstr_len onto std/slice.gs (--dep std/slice.gs).
// Replaces scripts/test-gs-swarm-handoff-v2.py (zero Python, zero libc, env={})

/// gs_continuation_suite: sget (st, slot) -> int = bslice_get_u64_le(st, slot * 8);.
fn sget(st:int, slot:int) -> int = bslice_get_u64_le(st, slot * 8);
/// gs_continuation_suite: sset (st, slot, val) -> int =.
fn sset(st:int, slot:int, val:int) -> int =
  let u = (st + (bslice_put_u64_le(st, slot * 8, val) & 0)) in st + (u & 0);

// Output buffer helper (direct write)
effect(write)
/// gs_continuation_suite: write cstr (ptr, len) -> int = sys_write(1, ptr, len);.
fn write_cstr(ptr:int, len:int) -> int = sys_write(1, ptr, len);

// Generic buffer writer (dst ptr in slot 2, pos in slot 3)
effect(mmap)
/// gs_continuation_suite: bp put (st, b) -> int =.
fn bp_put(st:int, b:int) -> int =
  let p = sget(st, 3) in
  let u = wr_b(sget(st, 2), p, b) in
  sset(st + (u & 0), 3, p + 1);

/// gs_continuation_suite: bp put8 (st, v) -> int =.
fn bp_put8(st:int, v:int) -> int =
  let p = sget(st, 3) in
  let u = (sget(st, 2) + (bslice_put_u64_le(sget(st, 2), p, v) & 0)) in
  sset(st + (u & 0), 3, p + 8);

/// gs_continuation_suite: bp put4 (st, a, b, c, ...) -> int =.
fn bp_put4(st:int, a:int, b:int, c:int, d:int) -> int =
  bp_put(bp_put(bp_put(bp_put(st, a), b), c), d);

/// gs_continuation_suite: gcnts bp copy cstr step (acc, i, st) -> int =.
fn gcnts_bp_copy_cstr_step(acc:int, i:int, st:int) -> int =
  sget(st, 32) != 0 ? acc :
  let b = ub(sget(st, 31), i) in
  b == 0 ? (let u = sset(st, 32, 1) in acc + (u & 0)) :
  let u = bp_put(st, b) in acc + (u & 0);

/// gs_continuation_suite: bp put cstr (st, ptr) -> int =.
fn bp_put_cstr(st:int, ptr:int) -> int =
  let s0 = sset(sset(st, 31, ptr), 32, 0) in
  let r = iterate(gcnts_bp_copy_cstr_step, 4096, 0, s0) in
  s0 + (r & 0);

/// gs_continuation_suite: rev digit step (acc, i, st) -> int =.
fn rev_digit_step(acc:int, i:int, st:int) -> int =
  acc <= 0 ? 0 :
  let d = acc % 10 in
  let c = sget(st, 1) in
  let u = wr_b(st, 512 + c, 48 + d) in
  let s1 = sset(st + (u & 0), 1, c + 1) in
  (acc / 10) + (s1 & 0);

/// gs_continuation_suite: bp emit rev step (acc, i, st) -> int =.
fn bp_emit_rev_step(acc:int, i:int, st:int) -> int =
  let cnt = sget(st, 1) in
  let u = bp_put(st, ub(st, 512 + (cnt - 1 - i))) in
  acc + (u & 0);

/// gs_continuation_suite: gcnts bp put uint (st, v) -> int =.
fn gcnts_bp_put_uint(st:int, v:int) -> int =
  v <= 0 ? bp_put(st, 48) :
  let s1 = sset(st, 1, 0) in
  let r0 = iterate(rev_digit_step, 20, v, s1) in
  let cnt = sget(s1 + (r0 & 0), 1) in
  let r1 = iterate(bp_emit_rev_step, cnt, 0, s1) in
  s1 + (r1 & 0);

// String pool @ st + 70000 (cursor in slot 10, max 16384 B)
/// gs_continuation_suite: pool begin (st) -> int =.
fn pool_begin(st:int) -> int =
  sset(sset(st, 2, st + 70000), 3, sget(st, 10));

/// gs_continuation_suite: pool end (st) -> int =.
fn pool_end(st:int) -> int =
  let start = sget(st, 10) in
  let s1 = bp_put(st, 0) in
  let s2 = sset(s1, 10, sget(s1, 3)) in
  st + 70000 + start + (s2 & 0);

/// gs_continuation_suite: match at step (acc, i, st) -> int =.
fn match_at_step(acc:int, i:int, st:int) -> int =
  acc == 0 ? 0 :
  ub(sget(st, 33), sget(st, 34) + i) == ub(sget(st, 31), i) ? 1 : 0;

/// gs_continuation_suite: contains step (acc, i, st) -> int =.
fn contains_step(acc:int, i:int, st:int) -> int =
  acc != 0 ? 1 :
  let nlen = sget(st, 35) in
  i + nlen > sget(st, 36) ? 0 :
  let s0 = sset(st, 34, i) in
  iterate(match_at_step, nlen, 1, s0);

/// gs_continuation_suite: buf contains (st, hay, hlen, needle) -> int =.
fn buf_contains(st:int, hay:int, hlen:int, needle:int) -> int =
  let nlen = bslice_cstr_len(needle, 8192) in
  nlen <= 0 ? 1 :
  nlen > hlen ? 0 :
  let s0 = sset(sset(sset(sset(st, 31, needle), 33, hay), 35, nlen), 36, hlen) in
  iterate(contains_step, hlen - nlen + 1, 0, s0);

effect(openat, write, close, mmap)
/// gs_continuation_suite: write cstr file (st, path, data) -> int =.
fn write_cstr_file(st:int, path:int, data:int) -> int =
  let len = bslice_cstr_len(data, 8192) in
  let fd = sys_openat(0 - 100, path, 131649, 420) in
  fd < 0 ? (0 - 1) :
  let wr = sys_write(fd, data, len) in
  let cl = sys_close(fd + (wr & 0)) in
  wr == len ? (0 + (cl & 0)) : (0 - 1);

effect(openat, read, close, mmap)
/// gs_continuation_suite: read out file (st, path) -> int =.
fn read_out_file(st:int, path:int) -> int =
  let fd = sys_openat(0 - 100, path, 131072, 0) in
  fd < 0 ? 0 :
  let n = sys_read(fd, st + 4096, 65535) in
  let cl = sys_close(fd + (n & 0)) in
  let r = n > 0 ? n : 0 in
  let u = wr_b(st + 4096, r, 0) in
  r + (cl & 0) + (u & 0);

effect(openat, close, dup2, fork, execve, wait4, mmap)
/// gs_continuation_suite: run child (st, bin, out_path) -> int =.
fn run_child(st:int, bin:int, out_path:int) -> int =
  let u_env = (st + (bslice_put_u64_le(st, 1200, 0) & 0)) in
  let u_ws = (st + (bslice_put_u64_le(st, 1280, 0) & 0)) in
  let pid = sys_fork() + (u_env & 0) + (u_ws & 0) in
  pid < 0 ? (0 - 1) :
  pid == 0 ? (
    let fd = sys_openat(0 - 100, out_path, 131649, 420) in
    let d1 = fd >= 0 ? sys_dup2(fd, 1) : (0 - 1) in
    let c1 = fd >= 0 ? sys_close(fd + (d1 & 0)) : 0 in
    let ex = sys_execve(bin + (c1 & 0), st + 1024, st + 1200) in
    sys_exit(127 + (ex & 0))
  ) : (
    let wp = sys_wait4(pid, st + 1280, 0, 0) in
    let ws = bslice_get_u64_le(st, 1280) in
    ((ws & 127) != 0 ? (128 + (ws & 127)) : ((ws >> 8) & 255)) + (wp & 0)
  );

/// gs_continuation_suite: set arg (st, idx, ptr) -> int =.
fn set_arg(st:int, idx:int, ptr:int) -> int =
  let u = (st + (bslice_put_u64_le(st, 1024 + idx * 8, ptr) & 0)) in st + (u & 0);

effect(openat, read, close, write, dup2, fork, execve, wait4, mmap)
/// gs_continuation_suite: gcnts run check (st, bin, out_p, cmd, ...) -> int =.
fn gcnts_run_check(st:int, bin:int, out_p:int, cmd:int, path:int, exp_rc:int, needle:int) -> int =
  let s = set_arg(set_arg(set_arg(set_arg(st, 0, bin), 1, cmd), 2, path), 3, 0) in
  let rc = run_child(s, bin, out_p) in
  let n = read_out_file(s, out_p) in
  (rc == exp_rc && buf_contains(s, s + 4096, n, needle) == 1) ? 0 : 1;

effect(openat, read, close, write, dup2, fork, execve, wait4, mmap)
/// gs_continuation_suite: run cmd3 (st, bin, out_p, cmd, ...) -> int =.
fn run_cmd3(st:int, bin:int, out_p:int, cmd:int, path:int, a3:int, exp_rc:int, needle:int) -> int =
  let s = set_arg(set_arg(set_arg(set_arg(set_arg(st, 0, bin), 1, cmd), 2, path), 3, a3), 4, 0) in
  let rc = run_child(s, bin, out_p) in
  let n = read_out_file(s, out_p) in
  (rc == exp_rc && buf_contains(s, s + 4096, n, needle) == 1) ? 0 : 1;

effect(openat, read, close, write, dup2, fork, execve, wait4, mmap)
/// gs_continuation_suite: run cmd5 (st, bin, out_p, cmd, ...) -> int =.
fn run_cmd5(st:int, bin:int, out_p:int, cmd:int, path:int, a3:int, a4:int, a5:int, exp_rc:int, needle:int) -> int =
  let s = set_arg(set_arg(set_arg(set_arg(set_arg(set_arg(set_arg(st, 0, bin), 1, cmd), 2, path), 3, a3), 4, a4), 5, a5), 6, 0) in
  let rc = run_child(s, bin, out_p) in
  let n = read_out_file(s, out_p) in
  (rc == exp_rc && buf_contains(s, s + 4096, n, needle) == 1) ? 0 : 1;

effect(openat, read, close, write, dup2, fork, execve, wait4, mmap)
/// gs_continuation_suite: run cmd6 (st, bin, out_p, cmd, ...) -> int =.
fn run_cmd6(st:int, bin:int, out_p:int, cmd:int, path:int, a3:int, a4:int, a5:int, a6:int, exp_rc:int, needle:int) -> int =
  let s = set_arg(set_arg(set_arg(set_arg(set_arg(set_arg(set_arg(set_arg(st, 0, bin), 1, cmd), 2, path), 3, a3), 4, a4), 5, a5), 6, a6), 7, 0) in
  let rc = run_child(s, bin, out_p) in
  let n = read_out_file(s, out_p) in
  (rc == exp_rc && buf_contains(s, s + 4096, n, needle) == 1) ? 0 : 1;

effect(write, unlink, exit_group, mmap)
/// gs_continuation_suite: fail code (st, code, fx_p, lk_p, ...) -> int =.
fn fail_code(st:int, code:int, fx_p:int, lk_p:int, out_p:int) -> int =
  let u1 = sys_unlink(fx_p) in
  let u2 = sys_unlink(lk_p) in
  let u3 = sys_unlink(out_p) in
  let b0 = wr_b(st, 2048, 70) in
  let b1 = wr_b(b0, 2049, 65) in
  let b2 = wr_b(b1, 2050, 73) in
  let b3 = wr_b(b2, 2051, 76) in
  let b4 = wr_b(b3, 2052, 32) in
  let b5 = wr_b(b4, 2053, 48 + (code / 10)) in
  let b = wr_b(b5, 2054, 48 + (code % 10)) in
  let b = wr_b(st + 2048, 7, 10) in
  let w = sys_write(1, st + 2048, 8) in
  sys_exit(code + (u1 & 0) + (u2 & 0) + (u3 & 0) + (b & 0) + (w & 0));

/// gs_continuation_suite: fx cyc1 (st) -> int =.
fn fx_cyc1(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put8(p, 6999220690275082875) in
  let p = bp_put8(p, 2478227094008638498) in
  let p = bp_put8(p, 8391088103673045562) in
  let p = bp_put8(p, 8152142195134395489) in
  let p = bp_put8(p, 2462380910859085173) in
  let p = bp_put8(p, 7310594948942292334) in
  let p = bp_put8(p, 2462380995630473840) in
  let p = bp_put8(p, 4189044084170712438) in
  let p = bp_put8(p, 8606134985879678754) in
  let p = bp_put8(p, 7738151096001127790) in
  let p = bp_put8(p, 2462462309347244578) in
  let p = bp_put8(p, 6877951481235924324) in
  let p = bp_put8(p, 2477299045243186799) in
  let p = bp_put8(p, 8098988783378246749) in
  let p = bp_put8(p, 2466321564793987444) in
  let p = bp_put4(p, 111, 107, 34, 125) in
  let p = bp_put(p, 10) in
  pool_end(p);

/// gs_continuation_suite: fx cyc2 (st) -> int =.
fn fx_cyc2(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put8(p, 6999220690275082875) in
  let p = bp_put8(p, 2478227094008638498) in
  let p = bp_put8(p, 8391088103673045562) in
  let p = bp_put8(p, 8152142195134395489) in
  let p = bp_put8(p, 2462380910859085173) in
  let p = bp_put8(p, 7310594948942292334) in
  let p = bp_put8(p, 2462380995630473840) in
  let p = bp_put8(p, 4189044084170712438) in
  let p = bp_put8(p, 8606134985879678754) in
  let p = bp_put8(p, 7738151096001127790) in
  let p = bp_put8(p, 2462462309347244578) in
  let p = bp_put8(p, 6877951481235924324) in
  let p = bp_put8(p, 2477580520219897455) in
  let p = bp_put8(p, 8098988783378246749) in
  let p = bp_put8(p, 2466321564793987444) in
  let p = bp_put8(p, 7575752808169892719) in
  let p = bp_put8(p, 2462380901141193316) in
  let p = bp_put8(p, 8080084600844347755) in
  let p = bp_put8(p, 8463496752511724578) in
  let p = bp_put8(p, 8459296603851334259) in
  let p = bp_put8(p, 8675461350247523429) in
  let p = bp_put8(p, 4189034184455708532) in
  let p = bp_put8(p, 8243124582112983330) in
  let p = bp_put8(p, 7741443917555000937) in
  let p = bp_put8(p, 8243116152216235042) in
  let p = bp_put8(p, 7942698737446382687) in
  let p = bp_put8(p, 8098989602832673909) in
  let p = bp_put8(p, 2481042900476259941) in
  let p = bp_put8(p, 2462445498504731450) in
  let p = bp_put8(p, 7953766442999178081) in
  let p = bp_put8(p, 2480198212592493923) in
  let p = bp_put(p, 125) in
  let p = bp_put(p, 10) in
  pool_end(p);

/// gs_continuation_suite: fx cyc3 (st) -> int =.
fn fx_cyc3(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put8(p, 6999220690275082875) in
  let p = bp_put8(p, 2478227094008638498) in
  let p = bp_put8(p, 8391088103673045562) in
  let p = bp_put8(p, 8152142195134395489) in
  let p = bp_put8(p, 2462380910859085173) in
  let p = bp_put8(p, 7310594948942292334) in
  let p = bp_put8(p, 2462380995630473840) in
  let p = bp_put8(p, 4189044084170712438) in
  let p = bp_put8(p, 8606134985879678754) in
  let p = bp_put8(p, 7738151096001127790) in
  let p = bp_put8(p, 2462462309347244578) in
  let p = bp_put8(p, 6877951481235924324) in
  let p = bp_put8(p, 2477580520219897455) in
  let p = bp_put8(p, 8098988783378246749) in
  let p = bp_put8(p, 2466321564793987444) in
  let p = bp_put8(p, 7575752808169892719) in
  let p = bp_put8(p, 2462380901141193316) in
  let p = bp_put8(p, 8080084600844347755) in
  let p = bp_put8(p, 8463496752511724578) in
  let p = bp_put8(p, 8459296603851334259) in
  let p = bp_put8(p, 8675461350247523429) in
  let p = bp_put8(p, 4189034184455708532) in
  let p = bp_put8(p, 8243124582112983330) in
  let p = bp_put8(p, 7741443917555000937) in
  let p = bp_put8(p, 8243116152216235042) in
  let p = bp_put8(p, 7942698737446382687) in
  let p = bp_put8(p, 8098989602832673909) in
  let p = bp_put8(p, 2481042900476259941) in
  let p = bp_put8(p, 2462445498538285882) in
  let p = bp_put8(p, 7953766442999178081) in
  let p = bp_put8(p, 2480198212592493923) in
  let p = bp_put8(p, 4189021006120815229) in
  let p = bp_put8(p, 7956008011240203042) in
  let p = bp_put8(p, 2462380961270735460) in
  let p = bp_put8(p, 4189037551708894323) in
  let p = bp_put8(p, 2478217249848389922) in
  let p = bp_put8(p, 8313491497595839020) in
  let p = bp_put8(p, 2484335777529488756) in
  let p = bp_put8(p, 8747795266263196204) in
  let p = bp_put8(p, 2462380941086177826) in
  let p = bp_put8(p, 8028897180627400559) in
  let p = bp_put8(p, 7812748569863154531) in
  let p = bp_put8(p, 7236833184642769452) in
  let p = bp_put8(p, 2475636339726311283) in
  let p = bp_put8(p, 7161674631850304097) in
  let p = bp_put8(p, 2478496495669899365) in
  let p = bp_put4(p, 58, 34, 111, 107) in
  let p = bp_put(p, 34) in
  let p = bp_put(p, 125) in
  let p = bp_put(p, 10) in
  pool_end(p);

/// gs_continuation_suite: fx diamond (st) -> int =.
fn fx_diamond(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put8(p, 6999220690275082875) in
  let p = bp_put8(p, 2478227094008638498) in
  let p = bp_put8(p, 8391088103673045562) in
  let p = bp_put8(p, 8152142195134395489) in
  let p = bp_put8(p, 2462380910859085173) in
  let p = bp_put8(p, 7310594948942292334) in
  let p = bp_put8(p, 2462380995630473840) in
  let p = bp_put8(p, 4189044084170712438) in
  let p = bp_put8(p, 8606134985879678754) in
  let p = bp_put8(p, 7738151096001127790) in
  let p = bp_put8(p, 2462462309347244578) in
  let p = bp_put8(p, 6877951481235924324) in
  let p = bp_put8(p, 2477580520219897455) in
  let p = bp_put8(p, 6999205549407674924) in
  let p = bp_put8(p, 7164771209922831203) in
  let p = bp_put8(p, 9016887529008931429) in
  let p = bp_put8(p, 2466321560594709258) in
  let p = bp_put8(p, 7236837560086700642) in
  let p = bp_put8(p, 8296241989991676450) in
  let p = bp_put8(p, 2466321625225912692) in
  let p = bp_put8(p, 3180214673801049457) in
  let p = bp_put8(p, 8391155484562124322) in
  let p = bp_put8(p, 3180237474788175973) in
  let p = bp_put8(p, 2484129272548390434) in
  let p = bp_put8(p, 8008011613761118778) in
  let p = bp_put8(p, 7165064689366691447) in
  let p = bp_put8(p, 3201052686769857131) in
  let p = bp_put8(p, 8314892193989223458) in
  let p = bp_put8(p, 7215429858244849503) in
  let p = bp_put8(p, 7305792289361386786) in
  let p = bp_put8(p, 4189022081136030832) in
  let p = bp_put8(p, 2484591151989616418) in
  let p = bp_put8(p, 3180213285532361833) in
  let p = bp_put8(p, 2466321560683244322) in
  let p = bp_put8(p, 8386112018983953008) in
  let p = bp_put8(p, 7310873961924031349) in
  let p = bp_put8(p, 7308816818219804021) in
  let p = bp_put8(p, 2481594945507390584) in
  let p = bp_put8(p, 7311068618034913850) in
  let p = bp_put8(p, 8008027007158217074) in
  let p = bp_put8(p, 7308910564467286635) in
  let p = bp_put8(p, 4189028678223290226) in
  let p = bp_put8(p, 7306002069694739822) in
  let p = bp_put8(p, 7957684015797790064) in
  let p = bp_put8(p, 3196749123971398178) in
  let p = bp_put8(p, 7022361299738911010) in
  let p = bp_put8(p, 7741443917553689454) in
  let p = bp_put8(p, 2478221291774704930) in
  let p = bp_put8(p, 7596202769441366586) in
  let p = bp_put8(p, 3180227579183522926) in
  let p = bp_put8(p, 2482456962322952994) in
  let p = bp_put8(p, 3180215811866632762) in
  let p = bp_put8(p, 8391155484562124322) in
  let p = bp_put8(p, 3180235275764920421) in
  let p = bp_put8(p, 2484129272548390434) in
  let p = bp_put8(p, 8008011613761118778) in
  let p = bp_put8(p, 7165064689366691447) in
  let p = bp_put8(p, 3201052686769857131) in
  let p = bp_put8(p, 8314892193989223458) in
  let p = bp_put8(p, 3196811615746813791) in
  let p = bp_put8(p, 7022361299738911010) in
  let p = bp_put8(p, 7741443917553689454) in
  let p = bp_put(p, 34) in
  let p = bp_put(p, 125) in
  let p = bp_put(p, 10) in
  pool_end(p);

/// gs_continuation_suite: fx gc (st) -> int =.
fn fx_gc(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put8(p, 7287451066426794619) in
  let p = bp_put8(p, 7236837560086700593) in
  let p = bp_put8(p, 8296241989991676450) in
  let p = bp_put8(p, 2466321625225912692) in
  let p = bp_put8(p, 3180215846126773089) in
  let p = bp_put8(p, 8391155484562124322) in
  let p = bp_put8(p, 3180158309950976101) in
  let p = bp_put8(p, 2484129272548390434) in
  let p = bp_put8(p, 8008011613761118778) in
  let p = bp_put8(p, 7165064689366691447) in
  let p = bp_put8(p, 7306915721156108907) in
  let p = bp_put8(p, 2463857270780490862) in
  let p = bp_put8(p, 7310021076952883756) in
  let p = bp_put8(p, 3473746607242043251) in
  let p = bp_put8(p, 7309453675966790960) in
  let p = bp_put8(p, 4189032028029805678) in
  let p = bp_put8(p, 7305792289361386843) in
  let p = bp_put8(p, 4189022081136030832) in
  let p = bp_put8(p, 2484591151989616418) in
  let p = bp_put8(p, 2464143143803708521) in
  let p = bp_put8(p, 4189021028785791532) in
  let p = bp_put8(p, 7022364309583982626) in
  let p = bp_put8(p, 7161042515577238900) in
  let p = bp_put8(p, 7935954019623004532) in
  let p = bp_put8(p, 8099007543767234661) in
  let p = bp_put8(p, 8512414771065272866) in
  let p = bp_put8(p, 2466321650743341669) in
  let p = bp_put8(p, 7959953058960665455) in
  let p = bp_put8(p, 2480185350008304229) in
  let p = bp_put8(p, 8389754650523499322) in
  let p = bp_put8(p, 2462380696038160930) in
  let p = bp_put8(p, 6877952597994535013) in
  let p = bp_put8(p, 3472328300689519713) in
  let p = bp_put8(p, 7954887897593818237) in
  let p = bp_put8(p, 6573604463810933604) in
  let p = bp_put8(p, 8098988783378246749) in
  let p = bp_put8(p, 2466321564793987444) in
  let p = bp_put8(p, 7575752808169892719) in
  let p = bp_put8(p, 3180158580132815460) in
  let p = bp_put8(p, 2466321560683244322) in
  let p = bp_put8(p, 8386112018983953008) in
  let p = bp_put8(p, 8386653730726114165) in
  let p = bp_put8(p, 7308816818219873897) in
  let p = bp_put8(p, 2481594945507390584) in
  let p = bp_put8(p, 7311068618030260794) in
  let p = bp_put8(p, 8008027007158217074) in
  let p = bp_put8(p, 7308910564467286635) in
  let p = bp_put8(p, 4189028678223290226) in
  let p = bp_put8(p, 2482730676393157243) in
  let p = bp_put8(p, 7287435672441397818) in
  let p = bp_put8(p, 7016453624014925944) in
  let p = bp_put8(p, 9020763037182337652) in
  let p = bp_put8(p, 7236833184642769452) in
  let p = bp_put8(p, 6727034387964059507) in
  let p = bp_put8(p, 8390317583334711852) in
  let p = bp_put8(p, 8008027006822477409) in
  let p = bp_put8(p, 7235352188199707243) in
  let p = bp_put8(p, 2462380691961297442) in
  let p = bp_put8(p, 8080084600844347755) in
  let p = bp_put8(p, 8463496752511724578) in
  let p = bp_put8(p, 8459296603851334259) in
  let p = bp_put8(p, 8675461350247523429) in
  let p = bp_put8(p, 4189034184455708532) in
  let p = bp_put8(p, 8243124582112965666) in
  let p = bp_put8(p, 7741443917555000937) in
  let p = bp_put8(p, 8243116152216235042) in
  let p = bp_put8(p, 7942698737446382687) in
  let p = bp_put8(p, 8098989602832673909) in
  let p = bp_put8(p, 2481042900476259941) in
  let p = bp_put8(p, 7161674631850318650) in
  let p = bp_put8(p, 2478496495669899365) in
  let p = bp_put8(p, 8866036403217048122) in
  let p = bp_put8(p, 3564073788190779682) in
  let p = bp_put8(p, 2478227094008638498) in
  let p = bp_put8(p, 8391088103673045562) in
  let p = bp_put8(p, 8152142195134395489) in
  let p = bp_put8(p, 2462380910859085173) in
  let p = bp_put8(p, 7310594948942292334) in
  let p = bp_put8(p, 2462380707867665008) in
  let p = bp_put8(p, 4189044084170712438) in
  let p = bp_put4(p, 34, 111, 107, 34) in
  let p = bp_put(p, 125) in
  let p = bp_put(p, 10) in
  pool_end(p);

/// gs_continuation_suite: fx bad (st) -> int =.
fn fx_bad(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put8(p, 8008027006806073979) in
  let p = bp_put8(p, 7956008011240190315) in
  let p = bp_put8(p, 2462380961270735460) in
  let p = bp_put8(p, 4189037551708894323) in
  let p = bp_put8(p, 2478217249848389922) in
  let p = bp_put8(p, 8313491497595839020) in
  let p = bp_put8(p, 2463788104229610868) in
  let p = bp_put8(p, 8747795266263196204) in
  let p = bp_put8(p, 755798157289470498) in
  let p = bp_put8(p, 8390335240197858171) in
  let p = bp_put8(p, 7596482330155510304) in
  let p = bp_put(p, 110) in
  let p = bp_put(p, 101) in
  let p = bp_put(p, 10) in
  pool_end(p);

/// gs_continuation_suite: fx topo (st) -> int =.
fn fx_topo(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put8(p, 8368314976995713659) in
  let p = bp_put8(p, 7956008011240202541) in
  let p = bp_put8(p, 2462380961270735460) in
  let p = bp_put8(p, 4189037551708894323) in
  let p = bp_put8(p, 2478217249848389922) in
  let p = bp_put8(p, 8313491497595839020) in
  let p = bp_put8(p, 8026578068962305396) in
  let p = bp_put8(p, 8243124582112977184) in
  let p = bp_put8(p, 7741443917555000937) in
  let p = bp_put8(p, 8243116152216235042) in
  let p = bp_put8(p, 7942698737446382687) in
  let p = bp_put8(p, 8098989602832673909) in
  let p = bp_put8(p, 2481042900476259941) in
  let p = bp_put8(p, 7161674631850318650) in
  let p = bp_put8(p, 2478496495669899365) in
  let p = bp_put8(p, 8866036403217048122) in
  let p = bp_put8(p, 3275280462085646626) in
  let p = bp_put8(p, 7719781237508697956) in
  let p = bp_put8(p, 2481521027761598057) in
  let p = bp_put8(p, 8319683848551211564) in
  let p = bp_put8(p, 2478508594637716002) in
  let p = bp_put8(p, 8313491497595839020) in
  let p = bp_put8(p, 8026578068962305396) in
  let p = bp_put8(p, 8243124582112978286) in
  let p = bp_put8(p, 7741443917555000937) in
  let p = bp_put8(p, 8243116152216235042) in
  let p = bp_put8(p, 7942698737446382687) in
  let p = bp_put8(p, 8098989602832673909) in
  let p = bp_put8(p, 2481042900476259941) in
  let p = bp_put8(p, 7161674631850318650) in
  let p = bp_put8(p, 2478496495669899365) in
  let p = bp_put8(p, 8866036403217048122) in
  let p = bp_put8(p, 3275280462085646626) in
  let p = bp_put8(p, 2478217206864768098) in
  let p = bp_put8(p, 4189021028785791532) in
  let p = bp_put8(p, 7022364309583982626) in
  let p = bp_put8(p, 8462582807887312244) in
  let p = bp_put8(p, 7935954019605116261) in
  let p = bp_put8(p, 8099007543767234661) in
  let p = bp_put8(p, 2477578407800617506) in
  let p = bp_put8(p, 8747795266263196204) in
  let p = bp_put8(p, 2462380941086177826) in
  let p = bp_put8(p, 8028897180627400559) in
  let p = bp_put8(p, 7812748569863154531) in
  let p = bp_put8(p, 7236833184642769452) in
  let p = bp_put8(p, 2475636339726311283) in
  let p = bp_put8(p, 6999205549407546740) in
  let p = bp_put8(p, 7164771209922831203) in
  let p = bp_put8(p, 9016887529008931429) in
  let p = bp_put8(p, 2466321560594709258) in
  let p = bp_put8(p, 2484127038948126068) in
  let p = bp_put8(p, 4189021028785791532) in
  let p = bp_put8(p, 7022364309583982626) in
  let p = bp_put8(p, 8462582807887312244) in
  let p = bp_put8(p, 7935954019605116261) in
  let p = bp_put8(p, 8099007543767234661) in
  let p = bp_put8(p, 2482082007427988002) in
  let p = bp_put8(p, 8747795266263196204) in
  let p = bp_put8(p, 2462380941086177826) in
  let p = bp_put8(p, 8028897180627400559) in
  let p = bp_put8(p, 7812748569863154531) in
  let p = bp_put8(p, 7236833184642769452) in
  let p = bp_put8(p, 2475636339726311283) in
  let p = bp_put8(p, 6711037919725104500) in
  let p = bp_put8(p, 8390317583334711852) in
  let p = bp_put8(p, 8008027006822477409) in
  let p = bp_put4(p, 107, 34, 125, 10) in
  pool_end(p);

/// gs_continuation_suite: def bin (st) -> int =.
fn def_bin(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put8(p, 8315667409749897076) in
  let p = bp_put8(p, 7435282934684279597) in
  let p = bp_put8(p, 7956018234390699891) in
  let p = bp_put8(p, 7290886271549071733) in
  let p = bp_put(p, 108) in
  let p = bp_put(p, 102) in
  pool_end(p);

/// gs_continuation_suite: def live (st) -> int =.
fn def_live(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put8(p, 4707755062339718979) in
  let p = bp_put8(p, 8030879307646585172) in
  let p = bp_put(p, 110) in
  let p = bp_put(p, 108) in
  pool_end(p);

/// gs_continuation_suite: pass banner (st) -> int =.
fn pass_banner(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put8(p, 5571587532327441223) in
  let p = bp_put8(p, 5063821985813973087) in
  let p = bp_put8(p, 6004214541665326687) in
  let p = bp_put8(p, 8315180270263563040) in
  let p = bp_put8(p, 7167869272829410676) in
  let p = bp_put8(p, 2320250130146747756) in
  let p = bp_put8(p, 4423782158840195428) in
  let p = bp_put8(p, 3400848165759380335) in
  let p = bp_put8(p, 8245922058415710256) in
  let p = bp_put8(p, 2319744625379927405) in
  let p = bp_put8(p, 2336083141207158628) in
  let p = bp_put8(p, 8675461613369716596) in
  let p = bp_put8(p, 8532469855527320948) in
  let p = bp_put4(p, 101, 61, 111, 107) in
  let p = bp_put(p, 10) in
  pool_end(p);

/// gs_continuation_suite: mk c seed (st) -> int =.
fn mk_c_seed(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put8(p, 8391178552680263470) in
  let p = bp_put8(p, 8299416575328412018) in
  let p = bp_put8(p, 6860733171171091813) in
  let p = bp_put4(p, 54, 52, 46, 101) in
  pool_end(bp_put(bp_put(p, 108), 102));

/// gs_continuation_suite: mk c det (st) -> int =.
fn mk_c_det(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put8(p, 8026308938844876077) in
  let p = bp_put4(p, 109, 112, 105, 108) in
  pool_end(bp_put(p, 101));

/// gs_continuation_suite: mk c src (st) -> int =.
fn mk_c_src(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put8(p, 8315667409749897076) in
  let p = bp_put8(p, 7435282934684279597) in
  let p = bp_put8(p, 7956018234390699891) in
  let p = bp_put8(p, 7435001459624927605) in
  pool_end(bp_put(p, 115));

/// gs_continuation_suite: mk c noiso (st) -> int =.
fn mk_c_noiso(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put8(p, 8030878204395662637) in
  pool_end(bp_put4(p, 108, 97, 116, 101));

/// gs_continuation_suite: mk c cli (st) -> int =.
fn mk_c_cli(st:int) -> int =
  let p = pool_begin(st) in
  pool_end(bp_put(bp_put4(p, 45, 45, 99, 108), 105));

/// gs_continuation_suite: mk c reg (st) -> int =.
fn mk_c_reg(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put8(p, 7957694959391485229) in
  pool_end(bp_put(p, 115));

/// gs_continuation_suite: mk c sca (st) -> int =.
fn mk_c_sca(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put8(p, 8241987958600838445) in
  pool_end(bp_put(p, 115));

/// gs_continuation_suite: mk c 0 (st) -> int = pool_end(bp_put(pool_begin(st), 48));.
fn mk_c_0(st:int) -> int = pool_end(bp_put(pool_begin(st), 48));

/// gs_continuation_suite: mk tmp bin (st, pid) -> int =.
fn mk_tmp_bin(st:int, pid:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put8(p, 6877954509372224559) in
  let p = bp_put4(p, 99, 115, 98, 95) in
  let p = gcnts_bp_put_uint(p, pid) in
  pool_end(bp_put4(p, 46, 101, 108, 102));

effect(openat, close, dup2, fork, execve, wait4, mmap)
/// gs_continuation_suite: build cont bin (st, out_bin, out_p) -> int =.
fn build_cont_bin(st:int, out_bin:int, out_p:int) -> int =
  let seed = mk_c_seed(st) in
  let f0 = mk_c_0(st) in
  let s = set_arg(set_arg(set_arg(set_arg(st, 0, seed), 1, mk_c_det(st)), 2, mk_c_src(st)), 3, out_bin) in
  let s = set_arg(set_arg(set_arg(set_arg(s, 4, mk_c_noiso(st)), 5, mk_c_cli(st)), 6, mk_c_reg(st)), 7, f0) in
  let s = set_arg(set_arg(set_arg(s, 8, mk_c_sca(st)), 9, f0), 10, 0) in
  run_child(s, seed, out_p);

effect(openat, read, write, close, dup2, fork, execve, wait4, unlink, getpid, mmap, exit_group)
/// gs_continuation_suite: main (argc_dummy) -> int =.
fn main(argc_dummy:int) -> int =
  let argc = cli_argc() in
  let st = sys_mmap_rw(262144) in
  st <= 0 ? sys_exit(202) :
  let s0 = sset(st, 10, 0) in
  let pid = sys_getpid() in

  let tmp_bin = mk_tmp_bin(s0, pid) in
  let bin_p = argc >= 2 ? cli_argv_ptr(1) : tmp_bin in
  let live_p = argc >= 3 ? cli_argv_ptr(2) : def_live(s0) in

  // Temp paths in st + 90000..102000
  let bo = sset(sset(s0, 2, s0 + 90000), 3, 0) in
  let bo = bp_put8(bo, 6877954509372224559) in
  let bo = bp_put4(bo, 99, 115, 111, 95) in
  let bo = gcnts_bp_put_uint(bo, pid) in
  let bo = bp_put(bp_put4(bo, 46, 116, 120, 116), 0) in
  let out_p = s0 + 90000 + (bo & 0) in

  let bf = sset(sset(s0, 2, s0 + 94000), 3, 0) in
  let bf = bp_put8(bf, 6877954509372224559) in
  let bf = bp_put4(bf, 99, 115, 102, 95) in
  let bf = gcnts_bp_put_uint(bf, pid) in
  let bf = bp_put4(bf, 46, 106, 115, 111) in
  let bf = bp_put(bp_put(bp_put(bf, 110), 108), 0) in
  let fx_p = s0 + 94000 + (bf & 0) in

  let bl = sset(sset(s0, 2, s0 + 98000), 3, 0) in
  let bl = bp_put_cstr(bl, fx_p) in
  let bl = bp_put(bp_put(bp_put4(bl, 46, 108, 111, 99), 107), 0) in
  let lk_p = s0 + 98000 + (bl & 0) in

  // Strings
  let _p = pool_begin(s0) in
  let _p = bp_put8(_p, 7310580710873705773) in
  let _p = bp_put(_p, 115) in
  let _p = bp_put(_p, 116) in
  let c_st = pool_end(_p) in
  let _p = pool_begin(s0) in
  let _p = bp_put4(_p, 99, 104, 101, 99) in
  let _p = bp_put(_p, 107) in
  let c_chk = pool_end(_p) in
  let _p = pool_begin(s0) in
  let _p = bp_put4(_p, 110, 101, 120, 116) in
  let c_nxt = pool_end(_p) in
  let _p = pool_begin(s0) in
  let _p = bp_put4(_p, 99, 108, 97, 105) in
  let _p = bp_put(_p, 109) in
  let c_clm = pool_end(_p) in
  let _p = pool_begin(s0) in
  let _p = bp_put8(_p, 8316850467077186407) in
  let c_gc = pool_end(_p) in
  let _p = pool_begin(s0) in
  let _p = bp_put4(_p, 100, 111, 110, 101) in
  let c_don = pool_end(_p) in
  let _p = pool_begin(s0) in
  let _p = bp_put8(_p, 6869201433986552647) in
  let _p = bp_put4(_p, 83, 84, 95, 79) in
  let _p = bp_put(_p, 75) in
  let m_stok = pool_end(_p) in
  let _p = pool_begin(s0) in
  let _p = bp_put8(_p, 6869201433986552647) in
  let _p = bp_put(_p, 79) in
  let _p = bp_put(_p, 75) in
  let m_ok = pool_end(_p) in
  let _p = pool_begin(s0) in
  let _p = bp_put8(_p, 6869201433986552647) in
  let _p = bp_put4(_p, 70, 65, 73, 76) in
  let m_fail = pool_end(_p) in
  let _p = pool_begin(s0) in
  let _p = bp_put(_p, 99) in
  let _p = bp_put(_p, 61) in
  let _p = bp_put(_p, 48) in
  let m_c0 = pool_end(_p) in
  let _p = pool_begin(s0) in
  let _p = bp_put(_p, 99) in
  let _p = bp_put(_p, 61) in
  let _p = bp_put(_p, 49) in
  let m_c1 = pool_end(_p) in
  let _p = pool_begin(s0) in
  let _p = bp_put8(_p, 6869201433986552647) in
  let _p = bp_put8(_p, 5495334115162083909) in
  let m_cycl = pool_end(_p) in
  let _p = pool_begin(s0) in
  let _p = bp_put8(_p, 6869201433986552647) in
  let _p = bp_put8(_p, 4920551264847286853) in
  let m_noid = pool_end(_p) in
  let _p = pool_begin(s0) in
  let _p = bp_put8(_p, 6869201433986552647) in
  let _p = bp_put8(_p, 5423265564662583877) in
  let m_lock = pool_end(_p) in
  let _p = pool_begin(s0) in
  let _p = bp_put8(_p, 6869201433986552647) in
  let _p = bp_put8(_p, 4994016190819095109) in
  let m_donee = pool_end(_p) in
  let _p = pool_begin(s0) in
  let _p = bp_put8(_p, 6869201433986552647) in
  let _p = bp_put8(_p, 4423414766834238279) in
  let _p = bp_put(_p, 50) in
  let m_gc2 = pool_end(_p) in
  let _p = pool_begin(s0) in
  let _p = bp_put8(_p, 6869201433986552647) in
  let _p = bp_put8(_p, 4423414766834238279) in
  let _p = bp_put(_p, 48) in
  let m_gc0 = pool_end(_p) in
  let _p = pool_begin(s0) in
  let _p = bp_put4(_p, 116, 45, 97, 32) in
  let _p = bp_put(_p, 124) in
  let m_ta = pool_end(_p) in
  let _p = pool_begin(s0) in
  let _p = bp_put8(_p, 2340011850872270196) in
  let _p = bp_put(_p, 124) in
  let m_tr = pool_end(_p) in
  let _p = pool_begin(s0) in
  let _p = bp_put8(_p, 7308044150549654900) in
  let _p = bp_put(_p, 100) in
  let _p = bp_put(_p, 32) in
  let _p = bp_put(_p, 124) in
  let m_tb = pool_end(_p) in
  let _p = pool_begin(s0) in
  let _p = bp_put8(_p, 6869201433986552647) in
  let _p = bp_put8(_p, 2327040903070240580) in
  let _p = bp_put8(_p, 3558796299847413108) in
  let _p = bp_put(_p, 50) in
  let _p = bp_put(_p, 51) in
  let _p = bp_put(_p, 52) in
  let m_dok = pool_end(_p) in
  let _p = pool_begin(s0) in
  let _p = bp_put8(_p, 7526464291515360290) in
  let _p = bp_put8(_p, 3558796299878408801) in
  let _p = bp_put4(_p, 50, 51, 52, 34) in
  let m_dsha = pool_end(_p) in
  let _p = pool_begin(s0) in
  let _p = bp_put8(_p, 6869201433986552647) in
  let _p = bp_put8(_p, 5426660861550873667) in
  let _p = bp_put8(_p, 3473173752771867680) in
  let _p = bp_put(_p, 48) in
  let m_clmok = pool_end(_p) in
  let _p = pool_begin(s0) in
  let _p = bp_put4(_p, 49, 48, 48, 48) in
  let s_1000 = pool_end(_p) in
  let _p = pool_begin(s0) in
  let _p = bp_put(_p, 51) in
  let _p = bp_put(_p, 48) in
  let _p = bp_put(_p, 48) in
  let s_300 = pool_end(_p) in
  let _p = pool_begin(s0) in
  let _p = bp_put(_p, 116) in
  let _p = bp_put(_p, 45) in
  let _p = bp_put(_p, 97) in
  let s_ta = pool_end(_p) in
  let _p = pool_begin(s0) in
  let _p = bp_put4(_p, 116, 45, 100, 111) in
  let _p = bp_put(_p, 110) in
  let _p = bp_put(_p, 101) in
  let s_tdone = pool_end(_p) in
  let _p = pool_begin(s0) in
  let _p = bp_put8(_p, 3271974485379346286) in
  let _p = bp_put(_p, 105) in
  let _p = bp_put(_p, 100) in
  let s_noid = pool_end(_p) in
  let _p = pool_begin(s0) in
  let _p = bp_put4(_p, 97, 103, 45, 49) in
  let s_ag1 = pool_end(_p) in
  let _p = pool_begin(s0) in
  let _p = bp_put4(_p, 97, 103, 45, 50) in
  let s_ag2 = pool_end(_p) in
  let _p = pool_begin(s0) in
  let _p = bp_put4(_p, 97, 98, 99, 49) in
  let _p = bp_put(_p, 50) in
  let _p = bp_put(_p, 51) in
  let _p = bp_put(_p, 52) in
  let s_sha = pool_end(_p) in

  // 0. compile gs_continuation.gs when no explicit binary arg given
  let brc = argc >= 2 ? 0 : build_cont_bin(s0, tmp_bin, out_p) in
  brc != 0 ? fail_code(s0, 10, fx_p, lk_p, out_p) :

  // 1. --selftest
  let r1 = run_child(set_arg(set_arg(set_arg(s0, 0, bin_p), 1, c_st), 2, 0), bin_p, out_p) in
  let n1 = read_out_file(s0, out_p) in
  (r1 != 0 || buf_contains(s0, s0 + 4096, n1, m_stok) == 0) ? fail_code(s0, 11, fx_p, lk_p, out_p) :

  // 2. read-only check on CONTINUATION.jsonl
  gcnts_run_check(s0, bin_p, out_p, c_chk, live_p, 0, m_ok) != 0 ? fail_code(s0, 12, fx_p, lk_p, out_p) :
  buf_contains(s0, s0 + 4096, read_out_file(s0, out_p), m_c0) == 0 ? fail_code(s0, 13, fx_p, lk_p, out_p) :

  // 3. 3 cycles (self-loop, 2-cycle, 3-cycle) all rc=8
  write_cstr_file(s0, fx_p, fx_cyc1(s0)) != 0 ? fail_code(s0, 20, fx_p, lk_p, out_p) :
  gcnts_run_check(s0, bin_p, out_p, c_chk, fx_p, 8, m_c1) != 0 ? fail_code(s0, 21, fx_p, lk_p, out_p) :
  gcnts_run_check(s0, bin_p, out_p, c_nxt, fx_p, 8, m_cycl) != 0 ? fail_code(s0, 22, fx_p, lk_p, out_p) :
  write_cstr_file(s0, fx_p, fx_cyc2(s0)) != 0 ? fail_code(s0, 23, fx_p, lk_p, out_p) :
  gcnts_run_check(s0, bin_p, out_p, c_chk, fx_p, 8, m_c1) != 0 ? fail_code(s0, 24, fx_p, lk_p, out_p) :
  write_cstr_file(s0, fx_p, fx_cyc3(s0)) != 0 ? fail_code(s0, 25, fx_p, lk_p, out_p) :
  gcnts_run_check(s0, bin_p, out_p, c_chk, fx_p, 8, m_c1) != 0 ? fail_code(s0, 26, fx_p, lk_p, out_p) :

  // 4. diamond DAG (no false positive)
  write_cstr_file(s0, fx_p, fx_diamond(s0)) != 0 ? fail_code(s0, 30, fx_p, lk_p, out_p) :
  gcnts_run_check(s0, bin_p, out_p, c_chk, fx_p, 0, m_c0) != 0 ? fail_code(s0, 31, fx_p, lk_p, out_p) :

  // 5. gc-locks (2 expired -> 0 idempotent)
  write_cstr_file(s0, fx_p, fx_gc(s0)) != 0 ? fail_code(s0, 40, fx_p, lk_p, out_p) :
  run_cmd3(s0, bin_p, out_p, c_gc, fx_p, s_1000, 0, m_gc2) != 0 ? fail_code(s0, 41, fx_p, lk_p, out_p) :
  run_cmd3(s0, bin_p, out_p, c_gc, fx_p, s_1000, 0, m_gc0) != 0 ? fail_code(s0, 42, fx_p, lk_p, out_p) :

  // 6. malformed JSONL (rc=1)
  write_cstr_file(s0, fx_p, fx_bad(s0)) != 0 ? fail_code(s0, 50, fx_p, lk_p, out_p) :
  gcnts_run_check(s0, bin_p, out_p, c_chk, fx_p, 1, m_fail) != 0 ? fail_code(s0, 51, fx_p, lk_p, out_p) :

  // 7. topo next + done (pos & neg)
  write_cstr_file(s0, fx_p, fx_topo(s0)) != 0 ? fail_code(s0, 60, fx_p, lk_p, out_p) :
  gcnts_run_check(s0, bin_p, out_p, c_nxt, fx_p, 0, m_ta) != 0 ? fail_code(s0, 61, fx_p, lk_p, out_p) :
  let nt1 = read_out_file(s0, out_p) in
  (buf_contains(s0, s0 + 4096, nt1, m_tr) == 0 || buf_contains(s0, s0 + 4096, nt1, m_tb) != 0) ? fail_code(s0, 62, fx_p, lk_p, out_p) :
  run_cmd5(s0, bin_p, out_p, c_don, fx_p, s_noid, s_ag1, s_sha, 3, m_noid) != 0 ? fail_code(s0, 63, fx_p, lk_p, out_p) :
  run_cmd5(s0, bin_p, out_p, c_don, fx_p, s_tdone, s_ag1, s_sha, 9, m_donee) != 0 ? fail_code(s0, 64, fx_p, lk_p, out_p) :
  run_cmd6(s0, bin_p, out_p, c_clm, fx_p, s_ta, s_ag1, s_300, s_1000, 0, m_clmok) != 0 ? fail_code(s0, 65, fx_p, lk_p, out_p) :
  run_cmd5(s0, bin_p, out_p, c_don, fx_p, s_ta, s_ag2, s_sha, 4, m_lock) != 0 ? fail_code(s0, 66, fx_p, lk_p, out_p) :
  run_cmd5(s0, bin_p, out_p, c_don, fx_p, s_ta, s_ag1, s_sha, 0, m_dok) != 0 ? fail_code(s0, 67, fx_p, lk_p, out_p) :
  let nf = read_out_file(s0, fx_p) in
  buf_contains(s0, s0 + 4096, nf, m_dsha) == 0 ? fail_code(s0, 68, fx_p, lk_p, out_p) :
  gcnts_run_check(s0, bin_p, out_p, c_nxt, fx_p, 0, m_tb) != 0 ? fail_code(s0, 69, fx_p, lk_p, out_p) :
  let nt2 = read_out_file(s0, out_p) in
  (buf_contains(s0, s0 + 4096, nt2, m_tr) == 0 || buf_contains(s0, s0 + 4096, nt2, m_ta) != 0) ? fail_code(s0, 70, fx_p, lk_p, out_p) :
  run_cmd5(s0, bin_p, out_p, c_don, fx_p, s_ta, s_ag1, s_sha, 9, m_donee) != 0 ? fail_code(s0, 71, fx_p, lk_p, out_p) :

  // Cleanup & PASS
  let u1 = sys_unlink(fx_p) in
  let u2 = sys_unlink(lk_p) in
  let u3 = sys_unlink(out_p) in
  let u4 = argc >= 2 ? 0 : sys_unlink(tmp_bin) in
  let msg = pass_banner(s0) in
  let w = write_cstr(msg, bslice_cstr_len(msg, 8192)) in
  sys_exit(0 + (u1 & 0) + (u2 & 0) + (u3 & 0) + (u4 & 0) + (w & 0));
