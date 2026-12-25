// Pure-GS replacement for gs_vscode_view_guard.c (C-FREEZE: zero C).
// Non-recursive bounded-region validators (zero recursion, zero libc, DET=true).
// Frame ABI v1 (--ordinal -1 --regions 1 --scalars 0 --geo 64,0,0,0,0,0,0,0 --region-result):
//   buf[0] = mode:
//     0 = validate_uri(scheme_id=buf[1], plen=buf[2], qlen=buf[3], path=buf[4..], query=buf[4+plen..])
//         scheme_id: 1=file, 2=gs-view, other=unsupported
//     1 = check_save_guard(dirty=buf[1], has_restored=buf[2], base_ok=buf[3], rest_ok=buf[4], match_flag=buf[5])

fn vg_lower(c: int) -> int =
  (c >= 65 && c <= 90) ? (c + 32) : c;

fn vg_ends_gs_ci(buf: ints, off: int, n: int) -> int =
  (n < 3) ? 0 :
  ((ints_get(buf, off + n - 3, 0) == 46 &&
    vg_lower(ints_get(buf, off + n - 2, 0)) == 103 &&
    vg_lower(ints_get(buf, off + n - 1, 0)) == 115) ? 1 : 0);

fn vg_safe_vid_char(c: int) -> int =
  ((c >= 97 && c <= 122) || (c >= 65 && c <= 90) || (c >= 48 && c <= 57) || c == 45 || c == 95) ? 1 : 0;

fn vg_sv1(buf: ints, i: int, end_i: int) -> int =
  (i >= end_i) ? 1 : vg_safe_vid_char(ints_get(buf, i, 0));

fn vg_sv4(buf: ints, i: int, end_i: int) -> int =
  vg_sv1(buf, i, end_i) * vg_sv1(buf, i + 1, end_i) * vg_sv1(buf, i + 2, end_i) * vg_sv1(buf, i + 3, end_i);

fn vg_sv16(buf: ints, i: int, end_i: int) -> int =
  vg_sv4(buf, i, end_i) * vg_sv4(buf, i + 4, end_i) * vg_sv4(buf, i + 8, end_i) * vg_sv4(buf, i + 12, end_i);

fn vg_sv64(buf: ints, i: int, end_i: int) -> int =
  vg_sv16(buf, i, end_i) * vg_sv16(buf, i + 16, end_i) * vg_sv16(buf, i + 32, end_i) * vg_sv16(buf, i + 48, end_i);

fn vg_up1(buf: ints, i: int, end_i: int) -> int =
  (i >= end_i) ? 0 :
  (let c = ints_get(buf, i, 0) in
   ((c < 32 || c == 127) || (i + 1 < end_i && c == 46 && ints_get(buf, i + 1, 0) == 46)) ? 1 : 0);

fn vg_up4(buf: ints, i: int, end_i: int) -> int =
  vg_up1(buf, i, end_i) + vg_up1(buf, i + 1, end_i) + vg_up1(buf, i + 2, end_i) + vg_up1(buf, i + 3, end_i);

fn vg_up16(buf: ints, i: int, end_i: int) -> int =
  vg_up4(buf, i, end_i) + vg_up4(buf, i + 4, end_i) + vg_up4(buf, i + 8, end_i) + vg_up4(buf, i + 12, end_i);

fn vg_up64(buf: ints, i: int, end_i: int) -> int =
  vg_up16(buf, i, end_i) + vg_up16(buf, i + 16, end_i) + vg_up16(buf, i + 32, end_i) + vg_up16(buf, i + 48, end_i);

fn vg_validate_uri(buf: ints, scheme: int, plen: int, qlen: int) -> int =
  (plen <= 0 || plen > 4096) ? 1 :
  (vg_up64(buf, 4, 4 + plen) != 0 ? 2 :
  (vg_ends_gs_ci(buf, 4, plen) != 1 ? 3 :
  (scheme == 1 ? (qlen == 0 ? 0 : 4) :
  (scheme == 2 ?
    ((qlen > 0 && qlen <= 128 && vg_sv64(buf, 4 + plen, 4 + plen + qlen) == 1) ? 0 : 5) :
  6))));

fn vg_save_guard(dirty: int, has_rest: int, base_ok: int, rest_ok: int, eq_flag: int) -> int =
  dirty == 1 ? 1 :
  (dirty != 0 ? 2 :
  (base_ok != 1 ? 3 :
  (has_rest != 0 ? ((rest_ok != 1) ? 4 : (eq_flag != 1 ? 5 : 0)) : 0)));

fn vg_res(buf: ints, rc: int, code: int) -> ints =
  let b0 = ints_set(buf, 0, rc) in
  ints_set(b0, 1, code);

fn gs_vscode_view_guard(buf: ints) -> ints =
  let mode = ints_get(buf, 0, -1) in
  mode == 0 ?
    (let e = vg_validate_uri(buf, ints_get(buf, 1, 0), ints_get(buf, 2, 0), ints_get(buf, 3, 0)) in
     vg_res(buf, e == 0 ? 0 : 1, e)) :
  (mode == 1 ?
    (let e = vg_save_guard(ints_get(buf, 1, -1), ints_get(buf, 2, 0), ints_get(buf, 3, 0), ints_get(buf, 4, 0), ints_get(buf, 5, 0)) in
     vg_res(buf, e == 0 ? 0 : 1, e)) :
  vg_res(buf, 2, -1));
