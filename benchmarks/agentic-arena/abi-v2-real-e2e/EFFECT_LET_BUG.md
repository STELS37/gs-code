# Effectful `let`-Binding Re-Evaluation Bug (`XFAIL`)

**Reproducer:** `benchmarks/agentic-arena/abi-v2-real-e2e/abiv2_let_eval_once_probe.gs`

```gs
effect(openat, write, close, exit_group)
fn main(x:int) -> int =
  let w = sys_write(1, "PING\n", 5),
      fd = sys_openat(-100, "/etc/hostname\0", 0, 0),
      cl = fd >= 0 ? sys_close(fd) : -1 in
  (w == 5 && fd >= 0 && cl == 0 && w > 0) ? 0 : 1;
```

## Observed vs Expected (`strace -e trace=openat,write,close`)

Compiled with `scripts/gs-selfhost-compile.sh --cli --regions 0 --scalars 1 --scalar-result` (`1,705 B`, `rc=0`):

| Syscall | Expected | Observed (`XFAIL`) | Why |
|---|---:|---:|---|
| `openat` | **1** | **3** | `fd` referenced in `fd >= 0`, `sys_close(fd)`, and final `fd >= 0` |
| `write` | **1** | **2** | `w` referenced in `w == 5` and `w > 0` |
| `close` | **1** | **1** | `cl` referenced once |

Exact trace:
```text
write(1, "PING\n", 5)                   = 5
openat(AT_FDCWD, "/etc/hostname", O_RDONLY|O_NOFOLLOW|O_CLOEXEC) = 3
openat(AT_FDCWD, "/etc/hostname", O_RDONLY|O_NOFOLLOW|O_CLOEXEC) = 4
openat(AT_FDCWD, "/etc/hostname", O_RDONLY|O_NOFOLLOW|O_CLOEXEC) = 5
close(5)                                = 0
write(1, "PING\n", 5)                   = 5
+++ exited with 0 +++
```

## Impact Observed on Live E2E Probes (`BENCH_RESULTS.tsv`)

- `openat_fstat`: `openat:14`, `fstat:4`, `read:2`, `close:2` (`total=27` syscalls instead of minimal ~8).
- `w17_rodata_slice`: `openat:4` (`total=12` syscalls; `fd` was referenced twice).
- `write_byte_i64` / `seccomp_allowlist`: unaffected (`total=19` / `total=6`) because each effectful binding is referenced once.

## Fix Criteria

When the compiler materializes effectful `let` bindings into a single stack/register slot instead of inlining at every use site, `abiv2_let_eval_once_probe.gs` flips from `XFAIL` to `PASS` (`openat=1`, `write=1`, `close=1`).
