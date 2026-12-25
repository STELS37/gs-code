.section .note.GNU-stack,"",@progbits

.text
.global _start

# gs_native_projection.s
# Zero-libc x86-64 port of identifier validation from src/native-projection.mjs

write_cstr:
    push %rbx; push %r12
    mov %edi, %ebx; mov %rsi, %r12
    mov %r12, %rdi; call gs_cstr_len
    mov %ebx, %edi; mov %r12, %rsi; mov %rax, %rdx
    call gs_sys_write_all
    pop %r12; pop %rbx; ret

is_id_start:
    cmp $'_', %dil; je .is_y
    cmp $'A', %dil; jb .is_n
    cmp $'Z', %dil; jbe .is_y
    cmp $'a', %dil; jb .is_n
    cmp $'z', %dil; jbe .is_y
.is_n: xor %eax, %eax; ret
.is_y: mov $1, %eax; ret

is_id_cont:
    cmp $'0', %dil; jb .ic_c
    cmp $'9', %dil; jbe .ic_y
.ic_c: jmp is_id_start
.ic_y: mov $1, %eax; ret

exit_ok: xor %edi, %edi; mov $60, %eax; syscall
exit_fail: mov $1, %edi; mov $60, %eax; syscall

_start:
    mov (%rsp), %r13; lea 8(%rsp), %r14
    cmp $2, %r13; jl .cmd_info
    mov 8(%r14), %r15
    mov %r15, %rdi; lea s_info(%rip), %rsi; call gs_cstr_eq; test %rax, %rax; jnz .cmd_info
    mov %r15, %rdi; lea s_help(%rip), %rsi; call gs_cstr_eq; test %rax, %rax; jnz .cmd_info
    mov %r15, %rdi; lea s_vn(%rip), %rsi; call gs_cstr_eq; test %rax, %rax; jnz .cmd_vn
    mov %r15, %rdi; lea s_rp(%rip), %rsi; call gs_cstr_eq; test %rax, %rax; jnz .cmd_rp
    mov $2, %edi; lea s_unknown(%rip), %rsi; call write_cstr; jmp exit_fail

.cmd_info: mov $1, %edi; lea s_info_out(%rip), %rsi; call write_cstr; jmp exit_ok
.cmd_rp:   mov $1, %edi; lea s_rp_out(%rip), %rsi; call write_cstr; jmp exit_ok

# valid-name <str> -> /^[A-Za-z_][A-Za-z_0-9]*$/
.cmd_vn:
    cmp $3, %r13; jne exit_fail
    mov 16(%r14), %r12
    movzbl (%r12), %edi; test %dil, %dil; jz .vn_0
    call is_id_start; test %rax, %rax; jz .vn_0
    inc %r12
.vn_l:
    movzbl (%r12), %edi; test %dil, %dil; jz .vn_1
    call is_id_cont; test %rax, %rax; jz .vn_0
    inc %r12; jmp .vn_l
.vn_0: mov $1, %edi; lea s_0(%rip), %rsi; call write_cstr; jmp exit_ok
.vn_1: mov $1, %edi; lea s_1(%rip), %rsi; call write_cstr; jmp exit_ok

.section .rodata
s_info:     .asciz "info"
s_help:     .asciz "--help"
s_vn:       .asciz "valid-name"
s_rp:       .asciz "rules"
s_0:        .asciz "0\n"
s_1:        .asciz "1\n"
s_rp_out:   .asciz "name_pattern=^[A-Za-z_][A-Za-z_0-9]*$ retain=persistent_sequence readonly=true\n"
s_info_out: .asciz "gs_native_projection cmds=info,valid-name,rules\n"
s_unknown:  .asciz "error: unknown command\n"
