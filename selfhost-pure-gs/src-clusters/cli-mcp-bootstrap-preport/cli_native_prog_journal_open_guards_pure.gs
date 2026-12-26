fn publish_link_retry(is_eexist: int) -> int =
  is_eexist != 0 ? 1 : 0;

fn ckpt_open_ok(hash_ok: int, rev_ok: int) -> int =
  (hash_ok != 0 && rev_ok != 0) ? 1 : 0;

fn is_lifecycle_schema(schema_id: int) -> int =
  (schema_id >= 1 && schema_id <= 4) ? 1 : 0;

fn is_owned_pub(schema_id: int) -> int =
  schema_id == 5 ? 1 : 0;

fn open_root_ok(exists: int, is_dir: int) -> int =
  (exists == 0 || is_dir != 0) ? 1 : 0;

fn assert_open_code(closed: int, poisoned: int) -> int =
  closed != 0 ? 1 : (poisoned != 0 ? 2 : 0);

fn checked_pub_ok(rev: int, exp_rev: int, root_eq: int, sem_eq: int, layout_ok: int, nested_owned: int, bad_key: int) -> int =
  (rev >= 1 && exp_rev == rev - 1 && root_eq != 0 && sem_eq != 0 && layout_ok != 0 && nested_owned == 0 && bad_key == 0) ? 1 : 0;

fn exists_code(has_stat: int, is_enoent: int) -> int =
  has_stat != 0 ? 1 : (is_enoent != 0 ? 0 : 2);

fn cli_prog_journal_open(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  (op < 0 || op > 7 || a < 0 || b < 0 || c < 0 || d < 0 || e < 0 || f < 0 || g < 0) ? (0 - 1) :
  (op == 0 ? publish_link_retry(a) :
  (op == 1 ? ckpt_open_ok(a, b) :
  (op == 2 ? is_lifecycle_schema(a) :
  (op == 3 ? is_owned_pub(a) :
  (op == 4 ? open_root_ok(a, b) :
  (op == 5 ? assert_open_code(a, b) :
  (op == 6 ? checked_pub_ok(a, b, c, d, e, f, g) :
  exists_code(a, b))))))));
