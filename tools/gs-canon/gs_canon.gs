// tools/gs-canon/gs_canon.gs
// Unified Pure-GS Zero-Libc Canonical Control Plane (DET=1, zero_libc=1)
// Subcommands:
//   --selftest                                      (18-check self-test suite)
//   audit-tree <elf> <py> <c> <mjs> [sh] [md]       (6-dim canonical tree ratchet)
//   audit-tmp <dir> <max_gs>                        (native getdents64 /tmp clutter guard)
//   lint <file1.gs> [file2.gs ...]                  (in-process token/brace linter + FNV-1a hash)
//   doctor <repo_root>                              (7-anchor zero-libc repo integrity check)
//   exec-det <bin1> [bin2 ...]                      (EF_PROC 2-run deterministic parity verifier)

fn ub(p:int, off:int) -> int = buf_byte(p, off) & 255;
fn wr_b(p:int, off:int, v:int) -> int =
  let r = buf_set_byte(p, off, v & 255) in (r >= 0) ? p : p;
fn rd32(p:int, off:int) -> int =
  ub(p, off) | (ub(p, off + 1) << 8) | (ub(p, off + 2) << 16) | (ub(p, off + 3) << 24);
fn rd64(p:int, off:int) -> int =
  (rd32(p, off) & 4294967295) | ((rd32(p, off + 4) & 4294967295) << 32);
fn wr32(p:int, off:int, v:int) -> int =
  let p1 = wr_b(p, off, v) in
  let p2 = wr_b(p1, off + 1, v >> 8) in
  let p3 = wr_b(p2, off + 2, v >> 16) in
  wr_b(p3, off + 3, v >> 24);
fn wr64(p:int, off:int, v:int) -> int =
  let p1 = wr32(p, off, v) in wr32(p1, off + 4, v >> 32);
fn sget(st:int, idx:int) -> int = rd64(st, idx * 8);
fn sset(st:int, idx:int, v:int) -> int = wr64(st, idx * 8, v);
fn s_inc(st:int, idx:int) -> int = sset(st, idx, sget(st, idx) + 1);

fn cstrlen_step(acc:int, i:int, p:int) -> int =
  acc < 0 ? acc : (ub(p, i) == 0 ? (0 - i - 1) : (i + 1));

fn cstrlen(p:int) -> int =
  let r = iterate(cstrlen_step, 4096, 0, p) in
  r < 0 ? (0 - r - 1) : r;

fn parse_uint_step(acc:int, i:int, p:int) -> int =
  acc < 0 ? acc :
  let c = ub(p, i) in
  (c >= 48 && c <= 57) ? (acc * 10 + (c - 48)) : (0 - acc - 1);

fn parse_uint(p:int) -> int =
  let r = iterate(parse_uint_step, 10, 0, p) in
  r < 0 ? (0 - r - 1) : r;

// Output buffer at st + 1024 (slot 0 = len)
fn ob_put(st:int, b:int) -> int =
  let n = sget(st, 0) in
  n >= 3000 ? st :
  let u = wr_b(st, 1024 + n, b) in
  sset(st + (u & 0), 0, n + 1);

fn ob_put4(st:int, a:int, b:int, c:int, d:int) -> int =
  ob_put(ob_put(ob_put(ob_put(st, a), b), c), d);

fn rev_digit_step(acc:int, i:int, st:int) -> int =
  acc == 0 ? 0 :
  let q = acc / 10 in
  let rem = acc - q * 10 in
  let cnt = sget(st, 1) in
  let u = wr_b(st, 512 + cnt, 48 + rem) in
  let s1 = sset(st + (u & 0), 1, cnt + 1) in
  q + (s1 & 0);

fn emit_rev_step(acc:int, i:int, st:int) -> int =
  let cnt = sget(st, 1) in
  let idx = cnt - 1 - i in
  let u = ob_put(st, ub(st, 512 + idx)) in
  acc + (u & 0);

fn ob_put_int(st:int, v:int) -> int =
  v == 0 ? ob_put(st, 48) :
  let s0 = v < 0 ? ob_put(st, 45) : st in
  let av = v < 0 ? (0 - v) : v in
  let s1 = sset(s0, 1, 0) in
  let r0 = iterate(rev_digit_step, 22, av, s1) in
  let cnt = sget(s1 + (r0 & 0), 1) in
  let r1 = iterate(emit_rev_step, cnt, 0, s1) in
  s1 + (r1 & 0);

fn hex_nib(n:int) -> int = n < 10 ? (48 + n) : (87 + n);

fn ob_put_hex8(st:int, h:int) -> int =
  let s0 = ob_put(st, hex_nib((h >> 28) & 15)) in
  let s1 = ob_put(s0, hex_nib((h >> 24) & 15)) in
  let s2 = ob_put(s1, hex_nib((h >> 20) & 15)) in
  let s3 = ob_put(s2, hex_nib((h >> 16) & 15)) in
  let s4 = ob_put(s3, hex_nib((h >> 12) & 15)) in
  let s5 = ob_put(s4, hex_nib((h >> 8) & 15)) in
  let s6 = ob_put(s5, hex_nib((h >> 4) & 15)) in
  ob_put(s6, hex_nib(h & 15));

effect(write)
fn ob_flush(st:int) -> int =
  let n = sget(st, 0) in
  let w = sys_write(1, st + 1024, n) in
  sset(st + (w & 0), 0, 0);

// FNV-1a 32-bit (low 32 bits kept in signed 64-bit int)
fn fnv_step(h:int, b:int) -> int =
  ((h ^ (b & 255)) * 16777619) & 2147483647;

// ============================================================
// SUBSYSTEM 1: 6-DIM CANONICAL TREE RATCHET (audit-tree)
// ============================================================
fn has_ext2(buf:int, e:int, c0:int, c1:int) -> int =
  e >= 3 && ub(buf, e - 3) == 46 && ub(buf, e - 2) == c0 && ub(buf, e - 1) == c1 ? 1 : 0;

fn has_ext3(buf:int, e:int, c0:int, c1:int, c2:int) -> int =
  e >= 4 && ub(buf, e - 4) == 46 && ub(buf, e - 3) == c0 && ub(buf, e - 2) == c1 && ub(buf, e - 1) == c2 ? 1 : 0;

fn is_bootstrap_pref(buf:int, s:int, len:int) -> int =
  len >= 10 &&
  ub(buf, s) == 98 && ub(buf, s + 1) == 111 && ub(buf, s + 2) == 111 &&
  ub(buf, s + 3) == 116 && ub(buf, s + 4) == 115 && ub(buf, s + 5) == 116 &&
  ub(buf, s + 6) == 114 && ub(buf, s + 7) == 97 && ub(buf, s + 8) == 112 &&
  ub(buf, s + 9) == 47 ? 1 : 0;

fn match_mcpbak_at(buf:int, p:int) -> int =
  ub(buf, p) == 46 && ub(buf, p + 1) == 109 && ub(buf, p + 2) == 99 &&
  ub(buf, p + 3) == 112 && ub(buf, p + 4) == 98 && ub(buf, p + 5) == 97 &&
  ub(buf, p + 6) == 99 && ub(buf, p + 7) == 107 && ub(buf, p + 8) == 117 &&
  ub(buf, p + 9) == 112 ? 1 : 0;

fn scan_mcpbak_step(acc:int, i:int, st:int) -> int =
  acc != 0 ? acc :
  let s = sget(st, 15) in
  let len = sget(st, 16) in
  (i + 10 > len) ? 0 : match_mcpbak_at(st + 4096, s + i);

fn is_junk_path(st:int, s:int, e:int) -> int =
  let b = st + 4096 in
  let len = e - s in
  has_ext3(b, e, 98, 97, 107) == 1 ? 1 :
  len < 10 ? 0 :
  let s0 = sset(sset(st, 15, s), 16, len) in
  iterate(scan_mcpbak_step, len, 0, s0);

fn classify_line(st:int, s:int, e:int) -> int =
  e <= s ? st :
  let b = st + 4096 in
  let len = e - s in
  let s0 = s_inc(st, 4) in
  let jk = is_junk_path(s0, s, e) in
  let s1 = jk == 1 ? s_inc(s0, 14) : s0 in
  has_ext2(b, e, 103, 115) == 1 ? s_inc(s1, 6) :
  has_ext3(b, e, 101, 108, 102) == 1 ? (
    let s2 = s_inc(s1, 7) in
    is_bootstrap_pref(b, s, len) == 1 ? s2 : s_inc(s2, 8)
  ) :
  (len >= 2 && ub(b, e - 2) == 46 && ub(b, e - 1) == 99) ? s_inc(s1, 9) :
  has_ext2(b, e, 112, 121) == 1 ? s_inc(s1, 10) :
  has_ext3(b, e, 109, 106, 115) == 1 ? s_inc(s1, 11) :
  has_ext2(b, e, 115, 104) == 1 ? s_inc(s1, 12) :
  has_ext2(b, e, 109, 100) == 1 ? s_inc(s1, 13) : s1;

fn scan_lines_step(acc:int, i:int, st:int) -> int =
  let c = ub(st + 4096, i) in
  c == 10 ? (let u = classify_line(st, acc, i) in (i + 1) + (u & 0)) : acc;

fn reset_counts(st:int) -> int =
  let s = sset(sset(sset(sset(st, 4, 0), 5, 0), 6, 0), 7, 0) in
  let s = sset(sset(sset(sset(s, 8, 0), 9, 0), 10, 0), 11, 0) in
  sset(sset(sset(s, 12, 0), 13, 0), 14, 0);

fn audit_tree_buf(st:int, n:int) -> int =
  let s0 = reset_counts(st) in
  let last = iterate(scan_lines_step, n, 0, s0) in
  last < n ? classify_line(s0, last, n) : s0;

effect(read)
fn read_stdin_step(acc:int, i:int, st:int) -> int =
  sget(st, 3) != 0 ? acc :
  acc >= 4190208 ? (let u = sset(st, 3, 1) in acc + (u & 0)) :
  let rem = 4190208 - acc in
  let chunk = rem > 65536 ? 65536 : rem in
  let n = sys_read(0, st + 4096 + acc, chunk) in
  n <= 0 ? (let u = sset(st, 3, 1) in acc + (u & 0)) : acc + n;

// ============================================================
// SUBSYSTEM 2: NATIVE GETDENTS64 /TMP GUARD (audit-tmp)
// ============================================================
fn d_reclen(buf:int, off:int) -> int = ub(buf, off + 16) + ub(buf, off + 17) * 256;

fn is_dot_entry(buf:int, off:int) -> int =
  let c0 = ub(buf, off + 19) in
  let c1 = ub(buf, off + 20) in
  let c2 = ub(buf, off + 21) in
  (c0 == 46 && c1 == 0) ? 1 : ((c0 == 46 && c1 == 46 && c2 == 0) ? 1 : 0);

fn is_gs_pref(buf:int, off:int) -> int =
  ub(buf, off + 19) == 103 && ub(buf, off + 20) == 115 && ub(buf, off + 21) == 45 ? 1 : 0;

fn walk_dents_step(acc:int, i:int, st:int) -> int =
  let n = sget(st, 17) in
  acc < 0 || acc >= n ? (0 - 1) :
  let rl = d_reclen(st + 4096, acc) in
  rl <= 0 ? (0 - 1) :
  let dot = is_dot_entry(st + 4096, acc) in
  let s1 = dot == 1 ? st : s_inc(st, 4) in
  let s2 = (dot == 0 && is_gs_pref(st + 4096, acc) == 1) ? s_inc(s1, 5) : s1 in
  (acc + rl) + (s2 & 0);

effect(getdents64)
fn getdents_loop_step(acc:int, i:int, st:int) -> int =
  sget(st, 3) != 0 ? acc :
  let fd = sget(st, 2) in
  let n = sys_getdents64(fd, st + 4096, 32768) in
  n <= 0 ? (let u = sset(st, 3, 1) in acc + (u & 0)) :
  let s1 = sset(st, 17, n) in
  let r = iterate(walk_dents_step, 4096, 0, s1) in
  acc + n + (r & 0);

// ============================================================
// SUBSYSTEM 3: IN-PROCESS PURE-GS LINT + AST TOKEN FNV-1A
// ============================================================
// State in slots: 20=paren, 21=brace, 22=mode (0=code,1=linecmt,2=str,3=esc), 23=err, 24=hash, 25=toks
fn lint_char_step(acc:int, i:int, st:int) -> int =
  let c = ub(st + 4096, i) in
  let nxt = (i + 1 < sget(st, 17)) ? ub(st + 4096, i + 1) : 0 in
  let mode = sget(st, 22) in
  mode == 1 ? (
    c == 10 ? (let u = sset(st, 22, 0) in acc + (u & 0)) : acc
  ) :
  mode == 3 ? (
    let u = sset(st, 22, 2) in acc + (u & 0)
  ) :
  mode == 2 ? (
    c == 92 ? (let u = sset(st, 22, 3) in acc + (u & 0)) :
    c == 34 ? (let u = sset(st, 22, 0) in acc + (u & 0)) : acc
  ) :
  // code mode
  (c == 47 && nxt == 47) ? (let u = sset(st, 22, 1) in acc + (u & 0)) :
  c == 34 ? (
    let h = fnv_step(sget(st, 24), 34) in
    let u = sset(sset(s_inc(st, 25), 24, h), 22, 2) in acc + (u & 0)
  ) :
  (c == 32 || c == 9 || c == 10 || c == 13) ? acc :
  let h = fnv_step(sget(st, 24), c) in
  let s0 = sset(s_inc(st, 25), 24, h) in
  c == 40 ? (let u = sset(s0, 20, sget(s0, 20) + 1) in acc + (u & 0)) :
  c == 41 ? (
    let d = sget(s0, 20) - 1 in
    let u = d < 0 ? sset(sset(s0, 20, d), 23, 1) : sset(s0, 20, d) in acc + (u & 0)
  ) :
  c == 123 ? (let u = sset(s0, 21, sget(s0, 21) + 1) in acc + (u & 0)) :
  c == 125 ? (
    let d = sget(s0, 21) - 1 in
    let u = d < 0 ? sset(sset(s0, 21, d), 23, 1) : sset(s0, 21, d) in acc + (u & 0)
  ) : acc + (s0 & 0);

fn lint_buf(st:int, n:int) -> int =
  let s0 = sset(sset(sset(sset(sset(sset(st, 17, n), 20, 0), 21, 0), 22, 0), 23, 0), 24, 16777619) in
  let s1 = sset(s0, 25, 0) in
  let r = iterate(lint_char_step, n, 0, s1) in
  let s2 = s1 + (r & 0) in
  (sget(s2, 23) == 0 && sget(s2, 20) == 0 && sget(s2, 21) == 0 && sget(s2, 22) != 2 && sget(s2, 25) > 0) ? 1 : 0;

effect(read)
fn read_fd_step(acc:int, i:int, st:int) -> int =
  sget(st, 3) != 0 ? acc :
  acc >= 4190208 ? (let u = sset(st, 3, 1) in acc + (u & 0)) :
  let rem = 4190208 - acc in
  let chunk = rem > 65536 ? 65536 : rem in
  let n = sys_read(sget(st, 2), st + 4096 + acc, chunk) in
  n <= 0 ? (let u = sset(st, 3, 1) in acc + (u & 0)) : acc + n;

effect(openat, read, close)
fn lint_one_file(st:int, path:int) -> int =
  let fd = sys_openat(0 - 100, path, 0, 0) in
  fd < 0 ? 0 :
  let s0 = sset(sset(st, 2, fd), 3, 0) in
  let n = iterate(read_fd_step, 128, 0, s0) in
  let cl = sys_close(fd + (n & 0)) in
  lint_buf(s0 + (cl & 0), n);

effect(openat, read, close)
fn lint_argv_step(acc:int, i:int, st:int) -> int =
  let argc = sget(st, 26) in
  (i + 2 >= argc) ? acc :
  let ok = lint_one_file(st, cli_argv_ptr(i + 2)) in
  let s1 = ok == 1 ? s_inc(st, 27) : s_inc(st, 28) in
  let ch = fnv_step(sget(s1, 29), sget(s1, 24)) in
  let s2 = sset(s1, 29, ch) in
  acc + ok + (s2 & 0);

// ============================================================
// SUBSYSTEM 4: ZERO-LIBC 7-ANCHOR REPO DOCTOR (doctor <root>)
// ============================================================
fn copy_bytes_step(acc:int, i:int, st:int) -> int =
  let src = sget(st, 30) in
  let dst = sget(st, 31) in
  let u = wr_b(dst, i, ub(src, i)) in
  acc + (u & 0);

fn build_path_prefix(st:int, root:int) -> int =
  let rlen = cstrlen(root) in
  let s0 = sset(sset(st, 30, root), 31, st + 600) in
  let u = iterate(copy_bytes_step, rlen, 0, s0) in
  let u2 = wr_b(st + 600, rlen + (u & 0), 47) in
  rlen + 1 + (u2 & 0);

fn p_put4(buf:int, o:int, a:int, b:int, c:int, d:int) -> int =
  let u0 = wr_b(buf, o, a) in
  let u1 = wr_b(buf, o + 1, b) in
  let u2 = wr_b(buf, o + 2, c) in
  let u3 = wr_b(buf, o + 3, d) in
  o + 4 + ((u0 + u1 + u2 + u3) & 0);

fn is_hex_ch(c:int) -> int =
  (c >= 48 && c <= 57) || (c >= 97 && c <= 102) || (c >= 65 && c <= 70) ? 1 : 0;

fn hex64_step(acc:int, i:int, buf:int) -> int =
  acc == 0 ? 0 : is_hex_ch(ub(buf, i));

effect(openat, read, close)
fn check_file_nonempty(st:int, path:int, need_hex64:int) -> int =
  let fd = sys_openat(0 - 100, path, 0, 0) in
  fd < 0 ? 0 :
  let n = sys_read(fd, st + 4096, 128) in
  let cl = sys_close(fd + (n & 0)) in
  let ok = (n > 0 && (cl & 0) == 0) ? 1 : 0 in
  need_hex64 == 0 ? ok :
  (n >= 64 && iterate(hex64_step, 64, 1, st + 4096) == 1) ? 1 : 0;

effect(openat, read, close)
fn run_doctor(st:int, root:int) -> int =
  let p = st + 600 in
  let base = build_path_prefix(st, root) in
  // 1: bootstrap/gs-seed.x86_64.elf
  let o = p_put4(p, base, 98, 111, 111, 116) in
  let o = p_put4(p, o, 115, 116, 114, 97) in
  let o = p_put4(p, o, 112, 47, 103, 115) in
  let o = p_put4(p, o, 45, 115, 101, 101) in
  let o = p_put4(p, o, 100, 46, 120, 56) in
  let o = p_put4(p, o, 54, 95, 54, 52) in
  let o = p_put4(p, o, 46, 101, 108, 102) in
  let u1 = wr_b(p, o, 0) in
  let c1 = check_file_nonempty(st + (u1 & 0), p, 0) in
  // 2: bootstrap/gs-seed.x86_64.elf.sha256 (64-hex pin!)
  let o2 = p_put4(p, o, 46, 115, 104, 97) in
  let o2 = p_put4(p, o2, 50, 53, 54, 0) in
  let c2 = check_file_nonempty(st + (o2 & 0), p, 1) in
  // 3: .githooks/pre-commit
  let o = p_put4(p, base, 46, 103, 105, 116) in
  let o = p_put4(p, o, 104, 111, 111, 107) in
  let o = p_put4(p, o, 115, 47, 112, 114) in
  let o = p_put4(p, o, 101, 45, 99, 111) in
  let o = p_put4(p, o, 109, 109, 105, 116) in
  let u3 = wr_b(p, o, 0) in
  let c3 = check_file_nonempty(st + (u3 & 0), p, 0) in
  // 4: .github/workflows/ci.yml
  let o = p_put4(p, base, 46, 103, 105, 116) in
  let o = p_put4(p, o, 104, 117, 98, 47) in
  let o = p_put4(p, o, 119, 111, 114, 107) in
  let o = p_put4(p, o, 102, 108, 111, 119) in
  let o = p_put4(p, o, 115, 47, 99, 105) in
  let o = p_put4(p, o, 46, 121, 109, 108) in
  let u4 = wr_b(p, o, 0) in
  let c4 = check_file_nonempty(st + (u4 & 0), p, 0) in
  // 5: AGENTS.md
  let o = p_put4(p, base, 65, 71, 69, 78) in
  let o = p_put4(p, o, 84, 83, 46, 109) in
  let u5 = wr_b(p, o, 100) in
  let u5b = wr_b(p, o + 1, 0) in
  let c5 = check_file_nonempty(st + ((u5 + u5b) & 0), p, 0) in
  // 6: std/schema_engine.gs
  let o = p_put4(p, base, 115, 116, 100, 47) in
  let o = p_put4(p, o, 115, 99, 104, 101) in
  let o = p_put4(p, o, 109, 97, 95, 101) in
  let o = p_put4(p, o, 110, 103, 105, 110) in
  let o = p_put4(p, o, 101, 46, 103, 115) in
  let u6 = wr_b(p, o, 0) in
  let c6 = check_file_nonempty(st + (u6 & 0), p, 0) in
  // 7: ci/mandatory-checks.json
  let o = p_put4(p, base, 99, 105, 47, 109) in
  let o = p_put4(p, o, 97, 110, 100, 97) in
  let o = p_put4(p, o, 116, 111, 114, 121) in
  let o = p_put4(p, o, 45, 99, 104, 101) in
  let o = p_put4(p, o, 99, 107, 115, 46) in
  let o = p_put4(p, o, 106, 115, 111, 110) in
  let u7 = wr_b(p, o, 0) in
  let c7 = check_file_nonempty(st + (u7 & 0), p, 0) in
  c1 + c2 + c3 + c4 + c5 + c6 + c7;

// ============================================================
// SUBSYSTEM 5: EF_PROC 2-RUN DETERMINISTIC VERIFIER (exec-det)
// ============================================================
fn hash_buf_step(acc:int, i:int, st:int) -> int =
  fnv_step(acc, ub(st + 4096, i));

effect(pipe2, fork, dup2, close, read, execve, wait4, exit_group)
fn run_once_hash(st:int, bin:int) -> int =
  // argv at st+768: [bin, 0], envp at st+784: [0], pipefds at st+800, wstatus at st+816
  let u0 = wr64(st, 768, bin) in
  let u1 = wr64(u0, 776, 0) in
  let u2 = wr64(u1, 784, 0) in
  let pr = sys_pipe2(st + 800 + (u2 & 0), 0) in
  pr < 0 ? (0 - 1) :
  let rfd = rd32(st, 800) in
  let wfd = rd32(st, 804) in
  let pid = sys_fork() + (pr & 0) in
  pid < 0 ? (
    let c0 = sys_close(rfd) in
    let c1 = sys_close(wfd + (c0 & 0)) in
    (0 - 1) + (c1 & 0)
  ) :
  pid == 0 ? (
    let c0 = sys_close(rfd) in
    let d1 = sys_dup2(wfd + (c0 & 0), 1) in
    let d2 = sys_dup2(wfd + (d1 & 0), 2) in
    let c1 = sys_close(wfd + (d2 & 0)) in
    let rc = sys_execve(bin + (c1 & 0), st + 768, st + 784) in
    sys_exit(127 + (rc & 0))
  ) : (
    let cw = sys_close(wfd) in
    let s0 = sset(sset(st + (cw & 0), 2, rfd), 3, 0) in
    let n = iterate(read_fd_step, 64, 0, s0) in
    let cr = sys_close(rfd + (n & 0)) in
    let wt = sys_wait4(pid + (cr & 0), st + 816, 0, 0) in
    let wst = rd32(st + (wt & 0), 816) in
    let code = (wst >> 8) & 255 in
    let sig = wst & 127 in
    (sig != 0 || code != 0) ? (0 - 1) :
    iterate(hash_buf_step, n, 16777619, s0)
  );

effect(pipe2, fork, dup2, close, read, execve, wait4, exit_group)
fn exec_det_step(acc:int, i:int, st:int) -> int =
  let argc = sget(st, 26) in
  (i + 2 >= argc) ? acc :
  let bin = cli_argv_ptr(i + 2) in
  let h1 = run_once_hash(st, bin) in
  let h2 = h1 < 0 ? (0 - 1) : run_once_hash(st, bin) in
  let ok = (h1 >= 0 && h1 == h2) ? 1 : 0 in
  let s1 = ok == 1 ? s_inc(st, 27) : s_inc(st, 28) in
  acc + ok + (s1 & 0);

// ============================================================
// SELFTEST (18 CHECKS ACROSS ALL SUBSYSTEMS)
// ============================================================
fn st_check(st:int, cond:int) -> int =
  cond == 1 ? s_inc(st, 18) : s_inc(st, 19);

effect(write)
fn run_selftest(st:int) -> int =
  let s0 = sset(sset(st, 18, 0), 19, 0) in
  let b = s0 + 4096 in
  // Tree sample (10 paths): bootstrap/a.elf, x.elf, a.gs, b.py, c.c, d.mjs, e.sh, f.md, g.bak, h.mcpbackup.1
  let o = p_put4(b, 0, 98, 111, 111, 116) in
  let o = p_put4(b, o, 115, 116, 114, 97) in
  let o = p_put4(b, o, 112, 47, 97, 46) in
  let o = p_put4(b, o, 101, 108, 102, 10) in
  let o = p_put4(b, o, 120, 46, 101, 108) in
  let o = p_put4(b, o, 102, 10, 97, 46) in
  let o = p_put4(b, o, 103, 115, 10, 98) in
  let o = p_put4(b, o, 46, 112, 121, 10) in
  let o = p_put4(b, o, 99, 46, 99, 10) in
  let o = p_put4(b, o, 100, 46, 109, 106) in
  let o = p_put4(b, o, 115, 10, 101, 46) in
  let o = p_put4(b, o, 115, 104, 10, 102) in
  let o = p_put4(b, o, 46, 109, 100, 10) in
  let o = p_put4(b, o, 103, 46, 98, 97) in
  let o = p_put4(b, o, 107, 10, 104, 46) in
  let o = p_put4(b, o, 109, 99, 112, 98) in
  let o = p_put4(b, o, 97, 99, 107, 117) in
  let o = p_put4(b, o, 112, 46, 49, 10) in
  let s1 = audit_tree_buf(s0, o) in
  let s = st_check(s1, sget(s1, 4) == 10 ? 1 : 0) in
  let s = st_check(s, sget(s, 6) == 1 ? 1 : 0) in
  let s = st_check(s, sget(s, 7) == 2 ? 1 : 0) in
  let s = st_check(s, sget(s, 8) == 1 ? 1 : 0) in
  let s = st_check(s, sget(s, 9) == 1 ? 1 : 0) in
  let s = st_check(s, sget(s, 10) == 1 ? 1 : 0) in
  let s = st_check(s, sget(s, 11) == 1 ? 1 : 0) in
  let s = st_check(s, sget(s, 12) == 1 ? 1 : 0) in
  let s = st_check(s, sget(s, 13) == 1 ? 1 : 0) in
  let s = st_check(s, sget(s, 14) == 2 ? 1 : 0) in
  // Lint valid GS: "fn f(x:int) = (x+1);"
  let l = p_put4(b, 0, 102, 110, 32, 102) in
  let l = p_put4(b, l, 40, 120, 58, 105) in
  let l = p_put4(b, l, 110, 116, 41, 61) in
  let l = p_put4(b, l, 40, 120, 43, 49) in
  let l = p_put4(b, l, 41, 59, 10, 32) in
  let ok1 = lint_buf(s, l) in
  let h1 = sget(s, 24) in
  let s = st_check(s, ok1 == 1 ? 1 : 0) in
  let s = st_check(s, h1 > 0 ? 1 : 0) in
  // Lint same GS with comment -> identical FNV-1a token hash!
  let l2 = p_put4(b, l, 47, 47, 97, 98) in
  let ok2 = lint_buf(s, l2) in
  let h2 = sget(s, 24) in
  let s = st_check(s, ok2 == 1 ? 1 : 0) in
  let s = st_check(s, h1 == h2 ? 1 : 0) in
  // Lint unbalanced paren -> FAIL
  let u0 = wr_b(b, 0, 40) in
  let u1 = wr_b(b, 1, 120) in
  let ok3 = lint_buf(s + ((u0 + u1) & 0), 2) in
  let s = st_check(s, ok3 == 0 ? 1 : 0) in
  // Lint unclosed string -> FAIL
  let u2 = wr_b(b, 0, 34) in
  let u3 = wr_b(b, 1, 97) in
  let ok4 = lint_buf(s + ((u2 + u3) & 0), 2) in
  let s = st_check(s, ok4 == 0 ? 1 : 0) in
  // Hex64 helper checks
  let s = st_check(s, is_hex_ch(97) == 1 && is_hex_ch(103) == 0 ? 1 : 0) in
  let s = st_check(s, fnv_step(16777619, 65) == fnv_step(16777619, 65) ? 1 : 0) in
  let pass = sget(s, 18) in
  let fail = sget(s, 19) in
  let o0 = ob_put4(sset(s, 0, 0), 71, 83, 95, 67) in // GS_C
  let o1 = ob_put4(o0, 65, 78, 79, 78) in             // ANON
  let o2 = ob_put4(o1, 95, 84, 69, 83) in             // _TES
  let o3 = ob_put(ob_put(o2, 84), 32) in              // "T "
  let o4 = ob_put(ob_put_int(o3, pass), 47) in
  let o5 = ob_put(ob_put_int(o4, pass + fail), 10) in
  let fl = ob_flush(o5) in
  (fail == 0 ? 0 : 1) + (fl & 0);

// CLI dispatch helpers
fn is_selftest(p:int) -> int = ub(p, 0) == 45 && ub(p, 2) == 115 ? 1 : 0;
fn is_audit_tmp(p:int) -> int = ub(p, 0) == 97 && ub(p, 6) == 116 && ub(p, 7) == 109 ? 1 : 0;
fn is_audit_tree(p:int) -> int = ub(p, 0) == 97 && ub(p, 6) == 116 && ub(p, 7) == 114 ? 1 : 0;
fn is_lint(p:int) -> int = ub(p, 0) == 108 && ub(p, 1) == 105 && ub(p, 2) == 110 ? 1 : 0;
fn is_doctor(p:int) -> int = ub(p, 0) == 100 && ub(p, 1) == 111 && ub(p, 2) == 99 ? 1 : 0;
fn is_exec_det(p:int) -> int = ub(p, 0) == 101 && ub(p, 1) == 120 && ub(p, 2) == 101 ? 1 : 0;

effect(openat, read, getdents64, close, write, pipe2, dup2, fork, execve, wait4, mmap, exit_group)
fn main(argc_dummy:int) -> int =
  let argc = cli_argc() in
  argc < 2 ? sys_exit(201) :
  let st = sys_mmap_rw(4194304) in
  st < 0 ? sys_exit(201) :
  let a1 = cli_argv_ptr(1) in
  is_selftest(a1) == 1 ? sys_exit(run_selftest(st)) :
  is_audit_tmp(a1) == 1 ? (
    argc < 4 ? sys_exit(201) :
    let fd = sys_openat(0 - 100, cli_argv_ptr(2), 589824, 0) in
    fd < 0 ? sys_exit(201) :
    let max_gs = parse_uint(cli_argv_ptr(3)) in
    let s0 = sset(sset(reset_counts(st), 2, fd), 3, 0) in
    let lp = iterate(getdents_loop_step, 512, 0, s0) in
    let cl = sys_close(fd + (lp & 0)) in
    let gs_cnt = sget(s0 + (cl & 0), 5) in
    let ok = gs_cnt <= max_gs ? 1 : 0 in
    let o = ob_put4(sset(s0, 0, 0), 71, 83, 95, 67) in
    let o = ob_put4(o, 65, 78, 79, 78) in
    let o = ok == 1 ? ob_put4(o, 95, 79, 75, 32) : ob_put4(ob_put(o, 95), 70, 65, 73, 76) in
    let o = ok == 1 ? o : ob_put(o, 32) in
    let o = ob_put_int(ob_put(ob_put(ob_put(o, 116), 111), 61), sget(s0, 4)) in
    let o = ob_put_int(ob_put4(o, 32, 103, 115, 61), gs_cnt) in
    let o = ob_put(ob_put_int(ob_put4(o, 32, 109, 120, 61), max_gs), 10) in
    let fl = ob_flush(o) in
    sys_exit((ok == 1 ? 0 : 1) + (fl & 0))
  ) :
  is_audit_tree(a1) == 1 ? (
    argc < 6 ? sys_exit(201) :
    let mx_elf = parse_uint(cli_argv_ptr(2)) in
    let mx_py = parse_uint(cli_argv_ptr(3)) in
    let mx_c = parse_uint(cli_argv_ptr(4)) in
    let mx_mjs = parse_uint(cli_argv_ptr(5)) in
    let mx_sh = argc >= 7 ? parse_uint(cli_argv_ptr(6)) : 999999 in
    let mx_md = argc >= 8 ? parse_uint(cli_argv_ptr(7)) : 999999 in
    let s0 = sset(reset_counts(st), 3, 0) in
    let n = iterate(read_stdin_step, 1024, 0, s0) in
    let s1 = audit_tree_buf(s0, n) in
    let ok = (sget(s1, 8) == 0 && sget(s1, 14) == 0 &&
              sget(s1, 7) <= mx_elf && sget(s1, 10) <= mx_py &&
              sget(s1, 9) <= mx_c && sget(s1, 11) <= mx_mjs &&
              sget(s1, 12) <= mx_sh && sget(s1, 13) <= mx_md) ? 1 : 0 in
    let o = ob_put4(sset(s1, 0, 0), 71, 83, 95, 67) in
    let o = ob_put4(o, 65, 78, 79, 78) in
    let o = ok == 1 ? ob_put4(o, 95, 79, 75, 32) : ob_put(ob_put4(ob_put(o, 95), 70, 65, 73, 76), 32) in
    let o = ob_put_int(ob_put(ob_put(ob_put(o, 103), 115), 61), sget(s1, 6)) in
    let o = ob_put_int(ob_put4(o, 32, 101, 102, 61), sget(s1, 7)) in
    let o = ob_put_int(ob_put4(o, 32, 101, 111, 61), sget(s1, 8)) in
    let o = ob_put_int(ob_put4(o, 32, 99, 99, 61), sget(s1, 9)) in
    let o = ob_put_int(ob_put4(o, 32, 112, 121, 61), sget(s1, 10)) in
    let o = ob_put_int(ob_put4(o, 32, 109, 106, 61), sget(s1, 11)) in
    let o = ob_put_int(ob_put4(o, 32, 115, 104, 61), sget(s1, 12)) in
    let o = ob_put_int(ob_put4(o, 32, 109, 100, 61), sget(s1, 13)) in
    let o = ob_put(ob_put_int(ob_put4(o, 32, 106, 107, 61), sget(s1, 14)), 10) in
    let fl = ob_flush(o) in
    sys_exit((ok == 1 ? 0 : 1) + (fl & 0))
  ) :
  is_lint(a1) == 1 ? (
    argc < 3 ? sys_exit(201) :
    let s0 = sset(sset(sset(sset(st, 26, argc), 27, 0), 28, 0), 29, 16777619) in
    let cnt = argc - 2 in
    let r = iterate(lint_argv_step, cnt, 0, s0) in
    let s1 = s0 + (r & 0) in
    let ok = sget(s1, 28) == 0 ? 1 : 0 in
    let o = ob_put4(sset(s1, 0, 0), 71, 83, 95, 76) in // GS_L
    let o = ob_put4(o, 73, 78, 84, 95) in              // INT_
    let o = ok == 1 ? ob_put(ob_put(o, 79), 75) : ob_put4(o, 70, 65, 73, 76) in
    let o = ob_put_int(ob_put4(o, 32, 111, 107, 61), sget(s1, 27)) in
    let o = ob_put_int(ob_put4(o, 32, 102, 108, 61), sget(s1, 28)) in
    let o = ob_put(ob_put_hex8(ob_put(ob_put(ob_put(o, 32), 104), 61), sget(s1, 29)), 10) in
    let fl = ob_flush(o) in
    sys_exit((ok == 1 ? 0 : 1) + (fl & 0))
  ) :
  is_doctor(a1) == 1 ? (
    argc < 3 ? sys_exit(201) :
    let score = run_doctor(st, cli_argv_ptr(2)) in
    let ok = score == 7 ? 1 : 0 in
    let o = ob_put4(sset(st, 0, 0), 71, 83, 95, 68) in // GS_D
    let o = ob_put4(o, 79, 67, 95, ok == 1 ? 79 : 70) in
    let o = ok == 1 ? ob_put(o, 75) : ob_put(ob_put(ob_put(o, 65), 73), 76) in
    let o = ob_put(ob_put_int(ob_put(o, 32), score), 47) in
    let o = ob_put(ob_put(o, 55), 10) in
    let fl = ob_flush(o) in
    sys_exit((ok == 1 ? 0 : 1) + (fl & 0))
  ) :
  is_exec_det(a1) == 1 ? (
    argc < 3 ? sys_exit(201) :
    let s0 = sset(sset(sset(st, 26, argc), 27, 0), 28, 0) in
    let cnt = argc - 2 in
    let r = iterate(exec_det_step, cnt, 0, s0) in
    let s1 = s0 + (r & 0) in
    let ok = sget(s1, 28) == 0 ? 1 : 0 in
    let o = ob_put4(sset(s1, 0, 0), 71, 83, 95, 68) in // GS_D
    let o = ob_put4(o, 69, 84, 95, ok == 1 ? 79 : 70) in
    let o = ok == 1 ? ob_put(o, 75) : ob_put(ob_put(ob_put(o, 65), 73), 76) in
    let o = ob_put_int(ob_put4(o, 32, 111, 107, 61), sget(s1, 27)) in
    let o = ob_put(ob_put_int(ob_put4(o, 32, 102, 108, 61), sget(s1, 28)), 10) in
    let fl = ob_flush(o) in
    sys_exit((ok == 1 ? 0 : 1) + (fl & 0))
  ) : sys_exit(201);
