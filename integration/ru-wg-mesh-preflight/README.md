# RU1 / RU2 WG Mesh Preflight (Pure-GS Zero-Libc)

Replacements for legacy `ru1_wg_mesh_preflight.c` and `ru2_wg_mesh_preflight.c` (`RU1-RU2-NEXT-LEGACY-C-OR-SH-GATE-RETIRE-V1`, `salts=134001..134020`).

- `ru1_wg_mesh_preflight.gs` (`salt=134001`): checks 5 WireGuard/mesh interfaces (`wg-d3raw`, `wg-cluster`, `wg0`, `cfw`, `wg-fi1`, or single `--iface` override) via `/sys/class/net/<iface>/operstate` and 7 tokens in `/etc/nginx/conf.d/zz-mcp-auth-mesh.conf` (or `--config <path>`) using `O_RDONLY|O_NOFOLLOW`.
- `ru2_wg_mesh_preflight.gs` (`salt=134002`): checks the same 5 interfaces (plus optional extra `--iface`) and 7 RU2 mesh tokens using `O_RDONLY|O_NOFOLLOW`.
- Both support `--selftest`, `DET=2/2`, `PT_INTERP=0`, `PT_DYNAMIC=0`, and run under `env -i PATH=""`.
