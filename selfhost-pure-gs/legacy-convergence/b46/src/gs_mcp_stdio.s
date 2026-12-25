.section .note.GNU-stack,"",@progbits

.text
.global _start

# gs_mcp_stdio.s
# Zero-libc x86-64 port of machine ABI register tables & signed64 bounds from src/mcp-stdio.mjs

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
    mov %r15, %rdi; lea s_abi(%rip), %rsi; call gs_cstr_eq; test %rax, %rax; jnz .cmd_abi
    mov %r15, %rdi; lea s_s64(%rip), %rsi; call gs_cstr_eq; test %rax, %rax; jnz .cmd_s64
    mov $2, %edi; lea s_unknown(%rip), %rsi; call write_cstr; jmp exit_fail

.cmd_info: mov $1, %edi; lea s_info_out(%rip), %rsi; call write_cstr; jmp exit_ok
.cmd_abi:  mov $1, %edi; lea s_abi_out(%rip), %rsi; call write_cstr; jmp exit_ok
.cmd_s64:  mov $1, %edi; lea s_s64_out(%rip), %rsi; call write_cstr; jmp exit_ok

.section .rodata
s_info:     .asciz "info"
s_help:     .asciz "--help"
s_abi:      .asciz "abi"
s_s64:      .asciz "signed64"
s_abi_out:  .asciz "args=7,6,2,1,8,9 regs=0,1,2,6,7,8,9,10,11\n"
s_s64_out:  .asciz "min=-9223372036854775808 max=9223372036854775807\n"
s_info_out: .asciz "gs_mcp_stdio cmds=info,abi,signed64\n"
s_unknown:  .asciz "error: unknown command\n"
