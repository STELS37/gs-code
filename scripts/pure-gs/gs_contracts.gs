import "std/slice.gs"

// Pure-GS zero-libc replacement for scripts/gs-contracts.sh
// Usage: gs_contracts.elf [--self-test | <repo-root>]

/// Writes a little-endian 32-bit unsigned integer into buffer b at offset off.
fn w22_gs_contracts_7aea38_wr_u32(b:int, off:int, v:int) -> int =
  let w0 = buf_set_byte(b, off, v & 255) in
  let w1 = buf_set_byte(b, off + 1, (v >> 8) & 255) in
  let w2 = buf_set_byte(b, off + 2, (v >> 16) & 255) in
  let w3 = buf_set_byte(b, off + 3, (v >> 24) & 255) in
  w0 + w1 + w2 + w3;

/// Reads a little-endian 32-bit unsigned integer from buffer b at offset off.
fn w22_gs_contracts_7aea38_rd_u32(b:int, off:int) -> int =
  buf_byte(b, off) + buf_byte(b, off + 1) * 256 + buf_byte(b, off + 2) * 65536 + buf_byte(b, off + 3) * 16777216;

/// Writes a little-endian 64-bit unsigned integer into buffer b at offset off.
fn w22_gs_contracts_7aea38_wr_u64(b:int, off:int, v:int) -> int =
  w22_gs_contracts_7aea38_wr_u32(b, off, v & 4294967295) + w22_gs_contracts_7aea38_wr_u32(b, off + 4, (v >> 32) & 4294967295);

/// Reads a little-endian 64-bit unsigned integer from buffer b at offset off.
fn w22_gs_contracts_7aea38_rd_u64(b:int, off:int) -> int =
  w22_gs_contracts_7aea38_rd_u32(b, off) + (w22_gs_contracts_7aea38_rd_u32(b, off + 4) << 32);



/// Copies one byte from source pointer into buffer b while stopping at NUL or max_len.
fn w22_gs_contracts_7aea38_copy_ptr_step(acc:int, i:int, b:int) -> int =
  buf_set_byte(b, w22_gs_contracts_7aea38_rd_u32(b, 0) + i, buf_byte(w22_gs_contracts_7aea38_rd_u64(b, 24), i)) + acc * 0;

effect(mmap)
/// Copies a NUL-terminated string from src_ptr into buffer b at dst_off up to max_len.
fn w22_gs_contracts_7aea38_copy_ptr_to(b:int, dst_off:int, src_ptr:int, max_len:int) -> int =
  let n = bslice_cstr_len(src_ptr, 65536) in
  let cn = n > max_len ? max_len : n in
  let u0 = w22_gs_contracts_7aea38_wr_u32(b, 0, dst_off) in
  let u1 = w22_gs_contracts_7aea38_wr_u64(b, 24, src_ptr) in
  let r = iterate(w22_gs_contracts_7aea38_copy_ptr_step, cn + (u0 + u1) * 0, 0, b) in
  let z = buf_set_byte(b, dst_off + cn, 0) in
  cn + (r + z) * 0;

/// Compares one byte pair across two buffer slices and clears match state on mismatch.
fn w22_gs_contracts_7aea38_eq_step(acc:int, i:int, b:int) -> int =
  acc == 0 ? 0 :
  buf_byte(b, w22_gs_contracts_7aea38_rd_u32(b, 0) + i) == buf_byte(b, w22_gs_contracts_7aea38_rd_u32(b, 4) + i) ? 1 : 0;

/// Returns 1 if two len-byte slices in buffer b at o1 and o2 are equal.
fn w22_gs_contracts_7aea38_buf_eq_at(b:int, o1:int, o2:int, len:int) -> int =
  len <= 0 ? 1 :
  let u0 = w22_gs_contracts_7aea38_wr_u32(b, 0, o1) in
  let u1 = w22_gs_contracts_7aea38_wr_u32(b, 4, o2) in
  iterate(w22_gs_contracts_7aea38_eq_step, len + (u0 + u1) * 0, 1, b);

/// Checks whether the needle slice matches the haystack slice at position pos.
fn w22_gs_contracts_7aea38_contains_step(acc:int, pos:int, b:int) -> int =
  acc == 1 ? 1 :
  let h_off = w22_gs_contracts_7aea38_rd_u32(b, 8) in
  let n_off = w22_gs_contracts_7aea38_rd_u32(b, 12) in
  let n_len = w22_gs_contracts_7aea38_rd_u32(b, 16) in
  w22_gs_contracts_7aea38_buf_eq_at(b, h_off + pos, n_off, n_len) == 1 ? 1 : 0;

/// Returns 1 if buffer slice [h_off, h_len) contains substring [n_off, n_len).
fn buf_has(b:int, h_off:int, h_len:int, n_off:int, n_len:int) -> int =
  (n_len <= 0 || h_len < n_len) ? 0 : (
    let u0 = w22_gs_contracts_7aea38_wr_u32(b, 8, h_off) in
    let u1 = w22_gs_contracts_7aea38_wr_u32(b, 12, n_off) in
    let u2 = w22_gs_contracts_7aea38_wr_u32(b, 16, n_len) in
    iterate(w22_gs_contracts_7aea38_contains_step, (h_len - n_len + 1) + (u0 + u1 + u2) * 0, 0, b)
  );

/// Checks whether slice [h_off, h_len) matches [n_off, n_len) ignoring trailing newline.
fn buf_eq_trim(b:int, h_off:int, h_len:int, n_off:int, n_len:int) -> int =
  let hl = (h_len > 0 && buf_byte(b, h_off + h_len - 1) == 10) ? (h_len - 1) : h_len in
  hl == n_len ? w22_gs_contracts_7aea38_buf_eq_at(b, h_off, n_off, n_len) : 0;

/// Returns 1 if byte c is a lowercase hexadecimal ASCII digit.
fn w22_gs_contracts_7aea38_is_hex_ch(c:int) -> int =
  (c >= 48 && c <= 57) ? 1 : (c >= 97 && c <= 102) ? 1 : 0;

/// Validates one byte in a 64-character hexadecimal digest sequence.
fn w22_gs_contracts_7aea38_hex64_step(acc:int, i:int, b:int) -> int =
  acc == 0 ? 0 : w22_gs_contracts_7aea38_is_hex_ch(buf_byte(b, w22_gs_contracts_7aea38_rd_u32(b, 0) + i));

/// Returns 1 if 64 bytes starting at offset off in buffer b are lowercase hex.
fn w22_gs_contracts_7aea38_is_hex64(b:int, off:int) -> int =
  let u0 = w22_gs_contracts_7aea38_wr_u32(b, 0, off) in
  iterate(w22_gs_contracts_7aea38_hex64_step, 64 + u0 * 0, 1, b);

/// Clears one byte inside the child stdin staging region of buffer b.
fn zero_in_step(acc:int, i:int, b:int) -> int =
  buf_set_byte(b, 256 + i, 0) + acc * 0;

/// Zero-fills the first n bytes of the child stdin staging region in buffer b.
fn zero_in(b:int, n:int) -> int =
  iterate(zero_in_step, n, 0, b);

/// Writes a 64-bit expected result word at index idx in the contract scratch table.
fn w22_gs_contracts_7aea38_set_i64_w(b:int, idx:int, v:int) -> int =
  w22_gs_contracts_7aea38_wr_u64(b, 256 + idx * 8, v);

/// Populates expected 64-bit output words 0 through 3 in buffer b.
fn w22_gs_contracts_7aea38_p03(b:int, w0:int, w1:int, w2:int, w3:int) -> int =
  w22_gs_contracts_7aea38_set_i64_w(b, 0, w0) + w22_gs_contracts_7aea38_set_i64_w(b, 1, w1) + w22_gs_contracts_7aea38_set_i64_w(b, 2, w2) + w22_gs_contracts_7aea38_set_i64_w(b, 3, w3);

/// Populates expected 64-bit output words 4 through 7 in buffer b.
fn w22_gs_contracts_7aea38_p47(b:int, w4:int, w5:int, w6:int, w7:int) -> int =
  w22_gs_contracts_7aea38_set_i64_w(b, 4, w4) + w22_gs_contracts_7aea38_set_i64_w(b, 5, w5) + w22_gs_contracts_7aea38_set_i64_w(b, 6, w6) + w22_gs_contracts_7aea38_set_i64_w(b, 7, w7);

/// Populates expected 64-bit output words 8 through 11 in buffer b.
fn w22_gs_contracts_7aea38_p8b(b:int, w8:int, w9:int, w10:int, w11:int) -> int =
  w22_gs_contracts_7aea38_set_i64_w(b, 8, w8) + w22_gs_contracts_7aea38_set_i64_w(b, 9, w9) + w22_gs_contracts_7aea38_set_i64_w(b, 10, w10) + w22_gs_contracts_7aea38_set_i64_w(b, 11, w11);

/// Populates expected 64-bit output words 12 through 15 in buffer b.
fn w22_gs_contracts_7aea38_pcf(b:int, w12:int, w13:int, w14:int, w15:int) -> int =
  w22_gs_contracts_7aea38_set_i64_w(b, 12, w12) + w22_gs_contracts_7aea38_set_i64_w(b, 13, w13) + w22_gs_contracts_7aea38_set_i64_w(b, 14, w14) + w22_gs_contracts_7aea38_set_i64_w(b, 15, w15);

effect(read, mmap)
/// Reads one chunk from the child stdout pipe into buffer b until EOF or capacity.
fn w22_gs_contracts_7aea38_read_all_step(acc:int, k:int, b:int) -> int =
  let done = acc / 65536 in
  let total = acc % 65536 in
  done == 1 || total >= 4095 ? (65536 + total) : (
    let fd = w22_gs_contracts_7aea38_rd_u32(b, 72) in
    let n = sys_read(fd, b + 4096 + total, 4095 - total) in
    n <= 0 ? (65536 + total) : (total + n)
  );

effect(read)
/// Drains the child stdout pipe into buffer b and returns total bytes read.
fn w22_gs_contracts_7aea38_read_all_pipe(b:int) -> int =
  (iterate(w22_gs_contracts_7aea38_read_all_step, 4096, 0, b)) % 65536;

effect(proc, read, write, close, exit_group, mmap)
/// Spawns a contract target binary via vfork/execve with piped stdin and captures stdout and exit code.
fn w22_gs_contracts_7aea38_run_child(b:int, in_len:int) -> int =
  let p_in = sys_pipe2(b + 64, 0) in
  let p_out = sys_pipe2(b + 72, 0) in
  (p_in != 0 || p_out != 0) ? 0 : (
    let in_r = w22_gs_contracts_7aea38_rd_u32(b, 64) in
    let in_w = w22_gs_contracts_7aea38_rd_u32(b, 68) in
    let out_r = w22_gs_contracts_7aea38_rd_u32(b, 72) in
    let out_w = w22_gs_contracts_7aea38_rd_u32(b, 76) in
    let env0 = w22_gs_contracts_7aea38_wr_u64(b, 240, 0) in
    let pid = sys_fork() in
    pid == 0 ? (
      let d0 = sys_dup2(in_r, 0) in
      let d1 = sys_dup2(out_w, 1) in
      let c0 = sys_close(in_r) in
      let c1 = sys_close(in_w) in
      let c2 = sys_close(out_r) in
      let c3 = sys_close(out_w) in
      let ex = sys_execve(w22_gs_contracts_7aea38_rd_u64(b, 160) + (d0 + d1 + c0 + c1 + c2 + c3 + env0) * 0, b + 160, b + 240) in
      sys_exit(ex < 0 ? 127 : 127)
    ) : pid > 0 ? (
      let c0 = sys_close(in_r) in
      let c1 = sys_close(out_w) in
      let wn = in_len > 0 ? sys_write(in_w, b + 256, in_len) : 0 in
      let c2 = sys_close(in_w) in
      let rn = w22_gs_contracts_7aea38_read_all_pipe(b) in
      let c3 = sys_close(out_r) in
      let wr = sys_wait4(pid, b + 96, 0, 0) in
      let nout = rn > 0 ? rn : 0 in
      let z = buf_set_byte(b, 4096 + nout, 0) in
      let u0 = w22_gs_contracts_7aea38_wr_u32(b, 100, nout) in
      let raw = w22_gs_contracts_7aea38_rd_u32(b, 96) in
      let rc = (raw & 127) == 0 ? ((raw >> 8) & 255) : 128 in
      let u1 = w22_gs_contracts_7aea38_wr_u32(b, 96, rc) in
      (wr > 0 ? 1 : 0) + (c0 + c1 + wn + c2 + c3 + z + u0 + u1) * 0
    ) : (
      let c0 = sys_close(in_r) in
      let c1 = sys_close(in_w) in
      let c2 = sys_close(out_r) in
      let c3 = sys_close(out_w) in
      0 + (c0 + c1 + c2 + c3) * 0
    )
  );

/// Sets child argv array to contain only the executable path at exe_off.
fn w22_gs_contracts_7aea38_set_argv0(b:int, exe_off:int) -> int =
  w22_gs_contracts_7aea38_wr_u64(b, 160, b + exe_off) + w22_gs_contracts_7aea38_wr_u64(b, 168, 0);

/// Sets child argv array to executable path and one argument offset.
fn w22_gs_contracts_7aea38_set_argv1(b:int, exe_off:int, a1_off:int) -> int =
  w22_gs_contracts_7aea38_wr_u64(b, 160, b + exe_off) + w22_gs_contracts_7aea38_wr_u64(b, 168, b + a1_off) + w22_gs_contracts_7aea38_wr_u64(b, 176, 0);

/// Sets child argv array to executable path and two argument offsets.
fn set_argv2(b:int, exe_off:int, a1_off:int, a2_off:int) -> int =
  w22_gs_contracts_7aea38_wr_u64(b, 160, b + exe_off) + w22_gs_contracts_7aea38_wr_u64(b, 168, b + a1_off) + w22_gs_contracts_7aea38_wr_u64(b, 176, b + a2_off) + w22_gs_contracts_7aea38_wr_u64(b, 184, 0);

effect(mmap)
/// Copies the repository root prefix of length rlen to dst_off in buffer b.
fn w22_gs_contracts_7aea38_prep_root(b:int, rlen:int, dst_off:int) -> int =
  bslice_copy_n(b, dst_off, b, 1024, rlen) + buf_set_byte(b, dst_off + rlen, 47) * 0;

effect(openat, close)
/// Returns 1 if the NUL-terminated path p exists and can be opened read-only.
fn w22_gs_contracts_7aea38_file_exists(p:int) -> int =
  let fd = sys_openat(0 - 100, p, 131072, 0) in
  fd >= 0 ? (1 + sys_close(fd) * 0) : 0;

effect(read, mmap)
/// Reads one chunk from an open descriptor to accumulate total file byte length.
fn fsz_step(acc:int, i:int, b:int) -> int =
  w22_gs_contracts_7aea38_rd_u32(b, 116) == 1 ? acc : (
    let fd = w22_gs_contracts_7aea38_rd_u32(b, 108) in
    let n = sys_read(fd, b + 8192, 8192) in
    n <= 0 ? (let d = w22_gs_contracts_7aea38_wr_u32(b, 116, 1) in acc + d * 0) : (acc + n)
  );

effect(openat, read, close, mmap)
/// Returns byte size of file at path p by streaming reads through buffer b, or negative on error.
fn file_size_path(p:int, b:int) -> int =
  let fd = sys_openat(0 - 100, p, 131072, 0) in
  fd < 0 ? 0 : (
    let u0 = w22_gs_contracts_7aea38_wr_u32(b, 108, fd) in
    let u1 = w22_gs_contracts_7aea38_wr_u32(b, 116, 0) in
    let sz = iterate(fsz_step, 1024 + (u0 + u1) * 0, 0, b) in
    let cl = sys_close(fd) in
    sz + cl * 0
  );

/// Writes the SHA256SUMS manifest relative path into buffer b at offset o.
fn p_sums(b:int, o:int) -> int =
  let w0 = w22_gs_contracts_7aea38_wr_u32(b, o + 0, 843139155) in
  let w1 = w22_gs_contracts_7aea38_wr_u32(b, o + 4, 1431516725) in
  let w2 = w22_gs_contracts_7aea38_wr_u32(b, o + 8, 1663980365) in
  let w3 = w22_gs_contracts_7aea38_wr_u32(b, o + 12, 1920233071) in
  let w4 = w22_gs_contracts_7aea38_wr_u32(b, o + 16, 1937007457) in
  let w5 = buf_set_byte(b, o + 20, 0) in
  20 + (w0 + w1 + w2 + w3 + w4 + w5) * 0;

/// Writes the gate 1 JSON stream binary path into buffer b at offset o.
fn p_g1(b:int, o:int) -> int =
  let w0 = w22_gs_contracts_7aea38_wr_u32(b, o + 0, 1702129257) in
  let w1 = w22_gs_contracts_7aea38_wr_u32(b, o + 4, 1952543335) in
  let w2 = w22_gs_contracts_7aea38_wr_u32(b, o + 8, 795766633) in
  let w3 = w22_gs_contracts_7aea38_wr_u32(b, o + 12, 1769234798) in
  let w4 = w22_gs_contracts_7aea38_wr_u32(b, o + 16, 1781359990) in
  let w5 = w22_gs_contracts_7aea38_wr_u32(b, o + 20, 762212211) in
  let w6 = w22_gs_contracts_7aea38_wr_u32(b, o + 24, 1869768058) in
  let w7 = w22_gs_contracts_7aea38_wr_u32(b, o + 28, 1651076141) in
  let w8 = w22_gs_contracts_7aea38_wr_u32(b, o + 32, 1953705827) in
  let w9 = w22_gs_contracts_7aea38_wr_u32(b, o + 36, 1835099506) in
  let w10 = w22_gs_contracts_7aea38_wr_u32(b, o + 40, 1952542255) in
  let w11 = w22_gs_contracts_7aea38_wr_u32(b, o + 44, 1600484969) in
  let w12 = w22_gs_contracts_7aea38_wr_u32(b, o + 48, 1852797802) in
  let w13 = w22_gs_contracts_7aea38_wr_u32(b, o + 52, 1920234335) in
  let w14 = w22_gs_contracts_7aea38_wr_u32(b, o + 56, 778920293) in
  let w15 = w22_gs_contracts_7aea38_wr_u32(b, o + 60, 6712421) in
  63 + (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15) * 0;

/// Writes the gate 2 formula wire binary path into buffer b at offset o.
fn p_g2(b:int, o:int) -> int =
  let w0 = w22_gs_contracts_7aea38_wr_u32(b, o + 0, 1702129257) in
  let w1 = w22_gs_contracts_7aea38_wr_u32(b, o + 4, 1952543335) in
  let w2 = w22_gs_contracts_7aea38_wr_u32(b, o + 8, 795766633) in
  let w3 = w22_gs_contracts_7aea38_wr_u32(b, o + 12, 1769234798) in
  let w4 = w22_gs_contracts_7aea38_wr_u32(b, o + 16, 1781359990) in
  let w5 = w22_gs_contracts_7aea38_wr_u32(b, o + 20, 762212211) in
  let w6 = w22_gs_contracts_7aea38_wr_u32(b, o + 24, 1869768058) in
  let w7 = w22_gs_contracts_7aea38_wr_u32(b, o + 28, 1651076141) in
  let w8 = w22_gs_contracts_7aea38_wr_u32(b, o + 32, 1634611043) in
  let w9 = w22_gs_contracts_7aea38_wr_u32(b, o + 36, 1702259060) in
  let w10 = w22_gs_contracts_7aea38_wr_u32(b, o + 40, 1919903327) in
  let w11 = w22_gs_contracts_7aea38_wr_u32(b, o + 44, 1634497901) in
  let w12 = w22_gs_contracts_7aea38_wr_u32(b, o + 48, 1919514463) in
  let w13 = w22_gs_contracts_7aea38_wr_u32(b, o + 52, 1634164581) in
  let w14 = w22_gs_contracts_7aea38_wr_u32(b, o + 56, 1697539444) in
  let w15 = buf_set_byte(b, o + 60, 108) in
  let w16 = buf_set_byte(b, o + 61, 102) in
  let w17 = buf_set_byte(b, o + 62, 0) in
  62 + (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17) * 0;

/// Writes the gate 3 HTTP/1 wire binary path into buffer b at offset o.
fn p_g3(b:int, o:int) -> int =
  let w0 = w22_gs_contracts_7aea38_wr_u32(b, o + 0, 1702129257) in
  let w1 = w22_gs_contracts_7aea38_wr_u32(b, o + 4, 1952543335) in
  let w2 = w22_gs_contracts_7aea38_wr_u32(b, o + 8, 795766633) in
  let w3 = w22_gs_contracts_7aea38_wr_u32(b, o + 12, 1769234798) in
  let w4 = w22_gs_contracts_7aea38_wr_u32(b, o + 16, 1747805558) in
  let w5 = w22_gs_contracts_7aea38_wr_u32(b, o + 20, 762344564) in
  let w6 = w22_gs_contracts_7aea38_wr_u32(b, o + 24, 1701996919) in
  let w7 = w22_gs_contracts_7aea38_wr_u32(b, o + 28, 1919253037) in
  let w8 = w22_gs_contracts_7aea38_wr_u32(b, o + 32, 1768697199) in
  let w9 = w22_gs_contracts_7aea38_wr_u32(b, o + 36, 1731158882) in
  let w10 = w22_gs_contracts_7aea38_wr_u32(b, o + 40, 1952997235) in
  let w11 = w22_gs_contracts_7aea38_wr_u32(b, o + 44, 1597075572) in
  let w12 = w22_gs_contracts_7aea38_wr_u32(b, o + 48, 1701996919) in
  let w13 = w22_gs_contracts_7aea38_wr_u32(b, o + 52, 1685021535) in
  let w14 = w22_gs_contracts_7aea38_wr_u32(b, o + 56, 1697538917) in
  let w15 = buf_set_byte(b, o + 60, 108) in
  let w16 = buf_set_byte(b, o + 61, 102) in
  let w17 = buf_set_byte(b, o + 62, 0) in
  62 + (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17) * 0;

/// Writes the gate 4 extra suite binary path into buffer b at offset o.
fn p_g4(b:int, o:int) -> int =
  let w0 = w22_gs_contracts_7aea38_wr_u32(b, o + 0, 1702129257) in
  let w1 = w22_gs_contracts_7aea38_wr_u32(b, o + 4, 1952543335) in
  let w2 = w22_gs_contracts_7aea38_wr_u32(b, o + 8, 795766633) in
  let w3 = w22_gs_contracts_7aea38_wr_u32(b, o + 12, 1769234798) in
  let w4 = w22_gs_contracts_7aea38_wr_u32(b, o + 16, 1697473910) in
  let w5 = w22_gs_contracts_7aea38_wr_u32(b, o + 20, 1634890872) in
  let w6 = w22_gs_contracts_7aea38_wr_u32(b, o + 24, 1919253037) in
  let w7 = w22_gs_contracts_7aea38_wr_u32(b, o + 28, 1768697199) in
  let w8 = w22_gs_contracts_7aea38_wr_u32(b, o + 32, 1731158882) in
  let w9 = w22_gs_contracts_7aea38_wr_u32(b, o + 36, 795178081) in
  let w10 = w22_gs_contracts_7aea38_wr_u32(b, o + 40, 1769234798) in
  let w11 = w22_gs_contracts_7aea38_wr_u32(b, o + 44, 1700750710) in
  let w12 = w22_gs_contracts_7aea38_wr_u32(b, o + 48, 1634890872) in
  let w13 = w22_gs_contracts_7aea38_wr_u32(b, o + 52, 1769304927) in
  let w14 = w22_gs_contracts_7aea38_wr_u32(b, o + 56, 1734305140) in
  let w15 = w22_gs_contracts_7aea38_wr_u32(b, o + 60, 778400865) in
  let w16 = w22_gs_contracts_7aea38_wr_u32(b, o + 64, 6712421) in
  67 + (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16) * 0;

/// Writes the gate 4 companion binary path into buffer b at offset o.
fn p_g4d(b:int, o:int) -> int =
  let w0 = w22_gs_contracts_7aea38_wr_u32(b, o + 0, 1702129257) in
  let w1 = w22_gs_contracts_7aea38_wr_u32(b, o + 4, 1952543335) in
  let w2 = w22_gs_contracts_7aea38_wr_u32(b, o + 8, 795766633) in
  let w3 = w22_gs_contracts_7aea38_wr_u32(b, o + 12, 1769234798) in
  let w4 = w22_gs_contracts_7aea38_wr_u32(b, o + 16, 1697473910) in
  let w5 = w22_gs_contracts_7aea38_wr_u32(b, o + 20, 1634890872) in
  let w6 = w22_gs_contracts_7aea38_wr_u32(b, o + 24, 1919253037) in
  let w7 = w22_gs_contracts_7aea38_wr_u32(b, o + 28, 1768697199) in
  let w8 = buf_set_byte(b, o + 32, 98) in
  let w9 = buf_set_byte(b, o + 33, 99) in
  let w10 = buf_set_byte(b, o + 34, 0) in
  34 + (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10) * 0;

/// Writes the gate 5 subsystems binary path into buffer b at offset o.
fn p_g5(b:int, o:int) -> int =
  let w0 = w22_gs_contracts_7aea38_wr_u32(b, o + 0, 1702129257) in
  let w1 = w22_gs_contracts_7aea38_wr_u32(b, o + 4, 1952543335) in
  let w2 = w22_gs_contracts_7aea38_wr_u32(b, o + 8, 795766633) in
  let w3 = w22_gs_contracts_7aea38_wr_u32(b, o + 12, 1769234798) in
  let w4 = w22_gs_contracts_7aea38_wr_u32(b, o + 16, 1932354934) in
  let w5 = w22_gs_contracts_7aea38_wr_u32(b, o + 20, 2037604981) in
  let w6 = w22_gs_contracts_7aea38_wr_u32(b, o + 24, 1835365491) in
  let w7 = w22_gs_contracts_7aea38_wr_u32(b, o + 28, 1702505843) in
  let w8 = w22_gs_contracts_7aea38_wr_u32(b, o + 32, 1814916978) in
  let w9 = w22_gs_contracts_7aea38_wr_u32(b, o + 36, 795042409) in
  let w10 = w22_gs_contracts_7aea38_wr_u32(b, o + 40, 1702125927) in
  let w11 = w22_gs_contracts_7aea38_wr_u32(b, o + 44, 1952542255) in
  let w12 = w22_gs_contracts_7aea38_wr_u32(b, o + 48, 1600484969) in
  let w13 = w22_gs_contracts_7aea38_wr_u32(b, o + 52, 1935832435) in
  let w14 = w22_gs_contracts_7aea38_wr_u32(b, o + 56, 1702130553) in
  let w15 = w22_gs_contracts_7aea38_wr_u32(b, o + 60, 1935635309) in
  let w16 = w22_gs_contracts_7aea38_wr_u32(b, o + 64, 1702127989) in
  let w17 = w22_gs_contracts_7aea38_wr_u32(b, o + 68, 1952540511) in
  let w18 = w22_gs_contracts_7aea38_wr_u32(b, o + 72, 1818570341) in
  let w19 = buf_set_byte(b, o + 76, 102) in
  let w20 = buf_set_byte(b, o + 77, 0) in
  77 + (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20) * 0;

/// Writes the gate 6 DNS binary path into buffer b at offset o.
fn p_g6(b:int, o:int) -> int =
  let w0 = w22_gs_contracts_7aea38_wr_u32(b, o + 0, 1702129257) in
  let w1 = w22_gs_contracts_7aea38_wr_u32(b, o + 4, 1952543335) in
  let w2 = w22_gs_contracts_7aea38_wr_u32(b, o + 8, 795766633) in
  let w3 = w22_gs_contracts_7aea38_wr_u32(b, o + 12, 1769234798) in
  let w4 = w22_gs_contracts_7aea38_wr_u32(b, o + 16, 1680696694) in
  let w5 = w22_gs_contracts_7aea38_wr_u32(b, o + 20, 2049799022) in
  let w6 = w22_gs_contracts_7aea38_wr_u32(b, o + 24, 762278501) in
  let w7 = w22_gs_contracts_7aea38_wr_u32(b, o + 28, 1667393900) in
  let w8 = w22_gs_contracts_7aea38_wr_u32(b, o + 32, 1952542255) in
  let w9 = w22_gs_contracts_7aea38_wr_u32(b, o + 36, 1600484969) in
  let w10 = w22_gs_contracts_7aea38_wr_u32(b, o + 40, 1601400420) in
  let w11 = w22_gs_contracts_7aea38_wr_u32(b, o + 44, 1953394531) in
  let w12 = w22_gs_contracts_7aea38_wr_u32(b, o + 48, 1952670066) in
  let w13 = w22_gs_contracts_7aea38_wr_u32(b, o + 52, 1952540511) in
  let w14 = w22_gs_contracts_7aea38_wr_u32(b, o + 56, 1818570341) in
  let w15 = buf_set_byte(b, o + 60, 102) in
  let w16 = buf_set_byte(b, o + 61, 0) in
  61 + (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16) * 0;

/// Writes the gate 7 storage binary path into buffer b at offset o.
fn p_g7(b:int, o:int) -> int =
  let w0 = w22_gs_contracts_7aea38_wr_u32(b, o + 0, 1702129257) in
  let w1 = w22_gs_contracts_7aea38_wr_u32(b, o + 4, 1952543335) in
  let w2 = w22_gs_contracts_7aea38_wr_u32(b, o + 8, 795766633) in
  let w3 = w22_gs_contracts_7aea38_wr_u32(b, o + 12, 1769234798) in
  let w4 = w22_gs_contracts_7aea38_wr_u32(b, o + 16, 1932354934) in
  let w5 = w22_gs_contracts_7aea38_wr_u32(b, o + 20, 1634889588) in
  let w6 = w22_gs_contracts_7aea38_wr_u32(b, o + 24, 2049795431) in
  let w7 = w22_gs_contracts_7aea38_wr_u32(b, o + 28, 762278501) in
  let w8 = w22_gs_contracts_7aea38_wr_u32(b, o + 32, 1667393900) in
  let w9 = w22_gs_contracts_7aea38_wr_u32(b, o + 36, 1952542255) in
  let w10 = w22_gs_contracts_7aea38_wr_u32(b, o + 40, 1600484969) in
  let w11 = w22_gs_contracts_7aea38_wr_u32(b, o + 44, 1919906931) in
  let w12 = w22_gs_contracts_7aea38_wr_u32(b, o + 48, 1600481121) in
  let w13 = w22_gs_contracts_7aea38_wr_u32(b, o + 52, 1953394531) in
  let w14 = w22_gs_contracts_7aea38_wr_u32(b, o + 56, 1952670066) in
  let w15 = w22_gs_contracts_7aea38_wr_u32(b, o + 60, 1952540511) in
  let w16 = w22_gs_contracts_7aea38_wr_u32(b, o + 64, 1818570341) in
  let w17 = buf_set_byte(b, o + 68, 102) in
  let w18 = buf_set_byte(b, o + 69, 0) in
  69 + (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18) * 0;

/// Writes the gate 8 HTTP/IPv6/WS binary path into buffer b at offset o.
fn p_g8(b:int, o:int) -> int =
  let w0 = w22_gs_contracts_7aea38_wr_u32(b, o + 0, 1702129257) in
  let w1 = w22_gs_contracts_7aea38_wr_u32(b, o + 4, 1952543335) in
  let w2 = w22_gs_contracts_7aea38_wr_u32(b, o + 8, 795766633) in
  let w3 = w22_gs_contracts_7aea38_wr_u32(b, o + 12, 1769234798) in
  let w4 = w22_gs_contracts_7aea38_wr_u32(b, o + 16, 1747805558) in
  let w5 = w22_gs_contracts_7aea38_wr_u32(b, o + 20, 762344564) in
  let w6 = w22_gs_contracts_7aea38_wr_u32(b, o + 24, 913731689) in
  let w7 = w22_gs_contracts_7aea38_wr_u32(b, o + 28, 1919253037) in
  let w8 = w22_gs_contracts_7aea38_wr_u32(b, o + 32, 1768697199) in
  let w9 = w22_gs_contracts_7aea38_wr_u32(b, o + 36, 1731158882) in
  let w10 = w22_gs_contracts_7aea38_wr_u32(b, o + 40, 1952997235) in
  let w11 = w22_gs_contracts_7aea38_wr_u32(b, o + 44, 1767862388) in
  let w12 = w22_gs_contracts_7aea38_wr_u32(b, o + 48, 1597404784) in
  let w13 = w22_gs_contracts_7aea38_wr_u32(b, o + 52, 1667199863) in
  let w14 = w22_gs_contracts_7aea38_wr_u32(b, o + 56, 1920233071) in
  let w15 = w22_gs_contracts_7aea38_wr_u32(b, o + 60, 1601463137) in
  let w16 = w22_gs_contracts_7aea38_wr_u32(b, o + 64, 1702125927) in
  let w17 = w22_gs_contracts_7aea38_wr_u32(b, o + 68, 1718379822) in
  let w18 = buf_set_byte(b, o + 72, 0) in
  72 + (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18) * 0;

/// Writes the gate 9 verify suite binary path into buffer b at offset o.
fn p_g9(b:int, o:int) -> int =
  let w0 = w22_gs_contracts_7aea38_wr_u32(b, o + 0, 1702129257) in
  let w1 = w22_gs_contracts_7aea38_wr_u32(b, o + 4, 1952543335) in
  let w2 = w22_gs_contracts_7aea38_wr_u32(b, o + 8, 795766633) in
  let w3 = w22_gs_contracts_7aea38_wr_u32(b, o + 12, 1769234798) in
  let w4 = w22_gs_contracts_7aea38_wr_u32(b, o + 16, 1982686582) in
  let w5 = w22_gs_contracts_7aea38_wr_u32(b, o + 20, 1718186597) in
  let w6 = w22_gs_contracts_7aea38_wr_u32(b, o + 24, 1970482553) in
  let w7 = w22_gs_contracts_7aea38_wr_u32(b, o + 28, 761623657) in
  let w8 = w22_gs_contracts_7aea38_wr_u32(b, o + 32, 1869768058) in
  let w9 = w22_gs_contracts_7aea38_wr_u32(b, o + 36, 1651076141) in
  let w10 = w22_gs_contracts_7aea38_wr_u32(b, o + 40, 1936142179) in
  let w11 = w22_gs_contracts_7aea38_wr_u32(b, o + 44, 1919252063) in
  let w12 = w22_gs_contracts_7aea38_wr_u32(b, o + 48, 1601791593) in
  let w13 = w22_gs_contracts_7aea38_wr_u32(b, o + 52, 1953068403) in
  let w14 = w22_gs_contracts_7aea38_wr_u32(b, o + 56, 1868783461) in
  let w15 = w22_gs_contracts_7aea38_wr_u32(b, o + 60, 1634890862) in
  let w16 = w22_gs_contracts_7aea38_wr_u32(b, o + 64, 1734308963) in
  let w17 = w22_gs_contracts_7aea38_wr_u32(b, o + 68, 778400865) in
  let w18 = w22_gs_contracts_7aea38_wr_u32(b, o + 72, 6712421) in
  75 + (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18) * 0;

/// Writes the gate 10 crypto binary path into buffer b at offset o.
fn p_g10(b:int, o:int) -> int =
  let w0 = w22_gs_contracts_7aea38_wr_u32(b, o + 0, 1702129257) in
  let w1 = w22_gs_contracts_7aea38_wr_u32(b, o + 4, 1952543335) in
  let w2 = w22_gs_contracts_7aea38_wr_u32(b, o + 8, 795766633) in
  let w3 = w22_gs_contracts_7aea38_wr_u32(b, o + 12, 1769234798) in
  let w4 = w22_gs_contracts_7aea38_wr_u32(b, o + 16, 1663919478) in
  let w5 = w22_gs_contracts_7aea38_wr_u32(b, o + 20, 1953528178) in
  let w6 = w22_gs_contracts_7aea38_wr_u32(b, o + 24, 1702505839) in
  let w7 = w22_gs_contracts_7aea38_wr_u32(b, o + 28, 1814916978) in
  let w8 = w22_gs_contracts_7aea38_wr_u32(b, o + 32, 795042409) in
  let w9 = w22_gs_contracts_7aea38_wr_u32(b, o + 36, 1769234798) in
  let w10 = w22_gs_contracts_7aea38_wr_u32(b, o + 40, 1667196278) in
  let w11 = w22_gs_contracts_7aea38_wr_u32(b, o + 44, 1953528178) in
  let w12 = w22_gs_contracts_7aea38_wr_u32(b, o + 48, 1868783471) in
  let w13 = w22_gs_contracts_7aea38_wr_u32(b, o + 52, 1634890862) in
  let w14 = w22_gs_contracts_7aea38_wr_u32(b, o + 56, 1734308963) in
  let w15 = w22_gs_contracts_7aea38_wr_u32(b, o + 60, 778400865) in
  let w16 = w22_gs_contracts_7aea38_wr_u32(b, o + 64, 6712421) in
  67 + (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16) * 0;

/// Writes the stage S1 source-inventory-builder path into buffer b at offset o.
fn p_s1(b:int, o:int) -> int =
  let w0 = w22_gs_contracts_7aea38_wr_u32(b, o + 0, 1718379891) in
  let w1 = w22_gs_contracts_7aea38_wr_u32(b, o + 4, 1953722216) in
  let w2 = w22_gs_contracts_7aea38_wr_u32(b, o + 8, 1920299053) in
  let w3 = w22_gs_contracts_7aea38_wr_u32(b, o + 12, 1936141669) in
  let w4 = w22_gs_contracts_7aea38_wr_u32(b, o + 16, 1852139311) in
  let w5 = w22_gs_contracts_7aea38_wr_u32(b, o + 20, 1952542255) in
  let w6 = w22_gs_contracts_7aea38_wr_u32(b, o + 24, 761624169) in
  let w7 = w22_gs_contracts_7aea38_wr_u32(b, o + 28, 1920298867) in
  let w8 = w22_gs_contracts_7aea38_wr_u32(b, o + 32, 1764582755) in
  let w9 = w22_gs_contracts_7aea38_wr_u32(b, o + 36, 1852143214) in
  let w10 = w22_gs_contracts_7aea38_wr_u32(b, o + 40, 2037542772) in
  let w11 = w22_gs_contracts_7aea38_wr_u32(b, o + 44, 1769300525) in
  let w12 = w22_gs_contracts_7aea38_wr_u32(b, o + 48, 1919247468) in
  let w13 = w22_gs_contracts_7aea38_wr_u32(b, o + 52, 1852402733) in
  let w14 = w22_gs_contracts_7aea38_wr_u32(b, o + 56, 1697544309) in
  let w15 = buf_set_byte(b, o + 60, 108) in
  let w16 = buf_set_byte(b, o + 61, 102) in
  let w17 = buf_set_byte(b, o + 62, 0) in
  62 + (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17) * 0;

/// Writes the stage S2 AST/check compiler path into buffer b at offset o.
fn p_s2(b:int, o:int) -> int =
  let w0 = w22_gs_contracts_7aea38_wr_u32(b, o + 0, 1718379891) in
  let w1 = w22_gs_contracts_7aea38_wr_u32(b, o + 4, 1953722216) in
  let w2 = w22_gs_contracts_7aea38_wr_u32(b, o + 8, 1920299053) in
  let w3 = w22_gs_contracts_7aea38_wr_u32(b, o + 12, 1936141669) in
  let w4 = w22_gs_contracts_7aea38_wr_u32(b, o + 16, 1852139311) in
  let w5 = w22_gs_contracts_7aea38_wr_u32(b, o + 20, 1952542255) in
  let w6 = w22_gs_contracts_7aea38_wr_u32(b, o + 24, 761624169) in
  let w7 = w22_gs_contracts_7aea38_wr_u32(b, o + 28, 1920298867) in
  let w8 = w22_gs_contracts_7aea38_wr_u32(b, o + 32, 1764582755) in
  let w9 = w22_gs_contracts_7aea38_wr_u32(b, o + 36, 1852143214) in
  let w10 = w22_gs_contracts_7aea38_wr_u32(b, o + 40, 2037542772) in
  let w11 = w22_gs_contracts_7aea38_wr_u32(b, o + 44, 1936028205) in
  let w12 = w22_gs_contracts_7aea38_wr_u32(b, o + 48, 1702259823) in
  let w13 = w22_gs_contracts_7aea38_wr_u32(b, o + 52, 1768697202) in
  let w14 = w22_gs_contracts_7aea38_wr_u32(b, o + 56, 779646318) in
  let w15 = w22_gs_contracts_7aea38_wr_u32(b, o + 60, 6712421) in
  63 + (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15) * 0;

/// Writes the stage S3 lowering compiler path into buffer b at offset o.
fn p_s3(b:int, o:int) -> int =
  let w0 = w22_gs_contracts_7aea38_wr_u32(b, o + 0, 1718379891) in
  let w1 = w22_gs_contracts_7aea38_wr_u32(b, o + 4, 1953722216) in
  let w2 = w22_gs_contracts_7aea38_wr_u32(b, o + 8, 1920299053) in
  let w3 = w22_gs_contracts_7aea38_wr_u32(b, o + 12, 1936141669) in
  let w4 = w22_gs_contracts_7aea38_wr_u32(b, o + 16, 1852139311) in
  let w5 = w22_gs_contracts_7aea38_wr_u32(b, o + 20, 1952542255) in
  let w6 = w22_gs_contracts_7aea38_wr_u32(b, o + 24, 761624169) in
  let w7 = w22_gs_contracts_7aea38_wr_u32(b, o + 28, 1868785010) in
  let w8 = w22_gs_contracts_7aea38_wr_u32(b, o + 32, 1882023026) in
  let w9 = w22_gs_contracts_7aea38_wr_u32(b, o + 36, 1701474162) in
  let w10 = w22_gs_contracts_7aea38_wr_u32(b, o + 40, 1919906915) in
  let w11 = w22_gs_contracts_7aea38_wr_u32(b, o + 44, 1852402733) in
  let w12 = w22_gs_contracts_7aea38_wr_u32(b, o + 48, 1697544309) in
  let w13 = buf_set_byte(b, o + 52, 108) in
  let w14 = buf_set_byte(b, o + 53, 102) in
  let w15 = buf_set_byte(b, o + 54, 0) in
  54 + (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15) * 0;

/// Writes the stage S4 codegen compiler path into buffer b at offset o.
fn p_s4(b:int, o:int) -> int =
  let w0 = w22_gs_contracts_7aea38_wr_u32(b, o + 0, 1718379891) in
  let w1 = w22_gs_contracts_7aea38_wr_u32(b, o + 4, 1953722216) in
  let w2 = w22_gs_contracts_7aea38_wr_u32(b, o + 8, 1920299053) in
  let w3 = w22_gs_contracts_7aea38_wr_u32(b, o + 12, 1936141669) in
  let w4 = w22_gs_contracts_7aea38_wr_u32(b, o + 16, 1852139311) in
  let w5 = w22_gs_contracts_7aea38_wr_u32(b, o + 20, 1952542255) in
  let w6 = w22_gs_contracts_7aea38_wr_u32(b, o + 24, 761624169) in
  let w7 = w22_gs_contracts_7aea38_wr_u32(b, o + 28, 1868785010) in
  let w8 = w22_gs_contracts_7aea38_wr_u32(b, o + 32, 1697473650) in
  let w9 = w22_gs_contracts_7aea38_wr_u32(b, o + 36, 1953786221) in
  let w10 = w22_gs_contracts_7aea38_wr_u32(b, o + 40, 1814917733) in
  let w11 = w22_gs_contracts_7aea38_wr_u32(b, o + 44, 2020961897) in
  let w12 = w22_gs_contracts_7aea38_wr_u32(b, o + 48, 1718379822) in
  let w13 = buf_set_byte(b, o + 52, 0) in
  52 + (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13) * 0;

/// Writes the stage S5 ELF linker path into buffer b at offset o.
fn p_s5(b:int, o:int) -> int =
  let w0 = w22_gs_contracts_7aea38_wr_u32(b, o + 0, 1718379891) in
  let w1 = w22_gs_contracts_7aea38_wr_u32(b, o + 4, 1953722216) in
  let w2 = w22_gs_contracts_7aea38_wr_u32(b, o + 8, 1920299053) in
  let w3 = w22_gs_contracts_7aea38_wr_u32(b, o + 12, 1936141669) in
  let w4 = w22_gs_contracts_7aea38_wr_u32(b, o + 16, 1852139311) in
  let w5 = w22_gs_contracts_7aea38_wr_u32(b, o + 20, 1952542255) in
  let w6 = w22_gs_contracts_7aea38_wr_u32(b, o + 24, 761624169) in
  let w7 = w22_gs_contracts_7aea38_wr_u32(b, o + 28, 1868785010) in
  let w8 = w22_gs_contracts_7aea38_wr_u32(b, o + 32, 1697473650) in
  let w9 = w22_gs_contracts_7aea38_wr_u32(b, o + 36, 1814914668) in
  let w10 = w22_gs_contracts_7aea38_wr_u32(b, o + 40, 1701539433) in
  let w11 = w22_gs_contracts_7aea38_wr_u32(b, o + 44, 1768697202) in
  let w12 = w22_gs_contracts_7aea38_wr_u32(b, o + 48, 779646318) in
  let w13 = w22_gs_contracts_7aea38_wr_u32(b, o + 52, 6712421) in
  55 + (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13) * 0;

/// Writes the --selftest CLI flag string into buffer b at offset o.
fn w22_gs_contracts_7aea38_a_st_flag(b:int, o:int) -> int =
  let w0 = w22_gs_contracts_7aea38_wr_u32(b, o + 0, 1702047021) in
  let w1 = w22_gs_contracts_7aea38_wr_u32(b, o + 4, 1949132396) in
  let w2 = w22_gs_contracts_7aea38_wr_u32(b, o + 8, 7631717) in
  11 + (w0 + w1 + w2) * 0;

/// Writes the selftest subcommand argument into buffer b at offset o.
fn a_selftest(b:int, o:int) -> int =
  let w0 = w22_gs_contracts_7aea38_wr_u32(b, o + 0, 1702047021) in
  let w1 = w22_gs_contracts_7aea38_wr_u32(b, o + 4, 1702127212) in
  let w2 = buf_set_byte(b, o + 8, 115) in
  let w3 = buf_set_byte(b, o + 9, 116) in
  let w4 = buf_set_byte(b, o + 10, 0) in
  10 + (w0 + w1 + w2 + w3 + w4) * 0;

/// Writes the ndjson mode argument into buffer b at offset o.
fn a_ndjson(b:int, o:int) -> int =
  let w0 = w22_gs_contracts_7aea38_wr_u32(b, o + 0, 1684942125) in
  let w1 = w22_gs_contracts_7aea38_wr_u32(b, o + 4, 1852797802) in
  let w2 = buf_set_byte(b, o + 8, 0) in
  8 + (w0 + w1 + w2) * 0;

/// Writes the verify-all mode argument into buffer b at offset o.
fn a_verall(b:int, o:int) -> int =
  let w0 = w22_gs_contracts_7aea38_wr_u32(b, o + 0, 1702243629) in
  let w1 = w22_gs_contracts_7aea38_wr_u32(b, o + 4, 2036754802) in
  let w2 = w22_gs_contracts_7aea38_wr_u32(b, o + 8, 1819042093) in
  let w3 = buf_set_byte(b, o + 12, 0) in
  12 + (w0 + w1 + w2 + w3) * 0;

/// Writes the parse-http1 mode argument into buffer b at offset o.
fn a_parse_h1(b:int, o:int) -> int =
  let w0 = w22_gs_contracts_7aea38_wr_u32(b, o + 0, 1936875888) in
  let w1 = w22_gs_contracts_7aea38_wr_u32(b, o + 4, 1952984421) in
  let w2 = w22_gs_contracts_7aea38_wr_u32(b, o + 8, 3240052) in
  11 + (w0 + w1 + w2) * 0;

/// Writes the base64-encode mode argument into buffer b at offset o.
fn a_b64enc(b:int, o:int) -> int =
  let w0 = w22_gs_contracts_7aea38_wr_u32(b, o + 0, 1966356066) in
  let w1 = w22_gs_contracts_7aea38_wr_u32(b, o + 4, 1697475698) in
  let w2 = w22_gs_contracts_7aea38_wr_u32(b, o + 8, 1685021550) in
  let w3 = buf_set_byte(b, o + 12, 101) in
  let w4 = buf_set_byte(b, o + 13, 0) in
  13 + (w0 + w1 + w2 + w3 + w4) * 0;

/// Writes the base64-decode mode argument into buffer b at offset o.
fn a_b64dec(b:int, o:int) -> int =
  let w0 = w22_gs_contracts_7aea38_wr_u32(b, o + 0, 1966356066) in
  let w1 = w22_gs_contracts_7aea38_wr_u32(b, o + 4, 1680698482) in
  let w2 = w22_gs_contracts_7aea38_wr_u32(b, o + 8, 1685021541) in
  let w3 = buf_set_byte(b, o + 12, 101) in
  let w4 = buf_set_byte(b, o + 13, 0) in
  13 + (w0 + w1 + w2 + w3 + w4) * 0;

/// Writes the sha256 mode argument into buffer b at offset o.
fn a_sha256(b:int, o:int) -> int =
  let w0 = w22_gs_contracts_7aea38_wr_u32(b, o + 0, 1752378669) in
  let w1 = w22_gs_contracts_7aea38_wr_u32(b, o + 4, 909455969) in
  let w2 = buf_set_byte(b, o + 8, 0) in
  8 + (w0 + w1 + w2) * 0;

/// Writes the sha3 mode argument into buffer b at offset o.
fn a_sha3(b:int, o:int) -> int =
  let w0 = w22_gs_contracts_7aea38_wr_u32(b, o + 0, 1752378669) in
  let w1 = w22_gs_contracts_7aea38_wr_u32(b, o + 4, 841823073) in
  let w2 = buf_set_byte(b, o + 8, 53) in
  let w3 = buf_set_byte(b, o + 9, 54) in
  let w4 = buf_set_byte(b, o + 10, 0) in
  10 + (w0 + w1 + w2 + w3 + w4) * 0;

/// Writes the inventory mode argument into buffer b at offset o.
fn a_inv(b:int, o:int) -> int =
  let w0 = w22_gs_contracts_7aea38_wr_u32(b, o + 0, 1852386605) in
  let w1 = w22_gs_contracts_7aea38_wr_u32(b, o + 4, 1768710518) in
  let w2 = buf_set_byte(b, o + 8, 100) in
  let w3 = buf_set_byte(b, o + 9, 0) in
  9 + (w0 + w1 + w2 + w3) * 0;

/// Writes the first valid JSON input fixture for gate 1 into buffer b at offset o.
fn in_g1_1(b:int, o:int) -> int =
  let w0 = w22_gs_contracts_7aea38_wr_u32(b, o + 0, 1802445435) in
  let w1 = w22_gs_contracts_7aea38_wr_u32(b, o + 4, 1920219682) in
  let w2 = w22_gs_contracts_7aea38_wr_u32(b, o + 8, 573334901) in
  let w3 = w22_gs_contracts_7aea38_wr_u32(b, o + 12, 876225134) in
  let w4 = buf_set_byte(b, o + 16, 50) in
  let w5 = buf_set_byte(b, o + 17, 125) in
  let w6 = buf_set_byte(b, o + 18, 0) in
  18 + (w0 + w1 + w2 + w3 + w4 + w5 + w6) * 0;

/// Writes the second valid JSON input fixture for gate 1 into buffer b at offset o.
fn in_g1_2(b:int, o:int) -> int =
  let w0 = w22_gs_contracts_7aea38_wr_u32(b, o + 0, 1684611707) in
  let w1 = w22_gs_contracts_7aea38_wr_u32(b, o + 4, 2100378146) in
  let w2 = w22_gs_contracts_7aea38_wr_u32(b, o + 8, 538970634) in
  let w3 = w22_gs_contracts_7aea38_wr_u32(b, o + 12, 1684611707) in
  let w4 = w22_gs_contracts_7aea38_wr_u32(b, o + 16, 741489186) in
  let w5 = w22_gs_contracts_7aea38_wr_u32(b, o + 20, 1920098594) in
  let w6 = w22_gs_contracts_7aea38_wr_u32(b, o + 24, 1952135714) in
  let w7 = w22_gs_contracts_7aea38_wr_u32(b, o + 28, 744846706) in
  let w8 = w22_gs_contracts_7aea38_wr_u32(b, o + 32, 1936482662) in
  let w9 = w22_gs_contracts_7aea38_wr_u32(b, o + 36, 1970154597) in
  let w10 = w22_gs_contracts_7aea38_wr_u32(b, o + 40, 2103274604) in
  let w11 = w22_gs_contracts_7aea38_wr_u32(b, o + 44, 1953702410) in
  let w12 = w22_gs_contracts_7aea38_wr_u32(b, o + 48, 664178) in
  51 + (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12) * 0;

/// Writes the malformed JSON negative fixture for gate 1 into buffer b at offset o.
fn in_g1_bad(b:int, o:int) -> int =
  let w0 = w22_gs_contracts_7aea38_wr_u32(b, o + 0, 1633821307) in
  let w1 = w22_gs_contracts_7aea38_wr_u32(b, o + 4, 3809892) in
  7 + (w0 + w1) * 0;

/// Writes the sample HTTP/1.1 request fixture into buffer b at offset o.
fn in_h1(b:int, o:int) -> int =
  let w0 = w22_gs_contracts_7aea38_wr_u32(b, o + 0, 1414745936) in
  let w1 = w22_gs_contracts_7aea38_wr_u32(b, o + 4, 1210068768) in
  let w2 = w22_gs_contracts_7aea38_wr_u32(b, o + 8, 793793620) in
  let w3 = w22_gs_contracts_7aea38_wr_u32(b, o + 12, 221326897) in
  let w4 = w22_gs_contracts_7aea38_wr_u32(b, o + 16, 1936672778) in
  let w5 = w22_gs_contracts_7aea38_wr_u32(b, o + 20, 2015378036) in
  let w6 = w22_gs_contracts_7aea38_wr_u32(b, o + 24, 1866664461) in
  let w7 = w22_gs_contracts_7aea38_wr_u32(b, o + 28, 1852142702) in
  let w8 = w22_gs_contracts_7aea38_wr_u32(b, o + 32, 1699491188) in
  let w9 = w22_gs_contracts_7aea38_wr_u32(b, o + 36, 1752459118) in
  let w10 = w22_gs_contracts_7aea38_wr_u32(b, o + 40, 221388858) in
  let w11 = w22_gs_contracts_7aea38_wr_u32(b, o + 44, 1745489162) in
  let w12 = buf_set_byte(b, o + 48, 105) in
  let w13 = buf_set_byte(b, o + 49, 0) in
  49 + (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13) * 0;

/// Writes the sample pure-GS snippet fixture into buffer b at offset o.
fn in_gs(b:int, o:int) -> int =
  let w0 = buf_set_byte(b, o + 0, 71) in
  let w1 = buf_set_byte(b, o + 1, 83) in
  let w2 = buf_set_byte(b, o + 2, 0) in
  2 + (w0 + w1 + w2) * 0;

/// Writes the formula wire input fixture into buffer b at offset o.
fn in_r1m(b:int, o:int) -> int =
  let w0 = w22_gs_contracts_7aea38_wr_u32(b, o + 0, 5058898) in
  3 + (w0) * 0;

/// Writes the short ASCII input fixture "ab" into buffer b at offset o.
fn in_ab(b:int, o:int) -> int =
  let w0 = buf_set_byte(b, o + 0, 65) in
  let w1 = buf_set_byte(b, o + 1, 66) in
  let w2 = buf_set_byte(b, o + 2, 0) in
  2 + (w0 + w1 + w2) * 0;

/// Writes the canonical ASCII input fixture "abc" into buffer b at offset o.
fn in_abc(b:int, o:int) -> int =
  let w0 = w22_gs_contracts_7aea38_wr_u32(b, o + 0, 6513249) in
  3 + (w0) * 0;

/// Writes the sample DNS packet input fixture into buffer b at offset o.
fn in_dns(b:int, o:int) -> int =
  let w0 = w22_gs_contracts_7aea38_wr_u32(b, o + 0, 78866) in
  let w1 = w22_gs_contracts_7aea38_wr_u32(b, o + 4, 256) in
  let w2 = w22_gs_contracts_7aea38_wr_u32(b, o + 8, 0) in
  let w3 = w22_gs_contracts_7aea38_wr_u32(b, o + 12, 1635280135) in
  let w4 = w22_gs_contracts_7aea38_wr_u32(b, o + 16, 1701605485) in
  let w5 = w22_gs_contracts_7aea38_wr_u32(b, o + 20, 1836016387) in
  let w6 = w22_gs_contracts_7aea38_wr_u32(b, o + 24, 65536) in
  let w7 = buf_set_byte(b, o + 28, 1) in
  let w8 = buf_set_byte(b, o + 29, 0) in
  29 + (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8) * 0;

/// Writes the sample storage protocol input fixture into buffer b at offset o.
fn in_gsrp(b:int, o:int) -> int =
  let w0 = w22_gs_contracts_7aea38_wr_u32(b, o + 0, 1347572551) in
  let w1 = w22_gs_contracts_7aea38_wr_u32(b, o + 4, 1) in
  let w2 = w22_gs_contracts_7aea38_wr_u32(b, o + 8, 0) in
  let w3 = w22_gs_contracts_7aea38_wr_u32(b, o + 12, 256) in
  let w4 = w22_gs_contracts_7aea38_wr_u32(b, o + 16, 0) in
  let w5 = w22_gs_contracts_7aea38_wr_u32(b, o + 20, 4022250974) in
  let w6 = buf_set_byte(b, o + 24, 0) in
  24 + (w0 + w1 + w2 + w3 + w4 + w5 + w6) * 0;

/// Writes the expected "ok":true output token into buffer b at offset o.
fn e_okt(b:int, o:int) -> int =
  let w0 = w22_gs_contracts_7aea38_wr_u32(b, o + 0, 577466146) in
  let w1 = w22_gs_contracts_7aea38_wr_u32(b, o + 4, 1970435130) in
  let w2 = buf_set_byte(b, o + 8, 101) in
  let w3 = buf_set_byte(b, o + 9, 0) in
  9 + (w0 + w1 + w2 + w3) * 0;

/// Writes the expected "ok":false output token into buffer b at offset o.
fn e_okf(b:int, o:int) -> int =
  let w0 = w22_gs_contracts_7aea38_wr_u32(b, o + 0, 577466146) in
  let w1 = w22_gs_contracts_7aea38_wr_u32(b, o + 4, 1818322490) in
  let w2 = buf_set_byte(b, o + 8, 115) in
  let w3 = buf_set_byte(b, o + 9, 101) in
  let w4 = buf_set_byte(b, o + 10, 0) in
  10 + (w0 + w1 + w2 + w3 + w4) * 0;

/// Writes the expected 3-line NDJSON summary token into buffer b at offset o.
fn e_lines3(b:int, o:int) -> int =
  let w0 = w22_gs_contracts_7aea38_wr_u32(b, o + 0, 1852402722) in
  let w1 = w22_gs_contracts_7aea38_wr_u32(b, o + 4, 975336293) in
  let w2 = buf_set_byte(b, o + 8, 51) in
  let w3 = buf_set_byte(b, o + 9, 0) in
  9 + (w0 + w1 + w2 + w3) * 0;

/// Writes the expected 16-word output token into buffer b at offset o.
fn e_words16(b:int, o:int) -> int =
  let w0 = w22_gs_contracts_7aea38_wr_u32(b, o + 0, 1919907618) in
  let w1 = w22_gs_contracts_7aea38_wr_u32(b, o + 4, 975336292) in
  let w2 = buf_set_byte(b, o + 8, 49) in
  let w3 = buf_set_byte(b, o + 9, 54) in
  let w4 = buf_set_byte(b, o + 10, 0) in
  10 + (w0 + w1 + w2 + w3 + w4) * 0;

/// Writes the expected status-OK token into buffer b at offset o.
fn e_statok(b:int, o:int) -> int =
  let w0 = w22_gs_contracts_7aea38_wr_u32(b, o + 0, 1635021602) in
  let w1 = w22_gs_contracts_7aea38_wr_u32(b, o + 4, 577992052) in
  let w2 = w22_gs_contracts_7aea38_wr_u32(b, o + 8, 1802445370) in
  let w3 = buf_set_byte(b, o + 12, 34) in
  let w4 = buf_set_byte(b, o + 13, 0) in
  13 + (w0 + w1 + w2 + w3 + w4) * 0;

/// Writes the expected HTTP body marker token into buffer b at offset o.
fn e_body(b:int, o:int) -> int =
  let w0 = w22_gs_contracts_7aea38_wr_u32(b, o + 0, 1685021218) in
  let w1 = w22_gs_contracts_7aea38_wr_u32(b, o + 4, 912416633) in
  let w2 = w22_gs_contracts_7aea38_wr_u32(b, o + 8, 1819440436) in
  let w3 = w22_gs_contracts_7aea38_wr_u32(b, o + 12, 1629633058) in
  let w4 = w22_gs_contracts_7aea38_wr_u32(b, o + 16, 2255687) in
  19 + (w0 + w1 + w2 + w3 + w4) * 0;

/// Writes the expected zero-failures token into buffer b at offset o.
fn e_fail0(b:int, o:int) -> int =
  let w0 = w22_gs_contracts_7aea38_wr_u32(b, o + 0, 1767990818) in
  let w1 = w22_gs_contracts_7aea38_wr_u32(b, o + 4, 577004908) in
  let w2 = buf_set_byte(b, o + 8, 58) in
  let w3 = buf_set_byte(b, o + 9, 48) in
  let w4 = buf_set_byte(b, o + 10, 0) in
  10 + (w0 + w1 + w2 + w3 + w4) * 0;

/// Writes the expected DNS question-count token into buffer b at offset o.
fn e_qd1(b:int, o:int) -> int =
  let w0 = w22_gs_contracts_7aea38_wr_u32(b, o + 0, 577007906) in
  let w1 = buf_set_byte(b, o + 4, 58) in
  let w2 = buf_set_byte(b, o + 5, 49) in
  let w3 = buf_set_byte(b, o + 6, 0) in
  6 + (w0 + w1 + w2 + w3) * 0;

/// Writes the expected 18-pass verify marker token into buffer b at offset o.
fn e_pass18(b:int, o:int) -> int =
  let w0 = w22_gs_contracts_7aea38_wr_u32(b, o + 0, 1935765538) in
  let w1 = w22_gs_contracts_7aea38_wr_u32(b, o + 4, 577004915) in
  let w2 = w22_gs_contracts_7aea38_wr_u32(b, o + 8, 3682618) in
  11 + (w0 + w1 + w2) * 0;

/// Writes the expected SHA-256 hex digest of "abc" into buffer b at offset o.
fn e_sha256_abc(b:int, o:int) -> int =
  let w0 = w22_gs_contracts_7aea38_wr_u32(b, o + 0, 943153506) in
  let w1 = w22_gs_contracts_7aea38_wr_u32(b, o + 4, 1717712433) in
  let w2 = w22_gs_contracts_7aea38_wr_u32(b, o + 8, 825255480) in
  let w3 = w22_gs_contracts_7aea38_wr_u32(b, o + 12, 1634035299) in
  let w4 = w22_gs_contracts_7aea38_wr_u32(b, o + 16, 825504052) in
  let w5 = w22_gs_contracts_7aea38_wr_u32(b, o + 20, 1701064756) in
  let w6 = w22_gs_contracts_7aea38_wr_u32(b, o + 24, 1700881461) in
  let w7 = w22_gs_contracts_7aea38_wr_u32(b, o + 28, 858927666) in
  let w8 = w22_gs_contracts_7aea38_wr_u32(b, o + 32, 858796130) in
  let w9 = w22_gs_contracts_7aea38_wr_u32(b, o + 36, 862007606) in
  let w10 = w22_gs_contracts_7aea38_wr_u32(b, o + 40, 925972025) in
  let w11 = w22_gs_contracts_7aea38_wr_u32(b, o + 44, 1664704823) in
  let w12 = w22_gs_contracts_7aea38_wr_u32(b, o + 48, 808531042) in
  let w13 = w22_gs_contracts_7aea38_wr_u32(b, o + 52, 825648742) in
  let w14 = w22_gs_contracts_7aea38_wr_u32(b, o + 56, 808464998) in
  let w15 = w22_gs_contracts_7aea38_wr_u32(b, o + 60, 1684092209) in
  let w16 = buf_set_byte(b, o + 64, 0) in
  64 + (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16) * 0;

/// Writes the expected SHA3-256 hex digest of "abc" into buffer b at offset o.
fn e_sha3_abc(b:int, o:int) -> int =
  let w0 = w22_gs_contracts_7aea38_wr_u32(b, o + 0, 943284531) in
  let w1 = w22_gs_contracts_7aea38_wr_u32(b, o + 4, 929129525) in
  let w2 = w22_gs_contracts_7aea38_wr_u32(b, o + 8, 845506100) in
  let w3 = w22_gs_contracts_7aea38_wr_u32(b, o + 12, 845296946) in
  let w4 = w22_gs_contracts_7aea38_wr_u32(b, o + 16, 1664431152) in
  let w5 = w22_gs_contracts_7aea38_wr_u32(b, o + 20, 1681012529) in
  let w6 = w22_gs_contracts_7aea38_wr_u32(b, o + 24, 862216758) in
  let w7 = w22_gs_contracts_7aea38_wr_u32(b, o + 28, 1684156473) in
  let w8 = w22_gs_contracts_7aea38_wr_u32(b, o + 32, 1714763064) in
  let w9 = w22_gs_contracts_7aea38_wr_u32(b, o + 36, 1698052144) in
  let w10 = w22_gs_contracts_7aea38_wr_u32(b, o + 40, 1681483059) in
  let w11 = w22_gs_contracts_7aea38_wr_u32(b, o + 44, 1647653429) in
  let w12 = w22_gs_contracts_7aea38_wr_u32(b, o + 48, 1717712436) in
  let w13 = w22_gs_contracts_7aea38_wr_u32(b, o + 52, 892613221) in
  let w14 = w22_gs_contracts_7aea38_wr_u32(b, o + 56, 859058481) in
  let w15 = w22_gs_contracts_7aea38_wr_u32(b, o + 60, 842216753) in
  let w16 = buf_set_byte(b, o + 64, 0) in
  64 + (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16) * 0;

/// Writes the expected selftest substring marker into buffer b at offset o.
fn e_st_hay(b:int, o:int) -> int =
  let w0 = w22_gs_contracts_7aea38_wr_u32(b, o + 0, 1819043176) in
  let w1 = w22_gs_contracts_7aea38_wr_u32(b, o + 4, 1864507503) in
  let w2 = w22_gs_contracts_7aea38_wr_u32(b, o + 8, 1949966955) in
  let w3 = w22_gs_contracts_7aea38_wr_u32(b, o + 12, 543520114) in
  let w4 = w22_gs_contracts_7aea38_wr_u32(b, o + 16, 1819438967) in
  let w5 = buf_set_byte(b, o + 20, 100) in
  let w6 = buf_set_byte(b, o + 21, 10) in
  let w7 = buf_set_byte(b, o + 22, 0) in
  22 + (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7) * 0;

/// Writes the expected formula wire output line into buffer b at offset o.
fn e_r1m_nl(b:int, o:int) -> int =
  let w0 = w22_gs_contracts_7aea38_wr_u32(b, o + 0, 172831058) in
  let w1 = buf_set_byte(b, o + 4, 0) in
  4 + (w0 + w1) * 0;

effect(openat, read, write, close, proc, exit_group, mmap)
/// Verifies captured child stdout matches the expected 64-bit word vector.
fn w22_gs_contracts_7aea38_check_i64_vec(b:int, exp:int) -> int =
  let a0 = w22_gs_contracts_7aea38_set_argv0(b, 2048) in
  (w22_gs_contracts_7aea38_run_child(b, 128 + a0 * 0) == 1 && w22_gs_contracts_7aea38_rd_u32(b, 100) >= 8 && w22_gs_contracts_7aea38_rd_u64(b, 4096) == exp) ? 1 : 0;

effect(openat, read, write, close, proc, exit_group,mmap)
/// Runs contract checks for gate 1 JSON streaming binary and returns 1 on pass.
fn gate1_json_stream(b:int, rlen:int) -> int =
  let u0 = w22_gs_contracts_7aea38_prep_root(b, rlen, 2048) + p_g1(b, 2048 + rlen + 1) in
  w22_gs_contracts_7aea38_file_exists(b + 2048 + u0 * 0) == 0 ? (let w = sys_write(1, "GS_NATIVE_JSON_STREAM_GATE=FAIL\n", 32) in 0 + w * 0) : (
    let l1 = in_g1_1(b, 256) in
    let a1 = w22_gs_contracts_7aea38_set_argv0(b, 2048) in
    let n1 = e_okt(b, 512) in
    let ok1 = (w22_gs_contracts_7aea38_run_child(b, l1 + a1 * 0) == 1 && w22_gs_contracts_7aea38_rd_u32(b, 96) == 0 && buf_has(b, 4096, w22_gs_contracts_7aea38_rd_u32(b, 100), 512, n1) == 1) ? 1 : 0 in
    let l2 = in_g1_2(b, 256) in
    let p2 = a_ndjson(b, 3072) in
    let a2 = w22_gs_contracts_7aea38_set_argv1(b, 2048, 3072) in
    let n2 = e_lines3(b, 512) in
    let ok2 = (w22_gs_contracts_7aea38_run_child(b, l2 + (p2 + a2) * 0) == 1 && w22_gs_contracts_7aea38_rd_u32(b, 96) == 0 && buf_has(b, 4096, w22_gs_contracts_7aea38_rd_u32(b, 100), 512, n2) == 1) ? 1 : 0 in
    let l3 = in_g1_bad(b, 256) in
    let a3 = w22_gs_contracts_7aea38_set_argv0(b, 2048) in
    let ok3 = (w22_gs_contracts_7aea38_run_child(b, l3 + a3 * 0) == 1 && w22_gs_contracts_7aea38_rd_u32(b, 96) != 0) ? 1 : 0 in
    let ok = (ok1 + ok2 + ok3 == 3) ? 1 : 0 in
    let w = ok == 1 ? sys_write(1, "GS_NATIVE_JSON_STREAM_GATE=PASS\n", 32) : sys_write(1, "GS_NATIVE_JSON_STREAM_GATE=FAIL\n", 32) in
    ok + w * 0
  );

effect(openat, read, write, close, proc, exit_group,mmap)
/// Runs contract checks for gate 2 formula wire binary and returns 1 on pass.
fn gate2_formula_wire(b:int, rlen:int) -> int =
  let u0 = w22_gs_contracts_7aea38_prep_root(b, rlen, 2048) + p_g2(b, 2048 + rlen + 1) in
  w22_gs_contracts_7aea38_file_exists(b + 2048 + u0 * 0) == 0 ? (let w = sys_write(1, "GS_NATIVE_FORMULA_WIRE_GATE=FAIL\n", 33) in 0 + w * 0) : (
    let z0 = zero_in(b, 64) in
    let o0 = 256 + z0 * 0 in let s1 = buf_set_byte(b, o0, 1) + buf_set_byte(b, o0 + 8, 1) + buf_set_byte(b, o0 + 40, 232) + buf_set_byte(b, o0 + 41, 3) + buf_set_byte(b, o0 + 52, 1) in
    let a1 = w22_gs_contracts_7aea38_set_argv0(b, 2048) in
    let n1 = e_okt(b, 512) in
    let n2 = e_words16(b, 640) in
    let ok1 = (w22_gs_contracts_7aea38_run_child(b, 64 + (z0 + s1 + a1) * 0) == 1 && w22_gs_contracts_7aea38_rd_u32(b, 96) == 0 && buf_has(b, 4096, w22_gs_contracts_7aea38_rd_u32(b, 100), 512, n1) == 1 && buf_has(b, 4096, w22_gs_contracts_7aea38_rd_u32(b, 100), 640, n2) == 1) ? 1 : 0 in
    let ok2 = (w22_gs_contracts_7aea38_run_child(b, 4) == 1 && w22_gs_contracts_7aea38_rd_u32(b, 96) != 0) ? 1 : 0 in
    let ok = (ok1 + ok2 == 2) ? 1 : 0 in
    let w = ok == 1 ? sys_write(1, "GS_NATIVE_FORMULA_WIRE_GATE=PASS\n", 33) : sys_write(1, "GS_NATIVE_FORMULA_WIRE_GATE=FAIL\n", 33) in
    ok + w * 0
  );

effect(openat, read, write, close, proc, exit_group,mmap)
/// Runs contract checks for gate 3 HTTP/1.1 wire binary and returns 1 on pass.
fn gate3_http1_wire(b:int, rlen:int) -> int =
  let u0 = w22_gs_contracts_7aea38_prep_root(b, rlen, 2048) + p_g3(b, 2048 + rlen + 1) in
  w22_gs_contracts_7aea38_file_exists(b + 2048 + u0 * 0) == 0 ? (let w = sys_write(1, "GS_NATIVE_HTTP1_WIRE_GATE=FAIL\n", 31) in 0 + w * 0) : (
    let l1 = in_h1(b, 256) in
    let p1 = a_parse_h1(b, 3072) in
    let a1 = w22_gs_contracts_7aea38_set_argv1(b, 2048, 3072) in
    let n1 = e_statok(b, 512) in
    let n2 = e_body(b, 640) in
    let ok1 = (w22_gs_contracts_7aea38_run_child(b, l1 + (p1 + a1) * 0) == 1 && w22_gs_contracts_7aea38_rd_u32(b, 96) == 0 && buf_has(b, 4096, w22_gs_contracts_7aea38_rd_u32(b, 100), 512, n1) == 1 && buf_has(b, 4096, w22_gs_contracts_7aea38_rd_u32(b, 100), 640, n2) == 1) ? 1 : 0 in
    let l2 = in_gs(b, 256) in
    let p2 = a_b64enc(b, 3072) in
    let a2 = w22_gs_contracts_7aea38_set_argv1(b, 2048, 3072) in
    let e2 = in_r1m(b, 512) in
    let ok2 = (w22_gs_contracts_7aea38_run_child(b, l2 + (p2 + a2) * 0) == 1 && w22_gs_contracts_7aea38_rd_u32(b, 96) == 0 && buf_eq_trim(b, 4096, w22_gs_contracts_7aea38_rd_u32(b, 100), 512, e2) == 1) ? 1 : 0 in
    let l3 = in_r1m(b, 256) in
    let p3 = a_b64dec(b, 3072) in
    let a3 = w22_gs_contracts_7aea38_set_argv1(b, 2048, 3072) in
    let e3 = in_gs(b, 512) in
    let ok3 = (w22_gs_contracts_7aea38_run_child(b, l3 + (p3 + a3) * 0) == 1 && w22_gs_contracts_7aea38_rd_u32(b, 96) == 0 && buf_eq_trim(b, 4096, w22_gs_contracts_7aea38_rd_u32(b, 100), 512, e3) == 1) ? 1 : 0 in
    let l4 = in_ab(b, 256) in
    let a4 = w22_gs_contracts_7aea38_set_argv1(b, 2048, 3072) in
    let ok4 = (w22_gs_contracts_7aea38_run_child(b, l4 + a4 * 0) == 1 && w22_gs_contracts_7aea38_rd_u32(b, 96) != 0) ? 1 : 0 in
    let ok = (ok1 + ok2 + ok3 + ok4 == 4) ? 1 : 0 in
    let w = ok == 1 ? sys_write(1, "GS_NATIVE_HTTP1_WIRE_GATE=PASS\n", 31) : sys_write(1, "GS_NATIVE_HTTP1_WIRE_GATE=FAIL\n", 31) in
    ok + w * 0
  );

effect(openat, read, write, close, proc, exit_group,mmap)
/// Runs contract checks for gate 4 extra suite binary and returns 1 on pass.
fn gate4_extra_suite(b:int, rlen:int) -> int =
  let u0 = w22_gs_contracts_7aea38_prep_root(b, rlen, 2048) + p_g4(b, 2048 + rlen + 1) in
  w22_gs_contracts_7aea38_file_exists(b + 2048 + u0 * 0) == 0 ? (let w = sys_write(1, "GS_NATIVE_EXTRA_SUITE_GATE=FAIL\n", 32) in 0 + w * 0) : (
    let p1 = a_verall(b, 3072) in
    let p2 = w22_gs_contracts_7aea38_prep_root(b, rlen, 3200) + p_g4d(b, 3200 + rlen + 1) in
    let a1 = set_argv2(b, 2048, 3072, 3200) in
    let ok = (w22_gs_contracts_7aea38_run_child(b, (p1 + p2 + a1) * 0) == 1 && w22_gs_contracts_7aea38_rd_u32(b, 96) == 0) ? 1 : 0 in
    let w = ok == 1 ? sys_write(1, "GS_NATIVE_EXTRA_SUITE_GATE=PASS\n", 32) : sys_write(1, "GS_NATIVE_EXTRA_SUITE_GATE=FAIL\n", 32) in
    ok + w * 0
  );

effect(openat, read, write, close, proc, exit_group,mmap)
/// Runs contract checks for gate 5 subsystems binary and returns 1 on pass.
fn gate5_subsystems(b:int, rlen:int) -> int =
  let u0 = w22_gs_contracts_7aea38_prep_root(b, rlen, 2048) + p_g5(b, 2048 + rlen + 1) in
  w22_gs_contracts_7aea38_file_exists(b + 2048 + u0 * 0) == 0 ? (let w = sys_write(1, "GS_NATIVE_SUBSYSTEMS_SELFTEST=FAIL\n", 35) in 0 + w * 0) : (
    let p1 = a_selftest(b, 3072) in
    let a1 = w22_gs_contracts_7aea38_set_argv1(b, 2048, 3072) in
    let ok = (w22_gs_contracts_7aea38_run_child(b, (p1 + a1) * 0) == 1 && w22_gs_contracts_7aea38_rd_u32(b, 96) == 0) ? 1 : 0 in
    let w = ok == 1 ? sys_write(1, "GS_NATIVE_SUBSYSTEMS_SELFTEST=PASS\n", 35) : sys_write(1, "GS_NATIVE_SUBSYSTEMS_SELFTEST=FAIL\n", 35) in
    ok + w * 0
  );

effect(openat, read, write, close, proc, exit_group,mmap)
/// Runs contract checks for gate 6 DNS binary and returns 1 on pass.
fn gate6_dns(b:int, rlen:int) -> int =
  let u0 = w22_gs_contracts_7aea38_prep_root(b, rlen, 2048) + p_g6(b, 2048 + rlen + 1) in
  w22_gs_contracts_7aea38_file_exists(b + 2048 + u0 * 0) == 0 ? (let w = sys_write(1, "GS_NATIVE_DNS_CONTRACT_GATE=FAIL\n", 33) in 0 + w * 0) : (
    let p1 = a_selftest(b, 3072) in
    let a1 = w22_gs_contracts_7aea38_set_argv1(b, 2048, 3072) in
    let n1 = e_okt(b, 512) in
    let n2 = e_fail0(b, 640) in
    let ok1 = (w22_gs_contracts_7aea38_run_child(b, (p1 + a1) * 0) == 1 && w22_gs_contracts_7aea38_rd_u32(b, 96) == 0 && buf_has(b, 4096, w22_gs_contracts_7aea38_rd_u32(b, 100), 512, n1) == 1 && buf_has(b, 4096, w22_gs_contracts_7aea38_rd_u32(b, 100), 640, n2) == 1) ? 1 : 0 in
    let l2 = in_dns(b, 256) in
    let a2 = w22_gs_contracts_7aea38_set_argv0(b, 2048) in
    let n3 = e_qd1(b, 640) in
    let ok2 = (w22_gs_contracts_7aea38_run_child(b, l2 + a2 * 0) == 1 && w22_gs_contracts_7aea38_rd_u32(b, 96) == 0 && buf_has(b, 4096, w22_gs_contracts_7aea38_rd_u32(b, 100), 512, n1) == 1 && buf_has(b, 4096, w22_gs_contracts_7aea38_rd_u32(b, 100), 640, n3) == 1) ? 1 : 0 in
    let ok3 = (w22_gs_contracts_7aea38_run_child(b, 4) == 1 && w22_gs_contracts_7aea38_rd_u32(b, 96) != 0) ? 1 : 0 in
    let ok = (ok1 + ok2 + ok3 == 3) ? 1 : 0 in
    let w = ok == 1 ? sys_write(1, "GS_NATIVE_DNS_CONTRACT_GATE=PASS\n", 33) : sys_write(1, "GS_NATIVE_DNS_CONTRACT_GATE=FAIL\n", 33) in
    ok + w * 0
  );

effect(openat, read, write, close, proc, exit_group,mmap)
/// Runs contract checks for gate 7 storage binary and returns 1 on pass.
fn gate7_storage(b:int, rlen:int) -> int =
  let u0 = w22_gs_contracts_7aea38_prep_root(b, rlen, 2048) + p_g7(b, 2048 + rlen + 1) in
  w22_gs_contracts_7aea38_file_exists(b + 2048 + u0 * 0) == 0 ? (let w = sys_write(1, "GS_NATIVE_STORAGE_CONTRACT_GATE=FAIL\n", 37) in 0 + w * 0) : (
    let p1 = a_selftest(b, 3072) in
    let a1 = w22_gs_contracts_7aea38_set_argv1(b, 2048, 3072) in
    let n1 = e_okt(b, 512) in
    let n2 = e_fail0(b, 640) in
    let ok1 = (w22_gs_contracts_7aea38_run_child(b, (p1 + a1) * 0) == 1 && w22_gs_contracts_7aea38_rd_u32(b, 96) == 0 && buf_has(b, 4096, w22_gs_contracts_7aea38_rd_u32(b, 100), 512, n1) == 1 && buf_has(b, 4096, w22_gs_contracts_7aea38_rd_u32(b, 100), 640, n2) == 1) ? 1 : 0 in
    let l2 = in_gsrp(b, 256) in
    let a2 = w22_gs_contracts_7aea38_set_argv0(b, 2048) in
    let ok2 = (w22_gs_contracts_7aea38_run_child(b, l2 + a2 * 0) == 1 && w22_gs_contracts_7aea38_rd_u32(b, 96) != 0) ? 1 : 0 in
    let ok = (ok1 + ok2 == 2) ? 1 : 0 in
    let w = ok == 1 ? sys_write(1, "GS_NATIVE_STORAGE_CONTRACT_GATE=PASS\n", 37) : sys_write(1, "GS_NATIVE_STORAGE_CONTRACT_GATE=FAIL\n", 37) in
    ok + w * 0
  );

effect(openat, read, write, close, proc, exit_group,mmap)
/// Runs contract checks for gate 8 HTTP/IPv6/WS binary and returns 1 on pass.
fn gate8_http_ipv6_ws(b:int, rlen:int) -> int =
  let u0 = w22_gs_contracts_7aea38_prep_root(b, rlen, 2048) + p_g8(b, 2048 + rlen + 1) in
  w22_gs_contracts_7aea38_file_exists(b + 2048 + u0 * 0) == 0 ? (let w = sys_write(1, "GS_NATIVE_HTTP_IPV6_WS_GATE=FAIL\n", 33) in 0 + w * 0) : (
    let k1 = w22_gs_contracts_7aea38_p03(b, 2, 16, 256, 8080) + w22_gs_contracts_7aea38_p47(b, 1, 64, 1, 200) + w22_gs_contracts_7aea38_p8b(b, 1, 1, 1, 0) + w22_gs_contracts_7aea38_pcf(b, 0, 0, 0, 0) in
    let ok1 = w22_gs_contracts_7aea38_check_i64_vec(b, 0 + k1 * 0) in
    let k2 = w22_gs_contracts_7aea38_p03(b + ok1 * 0, 10, 28, 256, 8080) + w22_gs_contracts_7aea38_p47(b, 1, 64, 1, 200) + w22_gs_contracts_7aea38_p8b(b, 1, 1, 0, 0) + w22_gs_contracts_7aea38_pcf(b, 0, 0, 0, 0) in
    let ok2 = w22_gs_contracts_7aea38_check_i64_vec(b, 0 + k2 * 0) in
    let k3 = w22_gs_contracts_7aea38_p03(b + ok2 * 0, 10, 28, 256, 8080) + w22_gs_contracts_7aea38_p47(b, 1, 64, 1, 101) + w22_gs_contracts_7aea38_p8b(b, 1, 1, 1, 1) + w22_gs_contracts_7aea38_pcf(b, 24, 1, 1, 128) in
    let ok3 = w22_gs_contracts_7aea38_check_i64_vec(b, 0 + k3 * 0) in
    let k4 = w22_gs_contracts_7aea38_p03(b + ok3 * 0, 10, 16, 256, 8080) + w22_gs_contracts_7aea38_p47(b, 1, 64, 1, 200) + w22_gs_contracts_7aea38_p8b(b, 1, 1, 1, 0) + w22_gs_contracts_7aea38_pcf(b, 0, 0, 0, 0) in
    let ok4 = w22_gs_contracts_7aea38_check_i64_vec(b, 1201 + k4 * 0) in
    let k5 = w22_gs_contracts_7aea38_p03(b + ok4 * 0, 10, 28, 256, 8080) + w22_gs_contracts_7aea38_p47(b, 1, 64, 1, 101) + w22_gs_contracts_7aea38_p8b(b, 1, 1, 1, 1) + w22_gs_contracts_7aea38_pcf(b, 16, 1, 1, 16) in
    let ok5 = w22_gs_contracts_7aea38_check_i64_vec(b, 1207 + k5 * 0) in
    let k6 = w22_gs_contracts_7aea38_p03(b + ok5 * 0, 10, 28, 256, 8080) + w22_gs_contracts_7aea38_p47(b, 1, 64, 1, 101) + w22_gs_contracts_7aea38_p8b(b, 1, 1, 1, 1) + w22_gs_contracts_7aea38_pcf(b, 24, 7, 1, 16) in
    let ok6 = w22_gs_contracts_7aea38_check_i64_vec(b, 1208 + k6 * 0) in
    let ok = (ok1 + ok2 + ok3 + ok4 + ok5 + ok6 == 6) ? 1 : 0 in
    let w = ok == 1 ? sys_write(1, "GS_NATIVE_HTTP_IPV6_WS_GATE=PASS\n", 33) : sys_write(1, "GS_NATIVE_HTTP_IPV6_WS_GATE=FAIL\n", 33) in
    ok + w * 0
  );

effect(openat, read, close,mmap)
/// Sums verified byte sizes of bootstrap stages S1 through S5 under root rlen.
fn sum_s1_s5(b:int, rlen:int) -> int =
  let u1 = w22_gs_contracts_7aea38_prep_root(b, rlen, 2048) + p_s1(b, 2048 + rlen + 1) in
  let s1 = file_size_path(b + 2048 + u1 * 0, b) in
  let u2 = w22_gs_contracts_7aea38_prep_root(b, rlen, 2048 + s1 * 0) + p_s2(b, 2048 + rlen + 1) in
  let s2 = file_size_path(b + 2048 + u2 * 0, b) in
  let u3 = w22_gs_contracts_7aea38_prep_root(b, rlen, 2048 + s2 * 0) + p_s3(b, 2048 + rlen + 1) in
  let s3 = file_size_path(b + 2048 + u3 * 0, b) in
  let u4 = w22_gs_contracts_7aea38_prep_root(b, rlen, 2048 + s3 * 0) + p_s4(b, 2048 + rlen + 1) in
  let s4 = file_size_path(b + 2048 + u4 * 0, b) in
  let u5 = w22_gs_contracts_7aea38_prep_root(b, rlen, 2048 + s4 * 0) + p_s5(b, 2048 + rlen + 1) in
  let s5 = file_size_path(b + 2048 + u5 * 0, b) in
  s1 + s2 + s3 + s4 + s5;

effect(openat, read, write, close, proc, exit_group,mmap)
/// Runs contract checks for gate 9 verification suite binary and returns 1 on pass.
fn gate9_verify_suite(b:int, rlen:int) -> int =
  let cur = sum_s1_s5(b, rlen) in
  let u0 = w22_gs_contracts_7aea38_prep_root(b, rlen, 2048 + cur * 0) + p_g9(b, 2048 + rlen + 1) in
  w22_gs_contracts_7aea38_file_exists(b + 2048 + u0 * 0) == 0 ? (let w = sys_write(1, "GS_NATIVE_VERIFY_SUITE_GATE=FAIL\n", 33) in 0 + w * 0) : (
    let k1 = w22_gs_contracts_7aea38_p03(b, 5, cur, 0, 0) + w22_gs_contracts_7aea38_p47(b, 0, 1000, 25, 25000) + w22_gs_contracts_7aea38_p8b(b, 50, 0, 100, 50) + w22_gs_contracts_7aea38_pcf(b, 10, 4, 6, 1) in
    let ok1 = w22_gs_contracts_7aea38_check_i64_vec(b, 0 + k1 * 0) in
    let k2 = w22_gs_contracts_7aea38_p03(b + ok1 * 0, 5, cur, 0, 0) + w22_gs_contracts_7aea38_p47(b, 0, 0, 25, 0) + w22_gs_contracts_7aea38_p8b(b, 0 - 10, 0, 100, 0) + w22_gs_contracts_7aea38_pcf(b, 4, 10, 6, 1) in
    let ok2 = w22_gs_contracts_7aea38_check_i64_vec(b, 0 + k2 * 0) in
    let k3 = w22_gs_contracts_7aea38_p03(b + ok2 * 0, 5, cur, 0, 0) + w22_gs_contracts_7aea38_p47(b, 0, 0 - 5, 10, 0) + w22_gs_contracts_7aea38_p8b(b, 150, 0, 100, 100) + w22_gs_contracts_7aea38_pcf(b, 0 - 3, 7, 10, 1) in
    let ok3 = w22_gs_contracts_7aea38_check_i64_vec(b, 0 + k3 * 0) in
    let k4 = w22_gs_contracts_7aea38_p03(b + ok3 * 0, 4, cur, 0, 0) + w22_gs_contracts_7aea38_p47(b, 0, 1000, 25, 25000) + w22_gs_contracts_7aea38_p8b(b, 50, 0, 100, 50) + w22_gs_contracts_7aea38_pcf(b, 10, 4, 6, 1) in
    let ok4 = w22_gs_contracts_7aea38_check_i64_vec(b, 1301 + k4 * 0) in
    let k5 = w22_gs_contracts_7aea38_p03(b + ok4 * 0, 5, cur, 1, 0) + w22_gs_contracts_7aea38_p47(b, 0, 1000, 25, 25000) + w22_gs_contracts_7aea38_p8b(b, 50, 0, 100, 50) + w22_gs_contracts_7aea38_pcf(b, 10, 4, 6, 1) in
    let ok5 = w22_gs_contracts_7aea38_check_i64_vec(b, 1302 + k5 * 0) in
    let k6 = w22_gs_contracts_7aea38_p03(b + ok5 * 0, 5, cur, 0, 0) + w22_gs_contracts_7aea38_p47(b, 0, 1000, 25, 999) + w22_gs_contracts_7aea38_p8b(b, 50, 0, 100, 50) + w22_gs_contracts_7aea38_pcf(b, 10, 4, 6, 1) in
    let ok6 = w22_gs_contracts_7aea38_check_i64_vec(b, 1303 + k6 * 0) in
    let k7 = w22_gs_contracts_7aea38_p03(b + ok6 * 0, 5, cur, 0, 0) + w22_gs_contracts_7aea38_p47(b, 0, 1000, 25, 25000) + w22_gs_contracts_7aea38_p8b(b, 50, 0, 100, 50) + w22_gs_contracts_7aea38_pcf(b, 10, 4, 6, 0) in
    let ok7 = w22_gs_contracts_7aea38_check_i64_vec(b, 1308 + k7 * 0) in
    let ok = (ok1 + ok2 + ok3 + ok4 + ok5 + ok6 + ok7 == 7) ? 1 : 0 in
    let w = ok == 1 ? sys_write(1, "GS_NATIVE_VERIFY_SUITE_GATE=PASS\n", 33) : sys_write(1, "GS_NATIVE_VERIFY_SUITE_GATE=FAIL\n", 33) in
    ok + w * 0
  );

effect(openat, read, write, close, proc, exit_group,mmap)
/// Runs contract checks for gate 10 crypto binary (SHA-256/SHA3-256) and returns 1 on pass.
fn gate10_crypto(b:int, rlen:int) -> int =
  let u0 = w22_gs_contracts_7aea38_prep_root(b, rlen, 2048) + p_g10(b, 2048 + rlen + 1) in
  w22_gs_contracts_7aea38_file_exists(b + 2048 + u0 * 0) == 0 ? (let w = sys_write(1, "GS_NATIVE_CRYPTO_CONTRACT_GATE=FAIL\n", 36) in 0 + w * 0) : (
    let p1 = a_selftest(b, 3072) in
    let a1 = w22_gs_contracts_7aea38_set_argv1(b, 2048, 3072) in
    let n1 = e_okt(b, 512) in
    let n2 = e_pass18(b, 640) in
    let n3 = e_fail0(b, 768) in
    let ok1 = (w22_gs_contracts_7aea38_run_child(b, (p1 + a1) * 0) == 1 && w22_gs_contracts_7aea38_rd_u32(b, 96) == 0 && buf_has(b, 4096, w22_gs_contracts_7aea38_rd_u32(b, 100), 512, n1) == 1 && buf_has(b, 4096, w22_gs_contracts_7aea38_rd_u32(b, 100), 640, n2) == 1 && buf_has(b, 4096, w22_gs_contracts_7aea38_rd_u32(b, 100), 768, n3) == 1) ? 1 : 0 in
    let l2 = in_abc(b, 256) in
    let p2 = a_sha256(b, 3072) in
    let a2 = w22_gs_contracts_7aea38_set_argv1(b, 2048, 3072) in
    let e2 = e_sha256_abc(b, 512) in
    let ok2 = (w22_gs_contracts_7aea38_run_child(b, l2 + (p2 + a2) * 0) == 1 && w22_gs_contracts_7aea38_rd_u32(b, 96) == 0 && buf_eq_trim(b, 4096, w22_gs_contracts_7aea38_rd_u32(b, 100), 512, e2) == 1) ? 1 : 0 in
    let p3 = a_sha3(b, 3072) in
    let a3 = w22_gs_contracts_7aea38_set_argv1(b, 2048, 3072) in
    let e3 = e_sha3_abc(b, 512) in
    let ok3 = (w22_gs_contracts_7aea38_run_child(b, l2 + (p3 + a3) * 0) == 1 && w22_gs_contracts_7aea38_rd_u32(b, 96) == 0 && buf_eq_trim(b, 4096, w22_gs_contracts_7aea38_rd_u32(b, 100), 512, e3) == 1) ? 1 : 0 in
    let p4 = a_inv(b, 3072) in
    let a4 = w22_gs_contracts_7aea38_set_argv1(b, 2048, 3072) in
    let ok4 = (w22_gs_contracts_7aea38_run_child(b, (p4 + a4) * 0) == 1 && w22_gs_contracts_7aea38_rd_u32(b, 96) != 0) ? 1 : 0 in
    let ok = (ok1 + ok2 + ok3 + ok4 == 4) ? 1 : 0 in
    let w = ok == 1 ? sys_write(1, "GS_NATIVE_CRYPTO_CONTRACT_GATE=PASS (selftest=18/18)\n", 53) : sys_write(1, "GS_NATIVE_CRYPTO_CONTRACT_GATE=FAIL\n", 36) in
    ok + w * 0
  );

effect(write, mmap, fs_ro)
/// Executes the built-in self-test suite for gs_contracts helper routines.
fn w22_gs_contracts_7aea38_do_selftest(b:int) -> int =
  let u1 = w22_gs_contracts_7aea38_wr_u64(b, 256, 123456789) in
  let ok1 = w22_gs_contracts_7aea38_rd_u64(b, 256 + u1 * 0) == 123456789 ? 1 : 0 in
  let hl = e_st_hay(b, 4096) in
  let n1 = e_okt(b, 512) in
  let ok2 = buf_has(b, 4096, hl, 512, n1) == 1 ? 1 : 0 in
  let n2 = e_okf(b, 640) in
  let ok3 = buf_has(b, 4096, hl, 640, n2) == 0 ? 1 : 0 in
  let hl2 = e_r1m_nl(b, 4096) in
  let e4 = in_r1m(b, 512) in
  let ok4 = buf_eq_trim(b, 4096, hl2, 512, e4) == 1 ? 1 : 0 in
  let h5 = e_sha256_abc(b, 8192) in
  let ok5 = w22_gs_contracts_7aea38_is_hex64(b, 8192 + h5 * 0) == 1 ? 1 : 0 in
  let h6 = buf_set_byte(b, 8192, 122) in
  let ok6 = w22_gs_contracts_7aea38_is_hex64(b, 8192 + h6 * 0) == 0 ? 1 : 0 in
  let all = (ok1 + ok2 + ok3 + ok4 + ok5 + ok6 == 6) ? 1 : 0 in
  let w0 = all == 1 ? sys_write(1, "GS_CONTRACTS_SELFTEST=PASS\n", 27) : sys_write(1, "GS_CONTRACTS_SELFTEST=FAIL\n", 27) in
  all + w0 * 0;

effect(mmap, fs_ro, fs_rw)
/// Returns 1 if CLI arguments request --selftest.
fn w22_gs_contracts_7aea38_is_selftest_arg(b:int, ac:int) -> int =
  ac < 2 ? 0 : (
    let ln = w22_gs_contracts_7aea38_copy_ptr_to(b, 8000, cli_argv_ptr(1), 64) in
    let fl = w22_gs_contracts_7aea38_a_st_flag(b, 512) in
    buf_eq_trim(b, 8000, ln, 512, fl)
  );

/// Writes the default repository root "." into buffer b.
fn w22_gs_contracts_7aea38_set_dot(b:int) -> int =
  let w0 = buf_set_byte(b, 1024, 46) in
  let w1 = buf_set_byte(b, 1025, 0) in
  1 + (w0 + w1) * 0;

effect(openat, read, write, close, mmap, proc, exit_group)
/// Entrypoint dispatching --selftest or running all 10 GS contract gates.
fn main(x:int) -> int =
  let b = sys_mmap_rw(262144) in
  let ac = cli_argc() in
  let st = w22_gs_contracts_7aea38_is_selftest_arg(b, ac) == 1 ? w22_gs_contracts_7aea38_do_selftest(b) : (0 - 1) in
  st >= 0 ? sys_exit(st == 1 ? 0 : 1) : (
    let rlen = ac >= 2 ? w22_gs_contracts_7aea38_copy_ptr_to(b, 1024, cli_argv_ptr(1), 900) : w22_gs_contracts_7aea38_set_dot(b) in
    let u0 = w22_gs_contracts_7aea38_prep_root(b, rlen, 2048) + p_sums(b, 2048 + rlen + 1) in
    let sha_ok = w22_gs_contracts_7aea38_file_exists(b + 2048 + u0 * 0) in
    let sm = sha_ok == 0 ? (
      let w0 = sys_write(1, "GS_NATIVE_CONTRACTS_SHA256=FAIL missing=", 40) in
      let w1 = sys_write(1, b + 2048, bslice_cstr_len(b + 2048, 65536)) in
      let w2 = sys_write(1, "\n", 1) in
      w0 + w1 + w2
    ) : 0 in
    let g1 = gate1_json_stream(b, rlen + sm * 0) in
    let g2 = gate2_formula_wire(b, rlen) in
    let g3 = gate3_http1_wire(b, rlen) in
    let g4 = gate4_extra_suite(b, rlen) in
    let g5 = gate5_subsystems(b, rlen) in
    let g6 = gate6_dns(b, rlen) in
    let g7 = gate7_storage(b, rlen) in
    let g8 = gate8_http_ipv6_ws(b, rlen) in
    let g9 = gate9_verify_suite(b, rlen) in
    let g10 = gate10_crypto(b, rlen) in
    let pass_cnt = g1 + g2 + g3 + g4 + g5 + g6 + g7 + g8 + g9 + g10 in
    let run_fail = 10 - pass_cnt in
    let sha_fail = sha_ok == 1 ? 0 : 1 in
    let ok = (sha_fail == 0 && run_fail == 0 && x >= 0) ? 1 : 0 in
    let wo = ok == 1 ? (
      sys_write(1, "GS_NATIVE_CONTRACTS_ZERO_NODE=PASS count=10\n", 44)
    ) : (
      let w0 = sys_write(1, "GS_NATIVE_CONTRACTS_ZERO_NODE=FAIL sha_fail=", 44) in
      let w1 = sys_write_i64(1, sha_fail) in
      let w2 = sys_write(1, " run_fail=", 10) in
      let w3 = sys_write_i64(1, run_fail) in
      let w4 = sys_write(1, " count=10\n", 10) in
      w0 + w1 + w2 + w3 + w4
    ) in
    sys_exit((ok == 1 && wo >= 0) ? 0 : 1)
  );
