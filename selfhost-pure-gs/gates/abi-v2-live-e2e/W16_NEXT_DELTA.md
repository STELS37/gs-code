# W16 Next Delta — Exact Headroom & `.rodata` String-Literal Emit Plan

## Baseline after W16 (`d489eed8` + W16)
- `total_s1_s5`: `387,963 B` (`+1,440 B` vs W15 `386,523 B`; includes S1–S4 `sys_fstat` + S4 `openat` `O_NOFOLLOW|O_CLOEXEC=0xA0000` + S5 seccomp-BPF `SYS_fstat` allowlist)
- Ceiling: `393,216 B` (`384 KiB`)
- Remaining headroom: **`5,253 B`**

## Live ABI v2 Syscall Table (`S1 -> S2 -> S3 -> S4`)
| Builtin | `ck` | S1 `op` | IR `op` | Emit `op` | x86-64 B | Effect Gate | Notes |
| --- | ---: | ---: | ---: | ---: | ---: | --- | --- |
| `cli_argc()` | 31 | 62 | 53 | 308 | 4 | none | `argc` |
| `cli_argv_ptr(i)` | 32 | 63 | 54 | 309 | 45 | none | `argv[i]` pointer |
| `sys_exit(rc)` | 33 | 64 | 55 | 310 | 9 | `exit_group` (256) | `nr=231` |
| `sys_close(fd)` | 34 | 65 | 56 | 311 | 9 | `close` (8) | `nr=3` |
| `sys_read(fd,p,n)` | 35 | 66 | 57 | 312 | 8 | `read` (2) | `nr=0` |
| `sys_write(fd,p,n)` | 36 | 67 | 58 | 313 | 11 | `write` (4) | `nr=1` |
| `sys_openat(dfd,p,f,m)` | 37 | 68 | 59 | 314 | 20 | `openat` (1) | `nr=257`, **forces `O_NOFOLLOW \| O_CLOEXEC` (`0xA0000`)** |
| `cli_argv_len(i)` | 38 | 69 | 60 | 315 | 19 | none | NUL-term len |
| `sys_write_byte(fd,b)` | 39 | 70 | 61 | 316 | 20 | `write` (4) | `nr=1`, 1B stack buf |
| `sys_write_i64(fd,v)` | 40 | 71 | 62 | 317 | 85 | `write` (4) | `nr=1`, 0/pos/neg/`INT64_MIN` |
| `sys_fstat(fd,buf)` | 41 | 72 | 63 | 318 | 10 | `openat\|read` (3) | `nr=5` |

## Estimated Budget for W17: `.rodata` String-Literal / Byte-Slice Emit
- Estimated S1–S5 growth: `~3,400–4,200 B` (fits inside `5,989 B` headroom if done as a single minimal append-only literal pool in S1 + offset/len token in S2–S4 + `PT_LOAD` tail append in S5):
  - S1 (`source-inventory-builder.gs`): lexer `"..."` token + literal byte pool at `920000+` (`~1,200 B`).
  - S2/S3 (`source-inventory-resolver.gs`, `record-projector.gs`): pass-through `(off, len)` pair (`~600 B`).
  - S4 (`record-emitter.gs`): `lea rip+rel(%rip), %rax` (`7 B`) + `push %rax` (`~900 B`).
  - S5 (`record-elf-linker.gs`): append literal pool bytes after `.text` inside the same RX/R `PT_LOAD` (`~700 B`).
- Remaining safety margin after W17 estimate: `~1,800–2,600 B` under `393,216 B`.
