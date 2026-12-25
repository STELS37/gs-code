.section .note.GNU-stack,"",@progbits

.text
.global _start

# gs_evolution.s
# Zero-libc x86-64 port of evolution schemas & researchAreas from src/evolution.mjs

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
    mov %r15, %rdi; lea s_sch(%rip), %rsi; call gs_cstr_eq; test %rax, %rax; jnz .cmd_sch
    mov %r15, %rdi; lea s_ar(%rip), %rsi; call gs_cstr_eq; test %rax, %rax; jnz .cmd_ar
    mov %r15, %rdi; lea s_ca(%rip), %rsi; call gs_cstr_eq; test %rax, %rax; jnz .cmd_ca
    mov $2, %edi; lea s_unknown(%rip), %rsi; call write_cstr; jmp exit_fail

.cmd_info: mov $1, %edi; lea s_info_out(%rip), %rsi; call write_cstr; jmp exit_ok
.cmd_sch:  mov $1, %edi; lea s_sch_out(%rip), %rsi; call write_cstr; jmp exit_ok
.cmd_ar:   mov $1, %edi; lea s_ar_out(%rip), %rsi; call write_cstr; jmp exit_ok

.cmd_ca:
    cmp $3, %r13; jne exit_fail
    mov 16(%r14), %r12
    mov %r12, %rdi; lea a_0(%rip), %rsi; call gs_cstr_eq; test %rax, %rax; jnz .out_1
    mov %r12, %rdi; lea a_1(%rip), %rsi; call gs_cstr_eq; test %rax, %rax; jnz .out_1
    mov %r12, %rdi; lea a_2(%rip), %rsi; call gs_cstr_eq; test %rax, %rax; jnz .out_1
    mov %r12, %rdi; lea a_3(%rip), %rsi; call gs_cstr_eq; test %rax, %rax; jnz .out_1
    mov %r12, %rdi; lea a_4(%rip), %rsi; call gs_cstr_eq; test %rax, %rax; jnz .out_1
    mov %r12, %rdi; lea a_5(%rip), %rsi; call gs_cstr_eq; test %rax, %rax; jnz .out_1
    mov %r12, %rdi; lea a_6(%rip), %rsi; call gs_cstr_eq; test %rax, %rax; jnz .out_1
    mov %r12, %rdi; lea a_7(%rip), %rsi; call gs_cstr_eq; test %rax, %rax; jnz .out_1
    mov %r12, %rdi; lea a_8(%rip), %rsi; call gs_cstr_eq; test %rax, %rax; jnz .out_1
    mov $1, %edi; lea s_0(%rip), %rsi; call write_cstr; jmp exit_ok
.out_1: mov $1, %edi; lea s_1(%rip), %rsi; call write_cstr; jmp exit_ok

.section .rodata
s_info:     .asciz "info"
s_help:     .asciz "--help"
s_sch:      .asciz "schemas"
s_ar:       .asciz "areas"
s_ca:       .asciz "check-area"
a_0:        .asciz "language"
a_1:        .asciz "compiler"
a_2:        .asciz "proof"
a_3:        .asciz "runtime"
a_4:        .asciz "storage"
a_5:        .asciz "agent"
a_6:        .asciz "interop"
a_7:        .asciz "ecosystem"
a_8:        .asciz "other"
s_0:        .asciz "0\n"
s_1:        .asciz "1\n"
s_sch_out:  .asciz "record=gs-code/evolution-record-v1 bundle=gs-code/evolution-bundle-v1\n"
s_ar_out:   .asciz "language compiler proof runtime storage agent interop ecosystem other\n"
s_info_out: .asciz "gs_evolution cmds=info,schemas,areas,check-area\n"
s_unknown:  .asciz "error: unknown command\n"
