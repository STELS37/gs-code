/// Pure zero-libc GS replacement for /usr/local/bin/gs-selfhost-fp-check (Goal #4, 297240).
/// Replaces bash wrapper + python3 unlink helper with direct Linux x86-64 syscalls.
/// Zero .rodata, zero heap/brk, zero libc, fn params <= 6, iterate() nargs <= 6.
/// Arena layout (131072 B mmap):
///   0..1023     : root path (NUL-terminated, default /opt/gs-code-live)
///   1024..1535  : 8-byte aligned scratch slots
///   2048..2559  : cache bin path (/usr/local/libexec/gs/gs_selfhost_fp_cache.elf)
///   2560..3071  : gs-seed bin path (/usr/local/bin/gs-seed)
///   3072..3135  : --fixed-point flag string
///   3200..3327  : argv array (u64 pointers) + envp[0]=0
///   3400..3431  : pipe2 fds[2] (u32 pair) + wait4 status slot (u64 at 3416)
///   3584..4095  : key path (<root>/.gs-cache/selfhost-fp.key)
///   4096..4607  : prev key path (<root>/.gs-cache/selfhost-fp.key.prev.<pid>)
///   8192..16383 : child stdout capture buffer (8192 B)
///   16384..17407: output message buffer
///   20480..20991: /dev/null path

/// Read one byte at arena offset off.
effect(mmap) fn rd_u8(b: int, off: int) -> int =
  buf_u64(b, off) & 255;

/// Write one byte at arena offset off preserving upper 7 bytes.
effect(mmap) fn wr_u8(b: int, off: int, val: int) -> int =
  let w = buf_u64(b, off) in
  let _s = buf_set_u64(b, off, (w & (0 - 256)) | (val & 255)) in
  b;

/// Append one byte to output buffer (cursor at slot 1040).
effect(mmap) fn out_ch(b: int, ch: int) -> int =
  let n = buf_u64(b, 1040) in
  let _w = wr_u8(b, 16384 + n, ch) in
  let _u = buf_set_u64(b, 1040, n + 1) in
  b;

/// Write current output buffer to fd (1=stdout, 2=stderr) and return exit code rc.
effect(mmap, write) fn flush_out(b: int, fd: int, rc: int) -> int =
  let _w = sys_write(fd, b + 16384, buf_u64(b, 1040)) in
  rc;

/// Reset output buffer cursor to 0.
effect(mmap) fn reset_out(b: int) -> int =
  let _u = buf_set_u64(b, 1040, 0) in
  b;

/// Copy one byte at offset i from src to dst if done flag 1032 is clear.
effect(mmap) fn copy_z_step(b: int, i: int) -> int =
  buf_u64(b, 1032) != 0 ? b :
  (let src = buf_u64(b, 1024) in
   let dst = buf_u64(b, 1048) in
   let ch = rd_u8(b, src + i) in
   let _w = wr_u8(b, dst + i, ch) in
   ch == 0 ? (let _d = buf_set_u64(b, 1032, 1) in let _l = buf_set_u64(b, 1056, i) in b) : b);

/// Copy NUL-terminated string from src to dst (max len bytes) and store length in slot 1056.
effect(mmap) fn copy_z(b: int, src: int, dst: int, mx: int) -> int =
  let _a = buf_set_u64(b, 1024, src) in
  let _c = buf_set_u64(b, 1048, dst) in
  let _d = buf_set_u64(b, 1032, 0) in
  let _l = buf_set_u64(b, 1056, mx) in
  let b1 = iterate(copy_z_step, mx, b) in
  let _t = wr_u8(b1, dst + mx, 0) in
  b1;

/// Append one byte from literal helper cursor stored in slot 1064.
effect(mmap) fn put_b(b: int, ch: int) -> int =
  let p = buf_u64(b, 1064) in
  let _w = wr_u8(b, p, ch) in
  let _u = buf_set_u64(b, 1064, p + 1) in
  b;

/// Append decimal digit step for reversing integer at slot 1072.
effect(mmap) fn dec_rev_step(b: int, i: int) -> int =
  let v = buf_u64(b, 1072) in
  let k = buf_u64(b, 1080) in
  (v == 0 ? (k > 0 ? 1 : 0) : 0) != 0 ? b :
  (let _w = wr_u8(b, 1100 + k, 48 + (v % 10)) in
   let _v = buf_set_u64(b, 1072, v / 10) in
   let _k = buf_set_u64(b, 1080, k + 1) in
   b);

/// Emit one reversed decimal digit from scratch slot 1100 at cursor 1064.
effect(mmap) fn dec_put_step(b: int, i: int) -> int =
  let k = buf_u64(b, 1080) in
  put_b(b, rd_u8(b, 1100 + (k - 1 - i)));

/// Append non-negative integer v as decimal ASCII at cursor slot 1064.
effect(mmap) fn put_dec(b: int, v: int) -> int =
  let _a = buf_set_u64(b, 1072, v) in
  let _c = buf_set_u64(b, 1080, 0) in
  let b1 = iterate(dec_rev_step, 20, b) in
  iterate(dec_put_step, buf_u64(b1, 1080), b1);

/// Write default root path /opt/gs-code-live into offset 0.
effect(mmap) fn init_default_root(b: int) -> int =
  let _p = buf_set_u64(b, 1064, 0) in
  let b1 = put_b(put_b(put_b(put_b(put_b(put_b(put_b(put_b(b, 47), 111), 112), 116), 47), 103), 115), 45) in
  let b2 = put_b(put_b(put_b(put_b(put_b(put_b(put_b(put_b(b1, 99), 111), 100), 101), 45), 108), 105), 118) in
  let b3 = put_b(put_b(b2, 101), 0) in
  let _l = buf_set_u64(b3, 1160, 17) in
  b3;

/// Write /usr/local/libexec/gs/gs_selfhost_fp_cache.elf into offset 2048.
effect(mmap) fn init_cache_path(b: int) -> int =
  let _p = buf_set_u64(b, 1064, 2048) in
  let b1 = put_b(put_b(put_b(put_b(put_b(put_b(put_b(put_b(b, 47), 117), 115), 114), 47), 108), 111), 99) in
  let b2 = put_b(put_b(put_b(put_b(put_b(put_b(put_b(put_b(b1, 97), 108), 47), 108), 105), 98), 101), 120) in
  let b3 = put_b(put_b(put_b(put_b(put_b(put_b(put_b(put_b(b2, 101), 99), 47), 103), 115), 47), 103), 115) in
  let b4 = put_b(put_b(put_b(put_b(put_b(put_b(put_b(put_b(b3, 95), 115), 101), 108), 102), 104), 111), 115) in
  let b5 = put_b(put_b(put_b(put_b(put_b(put_b(put_b(put_b(b4, 116), 95), 102), 112), 95), 99), 97), 99) in
  put_b(put_b(put_b(put_b(put_b(put_b(put_b(b5, 104), 101), 46), 101), 108), 102), 0);

/// Write /usr/local/bin/gs-seed into offset 2560.
effect(mmap) fn init_seed_path(b: int) -> int =
  let _p = buf_set_u64(b, 1064, 2560) in
  let b1 = put_b(put_b(put_b(put_b(put_b(put_b(put_b(put_b(b, 47), 117), 115), 114), 47), 108), 111), 99) in
  let b2 = put_b(put_b(put_b(put_b(put_b(put_b(put_b(put_b(b1, 97), 108), 47), 98), 105), 110), 47), 103) in
  put_b(put_b(put_b(put_b(put_b(put_b(put_b(b2, 115), 45), 115), 101), 101), 100), 0);

/// Write --fixed-point into offset 3072 and minimal PATH=... env into offset 3264.
effect(mmap) fn init_fp_flag(b: int) -> int =
  let _p = buf_set_u64(b, 1064, 3072) in
  let b1 = put_b(put_b(put_b(put_b(put_b(put_b(put_b(put_b(b, 45), 45), 102), 105), 120), 101), 100), 45) in
  let b2 = put_b(put_b(put_b(put_b(put_b(put_b(b1, 112), 111), 105), 110), 116), 0) in
  let _q = buf_set_u64(b2, 1064, 3264) in
  let b3 = put_b(put_b(put_b(put_b(put_b(put_b(put_b(put_b(b2, 80), 65), 84), 72), 61), 47), 117), 115) in
  let b4 = put_b(put_b(put_b(put_b(put_b(put_b(put_b(put_b(b3, 114), 47), 108), 111), 99), 97), 108), 47) in
  let b5 = put_b(put_b(put_b(put_b(put_b(put_b(put_b(put_b(b4, 98), 105), 110), 58), 47), 117), 115), 114) in
  let b6 = put_b(put_b(put_b(put_b(put_b(put_b(put_b(put_b(b5, 47), 98), 105), 110), 58), 47), 98), 105) in
  put_b(put_b(b6, 110), 0);

/// Write /dev/null into offset 20480.
effect(mmap) fn init_devnull(b: int) -> int =
  let _p = buf_set_u64(b, 1064, 20480) in
  let b1 = put_b(put_b(put_b(put_b(put_b(put_b(put_b(put_b(b, 47), 100), 101), 118), 47), 110), 117), 108) in
  put_b(put_b(b1, 108), 0);

/// Emit common prefix SELFHOST_FP_FASTPATH= into output buffer.
effect(mmap) fn out_prefix(b: int) -> int =
  let b0 = reset_out(b) in
  let b1 = out_ch(out_ch(out_ch(out_ch(out_ch(out_ch(out_ch(out_ch(b0, 83), 69), 76), 70), 72), 79), 83), 84) in
  let b2 = out_ch(out_ch(out_ch(out_ch(out_ch(out_ch(out_ch(out_ch(b1, 95), 70), 80), 95), 70), 65), 83), 84) in
  out_ch(out_ch(out_ch(out_ch(out_ch(b2, 80), 65), 84), 72), 61);

/// Emit SELFHOST_FP_FASTPATH=BAD_ARG\n to stderr and return 2.
effect(mmap, write) fn err_bad_arg(b: int) -> int =
  let b1 = out_prefix(b) in
  let b2 = out_ch(out_ch(out_ch(out_ch(out_ch(out_ch(out_ch(out_ch(b1, 66), 65), 68), 95), 65), 82), 71), 10) in
  flush_out(b2, 2, 2);

/// Emit SELFHOST_FP_FASTPATH=WARM_HIT\n to stdout and return 0.
effect(mmap, write) fn ok_warm_hit(b: int) -> int =
  let b1 = out_prefix(b) in
  let b2 = out_ch(out_ch(out_ch(out_ch(out_ch(out_ch(out_ch(out_ch(b1, 87), 65), 82), 77), 95), 72), 73), 84) in
  flush_out(out_ch(b2, 10), 1, 0);

/// Emit SELFHOST_FP_FASTPATH=COLD_VERIFIED\n to stdout and return 0.
effect(mmap, write) fn ok_cold_verified(b: int) -> int =
  let b1 = out_prefix(b) in
  let b2 = out_ch(out_ch(out_ch(out_ch(out_ch(out_ch(out_ch(out_ch(b1, 67), 79), 76), 68), 95), 86), 69), 82) in
  let b3 = out_ch(out_ch(out_ch(out_ch(out_ch(out_ch(b2, 73), 70), 73), 69), 68), 10) in
  flush_out(b3, 1, 0);

/// Emit SELFHOST_FP_FASTPATH=SELF_HEALED_VERIFIED\n to stdout and return 0.
effect(mmap, write) fn ok_self_healed(b: int) -> int =
  let b1 = out_prefix(b) in
  let b2 = out_ch(out_ch(out_ch(out_ch(out_ch(out_ch(out_ch(out_ch(b1, 83), 69), 76), 70), 95), 72), 69), 65) in
  let b3 = out_ch(out_ch(out_ch(out_ch(out_ch(out_ch(out_ch(out_ch(b2, 76), 69), 68), 95), 86), 69), 82), 73) in
  let b4 = out_ch(out_ch(out_ch(out_ch(out_ch(b3, 70), 73), 69), 68), 10) in
  flush_out(b4, 1, 0);

/// Emit SELFHOST_FP_FASTPATH=MISS_STRICT\n to stderr and return 1.
effect(mmap, write) fn err_miss_strict(b: int) -> int =
  let b1 = out_prefix(b) in
  let b2 = out_ch(out_ch(out_ch(out_ch(out_ch(out_ch(out_ch(out_ch(b1, 77), 73), 83), 83), 95), 83), 84), 82) in
  let b3 = out_ch(out_ch(out_ch(out_ch(b2, 73), 67), 84), 10) in
  flush_out(b3, 2, 1);

/// Emit SELFHOST_FP_FASTPATH=FAIL_CACHE\n to stderr and return 1.
effect(mmap, write) fn err_fail_cache(b: int) -> int =
  let b1 = out_prefix(b) in
  let b2 = out_ch(out_ch(out_ch(out_ch(out_ch(out_ch(out_ch(out_ch(b1, 70), 65), 73), 76), 95), 67), 65), 67) in
  let b3 = out_ch(out_ch(out_ch(b2, 72), 69), 10) in
  flush_out(b3, 2, 1);

/// Emit SELFHOST_FP_FASTPATH=FAIL_FIXED_POINT\n to stderr and return 1.
effect(mmap, write) fn err_fail_fp(b: int) -> int =
  let b1 = out_prefix(b) in
  let b2 = out_ch(out_ch(out_ch(out_ch(out_ch(out_ch(out_ch(out_ch(b1, 70), 65), 73), 76), 95), 70), 73), 88) in
  let b3 = out_ch(out_ch(out_ch(out_ch(out_ch(out_ch(out_ch(out_ch(b2, 69), 68), 95), 80), 79), 73), 78), 84) in
  flush_out(out_ch(b3, 10), 2, 1);

/// Emit SELFHOST_FP_FASTPATH=FAIL_REFRESH\n to stderr and return 1.
effect(mmap, write) fn err_fail_refresh(b: int) -> int =
  let b1 = out_prefix(b) in
  let b2 = out_ch(out_ch(out_ch(out_ch(out_ch(out_ch(out_ch(out_ch(b1, 70), 65), 73), 76), 95), 82), 69), 70) in
  let b3 = out_ch(out_ch(out_ch(out_ch(out_ch(b2, 82), 69), 83), 72), 10) in
  flush_out(b3, 2, 1);

/// Emit SELFHOST_FP_FASTPATH=FAIL_REFRESH_VERIFY\n to stderr and return 1.
effect(mmap, write) fn err_fail_refresh_verify(b: int) -> int =
  let b1 = out_prefix(b) in
  let b2 = out_ch(out_ch(out_ch(out_ch(out_ch(out_ch(out_ch(out_ch(b1, 70), 65), 73), 76), 95), 82), 69), 70) in
  let b3 = out_ch(out_ch(out_ch(out_ch(out_ch(out_ch(out_ch(out_ch(b2, 82), 69), 83), 72), 95), 86), 69), 82) in
  let b4 = out_ch(out_ch(out_ch(out_ch(b3, 73), 70), 89), 10) in
  flush_out(b4, 2, 1);

/// Emit SELFHOST_FP_FASTPATH=FAIL_UNEXPECTED\n to stderr and return 1.
effect(mmap, write) fn err_fail_unexpected(b: int) -> int =
  let b1 = out_prefix(b) in
  let b2 = out_ch(out_ch(out_ch(out_ch(out_ch(out_ch(out_ch(out_ch(b1, 70), 65), 73), 76), 95), 85), 78), 69) in
  let b3 = out_ch(out_ch(out_ch(out_ch(out_ch(out_ch(out_ch(out_ch(b2, 88), 80), 69), 67), 84), 69), 68), 10) in
  flush_out(b3, 2, 1);

/// Emit SELFHOST_FP_FASTPATH=MISSING_CACHE_BIN\n to stderr and return 1.
effect(mmap, write) fn err_missing_bin(b: int) -> int =
  let b1 = out_prefix(b) in
  let b2 = out_ch(out_ch(out_ch(out_ch(out_ch(out_ch(out_ch(out_ch(b1, 77), 73), 83), 83), 73), 78), 71), 95) in
  let b3 = out_ch(out_ch(out_ch(out_ch(out_ch(out_ch(out_ch(out_ch(b2, 67), 65), 67), 72), 69), 95), 66), 73) in
  flush_out(out_ch(out_ch(b3, 78), 10), 2, 1);

/// Match one byte of argv[idx] against --strict.
effect(mmap) fn chk_strict_step(b: int, i: int) -> int =
  let ch = cli_argv_byte(buf_u64(b, 1144), i) in
  let exp = i == 0 ? 45 : (i == 1 ? 45 : (i == 2 ? 115 : (i == 3 ? 116 : (i == 4 ? 114 : (i == 5 ? 105 : (i == 6 ? 99 : (i == 7 ? 116 : 0))))))) in
  ch != exp ? (let _f = buf_set_u64(b, 1152, 0) in b) : b;

/// Match one byte of argv[idx] against --root= prefix (length 7).
effect(mmap) fn chk_root_pfx_step(b: int, i: int) -> int =
  let ch = cli_argv_byte(buf_u64(b, 1144), i) in
  let exp = i == 0 ? 45 : (i == 1 ? 45 : (i == 2 ? 114 : (i == 3 ? 111 : (i == 4 ? 111 : (i == 5 ? 116 : 61))))) in
  ch != exp ? (let _f = buf_set_u64(b, 1152, 0) in b) : b;

/// Copy argv[idx][7 + i] into root buffer offset 0.
effect(mmap) fn copy_root_step(b: int, i: int) -> int =
  buf_u64(b, 1032) != 0 ? b :
  (let ch = cli_argv_byte(buf_u64(b, 1144), 7 + i) in
   ch <= 0 ?
     (let _w = wr_u8(b, i, 0) in
      let _d = buf_set_u64(b, 1032, 1) in
      let _l = buf_set_u64(b, 1160, i) in b) :
     (let _w = wr_u8(b, i, ch) in b));

/// Parse one CLI argument at index i (1-based via i+1).
effect(mmap) fn parse_arg_step(b: int, i: int) -> int =
  buf_u64(b, 1168) != 0 ? b :
  (let idx = i + 1 in
   let _ai = buf_set_u64(b, 1144, idx) in
   let _ok = buf_set_u64(b, 1152, 1) in
   let bs = iterate(chk_strict_step, 9, b) in
   buf_u64(bs, 1152) != 0 ?
     (let _st = buf_set_u64(bs, 1176, 1) in bs) :
     (let _ok2 = buf_set_u64(bs, 1152, 1) in
      let br = iterate(chk_root_pfx_step, 7, bs) in
      buf_u64(br, 1152) == 0 ?
        (let _bad = buf_set_u64(br, 1168, 1) in br) :
        (let _d = buf_set_u64(br, 1032, 0) in
         let _l = buf_set_u64(br, 1160, 0) in
         let bc = iterate(copy_root_step, 1000, br) in
         buf_u64(bc, 1160) == 0 ?
           (let _bad2 = buf_set_u64(bc, 1168, 1) in bc) : bc)));

/// Append /.gs-cache/selfhost-fp.key at cursor 1064.
effect(mmap) fn append_key_suffix(b: int) -> int =
  let b1 = put_b(put_b(put_b(put_b(put_b(put_b(put_b(put_b(b, 47), 46), 103), 115), 45), 99), 97), 99) in
  let b2 = put_b(put_b(put_b(put_b(put_b(put_b(put_b(put_b(b1, 104), 101), 47), 115), 101), 108), 102), 104) in
  let b3 = put_b(put_b(put_b(put_b(put_b(put_b(put_b(put_b(b2, 111), 115), 116), 45), 102), 112), 46), 107) in
  put_b(put_b(b3, 101), 121);

/// Build key path (3584) and prev_key path (4096) with current PID suffix.
effect(mmap) fn build_key_paths(b: int, pid: int) -> int =
  let b1 = copy_z(b, 0, 3584, 960) in
  let l1 = buf_u64(b1, 1056) in
  let _p1 = buf_set_u64(b1, 1064, 3584 + l1) in
  let b2 = put_b(append_key_suffix(b1), 0) in
  let b3 = copy_z(b2, 0, 4096, 960) in
  let l2 = buf_u64(b3, 1056) in
  let _p2 = buf_set_u64(b3, 1064, 4096 + l2) in
  let b4 = append_key_suffix(b3) in
  let b5 = put_b(put_b(put_b(put_b(put_b(put_b(b4, 46), 112), 114), 101), 118), 46) in
  put_b(put_dec(b5, pid), 0);

/// Trim trailing CR/LF from stdout capture buffer (8192) length in slot 1184.
effect(mmap) fn trim_step(b: int, i: int) -> int =
  let n = buf_u64(b, 1184) in
  n == 0 ? b :
  (let ch = rd_u8(b, 8192 + n - 1) in
   (ch == 10 ? 1 : (ch == 13 ? 1 : 0)) != 0 ?
     (let _u = buf_set_u64(b, 1184, n - 1) in b) : b);

/// Read pipe fd (slot 1216) into capture buffer 8192 until EOF or 8191 bytes.
effect(mmap, read) fn read_pipe_step(b: int, i: int) -> int =
  buf_u64(b, 1224) != 0 ? b :
  (let tot = buf_u64(b, 1184) in
   tot >= 8191 ? (let _d = buf_set_u64(b, 1224, 1) in b) :
   (let nr = sys_read(buf_u64(b, 1216), b + 8192 + tot, 8191 - tot) in
    nr <= 0 ? (let _d = buf_set_u64(b, 1224, 1) in b) :
    (let _u = buf_set_u64(b, 1184, tot + nr) in b)));

/// Spawn binary at path_off with optional arg1_off (0 if none), capture stdout into 8192.
/// Stores trimmed byte length in slot 1184 and exit code (or 127 on error) in slot 1192.
effect(mmap, openat, read, close, fork, pipe2, dup2, execve, wait4, exit) fn run_capture(b: int, path_off: int, arg1_off: int) -> int =
  let _a0 = buf_set_u64(b, 3200, b + path_off) in
  let _a1 = buf_set_u64(b, 3208, arg1_off != 0 ? b + arg1_off : 0) in
  let _a2 = buf_set_u64(b, 3216, 0) in
  let _e0 = buf_set_u64(b, 3232, b + 3264) in
  let _e1 = buf_set_u64(b, 3240, 0) in
  let _pf = buf_set_u64(b, 3400, 0) in
  let prc = sys_pipe2(b + 3400, 0) in
  prc < 0 ? (let _l = buf_set_u64(b, 1184, 0) in let _r = buf_set_u64(b, 1192, 127) in b) :
  (let pw = buf_u64(b, 3400) in
   let rfd = pw & 4294967295 in
   let wfd = (pw >> 32) & 4294967295 in
   let pid = sys_fork() in
   pid < 0 ?
     (let _c1 = sys_close(rfd) in
      let _c2 = sys_close(wfd) in
      let _l = buf_set_u64(b, 1184, 0) in
      let _r = buf_set_u64(b, 1192, 127) in b) :
   pid == 0 ?
     (let _c1 = sys_close(rfd) in
      let _d1 = sys_dup2(wfd, 1) in
      let _c2 = sys_close(wfd) in
      let dn = sys_openat(0 - 100, b + 20480, 131073, 0) in
      let _d2 = dn >= 0 ? sys_dup2(dn, 2) : 0 in
      let _c3 = dn >= 0 ? sys_close(dn) : 0 in
      let _ex = sys_execve(b + path_off, b + 3200, b + 3232) in
      let _qt = sys_exit(127) in b) :
     (let _c2 = sys_close(wfd) in
      let _rf = buf_set_u64(b, 1216, rfd) in
      let _df = buf_set_u64(b, 1224, 0) in
      let _nl0 = buf_set_u64(b, 1184, 0) in
      let brd = iterate(read_pipe_step, 32, b) in
      let _c1 = sys_close(rfd) in
      let _z = buf_set_u64(brd, 3416, 0) in
      let _w = sys_wait4(pid, brd + 3416, 0, 0) in
      let st = buf_u64(brd, 3416) & 4294967295 in
      let rc = (st & 127) == 0 ? ((st >> 8) & 255) : 128 + (st & 127) in
      let n0 = buf_u64(brd, 1184) in
      let _t = wr_u8(brd, 8192 + n0, 0) in
      let _rc = buf_set_u64(brd, 1192, rc) in
      iterate(trim_step, 4, brd)));

/// Check if captured stdout equals FP_CACHE_HIT (12 bytes).
effect(mmap) fn eq_fp_hit(b: int) -> int =
  buf_u64(b, 1184) != 12 ? 0 :
  (rd_u8(b, 8192) == 70 ? 1 : 0) &
  (rd_u8(b, 8193) == 80 ? 1 : 0) &
  (rd_u8(b, 8194) == 95 ? 1 : 0) &
  (rd_u8(b, 8195) == 67 ? 1 : 0) &
  (rd_u8(b, 8196) == 65 ? 1 : 0) &
  (rd_u8(b, 8197) == 67 ? 1 : 0) &
  (rd_u8(b, 8198) == 72 ? 1 : 0) &
  (rd_u8(b, 8199) == 69 ? 1 : 0) &
  (rd_u8(b, 8200) == 95 ? 1 : 0) &
  (rd_u8(b, 8201) == 72 ? 1 : 0) &
  (rd_u8(b, 8202) == 73 ? 1 : 0) &
  (rd_u8(b, 8203) == 84 ? 1 : 0);

/// Check if captured stdout equals FP_CACHE_FAIL (13 bytes).
effect(mmap) fn eq_fp_fail(b: int) -> int =
  buf_u64(b, 1184) != 13 ? 0 :
  (rd_u8(b, 8192) == 70 ? 1 : 0) &
  (rd_u8(b, 8193) == 80 ? 1 : 0) &
  (rd_u8(b, 8194) == 95 ? 1 : 0) &
  (rd_u8(b, 8195) == 67 ? 1 : 0) &
  (rd_u8(b, 8196) == 65 ? 1 : 0) &
  (rd_u8(b, 8197) == 67 ? 1 : 0) &
  (rd_u8(b, 8198) == 72 ? 1 : 0) &
  (rd_u8(b, 8199) == 69 ? 1 : 0) &
  (rd_u8(b, 8200) == 95 ? 1 : 0) &
  (rd_u8(b, 8201) == 70 ? 1 : 0) &
  (rd_u8(b, 8202) == 65 ? 1 : 0) &
  (rd_u8(b, 8203) == 73 ? 1 : 0) &
  (rd_u8(b, 8204) == 76 ? 1 : 0);

/// Check if captured stdout equals FP_CACHE_COLD_WRITTEN (21 bytes).
effect(mmap) fn eq_fp_cold(b: int) -> int =
  buf_u64(b, 1184) != 21 ? 0 :
  (rd_u8(b, 8192) == 70 ? 1 : 0) &
  (rd_u8(b, 8193) == 80 ? 1 : 0) &
  (rd_u8(b, 8194) == 95 ? 1 : 0) &
  (rd_u8(b, 8195) == 67 ? 1 : 0) &
  (rd_u8(b, 8196) == 65 ? 1 : 0) &
  (rd_u8(b, 8197) == 67 ? 1 : 0) &
  (rd_u8(b, 8198) == 72 ? 1 : 0) &
  (rd_u8(b, 8199) == 69 ? 1 : 0) &
  (rd_u8(b, 8200) == 95 ? 1 : 0) &
  (rd_u8(b, 8201) == 67 ? 1 : 0) &
  (rd_u8(b, 8202) == 79 ? 1 : 0) &
  (rd_u8(b, 8203) == 76 ? 1 : 0) &
  (rd_u8(b, 8204) == 68 ? 1 : 0) &
  (rd_u8(b, 8205) == 95 ? 1 : 0) &
  (rd_u8(b, 8206) == 87 ? 1 : 0) &
  (rd_u8(b, 8207) == 82 ? 1 : 0) &
  (rd_u8(b, 8208) == 73 ? 1 : 0) &
  (rd_u8(b, 8209) == 84 ? 1 : 0) &
  (rd_u8(b, 8210) == 84 ? 1 : 0) &
  (rd_u8(b, 8211) == 69 ? 1 : 0) &
  (rd_u8(b, 8212) == 78 ? 1 : 0);

/// Return expected byte i of ZERO_DEPENDENCY_SELFHOST_BOOTSTRAP_OK 5/5 (41 bytes).
fn fp_ok_byte(i: int) -> int =
  i < 8 ? (i == 0 ? 90 : (i == 1 ? 69 : (i == 2 ? 82 : (i == 3 ? 79 : (i == 4 ? 95 : (i == 5 ? 68 : (i == 6 ? 69 : 80))))))) :
  i < 16 ? (i == 8 ? 69 : (i == 9 ? 78 : (i == 10 ? 68 : (i == 11 ? 69 : (i == 12 ? 78 : (i == 13 ? 67 : (i == 14 ? 89 : 95))))))) :
  i < 24 ? (i == 16 ? 83 : (i == 17 ? 69 : (i == 18 ? 76 : (i == 19 ? 70 : (i == 20 ? 72 : (i == 21 ? 79 : (i == 22 ? 83 : 84))))))) :
  i < 32 ? (i == 24 ? 95 : (i == 25 ? 66 : (i == 26 ? 79 : (i == 27 ? 79 : (i == 28 ? 84 : (i == 29 ? 83 : (i == 30 ? 84 : 82))))))) :
  (i == 32 ? 65 : (i == 33 ? 80 : (i == 34 ? 95 : (i == 35 ? 79 : (i == 36 ? 75 : (i == 37 ? 32 : (i == 38 ? 53 : (i == 39 ? 47 : 53))))))));

/// Single-pass substring match step for ZERO_DEPENDENCY_SELFHOST_BOOTSTRAP_OK 5/5.
effect(mmap) fn find_fp_ok_step(b: int, i: int) -> int =
  buf_u64(b, 1200) != 0 ? b :
  (let k = buf_u64(b, 1208) in
   let ch = rd_u8(b, 8192 + i) in
   ch == fp_ok_byte(k) ?
     (k + 1 == 41 ? (let _f = buf_set_u64(b, 1200, 1) in b) : (let _k = buf_set_u64(b, 1208, k + 1) in b)) :
     (let _k = buf_set_u64(b, 1208, ch == 90 ? 1 : 0) in b));

/// Return 1 if capture buffer contains ZERO_DEPENDENCY_SELFHOST_BOOTSTRAP_OK 5/5.
effect(mmap) fn has_fp_ok(b: int) -> int =
  let _f = buf_set_u64(b, 1200, 0) in
  let _k = buf_set_u64(b, 1208, 0) in
  let b1 = iterate(find_fp_ok_step, buf_u64(b, 1184), b) in
  buf_u64(b1, 1200);

/// Self-heal stale cache key: verify fixed-point, rotate key, refresh, unlink prev, verify hit.
effect(mmap, openat, read, write, close, fork, pipe2, dup2, execve, wait4, exit, rename, unlink, getpid) fn do_self_heal(b: int) -> int =
  let bf = run_capture(b, 2560, 3072) in
  (buf_u64(bf, 1192) != 0 ? 1 : (has_fp_ok(bf) == 0 ? 1 : 0)) != 0 ?
    err_fail_fp(bf) :
    (let bk = build_key_paths(bf, sys_getpid()) in
     let ren_rc = sys_rename(bk + 3584, bk + 4096) in
     let br = run_capture(bk, 2048, 0) in
     (buf_u64(br, 1192) != 0 ? 1 : (eq_fp_cold(br) == 0 ? 1 : 0)) != 0 ?
       (let _rs = ren_rc == 0 ? sys_rename(br + 4096, br + 3584) : 0 in
        err_fail_refresh(br)) :
       (let _ul = ren_rc == 0 ? sys_unlink(br + 4096) : 0 in
        let bv = run_capture(br, 2048, 0) in
        (buf_u64(bv, 1192) != 0 ? 1 : (eq_fp_hit(bv) == 0 ? 1 : 0)) != 0 ?
          err_fail_refresh_verify(bv) :
          ok_self_healed(bv)));

/// Entrypoint: parse --strict / --root=<path>, chdir, run cache gate and optional self-heal.
effect(mmap, openat, read, write, close, fork, pipe2, dup2, execve, wait4, exit, chdir, rename, unlink, getpid) fn main() -> int =
  let b0 = sys_mmap_rw(131072) in
  let b1 = init_devnull(init_fp_flag(init_seed_path(init_cache_path(init_default_root(b0))))) in
  let _s1 = buf_set_u64(b1, 1168, 0) in
  let _s2 = buf_set_u64(b1, 1176, 0) in
  let ac = cli_argc() in
  let b2 = ac > 1 ? iterate(parse_arg_step, ac - 1, b1) : b1 in
  buf_u64(b2, 1168) != 0 ? err_bad_arg(b2) :
  (let fd_chk = sys_openat(0 - 100, b2 + 2048, 131072, 0) in
   fd_chk < 0 ? err_missing_bin(b2) :
   (let _cl = sys_close(fd_chk) in
    let cd = sys_chdir(b2) in
    cd < 0 ? err_fail_cache(b2) :
    (let bc = run_capture(b2, 2048, 0) in
     let strict = buf_u64(bc, 1176) in
     buf_u64(bc, 1192) == 0 ?
       (eq_fp_hit(bc) != 0 ? ok_warm_hit(bc) :
        eq_fp_cold(bc) != 0 ?
          (strict != 0 ? err_miss_strict(bc) :
           (let bf = run_capture(bc, 2560, 3072) in
            (buf_u64(bf, 1192) != 0 ? 1 : (has_fp_ok(bf) == 0 ? 1 : 0)) != 0 ?
              err_fail_fp(bf) : ok_cold_verified(bf))) :
        err_fail_unexpected(bc)) :
       ((strict == 0 ? (eq_fp_fail(bc) != 0 ? 1 : 0) : 0) != 0 ?
          do_self_heal(bc) : err_fail_cache(bc)))));
