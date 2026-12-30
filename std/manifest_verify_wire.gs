// Deterministic zero-libc TSV/manifest schema and duplicate-ID validator (mvw1_*).
// Operates strictly inside a caller-provided mmap byte buffer with zero heap/brk.
//
// Layout inside caller buffer b (minimum 8192 bytes):
//   [0..7]     row_count (u64)
//   [8..15]    last_err (u64)
//   [16..23]   scan_pos (u64)
//   [24..31]   scan_lim (u64)
//   [32..39]   scan_min_cols (u64)
//   [40..47]   scan_max_cols (u64)
//   [48..55]   scan_src_off (u64)
//   [56..63]   scan_cur_id_off (u64)
//   [64..71]   scan_cur_id_len (u64)
//   [72..79]   scan_cur_cols (u64)
//   [80..87]   scan_cur_hash (u64)
//   [88..95]   scan_cur_done (u64)
//   [96..103]  scan_eq_ok (u64)
//   [104..111] scan_ins_res (u64)
//   [112..119] scan_probe_idx (u64)
//   [120..127] scan_probe_done (u64)
//   [1024..5119] 256-slot hash table (16 B/slot: u32 off, u32 len, u64 hash+1)
//   [5120..]   caller-provided input TSV bytes (or any offset >= 5120)

/// Sequences an effect expression before returning the buffer handle.
fn mvw1_sq(b:int, e:int) -> int = e >= 0 ? b : b;

/// Returns 1 when byte c is allowed inside a manifest column-0 identifier.
fn mvw1_byte_in_id(c:int) -> int =
  (c >= 48 && c <= 57) ? 1 :
  ((c >= 65 && c <= 90) ? 1 :
  ((c >= 97 && c <= 122) ? 1 :
  ((c == 95 || c == 45 || c == 46 || c == 47 || c == 58) ? 1 : 0)));

/// Returns 1 when byte c is a disallowed control character (strict LF, no CR/NUL).
fn mvw1_is_bad_ctl(c:int) -> int =
  (c == 9 || c == 10) ? 0 : (c < 32 || c == 127 ? 1 : 0);

/// Reads a validated row count from state header offset 0.
effect(mmap) fn mvw1_row_count(b:int) -> int = buf_u64(b, 0);

/// Reads the last validation error code from state header offset 8.
effect(mmap) fn mvw1_last_err(b:int) -> int = buf_u64(b, 8);

/// Performs one FNV-1a-64 byte step using offset 80 as rolling hash.
effect(mmap) fn mvw1_fnv_step(b:int, i:int) -> int =
  let id_off = buf_u64(b, 56) in
  let id_len = buf_u64(b, 64) in
  i >= id_len ? b : (
    let h = buf_u64(b, 80) in
    let c = buf_byte(b, id_off + i) in
    let nh = ((h ^ c) * 1099511628211) & 9223372036854775807 in
    mvw1_sq(b, buf_set_u64(b, 80, nh))
  );

/// Computes a non-zero 63-bit FNV-1a tag for slice [id_off, id_off + id_len).
effect(mmap) fn mvw1_hash_id(b:int, id_off:int, id_len:int) -> int =
  let b0 = mvw1_sq(b, buf_set_u64(b, 56, id_off) + buf_set_u64(b, 64, id_len) + buf_set_u64(b, 80, 1469598103934665603)) in
  let b1 = iterate(mvw1_fnv_step, id_len < 256 ? id_len : 256, b0) in
  let h = buf_u64(b1, 80) in
  h == 0 ? 1 : h;

/// Compares one byte between the current ID slice and candidate table slot offset.
effect(mmap) fn mvw1_eq_step(b:int, i:int) -> int =
  buf_u64(b, 96) == 0 ? b : (
    let id_off = buf_u64(b, 56) in
    let id_len = buf_u64(b, 64) in
    let cmp_off = buf_u64(b, 104) in
    i >= id_len ? b : (
      buf_byte(b, id_off + i) == buf_byte(b, cmp_off + i) ? b : mvw1_sq(b, buf_set_u64(b, 96, 0))
    )
  );

/// Returns 1 when byte ranges [a, a+n) and [c, c+n) are equal.
effect(mmap) fn mvw1_eq_range(b:int, a:int, c:int, n:int) -> int =
  let b0 = mvw1_sq(b, buf_set_u64(b, 56, a) + buf_set_u64(b, 64, n) + buf_set_u64(b, 104, c) + buf_set_u64(b, 96, 1)) in
  let b1 = iterate(mvw1_eq_step, n < 256 ? n : 256, b0) in
  buf_u64(b1, 96);

/// Clears one slot of the 256-entry duplicate-ID hash table.
effect(mmap) fn mvw1_ht_clear_step(b:int, i:int) -> int =
  let o = 1024 + i * 16 in
  mvw1_sq(b, buf_set_u64(b, o, 0) + buf_set_u64(b, o + 8, 0));

/// Linearly probes one slot to insert the current ID hash/slice into the table.
effect(mmap) fn mvw1_ht_probe_step(b:int, step:int) -> int =
  buf_u64(b, 120) != 0 ? b : (
    let idx = (buf_u64(b, 112) + step) & 255 in
    let o = 1024 + idx * 16 in
    let tag = buf_u64(b, o + 8) in
    let id_off = buf_u64(b, 56) in
    let id_len = buf_u64(b, 64) in
    let h = buf_u64(b, 80) in
    tag == 0 ? (
      mvw1_sq(b, buf_set_u64(b, o, id_off | (id_len << 32)) +
                 buf_set_u64(b, o + 8, h) +
                 buf_set_u64(b, 104, 0) +
                 buf_set_u64(b, 120, 1))
    ) : (
      let slot_w = buf_u64(b, o) in
      let s_off = slot_w & 4294967295 in
      let s_len = (slot_w >> 32) & 4294967295 in
      (tag == h && s_len == id_len) ? (
        let eq = mvw1_eq_range(b, id_off, s_off, id_len) in
        let _r = buf_set_u64(b, 56, id_off) + buf_set_u64(b, 64, id_len) + buf_set_u64(b, 80, h) in
        eq == 1 ? mvw1_sq(b, _r + buf_set_u64(b, 104, 1) + buf_set_u64(b, 120, 1)) : mvw1_sq(b, _r)
      ) : b
    )
  );

/// Inserts current ID [id_off, id_off + id_len) returning 0=new, 1=dup, 2=full.
effect(mmap) fn mvw1_ht_insert(b:int, id_off:int, id_len:int) -> int =
  let h = mvw1_hash_id(b, id_off, id_len) in
  let b0 = mvw1_sq(b, buf_set_u64(b, 56, id_off) +
                      buf_set_u64(b, 64, id_len) +
                      buf_set_u64(b, 80, h) +
                      buf_set_u64(b, 112, h & 255) +
                      buf_set_u64(b, 104, 2) +
                      buf_set_u64(b, 120, 0)) in
  let b1 = iterate(mvw1_ht_probe_step, 256, b0) in
  buf_u64(b1, 104);

/// Scans one byte of the current TSV row, updating column count and error status.
effect(mmap) fn mvw1_row_byte_step(b:int, i:int) -> int =
  (buf_u64(b, 8) != 0 || buf_u64(b, 88) != 0) ? b : (
    let pos = buf_u64(b, 16) in
    let lim = buf_u64(b, 24) in
    pos >= lim ? mvw1_sq(b, buf_set_u64(b, 8, 7)) : (
      let c = buf_byte(b, pos) in
      mvw1_is_bad_ctl(c) == 1 ? mvw1_sq(b, buf_set_u64(b, 8, 2)) : (
        c == 10 ? (
          mvw1_sq(b, buf_set_u64(b, 16, pos + 1) + buf_set_u64(b, 88, 1))
        ) : (
          c == 9 ? (
            mvw1_sq(b, buf_set_u64(b, 16, pos + 1) + buf_set_u64(b, 72, buf_u64(b, 72) + 1))
          ) : (
            let cols = buf_u64(b, 72) in
            cols == 1 ? (
              mvw1_byte_in_id(c) == 0 ? mvw1_sq(b, buf_set_u64(b, 8, 4)) : (
                mvw1_sq(b, buf_set_u64(b, 16, pos + 1) + buf_set_u64(b, 64, buf_u64(b, 64) + 1))
              )
            ) : (
              mvw1_sq(b, buf_set_u64(b, 16, pos + 1))
            )
          )
        )
      )
    )
  );

/// Validates one full LF-terminated TSV row and registers its column-0 ID.
effect(mmap) fn mvw1_row_step(b:int, row_i:int) -> int =
  let pos = buf_u64(b, 16) in
  let lim = buf_u64(b, 24) in
  (buf_u64(b, 8) != 0 || pos >= lim) ? b : (
    let b0 = mvw1_sq(b, buf_set_u64(b, 56, pos) +
                        buf_set_u64(b, 64, 0) +
                        buf_set_u64(b, 72, 1) +
                        buf_set_u64(b, 88, 0)) in
    let b1 = iterate(mvw1_row_byte_step, 4096, b0) in
    buf_u64(b1, 8) != 0 ? b1 : (
      buf_u64(b1, 88) == 0 ? mvw1_sq(b1, buf_set_u64(b1, 8, 7)) : (
        let id_off = buf_u64(b1, 56) in
        let id_len = buf_u64(b1, 64) in
        let cols = buf_u64(b1, 72) in
        let min_c = buf_u64(b1, 32) in
        let max_c = buf_u64(b1, 40) in
        (id_len <= 0 || id_len >= 256) ? mvw1_sq(b1, buf_set_u64(b1, 8, 4)) : (
          (cols < min_c || cols > max_c) ? mvw1_sq(b1, buf_set_u64(b1, 8, 3)) : (
            let ins = mvw1_ht_insert(b1, id_off, id_len) in
            ins == 1 ? mvw1_sq(b1, buf_set_u64(b1, 8, 5)) : (
              ins == 2 ? mvw1_sq(b1, buf_set_u64(b1, 8, 6)) : (
                mvw1_sq(b1, buf_set_u64(b1, 0, buf_u64(b1, 0) + 1))
              )
            )
          )
        )
      )
    )
  );

/// Validates a TSV manifest slice [src_off, src_off + src_len) with column bounds.
effect(mmap) fn mvw1_verify_tsv(b:int, src_off:int, src_len:int, min_cols:int, max_cols:int) -> int =
  (src_off < 5120 || src_len < 0 || min_cols < 1 || max_cols < min_cols) ? 1 : (
    src_len == 0 ? 8 : (
      let b0 = iterate(mvw1_ht_clear_step, 256, b) in
      let b1 = mvw1_sq(b0, buf_set_u64(b0, 0, 0) +
                           buf_set_u64(b0, 8, 0) +
                           buf_set_u64(b0, 16, src_off) +
                           buf_set_u64(b0, 24, src_off + src_len) +
                           buf_set_u64(b0, 32, min_cols) +
                           buf_set_u64(b0, 40, max_cols) +
                           buf_set_u64(b0, 48, src_off)) in
      let b2 = iterate(mvw1_row_step, 256, b1) in
      let err = buf_u64(b2, 8) in
      err != 0 ? err : (buf_u64(b2, 0) == 0 ? 8 : 0)
    )
  );
