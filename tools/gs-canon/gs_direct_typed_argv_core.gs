// tools/gs-canon/gs_direct_typed_argv_core.gs — Shared static typed compiler & bundle argv role grammar.
// Covers all known invocation heads and flags observed in ci/direct-build.tsv (383 rows).
// Pure-GS zero-libc zero-heap strict W^X implementation: zero recursion, iterate() nargs <= 6.
// Unknown tokens are classified explicitly (gdtac_role_unknown() == 0); command_execution=NONE.

/// Sequences an effect expression before returning v.
fn gdtac_sq(v:int, e:int) -> int = e >= 0 ? v : v;

/// Returns 0 confirming this shared grammar never permits command execution (command_execution=NONE).
fn gdtac_exec_permitted() -> int = 0;

/// Returns role code: explicit unknown token (0).
fn gdtac_role_unknown() -> int = 0;

/// Returns role code: @GS_SEED@ compiler tool head (1).
fn gdtac_role_tool_gs_seed() -> int = 1;

/// Returns role code: @cat bundle tool head (2).
fn gdtac_role_tool_cat() -> int = 2;

/// Returns role code: .gs-cache/cas/gs_strip_surface.elf tool head (3).
fn gdtac_role_tool_strip_surface() -> int = 3;

/// Returns role code: @capture tool head (4).
fn gdtac_role_tool_capture() -> int = 4;

/// Returns role code: --det-compile mode flag (10).
fn gdtac_role_mode_det_compile() -> int = 10;

/// Returns role code: --bundle mode flag (11).
fn gdtac_role_mode_bundle() -> int = 11;

/// Returns role code: --dep option flag (20).
fn gdtac_role_flag_dep() -> int = 20;

/// Returns role code: --cli boolean flag (21).
fn gdtac_role_flag_cli() -> int = 21;

/// Returns role code: --regions option flag (22).
fn gdtac_role_flag_regions() -> int = 22;

/// Returns role code: --scalars option flag (23).
fn gdtac_role_flag_scalars() -> int = 23;

/// Returns role code: --scalar-result boolean flag (24).
fn gdtac_role_flag_scalar_result() -> int = 24;

/// Returns role code: --region-result boolean flag (25).
fn gdtac_role_flag_region_result() -> int = 25;

/// Returns role code: --ordinal option flag (26).
fn gdtac_role_flag_ordinal() -> int = 26;

/// Returns role code: --no-isolate boolean flag (27).
fn gdtac_role_flag_no_isolate() -> int = 27;

/// Returns role code: --geo boolean flag (28).
fn gdtac_role_flag_geo() -> int = 28;

/// Returns role code: --bool-mask boolean flag (29).
fn gdtac_role_flag_bool_mask() -> int = 29;

/// Returns role code: positional source input path after --det-compile (40).
fn gdtac_role_src_input() -> int = 40;

/// Returns role code: positional output ELF path after --det-compile src (41).
fn gdtac_role_elf_output() -> int = 41;

/// Returns role code: dependency input value following --dep (42).
fn gdtac_role_dep_input() -> int = 42;

/// Returns role code: integer value following --regions (43).
fn gdtac_role_val_regions() -> int = 43;

/// Returns role code: integer value following --scalars (44).
fn gdtac_role_val_scalars() -> int = 44;

/// Returns role code: integer value following --ordinal (45).
fn gdtac_role_val_ordinal() -> int = 45;

/// Returns parser state: idle / ready for next flag or token (0).
fn gdtac_st_idle() -> int = 0;

/// Returns parser state: expecting --det-compile source input path (1).
fn gdtac_st_want_src() -> int = 1;

/// Returns parser state: expecting --det-compile output ELF path (2).
fn gdtac_st_want_out() -> int = 2;

/// Returns parser state: expecting --dep value (3).
fn gdtac_st_want_dep() -> int = 3;

/// Returns parser state: expecting --regions integer value (4).
fn gdtac_st_want_regions() -> int = 4;

/// Returns parser state: expecting --scalars integer value (5).
fn gdtac_st_want_scalars() -> int = 5;

/// Returns parser state: expecting --ordinal integer value (6).
fn gdtac_st_want_ordinal() -> int = 6;

/// Reads a single unsigned byte at offset off from buffer b.
effect(mmap) fn gdtac_rb(b:int, off:int) -> int = buf_byte(b, off);

/// Writes the low 8 bits of val at offset off in buffer b and returns 0.
effect(mmap) fn gdtac_wb(b:int, off:int, val:int) -> int = gdtac_sq(0, buf_set_byte(b, off, val & 255));

/// Returns 1 if token b[off..off+len) matches 4 ASCII bytes (c0..c3) exactly.
effect(mmap) fn gdtac_eq4(b:int, off:int, c0:int, c1:int, c2:int, c3:int) -> int =
  (gdtac_rb(b, off + 0) == c0 && gdtac_rb(b, off + 1) == c1 &&
   gdtac_rb(b, off + 2) == c2 && gdtac_rb(b, off + 3) == c3) ? 1 : 0;

/// Returns 1 if token b[off..off+len) matches 5 ASCII bytes (c0..c4) exactly.
effect(mmap) fn gdtac_eq5(b:int, off:int, c0:int, c1:int, c2:int) -> int =
  gdtac_rb(b, off + 0) == c0 && gdtac_rb(b, off + 1) == c1 && gdtac_rb(b, off + 2) == c2 ? 1 : 0;

/// Returns 1 if token b[off..off+len) equals "@GS_SEED@" (9 bytes).
effect(mmap) fn gdtac_is_gs_seed(b:int, off:int, len:int) -> int =
  len != 9 ? 0 :
  (gdtac_eq4(b, off, 64, 71, 83, 95) == 1 &&
   gdtac_eq4(b, off + 4, 83, 69, 69, 68) == 1 &&
   gdtac_rb(b, off + 8) == 64) ? 1 : 0;

/// Returns 1 if token b[off..off+len) equals "@cat" (4 bytes).
effect(mmap) fn gdtac_is_cat(b:int, off:int, len:int) -> int =
  len != 4 ? 0 : gdtac_eq4(b, off, 64, 99, 97, 116);

/// Returns 1 if token b[off..off+len) equals "@capture" (8 bytes).
effect(mmap) fn gdtac_is_capture(b:int, off:int, len:int) -> int =
  len != 8 ? 0 :
  (gdtac_eq4(b, off, 64, 99, 97, 112) == 1 &&
   gdtac_eq4(b, off + 4, 116, 117, 114, 101) == 1) ? 1 : 0;

/// Returns 1 if token b[off..off+len) equals "--cli" (5 bytes).
effect(mmap) fn gdtac_is_cli(b:int, off:int, len:int) -> int =
  len != 5 ? 0 :
  (gdtac_eq4(b, off, 45, 45, 99, 108) == 1 && gdtac_rb(b, off + 4) == 105) ? 1 : 0;

/// Returns 1 if token b[off..off+len) equals "--dep" (5 bytes).
effect(mmap) fn gdtac_is_dep(b:int, off:int, len:int) -> int =
  len != 5 ? 0 :
  (gdtac_eq4(b, off, 45, 45, 100, 101) == 1 && gdtac_rb(b, off + 4) == 112) ? 1 : 0;

/// Returns 1 if token b[off..off+len) equals "--geo" (5 bytes).
effect(mmap) fn gdtac_is_geo(b:int, off:int, len:int) -> int =
  len != 5 ? 0 :
  (gdtac_eq4(b, off, 45, 45, 103, 101) == 1 && gdtac_rb(b, off + 4) == 111) ? 1 : 0;

/// Returns 1 if token b[off..off+len) equals "--bundle" (8 bytes).
effect(mmap) fn gdtac_is_bundle(b:int, off:int, len:int) -> int =
  len != 8 ? 0 :
  (gdtac_eq4(b, off, 45, 45, 98, 117) == 1 &&
   gdtac_eq4(b, off + 4, 110, 100, 108, 101) == 1) ? 1 : 0;

/// Returns 1 if token b[off..off+len) equals "--regions" (9 bytes).
effect(mmap) fn gdtac_is_regions(b:int, off:int, len:int) -> int =
  len != 9 ? 0 :
  (gdtac_eq4(b, off, 45, 45, 114, 101) == 1 &&
   gdtac_eq4(b, off + 4, 103, 105, 111, 110) == 1 &&
   gdtac_rb(b, off + 8) == 115) ? 1 : 0;

/// Returns 1 if token b[off..off+len) equals "--scalars" (9 bytes).
effect(mmap) fn gdtac_is_scalars(b:int, off:int, len:int) -> int =
  len != 9 ? 0 :
  (gdtac_eq4(b, off, 45, 45, 115, 99) == 1 &&
   gdtac_eq4(b, off + 4, 97, 108, 97, 114) == 1 &&
   gdtac_rb(b, off + 8) == 115) ? 1 : 0;

/// Returns 1 if token b[off..off+len) equals "--ordinal" (9 bytes).
effect(mmap) fn gdtac_is_ordinal(b:int, off:int, len:int) -> int =
  len != 9 ? 0 :
  (gdtac_eq4(b, off, 45, 45, 111, 114) == 1 &&
   gdtac_eq4(b, off + 4, 100, 105, 110, 97) == 1 &&
   gdtac_rb(b, off + 8) == 108) ? 1 : 0;

/// Returns 1 if token b[off..off+len) equals "--bool-mask" (11 bytes).
effect(mmap) fn gdtac_is_bool_mask(b:int, off:int, len:int) -> int =
  len != 11 ? 0 :
  (gdtac_eq4(b, off, 45, 45, 98, 111) == 1 &&
   gdtac_eq4(b, off + 4, 111, 108, 45, 109) == 1 &&
   gdtac_eq5(b, off + 8, 97, 115, 107) == 1) ? 1 : 0;

/// Returns 1 if token b[off..off+len) equals "--no-isolate" (12 bytes).
effect(mmap) fn gdtac_is_no_isolate(b:int, off:int, len:int) -> int =
  len != 12 ? 0 :
  (gdtac_eq4(b, off, 45, 45, 110, 111) == 1 &&
   gdtac_eq4(b, off + 4, 45, 105, 115, 111) == 1 &&
   gdtac_eq4(b, off + 8, 108, 97, 116, 101) == 1) ? 1 : 0;

/// Returns 1 if token b[off..off+len) equals "--det-compile" (13 bytes).
effect(mmap) fn gdtac_is_det_compile(b:int, off:int, len:int) -> int =
  len != 13 ? 0 :
  (gdtac_eq4(b, off, 45, 45, 100, 101) == 1 &&
   gdtac_eq4(b, off + 4, 116, 45, 99, 111) == 1 &&
   gdtac_eq4(b, off + 8, 109, 112, 105, 108) == 1 &&
   gdtac_rb(b, off + 12) == 101) ? 1 : 0;

/// Returns 1 if token b[off..off+len) equals "--scalar-result" (15 bytes).
effect(mmap) fn gdtac_is_scalar_result(b:int, off:int, len:int) -> int =
  len != 15 ? 0 :
  (gdtac_eq4(b, off, 45, 45, 115, 99) == 1 &&
   gdtac_eq4(b, off + 4, 97, 108, 97, 114) == 1 &&
   gdtac_eq4(b, off + 8, 45, 114, 101, 115) == 1 &&
   gdtac_eq5(b, off + 12, 117, 108, 116) == 1) ? 1 : 0;

/// Returns 1 if token b[off..off+len) equals "--region-result" (15 bytes).
effect(mmap) fn gdtac_is_region_result(b:int, off:int, len:int) -> int =
  len != 15 ? 0 :
  (gdtac_eq4(b, off, 45, 45, 114, 101) == 1 &&
   gdtac_eq4(b, off + 4, 103, 105, 111, 110) == 1 &&
   gdtac_eq4(b, off + 8, 45, 114, 101, 115) == 1 &&
   gdtac_eq5(b, off + 12, 117, 108, 116) == 1) ? 1 : 0;

/// Returns 1 if token b[off..off+len) equals ".gs-cache/cas/gs_strip_surface.elf" (34 bytes).
effect(mmap) fn gdtac_is_strip_surface(b:int, off:int, len:int) -> int =
  len != 34 ? 0 :
  (gdtac_eq4(b, off, 46, 103, 115, 45) == 1 &&
   gdtac_eq4(b, off + 4, 99, 97, 99, 104) == 1 &&
   gdtac_eq4(b, off + 8, 101, 47, 99, 97) == 1 &&
   gdtac_eq4(b, off + 12, 115, 47, 103, 115) == 1 &&
   gdtac_eq4(b, off + 16, 95, 115, 116, 114) == 1 &&
   gdtac_eq4(b, off + 20, 105, 112, 95, 115) == 1 &&
   gdtac_eq4(b, off + 24, 117, 114, 102, 97) == 1 &&
   gdtac_eq4(b, off + 28, 99, 101, 46, 101) == 1 &&
   gdtac_rb(b, off + 32) == 108 &&
   gdtac_rb(b, off + 33) == 102) ? 1 : 0;

/// Classifies a standalone tool-head or flag token at b[off..off+len); returns gdtac_role_unknown() (0) if unrecognized.
effect(mmap) fn gdtac_classify_tok(b:int, off:int, len:int, cap:int) -> int =
  (off < 0 || len <= 0 || off + len > cap) ? 0 :
  gdtac_is_gs_seed(b, off, len) == 1 ? 1 :
  gdtac_is_cat(b, off, len) == 1 ? 2 :
  gdtac_is_strip_surface(b, off, len) == 1 ? 3 :
  gdtac_is_capture(b, off, len) == 1 ? 4 :
  gdtac_is_det_compile(b, off, len) == 1 ? 10 :
  gdtac_is_bundle(b, off, len) == 1 ? 11 :
  gdtac_is_dep(b, off, len) == 1 ? 20 :
  gdtac_is_cli(b, off, len) == 1 ? 21 :
  gdtac_is_regions(b, off, len) == 1 ? 22 :
  gdtac_is_scalars(b, off, len) == 1 ? 23 :
  gdtac_is_scalar_result(b, off, len) == 1 ? 24 :
  gdtac_is_region_result(b, off, len) == 1 ? 25 :
  gdtac_is_ordinal(b, off, len) == 1 ? 26 :
  gdtac_is_no_isolate(b, off, len) == 1 ? 27 :
  gdtac_is_geo(b, off, len) == 1 ? 28 :
  gdtac_is_bool_mask(b, off, len) == 1 ? 29 : 0;

/// Returns the role expected when parser state st is waiting for a positional/value argument.
fn gdtac_state_role(st:int) -> int =
  st == 1 ? 40 :
  st == 2 ? 41 :
  st == 3 ? 42 :
  st == 4 ? 43 :
  st == 5 ? 44 :
  st == 6 ? 45 : 0;

/// Returns the next parser state after observing role code r in state st.
fn gdtac_next_state(st:int, r:int) -> int =
  st == 1 ? 2 :
  st == 2 ? 0 :
  st == 3 ? 0 :
  st == 4 ? 0 :
  st == 5 ? 0 :
  st == 6 ? 0 :
  r == 10 ? 1 :
  r == 20 ? 3 :
  r == 22 ? 4 :
  r == 23 ? 5 :
  r == 26 ? 6 : 0;

/// Classifies token at b[off..off+len) under parser state st; returns role code (explicit 0 if unknown).
effect(mmap) fn gdtac_step_role(b:int, off:int, len:int, cap:int, st:int) -> int =
  st > 0 ? gdtac_state_role(st) : gdtac_classify_tok(b, off, len, cap);

/// Checks caller-supplied consumer limit (max_toks >= count >= 0); returns 0 if within limit or -1 if exceeded.
fn gdtac_check_limit(count:int, max_toks:int) -> int =
  (count < 0 || max_toks < 0 || count > max_toks) ? -1 : 0;
