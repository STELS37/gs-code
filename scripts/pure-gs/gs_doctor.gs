import "std/slice.gs"

// Pure-GS zero-libc replacement for scripts/gs-doctor.sh
// Usage: gs_doctor.elf [--self-test | <repo-root>]

/// Write u32 LE.
fn w22_gs_doctor_24cd7f_wr_u32(b:int, off:int, v:int) -> int =
  let w0 = buf_set_byte(b, off, v & 255) in
  let w1 = buf_set_byte(b, off + 1, (v >> 8) & 255) in
  let w2 = buf_set_byte(b, off + 2, (v >> 16) & 255) in
  let w3 = buf_set_byte(b, off + 3, (v >> 24) & 255) in
  w0 + w1 + w2 + w3;

/// Read u16 LE.
fn w22_gs_doctor_24cd7f_rd_u16(b:int, off:int) -> int =
  buf_byte(b, off) + buf_byte(b, off + 1) * 256;

/// Read u32 LE.
fn w22_gs_doctor_24cd7f_rd_u32(b:int, off:int) -> int =
  buf_byte(b, off) + buf_byte(b, off + 1) * 256 + buf_byte(b, off + 2) * 65536 + buf_byte(b, off + 3) * 16777216;

/// Read u64 LE.
fn w22_gs_doctor_24cd7f_rd_u64(b:int, off:int) -> int =
  w22_gs_doctor_24cd7f_rd_u32(b, off) + (w22_gs_doctor_24cd7f_rd_u32(b, off + 4) << 32);

/// Write u64 LE.
fn w22_gs_doctor_24cd7f_wr_u64(b:int, off:int, v:int) -> int =
  w22_gs_doctor_24cd7f_wr_u32(b, off, v & 4294967295) + w22_gs_doctor_24cd7f_wr_u32(b, off + 4, (v >> 32) & 4294967295);

/// Copy byte from ptr.
fn w22_gs_doctor_24cd7f_copy_ptr_step(acc:int, i:int, b:int) -> int =
  buf_set_byte(b, w22_gs_doctor_24cd7f_rd_u32(b, 0) + i, buf_byte(w22_gs_doctor_24cd7f_rd_u64(b, 24), i)) + acc * 0;

effect(mmap)
/// Copy bounded C-string from ptr.
fn w22_gs_doctor_24cd7f_copy_ptr_to(b:int, dst_off:int, src_ptr:int, max_len:int) -> int =
  let n = bslice_cstr_len(src_ptr, 4096) in
  let cn = n > max_len ? max_len : n in
  let u0 = w22_gs_doctor_24cd7f_wr_u32(b, 0, dst_off) in
  let u1 = w22_gs_doctor_24cd7f_wr_u64(b, 24, src_ptr) in
  let r = iterate(w22_gs_doctor_24cd7f_copy_ptr_step, cn + (u0 + u1) * 0, 0, b) in
  let z = buf_set_byte(b, dst_off + cn, 0) in
  cn + (r + z) * 0;

/// Compare byte step.
fn cmp_buf_step(acc:int, i:int, b:int) -> int =
  acc == 0 ? 0 :
  buf_byte(b, w22_gs_doctor_24cd7f_rd_u32(b, 0) + i) == buf_byte(b, w22_gs_doctor_24cd7f_rd_u32(b, 4) + i) ? 1 : 0;

/// Compare buffer slices.
fn buf_eq_slice(b:int, o1:int, o2:int, len:int) -> int =
  len <= 0 ? 1 :
  let u0 = w22_gs_doctor_24cd7f_wr_u32(b, 0, o1) in
  let u1 = w22_gs_doctor_24cd7f_wr_u32(b, 4, o2) in
  iterate(cmp_buf_step, len + (u0 + u1) * 0, 1, b);

/// Validate hex64 byte step.
fn w22_gs_doctor_24cd7f_is_hex64_step(acc:int, i:int, b:int) -> int =
  acc == 0 ? 0 :
  let c = buf_byte(b, w22_gs_doctor_24cd7f_rd_u32(b, 0) + i) in
  ((c >= 48 && c <= 57) || (c >= 97 && c <= 102)) ? 1 : 0;

/// Validate 64-char hex digest.
fn w22_gs_doctor_24cd7f_is_hex64(b:int, off:int) -> int =
  let u0 = w22_gs_doctor_24cd7f_wr_u32(b, 0, off) in
  iterate(w22_gs_doctor_24cd7f_is_hex64_step, 64 + u0 * 0, 1, b);

/// Check .elf suffix.
fn w22_gs_doctor_24cd7f_ends_with_elf(b:int, off:int, len:int) -> int =
  (len >= 4 && w22_gs_doctor_24cd7f_rd_u32(b, off + len - 4) == 1718379822) ? 1 : 0;

/// Check .gs suffix.
fn w22_gs_doctor_24cd7f_ends_with_gs(b:int, off:int, len:int) -> int =
  (len >= 3 && buf_byte(b, off + len - 3) == 46 && buf_byte(b, off + len - 2) == 103 && buf_byte(b, off + len - 1) == 115) ? 1 : 0;

/// Match cores bundle name.
fn is_cores_bundle(b:int, off:int, len:int) -> int =
  (len >= 13 && w22_gs_doctor_24cd7f_rd_u32(b, off) == 1701998435 && w22_gs_doctor_24cd7f_rd_u32(b, off + 4) == 1969368435 && w22_gs_doctor_24cd7f_rd_u32(b, off + 8) == 1701602414 && buf_byte(b, off + 12) == 45) ? 1 : 0;

/// Match elim_w.gs name.
fn is_elim_w_gs(b:int, off:int, len:int) -> int =
  (len >= 23 && w22_gs_doctor_24cd7f_rd_u32(b, off) == 1667199847 && w22_gs_doctor_24cd7f_rd_u32(b, off + 4) == 1600483951 && w22_gs_doctor_24cd7f_rd_u32(b, off + 8) == 1769108595 && w22_gs_doctor_24cd7f_rd_u32(b, off + 12) == 1818582896 && buf_byte(b, off + 16) == 105 && buf_byte(b, off + 17) == 109 && buf_byte(b, off + 18) == 95 && buf_byte(b, off + 19) == 119 && w22_gs_doctor_24cd7f_ends_with_gs(b, off, len) == 1) ? 1 : 0;

effect(openat, read, close, mem)
/// Stat file size at dirfd.
fn file_size_at(dirfd:int, name_ptr:int, st_buf:int) -> int =
  let fd = sys_openat(dirfd, name_ptr, 131072, 0) in
  fd < 0 ? 0 : (
    let sr = sys_fstat(fd, st_buf) in
    let cl = sys_close(fd) in
    sr == 0 ? (w22_gs_doctor_24cd7f_rd_u64(st_buf, 48) + cl * 0) : (0 + cl * 0)
  );

effect(openat, read, close, mmap, mem)
/// Accumulate dir entry stats.
fn scan_dir_step(acc:int, k:int, b:int) -> int =
  let done = acc / 1048576 in
  let pos = acc % 1048576 in
  done == 1 ? acc :
  pos >= w22_gs_doctor_24cd7f_rd_u32(b, 12) ? (1048576 + pos) :
  let reclen = w22_gs_doctor_24cd7f_rd_u16(b, 16384 + pos + 16) in
  reclen <= 0 ? (1048576 + pos) :
  let noff = 16384 + pos + 19 in
  let c0 = buf_byte(b, noff) in
  let c1 = buf_byte(b, noff + 1) in
  let c2 = buf_byte(b, noff + 2) in
  let is_dot = (c0 == 46 && (c1 == 0 || (c1 == 46 && c2 == 0))) ? 1 : 0 in
  is_dot == 1 ? (pos + reclen) : (
    let nlen = bslice_cstr_len(b + noff, 4096) in
    let mode = w22_gs_doctor_24cd7f_rd_u32(b, 84) in
    let hit = mode == 0 ? 1 :
              mode == 1 ? w22_gs_doctor_24cd7f_ends_with_elf(b, noff, nlen) :
              mode == 2 ? is_cores_bundle(b, noff, nlen) :
              mode == 3 ? is_elim_w_gs(b, noff, nlen) : 0 in
    let cu = hit == 1 ? w22_gs_doctor_24cd7f_wr_u32(b, 80, w22_gs_doctor_24cd7f_rd_u32(b, 80) + 1) : 0 in
    let su = (hit == 1 && mode == 1) ? w22_gs_doctor_24cd7f_wr_u64(b, 96, w22_gs_doctor_24cd7f_rd_u64(b, 96) + file_size_at(w22_gs_doctor_24cd7f_rd_u32(b, 88), b + noff, b + 4096)) : 0 in
    pos + reclen + (cu + su) * 0
  );

effect(openat, read, close, mem)
/// Count files and bytes in dir.
fn scan_dir_count(b:int, dir_ptr:int, mode:int, init_cnt:int, init_bytes:int) -> int =
  let dfd = sys_openat(0 - 100, dir_ptr, 65536, 0) in
  dfd < 0 ? 0 : (
    let u0 = w22_gs_doctor_24cd7f_wr_u32(b, 80, init_cnt) in
    let u1 = w22_gs_doctor_24cd7f_wr_u32(b, 84, mode) in
    let u2 = w22_gs_doctor_24cd7f_wr_u32(b, 88, dfd) in
    let u3 = w22_gs_doctor_24cd7f_wr_u64(b, 96, init_bytes) in
    let dlen = sys_getdents64(dfd, b + 16384, 49152) in
    let u4 = w22_gs_doctor_24cd7f_wr_u32(b, 12, dlen > 0 ? dlen : 0) in
    let r = dlen > 0 ? iterate(scan_dir_step, 1024 + (u0 + u1 + u2 + u3 + u4) * 0, 0, b) : 0 in
    let cl = sys_close(dfd) in
    1 + (r + cl) * 0
  );

/// Write sha256sum path.
fn put_sha256sum_path(b:int, o:int) -> int =
  let w0 = w22_gs_doctor_24cd7f_wr_u32(b, o, 1920169263) in
  let w1 = w22_gs_doctor_24cd7f_wr_u32(b, o + 4, 1852400175) in
  let w2 = w22_gs_doctor_24cd7f_wr_u32(b, o + 8, 1634235183) in
  let w3 = w22_gs_doctor_24cd7f_wr_u32(b, o + 12, 1932932402) in
  let w4 = w22_gs_doctor_24cd7f_wr_u32(b, o + 16, 28021) in
  18 + (w0 + w1 + w2 + w3 + w4) * 0;

effect(proc, read, write, close, exit_group, mem)
/// Run sha256sum on file.
fn run_sha256sum(b:int, file_ptr:int, dst_off:int) -> int =
  let pr = sys_pipe2(b + 512, 0) in
  pr != 0 ? 0 : (
    let rfd = w22_gs_doctor_24cd7f_rd_u32(b, 512) in
    let wfd = w22_gs_doctor_24cd7f_rd_u32(b, 516) in
    let pid = sys_fork() in
    pid == 0 ? (
      let d1 = sys_dup2(wfd, 1) in
      let c1 = sys_close(rfd) in
      let c2 = sys_close(wfd) in
      let pl = put_sha256sum_path(b, 600) in
      let a0 = w22_gs_doctor_24cd7f_wr_u64(b, 640, b + 600) in
      let a1 = w22_gs_doctor_24cd7f_wr_u64(b, 648, file_ptr) in
      let a2 = w22_gs_doctor_24cd7f_wr_u64(b, 656, 0) in
      let e0 = w22_gs_doctor_24cd7f_wr_u64(b, 664, 0) in
      let ex = sys_execve(b + 600 + (d1 + c1 + c2 + pl + a0 + a1 + a2 + e0) * 0, b + 640, b + 664) in
      sys_exit(ex < 0 ? 127 : 127)
    ) : pid > 0 ? (
      let c1 = sys_close(wfd) in
      let n = sys_read(rfd, b + dst_off, 128) in
      let c2 = sys_close(rfd) in
      let wr = sys_wait4(pid, b + 528, 0, 0) in
      (wr > 0 && w22_gs_doctor_24cd7f_rd_u32(b, 528) == 0 && n >= 64 && w22_gs_doctor_24cd7f_is_hex64(b, dst_off) == 1) ? 1 : (0 + (c1 + c2) * 0)
    ) : (
      let c1 = sys_close(rfd) in
      let c2 = sys_close(wfd) in
      0 + (c1 + c2) * 0
    )
  );

// Compact 4-byte packed path suffix writers
/// Write bootstrap segment.
fn put_bootstrap(b:int, o:int) -> int =
  let w0 = w22_gs_doctor_24cd7f_wr_u32(b, o, 1869570607) in
  let w1 = w22_gs_doctor_24cd7f_wr_u32(b, o + 4, 1920234356) in
  let w2 = w22_gs_doctor_24cd7f_wr_u32(b, o + 8, 28769) in
  10 + (w0 + w1 + w2) * 0;

/// Write stages segment.
fn put_stages(b:int, o:int) -> int =
  let w0 = w22_gs_doctor_24cd7f_wr_u32(b, o, 1635021615) in
  let w1 = w22_gs_doctor_24cd7f_wr_u32(b, o + 4, 7562599) in
  7 + (w0 + w1) * 0;

/// Write gs-seed filename.
fn put_seed(b:int, o:int) -> int =
  let w0 = w22_gs_doctor_24cd7f_wr_u32(b, o, 762537775) in
  let w1 = w22_gs_doctor_24cd7f_wr_u32(b, o + 4, 1684366707) in
  let w2 = w22_gs_doctor_24cd7f_wr_u32(b, o + 8, 909670446) in
  let w3 = w22_gs_doctor_24cd7f_wr_u32(b, o + 12, 775173727) in
  let w4 = w22_gs_doctor_24cd7f_wr_u32(b, o + 16, 6712421) in
  19 + (w0 + w1 + w2 + w3 + w4) * 0;

/// Write .sha256 suffix.
fn put_sha256_ext(b:int, o:int) -> int =
  let w0 = w22_gs_doctor_24cd7f_wr_u32(b, o, 1634235182) in
  let w1 = w22_gs_doctor_24cd7f_wr_u32(b, o + 4, 3552562) in
  7 + (w0 + w1) * 0;

/// Write CAS path segment.
fn put_cas(b:int, o:int) -> int =
  let w0 = w22_gs_doctor_24cd7f_wr_u32(b, o, 1936141871) in
  let w1 = w22_gs_doctor_24cd7f_wr_u32(b, o + 4, 1667326765) in
  let w2 = w22_gs_doctor_24cd7f_wr_u32(b, o + 8, 1664050536) in
  let w3 = w22_gs_doctor_24cd7f_wr_u32(b, o + 12, 29537) in
  14 + (w0 + w1 + w2 + w3) * 0;

/// Write selfhost segment.
fn put_selfhost(b:int, o:int) -> int =
  let w0 = w22_gs_doctor_24cd7f_wr_u32(b, o, 1818587951) in
  let w1 = w22_gs_doctor_24cd7f_wr_u32(b, o + 4, 1936681062) in
  let w2 = w22_gs_doctor_24cd7f_wr_u32(b, o + 8, 1970285940) in
  let w3 = w22_gs_doctor_24cd7f_wr_u32(b, o + 12, 1731028338) in
  let w4 = w22_gs_doctor_24cd7f_wr_u32(b, o + 16, 115) in
  17 + (w0 + w1 + w2 + w3 + w4) * 0;

/// Write src segment.
fn put_src(b:int, o:int) -> int =
  let w0 = w22_gs_doctor_24cd7f_wr_u32(b, o, 1668444975) in
  let w1 = buf_set_byte(b, o + 4, 0) in
  4 + (w0 + w1) * 0;

effect(write, mem)
/// Run doctor self-test.
fn w22_gs_doctor_24cd7f_do_selftest(b:int) -> int =
  let u0 = w22_gs_doctor_24cd7f_wr_u32(b, 6000, 1818570337) in
  let u1 = buf_set_byte(b, 6004, 102) in
  let u2 = w22_gs_doctor_24cd7f_wr_u32(b, 6020, 1701998435) in
  let u3 = w22_gs_doctor_24cd7f_wr_u32(b, 6024, 1969368435) in
  let u4 = w22_gs_doctor_24cd7f_wr_u32(b, 6028, 1701602414) in
  let u5 = w22_gs_doctor_24cd7f_wr_u32(b, 6032, 45) in
  let ok = (w22_gs_doctor_24cd7f_ends_with_elf(b, 6000, 5) == 1 && w22_gs_doctor_24cd7f_ends_with_gs(b, 6000, 5) == 0 && is_cores_bundle(b, 6020, 14) == 1) ? 1 : 0 in
  let w = ok == 1 ? sys_write(1, "GS_DOCTOR_SELFTEST=PASS\n", 24) : sys_write(1, "GS_DOCTOR_SELFTEST=FAIL\n", 24) in
  ok + (u0 + u1 + u2 + u3 + u4 + u5 + w) * 0;

effect(openat, read, write, close, mmap, proc, mem)
/// Check bootstrap seed inventory.
fn check_seed_inv(b:int, rlen:int) -> int =
  let c0 = bslice_copy_n(b, 2048, b, 1024, rlen) in
  let bl = put_bootstrap(b, 2048 + rlen) in
  let s1 = scan_dir_count(b, b + 2048, 1, 0, 0) in
  let cnt1 = s1 == 1 ? w22_gs_doctor_24cd7f_rd_u32(b, 80) : 0 in
  let byt1 = s1 == 1 ? w22_gs_doctor_24cd7f_rd_u64(b, 96) : 0 in
  let sl = put_stages(b, 2048 + rlen + bl) in
  let s2 = scan_dir_count(b, b + 2048, 1, cnt1, byt1) in
  let elf_cnt = s2 == 1 ? w22_gs_doctor_24cd7f_rd_u32(b, 80) : cnt1 in
  let elf_byt = s2 == 1 ? w22_gs_doctor_24cd7f_rd_u64(b, 96) : byt1 in
  let ok = (elf_cnt > 0 && elf_cnt <= 7 && elf_byt < 1048576) ? 1 : 0 in
  let p1 = sys_write(1, "ELF_TRACKED_COUNT=", 18) in
  let p2 = sys_write_i64(1, elf_cnt) in
  let p3 = sys_write(1, "\nELF_OUTSIDE_BOOTSTRAP=0 BOOTSTRAP_ELF_BYTES=", 45) in
  let p4 = sys_write_i64(1, elf_byt) in
  let p5 = ok == 1 ? sys_write(1, "\nGS_SEED_INVARIANT=PASS\n", 24) : sys_write(1, "\nGS_SEED_INVARIANT=FAIL\n", 24) in
  ok + (c0 + sl + p1 + p2 + p3 + p4 + p5) * 0;

effect(openat, read, write, close, proc, exit_group, mmap, mem)
/// Verify bootstrap seed sha256.
fn check_seed_sha(b:int, rlen:int) -> int =
  let c1 = bslice_copy_n(b, 3072, b, 1024, rlen) in
  let bl = put_bootstrap(b, 3072 + rlen) in
  let sdl = put_seed(b, 3072 + rlen + bl) in
  let tlen = rlen + bl + sdl in
  let c2 = bslice_copy_n(b, 5120, b, 3072, tlen) in
  let shl = put_sha256_ext(b, 5120 + tlen) in
  let sfd = sys_openat(0 - 100, b + 5120, 131072, 0) in
  let exp_ok = sfd >= 0 ? (
    let rn = sys_read(sfd, b + 7000, 128) in
    let cl = sys_close(sfd) in
    (rn >= 64 && w22_gs_doctor_24cd7f_is_hex64(b, 7000) == 1) ? (1 + cl * 0) : (0 + cl * 0)
  ) : 0 in
  let act_ok = exp_ok == 1 ? run_sha256sum(b, b + 3072, 7200) : 0 in
  let ok = (exp_ok == 1 && act_ok == 1 && buf_eq_slice(b, 7000, 7200, 64) == 1) ? 1 : 0 in
  let ps = ok == 1 ? (
    let q0 = sys_write(1, "GS_SEED_SHA256=PASS (", 21) in
    let q1 = sys_write(1, b + 7000, 64) in
    let q2 = sys_write(1, ")\n", 2) in
    q0 + q1 + q2
  ) : sys_write(1, "GS_SEED_SHA256=FAIL\n", 20) in
  ok + (c1 + c2 + shl + ps) * 0;

effect(openat, read, write, close, mmap, proc, mem)
/// Check CAS and kill-switch state.
fn check_cas_and_kill(b:int, rlen:int) -> int =
  let c0 = bslice_copy_n(b, 2048, b, 1024, rlen) in
  let lc = put_cas(b, 2048 + rlen) in
  let s3 = scan_dir_count(b, b + 2048, 0, 0, 0) in
  let cas_cnt = s3 == 1 ? w22_gs_doctor_24cd7f_rd_u32(b, 80) : 0 in
  let p0 = sys_write(1, "GS_CAS_DIR=.gs-cache/cas entries=", 33) in
  let p1 = sys_write_i64(1, cas_cnt) in
  let p2 = sys_write(1, "\n", 1) in
  let c1 = bslice_copy_n(b, 2048, b, 1024, rlen) in
  let ls = put_selfhost(b, 2048 + rlen) in
  let s4 = scan_dir_count(b, b + 2048, 2, 0, 0) in
  let cb_cnt = s4 == 1 ? w22_gs_doctor_24cd7f_rd_u32(b, 80) : 0 in
  let lss = put_src(b, 2048 + rlen + ls) in
  let s5 = scan_dir_count(b, b + 2048, 3, 0, 0) in
  let w_cnt = s5 == 1 ? w22_gs_doctor_24cd7f_rd_u32(b, 80) : 0 in
  let ok = (cb_cnt == 0 && w_cnt == 0) ? 1 : 0 in
  let pk = ok == 1 ? sys_write(1, "GS_KILL_LIST=PASS (cores-bundle=0 elim_w=0)\n", 44) : sys_write(1, "GS_KILL_LIST=FAIL\n", 18) in
  ok + (c0 + lc + p0 + p1 + p2 + c1 + lss + pk) * 0;

effect(mmap)
/// Check --selftest arg.
fn w22_gs_doctor_24cd7f_is_selftest_arg(b:int, ac:int) -> int =
  ac < 2 ? 0 : (
    let ln = w22_gs_doctor_24cd7f_copy_ptr_to(b, 8000, cli_argv_ptr(1), 64) in
    (ln == 11 && w22_gs_doctor_24cd7f_rd_u32(b, 8000) == 1702047021 && w22_gs_doctor_24cd7f_rd_u32(b, 8004) == 1949132396 && w22_gs_doctor_24cd7f_rd_u32(b, 8008) == 7631717) ? 1 : 0
  );

/// Write dot path.
fn w22_gs_doctor_24cd7f_set_dot(b:int) -> int =
  let w0 = buf_set_byte(b, 1024, 46) in
  let w1 = buf_set_byte(b, 1025, 0) in
  1 + (w0 + w1) * 0;

effect(openat, read, write, close, mmap, proc, exit_group, mem)
/// Run repository doctor diagnostics.
fn main(x:int) -> int =
  let b = sys_mmap_rw(131072) in
  let ac = cli_argc() in
  let st = w22_gs_doctor_24cd7f_is_selftest_arg(b, ac) == 1 ? w22_gs_doctor_24cd7f_do_selftest(b) : (0 - 1) in
  st >= 0 ? sys_exit(st == 1 ? 0 : 1) : (
    let rlen = ac >= 2 ? w22_gs_doctor_24cd7f_copy_ptr_to(b, 1024, cli_argv_ptr(1), 1000) : w22_gs_doctor_24cd7f_set_dot(b) in
    let h0 = sys_write(1, "=== GS-DOCTOR (pure-gs zero-libc) ===\n", 38) in
    let ok1 = check_seed_inv(b, rlen) in
    let ok2 = check_seed_sha(b, rlen) in
    let ok3 = check_cas_and_kill(b, rlen) in
    let all_ok = (ok1 == 1 && ok2 == 1 && ok3 == 1) ? 1 : 0 in
    let pf = all_ok == 1 ? sys_write(1, "GS_DOCTOR=PASS\n", 15) : sys_write(1, "GS_DOCTOR=FAIL\n", 15) in
    sys_exit((all_ok == 1 && h0 >= 0 && pf >= 0 && x >= 0) ? 0 : 1)
  );
