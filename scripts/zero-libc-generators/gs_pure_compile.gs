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

effect(mmap)
/// Read little-endian 32-bit signed integer from buffer at offset.
fn pc_get_i32(b:int, off:int) -> int =
  buf_byte(b, off) | (buf_byte(b, off + 1) << 8) | (buf_byte(b, off + 2) << 16) | (buf_byte(b, off + 3) << 24);

effect(mmap)
/// Iteration step locating NUL terminator of a C string.
fn pc_len_step(acc:int, i:int, p:int) -> int =
  acc < i ? acc : (buf_byte(p, i) == 0 ? i : i + 1);

effect(mmap)
/// Return length of a NUL-terminated C string up to 512 bytes.
fn pc_cstr_len(p:int) -> int = iterate(pc_len_step, 512, 0, p);

effect(mmap)
/// Iteration step comparing one byte pair across two buffers.
fn pc_eq_step(acc:int, i:int, a:int, b:int) -> int =
  acc == 0 ? 0 : (buf_byte(a, i) == buf_byte(b, i) ? 1 : 0);

effect(mmap)
/// Return 1 if n bytes at pointers a and b match exactly.
fn pc_mem_eq(a:int, b:int, n:int) -> int =
  iterate(pc_eq_step, n, 1, a, b);

effect(mmap)
/// Return 1 if argument equals the stdin/stdout dash token.
fn pc_is_dash(p:int) -> int =
  (buf_byte(p, 0) == 45 && buf_byte(p, 1) == 0) ? 1 : 0;

effect(mmap)
/// Classify CLI argument into recognized compiler wrapper flag.
fn pc_flag_kind(p:int) -> int =
  let l = pc_cstr_len(p) in
  l == 13 && buf_byte(p, 0) == 45 && buf_byte(p, 1) == 45 && buf_byte(p, 2) == 99 && buf_byte(p, 8) == 101 ? 1 :
  l == 8 && buf_byte(p, 0) == 45 && buf_byte(p, 1) == 45 && buf_byte(p, 2) == 115 && buf_byte(p, 3) == 104 ? 2 :
  l == 7 && buf_byte(p, 0) == 45 && buf_byte(p, 1) == 45 && buf_byte(p, 2) == 101 && buf_byte(p, 3) == 110 ? 3 :
  ((l == 5 && buf_byte(p, 0) == 45 && buf_byte(p, 1) == 45 && buf_byte(p, 2) == 111 && buf_byte(p, 3) == 117 && buf_byte(p, 4) == 116) ||
   (l == 2 && buf_byte(p, 0) == 45 && buf_byte(p, 1) == 111)) ? 4 :
  l == 10 && buf_byte(p, 0) == 45 && buf_byte(p, 1) == 45 && buf_byte(p, 2) == 99 && buf_byte(p, 3) == 111 ? 5 :
  0;

effect(mmap)
/// Write default pure-GS compiler binary path into buffer.
fn pc_put_def_comp(b:int, dst:int) -> int =
  let _0 = buf_set_byte(b, dst + 0, 115) in let _1 = buf_set_byte(b, dst + 1, 114) in let _2 = buf_set_byte(b, dst + 2, 99) in
  let _3 = buf_set_byte(b, dst + 3, 47) in let _4 = buf_set_byte(b, dst + 4, 103) in let _5 = buf_set_byte(b, dst + 5, 101) in
  let _6 = buf_set_byte(b, dst + 6, 110) in let _7 = buf_set_byte(b, dst + 7, 101) in let _8 = buf_set_byte(b, dst + 8, 114) in
  let _9 = buf_set_byte(b, dst + 9, 97) in let _10 = buf_set_byte(b, dst + 10, 116) in let _11 = buf_set_byte(b, dst + 11, 101) in
  let _12 = buf_set_byte(b, dst + 12, 100) in let _13 = buf_set_byte(b, dst + 13, 47) in let _14 = buf_set_byte(b, dst + 14, 103) in
  let _15 = buf_set_byte(b, dst + 15, 115) in let _16 = buf_set_byte(b, dst + 16, 45) in let _17 = buf_set_byte(b, dst + 17, 110) in
  let _18 = buf_set_byte(b, dst + 18, 97) in let _19 = buf_set_byte(b, dst + 19, 116) in let _20 = buf_set_byte(b, dst + 20, 105) in
  let _21 = buf_set_byte(b, dst + 21, 118) in let _22 = buf_set_byte(b, dst + 22, 101) in let _23 = buf_set_byte(b, dst + 23, 45) in
  let _24 = buf_set_byte(b, dst + 24, 108) in let _25 = buf_set_byte(b, dst + 25, 105) in let _26 = buf_set_byte(b, dst + 26, 110) in
  let _27 = buf_set_byte(b, dst + 28 - 1, 117) in let _28 = buf_set_byte(b, dst + 28, 120) in let _29 = buf_set_byte(b, dst + 29, 46) in
  let _30 = buf_set_byte(b, dst + 30, 101) in let _31 = buf_set_byte(b, dst + 31, 108) in let _32 = buf_set_byte(b, dst + 32, 102) in
  let _33 = buf_set_byte(b, dst + 33, 0) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15 + _16 + _17 + _18 + _19 + _20 + _21 + _22 + _23 + _24 + _25 + _26 + _27 + _28 + _29 + _30 + _31 + _32 + _33) >= 0 ? (b + dst) : 0;

effect(read, mmap)
/// Iteration step reading bytes from fd into buffer.
fn pc_read_step(acc:int, i:int, fd:int, buf:int, cap:int) -> int =
  acc < 0 ? acc : (
    let done = (acc & 1) in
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
fn pc_read_fd_all(fd:int, buf:int, cap:int) -> int =
  let st = iterate(pc_read_step, 128, 0, fd, buf, cap) in
  st < 0 ? (0 - 1) : (st >> 1);

effect(openat, read, close, mmap)
/// Open file path and read up to cap bytes into buffer.
fn pc_read_file_all(path:int, buf:int, cap:int) -> int =
  let fd = sys_openat(0 - 100, path, 655360, 0) in
  fd < 0 ? (0 - 1) : (
    let n = pc_read_fd_all(fd, buf, cap) in
    let _c = sys_close(fd) in
    _c >= 0 ? n : n
  );

effect(write, mmap)
/// Iteration step writing remaining bytes to fd.
fn pc_write_step(acc:int, i:int, fd:int, buf:int, len:int) -> int =
  acc < 0 ? acc : (
    acc >= len ? acc : (
      let rem = len - acc in
      let want = rem > 65536 ? 65536 : rem in
      let n = sys_write(fd, buf + acc, want) in
      n <= 0 ? (0 - 1) : acc + n
    )
  );

effect(write, mmap)
/// Write len bytes from buffer to fd.
fn pc_write_all(fd:int, buf:int, len:int) -> int =
  let w = iterate(pc_write_step, 128, 0, fd, buf, len) in
  w == len ? 0 : (0 - 1);

effect(mmap)
/// Iteration step checking one ELF64 program header entry.
fn pc_elf_ph_step(acc:int, i:int, buf:int, phoff:int, phent:int) -> int =
  let pt = rd_u32_le(buf, phoff + i * phent) in
  let lc = acc & 65535 in
  let ic = (acc >> 16) & 65535 in
  let dc = (acc >> 32) & 65535 in
  let lc2 = pt == 1 ? lc + 1 : lc in
  let ic2 = pt == 3 ? ic + 1 : ic in
  let dc2 = pt == 2 ? dc + 1 : dc in
  lc2 | (ic2 << 16) | (dc2 << 32);

effect(mmap)
/// Verify ELF64 magic and zero-libc static header invariants.
fn pc_check_elf(buf:int, len:int) -> int =
  len < 64 ? 0 :
  (buf_byte(buf, 0) != 127 || buf_byte(buf, 1) != 69 || buf_byte(buf, 2) != 76 || buf_byte(buf, 3) != 70) ? 0 :
  (buf_byte(buf, 4) != 2 || buf_byte(buf, 5) != 1) ? 0 :
  (rd_u16_le(buf, 16) != 2 || rd_u16_le(buf, 18) != 62) ? 0 : (
    let phoff = rd_u64_le(buf, 32) in
    let phent = rd_u16_le(buf, 54) in
    let phnum = rd_u16_le(buf, 56) in
    (phent < 56 || phnum == 0 || phoff > len || phent * phnum > len - phoff) ? 0 :
    (1 << 48) | iterate(pc_elf_ph_step, phnum, 0, buf, phoff, phent)
  );

effect(openat, read, write, close, mmap, exit_group)
/// Validate CLI-supplied ELF64 binary path.
fn pc_cmd_check_elf(path:int, b:int) -> int =
  let n = pc_read_file_all(path, b + 16384, 4194304) in
  let info = n > 0 ? pc_check_elf(b + 16384, n) : 0 in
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
fn pc_hash_buf(b:int, src:int, len:int) -> int =
  let _i = s256_init(b) in
  let _u = _i >= 0 ? sha256_feed_fast(b, src, len) : 0 in
  let _f = _u >= 0 ? s256_final_hex(b) : 0 in
  (_i + _u + _f) >= 0 ? 1 : 0;

effect(openat, read, write, close, mmap, exit_group)
/// Compute and print SHA-256 hex digest for CLI file path.
fn pc_cmd_sha256(path:int, b:int) -> int =
  let n = pc_read_file_all(path, b + 16384, 4194304) in
  n < 0 ? sys_exit(1) : (
    let _h = pc_hash_buf(b, b + 16384, n) in
    let w0 = _h == 1 ? sys_write(1, b + 240, 64) : (0 - 1) in
    let w1 = sys_write(1, "  ", 2) in
    let w2 = sys_write(1, path, pc_cstr_len(path)) in
    let w3 = sys_write_byte(1, 10) in
    let _w = w0 + w1 + w2 + w3 in
    sys_exit(_w >= 0 ? 0 : 1)
  );

effect(openat, read, write, close, mmap, proc, exit_group)
/// Invoke pure-GS compiler once and capture output ELF bytes.
fn pc_run_once(b:int, comp:int, entry:int, src_buf:int, src_len:int, out_buf:int, cap:int, st_off:int) -> int =
  let _p0 = sys_pipe2(b + 1024, 0) in
  let _p1 = _p0 == 0 ? sys_pipe2(b + 1040, 0) : (0 - 1) in
  (_p0 != 0 || _p1 != 0) ? (0 - 1) : (
    let in_r = pc_get_i32(b, 1024) in
    let in_w = pc_get_i32(b, 1028) in
    let out_r = pc_get_i32(b, 1040) in
    let out_w = pc_get_i32(b, 1044) in
    let pid = sys_fork() in
    pid < 0 ? (0 - 1) : pid == 0 ? (
      let _c0 = sys_close(in_w) in
      let _c1 = sys_close(out_r) in
      let _d0 = sys_dup2(in_r, 0) in
      let _d1 = sys_dup2(out_w, 1) in
      let _c2 = sys_close(in_r) in
      let _c3 = sys_close(out_w) in
      let _m0 = buf_set_byte(b, 1100, 45) in
      let _m1 = buf_set_byte(b, 1101, 0) in
      let _a0 = bslice_put_u64_le(b, 1120, comp) in
      let _a1 = bslice_put_u64_le(b, 1128, b + 1100) in
      let _a2 = bslice_put_u64_le(b, 1136, entry) in
      let _a3 = bslice_put_u64_le(b, 1144, 0) in
      let _e0 = bslice_put_u64_le(b, 1160, 0) in
      let _ex = (_c0 + _c1 + _d0 + _d1 + _c2 + _c3 + _m0 + _m1 + _a0 + _a1 + _a2 + _a3 + _e0) >= 0 ? sys_execve(comp, b + 1120, b + 1160) : (0 - 1) in
      sys_exit(_ex >= 0 ? 127 : 127)
    ) : (
      let _c0 = sys_close(in_r) in
      let _c1 = sys_close(out_w) in
      let wpid = (_c0 + _c1) >= 0 ? sys_fork() : (0 - 1) in
      wpid < 0 ? (0 - 1) : wpid == 0 ? (
        let _co = sys_close(out_r) in
        let _wr = _co >= 0 ? pc_write_all(in_w, src_buf, src_len) : (0 - 1) in
        let _cw = sys_close(in_w) in
        sys_exit((_wr == 0 && _cw >= 0) ? 0 : 1)
      ) : (
        let _ci = sys_close(in_w) in
        let got = _ci >= 0 ? pc_read_fd_all(out_r, out_buf, cap) : (0 - 1) in
        let _co = sys_close(out_r) in
        let _ww = sys_wait4(wpid, b + 1056, 0, 0) in
        let _wc = sys_wait4(pid, b + st_off, 0, 0) in
        (_co + _ww + _wc) >= 0 ? got : got
      )
    )
  );


effect(openat, read, write, close, mmap, proc, exit_group)
/// Read source, run compiler twice if requested, and emit output.
fn pc_do_compile(b:int, src_arg:int, entry:int, out_p:int, comp:int) -> int =
  let comp_b = pc_read_file_all(comp, b + 4210688, 4194304) in
  let cinfo = comp_b > 0 ? pc_check_elf(b + 4210688, comp_b) : 0 in
  let cok = ((cinfo >> 48) == 1 && (cinfo & 65535) > 0 && ((cinfo >> 16) & 65535) == 0 && ((cinfo >> 32) & 65535) == 0) ? 1 : 0 in
  cok == 0 ? (let _we = sys_write(1, "{\"ok\":false,\"error\":\"invalid_compiler_elf\"}\n", 43) in sys_exit(_we >= 0 ? 1 : 1)) : (
    let src_len = pc_is_dash(src_arg) == 1 ? pc_read_fd_all(0, b + 16384, 4194304) : pc_read_file_all(src_arg, b + 16384, 4194304) in
    src_len <= 0 ? (let _we = sys_write(1, "{\"ok\":false,\"error\":\"empty_or_missing_source\"}\n", 46) in sys_exit(_we >= 0 ? 1 : 1)) : (
      let n1 = pc_run_once(b, comp, entry, b + 16384, src_len, b + 4210688, 4194304, 1064) in
      let cst1 = pc_get_i32(b, 1064) in
      let st1 = (cst1 & 127) == 0 ? ((cst1 >> 8) & 255) : (0 - 1) in
      (st1 != 0 || n1 < 64) ? (let _we = sys_write(1, "{\"ok\":false,\"error\":\"compile_failed_run1\"}\n", 42) in sys_exit(_we >= 0 ? 1 : 1)) : (
        let n2 = pc_run_once(b, comp, entry, b + 16384, src_len, b + 8404992, 4194304, 1072) in
        let cst2 = pc_get_i32(b, 1072) in
        let st2 = (cst2 & 127) == 0 ? ((cst2 >> 8) & 255) : (0 - 1) in
        (st2 != 0 || n2 != n1 || pc_mem_eq(b + 4210688, b + 8404992, n1) != 1) ? (let _we = sys_write(1, "{\"ok\":false,\"error\":\"non_deterministic_compile\"}\n", 48) in sys_exit(_we >= 0 ? 1 : 1)) : (
          let oinfo = pc_check_elf(b + 4210688, n1) in
          let olc = oinfo & 65535 in
          let oic = (oinfo >> 16) & 65535 in
          let odc = (oinfo >> 32) & 65535 in
          ((oinfo >> 48) != 1 || olc == 0 || oic != 0 || odc != 0) ? (let _we = sys_write(1, "{\"ok\":false,\"error\":\"output_not_zero_libc_elf64\"}\n", 50) in sys_exit(_we >= 0 ? 1 : 1)) : (
            let out_ok = out_p == 0 ? 1 : (
              let fd = sys_openat(0 - 100, out_p, 131649, 493) in
              fd < 0 ? 0 : (
                let wr = pc_write_all(fd, b + 4210688, n1) in
                let _cf = sys_close(fd) in
                (wr == 0 && _cf >= 0) ? 1 : (0 - 1)
              )
            ) in
            out_ok == 0 ? (let _we = sys_write(1, "{\"ok\":false,\"error\":\"out_open_failed\"}\n", 38) in sys_exit(_we >= 0 ? 1 : 1)) :
            out_ok < 0 ? (let _we = sys_write(1, "{\"ok\":false,\"error\":\"out_write_failed\"}\n", 39) in sys_exit(_we >= 0 ? 1 : 1)) : (
              let _h = pc_hash_buf(b, b + 4210688, n1) in
              let w0 = _h == 1 ? sys_write(1, "{\"schema\":\"gs-code/pure-gs-compile-receipt-v1\",\"status\":\"verified\",\"entry\":\"", 76) : (0 - 1) in
              let w1 = sys_write(1, entry, pc_cstr_len(entry)) in
              let w2 = sys_write(1, "\",\"compilerBytes\":", 18) in
              let w3 = sys_write_i64(1, comp_b) in
              let w4 = sys_write(1, ",\"elfBytes\":", 12) in
              let w5 = sys_write_i64(1, n1) in
              let w6 = sys_write(1, ",\"deterministic\":true,\"zeroDependency\":true,\"ptLoad\":", 53) in
              let w7 = sys_write_i64(1, olc) in
              let w8 = sys_write(1, ",\"sha256\":\"", 11) in
              let w9 = sys_write(1, b + 240, 64) in
              let w10 = sys_write(1, "\"}\n", 3) in
              let _w = w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 in
              sys_exit(_w >= 0 ? 0 : 1)
            )
          )
        )
      )
    )
  );

effect(mmap)
/// Iteration step parsing CLI flags and positional arguments.
fn pc_parse_step(acc:int, i:int, b:int, ac:int) -> int =
  let idx = s256_get_u32(b, 1200) in
  let err = s256_get_u32(b, 1204) in
  (err != 0 || idx >= ac) ? acc : (
    let arg = cli_argv_ptr(idx) in
    let fk = pc_flag_kind(arg) in
    fk == 1 && idx + 1 < ac ? (
      let _m = s256_set_u32(b, 1208, 1) in
      let _p = bslice_put_u64_le(b, 1216, cli_argv_ptr(idx + 1)) in
      let _i = s256_set_u32(b, 1200, ac) in
      (_m + _p + _i) >= 0 ? acc + 1 : acc
    ) : fk == 2 && idx + 1 < ac ? (
      let _m = s256_set_u32(b, 1208, 2) in
      let _p = bslice_put_u64_le(b, 1216, cli_argv_ptr(idx + 1)) in
      let _i = s256_set_u32(b, 1200, ac) in
      (_m + _p + _i) >= 0 ? acc + 1 : acc
    ) : fk == 3 && idx + 1 < ac ? (
      let _p = bslice_put_u64_le(b, 1232, cli_argv_ptr(idx + 1)) in
      let _i = s256_set_u32(b, 1200, idx + 2) in
      (_p + _i) >= 0 ? acc + 1 : acc
    ) : fk == 4 && idx + 1 < ac ? (
      let _p = bslice_put_u64_le(b, 1240, cli_argv_ptr(idx + 1)) in
      let _i = s256_set_u32(b, 1200, idx + 2) in
      (_p + _i) >= 0 ? acc + 1 : acc
    ) : fk == 5 && idx + 1 < ac ? (
      let _p = bslice_put_u64_le(b, 1248, cli_argv_ptr(idx + 1)) in
      let _i = s256_set_u32(b, 1200, idx + 2) in
      (_p + _i) >= 0 ? acc + 1 : acc
    ) : (s256_get_u32(b, 1224) == 0 && s256_get_u32(b, 1228) == 0 && (buf_byte(arg, 0) != 45 || buf_byte(arg, 1) == 0)) ? (
      let _p = bslice_put_u64_le(b, 1224, arg) in
      let _i = s256_set_u32(b, 1200, idx + 1) in
      (_p + _i) >= 0 ? acc + 1 : acc
    ) : (
      let _e = s256_set_u32(b, 1204, 1) in
      _e >= 0 ? acc : acc
    )
  );

effect(openat, read, write, close, mmap, proc, exit_group)
/// Entry point dispatching ELF check, SHA-256, or pure-GS compile.
fn main(x:int) -> int =
  let b = sys_mmap_rw(12599296) in
  let ac = cli_argc() in
  let _i0 = s256_set_u32(b, 1200, 1) in
  let _i1 = s256_set_u32(b, 1204, 0) in
  let _i2 = s256_set_u32(b, 1208, 0) in
  let _i3 = bslice_put_u64_le(b, 1216, 0) in
  let _i4 = bslice_put_u64_le(b, 1224, 0) in
  let _i5 = bslice_put_u64_le(b, 1232, 0) in
  let _i6 = bslice_put_u64_le(b, 1240, 0) in
  let def_c = pc_put_def_comp(b, 1300) in
  let _i7 = bslice_put_u64_le(b, 1248, def_c) in
  let _ps = (_i0 + _i1 + _i2 + _i3 + _i4 + _i5 + _i6 + _i7) >= 0 ? iterate(pc_parse_step, 32, 0, b, ac) : 0 in
  let err = _ps >= 0 ? s256_get_u32(b, 1204) : 1 in
  let mode = s256_get_u32(b, 1208) in
  let mpath = rd_u64_le(b, 1216) in
  let src_arg = rd_u64_le(b, 1224) in
  let entry = rd_u64_le(b, 1232) in
  let out_p = rd_u64_le(b, 1240) in
  let comp = rd_u64_le(b, 1248) in
  err != 0 ? (
    let w = sys_write(2, "ERR: invalid arguments\n", 23) in
    sys_exit(w >= 0 ? 2 : 2)
  ) : mode == 1 ? pc_cmd_check_elf(mpath, b) :
  mode == 2 ? pc_cmd_sha256(mpath, b) :
  (src_arg == 0 || entry == 0) ? (
    let w = sys_write(2, "ERR: <source.gs|-> and --entry <fn> required\n", 45) in
    sys_exit(w >= 0 ? 2 : 2)
  ) : pc_do_compile(b, src_arg, entry, out_p, comp);
