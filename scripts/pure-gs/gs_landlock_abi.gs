// Pure-GS zero-libc Linux Landlock ABI probe (syscall 444).
// Emits a deterministic 154-byte zero-libc x86_64 ELF64 probe calling
// SYS_landlock_create_ruleset(NULL, 0, LANDLOCK_CREATE_RULESET_VERSION=1),
// executes it in a child process, unlinks it immediately, and checks ABI >= min.
// Usage: gs_landlock_abi.elf [--abi | --check [MIN] | --self-test]

effect(mmap) fn wr_u16(b:int, off:int, v:int) -> int =
  let w0 = buf_set_byte(b, off, v & 255) in
  let w1 = buf_set_byte(b, off + 1, (v >> 8) & 255) in
  w0 + w1;

effect(mmap) fn wr_u32(b:int, off:int, v:int) -> int =
  let w0 = buf_set_byte(b, off, v & 255) in
  let w1 = buf_set_byte(b, off + 1, (v >> 8) & 255) in
  let w2 = buf_set_byte(b, off + 2, (v >> 16) & 255) in
  let w3 = buf_set_byte(b, off + 3, (v >> 24) & 255) in
  w0 + w1 + w2 + w3;

fn rd_u32(b:int, off:int) -> int =
  buf_byte(b, off) + buf_byte(b, off + 1) * 256 + buf_byte(b, off + 2) * 65536 + buf_byte(b, off + 3) * 16777216;

effect(mmap) fn wr_u64(b:int, off:int, v:int) -> int =
  wr_u32(b, off, v & 4294967295) + wr_u32(b, off + 4, (v >> 32) & 4294967295);

fn cstr_len_step(acc:int, k:int, p:int) -> int =
  let done = acc / 65536 in
  let n = acc % 65536 in
  done == 1 ? acc :
  buf_byte(p, n) == 0 ? (65536 + n) : (n + 1);

fn cstr_len(p:int) -> int =
  (iterate(cstr_len_step, 256, 0, p)) % 65536;

fn parse_uint_step(acc:int, i:int, p:int) -> int =
  let c = buf_byte(p, i) in
  (c >= 48 && c <= 57) ? (acc * 10 + (c - 48)) : -1000000000;

fn parse_uint(p:int) -> int =
  let n = cstr_len(p) in
  n <= 0 ? -1 :
  let v = iterate(parse_uint_step, n, 0, p) in
  v < 0 ? -1 : v;

fn eq_str_step(acc:int, i:int, st:int) -> int =
  let p = rd_u32(st, 0) + (rd_u32(st, 4) << 32) in
  let q = rd_u32(st, 8) + (rd_u32(st, 12) << 32) in
  acc == 0 ? 0 : (buf_byte(p, i) == buf_byte(q, i) ? 1 : 0);

effect(mmap) fn eq_cstr(p:int, q:int, len:int, st:int) -> int =
  let _0 = wr_u64(st, 0, p) in
  let _1 = wr_u64(st, 8, q) in
  cstr_len(p) != len ? 0 : iterate(eq_str_step, len, 1, st);

effect(mmap) fn fmt_u_dig_step(acc:int, i:int, b:int) -> int =
  let v = acc / 65536 in
  let pos = acc % 65536 in
  v == 0 ? acc :
  let _w = buf_set_byte(b, pos, 48 + (v % 10)) in
  ((v / 10) * 65536) + (pos - 1) + _w * 0;

effect(mmap) fn copy_dig_step(a:int, i:int, b2:int) -> int =
  let out = rd_u32(b2, 8184) in
  let start = rd_u32(b2, 8188) in
  buf_set_byte(b2, out + i, buf_byte(b2, start + i)) + a * 0;

effect(mmap) fn fmt_uint(b:int, out:int, val:int) -> int =
  val == 0 ? (let _z = buf_set_byte(b, out, 48) in 1) :
  let r = iterate(fmt_u_dig_step, 12, val * 65536 + (out + 11), b) in
  let start = (r % 65536) + 1 in
  let len = (out + 12) - start in
  let _p = wr_u32(b, 8184, out) + wr_u32(b, 8188, start) in
  let _c = iterate(copy_dig_step, len, 0, b) in
  len + (_p + _c) * 0;

effect(mmap) fn emit_probe_elf(e:int) -> int =
  // 64B ELF64 header
  let _0 = buf_set_byte(e, 0, 127) + buf_set_byte(e, 1, 69) + buf_set_byte(e, 2, 76) + buf_set_byte(e, 3, 70) in
  let _1 = buf_set_byte(e, 4, 2) + buf_set_byte(e, 5, 1) + buf_set_byte(e, 6, 1) in
  let _2 = wr_u16(e, 16, 2) + wr_u16(e, 18, 62) + wr_u32(e, 20, 1) in
  let _3 = wr_u64(e, 24, 4194424) + wr_u64(e, 32, 64) in
  let _4 = wr_u16(e, 52, 64) + wr_u16(e, 54, 56) + wr_u16(e, 56, 1) in
  // 56B PT_LOAD header (R|X)
  let _5 = wr_u32(e, 64, 1) + wr_u32(e, 68, 5) + wr_u64(e, 72, 0) in
  let _6 = wr_u64(e, 80, 4194304) + wr_u64(e, 88, 4194304) in
  let _7 = wr_u64(e, 96, 154) + wr_u64(e, 104, 154) + wr_u64(e, 112, 4096) in
  // 34B x86_64 code: landlock_create_ruleset(NULL, 0, 1) -> exit_group(abi or 255)
  let _c = wr_u32(e, 120, 113848) + wr_u32(e, 124, 838807808) + wr_u32(e, 128, 113398) + wr_u32(e, 132, 84869120) + wr_u32(e, 136, 4286957449) + wr_u32(e, 140, 4290708857) + wr_u32(e, 144, 3087007744) + wr_u32(e, 148, 231) + buf_set_byte(e, 152, 15) + buf_set_byte(e, 153, 5) in
  154 + (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _c) * 0;


effect(proc, fs_rw, mmap, close, exit_group) fn run_landlock_probe(b:int) -> int =
  let elf_buf = b in
  let _em = emit_probe_elf(elf_buf) in
  // path = "/tmp/gs_ll_<pid>\0" at b+1024
  let _p0 = wr_u32(b, 1024, 1886221359) + wr_u32(b, 1028, 1601398575) + buf_set_byte(b, 1032, 108) + buf_set_byte(b, 1033, 108) + buf_set_byte(b, 1034, 95) in
  let pid = sys_getpid() in
  let plen = fmt_uint(b, 1035, pid) in
  let _pz = buf_set_byte(b, 1035 + plen, 0) in
  let _k0 = (_em + _p0 + plen + _pz) * 0 in
  let path = b + 1024 + _k0 in
  // O_WRONLY | O_CREAT | O_TRUNC = 1 | 64 | 512 = 577
  let fd = sys_openat(-100, path, 577, 448) in
  fd < 0 ? -1 :
  let _wr = sys_write(fd, elf_buf, 154) in
  let _ch = sys_fchmod(fd, 448) in
  let _cl = sys_close(fd) in
  let _av = wr_u64(b, 2048, path) + wr_u64(b, 2056, 0) in
  let _ev = wr_u64(b, 2064, 0) in
  let _st = wr_u32(b, 2080, 0) in
  let _k1 = (_wr + _ch + _cl + _av + _ev + _st) * 0 in
  let cpid = sys_fork() + _k1 in
  cpid < 0 ? (let _u = sys_unlinkat(-100, path, 0) in -1) :
  cpid == 0 ? (let _x = sys_execve(path, b + 2048, b + 2064) in sys_exit(255 + _x * 0)) :
  let _w = sys_wait4(cpid, b + 2080, 0, 0) in
  let _u = sys_unlinkat(-100, path, 0) in
  let status = rd_u32(b, 2080 + (_w + _u) * 0) in
  (status & 127) != 0 ? -1 : ((status >> 8) & 255);

effect(proc, fs_rw, mmap, close, write, exit_group) fn main() -> int =
  let b = sys_mmap_rw(16384) in
  let argc = cli_argc() in
  let abi = run_landlock_probe(b) in
  (abi <= 0 || abi >= 255) ? (
    let _e = wr_u32(b, 4096, 1279869254) + wr_u32(b, 4100, 1919950906) + wr_u32(b, 4104, 1768711781) + wr_u32(b, 4108, 762603623) + wr_u32(b, 4112, 1684955500) + wr_u32(b, 4116, 1801678700) + wr_u32(b, 4120, 1768055085) + buf_set_byte(b, 4124, 10) in
    let _w = sys_write(2, b + 4096 + _e * 0, 29) in
    sys_exit(1 + _w * 0)
  ) :
  let mode_abi = argc >= 2 ? (
    let a1 = cli_argv_ptr(1) in
    (cstr_len(a1) == 5 && buf_byte(a1, 0) == 45 && buf_byte(a1, 1) == 45 && buf_byte(a1, 2) == 97 && buf_byte(a1, 3) == 98 && buf_byte(a1, 4) == 105) ? 1 : 0
  ) : 0 in
  let mode_self = argc >= 2 ? (
    let a1 = cli_argv_ptr(1) in
    (cstr_len(a1) == 11 && buf_byte(a1, 0) == 45 && buf_byte(a1, 1) == 45 && buf_byte(a1, 2) == 115 && buf_byte(a1, 3) == 101 && buf_byte(a1, 4) == 108 && buf_byte(a1, 5) == 102 && buf_byte(a1, 6) == 45 && buf_byte(a1, 7) == 116 && buf_byte(a1, 8) == 101 && buf_byte(a1, 9) == 115 && buf_byte(a1, 10) == 116) ? 1 : 0
  ) : 0 in
  let min_abi = argc >= 3 ? (
    let m = parse_uint(cli_argv_ptr(2)) in m > 0 ? m : 6
  ) : 6 in
  mode_abi == 1 ? (
    let nlen = fmt_uint(b, 4096, abi) in
    let _nl = buf_set_byte(b, 4096 + nlen, 10) in
    let _w = sys_write(1, b + 4096 + _nl * 0, nlen + 1) in
    sys_exit(0 + _w * 0)
  ) :
  mode_self == 1 ? (
    let _0 = wr_u32(b, 4096, 1281315655) + wr_u32(b, 4100, 1279544897) + wr_u32(b, 4104, 1598767951) + wr_u32(b, 4108, 1598636609) + wr_u32(b, 4112, 1179403603) + wr_u32(b, 4116, 1414743380) + wr_u32(b, 4120, 1396789309) + wr_u32(b, 4124, 1095508051) + wr_u32(b, 4128, 1330398286) + wr_u32(b, 4132, 1096764227) + buf_set_byte(b, 4136, 66) + buf_set_byte(b, 4137, 73) + buf_set_byte(b, 4138, 61) in
    let nlen = fmt_uint(b, 4139, abi) in
    let _nl = buf_set_byte(b, 4139 + nlen, 10) in
    let _w = sys_write(1, b + 4096 + (_0 + _nl) * 0, 43 + nlen + 1) in
    sys_exit(0 + _w * 0)
  ) :
  abi >= min_abi ? (
    let _0 = wr_u32(b, 4096, 1397965136) + wr_u32(b, 4100, 1919950906) + wr_u32(b, 4104, 1768711781) + wr_u32(b, 4108, 762603623) + wr_u32(b, 4112, 1684955500) + wr_u32(b, 4116, 1801678700) + wr_u32(b, 4120, 1768055085) + wr_u32(b, 4124, 1095510048) + wr_u32(b, 4128, 1330398286) + wr_u32(b, 4132, 1096764227) + buf_set_byte(b, 4136, 66) + buf_set_byte(b, 4137, 73) + buf_set_byte(b, 4138, 61) in
    let nlen = fmt_uint(b, 4139, abi) in
    let _2 = buf_set_byte(b, 4139 + nlen, 41) + buf_set_byte(b, 4140 + nlen, 10) in
    let _w = sys_write(1, b + 4096 + (_0 + _2) * 0, 43 + nlen + 2) in
    sys_exit(0 + _w * 0)
  ) : (
    let _0 = wr_u32(b, 4096, 1279869254) + wr_u32(b, 4100, 1919950906) + wr_u32(b, 4104, 1768711781) + wr_u32(b, 4108, 762603623) + wr_u32(b, 4112, 1684955500) + wr_u32(b, 4116, 1801678700) + wr_u32(b, 4120, 1768055085) + wr_u32(b, 4124, 1312902176) + wr_u32(b, 4128, 1129270340) + wr_u32(b, 4132, 1111580491) + buf_set_byte(b, 4136, 73) + buf_set_byte(b, 4137, 61) in
    let nlen = fmt_uint(b, 4138, abi) in
    let _nl = buf_set_byte(b, 4138 + nlen, 10) in
    let _w = sys_write(2, b + 4096 + (_0 + _nl) * 0, 42 + nlen + 1) in
    sys_exit(1 + _w * 0)
  );
