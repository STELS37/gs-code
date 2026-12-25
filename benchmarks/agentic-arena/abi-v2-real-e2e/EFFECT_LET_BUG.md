# Effectful `let`-Binding Re-Evaluation Bug — **FIXED (`W19 @ 88112d15`, `PASS`)**

**Reproducer:** `benchmarks/agentic-arena/abi-v2-real-e2e/abiv2_let_eval_once_probe.gs`

```gs
effect(openat, write, close, exit_group)
fn main(x:int) -> int =
  let w = sys_write(1, "PING\n", 5),
      fd = sys_openat(-100, "/etc/hostname\0", 0, 0),
      cl = fd >= 0 ? sys_close(fd) : -1 in
  (w == 5 && fd >= 0 && cl == 0 && w > 0) ? 0 : 1;
```

## Before vs After (`strace -e trace=openat,write,close`)

| Syscall | Expected | Before `W19` (`9fe304b7`, `XFAIL`) | After `W19` (`88112d15`, **`PASS`**) |
|---|---:|---:|---:|
| `openat` | **1** | 3 | **1** |
| `write` | **1** | 2 | **1** |
| `close` | **1** | 1 | **1** |

Exact trace after `W19` (`1,977 B`, `rc=0`):
```text
write(1, "PING\n", 5)                   = 5
openat(AT_FDCWD, "/etc/hostname", O_RDONLY|O_NOFOLLOW|O_CLOEXEC) = 3
close(3)                                = 0
+++ exited with 0 +++
```

## Impact on Live E2E Probes (`BENCH_RESULTS.tsv`)

| Probe | Syscalls Before `W19` | Syscalls After `W19` | Delta |
|---|---:|---:|---|
| `openat_fstat` | `27` (`openat:14,fstat:4,read:2,close:2`) | **`10`** (`openat:1,fstat:2,read:1,close:1`) | **−17 (−63%)** |
| `w17_rodata_slice` | `12` (`openat:4,write:4,close:1`) | **`10`** (`openat:2,write:4,close:1`) | **−2 (−17%)** |
| `write_byte_i64` | `19` | `19` | `0` |
| `seccomp_allowlist` | `6` | `6` | `0` |

*Note:* `w17_rodata_slice` intentionally performs 2 distinct `openat` calls (`/etc/hostname` + `/etc/nonexistent_abiv2_w17`), so `10` total syscalls (`openat:2,write:4,close:1,execve:1,prctl:1,seccomp:1`) is the theoretical minimum.
