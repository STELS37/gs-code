import "std/slice.gs"
import "std/arena.gs"
import "std/hash_io.gs"
import "std/codec_json.gs"

// Pure-GS ABI v2 zero-libc Examples Manifest Validator (replaces gs_verify_examples_manifests.c).
// Buffer layout inside sys_mmap_rw(2097152):
//   b +      0 ..    4095 : SHA-256 ctx (304=rem, 240..303=hex64, 320..575=K[0..63])
//   b +   4096 ..    4351 : stat buf (256 B)
//   b +   4352 ..    8447 : ELF header buf (4096 B)
//   b +   8448 ..    8719 : u64 slots:
//                           8448=hash_fd, 8456=hash_rem,
//                           8464=jbase, 8472=jlen, 8480=jpos,
//                           8488=manifests, 8496=documented, 8504=contracts,
//                           8512=components, 8520=failed,
//                           8528=sp_top, 8536=err_flag,
//                           8544=dir_fd, 8552=dent_nread, 8560=dent_off,
//                           8568=saved_dent_nread, 8576=saved_dent_off,
//                           8584=obj_end, 8592=val_start, 8600=val_end,
//                           8608=spec_vs, 8616=spec_ve,
//                           8624=comp_p, 8632=comp_end
//   b +   8720 ..    9231 : ex_root (512 B)
//   b +   9232 ..    9743 : edir (512 B)
//   b +   9744 ..   10255 : root_path (512 B)
//   b +  10256 ..   10767 : mpath (512 B)
//   b +  10768 ..   11279 : spath (512 B)
//   b +  11280 ..   11791 : sbuf (512 B)
//   b +  11792 ..   12047 : dir_name (256 B)
//   b +  12048 ..   12303 : key_buf (256 B)
//   b +  12304 ..   12559 : json_stack (256 B)
//   b +  16384 ..   32767 : getdents64 buf (16384 B)
//   b +  32768 ..   98303 : streaming read chunk buf (65536 B)
//   b + 262144 ..  524287 : main manifest JSON buf (262144 B)
//   b + 524288 ..  786431 : sub JSON buf (262144 B)

// SHA-256 primitives reused from selfhost-pure-gs/src-clusters/shared_sha256_pure.gs + std/hash_io.gs
/// Return 1 if byte `c` is ASCII whitespace (space, tab, CR, or LF).
fn w32_verify_exa_1_is_ws(c:int) -> int = (c == 32 || c == 9 || c == 13 || c == 10) ? 1 : 0;
/// Return 1 if byte `c` is an ASCII decimal digit (`'0'..'9'`).
fn w32_verify_exa_1_is_digit(c:int) -> int = (c >= 48 && c <= 57) ? 1 : 0;
/// Return 1 if byte `c` is an ASCII hexadecimal digit (`0-9`, `a-f`, `A-F`).
fn w32_verify_exa_1_is_hex(c:int) -> int =
  ((c >= 48 && c <= 57) || (c >= 97 && c <= 102) || (c >= 65 && c <= 70)) ? 1 : 0;

effect(openat, read, close, mmap)
/// Read and fold one streaming chunk of the open file into the SHA-256 state in `b`.
fn w22_gs_verify_examples_manifests_69f776_stream_hash_step(acc:int, i:int, b:int) -> int =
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
fn w22_gs_verify_examples_manifests_69f776_do_sha256(b:int, path:int) -> int =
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
  let _st = iterate(w22_gs_verify_examples_manifests_69f776_stream_hash_step, nblk, 0, b + ((_hi + _wf + _wr) & 0)) in
  let rem = rd_u64_le(b, 8456) in
  let _cl = sys_close(fd + ((_st + rem) & 0)) in
  (rem != 0 || _st < 0 || _cl != 0) ? sys_exit(1) :
  let _fn = s256_final_hex(b) in
  let _nl = buf_set_byte(b, 304, 10) in
  let _w = sys_write(1, b + 240 + ((_fn + _nl) & 0), 65) in
  sys_exit(_w == 65 ? 0 : 1);

effect(mmap)
/// Inspect one ELF64 program header entry to reject dynamic `PT_INTERP` or `PT_DYNAMIC` segments.
fn w22_gs_verify_examples_manifests_69f776_ph_check_step(acc:int, i:int, b:int) -> int =
  let phoff = rd_u64_le(b, 4352 + 32) in
  let phent = rd_u16_le(b, 4352 + 54) in
  let pt = rd_u32_le(b, 4352 + phoff + i * phent) in
  acc | (pt == 1 ? 1 : 0) | (pt == 3 ? 2 : 0) | (pt == 2 ? 4 : 0);

effect(openat, read, close, mmap, write, exit_group)
/// Validate that `path` is a static zero-libc ELF64 executable with no `INTERP` or `DYNAMIC` header.
fn w22_gs_verify_examples_manifests_69f776_do_check_elf(b:int, path:int) -> int =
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
     (iterate(w22_gs_verify_examples_manifests_69f776_ph_check_step, phnum, 0, b) == 1 ? 1 : 0)) in
  let _w = ok0 == 1 ?
    sys_write(1, "{\"ok\":true,\"zeroDep\":true}\n", 27) :
    sys_write(1, "{\"ok\":false,\"zeroDep\":false}\n", 29) in
  sys_exit((_w > 0 && ok0 == 1) ? 0 : 1);



effect(mmap)
/// Trim a trailing `/` from path `p` when its length exceeds 1.
fn w22_gs_verify_examples_manifests_69f776_trim_slash_len(p:int, len:int) -> int =
  (len > 1 && buf_byte(p, len - 1) == 47) ? len - 1 : len;

effect(mmap)
/// Join directory path `a` and relative segment `b` into destination buffer `dst` with a single `/`.
fn w22_gs_verify_examples_manifests_69f776_join_into(dst:int, a:int, b:int) -> int =
  let la0 = bslice_cstr_len(a, 65536) in
  let la = w22_gs_verify_examples_manifests_69f776_trim_slash_len(a, la0) in
  let lb = bslice_cstr_len(b, 65536) in
  let need_sl = (la == 1 && buf_byte(a, 0) == 47) ? 0 : 1 in
  (la + need_sl + lb + 1 > 511) ? (0 - 1) :
  let _0 = bslice_copy_n(dst, 0, a, 0, la) in
  let _1 = need_sl == 1 ? buf_set_byte(dst, la, 47) : 0 in
  let _2 = bslice_copy_n(dst + la + need_sl, 0, b, 0, lb) in
  let _3 = buf_set_byte(dst + la + need_sl + lb, 0, 0) in
  (_0 + _1 + _2 + _3) >= 0 ? (la + need_sl + lb) : (0 - 1);

effect(openat, read, close, mmap)
/// Return 1 if the file or path at `path` can be opened read-only via `openat`, else 0.
fn w22_gs_verify_examples_manifests_69f776_path_exists(b:int, path:int) -> int =
  let fd = sys_openat(0 - 100, path, 655360, 0) in
  fd < 0 ? 0 :
  let fst = sys_fstat(fd, b + 4096) in
  let mode = fst == 0 ? rd_u32_le(b, 4096 + 24) : 0 in
  let mt = (mode / 4096) % 16 in
  let _cl = sys_close(fd) in
  (fst == 0 && _cl == 0 && (mt == 8 || mt == 4)) ? 1 : 0;

effect(openat, read, close, mmap)
/// Read a JSON file at `path` into `b + dst_off` and return its byte length or -1 on error.
fn w22_gs_verify_examples_manifests_69f776_read_json_file(b:int, path:int, dst_off:int) -> int =
  let fd = sys_openat(0 - 100, path, 655360, 0) in
  fd < 0 ? (0 - 1) :
  let fst = sys_fstat(fd, b + 4096) in
  let mode = fst == 0 ? rd_u32_le(b, 4096 + 24) : 0 in
  let sz = fst == 0 ? rd_u64_le(b, 4096 + 48) : 0 in
  let ok_meta = (fst == 0 && (mode / 4096) % 16 == 8 && sz < 262144) ? 1 : 0 in
  ok_meta == 0 ? (let _c = sys_close(fd) in (0 - 1) + (_c & 0)) :
  let got = sz == 0 ? 0 : sys_read(fd, b + dst_off, sz) in
  let _cl = sys_close(fd + (got & 0)) in
  (got == sz && _cl == 0) ? (let _z = buf_set_byte(b, dst_off + got, 0) in got + (_z & 0)) : (0 - 1);

// ---- Parameterized explicit-stack strict RFC 8259 JSON parser (uses jbase=8464, jlen=8472, jpos=8480) ----
effect(mmap, fs_ro, fs_rw)
/// Advance the JSON cursor in `b` past one ASCII whitespace byte if present.
fn w22_gs_verify_examples_manifests_69f776_j_ws_step(acc:int, i:int, b:int) -> int =
  let jb = rd_u64_le(b, 8464) in
  let jl = rd_u64_le(b, 8472) in
  let jp = rd_u64_le(b, 8480) in
  (jp >= jl || w32_verify_exa_1_is_ws(buf_byte(b, jb + jp)) == 0) ? 1 :
  wr_u64_le(b, 8480, jp + 1);

effect(mmap)
/// Skip leading ASCII whitespace in the JSON input buffer referenced by `b`.
fn j_ws(b:int) -> int =
  let rem = rd_u64_le(b, 8472) - rd_u64_le(b, 8480) in
  let _r = rem > 0 ? iterate(w22_gs_verify_examples_manifests_69f776_j_ws_step, rem, 0, b) : 0 in
  _r & 0;

effect(mmap, fs_ro, fs_rw)
/// Advance past one byte or escape sequence of a JSON string token in `b`.
fn w22_gs_verify_examples_manifests_69f776_j_str_step(acc:int, i:int, b:int) -> int =
  // acc: bit 0=done, bit 1=err
  acc != 0 ? acc :
  let jb = rd_u64_le(b, 8464) in
  let jl = rd_u64_le(b, 8472) in
  let jp = rd_u64_le(b, 8480) in
  jp >= jl ? 2 :
  let c = buf_byte(b, jb + jp) in
  let _p1 = wr_u64_le(b, 8480, jp + 1) in
  c == 34 ? (1 + (_p1 & 0)) :
  c < 32 ? (2 + (_p1 & 0)) :
  c == 92 ?
    (let p2 = jp + 1 in
     p2 >= jl ? 2 :
     let e = buf_byte(b, jb + p2) in
     (e == 34 || e == 92 || e == 47 || e == 98 || e == 102 || e == 110 || e == 114 || e == 116) ?
       (wr_u64_le(b, 8480, p2 + 1) & 0) :
     e == 117 ?
       ((p2 + 5 > jl) ? 2 :
        (w32_verify_exa_1_is_hex(buf_byte(b, jb + p2 + 1)) == 1 && w32_verify_exa_1_is_hex(buf_byte(b, jb + p2 + 2)) == 1 &&
         w32_verify_exa_1_is_hex(buf_byte(b, jb + p2 + 3)) == 1 && w32_verify_exa_1_is_hex(buf_byte(b, jb + p2 + 4)) == 1) ?
          (wr_u64_le(b, 8480, p2 + 5) & 0) : 2) :
     2) :
  (_p1 & 0);

effect(mmap)
/// Skip over a quoted JSON string token starting at the current cursor in `b`.
fn j_str_skip(b:int) -> int =
  let jb = rd_u64_le(b, 8464) in
  let jl = rd_u64_le(b, 8472) in
  let jp = rd_u64_le(b, 8480) in
  (jp >= jl || buf_byte(b, jb + jp) != 34) ? 0 :
  let _p1 = wr_u64_le(b, 8480, jp + 1) in
  let r = iterate(w22_gs_verify_examples_manifests_69f776_j_str_step, jl - jp, 0, b + (_p1 & 0)) in
  r == 1 ? 1 : 0;

effect(mmap, fs_ro, fs_rw)
/// Advance the JSON cursor in `b` past one ASCII decimal digit.
fn j_digits_step(acc:int, i:int, b:int) -> int =
  let jb = rd_u64_le(b, 8464) in
  let jl = rd_u64_le(b, 8472) in
  let jp = rd_u64_le(b, 8480) in
  (jp >= jl || w32_verify_exa_1_is_digit(buf_byte(b, jb + jp)) == 0) ? 1 :
  wr_u64_le(b, 8480, jp + 1);

effect(mmap, fs_ro, fs_rw)
/// Skip over a JSON numeric literal (integer, fraction, and optional exponent) in `b`.
fn j_num_skip(b:int) -> int =
  let jb = rd_u64_le(b, 8464) in
  let jl = rd_u64_le(b, 8472) in
  let p0 = rd_u64_le(b, 8480) in
  let p1 = (p0 < jl && buf_byte(b, jb + p0) == 45) ? p0 + 1 : p0 in
  (p1 >= jl || w32_verify_exa_1_is_digit(buf_byte(b, jb + p1)) == 0) ? 0 :
  let _w1 = wr_u64_le(b, 8480, p1) in
  let _d1 = iterate(j_digits_step, jl - p1, 0, b + (_w1 & 0)) in
  let p2 = rd_u64_le(b, 8480) + (_d1 & 0) in
  let okf = (p2 < jl && buf_byte(b, jb + p2) == 46) ?
    (let pf = p2 + 1 in
     (pf >= jl || w32_verify_exa_1_is_digit(buf_byte(b, jb + pf)) == 0) ? 0 :
     (let _wf = wr_u64_le(b, 8480, pf) in
      let _df = iterate(j_digits_step, jl - pf, 0, b + (_wf & 0)) in 1 + (_df & 0))) : 1 in
  okf == 0 ? 0 :
  let p3 = rd_u64_le(b, 8480) in
  (p3 < jl && (buf_byte(b, jb + p3) == 101 || buf_byte(b, jb + p3) == 69)) ?
    (let pe0 = p3 + 1 in
     let pe = (pe0 < jl && (buf_byte(b, jb + pe0) == 43 || buf_byte(b, jb + pe0) == 45)) ? pe0 + 1 : pe0 in
     (pe >= jl || w32_verify_exa_1_is_digit(buf_byte(b, jb + pe)) == 0) ? 0 :
     (let _we = wr_u64_le(b, 8480, pe) in
      let _de = iterate(j_digits_step, jl - pe, 0, b + (_we & 0)) in 1 + (_de & 0))) : 1;

effect(mmap)
/// Return 1 if the JSON buffer at `pos` matches the `n`-byte literal `(c0..c3)`.
fn j_lit_eq(b:int, pos:int, c0:int, c1:int, c2:int, c3:int, n:int) -> int =
  let jb = rd_u64_le(b, 8464) in
  let jl = rd_u64_le(b, 8472) in
  (pos + n > jl) ? 0 :
  (buf_byte(b, jb + pos) == c0 && buf_byte(b, jb + pos + 1) == c1 &&
   buf_byte(b, jb + pos + 2) == c2 && buf_byte(b, jb + pos + 3) == c3) ? 1 : 0;

effect(mmap)
/// Advance the JSON skip-parser state stack after completing a value token.
fn j_val_after(b:int) -> int =
  let sp = rd_u64_le(b, 8528) in
  sp == 0 ? 1 :
  let _w = j_ws(b) in
  let jb = rd_u64_le(b, 8464) in
  let jl = rd_u64_le(b, 8472) in
  let jp = rd_u64_le(b + (_w & 0), 8480) in
  jp >= jl ? (wr_u64_le(b, 8536, 1) | 1) :
  let st = buf_byte(b, 12304 + sp - 1) in
  let c = buf_byte(b, jb + jp) in
  st == 1 ?
    (c == 44 ?
       (let _p = wr_u64_le(b, 8480, jp + 1) in
        let _w1 = j_ws(b + (_p & 0)) in
        let _sk = j_str_skip(b + (_w1 & 0)) in
        _sk == 0 ? (wr_u64_le(b, 8536, 1) | 1) :
        let _w2 = j_ws(b + (_sk & 0)) in
        let p2 = rd_u64_le(b + (_w2 & 0), 8480) in
        (p2 >= jl || buf_byte(b, jb + p2) != 58) ? (wr_u64_le(b, 8536, 1) | 1) :
        (wr_u64_le(b, 8480, p2 + 1) + ((_w + _w2) & 0))) :
     c == 125 ?
       (let _p = wr_u64_le(b, 8480, jp + 1) in let _sp = wr_u64_le(b, 8528, sp - 1) in 2 + ((_p + _sp) & 0)) :
     (wr_u64_le(b, 8536, 1) | 1)) :
  (c == 44 ? (wr_u64_le(b, 8480, jp + 1) + (_w & 0)) :
   c == 93 ? (let _p = wr_u64_le(b, 8480, jp + 1) in let _sp = wr_u64_le(b, 8528, sp - 1) in 2 + ((_p + _sp) & 0)) :
   (wr_u64_le(b, 8536, 1) | 1));

effect(mmap, fs_ro, fs_rw)
/// Process one step of the iterative JSON value skipper in `b`.
fn j_skip_step(acc:int, i:int, b:int) -> int =
  acc == 1 ? 1 :
  rd_u64_le(b, 8536) != 0 ? 1 :
  acc == 2 ? j_val_after(b) :
  let _w = j_ws(b) in
  let jb = rd_u64_le(b, 8464) in
  let jl = rd_u64_le(b, 8472) in
  let jp = rd_u64_le(b + (_w & 0), 8480) in
  jp >= jl ? (wr_u64_le(b, 8536, 1) | 1) :
  let c = buf_byte(b, jb + jp) in
  c == 34 ? (j_str_skip(b) == 0 ? (wr_u64_le(b, 8536, 1) | 1) : j_val_after(b)) :
  c == 123 ?
    (let _p = wr_u64_le(b, 8480, jp + 1) in
     let _w2 = j_ws(b + (_p & 0)) in
     let p2 = rd_u64_le(b + ((_p + _w2) & 0), 8480) in
     (p2 < jl && buf_byte(b, jb + p2) == 125) ?
       (let _p3 = wr_u64_le(b, 8480, p2 + 1) in j_val_after(b + (_p3 & 0))) :
     let sp = rd_u64_le(b, 8528) in
     sp >= 64 ? (wr_u64_le(b, 8536, 1) | 1) :
     let _st = buf_set_byte(b, 12304 + sp, 1) in
     let _ws = wr_u64_le(b, 8528, sp + 1) in
     let _sk = j_str_skip(b + ((_st + _ws) & 0)) in
     _sk == 0 ? (wr_u64_le(b, 8536, 1) | 1) :
     let _w3 = j_ws(b + (_sk & 0)) in
     let p3 = rd_u64_le(b + ((_sk + _w3) & 0), 8480) in
     (p3 >= jl || buf_byte(b, jb + p3) != 58) ? (wr_u64_le(b, 8536, 1) | 1) :
     (wr_u64_le(b, 8480, p3 + 1) + ((_w + _w3) & 0))) :
  c == 91 ?
    (let _p = wr_u64_le(b, 8480, jp + 1) in
     let _w2 = j_ws(b + (_p & 0)) in
     let p2 = rd_u64_le(b + ((_p + _w2) & 0), 8480) in
     (p2 < jl && buf_byte(b, jb + p2) == 93) ?
       (let _p3 = wr_u64_le(b, 8480, p2 + 1) in j_val_after(b + (_p3 & 0))) :
     let sp = rd_u64_le(b, 8528) in
     sp >= 64 ? (wr_u64_le(b, 8536, 1) | 1) :
     let _st = buf_set_byte(b, 12304 + sp, 2) in
     let _ws = wr_u64_le(b, 8528, sp + 1) in
     0 + ((_st + _ws) & 0)) :
  (c == 45 || w32_verify_exa_1_is_digit(c) == 1) ?
    (j_num_skip(b) == 0 ? (wr_u64_le(b, 8536, 1) | 1) : j_val_after(b)) :
  (c == 116 && j_lit_eq(b, jp, 116, 114, 117, 101, 4) == 1) ?
    (let _p = wr_u64_le(b, 8480, jp + 4) in j_val_after(b + (_p & 0))) :
  (c == 110 && j_lit_eq(b, jp, 110, 117, 108, 108, 4) == 1) ?
    (let _p = wr_u64_le(b, 8480, jp + 4) in j_val_after(b + (_p & 0))) :
  (c == 102 && jp + 5 <= jl && j_lit_eq(b, jp, 102, 97, 108, 115, 5) == 1 && buf_byte(b, jb + jp + 4) == 101) ?
    (let _p = wr_u64_le(b, 8480, jp + 5) in j_val_after(b + (_p & 0))) :
  (wr_u64_le(b, 8536, 1) | 1);

effect(mmap)
/// Skip one arbitrary JSON value at the current cursor position in `b`.
fn j_skip_val(b:int) -> int =
  let _z0 = wr_u64_le(b, 8528, 0) in
  let _z1 = wr_u64_le(b, 8536, 0) in
  let r = iterate(j_skip_step, 65536, 0, b + ((_z0 + _z1) & 0)) in
  (r == 1 && rd_u64_le(b, 8536) == 0 && rd_u64_le(b, 8528) == 0) ? 1 : 0;

effect(mmap)
/// Validate that the JSON slice at `(b + buf_off, len)` parses as a well-formed JSON object.
fn json_is_valid_object(b:int, buf_off:int, len:int) -> int =
  let _0 = wr_u64_le(b, 8464, buf_off) in
  let _1 = wr_u64_le(b, 8472, len) in
  let _2 = wr_u64_le(b, 8480, 0) in
  let b0 = b + ((_0+_1+_2) & 0) in
  let _w = j_ws(b0) in
  let b1 = b0 + (_w & 0) in
  let p = rd_u64_le(b1, 8480) in
  (p >= len || buf_byte(b1, buf_off + p) != 123) ? 0 :
  let _sv = j_skip_val(b1) in
  _sv == 0 ? 0 :
  let _w2 = j_ws(b1 + (_sv & 0)) in
  rd_u64_le(b1 + ((_sv + _w2) & 0), 8480) == (len + (_w2 & 0)) ? 1 : 0;

effect(mmap)
/// [verify manifests] Find top-level key from b+12048 inside b+262144+obj_s..obj_e via canonical std/codec_json.gs. Sets val_start (b+8592) and val_end (b+8600).
fn obj_find_key_in_main(b:int, obj_s:int, obj_e:int) -> int =
  obj_e <= obj_s + 3 ? 0 :
  let olen = obj_e - obj_s in
  let base_ptr = b + 262144 + obj_s in
  let sl = slice_make(b + 12560, base_ptr, olen) in
  let scr = b + 12592 in
  let voff0 = json_find_val_off(sl, b + 12048, scr) in
  voff0 < 0 ? 0 :
  let voff = j_skip_ws_at(base_ptr, voff0, olen, scr) in
  voff >= olen ? 0 :
  let vs = obj_s + voff in
  let _0 = wr_u64_le(b, 8464, 262144) in
  let _1 = wr_u64_le(b, 8472, obj_e) in
  let _2 = wr_u64_le(b, 8480, vs) in
  let _3 = wr_u64_le(b, 8584, obj_e) in
  let _sv = j_skip_val(b + ((_0 + _1 + _2 + _3) & 0)) in
  _sv == 0 ? 0 :
  let ve = rd_u64_le(b + (_sv & 0), 8480) in
  let _ws = wr_u64_le(b, 8592, vs) in
  let _we = wr_u64_le(b, 8600, ve) in
  1 + ((_ws + _we) & 0);

effect(mmap)
/// Copy the unquoted interior of JSON string span `[vs, ve)` into the scratch buffer in `b`.
fn span_to_sbuf(b:int, vs:int, ve:int) -> int =
  (ve < vs + 2 || buf_byte(b, 262144 + vs) != 34 || buf_byte(b, 262144 + ve - 1) != 34) ? 0 :
  let slen = (ve - 1) - (vs + 1) in
  slen + 1 > 511 ? 0 :
  let _c = bslice_copy_n(b + 11280, 0, b + 262144 + vs + 1, 0, slen) in
  let _z = buf_set_byte(b + 11280, slen, 0) in
  1 + ((_c + _z) & 0);

effect(mmap)
/// Write the NUL-terminated key literal `schema` into key buffer `b + 12048`.
fn set_key_schema(b:int) -> int =
  let _0 = buf_set_byte(b, 12048, 115) in let _1 = buf_set_byte(b, 12049, 99) in
  let _2 = buf_set_byte(b, 12050, 104) in let _3 = buf_set_byte(b, 12051, 101) in
  let _4 = buf_set_byte(b, 12052, 109) in let _5 = buf_set_byte(b, 12053, 97) in
  let _6 = buf_set_byte(b, 12054, 0) in (_0+_1+_2+_3+_4+_5+_6) & 0;

effect(mmap)
/// Write the NUL-terminated key literal `documentation` into key buffer `b + 12048`.
fn set_key_documentation(b:int) -> int =
  let _0 = buf_set_byte(b, 12048, 100) in let _1 = buf_set_byte(b, 12049, 111) in
  let _2 = buf_set_byte(b, 12050, 99) in let _3 = buf_set_byte(b, 12051, 117) in
  let _4 = buf_set_byte(b, 12052, 109) in let _5 = buf_set_byte(b, 12053, 101) in
  let _6 = buf_set_byte(b, 12054, 110) in let _7 = buf_set_byte(b, 12055, 116) in
  let _8 = buf_set_byte(b, 12056, 97) in let _9 = buf_set_byte(b, 12057, 116) in
  let _a = buf_set_byte(b, 12058, 105) in let _b = buf_set_byte(b, 12059, 111) in
  let _c = buf_set_byte(b, 12060, 110) in let _d = buf_set_byte(b, 12061, 0) in
  (_0+_1+_2+_3+_4+_5+_6+_7+_8+_9+_a+_b+_c+_d) & 0;

effect(mmap)
/// Write the NUL-terminated key literal `target` into key buffer `b + 12048`.
fn set_key_target(b:int) -> int =
  let _0 = buf_set_byte(b, 12048, 116) in let _1 = buf_set_byte(b, 12049, 97) in
  let _2 = buf_set_byte(b, 12050, 114) in let _3 = buf_set_byte(b, 12051, 103) in
  let _4 = buf_set_byte(b, 12052, 101) in let _5 = buf_set_byte(b, 12053, 116) in
  let _6 = buf_set_byte(b, 12054, 0) in (_0+_1+_2+_3+_4+_5+_6) & 0;

effect(mmap)
/// Write the NUL-terminated key literal `contracts` into key buffer `b + 12048`.
fn set_key_contracts(b:int) -> int =
  let _0 = buf_set_byte(b, 12048, 99) in let _1 = buf_set_byte(b, 12049, 111) in
  let _2 = buf_set_byte(b, 12050, 110) in let _3 = buf_set_byte(b, 12051, 116) in
  let _4 = buf_set_byte(b, 12052, 114) in let _5 = buf_set_byte(b, 12053, 97) in
  let _6 = buf_set_byte(b, 12054, 99) in let _7 = buf_set_byte(b, 12055, 116) in
  let _8 = buf_set_byte(b, 12056, 115) in let _9 = buf_set_byte(b, 12057, 0) in
  (_0+_1+_2+_3+_4+_5+_6+_7+_8+_9) & 0;

effect(mmap)
/// Write the NUL-terminated key literal `specification` into key buffer `b + 12048`.
fn set_key_specification(b:int) -> int =
  let _0 = buf_set_byte(b, 12048, 115) in let _1 = buf_set_byte(b, 12049, 112) in
  let _2 = buf_set_byte(b, 12050, 101) in let _3 = buf_set_byte(b, 12051, 99) in
  let _4 = buf_set_byte(b, 12052, 105) in let _5 = buf_set_byte(b, 12053, 102) in
  let _6 = buf_set_byte(b, 12054, 105) in let _7 = buf_set_byte(b, 12055, 99) in
  let _8 = buf_set_byte(b, 12056, 97) in let _9 = buf_set_byte(b, 12057, 116) in
  let _a = buf_set_byte(b, 12058, 105) in let _b = buf_set_byte(b, 12059, 111) in
  let _c = buf_set_byte(b, 12060, 110) in let _d = buf_set_byte(b, 12061, 0) in
  (_0+_1+_2+_3+_4+_5+_6+_7+_8+_9+_a+_b+_c+_d) & 0;

effect(mmap)
/// Write the NUL-terminated key literal `bindings` into key buffer `b + 12048`.
fn set_key_bindings(b:int) -> int =
  let _0 = buf_set_byte(b, 12048, 98) in let _1 = buf_set_byte(b, 12049, 105) in
  let _2 = buf_set_byte(b, 12050, 110) in let _3 = buf_set_byte(b, 12051, 100) in
  let _4 = buf_set_byte(b, 12052, 105) in let _5 = buf_set_byte(b, 12053, 110) in
  let _6 = buf_set_byte(b, 12054, 103) in let _7 = buf_set_byte(b, 12055, 115) in
  let _8 = buf_set_byte(b, 12056, 0) in (_0+_1+_2+_3+_4+_5+_6+_7+_8) & 0;

effect(mmap)
/// Write the NUL-terminated key literal `components` into key buffer `b + 12048`.
fn set_key_components(b:int) -> int =
  let _0 = buf_set_byte(b, 12048, 99) in let _1 = buf_set_byte(b, 12049, 111) in
  let _2 = buf_set_byte(b, 12050, 109) in let _3 = buf_set_byte(b, 12051, 112) in
  let _4 = buf_set_byte(b, 12052, 111) in let _5 = buf_set_byte(b, 12053, 110) in
  let _6 = buf_set_byte(b, 12054, 101) in let _7 = buf_set_byte(b, 12055, 110) in
  let _8 = buf_set_byte(b, 12056, 116) in let _9 = buf_set_byte(b, 12057, 115) in
  let _a = buf_set_byte(b, 12058, 0) in (_0+_1+_2+_3+_4+_5+_6+_7+_8+_9+_a) & 0;

effect(mmap)
/// Write the NUL-terminated key literal `manifest` into key buffer `b + 12048`.
fn set_key_manifest(b:int) -> int =
  let _0 = buf_set_byte(b, 12048, 109) in let _1 = buf_set_byte(b, 12049, 97) in
  let _2 = buf_set_byte(b, 12050, 110) in let _3 = buf_set_byte(b, 12051, 105) in
  let _4 = buf_set_byte(b, 12052, 102) in let _5 = buf_set_byte(b, 12053, 101) in
  let _6 = buf_set_byte(b, 12054, 115) in let _7 = buf_set_byte(b, 12055, 116) in
  let _8 = buf_set_byte(b, 12056, 0) in (_0+_1+_2+_3+_4+_5+_6+_7+_8) & 0;

effect(mmap)
/// Return 1 if the staged path buffer `b + 11280` begins with `gs-code/`.
fn starts_gs_code_slash(b:int) -> int =
  (buf_byte(b, 11280) == 103 && buf_byte(b, 11281) == 115 && buf_byte(b, 11282) == 45 &&
   buf_byte(b, 11283) == 99 && buf_byte(b, 11284) == 111 && buf_byte(b, 11285) == 100 &&
   buf_byte(b, 11286) == 101 && buf_byte(b, 11287) == 47) ? 1 : 0;

effect(mmap)
/// Validate that character `i` of the documentation directory name in `b + 11792` is allowed.
fn doc_name_chars_step(acc:int, i:int, b:int) -> int =
  acc == 0 ? 0 :
  let c = buf_byte(b, 11792 + i) in
  ((c >= 97 && c <= 122) || (c >= 48 && c <= 57) || (i > 0 && c == 45)) ? 1 : 0;

effect(mmap)
/// Return 1 if the staged documentation directory name in `b + 11792` is non-empty and safe.
fn valid_doc_dir_name(b:int) -> int =
  let n = bslice_cstr_len(b + 11792, 65536) in
  n == 0 ? 0 :
  (n == 5 && buf_byte(b, 11792) == 105 && buf_byte(b, 11793) == 110 &&
   buf_byte(b, 11794) == 100 && buf_byte(b, 11795) == 101 && buf_byte(b, 11796) == 120) ? 0 :
  (n == 9 && buf_byte(b, 11792) == 112 && buf_byte(b, 11793) == 114 &&
   buf_byte(b, 11794) == 111 && buf_byte(b, 11795) == 118 && buf_byte(b, 11796) == 105 &&
   buf_byte(b, 11797) == 100 && buf_byte(b, 11798) == 101 && buf_byte(b, 11799) == 114 &&
   buf_byte(b, 11800) == 115) ? 0 :
  iterate(doc_name_chars_step, n, 1, b);

effect(write, mmap)
/// Increment the failure counter in `b + 8520` and emit the `FAIL ` prefix to stdout.
fn fail_pfx(b:int) -> int =
  let _f = wr_u64_le(b, 8520, rd_u64_le(b, 8520) + 1) in
  let _0 = sys_write(1, "FAIL ", 5) in
  let _1 = sys_write(1, b + 11792, bslice_cstr_len(b + 11792, 65536)) in
  let _2 = sys_write(1, ": ", 2) in
  (_f+_0+_1+_2) & 0;

effect(openat, read, close, write, mmap)
/// Join the relative path in `b + 11280` under root and verify it contains a valid JSON object.
fn check_sub_json_obj(b:int) -> int =
  w22_gs_verify_examples_manifests_69f776_join_into(b + 10768, b + 9232, b + 11280) < 0 ? 0 :
  let ssz = w22_gs_verify_examples_manifests_69f776_read_json_file(b, b + 10768, 524288) in
  (ssz < 0 || json_is_valid_object(b, 524288, ssz) == 0) ? 0 : 1;

effect(openat, read, close, write, mmap)
/// Validate one entry object inside the manifest `components` array.
fn comp_item_step(acc:int, i:int, b:int) -> int =
  acc != 0 ? acc :
  let ce = rd_u64_le(b, 8632) in
  let _b = wr_u64_le(b, 8464, 262144) in
  let _l = wr_u64_le(b, 8472, ce) in
  let _p = wr_u64_le(b, 8480, rd_u64_le(b, 8624)) in
  let b0 = b + ((_b+_l+_p) & 0) in
  let _w = j_ws(b0) in
  let b1 = b0 + (_w & 0) in
  let item_s = rd_u64_le(b1, 8480) in
  (item_s >= ce || buf_byte(b1, 262144 + item_s) == 93) ? 1 :
  let _sv = j_skip_val(b1 + (item_s & 0)) in
  _sv == 0 ? ((let _fp = fail_pfx(b1) in let _fm = sys_write(1, "invalid component entry", 23) in let _fn = sys_write(1, "\n", 1) in (_fp+_fm+_fn) & 0) | 2) :
  let b2 = b1 + (_sv & 0) in
  let item_e = rd_u64_le(b2, 8480) in
  let _w1 = j_ws(b2 + (item_e & 0)) in
  let b3 = b2 + ((item_e + _w1) & 0) in
  let p_after = rd_u64_le(b3, 8480) in
  let b4 = b3 + (p_after & 0) in
  let _wc = wr_u64_le(b4, 8512, rd_u64_le(b4, 8512) + 1) in
  let _km = set_key_manifest(b4 + (_wc & 0)) in
  let b5 = b4 + ((_wc + _km) & 0) in
  let fm = obj_find_key_in_main(b5, item_s, item_e) in
  let b6 = b5 + (fm & 0) in
  (fm == 0 || span_to_sbuf(b6, rd_u64_le(b6, 8592), rd_u64_le(b6, 8600)) == 0) ?
    ((let _fp = fail_pfx(b6) in let _fm = sys_write(1, "component missing manifest", 26) in let _fn = sys_write(1, "\n", 1) in (_fp+_fm+_fn) & 0) | 2) :
  check_sub_json_obj(b6) == 0 ?
    ((let _fp = fail_pfx(b6) in let _fm = sys_write(1, "component manifest missing or invalid JSON", 42) in let _fn = sys_write(1, "\n", 1) in (_fp+_fm+_fn) & 0) | 2) :
  (p_after < ce && buf_byte(b6, 262144 + p_after) == 44) ?
    wr_u64_le(b6, 8624, p_after + 1) : 1;

effect(openat, read, close, write, mmap)
/// Validate all contract entries within the JSON span `[vs, ve)` of a manifest.
fn validate_contracts(b:int, vs:int, ve:int) -> int =
  let _c = wr_u64_le(b, 8504, rd_u64_le(b, 8504) + 1) in
  let _ws = wr_u64_le(b, 8608, vs) in
  let _we = wr_u64_le(b, 8616, ve) in
  let _k1 = set_key_specification(b + ((_c+_ws+_we) & 0)) in
  (obj_find_key_in_main(b + (_k1 & 0), vs, ve) == 0 ||
   span_to_sbuf(b, rd_u64_le(b, 8592), rd_u64_le(b, 8600)) == 0) ?
    (let _fp = fail_pfx(b) in let _fm = sys_write(1, "missing contracts.specification", 31) in let _fn = sys_write(1, "\n", 1) in (_fp+_fm+_fn) & 0) :
  check_sub_json_obj(b) == 0 ?
    (let _fp = fail_pfx(b) in let _fm = sys_write(1, "contracts.specification missing or invalid JSON", 47) in let _fn = sys_write(1, "\n", 1) in (_fp+_fm+_fn) & 0) :
  let _k2 = set_key_bindings(b) in
  (obj_find_key_in_main(b + (_k2 & 0), rd_u64_le(b, 8608), rd_u64_le(b, 8616)) == 0 ||
   span_to_sbuf(b, rd_u64_le(b, 8592), rd_u64_le(b, 8600)) == 0) ?
    (let _fp = fail_pfx(b) in let _fm = sys_write(1, "missing contracts.bindings", 26) in let _fn = sys_write(1, "\n", 1) in (_fp+_fm+_fn) & 0) :
  check_sub_json_obj(b) == 0 ?
    (let _fp = fail_pfx(b) in let _fm = sys_write(1, "contracts.bindings missing or invalid JSON", 42) in let _fn = sys_write(1, "\n", 1) in (_fp+_fm+_fn) & 0) : 0;

effect(openat, read, close, write, mmap)
/// Load and validate one example manifest JSON file and its referenced sub-documents.
fn validate_manifest(b:int) -> int =
  let _m = wr_u64_le(b, 8488, rd_u64_le(b, 8488) + 1) in
  let sz = w22_gs_verify_examples_manifests_69f776_read_json_file(b + (_m & 0), b + 10256, 262144) in
  sz < 0 ? (let _fp = fail_pfx(b) in let _fm = sys_write(1, "unreadable manifest", 19) in let _fn = sys_write(1, "\n", 1) in (_fp+_fm+_fn) & 0) :
  json_is_valid_object(b, 262144, sz) == 0 ? (let _fp = fail_pfx(b) in let _fm = sys_write(1, "invalid JSON object", 19) in let _fn = sys_write(1, "\n", 1) in (_fp+_fm+_fn) & 0) :
  let _k0 = set_key_schema(b) in
  let f0 = obj_find_key_in_main(b + (_k0 & 0), 0, sz) in
  let b_s = b + ((_k0 + f0) & 0) in
  (f0 == 0 ||
   span_to_sbuf(b_s, rd_u64_le(b_s, 8592), rd_u64_le(b_s, 8600)) == 0 ||
   starts_gs_code_slash(b_s) == 0) ?
    (let _fp = fail_pfx(b) in let _fm = sys_write(1, "missing or invalid schema", 25) in let _fn = sys_write(1, "\n", 1) in (_fp+_fm+_fn) & 0) :
  let _k1 = set_key_documentation(b) in
  let bad_doc = obj_find_key_in_main(b + (_k1 & 0), 0, sz) == 1 ?
    (let _d = wr_u64_le(b, 8496, rd_u64_le(b, 8496) + 1) in
     valid_doc_dir_name(b + (_d & 0)) == 0 ? 1 : 0) : 0 in
  bad_doc == 1 ? (let _fp = fail_pfx(b) in let _fm = sys_write(1, "invalid documented example dir name", 35) in let _fn = sys_write(1, "\n", 1) in (_fp+_fm+_fn) & 0) :
  let _k2 = set_key_target(b) in
  let bad_tgt = obj_find_key_in_main(b + (_k2 & 0), 0, sz) == 1 ?
    (span_to_sbuf(b, rd_u64_le(b, 8592), rd_u64_le(b, 8600)) == 0 ? 1 :
     (w22_gs_verify_examples_manifests_69f776_join_into(b + 10768, b + 9232, b + 11280) < 0 || w22_gs_verify_examples_manifests_69f776_path_exists(b, b + 10768) == 0) ? 2 : 0) : 0 in
  bad_tgt == 1 ? (let _fp = fail_pfx(b) in let _fm = sys_write(1, "invalid target string", 21) in let _fn = sys_write(1, "\n", 1) in (_fp+_fm+_fn) & 0) :
  bad_tgt == 2 ? (let _fp = fail_pfx(b) in let _fm = sys_write(1, "target path does not exist", 26) in let _fn = sys_write(1, "\n", 1) in (_fp+_fm+_fn) & 0) :
  let _k3 = set_key_contracts(b) in
  let _vc = obj_find_key_in_main(b + (_k3 & 0), 0, sz) == 1 ?
    validate_contracts(b, rd_u64_le(b, 8592), rd_u64_le(b, 8600)) : 0 in
  let _k4 = set_key_components(b + (_vc & 0)) in
  obj_find_key_in_main(b + (_k4 & 0), 0, sz) == 0 ? 0 :
  let cvs = rd_u64_le(b, 8592) in
  let cve = rd_u64_le(b, 8600) in
  let _cb = wr_u64_le(b, 8464, 262144) in
  let _cl = wr_u64_le(b, 8472, cve) in
  let _cp = wr_u64_le(b, 8480, cvs) in
  let _cw = j_ws(b + ((_cb+_cl+_cp) & 0)) in
  let pa = rd_u64_le(b + ((_cb+_cl+_cp+_cw) & 0), 8480) in
  (pa >= cve || buf_byte(b, 262144 + pa) != 91) ?
    (let _fp = fail_pfx(b) in let _fm = sys_write(1, "components is not an array", 26) in let _fn = sys_write(1, "\n", 1) in (_fp+_fm+_fn) & 0) :
  let _wp = wr_u64_le(b, 8624, pa + 1) in
  let _we = wr_u64_le(b, 8632, cve) in
  (iterate(comp_item_step, 128, 0, b + ((_wp + _we) & 0)) & 0);

effect(openat, read, close, write, mmap)
/// Inspect one `getdents64` directory entry in `b` during example directory scanning.
fn w22_gs_verify_examples_manifests_69f776_dent_walk_step(acc:int, i:int, b:int) -> int =
  let nr = rd_u64_le(b, 8552) in
  let pos = rd_u64_le(b, 8560) in
  pos >= nr ? acc :
  let reclen = rd_u16_le(b, 16384 + pos + 16) in
  (reclen < 20 || pos + reclen > nr) ? (let _w = wr_u64_le(b, 8560, nr) in acc + (_w & 0)) :
  let dtype = buf_byte(b, 16384 + pos + 18) in
  let np = b + 16384 + pos + 19 in
  let _wp = wr_u64_le(b, 8560, pos + reclen) in
  let is_dot = (buf_byte(np, 0) == 46 && (buf_byte(np, 1) == 0 || (buf_byte(np, 1) == 46 && buf_byte(np, 2) == 0))) ? 1 : 0 in
  (is_dot == 1 || (dtype != 4 && dtype != 0)) ? (acc + (_wp & 0)) :
  let nlen = bslice_cstr_len(np, 65536) in
  let _cn = bslice_copy_n(b + 11792, 0, np, 0, nlen) in
  let _zn = buf_set_byte(b + 11792, nlen, 0) in
  let je = w22_gs_verify_examples_manifests_69f776_join_into(b + 9232, b + 8720, b + 11792 + ((_wp + _cn + _zn) & 0)) in
  je < 0 ? acc :
  let _g0 = buf_set_byte(b + 11280, 0, 103) in let _g1 = buf_set_byte(b + 11280, 1, 115) in
  let _g2 = buf_set_byte(b + 11280, 2, 45) in let _g3 = buf_set_byte(b + 11280, 3, 99) in
  let _g4 = buf_set_byte(b + 11280, 4, 111) in let _g5 = buf_set_byte(b + 11280, 5, 100) in
  let _g6 = buf_set_byte(b + 11280, 6, 101) in let _g7 = buf_set_byte(b + 11280, 7, 46) in
  let _g8 = buf_set_byte(b + 11280, 8, 106) in let _g9 = buf_set_byte(b + 11280, 9, 115) in
  let _ga = buf_set_byte(b + 11280, 10, 111) in let _gb = buf_set_byte(b + 11280, 11, 110) in
  let _gc = buf_set_byte(b + 11280, 12, 0) in
  let jm = w22_gs_verify_examples_manifests_69f776_join_into(b + 10256, b + 9232, b + 11280 + ((_g0+_g1+_g2+_g3+_g4+_g5+_g6+_g7+_g8+_g9+_ga+_gb+_gc) & 0)) in
  (jm < 0 || w22_gs_verify_examples_manifests_69f776_path_exists(b, b + 10256) == 0) ? acc :
  (validate_manifest(b) & 0) + acc;

effect(openat, getdents64, read, close, write, mmap)
/// Read one chunk of `getdents64` entries from the open directory fd in `b` and process them.
fn scan_chunk_step(acc:int, i:int, b:int) -> int =
  acc != 0 ? acc :
  let fd = rd_u64_le(b, 8544) in
  let nr = sys_getdents64(fd, b + 16384, 16384) in
  nr <= 0 ? 1 :
  let _w0 = wr_u64_le(b, 8552, nr) in
  let _w1 = wr_u64_le(b, 8560, 0) in
  let _wk = iterate(w22_gs_verify_examples_manifests_69f776_dent_walk_step, 1024, 0, b + ((_w0 + _w1) & 0)) in
  _wk & 0;

effect(openat, getdents64, read, write, close, mmap, exit_group)
/// Verify all example manifests under repository root `root` and print the summary.
fn w22_gs_verify_examples_manifests_69f776_run_root(b:int, root:int) -> int =
  let lr = bslice_cstr_len(root, 65536) in
  let _cp = bslice_copy_n(b + 9744, 0, root, 0, lr) in
  let _zr = buf_set_byte(b + 9744, lr, 0) in
  let _e0 = buf_set_byte(b + 11280, 0, 101) in let _e1 = buf_set_byte(b + 11280, 1, 120) in
  let _e2 = buf_set_byte(b + 11280, 2, 97) in let _e3 = buf_set_byte(b + 11280, 3, 109) in
  let _e4 = buf_set_byte(b + 11280, 4, 112) in let _e5 = buf_set_byte(b + 11280, 5, 108) in
  let _e6 = buf_set_byte(b + 11280, 6, 101) in let _e7 = buf_set_byte(b + 11280, 7, 115) in
  let _e8 = buf_set_byte(b + 11280, 8, 0) in
  let je = w22_gs_verify_examples_manifests_69f776_join_into(b + 8720, b + 9744 + ((_cp+_zr) & 0), b + 11280 + ((_e0+_e1+_e2+_e3+_e4+_e5+_e6+_e7+_e8) & 0)) in
  let _sc = je < 0 ? wr_u64_le(b, 8520, 1) :
    (let fd = sys_openat(0 - 100, b + 8720, 720896, 0) in
     fd < 0 ?
       (let _f = wr_u64_le(b, 8520, 1) in
        let _w = sys_write(1, "FAIL examples: missing directory\n", 33) in (_f + _w) & 0) :
     (let _wf = wr_u64_le(b, 8544, fd) in
      let _st = iterate(scan_chunk_step, 64, 0, b + (_wf & 0)) in
      let _cl = sys_close(fd + (_st & 0)) in (_cl & 0))) in
  let manifests = rd_u64_le(b, 8488) + (_sc & 0) in
  let documented = rd_u64_le(b, 8496) in
  let contracts = rd_u64_le(b, 8504) in
  let components = rd_u64_le(b, 8512) in
  let failed = rd_u64_le(b, 8520) in
  let ok = (manifests > 0 && failed == 0) ? 1 : 0 in
  let _0 = sys_write(1, "{\"ok\":", 6) in
  let _1 = ok == 1 ? sys_write(1, "true", 4) : sys_write(1, "false", 5) in
  let _2 = sys_write(1, ",\"manifests\":", 13) in
  let _3 = sys_write_i64(1, manifests) in
  let _4 = sys_write(1, ",\"documented\":", 14) in
  let _5 = sys_write_i64(1, documented) in
  let _6 = sys_write(1, ",\"contracts\":", 13) in
  let _7 = sys_write_i64(1, contracts) in
  let _8 = sys_write(1, ",\"components\":", 14) in
  let _9 = sys_write_i64(1, components) in
  let _a = sys_write(1, ",\"failed\":", 10) in
  let _b = sys_write_i64(1, failed) in
  let _c = sys_write(1, "}\n", 2) in
  let _all = _0+_1+_2+_3+_4+_5+_6+_7+_8+_9+_a+_b+_c in
  sys_exit((_all >= 0 && ok == 1) ? 0 : 1);

/// Return 1 if CLI argument `a` equals the `--root` flag.
fn w22_gs_verify_examples_manifests_69f776_eq_root_flag(a:int) -> int =
  (buf_byte(a, 0) == 45 && buf_byte(a, 1) == 45 && buf_byte(a, 2) == 114 &&
   buf_byte(a, 3) == 111 && buf_byte(a, 4) == 111 && buf_byte(a, 5) == 116 &&
   buf_byte(a, 6) == 0) ? 1 : 0;

/// Return 1 if CLI argument `a` equals the `--sha256` flag.
fn w22_gs_verify_examples_manifests_69f776_eq_sha_flag(a:int) -> int =
  (buf_byte(a, 0) == 45 && buf_byte(a, 1) == 45 && buf_byte(a, 2) == 115 &&
   buf_byte(a, 3) == 104 && buf_byte(a, 4) == 97 && buf_byte(a, 5) == 50 &&
   buf_byte(a, 6) == 53 && buf_byte(a, 7) == 54 && buf_byte(a, 8) == 0) ? 1 : 0;

/// Return 1 if CLI argument `a` equals the `--check-elf` flag.
fn w22_gs_verify_examples_manifests_69f776_eq_elf_flag(a:int) -> int =
  (buf_byte(a, 0) == 45 && buf_byte(a, 1) == 45 && buf_byte(a, 2) == 99 &&
   buf_byte(a, 3) == 104 && buf_byte(a, 4) == 101 && buf_byte(a, 5) == 99 &&
   buf_byte(a, 6) == 107 && buf_byte(a, 7) == 45 && buf_byte(a, 8) == 101 &&
   buf_byte(a, 9) == 108 && buf_byte(a, 10) == 102 && buf_byte(a, 11) == 54 &&
   buf_byte(a, 12) == 52 && buf_byte(a, 13) == 0) ? 1 : 0;

effect(write, mmap, exit_group)
/// [verify manifests] Run permanent JSON regression selftests (top-level, escaped quote, nested object, missing key).
fn ve_selftest(b:int) -> int =
  let _k = set_key_schema(b) in
  let _j1 = buf_set_byte(b, 262144 + 0, 123) + buf_set_byte(b, 262144 + 1, 34) + buf_set_byte(b, 262144 + 2, 115) + buf_set_byte(b, 262144 + 3, 99) + buf_set_byte(b, 262144 + 4, 104) + buf_set_byte(b, 262144 + 5, 101) + buf_set_byte(b, 262144 + 6, 109) + buf_set_byte(b, 262144 + 7, 97) + buf_set_byte(b, 262144 + 8, 34) + buf_set_byte(b, 262144 + 9, 58) + buf_set_byte(b, 262144 + 10, 34) + buf_set_byte(b, 262144 + 11, 79) + buf_set_byte(b, 262144 + 12, 75) + buf_set_byte(b, 262144 + 13, 34) + buf_set_byte(b, 262144 + 14, 125) in
  let t1 = (obj_find_key_in_main(b + ((_k + _j1) & 0), 0, 15) == 1 && buf_byte(b, 262144 + rd_u64_le(b, 8592) + 1) == 79) ? 1 : 0 in
  let _j2 = buf_set_byte(b, 262144 + 0, 123) + buf_set_byte(b, 262144 + 1, 34) + buf_set_byte(b, 262144 + 2, 97) + buf_set_byte(b, 262144 + 3, 34) + buf_set_byte(b, 262144 + 4, 58) + buf_set_byte(b, 262144 + 5, 34) + buf_set_byte(b, 262144 + 6, 120) + buf_set_byte(b, 262144 + 7, 92) + buf_set_byte(b, 262144 + 8, 34) + buf_set_byte(b, 262144 + 9, 121) + buf_set_byte(b, 262144 + 10, 34) + buf_set_byte(b, 262144 + 11, 44) + buf_set_byte(b, 262144 + 12, 34) + buf_set_byte(b, 262144 + 13, 115) + buf_set_byte(b, 262144 + 14, 99) + buf_set_byte(b, 262144 + 15, 104) + buf_set_byte(b, 262144 + 16, 101) + buf_set_byte(b, 262144 + 17, 109) + buf_set_byte(b, 262144 + 18, 97) + buf_set_byte(b, 262144 + 19, 34) + buf_set_byte(b, 262144 + 20, 58) + buf_set_byte(b, 262144 + 21, 34) + buf_set_byte(b, 262144 + 22, 79) + buf_set_byte(b, 262144 + 23, 75) + buf_set_byte(b, 262144 + 24, 34) + buf_set_byte(b, 262144 + 25, 125) in
  let t2 = (obj_find_key_in_main(b + (_j2 & 0), 0, 26) == 1 && buf_byte(b, 262144 + rd_u64_le(b, 8592) + 1) == 79) ? 1 : 0 in
  let _j3 = buf_set_byte(b, 262144 + 0, 123) + buf_set_byte(b, 262144 + 1, 34) + buf_set_byte(b, 262144 + 2, 110) + buf_set_byte(b, 262144 + 3, 34) + buf_set_byte(b, 262144 + 4, 58) + buf_set_byte(b, 262144 + 5, 123) + buf_set_byte(b, 262144 + 6, 34) + buf_set_byte(b, 262144 + 7, 115) + buf_set_byte(b, 262144 + 8, 99) + buf_set_byte(b, 262144 + 9, 104) + buf_set_byte(b, 262144 + 10, 101) + buf_set_byte(b, 262144 + 11, 109) + buf_set_byte(b, 262144 + 12, 97) + buf_set_byte(b, 262144 + 13, 34) + buf_set_byte(b, 262144 + 14, 58) + buf_set_byte(b, 262144 + 15, 34) + buf_set_byte(b, 262144 + 16, 87) + buf_set_byte(b, 262144 + 17, 34) + buf_set_byte(b, 262144 + 18, 125) + buf_set_byte(b, 262144 + 19, 44) + buf_set_byte(b, 262144 + 20, 34) + buf_set_byte(b, 262144 + 21, 115) + buf_set_byte(b, 262144 + 22, 99) + buf_set_byte(b, 262144 + 23, 104) + buf_set_byte(b, 262144 + 24, 101) + buf_set_byte(b, 262144 + 25, 109) + buf_set_byte(b, 262144 + 26, 97) + buf_set_byte(b, 262144 + 27, 34) + buf_set_byte(b, 262144 + 28, 58) + buf_set_byte(b, 262144 + 29, 34) + buf_set_byte(b, 262144 + 30, 79) + buf_set_byte(b, 262144 + 31, 75) + buf_set_byte(b, 262144 + 32, 34) + buf_set_byte(b, 262144 + 33, 125) in
  let t3 = (obj_find_key_in_main(b + (_j3 & 0), 0, 34) == 1 && buf_byte(b, 262144 + rd_u64_le(b, 8592) + 1) == 79) ? 1 : 0 in
  let _km = buf_set_byte(b, 12048, 109) + buf_set_byte(b, 12049, 105) + buf_set_byte(b, 12050, 115) + buf_set_byte(b, 12051, 0) in
  let t4 = obj_find_key_in_main(b + (_km & 0), 0, 34) == 0 ? 1 : 0 in
  (t1 + t2 + t3 + t4) == 4 ?
    (let _w = sys_write(1, "GS_VERIFY_EXAMPLES_MANIFESTS_SELFTEST=PASS 4/4\n", 47) in sys_exit(_w >= 0 ? 0 : 1)) :
    (let _w = sys_write(2, "GS_VERIFY_EXAMPLES_MANIFESTS_SELFTEST=FAIL\n", 43) in sys_exit(_w >= 0 ? 1 : 1));

effect(openat, getdents64, read, write, close, mmap, exit_group)
/// Entrypoint allocating the 2 MiB scratch buffer and dispatching `--root`, `--sha256`, or `--check-elf`.
fn main(x:int) -> int =
  let b = sys_mmap_rw(2097152) in
  b <= 0 ? sys_exit(1) :
  let _z0 = wr_u64_le(b, 8488, 0) in let _z1 = wr_u64_le(b, 8496, 0) in
  let _z2 = wr_u64_le(b, 8504, 0) in let _z3 = wr_u64_le(b, 8512, 0) in
  let _z4 = wr_u64_le(b, 8520, 0) in
  let _zz = (_z0+_z1+_z2+_z3+_z4) & 0 in
  let argc = cli_argc() in
  argc == 1 ?
    (let _d0 = buf_set_byte(b + 9232, 0, 46) in let _d1 = buf_set_byte(b + 9232, 1, 0) in
     w22_gs_verify_examples_manifests_69f776_run_root(b + _zz, b + 9232 + ((_d0 + _d1) & 0))) :
  argc == 2 ?
    (let a1 = cli_argv_ptr(1) in
     (buf_byte(a1, 0) == 45 && buf_byte(a1, 1) == 45 && buf_byte(a1, 2) == 115 && buf_byte(a1, 3) == 101 &&
      buf_byte(a1, 4) == 108 && buf_byte(a1, 5) == 102 && buf_byte(a1, 6) == 116 && buf_byte(a1, 7) == 101 &&
      buf_byte(a1, 8) == 115 && buf_byte(a1, 9) == 116 && buf_byte(a1, 10) == 0) ?
       ve_selftest(b + _zz) :
     (let _w = sys_write(2, "{\"ok\":false,\"error\":\"bad args\"}\n", 32) in sys_exit(_w >= 0 ? 2 : 2))) :
  argc == 3 ?
    (let a1 = cli_argv_ptr(1) in
     let a2 = cli_argv_ptr(2) in
     w22_gs_verify_examples_manifests_69f776_eq_sha_flag(a1) == 1 ? w22_gs_verify_examples_manifests_69f776_do_sha256(b, a2) :
     w22_gs_verify_examples_manifests_69f776_eq_elf_flag(a1) == 1 ? w22_gs_verify_examples_manifests_69f776_do_check_elf(b, a2) :
     w22_gs_verify_examples_manifests_69f776_eq_root_flag(a1) == 1 ? w22_gs_verify_examples_manifests_69f776_run_root(b + _zz, a2) :
     (let _w = sys_write(2, "{\"ok\":false,\"error\":\"bad args\"}\n", 32) in sys_exit(_w >= 0 ? 2 : 2))) :
  (let _w = sys_write(2, "{\"ok\":false,\"error\":\"bad args\"}\n", 32) in sys_exit(_w >= 0 ? 2 : 2));
