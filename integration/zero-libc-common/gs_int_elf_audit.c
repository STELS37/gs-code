/* Pure-GS zero-libc ELF64 static/security auditor (replaces readelf subprocesses). */
#include "gs_int_common.h"

int gs_main(int argc, char **argv) {
    if (argc < 2) { print_err("ERR_ARGC\n"); return 2; }
    int pass = 0, fail = 0;
    for (int i = 1; i < argc; i++) {
        int interp = 0, dyn = 0, nx_ok = 0;
        int rc = gs_audit_elf64_file(argv[i], &interp, &dyn, &nx_ok);
        if (rc == 0) {
            print_str("ELF64_OK "); print_str(argv[i]);
            print_str(" INTERP=0 DYN=0 NX=1\n");
            pass++;
        } else {
            print_err("ELF64_FAIL "); print_err(argv[i]);
            print_err(" rc=");
            char c = (char)('0' + (rc % 10));
            (void)gs_sys_write_all(2, &c, 1);
            print_err("\n");
            fail++;
        }
    }
    if (fail == 0 && pass > 0) return 0;
    return 1;
}

GS_ENTRY_START
