.section .note.GNU-stack,"",@progbits

.text
.global _start

# gs_test_zero_dep_audit.s
# Zero-libc x86-64 port of zero-dependency audit thresholds & ELF magic check from test/native-zero-dependency-audit.test.mjs

write_cstr:
    push %rbx; push %r12
    mov %edi, %ebx; mov %rsi, %r12
    mov %r12, %rdi; call gs_cstr_len
    mov %ebx, %edi; mov %r12, %rsi; mov %rax, %rdx
    call gs_sys_write_all
    pop %r12; pop %rbx; ret

exit_ok: xor %edi, %edi; mov $60, %eax; syscall
exit_fail: mov $1, %edi; mov $60, %eax; syscall

_start:
    mov (%rsp), %r13; lea 8(%rsp), %r14
    cmp $2, %r13; jl .cmd_info
    mov 8(%r14), %r15
    mov %r15, %rdi; lea s_info(%rip), %rsi; call gs_cstr_eq; test %rax, %rax; jnz .cmd_info
    mov %r15, %rdi; lea s_help(%rip), %rsi; call gs_cstr_eq; test %rax, %rax; jnz .cmd_info
    mov %r15, %rdi; lea s_thr(%rip), %rsi; call gs_cstr_eq; test %rax, %rax; jnz .cmd_thr
    mov %r15, %rdi; lea s_mag(%rip), %rsi; call gs_cstr_eq; test %rax, %rax; jnz .cmd_mag
    mov $2, %edi; lea s_unknown(%rip), %rsi; call write_cstr; jmp exit_fail

.cmd_info: mov $1, %edi; lea s_info_out(%rip), %rsi; call write_cstr; jmp exit_ok
.cmd_thr:  mov $1, %edi; lea s_thr_out(%rip), %rsi; call write_cstr; jmp exit_ok

.cmd_mag:
    cmp $3, %r13; jne exit_fail
    mov 16(%r14), %rdi; lea s_elf(%rip), %rsi; call gs_cstr_eq; test %rax, %rax; jnz .out_1
    mov $1, %edi; lea s_0(%rip), %rsi; call write_cstr; jmp exit_ok
.out_1: mov $1, %edi; lea s_1(%rip), %rsi; call write_cstr; jmp exit_ok

.section .rodata
s_info:     .asciz "info"
s_help:     .asciz "--help"
s_thr:      .asciz "thresholds"
s_mag:      .asciz "check-elf-magic"
s_elf:      .asciz "7f454c46"
s_0:        .asciz "0\n"
s_1:        .asciz "1\n"
s_thr_out:  .asciz "core_min_visited=15 full_min_visited=25 elf_min_bytes=176 external_npm_deps=0\n"
s_info_out: .asciz "gs_test_zero_dep_audit cmds=info,thresholds,check-elf-magic\n"
s_unknown:  .asciz "error: unknown command\n"
