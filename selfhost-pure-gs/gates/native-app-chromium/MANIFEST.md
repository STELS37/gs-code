# chromium_host_policy_core — MANIFEST

**Task:** `GSR-NATIVE-APP-HOST-HARNESS-CHROMIUM-ZERO-LIBC`
**Host:** `de3`
**Path:** `selfhost-pure-gs/gates/native-app-chromium/`
**Source Harness (read-only):** `integration/native-app/chromium.mjs` (`4,345` B)

## Artifact Metadata

| Field | Value |
|---|---|
| Binary | `chromium_host_policy_core.elf` |
| Size | `14,336` bytes |
| SHA-256 (ELF) | `1aeb2fbf6df10aac4caf3ff6cfd424fb4fb121f148804dfb0481681e2cf3e08f` |
| Source | `chromium_host_policy_core.c` |
| SHA-256 (src) | `ac59ce08cdcbe5e97c19eba28b82ffdd140fb90d7ad4565e6ca36694df1ad1f2` |
| Deterministic Build | `DET=true` (`build1.elf == build2.elf`) |
| Linkage | `INTERP=0 DYN_SEC=0 NEEDED=0` (freestanding static zero-libc ELF64) |
| Runtime Links | `gs_rt_fs.o`, `gs_rt_proc.o`, `gs_rt_crypto.o`, `gs_rt_arena.o` |
| Symlink Hardening | `O_NOFOLLOW` on both profile dir (`O_DIRECTORY \| O_NOFOLLOW`) and `DevToolsActivePort` |

## Subcommands

- `selftest`: runs 26 internal policy checks (`CHROMIUM_HOST_POLICY_SELFTEST=PASS checks=26/26`).
- `constants`: emits exact `chromium.mjs` constants (`DEFAULT_UNTIL_TIMEOUT_MS=12000`, `DEFAULT_POLL_INTERVAL_MS=50`, `DEFAULT_CDP_CMD_TIMEOUT_MS=10000`, `DEFAULT_CLOSE_GRACE_MS=2000`, `DEFAULT_POST_KILL_DELAY_MS=150`, `STDERR_TAIL_MAX_BYTES=6000`, `BROWSER_CLOSE_ID=2147483647`).
- `launch-args <profile> <uid>`: emits 12 base args (+ `--no-sandbox` iff `uid==0`, trailing `about:blank`).
- `validate-binary <bin>`: allowlists `chromium`, `chromium-browser`, `google-chrome`, `google-chrome-stable` (bare or absolute, no `..`, no shell metacharacters).
- `parse-port <raw>`: validates `DevToolsActivePort` port (`1..65535`) and emits `http://127.0.0.1:<port>/json/list`.
- `validate-ws <url> <port>`: enforces `ws://127.0.0.1:<port>/devtools/{page,browser}/...`, no `@`, no `..`.
- `check-profile-port <profile_dir>`: validates dir & `DevToolsActivePort` with `O_NOFOLLOW`.

## Exit Codes

- `0`: PASS
- `2`: Invalid CLI usage
- `3`: Invalid profile path
- `4`: Symlink detected (`O_NOFOLLOW` / `ELOOP`)
- `5`: Invalid binary path / policy violation
- `6`: Invalid CDP port
- `7`: Invalid CDP WebSocket URL
- `8`: Missing file/directory
- `9`: Self-test failure

## Verification

- `DET=true` (`build1.elf == build2.elf`)
- `INTERP=0 DYN_SEC=0 NEEDED=0`
- `CHROMIUM_HOST_POLICY_SELFTEST=PASS checks=26/26`
- `PARITY_AND_NEG=18/18_PASS` (under `env -i PATH=""`)
- `integration/native-app/chromium.mjs` untouched (read-only)
