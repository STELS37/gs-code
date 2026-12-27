import "std/slice.gs"
// DE2-NEXT-LEGACY-C-OR-SH-GATE-RETIRE-V2 (salts=133761..133780)
// Canonical pure-GS zero-libc CLI replacement for legacy ippool_gs_guard.c.
// Supports: --selftest | check-gost <p> | hash-gost <p> | count-routes <p>.
// Uses O_NOFOLLOW (131072), zero libc, zero forks, exact FNV-1a 64-bit parity.

/// Returns the deterministic wave-33 module salt constant (133761).
fn w33_ippool_gua_4_gs_salt() -> int = 133761;

/// Opens a file path read-only with O_NOFOLLOW via sys_openat.
effect(openat) fn ip_open_ro_nf(p:int) -> int = sys_openat(0 - 100, p, 131072, 0);
/// Reads up to n bytes from file descriptor fd into buf via sys_read.
effect(read)   fn ip_read(fd:int, buf:int, n:int) -> int = sys_read(fd, buf, n);
/// Writes up to n bytes from buf to file descriptor fd via sys_write.
effect(write)  fn ip_write(fd:int, buf:int, n:int) -> int = sys_write(fd, buf, n);
/// Closes file descriptor fd via sys_close.
effect(close)  fn ip_close(fd:int) -> int = sys_close(fd);
/// Allocates n bytes of anonymous read-write memory via sys_mmap_rw.
effect(mmap)   fn ip_mmap_rw(n:int) -> int = sys_mmap_rw(n);

/// Reads an unsigned byte (0..255) from buffer p at index i.
effect(mmap) fn ip_cb(p:int, i:int) -> int = buf_byte(p, i) & 255;

/// Writes a single masked byte b into buffer p at index i, returning 0.
effect(mmap) fn ip_put(p:int, i:int, b:int) -> int =
  let _w = buf_set_byte(p, i, b & 255) in (_w & 0);

// Signed 64-bit representation of FNV-1a constants:
// 14695981039346656037u == -3750763034362895579i
// 1099511628211u        == 1099511628211i
// 0xe71fa2190541574bu   == -1792534301572638901i
/// Returns the 64-bit FNV-1a offset basis constant.
fn fnv_offset() -> int = 0 - 3750763034362895579;
/// Returns the 64-bit FNV-1a prime multiplier constant.
fn fnv_prime() -> int = 1099511628211;
/// Returns the expected 64-bit FNV-1a hash value for 'abc' used in selftest.
fn fnv_abc_expected() -> int = 0 - 1792535898324117685;

// '--selftest' (10 bytes)
/// Writes the '--selftest' flag literal into buffer p.
effect(mmap) fn ip_s_selftest(p:int) -> int =
  let _0 = bslice_put_u64_le(p, 0, 7310580710873705773) in
  let _1 = ip_put(p, 8, 115) in
  let _2 = ip_put(p, 9, 116) in
  let _3 = ip_put(p, 10, 0) in
  10 + ((_0 + _1 + _2 + _3) & 0);

// 'check-gost' (10 bytes)
/// Writes the '--check-gost' flag literal into buffer p.
effect(mmap) fn ip_s_check_gost(p:int) -> int =
  let _0 = bslice_put_u64_le(p, 0, 8027434800063539299) in
  let _1 = ip_put(p, 8, 115) in
  let _2 = ip_put(p, 9, 116) in
  let _3 = ip_put(p, 10, 0) in
  10 + ((_0 + _1 + _2 + _3) & 0);

// 'hash-gost' (9 bytes)
/// Writes the '--hash-gost' flag literal into buffer p.
effect(mmap) fn ip_s_hash_gost(p:int) -> int =
  let _0 = bslice_put_u64_le(p, 0, 8317980481500176744) in
  let _1 = ip_put(p, 8, 116) in
  let _2 = ip_put(p, 9, 0) in
  9 + ((_0 + _1 + _2) & 0);

// 'count-routes' (12 bytes)
/// Writes the '--count-routes' flag literal into buffer p.
effect(mmap) fn ip_s_count_rt(p:int) -> int =
  let _0 = bslice_put_u64_le(p, 0, 8030531063647661923) in
  let _1 = ip_put(p, 8, 117) in
  let _2 = ip_put(p, 9, 116) in
  let _3 = ip_put(p, 10, 101) in
  let _4 = ip_put(p, 11, 115) in
  let _5 = ip_put(p, 12, 0) in
  12 + ((_0 + _1 + _2 + _3 + _4 + _5) & 0);

// 'services:' (9 bytes)
/// Writes the 'services' key literal into buffer p.
effect(mmap) fn ip_s_services(p:int) -> int =
  let _0 = bslice_put_u64_le(p, 0, 8315161591619413363) in
  let _1 = ip_put(p, 8, 58) in
  let _2 = ip_put(p, 9, 0) in
  9 + ((_0 + _1 + _2) & 0);

// '"routes"' (8 bytes)
/// Writes the 'routes' key literal into buffer p.
effect(mmap) fn ip_s_routes_key(p:int) -> int =
  let _0 = bslice_put_u64_le(p, 0, 2482439370472124962) in
  let _1 = ip_put(p, 8, 0) in
  8 + ((_0 + _1) & 0);

// 'abc' (3 bytes)
/// Writes the 'abc' selftest vector literal into buffer p.
effect(mmap) fn ip_s_abc(p:int) -> int =
  let _0 = ip_put(p, 0, 97) in
  let _1 = ip_put(p, 1, 98) in
  let _2 = ip_put(p, 2, 99) in
  let _3 = ip_put(p, 3, 0) in
  3 + ((_0 + _1 + _2 + _3) & 0);

// 'services:\n  - name: p1\n' (23 bytes)
/// Writes the YAML sample literal used by selftest into buffer p.
effect(mmap) fn ip_s_sample_y(p:int) -> int =
  let _0 = bslice_put_u64_le(p, 0, 8315161591619413363) in
  let _1 = bslice_put_u64_le(p, 8, 7020584247301769786) in
  let _2 = ip_put(p, 16, 109) in
  let _3 = ip_put(p, 17, 101) in
  let _4 = ip_put(p, 18, 58) in
  let _5 = ip_put(p, 19, 32) in
  let _6 = ip_put(p, 20, 112) in
  let _7 = ip_put(p, 21, 49) in
  let _8 = ip_put(p, 22, 10) in
  let _9 = ip_put(p, 23, 0) in
  23 + ((_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9) & 0);

// '{"routes":[{"k":1},{"k":2}]}' (28 bytes)
/// Writes the JSON sample literal used by selftest into buffer p.
effect(mmap) fn ip_s_sample_j(p:int) -> int =
  let _0 = bslice_put_u64_le(p, 0, 8315180334739235451) in
  let _1 = bslice_put_u64_le(p, 8, 4189028399250618914) in
  let _2 = bslice_put_u64_le(p, 16, 4189028399247555889) in
  let _3 = ip_put(p, 24, 50) in
  let _4 = ip_put(p, 25, 125) in
  let _5 = ip_put(p, 26, 93) in
  let _6 = ip_put(p, 27, 125) in
  let _7 = ip_put(p, 28, 0) in
  28 + ((_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7) & 0);

// 'IPPOOL_GS_GUARD selftest=PASS o_nofollow=0400000 env=empty mrc=0\n' (65 bytes)
/// Writes the selftest PASS output literal into buffer p.
effect(mmap) fn ip_s_st_pass(p:int) -> int =
  let _0 = bslice_put_u64_le(p, 0, 5142913202997186633) in
  let _1 = bslice_put_u64_le(p, 8, 2325073748187111251) in
  let _2 = bslice_put_u64_le(p, 16, 8391162081330357619) in
  let _3 = bslice_put_u64_le(p, 24, 6876750698269200445) in
  let _4 = bslice_put_u64_le(p, 32, 8606216625909559150) in
  let _5 = bslice_put_u64_le(p, 40, 3472328296227942461) in
  let _6 = bslice_put_u64_le(p, 48, 8101242619363747104) in
  let _7 = bslice_put_u64_le(p, 56, 3476043830508157300) in
  let _8 = ip_put(p, 64, 10) in
  let _9 = ip_put(p, 65, 0) in
  65 + ((_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9) & 0);

// 'IPPOOL_GS_GUARD selftest=FAIL mrc=1\n' (36 bytes)
/// Writes the selftest FAIL output literal into buffer p.
effect(mmap) fn ip_s_st_fail(p:int) -> int =
  let _0 = bslice_put_u64_le(p, 0, 5142913202997186633) in
  let _1 = bslice_put_u64_le(p, 8, 2325073748187111251) in
  let _2 = bslice_put_u64_le(p, 16, 8391162081330357619) in
  let _3 = bslice_put_u64_le(p, 24, 8245282004803864125) in
  let _4 = ip_put(p, 32, 99) in
  let _5 = ip_put(p, 33, 61) in
  let _6 = ip_put(p, 34, 49) in
  let _7 = ip_put(p, 35, 10) in
  let _8 = ip_put(p, 36, 0) in
  36 + ((_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8) & 0);

// 'IPPOOL_GS_GUARD cmd=check-gost err=symlink mrc=2\n' (49 bytes)
/// Writes the check-gost symlink-error output literal into buffer p.
effect(mmap) fn ip_s_cg_sym(p:int) -> int =
  let _0 = bslice_put_u64_le(p, 0, 5142913202997186633) in
  let _1 = bslice_put_u64_le(p, 8, 2325073748187111251) in
  let _2 = bslice_put_u64_le(p, 16, 7162245557843684707) in
  let _3 = bslice_put_u64_le(p, 24, 7286952236224556395) in
  let _4 = bslice_put_u64_le(p, 32, 7596567039859061362) in
  let _5 = bslice_put_u64_le(p, 40, 3620159018584009582) in
  let _6 = ip_put(p, 48, 10) in
  let _7 = ip_put(p, 49, 0) in
  49 + ((_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7) & 0);

// 'IPPOOL_GS_GUARD cmd=check-gost err=empty_or_missing mrc=1\n' (58 bytes)
/// Writes the check-gost empty-file output literal into buffer p.
effect(mmap) fn ip_s_cg_empty(p:int) -> int =
  let _0 = bslice_put_u64_le(p, 0, 5142913202997186633) in
  let _1 = bslice_put_u64_le(p, 8, 2325073748187111251) in
  let _2 = bslice_put_u64_le(p, 16, 7162245557843684707) in
  let _3 = bslice_put_u64_le(p, 24, 7286952236224556395) in
  let _4 = bslice_put_u64_le(p, 32, 8751743591039988338) in
  let _5 = bslice_put_u64_le(p, 40, 8319108855157124959) in
  let _6 = bslice_put_u64_le(p, 48, 4423505072028610153) in
  let _7 = ip_put(p, 56, 49) in
  let _8 = ip_put(p, 57, 10) in
  let _9 = ip_put(p, 58, 0) in
  58 + ((_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9) & 0);

// 'IPPOOL_GS_GUARD cmd=check-gost ok=1 bytes=' (42 bytes)
/// Writes the check-gost pass status prefix literal into buffer p.
effect(mmap) fn ip_s_cg_ok1(p:int) -> int =
  let _0 = bslice_put_u64_le(p, 0, 5142913202997186633) in
  let _1 = bslice_put_u64_le(p, 8, 2325073748187111251) in
  let _2 = bslice_put_u64_le(p, 16, 7162245557843684707) in
  let _3 = bslice_put_u64_le(p, 24, 8007528176603835755) in
  let _4 = bslice_put_u64_le(p, 32, 7310601557483011435) in
  let _5 = ip_put(p, 40, 115) in
  let _6 = ip_put(p, 41, 61) in
  let _7 = ip_put(p, 42, 0) in
  42 + ((_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7) & 0);

// 'IPPOOL_GS_GUARD cmd=check-gost ok=0 bytes=' (42 bytes)
/// Writes the check-gost fail status prefix literal into buffer p.
effect(mmap) fn ip_s_cg_ok0(p:int) -> int =
  let _0 = bslice_put_u64_le(p, 0, 5142913202997186633) in
  let _1 = bslice_put_u64_le(p, 8, 2325073748187111251) in
  let _2 = bslice_put_u64_le(p, 16, 7162245557843684707) in
  let _3 = bslice_put_u64_le(p, 24, 8007528176603835755) in
  let _4 = bslice_put_u64_le(p, 32, 7310601557482945899) in
  let _5 = ip_put(p, 40, 115) in
  let _6 = ip_put(p, 41, 61) in
  let _7 = ip_put(p, 42, 0) in
  42 + ((_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7) & 0);

// ' fnv64=' (7 bytes)
/// Writes the FNV hash output prefix literal into buffer p.
effect(mmap) fn ip_s_fnv(p:int) -> int =
  let _0 = ip_put(p, 0, 32) in
  let _1 = ip_put(p, 1, 102) in
  let _2 = ip_put(p, 2, 110) in
  let _3 = ip_put(p, 3, 118) in
  let _4 = ip_put(p, 4, 54) in
  let _5 = ip_put(p, 5, 52) in
  let _6 = ip_put(p, 6, 61) in
  let _7 = ip_put(p, 7, 0) in
  7 + ((_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7) & 0);

// ' o_nofollow=0400000 env=empty mrc=0\n' (36 bytes)
/// Writes the trailing status suffix literal for zero/false state into buffer p.
effect(mmap) fn ip_s_end0(p:int) -> int =
  let _0 = bslice_put_u64_le(p, 0, 7813576507290251040) in
  let _1 = bslice_put_u64_le(p, 8, 3472332694496964460) in
  let _2 = bslice_put_u64_le(p, 16, 4428848664176242736) in
  let _3 = bslice_put_u64_le(p, 24, 8245282198801902949) in
  let _4 = ip_put(p, 32, 99) in
  let _5 = ip_put(p, 33, 61) in
  let _6 = ip_put(p, 34, 48) in
  let _7 = ip_put(p, 35, 10) in
  let _8 = ip_put(p, 36, 0) in
  36 + ((_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8) & 0);

// ' o_nofollow=0400000 env=empty mrc=1\n' (36 bytes)
/// Writes the trailing status suffix literal for non-zero/true state into buffer p.
effect(mmap) fn ip_s_end1(p:int) -> int =
  let _0 = bslice_put_u64_le(p, 0, 7813576507290251040) in
  let _1 = bslice_put_u64_le(p, 8, 3472332694496964460) in
  let _2 = bslice_put_u64_le(p, 16, 4428848664176242736) in
  let _3 = bslice_put_u64_le(p, 24, 8245282198801902949) in
  let _4 = ip_put(p, 32, 99) in
  let _5 = ip_put(p, 33, 61) in
  let _6 = ip_put(p, 34, 49) in
  let _7 = ip_put(p, 35, 10) in
  let _8 = ip_put(p, 36, 0) in
  36 + ((_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8) & 0);

// 'missing\n' (8 bytes)
/// Writes the missing-file error output literal into buffer p.
effect(mmap) fn ip_s_missing(p:int) -> int =
  let _0 = bslice_put_u64_le(p, 0, 749689262168041837) in
  let _1 = ip_put(p, 8, 0) in
  8 + ((_0 + _1) & 0);

// '0\n' (2 bytes)
/// Writes the '0\n' output literal into buffer p.
effect(mmap) fn ip_s_zero_nl(p:int) -> int =
  let _0 = ip_put(p, 0, 48) in
  let _1 = ip_put(p, 1, 10) in
  let _2 = ip_put(p, 2, 0) in
  2 + ((_0 + _1 + _2) & 0);

// '\n' (1 bytes)
/// Writes a single newline literal into buffer p.
effect(mmap) fn ip_s_nl(p:int) -> int =
  let _0 = ip_put(p, 0, 10) in
  let _1 = ip_put(p, 1, 0) in
  1 + ((_0 + _1) & 0);

// 'IPPOOL_GS_GUARD usage: --selftest | check-gost <p> | hash-gost <p> | count-routes <p>\n' (86 bytes)
/// Writes the CLI usage message literal into buffer p.
effect(mmap) fn ip_s_usage(p:int) -> int =
  let _0 = bslice_put_u64_le(p, 0, 5142913202997186633) in
  let _1 = bslice_put_u64_le(p, 8, 2325073748187111251) in
  let _2 = bslice_put_u64_le(p, 16, 3251663138162045813) in
  let _3 = bslice_put_u64_le(p, 24, 8315180270263563053) in
  let _4 = bslice_put_u64_le(p, 32, 7162245557358698612) in
  let _5 = bslice_put_u64_le(p, 40, 4332590880669511019) in
  let _6 = bslice_put_u64_le(p, 48, 8314040875833376368) in
  let _7 = bslice_put_u64_le(p, 56, 4332590880669511016) in
  let _8 = bslice_put_u64_le(p, 64, 8462091216025042544) in
  let _9 = bslice_put_u64_le(p, 72, 7310597216646558830) in
  let _10 = ip_put(p, 80, 115) in
  let _11 = ip_put(p, 81, 32) in
  let _12 = ip_put(p, 82, 60) in
  let _13 = ip_put(p, 83, 112) in
  let _14 = ip_put(p, 84, 62) in
  let _15 = ip_put(p, 85, 10) in
  let _16 = ip_put(p, 86, 0) in
  86 + ((_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15 + _16) & 0);


/// Compares one byte pair of two NUL-terminated strings during ip_streq.
effect(mmap) fn ip_streq_step(ctx:int, i:int) -> int =
  let eq = buf_u64(ctx, 16) in
  eq != 1 ? ctx :
  (let a = buf_u64(ctx, 0) in
   let b = buf_u64(ctx, 8) in
   let ca = ip_cb(a, i) in
   let cb = ip_cb(b, i) in
   ca != cb ? (let _z = bslice_put_u64_le(ctx, 16, 0) in ctx + (_z & 0)) :
   ca == 0 ? (let _z = bslice_put_u64_le(ctx, 16, 2) in ctx + (_z & 0)) :
   ctx);

/// Returns 1 if NUL-terminated strings a and b are equal, otherwise 0.
effect(mmap) fn ip_streq(a:int, b:int) -> int =
  (a == 0 || b == 0) ? 0 :
  (let ctx = ip_mmap_rw(64) in
   let _0 = bslice_put_u64_le(ctx, 0, a) in
   let _1 = bslice_put_u64_le(ctx, 8, b) in
   let _2 = bslice_put_u64_le(ctx, 16, 1) in
   let c1 = iterate(ip_streq_step, 64, ctx + ((_0 + _1 + _2) & 0)) in
   let r = buf_u64(c1, 16) in
   (r == 2 || r == 1) ? 1 : 0);

/// Writes n bytes from buffer p to file descriptor fd.
effect(mmap, write) fn ip_emit_b(fd:int, p:int, n:int) -> int =
  let _w = n > 0 ? ip_write(fd, p, n) : 0 in
  (_w & 0);

/// Extracts and buffers one decimal digit during ip_emit_u64 formatting.
effect(mmap, write) fn ip_emit_u64_step(ctx:int, i:int) -> int =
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
     let _2 = ip_put(tmp, 0, 48 + d) in
     let _w = ip_write(fd, tmp, 1) in
     ctx + ((_0 + _1 + _2 + _w) & 0)) :
    ctx + (_0 & 0);

/// Formats unsigned integer v as ASCII decimal and writes it to fd.
effect(mmap, write) fn ip_emit_u64(fd:int, ctx:int, tmp:int, v:int) -> int =
  let _0 = bslice_put_u64_le(ctx, 0, v) in
  let _1 = bslice_put_u64_le(ctx, 8, 0) in
  let _2 = bslice_put_u64_le(ctx, 16, 1000000000) in
  let _3 = bslice_put_u64_le(ctx, 24, fd) in
  let _4 = bslice_put_u64_le(ctx, 32, tmp) in
  let _c = iterate(ip_emit_u64_step, 10, ctx + ((_0 + _1 + _2 + _3 + _4) & 0)) in
  (_c & 0);

/// Converts a 4-bit nibble (0..15) to its lowercase hexadecimal ASCII byte.
effect(mmap) fn ip_hex_digit(nib:int) -> int =
  nib < 10 ? (48 + nib) : (87 + nib);

/// Formats one hex nibble of a 64-bit integer during ip_emit_hex64.
effect(mmap, write) fn ip_emit_hex64_step(ctx:int, i:int) -> int =
  let v = buf_u64(ctx, 0) in
  let out = buf_u64(ctx, 8) in
  let shift = (15 - i) * 4 in
  let nib = (v >> shift) & 15 in
  let _p = ip_put(out, i, ip_hex_digit(nib)) in
  ctx + (_p & 0);

/// Formats 64-bit integer v as 16 lowercase hex digits and writes it to fd.
effect(mmap, write) fn ip_emit_hex64(fd:int, ctx:int, out:int, v:int) -> int =
  let _0 = bslice_put_u64_le(ctx, 0, v) in
  let _1 = bslice_put_u64_le(ctx, 8, out) in
  let _c = iterate(ip_emit_hex64_step, 16, ctx + ((_0 + _1) & 0)) in
  let _w = ip_write(fd, out, 16) in
  ((_c + _w) & 0);

// FNV-1a 64-bit over [buf, buf+len)
/// Folds one input byte into the running 64-bit FNV-1a hash state.
effect(mmap) fn ip_fnv_step(ctx:int, i:int) -> int =
  let len = buf_u64(ctx, 8) in
  i >= len ? ctx :
  (let buf = buf_u64(ctx, 0) in
   let h = buf_u64(ctx, 16) in
   let b = ip_cb(buf, i) in
   let h2 = (h ^ b) * 1099511628211 in
   let _p = bslice_put_u64_le(ctx, 16, h2) in
   ctx + (_p & 0));

/// Computes the 64-bit FNV-1a hash of buf over len bytes.
effect(mmap) fn ip_fnv1a(ctx:int, buf:int, len:int) -> int =
  let _0 = bslice_put_u64_le(ctx, 0, buf) in
  let _1 = bslice_put_u64_le(ctx, 8, len) in
  let _2 = bslice_put_u64_le(ctx, 16, 0 - 3750763034362895579) in
  let c1 = iterate(ip_fnv_step, len, ctx + ((_0 + _1 + _2) & 0)) in
  buf_u64(c1, 16);

// Read file up to 262143 bytes with O_NOFOLLOW.
// Stores length in ctx+0, returns 0 on OK, 2 on ELOOP (-40), 1 on open/read error.
/// Reads one chunk from the open file descriptor into buf during ip_read_nofollow.
effect(openat, read, close, mmap) fn ip_read_step(ctx:int, i:int) -> int =
  let done = buf_u64(ctx, 24) in
  done != 0 ? ctx :
  (let fd = buf_u64(ctx, 8) in
   let buf = buf_u64(ctx, 16) in
   let tot = buf_u64(ctx, 0) in
   let rem = 262143 - tot in
   rem <= 0 ? (let _z = bslice_put_u64_le(ctx, 24, 1) in ctx + (_z & 0)) :
   (let n = ip_read(fd, buf + tot, rem) in
    n <= 0 ? (let _z = bslice_put_u64_le(ctx, 24, 1) in ctx + (_z & 0)) :
    (let _z = bslice_put_u64_le(ctx, 0, tot + n) in ctx + (_z & 0))));

/// Opens path with O_NOFOLLOW and reads its contents into buf.
effect(openat, read, close, mmap) fn ip_read_nofollow(path:int, buf:int, ctx:int) -> int =
  let fd = ip_open_ro_nf(path) in
  fd == (0 - 40) ? 2 :
  fd < 0 ? 1 :
  (let _0 = bslice_put_u64_le(ctx, 0, 0) in
   let _1 = bslice_put_u64_le(ctx, 8, fd) in
   let _2 = bslice_put_u64_le(ctx, 16, buf) in
   let _3 = bslice_put_u64_le(ctx, 24, 0) in
   let _c = iterate(ip_read_step, 256, ctx + ((_0 + _1 + _2 + _3) & 0)) in
   let _cl = ip_close(fd) in
   let tot = buf_u64(ctx, 0) in
   let _z = ip_put(buf, tot, 0) in
   ((_c + _cl + _z) & 0));

// Substring search: returns 1 if needle[0..nlen) in hay[0..hlen)
/// Compares one byte pair at offset j during ip_match_at.
effect(mmap) fn ip_match_at_step(ctx:int, j:int) -> int =
  let ok = buf_u64(ctx, 24) in
  ok != 1 ? ctx :
  (let hay = buf_u64(ctx, 0) in
   let pos = buf_u64(ctx, 8) in
   let ndl = buf_u64(ctx, 16) in
   ip_cb(hay, pos + j) != ip_cb(ndl, j) ? (let _z = bslice_put_u64_le(ctx, 24, 0) in ctx + (_z & 0)) : ctx);

/// Returns 1 if needle ndl of length nlen matches haystack hay at pos.
effect(mmap) fn ip_match_at(mctx:int, hay:int, pos:int, ndl:int, nlen:int) -> int =
  let _0 = bslice_put_u64_le(mctx, 0, hay) in
  let _1 = bslice_put_u64_le(mctx, 8, pos) in
  let _2 = bslice_put_u64_le(mctx, 16, ndl) in
  let _3 = bslice_put_u64_le(mctx, 24, 1) in
  let _c = iterate(ip_match_at_step, nlen, mctx + ((_0 + _1 + _2 + _3) & 0)) in
  buf_u64(mctx, 24);

/// Checks one haystack offset during ip_find_sub substring search.
effect(mmap) fn ip_find_step(ctx:int, i:int) -> int =
  let found = buf_u64(ctx, 32) in
  found != 0 ? ctx :
  (let hay = buf_u64(ctx, 0) in
   let ndl = buf_u64(ctx, 8) in
   let nlen = buf_u64(ctx, 16) in
   let mctx = buf_u64(ctx, 24) in
   ip_match_at(mctx, hay, i, ndl, nlen) == 1 ?
     (let _0 = bslice_put_u64_le(ctx, 32, 1) in
      let _1 = bslice_put_u64_le(ctx, 40, i) in
      ctx + ((_0 + _1) & 0)) :
     ctx);

// Returns offset if found, -1 if not found.
/// Returns the first offset of ndl (length nlen) in hay (length hlen), or -1.
effect(mmap) fn ip_find_sub(ctx:int, mctx:int, hay:int, hlen:int, ndl:int, nlen:int) -> int =
  nlen <= 0 ? 0 :
  nlen > hlen ? (0 - 1) :
  (let _0 = bslice_put_u64_le(ctx, 0, hay) in
   let _1 = bslice_put_u64_le(ctx, 8, ndl) in
   let _2 = bslice_put_u64_le(ctx, 16, nlen) in
   let _3 = bslice_put_u64_le(ctx, 24, mctx) in
   let _4 = bslice_put_u64_le(ctx, 32, 0) in
   let _5 = bslice_put_u64_le(ctx, 40, 0) in
   let lim = (hlen - nlen) + 1 in
   let _c = iterate(ip_find_step, lim, ctx + ((_0 + _1 + _2 + _3 + _4 + _5) & 0)) in
   buf_u64(ctx, 32) == 1 ? buf_u64(ctx, 40) : (0 - 1));

// Count top-level objects in JSON "routes":[{...},...]
// state: 0=seeking '[', 1=inside array, 2=done_ok
/// Scans one byte position for route entries during ip_count_routes.
effect(mmap) fn ip_routes_step(ctx:int, i:int) -> int =
  let st = buf_u64(ctx, 16) in
  st == 2 ? ctx :
  (let buf = buf_u64(ctx, 0) in
   let c = ip_cb(buf, i) in
   st == 0 ?
     (c == 91 ? (let _z = bslice_put_u64_le(ctx, 16, 1) in ctx + (_z & 0)) : ctx) :
   (let in_str = buf_u64(ctx, 32) in
    let esc = buf_u64(ctx, 40) in
    in_str == 1 ?
      (esc == 1 ? (let _z = bslice_put_u64_le(ctx, 40, 0) in ctx + (_z & 0)) :
       c == 92 ? (let _z = bslice_put_u64_le(ctx, 40, 1) in ctx + (_z & 0)) :
       c == 34 ? (let _z = bslice_put_u64_le(ctx, 32, 0) in ctx + (_z & 0)) :
       ctx) :
    (c == 34 ? (let _z = bslice_put_u64_le(ctx, 32, 1) in ctx + (_z & 0)) :
     (let depth = buf_u64(ctx, 24) in
      c == 123 ?
        (let _0 = depth == 0 ? bslice_put_u64_le(ctx, 48, buf_u64(ctx, 48) + 1) : 0 in
         let _1 = bslice_put_u64_le(ctx, 24, depth + 1) in
         ctx + ((_0 + _1) & 0)) :
      c == 125 ?
        (let _0 = depth > 0 ? bslice_put_u64_le(ctx, 24, depth - 1) : 0 in
         ctx + (_0 & 0)) :
      (c == 93 && depth == 0) ?
        (let _0 = bslice_put_u64_le(ctx, 16, 2) in ctx + (_0 & 0)) :
      ctx))));

// Returns count >= 0 on success, -1 on malformed/missing.
/// Counts route entries under the keybuf section inside the loaded YAML/JSON buffer.
effect(mmap) fn ip_count_routes(ctx:int, fctx:int, mctx:int, buf:int, len:int, keybuf:int) -> int =
  let klen = ip_s_routes_key(keybuf) in
  let pos = ip_find_sub(fctx, mctx, buf, len, keybuf, klen) in
  pos < 0 ? (0 - 1) :
  (let start = pos + klen in
   let rem = len - start in
   rem <= 0 ? (0 - 1) :
   (let _0 = bslice_put_u64_le(ctx, 0, buf + start) in
    let _1 = bslice_put_u64_le(ctx, 8, rem) in
    let _2 = bslice_put_u64_le(ctx, 16, 0) in
    let _3 = bslice_put_u64_le(ctx, 24, 0) in
    let _4 = bslice_put_u64_le(ctx, 32, 0) in
    let _5 = bslice_put_u64_le(ctx, 40, 0) in
    let _6 = bslice_put_u64_le(ctx, 48, 0) in
    let _c = iterate(ip_routes_step, rem, ctx + ((_0 + _1 + _2 + _3 + _4 + _5 + _6) & 0)) in
    buf_u64(ctx, 16) == 2 ? buf_u64(ctx, 48) : (0 - 1)));

/// Runs embedded FNV-1a and route-counting self-tests, returning 0 on pass.
effect(mmap, write) fn ip_run_selftest(mem:int) -> int =
  let ob = mem + 0 in
  let sb = mem + 256 in
  let nb = mem + 512 in
  let ctx = mem + 1024 in
  let fctx = mem + 1280 in
  let mctx = mem + 1536 in
  let yl = ip_s_sample_y(sb) in
  let nl = ip_s_services(nb) in
  let has_s = ip_find_sub(fctx, mctx, sb, yl, nb, nl) >= 0 ? 1 : 0 in
  let jl = ip_s_sample_j(sb) in
  let cnt = ip_count_routes(ctx, fctx, mctx, sb, jl, nb) in
  let al = ip_s_abc(sb) in
  let h = ip_fnv1a(ctx, sb, al) in
  let ok = (has_s == 1 && cnt == 2 && h == fnv_abc_expected()) ? 1 : 0 in
  let l = ok == 1 ? ip_s_st_pass(ob) : ip_s_st_fail(ob) in
  let _w = ip_emit_b(1, ob, l) in
  (ok == 1 ? 0 : 1) + (_w & 0);

/// Validates the target GOST config file with O_NOFOLLOW and prints its status.
effect(openat, read, close, mmap, write) fn ip_run_check_gost(mem:int, fbuf:int, path:int) -> int =
  let ob = mem + 0 in
  let nb = mem + 512 in
  let ctx = mem + 1024 in
  let fctx = mem + 1280 in
  let mctx = mem + 1536 in
  let tmp = mem + 1792 in
  let rrc = ip_read_nofollow(path, fbuf, ctx) in
  rrc == 2 ? (let l = ip_s_cg_sym(ob) in let _w = ip_emit_b(1, ob, l) in 2 + (_w & 0)) :
  (let flen = buf_u64(ctx, 0) in
   (rrc != 0 || flen == 0) ? (let l = ip_s_cg_empty(ob) in let _w = ip_emit_b(1, ob, l) in 1 + (_w & 0)) :
   (let nl = ip_s_services(nb) in
    let ok = ip_find_sub(fctx, mctx, fbuf, flen, nb, nl) >= 0 ? 1 : 0 in
    let h = ip_fnv1a(ctx, fbuf, flen) in
    let l1 = ok == 1 ? ip_s_cg_ok1(ob) : ip_s_cg_ok0(ob) in
    let _w1 = ip_emit_b(1, ob, l1) in
    let _w2 = ip_emit_u64(1, ctx, tmp, flen) in
    let l3 = ip_s_fnv(ob) in
    let _w3 = ip_emit_b(1, ob, l3) in
    let _w4 = ip_emit_hex64(1, ctx, tmp, h) in
    let l5 = ok == 1 ? ip_s_end0(ob) : ip_s_end1(ob) in
    let _w5 = ip_emit_b(1, ob, l5) in
    (ok == 1 ? 0 : 1) + ((_w1 + _w2 + _w3 + _w4 + _w5) & 0)));

/// Computes and prints the 64-bit FNV-1a hex hash of the target GOST config file.
effect(openat, read, close, mmap, write) fn ip_run_hash_gost(mem:int, fbuf:int, path:int) -> int =
  let ob = mem + 0 in
  let ctx = mem + 1024 in
  let tmp = mem + 1792 in
  let rrc = ip_read_nofollow(path, fbuf, ctx) in
  rrc == 2 ? 2 :
  (let flen = buf_u64(ctx, 0) in
   (rrc != 0 || flen == 0) ? (let l = ip_s_missing(ob) in let _w = ip_emit_b(1, ob, l) in 0 + (_w & 0)) :
   (let h = ip_fnv1a(ctx, fbuf, flen) in
    let _w1 = ip_emit_hex64(1, ctx, tmp, h) in
    let l2 = ip_s_nl(ob) in
    let _w2 = ip_emit_b(1, ob, l2) in
    0 + ((_w1 + _w2) & 0)));

/// Counts and prints the number of routes parsed from the target config file.
effect(openat, read, close, mmap, write) fn ip_run_count_routes(mem:int, fbuf:int, path:int) -> int =
  let ob = mem + 0 in
  let nb = mem + 512 in
  let ctx = mem + 1024 in
  let fctx = mem + 1280 in
  let mctx = mem + 1536 in
  let tmp = mem + 1792 in
  let rrc = ip_read_nofollow(path, fbuf, ctx) in
  rrc == 2 ? (let l = ip_s_zero_nl(ob) in let _w = ip_emit_b(1, ob, l) in 2 + (_w & 0)) :
  (let flen = buf_u64(ctx, 0) in
   (rrc != 0 || flen == 0) ? (let l = ip_s_zero_nl(ob) in let _w = ip_emit_b(1, ob, l) in 1 + (_w & 0)) :
   (let cnt = ip_count_routes(ctx, fctx, mctx, fbuf, flen, nb) in
    cnt < 0 ? (let l = ip_s_zero_nl(ob) in let _w = ip_emit_b(1, ob, l) in 1 + (_w & 0)) :
    (let _w1 = ip_emit_u64(1, ctx, tmp, cnt) in
     let l2 = ip_s_nl(ob) in
     let _w2 = ip_emit_b(1, ob, l2) in
     0 + ((_w1 + _w2) & 0))));

/// Allocates scratch buffers, dispatches CLI mode, and returns process exit code.
effect(openat, read, close, mmap, write) fn ip_main() -> int =
  let mem = ip_mmap_rw(4096) in
  let fbuf = ip_mmap_rw(262144) in
  let ob = mem + 0 in
  let lit = mem + 2048 in
  let argc = cli_argc() in
  let _l1 = ip_s_selftest(lit) in
  (argc == 2 && ip_streq(cli_argv_ptr(1), lit) == 1) ? ip_run_selftest(mem) :
  (let _l2 = ip_s_check_gost(lit) in
   (argc == 3 && ip_streq(cli_argv_ptr(1), lit) == 1) ? ip_run_check_gost(mem, fbuf, cli_argv_ptr(2)) :
   (let _l3 = ip_s_hash_gost(lit) in
    (argc == 3 && ip_streq(cli_argv_ptr(1), lit) == 1) ? ip_run_hash_gost(mem, fbuf, cli_argv_ptr(2)) :
    (let _l4 = ip_s_count_rt(lit) in
     (argc == 3 && ip_streq(cli_argv_ptr(1), lit) == 1) ? ip_run_count_routes(mem, fbuf, cli_argv_ptr(2)) :
     (let l = ip_s_usage(ob) in let _w = ip_emit_b(2, ob, l) in 1 + (_w & 0)))));

/// Entry point delegating execution to ip_main.
fn main() -> int = ip_main();
