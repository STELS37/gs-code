    let c = buf_byte(b, rd64(b, 515296) + p) in
    (c >= 48 && c <= 57) ? (
      let z0 = wr64(b, 515168, rd64(b, 515168) * 10 + (c - 48)) in
      let z1 = wr64(z0, 515160, 1) in
      wr64(z1, 515136, p + 1)
    ) : b
  );

effect(mmap)
fn step_gso_copy_hex64(b:int, i:int) -> int =
  rd64(b, 515240) != 0 ? b : (
    let c = buf_byte(b, rd64(b, 515304) + i) in
    wrk_is_lhex(c) == 1 ? (
      let z = buf_set_byte(b, rd64(b, 515312) + i, c) in
      z != 999999999 ? b : b
    ) : wr64(b, 515240, 1)
  );

// Reads ": "<hex64>"" starting at pos; copies 64 bytes to dst if valid. Returns 1/0.
effect(mmap)
fn gso_try_hex64_val(b:int, base:int, ln:int, pos:int, dst:int) -> int =
  let z0 = wr64(b, 515296, base) in
  let z1 = wr64(z0, 515144, ln) in
  let z2 = wr64(z1, 515136, pos) in
  let z3 = gso_skip_ws(z2) in
  let p1 = rd64(z3, 515136) in
  (p1 >= ln || buf_byte(z3, base + p1) != 58) ? 0 : (
    let z4 = wr64(z3, 515136, p1 + 1) in
    let z5 = gso_skip_ws(z4) in
    let p2 = rd64(z5, 515136) in
    (p2 + 66 > ln || buf_byte(z5, base + p2) != 34 || buf_byte(z5, base + p2 + 65) != 34) ? 0 : (
      let z6 = wr64(z5, 515304, base + p2 + 1) in
      let z7 = wr64(z6, 515312, dst) in
      let z8 = wr64(z7, 515240, 0) in
      let z9 = iterate(step_gso_copy_hex64, 64, z8) in
      rd64(z9, 515240) == 0 ? 1 : 0
    )
  );

// Single scan over buffer b+515296 (len 515144) tracking JSON string & brace depth.
// Extracts kind=="program-objects", depth-1 revision, depth-1 recordHash, depth-2 semanticHash.
effect(mmap)
fn step_gso_scan_meta(b:int, i:int) -> int =
  let p = rd64(b, 515136) in
  let ln = rd64(b, 515144) in
  p >= ln ? b : (
    let base = rd64(b, 515296) in
    let c = buf_byte(b, base + p) in
    let in_str = rd64(b, 515200) in
    in_str == 1 ? (
      let esc = rd64(b, 515208) in
      esc == 1 ? wr64(wr64(b, 515208, 0), 515136, p + 1) : (
        c == 92 ? wr64(wr64(b, 515208, 1), 515136, p + 1) : (
          c == 34 ? wr64(wr64(b, 515200, 0), 515136, p + 1) : wr64(b, 515136, p + 1)
        )
      )
    ) : (
      c == 123 ? wr64(wr64(b, 515192, rd64(b, 515192) + 1), 515136, p + 1) : (
        c == 125 ? wr64(wr64(b, 515192, rd64(b, 515192) - 1), 515136, p + 1) : (
          c == 34 ? (
            let dep = rd64(b, 515192) in
            // Check "kind" at depth 1
            (dep == 1 && p + 6 <= ln && gso_eq(b, base + p, 428400, 6) == 1) ? (
              let z0 = wr64(b, 515136, p + 6) in
              let z1 = gso_skip_ws(z0) in
              let p1 = rd64(z1, 515136) in
              (p1 < ln && buf_byte(z1, base + p1) == 58) ? (
                let z2 = gso_skip_ws(wr64(z1, 515136, p1 + 1)) in
                let p2 = rd64(z2, 515136) in
                (p2 + 17 <= ln && gso_eq(z2, base + p2, 428408, 17) == 1) ?
                  wr64(wr64(z2, 515152, 1), 515136, p2 + 17) : wr64(z2, 515136, p2)
              ) : z1
            ) : (
              // Check "revision" at depth 1
              (dep == 1 && p + 10 <= ln && gso_eq(b, base + p, 428432, 10) == 1) ? (
                let z0 = wr64(b, 515136, p + 10) in
                let z1 = gso_skip_ws(z0) in
                let p1 = rd64(z1, 515136) in
                (p1 < ln && buf_byte(z1, base + p1) == 58) ? (
                  let z2 = gso_skip_ws(wr64(z1, 515136, p1 + 1)) in
                  let z3 = wr64(z2, 515168, 0) in
                  iterate(step_gso_parse_dec, 20, z3)
                ) : z1
              ) : (
                // Check "recordHash" at depth 1
                (dep == 1 && p + 12 <= ln && gso_eq(b, base + p, 428448, 12) == 1) ? (
                  let ok = gso_try_hex64_val(b, base, ln, p + 12, rd64(b, 515224)) in
                  let z0 = ok == 1 ? wr64(b, 515176, 1) : b in
                  wr64(z0, 515136, p + 12)
                ) : (
                  // Check "semanticHash" at depth 2
                  (dep == 2 && p + 14 <= ln && gso_eq(b, base + p, 428464, 14) == 1) ? (
                    let ok = gso_try_hex64_val(b, base, ln, p + 14, rd64(b, 515232)) in
                    let z0 = ok == 1 ? wr64(b, 515184, 1) : b in
                    wr64(z0, 515136, p + 14)
                  ) : wr64(wr64(b, 515200, 1), 515136, p + 1)
                )
              )
            )
          ) : wr64(b, 515136, p + 1)
        )
      )
    )
  );

// Streaming scan fallback for plain JSON commits > 128 KiB (matches key tokens inside 64 KiB chunks)
effect(mmap)
fn step_gso_stream_scan(b:int, i:int) -> int =
  let p = rd64(b, 515136) in
  let ln = rd64(b, 515144) in
  p >= ln ? b : (
    let base = rd64(b, 515296) in
    let c = buf_byte(b, base + p) in
    c != 34 ? wr64(b, 515136, p + 1) : (
      (p + 6 <= ln && gso_eq(b, base + p, 428400, 6) == 1 && rd64(b, 515152) == 0) ? (
        let z0 = gso_skip_ws(wr64(b, 515136, p + 6)) in
        let p1 = rd64(z0, 515136) in
        (p1 < ln && buf_byte(z0, base + p1) == 58) ? (
          let z1 = gso_skip_ws(wr64(z0, 515136, p1 + 1)) in
          let p2 = rd64(z1, 515136) in
          (p2 + 17 <= ln && gso_eq(z1, base + p2, 428408, 17) == 1) ?
            wr64(wr64(z1, 515152, 1), 515136, p2 + 17) : wr64(z1, 515136, p + 6)
        ) : wr64(z0, 515136, p + 6)
      ) : (
        (p + 10 <= ln && gso_eq(b, base + p, 428432, 10) == 1 && rd64(b, 515160) == 0) ? (
          let z0 = gso_skip_ws(wr64(b, 515136, p + 10)) in
          let p1 = rd64(z0, 515136) in
          (p1 < ln && buf_byte(z0, base + p1) == 58) ? (
            let z1 = gso_skip_ws(wr64(z0, 515136, p1 + 1)) in
            let z2 = wr64(z1, 515168, 0) in
            iterate(step_gso_parse_dec, 20, z2)
          ) : wr64(z0, 515136, p + 10)
        ) : (
          (p + 12 <= ln && gso_eq(b, base + p, 428448, 12) == 1 && rd64(b, 515176) == 0) ? (
            let ok = gso_try_hex64_val(b, base, ln, p + 12, rd64(b, 515224)) in
            let z0 = ok == 1 ? wr64(b, 515176, 1) : b in
            wr64(z0, 515136, p + 12)
          ) : (
            (p + 14 <= ln && gso_eq(b, base + p, 428464, 14) == 1 && rd64(b, 515184) == 0) ? (
              let ok = gso_try_hex64_val(b, base, ln, p + 14, rd64(b, 515232)) in
              let z0 = ok == 1 ? wr64(b, 515184, 1) : b in
              wr64(z0, 515136, p + 14)
            ) : wr64(b, 515136, p + 1)
          )
        )
      )
    )
  );

effect(mmap, read)
fn step_gso_stream_chunks(b:int, k:int) -> int =
  rd64(b, 515080) != 0 ? b : (
    let nr = fx_read(rd64(b, 515008), b + 524288 + 256, 65280) in
    nr <= 0 ? wr64(b, 515080, 1) : (
      let tot = 256 + nr in
      let z0 = wr64(b, 515296, 524288) in
      let z1 = wr64(z0, 515144, tot) in
      let z2 = wr64(z1, 515136, 0) in
      let z3 = iterate(step_gso_stream_scan, 65536, z2) in
      copy_mem(z3, 524288, 524288 + tot - 256, 256)
    )
  );

// Reads commit `rev` from store at b+436224, handles GSJOBJ01 & plain JSON.
// Stores recordHash->rh_dst, semanticHash->sh_dst.
// Stores metadata summary in 515248(is_gsjobj), 515256(obj_count), 515264(page_size), 515272(meta_len).
// Returns 1 on success, -1 open/stat err, -2 invalid GSJOBJ01 header, -3 invalid metadata.
effect(mmap, openat, fstat, read, close)
fn gso_read_commit(b:int, rev:int, rh_dst:int, sh_dst:int) -> int =
  let pl = evj_build_commit_path(b, 436224, rev, 515920) in
  has_dotdot(b, 515920 + (pl & 0)) != 0 ? (0 - 1) : (
    let fd = fx_open_nf(b + 515920) in
    fd < 0 ? (0 - 1) : (
      let st_rc = fx_fstat(fd, b + 515328) in
      let mode = rd32(b, 515328 + 24) in
      let fsize = rd64(b, 515328 + 48) in
      (st_rc != 0 || (mode & 61440) != 32768 || fsize < 8) ? (
        let _cl = fx_close(fd) in _cl != 999999999 ? (0 - 1) : (0 - 1)
      ) : (
        let hn = fx_read(fd, b + 515520, fsize < 32 ? fsize : 32) in
        hn < 8 ? (
          let _cl = fx_close(fd) in _cl != 999999999 ? (0 - 2) : (0 - 2)
        ) : (
          // Reset parse state
          let z0 = wr64(b, 515152, 0) in
          let z1 = wr64(z0, 515160, 0) in
          let z2 = wr64(z1, 515168, 0) in
          let z3 = wr64(z2, 515176, 0) in
          let z4 = wr64(z3, 515184, 0) in
          let z5 = wr64(z4, 515192, 0) in
          let z6 = wr64(z5, 515200, 0) in
          let z7 = wr64(z6, 515208, 0) in
          let z8 = wr64(z7, 515224, rh_dst) in
          let z9 = wr64(z8, 515232, sh_dst) in
          let za = wr64(z9, 515248, 0) in
          let zb = wr64(za, 515256, 0) in
          let zc = wr64(zb, 515264, 0) in
          let zd = wr64(zc, 515272, 0) in
          // Check GSJOBJ01 magic: "GSJOBJ01" = 3544414555399148359 LE
          rd64(zd, 515520) == 3544414555399148359 ? (
            hn < 32 ? (
              let _cl = fx_close(fd) in _cl != 999999999 ? (0 - 2) : (0 - 2)
            ) : (
              let hdr_rev = rd64(zd, 515528) in
              let obj_cnt = rd32(zd, 515536) in
              let pg_sz = rd32(zd, 515540) in
              let meta_len = rd64(zd, 515544) in
              (hdr_rev != rev || obj_cnt < 1 || pg_sz < 1 || pg_sz > 64 || meta_len < 1 || meta_len > 131072) ? (
                let _cl = fx_close(fd) in _cl != 999999999 ? (0 - 2) : (0 - 2)
              ) : (
                let pages = (obj_cnt + pg_sz - 1) / pg_sz in
                let meta_off = 32 + pages * 24 in
                (meta_off > fsize || meta_len > fsize - meta_off) ? (
                  let _cl = fx_close(fd) in _cl != 999999999 ? (0 - 2) : (0 - 2)
                ) : (
                  let sk = gso_skip_bytes(zd, fd, meta_off - 32) in
                  let rdok = sk == 1 ? gso_read_exact(zd, fd, 589824, meta_len) : 0 in
                  let _cl = fx_close(fd) in
                  (rdok != 1 || _cl == 999999999) ? (0 - 2) : (
                    let zm0 = wr64(zd, 515248, 1) in
                    let zm1 = wr64(zm0, 515256, obj_cnt) in
                    let zm2 = wr64(zm1, 515264, pg_sz) in
                    let zm3 = wr64(zm2, 515272, meta_len) in
                    let zm4 = wr64(zm3, 515296, 589824) in
                    let zm5 = wr64(zm4, 515144, meta_len) in
                    let zm6 = wr64(zm5, 515136, 0) in
                    let zm7 = iterate(step_gso_scan_meta, 131072, zm6) in
                    (rd64(zm7, 515152) == 1 && rd64(zm7, 515160) == 1 && rd64(zm7, 515168) == rev &&
                     rd64(zm7, 515176) == 1 && rd64(zm7, 515184) == 1) ? 1 : (0 - 3)
                  )
                )
              )
            )
          ) : (
            // Plain JSON branch
            let _cp = copy_mem(zd, 589824, 515520, hn) in
            let rem = fsize - hn in
            fsize <= 131072 ? (
              let rdok = rem > 0 ? gso_read_exact(_cp, fd, 589824 + hn, rem) : 1 in
              let _cl = fx_close(fd) in
              (rdok != 1 || _cl == 999999999) ? (0 - 3) : (
                let zp0 = wr64(_cp, 515248, 0) in
                let zp1 = wr64(zp0, 515272, fsize) in
                let zp2 = wr64(zp1, 515296, 589824) in
                let zp3 = wr64(zp2, 515144, fsize) in
                let zp4 = wr64(zp3, 515136, 0) in
                let zp5 = iterate(step_gso_scan_meta, 131072, zp4) in
                (rd64(zp5, 515152) == 1 && rd64(zp5, 515160) == 1 && rd64(zp5, 515168) == rev &&
                 rd64(zp5, 515176) == 1 && rd64(zp5, 515184) == 1) ? 1 : (0 - 3)
              )
            ) : (
              // Large plain JSON > 128 KiB: streaming scan in 64 KiB chunks with 256-byte overlap
              let _z0 = zero_mem(_cp, 524288, 256) in
              let _z1 = copy_mem(_z0, 524288 + 256 - hn, 515520, hn) in
              let _z2 = wr64(_z1, 515008, fd) in
              let _z3 = wr64(_z2, 515080, 0) in
              let _z4 = wr64(_z3, 515272, fsize) in
              let _z5 = iterate(step_gso_stream_chunks, 256, _z4) in
              let _cl = fx_close(fd) in
              (_cl != 999999999 &&
               rd64(_z5, 515152) == 1 && rd64(_z5, 515160) == 1 && rd64(_z5, 515168) == rev &&
               rd64(_z5, 515176) == 1 && rd64(_z5, 515184) == 1) ? 1 : (0 - 3)
            )
          )
        )
      )
    )
  );

// Parse request JSON "anchor" fields (revision, semanticHash, recordHash, genesis)
// Uses 518280(rev), 518040(sh), 518120(rh), 518200(gen), and flags 515160, 515184, 515176, 515152.
effect(mmap)
fn step_gso_parse_req_anc(b:int, i:int) -> int =
  let p = rd64(b, 515136) in
  let ln = rd64(b, 515144) in
  p >= ln ? b : (
    let base = rd64(b, 515296) in
    let c = buf_byte(b, base + p) in
    c != 34 ? wr64(b, 515136, p + 1) : (
      (p + 10 <= ln && gso_eq(b, base + p, 428432, 10) == 1) ? (
        let z0 = gso_skip_ws(wr64(b, 515136, p + 10)) in
        let p1 = rd64(z0, 515136) in
        (p1 < ln && buf_byte(z0, base + p1) == 58) ? (
          let z1 = gso_skip_ws(wr64(z0, 515136, p1 + 1)) in
          let z2 = wr64(z1, 515168, 0) in
          let z3 = iterate(step_gso_parse_dec, 20, z2) in
          wr64(z3, 518280, rd64(z3, 515168))
        ) : wr64(z0, 515136, p + 10)
      ) : (
        (p + 14 <= ln && gso_eq(b, base + p, 428464, 14) == 1) ? (
          let ok = gso_try_hex64_val(b, base, ln, p + 14, 518040) in
          wr64(ok == 1 ? wr64(b, 515184, 1) : b, 515136, p + 14)
        ) : (
          (p + 12 <= ln && gso_eq(b, base + p, 428448, 12) == 1) ? (
            let ok = gso_try_hex64_val(b, base, ln, p + 12, 518120) in
            wr64(ok == 1 ? wr64(b, 515176, 1) : b, 515136, p + 12)
          ) : (
            (p + 9 <= ln && gso_eq(b, base + p, 428480, 9) == 1) ? (
              let ok = gso_try_hex64_val(b, base, ln, p + 9, 518200) in
              wr64(ok == 1 ? wr64(b, 515152, 1) : b, 515136, p + 9)
            ) : wr64(b, 515136, p + 1)
          )
        )
      )
    )
  );

effect(mmap)
fn gso_verify_req_anchor(b:int, req_len:int, head_rev:int) -> int =
  let z0 = wr64(b, 515152, 0) in
  let z1 = wr64(z0, 515160, 0) in
  let z2 = wr64(z1, 515168, 0) in
  let z3 = wr64(z2, 515176, 0) in
  let z4 = wr64(z3, 515184, 0) in
  let z5 = wr64(z4, 515296, 0) in
  let z6 = wr64(z5, 515144, req_len) in
  let z7 = wr64(z6, 515136, 0) in
  let z8 = iterate(step_gso_parse_req_anc, 4096, z7) in
  (rd64(z8, 515160) == 1 && rd64(z8, 515184) == 1 &&
   rd64(z8, 515176) == 1 && rd64(z8, 515152) == 1 &&
   rd64(z8, 518280) == head_rev &&
   wrk_bytes_eq(z8, 518040, 515600, 64) == 1 &&
   wrk_bytes_eq(z8, 518120, 515680, 64) == 1 &&
   wrk_bytes_eq(z8, 518200, 515760, 64) == 1) ? 1 : 0;

// Loads genesis (rev 0) and head (max_rev) anchors into 515760(gen_rh), 515680(head_rh), 515600(head_sh).
// Returns head_rev >= 0 on success, -1 empty commits, -2/-3 corrupt record.
effect(mmap, openat, fstat, read, close)
fn gso_load_live_anchor(b:int) -> int =
  let head_rev = gso_scan_head_rev(b) in
  head_rev < 0 ? (0 - 1) : (
    let grc = gso_read_commit(b, 0, 515760, 515840) in
    grc != 1 ? grc : (
      head_rev == 0 ? (
        let z0 = copy_mem(b, 515680, 515760, 64) in
        let z1 = copy_mem(z0, 515600, 515840, 64) in
        z1 != 999999999 ? 0 : (0 - 1)
      ) : (
        let hrc = gso_read_commit(b, head_rev, 515680, 515600) in
        hrc != 1 ? hrc : head_rev
      )
    )
  );

effect(mmap, write)
fn gso_emit_anchored(b:int, head_rev:int) -> int =
  let z0 = gso_wr_reset(b) in
  let z1 = gso_wr_bytes(z0, 428032, 56) in
  let z2 = gso_wr_u64(z1, head_rev) in
  let z3 = gso_wr_bytes(z2, 428096, 23) in
  let z4 = gso_wr_bytes(z3, 515600, 64) in
  let z5 = gso_wr_bytes(z4, 428120, 22) in
  let z6 = gso_wr_bytes(z5, 515680, 64) in
  let z7 = gso_wr_bytes(z6, 428144, 19) in
  let z8 = gso_wr_bytes(z7, 515760, 64) in
  let z9 = gso_wr_bytes(z8, 428168, 8) in
  put_s(z9, 720896, rd64(z9, 515288));

effect(mmap, write)
fn gso_emit_inspected(b:int, head_rev:int) -> int =
  let is_p = rd64(b, 515248) in
  let z0 = gso_wr_reset(b) in
  let z1 = gso_wr_bytes(z0, 428184, 40) in
  let z2 = is_p == 1 ? gso_wr_bytes(z1, 428376, 8) : gso_wr_bytes(z1, 428392, 4) in
  let z3 = gso_wr_bytes(z2, 428232, 33) in
  let z4 = gso_wr_u64(z3, head_rev) in
  let z5 = gso_wr_bytes(z4, 428096, 23) in
  let z6 = gso_wr_bytes(z5, 515600, 64) in
  let z7 = gso_wr_bytes(z6, 428120, 22) in
  let z8 = gso_wr_bytes(z7, 515680, 64) in
  let z9 = gso_wr_bytes(z8, 428144, 19) in
  let za = gso_wr_bytes(z9, 515760, 64) in
  let zb = gso_wr_bytes(za, 428272, 24) in
  let zc = gso_wr_u64(zb, rd64(zb, 515256)) in
  let zd = gso_wr_bytes(zc, 428304, 16) in
  let ze = gso_wr_u64(zd, rd64(zd, 515264)) in
  let zf = gso_wr_bytes(ze, 428328, 22) in
  let zg = gso_wr_u64(zf, rd64(zf, 515272)) in
  let zh = gso_wr_bytes(zg, 428352, 23) in
  put_s(zh, 720896, rd64(zh, 515288));

effect(mmap, openat, fstat, read, write, close)
fn wrk_cmd_inspect_live(b:int, req_len:int) -> int =
  let head_rev = gso_load_live_anchor(b) in
  head_rev < 0 ? (
    put_e(b, 428568, 37) != 999999999 ? 1 : 1
  ) : (
    gso_verify_req_anchor(b, req_len, head_rev) != 1 ? (
      put_e(b, 428496, 64) != 999999999 ? 1 : 1
    ) : (
      let o = gso_emit_inspected(b, head_rev) in
      o != 999999999 ? 0 : 1
    )
  );

// Shared pure-GS zero-libc FIPS 180-4 SHA-256 helper (extracted from scripts/pure-gs/gs_release_seal.gs).
// Does NOT touch src/selfhost/sha256.gs.
// Context layout at `c` (1024 B):
//   c +   0 ..  31 : H[0..7] (big-endian u32)
//   c +  32 ..  95 : block[64]
//   c +  96 .. 103 : total_bits (le u64)
//   c + 104 .. 111 : blen (le u64)
//   c + 128 .. 159 : working vars a..h
//   c + 240 .. 303 : hex64 ASCII digest output
//   c + 320 .. 575 : K[0..63]
//   c + 640 .. 895 : W[0..63]

fn s256_m32(x:int) -> int = x & 4294967295;
fn s256_rotr32(x:int, n:int) -> int = s256_m32((s256_m32(x) >> n) | (s256_m32(x) << (32 - n)));
fn s256_hex_nib(v:int) -> int = (v & 15) < 10 ? 48 + (v & 15) : 87 + (v & 15);

effect(mmap)
fn s256_get_u32(b:int, o:int) -> int =
  (buf_byte(b, o) << 24) | (buf_byte(b, o + 1) << 16) | (buf_byte(b, o + 2) << 8) | buf_byte(b, o + 3);

effect(mmap)
fn s256_set_u32(b:int, o:int, v:int) -> int =
  let u = s256_m32(v) in
  let _0 = buf_set_byte(b, o, (u >> 24) & 255) in
  let _1 = buf_set_byte(b, o + 1, (u >> 16) & 255) in
  let _2 = buf_set_byte(b, o + 2, (u >> 8) & 255) in
  let _3 = buf_set_byte(b, o + 3, u & 255) in
  (_0 + _1 + _2 + _3) & 0;

effect(mmap)
fn rd_u16_le(b:int, o:int) -> int = buf_byte(b, o) | (buf_byte(b, o + 1) << 8);

effect(mmap)
fn rd_u32_le(b:int, o:int) -> int =
  buf_byte(b, o) | (buf_byte(b, o + 1) << 8) | (buf_byte(b, o + 2) << 16) | (buf_byte(b, o + 3) << 24);

effect(mmap)
fn rd_u64_le(b:int, o:int) -> int = rd_u32_le(b, o) | (rd_u32_le(b, o + 4) << 32);

effect(mmap)
fn wr_u64_le(b:int, o:int, v:int) -> int =
  let _0 = buf_set_byte(b, o, v & 255) in
  let _1 = buf_set_byte(b, o + 1, (v >> 8) & 255) in
  let _2 = buf_set_byte(b, o + 2, (v >> 16) & 255) in
  let _3 = buf_set_byte(b, o + 3, (v >> 24) & 255) in
  let _4 = buf_set_byte(b, o + 4, (v >> 32) & 255) in
  let _5 = buf_set_byte(b, o + 5, (v >> 40) & 255) in
  let _6 = buf_set_byte(b, o + 6, (v >> 48) & 255) in
  let _7 = buf_set_byte(b, o + 7, (v >> 56) & 255) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7) & 0;

// ---- FIPS 180-4 SHA-256 ----
effect(mmap)
fn s256_init_k0(c:int) -> int =
  let _0 = s256_set_u32(c, 320, 1116352408) in let _1 = s256_set_u32(c, 324, 1899447441) in
  let _2 = s256_set_u32(c, 328, 3049323471) in let _3 = s256_set_u32(c, 332, 3921009573) in
  let _4 = s256_set_u32(c, 336, 961987163) in let _5 = s256_set_u32(c, 340, 1508970993) in
  let _6 = s256_set_u32(c, 344, 2453635748) in let _7 = s256_set_u32(c, 348, 2870763221) in
  (_0+_1+_2+_3+_4+_5+_6+_7) & 0;

effect(mmap)
fn s256_init_k1(c:int) -> int =
  let _0 = s256_set_u32(c, 352, 3624381080) in let _1 = s256_set_u32(c, 356, 310598401) in
  let _2 = s256_set_u32(c, 360, 607225278) in let _3 = s256_set_u32(c, 364, 1426881987) in
  let _4 = s256_set_u32(c, 368, 1925078388) in let _5 = s256_set_u32(c, 372, 2162078206) in
  let _6 = s256_set_u32(c, 376, 2614888103) in let _7 = s256_set_u32(c, 380, 3248222580) in
  (_0+_1+_2+_3+_4+_5+_6+_7) & 0;

effect(mmap)
fn s256_init_k2(c:int) -> int =
  let _0 = s256_set_u32(c, 384, 3835390401) in let _1 = s256_set_u32(c, 388, 4022224774) in
  let _2 = s256_set_u32(c, 392, 264347078) in let _3 = s256_set_u32(c, 396, 604807628) in
  let _4 = s256_set_u32(c, 400, 770255983) in let _5 = s256_set_u32(c, 404, 1249150122) in
  let _6 = s256_set_u32(c, 408, 1555081692) in let _7 = s256_set_u32(c, 412, 1996064986) in
  (_0+_1+_2+_3+_4+_5+_6+_7) & 0;

effect(mmap)
fn s256_init_k3(c:int) -> int =
  let _0 = s256_set_u32(c, 416, 2554220882) in let _1 = s256_set_u32(c, 420, 2821834349) in
  let _2 = s256_set_u32(c, 424, 2952996808) in let _3 = s256_set_u32(c, 428, 3210313671) in
  let _4 = s256_set_u32(c, 432, 3336571891) in let _5 = s256_set_u32(c, 436, 3584528711) in
  let _6 = s256_set_u32(c, 440, 113926993) in let _7 = s256_set_u32(c, 444, 338241895) in
  (_0+_1+_2+_3+_4+_5+_6+_7) & 0;

effect(mmap)
fn s256_init_k4(c:int) -> int =
  let _0 = s256_set_u32(c, 448, 666307205) in let _1 = s256_set_u32(c, 452, 773529912) in
  let _2 = s256_set_u32(c, 456, 1294757372) in let _3 = s256_set_u32(c, 460, 1396182291) in
  let _4 = s256_set_u32(c, 464, 1695183700) in let _5 = s256_set_u32(c, 468, 1986661051) in
  let _6 = s256_set_u32(c, 472, 2177026350) in let _7 = s256_set_u32(c, 476, 2456956037) in
  (_0+_1+_2+_3+_4+_5+_6+_7) & 0;

effect(mmap)
fn s256_init_k5(c:int) -> int =
  let _0 = s256_set_u32(c, 480, 2730485921) in let _1 = s256_set_u32(c, 484, 2820302411) in
  let _2 = s256_set_u32(c, 488, 3259730800) in let _3 = s256_set_u32(c, 492, 3345764771) in
  let _4 = s256_set_u32(c, 496, 3516065817) in let _5 = s256_set_u32(c, 500, 3600352804) in
  let _6 = s256_set_u32(c, 504, 4094571909) in let _7 = s256_set_u32(c, 508, 275423344) in
  (_0+_1+_2+_3+_4+_5+_6+_7) & 0;

effect(mmap)
fn s256_init_k6(c:int) -> int =
  let _0 = s256_set_u32(c, 512, 430227734) in let _1 = s256_set_u32(c, 516, 506948616) in
  let _2 = s256_set_u32(c, 520, 659060556) in let _3 = s256_set_u32(c, 524, 883997877) in
  let _4 = s256_set_u32(c, 528, 958139571) in let _5 = s256_set_u32(c, 532, 1322822218) in
  let _6 = s256_set_u32(c, 536, 1537002063) in let _7 = s256_set_u32(c, 540, 1747873779) in
  (_0+_1+_2+_3+_4+_5+_6+_7) & 0;

effect(mmap)
fn s256_init_k7(c:int) -> int =
  let _0 = s256_set_u32(c, 544, 1955562222) in let _1 = s256_set_u32(c, 548, 2024104815) in
  let _2 = s256_set_u32(c, 552, 2227730452) in let _3 = s256_set_u32(c, 556, 2361852424) in
  let _4 = s256_set_u32(c, 560, 2428436474) in let _5 = s256_set_u32(c, 564, 2756734187) in
  let _6 = s256_set_u32(c, 568, 3204031479) in let _7 = s256_set_u32(c, 572, 3329325298) in
  (_0+_1+_2+_3+_4+_5+_6+_7) & 0;

effect(mmap)
fn s256_init(c:int) -> int =
  let _k0 = s256_init_k0(c) in let _k1 = s256_init_k1(c) in
  let _k2 = s256_init_k2(c) in let _k3 = s256_init_k3(c) in
  let _k4 = s256_init_k4(c) in let _k5 = s256_init_k5(c) in
  let _k6 = s256_init_k6(c) in let _k7 = s256_init_k7(c) in
  let _h0 = s256_set_u32(c, 0, 1779033703) in let _h1 = s256_set_u32(c, 4, 3144134277) in
  let _h2 = s256_set_u32(c, 8, 1013904242) in let _h3 = s256_set_u32(c, 12, 2773480762) in
  let _h4 = s256_set_u32(c, 16, 1359893119) in let _h5 = s256_set_u32(c, 20, 2600822924) in
  let _h6 = s256_set_u32(c, 24, 528734635) in let _h7 = s256_set_u32(c, 28, 1541459225) in
  let _tl = wr_u64_le(c, 96, 0) in
  let _bl = wr_u64_le(c, 104, 0) in
  (_k0+_k1+_k2+_k3+_k4+_k5+_k6+_k7+_h0+_h1+_h2+_h3+_h4+_h5+_h6+_h7+_tl+_bl) & 0;

effect(mmap)
fn s256_load_w_step(acc:int, i:int, c:int) -> int =
  let w = s256_get_u32(c, 32 + i * 4) in
  let _s = s256_set_u32(c, 640 + i * 4, w) in
  acc + (_s & 0);

effect(mmap)
fn s256_exp_w_step(acc:int, i:int, c:int) -> int =
  let idx = i + 16 in
  let w15 = s256_get_u32(c, 640 + (idx - 15) * 4) in
  let w2 = s256_get_u32(c, 640 + (idx - 2) * 4) in
  let s0 = s256_rotr32(w15, 7) ^ s256_rotr32(w15, 18) ^ (w15 >> 3) in
  let s1 = s256_rotr32(w2, 17) ^ s256_rotr32(w2, 19) ^ (w2 >> 10) in
  let w16 = s256_get_u32(c, 640 + (idx - 16) * 4) in
  let w7 = s256_get_u32(c, 640 + (idx - 7) * 4) in
  let _s = s256_set_u32(c, 640 + idx * 4, s256_m32(w16 + s0 + w7 + s1)) in
  acc + (_s & 0);

effect(mmap)
fn s256_round_step(acc:int, i:int, c:int) -> int =
  let a = s256_get_u32(c, 128) in let b = s256_get_u32(c, 132) in
  let cv = s256_get_u32(c, 136) in let d = s256_get_u32(c, 140) in
  let e = s256_get_u32(c, 144) in let f = s256_get_u32(c, 148) in
  let g = s256_get_u32(c, 152) in let h = s256_get_u32(c, 156) in
  let S1 = s256_rotr32(e, 6) ^ s256_rotr32(e, 11) ^ s256_rotr32(e, 25) in
  let ch = (e & f) ^ (s256_m32(0 - 1 - e) & g) in
  let t1 = s256_m32(h + S1 + ch + s256_get_u32(c, 320 + i * 4) + s256_get_u32(c, 640 + i * 4)) in
  let S0 = s256_rotr32(a, 2) ^ s256_rotr32(a, 13) ^ s256_rotr32(a, 22) in
  let maj = (a & b) ^ (a & cv) ^ (b & cv) in
  let t2 = s256_m32(S0 + maj) in
  let _0 = s256_set_u32(c, 156, g) in let _1 = s256_set_u32(c, 152, f) in
  let _2 = s256_set_u32(c, 148, e) in let _3 = s256_set_u32(c, 144, s256_m32(d + t1)) in
  let _4 = s256_set_u32(c, 140, cv) in let _5 = s256_set_u32(c, 136, b) in
  let _6 = s256_set_u32(c, 132, a) in let _7 = s256_set_u32(c, 128, s256_m32(t1 + t2)) in
  acc + ((_0+_1+_2+_3+_4+_5+_6+_7) & 0);

effect(mmap)
fn s256_compress(c:int) -> int =
  let _l = iterate(s256_load_w_step, 16, 0, c) in
  let _e = iterate(s256_exp_w_step, 48, 0, c + (_l & 0)) in
  let c1 = c + ((_l + _e) & 0) in
  let _0 = s256_set_u32(c1, 128, s256_get_u32(c1, 0)) in
  let _1 = s256_set_u32(c1, 132, s256_get_u32(c1, 4)) in
  let _2 = s256_set_u32(c1, 136, s256_get_u32(c1, 8)) in
  let _3 = s256_set_u32(c1, 140, s256_get_u32(c1, 12)) in
  let _4 = s256_set_u32(c1, 144, s256_get_u32(c1, 16)) in
  let _5 = s256_set_u32(c1, 148, s256_get_u32(c1, 20)) in
  let _6 = s256_set_u32(c1, 152, s256_get_u32(c1, 24)) in
  let _7 = s256_set_u32(c1, 156, s256_get_u32(c1, 28)) in
  let _r = iterate(s256_round_step, 64, 0, c1 + ((_0+_1+_2+_3+_4+_5+_6+_7) & 0)) in
  let c2 = c1 + (_r & 0) in
  let _a0 = s256_set_u32(c2, 0, s256_m32(s256_get_u32(c2, 0) + s256_get_u32(c2, 128))) in
  let _a1 = s256_set_u32(c2, 4, s256_m32(s256_get_u32(c2, 4) + s256_get_u32(c2, 132))) in
  let _a2 = s256_set_u32(c2, 8, s256_m32(s256_get_u32(c2, 8) + s256_get_u32(c2, 136))) in
  let _a3 = s256_set_u32(c2, 12, s256_m32(s256_get_u32(c2, 12) + s256_get_u32(c2, 140))) in
  let _a4 = s256_set_u32(c2, 16, s256_m32(s256_get_u32(c2, 16) + s256_get_u32(c2, 144))) in
  let _a5 = s256_set_u32(c2, 20, s256_m32(s256_get_u32(c2, 20) + s256_get_u32(c2, 148))) in
  let _a6 = s256_set_u32(c2, 24, s256_m32(s256_get_u32(c2, 24) + s256_get_u32(c2, 152))) in
  let _a7 = s256_set_u32(c2, 28, s256_m32(s256_get_u32(c2, 28) + s256_get_u32(c2, 156))) in
  (_a0+_a1+_a2+_a3+_a4+_a5+_a6+_a7) & 0;

effect(mmap)
fn s256_feed_step(acc:int, i:int, c:int) -> int =
  let src = acc & 281474976710655 in
  let bl = rd_u64_le(c, 104) in
  let _b = buf_set_byte(c, 32 + bl, buf_byte(src, i)) in
  let nbl = bl + 1 in
  nbl == 64 ?
    (let _cm = s256_compress(c + (_b & 0)) in
     let _wb = wr_u64_le(c + (_cm & 0), 104, 0) in
     src + (_wb & 0)) :
    (let _wb = wr_u64_le(c + (_b & 0), 104, nbl) in
     src + (_wb & 0));

effect(mmap)
fn s256_update(c:int, src:int, n:int) -> int =
  let tl = rd_u64_le(c, 96) + n * 8 in
  let _wt = wr_u64_le(c, 96, tl) in
  let _f = n > 0 ? iterate(s256_feed_step, n, src, c + (_wt & 0)) : 0 in
  (_wt + _f) & 0;

effect(mmap)
fn s256_load_w_ptr_step(acc:int, i:int, c:int) -> int =
  let ptr = rd_u64_le(c, 920) in
  let w = s256_get_u32(ptr, i * 4) in
  let _s = s256_set_u32(c, 640 + i * 4, w) in
  acc + (_s & 0);

effect(mmap)
fn s256_compress_ptr(c:int, ptr:int) -> int =
  let _wp = wr_u64_le(c, 920, ptr) in
  let _l = iterate(s256_load_w_ptr_step, 16, 0, c + (_wp & 0)) in
  let _e = iterate(s256_exp_w_step, 48, 0, c + (_l & 0)) in
  let c1 = c + ((_wp + _l + _e) & 0) in
  let _0 = s256_set_u32(c1, 128, s256_get_u32(c1, 0)) in
  let _1 = s256_set_u32(c1, 132, s256_get_u32(c1, 4)) in
  let _2 = s256_set_u32(c1, 136, s256_get_u32(c1, 8)) in
  let _3 = s256_set_u32(c1, 140, s256_get_u32(c1, 12)) in
  let _4 = s256_set_u32(c1, 144, s256_get_u32(c1, 16)) in
  let _5 = s256_set_u32(c1, 148, s256_get_u32(c1, 20)) in
  let _6 = s256_set_u32(c1, 152, s256_get_u32(c1, 24)) in
  let _7 = s256_set_u32(c1, 156, s256_get_u32(c1, 28)) in
  let _r = iterate(s256_round_step, 64, 0, c1 + ((_0+_1+_2+_3+_4+_5+_6+_7) & 0)) in
  let c2 = c1 + (_r & 0) in
  let _a0 = s256_set_u32(c2, 0, s256_m32(s256_get_u32(c2, 0) + s256_get_u32(c2, 128))) in
  let _a1 = s256_set_u32(c2, 4, s256_m32(s256_get_u32(c2, 4) + s256_get_u32(c2, 132))) in
  let _a2 = s256_set_u32(c2, 8, s256_m32(s256_get_u32(c2, 8) + s256_get_u32(c2, 136))) in
  let _a3 = s256_set_u32(c2, 12, s256_m32(s256_get_u32(c2, 12) + s256_get_u32(c2, 140))) in
  let _a4 = s256_set_u32(c2, 16, s256_m32(s256_get_u32(c2, 16) + s256_get_u32(c2, 144))) in
  let _a5 = s256_set_u32(c2, 20, s256_m32(s256_get_u32(c2, 20) + s256_get_u32(c2, 148))) in
  let _a6 = s256_set_u32(c2, 24, s256_m32(s256_get_u32(c2, 24) + s256_get_u32(c2, 152))) in
  let _a7 = s256_set_u32(c2, 28, s256_m32(s256_get_u32(c2, 28) + s256_get_u32(c2, 156))) in
  (_a0+_a1+_a2+_a3+_a4+_a5+_a6+_a7) & 0;

effect(mmap)
fn s256_blk_s(buf:int, blk_i:int, c:int) -> int =
  let _cm = s256_compress_ptr(c, buf + (blk_i << 6)) in
  buf + (_cm & 0);

effect(mmap)
fn sha256_feed_fast(ctx:int, ptr:int, n:int) -> int =
  n <= 0 ? 0 :
  (rd_u64_le(ctx, 104) == 0 && n >= 64) ?
    (let nblk = n >> 6 in
     let _b = iterate(s256_blk_s, nblk, ptr, ctx) in
     let _wt = wr_u64_le(ctx + (_b & 0), 96, rd_u64_le(ctx, 96) + (nblk << 9)) in
     let tail = n & 63 in
     tail > 0 ? s256_update(ctx + (_wt & 0), ptr + (nblk << 6), tail) : (_wt & 0)) :
    s256_update(ctx, ptr, n);

effect(mmap)
fn s256_zero_pad_step(acc:int, i:int, c:int) -> int =
  let bl = rd_u64_le(c, 104) in
  let _b = buf_set_byte(c, 32 + bl + i, 0) in
  acc + (_b & 0);

effect(mmap)
fn s256_hex_step(acc:int, i:int, c:int) -> int =
  let v = buf_byte(c, i) in
  let _0 = buf_set_byte(c, 240 + i * 2, s256_hex_nib(v >> 4)) in
  let _1 = buf_set_byte(c, 240 + i * 2 + 1, s256_hex_nib(v)) in
  acc + ((_0 + _1) & 0);

effect(mmap)
fn s256_final_hex(c:int) -> int =
  let bits = rd_u64_le(c, 96) in
  let bl0 = rd_u64_le(c, 104) in
  let _p1 = buf_set_byte(c, 32 + bl0, 128) in
  let bl1 = bl0 + 1 in
  let c1 = c + (_p1 & 0) in
  let _wb1 = wr_u64_le(c1, 104, bl1) in
  let c2 = bl1 > 56 ?
    (let _z = (64 - bl1) > 0 ? iterate(s256_zero_pad_step, 64 - bl1, 0, c1 + (_wb1 & 0)) : 0 in
     let _cm = s256_compress(c1 + (_z & 0)) in
     let _w0 = wr_u64_le(c1 + (_cm & 0), 104, 0) in
     c1 + (_w0 & 0)) :
    (c1 + (_wb1 & 0)) in
  let bl2 = rd_u64_le(c2, 104) in
  let _z2 = (56 - bl2) > 0 ? iterate(s256_zero_pad_step, 56 - bl2, 0, c2) : 0 in
  let c3 = c2 + (_z2 & 0) in
  let _t0 = s256_set_u32(c3, 88, (bits >> 32) & 4294967295) in
  let _t1 = s256_set_u32(c3, 92, bits & 4294967295) in
  let _cm = s256_compress(c3 + ((_t0 + _t1) & 0)) in
  let _hx = iterate(s256_hex_step, 32, 0, c3 + (_cm & 0)) in
  (_hx + _cm) & 0;

effect(mmap)
fn init_prp_pool_0(b:int) -> int =
  let w0 = wr64(b, 429056, 7022078772697526319) in
  let w1 = wr64(w0, 429064, 29548) in
  let w2 = wr64(w1, 429072, 7022078772697526319) in
  let w3 = wr64(w2, 429080, 3346294868894774124) in
  let w4 = wr64(w3, 429088, 0) in
  let w5 = wr64(w4, 429096, 7022078772697526319) in
  let w6 = wr64(w5, 429104, 3109740) in
  let w7 = wr64(w6, 429112, 474316237358) in
  let w8 = wr64(w7, 429120, 4189021028785791611) in
  let w9 = wr64(w8, 429128, 8246140857220036386) in
  let w10 = wr64(w9, 429136, 3180223452681302127) in
  let w11 = wr64(w10, 429144, 2482456962322952994) in
  let w12 = wr64(w11, 429152, 8317990660740227642) in
  let w13 = wr64(w12, 429160, 7953752912891634789) in
  let w14 = wr64(w13, 429168, 4189020869821362020) in
  let w15 = wr64(w14, 429176, 34) in
  let w16 = wr64(w15, 429184, 8027775661515090978) in
  let w17 = wr64(w16, 429192, 8531350561545134706) in
  let w18 = wr64(w17, 429200, 16363406360146793) in
  let w19 = wr64(w18, 429208, 7310874250626346109) in
  w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19;

effect(mmap)
fn init_prp_pool_1(b:int) -> int =
  let w0 = wr64(b, 429216, 975336563) in
  let w1 = wr64(w0, 429224, 2685) in
  let w2 = wr64(w1, 429232, 7022364309382498939) in
  let w3 = wr64(w2, 429240, 8080056115514275188) in
  let w4 = wr64(w3, 429248, 2478217241425899378) in
  let w5 = wr64(w4, 429256, 7164770856388790828) in
  let w6 = wr64(w5, 429264, 755232796572807016) in
  let w7 = wr64(w6, 429272, 8531350560016703520) in
  let w8 = wr64(w7, 429280, 2322206415573840745) in
  let w9 = wr64(w8, 429288, 0) in
  let w10 = wr64(w9, 429296, 2314861394662531082) in
  let w11 = wr64(w10, 429304, 7378707516632426530) in
  let w12 = wr64(w11, 429312, 37521809630281) in
  let w13 = wr64(w12, 429320, 175966754) in
  let w14 = wr64(w13, 429328, 8027775661514969927) in
  let w15 = wr64(w14, 429336, 7306930285074129010) in
  let w16 = wr64(w15, 429344, 7309955058905397860) in
  let w17 = wr64(w16, 429352, 7142820508308890721) in
  let w18 = wr64(w17, 429360, 7647240184772326005) in
  let w19 = wr64(w18, 429368, 6998712986654373231) in
  w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19;

effect(mmap)
fn init_prp_pool_2(b:int) -> int =
  let w0 = wr64(b, 429376, 7307502048463840366) in
  let w1 = wr64(w0, 429384, 751654054884614263) in
  let w2 = wr64(w1, 429392, 0) in
  let w3 = wr64(w2, 429400, 2334106421097295433) in
  let w4 = wr64(w3, 429408, 8462952472512590447) in
  let w5 = wr64(w4, 429416, 8028264827789014128) in
  let w6 = wr64(w5, 429424, 7309940795038921333) in
  let w7 = wr64(w6, 429432, 44634894179) in
  let w8 = wr64(w7, 429440, 8367798494427701574) in
  let w9 = wr64(w8, 429448, 7163377007770804335) in
  let w10 = wr64(w9, 429456, 8243117977749974113) in
  let w11 = wr64(w10, 429464, 2329283636998924659) in
  let w12 = wr64(w11, 429472, 8030604370098941815) in
  let w13 = wr64(w12, 429480, 11460607700848) in
  let w14 = wr64(w13, 429488, 3978425819141910832) in
  let w15 = wr64(w14, 429496, 7378413942531504440) in
  let w16 = wr64(w15, 429504, 0) in
  w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16;

effect(mmap)
fn init_prp_pool(b:int) -> int =
  let p0 = init_prp_pool_0(b) in
  let p1 = init_prp_pool_1(b) in
  let p2 = init_prp_pool_2(b) in
  p0 + p1 + p2;

// --- Pure-GS zero-libc work propose atomic write-path (PRP_STR_BASE=429056) ---
// Scratch:
//   753664 = handoffId (64-hex)
//   753728 = proposals_dir cstr
//   754752 = tmp_path cstr
//   756032 = final_path cstr
//   757312 = fnv seed/acc scratch, 757320 = src_off, 757328 = write_rem, 757336 = write_pos, 757344 = write_err, 757352 = write_fd, 757360 = path_dst, 757368 = path_pos

effect(mmap)
fn step_prp_fnv(b:int, i:int) -> int =
  let h = rd64(b, 757312) in
  let c = buf_byte(b, rd64(b, 757320) + i) in
  wr64(b, 757312, (h ^ c) * 1099511628211);

effect(mmap)
fn prp_fnv_seeded(b:int, off:int, n:int, seed:int) -> int =
  let z0 = wr64(b, 757312, seed) in
  let z1 = wr64(z0, 757320, off) in
  let z2 = iterate(step_prp_fnv, n, z1) in
  rd64(z2, 757312);

effect(mmap)
fn step_prp_put_hex16(b:int, i:int) -> int =
  let v = rd64(b, 757312) in
  let sh = (15 - i) * 4 in
  let nib = (v >> sh) & 15 in
  let c = buf_byte(b, 429488 + nib) in
  let dst = rd64(b, 757320) + i in
  let z = buf_set_byte(b, dst, c) in
  z != 999999999 ? b : b;

effect(mmap)
fn prp_put_hex16(b:int, dst:int, v:int) -> int =
  let z0 = wr64(b, 757312, v) in
  let z1 = wr64(z0, 757320, dst) in
  iterate(step_prp_put_hex16, 16, z1);

effect(mmap)

// --- Pure-GS FIPS 180-4 SHA-256 bridge for work propose/review/compose IDs ---
// Context at b + 771072 (1024 B); digest hex64 at b + 771312; 16-byte domain header at b + 772096.
effect(mmap)
fn step_s256_cp64(b:int, i:int) -> int =
  let v = buf_byte(b, rd64(b, 772112) + i) in
  let _w = buf_set_byte(b, rd64(b, 772120) + i, v) in
  _w != 999999999 ? b : b;

effect(mmap)
fn rvc_sha256_domain_to(b:int, tag_le64:int, head_rev:int, req_len:int, dst_off:int) -> int =
  let c = b + 771072 in
  let _h0 = wr64(b, 772096, tag_le64) in
  let _h1 = wr64(_h0, 772104, head_rev) in
  let _i = s256_init(c) in
  let _u1 = sha256_feed_fast(c + (_i & 0), _h1 + 772096, 16) in
  let _u2 = sha256_feed_fast(c + (_u1 & 0), _h1, req_len) in
  let _f = s256_final_hex(c + (_u2 & 0)) in
  let _s0 = wr64(_h1 + (_f & 0), 772112, 771312) in
  let _s1 = wr64(_s0, 772120, dst_off) in
  iterate(step_s256_cp64, 64, _s1);

effect(mmap)
fn prp_compute_handoff_id(b:int, req_len:int, head_rev:int) -> int =
  rvc_sha256_domain_to(b, 4210988188890395495, head_rev, req_len, 753664);

effect(mmap)
fn prp_p_reset(b:int, dst:int) -> int =
  let z0 = wr64(b, 757360, dst) in
  wr64(z0, 757368, 0);

effect(mmap)
fn prp_p_byte(b:int, c:int) -> int =
  let p = rd64(b, 757368) in
  p >= 1200 ? b : (
    let z = buf_set_byte(b, rd64(b, 757360) + p, c & 255) in
    z != 999999999 ? wr64(b, 757368, p + 1) : b
  );

effect(mmap)
fn step_prp_p_bytes(b:int, i:int) -> int =
  prp_p_byte(b, buf_byte(b, rd64(b, 757320) + i));

effect(mmap)
fn prp_p_bytes(b:int, src:int, n:int) -> int =
  let z0 = wr64(b, 757320, src) in
  iterate(step_prp_p_bytes, n, z0);

effect(mmap)
fn prp_p_cstr(b:int, src:int) -> int =
  let n = st_len(b, src) in
  prp_p_bytes(b, src, n);

effect(mmap)
fn prp_build_paths(b:int) -> int =
  // proposals_dir = <store>/proposals
  let a0 = prp_p_reset(b, 753728) in
  let a1 = prp_p_cstr(a0, 436224) in
  let a2 = prp_p_bytes(a1, 429056, 10) in
  let a3 = prp_p_byte(a2, 0) in
  // tmp_path = <store>/proposals/.tmp.<handoffId>.json
  let t0 = prp_p_reset(a3, 754752) in
  let t1 = prp_p_cstr(t0, 436224) in
  let t2 = prp_p_bytes(t1, 429072, 16) in
  let t3 = prp_p_bytes(t2, 753664, 64) in
  let t4 = prp_p_bytes(t3, 429112, 5) in
  let t5 = prp_p_byte(t4, 0) in
  // final_path = <store>/proposals/<handoffId>.json
  let f0 = prp_p_reset(t5, 756032) in
  let f1 = prp_p_cstr(f0, 436224) in
  let f2 = prp_p_bytes(f1, 429096, 11) in
  let f3 = prp_p_bytes(f2, 753664, 64) in
  let f4 = prp_p_bytes(f3, 429112, 5) in
  prp_p_byte(f4, 0);

effect(mmap, write)
fn step_prp_write_all(b:int, i:int) -> int =
  let rem = rd64(b, 757328) in
  (rem <= 0 || rd64(b, 757344) != 0) ? b : (
    let pos = rd64(b, 757336) in
    let nw = fx_write(rd64(b, 757352), b + pos, rem) in
    nw <= 0 ? wr64(b, 757344, 1) : (
      let z0 = wr64(b, 757336, pos + nw) in
      wr64(z0, 757328, rem - nw)
    )
  );

effect(mmap, write)
fn prp_write_all(b:int, fd:int, src:int, len:int) -> int =
  let z0 = wr64(b, 757352, fd) in
  let z1 = wr64(z0, 757336, src) in
  let z2 = wr64(z1, 757328, len) in
  let z3 = wr64(z2, 757344, 0) in
  let z4 = iterate(step_prp_write_all, 64, z3) in
  (rd64(z4, 757344) == 0 && rd64(z4, 757328) == 0) ? 1 : 0;

// Atomically persist proposal record:
//   mkdirat(0700) -> openat(O_WRONLY|O_CREAT|O_EXCL|O_NOFOLLOW, 0600) -> write_all -> fsync -> close -> rename -> dir fsync
effect(mmap, openat, mkdirat, write, fsync, rename, unlinkat, close)
fn prp_persist_atomic(b:int, req_len:int, head_rev:int) -> int =
  let z0 = prp_build_paths(b) in
  (has_dotdot(z0, 753728) != 0 || has_dotdot(z0, 754752) != 0 || has_dotdot(z0, 756032) != 0) ? 0 : (
    let mk = fx_evj_mkdirat(z0 + 753728, 448) in
    (mk != 0 && mk != (0 - 17)) ? 0 : (
      // Check proposals_dir is a real directory (O_DIRECTORY|O_NOFOLLOW)
      let dfd = fx_open_dir(z0 + 753728) in
      dfd < 0 ? 0 : (
        // Build proposal JSON in gso_wr buffer (720896)
        let j0 = gso_wr_reset(z0) in
        let j1 = gso_wr_bytes(j0, 429120, 57) in
        let j2 = gso_wr_bytes(j1, 753664, 64) in
        let j3 = gso_wr_bytes(j2, 429184, 23) in
        let j4 = gso_wr_u64(j3, head_rev) in
        let j5 = gso_wr_bytes(j4, 428096, 23) in
        let j6 = gso_wr_bytes(j5, 515600, 64) in
        let j7 = gso_wr_bytes(j6, 428120, 22) in
        let j8 = gso_wr_bytes(j7, 515680, 64) in
        let j9 = gso_wr_bytes(j8, 428144, 19) in
        let ja = gso_wr_bytes(j9, 515760, 64) in
        let ja_q = gso_wr_byte(ja, 34) in
        let jb = gso_wr_bytes(ja_q, 429208, 12) in
        let jc = req_len <= 16384 ? gso_wr_bytes(jb, 0, req_len) : jb in
        let jd = gso_wr_bytes(jc, 429224, 2) in
        let jlen = rd64(jd, 515288) in
        // Open temp file: O_WRONLY|O_CREAT|O_EXCL|O_NOFOLLOW = 1|64|128|131072 = 131265, mode 0600 = 384
        let fd = fx_evj_open_rw(jd + 754752, 131265, 384) in
        fd < 0 ? (
          let _cd = fx_close(dfd) in _cd != 999999999 ? 0 : 0
        ) : (
          let wok = prp_write_all(jd, fd, 720896, jlen) in
          let fsy = wok == 1 ? fx_evj_fsync(fd) : (0 - 1) in
          let cl = fx_close(fd) in
          (wok != 1 || fsy != 0 || cl == 999999999) ? (
            let _ul = fx_evj_unlinkat(jd + 754752) in
            let _cd = fx_close(dfd) in
            (_ul + _cd) != 999999999 ? 0 : 0
          ) : (
            let rn = fx_evj_rename(jd + 754752, jd + 756032) in
            let _cd = fx_close(dfd) in
            let dfd2 = rn >= 0 ? fx_open_dir(jd + 753728) : (0 - 1) in
            let dfsy = dfd2 >= 0 ? fx_evj_fsync(dfd2) : (0 - 1) in
            let _cd2 = dfd2 >= 0 ? fx_close(dfd2) : 0 in
            rn < 0 ? (
              let _ul = fx_evj_unlinkat(jd + 754752) in
              (_ul + _cd) != 999999999 ? 0 : 0
            ) : (
              ((dfsy >= 0 || dfsy == (0 - 22)) && (_cd + _cd2) != 999999999) ? 1 : 0
            )
          )
        )
      )
    )
  );

effect(mmap, write)
fn prp_emit_proposed(b:int, head_rev:int) -> int =
  let z0 = gso_wr_reset(b) in
  let z1 = gso_wr_bytes(z0, 429232, 56) in
  let z2 = gso_wr_u64(z1, head_rev) in
  let z3 = gso_wr_bytes(z2, 428096, 23) in
  let z4 = gso_wr_bytes(z3, 515600, 64) in
  let z5 = gso_wr_bytes(z4, 428120, 22) in
  let z6 = gso_wr_bytes(z5, 515680, 64) in
  let z7 = gso_wr_bytes(z6, 428144, 19) in
  let z8 = gso_wr_bytes(z7, 515760, 64) in
  let z8q = gso_wr_byte(z8, 34) in
  let z9 = gso_wr_bytes(z8q, 429296, 22) in
  let za = gso_wr_bytes(z9, 753664, 64) in
  let zb = gso_wr_bytes(za, 429320, 4) in
  put_s(zb, 720896, rd64(zb, 515288));

effect(mmap, openat, mkdirat, fstat, read, write, fsync, rename, unlinkat, close)
fn wrk_cmd_propose_live(b:int, req_len:int) -> int =
  let head_rev = gso_load_live_anchor(b) in
  head_rev < 0 ? (
    put_e(b, 429400, 37) != 999999999 ? 1 : 1
  ) : (
    gso_verify_req_anchor(b, req_len, head_rev) != 1 ? (
      put_e(b, 429328, 64) != 999999999 ? 1 : 1
    ) : (
      let h = prp_compute_handoff_id(b, req_len, head_rev) in
      prp_persist_atomic(h, req_len, head_rev) != 1 ? (
        put_e(h, 429440, 46) != 999999999 ? 1 : 1
      ) : (
        let o = prp_emit_proposed(h, head_rev) in
        o != 999999999 ? 0 : 1
      )
    )
  );


effect(mmap)
fn init_rvc_pool_0(b:int) -> int =
  let w0 = wr64(b, 429568, 8320230340222612015) in
  let w1 = wr64(w0, 429576, 0) in
  let w2 = wr64(w1, 429584, 8320230340222612015) in
  let w3 = wr64(w2, 429592, 47) in
  let w4 = wr64(w3, 429600, 8320230340222612015) in
  let w5 = wr64(w4, 429608, 51060407545391) in
  let w6 = wr64(w5, 429616, 8390321989971440175) in
  let w7 = wr64(w6, 429624, 115) in
  let w8 = wr64(w7, 429632, 8390321989971440175) in
  let w9 = wr64(w8, 429640, 12147) in
  let w10 = wr64(w9, 429648, 8390321989971440175) in
  let w11 = wr64(w10, 429656, 13071464331620211) in
  let w12 = wr64(w11, 429664, 8319683848551211643) in
  let w13 = wr64(w12, 429672, 7307502048463960610) in
  let w14 = wr64(w13, 429680, 7309942718126646647) in
  let w15 = wr64(w14, 429688, 4189020870106507638) in
  let w16 = wr64(w15, 429696, 34) in
  let w17 = wr64(w16, 429704, 7953758699403750434) in
  let w18 = wr64(w17, 429712, 2479358456530954612) in
  let w19 = wr64(w18, 429720, 8762) in
  w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19;

effect(mmap)
fn init_rvc_pool_1(b:int) -> int =
  let w0 = wr64(b, 429728, 8316308364994948130) in
  let w1 = wr64(w0, 429736, 249685765993) in
  let w2 = wr64(w1, 429744, 8245924219001578028) in
  let w3 = wr64(w2, 429752, 7599372962113468962) in
  let w4 = wr64(w3, 429760, 63919556094323) in
  let w5 = wr64(w4, 429768, 8319683848551211643) in
  let w6 = wr64(w5, 429776, 7307502048463960610) in
  let w7 = wr64(w6, 429784, 7953675989863916919) in
  let w8 = wr64(w7, 429792, 2484643539048163427) in
  let w9 = wr64(w8, 429800, 7957695010998478194) in
  let w10 = wr64(w9, 429808, 14882) in
  let w11 = wr64(w10, 429816, 8026661800519019645) in
  let w12 = wr64(w11, 429824, 6573604485099775590) in
  let w13 = wr64(w12, 429832, 7953758699403750493) in
  let w14 = wr64(w13, 429840, 2479358456530954612) in
  let w15 = wr64(w14, 429848, 8762) in
  let w16 = wr64(w15, 429856, 7307502048463957026) in
  let w17 = wr64(w16, 429864, 37633080445303) in
  let w18 = wr64(w17, 429872, 687394) in
  let w19 = wr64(w18, 429880, 8319683848551211643) in
  w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19;

effect(mmap)
fn init_rvc_pool_2(b:int) -> int =
  let w0 = wr64(b, 429888, 8098988783378250274) in
  let w1 = wr64(w0, 429896, 7309942718126646644) in
  let w2 = wr64(w1, 429904, 4189020870106507638) in
  let w3 = wr64(w2, 429912, 34) in
  let w4 = wr64(w3, 429920, 8319683848551211643) in
  let w5 = wr64(w4, 429928, 8098988783378250274) in
  let w6 = wr64(w5, 429936, 7309942718126646644) in
  let w7 = wr64(w6, 429944, 4189032028197579126) in
  let w8 = wr64(w7, 429952, 8389750278319186476) in
  let w9 = wr64(w8, 429960, 4189025448170644329) in
  let w10 = wr64(w9, 429968, 34) in
  let w11 = wr64(w10, 429976, 7594585633987898402) in
  let w12 = wr64(w11, 429984, 2484679924669183088) in
  let w13 = wr64(w12, 429992, 7226438354537440626) in
  let w14 = wr64(w13, 430000, 2243106) in
  let w15 = wr64(w14, 430008, 8463496752511724578) in
  let w16 = wr64(w15, 430016, 7305792289362289267) in
  let w17 = wr64(w16, 430024, 9033514014241813616) in
  let w18 = wr64(w17, 430032, 10) in
  let w19 = wr64(w18, 430040, 5293811390629638690) in
  w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19;

effect(mmap)
fn init_rvc_pool_3(b:int) -> int =
  let w0 = wr64(b, 430048, 8804) in
  let w1 = wr64(w0, 430056, 7598819836007117602) in
  let w2 = wr64(w1, 430064, 2466321577946466403) in
  let w3 = wr64(w2, 430072, 8245940423039799877) in
  let w4 = wr64(w3, 430080, 8603398620390236267) in
  let w5 = wr64(w4, 430088, 2334102023183623712) in
  let w6 = wr64(w5, 430096, 7598542776302595956) in
  let w7 = wr64(w6, 430104, 7596850692080301171) in
  let w8 = wr64(w7, 430112, 11516626362723) in
  let w9 = wr64(w8, 430120, 8245940423039799877) in
  let w10 = wr64(w9, 430128, 8317990652099108971) in
  let w11 = wr64(w10, 430136, 7956017156253884517) in
  let w12 = wr64(w11, 430144, 8533873931993423975) in
  let w13 = wr64(w12, 430152, 8531350552572423265) in
  let w14 = wr64(w13, 430160, 11425845568873) in
  let w15 = wr64(w14, 430168, 8245940423039799877) in
  let w16 = wr64(w15, 430176, 8317990652099108971) in
  let w17 = wr64(w16, 430184, 8603398620390236261) in
  let w18 = wr64(w17, 430192, 2334116329619288608) in
  let w19 = wr64(w18, 430200, 2334956331002456429) in
  w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19;

effect(mmap)
fn init_rvc_pool_4(b:int) -> int =
  let w0 = wr64(b, 430208, 7309462460549853807) in
  let w1 = wr64(w0, 430216, 174351730) in
  let w2 = wr64(w1, 430224, 8245940423039799877) in
  let w3 = wr64(w2, 430232, 8317990652099108971) in
  let w4 = wr64(w3, 430240, 7234307576302018661) in
  let w5 = wr64(w4, 430248, 8318822993961645088) in
  let w6 = wr64(w5, 430256, 7305794561370256233) in
  let w7 = wr64(w6, 430264, 7885649433054179433) in
  let w8 = wr64(w7, 430272, 2948256348857193) in
  let w9 = wr64(w8, 430280, 8245940423039799877) in
  let w10 = wr64(w9, 430288, 8603398620390236267) in
  let w11 = wr64(w10, 430296, 7310309148815483695) in
  let w12 = wr64(w11, 430304, 2338053650694168864) in
  let w13 = wr64(w12, 430312, 7521983764435790189) in
  let w14 = wr64(w13, 430320, 7809651266651582240) in
  let w15 = wr64(w14, 430328, 2661) in
  let w16 = wr64(w15, 430336, 8245940423039799877) in
  let w17 = wr64(w16, 430344, 8603398620390236267) in
  let w18 = wr64(w17, 430352, 7310309148815483695) in
  let w19 = wr64(w18, 430360, 7953674037063412768) in
  w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19;

effect(mmap)
fn init_rvc_pool_5(b:int) -> int =
  let w0 = wr64(b, 430368, 7020677651336489059) in
  let w1 = wr64(w0, 430376, 7308324465885667702) in
  let w2 = wr64(w1, 430384, 10) in
  w0 + w1 + w2;

effect(mmap)
fn init_rvc_pool(b:int) -> int =
  let p0 = init_rvc_pool_0(b) in
  let p1 = init_rvc_pool_1(b) in
  let p2 = init_rvc_pool_2(b) in
  let p3 = init_rvc_pool_3(b) in
  let p4 = init_rvc_pool_4(b) in
  let p5 = init_rvc_pool_5(b) in
  p0 + p1 + p2 + p3 + p4 + p5;

// --- Pure-GS zero-libc work review & compose atomic write-path (RVC_STR_BASE=429568, end=430392) ---
// Scratch:
//   757376 = reviewId (64-hex)
//   757440 = semanticHash (64-hex)
//   757504 = dir_path cstr
//   758528 = tmp_path cstr
//   759808 = final_path cstr
//   761088 = review_path cstr (compose check)
//   762368 = read buffer for review verification (8192 B)
//   770560 = reviewId parse found flag/offset, 770568 = req_len

effect(mmap)
fn rvc_compute_ids(b:int, req_len:int, head_rev:int) -> int =
  let z0 = rvc_sha256_domain_to(b, 4209025504833794919, head_rev, req_len, 757376) in
  rvc_sha256_domain_to(z0, 4208734134269211495, head_rev, req_len, 757440);

effect(mmap)
fn rvc_build_paths(b:int, dir_off:int, dir_len:int, pfx_off:int, pfx_len:int, tmp_off:int, tmp_len:int) -> int =
  let a0 = prp_p_reset(b, 757504) in
  let a1 = prp_p_cstr(a0, 436224) in
  let a2 = prp_p_bytes(a1, dir_off, dir_len) in
  let a3 = prp_p_byte(a2, 0) in
  let t0 = prp_p_reset(a3, 758528) in
  let t1 = prp_p_cstr(t0, 436224) in
  let t2 = prp_p_bytes(t1, tmp_off, tmp_len) in
  let t3 = prp_p_bytes(t2, 757376, 64) in
  let t4 = prp_p_bytes(t3, 429112, 5) in
  let t5 = prp_p_byte(t4, 0) in
  let f0 = prp_p_reset(t5, 759808) in
  let f1 = prp_p_cstr(f0, 436224) in
  let f2 = prp_p_bytes(f1, pfx_off, pfx_len) in
  let f3 = prp_p_bytes(f2, 757376, 64) in
  let f4 = prp_p_bytes(f3, 429112, 5) in
  prp_p_byte(f4, 0);

effect(mmap)
fn rvc_build_review_path(b:int) -> int =
  let f0 = prp_p_reset(b, 761088) in
  let f1 = prp_p_cstr(f0, 436224) in
  let f2 = prp_p_bytes(f1, 429584, 9) in
  let f3 = prp_p_bytes(f2, 757376, 64) in
  let f4 = prp_p_bytes(f3, 429112, 5) in
  prp_p_byte(f4, 0);

effect(mmap)
fn rvc_is_hex_lower(c:int) -> int =
  ((c >= 48 && c <= 57) || (c >= 97 && c <= 102)) ? 1 : 0;

// Scratch for rvc iterate helpers:
//   770560 = check/copy src_off, 770568 = copy dst_off, 770576 = check ok flag
//   770584 = ws pos, 770592 = ws lim, 770600 = ws done
//   770608 = scan lim, 770616 = scan lit_off, 770624 = scan lit_len, 770632 = scan dst_off, 770640 = scan found, 770648 = scan pos

effect(mmap)
fn step_rvc_check_hex64(b:int, i:int) -> int =
  let c = buf_byte(b, rd64(b, 770560) + i) in
  rvc_is_hex_lower(c) == 1 ? b : wr64(b, 770576, 0);

effect(mmap)
fn rvc_check_hex64(b:int, off:int) -> int =
  let z0 = wr64(b, 770560, off) in
  let z1 = wr64(z0, 770576, 1) in
  let z2 = iterate(step_rvc_check_hex64, 64, z1) in
  rd64(z2, 770576);

effect(mmap)
fn step_rvc_copy64(b:int, i:int) -> int =
  let v = buf_byte(b, rd64(b, 770560) + i) in
  let _w = buf_set_byte(b, rd64(b, 770568) + i, v) in
  _w != 999999999 ? b : b;

effect(mmap)
