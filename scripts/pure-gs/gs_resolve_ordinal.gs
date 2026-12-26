import "std/slice.gs"
import "std/arena.gs"

/// Read u16 LE.
fn w23_gs_resolve_ordinal_94bf74_rd_u16(b:int, off:int) -> int =
  buf_byte(b, off) + buf_byte(b, off + 1) * 256;

// Migrated onto std/kit (--dep std/arena.gs: k_get_u32_le, k_get_u64_le, k_put_u32_le)

effect(mmap) fn ph_step(acc:int, i:int, buf:int) -> int =
  let phoff = k_get_u64_le(buf, 288) in
  let phent = w23_gs_resolve_ordinal_94bf74_rd_u16(buf, 310) in
  let pt = k_get_u32_le(buf, 256 + phoff + i * phent) in
  let hl = (acc % 2 == 1 || pt == 1) ? 1 : 0 in
  let hi = (((acc / 2) % 2) == 1 || pt == 3) ? 2 : 0 in
  let hd = (((acc / 4) % 2) == 1 || pt == 2) ? 4 : 0 in
  hl + hi + hd;

effect(mmap) fn check_elf_hdr(buf:int, got:int) -> int =
  (got < 64) ? 0 :
  (buf_byte(buf, 256) != 127 || buf_byte(buf, 257) != 69 || buf_byte(buf, 258) != 76 || buf_byte(buf, 259) != 70) ? 0 :
  (buf_byte(buf, 260) != 2 || buf_byte(buf, 261) != 1) ? 0 :
  (w23_gs_resolve_ordinal_94bf74_rd_u16(buf, 274) != 62) ? 0 :
  let phoff = k_get_u64_le(buf, 288) in
  let phent = w23_gs_resolve_ordinal_94bf74_rd_u16(buf, 310) in
  let phnum = w23_gs_resolve_ordinal_94bf74_rd_u16(buf, 312) in
  (phent < 56 || phnum == 0 || phoff + phent * phnum > got) ? 0 :
  let flags = iterate(ph_step, phnum, 0, buf) in
  (flags == 1) ? 1 : 0;

effect(openat, read, close, mmap)
/// Validate ELF header from fd.
fn check_elf_fd(fd:int, buf:int) -> int =
  fd < 0 ? 0 :
  let fst = sys_fstat(fd, buf) in
  let mode = fst == 0 ? k_get_u32_le(buf, 24) : 0 in
  let sz = fst == 0 ? k_get_u64_le(buf, 48) : 0 in
  let is_reg = (fst == 0 && (mode / 4096) % 16 == 8 && sz >= 64) ? 1 : 0 in
  let want = sz < 4096 ? sz : 4096 in
  let got = is_reg == 1 ? sys_read(fd, buf + 256, want) : 0 in
  let cl = sys_close(fd) in
  (is_reg == 0 || got < want || cl != 0) ? 0 :
  check_elf_hdr(buf, got);

effect(openat, read, write, close, mmap, exit_group)
/// Check single candidate path.
fn do_check_one(path:int, buf:int) -> int =
  let zok = check_elf_fd(sys_openat(0 - 100, path, 131072, 0), buf) in
  let w = zok == 1
    ? sys_write(1, "{\"ok\":true,\"zeroDep\":true}\n", 27)
    : sys_write(1, "{\"ok\":false,\"zeroDep\":false}\n", 29) in
  sys_exit((zok == 1 && w > 0) ? 0 : (w >= 0 ? 1 : 1));

/// Check name delimiter byte.
fn is_name_delim(c:int) -> int =
  (c == 40 || c == 32 || c == 9 || c == 60 || c == 10 || c == 13) ? 1 : 0;

effect(mmap) fn cmp_step(acc:int, i:int, b:int) -> int =
  acc == 0 ? 0 :
  let ns = k_get_u32_le(b, 4864) in
  let tptr = k_get_u64_le(b, 4880) in
  buf_byte(b, ns + i) == buf_byte(tptr, i) ? 1 : 0;

effect(mmap) fn name_matches(b:int, ns:int, ne:int, tptr:int, tlen:int) -> int =
  (ne - ns != tlen) ? 0 :
  let u1 = k_put_u32_le(b, 4864, ns) in
  let u2 = k_put_u32_le(b, 4880, tptr % 4294967296) in
  let u3 = k_put_u32_le(b, 4884, tptr / 4294967296) in
  iterate(cmp_step, tlen + (u1 + u2 + u3) * 0, 1, b);

effect(mmap) fn name_end_step(acc:int, i:int, b:int) -> int =
  let p = acc / 2 in
  let done = acc % 2 in
  let end = k_get_u32_le(b, 4868) in
  (done == 1 || p >= end) ? acc :
  is_name_delim(buf_byte(b, p)) == 1 ? (p * 2 + 1) :
  ((p + 1) * 2);

effect(mmap) fn scan_name_end(b:int, pos:int, end:int) -> int =
  let u = k_put_u32_le(b, 4868, end) in
  let r = iterate(name_end_step, 128 + u * 0, pos * 2, b) in
  r / 2;

effect(mmap) fn line_step(acc:int, i:int, b:int) -> int =
  let fsz = k_get_u32_le(b, 4872) in
  let at_bol = acc % 2 in
  let ord = (acc / 2) % 65536 in
  let cnt = (acc / 131072) % 256 in
  let found = acc / 33554432 in
  let p = 8192 + i in
  let c = buf_byte(b, p) in
  let next_bol = c == 10 ? 1 : 0 in
  at_bol == 0 ? (next_bol + ord * 2 + cnt * 131072 + found * 33554432) :
  let is_fn = (i + 3 <= fsz && buf_byte(b, p) == 102 && buf_byte(b, p + 1) == 110 && buf_byte(b, p + 2) == 32) ? 1 : 0 in
  let is_pub = (i + 7 <= fsz && buf_byte(b, p) == 112 && buf_byte(b, p + 1) == 117 && buf_byte(b, p + 2) == 98 && buf_byte(b, p + 3) == 32
    && buf_byte(b, p + 4) == 102 && buf_byte(b, p + 5) == 110 && buf_byte(b, p + 6) == 32) ? 1 : 0 in
  (is_fn == 0 && is_pub == 0) ? (next_bol + ord * 2 + cnt * 131072 + found * 33554432) :
  let ns = is_fn == 1 ? (p + 3) : (p + 7) in
  let ne = scan_name_end(b, ns, 8192 + fsz) in
  let tptr = k_get_u64_le(b, 4888) in
  let tlen = k_get_u32_le(b, 4876) in
  let m = name_matches(b, ns, ne, tptr, tlen) in
  let ncnt = m == 1 ? (cnt + 1) : cnt in
  let nfound = m == 1 ? ord : found in
  next_bol + (ord + 1) * 2 + ncnt * 131072 + nfound * 33554432;

effect(openat, read, write, close, mmap, exit_group)
/// Emit resolved ordinal line.
fn emit_resolve(cnt:int, found:int, ord:int) -> int =
  cnt == 1 ? (
    let w0 = sys_write_i64(1, found) in
    let w1 = sys_write(1, "\n", 1) in
    sys_exit((w0 > 0 && w1 == 1) ? 0 : 1)
  ) :
  cnt == 0 ? (
    let w0 = sys_write(2, "gs-resolve-ordinal: function not found (scanned ", 48) in
    let w1 = sys_write_i64(2, ord) in
    let w2 = sys_write(2, " fns)\n", 6) in
    sys_exit((w0 + w1 + w2) >= 0 ? 1 : 1)
  ) : (
    let w0 = sys_write(2, "gs-resolve-ordinal: function is ambiguous (", 43) in
    let w1 = sys_write_i64(2, cnt) in
    let w2 = sys_write(2, " matches)\n", 10) in
    sys_exit((w0 + w1 + w2) >= 0 ? 1 : 1)
  );

effect(openat, read, write, close, mmap, exit_group)
/// Resolve ordinal across candidates.
fn run_resolve(path:int, tptr:int, b:int) -> int =
  let fd = sys_openat(0 - 100, path, 131072, 0) in
  fd < 0 ? (
    let w = sys_write(2, "gs-resolve-ordinal: missing file\n", 33) in
    sys_exit(w >= 0 ? 1 : 1)
  ) :
  let fst = sys_fstat(fd, b) in
  let mode = fst == 0 ? k_get_u32_le(b, 24) : 0 in
  let sz = fst == 0 ? k_get_u64_le(b, 48) : 0 in
  let is_reg = (fst == 0 && (mode / 4096) % 16 == 8 && sz <= 524288) ? 1 : 0 in
  let got = is_reg == 1 ? sys_read(fd, b + 8192, sz) : 0 in
  let cl = sys_close(fd) in
  (is_reg == 0 || got != sz || cl != 0) ? (
    let w = sys_write(2, "gs-resolve-ordinal: read failed\n", 32) in
    sys_exit(w >= 0 ? 1 : 1)
  ) :
  let tlen = bslice_cstr_len(tptr, 256) in
  let u0 = k_put_u32_le(b, 4872, got) in
  let u1 = k_put_u32_le(b, 4876, tlen) in
  let u2 = k_put_u32_le(b, 4888, tptr % 4294967296) in
  let u3 = k_put_u32_le(b, 4892, tptr / 4294967296) in
  let res = iterate(line_step, got + (u0 + u1 + u2 + u3) * 0, 1, b) in
  let ord = (res / 2) % 65536 in
  let cnt = (res / 131072) % 256 in
  let found = res / 33554432 in
  emit_resolve(cnt, found, ord);

effect(openat, read, write, close, mmap, exit_group)
/// Report invalid CLI args.
fn w23_gs_resolve_ordinal_94bf74_bad_args(x:int) -> int =
  let w = sys_write(2, "Usage: gs_resolve_ordinal.elf <file.gs> <fn_name>\n", 50) in
  sys_exit(w >= 0 ? 2 : 2);

effect(openat, read, write, close, mmap, exit_group)
/// Dispatch ordinal resolution mode.
fn w23_gs_resolve_ordinal_94bf74_dispatch(ac:int, b:int) -> int =
  ac != 3 ? w23_gs_resolve_ordinal_94bf74_bad_args(0) :
  let p1 = cli_argv_ptr(1) in
  let p2 = cli_argv_ptr(2) in
  let is_chk = (buf_byte(p1, 0) == 45 && buf_byte(p1, 1) == 45 && buf_byte(p1, 2) == 99 && buf_byte(p1, 3) == 104 && buf_byte(p1, 4) == 101 && buf_byte(p1, 5) == 99 && buf_byte(p1, 6) == 107 && buf_byte(p1, 7) == 0) ? 1 : 0 in
  is_chk == 1 ? do_check_one(p2, b) :
  run_resolve(p1, p2, b);

effect(openat, read, write, close, mmap, exit_group)
/// Run ordinal resolver CLI.
fn main(x:int) -> int =
  let b = sys_mmap_rw(540672) in
  b <= 0 ? sys_exit(1) :
  w23_gs_resolve_ordinal_94bf74_dispatch(cli_argc(), b);
