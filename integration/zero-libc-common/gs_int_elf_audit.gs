// Pure-GS zero-libc replacement for integration/zero-libc-common/gs_int_elf_audit.c
// Audits ELF64 x86-64 binaries in-process using openat(O_RDONLY|O_NOFOLLOW|O_CLOEXEC).

fn rd16(b:int, off:int) -> int =
  buf_byte(b, off) | (buf_byte(b, off + 1) << 8);

fn rd32(b:int, off:int) -> int =
  buf_byte(b, off) | (buf_byte(b, off + 1) << 8) |
  (buf_byte(b, off + 2) << 16) | (buf_byte(b, off + 3) << 24);

fn rd64(b:int, off:int) -> int =
  buf_byte(b, off) |
  (buf_byte(b, off + 1) << 8) |
  (buf_byte(b, off + 2) << 16) |
  (buf_byte(b, off + 3) << 24) |
  (buf_byte(b, off + 4) << 32) |
  (buf_byte(b, off + 5) << 40) |
  (buf_byte(b, off + 6) << 48) |
  (buf_byte(b, off + 7) << 56);

fn wr64(b:int, off:int, v:int) -> int =
  buf_set_byte(b, off, v & 255) +
  buf_set_byte(b, off + 1, (v >> 8) & 255) +
  buf_set_byte(b, off + 2, (v >> 16) & 255) +
  buf_set_byte(b, off + 3, (v >> 24) & 255) +
  buf_set_byte(b, off + 4, (v >> 32) & 255) +
  buf_set_byte(b, off + 5, (v >> 40) & 255) +
  buf_set_byte(b, off + 6, (v >> 48) & 255) +
  buf_set_byte(b, off + 7, (v >> 56) & 255);

effect(mmap)
fn wch(b:int, c:int) -> int =
  let p = rd64(b, 8) in
  (buf_set_byte(b, 4096 + p, c) + wr64(b, 8, p + 1)) != 999999999 ? b : b;

effect(mmap)
fn rst(b:int) -> int =
  wr64(b, 8, 0) != 999999999 ? b : b;

effect(mmap, write)
fn fls(b:int, fd:int) -> int =
  let n = rd64(b, 8) in
  let w = n > 0 ? sys_write(fd, b + 4096, n) : 0 in
  w >= (0 - 1000000) ? b : b;

effect(mmap)
fn copy_arg_step(b:int, i:int) -> int =
  let c = cli_argv_byte(rd64(b, 16), i) in
  let z = rd64(b, 104) != 0 ? 0 : (c == 0 ? wr64(b, 104, 1) : (buf_set_byte(b, 3072 + i, c) + wr64(b, 24, i + 1))) in
  z != 999999999 ? b : b;

effect(mmap)
fn copy_arg_to_path(b:int, idx:int) -> int =
  let z0 = wr64(b, 16, idx) + wr64(b, 24, 0) + wr64(b, 104, 0) in
  let b1 = z0 != 999999999 ? iterate(copy_arg_step, 1000, b) : b in
  let n = rd64(b1, 24) in
  buf_set_byte(b1, 3072 + n, 0) != 999999999 ? b1 : b1;

effect(mmap)
fn out_arg_step(b:int, i:int) -> int =
  wch(b, buf_byte(b, 3072 + i));

effect(mmap)
fn out_path(b:int) -> int =
  iterate(out_arg_step, rd64(b, 24), b);

// Memory map:
//   0: total read
//   8: out len (buf at 4096)
//  16: cur arg idx
//  24: cur path len
//  32: fd
//  40: read stop
//  48: e_phoff
//  56: e_phentsize
//  64: interp count
//  72: dyn count
//  80: nx_ok
//  88: pass count
//  96: fail count
// 104: copy stop
// 3072..4095: path
// 4096..6143: out buf
// 65536..131071: file buf (65536 B)

effect(mmap, read)
fn read_step(b:int, _k:int) -> int =
  let st = rd64(b, 40) in
  let fd = rd64(b, 32) in
  let tot = rd64(b, 0) in
  let z = (st != 0 || tot >= 65536) ? 0 :
    (let n = sys_read(fd, b + 65536 + tot, 65536 - tot) in
     n < 0 ? wr64(b, 40, 2) : (n == 0 ? wr64(b, 40, 1) : wr64(b, 0, tot + n))) in
  z != 999999999 ? b : b;

effect(mmap)
fn ph_step(b:int, i:int) -> int =
  let phoff = rd64(b, 48) in
  let phent = rd64(b, 56) in
  let off = 65536 + phoff + i * phent in
  let ptype = rd32(b, off) in
  let pflags = rd32(b, off + 4) in
  let z1 = ptype == 3 ? wr64(b, 64, rd64(b, 64) + 1) : 0 in
  let z2 = ptype == 2 ? wr64(b, 72, rd64(b, 72) + 1) : 0 in
  let z3 = (ptype == 1685382481 && (pflags & 1) != 0) ? wr64(b, 80, 0) : 0 in
  (z1 + z2 + z3) != 999999999 ? b : b;

effect(mmap, openat, read, close)
fn audit_one(b:int, idx:int) -> int =
  let b1 = copy_arg_to_path(b, idx) in
  let fd = sys_openat(0 - 100, b1 + 3072, 655360, 0) in
  fd < 0 ? 3 :
  (let z0 = wr64(b1, 0, 0) + wr64(b1, 32, fd) + wr64(b1, 40, 0) in
   let b2 = z0 != 999999999 ? iterate(read_step, 128, b1) : b1 in
   let cl = sys_close(fd) in
   let st = cl >= (0 - 1000000) ? rd64(b2, 40) : 2 in
   let n = rd64(b2, 0) in
   st == 2 ? 4 :
   (n < 64 ? 5 :
    ((buf_byte(b2, 65536) != 127 || buf_byte(b2, 65537) != 69 || buf_byte(b2, 65538) != 76 || buf_byte(b2, 65539) != 70) ? 6 :
     ((buf_byte(b2, 65540) != 2 || buf_byte(b2, 65541) != 1) ? 7 :
      (rd16(b2, 65554) != 62 ? 8 :
       (let phoff = rd64(b2, 65568) in
        let phent = rd16(b2, 65590) in
        let phnum = rd16(b2, 65592) in
        (phent < 56 || phoff + phnum * phent > n) ? 9 :
        (let z1 = wr64(b2, 48, phoff) + wr64(b2, 56, phent) + wr64(b2, 64, 0) + wr64(b2, 72, 0) + wr64(b2, 80, 1) in
         let b3 = z1 != 999999999 ? iterate(ph_step, phnum, b2) : b2 in
         (rd64(b3, 64) == 0 && rd64(b3, 72) == 0 && rd64(b3, 80) == 1) ? 0 : 10)))))));

effect(mmap)
fn emit_ok(b:int) -> int =
  let b1 = rst(b) in
  let b2 = wch(wch(wch(wch(wch(wch(wch(wch(wch(b1, 69), 76), 70), 54), 52), 95), 79), 75), 32) in
  let b3 = out_path(b2) in
  let b4 = wch(wch(wch(wch(wch(wch(wch(wch(wch(wch(b3, 32), 73), 78), 84), 69), 82), 80), 61), 48), 32) in
  let b5 = wch(wch(wch(wch(wch(wch(b4, 68), 89), 78), 61), 48), 32) in
  wch(wch(wch(wch(wch(b5, 78), 88), 61), 49), 10);

effect(mmap)
fn emit_fail(b:int, rc:int) -> int =
  let b1 = rst(b) in
  let b2 = wch(wch(wch(wch(wch(wch(wch(wch(wch(wch(wch(b1, 69), 76), 70), 54), 52), 95), 70), 65), 73), 76), 32) in
  let b3 = out_path(b2) in
  wch(wch(wch(wch(wch(wch(b3, 32), 114), 99), 61), 48 + (rc - (rc / 10) * 10)), 10);

effect(mmap, openat, read, close, write)
fn loop_step(b:int, i:int) -> int =
  let rc = audit_one(b, i + 1) in
  rc == 0 ?
    (let bf = fls(emit_ok(b), 1) in
     wr64(bf, 88, rd64(bf, 88) + 1) != 999999999 ? bf : bf) :
    (let bf = fls(emit_fail(b, rc), 2) in
     wr64(bf, 96, rd64(bf, 96) + 1) != 999999999 ? bf : bf);

effect(mmap, write, exit_group)
fn emit_err_argc(b:int) -> int =
  let b1 = rst(b) in
  let b2 = wch(wch(wch(wch(wch(wch(wch(wch(wch(b1, 69), 82), 82), 95), 65), 82), 71), 67), 10) in
  let bf = fls(b2, 2) in
  sys_exit(bf >= (0 - 1000000) ? 2 : 2);

effect(mmap, openat, read, close, write, exit_group)
fn main() -> int =
  let b = sys_mmap_rw(131072) in
  let ac = cli_argc() in
  ac < 2 ? emit_err_argc(b) :
  (let z0 = wr64(b, 88, 0) + wr64(b, 96, 0) in
   let bf = z0 != 999999999 ? iterate(loop_step, ac - 1, b) : b in
   let pass = rd64(bf, 88) in
   let fail = rd64(bf, 96) in
   sys_exit((fail == 0 && pass > 0) ? 0 : 1));
