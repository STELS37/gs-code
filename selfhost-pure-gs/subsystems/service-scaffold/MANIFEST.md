# Pure-GS Subsystem: `service-scaffold` (Universal `NO-PER-PROJECT-KERNELS` Governance & Layer Classifier)

- **Source**: `service_scaffold.gs` (100% Pure-GS zero-libc governance kernel compiled by GS S1-S5 self-hosting compiler).
- **Use Cases**: Native Pure-GS enforcement of the `NO-PER-PROJECT-KERNELS` platform law inside `gs.elf` and CI gates — validates service names (`[a-z0-9_-]`, len 1..64, no leading `-`), blocks path traversal (`..`) and any target path under `apps/pure-gs`, and classifies canonical platform layers (`1=compiler`, `2=subsystem`, `3=stdlib`, `4=thin-service`, `104=FORBIDDEN_PER_PROJECT_KERNEL`).
- **Binary**: `bin/service_scaffold.elf` (`10,594 B`, `DET=true`, `ZERO_LIBC=true`, SHA-256 `4decc1152175389da747c48c172da5af799f50c1ed7ac337ce876835202977b3`).
- **ABI**: `--ordinal -1 --regions 1 --geo 256,0,0 --scalars 3 --bool-mask 0 --region-result` (`<Q3q256i`: `region_len=256`, `mode`, `name_len`, `path_len`, `buf[0..63]=name`, `buf[64..255]=path`; output `256*i32`, verdict in `out[255]`).
- **Verification (`env -i PATH=""`)**: `18/18 PASS` (`12/12` built-in self-test + `6/6` live validation & layer classification checks).
