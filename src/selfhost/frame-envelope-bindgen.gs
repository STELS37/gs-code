// Deterministic GSE4 (std/frame-envelope) multi-language binding emitter spec.
// Source of truth: bindings/gse4/gse4_schema.json (gs-frame-envelope-v1).
// Targets (6): C-FFI header (.h), TypeScript (.ts/.d.ts), Python (ctypes),
// Go (.go), Rust (#[repr(C)] safe wrapper .rs), Kotlin/Android JNI (.kt).

fn feb_magic() -> int ensures result == 1196639540 = 1196639540;
fn feb_version() -> int ensures result == 1 = 1;
fn feb_word_bytes() -> int ensures result == 4 = 4;
fn feb_total_bytes() -> int ensures result == 640 = 640;
fn feb_target_count() -> int ensures result == 6 = 6;
fn feb_status_count() -> int ensures result == 8 = 8;

fn feb_off_resp() -> int ensures result == 0 = 0;
fn feb_off_hdr() -> int ensures result == 256 = 256;
fn feb_off_req() -> int ensures result == 320 = 320;
fn feb_off_auth() -> int ensures result == 576 = 576;

fn feb_cap_resp() -> int ensures result == 64 = 64;
fn feb_cap_hdr() -> int ensures result == 16 = 16;
fn feb_cap_req() -> int ensures result == 64 = 64;
fn feb_cap_auth() -> int ensures result == 16 = 16;
fn feb_hdr_min_words() -> int ensures result == 8 = 8;
fn feb_auth_min_words() -> int ensures result == 5 = 5;

fn feb_cap_read() -> int ensures result == 1 = 1;
fn feb_cap_write() -> int ensures result == 2 = 2;
fn feb_cap_exec() -> int ensures result == 4 = 4;
fn feb_cap_admin() -> int ensures result == 8 = 8;
fn feb_cap_net() -> int ensures result == 16 = 16;
fn feb_cap_all() -> int ensures result == 31 = 31;
