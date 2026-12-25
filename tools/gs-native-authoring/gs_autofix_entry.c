#include "../common/gs_tool_rt.h"

static uint8_t g_out[65536];

int main_entry(int argc, char **argv) {
  char tool_dir[512], tools_dir[512], root_dir[512];
  char core_dir[512], auth_core[512], wp_core[512], kernel_elf[512];
  if (!gs_self_dir(tool_dir, sizeof(tool_dir)) ||
      !gs_parent_dir(tools_dir, sizeof(tools_dir), tool_dir) ||
      !gs_parent_dir(root_dir, sizeof(root_dir), tools_dir) ||
      !gs_path_join(core_dir, sizeof(core_dir), root_dir, "selfhost-pure-gs/gates/native-authoring-kernel-v2") ||
      !gs_path_join(auth_core, sizeof(auth_core), core_dir, "gs_native_authoring_core.elf") ||
      !gs_path_join(wp_core, sizeof(wp_core), core_dir, "gs_native_wp_repair_core.elf") ||
      !gs_path_join(kernel_elf, sizeof(kernel_elf), tool_dir, "gs_authoring_kernel.elf")) {
    gs_wstr(2, "GS_AUTOFIX=FAIL reason=path_resolve\n");
    return 1;
  }

  int json_mode = 0, det_mode = 0, repair_mode = 0, selftest_mode = 0;
  const char *max_passes = NULL;
  const char *target = NULL;
  for (int i = 1; i < argc; i++) {
    if (gs_streq(argv[i], "--json")) json_mode = 1;
    else if (gs_streq(argv[i], "--deterministic")) det_mode = 1;
    else if (gs_streq(argv[i], "--repair")) repair_mode = 1;
    else if (gs_streq(argv[i], "--selftest")) selftest_mode = 1;
    else if (gs_streq(argv[i], "--max-passes") && i + 1 < argc) max_passes = argv[++i];
    else if (gs_streq(argv[i], "-h") || gs_streq(argv[i], "--help")) {
      gs_wstr(1, "Usage: gs_autofix_entry.elf [--json] [--repair] [--deterministic] [--max-passes N] [--selftest] <file.gs>\n");
      return 0;
    } else if (argv[i][0] == '-' && argv[i][1] != '\0') {
      gs_wstr(2, "GS_AUTOFIX=FAIL unknown_arg=");
      gs_wstr(2, argv[i]);
      gs_wstr(2, "\n");
      return 2;
    } else {
      target = argv[i];
    }
  }

  if (selftest_mode) {
    uint64_t ksz = 0;
    if (!gs_file_size_nofollow(kernel_elf, &ksz) || ksz == 0) {
      gs_wstr(2, "GS_AUTOFIX_ENTRY_SELFTEST=FAIL reason=missing_kernel\n");
      return 1;
    }
    char *av_auth[] = { auth_core, (char *)"--selftest", NULL };
    char *av_wp[] = { wp_core, (char *)"--selftest", NULL };
    size_t olen = 0;
    int r1 = gs_run_child(auth_core, av_auth, NULL, 0, g_out, sizeof(g_out), &olen, NULL, NULL);
    int r2 = gs_run_child(wp_core, av_wp, NULL, 0, g_out, sizeof(g_out), &olen, NULL, NULL);
    if (r1 != 0 || r2 != 0) {
      gs_wstr(2, "GS_AUTOFIX_ENTRY_SELFTEST=FAIL rc_auth=");
      gs_wi64(2, r1);
      gs_wstr(2, " rc_wp=");
      gs_wi64(2, r2);
      gs_wstr(2, "\n");
      return 1;
    }
    gs_wstr(1, "GS_AUTOFIX_ENTRY_SELFTEST=PASS kernel_bytes=");
    gs_wu64(1, ksz);
    gs_wstr(1, " zero_shell=1 zero_libc=1\n");
    return 0;
  }

  if (!target) {
    gs_wstr(2, "GS_AUTOFIX=FAIL reason=missing_target\n");
    return 2;
  }

  char *nargv[16];
  int k = 0;
  const char *exe = repair_mode ? wp_core : auth_core;
  nargv[k++] = (char *)exe;
  if (repair_mode) {
    if (json_mode) nargv[k++] = (char *)"--json";
    else nargv[k++] = (char *)"--emit-source";
  } else {
    nargv[k++] = (char *)"--autofix";
    if (det_mode) nargv[k++] = (char *)"--deterministic";
    if (max_passes) {
      nargv[k++] = (char *)"--max-passes";
      nargv[k++] = (char *)max_passes;
    }
    if (json_mode) nargv[k++] = (char *)"--json";
  }
  nargv[k++] = (char *)target;
  nargv[k] = NULL;
  static char *const empty_env[] = { (char *)"PATH=", NULL };
  (void)gs_sc3(GS_SYS_EXECVE, (long)exe, (long)nargv, (long)empty_env);
  gs_wstr(2, "GS_AUTOFIX=FAIL reason=exec_core\n");
  return 127;
}

GS_DEFINE_START(main_entry)
