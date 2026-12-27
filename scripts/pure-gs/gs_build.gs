import "selfhost-pure-gs/src-clusters/shared_sha256_pure.gs"
// scripts/pure-gs/gs_build.gs — Zero-libc pure-GS .o32 CAS build fast-path dispatcher.
// Supports single-file AND multi-module local `import` projects with composite SHA-256 key
// matching scripts/gs: sha256("<h_entry>  <entry>\n<h_d1>  <d1>\n...")|<d1> <d2>...|
// Requires: --dep selfhost-pure-gs/src-clusters/shared_sha256_pure.gs --cli --regions 0 --scalars 0
// Usage: gs_build.elf <entry.gs> <out.elf> <cas_dir_shared> [gs_chunk_cache.elf]
// Resolves O_NOFOLLOW-safe CAS linker: arg4 -> .gs-cache/cas/gs_chunk_cache.elf -> /usr/local/libexec/gs/gs_chunk_cache.elf
// Returns 200 on miss/ineligible (safe fallback to scripts/gs); otherwise execve's gs_chunk_cache.elf link.
//
// Arena layout from mem = sys_mmap_rw(524288):
//   +0      : sctx (SHA-256 context; final 64 hex at +240)
//   +1024   : sctx2 (outer composite SHA-256 context; final 64 hex at +1264)
//   +2048   : state u64[] (0=err, 8=dep_cnt, 16=dir_len, 24=line_pos, 32=deps_str_len, 40=comp_len, 48=ebuf_len, 56=entry_p, 64=entry_len, 72=dbuf_len, 80=mem)
//   +4096   : key_path (512)
//   +4608   : man_path (512)
//   +5120   : key_buf (4096)
//   +9216   : exp_key (4096)
//   +13312  : deps_str (2048)
//   +15360  : comp_buf (16384)
//   +31744  : dir_buf (512)
//   +32256  : dep_path (512)
//   +32768  : line_mod (512)
//   +33280  : lstr (16)
//   +33312  : av (64), ep (16)
//   +33536  : scan_ctx (32), cteq_ctx (32)
//   +36864  : entry_buf (131072)
//   +167936 : dep_buf (131072)
//   +299008 : seen_deps (16 * 512 = 8192)

effect(mmap)
/// Scan C-string step.
fn gb_cstr_step(acc:int, i:int, p:int) -> int =
  acc != 512 ? acc : (buf_byte(p, i) == 0 ? i : 512);

effect(mmap)
/// Return C-string length.
fn gb_cstr_len(p:int) -> int =
  p <= 0 ? 0 : iterate(gb_cstr_step, 512, 512, p);

effect(mmap)
/// Copy byte step.
fn gb_copy_step(dst:int, i:int, src:int) -> int =
  let _w = buf_set_byte(dst, i, buf_byte(src, i)) in
  dst + (_w & 0);

effect(mmap)
effect(mmap)
/// Copy 8-byte word step.
fn gb_copy_u64_step(dst:int, i:int, src:int) -> int =
  let o = i * 8 in
  let _w = buf_set_u64(dst, o, buf_u64(src, o)) in
  dst + (_w & 0);

effect(mmap)
/// Copy byte slice with 8-byte fast path.
fn gb_copy(dst:int, src:int, n:int) -> int =
  n <= 0 ? dst :
  let q = n / 8 in
  let tail_off = q * 8 in
  let rem = n - tail_off in
  let _w = q > 0 ? iterate(gb_copy_u64_step, q, dst, src) : dst in
  let _t = rem > 0 ? iterate(gb_copy_step, rem, dst + tail_off + (_w & 0), src + tail_off) : dst in
  dst + (_t & 0);

effect(mmap)
/// Match literal bytes at offset.
fn gb_match_at(b:int, o:int, n:int, c0:int, c1:int, c2:int, c3:int) -> int =
  o + 4 > n ? 0 :
  (buf_byte(b, o) == c0 && buf_byte(b, o + 1) == c1 &&
   buf_byte(b, o + 2) == c2 && buf_byte(b, o + 3) == c3) ? 1 : 0;

// Conservative scan: reject 'sys_', 'match', 'requires' (allows 'effect' and strings).
effect(mmap)
/// Check whether an 8-byte word contains any byte matching repeated byte pattern rep.
fn gb_has_byte8(w:int, rep:int) -> int =
  let x = w ^ rep in
  let ones = 72340172838076673 in
  let hib = ones << 7 in
  (((x - ones) & (x ^ (0 - 1)) & hib) != 0) ? 1 : 0;

effect(mmap)
/// Check a single buffer offset for a forbidden keyword prefix.
fn gb_scan_at(b:int, i:int, n:int, allow_imp:int) -> int =
  let c = buf_byte(b, i) in
  (allow_imp == 0 && c == 105 && gb_match_at(b, i, n, 105, 109, 112, 111) == 1) ? 1 :
  (c == 115 && gb_match_at(b, i, n, 115, 121, 115, 95) == 1) ? 1 :
  (c == 109 && gb_match_at(b, i, n, 109, 97, 116, 99) == 1) ? 1 :
  (c == 114 && gb_match_at(b, i, n, 114, 101, 113, 117) == 1) ? 1 :
  0;

effect(mmap)
/// Scan source line step.
fn gb_scan_step(acc:int, i:int, ctx:int) -> int =
  acc != 0 ? acc :
  gb_scan_at(buf_u64(ctx, 0), i, buf_u64(ctx, 8), buf_u64(ctx, 16));

effect(mmap)
/// Scan an 8-byte source word using SWAR byte prefiltering before exact checks.
fn gb_scan_step8(acc:int, i:int, ctx:int) -> int =
  acc != 0 ? acc :
  let b = buf_u64(ctx, 0) in
  let n = buf_u64(ctx, 8) in
  let allow_imp = buf_u64(ctx, 16) in
  let o = i * 8 in
  let w = buf_u64(b, o) in
  let ones = 72340172838076673 in
  let hit =
    gb_has_byte8(w, ones * 115) |
    gb_has_byte8(w, ones * 109) |
    gb_has_byte8(w, ones * 114) |
    (allow_imp == 0 ? gb_has_byte8(w, ones * 105) : 0) in
  hit == 0 ? 0 :
  (gb_scan_at(b, o, n, allow_imp) != 0 ||
   gb_scan_at(b, o + 1, n, allow_imp) != 0 ||
   gb_scan_at(b, o + 2, n, allow_imp) != 0 ||
   gb_scan_at(b, o + 3, n, allow_imp) != 0 ||
   gb_scan_at(b, o + 4, n, allow_imp) != 0 ||
   gb_scan_at(b, o + 5, n, allow_imp) != 0 ||
   gb_scan_at(b, o + 6, n, allow_imp) != 0 ||
   gb_scan_at(b, o + 7, n, allow_imp) != 0) ? 1 : 0;

effect(mmap)
/// Scan buffer [0, n) for forbidden prefixes with length-guarded 8-byte SWAR fast-skip and tail.
fn gb_scan_buf(ctx:int, n:int) -> int =
  let q = n / 8 in
  let r0 = q > 0 ? iterate(gb_scan_step8, q, 0, ctx) : 0 in
  r0 != 0 ? 1 :
  let tail_off = q * 8 in
  let rem = n - tail_off in
  let b = buf_u64(ctx, 0) in
  let allow_imp = buf_u64(ctx, 16) in
  rem <= 0 ? 0 :
  ((rem > 0 && gb_scan_at(b, tail_off, n, allow_imp) != 0) ||
   (rem > 1 && gb_scan_at(b, tail_off + 1, n, allow_imp) != 0) ||
   (rem > 2 && gb_scan_at(b, tail_off + 2, n, allow_imp) != 0) ||
   (rem > 3 && gb_scan_at(b, tail_off + 3, n, allow_imp) != 0) ||
   (rem > 4 && gb_scan_at(b, tail_off + 4, n, allow_imp) != 0) ||
   (rem > 5 && gb_scan_at(b, tail_off + 5, n, allow_imp) != 0) ||
   (rem > 6 && gb_scan_at(b, tail_off + 6, n, allow_imp) != 0)) ? 1 : 0;

effect(mmap)
/// Constant-time byte compare step.
fn gb_cteq_step(acc:int, i:int, ctx:int) -> int =
  let a = buf_u64(ctx, 0) in
  let b = buf_u64(ctx, 8) in
  acc | (buf_byte(a, i) ^ buf_byte(b, i));

effect(mmap)
/// Find last slash step.
fn gb_last_slash_step(acc:int, i:int, ctx:int) -> int =
  let p = buf_u64(ctx, 0) in
  buf_byte(p, i) == 47 ? i : acc;

effect(mmap)
/// Write .last_key suffix.
fn gb_write_last_key_suffix(p:int, base:int) -> int =
  let _w =
    buf_set_byte(p, base + 0, 47) + buf_set_byte(p, base + 1, 46) +
    buf_set_byte(p, base + 2, 108) + buf_set_byte(p, base + 3, 97) +
    buf_set_byte(p, base + 4, 115) + buf_set_byte(p, base + 5, 116) +
    buf_set_byte(p, base + 6, 95) + buf_set_byte(p, base + 7, 107) +
    buf_set_byte(p, base + 8, 101) + buf_set_byte(p, base + 9, 121) +
    buf_set_byte(p, base + 10, 0) in
  _w & 0;

effect(mmap)
/// Write manifest suffix.
fn gb_write_man_suffix(p:int, base:int) -> int =
  let _w =
    buf_set_byte(p, base + 0, 47) + buf_set_byte(p, base + 1, 115) +
    buf_set_byte(p, base + 2, 101) + buf_set_byte(p, base + 3, 99) +
    buf_set_byte(p, base + 4, 47) + buf_set_byte(p, base + 5, 109) +
    buf_set_byte(p, base + 6, 97) + buf_set_byte(p, base + 7, 110) +
    buf_set_byte(p, base + 8, 105) + buf_set_byte(p, base + 9, 102) +
    buf_set_byte(p, base + 10, 101) + buf_set_byte(p, base + 11, 115) +
    buf_set_byte(p, base + 12, 116) + buf_set_byte(p, base + 13, 46) +
    buf_set_byte(p, base + 14, 111) + buf_set_byte(p, base + 15, 51) +
    buf_set_byte(p, base + 16, 50) + buf_set_byte(p, base + 17, 0) in
  _w & 0;

effect(mmap)
/// Compute SHA-256 hash of buffer.
fn gb_hash_buf(sctx:int, data:int, n:int) -> int =
  let _hi = s256_init(sctx) in
  let _hu = s256_update(sctx + (_hi & 0), data, n) in
  let _hf = s256_final_hex(sctx + (_hu & 0)) in
  sctx + 240 + (_hf & 0);

// Append "<64-hex>  <path>\n" to comp_buf at offset comp_len; returns new comp_len.
effect(mmap)
/// Append component to composite key.
fn gb_comp_append(mem:int, hex_p:int, path_p:int, path_len:int) -> int =
  let st = mem + 2048 in
  let cl = buf_u64(st, 40) in
  (cl + 67 + path_len >= 16380) ? (let _e = buf_set_u64(st, 0, 1) in cl + (_e & 0)) :
  let cb = mem + 15360 + cl in
  let _h = gb_copy(cb, hex_p, 64) in
  let _s1 = buf_set_byte(cb, 64, 32) + buf_set_byte(cb, 65, 32) in
  let _p = gb_copy(cb + 66, path_p, path_len) in
  let _nl = buf_set_byte(cb, 66 + path_len, 10) in
  let ncl = cl + 67 + path_len in
  let _w = buf_set_u64(st, 40, ncl + ((_h + _s1 + _p + _nl) & 0)) in
  ncl + (_w & 0);

// Advance past end of current line in ebuf; returns index of '\n' (or elen).
effect(mmap)
/// Find end-of-line step.
fn gb_eol_step(pos:int, _i:int, st:int) -> int =
  let elen = buf_u64(st, 48) in
  let ebuf = buf_u64(st, 80) + 36864 in
  pos >= elen ? pos : (buf_byte(ebuf, pos) == 10 ? pos : pos + 1);

effect(mmap)
/// Skip whitespace step.
fn gb_skip_ws_step(pos:int, _i:int, st:int) -> int =
  let elen = buf_u64(st, 48) in
  let ebuf = buf_u64(st, 80) + 36864 in
  pos >= elen ? pos :
  let c = buf_byte(ebuf, pos) in
  (c == 32 || c == 9) ? pos + 1 : pos;

// Copy module name until ';', ' ', '\t', '\r', '\n', or EOF.
effect(mmap)
/// Parse module import path step.
fn gb_mod_step(mlen:int, i:int, st:int) -> int =
  let pos = buf_u64(st, 24) + i in
  let elen = buf_u64(st, 48) in
  let mem = buf_u64(st, 80) in
  (mlen < 0 || pos >= elen || i >= 480) ? mlen :
  let c = buf_byte(mem + 36864, pos) in
  (c == 59 || c == 32 || c == 9 || c == 13 || c == 10) ? (0 - 1 - mlen) :
  let _w = buf_set_byte(mem + 32768, mlen, c) in
  mlen + 1 + (_w & 0);

effect(mmap)
/// Reject parent-dir traversal step.
fn gb_has_dotdot_step(acc:int, i:int, ctx:int) -> int =
  let p = buf_u64(ctx, 0) in
  let n = buf_u64(ctx, 8) in
  (i + 1 < n && buf_byte(p, i) == 46 && buf_byte(p, i + 1) == 46) ? 1 : acc;

effect(mmap)
/// Match seen dependency entry.
fn gb_seen_match(mem:int, idx:int, dep_p:int, dep_len:int) -> int =
  let sp = mem + 299008 + idx * 512 in
  let sl = gb_cstr_len(sp) in
  sl != dep_len ? 0 :
  let _c0 = buf_set_u64(mem + 33568, 0, sp) in
  let _c1 = buf_set_u64(mem + 33568, 8, dep_p) in
  iterate(gb_cteq_step, dep_len, 0, mem + 33568 + ((_c0 + _c1) & 0)) == 0 ? 1 : 0;

effect(mmap)
/// Scan seen dependency table step.
fn gb_seen_any_step(acc:int, i:int, ctx:int) -> int =
  acc != 0 ? acc :
  let mem = buf_u64(ctx, 0) in
  let dp = buf_u64(ctx, 8) in
  let dl = buf_u64(ctx, 16) in
  gb_seen_match(mem, i, dp, dl);

effect(mmap, openat, read, close)
/// Resolve and hash local import dep.
fn gb_process_dep(mem:int, mlen:int) -> int =
  let st = mem + 2048 in
  let mod_p = mem + 32768 in
  let _d0 = buf_set_u64(mem + 33536, 0, mod_p) in
  let _d1 = buf_set_u64(mem + 33536, 8, mlen) in
  (mlen <= 0 || iterate(gb_has_dotdot_step, mlen, 0, mem + 33536 + ((_d0 + _d1) & 0)) != 0) ?
    1 :
  let has_gs = (mlen >= 3 && buf_byte(mod_p, mlen - 3) == 46 && buf_byte(mod_p, mlen - 2) == 103 && buf_byte(mod_p, mlen - 1) == 115) ? 1 : 0 in
  let rel_len = has_gs == 1 ? mlen : (
    let _g = buf_set_byte(mod_p, mlen, 46) + buf_set_byte(mod_p, mlen + 1, 103) + buf_set_byte(mod_p, mlen + 2, 115) in
    mlen + 3 + (_g & 0)
  ) in
  let dir_len = buf_u64(st, 16) in
  let dp = mem + 32256 in
  (dir_len + 1 + rel_len >= 500) ? 1 :
  let _dc = gb_copy(dp, mem + 31744, dir_len) in
  let _ds = buf_set_byte(dp, dir_len, 47) in
  let _dr = gb_copy(dp + dir_len + 1, mod_p, rel_len) in
  let dep_len = dir_len + 1 + rel_len in
  let _dn = buf_set_byte(dp, dep_len, 0) in
  let dcnt = buf_u64(st, 8) in
  let _sc = buf_set_u64(mem + 33536, 0, mem) + buf_set_u64(mem + 33536, 8, dp) + buf_set_u64(mem + 33536, 16, dep_len) in
  let dup = dcnt > 0 ? iterate(gb_seen_any_step, dcnt, 0, mem + 33536 + ((_dc + _ds + _dr + _dn + _sc) & 0)) : 0 in
  dup != 0 ? 0 :
  dcnt >= 16 ? 1 :
  let fd = sys_openat(0 - 100, dp, 131072, 0) in
  fd < 0 ? 1 :
  let dbuf = mem + 167936 in
  let dlen = sys_read(fd, dbuf, 131072) in
  let _cd = sys_close(fd) in
  (dlen <= 0 || dlen >= 131072) ? (1 + (_cd & 0)) :
  let _s0 = buf_set_u64(mem + 33536, 0, dbuf) + buf_set_u64(mem + 33536, 8, dlen) + buf_set_u64(mem + 33536, 16, 0) in
  let bad = gb_scan_buf(mem + 33536 + (_s0 & 0), dlen) in
  bad != 0 ? 1 :
  let _sv = gb_copy(mem + 299008 + dcnt * 512, dp, dep_len + 1) in
  let _nd = buf_set_u64(st, 8, dcnt + 1 + (_sv & 0)) in
  let dsl = buf_u64(st, 32) in
  (dsl + 1 + dep_len >= 2040) ? 1 :
  let _sp = dsl > 0 ? buf_set_byte(mem + 13312, dsl, 32) : 0 in
  let dsl1 = dsl > 0 ? dsl + 1 : dsl in
  let _da = gb_copy(mem + 13312 + dsl1, dp, dep_len) in
  let _dw = buf_set_u64(st, 32, dsl1 + dep_len + ((_nd + _sp + _da) & 0)) in
  let dhex = gb_hash_buf(mem + 0, dbuf, dlen) in
  (gb_comp_append(mem, dhex, dp, dep_len) & 0) + (_dw & 0);

effect(mmap, openat, read, close)
/// Parse import directive line step.
fn gb_parse_line_step(pos:int, _i:int, st:int) -> int =
  let mem = buf_u64(st, 80) in
  let elen = buf_u64(st, 48) in
  (buf_u64(st, 0) != 0 || pos >= elen) ? elen :
  let ebuf = mem + 36864 in
  let is_imp = (pos + 7 <= elen &&
    buf_byte(ebuf, pos) == 105 && buf_byte(ebuf, pos + 1) == 109 &&
    buf_byte(ebuf, pos + 2) == 112 && buf_byte(ebuf, pos + 3) == 111 &&
    buf_byte(ebuf, pos + 4) == 114 && buf_byte(ebuf, pos + 5) == 116 &&
    (buf_byte(ebuf, pos + 6) == 32 || buf_byte(ebuf, pos + 6) == 9)) ? 1 : 0 in
  let _p = is_imp == 1 ? (
    let p1 = iterate(gb_skip_ws_step, 32, pos + 7, st) in
    let _wp = buf_set_u64(st, 24, p1) in
    let mraw = iterate(gb_mod_step, 480, 0 + (_wp & 0), st) in
    let mlen = mraw < 0 ? (0 - 1 - mraw) : mraw in
    let _rc = gb_process_dep(mem, mlen) in
    _rc != 0 ? buf_set_u64(st, 0, 1) : 0
  ) : 0 in
  let eol = iterate(gb_eol_step, 1024, pos, st + (_p & 0)) in
  eol < elen ? eol + 1 : elen;


/// Gb exists nofollow (p) -> int.
effect(openat, close) fn gb_exists_nofollow(p:int) -> int =
  p == 0 ? 0 :
  let fd = sys_openat(0 - 100, p, 131072, 0) in
  fd >= 0 ? (let _c = sys_close(fd) in 1 + (_c & 0)) : 0;

/// Gb w repo cc (d) -> int.
effect(mmap) fn gb_w_repo_cc(d:int) -> int =
  let _q = (buf_set_u64(d, 0, 7521962881231054638) + buf_set_u64(d, 8, 8315667409564544869) + buf_set_u64(d, 16, 7160560054702728031) + buf_set_u64(d, 24, 7380385139297641313) + buf_set_byte(d, 32, 0)) & 0 in
  33 + _q;
/// Gb w sys cc (d) -> int.
effect(mmap) fn gb_w_sys_cc(d:int) -> int =
  let _q = (buf_set_u64(d, 0, 7165064483209180463) + buf_set_u64(d, 8, 8675448462125263969) + buf_set_u64(d, 16, 8315667409661813605) + buf_set_u64(d, 24, 7160560054702728031) + buf_set_u64(d, 32, 7380385139297641313) + buf_set_byte(d, 40, 0)) & 0 in
  41 + _q;

/// Gb resolve cc (mem, cc_arg) -> int.
effect(mmap, openat, close) fn gb_resolve_cc(mem:int, cc_arg:int) -> int =
  (cc_arg != 0 && gb_exists_nofollow(cc_arg) == 1) ? cc_arg :
  let _a = gb_w_repo_cc(mem + 34048) in
  let _b = gb_w_sys_cc(mem + 34304) in
  gb_exists_nofollow(mem + 34048 + ((_a + _b) & 0)) == 1 ? (mem + 34048) :
  gb_exists_nofollow(mem + 34304) == 1 ? (mem + 34304) : 0;

effect(openat, read, close, mmap, proc, exit_group)
/// Run zero-libc CAS build dispatcher.
fn main(argc_dummy:int) -> int =
  let argc = cli_argc() in
  (argc != 4 && argc != 5) ? sys_exit(200) :
  let entry_p = cli_argv_ptr(1) in
  let out_p = cli_argv_ptr(2) in
  let cdir_p = cli_argv_ptr(3) in
  let cc_arg = argc == 5 ? cli_argv_ptr(4) : 0 in
  let cdir_len = gb_cstr_len(cdir_p) in
  let entry_len = gb_cstr_len(entry_p) in
  (cdir_len <= 0 || cdir_len >= 480 || entry_len <= 0 || entry_len >= 480) ? sys_exit(200) :
  let mem = sys_mmap_rw(524288) in
  mem <= 0 ? sys_exit(200) :
  let ebuf = mem + 36864 in
  let fd_e = sys_openat(0 - 100, entry_p, 131072, 0) in
  fd_e < 0 ? sys_exit(200) :
  let elen = sys_read(fd_e, ebuf, 131072) in
  let _ce = sys_close(fd_e) in
  (elen <= 0 || elen >= 131072) ? sys_exit(200 + (_ce & 0)) :
  let _s0 = buf_set_u64(mem + 33536, 0, ebuf) + buf_set_u64(mem + 33536, 8, elen) + buf_set_u64(mem + 33536, 16, 1) in
  let bad = gb_scan_buf(mem + 33536 + (_s0 & 0), elen) in
  bad != 0 ? sys_exit(200) :
  let _ls = buf_set_u64(mem + 33536, 0, entry_p) in
  let slash = iterate(gb_last_slash_step, entry_len, 0 - 1, mem + 33536 + (_ls & 0)) in
  let dir_len = slash < 0 ? 1 : (slash == 0 ? 1 : slash) in
  let _dc = slash < 0 ? buf_set_byte(mem + 31744, 0, 46) : gb_copy(mem + 31744, entry_p, dir_len) in
  let _dn = buf_set_byte(mem + 31744, dir_len, 0) in
  let st = mem + 2048 in
  let _is =
    buf_set_u64(st, 0, 0) + buf_set_u64(st, 8, 0) + buf_set_u64(st, 16, dir_len) +
    buf_set_u64(st, 32, 0) + buf_set_u64(st, 40, 0) + buf_set_u64(st, 48, elen) +
    buf_set_u64(st, 56, entry_p) + buf_set_u64(st, 64, entry_len) + buf_set_u64(st, 80, mem) in
  let ehex = gb_hash_buf(mem + 0, ebuf, elen) in
  let _ca = gb_comp_append(mem, ehex, entry_p, entry_len) in
  let _pl = iterate(gb_parse_line_step, 512, 0 + ((_dc + _dn + _is + _ca) & 0), st) in
  buf_u64(st, 0) != 0 ? sys_exit(200 + (_pl & 0)) :
  let dcnt = buf_u64(st, 8) in
  let final_hex = dcnt > 0 ? gb_hash_buf(mem + 1024, mem + 15360, buf_u64(st, 40)) : (mem + 240) in
  let ek = mem + 9216 in
  let dsl = buf_u64(st, 32) in
  let _ek0 = gb_copy(ek, final_hex, 64) in
  let _ek1 = buf_set_byte(ek, 64, 124) in
  let _ek2 = gb_copy(ek + 65, mem + 13312, dsl) in
  let _ek3 = buf_set_byte(ek, 65 + dsl, 124) in
  let exp_len = 66 + dsl in
  let kpath = mem + 4096 in
  let _kc = gb_copy(kpath, cdir_p, cdir_len) in
  let _ks = gb_write_last_key_suffix(_kc, cdir_len) in
  let fd_k = sys_openat(0 - 100, kpath + ((_ek0 + _ek1 + _ek2 + _ek3 + _ks) & 0), 131072, 0) in
  fd_k < 0 ? sys_exit(200) :
  let kbuf = mem + 5120 in
  let klen = sys_read(fd_k, kbuf, 4096) in
  let _ck = sys_close(fd_k) in
  (klen != exp_len && klen != exp_len + 1) ? sys_exit(200 + (_ck & 0)) :
  (klen == exp_len + 1 && buf_byte(kbuf, exp_len) != 10) ? sys_exit(200) :
  let _c0 = buf_set_u64(mem + 33568, 0, ek) + buf_set_u64(mem + 33568, 8, kbuf) in
  let diff = iterate(gb_cteq_step, exp_len, 0, mem + 33568 + (_c0 & 0)) in
  diff != 0 ? sys_exit(200) :
  let mpath = mem + 4608 in
  let _mc = gb_copy(mpath, cdir_p, cdir_len) in
  let _ms = gb_write_man_suffix(_mc, cdir_len) in
  let fd_m = sys_openat(0 - 100, mpath + (_ms & 0), 131072, 0) in
  fd_m < 0 ? sys_exit(200) :
  let _cm = sys_close(fd_m) in
  let lstr = mem + 33280 in
  let _l =
    buf_set_byte(lstr, 0, 108) + buf_set_byte(lstr, 1, 105) +
    buf_set_byte(lstr, 2, 110) + buf_set_byte(lstr, 3, 107) +
    buf_set_byte(lstr, 4, 0) in
  let av = mem + 33312 in
  let ep = mem + 33376 in
  let cc_p = gb_resolve_cc(mem + (_cm & 0), cc_arg) in
  cc_p == 0 ? sys_exit(200) :
  let _a =
    buf_set_u64(av, 0, cc_p) + buf_set_u64(av, 8, lstr) +
    buf_set_u64(av, 16, cdir_p) + buf_set_u64(av, 24, mpath) +
    buf_set_u64(av, 32, out_p) + buf_set_u64(av, 40, 0) +
    buf_set_u64(ep, 0, 0) in
  let _ex = sys_execve(cc_p + ((_l + _a) & 0), av, ep) in
  sys_exit(200 + (_ex & 0));
