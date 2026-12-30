import "std/slice.gs"
import "std/arena.gs"
import "gs_symstore_cas_common.gs"
/// Add byte offset 8 to base pointer for slab slot access.
effect(mmap) fn w28_land_bsb_p8(p:int, o:int, v:int) -> int = buf_set_u64(p, o, v) & 0;

// Pure-GS zero-libc serialized landing gate
// Supports two txlog formats under exclusive lockfile (O_CREAT|O_EXCL|O_NOFOLLOW|O_CLOEXEC, 0600):
//   1. Hash-chained TSV: <seq>\t<prev_hex16>\t<hash_hex16>\t<target_path>\t<payload>\n
//      Atomic materialization: <target>.tmp -> fsync -> close -> rename.
//   2. Symbol-store JSONL (gs_symstore_occ.gs txlog.jsonl):
//      {"ok":true,"sym":"<sym>","base":"<base>","sha":"<sha64>"}\n
// Streaming chunked reader/writer (64 KiB buffers, up to 256 MiB per file) +
// 65,536-slot open-addressing dual-64-bit hash table for O(1) dedup.

/// Read unsigned byte from memory buffer at offset.
fn w23_gs_land_d99c9f_sget(st:int, idx:int) -> int = buf_u64(st, idx << 3);

/// Write unsigned byte to memory buffer at offset.
effect(mmap) fn w28_land_sset(st:int, idx:int, v:int) -> int = let z = buf_set_u64(st, idx << 3, v) in st;

// 64-bit little-endian read/write at arbitrary byte offset (for hash table)
/// Read little-endian 64-bit integer from buffer at offset.

/// Write little-endian 64-bit integer to buffer at offset.
effect(mmap) fn bset64(st:int, off:int, v:int) -> int =
  st + (buf_set_u64(st, off, v) & 0);

/// Return AT_FDCWD (-100) constant for openat syscalls.
fn at_fdcwd() -> int = 0 - 100;
/// Return read-only O_RDONLY|O_NOFOLLOW|O_CLOEXEC flags.
fn o_rd_flags() -> int = 655360;
/// Return lockfile creation flags (O_WRONLY|O_CREAT|O_EXCL|O_NOFOLLOW).
fn o_lock_flags() -> int = 655553;
/// Return atomic temp file flags (O_WRONLY|O_CREAT|O_TRUNC|O_NOFOLLOW).
fn o_tmp_flags() -> int = 655937;
/// Return owner-only octal file mode 0600.
fn mode_0600() -> int = 384;

/// Return 64-bit FNV-1a offset basis constant.
fn glnd_fnv_init() -> int = 1091234567890123;
/// Return 64-bit FNV-1a prime multiplier constant.
fn fnv_prime() -> int = 1099511628211;
/// Return 63-bit mask constant for hash table values.
fn fnv_mask() -> int = 1152921504606846975;

/// Return secondary hash seed constant.
fn h2_init() -> int = 587178100656400245;
/// Return secondary hash prime multiplier constant.
fn h2_prime() -> int = 2654435761;

/// Mix one byte into primary FNV-1a hash state.
fn glnd_fnv_byte(h:int, b:int) -> int =
  ((h ^ (b & 255)) * fnv_prime()) & fnv_mask();

/// Hash one trailing byte with primary FNV-1a.
fn fnv_buf_step(h:int, i:int, st:int, base:int, n:int) -> int =
  i >= n ? h : glnd_fnv_byte(h, buf_byte(st, base + i));

/// Hash one 4-byte stride with primary FNV-1a.
fn fnv_buf4_step(h:int, i:int, st:int, base:int) -> int =
  let o = base + (i << 2) in
  glnd_fnv_byte(glnd_fnv_byte(glnd_fnv_byte(glnd_fnv_byte(h, buf_byte(st, o)), buf_byte(st, o + 1)), buf_byte(st, o + 2)), buf_byte(st, o + 3));

/// Compute primary FNV-1a hash over buffer slice.
fn w23_gs_land_d99c9f_fnv_buf(h:int, st:int, base:int, n:int) -> int =
  let q = n >> 2 in
  let r = n & 3 in
  let h1 = q > 0 ? iterate(fnv_buf4_step, q, h, st, base) : h in
  r > 0 ? iterate(fnv_buf_step, r, h1, st, base + (q << 2), r) : h1;

/// Mix one byte into secondary hash state.
fn h2_byte(h:int, b:int) -> int =
  (((h ^ (b & 255)) + (h >> 7)) * h2_prime()) & fnv_mask();

/// Hash one trailing byte with secondary hash.
fn h2_buf_step(h:int, i:int, st:int, base:int, n:int) -> int =
  i >= n ? h : h2_byte(h, buf_byte(st, base + i));

/// Hash one 4-byte stride with secondary hash.
fn h2_buf4_step(h:int, i:int, st:int, base:int) -> int =
  let o = base + (i << 2) in
  h2_byte(h2_byte(h2_byte(h2_byte(h, buf_byte(st, o)), buf_byte(st, o + 1)), buf_byte(st, o + 2)), buf_byte(st, o + 3));

/// Compute secondary hash over buffer slice.
fn h2_buf(h:int, st:int, base:int, n:int) -> int =
  let q = n >> 2 in
  let r = n & 3 in
  let h1 = q > 0 ? iterate(h2_buf4_step, q, h, st, base) : h in
  r > 0 ? iterate(h2_buf_step, r, h1, st, base + (q << 2), r) : h1;

// Open-addressing hash table: 65,536 slots x 16 bytes = 1,048,576 bytes at offset 262144
/// Return arena base pointer for deduplication hash table.
fn ht_base() -> int = 262144;
/// Return slot index bitmask for open-addressing hash table.
fn ht_mask() -> int = 65535;
/// Return maximum occupancy threshold for hash table.
fn ht_max_load() -> int = 49152;

/// Compute primary non-zero fingerprint tag for hash entry.
fn ht_tag1(st:int, sym_off:int, sym_len:int, sha_off:int) -> int =
  let a = w23_gs_land_d99c9f_fnv_buf(glnd_fnv_init(), st, sym_off, sym_len) in
  let b = glnd_fnv_byte(a, 0) in
  let c = w23_gs_land_d99c9f_fnv_buf(b, st, sha_off, 64) in
  c == 0 ? 1 : c;

/// Compute secondary fingerprint tag for hash entry.
fn ht_tag2(st:int, sym_off:int, sym_len:int, sha_off:int) -> int =
  let a = h2_buf(h2_init(), st, sym_off, sym_len) in
  let b = h2_byte(a, 255) in
  let c = h2_buf(b, st, sha_off, 64) in
  c == 0 ? 1 : c;

/// Execute one linear-probe step searching for matching hash tags.
effect(mmap) fn ht_probe_find_step(st:int, i:int, h1:int, h2:int) -> int =
  w23_gs_land_d99c9f_sget(st, 0) != 0 ? st :
  (let idx = (h1 + i) & ht_mask() in
   let off = ht_base() + (idx << 4) in
   let t1 = buf_u64(st, off) in
   t1 == 0 ? w28_land_sset(st, 0, 2) :
   ((t1 == h1 && buf_u64(st, off + 8) == h2) ? w28_land_sset(st, 0, 1) : st));

/// Return 1 if dual-hash entry already exists in table.
effect(mmap) fn ht_contains(st:int, h1:int, h2:int) -> int =
  let st1 = w28_land_sset(st, 0, 0) in
  let st2 = iterate(ht_probe_find_step, 16, st1, h1, h2) in
  w23_gs_land_d99c9f_sget(st2, 0) == 1 ? 1 :
  (w23_gs_land_d99c9f_sget(st2, 0) == 2 ? 0 :
   (let st3 = iterate(ht_probe_find_step, 128, st1, h1, h2) in
    w23_gs_land_d99c9f_sget(st3, 0) == 1 ? 1 : 0));

/// Execute one linear-probe step finding free slot to insert.
effect(mmap) fn ht_probe_ins_step(st:int, i:int, h1:int, h2:int) -> int =
  w23_gs_land_d99c9f_sget(st, 0) != 0 ? st :
  (let idx = (h1 + i) & ht_mask() in
   let off = ht_base() + (idx << 4) in
   let t1 = buf_u64(st, off) in
   t1 == 0 ?
     (let s1 = bset64(st, off, h1) in
      let s2 = bset64(s1, off + 8, h2) in
      w28_land_sset(w28_land_sset(s2, 32, w23_gs_land_d99c9f_sget(s2, 32) + 1), 0, 1)) :
   ((t1 == h1 && buf_u64(st, off + 8) == h2) ? w28_land_sset(st, 0, 2) : st));

/// Insert dual-hash entry into deduplication table.
effect(mmap) fn ht_insert(st:int, h1:int, h2:int) -> int =
  w23_gs_land_d99c9f_sget(st, 32) >= ht_max_load() ? w28_land_sset(st, 33, 1) :
  (let st1 = w28_land_sset(st, 0, 0) in
   let st2 = iterate(ht_probe_ins_step, 16, st1, h1, h2) in
   w23_gs_land_d99c9f_sget(st2, 0) != 0 ? st2 :
   (let st3 = iterate(ht_probe_ins_step, 128, st1, h1, h2) in
    w23_gs_land_d99c9f_sget(st3, 0) == 0 ? w28_land_sset(st3, 33, 1) : st3));

/// Decode one ASCII hexadecimal digit to value 0..15 or -1.
fn w23_gs_land_d99c9f_hex_val(c:int) -> int =
  (c >= 48 && c <= 57) ? (c - 48) :
  ((c >= 97 && c <= 102) ? (c - 87) :
  ((c >= 65 && c <= 70) ? (c - 55) : (0 - 1)));

/// Return 1 if byte is a valid ASCII hex character.
fn is_hex_byte(c:int) -> int =
  w23_gs_land_d99c9f_hex_val(c) >= 0 ? 1 : 0;

/// Format one nibble of 64-bit integer as lowercase hex.
effect(mmap) fn w28_land_fmt_hex16_step(st:int, i:int, off:int, v:int) -> int =
  let sh = (15 - i) << 2 in
  let z = buf_set_byte(st, off + i, bslice_hex_dig_lc((v >> sh) & 15)) in
  st + (z & 0);

/// Format 64-bit integer as 16-character lowercase hex string.
effect(mmap) fn fmt_hex16(st:int, off:int, v:int) -> int =
  iterate(w28_land_fmt_hex16_step, 16, st, off, v);

/// Accumulate one nibble in 16-char hex integer parser.
fn parse_hex16_step(acc:int, i:int, st:int, off:int) -> int =
  acc < 0 ? acc :
  (let d = w23_gs_land_d99c9f_hex_val(buf_byte(st, off + i)) in
   d < 0 ? (0 - 1) : ((acc << 4) | d));

/// Parse 16-character hexadecimal string into u64 value.
fn parse_hex16(st:int, off:int) -> int =
  iterate(parse_hex16_step, 16, 0, st, off);

/// Validate 8 consecutive ASCII hexadecimal bytes.
fn check_hex8(st:int, o:int) -> int =
  (is_hex_byte(buf_byte(st, o)) &
   is_hex_byte(buf_byte(st, o + 1)) &
   is_hex_byte(buf_byte(st, o + 2)) &
   is_hex_byte(buf_byte(st, o + 3)) &
   is_hex_byte(buf_byte(st, o + 4)) &
   is_hex_byte(buf_byte(st, o + 5)) &
   is_hex_byte(buf_byte(st, o + 6)) &
   is_hex_byte(buf_byte(st, o + 7)));

/// Validate 64 consecutive ASCII hexadecimal digest bytes.
fn check_hex64(st:int, off:int) -> int =
  (check_hex8(st, off) &
   check_hex8(st, off + 8) &
   check_hex8(st, off + 16) &
   check_hex8(st, off + 24) &
   check_hex8(st, off + 32) &
   check_hex8(st, off + 40) &
   check_hex8(st, off + 48) &
   check_hex8(st, off + 56));

/// Strictly parses an unsigned decimal integer at st+off..off+len via std/arena.gs:k_parse_i64; returns -1 on empty/non-digit.
effect(mmap)
fn parse_dec(st:int, off:int, len:int) -> int =
  (len <= 0 || buf_byte(st, off) == 45) ? (0 - 1) : (
    let v = k_parse_i64(st, off, len, st + 4352) in
    (k_get_u32_le(st + 4352, 8) == 1 && k_get_u32_le(st + 4352, 12) == 0) ? v : (0 - 1)
  );

/// Copy one CLI argument byte into destination buffer.
effect(mmap) fn w28_land_copy_argv_step(st:int, j:int) -> int =
  w23_gs_land_d99c9f_sget(st, 0) != 0 ? st :
  (let c = cli_argv_byte(w23_gs_land_d99c9f_sget(st, 7), j) in
   let z = (c < 0 || c == 0) ? (w28_land_sset(st, 0, 1) + buf_set_byte(st, 3584 + j, 0)) :
                               buf_set_byte(st, 3584 + j, c) in
   st + (z & 0));

/// Copy CLI argument at index into buffer and return length.
effect(mmap) fn copy_argv_at(st:int, idx:int) -> int =
  let st1 = w28_land_sset(w28_land_sset(st, 0, 0), 7, idx) in
  let z = buf_set_byte(st1, 3584 + 511, 0) in
  iterate(w28_land_copy_argv_step, 510, st1) + (z & 0);

/// Return 1 if buffer matches 4-byte packed literal.
fn glnd_is_eq4(st:int, off:int, b0:int, b1:int, b2:int, b3:int) -> int =
  (buf_byte(st, off) == b0 && buf_byte(st, off + 1) == b1 &&
   buf_byte(st, off + 2) == b2 && buf_byte(st, off + 3) == b3) ? 1 : 0;

/// Return 1 if argument is -h or --help.
fn is_help_arg(st:int, off:int) -> int =
  (buf_u64(st, off) & 72057594037927935) == 123610860105005 ? 1 :
  ((buf_u64(st, off) & 16777215) == 26669 ? 1 : 0);

/// Return 1 if argument is --selftest.
fn w23_gs_land_d99c9f_is_selftest_arg(st:int, off:int) -> int =
  (buf_u64(st, off) == 7310580710873705773 && buf_u64(st, off + 3) == 32777976880196709) ? 1 : 0;

/// Return 1 if argument is --dry-run.
fn is_dry_run_arg(st:int, off:int) -> int =
  (buf_u64(st, off) == 8462876649416043821 && buf_u64(st, off + 2) == 31091380687827556) ? 1 : 0;

/// Return 1 if argument is --txlog.
fn is_txlog_arg(st:int, off:int) -> int =
  (buf_u64(st, off) == 29114434269228333) ? 1 : 0;

/// Emit one decimal digit for u64 formatting.
effect(mmap) fn put_u64_step(st:int, i:int) -> int =
  let p = w23_gs_land_d99c9f_sget(st, 0) in
  let n = w23_gs_land_d99c9f_sget(st, 1) in
  p == 0 ? st :
  (let q = p / 10 in
   let r = p - q * 10 in
   let z = buf_set_byte(st, 4200 - n, 48 + r) in
   w28_land_sset(w28_land_sset(st, 0, q), 1, n + 1) + (z & 0));

/// Write unsigned 64-bit integer in decimal to descriptor.
effect(mmap, write) fn w28_land_emit_u64(st:int, fd:int, v:int) -> int =
  v == 0 ?
  (let z = buf_set_byte(st, 4096, 48) in
   let w = sys_write(fd, st + 4096, 1) in
   w == 1 ? st + (z & 0) : w28_land_sset(st + (z & 0), 0, 2)) :
  (let st1 = w28_land_sset(w28_land_sset(st, 0, v), 1, 0) in
   let st2 = iterate(put_u64_step, 20, st1) in
   let n = w23_gs_land_d99c9f_sget(st2, 1) in
   let w = sys_write(fd, st2 + 4201 - n, n) in
   w == n ? st2 : w28_land_sset(st2, 0, 2));

/// Print gs_land CLI usage message to stdout.
effect(mmap, write) fn w28_land_emit_usage(st:int) -> int =
  let z0 = buf_set_u64(st, 4096, 7431003592361866101) + buf_set_u64(st, 4104, 6566358681949855603) + buf_set_u64(st, 4112, 1701326125) in
  let z1 = buf_set_u64(st, 4116, 7810775766617845868) + buf_set_u64(st, 4124, 3255394945252815974) + buf_set_u64(st, 4132, 762933860) in
  let z2 = buf_set_u64(st, 4136, 8371396899381343602) + buf_set_u64(st, 4144, 7021177928942578808) + buf_set_u64(st, 4152, 171862132) in
  let w = sys_write(1, st + 4096 + ((z0 + z1 + z2) & 0), 60) in
  w;

/// Write "true" or "false" literal to descriptor.
effect(mmap, write) fn emit_bool(st:int, v:int) -> int =
  v != 0 ?
  (let z = buf_set_u64(st, 4096, 1702195828) in
   let w = sys_write(1, st + 4096 + (z & 0), 4) in
   st + (w & 0)) :
  (let z = buf_set_u64(st, 4096, 435728179558) in
   let w = sys_write(1, st + 4096 + (z & 0), 5) in
   st + (w & 0));

/// Emit structured landing status summary to stdout.
effect(mmap, write) fn w28_land_emit_status(st:int, ok:int, applied:int, skipped:int, lock_busy:int, hash_mm:int) -> int =
  let z0 = buf_set_u64(st, 4096, 63919505744507) in
  let w0 = sys_write(1, st + 4096 + (z0 & 0), 6) in
  let st1 = emit_bool(st + (w0 & 0), ok) in
  let z1 = buf_set_u64(st1, 4096, 7307491100562891308) + buf_set_u64(st1, 4104, 3809892) in
  let w1 = sys_write(1, st1 + 4096 + (z1 & 0), 11) in
  let st2 = w28_land_emit_u64(st1 + (w1 & 0), 1, applied) in
  let z2 = buf_set_u64(st2, 4096, 7309465793298899500) + buf_set_u64(st2, 4104, 3809892) in
  let w2 = sys_write(1, st2 + 4096 + (z2 & 0), 11) in
  let st3 = w28_land_emit_u64(st2 + (w2 & 0), 1, skipped) in
  let z3 = buf_set_u64(st3, 4096, 7088502413319741996) + buf_set_u64(st3, 4104, 249686487925) in
  let w3 = sys_write(1, st3 + 4096 + (z3 & 0), 13) in
  let st4 = emit_bool(st3 + (w3 & 0), lock_busy) in
  let z4 = buf_set_u64(st4, 4096, 7881132717686399532) + buf_set_u64(st4, 4104, 2479340946369377129) + buf_set_byte(st4, 4112, 58) in
  let w4 = sys_write(1, st4 + 4096 + (z4 & 0), 17) in
  let st5 = emit_bool(st4 + (w4 & 0), hash_mm) in
  let z5 = buf_set_byte(st5, 4096, 125) + buf_set_byte(st5, 4097, 10) in
  let w5 = sys_write(1, st5 + 4096 + (z5 & 0), 2) in
  w5 >= 0 ? 0 : (0 - 1);

/// Read one chunk of input file into buffer.
effect(openat, read, close, mmap) fn w28_land_read_loop_step(st:int, i:int, fd:int, base:int, cap:int) -> int =
  w23_gs_land_d99c9f_sget(st, 0) != 0 ? st :
  (let pos = w23_gs_land_d99c9f_sget(st, 1) in
   let rem = cap - pos in
   rem <= 0 ? w28_land_sset(st, 0, 1) :
   (let chunk = rem > 4096 ? 4096 : rem in
    let n = sys_read(fd, st + base + pos, chunk) in
    n <= 0 ? w28_land_sset(st, 0, n < 0 ? 2 : 1) : (n > chunk ? w28_land_sset(st, 0, 2) : w28_land_sset(st, 1, pos + n))));

/// Read entire file up to capacity using O_NOFOLLOW.
effect(openat, read, close, mmap) fn glnd_read_all_file(st:int, path_off:int, dst_off:int, cap:int) -> int =
  let fd = sys_openat(at_fdcwd(), st + path_off, o_rd_flags(), 0) in
  fd < 0 ? (0 - 1) :
  (let st1 = w28_land_sset(w28_land_sset(st, 0, 0), 1, 0) in
   let st2 = iterate(w28_land_read_loop_step, 128, st1, fd, dst_off, cap) in
   let cl = sys_close(fd) in
   let err = w23_gs_land_d99c9f_sget(st2, 0) in
   let n = w23_gs_land_d99c9f_sget(st2, 1) in
   (cl & 0) + (err == 2 ? (0 - 1) : n));

/// Write one chunk of bytes toward target output length.
effect(mmap, write) fn w28_land_write_all_step(st:int, i:int, fd:int, base:int, total:int) -> int =
  w23_gs_land_d99c9f_sget(st, 0) != 0 ? st :
  (let pos = w23_gs_land_d99c9f_sget(st, 1) in
   pos >= total ? w28_land_sset(st, 0, 1) :
   (let rem = total - pos in
    let n = sys_write(fd, st + base + pos, rem) in
    (n <= 0 || n > rem) ? w28_land_sset(st, 0, 2) : w28_land_sset(st, 1, pos + n)));

/// Flush buffered output bytes to destination descriptor.
effect(mmap, write) fn wbuf_flush(st:int) -> int =
  let fd = w23_gs_land_d99c9f_sget(st, 26) in
  let pos = w23_gs_land_d99c9f_sget(st, 27) in
  (fd < 0 || pos <= 0) ? st :
  (let st1 = w28_land_sset(w28_land_sset(st, 0, 0), 1, 0) in
   let st2 = iterate(w28_land_write_all_step, 128, st1, fd, 98304, pos) in
   w23_gs_land_d99c9f_sget(st2, 0) == 2 ? w28_land_sset(st2, 11, 0) : w28_land_sset(st2, 27, 0));

/// Append byte slice into buffered writer, flushing as needed.
effect(mmap, write) fn wbuf_append(st:int, src_off:int, len:int) -> int =
  len <= 0 ? st :
  (let cur = w23_gs_land_d99c9f_sget(st, 27) in
   let st1 = (cur + len >= 65536) ? wbuf_flush(st) : st in
   let cur2 = w23_gs_land_d99c9f_sget(st1, 27) in
   (w23_gs_land_d99c9f_sget(st1, 11) == 0 || cur2 + len >= 65536) ? w28_land_sset(st1, 11, 0) :
   (let st2 = bslice_move_n(st1, 98304 + cur2, st1, src_off, len) in
    w28_land_sset(st2, 27, cur2 + len)));

/// Append single byte into buffered writer.
effect(mmap, write) fn wbuf_append_byte(st:int, b:int) -> int =
  let cur = w23_gs_land_d99c9f_sget(st, 27) in
  let st1 = (cur + 1 >= 65536) ? wbuf_flush(st) : st in
  let cur2 = w23_gs_land_d99c9f_sget(st1, 27) in
  w23_gs_land_d99c9f_sget(st1, 11) == 0 ? st1 :
  (let z = buf_set_byte(st1, 98304 + cur2, b) in
   w28_land_sset(st1 + (z & 0), 27, cur2 + 1));

/// Write file atomically via temp file, fsync, and rename.
effect(openat, read, close, mmap, write) fn atomic_write_file(st:int, target_off:int, data_off:int, data_len:int) -> int =
  let tlen = bslice_cstr_len(st + target_off, 500) in
  let st1 = bslice_move_n(st, 3072, st, target_off, tlen) in
  let z = buf_set_u64(st1, 3072 + tlen, 1886221358) in
  let fd = sys_openat(at_fdcwd(), st1 + 3072 + (z & 0), o_tmp_flags(), mode_0600()) in
  fd < 0 ? (0 - 1) :
  (let st2 = w28_land_sset(w28_land_sset(st1, 0, 0), 1, 0) in
   let st3 = iterate(w28_land_write_all_step, 128, st2, fd, data_off, data_len) in
   let fs = sys_fsync(fd) in
   let cl = sys_close(fd) in
   let err = w23_gs_land_d99c9f_sget(st3, 0) in
   (err == 2 || fs < 0 || cl < 0) ?
     (let u = sys_unlink(st3 + 3072) in (u & 0) + (0 - 1)) :
     (let rn = sys_rename(st3 + 3072, st3 + target_off) in
      rn < 0 ? (let u = sys_unlink(st3 + 3072) in (u & 0) + (0 - 1)) : 0));

/// Construct lockfile path next to target landed file.
effect(mmap) fn build_lock_path(st:int) -> int =
  let tlen = bslice_cstr_len(st + 1024, 500) in
  let st1 = bslice_move_n(st, 2048, st, 1024, tlen) in
  let z = buf_set_u64(st1, 2048 + tlen, 461229747246) in
  st1 + (z & 0);

/// Construct landed state file path.
effect(mmap) fn build_landed_path(st:int) -> int =
  let tlen = bslice_cstr_len(st + 1024, 500) in
  let st1 = bslice_move_n(st, 4608, st, 1024, tlen) in
  let z = buf_set_u64(st1, 4608 + tlen, 28258979694079022) in
  st1 + (z & 0);

/// Construct atomic temporary path for landed state file.
effect(mmap) fn build_landed_tmp_path(st:int) -> int =
  let tlen = bslice_cstr_len(st + 4608, 500) in
  let st1 = bslice_move_n(st, 5632, st, 4608, tlen) in
  let z = buf_set_u64(st1, 5632 + tlen, 1886221358) in
  st1 + (z & 0);

/// Write current process PID into newly created lockfile.
effect(openat, close, mmap, write, getpid) fn write_pid_to_lock(st:int, fd:int) -> int =
  let pid = sys_getpid() in
  let st1 = w28_land_sset(w28_land_sset(st, 0, pid > 0 ? pid : 1), 1, 0) in
  let st2 = iterate(put_u64_step, 20, st1) in
  let n = w23_gs_land_d99c9f_sget(st2, 1) in
  let z = buf_set_byte(st2, 4201, 10) in
  let w = sys_write(fd, st2 + (4201 - n) + (z & 0), n + 1) in
  w == (n + 1) ? 0 : (0 - 1);

/// Trim trailing non-digit bytes from decimal PID buffer.
effect(pure) fn trim_dec_len(st:int, off:int, n:int) -> int =
  n <= 0 ? 0 :
  (let c = buf_byte(st, off + n - 1) in
   (c == 10 || c == 13 || c == 32) ? (n - 1) : n);

/// Construct /proc/<pid>/stat path for stale-lock check.
effect(mmap) fn build_proc_stat_path(st:int, pid:int) -> int =
  let z0 = buf_set_u64(st, 5120, 52104118038575) in
  let st1 = w28_land_sset(w28_land_sset(st + (z0 & 0), 0, pid), 1, 0) in
  let st2 = iterate(put_u64_step, 20, st1) in
  let n = w23_gs_land_d99c9f_sget(st2, 1) in
  let st3 = bslice_move_n(st2, 5126, st2, 4201 - n, n) in
  let z1 = buf_set_u64(st3, 5126 + n, 499851227951) in
  st3 + (z1 & 0);

/// Return 1 if PID recorded in lockfile is no longer alive.
effect(openat, read, close, mmap) fn lock_pid_is_stale(st:int) -> int =
  let n0 = glnd_read_all_file(st, 2048, 5120, 32) in
  n0 <= 0 ? 0 :
  (let n1 = trim_dec_len(st, 5120, n0) in
   let n2 = trim_dec_len(st, 5120, n1) in
   let pid = parse_dec(st, 5120, n2) in
   pid <= 0 ? 0 :
   (let st1 = build_proc_stat_path(st, pid) in
    let pfd = sys_openat(at_fdcwd(), st1 + 5120, o_rd_flags(), 0) in
    pfd >= 0 ? (let cl = sys_close(pfd) in (cl & 0) + 0) : 1));

/// Attempt exclusive O_CREAT|O_EXCL lockfile creation.
effect(openat, read, close, mmap, write, getpid) fn try_create_lock(st:int) -> int =
  let fd = sys_openat(at_fdcwd(), st + 2048, o_lock_flags(), mode_0600()) in
  fd < 0 ? (0 - 1) :
  (let wp = write_pid_to_lock(st, fd) in
   let cl = sys_close(fd) in
   0);

/// Acquire lockfile, clearing stale dead-PID lock if needed.
effect(openat, read, close, mmap, write, getpid) fn acquire_lock(st:int) -> int =
  let r0 = try_create_lock(st) in
  r0 == 0 ? 0 :
  (lock_pid_is_stale(st) == 0 ? (0 - 1) :
   (let u = sys_unlink(st + 2048) in
    try_create_lock(st)));

/// Unlink lockfile to release exclusive landing lock.
effect(mmap, write) fn release_lock(st:int) -> int =
  let u = sys_unlink(st + 2048) in
  st + (u & 0);

/// Scan one byte position searching for delimiter byte.
effect(mmap) fn w28_land_find_byte_step(st:int, i:int, base:int, limit:int, ch:int) -> int =
  w23_gs_land_d99c9f_sget(st, 0) != 0 ? st :
  (let p = w23_gs_land_d99c9f_sget(st, 1) + i in
   p >= limit ? w28_land_sset(st, 0, limit + 1) :
   (buf_byte(st, base + p) == ch ? w28_land_sset(st, 0, p + 1) : st));

// Fast find_byte: geometric tiers 64 -> 512 -> 2048 -> rem (eliminates O(N^2) scan on ~275B JSONL lines)
/// Return first matching byte offset (0..7) in little-endian mask m.
fn glnd_first_b8(m:int) -> int =
  (m & 255) != 0 ? 0 :
  ((m & 65535) != 0 ? 1 :
  ((m & 16777215) != 0 ? 2 :
  ((m & 4294967295) != 0 ? 3 :
  ((m & 1099511627775) != 0 ? 4 :
  ((m & 281474976710655) != 0 ? 5 :
  ((m & 72057594037927935) != 0 ? 6 : 7))))));

/// Scan one 8-byte aligned chunk for delimiter byte ch using SWAR.
effect(mmap) fn glnd_find_byte_step8(st:int, i:int, base:int, limit:int, ch:int) -> int =
  w23_gs_land_d99c9f_sget(st, 0) != 0 ? st :
  (let p = w23_gs_land_d99c9f_sget(st, 1) + (i << 3) in
   p + 8 > limit ? st :
   (let x = buf_u64(st, base + p) ^ (ch * 72340172838076673) in
    let m = (x - 72340172838076673) & (x ^ -1) & (72340172838076673 << 7) in
    m == 0 ? st : w28_land_sset(st, 0, p + glnd_first_b8(m) + 1)));

/// Tiered scan locating delimiter byte in buffer slice.
effect(mmap) fn find_byte_tier(st:int, base:int, pos:int, limit:int, ch:int, width:int) -> int =
  let rem = limit - pos in
  let cap = rem > width ? width : rem in
  let n8 = cap >> 3 in
  let st1 = w28_land_sset(w28_land_sset(st, 0, 0), 1, pos) in
  let st2 = n8 > 0 ? iterate(glnd_find_byte_step8, n8, st1, base, limit, ch) : st1 in
  let r2 = w23_gs_land_d99c9f_sget(st2, 0) in
  r2 != 0 ? r2 :
  (let tpos = pos + (n8 << 3) in
   let trem = cap & 7 in
   trem <= 0 ? 0 :
   (let st3 = w28_land_sset(w28_land_sset(st2, 0, 0), 1, tpos) in
    let st4 = iterate(w28_land_find_byte_step, trem, st3, base, limit, ch) in
    w23_gs_land_d99c9f_sget(st4, 0)));

/// Return offset of delimiter byte in slice or -1.
effect(mmap) fn w28_land_find_byte(st:int, base:int, pos:int, limit:int, ch:int) -> int =
  let rem = limit - pos in
  rem <= 0 ? limit :
  (let r1 = find_byte_tier(st, base, pos, limit, ch, 64) in
   r1 > 0 ? (r1 - 1) :
   (rem <= 64 ? limit :
    (let r2 = find_byte_tier(st, base, pos + 64, limit, ch, 448) in
     r2 > 0 ? (r2 - 1) :
     (rem <= 512 ? limit :
      (let r3 = find_byte_tier(st, base, pos + 512, limit, ch, 1536) in
       r3 > 0 ? (r3 - 1) :
       (rem <= 2048 ? limit :
        (let r4 = find_byte_tier(st, base, pos + 2048, limit, ch, rem - 2048) in
         r4 > 0 ? (r4 - 1) : limit)))))));

/// Record offset if byte is newline during reverse scan.
effect(mmap) fn glnd_find_last_nl_step(st:int, i:int, base:int, total:int) -> int =
  w23_gs_land_d99c9f_sget(st, 0) != 0 ? st :
  (let idx = total - 1 - i in
   buf_byte(st, base + idx) == 10 ? w28_land_sset(st, 0, idx + 1) : st);

// Fast backward newline search: probe last 512 bytes first, then fallback
/// Find last newline byte offset in slice or -1.
effect(mmap) fn find_last_nl(st:int, base:int, total:int) -> int =
  total <= 0 ? (0 - 1) :
  (let st1 = w28_land_sset(st, 0, 0) in
   let cap1 = total > 512 ? 512 : total in
   let st2 = iterate(glnd_find_last_nl_step, cap1, st1, base, total) in
   let r2 = w23_gs_land_d99c9f_sget(st2, 0) in
   r2 > 0 ? (r2 - 1) :
   (total <= 512 ? (0 - 1) :
    (let st3 = iterate(glnd_find_last_nl_step, total, st1, base, total) in
     w23_gs_land_d99c9f_sget(st3, 0) - 1)));

/// Return 1 if JSONL record contains "ok":true.
fn jsonl_has_ok_true(st:int, base:int, ls:int, le:int) -> int =
  (le - ls >= 12 &&
   buf_u64(st, base + ls) == 8247280737127965307 &&
   buf_u64(st, base + ls + 2) == 7310875413622975343 &&
   buf_byte(st, base + le - 1) == 125) ? 1 : 0;

// Single-pass JSONL key scanner: finds ,"sym":", ,"base":", ,"sha":" into slots 35, 36, 37
/// Scan one character offset for required JSONL record keys.
effect(mmap) fn jsonl_scan_keys_step(st:int, i:int, base:int, le:int) -> int =
  (w23_gs_land_d99c9f_sget(st, 35) != 0 && w23_gs_land_d99c9f_sget(st, 36) != 0 && w23_gs_land_d99c9f_sget(st, 37) != 0) ? st :
  (let p = w23_gs_land_d99c9f_sget(st, 1) + i in
   p + 8 > le ? st :
   (buf_byte(st, base + p) != 44 ? st :
    (let w = buf_u64(st, base + p) in
    (w23_gs_land_d99c9f_sget(st, 35) == 0 && w == 2466321599523136044) ? w28_land_sset(st, 35, p + 1) :
    ((w23_gs_land_d99c9f_sget(st, 37) == 0 && w == 2466321547698315820) ? w28_land_sset(st, 37, p + 1) :
     ((w23_gs_land_d99c9f_sget(st, 36) == 0 && p + 9 <= le && w == 4189022149637448236 &&
       buf_byte(st, base + p + 8) == 34) ? w28_land_sset(st, 36, p + 1) : st)))));

/// Validate required keys and format of one JSONL txlog line.
effect(mmap) fn validate_jsonl_line(st:int, base:int, ls:int, le:int) -> int =
  jsonl_has_ok_true(st, base, ls, le) == 0 ? 0 :
  (let rem = le - ls in
   let st0 = w28_land_sset(w28_land_sset(w28_land_sset(w28_land_sset(st, 35, 0), 36, 0), 37, 0), 1, ls) in
   let sc = iterate(jsonl_scan_keys_step, rem, st0, base, le) in
   let r_sym = w23_gs_land_d99c9f_sget(sc, 35) in
   let r_base = w23_gs_land_d99c9f_sget(sc, 36) in
   let r_sha = w23_gs_land_d99c9f_sget(sc, 37) in
   let sym_ok = (r_sym > 0 && r_sym - 1 < le && buf_byte(sc, base + r_sym - 1 + 8) != 34) ? 1 : 0 in
   let base_ok = (r_base > 0 && r_base - 1 < le && buf_byte(sc, base + r_base - 1 + 9) != 34) ? 1 : 0 in
   let sha_s = r_sha > 0 ? (r_sha - 1 + 8) : le in
   let sha_ok = (sha_s + 65 <= le && check_hex64(sc, base + sha_s) == 1 && buf_byte(sc, base + sha_s + 64) == 34) ? 1 : 0 in
   (sym_ok == 1 && base_ok == 1 && sha_ok == 1) ? 1 : 0);

/// Compute dual-hash key for one landed record entry.
fn compute_entry_hash(st:int, base:int, prev_s:int, seq_spec:int, tgt_spec:int, pay_spec:int) -> int =
  let seq_s = seq_spec >> 32 in let seq_len = seq_spec & 4294967295 in
  let tgt_s = tgt_spec >> 32 in let tgt_len = tgt_spec & 4294967295 in
  let pay_s = pay_spec >> 32 in let pay_len = pay_spec & 4294967295 in
  let h0 = glnd_fnv_init() in
  let h1 = w23_gs_land_d99c9f_fnv_buf(h0, st, base + seq_s, seq_len) in
  let h2 = glnd_fnv_byte(h1, 9) in
  let h3 = w23_gs_land_d99c9f_fnv_buf(h2, st, base + prev_s, 16) in
  let h4 = glnd_fnv_byte(h3, 9) in
  let h5 = w23_gs_land_d99c9f_fnv_buf(h4, st, base + tgt_s, tgt_len) in
  let h6 = glnd_fnv_byte(h5, 9) in
  w23_gs_land_d99c9f_fnv_buf(h6, st, base + pay_s, pay_len);

/// Validate and apply one TSV landing record line.
effect(openat, read, close, mmap, write) fn process_tsv_line(st:int, ls:int, le:int, mode:int) -> int =
  let base = 32768 in
  let t1 = w28_land_find_byte(st, base, ls, le, 9) in
  let t2 = t1 < le ? w28_land_find_byte(st, base, t1 + 1, le, 9) : le in
  let t3 = t2 < le ? w28_land_find_byte(st, base, t2 + 1, le, 9) : le in
  let t4 = t3 < le ? w28_land_find_byte(st, base, t3 + 1, le, 9) : le in
  let ok_tabs = (t1 < le && t2 < le && t3 < le && t4 < le) ? 1 : 0 in
  ok_tabs == 0 ? w28_land_sset(w28_land_sset(st, 11, 0), 5, 1) :
  (let seq_len = t1 - ls in
   let prev_s = t1 + 1 in
   let prev_len = t2 - prev_s in
   let hash_s = t2 + 1 in
   let hash_len = t3 - hash_s in
   let tgt_s = t3 + 1 in
   let tgt_len = t4 - tgt_s in
   let pay_s = t4 + 1 in
   let pay_len = le - pay_s in
   let seq = parse_dec(st, base + ls, seq_len) in
   let prev_h = prev_len == 16 ? parse_hex16(st, base + prev_s) : (0 - 1) in
   let got_h = hash_len == 16 ? parse_hex16(st, base + hash_s) : (0 - 1) in
   let exp_prev = w23_gs_land_d99c9f_sget(st, 9) in
   let exp_seq = w23_gs_land_d99c9f_sget(st, 10) in
   let exp_h = compute_entry_hash(st, base, prev_s, (ls << 32) | seq_len, (tgt_s << 32) | tgt_len, (pay_s << 32) | pay_len) in
   let bad = (seq != exp_seq || prev_h != exp_prev || got_h != exp_h || tgt_len <= 0 || tgt_len >= 500) ? 1 : 0 in
   bad != 0 ? w28_land_sset(w28_land_sset(st, 11, 0), 5, 1) :
   (let st1 = w28_land_sset(w28_land_sset(st, 9, got_h), 10, exp_seq + 1) in
    mode == 0 ? st1 :
    (let st2 = bslice_move_n(st1, 2560, st1, base + tgt_s, tgt_len) in
     let z = buf_set_byte(st2, 2560 + tgt_len, 0) in
     let dry = w23_gs_land_d99c9f_sget(st2, 6) in
     dry != 0 ? w28_land_sset(st2 + (z & 0), 3, w23_gs_land_d99c9f_sget(st2, 3) + 1) :
     (let wr = atomic_write_file(st2 + (z & 0), 2560, base + pay_s, pay_len) in
      wr < 0 ? w28_land_sset(st2, 11, 0) :
      w28_land_sset(st2, 2, w23_gs_land_d99c9f_sget(st2, 2) + 1)))));

/// Load one existing landed record into deduplication table.
effect(mmap, write) fn load_landed_line(st:int, ls:int, le:int) -> int =
  let base = 32768 in
  let t1 = w28_land_find_byte(st, base, ls, le, 9) in
  let t2 = t1 < le ? w28_land_find_byte(st, base, t1 + 1, le, 9) : le in
  let sym_len = t1 - ls in
  let sha_len = t2 - (t1 + 1) in
  let st1 = (t1 < le && t2 < le && sym_len > 0 && sym_len < 256 && sha_len == 64) ?
    (let h1 = ht_tag1(st, base + ls, sym_len, base + t1 + 1) in
     let h2 = ht_tag2(st, base + ls, sym_len, base + t1 + 1) in
     ht_insert(st, h1, h2)) : st in
  w23_gs_land_d99c9f_sget(st1, 33) != 0 ? w28_land_sset(st1, 11, 0) :
  (let st2 = wbuf_append(st1, base + ls, le - ls) in
   wbuf_append_byte(st2, 10));

/// Validate and apply one JSONL txlog record line.
effect(mmap, write) fn jsonl_apply_line(st:int, ls:int, le:int) -> int =
  let base = 32768 in
  let rem = le - ls in
  let sym_s = w23_gs_land_d99c9f_sget(st, 35) - 1 + 8 in
  let sym_e = w28_land_find_byte(st, base, sym_s, le, 34) in
  let sym_len = sym_e - sym_s in
  let sha_s = w23_gs_land_d99c9f_sget(st, 37) - 1 + 8 in
  let ch = w23_gs_land_d99c9f_fnv_buf(w23_gs_land_d99c9f_sget(st, 19), st, base + ls, rem) in
  let s_ch = w28_land_sset(st, 19, ch) in
  (sym_len <= 0 || sym_len >= 256 || sha_s + 64 > le) ?
    w28_land_sset(w28_land_sset(s_ch, 11, 0), 5, 1) :
  (let h1 = ht_tag1(s_ch, base + sym_s, sym_len, base + sha_s) in
   let h2 = ht_tag2(s_ch, base + sym_s, sym_len, base + sha_s) in
   ht_contains(s_ch, h1, h2) == 1 ?
     w28_land_sset(s_ch, 3, w23_gs_land_d99c9f_sget(s_ch, 3) + 1) :
   (let s_ins = ht_insert(s_ch, h1, h2) in
    w23_gs_land_d99c9f_sget(s_ins, 33) != 0 ? w28_land_sset(s_ins, 11, 0) :
    (let s_a1 = wbuf_append(s_ins, base + sym_s, sym_len) in
     let s_a2 = wbuf_append_byte(s_a1, 9) in
     let s_a3 = wbuf_append(s_a2, base + sha_s, 64) in
     let s_a4 = wbuf_append_byte(s_a3, 9) in
     let s_a5 = fmt_hex16(s_a4, 4096, ch) in
     let z1 = buf_set_byte(s_a5, 4112, 10) in
     let s_a6 = wbuf_append(s_a5 + (z1 & 0), 4096, 17) in
     let s_a7 = w28_land_sset(s_a6, 23, 1) in
     w28_land_sset(s_a7, 2, w23_gs_land_d99c9f_sget(s_a7, 2) + 1))));

/// Dispatch one input line to TSV or JSONL handler.
effect(openat, read, close, mmap, write) fn w28_land_process_line(st:int, ls:int, le:int, mode:int) -> int =
  mode == 2 ? load_landed_line(st, ls, le) :
  (let first = buf_byte(st, 32768 + ls) in
   first == 123 ?
     (validate_jsonl_line(st, 32768, ls, le) == 0 ?
       w28_land_sset(w28_land_sset(st, 11, 0), 5, 1) :
       (mode == 0 ? w28_land_sset(st, 34, 1) : jsonl_apply_line(st, ls, le))) :
     process_tsv_line(st, ls, le, mode));

/// Extract and process one newline-delimited line in chunk.
effect(openat, read, close, mmap, write) fn chunk_line_step(st:int, _i:int, mode:int) -> int =
  w23_gs_land_d99c9f_sget(st, 11) == 0 ? st :
  (let pos = w23_gs_land_d99c9f_sget(st, 12) in
   let n = w23_gs_land_d99c9f_sget(st, 8) in
   pos >= n ? st :
   (let nl = w28_land_find_byte(st, 32768, pos, n, 10) in
    let st1 = w28_land_sset(st, 12, nl < n ? (nl + 1) : n) in
    nl == pos ? st1 : w28_land_process_line(st1, pos, nl, mode)));

/// Read and process one streaming chunk from input fd.
effect(openat, read, close, mmap, write) fn glnd_stream_chunk_step(st:int, _i:int, fd:int, mode:int) -> int =
  (w23_gs_land_d99c9f_sget(st, 11) == 0 || w23_gs_land_d99c9f_sget(st, 30) != 0) ? st :
  (let carry = w23_gs_land_d99c9f_sget(st, 29) in
   let avail = 65536 - carry in
   avail <= 0 ? w28_land_sset(w28_land_sset(st, 11, 0), 5, 1) :
   (let r = sys_read(fd, st + 32768 + carry, avail) in
    r < 0 ? w28_land_sset(w28_land_sset(st, 11, 0), 30, 1) :
    (r == 0 ?
      (let st1 = w28_land_sset(st, 30, 1) in
       carry > 0 ? w28_land_sset(w28_land_process_line(st1, 0, carry, mode), 29, 0) : st1) :
    (let total = carry + r in
     let last_nl = find_last_nl(st, 32768, total) in
     last_nl < 0 ?
       (total >= 65536 ? w28_land_sset(w28_land_sset(st, 11, 0), 5, 1) : w28_land_sset(st, 29, total)) :
     (let st1 = w28_land_sset(w28_land_sset(st, 8, last_nl + 1), 12, 0) in
      let st2 = iterate(chunk_line_step, 4096, st1, mode) in
      let tail = total - (last_nl + 1) in
      let st3 = tail > 0 ? bslice_move_n(st2, 32768, st2, 32768 + last_nl + 1, tail) : st2 in
      w28_land_sset(st3, 29, tail))))));

/// Stream entire input file through chunked line processor.
effect(openat, read, close, mmap, write) fn stream_file(st:int, path_off:int, mode:int, missing_ok:int) -> int =
  let fd = sys_openat(at_fdcwd(), st + path_off, o_rd_flags(), 0) in
  fd < 0 ? (missing_ok == 1 ? st : w28_land_sset(st, 11, 0)) :
  (let st1 = w28_land_sset(w28_land_sset(w28_land_sset(st, 29, 0), 30, 0), 8, 0) in
   let st2 = iterate(glnd_stream_chunk_step, 4096, st1, fd, mode) in
   let cl = sys_close(fd) in
   st2 + (cl & 0));

/// Execute full locked txlog landing workflow.
effect(openat, read, close, mmap, write, getpid) fn run_txlog(st:int, dry:int) -> int =
  let st0 = w28_land_sset(w28_land_sset(w28_land_sset(w28_land_sset(w28_land_sset(w28_land_sset(w28_land_sset(st, 2, 0), 3, 0), 4, 0), 5, 0), 6, dry), 11, 1), 23, 0) in
  let st0b = w28_land_sset(w28_land_sset(w28_land_sset(w28_land_sset(st0, 26, 0 - 1), 27, 0), 33, 0), 34, 0) in
  let st1 = build_landed_tmp_path(build_landed_path(build_lock_path(st0b))) in
  let lk = acquire_lock(st1) in
  lk < 0 ? w28_land_sset(w28_land_sset(st1, 4, 1), 11, 0) :
  (let st2 = w28_land_sset(w28_land_sset(w28_land_sset(st1, 9, 0), 10, 1), 19, glnd_fnv_init()) in
   let st3 = stream_file(st2, 1024, 0, 0) in
   w23_gs_land_d99c9f_sget(st3, 11) == 0 ? release_lock(st3) :
   (dry != 0 ? release_lock(st3) :
    (w23_gs_land_d99c9f_sget(st3, 34) == 0 ?
      (let st4t = w28_land_sset(w28_land_sset(st3, 9, 0), 10, 1) in
       let st5t = stream_file(st4t, 1024, 1, 0) in
       release_lock(st5t)) :
      (let tmp_fd = sys_openat(at_fdcwd(), st3 + 5632, o_tmp_flags(), mode_0600()) in
       tmp_fd < 0 ? release_lock(w28_land_sset(st3, 11, 0)) :
       (let st4a = w28_land_sset(w28_land_sset(w28_land_sset(st3, 26, tmp_fd), 27, 0), 19, glnd_fnv_init()) in
        let st4b = stream_file(st4a, 4608, 2, 1) in
        let st5 = w23_gs_land_d99c9f_sget(st4b, 11) == 1 ? stream_file(st4b, 1024, 1, 0) : st4b in
        let st6 = w23_gs_land_d99c9f_sget(st5, 11) == 1 ? wbuf_flush(st5) : st5 in
        let ok_now = w23_gs_land_d99c9f_sget(st6, 11) in
        let dirty = w23_gs_land_d99c9f_sget(st6, 23) in
        let fs = (ok_now == 1 && dirty == 1) ? sys_fsync(tmp_fd) : 0 in
        let cl = sys_close(tmp_fd) in
        let ok_fin = (ok_now == 1 && dirty == 1) ?
          ((fs >= 0 && cl >= 0 && sys_rename(st6 + 5632, st6 + 4608) == 0) ? 1 : 0) :
          (let u = sys_unlink(st6 + 5632) in (u & 0) + ok_now) in
        release_lock(w28_land_sset(st6, 11, ok_fin)))))));

/// Write raw byte slice to file path with O_NOFOLLOW.
effect(openat, close, mmap, write) fn write_raw_file(st:int, path_off:int, data_off:int, data_len:int) -> int =
  let fd = sys_openat(at_fdcwd(), st + path_off, o_tmp_flags(), mode_0600()) in
  fd < 0 ? (0 - 1) :
  (let st1 = w28_land_sset(w28_land_sset(st, 0, 0), 1, 0) in
   let st2 = iterate(w28_land_write_all_step, 128, st1, fd, data_off, data_len) in
   let cl = sys_close(fd) in
   (cl & 0) + (w23_gs_land_d99c9f_sget(st2, 0) == 2 ? (0 - 1) : 0));

/// Initialize temporary fixture paths for built-in self-test.
effect(mmap) fn init_st_paths(st:int) -> int =
  let z0 = buf_set_u64(st, 16384, 6877954509372224559) + buf_set_u64(st, 16392, 3347427276587164012) + buf_set_u64(st, 16400, 6778732) in
  let z1 = buf_set_u64(st, 16416, 6877954509372224559) + buf_set_u64(st, 16424, 3347427276587164012) + buf_set_u64(st, 16432, 7738151095178325868) + buf_set_byte(st, 16440, 0) in
  let z2 = buf_set_u64(st, 16448, 6877954509372224559) + buf_set_u64(st, 16456, 6878249384445632876) + buf_set_u64(st, 16464, 126886998209903) in
  st + ((z0 + z1 + z2) & 0);

/// Format one synthetic txlog fixture line for self-test.
effect(mmap) fn build_selftest_line(st:int) -> int =
  let z0 = buf_set_byte(st, 8192, 49) + buf_set_byte(st, 8193, 9) in
  let st1 = fmt_hex16(st + (z0 & 0), 8194, 0) in
  let z1 = buf_set_byte(st1, 8210, 9) in
  let z2 = buf_set_byte(st1, 8227, 9) in
  let st2 = bslice_move_n(st1 + ((z1 + z2) & 0), 8228, st1 + ((z1 + z2) & 0), 16448, 22) in
  let z3 = buf_set_u64(st2, 8250, 174812937) in
  let st3 = st2 + (z3 & 0) in
  let h = compute_entry_hash(st3, 8192, 2, (0 << 32) | 1, (36 << 32) | 22, (59 << 32) | 2) in
  fmt_hex16(st3, 8211, h);

/// Execute built-in end-to-end self-test for gs_land.
effect(openat, read, close, mmap, write, getpid) fn w28_land_run_selftest(st:int) -> int =
  let p0 = init_st_paths(st) in
  let p1 = bslice_move_n(p0, 1024, p0, 16384, 20) in
  let p2 = build_selftest_line(p1) in
  let u0 = sys_unlink(p2 + 16384) + sys_unlink(p2 + 16416) + sys_unlink(p2 + 16448) in
  let w0 = write_raw_file(p2 + (u0 & 0), 16384, 8192, 62) in
  let s1 = run_txlog(p2 + (w0 & 0), 1) in
  let r1 = glnd_read_all_file(s1, 16448, 163840, 32768) in
  let t1_ok = (w23_gs_land_d99c9f_sget(s1, 11) == 1 && w23_gs_land_d99c9f_sget(s1, 4) == 0 && w23_gs_land_d99c9f_sget(s1, 5) == 0 && r1 < 0) ? 1 : 0 in
  let s1b = s1 + ((t1_ok + r1) & 0) in
  let lk1 = sys_openat(at_fdcwd(), s1b + 16416, o_lock_flags(), mode_0600()) in
  let lk2 = lk1 >= 0 ? sys_close(lk1) : (0 - 1) in
  let s2 = run_txlog(s1b + (lk2 & 0), 0) in
  let t2_ok = (w23_gs_land_d99c9f_sget(s2, 11) == 0 && w23_gs_land_d99c9f_sget(s2, 4) == 1) ? 1 : 0 in
  let lk_rel = sys_unlink(s2 + 16416 + (t2_ok & 0)) in
  let s3 = run_txlog(s2 + (lk_rel & 0), 0) in
  let rb = glnd_read_all_file(s3, 16448, 163840, 32768) in
  let t3_ok = (w23_gs_land_d99c9f_sget(s3, 11) == 1 && w23_gs_land_d99c9f_sget(s3, 2) == 1 && rb == 2 &&
               buf_byte(s3, 163840) == 111 && buf_byte(s3, 163841) == 107) ? 1 : 0 in
  let zt = buf_set_byte(s3 + ((t3_ok + rb) & 0), 8251, 88) in
  let wt = write_raw_file(s3 + (zt & 0), 16384, 8192, 62) in
  let s4 = run_txlog(s3 + (wt & 0), 0) in
  let t4_ok = (w23_gs_land_d99c9f_sget(s4, 11) == 0 && w23_gs_land_d99c9f_sget(s4, 5) == 1) ? 1 : 0 in
  let ok = (t1_ok == 1 && t2_ok == 1 && t3_ok == 1 && t4_ok == 1) ? 1 : 0 in
  let em = w28_land_emit_status(s4, ok, 0, 0, 0, 0) in
  let u_end = sys_unlink(s4 + 16384 + (em & 0)) + sys_unlink(s4 + 16416 + (em & 0)) + sys_unlink(s4 + 16448 + (em & 0)) in
  (u_end & 0) + (em >= 0 ? (ok == 1 ? 0 : 1) : 1);

/// Parse one CLI option argument for gs_land.
effect(mmap) fn w28_land_parse_args_step(st:int, i:int) -> int =
  let idx = i + 1 in
  let st1 = copy_argv_at(st, idx) in
  buf_byte(st1, 3584) == 0 ? st1 :
  (w23_gs_land_d99c9f_sget(st1, 17) == 2 ?
    (let n = bslice_cstr_len(st1 + 3584, 500) in
     let st2 = bslice_move_n(st1, 1024, st1, 3584, n + 1) in
     w28_land_sset(st2, 17, 1)) :
   (is_help_arg(st1, 3584) != 0 ? w28_land_sset(st1, 18, 1) :
   (w23_gs_land_d99c9f_is_selftest_arg(st1, 3584) != 0 ? w28_land_sset(st1, 16, 1) :
   (is_dry_run_arg(st1, 3584) != 0 ? w28_land_sset(st1, 6, 1) :
   (is_txlog_arg(st1, 3584) != 0 ? w28_land_sset(st1, 17, 2) : st1)))));

/// Parse CLI arguments and run gs_land selftest or txlog landing.
effect(openat, read, close, mmap, write, getpid) fn main() -> int =
  let st = sys_mmap_rw(1343488) in
  let st0 = w28_land_sset(w28_land_sset(w28_land_sset(w28_land_sset(st, 6, 0), 16, 0), 17, 0), 18, 0) in
  let st1 = iterate(w28_land_parse_args_step, 16, st0) in
  w23_gs_land_d99c9f_sget(st1, 18) != 0 ?
    (let w = w28_land_emit_usage(st1) in w >= 0 ? 0 : 1) :
  (w23_gs_land_d99c9f_sget(st1, 16) != 0 ? w28_land_run_selftest(st1) :
  (w23_gs_land_d99c9f_sget(st1, 17) != 1 ?
    (let w = w28_land_emit_usage(st1) in w >= 0 ? 1 : 1) :
    (let st2 = run_txlog(st1, w23_gs_land_d99c9f_sget(st1, 6)) in
     let ok = w23_gs_land_d99c9f_sget(st2, 11) in
     let e = w28_land_emit_status(st2, ok, w23_gs_land_d99c9f_sget(st2, 2), w23_gs_land_d99c9f_sget(st2, 3), w23_gs_land_d99c9f_sget(st2, 4), w23_gs_land_d99c9f_sget(st2, 5)) in
     e >= 0 ? (ok == 1 ? 0 : 1) : 1)));
