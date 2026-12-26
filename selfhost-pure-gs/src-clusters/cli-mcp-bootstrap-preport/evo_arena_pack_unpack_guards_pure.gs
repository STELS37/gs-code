// evo_arena_pack_unpack_guards_pure.gs — src/evolution.mjs:16246-16345
// ABI: <8q -> <q (mode, a, b, c, d, e, f, g)
// mode 1: checked_arena(schema_ok, hash_ok) -> 1=ok, 0=fail
// mode 2: pack_extent_ok(byte_len, arena_bytes, has_input_bytes, input_bytes) -> 1=ok, 0=fail
// mode 3: unpack_extent_ok(byte_len, arena_bytes, has_ws, ws_bytes) -> 1=ok, 0=fail
// mode 4: published_ok(flag) -> 1=ok, 0=fail
// mode 5: canon_scalar(bit_len, bits, sign, n_nonzero, is_bool, n_gt_1) -> 1=ok, 0=fail
// mode 6: unpack_route(has_coll_layout, is_scalar) -> 3=coll, 1=scalar, 2=record
fn evo_checked_arena(schema_ok: int, hash_ok: int) -> int =
  schema_ok != 0 && hash_ok != 0 ? 1 : 0;

fn evo_pack_extent_ok(byte_len: int, arena_bytes: int, has_in: int, in_bytes: int) -> int =
  byte_len == arena_bytes ? 1 : (has_in != 0 && byte_len == in_bytes ? 1 : 0);

fn evo_unpack_extent_ok(byte_len: int, arena_bytes: int, has_ws: int, ws_bytes: int) -> int =
  byte_len == arena_bytes ? 1
  : (has_ws != 0 && byte_len >= ws_bytes + 4 && byte_len <= arena_bytes ? 1 : 0);

fn evo_published_ok(flag: int) -> int =
  flag == 1 ? 1 : 0;

fn evo_canon_scalar(bit_len: int, bits: int, sign: int, n_nz: int, is_bool: int, n_gt1: int) -> int =
  bit_len > bits ? 0
  : sign > 1 ? 0
  : (sign != 0 && n_nz == 0) ? 0
  : (is_bool != 0 && (n_gt1 != 0 || sign != 0)) ? 0
  : 1;

fn evo_unpack_route(has_coll: int, is_scalar: int) -> int =
  has_coll != 0 ? 3 : (is_scalar != 0 ? 1 : 2);

fn main(mode: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  mode == 1 ? evo_checked_arena(a, b)
  : mode == 2 ? evo_pack_extent_ok(a, b, c, d)
  : mode == 3 ? evo_unpack_extent_ok(a, b, c, d)
  : mode == 4 ? evo_published_ok(a)
  : mode == 5 ? evo_canon_scalar(a, b, c, d, e, f)
  : mode == 6 ? evo_unpack_route(a, b)
  : 0;
