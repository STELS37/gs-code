.section .note.GNU-stack,"",@progbits

.text
.global _start

# gs_native_program_journal.s
# Zero-libc x86-64 port of program-journal kind & lifecycle tags from src/native-program-journal.mjs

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
    mov %r15, %rdi; lea s_kind(%rip), %rsi; call gs_cstr_eq; test %rax, %rax; jnz .cmd_kind
    mov %r15, %rdi; lea s_ids(%rip), %rsi; call gs_cstr_eq; test %rax, %rax; jnz .cmd_ids
    mov %r15, %rdi; lea s_cl(%rip), %rsi; call gs_cstr_eq; test %rax, %rax; jnz .cmd_cl
    mov $2, %edi; lea s_unknown(%rip), %rsi; call write_cstr; jmp exit_fail

.cmd_info: mov $1, %edi; lea s_info_out(%rip), %rsi; call write_cstr; jmp exit_ok
.cmd_kind: mov $1, %edi; lea s_kind_out(%rip), %rsi; call write_cstr; jmp exit_ok
.cmd_ids:  mov $1, %edi; lea s_ids_out(%rip), %rsi; call write_cstr; jmp exit_ok

# check-lifecycle <tag> -> 1 for v1/v2 goal lifecycle or journal v1, else 0
.cmd_cl:
    cmp $3, %r13; jne exit_fail
    mov 16(%r14), %r12
    mov %r12, %rdi; lea s_jv1(%rip), %rsi; call gs_cstr_eq; test %rax, %rax; jnz .cl_1
    mov %r12, %rdi; lea s_gl1(%rip), %rsi; call gs_cstr_eq; test %rax, %rax; jnz .cl_1
    mov %r12, %rdi; lea s_gl2(%rip), %rsi; call gs_cstr_eq; test %rax, %rax; jnz .cl_1
    mov $1, %edi; lea s_0(%rip), %rsi; call write_cstr; jmp exit_ok
.cl_1:
    mov $1, %edi; lea s_1(%rip), %rsi; call write_cstr; jmp exit_ok

.section .rodata
s_info:     .asciz "info"
s_help:     .asciz "--help"
s_kind:     .asciz "kind"
s_ids:      .asciz "identities"
s_cl:       .asciz "check-tag"
s_jv1:      .asciz "gs-code/native-program-journal-v1"
s_gl1:      .asciz "gs-code/native-goal-lifecycle-v1"
s_gl2:      .asciz "gs-code/native-goal-lifecycle-v2"
s_0:        .asciz "0\n"
s_1:        .asciz "1\n"
s_kind_out: .asciz "program-objects\n"
s_ids_out:  .asciz "gs-code/native-program-journal-v1 gs-code/native-goal-lifecycle-v1 gs-code/native-goal-lifecycle-v2\n"
s_info_out: .asciz "gs_native_program_journal cmds=info,kind,identities,check-tag\n"
s_unknown:  .asciz "error: unknown command\n"
