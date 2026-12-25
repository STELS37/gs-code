.section .note.GNU-stack,"",@progbits

.text
.global _start

# gs_graph.s
# Zero-libc x86-64 port of provider & API metadata from src/graph.mjs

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
    mov %r15, %rdi; lea s_prov(%rip), %rsi; call gs_cstr_eq; test %rax, %rax; jnz .cmd_prov
    mov %r15, %rdi; lea s_cp(%rip), %rsi; call gs_cstr_eq; test %rax, %rax; jnz .cmd_cp
    mov %r15, %rdi; lea s_api(%rip), %rsi; call gs_cstr_eq; test %rax, %rax; jnz .cmd_api
    mov $2, %edi; lea s_unknown(%rip), %rsi; call write_cstr; jmp exit_fail

.cmd_info: mov $1, %edi; lea s_info_out(%rip), %rsi; call write_cstr; jmp exit_ok
.cmd_prov: mov $1, %edi; lea s_prov_out(%rip), %rsi; call write_cstr; jmp exit_ok
.cmd_api:  mov $1, %edi; lea s_api_out(%rip), %rsi; call write_cstr; jmp exit_ok

.cmd_cp:
    cmp $3, %r13; jne exit_fail
    mov 16(%r14), %r12
    mov %r12, %rdi; lea s_ts(%rip), %rsi; call gs_cstr_eq; test %rax, %rax; jnz .out_1
    mov %r12, %rdi; lea s_py(%rip), %rsi; call gs_cstr_eq; test %rax, %rax; jnz .out_1
    mov $1, %edi; lea s_0(%rip), %rsi; call write_cstr; jmp exit_ok
.out_1: mov $1, %edi; lea s_1(%rip), %rsi; call write_cstr; jmp exit_ok

.section .rodata
s_info:     .asciz "info"
s_help:     .asciz "--help"
s_prov:     .asciz "providers"
s_cp:       .asciz "check-provider"
s_api:      .asciz "api"
s_ts:       .asciz "typescript"
s_py:       .asciz "python"
s_0:        .asciz "0\n"
s_1:        .asciz "1\n"
s_prov_out: .asciz "typescript python\n"
s_api_out:  .asciz "impact engine analyze pythonProvider\n"
s_info_out: .asciz "gs_graph cmds=info,providers,check-provider,api\n"
s_unknown:  .asciz "error: unknown command\n"
