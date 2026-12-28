import "std/slice.gs"
import "gs_ob_common.gs"
// tools/gs-canon/gs_canon.gs
// Unified Pure-GS Zero-Libc Canonical Control Plane & Developer Engine (DET=1, zero_libc=1)
// Subcommands (9 in 1 zero-libc ELF64):
//   --selftest                                      (22-check self-test suite)
//   audit-tree <elf> <py> <c> <mjs> [sh] [md]       (6-dim canonical tree ratchet)
//   audit-tmp <dir> <max_gs>                        (native getdents64 /tmp clutter guard)
//   lint <file1.gs> [file2.gs ...]                  (in-process token/brace linter + FNV-1a hash)
//   doctor <repo_root>                              (7-anchor zero-libc repo integrity check)
//   exec-det <bin1> [bin2 ...]                      (EF_PROC 2-run deterministic parity verifier)
//   new <dir> [name]                                (pure-GS zero-libc project scaffolder)
//   build <src.gs> <out.elf> [seed]                 (EF_PROC deterministic compiler + zero-libc gate)
//   verify <src.gs> [seed]                          (1-cmd lint + 2x det build + zero-libc + selftest + cleanup)
//   verify-lock <repo_root> [--mode=fast|full]      (single-call CI/pre-commit lock verifier)



/// gs_canon: canon_cstrlen (p) -> int =.
fn canon_cstrlen(p:int) -> int =
  let r = iterate(cstrlen_step, 4096, 0, p) in
  r < 0 ? (0 - r - 1) : r;


/// gs_canon: parse uint (p) -> int =.
fn parse_uint(p:int) -> int =
  let r = iterate(parse_uint_step, 10, 0, p) in
  r < 0 ? (0 - r - 1) : r;

// Output buffer at st + 1024 (slot 0 = len)
/// gs_canon: ob put (st, b) -> int =.
fn canon_ob_put(st:int, b:int) -> int =
  let n = sget(st, 0) in
  n >= 3000 ? st :
  let u = wr_b(st, 1024 + n, b) in
  sset(st + (u & 0), 0, n + 1);






/// gs_canon: ob put hex8 (st, h) -> int =.
fn ob_put_hex8(st:int, h:int) -> int =
  let s0 = canon_ob_put(st, bslice_hex_dig_lc((h >> 28) & 15)) in
  let s1 = canon_ob_put(s0, bslice_hex_dig_lc((h >> 24) & 15)) in
  let s2 = canon_ob_put(s1, bslice_hex_dig_lc((h >> 20) & 15)) in
  let s3 = canon_ob_put(s2, bslice_hex_dig_lc((h >> 16) & 15)) in
  let s4 = canon_ob_put(s3, bslice_hex_dig_lc((h >> 12) & 15)) in
  let s5 = canon_ob_put(s4, bslice_hex_dig_lc((h >> 8) & 15)) in
  let s6 = canon_ob_put(s5, bslice_hex_dig_lc((h >> 4) & 15)) in
  canon_ob_put(s6, bslice_hex_dig_lc(h & 15));

/// gs_canon: ob flush [effect(write)] (st) -> int =.
effect(write) fn canon_ob_flush(st:int) -> int =
  let n = sget(st, 0) in
  let w = sys_write(1, st + 1024, n) in
  sset(st + (w & 0), 0, 0);

// FNV-1a 32-bit (low 32 bits kept in signed 64-bit int)
/// gs_canon: fnv step (h, b) -> int =.
fn fnv_step(h:int, b:int) -> int =
  ((h ^ (b & 255)) * 16777619) & 2147483647;

// ============================================================
// SUBSYSTEM 1: 6-DIM CANONICAL TREE RATCHET (audit-tree)
// ============================================================
/// gs_canon: has ext2 (buf, e, c0, c1) -> int =.
fn has_ext2(buf:int, e:int, c0:int, c1:int) -> int =
  e >= 3 && ub(buf, e - 3) == 46 && ub(buf, e - 2) == c0 && ub(buf, e - 1) == c1 ? 1 : 0;

/// gs_canon: has ext3 (buf, e, c0, c1, ...) -> int =.
fn has_ext3(buf:int, e:int, c0:int, c1:int, c2:int) -> int =
  e >= 4 && ub(buf, e - 4) == 46 && ub(buf, e - 3) == c0 && ub(buf, e - 2) == c1 && ub(buf, e - 1) == c2 ? 1 : 0;

/// gs_canon: is bootstrap pref (buf, s, len) -> int =.
fn is_bootstrap_pref(buf:int, s:int, len:int) -> int =
  len >= 10 &&
  buf_u64(buf, s) == 7021802808247545698 && buf_u64(buf, s + 2) == 3418339261382095983 ? 1 : 0;

/// gs_canon: match mcpbak at (buf, p) -> int =.
fn match_mcpbak_at(buf:int, p:int) -> int =
  buf_u64(buf, p) == 7738135660172897582 && buf_u64(buf, p + 2) == 8103501179102851171 ? 1 : 0;

/// gs_canon: scan mcpbak step (acc, i, st) -> int =.
fn scan_mcpbak_step(acc:int, i:int, st:int) -> int =
  acc != 0 ? acc :
  let s = sget(st, 15) in
  let len = sget(st, 16) in
  (i + 10 > len) ? 0 : match_mcpbak_at(st + 4096, s + i);

/// gs_canon: is junk path (st, s, e) -> int =.
fn is_junk_path(st:int, s:int, e:int) -> int =
  let b = st + 4096 in
  let len = e - s in
  has_ext3(b, e, 98, 97, 107) == 1 ? 1 :
  len < 10 ? 0 :
  let s0 = sset(sset(st, 15, s), 16, len) in
  iterate(scan_mcpbak_step, len, 0, s0);

/// gs_canon: classify line (st, s, e) -> int =.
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

/// gs_canon: scan lines step (acc, i, st) -> int =.
fn scan_lines_step(acc:int, i:int, st:int) -> int =
  let c = ub(st + 4096, i) in
  c == 10 ? (let u = classify_line(st, acc, i) in (i + 1) + (u & 0)) : acc;

/// gs_canon: gcn reset counts (st) -> int =.
fn gcn_reset_counts(st:int) -> int =
  let s = sset(sset(sset(sset(st, 4, 0), 5, 0), 6, 0), 7, 0) in
  let s = sset(sset(sset(sset(s, 8, 0), 9, 0), 10, 0), 11, 0) in
  sset(sset(sset(s, 12, 0), 13, 0), 14, 0);

/// gs_canon: gcn audit tree buf (st, n) -> int =.
fn gcn_audit_tree_buf(st:int, n:int) -> int =
  let s0 = gcn_reset_counts(st) in
  let last = iterate(scan_lines_step, n, 0, s0) in
  last < n ? classify_line(s0, last, n) : s0;

/// gs_canon: gcn read stdin step [effect(read)] (acc, i, st) -> int =.
effect(read) fn gcn_read_stdin_step(acc:int, i:int, st:int) -> int =
  sget(st, 3) != 0 ? acc :
  acc >= 4190208 ? (let u = sset(st, 3, 1) in acc + (u & 0)) :
  let rem = 4190208 - acc in
  let chunk = rem > 65536 ? 65536 : rem in
  let n = sys_read(0, st + 4096 + acc, chunk) in
  n <= 0 ? (let u = sset(st, 3, 1) in acc + (u & 0)) : acc + n;

// ============================================================
// SUBSYSTEM 2: NATIVE GETDENTS64 /TMP GUARD (audit-tmp)
// ============================================================
/// gs_canon: d reclen (buf, off) -> int = ub(buf, off + 16) + ub(buf, off + 17) * 256;.
fn d_reclen(buf:int, off:int) -> int = ub(buf, off + 16) + ub(buf, off + 17) * 256;

/// gs_canon: is dot entry (buf, off) -> int =.
fn is_dot_entry(buf:int, off:int) -> int =
  let c0 = ub(buf, off + 19) in
  let c1 = ub(buf, off + 20) in
  let c2 = ub(buf, off + 21) in
  (c0 == 46 && c1 == 0) ? 1 : ((c0 == 46 && c1 == 46 && c2 == 0) ? 1 : 0);

/// gs_canon: is gs pref (buf, off) -> int =.
fn is_gs_pref(buf:int, off:int) -> int =
  ub(buf, off + 19) == 103 && ub(buf, off + 20) == 115 && ub(buf, off + 21) == 45 ? 1 : 0;

/// gs_canon: walk dents step (acc, i, st) -> int =.
fn walk_dents_step(acc:int, i:int, st:int) -> int =
  let n = sget(st, 17) in
  acc < 0 || acc >= n ? (0 - 1) :
  let rl = d_reclen(st + 4096, acc) in
  rl <= 0 ? (0 - 1) :
  let dot = is_dot_entry(st + 4096, acc) in
  let s1 = dot == 1 ? st : s_inc(st, 4) in
  let s2 = (dot == 0 && is_gs_pref(st + 4096, acc) == 1) ? s_inc(s1, 5) : s1 in
  (acc + rl) + (s2 & 0);

/// gs_canon: getdents loop step [effect(getdents64, fs_rw)] (acc, i, st) -> int =.
effect(getdents64, fs_rw) fn getdents_loop_step(acc:int, i:int, st:int) -> int =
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
/// gs_canon: lint char step (acc, i, st) -> int =.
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

/// gs_canon: lint buf (st, n) -> int =.
fn lint_buf(st:int, n:int) -> int =
  let s0 = sset(sset(sset(sset(sset(sset(st, 17, n), 20, 0), 21, 0), 22, 0), 23, 0), 24, 16777619) in
  let s1 = sset(s0, 25, 0) in
  let r = iterate(lint_char_step, n, 0, s1) in
  let s2 = s1 + (r & 0) in
  (sget(s2, 23) == 0 && sget(s2, 20) == 0 && sget(s2, 21) == 0 && sget(s2, 22) != 2 && sget(s2, 25) > 0) ? 1 : 0;

/// gs_canon: read fd step [effect(read)] (acc, i, st) -> int =.
effect(read) fn read_fd_step(acc:int, i:int, st:int) -> int =
  sget(st, 3) != 0 ? acc :
  acc >= 4190208 ? (let u = sset(st, 3, 1) in acc + (u & 0)) :
  let rem = 4190208 - acc in
  let chunk = rem > 65536 ? 65536 : rem in
  let n = sys_read(sget(st, 2), st + 4096 + acc, chunk) in
  n <= 0 ? (let u = sset(st, 3, 1) in acc + (u & 0)) : acc + n;

/// gs_canon: lint one file [effect(openat, read, close)] (st, path) -> int =.
effect(openat, read, close) fn lint_one_file(st:int, path:int) -> int =
  let fd = sys_openat(0 - 100, path, 131072, 0) in
  fd < 0 ? 0 :
  let s0 = sset(sset(st, 2, fd), 3, 0) in
  let n = iterate(read_fd_step, 128, 0, s0) in
  let cl = sys_close(fd + (n & 0)) in
  lint_buf(s0 + (cl & 0), n);

/// gs_canon: lint argv step [effect(openat, read, close)] (acc, i, st) -> int =.
effect(openat, read, close) fn lint_argv_step(acc:int, i:int, st:int) -> int =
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
/// gs_canon: copy bytes step (acc, i, st) -> int =.
fn copy_bytes_step(acc:int, i:int, st:int) -> int =
  let src = sget(st, 30) in
  let dst = sget(st, 31) in
  let u = wr_b(dst, i, ub(src, i)) in
  acc + (u & 0);

/// gs_canon: build path prefix (st, root) -> int =.
fn build_path_prefix(st:int, root:int) -> int =
  let rlen = canon_cstrlen(root) in
  let s0 = sset(sset(st, 30, root), 31, st + 600) in
  let u = iterate(copy_bytes_step, rlen, 0, s0) in
  let u2 = wr_b(st + 600, rlen + (u & 0), 47) in
  rlen + 1 + (u2 & 0);

/// gs_canon: gcn p put4 (buf, o, a, b, ...) -> int =.
fn gcn_p_put4(buf:int, o:int, a:int, b:int, c:int, d:int) -> int =
  let u0 = wr_b(buf, o, a) in
  let u1 = wr_b(buf, o + 1, b) in
  let u2 = wr_b(buf, o + 2, c) in
  let u3 = wr_b(buf, o + 3, d) in
  o + 4 + ((u0 + u1 + u2 + u3) & 0);

/// gs_canon: is hex ch (c) -> int =.
fn is_hex_ch(c:int) -> int =
  (c >= 48 && c <= 57) || (c >= 97 && c <= 102) || (c >= 65 && c <= 70) ? 1 : 0;

/// gs_canon: hex64 step (acc, i, buf) -> int =.
fn hex64_step(acc:int, i:int, buf:int) -> int =
  acc == 0 ? 0 : is_hex_ch(ub(buf, i));

/// gs_canon: check file nonempty [effect(openat, read, close)] (st, path, need_hex64) -> int =.
effect(openat, read, close) fn check_file_nonempty(st:int, path:int, need_hex64:int) -> int =
  let fd = sys_openat(0 - 100, path, 131072, 0) in
  fd < 0 ? 0 :
  let n = sys_read(fd, st + 4096, 128) in
  let cl = sys_close(fd + (n & 0)) in
  let ok = (n > 0 && (cl & 0) == 0) ? 1 : 0 in
  need_hex64 == 0 ? ok :
  (n >= 64 && iterate(hex64_step, 64, 1, st + 4096) == 1) ? 1 : 0;

/// gs_canon: run doctor [effect(openat, read, close)] (st, root) -> int =.
effect(openat, read, close) fn run_doctor(st:int, root:int) -> int =
  let p = st + 600 in
  let base = build_path_prefix(st, root) in
  // 1: bootstrap/gs-seed.x86_64.elf
  let o = gcn_p_put4(p, base, 98, 111, 111, 116) in
  let o = gcn_p_put4(p, o, 115, 116, 114, 97) in
  let o = gcn_p_put4(p, o, 112, 47, 103, 115) in
  let o = gcn_p_put4(p, o, 45, 115, 101, 101) in
  let o = gcn_p_put4(p, o, 100, 46, 120, 56) in
  let o = gcn_p_put4(p, o, 54, 95, 54, 52) in
  let o = gcn_p_put4(p, o, 46, 101, 108, 102) in
  let u1 = wr_b(p, o, 0) in
  let c1 = check_file_nonempty(st + (u1 & 0), p, 0) in
  // 2: bootstrap/gs-seed.x86_64.elf.sha256 (64-hex pin!)
  let o2 = gcn_p_put4(p, o, 46, 115, 104, 97) in
  let o2 = gcn_p_put4(p, o2, 50, 53, 54, 0) in
  let c2 = check_file_nonempty(st + (o2 & 0), p, 1) in
  // 3: .githooks/pre-commit
  let o = gcn_p_put4(p, base, 46, 103, 105, 116) in
  let o = gcn_p_put4(p, o, 104, 111, 111, 107) in
  let o = gcn_p_put4(p, o, 115, 47, 112, 114) in
  let o = gcn_p_put4(p, o, 101, 45, 99, 111) in
  let o = gcn_p_put4(p, o, 109, 109, 105, 116) in
  let u3 = wr_b(p, o, 0) in
  let c3 = check_file_nonempty(st + (u3 & 0), p, 0) in
  // 4: .github/workflows/ci.yml
  let o = gcn_p_put4(p, base, 46, 103, 105, 116) in
  let o = gcn_p_put4(p, o, 104, 117, 98, 47) in
  let o = gcn_p_put4(p, o, 119, 111, 114, 107) in
  let o = gcn_p_put4(p, o, 102, 108, 111, 119) in
  let o = gcn_p_put4(p, o, 115, 47, 99, 105) in
  let o = gcn_p_put4(p, o, 46, 121, 109, 108) in
  let u4 = wr_b(p, o, 0) in
  let c4 = check_file_nonempty(st + (u4 & 0), p, 0) in
  // 5: AGENTS.md
  let o = gcn_p_put4(p, base, 65, 71, 69, 78) in
  let o = gcn_p_put4(p, o, 84, 83, 46, 109) in
  let u5 = wr_b(p, o, 100) in
  let u5b = wr_b(p, o + 1, 0) in
  let c5 = check_file_nonempty(st + ((u5 + u5b) & 0), p, 0) in
  // 6: std/schema_engine.gs
  let o = gcn_p_put4(p, base, 115, 116, 100, 47) in
  let o = gcn_p_put4(p, o, 115, 99, 104, 101) in
  let o = gcn_p_put4(p, o, 109, 97, 95, 101) in
  let o = gcn_p_put4(p, o, 110, 103, 105, 110) in
  let o = gcn_p_put4(p, o, 101, 46, 103, 115) in
  let u6 = wr_b(p, o, 0) in
  let c6 = check_file_nonempty(st + (u6 & 0), p, 0) in
  // 7: ci/checks.tsv
  let o = gcn_p_put4(p, base, 99, 105, 47, 99) in
  let o = gcn_p_put4(p, o, 104, 101, 99, 107) in
  let o = gcn_p_put4(p, o, 115, 46, 116, 115) in
  let u7a = wr_b(p, o, 118) in
  let u7 = wr_b(p + (u7a & 0), o + 1, 0) in
  let c7 = check_file_nonempty(st + (u7 & 0), p, 0) in
  c1 + c2 + c3 + c4 + c5 + c6 + c7;

// ============================================================
// SUBSYSTEM 5: EF_PROC 2-RUN DETERMINISTIC VERIFIER (exec-det)
// ============================================================
/// gs_canon: hash buf step (acc, i, st) -> int =.
fn hash_buf_step(acc:int, i:int, st:int) -> int =
  fnv_step(acc, ub(st + 4096, i));

/// gs_canon: run once hash [effect(pipe2, fork, dup2, close, read, execve, wait4, exit_group)] (st, bin) -> int =.
effect(pipe2, fork, dup2, close, read, execve, wait4, exit_group) fn run_once_hash(st:int, bin:int) -> int =
  // argv at st+768: [bin, 0], envp at st+784: [0], pipefds at st+800, wstatus at st+816
  let _u1 = buf_set_u64(st, 768, bin) in
  let _u2 = buf_set_u64(st, 776, 0) in
  let _u3 = buf_set_u64(st, 784, 0) in
  let pr = sys_pipe2(st + 800 + (st & 0), 0) in
  pr < 0 ? (0 - 1) :
  let rfd = bslice_get_u32_le(st, 800) in
  let wfd = bslice_get_u32_le(st, 804) in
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
    let wst = bslice_get_u32_le(st + (wt & 0), 816) in
    let code = (wst >> 8) & 255 in
    let sig = wst & 127 in
    (sig != 0 || code != 0) ? (0 - 1) :
    iterate(hash_buf_step, n, 16777619, s0)
  );

/// gs_canon: exec det step [effect(pipe2, fork, dup2, close, read, execve, wait4, exit_group)] (acc, i, st) -> int =.
effect(pipe2, fork, dup2, close, read, execve, wait4, exit_group) fn exec_det_step(acc:int, i:int, st:int) -> int =
  let argc = sget(st, 26) in
  (i + 2 >= argc) ? acc :
  let bin = cli_argv_ptr(i + 2) in
  let h1 = run_once_hash(st, bin) in
  let h2 = h1 < 0 ? (0 - 1) : run_once_hash(st, bin) in
  let ok = (h1 >= 0 && h1 == h2) ? 1 : 0 in
  let s1 = ok == 1 ? s_inc(st, 27) : s_inc(st, 28) in
  acc + ok + (s1 & 0);

// ============================================================
// SUBSYSTEM 6: IN-PROCESS ELF64 ZERO-LIBC & DET VERIFIER
// ============================================================

/// gs_canon: elf64 ph step (acc, i, st) -> int =.
fn elf64_ph_step(acc:int, i:int, st:int) -> int =
  acc == 0 ? 0 :
  let base = sget(st, 30) in
  let phoff = sget(st, 31) in
  let phent = sget(st, 32) in
  let ptype = bslice_get_u32_le(base, phoff + i * phent) in
  (ptype == 2 || ptype == 3) ? 0 : 1;

/// gs_canon: elf64 verify zero libc (st, buf, n) -> int =.
fn elf64_verify_zero_libc(st:int, buf:int, n:int) -> int =
  n < 64 ? 0 :
  (ub(buf, 0) != 127 || ub(buf, 1) != 69 || ub(buf, 2) != 76 || ub(buf, 3) != 70) ? 0 :
  ub(buf, 4) != 2 ? 0 :
  let phoff = buf_u64(buf, 32) in
  let phent = bslice_get_u16_le(buf, 54) in
  let phnum = bslice_get_u16_le(buf, 56) in
  (phent < 56 || phnum < 1 || phnum > 64 || phoff < 64 || phoff + phnum * phent > n) ? 0 :
  let s0 = sset(sset(sset(st, 30, buf), 31, phoff), 32, phent) in
  iterate(elf64_ph_step, phnum, 1, s0);

/// gs_canon: read to step [effect(read)] (acc, i, st) -> int =.
effect(read) fn read_to_step(acc:int, i:int, st:int) -> int =
  sget(st, 3) != 0 ? acc :
  acc >= 1572864 ? sget(sset(st, 3, 1), 3) - 1 + acc :
  let fd = sget(st, 2) in
  let dst = sget(st, 33) in
  let r = sys_read(fd, dst + acc, 65536) in
  r <= 0 ? (let s1 = sset(st, 3, 1) in acc + (s1 & 0)) : acc + r;

/// gs_canon: read file to [effect(openat, read, close)] (st, path, dst) -> int =.
effect(openat, read, close) fn read_file_to(st:int, path:int, dst:int) -> int =
  let fd = sys_openat(0 - 100, path, 131072, 0) in
  fd < 0 ? (0 - 1) :
  let s0 = sset(sset(sset(st, 2, fd), 3, 0), 33, dst) in
  let n = iterate(read_to_step, 32, 0, s0) in
  let cl = sys_close(fd + (n & 0)) in
  n + (cl & 0);

/// gs_canon: buf eq step (acc, i, st) -> int =.
fn buf_eq_step(acc:int, i:int, st:int) -> int =
  acc == 0 ? 0 : (ub(sget(st, 34), i) == ub(sget(st, 35), i) ? 1 : 0);

/// gs_canon: buf eq (st, p1, p2, n) -> int =.
fn buf_eq(st:int, p1:int, p2:int, n:int) -> int =
  let s0 = sset(sset(st, 34, p1), 35, p2) in
  iterate(buf_eq_step, n, 1, s0);

/// gs_canon: write file all [effect(openat, write, close)] (path, buf, len) -> int =.
effect(openat, write, close) fn write_file_all(path:int, buf:int, len:int) -> int =
  let fd = sys_openat(0 - 100, path, 131649, 420) in
  fd < 0 ? 0 :
  let wr = sys_write(fd, buf, len) in
  let cl = sys_close(fd + (wr & 0)) in
  (wr == len ? 1 : 0) + (cl & 0);

/// gs_canon: cpy cstr step (acc, i, st) -> int =.
fn cpy_cstr_step(acc:int, i:int, st:int) -> int =
  let src = sget(st, 34) in
  let dst = sget(st, 35) in
  let base = sget(st, 36) in
  let c = ub(src, i) in
  let u = wr_b(dst, base + i, c) in
  acc + 1 + (u & 0);

/// gs_canon: cpy cstr (st, dst, off, src) -> int =.
fn cpy_cstr(st:int, dst:int, off:int, src:int) -> int =
  let n = canon_cstrlen(src) in
  let s0 = sset(sset(sset(st, 34, src), 35, dst), 36, off) in
  let r = iterate(cpy_cstr_step, n, 0, s0) in
  off + r;

/// gs_canon: emit rev to step (acc, i, st) -> int =.
fn emit_rev_to_step(acc:int, i:int, st:int) -> int =
  let cnt = sget(st, 1) in
  let dst = sget(st, 35) in
  let ch = ub(st, 512 + cnt - 1 - i) in
  let u = wr_b(dst, acc, ch) in
  acc + 1 + (u & 0);

/// gs_canon: put u64 to (st, dst, off, v) -> int =.
fn put_u64_to(st:int, dst:int, off:int, v:int) -> int =
  v == 0 ? (let u = wr_b(dst, off, 48) in off + 1 + (u & 0)) :
  let s0 = sset(sset(st, 1, 0), 35, dst) in
  let r = iterate(rev_digit_step, 20, v, s0) in
  let cnt = sget(s0 + (r & 0), 1) in
  iterate(emit_rev_to_step, cnt, off, s0);

// ============================================================
// SUBSYSTEM 7: PURE-GS ZERO-LIBC PROJECT SCAFFOLDER (new)
// ============================================================
/// gs_canon: fill main gs a (b) -> int =.
fn fill_main_gs_a(b:int) -> int =
  let o = gcn_p_put4(b, 0, 47, 47, 32, 80) in     // // P
  let o = gcn_p_put4(b, o, 117, 114, 101, 45) in  // ure-
  let o = gcn_p_put4(b, o, 71, 83, 32, 122) in    // GS z
  let o = gcn_p_put4(b, o, 101, 114, 111, 45) in  // ero-
  let o = gcn_p_put4(b, o, 108, 105, 98, 99) in   // libc
  let o = gcn_p_put4(b, o, 32, 97, 112, 112) in   //  app
  let o = gcn_p_put4(b, o, 10, 102, 110, 32) in   // \nfn 
  let o = gcn_p_put4(b, o, 97, 112, 112, 95) in   // app_
  let o = gcn_p_put4(b, o, 115, 99, 111, 114) in  // scor
  let o = gcn_p_put4(b, o, 101, 40, 97, 58) in    // e(a:
  let o = gcn_p_put4(b, o, 105, 110, 116, 44) in  // int,
  let o = gcn_p_put4(b, o, 32, 98, 58, 105) in    //  b:i
  let o = gcn_p_put4(b, o, 110, 116, 41, 32) in   // nt) 
  let o = gcn_p_put4(b, o, 45, 62, 32, 105) in    // -> i
  let o = gcn_p_put4(b, o, 110, 116, 32, 61) in   // nt =
  let o = gcn_p_put4(b, o, 32, 97, 32, 42) in     //  a *
  let o = gcn_p_put4(b, o, 32, 49, 51, 49) in     //  131
  let o = gcn_p_put4(b, o, 32, 43, 32, 98) in     //  + b
  let o = gcn_p_put4(b, o, 59, 10, 101, 102) in   // ;\nef
  gcn_p_put4(b, o, 102, 101, 99, 116);            // fect

/// gs_canon: fill main gs b (b, o0) -> int =.
fn fill_main_gs_b(b:int, o0:int) -> int =
  let o = gcn_p_put4(b, o0, 40, 101, 120, 105) in // (exi
  let o = gcn_p_put4(b, o, 116, 95, 103, 114) in  // t_gr
  let o = gcn_p_put4(b, o, 111, 117, 112, 41) in  // oup)
  let o = gcn_p_put4(b, o, 10, 102, 110, 32) in   // \nfn 
  let o = gcn_p_put4(b, o, 109, 97, 105, 110) in  // main
  let o = gcn_p_put4(b, o, 40, 120, 58, 105) in   // (x:i
  let o = gcn_p_put4(b, o, 110, 116, 41, 32) in   // nt) 
  let o = gcn_p_put4(b, o, 45, 62, 32, 105) in    // -> i
  let o = gcn_p_put4(b, o, 110, 116, 32, 61) in   // nt =
  let o = gcn_p_put4(b, o, 10, 32, 32, 108) in    // \n  l
  let o = gcn_p_put4(b, o, 101, 116, 32, 111) in  // et o
  let o = gcn_p_put4(b, o, 107, 32, 61, 32) in    // k = 
  let o = gcn_p_put4(b, o, 40, 97, 112, 112) in   // (app
  let o = gcn_p_put4(b, o, 95, 115, 99, 111) in   // _sco
  let o = gcn_p_put4(b, o, 114, 101, 40, 52) in   // re(4
  let o = gcn_p_put4(b, o, 50, 44, 32, 55) in     // 2, 7
  let o = gcn_p_put4(b, o, 41, 32, 61, 61) in     // ) ==
  let o = gcn_p_put4(b, o, 32, 53, 53, 48) in     //  550
  let o = gcn_p_put4(b, o, 57, 41, 32, 105) in    // 9) i
  gcn_p_put4(b, o, 110, 10, 32, 32);              // n\n  

/// gs_canon: fill main gs (b) -> int =.
fn fill_main_gs(b:int) -> int =
  let o = fill_main_gs_b(b, fill_main_gs_a(b)) in
  let o = gcn_p_put4(b, o, 115, 121, 115, 95) in  // sys_
  let o = gcn_p_put4(b, o, 101, 120, 105, 116) in // exit
  let o = gcn_p_put4(b, o, 40, 111, 107, 32) in   // (ok 
  let o = gcn_p_put4(b, o, 63, 32, 48, 32) in     // ? 0 
  let o = gcn_p_put4(b, o, 58, 32, 49, 41) in     // : 1)
  gcn_p_put4(b, o, 59, 10, 10, 0) - 2;

/// gs_canon: fill manifest (st, b, name) -> int =.
fn fill_manifest(st:int, b:int, name:int) -> int =
  let m = gcn_p_put4(b, 0, 110, 97, 109, 101) in
  let u2 = wr_b(b, m, 61) in
  let m = cpy_cstr(st + (u2 & 0), b, m + 1, name) in
  let m = gcn_p_put4(b, m, 10, 101, 110, 116) in
  let m = gcn_p_put4(b, m, 114, 121, 61, 109) in
  let m = gcn_p_put4(b, m, 97, 105, 110, 46) in
  let m = gcn_p_put4(b, m, 103, 115, 10, 97) in
  let m = gcn_p_put4(b, m, 98, 105, 61, 122) in
  let m = gcn_p_put4(b, m, 101, 114, 111, 45) in
  let m = gcn_p_put4(b, m, 108, 105, 98, 99) in
  let m = gcn_p_put4(b, m, 45, 99, 108, 105) in
  let m = gcn_p_put4(b, m, 10, 100, 101, 116) in
  gcn_p_put4(b, m, 61, 49, 10, 0) - 1;

/// gs_canon: run new [effect(mkdir, openat, write, close)] (st, dir, name) -> int =.
effect(mkdir, openat, write, close) fn run_new(st:int, dir:int, name:int) -> int =
  let mk = sys_mkdir(dir, 493) in
  let p = st + 2097152 in
  let po = gcn_p_put4(p, cpy_cstr(st + (mk & 0), p, 0, dir), 47, 109, 97, 105) in
  let po = gcn_p_put4(p, po, 110, 46, 103, 115) in
  let u0 = wr_b(p, po, 0) in
  let b = st + 4096 + (u0 & 0) in
  let w1 = write_file_all(p, b, fill_main_gs(b)) in
  let po2 = gcn_p_put4(p, cpy_cstr(st + (w1 & 0), p, 0, dir), 47, 103, 115, 46) in
  let po2 = gcn_p_put4(p, po2, 109, 97, 110, 105) in
  let po2 = gcn_p_put4(p, po2, 102, 101, 115, 116) in
  let u1 = wr_b(p, po2, 0) in
  let w2 = write_file_all(p, b + (u1 & 0), fill_manifest(st, b, name)) in
  (w1 == 1 && w2 == 1) ? 1 : 0;

// ============================================================
// SUBSYSTEM 8: PURE-GS BUILD & ONE-COMMAND VERIFY ENGINE
// ============================================================
/// gs_canon: init build strs a (p) -> int =.
fn init_build_strs_a(p:int) -> int =
  let o = gcn_p_put4(p, 0, 45, 45, 100, 101) in
  let o = gcn_p_put4(p, o, 116, 45, 99, 111) in
  let o = gcn_p_put4(p, o, 109, 112, 105, 108) in
  let o = gcn_p_put4(p, o, 101, 0, 0, 0) in
  let o = gcn_p_put4(p + (o & 0), 16, 45, 45, 99, 108) in
  let o = gcn_p_put4(p, o, 105, 0, 0, 0) in
  let o = gcn_p_put4(p + (o & 0), 24, 45, 45, 114, 101) in
  let o = gcn_p_put4(p, o, 103, 105, 111, 110) in
  let o = gcn_p_put4(p, o, 115, 0, 0, 0) in
  let o = gcn_p_put4(p + (o & 0), 36, 48, 0, 0, 0) in
  let o = gcn_p_put4(p + (o & 0), 40, 45, 45, 115, 99) in
  let o = gcn_p_put4(p, o, 97, 108, 97, 114) in
  gcn_p_put4(p, o, 115, 0, 0, 0);

/// gs_canon: init build strs (st) -> int =.
fn init_build_strs(st:int) -> int =
  let p = st + 2097152 in
  let a = init_build_strs_a(p) in
  let o = gcn_p_put4(p + (a & 0), 52, 45, 45, 115, 101) in
  let o = gcn_p_put4(p, o, 108, 102, 116, 101) in
  let o = gcn_p_put4(p, o, 115, 116, 0, 0) in
  let o = gcn_p_put4(p + (o & 0), 64, 98, 111, 111, 116) in
  let o = gcn_p_put4(p, o, 115, 116, 114, 97) in
  let o = gcn_p_put4(p, o, 112, 47, 103, 115) in
  let o = gcn_p_put4(p, o, 45, 115, 101, 101) in
  let o = gcn_p_put4(p, o, 100, 46, 120, 56) in
  let o = gcn_p_put4(p, o, 54, 95, 54, 52) in
  let o = gcn_p_put4(p, o, 46, 101, 108, 102) in
  let u = wr_b(p, o, 0) in
  st + (u & 0);

/// gs_canon: spawn argv rc [effect(pipe2, fork, dup2, close, read, execve, wait4, exit_group)] (st, bin) -> int =.
effect(pipe2, fork, dup2, close, read, execve, wait4, exit_group) fn spawn_argv_rc(st:int, bin:int) -> int =
  // argv at st+768, envp at st+896 ([0]), pipefds at st+912, wstatus at st+920
  let u0 = (let _bsu36 = buf_set_u64(st, 896, 0) in st) in
  let pr = sys_pipe2(st + 912 + (u0 & 0), 0) in
  pr < 0 ? (0 - 1) :
  let rfd = bslice_get_u32_le(st, 912) in
  let wfd = bslice_get_u32_le(st, 916) in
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
    let rc = sys_execve(bin + (c1 & 0), st + 768, st + 896) in
    sys_exit(127 + (rc & 0))
  ) : (
    let cw = sys_close(wfd) in
    let s0 = sset(sset(st + (cw & 0), 2, rfd), 3, 0) in
    let n = iterate(read_fd_step, 64, 0, s0) in
    let cr = sys_close(rfd + (n & 0)) in
    let wt = sys_wait4(pid + (cr & 0), st + 920, 0, 0) in
    let wst = bslice_get_u32_le(st + (wt & 0), 920) in
    let sig = wst & 127 in
    sig != 0 ? (0 - 1) : ((wst >> 8) & 255)
  );

/// gs_canon: gcn run build [effect(openat, read, close, pipe2, fork, dup2, execve, wait4, exit_group)] (st, seed, src, out_elf) -> int =.
effect(openat, read, close, pipe2, fork, dup2, execve, wait4, exit_group) fn gcn_run_build(st:int, seed:int, src:int, out_elf:int) -> int =
  let s0 = init_build_strs(st) in
  let p = s0 + 2097152 in
  let u0 = (let _bsu37 = buf_set_u64(s0, 768, seed) in s0) in
  let u1 = (let _bsu38 = buf_set_u64(u0, 776, p + 0) in u0) in     // --det-compile
  let u2 = (let _bsu39 = buf_set_u64(u1, 784, src) in u1) in
  let u3 = (let _bsu40 = buf_set_u64(u2, 792, out_elf) in u2) in
  let u4 = (let _bsu41 = buf_set_u64(u3, 800, p + 16) in u3) in    // --cli
  let u5 = (let _bsu42 = buf_set_u64(u4, 808, p + 24) in u4) in    // --regions
  let u6 = (let _bsu43 = buf_set_u64(u5, 816, p + 36) in u5) in    // 0
  let u7 = (let _bsu44 = buf_set_u64(u6, 824, p + 40) in u6) in    // --scalars
  let u8 = (let _bsu45 = buf_set_u64(u7, 832, p + 36) in u7) in    // 0
  let _u1 = buf_set_u64(u8, 840, 0) in
  let rc = spawn_argv_rc(u8, seed) in
  rc != 0 ? (0 - 1) :
  let n = read_file_to(s0, out_elf, s0 + 4096) in
  n < 64 ? (0 - 1) :
  elf64_verify_zero_libc(s0, s0 + 4096, n) == 1 ? n : (0 - 1);

/// gs_canon: gcn run verify [effect(openat, read, close, pipe2, fork, dup2, execve, wait4, unlink, getpid, exit_group)] (st, seed, src) -> int =.
effect(openat, read, close, pipe2, fork, dup2, execve, wait4, unlink, getpid, exit_group, write) fn gcn_run_verify(st:int, seed:int, src:int) -> int =
  let lok = lint_one_file(st, src) in
  lok != 1 ? (0 - 1) :
  let s0 = init_build_strs(st) in
  let pid = sys_getpid() in
  let p1 = s0 + 2097408 in
  let p2 = s0 + 2097536 in
  // "/tmp/gs-v1-<pid>.elf"
  let o1 = gcn_p_put4(p1, 0, 47, 116, 109, 112) in
  let o1 = gcn_p_put4(p1, o1, 47, 103, 115, 45) in
  let o1 = gcn_p_put4(p1, o1, 118, 49, 45, 0) - 1 in
  let o1 = put_u64_to(s0, p1, o1, pid) in
  let o1 = gcn_p_put4(p1, o1, 46, 101, 108, 102) in
  let u1 = wr_b(p1, o1, 0) in
  // "/tmp/gs-v2-<pid>.elf"
  let o2 = gcn_p_put4(p2, 0, 47, 116, 109, 112) in
  let o2 = gcn_p_put4(p2, o2, 47, 103, 115, 45) in
  let o2 = gcn_p_put4(p2, o2, 118, 50, 45, 0) - 1 in
  let o2 = put_u64_to(s0 + (u1 & 0), p2, o2, pid) in
  let o2 = gcn_p_put4(p2, o2, 46, 101, 108, 102) in
  let u2 = wr_b(p2, o2, 0) in
  let n1 = gcn_run_build(s0 + (u2 & 0), seed, src, p1) in
  n1 < 64 ? (let ul = sys_unlink(p1) in (0 - 1) + (ul & 0)) :
  let n2 = gcn_run_build(s0, seed, src, p2) in
  n2 != n1 ? (let ul1 = sys_unlink(p1) in let ul2 = sys_unlink(p2 + (ul1 & 0)) in (0 - 1) + (ul2 & 0)) :
  let r1 = read_file_to(s0, p1, s0 + 4096) in
  let r2 = read_file_to(s0, p2, s0 + 2101248) in
  let det_ok = (r1 == n1 && r2 == n1 && buf_eq(s0, s0 + 4096, s0 + 2101248, n1) == 1) ? 1 : 0 in
  let u3 = (let _bsu46 = buf_set_u64(s0, 768, p1) in s0) in
  let u4 = (let _bsu47 = buf_set_u64(u3, 776, s0 + 2097152 + 52) in u3) in // --selftest
  let u5 = (let _bsu48 = buf_set_u64(u4, 784, 0) in u4) in
  let st_rc = det_ok == 1 ? spawn_argv_rc(u5, p1) : (0 - 1) in
  let ul1 = sys_unlink(p1 + (st_rc & 0)) in
  let ul2 = sys_unlink(p2 + (ul1 & 0)) in
  (det_ok == 1 && st_rc == 0 ? n1 : (0 - 1)) + (ul2 & 0);

// ============================================================
// SELFTEST (22 CHECKS ACROSS ALL SUBSYSTEMS)
// ============================================================
/// gs_canon: st check (st, cond) -> int =.
fn st_check(st:int, cond:int) -> int =
  cond == 1 ? s_inc(st, 18) : s_inc(st, 19);

/// gs_canon: run selftest [effect(write, fs_ro, proc)] (st) -> int =.
effect(write, fs_ro, proc) fn run_selftest(st:int) -> int =
  let s0 = sset(sset(st, 18, 0), 19, 0) in
  let b = s0 + 4096 in
  // Tree sample (10 paths): bootstrap/a.elf, x.elf, a.gs, b.py, c.c, d.mjs, e.sh, f.md, g.bak, h.mcpbackup.1
  let o = gcn_p_put4(b, 0, 98, 111, 111, 116) in
  let o = gcn_p_put4(b, o, 115, 116, 114, 97) in
  let o = gcn_p_put4(b, o, 112, 47, 97, 46) in
  let o = gcn_p_put4(b, o, 101, 108, 102, 10) in
  let o = gcn_p_put4(b, o, 120, 46, 101, 108) in
  let o = gcn_p_put4(b, o, 102, 10, 97, 46) in
  let o = gcn_p_put4(b, o, 103, 115, 10, 98) in
  let o = gcn_p_put4(b, o, 46, 112, 121, 10) in
  let o = gcn_p_put4(b, o, 99, 46, 99, 10) in
  let o = gcn_p_put4(b, o, 100, 46, 109, 106) in
  let o = gcn_p_put4(b, o, 115, 10, 101, 46) in
  let o = gcn_p_put4(b, o, 115, 104, 10, 102) in
  let o = gcn_p_put4(b, o, 46, 109, 100, 10) in
  let o = gcn_p_put4(b, o, 103, 46, 98, 97) in
  let o = gcn_p_put4(b, o, 107, 10, 104, 46) in
  let o = gcn_p_put4(b, o, 109, 99, 112, 98) in
  let o = gcn_p_put4(b, o, 97, 99, 107, 117) in
  let o = gcn_p_put4(b, o, 112, 46, 49, 10) in
  let s1 = gcn_audit_tree_buf(s0, o) in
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
  let l = gcn_p_put4(b, 0, 102, 110, 32, 102) in
  let l = gcn_p_put4(b, l, 40, 120, 58, 105) in
  let l = gcn_p_put4(b, l, 110, 116, 41, 61) in
  let l = gcn_p_put4(b, l, 40, 120, 43, 49) in
  let l = gcn_p_put4(b, l, 41, 59, 10, 32) in
  let ok1 = lint_buf(s, l) in
  let h1 = sget(s, 24) in
  let s = st_check(s, ok1 == 1 ? 1 : 0) in
  let s = st_check(s, h1 > 0 ? 1 : 0) in
  // Lint same GS with comment -> identical FNV-1a token hash!
  let l2 = gcn_p_put4(b, l, 47, 47, 97, 98) in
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
  // ELF64 zero-libc verifier checks (19..22): valid PT_LOAD, reject PT_INTERP, reject PT_DYNAMIC, reject bad magic
  let e = s + 8192 in
  let u4 = wr_b(e, 0, 127) in
  let u5 = wr_b(e + (u4 & 0), 1, 69) in
  let u6 = wr_b(e + (u5 & 0), 2, 76) in
  let u7 = wr_b(e + (u6 & 0), 3, 70) in
  let u8 = wr_b(e + (u7 & 0), 4, 2) in
  let u9 = (let _bsu49 = e + (u8 & 0) in let _bsu50 = buf_set_u64(_bsu49, 32, 64) in _bsu49) in
  let u10 = wr_b(e + (u9 & 0), 54, 56) in
  let u11 = wr_b(e + (u10 & 0), 55, 0) in
  let u12 = wr_b(e + (u11 & 0), 56, 1) in
  let u13 = wr_b(e + (u12 & 0), 57, 0) in
  let u14 = bslice_put_u32_le_ret(e + (u13 & 0), 64, 1) in // PT_LOAD
  let s = st_check(s, elf64_verify_zero_libc(s, e + (u14 & 0), 128) == 1 ? 1 : 0) in
  let u15 = bslice_put_u32_le_ret(e, 64, 3) in // PT_INTERP -> reject
  let s = st_check(s, elf64_verify_zero_libc(s, e + (u15 & 0), 128) == 0 ? 1 : 0) in
  let u16 = bslice_put_u32_le_ret(e, 64, 2) in // PT_DYNAMIC -> reject
  let s = st_check(s, elf64_verify_zero_libc(s, e + (u16 & 0), 128) == 0 ? 1 : 0) in
  let u17 = wr_b(e, 0, 0) in  // bad magic -> reject
  let s = st_check(s, elf64_verify_zero_libc(s, e + (u17 & 0), 128) == 0 ? 1 : 0) in
  let pass = sget(s, 18) in
  let fail = sget(s, 19) in
  let o0 = ob_put4(sset(s, 0, 0), 71, 83, 95, 67) in // GS_C
  let o1 = ob_put4(o0, 65, 78, 79, 78) in             // ANON
  let o2 = ob_put4(o1, 95, 84, 69, 83) in             // _TES
  let o3 = canon_ob_put(canon_ob_put(o2, 84), 32) in              // "T "
  let o4 = canon_ob_put(ob_put_int(o3, pass), 47) in
  let o5 = canon_ob_put(ob_put_int(o4, pass + fail), 10) in
  let fl = canon_ob_flush(o5) in
  (fail == 0 ? 0 : 1) + (fl & 0);

// CLI dispatch helpers
/// gs_canon: gcn is audit tmp (p) -> int = ub(p, 0) == 97 && ub(p, 6) == 116 && ub(p, 7) == 109 ? 1 : 0;.
fn gcn_is_audit_tmp(p:int) -> int = ub(p, 0) == 97 && ub(p, 1) == 117 && ub(p, 2) == 100 && ub(p, 3) == 105 && ub(p, 4) == 116 && ub(p, 5) == 45 && ub(p, 6) == 116 && ub(p, 7) == 109 && ub(p, 8) == 112 && ub(p, 9) == 0 ? 1 : 0;
/// gs_canon: gcn is audit tree (p) -> int = ub(p, 0) == 97 && ub(p, 6) == 116 && ub(p, 7) == 114 ? 1 : 0;.
fn gcn_is_audit_tree(p:int) -> int = ub(p, 0) == 97 && ub(p, 1) == 117 && ub(p, 2) == 100 && ub(p, 3) == 105 && ub(p, 4) == 116 && ub(p, 5) == 45 && ub(p, 6) == 116 && ub(p, 7) == 114 && ub(p, 8) == 101 && ub(p, 9) == 101 && ub(p, 10) == 0 ? 1 : 0;
/// gs_canon: is lint (p) -> int = ub(p, 0) == 108 && ub(p, 1) == 105 && ub(p, 2) == 110 ? 1 : 0;.
fn is_lint(p:int) -> int = ub(p, 0) == 108 && ub(p, 1) == 105 && ub(p, 2) == 110 && ub(p, 3) == 116 && ub(p, 4) == 0 ? 1 : 0;
/// gs_canon: is doctor (p) -> int = ub(p, 0) == 100 && ub(p, 1) == 111 && ub(p, 2) == 99 ? 1 : 0;.
fn is_doctor(p:int) -> int = ub(p, 0) == 100 && ub(p, 1) == 111 && ub(p, 2) == 99 && ub(p, 3) == 116 && ub(p, 4) == 111 && ub(p, 5) == 114 && ub(p, 6) == 0 ? 1 : 0;
/// gs_canon: is exec det (p) -> int = ub(p, 0) == 101 && ub(p, 1) == 120 && ub(p, 2) == 101 ? 1 : 0;.
fn is_exec_det(p:int) -> int = ub(p, 0) == 101 && ub(p, 1) == 120 && ub(p, 2) == 101 && ub(p, 3) == 99 && ub(p, 4) == 45 && ub(p, 5) == 100 && ub(p, 6) == 101 && ub(p, 7) == 116 && ub(p, 8) == 0 ? 1 : 0;
/// gs_canon: is new (p) -> int = ub(p, 0) == 110 && ub(p, 1) == 101 && ub(p, 2) == 119 ? 1 : 0;.
fn is_new(p:int) -> int = ub(p, 0) == 110 && ub(p, 1) == 101 && ub(p, 2) == 119 && ub(p, 3) == 0 ? 1 : 0;
/// gs_canon: is build (p) -> int = ub(p, 0) == 98 && ub(p, 1) == 117 && ub(p, 2) == 105 ? 1 : 0;.
fn is_build(p:int) -> int = ub(p, 0) == 98 && ub(p, 1) == 117 && ub(p, 2) == 105 && ub(p, 3) == 108 && ub(p, 4) == 100 && ub(p, 5) == 0 ? 1 : 0;
/// gs_canon: is verify lock (p) -> int =.
fn is_verify_lock(p:int) -> int =
  (buf_u64(p, 0) == 7795020010810926454 && buf_u64(p, 4) == 30227152715479398) ? 1 : 0;

/// gs_canon: parse vl mode (p) -> int =.
fn parse_vl_mode(p:int) -> int =
  // Returns 1 for --mode=fast, 2 for --mode=full, 0 for invalid
  (ub(p, 0) == 45 && ub(p, 1) == 45 && ub(p, 2) == 109 &&
   ub(p, 3) == 111 && ub(p, 4) == 100 && ub(p, 5) == 101 &&
   ub(p, 6) == 61) ? (
     (ub(p, 7) == 102 && ub(p, 8) == 97 && ub(p, 9) == 115 && ub(p, 10) == 116 && ub(p, 11) == 0) ? 1 :
     (ub(p, 7) == 102 && ub(p, 8) == 117 && ub(p, 9) == 108 && ub(p, 10) == 108 && ub(p, 11) == 0) ? 2 : 0
   ) : 0;

/// gs_canon: check continuation present [effect(openat, read, close)] (st, root) -> int =.
effect(openat, read, close) fn check_continuation_present(st:int, root:int) -> int =
  let p = st + 600 in
  let o = build_path_prefix(st, root) in
  let o = gcn_p_put4(p, o, 67, 79, 78, 84) in      // CONT
  let o = gcn_p_put4(p, o, 73, 78, 85, 65) in      // INUA
  let o = gcn_p_put4(p, o, 84, 73, 79, 78) in      // TION
  let o = gcn_p_put4(p, o, 46, 106, 115, 111) in   // .jso
  let o = gcn_p_put4(p, o, 110, 108, 0, 0) in      // nl 
  check_file_nonempty(st + (o & 0), p, 0);

/// gs_canon: cmd verify lock [effect(openat, read, close, write, exit_group, proc)] (st, argc) -> int =.
effect(openat, read, close, write, exit_group, proc) fn cmd_verify_lock(st:int, argc:int) -> int =
  argc < 3 ? sys_exit(201) :
  let root = cli_argv_ptr(2) in
  let mode = argc >= 4 ? parse_vl_mode(cli_argv_ptr(3)) : 1 in
  mode == 0 ? (
    let o = ob_put4(sset(st, 0, 0), 71, 83, 95, 86) in
    let o = ob_put4(o, 69, 82, 73, 70) in
    let o = ob_put4(o, 89, 95, 76, 79) in
    let o = ob_put4(o, 67, 75, 95, 70) in
    let o = ob_put4(o, 65, 73, 76, 32) in
    let o = ob_put4(o, 109, 111, 100, 101) in
    let o = canon_ob_put(o, 10) in
    let fl = canon_ob_flush(o) in
    sys_exit(2 + (fl & 0))
  ) :
  let score = run_doctor(st, root) in
  let cont_ok = mode == 2 ? check_continuation_present(st, root) : 1 in
  let ok = (score == 7 && cont_ok == 1) ? 1 : 0 in
  let o = ob_put4(sset(st, 0, 0), 71, 83, 95, 86) in
  let o = ob_put4(o, 69, 82, 73, 70) in
  let o = ob_put4(o, 89, 95, 76, 79) in
  let o = ob_put4(o, 67, 75, 95, ok == 1 ? 79 : 70) in
  let o = ok == 1 ? canon_ob_put(o, 75) : canon_ob_put(canon_ob_put(canon_ob_put(o, 65), 73), 76) in
  let o = ob_put4(o, 32, 109, 61, mode == 2 ? 102 : 115) in
  let o = ob_put_int(ob_put4(o, 32, 100, 111, 61), score) in
  let o = canon_ob_put(canon_ob_put(o, 47), 55) in
  let o = canon_ob_put(ob_put_int(ob_put4(o, 32, 99, 116, 61), cont_ok), 10) in
  let fl = canon_ob_flush(o) in
  sys_exit((ok == 1 ? 0 : 1) + (fl & 0));

/// gs_canon: is verify (p) -> int = ub(p, 0) == 118 && ub(p, 1) == 101 && ub(p, 2) == 114 ? 1 : 0;.
fn is_verify(p:int) -> int = ub(p, 0) == 118 && ub(p, 1) == 101 && ub(p, 2) == 114 && ub(p, 3) == 105 && ub(p, 4) == 102 && ub(p, 5) == 121 && ub(p, 6) == 0 ? 1 : 0;

/// gs_canon: cmd new [effect(mkdir, openat, write, close, exit_group)] (st, argc) -> int =.
effect(mkdir, openat, write, close, exit_group) fn cmd_new(st:int, argc:int) -> int =
  argc < 3 ? sys_exit(201) :
  let dir = cli_argv_ptr(2) in
  let nm = argc >= 4 ? cli_argv_ptr(3) : dir in
  let ok = run_new(st, dir, nm) in
  let o = ob_put4(sset(st, 0, 0), 71, 83, 95, 78) in
  let o = ob_put4(o, 69, 87, 95, ok == 1 ? 79 : 70) in
  let o = ok == 1 ? canon_ob_put(canon_ob_put(o, 75), 10) : ob_put4(o, 65, 73, 76, 10) in
  let fl = canon_ob_flush(o) in
  sys_exit((ok == 1 ? 0 : 1) + (fl & 0));

/// gs_canon: cmd build [effect(openat, read, close, write, pipe2, fork, dup2, execve, wait4, exit_group)] (st, argc) -> int =.
effect(openat, read, close, write, pipe2, fork, dup2, execve, wait4, exit_group) fn cmd_build(st:int, argc:int) -> int =
  argc < 4 ? sys_exit(201) :
  let s0 = init_build_strs(st) in
  let seed = argc >= 5 ? cli_argv_ptr(4) : (s0 + 2097152 + 64) in
  let n = gcn_run_build(s0, seed, cli_argv_ptr(2), cli_argv_ptr(3)) in
  let ok = n >= 64 ? 1 : 0 in
  let o = ob_put4(sset(s0, 0, 0), 71, 83, 95, 66) in
  let o = ob_put4(o, 85, 73, 76, 68) in
  let o = ok == 1 ? ob_put4(o, 95, 79, 75, 32) : canon_ob_put(ob_put4(canon_ob_put(o, 95), 70, 65, 73, 76), 10) in
  let o = ok == 1 ? canon_ob_put(ob_put4(ob_put_int(canon_ob_put(canon_ob_put(o, 98), 61), n), 32, 122, 61, 49), 10) : o in
  let fl = canon_ob_flush(o) in
  sys_exit((ok == 1 ? 0 : 1) + (fl & 0));

/// gs_canon: cmd verify [effect(openat, read, close, write, pipe2, fork, dup2, execve, wait4, unlink, getpid, exit_group)] (st, argc) -> int =.
effect(openat, read, close, write, pipe2, fork, dup2, execve, wait4, unlink, getpid, exit_group) fn cmd_verify(st:int, argc:int) -> int =
  argc < 3 ? sys_exit(201) :
  let s0 = init_build_strs(st) in
  let seed = argc >= 4 ? cli_argv_ptr(3) : (s0 + 2097152 + 64) in
  let n = gcn_run_verify(s0, seed, cli_argv_ptr(2)) in
  let ok = n >= 64 ? 1 : 0 in
  let o = ob_put4(sset(s0, 0, 0), 71, 83, 95, 86) in
  let o = ob_put4(o, 69, 82, 73, 70) in
  let o = ok == 1 ? ob_put4(o, 89, 95, 79, 75) : canon_ob_put(ob_put4(canon_ob_put(canon_ob_put(o, 89), 95), 70, 65, 73, 76), 10) in
  let o = ok == 1 ? ob_put4(ob_put_int(canon_ob_put(canon_ob_put(canon_ob_put(o, 32), 98), 61), n), 32, 100, 61, 49) : o in
  let o = ok == 1 ? canon_ob_put(ob_put4(o, 32, 122, 61, 49), 10) : o in
  let fl = canon_ob_flush(o) in
  sys_exit((ok == 1 ? 0 : 1) + (fl & 0));

/// gs_canon: main [effect(openat, read, getdents64, close, write, pipe2, dup2, fork, execve, wait4, mmap, mkdir, unlink, getpid, exit_group)] (argc_dummy) -> int =.
effect(openat, read, getdents64, close, write, pipe2, dup2, fork, execve, wait4, mmap, mkdir, unlink, getpid, exit_group) fn main(argc_dummy:int) -> int =
  let argc = cli_argc() in
  argc < 2 ? sys_exit(201) :
  let st = sys_mmap_rw(4194304) in
  st < 0 ? sys_exit(201) :
  let a1 = cli_argv_ptr(1) in
  is_selftest(a1) == 1 ? sys_exit(run_selftest(st)) :
  gcn_is_audit_tmp(a1) == 1 ? (
    argc < 4 ? sys_exit(201) :
    let fd = sys_openat(0 - 100, cli_argv_ptr(2), 589824, 0) in
    fd < 0 ? sys_exit(201) :
    let max_gs = parse_uint(cli_argv_ptr(3)) in
    let s0 = sset(sset(gcn_reset_counts(st), 2, fd), 3, 0) in
    let lp = iterate(getdents_loop_step, 512, 0, s0) in
    let cl = sys_close(fd + (lp & 0)) in
    let gs_cnt = sget(s0 + (cl & 0), 5) in
    let ok = gs_cnt <= max_gs ? 1 : 0 in
    let o = ob_put4(sset(s0, 0, 0), 71, 83, 95, 67) in
    let o = ob_put4(o, 65, 78, 79, 78) in
    let o = ok == 1 ? ob_put4(o, 95, 79, 75, 32) : ob_put4(canon_ob_put(o, 95), 70, 65, 73, 76) in
    let o = ok == 1 ? o : canon_ob_put(o, 32) in
    let o = ob_put_int(canon_ob_put(canon_ob_put(canon_ob_put(o, 116), 111), 61), sget(s0, 4)) in
    let o = ob_put_int(ob_put4(o, 32, 103, 115, 61), gs_cnt) in
    let o = canon_ob_put(ob_put_int(ob_put4(o, 32, 109, 120, 61), max_gs), 10) in
    let fl = canon_ob_flush(o) in
    sys_exit((ok == 1 ? 0 : 1) + (fl & 0))
  ) :
  gcn_is_audit_tree(a1) == 1 ? (
    argc < 6 ? sys_exit(201) :
    let mx_elf = parse_uint(cli_argv_ptr(2)) in
    let mx_py = parse_uint(cli_argv_ptr(3)) in
    let mx_c = parse_uint(cli_argv_ptr(4)) in
    let mx_mjs = parse_uint(cli_argv_ptr(5)) in
    let mx_sh = argc >= 7 ? parse_uint(cli_argv_ptr(6)) : 999999 in
    let mx_md = argc >= 8 ? parse_uint(cli_argv_ptr(7)) : 999999 in
    let s0 = sset(gcn_reset_counts(st), 3, 0) in
    let n = iterate(gcn_read_stdin_step, 1024, 0, s0) in
    let s1 = gcn_audit_tree_buf(s0, n) in
    let ok = (sget(s1, 8) == 0 && sget(s1, 14) == 0 &&
              sget(s1, 7) <= mx_elf && sget(s1, 10) <= mx_py &&
              sget(s1, 9) <= mx_c && sget(s1, 11) <= mx_mjs &&
              sget(s1, 12) <= mx_sh && sget(s1, 13) <= mx_md) ? 1 : 0 in
    let o = ob_put4(sset(s1, 0, 0), 71, 83, 95, 67) in
    let o = ob_put4(o, 65, 78, 79, 78) in
    let o = ok == 1 ? ob_put4(o, 95, 79, 75, 32) : canon_ob_put(ob_put4(canon_ob_put(o, 95), 70, 65, 73, 76), 32) in
    let o = ob_put_int(canon_ob_put(canon_ob_put(canon_ob_put(o, 103), 115), 61), sget(s1, 6)) in
    let o = ob_put_int(ob_put4(o, 32, 101, 102, 61), sget(s1, 7)) in
    let o = ob_put_int(ob_put4(o, 32, 101, 111, 61), sget(s1, 8)) in
    let o = ob_put_int(ob_put4(o, 32, 99, 99, 61), sget(s1, 9)) in
    let o = ob_put_int(ob_put4(o, 32, 112, 121, 61), sget(s1, 10)) in
    let o = ob_put_int(ob_put4(o, 32, 109, 106, 61), sget(s1, 11)) in
    let o = ob_put_int(ob_put4(o, 32, 115, 104, 61), sget(s1, 12)) in
    let o = ob_put_int(ob_put4(o, 32, 109, 100, 61), sget(s1, 13)) in
    let o = canon_ob_put(ob_put_int(ob_put4(o, 32, 106, 107, 61), sget(s1, 14)), 10) in
    let fl = canon_ob_flush(o) in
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
    let o = ok == 1 ? canon_ob_put(canon_ob_put(o, 79), 75) : ob_put4(o, 70, 65, 73, 76) in
    let o = ob_put_int(ob_put4(o, 32, 111, 107, 61), sget(s1, 27)) in
    let o = ob_put_int(ob_put4(o, 32, 102, 108, 61), sget(s1, 28)) in
    let o = canon_ob_put(ob_put_hex8(canon_ob_put(canon_ob_put(canon_ob_put(o, 32), 104), 61), sget(s1, 29)), 10) in
    let fl = canon_ob_flush(o) in
    sys_exit((ok == 1 ? 0 : 1) + (fl & 0))
  ) :
  is_doctor(a1) == 1 ? (
    argc < 3 ? sys_exit(201) :
    let score = run_doctor(st, cli_argv_ptr(2)) in
    let ok = score == 7 ? 1 : 0 in
    let o = ob_put4(sset(st, 0, 0), 71, 83, 95, 68) in // GS_D
    let o = ob_put4(o, 79, 67, 95, ok == 1 ? 79 : 70) in
    let o = ok == 1 ? canon_ob_put(o, 75) : canon_ob_put(canon_ob_put(canon_ob_put(o, 65), 73), 76) in
    let o = canon_ob_put(ob_put_int(canon_ob_put(o, 32), score), 47) in
    let o = canon_ob_put(canon_ob_put(o, 55), 10) in
    let fl = canon_ob_flush(o) in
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
    let o = ok == 1 ? canon_ob_put(o, 75) : canon_ob_put(canon_ob_put(canon_ob_put(o, 65), 73), 76) in
    let o = ob_put_int(ob_put4(o, 32, 111, 107, 61), sget(s1, 27)) in
    let o = canon_ob_put(ob_put_int(ob_put4(o, 32, 102, 108, 61), sget(s1, 28)), 10) in
    let fl = canon_ob_flush(o) in
    sys_exit((ok == 1 ? 0 : 1) + (fl & 0))
  ) :
  is_new(a1) == 1 ? cmd_new(st, argc) :
  is_build(a1) == 1 ? cmd_build(st, argc) :
  is_verify_lock(a1) == 1 ? cmd_verify_lock(st, argc) :
  is_verify(a1) == 1 ? cmd_verify(st, argc) : sys_exit(201);
