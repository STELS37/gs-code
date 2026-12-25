// GS-CODE-PORT-8-PKG-CLI-SCRIPTS-PURE-GS
// Pure-GS zero-libc contract for package.json CLI routes.
module pkg_cli_gs

const O_NOFOLLOW = 0400000
const EXIT_GROUP = 231
const ROUTE_COUNT = 8

// Routes:
// 1. test            -> zero-Node dispatcher verification/exec (gs_nr_dispatch.elf)
// 2. docs            -> examples/ scan + gs-code.json doc name validation
// 3. analyze         -> manifest/tsconfig JSON structure & key/ref analysis
// 4. impact          -> manifest + target path validation, FNV-1a hash & byte size
// 5. demo            -> wallet debit regression mutation (balance-amount -> balance+amount)
// 6. test:http       -> examples/http-wallet fixture & oracle check
// 7. bootstrap       -> selector parser + selfhost bootstrap source checks (--build)
// 8. bootstrap:check -> selector parser + selfhost bootstrap source checks (--check)
fn route_count(): i64 { return ROUTE_COUNT }
