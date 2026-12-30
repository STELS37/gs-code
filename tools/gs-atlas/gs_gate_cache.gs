/// Pure-GS zero-libc content-addressed FIPS 180-4 SHA-256 pre-commit gate cache CLI.
/// Modes: (no args)/--help (GS_GATE_CACHE_OK=1), --store <cache_dir> <manifest>,
///        --check/--verify <cache_dir> <manifest> (fail-closed RC=1 on miss or 1-byte tamper).
/// Zero mandatory /var/lib/gsd host paths, zero .rodata, fn params <= 6, iterate() nargs <= 6.

/// Read one byte at arena offset off via u64 load + mask.
effect(mmap) fn gc_rd_u8(b: int, off: int) -> int =
  buf_u64(b, off) & 255;

/// Write one byte at arena offset off via read-modify-write u64.
effect(mmap) fn gc_wr_u8(b: int, off: int, val: int) -> int =
  let w = buf_u64(b, off) in
  let _s = buf_set_u64(b, off, (w & (0 - 256)) | (val & 255)) in
  b;

/// Copy one byte of argv[slot 1032] into arena[slot 1024 + i].
effect(mmap) fn gc_copy_argv_step(b: int, i: int) -> int =
  buf_u64(b, 1040) != 0 ? b :
  (let idx = buf_u64(b, 1032) in
   let dst = buf_u64(b, 1024) in
   let ch = cli_argv_byte(idx, i) in
   ch <= 0 ?
     (let _w = gc_wr_u8(b, dst + i, 0) in
      let _d = buf_set_u64(b, 1040, 1) in b) :
     gc_wr_u8(b, dst + i, ch));

/// Copy NUL-terminated CLI argument idx into arena[dst .. dst+maxn].
effect(mmap) fn gc_copy_argv_z(b: int, idx: int, dst: int, maxn: int) -> int =
  let _p0 = buf_set_u64(b, 1024, dst) in
  let _p1 = buf_set_u64(b, 1032, idx) in
  let _p2 = buf_set_u64(b, 1040, 0) in
  iterate(gc_copy_argv_step, maxn, b);

/// Mix one byte of slice starting at slot 1048 into 64-bit FNV-1a hash in slot 1056.
effect(mmap) fn gc_fnv_step(b: int, i: int) -> int =
  let base = buf_u64(b, 1048) in
  let h0 = buf_u64(b, 1056) in
  let _u = buf_set_u64(b, 1056, (h0 ^ gc_rd_u8(b, base + i)) * 1099511628211) in
  b;

/// Compute 64-bit FNV-1a hash of arena[off .. off + slen).
effect(mmap) fn gc_fnv1a_slice(b: int, off: int, slen: int) -> int =
  let _p0 = buf_set_u64(b, 1048, off) in
  let _p1 = buf_set_u64(b, 1056, 14695981039346656037) in
  let b1 = iterate(gc_fnv_step, slen, b) in
  buf_u64(b1, 1056);

/// Find newline (10) from slot 1088 within maxn bytes.
effect(mmap) fn gc_find_nl_step(b: int, i: int) -> int =
  buf_u64(b, 1104) != 0 ? b :
  (gc_rd_u8(b, buf_u64(b, 1088) + i) == 10 ?
     (let _r = buf_set_u64(b, 1096, i) in let _d = buf_set_u64(b, 1104, 1) in b) : b);

/// Return length until newline (or maxn) starting at off.
effect(mmap) fn gc_span_until_nl(b: int, off: int, maxn: int) -> int =
  let _a = buf_set_u64(b, 1088, off) in
  let _b = buf_set_u64(b, 1096, maxn) in
  let _c = buf_set_u64(b, 1104, 0) in
  let b1 = iterate(gc_find_nl_step, maxn, b) in
  buf_u64(b1, 1096);

/// Find '=' (61) from slot 1064 within maxn bytes.
effect(mmap) fn gc_find_eq_step(b: int, i: int) -> int =
  buf_u64(b, 1080) != 0 ? b :
  (gc_rd_u8(b, buf_u64(b, 1064) + i) == 61 ?
     (let _r = buf_set_u64(b, 1072, i) in let _d = buf_set_u64(b, 1080, 1) in b) : b);

/// Return length until '=' (or maxn) starting at off.
effect(mmap) fn gc_span_until_eq(b: int, off: int, maxn: int) -> int =
  let _a = buf_set_u64(b, 1064, off) in
  let _b = buf_set_u64(b, 1072, maxn) in
  let _c = buf_set_u64(b, 1080, 0) in
  let b1 = iterate(gc_find_eq_step, maxn, b) in
  buf_u64(b1, 1072);

/// Check byte ch is lowercase hex [0-9a-f].
fn gc_is_lhex(ch: int) -> int =
  (ch >= 48 ? (ch <= 57 ? 1 : 0) : 0) != 0 ? 1 :
  (ch >= 97 ? (ch <= 102 ? 1 : 0) : 0);

/// Verify all 64 bytes starting at slot 1120 are lowercase hex.
effect(mmap) fn gc_hex_chk_step(b: int, i: int) -> int =
  gc_is_lhex(gc_rd_u8(b, buf_u64(b, 1120) + i)) == 0 ?
    (let _e = buf_set_u64(b, 1128, 1) in b) : b;

/// Return 1 if [off, off+slen) is exactly 64 lowercase hex digits.
effect(mmap) fn gc_is_sha256_hex(b: int, off: int, slen: int) -> int =
  slen != 64 ? 0 :
  (let _p = buf_set_u64(b, 1120, off) in
   let _e = buf_set_u64(b, 1128, 0) in
   let b1 = iterate(gc_hex_chk_step, 64, b) in
   buf_u64(b1, 1128) == 0 ? 1 : 0);

/// Accumulate decimal integer from [slot 1136, +vlen), setting slot 1152=1 on non-digit.
effect(mmap) fn gc_dec_parse_step(b: int, i: int) -> int =
  let ch = gc_rd_u8(b, buf_u64(b, 1136) + i) in
  (ch < 48 ? 1 : (ch > 57 ? 1 : 0)) != 0 ?
    (let _e = buf_set_u64(b, 1152, 1) in b) :
    (let _v = buf_set_u64(b, 1144, buf_u64(b, 1144) * 10 + (ch - 48)) in b);

/// Parse unsigned decimal integer at [off, off+slen); stores result in slot 1144, returns 0 on ok.
effect(mmap) fn gc_parse_uint(b: int, off: int, slen: int) -> int =
  slen <= 0 ? 1 :
  slen > 12 ? 1 :
  (let _p = buf_set_u64(b, 1136, off) in
   let _v = buf_set_u64(b, 1144, 0) in
   let _e = buf_set_u64(b, 1152, 0) in
   let b1 = iterate(gc_dec_parse_step, slen, b) in
   buf_u64(b1, 1152));

/// Match "/var/lib/gsd" or "/opt/gs-code" (12 B) at arena[p].
effect(mmap) fn gc_is_host_path_at(b: int, p: int) -> int =
  gc_rd_u8(b, p) != 47 ? 0 :
  ((gc_rd_u8(b, p + 1) == 118 ?
      (gc_rd_u8(b, p + 2) == 97 ?
        (gc_rd_u8(b, p + 3) == 114 ?
          (gc_rd_u8(b, p + 4) == 47 ?
            (gc_rd_u8(b, p + 5) == 108 ?
              (gc_rd_u8(b, p + 6) == 105 ?
                (gc_rd_u8(b, p + 7) == 98 ?
                  (gc_rd_u8(b, p + 8) == 47 ?
                    (gc_rd_u8(b, p + 9) == 103 ?
                      (gc_rd_u8(b, p + 10) == 115 ?
                        (gc_rd_u8(b, p + 11) == 100 ? 1 : 0) : 0) : 0) : 0) : 0) : 0) : 0) : 0) : 0) : 0) : 0) == 1 ? 1 :
   (gc_rd_u8(b, p + 1) == 111 ?
      (gc_rd_u8(b, p + 2) == 112 ?
        (gc_rd_u8(b, p + 3) == 116 ?
          (gc_rd_u8(b, p + 4) == 47 ?
            (gc_rd_u8(b, p + 5) == 103 ?
              (gc_rd_u8(b, p + 6) == 115 ?
                (gc_rd_u8(b, p + 7) == 45 ?
                  (gc_rd_u8(b, p + 8) == 99 ?
                    (gc_rd_u8(b, p + 9) == 111 ?
                      (gc_rd_u8(b, p + 10) == 100 ?
                        (gc_rd_u8(b, p + 11) == 101 ? 1 : 0) : 0) : 0) : 0) : 0) : 0) : 0) : 0) : 0) : 0) : 0));

/// Match "de3-netcup" or "de2-netcup" (10 B) at arena[p].
effect(mmap) fn gc_is_host_name_at(b: int, p: int) -> int =
  gc_rd_u8(b, p) != 100 ? 0 :
  gc_rd_u8(b, p + 1) != 101 ? 0 :
  ((gc_rd_u8(b, p + 2) == 51 ? 1 : (gc_rd_u8(b, p + 2) == 50 ? 1 : 0)) == 0 ? 0 :
   (gc_rd_u8(b, p + 3) == 45 ?
     (gc_rd_u8(b, p + 4) == 110 ?
       (gc_rd_u8(b, p + 5) == 101 ?
         (gc_rd_u8(b, p + 6) == 116 ?
           (gc_rd_u8(b, p + 7) == 99 ?
             (gc_rd_u8(b, p + 8) == 117 ?
               (gc_rd_u8(b, p + 9) == 112 ? 1 : 0) : 0) : 0) : 0) : 0) : 0) : 0));

/// Scan manifest byte i for internal host/fleet leaks, setting slot 1368 on hit.
effect(mmap) fn gc_scan_leak_step(b: int, i: int) -> int =
  let total = buf_u64(b, 1360) in
  let p = 4096 + i in
  let h1 = (total - i) >= 12 ? gc_is_host_path_at(b, p) : 0 in
  let h2 = (total - i) >= 10 ? gc_is_host_name_at(b, p) : 0 in
  (h1 | h2) != 0 ? (let _c = buf_set_u64(b, 1368, buf_u64(b, 1368) + 1) in b) : b;

/// Match key hash against 7 required manifest keys and validate value.
/// FNV-1a-64 hashes populated by caller in slots 1504..1552.
/// Flags bitmask in slot 1240 (must equal 127 = 0b1111111).
effect(mmap) fn gc_handle_kv(b: int, kh: int, voff: int, vlen: int) -> int =
  kh == buf_u64(b, 1504) ?
    (vlen <= 0 ? 1 :
     (buf_u64(b, 1240) & 1) != 0 ? 1 :
     (let _f = buf_set_u64(b, 1240, buf_u64(b, 1240) | 1) in 0)) :
  kh == buf_u64(b, 1512) ?
    (gc_parse_uint(b, voff, vlen) != 0 ? 1 :
     buf_u64(b, 1144) < 1 ? 1 :
     (buf_u64(b, 1240) & 2) != 0 ? 1 :
     (let _n = buf_set_u64(b, 1248, buf_u64(b, 1144)) in
      let _f = buf_set_u64(b, 1240, buf_u64(b, 1240) | 2) in 0)) :
  kh == buf_u64(b, 1520) ?
    ((vlen != 1 ? 1 : (gc_rd_u8(b, voff) != 49 ? 1 : 0)) != 0 ? 1 :
     (buf_u64(b, 1240) & 4) != 0 ? 1 :
     (let _f = buf_set_u64(b, 1240, buf_u64(b, 1240) | 4) in 0)) :
  kh == buf_u64(b, 1528) ?
    ((vlen != 1 ? 1 : (gc_rd_u8(b, voff) != 48 ? 1 : 0)) != 0 ? 1 :
     (buf_u64(b, 1240) & 8) != 0 ? 1 :
     (let _f = buf_set_u64(b, 1240, buf_u64(b, 1240) | 8) in 0)) :
  kh == buf_u64(b, 1536) ?
    ((vlen != 1 ? 1 : (gc_rd_u8(b, voff) != 48 ? 1 : 0)) != 0 ? 1 :
     (buf_u64(b, 1240) & 16) != 0 ? 1 :
     (let _f = buf_set_u64(b, 1240, buf_u64(b, 1240) | 16) in 0)) :
  kh == buf_u64(b, 1544) ?
    ((vlen != 1 ? 1 : (gc_rd_u8(b, voff) != 48 ? 1 : 0)) != 0 ? 1 :
     (buf_u64(b, 1240) & 32) != 0 ? 1 :
     (let _f = buf_set_u64(b, 1240, buf_u64(b, 1240) | 32) in 0)) :
  kh == buf_u64(b, 1552) ?
    (gc_is_sha256_hex(b, voff, vlen) != 1 ? 1 :
     (buf_u64(b, 1240) & 64) != 0 ? 1 :
     (let _sv = buf_set_u64(b, 1408, voff) in
      let _f = buf_set_u64(b, 1240, buf_u64(b, 1240) | 64) in 0)) :
  0;

/// Parse one manifest KEY=VALUE line starting at slot 1200 up to slot 1208.
effect(mmap) fn gc_parse_line_step(b: int, i: int) -> int =
  buf_u64(b, 1216) != 0 ? b :
  (let pos = buf_u64(b, 1200) in
   let end = buf_u64(b, 1208) in
   pos >= end ? (let _d = buf_set_u64(b, 1216, 1) in b) :
   (let raw_len = gc_span_until_nl(b, pos, end - pos) in
    let llen = (raw_len > 0 ? (gc_rd_u8(b, pos + raw_len - 1) == 13 ? raw_len - 1 : raw_len) : 0) in
    let _np = buf_set_u64(b, 1200, pos + raw_len + 1) in
    llen == 0 ? b :
    (gc_rd_u8(b, pos) == 35 ? b :
     (let eq = gc_span_until_eq(b, pos, llen) in
      (eq <= 0 ? 1 : (eq >= llen ? 1 : 0)) != 0 ?
        (let _e = buf_set_u64(b, 1224, 1) in let _d = buf_set_u64(b, 1216, 1) in b) :
      (let kh = gc_fnv1a_slice(b, pos, eq) in
       gc_handle_kv(b, kh, pos + eq + 1, llen - eq - 1) != 0 ?
         (let _e = buf_set_u64(b, 1224, 1) in let _d = buf_set_u64(b, 1216, 1) in b) : b)))));

/// Append one byte to stdout buffer (arena[69632]) using cursor at arena[1400].
effect(mmap) fn gc_out_ch(b: int, ch: int) -> int =
  let pos = buf_u64(b, 1400) in
  let _w = gc_wr_u8(b, 69632 + pos, ch) in
  let _p = buf_set_u64(b, 1400, pos + 1) in
  b;

/// Extract decimal digits of arena[1416] in reverse into arena[1432+i], count in arena[1424].
effect(mmap) fn gc_dec_div_step(b: int, i: int) -> int =
  let v = buf_u64(b, 1416) in
  (v == 0 ? (i == 0 ? 1 : 0) : 1) == 0 ? b :
  (let cnt = buf_u64(b, 1424) in
   let _d = gc_wr_u8(b, 1432 + cnt, 48 + (v % 10)) in
   let _v = buf_set_u64(b, 1416, v / 10) in
   let _c = buf_set_u64(b, 1424, cnt + 1) in b);

/// Emit extracted decimal digits in forward order into stdout buffer.
effect(mmap) fn gc_dec_emit_step(b: int, i: int) -> int =
  gc_out_ch(b, gc_rd_u8(b, 1432 + (buf_u64(b, 1424) - 1 - i)));

/// Append decimal representation of non-negative integer val to stdout buffer.
effect(mmap) fn gc_out_dec(b: int, val: int) -> int =
  let _v = buf_set_u64(b, 1416, val) in
  let _c = buf_set_u64(b, 1424, 0) in
  let b1 = iterate(gc_dec_div_step, 16, b) in
  iterate(gc_dec_emit_step, buf_u64(b1, 1424), b1);

/// Store precomputed FNV-1a-64 hashes of the 7 required manifest keys at slots 1504..1552.
effect(mmap) fn gc_init_key_hashes(b: int) -> int =
  let _0 = buf_set_u64(b, 1504, 13502572527641750071) in
  let _1 = buf_set_u64(b, 1512, 14978123053603966314) in
  let _2 = buf_set_u64(b, 1520, 17840579937192560694) in
  let _3 = buf_set_u64(b, 1528, 4135007024467531089) in
  let _4 = buf_set_u64(b, 1536, 15594818104536701695) in
  let _5 = buf_set_u64(b, 1544, 17149530956472443062) in
  let _6 = buf_set_u64(b, 1552, 3586541440702749786) in
  b;

/// Emit "release_verify=pass elf_count=<N> tar_det=1 python_calls=0 internal_leaks=0 post_uninstall_files=0\n".
effect(mmap, write) fn gc_emit_pass(b: int) -> int =
  let _p = buf_set_u64(b, 1400, 0) in
  let b1 = gc_out_ch(gc_out_ch(gc_out_ch(gc_out_ch(gc_out_ch(gc_out_ch(gc_out_ch(gc_out_ch(b, 114), 101), 108), 101), 97), 115), 101), 95) in
  let b2 = gc_out_ch(gc_out_ch(gc_out_ch(gc_out_ch(gc_out_ch(gc_out_ch(gc_out_ch(gc_out_ch(b1, 118), 101), 114), 105), 102), 121), 61), 112) in
  let b3 = gc_out_ch(gc_out_ch(gc_out_ch(gc_out_ch(b2, 97), 115), 115), 32) in
  let b4 = gc_out_ch(gc_out_ch(gc_out_ch(gc_out_ch(gc_out_ch(gc_out_ch(gc_out_ch(gc_out_ch(b3, 101), 108), 102), 95), 99), 111), 117), 110) in
  let b5 = gc_out_ch(gc_out_ch(gc_out_ch(b4, 116), 61), 0) in
  let _u = buf_set_u64(b5, 1400, buf_u64(b5, 1400) - 1) in
  let b6 = gc_out_ch(gc_out_dec(b5, buf_u64(b5, 1248)), 32) in
  let b7 = gc_out_ch(gc_out_ch(gc_out_ch(gc_out_ch(gc_out_ch(gc_out_ch(gc_out_ch(gc_out_ch(b6, 116), 97), 114), 95), 100), 101), 116), 61) in
  let b8 = gc_out_ch(gc_out_ch(b7, 49), 32) in
  let b9 = gc_out_ch(gc_out_ch(gc_out_ch(gc_out_ch(gc_out_ch(gc_out_ch(gc_out_ch(gc_out_ch(b8, 112), 121), 116), 104), 111), 110), 95), 99) in
  let ba = gc_out_ch(gc_out_ch(gc_out_ch(gc_out_ch(gc_out_ch(gc_out_ch(gc_out_ch(gc_out_ch(b9, 97), 108), 108), 115), 61), 48), 32), 105) in
  let bb = gc_out_ch(gc_out_ch(gc_out_ch(gc_out_ch(gc_out_ch(gc_out_ch(gc_out_ch(gc_out_ch(ba, 110), 116), 101), 114), 110), 97), 108), 95) in
  let bc = gc_out_ch(gc_out_ch(gc_out_ch(gc_out_ch(gc_out_ch(gc_out_ch(gc_out_ch(gc_out_ch(bb, 108), 101), 97), 107), 115), 61), 48), 32) in
  let bd = gc_out_ch(gc_out_ch(gc_out_ch(gc_out_ch(gc_out_ch(gc_out_ch(gc_out_ch(gc_out_ch(bc, 112), 111), 115), 116), 95), 117), 110), 105) in
  let be = gc_out_ch(gc_out_ch(gc_out_ch(gc_out_ch(gc_out_ch(gc_out_ch(gc_out_ch(gc_out_ch(bd, 110), 115), 116), 97), 108), 108), 95), 102) in
  let bf = gc_out_ch(gc_out_ch(gc_out_ch(gc_out_ch(gc_out_ch(gc_out_ch(gc_out_ch(be, 105), 108), 101), 115), 61), 48), 10) in
  let _wr = sys_write(1, bf + 69632, buf_u64(bf, 1400)) in
  0;


// ---- Real tarball SHA-256 verification (reusing pure-GS SHA-256, zero libc, zero .rodata) ----

/// Writes a 32-bit little-endian integer v into buffer b at offset off.
effect(mmap) fn gc_wr_u32(b:int, off:int, v:int) -> int =
  let w0 = buf_set_byte(b, off, v & 255) in
  let w1 = buf_set_byte(b, off + 1, (v >> 8) & 255) in
  let w2 = buf_set_byte(b, off + 2, (v >> 16) & 255) in
  let w3 = buf_set_byte(b, off + 3, (v >> 24) & 255) in
  b + ((w0 + w1 + w2 + w3) & 0);

/// Writes a 64-bit little-endian integer v into buffer b at offset off.
effect(mmap) fn gc_wr_u64(b:int, off:int, v:int) -> int =
  let w0 = gc_wr_u32(b, off, v & 4294967295) in
  gc_wr_u32(w0, off + 4, (v >> 32) & 4294967295);

/// Reads an unsigned 32-bit little-endian integer from buffer b at offset off.
effect(mmap) fn gc_rd_u32(b:int, off:int) -> int =
  buf_byte(b, off) + buf_byte(b, off + 1) * 256 + buf_byte(b, off + 2) * 65536 + buf_byte(b, off + 3) * 16777216;

/// Reads an unsigned 32-bit big-endian integer from buffer b at offset off.
effect(mmap) fn gc_rd_be32(b:int, off:int) -> int =
  buf_byte(b, off) * 16777216 + buf_byte(b, off + 1) * 65536 + buf_byte(b, off + 2) * 256 + buf_byte(b, off + 3);

/// Writes an unsigned 32-bit big-endian integer v into buffer b at offset off.
effect(mmap) fn gc_wr_be32(b:int, off:int, v:int) -> int =
  let w0 = buf_set_byte(b, off, (v >> 24) & 255) in
  let w1 = buf_set_byte(b, off + 1, (v >> 16) & 255) in
  let w2 = buf_set_byte(b, off + 2, (v >> 8) & 255) in
  let w3 = buf_set_byte(b, off + 3, v & 255) in
  b + ((w0 + w1 + w2 + w3) & 0);

/// Returns 32-bit unsigned right rotation of x by n bits.
fn gc_rotr32(x:int, n:int) -> int =
  let u = x & 4294967295 in
  ((u >> n) | ((u << (32 - n)) & 4294967295)) & 4294967295;

/// Initializes FIPS 180-4 SHA-256 K[0..63] constants in buffer b at offset 0.
effect(mmap) fn gc_sha_init_k(b:int) -> int =
  let _k0 = gc_wr_u64(b, 0, 8158064640682241944) in
  let _k2 = gc_wr_u64(b, 8, (0 - 1606136187322303537)) in
  let _k4 = gc_wr_u64(b, 16, 6480981066509632091) in
  let _k6 = gc_wr_u64(b, 24, (0 - 6116909922501295452)) in
  let _k8 = gc_wr_u64(b, 32, 1334009978109274776) in
  let _k10 = gc_wr_u64(b, 40, 6128411470023722430) in
  let _k12 = gc_wr_u64(b, 48, (0 - 9160688885620122252)) in
  let _k14 = gc_wr_u64(b, 56, (0 - 4495734319865919833)) in
  let _k16 = gc_wr_u64(b, 64, (0 - 1171420208383170111)) in
  let _k18 = gc_wr_u64(b, 72, 2597628982895680966) in
  let _k20 = gc_wr_u64(b, 80, 5365058922554666095) in
  let _k22 = gc_wr_u64(b, 88, 8573033837115779548) in
  let _k24 = gc_wr_u64(b, 96, (0 - 6327057827470880430)) in
  let _k26 = gc_wr_u64(b, 104, (0 - 4658551843909851192)) in
  let _k28 = gc_wr_u64(b, 112, (0 - 3051310485054944269)) in
  let _k30 = gc_wr_u64(b, 120, 1452737877275992913) in
  let _k32 = gc_wr_u64(b, 128, 3322285675184065157) in
  let _k34 = gc_wr_u64(b, 136, 5996557280394112508) in
  let _k36 = gc_wr_u64(b, 144, 8532644243977171796) in
  let _k38 = gc_wr_u64(b, 152, (0 - 7894198244907759314)) in
  let _k40 = gc_wr_u64(b, 160, (0 - 6333637450904115039)) in
  let _k42 = gc_wr_u64(b, 168, (0 - 4076793798895891600)) in
  let _k44 = gc_wr_u64(b, 176, (0 - 2983346522951587815)) in
  let _k46 = gc_wr_u64(b, 184, 1182934259129529733) in
  let _k48 = gc_wr_u64(b, 192, 2177327726902690070) in
  let _k50 = gc_wr_u64(b, 200, 3796741972107491148) in
  let _k52 = gc_wr_u64(b, 208, 5681478165690322099) in
  let _k54 = gc_wr_u64(b, 216, 7507060719877933647) in
  let _k56 = gc_wr_u64(b, 224, 8693463986056692462) in
  let _k58 = gc_wr_u64(b, 232, (0 - 8302665152423495660)) in
  let _k60 = gc_wr_u64(b, 240, (0 - 6606660894350966790)) in
  let _k62 = gc_wr_u64(b, 248, (0 - 4147400797850065929)) in
  _k62;

/// Initializes FIPS 180-4 SHA-256 H[0..7] chaining values in buffer b at offset 256.
effect(mmap) fn gc_sha_init_h(b:int) -> int =
  let h0 = gc_wr_u64(b, 256, (0 - 4942790177982912921)) in
  let h1 = gc_wr_u64(h0, 264, (0 - 6534734903820487822)) in
  let h2 = gc_wr_u64(h1, 272, (0 - 7276294671082564993)) in
  gc_wr_u64(h2, 280, 6620516960021240235);

/// Single step loading message schedule W[i] from padded block offset stored at slot 1024.
effect(mmap) fn gc_sha_load_w_step(b:int, i:int, _buf:int) -> int =
  let moff = gc_rd_u32(b, 1024) in
  gc_wr_u32(b, 320 + i * 4, gc_rd_be32(b, moff + i * 4));

/// Single step expanding message schedule W[16+i].
effect(mmap) fn gc_sha_exp_w_step(b:int, idx:int, _buf:int) -> int =
  let i = idx + 16 in
  let w15 = gc_rd_u32(b, 320 + (i - 15) * 4) in
  let w2 = gc_rd_u32(b, 320 + (i - 2) * 4) in
  let s0 = gc_rotr32(w15, 7) ^ gc_rotr32(w15, 18) ^ ((w15 & 4294967295) >> 3) in
  let s1 = gc_rotr32(w2, 17) ^ gc_rotr32(w2, 19) ^ ((w2 & 4294967295) >> 10) in
  let nv = (gc_rd_u32(b, 320 + (i - 16) * 4) + s0 + gc_rd_u32(b, 320 + (i - 7) * 4) + s1) & 4294967295 in
  gc_wr_u32(b, 320 + i * 4, nv);

/// Executes one SHA-256 compression round i on working state at offset 288.
effect(mmap) fn gc_sha_round_step(b:int, i:int, _buf:int) -> int =
  let a = gc_rd_u32(b, 288) in
  let b0 = gc_rd_u32(b, 292) in
  let c = gc_rd_u32(b, 296) in
  let d = gc_rd_u32(b, 300) in
  let e = gc_rd_u32(b, 304) in
  let f = gc_rd_u32(b, 308) in
  let g = gc_rd_u32(b, 312) in
  let h = gc_rd_u32(b, 316) in
  let s1 = gc_rotr32(e, 6) ^ gc_rotr32(e, 11) ^ gc_rotr32(e, 25) in
  let ch = (e & f) ^ ((e ^ 4294967295) & g) in
  let t1 = (h + s1 + ch + gc_rd_u32(b, i * 4) + gc_rd_u32(b, 320 + i * 4)) & 4294967295 in
  let s0 = gc_rotr32(a, 2) ^ gc_rotr32(a, 13) ^ gc_rotr32(a, 22) in
  let maj = (a & b0) ^ (a & c) ^ (b0 & c) in
  let t2 = (s0 + maj) & 4294967295 in
  let _0 = gc_wr_u32(b, 316, g) in
  let _1 = gc_wr_u32(_0, 312, f) in
  let _2 = gc_wr_u32(_1, 308, e) in
  let _3 = gc_wr_u32(_2, 304, (d + t1) & 4294967295) in
  let _4 = gc_wr_u32(_3, 300, c) in
  let _5 = gc_wr_u32(_4, 296, b0) in
  let _6 = gc_wr_u32(_5, 292, a) in
  gc_wr_u32(_6, 288, (t1 + t2) & 4294967295);

/// Single step copying H[i] into working state a..h.
effect(mmap) fn gc_sha_copy_h_step(b:int, i:int, _buf:int) -> int =
  gc_wr_u32(b, 288 + i * 4, gc_rd_u32(b, 256 + i * 4));

/// Single step adding working state into H[i].
effect(mmap) fn gc_sha_add_h_step(b:int, i:int, _buf:int) -> int =
  gc_wr_u32(b, 256 + i * 4, (gc_rd_u32(b, 256 + i * 4) + gc_rd_u32(b, 288 + i * 4)) & 4294967295);

/// Compresses one 64-byte block at moff = base_off + blk * 64.
effect(mmap) fn gc_sha_block_step(b:int, blk:int, _buf:int) -> int =
  let base_off = gc_rd_u32(b, 1028) in
  let _m = gc_wr_u32(b, 1024, base_off + blk * 64) in
  let _l = iterate(gc_sha_load_w_step, 16, _m, _m) in
  let _e = iterate(gc_sha_exp_w_step, 48, _l, _l) in
  let _c = iterate(gc_sha_copy_h_step, 8, _e, _e) in
  let _r = iterate(gc_sha_round_step, 64, _c, _c) in
  iterate(gc_sha_add_h_step, 8, _r, _r);

/// Single step zeroing byte at base + i (base stored at slot 1032).
effect(mmap) fn gc_zero_step(b:int, i:int, _buf:int) -> int =
  let off = gc_rd_u32(b, 1032) in
  let _w = buf_set_byte(b, off + i, 0) in
  b + (_w & 0);

/// Single step copying byte from b[src_off+i] to b[dst_off+i] (slots 1036, 1040).
effect(mmap) fn gc_copy_in_step(b:int, i:int, _buf:int) -> int =
  let src_off = gc_rd_u32(b, 1036) in
  let dst_off = gc_rd_u32(b, 1040) in
  let _w = buf_set_byte(b, dst_off + i, buf_byte(b, src_off + i)) in
  b + (_w & 0);

/// Copies len bytes within buffer b from src_off to dst_off.
effect(mmap) fn gc_copy_within(b:int, src_off:int, dst_off:int, len:int) -> int =
  let _s = gc_wr_u32(b, 1036, src_off) in
  let _d = gc_wr_u32(_s, 1040, dst_off) in
  iterate(gc_copy_in_step, len, _d, _d);

/// Single step copying byte i from C pointer at slot 1076 to b[dst_off+i] (slot 1040).
effect(mmap) fn gc_copy_cstr_step(b:int, i:int, _buf:int) -> int =
  let done = gc_rd_u32(b, 1068) in
  done > 0 ? b :
  let dst_off = gc_rd_u32(b, 1040) in
  let ptr = gc_rd_u32(b, 1072) + gc_rd_u32(b, 1076) * 4294967296 in
  let ch = buf_byte(ptr, i) in
  ch == 0 ? gc_wr_u32(b, 1068, i + 1) :
  let _w = buf_set_byte(b, dst_off + i, ch) in b + (_w & 0);

/// Single step storing big-endian digest word H[i] to out_off (slot 1044).
effect(mmap) fn gc_sha_store_step(b:int, i:int, _buf:int) -> int =
  let out_off = gc_rd_u32(b, 1044) in
  gc_wr_be32(b, out_off + i * 4, gc_rd_u32(b, 256 + i * 4));

/// Computes FIPS 180-4 SHA-256 of b[msg_off..msg_off+msg_len) into b[out_off..out_off+32).
effect(mmap) fn gc_sha256_buf(b:int, msg_off:int, msg_len:int, out_off:int) -> int =
  let pad_len = (((msg_len + 9) + 63) / 64) * 64 in
  let _z0 = gc_wr_u32(b, 1032, 1048576) in
  let _z = iterate(gc_zero_step, pad_len, _z0, _z0) in
  let _cp = gc_copy_within(_z, msg_off, 1048576, msg_len) in
  let _pw = buf_set_byte(_cp, 1048576 + msg_len, 128) in
  let _p1 = _cp + (_pw & 0) in
  let bits = msg_len * 8 in
  let _l0 = gc_wr_be32(_p1, 1048576 + pad_len - 8, (bits >> 32) & 4294967295) in
  let _l1 = gc_wr_be32(_l0, 1048576 + pad_len - 4, bits & 4294967295) in
  let _bo = gc_wr_u32(_l1, 1028, 1048576) in
  let _ih = gc_sha_init_h(_bo) in
  let nblk = pad_len / 64 in
  let _bl = iterate(gc_sha_block_step, nblk, _ih, _ih) in
  let _oo = gc_wr_u32(_bl, 1044, out_off) in
  iterate(gc_sha_store_step, 8, _oo, _oo);

/// Returns ASCII lowercase hex char for nibble 0..15.
fn gc_hex_char(nib:int) -> int =
  nib < 10 ? 48 + nib : 87 + nib;

/// Single step encoding raw byte i from src_off (slot 1048) to hex at dst_off (slot 1052).
effect(mmap) fn gc_hex_enc_step(b:int, i:int, _buf:int) -> int =
  let src_off = gc_rd_u32(b, 1048) in
  let dst_off = gc_rd_u32(b, 1052) in
  let by = buf_byte(b, src_off + i) in
  let _0 = buf_set_byte(b, dst_off + i * 2, gc_hex_char((by >> 4) & 15)) in
  let _1 = buf_set_byte(b, dst_off + i * 2 + 1, gc_hex_char(by & 15)) in
  b + ((_0 + _1) & 0);

/// Encodes 32 raw bytes at src_off into 64 lowercase hex ASCII bytes at dst_off.
effect(mmap) fn gc_hex_encode_32(b:int, src_off:int, dst_off:int) -> int =
  let _s = gc_wr_u32(b, 1048, src_off) in
  let _d = gc_wr_u32(_s, 1052, dst_off) in
  iterate(gc_hex_enc_step, 32, _d, _d);

/// Single step building HMAC ipad (832) and opad (896) from key block (768).

/// Read up to 64 KiB chunk i of fd (slot 1032) into b[1048576 + total].
effect(read, mmap) fn gc_rv_read_chunk_step(b:int, i:int, _u:int) -> int =
  buf_u64(b, 1048) != 0 ? b :
  (let fd = buf_u64(b, 1032) in
   let tot = buf_u64(b, 1040) in
   let rem = 4194304 - tot in
   rem <= 0 ? (let _e = buf_set_u64(b, 1048, 1) in b) :
   (let want = rem > 65536 ? 65536 : rem in
    let n = sys_read(fd, b + 6291456 + tot, want) in
    n <= 0 ? (let _e = buf_set_u64(b, 1048, n < 0 ? 2 : 1) in b) :
    (let _t = buf_set_u64(b, 1040, tot + n) in b)));

/// Compare one hex byte i of computed digest (sb[608+i]) against manifest sha256 (b[voff+i]).
effect(mmap) fn gc_rv_cmp_hex_step(b:int, i:int) -> int =
  let sb = buf_u64(b, 1456) in
  let voff = buf_u64(b, 1408) in
  let c1 = buf_byte(sb, 608 + i) in
  let c2 = gc_rd_u8(b, voff + i) in
  c1 != c2 ? (let _m = buf_set_u64(b, 1464, 1) in b) : b;

/// Write ASCII literal "GS_GATE_CACHE_OK=1\n" (19 bytes) to stdout and return 0.
effect(mmap, write) fn gc_emit_ok(b: int) -> int =
  let o = 4096 in
  let _0 = buf_set_byte(b, o + 0, 71) in
  let _1 = buf_set_byte(b, o + 1, 83) in
  let _2 = buf_set_byte(b, o + 2, 95) in
  let _3 = buf_set_byte(b, o + 3, 71) in
  let _4 = buf_set_byte(b, o + 4, 65) in
  let _5 = buf_set_byte(b, o + 5, 84) in
  let _6 = buf_set_byte(b, o + 6, 69) in
  let _7 = buf_set_byte(b, o + 7, 95) in
  let _8 = buf_set_byte(b, o + 8, 67) in
  let _9 = buf_set_byte(b, o + 9, 65) in
  let _10 = buf_set_byte(b, o + 10, 67) in
  let _11 = buf_set_byte(b, o + 11, 72) in
  let _12 = buf_set_byte(b, o + 12, 69) in
  let _13 = buf_set_byte(b, o + 13, 95) in
  let _14 = buf_set_byte(b, o + 14, 79) in
  let _15 = buf_set_byte(b, o + 15, 75) in
  let _16 = buf_set_byte(b, o + 16, 61) in
  let _17 = buf_set_byte(b, o + 17, 49) in
  let _18 = buf_set_byte(b, o + 18, 10) in
  let _w = sys_write(1, b + o, 19) in
  0;

/// Check whether NUL-terminated argv[1] at b+0 matches "--store".
effect(mmap) fn gc_is_store(b: int) -> int =
  buf_byte(b, 0) != 45 ? 0 :
  (buf_byte(b, 1) != 45 ? 0 :
   (buf_byte(b, 2) != 115 ? 0 :
    (buf_byte(b, 3) != 116 ? 0 :
     (buf_byte(b, 4) != 111 ? 0 :
      (buf_byte(b, 5) != 114 ? 0 :
       (buf_byte(b, 6) != 101 ? 0 :
        (buf_byte(b, 7) != 0 ? 0 : 1)))))));

/// Check whether NUL-terminated argv[1] at b+0 matches "--check".
effect(mmap) fn gc_is_check(b: int) -> int =
  buf_byte(b, 0) != 45 ? 0 :
  (buf_byte(b, 1) != 45 ? 0 :
   (buf_byte(b, 2) != 99 ? 0 :
    (buf_byte(b, 3) != 104 ? 0 :
     (buf_byte(b, 4) != 101 ? 0 :
      (buf_byte(b, 5) != 99 ? 0 :
       (buf_byte(b, 6) != 107 ? 0 :
        (buf_byte(b, 7) != 0 ? 0 : 1)))))));

/// Check whether NUL-terminated argv[1] at b+0 matches "--verify".
effect(mmap) fn gc_is_verify(b: int) -> int =
  buf_byte(b, 0) != 45 ? 0 :
  (buf_byte(b, 1) != 45 ? 0 :
   (buf_byte(b, 2) != 118 ? 0 :
    (buf_byte(b, 3) != 101 ? 0 :
     (buf_byte(b, 4) != 114 ? 0 :
      (buf_byte(b, 5) != 105 ? 0 :
       (buf_byte(b, 6) != 102 ? 0 :
        (buf_byte(b, 7) != 121 ? 0 :
         (buf_byte(b, 8) != 0 ? 0 : 1))))))));

/// Copy one byte of NUL-terminated cstr at slot 2048 into dst slot 2056.
effect(mmap) fn gc_cstr_step(b: int, i: int) -> int =
  buf_u64(b, 2064) != 0 ? b :
  (let c = buf_byte(b, buf_u64(b, 2048) + i) in
   c == 0 ? (let _d = buf_set_u64(b, 2064, 1) in b) :
   (let pos = buf_u64(b, 2056) in
    let _w = buf_set_byte(b, pos, c) in
    let _p = buf_set_u64(b, 2056, pos + 1) in b));

/// Append NUL-terminated cstr at b+src onto cursor slot 2056.
effect(mmap) fn gc_append_cstr(b: int, src: int, maxn: int) -> int =
  let _s = buf_set_u64(b, 2048, src) in
  let _d = buf_set_u64(b, 2064, 0) in
  iterate(gc_cstr_step, maxn, b);

/// Build "<cache_dir>/<sha256>.ok\0" at b+8192 using hex at b+4160.
effect(mmap) fn gc_build_receipt_path(b: int) -> int =
  let _p = buf_set_u64(b, 2056, 8192) in
  let b1 = gc_append_cstr(b, 512, 511) in
  let p1 = buf_u64(b1, 2056) in
  let _sl = buf_set_byte(b1, p1, 47) in
  let _p2 = buf_set_u64(b1, 2056, p1 + 1) in
  let _z0 = buf_set_byte(b1, 4224, 0) in
  let b2 = gc_append_cstr(b1, 4160, 64) in
  let p2 = buf_u64(b2, 2056) in
  let _d = buf_set_byte(b2, p2 + 0, 46) in
  let _o = buf_set_byte(b2, p2 + 1, 111) in
  let _k = buf_set_byte(b2, p2 + 2, 107) in
  let _z = buf_set_byte(b2, p2 + 3, 0) in
  b2;

/// Copy one byte of hex digest from sb[608+i] into b[4160+i].
effect(mmap) fn gc_cp_hex_step(b: int, i: int) -> int =
  let sb = buf_u64(b, 2080) in
  let _w = buf_set_byte(b, 4160 + i, buf_byte(sb, 608 + i)) in
  b;

/// Compare one byte of receipt buffer (b+9216) against expected hex (b+4160).
effect(mmap) fn gc_cmp_step(b: int, i: int) -> int =
  buf_byte(b, 9216 + i) != buf_byte(b, 4160 + i) ?
    (let _e = buf_set_u64(b, 2072, 1) in b) : b;

/// Read argv[3] manifest into separate 12 MiB sb, compute FIPS 180-4 SHA-256 hex into b+4160, build receipt path.
effect(mmap, openat, read, close) fn gc_hash_manifest(b: int) -> int =
  let b0 = gc_copy_argv_z(b, 2, 512, 511) in
  let b1 = gc_copy_argv_z(b0, 3, 1536, 511) in
  let fd = sys_openat(0 - 100, b1 + 1536, 131072, 0) in
  fd < 0 ? 0 :
  (let sb0 = sys_mmap_rw(12582912) in
   let _f0 = buf_set_u64(sb0, 1032, fd) in
   let _f1 = buf_set_u64(sb0, 1040, 0) in
   let _f2 = buf_set_u64(sb0, 1048, 0) in
   let sb1 = iterate(gc_rv_read_chunk_step, 128, sb0, 0) in
   let _cl = sys_close(fd) in
   buf_u64(sb1, 1048) != 1 ? 0 :
   (let tot = buf_u64(sb1, 1040) in
    tot <= 0 ? 0 :
    (let _ik = gc_sha_init_k(sb1) in
     let sb2 = gc_sha256_buf(sb1, 6291456, tot, 576) in
     let sb3 = gc_hex_encode_32(sb2, 576, 608) in
     let _ps = buf_set_u64(b1, 2080, sb3) in
     let b2 = iterate(gc_cp_hex_step, 64, b1) in
     let _nl = buf_set_byte(b2, 4224, 10) in
     let _z = buf_set_byte(b2, 4225, 0) in
     let b3 = gc_build_receipt_path(b2) in
     let _nl2 = buf_set_byte(b3, 4224, 10) in
     1)));

/// Execute --store <cache_dir> <manifest_file>: write <sha256>\n receipt atomically.
effect(mmap, openat, read, write, close) fn gc_run_store(b: int) -> int =
  gc_hash_manifest(b) == 0 ? 1 :
  (let fd = sys_openat(0 - 100, b + 8192, 131649, 384) in
   fd < 0 ? 1 :
   (let _w = sys_write(fd, b + 4160, 65) in
    let _cl = sys_close(fd) in
    let _w2 = sys_write(1, b + 4160, 65) in
    0));

/// Execute --check / --verify <cache_dir> <manifest_file>: fail-closed RC=1 on miss or 1-byte tamper.
effect(mmap, openat, read, write, close) fn gc_run_check(b: int) -> int =
  gc_hash_manifest(b) == 0 ? 1 :
  (let fd = sys_openat(0 - 100, b + 8192, 131072, 0) in
   fd < 0 ? 1 :
   (let nr = sys_read(fd, b + 9216, 128) in
    let _cl = sys_close(fd) in
    nr != 65 ? 1 :
    (buf_byte(b, 9216 + 64) != 10 ? 1 :
     (let _e0 = buf_set_u64(b, 2072, 0) in
      let b2 = iterate(gc_cmp_step, 64, b) in
      buf_u64(b2, 2072) != 0 ? 1 :
      (let _w = sys_write(1, b2 + 4160, 65) in 0)))));

/// Entrypoint: dispatch --store, --check, --verify, or zero-probe --help/ok.
effect(mmap, openat, read, write, close) fn main() -> int =
  let argc = cli_argc() in
  let b = sys_mmap_rw(131072) in
  argc < 2 ? gc_emit_ok(b) :
  (let b0 = gc_copy_argv_z(b, 1, 0, 32) in
   gc_is_store(b0) != 0 ? (argc < 4 ? 1 : gc_run_store(b0)) :
   (gc_is_check(b0) != 0 ? (argc < 4 ? 1 : gc_run_check(b0)) :
    (gc_is_verify(b0) != 0 ? (argc < 4 ? 1 : gc_run_check(b0)) :
     gc_emit_ok(b0))));
