# native_app_host_suite_gate — MANIFEST

**Task:** `GSR-ALL-TREES-MASTER-GATE-V6`
**Host:** `de3`
**Path:** `selfhost-pure-gs/gates/native-app-host-suite/`

## Artifact Metadata

| Field | Value |
|---|---|
| Binary | `native_app_host_suite_gate.elf` |
| Size | `9,864` bytes |
| SHA-256 (ELF) | `2135a18f3969908f293af844f0fa8b6750f6040b347bebf7aab41ff55d09dbe5` |
| Source | `native_app_host_suite_gate.c` |
| SHA-256 (src) | `fe3810c5894720910c725ace4134882365dcfd8d86a44822d31b596f6a9fb212` |
| Deterministic Build | `DET=true` (`build1.elf == build2.elf`) |
| Linkage | `INTERP=0 DYN_SEC=0 NEEDED=0` (freestanding static zero-libc ELF64) |
| Runtime Links | `gs_rt_fs.o`, `gs_rt_proc.o`, `gs_rt_crypto.o`, `gs_rt_arena.o` |

## Verified Host Policy Cores (3/3)

| Label | Path | Size | SHA-256 |
|---|---|---|---|
| `chromium` | `selfhost-pure-gs/gates/native-app-chromium/chromium_host_policy_core.elf` | `14,336` B | `1aeb2fbf6df10aac4caf3ff6cfd424fb4fb121f148804dfb0481681e2cf3e08f` |
| `desktop` | `selfhost-pure-gs/gates/native-app-desktop/desktop_host_policy_core.elf` | `14,704` B | `792a8c686d588bcb2bf8a618945e4e5660ad0ef4a0b4f7a4b518d459746b2b4c` |
| `browser` | `selfhost-pure-gs/gates/native-app-browser/browser_host_policy_core.elf` | `14,152` B | `91bd4e91838754132fe04dc001fb4a9c8927c068776f0d27dea45051f5139ccd` |

Checks: `O_NOFOLLOW`, regular file, exact byte size, in-process `gs_sha256` digest verification, and raw `fork`/`execve`/`wait4` (`envp = { NULL }`) executing each core's `selftest`.
