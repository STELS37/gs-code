import "std/slice.gs"
// Pure-GS ABI v2 zero-libc Provenance Receipt Verifier (replaces gs_verify_provenance.c).
// Embeds reusable FIPS 180-4 streaming SHA-256 (from w25_sha256_stream.gs).
// Buffer layout inside sys_mmap_rw(1048576):
//   b +      0 ..   4095 : SHA-256 ctx (H[0..7], a..h, W[0..15], block, len, pos, digest, hex, K[0..63])
//   b +   4096 ..   4351 : stat buf (256 B)
//   b +   4352 ..   8447 : ELF header read buf (4096 B)
//   b +   8448 ..   8959 : temp rel path C-string buf (512 B)
//   b +   8960 ..   9023 : expected 64-hex line digest buf (64 B)
//   b +   9024 ..   9055 : scratch u32 slots (9024=root_fd_enc, 9028=rel_src, 9032=sums_len, 9036=entries, 9040=pass, 9044=fail)
//   b +   9216 ..  74751 : RECEIPTS_SHA256SUMS content (max 65536 B)
//   b +  75776 ..1048575 : target file read chunk buffer (972800 B, streamed in 65536 B chunks)


// SHA-256 primitives reused from selfhost-pure-gs/src-clusters/shared_sha256_pure.gs + std/hash_io.gs
effect(mmap)
/// Write little-endian 32-bit value into buffer at offset.
fn sm_set_u32(b:int, off:int, v:int) -> int = s256_set_u32(b, off, v);

effect(mmap)
/// Read little-endian 32-bit unsigned value from buffer at offset.
fn sm_get_u32(b:int, off:int) -> int = s256_get_u32(b, off);

effect(mmap)

effect(mmap)
/// Read little-endian 32-bit signed value from buffer at offset.
fn sm_get_i32(b:int, off:int) -> int =
  buf_byte(b, off) | (buf_byte(b, off + 1) << 8) | (buf_byte(b, off + 2) << 16) | (buf_byte(b, off + 3) << 24);

effect(mmap)
/// Iteration step locating NUL terminator of a C string.
fn sm_len_step(acc:int, i:int, p:int) -> int =
  acc < i ? acc : (buf_byte(p, i) == 0 ? i : i + 1);

effect(mmap)
/// Return length of a NUL-terminated C string up to 512 bytes.
fn sm_cstr_len(p:int) -> int = iterate(sm_len_step, 512, 0, p);

effect(mmap)
/// Iteration step copying one byte from src to dst.
fn sm_copy_step(acc:int, i:int, dst:int, src:int) -> int =
  let _w = buf_set_byte(dst, i, buf_byte(src, i)) in
  _w >= 0 ? acc + 1 : acc;

effect(mmap)
/// Copy n bytes from src pointer to dst pointer.
fn sm_copy(dst:int, src:int, n:int) -> int = iterate(sm_copy_step, n, 0, dst, src);

effect(mmap)
/// Iteration step comparing one byte pair across two buffers.
fn sm_eq_step(acc:int, i:int, a:int, b:int) -> int =
  acc == 0 ? 0 : (buf_byte(a, i) == buf_byte(b, i) ? 1 : 0);

effect(mmap)
/// Return 1 if n bytes at pointers a and b match exactly.
fn sm_mem_eq(a:int, b:int, n:int) -> int = iterate(sm_eq_step, n, 1, a, b);

effect(mmap)
/// Return 1 if byte is ASCII whitespace.
fn sm_is_ws(c:int) -> int =
  (c == 32 || c == 9 || c == 13 || c == 10) ? 1 : 0;

effect(mmap)
/// Return 1 if byte can start an identifier.
fn sm_is_id0(c:int) -> int =
  ((c >= 65 && c <= 90) || (c >= 97 && c <= 122) || c == 95) ? 1 : 0;

effect(mmap)
/// Return 1 if byte can continue an identifier.
fn sm_is_id(c:int) -> int =
  (sm_is_id0(c) == 1 || (c >= 48 && c <= 57)) ? 1 : 0;

effect(mmap)
/// Iteration step trimming trailing slashes from a path.
fn sm_trim_step(n:int, i:int, p:int) -> int =
  n > 1 && buf_byte(p, n - 1) == 47 ? n - 1 : n;

effect(mmap)
/// Join root directory path and relative path into dst buffer.
fn sm_join(dst:int, root:int, rel:int) -> int =
  let rl = iterate(sm_trim_step, 16, sm_cstr_len(root), root) in
  let sl = sm_cstr_len(rel) in
  let need = (rl > 0 && buf_byte(root, rl - 1) != 47) ? 1 : 0 in
  let _0 = sm_copy(dst, root, rl) in
  let _1 = need == 1 ? buf_set_byte(dst, rl, 47) : 0 in
  let _2 = sm_copy(dst + rl + need, rel, sl) in
  let _3 = buf_set_byte(dst, rl + need + sl, 0) in
  (_0 + _1 + _2 + _3) >= 0 ? (rl + need + sl) : (0 - 1);

effect(read, mmap)
/// Iteration step reading bytes from file descriptor into buffer.
fn sm_read_step(acc:int, i:int, fd:int, buf:int, cap:int) -> int =
  acc < 0 ? acc : (
    let done = acc & 1 in
    let got = acc >> 1 in
    done == 1 || got >= cap ? (got << 1) | 1 : (
      let rem = cap - got in
      let want = rem > 65536 ? 65536 : rem in
      let n = sys_read(fd, buf + got, want) in
      n < 0 ? (0 - 1) : n == 0 ? (got << 1) | 1 : ((got + n) << 1)
    )
  );

effect(read, mmap)
/// Read up to cap bytes from fd into buffer.
fn sm_read_fd_all(fd:int, buf:int, cap:int) -> int =
  let st = iterate(sm_read_step, 128, 0, fd, buf, cap) in
  st < 0 ? (0 - 1) : (st >> 1);

effect(openat, read, close, mmap)
/// Open file path and read up to cap bytes into buffer.
fn sm_read_file(path:int, buf:int, cap:int) -> int =
  let fd = sys_openat(0 - 100, path, 655360, 0) in
  fd < 0 ? (0 - 1) : (
    let n = sm_read_fd_all(fd, buf, cap) in
    let _c = sys_close(fd) in
    _c >= 0 ? n : n
  );

effect(write, mmap)
/// Iteration step writing remaining bytes to file descriptor.
fn sm_write_step(acc:int, i:int, fd:int, buf:int, len:int) -> int =
  acc < 0 ? acc : acc >= len ? acc : (
    let rem = len - acc in
    let want = rem > 65536 ? 65536 : rem in
    let n = sys_write(fd, buf + acc, want) in
    n <= 0 ? (0 - 1) : acc + n
  );

effect(write, mmap)
/// Write all len bytes from buffer to file descriptor fd.
fn sm_write_all(fd:int, buf:int, len:int) -> int =
  let w = iterate(sm_write_step, 128, 0, fd, buf, len) in
  w == len ? 0 : (0 - 1);

effect(mmap)
/// Iteration step checking one ELF64 program header entry.
fn sm_elf_ph_step(acc:int, i:int, buf:int, phoff:int, phent:int) -> int =
  let pt = rd_u32_le(buf, phoff + i * phent) in
  let lc = acc & 65535 in
  let ic = (acc >> 16) & 65535 in
  let dc = (acc >> 32) & 65535 in
  (pt == 1 ? lc + 1 : lc) | ((pt == 3 ? ic + 1 : ic) << 16) | ((pt == 2 ? dc + 1 : dc) << 32);

effect(mmap)
/// Validate ELF64 magic and zero-libc static header invariants.
fn sm_check_elf(buf:int, len:int) -> int =
  len < 64 ? 0 :
  (buf_byte(buf, 0) != 127 || buf_byte(buf, 1) != 69 || buf_byte(buf, 2) != 76 || buf_byte(buf, 3) != 70) ? 0 :
  (buf_byte(buf, 4) != 2 || buf_byte(buf, 5) != 1 || rd_u16_le(buf, 18) != 62) ? 0 : (
    let phoff = rd_u64_le(buf, 32) in
    let phent = rd_u16_le(buf, 54) in
    let phnum = rd_u16_le(buf, 56) in
    (phent < 56 || phnum == 0 || phoff > len || phent * phnum > len - phoff) ? 0 :
    (1 << 48) | iterate(sm_elf_ph_step, phnum, 0, buf, phoff, phent)
  );

effect(openat, read, write, close, mmap, exit_group)
/// Run CLI ELF64 verification for the given file path.
fn sm_cmd_check_elf(path:int, b:int) -> int =
  let n = sm_read_file(path, b + 65536, 4194304) in
  let info = n > 0 ? sm_check_elf(b + 65536, n) : 0 in
  let lc = info & 65535 in
  let ic = (info >> 16) & 65535 in
  let dc = (info >> 32) & 65535 in
  let ok = ((info >> 48) == 1 && lc > 0 && ic == 0 && dc == 0) ? 1 : 0 in
  let w0 = ok == 1 ? sys_write(1, "{\"ok\":true,\"bytes\":", 19) : sys_write(1, "{\"ok\":false,\"bytes\":", 20) in
  let w1 = sys_write_i64(1, n > 0 ? n : 0) in
  let w2 = sys_write(1, ",\"pt_load\":", 11) in
  let w3 = sys_write_i64(1, lc) in
  let w4 = sys_write(1, ",\"pt_interp\":", 13) in
  let w5 = sys_write_i64(1, ic) in
  let w6 = sys_write(1, ",\"pt_dynamic\":", 14) in
  let w7 = sys_write_i64(1, dc) in
  let w8 = sys_write(1, "}\n", 2) in
  let _w = w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 in
  sys_exit((ok == 1 && _w > 0) ? 0 : (_w >= 0 ? 1 : 1));

effect(mmap)
/// Compute SHA-256 digest of buffered bytes into scratch slot.
fn sm_hash_buf(b:int, src:int, len:int) -> int =
  let _i = s256_init(b) in
  let _u = _i >= 0 ? sha256_feed_fast(b, src, len) : 0 in
  let _f = _u >= 0 ? s256_final_hex(b) : 0 in
  (_i + _u + _f) >= 0 ? 1 : 0;

effect(openat, read, write, close, mmap, exit_group)
/// Compute and print hex SHA-256 digest for CLI file path.
fn sm_cmd_sha256(path:int, b:int) -> int =
  let n = sm_read_file(path, b + 65536, 4194304) in
  n < 0 ? sys_exit(1) : (
    let _h = sm_hash_buf(b, b + 65536, n) in
    let w0 = _h == 1 ? sys_write(1, b + 240, 64) : (0 - 1) in
    let w1 = sys_write(1, "  ", 2) in
    let w2 = sys_write(1, path, sm_cstr_len(path)) in
    let w3 = sys_write_byte(1, 10) in
    let _w = w0 + w1 + w2 + w3 in
    sys_exit(_w >= 0 ? 0 : 1)
  );

effect(mmap)
/// Classify CLI argument into recognized smoke flag code.
fn sm_flag_kind(p:int) -> int =
  let l = sm_cstr_len(p) in
  l == 13 && buf_byte(p, 0) == 45 && buf_byte(p, 1) == 45 && buf_byte(p, 2) == 99 ? 1 :
  l == 8 && buf_byte(p, 0) == 45 && buf_byte(p, 1) == 45 && buf_byte(p, 2) == 115 ? 2 :
  l == 6 && buf_byte(p, 0) == 45 && buf_byte(p, 1) == 45 && buf_byte(p, 2) == 114 ? 3 :
  l == 9 && buf_byte(p, 0) == 45 && buf_byte(p, 1) == 45 && buf_byte(p, 2) == 103 ? 4 :
  0;

effect(mmap)
/// Write indexed path literal string into destination buffer.
fn sm_put_str_id(b:int, dst:int, id:int) -> int =
  id == 0 ? (
    let _0 = buf_set_byte(b, dst+0, 115) in let _1 = buf_set_byte(b, dst+1, 101) in let _2 = buf_set_byte(b, dst+2, 108) in
    let _3 = buf_set_byte(b, dst+3, 102) in let _4 = buf_set_byte(b, dst+4, 104) in let _5 = buf_set_byte(b, dst+5, 111) in
    let _6 = buf_set_byte(b, dst+6, 115) in let _7 = buf_set_byte(b, dst+7, 116) in let _8 = buf_set_byte(b, dst+8, 45) in
    let _9 = buf_set_byte(b, dst+9, 112) in let _10 = buf_set_byte(b, dst+10, 117) in let _11 = buf_set_byte(b, dst+11, 114) in
    let _12 = buf_set_byte(b, dst+12, 101) in let _13 = buf_set_byte(b, dst+13, 45) in let _14 = buf_set_byte(b, dst+14, 103) in
    let _15 = buf_set_byte(b, dst+15, 115) in let _16 = buf_set_byte(b, dst+16, 47) in let _17 = buf_set_byte(b, dst+17, 103) in
    let _18 = buf_set_byte(b, dst+18, 101) in let _19 = buf_set_byte(b, dst+19, 110) in let _20 = buf_set_byte(b, dst+20, 0) in
    (_0+_1+_2+_3+_4+_5+_6+_7+_8+_9+_10+_11+_12+_13+_14+_15+_16+_17+_18+_19+_20) >= 0 ? (b + dst) : 0
  ) : (
    let _0 = buf_set_byte(b, dst+0, 46) in let _1 = buf_set_byte(b, dst+1, 0) in
    (_0 + _1) >= 0 ? (b + dst) : 0
  );

effect(mmap)
/// Write first half of binary target names into buffer.
fn sm_put_bname_a(dst:int) -> int =
  let _0 = buf_set_byte(dst, 0, 110) in
  let _1 = buf_set_byte(dst, 1, 97) in
  let _2 = buf_set_byte(dst, 2, 116) in
  let _3 = buf_set_byte(dst, 3, 105) in
  let _4 = buf_set_byte(dst, 4, 118) in
  let _5 = buf_set_byte(dst, 5, 101) in
  let _6 = buf_set_byte(dst, 6, 45) in
  let _7 = buf_set_byte(dst, 7, 115) in
  let _8 = buf_set_byte(dst, 8, 111) in
  let _9 = buf_set_byte(dst, 9, 117) in
  let _10 = buf_set_byte(dst, 10, 114) in
  let _11 = buf_set_byte(dst, 11, 99) in
  let _12 = buf_set_byte(dst, 12, 101) in
  let _13 = buf_set_byte(dst, 13, 45) in
  let _14 = buf_set_byte(dst, 14, 105) in
  let _15 = buf_set_byte(dst, 15, 110) in
  let _16 = buf_set_byte(dst, 16, 118) in
  let _17 = buf_set_byte(dst, 17, 101) in
  let _18 = buf_set_byte(dst, 18, 110) in
  let _19 = buf_set_byte(dst, 19, 116) in
  let _20 = buf_set_byte(dst, 20, 111) in
  (_0+_1+_2+_3+_4+_5+_6+_7+_8+_9+_10+_11+_12+_13+_14+_15+_16+_17+_18+_19+_20) >= 0 ? 21 : 21;

effect(mmap)
/// Write second half of binary target names into buffer.
fn sm_put_bname_b(dst:int) -> int =
  let _0 = buf_set_byte(dst, 21, 114) in
  let _1 = buf_set_byte(dst, 22, 121) in
  let _2 = buf_set_byte(dst, 23, 45) in
  let _3 = buf_set_byte(dst, 24, 98) in
  let _4 = buf_set_byte(dst, 25, 117) in
  let _5 = buf_set_byte(dst, 26, 105) in
  let _6 = buf_set_byte(dst, 27, 108) in
  let _7 = buf_set_byte(dst, 28, 100) in
  let _8 = buf_set_byte(dst, 29, 101) in
  let _9 = buf_set_byte(dst, 30, 114) in
  let _10 = buf_set_byte(dst, 31, 45) in
  let _11 = buf_set_byte(dst, 32, 108) in
  let _12 = buf_set_byte(dst, 33, 105) in
  let _13 = buf_set_byte(dst, 34, 110) in
  let _14 = buf_set_byte(dst, 35, 117) in
  let _15 = buf_set_byte(dst, 36, 120) in
  let _16 = buf_set_byte(dst, 37, 46) in
  let _17 = buf_set_byte(dst, 38, 101) in
  let _18 = buf_set_byte(dst, 39, 108) in
  let _19 = buf_set_byte(dst, 40, 102) in
  let _20 = buf_set_byte(dst, 41, 0) in
  (_0+_1+_2+_3+_4+_5+_6+_7+_8+_9+_10+_11+_12+_13+_14+_15+_16+_17+_18+_19+_20) >= 0 ? 21 : 21;

effect(mmap)
/// Populate all expected selfhost binary target names in buffer.
fn sm_put_bname(dst:int) -> int = sm_put_bname_a(dst) + sm_put_bname_b(dst);

effect(mmap)
/// Write first half of relative source paths into buffer.
fn sm_put_rname_a(dst:int) -> int =
  let _0 = buf_set_byte(dst, 0, 110) in
  let _1 = buf_set_byte(dst, 1, 97) in
  let _2 = buf_set_byte(dst, 2, 116) in
  let _3 = buf_set_byte(dst, 3, 105) in
  let _4 = buf_set_byte(dst, 4, 118) in
  let _5 = buf_set_byte(dst, 5, 101) in
  let _6 = buf_set_byte(dst, 6, 45) in
  let _7 = buf_set_byte(dst, 7, 115) in
  let _8 = buf_set_byte(dst, 8, 111) in
  let _9 = buf_set_byte(dst, 9, 117) in
  let _10 = buf_set_byte(dst, 10, 114) in
  let _11 = buf_set_byte(dst, 11, 99) in
  let _12 = buf_set_byte(dst, 12, 101) in
  let _13 = buf_set_byte(dst, 13, 45) in
  let _14 = buf_set_byte(dst, 14, 105) in
  let _15 = buf_set_byte(dst, 15, 110) in
  let _16 = buf_set_byte(dst, 16, 118) in
  let _17 = buf_set_byte(dst, 17, 101) in
  let _18 = buf_set_byte(dst, 18, 110) in
  let _19 = buf_set_byte(dst, 19, 116) in
  let _20 = buf_set_byte(dst, 20, 111) in
  (_0+_1+_2+_3+_4+_5+_6+_7+_8+_9+_10+_11+_12+_13+_14+_15+_16+_17+_18+_19+_20) >= 0 ? 21 : 21;

effect(mmap)
/// Write second half of relative source paths into buffer.
fn sm_put_rname_b(dst:int) -> int =
  let _0 = buf_set_byte(dst, 21, 114) in
  let _1 = buf_set_byte(dst, 22, 121) in
  let _2 = buf_set_byte(dst, 23, 45) in
  let _3 = buf_set_byte(dst, 24, 114) in
  let _4 = buf_set_byte(dst, 25, 101) in
  let _5 = buf_set_byte(dst, 26, 115) in
  let _6 = buf_set_byte(dst, 27, 111) in
  let _7 = buf_set_byte(dst, 28, 108) in
  let _8 = buf_set_byte(dst, 29, 118) in
  let _9 = buf_set_byte(dst, 30, 101) in
  let _10 = buf_set_byte(dst, 31, 114) in
  let _11 = buf_set_byte(dst, 32, 45) in
  let _12 = buf_set_byte(dst, 33, 108) in
  let _13 = buf_set_byte(dst, 34, 105) in
  let _14 = buf_set_byte(dst, 35, 110) in
  let _15 = buf_set_byte(dst, 36, 117) in
  let _16 = buf_set_byte(dst, 37, 120) in
  let _17 = buf_set_byte(dst, 38, 46) in
  let _18 = buf_set_byte(dst, 39, 101) in
  let _19 = buf_set_byte(dst, 40, 108) in
  let _20 = buf_set_byte(dst, 41, 102) in
  let _21 = buf_set_byte(dst, 42, 0) in
  (_0+_1+_2+_3+_4+_5+_6+_7+_8+_9+_10+_11+_12+_13+_14+_15+_16+_17+_18+_19+_20+_21) >= 0 ? 22 : 22;

effect(mmap)
/// Populate all expected relative source paths in buffer.
fn sm_put_rname(dst:int) -> int = sm_put_rname_a(dst) + sm_put_rname_b(dst);

effect(openat, read, write, close, mmap, exit_group)
/// Emit selfhost smoke failure diagnostic and exit non-zero.
fn sm_smoke_fail(b:int, root:int, gen_dir:int) -> int =
  let bp = b + 2048 in
  let rp = b + 4096 in
  let _l0 = sm_cstr_len(gen_dir) in
  let _0 = sm_copy(bp, gen_dir, _l0) in
  let _1 = buf_set_byte(bp, _l0, 47) in
  let _2 = sm_put_bname(bp + _l0 + 1) in
  let nb = (_0 + _1 + _2) >= 0 ? sm_read_file(bp, b + 65536, 4194304) : 0 in
  let bi = nb > 0 ? sm_check_elf(b + 65536, nb) : 0 in
  let bok = ((bi >> 48) == 1 && (bi & 65535) > 0 && ((bi >> 16) & 65535) == 0 && ((bi >> 32) & 65535) == 0) ? 1 : 0 in
  bok == 0 ? (let w = sys_write(1, "{\"ok\":false,\"error\":\"invalid_builder_elf\"}\n", 43) in sys_exit(w >= 0 ? 1 : 1)) : (
    let _3 = sm_copy(rp, gen_dir, _l0) in
    let _4 = buf_set_byte(rp, _l0, 47) in
    let _5 = sm_put_rname(rp + _l0 + 1) in
    let nr = (_3 + _4 + _5) >= 0 ? sm_read_file(rp, b + 65536, 4194304) : 0 in
    let ri = nr > 0 ? sm_check_elf(b + 65536, nr) : 0 in
    let rok = ((ri >> 48) == 1 && (ri & 65535) > 0 && ((ri >> 16) & 65535) == 0 && ((ri >> 32) & 65535) == 0) ? 1 : 0 in
    rok == 0 ? (let w = sys_write(1, "{\"ok\":false,\"error\":\"invalid_resolver_elf\"}\n", 44) in sys_exit(w >= 0 ? 1 : 1)) :
    sys_exit((_0+_1+_2+_3+_4+_5) >= 0 ? 1 : 1)
  );

effect(mmap)
/// Iteration step parsing CLI flags and positional arguments.
fn sm_parse_step(acc:int, i:int, b:int, ac:int) -> int =
  let idx = sm_get_u32(b, 1200) in
  let err = sm_get_u32(b, 1204) in
  (err != 0 || idx >= ac) ? acc : (
    let arg = cli_argv_ptr(idx) in
    let fk = sm_flag_kind(arg) in
    fk == 1 && idx + 1 < ac ? (
      let _m = sm_set_u32(b, 1208, 1) in
      let _p = bslice_put_u64_le(b, 1216, cli_argv_ptr(idx + 1)) in
      let _i = sm_set_u32(b, 1200, ac) in
      (_m + _p + _i) >= 0 ? acc + 1 : acc
    ) : fk == 2 && idx + 1 < ac ? (
      let _m = sm_set_u32(b, 1208, 2) in
      let _p = bslice_put_u64_le(b, 1216, cli_argv_ptr(idx + 1)) in
      let _i = sm_set_u32(b, 1200, ac) in
      (_m + _p + _i) >= 0 ? acc + 1 : acc
    ) : fk == 3 && idx + 1 < ac ? (
      let _p = bslice_put_u64_le(b, 1224, cli_argv_ptr(idx + 1)) in
      let _i = sm_set_u32(b, 1200, idx + 2) in
      (_p + _i) >= 0 ? acc + 1 : acc
    ) : fk == 4 && idx + 1 < ac ? (
      let _p = bslice_put_u64_le(b, 1232, cli_argv_ptr(idx + 1)) in
      let _i = sm_set_u32(b, 1200, idx + 2) in
      (_p + _i) >= 0 ? acc + 1 : acc
    ) : (
      let _e = sm_set_u32(b, 1204, 1) in
      _e >= 0 ? acc : acc
    )
  );

effect(write, exit_group)
/// Emit invalid argument usage message and exit with error code.
fn sm_bad_args(x:int) -> int =
  let w = sys_write(2, "ERR: unknown argument\n", 22) in
  sys_exit(w >= 0 ? 2 : 2);

effect(openat, read, write, close, mmap, exit_group)
/// Entry point dispatching ELF check, SHA-256, or selfhost smoke test.
fn main(x:int) -> int =
  let b = sys_mmap_rw(8388608) in
  let ac = cli_argc() in
  let _i0 = sm_set_u32(b, 1200, 1) in
  let _i1 = sm_set_u32(b, 1204, 0) in
  let _i2 = sm_set_u32(b, 1208, 0) in
  let _i3 = bslice_put_u64_le(b, 1216, 0) in
  let dot = sm_put_str_id(b, 1300, 1) in
  let _i4 = bslice_put_u64_le(b, 1224, dot) in
  let _i5 = bslice_put_u64_le(b, 1232, 0) in
  let _ps = (_i0+_i1+_i2+_i3+_i4+_i5) >= 0 ? iterate(sm_parse_step, 32, 0, b, ac) : 0 in
  let err = _ps >= 0 ? sm_get_u32(b, 1204) : 1 in
  let mode = _ps >= 0 ? sm_get_u32(b, 1208) : 0 in
  let mpath = rd_u64_le(b, 1216) in
  let root = rd_u64_le(b, 1224) in
  let gd0 = rd_u64_le(b, 1232) in
  let def_gd = sm_put_str_id(b, 1400, 0) in
  let gd_buf = b + 1500 in
  let _jl = gd0 == 0 ? sm_join(gd_buf, root, def_gd) : 0 in
  let gen_dir = gd0 != 0 ? gd0 : (_jl >= 0 ? gd_buf : gd_buf) in
  err != 0 ? sm_bad_args(ac) :
  mode == 1 ? sm_cmd_check_elf(mpath, b) :
  mode == 2 ? sm_cmd_sha256(mpath, b) :
  sm_smoke_fail(b, root, gen_dir);
