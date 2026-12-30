// std/fs_io.gs — std/kit Layer 2 filesystem: fs_read_all, fs_write_atomic (tmp+fsync+rename, O_NOFOLLOW),
// fs_mkdtemp, fs_rm_rf, fs_list_dir, fs_flock. Pure-GS zero-libc; iterate(fn, n, acc, ctx).

effect(mmap)
/// [fs io] fs dd s. Params: (p, i, scr). Returns: int (negative/non-zero signals contract error).
fn fs_dd_s(p:int, i:int, scr:int) -> int =
  let _u = k_get_u32_le(scr, 0) != 0 ? 0 :
    let c = kb(p, i) in
    c == 0 ? k_put_u32_le(scr, 0, 2) :
    let prev = k_get_u32_le(scr, 4) in
    let _p = k_put_u32_le(scr, 4, c) in
    (prev == 0 || prev == 47) && c == 46 && kb(p, i + 1) == 46 &&
      (kb(p, i + 2) == 0 || kb(p, i + 2) == 47) ?
      k_put_u32_le(scr, 0, 1 + (_p & 0)) : 0 in
  p + (_u & 0);

effect(mmap)
/// [fs io] fs path safe. Params: (p, scr). Returns: int (negative/non-zero signals contract error).
fn fs_path_safe(p:int, scr:int) -> int =
  kb(p, 0) == 0 ? 0 :
  let _0 = k_put_u32_le(scr, 0, 0) in
  let _1 = k_put_u32_le(scr, 4, 0) in
  let _it = iterate(fs_dd_s, 4096, p, scr + ((_0 + _1) & 0)) in
  k_get_u32_le(scr, 0 + (_it & 0)) == 1 ? 0 : 1;

effect(openat,mmap)
/// [fs io] fs open ro nf. Params: (p, scr). Returns: int (negative/non-zero signals contract error).
fn fs_open_ro_nf(p:int, scr:int) -> int =
  fs_path_safe(p, scr) == 0 ? (0 - 22) : k_fx_openat(0 - 100, p, 131072, 0);

effect(openat,mmap)
/// [fs io] fs open excl nf. Params: (p, mode, scr). Returns: int (negative/non-zero signals contract error).
fn fs_open_excl_nf(p:int, mode:int, scr:int) -> int =
  fs_path_safe(p, scr) == 0 ? (0 - 22) : k_fx_openat(0 - 100, p, 2 | 64 | 128 | 131072, mode);

effect(openat,mmap)
/// [fs io] fs open dir nf. Params: (p, scr). Returns: int (negative/non-zero signals contract error).
fn fs_open_dir_nf(p:int, scr:int) -> int =
  fs_path_safe(p, scr) == 0 ? (0 - 22) : k_fx_openat(0 - 100, p, 65536 | 131072, 0);

effect(mkdirat,mmap)
/// [fs io] fs mkdir. Params: (p, mode, scr). Returns: int (negative/non-zero signals contract error).
fn fs_mkdir(p:int, mode:int, scr:int) -> int =
  fs_path_safe(p, scr) == 0 ? (0 - 22) : k_fx_mkdirat(0 - 100, p, mode);

effect(unlinkat,mmap)
/// [fs io] fs unlink. Params: (p, scr). Returns: int (negative/non-zero signals contract error).
fn fs_unlink(p:int, scr:int) -> int =
  fs_path_safe(p, scr) == 0 ? (0 - 22) : k_fx_unlinkat(0 - 100, p, 0);

effect(unlinkat,mmap)
/// [fs io] fs rmdir. Params: (p, scr). Returns: int (negative/non-zero signals contract error).
fn fs_rmdir(p:int, scr:int) -> int =
  fs_path_safe(p, scr) == 0 ? (0 - 22) : k_fx_unlinkat(0 - 100, p, 512);

effect(unlinkat)
/// [fs io] fs symlink. Params: (tgt, linkp). Returns: int (negative/non-zero signals contract error).
fn fs_symlink(tgt:int, linkp:int) -> int = k_fx_symlinkat(tgt, 0 - 100, linkp);

effect(read,mmap)
/// [fs io] fs read s. Params: (buf, i, scr). Returns: int (negative/non-zero signals contract error).
fn fs_read_s(buf:int, i:int, scr:int) -> int =
  let _u = k_get_u32_le(scr, 8) != 0 ? 0 :
    let off = k_get_u32_le(scr, 0) in
    let cap = k_get_u32_le(scr, 4) in
    off >= cap ? k_put_u32_le(scr, 8, 1) :
    let r = k_fx_read(k_get_u32_le(scr, 16), buf + off, cap - off) in
    r < 0 ? (let _e = k_put_u32_le(scr, 12, 1) in k_put_u32_le(scr, 8, 1 + (_e & 0))) :
    r == 0 ? k_put_u32_le(scr, 8, 1) :
    k_put_u32_le(scr, 0, off + r) in
  buf + (_u & 0);

effect(openat,read,close,mmap)
/// [fs io] fs read all. Params: (p, buf, cap, scr). Returns: int (negative/non-zero signals contract error).
fn fs_read_all(p:int, buf:int, cap:int, scr:int) -> int =
  let fd = fs_open_ro_nf(p, scr) in
  fd < 0 ? fd :
  let _0 = k_put_u32_le(scr, 0, 0) in
  let _1 = k_put_u32_le(scr, 4, cap) in
  let _2 = k_put_u32_le(scr, 8, 0) in
  let _3 = k_put_u32_le(scr, 12, 0) in
  let _4 = k_put_u32_le(scr, 16, fd) in
  let _it = iterate(fs_read_s, 128, buf, scr + ((_0 + _1 + _2 + _3 + _4) & 0)) in
  let _c = k_fx_close(fd + (_it & 0)) in
  k_get_u32_le(scr, 12 + (_c & 0)) == 1 ? (0 - 1) : k_get_u32_le(scr, 0);

effect(openat,fsync,close,mmap)
/// [fs io] fs sync dir. Params: (dirp, scr). Returns: int (negative/non-zero signals contract error).
fn fs_sync_dir(dirp:int, scr:int) -> int =
  let dfd = fs_open_dir_nf(dirp, scr) in
  dfd < 0 ? dfd :
  let s = k_fx_fsync(dfd) in
  let _c = k_fx_close(dfd + (s & 0)) in
  s + (_c & 0);

/// [fs io] fs write atomic. Params: (dirp, tmpp, dstp, data, len_mode, scr). len_mode = len * 4096 + (mode & 4095). Returns: int (negative/non-zero signals contract error).
effect(openat,write,fsync,close,rename,unlinkat,mmap)
fn fs_write_atomic(dirp:int, tmpp:int, dstp:int, data:int, len_mode:int, scr:int) -> int =
  let len = len_mode / 4096 in
  let mode = len_mode % 4096 in
  fs_path_safe(dirp, scr) == 0 || fs_path_safe(tmpp, scr) == 0 || fs_path_safe(dstp, scr) == 0 ? (0 - 22) :
  let fd = fs_open_excl_nf(tmpp, mode, scr) in
  fd < 0 ? fd :
  let w = k_write_all_fd(fd, data, 0, len, scr) in
  let s = w == 0 ? k_fx_fsync(fd) : (0 - 1) in
  let _c = k_fx_close(fd + ((w + s) & 0)) in
  w != 0 || s != 0 ?
    let _u = fs_unlink(tmpp, scr + (_c & 0)) in (0 - 1) + (_u & 0) :
    let rn = k_fx_rename(tmpp, dstp) in
    rn != 0 ?
      let _u = fs_unlink(tmpp, scr + (rn & 0)) in rn + (_u & 0) :
      fs_sync_dir(dirp, scr + (rn & 0));

effect(mkdirat,mmap)
/// [fs io] fs mkdt s. Params: (out, i, scr). Returns: int (negative/non-zero signals contract error).
fn fs_mkdt_s(out:int, i:int, scr:int) -> int =
  let _u = k_get_u32_le(scr, 0) == 1 ? 0 :
    let pfx = k_get_u64_le(scr, 8) in
    let pid = k_get_u32_le(scr, 16) in
    let o1 = k_put_cstr(out, 0, pfx, 0, scr + 24) in
    let o2 = k_put_i64(out, o1, pid, scr + 24) in
    let _d = ksb(out, o2, 45) in
    let o3 = k_put_i64(out, o2 + 1, i, scr + 24) in
    let _z = ksb(out, o3, 0) in
    fs_mkdir(out, 448, scr + 24 + (_z & 0)) == 0 ? k_put_u32_le(scr, 0, 1) : 0 in
  out + (_u & 0);

effect(mkdirat,proc,mmap)
/// [fs io] fs mkdtemp. Params: (prefix, out, scr). Returns: int (negative/non-zero signals contract error).
fn fs_mkdtemp(prefix:int, out:int, scr:int) -> int =
  let _0 = k_put_u32_le(scr, 0, 0) in
  let _1 = k_put_u64_le(scr, 8, prefix) in
  let _2 = k_put_u32_le(scr, 16, k_fx_getpid()) in
  let _it = iterate(fs_mkdt_s, 16, out, scr + ((_0 + _1 + _2) & 0)) in
  k_get_u32_le(scr, 0 + (_it & 0)) == 1 ? 0 : (0 - 1);

effect(openat,close,mmap)
/// [fs io] fs list dir. Params: (dirp, out_buf, cap, scr). Returns: int (negative/non-zero signals contract error).
fn fs_list_dir(dirp:int, out_buf:int, cap:int, scr:int) -> int =
  let dfd = fs_open_dir_nf(dirp, scr) in
  dfd < 0 ? dfd :
  let n = k_fx_getdents64(dfd, out_buf, cap) in
  let _c = k_fx_close(dfd + (n & 0)) in
  n + (_c & 0);

effect(openat,unlinkat,close,mmap)
/// [fs io] fs rm rf s. Params: (dents, i, scr). Returns: int (negative/non-zero signals contract error).
fn fs_rm_rf_s(dents:int, i:int, scr:int) -> int =
  let pos = k_get_u32_le(scr, 0) in
  let nbytes = k_get_u32_le(scr, 4) in
  let _u = pos >= nbytes ? 0 :
    let reclen = kb(dents, pos + 16) | (kb(dents, pos + 17) << 8) in
    reclen <= 0 ? k_put_u32_le(scr, 0, nbytes) :
    let name = dents + pos + 19 in
    let is_dot = kb(name, 0) == 46 && (kb(name, 1) == 0 || (kb(name, 1) == 46 && kb(name, 2) == 0)) ? 1 : 0 in
    let _rm = is_dot == 0 ?
      let dfd = k_get_u32_le(scr, 8) in
      let _r = k_fx_unlinkat(dfd, name, 0) in
      _r != 0 ? k_fx_unlinkat(dfd, name, 512) : 0 : 0 in
    k_put_u32_le(scr, 0, pos + reclen + (_rm & 0)) in
  dents + (_u & 0);

effect(openat,unlinkat,close,mmap)
/// [fs io] fs rm rf. Params: (p, dents, dcap, scr). Returns: int (negative/non-zero signals contract error).
fn fs_rm_rf(p:int, dents:int, dcap:int, scr:int) -> int =
  fs_path_safe(p, scr) == 0 ? (0 - 22) :
  let dfd = fs_open_dir_nf(p, scr) in
  dfd < 0 ? fs_unlink(p, scr) :
  let nb = k_fx_getdents64(dfd, dents, dcap) in
  let _0 = k_put_u32_le(scr, 0, 0) in
  let _1 = k_put_u32_le(scr, 4, nb > 0 ? nb : 0) in
  let _2 = k_put_u32_le(scr, 8, dfd) in
  let _it = nb > 0 ? iterate(fs_rm_rf_s, 128, dents, scr + ((_0 + _1 + _2) & 0)) : 0 in
  let _c = k_fx_close(dfd + (_it & 0)) in
  fs_rmdir(p, scr + (_c & 0));

effect(openat,mmap)
/// [fs io] fs flock open. Params: (p, scr). Returns: int (negative/non-zero signals contract error).
fn fs_flock_open(p:int, scr:int) -> int =
  fs_path_safe(p, scr) == 0 ? (0 - 22) : k_fx_openat(0 - 100, p, 2 | 64 | 131072, 384);

effect(fstat)
/// [fs io] fs flock. Params: (fd, op). Returns: int (negative/non-zero signals contract error).
fn fs_flock(fd:int, op:int) -> int = k_fx_flock(fd, op);

/// Restored Wave 7 (dfaee1897): close syscall number constant.
fn std_sys_close() -> int = 3;
