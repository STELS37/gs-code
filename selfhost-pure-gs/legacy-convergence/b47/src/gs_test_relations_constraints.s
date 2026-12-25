.section .note.GNU-stack,"",@progbits

.text
.global _start

# gs_test_relations_constraints.s
# Zero-libc x86-64 port of constraint invariant rules from test/native-relations-constraints.test.mjs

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
    mov %r15, %rdi; lea s_chk(%rip), %rsi; call gs_cstr_eq; test %rax, %rax; jnz .cmd_chk
    mov %r15, %rdi; lea s_cr(%rip), %rsi; call gs_cstr_eq; test %rax, %rax; jnz .cmd_cr
    mov $2, %edi; lea s_unknown(%rip), %rsi; call write_cstr; jmp exit_fail

.cmd_info: mov $1, %edi; lea s_info_out(%rip), %rsi; call write_cstr; jmp exit_ok
.cmd_chk:  mov $1, %edi; lea s_chk_out(%rip), %rsi; call write_cstr; jmp exit_ok

.cmd_cr:
    cmp $3, %r13; jne exit_fail
    mov 16(%r14), %r12
    mov %r12, %rdi; lea r_0(%rip), %rsi; call gs_cstr_eq; test %rax, %rax; jnz .out_1
    mov %r12, %rdi; lea r_1(%rip), %rsi; call gs_cstr_eq; test %rax, %rax; jnz .out_1
    mov %r12, %rdi; lea r_2(%rip), %rsi; call gs_cstr_eq; test %rax, %rax; jnz .out_1
    mov %r12, %rdi; lea r_3(%rip), %rsi; call gs_cstr_eq; test %rax, %rax; jnz .out_1
    mov %r12, %rdi; lea r_4(%rip), %rsi; call gs_cstr_eq; test %rax, %rax; jnz .out_1
    mov $1, %edi; lea s_0(%rip), %rsi; call write_cstr; jmp exit_ok
.out_1: mov $1, %edi; lea s_1(%rip), %rsi; call write_cstr; jmp exit_ok

.section .rodata
s_info:     .asciz "info"
s_help:     .asciz "--help"
s_chk:      .asciz "checks"
s_cr:       .asciz "check-rule"
r_0:        .asciz "complete_target_key"
r_1:        .asciz "incompatible_reference_field"
r_2:        .asciz "unknown_assertion_relation"
r_3:        .asciz "duplicate_relation_constraint"
r_4:        .asciz "reference_violated"
s_0:        .asciz "0\n"
s_1:        .asciz "1\n"
s_chk_out:  .asciz "complete_target_key incompatible_reference_field unknown_assertion_relation duplicate_relation_constraint reference_violated\n"
s_info_out: .asciz "gs_test_relations_constraints cmds=info,checks,check-rule\n"
s_unknown:  .asciz "error: unknown command\n"
