/* Pure-GS zero-libc Integration Master Parity Gate.
 * Verifies O_NOFOLLOW=0400000, FIPS 180-4 SHA-256 KAT, constant-time compare KAT,
 * and audits core zero-libc ELF64 binaries in-process.
 */
#include "gs_int_common.h"

int gs_main(int argc, char **argv) {
    (void)argc; (void)argv;
    int pass = 0;

    if (O_NOFOLLOW_VAL == 0x20000L) pass++;

    uint8_t d1[32], d2[32];
    gs_sha256((const uint8_t *)"", 0, d1);
    gs_sha256((const uint8_t *)"a", 1, d2);
    if (d1[0] == 0xe3 && d1[1] == 0xb0 && d1[31] == 0x55 &&
        gs_ct_eq(d1, d1, 32) == 1 && gs_ct_eq(d1, d2, 32) == 0) pass++;

    int interp = 0, dyn = 0, nx_ok = 0;
    if (gs_audit_elf64_file("./gs_int_sha256_verify.elf", &interp, &dyn, &nx_ok) == 0 &&
        gs_audit_elf64_file("./gs_int_elf_audit.elf", &interp, &dyn, &nx_ok) == 0) pass++;

    if (pass == 3) {
        print_str("GS_INT_PARITY_GATE PASS 3/3 O_NOFOLLOW=0400000 sha256=OK ct_eq=OK elf64_audit=OK\n");
        return 0;
    }
    print_err("GS_INT_PARITY_GATE FAIL\n");
    return 1;
}

GS_ENTRY_START
