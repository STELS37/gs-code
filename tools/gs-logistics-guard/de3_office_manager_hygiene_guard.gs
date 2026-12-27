// tools/gs-logistics-guard/de3_office_manager_hygiene_guard.gs
// DE3-LOGISTICS-HIGH-FREQ-TIMERS-BATCH6 (salt=136922)
// Pure-GS zero-libc O_NOFOLLOW|O_CLOEXEC pre-check guard for:
//   - office-manager-hygiene.timer (10min / 144/d, default mode)
//   - office-manager-skill-maintenance.timer (6h / 4/d, --skill-maintenance)
//   - green-chat-catalog-promotion.timer (2min / 720/d, --gc-catalog-promo)
//   - green-chat-desktop-promotion.timer (2min / 720/d, --gc-desktop-promo)
//   - green-chat-project-root-hygiene.timer (15min / 96/d, --gc-root-hygiene)
//   - green-chat-reconcile.timer (1h / 24/d, --gc-reconcile)
//   - green-chat-reconcile-full.timer (24h / 1/d, --gc-reconcile-full)
// Modes (strict \0-terminated CLI flags):
//   --selftest
//   --dry-run                    (default if no flags)
//   --skill-maintenance          (_state/skills + skill_runtime.py checks)
//   --gc-catalog-promo           (/srv/projects/green_chat catalog promotion scripts & lock)
//   --gc-desktop-promo           (/srv/projects/green_chat desktop promotion scripts, downloads.json & lock)
//   --gc-root-hygiene            (/srv/projects/green_chat .git dir & /opt/green-chat/.../hygiene.mjs)
//   --gc-reconcile               (/a0/usr/projects/green_chat pay-admin.mjs, var/ & ops lock)
//   --gc-reconcile-full          (/a0/usr/projects/green_chat pay-admin.mjs, var/ & ops lock, full mode)
//   --root <root_dir>
//   --lock <lock_path>
//   --require-opt / --skip-opt   (verify manager_hygiene.py or skill_runtime.py under /opt/...)
// Exit: 0=PRECHECK_OK/PASS, 1=DRIFT (fallback), 2=IO_ERR, 64=ARGS_ERR.

/// Reads an unsigned byte from raw memory at address a.
effect(mmap) fn mh_ub(b:int, o:int) -> int = buf_byte(b, o) & 255;
/// Writes a single byte value v to raw memory at address a.
effect(mmap) fn mh_sb(b:int, o:int, v:int) -> int = buf_set_byte(b, o, v & 255);
/// Reads a 64-bit unsigned integer from raw memory at address a.
effect(mmap) fn mh_r64(b:int, o:int) -> int = buf_u64(b, o);
/// Writes a 64-bit unsigned integer v to raw memory at address a.
effect(mmap) fn mh_w64(b:int, o:int, v:int) -> int = buf_set_u64(b, o, v);

/// Checks whether a CLI argument matches --selftest.
effect(mmap) fn mh_is_selftest(b:int) -> int =
  (mh_ub(b, 0) == 45 && mh_ub(b, 1) == 45 && mh_ub(b, 2) == 115 && mh_ub(b, 3) == 101 && mh_ub(b, 4) == 108 && mh_ub(b, 5) == 102 && mh_ub(b, 6) == 116 && mh_ub(b, 7) == 101 && mh_ub(b, 8) == 115 && mh_ub(b, 9) == 116 && mh_ub(b, 10) == 0) ? 1 : 0;

/// Checks whether a CLI argument matches --dry-run.
effect(mmap) fn mh_is_dry_run(b:int) -> int =
  (mh_ub(b, 0) == 45 && mh_ub(b, 1) == 45 && mh_ub(b, 2) == 100 && mh_ub(b, 3) == 114 && mh_ub(b, 4) == 121 && mh_ub(b, 5) == 45 && mh_ub(b, 6) == 114 && mh_ub(b, 7) == 117 && mh_ub(b, 8) == 110 && mh_ub(b, 9) == 0) ? 1 : 0;

/// Checks whether a CLI argument matches --skill-maint.
effect(mmap) fn mh_is_skill_maint(b:int) -> int =
  (mh_ub(b, 0) == 45 && mh_ub(b, 1) == 45 && mh_ub(b, 2) == 115 && mh_ub(b, 3) == 107 && mh_ub(b, 4) == 105 && mh_ub(b, 5) == 108 && mh_ub(b, 6) == 108 && mh_ub(b, 7) == 45 && mh_ub(b, 8) == 109 && mh_ub(b, 9) == 97 && mh_ub(b, 10) == 105 && mh_ub(b, 11) == 110 && mh_ub(b, 12) == 116 && mh_ub(b, 13) == 101 && mh_ub(b, 14) == 110 && mh_ub(b, 15) == 97 && mh_ub(b, 16) == 110 && mh_ub(b, 17) == 99 && mh_ub(b, 18) == 101 && mh_ub(b, 19) == 0) ? 1 : 0;

/// Checks whether a CLI argument matches --gc-promo.
effect(mmap) fn mh_is_gc_promo(b:int) -> int =
  (mh_ub(b, 0) == 45 && mh_ub(b, 1) == 45 && mh_ub(b, 2) == 103 && mh_ub(b, 3) == 99 && mh_ub(b, 4) == 45 && mh_ub(b, 5) == 99 && mh_ub(b, 6) == 97 && mh_ub(b, 7) == 116 && mh_ub(b, 8) == 97 && mh_ub(b, 9) == 108 && mh_ub(b, 10) == 111 && mh_ub(b, 11) == 103 && mh_ub(b, 12) == 45 && mh_ub(b, 13) == 112 && mh_ub(b, 14) == 114 && mh_ub(b, 15) == 111 && mh_ub(b, 16) == 109 && mh_ub(b, 17) == 111 && mh_ub(b, 18) == 0) ? 1 : 0;

/// Checks whether a CLI argument matches --gc-desktop.
effect(mmap) fn mh_is_gc_desktop(b:int) -> int =
  (mh_ub(b, 0) == 45 && mh_ub(b, 1) == 45 && mh_ub(b, 2) == 103 && mh_ub(b, 3) == 99 && mh_ub(b, 4) == 45 && mh_ub(b, 5) == 100 && mh_ub(b, 6) == 101 && mh_ub(b, 7) == 115 && mh_ub(b, 8) == 107 && mh_ub(b, 9) == 116 && mh_ub(b, 10) == 111 && mh_ub(b, 11) == 112 && mh_ub(b, 12) == 45 && mh_ub(b, 13) == 112 && mh_ub(b, 14) == 114 && mh_ub(b, 15) == 111 && mh_ub(b, 16) == 109 && mh_ub(b, 17) == 111 && mh_ub(b, 18) == 0) ? 1 : 0;

/// Checks whether a CLI argument matches --gc-root-hygiene.
effect(mmap) fn mh_is_gc_root_hyg(b:int) -> int =
  (mh_ub(b, 0) == 45 && mh_ub(b, 1) == 45 && mh_ub(b, 2) == 103 && mh_ub(b, 3) == 99 && mh_ub(b, 4) == 45 && mh_ub(b, 5) == 114 && mh_ub(b, 6) == 111 && mh_ub(b, 7) == 111 && mh_ub(b, 8) == 116 && mh_ub(b, 9) == 45 && mh_ub(b, 10) == 104 && mh_ub(b, 11) == 121 && mh_ub(b, 12) == 103 && mh_ub(b, 13) == 105 && mh_ub(b, 14) == 101 && mh_ub(b, 15) == 110 && mh_ub(b, 16) == 101 && mh_ub(b, 17) == 0) ? 1 : 0;

/// Checks whether a CLI argument matches --gc-recover.
effect(mmap) fn mh_is_gc_rec(b:int) -> int =
  (mh_ub(b, 0) == 45 && mh_ub(b, 1) == 45 && mh_ub(b, 2) == 103 && mh_ub(b, 3) == 99 && mh_ub(b, 4) == 45 && mh_ub(b, 5) == 114 && mh_ub(b, 6) == 101 && mh_ub(b, 7) == 99 && mh_ub(b, 8) == 111 && mh_ub(b, 9) == 110 && mh_ub(b, 10) == 99 && mh_ub(b, 11) == 105 && mh_ub(b, 12) == 108 && mh_ub(b, 13) == 101 && mh_ub(b, 14) == 0) ? 1 : 0;

/// Checks whether a CLI argument matches --gc-recover-full.
effect(mmap) fn mh_is_gc_rec_full(b:int) -> int =
  (mh_ub(b, 0) == 45 && mh_ub(b, 1) == 45 && mh_ub(b, 2) == 103 && mh_ub(b, 3) == 99 && mh_ub(b, 4) == 45 && mh_ub(b, 5) == 114 && mh_ub(b, 6) == 101 && mh_ub(b, 7) == 99 && mh_ub(b, 8) == 111 && mh_ub(b, 9) == 110 && mh_ub(b, 10) == 99 && mh_ub(b, 11) == 105 && mh_ub(b, 12) == 108 && mh_ub(b, 13) == 101 && mh_ub(b, 14) == 45 && mh_ub(b, 15) == 102 && mh_ub(b, 16) == 117 && mh_ub(b, 17) == 108 && mh_ub(b, 18) == 108 && mh_ub(b, 19) == 0) ? 1 : 0;

/// Checks whether a CLI argument matches --root.
effect(mmap) fn mh_is_root(b:int) -> int =
  (mh_ub(b, 0) == 45 && mh_ub(b, 1) == 45 && mh_ub(b, 2) == 114 && mh_ub(b, 3) == 111 && mh_ub(b, 4) == 111 && mh_ub(b, 5) == 116 && mh_ub(b, 6) == 0) ? 1 : 0;

/// Checks whether a CLI argument matches --lock.
effect(mmap) fn mh_is_lock(b:int) -> int =
  (mh_ub(b, 0) == 45 && mh_ub(b, 1) == 45 && mh_ub(b, 2) == 108 && mh_ub(b, 3) == 111 && mh_ub(b, 4) == 99 && mh_ub(b, 5) == 107 && mh_ub(b, 6) == 0) ? 1 : 0;

/// Checks whether a CLI argument matches --gc-rd.
effect(mmap) fn mh_is_gc_rd(b:int) -> int =
  (mh_ub(b, 0) == 45 && mh_ub(b, 1) == 45 && mh_ub(b, 2) == 103 && mh_ub(b, 3) == 99 && mh_ub(b, 4) == 45 && mh_ub(b, 5) == 114 && mh_ub(b, 6) == 101 && mh_ub(b, 7) == 115 && mh_ub(b, 8) == 116 && mh_ub(b, 9) == 111 && mh_ub(b, 10) == 114 && mh_ub(b, 11) == 101 && mh_ub(b, 12) == 45 && mh_ub(b, 13) == 100 && mh_ub(b, 14) == 114 && mh_ub(b, 15) == 105 && mh_ub(b, 16) == 108 && mh_ub(b, 17) == 108 && mh_ub(b, 18) == 0) ? 1 : 0;

/// Checks whether a CLI argument matches --mcp-ab.
effect(mmap) fn mh_is_mcp_ab(b:int) -> int =
  (mh_ub(b, 0) == 45 && mh_ub(b, 1) == 45 && mh_ub(b, 2) == 109 && mh_ub(b, 3) == 99 && mh_ub(b, 4) == 112 && mh_ub(b, 5) == 45 && mh_ub(b, 6) == 97 && mh_ub(b, 7) == 117 && mh_ub(b, 8) == 116 && mh_ub(b, 9) == 104 && mh_ub(b, 10) == 45 && mh_ub(b, 11) == 98 && mh_ub(b, 12) == 97 && mh_ub(b, 13) == 99 && mh_ub(b, 14) == 107 && mh_ub(b, 15) == 117 && mh_ub(b, 16) == 112 && mh_ub(b, 17) == 45 && mh_ub(b, 18) == 103 && mh_ub(b, 19) == 117 && mh_ub(b, 20) == 97 && mh_ub(b, 21) == 114 && mh_ub(b, 22) == 100 && mh_ub(b, 23) == 0) ? 1 : 0;

/// Match exact NUL-terminated CLI flag "--logistics-runtime-sweeper".
effect(mmap) fn mh_is_lrs(b:int) -> int =
  (mh_ub(b, 0) == 45 && mh_ub(b, 1) == 45 && mh_ub(b, 2) == 108 && mh_ub(b, 3) == 111 && mh_ub(b, 4) == 103 && mh_ub(b, 5) == 105 && mh_ub(b, 6) == 115 && mh_ub(b, 7) == 116 && mh_ub(b, 8) == 105 && mh_ub(b, 9) == 99 && mh_ub(b, 10) == 115 && mh_ub(b, 11) == 45 && mh_ub(b, 12) == 114 && mh_ub(b, 13) == 117 && mh_ub(b, 14) == 110 && mh_ub(b, 15) == 116 && mh_ub(b, 16) == 105 && mh_ub(b, 17) == 109 && mh_ub(b, 18) == 101 && mh_ub(b, 19) == 45 && mh_ub(b, 20) == 115 && mh_ub(b, 21) == 119 && mh_ub(b, 22) == 101 && mh_ub(b, 23) == 101 && mh_ub(b, 24) == 112 && mh_ub(b, 25) == 101 && mh_ub(b, 26) == 114 && mh_ub(b, 27) == 0) ? 1 : 0;

/// Match exact NUL-terminated CLI flag "--mcp-maint-preflight".
effect(mmap) fn mh_is_mm(b:int) -> int =
  (mh_ub(b, 0) == 45 && mh_ub(b, 1) == 45 && mh_ub(b, 2) == 109 && mh_ub(b, 3) == 99 && mh_ub(b, 4) == 112 && mh_ub(b, 5) == 45 && mh_ub(b, 6) == 109 && mh_ub(b, 7) == 97 && mh_ub(b, 8) == 105 && mh_ub(b, 9) == 110 && mh_ub(b, 10) == 116 && mh_ub(b, 11) == 45 && mh_ub(b, 12) == 112 && mh_ub(b, 13) == 114 && mh_ub(b, 14) == 101 && mh_ub(b, 15) == 102 && mh_ub(b, 16) == 108 && mh_ub(b, 17) == 105 && mh_ub(b, 18) == 103 && mh_ub(b, 19) == 104 && mh_ub(b, 20) == 116 && mh_ub(b, 21) == 0) ? 1 : 0;

/// Match exact NUL-terminated CLI flag "--mail-readiness-preflight".
effect(mmap) fn mh_is_mrp(b:int) -> int =
  (mh_ub(b, 0) == 45 && mh_ub(b, 1) == 45 && mh_ub(b, 2) == 109 && mh_ub(b, 3) == 97 && mh_ub(b, 4) == 105 && mh_ub(b, 5) == 108 && mh_ub(b, 6) == 45 && mh_ub(b, 7) == 114 && mh_ub(b, 8) == 101 && mh_ub(b, 9) == 97 && mh_ub(b, 10) == 100 && mh_ub(b, 11) == 105 && mh_ub(b, 12) == 110 && mh_ub(b, 13) == 101 && mh_ub(b, 14) == 115 && mh_ub(b, 15) == 115 && mh_ub(b, 16) == 45 && mh_ub(b, 17) == 112 && mh_ub(b, 18) == 114 && mh_ub(b, 19) == 101 && mh_ub(b, 20) == 102 && mh_ub(b, 21) == 108 && mh_ub(b, 22) == 105 && mh_ub(b, 23) == 103 && mh_ub(b, 24) == 104 && mh_ub(b, 25) == 116 && mh_ub(b, 26) == 0) ? 1 : 0;


/// Match exact NUL-terminated CLI flag "--mail-sender-identity-preflight".
effect(mmap) fn mh_is_msi(b:int) -> int =
  (mh_ub(b, 0) == 45 && mh_ub(b, 1) == 45 && mh_ub(b, 2) == 109 && mh_ub(b, 3) == 97 && mh_ub(b, 4) == 105 && mh_ub(b, 5) == 108 && mh_ub(b, 6) == 45 && mh_ub(b, 7) == 115 && mh_ub(b, 8) == 101 && mh_ub(b, 9) == 110 && mh_ub(b, 10) == 100 && mh_ub(b, 11) == 101 && mh_ub(b, 12) == 114 && mh_ub(b, 13) == 45 && mh_ub(b, 14) == 105 && mh_ub(b, 15) == 100 && mh_ub(b, 16) == 101 && mh_ub(b, 17) == 110 && mh_ub(b, 18) == 116 && mh_ub(b, 19) == 105 && mh_ub(b, 20) == 116 && mh_ub(b, 21) == 121 && mh_ub(b, 22) == 45 && mh_ub(b, 23) == 112 && mh_ub(b, 24) == 114 && mh_ub(b, 25) == 101 && mh_ub(b, 26) == 102 && mh_ub(b, 27) == 108 && mh_ub(b, 28) == 105 && mh_ub(b, 29) == 103 && mh_ub(b, 30) == 104 && mh_ub(b, 31) == 116 && mh_ub(b, 32) == 0) ? 1 : 0;


/// Match exact NUL-terminated CLI flag "--mail-key-escrow-preflight".
effect(mmap) fn mh_is_oke(b:int) -> int =
  (mh_ub(b, 0) == 45 && mh_ub(b, 1) == 45 && mh_ub(b, 2) == 109 && mh_ub(b, 3) == 97 && mh_ub(b, 4) == 105 && mh_ub(b, 5) == 108 && mh_ub(b, 6) == 45 && mh_ub(b, 7) == 107 && mh_ub(b, 8) == 101 && mh_ub(b, 9) == 121 && mh_ub(b, 10) == 45 && mh_ub(b, 11) == 101 && mh_ub(b, 12) == 115 && mh_ub(b, 13) == 99 && mh_ub(b, 14) == 114 && mh_ub(b, 15) == 111 && mh_ub(b, 16) == 119 && mh_ub(b, 17) == 45 && mh_ub(b, 18) == 112 && mh_ub(b, 19) == 114 && mh_ub(b, 20) == 101 && mh_ub(b, 21) == 102 && mh_ub(b, 22) == 108 && mh_ub(b, 23) == 105 && mh_ub(b, 24) == 103 && mh_ub(b, 25) == 104 && mh_ub(b, 26) == 116 && mh_ub(b, 27) == 0) ? 1 : 0;


/// Match exact NUL-terminated CLI flag "--tender-session-alert-preflight".
effect(mmap) fn mh_is_tsa(b:int) -> int =
  (mh_ub(b, 0) == 45 && mh_ub(b, 1) == 45 && mh_ub(b, 2) == 116 && mh_ub(b, 3) == 101 && mh_ub(b, 4) == 110 && mh_ub(b, 5) == 100 && mh_ub(b, 6) == 101 && mh_ub(b, 7) == 114 && mh_ub(b, 8) == 45 && mh_ub(b, 9) == 115 && mh_ub(b, 10) == 101 && mh_ub(b, 11) == 115 && mh_ub(b, 12) == 115 && mh_ub(b, 13) == 105 && mh_ub(b, 14) == 111 && mh_ub(b, 15) == 110 && mh_ub(b, 16) == 45 && mh_ub(b, 17) == 97 && mh_ub(b, 18) == 108 && mh_ub(b, 19) == 101 && mh_ub(b, 20) == 114 && mh_ub(b, 21) == 116 && mh_ub(b, 22) == 45 && mh_ub(b, 23) == 112 && mh_ub(b, 24) == 114 && mh_ub(b, 25) == 101 && mh_ub(b, 26) == 102 && mh_ub(b, 27) == 108 && mh_ub(b, 28) == 105 && mh_ub(b, 29) == 103 && mh_ub(b, 30) == 104 && mh_ub(b, 31) == 116 && mh_ub(b, 32) == 0) ? 1 : 0;


/// Match exact NUL-terminated CLI flag "--tender-deadline-preflight".
effect(mmap) fn mh_is_tdd(b:int) -> int =
  (mh_ub(b, 0) == 45 && mh_ub(b, 1) == 45 && mh_ub(b, 2) == 116 && mh_ub(b, 3) == 101 && mh_ub(b, 4) == 110 && mh_ub(b, 5) == 100 && mh_ub(b, 6) == 101 && mh_ub(b, 7) == 114 && mh_ub(b, 8) == 45 && mh_ub(b, 9) == 100 && mh_ub(b, 10) == 101 && mh_ub(b, 11) == 97 && mh_ub(b, 12) == 100 && mh_ub(b, 13) == 108 && mh_ub(b, 14) == 105 && mh_ub(b, 15) == 110 && mh_ub(b, 16) == 101 && mh_ub(b, 17) == 45 && mh_ub(b, 18) == 112 && mh_ub(b, 19) == 114 && mh_ub(b, 20) == 101 && mh_ub(b, 21) == 102 && mh_ub(b, 22) == 108 && mh_ub(b, 23) == 105 && mh_ub(b, 24) == 103 && mh_ub(b, 25) == 104 && mh_ub(b, 26) == 116 && mh_ub(b, 27) == 0) ? 1 : 0;

/// Match exact NUL-terminated CLI flag "--veduga-rnd-preflight".
effect(mmap) fn mh_is_vrnd(b:int) -> int =
  (mh_ub(b, 0) == 45 && mh_ub(b, 1) == 45 && mh_ub(b, 2) == 118 && mh_ub(b, 3) == 101 && mh_ub(b, 4) == 100 && mh_ub(b, 5) == 117 && mh_ub(b, 6) == 103 && mh_ub(b, 7) == 97 && mh_ub(b, 8) == 45 && mh_ub(b, 9) == 114 && mh_ub(b, 10) == 110 && mh_ub(b, 11) == 100 && mh_ub(b, 12) == 45 && mh_ub(b, 13) == 112 && mh_ub(b, 14) == 114 && mh_ub(b, 15) == 101 && mh_ub(b, 16) == 102 && mh_ub(b, 17) == 108 && mh_ub(b, 18) == 105 && mh_ub(b, 19) == 103 && mh_ub(b, 20) == 104 && mh_ub(b, 21) == 116 && mh_ub(b, 22) == 0) ? 1 : 0;

/// Match exact NUL-terminated CLI flag "--tender-visual-audit".
effect(mmap) fn mh_is_tva(b:int) -> int =
  (mh_ub(b, 0) == 45 && mh_ub(b, 1) == 45 && mh_ub(b, 2) == 116 && mh_ub(b, 3) == 101 && mh_ub(b, 4) == 110 && mh_ub(b, 5) == 100 && mh_ub(b, 6) == 101 && mh_ub(b, 7) == 114 && mh_ub(b, 8) == 45 && mh_ub(b, 9) == 118 && mh_ub(b, 10) == 105 && mh_ub(b, 11) == 115 && mh_ub(b, 12) == 117 && mh_ub(b, 13) == 97 && mh_ub(b, 14) == 108 && mh_ub(b, 15) == 45 && mh_ub(b, 16) == 97 && mh_ub(b, 17) == 117 && mh_ub(b, 18) == 100 && mh_ub(b, 19) == 105 && mh_ub(b, 20) == 116 && mh_ub(b, 21) == 0) ? 1 : 0;

/// Match exact NUL-terminated CLI flag "--tender-b2b-auth-audit".
effect(mmap) fn mh_is_tba(b:int) -> int =
  (mh_ub(b, 0) == 45 && mh_ub(b, 1) == 45 && mh_ub(b, 2) == 116 && mh_ub(b, 3) == 101 && mh_ub(b, 4) == 110 && mh_ub(b, 5) == 100 && mh_ub(b, 6) == 101 && mh_ub(b, 7) == 114 && mh_ub(b, 8) == 45 && mh_ub(b, 9) == 98 && mh_ub(b, 10) == 50 && mh_ub(b, 11) == 98 && mh_ub(b, 12) == 45 && mh_ub(b, 13) == 97 && mh_ub(b, 14) == 117 && mh_ub(b, 15) == 116 && mh_ub(b, 16) == 104 && mh_ub(b, 17) == 45 && mh_ub(b, 18) == 97 && mh_ub(b, 19) == 117 && mh_ub(b, 20) == 100 && mh_ub(b, 21) == 105 && mh_ub(b, 22) == 116 && mh_ub(b, 23) == 0) ? 1 : 0;

/// Checks whether a CLI argument specifies a required option flag.
effect(mmap) fn mh_is_req_opt(b:int) -> int =
  (mh_ub(b, 0) == 45 && mh_ub(b, 1) == 45 && mh_ub(b, 2) == 114 && mh_ub(b, 3) == 101 && mh_ub(b, 4) == 113 && mh_ub(b, 5) == 117 && mh_ub(b, 6) == 105 && mh_ub(b, 7) == 114 && mh_ub(b, 8) == 101 && mh_ub(b, 9) == 45 && mh_ub(b, 10) == 111 && mh_ub(b, 11) == 112 && mh_ub(b, 12) == 116 && mh_ub(b, 13) == 0) ? 1 : 0;

/// Checks whether a CLI argument specifies a skippable option flag.
effect(mmap) fn mh_is_skip_opt(b:int) -> int =
  (mh_ub(b, 0) == 45 && mh_ub(b, 1) == 45 && mh_ub(b, 2) == 115 && mh_ub(b, 3) == 107 && mh_ub(b, 4) == 105 && mh_ub(b, 5) == 112 && mh_ub(b, 6) == 45 && mh_ub(b, 7) == 111 && mh_ub(b, 8) == 112 && mh_ub(b, 9) == 116 && mh_ub(b, 10) == 0) ? 1 : 0;

/// Checks whether the buffer begins with the SQLite 3 magic header.
effect(mmap) fn mh_is_sqlite_hdr(b:int, n:int) -> int =
  n < 16 ? 0 : ((mh_ub(b, 0) == 83 && mh_ub(b, 1) == 81 && mh_ub(b, 2) == 76 && mh_ub(b, 3) == 105 && mh_ub(b, 4) == 116 && mh_ub(b, 5) == 101 && mh_ub(b, 6) == 32 && mh_ub(b, 7) == 102 && mh_ub(b, 8) == 111 && mh_ub(b, 9) == 114 && mh_ub(b, 10) == 109 && mh_ub(b, 11) == 97 && mh_ub(b, 12) == 116 && mh_ub(b, 13) == 32 && mh_ub(b, 14) == 51 && mh_ub(b, 15) == 0) ? 1 : 0);

/// Populates the buffer with the default office manager root path.
effect(mmap) fn mh_fill_def_root(b:int) -> int =
  let _b0 = mh_sb(b, 0, 47) in
  let _b1 = mh_sb(b, 1, 97) in
  let _b2 = mh_sb(b, 2, 48) in
  let _b3 = mh_sb(b, 3, 47) in
  let _b4 = mh_sb(b, 4, 117) in
  let _b5 = mh_sb(b, 5, 115) in
  let _b6 = mh_sb(b, 6, 114) in
  let _b7 = mh_sb(b, 7, 47) in
  let _b8 = mh_sb(b, 8, 112) in
  let _b9 = mh_sb(b, 9, 114) in
  let _b10 = mh_sb(b, 10, 111) in
  let _b11 = mh_sb(b, 11, 106) in
  let _b12 = mh_sb(b, 12, 101) in
  let _b13 = mh_sb(b, 13, 99) in
  let _b14 = mh_sb(b, 14, 116) in
  let _b15 = mh_sb(b, 15, 115) in
  let _b16 = mh_sb(b, 16, 47) in
  let _b17 = mh_sb(b, 17, 79) in
  let _b18 = mh_sb(b, 18, 102) in
  let _b19 = mh_sb(b, 19, 102) in
  let _b20 = mh_sb(b, 20, 105) in
  let _b21 = mh_sb(b, 21, 99) in
  let _b22 = mh_sb(b, 22, 101) in
  let _b23 = mh_sb(b, 23, 32) in
  let _b24 = mh_sb(b, 24, 77) in
  let _b25 = mh_sb(b, 25, 97) in
  let _b26 = mh_sb(b, 26, 110) in
  let _b27 = mh_sb(b, 27, 97) in
  let _b28 = mh_sb(b, 28, 103) in
  let _b29 = mh_sb(b, 29, 101) in
  let _b30 = mh_sb(b, 30, 114) in
  let _b31 = mh_sb(b, 31, 115) in
  let _b32 = mh_sb(b, 32, 0) in
  (_b0+_b1+_b2+_b3+_b4+_b5+_b6+_b7+_b8+_b9+_b10+_b11+_b12+_b13+_b14+_b15+_b16+_b17+_b18+_b19+_b20+_b21+_b22+_b23+_b24+_b25+_b26+_b27+_b28+_b29+_b30+_b31+_b32) & 0;

/// Populates the buffer with the default hygiene lock file path.
effect(mmap) fn mh_fill_def_lock(b:int) -> int =
  let _b0 = mh_sb(b, 0, 47) in
  let _b1 = mh_sb(b, 1, 114) in
  let _b2 = mh_sb(b, 2, 117) in
  let _b3 = mh_sb(b, 3, 110) in
  let _b4 = mh_sb(b, 4, 47) in
  let _b5 = mh_sb(b, 5, 108) in
  let _b6 = mh_sb(b, 6, 111) in
  let _b7 = mh_sb(b, 7, 99) in
  let _b8 = mh_sb(b, 8, 107) in
  let _b9 = mh_sb(b, 9, 47) in
  let _b10 = mh_sb(b, 10, 111) in
  let _b11 = mh_sb(b, 11, 102) in
  let _b12 = mh_sb(b, 12, 102) in
  let _b13 = mh_sb(b, 13, 105) in
  let _b14 = mh_sb(b, 14, 99) in
  let _b15 = mh_sb(b, 15, 101) in
  let _b16 = mh_sb(b, 16, 45) in
  let _b17 = mh_sb(b, 17, 109) in
  let _b18 = mh_sb(b, 18, 97) in
  let _b19 = mh_sb(b, 19, 110) in
  let _b20 = mh_sb(b, 20, 97) in
  let _b21 = mh_sb(b, 21, 103) in
  let _b22 = mh_sb(b, 22, 101) in
  let _b23 = mh_sb(b, 23, 114) in
  let _b24 = mh_sb(b, 24, 45) in
  let _b25 = mh_sb(b, 25, 104) in
  let _b26 = mh_sb(b, 26, 121) in
  let _b27 = mh_sb(b, 27, 103) in
  let _b28 = mh_sb(b, 28, 105) in
  let _b29 = mh_sb(b, 29, 101) in
  let _b30 = mh_sb(b, 30, 110) in
  let _b31 = mh_sb(b, 31, 101) in
  let _b32 = mh_sb(b, 32, 46) in
  let _b33 = mh_sb(b, 33, 108) in
  let _b34 = mh_sb(b, 34, 111) in
  let _b35 = mh_sb(b, 35, 99) in
  let _b36 = mh_sb(b, 36, 107) in
  let _b37 = mh_sb(b, 37, 0) in
  (_b0+_b1+_b2+_b3+_b4+_b5+_b6+_b7+_b8+_b9+_b10+_b11+_b12+_b13+_b14+_b15+_b16+_b17+_b18+_b19+_b20+_b21+_b22+_b23+_b24+_b25+_b26+_b27+_b28+_b29+_b30+_b31+_b32+_b33+_b34+_b35+_b36+_b37) & 0;

/// Populates the buffer with the default GC hygiene root path.
effect(mmap) fn mh_fill_gc_root(b:int) -> int =
  let _b0 = mh_sb(b, 0, 47) in
  let _b1 = mh_sb(b, 1, 115) in
  let _b2 = mh_sb(b, 2, 114) in
  let _b3 = mh_sb(b, 3, 118) in
  let _b4 = mh_sb(b, 4, 47) in
  let _b5 = mh_sb(b, 5, 112) in
  let _b6 = mh_sb(b, 6, 114) in
  let _b7 = mh_sb(b, 7, 111) in
  let _b8 = mh_sb(b, 8, 106) in
  let _b9 = mh_sb(b, 9, 101) in
  let _b10 = mh_sb(b, 10, 99) in
  let _b11 = mh_sb(b, 11, 116) in
  let _b12 = mh_sb(b, 12, 115) in
  let _b13 = mh_sb(b, 13, 47) in
  let _b14 = mh_sb(b, 14, 103) in
  let _b15 = mh_sb(b, 15, 114) in
  let _b16 = mh_sb(b, 16, 101) in
  let _b17 = mh_sb(b, 17, 101) in
  let _b18 = mh_sb(b, 18, 110) in
  let _b19 = mh_sb(b, 19, 95) in
  let _b20 = mh_sb(b, 20, 99) in
  let _b21 = mh_sb(b, 21, 104) in
  let _b22 = mh_sb(b, 22, 97) in
  let _b23 = mh_sb(b, 23, 116) in
  let _b24 = mh_sb(b, 24, 0) in
  (_b0+_b1+_b2+_b3+_b4+_b5+_b6+_b7+_b8+_b9+_b10+_b11+_b12+_b13+_b14+_b15+_b16+_b17+_b18+_b19+_b20+_b21+_b22+_b23+_b24) & 0;

/// Populates the buffer with the default GC recovery root path.
effect(mmap) fn mh_fill_gc_rec_root(b:int) -> int =
  let _b0 = mh_sb(b, 0, 47) in
  let _b1 = mh_sb(b, 1, 97) in
  let _b2 = mh_sb(b, 2, 48) in
  let _b3 = mh_sb(b, 3, 47) in
  let _b4 = mh_sb(b, 4, 117) in
  let _b5 = mh_sb(b, 5, 115) in
  let _b6 = mh_sb(b, 6, 114) in
  let _b7 = mh_sb(b, 7, 47) in
  let _b8 = mh_sb(b, 8, 112) in
  let _b9 = mh_sb(b, 9, 114) in
  let _b10 = mh_sb(b, 10, 111) in
  let _b11 = mh_sb(b, 11, 106) in
  let _b12 = mh_sb(b, 12, 101) in
  let _b13 = mh_sb(b, 13, 99) in
  let _b14 = mh_sb(b, 14, 116) in
  let _b15 = mh_sb(b, 15, 115) in
  let _b16 = mh_sb(b, 16, 47) in
  let _b17 = mh_sb(b, 17, 103) in
  let _b18 = mh_sb(b, 18, 114) in
  let _b19 = mh_sb(b, 19, 101) in
  let _b20 = mh_sb(b, 20, 101) in
  let _b21 = mh_sb(b, 21, 110) in
  let _b22 = mh_sb(b, 22, 95) in
  let _b23 = mh_sb(b, 23, 99) in
  let _b24 = mh_sb(b, 24, 104) in
  let _b25 = mh_sb(b, 25, 97) in
  let _b26 = mh_sb(b, 26, 116) in
  let _b27 = mh_sb(b, 27, 0) in
  (_b0+_b1+_b2+_b3+_b4+_b5+_b6+_b7+_b8+_b9+_b10+_b11+_b12+_b13+_b14+_b15+_b16+_b17+_b18+_b19+_b20+_b21+_b22+_b23+_b24+_b25+_b26+_b27) & 0;

/// Populates the buffer with the default MCP A/B root path.
effect(mmap) fn mh_fill_ab_root(b:int) -> int =
  let _b0 = mh_sb(b, 0, 47) in
  let _b1 = mh_sb(b, 1, 118) in
  let _b2 = mh_sb(b, 2, 97) in
  let _b3 = mh_sb(b, 3, 114) in
  let _b4 = mh_sb(b, 4, 47) in
  let _b5 = mh_sb(b, 5, 98) in
  let _b6 = mh_sb(b, 6, 97) in
  let _b7 = mh_sb(b, 7, 99) in
  let _b8 = mh_sb(b, 8, 107) in
  let _b9 = mh_sb(b, 9, 117) in
  let _b10 = mh_sb(b, 10, 112) in
  let _b11 = mh_sb(b, 11, 115) in
  let _b12 = mh_sb(b, 12, 0) in
  (_b0+_b1+_b2+_b3+_b4+_b5+_b6+_b7+_b8+_b9+_b10+_b11+_b12) & 0;

/// Populate default runtime directory "/run/office-logistics-runtime" with NUL terminator.
effect(mmap) fn mh_fill_lrs_root(b:int) -> int =
  let _b0 = mh_sb(b, 0, 47) in
  let _b1 = mh_sb(b, 1, 114) in
  let _b2 = mh_sb(b, 2, 117) in
  let _b3 = mh_sb(b, 3, 110) in
  let _b4 = mh_sb(b, 4, 47) in
  let _b5 = mh_sb(b, 5, 111) in
  let _b6 = mh_sb(b, 6, 102) in
  let _b7 = mh_sb(b, 7, 102) in
  let _b8 = mh_sb(b, 8, 105) in
  let _b9 = mh_sb(b, 9, 99) in
  let _b10 = mh_sb(b, 10, 101) in
  let _b11 = mh_sb(b, 11, 45) in
  let _b12 = mh_sb(b, 12, 108) in
  let _b13 = mh_sb(b, 13, 111) in
  let _b14 = mh_sb(b, 14, 103) in
  let _b15 = mh_sb(b, 15, 105) in
  let _b16 = mh_sb(b, 16, 115) in
  let _b17 = mh_sb(b, 17, 116) in
  let _b18 = mh_sb(b, 18, 105) in
  let _b19 = mh_sb(b, 19, 99) in
  let _b20 = mh_sb(b, 20, 115) in
  let _b21 = mh_sb(b, 21, 45) in
  let _b22 = mh_sb(b, 22, 114) in
  let _b23 = mh_sb(b, 23, 117) in
  let _b24 = mh_sb(b, 24, 110) in
  let _b25 = mh_sb(b, 25, 116) in
  let _b26 = mh_sb(b, 26, 105) in
  let _b27 = mh_sb(b, 27, 109) in
  let _b28 = mh_sb(b, 28, 101) in
  let _b29 = mh_sb(b, 29, 0) in
  (_b0+_b1+_b2+_b3+_b4+_b5+_b6+_b7+_b8+_b9+_b10+_b11+_b12+_b13+_b14+_b15+_b16+_b17+_b18+_b19+_b20+_b21+_b22+_b23+_b24+_b25+_b26+_b27+_b28+_b29) & 0;

/// Populate default runtime directory "/var/lib/mcp-webagents/runtime" with NUL terminator.
effect(mmap) fn mh_fill_mm_root(b:int) -> int =
  let _b0 = mh_sb(b, 0, 47) in
  let _b1 = mh_sb(b, 1, 118) in
  let _b2 = mh_sb(b, 2, 97) in
  let _b3 = mh_sb(b, 3, 114) in
  let _b4 = mh_sb(b, 4, 47) in
  let _b5 = mh_sb(b, 5, 108) in
  let _b6 = mh_sb(b, 6, 105) in
  let _b7 = mh_sb(b, 7, 98) in
  let _b8 = mh_sb(b, 8, 47) in
  let _b9 = mh_sb(b, 9, 109) in
  let _b10 = mh_sb(b, 10, 99) in
  let _b11 = mh_sb(b, 11, 112) in
  let _b12 = mh_sb(b, 12, 45) in
  let _b13 = mh_sb(b, 13, 119) in
  let _b14 = mh_sb(b, 14, 101) in
  let _b15 = mh_sb(b, 15, 98) in
  let _b16 = mh_sb(b, 16, 97) in
  let _b17 = mh_sb(b, 17, 103) in
  let _b18 = mh_sb(b, 18, 101) in
  let _b19 = mh_sb(b, 19, 110) in
  let _b20 = mh_sb(b, 20, 116) in
  let _b21 = mh_sb(b, 21, 115) in
  let _b22 = mh_sb(b, 22, 47) in
  let _b23 = mh_sb(b, 23, 114) in
  let _b24 = mh_sb(b, 24, 117) in
  let _b25 = mh_sb(b, 25, 110) in
  let _b26 = mh_sb(b, 26, 116) in
  let _b27 = mh_sb(b, 27, 105) in
  let _b28 = mh_sb(b, 28, 109) in
  let _b29 = mh_sb(b, 29, 101) in
  let _b30 = mh_sb(b, 30, 0) in
  (_b0+_b1+_b2+_b3+_b4+_b5+_b6+_b7+_b8+_b9+_b10+_b11+_b12+_b13+_b14+_b15+_b16+_b17+_b18+_b19+_b20+_b21+_b22+_b23+_b24+_b25+_b26+_b27+_b28+_b29+_b30) & 0;

/// Populate default B2B auth profile directory "/var/lib/office-tender-browser/b2b-company-profiles/ru_system_logistics" with NUL terminator.
effect(mmap) fn mh_fill_tba_root(b:int) -> int =
  let _b0 = mh_sb(b, 0, 47) in
  let _b1 = mh_sb(b, 1, 118) in
  let _b2 = mh_sb(b, 2, 97) in
  let _b3 = mh_sb(b, 3, 114) in
  let _b4 = mh_sb(b, 4, 47) in
  let _b5 = mh_sb(b, 5, 108) in
  let _b6 = mh_sb(b, 6, 105) in
  let _b7 = mh_sb(b, 7, 98) in
  let _b8 = mh_sb(b, 8, 47) in
  let _b9 = mh_sb(b, 9, 111) in
  let _b10 = mh_sb(b, 10, 102) in
  let _b11 = mh_sb(b, 11, 102) in
  let _b12 = mh_sb(b, 12, 105) in
  let _b13 = mh_sb(b, 13, 99) in
  let _b14 = mh_sb(b, 14, 101) in
  let _b15 = mh_sb(b, 15, 45) in
  let _b16 = mh_sb(b, 16, 116) in
  let _b17 = mh_sb(b, 17, 101) in
  let _b18 = mh_sb(b, 18, 110) in
  let _b19 = mh_sb(b, 19, 100) in
  let _b20 = mh_sb(b, 20, 101) in
  let _b21 = mh_sb(b, 21, 114) in
  let _b22 = mh_sb(b, 22, 45) in
  let _b23 = mh_sb(b, 23, 98) in
  let _b24 = mh_sb(b, 24, 114) in
  let _b25 = mh_sb(b, 25, 111) in
  let _b26 = mh_sb(b, 26, 119) in
  let _b27 = mh_sb(b, 27, 115) in
  let _b28 = mh_sb(b, 28, 101) in
  let _b29 = mh_sb(b, 29, 114) in
  let _b30 = mh_sb(b, 30, 47) in
  let _b31 = mh_sb(b, 31, 98) in
  let _b32 = mh_sb(b, 32, 50) in
  let _b33 = mh_sb(b, 33, 98) in
  let _b34 = mh_sb(b, 34, 45) in
  let _b35 = mh_sb(b, 35, 99) in
  let _b36 = mh_sb(b, 36, 111) in
  let _b37 = mh_sb(b, 37, 109) in
  let _b38 = mh_sb(b, 38, 112) in
  let _b39 = mh_sb(b, 39, 97) in
  let _b40 = mh_sb(b, 40, 110) in
  let _b41 = mh_sb(b, 41, 121) in
  let _b42 = mh_sb(b, 42, 45) in
  let _b43 = mh_sb(b, 43, 112) in
  let _b44 = mh_sb(b, 44, 114) in
  let _b45 = mh_sb(b, 45, 111) in
  let _b46 = mh_sb(b, 46, 102) in
  let _b47 = mh_sb(b, 47, 105) in
  let _b48 = mh_sb(b, 48, 108) in
  let _b49 = mh_sb(b, 49, 101) in
  let _b50 = mh_sb(b, 50, 115) in
  let _b51 = mh_sb(b, 51, 47) in
  let _b52 = mh_sb(b, 52, 114) in
  let _b53 = mh_sb(b, 53, 117) in
  let _b54 = mh_sb(b, 54, 95) in
  let _b55 = mh_sb(b, 55, 115) in
  let _b56 = mh_sb(b, 56, 121) in
  let _b57 = mh_sb(b, 57, 115) in
  let _b58 = mh_sb(b, 58, 116) in
  let _b59 = mh_sb(b, 59, 101) in
  let _b60 = mh_sb(b, 60, 109) in
  let _b61 = mh_sb(b, 61, 95) in
  let _b62 = mh_sb(b, 62, 108) in
  let _b63 = mh_sb(b, 63, 111) in
  let _b64 = mh_sb(b, 64, 103) in
  let _b65 = mh_sb(b, 65, 105) in
  let _b66 = mh_sb(b, 66, 115) in
  let _b67 = mh_sb(b, 67, 116) in
  let _b68 = mh_sb(b, 68, 105) in
  let _b69 = mh_sb(b, 69, 99) in
  let _b70 = mh_sb(b, 70, 115) in
  let _b71 = mh_sb(b, 71, 0) in
  (_b0+_b1+_b2+_b3+_b4+_b5+_b6+_b7+_b8+_b9+_b10+_b11+_b12+_b13+_b14+_b15+_b16+_b17+_b18+_b19+_b20+_b21+_b22+_b23+_b24+_b25+_b26+_b27+_b28+_b29+_b30+_b31+_b32+_b33+_b34+_b35+_b36+_b37+_b38+_b39+_b40+_b41+_b42+_b43+_b44+_b45+_b46+_b47+_b48+_b49+_b50+_b51+_b52+_b53+_b54+_b55+_b56+_b57+_b58+_b59+_b60+_b61+_b62+_b63+_b64+_b65+_b66+_b67+_b68+_b69+_b70+_b71) & 0;

/// Populate default B2B profile directory "/var/lib/office-tender-browser/b2b-company-profiles/ru_system_logistics" with NUL terminator.
effect(mmap) fn mh_fill_tva_root(b:int) -> int =
  let _b0 = mh_sb(b, 0, 47) in
  let _b1 = mh_sb(b, 1, 118) in
  let _b2 = mh_sb(b, 2, 97) in
  let _b3 = mh_sb(b, 3, 114) in
  let _b4 = mh_sb(b, 4, 47) in
  let _b5 = mh_sb(b, 5, 108) in
  let _b6 = mh_sb(b, 6, 105) in
  let _b7 = mh_sb(b, 7, 98) in
  let _b8 = mh_sb(b, 8, 47) in
  let _b9 = mh_sb(b, 9, 111) in
  let _b10 = mh_sb(b, 10, 102) in
  let _b11 = mh_sb(b, 11, 102) in
  let _b12 = mh_sb(b, 12, 105) in
  let _b13 = mh_sb(b, 13, 99) in
  let _b14 = mh_sb(b, 14, 101) in
  let _b15 = mh_sb(b, 15, 45) in
  let _b16 = mh_sb(b, 16, 116) in
  let _b17 = mh_sb(b, 17, 101) in
  let _b18 = mh_sb(b, 18, 110) in
  let _b19 = mh_sb(b, 19, 100) in
  let _b20 = mh_sb(b, 20, 101) in
  let _b21 = mh_sb(b, 21, 114) in
  let _b22 = mh_sb(b, 22, 45) in
  let _b23 = mh_sb(b, 23, 98) in
  let _b24 = mh_sb(b, 24, 114) in
  let _b25 = mh_sb(b, 25, 111) in
  let _b26 = mh_sb(b, 26, 119) in
  let _b27 = mh_sb(b, 27, 115) in
  let _b28 = mh_sb(b, 28, 101) in
  let _b29 = mh_sb(b, 29, 114) in
  let _b30 = mh_sb(b, 30, 47) in
  let _b31 = mh_sb(b, 31, 98) in
  let _b32 = mh_sb(b, 32, 50) in
  let _b33 = mh_sb(b, 33, 98) in
  let _b34 = mh_sb(b, 34, 45) in
  let _b35 = mh_sb(b, 35, 99) in
  let _b36 = mh_sb(b, 36, 111) in
  let _b37 = mh_sb(b, 37, 109) in
  let _b38 = mh_sb(b, 38, 112) in
  let _b39 = mh_sb(b, 39, 97) in
  let _b40 = mh_sb(b, 40, 110) in
  let _b41 = mh_sb(b, 41, 121) in
  let _b42 = mh_sb(b, 42, 45) in
  let _b43 = mh_sb(b, 43, 112) in
  let _b44 = mh_sb(b, 44, 114) in
  let _b45 = mh_sb(b, 45, 111) in
  let _b46 = mh_sb(b, 46, 102) in
  let _b47 = mh_sb(b, 47, 105) in
  let _b48 = mh_sb(b, 48, 108) in
  let _b49 = mh_sb(b, 49, 101) in
  let _b50 = mh_sb(b, 50, 115) in
  let _b51 = mh_sb(b, 51, 47) in
  let _b52 = mh_sb(b, 52, 114) in
  let _b53 = mh_sb(b, 53, 117) in
  let _b54 = mh_sb(b, 54, 95) in
  let _b55 = mh_sb(b, 55, 115) in
  let _b56 = mh_sb(b, 56, 121) in
  let _b57 = mh_sb(b, 57, 115) in
  let _b58 = mh_sb(b, 58, 116) in
  let _b59 = mh_sb(b, 59, 101) in
  let _b60 = mh_sb(b, 60, 109) in
  let _b61 = mh_sb(b, 61, 95) in
  let _b62 = mh_sb(b, 62, 108) in
  let _b63 = mh_sb(b, 63, 111) in
  let _b64 = mh_sb(b, 64, 103) in
  let _b65 = mh_sb(b, 65, 105) in
  let _b66 = mh_sb(b, 66, 115) in
  let _b67 = mh_sb(b, 67, 116) in
  let _b68 = mh_sb(b, 68, 105) in
  let _b69 = mh_sb(b, 69, 99) in
  let _b70 = mh_sb(b, 70, 115) in
  let _b71 = mh_sb(b, 71, 0) in
  (_b0+_b1+_b2+_b3+_b4+_b5+_b6+_b7+_b8+_b9+_b10+_b11+_b12+_b13+_b14+_b15+_b16+_b17+_b18+_b19+_b20+_b21+_b22+_b23+_b24+_b25+_b26+_b27+_b28+_b29+_b30+_b31+_b32+_b33+_b34+_b35+_b36+_b37+_b38+_b39+_b40+_b41+_b42+_b43+_b44+_b45+_b46+_b47+_b48+_b49+_b50+_b51+_b52+_b53+_b54+_b55+_b56+_b57+_b58+_b59+_b60+_b61+_b62+_b63+_b64+_b65+_b66+_b67+_b68+_b69+_b70+_b71) & 0;

/// Populate default state directory "/var/lib/private/office-veduga-rnd" with NUL terminator.
effect(mmap) fn mh_fill_vrnd_root(b:int) -> int =
  let _b0 = mh_sb(b, 0, 47) in
  let _b1 = mh_sb(b, 1, 118) in
  let _b2 = mh_sb(b, 2, 97) in
  let _b3 = mh_sb(b, 3, 114) in
  let _b4 = mh_sb(b, 4, 47) in
  let _b5 = mh_sb(b, 5, 108) in
  let _b6 = mh_sb(b, 6, 105) in
  let _b7 = mh_sb(b, 7, 98) in
  let _b8 = mh_sb(b, 8, 47) in
  let _b9 = mh_sb(b, 9, 112) in
  let _b10 = mh_sb(b, 10, 114) in
  let _b11 = mh_sb(b, 11, 105) in
  let _b12 = mh_sb(b, 12, 118) in
  let _b13 = mh_sb(b, 13, 97) in
  let _b14 = mh_sb(b, 14, 116) in
  let _b15 = mh_sb(b, 15, 101) in
  let _b16 = mh_sb(b, 16, 47) in
  let _b17 = mh_sb(b, 17, 111) in
  let _b18 = mh_sb(b, 18, 102) in
  let _b19 = mh_sb(b, 19, 102) in
  let _b20 = mh_sb(b, 20, 105) in
  let _b21 = mh_sb(b, 21, 99) in
  let _b22 = mh_sb(b, 22, 101) in
  let _b23 = mh_sb(b, 23, 45) in
  let _b24 = mh_sb(b, 24, 118) in
  let _b25 = mh_sb(b, 25, 101) in
  let _b26 = mh_sb(b, 26, 100) in
  let _b27 = mh_sb(b, 27, 117) in
  let _b28 = mh_sb(b, 28, 103) in
  let _b29 = mh_sb(b, 29, 97) in
  let _b30 = mh_sb(b, 30, 45) in
  let _b31 = mh_sb(b, 31, 114) in
  let _b32 = mh_sb(b, 32, 110) in
  let _b33 = mh_sb(b, 33, 100) in
  let _b34 = mh_sb(b, 34, 0) in
  (_b0+_b1+_b2+_b3+_b4+_b5+_b6+_b7+_b8+_b9+_b10+_b11+_b12+_b13+_b14+_b15+_b16+_b17+_b18+_b19+_b20+_b21+_b22+_b23+_b24+_b25+_b26+_b27+_b28+_b29+_b30+_b31+_b32+_b33+_b34) & 0;

/// Populate default state directory "/srv/projects/Office Managers/_state" with NUL terminator.
effect(mmap) fn mh_fill_tdd_root(b:int) -> int =
  let _b0 = mh_sb(b, 0, 47) in
  let _b1 = mh_sb(b, 1, 115) in
  let _b2 = mh_sb(b, 2, 114) in
  let _b3 = mh_sb(b, 3, 118) in
  let _b4 = mh_sb(b, 4, 47) in
  let _b5 = mh_sb(b, 5, 112) in
  let _b6 = mh_sb(b, 6, 114) in
  let _b7 = mh_sb(b, 7, 111) in
  let _b8 = mh_sb(b, 8, 106) in
  let _b9 = mh_sb(b, 9, 101) in
  let _b10 = mh_sb(b, 10, 99) in
  let _b11 = mh_sb(b, 11, 116) in
  let _b12 = mh_sb(b, 12, 115) in
  let _b13 = mh_sb(b, 13, 47) in
  let _b14 = mh_sb(b, 14, 79) in
  let _b15 = mh_sb(b, 15, 102) in
  let _b16 = mh_sb(b, 16, 102) in
  let _b17 = mh_sb(b, 17, 105) in
  let _b18 = mh_sb(b, 18, 99) in
  let _b19 = mh_sb(b, 19, 101) in
  let _b20 = mh_sb(b, 20, 32) in
  let _b21 = mh_sb(b, 21, 77) in
  let _b22 = mh_sb(b, 22, 97) in
  let _b23 = mh_sb(b, 23, 110) in
  let _b24 = mh_sb(b, 24, 97) in
  let _b25 = mh_sb(b, 25, 103) in
  let _b26 = mh_sb(b, 26, 101) in
  let _b27 = mh_sb(b, 27, 114) in
  let _b28 = mh_sb(b, 28, 115) in
  let _b29 = mh_sb(b, 29, 47) in
  let _b30 = mh_sb(b, 30, 95) in
  let _b31 = mh_sb(b, 31, 115) in
  let _b32 = mh_sb(b, 32, 116) in
  let _b33 = mh_sb(b, 33, 97) in
  let _b34 = mh_sb(b, 34, 116) in
  let _b35 = mh_sb(b, 35, 101) in
  let _b36 = mh_sb(b, 36, 0) in
  (_b0+_b1+_b2+_b3+_b4+_b5+_b6+_b7+_b8+_b9+_b10+_b11+_b12+_b13+_b14+_b15+_b16+_b17+_b18+_b19+_b20+_b21+_b22+_b23+_b24+_b25+_b26+_b27+_b28+_b29+_b30+_b31+_b32+_b33+_b34+_b35+_b36) & 0;

/// Populate default state directory "/var/lib/office-tender-browser/chrome-data" with NUL terminator.
effect(mmap) fn mh_fill_tsa_root(b:int) -> int =
  let _b0 = mh_sb(b, 0, 47) in
  let _b1 = mh_sb(b, 1, 118) in
  let _b2 = mh_sb(b, 2, 97) in
  let _b3 = mh_sb(b, 3, 114) in
  let _b4 = mh_sb(b, 4, 47) in
  let _b5 = mh_sb(b, 5, 108) in
  let _b6 = mh_sb(b, 6, 105) in
  let _b7 = mh_sb(b, 7, 98) in
  let _b8 = mh_sb(b, 8, 47) in
  let _b9 = mh_sb(b, 9, 111) in
  let _b10 = mh_sb(b, 10, 102) in
  let _b11 = mh_sb(b, 11, 102) in
  let _b12 = mh_sb(b, 12, 105) in
  let _b13 = mh_sb(b, 13, 99) in
  let _b14 = mh_sb(b, 14, 101) in
  let _b15 = mh_sb(b, 15, 45) in
  let _b16 = mh_sb(b, 16, 116) in
  let _b17 = mh_sb(b, 17, 101) in
  let _b18 = mh_sb(b, 18, 110) in
  let _b19 = mh_sb(b, 19, 100) in
  let _b20 = mh_sb(b, 20, 101) in
  let _b21 = mh_sb(b, 21, 114) in
  let _b22 = mh_sb(b, 22, 45) in
  let _b23 = mh_sb(b, 23, 98) in
  let _b24 = mh_sb(b, 24, 114) in
  let _b25 = mh_sb(b, 25, 111) in
  let _b26 = mh_sb(b, 26, 119) in
  let _b27 = mh_sb(b, 27, 115) in
  let _b28 = mh_sb(b, 28, 101) in
  let _b29 = mh_sb(b, 29, 114) in
  let _b30 = mh_sb(b, 30, 47) in
  let _b31 = mh_sb(b, 31, 99) in
  let _b32 = mh_sb(b, 32, 104) in
  let _b33 = mh_sb(b, 33, 114) in
  let _b34 = mh_sb(b, 34, 111) in
  let _b35 = mh_sb(b, 35, 109) in
  let _b36 = mh_sb(b, 36, 101) in
  let _b37 = mh_sb(b, 37, 45) in
  let _b38 = mh_sb(b, 38, 100) in
  let _b39 = mh_sb(b, 39, 97) in
  let _b40 = mh_sb(b, 40, 116) in
  let _b41 = mh_sb(b, 41, 97) in
  let _b42 = mh_sb(b, 42, 0) in
  (_b0+_b1+_b2+_b3+_b4+_b5+_b6+_b7+_b8+_b9+_b10+_b11+_b12+_b13+_b14+_b15+_b16+_b17+_b18+_b19+_b20+_b21+_b22+_b23+_b24+_b25+_b26+_b27+_b28+_b29+_b30+_b31+_b32+_b33+_b34+_b35+_b36+_b37+_b38+_b39+_b40+_b41+_b42) & 0;

/// Populate default state directory "/var/lib/globalsystem-mail-platform/outbound" with NUL terminator.
effect(mmap) fn mh_fill_msi_root(b:int) -> int =
  let _b0 = mh_sb(b, 0, 47) in
  let _b1 = mh_sb(b, 1, 118) in
  let _b2 = mh_sb(b, 2, 97) in
  let _b3 = mh_sb(b, 3, 114) in
  let _b4 = mh_sb(b, 4, 47) in
  let _b5 = mh_sb(b, 5, 108) in
  let _b6 = mh_sb(b, 6, 105) in
  let _b7 = mh_sb(b, 7, 98) in
  let _b8 = mh_sb(b, 8, 47) in
  let _b9 = mh_sb(b, 9, 103) in
  let _b10 = mh_sb(b, 10, 108) in
  let _b11 = mh_sb(b, 11, 111) in
  let _b12 = mh_sb(b, 12, 98) in
  let _b13 = mh_sb(b, 13, 97) in
  let _b14 = mh_sb(b, 14, 108) in
  let _b15 = mh_sb(b, 15, 115) in
  let _b16 = mh_sb(b, 16, 121) in
  let _b17 = mh_sb(b, 17, 115) in
  let _b18 = mh_sb(b, 18, 116) in
  let _b19 = mh_sb(b, 19, 101) in
  let _b20 = mh_sb(b, 20, 109) in
  let _b21 = mh_sb(b, 21, 45) in
  let _b22 = mh_sb(b, 22, 109) in
  let _b23 = mh_sb(b, 23, 97) in
  let _b24 = mh_sb(b, 24, 105) in
  let _b25 = mh_sb(b, 25, 108) in
  let _b26 = mh_sb(b, 26, 45) in
  let _b27 = mh_sb(b, 27, 112) in
  let _b28 = mh_sb(b, 28, 108) in
  let _b29 = mh_sb(b, 29, 97) in
  let _b30 = mh_sb(b, 30, 116) in
  let _b31 = mh_sb(b, 31, 102) in
  let _b32 = mh_sb(b, 32, 111) in
  let _b33 = mh_sb(b, 33, 114) in
  let _b34 = mh_sb(b, 34, 109) in
  let _b35 = mh_sb(b, 35, 47) in
  let _b36 = mh_sb(b, 36, 111) in
  let _b37 = mh_sb(b, 37, 117) in
  let _b38 = mh_sb(b, 38, 116) in
  let _b39 = mh_sb(b, 39, 98) in
  let _b40 = mh_sb(b, 40, 111) in
  let _b41 = mh_sb(b, 41, 117) in
  let _b42 = mh_sb(b, 42, 110) in
  let _b43 = mh_sb(b, 43, 100) in
  let _b44 = mh_sb(b, 44, 0) in
  (_b0+_b1+_b2+_b3+_b4+_b5+_b6+_b7+_b8+_b9+_b10+_b11+_b12+_b13+_b14+_b15+_b16+_b17+_b18+_b19+_b20+_b21+_b22+_b23+_b24+_b25+_b26+_b27+_b28+_b29+_b30+_b31+_b32+_b33+_b34+_b35+_b36+_b37+_b38+_b39+_b40+_b41+_b42+_b43+_b44) & 0;

/// Populate default state directory "/var/lib/globalsystem-mail-platform" with NUL terminator.
effect(mmap) fn mh_fill_mrp_root(b:int) -> int =
  let _b0 = mh_sb(b, 0, 47) in
  let _b1 = mh_sb(b, 1, 118) in
  let _b2 = mh_sb(b, 2, 97) in
  let _b3 = mh_sb(b, 3, 114) in
  let _b4 = mh_sb(b, 4, 47) in
  let _b5 = mh_sb(b, 5, 108) in
  let _b6 = mh_sb(b, 6, 105) in
  let _b7 = mh_sb(b, 7, 98) in
  let _b8 = mh_sb(b, 8, 47) in
  let _b9 = mh_sb(b, 9, 103) in
  let _b10 = mh_sb(b, 10, 108) in
  let _b11 = mh_sb(b, 11, 111) in
  let _b12 = mh_sb(b, 12, 98) in
  let _b13 = mh_sb(b, 13, 97) in
  let _b14 = mh_sb(b, 14, 108) in
  let _b15 = mh_sb(b, 15, 115) in
  let _b16 = mh_sb(b, 16, 121) in
  let _b17 = mh_sb(b, 17, 115) in
  let _b18 = mh_sb(b, 18, 116) in
  let _b19 = mh_sb(b, 19, 101) in
  let _b20 = mh_sb(b, 20, 109) in
  let _b21 = mh_sb(b, 21, 45) in
  let _b22 = mh_sb(b, 22, 109) in
  let _b23 = mh_sb(b, 23, 97) in
  let _b24 = mh_sb(b, 24, 105) in
  let _b25 = mh_sb(b, 25, 108) in
  let _b26 = mh_sb(b, 26, 45) in
  let _b27 = mh_sb(b, 27, 112) in
  let _b28 = mh_sb(b, 28, 108) in
  let _b29 = mh_sb(b, 29, 97) in
  let _b30 = mh_sb(b, 30, 116) in
  let _b31 = mh_sb(b, 31, 102) in
  let _b32 = mh_sb(b, 32, 111) in
  let _b33 = mh_sb(b, 33, 114) in
  let _b34 = mh_sb(b, 34, 109) in
  let _b35 = mh_sb(b, 35, 0) in
  (_b0+_b1+_b2+_b3+_b4+_b5+_b6+_b7+_b8+_b9+_b10+_b11+_b12+_b13+_b14+_b15+_b16+_b17+_b18+_b19+_b20+_b21+_b22+_b23+_b24+_b25+_b26+_b27+_b28+_b29+_b30+_b31+_b32+_b33+_b34+_b35) & 0;

/// Skips one ASCII whitespace byte while advancing buffer offset.
effect(mmap) fn mh_skip_step(acc:int, _k:int, b:int) -> int =
  acc < 0 ? acc : (
    let c = mh_ub(b, acc) in
    (c == 32 || c == 9 || c == 10 || c == 13) ? (acc + 1) : (0 - 1 - acc)
  );

/// Returns the offset of the first non-whitespace byte in the buffer.
effect(mmap) fn mh_first_nonws(b:int, n:int) -> int =
  let limit = n > 64 ? 64 : n in
  let r = iterate(mh_skip_step, limit, 0, b) in
  let i = r < 0 ? (0 - 1 - r) : r in
  i < n ? i : (0 - 1);

/// Returns 1 if the buffer slice contains any non-whitespace byte.
effect(mmap) fn mh_has_nonws(b:int, n:int) -> int =
  mh_first_nonws(b, n) >= 0 ? 1 : 0;

/// Returns 1 if the trimmed buffer slice starts with '{'.
effect(mmap) fn mh_is_json_obj(b:int, n:int) -> int =
  let i = mh_first_nonws(b, n) in
  i < 0 ? 0 : (mh_ub(b, i) == 123 ? 1 : 0);

/// Returns 1 if the lock acquisition return code indicates success.
effect(mmap) fn mh_lock_rc_ok(fd:int) -> int =
  fd >= 0 ? 1 : (fd == (0 - 2) ? 1 : 0);

/// Writes a CLI argument error message and returns exit code 64.
effect(write, exit_group) fn mh_args_err() -> int =
  let w = sys_write(1, "{\"ok\":false,\"guard\":\"de3_office_manager_hygiene_guard\",\"salt\":136922,\"state\":\"ARGS_ERR\"}\n", 89) in
  sys_exit(64 + (w & 0));

/// Verifies standard file descriptors are accessible as expected.
effect(openat, read, close, mmap) fn mh_check_std_fd(rfd:int, buf:int) -> int =
  let fd = sys_openat(rfd, "MANAGER_OPERATING_STANDARD.md\0", 655360, 0) in
  fd < 0 ? 1 : (
    let n = sys_read(fd, buf, 4096) in
    let _c = sys_close(fd) in
    (n <= 0 ? 1 : (mh_has_nonws(buf, n) == 1 ? 0 : 1)) + (_c & 0)
  );

/// Verifies the common hygiene descriptor check passes.
effect(openat, read, close, mmap) fn mh_check_comm_fd(rfd:int, buf:int) -> int =
  let fd = sys_openat(rfd, "COMMUNICATION_STANDARD.md\0", 655360, 0) in
  fd < 0 ? 1 : (
    let n = sys_read(fd, buf, 4096) in
    let _c = sys_close(fd) in
    (n <= 0 ? 1 : (mh_has_nonws(buf, n) == 1 ? 0 : 1)) + (_c & 0)
  );

/// Validates the latest.json metadata file under O_NOFOLLOW.
effect(openat, read, close, mmap) fn mh_check_latest_json(rfd:int, buf:int) -> int =
  let sfd = sys_openat(rfd, "_state/hygiene\0", 720896, 0) in
  sfd < 0 ? 1 : (
    let lfd = sys_openat(sfd, "latest.json\0", 655360, 0) in
    let _cs = sys_close(sfd) in
    lfd < 0 ? (1 + (_cs & 0)) : (
      let n = sys_read(lfd, buf, 4096) in
      let _cl = sys_close(lfd) in
      (n <= 0 ? 1 : (mh_is_json_obj(buf, n) == 1 ? 0 : 1)) + ((_cs + _cl) & 0)
    )
  );

/// Checks existence and safety of the absolute lock file path.
effect(openat, close) fn mh_check_lock_abs(lptr:int) -> int =
  let fd = sys_openat(0 - 100, lptr, 655360, 0) in
  fd >= 0 ? (let _c = sys_close(fd) in 0 + (_c & 0)) : (fd == (0 - 2) ? 0 : 1);

/// Checks the skill maintenance lock file path.
effect(openat, close) fn mh_check_skill_lock(sfd:int) -> int =
  let fd = sys_openat(sfd, "skill_tree.lock\0", 655360, 0) in
  fd >= 0 ? (let _c = sys_close(fd) in 0 + (_c & 0)) : (fd == (0 - 2) ? 0 : 1);

/// Checks the GC hygiene lock file path.
effect(openat, close) fn mh_check_gc_lock(rfd:int) -> int =
  let fd = sys_openat(rfd, "var/.publish-client-release.lock\0", 655360, 0) in
  fd >= 0 ? (let _c = sys_close(fd) in 0 + (_c & 0)) : (fd == (0 - 2) ? 0 : 1);

/// Checks the GC agent lock file path.
effect(openat, read, close) fn mh_check_gc_agent_lock(rfd:int, buf:int) -> int =
  let fd = sys_openat(rfd, "scripts/agent-lock.sh\0", 655360, 0) in
  fd < 0 ? 1 : (let n = sys_read(fd, buf, 64) in let _c = sys_close(fd) in (n > 0 ? 0 : 1) + (_c & 0));

/// Checks the GC keeper state/artifact path.
effect(openat, read, close) fn mh_check_gc_keeper(rfd:int, buf:int) -> int =
  let fd = sys_openat(rfd, "scripts/promotion-keeper.mjs\0", 655360, 0) in
  fd < 0 ? 1 : (let n = sys_read(fd, buf, 64) in let _c = sys_close(fd) in (n > 0 ? 0 : 1) + (_c & 0));

/// Checks the GC sync marker file path.
effect(openat, read, close) fn mh_check_gc_sync(rfd:int, buf:int) -> int =
  let fd = sys_openat(rfd, "scripts/sync-published-client-catalog.mjs\0", 655360, 0) in
  fd < 0 ? 1 : (let n = sys_read(fd, buf, 64) in let _c = sys_close(fd) in (n > 0 ? 0 : 1) + (_c & 0));

/// Checks the optional Python helper script path under /opt.
effect(openat, read, close) fn mh_check_opt_py(buf:int) -> int =
  let fd = sys_openat(0 - 100, "/opt/office-managers-governance/current/Office Managers/shared/manager_hygiene.py\0", 655360, 0) in
  fd < 0 ? 1 : (let n = sys_read(fd, buf, 64) in let _c = sys_close(fd) in (n > 0 ? 0 : 1) + (_c & 0));

/// Checks the optional skill maintenance Python helper path.
effect(openat, read, close) fn mh_check_opt_skill_py(buf:int) -> int =
  let fd = sys_openat(0 - 100, "/opt/office-managers-skills/current/Office Managers/shared/skill_runtime.py\0", 655360, 0) in
  fd < 0 ? 1 : (let n = sys_read(fd, buf, 64) in let _c = sys_close(fd) in (n > 0 ? 0 : 1) + (_c & 0));

/// Validates the release JSON metadata file path.
effect(openat, read, close, mmap) fn mh_check_release_json(sfd:int, buf:int) -> int =
  let fd = sys_openat(sfd, "release_latest.json\0", 655360, 0) in
  fd < 0 ? 1 : (let n = sys_read(fd, buf, 4096) in let _c = sys_close(fd) in (n <= 0 ? 1 : (mh_is_json_obj(buf, n) == 1 ? 0 : 1)) + (_c & 0));

/// Validates the review JSON metadata file path.
effect(openat, read, close, mmap) fn mh_check_review_json(sfd:int, buf:int) -> int =
  let fd = sys_openat(sfd, "review_latest.json\0", 655360, 0) in
  fd < 0 ? 1 : (let n = sys_read(fd, buf, 4096) in let _c = sys_close(fd) in (n <= 0 ? 1 : (mh_is_json_obj(buf, n) == 1 ? 0 : 1)) + (_c & 0));

/// Verifies the SQLite runtime database header and readability.
effect(openat, read, close, mmap) fn mh_check_sqlite_rt(sfd:int, buf:int) -> int =
  let fd = sys_openat(sfd, "skill_runtime.sqlite3\0", 655360, 0) in
  fd < 0 ? 1 : (let n = sys_read(fd, buf, 64) in let _c = sys_close(fd) in (mh_is_sqlite_hdr(buf, n) == 1 ? 0 : 1) + (_c & 0));

/// Checks the GC harvest directory under O_NOFOLLOW|O_DIRECTORY.
effect(openat, read, close) fn mh_check_gc_d_harvest(rfd:int, buf:int) -> int =
  let fd = sys_openat(rfd, "scripts/desktop-harvest-runner.mjs\0", 655360, 0) in
  fd < 0 ? 1 : (let n = sys_read(fd, buf, 64) in let _c = sys_close(fd) in (n > 0 ? 0 : 1) + (_c & 0));

/// Checks the GC Windows recovery directory.
effect(openat, read, close) fn mh_check_gc_d_rec_win(rfd:int, buf:int) -> int =
  let fd = sys_openat(rfd, "scripts/reconcile-windows-harvest-evidence.mjs\0", 655360, 0) in
  fd < 0 ? 1 : (let n = sys_read(fd, buf, 64) in let _c = sys_close(fd) in (n > 0 ? 0 : 1) + (_c & 0));

/// Checks the GC Linux recovery directory.
effect(openat, read, close) fn mh_check_gc_d_rec_lin(rfd:int, buf:int) -> int =
  let fd = sys_openat(rfd, "scripts/reconcile-linux-harvest-evidence.mjs\0", 655360, 0) in
  fd < 0 ? 1 : (let n = sys_read(fd, buf, 64) in let _c = sys_close(fd) in (n > 0 ? 0 : 1) + (_c & 0));

/// Checks the GC keeper directory.
effect(openat, read, close) fn mh_check_gc_d_keeper(rfd:int, buf:int) -> int =
  let fd = sys_openat(rfd, "scripts/desktop-promotion-keeper.mjs\0", 655360, 0) in
  fd < 0 ? 1 : (let n = sys_read(fd, buf, 64) in let _c = sys_close(fd) in (n > 0 ? 0 : 1) + (_c & 0));

/// Checks the GC downloads directory.
effect(openat, read, close) fn mh_check_gc_d_downloads(rfd:int, buf:int) -> int =
  let fd = sys_openat(rfd, "clients/web/dist/downloads.json\0", 655360, 0) in
  fd < 0 ? 1 : (let n = sys_read(fd, buf, 64) in let _c = sys_close(fd) in (n > 0 ? 0 : 1) + (_c & 0));

/// Checks the GC payment admin directory.
effect(openat, read, close) fn mh_check_gc_pay_admin(rfd:int, buf:int) -> int =
  let fd = sys_openat(rfd, "scripts/pay-admin.mjs\0", 655360, 0) in
  fd < 0 ? 1 : (let n = sys_read(fd, buf, 64) in let _c = sys_close(fd) in (n > 0 ? 0 : 1) + (_c & 0));

/// Checks the GC /var state directory.
effect(openat, close) fn mh_check_gc_var_dir(rfd:int) -> int =
  let fd = sys_openat(rfd, "var\0", 720896, 0) in
  fd < 0 ? 1 : (let _c = sys_close(fd) in 0 + (_c & 0));

/// Checks the GC ops lock file path.
effect(openat, close) fn mh_check_gc_ops_lock() -> int =
  let fd = sys_openat(0 - 100, "/run/lock/green-chat-ops.lock\0", 655360, 0) in
  fd >= 0 ? (let _c = sys_close(fd) in 0 + (_c & 0)) : (fd == (0 - 2) ? 0 : 1);

/// Checks the GC restore shell script path.
effect(openat, read, close) fn mh_check_gc_restore_sh(rfd:int, buf:int) -> int =
  let fd = sys_openat(rfd, "scripts/restore-drill.sh\0", 655360, 0) in
  fd < 0 ? 1 : (let n = sys_read(fd, buf, 64) in let _c = sys_close(fd) in (n > 0 ? 0 : 1) + (_c & 0));

/// Checks the GC scratch directory.
effect(openat, close) fn mh_check_gc_scratch_dir() -> int =
  let fd = sys_openat(0 - 100, "/var/tmp/greenchat-ops-work\0", 720896, 0) in
  fd < 0 ? 1 : (let _c = sys_close(fd) in 0 + (_c & 0));

/// Runs the GC recovery-directory preflight check.
effect(mmap, openat, read, close, write, exit_group) fn mh_check_gc_rd(st:int, buf:int) -> int =
  let saw_root = mh_r64(st, 32) in
  let rptr = saw_root == 1 ? mh_r64(st, 0) : mh_r64(st, 136) in
  let lptr = mh_r64(st, 64) in
  let saw_lock = mh_r64(st, 72) in
  let rfd = sys_openat(0 - 100, rptr, 720896, 0) in
  rfd < 0 ? (
    let w = sys_write(1, "{\"ok\":false,\"guard\":\"de3_office_manager_hygiene_guard\",\"salt\":136922,\"state\":\"IO_ERR\"}\n", 87) in
    sys_exit(2 + (w & 0))
  ) : (
    let c0 = mh_check_gc_restore_sh(rfd, buf) in
    let c1 = c0 == 0 ? mh_check_gc_var_dir(rfd) : c0 in
    let c2 = c1 == 0 ? (saw_root == 1 ? 0 : mh_check_gc_scratch_dir()) : c1 in
    let c3 = c2 == 0 ? (saw_lock == 1 ? mh_check_lock_abs(lptr) : 0) : c2 in
    let _cr = sys_close(rfd) in
    c3 == 0 ? (
      let w = sys_write(1, "{\"ok\":true,\"guard\":\"de3_office_manager_hygiene_guard\",\"salt\":136922,\"state\":\"PRECHECK_OK\"}\n", 91) in
      sys_exit(0 + ((w + _cr) & 0))
    ) : (
      let w = sys_write(1, "{\"ok\":false,\"guard\":\"de3_office_manager_hygiene_guard\",\"salt\":136922,\"state\":\"DRIFT\"}\n", 86) in
      sys_exit(1 + ((w + _cr) & 0))
    )
  );

/// Verifies the MCP A/B guard binary presence and permissions.
effect(openat, close) fn mh_check_mcp_ab_bin() -> int =
  let fd = sys_openat(0 - 100, "/usr/local/sbin/mcp-auth-ha-backup\0", 655360, 0) in
  fd < 0 ? 1 : (let _c = sys_close(fd) in 0 + (_c & 0));

/// Verify immutable runtime.py is a non-empty regular file without following a final symlink.
effect(openat, read, close) fn mh_check_lrs_py(buf:int) -> int =
  let fd = sys_openat(0 - 100, "/opt/logistics-manager-topology/current/Office Managers/Logistics Managers/shared/runtime.py\0", 655360, 0) in
  fd < 0 ? 1 : (let n = sys_read(fd, buf, 64) in let _c = sys_close(fd) in (n > 0 ? 0 : 1) + (_c & 0));

/// Read-only zero-libc preflight for office-logistics-runtime-sweeper.service (runtime.sqlite3 header + runtime.py).
effect(mmap, openat, read, close, write, exit_group) fn mh_check_lrs(st:int, buf:int) -> int =
  let saw_root = mh_r64(st, 32) in
  let rptr = saw_root == 1 ? mh_r64(st, 0) : mh_r64(st, 176) in
  let lptr = mh_r64(st, 64) in
  let saw_lock = mh_r64(st, 72) in
  let check_opt = mh_r64(st, 8) in
  let rfd = sys_openat(0 - 100, rptr, 720896, 0) in
  rfd < 0 ? (
    let w = sys_write(1, "{\"ok\":false,\"guard\":\"de3_office_manager_hygiene_guard\",\"salt\":136922,\"state\":\"IO_ERR\"}\n", 87) in
    sys_exit(2 + (w & 0))
  ) : (
    let sfd = sys_openat(rfd, "runtime.sqlite3\0", 655360, 0) in
    let c0 = sfd < 0 ? 1 : (let n = sys_read(sfd, buf, 16) in let _cs = sys_close(sfd) in (mh_is_sqlite_hdr(buf, n) == 1 ? 0 : 1) + (_cs & 0)) in
    let _cr = sys_close(rfd) in
    let c1 = (c0 == 0 && (saw_root == 0 || check_opt == 1)) ? mh_check_lrs_py(buf) : c0 in
    let c2 = (c1 == 0 && saw_lock == 1) ? mh_check_lock_abs(lptr) : c1 in
    c2 == 0 ? (
      let w = sys_write(1, "{\"ok\":true,\"guard\":\"de3_office_manager_hygiene_guard\",\"salt\":136922,\"state\":\"PRECHECK_OK\"}\n", 91) in
      sys_exit(0 + ((w + _cr) & 0))
    ) : (
      let w = sys_write(1, "{\"ok\":false,\"guard\":\"de3_office_manager_hygiene_guard\",\"salt\":136922,\"state\":\"DRIFT\"}\n", 86) in
      sys_exit(1 + ((w + _cr) & 0))
    )
  );

/// Verify maintenance.py and __init__.py under /opt/mcp-webagents/current are non-empty regular files (O_NOFOLLOW).
effect(openat, read, close) fn mh_check_mm_opt(buf:int) -> int =
  let f1 = sys_openat(0 - 100, "/opt/mcp-webagents/current/src/mcp_webagents/maintenance.py\0", 655360, 0) in
  let c1 = f1 < 0 ? 1 : (let n = sys_read(f1, buf, 64) in let _c = sys_close(f1) in (n > 0 ? 0 : 1) + (_c & 0)) in
  c1 != 0 ? c1 : (
    let f2 = sys_openat(0 - 100, "/opt/mcp-webagents/current/src/mcp_webagents/__init__.py\0", 655360, 0) in
    f2 < 0 ? 1 : (let n2 = sys_read(f2, buf, 64) in let _c2 = sys_close(f2) in (n2 > 0 ? 0 : 1) + (_c2 & 0))
  );

/// Read-only zero-libc preflight for mcp-webagents-maintenance.service (runtime dir + release markers, zero secrets).
effect(mmap, openat, read, close, write, exit_group) fn mh_check_mm(st:int, buf:int) -> int =
  let saw_root = mh_r64(st, 32) in
  let rptr = saw_root == 1 ? mh_r64(st, 0) : mh_r64(st, 192) in
  let lptr = mh_r64(st, 64) in
  let saw_lock = mh_r64(st, 72) in
  let check_opt = mh_r64(st, 8) in
  let rfd = sys_openat(0 - 100, rptr, 720896, 0) in
  rfd < 0 ? (
    let w = sys_write(1, "{\"ok\":false,\"guard\":\"de3_office_manager_hygiene_guard\",\"salt\":136922,\"state\":\"IO_ERR\"}\n", 87) in
    sys_exit(2 + (w & 0))
  ) : (
    let _cr = sys_close(rfd) in
    let c0 = (saw_root == 0 || check_opt == 1) ? mh_check_mm_opt(buf) : 0 in
    let c1 = (c0 == 0 && saw_lock == 1) ? mh_check_lock_abs(lptr) : c0 in
    c1 == 0 ? (
      let w = sys_write(1, "{\"ok\":true,\"guard\":\"de3_office_manager_hygiene_guard\",\"salt\":136922,\"state\":\"PRECHECK_OK\"}\n", 91) in
      sys_exit(0 + ((w + _cr) & 0))
    ) : (
      let w = sys_write(1, "{\"ok\":false,\"guard\":\"de3_office_manager_hygiene_guard\",\"salt\":136922,\"state\":\"DRIFT\"}\n", 86) in
      sys_exit(1 + ((w + _cr) & 0))
    )
  );

/// Verify immutable production-state.json (JSON object) and platform-readiness.py (non-empty) under /opt/globalsystem-mail-platform/current.
effect(mmap, openat, read, close) fn mh_check_mrp_opt(buf:int) -> int =
  let f1 = sys_openat(0 - 100, "/opt/globalsystem-mail-platform/current/config/production-state.json\0", 655360, 0) in
  let c1 = f1 < 0 ? 1 : (let n = sys_read(f1, buf, 64) in let _c = sys_close(f1) in (mh_is_json_obj(buf, n) == 1 ? 0 : 1) + (_c & 0)) in
  c1 != 0 ? c1 : (
    let f2 = sys_openat(0 - 100, "/opt/globalsystem-mail-platform/current/bin/platform-readiness.py\0", 655360, 0) in
    f2 < 0 ? 1 : (let n2 = sys_read(f2, buf, 64) in let _c2 = sys_close(f2) in (n2 > 0 ? 0 : 1) + (_c2 & 0))
  );

/// Read-only zero-libc preflight for globalsystem-mail-platform-readiness.service (readiness.json + release markers).
effect(mmap, openat, read, close, write, exit_group) fn mh_check_mrp(st:int, buf:int) -> int =
  let saw_root = mh_r64(st, 32) in
  let rptr = saw_root == 1 ? mh_r64(st, 0) : mh_r64(st, 208) in
  let lptr = mh_r64(st, 64) in
  let saw_lock = mh_r64(st, 72) in
  let check_opt = mh_r64(st, 8) in
  let rfd = sys_openat(0 - 100, rptr, 720896, 0) in
  rfd < 0 ? (
    let w = sys_write(1, "{\"ok\":false,\"guard\":\"de3_office_manager_hygiene_guard\",\"salt\":136922,\"state\":\"IO_ERR\"}\n", 87) in
    sys_exit(2 + (w & 0))
  ) : (
    let jfd = sys_openat(rfd, "readiness.json\0", 655360, 0) in
    let c0 = jfd < 0 ? 1 : (let n = sys_read(jfd, buf, 64) in let _cj = sys_close(jfd) in (mh_is_json_obj(buf, n) == 1 ? 0 : 1) + (_cj & 0)) in
    let _cr = sys_close(rfd) in
    let c1 = (c0 == 0 && (saw_root == 0 || check_opt == 1)) ? mh_check_mrp_opt(buf) : c0 in
    let c2 = (c1 == 0 && saw_lock == 1) ? mh_check_lock_abs(lptr) : c1 in
    c2 == 0 ? (
      let w = sys_write(1, "{\"ok\":true,\"guard\":\"de3_office_manager_hygiene_guard\",\"salt\":136922,\"state\":\"PRECHECK_OK\"}\n", 91) in
      sys_exit(0 + ((w + _cr) & 0))
    ) : (
      let w = sys_write(1, "{\"ok\":false,\"guard\":\"de3_office_manager_hygiene_guard\",\"salt\":136922,\"state\":\"DRIFT\"}\n", 86) in
      sys_exit(1 + ((w + _cr) & 0))
    )
  );

/// Runs the MCP A/B hygiene preflight audit.
effect(mmap, openat, close, write, exit_group) fn mh_check_mcp_ab(st:int) -> int =
  let saw_root = mh_r64(st, 32) in
  let rptr = saw_root == 1 ? mh_r64(st, 0) : mh_r64(st, 160) in
  let lptr = mh_r64(st, 64) in
  let saw_lock = mh_r64(st, 72) in
  let check_opt = mh_r64(st, 8) in
  let rfd = sys_openat(0 - 100, rptr, 720896, 0) in
  rfd < 0 ? (
    let w = sys_write(1, "{\"ok\":false,\"guard\":\"de3_office_manager_hygiene_guard\",\"salt\":136922,\"state\":\"IO_ERR\"}\n", 87) in
    sys_exit(2 + (w & 0))
  ) : (
    let _cr = sys_close(rfd) in
    let c0 = (saw_root == 0 || check_opt == 1) ? mh_check_mcp_ab_bin() : 0 in
    let c1 = c0 == 0 ? (saw_lock == 1 ? mh_check_lock_abs(lptr) : 0) : c0 in
    c1 == 0 ? (
      let w = sys_write(1, "{\"ok\":true,\"guard\":\"de3_office_manager_hygiene_guard\",\"salt\":136922,\"state\":\"PRECHECK_OK\"}\n", 91) in
      sys_exit(0 + ((w + _cr) & 0))
    ) : (
      let w = sys_write(1, "{\"ok\":false,\"guard\":\"de3_office_manager_hygiene_guard\",\"salt\":136922,\"state\":\"DRIFT\"}\n", 86) in
      sys_exit(1 + ((w + _cr) & 0))
    )
  );

/// Runs the GC recovery hygiene audit.
effect(mmap, openat, read, close, write, exit_group) fn mh_check_gc_rec(st:int, buf:int) -> int =
  let rptr = mh_r64(st, 32) == 1 ? mh_r64(st, 0) : mh_r64(st, 136) in
  let lptr = mh_r64(st, 64) in
  let saw_lock = mh_r64(st, 72) in
  let rfd = sys_openat(0 - 100, rptr, 720896, 0) in
  rfd < 0 ? (
    let w = sys_write(1, "{\"ok\":false,\"guard\":\"de3_office_manager_hygiene_guard\",\"salt\":136922,\"state\":\"IO_ERR\"}\n", 87) in
    sys_exit(2 + (w & 0))
  ) : (
    let c0 = mh_check_gc_pay_admin(rfd, buf) in
    let c1 = c0 == 0 ? mh_check_gc_var_dir(rfd) : c0 in
    let c2 = c1 == 0 ? (saw_lock == 1 ? mh_check_lock_abs(lptr) : mh_check_gc_ops_lock()) : c1 in
    let _cr = sys_close(rfd) in
    c2 == 0 ? (
      let w = sys_write(1, "{\"ok\":true,\"guard\":\"de3_office_manager_hygiene_guard\",\"salt\":136922,\"state\":\"PRECHECK_OK\"}\n", 91) in
      sys_exit(0 + ((w + _cr) & 0))
    ) : (
      let w = sys_write(1, "{\"ok\":false,\"guard\":\"de3_office_manager_hygiene_guard\",\"salt\":136922,\"state\":\"DRIFT\"}\n", 86) in
      sys_exit(1 + ((w + _cr) & 0))
    )
  );

/// Checks for forbidden or stale .git markers in GC root.
effect(openat, close) fn mh_check_gc_dot_git(rfd:int) -> int =
  let fd = sys_openat(rfd, ".git\0", 720896, 0) in
  fd < 0 ? 1 : (let _c = sys_close(fd) in 0 + (_c & 0));

/// Checks the optional GC root Node.js helper script.
effect(openat, read, close) fn mh_check_opt_gc_root_mjs(buf:int) -> int =
  let fd = sys_openat(0 - 100, "/opt/green-chat/libexec/green-chat-project-root-hygiene.mjs\0", 655360, 0) in
  fd < 0 ? 1 : (let n = sys_read(fd, buf, 64) in let _c = sys_close(fd) in (n > 0 ? 0 : 1) + (_c & 0));

/// Runs the GC root hygiene audit.
effect(mmap, openat, read, close, write, exit_group) fn mh_check_gc_root_hyg(st:int, buf:int) -> int =
  let rptr = mh_r64(st, 32) == 1 ? mh_r64(st, 0) : mh_r64(st, 96) in
  let lptr = mh_r64(st, 64) in
  let saw_lock = mh_r64(st, 72) in
  let check_opt = mh_r64(st, 8) in
  let rfd = sys_openat(0 - 100, rptr, 720896, 0) in
  rfd < 0 ? (
    let w = sys_write(1, "{\"ok\":false,\"guard\":\"de3_office_manager_hygiene_guard\",\"salt\":136922,\"state\":\"IO_ERR\"}\n", 87) in
    sys_exit(2 + (w & 0))
  ) : (
    let c0 = mh_check_gc_dot_git(rfd) in
    let c1 = c0 == 0 ? (check_opt == 1 ? mh_check_opt_gc_root_mjs(buf) : 0) : c0 in
    let c2 = c1 == 0 ? (saw_lock == 1 ? mh_check_lock_abs(lptr) : 0) : c1 in
    let _cr = sys_close(rfd) in
    c2 == 0 ? (
      let w = sys_write(1, "{\"ok\":true,\"guard\":\"de3_office_manager_hygiene_guard\",\"salt\":136922,\"state\":\"PRECHECK_OK\"}\n", 91) in
      sys_exit(0 + ((w + _cr) & 0))
    ) : (
      let w = sys_write(1, "{\"ok\":false,\"guard\":\"de3_office_manager_hygiene_guard\",\"salt\":136922,\"state\":\"DRIFT\"}\n", 86) in
      sys_exit(1 + ((w + _cr) & 0))
    )
  );

/// Runs the GC desktop hygiene audit.
effect(mmap, openat, read, close, write, exit_group) fn mh_check_gc_desktop(st:int, buf:int) -> int =
  let rptr = mh_r64(st, 32) == 1 ? mh_r64(st, 0) : mh_r64(st, 96) in
  let lptr = mh_r64(st, 64) in
  let saw_lock = mh_r64(st, 72) in
  let rfd = sys_openat(0 - 100, rptr, 720896, 0) in
  rfd < 0 ? (
    let w = sys_write(1, "{\"ok\":false,\"guard\":\"de3_office_manager_hygiene_guard\",\"salt\":136922,\"state\":\"IO_ERR\"}\n", 87) in
    sys_exit(2 + (w & 0))
  ) : (
    let c0 = mh_check_gc_agent_lock(rfd, buf) in
    let c1 = c0 == 0 ? mh_check_gc_d_harvest(rfd, buf) : c0 in
    let c2 = c1 == 0 ? mh_check_gc_d_rec_win(rfd, buf) : c1 in
    let c3 = c2 == 0 ? mh_check_gc_d_rec_lin(rfd, buf) : c2 in
    let c4 = c3 == 0 ? mh_check_gc_d_keeper(rfd, buf) : c3 in
    let c5 = c4 == 0 ? mh_check_gc_sync(rfd, buf) : c4 in
    let c6 = c5 == 0 ? mh_check_gc_d_downloads(rfd, buf) : c5 in
    let c7 = c6 == 0 ? (saw_lock == 1 ? mh_check_lock_abs(lptr) : mh_check_gc_lock(rfd)) : c6 in
    let _cr = sys_close(rfd) in
    c7 == 0 ? (
      let w = sys_write(1, "{\"ok\":true,\"guard\":\"de3_office_manager_hygiene_guard\",\"salt\":136922,\"state\":\"PRECHECK_OK\"}\n", 91) in
      sys_exit(0 + ((w + _cr) & 0))
    ) : (
      let w = sys_write(1, "{\"ok\":false,\"guard\":\"de3_office_manager_hygiene_guard\",\"salt\":136922,\"state\":\"DRIFT\"}\n", 86) in
      sys_exit(1 + ((w + _cr) & 0))
    )
  );

/// Runs the GC promo hygiene audit.
effect(mmap, openat, read, close, write, exit_group) fn mh_check_gc_promo(st:int, buf:int) -> int =
  let rptr = mh_r64(st, 32) == 1 ? mh_r64(st, 0) : mh_r64(st, 96) in
  let lptr = mh_r64(st, 64) in
  let saw_lock = mh_r64(st, 72) in
  let rfd = sys_openat(0 - 100, rptr, 720896, 0) in
  rfd < 0 ? (
    let w = sys_write(1, "{\"ok\":false,\"guard\":\"de3_office_manager_hygiene_guard\",\"salt\":136922,\"state\":\"IO_ERR\"}\n", 87) in
    sys_exit(2 + (w & 0))
  ) : (
    let c0 = mh_check_gc_agent_lock(rfd, buf) in
    let c1 = c0 == 0 ? mh_check_gc_keeper(rfd, buf) : c0 in
    let c2 = c1 == 0 ? mh_check_gc_sync(rfd, buf) : c1 in
    let c3 = c2 == 0 ? (saw_lock == 1 ? mh_check_lock_abs(lptr) : mh_check_gc_lock(rfd)) : c2 in
    let _cr = sys_close(rfd) in
    c3 == 0 ? (
      let w = sys_write(1, "{\"ok\":true,\"guard\":\"de3_office_manager_hygiene_guard\",\"salt\":136922,\"state\":\"PRECHECK_OK\"}\n", 91) in
      sys_exit(0 + ((w + _cr) & 0))
    ) : (
      let w = sys_write(1, "{\"ok\":false,\"guard\":\"de3_office_manager_hygiene_guard\",\"salt\":136922,\"state\":\"DRIFT\"}\n", 86) in
      sys_exit(1 + ((w + _cr) & 0))
    )
  );

/// Runs the skills directory hygiene verification.
effect(mmap, openat, read, close, write, exit_group) fn mh_check_skills(st:int, buf:int) -> int =
  let rptr = mh_r64(st, 0) in
  let lptr = mh_r64(st, 64) in
  let saw_lock = mh_r64(st, 72) in
  let check_opt = mh_r64(st, 8) in
  let rfd = sys_openat(0 - 100, rptr, 720896, 0) in
  rfd < 0 ? (
    let w = sys_write(1, "{\"ok\":false,\"guard\":\"de3_office_manager_hygiene_guard\",\"salt\":136922,\"state\":\"IO_ERR\"}\n", 87) in
    sys_exit(2 + (w & 0))
  ) : (
    let sfd = sys_openat(rfd, "_state/skills\0", 720896, 0) in
    let _cr = sys_close(rfd) in
    sfd < 0 ? (
      let w = sys_write(1, "{\"ok\":false,\"guard\":\"de3_office_manager_hygiene_guard\",\"salt\":136922,\"state\":\"DRIFT\"}\n", 86) in
      sys_exit(1 + ((w + _cr) & 0))
    ) : (
      let c0 = mh_check_release_json(sfd, buf) in
      let c1 = c0 == 0 ? mh_check_review_json(sfd, buf) : c0 in
      let c2 = c1 == 0 ? mh_check_sqlite_rt(sfd, buf) : c1 in
      let c3 = c2 == 0 ? (saw_lock == 1 ? mh_check_lock_abs(lptr) : mh_check_skill_lock(sfd)) : c2 in
      let _cs = sys_close(sfd) in
      let c_all = (c3 == 0 && check_opt == 1) ? mh_check_opt_skill_py(buf) : c3 in
      c_all == 0 ? (
        let w = sys_write(1, "{\"ok\":true,\"guard\":\"de3_office_manager_hygiene_guard\",\"salt\":136922,\"state\":\"PRECHECK_OK\"}\n", 91) in
        sys_exit(0 + ((w + _cr + _cs) & 0))
      ) : (
        let w = sys_write(1, "{\"ok\":false,\"guard\":\"de3_office_manager_hygiene_guard\",\"salt\":136922,\"state\":\"DRIFT\"}\n", 86) in
        sys_exit(1 + ((w + _cr + _cs) & 0))
      )
    )
  );

/// Verify immutable sender_identity_audit.py (non-empty, O_NOFOLLOW) under /opt/globalsystem-mail-platform/outbound/current.
effect(mmap, openat, read, close) fn mh_check_msi_opt(buf:int) -> int =
  let f1 = sys_openat(0 - 100, "/opt/globalsystem-mail-platform/outbound/current/sender_identity_audit.py\0", 655360, 0) in
  f1 < 0 ? 1 : (let n1 = sys_read(f1, buf, 64) in let _c1 = sys_close(f1) in (n1 > 0 ? 0 : 1) + (_c1 & 0));

/// Read-only zero-libc preflight for globalsystem-outbound-sender-identity.service (sender-identity.json + script).
effect(mmap, openat, read, close, write, exit_group) fn mh_check_msi(st:int, buf:int) -> int =
  let saw_root = mh_r64(st, 32) in
  let rptr = saw_root == 1 ? mh_r64(st, 0) : mh_r64(st, 224) in
  let lptr = mh_r64(st, 64) in
  let saw_lock = mh_r64(st, 72) in
  let check_opt = mh_r64(st, 8) in
  let rfd = sys_openat(0 - 100, rptr, 720896, 0) in
  rfd < 0 ? (
    let w = sys_write(1, "{\"ok\":false,\"guard\":\"de3_office_manager_hygiene_guard\",\"salt\":136922,\"state\":\"IO_ERR\"}\n", 87) in
    sys_exit(2 + (w & 0))
  ) : (
    let jfd = sys_openat(rfd, "sender-identity.json\0", 655360, 0) in
    let c0 = jfd < 0 ? 1 : (let n = sys_read(jfd, buf, 64) in let _cj = sys_close(jfd) in (mh_is_json_obj(buf, n) == 1 ? 0 : 1) + (_cj & 0)) in
    let _cr = sys_close(rfd) in
    let c1 = (c0 == 0 && (saw_root == 0 || check_opt == 1)) ? mh_check_msi_opt(buf) : c0 in
    let c2 = (c1 == 0 && saw_lock == 1) ? mh_check_lock_abs(lptr) : c1 in
    c2 == 0 ? (
      let w = sys_write(1, "{\"ok\":true,\"guard\":\"de3_office_manager_hygiene_guard\",\"salt\":136922,\"state\":\"PRECHECK_OK\"}\n", 91) in
      sys_exit(0 + ((w + _cr) & 0))
    ) : (
      let w = sys_write(1, "{\"ok\":false,\"guard\":\"de3_office_manager_hygiene_guard\",\"salt\":136922,\"state\":\"DRIFT\"}\n", 86) in
      sys_exit(1 + ((w + _cr) & 0))
    )
  );

/// Verify immutable outreach-key-escrow.py (non-empty, O_NOFOLLOW) under /opt/globalsystem-mail-platform/outbound/current.
effect(mmap, openat, read, close) fn mh_check_oke_opt(buf:int) -> int =
  let f1 = sys_openat(0 - 100, "/opt/globalsystem-mail-platform/outbound/current/outreach-key-escrow.py\0", 655360, 0) in
  f1 < 0 ? 1 : (let n1 = sys_read(f1, buf, 64) in let _c1 = sys_close(f1) in (n1 > 0 ? 0 : 1) + (_c1 & 0));

/// Read-only zero-libc preflight for globalsystem-outreach-key-escrow-verify.service (escrow proof JSON + script).
effect(mmap, openat, read, close, write, exit_group) fn mh_check_oke(st:int, buf:int) -> int =
  let saw_root = mh_r64(st, 32) in
  let rptr = saw_root == 1 ? mh_r64(st, 0) : mh_r64(st, 224) in
  let lptr = mh_r64(st, 64) in
  let saw_lock = mh_r64(st, 72) in
  let check_opt = mh_r64(st, 8) in
  let rfd = sys_openat(0 - 100, rptr, 720896, 0) in
  rfd < 0 ? (
    let w = sys_write(1, "{\"ok\":false,\"guard\":\"de3_office_manager_hygiene_guard\",\"salt\":136922,\"state\":\"IO_ERR\"}\n", 87) in
    sys_exit(2 + (w & 0))
  ) : (
    let jfd = sys_openat(rfd, "oneclick-key-escrow-proof.json\0", 655360, 0) in
    let c0 = jfd < 0 ? 1 : (let n = sys_read(jfd, buf, 64) in let _cj = sys_close(jfd) in (mh_is_json_obj(buf, n) == 1 ? 0 : 1) + (_cj & 0)) in
    let _cr = sys_close(rfd) in
    let c1 = (c0 == 0 && (saw_root == 0 || check_opt == 1)) ? mh_check_oke_opt(buf) : c0 in
    let c2 = (c1 == 0 && saw_lock == 1) ? mh_check_lock_abs(lptr) : c1 in
    c2 == 0 ? (
      let w = sys_write(1, "{\"ok\":true,\"guard\":\"de3_office_manager_hygiene_guard\",\"salt\":136922,\"state\":\"PRECHECK_OK\"}\n", 91) in
      sys_exit(0 + ((w + _cr) & 0))
    ) : (
      let w = sys_write(1, "{\"ok\":false,\"guard\":\"de3_office_manager_hygiene_guard\",\"salt\":136922,\"state\":\"DRIFT\"}\n", 86) in
      sys_exit(1 + ((w + _cr) & 0))
    )
  );

/// Verify tender_session_alert_consumer.py and /srv/projects/Office Managers/_state (O_NOFOLLOW, no /a0 compat symlink).
effect(mmap, openat, read, close) fn mh_check_tsa_opt(buf:int) -> int =
  let dfd = sys_openat(0 - 100, "/srv/projects/Office Managers/_state\0", 720896, 0) in
  let c0 = dfd < 0 ? 1 : (let _cd = sys_close(dfd) in 0 + (_cd & 0)) in
  c0 != 0 ? c0 : (
    let f1 = sys_openat(0 - 100, "/opt/office-internal-managers/current/Office Managers/Tender Specialist/src/tender_session_alert_consumer.py\0", 655360, 0) in
    f1 < 0 ? 1 : (let n1 = sys_read(f1, buf, 64) in let _c1 = sys_close(f1) in (n1 > 0 ? 0 : 1) + (_c1 & 0))
  );

/// Read-only zero-libc preflight for tender-session-alert.service (chrome-data dir + _state dir + consumer script).
effect(mmap, openat, read, close, write, exit_group) fn mh_check_tsa(st:int, buf:int) -> int =
  let saw_root = mh_r64(st, 32) in
  let rptr = saw_root == 1 ? mh_r64(st, 0) : mh_r64(st, 248) in
  let lptr = mh_r64(st, 64) in
  let saw_lock = mh_r64(st, 72) in
  let check_opt = mh_r64(st, 8) in
  let rfd = sys_openat(0 - 100, rptr, 720896, 0) in
  rfd < 0 ? (
    let w = sys_write(1, "{\"ok\":false,\"guard\":\"de3_office_manager_hygiene_guard\",\"salt\":136922,\"state\":\"IO_ERR\"}\n", 87) in
    sys_exit(2 + (w & 0))
  ) : (
    let _cr = sys_close(rfd) in
    let c0 = (saw_root == 0 || check_opt == 1) ? mh_check_tsa_opt(buf) : 0 in
    let c1 = (c0 == 0 && saw_lock == 1) ? mh_check_lock_abs(lptr) : c0 in
    c1 == 0 ? (
      let w = sys_write(1, "{\"ok\":true,\"guard\":\"de3_office_manager_hygiene_guard\",\"salt\":136922,\"state\":\"PRECHECK_OK\"}\n", 91) in
      sys_exit(0 + ((w + _cr) & 0))
    ) : (
      let w = sys_write(1, "{\"ok\":false,\"guard\":\"de3_office_manager_hygiene_guard\",\"salt\":136922,\"state\":\"DRIFT\"}\n", 86) in
      sys_exit(1 + ((w + _cr) & 0))
    )
  );

/// Verify tender_submission_deadline_watchdog.py (non-empty, O_NOFOLLOW) without /a0 compat symlink.
effect(mmap, openat, read, close) fn mh_check_tdd_opt(buf:int) -> int =
  let f1 = sys_openat(0 - 100, "/opt/office-internal-managers/current/Office Managers/Tender Specialist/src/tender_submission_deadline_watchdog.py\0", 655360, 0) in
  f1 < 0 ? 1 : (let n1 = sys_read(f1, buf, 64) in let _c1 = sys_close(f1) in (n1 > 0 ? 0 : 1) + (_c1 & 0));

/// Read-only zero-libc preflight for tender-submission-deadline.service (_state dir + watchdog script).
effect(mmap, openat, read, close, write, exit_group) fn mh_check_tdd(st:int, buf:int) -> int =
  let saw_root = mh_r64(st, 32) in
  let rptr = saw_root == 1 ? mh_r64(st, 0) : mh_r64(st, 264) in
  let lptr = mh_r64(st, 64) in
  let saw_lock = mh_r64(st, 72) in
  let check_opt = mh_r64(st, 8) in
  let rfd = sys_openat(0 - 100, rptr, 720896, 0) in
  rfd < 0 ? (
    let w = sys_write(1, "{\"ok\":false,\"guard\":\"de3_office_manager_hygiene_guard\",\"salt\":136922,\"state\":\"IO_ERR\"}\n", 87) in
    sys_exit(2 + (w & 0))
  ) : (
    let _cr = sys_close(rfd) in
    let c0 = (saw_root == 0 || check_opt == 1) ? mh_check_tdd_opt(buf) : 0 in
    let c1 = (c0 == 0 && saw_lock == 1) ? mh_check_lock_abs(lptr) : c0 in
    c1 == 0 ? (
      let w = sys_write(1, "{\"ok\":true,\"guard\":\"de3_office_manager_hygiene_guard\",\"salt\":136922,\"state\":\"PRECHECK_OK\"}\n", 91) in
      sys_exit(0 + ((w + _cr) & 0))
    ) : (
      let w = sys_write(1, "{\"ok\":false,\"guard\":\"de3_office_manager_hygiene_guard\",\"salt\":136922,\"state\":\"DRIFT\"}\n", 86) in
      sys_exit(1 + ((w + _cr) & 0))
    )
  );

/// Verify Gold Research research.py (non-empty, O_NOFOLLOW) without /a0 compat symlink.
effect(mmap, openat, read, close) fn mh_check_vrnd_opt(buf:int) -> int =
  let f1 = sys_openat(0 - 100, "/opt/office-internal-managers/current/Office Managers/Office Manager/Gold Research/research.py\0", 655360, 0) in
  f1 < 0 ? 1 : (let n1 = sys_read(f1, buf, 64) in let _c1 = sys_close(f1) in (n1 > 0 ? 0 : 1) + (_c1 & 0));

/// Read-only zero-libc preflight for office-veduga-rnd.service (private state dir + research.py).
effect(mmap, openat, read, close, write, exit_group) fn mh_check_vrnd(st:int, buf:int) -> int =
  let saw_root = mh_r64(st, 32) in
  let rptr = saw_root == 1 ? mh_r64(st, 0) : mh_r64(st, 280) in
  let lptr = mh_r64(st, 64) in
  let saw_lock = mh_r64(st, 72) in
  let check_opt = mh_r64(st, 8) in
  let rfd = sys_openat(0 - 100, rptr, 720896, 0) in
  rfd < 0 ? (
    let w = sys_write(1, "{\"ok\":false,\"guard\":\"de3_office_manager_hygiene_guard\",\"salt\":136922,\"state\":\"IO_ERR\"}\n", 87) in
    sys_exit(2 + (w & 0))
  ) : (
    let _cr = sys_close(rfd) in
    let c0 = (saw_root == 0 || check_opt == 1) ? mh_check_vrnd_opt(buf) : 0 in
    let c1 = (c0 == 0 && saw_lock == 1) ? mh_check_lock_abs(lptr) : c0 in
    c1 == 0 ? (
      let w = sys_write(1, "{\"ok\":true,\"guard\":\"de3_office_manager_hygiene_guard\",\"salt\":136922,\"state\":\"PRECHECK_OK\"}\n", 91) in
      sys_exit(0 + ((w + _cr) & 0))
    ) : (
      let w = sys_write(1, "{\"ok\":false,\"guard\":\"de3_office_manager_hygiene_guard\",\"salt\":136922,\"state\":\"DRIFT\"}\n", 86) in
      sys_exit(1 + ((w + _cr) & 0))
    )
  );

/// Verify tender_visual_challenge.py inside real release dir (non-empty, O_NOFOLLOW) without current symlink.
effect(mmap, openat, read, close) fn mh_check_tva_opt(buf:int) -> int =
  let f1 = sys_openat(0 - 100, "/opt/office-internal-managers/releases/9e3c949409e9bcfa981be65626e6348d0b9ef864/Office Managers/Tender Specialist/src/tender_visual_challenge.py\0", 655360, 0) in
  f1 < 0 ? 1 : (let n1 = sys_read(f1, buf, 64) in let _c1 = sys_close(f1) in (n1 > 0 ? 0 : 1) + (_c1 & 0));

/// Read-only zero-libc preflight for office-tender-visual@ru_system_logistics.service (profile dir + DevToolsActivePort + release script).
effect(mmap, openat, read, close, write, exit_group) fn mh_check_tva(st:int, buf:int) -> int =
  let saw_root = mh_r64(st, 32) in
  let rptr = saw_root == 1 ? mh_r64(st, 0) : mh_r64(st, 392) in
  let lptr = mh_r64(st, 64) in
  let saw_lock = mh_r64(st, 72) in
  let check_opt = mh_r64(st, 8) in
  let rfd = sys_openat(0 - 100, rptr, 720896, 0) in
  rfd < 0 ? (
    let w = sys_write(1, "{\"ok\":false,\"guard\":\"de3_office_manager_hygiene_guard\",\"salt\":136922,\"state\":\"IO_ERR\"}\n", 87) in
    sys_exit(2 + (w & 0))
  ) : (
    let pfd = sys_openat(rfd, "DevToolsActivePort\0", 655360, 0) in
    let cdp = pfd < 0 ? 1 : (let pn = sys_read(pfd, buf, 64) in let _cp = sys_close(pfd) in (pn > 0 ? 0 : 1) + (_cp & 0)) in
    let _cr = sys_close(rfd) in
    let c0 = (cdp == 0 && (saw_root == 0 || check_opt == 1)) ? mh_check_tva_opt(buf) : cdp in
    let c1 = (c0 == 0 && saw_lock == 1) ? mh_check_lock_abs(lptr) : c0 in
    c1 == 0 ? (
      let w = sys_write(1, "{\"ok\":true,\"guard\":\"de3_office_manager_hygiene_guard\",\"salt\":136922,\"state\":\"PRECHECK_OK\"}\n", 91) in
      sys_exit(0 + ((w + _cr) & 0))
    ) : (
      let w = sys_write(1, "{\"ok\":false,\"guard\":\"de3_office_manager_hygiene_guard\",\"salt\":136922,\"state\":\"DRIFT\"}\n", 86) in
      sys_exit(1 + ((w + _cr) & 0))
    )
  );

/// Verify tender_b2b_auth_service.py inside real release dir (non-empty, O_NOFOLLOW) without current symlink.
effect(mmap, openat, read, close) fn mh_check_tba_opt(buf:int) -> int =
  let f1 = sys_openat(0 - 100, "/opt/office-internal-managers/releases/9e3c949409e9bcfa981be65626e6348d0b9ef864/Office Managers/Tender Specialist/src/tender_b2b_auth_service.py\0", 655360, 0) in
  f1 < 0 ? 1 : (let n1 = sys_read(f1, buf, 64) in let _c1 = sys_close(f1) in (n1 > 0 ? 0 : 1) + (_c1 & 0));

/// Read-only zero-libc preflight for office-tender-b2b-auth@ru_system_logistics.service (profile dir + release script).
effect(mmap, openat, read, close, write, exit_group) fn mh_check_tba(st:int, buf:int) -> int =
  let saw_root = mh_r64(st, 32) in
  let rptr = saw_root == 1 ? mh_r64(st, 0) : mh_r64(st, 488) in
  let lptr = mh_r64(st, 64) in
  let saw_lock = mh_r64(st, 72) in
  let check_opt = mh_r64(st, 8) in
  let rfd = sys_openat(0 - 100, rptr, 720896, 0) in
  rfd < 0 ? (
    let w = sys_write(1, "{\"ok\":false,\"guard\":\"de3_office_manager_hygiene_guard\",\"salt\":136922,\"state\":\"IO_ERR\"}\n", 87) in
    sys_exit(2 + (w & 0))
  ) : (
    let _cr = sys_close(rfd) in
    let c0 = (saw_root == 0 || check_opt == 1) ? mh_check_tba_opt(buf) : 0 in
    let c1 = (c0 == 0 && saw_lock == 1) ? mh_check_lock_abs(lptr) : c0 in
    c1 == 0 ? (
      let w = sys_write(1, "{\"ok\":true,\"guard\":\"de3_office_manager_hygiene_guard\",\"salt\":136922,\"state\":\"PRECHECK_OK\"}\n", 91) in
      sys_exit(0 + ((w + _cr) & 0))
    ) : (
      let w = sys_write(1, "{\"ok\":false,\"guard\":\"de3_office_manager_hygiene_guard\",\"salt\":136922,\"state\":\"DRIFT\"}\n", 86) in
      sys_exit(1 + ((w + _cr) & 0))
    )
  );

/// Runs the top-level office manager root hygiene audit.
effect(mmap, openat, read, close, write, exit_group) fn mh_check_root(st:int, buf:int) -> int =
  let rptr = mh_r64(st, 0) in
  let lptr = mh_r64(st, 64) in
  let check_opt = mh_r64(st, 8) in
  let rfd = sys_openat(0 - 100, rptr, 720896, 0) in
  rfd < 0 ? (
    let w = sys_write(1, "{\"ok\":false,\"guard\":\"de3_office_manager_hygiene_guard\",\"salt\":136922,\"state\":\"IO_ERR\"}\n", 87) in
    sys_exit(2 + (w & 0))
  ) : (
    let c0 = mh_check_std_fd(rfd, buf) in
    let c1 = c0 == 0 ? mh_check_comm_fd(rfd, buf) : c0 in
    let c2 = c1 == 0 ? mh_check_latest_json(rfd, buf) : c1 in
    let _cd = sys_close(rfd) in
    let c3 = c2 == 0 ? mh_check_lock_abs(lptr) : c2 in
    let c_all = (c3 == 0 && check_opt == 1) ? mh_check_opt_py(buf) : c3 in
    c_all == 0 ? (
      let w = sys_write(1, "{\"ok\":true,\"guard\":\"de3_office_manager_hygiene_guard\",\"salt\":136922,\"state\":\"PRECHECK_OK\"}\n", 91) in
      sys_exit(0 + ((w + _cd) & 0))
    ) : (
      let w = sys_write(1, "{\"ok\":false,\"guard\":\"de3_office_manager_hygiene_guard\",\"salt\":136922,\"state\":\"DRIFT\"}\n", 86) in
      sys_exit(1 + ((w + _cd) & 0))
    )
  );

/// Runs the built-in office manager hygiene guard self-tests.
effect(mmap, write, exit_group) fn mh_selftest(buf:int) -> int =
  let _0 = mh_sb(buf, 0, 32) in
  let _1 = mh_sb(buf, 1, 9) in
  let _2 = mh_sb(buf, 2, 123) in
  let ok_ws = mh_has_nonws(buf, 3 + ((_0 + _1 + _2) & 0)) in
  let ok_obj = mh_is_json_obj(buf, 3) in
  let _3 = mh_sb(buf, 0, 32) in
  let _4 = mh_sb(buf, 1, 10) in
  let bad_ws = mh_has_nonws(buf, 2 + ((_3 + _4) & 0)) in
  let _5 = mh_sb(buf, 0, 91) in
  let bad_obj = mh_is_json_obj(buf, 1 + (_5 & 0)) in
  let lk_ok = mh_lock_rc_ok(3) + mh_lock_rc_ok(0 - 2) in
  let lk_bad = mh_lock_rc_ok(0 - 40) + mh_lock_rc_ok(0 - 13) in
  let _s0 = mh_sb(buf, 0, 83) + mh_sb(buf, 1, 81) + mh_sb(buf, 2, 76) + mh_sb(buf, 3, 105) in
  let _s1 = mh_sb(buf, 4, 116) + mh_sb(buf, 5, 101) + mh_sb(buf, 6, 32) + mh_sb(buf, 7, 102) in
  let _s2 = mh_sb(buf, 8, 111) + mh_sb(buf, 9, 114) + mh_sb(buf, 10, 109) + mh_sb(buf, 11, 97) in
  let _s3 = mh_sb(buf, 12, 116) + mh_sb(buf, 13, 32) + mh_sb(buf, 14, 51) + mh_sb(buf, 15, 0) in
  let sq_ok = mh_is_sqlite_hdr(buf, 16 + ((_s0 + _s1 + _s2 + _s3) & 0)) in
  let _s4 = mh_sb(buf, 14, 52) in
  let sq_bad = mh_is_sqlite_hdr(buf, 16 + (_s4 & 0)) in
  (ok_ws == 1 && ok_obj == 1 && bad_ws == 0 && bad_obj == 0 && lk_ok == 2 && lk_bad == 0 && sq_ok == 1 && sq_bad == 0) ? (
    let w = sys_write(1, "{\"ok\":true,\"guard\":\"de3_office_manager_hygiene_guard\",\"salt\":136922,\"selftest\":\"PASS\"}\n", 87) in
    sys_exit(0 + (w & 0))
  ) : (
    let w = sys_write(1, "{\"ok\":false,\"guard\":\"de3_office_manager_hygiene_guard\",\"salt\":136922,\"selftest\":\"FAIL\"}\n", 88) in
    sys_exit(1 + (w & 0))
  );

/// Parses one command-line argument into runtime guard options.
effect(mmap) fn mh_parse_step(acc:int, _k:int, st:int) -> int =
  let idx = mh_r64(st, 16) in
  let argc = mh_r64(st, 24) in
  let err = mh_r64(st, 56) in
  (err != 0 || idx >= argc) ? acc : (
    let arg = cli_argv_ptr(idx) in
    mh_is_dry_run(arg) == 1 ? (
      let _i = mh_w64(st, 16, idx + 1) in acc + (_i & 0)
    ) : mh_is_skill_maint(arg) == 1 ? (
      let _m = mh_w64(st, 80, 1) in let _i = mh_w64(st, 16, idx + 1) in acc + ((_m + _i) & 0)
    ) : mh_is_gc_promo(arg) == 1 ? (
      let _m = mh_w64(st, 88, 1) in let _i = mh_w64(st, 16, idx + 1) in acc + ((_m + _i) & 0)
    ) : mh_is_gc_desktop(arg) == 1 ? (
      let _m = mh_w64(st, 104, 1) in let _i = mh_w64(st, 16, idx + 1) in acc + ((_m + _i) & 0)
    ) : mh_is_gc_root_hyg(arg) == 1 ? (
      let _m = mh_w64(st, 112, 1) in let _i = mh_w64(st, 16, idx + 1) in acc + ((_m + _i) & 0)
    ) : mh_is_gc_rec(arg) == 1 ? (
      let _m = mh_w64(st, 120, 1) in let _i = mh_w64(st, 16, idx + 1) in acc + ((_m + _i) & 0)
    ) : mh_is_gc_rec_full(arg) == 1 ? (
      let _m = mh_w64(st, 128, 1) in let _i = mh_w64(st, 16, idx + 1) in acc + ((_m + _i) & 0)
    ) : mh_is_gc_rd(arg) == 1 ? (
      let _m = mh_w64(st, 144, 1) in let _i = mh_w64(st, 16, idx + 1) in acc + ((_m + _i) & 0)
    ) : mh_is_mcp_ab(arg) == 1 ? (
      let _m = mh_w64(st, 152, 1) in let _i = mh_w64(st, 16, idx + 1) in acc + ((_m + _i) & 0)
    ) : mh_is_lrs(arg) == 1 ? (
      let _m = mh_w64(st, 168, 1) in let _i = mh_w64(st, 16, idx + 1) in acc + ((_m + _i) & 0)
    ) : mh_is_mm(arg) == 1 ? (
      let _m = mh_w64(st, 184, 1) in let _i = mh_w64(st, 16, idx + 1) in acc + ((_m + _i) & 0)
    ) : mh_is_mrp(arg) == 1 ? (
      let _m = mh_w64(st, 200, 1) in let _i = mh_w64(st, 16, idx + 1) in acc + ((_m + _i) & 0)
    ) : mh_is_msi(arg) == 1 ? (
      let _m = mh_w64(st, 216, 1) in let _i = mh_w64(st, 16, idx + 1) in acc + ((_m + _i) & 0)
    ) : mh_is_oke(arg) == 1 ? (
      let _m = mh_w64(st, 232, 1) in let _i = mh_w64(st, 16, idx + 1) in acc + ((_m + _i) & 0)
    ) : mh_is_tsa(arg) == 1 ? (
      let _m = mh_w64(st, 240, 1) in let _i = mh_w64(st, 16, idx + 1) in acc + ((_m + _i) & 0)
    ) : mh_is_tdd(arg) == 1 ? (
      let _m = mh_w64(st, 256, 1) in let _i = mh_w64(st, 16, idx + 1) in acc + ((_m + _i) & 0)
    ) : mh_is_vrnd(arg) == 1 ? (
      let _m = mh_w64(st, 272, 1) in let _i = mh_w64(st, 16, idx + 1) in acc + ((_m + _i) & 0)
    ) : mh_is_tva(arg) == 1 ? (
      let _m = mh_w64(st, 384, 1) in let _i = mh_w64(st, 16, idx + 1) in acc + ((_m + _i) & 0)
    ) : mh_is_tba(arg) == 1 ? (
      let _m = mh_w64(st, 480, 1) in let _i = mh_w64(st, 16, idx + 1) in acc + ((_m + _i) & 0)
    ) : mh_is_req_opt(arg) == 1 ? (
      let _s = mh_w64(st, 40, 1) in let _c = mh_w64(st, 8, 1) in let _i = mh_w64(st, 16, idx + 1) in acc + ((_s + _c + _i) & 0)
    ) : mh_is_skip_opt(arg) == 1 ? (
      let _s = mh_w64(st, 48, 1) in let _c = mh_w64(st, 8, 0) in let _i = mh_w64(st, 16, idx + 1) in acc + ((_s + _c + _i) & 0)
    ) : mh_is_root(arg) == 1 ? (
      (idx + 1 >= argc || mh_r64(st, 32) == 1) ? (let _e = mh_w64(st, 56, 1) in acc + (_e & 0)) : (
        let _r = mh_w64(st, 0, cli_argv_ptr(idx + 1)) in let _sr = mh_w64(st, 32, 1) in let _i = mh_w64(st, 16, idx + 2) in acc + ((_r + _sr + _i) & 0)
      )
    ) : mh_is_lock(arg) == 1 ? (
      (idx + 1 >= argc || mh_r64(st, 72) == 1) ? (let _e = mh_w64(st, 56, 1) in acc + (_e & 0)) : (
        let _l = mh_w64(st, 64, cli_argv_ptr(idx + 1)) in let _sl = mh_w64(st, 72, 1) in let _i = mh_w64(st, 16, idx + 2) in acc + ((_l + _sl + _i) & 0)
      )
    ) : (let _e = mh_w64(st, 56, 1) in acc + (_e & 0))
  );

/// Entry point for de3_office_manager_hygiene_guard CLI.
effect(mmap, fs_ro, openat, read, write, close, exit_group) fn main() -> int =
  let mem = sys_mmap_rw(32768) in
  mem <= 0 ? sys_exit(2) :
  let st = mem in
  let defroot = mem + 2048 in
  let deflock = mem + 2560 in
  let gcroot = mem + 3072 in
  let recroot = mem + 3584 in
  let tddroot = mem + 288 in
  let tsaroot = mem + 512 in
  let msiroot = mem + 768 in
  let mrproot = mem + 1024 in
  let mmroot = mem + 1280 in
  let lrsroot = mem + 1536 in
  let vrndroot = mem + 1792 in
  let tvaroot = mem + 400 in
  let tbaroot = mem + 600 in
  let abroot = mem + 3840 in
  let buf = mem + 4096 in
  let _fr = mh_fill_def_root(defroot) in
  let _fl = mh_fill_def_lock(deflock) in
  let _fg = mh_fill_gc_root(gcroot) in
  let _frr = mh_fill_gc_rec_root(recroot) in
  let _fab = mh_fill_ab_root(abroot) in
  let _flrs = mh_fill_lrs_root(lrsroot) in
  let _fmm = mh_fill_mm_root(mmroot) in
  let _fmrp = mh_fill_mrp_root(mrproot) in
  let _fmsi = mh_fill_msi_root(msiroot) in
  let _ftsa = mh_fill_tsa_root(tsaroot) in
  let _ftdd = mh_fill_tdd_root(tddroot) in
  let _fvrnd = mh_fill_vrnd_root(vrndroot) in
  let _ftva = mh_fill_tva_root(tvaroot) in
  let _ftba = mh_fill_tba_root(tbaroot) in
  let _0 = mh_w64(st, 0, defroot) in
  let _1 = mh_w64(st, 8, 1) in
  let _2 = mh_w64(st, 16, 1) in
  let argc = cli_argc() in
  let _3 = mh_w64(st, 24, argc) in
  let _4 = mh_w64(st, 32, 0) in
  let _5 = mh_w64(st, 40, 0) in
  let _6 = mh_w64(st, 48, 0) in
  let _7 = mh_w64(st, 56, 0) in
  let _8 = mh_w64(st, 64, deflock) in
  let _9 = mh_w64(st, 72, 0) in
  let _10 = mh_w64(st, 80, 0) in
  let _11 = mh_w64(st, 88, 0) in
  let _12 = mh_w64(st, 96, gcroot) in
  let _13 = mh_w64(st, 104, 0) in
  let _14 = mh_w64(st, 112, 0) in
  let _15 = mh_w64(st, 120, 0) in
  let _16 = mh_w64(st, 128, 0) in
  let _17 = mh_w64(st, 136, recroot) in
  let _18 = mh_w64(st, 144, 0) in
  let _19 = mh_w64(st, 152, 0) in
  let _20 = mh_w64(st, 160, abroot) in
  let _21 = mh_w64(st, 168, 0) in
  let _22 = mh_w64(st, 176, lrsroot) in
  let _23 = mh_w64(st, 184, 0) in
  let _24 = mh_w64(st, 192, mmroot) in
  let _25 = mh_w64(st, 200, 0) in
  let _26 = mh_w64(st, 208, mrproot) in
  let _27 = mh_w64(st, 216, 0) in
  let _28 = mh_w64(st, 224, msiroot) in
  let _29 = mh_w64(st, 232, 0) in
  let _30 = mh_w64(st, 240, 0) in
  let _31 = mh_w64(st, 248, tsaroot) in
  let _32 = mh_w64(st, 256, 0) in
  let _33 = mh_w64(st, 264, tddroot) in
  let _34 = mh_w64(st, 272, 0) in
  let _35 = mh_w64(st, 280, vrndroot) in
  let _36 = mh_w64(st, 384, 0) in
  let _37 = mh_w64(st, 392, tvaroot) in
  let _38 = mh_w64(st, 480, 0) in
  let _39 = mh_w64(st, 488, tbaroot) in
  (argc == 2 && mh_is_selftest(cli_argv_ptr(1)) == 1) ? mh_selftest(buf) : (
    let _p = iterate(mh_parse_step, 16, 0 + ((_fr+_fl+_fg+_frr+_fab+_flrs+_fmm+_fmrp+_fmsi+_ftsa+_ftdd+_fvrnd+_ftva+_ftba+_0+_1+_2+_3+_4+_5+_6+_7+_8+_9+_10+_11+_12+_13+_14+_15+_16+_17+_18+_19+_20+_21+_22+_23+_24+_25+_26+_27+_28+_29+_30+_31+_32+_33+_34+_35+_36+_37+_38+_39) & 0), st) in
    let sm = mh_r64(st, 80) in
    let gc = mh_r64(st, 88) in
    let gd = mh_r64(st, 104) in
    let gr = mh_r64(st, 112) in
    let r1 = mh_r64(st, 120) in
    let r2 = mh_r64(st, 128) in
    let rd = mh_r64(st, 144) in
    let ab = mh_r64(st, 152) in
    let lrs = mh_r64(st, 168) in
    let mm = mh_r64(st, 184) in
    let mrp = mh_r64(st, 200) in
    let msi = mh_r64(st, 216) in
    let oke = mh_r64(st, 232) in
    let tsa = mh_r64(st, 240) in
    let tdd = mh_r64(st, 256) in
    let vrnd = mh_r64(st, 272) in
    let tva = mh_r64(st, 384) in
    let tba = mh_r64(st, 480) in
    (mh_r64(st, 56) != 0 || (mh_r64(st, 40) == 1 && mh_r64(st, 48) == 1) || ((sm + gc + gd + gr + r1 + r2 + rd + ab + lrs + mm + mrp + msi + oke + tsa + tdd + vrnd + tva + tba) > 1)) ? mh_args_err() : (
      tba == 1 ? (mh_check_tba(st, buf) + (_p & 0)) : (
      tva == 1 ? (mh_check_tva(st, buf) + (_p & 0)) : (
      vrnd == 1 ? (mh_check_vrnd(st, buf) + (_p & 0)) : (
      tdd == 1 ? (mh_check_tdd(st, buf) + (_p & 0)) : (
      tsa == 1 ? (mh_check_tsa(st, buf) + (_p & 0)) : (
      oke == 1 ? (mh_check_oke(st, buf) + (_p & 0)) : (
      msi == 1 ? (mh_check_msi(st, buf) + (_p & 0)) : (
      mrp == 1 ? (mh_check_mrp(st, buf) + (_p & 0)) : (
      mm == 1 ? (mh_check_mm(st, buf) + (_p & 0)) : (
      lrs == 1 ? (mh_check_lrs(st, buf) + (_p & 0)) : (
      ab == 1 ? (mh_check_mcp_ab(st) + (_p & 0)) : (
        rd == 1 ? (mh_check_gc_rd(st, buf) + (_p & 0)) : (
          (r1 == 1 || r2 == 1) ? (mh_check_gc_rec(st, buf) + (_p & 0)) : (
        gr == 1 ? (mh_check_gc_root_hyg(st, buf) + (_p & 0)) : (
          gd == 1 ? (mh_check_gc_desktop(st, buf) + (_p & 0)) : (
            gc == 1 ? (mh_check_gc_promo(st, buf) + (_p & 0)) : (
              sm == 1 ? (mh_check_skills(st, buf) + (_p & 0)) : (mh_check_root(st, buf) + (_p & 0))
            )
              )
            )
          )
        )
      )
      )
      )
      )
      )
      )
      )
      )
      )
      )
      )
    )
  );
