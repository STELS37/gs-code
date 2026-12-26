import "std/slice.gs"
import "std/arena.gs"
import "std/hash_io.gs"

// Pure-GS ABI v2 zero-libc Repository SHA256SUMS Verifier (replaces gs_verify_all_sha256sums.c).
// Buffer layout inside sys_mmap_rw(3145728):
//   b +       0 ..   4095 : SHA-256 ctx (304=rem, 240..303=hex64, 320..575=K[0..63])
//   b +    4096 ..   4351 : stat buf (256 B)
//   b +    4352 ..   8447 : ELF header buf (4096 B)
//   b +    8448 ..   8639 : counters u64:
//                           8448=stack_sp, 8456=manifests, 8464=entries, 8472=failed,
//                           8480=dent_nread, 8488=dent_off, 8496=dir_fd,
//                           8504=sum_len, 8512=sum_pos, 8520=hash_fd, 8528=hash_rem,
//                           8536=elf_sz, 8544=elf_ph, 8552=arg_dir_cnt
//   b +    8704 ..   9215 : cur_dir path (512 B)
//   b +    9216 ..   9727 : child_path (512 B)
//   b +    9728 ..  10239 : manifest_path (512 B)
//   b +   10240 ..  10751 : target_path (512 B)
//   b +   10752 ..  11263 : rel_path (512 B)
//   b +   11264 ..  11327 : exp_hex (64 B)
//   b +   16384 ..  32767 : getdents64 buf (16384 B)
//   b +   32768 ..  98303 : streaming read chunk buf (65536 B)
//   b +  524288 ..1048575 : DFS dir stack (1024 * 512 B)
//   b + 1048576 ..2097151 : SHA256SUMS manifest buf (1048576 B)

// SHA-256 primitives reused from selfhost-pure-gs/src-clusters/shared_sha256_pure.gs + std/hash_io.gs
fn to_lower_hex(c:int) -> int = (c >= 65 && c <= 70) ? (c + 32) : c;
fn is_hex_char(c:int) -> int =
  ((c >= 48 && c <= 57) || (c >= 97 && c <= 102) || (c >= 65 && c <= 70)) ? 1 : 0;

effect(mmap)
fn w23_gs_verify_all_sha256sums_d7e827_wr_u32_le(b:int, o:int, v:int) -> int =
  let _0 = buf_set_byte(b, o, v & 255) in
  let _1 = buf_set_byte(b, o + 1, (v >> 8) & 255) in
  let _2 = buf_set_byte(b, o + 2, (v >> 16) & 255) in
  let _3 = buf_set_byte(b, o + 3, (v >> 24) & 255) in
  (_0 + _1 + _2 + _3) >= 0 ? 0 : 1;

effect(mmap)
fn inc_u64(b:int, off:int) -> int =
  wr_u64_le(b, off, rd_u64_le(b, off) + 1);



effect(fs_ro, fs_rw, mmap) fn is_hex64_step(acc:int, i:int, p:int) -> int =
  acc == 0 ? 0 : is_hex_char(buf_byte(p, i));

fn w21_d7e827_is_hex64(p:int) -> int =
  iterate(is_hex64_step, 64, 1, p);

fn eq_hex64_ci_step(acc:int, i:int, p:int) -> int =
  acc == 0 ? 0 : (to_lower_hex(buf_byte(p, i)) == buf_byte(p - 11264 + 240, i) ? 1 : 0);

fn eq_hex64_ci(b:int) -> int =
  iterate(eq_hex64_ci_step, 64, 1, b + 11264);

fn w21_d7e827_is_skip_dir(p:int) -> int =
  let c0 = buf_byte(p, 0) in
  let c1 = buf_byte(p, 1) in
  let c2 = buf_byte(p, 2) in
  (c0 == 46 && c1 == 0) ? 1 :
  (c0 == 46 && c1 == 46 && c2 == 0) ? 1 :
  (c0 == 46 && c1 == 103 && c2 == 105 && buf_byte(p, 3) == 116 && buf_byte(p, 4) == 0) ? 1 :
  (c0 == 46 && c1 == 98 && c2 == 117 && buf_byte(p, 3) == 105 && buf_byte(p, 4) == 108 && buf_byte(p, 5) == 100 && buf_byte(p, 6) == 95 && buf_byte(p, 7) == 116 && buf_byte(p, 8) == 109 && buf_byte(p, 9) == 112 && buf_byte(p, 10) == 0) ? 1 :
  (c0 == 110 && c1 == 111 && c2 == 100 && buf_byte(p, 3) == 101 && buf_byte(p, 4) == 95 && buf_byte(p, 5) == 109 && buf_byte(p, 6) == 111 && buf_byte(p, 7) == 100 && buf_byte(p, 8) == 117 && buf_byte(p, 9) == 108 && buf_byte(p, 10) == 101 && buf_byte(p, 11) == 115 && buf_byte(p, 12) == 0) ? 1 :
  (c0 == 46 && c1 == 103 && c2 == 115 && buf_byte(p, 3) == 45 && buf_byte(p, 4) == 99 && buf_byte(p, 5) == 97 && buf_byte(p, 6) == 99 && buf_byte(p, 7) == 104 && buf_byte(p, 8) == 101 && buf_byte(p, 9) == 0) ? 1 : 0;

fn w23_gs_verify_all_sha256sums_d7e827_is_sha256sums(p:int) -> int =
  (buf_byte(p, 0) == 83 && buf_byte(p, 1) == 72 && buf_byte(p, 2) == 65 &&
   buf_byte(p, 3) == 50 && buf_byte(p, 4) == 53 && buf_byte(p, 5) == 54 &&
   buf_byte(p, 6) == 83 && buf_byte(p, 7) == 85 && buf_byte(p, 8) == 77 &&
   buf_byte(p, 9) == 83 && buf_byte(p, 10) == 0) ? 1 : 0;

effect(mmap)
fn w21_d7e827_join_into(dst:int, dir:int, name:int) -> int =
  let dl = bslice_cstr_len(dir, 65536) in
  let nl = bslice_cstr_len(name, 65536) in
  let dl1 = (dl > 1 && buf_byte(dir, dl - 1) == 47) ? (dl - 1) : dl in
  let need = (dl1 > 0 && buf_byte(dir, dl1 - 1) != 47) ? 1 : 0 in
  let total = dl1 + need + nl in
  total >= 511 ? (0 - 1) :
  let _c0 = bslice_copy_n(dst, 0, dir, 0, dl1) in
  let _sl = need == 1 ? buf_set_byte(dst, dl1, 47) : 0 in
  let _c1 = bslice_copy_n(dst + dl1 + need, 0, name, 0, nl) in
  let _z = buf_set_byte(dst, total, 0) in
  (_c0 + _sl + _c1 + _z) >= 0 ? total : (0 - 1);

effect(mmap)
fn w21_d7e827_push_stack(b:int, path:int) -> int =
  let sp = rd_u64_le(b, 8448) in
  sp >= 1024 ? (0 - 1) :
  let l = bslice_cstr_len(path, 65536) in
  l >= 511 ? (0 - 1) :
  let slot = b + 524288 + sp * 512 in
  let _c = bslice_copy_n(slot, 0, path, 0, l) in
  let _z = buf_set_byte(slot, l, 0) in
  let _s = wr_u64_le(b, 8448, sp + 1) in
  (_c + _z + _s) >= 0 ? 0 : (0 - 1);

effect(mmap)
fn w21_d7e827_pop_stack_to_cur(b:int) -> int =
  let sp = rd_u64_le(b, 8448) in
  sp <= 0 ? (0 - 1) :
  let nsp = sp - 1 in
  let slot = b + 524288 + nsp * 512 in
  let l = bslice_cstr_len(slot, 65536) in
  let _c = bslice_copy_n(b + 8704, 0, slot, 0, l) in
  let _z = buf_set_byte(b + 8704, l, 0) in
  let _s = wr_u64_le(b, 8448, nsp) in
  (_c + _z + _s) >= 0 ? 0 : (0 - 1);

effect(openat, read, close, mmap)
fn w21_d7e827_stream_hash_step(acc:int, i:int, b:int) -> int =
  let fd = rd_u64_le(b, 8520) in
  let rem = rd_u64_le(b, 8528) in
  (fd < 0 || rem <= 0) ? acc :
  let want = rem > 65536 ? 65536 : rem in
  let n = sys_read(fd, b + 32768, want) in
  n <= 0 ? wr_u64_le(b, 8528, 0 - 1) :
  let _u = sha256_feed_fast(b, b + 32768, n) in
  let _r = wr_u64_le(b, 8528, rem - n) in
  acc + ((_u + _r) & 0);

effect(openat, read, close, mmap)
fn w21_d7e827_hash_file_path(b:int, path:int) -> int =
  let fd = sys_openat(0 - 100, path, 655360, 0) in
  let fst = fd >= 0 ? sys_fstat(fd, b + 4096) : (0 - 1) in
  let mode = fst == 0 ? rd_u32_le(b, 4096 + 24) : 0 in
  let sz = fst == 0 ? rd_u64_le(b, 4096 + 48) : 0 in
  let is_reg = (fd >= 0 && fst == 0 && (mode / 4096) % 16 == 8 && sz <= 16777216) ? 1 : 0 in
  is_reg == 0 ? (let _c = fd >= 0 ? sys_close(fd) : 0 in (_c & 0) - 1) :
  let _in = s256_init(b) in
  let _fd = wr_u64_le(b, 8520, fd) in
  let _rm = wr_u64_le(b, 8528, sz) in
  let nsteps = (sz + 65535) / 65536 + 16 in
  let _st = sz > 0 ? iterate(w21_d7e827_stream_hash_step, nsteps, _in + _fd + _rm, b + ((_in + _fd + _rm) & 0)) : (_in + _fd + _rm) in
  let rem = rd_u64_le(b + (_st & 0), 8528) in
  let _cl = sys_close(fd + ((_st + rem) & 0)) in
  let _fn = rem == 0 ? s256_final_hex(b + (_cl & 0)) : 0 in
  (rem == 0 && _cl == 0 && (_st + _fn) >= 0) ? 0 : (0 - 1);

effect(write, mmap)
fn emit_fail_detail(b:int, detail:int) -> int =
  let _f = inc_u64(b, 8472) in
  let _0 = sys_write(1, "FAIL ", 5) in
  let _1 = sys_write(1, b + 9728, bslice_cstr_len(b + 9728, 65536)) in
  let _2 = sys_write(1, " ", 1) in
  let _3 = sys_write(1, detail, bslice_cstr_len(detail, 65536)) in
  let _4 = sys_write(1, "\n", 1) in
  (_f + _0 + _1 + _2 + _3 + _4) >= 0 ? 0 : 1;

effect(write, mmap)
fn emit_fail_str(b:int, code:int) -> int =
  let _f = inc_u64(b, 8472) in
  let _0 = sys_write(1, "FAIL ", 5) in
  let _1 = sys_write(1, b + 9728, bslice_cstr_len(b + 9728, 65536)) in
  let _2 = code == 1 ? sys_write(1, " unreadable\n", 12) :
           code == 2 ? sys_write(1, " bad_line\n", 10) :
           code == 3 ? sys_write(1, " empty_path\n", 12) :
           code == 4 ? sys_write(1, " path_too_long\n", 15) :
           sys_write(1, " join_overflow\n", 15) in
  (_f + _0 + _1 + _2) >= 0 ? 0 : 1;

effect(openat, read, close, mmap)
fn read_sum_step(acc:int, i:int, b:int) -> int =
  let fd = rd_u64_le(b, 8520) in
  let got = rd_u64_le(b, 8504) in
  (fd < 0 || got >= 1048575) ? acc :
  let n = sys_read(fd, b + 1048576 + got, 1048575 - got) in
  n <= 0 ? wr_u64_le(b, 8520, 0 - 1) + sys_close(fd) :
  wr_u64_le(b, 8504, got + n);

fn w21_d7e827_find_nl_step(acc:int, i:int, p:int) -> int =
  acc >= 0 ? acc : (buf_byte(p, i) == 10 ? i : (0 - 1));

effect(openat, read, write, close, mmap)
fn verify_one_line(b:int, start:int, len:int) -> int =
  let base = b + 1048576 + start in
  let llen = (len > 0 && buf_byte(base, len - 1) == 13) ? (len - 1) : len in
  (llen == 0 || buf_byte(base, 0) == 35) ? 0 :
  (llen < 66 || w21_d7e827_is_hex64(base) == 0 || buf_byte(base, 64) != 32) ? emit_fail_str(b, 2) :
  let p_off0 = 65 in
  let p_off = (p_off0 < llen && (buf_byte(base, p_off0) == 32 || buf_byte(base, p_off0) == 42)) ? (p_off0 + 1) : p_off0 in
  p_off >= llen ? emit_fail_str(b, 3) :
  let rlen0 = llen - p_off in
  rlen0 >= 511 ? emit_fail_str(b, 4) :
  let skip = (rlen0 >= 2 && buf_byte(base, p_off) == 46 && buf_byte(base, p_off + 1) == 47) ? 2 : 0 in
  let rlen = rlen0 - skip in
  let _ce = bslice_copy_n(b + 11264, 0, base, 0, 64) in
  let _cr = bslice_copy_n(b + 10752, 0, base + p_off + skip, 0, rlen) in
  let _zr = buf_set_byte(b + 10752 + (_cr & 0), rlen, 0) in
  let jl = w21_d7e827_join_into(b + 10240, b + 8704, b + 10752 + ((_ce + _cr + _zr) & 0)) in
  jl < 0 ? emit_fail_str(b, 5) :
  let _en = inc_u64(b, 8464) in
  let hrc = w21_d7e827_hash_file_path(b + ((jl + _en) & 0), b + 10240 + ((jl + _en) & 0)) in
  hrc != 0 ? emit_fail_detail(b, b + 10752) :
  let ok = eq_hex64_ci(b + (hrc & 0)) in
  let _fl = ok == 1 ? 0 : emit_fail_detail(b, b + 10752) in
  (_ce + _cr + _zr + _en + _fl) >= 0 ? 0 : 1;

effect(openat, read, write, close, mmap)
fn sum_line_step(acc:int, i:int, b:int) -> int =
  let slen = rd_u64_le(b, 8504) in
  let pos = rd_u64_le(b, 8512) in
  pos >= slen ? acc :
  let rem = slen - pos in
  let lim = rem > 512 ? 512 : rem in
  let nl = iterate(w21_d7e827_find_nl_step, lim, 0 - 1, b + 1048576 + pos) in
  let llen = nl >= 0 ? nl : lim in
  let npos = nl >= 0 ? (pos + nl + 1) : (pos + lim) in
  let _np = wr_u64_le(b, 8512, npos) in
  let _vl = verify_one_line(b, pos, llen) in
  acc + ((_np + _vl) & 0);

effect(openat, read, write, close, mmap)
fn verify_manifest(b:int, mpath:int) -> int =
  let ml = bslice_cstr_len(mpath, 65536) in
  let _cp = bslice_copy_n(b + 9728, 0, mpath, 0, ml) in
  let _zm = buf_set_byte(b + 9728 + (_cp & 0), ml, 0) in
  let _im = inc_u64(b + (_zm & 0), 8456) in
  let fd = sys_openat(0 - 100, b + 9728 + ((_cp + _zm + _im) & 0), 655360, 0) in
  fd < 0 ? emit_fail_str(b, 1) :
  let _s0 = wr_u64_le(b, 8504, 0) in
  let _s1 = wr_u64_le(b, 8520, fd) in
  let _rd = iterate(read_sum_step, 128, _cp + _zm + _im + _s0 + _s1, b + ((_cp + _zm + _im + _s0 + _s1) & 0)) in
  let rem_fd = rd_u64_le(b + (_rd & 0), 8520) in
  let _cl = rem_fd >= 0 ? sys_close(rem_fd) : 0 in
  let _p0 = wr_u64_le(b + (_cl & 0), 8512, 0) in
  let _lp = iterate(sum_line_step, 4096, _rd + _cl + _p0, b + ((_rd + _cl + _p0) & 0)) in
  _lp >= 0 ? 0 : 1;

effect(openat, read, write, close, mmap)
fn handle_dent_entry(b:int, name:int, dtype:int) -> int =
  w21_d7e827_is_skip_dir(name) == 1 ? 0 :
  let jl = w21_d7e827_join_into(b + 9216, b + 8704, name) in
  jl < 0 ? 0 :
  dtype == 4 ? w21_d7e827_push_stack(b, b + 9216) :
  ((dtype == 8 || dtype == 0) && w23_gs_verify_all_sha256sums_d7e827_is_sha256sums(name) == 1) ? verify_manifest(b, b + 9216) : 0;

effect(openat, read, write, close, mmap)
fn w21_d7e827_dent_step(acc:int, i:int, b:int) -> int =
  let nread = rd_u64_le(b, 8480) in
  let off = rd_u64_le(b, 8488) in
  off >= nread ? acc :
  let ent = b + 16384 + off in
  let reclen = rd_u16_le(ent, 16) in
  reclen == 0 ? wr_u64_le(b, 8488, nread) :
  let dtype = buf_byte(ent, 18) in
  let _no = wr_u64_le(b, 8488, off + reclen) in
  let _h = handle_dent_entry(b, ent + 19, dtype) in
  acc + ((_no + _h) & 0);

effect(openat, getdents64, read, write, close, mmap)
fn drain_chunk_step(acc:int, i:int, b:int) -> int =
  let dfd = rd_u64_le(b, 8496) in
  dfd < 0 ? acc :
  let nr = sys_getdents64(dfd, b + 16384, 16384) in
  nr <= 0 ? wr_u64_le(b, 8496, 0 - 1) + sys_close(dfd) :
  let _nr = wr_u64_le(b, 8480, nr) in
  let _of = wr_u64_le(b, 8488, 0) in
  let _d = iterate(w21_d7e827_dent_step, 1024, 0, b) in
  acc + ((_nr + _of + _d) & 0);

effect(openat, getdents64, read, write, close, mmap)
fn scan_one_popped(b:int) -> int =
  let _p = w21_d7e827_pop_stack_to_cur(b) in
  _p < 0 ? 0 :
  let dfd = sys_openat(0 - 100, b + 8704, 720896, 0) in
  dfd < 0 ? inc_u64(b, 8472) :
  let _fd = wr_u64_le(b, 8496, dfd) in
  let _dr = iterate(drain_chunk_step, 512, 0, b) in
  let rem = rd_u64_le(b, 8496) in
  let _cl = rem >= 0 ? sys_close(rem) : 0 in
  (_fd + _dr + _cl) >= 0 ? 0 : 1;

effect(openat, getdents64, read, write, close, mmap)
fn w21_d7e827_dfs_step(acc:int, i:int, b:int) -> int =
  rd_u64_le(b, 8448) == 0 ? acc : acc + scan_one_popped(b);

effect(mmap)
fn w21_d7e827_ph_count_step(acc:int, i:int, b:int) -> int =
  let phoff = rd_u64_le(b, 4352 + 32) in
  let phent = rd_u16_le(b, 4352 + 54) in
  let pt = rd_u32_le(b, 4352 + phoff + i * phent) in
  let pl = (acc & 65535) + (pt == 1 ? 1 : 0) in
  let pi = ((acc >> 16) & 65535) + (pt == 3 ? 1 : 0) in
  let pd = ((acc >> 32) & 65535) + (pt == 2 ? 1 : 0) in
  pl + (pi << 16) + (pd << 32);

effect(openat, read, write, close, mmap, exit_group)
fn w21_d7e827_do_check_elf(b:int, path:int) -> int =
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
  let ph = iterate(w21_d7e827_ph_count_step, phnum, 0, b) in
  let pl = ph & 65535 in
  let pi = (ph >> 16) & 65535 in
  let pd = (ph >> 32) & 65535 in
  (pl >= 1 && pi == 0 && pd == 0) ?
    (let _0 = sys_write(1, "{\"ok\":true,\"bytes\":", 19) in
     let _1 = sys_write_i64(1, sz) in
     let _2 = sys_write(1, ",\"pt_load\":", 11) in
     let _3 = sys_write_i64(1, pl) in
     let _4 = sys_write(1, ",\"pt_interp\":", 13) in
     let _5 = sys_write_i64(1, pi) in
     let _6 = sys_write(1, ",\"pt_dynamic\":", 14) in
     let _7 = sys_write_i64(1, pd) in
     let _8 = sys_write(1, "}\n", 2) in
     sys_exit((_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8) >= 0 ? 0 : 1)) :
    sys_exit(1);

effect(openat, read, write, close, mmap, exit_group)
fn w21_d7e827_do_sha256(b:int, path:int) -> int =
  let rc = w21_d7e827_hash_file_path(b, path) in
  rc != 0 ? sys_exit(1) :
  let _0 = sys_write(1, b + 240, 64) in
  let _1 = sys_write(1, "  ", 2) in
  let _2 = sys_write(1, path, bslice_cstr_len(path, 65536)) in
  let _3 = sys_write(1, "\n", 1) in
  sys_exit((_0 + _1 + _2 + _3) >= 0 ? 0 : 1);

effect(openat, getdents64, read, write, close, mmap, exit_group)
fn w21_d7e827_emit_summary(b:int) -> int =
  let m = rd_u64_le(b, 8456) in
  let e = rd_u64_le(b, 8464) in
  let f = rd_u64_le(b, 8472) in
  let ok = (m > 0 && e > 0 && f == 0) ? 1 : 0 in
  let _0 = sys_write(1, "{\"ok\":", 6) in
  let _1 = ok == 1 ? sys_write(1, "true", 4) : sys_write(1, "false", 5) in
  let _2 = sys_write(1, ",\"manifests\":", 13) in
  let _3 = sys_write_i64(1, m) in
  let _4 = sys_write(1, ",\"entries\":", 11) in
  let _5 = sys_write_i64(1, e) in
  let _6 = sys_write(1, ",\"failed\":", 10) in
  let _7 = sys_write_i64(1, f) in
  let _8 = sys_write(1, "}\n", 2) in
  let _all = _0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 in
  sys_exit((_all >= 0 && ok == 1) ? 0 : (_all >= 0 ? 1 : 1));

fn w21_d7e827_eq_root_flag(a:int) -> int =
  (buf_byte(a, 0) == 45 && buf_byte(a, 1) == 45 && buf_byte(a, 2) == 114 &&
   buf_byte(a, 3) == 111 && buf_byte(a, 4) == 111 && buf_byte(a, 5) == 116 &&
   buf_byte(a, 6) == 0) ? 1 : 0;

fn eq_dir_flag(a:int) -> int =
  (buf_byte(a, 0) == 45 && buf_byte(a, 1) == 45 && buf_byte(a, 2) == 100 &&
   buf_byte(a, 3) == 105 && buf_byte(a, 4) == 114 && buf_byte(a, 5) == 0) ? 1 : 0;

fn w21_d7e827_eq_sha_flag(a:int) -> int =
  (buf_byte(a, 0) == 45 && buf_byte(a, 1) == 45 && buf_byte(a, 2) == 115 &&
   buf_byte(a, 3) == 104 && buf_byte(a, 4) == 97 && buf_byte(a, 5) == 50 &&
   buf_byte(a, 6) == 53 && buf_byte(a, 7) == 54 && buf_byte(a, 8) == 0) ? 1 : 0;

fn w21_d7e827_eq_elf_flag(a:int) -> int =
  (buf_byte(a, 0) == 45 && buf_byte(a, 1) == 45 && buf_byte(a, 2) == 99 &&
   buf_byte(a, 3) == 104 && buf_byte(a, 4) == 101 && buf_byte(a, 5) == 99 &&
   buf_byte(a, 6) == 107 && buf_byte(a, 7) == 45 && buf_byte(a, 8) == 101 &&
   buf_byte(a, 9) == 108 && buf_byte(a, 10) == 102 && buf_byte(a, 11) == 54 &&
   buf_byte(a, 12) == 52 && buf_byte(a, 13) == 0) ? 1 : 0;

effect(openat, getdents64, read, write, close, mmap, exit_group)
fn push_dirs_step(acc:int, i:int, b:int) -> int =
  let argc = cli_argc() in
  let idx = 1 + i * 2 in
  (idx + 1 >= argc || acc < 0) ? acc :
  let f = cli_argv_ptr(idx) in
  let v = cli_argv_ptr(idx + 1) in
  eq_dir_flag(f) == 1 ?
    (let _p = w21_d7e827_push_stack(b, v) in _p >= 0 ? acc + 1 : (0 - 1)) :
    (0 - 1);

effect(openat, getdents64, read, write, close, mmap, exit_group)
fn run_dfs(b:int) -> int =
  let _r = iterate(w21_d7e827_dfs_step, 4096, 0, b) in
  w21_d7e827_emit_summary(b + (_r & 0));

effect(openat, getdents64, read, write, close, mmap, exit_group)
fn main(x:int) -> int =
  let b = sys_mmap_rw(3145728) in
  b <= 0 ? sys_exit(1) :
  let argc = cli_argc() in
  let _z0 = wr_u64_le(b, 8448, 0) in
  let _z1 = wr_u64_le(b, 8456, 0) in
  let _z2 = wr_u64_le(b, 8464, 0) in
  let _z3 = wr_u64_le(b, 8472, 0) in
  let _zz = (_z0 + _z1 + _z2 + _z3) & 0 in
  argc == 1 ?
    (let _d0 = buf_set_byte(b + 9216, 0, 46) in let _d1 = buf_set_byte(b + 9216, 1, 0) in
     let _p = w21_d7e827_push_stack(b, b + 9216 + ((_d0 + _d1 + _zz) & 0)) in
     run_dfs(b + (_p & 0))) :
  argc == 3 ?
    (let a1 = cli_argv_ptr(1) in
     let a2 = cli_argv_ptr(2) in
     w21_d7e827_eq_sha_flag(a1) == 1 ? w21_d7e827_do_sha256(b, a2) :
     w21_d7e827_eq_elf_flag(a1) == 1 ? w21_d7e827_do_check_elf(b, a2) :
     (w21_d7e827_eq_root_flag(a1) == 1 || eq_dir_flag(a1) == 1) ?
       (let _p = w21_d7e827_push_stack(b, a2) in run_dfs(b + (_p & 0) + _zz)) :
     sys_exit(2)) :
  (argc > 3 && (argc % 2) == 1) ?
    (let npairs = (argc - 1) / 2 in
     let cnt = iterate(push_dirs_step, npairs, 0, b) in
     cnt > 0 ? run_dfs(b + _zz) : sys_exit(2)) :
  sys_exit(2);
