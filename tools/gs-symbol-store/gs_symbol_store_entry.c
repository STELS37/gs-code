#include "../common/gs_tool_rt.h"

int main_entry(int argc, char **argv) {
  char tool_dir[512];
  char core_elf[512];
  char kernel_elf[512];
  if (!gs_self_dir(tool_dir, sizeof(tool_dir)) ||
      !gs_path_join(core_elf, sizeof(core_elf), tool_dir, "gs_symbol_store_core.elf") ||
      !gs_path_join(kernel_elf, sizeof(kernel_elf), tool_dir, "gs_symbol_store_kernel.elf")) {
    gs_wstr(2, "GS_SYMBOL_STORE=FAIL reason=path_resolve\n");
    return 1;
  }

  if (argc >= 2 && gs_streq(argv[1], "--selftest")) {
    uint64_t csz = 0, ksz = 0;
    if (!gs_file_size_nofollow(core_elf, &csz) || !gs_file_size_nofollow(kernel_elf, &ksz) || csz == 0 || ksz == 0) {
      gs_wstr(2, "GS_SYMBOL_STORE_ENTRY_SELFTEST=FAIL\n");
      return 1;
    }
    gs_wstr(1, "GS_SYMBOL_STORE_ENTRY_SELFTEST=PASS core_bytes=");
    gs_wu64(1, csz);
    gs_wstr(1, " kernel_bytes=");
    gs_wu64(1, ksz);
    gs_wstr(1, " zero_shell=1 zero_libc=1\n");
    return 0;
  }

  /* Exec core directly with --kernel <kernel_elf> <args...> under empty env */
  char *nargv[64];
  int k = 0;
  nargv[k++] = core_elf;
  nargv[k++] = (char *)"--kernel";
  nargv[k++] = kernel_elf;
  for (int i = 1; i < argc && k < 63; i++) nargv[k++] = argv[i];
  nargv[k] = NULL;
  static char *const empty_env[] = { (char *)"PATH=", NULL };
  (void)gs_sc3(GS_SYS_EXECVE, (long)core_elf, (long)nargv, (long)empty_env);
  gs_wstr(2, "GS_SYMBOL_STORE=FAIL reason=exec_core\n");
  return 127;
}

GS_DEFINE_START(main_entry)
