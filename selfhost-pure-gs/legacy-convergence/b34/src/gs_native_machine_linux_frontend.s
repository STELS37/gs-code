.section .note.GNU-stack,"",@progbits

.text
.global _start

# gs_native_machine_linux_frontend.s
# Zero-libc x86-64 port of mode flags & isolation guard from src/native-machine-linux-frontend.mjs

write_cstr:
    push %rbx
    push %r12
    mov %edi, %ebx
    mov %rsi, %r12
    mov %r12, %rdi
    call gs_cstr_len
    mov %ebx, %edi
    mov %r12, %rsi
    mov %rax, %rdx
    call gs_sys_write_all
    pop %r12
    pop %rbx
    ret

str_eq:
    jmp gs_cstr_eq

_start:
    mov (%rsp), %r13            # argc
    lea 8(%rsp), %r14           # argv

    cmp $2, %r13
    jl .cmd_info

    mov 8(%r14), %r15           # argv[1]

    mov %r15, %rdi
    lea s_info(%rip), %rsi
    call str_eq
    test %rax, %rax
    jnz .cmd_info

    mov %r15, %rdi
    lea s_help(%rip), %rsi
    call str_eq
    test %rax, %rax
    jnz .cmd_info

    mov %r15, %rdi
    lea s_header_bytes(%rip), %rsi
    call str_eq
    test %rax, %rax
    jnz .cmd_header_bytes

    mov %r15, %rdi
    lea s_mode_flags(%rip), %rsi
    call str_eq
    test %rax, %rax
    jnz .cmd_mode_flags

    mov %r15, %rdi
    lea s_check_isolate(%rip), %rsi
    call str_eq
    test %rax, %rax
    jnz .cmd_check_isolate

    mov $2, %edi
    lea err_unknown_cmd(%rip), %rsi
    call write_cstr
    mov $2, %edi
    call gs_sys_exit_group

.cmd_info:
    mov $1, %edi
    lea out_info(%rip), %rsi
    call write_cstr
    xor %edi, %edi
    call gs_sys_exit_group

.cmd_header_bytes:
    mov $1, %edi
    lea out_32(%rip), %rsi
    call write_cstr
    xor %edi, %edi
    call gs_sys_exit_group

.cmd_mode_flags:
    cmp $3, %r13
    jl .err_missing
    mov 16(%r14), %r15

    mov %r15, %rdi
    lea m_expr(%rip), %rsi
    call str_eq
    test %rax, %rax
    jnz .mf_expr

    mov %r15, %rdi
    lea m_mod(%rip), %rsi
    call str_eq
    test %rax, %rax
    jnz .mf_mod

    mov %r15, %rdi
    lea m_comp(%rip), %rsi
    call str_eq
    test %rax, %rax
    jnz .mf_comp

    mov %r15, %rdi
    lea m_obs(%rip), %rsi
    call str_eq
    test %rax, %rax
    jnz .mf_obs

    mov %r15, %rdi
    lea m_reg(%rip), %rsi
    call str_eq
    test %rax, %rax
    jnz .mf_reg

    mov %r15, %rdi
    lea m_uni(%rip), %rsi
    call str_eq
    test %rax, %rax
    jnz .mf_uni

    mov %r15, %rdi
    lea m_cmd(%rip), %rsi
    call str_eq
    test %rax, %rax
    jnz .mf_cmd

    mov $2, %edi
    lea err_unknown_mode(%rip), %rsi
    call write_cstr
    mov $1, %edi
    call gs_sys_exit_group

.mf_expr:
    lea out_mf_expr(%rip), %rsi
    jmp .mf_print
.mf_mod:
    lea out_mf_mod(%rip), %rsi
    jmp .mf_print
.mf_comp:
    lea out_mf_comp(%rip), %rsi
    jmp .mf_print
.mf_obs:
    lea out_mf_obs(%rip), %rsi
    jmp .mf_print
.mf_reg:
    lea out_mf_reg(%rip), %rsi
    jmp .mf_print
.mf_uni:
    lea out_mf_uni(%rip), %rsi
    jmp .mf_print
.mf_cmd:
    lea out_mf_cmd(%rip), %rsi
.mf_print:
    mov $1, %edi
    call write_cstr
    xor %edi, %edi
    call gs_sys_exit_group

.cmd_check_isolate:
    cmp $4, %r13
    jl .err_missing
    mov 16(%r14), %rdi          # mode
    lea m_cmd(%rip), %rsi
    call str_eq
    test %rax, %rax
    jz .ci_ok
    mov 24(%r14), %rdi          # isolate
    lea s_true(%rip), %rsi
    call str_eq
    test %rax, %rax
    jz .ci_ok
    mov $2, %edi
    lea err_cmd_isolate(%rip), %rsi
    call write_cstr
    mov $1, %edi
    call gs_sys_exit_group
.ci_ok:
    mov $1, %edi
    lea out_ok(%rip), %rsi
    call write_cstr
    xor %edi, %edi
    call gs_sys_exit_group

.err_missing:
    mov $2, %edi
    lea err_missing(%rip), %rsi
    call write_cstr
    mov $2, %edi
    call gs_sys_exit_group

.section .rodata
s_info:          .asciz "info"
s_help:          .asciz "--help"
s_header_bytes:  .asciz "header-bytes"
s_mode_flags:    .asciz "mode-flags"
s_check_isolate: .asciz "check-isolate"
s_true:          .asciz "true"

m_expr: .asciz "expression"
m_mod:  .asciz "module"
m_comp: .asciz "compiler"
m_obs:  .asciz "compiler-observe"
m_reg:  .asciz "compiler-region"
m_uni:  .asciz "compiler-unified"
m_cmd:  .asciz "compiler-command"

out_info:    .asciz "{\"module\":\"native-machine-linux-frontend\",\"headerBytes\":32,\"modes\":7}\n"
out_32:      .asciz "32\n"
out_ok:      .asciz "ok\n"
out_mf_expr: .asciz "{\"commandMode\":false,\"unifiedMode\":false,\"observeMode\":false,\"regionMode\":false,\"compilerMode\":false,\"moduleMode\":false}\n"
out_mf_mod:  .asciz "{\"commandMode\":false,\"unifiedMode\":false,\"observeMode\":false,\"regionMode\":false,\"compilerMode\":false,\"moduleMode\":true}\n"
out_mf_comp: .asciz "{\"commandMode\":false,\"unifiedMode\":false,\"observeMode\":false,\"regionMode\":false,\"compilerMode\":true,\"moduleMode\":true}\n"
out_mf_obs:  .asciz "{\"commandMode\":false,\"unifiedMode\":false,\"observeMode\":true,\"regionMode\":false,\"compilerMode\":true,\"moduleMode\":true}\n"
out_mf_reg:  .asciz "{\"commandMode\":false,\"unifiedMode\":false,\"observeMode\":false,\"regionMode\":true,\"compilerMode\":true,\"moduleMode\":true}\n"
out_mf_uni:  .asciz "{\"commandMode\":false,\"unifiedMode\":true,\"observeMode\":true,\"regionMode\":false,\"compilerMode\":true,\"moduleMode\":true}\n"
out_mf_cmd:  .asciz "{\"commandMode\":true,\"unifiedMode\":true,\"observeMode\":true,\"regionMode\":false,\"compilerMode\":true,\"moduleMode\":true}\n"

err_cmd_isolate:  .asciz "GS command frontend uses the native file I/O boundary\n"
err_unknown_mode: .asciz "unknown frontend mode\n"
err_missing:      .asciz "missing argument\n"
err_unknown_cmd:  .asciz "unknown command\n"
