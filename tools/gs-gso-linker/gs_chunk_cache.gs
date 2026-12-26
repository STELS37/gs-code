// tools/gs-gso-linker/gs_chunk_cache.gs — Pure-GS zero-libc .o32 Chunk Cache & Incremental ELF64 Relinker
// Contour 2: <cache_dir>/obj/<ast_sha256>.o32 + <cache_dir>/obj/index.o32 sub-10 ms fast-path index.
// Full SHA-256 verification on cache miss, index/mtime/size mismatch, or `verify` mode (fail-closed).
// Zero direct recursion (iterate-only), O_NOFOLLOW=0x20000, zero libc, static ELF64 output.

import "std/sha256.gs"
import "std/slice.gs"
import "tools/gs-gso-linker/gs_chunk_cache_common.gs"


// Memory layout in 1 MB mmap arena (b):
//   0..255      : scalar scratch & loop params
//     48=mlen, 56=obj_len, 64=manifest_pos, 96=hits, 104=misses, 112=total,
//     120=err, 128=code_cursor, 136=force_verify, 144=mfv, 152=fast_ok, 160=t0
//   256..319    : sha256 h[0..7]
//   320..383    : sha256 working a..h
//   384..511    : sha256 params
//   512..1023   : sha256 w[0..63]
//   1024..1055  : sha256 raw digest (32 B)
//   1056..1119  : sha256 hex digest (64 B)
//   1120..1215  : ast digest (32 B raw @1120, 64 B hex @1152)
//   2048..2239  : stat/fstat buf (192 B; st_size@+48, mtime_sec@+88, mtime_nsec@+96)
//   2240..2255  : clock_gettime timespec (16 B)
//   2272..2335  : decimal scratch
//   2336..2431  : .o32 chunk write scratch (96 B)
//   2432..2527  : .o32 chunk readback scratch (96 B)
//   4096..4607  : cache_dir string
//   4608..5119  : obj_dir string (<cache_dir>/obj)
//   5120..5631  : manifest_path string
//   5632..6143  : out_elf string
//   6144..7167  : chunk_path scratch (<cache_dir>/obj/<64hex>.o32)
//   7168..7423  : canonical sym hash input scratch
//   7424..7935  : index_path scratch (<cache_dir>/obj/index.o32)
//   3407872..3670015 : manifest file buffer (256 KB)
//   2228224..139263 : linked ELF64 output buffer (64 KB)
//   139264..262143: sha256 padded copy scratch
//   262144..294911: index.o32 buffer (96 B header + 128 B * count, max 128 entries)



effect(mmap) fn memcpy_buf(b:int, dst:int, src:int, n:int) -> int =
  let _p = buf_copy(b + dst, b + src, n) in
  _p != 0 ? b : b;

effect(mmap) fn zero_q_step(b:int, i:int) -> int =
  let dst = bslice_get_u64_le(b, 0) in
  buf_set_u64(b, dst + (i << 3), 0) != 999999999 ? b : b;


effect(mmap) fn zero_buf(b:int, dst:int, n:int) -> int =
  n <= 0 ? b :
  (let nq = n >> 3 in
   let rem = n & 7 in
   let _p = bslice_put_u64_le_ret(b, 0, dst) in
   let b1 = _p != 999999999 ? (nq > 0 ? iterate(zero_q_step, nq, b) : b) : b in
   rem > 0 ?
     (let _p2 = bslice_put_u64_le_ret(b1, 0, dst + (nq << 3)) in
      _p2 != 999999999 ? iterate(zero_step, rem, b1) : b1) : b1);



// Fast 64-bit FNV-1a over manifest bytes for O(1) index lookup


// SHA-256









// CLI & string helpers








// Path builders


// Strict ordering on openat -> fstat -> read -> close


// Build 96-byte .o32 chunk at offset 2336



effect(mmap) fn parse_num_step(b:int, _i:int) -> int =
  let stop = bslice_get_u64_le(b, 88) in
  stop != 0 ? b : (
    let pos = bslice_get_u64_le(b, 64) in
    let mlen = bslice_get_u64_le(b, 48) in
    pos >= mlen ? (bslice_put_u64_le_ret(b, 88, 1) != 999999999 ? b : b) : (
      let ch = gb(b, 3407872 + pos) in
      (ch >= 48 && ch <= 57) ? (
        let v = bslice_get_u64_le(b, 72) * 10 + (ch - 48) in
        let _u = bslice_put_u64_le_ret(b, 72, v) + bslice_put_u64_le_ret(b, 64, pos + 1) + bslice_put_u64_le_ret(b, 80, bslice_get_u64_le(b, 80) + 1) in
        _u != 999999999 ? b : b
      ) : (bslice_put_u64_le_ret(b, 88, 1) != 999999999 ? b : b)
    )
  );

effect(mmap) fn skip_ws_step(b:int, _i:int) -> int =
  let pos = bslice_get_u64_le(b, 64) in
  let mlen = bslice_get_u64_le(b, 48) in
  pos >= mlen ? b : (
    let ch = gb(b, 3407872 + pos) in
    (ch == 32 || ch == 9 || ch == 10 || ch == 13) ? (bslice_put_u64_le_ret(b, 64, pos + 1) != 999999999 ? b : b) : b
  );

// Write one 128-byte index entry at 262144 + 96 + tot * 128




// Fast-path: validate each indexed .o32 chunk by openat+fstat (size + mtime_sec + mtime_nsec) and copy 16 B code

effect(mmap) fn emit_elf64_header(b:int, total_sz:int) -> int =
  let b1 = zero_buf(b, 2228224, 120) in
  let _e =
    sb(b1, 2228224 + 0, 127) + sb(b1, 2228224 + 1, 69) + sb(b1, 2228224 + 2, 76) + sb(b1, 2228224 + 3, 70) +
    sb(b1, 2228224 + 4, 2) + sb(b1, 2228224 + 5, 1) + sb(b1, 2228224 + 6, 1) +
    bslice_put_u16_le(b1, 2228224 + 16, 2) + bslice_put_u16_le(b1, 2228224 + 18, 62) + bslice_put_u32_le_ret(b1, 2228224 + 20, 1) +
    bslice_put_u64_le_ret(b1, 2228224 + 24, 4194424) + bslice_put_u64_le_ret(b1, 2228224 + 32, 64) +
    bslice_put_u16_le(b1, 2228224 + 52, 64) + bslice_put_u16_le(b1, 2228224 + 54, 56) + bslice_put_u16_le(b1, 2228224 + 56, 1) +
    bslice_put_u32_le_ret(b1, 2228224 + 64, 1) + bslice_put_u32_le_ret(b1, 2228224 + 68, 7) +
    bslice_put_u64_le_ret(b1, 2228224 + 72, 0) + bslice_put_u64_le_ret(b1, 2228224 + 80, 4194304) + bslice_put_u64_le_ret(b1, 2228224 + 88, 4194304) +
    bslice_put_u64_le_ret(b1, 2228224 + 96, total_sz) + bslice_put_u64_le_ret(b1, 2228224 + 104, total_sz > 131072 ? total_sz : 131072) + bslice_put_u64_le_ret(b1, 2228224 + 112, 4096) in
  _e != 999999999 ? b1 : b1;




effect(mmap, openat, fstat, mkdir, read, write, close, clock_gettime, exit) fn cmd_build(b:int, force_verify:int) -> int =
  let t0 = w24_chc_now_us(b) in
  let bt = t0 != 999999999 ? b : b in
  let _st0 = bslice_put_u64_le_ret(bt, 160, t0) + bslice_put_u64_le_ret(bt, 136, force_verify) in
  let b0 = _st0 != 999999999 ? bt : bt in
  let cdir_len = bslice_cstr_len(b0 + 4096, 480) in
  let _mk1 = sys_mkdir(b0 + 4096, 493) in
  let b1 = memcpy_buf(b0, 4608, 4096, cdir_len) in
  let _ob =
    sb(b1, 4608 + cdir_len + 0, 47) + sb(b1, 4608 + cdir_len + 1, 111) +
    sb(b1, 4608 + cdir_len + 2, 98) + sb(b1, 4608 + cdir_len + 3, 106) +
    sb(b1, 4608 + cdir_len + 4, 0) in
  let _mk2 = _ob != 999999999 ? sys_mkdir(b1 + 4608, 493) : -1 in
  let obj_len = cdir_len + 4 in
  let b1d = (_mk1 + _mk2) != 999999999 ? b1 : b1 in
  let b2 = build_index_path(b1d, obj_len) in
  let mlen = read_nofollow(b2, 5120, 3407872, 262000) in
  (_mk1 < -17 || _mk2 < -17 || mlen <= 0) ? (
    let _w = bslice_get_u64_le(b, 3400192) != 0 ? 0 : sys_write(1, "O32_CACHE_ERR=MANIFEST_IO\n", 26) in
    _w != 999999999 ? 2 : 2
  ) : (
    let mfv = fnv64_buf(b2, 3407872, mlen) in
    let _ms = bslice_put_u64_le_ret(b2, 48, mlen) + bslice_put_u64_le_ret(b2, 56, obj_len) + bslice_put_u64_le_ret(b2, 144, mfv) in
    let b3 = _ms != 999999999 ? b2 : b2 in
    let isz = force_verify != 0 ? -1 : read_nofollow(b3, 7424, 262144, 32768) in
    (isz >= 96 &&
     gb(b3, 262144) == 71 && gb(b3, 262144 + 1) == 73 &&
     gb(b3, 262144 + 2) == 51 && gb(b3, 262144 + 3) == 50 &&
     bslice_get_u32_le(b3, 262144 + 4) == 1 &&
     bslice_get_u32_le(b3, 262144 + 12) == mlen &&
     bslice_get_u64_le(b3, 262144 + 16) == mfv) ? (
      let tot = bslice_get_u32_le(b3, 262144 + 8) in
      (tot >= 0 && tot <= 128 && isz == 96 + tot * 128) ? (
        let _fo = bslice_put_u64_le_ret(b3, 152, 1) in
        let b4 = _fo != 999999999 ? iterate(fast_entry_step, tot, b3) : b3 in
        bslice_get_u64_le(b4, 152) == 1 ? (
          let cur = 127 + tot * 16 in
          let b5 = emit_pro_epi(b4, cur) in
          let wrc = write_nofollow(b5, 5632, 2228224, cur + 14, 493) in
          wrc < 0 ? (
            let _w = bslice_get_u64_le(b, 3400192) != 0 ? 0 : sys_write(1, "O32_CACHE_ERR=OUT_IO\n", 21) in
            _w != 999999999 ? 3 : 3
          ) : print_summary(b5, tot, 0, tot, 1, 262144 + 32, bslice_get_u64_le(b5, 160))
        ) : cmd_full(b4, mlen, obj_len, mfv, bslice_get_u64_le(b4, 160))
      ) : cmd_full(b3, mlen, obj_len, mfv, bslice_get_u64_le(b3, 160))
    ) : cmd_full(b3, mlen, obj_len, mfv, bslice_get_u64_le(b3, 160))
  );


// =====================================================================
// Contour 1/2 v2: Variable-length real compiled x86-64 function sections
// with deterministic symbol table + CALL/JMP rel32 relocation patcher.
// Commands: link | link-verify <cache_dir> <manifest> <out_elf>
// Arena layout above 294912 (2 MB mmap):
//   294912..299007  : sec_path scratch
//   299008..315391  : sec_raw / .o32 v2 build buffer (max 16 KB)
//   315392..331775  : .o32 v2 readback buffer (max 16 KB)
//   2097152..339967  : sym_off[0..1023] (u64)
//   2109440..348159  : sym_present[0..1023] (u64)
//   2129920..364543  : reloc_table (max 1024 * 16 B: abs_patch_off:u64, target_sym:u64)
//   2752512..495615  : index.o32r fast-path buffer (96 B hdr + 88 B*tot + linked ELF64)
//   495616..496127  : indexr_path scratch (<cache_dir>/obj/index.o32r)
// =====================================================================


effect(mmap) fn copy_tok_step(b:int, i:int) -> int =
  let pos = bslice_get_u64_le(b, 64) in
  let mlen = bslice_get_u64_le(b, 48) in
  let done = bslice_get_u64_le(b, 88) in
  (done != 0 || pos >= mlen) ? b : (
    let ch = gb(b, 3407872 + pos) in
    (ch == 32 || ch == 9 || ch == 10 || ch == 13) ? (
      bslice_put_u64_le_ret(b, 88, 1) != 999999999 ? b : b
    ) : (
      let _w = sb(b, 294912 + i, ch) + bslice_put_u64_le_ret(b, 64, pos + 1) + bslice_put_u64_le_ret(b, 80, i + 1) in
      _w != 999999999 ? b : b
    )
  );



// Build .o32 v2 chunk at 299008 (hdr 48 B + code + relocs), seal with SHA-256

// Verify .o32 v2 chunk at 315392 (size = rsz). Returns 1 if intact, 0 if tampered.




effect(mmap, openat, fstat, read, write, close) fn link_one_sym(b:int, sym_id:int, code_len:int, n_relocs:int) -> int =
  (sym_id < 0 || sym_id >= 1040 || code_len <= 0 || code_len > 15264 || n_relocs < 0 || n_relocs > 128) ? (
    bslice_put_u64_le_ret(b, 120, 44) != 999999999 ? b : b
  ) : (
    // Compute content-addressed AST key = sha256(sym_id:u32 || code_len:u32 || n_relocs:u32 || code || relocs)
    let _k = bslice_put_u32_le_ret(b, 7168, sym_id) + bslice_put_u32_le_ret(b, 7172, code_len) + bslice_put_u32_le_ret(b, 7176, n_relocs) in
    let b1 = _k != 999999999 ? b : b in
    let b2 = memcpy_buf(b1, 500000, 7168, 12) in
    let b3 = memcpy_buf(b2, 500000 + 12, 299008 + 48, code_len + n_relocs * 8) in
    let b4 = sha256_raw_hex(b3, 500000, 12 + code_len + n_relocs * 8) in
    let b5 = memcpy_buf(b4, 1152, 1056, 64) in
    let obj_len = bslice_get_u64_le(b5, 56) in
    let b6 = build_chunk_path_from(b5, obj_len, 1152) in
    let chunk_sz = 48 + code_len + n_relocs * 8 in
    let rsz = read_nofollow(b6, 6144, 315392, 16384) in
    let cur = bslice_get_u64_le(b6, 128) in
    let tot = bslice_get_u64_le(b6, 112) in
    let rt = bslice_get_u64_le(b6, 168) in
    rsz >= 0 ? (
      verify_o32v2_chunk(b6, rsz, sym_id, code_len, n_relocs) == 0 ? (
        bslice_put_u64_le_ret(b6, 120, 42) != 999999999 ? b6 : b6
      ) : (
        let b7 = memcpy_buf(b6, 2228224 + cur, 315392 + 48, code_len) in
        let _s = bslice_put_u64_le_ret(b7, 2097152 + sym_id * 8, cur) + bslice_put_u64_le_ret(b7, 2109440 + sym_id * 8, 1) + bslice_put_u64_le_ret(b7, 216, code_len) in
        let b8 = _s != 999999999 ? iterate(copy_reloc_rb_step, n_relocs, b7) : b7 in
        let b9 = record_idxr_entry(b8, tot, chunk_sz) in
        let _u = bslice_put_u64_le_ret(b9, 96, bslice_get_u64_le(b9, 96) + 1) + bslice_put_u64_le_ret(b9, 112, tot + 1) +
                 bslice_put_u64_le_ret(b9, 128, cur + code_len) + bslice_put_u64_le_ret(b9, 168, rt + n_relocs) in
        _u != 999999999 ? b9 : b9
      )
    ) : (
      let b7 = seal_o32v2_chunk(b6, sym_id, code_len, n_relocs) in
      let wrc = write_nofollow(b7, 6144, 299008, chunk_sz, 420) in
      wrc < 0 ? (bslice_put_u64_le_ret(b7, 120, 43) != 999999999 ? b7 : b7) : (
        let b8 = memcpy_buf(b7, 2228224 + cur, 299008 + 48, code_len) in
        let _s = bslice_put_u64_le_ret(b8, 2097152 + sym_id * 8, cur) + bslice_put_u64_le_ret(b8, 2109440 + sym_id * 8, 1) + bslice_put_u64_le_ret(b8, 216, code_len) in
        let b9 = _s != 999999999 ? iterate(record_reloc_step, n_relocs, b8) : b8 in
        let b10 = record_idxr_entry(b9, tot, chunk_sz) in
        let _u = bslice_put_u64_le_ret(b10, 104, bslice_get_u64_le(b10, 104) + 1) + bslice_put_u64_le_ret(b10, 112, tot + 1) +
                 bslice_put_u64_le_ret(b10, 128, cur + code_len) + bslice_put_u64_le_ret(b10, 168, rt + n_relocs) in
        _u != 999999999 ? b10 : b10
      )
    )
  );

effect(mmap, openat, fstat, read, write, close) fn gcc_link_line_step(b:int, _i:int) -> int =
  bslice_get_u64_le(b, 120) != 0 ? b : (
    let b1 = iterate(skip_ws_step, 16, b) in
    let pos = bslice_get_u64_le(b1, 64) in
    let mlen = bslice_get_u64_le(b1, 48) in
    pos >= mlen ? b1 : (
      let _p1 = bslice_put_u64_le_ret(b1, 72, 0) + bslice_put_u64_le_ret(b1, 80, 0) + bslice_put_u64_le_ret(b1, 88, 0) in
      let b2 = _p1 != 999999999 ? iterate(parse_num_step, 20, b1) : b1 in
      let _svs = bslice_put_u64_le_ret(b2, 224, bslice_get_u64_le(b2, 72)) in
      let d1 = bslice_get_u64_le(b2, 80) in
      d1 == 0 ? (bslice_put_u64_le_ret(b2, 120, 44) != 999999999 ? b2 : b2) : (
        let b3 = _svs != 999999999 ? iterate(skip_ws_step, 16, b2) : b2 in
        let b4 = read_sec_path(b3) in
        let plen = bslice_get_u64_le(b4, 184) in
        plen <= 0 ? (bslice_put_u64_le_ret(b4, 120, 44) != 999999999 ? b4 : b4) : (
          let hfd = sys_openat(0 - 100, b4 + 294912, 131072, 0) in
          let code_len = hfd >= 0 ? sys_read(hfd, b4 + 299008 + 48, 15264) : -1 in
          let _hcl = hfd >= 0 ? sys_close(hfd) : 0 in
          (_hcl != 999999999 && code_len <= 0) ? (bslice_put_u64_le_ret(b4, 120, 44) != 999999999 ? b4 : b4) : (
            let _svc = bslice_put_u64_le_ret(b4, 240, code_len) in
            let b5 = _svc != 999999999 ? iterate(skip_ws_step, 16, b4) : b4 in
            let _p2 = bslice_put_u64_le_ret(b5, 72, 0) + bslice_put_u64_le_ret(b5, 80, 0) + bslice_put_u64_le_ret(b5, 88, 0) in
            let b6 = _p2 != 999999999 ? iterate(parse_num_step, 20, b5) : b5 in
            let _svn = bslice_put_u64_le_ret(b6, 232, bslice_get_u64_le(b6, 72)) in
            let n_relocs = bslice_get_u64_le(b6, 72) in
            let d2 = bslice_get_u64_le(b6, 80) in
            d2 == 0 ? (bslice_put_u64_le_ret(b6, 120, 44) != 999999999 ? b6 : b6) : (
              let _rp = _svn + bslice_put_u64_le_ret(b6, 192, n_relocs) + bslice_put_u64_le_ret(b6, 200, 0) + bslice_put_u64_le_ret(b6, 208, 299008 + 48 + code_len) in
              let b7 = _rp != 999999999 ? iterate(parse_reloc_pair_step, 128, b6) : b6 in
              bslice_get_u64_le(b7, 120) != 0 ? b7 : link_one_sym(b7, bslice_get_u64_le(b7, 224), bslice_get_u64_le(b7, 240), bslice_get_u64_le(b7, 232))
            )
          )
        )
      )
    )
  );

// Pass 2: patch every CALL/JMP rel32 relocation



// Arena above 3276800:
//   3276800..540671 : active 64-byte hex SHA-256 keys (max 256 * 64 B)
//   589824..655359 : getdents64 buffer (64 KB)
// Scalar scratch reused:
//   264=gc_active_cnt, 272=gc_kept, 280=gc_removed, 288=gc_fd, 296=gc_pos, 304=gc_nread, 312=gc_match
// =====================================================================







// Threshold auto-GC inside cmd_link_full when misses > 0 and orphan .o32 count >= 5

effect(mmap, openat, fstat, mkdir, read, write, close, getdents64, unlinkat, clock_gettime, exit) fn gcc_cmd_link_full(b:int, mlen:int, obj_len:int, mfv:int, t0:int) -> int =
  let bz = zero_buf(b, 2109440, 8448) in
  let _init =
    bslice_put_u64_le_ret(bz, 48, mlen) + bslice_put_u64_le_ret(bz, 56, obj_len) + bslice_put_u64_le_ret(bz, 64, 0) +
    bslice_put_u64_le_ret(bz, 96, 0) + bslice_put_u64_le_ret(bz, 104, 0) + bslice_put_u64_le_ret(bz, 112, 0) +
    bslice_put_u64_le_ret(bz, 120, 0) + bslice_put_u64_le_ret(bz, 128, 182) + bslice_put_u64_le_ret(bz, 168, 1) in
  // _start: jmp +16; gs_argc:u64@0x40007a; gs_argv:u64@0x400082; save rdi/rsi; call main; exit
  let _stub0 =
    bslice_put_u64_le_ret(bz, 2228224 + 120, 4331) +
    bslice_put_u64_le_ret(bz, 2228224 + 128, 0) +
    bslice_put_u64_le_ret(bz, 2228224 + 136, -8266317273585156096) +
    bslice_put_u64_le_ret(bz, 2228224 + 144, 8801507607082181748) in
  let _stub =
    bslice_put_u64_le_ret(bz, 2228224 + 152, -9068784510417485824) +
    bslice_put_u64_le_ret(bz, 2228224 + 160, 3892330496) +
    bslice_put_u64_le_ret(bz, 2228224 + 168, -5116170475042010808) +
    bslice_put_u64_le_ret(bz, 2228224 + 176, 5561982648551) +
    bslice_put_u64_le_ret(bz, 2129920, 164) + bslice_put_u64_le_ret(bz, 2129928, 0) + _stub0 in
  let b2 = (_init + _stub) != 999999999 ? iterate(gcc_link_line_step, 1040, bz) : bz in
  let err1 = bslice_get_u64_le(b2, 120) in
  err1 != 0 ? (
    let _w = bslice_get_u64_le(b, 3400192) != 0 ? 0 : (err1 == 42 ? sys_write(1, "O32_CACHE_ERR=TAMPER\n", 21) :
                          sys_write(1, "O32_CACHE_ERR=LINK_FAIL\n", 24)) in
    _w != 999999999 ? err1 : err1
  ) : (
    let reloc_cnt = bslice_get_u64_le(b2, 168) in
    let b3 = iterate(patch_reloc_step, reloc_cnt, b2) in
    let err2 = bslice_get_u64_le(b3, 120) in
    err2 != 0 ? (
      let _w = bslice_get_u64_le(b, 3400192) != 0 ? 0 : sys_write(1, "O32_CACHE_ERR=UNRESOLVED_SYM\n", 29) in
      _w != 999999999 ? err2 : err2
    ) : (
      let total_sz = bslice_get_u64_le(b3, 128) in
      let tot = bslice_get_u64_le(b3, 112) in
      let b4 = emit_elf64_header(b3, total_sz) in
      let b5 = sha256_raw_hex(b4, 2228224, total_sz) in
      let wrc = write_nofollow(b5, 5632, 2228224, total_sz, 493) in
      wrc < 0 ? (
        let _w = bslice_get_u64_le(b, 3400192) != 0 ? 0 : sys_write(1, "O32_CACHE_ERR=OUT_IO\n", 21) in
        _w != 999999999 ? 3 : 3
      ) : (
        let _ih =
          sb(b5, 2752512 + 0, 71) + sb(b5, 2752512 + 1, 82) +
          sb(b5, 2752512 + 2, 51) + sb(b5, 2752512 + 3, 50) +
          bslice_put_u32_le_ret(b5, 2752512 + 4, 3) +
          bslice_put_u32_le_ret(b5, 2752512 + 8, tot) +
          bslice_put_u32_le_ret(b5, 2752512 + 12, mlen) +
          bslice_put_u64_le_ret(b5, 2752512 + 16, mfv) +
          bslice_put_u32_le_ret(b5, 2752512 + 24, total_sz) +
          bslice_put_u32_le_ret(b5, 2752512 + 28, reloc_cnt) in
        let b6 = _ih != 999999999 ? memcpy_buf(b5, 2752512 + 32, 1056, 64) : b5 in
        let b7 = memcpy_buf(b6, 2752512 + 96 + tot * 88, 2228224, total_sz) in
        let _iw = write_nofollow(b7, 495616, 2752512, 96 + tot * 88 + total_sz, 420) in
        let b8 = (_iw != 999999999 && bslice_get_u64_le(b7, 104) > 0 && tot <= 1040) ? auto_gc_if_needed(b7, tot) : (bslice_put_u64_le_ret(b7, 520016, 0) != 999999999 ? b7 : b7) in
        let gc_rm = bslice_get_u64_le(b8, 520016) in
        let _ps = print_link_summary(b8, bslice_get_u64_le(b8, 96), bslice_get_u64_le(b8, 104), tot, reloc_cnt, 0, 1056, t0) in
        (_ps + gc_rm) != 999999999 ? 0 : 0
      )
    )
  );





effect(mmap) fn gcc_skip_to_nl_step(b:int, _i:int) -> int =
  let pos = bslice_get_u64_le(b, 64) in
  let mlen = bslice_get_u64_le(b, 48) in
  pos >= mlen ? b : (
    gb(b, 3407872 + pos) == 10 ? (bslice_put_u64_le_ret(b, 64, pos + 1) != 999999999 ? b : b) : (
      let _u = bslice_put_u64_le_ret(b, 64, pos + 1) in
      _u != 999999999 ? b : b
    )
  );


effect(mmap) fn skip_to_nl_step2(b:int, _i:int) -> int =
  bslice_get_u64_le(b, 88) != 0 ? b : (
    let pos = bslice_get_u64_le(b, 64) in
    let mlen = bslice_get_u64_le(b, 48) in
    pos >= mlen ? (bslice_put_u64_le_ret(b, 88, 1) != 999999999 ? b : b) : (
      let ch = gb(b, 3407872 + pos) in
      let _u = bslice_put_u64_le_ret(b, 64, pos + 1) + (ch == 10 ? bslice_put_u64_le_ret(b, 88, 1) : 0) in
      _u != 999999999 ? b : b
    )
  );


effect(mmap, openat, fstat, read, close) fn gcc_hash_sec_line_step(b:int, _i:int) -> int =
  (bslice_get_u64_le(b, 120) != 0 || bslice_get_u64_le(b, 64) >= bslice_get_u64_le(b, 48)) ? b : (
    let b1 = iterate(skip_ws_step, 8, b) in
    let pos = bslice_get_u64_le(b1, 64) in
    let mlen = bslice_get_u64_le(b1, 48) in
    pos >= mlen ? b1 : (
      let _p1 = bslice_put_u64_le_ret(b1, 72, 0) + bslice_put_u64_le_ret(b1, 80, 0) + bslice_put_u64_le_ret(b1, 88, 0) in
      let b2 = _p1 != 999999999 ? iterate(parse_num_step, 8, b1) : b1 in
      let _svs = bslice_put_u64_le_ret(b2, 224, bslice_get_u64_le(b2, 72)) in
      let d1 = bslice_get_u64_le(b2, 80) in
      d1 == 0 ? (bslice_put_u64_le_ret(b2, 120, 44) != 999999999 ? b2 : b2) : (
        let b3 = _svs != 999999999 ? iterate(skip_ws_step, 4, b2) : b2 in
        let b4 = read_sec_path_fast(b3) in
        let plen = bslice_get_u64_le(b4, 184) in
        plen <= 0 ? (bslice_put_u64_le_ret(b4, 120, 44) != 999999999 ? b4 : b4) : (
          let code_len = read_nofollow(b4, 294912, 299008 + 48, 15264) in
          code_len <= 0 ? (bslice_put_u64_le_ret(b4, 120, 44) != 999999999 ? b4 : b4) : (
            let sfv = fnv64_fast_buf(b4, 299008 + 48, code_len) in
            let acc0 = bslice_get_u64_le(b4, 256) in
            let acc1 = (acc0 ^ bslice_get_u64_le(b4, 224)) * 1099511628211 in
            let acc2 = (acc1 ^ code_len) * 1099511628211 in
            let acc3 = (acc2 ^ sfv) * 1099511628211 in
            let _sa = bslice_put_u64_le_ret(b4, 256, acc3) in
            _sa != 999999999 ? skip_to_nl(b4) : b4
          )
        )
      )
    )
  );


// Fast-index v3 slab path helpers (arena >= 920000):
//   920000..920511  : slabs_man_path scratch
//   920512..986047  : slabs.o32 manifest contents (64 KB)
//   986048..986559  : current slab file path scratch
//   986560..1183167 : slab read buffer (192 KB)



effect(mmap, openat, fstat, mkdir, read, write, close, clock_gettime, exit) fn gcc_cmd_link(b:int, force_verify:int) -> int =
  let t0 = w24_chc_now_us(b) in
  let bt = t0 != 999999999 ? b : b in
  let _st0 = bslice_put_u64_le_ret(bt, 160, t0) + bslice_put_u64_le_ret(bt, 136, force_verify) in
  let b0 = _st0 != 999999999 ? bt : bt in
  let cdir_len = bslice_cstr_len(b0 + 4096, 480) in
  let _mk1 = sys_mkdir(b0 + 4096, 493) in
  let b1 = memcpy_buf(b0, 4608, 4096, cdir_len) in
  let _ob =
    sb(b1, 4608 + cdir_len + 0, 47) + sb(b1, 4608 + cdir_len + 1, 111) +
    sb(b1, 4608 + cdir_len + 2, 98) + sb(b1, 4608 + cdir_len + 3, 106) +
    sb(b1, 4608 + cdir_len + 4, 0) in
  let _mk2 = _ob != 999999999 ? sys_mkdir(b1 + 4608, 493) : -1 in
  let obj_len = cdir_len + 4 in
  let b1d = (_mk1 + _mk2) != 999999999 ? b1 : b1 in
  let b2 = build_indexr_path(b1d, obj_len) in
  let mlen = read_nofollow(b2, 5120, 3407872, 262000) in
  (_mk1 < -17 || _mk2 < -17 || mlen <= 0) ? (
    let _w = bslice_get_u64_le(b, 3400192) != 0 ? 0 : sys_write(1, "O32_CACHE_ERR=MANIFEST_IO\n", 26) in
    _w != 999999999 ? 2 : 2
  ) : (
    let mfv0 = fnv64_fast_buf(b2, 3407872, mlen) in
    let has_slabs = derive_slabs_path(b2) in
    let smlen = has_slabs == 1 ? read_nofollow(b2, 920000, 920512, 65000) : -1 in
    let b2s = smlen > 0 ? (
      let _hs0 = bslice_put_u64_le_ret(b2, 48, smlen) + bslice_put_u64_le_ret(b2, 56, obj_len) + bslice_put_u64_le_ret(b2, 64, 0) + bslice_put_u64_le_ret(b2, 120, 0) + bslice_put_u64_le_ret(b2, 256, (mfv0 ^ smlen) * 1099511628211) in
      _hs0 != 999999999 ? iterate(hash_slab_line_step, 128, b2) : b2
    ) : (
      let _hs0 = bslice_put_u64_le_ret(b2, 48, mlen) + bslice_put_u64_le_ret(b2, 56, obj_len) + bslice_put_u64_le_ret(b2, 64, 0) + bslice_put_u64_le_ret(b2, 120, 0) + bslice_put_u64_le_ret(b2, 256, mfv0) in
      _hs0 != 999999999 ? iterate(gcc_hash_sec_line_step, 1040, b2) : b2
    ) in
    let mfv = bslice_get_u64_le(b2s, 256) in
    let _ms = bslice_put_u64_le_ret(b2s, 144, mfv) in
    let b3 = _ms != 999999999 ? b2s : b2s in
    let isz = (force_verify != 0 || bslice_get_u64_le(b3, 120) != 0) ? -1 : read_nofollow(b3, 495616, 2752512, 520000) in
    (isz >= 96 &&
     gb(b3, 2752512) == 71 && gb(b3, 2752512 + 1) == 82 &&
     gb(b3, 2752512 + 2) == 51 && gb(b3, 2752512 + 3) == 50 &&
     bslice_get_u32_le(b3, 2752512 + 4) == 3 &&
     bslice_get_u32_le(b3, 2752512 + 12) == mlen &&
     bslice_get_u64_le(b3, 2752512 + 16) == mfv) ? (
      let tot = bslice_get_u32_le(b3, 2752512 + 8) in
      let total_sz = bslice_get_u32_le(b3, 2752512 + 24) in
      let reloc_cnt = bslice_get_u32_le(b3, 2752512 + 28) in
      (tot >= 0 && tot <= 1040 && total_sz > 0 && isz == 96 + tot * 88 + total_sz) ? (
        let _fo = bslice_put_u64_le_ret(b3, 152, 1) in
        let b4 = _fo != 999999999 ? iterate(fast_link_entry_step, tot, b3) : b3 in
        bslice_get_u64_le(b4, 152) == 1 ? (
          let elf_off = 2752512 + 96 + tot * 88 in
          let b4h = sha256_raw_hex(b4, elf_off, total_sz) in
          ct_eq(b4h, 2752512 + 32, 1056, 64) == 0 ? (
            let _w = bslice_get_u64_le(b, 3400192) != 0 ? 0 : sys_write(1, "O32_CACHE_ERR=TAMPER\n", 21) in
            _w != 999999999 ? 42 : 42
          ) : (
            let wrc = write_nofollow(b4h, 5632, elf_off, total_sz, 493) in
            wrc < 0 ? (
              let _w = bslice_get_u64_le(b, 3400192) != 0 ? 0 : sys_write(1, "O32_CACHE_ERR=OUT_IO\n", 21) in
              _w != 999999999 ? 3 : 3
            ) : print_link_summary(bslice_put_u64_le_ret(b4h, 520016, 0) != 999999999 ? b4h : b4h, tot, 0, tot, reloc_cnt, 1, 2752512 + 32, bslice_get_u64_le(b4h, 160))
          )
        ) : gcc_cmd_link_full(b4, mlen, obj_len, mfv, bslice_get_u64_le(b4, 160))
      ) : gcc_cmd_link_full(b3, mlen, obj_len, mfv, bslice_get_u64_le(b3, 160))
    ) : gcc_cmd_link_full(b3, mlen, obj_len, mfv, bslice_get_u64_le(b3, 160))
  );


// =====================================================================
// Orphaned .o32 Chunk Garbage Collector (gc <cache_dir> <manifest>)
effect(mmap, openat, fstat, read, close) fn gcc_gc_mark_line_step(b:int, _i:int) -> int =
  bslice_get_u64_le(b, 120) != 0 ? b : (
    let b1 = iterate(skip_ws_step, 16, b) in
    let pos = bslice_get_u64_le(b1, 64) in
    let mlen = bslice_get_u64_le(b1, 48) in
    pos >= mlen ? b1 : (
      let _p1 = bslice_put_u64_le_ret(b1, 72, 0) + bslice_put_u64_le_ret(b1, 80, 0) + bslice_put_u64_le_ret(b1, 88, 0) in
      let b2 = _p1 != 999999999 ? iterate(parse_num_step, 20, b1) : b1 in
      let _svs = bslice_put_u64_le_ret(b2, 224, bslice_get_u64_le(b2, 72)) in
      let d1 = bslice_get_u64_le(b2, 80) in
      d1 == 0 ? (bslice_put_u64_le_ret(b2, 120, 44) != 999999999 ? b2 : b2) : (
        let b3 = _svs != 999999999 ? iterate(skip_ws_step, 16, b2) : b2 in
        let b4 = read_sec_path(b3) in
        let plen = bslice_get_u64_le(b4, 184) in
        plen <= 0 ? (bslice_put_u64_le_ret(b4, 120, 44) != 999999999 ? b4 : b4) : (
          let code_len = read_nofollow(b4, 294912, 299008 + 48, 15264) in
          code_len <= 0 ? (bslice_put_u64_le_ret(b4, 120, 44) != 999999999 ? b4 : b4) : (
            let _svc = bslice_put_u64_le_ret(b4, 240, code_len) in
            let b5 = _svc != 999999999 ? iterate(skip_ws_step, 16, b4) : b4 in
            let _p2 = bslice_put_u64_le_ret(b5, 72, 0) + bslice_put_u64_le_ret(b5, 80, 0) + bslice_put_u64_le_ret(b5, 88, 0) in
            let b6 = _p2 != 999999999 ? iterate(parse_num_step, 20, b5) : b5 in
            let _svn = bslice_put_u64_le_ret(b6, 232, bslice_get_u64_le(b6, 72)) in
            let n_relocs = bslice_get_u64_le(b6, 72) in
            let d2 = bslice_get_u64_le(b6, 80) in
            d2 == 0 ? (bslice_put_u64_le_ret(b6, 120, 44) != 999999999 ? b6 : b6) : (
              let _rp = _svn + bslice_put_u64_le_ret(b6, 192, n_relocs) + bslice_put_u64_le_ret(b6, 200, 0) + bslice_put_u64_le_ret(b6, 208, 299008 + 48 + code_len) in
              let b7 = _rp != 999999999 ? iterate(parse_reloc_pair_step, 128, b6) : b6 in
              bslice_get_u64_le(b7, 120) != 0 ? b7 : (
                let sym_id = bslice_get_u64_le(b7, 224) in
                let cl = bslice_get_u64_le(b7, 240) in
                let nr = bslice_get_u64_le(b7, 232) in
                let _k = bslice_put_u32_le_ret(b7, 7168, sym_id) + bslice_put_u32_le_ret(b7, 7172, cl) + bslice_put_u32_le_ret(b7, 7176, nr) in
                let b8 = _k != 999999999 ? memcpy_buf(b7, 500000, 7168, 12) : b7 in
                let b9 = memcpy_buf(b8, 500000 + 12, 299008 + 48, cl + nr * 8) in
                let b10 = sha256_raw_hex(b9, 500000, 12 + cl + nr * 8) in
                let cnt = bslice_get_u64_le(b10, 520000) in
                cnt >= 1040 ? (bslice_put_u64_le_ret(b10, 120, 44) != 999999999 ? b10 : b10) : (
                  let b11 = memcpy_buf(b10, 3276800 + cnt * 64, 1056, 64) in
                  bslice_put_u64_le_ret(b11, 520000, cnt + 1) != 999999999 ? b11 : b11
                )
              )
            )
          )
        )
      )
    )
  );

effect(mmap, openat, fstat, read, write, close, getdents64, unlinkat, exit) fn cmd_gc(b:int) -> int =
  let cdir_len = bslice_cstr_len(b + 4096, 480) in
  let b1 = memcpy_buf(b, 4608, 4096, cdir_len) in
  let _ob =
    sb(b1, 4608 + cdir_len + 0, 47) + sb(b1, 4608 + cdir_len + 1, 111) +
    sb(b1, 4608 + cdir_len + 2, 98) + sb(b1, 4608 + cdir_len + 3, 106) +
    sb(b1, 4608 + cdir_len + 4, 0) in
  let mlen = _ob != 999999999 ? read_nofollow(b1, 5120, 3407872, 262000) : -1 in
  mlen <= 0 ? (
    let _w = sys_write(1, "O32_GC_ERR=MANIFEST_IO\n", 23) in
    _w != 999999999 ? 2 : 2
  ) : (
    let _init = bslice_put_u64_le_ret(b1, 48, mlen) + bslice_put_u64_le_ret(b1, 64, 0) + bslice_put_u64_le_ret(b1, 120, 0) +
                bslice_put_u64_le_ret(b1, 520000, 0) + bslice_put_u64_le_ret(b1, 520008, 0) + bslice_put_u64_le_ret(b1, 520016, 0) in
    let b2 = _init != 999999999 ? iterate(gcc_gc_mark_line_step, 1040, b1) : b1 in
    bslice_get_u64_le(b2, 120) != 0 ? (
      let _w = sys_write(1, "O32_GC_ERR=BAD_MANIFEST\n", 24) in
      _w != 999999999 ? 44 : 44
    ) : (
      let dfd = sys_openat(0 - 100, b2 + 4608, 65536 | 131072, 0) in
      dfd < 0 ? (
        let _w = sys_write(1, "O32_GC_ERR=OBJ_DIR\n", 19) in
        _w != 999999999 ? 3 : 3
      ) : (
        let _sd = bslice_put_u64_le_ret(b2, 520024, dfd) in
        let b3 = _sd != 999999999 ? iterate(gc_dents_batch, 16, b2) : b2 in
        let _cl = sys_close(dfd) in
        let _w0 = sys_write(1, "O32_GC active=", 14) in
        let _w1 = _w0 != 999999999 ? write_u64_dec(b3, bslice_get_u64_le(b3, 520000)) : 0 in
        let _w2 = _w1 != 999999999 ? sys_write(1, " kept=", 6) : 0 in
        let _w3 = _w2 != 999999999 ? write_u64_dec(b3, bslice_get_u64_le(b3, 520008)) : 0 in
        let _w4 = _w3 != 999999999 ? sys_write(1, " removed=", 9) : 0 in
        let _w5 = _w4 != 999999999 ? write_u64_dec(b3, bslice_get_u64_le(b3, 520016)) : 0 in
        let _w6 = _w5 != 999999999 ? sys_write(1, "\n", 1) : 0 in
        (_cl + _w6) != 999999999 ? bslice_get_u64_le(b3, 120) : 0
      )
    )
  );


// =====================================================================
// Persistent RAM-cache link server: link-serve <cache_dir> <manifest> <out_elf>
// Keeps index.o32r + (mfv, mlen, tot, total_sz, reloc_cnt) hot in RAM across requests.
// Protocol: read line from stdin ("LINK\n" -> link & reply 1 line, "QUIT\n" or EOF -> exit 0).
// Arena:
//   3400000: cached mfv (u64)
//   3400008: cached mlen (u64)
//   3400016: cached tot (u64)
//   3400024: cached total_sz (u64)
//   3400032: cached reloc_cnt (u64)
//   3400040: cached valid (u64)
//   3400048: stop flag (u64)
//   3400056: last rc (u64)
//   3400064..3400191: stdin req buffer
effect(mmap, openat, fstat, mkdir, read, write, close, getdents64, unlinkat, clock_gettime) fn serve_step(b:int, _i:int) -> int =
  bslice_get_u64_le(b, 3400048) != 0 ? b : (
    let nr = sys_read(0, b + 3400064, 64) in
    (nr <= 0 || gb(b, 3400064) == 81 || gb(b, 3400064) == 113) ? (
      bslice_put_u64_le_ret(b, 3400048, 1) != 999999999 ? b : b
    ) : (
      let t0 = w24_chc_now_us(b) in
      let _st0 = bslice_put_u64_le_ret(b, 160, t0) + bslice_put_u64_le_ret(b, 136, 0) in
      let b0 = _st0 != 999999999 ? b : b in
      let cdir_len = bslice_cstr_len(b0 + 4096, 480) in
      let obj_len = cdir_len + 4 in
      let mlen = read_nofollow(b0, 5120, 3407872, 262000) in
      mlen <= 0 ? (
        let _w = bslice_get_u64_le(b, 3400192) != 0 ? 0 : sys_write(1, "O32_CACHE_ERR=MANIFEST_IO\n", 26) in
        let _rc = bslice_put_u64_le_ret(b0, 3400056, 2) in
        (_w + _rc) != 999999999 ? b0 : b0
      ) : (
        let mfv0 = fnv64_fast_buf(b0, 3407872, mlen) in
        let has_slabs = derive_slabs_path(b0) in
        let smlen = has_slabs == 1 ? read_nofollow(b0, 920000, 920512, 65000) : -1 in
        let b2s = smlen > 0 ? (
          let _hs0 = bslice_put_u64_le_ret(b0, 48, smlen) + bslice_put_u64_le_ret(b0, 56, obj_len) + bslice_put_u64_le_ret(b0, 64, 0) + bslice_put_u64_le_ret(b0, 120, 0) + bslice_put_u64_le_ret(b0, 256, (mfv0 ^ smlen) * 1099511628211) in
          _hs0 != 999999999 ? iterate(hash_slab_line_step, 128, b0) : b0
        ) : (
          let _hs0 = bslice_put_u64_le_ret(b0, 48, mlen) + bslice_put_u64_le_ret(b0, 56, obj_len) + bslice_put_u64_le_ret(b0, 64, 0) + bslice_put_u64_le_ret(b0, 120, 0) + bslice_put_u64_le_ret(b0, 256, mfv0) in
          _hs0 != 999999999 ? iterate(gcc_hash_sec_line_step, 1040, b0) : b0
        ) in
        let mfv = bslice_get_u64_le(b2s, 256) in
        (bslice_get_u64_le(b2s, 3400040) == 1 && bslice_get_u64_le(b2s, 120) == 0 && bslice_get_u64_le(b2s, 3400008) == mlen && bslice_get_u64_le(b2s, 3400000) == mfv) ? (
          let tot = bslice_get_u64_le(b2s, 3400016) in
          let total_sz = bslice_get_u64_le(b2s, 3400024) in
          let reloc_cnt = bslice_get_u64_le(b2s, 3400032) in
          let elf_off = 2752512 + 96 + tot * 88 in
          let osz = stat_nofollow(b2s, 5632) in
          let wrc = osz == total_sz ? total_sz : write_nofollow(b2s, 5632, elf_off, total_sz, 493) in
          wrc < 0 ? (
            let _w = bslice_get_u64_le(b, 3400192) != 0 ? 0 : sys_write(1, "O32_CACHE_ERR=OUT_IO\n", 21) in
            let _rc = bslice_put_u64_le_ret(b2s, 3400056, 3) in
            (_w + _rc) != 999999999 ? b2s : b2s
          ) : (
            let _ps = print_link_summary(bslice_put_u64_le_ret(b2s, 520016, 0) != 999999999 ? b2s : b2s, tot, 0, tot, reloc_cnt, 1, 2752512 + 32, bslice_get_u64_le(b2s, 160)) in
            (_ps + bslice_put_u64_le_ret(b2s, 3400056, 0)) != 999999999 ? b2s : b2s
          )
        ) : (
          let rc = gcc_cmd_link(b2s, 0) in
          let ok = (rc == 0 &&
                    gb(b2s, 2752512) == 71 && gb(b2s, 2752512 + 1) == 82 &&
                    gb(b2s, 2752512 + 2) == 51 && gb(b2s, 2752512 + 3) == 50 &&
                    bslice_get_u32_le(b2s, 2752512 + 4) == 3) ? 1 : 0 in
          let _sv = ok == 1 ? (
            bslice_put_u64_le_ret(b2s, 3400000, bslice_get_u64_le(b2s, 2752512 + 16)) +
            bslice_put_u64_le_ret(b2s, 3400008, bslice_get_u32_le(b2s, 2752512 + 12)) +
            bslice_put_u64_le_ret(b2s, 3400016, bslice_get_u32_le(b2s, 2752512 + 8)) +
            bslice_put_u64_le_ret(b2s, 3400024, bslice_get_u32_le(b2s, 2752512 + 24)) +
            bslice_put_u64_le_ret(b2s, 3400032, bslice_get_u32_le(b2s, 2752512 + 28)) +
            bslice_put_u64_le_ret(b2s, 3400040, 1) +
            bslice_put_u64_le_ret(b2s, 3400056, 0)
          ) : (
            bslice_put_u64_le_ret(b2s, 3400040, 0) + bslice_put_u64_le_ret(b2s, 3400056, rc)
          ) in
          _sv != 999999999 ? b2s : b2s
        )
      )
    )
  );



// =====================================================================
// Framed Zero-Libc IPC Relink Bridge (link-ipc <cache_dir> <manifest> <out_elf>)
// Request  (16 B): 'G','3','I','R', version:u32=1, opcode:u32 (1=fast,2=verify,3=quit,4=ping), seq:u32
// Response (32 B): 'G','3','I','A', status:u32, seq:u32, flags:u32, total:u32, relocs:u32, relink_us:u64
// Zero dynamic allocations, fail-closed status=90 on malformed frame, status=42 on tamper.
effect(mmap, write) fn gcc_emit_ipc_ack(b:int, status:int, seq:int, flags:int, tot:int, relocs:int, elapsed_us:int) -> int =
  let _h =
    sb(b, 3400128 + 0, 71) + sb(b, 3400128 + 1, 51) +
    sb(b, 3400128 + 2, 73) + sb(b, 3400128 + 3, 65) +
    bslice_put_u32_le_ret(b, 3400128 + 4, status) +
    bslice_put_u32_le_ret(b, 3400128 + 8, seq) +
    bslice_put_u32_le_ret(b, 3400128 + 12, flags) +
    bslice_put_u32_le_ret(b, 3400128 + 16, tot) +
    bslice_put_u32_le_ret(b, 3400128 + 20, relocs) +
    bslice_put_u64_le_ret(b, 3400128 + 24, elapsed_us) in
  _h != 999999999 ? sys_write(1, b + 3400128, 32) : -1;

effect(mmap, openat, fstat, mkdir, read, write, close, getdents64, unlinkat, clock_gettime) fn gcc_ipc_step(b:int, _i:int) -> int =
  bslice_get_u64_le(b, 3400048) != 0 ? b : (
    let nr = sys_read(0, b + 3400064, 16) in
    nr == 0 ? (
      bslice_put_u64_le_ret(b, 3400048, 1) != 999999999 ? b : b
    ) : (
      let magic_ok = (nr == 16 &&
                      gb(b, 3400064 + 0) == 71 &&
                      gb(b, 3400064 + 1) == 51 &&
                      gb(b, 3400064 + 2) == 73 &&
                      gb(b, 3400064 + 3) == 82 &&
                      bslice_get_u32_le(b, 3400064 + 4) == 1) ? 1 : 0 in
      let op = magic_ok == 1 ? bslice_get_u32_le(b, 3400064 + 8) : 0 in
      let seq = magic_ok == 1 ? bslice_get_u32_le(b, 3400064 + 12) : 0 in
      (magic_ok == 0 || op < 1 || op > 4) ? (
        let _a = gcc_emit_ipc_ack(b, 90, seq, 2, 0, 0, 0) in
        let _rc = bslice_put_u64_le_ret(b, 3400056, 90) in
        (_a + _rc) != 999999999 ? b : b
      ) : (
        op == 3 ? (
          let _a = gcc_emit_ipc_ack(b, 0, seq, 0, bslice_get_u64_le(b, 3400016), bslice_get_u64_le(b, 3400032), 0) in
          let _q = bslice_put_u64_le_ret(b, 3400048, 1) + bslice_put_u64_le_ret(b, 3400056, 0) in
          (_a + _q) != 999999999 ? b : b
        ) : (
          op == 4 ? (
            let _a = gcc_emit_ipc_ack(b, 0, seq, 1, bslice_get_u64_le(b, 3400016), bslice_get_u64_le(b, 3400032), 0) in
            let _rc = bslice_put_u64_le_ret(b, 3400056, 0) in
            (_a + _rc) != 999999999 ? b : b
          ) : (
            let t0 = w24_chc_now_us(b) in
            let _st0 = bslice_put_u64_le_ret(b, 160, t0) + bslice_put_u64_le_ret(b, 136, op == 2 ? 1 : 0) in
            let b0 = _st0 != 999999999 ? b : b in
            let cdir_len = bslice_cstr_len(b0 + 4096, 480) in
            let obj_len = cdir_len + 4 in
            let mlen = read_nofollow(b0, 5120, 3407872, 262000) in
            mlen <= 0 ? (
              let _a = gcc_emit_ipc_ack(b0, 2, seq, 0, 0, 0, w24_chc_now_us(b0) - t0) in
              let _rc = bslice_put_u64_le_ret(b0, 3400056, 2) in
              (_a + _rc) != 999999999 ? b0 : b0
            ) : (
              let mfv0 = fnv64_fast_buf(b0, 3407872, mlen) in
              let has_slabs = derive_slabs_path(b0) in
              let smlen = has_slabs == 1 ? read_nofollow(b0, 920000, 920512, 65000) : -1 in
              let b2s = smlen > 0 ? (
                let _hs0 = bslice_put_u64_le_ret(b0, 48, smlen) + bslice_put_u64_le_ret(b0, 56, obj_len) + bslice_put_u64_le_ret(b0, 64, 0) + bslice_put_u64_le_ret(b0, 120, 0) + bslice_put_u64_le_ret(b0, 256, (mfv0 ^ smlen) * 1099511628211) in
                _hs0 != 999999999 ? iterate(hash_slab_line_step, 128, b0) : b0
              ) : (
                let _hs0 = bslice_put_u64_le_ret(b0, 48, mlen) + bslice_put_u64_le_ret(b0, 56, obj_len) + bslice_put_u64_le_ret(b0, 64, 0) + bslice_put_u64_le_ret(b0, 120, 0) + bslice_put_u64_le_ret(b0, 256, mfv0) in
                _hs0 != 999999999 ? iterate(gcc_hash_sec_line_step, 1040, b0) : b0
              ) in
              let mfv = bslice_get_u64_le(b2s, 256) in
              (op == 1 && bslice_get_u64_le(b2s, 3400040) == 1 && bslice_get_u64_le(b2s, 120) == 0 && bslice_get_u64_le(b2s, 3400008) == mlen && bslice_get_u64_le(b2s, 3400000) == mfv) ? (
                let tot = bslice_get_u64_le(b2s, 3400016) in
                let total_sz = bslice_get_u64_le(b2s, 3400024) in
                let reloc_cnt = bslice_get_u64_le(b2s, 3400032) in
                let elf_off = 2752512 + 96 + tot * 88 in
                let osz = stat_nofollow(b2s, 5632) in
                let wrc = osz == total_sz ? total_sz : write_nofollow(b2s, 5632, elf_off, total_sz, 493) in
                let dt = w24_chc_now_us(b2s) - t0 in
                wrc < 0 ? (
                  let _a = gcc_emit_ipc_ack(b2s, 3, seq, 0, tot, reloc_cnt, dt) in
                  let _rc = bslice_put_u64_le_ret(b2s, 3400056, 3) in
                  (_a + _rc) != 999999999 ? b2s : b2s
                ) : (
                  let _a = gcc_emit_ipc_ack(b2s, 0, seq, 1, tot, reloc_cnt, dt) in
                  let _rc = bslice_put_u64_le_ret(b2s, 3400056, 0) in
                  (_a + _rc) != 999999999 ? b2s : b2s
                )
              ) : (
                // Redirect stdout summary away from IPC channel by temporarily closing/ignoring?
                // Instead, use cmd_link with quiet flag at b+3400192!
                let _qm = bslice_put_u64_le_ret(b2s, 3400192, 1) in
                let rc = _qm != 999999999 ? gcc_cmd_link(b2s, op == 2 ? 1 : 0) : 2 in
                let _qc = bslice_put_u64_le_ret(b2s, 3400192, 0) in
                let dt = w24_chc_now_us(b2s) - t0 in
                let ok = (rc == 0 &&
                          gb(b2s, 2752512) == 71 && gb(b2s, 2752512 + 1) == 82 &&
                          gb(b2s, 2752512 + 2) == 51 && gb(b2s, 2752512 + 3) == 50 &&
                          bslice_get_u32_le(b2s, 2752512 + 4) == 3) ? 1 : 0 in
                let _sv = ok == 1 ? (
                  bslice_put_u64_le_ret(b2s, 3400000, bslice_get_u64_le(b2s, 2752512 + 16)) +
                  bslice_put_u64_le_ret(b2s, 3400008, bslice_get_u32_le(b2s, 2752512 + 12)) +
                  bslice_put_u64_le_ret(b2s, 3400016, bslice_get_u32_le(b2s, 2752512 + 8)) +
                  bslice_put_u64_le_ret(b2s, 3400024, bslice_get_u32_le(b2s, 2752512 + 24)) +
                  bslice_put_u64_le_ret(b2s, 3400032, bslice_get_u32_le(b2s, 2752512 + 28)) +
                  bslice_put_u64_le_ret(b2s, 3400040, 1) +
                  bslice_put_u64_le_ret(b2s, 3400056, 0)
                ) : (
                  bslice_put_u64_le_ret(b2s, 3400040, 0) + bslice_put_u64_le_ret(b2s, 3400056, rc)
                ) in
                let fl = rc == 42 ? 2 : 0 in
                let _a = (_qc + _sv) != 999999999 ? gcc_emit_ipc_ack(b2s, rc, seq, fl, bslice_get_u64_le(b2s, 3400016), bslice_get_u64_le(b2s, 3400032), dt) : -1 in
                _a != 999999999 ? b2s : b2s
              )
            )
          )
        )
      )
    )
  );

effect(mmap, openat, fstat, mkdir, read, write, close, getdents64, unlinkat, clock_gettime) fn gcc_cmd_link_ipc(b:int) -> int =
  let cdir_len = bslice_cstr_len(b + 4096, 480) in
  let b1 = memcpy_buf(b, 4608, 4096, cdir_len) in
  let _ob =
    sb(b1, 4608 + cdir_len + 0, 47) + sb(b1, 4608 + cdir_len + 1, 111) +
    sb(b1, 4608 + cdir_len + 2, 98) + sb(b1, 4608 + cdir_len + 3, 106) +
    sb(b1, 4608 + cdir_len + 4, 0) in
  let _init = _ob + bslice_put_u64_le_ret(b1, 3400040, 0) + bslice_put_u64_le_ret(b1, 3400048, 0) + bslice_put_u64_le_ret(b1, 3400056, 0) + bslice_put_u64_le_ret(b1, 3400192, 0) in
  let b2 = _init != 999999999 ? build_indexr_path(b1, cdir_len + 4) : b1 in
  let b3 = iterate(gcc_ipc_step, 4096, b2) in
  bslice_get_u64_le(b3, 3400056);

effect(mmap, openat, fstat, mkdir, read, write, close, getdents64, unlinkat, clock_gettime, exit) fn main() -> int =
  let b0 = sys_mmap_rw(4194304) in
  let argc = cli_argc() in
  argc == 4 ? (
    let b1 = copy_argv_z(b0, 1, 2560, 32) in
    (gb(b1, 2560) == 103 && gb(b1, 2561) == 99 && gb(b1, 2562) == 0) ? (
      let b2 = copy_argv_z(b1, 2, 4096, 480) in
      let b3 = copy_argv_z(b2, 3, 5120, 480) in
      sys_exit(cmd_gc(b3))
    ) : (
      let _w = sys_write(1, "O32_CACHE_USAGE build|verify|link|link-verify <cache_dir> <manifest> <out_elf> | gc <cache_dir> <manifest>\n", 107) in
      sys_exit(_w != 999999999 ? 2 : 2)
    )
  ) : (
    argc != 5 ? (
      let _w = sys_write(1, "O32_CACHE_USAGE build|verify|link|link-verify <cache_dir> <manifest> <out_elf> | gc <cache_dir> <manifest>\n", 107) in
      sys_exit(_w != 999999999 ? 2 : 2)
    ) : (
      let b1 = copy_argv_z(b0, 1, 2560, 32) in
      let is_b = (gb(b1, 2560) == 98 && gb(b1, 2561) == 117 && gb(b1, 2562) == 105 &&
                  gb(b1, 2563) == 108 && gb(b1, 2564) == 100 && gb(b1, 2565) == 0) ? 1 : 0 in
      let is_v = (gb(b1, 2560) == 118 && gb(b1, 2561) == 101 && gb(b1, 2562) == 114 &&
                  gb(b1, 2563) == 105 && gb(b1, 2564) == 102 && gb(b1, 2565) == 121 && gb(b1, 2566) == 0) ? 1 : 0 in
      let is_l = (gb(b1, 2560) == 108 && gb(b1, 2561) == 105 && gb(b1, 2562) == 110 &&
                  gb(b1, 2563) == 107 && gb(b1, 2564) == 0) ? 1 : 0 in
      let is_lv = (gb(b1, 2560) == 108 && gb(b1, 2561) == 105 && gb(b1, 2562) == 110 &&
                   gb(b1, 2563) == 107 && gb(b1, 2564) == 45 && gb(b1, 2565) == 118 &&
                   gb(b1, 2566) == 101 && gb(b1, 2567) == 114 && gb(b1, 2568) == 105 &&
                   gb(b1, 2569) == 102 && gb(b1, 2570) == 121 && gb(b1, 2571) == 0) ? 1 : 0 in
      let is_ls = (gb(b1, 2560) == 108 && gb(b1, 2561) == 105 && gb(b1, 2562) == 110 &&
                   gb(b1, 2563) == 107 && gb(b1, 2564) == 45 && gb(b1, 2565) == 115 &&
                   gb(b1, 2566) == 101 && gb(b1, 2567) == 114 && gb(b1, 2568) == 118 &&
                   gb(b1, 2569) == 101 && gb(b1, 2570) == 0) ? 1 : 0 in
      let is_li = (gb(b1, 2560) == 108 && gb(b1, 2561) == 105 && gb(b1, 2562) == 110 &&
                   gb(b1, 2563) == 107 && gb(b1, 2564) == 45 && gb(b1, 2565) == 105 &&
                   gb(b1, 2566) == 112 && gb(b1, 2567) == 99 && gb(b1, 2568) == 0) ? 1 : 0 in
      (is_b == 1 || is_v == 1 || is_l == 1 || is_lv == 1 || is_ls == 1 || is_li == 1) ? (
        let b2 = copy_argv_z(b1, 2, 4096, 480) in
        let b3 = copy_argv_z(b2, 3, 5120, 480) in
        let b4 = copy_argv_z(b3, 4, 5632, 480) in
        is_li == 1 ? sys_exit(gcc_cmd_link_ipc(b4)) : (is_ls == 1 ? sys_exit(cmd_link_serve(b4)) : ((is_l == 1 || is_lv == 1) ? sys_exit(gcc_cmd_link(b4, is_lv)) : sys_exit(cmd_build(b4, is_v))))
      ) : (
        let _w = sys_write(1, "O32_CACHE_ERR=BAD_CMD\n", 22) in
        sys_exit(_w != 999999999 ? 2 : 2)
      )
    )
  );
