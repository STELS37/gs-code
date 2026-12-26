# mcp-bg-gc-launcher

Pure-GS zero-libc replacement for the `mcp-webagents-background-gc.service` bash wrapper
(`/etc/systemd/system/mcp-webagents-background-gc.service.d/10-fleet-node-runtime.conf`).

- Salt: `134861` (`DE3-MCP-AND-FS-INDEX-NATIVE-FASTPATH`)
- Flags: `--selftest`, `--dry-run`
- Syscalls: `readlink`, `openat(O_RDONLY|O_NOFOLLOW)`, `read`, `write`, `close`, `chdir`, `execve`, `mmap`
- Eliminates 5-6 subprocess spawns per 15s tick (`bash`, `readlink`, `basename`, `systemctl show`, `dirname`) -> single direct `execve`.
