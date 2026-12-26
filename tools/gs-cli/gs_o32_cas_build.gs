// tools/gs-cli/gs_o32_cas_build.gs
// Phase 1 Revolution Core: Zero-Shell Pure-GS Content-Addressed Incremental Build Driver
// Zero libc, zero /bin/sh, DET=2/2, EF_PROC (fork+execve+wait4) + EF_TIME (CLOCK_MONOTONIC)
//
// CLI:
//   gs_o32_cas_build selftest
//   gs_o32_cas_build <src.gs> <cache_dir> <out.elf>
//
// Output:
//   GS_CAS_BUILD status=HIT|MISS elapsed_us=<N> bytes=<B> key=<32hex>

effect(mmap) fn ub(b:int, o:int) -> int = buf_byte(b, o) & 255;
effect(mmap) fn sb(b:int, o:int, v:int) -> int = buf_set_byte(b, o, v & 255) & 0;

effect(mmap) fn rd64(b:int, o:int) -> int =
  ub(b, o) | (ub(b, o + 1) << 8) | (ub(b, o + 2) << 16) | (ub(b, o + 3) << 24) |
  (ub(b, o + 4) << 32) | (ub(b, o + 5) << 40) | (ub(b, o + 6) << 48) | (ub(b, o + 7) << 56);

effect(mmap) fn wr64(b:int, o:int, v:int) -> int =
  (sb(b, o, v & 255) + sb(b, o + 1, (v >> 8) & 255) +
   sb(b, o + 2, (v >> 16) & 255) + sb(b, o + 3, (v >> 24) & 255) +
   sb(b, o + 4, (v >> 32) & 255) + sb(b, o + 5, (v >> 40) & 255) +
   sb(b, o + 6, (v >> 48) & 255) + sb(b, o + 7, (v >> 56) & 255)) & 0;

effect(mmap) fn cstr_len_step(acc:int, i:int, p:int) -> int =
  acc >= 0 ? acc : (ub(p, i) == 0 ? i : (0 - 1));

effect(mmap) fn cstr_len(p:int) -> int =
  let r = iterate(cstr_len_step, 512, 0 - 1, p) in
  r < 0 ? 512 : r;

effect(mmap) fn copy_step(acc:int, i:int, base:int) -> int =
  let src = rd64(base, 0) in
  let dst = rd64(base, 8) in
  acc + sb(dst, i, ub(src, i));

effect(mmap) fn copy_bytes(base:int, dst:int, src:int, n:int) -> int =
  let u0 = wr64(base, 0, src) in
  let u1 = wr64(base, 8, dst) in
  let u2 = iterate(copy_step, n, 0, base) in
  n + ((u0 + u1 + u2) & 0);

// Dual 64-bit content hash (128-bit CAS key)
effect(mmap) fn hash_a_step(h:int, i:int, src:int) -> int =
  let c = ub(src, i) in
  ((h ^ c) * 1099511628211) & 9223372036854775807;

effect(mmap) fn hash_b_step(h:int, i:int, src:int) -> int =
  let c = ub(src, i) in
  (((h * 6364136223846793005) + 1442695040888963407) ^ (c + i * 131)) & 9223372036854775807;

effect(mmap) fn hex_ch(n:int) -> int =
  let d = n & 15 in
  d < 10 ? (48 + d) : (87 + d);

effect(mmap) fn write_hex16_step(acc:int, i:int, base:int) -> int =
  let val = rd64(base, 16) in
  let dst = rd64(base, 24) in
  let shift = (15 - i) * 4 in
  acc + sb(dst, i, hex_ch((val >> shift) & 15));

effect(mmap) fn write_hex16(base:int, dst:int, val:int) -> int =
  let u0 = wr64(base, 16, val) in
  let u1 = wr64(base, 24, dst) in
  let u2 = iterate(write_hex16_step, 16, 0, base) in
  16 + ((u0 + u1 + u2) & 0);

effect(mmap) fn compute_cas_key(base:int, src:int, slen:int, key_dst:int) -> int =
  let ha = iterate(hash_a_step, slen, 2166136261 ^ slen, src) in
  let hb = iterate(hash_b_step, slen, 1315423911 ^ (slen * 2654435761), src) in
  let u0 = write_hex16(base, key_dst, ha) in
  let u1 = write_hex16(base, key_dst + 16, hb) in
  let u2 = sb(key_dst, 32, 0) in
  32 + ((u0 + u1 + u2) & 0);

// Fail-closed ELF64 header check (\x7fELF, class=2)
effect(mmap) fn is_valid_elf64(buf:int, sz:int) -> int =
  (sz >= 120 && ub(buf, 0) == 127 && ub(buf, 1) == 69 &&
   ub(buf, 2) == 76 && ub(buf, 3) == 70 && ub(buf, 4) == 2) ? 1 : 0;

// Read entire file into buf (up to cap bytes, returns bytes read or <0 on error)
effect(mmap, fs_ro, read)
fn read_loop_step(acc:int, i:int, base:int) -> int =
  acc < 0 ? acc :
  let done = rd64(base, 32) in
  done != 0 ? acc :
  let fd = rd64(base, 40) in
  let dst = rd64(base, 48) in
  let cap = rd64(base, 56) in
  let rem = cap - acc in
  rem <= 0 ? (let u = wr64(base, 32, 1) in acc + (u & 0)) :
  let chunk = rem > 65536 ? 65536 : rem in
  let r = sys_read(fd, dst + acc, chunk) in
  r < 0 ? (0 - 1) :
  r == 0 ? (let u = wr64(base, 32, 1) in acc + (u & 0)) :
  acc + r;

effect(mmap, fs_ro, read)
fn gocbw16_read_file_all(base:int, path:int, dst:int, cap:int) -> int =
  let fd = sys_openat(0 - 100, path, 0, 0) in
  fd < 0 ? (0 - 1) :
  let u0 = wr64(base, 32, 0) in
  let u1 = wr64(base, 40, fd) in
  let u2 = wr64(base, 48, dst) in
  let u3 = wr64(base, 56, cap) in
  let n = iterate(read_loop_step, 32, 0, base) in
  let uc = sys_close(fd) in
  n + ((u0 + u1 + u2 + u3 + uc) & 0);

effect(mmap, fs_rw, write)
fn write_file_all(path:int, buf:int, n:int, mode:int) -> int =
  let fd = sys_openat(0 - 100, path, 577, mode) in
  fd < 0 ? (0 - 1) :
  let w = sys_write(fd, buf, n) in
  let uc = sys_close(fd) in
  (w == n ? 0 : (0 - 2)) + (uc & 0);

// Monotonic clock in microseconds
effect(mmap, time)
fn now_us(ts:int) -> int =
  let r = sys_clock_gettime(1, ts) in
  let sec = rd64(ts, 0) in
  let nsec = rd64(ts, 8) in
  sec * 1000000 + (nsec / 1000) + (r & 0);

// Decimal formatter (up to 16 digits)
effect(mmap) fn fmt_dec_digits(v:int, tmp:int, idx:int) -> int =
  let d = v - (v / 10) * 10 in
  let u = sb(tmp, idx, 48 + d) in
  v / 10 + (u & 0);

effect(mmap) fn fmt_dec_step(st:int, i:int, base:int) -> int =
  let v = st >> 8 in
  let cnt = st & 255 in
  (v == 0 && cnt > 0) ? st :
  let nv = fmt_dec_digits(v, base + 2400, cnt) in
  (nv << 8) | (cnt + 1);

effect(mmap) fn fmt_dec_rev_step(acc:int, i:int, base:int) -> int =
  let dst = rd64(base, 112) in
  let cnt = rd64(base, 120) in
  acc + sb(dst, i, ub(base + 2400, cnt - 1 - i));

effect(mmap) fn fmt_dec(base:int, dst:int, val:int) -> int =
  let v = val < 0 ? 0 : val in
  let st = iterate(fmt_dec_step, 18, v << 8, base) in
  let cnt = st & 255 in
  let u0 = wr64(base, 112, dst) in
  let u1 = wr64(base, 120, cnt) in
  let u2 = iterate(fmt_dec_rev_step, cnt, 0, base) in
  cnt + ((u0 + u1 + u2) & 0);

// Static string writers for gs-seed argv (zero-shell direct execve)
effect(mmap) fn put_seed_path(p:int) -> int =
  let a = sb(p, 0, 46) + sb(p, 1, 47) + sb(p, 2, 98) + sb(p, 3, 111) +
          sb(p, 4, 111) + sb(p, 5, 116) + sb(p, 6, 115) + sb(p, 7, 116) +
          sb(p, 8, 114) + sb(p, 9, 97) + sb(p, 10, 112) + sb(p, 11, 47) +
          sb(p, 12, 103) + sb(p, 13, 115) + sb(p, 14, 45) + sb(p, 15, 115) in
  let b = sb(p, 16, 101) + sb(p, 17, 101) + sb(p, 18, 100) + sb(p, 19, 46) +
          sb(p, 20, 120) + sb(p, 21, 56) + sb(p, 22, 54) + sb(p, 23, 95) +
          sb(p, 24, 54) + sb(p, 25, 52) + sb(p, 26, 46) + sb(p, 27, 101) +
          sb(p, 28, 108) + sb(p, 29, 102) + sb(p, 30, 0) in
  (a + b) & 0;

effect(mmap) fn put_seed_flags(base:int) -> int =
  let f1 = base + 1280 in
  let u1 = sb(f1, 0, 45) + sb(f1, 1, 45) + sb(f1, 2, 100) + sb(f1, 3, 101) +
           sb(f1, 4, 116) + sb(f1, 5, 45) + sb(f1, 6, 99) + sb(f1, 7, 111) +
           sb(f1, 8, 109) + sb(f1, 9, 112) + sb(f1, 10, 105) + sb(f1, 11, 108) +
           sb(f1, 12, 101) + sb(f1, 13, 0) in
  let f2 = base + 1312 in
  let u2 = sb(f2, 0, 45) + sb(f2, 1, 45) + sb(f2, 2, 99) + sb(f2, 3, 108) +
           sb(f2, 4, 105) + sb(f2, 5, 0) in
  let f3 = base + 1344 in
  let u3 = sb(f3, 0, 45) + sb(f3, 1, 45) + sb(f3, 2, 114) + sb(f3, 3, 101) +
           sb(f3, 4, 103) + sb(f3, 5, 105) + sb(f3, 6, 111) + sb(f3, 7, 110) +
           sb(f3, 8, 115) + sb(f3, 9, 0) in
  let f4 = base + 1376 in
  let u4 = sb(f4, 0, 48) + sb(f4, 1, 0) in
  let f5 = base + 1408 in
  let u5 = sb(f5, 0, 45) + sb(f5, 1, 45) + sb(f5, 2, 115) + sb(f5, 3, 99) +
           sb(f5, 4, 97) + sb(f5, 5, 108) + sb(f5, 6, 97) + sb(f5, 7, 114) +
           sb(f5, 8, 115) + sb(f5, 9, 0) in
  (u1 + u2 + u3 + u4 + u5) & 0;

effect(mmap, proc, fork, execve, wait4, exit_group)
fn spawn_seed_compile(base:int, src_path:int, cache_path:int) -> int =
  let sp = base + 1024 in
  let u0 = put_seed_path(sp) in
  let u1 = put_seed_flags(base) in
  let av = base + 1536 in
  let ev = base + 1664 in
  let a0 = wr64(av, 0, sp) in
  let a1 = wr64(av, 8, base + 1280) in
  let a2 = wr64(av, 16, src_path) in
  let a3 = wr64(av, 24, cache_path) in
  let a4 = wr64(av, 32, base + 1312) in
  let a5 = wr64(av, 40, base + 1344) in
  let a6 = wr64(av, 48, base + 1376) in
  let a7 = wr64(av, 56, base + 1408) in
  let a8 = wr64(av, 64, base + 1376) in
  let a9 = wr64(av, 72, 0) in
  let e0 = wr64(ev, 0, 0) in
  let z = (u0 + u1 + a0 + a1 + a2 + a3 + a4 + a5 + a6 + a7 + a8 + a9 + e0) & 0 in
  let pid = sys_fork() + z in
  pid < 0 ? (0 - 10) :
  pid == 0 ? (
    let ex = sys_execve(sp, av, ev) in
    sys_exit(ex != 0 ? 127 : 0)
  ) : (
    let ws = base + 96 in
    let wp = sys_wait4(pid, ws, 0, 0) in
    let st = ub(ws, 0) | (ub(ws, 1) << 8) in
    (wp > 0 && st == 0) ? 0 : (0 - 11)
  );

effect(mmap, write)
fn print_result(base:int, hit:int, elapsed_us:int, nbytes:int, key_ptr:int) -> int =
  let m = base + 2048 in
  let p0 = sb(m, 0, 71) + sb(m, 1, 83) + sb(m, 2, 95) + sb(m, 3, 67) +
           sb(m, 4, 65) + sb(m, 5, 83) + sb(m, 6, 95) + sb(m, 7, 66) +
           sb(m, 8, 85) + sb(m, 9, 73) + sb(m, 10, 76) + sb(m, 11, 68) +
           sb(m, 12, 32) + sb(m, 13, 115) + sb(m, 14, 116) + sb(m, 15, 97) +
           sb(m, 16, 116) + sb(m, 17, 117) + sb(m, 18, 115) + sb(m, 19, 61) in
  let p1 = hit == 1 ?
    (let u = sb(m, 20, 72) + sb(m, 21, 73) + sb(m, 22, 84) in 23 + (u & 0)) :
    (let u = sb(m, 20, 77) + sb(m, 21, 73) + sb(m, 22, 83) + sb(m, 23, 83) in 24 + (u & 0)) in
  let p2 = sb(m, p1, 32) + sb(m, p1 + 1, 101) + sb(m, p1 + 2, 108) + sb(m, p1 + 3, 97) +
           sb(m, p1 + 4, 112) + sb(m, p1 + 5, 115) + sb(m, p1 + 6, 101) + sb(m, p1 + 7, 100) +
           sb(m, p1 + 8, 95) + sb(m, p1 + 9, 117) + sb(m, p1 + 10, 115) + sb(m, p1 + 11, 61) in
  let p3 = p1 + 12 + fmt_dec(base, m + p1 + 12, elapsed_us) in
  let p4 = sb(m, p3, 32) + sb(m, p3 + 1, 98) + sb(m, p3 + 2, 121) + sb(m, p3 + 3, 116) +
           sb(m, p3 + 4, 101) + sb(m, p3 + 5, 115) + sb(m, p3 + 6, 61) in
  let p5 = p3 + 7 + fmt_dec(base, m + p3 + 7, nbytes) in
  let p6 = sb(m, p5, 32) + sb(m, p5 + 1, 107) + sb(m, p5 + 2, 101) + sb(m, p5 + 3, 121) +
           sb(m, p5 + 4, 61) in
  let p7 = p5 + 5 + copy_bytes(base, m + p5 + 5, key_ptr, 32) in
  let p8 = sb(m, p7, 10) in
  let total = p7 + 1 in
  let w = sys_write(1, m + ((p0 + p2 + p4 + p6 + p8) & 0), total) in
  w == total ? 0 : 1;

effect(mmap, write)
fn run_selftest(base:int) -> int =
  let b1 = base + 4096 in
  let b2 = base + 4224 in
  let u0 = sb(b1, 0, 102) + sb(b1, 1, 110) + sb(b1, 2, 32) + sb(b1, 3, 109) in
  let u1 = sb(b2, 0, 102) + sb(b2, 1, 110) + sb(b2, 2, 32) + sb(b2, 3, 120) in
  let k1 = base + 4352 in
  let k2 = base + 4416 in
  let k3 = base + 4480 in
  let r1 = compute_cas_key(base, b1, 4, k1) in
  let r2 = compute_cas_key(base, b1, 4, k2) in
  let r3 = compute_cas_key(base, b2, 4, k3) in
  (rd64(k1, 0) != rd64(k2, 0) || rd64(k1, 8) != rd64(k2, 8)) ? 11 :
  (rd64(k1, 0) == rd64(k3, 0) && rd64(k1, 8) == rd64(k3, 8)) ? 12 :
  let ebuf = base + 4608 in
  let ue = sb(ebuf, 0, 127) + sb(ebuf, 1, 69) + sb(ebuf, 2, 76) + sb(ebuf, 3, 70) + sb(ebuf, 4, 2) in
  is_valid_elf64(ebuf, 120) != 1 ? 13 :
  let ut = sb(ebuf, 0, 0) in
  is_valid_elf64(ebuf, 120) != 0 ? 14 :
  let m = base + 2048 in
  let ms = sb(m, 0, 71) + sb(m, 1, 83) + sb(m, 2, 95) + sb(m, 3, 67) +
           sb(m, 4, 65) + sb(m, 5, 83) + sb(m, 6, 95) + sb(m, 7, 66) +
           sb(m, 8, 85) + sb(m, 9, 73) + sb(m, 10, 76) + sb(m, 11, 68) +
           sb(m, 12, 95) + sb(m, 13, 83) + sb(m, 14, 69) + sb(m, 15, 76) +
           sb(m, 16, 70) + sb(m, 17, 84) + sb(m, 18, 69) + sb(m, 19, 83) +
           sb(m, 20, 84) + sb(m, 21, 95) + sb(m, 22, 80) + sb(m, 23, 65) +
           sb(m, 24, 83) + sb(m, 25, 83) + sb(m, 26, 10) in
  let w = sys_write(1, m + ((u0 + u1 + r1 + r2 + r3 + ue + ut + ms) & 0), 27) in
  w == 27 ? 0 : 15;

// Check if arg is "--peer"
effect(mmap) fn is_peer_flag(p:int) -> int =
  (ub(p, 0) == 45 && ub(p, 1) == 45 && ub(p, 2) == 112 &&
   ub(p, 3) == 101 && ub(p, 4) == 101 && ub(p, 5) == 114 && ub(p, 6) == 0) ? 1 : 0;

// Static writers for /usr/local/libexec/gs/gsd_cas_bridge.elf and "--fetch"
effect(mmap) fn put_bridge_path(p:int) -> int =
  let a = sb(p, 0, 47) + sb(p, 1, 117) + sb(p, 2, 115) + sb(p, 3, 114) +
          sb(p, 4, 47) + sb(p, 5, 108) + sb(p, 6, 111) + sb(p, 7, 99) +
          sb(p, 8, 97) + sb(p, 9, 108) + sb(p, 10, 47) + sb(p, 11, 108) in
  let b = sb(p, 12, 105) + sb(p, 13, 98) + sb(p, 14, 101) + sb(p, 15, 120) +
          sb(p, 16, 101) + sb(p, 17, 99) + sb(p, 18, 47) + sb(p, 19, 103) +
          sb(p, 20, 115) + sb(p, 21, 47) + sb(p, 22, 103) + sb(p, 23, 115) in
  let c = sb(p, 24, 100) + sb(p, 25, 95) + sb(p, 26, 99) + sb(p, 27, 97) +
          sb(p, 28, 115) + sb(p, 29, 95) + sb(p, 30, 98) + sb(p, 31, 114) +
          sb(p, 32, 105) + sb(p, 33, 100) + sb(p, 34, 103) + sb(p, 35, 101) +
          sb(p, 36, 46) + sb(p, 37, 101) + sb(p, 38, 108) + sb(p, 39, 102) + sb(p, 40, 0) in
  (a + b + c) & 0;

effect(mmap) fn put_fetch_flag(p:int) -> int =
  (sb(p, 0, 45) + sb(p, 1, 45) + sb(p, 2, 102) + sb(p, 3, 101) +
   sb(p, 4, 116) + sb(p, 5, 99) + sb(p, 6, 104) + sb(p, 7, 0)) & 0;

// Static writers for embedded gsd.service defaults: port "39418" and "/var/lib/gsd/auth.key"
effect(mmap) fn put_default_port(p:int) -> int =
  (sb(p, 0, 51) + sb(p, 1, 57) + sb(p, 2, 52) + sb(p, 3, 49) +
   sb(p, 4, 56) + sb(p, 5, 0)) & 0;

effect(mmap) fn put_default_key_path(p:int) -> int =
  let a = sb(p, 0, 47) + sb(p, 1, 118) + sb(p, 2, 97) + sb(p, 3, 114) +
          sb(p, 4, 47) + sb(p, 5, 108) + sb(p, 6, 105) + sb(p, 7, 98) +
          sb(p, 8, 47) + sb(p, 9, 103) + sb(p, 10, 115) + sb(p, 11, 100) in
  let b = sb(p, 12, 47) + sb(p, 13, 97) + sb(p, 14, 117) + sb(p, 15, 116) +
          sb(p, 16, 104) + sb(p, 17, 46) + sb(p, 18, 107) + sb(p, 19, 101) +
          sb(p, 20, 121) + sb(p, 21, 0) in
  (a + b) & 0;

// Spawn zero-shell PQC-Only SHAKE256 CAS fetch from peer(s)
// Note: net_tcp/socket/connect must be in effect() so inherited seccomp-BPF allows AF_INET in child.
effect(mmap, net_tcp, socket, connect, proc, fork, execve, wait4, exit_group)
fn spawn_peer_fetch(base:int, ip_ptr:int, port_ptr:int, key_ptr:int, cpath:int, kfile_ptr:int) -> int =
  let bp = base + 3072 in
  let ff = base + 3136 in
  let u0 = put_bridge_path(bp) + put_fetch_flag(ff) + sb(key_ptr, 32, 0) in
  let av = base + 3200 in
  let ev = base + 3328 in
  let a0 = wr64(av, 0, bp) + wr64(av, 8, ff) + wr64(av, 16, ip_ptr) + wr64(av, 24, port_ptr) in
  let a1 = wr64(av, 32, key_ptr) + wr64(av, 40, cpath) + wr64(av, 48, kfile_ptr) + wr64(av, 56, 0) in
  let e0 = wr64(ev, 0, 0) in
  let pid = sys_fork() + ((u0 + a0 + a1 + e0) & 0) in
  pid < 0 ? (0 - 10) :
  pid == 0 ? (
    let ex = sys_execve(bp, av, ev) in
    sys_exit(ex != 0 ? 127 : 0)
  ) : (
    let ws = base + 96 in
    let wp = sys_wait4(pid, ws, 0, 0) in
    let sig = ub(ws, 0) & 127 in
    let code = ub(ws, 1) in
    wp <= 0 ? (0 - 11) : sig != 0 ? (128 + sig) : code
  );

effect(mmap, write)
fn print_remote_hit(base:int, elapsed_us:int, nbytes:int, key_ptr:int) -> int =
  let m = base + 2048 in
  let p0 = sb(m, 0, 71) + sb(m, 1, 83) + sb(m, 2, 95) + sb(m, 3, 67) +
           sb(m, 4, 65) + sb(m, 5, 83) + sb(m, 6, 95) + sb(m, 7, 66) +
           sb(m, 8, 85) + sb(m, 9, 73) + sb(m, 10, 76) + sb(m, 11, 68) +
           sb(m, 12, 32) + sb(m, 13, 115) + sb(m, 14, 116) + sb(m, 15, 97) +
           sb(m, 16, 116) + sb(m, 17, 117) + sb(m, 18, 115) + sb(m, 19, 61) in
  let p1 = sb(m, 20, 82) + sb(m, 21, 69) + sb(m, 22, 77) + sb(m, 23, 79) +
           sb(m, 24, 84) + sb(m, 25, 69) + sb(m, 26, 95) + sb(m, 27, 72) +
           sb(m, 28, 73) + sb(m, 29, 84) in
  let p2 = sb(m, 30, 32) + sb(m, 31, 101) + sb(m, 32, 108) + sb(m, 33, 97) +
           sb(m, 34, 112) + sb(m, 35, 115) + sb(m, 36, 101) + sb(m, 37, 100) +
           sb(m, 38, 95) + sb(m, 39, 117) + sb(m, 40, 115) + sb(m, 41, 61) in
  let p3 = 42 + fmt_dec(base, m + 42, elapsed_us) in
  let p4 = sb(m, p3, 32) + sb(m, p3 + 1, 98) + sb(m, p3 + 2, 121) + sb(m, p3 + 3, 116) +
           sb(m, p3 + 4, 101) + sb(m, p3 + 5, 115) + sb(m, p3 + 6, 61) in
  let p5 = p3 + 7 + fmt_dec(base, m + p3 + 7, nbytes) in
  let p6 = sb(m, p5, 32) + sb(m, p5 + 1, 107) + sb(m, p5 + 2, 101) + sb(m, p5 + 3, 121) +
           sb(m, p5 + 4, 61) in
  let p7 = p5 + 5 + copy_bytes(base, m + p5 + 5, key_ptr, 32) in
  let p8 = sb(m, p7, 32) + sb(m, p7 + 1, 112) + sb(m, p7 + 2, 113) + sb(m, p7 + 3, 99) +
           sb(m, p7 + 4, 61) + sb(m, p7 + 5, 83) + sb(m, p7 + 6, 72) + sb(m, p7 + 7, 65) +
           sb(m, p7 + 8, 75) + sb(m, p7 + 9, 69) + sb(m, p7 + 10, 50) + sb(m, p7 + 11, 53) +
           sb(m, p7 + 12, 54) + sb(m, p7 + 13, 10) in
  let total = p7 + 14 in
  let w = sys_write(1, m + ((p0 + p1 + p2 + p4 + p6 + p8) & 0), total) in
  w == total ? 0 : 1;

effect(mmap, net_tcp, socket, connect, fs_ro, fs_rw, read, write, mkdirat, proc, fork, execve, wait4, time, clock_gettime, exit_group)
fn main(unused:int) -> int =
  let argc = cli_argc() in
  let base = sys_mmap_rw(2097152) in
  base <= 0 ? sys_exit(1) :
  argc < 4 ? sys_exit(run_selftest(base)) :
  let t0 = now_us(base + 64) in
  let src_path = cli_argv_ptr(1) in
  let cdir_path = cli_argv_ptr(2) in
  let out_path = cli_argv_ptr(3) in
  let src_buf = base + 65536 in
  let slen = gocbw16_read_file_all(base, src_path, src_buf, 524288) in
  slen <= 0 ? sys_exit(2) :
  let key_ptr = base + 512 in
  let uk = compute_cas_key(base, src_buf, slen, key_ptr) in
  let cdir_len = cstr_len(cdir_path) in
  let cpath = base + 256 in
  let c0 = copy_bytes(base, cpath, cdir_path, cdir_len) in
  let c1 = sb(cpath, cdir_len, 47) in
  let c2 = copy_bytes(base, cpath + cdir_len + 1, key_ptr, 32) in
  let c3 = sb(cpath, cdir_len + 33, 46) + sb(cpath, cdir_len + 34, 101) +
           sb(cpath, cdir_len + 35, 108) + sb(cpath, cdir_len + 36, 102) +
           sb(cpath, cdir_len + 37, 0) in
  let elf_buf = base + 589824 in
  let hit_sz = gocbw16_read_file_all(base, cpath + ((uk + c0 + c1 + c2 + c3) & 0), elf_buf, 1048576) in
  is_valid_elf64(elf_buf, hit_sz) == 1 ? (
    let wr = write_file_all(out_path, elf_buf, hit_sz, 493) in
    wr != 0 ? sys_exit(3) :
    let t1 = now_us(base + 80) in
    sys_exit(print_result(base, 1, t1 - t0, hit_sz, key_ptr))
  ) : (
    let mk = sys_mkdir(cdir_path, 493) in
    let has_peer = (argc >= 6 && is_peer_flag(cli_argv_ptr(4)) == 1) ? 1 : 0 in
    let dport = base + 3360 in
    let dkfile = base + 3392 in
    let udp = put_default_port(dport) + put_default_key_path(dkfile) in
    let peer_port = argc >= 8 ? cli_argv_ptr(6) : (dport + (udp & 0)) in
    let peer_kfile = argc >= 8 ? cli_argv_ptr(7) : (argc == 7 ? cli_argv_ptr(6) : (dkfile + (udp & 0))) in
    let prc = has_peer == 1 ? spawn_peer_fetch(base + (mk & 0), cli_argv_ptr(5), peer_port, key_ptr, cpath, peer_kfile) : (0 - 1) in
    (prc == 24 || prc == 25) ? sys_exit(prc) :
    let rsz = prc == 0 ? gocbw16_read_file_all(base, cpath, elf_buf, 1048576) : 0 in
    is_valid_elf64(elf_buf, rsz) == 1 ? (
      let wr = write_file_all(out_path, elf_buf, rsz, 493) in
      wr != 0 ? sys_exit(3) :
      let t1 = now_us(base + 80) in
      sys_exit(print_remote_hit(base, t1 - t0, rsz, key_ptr))
    ) : (
      let rc = spawn_seed_compile(base + (mk & 0), src_path, cpath) in
      rc != 0 ? sys_exit(4) :
      let miss_sz = gocbw16_read_file_all(base, cpath, elf_buf, 1048576) in
      is_valid_elf64(elf_buf, miss_sz) != 1 ? sys_exit(5) :
      let wr = write_file_all(out_path, elf_buf, miss_sz, 493) in
      wr != 0 ? sys_exit(6) :
      let t1 = now_us(base + 80) in
      sys_exit(print_result(base, 0, t1 - t0, miss_sz, key_ptr))
    )
  );
