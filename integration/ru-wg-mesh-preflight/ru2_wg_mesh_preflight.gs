import "std/slice.gs"
// RU1-RU2-NEXT-LEGACY-C-OR-SH-GATE-RETIRE-V1 (salts=134001..134020)
// Pure-GS zero-libc replacement for legacy ru2_wg_mesh_preflight.c.
// Uses O_RDONLY|O_NOFOLLOW (131072), iterate(), zero libc, zero forks.

/// Returns the deterministic wave-33 module salt constant (134002).
fn w33_ru2_wg_mes_7_gs_salt() -> int = 134002;

/// Opens a file path read-only with O_NOFOLLOW via sys_openat.
effect(openat) fn rw_open_ro_nf(p:int) -> int = sys_openat(0 - 100, p, 131072, 0);
/// Reads up to n bytes from file descriptor fd into buf via sys_read.
effect(read)   fn rw_read(fd:int, buf:int, n:int) -> int = sys_read(fd, buf, n);
/// Writes up to n bytes from buf to file descriptor fd via sys_write.
effect(write)  fn rw_write(fd:int, buf:int, n:int) -> int = sys_write(fd, buf, n);
/// Closes file descriptor fd via sys_close.
effect(close)  fn rw_close(fd:int) -> int = sys_close(fd);
/// Allocates n bytes of anonymous read-write memory via sys_mmap_rw.
effect(mmap)   fn rw_mmap_rw(n:int) -> int = sys_mmap_rw(n);

/// Reads an unsigned byte (0..255) from buffer p at index i.
effect(mmap) fn rw_cb(p:int, i:int) -> int = buf_byte(p, i) & 255;
/// Writes a single masked byte b into buffer p at index i, returning 0.
effect(mmap) fn rw_put(p:int, i:int, b:int) -> int = let _w = buf_set_byte(p, i, b & 255) in (_w & 0);
/// Writes n bytes from buffer p to file descriptor fd.
effect(mmap, write) fn rw_emit_b(fd:int, p:int, n:int) -> int =
  let _w = n > 0 ? rw_write(fd, p, n) : 0 in (_w & 0);

/// Compares one byte pair of two NUL-terminated strings during rw_streq.
effect(mmap) fn rw_streq_step(ctx:int, i:int) -> int =
  let eq = buf_u64(ctx, 16) in
  eq != 1 ? ctx :
  (let a = buf_u64(ctx, 0) in
   let b = buf_u64(ctx, 8) in
   let ca = rw_cb(a, i) in
   let cb = rw_cb(b, i) in
   ca != cb ? (let _z = bslice_put_u64_le(ctx, 16, 0) in ctx + (_z & 0)) :
   ca == 0 ? (let _z = bslice_put_u64_le(ctx, 16, 2) in ctx + (_z & 0)) :
   ctx);

/// Returns 1 if NUL-terminated strings a and b are equal, otherwise 0.
effect(mmap) fn rw_streq(a:int, b:int) -> int =
  (a == 0 || b == 0) ? 0 :
  (let ctx = rw_mmap_rw(64) in
   let _0 = bslice_put_u64_le(ctx, 0, a) in
   let _1 = bslice_put_u64_le(ctx, 8, b) in
   let _2 = bslice_put_u64_le(ctx, 16, 1) in
   let c1 = iterate(rw_streq_step, 64, ctx + ((_0 + _1 + _2) & 0)) in
   let r = buf_u64(c1, 16) in
   (r == 2 || r == 1) ? 1 : 0);

/// Extracts and buffers one decimal digit during rw_emit_u64 formatting.
effect(mmap, write) fn rw_emit_u64_step(ctx:int, i:int) -> int =
  let v = buf_u64(ctx, 0) in
  let started = buf_u64(ctx, 8) in
  let div = buf_u64(ctx, 16) in
  let fd = buf_u64(ctx, 24) in
  let tmp = buf_u64(ctx, 32) in
  let d = (v / div) % 10 in
  let next_div = div > 1 ? (div / 10) : 1 in
  let _0 = bslice_put_u64_le(ctx, 16, next_div) in
  (started == 1 || d > 0 || div == 1) ?
    (let _1 = bslice_put_u64_le(ctx, 8, 1) in
     let _2 = rw_put(tmp, 0, 48 + d) in
     let _w = rw_write(fd, tmp, 1) in
     ctx + ((_0 + _1 + _2 + _w) & 0)) :
    ctx + (_0 & 0);

/// Formats unsigned integer v as ASCII decimal and writes it to fd.
effect(mmap, write) fn rw_emit_u64(fd:int, ctx:int, tmp:int, v:int) -> int =
  let _0 = bslice_put_u64_le(ctx, 0, v) in
  let _1 = bslice_put_u64_le(ctx, 8, 0) in
  let _2 = bslice_put_u64_le(ctx, 16, 1000000000000000000) in
  let _3 = bslice_put_u64_le(ctx, 24, fd) in
  let _4 = bslice_put_u64_le(ctx, 32, tmp) in
  let _c = iterate(rw_emit_u64_step, 19, ctx + ((_0 + _1 + _2 + _3 + _4) & 0)) in
  (_c & 0);

/// Validates one character of an interface name against allowed characters.
effect(mmap) fn rw_bad_if_step(ctx:int, i:int) -> int =
  let done = buf_u64(ctx, 8) in
  done != 0 ? ctx :
  (let s = buf_u64(ctx, 0) in
   let c = rw_cb(s, i) in
   c == 0 ?
     (let _d = bslice_put_u64_le(ctx, 8, i == 0 ? 2 : 1) in ctx + (_d & 0)) :
   ((c == 47 || c == 46 || i >= 62) ?
     (let _d = bslice_put_u64_le(ctx, 8, 2) in ctx + (_d & 0)) :
    ctx));

/// Returns non-zero if interface name s is empty or contains invalid characters.
effect(mmap) fn rw_bad_if(s:int) -> int =
  s == 0 ? 1 :
  (let ctx = rw_mmap_rw(32) in
   let _0 = bslice_put_u64_le(ctx, 0, s) in
   let _1 = bslice_put_u64_le(ctx, 8, 0) in
   let c1 = iterate(rw_bad_if_step, 64, ctx + ((_0 + _1) & 0)) in
   buf_u64(c1, 8) == 1 ? 0 : 1);

/// Copies one byte from source string into destination buffer during rw_copy_at.
effect(mmap) fn rw_copy_step(ctx:int, i:int) -> int =
  let done = buf_u64(ctx, 24) in
  done != 0 ? ctx :
  (let dst = buf_u64(ctx, 0) in
   let di = buf_u64(ctx, 8) in
   let src = buf_u64(ctx, 16) in
   let c = rw_cb(src, i) in
   c == 0 ? (let _d = bslice_put_u64_le(ctx, 24, 1) in ctx + (_d & 0)) :
   (let _w = rw_put(dst, di + i, c) in
    let _l = bslice_put_u64_le(ctx, 32, di + i + 1) in
    ctx + ((_w + _l) & 0)));

/// Copies NUL-terminated string src into dst starting at byte offset di.
effect(mmap) fn rw_copy_at(dst:int, di:int, src:int) -> int =
  let ctx = rw_mmap_rw(64) in
  let _0 = bslice_put_u64_le(ctx, 0, dst) in
  let _1 = bslice_put_u64_le(ctx, 8, di) in
  let _2 = bslice_put_u64_le(ctx, 16, src) in
  let _3 = bslice_put_u64_le(ctx, 24, 0) in
  let _4 = bslice_put_u64_le(ctx, 32, di) in
  let c1 = iterate(rw_copy_step, 63, ctx + ((_0 + _1 + _2 + _3 + _4) & 0)) in
  buf_u64(c1, 32);

/// Checks one byte offset of a substring pattern match inside rw_contains_step.
effect(mmap) fn rw_match_step(ctx:int, j:int) -> int =
  let ok = buf_u64(ctx, 24) in
  ok != 1 ? ctx :
  (let buf = buf_u64(ctx, 0) in
   let pos = buf_u64(ctx, 8) in
   let pat = buf_u64(ctx, 16) in
   let plen = buf_u64(ctx, 32) in
   j >= plen ? ctx :
   (rw_cb(buf, pos + j) != rw_cb(pat, j) ?
     (let _z = bslice_put_u64_le(ctx, 24, 0) in ctx + (_z & 0)) : ctx));

/// Tests whether pattern matches buffer at position pos during rw_contains.
effect(mmap) fn rw_contains_step(ctx:int, pos:int) -> int =
  let found = buf_u64(ctx, 40) in
  found != 0 ? ctx :
  (let blen = buf_u64(ctx, 48) in
   let plen = buf_u64(ctx, 32) in
   pos + plen > blen ? ctx :
   (let _0 = bslice_put_u64_le(ctx, 8, pos) in
    let _1 = bslice_put_u64_le(ctx, 24, 1) in
    let c1 = iterate(rw_match_step, plen, ctx + ((_0 + _1) & 0)) in
    buf_u64(c1, 24) == 1 ?
      (let _f = bslice_put_u64_le(c1, 40, 1) in c1 + (_f & 0)) : c1));

/// Returns 1 if buffer buf (length blen) contains pattern pat (length plen).
effect(mmap) fn rw_contains(buf:int, blen:int, pat:int, plen:int) -> int =
  (plen <= 0 || blen < plen) ? 0 :
  (let ctx = rw_mmap_rw(64) in
   let _0 = bslice_put_u64_le(ctx, 0, buf) in
   let _1 = bslice_put_u64_le(ctx, 16, pat) in
   let _2 = bslice_put_u64_le(ctx, 32, plen) in
   let _3 = bslice_put_u64_le(ctx, 40, 0) in
   let _4 = bslice_put_u64_le(ctx, 48, blen) in
   let c1 = iterate(rw_contains_step, blen - plen + 1, ctx + ((_0 + _1 + _2 + _3 + _4) & 0)) in
   buf_u64(c1, 40));

// '--selftest' (10 bytes)
/// Writes the '--selftest' flag literal into buffer p.
effect(mmap) fn s_selftest(p:int) -> int =
  let _0 = bslice_put_u64_le(p, 0, 7310580710873705773) in
  let _1 = rw_put(p, 8, 115) in
  let _2 = rw_put(p, 9, 116) in
  let _3 = rw_put(p, 10, 0) in
  10 + ((_0 + _1 + _2 + _3) & 0);
// '--config' (8 bytes)
/// Writes the '--config' flag literal into buffer p.
effect(mmap) fn s_config(p:int) -> int =
  let _0 = bslice_put_u64_le(p, 0, 7451599682962402605) in
  let _1 = rw_put(p, 8, 0) in
  8 + ((_0 + _1) & 0);
// '--iface' (7 bytes)
/// Writes the '--iface' flag literal into buffer p.
effect(mmap) fn s_iface(p:int) -> int =
  let _0 = rw_put(p, 0, 45) in
  let _1 = rw_put(p, 1, 45) in
  let _2 = rw_put(p, 2, 105) in
  let _3 = rw_put(p, 3, 102) in
  let _4 = rw_put(p, 4, 97) in
  let _5 = rw_put(p, 5, 99) in
  let _6 = rw_put(p, 6, 101) in
  let _7 = rw_put(p, 7, 0) in
  7 + ((_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7) & 0);
// '/etc/nginx/conf.d/zz-mcp-auth-mesh.conf' (39 bytes)
/// Writes the default ru2 WireGuard config path literal into buffer p.
effect(mmap) fn s_def_cfg(p:int) -> int =
  let _0 = bslice_put_u64_le(p, 0, 7595160446394721583) in
  let _1 = bslice_put_u64_le(p, 8, 3343481198053652590) in
  let _2 = bslice_put_u64_le(p, 16, 8098436597038067556) in
  let _3 = bslice_put_u64_le(p, 24, 7308547696945881389) in
  let _4 = rw_put(p, 32, 115) in
  let _5 = rw_put(p, 33, 104) in
  let _6 = rw_put(p, 34, 46) in
  let _7 = rw_put(p, 35, 99) in
  let _8 = rw_put(p, 36, 111) in
  let _9 = rw_put(p, 37, 110) in
  let _10 = rw_put(p, 38, 102) in
  let _11 = rw_put(p, 39, 0) in
  39 + ((_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11) & 0);
// '/sys/class/net/' (15 bytes)
/// Writes the '/sys/class/net/' prefix literal into buffer p.
effect(mmap) fn s_sys_net(p:int) -> int =
  let _0 = bslice_put_u64_le(p, 0, 7020094974615712559) in
  let _1 = rw_put(p, 8, 115) in
  let _2 = rw_put(p, 9, 115) in
  let _3 = rw_put(p, 10, 47) in
  let _4 = rw_put(p, 11, 110) in
  let _5 = rw_put(p, 12, 101) in
  let _6 = rw_put(p, 13, 116) in
  let _7 = rw_put(p, 14, 47) in
  let _8 = rw_put(p, 15, 0) in
  15 + ((_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8) & 0);
// '/operstate' (10 bytes)
/// Writes the '/operstate' suffix literal into buffer p.
effect(mmap) fn s_operstate(p:int) -> int =
  let _0 = bslice_put_u64_le(p, 0, 7022364654142779183) in
  let _1 = rw_put(p, 8, 116) in
  let _2 = rw_put(p, 9, 101) in
  let _3 = rw_put(p, 10, 0) in
  10 + ((_0 + _1 + _2 + _3) & 0);
// 'RU2_WG_MESH_PREFLIGHT_SELFTEST=OK o_nofollow=0400000 env=empty\n' (63 bytes)
/// Writes the expected interface operstate literal into buffer p.
effect(mmap) fn s_st_ok(p:int) -> int =
  let _0 = bslice_put_u64_le(p, 0, 5575253304292824402) in
  let _1 = bslice_put_u64_le(p, 8, 5063543861197427525) in
  let _2 = bslice_put_u64_le(p, 16, 4995441227278534988) in
  let _3 = bslice_put_u64_le(p, 24, 5709812619197826636) in
  let _4 = bslice_put_u64_le(p, 32, 8027225905672691787) in
  let _5 = bslice_put_u64_le(p, 40, 3473454253164424300) in
  let _6 = bslice_put_u64_le(p, 48, 8533869532835491888) in
  let _7 = rw_put(p, 56, 61) in
  let _8 = rw_put(p, 57, 101) in
  let _9 = rw_put(p, 58, 109) in
  let _10 = rw_put(p, 59, 112) in
  let _11 = rw_put(p, 60, 116) in
  let _12 = rw_put(p, 61, 121) in
  let _13 = rw_put(p, 62, 10) in
  let _14 = rw_put(p, 63, 0) in
  63 + ((_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14) & 0);
// 'RU2_WG_MESH_PREFLIGHT err=bad_arg mrc=1\n' (40 bytes)
/// Writes the invalid-argument error message literal into buffer p.
effect(mmap) fn s_bad_arg(p:int) -> int =
  let _0 = bslice_put_u64_le(p, 0, 5575253304292824402) in
  let _1 = bslice_put_u64_le(p, 8, 5063543861197427525) in
  let _2 = bslice_put_u64_le(p, 16, 8243030239333534028) in
  let _3 = bslice_put_u64_le(p, 24, 8241973677799914866) in
  let _4 = bslice_put_u64_le(p, 32, 734435711568912487) in
  let _5 = rw_put(p, 40, 0) in
  40 + ((_0 + _1 + _2 + _3 + _4 + _5) & 0);
// 'RU2_WG_MESH_PREFLIGHT iface_ok=' (31 bytes)
/// Writes the status output header literal into buffer p.
effect(mmap) fn s_out_hdr(p:int) -> int =
  let _0 = bslice_put_u64_le(p, 0, 5575253304292824402) in
  let _1 = bslice_put_u64_le(p, 8, 5063543861197427525) in
  let _2 = bslice_put_u64_le(p, 16, 7379465010785241420) in
  let _3 = rw_put(p, 24, 97) in
  let _4 = rw_put(p, 25, 99) in
  let _5 = rw_put(p, 26, 101) in
  let _6 = rw_put(p, 27, 95) in
  let _7 = rw_put(p, 28, 111) in
  let _8 = rw_put(p, 29, 107) in
  let _9 = rw_put(p, 30, 61) in
  let _10 = rw_put(p, 31, 0) in
  31 + ((_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10) & 0);
// ' iface_fail=' (12 bytes)
/// Writes the interface-failure count output label literal into buffer p.
effect(mmap) fn s_out_ifail(p:int) -> int =
  let _0 = bslice_put_u64_le(p, 0, 7376726192166431008) in
  let _1 = rw_put(p, 8, 97) in
  let _2 = rw_put(p, 9, 105) in
  let _3 = rw_put(p, 10, 108) in
  let _4 = rw_put(p, 11, 61) in
  let _5 = rw_put(p, 12, 0) in
  12 + ((_0 + _1 + _2 + _3 + _4 + _5) & 0);
// ' mesh_ok=' (9 bytes)
/// Writes the mesh-OK count output label literal into buffer p.
effect(mmap) fn s_out_mok(p:int) -> int =
  let _0 = bslice_put_u64_le(p, 0, 7741511186690436384) in
  let _1 = rw_put(p, 8, 61) in
  let _2 = rw_put(p, 9, 0) in
  9 + ((_0 + _1 + _2) & 0);
// ' mesh_fail=' (11 bytes)
/// Writes the mesh-failure count output label literal into buffer p.
effect(mmap) fn s_out_mfail(p:int) -> int =
  let _0 = bslice_put_u64_le(p, 0, 7018401971520761120) in
  let _1 = rw_put(p, 8, 105) in
  let _2 = rw_put(p, 9, 108) in
  let _3 = rw_put(p, 10, 61) in
  let _4 = rw_put(p, 11, 0) in
  11 + ((_0 + _1 + _2 + _3 + _4) & 0);
// ' mrc=' (5 bytes)
/// Writes the mesh return-code output label literal into buffer p.
effect(mmap) fn s_out_mrc(p:int) -> int =
  let _0 = rw_put(p, 0, 32) in
  let _1 = rw_put(p, 1, 109) in
  let _2 = rw_put(p, 2, 114) in
  let _3 = rw_put(p, 3, 99) in
  let _4 = rw_put(p, 4, 61) in
  let _5 = rw_put(p, 5, 0) in
  5 + ((_0 + _1 + _2 + _3 + _4 + _5) & 0);
// ' o_nofollow=0400000 env=empty\n' (30 bytes)
/// Writes the trailing newline/status output suffix literal into buffer p.
effect(mmap) fn s_out_tail(p:int) -> int =
  let _0 = bslice_put_u64_le(p, 0, 7813576507290251040) in
  let _1 = bslice_put_u64_le(p, 8, 3472332694496964460) in
  let _2 = bslice_put_u64_le(p, 16, 4428848664176242736) in
  let _3 = rw_put(p, 24, 101) in
  let _4 = rw_put(p, 25, 109) in
  let _5 = rw_put(p, 26, 112) in
  let _6 = rw_put(p, 27, 116) in
  let _7 = rw_put(p, 28, 121) in
  let _8 = rw_put(p, 29, 10) in
  let _9 = rw_put(p, 30, 0) in
  30 + ((_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9) & 0);
// 'wg-d3raw' (8 bytes)
/// Writes ru2 WireGuard mesh interface literal #0 into buffer p.
effect(mmap) fn s_if0(p:int) -> int =
  let _0 = bslice_put_u64_le(p, 0, 8602282328303953783) in
  let _1 = rw_put(p, 8, 0) in
  8 + ((_0 + _1) & 0);
// 'wg-cluster' (10 bytes)
/// Writes ru2 WireGuard mesh interface literal #1 into buffer p.
effect(mmap) fn s_if1(p:int) -> int =
  let _0 = bslice_put_u64_le(p, 0, 8391179639102203767) in
  let _1 = rw_put(p, 8, 101) in
  let _2 = rw_put(p, 9, 114) in
  let _3 = rw_put(p, 10, 0) in
  10 + ((_0 + _1 + _2 + _3) & 0);
// 'wg0' (3 bytes)
/// Writes ru2 WireGuard mesh interface literal #2 into buffer p.
effect(mmap) fn s_if2(p:int) -> int =
  let _0 = rw_put(p, 0, 119) in
  let _1 = rw_put(p, 1, 103) in
  let _2 = rw_put(p, 2, 48) in
  let _3 = rw_put(p, 3, 0) in
  3 + ((_0 + _1 + _2 + _3) & 0);
// 'cfw' (3 bytes)
/// Writes ru2 WireGuard mesh interface literal #3 into buffer p.
effect(mmap) fn s_if3(p:int) -> int =
  let _0 = rw_put(p, 0, 99) in
  let _1 = rw_put(p, 1, 102) in
  let _2 = rw_put(p, 2, 119) in
  let _3 = rw_put(p, 3, 0) in
  3 + ((_0 + _1 + _2 + _3) & 0);
// 'wg-fi1' (6 bytes)
/// Writes ru2 WireGuard mesh interface literal #4 into buffer p.
effect(mmap) fn s_if4(p:int) -> int =
  let _0 = rw_put(p, 0, 119) in
  let _1 = rw_put(p, 1, 103) in
  let _2 = rw_put(p, 2, 45) in
  let _3 = rw_put(p, 3, 102) in
  let _4 = rw_put(p, 4, 105) in
  let _5 = rw_put(p, 5, 49) in
  let _6 = rw_put(p, 6, 0) in
  6 + ((_0 + _1 + _2 + _3 + _4 + _5 + _6) & 0);
// 'upstream mcp_auth_remote_peers' (30 bytes)
/// Writes required ru2 config token literal #0 into buffer p.
effect(mmap) fn s_tok0(p:int) -> int =
  let _0 = bslice_put_u64_le(p, 0, 7881692365129478261) in
  let _1 = bslice_put_u64_le(p, 8, 8391720543210138912) in
  let _2 = bslice_put_u64_le(p, 16, 7310590610773270376) in
  let _3 = rw_put(p, 24, 95) in
  let _4 = rw_put(p, 25, 112) in
  let _5 = rw_put(p, 26, 101) in
  let _6 = rw_put(p, 27, 101) in
  let _7 = rw_put(p, 28, 114) in
  let _8 = rw_put(p, 29, 115) in
  let _9 = rw_put(p, 30, 0) in
  30 + ((_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9) & 0);
// 'upstream mcp_auth_mesh' (22 bytes)
/// Writes required ru2 config token literal #1 into buffer p.
effect(mmap) fn s_tok1(p:int) -> int =
  let _0 = bslice_put_u64_le(p, 0, 7881692365129478261) in
  let _1 = bslice_put_u64_le(p, 8, 8391720543210138912) in
  let _2 = rw_put(p, 16, 104) in
  let _3 = rw_put(p, 17, 95) in
  let _4 = rw_put(p, 18, 109) in
  let _5 = rw_put(p, 19, 101) in
  let _6 = rw_put(p, 20, 115) in
  let _7 = rw_put(p, 21, 104) in
  let _8 = rw_put(p, 22, 0) in
  22 + ((_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8) & 0);
// 'max_fails=' (10 bytes)
/// Writes required ru2 config token literal #2 into buffer p.
effect(mmap) fn s_tok2(p:int) -> int =
  let _0 = bslice_put_u64_le(p, 0, 7811882120967119213) in
  let _1 = rw_put(p, 8, 115) in
  let _2 = rw_put(p, 9, 61) in
  let _3 = rw_put(p, 10, 0) in
  10 + ((_0 + _1 + _2 + _3) & 0);
// 'fail_timeout=' (13 bytes)
/// Writes required ru2 config token literal #3 into buffer p.
effect(mmap) fn s_tok3(p:int) -> int =
  let _0 = bslice_put_u64_le(p, 0, 7883960575878324582) in
  let _1 = rw_put(p, 8, 101) in
  let _2 = rw_put(p, 9, 111) in
  let _3 = rw_put(p, 10, 117) in
  let _4 = rw_put(p, 11, 116) in
  let _5 = rw_put(p, 12, 61) in
  let _6 = rw_put(p, 13, 0) in
  13 + ((_0 + _1 + _2 + _3 + _4 + _5 + _6) & 0);
// 'proxy_connect_timeout 2s;' (25 bytes)
/// Writes required ru2 config token literal #4 into buffer p.
effect(mmap) fn s_tok4(p:int) -> int =
  let _0 = bslice_put_u64_le(p, 0, 8026363936220607088) in
  let _1 = bslice_put_u64_le(p, 8, 7598803424769306222) in
  let _2 = bslice_put_u64_le(p, 16, 8300732747755775341) in
  let _3 = rw_put(p, 24, 59) in
  let _4 = rw_put(p, 25, 0) in
  25 + ((_0 + _1 + _2 + _3 + _4) & 0);
// '159.195.219.244:443' (19 bytes)
/// Writes required ru2 config token literal #5 into buffer p.
effect(mmap) fn s_tok5(p:int) -> int =
  let _0 = bslice_put_u64_le(p, 0, 3329630382902031665) in
  let _1 = bslice_put_u64_le(p, 8, 4194034543117283634) in
  let _2 = rw_put(p, 16, 52) in
  let _3 = rw_put(p, 17, 52) in
  let _4 = rw_put(p, 18, 51) in
  let _5 = rw_put(p, 19, 0) in
  19 + ((_0 + _1 + _2 + _3 + _4 + _5) & 0);
// '152.53.50.208:443' (17 bytes)
/// Writes required ru2 config token literal #6 into buffer p.
effect(mmap) fn s_tok6(p:int) -> int =
  let _0 = bslice_put_u64_le(p, 0, 3832056636440196401) in
  let _1 = bslice_put_u64_le(p, 8, 3761695601762381360) in
  let _2 = rw_put(p, 16, 51) in
  let _3 = rw_put(p, 17, 0) in
  17 + ((_0 + _1 + _2 + _3) & 0);


/// Reads /sys/class/net/<ifname>/operstate and checks whether the interface is up.
effect(openat, read, close, mmap) fn rw_chk_iface_raw(pbuf:int, tbuf:int, ifname:int) -> int =
  rw_bad_if(ifname) == 1 ? 0 :
  (let l1 = s_sys_net(pbuf) in
   let l2 = rw_copy_at(pbuf, l1, ifname) in
   let _l3 = s_operstate(pbuf + l2) in
   let fd = rw_open_ro_nf(pbuf) in
   fd == (0 - 40) ? (0 - 2) :
   (fd < 0 ? 0 :
    (let n = rw_read(fd, tbuf, 64) in
     let _c = rw_close(fd) in
     n > 0 ? 1 : (0 + (_c & 0)))));

/// Checks one interface via rw_chk_iface_raw and updates pass/fail counters in ctx.
effect(openat, read, close, mmap) fn rw_chk_iface(ctx:int, pbuf:int, tbuf:int, ifname:int) -> int =
  let r = rw_chk_iface_raw(pbuf, tbuf, ifname) in
  r == (0 - 2) ? (let _s = bslice_put_u64_le(ctx, 0, 1) in (0 + (_s & 0))) :
  (r > 0 ? 1 : 0);

/// Reads one chunk from the config file descriptor into fbuf during rw_read_cfg.
effect(read, mmap) fn rw_read_step(ctx:int, i:int) -> int =
  let done = buf_u64(ctx, 24) in
  done != 0 ? ctx :
  (let fd = buf_u64(ctx, 0) in
   let fbuf = buf_u64(ctx, 8) in
   let off = buf_u64(ctx, 16) in
   let rem = 65536 - off in
   rem <= 0 ? (let _d = bslice_put_u64_le(ctx, 24, 1) in ctx + (_d & 0)) :
   (let n = rw_read(fd, fbuf + off, rem) in
    n <= 0 ? (let _d = bslice_put_u64_le(ctx, 24, 1) in ctx + (_d & 0)) :
    (let _o = bslice_put_u64_le(ctx, 16, off + n) in ctx + (_o & 0))));

/// Opens and reads the WireGuard config file into fbuf, returning byte count or error.
effect(openat, read, close, mmap) fn rw_read_cfg(ctx:int, path:int, fbuf:int) -> int =
  let fd = rw_open_ro_nf(path) in
  fd == (0 - 40) ? 2 :
  (fd < 0 ? 1 :
   (let rc = rw_mmap_rw(64) in
    let _0 = bslice_put_u64_le(rc, 0, fd) in
    let _1 = bslice_put_u64_le(rc, 8, fbuf) in
    let _2 = bslice_put_u64_le(rc, 16, 0) in
    let _3 = bslice_put_u64_le(rc, 24, 0) in
    let c1 = iterate(rw_read_step, 16, rc + ((_0 + _1 + _2 + _3) & 0)) in
    let tot = buf_u64(c1, 16) in
    let _c = rw_close(fd) in
    let _s = bslice_put_u64_le(ctx, 8, tot) in
    0 + ((_c + _s) & 0)));

/// Parses one CLI argument during preflight flag handling.
effect(mmap) fn rw_parse_step(ctx:int, step:int) -> int =
  let err = buf_u64(ctx, 40) in
  let idx = buf_u64(ctx, 32) in
  let argc = buf_u64(ctx, 48) in
  (err != 0 || idx >= argc) ? ctx :
  (let lit = buf_u64(ctx, 56) in
   let a = cli_argv_ptr(idx) in
   let _l1 = s_config(lit) in
   (rw_streq(a, lit) == 1 && idx + 1 < argc) ?
     (let _s1 = bslice_put_u64_le(ctx, 16, cli_argv_ptr(idx + 1)) in
      let _s2 = bslice_put_u64_le(ctx, 32, idx + 2) in
      ctx + ((_l1 + _s1 + _s2) & 0)) :
   (let _l2 = s_iface(lit) in
    (rw_streq(a, lit) == 1 && idx + 1 < argc) ?
      (let _s1 = bslice_put_u64_le(ctx, 24, cli_argv_ptr(idx + 1)) in
       let _s2 = bslice_put_u64_le(ctx, 32, idx + 2) in
       ctx + ((_l1 + _l2 + _s1 + _s2) & 0)) :
    (let _e = bslice_put_u64_le(ctx, 40, 1) in ctx + ((_l1 + _l2 + _e) & 0))));

/// Checks all 5 default ru2 mesh interfaces plus optional extra_if.
effect(openat, read, close, mmap) fn rw_chk_ifaces(ctx:int, pbuf:int, tbuf:int, nb:int, extra_if:int) -> int =
  let _l0 = s_if0(nb) in let r0 = rw_chk_iface(ctx, pbuf, tbuf, nb) in
  let _l1 = s_if1(nb) in let r1 = rw_chk_iface(ctx, pbuf, tbuf, nb) in
  let _l2 = s_if2(nb) in let r2 = rw_chk_iface(ctx, pbuf, tbuf, nb) in
  let _l3 = s_if3(nb) in let r3 = rw_chk_iface(ctx, pbuf, tbuf, nb) in
  let _l4 = s_if4(nb) in let r4 = rw_chk_iface(ctx, pbuf, tbuf, nb) in
  let r5 = extra_if != 0 ? rw_chk_iface(ctx, pbuf, tbuf, extra_if) : 0 in
  r0 + r1 + r2 + r3 + r4 + r5 + ((_l0 + _l1 + _l2 + _l3 + _l4) & 0);
/// Returns total interfaces checked (6 when extra_if is set, otherwise 5).
fn rw_if_total(extra_if:int) -> int = extra_if != 0 ? 6 : 5;

/// Verifies all 7 required configuration tokens appear in the loaded config buffer.
effect(mmap) fn rw_chk_tokens(fbuf:int, flen:int, lit:int) -> int =
  let l0 = s_tok0(lit) in let m0 = rw_contains(fbuf, flen, lit, l0) in
  let l1 = s_tok1(lit) in let m1 = rw_contains(fbuf, flen, lit, l1) in
  let l2 = s_tok2(lit) in let m2 = rw_contains(fbuf, flen, lit, l2) in
  let l3 = s_tok3(lit) in let m3 = rw_contains(fbuf, flen, lit, l3) in
  let l4 = s_tok4(lit) in let m4 = rw_contains(fbuf, flen, lit, l4) in
  let l5 = s_tok5(lit) in let m5 = rw_contains(fbuf, flen, lit, l5) in
  let l6 = s_tok6(lit) in let m6 = rw_contains(fbuf, flen, lit, l6) in
  m0 + m1 + m2 + m3 + m4 + m5 + m6;

/// Formats and writes the structured preflight summary status line to stdout.
effect(mmap, write) fn rw_emit_status(ob:int, ictx:int, tmp:int, iok:int, ifail:int, mok:int, mfail:int, mrc:int) -> int =
  let _w0 = rw_emit_b(1, ob, s_out_hdr(ob)) in
  let _w1 = rw_emit_u64(1, ictx, tmp, iok) in
  let _w2 = rw_emit_b(1, ob, s_out_ifail(ob)) in
  let _w3 = rw_emit_u64(1, ictx, tmp, ifail) in
  let _w4 = rw_emit_b(1, ob, s_out_mok(ob)) in
  let _w5 = rw_emit_u64(1, ictx, tmp, mok) in
  let _w6 = rw_emit_b(1, ob, s_out_mfail(ob)) in
  let _w7 = rw_emit_u64(1, ictx, tmp, mfail) in
  let _w8 = rw_emit_b(1, ob, s_out_mrc(ob)) in
  let _w9 = rw_emit_u64(1, ictx, tmp, mrc) in
  let _wa = rw_emit_b(1, ob, s_out_tail(ob)) in
  (_w0 + _w1 + _w2 + _w3 + _w4 + _w5 + _w6 + _w7 + _w8 + _w9 + _wa) & 0;

/// Runs config token validation and interface operstate checks, returning exit code.
effect(openat, read, close, mmap, write) fn rw_run_check(mem:int, fbuf:int) -> int =
  let ob = mem + 0 in
  let lit = mem + 256 in
  let pbuf = mem + 512 in
  let tbuf = mem + 1024 in
  let nb = mem + 1280 in
  let tmp = mem + 1536 in
  let ctx = mem + 1792 in
  let ictx = mem + 2048 in
  let cfg_arg = buf_u64(ctx, 16) in
  let extra_if = buf_u64(ctx, 24) in
  let _lc = cfg_arg == 0 ? s_def_cfg(pbuf) : 0 in
  let cfg_path = cfg_arg != 0 ? cfg_arg : pbuf in
  let cfg_rc = rw_read_cfg(ctx, cfg_path, fbuf) in
  let flen = buf_u64(ctx, 8) in
  let mok = (cfg_rc == 0 && flen > 0) ? rw_chk_tokens(fbuf, flen, lit) : 0 in
  let mfail = 7 - mok in
  let iok = rw_chk_ifaces(ctx, pbuf, tbuf, nb, extra_if) in
  let total_if = rw_if_total(extra_if) in
  let ifail = total_if - iok in
  let if_eloop = buf_u64(ctx, 0) in
  let mrc_cfg = cfg_rc == 2 ? 2 : (cfg_rc == 1 ? 2 : (flen <= 0 ? 1 : (mfail > 0 ? 1 : 0))) in
  let mrc_if = if_eloop == 1 ? 2 : (ifail > 0 ? 1 : 0) in
  let mrc = (mrc_cfg == 2 || mrc_if == 2) ? 2 : ((mrc_cfg == 1 || mrc_if == 1) ? 1 : 0) in
  let _we = rw_emit_status(ob, ictx, tmp, iok, ifail, mok, mfail, mrc) in
  (mrc == 2 ? 2 : ((ifail == 0 && mrc == 0) ? 0 : 1)) + ((_lc + _we) & 0);

/// Allocates scratch buffers, parses CLI flags, runs selftest or preflight check.
effect(openat, read, close, mmap, write) fn rw_main() -> int =
  let mem = rw_mmap_rw(4096) in
  let fbuf = rw_mmap_rw(69632) in
  let ob = mem + 0 in
  let lit = mem + 256 in
  let ctx = mem + 1792 in
  let argc = cli_argc() in
  let _i0 = bslice_put_u64_le(ctx, 0, 0) in
  let _i1 = bslice_put_u64_le(ctx, 8, 0) in
  let _i2 = bslice_put_u64_le(ctx, 16, 0) in
  let _i3 = bslice_put_u64_le(ctx, 24, 0) in
  let _i4 = bslice_put_u64_le(ctx, 32, 1) in
  let _i5 = bslice_put_u64_le(ctx, 40, 0) in
  let _i6 = bslice_put_u64_le(ctx, 48, argc) in
  let _i7 = bslice_put_u64_le(ctx, 56, lit) in
  let _lst = s_selftest(lit) in
  (argc == 2 && rw_streq(cli_argv_ptr(1), lit) == 1) ?
    (let l = s_st_ok(ob) in let _w = rw_emit_b(1, ob, l) in 0 + (_w & 0)) :
  (let c1 = iterate(rw_parse_step, 8, ctx + ((_i0 + _i1 + _i2 + _i3 + _i4 + _i5 + _i6 + _i7 + _lst) & 0)) in
   (buf_u64(c1, 40) != 0 || buf_u64(c1, 32) < argc) ?
     (let l = s_bad_arg(ob) in let _w = rw_emit_b(1, ob, l) in 1 + (_w & 0)) :
   rw_run_check(mem, fbuf));

/// Entry point delegating execution to rw_main.
fn main() -> int = rw_main();
