.section .note.GNU-stack,"",@progbits

.text
.global _start

# gs_native_proof.s
# Zero-libc x86-64 port of proof-plan role/separation metadata from src/native-proof.mjs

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
    mov %r15, %rdi; lea s_id(%rip), %rsi; call gs_cstr_eq; test %rax, %rax; jnz .cmd_id
    mov %r15, %rdi; lea s_role(%rip), %rsi; call gs_cstr_eq; test %rax, %rax; jnz .cmd_role
    mov %r15, %rdi; lea s_dom(%rip), %rsi; call gs_cstr_eq; test %rax, %rax; jnz .cmd_dom
    mov $2, %edi; lea s_unknown(%rip), %rsi; call write_cstr; jmp exit_fail

.cmd_info: mov $1, %edi; lea s_info_out(%rip), %rsi; call write_cstr; jmp exit_ok
.cmd_id:   mov $1, %edi; lea s_id_out(%rip), %rsi; call write_cstr; jmp exit_ok
.cmd_dom:  mov $1, %edi; lea s_dom_out(%rip), %rsi; call write_cstr; jmp exit_ok

# check-role <execution|ensures|proof|requires> -> 1 if valid verifier role, else 0
.cmd_role:
    cmp $3, %r13; jne exit_fail
    mov 16(%r14), %r12
    mov %r12, %rdi; lea s_exec(%rip), %rsi; call gs_cstr_eq; test %rax, %rax; jnz .r_1
    mov %r12, %rdi; lea s_ens(%rip), %rsi; call gs_cstr_eq; test %rax, %rax; jnz .r_1
    mov %r12, %rdi; lea s_prf(%rip), %rsi; call gs_cstr_eq; test %rax, %rax; jnz .r_1
    mov %r12, %rdi; lea s_req(%rip), %rsi; call gs_cstr_eq; test %rax, %rax; jnz .r_1
    mov $1, %edi; lea s_0(%rip), %rsi; call write_cstr; jmp exit_ok
.r_1:
    mov $1, %edi; lea s_1(%rip), %rsi; call write_cstr; jmp exit_ok

.section .rodata
s_info:     .asciz "info"
s_help:     .asciz "--help"
s_id:       .asciz "identity"
s_role:     .asciz "check-role"
s_dom:      .asciz "domains"
s_exec:     .asciz "execution"
s_ens:      .asciz "ensures"
s_prf:      .asciz "proof"
s_req:      .asciz "requires"
s_0:        .asciz "0\n"
s_1:        .asciz "1\n"
s_id_out:   .asciz "proof_identity_distinct_from_source=true exclude_dep_postconditions=true\n"
s_dom_out:  .asciz "linear polynomial recurrence sequence text\n"
s_info_out: .asciz "gs_native_proof cmds=info,identity,check-role,domains\n"
s_unknown:  .asciz "error: unknown command\n"
