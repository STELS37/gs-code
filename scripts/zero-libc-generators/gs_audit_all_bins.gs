import "std/slice.gs"

fn w22_gs_audit_all_bins_135d20_rd_u16_le(b:int, o:int) -> int =
  buf_byte(b, o) + buf_byte(b, o + 1) * 256;

fn w22_gs_audit_all_bins_135d20_rd_u32_le(b:int, o:int) -> int =
  buf_byte(b, o) + buf_byte(b, o + 1) * 256 + buf_byte(b, o + 2) * 65536 + buf_byte(b, o + 3) * 16777216;

effect(mmap)
fn w22_gs_audit_all_bins_135d20_rd_u64_le(b:int, o:int) -> int =
  w22_gs_audit_all_bins_135d20_rd_u32_le(b, o) + w22_gs_audit_all_bins_135d20_rd_u32_le(b, o + 4) * 4294967296;

effect(mmap)
fn w22_gs_audit_all_bins_135d20_wr_u32_le(b:int, o:int, v:int) -> int =
  let _0 = buf_set_byte(b, o, v & 255) in
  let _1 = buf_set_byte(b, o + 1, (v >> 8) & 255) in
  let _2 = buf_set_byte(b, o + 2, (v >> 16) & 255) in
  let _3 = buf_set_byte(b, o + 3, (v >> 24) & 255) in
  (_0 + _1 + _2 + _3) >= 0 ? 0 : 1;

effect(mmap)
fn w22_gs_audit_all_bins_135d20_wr_u64_le(b:int, o:int, v:int) -> int =
  let _0 = w22_gs_audit_all_bins_135d20_wr_u32_le(b, o, v & 4294967295) in
  let _1 = w22_gs_audit_all_bins_135d20_wr_u32_le(b, o + 4, (v >> 32) & 4294967295) in
  (_0 + _1) >= 0 ? 0 : 1;

// Migrated onto std/slice.gs zero-copy primitives (--dep std/slice.gs).
fn w22_gs_audit_all_bins_135d20_is_dot_or_dotdot(p:int) -> int =
  let c0 = buf_byte(p, 0) in
  let c1 = buf_byte(p, 1) in
  let c2 = buf_byte(p, 2) in
  (c0 == 46 && c1 == 0) ? 1 : ((c0 == 46 && c1 == 46 && c2 == 0) ? 1 : 0);

effect(mmap)
fn w22_gs_audit_all_bins_135d20_ends_with_elf(p:int) -> int =
  let l = bslice_cstr_len(p, 512) in
  l < 4 ? 0 :
  (buf_byte(p, l - 4) == 46 && buf_byte(p, l - 3) == 101 && buf_byte(p, l - 2) == 108 && buf_byte(p, l - 1) == 102) ? 1 : 0;

effect(mmap)
fn w22_gs_audit_all_bins_135d20_join_into(dst:int, dir:int, name:int) -> int =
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
fn w22_gs_audit_all_bins_135d20_push_stack(b:int, path:int) -> int =
  let sp = w22_gs_audit_all_bins_135d20_rd_u64_le(b, 8448) in
  sp >= 1024 ? (0 - 1) :
  let l = bslice_cstr_len(path, 512) in
  l >= 511 ? (0 - 1) :
  let slot = b + 524288 + sp * 512 in
  let _c = bslice_copy_n(slot, 0, path, 0, l) in
  let _z = buf_set_byte(slot, l, 0) in
  let _s = w22_gs_audit_all_bins_135d20_wr_u64_le(b, 8448, sp + 1) in
  (_c + _z + _s) >= 0 ? 0 : (0 - 1);

effect(mmap)
fn w22_gs_audit_all_bins_135d20_pop_stack_to_cur(b:int) -> int =
  let sp = w22_gs_audit_all_bins_135d20_rd_u64_le(b, 8448) in
  sp <= 0 ? (0 - 1) :
  let nsp = sp - 1 in
  let slot = b + 524288 + nsp * 512 in
  let l = bslice_cstr_len(slot, 512) in
  let _c = bslice_copy_n(b + 26624, 0, slot, 0, l) in
  let _z = buf_set_byte(b + 26624, l, 0) in
  let _s = w22_gs_audit_all_bins_135d20_wr_u64_le(b, 8448, nsp) in
  (_c + _z + _s) >= 0 ? 0 : (0 - 1);

effect(mmap)
fn w22_gs_audit_all_bins_135d20_ph_count_step(acc:int, i:int, b:int) -> int =
  let phoff = w22_gs_audit_all_bins_135d20_rd_u64_le(b, 4352 + 32) in
  let phent = w22_gs_audit_all_bins_135d20_rd_u16_le(b, 4352 + 54) in
  let pt = w22_gs_audit_all_bins_135d20_rd_u32_le(b, 4352 + phoff + i * phent) in
  let pl = (acc & 65535) + (pt == 1 ? 1 : 0) in
  let pi = ((acc >> 16) & 65535) + (pt == 3 ? 1 : 0) in
  let pd = ((acc >> 32) & 65535) + (pt == 2 ? 1 : 0) in
  pl + (pi << 16) + (pd << 32);

effect(openat, read, close, mmap)
fn w22_gs_audit_all_bins_135d20_check_elf64_path(b:int, path:int) -> int =
  let fd = sys_openat(0 - 100, path, 0, 0) in
  let fst = fd >= 0 ? sys_fstat(fd, b + 4096) : (0 - 1) in
  let mode = fst == 0 ? w22_gs_audit_all_bins_135d20_rd_u32_le(b, 4096 + 24) : 0 in
  let sz = fst == 0 ? w22_gs_audit_all_bins_135d20_rd_u64_le(b, 4096 + 48) : 0 in
  let is_reg = (fd >= 0 && fst == 0 && (mode / 4096) % 16 == 8 && sz >= 64) ? 1 : 0 in
  let want = sz < 4096 ? sz : 4096 in
  let got = is_reg == 1 ? sys_read(fd, b + 4352, want) : 0 in
  let cl = fd >= 0 ? sys_close(fd) : 0 in
  let _s = w22_gs_audit_all_bins_135d20_wr_u64_le(b, 8544, sz) in
  (is_reg == 0 || got < 64 || cl != 0 || _s != 0) ? (0 - 1) :
  (buf_byte(b, 4352) != 127 || buf_byte(b, 4353) != 69 || buf_byte(b, 4354) != 76 || buf_byte(b, 4355) != 70) ? (0 - 1) :
  (buf_byte(b, 4356) != 2 || buf_byte(b, 4357) != 1) ? (0 - 1) :
  let etype = w22_gs_audit_all_bins_135d20_rd_u16_le(b, 4352 + 16) in
  let emach = w22_gs_audit_all_bins_135d20_rd_u16_le(b, 4352 + 18) in
  let phoff = w22_gs_audit_all_bins_135d20_rd_u64_le(b, 4352 + 32) in
  let phent = w22_gs_audit_all_bins_135d20_rd_u16_le(b, 4352 + 54) in
  let phnum = w22_gs_audit_all_bins_135d20_rd_u16_le(b, 4352 + 56) in
  (etype != 2 || emach != 62 || phent < 56 || phnum == 0 || phoff + phnum * phent > got) ? (0 - 1) :
  let ph = iterate(w22_gs_audit_all_bins_135d20_ph_count_step, phnum, 0, b) in
  let _p = w22_gs_audit_all_bins_135d20_wr_u64_le(b, 8552, ph) in
  let pl = ph & 65535 in
  let pi = (ph >> 16) & 65535 in
  let pd = (ph >> 32) & 65535 in
  ((pl >= 1 && pi == 0 && pd == 0 && _p == 0) ? 0 : 1);

effect(openat, read, close, mmap)
fn record_elf(b:int, path:int) -> int =
  let rc = w22_gs_audit_all_bins_135d20_check_elf64_path(b, path) in
  let chk = w22_gs_audit_all_bins_135d20_rd_u64_le(b, 8456) + 1 in
  let _c = w22_gs_audit_all_bins_135d20_wr_u64_le(b, 8456, chk) in
  rc != 0 ? w22_gs_audit_all_bins_135d20_wr_u64_le(b, 8464, w22_gs_audit_all_bins_135d20_rd_u64_le(b, 8464) + 1) :
  let sz = w22_gs_audit_all_bins_135d20_rd_u64_le(b, 8544) in
  let fld = w22_gs_audit_all_bins_135d20_rd_u64_le(b, 8464) in
  let tot = w22_gs_audit_all_bins_135d20_rd_u64_le(b, 8472) + sz in
  let mn0 = w22_gs_audit_all_bins_135d20_rd_u64_le(b, 8480) in
  let mn = (chk - fld == 1 || sz < mn0) ? sz : mn0 in
  let mx0 = w22_gs_audit_all_bins_135d20_rd_u64_le(b, 8488) in
  let mx = sz > mx0 ? sz : mx0 in
  let _t = w22_gs_audit_all_bins_135d20_wr_u64_le(b, 8472, tot) in
  let _n = w22_gs_audit_all_bins_135d20_wr_u64_le(b, 8480, mn) in
  let _x = w22_gs_audit_all_bins_135d20_wr_u64_le(b, 8488, mx) in
  (_c + _t + _n + _x) >= 0 ? 0 : 1;

effect(openat, read, close, mmap)
fn w22_gs_audit_all_bins_135d20_handle_dent_entry(b:int, name:int, dtype:int) -> int =
  w22_gs_audit_all_bins_135d20_is_dot_or_dotdot(name) == 1 ? 0 :
  let jl = w22_gs_audit_all_bins_135d20_join_into(b + 25600, b + 26624, name) in
  jl < 0 ? 0 :
  dtype == 4 ? w22_gs_audit_all_bins_135d20_push_stack(b, b + 25600) :
  ((dtype == 8 || dtype == 0) && w22_gs_audit_all_bins_135d20_ends_with_elf(name) == 1) ? record_elf(b, b + 25600) : 0;

effect(openat, read, close, mmap)
fn dent_step(acc:int, i:int, b:int) -> int =
  let nread = w22_gs_audit_all_bins_135d20_rd_u64_le(b, 8496) in
  let off = w22_gs_audit_all_bins_135d20_rd_u64_le(b, 8504) in
  off >= nread ? acc :
  let ent = b + 9216 + off in
  let reclen = w22_gs_audit_all_bins_135d20_rd_u16_le(ent, 16) in
  reclen == 0 ? w22_gs_audit_all_bins_135d20_wr_u64_le(b, 8504, nread) :
  let dtype = buf_byte(ent, 18) in
  let name = ent + 19 in
  let _no = w22_gs_audit_all_bins_135d20_wr_u64_le(b, 8504, off + reclen) in
  let _h = w22_gs_audit_all_bins_135d20_handle_dent_entry(b, name, dtype) in
  acc + ((_no + _h) & 0);

effect(openat, getdents64, read, close, mmap)
fn w22_gs_audit_all_bins_135d20_drain_chunk_step(acc:int, i:int, b:int) -> int =
  let dfd = w22_gs_audit_all_bins_135d20_rd_u64_le(b, 8512) in
  dfd < 0 ? acc :
  let nr = sys_getdents64(dfd, b + 9216, 16384) in
  nr <= 0 ? w22_gs_audit_all_bins_135d20_wr_u64_le(b, 8512, 0 - 1) + sys_close(dfd) :
  let _nr = w22_gs_audit_all_bins_135d20_wr_u64_le(b, 8496, nr) in
  let _of = w22_gs_audit_all_bins_135d20_wr_u64_le(b, 8504, 0) in
  let _d = iterate(dent_step, 1024, 0, b) in
  acc + ((_nr + _of + _d) & 0);

effect(openat, getdents64, read, close, mmap)
fn w22_gs_audit_all_bins_135d20_scan_one_popped(b:int) -> int =
  let _p = w22_gs_audit_all_bins_135d20_pop_stack_to_cur(b) in
  _p < 0 ? 0 :
  let dfd = sys_openat(0 - 100, b + 26624, 65536, 0) in
  dfd < 0 ? w22_gs_audit_all_bins_135d20_wr_u64_le(b, 8464, w22_gs_audit_all_bins_135d20_rd_u64_le(b, 8464) + 1) :
  let _fd = w22_gs_audit_all_bins_135d20_wr_u64_le(b, 8512, dfd) in
  let _dr = iterate(w22_gs_audit_all_bins_135d20_drain_chunk_step, 512, 0, b) in
  let rem = w22_gs_audit_all_bins_135d20_rd_u64_le(b, 8512) in
  let _cl = rem >= 0 ? sys_close(rem) : 0 in
  (_fd + _dr + _cl) >= 0 ? 0 : 1;

effect(openat, getdents64, read, close, mmap)
fn w22_gs_audit_all_bins_135d20_dfs_step(acc:int, i:int, b:int) -> int =
  w22_gs_audit_all_bins_135d20_rd_u64_le(b, 8448) == 0 ? acc : acc + w22_gs_audit_all_bins_135d20_scan_one_popped(b);

effect(openat, getdents64, read, write, close, mmap, exit_group)
fn w22_gs_audit_all_bins_135d20_emit_summary(b:int) -> int =
  let chk = w22_gs_audit_all_bins_135d20_rd_u64_le(b, 8456) in
  let fld = w22_gs_audit_all_bins_135d20_rd_u64_le(b, 8464) in
  let tot = w22_gs_audit_all_bins_135d20_rd_u64_le(b, 8472) in
  let mn = w22_gs_audit_all_bins_135d20_rd_u64_le(b, 8480) in
  let mx = w22_gs_audit_all_bins_135d20_rd_u64_le(b, 8488) in
  let ok = (chk > 0 && fld == 0) ? 1 : 0 in
  let w0 = sys_write(1, "{\"ok\":", 6) in
  let w1 = ok == 1 ? sys_write(1, "true,\"checked\":", 15) : sys_write(1, "false,\"checked\":", 16) in
  let w2 = sys_write_i64(1, chk) in
  let w3 = sys_write(1, ",\"failed\":", 10) in
  let w4 = sys_write_i64(1, fld) in
  let w5 = sys_write(1, ",\"minBytes\":", 12) in
  let w6 = sys_write_i64(1, mn) in
  let w7 = sys_write(1, ",\"maxBytes\":", 12) in
  let w8 = sys_write_i64(1, mx) in
  let w9 = sys_write(1, ",\"totalBytes\":", 14) in
  let wa = sys_write_i64(1, tot) in
  let wb = sys_write(1, "}\n", 2) in
  let _w = w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + wa + wb in
  sys_exit((ok == 1 && _w > 0) ? 0 : (_w >= 0 ? 1 : 1));

effect(openat, getdents64, read, write, close, mmap, exit_group)
fn run_dfs_and_emit(b:int) -> int =
  let _r = iterate(w22_gs_audit_all_bins_135d20_dfs_step, 4096, 0, b) in
  w22_gs_audit_all_bins_135d20_emit_summary(b + (_r & 0));

effect(mmap)
fn wr_s_src_gen(p:int) -> int =
  let _0 = buf_set_byte(p, 0, 115) in let _1 = buf_set_byte(p, 1, 114) in let _2 = buf_set_byte(p, 2, 99) in let _3 = buf_set_byte(p, 3, 47) in
  let _4 = buf_set_byte(p, 4, 103) in let _5 = buf_set_byte(p, 5, 101) in let _6 = buf_set_byte(p, 6, 110) in let _7 = buf_set_byte(p, 7, 101) in
  let _8 = buf_set_byte(p, 8, 114) in let _9 = buf_set_byte(p, 9, 97) in let _a = buf_set_byte(p, 10, 116) in let _b = buf_set_byte(p, 11, 101) in
  let _c = buf_set_byte(p, 12, 100) in let _d = buf_set_byte(p, 13, 0) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _a + _b + _c + _d) >= 0 ? 0 : 1;

effect(mmap)
fn wr_s_spg_bin(p:int) -> int =
  let _0 = buf_set_byte(p, 0, 115) in let _1 = buf_set_byte(p, 1, 101) in let _2 = buf_set_byte(p, 2, 108) in let _3 = buf_set_byte(p, 3, 102) in
  let _4 = buf_set_byte(p, 4, 104) in let _5 = buf_set_byte(p, 5, 111) in let _6 = buf_set_byte(p, 6, 115) in let _7 = buf_set_byte(p, 7, 116) in
  let _8 = buf_set_byte(p, 8, 45) in let _9 = buf_set_byte(p, 9, 112) in let _a = buf_set_byte(p, 10, 117) in let _b = buf_set_byte(p, 11, 114) in
  let _c = buf_set_byte(p, 12, 101) in let _d = buf_set_byte(p, 13, 45) in let _e = buf_set_byte(p, 14, 103) in let _f = buf_set_byte(p, 15, 115) in
  let _g = buf_set_byte(p, 16, 47) in let _h = buf_set_byte(p, 17, 98) in let _i = buf_set_byte(p, 18, 105) in let _j = buf_set_byte(p, 19, 110) in
  let _k = buf_set_byte(p, 20, 0) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _a + _b + _c + _d + _e + _f + _g + _h + _i + _j + _k) >= 0 ? 0 : 1;

effect(mmap)
fn w22_gs_audit_all_bins_135d20_wr_s_zlg(p:int) -> int =
  let _0 = buf_set_byte(p, 0, 115) in let _1 = buf_set_byte(p, 1, 99) in let _2 = buf_set_byte(p, 2, 114) in let _3 = buf_set_byte(p, 3, 105) in
  let _4 = buf_set_byte(p, 4, 112) in let _5 = buf_set_byte(p, 5, 116) in let _6 = buf_set_byte(p, 6, 115) in let _7 = buf_set_byte(p, 7, 47) in
  let _8 = buf_set_byte(p, 8, 122) in let _9 = buf_set_byte(p, 9, 101) in let _a = buf_set_byte(p, 10, 114) in let _b = buf_set_byte(p, 11, 111) in
  let _c = buf_set_byte(p, 12, 45) in let _d = buf_set_byte(p, 13, 108) in let _e = buf_set_byte(p, 14, 105) in let _f = buf_set_byte(p, 15, 98) in
  let _g = buf_set_byte(p, 16, 99) in let _h = buf_set_byte(p, 17, 45) in let _i = buf_set_byte(p, 18, 103) in let _j = buf_set_byte(p, 19, 101) in
  let _k = buf_set_byte(p, 20, 110) in let _l = buf_set_byte(p, 21, 101) in let _m = buf_set_byte(p, 22, 114) in let _n = buf_set_byte(p, 23, 97) in
  let _o = buf_set_byte(p, 24, 116) in let _p = buf_set_byte(p, 25, 111) in let _q = buf_set_byte(p, 26, 114) in let _r = buf_set_byte(p, 27, 115) in
  let _s = buf_set_byte(p, 28, 0) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _a + _b + _c + _d + _e + _f + _g + _h + _i + _j + _k + _l + _m + _n + _o + _p + _q + _r + _s) >= 0 ? 0 : 1;

effect(openat, getdents64, read, write, close, mmap, exit_group)
fn w22_gs_audit_all_bins_135d20_run_root(b:int, root:int) -> int =
  let _z0 = w22_gs_audit_all_bins_135d20_wr_u64_le(b, 8448, 0) in
  let _z1 = w22_gs_audit_all_bins_135d20_wr_u64_le(b, 8456, 0) in
  let _z2 = w22_gs_audit_all_bins_135d20_wr_u64_le(b, 8464, 0) in
  let _z3 = w22_gs_audit_all_bins_135d20_wr_u64_le(b, 8472, 0) in
  let _z4 = w22_gs_audit_all_bins_135d20_wr_u64_le(b, 8480, 0) in
  let _z5 = w22_gs_audit_all_bins_135d20_wr_u64_le(b, 8488, 0) in
  let _s0 = wr_s_src_gen(b + 27648) in
  let j0 = w22_gs_audit_all_bins_135d20_join_into(b + 25600, root, b + 27648) in
  let p0 = j0 >= 0 ? w22_gs_audit_all_bins_135d20_push_stack(b, b + 25600) : 0 in
  let _s1 = wr_s_spg_bin(b + 27648) in
  let j1 = w22_gs_audit_all_bins_135d20_join_into(b + 25600, root, b + 27648) in
  let p1 = j1 >= 0 ? w22_gs_audit_all_bins_135d20_push_stack(b, b + 25600) : 0 in
  let _s2 = w22_gs_audit_all_bins_135d20_wr_s_zlg(b + 27648) in
  let j2 = w22_gs_audit_all_bins_135d20_join_into(b + 25600, root, b + 27648) in
  let p2 = j2 >= 0 ? w22_gs_audit_all_bins_135d20_push_stack(b, b + 25600) : 0 in
  run_dfs_and_emit(b + ((_z0 + _z1 + _z2 + _z3 + _z4 + _z5 + _s0 + _s1 + _s2 + p0 + p1 + p2) & 0));

effect(openat, getdents64, read, write, close, mmap, exit_group)
fn run_single_dir(b:int, dir:int) -> int =
  let _z0 = w22_gs_audit_all_bins_135d20_wr_u64_le(b, 8448, 0) in
  let _z1 = w22_gs_audit_all_bins_135d20_wr_u64_le(b, 8456, 0) in
  let _z2 = w22_gs_audit_all_bins_135d20_wr_u64_le(b, 8464, 0) in
  let _z3 = w22_gs_audit_all_bins_135d20_wr_u64_le(b, 8472, 0) in
  let _z4 = w22_gs_audit_all_bins_135d20_wr_u64_le(b, 8480, 0) in
  let _z5 = w22_gs_audit_all_bins_135d20_wr_u64_le(b, 8488, 0) in
  let p0 = w22_gs_audit_all_bins_135d20_push_stack(b, dir) in
  run_dfs_and_emit(b + ((_z0 + _z1 + _z2 + _z3 + _z4 + _z5 + p0) & 0));

effect(openat, read, write, close, mmap, exit_group)
fn w22_gs_audit_all_bins_135d20_do_check_elf_cli(b:int, path:int) -> int =
  let rc = w22_gs_audit_all_bins_135d20_check_elf64_path(b, path) in
  rc != 0 ? sys_exit(1) :
  let sz = w22_gs_audit_all_bins_135d20_rd_u64_le(b, 8544) in
  let ph = w22_gs_audit_all_bins_135d20_rd_u64_le(b, 8552) in
  let w0 = sys_write(1, "{\"ok\":true,\"bytes\":", 19) in
  let w1 = sys_write_i64(1, sz) in
  let w2 = sys_write(1, ",\"pt_load\":", 11) in
  let w3 = sys_write_i64(1, ph & 65535) in
  let w4 = sys_write(1, ",\"pt_interp\":", 13) in
  let w5 = sys_write_i64(1, (ph >> 16) & 65535) in
  let w6 = sys_write(1, ",\"pt_dynamic\":", 14) in
  let w7 = sys_write_i64(1, (ph >> 32) & 65535) in
  let w8 = sys_write(1, "}\n", 2) in
  sys_exit((w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8) > 0 ? 0 : 1);

fn w22_gs_audit_all_bins_135d20_is_flag_r(p:int) -> int =
  (buf_byte(p, 0) == 45 && buf_byte(p, 1) == 45 && buf_byte(p, 2) == 114 && buf_byte(p, 3) == 111 && buf_byte(p, 4) == 111 && buf_byte(p, 5) == 116 && buf_byte(p, 6) == 0) ? 1 : 0;

fn w22_gs_audit_all_bins_135d20_is_flag_d(p:int) -> int =
  (buf_byte(p, 0) == 45 && buf_byte(p, 1) == 45 && buf_byte(p, 2) == 100 && buf_byte(p, 3) == 105 && buf_byte(p, 4) == 114 && buf_byte(p, 5) == 0) ? 1 : 0;

fn w22_gs_audit_all_bins_135d20_is_flag_c(p:int) -> int =
  (buf_byte(p, 0) == 45 && buf_byte(p, 1) == 45 && buf_byte(p, 2) == 99 && buf_byte(p, 3) == 104 && buf_byte(p, 4) == 101 && buf_byte(p, 5) == 99 && buf_byte(p, 6) == 107 && buf_byte(p, 7) == 45 && buf_byte(p, 8) == 101 && buf_byte(p, 9) == 108 && buf_byte(p, 10) == 102 && buf_byte(p, 11) == 0) ? 1 : 0;

effect(openat, getdents64, read, write, close, mmap, exit_group)
fn w22_gs_audit_all_bins_135d20_run_dot(b:int) -> int =
  let _0 = buf_set_byte(b + 28160, 0, 46) in
  let _1 = buf_set_byte(b + 28160, 1, 0) in
  w22_gs_audit_all_bins_135d20_run_root(b + ((_0 + _1) & 0), b + 28160);

effect(openat, getdents64, read, write, close, mmap, exit_group)
fn main(x:int) -> int =
  let b = sys_mmap_rw(1048576) in
  let ac = cli_argc() in
  ac == 1 ? w22_gs_audit_all_bins_135d20_run_dot(b) :
  ac == 3 && w22_gs_audit_all_bins_135d20_is_flag_r(cli_argv_ptr(1)) == 1 ? w22_gs_audit_all_bins_135d20_run_root(b, cli_argv_ptr(2)) :
  ac == 3 && w22_gs_audit_all_bins_135d20_is_flag_d(cli_argv_ptr(1)) == 1 ? run_single_dir(b, cli_argv_ptr(2)) :
  ac == 3 && w22_gs_audit_all_bins_135d20_is_flag_c(cli_argv_ptr(1)) == 1 ? w22_gs_audit_all_bins_135d20_do_check_elf_cli(b, cli_argv_ptr(2)) :
  sys_exit(2);
