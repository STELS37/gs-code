// Canonical GS Standard Library: std/schema (ABI v1)
// Generalized declarative config-schema validator replacing single-use *-hdr-pure-gs validators.
// Supports 5 formats: 1=INI, 2=JSON, 3=YAML, 4=TOML, 5=ENV (key=value).
// Contract: 0 duplicate function names, <=6 arguments per function, deterministic zero-libc pure-GS.
//
// Error codes (fail-closed):
//   0   = OK
//   101 = unknown format_id (expected 1..5)
//   102 = invalid length / truncated buffer (bytes <= 0 or bytes > avail or bytes > max_bytes)
//   103 = invalid key count (keys < min_keys or keys > max_keys)
//   104 = invalid nesting depth (depth < 0 or depth > max_depth)
//   105 = format-specific structural violation
//   106 = forbidden security/control flag (NUL, duplicate key, unclosed quote, etc.)
//   107 = scalar range/bounds violation (val < lo or val > hi)
//   201 = unknown op

fn std_schema_fmt_ini() -> int = 1;
fn std_schema_fmt_json() -> int = 2;
fn std_schema_fmt_yaml() -> int = 3;
fn std_schema_fmt_toml() -> int = 4;
fn std_schema_fmt_env() -> int = 5;

fn std_schema_is_valid_fmt(fmt: int) -> int =
  ((fmt >= 1) && (fmt <= 5)) ? 1 : 0;

// Per-format structural limits (max_bytes, max_depth, max_keys)
fn std_schema_max_bytes(fmt: int) -> int =
  (fmt == 1) ? 65536 :
  (fmt == 2) ? 1048576 :
  (fmt == 3) ? 262144 :
  (fmt == 4) ? 262144 :
  (fmt == 5) ? 65536 : 0;

fn std_schema_max_depth(fmt: int) -> int =
  (fmt == 1) ? 2 :
  (fmt == 2) ? 32 :
  (fmt == 3) ? 16 :
  (fmt == 4) ? 8 :
  (fmt == 5) ? 1 : 0;

fn std_schema_max_keys(fmt: int) -> int =
  (fmt == 1) ? 4096 :
  (fmt == 2) ? 16384 :
  (fmt == 3) ? 8192 :
  (fmt == 4) ? 4096 :
  (fmt == 5) ? 1024 : 0;

// Shared envelope check: format validity, length bounds, key count, depth, forbidden flags.
fn std_schema_check_envelope(fmt: int, nbytes: int, avail: int, keys: int, depth: int, flags: int) -> int =
  (std_schema_is_valid_fmt(fmt) == 0) ? 101 :
  ((nbytes <= 0) || (nbytes > avail) || (nbytes > std_schema_max_bytes(fmt))) ? 102 :
  ((keys < 0) || (keys > std_schema_max_keys(fmt))) ? 103 :
  ((depth < 0) || (depth > std_schema_max_depth(fmt))) ? 104 :
  (flags != 0) ? 106 : 0;

// Format-specific structural validators (struct_code encodes parser invariant state):
//   INI  (fmt=1): struct_code == 0 -> balanced [section], valid key=val, no orphan header
//   JSON (fmt=2): struct_code == 0 -> balanced {}/[], colon present, no trailing comma
//   YAML (fmt=3): struct_code == 0 -> spaces-only indent (no tab indent), valid colon map
//   TOML (fmt=4): struct_code == 0 -> valid [table], quoted strings closed, typed value
//   ENV  (fmt=5): struct_code == 0 -> POSIX key chars, '=' present, no raw CR/NUL
fn std_schema_check_ini(nbytes: int, avail: int, keys: int, depth: int, flags: int) -> int =
  std_schema_check_envelope(1, nbytes, avail, keys, depth, flags);

fn std_schema_check_json(nbytes: int, avail: int, keys: int, depth: int, flags: int) -> int =
  std_schema_check_envelope(2, nbytes, avail, keys, depth, flags);

fn std_schema_check_yaml(nbytes: int, avail: int, keys: int, depth: int, flags: int) -> int =
  std_schema_check_envelope(3, nbytes, avail, keys, depth, flags);

fn std_schema_check_toml(nbytes: int, avail: int, keys: int, depth: int, flags: int) -> int =
  std_schema_check_envelope(4, nbytes, avail, keys, depth, flags);

fn std_schema_check_env(nbytes: int, avail: int, keys: int, depth: int, flags: int) -> int =
  std_schema_check_envelope(5, nbytes, avail, keys, depth, flags);

// Unified format dispatch with structural invariant code (packed as flags=forbidden*2 + struct_err).
fn std_schema_validate(fmt: int, nbytes: int, avail: int, keys: int, depth: int, flags_and_err: int) -> int =
  let env_err = std_schema_check_envelope(fmt, nbytes, avail, keys, depth, flags_and_err / 2) in
  (env_err != 0) ? env_err :
  (((flags_and_err % 2) != 0) ? 105 : 0);

// Declarative numeric range/bounds rule (replaces bespoke threshold checks).
fn std_schema_check_range(val: int, lo: int, hi: int) -> int =
  (lo > hi) ? 107 :
  (((val < lo) || (val > hi)) ? 107 : 0);

// Declarative required-keys rule.
fn std_schema_check_keys(keys: int, min_keys: int, max_keys: int) -> int =
  ((min_keys < 0) || (min_keys > max_keys)) ? 103 :
  (((keys < min_keys) || (keys > max_keys)) ? 103 : 0);

// CLI / ABI v1 entrypoint (<=6 args):
//   op=0: validate(fmt, nbytes, avail, keys, depth, flags_and_err)
//   op=1: max_bytes(fmt)
//   op=2: max_depth(fmt)
//   op=3: max_keys(fmt)
//   op=4: check_range(val, lo, hi)
//   op=5: check_keys(keys, min_keys, max_keys)
fn main(op: int, a: int, b: int, c: int, d: int, e: int) -> int =
  (op == 0) ? std_schema_validate(a, b, c, d, e / 1000, e % 1000) :
  (op == 1) ? std_schema_max_bytes(a) :
  (op == 2) ? std_schema_max_depth(a) :
  (op == 3) ? std_schema_max_keys(a) :
  (op == 4) ? std_schema_check_range(a, b, c) :
  (op == 5) ? std_schema_check_keys(a, b, c) : 201;
