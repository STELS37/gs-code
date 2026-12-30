// tools/gs-spec-gen/gs_spec_common.gs — Canonical shared scan, I/O, and emit
// helpers for gs_repo_invariant_gate.gs & gs_zero_foreign_guard.gs.

/// Checks whether slice [s, e) matches a 2-character file extension.
fn is_ext2(buf:int, s:int, e:int, a:int, b:int) -> int =
  (e - s >= 2 && buf_byte(buf, e - 2) == a && buf_byte(buf, e - 1) == b) ? 1 : 0;
/// Checks whether slice [s, e) matches a 3-character file extension.
fn is_ext3(buf:int, s:int, e:int, a:int, b:int, c:int) -> int =
  (e - s >= 3 && buf_byte(buf, e - 3) == a && buf_byte(buf, e - 2) == b && buf_byte(buf, e - 1) == c) ? 1 : 0;
/// Checks whether slice [s, e) matches a 4-character file extension.
fn is_ext4(buf:int, s:int, e:int, abcd:int) -> int =
  (e - s >= 4 && buf_byte(buf, e - 4) == ((abcd >> 24) & 255) && buf_byte(buf, e - 3) == ((abcd >> 16) & 255) && buf_byte(buf, e - 2) == ((abcd >> 8) & 255) && buf_byte(buf, e - 1) == (abcd & 255)) ? 1 : 0;
/// Returns 1 when slice [s, e) matches a non-GS foreign file extension.
fn is_foreign_ext(buf:int, s:int, e:int) -> int =
  (is_ext2(buf, s, e, 46, 99) == 1 ||
   is_ext2(buf, s, e, 46, 104) == 1 ||
   is_ext3(buf, s, e, 46, 112, 121) == 1 ||
   is_ext3(buf, s, e, 46, 115, 104) == 1 ||
   is_ext3(buf, s, e, 46, 106, 115) == 1 ||
   is_ext4(buf, s, e, (46 << 24) | (109 << 16) | (106 << 8) | 115) == 1) ? 1 : 0;
/// Compares one byte against a literal string during spec-gen scanning.
effect(mmap) fn eq_lit_step(st:int, k:int, buf:int) -> int =
  let lit_off = k_get_u64_le(st, 48) in
  let s = k_get_u64_le(st, 56) in
  let ok = k_get_u64_le(st, 64) in
  (ok == 1 && buf_byte(buf, s + k) == buf_byte(st, lit_off + k)) ? st :
  let u = k_put_u64_le(st, 64, 0) in st + u * 0;
/// Checks whether buffer slice matches literal stored at lit_off of length llen.
effect(mmap) fn is_eq_off(st:int, buf:int, s:int, len:int, lit_off:int, llen:int) -> int =
  len != llen ? 0 :
  let u0 = k_put_u64_le(st, 48, lit_off) in
  let u1 = k_put_u64_le(st, 56, s) in
  let u2 = k_put_u64_le(st, 64, 1) in
  let sr = iterate(eq_lit_step, llen + (u0 + u1 + u2) * 0, st, buf) in
  k_get_u64_le(sr, 64);
/// Processes one byte position while scanning input spec content.
effect(write, mmap) fn scan_step(st:int, i:int, buf:int) -> int =
  let c = buf_byte(buf, i) in
  c == 10 ? (
    let s = k_get_u64_le(st, 24) in
    let e = (i > s && buf_byte(buf, i - 1) == 13) ? i - 1 : i in
    let s1 = check_line(st, buf, s, e) in
    let u = k_put_u64_le(s1, 24, i + 1) in
    s1 + u * 0
  ) : st;
/// Reads one chunk into input buffer during spec-gen loading.
effect(read, mmap) fn read_all_step(st:int, k:int, buf:int) -> int =
  k_get_u64_le(st, 40) == 1 ? st :
  let fd = k_get_u64_le(st, 32) in
  let pos = k_get_u64_le(st, 72) in
  let rem = 1048560 - pos in
  rem <= 0 ? (let u = k_put_u64_le(st, 40, 1) in st + u * 0) :
  let chunk = rem > 65535 ? 65535 : rem in
  let n = sys_read(fd, buf + pos, chunk) in
  n <= 0 ? (let u = k_put_u64_le(st, 40, 1) in st + u * 0) :
  n > chunk ? (let u = k_put_u64_le(st, 40, 1) in st + u * 0) :
  let u = k_put_u64_le(st, 72, pos + n) in
  st + u * 0;
/// Writes one byte c into output buffer out at offset pos.
effect(mmap) fn emit_b(out:int, pos:int, c:int) -> int =
  let w = buf_set_byte(out, pos, c) in pos + 1 + w * 0;
/// Formats unsigned integer n as decimal ASCII into output buffer out.
effect(mmap) fn emit_u(out:int, pos:int, n:int) -> int =
  n >= 10000 ? emit_b(out, emit_b(out, emit_b(out, emit_b(out, emit_b(out, pos, 48 + ((n / 10000) % 10)), 48 + ((n / 1000) % 10)), 48 + ((n / 100) % 10)), 48 + ((n / 10) % 10)), 48 + (n % 10)) :
  n >= 1000 ? emit_b(out, emit_b(out, emit_b(out, emit_b(out, pos, 48 + ((n / 1000) % 10)), 48 + ((n / 100) % 10)), 48 + ((n / 10) % 10)), 48 + (n % 10)) :
  n >= 100 ? emit_b(out, emit_b(out, emit_b(out, pos, 48 + ((n / 100) % 10)), 48 + ((n / 10) % 10)), 48 + (n % 10)) :
  n >= 10 ? emit_b(out, emit_b(out, pos, 48 + ((n / 10) % 10)), 48 + (n % 10)) :
  emit_b(out, pos, 48 + (n <= 0 ? 0 : n));
