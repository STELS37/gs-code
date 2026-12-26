# Frame-ABI v1 Scalar Domain Contract & Signed `i64` Proto

- **Task:** `GS-MASTER-FRAME-ABI-SIGNED-I64-RC3-FIX` (continuation of `GS-MASTER-PACK-LE-SIGNED-I64-AND-BATCH-PARITY` @ `925c32c69624`)
- **Live baseline:** `selfhost-pure-gs/bin/gs_driver_p3.elf` (untouched)
- **Fences respected:** Zero edits to live `selfhost-pure-gs/runtime/gs_driver_p3.elf`, `src/selfhost/sha256.gs`, `src/native-tensor-cpu.c`, `tools/common/gs_tool_rt.h`, `src/mcp-stdio.mjs`; zero new `.c`; zero `.bak*`.

## 1. Root Cause of `exit_code=3` on Negative & `> UINT32_MAX` Scalar Inputs

When a pure-GS function such as:

```gs
fn add2(a: int, b: int) -> int = a + b;
```

is compiled via `gs_driver_p3.elf --det-compile --ordinal -1 --regions 0 --scalars 2 --bool-mask 0 --scalar-result` (producing a 1,859 B zero-libc static ELF64), the entry prologue template in `src/selfhost/record-instruction-atlas.gs:58` emits an **unsigned `UINT32_MAX` (`0xffffffff`) upper-bound check** on every scalar argument before invoking the compiled body:

```asm
0x49f: b8 ff ff ff ff    mov    eax, 0xffffffff          ; 4294967295
0x4a4: 48 39 45 f8       cmp    QWORD PTR [rbp-0x8], rax ; arg 0 (unsigned)
0x4a8: 77 15             ja     0x4bf                    ; -> edx=1 -> _start exits 3
0x4aa: 48 39 45 f0       cmp    QWORD PTR [rbp-0x10], rax; arg 1 (unsigned)
0x4ae: 77 0f             ja     0x4bf                    ; -> edx=1 -> _start exits 3
...
0x4bf: 31 c0             xor    eax, eax
0x4c1: ba 01 00 00 00    mov    edx, 0x1                 ; status=1 -> exit_code=3
0x4c6: c9                leave
0x4c7: c3                ret
```

Because `ja` is **unsigned**, the default Frame-ABI v1 scalar input domain is strictly **`[0, 4294967295]` (`u32`)**:

| Input `(a, b)` | Hex representation of `a` | Result (default Frame-ABI v1) | Reason |
|---|---|---|---|
| `(0, 0)` | `0x0000000000000000` | `rc=0`, `0` | In `[0, UINT32_MAX]` |
| `(2, 3)` | `0x0000000000000002` | `rc=0`, `5` | In `[0, UINT32_MAX]` |
| `(0, 4294967295)` | `0x0000000000000000` | `rc=0`, `4294967295` | Upper boundary (`UINT32_MAX`) |
| `(4294967295, 1)` | `0x00000000ffffffff` | `rc=0`, `4294967296` | Body uses full 64-bit `add` |
| `(4294967295, 4294967295)` | `0x00000000ffffffff` | `rc=0`, `8589934590` | Body uses full 64-bit `add` |
| `(0, 4294967296)` | `0x0000000000000000` | `rc=3`, empty stdout | `b > UINT32_MAX` |
| `(-1, 0)` | `0xffffffffffffffff` | `rc=3`, empty stdout | Unsigned `-1 > UINT32_MAX` |
| `(-5, 3)` | `0xfffffffffffffffb` | `rc=3`, empty stdout | Unsigned `-5 > UINT32_MAX` |
| `(INT64_MAX, 0)` | `0x7fffffffffffffff` | `rc=3`, empty stdout | `INT64_MAX > UINT32_MAX` |
| `(INT64_MIN, 0)` | `0x8000000000000000` | `rc=3`, empty stdout | Unsigned `INT64_MIN > UINT32_MAX` |

Meanwhile, the compiled computation body itself (`0x4f3: 48 01 0c 24`, `add QWORD PTR [rsp], rcx`) performs full 64-bit two's complement arithmetic.

## 2. Canonical Contract & Existing Workaround

1. **Default Frame-ABI v1 (`--bool-mask 0`, no signed flag):** **Intentional non-negative `u32` input domain `[0, 4294967295]`**, fail-closed with `exit_code=3` and empty stdout on any argument outside `[0, 4294967295]`. Preserved unchanged for backwards compatibility with existing non-negative fail-closed tests.
2. **Current production signed `i64` pattern (without compiler changes):** Encode signed inputs as `<op, sign_mask, |a_0|, ...>` LE64 on stdin (as used by `integration/py-native-kernels-pure-gs/`, `78/78` CPython parity).
3. **Future compiler opt-in flag (`--signed-i64` proto):** Replace only the 17-byte `u32` upper-bound check sequence (`b8 ff ff ff ff 48 39 45 f8 77 15 48 39 45 f0 77 0f`) in the entry prologue with 17 bytes of `NOP` (`0x90`), keeping the arena non-null check (`test rdi, rdi`), overflow check (`add rax, rsi; jb fail`), seccomp-BPF filter, and all `rel32` offsets byte-invariant.

## 3. Verification (`scripts/test-frame-abi-signed-i64-proto.py`)

Registered in `ci/mandatory-checks.json` as `test-frame-abi-signed-i64-proto` (runnable via `python3 scripts/verify-mandatory-catalog.py --run-check test-frame-abi-signed-i64-proto`, read-only against live `selfhost-pure-gs/bin/gs_driver_p3.elf`).

Run:

```sh
python3 scripts/test-frame-abi-signed-i64-proto.py
```

The test verifies (`GS-FRAME-ABI-SIGNED-I64-OPTIN-AND-CI`):
- Exact pinning of the 17-byte `U32_SCALAR2_GUARD` decimal sequence in `src/selfhost/record-instruction-atlas.gs:58`
- 2-context rule from `ci/platform-capabilities.json` (`min_independent_contexts == 2`) across two independent contexts in `universality_matrix`:
  - **`servers_and_db`**: `fn db_ledger_apply(balance: int, delta: int) -> int = balance + delta;` (`bytes=1859`, `dsha=865edfebb52e`, `psha=7edae5fa229f`)
  - **`games`**: `fn game_hp_step(hp: int, dmg: int) -> int = hp - dmg;` (`bytes=1859`, `dsha=411e6207b9bb`, `psha=a5cefa658be5`)
- Per context:
  - `2/2` deterministic rebuild of the default Frame-ABI v1 ELF64 (`1,859 B`)
  - Default unsigned `u32` compatibility: `5/5` non-negative cases `rc=0` and `6/6` negative / `> UINT32_MAX` cases fail-closed with `rc=3` and empty stdout
  - `2/2` deterministic rebuild of the isolated signed-`i64` proto ELF64 (with zero mutation of live `gs_driver_p3.elf`)
  - `15/15` signed `i64` boundary & two's complement wraparound vectors per context (`30/30` total): `0`, `-1`, `UINT32_MAX`, `UINT32_MAX + 1`, `INT64_MAX`, `INT64_MIN`, `INT64_MAX - 1`, `INT64_MIN + 1`, overflow/underflow wraparound (`INT64_MAX + 1 == INT64_MIN`, `INT64_MIN - 1 == INT64_MAX`, `INT64_MIN + INT64_MIN == 0`, `INT64_MAX + INT64_MAX == -2`, `0 - INT64_MIN == INT64_MIN`, `-1 - INT64_MAX == INT64_MIN`)
