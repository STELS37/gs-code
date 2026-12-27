import "std/slice.gs"

// Pure-GS zero-libc SHA256SUMS evicted-.elf guard
// Verifies that every "<64-hex>  [*]<path>.elf" entry in a SHA256SUMS manifest
// resolves to an existing file relative to the manifest directory.
// Usage:
//   gs_sha256sums_elf_guard.elf <manifest_path>
//   gs_sha256sums_elf_guard.elf --selftest
//   gs_sha256sums_elf_guard.elf --help


/// [gs_sha256sums_elf_guard] bsb p8 (b, o, v) -> int [effect: mmap].
effect(mmap) fn bsb_p8(b:int, o:int, v:int) -> int =
  (buf_set_byte(b,o,v&255)+buf_set_byte(b,o+1,(v>>8)&255)+buf_set_byte(b,o+2,(v>>16)&255)+buf_set_byte(b,o+3,(v>>24)&255)+buf_set_byte(b,o+4,(v>>32)&255)+buf_set_byte(b,o+5,(v>>40)&255)+buf_set_byte(b,o+6,(v>>48)&255)+buf_set_byte(b,o+7,(v>>56)&255)) & 0;

/// [gs_sha256sums_elf_guard] sget step (acc, i, st, idx) -> int.
fn sget_step(acc:int, i:int, st:int, idx:int) -> int =
  acc | (buf_byte(st, idx * 8 + i) << (i << 3));

/// [gs_sha256sums_elf_guard] sget (st, idx) -> int.
fn sget(st:int, idx:int) -> int =
  iterate(sget_step, 8, 0, st, idx);

/// [gs_sha256sums_elf_guard] sset step (acc, i, st, idx, ...) -> int.
fn sset_step(acc:int, i:int, st:int, idx:int, v:int) -> int =
  acc + buf_set_byte(st, idx * 8 + i, (v >> (i << 3)) & 255);

/// [gs_sha256sums_elf_guard] sset (st, idx, v) -> int [effect: mmap].
effect(mmap) fn sset(st:int, idx:int, v:int) -> int =
  let z = iterate(sset_step, 8, 0, st, idx, v) in
  st + (z & 0);

/// [gs_sha256sums_elf_guard] is hex (c) -> int.
fn is_hex(c:int) -> int =
  ((c >= 48 && c <= 57) || (c >= 97 && c <= 102) || (c >= 65 && c <= 70)) ? 1 : 0;

/// [gs_sha256sums_elf_guard] copy argv step (st, j) -> int [effect: mmap].
effect(mmap) fn copy_argv_step(st:int, j:int) -> int =
  sget(st, 0) != 0 ? st :
  (let c = cli_argv_byte(sget(st, 7), j) in
   let z = (c < 0 || c == 0) ? (sset(st, 0, 1) + buf_set_byte(st, 1024 + j, 0)) :
                               buf_set_byte(st, 1024 + j, c) in
   st + (z & 0));

/// [gs_sha256sums_elf_guard] copy argv1 (st, idx) -> int [effect: mmap].
effect(mmap) fn copy_argv1(st:int, idx:int) -> int =
  let st1 = sset(sset(st, 0, 0), 7, idx) in
  let z = buf_set_byte(st1, 1024 + 511, 0) in
  iterate(copy_argv_step, 510, st1) + (z & 0);

/// [gs_sha256sums_elf_guard] slen step (st, j, base) -> int.
fn slen_step(st:int, j:int, base:int) -> int =
  sget(st, 0) != 0 ? st :
  (buf_byte(st, base + j) == 0 ? sset(st, 0, j + 1) : st);


/// [gs_sha256sums_elf_guard] is eq4 (st, off, b0, b1, ...) -> int.
fn is_eq4(st:int, off:int, b0:int, b1:int, b2:int, b3:int) -> int =
  (buf_byte(st, off) == b0 && buf_byte(st, off + 1) == b1 &&
   buf_byte(st, off + 2) == b2 && buf_byte(st, off + 3) == b3) ? 1 : 0;

/// [gs_sha256sums_elf_guard] is help (st) -> int.
fn is_help(st:int) -> int =
  (is_eq4(st, 1024, 45, 45, 104, 101) != 0 &&
   buf_byte(st, 1028) == 108 && buf_byte(st, 1029) == 112 && buf_byte(st, 1030) == 0) ? 1 :
  ((buf_byte(st, 1024) == 45 && buf_byte(st, 1025) == 104 && buf_byte(st, 1026) == 0) ? 1 : 0);

/// [gs_sha256sums_elf_guard] is selftest (st) -> int.
fn is_selftest(st:int) -> int =
  (is_eq4(st, 1024, 45, 45, 115, 101) != 0 &&
   is_eq4(st, 1028, 108, 102, 116, 101) != 0 &&
   buf_byte(st, 1032) == 115 && buf_byte(st, 1033) == 116 && buf_byte(st, 1034) == 0) ? 1 : 0;

/// [gs_sha256sums_elf_guard] emit byte (st, fd, ch) -> int [effect: write].
effect(write) fn emit_byte(st:int, fd:int, ch:int) -> int =
  let z = buf_set_byte(st, 4096, ch & 255) in
  let w = sys_write(fd, st + 4096, 1) in
  st + ((z + w) & 0);

/// [gs_sha256sums_elf_guard] emit u64 step (st, i, fd) -> int [effect: mmap].
effect(mmap) fn emit_u64_step(st:int, i:int, fd:int) -> int =
  let n = sget(st, 1) in
  let p = sget(st, 0) in
  p == 0 ? st :
  (let q = p / 10 in
   let r = p - q * 10 in
   let z = buf_set_byte(st, 4120 - n, 48 + r) in
   sset(sset(st, 0, q), 1, n + 1) + (z & 0));

/// [gs_sha256sums_elf_guard] emit u64 (st, fd, v) -> int [effect: write, mem].
effect(write, mem) fn emit_u64(st:int, fd:int, v:int) -> int =
  v == 0 ? emit_byte(st, fd, 48) :
  (let st1 = sset(sset(st, 0, v), 1, 0) in
   let st2 = iterate(emit_u64_step, 20, st1, fd) in
   let n = sget(st2, 1) in
   let w = sys_write(fd, st2 + 4121 - n, n) in
   st2 + (w & 0));

/// [gs_sha256sums_elf_guard] emit ok (st, refs) -> int [effect: write, mem].
effect(write, mem) fn emit_ok(st:int, refs:int) -> int =
  let z =
    bsb_p8(st,4096,6868918885536453447) + bsb_p8(st,4104,8223655723851467845) + buf_set_byte(st,4112,101) + buf_set_byte(st,4113,102) + buf_set_byte(st,4114,115) + buf_set_byte(st,4115,61) in
  let w = sys_write(1, st + 4096, 20) in
  let s1 = emit_u64(st + ((z + w) & 0), 1, refs) in
  emit_byte(s1, 1, 10);

/// [gs_sha256sums_elf_guard] emit fail (st, missing) -> int [effect: write, mem].
effect(write, mem) fn emit_fail(st:int, missing:int) -> int =
  let z =
    bsb_p8(st,4096,6868918885536453447) + bsb_p8(st,4104,5496996590684359749) + bsb_p8(st,4112,7453010377923194144) + buf_set_byte(st,4120,61) in
  let w = sys_write(1, st + 4096, 25) in
  let s1 = emit_u64(st + ((z + w) & 0), 1, missing) in
  emit_byte(s1, 1, 10);

/// [gs_sha256sums_elf_guard] emit st ok (st) -> int [effect: write].
effect(write) fn emit_st_ok(st:int) -> int =
  let z =
    bsb_p8(st,4096,6868918885536453447) + bsb_p8(st,4104,3611979618208599109) + buf_set_byte(st,4112,47) + buf_set_byte(st,4113,50) + buf_set_byte(st,4114,32) + buf_set_byte(st,4115,79) + buf_set_byte(st,4116,75) + buf_set_byte(st,4117,10) in
  let w = sys_write(1, st + 4096, 22) in
  st + ((z + w) & 0);

/// [gs_sha256sums_elf_guard] gsegw16 read file step (st, i) -> int [effect: openat, read, close, mem].
effect(openat, read, close, mem) fn gsegw16_read_file_step(st:int, i:int) -> int =
  let pos = sget(st, 5) in
  let rem = 131000 - pos in
  (sget(st, 0) != 0 || rem <= 0) ? st :
  (let fd = sget(st, 4) in
   let n = sys_read(fd, st + 8192 + pos, rem > 4096 ? 4096 : rem) in
   n <= 0 ? sset(st, 0, 1) : sset(st, 5, pos + n));

/// [gs_sha256sums_elf_guard] file exists (st, path_off) -> int [effect: openat, read, close].
effect(openat, read, close) fn file_exists(st:int, path_off:int) -> int =
  let fd = sys_openat(0 - 100, st + path_off, 131072, 0) in
  fd < 0 ? 0 : (let cl = sys_close(fd) in (cl & 0) + 1);

/// [gs_sha256sums_elf_guard] last slash step (acc, i, st, plen) -> int.
fn last_slash_step(acc:int, i:int, st:int, plen:int) -> int =
  i >= plen ? acc : (buf_byte(st, 1024 + i) == 47 ? (i + 1) : acc);

/// [gs_sha256sums_elf_guard] copy dir step (st, i, dlen) -> int.
fn copy_dir_step(st:int, i:int, dlen:int) -> int =
  i >= dlen ? st : (st + (buf_set_byte(st, 2048 + i, buf_byte(st, 1024 + i)) & 0));

/// [gs_sha256sums_elf_guard] extract dir (st) -> int [effect: mmap].
effect(mmap) fn extract_dir(st:int) -> int =
  let plen = bslice_cstr_len(st + 1024, 510) in
  let dlen = iterate(last_slash_step, 510, 0, st, plen) in
  let st1 = iterate(copy_dir_step, 510, st, dlen) in
  let z = buf_set_byte(st1, 2048 + dlen, 0) in
  sset(st1, 6, dlen) + (z & 0);

/// [gs_sha256sums_elf_guard] count hex step (acc, i, st, off) -> int.
fn count_hex_step(acc:int, i:int, st:int, off:int) -> int =
  acc + is_hex(buf_byte(st, off + i));

/// [gs_sha256sums_elf_guard] copy cand dir step (st, i, dlen) -> int.
fn copy_cand_dir_step(st:int, i:int, dlen:int) -> int =
  i >= dlen ? st : (st + (buf_set_byte(st, 3072 + i, buf_byte(st, 2048 + i)) & 0));

/// [gs_sha256sums_elf_guard] copy cand rel step (st, i, dlen, roff, ...) -> int.
fn copy_cand_rel_step(st:int, i:int, dlen:int, roff:int, rlen:int) -> int =
  i >= rlen ? st : (st + (buf_set_byte(st, 3072 + dlen + i, buf_byte(st, roff + i)) & 0));

/// [gs_sha256sums_elf_guard] is elf suffix (st, roff, rlen) -> int.
fn is_elf_suffix(st:int, roff:int, rlen:int) -> int =
  (rlen >= 4 &&
   buf_byte(st, roff + rlen - 4) == 46 &&
   buf_byte(st, roff + rlen - 3) == 101 &&
   buf_byte(st, roff + rlen - 2) == 108 &&
   buf_byte(st, roff + rlen - 1) == 102) ? 1 : 0;

/// [gs_sha256sums_elf_guard] find eol step (acc, i, st, pos, ...) -> int.
fn find_eol_step(acc:int, i:int, st:int, pos:int, flen:int) -> int =
  acc >= 0 ? acc :
  (pos + i >= flen ? (pos + i) :
   (buf_byte(st, 8192 + pos + i) == 10 ? (pos + i) : (0 - 1)));

/// [gs_sha256sums_elf_guard] check one line (st, lstart, lend) -> int [effect: openat, read, close, mmap].
effect(openat, read, close, mmap) fn check_one_line(st:int, lstart:int, lend:int) -> int =
  let llen = lend - lstart in
  llen < 67 ? st :
  (let off = 8192 + lstart in
   let hex_ok = iterate(count_hex_step, 64, 0, st, off) == 64 ? 1 : 0 in
   let sp_ok = (buf_byte(st, off + 64) == 32 && (buf_byte(st, off + 65) == 32 || buf_byte(st, off + 65) == 42)) ? 1 : 0 in
   (hex_ok == 0 || sp_ok == 0) ? st :
   (let roff = off + 66 in
    let rlen_raw = llen - 66 in
    let rlen = (rlen_raw > 0 && buf_byte(st, roff + rlen_raw - 1) == 13) ? (rlen_raw - 1) : rlen_raw in
    is_elf_suffix(st, roff, rlen) == 0 ? st :
    (let dlen = sget(st, 6) in
     let st1 = iterate(copy_cand_dir_step, 510, st, dlen) in
     let st2 = iterate(copy_cand_rel_step, 510, st1, dlen, roff, rlen) in
     let z = buf_set_byte(st2, 3072 + dlen + rlen, 0) in
     let st3 = sset(st2 + (z & 0), 2, sget(st2, 2) + 1) in
     let ok = file_exists(st3, 3072) != 0 ? 1 : 0 in
     ok != 0 ? st3 : sset(st3, 3, sget(st3, 3) + 1))));

/// [gs_sha256sums_elf_guard] scan lines step (st, iter) -> int [effect: openat, read, close, mmap].
effect(openat, read, close, mmap) fn scan_lines_step(st:int, iter:int) -> int =
  let pos = sget(st, 1) in
  let flen = sget(st, 5) in
  pos >= flen ? st :
  (let eol0 = iterate(find_eol_step, 1024, 0 - 1, st, pos, flen) in
   let eol = eol0 < 0 ? flen : eol0 in
   let st1 = check_one_line(st, pos, eol) in
   sset(st1, 1, eol + 1));

/// [gs_sha256sums_elf_guard] scan manifest buf (st, flen) -> int [effect: openat, read, close, mmap].
effect(openat, read, close, mmap) fn scan_manifest_buf(st:int, flen:int) -> int =
  let st1 = sset(sset(sset(sset(st, 1, 0), 2, 0), 3, 0), 5, flen) in
  iterate(scan_lines_step, 2048, st1);

/// [gs_sha256sums_elf_guard] scan manifest file (st) -> int [effect: openat, read, close, mmap].
effect(openat, read, close, mmap) fn scan_manifest_file(st:int) -> int =
  let st1 = extract_dir(st) in
  let fd = sys_openat(0 - 100, st1 + 1024, 131072, 0) in
  fd < 0 ? (0 - 1) :
  (let st2 = sset(sset(sset(st1, 0, 0), 4, fd), 5, 0) in
   let st3 = iterate(gsegw16_read_file_step, 64, st2) in
   let cl = sys_close(fd) in
   let st4 = scan_manifest_buf(st3 + (cl & 0), sget(st3, 5)) in
   let refs = sget(st4, 2) in
   let miss = sget(st4, 3) in
   miss > 0 ? (1000000 + miss) : refs);

/// [gs_sha256sums_elf_guard] fill zero hex (acc, i, st) -> int.
fn fill_zero_hex(acc:int, i:int, st:int) -> int =
  acc + buf_set_byte(st, 8192 + i, 48);

/// [gs_sha256sums_elf_guard] run selftest (st) -> int [effect: openat, read, close, mmap, write].
effect(openat, read, close, mmap, write) fn run_selftest(st:int) -> int =
  let st1 = sset(st, 6, 0) in
  let z1 = buf_set_byte(st1, 8192, 10) in
  let s1 = scan_manifest_buf(st1 + (z1 & 0), 1) in
  let p1 = (sget(s1, 2) == 0 && sget(s1, 3) == 0) ? 1 : 0 in
  let z2 = iterate(fill_zero_hex, 64, 0, s1) +
           buf_set_byte(s1, 8192 + 64, 32) + buf_set_byte(s1, 8192 + 65, 32) +
           buf_set_byte(s1, 8192 + 66, 101) + buf_set_byte(s1, 8192 + 67, 118) +
           buf_set_byte(s1, 8192 + 68, 105) + buf_set_byte(s1, 8192 + 69, 99) +
           buf_set_byte(s1, 8192 + 70, 116) + buf_set_byte(s1, 8192 + 71, 101) +
           buf_set_byte(s1, 8192 + 72, 100) + buf_set_byte(s1, 8192 + 73, 46) +
           buf_set_byte(s1, 8192 + 74, 101) + buf_set_byte(s1, 8192 + 75, 108) +
           buf_set_byte(s1, 8192 + 76, 102) + buf_set_byte(s1, 8192 + 77, 10) in
  let s2 = scan_manifest_buf(s1 + (z2 & 0), 78) in
  let p2 = (sget(s2, 2) == 1 && sget(s2, 3) == 1) ? 1 : 0 in
  (p1 == 1 && p2 == 1) ? (let e = emit_st_ok(s2) in (e >= 0 ? 0 : 0)) : 1;

/// [gs_sha256sums_elf_guard] main -> int [effect: openat, read, close, mmap, write].
effect(openat, read, close, mmap, write) fn main() -> int =
  let st = sys_mmap_rw(262144) in
  let argc = cli_argc() in
  argc < 2 ? run_selftest(st) :
  (let st1 = copy_argv1(st, 1) in
   (is_help(st1) != 0 || is_selftest(st1) != 0) ? run_selftest(st1) :
   (let res = scan_manifest_file(st1) in
    res < 0 ? 2 :
    (res >= 1000000 ? (let e = emit_fail(st1, res - 1000000) in (e >= 0 ? 1 : 1)) :
                      (let e = emit_ok(st1, res) in (e >= 0 ? 0 : 0)))));
