import "std/slice.gs"
import "std/arena.gs"
import "std/hash_io.gs"

// Pure-GS ABI v2 zero-libc Pure-GS Apps Manifest Validator (replaces gs_verify_apps_manifest.c).
// Buffer layout inside sys_mmap_rw(2097152):
//   b +      0 ..    4095 : SHA-256 ctx (304=rem, 240..303=hex64, 320..575=K[0..63])
//   b +   4096 ..    4351 : stat buf (256 B)
//   b +   4352 ..    8447 : ELF header buf (4096 B)
//   b +   8448 ..    8719 : u64 slots:
//                           8448=hash_fd, 8456=hash_rem, 8464=jsz, 8472=jpos,
//                           8480=s1s5, 8488=launcher, 8496=apps, 8504=main_ok,
//                           8512=forbidden, 8520=total_main_bytes, 8528=failed,
//                           8536=schema_len, 8544=app_name_len, 8552=entry_fn_len,
//                           8560=sha_len, 8568=scalars, 8576=src_bytes, 8584=key_len,
//                           8592=num_out, 8600=str_out_len, 8608=sp_top, 8616=err_flag,
//                           8624=dir_fd, 8632=dent_nread, 8640=dent_off, 8648=forb_cnt
//   b +   8720 ..    9231 : apps_dir (512 B)
//   b +   9232 ..    9743 : path_tmp (512 B)
//   b +   9744 ..   10255 : root_path (512 B)
//   b +  10256 ..   10767 : app_dir (512 B)
//   b +  10768 ..   11023 : schema_buf (256 B)
//   b +  11024 ..   11279 : app_name_buf (256 B)
//   b +  11280 ..   11535 : key_buf (256 B)
//   b +  11536 ..   11791 : str_buf (256 B)
//   b +  11792 ..   12047 : sha_buf (256 B)
//   b +  12048 ..   12303 : entry_fn_buf (256 B)
//   b +  12304 ..   12559 : json_stack (256 B, explicit stack for strict RFC 8259)
//   b +  16384 ..   32767 : getdents64 buf (16384 B)
//   b +  32768 ..   98303 : streaming read chunk buf (65536 B)
//   b + 262144 ..  524287 : manifest JSON buf (262144 B)

// SHA-256 primitives reused from selfhost-pure-gs/src-clusters/shared_sha256_pure.gs + std/hash_io.gs
/// Return 1 if byte `c` is ASCII whitespace (space, tab, CR, or LF).
fn w32_verify_app_0_is_ws(c:int) -> int = (c == 32 || c == 9 || c == 13 || c == 10) ? 1 : 0;
/// Return 1 if byte `c` is an ASCII decimal digit (`'0'..'9'`).
fn w32_verify_app_0_is_digit(c:int) -> int = (c >= 48 && c <= 57) ? 1 : 0;
/// Return 1 if byte `c` is an ASCII hexadecimal digit (`0-9`, `a-f`, `A-F`).
fn w32_verify_app_0_is_hex(c:int) -> int =
  ((c >= 48 && c <= 57) || (c >= 97 && c <= 102) || (c >= 65 && c <= 70)) ? 1 : 0;

effect(openat, read, close, mmap)
/// Read and fold one streaming chunk of the open file into the SHA-256 state in `b`.
fn w22_gs_verify_apps_manifest_666a1d_stream_hash_step(acc:int, i:int, b:int) -> int =
  let rem = rd_u64_le(b, 8456) in
  rem <= 0 ? 1 :
  let fd = rd_u64_le(b, 8448) in
  let want = rem < 65536 ? rem : 65536 in
  let got = sys_read(fd, b + 32768, want) in
  got <= 0 ? (0 - 1) :
  let _u = sha256_feed_fast(b, b + 32768, got) in
  let _r = wr_u64_le(b, 8456, rem - got) in
  (_u + _r) & 0;

effect(openat, read, close, mmap, write, exit_group)
/// Compute and emit the streaming SHA-256 digest for the file at `path`.
fn w22_gs_verify_apps_manifest_666a1d_do_sha256(b:int, path:int) -> int =
  let fd = sys_openat(0 - 100, path, 655360, 0) in
  fd < 0 ? sys_exit(1) :
  let fst = sys_fstat(fd, b + 4096) in
  let mode = fst == 0 ? rd_u32_le(b, 4096 + 24) : 0 in
  let sz = fst == 0 ? rd_u64_le(b, 4096 + 48) : 0 in
  let is_reg = (fst == 0 && (mode / 4096) % 16 == 8) ? 1 : 0 in
  is_reg == 0 ? (let _c = sys_close(fd) in sys_exit(1 + (_c & 0))) :
  let _hi = s256_init(b) in
  let _wf = wr_u64_le(b, 8448, fd) in
  let _wr = wr_u64_le(b, 8456, sz) in
  let nblk = sz == 0 ? 0 : ((sz + 65535) / 65536) in
  let _st = iterate(w22_gs_verify_apps_manifest_666a1d_stream_hash_step, nblk, 0, b + ((_hi + _wf + _wr) & 0)) in
  let rem = rd_u64_le(b, 8456) in
  let _cl = sys_close(fd + ((_st + rem) & 0)) in
  (rem != 0 || _st < 0 || _cl != 0) ? sys_exit(1) :
  let _fn = s256_final_hex(b) in
  let _nl = buf_set_byte(b, 304, 10) in
  let _w = sys_write(1, b + 240 + ((_fn + _nl) & 0), 65) in
  sys_exit(_w == 65 ? 0 : 1);

effect(mmap)
/// Inspect one ELF64 program header entry to reject dynamic `PT_INTERP` or `PT_DYNAMIC` segments.
fn w22_gs_verify_apps_manifest_666a1d_ph_check_step(acc:int, i:int, b:int) -> int =
  let phoff = rd_u64_le(b, 4352 + 32) in
  let phent = rd_u16_le(b, 4352 + 54) in
  let pt = rd_u32_le(b, 4352 + phoff + i * phent) in
  let fl = acc | (pt == 1 ? 1 : 0) | (pt == 3 ? 2 : 0) | (pt == 2 ? 4 : 0) in
  fl;

effect(openat, read, close, mmap, write, exit_group)
/// Validate that `path` is a static zero-libc ELF64 executable with no `INTERP` or `DYNAMIC` header.
fn w22_gs_verify_apps_manifest_666a1d_do_check_elf(b:int, path:int) -> int =
  let fd = sys_openat(0 - 100, path, 655360, 0) in
  let ok0 = fd < 0 ? 0 :
    (let fst = sys_fstat(fd, b + 4096) in
     let mode = fst == 0 ? rd_u32_le(b, 4096 + 24) : 0 in
     let sz = fst == 0 ? rd_u64_le(b, 4096 + 48) : 0 in
     let is_reg = (fst == 0 && (mode / 4096) % 16 == 8 && sz >= 64) ? 1 : 0 in
     let want = sz < 4096 ? sz : 4096 in
     let got = is_reg == 1 ? sys_read(fd, b + 4352, want) : 0 in
     let _cl = sys_close(fd + (got & 0)) in
     let h0 = (got >= 64 && _cl == 0 &&
               buf_byte(b, 4352) == 127 && buf_byte(b, 4353) == 69 &&
               buf_byte(b, 4354) == 76 && buf_byte(b, 4355) == 70 &&
               buf_byte(b, 4356) == 2 && buf_byte(b, 4357) == 1 &&
               rd_u16_le(b, 4352 + 18) == 62) ? 1 : 0 in
     h0 == 0 ? 0 :
     let phoff = rd_u64_le(b, 4352 + 32) in
     let phent = rd_u16_le(b, 4352 + 54) in
     let phnum = rd_u16_le(b, 4352 + 56) in
     (phent < 56 || phnum == 0 || phoff + phent * phnum > got) ? 0 :
     let fl = iterate(w22_gs_verify_apps_manifest_666a1d_ph_check_step, phnum, 0, b) in
     (fl == 1) ? 1 : 0) in
  let _w = ok0 == 1 ?
    sys_write(1, "{\"ok\":true,\"zeroDep\":true}\n", 27) :
    sys_write(1, "{\"ok\":false,\"zeroDep\":false}\n", 29) in
  sys_exit((_w > 0 && ok0 == 1) ? 0 : 1);



effect(mmap)
/// Trim a trailing `/` from path `p` when its length exceeds 1.
fn w22_gs_verify_apps_manifest_666a1d_trim_slash_len(p:int, len:int) -> int =
  (len > 1 && buf_byte(p, len - 1) == 47) ? len - 1 : len;

effect(mmap)
/// Join directory path `a` and relative segment `b` into destination buffer `dst` with a single `/`.
fn w22_gs_verify_apps_manifest_666a1d_join_into(dst:int, a:int, b:int) -> int =
  let la0 = bslice_cstr_len(a, 65536) in
  let la = w22_gs_verify_apps_manifest_666a1d_trim_slash_len(a, la0) in
  let lb = bslice_cstr_len(b, 65536) in
  let need_sl = (la == 1 && buf_byte(a, 0) == 47) ? 0 : 1 in
  (la + need_sl + lb + 1 > 511) ? (0 - 1) :
  let _0 = bslice_copy_n(dst, 0, a, 0, la) in
  let _1 = need_sl == 1 ? buf_set_byte(dst, la, 47) : 0 in
  let _2 = bslice_copy_n(dst + la + need_sl, 0, b, 0, lb) in
  let _3 = buf_set_byte(dst + la + need_sl + lb, 0, 0) in
  (_0 + _1 + _2 + _3) >= 0 ? (la + need_sl + lb) : (0 - 1);

effect(openat, read, close, mmap)
/// Return the regular-file byte size of `path` via `openat`/`fstat`, or -1 on error.
fn file_size_reg(b:int, path:int) -> int =
  let fd = sys_openat(0 - 100, path, 655360, 0) in
  fd < 0 ? (0 - 1) :
  let fst = sys_fstat(fd, b + 4096) in
  let mode = fst == 0 ? rd_u32_le(b, 4096 + 24) : 0 in
  let sz = fst == 0 ? rd_u64_le(b, 4096 + 48) : 0 in
  let _cl = sys_close(fd) in
  (fst == 0 && _cl == 0 && (mode / 4096) % 16 == 8) ? sz : (0 - 1);

effect(openat, read, close, mmap)
/// Read up to `max_sz` bytes from JSON file `path` into `b + dst_off`.
fn w22_gs_verify_apps_manifest_666a1d_read_json_file(b:int, path:int, dst_off:int, max_sz:int) -> int =
  let fd = sys_openat(0 - 100, path, 655360, 0) in
  fd < 0 ? (0 - 1) :
  let fst = sys_fstat(fd, b + 4096) in
  let mode = fst == 0 ? rd_u32_le(b, 4096 + 24) : 0 in
  let sz = fst == 0 ? rd_u64_le(b, 4096 + 48) : 0 in
  let ok_meta = (fst == 0 && (mode / 4096) % 16 == 8 && sz > 0 && sz < max_sz) ? 1 : 0 in
  ok_meta == 0 ? (let _c = sys_close(fd) in (0 - 1) + (_c & 0)) :
  let got = sys_read(fd, b + dst_off, sz) in
  let _cl = sys_close(fd + (got & 0)) in
  (got == sz && _cl == 0) ? (let _z = buf_set_byte(b, dst_off + got, 0) in got + (_z & 0)) : (0 - 1);

effect(mmap)
/// Return 1 if slice `(p, n)` ends with the 3-byte suffix `(c0, c1, c2)`.
fn ends_with_3(p:int, n:int, c0:int, c1:int, c2:int) -> int =
  (n >= 3 && buf_byte(p, n - 3) == c0 && buf_byte(p, n - 2) == c1 && buf_byte(p, n - 1) == c2) ? 1 : 0;

effect(mmap)
/// Return 1 if slice `(p, n)` ends with the 4-byte suffix `(c0, c1, c2, c3)`.
fn ends_with_4(p:int, n:int, c0:int, c1:int, c2:int, c3:int) -> int =
  (n >= 4 && buf_byte(p, n - 4) == c0 && buf_byte(p, n - 3) == c1 &&
   buf_byte(p, n - 2) == c2 && buf_byte(p, n - 1) == c3) ? 1 : 0;

effect(mmap)
/// Scan filename `p` for an `.mcpbackup` substring marker.
fn w22_gs_verify_apps_manifest_666a1d_has_mcpbackup_step(acc:int, i:int, p:int) -> int =
  acc > 0 ? acc :
  (buf_byte(p, i) == 46 && buf_byte(p, i + 1) == 109 && buf_byte(p, i + 2) == 99 &&
   buf_byte(p, i + 3) == 112 && buf_byte(p, i + 4) == 98 && buf_byte(p, i + 5) == 97 &&
   buf_byte(p, i + 6) == 99 && buf_byte(p, i + 7) == 107 && buf_byte(p, i + 8) == 117 &&
   buf_byte(p, i + 9) == 112 && buf_byte(p, i + 10) == 46) ? 1 : 0;

effect(mmap)
/// Return 1 if filename `p` has a forbidden extension or backup marker.
fn is_forbidden_name(p:int) -> int =
  let n = bslice_cstr_len(p, 65536) in
  (ends_with_3(p, n, 46, 106, 115) == 1 ||
   ends_with_4(p, n, 46, 109, 106, 115) == 1 ||
   ends_with_4(p, n, 46, 99, 106, 115) == 1 ||
   ends_with_3(p, n, 46, 116, 115) == 1 ||
   ends_with_3(p, n, 46, 112, 121) == 1 ||
   ends_with_4(p, n, 46, 112, 121, 99) == 1 ||
   (n >= 11 && iterate(w22_gs_verify_apps_manifest_666a1d_has_mcpbackup_step, n - 10, 0, p) > 0)) ? 1 : 0;

effect(mmap)
/// Inspect one `getdents64` directory entry in `b` for forbidden filenames.
fn w22_gs_verify_apps_manifest_666a1d_dent_walk_step(acc:int, i:int, b:int) -> int =
  let nr = rd_u64_le(b, 8632) in
  let pos = rd_u64_le(b, 8640) in
  pos >= nr ? acc :
  let reclen = rd_u16_le(b, 16384 + pos + 16) in
  (reclen < 20 || pos + reclen > nr) ? (let _w = wr_u64_le(b, 8640, nr) in acc + (_w & 0)) :
  let np = b + 16384 + pos + 19 in
  let is_dot = (buf_byte(np, 0) == 46 && (buf_byte(np, 1) == 0 || (buf_byte(np, 1) == 46 && buf_byte(np, 2) == 0))) ? 1 : 0 in
  let f = is_dot == 1 ? 0 : is_forbidden_name(np) in
  let _wf = f > 0 ? wr_u64_le(b, 8648, rd_u64_le(b, 8648) + f) : 0 in
  let _wp = wr_u64_le(b, 8640, pos + reclen + (_wf & 0)) in
  acc + (_wp & 0);

effect(openat, getdents64, close, mmap)
/// Read one chunk of directory entries from the open fd in `b` and walk it for forbidden files.
fn w22_gs_verify_apps_manifest_666a1d_scan_dir_chunk_step(acc:int, i:int, b:int) -> int =
  acc != 0 ? acc :
  let fd = rd_u64_le(b, 8624) in
  let nr = sys_getdents64(fd, b + 16384, 16384) in
  nr < 0 ? (0 - 1) :
  nr == 0 ? 1 :
  let _w0 = wr_u64_le(b, 8632, nr) in
  let _w1 = wr_u64_le(b, 8640, 0) in
  let _wk = iterate(w22_gs_verify_apps_manifest_666a1d_dent_walk_step, 1024, 0, b + ((_w0 + _w1) & 0)) in
  _wk & 0;

effect(openat, getdents64, close, mmap)
/// Open directory `dir` and scan its entries for forbidden filenames.
fn scan_forbidden_dir(b:int, dir:int) -> int =
  let fd = sys_openat(0 - 100, dir, 720896, 0) in
  fd < 0 ? (0 - 1) :
  let _wf = wr_u64_le(b, 8624, fd) in
  let _wc = wr_u64_le(b, 8648, 0) in
  let st = iterate(w22_gs_verify_apps_manifest_666a1d_scan_dir_chunk_step, 64, 0, b + ((_wf + _wc) & 0)) in
  let _cl = sys_close(fd + (st & 0)) in
  (st < 0 || _cl != 0) ? (0 - 1) : rd_u64_le(b, 8648);

// ---- Explicit-stack strict RFC 8259 JSON helpers over b + 262144 ----
effect(mmap, fs_ro, fs_rw)
/// Advance the JSON parser cursor in `b` past one whitespace character if present.
fn jp_ws_step(acc:int, i:int, b:int) -> int =
  let len = rd_u64_le(b, 8464) in
  let pos = rd_u64_le(b, 8472) in
  (pos >= len || w32_verify_app_0_is_ws(buf_byte(b, 262144 + pos)) == 0) ? 1 :
  wr_u64_le(b, 8472, pos + 1);

effect(mmap)
/// Skip leading ASCII whitespace in the JSON input buffer stored in `b`.
fn jp_ws(b:int) -> int =
  let len = rd_u64_le(b, 8464) in
  let pos = rd_u64_le(b, 8472) in
  let rem = len - pos in
  let _r = rem > 0 ? iterate(jp_ws_step, rem, 0, b) : 0 in
  _r & 0;

effect(mmap, fs_ro, fs_rw)
/// Parse one byte or escape sequence of a JSON string token into the optional destination buffer.
fn jp_str_step(acc:int, i:int, b:int) -> int =
  // acc: bits 0..23=dst_off (0 if discard), bits 24..31=out_len, bits 32..39=cap, bit 48=done, bit 49=err
  ((acc >> 48) & 3) != 0 ? acc :
  let len = rd_u64_le(b, 8464) in
  let pos = rd_u64_le(b, 8472) in
  pos >= len ? (acc | (1 << 49)) :
  let c = buf_byte(b, 262144 + pos) in
  let _p1 = wr_u64_le(b, 8472, pos + 1) in
  c == 34 ? (acc | (1 << 48) | (_p1 & 0)) :
  c < 32 ? (acc | (1 << 49) | (_p1 & 0)) :
  let dst = acc & 16777215 in
  let op = (acc >> 24) & 255 in
  let cap = (acc >> 32) & 255 in
  c == 92 ?
    (let p2 = pos + 1 in
     p2 >= len ? (acc | (1 << 49)) :
     let e = buf_byte(b, 262144 + p2) in
     let _p2 = wr_u64_le(b, 8472, p2 + 1) in
     (e == 34 || e == 92 || e == 47 || e == 98 || e == 102 || e == 110 || e == 114 || e == 116) ?
       (let _sw = (dst > 0 && op + 1 < cap) ? buf_set_byte(b, dst + op, e) : 0 in
        let nop = (dst > 0 && op + 1 < cap) ? op + 1 : op in
        (dst | (nop << 24) | (cap << 32)) + ((_p2 + _sw) & 0)) :
     e == 117 ?
       ((p2 + 5 > len) ? (acc | (1 << 49)) :
        (w32_verify_app_0_is_hex(buf_byte(b, 262144 + p2 + 1)) == 1 && w32_verify_app_0_is_hex(buf_byte(b, 262144 + p2 + 2)) == 1 &&
         w32_verify_app_0_is_hex(buf_byte(b, 262144 + p2 + 3)) == 1 && w32_verify_app_0_is_hex(buf_byte(b, 262144 + p2 + 4)) == 1) ?
          (let _p3 = wr_u64_le(b, 8472, p2 + 5) in
           let _sw = (dst > 0 && op + 1 < cap) ? buf_set_byte(b, dst + op, 63) : 0 in
           let nop = (dst > 0 && op + 1 < cap) ? op + 1 : op in
           (dst | (nop << 24) | (cap << 32)) + ((_p3 + _sw) & 0)) :
          (acc | (1 << 49))) :
     (acc | (1 << 49))) :
  (let _sw = (dst > 0 && op + 1 < cap) ? buf_set_byte(b, dst + op, c) : 0 in
   let nop = (dst > 0 && op + 1 < cap) ? op + 1 : op in
   (dst | (nop << 24) | (cap << 32)) + ((_p1 + _sw) & 0));

effect(mmap)
/// Parse a JSON quoted string from `b`, copying up to `cap` bytes to `b + dst_off` when nonzero.
fn jp_str(b:int, dst_off:int, cap:int) -> int =
  let _w = jp_ws(b) in
  let len = rd_u64_le(b, 8464) in
  let pos = rd_u64_le(b + (_w & 0), 8472) in
  (pos >= len || buf_byte(b, 262144 + pos) != 34) ? 0 :
  let _p1 = wr_u64_le(b, 8472, pos + 1) in
  let init = (dst_off & 16777215) | ((cap & 255) << 32) in
  let rem = len - pos in
  let r = iterate(jp_str_step, rem, init, b + ((_w + _p1) & 0)) in
  let done = (r >> 48) & 1 in
  let err = (r >> 49) & 1 in
  (done == 1 && err == 0) ?
    (let op = (r >> 24) & 255 in
     let _z = dst_off > 0 ? buf_set_byte(b, dst_off + op, 0) : 0 in
     let _wl = wr_u64_le(b, 8600, op + (_z & 0)) in
     1 + (_wl & 0)) : 0;

effect(mmap, fs_ro, fs_rw)
/// Consume one ASCII decimal digit into the JSON integer accumulator in `b`.
fn jp_digits_step(acc:int, i:int, b:int) -> int =
  let len = rd_u64_le(b, 8464) in
  let pos = rd_u64_le(b, 8472) in
  (pos >= len || w32_verify_app_0_is_digit(buf_byte(b, 262144 + pos)) == 0) ? acc :
  let d = buf_byte(b, 262144 + pos) - 48 in
  let _p = wr_u64_le(b, 8472, pos + 1) in
  acc * 10 + d + (_p & 0);

effect(mmap, fs_ro, fs_rw)
/// Parse a JSON integer value at the current cursor position in `b`.
fn jp_int(b:int) -> int =
  let _w = jp_ws(b) in
  let len = rd_u64_le(b, 8464) in
  let pos0 = rd_u64_le(b + (_w & 0), 8472) in
  pos0 >= len ? 0 :
  let neg = buf_byte(b, 262144 + pos0) == 45 ? 1 : 0 in
  let pos = pos0 + neg in
  (pos >= len || w32_verify_app_0_is_digit(buf_byte(b, 262144 + pos)) == 0) ? 0 :
  let c0 = buf_byte(b, 262144 + pos) in
  let val = c0 == 48 ?
    (let _p = wr_u64_le(b, 8472, pos + 1) in 0 + (_p & 0)) :
    (let _p = wr_u64_le(b, 8472, pos) in
     iterate(jp_digits_step, 19, 0, b + (_p & 0))) in
  let p1 = rd_u64_le(b, 8472) in
  (p1 < len && (buf_byte(b, 262144 + p1) == 46 || buf_byte(b, 262144 + p1) == 101 || buf_byte(b, 262144 + p1) == 69)) ? 0 :
  let _wv = wr_u64_le(b, 8592, neg == 1 ? (0 - val) : val) in
  1 + ((_w + _wv) & 0);

effect(mmap, fs_ro, fs_rw)
/// Skip over a JSON numeric literal (integer, fraction, and optional exponent) in `b`.
fn jp_num_skip(b:int) -> int =
  let len = rd_u64_le(b, 8464) in
  let p0 = rd_u64_le(b, 8472) in
  let p1 = (p0 < len && buf_byte(b, 262144 + p0) == 45) ? p0 + 1 : p0 in
  (p1 >= len || w32_verify_app_0_is_digit(buf_byte(b, 262144 + p1)) == 0) ? 0 :
  let _w1 = wr_u64_le(b, 8472, p1) in
  let _d1 = iterate(jp_digits_step, len - p1, 0, b + (_w1 & 0)) in
  let p2 = rd_u64_le(b, 8472) + (_d1 & 0) in
  let okf = (p2 < len && buf_byte(b, 262144 + p2) == 46) ?
    (let pf = p2 + 1 in
     (pf >= len || w32_verify_app_0_is_digit(buf_byte(b, 262144 + pf)) == 0) ? 0 :
     (let _wf = wr_u64_le(b, 8472, pf) in
      let _df = iterate(jp_digits_step, len - pf, 0, b + (_wf & 0)) in
      1 + (_df & 0))) : 1 in
  okf == 0 ? 0 :
  let p3 = rd_u64_le(b, 8472) in
  let oke = (p3 < len && (buf_byte(b, 262144 + p3) == 101 || buf_byte(b, 262144 + p3) == 69)) ?
    (let pe0 = p3 + 1 in
     let pe = (pe0 < len && (buf_byte(b, 262144 + pe0) == 43 || buf_byte(b, 262144 + pe0) == 45)) ? pe0 + 1 : pe0 in
     (pe >= len || w32_verify_app_0_is_digit(buf_byte(b, 262144 + pe)) == 0) ? 0 :
     (let _we = wr_u64_le(b, 8472, pe) in
      let _de = iterate(jp_digits_step, len - pe, 0, b + (_we & 0)) in
      1 + (_de & 0))) : 1 in
  oke;

effect(mmap)
/// Return 1 if the JSON buffer at `pos` matches the `n`-byte literal `(c0..c3)`.
fn jp_lit_eq(b:int, pos:int, c0:int, c1:int, c2:int, c3:int, n:int) -> int =
  let len = rd_u64_le(b, 8464) in
  (pos + n > len) ? 0 :
  (buf_byte(b, 262144 + pos) == c0 && buf_byte(b, 262144 + pos + 1) == c1 &&
   buf_byte(b, 262144 + pos + 2) == c2 && buf_byte(b, 262144 + pos + 3) == c3) ? 1 : 0;

// Explicit-stack JSON value skipper (states: 1=obj_after_val, 2=arr_after_val)
effect(mmap)
/// Advance the JSON skip-parser state machine after finishing a value token.
fn jp_val_after(b:int) -> int =
  let sp = rd_u64_le(b, 8608) in
  sp == 0 ? 1 :
  let _w = jp_ws(b) in
  let len = rd_u64_le(b, 8464) in
  let pos = rd_u64_le(b + (_w & 0), 8472) in
  pos >= len ? (wr_u64_le(b, 8616, 1) | 1) :
  let st = buf_byte(b, 12304 + sp - 1) in
  let c = buf_byte(b, 262144 + pos) in
  st == 1 ?
    (c == 44 ? (let _p = wr_u64_le(b, 8472, pos + 1) in
                let _sk = jp_str(b + (_p & 0), 0, 0) in
                _sk == 0 ? (wr_u64_le(b, 8616, 1) | 1) :
                (let _w2 = jp_ws(b + (_sk & 0)) in
                 let p2 = rd_u64_le(b, 8472) + (_w2 & 0) in
                 (p2 >= len || buf_byte(b, 262144 + p2) != 58) ? (wr_u64_le(b, 8616, 1) | 1) :
                 (wr_u64_le(b, 8472, p2 + 1) + ((_p + _w2) & 0)))) :
     c == 125 ? (let _p = wr_u64_le(b, 8472, pos + 1) in let _sp = wr_u64_le(b, 8608, sp - 1) in 2 + ((_p + _sp) & 0)) :
     (wr_u64_le(b, 8616, 1) | 1)) :
  (c == 44 ? (wr_u64_le(b, 8472, pos + 1) + (_w & 0)) :
   c == 93 ? (let _p = wr_u64_le(b, 8472, pos + 1) in let _sp = wr_u64_le(b, 8608, sp - 1) in 2 + ((_p + _sp) & 0)) :
   (wr_u64_le(b, 8616, 1) | 1));

effect(mmap, fs_ro, fs_rw)
/// Process one step of the iterative JSON value skipper in `b`.
fn jp_skip_step(acc:int, i:int, b:int) -> int =
  // acc: 0=expect_val, 2=popped_continue, 1=done_or_err
  acc == 1 ? 1 :
  rd_u64_le(b, 8616) != 0 ? 1 :
  acc == 2 ? jp_val_after(b) :
  let _w = jp_ws(b) in
  let len = rd_u64_le(b, 8464) in
  let pos = rd_u64_le(b + (_w & 0), 8472) in
  pos >= len ? (wr_u64_le(b, 8616, 1) | 1) :
  let c = buf_byte(b, 262144 + pos) in
  c == 34 ? (jp_str(b, 0, 0) == 0 ? (wr_u64_le(b, 8616, 1) | 1) : jp_val_after(b)) :
  c == 123 ?
    (let _p = wr_u64_le(b, 8472, pos + 1) in
     let _w2 = jp_ws(b + (_p & 0)) in
     let p2 = rd_u64_le(b, 8472) + (_w2 & 0) in
     (p2 < len && buf_byte(b, 262144 + p2) == 125) ?
       (let _p3 = wr_u64_le(b, 8472, p2 + 1) in jp_val_after(b + _p3)) :
     let sp = rd_u64_le(b, 8608) in
     sp >= 32 ? (wr_u64_le(b, 8616, 1) | 1) :
     let _st = buf_set_byte(b, 12304 + sp, 1) in
     let _ws = wr_u64_le(b, 8608, sp + 1) in
     let _sk = jp_str(b + ((_st+_ws) & 0), 0, 0) in
     _sk == 0 ? (wr_u64_le(b, 8616, 1) | 1) :
     let _w3 = jp_ws(b + (_sk & 0)) in
     let p3 = rd_u64_le(b, 8472) + (_w3 & 0) in
     (p3 >= len || buf_byte(b, 262144 + p3) != 58) ? (wr_u64_le(b, 8616, 1) | 1) :
     (wr_u64_le(b, 8472, p3 + 1) + ((_w+_w3) & 0))) :
  c == 91 ?
    (let _p = wr_u64_le(b, 8472, pos + 1) in
     let _w2 = jp_ws(b + (_p & 0)) in
     let p2 = rd_u64_le(b, 8472) + (_w2 & 0) in
     (p2 < len && buf_byte(b, 262144 + p2) == 93) ?
       (let _p3 = wr_u64_le(b, 8472, p2 + 1) in jp_val_after(b + _p3)) :
     let sp = rd_u64_le(b, 8608) in
     sp >= 32 ? (wr_u64_le(b, 8616, 1) | 1) :
     let _st = buf_set_byte(b, 12304 + sp, 2) in
     let _ws = wr_u64_le(b, 8608, sp + 1) in
     0 + ((_st + _ws) & 0)) :
  (c == 45 || w32_verify_app_0_is_digit(c) == 1) ?
    (jp_num_skip(b) == 0 ? (wr_u64_le(b, 8616, 1) | 1) : jp_val_after(b)) :
  (c == 116 && jp_lit_eq(b, pos, 116, 114, 117, 101, 4) == 1) ?
    (let _p = wr_u64_le(b, 8472, pos + 4) in jp_val_after(b + (_p & 0))) :
  (c == 110 && jp_lit_eq(b, pos, 110, 117, 108, 108, 4) == 1) ?
    (let _p = wr_u64_le(b, 8472, pos + 4) in jp_val_after(b + (_p & 0))) :
  (c == 102 && pos + 5 <= len && jp_lit_eq(b, pos, 102, 97, 108, 115, 5) == 1 && buf_byte(b, 262144 + pos + 4) == 101) ?
    (let _p = wr_u64_le(b, 8472, pos + 5) in jp_val_after(b + (_p & 0))) :
  (wr_u64_le(b, 8616, 1) | 1);

effect(mmap)
/// Skip an arbitrary JSON value (object, array, string, number, or literal) in `b`.
fn jp_skip(b:int) -> int =
  let _z0 = wr_u64_le(b, 8608, 0) in
  let _z1 = wr_u64_le(b, 8616, 0) in
  let r = iterate(jp_skip_step, 65536, 0, b + ((_z0 + _z1) & 0)) in
  (r == 1 && rd_u64_le(b, 8616) == 0 && rd_u64_le(b, 8608) == 0) ? 1 : 0;

// ---- Key comparisons over key_buf (b + 11280) ----
effect(mmap)
/// Return 1 if the parsed 4-byte JSON key in `b + 11280` equals `(c0, c1, c2, c3)`.
fn key_is_4(b:int, c0:int, c1:int, c2:int, c3:int) -> int =
  (rd_u64_le(b, 8584) == 4 && buf_byte(b, 11280) == c0 && buf_byte(b, 11281) == c1 &&
   buf_byte(b, 11282) == c2 && buf_byte(b, 11283) == c3) ? 1 : 0;

effect(mmap)
/// Return 1 if the current JSON key equals `schemaVersion`.
fn key_is_schemaVersion(b:int) -> int =
  (rd_u64_le(b, 8584) == 13 &&
   buf_byte(b, 11280) == 115 && buf_byte(b, 11281) == 99 && buf_byte(b, 11282) == 104 &&
   buf_byte(b, 11283) == 101 && buf_byte(b, 11284) == 109 && buf_byte(b, 11285) == 97 &&
   buf_byte(b, 11286) == 86 && buf_byte(b, 11287) == 101 && buf_byte(b, 11288) == 114 &&
   buf_byte(b, 11289) == 115 && buf_byte(b, 11290) == 105 && buf_byte(b, 11291) == 111 &&
   buf_byte(b, 11292) == 110) ? 1 : 0;

effect(mmap)
/// Return 1 if the current JSON key equals `s1_s5_bytes`.
fn key_is_s1_s5_bytes(b:int) -> int =
  (rd_u64_le(b, 8584) == 11 &&
   buf_byte(b, 11280) == 115 && buf_byte(b, 11281) == 49 && buf_byte(b, 11282) == 95 &&
   buf_byte(b, 11283) == 115 && buf_byte(b, 11284) == 53 && buf_byte(b, 11285) == 95 &&
   buf_byte(b, 11286) == 98 && buf_byte(b, 11287) == 121 && buf_byte(b, 11288) == 116 &&
   buf_byte(b, 11289) == 101 && buf_byte(b, 11290) == 115) ? 1 : 0;

effect(mmap)
/// Return 1 if the current JSON key equals `launcher_bytes`.
fn key_is_launcher_bytes(b:int) -> int =
  (rd_u64_le(b, 8584) == 14 &&
   buf_byte(b, 11280) == 108 && buf_byte(b, 11281) == 97 && buf_byte(b, 11282) == 117 &&
   buf_byte(b, 11283) == 110 && buf_byte(b, 11284) == 99 && buf_byte(b, 11285) == 104 &&
   buf_byte(b, 11286) == 101 && buf_byte(b, 11287) == 114 && buf_byte(b, 11288) == 95 &&
   buf_byte(b, 11289) == 98 && buf_byte(b, 11290) == 121 && buf_byte(b, 11291) == 116 &&
   buf_byte(b, 11292) == 101 && buf_byte(b, 11293) == 115) ? 1 : 0;

effect(mmap)
/// Return 1 if the current JSON key equals `entry_fn`.
fn key_is_entry_fn(b:int) -> int =
  (rd_u64_le(b, 8584) == 8 &&
   buf_byte(b, 11280) == 101 && buf_byte(b, 11281) == 110 && buf_byte(b, 11282) == 116 &&
   buf_byte(b, 11283) == 114 && buf_byte(b, 11284) == 121 && buf_byte(b, 11285) == 95 &&
   buf_byte(b, 11286) == 102 && buf_byte(b, 11287) == 110) ? 1 : 0;

effect(mmap)
/// Return 1 if the current JSON key equals `source_sha256`.
fn key_is_source_sha256(b:int) -> int =
  (rd_u64_le(b, 8584) == 13 &&
   buf_byte(b, 11280) == 115 && buf_byte(b, 11281) == 111 && buf_byte(b, 11282) == 117 &&
   buf_byte(b, 11283) == 114 && buf_byte(b, 11284) == 99 && buf_byte(b, 11285) == 101 &&
   buf_byte(b, 11286) == 95 && buf_byte(b, 11287) == 115 && buf_byte(b, 11288) == 104 &&
   buf_byte(b, 11289) == 97 && buf_byte(b, 11290) == 50 && buf_byte(b, 11291) == 53 &&
   buf_byte(b, 11292) == 54) ? 1 : 0;

effect(mmap)
/// Return 1 if the current JSON key equals `scalars`.
fn key_is_scalars(b:int) -> int =
  (rd_u64_le(b, 8584) == 7 &&
   buf_byte(b, 11280) == 115 && buf_byte(b, 11281) == 99 && buf_byte(b, 11282) == 97 &&
   buf_byte(b, 11283) == 108 && buf_byte(b, 11284) == 97 && buf_byte(b, 11285) == 114 &&
   buf_byte(b, 11286) == 115) ? 1 : 0;

effect(mmap)
/// Return 1 if the current JSON key equals `source_bytes`.
fn key_is_source_bytes(b:int) -> int =
  (rd_u64_le(b, 8584) == 12 &&
   buf_byte(b, 11280) == 115 && buf_byte(b, 11281) == 111 && buf_byte(b, 11282) == 117 &&
   buf_byte(b, 11283) == 114 && buf_byte(b, 11284) == 99 && buf_byte(b, 11285) == 101 &&
   buf_byte(b, 11286) == 95 && buf_byte(b, 11287) == 98 && buf_byte(b, 11288) == 121 &&
   buf_byte(b, 11289) == 116 && buf_byte(b, 11290) == 101 && buf_byte(b, 11291) == 115) ? 1 : 0;

effect(mmap, fs_ro, fs_rw)
/// Verify that character `i` of the parsed SHA-256 string in `b` is a valid hex digit.
fn w22_gs_verify_apps_manifest_666a1d_is_hex64_step(acc:int, i:int, b:int) -> int =
  acc == 0 ? 0 : w32_verify_app_0_is_hex(buf_byte(b, 11792 + i));

effect(mmap)
/// Check character `i` of the app name buffer for disallowed `/` or `..` path sequences.
fn bad_app_name_step(acc:int, i:int, b:int) -> int =
  let c = buf_byte(b, 11024 + i) in
  (c == 47 || (c == 46 && buf_byte(b, 11024 + i + 1) == 46)) ? 1 : acc;

effect(mmap, fs_ro, fs_rw)
/// Parse and validate one key/value field inside an app manifest entry object.
fn app_field_step(acc:int, i:int, b:int) -> int =
  acc != 0 ? acc :
  let _ks = jp_str(b, 11280, 64) in
  _ks == 0 ? 2 :
  let _kl = wr_u64_le(b + (_ks & 0), 8584, rd_u64_le(b + (_ks & 0), 8600)) in
  let _w1 = jp_ws(b + (_kl & 0)) in
  let len = rd_u64_le(b, 8464) in
  let p = rd_u64_le(b + (_w1 & 0), 8472) in
  (p >= len || buf_byte(b, 262144 + p) != 58) ? 2 :
  let _p1 = wr_u64_le(b, 8472, p + 1) in
  let b1 = b + (_p1 & 0) in
  let okv =
    key_is_4(b1, 110, 97, 109, 101) == 1 ?
      (let _nv = jp_str(b1, 11024, 128) in _nv == 0 ? 0 : (let _wn = wr_u64_le(b1 + (_nv & 0), 8544, rd_u64_le(b1 + (_nv & 0), 8600)) in 1 + (_wn & 0))) :
    key_is_entry_fn(b1) == 1 ?
      (let _ev = jp_str(b1, 12048, 128) in _ev == 0 ? 0 : (let _we = wr_u64_le(b1 + (_ev & 0), 8552, rd_u64_le(b1 + (_ev & 0), 8600)) in 1 + (_we & 0))) :
    key_is_source_sha256(b1) == 1 ?
      (let _hv = jp_str(b1, 11792, 128) in _hv == 0 ? 0 : (let _wh = wr_u64_le(b1 + (_hv & 0), 8560, rd_u64_le(b1 + (_hv & 0), 8600)) in 1 + (_wh & 0))) :
    key_is_scalars(b1) == 1 ?
      (let _sv = jp_int(b1) in _sv == 0 ? 0 : (let _ws = wr_u64_le(b1 + (_sv & 0), 8568, rd_u64_le(b1 + (_sv & 0), 8592)) in 1 + (_ws & 0))) :
    key_is_source_bytes(b1) == 1 ?
      (let _bv = jp_int(b1) in _bv == 0 ? 0 : (let _wb = wr_u64_le(b1 + (_bv & 0), 8576, rd_u64_le(b1 + (_bv & 0), 8592)) in 1 + (_wb & 0))) :
    jp_skip(b1) in
  okv == 0 ? 2 :
  let _w2 = jp_ws(b1 + (okv & 0)) in
  let p2 = rd_u64_le(b1 + (_w2 & 0), 8472) in
  p2 >= len ? 2 :
  let c2 = buf_byte(b1, 262144 + p2) in
  c2 == 44 ? (wr_u64_le(b1, 8472, p2 + 1) + ((_kl+_w1+_p1+_w2) & 0)) :
  c2 == 125 ? (let _p3 = wr_u64_le(b1, 8472, p2 + 1) in 1 + ((_kl+_w1+_p1+_w2+_p3) & 0)) :
  2;

effect(openat, getdents64, read, close, mmap)
/// Validate one app entry object inside the manifest `apps` array and verify its source file.
fn validate_app_entry(b:int) -> int =
  let _z0 = wr_u64_le(b, 8544, 0) in let _z1 = wr_u64_le(b, 8552, 0) in
  let _z2 = wr_u64_le(b, 8560, 0) in let _z3 = wr_u64_le(b, 8568, 0) in
  let _z4 = wr_u64_le(b, 8576, 0) in
  let _w = jp_ws(b + ((_z0+_z1+_z2+_z3+_z4) & 0)) in
  let len = rd_u64_le(b, 8464) in
  let p = rd_u64_le(b + (_w & 0), 8472) in
  (p >= len || buf_byte(b, 262144 + p) != 123) ? 0 :
  let _p1 = wr_u64_le(b, 8472, p + 1) in
  let _w2 = jp_ws(b) in
  let p2 = rd_u64_le(b + (_w2 & 0), 8472) in
  (p2 < len && buf_byte(b, 262144 + p2) == 125) ? 0 :
  let st = iterate(app_field_step, 128, 0, b + ((_w+_p1+_w2) & 0)) in
  st != 1 ? 0 :
  let nlen = rd_u64_le(b, 8544) in
  let elen = rd_u64_le(b, 8552) in
  let slen = rd_u64_le(b, 8560) in
  let sc = rd_u64_le(b, 8568) in
  let sb = rd_u64_le(b, 8576) in
  (nlen == 0 || elen == 0 || slen != 64 || sc <= 0 || sb <= 0) ? 0 :
  let badn = iterate(bad_app_name_step, nlen, 0, b) in
  let okh = iterate(w22_gs_verify_apps_manifest_666a1d_is_hex64_step, 64, 1, b) in
  (badn != 0 || okh != 1) ? 0 :
  let _ja = w22_gs_verify_apps_manifest_666a1d_join_into(b + 10256, b + 8720, b + 11024) in
  let _m0 = buf_set_byte(b + 11536, 0, 109) in let _m1 = buf_set_byte(b + 11536, 1, 97) in
  let _m2 = buf_set_byte(b + 11536, 2, 105) in let _m3 = buf_set_byte(b + 11536, 3, 110) in
  let _m4 = buf_set_byte(b + 11536, 4, 46) in let _m5 = buf_set_byte(b + 11536, 5, 103) in
  let _m6 = buf_set_byte(b + 11536, 6, 115) in let _m7 = buf_set_byte(b + 11536, 7, 0) in
  let _jm = (_ja >= 0) ? w22_gs_verify_apps_manifest_666a1d_join_into(b + 9232, b + 10256, b + 11536 + ((_m0+_m1+_m2+_m3+_m4+_m5+_m6+_m7) & 0)) : (0 - 1) in
  _jm < 0 ? 0 :
  let msz = file_size_reg(b, b + 9232) in
  msz <= 0 ? 0 :
  let _mo = wr_u64_le(b, 8504, rd_u64_le(b, 8504) + 1) in
  let _tb = wr_u64_le(b, 8520, rd_u64_le(b, 8520) + msz) in
  let forb = scan_forbidden_dir(b + ((_mo + _tb) & 0), b + 10256) in
  forb < 0 ? 0 :
  let _tf = wr_u64_le(b, 8512, rd_u64_le(b, 8512) + forb) in
  forb == 0 ? (1 + (_tf & 0)) : (0 + (_tf & 0));

effect(openat, getdents64, read, close, mmap)
/// Process one element of the manifest `apps` array inside `b`.
fn apps_arr_step(acc:int, i:int, b:int) -> int =
  // acc: 0=continue, 1=done_ok, 2=err
  acc != 0 ? acc :
  let _wa = wr_u64_le(b, 8496, rd_u64_le(b, 8496) + 1) in
  let ok = validate_app_entry(b + (_wa & 0)) in
  let _wf = ok == 0 ? wr_u64_le(b, 8528, rd_u64_le(b, 8528) + 1) : 0 in
  let _w = jp_ws(b + (_wf & 0)) in
  let len = rd_u64_le(b, 8464) in
  let p = rd_u64_le(b + (_w & 0), 8472) in
  p >= len ? 2 :
  let c = buf_byte(b, 262144 + p) in
  c == 44 ? (wr_u64_le(b, 8472, p + 1) + (_w & 0)) :
  c == 93 ? (let _p = wr_u64_le(b, 8472, p + 1) in 1 + ((_w + _p) & 0)) :
  2;

effect(openat, getdents64, read, close, mmap)
/// Parse and dispatch one top-level key/value field of the apps manifest JSON object.
fn top_field_step(acc:int, i:int, b:int) -> int =
  acc != 0 ? acc :
  let _ks = jp_str(b, 11280, 64) in
  _ks == 0 ? 2 :
  let _kl = wr_u64_le(b + (_ks & 0), 8584, rd_u64_le(b + (_ks & 0), 8600)) in
  let _w1 = jp_ws(b + (_kl & 0)) in
  let len = rd_u64_le(b, 8464) in
  let p = rd_u64_le(b + (_w1 & 0), 8472) in
  (p >= len || buf_byte(b, 262144 + p) != 58) ? 2 :
  let _p1 = wr_u64_le(b, 8472, p + 1) in
  let b1 = b + (_p1 & 0) in
  let okv =
    key_is_schemaVersion(b1) == 1 ?
      (let _sv = jp_str(b1, 10768, 128) in _sv == 0 ? 0 : (let _ws = wr_u64_le(b1 + (_sv & 0), 8536, rd_u64_le(b1 + (_sv & 0), 8600)) in 1 + (_ws & 0))) :
    key_is_s1_s5_bytes(b1) == 1 ?
      (let _si = jp_int(b1) in _si == 0 ? 0 : (let _ws = wr_u64_le(b1 + (_si & 0), 8480, rd_u64_le(b1 + (_si & 0), 8592)) in 1 + (_ws & 0))) :
    key_is_launcher_bytes(b1) == 1 ?
      (let _li = jp_int(b1) in _li == 0 ? 0 : (let _wl = wr_u64_le(b1 + (_li & 0), 8488, rd_u64_le(b1 + (_li & 0), 8592)) in 1 + (_wl & 0))) :
    key_is_4(b1, 97, 112, 112, 115) == 1 ?
      (let _wa = jp_ws(b1) in
       let pa = rd_u64_le(b1 + (_wa & 0), 8472) in
       (pa >= len || buf_byte(b1, 262144 + pa) != 91) ? 0 :
       let _pa1 = wr_u64_le(b1, 8472, pa + 1) in
       let _wa2 = jp_ws(b1 + (_pa1 & 0)) in
       let pa2 = rd_u64_le(b1 + (_wa2 & 0), 8472) in
       (pa2 < len && buf_byte(b1, 262144 + pa2) == 93) ? 0 :
       let ra = iterate(apps_arr_step, 256, 0, b1 + (_wa2 & 0)) in
       ra == 1 ? 1 : 0) :
    jp_skip(b1) in
  okv == 0 ? 2 :
  let _w2 = jp_ws(b1 + (okv & 0)) in
  let p2 = rd_u64_le(b1 + (_w2 & 0), 8472) in
  p2 >= len ? 2 :
  let c2 = buf_byte(b1, 262144 + p2) in
  c2 == 44 ? (wr_u64_le(b1, 8472, p2 + 1) + ((_kl+_w1+_p1+_w2) & 0)) :
  c2 == 125 ? (let _p3 = wr_u64_le(b1, 8472, p2 + 1) in 1 + ((_kl+_w1+_p1+_w2+_p3) & 0)) :
  2;

effect(write, exit_group, mmap)
/// Emit the final apps manifest verification summary line from state in `b`.
fn w22_gs_verify_apps_manifest_666a1d_emit_summary(b:int) -> int =
  let schema_len = rd_u64_le(b, 8536) in
  let s1s5 = rd_u64_le(b, 8480) in
  let launcher = rd_u64_le(b, 8488) in
  let apps = rd_u64_le(b, 8496) in
  let main_ok = rd_u64_le(b, 8504) in
  let forb = rd_u64_le(b, 8512) in
  let tmb = rd_u64_le(b, 8520) in
  let f0 = rd_u64_le(b, 8528) in
  let failed = f0 + ((schema_len == 0 || s1s5 <= 0 || launcher <= 0 || apps == 0) ? 1 : 0) in
  let ok = (failed == 0 && apps > 0 && main_ok == apps && forb == 0) ? 1 : 0 in
  let _0 = sys_write(1, "{\"ok\":", 6) in
  let _1 = ok == 1 ? sys_write(1, "true", 4) : sys_write(1, "false", 5) in
  let _2 = sys_write(1, ",\"schema\":\"", 11) in
  let _3 = schema_len > 0 ? sys_write(1, b + 10768, schema_len) : 0 in
  let _4 = sys_write(1, "\",\"apps\":", 9) in
  let _5 = sys_write_i64(1, apps) in
  let _6 = sys_write(1, ",\"mainGsOk\":", 12) in
  let _7 = sys_write_i64(1, main_ok) in
  let _8 = sys_write(1, ",\"forbidden\":", 13) in
  let _9 = sys_write_i64(1, forb) in
  let _a = sys_write(1, ",\"totalMainBytes\":", 18) in
  let _b = sys_write_i64(1, tmb) in
  let _c = sys_write(1, ",\"failed\":", 10) in
  let _d = sys_write_i64(1, failed) in
  let _e = sys_write(1, "}\n", 2) in
  let _all = _0+_1+_2+_3+_4+_5+_6+_7+_8+_9+_a+_b+_c+_d+_e in
  sys_exit((_all >= 0 && ok == 1) ? 0 : 1);

effect(openat, getdents64, read, write, close, mmap, exit_group)
/// Load and verify the apps manifest and directory hygiene under repository root `root`.
fn w22_gs_verify_apps_manifest_666a1d_run_root(b:int, root:int) -> int =
  let lr = bslice_cstr_len(root, 65536) in
  let _cp = bslice_copy_n(b + 9744, 0, root, 0, lr) in
  let _zr = buf_set_byte(b + 9744, lr, 0) in
  // Build "apps/pure-gs"
  let _a0 = buf_set_byte(b + 11536, 0, 97) in let _a1 = buf_set_byte(b + 11536, 1, 112) in
  let _a2 = buf_set_byte(b + 11536, 2, 112) in let _a3 = buf_set_byte(b + 11536, 3, 115) in
  let _a4 = buf_set_byte(b + 11536, 4, 47) in let _a5 = buf_set_byte(b + 11536, 5, 112) in
  let _a6 = buf_set_byte(b + 11536, 6, 117) in let _a7 = buf_set_byte(b + 11536, 7, 114) in
  let _a8 = buf_set_byte(b + 11536, 8, 101) in let _a9 = buf_set_byte(b + 11536, 9, 45) in
  let _aa = buf_set_byte(b + 11536, 10, 103) in let _ab = buf_set_byte(b + 11536, 11, 115) in
  let _ac = buf_set_byte(b + 11536, 12, 0) in
  let ja = w22_gs_verify_apps_manifest_666a1d_join_into(b + 8720, b + 9744 + ((_cp+_zr) & 0), b + 11536 + ((_a0+_a1+_a2+_a3+_a4+_a5+_a6+_a7+_a8+_a9+_aa+_ab+_ac) & 0)) in
  ja < 0 ? sys_exit(1) :
  // Build "manifest.json"
  let _m0 = buf_set_byte(b + 11536, 0, 109) in let _m1 = buf_set_byte(b + 11536, 1, 97) in
  let _m2 = buf_set_byte(b + 11536, 2, 110) in let _m3 = buf_set_byte(b + 11536, 3, 105) in
  let _m4 = buf_set_byte(b + 11536, 4, 102) in let _m5 = buf_set_byte(b + 11536, 5, 101) in
  let _m6 = buf_set_byte(b + 11536, 6, 115) in let _m7 = buf_set_byte(b + 11536, 7, 116) in
  let _m8 = buf_set_byte(b + 11536, 8, 46) in let _m9 = buf_set_byte(b + 11536, 9, 106) in
  let _ma = buf_set_byte(b + 11536, 10, 115) in let _mb = buf_set_byte(b + 11536, 11, 111) in
  let _mc = buf_set_byte(b + 11536, 12, 110) in let _md = buf_set_byte(b + 11536, 13, 0) in
  let jm = w22_gs_verify_apps_manifest_666a1d_join_into(b + 9232, b + 8720, b + 11536 + ((_m0+_m1+_m2+_m3+_m4+_m5+_m6+_m7+_m8+_m9+_ma+_mb+_mc+_md) & 0)) in
  jm < 0 ? sys_exit(1) :
  let jsz = w22_gs_verify_apps_manifest_666a1d_read_json_file(b, b + 9232, 262144, 262144) in
  jsz <= 0 ?
    (let _w = sys_write(1, "{\"ok\":false,\"error\":\"missing manifest.json\",\"failed\":1}\n", 56) in sys_exit(_w >= 0 ? 1 : 1)) :
  let _wl = wr_u64_le(b, 8464, jsz) in
  let _wp = wr_u64_le(b, 8472, 0) in
  let ok_syn = jp_skip(b + ((_wl + _wp) & 0)) in
  ok_syn == 0 ?
    (let _w = sys_write(1, "{\"ok\":false,\"error\":\"invalid json\",\"failed\":1}\n", 47) in sys_exit(_w >= 0 ? 1 : 1)) :
  let _wt = jp_ws(b) in
  rd_u64_le(b + (_wt & 0), 8472) != jsz ?
    (let _w = sys_write(1, "{\"ok\":false,\"error\":\"trailing json\",\"failed\":1}\n", 48) in sys_exit(_w >= 0 ? 1 : 1)) :
  let _rp = wr_u64_le(b, 8472, 0 + (_wt & 0)) in
  let _wr = jp_ws(b + (_rp & 0)) in
  let p0 = rd_u64_le(b + ((_rp + _wr) & 0), 8472) in
  (p0 >= jsz || buf_byte(b, 262144 + p0) != 123) ?
    (let _w = wr_u64_le(b, 8528, 1) in w22_gs_verify_apps_manifest_666a1d_emit_summary(b + (_w & 0))) :
  let _p1 = wr_u64_le(b, 8472, p0 + 1 + (_wr & 0)) in
  let _w2 = jp_ws(b + (_p1 & 0)) in
  let p2 = rd_u64_le(b + ((_p1 + _w2) & 0), 8472) in
  (p2 < jsz && buf_byte(b, 262144 + p2) == 125) ?
    (let _w = wr_u64_le(b, 8528, 1) in w22_gs_verify_apps_manifest_666a1d_emit_summary(b + (_w & 0))) :
  let st = iterate(top_field_step, 128, 0, b + ((_p1 + _w2) & 0)) in
  let _wf = st != 1 ? wr_u64_le(b, 8528, rd_u64_le(b, 8528) + 1) : 0 in
  w22_gs_verify_apps_manifest_666a1d_emit_summary(b + (_wf & 0));

/// Return 1 if CLI argument `a` equals the `--root` flag.
fn w22_gs_verify_apps_manifest_666a1d_eq_root_flag(a:int) -> int =
  (buf_byte(a, 0) == 45 && buf_byte(a, 1) == 45 && buf_byte(a, 2) == 114 &&
   buf_byte(a, 3) == 111 && buf_byte(a, 4) == 111 && buf_byte(a, 5) == 116 &&
   buf_byte(a, 6) == 0) ? 1 : 0;

/// Return 1 if CLI argument `a` equals the `--sha256` flag.
fn w22_gs_verify_apps_manifest_666a1d_eq_sha_flag(a:int) -> int =
  (buf_byte(a, 0) == 45 && buf_byte(a, 1) == 45 && buf_byte(a, 2) == 115 &&
   buf_byte(a, 3) == 104 && buf_byte(a, 4) == 97 && buf_byte(a, 5) == 50 &&
   buf_byte(a, 6) == 53 && buf_byte(a, 7) == 54 && buf_byte(a, 8) == 0) ? 1 : 0;

/// Return 1 if CLI argument `a` equals the `--check-elf` flag.
fn w22_gs_verify_apps_manifest_666a1d_eq_elf_flag(a:int) -> int =
  (buf_byte(a, 0) == 45 && buf_byte(a, 1) == 45 && buf_byte(a, 2) == 99 &&
   buf_byte(a, 3) == 104 && buf_byte(a, 4) == 101 && buf_byte(a, 5) == 99 &&
   buf_byte(a, 6) == 107 && buf_byte(a, 7) == 45 && buf_byte(a, 8) == 101 &&
   buf_byte(a, 9) == 108 && buf_byte(a, 10) == 102 && buf_byte(a, 11) == 54 &&
   buf_byte(a, 12) == 52 && buf_byte(a, 13) == 0) ? 1 : 0;

effect(openat, getdents64, read, write, close, mmap, exit_group)
/// Entrypoint allocating the 2 MiB scratch buffer and dispatching `--root`, `--sha256`, or `--check-elf`.
fn main(x:int) -> int =
  let b = sys_mmap_rw(2097152) in
  b <= 0 ? sys_exit(1) :
  let _z0 = wr_u64_le(b, 8480, 0) in let _z1 = wr_u64_le(b, 8488, 0) in
  let _z2 = wr_u64_le(b, 8496, 0) in let _z3 = wr_u64_le(b, 8504, 0) in
  let _z4 = wr_u64_le(b, 8512, 0) in let _z5 = wr_u64_le(b, 8520, 0) in
  let _z6 = wr_u64_le(b, 8528, 0) in let _z7 = wr_u64_le(b, 8536, 0) in
  let _zz = (_z0+_z1+_z2+_z3+_z4+_z5+_z6+_z7) & 0 in
  let argc = cli_argc() in
  argc == 1 ?
    (let _d0 = buf_set_byte(b + 9232, 0, 46) in let _d1 = buf_set_byte(b + 9232, 1, 0) in
     w22_gs_verify_apps_manifest_666a1d_run_root(b + _zz, b + 9232 + ((_d0 + _d1) & 0))) :
  argc == 3 ?
    (let a1 = cli_argv_ptr(1) in
     let a2 = cli_argv_ptr(2) in
     w22_gs_verify_apps_manifest_666a1d_eq_sha_flag(a1) == 1 ? w22_gs_verify_apps_manifest_666a1d_do_sha256(b, a2) :
     w22_gs_verify_apps_manifest_666a1d_eq_elf_flag(a1) == 1 ? w22_gs_verify_apps_manifest_666a1d_do_check_elf(b, a2) :
     w22_gs_verify_apps_manifest_666a1d_eq_root_flag(a1) == 1 ? w22_gs_verify_apps_manifest_666a1d_run_root(b + _zz, a2) :
     (let _w = sys_write(2, "{\"ok\":false,\"error\":\"bad args\"}\n", 32) in sys_exit(_w >= 0 ? 2 : 2))) :
  (let _w = sys_write(2, "{\"ok\":false,\"error\":\"bad args\"}\n", 32) in sys_exit(_w >= 0 ? 2 : 2));
