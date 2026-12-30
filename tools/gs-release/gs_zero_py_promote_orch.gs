/// Pure-GS zero-libc zero-rodata zero-Python promotion dry-run orchestrator (296640).
/// Wires gs_ff_promote_verify.gs checks with pure-GS flock(2) and git ref validation.
/// Usage: gs_zero_py_promote_orch <lock_file> <backup_dir> <sha64> <dirty_exp> <dirty_act> <ref_file>
/// Exit: 0=ORCH_DRYRUN_OK, 1=ORCH_FAIL <reason>. fn params <= 6, iterate <= 6.

/// Read one unsigned byte at arena offset off.
effect(mmap) fn op_u8(b: int, off: int) -> int =
  buf_u64(b, off) & 255;

/// Write one byte val into arena slot at byte offset off.
effect(mmap) fn op_wr_u8(b: int, off: int, val: int) -> int =
  let a = off & (0 - 8) in
  let sh = (off & 7) << 3 in
  let old = buf_u64(b, a) in
  let mask = 255 << sh in
  let _w = buf_set_u64(b, a, (old & (0 - 1 - mask)) | ((val & 255) << sh)) in
  b;

/// Return 1 if byte c is lowercase hex [0-9a-f], else 0.
fn op_is_hex(c: int) -> int =
  ((c >= 48 && c <= 57) || (c >= 97 && c <= 102)) ? 1 : 0;

/// Copy argv[idx] byte i into arena[dst..dst+lim] until NUL.
effect(mmap) fn op_copy_arg_step(b: int, i: int) -> int =
  let done = buf_u64(b, 8) in
  done != 0 ? b :
  (let lim = buf_u64(b, 16) in
   i >= lim ? (let _d = buf_set_u64(b, 8, 1) in b) :
   (let idx = buf_u64(b, 24) in
    let dst = buf_u64(b, 32) in
    let c = cli_argv_byte(idx, i) & 255 in
    c == 0 ? (let _d = buf_set_u64(b, 8, 1) in b) :
    (let _w = op_wr_u8(b, dst + i, c) in
     let _l = buf_set_u64(b, 0, i + 1) in
     b)));

/// Copy argv[idx] into arena at dst up to lim bytes. Returns copied length.
effect(mmap) fn op_copy_arg(b: int, idx: int, dst: int, lim: int) -> int =
  let _l = buf_set_u64(b, 0, 0) in
  let _d = buf_set_u64(b, 8, 0) in
  let _m = buf_set_u64(b, 16, lim) in
  let _x = buf_set_u64(b, 24, idx) in
  let _t = buf_set_u64(b, 32, dst) in
  let b1 = iterate(op_copy_arg_step, lim, b) in
  let n = buf_u64(b1, 0) in
  let _z = op_wr_u8(b1, dst + n, 0) in
  n;

/// Parse decimal digit step for non-negative int at arena[base..base+len].
effect(mmap) fn op_atoi_step(b: int, i: int) -> int =
  let bad = buf_u64(b, 56) in
  bad != 0 ? b :
  (let base = buf_u64(b, 48) in
   let c = op_u8(b, base + i) in
   (c < 48 || c > 57) ? (let _b = buf_set_u64(b, 56, 1) in b) :
   (let acc = buf_u64(b, 64) in
    let _a = buf_set_u64(b, 64, acc * 10 + (c - 48)) in
    b));

/// Parse decimal string at arena[base..base+n]. Returns value or -1 on invalid.
effect(mmap) fn op_atoi(b: int, base: int, n: int) -> int =
  (n < 1 || n > 12) ? (0 - 1) :
  (let _r = buf_set_u64(b, 48, base) in
   let _b = buf_set_u64(b, 56, 0) in
   let _a = buf_set_u64(b, 64, 0) in
   let b1 = iterate(op_atoi_step, n, b) in
   buf_u64(b1, 56) != 0 ? (0 - 1) : buf_u64(b1, 64));

/// Accumulate hex validity error for byte i at arena[base+i].
effect(mmap) fn op_chk_hex_step(b: int, i: int) -> int =
  let base = buf_u64(b, 72) in
  let bad = buf_u64(b, 80) in
  let ok = op_is_hex(op_u8(b, base + i)) in
  let _u = buf_set_u64(b, 80, ok == 0 ? (bad + 1) : bad) in
  b;

/// Verify n lowercase hex chars at arena[base..base+n]. Returns 0 if valid.
effect(mmap) fn op_chk_hex_n(b: int, base: int, n: int) -> int =
  let _r = buf_set_u64(b, 72, base) in
  let _e = buf_set_u64(b, 80, 0) in
  let b1 = iterate(op_chk_hex_step, n, b) in
  buf_u64(b1, 80);

/// Constant-time XOR compare step for expected sha at [6144..] vs sums at [8192..].
effect(mmap) fn op_cmp_sha_step(b: int, i: int) -> int =
  let acc = buf_u64(b, 88) in
  let x = op_u8(b, 6144 + i) ^ op_u8(b, 8192 + i) in
  let _a = buf_set_u64(b, 88, acc | x) in
  b;

/// Constant-time compare of 64 bytes at [6144..] and [8192..]. Returns 0 if equal.
effect(mmap) fn op_cmp_sha64(b: int) -> int =
  let _a = buf_set_u64(b, 88, 0) in
  let b1 = iterate(op_cmp_sha_step, 64, b) in
  buf_u64(b1, 88);

/// Copy byte i from backup dir arena[256..] to path buffer arena[1024..].
effect(mmap) fn op_cp_dir_step(b: int, i: int) -> int =
  op_wr_u8(b, 1024 + i, op_u8(b, 256 + i));

/// Copy byte i from suffix arena[2048..] to path buffer at base + i.
effect(mmap) fn op_cp_suf_step(b: int, i: int) -> int =
  let base = buf_u64(b, 40) in
  op_wr_u8(b, base + i, op_u8(b, 2048 + i));

/// Build NUL-terminated path at arena[1024..] from dir[256..] + suf[2048..].
effect(mmap) fn op_mk_path(b: int, dlen: int, slen: int) -> int =
  let b1 = iterate(op_cp_dir_step, dlen, b) in
  let _b = buf_set_u64(b1, 40, 1024 + dlen) in
  let b2 = iterate(op_cp_suf_step, slen, b1) in
  let _z = op_wr_u8(b2, 1024 + dlen + slen, 0) in
  b2;

/// Read <backup_dir>/SHA256SUMS into arena[8192..]. Returns bytes or -1.
effect(mmap, openat, read, close) fn op_read_sums(b: int, dlen: int) -> int =
  let sl = op_suf_sums(b) in
  let b1 = op_mk_path(b, dlen, sl) in
  let fd = sys_openat(0 - 100, b1 + 1024, 131072, 0) in
  fd < 0 ? (0 - 1) :
  (let nr = sys_read(fd, b1 + 8192, 16384) in
   let _cl = sys_close(fd) in
   nr);

/// Read git ref file at arena[7168..] into arena[24576..]. Returns bytes or -1.
effect(mmap, openat, read, close) fn op_read_ref(b: int) -> int =
  let fd = sys_openat(0 - 100, b + 7168, 131072, 0) in
  fd < 0 ? (0 - 1) :
  (let nr = sys_read(fd, b + 24576, 128) in
   let _cl = sys_close(fd) in
   nr);

/// Unlock and close advisory lock file descriptor lfd.
effect(fstat, close) fn op_unlock(lfd: int) -> int =
  let _u = sys_flock(lfd, 8) in
  let _c = sys_close(lfd) in
  0;

/// Load path suffix bytes into arena[2048..] for op_suf_sums.
effect(mmap) fn op_suf_sums(b: int) -> int =
  let _w0 = buf_set_u64(b, 2048, 5996038443850289967) in
  let _w1 = buf_set_u64(b, 2056, 5459285) in
  11;
/// Emit ASCII status token for op_em_ok.
effect(mmap, write) fn op_em_ok(b: int) -> int =
  let _w0 = buf_set_u64(b, 4096, 6436281993490813519) in
  let _w1 = buf_set_u64(b, 4104, 2897554040575314) in
  let _wr = sys_write(1, b + 4096, 15) in
  0;
/// Emit ASCII status token for op_em_args.
effect(mmap, write) fn op_em_args(b: int) -> int =
  let _w0 = buf_set_u64(b, 4096, 5278577613303140943) in
  let _w1 = buf_set_u64(b, 4104, 2906315554889804) in
  let _wr = sys_write(1, b + 4096, 15) in
  0;
/// Emit ASCII status token for op_em_lopen.
effect(mmap, write) fn op_em_lopen(b: int) -> int =
  let _w0 = buf_set_u64(b, 4096, 5278577613303140943) in
  let _w1 = buf_set_u64(b, 4104, 5719372804249100364) in
  let _w2 = buf_set_u64(b, 4112, 172901712) in
  let _wr = sys_write(1, b + 4096, 20) in
  0;
/// Emit ASCII status token for op_em_lbusy.
effect(mmap, write) fn op_em_lbusy(b: int) -> int =
  let _w0 = buf_set_u64(b, 4096, 5278577613303140943) in
  let _w1 = buf_set_u64(b, 4104, 4782624081756037196) in
  let _w2 = buf_set_u64(b, 4112, 173626197) in
  let _wr = sys_write(1, b + 4096, 20) in
  0;
/// Emit ASCII status token for op_em_rmiss.
effect(mmap, write) fn op_em_rmiss(b: int) -> int =
  let _w0 = buf_set_u64(b, 4096, 5278577613303140943) in
  let _w1 = buf_set_u64(b, 4104, 5281982693390819404) in
  let _w2 = buf_set_u64(b, 4112, 11301372384083) in
  let _wr = sys_write(1, b + 4096, 22) in
  0;
/// Emit ASCII status token for op_em_rhex.
effect(mmap, write) fn op_em_rhex(b: int) -> int =
  let _w0 = buf_set_u64(b, 4096, 5278577613303140943) in
  let _w1 = buf_set_u64(b, 4104, 4702425716343578700) in
  let _w2 = buf_set_u64(b, 4112, 11374235770692) in
  let _wr = sys_write(1, b + 4096, 22) in
  0;
/// Emit ASCII status token for op_em_dirty.
effect(mmap, write) fn op_em_dirty(b: int) -> int =
  let _w0 = buf_set_u64(b, 4096, 5278577613303140943) in
  let _w1 = buf_set_u64(b, 4104, 6870615418923655244) in
  let _w2 = buf_set_u64(b, 4112, 5207098233617336653) in
  let _w3 = buf_set_u64(b, 4120, 10) in
  let _wr = sys_write(1, b + 4096, 25) in
  0;
/// Emit ASCII status token for op_em_bkp.
effect(mmap, write) fn op_em_bkp(b: int) -> int =
  let _w0 = buf_set_u64(b, 4096, 5278577613303140943) in
  let _w1 = buf_set_u64(b, 4104, 5788615648284385356) in
  let _w2 = buf_set_u64(b, 4112, 5138124847104740703) in
  let _w3 = buf_set_u64(b, 4120, 10) in
  let _wr = sys_write(1, b + 4096, 25) in
  0;
/// Emit ASCII status token for op_em_fmt.
effect(mmap, write) fn op_em_fmt(b: int) -> int =
  let _w0 = buf_set_u64(b, 4096, 5278577613303140943) in
  let _w1 = buf_set_u64(b, 4104, 5712357911356973132) in
  let _w2 = buf_set_u64(b, 4112, 44363238738) in
  let _wr = sys_write(1, b + 4096, 21) in
  0;
/// Emit ASCII status token for op_em_sha.
effect(mmap, write) fn op_em_sha(b: int) -> int =
  let _w0 = buf_set_u64(b, 4096, 5278577613303140943) in
  let _w1 = buf_set_u64(b, 4104, 5281982671966380108) in
  let _w2 = buf_set_u64(b, 4112, 2894203780681043) in
  let _wr = sys_write(1, b + 4096, 23) in
  0;

/// Execute locked dry-run ref + dirty + backup + SHA256 verification pipeline.
effect(mmap, openat, read, write, close) fn op_run_locked(b: int, dlen: int, dexp: int, dact: int) -> int =
  let rnr = op_read_ref(b) in
  rnr < 40 ? (let _e = op_em_rmiss(b) in 1) :
  (op_chk_hex_n(b, 24576, 40) != 0 ? (let _e = op_em_rhex(b) in 1) :
   (dact != dexp ? (let _e = op_em_dirty(b) in 1) :
    (let nr = op_read_sums(b, dlen) in
     nr <= 0 ? (let _e = op_em_bkp(b) in 1) :
     (nr < 67 ? (let _e = op_em_fmt(b) in 1) :
      (op_chk_hex_n(b, 8192, 64) != 0 ? (let _e = op_em_fmt(b) in 1) :
       (let s0 = op_u8(b, 8192 + 64) in
        let s1 = op_u8(b, 8192 + 65) in
        let s2 = op_u8(b, 8192 + 66) in
        (s0 != 32 || (s1 != 32 && s1 != 42) || s2 == 0 || s2 == 10) ? (let _e = op_em_fmt(b) in 1) :
        (op_cmp_sha64(b) != 0 ? (let _e = op_em_sha(b) in 1) :
         (let _e = op_em_ok(b) in 0))))))));

/// Entrypoint: acquire flock(LOCK_EX|LOCK_NB), run dry-run checks, release flock.
effect(mmap, openat, read, write, close, fstat) fn main() -> int =
  let argc = cli_argc() in
  let b0 = sys_mmap_rw(65536) in
  argc != 7 ? (let _e = op_em_args(b0) in 1) :
  (let llen = op_copy_arg(b0, 1, 5120, 480) in
   let dlen = op_copy_arg(b0, 2, 256, 480) in
   let slen = op_copy_arg(b0, 3, 6144, 128) in
   let elen = op_copy_arg(b0, 4, 6400, 32) in
   let alen = op_copy_arg(b0, 5, 6656, 32) in
   let rlen = op_copy_arg(b0, 6, 7168, 480) in
   (llen < 1 || dlen < 1 || rlen < 1 || slen != 64 || op_chk_hex_n(b0, 6144, 64) != 0) ? (let _e = op_em_args(b0) in 1) :
   (let dexp = op_atoi(b0, 6400, elen) in
    let dact = op_atoi(b0, 6656, alen) in
    (dexp < 0 || dact < 0) ? (let _e = op_em_args(b0) in 1) :
    (let lfd = sys_openat(0 - 100, b0 + 5120, 131072, 0) in
     lfd < 0 ? (let _e = op_em_lopen(b0) in 1) :
     (let fl = sys_flock(lfd, 6) in
      fl != 0 ? (let _cl = sys_close(lfd) in let _e = op_em_lbusy(b0) in 1) :
      (let rc = op_run_locked(b0, dlen, dexp, dact) in
       let _ul = op_unlock(lfd) in
       rc)))));
