/// Pure-GS zero-libc opt-in host-wrapper/edge scanner, verifier, and impact query CLI.
/// Schema: gs-host-edge/v1 (JSONL + TSV).
/// Zero .rodata, fn params <= 6, iterate() nargs <= 6, doc_cov=100%.
/// Usage:
///   (no args / --help)                           : prints HOST_EDGE_SCAN_OK=1 (zero host probes)
///   --host-wrappers <dir> <out_jsonl> <out_tsv>  : scan dir deterministically (fail-closed on dangling symlink)
///   --verify <edges_tsv>                         : verify symlinks & FNV-1a-64 digests (fail-closed RC=1)
///   --impact <edges_jsonl> <needle>              : emit matching blast-radius JSONL lines

/// Read unsigned byte at b+off.
effect(mmap) fn hes_rd_u8(b: int, off: int) -> int =
  buf_byte(b, off);

/// Write unsigned byte val at b+off, returning b.
effect(mmap) fn hes_wr_u8(b: int, off: int, val: int) -> int =
  let _w = buf_set_byte(b, off, val) in
  b;

/// Single-byte step copying argv[slot 8] byte i to b+slot 16+i.
effect(mmap) fn hes_copy_argv_step(b: int, i: int) -> int =
  let done = buf_u64(b, 24) in
  done != 0 ? b :
  (let idx = buf_u64(b, 8) in
   let dst = buf_u64(b, 16) in
   let ch = cli_argv_byte(idx, i) in
   ch <= 0 ? (let _d = buf_set_u64(b, 24, 1) in let _z = buf_set_byte(b, dst + i, 0) in b) :
   (let _w = buf_set_byte(b, dst + i, ch) in b));

/// Copy NUL-terminated argv[idx] into b+dst up to maxn bytes, returning b.
effect(mmap) fn hes_copy_argv_z(b: int, idx: int, dst: int, maxn: int) -> int =
  let _i = buf_set_u64(b, 8, idx) in
  let _d = buf_set_u64(b, 16, dst) in
  let _f = buf_set_u64(b, 24, 0) in
  let b2 = iterate(hes_copy_argv_step, maxn, b) in
  hes_wr_u8(b2, dst + maxn, 0);

/// Step helper for hes_cstr_len.
effect(mmap) fn hes_cstr_len_step(b: int, i: int) -> int =
  buf_u64(b, 96) != 0 ? b :
  (let c = buf_byte(b, buf_u64(b, 88) + i) in
   c == 0 ? (let _d = buf_set_u64(b, 96, 1) in b) :
   (let _d = buf_set_u64(b, 104, i + 1) in b));

/// Compute length of NUL-terminated byte string at b+off capped at maxn.
effect(mmap) fn hes_cstr_len(b: int, off: int, maxn: int) -> int =
  let _s = buf_set_u64(b, 88, off) in
  let _f = buf_set_u64(b, 96, 0) in
  let _c = buf_set_u64(b, 104, 0) in
  let b2 = iterate(hes_cstr_len_step, maxn, b) in
  buf_u64(b2, 104);

/// Step helper for hes_streq.
effect(mmap) fn hes_streq_step(b: int, i: int) -> int =
  buf_u64(b, 104) != 0 ? b :
  (let ca = buf_byte(b, buf_u64(b, 88) + i) in
   let cc = buf_byte(b, buf_u64(b, 96) + i) in
   ca != cc ? (let _x = buf_set_u64(b, 104, 1) in let _y = buf_set_u64(b, 112, 0) in b) :
   (ca == 0 ? (let _x = buf_set_u64(b, 104, 1) in b) : b));

/// Compare two NUL-terminated byte strings at b+a and b+c; return 1 if equal.
effect(mmap) fn hes_streq(b: int, a: int, c: int, maxn: int) -> int =
  let _p0 = buf_set_u64(b, 88, a) in
  let _p1 = buf_set_u64(b, 96, c) in
  let _p2 = buf_set_u64(b, 104, 0) in
  let _p3 = buf_set_u64(b, 112, 1) in
  let b2 = iterate(hes_streq_step, maxn, b) in
  buf_u64(b2, 112);

/// Generic byte copy step from b+slot184 to b+slot192.
effect(mmap) fn hes_cp_step(b: int, i: int) -> int =
  let c = buf_byte(b, buf_u64(b, 184) + i) in
  hes_wr_u8(b, buf_u64(b, 192) + i, c);

/// Return 1 if arg1 at b+1024 equals '--host-wrappers'.
effect(mmap) fn hes_is_mode_scan(b: int) -> int =
  hes_cstr_len(b, 1024, 32) != 15 ? 0 :
  (buf_byte(b, 1024) != 45 ? 0 :
   (buf_byte(b, 1025) != 45 ? 0 :
    (buf_byte(b, 1026) != 104 ? 0 :
     (buf_byte(b, 1027) != 111 ? 0 :
      (buf_byte(b, 1028) != 115 ? 0 :
       (buf_byte(b, 1029) != 116 ? 0 :
        (buf_byte(b, 1030) != 45 ? 0 :
         (buf_byte(b, 1031) != 119 ? 0 :
          (buf_byte(b, 1032) != 114 ? 0 :
           (buf_byte(b, 1033) != 97 ? 0 :
            (buf_byte(b, 1034) != 112 ? 0 :
             (buf_byte(b, 1035) != 112 ? 0 :
              (buf_byte(b, 1036) != 101 ? 0 :
               (buf_byte(b, 1037) != 114 ? 0 :
                (buf_byte(b, 1038) != 115 ? 0 : 1)))))))))))))));

/// Return 1 if arg1 at b+1024 equals '--verify'.
effect(mmap) fn hes_is_mode_verify(b: int) -> int =
  hes_cstr_len(b, 1024, 32) != 8 ? 0 :
  (buf_byte(b, 1024) != 45 ? 0 :
   (buf_byte(b, 1025) != 45 ? 0 :
    (buf_byte(b, 1026) != 118 ? 0 :
     (buf_byte(b, 1027) != 101 ? 0 :
      (buf_byte(b, 1028) != 114 ? 0 :
       (buf_byte(b, 1029) != 105 ? 0 :
        (buf_byte(b, 1030) != 102 ? 0 :
         (buf_byte(b, 1031) != 121 ? 0 : 1))))))));

/// Return 1 if arg1 at b+1024 equals '--impact'.
effect(mmap) fn hes_is_mode_impact(b: int) -> int =
  hes_cstr_len(b, 1024, 32) != 8 ? 0 :
  (buf_byte(b, 1024) != 45 ? 0 :
   (buf_byte(b, 1025) != 45 ? 0 :
    (buf_byte(b, 1026) != 105 ? 0 :
     (buf_byte(b, 1027) != 109 ? 0 :
      (buf_byte(b, 1028) != 112 ? 0 :
       (buf_byte(b, 1029) != 97 ? 0 :
        (buf_byte(b, 1030) != 99 ? 0 :
         (buf_byte(b, 1031) != 116 ? 0 : 1))))))));

/// Append single byte c into JSONL buffer at cursor slot 40.
effect(mmap) fn hes_jput(b: int, c: int) -> int =
  let p = buf_u64(b, 40) in
  p >= 262000 ? b :
  (let _w = buf_set_byte(b, 147456 + p, c) in
   let _u = buf_set_u64(b, 40, p + 1) in
   b);

/// Append single byte c into TSV buffer at cursor slot 48.
effect(mmap) fn hes_tput(b: int, c: int) -> int =
  let p = buf_u64(b, 48) in
  p >= 130000 ? b :
  (let _w = buf_set_byte(b, 409600 + p, c) in
   let _u = buf_set_u64(b, 48, p + 1) in
   b);

/// Step helper for hes_jput_slice.
effect(mmap) fn hes_jput_slice_step(b: int, i: int) -> int =
  hes_jput(b, buf_byte(b, buf_u64(b, 120) + i));

/// Append n bytes from b+src into JSONL buffer.
effect(mmap) fn hes_jput_slice(b: int, src: int, n: int) -> int =
  let _p = buf_set_u64(b, 120, src) in
  iterate(hes_jput_slice_step, n, b);

/// Step helper for hes_tput_slice.
effect(mmap) fn hes_tput_slice_step(b: int, i: int) -> int =
  hes_tput(b, buf_byte(b, buf_u64(b, 120) + i));

/// Append n bytes from b+src into TSV buffer.
effect(mmap) fn hes_tput_slice(b: int, src: int, n: int) -> int =
  let _p = buf_set_u64(b, 120, src) in
  iterate(hes_tput_slice_step, n, b);

/// Convert nibble 0..15 to lowercase ASCII hex character.
fn hes_hex_ch(v: int) -> int =
  v < 10 ? 48 + v : 87 + v;

/// Step helper for hes_fnv64.
effect(mmap) fn hes_fnv64_step(b: int, i: int) -> int =
  let off = buf_u64(b, 128) in
  let h = buf_u64(b, 136) in
  let x = h ^ buf_byte(b, off + i) in
  let _u = buf_set_u64(b, 136, x * 1099511628211) in
  b;

/// Compute 64-bit FNV-1a hash over b+off for len bytes.
effect(mmap) fn hes_fnv64(b: int, off: int, len: int) -> int =
  let _p = buf_set_u64(b, 128, off) in
  let _h = buf_set_u64(b, 136, 0 - 3750763034362895579) in
  let b2 = iterate(hes_fnv64_step, len, b) in
  buf_u64(b2, 136);

/// Step helper for hes_u64_to_hex.
effect(mmap) fn hes_u64_to_hex_step(b: int, i: int) -> int =
  let v = buf_u64(b, 144) in
  let dst = buf_u64(b, 152) in
  let sh = (15 - i) << 2 in
  hes_wr_u8(b, dst + i, hes_hex_ch((v >> sh) & 15));

/// Write 16-char lowercase hex encoding of 64-bit value v to b+dst.
effect(mmap) fn hes_u64_to_hex(b: int, v: int, dst: int) -> int =
  let _v = buf_set_u64(b, 144, v) in
  let _d = buf_set_u64(b, 152, dst) in
  iterate(hes_u64_to_hex_step, 16, b);

/// Build '<dir>/<name>' in b+4096 (NUL-terminated) and return its length.
effect(mmap) fn hes_join_path(b: int, dir_off: int, name_off: int) -> int =
  let dlen = hes_cstr_len(b, dir_off, 511) in
  let nlen = hes_cstr_len(b, name_off, 250) in
  let _c0 = buf_set_u64(b, 184, dir_off) in
  let _c1 = buf_set_u64(b, 192, 4096) in
  let b1 = iterate(hes_cp_step, dlen, b) in
  let _sl = buf_set_byte(b1, 4096 + dlen, 47) in
  let _c2 = buf_set_u64(b1, 184, name_off) in
  let _c3 = buf_set_u64(b1, 192, 4096 + dlen + 1) in
  let b2 = iterate(hes_cp_step, nlen, b1) in
  let tot = dlen + 1 + nlen in
  let _z = buf_set_byte(b2, 4096 + tot, 0) in
  tot;

/// Emit static status message 'HOST_EDGE_SCAN_OK=1\n' to stdout (zero host probes).
effect(mmap, write) fn hes_print_ok(b: int) -> int =
  let _w0 = buf_set_byte(b, 3500, 72) in let _w1 = buf_set_byte(b, 3501, 79) in
  let _w2 = buf_set_byte(b, 3502, 83) in let _w3 = buf_set_byte(b, 3503, 84) in
  let _w4 = buf_set_byte(b, 3504, 95) in let _w5 = buf_set_byte(b, 3505, 69) in
  let _w6 = buf_set_byte(b, 3506, 68) in let _w7 = buf_set_byte(b, 3507, 71) in
  let _w8 = buf_set_byte(b, 3508, 69) in let _w9 = buf_set_byte(b, 3509, 95) in
  let _w10 = buf_set_byte(b, 3510, 83) in let _w11 = buf_set_byte(b, 3511, 67) in
  let _w12 = buf_set_byte(b, 3512, 65) in let _w13 = buf_set_byte(b, 3513, 78) in
  let _w14 = buf_set_byte(b, 3514, 95) in let _w15 = buf_set_byte(b, 3515, 79) in
  let _w16 = buf_set_byte(b, 3516, 75) in let _w17 = buf_set_byte(b, 3517, 61) in
  let _w18 = buf_set_byte(b, 3518, 49) in let _w19 = buf_set_byte(b, 3519, 10) in
  let _wr = sys_write(1, b + 3500, 20) in
  0;

/// Append '{"schema":"gs-host-edge/v1","kind":"' into JSONL buffer.
effect(mmap) fn hes_jput_hdr(b: int) -> int =
  let b0 = hes_jput(b, 123) in let b1 = hes_jput(b0, 34) in
  let b2 = hes_jput(b1, 115) in let b3 = hes_jput(b2, 99) in
  let b4 = hes_jput(b3, 104) in let b5 = hes_jput(b4, 101) in
  let b6 = hes_jput(b5, 109) in let b7 = hes_jput(b6, 97) in
  let b8 = hes_jput(b7, 34) in let b9 = hes_jput(b8, 58) in
  let b10 = hes_jput(b9, 34) in let b11 = hes_jput(b10, 103) in
  let b12 = hes_jput(b11, 115) in let b13 = hes_jput(b12, 45) in
  let b14 = hes_jput(b13, 104) in let b15 = hes_jput(b14, 111) in
  let b16 = hes_jput(b15, 115) in let b17 = hes_jput(b16, 116) in
  let b18 = hes_jput(b17, 45) in let b19 = hes_jput(b18, 101) in
  let b20 = hes_jput(b19, 100) in let b21 = hes_jput(b20, 103) in
  let b22 = hes_jput(b21, 101) in let b23 = hes_jput(b22, 47) in
  let b24 = hes_jput(b23, 118) in let b25 = hes_jput(b24, 49) in
  let b26 = hes_jput(b25, 34) in let b27 = hes_jput(b26, 44) in
  let b28 = hes_jput(b27, 34) in let b29 = hes_jput(b28, 107) in
  let b30 = hes_jput(b29, 105) in let b31 = hes_jput(b30, 110) in
  let b32 = hes_jput(b31, 100) in let b33 = hes_jput(b32, 34) in
  let b34 = hes_jput(b33, 58) in hes_jput(b34, 34);

/// Append '","host_path":"' into JSONL buffer.
effect(mmap) fn hes_jput_hp(b: int) -> int =
  let b0 = hes_jput(b, 34) in let b1 = hes_jput(b0, 44) in
  let b2 = hes_jput(b1, 34) in let b3 = hes_jput(b2, 104) in
  let b4 = hes_jput(b3, 111) in let b5 = hes_jput(b4, 115) in
  let b6 = hes_jput(b5, 116) in let b7 = hes_jput(b6, 95) in
  let b8 = hes_jput(b7, 112) in let b9 = hes_jput(b8, 97) in
  let b10 = hes_jput(b9, 116) in let b11 = hes_jput(b10, 104) in
  let b12 = hes_jput(b11, 34) in let b13 = hes_jput(b12, 58) in
  hes_jput(b13, 34);

/// Append '","target_elf":"' into JSONL buffer.
effect(mmap) fn hes_jput_te(b: int) -> int =
  let b0 = hes_jput(b, 34) in let b1 = hes_jput(b0, 44) in
  let b2 = hes_jput(b1, 34) in let b3 = hes_jput(b2, 116) in
  let b4 = hes_jput(b3, 97) in let b5 = hes_jput(b4, 114) in
  let b6 = hes_jput(b5, 103) in let b7 = hes_jput(b6, 101) in
  let b8 = hes_jput(b7, 116) in let b9 = hes_jput(b8, 95) in
  let b10 = hes_jput(b9, 101) in let b11 = hes_jput(b10, 108) in
  let b12 = hes_jput(b11, 102) in let b13 = hes_jput(b12, 34) in
  let b14 = hes_jput(b13, 58) in hes_jput(b14, 34);

/// Append '","verify_mode":"' into JSONL buffer.
effect(mmap) fn hes_jput_vm(b: int) -> int =
  let b0 = hes_jput(b, 34) in let b1 = hes_jput(b0, 44) in
  let b2 = hes_jput(b1, 34) in let b3 = hes_jput(b2, 118) in
  let b4 = hes_jput(b3, 101) in let b5 = hes_jput(b4, 114) in
  let b6 = hes_jput(b5, 105) in let b7 = hes_jput(b6, 102) in
  let b8 = hes_jput(b7, 121) in let b9 = hes_jput(b8, 95) in
  let b10 = hes_jput(b9, 109) in let b11 = hes_jput(b10, 111) in
  let b12 = hes_jput(b11, 100) in let b13 = hes_jput(b12, 101) in
  let b14 = hes_jput(b13, 34) in let b15 = hes_jput(b14, 58) in
  hes_jput(b15, 34);

/// Append '","sha256_or_symlink":"' into JSONL buffer.
effect(mmap) fn hes_jput_digest(b: int) -> int =
  let b0 = hes_jput(b, 34) in let b1 = hes_jput(b0, 44) in
  let b2 = hes_jput(b1, 34) in let b3 = hes_jput(b2, 115) in
  let b4 = hes_jput(b3, 104) in let b5 = hes_jput(b4, 97) in
  let b6 = hes_jput(b5, 50) in let b7 = hes_jput(b6, 53) in
  let b8 = hes_jput(b7, 54) in let b9 = hes_jput(b8, 95) in
  let b10 = hes_jput(b9, 111) in let b11 = hes_jput(b10, 114) in
  let b12 = hes_jput(b11, 95) in let b13 = hes_jput(b12, 115) in
  let b14 = hes_jput(b13, 121) in let b15 = hes_jput(b14, 109) in
  let b16 = hes_jput(b15, 108) in let b17 = hes_jput(b16, 105) in
  let b18 = hes_jput(b17, 110) in let b19 = hes_jput(b18, 107) in
  let b20 = hes_jput(b19, 34) in let b21 = hes_jput(b20, 58) in
  hes_jput(b21, 34);

/// Append 'symlink' into JSONL buffer.
effect(mmap) fn hes_jput_symlink(b: int) -> int =
  let b0 = hes_jput(b, 115) in let b1 = hes_jput(b0, 121) in
  let b2 = hes_jput(b1, 109) in let b3 = hes_jput(b2, 108) in
  let b4 = hes_jput(b3, 105) in let b5 = hes_jput(b4, 110) in
  hes_jput(b5, 107);

/// Append 'readlink' into JSONL buffer.
effect(mmap) fn hes_jput_readlink(b: int) -> int =
  let b0 = hes_jput(b, 114) in let b1 = hes_jput(b0, 101) in
  let b2 = hes_jput(b1, 97) in let b3 = hes_jput(b2, 100) in
  let b4 = hes_jput(b3, 108) in let b5 = hes_jput(b4, 105) in
  let b6 = hes_jput(b5, 110) in hes_jput(b6, 107);

/// Append 'script_wrapper' into JSONL buffer.
effect(mmap) fn hes_jput_script(b: int) -> int =
  let b0 = hes_jput(b, 115) in let b1 = hes_jput(b0, 99) in
  let b2 = hes_jput(b1, 114) in let b3 = hes_jput(b2, 105) in
  let b4 = hes_jput(b3, 112) in let b5 = hes_jput(b4, 116) in
  let b6 = hes_jput(b5, 95) in let b7 = hes_jput(b6, 119) in
  let b8 = hes_jput(b7, 114) in let b9 = hes_jput(b8, 97) in
  let b10 = hes_jput(b9, 112) in let b11 = hes_jput(b10, 112) in
  let b12 = hes_jput(b11, 101) in hes_jput(b12, 114);

/// Append 'fnv64' into JSONL buffer.
effect(mmap) fn hes_jput_fnv64(b: int) -> int =
  let b0 = hes_jput(b, 102) in let b1 = hes_jput(b0, 110) in
  let b2 = hes_jput(b1, 118) in let b3 = hes_jput(b2, 54) in
  hes_jput(b3, 52);

/// Append 'symlink' into TSV buffer.
effect(mmap) fn hes_tput_symlink(b: int) -> int =
  let b0 = hes_tput(b, 115) in let b1 = hes_tput(b0, 121) in
  let b2 = hes_tput(b1, 109) in let b3 = hes_tput(b2, 108) in
  let b4 = hes_tput(b3, 105) in let b5 = hes_tput(b4, 110) in
  hes_tput(b5, 107);

/// Append 'script_wrapper' into TSV buffer.
effect(mmap) fn hes_tput_script(b: int) -> int =
  let b0 = hes_tput(b, 115) in let b1 = hes_tput(b0, 99) in
  let b2 = hes_tput(b1, 114) in let b3 = hes_tput(b2, 105) in
  let b4 = hes_tput(b3, 112) in let b5 = hes_tput(b4, 116) in
  let b6 = hes_tput(b5, 95) in let b7 = hes_tput(b6, 119) in
  let b8 = hes_tput(b7, 114) in let b9 = hes_tput(b8, 97) in
  let b10 = hes_tput(b9, 112) in let b11 = hes_tput(b10, 112) in
  let b12 = hes_tput(b11, 101) in hes_tput(b12, 114);

/// Return 1 if entry name at b+off is '.' or '..'.
effect(mmap) fn hes_is_dot(b: int, off: int) -> int =
  let c0 = buf_byte(b, off) in
  let c1 = buf_byte(b, off + 1) in
  let c2 = buf_byte(b, off + 2) in
  c0 != 46 ? 0 :
  (c1 == 0 ? 1 : (c1 == 46 ? (c2 == 0 ? 1 : 0) : 0));

/// Parse one linux_dirent64 entry from b+16384+off into entry table b+81920.
effect(mmap) fn hes_dents_step(b: int, i: int) -> int =
  let off = buf_u64(b, 56) in
  let nr = buf_u64(b, 64) in
  off >= nr ? b :
  (let base = 16384 + off in
   let reclen = buf_byte(b, base + 16) + (buf_byte(b, base + 17) << 8) in
   reclen <= 0 ? (let _x = buf_set_u64(b, 56, nr) in b) :
   (let dtype = buf_byte(b, base + 18) in
    let noff = base + 19 in
    let _no = buf_set_u64(b, 56, off + reclen) in
    hes_is_dot(b, noff) != 0 ? b :
    (let cnt = buf_u64(b, 24) in
     cnt >= 256 ? b :
     (let slot = 81920 + (cnt << 8) in
      let _dt = buf_set_byte(b, slot, dtype) in
      let nlen = hes_cstr_len(b, noff, 250) in
      let _c0 = buf_set_u64(b, 184, noff) in
      let _c1 = buf_set_u64(b, 192, slot + 1) in
      let b2 = iterate(hes_cp_step, nlen, b) in
      let _z = buf_set_byte(b2, slot + 1 + nlen, 0) in
      let _u = buf_set_u64(b2, 24, cnt + 1) in
      b2))));

/// Step helper for hes_slot_gt.
effect(mmap) fn hes_slot_gt_step(b: int, i: int) -> int =
  buf_u64(b, 104) != 0 ? b :
  (let ca = buf_byte(b, buf_u64(b, 88) + i) in
   let cc = buf_byte(b, buf_u64(b, 96) + i) in
   ca > cc ? (let _x = buf_set_u64(b, 104, 1) in let _y = buf_set_u64(b, 112, 1) in b) :
   (ca < cc ? (let _x = buf_set_u64(b, 104, 1) in b) :
    (ca == 0 ? (let _x = buf_set_u64(b, 104, 1) in b) : b)));

/// Lexicographically compare two 256B entry slots at idx a and idx c; return 1 if a > c.
effect(mmap) fn hes_slot_gt(b: int, a: int, c: int) -> int =
  let _p0 = buf_set_u64(b, 88, 81920 + (a << 8) + 1) in
  let _p1 = buf_set_u64(b, 96, 81920 + (c << 8) + 1) in
  let _p2 = buf_set_u64(b, 104, 0) in
  let _p3 = buf_set_u64(b, 112, 0) in
  let b2 = iterate(hes_slot_gt_step, 250, b) in
  buf_u64(b2, 112);

/// Byte-swap step for hes_slot_swap.
effect(mmap) fn hes_slot_swap_step(b: int, i: int) -> int =
  let sa = buf_u64(b, 88) + i in
  let sc = buf_u64(b, 96) + i in
  let ta = buf_byte(b, sa) in
  let tc = buf_byte(b, sc) in
  let _w0 = buf_set_byte(b, sa, tc) in
  hes_wr_u8(b, sc, ta);

/// Swap two 256B entry slots a and c in b+81920.
effect(mmap) fn hes_slot_swap(b: int, a: int, c: int) -> int =
  let _p0 = buf_set_u64(b, 88, 81920 + (a << 8)) in
  let _p1 = buf_set_u64(b, 96, 81920 + (c << 8)) in
  iterate(hes_slot_swap_step, 256, b);

/// Inner sort pass for deterministic entry ordering.
effect(mmap) fn hes_sort_inner(b: int, j: int) -> int =
  let cnt = buf_u64(b, 24) in
  let idx = buf_u64(b, 200) in
  let k = idx + 1 + j in
  k >= cnt ? b :
  (hes_slot_gt(b, idx, k) != 0 ? hes_slot_swap(b, idx, k) : b);

/// Outer sort step for deterministic entry ordering.
effect(mmap) fn hes_sort_outer(b: int, i: int) -> int =
  let cnt = buf_u64(b, 24) in
  i >= cnt ? b :
  (let _i = buf_set_u64(b, 200, i) in
   iterate(hes_sort_inner, cnt, b));

/// Emit JSONL + TSV record for one valid symlink entry.
effect(mmap) fn hes_format_symlink(b: int, plen: int, rn: int) -> int =
  let b0 = hes_jput_hdr(b) in
  let b1 = hes_jput_symlink(b0) in
  let b2 = hes_jput_hp(b1) in
  let b3 = hes_jput_slice(b2, 4096, plen) in
  let b4 = hes_jput_te(b3) in
  let b5 = hes_jput_slice(b4, 6144, rn) in
  let b6 = hes_jput_vm(b5) in
  let b7 = hes_jput_readlink(b6) in
  let b8 = hes_jput_digest(b7) in
  let b9 = hes_jput_slice(b8, 6144, rn) in
  let b10 = hes_jput(b9, 34) in
  let b11 = hes_jput(b10, 125) in
  let b12 = hes_jput(b11, 10) in
  let t0 = hes_tput_slice(b12, 4096, plen) in
  let t1 = hes_tput(t0, 9) in
  let t2 = hes_tput_slice(t1, 6144, rn) in
  let t3 = hes_tput(t2, 9) in
  let t4 = hes_tput_symlink(t3) in
  let t5 = hes_tput(t4, 9) in
  let t6 = hes_tput(t5, 111) in
  let t7 = hes_tput(t6, 107) in
  hes_tput(t7, 10);

/// Process one symlink entry: readlink, verify target opens, emit JSONL + TSV.
effect(mmap, openat, fs_ro, close) fn hes_emit_symlink(b: int, plen: int) -> int =
  let rn = sys_readlink(b + 4096, b + 6144, 511) in
  rn <= 0 ? (let _d = buf_set_u64(b, 32, 1) in b) :
  (let _z = buf_set_byte(b, 6144 + rn, 0) in
   let tfd = sys_openat(0 - 100, b + 6144, 131072, 0) in
   tfd < 0 ? (let _d = buf_set_u64(b, 32, 1) in b) :
   (let _cl = sys_close(tfd) in
    hes_format_symlink(b, plen, rn)));

/// Emit JSONL + TSV record for one regular file entry with 16-hex FNV-1a-64 digest.
effect(mmap) fn hes_format_reg(b: int, plen: int) -> int =
  let b0 = hes_jput_hdr(b) in
  let b1 = hes_jput_script(b0) in
  let b2 = hes_jput_hp(b1) in
  let b3 = hes_jput_slice(b2, 4096, plen) in
  let b4 = hes_jput_te(b3) in
  let b5 = hes_jput_slice(b4, 4096, plen) in
  let b6 = hes_jput_vm(b5) in
  let b7 = hes_jput_fnv64(b6) in
  let b8 = hes_jput_digest(b7) in
  let b9 = hes_jput_slice(b8, 3600, 16) in
  let b10 = hes_jput(b9, 34) in
  let b11 = hes_jput(b10, 125) in
  let b12 = hes_jput(b11, 10) in
  let t0 = hes_tput_slice(b12, 4096, plen) in
  let t1 = hes_tput(t0, 9) in
  let t2 = hes_tput_slice(t1, 3600, 16) in
  let t3 = hes_tput(t2, 9) in
  let t4 = hes_tput_script(t3) in
  let t5 = hes_tput(t4, 9) in
  let t6 = hes_tput(t5, 111) in
  let t7 = hes_tput(t6, 107) in
  hes_tput(t7, 10);

/// Process one regular file entry: compute FNV-1a-64 hex digest, emit JSONL + TSV.
effect(mmap, openat, read, close) fn hes_emit_reg(b: int, plen: int) -> int =
  let fd = sys_openat(0 - 100, b + 4096, 131072, 0) in
  fd < 0 ? (let _d = buf_set_u64(b, 32, 1) in b) :
  (let nr = sys_read(fd, b + 8192, 8192) in
   let _cl = sys_close(fd) in
   nr < 0 ? (let _d = buf_set_u64(b, 32, 1) in b) :
   (let h = hes_fnv64(b, 8192, nr) in
    let _hx = hes_u64_to_hex(b, h, 3600) in
    hes_format_reg(b, plen)));

/// Process sorted entry slot i and emit edge record if symlink or regular file.
effect(mmap, openat, read, fs_ro, close) fn hes_emit_entry(b: int, i: int) -> int =
  let cnt = buf_u64(b, 24) in
  i >= cnt ? b :
  (let slot = 81920 + (i << 8) in
   let dtype = buf_byte(b, slot) in
   let plen = hes_join_path(b, 1536, slot + 1) in
   dtype == 10 ? hes_emit_symlink(b, plen) :
   (dtype == 8 ? hes_emit_reg(b, plen) : b));

/// Execute --host-wrappers <dir> <out_jsonl> <out_tsv> scan mode.
effect(mmap, openat, read, write, close, fs_ro) fn hes_run_scan(b: int) -> int =
  let b0 = hes_copy_argv_z(b, 2, 1536, 511) in
  let b1 = hes_copy_argv_z(b0, 3, 2048, 511) in
  let b2 = hes_copy_argv_z(b1, 4, 2560, 511) in
  let dfd = sys_openat(0 - 100, b2 + 1536, 196608, 0) in
  dfd < 0 ? 1 :
  (let nr = sys_getdents64(dfd, b2 + 16384, 65536) in
   let _cl = sys_close(dfd) in
   nr <= 0 ? 1 :
   (let _o0 = buf_set_u64(b2, 56, 0) in
    let _o1 = buf_set_u64(b2, 64, nr) in
    let _o2 = buf_set_u64(b2, 24, 0) in
    let _o3 = buf_set_u64(b2, 32, 0) in
    let _o4 = buf_set_u64(b2, 40, 0) in
    let _o5 = buf_set_u64(b2, 48, 0) in
    let b3 = iterate(hes_dents_step, 512, b2) in
    let cnt = buf_u64(b3, 24) in
    let b4 = iterate(hes_sort_outer, cnt, b3) in
    let b5 = iterate(hes_emit_entry, cnt, b4) in
    buf_u64(b5, 32) != 0 ? 1 :
    (let jfd = sys_openat(0 - 100, b5 + 2048, 131649, 384) in
     jfd < 0 ? 1 :
     (let _jw = sys_write(jfd, b5 + 147456, buf_u64(b5, 40)) in
      let _jc = sys_close(jfd) in
      let tfd = sys_openat(0 - 100, b5 + 2560, 131649, 384) in
      tfd < 0 ? 1 :
      (let _tw = sys_write(tfd, b5 + 409600, buf_u64(b5, 48)) in
       let _tc = sys_close(tfd) in
       hes_print_ok(b5))))));

/// Scan tab and newline positions for one TSV line starting at slot 224.
effect(mmap) fn hes_vscan_step(b: int, j: int) -> int =
  let cur = buf_u64(b, 224) + j in
  cur >= buf_u64(b, 216) ? b :
  (buf_u64(b, 256) != 0 ? b :
   (let c = buf_byte(b, 540672 + cur) in
    c == 10 ? (let _w = buf_set_u64(b, 256, cur) in b) :
    (c != 9 ? b :
     (buf_u64(b, 232) == 0 ? (let _w = buf_set_u64(b, 232, cur) in b) :
      (buf_u64(b, 240) == 0 ? (let _w = buf_set_u64(b, 240, cur) in b) :
       (buf_u64(b, 248) == 0 ? (let _w = buf_set_u64(b, 248, cur) in b) : b))))));

/// Verify symlink at b+4096 matches expected target at b+4608 and opens cleanly.
effect(mmap, openat, fs_ro, close) fn hes_verify_symlink(b: int) -> int =
  let rn = sys_readlink(b + 4096, b + 6144, 511) in
  rn <= 0 ? (let _f = buf_set_u64(b, 72, 1) in b) :
  (let _z = buf_set_byte(b, 6144 + rn, 0) in
   hes_streq(b, 6144, 4608, 511) == 0 ? (let _f = buf_set_u64(b, 72, 1) in b) :
   (let tfd = sys_openat(0 - 100, b + 6144, 131072, 0) in
    tfd < 0 ? (let _f = buf_set_u64(b, 72, 1) in b) :
    (let _cl = sys_close(tfd) in b)));

/// Verify regular file at b+4096 matches expected FNV-1a-64 hex digest at b+4608.
effect(mmap, openat, read, close) fn hes_verify_reg(b: int) -> int =
  let fd = sys_openat(0 - 100, b + 4096, 131072, 0) in
  fd < 0 ? (let _f = buf_set_u64(b, 72, 1) in b) :
  (let nr = sys_read(fd, b + 8192, 8192) in
   let _cl = sys_close(fd) in
   nr < 0 ? (let _f = buf_set_u64(b, 72, 1) in b) :
   (let h = hes_fnv64(b, 8192, nr) in
    let _hx = hes_u64_to_hex(b, h, 3600) in
    let _z = buf_set_byte(b, 3616, 0) in
    hes_streq(b, 3600, 4608, 20) == 0 ? (let _f = buf_set_u64(b, 72, 1) in b) : b));

/// Copy path/expected fields and dispatch symlink or regular file verification.
effect(mmap, openat, read, fs_ro, close) fn hes_verify_dispatch(b: int, pos: int, t1: int, t2: int) -> int =
  let p_len = t1 - pos in
  let e_off = t1 + 1 in
  let e_len = t2 - e_off in
  let k_off = t2 + 1 in
  let _c0 = buf_set_u64(b, 184, 540672 + pos) in
  let _c1 = buf_set_u64(b, 192, 4096) in
  let b3 = iterate(hes_cp_step, p_len, b) in
  let _z0 = buf_set_byte(b3, 4096 + p_len, 0) in
  let _c2 = buf_set_u64(b3, 184, 540672 + e_off) in
  let _c3 = buf_set_u64(b3, 192, 4608) in
  let b4 = iterate(hes_cp_step, e_len, b3) in
  let _z1 = buf_set_byte(b4, 4608 + e_len, 0) in
  let k0 = buf_byte(b4, 540672 + k_off) in
  let k1 = buf_byte(b4, 540672 + k_off + 1) in
  let is_sym = k0 == 115 ? (k1 == 121 ? 1 : 0) : 0 in
  is_sym != 0 ? hes_verify_symlink(b4) : hes_verify_reg(b4);

/// Parse one TSV line in b+540672 and verify the referenced symlink or file digest.
effect(mmap, openat, read, fs_ro, close) fn hes_verify_line(b: int, i: int) -> int =
  let pos = buf_u64(b, 208) in
  let total = buf_u64(b, 216) in
  pos >= total ? b :
  (buf_u64(b, 72) != 0 ? b :
   (let _s0 = buf_set_u64(b, 224, pos) in
    let _s1 = buf_set_u64(b, 232, 0) in
    let _s2 = buf_set_u64(b, 240, 0) in
    let _s3 = buf_set_u64(b, 248, 0) in
    let _s4 = buf_set_u64(b, 256, 0) in
    let b2 = iterate(hes_vscan_step, 1024, b) in
    let t1 = buf_u64(b2, 232) in
    let t2 = buf_u64(b2, 240) in
    let t3 = buf_u64(b2, 248) in
    let nl = buf_u64(b2, 256) in
    let next_pos = nl == 0 ? total : nl + 1 in
    let _np = buf_set_u64(b2, 208, next_pos) in
    let ok = t1 == 0 ? 0 : (t2 == 0 ? 0 : (t3 == 0 ? 0 : 1)) in
    ok == 0 ? b2 : hes_verify_dispatch(b2, pos, t1, t2)));

/// Execute --verify <edges_tsv> fail-closed verification mode.
effect(mmap, openat, read, fs_ro, close) fn hes_run_verify(b: int) -> int =
  let b0 = hes_copy_argv_z(b, 2, 1536, 511) in
  let fd = sys_openat(0 - 100, b0 + 1536, 131072, 0) in
  fd < 0 ? 1 :
  (let nr = sys_read(fd, b0 + 540672, 260000) in
   let _cl = sys_close(fd) in
   nr < 0 ? 1 :
   (let _p0 = buf_set_u64(b0, 208, 0) in
    let _p1 = buf_set_u64(b0, 216, nr) in
    let _p2 = buf_set_u64(b0, 72, 0) in
    let b1 = iterate(hes_verify_line, 512, b0) in
    buf_u64(b1, 72) != 0 ? 1 : 0));

/// Compare single byte of needle against haystack position.
effect(mmap) fn hes_needle_ch_step(b: int, j: int) -> int =
  let hc = buf_byte(b, buf_u64(b, 288) + j) in
  let nc = buf_byte(b, 2048 + j) in
  hc != nc ? (let _m = buf_set_u64(b, 296, 0) in b) : b;

/// Try matching needle at offset start+i.
effect(mmap) fn hes_needle_pos_step(b: int, i: int) -> int =
  buf_u64(b, 280) != 0 ? b :
  (let nlen = buf_u64(b, 264) in
   let base = 540672 + buf_u64(b, 272) + i in
   let _p = buf_set_u64(b, 288, base) in
   let _m = buf_set_u64(b, 296, 1) in
   let b2 = iterate(hes_needle_ch_step, nlen, b) in
   buf_u64(b2, 296) != 0 ? (let _f = buf_set_u64(b2, 280, 1) in b2) : b2);

/// Check whether needle (b+2048, len slot 264) occurs inside b+540672+[start..end).
effect(mmap) fn hes_line_has_needle(b: int, start: int, lend: int) -> int =
  let nlen = buf_u64(b, 264) in
  nlen <= 0 ? 0 :
  (lend - start < nlen ? 0 :
   (let _s = buf_set_u64(b, 272, start) in
    let _f = buf_set_u64(b, 280, 0) in
    let b2 = iterate(hes_needle_pos_step, lend - start - nlen + 1, b) in
    buf_u64(b2, 280)));

/// Find newline byte starting at slot 224 inside b+540672.
effect(mmap) fn hes_nl_step(b: int, j: int) -> int =
  buf_u64(b, 256) != 0 ? b :
  (let cur = buf_u64(b, 224) + j in
   cur >= buf_u64(b, 216) ? b :
   (buf_byte(b, 540672 + cur) == 10 ? (let _w = buf_set_u64(b, 256, cur) in b) : b));

/// Scan one JSONL line in --impact mode and write matching lines to stdout.
effect(mmap, write) fn hes_impact_line(b: int, i: int) -> int =
  let pos = buf_u64(b, 208) in
  let total = buf_u64(b, 216) in
  pos >= total ? b :
  (let _s0 = buf_set_u64(b, 224, pos) in
   let _s1 = buf_set_u64(b, 256, 0) in
   let b2 = iterate(hes_nl_step, 2048, b) in
   let nl = buf_u64(b2, 256) in
   let lend = nl == 0 ? total : nl in
   let next_pos = nl == 0 ? total : nl + 1 in
   let _np = buf_set_u64(b2, 208, next_pos) in
   let hit = hes_line_has_needle(b2, pos, lend) in
   hit == 0 ? b2 :
   (let extra = nl == 0 ? 0 : 1 in
    let wptr = b2 + 540672 + pos in
    let wlen = lend - pos + extra in
    let _w = sys_write(1, wptr, wlen) in
    let _h = buf_set_u64(b2, 80, buf_u64(b2, 80) + 1) in
    b2));

/// Execute --impact <edges_jsonl> <needle> blast-radius query mode.
effect(mmap, openat, read, write, close) fn hes_run_impact(b: int) -> int =
  let b0 = hes_copy_argv_z(b, 2, 1536, 511) in
  let b1 = hes_copy_argv_z(b0, 3, 2048, 255) in
  let nlen = hes_cstr_len(b1, 2048, 255) in
  let _nl = buf_set_u64(b1, 264, nlen) in
  let fd = sys_openat(0 - 100, b1 + 1536, 131072, 0) in
  fd < 0 ? 1 :
  (let nr = sys_read(fd, b1 + 540672, 260000) in
   let _cl = sys_close(fd) in
   nr < 0 ? 1 :
   (let _p0 = buf_set_u64(b1, 208, 0) in
    let _p1 = buf_set_u64(b1, 216, nr) in
    let _p2 = buf_set_u64(b1, 80, 0) in
    let _b2 = iterate(hes_impact_line, 512, b1) in
    0));

/// Entrypoint: dispatch opt-in --host-wrappers, --verify, --impact, or zero-probe ok.
effect(mmap, openat, read, write, close, fs_ro) fn main() -> int =
  let argc = cli_argc() in
  let b = sys_mmap_rw(1048576) in
  argc < 2 ? hes_print_ok(b) :
  (let b0 = hes_copy_argv_z(b, 1, 1024, 32) in
   hes_is_mode_scan(b0) != 0 ? (argc < 5 ? 1 : hes_run_scan(b0)) :
   (hes_is_mode_verify(b0) != 0 ? (argc < 3 ? 1 : hes_run_verify(b0)) :
    (hes_is_mode_impact(b0) != 0 ? (argc < 4 ? 1 : hes_run_impact(b0)) :
     hes_print_ok(b0))));
