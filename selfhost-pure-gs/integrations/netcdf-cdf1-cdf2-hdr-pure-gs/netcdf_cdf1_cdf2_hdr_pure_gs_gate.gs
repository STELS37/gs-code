// netcdf_cdf1_cdf2_hdr_pure_gs_gate.gs
// Unidata NetCDF-3 Classic ("CDF\x01") / 64-bit Offset ("CDF\x02") big-endian header,
// numrecs, dim_list (NC_DIMENSION=0x0A), gatt_list (NC_ATTRIBUTE=0x0C),
// var_list (NC_VARIABLE=0x0B) & XDR 4-byte padded name validator.
// Output header at s[0..4]: MAGIC=0x4E434446 ("NCDF"), PASS, FAIL, TOTAL, ALL_OK.

fn b(s: ints, idx: int) -> int = ints_get(s, 1000 + idx, 0) & 255;

fn setb(s: ints, idx: int, v: int) -> ints = ints_set(s, 1000 + idx, v & 255);

fn be32_ovf(s: ints, off: int) -> int = b(s, off) >= 128 ? 1 : 0;

fn be32(s: ints, off: int) -> int =
  b(s, off) * 16777216 + b(s, off + 1) * 65536 + b(s, off + 2) * 256 + b(s, off + 3);

fn pad4(n: int) -> int = (n + 3) & (-4);

fn is_cdf_magic(s: ints) -> int =
  b(s, 0) != 67 ? 0 :
  b(s, 1) != 68 ? 0 :
  b(s, 2) != 70 ? 0 : 1;

fn is_type_ok(t: int) -> int = (t >= 1 ? (t <= 6 ? 1 : 0) : 0);

fn clear_step(s: ints, i: int, _p: int) -> ints = setb(s, i, 0);

fn clear_buf(s: ints, n: int) -> ints = iterate(clear_step, n, s, 0);

fn put_be32(s: ints, off: int, v: int) -> ints =
  setb(
    setb(
      setb(
        setb(s, off, (v >> 24) & 127),
        off + 1, (v >> 16) & 255),
      off + 2, (v >> 8) & 255),
    off + 3, v & 255);

fn put_be32_raw(s: ints, off: int, a: int, c: int, d: int, e: int) -> ints =
  setb(setb(setb(setb(s, off, a), off + 1, c), off + 2, d), off + 3, e);

fn put_hdr(s: ints, ver: int, numrecs: int) -> ints =
  let s1 = setb(setb(setb(setb(s, 0, 67), 1, 68), 2, 70), 3, ver) in
  put_be32(s1, 4, numrecs);

fn put_list_hdr(s: ints, off: int, tag: int, nelems: int) -> ints =
  put_be32(put_be32(s, off, tag), off + 4, nelems);

fn put_xdr_name(s: ints, off: int, nlen: int) -> ints =
  let s1 = put_be32(s, off, nlen) in
  let s2 = nlen >= 1 ? setb(s1, off + 4, 120) : s1 in
  nlen >= 2 ? setb(s2, off + 5, 121) : s2;

fn make_empty_cdf(s: ints, ver: int, numrecs: int) -> ints =
  let s0 = clear_buf(s, 256) in
  let s1 = put_hdr(s0, ver, numrecs) in
  let s2 = put_list_hdr(s1, 8, 0, 0) in
  let s3 = put_list_hdr(s2, 16, 0, 0) in
  put_list_hdr(s3, 24, 0, 0);

// Verify padding bytes after an XDR string of length nlen starting at off+4
fn check_pad(s: ints, str_off: int, nlen: int) -> int =
  let plen = pad4(nlen) in
  let p0 = nlen < plen ? b(s, str_off + nlen) : 0 in
  let p1 = nlen + 1 < plen ? b(s, str_off + nlen + 1) : 0 in
  let p2 = nlen + 2 < plen ? b(s, str_off + nlen + 2) : 0 in
  (p0 | p1 | p2) == 0 ? 0 : 9;

// Validate XDR name at off; returns 0=OK else error code (6/7/8/9)
fn check_xdr_name(s: ints, off: int, blen: int) -> int =
  off + 4 > blen ? 6 :
  be32_ovf(s, off) == 1 ? 7 :
  let nlen = be32(s, off) in
  nlen == 0 ? 7 :
  nlen > 64 ? 7 :
  off + 4 + pad4(nlen) > blen ? 8 :
  check_pad(s, off + 4, nlen);

// Check list header at off; returns 0=OK else 4 (bad tag) / 5 (bad count) / 6 (trunc)
fn check_list_hdr(s: ints, off: int, blen: int, want_tag: int) -> int =
  off + 8 > blen ? 6 :
  be32_ovf(s, off) == 1 ? 4 :
  let tag = be32(s, off) in
  (tag != 0 ? (tag != want_tag ? 1 : 0) : 0) == 1 ? 4 :
  be32_ovf(s, off + 4) == 1 ? 5 :
  let cnt = be32(s, off + 4) in
  tag == 0 ? (cnt == 0 ? 0 : 5) :
  (cnt >= 1 ? (cnt <= 32 ? 0 : 5) : 5);

// State slots for flat iterate() walks:
//   s[20] = offset
//   s[21] = rc
//   s[22] = buf_len
//   s[23] = version (1 or 2)
fn dim_step(s: ints, _i: int, _p: int) -> ints =
  let rc = ints_get(s, 21, 0) in
  let off = ints_get(s, 20, 0) in
  let blen = ints_get(s, 22, 0) in
  let nerr = rc != 0 ? rc : check_xdr_name(s, off, blen) in
  let nlen = (rc == 0 ? (nerr == 0 ? be32(s, off) : 0) : 0) in
  let after_name = (rc == 0 ? (nerr == 0 ? (off + 4 + pad4(nlen)) : off) : off) in
  let err = (rc == 0 ? (nerr == 0 ? (after_name + 4 > blen ? 6 : (be32_ovf(s, after_name) == 1 ? 9 : 0)) : nerr) : rc) in
  let n_off = err == 0 ? (after_name + 4) : off in
  let s1 = ints_set(s, 21, err) in
  ints_set(s1, 20, n_off);

fn attr_size(t: int, ne: int) -> int =
  t == 1 ? ne :
  t == 2 ? ne :
  t == 3 ? (ne * 2) :
  t == 4 ? (ne * 4) :
  t == 5 ? (ne * 4) :
  (ne * 8);

fn check_gatt_entry(s: ints, off: int, blen: int) -> int =
  let nerr = check_xdr_name(s, off, blen) in
  nerr != 0 ? nerr :
  let an = off + 4 + pad4(be32(s, off)) in
  an + 8 > blen ? 6 :
  be32_ovf(s, an) == 1 ? 9 :
  be32_ovf(s, an + 4) == 1 ? 5 :
  let t = be32(s, an) in
  let ne = be32(s, an + 4) in
  is_type_ok(t) == 0 ? 9 :
  ne > 64 ? 5 :
  an + 8 + pad4(attr_size(t, ne)) > blen ? 6 : 0;

fn gatt_step(s: ints, _i: int, _p: int) -> ints =
  let rc = ints_get(s, 21, 0) in
  let off = ints_get(s, 20, 0) in
  let blen = ints_get(s, 22, 0) in
  let err = rc != 0 ? rc : check_gatt_entry(s, off, blen) in
  let ok = (rc == 0 ? (err == 0 ? 1 : 0) : 0) in
  let an = ok == 1 ? (off + 4 + pad4(be32(s, off))) : off in
  let n_off = ok == 1 ? (an + 8 + pad4(attr_size(be32(s, an), be32(s, an + 4)))) : off in
  let s1 = ints_set(s, 21, err) in
  ints_set(s1, 20, n_off);

fn check_var_entry(s: ints, off: int, blen: int, ver: int) -> int =
  let nerr = check_xdr_name(s, off, blen) in
  nerr != 0 ? nerr :
  let an = off + 4 + pad4(be32(s, off)) in
  an + 4 > blen ? 6 :
  be32_ovf(s, an) == 1 ? 5 :
  let nd = be32(s, an) in
  nd > 4 ? 5 :
  let av = an + 4 + nd * 4 in
  let tail = ver == 2 ? 16 : 12 in
  av + 8 + tail > blen ? 6 :
  let vtag = be32_ovf(s, av) == 1 ? 99 : be32(s, av) in
  let vcnt = be32_ovf(s, av + 4) == 1 ? 99 : be32(s, av + 4) in
  (vtag != 0 ? 1 : (vcnt != 0 ? 1 : 0)) == 1 ? 4 :
  let vt = be32_ovf(s, av + 8) == 1 ? 0 : be32(s, av + 8) in
  is_type_ok(vt) == 0 ? 9 :
  be32_ovf(s, av + 12) == 1 ? 9 : 0;

fn var_step(s: ints, _i: int, _p: int) -> ints =
  let rc = ints_get(s, 21, 0) in
  let off = ints_get(s, 20, 0) in
  let blen = ints_get(s, 22, 0) in
  let ver = ints_get(s, 23, 1) in
  let err = rc != 0 ? rc : check_var_entry(s, off, blen, ver) in
  let ok = (rc == 0 ? (err == 0 ? 1 : 0) : 0) in
  let an = ok == 1 ? (off + 4 + pad4(be32(s, off))) : off in
  let tail = ver == 2 ? 16 : 12 in
  let n_off = ok == 1 ? (an + 4 + be32(s, an) * 4 + 8 + tail) : off in
  let s1 = ints_set(s, 21, err) in
  ints_set(s1, 20, n_off);

fn run_list(s: ints, want_tag: int, kind: int) -> ints =
  let rc = ints_get(s, 21, 0) in
  let off = ints_get(s, 20, 0) in
  let blen = ints_get(s, 22, 0) in
  let herr = rc != 0 ? rc : check_list_hdr(s, off, blen, want_tag) in
  let ok = (rc == 0 ? (herr == 0 ? 1 : 0) : 0) in
  let tag = ok == 1 ? be32(s, off) : 0 in
  let cnt = (ok == 1 ? (tag != 0 ? be32(s, off + 4) : 0) : 0) in
  let n_off = ok == 1 ? (off + 8) : off in
  let s1 = ints_set(s, 21, herr) in
  let s2 = ints_set(s1, 20, n_off) in
  kind == 1 ? iterate(dim_step, cnt, s2, 0) :
  kind == 2 ? iterate(gatt_step, cnt, s2, 0) :
  iterate(var_step, cnt, s2, 0);

fn pick_hdr_err(len_ok: int, mok: int, vok: int) -> int =
  len_ok == 0 ? 1 :
  mok == 0 ? 2 :
  vok == 0 ? 3 : 0;

// Return codes in s[10]:
//   0 = OK
//   1 = truncated header (buf_len < 20)
//   2 = bad magic (!= "CDF")
//   3 = bad version (not in {1, 2})
//   4 = invalid section tag
//   5 = bad nelems count (non-zero on ABSENT, 0 or >32 on present, overflow)
//   6 = truncated section header / entry
//   7 = bad XDR name length (overflow, 0, or >64)
//   8 = OOB XDR padded name
//   9 = non-zero XDR pad byte / invalid nc_type / overflow dim_len or vsize
fn validate_ncdf(s: ints, buf_len: int) -> ints =
  let len_ok = buf_len >= 20 ? 1 : 0 in
  let mok = len_ok == 1 ? is_cdf_magic(s) : 0 in
  let ver = len_ok == 1 ? b(s, 3) : 0 in
  let vok = (len_ok == 1 ? (ver == 1 ? 1 : (ver == 2 ? 1 : 0)) : 0) in
  let hdr_err = pick_hdr_err(len_ok, mok, vok) in
  let s1 = ints_set(s, 20, 8) in
  let s2 = ints_set(s1, 21, hdr_err) in
  let s3 = ints_set(s2, 22, buf_len) in
  let s4 = ints_set(s3, 23, ver) in
  let s5 = run_list(s4, 10, 1) in
  let s6 = run_list(s5, 12, 2) in
  let s7 = run_list(s6, 11, 3) in
  ints_set(s7, 10, ints_get(s7, 21, 0));

fn rec_vec(s: ints, vid: int, expected: int) -> ints =
  let got = ints_get(s, 10, -1) in
  let p = ints_get(s, 1, 0) in
  let f = ints_get(s, 2, 0) in
  let t = ints_get(s, 3, 0) in
  let np = got == expected ? (p + 1) : p in
  let nf = got == expected ? f : (f + 1) in
  let s1 = ints_set(s, 100 + vid, got) in
  let s2 = ints_set(s1, 1, np) in
  let s3 = ints_set(s2, 2, nf) in
  ints_set(s3, 3, t + 1);

fn make_with_dim(s: ints, ver: int, nlen: int) -> ints =
  let s0 = clear_buf(s, 256) in
  let s1 = put_hdr(s0, ver, 0) in
  let s2 = put_list_hdr(s1, 8, 10, 1) in
  let s3 = put_xdr_name(s2, 16, nlen) in
  let off_dl = 20 + pad4(nlen) in
  let s4 = put_be32(s3, off_dl, 10) in
  let s5 = put_list_hdr(s4, off_dl + 4, 0, 0) in
  put_list_hdr(s5, off_dl + 12, 0, 0);

fn make_with_gatt(s: ints, ver: int, t: int, ne: int) -> ints =
  let s0 = clear_buf(s, 256) in
  let s1 = put_hdr(s0, ver, 1) in
  let s2 = put_list_hdr(s1, 8, 0, 0) in
  let s3 = put_list_hdr(s2, 16, 12, 1) in
  let s4 = put_xdr_name(s3, 24, 3) in
  let s5 = put_be32(s4, 32, t) in
  let s6 = put_be32(s5, 36, ne) in
  let off_v = 40 + pad4(attr_size(t, ne)) in
  put_list_hdr(s6, off_v, 0, 0);

fn make_with_var(s: ints, ver: int, nd: int, vt: int) -> ints =
  let s0 = clear_buf(s, 256) in
  let s1 = put_hdr(s0, ver, 0) in
  let s2 = put_list_hdr(s1, 8, 0, 0) in
  let s3 = put_list_hdr(s2, 16, 0, 0) in
  let s4 = put_list_hdr(s3, 24, 11, 1) in
  let s5 = put_xdr_name(s4, 32, 2) in
  let s6 = put_be32(s5, 40, nd) in
  let av = 44 + nd * 4 in
  let s7 = put_list_hdr(s6, av, 0, 0) in
  let s8 = put_be32(s7, av + 8, vt) in
  put_be32(s8, av + 12, 64);

fn main(s: ints) -> ints =
  let st = ints_set(s, 0, 1313031238) in
  let st = ints_set(st, 1, 0) in
  let st = ints_set(st, 2, 0) in
  let st = ints_set(st, 3, 0) in
  let st = ints_set(st, 4, 0) in

  // 0..3: Valid empty CDF-1 / CDF-2 (numrecs=0, 42, streaming 0xFFFFFFFF)
  let st = rec_vec(validate_ncdf(make_empty_cdf(st, 1, 0), 32), 0, 0) in
  let st = rec_vec(validate_ncdf(make_empty_cdf(st, 2, 0), 32), 1, 0) in
  let st = rec_vec(validate_ncdf(make_empty_cdf(st, 1, 42), 32), 2, 0) in
  let st = rec_vec(validate_ncdf(put_be32_raw(make_empty_cdf(st, 2, 0), 4, 255, 255, 255, 255), 32), 3, 0) in

  // 4..7: Valid dim_list with XDR padding (nlen=1, 2, 4, 5)
  let st = rec_vec(validate_ncdf(make_with_dim(st, 1, 1), 44), 4, 0) in
  let st = rec_vec(validate_ncdf(make_with_dim(st, 1, 2), 44), 5, 0) in
  let st = rec_vec(validate_ncdf(make_with_dim(st, 2, 4), 44), 6, 0) in
  let st = rec_vec(validate_ncdf(make_with_dim(st, 2, 5), 48), 7, 0) in

  // 8..11: Valid gatt_list across NC types (BYTE=1, CHAR=2, INT=4, DOUBLE=6)
  let st = rec_vec(validate_ncdf(make_with_gatt(st, 1, 1, 3), 52), 8, 0) in
  let st = rec_vec(validate_ncdf(make_with_gatt(st, 1, 2, 5), 56), 9, 0) in
  let st = rec_vec(validate_ncdf(make_with_gatt(st, 2, 4, 2), 56), 10, 0) in
  let st = rec_vec(validate_ncdf(make_with_gatt(st, 2, 6, 1), 56), 11, 0) in

  // 12..15: Valid var_list (CDF-1/2, nd=0/1/2/4)
  let st = rec_vec(validate_ncdf(make_with_var(st, 1, 0, 4), 64), 12, 0) in
  let st = rec_vec(validate_ncdf(make_with_var(st, 1, 1, 5), 68), 13, 0) in
  let st = rec_vec(validate_ncdf(make_with_var(st, 2, 2, 6), 76), 14, 0) in
  let st = rec_vec(validate_ncdf(make_with_var(st, 2, 4, 3), 84), 15, 0) in

  // 16: Valid full CDF-2 with dim + gatt + var
  let st = clear_buf(st, 256) in
  let st = put_hdr(st, 2, 10) in
  let st = put_list_hdr(st, 8, 10, 1) in
  let st = put_be32(put_xdr_name(st, 16, 3), 24, 5) in
  let st = put_list_hdr(st, 28, 12, 1) in
  let st = put_be32(put_be32(put_xdr_name(st, 36, 1), 44, 4), 48, 1) in
  let st = put_list_hdr(st, 56, 11, 1) in
  let st = put_be32(put_xdr_name(st, 64, 2), 72, 1) in
  let st = put_be32(put_be32(put_list_hdr(st, 80, 0, 0), 88, 5), 92, 128) in
  let st = rec_vec(validate_ncdf(st, 104), 16, 0) in

  // 17: Valid multi-dim (count=2)
  let st = clear_buf(st, 256) in
  let st = put_hdr(st, 1, 0) in
  let st = put_list_hdr(st, 8, 10, 2) in
  let st = put_be32(put_xdr_name(st, 16, 1), 24, 10) in
  let st = put_be32(put_xdr_name(st, 28, 2), 36, 20) in
  let st = put_list_hdr(st, 40, 0, 0) in
  let st = put_list_hdr(st, 48, 0, 0) in
  let st = rec_vec(validate_ncdf(st, 56), 17, 0) in

  // 18..20: Truncated header (< 20 bytes: 0, 12, 19)
  let st = make_empty_cdf(st, 1, 0) in
  let st = rec_vec(validate_ncdf(st, 0), 18, 1) in
  let st = rec_vec(validate_ncdf(st, 12), 19, 1) in
  let st = rec_vec(validate_ncdf(st, 19), 20, 1) in

  // 21..23: Bad magic (byte 0/1/2)
  let st = rec_vec(validate_ncdf(setb(make_empty_cdf(st, 1, 0), 0, 65), 32), 21, 2) in
  let st = rec_vec(validate_ncdf(setb(make_empty_cdf(st, 1, 0), 1, 65), 32), 22, 2) in
  let st = rec_vec(validate_ncdf(setb(make_empty_cdf(st, 1, 0), 2, 65), 32), 23, 2) in

  // 24..26: Bad version (0, 3, 5 [CDF-5 rejected])
  let st = rec_vec(validate_ncdf(setb(make_empty_cdf(st, 1, 0), 3, 0), 32), 24, 3) in
  let st = rec_vec(validate_ncdf(setb(make_empty_cdf(st, 1, 0), 3, 3), 32), 25, 3) in
  let st = rec_vec(validate_ncdf(setb(make_empty_cdf(st, 1, 0), 3, 5), 32), 26, 3) in

  // 27..30: Invalid section tags (dim=11, gatt=10, var=12, dim=99)
  let st = rec_vec(validate_ncdf(put_list_hdr(make_empty_cdf(st, 1, 0), 8, 11, 1), 32), 27, 4) in
  let st = rec_vec(validate_ncdf(put_list_hdr(make_empty_cdf(st, 1, 0), 16, 10, 1), 32), 28, 4) in
  let st = rec_vec(validate_ncdf(put_list_hdr(make_empty_cdf(st, 1, 0), 24, 12, 1), 32), 29, 4) in
  let st = rec_vec(validate_ncdf(put_list_hdr(make_empty_cdf(st, 1, 0), 8, 99, 1), 32), 30, 4) in

  // 31..34: Bad nelems (ABSENT with count=1, present with count=0, count=33, bit-31 ovf)
  let st = rec_vec(validate_ncdf(put_list_hdr(make_empty_cdf(st, 1, 0), 8, 0, 1), 32), 31, 5) in
  let st = rec_vec(validate_ncdf(put_list_hdr(make_empty_cdf(st, 1, 0), 8, 10, 0), 32), 32, 5) in
  let st = rec_vec(validate_ncdf(put_list_hdr(make_empty_cdf(st, 1, 0), 8, 10, 33), 32), 33, 5) in
  let st = rec_vec(validate_ncdf(setb(put_list_hdr(make_empty_cdf(st, 1, 0), 8, 10, 1), 12, 128), 32), 34, 5) in

  // 35..36: Truncated list header (buf_len=23, 31)
  let st = make_empty_cdf(st, 1, 0) in
  let st = rec_vec(validate_ncdf(st, 23), 35, 6) in
  let st = rec_vec(validate_ncdf(st, 31), 36, 6) in

  // 37..39: Bad XDR name length (0, 65, bit-31 ovf)
  let st = rec_vec(validate_ncdf(put_be32(make_with_dim(st, 1, 1), 16, 0), 44), 37, 7) in
  let st = rec_vec(validate_ncdf(put_be32(make_with_dim(st, 1, 1), 16, 65), 128), 38, 7) in
  let st = rec_vec(validate_ncdf(setb(make_with_dim(st, 1, 1), 16, 128), 44), 39, 7) in

  // 40: OOB XDR padded name (nlen=5 needs 28, given 25)
  let st = rec_vec(validate_ncdf(make_with_dim(st, 1, 5), 25), 40, 8) in

  // 41..43: Non-zero XDR pad byte, bad gatt nc_type=7, bad var nc_type=0
  let st = rec_vec(validate_ncdf(setb(make_with_dim(st, 1, 1), 23, 1), 44), 41, 9) in
  let st = rec_vec(validate_ncdf(make_with_gatt(st, 1, 7, 1), 56), 42, 9) in
  let st = rec_vec(validate_ncdf(make_with_var(st, 1, 0, 0), 64), 43, 9) in

  let ok_all = (ints_get(st, 2, 1) == 0 ? (ints_get(st, 3, 0) == 44 ? 1 : 0) : 0) in
  ints_set(st, 4, ok_all);
