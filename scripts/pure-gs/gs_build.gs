// scripts/pure-gs/gs_build.gs — Zero-libc pure-GS .o32 CAS build fast-path dispatcher.
// Replaces legacy execve wrapper for retired scripts/gs-selfhost-compile.sh.
// Requires: --dep selfhost-pure-gs/src-clusters/shared_sha256_pure.gs --cli --regions 0 --scalars 0
// Usage: gs_build.elf <entry.gs> <out.elf> <cas_dir_shared> <gs_chunk_cache.elf>
// Returns 200 on miss/ineligible (safe fallback to scripts/gs); otherwise execve's gs_chunk_cache.elf link.

effect(mmap)
fn gb_cstr_step(acc:int, i:int, p:int) -> int =
  acc != 512 ? acc : (buf_byte(p, i) == 0 ? i : 512);

effect(mmap)
fn gb_cstr_len(p:int) -> int =
  p <= 0 ? 0 : iterate(gb_cstr_step, 512, 512, p);

effect(mmap)
fn gb_copy_step(dst:int, i:int, src:int) -> int =
  let _w = buf_set_byte(dst, i, buf_byte(src, i)) in
  dst + (_w & 0);

effect(mmap)
fn gb_copy(dst:int, src:int, n:int) -> int =
  n <= 0 ? dst : iterate(gb_copy_step, n, dst, src);

effect(mmap)
fn gb_match_at(b:int, o:int, n:int, c0:int, c1:int, c2:int, c3:int) -> int =
  o + 4 > n ? 0 :
  (buf_byte(b, o) == c0 && buf_byte(b, o + 1) == c1 &&
   buf_byte(b, o + 2) == c2 && buf_byte(b, o + 3) == c3) ? 1 : 0;

// Fast conservative eligibility scan: reject '"', 'effect', 'import', 'sys_', 'match', 'requires'.
effect(mmap)
fn gb_scan_step(acc:int, i:int, ctx:int) -> int =
  acc != 0 ? acc :
  let b = buf_u64(ctx, 0) in
  let n = buf_u64(ctx, 8) in
  let c = buf_byte(b, i) in
  c == 34 ? 1 :
  (c == 101 && gb_match_at(b, i, n, 101, 102, 102, 101) == 1) ? 1 :
  (c == 105 && gb_match_at(b, i, n, 105, 109, 112, 111) == 1) ? 1 :
  (c == 115 && gb_match_at(b, i, n, 115, 121, 115, 95) == 1) ? 1 :
  (c == 109 && gb_match_at(b, i, n, 109, 97, 116, 99) == 1) ? 1 :
  (c == 114 && gb_match_at(b, i, n, 114, 101, 113, 117) == 1) ? 1 :
  0;

// Constant-time byte compare: returns 0 if equal, non-zero otherwise.
effect(mmap)
fn gb_cteq_step(acc:int, i:int, ctx:int) -> int =
  let a = buf_u64(ctx, 0) in
  let b = buf_u64(ctx, 8) in
  acc | (buf_byte(a, i) ^ buf_byte(b, i));

effect(mmap)
fn gb_write_last_key_suffix(p:int, base:int) -> int =
  let _0 = buf_set_byte(p, base + 0, 47) in
  let _1 = buf_set_byte(p, base + 1, 46) in
  let _2 = buf_set_byte(p, base + 2, 108) in
  let _3 = buf_set_byte(p, base + 3, 97) in
  let _4 = buf_set_byte(p, base + 4, 115) in
  let _5 = buf_set_byte(p, base + 5, 116) in
  let _6 = buf_set_byte(p, base + 6, 95) in
  let _7 = buf_set_byte(p, base + 7, 107) in
  let _8 = buf_set_byte(p, base + 8, 101) in
  let _9 = buf_set_byte(p, base + 9, 121) in
  let _10 = buf_set_byte(p, base + 10, 0) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10) & 0;

effect(mmap)
fn gb_write_man_suffix(p:int, base:int) -> int =
  let _0 = buf_set_byte(p, base + 0, 47) in
  let _1 = buf_set_byte(p, base + 1, 115) in
  let _2 = buf_set_byte(p, base + 2, 101) in
  let _3 = buf_set_byte(p, base + 3, 99) in
  let _4 = buf_set_byte(p, base + 4, 47) in
  let _5 = buf_set_byte(p, base + 5, 109) in
  let _6 = buf_set_byte(p, base + 6, 97) in
  let _7 = buf_set_byte(p, base + 7, 110) in
  let _8 = buf_set_byte(p, base + 8, 105) in
  let _9 = buf_set_byte(p, base + 9, 102) in
  let _10 = buf_set_byte(p, base + 10, 101) in
  let _11 = buf_set_byte(p, base + 11, 115) in
  let _12 = buf_set_byte(p, base + 12, 116) in
  let _13 = buf_set_byte(p, base + 13, 46) in
  let _14 = buf_set_byte(p, base + 14, 111) in
  let _15 = buf_set_byte(p, base + 15, 51) in
  let _16 = buf_set_byte(p, base + 16, 50) in
  let _17 = buf_set_byte(p, base + 17, 0) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15 + _16 + _17) & 0;

effect(openat, read, close, mmap, proc, exit_group)
fn main(argc_dummy:int) -> int =
  let argc = cli_argc() in
  argc != 5 ? sys_exit(200) :
  let entry_p = cli_argv_ptr(1) in
  let out_p = cli_argv_ptr(2) in
  let cdir_p = cli_argv_ptr(3) in
  let cc_p = cli_argv_ptr(4) in
  let cdir_len = gb_cstr_len(cdir_p) in
  (cdir_len <= 0 || cdir_len >= 480) ? sys_exit(200) :
  let mem = sys_mmap_rw(262144) in
  mem <= 0 ? sys_exit(200) :
  let ebuf = mem + 6144 in
  let fd_e = sys_openat(0 - 100, entry_p, 131072, 0) in
  fd_e < 0 ? sys_exit(200) :
  let elen = sys_read(fd_e, ebuf, 131072) in
  let _ce = sys_close(fd_e) in
  (elen <= 0 || elen >= 131072) ? sys_exit(200 + (_ce & 0)) :
  let sctx = mem + 0 in
  let _s0 = buf_set_u64(mem + 5900, 0, ebuf) in
  let _s1 = buf_set_u64(mem + 5900, 8, elen) in
  let bad = iterate(gb_scan_step, elen, 0, mem + 5900 + ((_s0 + _s1) & 0)) in
  bad != 0 ? sys_exit(200) :
  let _hi = s256_init(sctx) in
  let _hu = s256_update(sctx + (_hi & 0), ebuf, elen) in
  let _hf = s256_final_hex(sctx + (_hu & 0)) in
  let hex_p = sctx + 240 + (_hf & 0) in
  // Build <cdir>/.last_key
  let kpath = mem + 4096 in
  let _kc = gb_copy(kpath, cdir_p, cdir_len) in
  let _ks = gb_write_last_key_suffix(_kc, cdir_len) in
  let fd_k = sys_openat(0 - 100, kpath + (_ks & 0), 131072, 0) in
  fd_k < 0 ? sys_exit(200) :
  let kbuf = mem + 5120 in
  let klen = sys_read(fd_k, kbuf, 128) in
  let _ck = sys_close(fd_k) in
  (klen != 66 && klen != 67) ? sys_exit(200 + (_ck & 0)) :
  (klen == 67 && buf_byte(kbuf, 66) != 10) ? sys_exit(200) :
  (buf_byte(kbuf, 64) != 124 || buf_byte(kbuf, 65) != 124) ? sys_exit(200) :
  let _c0 = buf_set_u64(mem + 5920, 0, hex_p) in
  let _c1 = buf_set_u64(mem + 5920, 8, kbuf) in
  let diff = iterate(gb_cteq_step, 64, 0, mem + 5920 + ((_c0 + _c1) & 0)) in
  diff != 0 ? sys_exit(200) :
  // Check <cdir>/sec/manifest.o32 exists
  let mpath = mem + 4608 in
  let _mc = gb_copy(mpath, cdir_p, cdir_len) in
  let _ms = gb_write_man_suffix(_mc, cdir_len) in
  let fd_m = sys_openat(0 - 100, mpath + (_ms & 0), 131072, 0) in
  fd_m < 0 ? sys_exit(200) :
  let _cm = sys_close(fd_m) in
  // Direct execve: <cc_p> link <cdir_p> <mpath> <out_p>
  let lstr = mem + 5376 in
  let _l =
    buf_set_byte(lstr, 0, 108) + buf_set_byte(lstr, 1, 105) +
    buf_set_byte(lstr, 2, 110) + buf_set_byte(lstr, 3, 107) +
    buf_set_byte(lstr, 4, 0) in
  let av = mem + 5632 in
  let ep = mem + 5760 in
  let _a =
    buf_set_u64(av, 0, cc_p) +
    buf_set_u64(av, 8, lstr) +
    buf_set_u64(av, 16, cdir_p) +
    buf_set_u64(av, 24, mpath) +
    buf_set_u64(av, 32, out_p) +
    buf_set_u64(av, 40, 0) +
    buf_set_u64(ep, 0, 0) in
  let _ex = sys_execve(cc_p + ((_cm + _l + _a) & 0), av, ep) in
  sys_exit(200 + (_ex & 0));
