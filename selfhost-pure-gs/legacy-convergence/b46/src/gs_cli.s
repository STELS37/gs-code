.section .note.GNU-stack,"",@progbits

.text
.global _start

# gs_cli.s
# Zero-libc x86-64 port of migration versions & isMigrationPythonFile from src/cli.mjs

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
    mov %r15, %rdi; lea s_ver(%rip), %rsi; call gs_cstr_eq; test %rax, %rax; jnz .cmd_ver
    mov %r15, %rdi; lea s_ispy(%rip), %rsi; call gs_cstr_eq; test %rax, %rax; jnz .cmd_ispy
    mov $2, %edi; lea s_unknown(%rip), %rsi; call write_cstr; jmp exit_fail

.cmd_info: mov $1, %edi; lea s_info_out(%rip), %rsi; call write_cstr; jmp exit_ok
.cmd_ver:  mov $1, %edi; lea s_ver_out(%rip), %rsi; call write_cstr; jmp exit_ok

.cmd_ispy:
    cmp $3, %r13; jne exit_fail
    mov 16(%r14), %r12
    mov %r12, %rdi; call gs_cstr_len
    cmp $3, %rax; jl .out_0
    cmpb $'.', -3(%r12,%rax)
    jne .out_0
    cmpb $'p', -2(%r12,%rax)
    jne .out_0
    cmpb $'y', -1(%r12,%rax)
    jne .out_0
    mov $1, %edi; lea s_1(%rip), %rsi; call write_cstr; jmp exit_ok
.out_0: mov $1, %edi; lea s_0(%rip), %rsi; call write_cstr; jmp exit_ok

.section .rodata
s_info:     .asciz "info"
s_help:     .asciz "--help"
s_ver:      .asciz "versions"
s_ispy:     .asciz "is-py"
s_0:        .asciz "0\n"
s_1:        .asciz "1\n"
s_ver_out:  .asciz "python=python-closed-scalar-v2 zero_ts=typescript-zero-dep-v1 ts=typescript-pinned-module-v4\n"
s_info_out: .asciz "gs_cli cmds=info,versions,is-py\n"
s_unknown:  .asciz "error: unknown command\n"
