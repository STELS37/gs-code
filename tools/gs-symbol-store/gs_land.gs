// Pure-GS zero-libc serialized landing gate
// Supports two txlog formats under exclusive lockfile (O_CREAT|O_EXCL|O_NOFOLLOW|O_CLOEXEC, 0600):
//   1. Hash-chained TSV: <seq>\t<prev_hex16>\t<hash_hex16>\t<target_path>\t<payload>\n
//      Atomic materialization: <target>.tmp -> fsync -> close -> rename.
//   2. Symbol-store JSONL (gs_symstore_occ.gs txlog.jsonl):
//      {"ok":true,"sym":"<sym>","base":"<base>","sha":"<sha64>"}\n

fn sget_step(acc:int, i:int, st:int, idx:int) -> int =
  acc | (buf_byte(st, idx * 8 + i) << (i << 3));

fn sget(st:int, idx:int) -> int =
  iterate(sget_step, 8, 0, st, idx);

fn sset_step(acc:int, i:int, st:int, idx:int, v:int) -> int =
  acc + buf_set_byte(st, idx * 8 + i, (v >> (i << 3)) & 255);

effect(mmap)
fn sset(st:int, idx:int, v:int) -> int =
  let z = iterate(sset_step, 8, 0, st, idx, v) in
  st + (z & 0);

fn at_fdcwd() -> int = 0 - 100;
fn o_rd_flags() -> int = 655360;
fn o_lock_flags() -> int = 655553;
fn o_tmp_flags() -> int = 655937;
fn mode_0600() -> int = 384;

fn fnv_init() -> int = 1091234567890123;
fn fnv_prime() -> int = 1099511628211;
fn fnv_mask() -> int = 1152921504606846975;

fn fnv_byte(h:int, b:int) -> int =
  ((h ^ (b & 255)) * fnv_prime()) & fnv_mask();

fn fnv_buf_step(h:int, i:int, st:int, base:int, n:int) -> int =
  i >= n ? h : fnv_byte(h, buf_byte(st, base + i));

fn fnv_buf(h:int, st:int, base:int, n:int) -> int =
  iterate(fnv_buf_step, n, h, st, base, n);

fn hex_char(v:int) -> int =
  let d = v & 15 in
  d < 10 ? (48 + d) : (87 + d);

fn hex_val(c:int) -> int =
  (c >= 48 && c <= 57) ? (c - 48) :
  ((c >= 97 && c <= 102) ? (c - 87) :
  ((c >= 65 && c <= 70) ? (c - 55) : (0 - 1)));

fn is_hex_byte(c:int) -> int =
  hex_val(c) >= 0 ? 1 : 0;

effect(mmap)
fn fmt_hex16_step(st:int, i:int, off:int, v:int) -> int =
  let sh = (15 - i) << 2 in
  let z = buf_set_byte(st, off + i, hex_char(v >> sh)) in
  st + (z & 0);

effect(mmap)
fn fmt_hex16(st:int, off:int, v:int) -> int =
  iterate(fmt_hex16_step, 16, st, off, v);

fn parse_hex16_step(acc:int, i:int, st:int, off:int) -> int =
  acc < 0 ? acc :
  (let d = hex_val(buf_byte(st, off + i)) in
   d < 0 ? (0 - 1) : ((acc << 4) | d));

fn parse_hex16(st:int, off:int) -> int =
  iterate(parse_hex16_step, 16, 0, st, off);

fn check_hex64_step(ok:int, i:int, st:int, off:int) -> int =
  ok == 0 ? 0 : is_hex_byte(buf_byte(st, off + i));

fn check_hex64(st:int, off:int) -> int =
  iterate(check_hex64_step, 64, 1, st, off);

fn parse_dec_step(acc:int, i:int, st:int, off:int, len:int) -> int =
  (i >= len || acc < 0) ? acc :
  (let c = buf_byte(st, off + i) in
   (c >= 48 && c <= 57) ? (acc * 10 + (c - 48)) : (0 - 1));

fn parse_dec(st:int, off:int, len:int) -> int =
  len <= 0 ? (0 - 1) : iterate(parse_dec_step, len, 0, st, off, len);

effect(mmap)
fn copy_argv_step(st:int, j:int) -> int =
  sget(st, 0) != 0 ? st :
  (let c = cli_argv_byte(sget(st, 7), j) in
   let z = (c < 0 || c == 0) ? (sset(st, 0, 1) + buf_set_byte(st, 3584 + j, 0)) :
                               buf_set_byte(st, 3584 + j, c) in
   st + (z & 0));

effect(mmap)
fn copy_argv_at(st:int, idx:int) -> int =
  let st1 = sset(sset(st, 0, 0), 7, idx) in
  let z = buf_set_byte(st1, 3584 + 511, 0) in
  iterate(copy_argv_step, 510, st1) + (z & 0);

effect(mmap)
fn copy_bytes_step(st:int, i:int, dst:int, src:int, n:int) -> int =
  i >= n ? st :
  (let z = buf_set_byte(st, dst + i, buf_byte(st, src + i)) in st + (z & 0));

effect(mmap)
fn copy_bytes(st:int, dst:int, src:int, n:int) -> int =
  iterate(copy_bytes_step, n, st, dst, src, n);

fn slen_step(st:int, j:int, base:int) -> int =
  sget(st, 0) != 0 ? st :
  (buf_byte(st, base + j) == 0 ? sset(st, 0, j + 1) : st);

effect(mmap)
fn cstr_len(st:int, base:int, cap:int) -> int =
  let st1 = sset(st, 0, 0) in
  let st2 = iterate(slen_step, cap, st1, base) in
  let r = sget(st2, 0) in
  r > 0 ? (r - 1) : cap;

fn is_eq4(st:int, off:int, b0:int, b1:int, b2:int, b3:int) -> int =
  (buf_byte(st, off) == b0 && buf_byte(st, off + 1) == b1 &&
   buf_byte(st, off + 2) == b2 && buf_byte(st, off + 3) == b3) ? 1 : 0;

fn is_help_arg(st:int, off:int) -> int =
  (is_eq4(st, off, 45, 45, 104, 101) != 0 &&
   buf_byte(st, off + 4) == 108 && buf_byte(st, off + 5) == 112 && buf_byte(st, off + 6) == 0) ? 1 :
  ((buf_byte(st, off) == 45 && buf_byte(st, off + 1) == 104 && buf_byte(st, off + 2) == 0) ? 1 : 0);

fn is_selftest_arg(st:int, off:int) -> int =
  (is_eq4(st, off, 45, 45, 115, 101) != 0 &&
   is_eq4(st, off + 4, 108, 102, 116, 101) != 0 &&
   buf_byte(st, off + 8) == 115 && buf_byte(st, off + 9) == 116 && buf_byte(st, off + 10) == 0) ? 1 : 0;

fn is_dry_run_arg(st:int, off:int) -> int =
  (is_eq4(st, off, 45, 45, 100, 114) != 0 &&
   is_eq4(st, off + 4, 121, 45, 114, 117) != 0 &&
   buf_byte(st, off + 8) == 110 && buf_byte(st, off + 9) == 0) ? 1 : 0;

fn is_txlog_arg(st:int, off:int) -> int =
  (is_eq4(st, off, 45, 45, 116, 120) != 0 &&
   buf_byte(st, off + 4) == 108 && buf_byte(st, off + 5) == 111 &&
   buf_byte(st, off + 6) == 103 && buf_byte(st, off + 7) == 0) ? 1 : 0;

effect(mmap)
fn put_u64_step(st:int, i:int) -> int =
  let p = sget(st, 0) in
  let n = sget(st, 1) in
  p == 0 ? st :
  (let q = p / 10 in
   let r = p - q * 10 in
   let z = buf_set_byte(st, 4200 - n, 48 + r) in
   sset(sset(st, 0, q), 1, n + 1) + (z & 0));

effect(mmap, write)
fn emit_u64(st:int, fd:int, v:int) -> int =
  v == 0 ?
  (let z = buf_set_byte(st, 4096, 48) in
   let w = sys_write(fd, st + 4096, 1) in
   st + ((z + w) & 0)) :
  (let st1 = sset(sset(st, 0, v), 1, 0) in
   let st2 = iterate(put_u64_step, 20, st1) in
   let n = sget(st2, 1) in
   let w = sys_write(fd, st2 + 4201 - n, n) in
   st2 + (w & 0));

effect(mmap, write)
fn emit_usage(st:int) -> int =
  let z0 = buf_set_byte(st, 4096, 117) + buf_set_byte(st, 4097, 115) +
           buf_set_byte(st, 4098, 97)  + buf_set_byte(st, 4099, 103) +
           buf_set_byte(st, 4100, 101) + buf_set_byte(st, 4101, 58)  +
           buf_set_byte(st, 4102, 32)  + buf_set_byte(st, 4103, 103) +
           buf_set_byte(st, 4104, 115) + buf_set_byte(st, 4105, 95)  +
           buf_set_byte(st, 4106, 108) + buf_set_byte(st, 4107, 97)  +
           buf_set_byte(st, 4108, 110) + buf_set_byte(st, 4109, 100) +
           buf_set_byte(st, 4110, 32)  + buf_set_byte(st, 4111, 91)  +
           buf_set_byte(st, 4112, 45)  + buf_set_byte(st, 4113, 45)  +
           buf_set_byte(st, 4114, 104) + buf_set_byte(st, 4115, 101) in
  let z1 = buf_set_byte(st, 4116, 108) + buf_set_byte(st, 4117, 112) +
           buf_set_byte(st, 4118, 124) + buf_set_byte(st, 4119, 45)  +
           buf_set_byte(st, 4120, 45)  + buf_set_byte(st, 4121, 115) +
           buf_set_byte(st, 4122, 101) + buf_set_byte(st, 4123, 108) +
           buf_set_byte(st, 4124, 102) + buf_set_byte(st, 4125, 116) +
           buf_set_byte(st, 4126, 101) + buf_set_byte(st, 4127, 115) +
           buf_set_byte(st, 4128, 116) + buf_set_byte(st, 4129, 124) +
           buf_set_byte(st, 4130, 45)  + buf_set_byte(st, 4131, 45)  +
           buf_set_byte(st, 4132, 100) + buf_set_byte(st, 4133, 114) +
           buf_set_byte(st, 4134, 121) + buf_set_byte(st, 4135, 45) in
  let z2 = buf_set_byte(st, 4136, 114) + buf_set_byte(st, 4137, 117) +
           buf_set_byte(st, 4138, 110) + buf_set_byte(st, 4139, 93)  +
           buf_set_byte(st, 4140, 32)  + buf_set_byte(st, 4141, 45)  +
           buf_set_byte(st, 4142, 45)  + buf_set_byte(st, 4143, 116) +
           buf_set_byte(st, 4144, 120) + buf_set_byte(st, 4145, 108) +
           buf_set_byte(st, 4146, 111) + buf_set_byte(st, 4147, 103) +
           buf_set_byte(st, 4148, 32)  + buf_set_byte(st, 4149, 60)  +
           buf_set_byte(st, 4150, 112) + buf_set_byte(st, 4151, 97)  +
           buf_set_byte(st, 4152, 116) + buf_set_byte(st, 4153, 104) +
           buf_set_byte(st, 4154, 62)  + buf_set_byte(st, 4155, 10) in
  let w = sys_write(1, st + 4096 + ((z0 + z1 + z2) & 0), 60) in
  w;

effect(mmap, write)
fn emit_bool(st:int, v:int) -> int =
  v != 0 ?
  (let z = buf_set_byte(st, 4096, 116) + buf_set_byte(st, 4097, 114) +
           buf_set_byte(st, 4098, 117) + buf_set_byte(st, 4099, 101) in
   let w = sys_write(1, st + 4096 + (z & 0), 4) in
   st + (w & 0)) :
  (let z = buf_set_byte(st, 4096, 102) + buf_set_byte(st, 4097, 97) +
           buf_set_byte(st, 4098, 108) + buf_set_byte(st, 4099, 115) +
           buf_set_byte(st, 4100, 101) in
   let w = sys_write(1, st + 4096 + (z & 0), 5) in
   st + (w & 0));

effect(mmap, write)
fn emit_status(st:int, ok:int, applied:int, skipped:int, lock_busy:int, hash_mm:int) -> int =
  let z0 = buf_set_byte(st, 4096, 123) + buf_set_byte(st, 4097, 34) +
           buf_set_byte(st, 4098, 111) + buf_set_byte(st, 4099, 107) +
           buf_set_byte(st, 4100, 34)  + buf_set_byte(st, 4101, 58) in
  let w0 = sys_write(1, st + 4096 + (z0 & 0), 6) in
  let st1 = emit_bool(st + (w0 & 0), ok) in
  let z1 = buf_set_byte(st1, 4096, 44)  + buf_set_byte(st1, 4097, 34) +
           buf_set_byte(st1, 4098, 97)  + buf_set_byte(st1, 4099, 112) +
           buf_set_byte(st1, 4100, 112) + buf_set_byte(st1, 4101, 108) +
           buf_set_byte(st1, 4102, 105) + buf_set_byte(st1, 4103, 101) +
           buf_set_byte(st1, 4104, 100) + buf_set_byte(st1, 4105, 34) +
           buf_set_byte(st1, 4106, 58) in
  let w1 = sys_write(1, st1 + 4096 + (z1 & 0), 11) in
  let st2 = emit_u64(st1 + (w1 & 0), 1, applied) in
  let z2 = buf_set_byte(st2, 4096, 44)  + buf_set_byte(st2, 4097, 34) +
           buf_set_byte(st2, 4098, 115) + buf_set_byte(st2, 4099, 107) +
           buf_set_byte(st2, 4100, 105) + buf_set_byte(st2, 4101, 112) +
           buf_set_byte(st2, 4102, 112) + buf_set_byte(st2, 4103, 101) +
           buf_set_byte(st2, 4104, 100) + buf_set_byte(st2, 4105, 34) +
           buf_set_byte(st2, 4106, 58) in
  let w2 = sys_write(1, st2 + 4096 + (z2 & 0), 11) in
  let st3 = emit_u64(st2 + (w2 & 0), 1, skipped) in
  let z3 = buf_set_byte(st3, 4096, 44)  + buf_set_byte(st3, 4097, 34) +
           buf_set_byte(st3, 4098, 108) + buf_set_byte(st3, 4099, 111) +
           buf_set_byte(st3, 4100, 99)  + buf_set_byte(st3, 4101, 107) +
           buf_set_byte(st3, 4102, 95)  + buf_set_byte(st3, 4103, 98) +
           buf_set_byte(st3, 4104, 117) + buf_set_byte(st3, 4105, 115) +
           buf_set_byte(st3, 4106, 121) + buf_set_byte(st3, 4107, 34) +
           buf_set_byte(st3, 4108, 58) in
  let w3 = sys_write(1, st3 + 4096 + (z3 & 0), 13) in
  let st4 = emit_bool(st3 + (w3 & 0), lock_busy) in
  let z4 = buf_set_byte(st4, 4096, 44)  + buf_set_byte(st4, 4097, 34) +
           buf_set_byte(st4, 4098, 104) + buf_set_byte(st4, 4099, 97) +
           buf_set_byte(st4, 4100, 115) + buf_set_byte(st4, 4101, 104) +
           buf_set_byte(st4, 4102, 95)  + buf_set_byte(st4, 4103, 109) +
           buf_set_byte(st4, 4104, 105) + buf_set_byte(st4, 4105, 115) +
           buf_set_byte(st4, 4106, 109) + buf_set_byte(st4, 4107, 97) +
           buf_set_byte(st4, 4108, 116) + buf_set_byte(st4, 4109, 99) +
           buf_set_byte(st4, 4110, 104) + buf_set_byte(st4, 4111, 34) +
           buf_set_byte(st4, 4112, 58) in
  let w4 = sys_write(1, st4 + 4096 + (z4 & 0), 17) in
  let st5 = emit_bool(st4 + (w4 & 0), hash_mm) in
  let z5 = buf_set_byte(st5, 4096, 125) + buf_set_byte(st5, 4097, 10) in
  let w5 = sys_write(1, st5 + 4096 + (z5 & 0), 2) in
  w5 >= 0 ? 0 : (0 - 1);

effect(openat, read, close, mmap)
fn read_loop_step(st:int, i:int, fd:int, base:int, cap:int) -> int =
  sget(st, 0) != 0 ? st :
  (let pos = sget(st, 1) in
   let rem = cap - pos in
   rem <= 0 ? sset(st, 0, 1) :
   (let n = sys_read(fd, st + base + pos, rem > 4096 ? 4096 : rem) in
    n <= 0 ? sset(st, 0, n < 0 ? 2 : 1) : sset(st, 1, pos + n)));

effect(openat, read, close, mmap)
fn read_all_file(st:int, path_off:int, dst_off:int, cap:int) -> int =
  let fd = sys_openat(at_fdcwd(), st + path_off, o_rd_flags(), 0) in
  fd < 0 ? (0 - 1) :
  (let st1 = sset(sset(st, 0, 0), 1, 0) in
   let st2 = iterate(read_loop_step, 128, st1, fd, dst_off, cap) in
   let cl = sys_close(fd) in
   let err = sget(st2, 0) in
   let n = sget(st2, 1) in
   (cl & 0) + (err == 2 ? (0 - 1) : n));

effect(mmap, write)
fn write_all_step(st:int, i:int, fd:int, base:int, total:int) -> int =
  sget(st, 0) != 0 ? st :
  (let pos = sget(st, 1) in
   pos >= total ? sset(st, 0, 1) :
   (let n = sys_write(fd, st + base + pos, total - pos) in
    n <= 0 ? sset(st, 0, 2) : sset(st, 1, pos + n)));

effect(openat, read, close, mmap, write)
fn atomic_write_file(st:int, target_off:int, data_off:int, data_len:int) -> int =
  let tlen = cstr_len(st, target_off, 500) in
  let st1 = copy_bytes(st, 3072, target_off, tlen) in
  let z = buf_set_byte(st1, 3072 + tlen, 46) +
          buf_set_byte(st1, 3072 + tlen + 1, 116) +
          buf_set_byte(st1, 3072 + tlen + 2, 109) +
          buf_set_byte(st1, 3072 + tlen + 3, 112) +
          buf_set_byte(st1, 3072 + tlen + 4, 0) in
  let fd = sys_openat(at_fdcwd(), st1 + 3072 + (z & 0), o_tmp_flags(), mode_0600()) in
  fd < 0 ? (0 - 1) :
  (let st2 = sset(sset(st1, 0, 0), 1, 0) in
   let st3 = iterate(write_all_step, 128, st2, fd, data_off, data_len) in
   let fs = sys_fsync(fd) in
   let cl = sys_close(fd) in
   let err = sget(st3, 0) in
   (err == 2 || fs < 0 || cl < 0) ?
     (let u = sys_unlink(st3 + 3072) in (u & 0) + (0 - 1)) :
     (let rn = sys_rename(st3 + 3072, st3 + target_off) in
      rn < 0 ? (let u = sys_unlink(st3 + 3072) in (u & 0) + (0 - 1)) : 0));

effect(mmap)
fn build_lock_path(st:int) -> int =
  let tlen = cstr_len(st, 1024, 500) in
  let st1 = copy_bytes(st, 2048, 1024, tlen) in
  let z = buf_set_byte(st1, 2048 + tlen, 46) +
          buf_set_byte(st1, 2048 + tlen + 1, 108) +
          buf_set_byte(st1, 2048 + tlen + 2, 111) +
          buf_set_byte(st1, 2048 + tlen + 3, 99) +
          buf_set_byte(st1, 2048 + tlen + 4, 107) +
          buf_set_byte(st1, 2048 + tlen + 5, 0) in
  st1 + (z & 0);

effect(openat, close, mmap, write, getpid)
fn write_pid_to_lock(st:int, fd:int) -> int =
  let pid = sys_getpid() in
  let st1 = sset(sset(st, 0, pid > 0 ? pid : 1), 1, 0) in
  let st2 = iterate(put_u64_step, 20, st1) in
  let n = sget(st2, 1) in
  let z = buf_set_byte(st2, 4201, 10) in
  let w = sys_write(fd, st2 + (4201 - n) + (z & 0), n + 1) in
  w >= 0 ? 0 : (0 - 1);

fn trim_dec_len(st:int, off:int, n:int) -> int =
  n <= 0 ? 0 :
  (let c = buf_byte(st, off + n - 1) in
   (c == 10 || c == 13 || c == 32) ? (n - 1) : n);

effect(mmap)
fn build_proc_stat_path(st:int, pid:int) -> int =
  let z0 = buf_set_byte(st, 5120, 47) + buf_set_byte(st, 5121, 112) +
           buf_set_byte(st, 5122, 114) + buf_set_byte(st, 5123, 111) +
           buf_set_byte(st, 5124, 99) + buf_set_byte(st, 5125, 47) in
  let st1 = sset(sset(st + (z0 & 0), 0, pid), 1, 0) in
  let st2 = iterate(put_u64_step, 20, st1) in
  let n = sget(st2, 1) in
  let st3 = copy_bytes(st2, 5126, 4201 - n, n) in
  let z1 = buf_set_byte(st3, 5126 + n, 47) +
           buf_set_byte(st3, 5126 + n + 1, 115) +
           buf_set_byte(st3, 5126 + n + 2, 116) +
           buf_set_byte(st3, 5126 + n + 3, 97) +
           buf_set_byte(st3, 5126 + n + 4, 116) +
           buf_set_byte(st3, 5126 + n + 5, 0) in
  st3 + (z1 & 0);

effect(openat, read, close, mmap)
fn lock_pid_is_stale(st:int) -> int =
  let n0 = read_all_file(st, 2048, 5120, 32) in
  n0 <= 0 ? 0 :
  (let n1 = trim_dec_len(st, 5120, n0) in
   let n2 = trim_dec_len(st, 5120, n1) in
   let pid = parse_dec(st, 5120, n2) in
   pid <= 0 ? 0 :
   (let st1 = build_proc_stat_path(st, pid) in
    let pfd = sys_openat(at_fdcwd(), st1 + 5120, o_rd_flags(), 0) in
    pfd >= 0 ? (let cl = sys_close(pfd) in (cl & 0) + 0) : 1));

effect(openat, read, close, mmap, write, getpid)
fn try_create_lock(st:int) -> int =
  let fd = sys_openat(at_fdcwd(), st + 2048, o_lock_flags(), mode_0600()) in
  fd < 0 ? (0 - 1) :
  (let wp = write_pid_to_lock(st, fd) in
   let cl = sys_close(fd) in
   (wp + cl >= -999999999) ? 0 : 0);

effect(openat, read, close, mmap, write, getpid)
fn acquire_lock(st:int) -> int =
  let r0 = try_create_lock(st) in
  r0 == 0 ? 0 :
  (lock_pid_is_stale(st) == 0 ? (0 - 1) :
   (let u = sys_unlink(st + 2048) in
    u >= -999999999 ? try_create_lock(st) : (0 - 1)));

effect(mmap, write)
fn release_lock(st:int) -> int =
  let u = sys_unlink(st + 2048) in
  st + (u & 0);

fn find_byte_step(st:int, i:int, base:int, limit:int, ch:int) -> int =
  sget(st, 0) != 0 ? st :
  (let p = sget(st, 1) + i in
   p >= limit ? sset(st, 0, limit + 1) :
   (buf_byte(st, base + p) == ch ? sset(st, 0, p + 1) : st));

effect(mmap)
fn find_byte(st:int, base:int, pos:int, limit:int, ch:int) -> int =
  let st1 = sset(sset(st, 0, 0), 1, pos) in
  let rem = limit - pos in
  let st2 = rem <= 0 ? sset(st1, 0, limit + 1) :
            iterate(find_byte_step, rem, st1, base, limit, ch) in
  let r = sget(st2, 0) in
  r > 0 ? (r - 1) : limit;

fn jsonl_has_ok_true(st:int, base:int, ls:int, le:int) -> int =
  (le - ls >= 12 &&
   buf_byte(st, base + ls) == 123 &&
   buf_byte(st, base + ls + 1) == 34 &&
   buf_byte(st, base + ls + 2) == 111 &&
   buf_byte(st, base + ls + 3) == 107 &&
   buf_byte(st, base + ls + 4) == 34 &&
   buf_byte(st, base + ls + 5) == 58 &&
   buf_byte(st, base + ls + 6) == 116 &&
   buf_byte(st, base + ls + 7) == 114 &&
   buf_byte(st, base + ls + 8) == 117 &&
   buf_byte(st, base + ls + 9) == 101 &&
   buf_byte(st, base + le - 1) == 125) ? 1 : 0;

fn match_sha_key_step(st:int, i:int, base:int, le:int) -> int =
  sget(st, 0) != 0 ? st :
  (let p = sget(st, 1) + i in
   p + 8 > le ? sset(st, 0, le + 1) :
   ((buf_byte(st, base + p) == 44 &&
     buf_byte(st, base + p + 1) == 34 &&
     buf_byte(st, base + p + 2) == 115 &&
     buf_byte(st, base + p + 3) == 104 &&
     buf_byte(st, base + p + 4) == 97 &&
     buf_byte(st, base + p + 5) == 34 &&
     buf_byte(st, base + p + 6) == 58 &&
     buf_byte(st, base + p + 7) == 34) ? sset(st, 0, p + 1) : st));

fn match_sym_key_step(st:int, i:int, base:int, le:int) -> int =
  sget(st, 0) != 0 ? st :
  (let p = sget(st, 1) + i in
   p + 8 > le ? sset(st, 0, le + 1) :
   ((buf_byte(st, base + p) == 44 &&
     buf_byte(st, base + p + 1) == 34 &&
     buf_byte(st, base + p + 2) == 115 &&
     buf_byte(st, base + p + 3) == 121 &&
     buf_byte(st, base + p + 4) == 109 &&
     buf_byte(st, base + p + 5) == 34 &&
     buf_byte(st, base + p + 6) == 58 &&
     buf_byte(st, base + p + 7) == 34) ? sset(st, 0, p + 1) : st));

fn match_base_key_step(st:int, i:int, base:int, le:int) -> int =
  sget(st, 0) != 0 ? st :
  (let p = sget(st, 1) + i in
   p + 9 > le ? sset(st, 0, le + 1) :
   ((buf_byte(st, base + p) == 44 &&
     buf_byte(st, base + p + 1) == 34 &&
     buf_byte(st, base + p + 2) == 98 &&
     buf_byte(st, base + p + 3) == 97 &&
     buf_byte(st, base + p + 4) == 115 &&
     buf_byte(st, base + p + 5) == 101 &&
     buf_byte(st, base + p + 6) == 34 &&
     buf_byte(st, base + p + 7) == 58 &&
     buf_byte(st, base + p + 8) == 34) ? sset(st, 0, p + 1) : st));

effect(mmap)
fn validate_jsonl_line(st:int, base:int, ls:int, le:int) -> int =
  jsonl_has_ok_true(st, base, ls, le) == 0 ? 0 :
  (let rem = le - ls in
   let st1 = sset(sset(st, 0, 0), 1, ls) in
   let s_sym = iterate(match_sym_key_step, rem, st1, base, le) in
   let r_sym = sget(s_sym, 0) in
   let sym_ok = (r_sym > 0 && r_sym - 1 < le && buf_byte(s_sym, base + r_sym - 1 + 8) != 34) ? 1 : 0 in
   let st2 = sset(sset(s_sym, 0, 0), 1, ls) in
   let s_base = iterate(match_base_key_step, rem, st2, base, le) in
   let r_base = sget(s_base, 0) in
   let base_ok = (r_base > 0 && r_base - 1 < le && buf_byte(s_base, base + r_base - 1 + 9) != 34) ? 1 : 0 in
   let st3 = sset(sset(s_base, 0, 0), 1, ls) in
   let s_sha = iterate(match_sha_key_step, rem, st3, base, le) in
   let r_sha = sget(s_sha, 0) in
   let sha_s = r_sha > 0 ? (r_sha - 1 + 8) : le in
   let sha_ok = (sha_s + 65 <= le && check_hex64(s_sha, base + sha_s) == 1 && buf_byte(s_sha, base + sha_s + 64) == 34) ? 1 : 0 in
   (sym_ok == 1 && base_ok == 1 && sha_ok == 1) ? 1 : 0);

fn compute_entry_hash(st:int, base:int, seq_s:int, seq_len:int, prev_s:int, tgt_s:int, tgt_len:int, pay_s:int, pay_len:int) -> int =
  let h0 = fnv_init() in
  let h1 = fnv_buf(h0, st, base + seq_s, seq_len) in
  let h2 = fnv_byte(h1, 9) in
  let h3 = fnv_buf(h2, st, base + prev_s, 16) in
  let h4 = fnv_byte(h3, 9) in
  let h5 = fnv_buf(h4, st, base + tgt_s, tgt_len) in
  let h6 = fnv_byte(h5, 9) in
  fnv_buf(h6, st, base + pay_s, pay_len);

effect(openat, read, close, mmap, write)
fn process_tsv_line(st:int, ls:int, le:int, mode:int) -> int =
  let base = 32768 in
  let t1 = find_byte(st, base, ls, le, 9) in
  let t2 = t1 < le ? find_byte(st, base, t1 + 1, le, 9) : le in
  let t3 = t2 < le ? find_byte(st, base, t2 + 1, le, 9) : le in
  let t4 = t3 < le ? find_byte(st, base, t3 + 1, le, 9) : le in
  let ok_tabs = (t1 < le && t2 < le && t3 < le && t4 < le) ? 1 : 0 in
  ok_tabs == 0 ? sset(sset(st, 11, 0), 5, 1) :
  (let seq_len = t1 - ls in
   let prev_s = t1 + 1 in
   let prev_len = t2 - prev_s in
   let hash_s = t2 + 1 in
   let hash_len = t3 - hash_s in
   let tgt_s = t3 + 1 in
   let tgt_len = t4 - tgt_s in
   let pay_s = t4 + 1 in
   let pay_len = le - pay_s in
   let seq = parse_dec(st, base + ls, seq_len) in
   let prev_h = prev_len == 16 ? parse_hex16(st, base + prev_s) : (0 - 1) in
   let got_h = hash_len == 16 ? parse_hex16(st, base + hash_s) : (0 - 1) in
   let exp_prev = sget(st, 9) in
   let exp_seq = sget(st, 10) in
   let exp_h = compute_entry_hash(st, base, ls, seq_len, prev_s, tgt_s, tgt_len, pay_s, pay_len) in
   let bad = (seq != exp_seq || prev_h != exp_prev || got_h != exp_h || tgt_len <= 0 || tgt_len >= 500) ? 1 : 0 in
   bad != 0 ? sset(sset(st, 11, 0), 5, 1) :
   (let st1 = sset(sset(st, 9, got_h), 10, exp_seq + 1) in
    mode == 0 ? st1 :
    (let st2 = copy_bytes(st1, 2560, base + tgt_s, tgt_len) in
     let z = buf_set_byte(st2, 2560 + tgt_len, 0) in
     let dry = sget(st2, 6) in
     dry != 0 ? sset(st2 + (z & 0), 3, sget(st2, 3) + 1) :
     (let wr = atomic_write_file(st2 + (z & 0), 2560, base + pay_s, pay_len) in
      wr < 0 ? sset(st2, 11, 0) :
      sset(st2, 2, sget(st2, 2) + 1)))));

effect(mmap)
fn build_landed_path(st:int) -> int =
  let tlen = cstr_len(st, 1024, 500) in
  let st1 = copy_bytes(st, 4608, 1024, tlen) in
  let z = buf_set_byte(st1, 4608 + tlen, 46) +
          buf_set_byte(st1, 4608 + tlen + 1, 108) +
          buf_set_byte(st1, 4608 + tlen + 2, 97) +
          buf_set_byte(st1, 4608 + tlen + 3, 110) +
          buf_set_byte(st1, 4608 + tlen + 4, 100) +
          buf_set_byte(st1, 4608 + tlen + 5, 101) +
          buf_set_byte(st1, 4608 + tlen + 6, 100) +
          buf_set_byte(st1, 4608 + tlen + 7, 0) in
  st1 + (z & 0);

fn match_bytes_eq_step(ok:int, i:int, st:int, a:int, b:int, n:int) -> int =
  (ok == 0 || i >= n) ? ok : (buf_byte(st, a + i) == buf_byte(st, b + i) ? 1 : 0);

fn match_bytes_eq(st:int, a:int, b:int, n:int) -> int =
  iterate(match_bytes_eq_step, n, 1, st, a, b, n);

fn jsonl_find_step(st:int, _i:int, sym_off:int, sym_len:int, sha_off:int, mlen:int) -> int =
  (sget(st, 24) != 0 || sget(st, 25) >= mlen) ? st :
  (let p = sget(st, 25) in
   let nl = find_byte(st, 327680, p, mlen, 10) in
   let llen = nl - p in
   let need = sym_len + 1 + 64 + 1 in
   let hit = (llen >= need &&
              match_bytes_eq(st, 327680 + p, sym_off, sym_len) == 1 &&
              buf_byte(st, 327680 + p + sym_len) == 9 &&
              match_bytes_eq(st, 327680 + p + sym_len + 1, sha_off, 64) == 1 &&
              buf_byte(st, 327680 + p + sym_len + 65) == 9) ? 1 : 0 in
   hit == 1 ? sset(st, 24, 1) : sset(st, 25, nl < mlen ? (nl + 1) : mlen));

effect(mmap)
fn jsonl_entry_exists(st:int, sym_off:int, sym_len:int, sha_off:int, mlen:int) -> int =
  mlen <= 0 ? 0 :
  (let st1 = sset(sset(st, 24, 0), 25, 0) in
   let st2 = iterate(jsonl_find_step, 1024, st1, sym_off, sym_len, sha_off, mlen) in
   sget(st2, 24));

effect(mmap)
fn jsonl_apply_line(st:int, ls:int, le:int) -> int =
  let base = 32768 in
  let rem = le - ls in
  let st1 = sset(sset(st, 0, 0), 1, ls) in
  let s_sym = iterate(match_sym_key_step, rem, st1, base, le) in
  let sym_s = sget(s_sym, 0) - 1 + 8 in
  let sym_e = find_byte(s_sym, base, sym_s, le, 34) in
  let sym_len = sym_e - sym_s in
  let st2 = sset(sset(s_sym, 0, 0), 1, ls) in
  let s_sha = iterate(match_sha_key_step, rem, st2, base, le) in
  let sha_s = sget(s_sha, 0) - 1 + 8 in
  let ch = fnv_buf(sget(s_sha, 19), s_sha, base + ls, rem) in
  let s_ch = sset(s_sha, 19, ch) in
  let mlen = sget(s_ch, 21) in
  (sym_len <= 0 || sym_len >= 256 || sha_s + 64 > le) ?
    sset(sset(s_ch, 11, 0), 5, 1) :
  (jsonl_entry_exists(s_ch, base + sym_s, sym_len, base + sha_s, mlen) == 1 ?
    sset(s_ch, 3, sget(s_ch, 3) + 1) :
   (let add = sym_len + 1 + 64 + 1 + 16 + 1 in
    mlen + add >= 196600 ?
      sset(s_ch, 11, 0) :
    (let s_a1 = copy_bytes(s_ch, 327680 + mlen, base + sym_s, sym_len) in
     let z1 = buf_set_byte(s_a1, 327680 + mlen + sym_len, 9) in
     let s_a2 = copy_bytes(s_a1 + (z1 & 0), 327680 + mlen + sym_len + 1, base + sha_s, 64) in
     let z2 = buf_set_byte(s_a2, 327680 + mlen + sym_len + 65, 9) in
     let s_a3 = fmt_hex16(s_a2 + (z2 & 0), 327680 + mlen + sym_len + 66, ch) in
     let z3 = buf_set_byte(s_a3, 327680 + mlen + sym_len + 82, 10) in
     let s_a4 = sset(sset(s_a3 + (z3 & 0), 21, mlen + add), 23, 1) in
     sset(s_a4, 2, sget(s_a4, 2) + 1))));

effect(openat, read, close, mmap, write)
fn process_line(st:int, ls:int, le:int, mode:int) -> int =
  let first = buf_byte(st, 32768 + ls) in
  first == 123 ?
    (validate_jsonl_line(st, 32768, ls, le) == 0 ?
      sset(sset(st, 11, 0), 5, 1) :
      (mode == 0 ? st : jsonl_apply_line(st, ls, le))) :
    process_tsv_line(st, ls, le, mode);

effect(openat, read, close, mmap, write)
fn txlog_pass_step(st:int, i:int, mode:int) -> int =
  sget(st, 11) == 0 ? st :
  (let pos = sget(st, 12) in
   let n = sget(st, 8) in
   pos >= n ? st :
   (let nl = find_byte(st, 32768, pos, n, 10) in
    let st1 = sset(st, 12, nl < n ? (nl + 1) : n) in
    nl == pos ? st1 : process_line(st1, pos, nl, mode)));

effect(openat, read, close, mmap, write, getpid)
fn run_txlog(st:int, dry:int) -> int =
  let st0 = sset(sset(sset(sset(sset(sset(st, 2, 0), 3, 0), 4, 0), 5, 0), 6, dry), 11, 1) in
  let st1 = build_landed_path(build_lock_path(st0)) in
  let lk = acquire_lock(st1) in
  lk < 0 ? sset(sset(st1, 4, 1), 11, 0) :
  (let n = read_all_file(st1, 1024, 32768, 262144) in
   n < 0 ? release_lock(sset(st1, 11, 0)) :
   (let slen0 = read_all_file(st1, 4608, 327680, 196600) in
    let slen = slen0 > 0 ? slen0 : 0 in
    let st2 = sset(sset(sset(sset(sset(sset(sset(sset(st1, 8, n), 9, 0), 10, 1), 12, 0), 19, fnv_init()), 20, slen), 21, slen), 23, 0) in
    let st3 = iterate(txlog_pass_step, 1024, st2, 0) in
    sget(st3, 11) == 0 ? release_lock(st3) :
    (dry != 0 ? release_lock(st3) :
     (let st4 = sset(sset(sset(sset(st3, 9, 0), 10, 1), 12, 0), 19, fnv_init()) in
      let st5 = iterate(txlog_pass_step, 1024, st4, 1) in
      let ok_flush = (sget(st5, 11) == 1 && sget(st5, 23) == 1) ?
        (atomic_write_file(st5, 4608, 327680, sget(st5, 21)) == 0 ? 1 : 0) : 1 in
      release_lock(ok_flush == 1 ? st5 : sset(st5, 11, 0))))));

effect(openat, close, mmap, write)
fn write_raw_file(st:int, path_off:int, data_off:int, data_len:int) -> int =
  let fd = sys_openat(at_fdcwd(), st + path_off, o_tmp_flags(), mode_0600()) in
  fd < 0 ? (0 - 1) :
  (let st1 = sset(sset(st, 0, 0), 1, 0) in
   let st2 = iterate(write_all_step, 128, st1, fd, data_off, data_len) in
   let cl = sys_close(fd) in
   (cl & 0) + (sget(st2, 0) == 2 ? (0 - 1) : 0));

effect(mmap)
fn init_st_paths(st:int) -> int =
  let z0 = buf_set_byte(st, 16384, 47) + buf_set_byte(st, 16385, 116) +
           buf_set_byte(st, 16386, 109) + buf_set_byte(st, 16387, 112) +
           buf_set_byte(st, 16388, 47) + buf_set_byte(st, 16389, 103) +
           buf_set_byte(st, 16390, 115) + buf_set_byte(st, 16391, 95) +
           buf_set_byte(st, 16392, 108) + buf_set_byte(st, 16393, 97) +
           buf_set_byte(st, 16394, 110) + buf_set_byte(st, 16395, 100) +
           buf_set_byte(st, 16396, 95) + buf_set_byte(st, 16397, 115) +
           buf_set_byte(st, 16398, 116) + buf_set_byte(st, 16399, 46) +
           buf_set_byte(st, 16400, 108) + buf_set_byte(st, 16401, 111) +
           buf_set_byte(st, 16402, 103) + buf_set_byte(st, 16403, 0) in
  let z1 = buf_set_byte(st, 16416, 47) + buf_set_byte(st, 16417, 116) +
           buf_set_byte(st, 16418, 109) + buf_set_byte(st, 16419, 112) +
           buf_set_byte(st, 16420, 47) + buf_set_byte(st, 16421, 103) +
           buf_set_byte(st, 16422, 115) + buf_set_byte(st, 16423, 95) +
           buf_set_byte(st, 16424, 108) + buf_set_byte(st, 16425, 97) +
           buf_set_byte(st, 16426, 110) + buf_set_byte(st, 16427, 100) +
           buf_set_byte(st, 16428, 95) + buf_set_byte(st, 16429, 115) +
           buf_set_byte(st, 16430, 116) + buf_set_byte(st, 16431, 46) +
           buf_set_byte(st, 16432, 108) + buf_set_byte(st, 16433, 111) +
           buf_set_byte(st, 16434, 103) + buf_set_byte(st, 16435, 46) +
           buf_set_byte(st, 16436, 108) + buf_set_byte(st, 16437, 111) +
           buf_set_byte(st, 16438, 99) + buf_set_byte(st, 16439, 107) +
           buf_set_byte(st, 16440, 0) in
  let z2 = buf_set_byte(st, 16448, 47) + buf_set_byte(st, 16449, 116) +
           buf_set_byte(st, 16450, 109) + buf_set_byte(st, 16451, 112) +
           buf_set_byte(st, 16452, 47) + buf_set_byte(st, 16453, 103) +
           buf_set_byte(st, 16454, 115) + buf_set_byte(st, 16455, 95) +
           buf_set_byte(st, 16456, 108) + buf_set_byte(st, 16457, 97) +
           buf_set_byte(st, 16458, 110) + buf_set_byte(st, 16459, 100) +
           buf_set_byte(st, 16460, 95) + buf_set_byte(st, 16461, 115) +
           buf_set_byte(st, 16462, 116) + buf_set_byte(st, 16463, 95) +
           buf_set_byte(st, 16464, 111) + buf_set_byte(st, 16465, 117) +
           buf_set_byte(st, 16466, 116) + buf_set_byte(st, 16467, 46) +
           buf_set_byte(st, 16468, 103) + buf_set_byte(st, 16469, 115) +
           buf_set_byte(st, 16470, 0) in
  st + ((z0 + z1 + z2) & 0);

effect(mmap)
fn build_selftest_line(st:int) -> int =
  let z0 = buf_set_byte(st, 8192, 49) + buf_set_byte(st, 8193, 9) in
  let st1 = fmt_hex16(st + (z0 & 0), 8194, 0) in
  let z1 = buf_set_byte(st1, 8210, 9) in
  let z2 = buf_set_byte(st1, 8227, 9) in
  let st2 = copy_bytes(st1 + ((z1 + z2) & 0), 8228, 16448, 22) in
  let z3 = buf_set_byte(st2, 8250, 9) +
           buf_set_byte(st2, 8251, 111) +
           buf_set_byte(st2, 8252, 107) +
           buf_set_byte(st2, 8253, 10) in
  let st3 = st2 + (z3 & 0) in
  let h = compute_entry_hash(st3, 8192, 0, 1, 2, 36, 22, 59, 2) in
  fmt_hex16(st3, 8211, h);

effect(openat, read, close, mmap, write, getpid)
fn run_selftest(st:int) -> int =
  let p0 = init_st_paths(st) in
  let p1 = copy_bytes(p0, 1024, 16384, 20) in
  let p2 = build_selftest_line(p1) in
  let u0 = sys_unlink(p2 + 16384) + sys_unlink(p2 + 16416) + sys_unlink(p2 + 16448) in
  let w0 = write_raw_file(p2 + (u0 & 0), 16384, 8192, 62) in
  let s1 = run_txlog(p2 + (w0 & 0), 1) in
  let r1 = read_all_file(s1, 16448, 294912, 32768) in
  let t1_ok = (sget(s1, 11) == 1 && sget(s1, 4) == 0 && sget(s1, 5) == 0 && r1 < 0) ? 1 : 0 in
  let s1b = s1 + ((t1_ok + r1) & 0) in
  let lk1 = sys_openat(at_fdcwd(), s1b + 16416, o_lock_flags(), mode_0600()) in
  let lk2 = lk1 >= 0 ? sys_close(lk1) : (0 - 1) in
  let s2 = run_txlog(s1b + (lk2 & 0), 0) in
  let t2_ok = (sget(s2, 11) == 0 && sget(s2, 4) == 1) ? 1 : 0 in
  let lk_rel = sys_unlink(s2 + 16416 + (t2_ok & 0)) in
  let s3 = run_txlog(s2 + (lk_rel & 0), 0) in
  let rb = read_all_file(s3, 16448, 294912, 32768) in
  let t3_ok = (sget(s3, 11) == 1 && sget(s3, 2) == 1 && rb == 2 &&
               buf_byte(s3, 294912) == 111 && buf_byte(s3, 294913) == 107) ? 1 : 0 in
  let zt = buf_set_byte(s3 + ((t3_ok + rb) & 0), 8251, 88) in
  let wt = write_raw_file(s3 + (zt & 0), 16384, 8192, 62) in
  let s4 = run_txlog(s3 + (wt & 0), 0) in
  let t4_ok = (sget(s4, 11) == 0 && sget(s4, 5) == 1) ? 1 : 0 in
  let ok = (t1_ok == 1 && t2_ok == 1 && t3_ok == 1 && t4_ok == 1) ? 1 : 0 in
  let em = emit_status(s4, ok, 0, 0, 0, 0) in
  let u_end = sys_unlink(s4 + 16384 + (em & 0)) + sys_unlink(s4 + 16416 + (em & 0)) + sys_unlink(s4 + 16448 + (em & 0)) in
  (u_end & 0) + (em >= 0 ? (ok == 1 ? 0 : 1) : 1);

effect(mmap)
fn parse_args_step(st:int, i:int) -> int =
  let idx = i + 1 in
  let st1 = copy_argv_at(st, idx) in
  buf_byte(st1, 3584) == 0 ? st1 :
  (sget(st1, 17) == 2 ?
    (let n = cstr_len(st1, 3584, 500) in
     let st2 = copy_bytes(st1, 1024, 3584, n + 1) in
     sset(st2, 17, 1)) :
   (is_help_arg(st1, 3584) != 0 ? sset(st1, 18, 1) :
   (is_selftest_arg(st1, 3584) != 0 ? sset(st1, 16, 1) :
   (is_dry_run_arg(st1, 3584) != 0 ? sset(st1, 6, 1) :
   (is_txlog_arg(st1, 3584) != 0 ? sset(st1, 17, 2) : st1)))));

effect(openat, read, close, mmap, write, getpid)
fn main() -> int =
  let st = sys_mmap_rw(524288) in
  let st0 = sset(sset(sset(sset(st, 6, 0), 16, 0), 17, 0), 18, 0) in
  let st1 = iterate(parse_args_step, 16, st0) in
  sget(st1, 18) != 0 ?
    (let w = emit_usage(st1) in w >= 0 ? 0 : 1) :
  (sget(st1, 16) != 0 ? run_selftest(st1) :
  (sget(st1, 17) != 1 ?
    (let w = emit_usage(st1) in w >= 0 ? 1 : 1) :
    (let st2 = run_txlog(st1, sget(st1, 6)) in
     let ok = sget(st2, 11) in
     let e = emit_status(st2, ok, sget(st2, 2), sget(st2, 3), sget(st2, 4), sget(st2, 5)) in
     e >= 0 ? (ok == 1 ? 0 : 1) : 1)));
