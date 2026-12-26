import "std/slice.gs"
import "std/arena.gs"
import "std/hash_io.gs"

// Pure-GS ABI v2 zero-libc Runtime Integrity Verifier (replaces gs_verify_runtime_integrity.c).
// Buffer layout inside sys_mmap_rw(1048576):
//   b +      0 ..   4095 : SHA-256 ctx (304=rem, 240..303=hex64, 320..575=K[0..63])
//   b +   4096 ..   4351 : stat buf (256 B)
//   b +   4352 ..   8447 : ELF header buf (4096 B)
//   b +   8448 ..   8575 : counters u64:
//                          8448=rt_mods, 8456=sha_entries, 8464=elf_checked,
//                          8472=forbidden, 8480=failed, 8488=sums_len,
//                          8496=sums_pos, 8504=dent_nread, 8512=dent_off,
//                          8520=dir_fd, 8528=hash_fd, 8536=hash_rem,
//                          8544=root_ptr, 8552=tmp_len
//   b +   8704 ..   9215 : rt_dir path (512 B)
//   b +   9216 ..   9727 : tmp path (512 B)
//   b +   9728 ..  10239 : tmp name (512 B)
//   b +  10240 ..  10751 : exp_hex (64 B) + relpath (256 B)
//   b +  16384 ..  32767 : getdents64 buf (16384 B)
//   b +  32768 .. 163839 : SHA256SUMS buf (131072 B)
//   b + 163840 .. 229375 : streaming read chunk buf (65536 B)

// SHA-256 primitives reused from selfhost-pure-gs/src-clusters/shared_sha256_pure.gs + std/hash_io.gs
effect(mmap)
fn w22_gs_verify_runtime_integrity_a0ab8f_wr_u32_le(b:int, o:int, v:int) -> int =
  let _0 = buf_set_byte(b, o, v & 255) in
  let _1 = buf_set_byte(b, o + 1, (v >> 8) & 255) in
  let _2 = buf_set_byte(b, o + 2, (v >> 16) & 255) in
  let _3 = buf_set_byte(b, o + 3, (v >> 24) & 255) in
  (_0 + _1 + _2 + _3) >= 0 ? 0 : 1;

fn w22_gs_verify_runtime_integrity_a0ab8f_is_dot_or_dotdot(p:int) -> int =
  let c0 = buf_byte(p, 0) in
  let c1 = buf_byte(p, 1) in
  let c2 = buf_byte(p, 2) in
  (c0 == 46 && c1 == 0) ? 1 : ((c0 == 46 && c1 == 46 && c2 == 0) ? 1 : 0);

fn w21_a0ab8f_eq_hex64_step(acc:int, i:int, p:int) -> int =
  acc == 0 ? 0 : (buf_byte(p, i) == buf_byte(p - 10240 + 240, i) ? 1 : 0);

fn eq_hex64(b:int, exp_off:int) -> int =
  iterate(w21_a0ab8f_eq_hex64_step, 64, 1, b + exp_off);

effect(mmap)
fn ends3(p:int, c0:int, c1:int, c2:int) -> int =
  let l = bslice_cstr_len(p, 512) in
  l < 3 ? 0 :
  (buf_byte(p, l - 3) == c0 && buf_byte(p, l - 2) == c1 && buf_byte(p, l - 1) == c2) ? 1 : 0;

effect(mmap)
fn ends4(p:int, c0:int, c1:int, c2:int, c3:int) -> int =
  let l = bslice_cstr_len(p, 512) in
  l < 4 ? 0 :
  (buf_byte(p, l - 4) == c0 && buf_byte(p, l - 3) == c1 && buf_byte(p, l - 2) == c2 && buf_byte(p, l - 1) == c3) ? 1 : 0;

fn w22_gs_verify_runtime_integrity_a0ab8f_has_mcpbackup_step(acc:int, i:int, p:int) -> int =
  acc == 1 ? 1 :
  (buf_byte(p, i) == 46 && buf_byte(p, i + 1) == 109 && buf_byte(p, i + 2) == 99 &&
   buf_byte(p, i + 3) == 112 && buf_byte(p, i + 4) == 98 && buf_byte(p, i + 5) == 97 &&
   buf_byte(p, i + 6) == 99 && buf_byte(p, i + 7) == 107 && buf_byte(p, i + 8) == 117 &&
   buf_byte(p, i + 9) == 112 && buf_byte(p, i + 10) == 46) ? 1 : 0;

effect(mmap)
fn w22_gs_verify_runtime_integrity_a0ab8f_is_forbidden(p:int) -> int =
  ends3(p, 46, 106, 115) == 1 ? 1 :
  ends4(p, 46, 109, 106, 115) == 1 ? 1 :
  ends4(p, 46, 99, 106, 115) == 1 ? 1 :
  ends3(p, 46, 116, 115) == 1 ? 1 :
  ends3(p, 46, 112, 121) == 1 ? 1 :
  ends4(p, 46, 112, 121, 99) == 1 ? 1 :
  let l = bslice_cstr_len(p, 512) in
  l < 11 ? 0 : iterate(w22_gs_verify_runtime_integrity_a0ab8f_has_mcpbackup_step, l - 10, 0, p);

effect(mmap)
fn w22_gs_verify_runtime_integrity_a0ab8f_is_elf_ext(p:int) -> int =
  ends4(p, 46, 101, 108, 102);

effect(mmap)
fn w21_a0ab8f_join_into(dst:int, dir:int, name:int) -> int =
  let dl = bslice_cstr_len(dir, 512) in
  let nl = bslice_cstr_len(name, 512) in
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
fn w22_gs_verify_runtime_integrity_a0ab8f_inc_u64(b:int, off:int) -> int =
  wr_u64_le(b, off, rd_u64_le(b, off) + 1);

effect(mmap)
fn w21_a0ab8f_ph_count_step(acc:int, i:int, b:int) -> int =
  let phoff = rd_u64_le(b, 4352 + 32) in
  let phent = rd_u16_le(b, 4352 + 54) in
  let pt = rd_u32_le(b, 4352 + phoff + i * phent) in
  let pl = (acc & 65535) + (pt == 1 ? 1 : 0) in
  let pi = ((acc >> 16) & 65535) + (pt == 3 ? 1 : 0) in
  let pd = ((acc >> 32) & 65535) + (pt == 2 ? 1 : 0) in
  pl + (pi << 16) + (pd << 32);

effect(openat, read, close, mmap)
fn w22_gs_verify_runtime_integrity_a0ab8f_check_elf64_path(b:int, path:int) -> int =
  let fd = sys_openat(0 - 100, path, 655360, 0) in
  let fd1 = fd >= 0 ? fd : sys_openat(0 - 100, path, 0, 0) in
  let fst = fd1 >= 0 ? sys_fstat(fd1, b + 4096) : (0 - 1) in
  let mode = fst == 0 ? rd_u32_le(b, 4096 + 24) : 0 in
  let sz = fst == 0 ? rd_u64_le(b, 4096 + 48) : 0 in
  let is_reg = (fd1 >= 0 && fst == 0 && (mode / 4096) % 16 == 8 && sz >= 64) ? 1 : 0 in
  let want = sz < 4096 ? sz : 4096 in
  let got = is_reg == 1 ? sys_read(fd1, b + 4352, want) : 0 in
  let cl = fd1 >= 0 ? sys_close(fd1) : 0 in
  (is_reg == 0 || got < 64 || cl != 0) ? 0 :
  (buf_byte(b, 4352) != 127 || buf_byte(b, 4353) != 69 || buf_byte(b, 4354) != 76 || buf_byte(b, 4355) != 70) ? 0 :
  (buf_byte(b, 4356) != 2 || buf_byte(b, 4357) != 1) ? 0 :
  let emach = rd_u16_le(b, 4352 + 18) in
  let phoff = rd_u64_le(b, 4352 + 32) in
  let phent = rd_u16_le(b, 4352 + 54) in
  let phnum = rd_u16_le(b, 4352 + 56) in
  (emach != 62 || phent < 56 || phnum == 0 || phoff + phnum * phent > got) ? 0 :
  let ph = iterate(w21_a0ab8f_ph_count_step, phnum, 0, b) in
  ((ph & 65535) >= 1 && ((ph >> 16) & 65535) == 0 && ((ph >> 32) & 65535) == 0) ? 1 : 0;

effect(openat, read, close, mmap)
fn w21_a0ab8f_stream_hash_step(acc:int, i:int, b:int) -> int =
  let fd = rd_u64_le(b, 8528) in
  let rem = rd_u64_le(b, 8536) in
  (fd < 0 || rem <= 0) ? acc :
  let want = rem > 65536 ? 65536 : rem in
  let n = sys_read(fd, b + 163840, want) in
  n <= 0 ? (wr_u64_le(b, 8536, 0 - 1)) :
  let _u = sha256_feed_fast(b, b + 163840, n) in
  let _r = wr_u64_le(b, 8536, rem - n) in
  acc + ((_u + _r) & 0);

effect(openat, read, close, mmap)
fn w21_a0ab8f_hash_file_path(b:int, path:int) -> int =
  let fd = sys_openat(0 - 100, path, 655360, 0) in
  let fst = fd >= 0 ? sys_fstat(fd, b + 4096) : (0 - 1) in
  let mode = fst == 0 ? rd_u32_le(b, 4096 + 24) : 0 in
  let sz = fst == 0 ? rd_u64_le(b, 4096 + 48) : 0 in
  let is_reg = (fd >= 0 && fst == 0 && (mode / 4096) % 16 == 8 && sz < 4194304) ? 1 : 0 in
  is_reg == 0 ? (let _c = fd >= 0 ? sys_close(fd) : 0 in (_c & 0) - 1) :
  let _in = s256_init(b) in
  let _fd = wr_u64_le(b, 8528, fd) in
  let _rm = wr_u64_le(b, 8536, sz) in
  let nsteps = (sz + 65535) / 65536 + 16 in
  let _st = sz > 0 ? iterate(w21_a0ab8f_stream_hash_step, nsteps, _in + _fd + _rm, b + ((_in + _fd + _rm) & 0)) : (_in + _fd + _rm) in
  let rem = rd_u64_le(b + (_st & 0), 8536) in
  let _cl = sys_close(fd + ((_st + rem) & 0)) in
  let _fn = rem == 0 ? s256_final_hex(b + (_cl & 0)) : 0 in
  (rem == 0 && _cl == 0 && (_st + _fn) >= 0) ? 0 : (0 - 1);

effect(openat, read, close, mmap)
fn check_rt_mod(b:int, name:int) -> int =
  let jl = w21_a0ab8f_join_into(b + 9216, b + 8704, name) in
  jl < 0 ? w22_gs_verify_runtime_integrity_a0ab8f_inc_u64(b, 8480) :
  let fd = sys_openat(0 - 100, b + 9216, 655360, 0) in
  let fst = fd >= 0 ? sys_fstat(fd, b + 4096) : (0 - 1) in
  let mode = fst == 0 ? rd_u32_le(b, 4096 + 24) : 0 in
  let sz = fst == 0 ? rd_u64_le(b, 4096 + 48) : 0 in
  let _cl = fd >= 0 ? sys_close(fd) : 0 in
  (fd >= 0 && fst == 0 && (mode / 4096) % 16 == 8 && sz > 0 && _cl == 0) ?
    w22_gs_verify_runtime_integrity_a0ab8f_inc_u64(b, 8448) : w22_gs_verify_runtime_integrity_a0ab8f_inc_u64(b, 8480);

effect(mmap)
fn write_mod_name_0(p:int) -> int =
  let _0 = buf_set_byte(p, 0, 103) in let _1 = buf_set_byte(p, 1, 115) in
  let _2 = buf_set_byte(p, 2, 95) in let _3 = buf_set_byte(p, 3, 114) in
  let _4 = buf_set_byte(p, 4, 116) in let _5 = buf_set_byte(p, 5, 95) in
  (_0 + _1 + _2 + _3 + _4 + _5) >= 0 ? 0 : 1;

effect(mmap)
fn write_dot_s(p:int, off:int) -> int =
  let _0 = buf_set_byte(p, off, 46) in let _1 = buf_set_byte(p, off + 1, 115) in
  let _2 = buf_set_byte(p, off + 2, 0) in
  (_0 + _1 + _2) >= 0 ? 0 : 1;

effect(openat, read, close, mmap)
fn check_all_rt_mods(b:int) -> int =
  let p = b + 9728 in
  let _pre = write_mod_name_0(p) in
  let _a0 = buf_set_byte(p, 6, 97) in let _a1 = buf_set_byte(p, 7, 114) in let _a2 = buf_set_byte(p, 8, 101) in let _a3 = buf_set_byte(p, 9, 110) in let _a4 = buf_set_byte(p, 10, 97) in let _a5 = write_dot_s(p, 11) in
  let _r0 = check_rt_mod(b, p + (_pre + _a0 + _a1 + _a2 + _a3 + _a4 + _a5 & 0)) in
  let _b0 = buf_set_byte(p, 6, 99) in let _b1 = buf_set_byte(p, 7, 114) in let _b2 = buf_set_byte(p, 8, 121) in let _b3 = buf_set_byte(p, 9, 112) in let _b4 = buf_set_byte(p, 10, 116) in let _b5 = buf_set_byte(p, 11, 111) in let _b6 = write_dot_s(p, 12) in
  let _r1 = check_rt_mod(b, p + (_r0 + _b0 + _b1 + _b2 + _b3 + _b4 + _b5 + _b6 & 0)) in
  let _c0 = buf_set_byte(p, 6, 102) in let _c1 = buf_set_byte(p, 7, 115) in let _c2 = write_dot_s(p, 8) in
  let _r2 = check_rt_mod(b, p + (_r1 + _c0 + _c1 + _c2 & 0)) in
  let _d0 = buf_set_byte(p, 6, 104) in let _d1 = buf_set_byte(p, 7, 116) in let _d2 = buf_set_byte(p, 8, 116) in let _d3 = buf_set_byte(p, 9, 112) in let _d4 = write_dot_s(p, 10) in
  let _r3 = check_rt_mod(b, p + (_r2 + _d0 + _d1 + _d2 + _d3 + _d4 & 0)) in
  let _e0 = buf_set_byte(p, 6, 106) in let _e1 = buf_set_byte(p, 7, 115) in let _e2 = buf_set_byte(p, 8, 111) in let _e3 = buf_set_byte(p, 9, 110) in let _e4 = write_dot_s(p, 10) in
  let _r4 = check_rt_mod(b, p + (_r3 + _e0 + _e1 + _e2 + _e3 + _e4 & 0)) in
  let _f0 = buf_set_byte(p, 6, 110) in let _f1 = buf_set_byte(p, 7, 101) in let _f2 = buf_set_byte(p, 8, 116) in let _f3 = write_dot_s(p, 9) in
  let _r5 = check_rt_mod(b, p + (_r4 + _f0 + _f1 + _f2 + _f3 & 0)) in
  let _g0 = buf_set_byte(p, 6, 112) in let _g1 = buf_set_byte(p, 7, 114) in let _g2 = buf_set_byte(p, 8, 111) in let _g3 = buf_set_byte(p, 9, 99) in let _g4 = write_dot_s(p, 10) in
  let _r6 = check_rt_mod(b, p + (_r5 + _g0 + _g1 + _g2 + _g3 + _g4 & 0)) in
  _r6 >= 0 ? 0 : 1;

effect(mmap)
fn w21_a0ab8f_find_nl_step(acc:int, i:int, p:int) -> int =
  acc >= 0 ? acc : (buf_byte(p, i) == 10 ? i : (0 - 1));

effect(openat, read, close, mmap)
fn verify_one_sum_line(b:int, start:int, len:int) -> int =
  let base = b + 32768 + start in
  let len1 = (len > 0 && buf_byte(base, len - 1) == 13) ? (len - 1) : len in
  (len1 == 0 || buf_byte(base, 0) == 35) ? 0 :
  (len1 < 67 || buf_byte(base, 64) != 32) ? w22_gs_verify_runtime_integrity_a0ab8f_inc_u64(b, 8480) :
  let foff0 = 65 in
  let foff = (foff0 < len1 && (buf_byte(base, foff0) == 32 || buf_byte(base, foff0) == 42)) ? (foff0 + 1) : foff0 in
  let flen = len1 - foff in
  (flen <= 0 || flen >= 255) ? w22_gs_verify_runtime_integrity_a0ab8f_inc_u64(b, 8480) :
  let _ce = bslice_copy_n(b + 10240, 0, base, 0, 64) in
  let _cf = bslice_copy_n(b + 10304, 0, base + foff, 0, flen) in
  let _zf = buf_set_byte(b + 10304 + (_cf & 0), flen, 0) in
  let jl = w21_a0ab8f_join_into(b + 9216, b + 8704, b + 10304 + ((_ce + _cf + _zf) & 0)) in
  jl < 0 ? w22_gs_verify_runtime_integrity_a0ab8f_inc_u64(b, 8480) :
  let hrc = w21_a0ab8f_hash_file_path(b + (jl & 0), b + 9216 + (jl & 0)) in
  hrc != 0 ? w22_gs_verify_runtime_integrity_a0ab8f_inc_u64(b, 8480) :
  let _en = w22_gs_verify_runtime_integrity_a0ab8f_inc_u64(b, 8456) in
  let ok = eq_hex64(b + ((hrc + _en) & 0), 10240) in
  let _fl = ok == 1 ? 0 : w22_gs_verify_runtime_integrity_a0ab8f_inc_u64(b, 8480) in
  (_ce + _cf + _zf + _en + _fl) >= 0 ? 0 : 1;

effect(openat, read, close, mmap)
fn w21_a0ab8f_sums_line_step(acc:int, i:int, b:int) -> int =
  let ssz = rd_u64_le(b, 8488) in
  let pos = rd_u64_le(b, 8496) in
  pos >= ssz ? acc :
  let rem = ssz - pos in
  let lim = rem > 512 ? 512 : rem in
  let nl = iterate(w21_a0ab8f_find_nl_step, lim, 0 - 1, b + 32768 + pos) in
  let llen = nl >= 0 ? nl : lim in
  let npos = nl >= 0 ? (pos + nl + 1) : (pos + lim) in
  let _np = wr_u64_le(b, 8496, npos) in
  let _vl = verify_one_sum_line(b, pos, llen) in
  acc + ((_np + _vl) & 0);

effect(openat, read, close, mmap)
fn read_sums_step(acc:int, i:int, b:int) -> int =
  let fd = rd_u64_le(b, 8528) in
  let got = rd_u64_le(b, 8488) in
  (fd < 0 || got >= 131071) ? acc :
  let n = sys_read(fd, b + 32768 + got, 131071 - got) in
  n <= 0 ? wr_u64_le(b, 8528, 0 - 1) + sys_close(fd) :
  wr_u64_le(b, 8488, got + n);

effect(mmap)
fn write_sha256sums_name(p:int) -> int =
  let _0 = buf_set_byte(p, 0, 83) in let _1 = buf_set_byte(p, 1, 72) in
  let _2 = buf_set_byte(p, 2, 65) in let _3 = buf_set_byte(p, 3, 50) in
  let _4 = buf_set_byte(p, 4, 53) in let _5 = buf_set_byte(p, 5, 54) in
  let _6 = buf_set_byte(p, 6, 83) in let _7 = buf_set_byte(p, 7, 85) in
  let _8 = buf_set_byte(p, 8, 77) in let _9 = buf_set_byte(p, 9, 83) in
  let _z = buf_set_byte(p, 10, 0) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _z) >= 0 ? 0 : 1;

effect(openat, read, close, mmap)
fn verify_sums(b:int) -> int =
  let _wn = write_sha256sums_name(b + 9728) in
  let jl = w21_a0ab8f_join_into(b + 9216, b + 8704, b + 9728 + (_wn & 0)) in
  jl < 0 ? w22_gs_verify_runtime_integrity_a0ab8f_inc_u64(b, 8480) :
  let fd = sys_openat(0 - 100, b + 9216 + (jl & 0), 655360, 0) in
  fd < 0 ? w22_gs_verify_runtime_integrity_a0ab8f_inc_u64(b, 8480) :
  let _s0 = wr_u64_le(b, 8488, 0) in
  let _s1 = wr_u64_le(b, 8528, fd) in
  let _rd = iterate(read_sums_step, 64, _wn + _s0 + _s1, b + ((_wn + _s0 + _s1) & 0)) in
  let rem_fd = rd_u64_le(b + (_rd & 0), 8528) in
  let _cl = rem_fd >= 0 ? sys_close(rem_fd) : 0 in
  let ssz = rd_u64_le(b + (_cl & 0), 8488) in
  ssz <= 0 ? w22_gs_verify_runtime_integrity_a0ab8f_inc_u64(b, 8480) :
  let _p0 = wr_u64_le(b, 8496, 0) in
  let _lp = iterate(w21_a0ab8f_sums_line_step, 1024, _rd + _cl + _p0, b + ((_rd + _cl + _p0) & 0)) in
  let ent = rd_u64_le(b + (_lp & 0), 8456) in
  let _z = ent == 0 ? w22_gs_verify_runtime_integrity_a0ab8f_inc_u64(b, 8480) : 0 in
  (_lp + _z) >= 0 ? 0 : 1;

effect(openat, read, close, mmap)
fn handle_dent(b:int, name:int) -> int =
  w22_gs_verify_runtime_integrity_a0ab8f_is_dot_or_dotdot(name) == 1 ? 0 :
  w22_gs_verify_runtime_integrity_a0ab8f_is_forbidden(name) == 1 ? w22_gs_verify_runtime_integrity_a0ab8f_inc_u64(b, 8472) :
  w22_gs_verify_runtime_integrity_a0ab8f_is_elf_ext(name) == 0 ? 0 :
  let jl = w21_a0ab8f_join_into(b + 9216, b + 8704, name) in
  jl < 0 ? w22_gs_verify_runtime_integrity_a0ab8f_inc_u64(b, 8480) :
  let _ec = w22_gs_verify_runtime_integrity_a0ab8f_inc_u64(b, 8464) in
  let ok = w22_gs_verify_runtime_integrity_a0ab8f_check_elf64_path(b, b + 9216) in
  let _fl = ok == 1 ? 0 : w22_gs_verify_runtime_integrity_a0ab8f_inc_u64(b, 8480) in
  (_ec + _fl) >= 0 ? 0 : 1;

effect(openat, read, close, mmap)
fn w21_a0ab8f_dent_step(acc:int, i:int, b:int) -> int =
  let nread = rd_u64_le(b, 8504) in
  let off = rd_u64_le(b, 8512) in
  off >= nread ? acc :
  let ent = b + 16384 + off in
  let reclen = rd_u16_le(ent, 16) in
  reclen == 0 ? wr_u64_le(b, 8512, nread) :
  let _no = wr_u64_le(b, 8512, off + reclen) in
  let _h = handle_dent(b, ent + 19) in
  acc + ((_no + _h) & 0);

effect(openat, getdents64, read, close, mmap)
fn w22_gs_verify_runtime_integrity_a0ab8f_scan_dir_chunk_step(acc:int, i:int, b:int) -> int =
  let dfd = rd_u64_le(b, 8520) in
  dfd < 0 ? acc :
  let nr = sys_getdents64(dfd, b + 16384, 16384) in
  nr < 0 ? w22_gs_verify_runtime_integrity_a0ab8f_inc_u64(b, 8480) + wr_u64_le(b, 8520, 0 - 1) + sys_close(dfd) :
  nr == 0 ? wr_u64_le(b, 8520, 0 - 1) + sys_close(dfd) :
  let _nr = wr_u64_le(b, 8504, nr) in
  let _of = wr_u64_le(b, 8512, 0) in
  let _d = iterate(w21_a0ab8f_dent_step, 1024, 0, b) in
  acc + ((_nr + _of + _d) & 0);

effect(openat, getdents64, read, close, mmap)
fn scan_rt_dir(b:int) -> int =
  let dfd = sys_openat(0 - 100, b + 8704, 720896, 0) in
  dfd < 0 ? w22_gs_verify_runtime_integrity_a0ab8f_inc_u64(b, 8480) :
  let _fd = wr_u64_le(b, 8520, dfd) in
  let _dr = iterate(w22_gs_verify_runtime_integrity_a0ab8f_scan_dir_chunk_step, 256, _fd, b) in
  let rem = rd_u64_le(b, 8520) in
  let _cl = rem >= 0 ? sys_close(rem) : 0 in
  (_dr + _cl) >= 0 ? 0 : 1;

effect(mmap)
fn write_rt_rel(p:int) -> int =
  let _0 = buf_set_byte(p, 0, 115) in let _1 = buf_set_byte(p, 1, 101) in
  let _2 = buf_set_byte(p, 2, 108) in let _3 = buf_set_byte(p, 3, 102) in
  let _4 = buf_set_byte(p, 4, 104) in let _5 = buf_set_byte(p, 5, 111) in
  let _6 = buf_set_byte(p, 6, 115) in let _7 = buf_set_byte(p, 7, 116) in
  let _8 = buf_set_byte(p, 8, 45) in let _9 = buf_set_byte(p, 9, 112) in
  let _10 = buf_set_byte(p, 10, 117) in let _11 = buf_set_byte(p, 11, 114) in
  let _12 = buf_set_byte(p, 12, 101) in let _13 = buf_set_byte(p, 13, 45) in
  let _14 = buf_set_byte(p, 14, 103) in let _15 = buf_set_byte(p, 15, 115) in
  let _16 = buf_set_byte(p, 16, 47) in let _17 = buf_set_byte(p, 17, 114) in
  let _18 = buf_set_byte(p, 18, 117) in let _19 = buf_set_byte(p, 19, 110) in
  let _20 = buf_set_byte(p, 20, 116) in let _21 = buf_set_byte(p, 21, 105) in
  let _22 = buf_set_byte(p, 22, 109) in let _23 = buf_set_byte(p, 23, 101) in
  let _z = buf_set_byte(p, 24, 0) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15 + _16 + _17 + _18 + _19 + _20 + _21 + _22 + _23 + _z) >= 0 ? 0 : 1;

effect(openat, getdents64, read, write, close, mmap, exit_group)
fn w21_a0ab8f_run_root(b:int, root:int) -> int =
  let _z0 = wr_u64_le(b, 8448, 0) in
  let _z1 = wr_u64_le(b, 8456, 0) in
  let _z2 = wr_u64_le(b, 8464, 0) in
  let _z3 = wr_u64_le(b, 8472, 0) in
  let _z4 = wr_u64_le(b, 8480, 0) in
  let _wr = write_rt_rel(b + 9728 + ((_z0 + _z1 + _z2 + _z3 + _z4) & 0)) in
  let jl = w21_a0ab8f_join_into(b + 8704, root, b + 9728 + (_wr & 0)) in
  jl < 0 ? sys_exit(1) :
  let _m = check_all_rt_mods(b + (jl & 0)) in
  let _s = verify_sums(b + (_m & 0)) in
  let _d = scan_rt_dir(b + (_s & 0)) in
  let rt_mods = rd_u64_le(b + (_d & 0), 8448) in
  let sha_ent = rd_u64_le(b + (_d & 0), 8456) in
  let elf_chk = rd_u64_le(b + (_d & 0), 8464) in
  let forb = rd_u64_le(b + (_d & 0), 8472) in
  let _fe = forb > 0 ? w22_gs_verify_runtime_integrity_a0ab8f_inc_u64(b, 8480) : 0 in
  let failed = rd_u64_le(b, 8480) in
  let ok = (failed == 0 && rt_mods == 7 && sha_ent > 0 && forb == 0) ? 1 : 0 in
  let _w0 = sys_write(1, "{\"ok\":", 6) in
  let _w1 = ok == 1 ? sys_write(1, "true", 4) : sys_write(1, "false", 5) in
  let _w2 = sys_write(1, ",\"rtMods\":", 10) in
  let _w3 = sys_write_i64(1, rt_mods) in
  let _w4 = sys_write(1, ",\"shaEntries\":", 14) in
  let _w5 = sys_write_i64(1, sha_ent) in
  let _w6 = sys_write(1, ",\"elfChecked\":", 14) in
  let _w7 = sys_write_i64(1, elf_chk) in
  let _w8 = sys_write(1, ",\"forbidden\":", 13) in
  let _w9 = sys_write_i64(1, forb) in
  let _w10 = sys_write(1, ",\"failed\":", 10) in
  let _w11 = sys_write_i64(1, failed) in
  let _w12 = sys_write(1, "}\n", 2) in
  let _fl_all = _z0 + _z1 + _z2 + _z3 + _z4 + _wr + _m + _s + _d + _fe + _w0 + _w1 + _w2 + _w3 + _w4 + _w5 + _w6 + _w7 + _w8 + _w9 + _w10 + _w11 + _w12 in
  sys_exit((_fl_all >= 0 && ok == 1) ? 0 : (_fl_all >= 0 ? 1 : 1));

effect(openat, read, write, close, mmap, exit_group)
fn w21_a0ab8f_do_check_elf(b:int, path:int) -> int =
  let ok = w22_gs_verify_runtime_integrity_a0ab8f_check_elf64_path(b, path) in
  let w = ok == 1
    ? sys_write(1, "{\"ok\":true,\"zeroDep\":true}\n", 27)
    : sys_write(1, "{\"ok\":false,\"zeroDep\":false}\n", 29) in
  sys_exit((ok == 1 && w > 0) ? 0 : 1);

effect(openat, read, write, close, mmap, exit_group)
fn w21_a0ab8f_do_sha256(b:int, path:int) -> int =
  let rc = w21_a0ab8f_hash_file_path(b, path) in
  rc != 0 ? sys_exit(1) :
  let _w0 = sys_write(1, b + 240, 64) in
  let _w1 = sys_write(1, "\n", 1) in
  sys_exit((_w0 == 64 && _w1 == 1) ? 0 : 1);

fn w21_a0ab8f_eq_root_flag(a:int) -> int =
  (buf_byte(a, 0) == 45 && buf_byte(a, 1) == 45 && buf_byte(a, 2) == 114 &&
   buf_byte(a, 3) == 111 && buf_byte(a, 4) == 111 && buf_byte(a, 5) == 116 &&
   buf_byte(a, 6) == 0) ? 1 : 0;

fn w21_a0ab8f_eq_sha_flag(a:int) -> int =
  (buf_byte(a, 0) == 45 && buf_byte(a, 1) == 45 && buf_byte(a, 2) == 115 &&
   buf_byte(a, 3) == 104 && buf_byte(a, 4) == 97 && buf_byte(a, 5) == 50 &&
   buf_byte(a, 6) == 53 && buf_byte(a, 7) == 54 && buf_byte(a, 8) == 0) ? 1 : 0;

fn w21_a0ab8f_eq_elf_flag(a:int) -> int =
  (buf_byte(a, 0) == 45 && buf_byte(a, 1) == 45 && buf_byte(a, 2) == 99 &&
   buf_byte(a, 3) == 104 && buf_byte(a, 4) == 101 && buf_byte(a, 5) == 99 &&
   buf_byte(a, 6) == 107 && buf_byte(a, 7) == 45 && buf_byte(a, 8) == 101 &&
   buf_byte(a, 9) == 108 && buf_byte(a, 10) == 102 && buf_byte(a, 11) == 54 &&
   buf_byte(a, 12) == 52 && buf_byte(a, 13) == 0) ? 1 : 0;

effect(openat, getdents64, read, write, close, mmap, exit_group)
fn w21_a0ab8f_bad_args(x:int) -> int =
  let w = sys_write(2, "{\"ok\":false,\"error\":\"bad args\"}\n", 32) in
  sys_exit((w >= 0 && x >= 0) ? 2 : 2);

effect(openat, getdents64, read, write, close, mmap, exit_group)
fn main(x:int) -> int =
  let b = sys_mmap_rw(1048576) in
  b <= 0 ? sys_exit(1) :
  let argc = cli_argc() in
  argc == 1 ?
    (let _d0 = buf_set_byte(b + 9728, 0, 46) in let _d1 = buf_set_byte(b + 9728, 1, 0) in
     w21_a0ab8f_run_root(b, b + 9728 + ((_d0 + _d1) & 0))) :
  argc == 3 ?
    (let a1 = cli_argv_ptr(1) in
     let a2 = cli_argv_ptr(2) in
     w21_a0ab8f_eq_root_flag(a1) == 1 ? w21_a0ab8f_run_root(b, a2) :
     w21_a0ab8f_eq_sha_flag(a1) == 1 ? w21_a0ab8f_do_sha256(b, a2) :
     w21_a0ab8f_eq_elf_flag(a1) == 1 ? w21_a0ab8f_do_check_elf(b, a2) :
     w21_a0ab8f_bad_args(x)) :
  w21_a0ab8f_bad_args(x);
