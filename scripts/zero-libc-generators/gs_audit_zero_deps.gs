import "std/slice.gs"
import "std/arena.gs"
import "std/hash_io.gs"

// Pure-GS ABI v2 zero-libc Zero-Dependency Auditor (replaces gs_audit_zero_deps.c).
// Buffer layout inside sys_mmap_rw(5242880):
//   b +       0 ..   4095 : SHA-256 ctx (304=rem, 240..303=hex64, 320..575=K[0..63])
//   b +    4096 ..   4351 : stat buf (256 B)
//   b +    4352 ..   8447 : ELF header buf (4096 B)
//   b +    8448 ..   8719 : counters & counts[5][3]
//   b +    8720 ..   9231 : cur_dir (512 B)
//   b +    9232 ..   9743 : child_path (512 B)
//   b +    9744 ..  10255 : root_path (512 B)
//   b +   16384 ..  32767 : getdents64 buf (16384 B)
//   b +   32768 ..  98303 : streaming read chunk buf (65536 B)
//   b +  524288 ..1048575 : DFS dir stack (1024 * 512 B; byte 511 = dir_idx)
//   b + 1048576 ..5242879 : file content buf (4 MiB)

// SHA-256 primitives reused from selfhost-pure-gs/src-clusters/shared_sha256_pure.gs + std/hash_io.gs
effect(openat, read, close, mmap)
fn w21_bdd613_stream_hash_step(acc:int, i:int, b:int) -> int =
  let rem = rd_u64_le(b, 8528) in
  rem <= 0 ? 1 :
  let fd = rd_u64_le(b, 8520) in
  let want = rem < 65536 ? rem : 65536 in
  let got = sys_read(fd, b + 32768, want) in
  got <= 0 ? (0 - 1) :
  let _u = sha256_feed_fast(b, b + 32768, got) in
  let _r = wr_u64_le(b, 8528, rem - got) in
  (_u + _r) & 0;

effect(openat, read, close, mmap)
fn w21_bdd613_hash_file_path(b:int, path:int) -> int =
  let fd = sys_openat(0 - 100, path, 655360, 0) in
  fd < 0 ? (0 - 1) :
  let fst = sys_fstat(fd, b + 4096) in
  let mode = fst == 0 ? rd_u32_le(b, 4096 + 24) : 0 in
  let sz = fst == 0 ? rd_u64_le(b, 4096 + 48) : 0 in
  let is_reg = (fst == 0 && (mode / 4096) % 16 == 8) ? 1 : 0 in
  is_reg == 0 ? (let _c = sys_close(fd) in (0 - 1) + (_c & 0)) :
  let _hi = s256_init(b) in
  let _wf = wr_u64_le(b, 8520, fd) in
  let _wr = wr_u64_le(b, 8528, sz) in
  let nblk = sz == 0 ? 0 : ((sz + 65535) / 65536) in
  let _st = iterate(w21_bdd613_stream_hash_step, nblk, 0, b + ((_hi + _wf + _wr) & 0)) in
  let rem = rd_u64_le(b, 8528) in
  let _cl = sys_close(fd + ((_st + rem) & 0)) in
  (rem != 0 || _st < 0 || _cl != 0) ? (0 - 1) : s256_final_hex(b);

effect(mmap)
fn w21_bdd613_join_into(dst:int, a:int, b:int) -> int =
  let la = bslice_cstr_len(a, 512) in
  let lb = bslice_cstr_len(b, 512) in
  (la + lb + 2 > 511) ? (0 - 1) :
  let _0 = bslice_copy_n(dst, 0, a, 0, la) in
  let _1 = buf_set_byte(dst, la, 47) in
  let _2 = bslice_copy_n(dst + la + 1, 0, b, 0, lb) in
  let _3 = buf_set_byte(dst + la + 1 + lb, 0, 0) in
  (_0 + _1 + _2 + _3) >= 0 ? (la + lb + 1) : (0 - 1);

effect(mmap)
fn w21_bdd613_push_stack(b:int, p:int, dir_idx:int) -> int =
  let sp = rd_u64_le(b, 8448) in
  sp >= 1024 ? (0 - 1) :
  let dst = b + 524288 + sp * 512 in
  let lp = bslice_cstr_len(p, 512) in
  lp >= 510 ? (0 - 1) :
  let _c = bslice_copy_n(dst, 0, p, 0, lp) in
  let _z = buf_set_byte(dst, lp, 0) in
  let _d = buf_set_byte(dst, 511, dir_idx) in
  let _s = wr_u64_le(b, 8448, sp + 1) in
  (_c + _z + _d + _s) & 0;

effect(mmap)
fn w21_bdd613_is_skip_dir(name:int) -> int =
  let c0 = buf_byte(name, 0) in
  let c1 = buf_byte(name, 1) in
  let c2 = buf_byte(name, 2) in
  (c0 == 46 && (c1 == 0 || (c1 == 46 && c2 == 0))) ? 1 :
  (c0 == 46 && c1 == 103 && c2 == 105 && buf_byte(name, 3) == 116 && buf_byte(name, 4) == 0) ? 1 :
  (c0 == 110 && c1 == 111 && c2 == 100 && buf_byte(name, 3) == 101 && buf_byte(name, 4) == 95 &&
   buf_byte(name, 5) == 109 && buf_byte(name, 6) == 111 && buf_byte(name, 7) == 100 &&
   buf_byte(name, 8) == 117 && buf_byte(name, 9) == 108 && buf_byte(name, 10) == 101 &&
   buf_byte(name, 11) == 115 && buf_byte(name, 12) == 0) ? 1 : 0;

effect(mmap)
fn is_code_file(name:int) -> int =
  let n = bslice_cstr_len(name, 512) in
  (n >= 4 && buf_byte(name, n - 4) == 46 && buf_byte(name, n - 3) == 109 && buf_byte(name, n - 2) == 106 && buf_byte(name, n - 1) == 115) ? 1 :
  (n >= 4 && buf_byte(name, n - 4) == 46 && buf_byte(name, n - 3) == 99 && buf_byte(name, n - 2) == 106 && buf_byte(name, n - 1) == 115) ? 1 :
  (n >= 3 && buf_byte(name, n - 3) == 46 && buf_byte(name, n - 2) == 106 && buf_byte(name, n - 1) == 115) ? 1 :
  (n >= 3 && buf_byte(name, n - 3) == 46 && buf_byte(name, n - 2) == 116 && buf_byte(name, n - 1) == 115) ? 1 : 0;

effect(mmap)
fn match_import_kw_at(b:int, p:int, l:int) -> int =
  let c0 = buf_byte(b, p) in
  (c0 == 105 && p + 6 <= l && buf_byte(b, p + 1) == 109 && buf_byte(b, p + 2) == 112 &&
   buf_byte(b, p + 3) == 111 && buf_byte(b, p + 4) == 114 && buf_byte(b, p + 5) == 116) ? 1 :
  (c0 == 102 && p + 4 <= l && buf_byte(b, p + 1) == 114 && buf_byte(b, p + 2) == 111 &&
   buf_byte(b, p + 3) == 109) ? 1 :
  (c0 == 114 && p + 7 <= l && buf_byte(b, p + 1) == 101 &&
   ((buf_byte(b, p + 2) == 113 && buf_byte(b, p + 3) == 117 && buf_byte(b, p + 4) == 105 &&
     buf_byte(b, p + 5) == 114 && buf_byte(b, p + 6) == 101) ||
    (buf_byte(b, p + 2) == 115 && buf_byte(b, p + 3) == 111 && buf_byte(b, p + 4) == 108 &&
     buf_byte(b, p + 5) == 118 && buf_byte(b, p + 6) == 101))) ? 1 : 0;

effect(mmap)
fn match_pkg0_at(b:int, p:int, l:int) -> int =
  (p + 29 <= l && buf_byte(b, p + 1) == 64 && buf_byte(b, p + 2) == 109 && buf_byte(b, p + 3) == 111 &&
   buf_byte(b, p + 4) == 100 && buf_byte(b, p + 5) == 101 && buf_byte(b, p + 6) == 108 &&
   buf_byte(b, p + 7) == 99 && buf_byte(b, p + 8) == 111 && buf_byte(b, p + 9) == 110 &&
   buf_byte(b, p + 10) == 116 && buf_byte(b, p + 11) == 101 && buf_byte(b, p + 12) == 120 &&
   buf_byte(b, p + 13) == 116 && buf_byte(b, p + 14) == 112 && buf_byte(b, p + 15) == 114 &&
   buf_byte(b, p + 16) == 111 && buf_byte(b, p + 17) == 116 && buf_byte(b, p + 18) == 111 &&
   buf_byte(b, p + 19) == 99 && buf_byte(b, p + 20) == 111 && buf_byte(b, p + 21) == 108 &&
   buf_byte(b, p + 22) == 47 && buf_byte(b, p + 23) == 115 && buf_byte(b, p + 24) == 101 &&
   buf_byte(b, p + 25) == 114 && buf_byte(b, p + 26) == 118 && buf_byte(b, p + 27) == 101 &&
   buf_byte(b, p + 28) == 114) ? 1 : 0;

effect(mmap)
fn match_pkg1_at(b:int, p:int, l:int) -> int =
  (p + 29 <= l && buf_byte(b, p + 1) == 64 && buf_byte(b, p + 2) == 109 && buf_byte(b, p + 3) == 111 &&
   buf_byte(b, p + 4) == 100 && buf_byte(b, p + 5) == 101 && buf_byte(b, p + 6) == 108 &&
   buf_byte(b, p + 7) == 99 && buf_byte(b, p + 8) == 111 && buf_byte(b, p + 9) == 110 &&
   buf_byte(b, p + 10) == 116 && buf_byte(b, p + 11) == 101 && buf_byte(b, p + 12) == 120 &&
   buf_byte(b, p + 13) == 116 && buf_byte(b, p + 14) == 112 && buf_byte(b, p + 15) == 114 &&
   buf_byte(b, p + 16) == 111 && buf_byte(b, p + 17) == 116 && buf_byte(b, p + 18) == 111 &&
   buf_byte(b, p + 19) == 99 && buf_byte(b, p + 20) == 111 && buf_byte(b, p + 21) == 108 &&
   buf_byte(b, p + 22) == 47 && buf_byte(b, p + 23) == 99 && buf_byte(b, p + 24) == 108 &&
   buf_byte(b, p + 25) == 105 && buf_byte(b, p + 26) == 101 && buf_byte(b, p + 27) == 110 &&
   buf_byte(b, p + 28) == 116) ? 1 : 0;

effect(mmap)
fn match_pkg2_at(b:int, p:int, l:int) -> int =
  (p + 4 <= l && buf_byte(b, p + 1) == 122 && buf_byte(b, p + 2) == 111 && buf_byte(b, p + 3) == 100) ? 1 : 0;

effect(mmap)
fn match_pkg3_at(b:int, p:int, l:int) -> int =
  (p + 11 <= l && buf_byte(b, p + 1) == 116 && buf_byte(b, p + 2) == 121 && buf_byte(b, p + 3) == 112 &&
   buf_byte(b, p + 4) == 101 && buf_byte(b, p + 5) == 115 && buf_byte(b, p + 6) == 99 &&
   buf_byte(b, p + 7) == 114 && buf_byte(b, p + 8) == 105 && buf_byte(b, p + 9) == 112 &&
   buf_byte(b, p + 10) == 116) ? 1 : 0;

effect(mmap)
fn match_pkg4_at(b:int, p:int, l:int) -> int =
  (p + 10 <= l && buf_byte(b, p + 1) == 122 && buf_byte(b, p + 2) == 51 && buf_byte(b, p + 3) == 45 &&
   buf_byte(b, p + 4) == 115 && buf_byte(b, p + 5) == 111 && buf_byte(b, p + 6) == 108 &&
   buf_byte(b, p + 7) == 118 && buf_byte(b, p + 8) == 101 && buf_byte(b, p + 9) == 114) ? 1 : 0;

effect(mmap)
fn w21_bdd613_scan_line_step(acc:int, i:int, b:int) -> int =
  let ls = rd_u64_le(b, 8480) in
  let le = rd_u64_le(b, 8488) in
  let p = 1048576 + ls + i in
  let lim = 1048576 + le in
  let has_kw = (acc & 1) | match_import_kw_at(b, p, lim) in
  let ch = buf_byte(b, p) in
  let is_q = (ch == 34 || ch == 39) ? 1 : 0 in
  let m0 = (acc & 2) | (is_q == 1 && match_pkg0_at(b, p, lim) == 1 ? 2 : 0) in
  let m1 = (acc & 4) | (is_q == 1 && match_pkg1_at(b, p, lim) == 1 ? 4 : 0) in
  let m2 = (acc & 8) | (is_q == 1 && match_pkg2_at(b, p, lim) == 1 ? 8 : 0) in
  let m3 = (acc & 16) | (is_q == 1 && match_pkg3_at(b, p, lim) == 1 ? 16 : 0) in
  let m4 = (acc & 32) | (is_q == 1 && match_pkg4_at(b, p, lim) == 1 ? 32 : 0) in
  has_kw | m0 | m1 | m2 | m3 | m4;

effect(mmap)
fn inc_pkg_count(b:int, p:int, d:int) -> int =
  let off = 8600 + (p * 3 + d) * 8 in
  wr_u64_le(b, off, rd_u64_le(b, off) + 1);

effect(mmap)
fn w21_bdd613_process_line(b:int, ls:int, le:int, dir_idx:int) -> int =
  let llen = le - ls in
  llen <= 0 ? 0 :
  let _w0 = wr_u64_le(b, 8480, ls) in
  let _w1 = wr_u64_le(b, 8488, le) in
  let mask = iterate(w21_bdd613_scan_line_step, llen, 0, b + ((_w0 + _w1) & 0)) in
  (mask & 1) == 0 ? 0 :
  let _c0 = (mask & 2) != 0 ? inc_pkg_count(b, 0, dir_idx) : 0 in
  let _c1 = (mask & 4) != 0 ? inc_pkg_count(b, 1, dir_idx) : 0 in
  let _c2 = (mask & 8) != 0 ? inc_pkg_count(b, 2, dir_idx) : 0 in
  let _c3 = (mask & 16) != 0 ? inc_pkg_count(b, 3, dir_idx) : 0 in
  let _c4 = (mask & 32) != 0 ? inc_pkg_count(b, 4, dir_idx) : 0 in
  (_c0 + _c1 + _c2 + _c3 + _c4) & 0;

effect(mmap)
fn flush_line_mask(b:int, mask:int, dir_idx:int) -> int =
  (mask & 1) == 0 ? 0 :
  let _c0 = (mask & 2) != 0 ? inc_pkg_count(b, 0, dir_idx) : 0 in
  let _c1 = (mask & 4) != 0 ? inc_pkg_count(b, 1, dir_idx) : 0 in
  let _c2 = (mask & 8) != 0 ? inc_pkg_count(b, 2, dir_idx) : 0 in
  let _c3 = (mask & 16) != 0 ? inc_pkg_count(b, 3, dir_idx) : 0 in
  let _c4 = (mask & 32) != 0 ? inc_pkg_count(b, 4, dir_idx) : 0 in
  (_c0 + _c1 + _c2 + _c3 + _c4) & 0;

effect(mmap)
fn w23_gs_audit_zero_deps_bdd613_scan_byte_step(acc:int, i:int, b:int) -> int =
  let mask = acc & 63 in
  let fl = (acc >> 8) & 16777215 in
  let base = (acc >> 32) & 16777215 in
  let pos = base + i in
  pos >= fl ? acc :
  let p = 1048576 + pos in
  let ch = buf_byte(b, p) in
  let nmask =
    ch == 10 ?
      (mask == 0 ? 0 : (let _fl = flush_line_mask(b, mask, rd_u64_le(b, 8464)) in _fl & 0)) :
    (ch == 105 || ch == 102 || ch == 114) ?
      ((mask & 1) | match_import_kw_at(b, p, 1048576 + fl) | (mask & 62)) :
    (ch == 34 || ch == 39) ?
      (let lim = 1048576 + fl in
       let m0 = match_pkg0_at(b, p, lim) == 1 ? 2 : 0 in
       let m1 = match_pkg1_at(b, p, lim) == 1 ? 4 : 0 in
       let m2 = match_pkg2_at(b, p, lim) == 1 ? 8 : 0 in
       let m3 = match_pkg3_at(b, p, lim) == 1 ? 16 : 0 in
       let m4 = match_pkg4_at(b, p, lim) == 1 ? 32 : 0 in
       mask | m0 | m1 | m2 | m3 | m4) :
    mask in
  nmask | (fl << 8) | (base << 32);

effect(mmap)
fn w23_gs_audit_zero_deps_bdd613_scan_buf_chunks_step(acc:int, i:int, b:int) -> int =
  let pos = rd_u64_le(b, 8480) in
  let fl = rd_u64_le(b, 8472) in
  pos >= fl ? acc :
  let rem = fl - pos in
  let n = rem < 65536 ? rem : 65536 in
  let init_acc = (acc & 63) | (fl << 8) | (pos << 32) in
  let res = iterate(w23_gs_audit_zero_deps_bdd613_scan_byte_step, n, init_acc, b) in
  let _wp = wr_u64_le(b, 8480, pos + n) in
  (res & 63) + (_wp & 0);

effect(openat, read, close, mmap)
fn w21_bdd613_read_all_step(acc:int, i:int, b:int) -> int =
  let pos = rd_u64_le(b, 8480) in
  let sz = rd_u64_le(b, 8472) in
  pos >= sz ? 1 :
  let fd = rd_u64_le(b, 8520) in
  let want = sz - pos in
  let got = sys_read(fd, b + 1048576 + pos, want) in
  got <= 0 ? (0 - 1) : wr_u64_le(b, 8480, pos + got);

effect(openat, read, close, mmap)
fn w23_gs_audit_zero_deps_bdd613_scan_file(b:int, path:int, dir_idx:int) -> int =
  let fd = sys_openat(0 - 100, path, 655360, 0) in
  fd < 0 ? 0 :
  let fst = sys_fstat(fd, b + 4096) in
  let mode = fst == 0 ? rd_u32_le(b, 4096 + 24) : 0 in
  let sz = fst == 0 ? rd_u64_le(b, 4096 + 48) : 0 in
  let ok = (fst == 0 && (mode / 4096) % 16 == 8 && sz <= 4194304) ? 1 : 0 in
  ok == 0 ? (let _c = sys_close(fd) in _c & 0) :
  let _wf = wr_u64_le(b, 8520, fd) in
  let _ws = wr_u64_le(b, 8472, sz) in
  let _wp = wr_u64_le(b, 8480, 0) in
  let _wd = wr_u64_le(b, 8464, dir_idx) in
  let _rd = iterate(w21_bdd613_read_all_step, 1024, 0, b + ((_wf + _ws + _wp + _wd) & 0)) in
  let pos = rd_u64_le(b, 8480) in
  let _cl = sys_close(fd + ((_rd + pos) & 0)) in
  let _nf = wr_u64_le(b, 8456, rd_u64_le(b, 8456) + 1) in
  let _wfl = wr_u64_le(b, 8472, pos) in
  let _wls = wr_u64_le(b, 8480, 0) in
  let nchunks = pos == 0 ? 0 : ((pos + 65535) / 65536) in
  let last_mask = iterate(w23_gs_audit_zero_deps_bdd613_scan_buf_chunks_step, nchunks, 0, b + ((_cl + _nf + _wfl + _wls) & 0)) in
  flush_line_mask(b, last_mask, dir_idx);

effect(openat, getdents64, read, close, mmap)
fn w21_bdd613_dent_step(acc:int, i:int, b:int) -> int =
  let nread = rd_u64_le(b, 8496) in
  let off = rd_u64_le(b, 8504) in
  off >= nread ? 1 :
  let ent = b + 16384 + off in
  let reclen = rd_u16_le(ent, 16) in
  reclen == 0 ? 1 :
  let dtype = buf_byte(ent, 18) in
  let name = ent + 19 in
  let _no = wr_u64_le(b, 8504, off + reclen) in
  w21_bdd613_is_skip_dir(name) == 1 ? (_no & 0) :
  let dir_idx = rd_u64_le(b, 8464) in
  let _jn = w21_bdd613_join_into(b + 9232, b + 8720, name) in
  _jn < 0 ? ((_no + _jn) & 0) :
  dtype == 4 ? w21_bdd613_push_stack(b, b + 9232 + ((_no + _jn) & 0), dir_idx) :
  dtype == 8 ? (is_code_file(name) == 1 ? w23_gs_audit_zero_deps_bdd613_scan_file(b, b + 9232 + ((_no + _jn) & 0), dir_idx) : 0) :
  (_no & 0);

effect(openat, getdents64, read, close, mmap)
fn w23_gs_audit_zero_deps_bdd613_read_dir_loop_step(acc:int, i:int, b:int) -> int =
  let fd = rd_u64_le(b, 8512) in
  let nread = sys_getdents64(fd, b + 16384, 16384) in
  nread <= 0 ? 1 :
  let _wn = wr_u64_le(b, 8496, nread) in
  let _wo = wr_u64_le(b, 8504, 0) in
  let _ds = iterate(w21_bdd613_dent_step, 1024, 0, b + ((_wn + _wo) & 0)) in
  _ds & 0;

effect(openat, getdents64, read, close, mmap)
fn w21_bdd613_dfs_step(acc:int, i:int, b:int) -> int =
  let sp = rd_u64_le(b, 8448) in
  sp == 0 ? 1 :
  let nsp = sp - 1 in
  let _ws = wr_u64_le(b, 8448, nsp) in
  let src = b + 524288 + nsp * 512 in
  let dir_idx = buf_byte(src, 511) in
  let lp = bslice_cstr_len(src, 512) in
  let _cp = bslice_copy_n(b + 8720, 0, src, 0, lp) in
  let _z = buf_set_byte(b + 8720, lp, 0) in
  let _wd = wr_u64_le(b, 8464, dir_idx) in
  let fd = sys_openat(0 - 100, b + 8720 + ((_ws + _cp + _z + _wd) & 0), 720896, 0) in
  fd < 0 ? 0 :
  let _wf = wr_u64_le(b, 8512, fd) in
  let _lp = iterate(w23_gs_audit_zero_deps_bdd613_read_dir_loop_step, 256, 0, b + (_wf & 0)) in
  let _cl = sys_close(fd + (_lp & 0)) in
  _cl & 0;

effect(mmap)
fn w21_bdd613_ph_count_step(acc:int, i:int, b:int) -> int =
  let phoff = rd_u64_le(b, 4352 + 32) in
  let phent = rd_u16_le(b, 4352 + 54) in
  let pt = rd_u32_le(b, 4352 + phoff + i * phent) in
  let pl = (acc & 65535) + (pt == 1 ? 1 : 0) in
  let pi = ((acc >> 16) & 65535) + (pt == 3 ? 1 : 0) in
  let pd = ((acc >> 32) & 65535) + (pt == 2 ? 1 : 0) in
  pl + (pi << 16) + (pd << 32);

effect(openat, read, write, close, mmap, exit_group)
fn w21_bdd613_do_check_elf(b:int, path:int) -> int =
  let fd = sys_openat(0 - 100, path, 655360, 0) in
  let fst = fd >= 0 ? sys_fstat(fd, b + 4096) : (0 - 1) in
  let mode = fst == 0 ? rd_u32_le(b, 4096 + 24) : 0 in
  let sz = fst == 0 ? rd_u64_le(b, 4096 + 48) : 0 in
  let is_reg = (fd >= 0 && fst == 0 && (mode / 4096) % 16 == 8 && sz >= 64) ? 1 : 0 in
  let want = sz < 4096 ? sz : 4096 in
  let got = is_reg == 1 ? sys_read(fd, b + 4352, want) : 0 in
  let cl = fd >= 0 ? sys_close(fd) : 0 in
  (is_reg == 0 || got < 64 || cl != 0) ? sys_exit(1) :
  (buf_byte(b, 4352) != 127 || buf_byte(b, 4353) != 69 || buf_byte(b, 4354) != 76 || buf_byte(b, 4355) != 70) ? sys_exit(1) :
  (buf_byte(b, 4356) != 2 || buf_byte(b, 4357) != 1) ? sys_exit(1) :
  let etype = rd_u16_le(b, 4352 + 16) in
  let emach = rd_u16_le(b, 4352 + 18) in
  let phoff = rd_u64_le(b, 4352 + 32) in
  let phent = rd_u16_le(b, 4352 + 54) in
  let phnum = rd_u16_le(b, 4352 + 56) in
  (etype != 2 || emach != 62 || phent < 56 || phnum == 0 || phoff + phnum * phent > got) ? sys_exit(1) :
  let ph = iterate(w21_bdd613_ph_count_step, phnum, 0, b) in
  let pl = ph & 65535 in
  let pi = (ph >> 16) & 65535 in
  let pd = (ph >> 32) & 65535 in
  (pl >= 1 && pi == 0 && pd == 0) ?
    (let _0 = sys_write(1, "ELF64_ZERO_LIBC=PASS bytes=", 27) in
     let _1 = sys_write_i64(1, sz) in
     let _2 = sys_write(1, "\n", 1) in
     sys_exit((_0 + _1 + _2) >= 0 ? 0 : 1)) :
    (let _0 = sys_write(1, "ELF64_ZERO_LIBC=FAIL bytes=", 27) in
     let _1 = sys_write_i64(1, sz) in
     let _2 = sys_write(1, "\n", 1) in
     sys_exit((_0 + _1 + _2) >= 0 ? 1 : 1));

effect(openat, read, write, close, mmap, exit_group)
fn w21_bdd613_do_sha256(b:int, path:int) -> int =
  let rc = w21_bdd613_hash_file_path(b, path) in
  rc != 0 ? sys_exit(1) :
  let _0 = sys_write(1, b + 240, 64) in
  let _1 = sys_write(1, "  ", 2) in
  let _2 = sys_write(1, path, bslice_cstr_len(path, 512)) in
  let _3 = sys_write(1, "\n", 1) in
  sys_exit((_0 + _1 + _2 + _3) >= 0 ? 0 : 1);

effect(write, mmap)
fn emit_pkg_counts(b:int, p:int) -> int =
  let c0 = rd_u64_le(b, 8600 + (p * 3 + 0) * 8) in
  let c1 = rd_u64_le(b, 8600 + (p * 3 + 1) * 8) in
  let c2 = rd_u64_le(b, 8600 + (p * 3 + 2) * 8) in
  let _0 = sys_write(1, "{\"src\":", 7) in
  let _1 = sys_write_i64(1, c0) in
  let _2 = sys_write(1, ",\"scripts\":", 11) in
  let _3 = sys_write_i64(1, c1) in
  let _4 = sys_write(1, ",\"test\":", 8) in
  let _5 = sys_write_i64(1, c2) in
  let _6 = sys_write(1, "}", 1) in
  _0 + _1 + _2 + _3 + _4 + _5 + _6;

effect(write, mmap, exit_group)
fn w21_bdd613_emit_summary(b:int) -> int =
  let fs = rd_u64_le(b, 8456) in
  let s0 = rd_u64_le(b, 8600) + rd_u64_le(b, 8608) + rd_u64_le(b, 8616) in
  let s1 = rd_u64_le(b, 8624) + rd_u64_le(b, 8632) + rd_u64_le(b, 8640) in
  let s2 = rd_u64_le(b, 8648) + rd_u64_le(b, 8656) + rd_u64_le(b, 8664) in
  let s3 = rd_u64_le(b, 8672) + rd_u64_le(b, 8680) + rd_u64_le(b, 8688) in
  let s4 = rd_u64_le(b, 8696) + rd_u64_le(b, 8704) + rd_u64_le(b, 8712) in
  let hard = s0 + s1 + s2 in
  let opt = s3 + s4 in
  let _0 = sys_write(1, "{\"schema\":\"gs-code/zero-dep-audit-v1\",\"filesScanned\":", 53) in
  let _1 = sys_write_i64(1, fs) in
  let _2 = sys_write(1, ",\"hardZeroViolations\":", 22) in
  let _3 = sys_write_i64(1, hard) in
  let _4 = sys_write(1, ",\"optionalOnlyRefs\":", 20) in
  let _5 = sys_write_i64(1, opt) in
  let _6 = sys_write(1, ",\"byPackage\":{\"@modelcontextprotocol/server\":", 45) in
  let _p0 = emit_pkg_counts(b + ((_0 + _1 + _2 + _3 + _4 + _5 + _6) & 0), 0) in
  let _7 = sys_write(1, ",\"@modelcontextprotocol/client\":", 32) in
  let _p1 = emit_pkg_counts(b + ((_p0 + _7) & 0), 1) in
  let _8 = sys_write(1, ",\"zod\":", 7) in
  let _p2 = emit_pkg_counts(b + ((_p1 + _8) & 0), 2) in
  let _9 = sys_write(1, ",\"typescript\":", 14) in
  let _p3 = emit_pkg_counts(b + ((_p2 + _9) & 0), 3) in
  let _a = sys_write(1, ",\"z3-solver\":", 13) in
  let _p4 = emit_pkg_counts(b + ((_p3 + _a) & 0), 4) in
  let _b = sys_write(1, "}}\n", 3) in
  let _all = _0 + _1 + _2 + _3 + _4 + _5 + _6 + _p0 + _7 + _p1 + _8 + _p2 + _9 + _p3 + _a + _p4 + _b in
  sys_exit((_all >= 0 && hard > 0) ? 1 : (_all >= 0 ? 0 : 1));

fn w21_bdd613_eq_root_flag(a:int) -> int =
  (buf_byte(a, 0) == 45 && buf_byte(a, 1) == 45 && buf_byte(a, 2) == 114 &&
   buf_byte(a, 3) == 111 && buf_byte(a, 4) == 111 && buf_byte(a, 5) == 116 &&
   buf_byte(a, 6) == 0) ? 1 : 0;

fn w21_bdd613_eq_sha_flag(a:int) -> int =
  (buf_byte(a, 0) == 45 && buf_byte(a, 1) == 45 && buf_byte(a, 2) == 115 &&
   buf_byte(a, 3) == 104 && buf_byte(a, 4) == 97 && buf_byte(a, 5) == 50 &&
   buf_byte(a, 6) == 53 && buf_byte(a, 7) == 54 && buf_byte(a, 8) == 0) ? 1 : 0;

fn w21_bdd613_eq_elf_flag(a:int) -> int =
  (buf_byte(a, 0) == 45 && buf_byte(a, 1) == 45 && buf_byte(a, 2) == 99 &&
   buf_byte(a, 3) == 104 && buf_byte(a, 4) == 101 && buf_byte(a, 5) == 99 &&
   buf_byte(a, 6) == 107 && buf_byte(a, 7) == 45 && buf_byte(a, 8) == 101 &&
   buf_byte(a, 9) == 108 && buf_byte(a, 10) == 102 && buf_byte(a, 11) == 54 &&
   buf_byte(a, 12) == 52 && buf_byte(a, 13) == 0) ? 1 : 0;

effect(mmap)
fn zero_counts_step(acc:int, i:int, b:int) -> int =
  acc + wr_u64_le(b, 8600 + i * 8, 0);

effect(openat, getdents64, read, write, close, mmap, exit_group)
fn w21_bdd613_run_root(b:int, root:int) -> int =
  let lr = bslice_cstr_len(root, 512) in
  let _cp = bslice_copy_n(b + 9744, 0, root, 0, lr) in
  let _zr = buf_set_byte(b + 9744, lr, 0) in
  let _s0 = buf_set_byte(b + 9232, 0, 115) in let _s1 = buf_set_byte(b + 9232, 1, 114) in
  let _s2 = buf_set_byte(b + 9232, 2, 99) in let _s3 = buf_set_byte(b + 9232, 3, 0) in
  let _j0 = w21_bdd613_join_into(b + 8720, b + 9744 + ((_cp + _zr) & 0), b + 9232 + ((_s0 + _s1 + _s2 + _s3) & 0)) in
  let _p0 = _j0 >= 0 ? w21_bdd613_push_stack(b, b + 8720 + (_j0 & 0), 0) : 0 in
  let _c0 = buf_set_byte(b + 9232, 0, 115) in let _c1 = buf_set_byte(b + 9232, 1, 99) in
  let _c2 = buf_set_byte(b + 9232, 2, 114) in let _c3 = buf_set_byte(b + 9232, 3, 105) in
  let _c4 = buf_set_byte(b + 9232, 4, 112) in let _c5 = buf_set_byte(b + 9232, 5, 116) in
  let _c6 = buf_set_byte(b + 9232, 6, 115) in let _c7 = buf_set_byte(b + 9232, 7, 0) in
  let _j1 = w21_bdd613_join_into(b + 8720, b + 9744 + (_p0 & 0), b + 9232 + ((_c0 + _c1 + _c2 + _c3 + _c4 + _c5 + _c6 + _c7) & 0)) in
  let _p1 = _j1 >= 0 ? w21_bdd613_push_stack(b, b + 8720 + (_j1 & 0), 1) : 0 in
  let _t0 = buf_set_byte(b + 9232, 0, 116) in let _t1 = buf_set_byte(b + 9232, 1, 101) in
  let _t2 = buf_set_byte(b + 9232, 2, 115) in let _t3 = buf_set_byte(b + 9232, 3, 116) in
  let _t4 = buf_set_byte(b + 9232, 4, 0) in
  let _j2 = w21_bdd613_join_into(b + 8720, b + 9744 + (_p1 & 0), b + 9232 + ((_t0 + _t1 + _t2 + _t3 + _t4) & 0)) in
  let _p2 = _j2 >= 0 ? w21_bdd613_push_stack(b, b + 8720 + (_j2 & 0), 2) : 0 in
  let _d = iterate(w21_bdd613_dfs_step, 4096, 0, b + (_p2 & 0)) in
  w21_bdd613_emit_summary(b + (_d & 0));

effect(openat, getdents64, read, write, close, mmap, exit_group)
fn main(x:int) -> int =
  let b = sys_mmap_rw(5242880) in
  b <= 0 ? sys_exit(1) :
  let _z0 = wr_u64_le(b, 8448, 0) in
  let _z1 = wr_u64_le(b, 8456, 0) in
  let _zc = iterate(zero_counts_step, 15, 0, b + ((_z0 + _z1) & 0)) in
  let argc = cli_argc() in
  argc == 1 ?
    (let _d0 = buf_set_byte(b + 9232, 0, 46) in let _d1 = buf_set_byte(b + 9232, 1, 0) in
     w21_bdd613_run_root(b + (_zc & 0), b + 9232 + ((_d0 + _d1) & 0))) :
  argc == 3 ?
    (let a1 = cli_argv_ptr(1) in
     let a2 = cli_argv_ptr(2) in
     w21_bdd613_eq_sha_flag(a1) == 1 ? w21_bdd613_do_sha256(b, a2) :
     w21_bdd613_eq_elf_flag(a1) == 1 ? w21_bdd613_do_check_elf(b, a2) :
     w21_bdd613_eq_root_flag(a1) == 1 ? w21_bdd613_run_root(b + (_zc & 0), a2) :
     sys_exit(2)) :
  sys_exit(2);
