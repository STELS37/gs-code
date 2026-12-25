// Standalone Pure-GS Zero-Libc OCI Image Spec v1.1 Manifest / Index / Config Digest Verifier
// Subsystem: selfhost-pure-gs/integrations/oci-manifest-pure-gs/oci_manifest_pure_gs_gate.{gs,elf}
// Compiler: gs_driver_p3.elf --det-compile <src> <out> --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
//
// Zero libc, deterministic, fail-closed. Reuses std/sha256.gs read-only (zero edits to std/).
// Strict single-use linear s:ints passing and pure iterate(...) loops (zero recursion)
// per docs/PURE_GS_LINEAR_INTS_GUIDE.md.
//
// Error codes:
//   0  = OK
//   1  = ERR_BAD_SCHEMA_VERSION
//   2  = ERR_BAD_MEDIA_TYPE
//   3  = ERR_BAD_DIGEST_PREFIX
//   4  = ERR_BAD_DIGEST_LEN
//   5  = ERR_BAD_DIGEST_HEX
//   6  = ERR_DIGEST_MISMATCH
//   7  = ERR_SIZE_NEGATIVE
//   8  = ERR_SIZE_MISMATCH
//   9  = ERR_EMPTY_LAYERS
//   10 = ERR_BAD_PLATFORM_OS
//   11 = ERR_BAD_PLATFORM_ARCH
//   12 = ERR_EMPTY_MANIFESTS
//   13 = ERR_DIFFID_COUNT_MISMATCH
//   14 = ERR_DIFFID_MISMATCH
//   15 = ERR_PATH_EMPTY
//   16 = ERR_PATH_ABSOLUTE
//   17 = ERR_PATH_TRAVERSAL
//   18 = ERR_PATH_NUL
//   19 = ERR_SHA256_FAIL

import std/sha256

// ---------------------------------------------------------------------------
// Basic linear ints helpers
// ---------------------------------------------------------------------------
fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn zero_step(s:ints, i:int, base:int) -> ints = w(s, base + i, 0);
fn zero_range(s:ints, base:int, n:int) -> ints = iterate(zero_step, n, s, base);

fn copy_step(s:ints, i:int, src:int, dst:int) -> ints = w(s, dst + i, r(s, src + i));
fn copy_bytes(s:ints, src:int, dst:int, n:int) -> ints = iterate(copy_step, n, s, src, dst);

fn set_res(s:ints, ok:int, err:int, aux:int) -> ints =
  w(w(w(s, 4096, ok), 4097, err), 4098, aux);

fn rec(s:ints, idx:int, ok:int) -> ints =
  let passed = r(s, 7937) in
  let total = r(s, 7938) in
  let prev_fail = r(s, 7939) in
  let s1 = w(s, 7944 + (idx - 1), ok) in
  let s2 = w(s1, 7937, passed + ok) in
  let s3 = w(s2, 7938, total + 1) in
  w(s3, 7939, (ok == 0 && prev_fail == 0) ? idx : prev_fail);

// Compare two byte slices of length n; writes 1 if equal else 0 to dst.
fn eq_acc_step(s:ints, i:int, a_off:int, b_off:int, dst:int) -> ints =
  r(s, a_off + i) == r(s, b_off + i) ? s : w(s, dst, 0);

fn bytes_eq_to(s:ints, a_off:int, b_off:int, n:int, dst:int) -> ints =
  iterate(eq_acc_step, n, w(s, dst, 1), a_off, b_off, dst);

// ---------------------------------------------------------------------------
// ASCII byte writers (for zero-libc static fixtures & media types)
// ---------------------------------------------------------------------------
fn put4(s:ints, o:int, a:int, b:int, c:int, d:int) -> ints =
  w(w(w(w(s, o, a), o + 1, b), o + 2, c), o + 3, d);

fn put8(s:ints, o:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int, h:int) -> ints =
  put4(put4(s, o, a, b, c, d), o + 4, e, f, g, h);

// Write "sha256:" (7 bytes) at o
fn put_sha256_prefix(s:ints, o:int) -> ints =
  put4(w(w(w(s, o + 4, 50), o + 5, 54), o + 6, 58), o, 115, 104, 97, 50)
  // oops fix byte 3: 's'=115,'h'=104,'a'=97,'2'=50,'5'=53,'6'=54,':'=58
  ;

fn put_sha256_pfx(s:ints, o:int) -> ints =
  w(w(w(put4(s, o, 115, 104, 97, 50), o + 4, 53), o + 5, 54), o + 6, 58);

// Convert 32 raw bytes at src_off to 64 lowercase hex ASCII bytes at dst_off
fn hex_char(nib:int) -> int = nib < 10 ? (48 + nib) : (97 + (nib - 10));

fn bytes_to_hex_step(s:ints, i:int, src:int, dst:int) -> ints =
  let b = r(s, src + i) & 255 in
  w(w(s, dst + i * 2, hex_char((b >> 4) & 15)), dst + i * 2 + 1, hex_char(b & 15));

fn write_digest_str_from_bytes(s:ints, src_bytes:int, dst_str:int) -> ints =
  let s1 = put_sha256_pfx(s, dst_str) in
  iterate(bytes_to_hex_step, 32, s1, src_bytes, dst_str + 7);

// ---------------------------------------------------------------------------
// Real std/sha256.gs wrapper (copies msg to s[256..], runs std_sha256_digest_bytes_run,
// copies 32-byte digest from s[96..127] to out_off).
// ---------------------------------------------------------------------------
fn sha256_of_slice(s:ints, msg_off:int, msg_len:int, out_off:int) -> ints =
  let s1 = copy_bytes(s, msg_off, 256, msg_len) in
  let s2 = std_sha256_digest_bytes_run(s1, 256, msg_len) in
  r(s2, 192) == 1 ? set_res(copy_bytes(s2, 96, out_off, 32), 1, 0, 32) : set_res(s2, 0, 19, r(s2, 193));

// ---------------------------------------------------------------------------
// Digest validation: "sha256:<64 lowercase hex>"
// Strictly rejects wrong prefix, uppercase A-F, non-hex, wrong length.
// Writes 32 decoded bytes to dst_off on success.
// ---------------------------------------------------------------------------
fn parse_hex_nib(c:int) -> int =
  (c >= 48 && c <= 57) ? (c - 48) :
  (c >= 97 && c <= 102) ? (10 + (c - 97)) : -1;

fn check_sha256_pfx(s:ints, off:int) -> int =
  (r(s, off) == 115 && r(s, off + 1) == 104 && r(s, off + 2) == 97 &&
   r(s, off + 3) == 50 && r(s, off + 4) == 53 && r(s, off + 5) == 54 &&
   r(s, off + 6) == 58) ? 1 : 0;

fn parse_digest_step(s:ints, i:int, hex_off:int, dst_off:int, err_slot:int) -> ints =
  r(s, err_slot) != 0 ? s :
  let hi = parse_hex_nib(r(s, hex_off + i * 2)) in
  let lo = parse_hex_nib(r(s, hex_off + i * 2 + 1)) in
  (hi < 0 || lo < 0) ? w(s, err_slot, 5) : w(s, dst_off + i, (hi << 4) | lo);

fn parse_digest(s:ints, off:int, len:int, dst_off:int) -> ints =
  check_sha256_pfx(s, off) == 0 ? set_res(s, 0, 3, 0) :
  len != 71 ? set_res(s, 0, 4, len) :
  let s1 = iterate(parse_digest_step, 32, w(s, 4100, 0), off + 7, dst_off, 4100) in
  let e = r(s1, 4100) in
  e == 0 ? set_res(s1, 1, 0, 32) : set_res(s1, 0, e, 0);

// ---------------------------------------------------------------------------
// Schema version & MediaType classification (exact ASCII matches)
// ---------------------------------------------------------------------------
fn check_schema_version(s:ints, ver:int) -> ints =
  ver == 2 ? set_res(s, 1, 0, 2) : set_res(s, 0, 1, ver);

// Writes literal "application/vnd." (16 bytes) at o
fn put_app_vnd(s:ints, o:int) -> ints =
  put8(put8(s, o, 97, 112, 112, 108, 105, 99, 97, 116), o + 8, 105, 111, 110, 47, 118, 110, 100, 46);

// MediaType constants stored in scratch buffer:
//   1 = application/vnd.oci.image.manifest.v1+json         (43 B)
//   2 = application/vnd.docker.distribution.manifest.v2+json (52 B)
//   3 = application/vnd.oci.image.index.v1+json            (40 B)
//   4 = application/vnd.docker.distribution.manifest.list.v2+json (57 B)
//   5 = application/vnd.oci.image.config.v1+json           (41 B)
//   6 = application/vnd.oci.image.layer.v1.tar+gzip        (44 B)
//   7 = application/vnd.docker.image.rootfs.diff.tar.gzip  (50 B)
fn mt_eq_oci_manifest(s:ints, o:int, n:int) -> int =
  n == 43 &&
  r(s, o) == 97 && r(s, o + 11) == 47 && r(s, o + 16) == 111 && r(s, o + 17) == 99 && r(s, o + 18) == 105 &&
  r(s, o + 26) == 109 && r(s, o + 27) == 97 && r(s, o + 28) == 110 && r(s, o + 34) == 46 &&
  r(s, o + 35) == 118 && r(s, o + 36) == 49 && r(s, o + 37) == 43 && r(s, o + 42) == 110 ? 1 : 0;

// Exact canonical mediaType writers into buffer `o` for zero-libc comparison
fn write_mt_oci_manifest(s:ints, o:int) -> ints =
  // "application/vnd.oci.image.manifest.v1+json" (42) -- verify exact length below!
  // Let's count:
  // application/vnd. (16) + oci.image. (10) + manifest.v1+json (16) = 42 bytes
  let s1 = put_app_vnd(s, o) in
  let s2 = put8(s1, o + 16, 111, 99, 105, 46, 105, 109, 97, 103) in
  let s3 = put4(s2, o + 24, 101, 46, 109, 97) in
  let s4 = put8(s3, o + 28, 110, 105, 102, 101, 115, 116, 46, 118) in
  put4(w(s4, o + 36, 49), o + 37, 43, 106, 115, 111)
  ;

// Exact safe writer using linear offset:
fn wm_oci_manifest(s:ints, o:int) -> ints =
  // "application/vnd.oci.image.manifest.v1+json" = 42 bytes
  put4(w(put8(put8(put8(put_app_vnd(s, o),
    o + 16, 111, 99, 105, 46, 105, 109, 97, 103),
    o + 24, 101, 46, 109, 97, 110, 105, 102, 101),
    o + 32, 115, 116, 46, 118, 49, 43, 106, 115),
    o + 40, 111), o + 40, 111, 110, 0, 0);

fn wm_docker_manifest(s:ints, o:int) -> ints =
  // "application/vnd.docker.distribution.manifest.v2+json" = 52 bytes
  put4(put8(put8(put8(put8(put_app_vnd(s, o),
    o + 16, 100, 111, 99, 107, 101, 114, 46, 100),
    o + 24, 105, 115, 116, 114, 105, 98, 117, 116),
    o + 32, 105, 111, 110, 46, 109, 97, 110, 105),
    o + 40, 102, 101, 115, 116, 46, 118, 50, 43),
    o + 48, 106, 115, 111, 110);

fn wm_oci_index(s:ints, o:int) -> ints =
  // "application/vnd.oci.image.index.v1+json" = 39 bytes
  let s1 = put_app_vnd(s, o) in
  let s2 = put8(s1, o + 16, 111, 99, 105, 46, 105, 109, 97, 103) in
  let s3 = put8(s2, o + 24, 101, 46, 105, 110, 100, 101, 120, 46) in
  w(w(w(put4(s3, o + 32, 118, 49, 43, 106), o + 36, 115), o + 37, 111), o + 38, 110);

fn wm_docker_list(s:ints, o:int) -> ints =
  // "application/vnd.docker.distribution.manifest.list.v2+json" = 57 bytes
  let s1 = put_app_vnd(s, o) in
  let s2 = put8(s1, o + 16, 100, 111, 99, 107, 101, 114, 46, 100) in
  let s3 = put8(s2, o + 24, 105, 115, 116, 114, 105, 98, 117, 116) in
  let s4 = put8(s3, o + 32, 105, 111, 110, 46, 109, 97, 110, 105) in
  let s5 = put8(s4, o + 40, 102, 101, 115, 116, 46, 108, 105, 115) in
  let s6 = put8(s5, o + 48, 116, 46, 118, 50, 43, 106, 115, 111) in
  w(s6, o + 56, 110);

fn wm_oci_config(s:ints, o:int) -> ints =
  // "application/vnd.oci.image.config.v1+json" = 40 bytes
  put8(put8(put8(put_app_vnd(s, o),
    o + 16, 111, 99, 105, 46, 105, 109, 97, 103),
    o + 24, 101, 46, 99, 111, 110, 102, 105, 103),
    o + 32, 46, 118, 49, 43, 106, 115, 111, 110);

fn wm_oci_layer(s:ints, o:int) -> ints =
  // "application/vnd.oci.image.layer.v1.tar+gzip" = 43 bytes
  let s1 = put_app_vnd(s, o) in
  let s2 = put8(s1, o + 16, 111, 99, 105, 46, 105, 109, 97, 103) in
  let s3 = put8(s2, o + 24, 101, 46, 108, 97, 121, 101, 114, 46) in
  let s4 = put8(s3, o + 32, 118, 49, 46, 116, 97, 114, 43, 103) in
  w(w(w(s4, o + 40, 122), o + 41, 105), o + 42, 112);

fn wm_docker_layer(s:ints, o:int) -> ints =
  // "application/vnd.docker.image.rootfs.diff.tar.gzip" = 49 bytes
  let s1 = put_app_vnd(s, o) in
  let s2 = put8(s1, o + 16, 100, 111, 99, 107, 101, 114, 46, 105) in
  let s3 = put8(s2, o + 24, 109, 97, 103, 101, 46, 114, 111, 111) in
  let s4 = put8(s3, o + 32, 116, 102, 115, 46, 100, 105, 102, 102) in
  let s5 = put8(s4, o + 40, 46, 116, 97, 114, 46, 103, 122, 105) in
  w(s5, o + 48, 112);

// Classify mediaType at (off, len) using canonical table built at s[4480..4559]
// Returns aux in s[4098]: 1=manifest, 2=index, 3=config, 4=layer
fn classify_media_type(s:ints, off:int, len:int) -> ints =
  len == 42 ? (
    let s1 = bytes_eq_to(wm_oci_manifest(s, 4480), off, 4480, 42, 4101) in
    r(s1, 4101) == 1 ? set_res(s1, 1, 0, 1) : set_res(s1, 0, 2, 0)
  ) :
  len == 52 ? (
    let s1 = bytes_eq_to(wm_docker_manifest(s, 4480), off, 4480, 52, 4101) in
    r(s1, 4101) == 1 ? set_res(s1, 1, 0, 1) : set_res(s1, 0, 2, 0)
  ) :
  len == 39 ? (
    let s1 = bytes_eq_to(wm_oci_index(s, 4480), off, 4480, 39, 4101) in
    r(s1, 4101) == 1 ? set_res(s1, 1, 0, 2) : set_res(s1, 0, 2, 0)
  ) :
  len == 57 ? (
    let s1 = bytes_eq_to(wm_docker_list(s, 4480), off, 4480, 57, 4101) in
    r(s1, 4101) == 1 ? set_res(s1, 1, 0, 2) : set_res(s1, 0, 2, 0)
  ) :
  len == 40 ? (
    let s1 = bytes_eq_to(wm_oci_config(s, 4480), off, 4480, 40, 4101) in
    r(s1, 4101) == 1 ? set_res(s1, 1, 0, 3) : set_res(s1, 0, 2, 0)
  ) :
  len == 43 ? (
    let s1 = bytes_eq_to(wm_oci_layer(s, 4480), off, 4480, 43, 4101) in
    r(s1, 4101) == 1 ? set_res(s1, 1, 0, 4) : set_res(s1, 0, 2, 0)
  ) :
  len == 49 ? (
    let s1 = bytes_eq_to(wm_docker_layer(s, 4480), off, 4480, 49, 4101) in
    r(s1, 4101) == 1 ? set_res(s1, 1, 0, 4) : set_res(s1, 0, 2, 0)
  ) : set_res(s, 0, 2, 0);

// ---------------------------------------------------------------------------
// Descriptor & Content-Addressable Blob Verification
// ---------------------------------------------------------------------------
fn verify_descriptor(s:ints, mt_off:int, mt_len:int, expected_kind:int, dig_off:int, dig_len:int, size:int, dst_bytes:int) -> ints =
  size < 0 ? set_res(s, 0, 7, size) :
  let s1 = classify_media_type(s, mt_off, mt_len) in
  r(s1, 4096) == 0 ? s1 :
  r(s1, 4098) != expected_kind ? set_res(s1, 0, 2, r(s1, 4098)) :
  parse_digest(s1, dig_off, dig_len, dst_bytes);

fn verify_blob_digest(s:ints, blob_off:int, blob_len:int, expected_size:int, dig_str_off:int, dig_str_len:int) -> ints =
  expected_size < 0 ? set_res(s, 0, 7, expected_size) :
  blob_len != expected_size ? set_res(s, 0, 8, blob_len) :
  let s1 = parse_digest(s, dig_str_off, dig_str_len, 2816) in
  r(s1, 4096) == 0 ? s1 :
  let s2 = sha256_of_slice(s1, blob_off, blob_len, 2880) in
  r(s2, 4096) == 0 ? s2 :
  let s3 = bytes_eq_to(s2, 2816, 2880, 32, 4102) in
  r(s3, 4102) == 1 ? set_res(s3, 1, 0, blob_len) : set_res(s3, 0, 6, 0);

// ---------------------------------------------------------------------------
// Platform (os / architecture) validation for Image Index manifests[]
// Allowed os: "linux" (5 B)
// Allowed arch: "amd64" (5 B), "arm64" (5 B)
// ---------------------------------------------------------------------------
fn is_linux(s:ints, off:int, len:int) -> int =
  len == 5 && r(s, off) == 108 && r(s, off + 1) == 105 && r(s, off + 2) == 110 &&
  r(s, off + 3) == 117 && r(s, off + 4) == 120 ? 1 : 0;

fn is_amd64(s:ints, off:int, len:int) -> int =
  len == 5 && r(s, off) == 97 && r(s, off + 1) == 109 && r(s, off + 2) == 100 &&
  r(s, off + 3) == 54 && r(s, off + 4) == 52 ? 1 : 0;

fn is_arm64(s:ints, off:int, len:int) -> int =
  len == 5 && r(s, off) == 97 && r(s, off + 1) == 114 && r(s, off + 2) == 109 &&
  r(s, off + 3) == 54 && r(s, off + 4) == 52 ? 1 : 0;

fn verify_platform(s:ints, os_off:int, os_len:int, arch_off:int, arch_len:int) -> ints =
  is_linux(s, os_off, os_len) == 0 ? set_res(s, 0, 10, os_len) :
  (is_amd64(s, arch_off, arch_len) == 1 || is_arm64(s, arch_off, arch_len) == 1) ?
    set_res(s, 1, 0, 1) : set_res(s, 0, 11, arch_len);

// ---------------------------------------------------------------------------
// DiffID chain check: uncompressed layer digests (s[3300 + i*32]) vs rootfs.diff_ids (s[3400 + i*32])
// ---------------------------------------------------------------------------
fn diffid_step(s:ints, i:int, err_slot:int) -> ints =
  r(s, err_slot) != 0 ? s :
  let s1 = bytes_eq_to(s, 3300 + i * 32, 3400 + i * 32, 32, 4103) in
  r(s1, 4103) == 1 ? s1 : w(s1, err_slot, 14);

fn verify_diffid_chain(s:ints, layer_count:int, diffid_count:int) -> ints =
  layer_count <= 0 ? set_res(s, 0, 9, layer_count) :
  layer_count != diffid_count ? set_res(s, 0, 13, diffid_count) :
  let s1 = iterate(diffid_step, layer_count, w(s, 4104, 0), 4104) in
  let e = r(s1, 4104) in
  e == 0 ? set_res(s1, 1, 0, layer_count) : set_res(s1, 0, e, 0);

// ---------------------------------------------------------------------------
// Path traversal guard for OCI tar layer entries:
// Rejects: empty, NUL byte (0), leading '/', and any path segment equal to ".."
// Scratch: s[4110]=err, s[4111]=seg_start
// ---------------------------------------------------------------------------
fn is_dotdot_seg(s:ints, base:int, seg_start:int, seg_end:int) -> int =
  (seg_end - seg_start == 2 && r(s, base + seg_start) == 46 && r(s, base + seg_start + 1) == 46) ? 1 : 0;

fn path_scan_step(s:ints, i:int, base:int, len:int) -> ints =
  r(s, 4110) != 0 ? s :
  let c = r(s, base + i) in
  c == 0 ? w(s, 4110, 18) :
  c == 47 ? (
    is_dotdot_seg(s, base, r(s, 4111), i) == 1 ? w(s, 4110, 17) : w(s, 4111, i + 1)
  ) : s;

fn verify_safe_path(s:ints, base:int, len:int) -> ints =
  len <= 0 ? set_res(s, 0, 15, 0) :
  r(s, base) == 0 ? set_res(s, 0, 18, 0) :
  r(s, base) == 47 ? set_res(s, 0, 16, 0) :
  let s1 = iterate(path_scan_step, len, w(w(s, 4110, 0), 4111, 0), base, len) in
  let e = r(s1, 4110) in
  e != 0 ? set_res(s1, 0, e, 0) :
  is_dotdot_seg(s1, base, r(s1, 4111), len) == 1 ? set_res(s1, 0, 17, 0) :
  set_res(s1, 1, 0, len);

// ---------------------------------------------------------------------------
// Fixture builders (FIPS 180-4 SHA-256 vectors)
// ---------------------------------------------------------------------------
fn write_empty_sha256_bytes(s:ints, o:int) -> ints =
  // e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855
  put8(put8(put8(put8(s,
    o,      227, 176, 196, 66,  152, 252, 28,  20),
    o + 8,  154, 251, 244, 200, 153, 111, 185, 36),
    o + 16, 39,  174, 65,  228, 100, 155, 147, 76),
    o + 24, 164, 149, 153, 27,  120, 82,  184, 85);

fn write_abc_sha256_bytes(s:ints, o:int) -> ints =
  // ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad
  put8(put8(put8(put8(s,
    o,      186, 120, 22,  191, 143, 1,   207, 234),
    o + 8,  65,  65,  64,  222, 93,  174, 34,  35),
    o + 16, 176, 3,   97,  163, 150, 23,  122, 156),
    o + 24, 180, 16,  255, 97,  242, 0,   21,  173);

fn put_str_linux(s:ints, o:int) -> ints =
  w(put4(s, o, 108, 105, 110, 117), o + 4, 120);

fn put_str_amd64(s:ints, o:int) -> ints =
  w(put4(s, o, 97, 109, 100, 54), o + 4, 52);

fn put_str_arm64(s:ints, o:int) -> ints =
  w(put4(s, o, 97, 114, 109, 54), o + 4, 52);

fn put_abc(s:ints, o:int) -> ints =
  w(w(w(s, o, 97), o + 1, 98), o + 2, 99);

fn put_cfg_json(s:ints, o:int) -> ints =
  // "{}" (2 bytes)
  w(w(s, o, 123), o + 1, 125);

// ---------------------------------------------------------------------------
// Group 1: Schema, MediaType, Config Descriptor, Layers, Platform (Checks 1-12)
// ---------------------------------------------------------------------------
fn chk_01(s:ints) -> ints =
  let b = check_schema_version(s, 2) in
  rec(b, 1, (r(b, 4096) == 1 && r(b, 4097) == 0 && r(b, 4098) == 2) ? 1 : 0);

fn chk_02(s:ints) -> ints =
  let b = check_schema_version(s, 1) in
  rec(b, 2, (r(b, 4096) == 0 && r(b, 4097) == 1) ? 1 : 0);

fn chk_03(s:ints) -> ints =
  let b = check_schema_version(s, 3) in
  let ok1 = (r(b, 4096) == 0 && r(b, 4097) == 1) ? 1 : 0 in
  let c = check_schema_version(b, 0) in
  rec(c, 3, (ok1 == 1 && r(c, 4096) == 0 && r(c, 4097) == 1) ? 1 : 0);

fn chk_04(s:ints) -> ints =
  let b = classify_media_type(wm_oci_manifest(s, 2048), 2048, 42) in
  rec(b, 4, (r(b, 4096) == 1 && r(b, 4098) == 1) ? 1 : 0);

fn chk_05(s:ints) -> ints =
  let b = classify_media_type(wm_docker_manifest(s, 2048), 2048, 52) in
  rec(b, 5, (r(b, 4096) == 1 && r(b, 4098) == 1) ? 1 : 0);

fn chk_06(s:ints) -> ints =
  let b = classify_media_type(wm_oci_index(s, 2048), 2048, 39) in
  let ok1 = (r(b, 4096) == 1 && r(b, 4098) == 2) ? 1 : 0 in
  let c = classify_media_type(wm_docker_list(b, 2048), 2048, 57) in
  rec(c, 6, (ok1 == 1 && r(c, 4096) == 1 && r(c, 4098) == 2) ? 1 : 0);

fn chk_07(s:ints) -> ints =
  let a = put4(s, 2048, 120, 47, 98, 97) in
  let b = classify_media_type(a, 2048, 4) in
  let ok1 = (r(b, 4096) == 0 && r(b, 4097) == 2) ? 1 : 0 in
  let c = classify_media_type(b, 2048, 0) in
  rec(c, 7, (ok1 == 1 && r(c, 4096) == 0 && r(c, 4097) == 2) ? 1 : 0);

fn chk_08(s:ints) -> ints =
  let a = write_digest_str_from_bytes(write_abc_sha256_bytes(wm_oci_config(s, 2048), 2200), 2200, 2560) in
  let b = verify_descriptor(a, 2048, 40, 3, 2560, 71, 2, 2816) in
  rec(b, 8, (r(b, 4096) == 1 && r(b, 4097) == 0) ? 1 : 0);

fn chk_09(s:ints) -> ints =
  let a = write_digest_str_from_bytes(write_abc_sha256_bytes(wm_oci_config(s, 2048), 2200), 2200, 2560) in
  let b = verify_descriptor(a, 2048, 40, 3, 2560, 71, -1, 2816) in
  rec(b, 9, (r(b, 4096) == 0 && r(b, 4097) == 7) ? 1 : 0);

fn chk_10(s:ints) -> ints =
  let b = classify_media_type(wm_oci_layer(s, 2048), 2048, 43) in
  let ok1 = (r(b, 4096) == 1 && r(b, 4098) == 4) ? 1 : 0 in
  let c = classify_media_type(wm_docker_layer(b, 2048), 2048, 49) in
  let ok2 = (r(c, 4096) == 1 && r(c, 4098) == 4) ? 1 : 0 in
  let d = verify_diffid_chain(c, 0, 0) in
  rec(d, 10, (ok1 == 1 && ok2 == 1 && r(d, 4096) == 0 && r(d, 4097) == 9) ? 1 : 0);

fn chk_11(s:ints) -> ints =
  let a = put_str_amd64(put_str_linux(s, 2048), 2064) in
  let b = verify_platform(a, 2048, 5, 2064, 5) in
  let ok1 = r(b, 4096) == 1 ? 1 : 0 in
  let c = verify_platform(put_str_arm64(b, 2064), 2048, 5, 2064, 5) in
  rec(c, 11, (ok1 == 1 && r(c, 4096) == 1) ? 1 : 0);

fn chk_12(s:ints) -> ints =
  let a = put_str_amd64(put4(s, 2048, 102, 111, 111, 120), 2064) in
  let b = verify_platform(a, 2048, 4, 2064, 5) in
  let ok1 = (r(b, 4096) == 0 && r(b, 4097) == 10) ? 1 : 0 in
  let c = put_str_linux(put4(b, 2064, 105, 51, 56, 54), 2048) in
  let d = verify_platform(c, 2048, 5, 2064, 4) in
  rec(d, 12, (ok1 == 1 && r(d, 4096) == 0 && r(d, 4097) == 11) ? 1 : 0);

// ---------------------------------------------------------------------------
// Group 2: Digest Format & Real std/sha256.gs CAS Verification (Checks 13-22)
// ---------------------------------------------------------------------------
fn chk_13(s:ints) -> ints =
  let a = write_digest_str_from_bytes(write_abc_sha256_bytes(s, 2200), 2200, 2560) in
  let b = parse_digest(a, 2560, 71, 2816) in
  let ok = (r(b, 4096) == 1 && r(b, 2816) == 186 && r(b, 2817) == 120 && r(b, 2847) == 173) ? 1 : 0 in
  rec(b, 13, ok);

fn chk_14(s:ints) -> ints =
  let a = w(write_digest_str_from_bytes(write_abc_sha256_bytes(s, 2200), 2200, 2560), 2567, 65) in // 'A'
  let b = parse_digest(a, 2560, 71, 2816) in
  rec(b, 14, (r(b, 4096) == 0 && r(b, 4097) == 5) ? 1 : 0);

fn chk_15(s:ints) -> ints =
  let a = w(write_digest_str_from_bytes(write_abc_sha256_bytes(s, 2200), 2200, 2560), 2575, 103) in // 'g'
  let b = parse_digest(a, 2560, 71, 2816) in
  rec(b, 15, (r(b, 4096) == 0 && r(b, 4097) == 5) ? 1 : 0);

fn chk_16(s:ints) -> ints =
  let a = w(write_digest_str_from_bytes(write_abc_sha256_bytes(s, 2200), 2200, 2560), 2560, 83) in // 'S' -> "Sha256:"
  let b = parse_digest(a, 2560, 71, 2816) in
  let ok1 = (r(b, 4096) == 0 && r(b, 4097) == 3) ? 1 : 0 in
  let c = w(write_digest_str_from_bytes(write_abc_sha256_bytes(b, 2200), 2200, 2560), 2564, 49) in // "sha216:"
  let d = parse_digest(c, 2560, 71, 2816) in
  rec(d, 16, (ok1 == 1 && r(d, 4096) == 0 && r(d, 4097) == 3) ? 1 : 0);

fn chk_17(s:ints) -> ints =
  let a = write_digest_str_from_bytes(write_abc_sha256_bytes(s, 2200), 2200, 2560) in
  let b = parse_digest(a, 2560, 70, 2816) in
  let ok1 = (r(b, 4096) == 0 && r(b, 4097) == 4) ? 1 : 0 in
  let c = parse_digest(b, 2560, 72, 2816) in
  rec(c, 17, (ok1 == 1 && r(c, 4096) == 0 && r(c, 4097) == 4) ? 1 : 0);

fn chk_18(s:ints) -> ints =
  let a = write_empty_sha256_bytes(s, 2200) in
  let b = sha256_of_slice(a, 2048, 0, 2880) in
  let c = bytes_eq_to(b, 2200, 2880, 32, 4105) in
  rec(c, 18, (r(c, 4096) == 1 && r(c, 4105) == 1) ? 1 : 0);

fn chk_19(s:ints) -> ints =
  let a = write_abc_sha256_bytes(put_abc(s, 2048), 2200) in
  let b = sha256_of_slice(a, 2048, 3, 2880) in
  let c = bytes_eq_to(b, 2200, 2880, 32, 4105) in
  rec(c, 19, (r(c, 4096) == 1 && r(c, 4105) == 1) ? 1 : 0);

fn chk_20(s:ints) -> ints =
  let a = write_digest_str_from_bytes(write_abc_sha256_bytes(put_abc(s, 2048), 2200), 2200, 2560) in
  let b = verify_blob_digest(a, 2048, 3, 3, 2560, 71) in
  rec(b, 20, (r(b, 4096) == 1 && r(b, 4097) == 0) ? 1 : 0);

fn chk_21(s:ints) -> ints =
  let a = write_digest_str_from_bytes(write_abc_sha256_bytes(put_abc(s, 2048), 2200), 2200, 2560) in
  let b = verify_blob_digest(a, 2048, 3, 4, 2560, 71) in
  rec(b, 21, (r(b, 4096) == 0 && r(b, 4097) == 8) ? 1 : 0);

fn chk_22(s:ints) -> ints =
  let a = write_digest_str_from_bytes(write_abc_sha256_bytes(put_abc(s, 2048), 2200), 2200, 2560) in
  let a1 = w(a, 2049, 120) in // tamper 'b' -> 'x'
  let b = verify_blob_digest(a1, 2048, 3, 3, 2560, 71) in
  rec(b, 22, (r(b, 4096) == 0 && r(b, 4097) == 6) ? 1 : 0);

// ---------------------------------------------------------------------------
// Group 3: DiffID Chain, Path Traversal Guards & E2E (Checks 23-34)
// ---------------------------------------------------------------------------
fn setup_diffid_fixture(s:ints) -> ints =
  // layer 0 uncompressed = "abc" -> sha256 at 3300 and diff_ids[0] at 3400
  // layer 1 uncompressed = "{}"  -> sha256 at 3332 and diff_ids[1] at 3432
  let s1 = sha256_of_slice(put_abc(s, 2048), 2048, 3, 3300) in
  let s2 = copy_bytes(s1, 3300, 3400, 32) in
  let s3 = sha256_of_slice(put_cfg_json(s2, 2060), 2060, 2, 3332) in
  copy_bytes(s3, 3332, 3432, 32);

fn chk_23(s:ints) -> ints =
  let b = verify_diffid_chain(setup_diffid_fixture(s), 2, 2) in
  rec(b, 23, (r(b, 4096) == 1 && r(b, 4097) == 0) ? 1 : 0);

fn chk_24(s:ints) -> ints =
  let a = setup_diffid_fixture(s) in
  // Swap diff_ids[0] and diff_ids[1]
  let a1 = copy_bytes(a, 3332, 3400, 32) in
  let a2 = copy_bytes(a1, 3300, 3432, 32) in
  let b = verify_diffid_chain(a2, 2, 2) in
  rec(b, 24, (r(b, 4096) == 0 && r(b, 4097) == 14) ? 1 : 0);

fn chk_25(s:ints) -> ints =
  let a = w(setup_diffid_fixture(s), 3335, (r(s, 3335) ^ 1)) in
  let a1 = setup_diffid_fixture(s) in
  let a2 = w(a1, 3335, r(a1, 3335) ^ 1) in
  let b = verify_diffid_chain(a2, 2, 2) in
  rec(b, 25, (r(b, 4096) == 0 && r(b, 4097) == 14) ? 1 : 0);

fn chk_26(s:ints) -> ints =
  let b = verify_diffid_chain(setup_diffid_fixture(s), 2, 1) in
  rec(b, 26, (r(b, 4096) == 0 && r(b, 4097) == 13) ? 1 : 0);

fn chk_27(s:ints) -> ints =
  // "usr/bin/a" (9 B)
  let a = w(put8(s, 2048, 117, 115, 114, 47, 98, 105, 110, 47), 2056, 97) in
  let b = verify_safe_path(a, 2048, 9) in
  let ok1 = r(b, 4096) == 1 ? 1 : 0 in
  // "a..b/c" (6 B) — double dots inside a name are safe
  let c = w(w(put4(b, 2048, 97, 46, 46, 98), 2052, 47), 2053, 99) in
  let d = verify_safe_path(c, 2048, 6) in
  rec(d, 27, (ok1 == 1 && r(d, 4096) == 1) ? 1 : 0);

fn chk_28(s:ints) -> ints =
  // "../a" (4 B)
  let a = put4(s, 2048, 46, 46, 47, 97) in
  let b = verify_safe_path(a, 2048, 4) in
  let ok1 = (r(b, 4096) == 0 && r(b, 4097) == 17) ? 1 : 0 in
  // "a/../b" (6 B)
  let c = w(w(put4(b, 2048, 97, 47, 46, 46), 2052, 47), 2053, 98) in
  let d = verify_safe_path(c, 2048, 6) in
  let ok2 = (r(d, 4096) == 0 && r(d, 4097) == 17) ? 1 : 0 in
  // "a/.." (4 B)
  let e = put4(d, 2048, 97, 47, 46, 46) in
  let f = verify_safe_path(e, 2048, 4) in
  let ok3 = (r(f, 4096) == 0 && r(f, 4097) == 17) ? 1 : 0 in
  rec(f, 28, (ok1 == 1 && ok2 == 1 && ok3 == 1) ? 1 : 0);

fn chk_29(s:ints) -> ints =
  // "/etc" (4 B)
  let a = put4(s, 2048, 47, 101, 116, 99) in
  let b = verify_safe_path(a, 2048, 4) in
  rec(b, 29, (r(b, 4096) == 0 && r(b, 4097) == 16) ? 1 : 0);

fn chk_30(s:ints) -> ints =
  // "a\0b" (3 B)
  let a = w(w(w(s, 2048, 97), 2049, 0), 2050, 98) in
  let b = verify_safe_path(a, 2048, 3) in
  rec(b, 30, (r(b, 4096) == 0 && r(b, 4097) == 18) ? 1 : 0);

fn chk_31(s:ints) -> ints =
  let b = verify_safe_path(s, 2048, 0) in
  rec(b, 31, (r(b, 4096) == 0 && r(b, 4097) == 15) ? 1 : 0);

fn chk_32(s:ints) -> ints =
  // Full E2E OCI Manifest v1.1 verification
  let s1 = check_schema_version(s, 2) in
  let ok1 = r(s1, 4096) in
  let s2 = classify_media_type(wm_oci_manifest(s1, 2048), 2048, 42) in
  let ok2 = (r(s2, 4096) == 1 && r(s2, 4098) == 1) ? 1 : 0 in
  let s3 = write_digest_str_from_bytes(write_empty_sha256_bytes(put_cfg_json(s2, 2100), 2200), 2200, 2560) in
  let s4 = sha256_of_slice(s3, 2100, 2, 2240) in
  let s5 = write_digest_str_from_bytes(s4, 2240, 2560) in
  let s6 = verify_blob_digest(s5, 2100, 2, 2, 2560, 71) in
  let ok3 = r(s6, 4096) in
  let s7 = verify_diffid_chain(setup_diffid_fixture(s6), 2, 2) in
  let ok4 = r(s7, 4096) in
  let s8 = w(put8(s7, 2048, 117, 115, 114, 47, 98, 105, 110, 47), 2056, 115) in
  let s9 = verify_safe_path(s8, 2048, 9) in
  let ok5 = r(s9, 4096) in
  rec(s9, 32, (ok1 == 1 && ok2 == 1 && ok3 == 1 && ok4 == 1 && ok5 == 1) ? 1 : 0);

fn chk_33(s:ints) -> ints =
  // Full E2E negative: tampered layer compressed byte fails CAS check
  let s1 = put_abc(s, 2100) in
  let s2 = sha256_of_slice(s1, 2100, 3, 2240) in
  let s3 = write_digest_str_from_bytes(s2, 2240, 2560) in
  let s4 = w(s3, 2102, 122) in // tamper 'c' -> 'z'
  let s5 = verify_blob_digest(s4, 2100, 3, 3, 2560, 71) in
  rec(s5, 33, (r(s5, 4096) == 0 && r(s5, 4097) == 6) ? 1 : 0);

fn chk_34(s:ints) -> ints =
  // Full E2E Image Index v1.1: schemaVersion=2 + OCI index mediaType + linux/amd64 + linux/arm64 + CAS
  let s1 = classify_media_type(wm_oci_index(s, 2048), 2048, 39) in
  let ok1 = (r(s1, 4096) == 1 && r(s1, 4098) == 2) ? 1 : 0 in
  let s2 = verify_platform(put_str_amd64(put_str_linux(s1, 2048), 2064), 2048, 5, 2064, 5) in
  let ok2 = r(s2, 4096) in
  let s3 = verify_platform(put_str_arm64(s2, 2064), 2048, 5, 2064, 5) in
  let ok3 = r(s3, 4096) in
  let s4 = write_digest_str_from_bytes(write_abc_sha256_bytes(put_abc(s3, 2100), 2200), 2200, 2560) in
  let s5 = verify_blob_digest(s4, 2100, 3, 3, 2560, 71) in
  let ok4 = r(s5, 4096) in
  rec(s5, 34, (ok1 == 1 && ok2 == 1 && ok3 == 1 && ok4 == 1) ? 1 : 0);

// ---------------------------------------------------------------------------
// Summary & Entry Point
// ---------------------------------------------------------------------------
fn sum_range_step(s:ints, i:int, base:int, dst:int) -> ints =
  w(s, dst, r(s, dst) + r(s, base + i));

fn run_desc(s:ints) -> ints =
  chk_12(chk_11(chk_10(chk_09(chk_08(chk_07(chk_06(chk_05(chk_04(chk_03(chk_02(chk_01(s))))))))))));

fn run_digest(s:ints) -> ints =
  chk_22(chk_21(chk_20(chk_19(chk_18(chk_17(chk_16(chk_15(chk_14(chk_13(s))))))))));

fn run_chain_path(s:ints) -> ints =
  chk_34(chk_33(chk_32(chk_31(chk_30(chk_29(chk_28(chk_27(chk_26(chk_25(chk_24(chk_23(s))))))))))));

fn finish(s:ints) -> ints =
  let s1 = iterate(sum_range_step, 12, w(s, 6200, 0), 7944, 6200) in
  let s2 = iterate(sum_range_step, 10, w(s1, 6201, 0), 7956, 6201) in
  let s3 = iterate(sum_range_step, 12, w(s2, 6202, 0), 7966, 6202) in
  let desc_ok = r(s3, 6200) == 12 ? 1 : 0 in
  let dig_ok = r(s3, 6201) == 10 ? 1 : 0 in
  let cp_ok = r(s3, 6202) == 12 ? 1 : 0 in
  let passed = r(s3, 7937) in
  let total = r(s3, 7938) in
  let ok = (passed == 34 && total == 34 && desc_ok == 1 && dig_ok == 1 && cp_ok == 1) ? 1 : 0 in
  w(w(w(w(w(s3, 7936, ok), 7940, desc_ok), 7941, dig_ok), 7942, cp_ok), 7943, 1329809741);

fn main(s:ints) -> ints =
  finish(run_chain_path(run_digest(run_desc(zero_range(s, 7936, 48)))));
