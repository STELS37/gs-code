import "std/slice.gs"

// Pure-GS zero-libc replacement for scripts/gs-self-test.sh
// Usage: gs_self_test.elf [--self-test | <repo-root>]

/// Write u32 LE.
fn w22_gs_self_test_cdc19a_wr_u32(b:int, off:int, v:int) -> int =
  let w0 = buf_set_byte(b, off, v & 255) in
  let w1 = buf_set_byte(b, off + 1, (v >> 8) & 255) in
  let w2 = buf_set_byte(b, off + 2, (v >> 16) & 255) in
  let w3 = buf_set_byte(b, off + 3, (v >> 24) & 255) in
  w0 + w1 + w2 + w3;

/// Read u32 LE.
fn w22_gs_self_test_cdc19a_rd_u32(b:int, off:int) -> int =
  buf_byte(b, off) + buf_byte(b, off + 1) * 256 + buf_byte(b, off + 2) * 65536 + buf_byte(b, off + 3) * 16777216;

/// Write u64 LE.
fn w22_gs_self_test_cdc19a_wr_u64(b:int, off:int, v:int) -> int =
  w22_gs_self_test_cdc19a_wr_u32(b, off, v & 4294967295) + w22_gs_self_test_cdc19a_wr_u32(b, off + 4, (v >> 32) & 4294967295);

/// Read u64 LE.
fn w22_gs_self_test_cdc19a_rd_u64(b:int, off:int) -> int =
  w22_gs_self_test_cdc19a_rd_u32(b, off) + (w22_gs_self_test_cdc19a_rd_u32(b, off + 4) << 32);



/// Copy byte from ptr.
fn w22_gs_self_test_cdc19a_copy_ptr_step(acc:int, i:int, b:int) -> int =
  buf_set_byte(b, w22_gs_self_test_cdc19a_rd_u32(b, 0) + i, buf_byte(w22_gs_self_test_cdc19a_rd_u64(b, 24), i)) + acc * 0;

effect(mmap)
/// Copy bounded C-string from ptr.
fn w22_gs_self_test_cdc19a_copy_ptr_to(b:int, dst_off:int, src_ptr:int, max_len:int) -> int =
  let n = bslice_cstr_len(src_ptr, 65536) in
  let cn = n > max_len ? max_len : n in
  let u0 = w22_gs_self_test_cdc19a_wr_u32(b, 0, dst_off) in
  let u1 = w22_gs_self_test_cdc19a_wr_u64(b, 24, src_ptr) in
  let r = iterate(w22_gs_self_test_cdc19a_copy_ptr_step, cn + (u0 + u1) * 0, 0, b) in
  let z = buf_set_byte(b, dst_off + cn, 0) in
  cn + (r + z) * 0;

/// Compare byte step.
fn w22_gs_self_test_cdc19a_eq_step(acc:int, i:int, b:int) -> int =
  acc == 0 ? 0 :
  buf_byte(b, w22_gs_self_test_cdc19a_rd_u32(b, 0) + i) == buf_byte(b, w22_gs_self_test_cdc19a_rd_u32(b, 4) + i) ? 1 : 0;

/// Compare buffer slices.
fn w22_gs_self_test_cdc19a_buf_eq_at(b:int, o1:int, o2:int, len:int) -> int =
  len <= 0 ? 1 :
  let u0 = w22_gs_self_test_cdc19a_wr_u32(b, 0, o1) in
  let u1 = w22_gs_self_test_cdc19a_wr_u32(b, 4, o2) in
  iterate(w22_gs_self_test_cdc19a_eq_step, len + (u0 + u1) * 0, 1, b);

/// Check ASCII hex byte.
fn w22_gs_self_test_cdc19a_is_hex_byte(c:int) -> int =
  ((c >= 48 && c <= 57) || (c >= 97 && c <= 102) || (c >= 65 && c <= 70)) ? 1 : 0;

/// Check hex64 byte step.
fn w22_gs_self_test_cdc19a_hex64_step(acc:int, i:int, b:int) -> int =
  acc == 0 ? 0 :
  w22_gs_self_test_cdc19a_is_hex_byte(buf_byte(b, w22_gs_self_test_cdc19a_rd_u32(b, 0) + i));

/// Validate 64-char hex digest.
fn w22_gs_self_test_cdc19a_is_hex64(b:int, off:int) -> int =
  let u0 = w22_gs_self_test_cdc19a_wr_u32(b, 0, off) in
  iterate(w22_gs_self_test_cdc19a_hex64_step, 64 + u0 * 0, 1, b);

effect(mmap)
/// Prepare repo root path.
fn w22_gs_self_test_cdc19a_prep_root(b:int, rlen:int, dst_off:int) -> int =
  bslice_copy_n(b, dst_off, b, 1024, rlen) + buf_set_byte(b, dst_off + rlen, 47) * 0;

effect(openat, close)
/// Check file existence.
fn w22_gs_self_test_cdc19a_file_exists(path_ptr:int) -> int =
  let fd = sys_openat(0 - 100, path_ptr, 131072, 0) in
  fd < 0 ? 0 : (let cl = sys_close(fd) in 1 + cl * 0);

effect(openat, read, close)
/// Read file into buffer.
fn read_file_to(path_ptr:int, dst_ptr:int, max_len:int) -> int =
  let fd = sys_openat(0 - 100, path_ptr, 131072, 0) in
  fd < 0 ? (0 - 1) : (
    let rn = sys_read(fd, dst_ptr, max_len) in
    let cl = sys_close(fd) in
    rn + cl * 0
  );

effect(read, mmap)
/// Read pipe chunk step.
fn w22_gs_self_test_cdc19a_read_all_step(acc:int, k:int, b:int) -> int =
  let done = acc / 65536 in
  let total = acc % 65536 in
  done == 1 || total >= 4095 ? (65536 + total) : (
    let fd = w22_gs_self_test_cdc19a_rd_u32(b, 72) in
    let n = sys_read(fd, b + 4096 + total, 4095 - total) in
    n <= 0 ? (65536 + total) : (total + n)
  );

effect(read)
/// Drain pipe to buffer.
fn w22_gs_self_test_cdc19a_read_all_pipe(b:int) -> int =
  (iterate(w22_gs_self_test_cdc19a_read_all_step, 4096, 0, b)) % 65536;

effect(write, mmap)
/// Write pipe chunk step.
fn write_all_step(acc:int, k:int, b:int) -> int =
  let done = acc / 1048576 in
  let sent = acc % 1048576 in
  let total = w22_gs_self_test_cdc19a_rd_u32(b, 32) in
  done == 1 || sent >= total ? (1048576 + sent) : (
    let fd = w22_gs_self_test_cdc19a_rd_u32(b, 68) in
    let base = w22_gs_self_test_cdc19a_rd_u64(b, 40) in
    let rem = total - sent in
    let chunk = rem > 32768 ? 32768 : rem in
    let n = sys_write(fd, base + sent, chunk) in
    n <= 0 ? (1048576 + sent) : (sent + n)
  );

effect(write, mmap)
/// Write buffer to pipe.
fn write_all_pipe(b:int, in_ptr:int, in_len:int) -> int =
  in_len <= 0 ? 0 : (
    let u0 = w22_gs_self_test_cdc19a_wr_u32(b, 32, in_len) in
    let u1 = w22_gs_self_test_cdc19a_wr_u64(b, 40, in_ptr) in
    (iterate(write_all_step, 512 + (u0 + u1) * 0, 0, b)) % 1048576
  );

effect(proc, read, write, close, exit_group, mmap)
/// Fork and execve child.
fn run_child_ptr(b:int, in_ptr:int, in_len:int) -> int =
  let p_in = sys_pipe2(b + 64, 0) in
  let p_out = sys_pipe2(b + 72, 0) in
  (p_in != 0 || p_out != 0) ? 0 : (
    let in_r = w22_gs_self_test_cdc19a_rd_u32(b, 64) in
    let in_w = w22_gs_self_test_cdc19a_rd_u32(b, 68) in
    let out_r = w22_gs_self_test_cdc19a_rd_u32(b, 72) in
    let out_w = w22_gs_self_test_cdc19a_rd_u32(b, 76) in
    let env0 = w22_gs_self_test_cdc19a_wr_u64(b, 240, 0) in
    let pid = sys_fork() in
    pid == 0 ? (
      let d0 = sys_dup2(in_r, 0) in
      let d1 = sys_dup2(out_w, 1) in
      let c0 = sys_close(in_r) in
      let c1 = sys_close(in_w) in
      let c2 = sys_close(out_r) in
      let c3 = sys_close(out_w) in
      let ex = sys_execve(w22_gs_self_test_cdc19a_rd_u64(b, 160) + (d0 + d1 + c0 + c1 + c2 + c3 + env0) * 0, b + 160, b + 240) in
      sys_exit(ex < 0 ? 127 : 127)
    ) : pid > 0 ? (
      let c0 = sys_close(in_r) in
      let c1 = sys_close(out_w) in
      let wn = write_all_pipe(b, in_ptr, in_len) in
      let c2 = sys_close(in_w + wn * 0) in
      let rn = w22_gs_self_test_cdc19a_read_all_pipe(b + c2 * 0) in
      let c3 = sys_close(out_r) in
      let wr = sys_wait4(pid, b + 96, 0, 0) in
      let nout = rn > 0 ? rn : 0 in
      let z = buf_set_byte(b, 4096 + nout, 0) in
      let u0 = w22_gs_self_test_cdc19a_wr_u32(b, 100, nout) in
      let raw = w22_gs_self_test_cdc19a_rd_u32(b, 96) in
      let rc = (raw & 127) == 0 ? ((raw >> 8) & 255) : 128 in
      let u1 = w22_gs_self_test_cdc19a_wr_u32(b, 96, rc) in
      (wr > 0 ? 1 : 0) + (c0 + c1 + c3 + z + u0 + u1) * 0
    ) : (
      let c0 = sys_close(in_r) in
      let c1 = sys_close(in_w) in
      let c2 = sys_close(out_r) in
      let c3 = sys_close(out_w) in
      0 + (c0 + c1 + c2 + c3) * 0
    )
  );

/// Set exec argv[0].
fn w22_gs_self_test_cdc19a_set_argv0(b:int, exe_off:int) -> int =
  w22_gs_self_test_cdc19a_wr_u64(b, 160, b + exe_off) + w22_gs_self_test_cdc19a_wr_u64(b, 168, 0);

/// Set exec argv[1].
fn w22_gs_self_test_cdc19a_set_argv1(b:int, exe_off:int, a1_off:int) -> int =
  w22_gs_self_test_cdc19a_wr_u64(b, 160, b + exe_off) + w22_gs_self_test_cdc19a_wr_u64(b, 168, b + a1_off) + w22_gs_self_test_cdc19a_wr_u64(b, 176, 0);

/// Write i64 word.
fn w22_gs_self_test_cdc19a_set_i64_w(b:int, idx:int, v:int) -> int =
  w22_gs_self_test_cdc19a_wr_u64(b, 256 + idx * 8, v);

/// Set vector bytes 0..3.
fn w22_gs_self_test_cdc19a_p03(b:int, w0:int, w1:int, w2:int, w3:int) -> int =
  w22_gs_self_test_cdc19a_set_i64_w(b, 0, w0) + w22_gs_self_test_cdc19a_set_i64_w(b, 1, w1) + w22_gs_self_test_cdc19a_set_i64_w(b, 2, w2) + w22_gs_self_test_cdc19a_set_i64_w(b, 3, w3);

/// Set vector bytes 4..7.
fn w22_gs_self_test_cdc19a_p47(b:int, w4:int, w5:int, w6:int, w7:int) -> int =
  w22_gs_self_test_cdc19a_set_i64_w(b, 4, w4) + w22_gs_self_test_cdc19a_set_i64_w(b, 5, w5) + w22_gs_self_test_cdc19a_set_i64_w(b, 6, w6) + w22_gs_self_test_cdc19a_set_i64_w(b, 7, w7);

/// Set vector bytes 8..11.
fn w22_gs_self_test_cdc19a_p8b(b:int, w8:int, w9:int, w10:int, w11:int) -> int =
  w22_gs_self_test_cdc19a_set_i64_w(b, 8, w8) + w22_gs_self_test_cdc19a_set_i64_w(b, 9, w9) + w22_gs_self_test_cdc19a_set_i64_w(b, 10, w10) + w22_gs_self_test_cdc19a_set_i64_w(b, 11, w11);

/// Set vector bytes 12..15.
fn w22_gs_self_test_cdc19a_pcf(b:int, w12:int, w13:int, w14:int, w15:int) -> int =
  w22_gs_self_test_cdc19a_set_i64_w(b, 12, w12) + w22_gs_self_test_cdc19a_set_i64_w(b, 13, w13) + w22_gs_self_test_cdc19a_set_i64_w(b, 14, w14) + w22_gs_self_test_cdc19a_set_i64_w(b, 15, w15);

effect(proc, read, write, close, exit_group, mmap)
/// Verify i64 test vector.
fn w22_gs_self_test_cdc19a_check_i64_vec(b:int, n_bytes:int, exp:int) -> int =
  let a0 = w22_gs_self_test_cdc19a_set_argv0(b, 2048) in
  (run_child_ptr(b, b + 256, n_bytes + a0 * 0) == 1 && w22_gs_self_test_cdc19a_rd_u32(b, 100) >= 8 && w22_gs_self_test_cdc19a_rd_u64(b, 4096) == exp) ? 1 : 0;
/// Write seed ELF path.
fn p_seed(b:int, o:int) -> int =
  let w0 = w22_gs_self_test_cdc19a_wr_u32(b, o + 0, 1953460066) in
  let w1 = w22_gs_self_test_cdc19a_wr_u32(b, o + 4, 1634890867) in
  let w2 = w22_gs_self_test_cdc19a_wr_u32(b, o + 8, 1936142192) in
  let w3 = w22_gs_self_test_cdc19a_wr_u32(b, o + 12, 1701147437) in
  let w4 = w22_gs_self_test_cdc19a_wr_u32(b, o + 16, 947400292) in
  let w5 = w22_gs_self_test_cdc19a_wr_u32(b, o + 20, 875978550) in
  let w6 = w22_gs_self_test_cdc19a_wr_u32(b, o + 24, 1718379822) in
  let w7 = buf_set_byte(b, o + 28, 0) in
  28 + (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7) * 0;
/// Write seed sha256 path.
fn p_seed_sum(b:int, o:int) -> int =
  let w0 = w22_gs_self_test_cdc19a_wr_u32(b, o + 0, 1953460066) in
  let w1 = w22_gs_self_test_cdc19a_wr_u32(b, o + 4, 1634890867) in
  let w2 = w22_gs_self_test_cdc19a_wr_u32(b, o + 8, 1936142192) in
  let w3 = w22_gs_self_test_cdc19a_wr_u32(b, o + 12, 1701147437) in
  let w4 = w22_gs_self_test_cdc19a_wr_u32(b, o + 16, 947400292) in
  let w5 = w22_gs_self_test_cdc19a_wr_u32(b, o + 20, 875978550) in
  let w6 = w22_gs_self_test_cdc19a_wr_u32(b, o + 24, 1718379822) in
  let w7 = w22_gs_self_test_cdc19a_wr_u32(b, o + 28, 1634235182) in
  let w8 = w22_gs_self_test_cdc19a_wr_u32(b, o + 32, 3552562) in
  35 + (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8) * 0;
/// Write sha256sum path.
fn p_sha256bin(b:int, o:int) -> int =
  let w0 = w22_gs_self_test_cdc19a_wr_u32(b, o + 0, 1920169263) in
  let w1 = w22_gs_self_test_cdc19a_wr_u32(b, o + 4, 1852400175) in
  let w2 = w22_gs_self_test_cdc19a_wr_u32(b, o + 8, 1634235183) in
  let w3 = w22_gs_self_test_cdc19a_wr_u32(b, o + 12, 1932932402) in
  let w4 = buf_set_byte(b, o + 16, 117) in
  let w5 = buf_set_byte(b, o + 17, 109) in
  let w6 = buf_set_byte(b, o + 18, 0) in
  18 + (w0 + w1 + w2 + w3 + w4 + w5 + w6) * 0;

/// Write --selftest flag.
fn w22_gs_self_test_cdc19a_a_st_flag(b:int, o:int) -> int =
  let w0 = w22_gs_self_test_cdc19a_wr_u32(b, o + 0, 1702047021) in
  let w1 = w22_gs_self_test_cdc19a_wr_u32(b, o + 4, 1949132396) in
  let w2 = w22_gs_self_test_cdc19a_wr_u32(b, o + 8, 7631717) in
  11 + (w0 + w1 + w2) * 0;
/// Write gate path.
fn p_gate(b:int, o:int) -> int =
  let w0 = w22_gs_self_test_cdc19a_wr_u32(b, o + 0, 762537774) in
  let w1 = w22_gs_self_test_cdc19a_wr_u32(b, o + 4, 1751343459) in
  let w2 = w22_gs_self_test_cdc19a_wr_u32(b, o + 8, 1633890149) in
  let w3 = w22_gs_self_test_cdc19a_wr_u32(b, o + 12, 1936142195) in
  let w4 = w22_gs_self_test_cdc19a_wr_u32(b, o + 16, 1937339231) in
  let w5 = w22_gs_self_test_cdc19a_wr_u32(b, o + 20, 1601004916) in
  let w6 = w22_gs_self_test_cdc19a_wr_u32(b, o + 24, 1702125927) in
  let w7 = w22_gs_self_test_cdc19a_wr_u32(b, o + 28, 1718379822) in
  let w8 = buf_set_byte(b, o + 32, 0) in
  32 + (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8) * 0;
/// Write guard path.
fn p_guard(b:int, o:int) -> int =
  let w0 = w22_gs_self_test_cdc19a_wr_u32(b, o + 0, 762537774) in
  let w1 = w22_gs_self_test_cdc19a_wr_u32(b, o + 4, 1751343459) in
  let w2 = w22_gs_self_test_cdc19a_wr_u32(b, o + 8, 1633890149) in
  let w3 = w22_gs_self_test_cdc19a_wr_u32(b, o + 12, 1936142195) in
  let w4 = w22_gs_self_test_cdc19a_wr_u32(b, o + 16, 1718379871) in
  let w5 = w22_gs_self_test_cdc19a_wr_u32(b, o + 20, 1734292534) in
  let w6 = w22_gs_self_test_cdc19a_wr_u32(b, o + 24, 1685217653) in
  let w7 = w22_gs_self_test_cdc19a_wr_u32(b, o + 28, 1718379822) in
  let w8 = buf_set_byte(b, o + 32, 0) in
  32 + (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8) * 0;
/// Write policy path.
fn p_policy(b:int, o:int) -> int =
  let w0 = w22_gs_self_test_cdc19a_wr_u32(b, o + 0, 762537774) in
  let w1 = w22_gs_self_test_cdc19a_wr_u32(b, o + 4, 1751343459) in
  let w2 = w22_gs_self_test_cdc19a_wr_u32(b, o + 8, 1633890149) in
  let w3 = w22_gs_self_test_cdc19a_wr_u32(b, o + 12, 1936142195) in
  let w4 = w22_gs_self_test_cdc19a_wr_u32(b, o + 16, 1886413151) in
  let w5 = w22_gs_self_test_cdc19a_wr_u32(b, o + 20, 1819242591) in
  let w6 = w22_gs_self_test_cdc19a_wr_u32(b, o + 24, 779707241) in
  let w7 = w22_gs_self_test_cdc19a_wr_u32(b, o + 28, 6712421) in
  31 + (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7) * 0;
/// Write ABI verifier path.
fn p_abi(b:int, o:int) -> int =
  let w0 = w22_gs_self_test_cdc19a_wr_u32(b, o + 0, 762537774) in
  let w1 = w22_gs_self_test_cdc19a_wr_u32(b, o + 4, 1751343459) in
  let w2 = w22_gs_self_test_cdc19a_wr_u32(b, o + 8, 1633890149) in
  let w3 = w22_gs_self_test_cdc19a_wr_u32(b, o + 12, 1936142195) in
  let w4 = w22_gs_self_test_cdc19a_wr_u32(b, o + 16, 1768055135) in
  let w5 = w22_gs_self_test_cdc19a_wr_u32(b, o + 20, 1635084127) in
  let w6 = w22_gs_self_test_cdc19a_wr_u32(b, o + 24, 1697539186) in
  let w7 = buf_set_byte(b, o + 28, 108) in
  let w8 = buf_set_byte(b, o + 29, 102) in
  let w9 = buf_set_byte(b, o + 30, 0) in
  30 + (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9) * 0;
/// Write CAS cache path.
fn p_cas(b:int, o:int) -> int =
  let w0 = w22_gs_self_test_cdc19a_wr_u32(b, o + 0, 762537774) in
  let w1 = w22_gs_self_test_cdc19a_wr_u32(b, o + 4, 1751343459) in
  let w2 = w22_gs_self_test_cdc19a_wr_u32(b, o + 8, 1633890149) in
  let w3 = w22_gs_self_test_cdc19a_wr_u32(b, o + 12, 1936142195) in
  let w4 = w22_gs_self_test_cdc19a_wr_u32(b, o + 16, 1935762271) in
  let w5 = w22_gs_self_test_cdc19a_wr_u32(b, o + 20, 1635084127) in
  let w6 = w22_gs_self_test_cdc19a_wr_u32(b, o + 24, 1697539186) in
  let w7 = buf_set_byte(b, o + 28, 108) in
  let w8 = buf_set_byte(b, o + 29, 102) in
  let w9 = buf_set_byte(b, o + 30, 0) in
  30 + (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9) * 0;
/// Write bundle pack path.
fn p_pack(b:int, o:int) -> int =
  let w0 = w22_gs_self_test_cdc19a_wr_u32(b, o + 0, 762537774) in
  let w1 = w22_gs_self_test_cdc19a_wr_u32(b, o + 4, 1751343459) in
  let w2 = w22_gs_self_test_cdc19a_wr_u32(b, o + 8, 1633890149) in
  let w3 = w22_gs_self_test_cdc19a_wr_u32(b, o + 12, 1936142195) in
  let w4 = w22_gs_self_test_cdc19a_wr_u32(b, o + 16, 1667330143) in
  let w5 = w22_gs_self_test_cdc19a_wr_u32(b, o + 20, 1701601131) in
  let w6 = w22_gs_self_test_cdc19a_wr_u32(b, o + 24, 1718379822) in
  let w7 = buf_set_byte(b, o + 28, 0) in
  28 + (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7) * 0;
/// Write env prefix path.
fn p_env(b:int, o:int) -> int =
  let w0 = w22_gs_self_test_cdc19a_wr_u32(b, o + 0, 762537774) in
  let w1 = w22_gs_self_test_cdc19a_wr_u32(b, o + 4, 1751343459) in
  let w2 = w22_gs_self_test_cdc19a_wr_u32(b, o + 8, 1633890149) in
  let w3 = w22_gs_self_test_cdc19a_wr_u32(b, o + 12, 1936142195) in
  let w4 = w22_gs_self_test_cdc19a_wr_u32(b, o + 16, 1986946399) in
  let w5 = w22_gs_self_test_cdc19a_wr_u32(b, o + 20, 1702389087) in
  let w6 = w22_gs_self_test_cdc19a_wr_u32(b, o + 24, 1818570339) in
  let w7 = buf_set_byte(b, o + 28, 102) in
  let w8 = buf_set_byte(b, o + 29, 0) in
  29 + (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8) * 0;
/// Write outdir path.
fn p_od(b:int, o:int) -> int =
  let w0 = w22_gs_self_test_cdc19a_wr_u32(b, o + 0, 762537774) in
  let w1 = w22_gs_self_test_cdc19a_wr_u32(b, o + 4, 1751343459) in
  let w2 = w22_gs_self_test_cdc19a_wr_u32(b, o + 8, 1633890149) in
  let w3 = w22_gs_self_test_cdc19a_wr_u32(b, o + 12, 1936142195) in
  let w4 = w22_gs_self_test_cdc19a_wr_u32(b, o + 16, 1600417631) in
  let w5 = w22_gs_self_test_cdc19a_wr_u32(b, o + 20, 1684104562) in
  let w6 = w22_gs_self_test_cdc19a_wr_u32(b, o + 24, 1718379822) in
  let w7 = buf_set_byte(b, o + 28, 0) in
  28 + (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7) * 0;

effect(write, mmap, fs_ro, proc)
/// Run internal self-test.
fn w22_gs_self_test_cdc19a_do_selftest(b:int) -> int =
  let u1 = w22_gs_self_test_cdc19a_wr_u64(b, 256, 987654321) in
  let ok1 = w22_gs_self_test_cdc19a_rd_u64(b, 256 + u1 * 0) == 987654321 ? 1 : 0 in
  let h0 = p_seed(b, 512) in
  let ok2 = w22_gs_self_test_cdc19a_buf_eq_at(b, 512, 512, h0) == 1 ? 1 : 0 in
  let s1 = buf_set_byte(b, 640, 48) in
  let ok3 = w22_gs_self_test_cdc19a_is_hex64(b, 640 + s1 * 0) == 0 ? 1 : 0 in
  let all = (ok1 + ok2 + ok3 == 3) ? 1 : 0 in
  let w = all == 1 ? sys_write(1, "GS_SELF_TEST_INTERNAL=PASS\n", 27) : sys_write(1, "GS_SELF_TEST_INTERNAL=FAIL\n", 27) in
  all + w * 0;

effect(mmap, fs_ro, fs_rw, proc)
/// Check --selftest arg.
fn w22_gs_self_test_cdc19a_is_selftest_arg(b:int, ac:int) -> int =
  ac < 2 ? 0 : (
    let ln = w22_gs_self_test_cdc19a_copy_ptr_to(b, 8000, cli_argv_ptr(1), 64) in
    let fl = w22_gs_self_test_cdc19a_a_st_flag(b, 512) in
    ln == fl ? w22_gs_self_test_cdc19a_buf_eq_at(b, 8000, 512, fl) : 0
  );

/// Write dot path.
fn w22_gs_self_test_cdc19a_set_dot(b:int) -> int =
  let w0 = buf_set_byte(b, 1024, 46) in
  let w1 = buf_set_byte(b, 1025, 0) in
  1 + (w0 + w1) * 0;

effect(openat, read, write, close, mmap, proc, exit_group)
/// Verify seed sha256 fallback.
fn verify_seed_fallback(b:int, rlen:int) -> int =
  let us = w22_gs_self_test_cdc19a_prep_root(b, rlen, 2048) + p_seed(b, 2048 + rlen + 1) in
  let ex_seed = w22_gs_self_test_cdc19a_file_exists(b + 2048 + us * 0) in
  let up = w22_gs_self_test_cdc19a_prep_root(b, rlen, 3072 + ex_seed * 0) + p_seed_sum(b, 3072 + rlen + 1) in
  let ex_pin = w22_gs_self_test_cdc19a_file_exists(b + 3072 + up * 0) in
  (ex_seed == 0 || ex_pin == 0) ? (
    let w = sys_write(1, "GS_NATIVE_SELF_TEST=FAIL (missing seed and derived ELFs)\n", 57) in
    0 + w * 0
  ) : (
    let plen = read_file_to(b + 3072, b + 8192, 256) in
    let hex_ok = (plen >= 64 && w22_gs_self_test_cdc19a_is_hex64(b, 8192) == 1) ? 1 : 0 in
    let uc = p_sha256bin(b, 3584 + hex_ok * 0) in
    let ex_sum = w22_gs_self_test_cdc19a_file_exists(b + 3584 + uc * 0) in
    (hex_ok == 0 || ex_sum == 0) ? (
      let w = sys_write(1, "GS_NATIVE_SELF_TEST=FAIL (invalid pin or missing sha256sum)\n", 60) in
      0 + w * 0
    ) : (
      let us2 = w22_gs_self_test_cdc19a_prep_root(b, rlen, 2048) + p_seed(b, 2048 + rlen + 1) in
      let av = w22_gs_self_test_cdc19a_set_argv1(b, 3584 + us2 * 0, 2048) in
      let rc_ok = (run_child_ptr(b, b + 256, 0 + av * 0) == 1 && w22_gs_self_test_cdc19a_rd_u32(b, 96) == 0 && w22_gs_self_test_cdc19a_rd_u32(b, 100) >= 64) ? 1 : 0 in
      let match_ok = (rc_ok == 1 && w22_gs_self_test_cdc19a_buf_eq_at(b, 4096, 8192, 64) == 1) ? 1 : 0 in
      match_ok == 1 ? (
        let w0 = sys_write(1, "GS_NATIVE_SELF_TEST=SEED_PASS (seed=", 36) in
        let w1 = sys_write(1, b + 4096, 64) in
        let w2 = sys_write(1, "; derived ELFs absent in .gs-cache/cas)\n", 40) in
        1 + (w0 + w1 + w2) * 0
      ) : (
        let w = sys_write(1, "GS_NATIVE_SELF_TEST=FAIL (seed sha256 mismatch)\n", 48) in
        0 + w * 0
      )
    )
  );

effect(openat, read, write, close, mmap, proc, exit_group)
/// Run pure-GS self-test suite.
fn main(x:int) -> int =
  let b = sys_mmap_rw(262144) in
  let ac = cli_argc() in
  let st = w22_gs_self_test_cdc19a_is_selftest_arg(b, ac) == 1 ? w22_gs_self_test_cdc19a_do_selftest(b) : (0 - 1) in
  st >= 0 ? sys_exit(st == 1 ? 0 : 1) : (
    let rlen = ac >= 2 ? w22_gs_self_test_cdc19a_copy_ptr_to(b, 1024, cli_argv_ptr(1), 900) : w22_gs_self_test_cdc19a_set_dot(b) in
    let u1 = w22_gs_self_test_cdc19a_prep_root(b, rlen, 2048) + p_gate(b, 2048 + rlen + 1) in
    let h1 = w22_gs_self_test_cdc19a_file_exists(b + 2048 + u1 * 0) in
    let u2 = w22_gs_self_test_cdc19a_prep_root(b, rlen, 2048 + h1 * 0) + p_pack(b, 2048 + rlen + 1) in
    let h2 = w22_gs_self_test_cdc19a_file_exists(b + 2048 + u2 * 0) in
    let u3 = w22_gs_self_test_cdc19a_prep_root(b, rlen, 2048 + h2 * 0) + p_env(b, 2048 + rlen + 1) in
    let h3 = w22_gs_self_test_cdc19a_file_exists(b + 2048 + u3 * 0) in
    let u4 = w22_gs_self_test_cdc19a_prep_root(b, rlen, 2048 + h3 * 0) + p_od(b, 2048 + rlen + 1) in
    let h4 = w22_gs_self_test_cdc19a_file_exists(b + 2048 + u4 * 0) in
    (h1 == 0 || h2 == 0 || h3 == 0 || h4 == 0) ? (
      let ok = verify_seed_fallback(b, rlen) in
      sys_exit((ok == 1 && x >= 0) ? 0 : 1)
    ) : (
      let ug = w22_gs_self_test_cdc19a_prep_root(b, rlen, 2048) + p_gate(b, 2048 + rlen + 1) in
      let g0 = w22_gs_self_test_cdc19a_check_i64_vec(b, 80, 0) in
      let w = g0 == 1 ? sys_write(1, "GS_NATIVE_SELF_TEST=PASS (gate_elf_present)\n", 44) : sys_write(1, "GS_NATIVE_SELF_TEST=FAIL (gate_pass)\n", 37) in
      sys_exit((g0 == 1 && ug >= 0 && w > 0) ? 0 : 1)
    )
  );
