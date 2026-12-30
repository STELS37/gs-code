// tools/gs-cli/gs_dep_resolver.gs
// Phase 6 (Wave 2): Pure-GS Zero-Libc Full-Atlas Automatic Dependency Resolver & CAS Dep-Hash
// Scans source (comment/string-aware, growable mmap) against evolution/atlas-symbols.tsv
// (or --index <path>), emits all needed --dep std/*.gs flags without manual --dep.

import "std/slice.gs"

/// Helper function dr_ub handling ub.
effect(mmap) fn dr_ub(b:int, o:int) -> int = buf_byte(b, o) & 255;
/// Helper function dr_sb handling sb.
effect(mmap) fn dr_sb(b:int, o:int, v:int) -> int = buf_set_byte(b, o, v & 255);
/// Helper function dr_hex_d handling hex d.
effect(mmap) fn dr_hex_d(d:int) -> int = d < 10 ? (48 + d) : (87 + d);

/// Execute one iteration step for wr hex64.
effect(mmap) fn dr_wr_hex64_step(acc:int, i:int, cfg:int) -> int =
  let b = buf_u64(cfg, 0) in
  let o = buf_u64(cfg, 8) in
  let v = buf_u64(cfg, 16) in
  let sh = (15 - i) * 4 in
  let u = dr_sb(b, o + i, dr_hex_d((v >> sh) & 15)) in
  acc + (u & 0);

/// Write or encode wr hex64.
effect(mmap) fn dr_wr_hex64(b:int, o:int, v:int, scratch:int) -> int =
  let u0 = buf_set_u64(scratch, 0, b) + buf_set_u64(scratch, 8, o) + buf_set_u64(scratch, 16, v) in
  let u1 = iterate(dr_wr_hex64_step, 16, 0, scratch) in
  o + 16 + ((u0 + u1) & 0);

/// Helper function dr_dec_len handling dec len.
effect(mmap) fn dr_dec_len(v:int) -> int =
  v < 10 ? 1 : v < 100 ? 2 : v < 1000 ? 3 : v < 10000 ? 4 :
  v < 100000 ? 5 : v < 1000000 ? 6 : v < 10000000 ? 7 : v < 100000000 ? 8 :
  v < 1000000000 ? 9 : v < 10000000000 ? 10 : v < 100000000000 ? 11 :
  v < 1000000000000 ? 12 : v < 10000000000000 ? 13 : v < 100000000000000 ? 14 :
  v < 1000000000000000 ? 15 : v < 10000000000000000 ? 16 :
  v < 100000000000000000 ? 17 : v < 1000000000000000000 ? 18 : 19;

/// Execute one iteration step for dec put.
effect(mmap) fn dr_dec_put_step(acc:int, _i:int, b:int) -> int =
  acc <= 0 ? 0 : (
    let pos = acc & 1048575 in
    let val = acc >> 20 in
    let q = val / 10 in
    let d = val - q * 10 in
    let u = dr_sb(b, pos - 1, 48 + d) in
    q > 0 ? ((q << 20) | (pos - 1) + (u & 0)) : 0 + (u & 0)
  );

/// Write or encode wr dec.
effect(mmap) fn dr_wr_dec(b:int, o:int, v:int) -> int =
  v <= 0 ? (o + 1 + (buf_set_byte(b, o, 48) & 0)) : (
    let l = dr_dec_len(v) in
    let endp = o + l in
    let u = iterate(dr_dec_put_step, l, (v << 20) | endp, b) in
    endp + (u & 0)
  );

/// Execute one iteration step for match7.
effect(mmap) fn dr_match7_step(acc:int, i:int, cfg:int) -> int =
  acc != 0 ? 1 : (
    let b = buf_u64(cfg, 0) in
    buf_byte(b, i) == buf_u64(cfg, 8) &&
    buf_byte(b, i + 1) == buf_u64(cfg, 16) &&
    buf_byte(b, i + 2) == buf_u64(cfg, 24) &&
    buf_byte(b, i + 3) == buf_u64(cfg, 32) &&
    buf_byte(b, i + 4) == buf_u64(cfg, 40) &&
    buf_byte(b, i + 5) == buf_u64(cfg, 48) &&
    buf_byte(b, i + 6) == buf_u64(cfg, 56) ? 1 : 0
  );

/// Compare or query match7.
effect(mmap) fn dr_match7(b:int, len:int, sc:int, pat:int) -> int =
  len < 7 ? 0 : (
    let u0 = buf_set_u64(sc, 0, b) + buf_set_u64(sc, 8, pat & 255) +
             buf_set_u64(sc, 16, (pat >> 8) & 255) + buf_set_u64(sc, 24, (pat >> 16) & 255) +
             buf_set_u64(sc, 32, (pat >> 24) & 255) + buf_set_u64(sc, 40, (pat >> 32) & 255) +
             buf_set_u64(sc, 48, (pat >> 40) & 255) + buf_set_u64(sc, 56, (pat >> 48) & 255) in
    iterate(dr_match7_step, len - 6, 0, sc) + (u0 & 0)
  );

/// Helper function dr_needs_slice handling needs slice.
effect(mmap) fn dr_needs_slice(b:int, len:int, sc:int) -> int = dr_match7(b, len, sc, 26851600432395106);

/// Helper function dr_needs_sha handling needs sha.
effect(mmap) fn dr_needs_sha(b:int, len:int, sc:int) -> int = dr_match7(b, len, sc, 26799724893923443);

/// Execute one iteration step for fnv.
effect(mmap) fn dr_fnv_step(acc:int, i:int, b:int) -> int =
  let x = acc ^ buf_byte(b, i) in
  x * 1099511628211;

/// Helper function dr_fnv64 handling fnv64.
effect(mmap) fn dr_fnv64(b:int, len:int) -> int = iterate(dr_fnv_step, len, 2166136261, b);

/// Execute one iteration step for fnv slice.
effect(mmap) fn dr_fnv_slice_step(acc:int, i:int, b:int) -> int = (acc ^ buf_byte(b, i)) * 1099511628211;

/// Compare or query eq st.
effect(mmap) fn dr_eq_st(p:int) -> int =
  (buf_u64(p, 0) == 7310580710873705773 && buf_u64(p, 3) == 32777976880196709) ? 1 : 0;

/// Compare or query eq idx flag.
effect(mmap) fn dr_eq_idx_flag(p:int) -> int =
  buf_u64(p, 0) == 33888479228800301 ? 1 : 0;

/// Compare or query eq all-deps flag ("--all-deps").
effect(mmap) fn dr_eq_all_deps_flag(p:int) -> int =
  (buf_u64(p, 0) == 7306014439199812909 && buf_u64(p, 3) == 32493203096431724) ? 1 : 0;

/// Helper function dr_def_atlas handling def atlas.
effect(mmap) fn dr_def_atlas(b:int) -> int =
  let u = buf_set_u64(b, 0, 8028075858443859557) +
          buf_set_u64(b, 8, 3275068472465370990) +
          buf_set_u64(b, 16, 3347138173714921843) +
          buf_set_u64(b, 24, 7762804) in
  b + (u & 0);

/// Execute one iteration step for read loop.
effect(mmap, read) fn dr_read_loop_step(acc:int, _i:int, cfg:int) -> int =
  acc != 0 ? acc : (
    let fd = buf_u64(cfg, 0) in
    let buf = buf_u64(cfg, 8) in
    let pos = buf_u64(cfg, 16) in
    let cap = buf_u64(cfg, 24) in
    pos >= cap ? 1 : (
      let rem = cap - pos in
      let chunk = rem > 1048576 ? 1048576 : rem in
      let n = sys_read(fd, buf + pos, chunk) in
      n <= 0 ? 1 : (n > chunk ? 1 : (
        let u = buf_set_u64(cfg, 16, pos + n) in
        0 + (u & 0)
      ))
    )
  );

/// Low-level syscall helper for read all.
effect(mmap, fs_ro, openat, read, close) fn dr_read_all(path:int, init_cap:int, out_cfg:int) -> int =
  let fd = sys_openat(0 - 100, path, 131072, 0) in
  fd < 0 ? -1 : (
    let buf = sys_mmap_rw(init_cap) in
    buf <= 0 ? (let cl = sys_close(fd) in -1 + (cl & 0)) : (
      let u0 = buf_set_u64(out_cfg, 0, fd) + buf_set_u64(out_cfg, 8, buf) +
               buf_set_u64(out_cfg, 16, 0) + buf_set_u64(out_cfg, 24, init_cap) in
      let u1 = iterate(dr_read_loop_step, 512, 0, out_cfg) in
      let cl = sys_close(fd) in
      let got = buf_u64(out_cfg, 16) + ((u0 + u1 + cl) & 0) in
      got >= init_cap ? (0 - 2) : got
    )
  );

/// Compare or query is id start.
effect(mmap) fn dr_is_id_start(c:int) -> int = (c >= 65 && c <= 90) || (c >= 97 && c <= 122) || c == 95 ? 1 : 0;

/// Compare or query is id.
effect(mmap) fn dr_is_id(c:int) -> int = (c >= 65 && c <= 90) || (c >= 97 && c <= 122) || (c >= 48 && c <= 57) || c == 95 ? 1 : 0;

/// Execute one iteration step for eq bytes.
effect(mmap) fn dr_eq_bytes_step(acc:int, i:int, cfg:int) -> int = acc != 0 ? 1 : (buf_byte(buf_u64(cfg, 0), i) != buf_byte(buf_u64(cfg, 8), i) ? 1 : 0);

/// Compare or query eq bytes.
effect(mmap) fn dr_eq_bytes(a:int, b:int, n:int, sc:int) -> int =
  let u = buf_set_u64(sc, 0, a) + buf_set_u64(sc, 8, b) in
  iterate(dr_eq_bytes_step, n, 0, sc) == 0 ? 1 + (u & 0) : 0 + (u & 0);

/// Compare or query is shared mod.
effect(mmap) fn dr_is_shared_mod(abuf:int, mo:int, ml:int) -> int =
  ml >= 41 &&
  buf_byte(abuf, mo) == 115 && buf_byte(abuf, mo + 1) == 101 &&
  buf_byte(abuf, mo + 2) == 108 && buf_byte(abuf, mo + 3) == 102 &&
  buf_byte(abuf, mo + 16) == 47 && buf_byte(abuf, mo + 17) == 115 &&
  buf_u64(abuf, mo + 29) == 6873730473209131823 &&
  buf_byte(abuf, mo + ml - 3) == 46 && buf_byte(abuf, mo + ml - 2) == 103 &&
  buf_byte(abuf, mo + ml - 1) == 115 ? 1 : 0;

/// Compare or query is local mod.
effect(mmap) fn dr_is_local_mod(abuf:int, mo:int, ml:int) -> int =
  ml >= 10 &&
  buf_byte(abuf, mo + ml - 3) == 46 && buf_byte(abuf, mo + ml - 2) == 103 &&
  buf_byte(abuf, mo + ml - 1) == 115 &&
  ((buf_byte(abuf, mo) == 116 && buf_byte(abuf, mo + 1) == 111 && buf_byte(abuf, mo + 2) == 111 &&
    buf_byte(abuf, mo + 3) == 108 && buf_byte(abuf, mo + 4) == 115 && buf_byte(abuf, mo + 5) == 47) ||
   (buf_byte(abuf, mo) == 115 && buf_byte(abuf, mo + 1) == 101 && buf_byte(abuf, mo + 2) == 108 &&
    buf_byte(abuf, mo + 3) == 102 && buf_byte(abuf, mo + 16) == 47) ||
   (buf_byte(abuf, mo) == 105 && buf_byte(abuf, mo + 1) == 110 && buf_byte(abuf, mo + 2) == 116 &&
    buf_byte(abuf, mo + 11) == 47)) ? 1 : 0;

/// Helper function dr_mod_tier handling mod tier.
effect(mmap) fn dr_mod_tier(abuf:int, mo:int, ml:int) -> int =
  (ml >= 8 &&
   buf_byte(abuf, mo) == 115 && buf_byte(abuf, mo + 1) == 116 &&
   buf_byte(abuf, mo + 2) == 100 && buf_byte(abuf, mo + 3) == 47 &&
   buf_byte(abuf, mo + ml - 3) == 46 && buf_byte(abuf, mo + ml - 2) == 103 &&
   buf_byte(abuf, mo + ml - 1) == 115) ? 3 :
  dr_is_shared_mod(abuf, mo, ml) == 1 ? 2 :
  dr_is_local_mod(abuf, mo, ml) == 1 ? 1 : 0;

/// Compare or query is std mod.
effect(mmap) fn dr_is_std_mod(abuf:int, mo:int, ml:int) -> int = dr_mod_tier(abuf, mo, ml);

/// Compare or query is slice mod.
effect(mmap) fn dr_is_slice_mod(abuf:int, mo:int, ml:int) -> int =
  ml == 12 && (buf_u64(abuf, mo + 4) & 1099511627775) == 435459550323 ? 1 : 0;

/// Compare or query is sha mod.
effect(mmap) fn dr_is_sha_mod(abuf:int, mo:int, ml:int) -> int =
  ml == 13 && (buf_u64(abuf, mo + 4) & 281474976710655) == 59602106411123 ? 1 : 0;

/// Execute one iteration step for find char.
effect(mmap) fn dr_find_char_step(acc:int, i:int, cfg:int) -> int =
  acc >= 0 ? acc : (
    let p = buf_u64(cfg, 8) + i in
    p >= buf_u64(cfg, 16) ? -2 : (
      buf_byte(buf_u64(cfg, 0), p) == buf_u64(cfg, 24) ? p : -1
    )
  );

/// Compare or query find char.
effect(mmap) fn dr_find_char(b:int, start:int, len:int, ch:int, sc:int) -> int =
  start >= len ? len : (
    let u = buf_set_u64(sc, 0, b) + buf_set_u64(sc, 8, start) +
            buf_set_u64(sc, 16, len) + buf_set_u64(sc, 24, ch) in
    let rem = len - start in
    let r = iterate(dr_find_char_step, rem, -1, sc) in
    (r >= 0 ? r : len) + (u & 0)
  );

/// Execute one iteration step for get or add mod.
effect(mmap) fn dr_get_or_add_mod_step(acc:int, i:int, cfg:int) -> int =
  acc >= 0 ? acc : (
    let mtab = buf_u64(cfg, 0) in
    let mc = buf_u64(cfg, 8) in
    i >= mc ? -1 : (
      let abuf = buf_u64(cfg, 16) in
      let mo = buf_u64(cfg, 24) in
      let ml = buf_u64(cfg, 32) in
      let e = mtab + i * 32 in
      buf_u64(e, 8) == ml && dr_eq_bytes(abuf + buf_u64(e, 0), abuf + mo, ml, cfg + 40) == 1 ? i : -1
    )
  );

/// Read or parse get or add mod.
effect(mmap) fn dr_get_or_add_mod(icfg:int, abuf:int, mo:int, ml:int) -> int =
  let mtab = buf_u64(icfg, 32) in
  let mc = buf_u64(icfg, 40) in
  let sc = icfg + 64 in
  let u = buf_set_u64(sc, 0, mtab) + buf_set_u64(sc, 8, mc) +
          buf_set_u64(sc, 16, abuf) + buf_set_u64(sc, 24, mo) + buf_set_u64(sc, 32, ml) in
  let found = mc > 0 ? iterate(dr_get_or_add_mod_step, mc, -1, sc) : -1 in
  found >= 0 ? found + (u & 0) : (
    mc >= 510 ? -1 + (u & 0) : (
      let e = mtab + mc * 32 in
      let u2 = buf_set_u64(e, 0, mo) + buf_set_u64(e, 8, ml) +
               buf_set_u64(e, 16, 0) + buf_set_u64(e, 24, 0) +
               buf_set_u64(icfg, 40, mc + 1) in
      mc + ((u + u2) & 0)
    )
  );

/// Execute one iteration step for ht insert.
effect(mmap) fn dr_ht_insert_step(acc:int, i:int, cfg:int) -> int =
  acc != 0 ? 1 : (
    let htab = buf_u64(cfg, 0) in
    let idx = (buf_u64(cfg, 8) + i) & 32767 in
    let slot = htab + idx * 16 in
    let meta = buf_u64(slot, 8) in
    let occ = (meta >> 32) & 4294967295 in
    let sl = buf_u64(cfg, 24) & 65535 in
    let nocc = buf_u64(cfg, 32) + 1 in
    let h = buf_u64(cfg, 40) in
    let ntier = buf_u64(cfg, 56) & 3 in
    occ == 0 ? (
      let u = buf_set_u64(slot, 0, h) +
              buf_set_u64(slot, 8, sl | (ntier << 16) | (nocc << 32)) in
      1 + (u & 0)
    ) : (
      buf_u64(slot, 0) == h && (meta & 65535) == sl ? (
        let otier = (meta >> 16) & 3 in
        ntier > otier ? (
          let u = buf_set_u64(slot, 8, sl | (ntier << 16) | (nocc << 32)) in
          1 + (u & 0)
        ) : (ntier == otier && occ != nocc ? (
          let u = buf_set_u64(slot, 8, meta | (1 << 18)) in
          1 + (u & 0)
        ) : 1)
      ) : 0
    )
  );

/// Helper function dr_ht_insert handling ht insert.
effect(mmap) fn dr_ht_insert(icfg:int, abuf:int, so_sl:int, midx:int, h:int, tier:int) -> int =
  let so = so_sl >> 32 in
  let sl = so_sl & 4294967295 in
  let cfg = icfg + 128 in
  let u = buf_set_u64(cfg, 0, buf_u64(icfg, 24)) + buf_set_u64(cfg, 8, h & 32767) +
          buf_set_u64(cfg, 16, so) + buf_set_u64(cfg, 24, sl) +
          buf_set_u64(cfg, 32, midx) + buf_set_u64(cfg, 40, h) +
          buf_set_u64(cfg, 48, abuf) + buf_set_u64(cfg, 56, tier) in
  iterate(dr_ht_insert_step, 32, 0, cfg) + (u & 0);

/// Execute one iteration step for parse atlas.
effect(mmap) fn dr_parse_atlas_step(acc:int, _i:int, icfg:int) -> int =
  let abuf = buf_u64(icfg, 0) in
  let alen = buf_u64(icfg, 8) in
  let pos = buf_u64(icfg, 16) in
  pos >= alen ? acc : (
    let nl_lim = pos + 512 < alen ? pos + 512 : alen in
    let nl = dr_find_char(abuf, pos, nl_lim, 10, icfg + 256) in
    let nxt = nl < alen ? nl + 1 : alen in
    let up = buf_set_u64(icfg, 16, nxt) in
    buf_byte(abuf, pos) == 35 ? acc + (up & 0) : (
      let col = dr_find_char(abuf, pos, nl, 58, icfg + 256) in
      let t1 = dr_find_char(abuf, pos, nl, 9, icfg + 256) in
      col >= t1 || t1 >= nl ? acc + (up & 0) : (
        let ml = col - pos in
        let tier = dr_mod_tier(abuf, pos, ml) in
        tier == 0 ? acc + (up & 0) : (
          let so = t1 + 1 in
          let t2 = dr_find_char(abuf, so, nl, 9, icfg + 256) in
          let sl = t2 - so in
          sl < 3 ? acc + (up & 0) : (
            let midx = dr_get_or_add_mod(icfg, abuf, pos, ml) in
            midx < 0 ? acc + (up & 0) : (
              let h = iterate(dr_fnv_slice_step, sl, 2166136261, abuf + so) in
              let ins = dr_ht_insert(icfg, abuf, (so << 32) | (sl & 4294967295), midx, h, tier) in
              acc + ((up + ins) & 0)
            )
          )
        )
      )
    )
  );

/// Execute one iteration step for ht lookup.
effect(mmap) fn dr_ht_lookup_step(acc:int, i:int, cfg:int) -> int =
  acc != 0 ? acc : (
    let htab = buf_u64(cfg, 0) in
    let idx = (buf_u64(cfg, 8) + i) & 32767 in
    let slot = htab + idx * 16 in
    let meta = buf_u64(slot, 8) in
    let occ = (meta >> 32) & 4294967295 in
    occ == 0 ? -1 : (
      buf_u64(slot, 0) == buf_u64(cfg, 32) &&
      (meta & 65535) == (buf_u64(cfg, 24) & 65535) ? (
        ((meta >> 18) & 1) == 1 ? -1 : occ
      ) : 0
    )
  );

/// Helper function dr_ht_lookup handling ht lookup.
effect(mmap) fn dr_ht_lookup(scfg:int, sptr:int, slen:int) -> int =
  let h = iterate(dr_fnv_slice_step, slen, 2166136261, sptr) in
  let lcfg = scfg + 128 in
  let u = buf_set_u64(lcfg, 0, buf_u64(scfg, 32)) + buf_set_u64(lcfg, 8, h & 32767) +
          buf_set_u64(lcfg, 16, 0) + buf_set_u64(lcfg, 24, slen) +
          buf_set_u64(lcfg, 32, h) + buf_set_u64(lcfg, 40, buf_u64(scfg, 24)) +
          buf_set_u64(lcfg, 48, sptr) in
  let r = iterate(dr_ht_lookup_step, 32, 0, lcfg) in
  r > 0 ? r + (u & 0) : 0 + (u & 0);

/// Execute one iteration step for ident len.
effect(mmap) fn dr_ident_len_step(acc:int, i:int, cfg:int) -> int =
  acc >= 0 ? acc : (
    let p = buf_u64(cfg, 8) + i in
    p >= buf_u64(cfg, 16) ? i : (
      dr_is_id(buf_byte(buf_u64(cfg, 0), p)) == 0 ? i : -1
    )
  );

/// Execute one iteration step for dtab insert.
effect(mmap) fn dr_dtab_insert_step(acc:int, i:int, cfg:int) -> int =
  acc != 0 ? 1 : (
    let dtab = buf_u64(cfg, 0) in
    let idx = (buf_u64(cfg, 8) + i) & 32767 in
    let slot = dtab + idx * 16 in
    let sl = buf_u64(slot, 8) in
    sl == 0 ? (
      let u = buf_set_u64(slot, 0, buf_u64(cfg, 16)) + buf_set_u64(slot, 8, buf_u64(cfg, 24)) in
      1 + (u & 0)
    ) : (
      buf_u64(slot, 0) == buf_u64(cfg, 16) && sl == buf_u64(cfg, 24) ? 1 : 0
    )
  );

/// Insert a locally defined symbol hash and length into dtab.
effect(mmap) fn dr_dtab_insert(dcfg:int, sptr:int, slen:int) -> int =
  let h = iterate(dr_fnv_slice_step, slen, 2166136261, sptr) in
  let ic = dcfg + 128 in
  let u = buf_set_u64(ic, 0, buf_u64(dcfg, 32)) + buf_set_u64(ic, 8, h & 32767) +
          buf_set_u64(ic, 16, h) + buf_set_u64(ic, 24, slen) in
  iterate(dr_dtab_insert_step, 32, 0, ic) + (u & 0);

/// Execute one iteration step for dtab lookup.
effect(mmap) fn dr_dtab_has_step(acc:int, i:int, cfg:int) -> int =
  acc != 0 ? acc : (
    let dtab = buf_u64(cfg, 0) in
    let idx = (buf_u64(cfg, 8) + i) & 32767 in
    let slot = dtab + idx * 16 in
    let sl = buf_u64(slot, 8) in
    sl == 0 ? -1 : (
      buf_u64(slot, 0) == buf_u64(cfg, 16) && sl == buf_u64(cfg, 24) ? 1 : 0
    )
  );

/// Check whether a symbol hash and length are present in dtab.
effect(mmap) fn dr_dtab_has(scfg:int, sptr:int, slen:int) -> int =
  let dtab = buf_u64(scfg, 72) in
  dtab == 0 ? 0 : (
    let h = iterate(dr_fnv_slice_step, slen, 2166136261, sptr) in
    let lc = scfg + 192 in
    let u = buf_set_u64(lc, 0, dtab) + buf_set_u64(lc, 8, h & 32767) +
            buf_set_u64(lc, 16, h) + buf_set_u64(lc, 24, slen) in
    let r = iterate(dr_dtab_has_step, 32, 0, lc) in
    (r > 0 ? 1 : 0) + (u & 0)
  );

/// Check whether identifier is a compiler memory builtin shadowed by legacy atlas entries.
effect(mmap) fn dr_is_builtin_id(p:int, n:int) -> int =
  n == 7 && (buf_u64(p, 0) & 72057594037927935) == 14696576528577890 ? 1 :
  n == 8 && buf_u64(p, 0) == 7310601558543463778 ? 1 :
  n == 11 && buf_u64(p, 0) == 6878234077097784674 && buf_byte(p, 8) == 117 && buf_byte(p, 9) == 54 && buf_byte(p, 10) == 52 ? 1 :
  n == 12 && buf_u64(p, 0) == 6878234077097784674 && (buf_u64(p, 8) & 4294967295) == 1702132066 ? 1 :
  0;

/// Check whether byte c is ASCII whitespace.
fn dr_is_ws(c:int) -> int = c == 32 || c == 9 || c == 10 || c == 13 ? 1 : 0;

/// Check whether byte c terminates an unquoted import path (whitespace, ';', or NUL).
fn dr_is_imp_end(c:int) -> int = dr_is_ws(c) == 1 || c == 59 || c == 0 ? 1 : 0;

/// Execute one iteration step to find the end offset of an unquoted import path.
effect(mmap) fn dr_imp_end_step(acc:int, i:int, cfg:int) -> int =
  acc >= 0 ? acc : (
    let p = buf_u64(cfg, 8) + i in
    p >= buf_u64(cfg, 16) ? i : (
      dr_is_imp_end(buf_byte(buf_u64(cfg, 0), p)) == 1 ? i : -1
    )
  );

/// Execute one iteration step to skip ASCII whitespace.
effect(mmap) fn dr_skip_ws_step(acc:int, i:int, cfg:int) -> int =
  acc >= 0 ? acc : (
    let p = buf_u64(cfg, 8) + i in
    p >= buf_u64(cfg, 16) ? i : (
      dr_is_ws(buf_byte(buf_u64(cfg, 0), p)) == 0 ? i : -1
    )
  );

/// Execute one iteration step to mark an already-imported module in mtab.
effect(mmap) fn dr_mark_imp_mod_step(acc:int, i:int, cfg:int) -> int =
  acc != 0 ? acc : (
    let mtab = buf_u64(cfg, 0) in
    let mstr = buf_u64(cfg, 8) in
    let pbuf = buf_u64(cfg, 16) in
    let plen = buf_u64(cfg, 24) in
    let me = mtab + i * 32 in
    let mo = buf_u64(me, 0) in
    let ml = buf_u64(me, 8) in
    ml == plen && dr_eq_bytes(mstr + mo, pbuf, plen, cfg + 32) == 1 ? (
      let u = buf_set_u64(me, 16, 2) in
      1 + (u & 0)
    ) : 0
  );

/// Execute one iteration step to record fn parameter names into dtab.
effect(mmap) fn dr_scan_fn_params_step(acc:int, _i:int, pcfg:int) -> int =
  let pos = buf_u64(pcfg, 16) in
  let lim = buf_u64(pcfg, 24) in
  pos >= lim ? acc : (
    let buf = buf_u64(pcfg, 0) in
    let dcfg = buf_u64(pcfg, 8) in
    let wc = dcfg + 256 in
    let uw = buf_set_u64(wc, 0, buf) + buf_set_u64(wc, 8, pos) + buf_set_u64(wc, 16, lim) in
    let remw = lim - pos in
    let ws = iterate(dr_skip_ws_step, remw > 64 ? 64 : remw, -1, wc) in
    let np = ws >= 0 ? pos + ws : lim in
    np >= lim ? acc + ((uw + buf_set_u64(pcfg, 16, lim)) & 0) : (
      let ui = dr_is_id_start(buf_byte(buf, np)) == 1 ? (
        let u2 = buf_set_u64(wc, 0, buf) + buf_set_u64(wc, 8, np) + buf_set_u64(wc, 16, lim) in
        let rem = lim - np in
        let cap = rem > 128 ? 128 : rem in
        let il = iterate(dr_ident_len_step, cap, -1, wc) in
        let idlen = il >= 0 ? il : cap in
        let ins = idlen >= 3 ? dr_dtab_insert(dcfg, buf + np, idlen) : 0 in
        u2 + ins
      ) : 0 in
      let comma = dr_find_char(buf, np, lim, 44, dcfg + 256) in
      let up = buf_set_u64(pcfg, 16, comma < lim ? comma + 1 : lim) in
      acc + ((uw + ui + up) & 0)
    )
  );

/// Scan a fn(...) parameter list starting at cur and insert parameter names into dtab.
effect(mmap) fn dr_scan_fn_params(dcfg:int, buf:int, len:int, cur:int) -> int =
  let wc = dcfg + 256 in
  let remw = len - cur in
  remw <= 0 ? cur : (
    let uw = buf_set_u64(wc, 0, buf) + buf_set_u64(wc, 8, cur) + buf_set_u64(wc, 16, len) in
    let ws = iterate(dr_skip_ws_step, remw > 64 ? 64 : remw, -1, wc) in
    let op = ws >= 0 ? cur + ws : len in
    op < len && buf_byte(buf, op) == 40 ? (
      let cp = dr_find_char(buf, op + 1, len, 41, dcfg + 256) in
      cp < len && cp > op + 1 ? (
        let pcfg = dcfg + 384 in
        let up = buf_set_u64(pcfg, 0, buf) + buf_set_u64(pcfg, 8, dcfg) +
                 buf_set_u64(pcfg, 16, op + 1) + buf_set_u64(pcfg, 24, cp) in
        let pr = iterate(dr_scan_fn_params_step, 32, 0, pcfg) in
        (cp + 1) + ((uw + up + pr) & 0)
      ) : (cp < len ? cp + 1 : cur) + (uw & 0)
    ) : cur + (uw & 0)
  );

/// Execute one iteration step to collect local fn/let definitions and imported paths.
effect(mmap) fn dr_scan_defs_step(acc:int, _i:int, dcfg:int) -> int =
  let len = buf_u64(dcfg, 8) in
  let pos = buf_u64(dcfg, 16) in
  pos >= len ? acc : (
    let buf = buf_u64(dcfg, 0) in
    let mode = buf_u64(dcfg, 48) in
    let c = buf_byte(buf, pos) in
    let c1 = pos + 1 < len ? buf_byte(buf, pos + 1) : 0 in
    mode == 1 ? (
      let nl = dr_find_char(buf, pos, len, 10, dcfg + 256) in
      let u = buf_set_u64(dcfg, 16, nl < len ? nl + 1 : len) + buf_set_u64(dcfg, 48, 0) in
      acc + (u & 0)
    ) : mode == 3 ? (
      c == 42 && c1 == 47 ? (
        let u = buf_set_u64(dcfg, 16, pos + 2) + buf_set_u64(dcfg, 48, 0) in
        acc + (u & 0)
      ) : (
        let u = buf_set_u64(dcfg, 16, pos + 1) in
        acc + (u & 0)
      )
    ) : mode == 2 ? (
      c == 92 && pos + 1 < len ? (
        let u = buf_set_u64(dcfg, 16, pos + 2) in
        acc + (u & 0)
      ) : c == 34 ? (
        let u = buf_set_u64(dcfg, 16, pos + 1) + buf_set_u64(dcfg, 48, 0) in
        acc + (u & 0)
      ) : (
        let u = buf_set_u64(dcfg, 16, pos + 1) in
        acc + (u & 0)
      )
    ) : (
      c == 47 && c1 == 47 ? (
        let u = buf_set_u64(dcfg, 16, pos + 2) + buf_set_u64(dcfg, 48, 1) in
        acc + (u & 0)
      ) : c == 47 && c1 == 42 ? (
        let u = buf_set_u64(dcfg, 16, pos + 2) + buf_set_u64(dcfg, 48, 3) in
        acc + (u & 0)
      ) : c == 34 ? (
        let u = buf_set_u64(dcfg, 16, pos + 1) + buf_set_u64(dcfg, 48, 2) in
        acc + (u & 0)
      ) : (c == 102 && c1 == 110 && pos + 2 < len && dr_is_ws(buf_byte(buf, pos + 2)) == 1 && (pos == 0 || dr_is_id(buf_byte(buf, pos - 1)) == 0)) ||
          (c == 108 && c1 == 101 && pos + 3 < len && buf_byte(buf, pos + 2) == 116 && dr_is_ws(buf_byte(buf, pos + 3)) == 1 && (pos == 0 || dr_is_id(buf_byte(buf, pos - 1)) == 0)) ? (
        let kw = c == 102 ? 2 : 3 in
        let wc = dcfg + 256 in
        let uw = buf_set_u64(wc, 0, buf) + buf_set_u64(wc, 8, pos + kw) + buf_set_u64(wc, 16, len) in
        let remw = len - (pos + kw) in
        let ws = iterate(dr_skip_ws_step, remw > 64 ? 64 : remw, -1, wc) in
        let np = ws >= 0 ? pos + kw + ws : len in
        let ui = np < len && dr_is_id_start(buf_byte(buf, np)) == 1 ? (
          let u2 = buf_set_u64(wc, 0, buf) + buf_set_u64(wc, 8, np) + buf_set_u64(wc, 16, len) in
          let rem = len - np in
          let cap = rem > 128 ? 128 : rem in
          let il = iterate(dr_ident_len_step, cap, -1, wc) in
          let idlen = il >= 0 ? il : cap in
          let ins = idlen >= 3 ? dr_dtab_insert(dcfg, buf + np, idlen) : 0 in
          let nxtp = kw == 2 ? dr_scan_fn_params(dcfg, buf, len, np + idlen) : np + idlen in
          let up = buf_set_u64(dcfg, 16, nxtp) in
          u2 + ins + up
        ) : buf_set_u64(dcfg, 16, pos + kw) in
        acc + ((uw + ui) & 0)
      ) : buf_u64(dcfg, 56) != 0 && c == 105 && pos + 7 < len &&
          buf_byte(buf, pos + 1) == 109 && buf_byte(buf, pos + 2) == 112 &&
          buf_byte(buf, pos + 3) == 111 && buf_byte(buf, pos + 4) == 114 &&
          buf_byte(buf, pos + 5) == 116 && dr_is_ws(buf_byte(buf, pos + 6)) == 1 &&
          (pos == 0 || dr_is_id(buf_byte(buf, pos - 1)) == 0) ? (
        let wc = dcfg + 256 in
        let uw = buf_set_u64(wc, 0, buf) + buf_set_u64(wc, 8, pos + 6) + buf_set_u64(wc, 16, len) in
        let remw = len - (pos + 6) in
        let ws = iterate(dr_skip_ws_step, remw > 64 ? 64 : remw, -1, wc) in
        let qp = ws >= 0 ? pos + 6 + ws : len in
        let ui = qp < len && buf_byte(buf, qp) == 34 ? (
          let ps = qp + 1 in
          let pe = dr_find_char(buf, ps, len, 34, dcfg + 256) in
          let pl = pe - ps in
          let ic = buf_u64(dcfg, 64) in
          let um = pl > 0 && pl < 250 && ic < 32 ? (
            let lst = buf_u64(dcfg, 56) in
            let le = lst + ic * 16 in
            buf_set_u64(le, 0, ps) + buf_set_u64(le, 8, pl) + buf_set_u64(dcfg, 64, ic + 1)
          ) : 0 in
          let up = buf_set_u64(dcfg, 16, pe < len ? pe + 1 : len) in
          um + up
        ) : qp < len && dr_is_id_start(buf_byte(buf, qp)) == 1 ? (
          let remu = len - qp in
          let capu = remu > 250 ? 250 : remu in
          let ue = buf_set_u64(wc, 0, buf) + buf_set_u64(wc, 8, qp) + buf_set_u64(wc, 16, len) in
          let ul0 = iterate(dr_imp_end_step, capu, -1, wc) in
          let pl = ul0 >= 0 ? ul0 : capu in
          let pe = qp + pl in
          let ic = buf_u64(dcfg, 64) in
          let um = pl > 0 && pl < 250 && ic < 32 ? (
            let lst = buf_u64(dcfg, 56) in
            let le = lst + ic * 16 in
            buf_set_u64(le, 0, qp) + buf_set_u64(le, 8, pl) + buf_set_u64(dcfg, 64, ic + 1)
          ) : 0 in
          let up = buf_set_u64(dcfg, 16, pe < len ? pe : len) in
          ue + um + up
        ) : buf_set_u64(dcfg, 16, pos + 6) in
        acc + ((uw + ui) & 0)
      ) : (
        let u = buf_set_u64(dcfg, 16, pos + 1) in
        acc + (u & 0)
      )
    )
  );

/// Execute one iteration step to copy a NUL-terminated path into dst.
effect(mmap) fn dr_copy_cpath_step(acc:int, i:int, cfg:int) -> int =
  let u = buf_set_byte(buf_u64(cfg, 0), i, buf_byte(buf_u64(cfg, 8), i)) in
  acc + (u & 0);

/// Execute one iteration step to check whether path is already queued/visited in q_paths.
effect(mmap) fn dr_q_has_step(acc:int, i:int, cfg:int) -> int =
  acc != 0 ? acc : (
    let q_paths = buf_u64(cfg, 0) in
    let q_lens = buf_u64(cfg, 8) in
    let pbuf = buf_u64(cfg, 16) in
    let plen = buf_u64(cfg, 24) in
    let ql = buf_u64(q_lens, i * 8) in
    ql == plen && dr_eq_bytes(q_paths + i * 256, pbuf, plen, cfg + 32) == 1 ? 1 : 0
  );

/// Enqueue a unique import path (up to 64 visited files) into the BFS worklist.
effect(mmap) fn dr_q_push(qcfg:int, srcbuf:int, ps:int, pl:int) -> int =
  let tail = buf_u64(qcfg, 72) in
  pl <= 0 || pl >= 255 || tail >= 64 ? 0 : (
    let q_paths = buf_u64(qcfg, 8) in
    let q_lens = buf_u64(qcfg, 16) in
    let dst = q_paths + tail * 256 in
    let ccfg = qcfg + 640 in
    let uc = buf_set_u64(ccfg, 0, dst) + buf_set_u64(ccfg, 8, srcbuf + ps) in
    let cp0 = iterate(dr_copy_cpath_step, pl, 0, ccfg) in
    let has_gs = pl >= 3 && buf_byte(dst, pl - 3) == 46 && buf_byte(dst, pl - 2) == 103 && buf_byte(dst, pl - 1) == 115 ? 1 : 0 in
    let eff_pl = (has_gs == 0 && pl + 3 < 255) ? pl + 3 : pl in
    let cp_ext = (has_gs == 0 && pl + 3 < 255) ? (
      buf_set_byte(dst, pl, 46) + buf_set_byte(dst, pl + 1, 103) + buf_set_byte(dst, pl + 2, 115)
    ) : 0 in
    let cp = cp0 + cp_ext + buf_set_byte(dst, eff_pl, 0) in
    let hcfg = qcfg + 672 in
    let uh = buf_set_u64(hcfg, 0, q_paths) + buf_set_u64(hcfg, 8, q_lens) +
             buf_set_u64(hcfg, 16, dst) + buf_set_u64(hcfg, 24, eff_pl) in
    let seen = tail > 0 ? iterate(dr_q_has_step, tail, 0, hcfg) : 0 in
    let qp_tab = buf_u64(qcfg, 816) in
    let upar = (seen == 0 && qp_tab != 0) ? buf_set_u64(qp_tab, tail * 8, buf_u64(qcfg, 824)) : 0 in
    let add = seen == 0 ? (buf_set_u64(q_lens, tail * 8, eff_pl) + buf_set_u64(qcfg, 72, tail + 1) + upar) : 0 in
    ((uc + cp + uh + add) & 0)
  );

/// Execute one iteration step to enqueue all direct imports found in q_tmp into the BFS worklist.
effect(mmap) fn dr_q_push_all_step(acc:int, i:int, pcfg:int) -> int =
  let qcfg = buf_u64(pcfg, 0) in
  let lst = buf_u64(pcfg, 8) in
  let srcbuf = buf_u64(pcfg, 16) in
  let le = lst + i * 16 in
  let u = dr_q_push(qcfg, srcbuf, buf_u64(le, 0), buf_u64(le, 8)) in
  acc + (u & 0);

/// Find the index of the last '/' in a NUL-terminated path (packed as (done<<16)|(last+1)).
effect(mmap) fn dr_dir_slash_step(acc:int, i:int, path:int) -> int =
  (acc >> 16) != 0 ? acc : (
    let c = buf_byte(path, i) in
    c == 0 ? (acc | 65536) : (c == 47 ? (i + 1) : acc)
  );

/// Try reading an import path relative to the directory of base_path, updating pbuf when resolved.
effect(mmap, fs_ro, openat, read, close) fn dr_try_rel_import(pbuf:int, pl:int, rcfg:int, base_path:int, alt_buf:int, qcfg:int) -> int =
  (base_path == 0 || pl <= 0 || buf_byte(pbuf, 0) == 47) ? -1 : (
    let sl = iterate(dr_dir_slash_step, 255, 0, base_path) & 65535 in
    (sl <= 0 || sl + pl >= 255) ? -1 : (
      let ccfg = qcfg + 640 in
      let u0 = buf_set_u64(ccfg, 0, alt_buf) + buf_set_u64(ccfg, 8, base_path) in
      let c0 = iterate(dr_copy_cpath_step, sl, 0, ccfg) in
      let u1 = buf_set_u64(ccfg, 0, alt_buf + sl) + buf_set_u64(ccfg, 8, pbuf) in
      let c1 = iterate(dr_copy_cpath_step, pl, 0, ccfg) in
      let nul = buf_set_byte(alt_buf, sl + pl, 0) in
      let rn2 = dr_read_all(alt_buf + ((u0 + c0 + u1 + c1 + nul) & 0), 1048576, rcfg) in
      rn2 < 0 ? rn2 : (
        let uc = buf_set_u64(ccfg, 0, pbuf) + buf_set_u64(ccfg, 8, alt_buf) in
        let cp = iterate(dr_copy_cpath_step, sl + pl, 0, ccfg) in
        let nul2 = buf_set_byte(pbuf, sl + pl, 0) in
        let mc = buf_u64(qcfg, 0) in
        let mk = mc > 0 ? (
          let mcfg = qcfg + 672 in
          let um = buf_set_u64(mcfg, 0, buf_u64(qcfg, 24)) + buf_set_u64(mcfg, 8, buf_u64(qcfg, 32)) +
                   buf_set_u64(mcfg, 16, alt_buf) + buf_set_u64(mcfg, 24, sl + pl) in
          iterate(dr_mark_imp_mod_step, mc, 0, mcfg) + (um & 0)
        ) : 0 in
        rn2 + ((uc + cp + nul2 + mk) & 0)
      )
    )
  );

/// Resolve and read an import path, falling back to root_path and then the importing parent directory.
effect(mmap, fs_ro, openat, read, close) fn dr_read_import(pbuf:int, pl:int, rcfg:int, root_path:int, alt_buf:int, qcfg:int) -> int =
  let rn = dr_read_all(pbuf, 1048576, rcfg) in
  rn >= 0 ? rn : (
    let rn2 = dr_try_rel_import(pbuf, pl, rcfg, root_path, alt_buf, qcfg) in
    rn2 >= 0 ? rn2 : (
      let par = buf_u64(qcfg, 832) in
      (par == 0 || par == root_path) ? rn2 : dr_try_rel_import(pbuf, pl, rcfg, par, alt_buf, qcfg)
    )
  );

/// Execute one bounded BFS worklist step scanning imported files for fn/let defs and marking them already imported.
effect(mmap) fn dr_bfs_step(acc:int, _i:int, qcfg:int) -> int =
  let head = buf_u64(qcfg, 64) in
  let tail = buf_u64(qcfg, 72) in
  head >= tail ? acc : (
    let uh = buf_set_u64(qcfg, 64, head + 1) in
    let mc = buf_u64(qcfg, 0) in
    let q_paths = buf_u64(qcfg, 8) in
    let q_lens = buf_u64(qcfg, 16) in
    let mtab = buf_u64(qcfg, 24) in
    let mstr = buf_u64(qcfg, 32) in
    let dtab = buf_u64(qcfg, 40) in
    let q_tmp = buf_u64(qcfg, 48) in
    let pbuf = q_paths + head * 256 in
    let pl = buf_u64(q_lens, head * 8) in
    let mcfg = qcfg + 672 in
    let um0 = buf_set_u64(mcfg, 0, mtab) + buf_set_u64(mcfg, 8, mstr) +
              buf_set_u64(mcfg, 16, pbuf) + buf_set_u64(mcfg, 24, pl) in
    let mk = mc > 0 ? iterate(dr_mark_imp_mod_step, mc, 0, mcfg) : 0 in
    let rcfg = qcfg + 80 in
    let qp_tab = buf_u64(qcfg, 816) in
    let upar0 = buf_set_u64(qcfg, 832, qp_tab != 0 ? buf_u64(qp_tab, head * 8) : 0) in
    let rn = dr_read_import(pbuf, pl, rcfg, buf_u64(qcfg, 800), buf_u64(qcfg, 808), qcfg + (upar0 & 0)) in
    let uunres = rn < 0 ? buf_set_u64(qcfg, 56, buf_u64(qcfg, 56) + 1) : 0 in
    let us = rn > 0 ? (
      let ibuf = buf_u64(rcfg, 8) in
      let sub = qcfg + 128 in
      let u0 = buf_set_u64(sub, 0, ibuf) + buf_set_u64(sub, 8, rn) +
               buf_set_u64(sub, 16, 0) + buf_set_u64(sub, 32, dtab) +
               buf_set_u64(sub, 48, 0) + buf_set_u64(sub, 56, q_tmp) + buf_set_u64(sub, 64, 0) in
      let u1 = iterate(dr_scan_defs_step, rn + 1, 0, sub) in
      let ic = buf_u64(sub, 64) in
      let pcfg = qcfg + 768 in
      let up = ic > 0 ? (
        buf_set_u64(qcfg, 824, pbuf) + buf_set_u64(pcfg, 0, qcfg) + buf_set_u64(pcfg, 8, q_tmp) + buf_set_u64(pcfg, 16, ibuf) +
        iterate(dr_q_push_all_step, ic, 0, pcfg)
      ) : 0 in
      u0 + u1 + up
    ) : 0 in
    acc + ((uh + um0 + mk + uunres + us) & 0)
  );

/// Execute one iteration step for scan src.
effect(mmap) fn dr_scan_src_step(acc:int, _i:int, scfg:int) -> int =
  let len = buf_u64(scfg, 8) in
  let pos = buf_u64(scfg, 16) in
  pos >= len ? acc : (
    let buf = buf_u64(scfg, 0) in
    let mode = buf_u64(scfg, 48) in
    let c = buf_byte(buf, pos) in
    let c1 = (pos + 1 < len) ? buf_byte(buf, pos + 1) : 0 in
    mode == 1 ? (
      let u = buf_set_u64(scfg, 16, pos + 1) + (c == 10 ? buf_set_u64(scfg, 48, 0) : 0) in
      acc + (u & 0)
    ) : mode == 3 ? (
      c == 42 && c1 == 47 ? (
        let u = buf_set_u64(scfg, 16, pos + 2) + buf_set_u64(scfg, 48, 0) in
        acc + (u & 0)
      ) : (
        let u = buf_set_u64(scfg, 16, pos + 1) in
        acc + (u & 0)
      )
    ) : mode == 2 ? (
      c == 92 && pos + 1 < len ? (
        let u = buf_set_u64(scfg, 16, pos + 2) in
        acc + (u & 0)
      ) : c == 34 ? (
        let u = buf_set_u64(scfg, 16, pos + 1) + buf_set_u64(scfg, 48, 0) in
        acc + (u & 0)
      ) : (
        let u = buf_set_u64(scfg, 16, pos + 1) in
        acc + (u & 0)
      )
    ) : (
      c == 47 && c1 == 47 ? (
        let u = buf_set_u64(scfg, 16, pos + 2) + buf_set_u64(scfg, 48, 1) in
        acc + (u & 0)
      ) : c == 47 && c1 == 42 ? (
        let u = buf_set_u64(scfg, 16, pos + 2) + buf_set_u64(scfg, 48, 3) in
        acc + (u & 0)
      ) : c == 34 ? (
        let u = buf_set_u64(scfg, 16, pos + 1) + buf_set_u64(scfg, 48, 2) in
        acc + (u & 0)
      ) : dr_is_id_start(c) == 1 ? (
        let ic = scfg + 256 in
        let ui = buf_set_u64(ic, 0, buf) + buf_set_u64(ic, 8, pos) + buf_set_u64(ic, 16, len) in
        let rem = len - pos in
        let cap = rem > 128 ? 128 : rem in
        let il = iterate(dr_ident_len_step, cap, -1, ic) in
        let idlen = il >= 0 ? il : cap in
        let hit = idlen >= 3 && dr_is_builtin_id(buf + pos, idlen) == 0 && dr_dtab_has(scfg, buf + pos, idlen) == 0 ? dr_ht_lookup(scfg, buf + pos, idlen) : 0 in
        let um = hit > 0 ? (
          let midx = hit - 1 in
          let mtab = buf_u64(scfg, 40) in
          let abuf = buf_u64(scfg, 24) in
          let me = mtab + midx * 32 in
          let mo = buf_u64(me, 0) in
          let ml = buf_u64(me, 8) in
          buf_u64(me, 16) == 2 ? 0 : (
            buf_set_u64(me, 16, 1) +
            (abuf != 0 && dr_is_slice_mod(abuf, mo, ml) == 1 ? buf_set_u64(scfg, 56, 1) : 0) +
            (abuf != 0 && dr_is_sha_mod(abuf, mo, ml) == 1 ? buf_set_u64(scfg, 64, 1) : 0)
          )
        ) : 0 in
        let up = buf_set_u64(scfg, 16, pos + idlen) in
        acc + ((ui + um + up) & 0)
      ) : (
        let u = buf_set_u64(scfg, 16, pos + 1) in
        acc + (u & 0)
      )
    )
  );


/// Find the first module index with mtab[i].used != 0 and visited[i] == 0.
effect(mmap) fn dr_trans_find_step(acc:int, i:int, cfg:int) -> int =
  acc >= 0 ? acc : (
    let mtab = buf_u64(cfg, 0) in
    let vis = buf_u64(cfg, 8) in
    (buf_u64(mtab + i * 32, 16) != 0 && buf_byte(vis, i) == 0) ? i : -1
  );

/// Expand one unvisited active dependency's imports and symbol-matched deps into mtab.
effect(mmap, fs_ro, openat, read, close) fn dr_trans_pass_step(acc:int, _i:int, tcfg:int) -> int =
  buf_u64(tcfg, 128) != 0 ? acc : (
    let mc = buf_u64(tcfg, 0) in
    let mtab = buf_u64(tcfg, 16) in
    let vis = buf_u64(tcfg, 88) in
    let fcfg = buf_u64(tcfg, 144) in
    let uf = buf_set_u64(fcfg, 0, mtab) + buf_set_u64(fcfg, 8, vis) in
    let midx = iterate(dr_trans_find_step, mc, -1, fcfg + (uf & 0)) in
    midx < 0 ? (acc + (buf_set_u64(tcfg, 128, 1) & 0)) : (
      let mv = buf_set_byte(vis, midx, 1) in
      let mstr = buf_u64(tcfg, 24) in
      let me = mtab + midx * 32 in
      let mo = buf_u64(me, 0) in
      let ml = buf_u64(me, 8) in
      (ml <= 0 || ml >= 255) ? (acc + (mv & 0)) : (
        let cpath = buf_u64(tcfg, 96) in
        let ccfg = buf_u64(tcfg, 136) in
        let uc = buf_set_u64(ccfg, 0, cpath) + buf_set_u64(ccfg, 8, mstr + mo) in
        let cp = iterate(dr_copy_cpath_step, ml, 0, ccfg + (uc & 0)) + buf_set_byte(cpath, ml, 0) in
        let rcfg = buf_u64(tcfg, 112) in
        let qcfg = buf_u64(tcfg, 72) in
        let rn = dr_read_all(cpath + ((mv + cp) & 0), 1048576, rcfg) in
        rn < 0 ? (
          let uu = buf_set_u64(qcfg, 56, buf_u64(qcfg, 56) + 1) in
          acc + (uu & 0)
        ) : rn == 0 ? acc : (
          let ibuf = buf_u64(rcfg, 8) in
          let htab = buf_u64(tcfg, 8) in
          let dtab = buf_u64(tcfg, 32) in
          let q_tmp = buf_u64(tcfg, 56) in
          let dcfg = buf_u64(tcfg, 64) in
          let scfg2 = buf_u64(tcfg, 80) in
          let pcfg0 = buf_u64(tcfg, 120) in
          let alt_buf = buf_u64(tcfg, 104) in
          let zd = iterate(dr_zero_u64_step, 65536, 0, dtab) in
          let ud = buf_set_u64(dcfg, 0, ibuf) + buf_set_u64(dcfg, 8, rn) +
                   buf_set_u64(dcfg, 16, 0) + buf_set_u64(dcfg, 32, dtab) +
                   buf_set_u64(dcfg, 48, 0) + buf_set_u64(dcfg, 56, q_tmp) + buf_set_u64(dcfg, 64, 0) in
          let udx = iterate(dr_scan_defs_step, rn + 1, 0, dcfg) in
          let icnt = buf_u64(dcfg, 64) in
          let uq = buf_set_u64(qcfg, 64, 0) + buf_set_u64(qcfg, 72, 0) +
                   buf_set_u64(qcfg, 800, cpath) + buf_set_u64(qcfg, 808, alt_buf) + buf_set_u64(qcfg, 824, cpath) + buf_set_u64(qcfg, 832, 0) in
          let uen = icnt > 0 ? (
            buf_set_u64(pcfg0, 0, qcfg) + buf_set_u64(pcfg0, 8, q_tmp) + buf_set_u64(pcfg0, 16, ibuf) +
            iterate(dr_q_push_all_step, icnt, 0, pcfg0)
          ) : 0 in
          let uix = uen + iterate(dr_bfs_step, 64, 0, qcfg) in
          let us = buf_set_u64(scfg2, 0, ibuf) + buf_set_u64(scfg2, 8, rn) +
                   buf_set_u64(scfg2, 16, 0) + buf_set_u64(scfg2, 24, mstr) +
                   buf_set_u64(scfg2, 32, htab) + buf_set_u64(scfg2, 40, mtab) +
                   buf_set_u64(scfg2, 48, 0) + buf_set_u64(scfg2, 56, 0) + buf_set_u64(scfg2, 64, 0) +
                   buf_set_u64(scfg2, 72, dtab) in
          let ux = iterate(dr_scan_src_step, rn + 1, 0, scfg2) in
          acc + ((zd + ud + udx + uq + uix + us + ux) & 0)
        )
      )
    )
  );

/// Execute one iteration step for count used.
effect(mmap) fn dr_count_used_step(acc:int, i:int, mtab:int) -> int = acc + (buf_u64(mtab + i * 32, 16) == 1 ? 1 : 0);

/// Execute one iteration step for counting all transitive and missing deps.
effect(mmap) fn dr_count_all_deps_step(acc:int, i:int, mtab:int) -> int = acc + (buf_u64(mtab + i * 32, 16) != 0 ? 1 : 0);

/// Execute one iteration step for copy.
effect(mmap) fn dr_copy_step(acc:int, i:int, cfg:int) -> int =
  let dst = buf_u64(cfg, 0) in
  let src = buf_u64(cfg, 8) in
  let u = dr_sb(dst, i, buf_byte(src, i)) in
  acc + (u & 0);

/// Execute one iteration step for emit deps.
effect(mmap) fn dr_emit_deps_step(pos:int, i:int, ecfg:int) -> int =
  let mtab = buf_u64(ecfg, 0) in
  let me = mtab + i * 32 in
  let mst = buf_u64(me, 16) in
  let emit_it = buf_u64(ecfg, 24) == 1 ? (mst != 0 ? 1 : 0) : (mst == 1 ? 1 : 0) in
  emit_it == 0 ? pos : (
    let ob = buf_u64(ecfg, 8) in
    let abuf = buf_u64(ecfg, 16) in
    let mo = buf_u64(me, 0) in
    let ml = buf_u64(me, 8) in
    let u0 = buf_set_byte(ob, pos, 45) + buf_set_byte(ob, pos + 1, 45) + buf_set_byte(ob, pos + 2, 100) +
             buf_set_byte(ob, pos + 3, 101) + buf_set_byte(ob, pos + 4, 112) + buf_set_byte(ob, pos + 5, 32) in
    let ccfg = ecfg + 64 in
    let u1 = buf_set_u64(ccfg, 0, ob + pos + 6) + buf_set_u64(ccfg, 8, abuf + mo) in
    let u2 = iterate(dr_copy_step, ml, 0, ccfg) in
    let u3 = buf_set_byte(ob, pos + 6 + ml, 10) in
    pos + 7 + ml + ((u0 + u1 + u2 + u3) & 0)
  );

/// Format and emit emit to stdout.
effect(mmap) fn dr_emit(ob:int, ns_na:int, ndeps:int, h:int, scratch:int, with_deps:int) -> int =
  let nslice = ns_na >> 32 in
  let nsha = ns_na & 4294967295 in
  let u0 = (buf_set_u64(ob, 0, 5935551092327666503) & 0) + (buf_set_u64(ob, 7, 2325359668355089746) & 0) in
  let u1 = buf_set_byte(ob, 15, 115) + buf_set_byte(ob, 16, 108) + buf_set_byte(ob, 17, 105) + buf_set_byte(ob, 18, 99) +
           buf_set_byte(ob, 19, 101) + buf_set_byte(ob, 20, 61) + dr_sb(ob, 21, 48 + nslice) in
  let u2 = (buf_set_u64(ob, 22, 4410771375554851616) & 0) +
           dr_sb(ob, 30, 48 + nsha) in
  let p0 = with_deps == 1 ? (
    let ud = buf_set_byte(ob, 31, 32) + buf_set_byte(ob, 32, 100) + buf_set_byte(ob, 33, 101) +
             buf_set_byte(ob, 34, 112) + buf_set_byte(ob, 35, 115) + buf_set_byte(ob, 36, 61) in
    dr_wr_dec(ob, 37, ndeps) + (ud & 0)
  ) : 31 in
  let u3 = buf_set_byte(ob, p0, 32) + buf_set_byte(ob, p0 + 1, 104) + buf_set_byte(ob, p0 + 2, 97) +
           buf_set_byte(ob, p0 + 3, 115) + buf_set_byte(ob, p0 + 4, 104) + buf_set_byte(ob, p0 + 5, 61) in
  let p1 = dr_wr_hex64(ob, p0 + 6 + (u3 & 0), h, scratch) in
  let u4 = buf_set_byte(ob, p1, 10) in
  p1 + 1 + ((u0 + u1 + u2 + u4) & 0);


/// Execute one iteration step for fnv64 u64.
effect(mmap) fn dr_fnv64_u64_step(acc:int, i:int, b:int) -> int = (acc ^ buf_u64(b, i * 8)) * 1099511628211;

/// Helper function dr_fnv64_fast handling fnv64 fast.
effect(mmap) fn dr_fnv64_fast(b:int, len:int) -> int =
  let nw = len >> 3 in
  let h0 = iterate(dr_fnv64_u64_step, nw, 2166136261, b) in
  let rem = len & 7 in
  rem == 0 ? h0 : iterate(dr_fnv_step, rem, h0, b + (nw << 3));

/// Helper function dr_cache_path handling cache path.
effect(mmap) fn dr_cache_path(b:int) -> int =
  let u = buf_set_u64(b, 0, 8315666018247472175) + buf_set_u64(b, 8, 6879358834544108639) + buf_set_u64(b, 15, 31078117841139295) in
  b + (u & 0);

/// Execute one iteration step for read exact.
effect(mmap, read) fn dr_read_exact_step(acc:int, _i:int, cfg:int) -> int =
  acc != 0 ? acc : (
    let fd = buf_u64(cfg, 0) in
    let buf = buf_u64(cfg, 8) in
    let pos = buf_u64(cfg, 16) in
    let want = buf_u64(cfg, 24) in
    pos >= want ? 1 : (
      let rem = want - pos in
      let chunk = rem > 1048576 ? 1048576 : rem in
      let n = sys_read(fd, buf + pos, chunk) in
      n <= 0 ? -1 : (n > chunk ? -1 : (
        let u = buf_set_u64(cfg, 16, pos + n) in
        0 + (u & 0)
      ))
    )
  );

/// Low-level syscall helper for read exact.
effect(mmap, read) fn dr_read_exact(fd:int, buf:int, want:int, cfg:int) -> int =
  let u0 = buf_set_u64(cfg, 0, fd) + buf_set_u64(cfg, 8, buf) +
           buf_set_u64(cfg, 16, 0) + buf_set_u64(cfg, 24, want) in
  let r = iterate(dr_read_exact_step, 32, 0, cfg) in
  (r == 1 && buf_u64(cfg, 16) == want) ? 1 + (u0 & 0) : 0 + (u0 & 0);

/// Execute one iteration step for write exact.
effect(mmap, write) fn dr_write_exact_step(acc:int, _i:int, cfg:int) -> int =
  acc != 0 ? acc : (
    let fd = buf_u64(cfg, 0) in
    let buf = buf_u64(cfg, 8) in
    let pos = buf_u64(cfg, 16) in
    let want = buf_u64(cfg, 24) in
    pos >= want ? 1 : (
      let rem = want - pos in
      let chunk = rem > 1048576 ? 1048576 : rem in
      let n = sys_write(fd, buf + pos, chunk) in
      (n <= 0 || n > chunk) ? -1 : (
        let u = buf_set_u64(cfg, 16, pos + n) in
        0 + (u & 0)
      )
    )
  );

/// Low-level syscall helper for write exact.
effect(mmap, write) fn dr_write_exact(fd:int, buf:int, want:int, cfg:int) -> int =
  let u0 = buf_set_u64(cfg, 0, fd) + buf_set_u64(cfg, 8, buf) +
           buf_set_u64(cfg, 16, 0) + buf_set_u64(cfg, 24, want) in
  let r = iterate(dr_write_exact_step, 32, 0, cfg) in
  (r == 1 && buf_u64(cfg, 16) == want) ? 1 + (u0 & 0) : 0 + (u0 & 0);

/// Execute one iteration step for copy byte.
effect(mmap) fn dr_copy_byte_step(acc:int, i:int, cfg:int) -> int =
  let src = buf_u64(cfg, 0) in
  let dst = buf_u64(cfg, 8) in
  let u = dr_sb(dst, i, buf_byte(src, i)) in
  acc + (u & 0);

/// Execute one iteration step for pack mstr.
effect(mmap) fn dr_pack_mstr_step(acc:int, i:int, cfg:int) -> int =
  let mtab = buf_u64(cfg, 0) in
  let abuf = buf_u64(cfg, 8) in
  let mstr = buf_u64(cfg, 16) in
  let e = mtab + i * 32 in
  let mo = buf_u64(e, 0) in
  let ml = buf_u64(e, 8) in
  let clen = ml < 127 ? ml : 127 in
  let d = i * 128 in
  let u0 = buf_set_u64(cfg + 32, 0, abuf + mo) + buf_set_u64(cfg + 32, 8, mstr + d) in
  let u1 = iterate(dr_copy_byte_step, clen, 0, cfg + 32) in
  let u2 = buf_set_u64(e, 0, d) + buf_set_u64(e, 8, clen) in
  acc + ((u0 + u1 + u2) & 0);

/// Low-level syscall helper for stat tsv.
effect(mmap, fs_ro, openat, fstat, close) fn dr_stat_tsv(path:int, st:int) -> int =
  let fd = sys_openat(0 - 100, path, 131072, 0) in
  fd < 0 ? 0 : (
    let sr = sys_fstat(fd, st) in
    let cl = sys_close(fd) in
    sr == 0 ? 1 + (cl & 0) : 0 + (cl & 0)
  );

/// Read or parse cache load v2.
effect(mmap, fs_ro, openat, read, close) fn dr_cache_load_v2(cpath:int, sz:int, ms_mns:int, ino:int, hdr:int, cfg:int) -> int =
  let ms = ms_mns >> 30 in
  let mns = ms_mns & 1073741823 in
  let fd = sys_openat(0 - 100, cpath, 131072, 0) in
  fd < 0 ? 0 : (
    let ok = dr_read_exact(fd, hdr, 606256, cfg) in
    let cl = sys_close(fd) in
    let mc = (ok == 1 &&
              sz > 0 &&
              ino > 0 &&
              buf_u64(hdr, 0) == 15015224075899719 &&
              buf_u64(hdr, 8) == sz &&
              buf_u64(hdr, 16) == ms &&
              buf_u64(hdr, 24) == mns &&
              buf_u64(hdr, 32) == ino &&
              buf_u64(hdr, 40) > 0 &&
              buf_u64(hdr, 40) <= 510) ? buf_u64(hdr, 40) : 0 in
    mc + (cl & 0)
  );

/// Compare or query eq explain flag.
effect(mmap) fn dr_eq_explain_flag(p:int) -> int =
  buf_u64(p, 0) == 7593469677035400493 && buf_u64(p, 2) == 31078114590226533 ? 1 : 0;

/// Helper function dr_cstr_len handling cstr len.
effect(mmap) fn dr_cstr_len(p:int) -> int = bslice_cstr_len(p, 128);

/// Write or encode wr cstr.
effect(mmap) fn dr_wr_cstr(dst:int, pos:int, src:int, sl:int, ccfg:int) -> int =
  let u0 = buf_set_u64(ccfg, 0, dst + pos) + buf_set_u64(ccfg, 8, src) in
  let u1 = iterate(dr_copy_step, sl, 0, ccfg) in
  pos + sl + ((u0 + u1) & 0);

/// Execute one iteration step for explain.
effect(mmap) fn dr_explain_step(acc:int, _i:int, cfg:int) -> int =
  let abuf = buf_u64(cfg, 0) in
  let alen = buf_u64(cfg, 8) in
  let pos = buf_u64(cfg, 16) in
  pos >= alen ? acc : (
    let nl_lim = pos + 512 < alen ? pos + 512 : alen in
    let nl = dr_find_char(abuf, pos, nl_lim, 10, cfg + 128) in
    let nxt = nl < alen ? nl + 1 : alen in
    let up = buf_set_u64(cfg, 16, nxt) in
    buf_byte(abuf, pos) == 35 ? acc + (up & 0) : (
      let col = dr_find_char(abuf, pos, nl, 58, cfg + 128) in
      let t1 = dr_find_char(abuf, pos, nl, 9, cfg + 128) in
      col >= t1 || t1 >= nl ? acc + (up & 0) : (
        let so = t1 + 1 in
        let t2 = dr_find_char(abuf, so, nl, 9, cfg + 128) in
        let sl = t2 - so in
        let syml = buf_u64(cfg, 32) in
        sl != syml || dr_eq_bytes(abuf + so, buf_u64(cfg, 24), syml, cfg + 128) == 0 ? acc + (up & 0) : (
          let ml = col - pos in
          let tier = dr_mod_tier(abuf, pos, ml) in
          tier == 0 ? acc + (up & 0) : (
            let ob = buf_u64(cfg, 40) in
            let opos = buf_u64(cfg, 48) in
            let ccfg = cfg + 192 in
            let p1 = buf_set_u64(ob, opos, 8243110640450031437) + buf_set_byte(ob, opos + 8, 61) + dr_sb(ob, opos + 9, 48 + tier) + buf_set_byte(ob, opos + 10, 32) in
            let p2 = dr_wr_cstr(ob, opos + 11, abuf + pos, ml, ccfg) in
            let p3 = buf_set_byte(ob, p2, 10) in
            let uo = opos + 11 + ml + 1 < 65000 ? buf_set_u64(cfg, 48, p2 + 1) : 0 in
            let cnt = buf_u64(cfg, 56) + 1 in
            let uc = buf_set_u64(cfg, 56, cnt) in
            let bt = buf_u64(cfg, 64) in
            let ub = tier > bt ? (
              buf_set_u64(cfg, 64, tier) + buf_set_u64(cfg, 72, 0) +
              buf_set_u64(cfg, 80, pos) + buf_set_u64(cfg, 88, ml)
            ) : (tier == bt && (buf_u64(cfg, 88) != ml || dr_eq_bytes(abuf + buf_u64(cfg, 80), abuf + pos, ml, ccfg) == 0) ? (
              buf_set_u64(cfg, 72, 1)
            ) : 0) in
            acc + ((up + p1 + p3 + uo + uc + ub) & 0)
          )
        )
      )
    )
  );

/// Low-level syscall helper for eq stats flag.
effect(mmap) fn dr_eq_stats_flag(p:int) -> int =
  buf_u64(p, 0) == 32497584236080429 ? 1 : 0;

/// Compare or query eq coll flag.
effect(mmap) fn dr_eq_coll_flag(p:int) -> int =
  buf_u64(p, 0) == 8316297399897369901 && buf_u64(p, 5) == 32491047111321964 ? 1 : 0;

/// Execute one iteration step for ht stats.
effect(mmap) fn dr_ht_stats_step(acc:int, i:int, cfg:int) -> int =
  let htab = buf_u64(cfg, 0) in
  let slot = htab + i * 16 in
  let meta = buf_u64(slot, 8) in
  let occ = (meta >> 32) & 4294967295 in
  occ == 0 ? acc : (
    let tier = (meta >> 16) & 3 in
    let amb = (meta >> 18) & 1 in
    let u0 = buf_set_u64(cfg, 8, buf_u64(cfg, 8) + 1) in
    let u1 = amb == 1 ? (
      tier == 3 ? buf_set_u64(cfg, 40, buf_u64(cfg, 40) + 1) :
      tier == 2 ? buf_set_u64(cfg, 48, buf_u64(cfg, 48) + 1) :
      (
        let ma = buf_u64(cfg, 64) in
        let mi = occ - 1 in
        let um = (ma > 0 && mi >= 0 && mi < 510) ? buf_set_u64(ma, mi * 8, buf_u64(ma, mi * 8) + 1) : 0 in
        buf_set_u64(cfg, 56, buf_u64(cfg, 56) + 1) + (um & 0)
      )
    ) : (
      tier == 3 ? buf_set_u64(cfg, 16, buf_u64(cfg, 16) + 1) :
      tier == 2 ? buf_set_u64(cfg, 24, buf_u64(cfg, 24) + 1) :
      buf_set_u64(cfg, 32, buf_u64(cfg, 32) + 1)
    ) in
    acc + ((u0 + u1) & 0)
  );

/// Execute one iteration step for zero u64.
effect(mmap) fn dr_zero_u64_step(acc:int, i:int, b:int) -> int =
  let u = buf_set_u64(b, i * 8, 0) in acc + (u & 0);

/// Execute one iteration step for pick top.
effect(mmap) fn dr_pick_top_step(acc:int, i:int, cfg:int) -> int =
  let ma = buf_u64(cfg, 0) in
  let v = buf_u64(ma, i * 8) in
  v > buf_u64(cfg, 8) ? (
    let u = buf_set_u64(cfg, 8, v) + buf_set_u64(cfg, 16, i) in acc + (u & 0)
  ) : acc;

/// Execute one iteration step for emit top coll.
effect(mmap) fn dr_emit_top_coll_step(acc:int, _k:int, cfg:int) -> int =
  let ma = buf_u64(cfg, 0) in
  let mc = buf_u64(cfg, 24) in
  let u0 = buf_set_u64(cfg, 8, 0) + buf_set_u64(cfg, 16, 0) in
  let up = iterate(dr_pick_top_step, mc, 0, cfg) in
  let bv = buf_u64(cfg, 8) in
  bv <= 0 ? acc + ((u0 + up) & 0) : (
    let bi = buf_u64(cfg, 16) in
    let uz = buf_set_u64(ma, bi * 8, 0) in
    let mtab = buf_u64(cfg, 32) in
    let mstr = buf_u64(cfg, 40) in
    let ob = buf_u64(cfg, 48) in
    let e = mtab + bi * 32 in
    let mo = buf_u64(e, 0) in
    let ml = buf_u64(e, 8) in
    let p = acc in
    let uw = buf_set_u64(ob, p, 4922237989436542787) + buf_set_u64(ob, p + 7, 4428285784271036484) in
    let p1 = dr_wr_dec(ob, p + 15, bv) in
    let us = buf_set_byte(ob, p1, 32) in
    let p2 = dr_wr_cstr(ob, p1 + 1, mstr + mo, ml, cfg + 64) in
    let un = buf_set_byte(ob, p2, 10) in
    p2 + 1 + ((u0 + up + uz + uw + us + un) & 0)
  );

/// Write or encode wr lit sp.
effect(mmap) fn dr_wr_lit_sp(ob:int, p:int, w6:int) -> int =
  let u = dr_sb(ob, p, w6 & 255) + dr_sb(ob, p + 1, (w6 >> 8) & 255) + dr_sb(ob, p + 2, (w6 >> 16) & 255) +
          dr_sb(ob, p + 3, (w6 >> 24) & 255) + dr_sb(ob, p + 4, (w6 >> 32) & 255) + dr_sb(ob, p + 5, (w6 >> 40) & 255) in
  p + 6 + (u & 0);

/// Helper function dr_cache_tmp_path handling cache tmp path.
effect(mmap) fn dr_cache_tmp_path(tpath:int, pid:int) -> int =
  let u = buf_set_u64(tpath, 0, 8315666018247472175) + buf_set_u64(tpath, 8, 6879358834544108639) + buf_set_u64(tpath, 15, 3345727443585824351) in
  let p = dr_wr_dec(tpath, 23, pid > 0 ? pid : 0) in
  let u2 = buf_set_byte(tpath, p, 0) in
  tpath + ((u + u2) & 0);

/// Helper function dr_cache_save_v2 handling cache save v2.
effect(mmap, fs_rw, openat, write, close, rename, unlink, getpid) fn dr_cache_save_v2(cpath:int, sz_mc:int, ms_mns:int, th:int, hdr:int, cfg:int) -> int =
  let sz = sz_mc >> 16 in
  let mc = sz_mc & 65535 in
  let ms = ms_mns >> 30 in
  let mns = ms_mns & 1073741823 in
  (mc <= 0 || mc > 510 || sz <= 0 || th <= 0) ? 0 : (
    let tpath = dr_cache_tmp_path(cfg + 128, sys_getpid()) in
    let fd = sys_openat(0 - 100, tpath, 131649, 420) in
    fd < 0 ? 0 : (
      let u0 = buf_set_u64(hdr, 0, 15015224075899719) +
               buf_set_u64(hdr, 8, sz) +
               buf_set_u64(hdr, 16, ms) +
               buf_set_u64(hdr, 24, mns) +
               buf_set_u64(hdr, 32, th) +
               buf_set_u64(hdr, 40, mc) in
      let ok = dr_write_exact(fd, hdr, 606256, cfg) in
      let cl = sys_close(fd) in
      (ok == 1 && cl == 0) ? (
        let rn = sys_rename(tpath, cpath) in
        rn == 0 ? 1 + (u0 & 0) : (let ul = sys_unlink(tpath) in 0 + ((u0 + ul) & 0))
      ) : (
        let ul = sys_unlink(tpath) in
        0 + ((u0 + ul) & 0)
      )
    )
  );

/// Entry point for gs_dep_resolver CLI.
effect(mmap, fs_ro, fs_rw, openat, fstat, read, write, close, rename, unlink, getpid, exit_group) fn main() -> int =
  let mem = sys_mmap_rw(2097152) in
  let argc = cli_argc() in
  let is_exp = argc >= 3 ? dr_eq_explain_flag(cli_argv_ptr(1)) : 0 in
  let is_stats = (is_exp == 0 && argc >= 2) ? dr_eq_stats_flag(cli_argv_ptr(1)) : 0 in
  let is_coll = (is_exp == 0 && is_stats == 0 && argc >= 2) ? dr_eq_coll_flag(cli_argv_ptr(1)) : 0 in
  let is_st = (is_exp == 1 || is_stats == 1 || is_coll == 1) ? 0 : (argc >= 2 ? dr_eq_st(cli_argv_ptr(1)) : 1) in
  is_exp == 1 ? (
    let sym_p = cli_argv_ptr(2) in
    let syml = dr_cstr_len(sym_p) in
    let idx_p = (argc >= 5 && dr_eq_idx_flag(cli_argv_ptr(3)) == 1) ? cli_argv_ptr(4) : dr_def_atlas(mem + 4096) in
    let acfg = mem + 16384 in
    let an = dr_read_all(idx_p, 8388608, acfg) in
    an <= 0 ? sys_exit(2) : (
      let abuf = buf_u64(acfg, 8) in
      let ob = mem + 720896 in
      let cfg = mem + 32768 in
      let u0 = buf_set_u64(cfg, 0, abuf) + buf_set_u64(cfg, 8, an) +
               buf_set_u64(cfg, 16, 0) + buf_set_u64(cfg, 24, sym_p) +
               buf_set_u64(cfg, 32, syml) + buf_set_u64(cfg, 40, ob) +
               buf_set_u64(cfg, 48, 0) + buf_set_u64(cfg, 56, 0) +
               buf_set_u64(cfg, 64, 0) + buf_set_u64(cfg, 72, 0) +
               buf_set_u64(cfg, 80, 0) + buf_set_u64(cfg, 88, 0) in
      let ux = iterate(dr_explain_step, 65536, 0, cfg) in
      let p0 = buf_u64(cfg, 48) in
      let cnt = buf_u64(cfg, 56) in
      let bt = buf_u64(cfg, 64) in
      let amb = buf_u64(cfg, 72) in
      let u1 = buf_set_u64(ob, p0, 8243110640451011922) + buf_set_byte(ob, p0 + 8, 61) + dr_sb(ob, p0 + 9, 48 + bt) + buf_set_byte(ob, p0 + 10, 32) +
               buf_set_byte(ob, p0 + 11, 97) + buf_set_byte(ob, p0 + 12, 109) + buf_set_byte(ob, p0 + 13, 98) + buf_set_byte(ob, p0 + 14, 105) +
               buf_set_byte(ob, p0 + 15, 103) + buf_set_byte(ob, p0 + 16, 61) + dr_sb(ob, p0 + 17, 48 + amb) + buf_set_byte(ob, p0 + 18, 32) +
               buf_set_byte(ob, p0 + 19, 99) + buf_set_byte(ob, p0 + 20, 111) + buf_set_byte(ob, p0 + 21, 117) + buf_set_byte(ob, p0 + 22, 110) +
               buf_set_byte(ob, p0 + 23, 116) + buf_set_byte(ob, p0 + 24, 61) in
      let p1 = dr_wr_dec(ob, p0 + 25, cnt) in
      let p2 = (cnt > 0 && amb == 0) ? (
        let uw = buf_set_byte(ob, p1, 32) + buf_set_byte(ob, p1 + 1, 119) + buf_set_byte(ob, p1 + 2, 105) + buf_set_byte(ob, p1 + 3, 110) + buf_set_byte(ob, p1 + 4, 61) in
        dr_wr_cstr(ob, p1 + 5, abuf + buf_u64(cfg, 80), buf_u64(cfg, 88), cfg + 192) + (uw & 0)
      ) : p1 in
      let u2 = buf_set_byte(ob, p2, 10) in
      let w = sys_write(1, ob + ((u0 + ux + u1 + u2) & 0), p2 + 1) in
      sys_exit(cnt == 0 ? 1 : (w == p2 + 1 ? 0 : 1))
    )
  ) : (is_stats == 1 || is_coll == 1) ? (
    let idx_path = (argc >= 4 && dr_eq_idx_flag(cli_argv_ptr(2)) == 1) ? cli_argv_ptr(3) : dr_def_atlas(mem + 4096) in
    let chdr = mem + 65488 in
    let htab = mem + 65536 in
    let mtab = mem + 589824 in
    let mstr = mem + 606208 in
    let icfg = mem + 24576 in
    let st_buf = mem + 49664 in
    let cpath = dr_cache_path(mem + 49152) in
    let ccfg = mem + 49280 in
    let st_ok = dr_stat_tsv(idx_path, st_buf) in
    let tsz = st_ok == 1 ? buf_u64(st_buf, 48) : 0 in
    let tms = st_ok == 1 ? buf_u64(st_buf, 88) : 0 in
    let tmns = st_ok == 1 ? buf_u64(st_buf, 96) : 0 in
    let tino = st_ok == 1 ? buf_u64(st_buf, 8) : 0 in
    (st_ok != 1 || tsz <= 0 || tino <= 0) ? sys_exit(2) : (
      let mc_hit = dr_cache_load_v2(cpath, tsz, (tms << 30) | (tmns & 1073741823), tino, chdr, ccfg) in
      let atl_cfg = mem + 16384 in
      let mc = mc_hit > 0 ? mc_hit : (
        let an = dr_read_all(idx_path, 8388608, atl_cfg) in
        an <= 0 ? 0 : (
          let abuf = buf_u64(atl_cfg, 8) in
          let ui = buf_set_u64(icfg, 0, abuf) + buf_set_u64(icfg, 8, an) +
                   buf_set_u64(icfg, 16, 0) + buf_set_u64(icfg, 24, htab) +
                   buf_set_u64(icfg, 32, mtab) + buf_set_u64(icfg, 40, 0) in
          let zh = iterate(dr_zero_u64_step, 65536, 0, htab) in
          let up = iterate(dr_parse_atlas_step, 65536, 0, icfg) + (zh & 0) in
          let m = buf_u64(icfg, 40) in
          let pcfg = mem + 50000 in
          let upk = buf_set_u64(pcfg, 0, mtab) + buf_set_u64(pcfg, 8, abuf) + buf_set_u64(pcfg, 16, mstr) in
          let pm = m > 0 ? iterate(dr_pack_mstr_step, m, 0, pcfg) : 0 in
          let sv = dr_cache_save_v2(cpath, (an << 16) | (m & 65535), (tms << 30) | (tmns & 1073741823), tino, chdr, ccfg) in
          m + ((ui + up + upk + pm + sv) & 0)
        )
      ) in
      mc <= 0 ? sys_exit(2) : (
        let ma = mem + 851968 in
        let uz = is_coll == 1 ? iterate(dr_zero_u64_step, 512, 0, ma) : 0 in
        let scfg = mem + 32768 in
        let u0 = buf_set_u64(scfg, 0, htab) + buf_set_u64(scfg, 8, 0) +
                 buf_set_u64(scfg, 16, 0) + buf_set_u64(scfg, 24, 0) +
                 buf_set_u64(scfg, 32, 0) + buf_set_u64(scfg, 40, 0) +
                 buf_set_u64(scfg, 48, 0) + buf_set_u64(scfg, 56, 0) +
                 buf_set_u64(scfg, 64, is_coll == 1 ? ma : 0) in
        let hs = iterate(dr_ht_stats_step, 32768, 0, scfg) in
        let ob = mem + 720896 in
        let hit = mc_hit > 0 ? 1 : 0 in
        let p0 = (buf_set_u64(ob, 0, 6860486657679053639) & 0) in
        let p1 = is_coll == 1 ? (
          let u = (buf_set_u64(ob, 8, 5713189176573972291) & 0) + (buf_set_u64(ob, 10, 6002822529679969356) & 0) in
          18 + (u & 0)
        ) : (
          let u = buf_set_byte(ob, 8, 83) + buf_set_byte(ob, 9, 84) + buf_set_byte(ob, 10, 65) +
                  buf_set_byte(ob, 11, 84) + buf_set_byte(ob, 12, 83) in
          13 + (u & 0)
        ) in
        let p2 = buf_set_byte(ob, p1, 32) + buf_set_byte(ob, p1 + 1, 104) + buf_set_byte(ob, p1 + 2, 105) + buf_set_byte(ob, p1 + 3, 116) + buf_set_byte(ob, p1 + 4, 61) + dr_sb(ob, p1 + 5, 48 + hit) in
        let q0 = dr_wr_lit_sp(ob, p1 + 6, 67565815557408) in
        let q1 = dr_wr_dec(ob, q0, mc) in
        let q2 = dr_wr_lit_sp(ob, q1, 67501408089376) in
        let q3 = dr_wr_dec(ob, q2, buf_u64(scfg, 8)) in
        let q4 = dr_wr_lit_sp(ob, q3, 67574317675552) in
        let q5 = dr_wr_dec(ob, q4, buf_u64(scfg, 16)) in
        let q6 = dr_wr_lit_sp(ob, q5, 67574317610016) in
        let q7 = dr_wr_dec(ob, q6, buf_u64(scfg, 24)) in
        let q8 = dr_wr_lit_sp(ob, q7, 67574317544480) in
        let q9 = dr_wr_dec(ob, q8, buf_u64(scfg, 32)) in
        let r0 = dr_wr_lit_sp(ob, q9, 67488418198560) in
        let r1 = dr_wr_dec(ob, r0, buf_u64(scfg, 56)) in
        let r2 = dr_wr_lit_sp(ob, r1, 67488418264096) in
        let r3 = dr_wr_dec(ob, r2, buf_u64(scfg, 48)) in
        let r4 = dr_wr_lit_sp(ob, r3, 67488418329632) in
        let r5 = dr_wr_dec(ob, r4, buf_u64(scfg, 40)) in
        let r6 = buf_set_byte(ob, r5, 32) + buf_set_byte(ob, r5 + 1, 105) + buf_set_byte(ob, r5 + 2, 110) + buf_set_byte(ob, r5 + 3, 111) + buf_set_byte(ob, r5 + 4, 61) in
        let r7 = dr_wr_dec(ob, r5 + 5, tino) in
        let r8 = buf_set_byte(ob, r7, 32) + buf_set_byte(ob, r7 + 1, 115) + buf_set_byte(ob, r7 + 2, 122) + buf_set_byte(ob, r7 + 3, 61) in
        let r9 = dr_wr_dec(ob, r7 + 4, tsz) in
        let un = buf_set_byte(ob, r9, 10) in
        let ml0 = r9 + 1 + ((uz + u0 + hs + p0 + p2 + r6 + r8 + un) & 0) in
        let ml = is_coll == 1 ? (
          let tcfg = mem + 860160 in
          let ut = buf_set_u64(tcfg, 0, ma) + buf_set_u64(tcfg, 24, mc) +
                   buf_set_u64(tcfg, 32, mtab) + buf_set_u64(tcfg, 40, mstr) +
                   buf_set_u64(tcfg, 48, ob) in
          iterate(dr_emit_top_coll_step, 20, ml0, tcfg) + (ut & 0)
        ) : ml0 in
        let w = sys_write(1, ob, ml) in
        sys_exit(w == ml ? 0 : 1)
      )
    )
  ) : is_st == 1 ? (
    let tb = mem in
    let sc = mem + 1024 in
    let u0 = (buf_set_u64(tb, 0, 7448783786338972514) & 0) in
    let ns = dr_needs_slice(tb, 8, sc) in
    let na = dr_needs_sha(tb, 8, sc) in
    let h = dr_fnv64(tb, 8) in
    let ob = mem + 512 in
    let ml = dr_emit(ob, (ns << 32) | (na & 4294967295), 0, h, sc, 0) in
    let w = (ns == 1 && na == 0) ? sys_write(1, ob + (u0 & 0), ml) : 0 in
    sys_exit(ns == 1 && na == 0 && w == ml ? 0 : 1)
  ) : (
    let a1_all = argc >= 2 ? dr_eq_all_deps_flag(cli_argv_ptr(1)) : 0 in
    let all_deps = a1_all == 1 ? 1 : (
      (argc == 3 && dr_eq_all_deps_flag(cli_argv_ptr(2)) == 1) ? 1 : (
      (argc == 5 && dr_eq_all_deps_flag(cli_argv_ptr(2)) == 1 && dr_eq_idx_flag(cli_argv_ptr(3)) == 1) ? 1 : (
      (argc == 5 && dr_eq_idx_flag(cli_argv_ptr(2)) == 1 && dr_eq_all_deps_flag(cli_argv_ptr(4)) == 1) ? 1 : 0))) in
    let bad_args = argc > 5 ? 1 : (
      a1_all == 1 ? (
        argc == 3 ? 0 : (argc == 5 && dr_eq_idx_flag(cli_argv_ptr(3)) == 1 ? 0 : 1)
      ) : (
        argc == 2 ? 0 : (
        argc == 3 ? (dr_eq_all_deps_flag(cli_argv_ptr(2)) == 1 ? 0 : 1) : (
        argc == 4 ? (dr_eq_idx_flag(cli_argv_ptr(2)) == 1 ? 0 : 1) : (
        argc == 5 ? (
          (dr_eq_all_deps_flag(cli_argv_ptr(2)) == 1 && dr_eq_idx_flag(cli_argv_ptr(3)) == 1) ||
          (dr_eq_idx_flag(cli_argv_ptr(2)) == 1 && dr_eq_all_deps_flag(cli_argv_ptr(4)) == 1) ? 0 : 1
        ) : 1)))
      )) in
    bad_args == 1 ? sys_exit(2) : (
    let path = a1_all == 1 ? cli_argv_ptr(2) : cli_argv_ptr(1) in
    let idx_path = a1_all == 1 ? (
      argc == 5 ? cli_argv_ptr(4) : dr_def_atlas(mem + 4096)
    ) : (
      argc == 4 ? cli_argv_ptr(3) : (
      (argc == 5 && dr_eq_all_deps_flag(cli_argv_ptr(2)) == 1) ? cli_argv_ptr(4) : (
      (argc == 5 && dr_eq_idx_flag(cli_argv_ptr(2)) == 1) ? cli_argv_ptr(3) : dr_def_atlas(mem + 4096)))
    ) in
    let src_cfg = mem + 8192 in
    let n = dr_read_all(path, 1048576, src_cfg) in
    n <= 0 ? sys_exit(2) : (
      let buf = buf_u64(src_cfg, 8) in
      let sc = mem + 1024 in
      let h = dr_fnv64(buf, n) in
      let chdr = mem + 65488 in
      let htab = mem + 65536 in
      let mtab = mem + 589824 in
      let mstr = mem + 606208 in
      let icfg = mem + 24576 in
      let scfg = mem + 32768 in
      let st_buf = mem + 49664 in
      let cpath = dr_cache_path(mem + 49152) in
      let ccfg = mem + 49280 in
      let st_ok = dr_stat_tsv(idx_path, st_buf) in
      let tsz = st_ok == 1 ? buf_u64(st_buf, 48) : 0 in
      let tms = st_ok == 1 ? buf_u64(st_buf, 88) : 0 in
      let tmns = st_ok == 1 ? buf_u64(st_buf, 96) : 0 in
      let tino = st_ok == 1 ? buf_u64(st_buf, 8) : 0 in
      let mc_hit = (st_ok == 1 && tsz > 0) ? dr_cache_load_v2(cpath, tsz, (tms << 30) | (tmns & 1073741823), tino, chdr, ccfg) : 0 in
      let atl_cfg = mem + 16384 in
      let an = mc_hit > 0 ? tsz : (st_ok == 1 ? dr_read_all(idx_path, 8388608, atl_cfg) : 0) in
      let dtab = mem + 1048576 in
      let q_paths = mem + 1572864 in
      let q_lens = mem + 1589248 in
      let q_tmp = mem + 1589760 in
      let dcfg = mem + 1590784 in
      let qcfg = mem + 1591808 in
      let pcfg0 = mem + 1593856 in
      let mc = mc_hit > 0 ? (
        let zd = iterate(dr_zero_u64_step, 65536, 0, dtab) in
        let ud = buf_set_u64(dcfg, 0, buf) + buf_set_u64(dcfg, 8, n) +
                 buf_set_u64(dcfg, 16, 0) + buf_set_u64(dcfg, 32, dtab) +
                 buf_set_u64(dcfg, 48, 0) + buf_set_u64(dcfg, 56, q_tmp) + buf_set_u64(dcfg, 64, 0) in
        let udx = iterate(dr_scan_defs_step, n + 1, 0, dcfg) in
        let icnt = buf_u64(dcfg, 64) in
        let uic = buf_set_u64(qcfg, 0, mc_hit) + buf_set_u64(qcfg, 8, q_paths) +
                  buf_set_u64(qcfg, 16, q_lens) + buf_set_u64(qcfg, 24, mtab) +
                  buf_set_u64(qcfg, 32, mstr) + buf_set_u64(qcfg, 40, dtab) +
                  buf_set_u64(qcfg, 48, q_tmp) + buf_set_u64(qcfg, 56, 0) + buf_set_u64(qcfg, 64, 0) + buf_set_u64(qcfg, 72, 0) + buf_set_u64(qcfg, 800, path) + buf_set_u64(qcfg, 808, mem + 1594880) + buf_set_u64(qcfg, 816, mem + 1595392) + buf_set_u64(qcfg, 824, path) + buf_set_u64(qcfg, 832, 0) in
        let uen = icnt > 0 ? (
          buf_set_u64(pcfg0, 0, qcfg) + buf_set_u64(pcfg0, 8, q_tmp) + buf_set_u64(pcfg0, 16, buf) +
          iterate(dr_q_push_all_step, icnt, 0, pcfg0)
        ) : 0 in
        let uix = uen + iterate(dr_bfs_step, 64, 0, qcfg) in
        let us = buf_set_u64(scfg, 0, buf) + buf_set_u64(scfg, 8, n) +
                 buf_set_u64(scfg, 16, 0) + buf_set_u64(scfg, 24, mstr) +
                 buf_set_u64(scfg, 32, htab) + buf_set_u64(scfg, 40, mtab) +
                 buf_set_u64(scfg, 48, 0) + buf_set_u64(scfg, 56, 0) + buf_set_u64(scfg, 64, 0) +
                 buf_set_u64(scfg, 72, dtab) in
        let ux = iterate(dr_scan_src_step, n + 1, 0, scfg) in
        mc_hit + ((zd + ud + udx + uic + uix + us + ux) & 0)
      ) : (an > 0 ? (
        let abuf = buf_u64(atl_cfg, 8) in
        let th = dr_fnv64_fast(abuf, an) in
        let ui = buf_set_u64(icfg, 0, abuf) + buf_set_u64(icfg, 8, an) +
                 buf_set_u64(icfg, 16, 0) + buf_set_u64(icfg, 24, htab) +
                 buf_set_u64(icfg, 32, mtab) + buf_set_u64(icfg, 40, 0) in
        let zh = iterate(dr_zero_u64_step, 65536, 0, htab) in
        let up = iterate(dr_parse_atlas_step, 65536, 0, icfg) + (zh & 0) in
        let m = buf_u64(icfg, 40) in
        let pcfg = mem + 50000 in
        let upk = buf_set_u64(pcfg, 0, mtab) + buf_set_u64(pcfg, 8, abuf) + buf_set_u64(pcfg, 16, mstr) in
        let pm = m > 0 ? iterate(dr_pack_mstr_step, m, 0, pcfg) : 0 in
        let sv = dr_cache_save_v2(cpath, (an << 16) | (m & 65535), (tms << 30) | (tmns & 1073741823), tino, chdr, ccfg) + (th & 0) in
        let zd = iterate(dr_zero_u64_step, 65536, 0, dtab) in
        let ud = buf_set_u64(dcfg, 0, buf) + buf_set_u64(dcfg, 8, n) +
                 buf_set_u64(dcfg, 16, 0) + buf_set_u64(dcfg, 32, dtab) +
                 buf_set_u64(dcfg, 48, 0) + buf_set_u64(dcfg, 56, q_tmp) + buf_set_u64(dcfg, 64, 0) in
        let udx = iterate(dr_scan_defs_step, n + 1, 0, dcfg) in
        let icnt = buf_u64(dcfg, 64) in
        let uic = buf_set_u64(qcfg, 0, m) + buf_set_u64(qcfg, 8, q_paths) +
                  buf_set_u64(qcfg, 16, q_lens) + buf_set_u64(qcfg, 24, mtab) +
                  buf_set_u64(qcfg, 32, mstr) + buf_set_u64(qcfg, 40, dtab) +
                  buf_set_u64(qcfg, 48, q_tmp) + buf_set_u64(qcfg, 56, 0) + buf_set_u64(qcfg, 64, 0) + buf_set_u64(qcfg, 72, 0) + buf_set_u64(qcfg, 800, path) + buf_set_u64(qcfg, 808, mem + 1594880) + buf_set_u64(qcfg, 816, mem + 1595392) + buf_set_u64(qcfg, 824, path) + buf_set_u64(qcfg, 832, 0) in
        let uen = icnt > 0 ? (
          buf_set_u64(pcfg0, 0, qcfg) + buf_set_u64(pcfg0, 8, q_tmp) + buf_set_u64(pcfg0, 16, buf) +
          iterate(dr_q_push_all_step, icnt, 0, pcfg0)
        ) : 0 in
        let uix = uen + iterate(dr_bfs_step, 64, 0, qcfg) in
        let us = buf_set_u64(scfg, 0, buf) + buf_set_u64(scfg, 8, n) +
                 buf_set_u64(scfg, 16, 0) + buf_set_u64(scfg, 24, mstr) +
                 buf_set_u64(scfg, 32, htab) + buf_set_u64(scfg, 40, mtab) +
                 buf_set_u64(scfg, 48, 0) + buf_set_u64(scfg, 56, 0) + buf_set_u64(scfg, 64, 0) +
                 buf_set_u64(scfg, 72, dtab) in
        let ux = iterate(dr_scan_src_step, n + 1, 0, scfg) + ((zd + ud + udx + uic + uix) & 0) in
        m + ((ui + up + upk + pm + sv + us + ux) & 0)
      ) : 0) in
      let tr_done = (all_deps == 1 && mc > 0) ? (
        let vis = mem + 1600000 in
        let zv = iterate(dr_zero_u64_step, 64, 0, vis) in
        let tcfg = mem + 1600512 in
        let ut = buf_set_u64(tcfg, 0, mc) + buf_set_u64(tcfg, 8, htab) +
                 buf_set_u64(tcfg, 16, mtab) + buf_set_u64(tcfg, 24, mstr) +
                 buf_set_u64(tcfg, 32, dtab) + buf_set_u64(tcfg, 40, q_paths) +
                 buf_set_u64(tcfg, 48, q_lens) + buf_set_u64(tcfg, 56, q_tmp) +
                 buf_set_u64(tcfg, 64, dcfg) + buf_set_u64(tcfg, 72, qcfg) +
                 buf_set_u64(tcfg, 80, mem + 1602048) + buf_set_u64(tcfg, 88, vis) +
                 buf_set_u64(tcfg, 96, mem + 1601024) + buf_set_u64(tcfg, 104, mem + 1601536) +
                 buf_set_u64(tcfg, 112, mem + 1601792) + buf_set_u64(tcfg, 120, mem + 1601856) +
                 buf_set_u64(tcfg, 128, 0) + buf_set_u64(tcfg, 136, mem + 1601920) +
                 buf_set_u64(tcfg, 144, mem + 1601952) in
        let tx = iterate(dr_trans_pass_step, 64, 0, tcfg + ((zv + ut) & 0)) in
        (tx & 0)
      ) : 0 in
      let ndeps = mc > 0 ? ((all_deps == 1 ? iterate(dr_count_all_deps_step, mc, 0, mtab) : iterate(dr_count_used_step, mc, 0, mtab)) + (tr_done & 0)) : 0 in
      let ob = mem + 720896 in
      let unres = mc > 0 ? buf_u64(qcfg, 56) : 0 in
      (all_deps == 1 && unres > 0) ? (
        let eu = buf_set_u64(ob, 0, 5935551092327666503) +
                 buf_set_u64(ob, 8, 5070847942392238917) +
                 buf_set_u64(ob, 16, 7310026594507835713) +
                 buf_set_u64(ob, 24, 2323123369734336371) in
        let ep = dr_wr_dec(ob + (eu & 0), 31, unres) in
        let en = ep + 1 + (buf_set_byte(ob, ep, 10) & 0) in
        let ew = sys_write(2, ob, en) in
        sys_exit(1 + (ew & 0))
      ) : (
        let ns = an > 0 ? buf_u64(scfg, 56) : dr_needs_slice(buf, n, sc) in
        let na = an > 0 ? buf_u64(scfg, 64) : dr_needs_sha(buf, n, sc) in
        let p0 = dr_emit(ob, (ns << 32) | (na & 4294967295), ndeps, h, sc, 1) in
        let ecfg = mem + 40960 in
        let ue = buf_set_u64(ecfg, 0, mtab) + buf_set_u64(ecfg, 8, ob) + buf_set_u64(ecfg, 16, mc > 0 ? mstr : 0) + buf_set_u64(ecfg, 24, all_deps) in
        let ml = mc > 0 ? iterate(dr_emit_deps_step, mc, p0, ecfg) : p0 in
        let w = sys_write(1, ob + (ue & 0), ml) in
        sys_exit(w == ml ? 0 : 1)
      )
    )
    )
  );
