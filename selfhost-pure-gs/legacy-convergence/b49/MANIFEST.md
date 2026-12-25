# Legacy Convergence Batch 49 (`b49`)

Deterministic standalone pure-GS zero-libc ELF64 cores for all 5 `examples/**/*.ts` modules under `selfhost-pure-gs/legacy-convergence/b49/`, compiled via `selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile <src.gs> <out.elf> --ordinal -1 --regions 0 --scalars 16 --bool-mask 0 --scalar-result` inside an isolated worktree off `origin/main` (`edbbf2f2`).

## Binaries

| Binary | Source module | Size (B) | SHA-256 | DET | INTERP / DYN_SEC / NEEDED | Dispatch ops |
| --- | --- | ---: | --- | --- | --- | --- |
| `bin/gs_http_wallet_api_core.elf` | `examples/http-wallet/frontend/api.ts` | `3315` | `9fa56e7423738d148ddeb99a06f4b7cd5b21b8a082a2f1ea6a18c73748f0ae95` | `True` | `0 / 0 / 0` | `0:magic(4901) 1:is_http_ok 2:is_valid_balance 3:load_balance_outcome` |
| `bin/gs_http_wallet_view_core.elf` | `examples/http-wallet/frontend/view.ts` | `4019` | `f17fd1ecdb4b037782fa39db88880f5cf7a1d5e0853804799663ae835aaa1ee3` | `True` | `0 / 0 / 0` | `0:magic(4902) 1:render_balance_value 2:digit_count 3:is_renderable` |
| `bin/gs_wallet_ledger_core.elf` | `examples/wallet/ledger.ts` | `3091` | `26bd177c3eeceed39bf8ad535ffbe9d94f5fa7d9105938f74176cb6f6fa672d3` | `True` | `0 / 0 / 0` | `0:magic(4903) 1:is_valid_debit 2:debit` |
| `bin/gs_wallet_transfer_core.elf` | `examples/wallet/transfer.ts` | `3091` | `656f7b6629f259d9d59b432f8c7cbb520bb69b1f3e8637cd23f914152fee94cd` | `True` | `0 / 0 / 0` | `0:magic(4904) 1:is_valid_transfer 2:transfer` |
| `bin/gs_wallet_view_core.elf` | `examples/wallet/view.ts` | `4147` | `7913b5a3e5bc0605e001e09677434f65c9246eb046bb185aa3cb49365a9d6da0` | `True` | `0 / 0 / 0` | `0:magic(4905) 1:preview_value 2:preview_digit_count 3:is_previewable` |

## Verification Summary

- Batch 49 total ELF64 size: `17,663 B` (`3,315 + 4,019 + 3,091 + 3,091 + 4,147`)
- Source scope: 5/5 `examples/**/*.ts` (`io_imports=0`)
- Determinism (`cmp` against fresh `--det-compile` rebuilds): `5/5 DET=true`
- Zero-libc audit (`readelf`): `INTERP=0 DYN_SEC=0 NEEDED=0` on all 5 binaries
- Parity & negative checks (`env -i PATH=""` via POSIX `sh verify_b49.sh`, zero `.py`/`.js`): `GS_LC_B49_PARITY=67/67 FAIL=0`
- ABI note: `gs_driver_p3.elf` scalar-result ABI expects 16 LE `int64` words on stdin, outputs 1 LE `int64` word on stdout, fails closed with `rc=3` on negative `s1` inputs; explicit `amount >= 0` guards return `-1` (`rc=0`) on negative `s2`.
