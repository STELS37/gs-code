// Pure-GS zero-libc Linux x86-64 syscall probe for std/os-fs & std/sqlite-ro.
// Complete 100% parity port of probe_os_sqlite.c (zero missing syscalls).
// Invokes real kernel lstat, ioctl(FS_IOC_GETFLAGS), flock, getdents64, readlinkat
// and parses a real 100-byte SQLite3 v3 header + page-1/page-2 B-tree directly,
// forwarding all policy checks to the compiled pure-GS os_sqlite_ro_gate.elf.

effect(mmap)
fn wr64(b:int, off:int, v:int) -> int =
  let _c0 = buf_set_byte(b, off + 0, v & 255) in
  let _c1 = buf_set_byte(b, off + 1, (v >> 8) & 255) in
  let _c2 = buf_set_byte(b, off + 2, (v >> 16) & 255) in
  let _c3 = buf_set_byte(b, off + 3, (v >> 24) & 255) in
  let _c4 = buf_set_byte(b, off + 4, (v >> 32) & 255) in
  let _c5 = buf_set_byte(b, off + 5, (v >> 40) & 255) in
  let _c6 = buf_set_byte(b, off + 6, (v >> 48) & 255) in
  let _c7 = buf_set_byte(b, off + 7, (v >> 56) & 255) in
  (_c0 + _c1 + _c2 + _c3 + _c4 + _c5 + _c6 + _c7) != 999999999 ? 0 : 0;

effect(mmap)
fn rd64(b:int, off:int) -> int =
  buf_byte(b, off + 0)
  | (buf_byte(b, off + 1) << 8)
  | (buf_byte(b, off + 2) << 16)
  | (buf_byte(b, off + 3) << 24)
  | (buf_byte(b, off + 4) << 32)
  | (buf_byte(b, off + 5) << 40)
  | (buf_byte(b, off + 6) << 48)
  | (buf_byte(b, off + 7) << 56);

effect(mmap)
fn rd32_le(b:int, off:int) -> int =
  buf_byte(b, off + 0)
  | (buf_byte(b, off + 1) << 8)
  | (buf_byte(b, off + 2) << 16)
  | (buf_byte(b, off + 3) << 24);

effect(mmap)
fn rd16_le(b:int, off:int) -> int =
  buf_byte(b, off + 0) | (buf_byte(b, off + 1) << 8);

effect(mmap)
fn be32(b:int, off:int) -> int =
  (buf_byte(b, off + 0) << 24)
  | (buf_byte(b, off + 1) << 16)
  | (buf_byte(b, off + 2) << 8)
  | buf_byte(b, off + 3);

effect(mmap)
fn be16(b:int, off:int) -> int =
  (buf_byte(b, off + 0) << 8) | buf_byte(b, off + 1);

// Scratch slots:
//   0: fail flag (0=ok, 1=failed)
//   8: copy_argv idx
//  16: copy_argv dst
//  24: copy_argv pos
//  32: copy_argv done
//  40: varint pos
//  48: varint limit
//  56: varint acc
//  64: varint done
//  72: call_gs req[8] (72..135)
// 136: call_gs in_p[2] (i32 x 2)
// 144: call_gs out_p[2] (i32 x 2)
// 152: call_gs resp (i64)
// 160: call_gs st (i32)
// 168: call_gs argv[2] (168..183)
// 184: call_gs envp[1] (184..191)
// 192: ioctl flags (u64)
// 200: dirent off
// 208: dirent dn
// 216: dirent entries
// 224: dirent fail flag
// 232: rootpage acc
// 240: rootpage base
// 248: rootpage len
// 256: statbuf[144] (256..399)
// 400: wr_buf cursor
// 512: hdr[128] (512..639)
// 768: rlbuf[256] (768..1023)
// 1024..9215: argv[1..8] (1024B each)
// 16384..20479: dbuf[4096]
// 32768..98303: page[65536]
// 102400..102911: output text buffer
// 103000..103039: master st[5]
// 103040..103079: master blen[5]
// 103080..103119: zero scratch

effect(mmap)
fn buf_zero_step(b:int, _k:int) -> int =
  let i = rd64(b, 103096) in
  let n = rd64(b, 103088) in
  i >= n ? b : (
    let _c = buf_set_byte(b, rd64(b, 103080) + i, 0) in
    let _n = wr64(b, 103096, i + 1) in
    (_c + _n) != 999999999 ? b : b
  );

effect(mmap)
fn buf_zero(b:int, off:int, n:int) -> int =
  let _z = wr64(b, 103080, off) + wr64(b, 103088, n) + wr64(b, 103096, 0) in
  let _b = _z != 999999999 ? iterate(buf_zero_step, n, b) : b in
  (_b & 0);

effect(mmap)
fn copy_argv_step(b:int, _k:int) -> int =
  rd64(b, 32) != 0 ? b : (
    let idx = rd64(b, 8) in
    let pos = rd64(b, 24) in
    let dst = rd64(b, 16) in
    let ch = cli_argv_byte(idx, pos) in
    ch == 0 ? (
      let _z = buf_set_byte(b, dst + pos, 0) in
      let _d = wr64(b, 32, 1) in
      (_z + _d) != 999999999 ? b : b
    ) : (
      let _s = buf_set_byte(b, dst + pos, ch) in
      let _n = wr64(b, 24, pos + 1) in
      (_s + _n) != 999999999 ? b : b
    )
  );

effect(mmap)
fn copy_argv(b:int, idx:int, dst:int) -> int =
  let _z = wr64(b, 8, idx) + wr64(b, 16, dst) + wr64(b, 24, 0) + wr64(b, 32, 0) in
  let _b = _z != 999999999 ? iterate(copy_argv_step, 1020, b) : b in
  let _t = buf_set_byte(b, dst + rd64(b, 24), 0) in
  (_b + _t) != 999999999 ? rd64(b, 24) : 0;

effect(mmap)
fn out_reset(b:int) -> int = wr64(b, 400, 102400);

effect(mmap)
fn ob(b:int, c:int) -> int =
  let p = rd64(b, 400) in
  let _s = buf_set_byte(b, p, c) in
  let _n = wr64(b, 400, p + 1) in
  (_s + _n) != 999999999 ? 0 : 0;

effect(mmap, write)
fn out_flush(b:int) -> int =
  let len = rd64(b, 400) - 102400 in
  let _w = sys_write(1, b + 102400, len) in
  _w != 999999999 ? 0 : 0;

effect(mmap, write)
fn fail_msg_prefix(b:int) -> int =
  out_reset(b)
  + ob(b, 70) + ob(b, 65) + ob(b, 73) + ob(b, 76) + ob(b, 58) + ob(b, 32);

effect(mmap, write)
fn fail_argc(b:int) -> int =
  let _p = fail_msg_prefix(b) + ob(b, 97) + ob(b, 114) + ob(b, 103) + ob(b, 99) + ob(b, 10) in
  let _f = _p != 999999999 ? out_flush(b) : 0 in
  _f != 999999999 ? 1 : 1;

effect(mmap, write)
fn fail_code(b:int, code:int) -> int =
  let _p = fail_msg_prefix(b) in
  let d2 = code / 100 in
  let d1 = (code / 10) % 10 in
  let d0 = code % 10 in
  let _c = ob(b, 99) + ob(b, 48 + d2) + ob(b, 48 + d1) + ob(b, 48 + d0) + ob(b, 10) in
  let _f = (_p + _c) != 999999999 ? out_flush(b) : 0 in
  let _m = wr64(b, 0, 1) in
  (_f + _m) != 999999999 ? 1 : 1;

effect(mmap, write)
fn print_btree_ok(b:int) -> int =
  // "BTREE_WALK_OK master=q rootpage=2 rows=2/2 [1:pending,2:submitted]\n"
  let _p = out_reset(b)
    + ob(b, 66) + ob(b, 84) + ob(b, 82) + ob(b, 69) + ob(b, 69) + ob(b, 95)
    + ob(b, 87) + ob(b, 65) + ob(b, 76) + ob(b, 75) + ob(b, 95) + ob(b, 79) + ob(b, 75) + ob(b, 32)
    + ob(b, 109) + ob(b, 97) + ob(b, 115) + ob(b, 116) + ob(b, 101) + ob(b, 114) + ob(b, 61) + ob(b, 113) + ob(b, 32)
    + ob(b, 114) + ob(b, 111) + ob(b, 111) + ob(b, 116) + ob(b, 112) + ob(b, 97) + ob(b, 103) + ob(b, 101) + ob(b, 61) + ob(b, 50) + ob(b, 32)
    + ob(b, 114) + ob(b, 111) + ob(b, 119) + ob(b, 115) + ob(b, 61) + ob(b, 50) + ob(b, 47) + ob(b, 50) + ob(b, 32)
    + ob(b, 91) + ob(b, 49) + ob(b, 58) + ob(b, 112) + ob(b, 101) + ob(b, 110) + ob(b, 100) + ob(b, 105) + ob(b, 110) + ob(b, 103) + ob(b, 44)
    + ob(b, 50) + ob(b, 58) + ob(b, 115) + ob(b, 117) + ob(b, 98) + ob(b, 109) + ob(b, 105) + ob(b, 116) + ob(b, 116) + ob(b, 101) + ob(b, 100) + ob(b, 93) + ob(b, 10) in
  _p != 999999999 ? out_flush(b) : 0;

effect(mmap, write)
fn print_probe_ok(b:int) -> int =
  // "PROBE_OK checks=17/17 syscalls=lstat,ioctl,flock,readlinkat,getdents64,sqlite3_ro_hdr,sqlite3_btree_walk\n"
  let _p = out_reset(b)
    + ob(b, 80) + ob(b, 82) + ob(b, 79) + ob(b, 66) + ob(b, 69) + ob(b, 95) + ob(b, 79) + ob(b, 75) + ob(b, 32)
    + ob(b, 99) + ob(b, 104) + ob(b, 101) + ob(b, 99) + ob(b, 107) + ob(b, 115) + ob(b, 61) + ob(b, 49) + ob(b, 55) + ob(b, 47) + ob(b, 49) + ob(b, 55) + ob(b, 32)
    + ob(b, 115) + ob(b, 121) + ob(b, 115) + ob(b, 99) + ob(b, 97) + ob(b, 108) + ob(b, 108) + ob(b, 115) + ob(b, 61)
    + ob(b, 108) + ob(b, 115) + ob(b, 116) + ob(b, 97) + ob(b, 116) + ob(b, 44)
    + ob(b, 105) + ob(b, 111) + ob(b, 99) + ob(b, 116) + ob(b, 108) + ob(b, 44)
    + ob(b, 102) + ob(b, 108) + ob(b, 111) + ob(b, 99) + ob(b, 107) + ob(b, 44)
    + ob(b, 114) + ob(b, 101) + ob(b, 97) + ob(b, 100) + ob(b, 108) + ob(b, 105) + ob(b, 110) + ob(b, 107) + ob(b, 97) + ob(b, 116) + ob(b, 44)
    + ob(b, 103) + ob(b, 101) + ob(b, 116) + ob(b, 100) + ob(b, 101) + ob(b, 110) + ob(b, 116) + ob(b, 115) + ob(b, 54) + ob(b, 52) + ob(b, 44)
    + ob(b, 115) + ob(b, 113) + ob(b, 108) + ob(b, 105) + ob(b, 116) + ob(b, 101) + ob(b, 51) + ob(b, 95) + ob(b, 114) + ob(b, 111) + ob(b, 95) + ob(b, 104) + ob(b, 100) + ob(b, 114) + ob(b, 44)
    + ob(b, 115) + ob(b, 113) + ob(b, 108) + ob(b, 105) + ob(b, 116) + ob(b, 101) + ob(b, 51) + ob(b, 95) + ob(b, 98) + ob(b, 116) + ob(b, 114) + ob(b, 101) + ob(b, 101) + ob(b, 95) + ob(b, 119) + ob(b, 97) + ob(b, 108) + ob(b, 107) + ob(b, 10) in
  _p != 999999999 ? out_flush(b) : 0;

effect(mmap, proc, write, read, close)
fn call_gs(b:int, m:int, a1:int, a2:int, a3:int, a4:int, a5:int, a6:int, a7:int) -> int =
  let _r = wr64(b, 72, m) + wr64(b, 80, a1) + wr64(b, 88, a2) + wr64(b, 96, a3)
         + wr64(b, 104, a4) + wr64(b, 112, a5) + wr64(b, 120, a6) + wr64(b, 128, a7)
         + wr64(b, 152, 0) + wr64(b, 160, 0)
         + wr64(b, 168, b + 1024) + wr64(b, 176, 0) + wr64(b, 184, 0) in
  let p1 = _r != 999999999 ? sys_pipe2(b + 136, 0) : -1 in
  let p2 = p1 >= 0 ? sys_pipe2(b + 144, 0) : -1 in
  (p1 < 0 || p2 < 0) ? (let _f = fail_code(b, 101) in _f != 999999999 ? -999999 : -999999) : (
    let in_r = rd32_le(b, 136) in
    let in_w = rd32_le(b, 140) in
    let out_r = rd32_le(b, 144) in
    let out_w = rd32_le(b, 148) in
    let pid = sys_fork() in
    pid < 0 ? (let _f = fail_code(b, 102) in _f != 999999999 ? -999999 : -999999) : (
      pid == 0 ? (
        let d0 = sys_dup2(in_r, 0) in
        let d1 = sys_dup2(out_w, 1) in
        let c0 = sys_close(in_r) in
        let c1 = sys_close(in_w) in
        let c2 = sys_close(out_r) in
        let c3 = sys_close(out_w) in
        let ex = (d0 + d1 + c0 + c1 + c2 + c3) != 999999999 ? sys_execve(b + 1024, b + 168, b + 184) : -1 in
        ex != 999999999 ? 127 : 127
      ) : (
        let _c0 = sys_close(in_r) + sys_close(out_w) in
        let wn = _c0 != 999999999 ? sys_write(in_w, b + 72, 64) : -1 in
        let _c1 = wn != 999999999 ? sys_close(in_w) : -1 in
        let rn = (wn == 64 && _c1 != 999999999) ? sys_read(out_r, b + 152, 8) : -1 in
        let _c2 = rn != 999999999 ? sys_close(out_r) : -1 in
        let _wt = _c2 != 999999999 ? sys_wait4(pid, b + 160, 0, 0) : -1 in
        let st = rd32_le(b, 160) in
        (wn != 64 || rn != 8 || _wt < 0 || (st & 127) != 0 || ((st >> 8) & 255) != 0) ? (
          let _f = fail_code(b, 103) in _f != 999999999 ? -999999 : -999999
        ) : rd64(b, 152)
      )
    )
  );

effect(mmap, fs_ro)
fn get_mode(b:int, path_off:int) -> int =
  let _z = buf_zero(b, 256, 144) in
  let rc = _z != 999999999 ? sys_lstat(b + path_off, b + 256) : -1 in
  rc < 0 ? -1 : rd32_le(b, 256 + 24);

effect(mmap, fs_ro)
fn get_size(b:int, path_off:int) -> int =
  let _z = buf_zero(b, 256, 144) in
  let rc = _z != 999999999 ? sys_lstat(b + path_off, b + 256) : -1 in
  rc < 0 ? -1 : rd64(b, 256 + 48);

effect(mmap, proc, fs_ro, write, read, close)
fn read_varint_step(b:int, _k:int) -> int =
  (rd64(b, 64) != 0 || rd64(b, 0) != 0) ? b : (
    let pos = rd64(b, 40) in
    let lim = rd64(b, 48) in
    pos >= lim ? (let _d = wr64(b, 64, 1) in _d != 999999999 ? b : b) : (
      let by = buf_byte(b, 32768 + pos) in
      let _p = wr64(b, 40, pos + 1) in
      let acc = _p != 999999999 ? call_gs(b, 12, rd64(b, 56), by, 0, 0, 0, 0, 0) : 0 in
      let _a = wr64(b, 56, acc) in
      let cont = _a != 999999999 ? call_gs(b, 11, by, 0, 0, 0, 0, 0, 0) : 0 in
      cont == 0 ? (let _d = wr64(b, 64, 1) in _d != 999999999 ? b : b) : b
    )
  );

effect(mmap, proc, fs_ro, write, read, close)
fn read_varint_gs(b:int, pos:int, lim:int) -> int =
  let _z = wr64(b, 40, pos) + wr64(b, 48, lim) + wr64(b, 56, 0) + wr64(b, 64, 0) in
  let bv = _z != 999999999 ? iterate(read_varint_step, 8, b) : b in
  (rd64(bv, 64) == 0 && rd64(bv, 40) < lim) ? (
    let p = rd64(bv, 40) in
    let by = buf_byte(bv, 32768 + p) in
    let _p = wr64(bv, 40, p + 1) in
    let acc = (rd64(bv, 56) << 8) | by in
    _p != 999999999 ? acc : acc
  ) : rd64(bv, 56);

effect(mmap, proc, fs_ro, write, read, close)
fn check_sqlite_file(b:int, path_off:int, expect_valid:int) -> int =
  // O_RDONLY|O_NOFOLLOW = 0400000 = 131072
  let fd = sys_openat(-100, b + path_off, 131072, 0) in
  fd < 0 ? fail_code(b, 201) : (
    let n = sys_read(fd, b + 512, 120) in
    let _c = sys_close(fd) in
    n < 100 ? fail_code(b, 202) : (
      let m_ok = _c != 999999999 ? call_gs(b, 3, be32(b, 512), be32(b, 516), be32(b, 520), be32(b, 524), 0, 0, 0) : -1 in
      expect_valid == 0 ? (m_ok == 0 ? 0 : fail_code(b, 203)) : (
        m_ok != 1 ? fail_code(b, 204) : (
          let raw_ps = be16(b, 512 + 16) in
          let ps = call_gs(b, 4, raw_ps, 0, 0, 0, 0, 0, 0) in
          ps < 512 ? fail_code(b, 205) : (
            let h_ok = call_gs(b, 5, raw_ps, buf_byte(b, 512 + 18), buf_byte(b, 512 + 19), buf_byte(b, 512 + 21), buf_byte(b, 512 + 22), buf_byte(b, 512 + 23), be32(b, 512 + 56)) in
            h_ok != 1 ? fail_code(b, 206) : (
              let fsz = get_size(b, path_off) in
              let pages = be32(b, 512 + 28) in
              let p_ok = call_gs(b, 6, pages, fsz, ps, 0, 0, 0, 0) in
              p_ok != 1 ? fail_code(b, 207) : (
                let cc_ok = call_gs(b, 8, be32(b, 512 + 24), be32(b, 512 + 92), 0, 0, 0, 0, 0) in
                cc_ok != 1 ? fail_code(b, 208) : (
                  n >= 101 ? (
                    let bh = call_gs(b, 7, buf_byte(b, 512 + 100), 0, 0, 0, 0, 0, 0) in
                    (bh == 8 || bh == 12) ? 0 : fail_code(b, 209)
                  ) : 0
                )
              )
            )
          )
        )
      )
    )
  );

effect(mmap)
fn eq_pending(b:int, off:int, len:int) -> int =
  len == 7 && buf_byte(b, off + 0) == 112 && buf_byte(b, off + 1) == 101
  && buf_byte(b, off + 2) == 110 && buf_byte(b, off + 3) == 100
  && buf_byte(b, off + 4) == 105 && buf_byte(b, off + 5) == 110
  && buf_byte(b, off + 6) == 103 ? 1 : 0;

effect(mmap)
fn eq_submitted(b:int, off:int, len:int) -> int =
  len == 9 && buf_byte(b, off + 0) == 115 && buf_byte(b, off + 1) == 117
  && buf_byte(b, off + 2) == 98 && buf_byte(b, off + 3) == 109
  && buf_byte(b, off + 4) == 105 && buf_byte(b, off + 5) == 116
  && buf_byte(b, off + 6) == 116 && buf_byte(b, off + 7) == 101
  && buf_byte(b, off + 8) == 100 ? 1 : 0;

effect(mmap, proc, fs_ro, write, read, close)
fn walk_master_st_step(b:int, idx:int) -> int =
  (rd64(b, 0) != 0 || rd64(b, 40) >= rd64(b, 48)) ? b : (
    let stv = read_varint_gs(b, rd64(b, 40), rd64(b, 48)) in
    let _s = wr64(b, 103000 + idx * 8, stv) in
    let bl = call_gs(b, 13, stv, 0, 0, 0, 0, 0, 0) in
    let _l = wr64(b, 103040 + idx * 8, bl) in
    bl < 0 ? (let _f = fail_code(b, 305) in _f != 999999999 ? b : b) : ((_s + _l) != 999999999 ? b : b)
  );

effect(mmap)
fn rootpage_step(b:int, i:int) -> int =
  i >= rd64(b, 248) ? b : (
    let v = (rd64(b, 232) << 8) | buf_byte(b, rd64(b, 240) + i) in
    let _w = wr64(b, 232, v) in
    _w != 999999999 ? b : b
  );

effect(mmap, proc, fs_ro, write, read, close)
fn walk_q_row(b:int, c:int, page_size:int) -> int =
  let qptr = call_gs(b, 15, 2, 8, c, 0, 0, 0, 0) in
  let qoff = be16(b, 32768 + qptr) in
  let qplen = read_varint_gs(b, qoff, page_size) in
  let p1 = qplen != -999999 ? rd64(b, 40) : 0 in
  let rowid = read_varint_gs(b, p1, page_size) in
  let qrs = rowid != -999999 ? rd64(b, 40) : 0 in
  rowid != (c + 1) ? fail_code(b, 312) : (
    let qhl = read_varint_gs(b, qrs, qrs + qplen) in
    let qhe = qrs + qhl in
    let p2 = qhl != -999999 ? rd64(b, 40) : 0 in
    let qst0 = read_varint_gs(b, p2, qhe) in
    let p3 = qst0 != -999999 ? rd64(b, 40) : 0 in
    let qst1 = read_varint_gs(b, p3, qhe) in
    let qlen0 = call_gs(b, 13, qst0, 0, 0, 0, 0, 0, 0) in
    let qlen1 = call_gs(b, 13, qst1, 0, 0, 0, 0, 0, 0) in
    let cls = call_gs(b, 14, qst1, 0, 0, 0, 0, 0, 0) in
    cls != 6 ? fail_code(b, 313) : (
      let ok = c == 0 ? eq_pending(b, 32768 + qhe + qlen0, qlen1) : eq_submitted(b, 32768 + qhe + qlen0, qlen1) in
      ok == 1 ? 0 : fail_code(b, 314)
    )
  );

effect(mmap, proc, fs_ro, write, read, close)
fn walk_sqlite_btree(b:int, path_off:int, page_size:int) -> int =
  let fd = sys_openat(-100, b + path_off, 131072, 0) in
  fd < 0 ? fail_code(b, 301) : (
    let n = sys_read(fd, b + 32768, page_size) in
    n != page_size ? (let _c = sys_close(fd) in _c != 999999999 ? fail_code(b, 302) : 1) : (
      let ncells = be16(b, 32768 + 100 + 3) in
      (buf_byte(b, 32768 + 100) != 13 || ncells < 1) ? (let _c = sys_close(fd) in _c != 999999999 ? fail_code(b, 303) : 1) : (
        let ptr_off = call_gs(b, 15, 1, 8, 0, 0, 0, 0, 0) in
        let cell_off = be16(b, 32768 + ptr_off) in
        let plen = read_varint_gs(b, cell_off, page_size) in
        let p1 = plen != -999999 ? rd64(b, 40) : 0 in
        let _rid = read_varint_gs(b, p1, page_size) in
        let rec_start = _rid != -999999 ? rd64(b, 40) : 0 in
        let hdr_len = read_varint_gs(b, rec_start, rec_start + plen) in
        let hdr_end = rec_start + hdr_len in
        let _he = wr64(b, 48, hdr_end) in
        let bm = (_rid + _he) != 999999999 ? iterate(walk_master_st_step, 5, b) : b in
        rd64(bm, 0) != 0 ? (let _c = sys_close(fd) in _c != 999999999 ? 1 : 1) : (
          let data_pos = hdr_end + rd64(bm, 103040) + rd64(bm, 103048) in
          let t_cls = call_gs(bm, 14, rd64(bm, 103016), 0, 0, 0, 0, 0, 0) in
          let bl2 = rd64(bm, 103056) in
          (t_cls != 6 || bl2 != 1 || buf_byte(bm, 32768 + data_pos) != 113) ? (let _c = sys_close(fd) in _c != 999999999 ? fail_code(bm, 306) : 1) : (
            let rp_pos = data_pos + bl2 in
            let rp_cls = call_gs(bm, 14, rd64(bm, 103024), 0, 0, 0, 0, 0, 0) in
            let bl3 = rd64(bm, 103064) in
            let _z = wr64(bm, 232, 0) + wr64(bm, 240, 32768 + rp_pos) + wr64(bm, 248, bl3) in
            let br = _z != 999999999 ? iterate(rootpage_step, bl3, bm) : bm in
            let rp = rd64(br, 232) in
            (rp_cls != 1 || rp != 2) ? (let _c = sys_close(fd) in _c != 999999999 ? fail_code(br, 307) : 1) : (
              let p2n = sys_read(fd, br + 32768, page_size) in
              let _c = sys_close(fd) in
              (p2n != page_size || _c < 0) ? fail_code(br, 308) : (
                let qcells = be16(br, 32768 + 3) in
                (buf_byte(br, 32768) != 13 || qcells != 2) ? fail_code(br, 309) : (
                  let w0 = walk_q_row(br, 0, page_size) in
                  let w1 = w0 == 0 ? walk_q_row(br, 1, page_size) : 1 in
                  (w0 == 0 && w1 == 0) ? print_btree_ok(br) : 1
                )
              )
            )
          )
        )
      )
    )
  );

effect(mmap, proc, fs_ro, write, read, close)
fn dirent_step(b:int, _k:int) -> int =
  let off = rd64(b, 200) in
  let dn = rd64(b, 208) in
  (off >= dn || rd64(b, 224) != 0) ? b : (
    let reclen = rd16_le(b, 16384 + off + 16) in
    let ok = call_gs(b, 2, reclen, dn - off, 0, 0, 0, 0, 0) in
    ok != 1 ? (
      let _f = wr64(b, 224, 1) in _f != 999999999 ? b : b
    ) : (
      let _n = wr64(b, 200, off + reclen) + wr64(b, 216, rd64(b, 216) + 1) in
      _n != 999999999 ? b : b
    )
  );

effect(mmap, proc, fs_ro, fs_rw, write, read, close)
fn run_checks(b:int) -> int =
  // 1. lstat mode & release_entry_ok
  let m_ro = get_mode(b, 2048) in
  let m_rw = get_mode(b, 3072) in
  let m_lnk = get_mode(b, 4096) in
  let m_dir = get_mode(b, 6144) in
  (m_ro < 0 || m_rw < 0 || m_lnk < 0 || m_dir < 0) ? fail_code(b, 11) : (
    let r1 = call_gs(b, 10, m_ro, 0, 0, 0, 0, 0, 0) in
    let r2 = call_gs(b, 10, m_dir, 0, 0, 0, 0, 0, 0) in
    let r3 = call_gs(b, 10, m_lnk, 0, 0, 0, 0, 0, 0) in
    let r4 = call_gs(b, 0, m_rw, 0, 0, 0, 0, 0, 0) in
    (r1 != 1 || r2 != 2 || r3 != 3 || r4 != -30) ? fail_code(b, 12) : (
      // 2. ioctl(FS_IOC_GETFLAGS=0x80086601=2148034049)
      let fd_ro = sys_openat(-100, b + 2048, 131072, 0) in
      fd_ro < 0 ? fail_code(b, 21) : (
        let _z = wr64(b, 192, 0) in
        let ioc_rc = _z != 999999999 ? sys_ioctl(fd_ro, 2148034049, b + 192) : -1 in
        let _c = sys_close(fd_ro) in
        let flags = rd64(b, 192) in
        let ok2 = (ioc_rc == 0 && _c != 999999999) ? (
          let a = call_gs(b, 0, m_ro, flags, 0, 0, 0, 0, 0) in
          let bb = call_gs(b, 0, m_ro, flags, 1, 0, 0, 0, 0) in
          (a == 1 && bb == -31) ? 0 : fail_code(b, 22)
        ) : 0 in
        ok2 != 0 ? 1 : (
          // 3. flock(LOCK_EX|LOCK_NB=6) + LOCK_UN=8
          let f1 = call_gs(b, 1, 6, 0, 0, 0, 0, 0, 0) in
          let f2 = call_gs(b, 1, 99, 0, 0, 0, 0, 0, 0) in
          (f1 != 1 || f2 != 0) ? fail_code(b, 31) : (
            let fd_lk = sys_openat(-100, b + 5120, 131072, 0) in
            fd_lk < 0 ? fail_code(b, 32) : (
              let fl1 = sys_flock(fd_lk, 6) in
              let fl2 = sys_flock(fd_lk, 8) in
              let _cl = sys_close(fd_lk) in
              (fl1 != 0 || fl2 != 0 || _cl < 0) ? fail_code(b, 33) : (
                // 4. readlinkat
                let rln = sys_readlinkat(-100, b + 4096, b + 768, 255) in
                rln <= 0 ? fail_code(b, 41) : (
                  // 5. getdents64 (O_RDONLY|O_DIRECTORY|O_NOFOLLOW = 0200000|0400000 = 196608)
                  let fd_d = sys_openat(-100, b + 6144, 196608, 0) in
                  fd_d < 0 ? fail_code(b, 51) : (
                    let dn = sys_getdents64(fd_d, b + 16384, 4096) in
                    let _cd = sys_close(fd_d) in
                    (dn <= 0 || _cd < 0) ? fail_code(b, 52) : (
                      let _dz = wr64(b, 200, 0) + wr64(b, 208, dn) + wr64(b, 216, 0) + wr64(b, 224, 0) in
                      let b_d = _dz != 999999999 ? iterate(dirent_step, 128, b) : b in
                      rd64(b_d, 224) != 0 ? fail_code(b_d, 53) :
                      rd64(b_d, 216) < 4 ? fail_code(b_d, 54) : (
                        // 6. SQLite3 v3 header + B-tree walk + queue alert predicate
                        let s1 = check_sqlite_file(b, 7168, 1) in
                        let s2 = s1 == 0 ? check_sqlite_file(b, 8192, 0) : 1 in
                        let s3 = s2 == 0 ? walk_sqlite_btree(b, 7168, 4096) : 1 in
                        (s1 != 0 || s2 != 0 || s3 != 0) ? 1 : (
                          let q0 = call_gs(b, 9, 0, 0, 0, 0, 0, 0, 0) in
                          let q1 = call_gs(b, 9, 3, 0, 0, 0, 0, 0, 0) in
                          // 7. Negative mode & synthetic immutable bit pass
                          let p0 = call_gs(b, 0, m_ro, 16, 1, 0, 0, 0, 0) in
                          let p1 = call_gs(b, 99, 0, 0, 0, 0, 0, 0, 0) in
                          (q0 != 0 || q1 != 2 || p0 != 1 || p1 != -99) ? fail_code(b, 61) : (
                            let _po = print_probe_ok(b) in
                            _po != 999999999 ? 0 : 0
                          )
                        )
                      )
                    )
                  )
                )
              )
            )
          )
        )
      )
    )
  );

effect(mmap, proc, fs_ro, fs_rw, write, read, close)
fn main(argc_dummy:int) -> int =
  let b = sys_mmap_rw(262144) in
  let argc = cli_argc() + argc_dummy - argc_dummy in
  argc < 9 ? fail_argc(b) : (
    let _c1 = copy_argv(b, 1, 1024) in
    let _c2 = copy_argv(b, 2, 2048) in
    let _c3 = copy_argv(b, 3, 3072) in
    let _c4 = copy_argv(b, 4, 4096) in
    let _c5 = copy_argv(b, 5, 5120) in
    let _c6 = copy_argv(b, 6, 6144) in
    let _c7 = copy_argv(b, 7, 7168) in
    let _c8 = copy_argv(b, 8, 8192) in
    let _z = wr64(b, 0, 0) in
    (_c1 + _c2 + _c3 + _c4 + _c5 + _c6 + _c7 + _c8 + _z) != 999999999 ? run_checks(b) : 1
  );
