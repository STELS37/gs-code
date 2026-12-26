// Pure-GS extraction: src/cli.mjs:18826-18925 (native version staging, activation & schema guards)
// Zero-libc deterministic ELF64, 8-scalar uint32 ABI (<8q -> <q)

fn gen_already_known(has_gen: int) -> int =
  has_gen != 0 ? 1 : 0;

fn activation_pin_ok(has_staged: int, rev_eq: int, hash_eq: int, same_pin: int) -> int =
  has_staged != 0 ? ((rev_eq != 0 && hash_eq != 0) ? 1 : 0) :
  (same_pin != 0 ? 1 : 0);

fn cleanup_unpublished(has_unpublished: int, pub_attempted: int) -> int =
  (has_unpublished != 0 && pub_attempted == 0) ? 1 : 0;

fn exact_keys_ok(is_obj: int, keys_len: int, expected_len: int, all_own: int) -> int =
  (is_obj != 0 && keys_len == expected_len && all_own != 0) ? 1 : 0;

fn checked_version_id_ok(schema_ok: int, id_ok: int, src_hash_ok: int, gen_hash_ok: int, parent_ok: int) -> int =
  (schema_ok != 0 && id_ok != 0 && src_hash_ok != 0 && gen_hash_ok != 0 && parent_ok != 0) ? 1 : 0;

fn state_identity_ok(identity_kind: int) -> int =
  (identity_kind == 1 || identity_kind == 2) ? 1 : 0;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op == 0 ? gen_already_known(a) :
  op == 1 ? activation_pin_ok(a, b, c, d) :
  op == 2 ? cleanup_unpublished(a, b) :
  op == 3 ? exact_keys_ok(a, b, c, d) :
  op == 4 ? checked_version_id_ok(a, b, c, d, e) :
  op == 5 ? state_identity_ok(a) : 0;
