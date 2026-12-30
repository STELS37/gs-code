// Standalone deterministic gate for std/pkg_index_wire.gs (PKI1 codec, validation & lookup).

/// Encodes 3 deterministic sample entries into b and finalizes the PKI1 header.
effect(mmap) fn pki1g_build(b:int) -> int =
  let v1 = pki1_pack_ver(1, 2, 0) in
  let v2 = pki1_pack_ver(1, 5, 3) in
  let v3 = pki1_pack_ver(2, 0, 1) in
  let ol1 = (64 << 32) + 120 in
  let ol2 = (184 << 32) + 256 in
  let ol3 = (440 << 32) + 512 in
  let _0 = pki1_encode_entry(b, 0, 111111, v1, ol1, 1) in
  let _1 = pki1_encode_entry(b, 1, 222222, v2, ol2, 0) in
  let _2 = pki1_encode_entry(b, 2, 111111, v3, ol3, 2) in
  pki1_encode_header(b, 8192, 3);

/// Verifies PKI1 encoding, validation, corruption rejection, and semver range lookup; 0 on pass.
effect(mmap) fn main() -> int =
  let b = sys_mmap_rw(16384) in
  let _init = pki1g_build(b) in
  let total = 24 + 3 * 32 in
  _init != 0 ? 11 :
  (pki1_validate(b, total) != 0 ? 12 :
  (pki1_validate(b, total - 1) != 7 ? 13 :
  (pki1_encode_entry(b, -1, 1, 0, 0, 0) != -1 ? 14 :
  (pki1_encode_entry(b, 0, 1, 0, 0, 4) != -2 ? 15 :
  (pki1_encode_header(b, 10, 3) != -2 ? 16 :
  let lo = pki1_pack_ver(1, 0, 0) in
  let hi = pki1_pack_ver(1, 9, 9) in
  (pki1_lookup_range(b, 3, 111111, lo, hi) != 0 ? 17 :
  (pki1_lookup_range(b, 3, 222222, lo, hi) != 1 ? 18 :
  let lo2 = pki1_pack_ver(2, 0, 0) in
  let hi2 = pki1_pack_ver(3, 0, 0) in
  (pki1_lookup_range(b, 3, 111111, lo2, hi2) != 2 ? 19 :
  (pki1_lookup_range(b, 3, 999999, lo, hi2) != -1 ? 20 :
  let _corrupt = buf_set_byte(b, 280 + 32 + 10, 99) in
  (pki1_validate(b, total) != 9 ? 21 :
  let _fix = buf_set_byte(b, 280 + 32 + 10, 5) in
  let _badmagic = buf_set_byte(b, 256, 88) in
  (pki1_validate(b, total) != 2 ? 22 : 0)))))))))));
