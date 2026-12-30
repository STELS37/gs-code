/// Pure-GS zero-libc release manifest & checksum gate CLI.
/// Validates required release manifest fields (version, elf_count>=1, tar_det=1, python_calls=0,
/// internal_leaks=0, post_uninstall_files=0, sha256=<64 lowercase hex>) and rejects any internal
/// fleet/host leak, missing/duplicate required key, or malformed value fail-closed (RC=1).
/// Usage: verify <release.manifest>
/// Exit: 0 = pass (compact summary), 1 = fail-closed (empty stdout).
/// Arena layout (256 KiB mmap):
///   0..511          : argv[1] manifest path (NUL-terminated)
///   1024..2047      : 8-byte aligned scratch state slots
///   4096..69631     : manifest bytes (max 64 KiB)
///   69632..73727    : formatted stdout buffer (zero .rodata)

/// Read one byte at arena offset off via u64 load + mask.
effect(mmap) fn rd_u8(b: int, off: int) -> int =
  buf_u64(b, off) & 255;

/// Write one byte at arena offset off via read-modify-write u64.
effect(mmap) fn wr_u8(b: int, off: int, val: int) -> int =
  let w = buf_u64(b, off) in
  let _s = buf_set_u64(b, off, (w & (0 - 256)) | (val & 255)) in
  b;

/// Copy one byte of argv[slot 1032] into arena[slot 1024 + i].
effect(mmap) fn copy_argv_step(b: int, i: int) -> int =
  buf_u64(b, 1040) != 0 ? b :
  (let idx = buf_u64(b, 1032) in
   let dst = buf_u64(b, 1024) in
   let ch = cli_argv_byte(idx, i) in
   ch <= 0 ?
     (let _w = wr_u8(b, dst + i, 0) in
      let _d = buf_set_u64(b, 1040, 1) in b) :
     wr_u8(b, dst + i, ch));

/// Copy NUL-terminated CLI argument idx into arena[dst .. dst+maxn].
effect(mmap) fn copy_argv_z(b: int, idx: int, dst: int, maxn: int) -> int =
  let _p0 = buf_set_u64(b, 1024, dst) in
  let _p1 = buf_set_u64(b, 1032, idx) in
  let _p2 = buf_set_u64(b, 1040, 0) in
  iterate(copy_argv_step, maxn, b);

/// Mix one byte of slice starting at slot 1048 into 64-bit FNV-1a hash in slot 1056.
effect(mmap) fn fnv_step(b: int, i: int) -> int =
  let base = buf_u64(b, 1048) in
  let h0 = buf_u64(b, 1056) in
  let _u = buf_set_u64(b, 1056, (h0 ^ rd_u8(b, base + i)) * 1099511628211) in
  b;

/// Compute 64-bit FNV-1a hash of arena[off .. off + slen).
effect(mmap) fn fnv1a_slice(b: int, off: int, slen: int) -> int =
  let _p0 = buf_set_u64(b, 1048, off) in
  let _p1 = buf_set_u64(b, 1056, 14695981039346656037) in
  let b1 = iterate(fnv_step, slen, b) in
  buf_u64(b1, 1056);

/// Find newline (10) from slot 1088 within maxn bytes.
effect(mmap) fn find_nl_step(b: int, i: int) -> int =
  buf_u64(b, 1104) != 0 ? b :
  (rd_u8(b, buf_u64(b, 1088) + i) == 10 ?
     (let _r = buf_set_u64(b, 1096, i) in let _d = buf_set_u64(b, 1104, 1) in b) : b);

/// Return length until newline (or maxn) starting at off.
effect(mmap) fn span_until_nl(b: int, off: int, maxn: int) -> int =
  let _a = buf_set_u64(b, 1088, off) in
  let _b = buf_set_u64(b, 1096, maxn) in
  let _c = buf_set_u64(b, 1104, 0) in
  let b1 = iterate(find_nl_step, maxn, b) in
  buf_u64(b1, 1096);

/// Find '=' (61) from slot 1064 within maxn bytes.
effect(mmap) fn find_eq_step(b: int, i: int) -> int =
  buf_u64(b, 1080) != 0 ? b :
  (rd_u8(b, buf_u64(b, 1064) + i) == 61 ?
     (let _r = buf_set_u64(b, 1072, i) in let _d = buf_set_u64(b, 1080, 1) in b) : b);

/// Return length until '=' (or maxn) starting at off.
effect(mmap) fn span_until_eq(b: int, off: int, maxn: int) -> int =
  let _a = buf_set_u64(b, 1064, off) in
  let _b = buf_set_u64(b, 1072, maxn) in
  let _c = buf_set_u64(b, 1080, 0) in
  let b1 = iterate(find_eq_step, maxn, b) in
  buf_u64(b1, 1072);

/// Check byte ch is lowercase hex [0-9a-f].
fn is_lhex(ch: int) -> int =
  (ch >= 48 ? (ch <= 57 ? 1 : 0) : 0) != 0 ? 1 :
  (ch >= 97 ? (ch <= 102 ? 1 : 0) : 0);

/// Verify all 64 bytes starting at slot 1120 are lowercase hex.
effect(mmap) fn hex_chk_step(b: int, i: int) -> int =
  is_lhex(rd_u8(b, buf_u64(b, 1120) + i)) == 0 ?
    (let _e = buf_set_u64(b, 1128, 1) in b) : b;

/// Return 1 if [off, off+slen) is exactly 64 lowercase hex digits.
effect(mmap) fn is_sha256_hex(b: int, off: int, slen: int) -> int =
  slen != 64 ? 0 :
  (let _p = buf_set_u64(b, 1120, off) in
   let _e = buf_set_u64(b, 1128, 0) in
   let b1 = iterate(hex_chk_step, 64, b) in
   buf_u64(b1, 1128) == 0 ? 1 : 0);

/// Accumulate decimal integer from [slot 1136, +vlen), setting slot 1152=1 on non-digit.
effect(mmap) fn dec_parse_step(b: int, i: int) -> int =
  let ch = rd_u8(b, buf_u64(b, 1136) + i) in
  (ch < 48 ? 1 : (ch > 57 ? 1 : 0)) != 0 ?
    (let _e = buf_set_u64(b, 1152, 1) in b) :
    (let _v = buf_set_u64(b, 1144, buf_u64(b, 1144) * 10 + (ch - 48)) in b);

/// Parse unsigned decimal integer at [off, off+slen); stores result in slot 1144, returns 0 on ok.
effect(mmap) fn parse_uint(b: int, off: int, slen: int) -> int =
  slen <= 0 ? 1 :
  slen > 12 ? 1 :
  (let _p = buf_set_u64(b, 1136, off) in
   let _v = buf_set_u64(b, 1144, 0) in
   let _e = buf_set_u64(b, 1152, 0) in
   let b1 = iterate(dec_parse_step, slen, b) in
   buf_u64(b1, 1152));

/// Match "/var/lib/gsd" or "/opt/gs-code" (12 B) at arena[p].
effect(mmap) fn is_host_path_at(b: int, p: int) -> int =
  rd_u8(b, p) != 47 ? 0 :
  ((rd_u8(b, p + 1) == 118 ?
      (rd_u8(b, p + 2) == 97 ?
        (rd_u8(b, p + 3) == 114 ?
          (rd_u8(b, p + 4) == 47 ?
            (rd_u8(b, p + 5) == 108 ?
              (rd_u8(b, p + 6) == 105 ?
                (rd_u8(b, p + 7) == 98 ?
                  (rd_u8(b, p + 8) == 47 ?
                    (rd_u8(b, p + 9) == 103 ?
                      (rd_u8(b, p + 10) == 115 ?
                        (rd_u8(b, p + 11) == 100 ? 1 : 0) : 0) : 0) : 0) : 0) : 0) : 0) : 0) : 0) : 0) : 0) == 1 ? 1 :
   (rd_u8(b, p + 1) == 111 ?
      (rd_u8(b, p + 2) == 112 ?
        (rd_u8(b, p + 3) == 116 ?
          (rd_u8(b, p + 4) == 47 ?
            (rd_u8(b, p + 5) == 103 ?
              (rd_u8(b, p + 6) == 115 ?
                (rd_u8(b, p + 7) == 45 ?
                  (rd_u8(b, p + 8) == 99 ?
                    (rd_u8(b, p + 9) == 111 ?
                      (rd_u8(b, p + 10) == 100 ?
                        (rd_u8(b, p + 11) == 101 ? 1 : 0) : 0) : 0) : 0) : 0) : 0) : 0) : 0) : 0) : 0) : 0));

/// Match "de3-netcup" or "de2-netcup" (10 B) at arena[p].
effect(mmap) fn is_host_name_at(b: int, p: int) -> int =
  rd_u8(b, p) != 100 ? 0 :
  rd_u8(b, p + 1) != 101 ? 0 :
  ((rd_u8(b, p + 2) == 51 ? 1 : (rd_u8(b, p + 2) == 50 ? 1 : 0)) == 0 ? 0 :
   (rd_u8(b, p + 3) == 45 ?
     (rd_u8(b, p + 4) == 110 ?
       (rd_u8(b, p + 5) == 101 ?
         (rd_u8(b, p + 6) == 116 ?
           (rd_u8(b, p + 7) == 99 ?
             (rd_u8(b, p + 8) == 117 ?
               (rd_u8(b, p + 9) == 112 ? 1 : 0) : 0) : 0) : 0) : 0) : 0) : 0));

/// Scan manifest byte i for internal host/fleet leaks, setting slot 1368 on hit.
effect(mmap) fn scan_leak_step(b: int, i: int) -> int =
  let total = buf_u64(b, 1360) in
  let p = 4096 + i in
  let h1 = (total - i) >= 12 ? is_host_path_at(b, p) : 0 in
  let h2 = (total - i) >= 10 ? is_host_name_at(b, p) : 0 in
  (h1 | h2) != 0 ? (let _c = buf_set_u64(b, 1368, buf_u64(b, 1368) + 1) in b) : b;

/// Match key hash against 7 required manifest keys and validate value.
/// FNV-1a-64 hashes populated by caller in slots 1504..1552.
/// Flags bitmask in slot 1240 (must equal 127 = 0b1111111).
effect(mmap) fn handle_kv(b: int, kh: int, voff: int, vlen: int) -> int =
  kh == buf_u64(b, 1504) ?
    (vlen <= 0 ? 1 :
     (buf_u64(b, 1240) & 1) != 0 ? 1 :
     (let _f = buf_set_u64(b, 1240, buf_u64(b, 1240) | 1) in 0)) :
  kh == buf_u64(b, 1512) ?
    (parse_uint(b, voff, vlen) != 0 ? 1 :
     buf_u64(b, 1144) < 1 ? 1 :
     (buf_u64(b, 1240) & 2) != 0 ? 1 :
     (let _n = buf_set_u64(b, 1248, buf_u64(b, 1144)) in
      let _f = buf_set_u64(b, 1240, buf_u64(b, 1240) | 2) in 0)) :
  kh == buf_u64(b, 1520) ?
    ((vlen != 1 ? 1 : (rd_u8(b, voff) != 49 ? 1 : 0)) != 0 ? 1 :
     (buf_u64(b, 1240) & 4) != 0 ? 1 :
     (let _f = buf_set_u64(b, 1240, buf_u64(b, 1240) | 4) in 0)) :
  kh == buf_u64(b, 1528) ?
    ((vlen != 1 ? 1 : (rd_u8(b, voff) != 48 ? 1 : 0)) != 0 ? 1 :
     (buf_u64(b, 1240) & 8) != 0 ? 1 :
     (let _f = buf_set_u64(b, 1240, buf_u64(b, 1240) | 8) in 0)) :
  kh == buf_u64(b, 1536) ?
    ((vlen != 1 ? 1 : (rd_u8(b, voff) != 48 ? 1 : 0)) != 0 ? 1 :
     (buf_u64(b, 1240) & 16) != 0 ? 1 :
     (let _f = buf_set_u64(b, 1240, buf_u64(b, 1240) | 16) in 0)) :
  kh == buf_u64(b, 1544) ?
    ((vlen != 1 ? 1 : (rd_u8(b, voff) != 48 ? 1 : 0)) != 0 ? 1 :
     (buf_u64(b, 1240) & 32) != 0 ? 1 :
     (let _f = buf_set_u64(b, 1240, buf_u64(b, 1240) | 32) in 0)) :
  kh == buf_u64(b, 1552) ?
    (is_sha256_hex(b, voff, vlen) != 1 ? 1 :
     (buf_u64(b, 1240) & 64) != 0 ? 1 :
     (let _f = buf_set_u64(b, 1240, buf_u64(b, 1240) | 64) in 0)) :
  0;

/// Parse one manifest KEY=VALUE line starting at slot 1200 up to slot 1208.
effect(mmap) fn parse_line_step(b: int, i: int) -> int =
  buf_u64(b, 1216) != 0 ? b :
  (let pos = buf_u64(b, 1200) in
   let end = buf_u64(b, 1208) in
   pos >= end ? (let _d = buf_set_u64(b, 1216, 1) in b) :
   (let raw_len = span_until_nl(b, pos, end - pos) in
    let llen = (raw_len > 0 ? (rd_u8(b, pos + raw_len - 1) == 13 ? raw_len - 1 : raw_len) : 0) in
    let _np = buf_set_u64(b, 1200, pos + raw_len + 1) in
    llen == 0 ? b :
    (rd_u8(b, pos) == 35 ? b :
     (let eq = span_until_eq(b, pos, llen) in
      (eq <= 0 ? 1 : (eq >= llen ? 1 : 0)) != 0 ?
        (let _e = buf_set_u64(b, 1224, 1) in let _d = buf_set_u64(b, 1216, 1) in b) :
      (let kh = fnv1a_slice(b, pos, eq) in
       handle_kv(b, kh, pos + eq + 1, llen - eq - 1) != 0 ?
         (let _e = buf_set_u64(b, 1224, 1) in let _d = buf_set_u64(b, 1216, 1) in b) : b)))));

/// Append one byte to stdout buffer (arena[69632]) using cursor at arena[1400].
effect(mmap) fn out_ch(b: int, ch: int) -> int =
  let pos = buf_u64(b, 1400) in
  let _w = wr_u8(b, 69632 + pos, ch) in
  let _p = buf_set_u64(b, 1400, pos + 1) in
  b;

/// Extract decimal digits of arena[1416] in reverse into arena[1432+i], count in arena[1424].
effect(mmap) fn dec_div_step(b: int, i: int) -> int =
  let v = buf_u64(b, 1416) in
  (v == 0 ? (i == 0 ? 1 : 0) : 1) == 0 ? b :
  (let cnt = buf_u64(b, 1424) in
   let _d = wr_u8(b, 1432 + cnt, 48 + (v % 10)) in
   let _v = buf_set_u64(b, 1416, v / 10) in
   let _c = buf_set_u64(b, 1424, cnt + 1) in b);

/// Emit extracted decimal digits in forward order into stdout buffer.
effect(mmap) fn dec_emit_step(b: int, i: int) -> int =
  out_ch(b, rd_u8(b, 1432 + (buf_u64(b, 1424) - 1 - i)));

/// Append decimal representation of non-negative integer val to stdout buffer.
effect(mmap) fn out_dec(b: int, val: int) -> int =
  let _v = buf_set_u64(b, 1416, val) in
  let _c = buf_set_u64(b, 1424, 0) in
  let b1 = iterate(dec_div_step, 16, b) in
  iterate(dec_emit_step, buf_u64(b1, 1424), b1);

/// Store precomputed FNV-1a-64 hashes of the 7 required manifest keys at slots 1504..1552.
effect(mmap) fn init_key_hashes(b: int) -> int =
  let _0 = buf_set_u64(b, 1504, 13502572527641750071) in
  let _1 = buf_set_u64(b, 1512, 14978123053603966314) in
  let _2 = buf_set_u64(b, 1520, 17840579937192560694) in
  let _3 = buf_set_u64(b, 1528, 4135007024467531089) in
  let _4 = buf_set_u64(b, 1536, 15594818104536701695) in
  let _5 = buf_set_u64(b, 1544, 17149530956472443062) in
  let _6 = buf_set_u64(b, 1552, 3586541440702749786) in
  b;

/// Emit "release_verify=pass elf_count=<N> tar_det=1 python_calls=0 internal_leaks=0 post_uninstall_files=0\n".
effect(mmap, write) fn emit_pass(b: int) -> int =
  let _p = buf_set_u64(b, 1400, 0) in
  let b1 = out_ch(out_ch(out_ch(out_ch(out_ch(out_ch(out_ch(out_ch(b, 114), 101), 108), 101), 97), 115), 101), 95) in
  let b2 = out_ch(out_ch(out_ch(out_ch(out_ch(out_ch(out_ch(out_ch(b1, 118), 101), 114), 105), 102), 121), 61), 112) in
  let b3 = out_ch(out_ch(out_ch(out_ch(b2, 97), 115), 115), 32) in
  let b4 = out_ch(out_ch(out_ch(out_ch(out_ch(out_ch(out_ch(out_ch(b3, 101), 108), 102), 95), 99), 111), 117), 110) in
  let b5 = out_ch(out_ch(out_ch(b4, 116), 61), 0) in
  let _u = buf_set_u64(b5, 1400, buf_u64(b5, 1400) - 1) in
  let b6 = out_ch(out_dec(b5, buf_u64(b5, 1248)), 32) in
  let b7 = out_ch(out_ch(out_ch(out_ch(out_ch(out_ch(out_ch(out_ch(b6, 116), 97), 114), 95), 100), 101), 116), 61) in
  let b8 = out_ch(out_ch(b7, 49), 32) in
  let b9 = out_ch(out_ch(out_ch(out_ch(out_ch(out_ch(out_ch(out_ch(b8, 112), 121), 116), 104), 111), 110), 95), 99) in
  let ba = out_ch(out_ch(out_ch(out_ch(out_ch(out_ch(out_ch(out_ch(b9, 97), 108), 108), 115), 61), 48), 32), 105) in
  let bb = out_ch(out_ch(out_ch(out_ch(out_ch(out_ch(out_ch(out_ch(ba, 110), 116), 101), 114), 110), 97), 108), 95) in
  let bc = out_ch(out_ch(out_ch(out_ch(out_ch(out_ch(out_ch(out_ch(bb, 108), 101), 97), 107), 115), 61), 48), 32) in
  let bd = out_ch(out_ch(out_ch(out_ch(out_ch(out_ch(out_ch(out_ch(bc, 112), 111), 115), 116), 95), 117), 110), 105) in
  let be = out_ch(out_ch(out_ch(out_ch(out_ch(out_ch(out_ch(out_ch(bd, 110), 115), 116), 97), 108), 108), 95), 102) in
  let bf = out_ch(out_ch(out_ch(out_ch(out_ch(out_ch(out_ch(be, 105), 108), 101), 115), 61), 48), 10) in
  let _wr = sys_write(1, bf + 69632, buf_u64(bf, 1400)) in
  0;

/// Entrypoint: open argv[1] release manifest, validate fields and leaks fail-closed.
effect(mmap, openat, read, write, close) fn main() -> int =
  let argc = cli_argc() in
  argc != 2 ? 1 :
  (let b0 = sys_mmap_rw(262144) in
   let b1 = copy_argv_z(b0, 1, 0, 511) in
   let fd = sys_openat(0 - 100, b1, 0, 0) in
   fd < 0 ? 1 :
   (let nr = sys_read(fd, b1 + 4096, 65536) in
    let _cl = sys_close(fd) in
    nr <= 0 ? 1 :
    (let _l0 = buf_set_u64(b1, 1360, nr) in
     let _l1 = buf_set_u64(b1, 1368, 0) in
     let bl = iterate(scan_leak_step, nr, b1) in
     buf_u64(bl, 1368) != 0 ? 1 :
     (let bk = init_key_hashes(bl) in
      let _p0 = buf_set_u64(bk, 1200, 4096) in
      let _p1 = buf_set_u64(bk, 1208, 4096 + nr) in
      let _p2 = buf_set_u64(bk, 1216, 0) in
      let _p3 = buf_set_u64(bk, 1224, 0) in
      let _p4 = buf_set_u64(bk, 1240, 0) in
      let _p5 = buf_set_u64(bk, 1248, 0) in
      let bp = iterate(parse_line_step, 256, bk) in
      buf_u64(bp, 1224) != 0 ? 1 :
      buf_u64(bp, 1240) != 127 ? 1 :
      emit_pass(bp)))));
