// Pure-GS zero-libc replacement for /usr/local/libexec/codex-topics-opencode-server.sh
// Replaces bash + python3 secrets.token_urlsafe(48) wrapper for codex-topics-opencode.service.
import "std/slice.gs"

effect(mmap) fn oc_sb(dst:int, off:int, v:int) -> int = buf_set_byte(dst, off, v);

effect(mmap) fn oc_put64(buf:int, off:int, v:int) -> int =
  let b0 = buf_set_byte(buf, off, v & 255) in
  let b1 = buf_set_byte(buf, off + 1, (v >> 8) & 255) in
  let b2 = buf_set_byte(buf, off + 2, (v >> 16) & 255) in
  let b3 = buf_set_byte(buf, off + 3, (v >> 24) & 255) in
  let b4 = buf_set_byte(buf, off + 4, (v >> 32) & 255) in
  let b5 = buf_set_byte(buf, off + 5, (v >> 40) & 255) in
  let b6 = buf_set_byte(buf, off + 6, (v >> 48) & 255) in
  let b7 = buf_set_byte(buf, off + 7, (v >> 56) & 255) in
  (b0 + b1 + b2 + b3 + b4 + b5 + b6 + b7) & 0;

effect(mmap) fn oc_get64(buf:int, off:int) -> int =
  (buf_byte(buf, off) & 255) |
  ((buf_byte(buf, off + 1) & 255) << 8) |
  ((buf_byte(buf, off + 2) & 255) << 16) |
  ((buf_byte(buf, off + 3) & 255) << 24) |
  ((buf_byte(buf, off + 4) & 255) << 32) |
  ((buf_byte(buf, off + 5) & 255) << 40) |
  ((buf_byte(buf, off + 6) & 255) << 48) |
  ((buf_byte(buf, off + 7) & 255) << 56);

// Base64url alphabet (RFC 4648 §5, matches Python secrets.token_urlsafe).
fn oc_b64u_ch(x:int) -> int =
  x < 26 ? (65 + x) :
  x < 52 ? (97 + (x - 26)) :
  x < 62 ? (48 + (x - 52)) :
  x == 62 ? 45 : 95;

effect(mmap) fn oc_b64u_step(acc:int, i:int, cfg:int) -> int =
  let src = oc_get64(cfg, 0) in
  let dst = oc_get64(cfg, 8) in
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

effect(mmap) fn oc_b64u_48(src:int, dst:int, cfg:int) -> int =
  let u0 = oc_put64(cfg, 0, src) in
  let u1 = oc_put64(cfg, 8, dst) in
  64 + (iterate(oc_b64u_step, 16, (u0 + u1) & 0, cfg) & 0);

effect(mmap) fn oc_is_b64u_step(acc:int, i:int, ptr:int) -> int =
  let b = buf_byte(ptr, i) & 255 in
  let ok = ((b >= 65 && b <= 90) || (b >= 97 && b <= 122) || (b >= 48 && b <= 57) || b == 45 || b == 95) ? 1 : 0 in
  acc + ok;

effect(mmap) fn oc_check_b64u_64(ptr:int) -> int = iterate(oc_is_b64u_step, 64, 0, ptr) == 64 ? 1 : 0;

effect(mmap) fn oc_cstr_len_step(acc:int, i:int, p:int) -> int =
  let done = acc >> 32 in
  done != 0 ? acc : (
    (buf_byte(p, i) & 255) == 0 ? ((1 << 32) | i) : (i + 1)
  );

effect(mmap) fn oc_cstr_len(p:int) -> int = iterate(oc_cstr_len_step, 512, 0, p) & 4294967295;

// Check if env entry starts with "OPENCODE_USERNAME=", "OPENCODE_PASSWORD=",
// "OPENCODE_SERVER_USERNAME=", or "OPENCODE_SERVER_PASSWORD=".
effect(mmap) fn oc_is_oc_key(p:int) -> int =
  (buf_byte(p, 0) & 255) == 79 && (buf_byte(p, 1) & 255) == 80 &&
  (buf_byte(p, 2) & 255) == 69 && (buf_byte(p, 3) & 255) == 78 &&
  (buf_byte(p, 4) & 255) == 67 && (buf_byte(p, 5) & 255) == 79 &&
  (buf_byte(p, 6) & 255) == 68 && (buf_byte(p, 7) & 255) == 69 &&
  (buf_byte(p, 8) & 255) == 95 ? (
    ((buf_byte(p, 9) & 255) == 85 && (buf_byte(p, 10) & 255) == 83 && (buf_byte(p, 17) & 255) == 61) ||
    ((buf_byte(p, 9) & 255) == 80 && (buf_byte(p, 10) & 255) == 65 && (buf_byte(p, 17) & 255) == 61) ||
    ((buf_byte(p, 9) & 255) == 83 && (buf_byte(p, 15) & 255) == 95 && (buf_byte(p, 24) & 255) == 61) ? 1 : 0
  ) : 0;

effect(mmap) fn oc_env_scan_step(acc:int, i:int, cfg:int) -> int =
  let raw = oc_get64(cfg, 0) in
  let elen = oc_get64(cfg, 8) in
  let envp = oc_get64(cfg, 16) in
  let pos = acc & 4294967295 in
  let cnt = acc >> 32 in
  (pos >= elen || cnt >= 240) ? acc : (
    let entry = raw + pos in
    let nxt = oc_cstr_len(entry) in
    let is_dup = oc_is_oc_key(entry) in
    let w = is_dup == 0 ? oc_put64(envp, cnt * 8, entry) : 0 in
    let ncnt = is_dup == 0 ? (cnt + 1) : cnt in
    let npos = pos + nxt + 1 in
    ((ncnt << 32) | npos) + (w & 0)
  );

effect(mmap) fn oc_is_selftest(argc:int) -> int =
  argc < 2 ? 0 : (
    let p = cli_argv_ptr(1) in
    (buf_byte(p, 0) & 255) == 45 && (buf_byte(p, 1) & 255) == 45 &&
    (buf_byte(p, 2) & 255) == 115 && (buf_byte(p, 3) & 255) == 101 &&
    (buf_byte(p, 4) & 255) == 108 && (buf_byte(p, 5) & 255) == 102 &&
    (buf_byte(p, 6) & 255) == 116 && (buf_byte(p, 7) & 255) == 101 &&
    (buf_byte(p, 8) & 255) == 115 && (buf_byte(p, 9) & 255) == 116 &&
    (buf_byte(p, 10) & 255) == 0 ? 1 : 0
  );

effect(mmap) fn oc_w_urandom(dst:int) -> int =
  let c0 = oc_sb(dst, 0, 47) + oc_sb(dst, 1, 100) + oc_sb(dst, 2, 101) + oc_sb(dst, 3, 118) in
  let c1 = oc_sb(dst, 4, 47) + oc_sb(dst, 5, 117) + oc_sb(dst, 6, 114) + oc_sb(dst, 7, 97) in
  let c2 = oc_sb(dst, 8, 110) + oc_sb(dst, 9, 100) + oc_sb(dst, 10, 111) + oc_sb(dst, 11, 109) + oc_sb(dst, 12, 0) in
  (c0 + c1 + c2) & 0;

effect(mmap) fn oc_w_selftest_path(dst:int) -> int =
  let c0 = oc_sb(dst, 0, 47) + oc_sb(dst, 1, 116) + oc_sb(dst, 2, 109) + oc_sb(dst, 3, 112) in
  let c1 = oc_sb(dst, 4, 47) + oc_sb(dst, 5, 103) + oc_sb(dst, 6, 115) + oc_sb(dst, 7, 95) in
  let c2 = oc_sb(dst, 8, 111) + oc_sb(dst, 9, 99) + oc_sb(dst, 10, 95) + oc_sb(dst, 11, 115) in
  let c3 = oc_sb(dst, 12, 116) + oc_sb(dst, 13, 95) + oc_sb(dst, 14, 112) + oc_sb(dst, 15, 119) + oc_sb(dst, 16, 0) in
  (c0 + c1 + c2 + c3) & 0;

effect(mmap) fn oc_w_rundir(dst:int) -> int =
  let c0 = oc_sb(dst, 0, 47) + oc_sb(dst, 1, 114) + oc_sb(dst, 2, 117) + oc_sb(dst, 3, 110) in
  let c1 = oc_sb(dst, 4, 47) + oc_sb(dst, 5, 99) + oc_sb(dst, 6, 111) + oc_sb(dst, 7, 100) in
  let c2 = oc_sb(dst, 8, 101) + oc_sb(dst, 9, 120) + oc_sb(dst, 10, 45) + oc_sb(dst, 11, 116) in
  let c3 = oc_sb(dst, 12, 111) + oc_sb(dst, 13, 112) + oc_sb(dst, 14, 105) + oc_sb(dst, 15, 99) in
  let c4 = oc_sb(dst, 16, 115) + oc_sb(dst, 17, 45) + oc_sb(dst, 18, 111) + oc_sb(dst, 19, 112) in
  let c5 = oc_sb(dst, 20, 101) + oc_sb(dst, 21, 110) + oc_sb(dst, 22, 99) + oc_sb(dst, 23, 111) in
  let c6 = oc_sb(dst, 24, 100) + oc_sb(dst, 25, 101) + oc_sb(dst, 26, 0) in
  (c0 + c1 + c2 + c3 + c4 + c5 + c6) & 0;

effect(mmap) fn oc_w_pwpath(dst:int) -> int =
  let u0 = oc_w_rundir(dst) in
  let c0 = oc_sb(dst, 26, 47) + oc_sb(dst, 27, 112) + oc_sb(dst, 28, 97) + oc_sb(dst, 29, 115) in
  let c1 = oc_sb(dst, 30, 115) + oc_sb(dst, 31, 119) + oc_sb(dst, 32, 111) + oc_sb(dst, 33, 114) in
  let c2 = oc_sb(dst, 34, 100) + oc_sb(dst, 35, 0) in
  (u0 + c0 + c1 + c2) & 0;

effect(mmap) fn oc_w_epath(dst:int) -> int =
  let c0 = oc_sb(dst, 0, 47) + oc_sb(dst, 1, 112) + oc_sb(dst, 2, 114) + oc_sb(dst, 3, 111) in
  let c1 = oc_sb(dst, 4, 99) + oc_sb(dst, 5, 47) + oc_sb(dst, 6, 115) + oc_sb(dst, 7, 101) in
  let c2 = oc_sb(dst, 8, 108) + oc_sb(dst, 9, 102) + oc_sb(dst, 10, 47) + oc_sb(dst, 11, 101) in
  let c3 = oc_sb(dst, 12, 110) + oc_sb(dst, 13, 118) + oc_sb(dst, 14, 105) + oc_sb(dst, 15, 114) in
  let c4 = oc_sb(dst, 16, 111) + oc_sb(dst, 17, 110) + oc_sb(dst, 18, 0) in
  (c0 + c1 + c2 + c3 + c4) & 0;

effect(mmap) fn oc_w_bin(dst:int) -> int =
  let c0 = oc_sb(dst, 0, 47) + oc_sb(dst, 1, 117) + oc_sb(dst, 2, 115) + oc_sb(dst, 3, 114) in
  let c1 = oc_sb(dst, 4, 47) + oc_sb(dst, 5, 98) + oc_sb(dst, 6, 105) + oc_sb(dst, 7, 110) in
  let c2 = oc_sb(dst, 8, 47) + oc_sb(dst, 9, 111) + oc_sb(dst, 10, 112) + oc_sb(dst, 11, 101) in
  let c3 = oc_sb(dst, 12, 110) + oc_sb(dst, 13, 99) + oc_sb(dst, 14, 111) + oc_sb(dst, 15, 100) + oc_sb(dst, 16, 101) + oc_sb(dst, 17, 0) in
  (c0 + c1 + c2 + c3) & 0;

effect(mmap) fn oc_w_opencode_eq(dst:int, off:int) -> int =
  let c0 = oc_sb(dst, off, 79) + oc_sb(dst, off + 1, 80) + oc_sb(dst, off + 2, 69) + oc_sb(dst, off + 3, 78) in
  let c1 = oc_sb(dst, off + 4, 67) + oc_sb(dst, off + 5, 79) + oc_sb(dst, off + 6, 68) + oc_sb(dst, off + 7, 69) + oc_sb(dst, off + 8, 95) in
  (c0 + c1) & 0;

effect(mmap) fn oc_w_env_u0(dst:int) -> int =
  // OPENCODE_SERVER_USERNAME=opencode\0 (34 B)
  let p = oc_w_opencode_eq(dst, 0) in
  let c0 = oc_sb(dst, 9, 83) + oc_sb(dst, 10, 69) + oc_sb(dst, 11, 82) + oc_sb(dst, 12, 86) + oc_sb(dst, 13, 69) + oc_sb(dst, 14, 82) + oc_sb(dst, 15, 95) in
  let c1 = oc_sb(dst, 16, 85) + oc_sb(dst, 17, 83) + oc_sb(dst, 18, 69) + oc_sb(dst, 19, 82) + oc_sb(dst, 20, 78) + oc_sb(dst, 21, 65) + oc_sb(dst, 22, 77) + oc_sb(dst, 23, 69) + oc_sb(dst, 24, 61) in
  let c2 = oc_sb(dst, 25, 111) + oc_sb(dst, 26, 112) + oc_sb(dst, 27, 101) + oc_sb(dst, 28, 110) + oc_sb(dst, 29, 99) + oc_sb(dst, 30, 111) + oc_sb(dst, 31, 100) + oc_sb(dst, 32, 101) + oc_sb(dst, 33, 0) in
  (p + c0 + c1 + c2) & 0;

effect(mmap) fn oc_w_env_u1(dst:int) -> int =
  // OPENCODE_USERNAME=opencode\0 (27 B)
  let p = oc_w_opencode_eq(dst, 0) in
  let c1 = oc_sb(dst, 9, 85) + oc_sb(dst, 10, 83) + oc_sb(dst, 11, 69) + oc_sb(dst, 12, 82) + oc_sb(dst, 13, 78) + oc_sb(dst, 14, 65) + oc_sb(dst, 15, 77) + oc_sb(dst, 16, 69) + oc_sb(dst, 17, 61) in
  let c2 = oc_sb(dst, 18, 111) + oc_sb(dst, 19, 112) + oc_sb(dst, 20, 101) + oc_sb(dst, 21, 110) + oc_sb(dst, 22, 99) + oc_sb(dst, 23, 111) + oc_sb(dst, 24, 100) + oc_sb(dst, 25, 101) + oc_sb(dst, 26, 0) in
  (p + c1 + c2) & 0;

effect(mmap) fn oc_w_env_p0(dst:int, raw:int, cfg:int) -> int =
  // OPENCODE_SERVER_PASSWORD=<64>\0
  let p = oc_w_opencode_eq(dst, 0) in
  let c0 = oc_sb(dst, 9, 83) + oc_sb(dst, 10, 69) + oc_sb(dst, 11, 82) + oc_sb(dst, 12, 86) + oc_sb(dst, 13, 69) + oc_sb(dst, 14, 82) + oc_sb(dst, 15, 95) in
  let c1 = oc_sb(dst, 16, 80) + oc_sb(dst, 17, 65) + oc_sb(dst, 18, 83) + oc_sb(dst, 19, 83) + oc_sb(dst, 20, 87) + oc_sb(dst, 21, 79) + oc_sb(dst, 22, 82) + oc_sb(dst, 23, 68) + oc_sb(dst, 24, 61) in
  let b = oc_b64u_48(raw, dst + 25, cfg) in
  let z = oc_sb(dst, 89, 0) in
  (p + c0 + c1 + b + z) & 0;

effect(mmap) fn oc_w_env_p1(dst:int, raw:int, cfg:int) -> int =
  // OPENCODE_PASSWORD=<64>\0
  let p = oc_w_opencode_eq(dst, 0) in
  let c1 = oc_sb(dst, 9, 80) + oc_sb(dst, 10, 65) + oc_sb(dst, 11, 83) + oc_sb(dst, 12, 83) + oc_sb(dst, 13, 87) + oc_sb(dst, 14, 79) + oc_sb(dst, 15, 82) + oc_sb(dst, 16, 68) + oc_sb(dst, 17, 61) in
  let b = oc_b64u_48(raw, dst + 18, cfg) in
  let z = oc_sb(dst, 82, 0) in
  (p + c1 + b + z) & 0;

effect(mmap) fn oc_w_args(a1:int, a2:int, a3:int, a4:int, a5:int) -> int =
  let x1 = oc_sb(a1, 0, 115) + oc_sb(a1, 1, 101) + oc_sb(a1, 2, 114) + oc_sb(a1, 3, 118) + oc_sb(a1, 4, 101) + oc_sb(a1, 5, 0) in
  let x2 = oc_sb(a2, 0, 45) + oc_sb(a2, 1, 45) + oc_sb(a2, 2, 104) + oc_sb(a2, 3, 111) + oc_sb(a2, 4, 115) + oc_sb(a2, 5, 116) + oc_sb(a2, 6, 110) + oc_sb(a2, 7, 97) + oc_sb(a2, 8, 109) + oc_sb(a2, 9, 101) + oc_sb(a2, 10, 0) in
  let x3 = oc_sb(a3, 0, 49) + oc_sb(a3, 1, 50) + oc_sb(a3, 2, 55) + oc_sb(a3, 3, 46) + oc_sb(a3, 4, 48) + oc_sb(a3, 5, 46) + oc_sb(a3, 6, 48) + oc_sb(a3, 7, 46) + oc_sb(a3, 8, 49) + oc_sb(a3, 9, 0) in
  let x4 = oc_sb(a4, 0, 45) + oc_sb(a4, 1, 45) + oc_sb(a4, 2, 112) + oc_sb(a4, 3, 111) + oc_sb(a4, 4, 114) + oc_sb(a4, 5, 116) + oc_sb(a4, 6, 0) in
  let x5 = oc_sb(a5, 0, 52) + oc_sb(a5, 1, 48) + oc_sb(a5, 2, 57) + oc_sb(a5, 3, 54) + oc_sb(a5, 4, 0) in
  (x1 + x2 + x3 + x4 + x5) & 0;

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
          let c0 = oc_put64(cfg, 0, eraw) in
          let c1 = oc_put64(cfg, 8, enr > 0 ? enr : 0) in
          let c2 = oc_put64(cfg, 16, envp) in
          let scan = enr > 0 ? iterate(oc_env_scan_step, 240, (c0 + c1 + c2 + ecl + eterm) & 0, cfg) : 0 in
          let ecnt = scan >> 32 in

          let x0 = oc_w_env_u0(env_s0) in
          let x1 = oc_w_env_u1(env_s1) in
          let x2 = oc_w_env_p0(env_s2, raw, cfg) in
          let x3 = oc_w_env_p1(env_s3, raw, cfg) in
          let pe0 = oc_put64(envp, ecnt * 8, env_s0 + (x0 & 0)) in
          let pe1 = oc_put64(envp, (ecnt + 1) * 8, env_s1 + (x1 & 0)) in
          let pe2 = oc_put64(envp, (ecnt + 2) * 8, env_s2 + (x2 & 0)) in
          let pe3 = oc_put64(envp, (ecnt + 3) * 8, env_s3 + (x3 & 0)) in
          let pe4 = oc_put64(envp, (ecnt + 4) * 8, 0) in

          let b0 = oc_w_bin(binp) in
          let ax = oc_w_args(arg1, arg2, arg3, arg4, arg5) in
          let pa0 = oc_put64(argv, 0, binp + (b0 & 0)) in
          let pa1 = oc_put64(argv, 8, arg1 + (ax & 0)) in
          let pa2 = oc_put64(argv, 16, arg2) in
          let pa3 = oc_put64(argv, 24, arg3) in
          let pa4 = oc_put64(argv, 32, arg4) in
          let pa5 = oc_put64(argv, 40, arg5) in
          let pa6 = oc_put64(argv, 48, 0) in
          let ex = sys_execve(binp + ((pe0 + pe1 + pe2 + pe3 + pe4 + pa0 + pa1 + pa2 + pa3 + pa4 + pa5 + pa6) & 0), argv, envp) in
          sys_exit(ex != 0 ? 127 : 0)
        )
      )
    )
  );

effect(mmap, openat, read, write, close, mkdirat, unlinkat, execve, fs_ro, fs_rw, proc, exit_group) fn main() -> int =
  let mem = sys_mmap_rw(65536) in
  let cfg = mem in
  let argc = cli_argc() in
  oc_is_selftest(argc) == 1 ? oc_run_selftest(mem, cfg) : oc_run_exec(mem, cfg);
