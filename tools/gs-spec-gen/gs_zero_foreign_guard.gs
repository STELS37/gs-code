import "std/arena"
// Pure-GS zero-libc policy guard enforcing ZERO non-fenced foreign source files.
// Reads newline-delimited tracked file list from argv[1].
// Fails closed (rc=1) if ANY .c/.h/.py/.sh/.mjs/.js appears outside the immutable fenced allowlist.
// Immutable fenced allowlist:
//   src/native-tensor-cpu.c
//   tools/common/gs_tool_rt.h
//   src/mcp-stdio.mjs
// Usage: gs_zero_foreign_guard.elf <tracked_paths_file>

fn is_ext2(buf:int, s:int, e:int, a:int, b:int) -> int =
  (e - s >= 2 && buf_byte(buf, e - 2) == a && buf_byte(buf, e - 1) == b) ? 1 : 0;

fn is_ext3(buf:int, s:int, e:int, a:int, b:int, c:int) -> int =
  (e - s >= 3 && buf_byte(buf, e - 3) == a && buf_byte(buf, e - 2) == b && buf_byte(buf, e - 1) == c) ? 1 : 0;

fn is_ext4(buf:int, s:int, e:int, a:int, b:int, c:int, d:int) -> int =
  (e - s >= 4 && buf_byte(buf, e - 4) == a && buf_byte(buf, e - 3) == b && buf_byte(buf, e - 2) == c && buf_byte(buf, e - 1) == d) ? 1 : 0;

// .c=46,99  .h=46,104  .py=46,112,121  .sh=46,115,104  .js=46,106,115  .mjs=46,109,106,115
fn is_foreign_ext(buf:int, s:int, e:int) -> int =
  (is_ext2(buf, s, e, 46, 99) == 1 ||
   is_ext2(buf, s, e, 46, 104) == 1 ||
   is_ext3(buf, s, e, 46, 112, 121) == 1 ||
   is_ext3(buf, s, e, 46, 115, 104) == 1 ||
   is_ext3(buf, s, e, 46, 106, 115) == 1 ||
   is_ext4(buf, s, e, 46, 109, 106, 115) == 1) ? 1 : 0;

effect(mmap) fn eq_lit_step(st:int, k:int, buf:int) -> int =
  let lit_off = k_get_u64_le(st, 48) in
  let s = k_get_u64_le(st, 56) in
  let ok = k_get_u64_le(st, 64) in
  (ok == 1 && buf_byte(buf, s + k) == buf_byte(st, lit_off + k)) ? st :
  let u = k_put_u64_le(st, 64, 0) in st + u * 0;

effect(mmap) fn is_eq_off(st:int, buf:int, s:int, len:int, lit_off:int, llen:int) -> int =
  len != llen ? 0 :
  let u0 = k_put_u64_le(st, 48, lit_off) in
  let u1 = k_put_u64_le(st, 56, s) in
  let u2 = k_put_u64_le(st, 64, 1) in
  let sr = iterate(eq_lit_step, llen + (u0 + u1 + u2) * 0, st, buf) in
  k_get_u64_le(sr, 64);

effect(mmap) fn is_fenced(st:int, buf:int, s:int, e:int) -> int =
  let len = e - s in
  let a1 = is_eq_off(st, buf, s, len, 256, 23) in
  a1 == 1 ? 1 :
  let a2 = is_eq_off(st, buf, s, len, 320, 25) in
  a2 == 1 ? 1 :
  let a3 = is_eq_off(st, buf, s, len, 384, 17) in
  a3 == 1 ? 1 : 0;

effect(write, mmap) fn check_line(st:int, buf:int, s:int, e:int) -> int =
  e <= s ? st :
  let u_tot = k_put_u64_le(st, 0, k_get_u64_le(st, 0) + 1) in
  is_foreign_ext(buf, s, e) == 0 ? st + u_tot * 0 :
  is_fenced(st, buf, s, e) == 1 ? (
    let u_f = k_put_u64_le(st, 8, k_get_u64_le(st, 8) + 1) in
    st + (u_tot + u_f) * 0
  ) : (
    let vcnt = k_get_u64_le(st, 16) in
    let u_v = k_put_u64_le(st, 16, vcnt + 1) in
    let w0 = sys_write(2, "GS_ZERO_FOREIGN=FAIL violation=", 31) in
    let w1 = sys_write(2, buf + s, e - s) in
    let w2 = sys_write(2, "\n", 1) in
    st + (u_tot + u_v + w0 + w1 + w2) * 0
  );

// st layout: 0=paths 8=fenced 16=violations 24=lstart 32=fd 40=read_done 48=lit_off 56=cmp_s 64=cmp_ok 72=rpos
effect(write, mmap) fn scan_step(st:int, i:int, buf:int) -> int =
  let c = buf_byte(buf, i) in
  c == 10 ? (
    let s = k_get_u64_le(st, 24) in
    let e = (i > s && buf_byte(buf, i - 1) == 13) ? i - 1 : i in
    let s1 = check_line(st, buf, s, e) in
    let u = k_put_u64_le(s1, 24, i + 1) in
    s1 + u * 0
  ) : st;

effect(read, mmap) fn read_all_step(st:int, k:int, buf:int) -> int =
  k_get_u64_le(st, 40) == 1 ? st :
  let fd = k_get_u64_le(st, 32) in
  let pos = k_get_u64_le(st, 72) in
  let rem = 1048560 - pos in
  rem <= 0 ? (let u = k_put_u64_le(st, 40, 1) in st + u * 0) :
  let n = sys_read(fd, buf + pos, rem > 65535 ? 65535 : rem) in
  n <= 0 ? (let u = k_put_u64_le(st, 40, 1) in st + u * 0) :
  let u = k_put_u64_le(st, 72, pos + n) in
  st + u * 0;

effect(mmap) fn emit_b(out:int, pos:int, c:int) -> int =
  let w = buf_set_byte(out, pos, c) in pos + 1 + w * 0;

effect(mmap) fn emit_u(out:int, pos:int, n:int) -> int =
  n >= 10000 ? emit_b(out, emit_b(out, emit_b(out, emit_b(out, emit_b(out, pos, 48 + ((n / 10000) % 10)), 48 + ((n / 1000) % 10)), 48 + ((n / 100) % 10)), 48 + ((n / 10) % 10)), 48 + (n % 10)) :
  n >= 1000 ? emit_b(out, emit_b(out, emit_b(out, emit_b(out, pos, 48 + ((n / 1000) % 10)), 48 + ((n / 100) % 10)), 48 + ((n / 10) % 10)), 48 + (n % 10)) :
  n >= 100 ? emit_b(out, emit_b(out, emit_b(out, pos, 48 + ((n / 100) % 10)), 48 + ((n / 10) % 10)), 48 + (n % 10)) :
  n >= 10 ? emit_b(out, emit_b(out, pos, 48 + ((n / 10) % 10)), 48 + (n % 10)) :
  emit_b(out, pos, 48 + (n <= 0 ? 0 : n));

effect(openat, read, write, close, mmap, exit_group)
fn main(x:int) -> int =
  cli_argc() < 2 ? (
    let e = sys_write(2, "GS_ZERO_FOREIGN=FAIL reason=missing_arg\n", 40) in
    sys_exit(1 + e * 0)
  ) :
  let fd = sys_openat(0 - 100, cli_argv_ptr(1), 0, 0) in
  fd < 0 ? (
    let e = sys_write(2, "GS_ZERO_FOREIGN=FAIL reason=open_failed\n", 40) in
    sys_exit(1 + e * 0)
  ) :
  let st = sys_mmap_rw(4096) in
  let buf = sys_mmap_rw(1048576) in
  let ob = sys_mmap_rw(256) in
  let _p_256_0 = k_put_u64_le(st, 256, 7598805597150212723) in
  let _p_256_8 = k_put_u64_le(st, 264, 8030883942551610742) in
  let _p_256_16 = k_put_u64_le(st, 272, 27917104625954162) in
  let _p_320_0 = k_put_u64_le(st, 320, 8026311133691342708) in
  let _p_320_8 = k_put_u64_le(st, 328, 6877954509338799469) in
  let _p_320_16 = k_put_u64_le(st, 336, 3347426177209823092) in
  let _p_320_24 = k_put_u64_le(st, 344, 104) in
  let _p_384_0 = k_put_u64_le(st, 384, 3274226249695982195) in
  let _p_384_8 = k_put_u64_le(st, 392, 7668836796526261363) in
  let _p_384_16 = k_put_u64_le(st, 400, 115) in
  let u0 = k_put_u64_le(st, 32, fd) in
  let rr = iterate(read_all_step, 32, st + (u0 + _p_256_0 + _p_256_8 + _p_256_16 + _p_320_0 + _p_320_8 + _p_320_16 + _p_320_24 + _p_384_0 + _p_384_8 + _p_384_16) * 0, buf) in
  let nr = k_get_u64_le(rr, 72) in
  let cl = sys_close(fd) in
  nr <= 0 ? (
    let e = sys_write(2, "GS_ZERO_FOREIGN=FAIL reason=empty_list\n", 39) in
    sys_exit(1 + (e + cl) * 0)
  ) :
  let s1 = iterate(scan_step, nr, rr + cl * 0, buf) in
  let last_s = k_get_u64_le(s1, 24) in
  let s2 = nr > last_s ? check_line(s1, buf, last_s, (buf_byte(buf, nr - 1) == 13 ? nr - 1 : nr)) : s1 in
  let tot = k_get_u64_le(s2, 0) in
  let fc = k_get_u64_le(s2, 8) in
  let vc = k_get_u64_le(s2, 16) in
  (tot == 0 || vc > 0) ? sys_exit(1) :
  let p0 = emit_u(ob, 0, tot) in
  let p1 = emit_u(ob, 32, fc) - 32 in
  let w0 = sys_write(1, "GS_ZERO_FOREIGN=PASS paths=", 27) in
  let w1 = sys_write(1, ob, p0) in
  let w2 = sys_write(1, " fenced=", 8) in
  let w3 = sys_write(1, ob + 32, p1) in
  let w4 = sys_write(1, " violations=0 zero_libc=1\n", 26) in
  sys_exit((w0 + w1 + w2 + w3 + w4) * 0);
