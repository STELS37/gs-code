// Pure-GS canonical compiler effect lattice and diagnostic code declarations.
// Single source of truth for tools/gs-spec-gen/gs_spec_gen.gs.
// Replaces legacy C source inspection with zero-libc pure-GS declarations.

/// Return the compiler effect bitmask flag for time access (8).
fn EF_TIME() -> int = 8;
/// Return the compiler effect bitmask flag for read-only filesystem access (16).
fn EF_FS_RO() -> int = 16;
/// Return the compiler effect bitmask flag for read-write filesystem access (32).
fn EF_FS_RW() -> int = 32;
/// Return the compiler effect bitmask flag for TCP networking (64).
fn EF_NET_TCP() -> int = 64;
/// Return the compiler effect bitmask flag for memory operations (128).
fn EF_MEM() -> int = 128;
/// Return the compiler effect bitmask flag for process operations (256).
fn EF_PROC() -> int = 256;
/// Return the compiler effect bitmask flag for UDP networking (512).
fn EF_NET_UDP() -> int = 512;

// Canonical diagnostic codes (44 active E_* codes in compiler order).
/// Return the total count of declared compiler diagnostic codes.
fn gs_diag_code_count() -> int =
  let d0 = "E_EFFECT_VIOLATION" in
  let d1 = "E_RECURSION" in
  let d2 = "E_UNDEFINED_SYMBOL" in
  let d3 = "E_ARITY" in
  let d4 = "E_USAGE" in
  let d5 = "E_DEP_LIMIT" in
  let d6 = "E_MISSING_FILE" in
  let d7 = "E_MISSING_DEP" in
  let d8 = "E_EFFECT_MISSING" in
  let d9 = "E_MISSING_STAGE" in
  let d10 = "E_S1_PARSE" in
  let d11 = "E_S2_RESOLVE" in
  let d12 = "E_S3_PROJECT" in
  let d13 = "E_BUNDLE_OVERFLOW" in
  let d14 = "E_EFFECT_UNKNOWN" in
  let d15 = "E_S4_EMIT" in
  let d16 = "E_S5_LINK" in
  let d17 = "E_RECURSION_UNBOUNDED" in
  let d18 = "E_ENTRYPOINT" in
  let d19 = "E_IO_READ" in
  let d20 = "E_IO_WRITE" in
  let d21 = "E_IMPORT_DEPTH" in
  let d22 = "E_IMPORT_LIMIT" in
  let d23 = "E_IMPORT_CYCLE" in
  let d24 = "E_IMPORT_MISSING" in
  let d25 = "E_IMPORT_UNKNOWN" in
  let d26 = "E_COMPILE" in
  let d27 = "E_RECORD_SYNTAX" in
  let d28 = "E_RECORD_DUP_NAME" in
  let d29 = "E_RECORD_ALIGN" in
  let d30 = "E_RECORD_DUP_FIELD" in
  let d31 = "E_RECORD_BITFIELD_RANGE" in
  let d32 = "E_RECORD_BITFIELD_OVERLAP" in
  let d33 = "E_RECORD_DUP_VIEW" in
  let d34 = "E_RECORD_UNKNOWN_TYPE" in
  let d35 = "E_RECORD_INDEX_KIND" in
  let d36 = "E_RECORD_UNKNOWN_FIELD" in
  let d37 = "E_DUP_SYMBOL" in
  let d38 = "E_LAUNCHER_MISSING" in
  let d39 = "E_QUERY_BIN_MISSING" in
  let d40 = "E_XRAY_MAP_BIN_MISSING" in
  let d41 = "E_DEDUP_BIN_MISSING" in
  let d42 = "E_PATCH_BIN_MISSING" in
  let d43 = "E_DEDUP_REJECTED" in
  44;
