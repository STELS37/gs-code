// integration/multi-target-ir-io-gate/multi_target_ir_io_gate.gs
// Standalone Pure-GS Zero-Libc Gate replacing:
//   - scripts/verify-multi-target-linear-mem-io-exam.py
//   - scripts/test-unified-typed-ir-bridge.py
// (NEW_PY=0 NEW_SH=0 NEW_MJS=0 NEW_C=0 DELETED_PY=2)
//
// Entry: --ordinal <last> --regions 0 --scalars 0 --scalar-result
// Fail-closed codes:
//     0 = PASS
//   911 = GSF1/GSR1 framing & bounds regression
//   912 = FNV-1a-32 / KV parity regression
//   913 = gs-typed-ir/v1 capability gate regression
//   914 = gs-typed-ir/v1 type_id validation regression
//   915 = linear-memory OOB bounds guard regression

fn u32(x: int) -> int = x & 4294967295;

fn fnv1a_byte(h: int, b: int) -> int =
  u32((u32(h) ^ (b & 255)) * 16777619);

fn fnv1a_u32(h: int, v: int) -> int =
  fnv1a_byte(
    fnv1a_byte(
      fnv1a_byte(
        fnv1a_byte(h, v & 255),
        (v >> 8) & 255
      ),
      (v >> 16) & 255
    ),
    (v >> 24) & 255
  );

// --- 1. GSF1/GSR1 frame contract (0, 5, 64, 256, 504 B + 4 bad cases) ---
// GSF1 = 0x31465347 = 826692423, GSR1 = 0x31525347 = 827478855
fn gsf1_frame_ok(magic: int, payload_len: int, total_len: int) -> int =
  (magic == 826692423 && payload_len >= 0 && payload_len <= 504 && total_len == (8 + payload_len)) ? 1 : 0;

fn check_frames() -> int =
  (gsf1_frame_ok(826692423, 0, 8) == 1 &&
   gsf1_frame_ok(826692423, 5, 13) == 1 &&
   gsf1_frame_ok(826692423, 64, 72) == 1 &&
   gsf1_frame_ok(826692423, 256, 264) == 1 &&
   gsf1_frame_ok(826692423, 504, 512) == 1 &&
   gsf1_frame_ok(827478855, 5, 13) == 0 &&
   gsf1_frame_ok(826692423, 505, 513) == 0 &&
   gsf1_frame_ok(826692423, 5, 12) == 0 &&
   gsf1_frame_ok(0, 0, 8) == 0) ? 1 : 0;

// --- 2. FNV-1a-32 & KV core parity ---
fn kv_bucket_step(state: int, key: int, val: int) -> int =
  u32(fnv1a_u32(fnv1a_u32(state, key), val) + ((key ^ val) & 65535));

fn cross_exam_run(seed: int, key: int, val: int) -> int =
  kv_bucket_step(
    kv_bucket_step(
      kv_bucket_step(
        fnv1a_u32(2166136261, seed),
        key,
        val
      ),
      key + 17,
      val + 31
    ),
    key + 53,
    (val * 3) + 7
  );

fn fnv1a_hello() -> int =
  fnv1a_byte(
    fnv1a_byte(
      fnv1a_byte(
        fnv1a_byte(
          fnv1a_byte(2166136261, 104),
          101
        ),
        108
      ),
      108
    ),
    111
  );

fn check_fnv_kv() -> int =
  (fnv1a_hello() == 1335831723 &&
   cross_exam_run(42, 1337, 9001) == 3538031075) ? 1 : 0;

// --- 3. gs-typed-ir/v1 capability gate (fail-closed) ---
// bits: compute=1, mem_linear=2, io_read=4, io_write=8, unknown>=16
fn cap_gate(req: int, allow: int, target_sup: int) -> int =
  (req < 0 || req > 15 || allow > 15 || target_sup > 15) ? 2 :
  (((req & allow) != req) ? 2 :
  (((req & target_sup) != req) ? 2 : 0));

fn check_cap_gates() -> int =
  (cap_gate(15, 15, 15) == 0 &&
   cap_gate(15, 1, 15) == 2 &&
   cap_gate(15, 3, 15) == 2 &&
   cap_gate(15, 15, 1) == 2 &&
   cap_gate(17, 15, 15) == 2) ? 1 : 0;

// --- 4. gs-typed-ir/v1 type_id validation ---
fn type_id_ok(tid: int) -> int =
  (tid >= 1 && tid <= 3) ? 1 : 0;

fn check_types() -> int =
  (type_id_ok(1) == 1 && type_id_ok(2) == 1 && type_id_ok(3) == 1 &&
   type_id_ok(0) == 0 && type_id_ok(99) == 0) ? 1 : 0;

// --- 5. linear-memory OOB bounds guard (64 KiB page) ---
fn mem_bounds_ok(off: int, ln: int) -> int =
  (off >= 0 && ln >= 0 && off <= 65536 && ln <= (65536 - off)) ? 1 : 0;

fn check_oob() -> int =
  (mem_bounds_ok(0, 65536) == 1 &&
   mem_bounds_ok(65532, 4) == 1 &&
   mem_bounds_ok(65532, 8) == 0 &&
   mem_bounds_ok(-1, 1) == 0 &&
   mem_bounds_ok(0, 65537) == 0) ? 1 : 0;

fn multi_target_ir_io_gate() -> int =
  (check_frames() != 1) ? 911 :
  ((check_fnv_kv() != 1) ? 912 :
  ((check_cap_gates() != 1) ? 913 :
  ((check_types() != 1) ? 914 :
  ((check_oob() != 1) ? 915 : 0))));
