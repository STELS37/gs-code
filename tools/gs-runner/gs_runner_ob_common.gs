// tools/gs-runner/gs_runner_ob_common.gs
// Shared output-buffer, integer formatting, uint parsing, and selftest helpers.

/// Read an unsigned byte value (0..255) from buffer `p` at offset `off`.
fn ub(p:int, off:int) -> int = buf_byte(p, off) & 255;
/// Write a single byte `v` into buffer `p` at offset `off` and return `p`.
fn wr_b(p:int, off:int, v:int) -> int =
  let r = buf_set_byte(p, off, v & 255) in (r >= 0) ? p : p;
/// Load a 64-bit state slot at index `slot` from runner state buffer `st`.
fn w24_rob_sget(st:int, slot:int) -> int = buf_u64(st, slot * 8);
/// Append four raw bytes `(a, b, c, d)` to the output buffer in state `st`.
fn w24_rob_ob_put4(st:int, a:int, b:int, c:int, d:int) -> int = w24_rob_ob_put(w24_rob_ob_put(w24_rob_ob_put(w24_rob_ob_put(st, a), b), c), d);
/// Accumulate one ASCII decimal digit into `acc` while parsing an unsigned integer at `p`.
fn w24_rob_parse_uint_step(acc:int, i:int, p:int) -> int =
  acc < 0 ? acc :
  let c = buf_byte(p, i) in
  (c >= 48 && c <= 57) ? (acc * 10 + (c - 48)) : (0 - acc - 1);
/// Parse a NUL-terminated unsigned decimal integer from C-string `p`.
fn w24_rob_parse_uint(p:int) -> int =
  let r = iterate(w24_rob_parse_uint_step, 10, 0, p) in
  r < 0 ? (0 - r - 1) : r;

/// Append a single byte `c` to the output buffer in state `st`, flushing when full.
fn w24_rob_ob_put(st:int, c:int) -> int =
  let p = w24_rob_sget(st, 0) in
  let u = wr_b(st + 1024, p, c) in
  w34_rob_sset(st + (u & 0), 0, p + 1);

/// Flush the buffered output bytes in state `st` to stdout and reset the buffer cursor.
fn w24_rob_ob_flush(st:int) -> int =
  let n = w24_rob_sget(st, 0) in
  let w = sys_write(1, st + 1024, n) in
  w34_rob_sset(st + (w & 0), 0, 0);

/// Extract the next least-significant base-10 digit of `acc` into the temporary reverse digit buffer.
fn w24_rob_rev_digit_step(acc:int, i:int, st:int) -> int =
  acc < 0 ? acc :
  let cnt = w24_rob_sget(st, 9) in
  let u0 = wr_b(st + 1536, cnt, 48 + (acc % 10)) in
  let u1 = w34_rob_sset(st + (u0 & 0), 9, cnt + 1) in
  let next = acc / 10 in
  next == 0 ? ((0 - 1) + (u1 & 0)) : (next + (u1 & 0));

/// Emit one reversed digit byte from the temporary digit buffer into the output buffer.
fn w24_rob_emit_rev_step(acc:int, i:int, st:int) -> int =
  let cnt = w24_rob_sget(st, 9) in
  let ch = buf_byte(st + 1536, cnt - 1 - i) in
  let u = w24_rob_ob_put(st, ch) in acc + (u & 0);

/// Format signed integer `v` as decimal ASCII and append it to the output buffer in `st`.
fn w24_rob_ob_put_int(st:int, v:int) -> int =
  let s0 = v < 0 ? w24_rob_ob_put(st, 45) : st in
  let av = v < 0 ? (0 - v) : v in
  let s1 = w34_rob_sset(s0, 9, 0) in
  let r0 = iterate(w24_rob_rev_digit_step, 22, av, s1) in
  let cnt = w24_rob_sget(s1 + (r0 & 0), 9) in
  let r1 = iterate(w24_rob_emit_rev_step, cnt, 0, s1) in
  s1 + (r1 & 0);

/// Increment the pass counter (slot 7) when `cond == 1`, otherwise the fail counter (slot 8).
fn w24_rob_st_check(st:int, cond:int) -> int = cond == 1 ? w34_rob_sset(st, 7, w24_rob_sget(st, 7) + 1) : w34_rob_sset(st, 8, w24_rob_sget(st, 8) + 1);

/// Return 1 if C-string `p` equals `--selftest`, else 0.
fn w24_rob_is_selftest_arg(p:int) -> int = 
  (buf_byte(p, 0) == 45 && buf_byte(p, 1) == 45 && buf_byte(p, 2) == 115 && buf_byte(p, 3) == 101 && buf_byte(p, 4) == 108 && buf_byte(p, 5) == 102 && buf_byte(p, 6) == 116 && buf_byte(p, 7) == 101 && buf_byte(p, 8) == 115 && buf_byte(p, 9) == 116 && buf_byte(p, 10) == 0) ? 1 : 0;

/// Fold one byte at offset `i` of `buf` into the 62-bit masked FNV-1a hash `h`.
fn fnv_step_cb(h:int, i:int, buf:int) -> int =
  let x = h ^ buf_byte(buf, i) in
  (x * 1099511628211) & 4611686018427387903;

/// Fold one 64-bit little-endian word at index `i` of `buf` into the masked FNV-1a hash `h`.
fn fnv_w8_step(h:int, i:int, buf:int) -> int =
  let w = buf_u64(buf, i * 8) in
  let x = h ^ w in
  (x * 1099511628211) & 4611686018427387903;

/// Compute the masked FNV-1a hash of `n` bytes starting at `buf` using 8-byte steps plus tail.
fn fnv_buf(buf:int, n:int) -> int =
  let wcnt = n / 8 in
  let h0 = iterate(fnv_w8_step, wcnt, 1469598103934665603, buf) in
  let rem = n - wcnt * 8 in
  rem == 0 ? h0 : iterate(fnv_step_cb, rem, h0, buf + wcnt * 8);

/// Write the NUL-terminated `--selftest` literal into state buffer `st + 600`.
fn init_selftest_str(st:int) -> int =
  let p = st + 600 in
  let p0 = wr_b(p, 0, 45) in
  let p1 = wr_b(p0, 1, 45) in
  let p2 = wr_b(p1, 2, 115) in
  let p3 = wr_b(p2, 3, 101) in
  let p4 = wr_b(p3, 4, 108) in
  let p5 = wr_b(p4, 5, 102) in
  let p6 = wr_b(p5, 6, 116) in
  let p7 = wr_b(p6, 7, 101) in
  let p8 = wr_b(p7, 8, 115) in
  let p9 = wr_b(p8, 9, 116) in
  let p10 = wr_b(p9, 10, 0) in st + (p10 & 0);

/// Normalize a POSIX `waitpid` status word `ws` into an exit code or `128 + signal`.
fn w_exit_norm(ws:int) -> int =
  let sig = ws & 127 in
  sig == 0 ? ((ws & 65280) / 256) : (128 + sig);

/// Fork and execute binary `bin` with captured stdout pipe, recording exit code and output hash in `st`.
fn run_once(st:int, bin:int) -> int =
  let pout = st + 512 in
  let r0 = sys_pipe2(pout, 0) in
  r0 < 0 ? (let u = w34_rob_sset(st, 5, 255) in (0 - 1) + (u & 0)) :
  let out_r = bslice_get_u32_le(pout, 0) in
  let out_w = bslice_get_u32_le(pout, 4) in
  let u1 = bslice_put_u64_le_ret(st, 544, bin) in
  let u2 = bslice_put_u64_le_ret(u1, 552, st + 600) in
  let u3 = bslice_put_u64_le_ret(u2, 560, 0) in
  let u4 = bslice_put_u64_le_ret(u3, 576, 0) in
  let pid = sys_fork() + (u4 & 0) in
  pid < 0 ? (
    let c0 = sys_close(out_r) in
    let c1 = sys_close(out_w + (c0 & 0)) in
    let u = w34_rob_sset(st + (c1 & 0), 5, 254) in
    (0 - 2) + (u & 0)
  ) :
  pid == 0 ? (
    let c0 = sys_close(out_r) in
    let d1 = sys_dup2(out_w + (c0 & 0), 1) in
    let d2 = sys_dup2(out_w + (d1 & 0), 2) in
    let c1 = sys_close(out_w + (d2 & 0)) in
    let ex = sys_execve(bin + (c1 & 0), st + 544, st + 576) in
    sys_exit(127 + (ex & 0))
  ) :
  let c0 = sys_close(out_w) in
  let n = sys_read(out_r + (c0 & 0), st + 4096, 65536) in
  let nsafe = n > 0 ? n : 0 in
  let c1 = sys_close(out_r + (n & 0)) in
  let zw = buf_set_u64(st + (c1 & 0), 528, 0) in
  let wp = sys_wait4(pid + (zw & 0), st + 528, 0, 0) in
  let rc = wp < 0 ? 253 : w_exit_norm(bslice_get_u32_le(st, 528)) in
  let u5 = w34_rob_sset(st, 5, rc) in
  let u6 = w34_rob_sset(u5, 6, fnv_buf(st + 4096, nsafe)) in
  rc + (u6 & 0);

/// Fork and directly execute binary `bin` with explicit `argv_ptr` vector, storing exit status in `st`.
fn run_direct_argv(st:int, bin:int, argv_ptr:int) -> int =
  let u0 = buf_set_u64(st, 576, 0) in
  let pid = sys_fork() + (u0 & 0) in
  pid < 0 ? 254 :
  pid == 0 ? (
    let ex = sys_execve(bin, argv_ptr, st + 576) in
    sys_exit(127 + (ex & 0))
  ) :
  let zw = buf_set_u64(st, 528, 0) in
  let wp = sys_wait4(pid + (zw & 0), st + 528, 0, 0) in
  wp < 0 ? 253 : w_exit_norm(bslice_get_u32_le(st, 528));

/// Populate one direct-exec `argv` slot in `st + 16384` from CLI argument `idx + 2`.
fn fill_cli_argv_step(acc:int, idx:int, st:int) -> int =
  let u = buf_set_u64(st, 16384 + idx * 8, cli_argv_ptr(idx + 2)) in
  acc + (u & 0);

/// Build an `argv` array from CLI arguments and invoke `run_direct_argv` without a shell.
fn run_direct_exec_cli(st:int, argc:int) -> int =
  argc < 3 ? 201 :
  let n = (argc - 2) > 63 ? 63 : (argc - 2) in
  let r0 = iterate(fill_cli_argv_step, n, 0, st) in
  let z = buf_set_u64(st + (r0 & 0), 16384 + n * 8, 0) in
  let bin = cli_argv_ptr(2) in
  run_direct_argv(st + (z & 0), bin, st + 16384);

/// Return 1 if byte `c` is a forbidden shell metacharacter, else 0.
fn is_shell_meta(c:int) -> int =
  (c == 59 || c == 38 || c == 124 || c == 60 || c == 62 ||
   c == 36 || c == 96 || c == 40 || c == 41 || c == 39 ||
   c == 34 || c == 92 || c == 42 || c == 63) ? 1 : 0;

/// Check byte `i` of C-string `p` for shell metacharacters, short-circuiting once found.
fn scan_meta_step(found:int, i:int, p:int) -> int =
  found != 0 ? found :
  let c = buf_byte(p, i) in
  c == 0 ? 0 : (is_shell_meta(c) != 0 ? 1 : 0);

/// Return 1 if any byte in the first `max_len` bytes of `p` is a shell metacharacter.
fn has_shell_meta(p:int, max_len:int) -> int = iterate(scan_meta_step, max_len, 0, p);

/// Return 1 if C-string `p` names a shell interpreter such as `sh` or `/bin/sh`.
fn is_sh_tok_cstr(p:int) -> int =
  (buf_byte(p, 0) == 115 && buf_byte(p, 1) == 104 && buf_byte(p, 2) == 0) ? 1 :
  (buf_byte(p, 0) == 47 && buf_byte(p, 1) == 98 && buf_byte(p, 2) == 105 && buf_byte(p, 3) == 110 &&
   buf_byte(p, 4) == 47 && buf_byte(p, 5) == 115 && buf_byte(p, 6) == 104 && buf_byte(p, 7) == 0) ? 1 :
  (buf_byte(p, 0) == 47 && buf_byte(p, 1) == 117 && buf_byte(p, 2) == 115 && buf_byte(p, 3) == 114 &&
   buf_byte(p, 4) == 47 && buf_byte(p, 5) == 98 && buf_byte(p, 6) == 105 && buf_byte(p, 7) == 110 &&
   buf_byte(p, 8) == 47 && buf_byte(p, 9) == 115 && buf_byte(p, 10) == 104 && buf_byte(p, 11) == 0) ? 1 : 0;

/// Return 1 if slice `(p, n)` equals the literal `default` profile token.
fn is_default_prof_tok(p:int, n:int) -> int =
  (n == 7 && buf_byte(p, 0) == 100 && buf_byte(p, 1) == 101 && buf_byte(p, 2) == 102 &&
   buf_byte(p, 3) == 97 && buf_byte(p, 4) == 117 && buf_byte(p, 5) == 108 && buf_byte(p, 6) == 116) ? 1 : 0;

/// Compare byte `i` of the active TSV profile filter against the candidate slice.
fn tsv_eq_step(ok:int, i:int, st:int) -> int =
  ok == 0 ? 0 :
  (buf_byte(w24_rob_sget(st, 31), i) == buf_byte(w24_rob_sget(st, 40), i) ? 1 : 0);

/// Return 1 if TSV profile token `(p, plen)` matches the configured profile filter in `st`.
fn tsv_profile_matches(st:int, p:int, plen:int) -> int =
  let fp = w24_rob_sget(st, 31) in
  let fl = w24_rob_sget(st, 32) in
  fp == 0 ? is_default_prof_tok(p, plen) :
  w34_rob_is_all_prof(fp, fl) == 1 ? 1 :
  plen != fl ? 0 :
  let s0 = w34_rob_sset(st, 40, p) in
  iterate(tsv_eq_step, fl, 1, s0);

/// Accumulate one ASCII decimal digit while parsing an unsigned 8-bit integer (`0..255`).
fn tsv_u8_step(acc:int, i:int, st:int) -> int =
  acc < 0 ? acc :
  let c = buf_byte(w24_rob_sget(st, 40), i) in
  (c < 48 || c > 57) ? (0 - 1) :
  let nv = acc * 10 + (c - 48) in
  nv > 255 ? (0 - 1) : nv;

/// Parse a 1..3-digit unsigned decimal integer from slice `(p, plen)`, returning -1 on error.
fn tsv_parse_u8(st:int, p:int, plen:int) -> int =
  (plen <= 0 || plen > 3) ? (0 - 1) :
  let s0 = w34_rob_sset(st, 40, p) in
  iterate(tsv_u8_step, plen, 0, s0);

/// Copy byte `i` of a TSV argument slice into the staging buffer stored in slot 41.
fn tsv_copy_arg_step(acc:int, i:int, st:int) -> int =
  let u = wr_b(w24_rob_sget(st, 41), i, buf_byte(w24_rob_sget(st, 40), i)) in
  acc + (u & 0);

/// Return non-zero if any byte in 64-bit word `w` equals `pat8` (8x target byte).
fn tsv_swar_eq_mask(w:int, pat8:int) -> int =
  let x = w ^ pat8 in
  (x - 72340172838076673) & (x ^ (0 - 1)) & (0 - 9187201950435737472);

/// Return index (0..7) of first byte matching `b` in `buf[pos..pos+8)`, or 8 if none.
fn tsv_first_b8(buf:int, pos:int, b:int) -> int =
  buf_byte(buf, pos) == b ? 0 :
  buf_byte(buf, pos + 1) == b ? 1 :
  buf_byte(buf, pos + 2) == b ? 2 :
  buf_byte(buf, pos + 3) == b ? 3 :
  buf_byte(buf, pos + 4) == b ? 4 :
  buf_byte(buf, pos + 5) == b ? 5 :
  buf_byte(buf, pos + 6) == b ? 6 :
  buf_byte(buf, pos + 7) == b ? 7 : 8;

/// Advance cursor `pos` in the TSV input buffer until newline or buffer end (8B SWAR).
fn tsv_find_nl_step(pos:int, i:int, st:int) -> int =
  let n = w24_rob_sget(st, 14) in
  pos >= n ? pos :
  let buf = st + 131072 in
  pos + 8 <= n ? (
    tsv_swar_eq_mask(buf_u64(buf, pos), 723401728380766730) == 0 ? (pos + 8) :
    pos + tsv_first_b8(buf, pos, 10)
  ) : (buf_byte(buf, pos) == 10 ? pos : pos + 1);

/// Advance cursor `pos` in the TSV line buffer until tab or line end (8B SWAR).
fn tsv_find_tab_step(pos:int, i:int, st:int) -> int =
  let end = w24_rob_sget(st, 36) in
  pos >= end ? pos :
  let buf = st + 131072 in
  pos + 8 <= end ? (
    tsv_swar_eq_mask(buf_u64(buf, pos), 651061555542690057) == 0 ? (pos + 8) :
    pos + tsv_first_b8(buf, pos, 9)
  ) : (buf_byte(buf, pos) == 9 ? pos : pos + 1);

/// Return 1 if C-string `p` equals the `--seed` CLI flag.
fn is_seed_flag(p:int) -> int =
  (buf_byte(p, 0) == 45 && buf_byte(p, 1) == 45 && buf_byte(p, 2) == 115 && buf_byte(p, 3) == 101 &&
   buf_byte(p, 4) == 101 && buf_byte(p, 5) == 100 && buf_byte(p, 6) == 0) ? 1 : 0;

/// Return 1 if slice `(p, n)` equals the `@GS_SEED` placeholder token.
fn is_gs_seed_tok(p:int, n:int) -> int =
  (n == 9 && buf_byte(p, 0) == 64 && buf_byte(p, 1) == 71 && buf_byte(p, 2) == 83 &&
   buf_byte(p, 3) == 95 && buf_byte(p, 4) == 83 && buf_byte(p, 5) == 69 && buf_byte(p, 6) == 69 &&
   buf_byte(p, 7) == 68 && buf_byte(p, 8) == 64) ? 1 : 0;

/// Write the default `./bootstrap/gs-seed.x86_64.elf` path into `st + 1032192`.
fn init_default_seed_str(st:int) -> int =
  let d = st + 1032192 in
  let d = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(d, 0, 46), 1, 47), 2, 98), 3, 111), 4, 111), 5, 116) in
  let d = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(d, 6, 115), 7, 116), 8, 114), 9, 97), 10, 112), 11, 47) in
  let d = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(d, 12, 103), 13, 115), 14, 45), 15, 115), 16, 101), 17, 101) in
  let d = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(d, 18, 100), 19, 46), 20, 120), 21, 56), 22, 54), 23, 95) in
  let d = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(d, 24, 54), 25, 52), 26, 46), 27, 101), 28, 108), 29, 102) in
  wr_b(d, 30, 0);

/// Return the configured seed compiler path pointer (slot 44) or initialize and return the default.
fn seed_ptr_or_default(st:int) -> int =
  let sp = w24_rob_sget(st, 44) in
  sp != 0 ? sp : init_default_seed_str(st);

/// Parse one tab-separated field of a TSV runner row and dispatch its handler in `st`.
fn tsv_field_step(fpos:int, fidx:int, st:int) -> int =
  let end = w24_rob_sget(st, 36) in
  (fpos > end || w24_rob_sget(st, 19) != 0) ? fpos :
  let buf = st + 131072 in
  let fend = iterate(tsv_find_tab_step, 128, fpos, st) in
  let flen = fend - fpos in
  (fend < end && buf_byte(buf, fend) != 9) ? (
    let sb = w34_rob_sset(st, 19, 1) in end + 1 + (sb & 0)
  ) :
  flen <= 0 ? (
    let sb = w34_rob_sset(st, 19, 1) in end + 1 + (sb & 0)
  ) :
  let sf = w34_rob_sset(st, 37, fidx + 1) in
  let next_p = fend < end ? fend + 1 : end + 1 in
  fidx == 0 ? (next_p + (sf & 0)) :
  fidx == 1 ? (
    let pm = tsv_profile_matches(sf, buf + fpos, flen) in
    let sp = w34_rob_sset(sf, 33, pm) in
    next_p + (sp & 0)
  ) :
  fidx == 2 ? (
    let rc = tsv_parse_u8(sf, buf + fpos, flen) in
    rc < 0 ? (let sb = w34_rob_sset(sf, 19, 1) in end + 1 + (sb & 0)) :
    (let sr = w34_rob_sset(sf, 34, rc) in next_p + (sr & 0))
  ) :
  let argc = w24_rob_sget(sf, 17) in
  let spos = w24_rob_sget(sf, 18) in
  (argc == 0 && is_gs_seed_tok(buf + fpos, flen) == 1) ? (
    let sd = seed_ptr_or_default(sf) in
    (has_shell_meta(sd, 256) != 0 || is_sh_tok_cstr(sd) != 0) ? (
      let sb = w34_rob_sset(sf, 19, 1) in end + 1 + (sb & 0)
    ) :
    let ap = buf_set_u64(sf, 16384, sd) in
    let s1 = w34_rob_sset(sf + (ap & 0), 17, 1) in
    next_p + (s1 & 0)
  ) :
  (argc >= 32 || spos + flen + 1 >= 32768) ? (
    let sb = w34_rob_sset(sf, 19, 1) in end + 1 + (sb & 0)
  ) :
  let dst = sf + 32768 + spos in
  let s0 = w34_rob_sset(w34_rob_sset(sf, 40, buf + fpos), 41, dst) in
  let cp = iterate(tsv_copy_arg_step, flen, 0, s0) in
  let z0 = wr_b(dst + (cp & 0), flen, 0) in
  (has_shell_meta(dst + (z0 & 0), flen + 1) != 0 || (argc == 0 && is_sh_tok_cstr(dst) != 0)) ? (
    let sb = w34_rob_sset(sf, 19, 1) in end + 1 + (sb & 0)
  ) :
  let ap = buf_set_u64(sf, 16384 + argc * 8, dst) in
  let s1 = w34_rob_sset(w34_rob_sset(sf + (ap & 0), 17, argc + 1), 18, spos + flen + 1) in
  next_p + (s1 & 0);

/// Return 1 if C-string `p` equals the built-in `@cat` command token.
fn is_cat_bin(p:int) -> int = (buf_byte(p, 0) == 64 && buf_byte(p, 1) == 99 && buf_byte(p, 2) == 97 && buf_byte(p, 3) == 116 && buf_byte(p, 4) == 0) ? 1 : 0;

// @capture <out_file> <bin> [arg1 ...]
/// Return 1 if C-string `p` equals the built-in `@capture` command token.
fn is_capture_bin(p:int) -> int =
  (buf_byte(p, 0) == 64 && buf_byte(p, 1) == 99 && buf_byte(p, 2) == 97 && buf_byte(p, 3) == 112 &&
   buf_byte(p, 4) == 116 && buf_byte(p, 5) == 117 && buf_byte(p, 6) == 114 && buf_byte(p, 7) == 101 && buf_byte(p, 8) == 0) ? 1 : 0;

effect(openat, write, close, dup2, fork, execve, wait4, exit_group, fs_rw, mmap)
/// Execute the target binary under `@capture <out_file> <bin> ...`, redirecting stdout to `<out_file>`.
fn run_capture_argv(st:int, argc:int) -> int =
  argc < 3 ? 1 :
  let outp = buf_u64(st, 16384 + 8) in
  let bin = buf_u64(st, 16384 + 16) in
  let ofd = sys_openat(0 - 100, outp, 131649, 420) in
  ofd < 0 ? 1 :
  let u0 = buf_set_u64(st, 576, 0) in
  let pid = sys_fork() + (u0 & 0) in
  pid < 0 ? (254 + (sys_close(ofd) & 0)) :
  pid == 0 ? (
    let d1 = sys_dup2(ofd, 1) in
    let c0 = sys_close(ofd + (d1 & 0)) in
    let ex = sys_execve(bin, st + 16384 + 16 + (c0 & 0), st + 576) in
    sys_exit(127 + (ex & 0))
  ) :
  let cl = sys_close(ofd) in
  let zw = buf_set_u64(st, 528, 0) in
  let wp = sys_wait4(pid + (zw & 0) + (cl & 0), st + 528, 0, 0) in
  wp < 0 ? 253 : w_exit_norm(bslice_get_u32_le(st, 528));

// @stdin <in_file> <bin> [arg1 ...]
/// Return 1 if C-string `p` equals the built-in `@stdin` command token.
fn is_stdin_bin(p:int) -> int =
  (buf_byte(p, 0) == 64 && buf_byte(p, 1) == 115 && buf_byte(p, 2) == 116 &&
   buf_byte(p, 3) == 100 && buf_byte(p, 4) == 105 && buf_byte(p, 5) == 110 && buf_byte(p, 6) == 0) ? 1 : 0;

effect(openat, close, dup2, fork, execve, wait4, exit_group, fs_ro, mmap)
/// Execute the target binary under `@stdin <in_file> <bin> ...`, redirecting stdin from `<in_file>`.
fn run_stdin_argv(st:int, argc:int) -> int =
  argc < 3 ? 1 :
  let inp = buf_u64(st, 16384 + 8) in
  let bin = buf_u64(st, 16384 + 16) in
  let ifd = sys_openat(0 - 100, inp, 131072, 0) in
  ifd < 0 ? 1 :
  let u0 = buf_set_u64(st, 576, 0) in
  let pid = sys_fork() + (u0 & 0) in
  pid < 0 ? (254 + (sys_close(ifd) & 0)) :
  pid == 0 ? (
    let d0 = sys_dup2(ifd, 0) in
    let c0 = sys_close(ifd + (d0 & 0)) in
    let ex = sys_execve(bin, st + 16384 + 16 + (c0 & 0), st + 576) in
    sys_exit(127 + (ex & 0))
  ) :
  let cl = sys_close(ifd) in
  let zw = buf_set_u64(st, 528, 0) in
  let wp = sys_wait4(pid + (zw & 0) + (cl & 0), st + 528, 0, 0) in
  wp < 0 ? 253 : w_exit_norm(bslice_get_u32_le(st, 528));

/// Return 1 if C-string `p` equals the `--bundle` CLI flag.
fn is_bundle_flag(p:int) -> int =
  (buf_byte(p, 0) == 45 && buf_byte(p, 1) == 45 && buf_byte(p, 2) == 98 && buf_byte(p, 3) == 117 &&
   buf_byte(p, 4) == 110 && buf_byte(p, 5) == 100 && buf_byte(p, 6) == 108 && buf_byte(p, 7) == 101 && buf_byte(p, 8) == 0) ? 1 : 0;

/// Iterative step helper for cat copy fd.
effect(read, write, fs_ro, fs_rw) fn cat_copy_fd_step(acc:int, i:int, st:int) -> int =
  acc < 0 ? acc :
  let in_fd = w24_rob_sget(st, 42) in
  let out_fd = w24_rob_sget(st, 43) in
  let buf = st + 65536 in
  let nr = sys_read(in_fd, buf, 65536) in
  nr == 0 ? (0 - 1) :
  nr < 0 ? (0 - 2) :
  let nw = sys_write(out_fd, buf, nr) in
  nw == nr ? (acc + nr) : (0 - 2);

/// Iterative step helper for cat arg.
effect(openat, read, write, close, fs_ro, fs_rw) fn cat_arg_step(acc:int, i:int, st:int) -> int =
  acc != 0 ? acc :
  let path = buf_u64(st, 16384 + (i + 2) * 8) in
  let ifd = sys_openat(0 - 100, path, 131072, 0) in
  ifd < 0 ? 1 :
  let s0 = w34_rob_sset(st, 42, ifd) in
  let cr = iterate(cat_copy_fd_step, 1024, 0, s0) in
  let cl = sys_close(ifd) in
  (cr == (0 - 2) ? 1 : 0) + (cl & 0);

/// Perform run cat argv (effect: openat, read, write, close, fs_ro, fs_rw).
effect(openat, read, write, close, fs_ro, fs_rw) fn run_cat_argv(st:int, argc:int) -> int =
  argc < 3 ? 1 :
  let outp = buf_u64(st, 16384 + 8) in
  let ofd = sys_openat(0 - 100, outp, 131649, 420) in
  ofd < 0 ? 1 :
  let s0 = w34_rob_sset(st, 43, ofd) in
  let rc = iterate(cat_arg_step, argc - 2, 0, s0) in
  let cl = sys_close(ofd) in
  (rc != 0 ? 1 : 0) + (cl & 0);

/// Iterative step helper for tsv line.
effect(openat, read, write, close, fs_ro, fs_rw) fn tsv_line_step(pos:int, lidx:int, st:int) -> int =
  let n = w24_rob_sget(st, 14) in
  pos >= n ? pos :
  let buf = st + 131072 in
  let nl = iterate(tsv_find_nl_step, 512, pos, st) in
  let next_pos = nl < n ? nl + 1 : n in
  (nl < n && buf_byte(buf, nl) != 10) ? (
    let s0 = w34_rob_sset(w34_rob_sset(st, 10, w24_rob_sget(st, 10) + 1), 12, w24_rob_sget(st, 12) + 1) in
    next_pos + (s0 & 0)
  ) :
  let eff_end = (nl > pos && buf_byte(buf, nl - 1) == 13) ? (nl - 1) : nl in
  (eff_end <= pos || buf_byte(buf, pos) == 35) ? next_pos :
  let s0 = w34_rob_sset(w34_rob_sset(w34_rob_sset(w34_rob_sset(st, 17, 0), 18, 0), 19, 0), 33, 0) in
  let s1 = w34_rob_sset(w34_rob_sset(w34_rob_sset(s0, 34, 0), 36, eff_end), 37, 0) in
  let fp = iterate(tsv_field_step, 36, pos, s1) in
  let bad = w24_rob_sget(s1 + (fp & 0), 19) in
  let nf = w24_rob_sget(s1, 37) in
  let argc = w24_rob_sget(s1, 17) in
  (bad != 0 || nf < 4 || argc == 0) ? (
    let s2 = w34_rob_sset(w34_rob_sset(s1, 10, w24_rob_sget(s1, 10) + 1), 12, w24_rob_sget(s1, 12) + 1) in
    next_pos + (s2 & 0)
  ) :
  w24_rob_sget(s1, 33) == 0 ? (
    let s2 = w34_rob_sset(s1, 13, w24_rob_sget(s1, 13) + 1) in
    next_pos + (s2 & 0)
  ) :
  let s2 = w34_rob_sset(s1, 10, w24_rob_sget(s1, 10) + 1) in
  let z = buf_set_u64(s2, 16384 + argc * 8, 0) in
  let bin = buf_u64(s2 + (z & 0), 16384) in
  let want_rc = w24_rob_sget(s2, 34) in
  let is_cat = is_cat_bin(bin) in
  let is_cap = is_capture_bin(bin) in
  let is_in = is_stdin_bin(bin) in
  let skip_p = (is_cat != 0 && argc >= 3) ? buf_u64(s2, 16384 + 8) :
    ((argc >= 5 && is_bundle_flag(buf_u64(s2, 16384 + 8)) != 0) ? buf_u64(s2, 16384 + 32) :
    (argc >= 4 ? buf_u64(s2, 16384 + 24) : 0)) in
  let skip_ex = (is_cap == 0 && w24_rob_sget(s2, 38) == 1 && skip_p != 0) ? (
    let tf = sys_openat(0 - 100, skip_p, 131072, 0) in
    tf >= 0 ? (1 + (sys_close(tf) & 0)) : 0
  ) : 0 in
  let rc = skip_ex != 0 ? want_rc : (is_cat != 0 ? run_cat_argv(s2, argc) : (is_cap != 0 ? run_capture_argv(s2, argc) : (is_in != 0 ? run_stdin_argv(s2, argc) : run_direct_argv(s2, bin, s2 + 16384)))) in
  let s3 = rc == want_rc ? w34_rob_sset(s2, 11, w24_rob_sget(s2, 11) + 1) : w34_rob_sset(s2, 12, w24_rob_sget(s2, 12) + 1) in
  next_pos + (s3 & 0);

/// Create the local `.gs-cache` CAS directory hierarchy needed for prebuilt binaries.
fn ensure_cas_dirs(st:int) -> int =
  let d = st + 32768 in
  let w0 = wr_b(wr_b(wr_b(wr_b(d, 0, 46), 1, 103), 2, 115), 3, 45) in
  let w1 = wr_b(wr_b(wr_b(wr_b(w0, 4, 99), 5, 97), 6, 99), 7, 104) in
  let w2 = wr_b(wr_b(w1, 8, 101), 9, 0) in
  let r1 = sys_mkdirat(0 - 100, w2, 493) in
  let w3 = wr_b(wr_b(wr_b(wr_b(w2, 9, 47), 10, 99), 11, 97), 12, 115) in
  let w4 = wr_b(w3, 13, 0) in
  let r2 = sys_mkdirat(0 - 100, w4, 493) in
  (r1 & 0) + (r2 & 0);

/// Return 1 if buffer `p` starts with the 4-byte ELF magic header (`\x7fELF`).
fn is_elf_magic(p:int) -> int = (buf_byte(p, 0) == 127 && buf_byte(p, 1) == 69 && buf_byte(p, 2) == 76 && buf_byte(p, 3) == 70) ? 1 : 0;

/// Copy one byte of the source C-string in slot 23 into the destination buffer until NUL.
fn copy_cstr_step(pos:int, i:int, st:int) -> int =
  let done = w24_rob_sget(st, 22) in
  done != 0 ? pos :
  let srcp = w24_rob_sget(st, 23) in
  let c = buf_byte(srcp, i) in
  c == 0 ? (let u = w34_rob_sset(st, 22, 1) in pos + (u & 0)) :
  pos >= 480 ? (let u = w34_rob_sset(st, 22, 1) in pos + (u & 0)) :
  let w = wr_b(st + 2048, pos, c) in
  (pos + 1) + (w & 0);

/// Construct a temporary source path derived from `out_elf` in state buffer `st`.
fn build_tmp_src_path(st:int, out_elf:int) -> int =
  let s0 = w34_rob_sset(w34_rob_sset(st, 22, 0), 23, out_elf) in
  let endp = iterate(copy_cstr_step, 480, 0, s0) in
  let p = st + 2048 in
  let p0 = wr_b(p, endp, 46) in
  let p1 = wr_b(p0, endp + 1, 115) in
  let p2 = wr_b(p1, endp + 2, 114) in
  let p3 = wr_b(p2, endp + 3, 99) in
  let p4 = wr_b(p3, endp + 4, 46) in
  let p5 = wr_b(p4, endp + 5, 103) in
  let p6 = wr_b(p5, endp + 6, 115) in
  let p7 = wr_b(p6, endp + 7, 0) in
  st + 2048 + (p7 & 0);

/// Initialize fallback `gs-seed` executable path strings in state buffer `st + 2560`.
fn init_gs_seed_strs(st:int) -> int =
  let p = st + 2560 in
  // "/usr/local/bin/gs-seed" (22 bytes + NUL)
  let p = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(p, 0, 47), 1, 117), 2, 115), 3, 114), 4, 47), 5, 108) in
  let p = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(p, 6, 111), 7, 99), 8, 97), 9, 108), 10, 47), 11, 98) in
  let p = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(p, 12, 105), 13, 110), 14, 47), 15, 103), 16, 115), 17, 45) in
  let p = wr_b(wr_b(wr_b(wr_b(wr_b(p, 18, 115), 19, 101), 20, 101), 21, 100), 22, 0) in
  // "--det-compile" at +40
  let q = st + 2600 in
  let q = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(q, 0, 45), 1, 45), 2, 100), 3, 101), 4, 116), 5, 45) in
  let q = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(q, 6, 99), 7, 111), 8, 109), 9, 112), 10, 105), 11, 108) in
  let q = wr_b(wr_b(q, 12, 101), 13, 0) in
  // "--cli" at +64
  let r0 = st + 2624 in
  let r0 = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(r0, 0, 45), 1, 45), 2, 99), 3, 108), 4, 105), 5, 0) in
  // "--regions" at +80
  let r1 = st + 2640 in
  let r1 = wr_b(wr_b(wr_b(wr_b(wr_b(r1, 0, 45), 1, 45), 2, 114), 3, 101), 4, 103) in
  let r1 = wr_b(wr_b(wr_b(wr_b(wr_b(r1, 5, 105), 6, 111), 7, 110), 8, 115), 9, 0) in
  // "0" at +96
  let r2 = wr_b(wr_b(st + 2656, 0, 48), 1, 0) in
  // "--scalars" at +112
  let r3 = st + 2672 in
  let r3 = wr_b(wr_b(wr_b(wr_b(wr_b(r3, 0, 45), 1, 45), 2, 115), 3, 99), 4, 97) in
  let r3 = wr_b(wr_b(wr_b(wr_b(wr_b(r3, 5, 108), 6, 97), 7, 114), 8, 115), 9, 0) in
  // "0" at +128
  let r4 = wr_b(wr_b(st + 2688, 0, 48), 1, 0) in
  st + (p & 0) + (q & 0) + (r0 & 0) + (r1 & 0) + (r2 & 0) + (r3 & 0) + (r4 & 0);

/// Open `path` and verify its leading bytes contain a valid ELF magic header.
fn verify_cas_file(st:int, path:int) -> int =
  let fd = sys_openat(0 - 100, path, 131072, 0) in
  fd < 0 ? 0 :
  let n = sys_read(fd, st + 2800, 64) in
  let cl = sys_close(fd) in
  ((n >= 4 && is_elf_magic(st + 2800) == 1) ? 1 : 0) + (cl & 0);

/// Emit a formatted `GS_RUNNER_CAS` status line carrying `ok` and `val` to stdout.
fn emit_cas_status(st:int, ok:int, val:int) -> int =
  let o0 = w24_rob_ob_put4(w34_rob_sset(st, 0, 0), 71, 83, 95, 82) in
  let o1 = w24_rob_ob_put4(o0, 85, 78, 95, 67) in
  let o2 = w24_rob_ob_put4(o1, 65, 83, 32, ok == 1 ? 111 : 102) in
  let o3 = ok == 1 ? w24_rob_ob_put(w24_rob_ob_put(o2, 107), 32) : w24_rob_ob_put4(o2, 97, 105, 108, 32) in
  let o4 = w24_rob_ob_put_int(w24_rob_ob_put4(o3, 118, 97, 108, 61), val) in
  let o5 = w24_rob_ob_put(o4, 10) in
  w24_rob_ob_flush(o5);

/// Verify a cached CAS binary at `path`, emit its status line, and return 0 on success.
fn verify_cas_cli(st:int, path:int) -> int =
  let ok = verify_cas_file(st, path) in
  let fl = emit_cas_status(st, ok, ok) in
  (ok == 1 ? 0 : 1) + (fl & 0);

/// Prebuild a deterministic ELF from inputs `(s1, s2)` to `out_elf` and emit its CAS status.
fn prebuild_cas_cli(st:int, s1:int, s2:int, out_elf:int) -> int =
  let f1 = sys_openat(0 - 100, s1, 131072, 0) in
  f1 < 0 ? (let fl = emit_cas_status(st, 0, 11) in 2 + (fl & 0)) :
  let buf = st + 131072 in
  let n1 = sys_read(f1, buf, 400000) in
  let c1 = sys_close(f1) in
  (n1 <= 0 || n1 >= 400000) ? (let fl = emit_cas_status(st, 0, 12) in 2 + (c1 & 0) + (fl & 0)) :
  let f2 = sys_openat(0 - 100, s2, 131072, 0) in
  f2 < 0 ? (let fl = emit_cas_status(st, 0, 13) in 2 + (fl & 0)) :
  let n2 = sys_read(f2, buf + n1, 400000) in
  let c2 = sys_close(f2) in
  (n2 <= 0 || n2 >= 400000) ? (let fl = emit_cas_status(st, 0, 14) in 2 + (c2 & 0) + (fl & 0)) :
  let tot = n1 + n2 in
  let tmp_src = build_tmp_src_path(st, out_elf) in
  let fw = sys_openat(0 - 100, tmp_src, 131649, 420) in
  fw < 0 ? (let fl = emit_cas_status(st, 0, 15) in 2 + (fl & 0)) :
  let nw = sys_write(fw, buf, tot) in
  let cw = sys_close(fw) in
  nw != tot ? (let fl = emit_cas_status(st, 0, 16) in 2 + (cw & 0) + (fl & 0)) :
  let st1 = init_gs_seed_strs(st) in
  let a0 = bslice_put_u64_le_ret(st1, 16384, st1 + 2560) in
  let a1 = bslice_put_u64_le_ret(a0, 16392, st1 + 2600) in
  let a2 = bslice_put_u64_le_ret(a1, 16400, tmp_src) in
  let a3 = bslice_put_u64_le_ret(a2, 16408, out_elf) in
  let a4 = bslice_put_u64_le_ret(a3, 16416, st1 + 2624) in
  let a5 = bslice_put_u64_le_ret(a4, 16424, st1 + 2640) in
  let a6 = bslice_put_u64_le_ret(a5, 16432, st1 + 2656) in
  let a7 = bslice_put_u64_le_ret(a6, 16440, st1 + 2672) in
  let a8 = bslice_put_u64_le_ret(a7, 16448, st1 + 2688) in
  let a9 = bslice_put_u64_le_ret(a8, 16456, 0) in
  let rc = run_direct_argv(a9, st1 + 2560, a9 + 16384) in
  rc != 0 ? (let fl = emit_cas_status(st1, 0, rc) in 1 + (fl & 0)) :
  let ok = verify_cas_file(st1, out_elf) in
  let fl = emit_cas_status(st1, ok, tot) in
  (ok == 1 ? 0 : 1) + (fl & 0);

/// Return 1 if C-string `p` equals the `--prebuild-cas` CLI flag.
fn is_prebuild_cas_arg(p:int) -> int = 
  (buf_byte(p, 0) == 45 && buf_byte(p, 1) == 45 && buf_byte(p, 2) == 112 && buf_byte(p, 3) == 114 && buf_byte(p, 4) == 101 && buf_byte(p, 5) == 98 && buf_byte(p, 6) == 117 && buf_byte(p, 7) == 105 && buf_byte(p, 8) == 108 && buf_byte(p, 9) == 100 && buf_byte(p, 10) == 45 && buf_byte(p, 11) == 99 && buf_byte(p, 12) == 97 && buf_byte(p, 13) == 115 && buf_byte(p, 14) == 0) ? 1 : 0;

/// Return 1 if C-string `p` equals the `--verify-cas` CLI flag.
fn is_verify_cas_arg(p:int) -> int = 
  (buf_byte(p, 0) == 45 && buf_byte(p, 1) == 45 && buf_byte(p, 2) == 118 && buf_byte(p, 3) == 101 && buf_byte(p, 4) == 114 && buf_byte(p, 5) == 105 && buf_byte(p, 6) == 102 && buf_byte(p, 7) == 121 && buf_byte(p, 8) == 45 && buf_byte(p, 9) == 99 && buf_byte(p, 10) == 97 && buf_byte(p, 11) == 115 && buf_byte(p, 12) == 0) ? 1 : 0;

/// Execute binary `bin` twice via `run_once` and compare exit codes and output hashes for determinism.
fn verify_bin_2run(st:int, bin:int) -> int =
  let rc1 = run_once(st, bin) in
  let h1 = w24_rob_sget(st, 6) in
  let rc2 = run_once(st + (rc1 & 0), bin) in
  let h2 = w24_rob_sget(st, 6) in
  let s0 = w34_rob_sset(st, 1, w24_rob_sget(st, 1) + 1) in
  (rc1 == 0 && rc2 == 0 && h1 == h2) ? (
    w34_rob_sset(s0, 2, w24_rob_sget(s0, 2) + 1)
  ) : (
    let s1 = w34_rob_sset(s0, 3, w24_rob_sget(s0, 3) + 1) in
    (rc1 == 0 && rc2 == 0 && h1 != h2) ? w34_rob_sset(s1, 4, w24_rob_sget(s1, 4) + 1) : s1
  );

/// Run `verify_bin_2run` on the binary specified by CLI argument `idx + 2`.
fn verify_arg_step(acc:int, idx:int, st:int) -> int =
  let bin = cli_argv_ptr(idx + 2) in
  let u = verify_bin_2run(st, bin) in acc + (u & 0);

/// Return 1 if C-string `p` equals the `--direct-exec` CLI flag.
fn is_direct_exec_arg(p:int) -> int = 
  (buf_byte(p, 0) == 45 && buf_byte(p, 1) == 45 && buf_byte(p, 2) == 100 && buf_byte(p, 3) == 105 && buf_byte(p, 4) == 114 && buf_byte(p, 5) == 101 && buf_byte(p, 6) == 99 && buf_byte(p, 7) == 116 && buf_byte(p, 8) == 45 && buf_byte(p, 9) == 101 && buf_byte(p, 10) == 120 && buf_byte(p, 11) == 101 && buf_byte(p, 12) == 99 && buf_byte(p, 13) == 0) ? 1 : 0;

/// Return 1 if C-string `p` equals the `--run-tsv` CLI flag.
fn is_run_tsv_arg(p:int) -> int =
  (buf_byte(p, 0) == 45 && buf_byte(p, 1) == 45 && buf_byte(p, 2) == 114 && buf_byte(p, 3) == 117 &&
   buf_byte(p, 4) == 110 && buf_byte(p, 5) == 45 && buf_byte(p, 6) == 116 && buf_byte(p, 7) == 115 &&
   buf_byte(p, 8) == 118 && buf_byte(p, 9) == 0) ? 1 : 0;
