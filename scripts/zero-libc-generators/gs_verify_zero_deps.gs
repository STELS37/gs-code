import "std/slice.gs"
import "std/arena.gs"
import "std/hash_io.gs"

// Pure-GS ABI v2 zero-libc Strict Zero-Dependency Gate (replaces gs_verify_zero_deps.c).
// Buffer layout inside sys_mmap_rw(5242880):
//   b +       0 ..   4095 : SHA-256 ctx (304=rem, 240..303=hex64, 320..575=K[0..63])
//   b +    4096 ..   4351 : stat buf (256 B)
//   b +    4352 ..   8447 : ELF header buf (4096 B)
//   b +    8448 ..   8719 : counters:
//                           8448=stack_sp, 8456=files_scanned, 8464=pkg_deps,
//                           8472=static_ext, 8480=dyn_opt, 8488=dyn_unexp,
//                           8496=file_len, 8504=pos, 8512=dent_nread, 8520=dent_off,
//                           8528=dir_fd, 8536=hash_fd, 8544=hash_rem,
//                           8552=line_start
//   b +    8720 ..   9231 : cur_dir (512 B)
//   b +    9232 ..   9743 : child_path (512 B)
//   b +    9744 ..  10255 : root_path (512 B)
//   b +   16384 ..  32767 : getdents64 buf (16384 B)
//   b +   32768 ..  98303 : streaming read chunk buf (65536 B)
//   b +  524288 ..1048575 : DFS dir stack (1024 * 512 B)
//   b + 1048576 ..5242879 : file content buf (4 MiB)

// SHA-256 primitives reused from selfhost-pure-gs/src-clusters/shared_sha256_pure.gs + std/hash_io.gs
fn is_sp(c:int) -> int = (c == 32 || c == 9 || c == 13) ? 1 : 0;
fn is_spnl(c:int) -> int = (c == 32 || c == 9 || c == 13 || c == 10) ? 1 : 0;
fn w21_0ab9d6_is_ident_start(c:int) -> int = ((c >= 97 && c <= 122) || (c >= 65 && c <= 90) || c == 64 || c == 95) ? 1 : 0;
fn is_spec_char(c:int) -> int =
  ((c >= 97 && c <= 122) || (c >= 65 && c <= 90) || (c >= 48 && c <= 57) ||
   c == 64 || c == 95 || c == 46 || c == 47 || c == 45) ? 1 : 0;
fn is_wb(c:int) -> int =
  ((c >= 97 && c <= 122) || (c >= 65 && c <= 90) || (c >= 48 && c <= 57) ||
   c == 95 || c == 36) ? 0 : 1;

effect(openat, read, close, mmap)
fn w21_0ab9d6_stream_hash_step(acc:int, i:int, b:int) -> int =
  let rem = rd_u64_le(b, 8544) in
  rem <= 0 ? 1 :
  let fd = rd_u64_le(b, 8536) in
  let want = rem < 65536 ? rem : 65536 in
  let got = sys_read(fd, b + 32768, want) in
  got <= 0 ? (0 - 1) :
  let _u = sha256_feed_fast(b, b + 32768, got) in
  let _r = wr_u64_le(b, 8544, rem - got) in
  (_u + _r) & 0;

effect(openat, read, close, mmap)
fn w21_0ab9d6_hash_file_path(b:int, path:int) -> int =
  let fd = sys_openat(0 - 100, path, 655360, 0) in
  fd < 0 ? (0 - 1) :
  let fst = sys_fstat(fd, b + 4096) in
  let mode = fst == 0 ? rd_u32_le(b, 4096 + 24) : 0 in
  let sz = fst == 0 ? rd_u64_le(b, 4096 + 48) : 0 in
  let is_reg = (fst == 0 && (mode / 4096) % 16 == 8) ? 1 : 0 in
  is_reg == 0 ? (let _c = sys_close(fd) in (0 - 1) + (_c & 0)) :
  let _hi = s256_init(b) in
  let _wf = wr_u64_le(b, 8536, fd) in
  let _wr = wr_u64_le(b, 8544, sz) in
  let nblk = sz == 0 ? 0 : ((sz + 65535) / 65536) in
  let _st = iterate(w21_0ab9d6_stream_hash_step, nblk, 0, b + ((_hi + _wf + _wr) & 0)) in
  let rem = rd_u64_le(b, 8544) in
  let _cl = sys_close(fd + ((_st + rem) & 0)) in
  (rem != 0 || _st < 0 || _cl != 0) ? (0 - 1) : s256_final_hex(b);



effect(mmap)
fn w21_0ab9d6_join_into(dst:int, a:int, b:int) -> int =
  let la = bslice_cstr_len(a, 65536) in
  let lb = bslice_cstr_len(b, 65536) in
  (la + lb + 2 > 511) ? (0 - 1) :
  let _0 = bslice_copy_n(dst, 0, a, 0, la) in
  let _1 = buf_set_byte(dst, la, 47) in
  let _2 = bslice_copy_n(dst + la + 1, 0, b, 0, lb) in
  let _3 = buf_set_byte(dst + la + 1 + lb, 0, 0) in
  (_0 + _1 + _2 + _3) >= 0 ? (la + lb + 1) : (0 - 1);

effect(mmap)
fn w21_0ab9d6_push_stack(b:int, p:int) -> int =
  let sp = rd_u64_le(b, 8448) in
  sp >= 1024 ? (0 - 1) :
  let dst = b + 524288 + sp * 512 in
  let lp = bslice_cstr_len(p, 65536) in
  lp >= 510 ? (0 - 1) :
  let _c = bslice_copy_n(dst, 0, p, 0, lp) in
  let _z = buf_set_byte(dst, lp, 0) in
  let _s = wr_u64_le(b, 8448, sp + 1) in
  (_c + _z + _s) & 0;

effect(mmap)
fn is_skip_entry(name:int) -> int =
  let c0 = buf_byte(name, 0) in
  c0 == 46 ? 1 :
  (c0 == 110 && buf_byte(name, 1) == 111 && buf_byte(name, 2) == 100 && buf_byte(name, 3) == 101 &&
   buf_byte(name, 4) == 95 && buf_byte(name, 5) == 109 && buf_byte(name, 6) == 111 &&
   buf_byte(name, 7) == 100 && buf_byte(name, 8) == 117 && buf_byte(name, 9) == 108 &&
   buf_byte(name, 10) == 101 && buf_byte(name, 11) == 115 && buf_byte(name, 12) == 0) ? 1 : 0;

effect(mmap)
fn is_js_file(name:int) -> int =
  let n = bslice_cstr_len(name, 65536) in
  (n >= 4 && buf_byte(name, n - 4) == 46 && buf_byte(name, n - 3) == 109 && buf_byte(name, n - 2) == 106 && buf_byte(name, n - 1) == 115) ? 1 :
  (n >= 4 && buf_byte(name, n - 4) == 46 && buf_byte(name, n - 3) == 99 && buf_byte(name, n - 2) == 106 && buf_byte(name, n - 1) == 115) ? 1 :
  (n >= 3 && buf_byte(name, n - 3) == 46 && buf_byte(name, n - 2) == 106 && buf_byte(name, n - 1) == 115) ? 1 : 0;

effect(mmap, fs_ro, fs_rw)
fn is_ext_spec_step(acc:int, i:int, b:int) -> int =
  let s0 = acc & 16777215 in
  let ok = (acc >> 32) & 1 in
  ok == 0 ? acc :
  (is_spec_char(buf_byte(b, 1048576 + s0 + i)) == 1 ? acc : s0);

effect(mmap, fs_ro, fs_rw)
fn is_external_spec(b:int, s0:int, slen:int) -> int =
  slen <= 0 ? 0 :
  let c0 = buf_byte(b, 1048576 + s0) in
  (c0 == 46 || c0 == 47 || w21_0ab9d6_is_ident_start(c0) == 0) ? 0 :
  (slen >= 5 && c0 == 110 && buf_byte(b, 1048576 + s0 + 1) == 111 && buf_byte(b, 1048576 + s0 + 2) == 100 &&
   buf_byte(b, 1048576 + s0 + 3) == 101 && buf_byte(b, 1048576 + s0 + 4) == 58) ? 0 :
  (slen >= 5 && c0 == 102 && buf_byte(b, 1048576 + s0 + 1) == 105 && buf_byte(b, 1048576 + s0 + 2) == 108 &&
   buf_byte(b, 1048576 + s0 + 3) == 101 && buf_byte(b, 1048576 + s0 + 4) == 58) ? 0 :
  let r = iterate(is_ext_spec_step, slen, s0 | (1 << 32), b) in
  (r >> 32) & 1;

effect(mmap)
fn is_allowed_opt_dyn(b:int, s0:int, slen:int) -> int =
  let p = 1048576 + s0 in
  (slen == 9 && buf_byte(b, p) == 122 && buf_byte(b, p + 1) == 51 && buf_byte(b, p + 2) == 45 &&
   buf_byte(b, p + 3) == 115 && buf_byte(b, p + 4) == 111 && buf_byte(b, p + 5) == 108 &&
   buf_byte(b, p + 6) == 118 && buf_byte(b, p + 7) == 101 && buf_byte(b, p + 8) == 114) ? 1 :
  (slen == 10 && buf_byte(b, p) == 116 && buf_byte(b, p + 1) == 121 && buf_byte(b, p + 2) == 112 &&
   buf_byte(b, p + 3) == 101 && buf_byte(b, p + 4) == 115 && buf_byte(b, p + 5) == 99 &&
   buf_byte(b, p + 6) == 114 && buf_byte(b, p + 7) == 105 && buf_byte(b, p + 8) == 112 &&
   buf_byte(b, p + 9) == 116) ? 1 :
  (slen == 6 && buf_byte(b, p) == 118 && buf_byte(b, p + 1) == 115 && buf_byte(b, p + 2) == 99 &&
   buf_byte(b, p + 3) == 111 && buf_byte(b, p + 4) == 100 && buf_byte(b, p + 5) == 101) ? 1 : 0;

effect(mmap)
fn is_ignored_dyn(b:int, s0:int, slen:int) -> int =
  let p = 1048576 + s0 in
  (slen == 4 && buf_byte(b, p) == 115 && buf_byte(b, p + 1) == 112 && buf_byte(b, p + 2) == 101 && buf_byte(b, p + 3) == 99) ? 1 :
  (slen == 3 && buf_byte(b, p) == 109 && buf_byte(b, p + 1) == 111 && buf_byte(b, p + 2) == 100) ? 1 :
  (slen == 7 && buf_byte(b, p) == 102 && buf_byte(b, p + 1) == 105 && buf_byte(b, p + 2) == 120 &&
   buf_byte(b, p + 3) == 116 && buf_byte(b, p + 4) == 117 && buf_byte(b, p + 5) == 114 &&
   buf_byte(b, p + 6) == 101) ? 1 : 0;

effect(mmap)
fn match_dyn_pfx_len(b:int, p:int, lim:int) -> int =
  let c0 = buf_byte(b, p) in
  (c0 == 105 && p + 7 <= lim && buf_byte(b, p + 1) == 109 && buf_byte(b, p + 2) == 112 &&
   buf_byte(b, p + 3) == 111 && buf_byte(b, p + 4) == 114 && buf_byte(b, p + 5) == 116 &&
   buf_byte(b, p + 6) == 40) ? 7 :
  (c0 == 114 && p + 16 <= lim && buf_byte(b, p + 1) == 101 && buf_byte(b, p + 2) == 113 &&
   buf_byte(b, p + 3) == 117 && buf_byte(b, p + 4) == 105 && buf_byte(b, p + 5) == 114 &&
   buf_byte(b, p + 6) == 101 && buf_byte(b, p + 7) == 46 && buf_byte(b, p + 8) == 114 &&
   buf_byte(b, p + 9) == 101 && buf_byte(b, p + 10) == 115 && buf_byte(b, p + 11) == 111 &&
   buf_byte(b, p + 12) == 108 && buf_byte(b, p + 13) == 118 && buf_byte(b, p + 14) == 101 &&
   buf_byte(b, p + 15) == 40) ? 16 :
  (c0 == 114 && p + 8 <= lim && buf_byte(b, p + 1) == 101 && buf_byte(b, p + 2) == 113 &&
   buf_byte(b, p + 3) == 117 && buf_byte(b, p + 4) == 105 && buf_byte(b, p + 5) == 114 &&
   buf_byte(b, p + 6) == 101 && buf_byte(b, p + 7) == 40) ? 8 :
  (c0 == 95 && p + 19 <= lim && buf_byte(b, p + 1) == 116 && buf_byte(b, p + 2) == 115 &&
   buf_byte(b, p + 3) == 82 && buf_byte(b, p + 4) == 101 && buf_byte(b, p + 5) == 113 &&
   buf_byte(b, p + 6) == 117 && buf_byte(b, p + 7) == 105 && buf_byte(b, p + 8) == 114 &&
   buf_byte(b, p + 9) == 101 && buf_byte(b, p + 10) == 46 && buf_byte(b, p + 11) == 114 &&
   buf_byte(b, p + 12) == 101 && buf_byte(b, p + 13) == 115 && buf_byte(b, p + 14) == 111 &&
   buf_byte(b, p + 15) == 108 && buf_byte(b, p + 16) == 118 && buf_byte(b, p + 17) == 101 &&
   buf_byte(b, p + 18) == 40) ? 19 :
  (c0 == 95 && p + 11 <= lim && buf_byte(b, p + 1) == 116 && buf_byte(b, p + 2) == 115 &&
   buf_byte(b, p + 3) == 82 && buf_byte(b, p + 4) == 101 && buf_byte(b, p + 5) == 113 &&
   buf_byte(b, p + 6) == 117 && buf_byte(b, p + 7) == 105 && buf_byte(b, p + 8) == 114 &&
   buf_byte(b, p + 9) == 101 && buf_byte(b, p + 10) == 40) ? 11 : 0;

effect(mmap, fs_ro, fs_rw)
fn skip_sp_step(acc:int, i:int, b:int) -> int =
  let p = acc & 16777215 in
  let lim = (acc >> 32) & 16777215 in
  p >= lim ? acc :
  (is_sp(buf_byte(b, 1048576 + p)) == 1 ? ((p + 1) | (lim << 32)) : acc);

effect(mmap)
fn find_q_step(acc:int, i:int, b:int) -> int =
  let p = acc & 16777215 in
  let lim = (acc >> 24) & 16777215 in
  let q = (acc >> 48) & 255 in
  p >= lim ? acc :
  (buf_byte(b, 1048576 + p) == q ? acc : ((p + 1) | (lim << 24) | (q << 48)));

effect(mmap, fs_ro, fs_rw)
fn check_dyn_at(b:int, pos:int, fl:int, pl:int) -> int =
  let p0 = pos + pl in
  let r0 = iterate(skip_sp_step, 16, p0 | (fl << 32), b) in
  let pq = r0 & 16777215 in
  pq >= fl ? 0 :
  let q = buf_byte(b, 1048576 + pq) in
  (q != 34 && q != 39) ? 0 :
  let s0 = pq + 1 in
  let r1 = iterate(find_q_step, 128, s0 | (fl << 24) | (q << 48), b) in
  let qe = r1 & 16777215 in
  (qe >= fl || buf_byte(b, 1048576 + qe) != q) ? 0 :
  let slen = qe - s0 in
  let r2 = iterate(skip_sp_step, 16, (qe + 1) | (fl << 32), b) in
  let pc = r2 & 16777215 in
  (pc >= fl || buf_byte(b, 1048576 + pc) != 41) ? 0 :
  (is_external_spec(b, s0, slen) == 1 && is_ignored_dyn(b, s0, slen) == 0) ?
    (let _w0 = wr_u64_le(b, 8480, rd_u64_le(b, 8480) + 1) in
     let _w1 = is_allowed_opt_dyn(b, s0, slen) == 0 ? wr_u64_le(b, 8488, rd_u64_le(b, 8488) + 1) : 0 in
     (_w0 + _w1) & 0) : 0;

effect(mmap, fs_ro, fs_rw)
fn check_static_at(b:int, ls:int, fl:int) -> int =
  let r0 = iterate(skip_sp_step, 64, ls | (fl << 32), b) in
  let i = r0 & 16777215 in
  let p = 1048576 + i in
  let lim = 1048576 + fl in
  let is_imp = (i + 6 <= fl && buf_byte(b, p) == 105 && buf_byte(b, p + 1) == 109 &&
                buf_byte(b, p + 2) == 112 && buf_byte(b, p + 3) == 111 &&
                buf_byte(b, p + 4) == 114 && buf_byte(b, p + 5) == 116 &&
                (i + 6 == fl || is_wb(buf_byte(b, p + 6)) == 1)) ? 1 : 0 in
  let is_exp = (i + 6 <= fl && buf_byte(b, p) == 101 && buf_byte(b, p + 1) == 120 &&
                buf_byte(b, p + 2) == 112 && buf_byte(b, p + 3) == 111 &&
                buf_byte(b, p + 4) == 114 && buf_byte(b, p + 5) == 116 &&
                (i + 6 == fl || is_wb(buf_byte(b, p + 6)) == 1)) ? 1 : 0 in
  (is_imp == 0 && is_exp == 0) ? 0 :
  let r1 = iterate(skip_sp_step, 32, (i + 6) | (fl << 32), b) in
  let j = r1 & 16777215 in
  j >= fl ? 0 :
  let cj = buf_byte(b, 1048576 + j) in
  (is_imp == 1 && (cj == 34 || cj == 39)) ?
    (let s0 = j + 1 in
     let r2 = iterate(find_q_step, 128, s0 | (fl << 24) | (cj << 48), b) in
     let qe = r2 & 16777215 in
     (qe < fl && buf_byte(b, 1048576 + qe) == cj && is_external_spec(b, s0, qe - s0) == 1) ?
       wr_u64_le(b, 8472, rd_u64_le(b, 8472) + 1) : 0) :
  (let r3 = iterate(static_from_step, 256, j | (fl << 24), b) in
   let k = r3 & 16777215 in
   let found = (r3 >> 48) & 1 in
   found == 0 ? 0 :
   let rp = iterate(skip_sp_step, 32, (k + 4) | (fl << 32), b) in
   let pq = rp & 16777215 in
   pq >= fl ? 0 :
   let q = buf_byte(b, 1048576 + pq) in
   (q != 34 && q != 39) ? 0 :
   let s0 = pq + 1 in
   let r4 = iterate(find_q_step, 128, s0 | (fl << 24) | (q << 48), b) in
   let qe = r4 & 16777215 in
   (qe < fl && buf_byte(b, 1048576 + qe) == q && is_external_spec(b, s0, qe - s0) == 1) ?
     wr_u64_le(b, 8472, rd_u64_le(b, 8472) + 1) : 0);

effect(mmap, fs_ro, fs_rw)
fn static_from_step(acc:int, i:int, b:int) -> int =
  let p = acc & 16777215 in
  let lim = (acc >> 24) & 16777215 in
  let done = (acc >> 49) & 1 in
  (done == 1 || p + 4 >= lim) ? acc :
  let ch = buf_byte(b, 1048576 + p) in
  (ch == 10 || ch == 34 || ch == 39) ? (p | (lim << 24) | (1 << 49)) :
  (ch == 102 && buf_byte(b, 1048576 + p + 1) == 114 && buf_byte(b, 1048576 + p + 2) == 111 &&
   buf_byte(b, 1048576 + p + 3) == 109 && is_wb(buf_byte(b, 1048576 + p - 1)) == 1 &&
   is_wb(buf_byte(b, 1048576 + p + 4)) == 1) ?
    (p | (lim << 24) | (1 << 48) | (1 << 49)) :
    ((p + 1) | (lim << 24));

effect(mmap, fs_ro, fs_rw)
fn scan_byte_step(acc:int, i:int, b:int) -> int =
  let fl = (acc >> 8) & 16777215 in
  let base = (acc >> 32) & 16777215 in
  let at_bol = acc & 1 in
  let pos = base + i in
  pos >= fl ? acc :
  let p = 1048576 + pos in
  let ch = buf_byte(b, p) in
  let _st = (at_bol == 1 && (ch == 105 || ch == 101 || is_sp(ch) == 1)) ?
    check_static_at(b, pos, fl) : 0 in
  let _dy = (ch == 105 || ch == 114 || ch == 95) ?
    (let pl = match_dyn_pfx_len(b, p, 1048576 + fl) in
     pl > 0 ? check_dyn_at(b, pos, fl, pl) : 0) : 0 in
  let nbol = ch == 10 ? 1 : 0 in
  (nbol + ((_st + _dy) & 0)) | (fl << 8) | (base << 32);

effect(mmap)
fn scan_buf_chunks_step(acc:int, i:int, b:int) -> int =
  let pos = rd_u64_le(b, 8504) in
  let fl = rd_u64_le(b, 8496) in
  pos >= fl ? acc :
  let rem = fl - pos in
  let n = rem < 65536 ? rem : 65536 in
  let init_acc = (acc & 1) | (fl << 8) | (pos << 32) in
  let res = iterate(scan_byte_step, n, init_acc, b) in
  let _wp = wr_u64_le(b, 8504, pos + n) in
  (res & 1) + (_wp & 0);

effect(openat, read, close, mmap)
fn w21_0ab9d6_read_all_step(acc:int, i:int, b:int) -> int =
  let pos = rd_u64_le(b, 8504) in
  let sz = rd_u64_le(b, 8496) in
  pos >= sz ? 1 :
  let fd = rd_u64_le(b, 8536) in
  let got = sys_read(fd, b + 1048576 + pos, sz - pos) in
  got <= 0 ? (0 - 1) : wr_u64_le(b, 8504, pos + got);

effect(openat, read, close, mmap)
fn scan_file(b:int, path:int) -> int =
  let fd = sys_openat(0 - 100, path, 655360, 0) in
  fd < 0 ? 0 :
  let fst = sys_fstat(fd, b + 4096) in
  let mode = fst == 0 ? rd_u32_le(b, 4096 + 24) : 0 in
  let sz = fst == 0 ? rd_u64_le(b, 4096 + 48) : 0 in
  let ok = (fst == 0 && (mode / 4096) % 16 == 8 && sz <= 4194304) ? 1 : 0 in
  ok == 0 ? (let _c = sys_close(fd) in _c & 0) :
  let _wf = wr_u64_le(b, 8536, fd) in
  let _ws = wr_u64_le(b, 8496, sz) in
  let _wp = wr_u64_le(b, 8504, 0) in
  let _rd = iterate(w21_0ab9d6_read_all_step, 1024, 0, b + ((_wf + _ws + _wp) & 0)) in
  let pos = rd_u64_le(b, 8504) in
  let _cl = sys_close(fd + ((_rd + pos) & 0)) in
  let _nf = wr_u64_le(b, 8456, rd_u64_le(b, 8456) + 1) in
  let _wfl = wr_u64_le(b, 8496, pos) in
  let _wls = wr_u64_le(b, 8504, 0) in
  let nchunks = pos == 0 ? 0 : ((pos + 65535) / 65536) in
  let _sc = iterate(scan_buf_chunks_step, nchunks, 1, b + ((_cl + _nf + _wfl + _wls) & 0)) in
  _sc & 0;

effect(mmap, fs_ro, fs_rw)
fn skip_spnl_step(acc:int, i:int, b:int) -> int =
  let p = acc & 16777215 in
  let lim = (acc >> 32) & 16777215 in
  p >= lim ? acc :
  (is_spnl(buf_byte(b, 1048576 + p)) == 1 ? ((p + 1) | (lim << 32)) : acc);

effect(mmap)
fn check_pkg_obj_nonempty(b:int, j:int, fl:int) -> int =
  let r0 = iterate(skip_spnl_step, 64, j | (fl << 32), b) in
  let p0 = r0 & 16777215 in
  (p0 >= fl || buf_byte(b, 1048576 + p0) != 58) ? 0 :
  let r1 = iterate(skip_spnl_step, 64, (p0 + 1) | (fl << 32), b) in
  let p1 = r1 & 16777215 in
  (p1 >= fl || buf_byte(b, 1048576 + p1) != 123) ? 0 :
  let r2 = iterate(skip_spnl_step, 64, (p1 + 1) | (fl << 32), b) in
  let p2 = r2 & 16777215 in
  (p2 < fl && buf_byte(b, 1048576 + p2) != 125) ? 1 : 0;

effect(mmap)
fn match_pkg_key(b:int, p:int, fl:int) -> int =
  buf_byte(b, 1048576 + p) != 34 ? 0 :
  let b0 = 1048576 + p in
  (p + 14 < fl && buf_byte(b, b0 + 1) == 100 && buf_byte(b, b0 + 2) == 101 && buf_byte(b, b0 + 3) == 112 &&
   buf_byte(b, b0 + 4) == 101 && buf_byte(b, b0 + 5) == 110 && buf_byte(b, b0 + 6) == 100 &&
   buf_byte(b, b0 + 7) == 101 && buf_byte(b, b0 + 8) == 110 && buf_byte(b, b0 + 9) == 99 &&
   buf_byte(b, b0 + 10) == 105 && buf_byte(b, b0 + 11) == 101 && buf_byte(b, b0 + 12) == 115 &&
   buf_byte(b, b0 + 13) == 34) ? 14 :
  (p + 17 < fl && buf_byte(b, b0 + 1) == 100 && buf_byte(b, b0 + 2) == 101 && buf_byte(b, b0 + 3) == 118 &&
   buf_byte(b, b0 + 4) == 68 && buf_byte(b, b0 + 5) == 101 && buf_byte(b, b0 + 6) == 112 &&
   buf_byte(b, b0 + 7) == 101 && buf_byte(b, b0 + 8) == 110 && buf_byte(b, b0 + 9) == 100 &&
   buf_byte(b, b0 + 10) == 101 && buf_byte(b, b0 + 11) == 110 && buf_byte(b, b0 + 12) == 99 &&
   buf_byte(b, b0 + 13) == 105 && buf_byte(b, b0 + 14) == 101 && buf_byte(b, b0 + 15) == 115 &&
   buf_byte(b, b0 + 16) == 34) ? 17 :
  (p + 22 < fl && buf_byte(b, b0 + 1) == 111 && buf_byte(b, b0 + 2) == 112 && buf_byte(b, b0 + 3) == 116 &&
   buf_byte(b, b0 + 4) == 105 && buf_byte(b, b0 + 5) == 111 && buf_byte(b, b0 + 6) == 110 &&
   buf_byte(b, b0 + 7) == 97 && buf_byte(b, b0 + 8) == 108 && buf_byte(b, b0 + 9) == 68 &&
   buf_byte(b, b0 + 10) == 101 && buf_byte(b, b0 + 11) == 112 && buf_byte(b, b0 + 12) == 101 &&
   buf_byte(b, b0 + 13) == 110 && buf_byte(b, b0 + 14) == 100 && buf_byte(b, b0 + 15) == 101 &&
   buf_byte(b, b0 + 16) == 110 && buf_byte(b, b0 + 17) == 99 && buf_byte(b, b0 + 18) == 105 &&
   buf_byte(b, b0 + 19) == 101 && buf_byte(b, b0 + 20) == 115 && buf_byte(b, b0 + 21) == 34) ? 22 : 0;

effect(mmap)
fn pkg_scan_step(acc:int, i:int, b:int) -> int =
  let fl = acc & 16777215 in
  let kl = match_pkg_key(b, i, fl) in
  kl == 0 ? acc :
  let ne = check_pkg_obj_nonempty(b, i + kl, fl) in
  ne == 0 ? acc :
  let _w = wr_u64_le(b, 8464, rd_u64_le(b, 8464) + 1) in
  acc + (_w & 0);

effect(openat, read, close, mmap)
fn audit_package_json(b:int, root:int) -> int =
  let _0 = buf_set_byte(b + 9232, 0, 112) in let _1 = buf_set_byte(b + 9232, 1, 97) in
  let _2 = buf_set_byte(b + 9232, 2, 99) in let _3 = buf_set_byte(b + 9232, 3, 107) in
  let _4 = buf_set_byte(b + 9232, 4, 97) in let _5 = buf_set_byte(b + 9232, 5, 103) in
  let _6 = buf_set_byte(b + 9232, 6, 101) in let _7 = buf_set_byte(b + 9232, 7, 46) in
  let _8 = buf_set_byte(b + 9232, 8, 106) in let _9 = buf_set_byte(b + 9232, 9, 115) in
  let _a = buf_set_byte(b + 9232, 10, 111) in let _b = buf_set_byte(b + 9232, 11, 110) in
  let _c = buf_set_byte(b + 9232, 12, 0) in
  let _jn = w21_0ab9d6_join_into(b + 8720, root, b + 9232 + ((_0+_1+_2+_3+_4+_5+_6+_7+_8+_9+_a+_b+_c) & 0)) in
  _jn < 0 ? 0 :
  let fd = sys_openat(0 - 100, b + 8720 + (_jn & 0), 655360, 0) in
  fd < 0 ? 0 :
  let fst = sys_fstat(fd, b + 4096) in
  let mode = fst == 0 ? rd_u32_le(b, 4096 + 24) : 0 in
  let sz = fst == 0 ? rd_u64_le(b, 4096 + 48) : 0 in
  let ok = (fst == 0 && (mode / 4096) % 16 == 8 && sz <= 65536) ? 1 : 0 in
  ok == 0 ? (let _cl = sys_close(fd) in _cl & 0) :
  let _wf = wr_u64_le(b, 8536, fd) in
  let _ws = wr_u64_le(b, 8496, sz) in
  let _wp = wr_u64_le(b, 8504, 0) in
  let _rd = iterate(w21_0ab9d6_read_all_step, 16, 0, b + ((_wf + _ws + _wp) & 0)) in
  let pos = rd_u64_le(b, 8504) in
  let _cl = sys_close(fd + ((_rd + pos) & 0)) in
  let _ps = iterate(pkg_scan_step, pos, pos, b + (_cl & 0)) in
  _ps & 0;

effect(openat, getdents64, read, close, mmap)
fn w21_0ab9d6_dent_step(acc:int, i:int, b:int) -> int =
  let nread = rd_u64_le(b, 8512) in
  let off = rd_u64_le(b, 8520) in
  off >= nread ? 1 :
  let ent = b + 16384 + off in
  let reclen = rd_u16_le(ent, 16) in
  reclen == 0 ? 1 :
  let dtype = buf_byte(ent, 18) in
  let name = ent + 19 in
  let _no = wr_u64_le(b, 8520, off + reclen) in
  is_skip_entry(name) == 1 ? (_no & 0) :
  let _jn = w21_0ab9d6_join_into(b + 9232, b + 8720, name) in
  _jn < 0 ? ((_no + _jn) & 0) :
  dtype == 4 ? w21_0ab9d6_push_stack(b, b + 9232 + ((_no + _jn) & 0)) :
  dtype == 8 ? (is_js_file(name) == 1 ? scan_file(b, b + 9232 + ((_no + _jn) & 0)) : 0) :
  (_no & 0);

effect(openat, getdents64, read, close, mmap)
fn read_dir_loop_step(acc:int, i:int, b:int) -> int =
  let fd = rd_u64_le(b, 8528) in
  let nread = sys_getdents64(fd, b + 16384, 16384) in
  nread <= 0 ? 1 :
  let _wn = wr_u64_le(b, 8512, nread) in
  let _wo = wr_u64_le(b, 8520, 0) in
  let _ds = iterate(w21_0ab9d6_dent_step, 1024, 0, b + ((_wn + _wo) & 0)) in
  _ds & 0;

effect(openat, getdents64, read, close, mmap)
fn w21_0ab9d6_dfs_step(acc:int, i:int, b:int) -> int =
  let sp = rd_u64_le(b, 8448) in
  sp == 0 ? 1 :
  let nsp = sp - 1 in
  let _ws = wr_u64_le(b, 8448, nsp) in
  let src = b + 524288 + nsp * 512 in
  let lp = bslice_cstr_len(src, 65536) in
  let _cp = bslice_copy_n(b + 8720, 0, src, 0, lp) in
  let _z = buf_set_byte(b + 8720, lp, 0) in
  let fd = sys_openat(0 - 100, b + 8720 + ((_ws + _cp + _z) & 0), 720896, 0) in
  fd < 0 ? 0 :
  let _wf = wr_u64_le(b, 8528, fd) in
  let _lp = iterate(read_dir_loop_step, 256, 0, b + (_wf & 0)) in
  let _cl = sys_close(fd + (_lp & 0)) in
  _cl & 0;

effect(mmap)
fn w21_0ab9d6_ph_count_step(acc:int, i:int, b:int) -> int =
  let phoff = rd_u64_le(b, 4352 + 32) in
  let phent = rd_u16_le(b, 4352 + 54) in
  let pt = rd_u32_le(b, 4352 + phoff + i * phent) in
  let pl = (acc & 65535) + (pt == 1 ? 1 : 0) in
  let pi = ((acc >> 16) & 65535) + (pt == 3 ? 1 : 0) in
  let pd = ((acc >> 32) & 65535) + (pt == 2 ? 1 : 0) in
  pl + (pi << 16) + (pd << 32);

effect(openat, read, write, close, mmap, exit_group)
fn w21_0ab9d6_do_check_elf(b:int, path:int) -> int =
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
  let ph = iterate(w21_0ab9d6_ph_count_step, phnum, 0, b) in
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
fn w21_0ab9d6_do_sha256(b:int, path:int) -> int =
  let rc = w21_0ab9d6_hash_file_path(b, path) in
  rc != 0 ? sys_exit(1) :
  let _0 = sys_write(1, b + 240, 64) in
  let _1 = sys_write(1, "  ", 2) in
  let _2 = sys_write(1, path, bslice_cstr_len(path, 65536)) in
  let _3 = sys_write(1, "\n", 1) in
  sys_exit((_0 + _1 + _2 + _3) >= 0 ? 0 : 1);

effect(write, mmap, exit_group)
fn w21_0ab9d6_emit_summary(b:int) -> int =
  let fs = rd_u64_le(b, 8456) in
  let pd = rd_u64_le(b, 8464) in
  let se = rd_u64_le(b, 8472) in
  let do_ = rd_u64_le(b, 8480) in
  let du = rd_u64_le(b, 8488) in
  let ok = (pd == 0 && se == 0 && du == 0) ? 1 : 0 in
  let _0 = sys_write(1, "{\"schema\":\"gs-code/zero-dependency-audit-v1\",\"filesScanned\":", 60) in
  let _1 = sys_write_i64(1, fs) in
  let _2 = sys_write(1, ",\"packageJsonNonEmptyDepSections\":", 34) in
  let _3 = sys_write_i64(1, pd) in
  let _4 = sys_write(1, ",\"staticExternalImports\":", 25) in
  let _5 = sys_write_i64(1, se) in
  let _6 = sys_write(1, ",\"optionalDynamicReferences\":", 29) in
  let _7 = sys_write_i64(1, do_) in
  let _8 = sys_write(1, ",\"unexpectedDynamicReferences\":", 31) in
  let _9 = sys_write_i64(1, du) in
  let _a = sys_write(1, ",\"ok\":\"", 7) in
  let _b = ok == 1 ? sys_write(1, "true", 4) : sys_write(1, "false", 5) in
  let _c = sys_write(1, "\"}\n", 3) in
  let _all = _0+_1+_2+_3+_4+_5+_6+_7+_8+_9+_a+_b+_c in
  sys_exit((_all >= 0 && ok == 1) ? 0 : (_all >= 0 ? 1 : 1));

effect(openat, getdents64, read, write, close, mmap, exit_group)
fn push_5_dirs(b:int) -> int =
  let _s0 = buf_set_byte(b + 9232, 0, 115) in let _s1 = buf_set_byte(b + 9232, 1, 114) in
  let _s2 = buf_set_byte(b + 9232, 2, 99) in let _s3 = buf_set_byte(b + 9232, 3, 0) in
  let _j0 = w21_0ab9d6_join_into(b + 8720, b + 9744, b + 9232 + ((_s0+_s1+_s2+_s3) & 0)) in
  let _p0 = _j0 >= 0 ? w21_0ab9d6_push_stack(b, b + 8720 + (_j0 & 0)) : 0 in
  let _c0 = buf_set_byte(b + 9232, 0, 115) in let _c1 = buf_set_byte(b + 9232, 1, 99) in
  let _c2 = buf_set_byte(b + 9232, 2, 114) in let _c3 = buf_set_byte(b + 9232, 3, 105) in
  let _c4 = buf_set_byte(b + 9232, 4, 112) in let _c5 = buf_set_byte(b + 9232, 5, 116) in
  let _c6 = buf_set_byte(b + 9232, 6, 115) in let _c7 = buf_set_byte(b + 9232, 7, 0) in
  let _j1 = w21_0ab9d6_join_into(b + 8720, b + 9744 + (_p0 & 0), b + 9232 + ((_c0+_c1+_c2+_c3+_c4+_c5+_c6+_c7) & 0)) in
  let _p1 = _j1 >= 0 ? w21_0ab9d6_push_stack(b, b + 8720 + (_j1 & 0)) : 0 in
  let _t0 = buf_set_byte(b + 9232, 0, 116) in let _t1 = buf_set_byte(b + 9232, 1, 101) in
  let _t2 = buf_set_byte(b + 9232, 2, 115) in let _t3 = buf_set_byte(b + 9232, 3, 116) in
  let _t4 = buf_set_byte(b + 9232, 4, 0) in
  let _j2 = w21_0ab9d6_join_into(b + 8720, b + 9744 + (_p1 & 0), b + 9232 + ((_t0+_t1+_t2+_t3+_t4) & 0)) in
  let _p2 = _j2 >= 0 ? w21_0ab9d6_push_stack(b, b + 8720 + (_j2 & 0)) : 0 in
  let _e0 = buf_set_byte(b + 9232, 0, 101) in let _e1 = buf_set_byte(b + 9232, 1, 120) in
  let _e2 = buf_set_byte(b + 9232, 2, 97) in let _e3 = buf_set_byte(b + 9232, 3, 109) in
  let _e4 = buf_set_byte(b + 9232, 4, 112) in let _e5 = buf_set_byte(b + 9232, 5, 108) in
  let _e6 = buf_set_byte(b + 9232, 6, 101) in let _e7 = buf_set_byte(b + 9232, 7, 115) in
  let _e8 = buf_set_byte(b + 9232, 8, 0) in
  let _j3 = w21_0ab9d6_join_into(b + 8720, b + 9744 + (_p2 & 0), b + 9232 + ((_e0+_e1+_e2+_e3+_e4+_e5+_e6+_e7+_e8) & 0)) in
  let _p3 = _j3 >= 0 ? w21_0ab9d6_push_stack(b, b + 8720 + (_j3 & 0)) : 0 in
  let _i0 = buf_set_byte(b + 9232, 0, 105) in let _i1 = buf_set_byte(b + 9232, 1, 110) in
  let _i2 = buf_set_byte(b + 9232, 2, 116) in let _i3 = buf_set_byte(b + 9232, 3, 101) in
  let _i4 = buf_set_byte(b + 9232, 4, 103) in let _i5 = buf_set_byte(b + 9232, 5, 114) in
  let _i6 = buf_set_byte(b + 9232, 6, 97) in let _i7 = buf_set_byte(b + 9232, 7, 116) in
  let _i8 = buf_set_byte(b + 9232, 8, 105) in let _i9 = buf_set_byte(b + 9232, 9, 111) in
  let _ia = buf_set_byte(b + 9232, 10, 110) in let _ib = buf_set_byte(b + 9232, 11, 0) in
  let _j4 = w21_0ab9d6_join_into(b + 8720, b + 9744 + (_p3 & 0), b + 9232 + ((_i0+_i1+_i2+_i3+_i4+_i5+_i6+_i7+_i8+_i9+_ia+_ib) & 0)) in
  let _p4 = _j4 >= 0 ? w21_0ab9d6_push_stack(b, b + 8720 + (_j4 & 0)) : 0 in
  _p4 & 0;

effect(openat, getdents64, read, write, close, mmap, exit_group)
fn w21_0ab9d6_run_root(b:int, root:int) -> int =
  let lr = bslice_cstr_len(root, 65536) in
  let _cp = bslice_copy_n(b + 9744, 0, root, 0, lr) in
  let _zr = buf_set_byte(b + 9744, lr, 0) in
  let _pk = audit_package_json(b, b + 9744 + ((_cp + _zr) & 0)) in
  let _p5 = push_5_dirs(b + (_pk & 0)) in
  let _d = iterate(w21_0ab9d6_dfs_step, 4096, 0, b + (_p5 & 0)) in
  w21_0ab9d6_emit_summary(b + (_d & 0));

fn w21_0ab9d6_eq_root_flag(a:int) -> int =
  (buf_byte(a, 0) == 45 && buf_byte(a, 1) == 45 && buf_byte(a, 2) == 114 &&
   buf_byte(a, 3) == 111 && buf_byte(a, 4) == 111 && buf_byte(a, 5) == 116 &&
   buf_byte(a, 6) == 0) ? 1 : 0;

fn w21_0ab9d6_eq_sha_flag(a:int) -> int =
  (buf_byte(a, 0) == 45 && buf_byte(a, 1) == 45 && buf_byte(a, 2) == 115 &&
   buf_byte(a, 3) == 104 && buf_byte(a, 4) == 97 && buf_byte(a, 5) == 50 &&
   buf_byte(a, 6) == 53 && buf_byte(a, 7) == 54 && buf_byte(a, 8) == 0) ? 1 : 0;

fn w21_0ab9d6_eq_elf_flag(a:int) -> int =
  (buf_byte(a, 0) == 45 && buf_byte(a, 1) == 45 && buf_byte(a, 2) == 99 &&
   buf_byte(a, 3) == 104 && buf_byte(a, 4) == 101 && buf_byte(a, 5) == 99 &&
   buf_byte(a, 6) == 107 && buf_byte(a, 7) == 45 && buf_byte(a, 8) == 101 &&
   buf_byte(a, 9) == 108 && buf_byte(a, 10) == 102 && buf_byte(a, 11) == 54 &&
   buf_byte(a, 12) == 52 && buf_byte(a, 13) == 0) ? 1 : 0;

effect(openat, getdents64, read, write, close, mmap, exit_group)
fn main(x:int) -> int =
  let b = sys_mmap_rw(5242880) in
  b <= 0 ? sys_exit(1) :
  let _z0 = wr_u64_le(b, 8448, 0) in
  let _z1 = wr_u64_le(b, 8456, 0) in
  let _z2 = wr_u64_le(b, 8464, 0) in
  let _z3 = wr_u64_le(b, 8472, 0) in
  let _z4 = wr_u64_le(b, 8480, 0) in
  let _z5 = wr_u64_le(b, 8488, 0) in
  let _zz = (_z0 + _z1 + _z2 + _z3 + _z4 + _z5) & 0 in
  let argc = cli_argc() in
  argc == 1 ?
    (let _d0 = buf_set_byte(b + 9232, 0, 46) in let _d1 = buf_set_byte(b + 9232, 1, 0) in
     w21_0ab9d6_run_root(b + _zz, b + 9232 + ((_d0 + _d1) & 0))) :
  argc == 3 ?
    (let a1 = cli_argv_ptr(1) in
     let a2 = cli_argv_ptr(2) in
     w21_0ab9d6_eq_sha_flag(a1) == 1 ? w21_0ab9d6_do_sha256(b, a2) :
     w21_0ab9d6_eq_elf_flag(a1) == 1 ? w21_0ab9d6_do_check_elf(b, a2) :
     w21_0ab9d6_eq_root_flag(a1) == 1 ? w21_0ab9d6_run_root(b + _zz, a2) :
     sys_exit(2)) :
  sys_exit(2);
