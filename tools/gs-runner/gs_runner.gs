// tools/gs-runner/gs_runner.gs — Pure-GS Zero-Libc Direct CI & 2-Run Deterministic ELF Runner (V8, EF_PROC+CAS+SWAR+DIRECTFIELD)
// Usage:
//   gs_runner --selftest
//   gs_runner --direct-exec <bin> [arg1 ...]
//   gs_runner --run-catalog <catalog.json>
//   gs_runner --run-tsv <ci/checks.tsv>
//   gs_runner verify-selftests <elf1> [elf2 ...]
// Executes declarative direct-argv JSON arrays directly via sys_fork+sys_execve+sys_wait4 (empty envp, zero sh -c).
// Fails closed (sk++) on sh/-c arrays, string commands, shell metacharacters, or JSON escapes.

import "std/slice.gs"
fn ub(p:int, off:int) -> int = buf_byte(p, off) & 255;

fn wr_b(p:int, off:int, v:int) -> int =
  let r = buf_set_byte(p, off, v & 255) in (r >= 0) ? p : p;

fn sget(st:int, slot:int) -> int = bslice_get_u64_le(st, slot * 8);
fn sset(st:int, slot:int, v:int) -> int = bslice_put_u64_le_ret(st, slot * 8, v);

// Slots:
// 0: out_pos, 1: total, 2: passed, 3: failed, 4: det_mismatch
// 5: last_rc, 6: last_hash, 7: st_pass, 8: st_fail, 9: rev_cnt
// 10: cat_tot, 11: cat_ok, 12: cat_fail, 13: cat_skip
// 14: cat_len, 15: cat_pos, 16: cat_done
// 17: arr_argc, 18: arr_spos, 19: arr_bad, 20: arr_done, 21: arr_cursor

fn fnv_step_cb(h:int, i:int, buf:int) -> int =
  let x = h ^ ub(buf, i) in
  (x * 1099511628211) & 4611686018427387903;

// V22: 8-byte word hashing (8x fewer iterate steps, full byte coverage, deterministic)
fn fnv_w8_step(h:int, i:int, buf:int) -> int =
  let w = buf_u64(buf, i * 8) in
  let x = h ^ w in
  (x * 1099511628211) & 4611686018427387903;

fn fnv_buf(buf:int, n:int) -> int =
  let wcnt = n / 8 in
  let h0 = iterate(fnv_w8_step, wcnt, 1469598103934665603, buf) in
  let rem = n - wcnt * 8 in
  rem == 0 ? h0 : iterate(fnv_step_cb, rem, h0, buf + wcnt * 8);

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

fn w_exit_norm(ws:int) -> int =
  let sig = ws & 127 in
  sig == 0 ? ((ws & 65280) / 256) : (128 + sig);

effect(pipe2, fork, dup2, close, read, execve, wait4, exit_group, mmap)
fn run_once(st:int, bin:int) -> int =
  let pout = st + 512 in
  let r0 = sys_pipe2(pout, 0) in
  r0 < 0 ? (let u = sset(st, 5, 255) in (0 - 1) + (u & 0)) :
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
    let u = sset(st + (c1 & 0), 5, 254) in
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
  let zw = bslice_put_u64_le_ret(st + (c1 & 0), 528, 0) in
  let wp = sys_wait4(pid + (zw & 0), st + 528, 0, 0) in
  let rc = wp < 0 ? 253 : w_exit_norm(bslice_get_u32_le(st, 528)) in
  let u5 = sset(st, 5, rc) in
  let u6 = sset(u5, 6, fnv_buf(st + 4096, nsafe)) in
  rc + (u6 & 0);

// Direct execve without sh -c (argv at argv_ptr, empty envp at st + 576)
effect(fork, execve, wait4, exit_group, mmap)
fn run_direct_argv(st:int, bin:int, argv_ptr:int) -> int =
  let u0 = bslice_put_u64_le_ret(st, 576, 0) in
  let pid = sys_fork() + (u0 & 0) in
  pid < 0 ? 254 :
  pid == 0 ? (
    let ex = sys_execve(bin, argv_ptr, st + 576) in
    sys_exit(127 + (ex & 0))
  ) :
  let zw = bslice_put_u64_le_ret(st, 528, 0) in
  let wp = sys_wait4(pid + (zw & 0), st + 528, 0, 0) in
  wp < 0 ? 253 : w_exit_norm(bslice_get_u32_le(st, 528));

fn fill_cli_argv_step(acc:int, idx:int, st:int) -> int =
  let u = bslice_put_u64_le_ret(st, 16384 + idx * 8, cli_argv_ptr(idx + 2)) in
  acc + (u & 0);

effect(fork, execve, wait4, exit_group, mmap)
fn run_direct_exec_cli(st:int, argc:int) -> int =
  argc < 3 ? 201 :
  let n = (argc - 2) > 63 ? 63 : (argc - 2) in
  let r0 = iterate(fill_cli_argv_step, n, 0, st) in
  let z = bslice_put_u64_le_ret(st + (r0 & 0), 16384 + n * 8, 0) in
  let bin = cli_argv_ptr(2) in
  run_direct_argv(st + (z & 0), bin, st + 16384);

// Shell metacharacter detector: rejects ; & | < > $ ` ( ) ' " \ * ?
fn is_shell_meta(c:int) -> int =
  (c == 59 || c == 38 || c == 124 || c == 60 || c == 62 ||
   c == 36 || c == 96 || c == 40 || c == 41 || c == 39 ||
   c == 34 || c == 92 || c == 42 || c == 63) ? 1 : 0;

fn scan_meta_step(found:int, i:int, p:int) -> int =
  found != 0 ? found :
  let c = ub(p, i) in
  c == 0 ? 0 : (is_shell_meta(c) != 0 ? 1 : 0);

fn has_shell_meta(p:int, max_len:int) -> int =
  iterate(scan_meta_step, max_len, 0, p);

fn is_sh_tok(p:int, off:int) -> int =
  (ub(p, off) == 115 && ub(p, off + 1) == 104 && ub(p, off + 2) == 34) ? 1 :
  (ub(p, off) == 47 && ub(p, off + 1) == 98 && ub(p, off + 2) == 105 && ub(p, off + 3) == 110 &&
   ub(p, off + 4) == 47 && ub(p, off + 5) == 115 && ub(p, off + 6) == 104 && ub(p, off + 7) == 34) ? 1 : 0;


// V7: Generic --direct-field <name> key matcher (defaults to "command")
fn init_default_cmd_key(st:int) -> int =
  let p = st + 2752 in
  let p = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(p, 0, 99), 1, 111), 2, 109), 3, 109), 4, 97), 5, 110), 6, 100), 7, 0) in
  sset(sset(st + (p & 0), 24, st + 2752), 25, 7);

fn key_match_step(ok:int, i:int, st:int) -> int =
  ok == 0 ? 0 :
  let pos = sget(st, 26) in
  let kp = sget(st, 24) in
  ub(st + 131072, pos + 1 + i) == ub(kp, i) ? 1 : 0;


// V9: 8-byte buf_u64 SWAR quote mask + branchless lowest-quote offset (0..7)
fn quote_mask_u64(w:int) -> int =
  let lo = 72340172838076673 in
  let q8 = 2459565876494606882 in
  let hi = lo * 128 in
  let x = w ^ q8 in
  (x - lo) & (x ^ (0 - 1)) & hi;

fn first_quote_off(m:int) -> int =
  (m & 128) != 0 ? 0 :
  (m & 32768) != 0 ? 1 :
  (m & 8388608) != 0 ? 2 :
  (m & 2147483648) != 0 ? 3 :
  (m & 549755813888) != 0 ? 4 :
  (m & 140737488355328) != 0 ? 5 :
  (m & 36028797018963968) != 0 ? 6 : 7;

fn has_quote_u64(w:int) -> int =
  quote_mask_u64(w) != 0 ? 1 : 0;

// Fast-reject first byte of key (slot 27), closing quote, and colon before iterate
fn is_field_key(st:int, buf:int, pos:int, n:int) -> int =
  let klen = sget(st, 25) in
  (klen <= 0 || pos + klen + 2 >= n) ? 0 :
  ub(buf, pos + 1) != ub(sget(st, 24), 0) ? 0 :
  (ub(buf, pos + 1 + klen) != 34 || ub(buf, pos + 2 + klen) != 58) ? 0 :
  let u = sset(st, 26, pos) in
  iterate(key_match_step, klen, 1, u);

fn is_direct_field_arg(p:int) -> int =
  (ub(p, 0) == 45 && ub(p, 1) == 45 && ub(p, 2) == 100 && ub(p, 3) == 105 &&
   ub(p, 4) == 114 && ub(p, 5) == 101 && ub(p, 6) == 99 && ub(p, 7) == 116 &&
   ub(p, 8) == 45 && ub(p, 9) == 102) ? 1 : 0;

fn is_cmd_key(buf:int, pos:int, n:int) -> int =
  pos + 10 >= n ? 0 :
  (ub(buf, pos) == 34 && ub(buf, pos + 1) == 99 && ub(buf, pos + 2) == 111 &&
   ub(buf, pos + 3) == 109 && ub(buf, pos + 4) == 109 && ub(buf, pos + 5) == 97 &&
   ub(buf, pos + 6) == 110 && ub(buf, pos + 7) == 100 && ub(buf, pos + 8) == 34 &&
   ub(buf, pos + 9) == 58) ? 1 : 0;

fn skip_ws_step(pos:int, i:int, buf:int) -> int =
  let c = ub(buf, pos) in
  (c == 32 || c == 9 || c == 10 || c == 13) ? (pos + 1) : pos;

// Copy one JSON string token into st + 32768 + spos; fail-closed on shell meta or escape
fn copy_jstr_step(acc:int, i:int, st:int) -> int =
  let done = sget(st, 20) in
  let bad = sget(st, 19) in
  (done != 0 || bad != 0) ? acc :
  let cur = sget(st, 21) in
  let n = sget(st, 14) in
  cur >= n ? (let u = sset(st, 19, 1) in acc + (u & 0)) :
  let c = ub(st + 131072, cur) in
  c == 34 ? (
    let spos = sget(st, 18) in
    let z = wr_b(st + 32768, spos, 0) in
    let u0 = sset(st + (z & 0), 18, spos + 1) in
    let u1 = sset(u0, 21, cur + 1) in
    let u2 = sset(u1, 20, 1) in
    acc + (u2 & 0)
  ) :
  is_shell_meta(c) != 0 ? (let u = sset(st, 19, 1) in acc + (u & 0)) :
  let spos = sget(st, 18) in
  spos >= 16000 ? (let u = sset(st, 19, 1) in acc + (u & 0)) :
  let w = wr_b(st + 32768, spos, c) in
  let u0 = sset(st + (w & 0), 18, spos + 1) in
  let u1 = sset(u0, 21, cur + 1) in
  acc + (u1 & 0);

// Parse up to 16 elements of a JSON string array starting after '['
fn parse_arr_step(acc:int, i:int, st:int) -> int =
  let done = sget(st, 20) in
  let bad = sget(st, 19) in
  (done != 0 || bad != 0) ? acc :
  let buf = st + 131072 in
  let p = iterate(skip_ws_step, 32, sget(st, 21), buf) in
  let ch = ub(buf, p) in
  ch == 93 ? (
    let u0 = sset(st, 20, 1) in
    let u1 = sset(u0, 21, p + 1) in
    acc + (u1 & 0)
  ) :
  ch == 44 ? (
    let u = sset(st, 21, p + 1) in acc + (u & 0)
  ) :
  ch == 34 ? (
    let argc = sget(st, 17) in
    argc >= 16 ? (let u = sset(st, 19, 1) in acc + (u & 0)) :
    let str_ptr = st + 32768 + sget(st, 18) in
    let wp = bslice_put_u64_le_ret(st, 16384 + argc * 8, str_ptr) in
    let u0 = sset(wp, 17, argc + 1) in
    let u1 = sset(u0, 21, p + 1) in
    let u2 = sset(u1, 20, 0) in
    let r = iterate(copy_jstr_step, 256, 0, u2) in
    // copy_jstr_step sets slot 20=1 on closing quote; reset for array loop if not bad
    let still_ok = (sget(st + (r & 0), 19) == 0 && sget(st, 20) == 1) ? 1 : 0 in
    still_ok == 1 ? (let u3 = sset(st, 20, 0) in acc + (u3 & 0)) : (let u3 = sset(st, 19, 1) in acc + (u3 & 0))
  ) :
  (let u = sset(st, 19, 1) in acc + (u & 0));

// V24: Parse optional "expected_rc": <0..255> within the same JSON object (stop at '}').
fn is_expected_rc_key(buf:int, pos:int, n:int) -> int =
  pos + 14 >= n ? 0 :
  (ub(buf, pos) == 34 && ub(buf, pos + 1) == 101 && ub(buf, pos + 2) == 120 &&
   ub(buf, pos + 3) == 112 && ub(buf, pos + 4) == 101 && ub(buf, pos + 5) == 99 &&
   ub(buf, pos + 6) == 116 && ub(buf, pos + 7) == 101 && ub(buf, pos + 8) == 100 &&
   ub(buf, pos + 9) == 95 && ub(buf, pos + 10) == 114 && ub(buf, pos + 11) == 99 &&
   ub(buf, pos + 12) == 34 && ub(buf, pos + 13) == 58) ? 1 : 0;

fn parse_dec_u8_step(acc:int, i:int, st:int) -> int =
  let cur = sget(st, 23) in
  let n = sget(st, 14) in
  cur >= n ? acc :
  let c = ub(st + 131072, cur) in
  (c < 48 || c > 57) ? acc :
  let u = sset(st, 23, cur + 1) in
  ((acc * 10) + (c - 48)) + (u & 0);

fn scan_expected_rc_step(acc:int, i:int, st:int) -> int =
  // acc: -1 = stopped/found, otherwise current scan position
  acc < 0 ? acc :
  let n = sget(st, 14) in
  let buf = st + 131072 in
  acc >= n ? (0 - 1) :
  let ch = ub(buf, acc) in
  ch == 125 ? (0 - 1) :
  is_expected_rc_key(buf, acc, n) == 1 ? (
    let p0 = iterate(skip_ws_step, 16, acc + 14, buf) in
    let u0 = sset(st, 23, p0) in
    let val = iterate(parse_dec_u8_step, 4, 0, u0) in
    let u1 = sset(st, 22, (sget(st, 23) > p0 && val >= 0 && val <= 255) ? val : 0) in
    (0 - 1) + (u1 & 0)
  ) : (acc + 1);

fn find_expected_rc(st:int, p_after_arr:int) -> int =
  let u0 = sset(st, 22, 0) in
  let r = iterate(scan_expected_rc_step, 256, p_after_arr, u0) in
  sget(st + (r & 0), 22);

effect(fork, execve, wait4, exit_group, mmap)
fn exec_parsed_array(st:int, p_after_bracket:int) -> int =
  let s0 = sset(sset(sset(sset(st, 17, 0), 18, 0), 19, 0), 20, 0) in
  let s1 = sset(s0, 21, p_after_bracket) in
  let r = iterate(parse_arr_step, 34, 0, s1) in
  let argc = sget(st + (r & 0), 17) in
  let bad = sget(st, 19) in
  (bad != 0 || argc == 0) ? (
    let sk = sset(st, 13, sget(st, 13) + 1) in sk & 0
  ) :
  let z = bslice_put_u64_le_ret(st, 16384 + argc * 8, 0) in
  let bin = bslice_get_u64_le(st + (z & 0), 16384) in
  let want_rc = find_expected_rc(st, sget(st, 21)) in
  let rc = run_direct_argv(st, bin, st + 16384) in
  rc == want_rc ? (
    let ok = sset(st, 11, sget(st, 11) + 1) in ok & 0
  ) : (
    let fl = sset(st, 12, sget(st, 12) + 1) in fl & 0
  );

effect(fork, execve, wait4, exit_group, mmap)
fn scan_cmd_step(acc:int, i:int, st:int) -> int =
  let done = sget(st, 16) in
  done != 0 ? acc :
  let pos = sget(st, 15) in
  let n = sget(st, 14) in
  pos >= n ? (let u = sset(st, 16, 1) in acc + (u & 0)) :
  let buf = st + 131072 in
  let m0 = pos + 8 <= n ? quote_mask_u64(buf_u64(buf, pos)) : 128 in
  (pos + 8 <= n && m0 == 0) ? (
    let skip = (pos + 16 <= n && quote_mask_u64(buf_u64(buf, pos + 8)) == 0) ? 16 : 8 in
    let u = sset(st, 15, pos + skip) in acc + (u & 0)
  ) :
  (pos + 8 <= n && (m0 & 128) == 0) ? (
    let u = sset(st, 15, pos + first_quote_off(m0)) in acc + (u & 0)
  ) :
  ub(buf, pos) != 34 ? (let u = sset(st, 15, pos + 1) in acc + (u & 0)) :
  is_field_key(st, buf, pos, n) == 0 ? (let u = sset(st, 15, pos + 1) in acc + (u & 0)) :
  let p0 = iterate(skip_ws_step, 16, pos + sget(st, 25) + 3, buf) in
  let ch = ub(buf, p0) in
  let t0 = sset(st, 10, sget(st, 10) + 1) in
  let np = sset(t0, 15, p0 + 1) in
  ch == 91 ? (
    let p1 = iterate(skip_ws_step, 16, p0 + 1, buf) in
    (ub(buf, p1) == 34 && is_sh_tok(buf, p1 + 1) != 0) ? (
      let sk = sset(np, 13, sget(np, 13) + 1) in acc + (sk & 0)
    ) : (
      let rc_idx = idx_record_offset(np, p0 + 1) in
      let ex = exec_parsed_array(rc_idx, p0 + 1) in
      let np2 = sset(np, 15, sget(np, 21) > p0 ? sget(np, 21) : (p0 + 1)) in
      acc + (ex & 0) + (np2 & 0)
    )
  ) : (
    let sk = sset(np, 13, sget(np, 13) + 1) in acc + (sk & 0)
  );

effect(fork, execve, wait4, exit_group, mmap)
fn scan_outer_step(acc:int, i:int, st:int) -> int =
  sget(st, 16) != 0 ? acc :
  iterate(scan_cmd_step, 4096, acc, st);

// Output helpers
fn ob_put(st:int, c:int) -> int =
  let p = sget(st, 0) in
  let u = wr_b(st + 1024, p, c) in
  sset(st + (u & 0), 0, p + 1);

fn ob_put4(st:int, a:int, b:int, c:int, d:int) -> int =
  ob_put(ob_put(ob_put(ob_put(st, a), b), c), d);

fn rev_digit_step(acc:int, i:int, st:int) -> int =
  acc < 0 ? acc :
  let cnt = sget(st, 9) in
  let u0 = wr_b(st + 1536, cnt, 48 + (acc % 10)) in
  let u1 = sset(st + (u0 & 0), 9, cnt + 1) in
  let next = acc / 10 in
  next == 0 ? ((0 - 1) + (u1 & 0)) : (next + (u1 & 0));

fn emit_rev_step(acc:int, i:int, st:int) -> int =
  let cnt = sget(st, 9) in
  let ch = ub(st + 1536, cnt - 1 - i) in
  let u = ob_put(st, ch) in acc + (u & 0);

fn ob_put_int(st:int, v:int) -> int =
  let s0 = v < 0 ? ob_put(st, 45) : st in
  let av = v < 0 ? (0 - v) : v in
  let s1 = sset(s0, 9, 0) in
  let r0 = iterate(rev_digit_step, 22, av, s1) in
  let cnt = sget(s1 + (r0 & 0), 9) in
  let r1 = iterate(emit_rev_step, cnt, 0, s1) in
  s1 + (r1 & 0);

effect(write, mmap)
fn ob_flush(st:int) -> int =
  let n = sget(st, 0) in
  let w = sys_write(1, st + 1024, n) in
  sset(st + (w & 0), 0, 0);


// V16: Fail-closed parsed-index cache (header 40B: magic "GSIDX002", n, cat_fnv, key_fnv, count; then count*8B offsets)
fn init_idx_cache_path(st:int) -> int =
  let p = st + 106496 in
  // ".gs-cache/cas/.gs_runner_idx.bin" (32 bytes + NUL)
  let p = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(p, 0, 46), 1, 103), 2, 115), 3, 45), 4, 99), 5, 97), 6, 99), 7, 104) in
  let p = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(p, 8, 101), 9, 47), 10, 99), 11, 97), 12, 115), 13, 47), 14, 46), 15, 103) in
  let p = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(p, 16, 115), 17, 95), 18, 114), 19, 117), 20, 110), 21, 110), 22, 101), 23, 114) in
  let p = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(p, 24, 95), 25, 105), 26, 100), 27, 120), 28, 46), 29, 98), 30, 105), 31, 110) in
  let p = wr_b(p, 32, 0) in
  st + 106496 + (p & 0);

fn idx_magic_u64() -> int =
  71 + (83 << 8) + (73 << 16) + (68 << 24) + (88 << 32) + (48 << 40) + (48 << 48) + (50 << 56);

effect(mem)
fn idx_record_offset(st:int, off:int) -> int =
  let cnt = sget(st, 30) in
  cnt >= 1024 ? st :
  let base = st + 98304 + 40 + cnt * 8 in
  let u0 = wr_b(base, 0, off & 255) in
  let u1 = wr_b(base, 1, (off >> 8) & 255) in
  let u2 = wr_b(base, 2, (off >> 16) & 255) in
  let u3 = wr_b(base, 3, (off >> 24) & 255) in
  let u4 = wr_b(base, 4, (off >> 32) & 255) in
  let u5 = wr_b(base, 5, (off >> 40) & 255) in
  let u6 = wr_b(base, 6, (off >> 48) & 255) in
  let u7 = wr_b(base, 7, (off >> 56) & 255) in
  sset(st + ((u0 + u1 + u2 + u3 + u4 + u5 + u6 + u7) & 0), 30, cnt + 1);

effect(openat, read, close, mmap)
fn try_load_idx_cache(st:int, n:int, cat_h:int, key_h:int) -> int =
  let cp = init_idx_cache_path(st) in
  let fd = sys_openat(0 - 100, cp, 0, 0) in
  fd < 0 ? 0 :
  let nr = sys_read(fd, st + 98304, 8232) in
  let cl = sys_close(fd) in
  nr < 40 ? (0 + (cl & 0)) :
  let mg = bslice_get_u64_le(st, 98304) in
  let cn = bslice_get_u64_le(st, 98312) in
  let ch = bslice_get_u64_le(st, 98320) in
  let kh = bslice_get_u64_le(st, 98328) in
  let cnt = bslice_get_u64_le(st, 98336) in
  (mg == idx_magic_u64() && cn == n && ch == cat_h && kh == key_h && cnt > 0 && cnt <= 1024 && nr == 40 + cnt * 8) ? (
    cnt + (cl & 0)
  ) : (0 + (cl & 0));

effect(openat, write, close, mmap)
fn save_idx_cache(st:int, n:int, cat_h:int, key_h:int, cnt:int) -> int =
  (cnt <= 0 || cnt > 1024) ? 0 :
  let cp = init_idx_cache_path(st) in
  let u0 = bslice_put_u64_le_ret(st, 98304, idx_magic_u64()) in
  let u1 = bslice_put_u64_le_ret(st + (u0 & 0), 98312, n) in
  let u2 = bslice_put_u64_le_ret(st + (u1 & 0), 98320, cat_h) in
  let u3 = bslice_put_u64_le_ret(st + (u2 & 0), 98328, key_h) in
  let u4 = bslice_put_u64_le_ret(st + (u3 & 0), 98336, cnt) in
  let total = 40 + cnt * 8 in
  let fd = sys_openat(0 - 100, cp, 577, 420) in
  fd < 0 ? (0 + (u4 & 0)) :
  let nw = sys_write(fd, st + 98304, total) in
  let cl = sys_close(fd) in
  (nw == total ? 1 : 0) + (cl & 0);

effect(fork, execve, wait4, exit_group, mmap)
fn exec_cached_idx_step(acc:int, idx:int, st:int) -> int =
  let off = bslice_get_u64_le(st, 98304 + 40 + idx * 8) in
  let t0 = sset(st, 10, sget(st, 10) + 1) in
  let ex = exec_parsed_array(t0, off) in
  acc + (ex & 0);

effect(openat, read, close, write, fork, execve, wait4, exit_group)
effect(fs_ro, fs_rw, proc, mmap)
fn run_catalog_cli(st:int, path:int, key_ptr:int) -> int =
  let sk = key_ptr == 0 ? init_default_cmd_key(st) : (
    let kl = bslice_cstr_len(key_ptr, 64) in
    sset(sset(st, 24, key_ptr), 25, kl)
  ) in
  sget(sk, 25) <= 0 || sget(sk, 25) >= 64 ? 2 :
  let fd = sys_openat(0 - 100, path, 0, 0) in
  fd < 0 ? 2 :
  let buf = st + 131072 in
  let n = sys_read(fd, buf, 900000) in
  let cl = sys_close(fd) in
  (n <= 0 || n >= 900000) ? (2 + (cl & 0)) :
  let cat_h = fnv_buf(buf, n) in
  let key_h = fnv_buf(sget(st, 24), sget(st, 25)) in
  let s0 = sset(sset(sset(sset(st, 10, 0), 11, 0), 12, 0), 13, 0) in
  let s1 = sset(sset(sset(sset(s0, 14, n), 15, 0), 16, 0), 30, 0) in
  let cached_cnt = try_load_idx_cache(s1, n, cat_h, key_h) in
  let lp = cached_cnt > 0 ? (
    iterate(exec_cached_idx_step, cached_cnt, 0, s1)
  ) : (
    let chunks = (n + 4095) / 4096 in
    let r = iterate(scan_outer_step, chunks, 0, s1) in
    let sv = save_idx_cache(s1, n, cat_h, key_h, sget(s1 + (r & 0), 30)) in
    r + (sv & 0)
  ) in
  let tot = sget(s1 + (lp & 0), 10) in
  let okc = sget(s1, 11) in
  let flc = sget(s1, 12) in
  let skc = sget(s1, 13) in
  let o0 = ob_put4(sset(s1, 0, 0), 71, 83, 95, 82) in
  let o1 = ob_put4(o0, 85, 78, 95, 67) in
  let o2 = ob_put4(o1, 65, 84, 32, 116) in
  let o3 = ob_put_int(ob_put(ob_put(ob_put(o2, 111), 116), 61), tot) in
  let o4 = ob_put_int(ob_put4(o3, 32, 111, 107, 61), okc) in
  let o5 = ob_put_int(ob_put4(o4, 32, 102, 108, 61), flc) in
  let o6 = ob_put(ob_put_int(ob_put4(o5, 32, 115, 107, 61), skc), 10) in
  let fl = ob_flush(o6) in
  (tot == 0 ? 2 : (flc == 0 ? 0 : 1)) + (fl & 0) + (cl & 0);


// V3: Pure-GS CAS prebuild & verify helpers (zero sh -c, FD_DELTA=0)
fn is_elf_magic(p:int) -> int =
  (ub(p, 0) == 127 && ub(p, 1) == 69 && ub(p, 2) == 76 && ub(p, 3) == 70) ? 1 : 0;

fn copy_cstr_step(pos:int, i:int, st:int) -> int =
  let done = sget(st, 22) in
  done != 0 ? pos :
  let srcp = sget(st, 23) in
  let c = ub(srcp, i) in
  c == 0 ? (let u = sset(st, 22, 1) in pos + (u & 0)) :
  pos >= 480 ? (let u = sset(st, 22, 1) in pos + (u & 0)) :
  let w = wr_b(st + 2048, pos, c) in
  (pos + 1) + (w & 0);

fn build_tmp_src_path(st:int, out_elf:int) -> int =
  let s0 = sset(sset(st, 22, 0), 23, out_elf) in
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

effect(openat, read, close)
effect(fs_ro, fs_rw, proc, mmap)
fn verify_cas_file(st:int, path:int) -> int =
  let fd = sys_openat(0 - 100, path, 0, 0) in
  fd < 0 ? 0 :
  let n = sys_read(fd, st + 2800, 64) in
  let cl = sys_close(fd) in
  ((n >= 4 && is_elf_magic(st + 2800) == 1) ? 1 : 0) + (cl & 0);

effect(openat, read, close, write)
effect(fs_ro, fs_rw, proc, mmap)
fn emit_cas_status(st:int, ok:int, val:int) -> int =
  let o0 = ob_put4(sset(st, 0, 0), 71, 83, 95, 82) in
  let o1 = ob_put4(o0, 85, 78, 95, 67) in
  let o2 = ob_put4(o1, 65, 83, 32, ok == 1 ? 111 : 102) in
  let o3 = ok == 1 ? ob_put(ob_put(o2, 107), 32) : ob_put4(o2, 97, 105, 108, 32) in
  let o4 = ob_put_int(ob_put4(o3, 118, 97, 108, 61), val) in
  let o5 = ob_put(o4, 10) in
  ob_flush(o5);

effect(openat, read, close, write)
effect(fs_ro, fs_rw, proc, mmap)
fn verify_cas_cli(st:int, path:int) -> int =
  let ok = verify_cas_file(st, path) in
  let fl = emit_cas_status(st, ok, ok) in
  (ok == 1 ? 0 : 1) + (fl & 0);

effect(openat, read, write, close, fork, execve, wait4, exit_group)
effect(fs_ro, fs_rw, proc, mmap)
fn prebuild_cas_cli(st:int, s1:int, s2:int, out_elf:int) -> int =
  let f1 = sys_openat(0 - 100, s1, 0, 0) in
  f1 < 0 ? (let fl = emit_cas_status(st, 0, 11) in 2 + (fl & 0)) :
  let buf = st + 131072 in
  let n1 = sys_read(f1, buf, 400000) in
  let c1 = sys_close(f1) in
  (n1 <= 0 || n1 >= 400000) ? (let fl = emit_cas_status(st, 0, 12) in 2 + (c1 & 0) + (fl & 0)) :
  let f2 = sys_openat(0 - 100, s2, 0, 0) in
  f2 < 0 ? (let fl = emit_cas_status(st, 0, 13) in 2 + (fl & 0)) :
  let n2 = sys_read(f2, buf + n1, 400000) in
  let c2 = sys_close(f2) in
  (n2 <= 0 || n2 >= 400000) ? (let fl = emit_cas_status(st, 0, 14) in 2 + (c2 & 0) + (fl & 0)) :
  let tot = n1 + n2 in
  let tmp_src = build_tmp_src_path(st, out_elf) in
  let fw = sys_openat(0 - 100, tmp_src, 577, 420) in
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

fn is_prebuild_cas_arg(p:int) -> int =
  (ub(p, 0) == 45 && ub(p, 1) == 45 && ub(p, 2) == 112 && ub(p, 3) == 114 && ub(p, 4) == 101) ? 1 : 0;

fn is_verify_cas_arg(p:int) -> int =
  (ub(p, 0) == 45 && ub(p, 1) == 45 && ub(p, 2) == 118 && ub(p, 3) == 101 && ub(p, 4) == 114) ? 1 : 0;

effect(pipe2, fork, dup2, close, read, execve, wait4, exit_group, mmap)
fn verify_bin_2run(st:int, bin:int) -> int =
  let rc1 = run_once(st, bin) in
  let h1 = sget(st, 6) in
  let rc2 = run_once(st + (rc1 & 0), bin) in
  let h2 = sget(st, 6) in
  let s0 = sset(st, 1, sget(st, 1) + 1) in
  (rc1 == 0 && rc2 == 0 && h1 == h2) ? (
    sset(s0, 2, sget(s0, 2) + 1)
  ) : (
    let s1 = sset(s0, 3, sget(s0, 3) + 1) in
    (rc1 == 0 && rc2 == 0 && h1 != h2) ? sset(s1, 4, sget(s1, 4) + 1) : s1
  );

effect(pipe2, fork, dup2, close, read, execve, wait4, exit_group, mmap)
fn verify_arg_step(acc:int, idx:int, st:int) -> int =
  let bin = cli_argv_ptr(idx + 2) in
  let u = verify_bin_2run(st, bin) in acc + (u & 0);

fn st_check(st:int, cond:int) -> int =
  cond == 1 ? sset(st, 7, sget(st, 7) + 1) : sset(st, 8, sget(st, 8) + 1);

effect(write)
effect(fs_ro, fs_rw, proc, mmap)
fn run_selftest(st:int) -> int =
  let s0 = sset(sset(st, 7, 0), 8, 0) in
  let b = s0 + 4096 in
  let u0 = wr_b(wr_b(wr_b(b, 0, 65), 1, 66), 2, 67) in
  let h1 = fnv_buf(u0, 3) in
  let h2 = fnv_buf(u0, 3) in
  let u1 = wr_b(u0, 2, 68) in
  let h3 = fnv_buf(u1, 3) in
  let s1 = st_check(s0, (h1 == h2 && h1 != h3) ? 1 : 0) in
  let s2 = st_check(s1, w_exit_norm(0) == 0 ? 1 : 0) in
  let s3 = st_check(s2, w_exit_norm(42 * 256) == 42 ? 1 : 0) in
  let s4 = st_check(s3, w_exit_norm(9) == 137 ? 1 : 0) in
  let s5 = st_check(s4, w_exit_norm(11) == 139 ? 1 : 0) in
  let s6 = init_selftest_str(s5) in
  let s7 = st_check(s6, (ub(s6 + 600, 0) == 45 && ub(s6 + 600, 9) == 116 && ub(s6 + 600, 10) == 0) ? 1 : 0) in
  let m0 = wr_b(wr_b(wr_b(wr_b(b + 16, 0, 47), 1, 97), 2, 98), 3, 0) in
  let s8 = st_check(s7, has_shell_meta(m0, 8) == 0 ? 1 : 0) in
  let m1 = wr_b(m0, 2, 38) in
  let s9 = st_check(s8, has_shell_meta(m1, 8) == 1 ? 1 : 0) in
  let m2 = wr_b(m0, 2, 36) in
  let s10 = st_check(s9, has_shell_meta(m2, 8) == 1 ? 1 : 0) in
  let m3 = wr_b(wr_b(wr_b(b + 32, 0, 115), 1, 104), 2, 34) in
  let s11 = st_check(s10, is_sh_tok(m3, 0) == 1 ? 1 : 0) in
  let e0 = wr_b(wr_b(wr_b(wr_b(b + 48, 0, 127), 1, 69), 2, 76), 3, 70) in
  let s12 = st_check(s11, is_elf_magic(e0) == 1 ? 1 : 0) in
  let e1 = wr_b(e0, 0, 65) in
  let s13 = st_check(s12, is_elf_magic(e1) == 0 ? 1 : 0) in
  let sk0 = init_default_cmd_key(s13) in
  let kb = sk0 + 131072 in
  let kb = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(kb, 0, 34), 1, 99), 2, 111), 3, 109), 4, 109), 5, 97), 6, 110), 7, 100) in
  let kb = wr_b(wr_b(kb, 8, 34), 9, 58) in
  let s14 = st_check(sk0, is_field_key(sk0, sk0 + 131072, 0, 16) == 1 ? 1 : 0) in
  let kb2 = wr_b(sk0 + 131072, 1, 120) in
  let s15 = st_check(s14, is_field_key(s14, kb2, 0, 16) == 0 ? 1 : 0) in
  let sw0 = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(b + 64, 0, 32), 1, 65), 2, 66), 3, 67), 4, 68), 5, 69), 6, 70), 7, 71) in
  let s16 = st_check(s15, has_quote_u64(buf_u64(sw0, 0)) == 0 ? 1 : 0) in
  let sw1 = wr_b(sw0, 5, 34) in
  let s17 = st_check(s16, has_quote_u64(buf_u64(sw1, 0)) == 1 ? 1 : 0) in
  let pass = sget(s17, 7) in
  let fail = sget(s17, 8) in
  let o0 = ob_put4(sset(s17, 0, 0), 71, 83, 95, 82) in
  let o1 = ob_put4(o0, 85, 78, 95, 84) in
  let o2 = ob_put4(o1, 69, 83, 84, 32) in
  let o3 = ob_put(ob_put_int(o2, pass), 47) in
  let o4 = ob_put(ob_put_int(o3, pass + fail), 10) in
  let fl = ob_flush(o4) in
  (fail == 0 ? 0 : 1) + (fl & 0);

fn is_selftest_arg(p:int) -> int =
  (ub(p, 0) == 45 && ub(p, 1) == 45 && ub(p, 2) == 115 && ub(p, 3) == 101) ? 1 : 0;

fn is_direct_exec_arg(p:int) -> int =
  (ub(p, 0) == 45 && ub(p, 1) == 45 && ub(p, 2) == 100 && ub(p, 3) == 105 && ub(p, 4) == 114) ? 1 : 0;


// V10: Pure-GS zero-libc direct-argv TSV runner (--run-tsv <ci/checks.tsv>)
// Slots: 40=tsv_len, 41=tsv_pos, 42=tsv_tot, 43=tsv_direct, 44=tsv_ok, 45=tsv_fl, 46=tsv_sk, 47=tsv_done
//        48=tok_argc, 49=tok_pos, 50=tok_in, 51=tok_bad, 52=tab_cnt, 53=cmd_start, 54=line_end
fn is_run_tsv_arg(p:int) -> int =
  (ub(p, 0) == 45 && ub(p, 1) == 45 && ub(p, 2) == 114 && ub(p, 3) == 117 &&
   ub(p, 4) == 110 && ub(p, 5) == 45 && ub(p, 6) == 116 && ub(p, 7) == 115 && ub(p, 8) == 118) ? 1 : 0;

fn tsv_is_env_i_prefix(buf:int, pos:int, lim:int) -> int =
  (pos + 15 <= lim &&
   ub(buf, pos) == 101 && ub(buf, pos + 1) == 110 && ub(buf, pos + 2) == 118 &&
   ub(buf, pos + 3) == 32 && ub(buf, pos + 4) == 45 && ub(buf, pos + 5) == 105 &&
   ub(buf, pos + 6) == 32 && ub(buf, pos + 7) == 80 && ub(buf, pos + 8) == 65 &&
   ub(buf, pos + 9) == 84 && ub(buf, pos + 10) == 72 && ub(buf, pos + 11) == 61 &&
   ub(buf, pos + 12) == 34 && ub(buf, pos + 13) == 34 && ub(buf, pos + 14) == 32) ? 1 : 0;

fn tsv_is_sh_builtin_prefix(buf:int, pos:int, lim:int) -> int =
  (pos + 3 <= lim && ub(buf, pos) == 115 && ub(buf, pos + 1) == 104 && ub(buf, pos + 2) == 32) ? 1 :
  (pos + 4 <= lim && ub(buf, pos) == 101 && ub(buf, pos + 1) == 110 && ub(buf, pos + 2) == 118 && ub(buf, pos + 3) == 32) ? 1 :
  (pos + 3 <= lim && ub(buf, pos) == 99 && ub(buf, pos + 1) == 100 && ub(buf, pos + 2) == 32) ? 1 :
  (pos + 3 <= lim && ub(buf, pos) == 105 && ub(buf, pos + 1) == 102 && ub(buf, pos + 2) == 32) ? 1 :
  (pos + 4 <= lim && ub(buf, pos) == 115 && ub(buf, pos + 1) == 101 && ub(buf, pos + 2) == 116 && ub(buf, pos + 3) == 32) ? 1 :
  (pos + 5 <= lim && ub(buf, pos) == 116 && ub(buf, pos + 1) == 114 && ub(buf, pos + 2) == 97 && ub(buf, pos + 3) == 112 && ub(buf, pos + 4) == 32) ? 1 : 0;

fn tsv_tok_step(idx:int, i:int, st:int) -> int =
  sget(st, 51) != 0 ? idx :
  let buf = st + 131072 in
  let pos = sget(st, 53) + i in
  pos >= sget(st, 54) ? idx :
  let c = ub(buf, pos) in
  is_shell_meta(c) != 0 ? (let u = sset(st, 51, 1) in idx + (u & 0)) :
  c == 32 ? (
    sget(st, 50) == 1 ? (
      let tp = sget(st, 49) in
      let w = wr_b(st + 32768, tp, 0) in
      let u0 = sset(st + (w & 0), 49, tp + 1) in
      let u1 = sset(u0, 50, 0) in
      idx + (u1 & 0)
    ) : idx
  ) : (
    let tp = sget(st, 49) in
    tp >= 4000 ? (let u = sset(st, 51, 1) in idx + (u & 0)) :
    let in_t = sget(st, 50) in
    let ac = sget(st, 48) in
    in_t == 0 ? (
      ac >= 62 ? (let u = sset(st, 51, 1) in idx + (u & 0)) :
      let pa = bslice_put_u64_le_ret(st, 16384 + ac * 8, st + 32768 + tp) in
      let w = wr_b(pa + 32768, tp, c) in
      let u0 = sset(st + (w & 0), 48, ac + 1) in
      let u1 = sset(u0, 49, tp + 1) in
      let u2 = sset(u1, 50, 1) in
      idx + (u2 & 0)
    ) : (
      let w = wr_b(st + 32768, tp, c) in
      let u1 = sset(st + (w & 0), 49, tp + 1) in
      idx + (u1 & 0)
    )
  );

fn tsv_find_nl_step(found:int, i:int, st:int) -> int =
  found >= 0 ? found :
  let p = sget(st, 41) + i in
  p >= sget(st, 40) ? p :
  ub(st + 131072, p) == 10 ? p : (0 - 1);

fn tsv_find_col7_step(acc:int, i:int, st:int) -> int =
  let p = sget(st, 41) + i in
  p >= sget(st, 54) ? acc :
  let c = ub(st + 131072, p) in
  c == 9 ? (
    let tc = sget(st, 52) + 1 in
    let u0 = sset(st, 52, tc) in
    tc == 7 ? (let u1 = sset(u0, 53, p + 1) in acc + (u1 & 0)) : (acc + (u0 & 0))
  ) : acc;

effect(fork, execve, wait4, exit_group, mmap)
fn tsv_exec_row(st:int) -> int =
  let start = sget(st, 53) in
  let lim = sget(st, 54) in
  (start <= 0 || start >= lim) ? sset(st, 46, sget(st, 46) + 1) :
  let buf = st + 131072 in
  let cstart = tsv_is_env_i_prefix(buf, start, lim) == 1 ? (start + 15) : start in
  (cstart >= lim || tsv_is_sh_builtin_prefix(buf, cstart, lim) == 1) ? sset(st, 46, sget(st, 46) + 1) :
  let clen = lim - cstart in
  clen >= 4000 ? sset(st, 46, sget(st, 46) + 1) :
  let s0 = sset(sset(sset(sset(sset(st, 48, 0), 49, 0), 50, 0), 51, 0), 53, cstart) in
  let tk = iterate(tsv_tok_step, clen, 0, s0) in
  let bad = sget(s0 + (tk & 0), 51) in
  let ac = sget(s0, 48) in
  (bad != 0 || ac <= 0) ? sset(s0, 46, sget(s0, 46) + 1) :
  let tp = sget(s0, 49) in
  let w0 = sget(s0, 50) == 1 ? wr_b(s0 + 32768, tp, 0) : (s0 + 32768) in
  let z0 = bslice_put_u64_le_ret(s0 + (w0 & 0), 16384 + ac * 8, 0) in
  let s1 = sset(z0, 43, sget(z0, 43) + 1) in
  let bin = bslice_get_u64_le(s1, 16384) in
  let rc = run_direct_argv(s1, bin, s1 + 16384) in
  rc == 0 ? sset(s1, 44, sget(s1, 44) + 1) : sset(s1, 45, sget(s1, 45) + 1);

effect(fork, execve, wait4, exit_group, mmap)
fn tsv_line_step(acc:int, i:int, st:int) -> int =
  sget(st, 47) != 0 ? acc :
  let pos = sget(st, 41) in
  let n = sget(st, 40) in
  pos >= n ? (let u = sset(st, 47, 1) in acc + (u & 0)) :
  let rem = (n - pos) > 8192 ? 8192 : (n - pos) in
  let nl0 = iterate(tsv_find_nl_step, rem, 0 - 1, st) in
  let epos = nl0 >= 0 ? nl0 : (pos + rem) in
  let llen = epos - pos in
  let first = ub(st + 131072, pos) in
  let nxt = epos < n ? (epos + 1) : n in
  (llen == 0 || first == 35) ? (
    let u = sset(st, 41, nxt) in acc + (u & 0)
  ) : (
    let s0 = sset(sset(sset(sset(st, 42, sget(st, 42) + 1), 52, 0), 53, 0), 54, epos) in
    let fc = iterate(tsv_find_col7_step, llen, 0, s0) in
    let ex = tsv_exec_row(s0 + (fc & 0)) in
    let u = sset(s0 + (ex & 0), 41, nxt) in
    acc + (u & 0)
  );

effect(openat, read, close, write, fork, execve, wait4, exit_group, mmap)
fn run_tsv_cli(st:int, path:int) -> int =
  let fd = sys_openat(0 - 100, path, 0, 0) in
  fd < 0 ? 2 :
  let buf = st + 131072 in
  let n = sys_read(fd, buf, 900000) in
  let cl = sys_close(fd) in
  (n <= 0 || n >= 900000) ? (2 + (cl & 0)) :
  let s0 = sset(sset(sset(sset(st, 40, n), 41, 0), 42, 0), 43, 0) in
  let s1 = sset(sset(sset(sset(s0, 44, 0), 45, 0), 46, 0), 47, 0) in
  let lp = iterate(tsv_line_step, 1024, 0, s1) in
  let tot = sget(s1 + (lp & 0), 42) in
  let dir = sget(s1, 43) in
  let okc = sget(s1, 44) in
  let flc = sget(s1, 45) in
  let skc = sget(s1, 46) in
  let o0 = ob_put4(sset(s1, 0, 0), 71, 83, 95, 82) in
  let o1 = ob_put4(o0, 85, 78, 95, 84) in
  let o2 = ob_put4(o1, 83, 86, 32, 116) in
  let o3 = ob_put_int(ob_put(ob_put(ob_put(o2, 111), 116), 61), tot) in
  let o4 = ob_put_int(ob_put4(ob_put4(o3, 32, 100, 105, 114), 101, 99, 116, 61), dir) in
  let o5 = ob_put_int(ob_put4(o4, 32, 111, 107, 61), okc) in
  let o6 = ob_put_int(ob_put4(o5, 32, 102, 108, 61), flc) in
  let o7 = ob_put(ob_put_int(ob_put4(o6, 32, 115, 107, 61), skc), 10) in
  let fl = ob_flush(o7) in
  (tot == 0 ? 2 : (flc == 0 ? 0 : 1)) + (fl & 0) + (cl & 0);

fn is_run_catalog_arg(p:int) -> int =
  (ub(p, 0) == 45 && ub(p, 1) == 45 && ub(p, 2) == 114 && ub(p, 3) == 117 && ub(p, 4) == 110) ? 1 : 0;

effect(openat, read, write, close, pipe2, dup2, fork, execve, wait4, mmap, exit_group)
fn main(argc_dummy:int) -> int =
  let argc = cli_argc() in
  argc < 2 ? sys_exit(201) :
  let st = sys_mmap_rw(1048576) in
  st < 0 ? sys_exit(201) :
  is_selftest_arg(cli_argv_ptr(1)) == 1 ? (
    let rc = run_selftest(st) in
    sys_exit(rc)
  ) :
  is_direct_exec_arg(cli_argv_ptr(1)) == 1 ? (
    let rc = run_direct_exec_cli(st, argc) in
    sys_exit(rc)
  ) :
  is_run_tsv_arg(cli_argv_ptr(1)) == 1 ? (
    argc == 3 ? sys_exit(run_tsv_cli(st, cli_argv_ptr(2))) : sys_exit(201)
  ) :
  is_run_catalog_arg(cli_argv_ptr(1)) == 1 ? (
    argc == 3 ? sys_exit(run_catalog_cli(st, cli_argv_ptr(2), 0)) :
    (argc == 5 && is_direct_field_arg(cli_argv_ptr(3)) == 1) ? sys_exit(run_catalog_cli(st, cli_argv_ptr(2), cli_argv_ptr(4))) :
    sys_exit(201)
  ) :
  is_prebuild_cas_arg(cli_argv_ptr(1)) == 1 ? (
    argc != 5 ? sys_exit(201) :
    let rc = prebuild_cas_cli(st, cli_argv_ptr(2), cli_argv_ptr(3), cli_argv_ptr(4)) in
    sys_exit(rc)
  ) :
  is_verify_cas_arg(cli_argv_ptr(1)) == 1 ? (
    argc != 3 ? sys_exit(201) :
    let rc = verify_cas_cli(st, cli_argv_ptr(2)) in
    sys_exit(rc)
  ) :
  argc < 3 ? sys_exit(201) :
  let s0 = init_selftest_str(st) in
  let s1 = sset(sset(sset(sset(s0, 1, 0), 2, 0), 3, 0), 4, 0) in
  let cnt = argc - 2 in
  let lp = iterate(verify_arg_step, cnt, 0, s1) in
  let fail = sget(s1 + (lp & 0), 3) in
  let o0 = ob_put4(sset(s1, 0, 0), 71, 83, 95, 82) in
  let o1 = ob_put4(o0, 85, 78, 95, fail == 0 ? 80 : 70) in
  let o2 = fail == 0 ? ob_put4(o1, 65, 83, 83, 32) : ob_put4(o1, 65, 73, 76, 32) in
  let o3 = ob_put_int(ob_put4(o2, 116, 111, 116, 61), sget(s1, 1)) in
  let o4 = ob_put_int(ob_put4(o3, 32, 111, 107, 61), sget(s1, 2)) in
  let o5 = ob_put_int(ob_put4(o4, 32, 102, 108, 61), fail) in
  let o6 = ob_put(ob_put_int(ob_put4(o5, 32, 100, 109, 61), sget(s1, 4)), 10) in
  let fl = ob_flush(o6) in
  sys_exit((fail == 0 ? 0 : 1) + (fl & 0));
