import "fleet_watchdog_helpers.gs"
// Pure-GS zero-libc replacement for /usr/local/libexec/codex-topics-opencode-server.sh
// Replaces bash + python3 secrets.token_urlsafe(48) wrapper for codex-topics-opencode.service.
import "std/slice.gs"

/// Store a single byte into destination buffer at offset.
effect(mmap) fn oc_sb(dst:int, off:int, v:int) -> int = buf_set_byte(dst, off, v);



// Base64url alphabet (RFC 4648 §5, matches Python secrets.token_urlsafe).
/// Map a 6-bit value to its URL-safe base64 character code.
fn oc_b64u_ch(x:int) -> int =
  x < 26 ? (65 + x) :
  x < 52 ? (97 + (x - 26)) :
  x < 62 ? (48 + (x - 52)) :
  x == 62 ? 45 : 95;

/// Iteration step encoding 3 input bytes into 4 base64url chars.
effect(mmap) fn oc_b64u_step(acc:int, i:int, cfg:int) -> int =
  let src = fw_get64(cfg, 0) in
  let dst = fw_get64(cfg, 8) in
  let si = i * 3 in
  let di = i * 4 in
  let a = buf_byte(src, si) & 255 in
  let b = buf_byte(src, si + 1) & 255 in
  let c = buf_byte(src, si + 2) & 255 in
  let w0 = oc_sb(dst, di, oc_b64u_ch((a >> 2) & 63)) in
  let w1 = oc_sb(dst, di + 1, oc_b64u_ch(((a & 3) << 4) | ((b >> 4) & 15))) in
  let w2 = oc_sb(dst, di + 2, oc_b64u_ch(((b & 15) << 2) | ((c >> 6) & 3))) in
  let w3 = oc_sb(dst, di + 3, oc_b64u_ch(c & 63)) in
  acc + ((w0 + w1 + w2 + w3) & 0);

/// Encode 48 raw random bytes into a 64-byte base64url token.
effect(mmap) fn oc_b64u_48(src:int, dst:int, cfg:int) -> int =
  let u0 = fw_put64(cfg, 0, src) in
  let u1 = fw_put64(cfg, 8, dst) in
  64 + (iterate(oc_b64u_step, 16, (u0 + u1) & 0, cfg) & 0);

/// Iteration step verifying one byte is a valid base64url char.
effect(mmap) fn oc_is_b64u_step(acc:int, i:int, ptr:int) -> int =
  let b = buf_byte(ptr, i) & 255 in
  let ok = ((b >= 65 && b <= 90) || (b >= 97 && b <= 122) || (b >= 48 && b <= 57) || b == 45 || b == 95) ? 1 : 0 in
  acc + ok;

/// Return 1 if 64-byte buffer contains only base64url characters.
effect(mmap) fn oc_check_b64u_64(ptr:int) -> int = iterate(oc_is_b64u_step, 64, 0, ptr) == 64 ? 1 : 0;

/// Return length of a NUL-terminated string up to 512 bytes.
effect(mmap) fn oc_cstr_len(p:int) -> int = bslice_cstr_len(p, 512);

// Check if env entry starts with "OPENCODE_USERNAME=", "OPENCODE_PASSWORD=",
// "OPENCODE_SERVER_USERNAME=", or "OPENCODE_SERVER_PASSWORD=".
/// Return 1 if env entry starts with the OpenCode password key prefix.
effect(mmap) fn oc_is_oc_key(p:int) -> int =
  buf_u64(p, 0) == 4991201437527920719 &&
  (buf_byte(p, 8) & 255) == 95 ? (
    ((buf_byte(p, 9) & 255) == 85 && (buf_byte(p, 10) & 255) == 83 && (buf_byte(p, 17) & 255) == 61) ||
    ((buf_byte(p, 9) & 255) == 80 && (buf_byte(p, 10) & 255) == 65 && (buf_byte(p, 17) & 255) == 61) ||
    ((buf_byte(p, 9) & 255) == 83 && (buf_byte(p, 15) & 255) == 95 && (buf_byte(p, 24) & 255) == 61) ? 1 : 0
  ) : 0;

/// Iteration step scanning envp entries for an existing password key.
effect(mmap) fn oc_env_scan_step(acc:int, i:int, cfg:int) -> int =
  let raw = fw_get64(cfg, 0) in
  let elen = fw_get64(cfg, 8) in
  let envp = fw_get64(cfg, 16) in
  let pos = acc & 4294967295 in
  let cnt = acc >> 32 in
  (pos >= elen || cnt >= 240) ? acc : (
    let entry = raw + pos in
    let nxt = oc_cstr_len(entry) in
    let is_dup = oc_is_oc_key(entry) in
    let w = is_dup == 0 ? fw_put64(envp, cnt * 8, entry) : 0 in
    let ncnt = is_dup == 0 ? (cnt + 1) : cnt in
    let npos = pos + nxt + 1 in
    ((ncnt << 32) | npos) + (w & 0)
  );

/// Return 1 if CLI arguments invoke wrapper self-test mode.
effect(mmap) fn oc_is_selftest(argc:int) -> int =
  argc < 2 ? 0 : (
    let p = cli_argv_ptr(1) in
    buf_u64(p, 0) == 7310580710873705773 &&
    (buf_byte(p, 8) & 255) == 115 && (buf_byte(p, 9) & 255) == 116 &&
    (buf_byte(p, 10) & 255) == 0 ? 1 : 0
  );

/// Write /dev/urandom path string into destination buffer.
effect(mmap) fn oc_w_urandom(dst:int) -> int =
  (buf_set_u64(dst, 0, 7021803615734293551) + oc_sb(dst, 8, 110) + oc_sb(dst, 9, 100) + oc_sb(dst, 10, 111) + oc_sb(dst, 11, 109) + oc_sb(dst, 12, 0)) & 0;

/// Write self-test temporary file path into destination buffer.
effect(mmap) fn oc_w_selftest_path(dst:int) -> int =
  (buf_set_u64(dst, 0, 6877954509372224559) + buf_set_u64(dst, 8, 8606483841661494127) + oc_sb(dst, 16, 0)) & 0;

/// Write runtime state directory path into destination buffer.
effect(mmap) fn oc_w_rundir(dst:int) -> int =
  (buf_set_u64(dst, 0, 7237112181575479855) + buf_set_u64(dst, 8, 7163380306302302309) + buf_set_u64(dst, 16, 8026380342861442419) + oc_sb(dst, 24, 100) + oc_sb(dst, 25, 101) + oc_sb(dst, 26, 0)) & 0;

/// Write generated password file path into destination buffer.
effect(mmap) fn oc_w_pwpath(dst:int) -> int =
  let u0 = oc_w_rundir(dst) in
  let w = buf_set_u64(dst, 26, 8245940780479377455) + oc_sb(dst, 34, 100) + oc_sb(dst, 35, 0) in
  (u0 + w) & 0;

/// Write environment file path into destination buffer.
effect(mmap) fn oc_w_epath(dst:int) -> int =
  (buf_set_u64(dst, 0, 7310238724270485551) + buf_set_u64(dst, 8, 8244250809394488940) + oc_sb(dst, 16, 111) + oc_sb(dst, 17, 110) + oc_sb(dst, 18, 0)) & 0;

/// Write target OpenCode executable path into destination buffer.
effect(mmap) fn oc_w_bin(dst:int) -> int =
  (buf_set_u64(dst, 0, 7955998172649846063) + buf_set_u64(dst, 8, 7237112452007096111) + oc_sb(dst, 16, 101) + oc_sb(dst, 17, 0)) & 0;

/// Write OPENCODE_SERVER_PASSWORD= prefix at buffer offset.
effect(mmap) fn oc_w_opencode_eq(dst:int, off:int) -> int =
  (buf_set_u64(dst, off, 4991201437527920719) + oc_sb(dst, off + 8, 95)) & 0;

/// Write first unprivileged runtime environment assignment string.
effect(mmap) fn oc_w_env_u0(dst:int) -> int =
  // OPENCODE_SERVER_USERNAME=opencode\0 (34 B)
  let p = oc_w_opencode_eq(dst, 0) in
  let w = buf_set_u64(dst, 9, 6151726073765840211) + buf_set_u64(dst, 17, 4415019952588866899) + buf_set_u64(dst, 25, 7306086968346374255) + oc_sb(dst, 33, 0) in
  (p + w) & 0;

/// Write second unprivileged runtime environment assignment string.
effect(mmap) fn oc_w_env_u1(dst:int) -> int =
  // OPENCODE_USERNAME=opencode\0 (27 B)
  let p = oc_w_opencode_eq(dst, 0) in
  let w = buf_set_u64(dst, 9, 4993719366467277653) + buf_set_u64(dst, 17, 7237112452007096125) + oc_sb(dst, 25, 101) + oc_sb(dst, 26, 0) in
  (p + w) & 0;

/// Build primary password environment entry using generated token.
effect(mmap) fn oc_w_env_p0(dst:int, raw:int, cfg:int) -> int =
  // OPENCODE_SERVER_PASSWORD=<64>\0
  let p = oc_w_opencode_eq(dst, 0) in
  let c0 = buf_set_u64(dst, 9, 5791438103576200531) + buf_set_u64(dst, 17, 4414744035450901313) in
  let b = oc_b64u_48(raw, dst + 25, cfg) in
  let z = oc_sb(dst, 89, 0) in
  (p + c0 + b + z) & 0;

/// Build secondary password environment entry using generated token.
effect(mmap) fn oc_w_env_p1(dst:int, raw:int, cfg:int) -> int =
  // OPENCODE_PASSWORD=<64>\0
  let p = oc_w_opencode_eq(dst, 0) in
  let c1 = buf_set_u64(dst, 9, 4923084579148087632) + oc_sb(dst, 17, 61) in
  let b = oc_b64u_48(raw, dst + 18, cfg) in
  let z = oc_sb(dst, 82, 0) in
  (p + c1 + b + z) & 0;

/// Populate execve argv array slots for the wrapped binary.
effect(mmap) fn oc_w_args(a1:int, a2:int, a3:int, a4:int, a5:int) -> int =
  let x1 = oc_sb(a1, 0, 115) + oc_sb(a1, 1, 101) + oc_sb(a1, 2, 114) + oc_sb(a1, 3, 118) + oc_sb(a1, 4, 101) + oc_sb(a1, 5, 0) in
  let x2 = buf_set_u64(a2, 0, 7020676908256341293) + oc_sb(a2, 8, 109) + oc_sb(a2, 9, 101) + oc_sb(a2, 10, 0) in
  let x3 = buf_set_u64(a3, 0, 3328210909095473713) + oc_sb(a3, 8, 49) + oc_sb(a3, 9, 0) in
  let x4 = oc_sb(a4, 0, 45) + oc_sb(a4, 1, 45) + oc_sb(a4, 2, 112) + oc_sb(a4, 3, 111) + oc_sb(a4, 4, 114) + oc_sb(a4, 5, 116) + oc_sb(a4, 6, 0) in
  let x5 = oc_sb(a5, 0, 52) + oc_sb(a5, 1, 48) + oc_sb(a5, 2, 57) + oc_sb(a5, 3, 54) + oc_sb(a5, 4, 0) in
  (x1 + x2 + x3 + x4 + x5) & 0;

/// Execute wrapper self-test verifying token generation and encoding.
effect(mmap, openat, read, write, close, mkdirat, unlinkat, execve, fs_ro, fs_rw, proc, exit_group) fn oc_run_selftest(mem:int, cfg:int) -> int =
  let raw = mem + 256 in
  let pw = mem + 512 in
  let path = mem + 1024 in
  let ur = mem + 1280 in
  let u0 = oc_w_urandom(ur) in
  let fd = sys_openat(0 - 100, ur + (u0 & 0), 131072, 0) in
  fd < 0 ? sys_exit(11) : (
    let nr = sys_read(fd, raw, 48) in
    let cl = sys_close(fd) in
    nr != 48 ? sys_exit(12 + (cl & 0)) : (
      let el = oc_b64u_48(raw, pw, cfg) in
      let ok = oc_check_b64u_64(pw) in
      (el != 64 || ok != 1) ? sys_exit(13) : (
        let un = oc_w_selftest_path(path) in
        let wfd = sys_openat(0 - 100, path + (un & 0), 131649, 384) in
        wfd < 0 ? sys_exit(14) : (
          let nw = sys_write(wfd, pw, 64) in
          let wcl = sys_close(wfd) in
          let ul = sys_unlinkat(0 - 100, path, 0) in
          nw != 64 ? sys_exit(15 + ((wcl + ul) & 0)) : (
            let ow = sys_write(1, "OPENCODE_WRAPPER_SELFTEST=PASS len=64\n", 38) in
            sys_exit(ow == 38 ? 0 : 16)
          )
        )
      )
    )
  );

/// Ensure password file exists, build envp, and exec the target binary.
effect(mmap, openat, read, write, close, mkdirat, unlinkat, execve, fs_ro, fs_rw, proc, exit_group) fn oc_run_exec(mem:int, cfg:int) -> int =
  let raw = mem + 256 in
  let pw = mem + 512 in
  let dir = mem + 1024 in
  let pwpath = mem + 1280 in
  let ur = mem + 1536 in
  let binp = mem + 1792 in
  let arg1 = mem + 2048 in
  let arg2 = mem + 2112 in
  let arg3 = mem + 2176 in
  let arg4 = mem + 2240 in
  let arg5 = mem + 2304 in
  let env_s0 = mem + 2432 in
  let env_s1 = mem + 2560 in
  let env_s2 = mem + 2688 in
  let env_s3 = mem + 2944 in
  let argv = mem + 3200 in
  let envp = mem + 3328 in
  let epath = mem + 5632 in
  let eraw = mem + 8192 in

  let d0 = oc_w_rundir(dir) in
  let mk = sys_mkdirat(0 - 100, dir + (d0 & 0), 448) in
  let u0 = oc_w_urandom(ur) in
  let rfd = sys_openat(0 - 100, ur + ((u0 + mk) & 0), 131072, 0) in
  rfd < 0 ? sys_exit(21) : (
    let nr = sys_read(rfd, raw, 48) in
    let rcl = sys_close(rfd) in
    nr != 48 ? sys_exit(22 + (rcl & 0)) : (
      let el = oc_b64u_48(raw, pw, cfg) in
      let p0 = oc_w_pwpath(pwpath) in
      let wfd = sys_openat(0 - 100, pwpath + ((p0 + el) & 0), 131649, 384) in
      wfd < 0 ? sys_exit(23) : (
        let nw = sys_write(wfd, pw, 64) in
        let wcl = sys_close(wfd) in
        nw != 64 ? sys_exit(24 + (wcl & 0)) : (
          let ep0 = oc_w_epath(epath) in
          let efd = sys_openat(0 - 100, epath + (ep0 & 0), 131072, 0) in
          let enr = efd >= 0 ? sys_read(efd, eraw, 32760) : 0 in
          let ecl = efd >= 0 ? sys_close(efd) : 0 in
          let eterm = enr > 0 ? oc_sb(eraw, enr, 0) : 0 in
          let c0 = fw_put64(cfg, 0, eraw) in
          let c1 = fw_put64(cfg, 8, enr > 0 ? enr : 0) in
          let c2 = fw_put64(cfg, 16, envp) in
          let scan = enr > 0 ? iterate(oc_env_scan_step, 240, (c0 + c1 + c2 + ecl + eterm) & 0, cfg) : 0 in
          let ecnt = scan >> 32 in

          let x0 = oc_w_env_u0(env_s0) in
          let x1 = oc_w_env_u1(env_s1) in
          let x2 = oc_w_env_p0(env_s2, raw, cfg) in
          let x3 = oc_w_env_p1(env_s3, raw, cfg) in
          let pe0 = fw_put64(envp, ecnt * 8, env_s0 + (x0 & 0)) in
          let pe1 = fw_put64(envp, (ecnt + 1) * 8, env_s1 + (x1 & 0)) in
          let pe2 = fw_put64(envp, (ecnt + 2) * 8, env_s2 + (x2 & 0)) in
          let pe3 = fw_put64(envp, (ecnt + 3) * 8, env_s3 + (x3 & 0)) in
          let pe4 = fw_put64(envp, (ecnt + 4) * 8, 0) in

          let b0 = oc_w_bin(binp) in
          let ax = oc_w_args(arg1, arg2, arg3, arg4, arg5) in
          let pa0 = fw_put64(argv, 0, binp + (b0 & 0)) in
          let pa1 = fw_put64(argv, 8, arg1 + (ax & 0)) in
          let pa2 = fw_put64(argv, 16, arg2) in
          let pa3 = fw_put64(argv, 24, arg3) in
          let pa4 = fw_put64(argv, 32, arg4) in
          let pa5 = fw_put64(argv, 40, arg5) in
          let pa6 = fw_put64(argv, 48, 0) in
          let ex = sys_execve(binp + ((pe0 + pe1 + pe2 + pe3 + pe4 + pa0 + pa1 + pa2 + pa3 + pa4 + pa5 + pa6) & 0), argv, envp) in
          sys_exit(ex != 0 ? 127 : 0)
        )
      )
    )
  );

/// Entry point dispatching self-test or wrapped OpenCode execution.
effect(mmap, openat, read, write, close, mkdirat, unlinkat, execve, fs_ro, fs_rw, proc, exit_group) fn main() -> int =
  let mem = sys_mmap_rw(65536) in
  let cfg = mem in
  let argc = cli_argc() in
  oc_is_selftest(argc) == 1 ? oc_run_selftest(mem, cfg) : oc_run_exec(mem, cfg);
