// tools/gs-hook/gs_pre_commit_fast.gs
// Zero-Libc Pure-GS Pre-Commit Fast Gate (<0.5ms, env -i PATH="")
// Reads NUL-or-newline-delimited staged paths from stdin (up to 64 KiB) and enforces:
//   1. FOREIGN-LANG FREEZE: rejects .py .sh .mjs .js .ts .c .h .bak
//   2. ELF-ZERO-NEW: rejects .elf outside bootstrap/
//   3. SHA256SUMS-MORATORIUM: rejects SHA256SUMS outside bootstrap/stages/SHA256SUMS
//   4. STD-GATE-MORATORIUM: rejects new *_gate.gs / *_soak.gs / *_e2e.gs inside std/
//   5. PARTS-DIR-MORATORIUM: rejects any new/modified path containing "-parts/"
// Returns 0 on PASS, 1 on any policy violation (prints violating line to stderr).

/// Reads an unsigned byte from buffer b at offset o.
effect(mmap) fn pc_ub(b:int, o:int) -> int = buf_byte(b, o) & 255;
/// Writes the low 8 bits of v into buffer b at offset o.
effect(mmap) fn pc_sb(b:int, o:int, v:int) -> int = buf_set_byte(b, o, v & 255);

/// Writes a little-endian 64-bit integer v into buffer b at offset o.
effect(mmap) fn pc_put64(b:int, o:int, v:int) -> int =
  let a = pc_sb(b, o, v & 255) + pc_sb(b, o + 1, (v >> 8) & 255) + pc_sb(b, o + 2, (v >> 16) & 255) + pc_sb(b, o + 3, (v >> 24) & 255) in
  let c = pc_sb(b, o + 4, (v >> 32) & 255) + pc_sb(b, o + 5, (v >> 40) & 255) + pc_sb(b, o + 6, (v >> 48) & 255) + pc_sb(b, o + 7, (v >> 56) & 255) in
  (a + c) & 0;

/// Reads a little-endian 64-bit integer from buffer b at offset o.
effect(mmap) fn pc_get64(b:int, o:int) -> int =
  pc_ub(b, o) | (pc_ub(b, o + 1) << 8) | (pc_ub(b, o + 2) << 16) | (pc_ub(b, o + 3) << 24) |
  (pc_ub(b, o + 4) << 32) | (pc_ub(b, o + 5) << 40) | (pc_ub(b, o + 6) << 48) | (pc_ub(b, o + 7) << 56);

/// Returns 1 if buffer slice ending at e matches 2-byte suffix (a, c).
effect(mmap) fn pc_ends2(b:int, e:int, a:int, c:int) -> int =
  e >= 2 && pc_ub(b, e - 2) == a && pc_ub(b, e - 1) == c ? 1 : 0;

/// Returns 1 if buffer slice ending at e matches 3-byte suffix (a, c, d).
effect(mmap) fn pc_ends3(b:int, e:int, a:int, c:int, d:int) -> int =
  e >= 3 && pc_ub(b, e - 3) == a && pc_ub(b, e - 2) == c && pc_ub(b, e - 1) == d ? 1 : 0;

/// Returns 1 if buffer slice ending at e matches 4-byte suffix (a, c, d, f).
effect(mmap) fn pc_ends4(b:int, e:int, a:int, c:int, d:int, f:int) -> int =
  e >= 4 && pc_ub(b, e - 4) == a && pc_ub(b, e - 3) == c && pc_ub(b, e - 2) == d && pc_ub(b, e - 1) == f ? 1 : 0;

/// Returns 1 if path slice [s, e) starts with 'bootstrap/'.
effect(mmap) fn pc_starts_bootstrap(b:int, s:int, e:int) -> int =
  (e - s) >= 10 &&
  pc_ub(b, s) == 98 && pc_ub(b, s + 1) == 111 && pc_ub(b, s + 2) == 111 &&
  pc_ub(b, s + 3) == 116 && pc_ub(b, s + 4) == 115 && pc_ub(b, s + 5) == 116 &&
  pc_ub(b, s + 6) == 114 && pc_ub(b, s + 7) == 97 && pc_ub(b, s + 8) == 112 &&
  pc_ub(b, s + 9) == 47 ? 1 : 0;

/// Returns 1 if path slice [s, e) starts with 'std/'.
effect(mmap) fn pc_starts_std(b:int, s:int, e:int) -> int =
  (e - s) >= 4 &&
  pc_ub(b, s) == 115 && pc_ub(b, s + 1) == 116 && pc_ub(b, s + 2) == 100 && pc_ub(b, s + 3) == 47 ? 1 : 0;

/// Returns 1 if path slice [s, e) matches a SHA256SUMS manifest file.
effect(mmap) fn pc_is_sha256sums(b:int, s:int, e:int) -> int =
  (e - s) >= 10 &&
  pc_ub(b, e - 10) == 83 && pc_ub(b, e - 9) == 72 && pc_ub(b, e - 8) == 65 &&
  pc_ub(b, e - 7) == 50 && pc_ub(b, e - 6) == 53 && pc_ub(b, e - 5) == 54 &&
  pc_ub(b, e - 4) == 83 && pc_ub(b, e - 3) == 85 && pc_ub(b, e - 2) == 77 &&
  pc_ub(b, e - 1) == 83 ? 1 : 0;

/// Returns 1 if path slice [s, e) is a std gate .gs file.
effect(mmap) fn pc_is_std_gate_gs(b:int, s:int, e:int) -> int =
  pc_starts_std(b, s, e) == 0 ? 0 :
  (e - s) < 12 ? 0 :
  pc_ends3(b, e, 46, 103, 115) == 0 ? 0 : (
    (pc_ub(b, e - 8) == 95 && pc_ub(b, e - 7) == 103 && pc_ub(b, e - 6) == 97 && pc_ub(b, e - 5) == 116 && pc_ub(b, e - 4) == 101) ||
    (pc_ub(b, e - 8) == 95 && pc_ub(b, e - 7) == 115 && pc_ub(b, e - 6) == 111 && pc_ub(b, e - 5) == 97 && pc_ub(b, e - 4) == 107) ||
    (pc_ub(b, e - 7) == 95 && pc_ub(b, e - 6) == 101 && pc_ub(b, e - 5) == 50 && pc_ub(b, e - 4) == 101)
  ) ? 1 : 0;

// Scan line for "-parts/" (45 112 97 114 116 115 47)
/// Checks one byte offset for a '/parts/' directory segment.
effect(mmap) fn pc_parts_step(acc:int, i:int, b:int) -> int =
  acc == 1 ? 1 : (
    pc_ub(b, i) == 45 && pc_ub(b, i + 1) == 112 && pc_ub(b, i + 2) == 97 &&
    pc_ub(b, i + 3) == 114 && pc_ub(b, i + 4) == 116 && pc_ub(b, i + 5) == 115 &&
    pc_ub(b, i + 6) == 47 ? 1 : 0
  );

/// Returns 1 if path slice [s, e) contains a '/parts/' segment.
effect(mmap) fn pc_has_parts_dir(b:int, s:int, e:int) -> int =
  (e - s) < 7 ? 0 : iterate(pc_parts_step, (e - s) - 6, 0, b + s);

/// Validates one staged file path line against pre-commit policy.
effect(mmap) fn pc_check_line(b:int, s:int, e:int) -> int =
  e <= s ? 0 :
  (pc_ends3(b, e, 46, 112, 121) == 1 || pc_ends3(b, e, 46, 115, 104) == 1 ||
   pc_ends3(b, e, 46, 106, 115) == 1 || pc_ends3(b, e, 46, 116, 115) == 1) ? 1 :
  (pc_ends2(b, e, 46, 99) == 1 || pc_ends2(b, e, 46, 104) == 1) ? 1 :
  (pc_ends4(b, e, 46, 109, 106, 115) == 1 || pc_ends4(b, e, 46, 98, 97, 107) == 1) ? 1 :
  (pc_ends4(b, e, 46, 101, 108, 102) == 1 && pc_starts_bootstrap(b, s, e) == 0) ? 2 :
  (pc_is_sha256sums(b, s, e) == 1 && pc_starts_bootstrap(b, s, e) == 0) ? 3 :
  pc_is_std_gate_gs(b, s, e) == 1 ? 4 :
  pc_has_parts_dir(b, s, e) == 1 ? 5 : 0;

/// Scans one line boundary from staged-paths input buffer.
effect(mmap, write) fn pc_scan_step(st:int, i:int, buf:int) -> int =
  let n = pc_get64(st, 0) in
  let lstart = pc_get64(st, 8) in
  let c = i < n ? pc_ub(buf, i) : 10 in
  (c == 10 || c == 0) ? (
    let lend = (i > lstart && pc_ub(buf, i - 1) == 13) ? (i - 1) : i in
    let bad = pc_check_line(buf, lstart, lend) in
    let w = bad != 0 ? (
      let w0 = sys_write(2, buf + lstart, lend - lstart) in
      let u_nl = pc_sb(st, 64, 10) in
      let w1 = sys_write(2, st + 64, 1 + (u_nl & 0)) in
      let u_b = pc_put64(st, 16, pc_get64(st, 16) + 1) in
      (w0 + w1 + u_b) & 0
    ) : 0 in
    let u_s = pc_put64(st, 8, i + 1) in
    st + ((w + u_s) & 0)
  ) : st;

effect(mmap, read, write, exit_group)
/// Runs the fast zero-libc pre-commit staged path policy check.
fn main() -> int =
  let mem = sys_mmap_rw(131072) in
  let st = mem in
  let buf = mem + 1024 in
  let n = sys_read(0, buf, 65536) in
  n <= 0 ? sys_exit(0) : (
    let u0 = pc_put64(st, 0, n) in
    let u1 = pc_put64(st, 8, 0) in
    let u2 = pc_put64(st, 16, 0) in
    let sr = iterate(pc_scan_step, n + 1, st + ((u0 + u1 + u2) & 0), buf) in
    let errs = pc_get64(sr, 16) in
    sys_exit(errs == 0 ? 0 : 1)
  );
