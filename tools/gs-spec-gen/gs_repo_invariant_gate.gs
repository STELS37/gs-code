import "std/arena"
// Pure-GS zero-libc unified repo-invariant acceptance gate.
// Reads newline-delimited tracked file list from argv[1].
// Enforces:
//   1. ZERO non-fenced foreign files (.c/.h/.py/.sh/.mjs/.js)
//   2. REPO_ELF_COUNT == 7
//   3. SHA256SUMS == 1 (bootstrap/stages/SHA256SUMS only)
//   4. ZERO .bak files
//   5. ZERO duplicate tracked path entries (open-addressing hash table)
// Usage: gs_repo_invariant_gate.elf <tracked_paths_file>

fn is_ext2(buf:int, s:int, e:int, a:int, b:int) -> int =
  (e - s >= 2 && buf_byte(buf, e - 2) == a && buf_byte(buf, e - 1) == b) ? 1 : 0;

fn is_ext3(buf:int, s:int, e:int, a:int, b:int, c:int) -> int =
  (e - s >= 3 && buf_byte(buf, e - 3) == a && buf_byte(buf, e - 2) == b && buf_byte(buf, e - 1) == c) ? 1 : 0;

fn is_ext4(buf:int, s:int, e:int, a:int, b:int, c:int, d:int) -> int =
  (e - s >= 4 && buf_byte(buf, e - 4) == a && buf_byte(buf, e - 3) == b && buf_byte(buf, e - 2) == c && buf_byte(buf, e - 1) == d) ? 1 : 0;

fn is_foreign_ext(buf:int, s:int, e:int) -> int =
  (is_ext2(buf, s, e, 46, 99) == 1 ||
   is_ext2(buf, s, e, 46, 104) == 1 ||
   is_ext3(buf, s, e, 46, 112, 121) == 1 ||
   is_ext3(buf, s, e, 46, 115, 104) == 1 ||
   is_ext3(buf, s, e, 46, 106, 115) == 1 ||
   is_ext4(buf, s, e, 46, 109, 106, 115) == 1) ? 1 : 0;

// .elf = 46,101,108,102
fn is_elf_ext(buf:int, s:int, e:int) -> int =
  is_ext4(buf, s, e, 46, 101, 108, 102);

// ends with SHA256SUMS (10 bytes: S=83 H=72 A=65 2=50 5=53 6=54 S=83 U=85 M=77 S=83)
fn is_s256_name(buf:int, s:int, e:int) -> int =
  (e - s >= 10 &&
   buf_byte(buf, e - 10) == 83 && buf_byte(buf, e - 9) == 72 && buf_byte(buf, e - 8) == 65 &&
   buf_byte(buf, e - 7) == 50 && buf_byte(buf, e - 6) == 53 && buf_byte(buf, e - 5) == 54 &&
   buf_byte(buf, e - 4) == 83 && buf_byte(buf, e - 3) == 85 && buf_byte(buf, e - 2) == 77 &&
   buf_byte(buf, e - 1) == 83) ? 1 : 0;

// contains ".bak" (46,98,97,107)
effect(mmap) fn bak_step(st:int, k:int, buf:int) -> int =
  let s = k_get_u64_le(st, 56) in
  (buf_byte(buf, s + k) == 46 && buf_byte(buf, s + k + 1) == 98 &&
   buf_byte(buf, s + k + 2) == 97 && buf_byte(buf, s + k + 3) == 107) ?
  (let u = k_put_u64_le(st, 64, 1) in st + u * 0) : st;

effect(mmap) fn has_bak(st:int, buf:int, s:int, e:int) -> int =
  e - s < 4 ? 0 :
  let u0 = k_put_u64_le(st, 56, s) in
  let u1 = k_put_u64_le(st, 64, 0) in
  let sr = iterate(bak_step, (e - s - 3) + (u0 + u1) * 0, st, buf) in
  k_get_u64_le(sr, 64);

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
  is_eq_off(st, buf, s, len, 256, 23) == 1 ? 1 :
  is_eq_off(st, buf, s, len, 320, 25) == 1 ? 1 :
  is_eq_off(st, buf, s, len, 384, 17) == 1 ? 1 : 0;

// FNV-1a-62 hash into 8192-slot open-addressing table at ht (8192 * 8 = 65536 bytes)
effect(mmap) fn hash_step(st:int, k:int, buf:int) -> int =
  let s = k_get_u64_le(st, 56) in
  let h = k_get_u64_le(st, 104) in
  let nh = ((h ^ buf_byte(buf, s + k)) * 1099511628211) & 4611686018427387903 in
  let u = k_put_u64_le(st, 104, nh) in
  st + u * 0;

effect(mmap) fn ht_probe_step(st:int, k:int, ht:int) -> int =
  k_get_u64_le(st, 112) != 0 ? st :
  let h = k_get_u64_le(st, 104) in
  let slot = (h + k) & 8191 in
  let cur = k_get_u64_le(ht, slot * 8) in
  cur == 0 ? (
    let u0 = k_put_u64_le(ht, slot * 8, h) in
    let u1 = k_put_u64_le(st, 112, 1) in
    st + (u0 + u1) * 0
  ) : cur == h ? (
    let u1 = k_put_u64_le(st, 112, 2) in
    st + u1 * 0
  ) : st;

// st offsets: 0=paths 8=fenced 16=violations 24=lstart 32=fd 40=read_done
// 48=lit_off 56=cmp_s 64=cmp_ok 72=rpos 80=elfs 88=s256_ok 96=ht_ptr 104=hash 112=probe_res 120=dups
effect(write, mmap) fn check_line(st:int, buf:int, s:int, e:int) -> int =
  e <= s ? st :
  let u_tot = k_put_u64_le(st, 0, k_get_u64_le(st, 0) + 1) in
  let u_s0 = k_put_u64_le(st, 56, s) in
  let u_h0 = k_put_u64_le(st, 104, 1469598103934665603) in
  let sh = iterate(hash_step, (e - s) + (u_tot + u_s0 + u_h0) * 0, st, buf) in
  let hz = k_get_u64_le(sh, 104) == 0 ? k_put_u64_le(sh, 104, 1) : 0 in
  let up = k_put_u64_le(sh, 112, 0) in
  let sp = iterate(ht_probe_step, 128 + (hz + up) * 0, sh, k_get_u64_le(sh, 96)) in
  let ud = k_get_u64_le(sp, 112) == 2 ? (
    let _d = k_put_u64_le(sp, 120, k_get_u64_le(sp, 120) + 1) in
    let _w = sys_write(2, "GS_INVARIANT=FAIL duplicate_path\n", 33) in
    _d + _w
  ) : 0 in
  let ub = has_bak(sp, buf, s, e) == 1 ? (
    let _b = k_put_u64_le(sp, 16, k_get_u64_le(sp, 16) + 1) in
    let _w = sys_write(2, "GS_INVARIANT=FAIL bak_file\n", 27) in
    _b + _w
  ) : 0 in
  let ue = is_elf_ext(buf, s, e) == 1 ? k_put_u64_le(sp, 80, k_get_u64_le(sp, 80) + 1) : 0 in
  let us = is_s256_name(buf, s, e) == 1 ? (
    is_eq_off(sp, buf, s, e - s, 448, 27) == 1 ?
      k_put_u64_le(sp, 88, k_get_u64_le(sp, 88) + 1) :
      (let _v = k_put_u64_le(sp, 16, k_get_u64_le(sp, 16) + 1) in
       let _w = sys_write(2, "GS_INVARIANT=FAIL extra_sha256sums\n", 35) in _v + _w)
  ) : 0 in
  is_foreign_ext(buf, s, e) == 0 ? sp + (ud + ub + ue + us) * 0 :
  is_fenced(sp, buf, s, e) == 1 ? (
    let uf = k_put_u64_le(sp, 8, k_get_u64_le(sp, 8) + 1) in
    sp + (ud + ub + ue + us + uf) * 0
  ) : (
    let uv = k_put_u64_le(sp, 16, k_get_u64_le(sp, 16) + 1) in
    let w0 = sys_write(2, "GS_INVARIANT=FAIL foreign_file\n", 31) in
    sp + (ud + ub + ue + us + uv + w0) * 0
  );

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
    let e = sys_write(2, "GS_INVARIANT=FAIL reason=missing_arg\n", 37) in
    sys_exit(1 + e * 0)
  ) :
  let fd = sys_openat(0 - 100, cli_argv_ptr(1), 0, 0) in
  fd < 0 ? (
    let e = sys_write(2, "GS_INVARIANT=FAIL reason=open_failed\n", 37) in
    sys_exit(1 + e * 0)
  ) :
  let st = sys_mmap_rw(4096) in
  let ht = sys_mmap_rw(65536) in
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
  let _p_448_0 = k_put_u64_le(st, 448, 7021802808247545698) in
  let _p_448_8 = k_put_u64_le(st, 456, 8315165955272683376) in
  let _p_448_16 = k_put_u64_le(st, 464, 5996038443850289967) in
  let _p_448_24 = k_put_u64_le(st, 472, 5459285) in
  let u0 = k_put_u64_le(st, 32, fd) in
  let u1 = k_put_u64_le(st, 96, ht) in
  let rr = iterate(read_all_step, 32, st + (u0 + u1 + _p_256_0 + _p_256_8 + _p_256_16 + _p_320_0 + _p_320_8 + _p_320_16 + _p_320_24 + _p_384_0 + _p_384_8 + _p_384_16 + _p_448_0 + _p_448_8 + _p_448_16 + _p_448_24) * 0, buf) in
  let nr = k_get_u64_le(rr, 72) in
  let cl = sys_close(fd) in
  nr <= 0 ? (
    let e = sys_write(2, "GS_INVARIANT=FAIL reason=empty_list\n", 36) in
    sys_exit(1 + (e + cl) * 0)
  ) :
  let s1 = iterate(scan_step, nr, rr + cl * 0, buf) in
  let last_s = k_get_u64_le(s1, 24) in
  let s2 = nr > last_s ? check_line(s1, buf, last_s, (buf_byte(buf, nr - 1) == 13 ? nr - 1 : nr)) : s1 in
  let tot = k_get_u64_le(s2, 0) in
  let fc = k_get_u64_le(s2, 8) in
  let vc = k_get_u64_le(s2, 16) in
  let ec = k_get_u64_le(s2, 80) in
  let sc = k_get_u64_le(s2, 88) in
  let dc = k_get_u64_le(s2, 120) in
  (tot == 0 || vc > 0 || dc > 0 || ec != 7 || sc != 1) ? (
    let e = sys_write(2, "GS_INVARIANT=FAIL gate_rejected\n", 32) in
    sys_exit(1 + e * 0)
  ) :
  let p0 = emit_u(ob, 0, tot) in
  let p1 = emit_u(ob, 32, fc) - 32 in
  let p2 = emit_u(ob, 64, ec) - 64 in
  let p3 = emit_u(ob, 96, sc) - 96 in
  let w0 = sys_write(1, "GS_INVARIANT=PASS paths=", 24) in
  let w1 = sys_write(1, ob, p0) in
  let w2 = sys_write(1, " fenced=", 8) in
  let w3 = sys_write(1, ob + 32, p1) in
  let w4 = sys_write(1, " elf=", 5) in
  let w5 = sys_write(1, ob + 64, p2) in
  let w6 = sys_write(1, " s256=", 6) in
  let w7 = sys_write(1, ob + 96, p3) in
  let w8 = sys_write(1, " dups=0 violations=0 zero_libc=1\n", 33) in
  sys_exit((w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8) * 0);
