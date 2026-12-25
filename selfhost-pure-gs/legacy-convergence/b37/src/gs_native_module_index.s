.section .note.GNU-stack,"",@progbits

.text
.global _start

# gs_native_module_index.s
# Zero-libc x86-64 port of geometry & clause constants from src/native-module-index.mjs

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

write_u64:
    push %rbx
    sub $32, %rsp
    mov %rdi, %rax
    lea 31(%rsp), %rbx
    movb $0, (%rbx)
    mov $10, %rcx
    test %rax, %rax
    jnz .mi_wu_loop
    dec %rbx
    movb $'0', (%rbx)
    jmp .mi_wu_emit
.mi_wu_loop:
    test %rax, %rax
    jz .mi_wu_emit
    xor %edx, %edx
    div %rcx
    add $'0', %dl
    dec %rbx
    mov %dl, (%rbx)
    jmp .mi_wu_loop
.mi_wu_emit:
    mov $1, %edi
    mov %rbx, %rsi
    lea 31(%rsp), %rdx
    sub %rbx, %rdx
    call gs_sys_write_all
    add $32, %rsp
    pop %rbx
    ret

parse_u64:
    xor %rax, %rax
    xor %rdx, %rdx
    movzbl (%rdi), %ecx
    test %cl, %cl
    jz .mi_pu_fail
.mi_pu_loop:
    movzbl (%rdi), %ecx
    test %cl, %cl
    jz .mi_pu_ok
    cmp $'0', %cl
    jb .mi_pu_fail
    cmp $'9', %cl
    ja .mi_pu_fail
    sub $'0', %cl
    mov %rax, %r8
    movabs $100000000000000000, %r9
    cmp %r9, %r8
    ja .mi_pu_fail
    imul $10, %rax, %rax
    movzbl %cl, %ecx
    add %rcx, %rax
    inc %rdi
    jmp .mi_pu_loop
.mi_pu_ok:
    mov $1, %edx
    ret
.mi_pu_fail:
    xor %eax, %eax
    xor %edx, %edx
    ret

exit_ok:
    xor %edi, %edi
    mov $60, %eax
    syscall

exit_fail:
    mov $1, %edi
    mov $60, %eax
    syscall

print_true:
    mov $1, %edi; lea s_true(%rip), %rsi; call write_cstr; jmp exit_ok

print_false:
    mov $1, %edi; lea s_false(%rip), %rsi; call write_cstr; jmp exit_ok

_start:
    mov (%rsp), %r13
    lea 8(%rsp), %r14
    cmp $2, %r13
    jl .cmd_info
    mov 8(%r14), %r15

    mov %r15, %rdi; lea s_info(%rip), %rsi; call gs_cstr_eq; test %rax, %rax; jnz .cmd_info
    mov %r15, %rdi; lea s_help(%rip), %rsi; call gs_cstr_eq; test %rax, %rax; jnz .cmd_info
    mov %r15, %rdi; lea s_clause(%rip), %rsi; call gs_cstr_eq; test %rax, %rax; jnz .cmd_clause
    mov %r15, %rdi; lea s_geom(%rip), %rsi; call gs_cstr_eq; test %rax, %rax; jnz .cmd_geom
    mov %r15, %rdi; lea s_tbm(%rip), %rsi; call gs_cstr_eq; test %rax, %rax; jnz .cmd_tbm
    mov %r15, %rdi; lea s_cws(%rip), %rsi; call gs_cstr_eq; test %rax, %rax; jnz .cmd_cws

    mov $2, %edi; lea s_unknown(%rip), %rsi; call write_cstr; jmp exit_fail

.cmd_info:
    mov $1, %edi; lea s_info_out(%rip), %rsi; call write_cstr; jmp exit_ok

.cmd_clause:
    cmp $3, %r13; jne exit_fail
    mov 16(%r14), %rdi; call parse_u64; test %rdx, %rdx; jz exit_fail
    cmp $13, %rax; je .c_req
    cmp $14, %rax; je .c_ens
    cmp $15, %rax; je .c_body
    jmp exit_fail
.c_req:  mov $1, %edi; lea s_req(%rip), %rsi; call write_cstr; jmp exit_ok
.c_ens:  mov $1, %edi; lea s_ens(%rip), %rsi; call write_cstr; jmp exit_ok
.c_body: mov $1, %edi; lea s_body(%rip), %rsi; call write_cstr; jmp exit_ok

# geom-valid <n> <count> <total>: count <= 2*n && total <= count
.cmd_geom:
    cmp $5, %r13; jne print_false
    mov 16(%r14), %rdi; call parse_u64; test %rdx, %rdx; jz print_false
    shl $1, %rax
    mov %rax, %r12                # 2*n
    mov 24(%r14), %rdi; call parse_u64; test %rdx, %rdx; jz print_false
    mov %rax, %rbx                # count
    cmp %r12, %rbx; ja print_false
    mov 32(%r14), %rdi; call parse_u64; test %rdx, %rdx; jz print_false
    cmp %rbx, %rax; ja print_false
    jmp print_true

# tok-buf-min <n>: 8 + 7*(n+1)
.cmd_tbm:
    cmp $3, %r13; jne exit_fail
    mov 16(%r14), %rdi; call parse_u64; test %rdx, %rdx; jz exit_fail
    inc %rax
    imul $7, %rax, %rax
    add $8, %rax
    mov %rax, %rdi; call write_u64
    mov $1, %edi; lea s_nl(%rip), %rsi; call write_cstr; jmp exit_ok

# compact-ws-len <count>: 8 + 5*count
.cmd_cws:
    cmp $3, %r13; jne exit_fail
    mov 16(%r14), %rdi; call parse_u64; test %rdx, %rdx; jz exit_fail
    imul $5, %rax, %rax
    add $8, %rax
    mov %rax, %rdi; call write_u64
    mov $1, %edi; lea s_nl(%rip), %rsi; call write_cstr; jmp exit_ok

.section .rodata
s_info:     .asciz "info"
s_help:     .asciz "--help"
s_clause:   .asciz "clause-kind"
s_geom:     .asciz "geom-valid"
s_tbm:      .asciz "tok-buf-min"
s_cws:      .asciz "compact-ws-len"
s_req:      .asciz "requires\n"
s_ens:      .asciz "ensures\n"
s_body:     .asciz "body\n"
s_true:     .asciz "true\n"
s_false:    .asciz "false\n"
s_nl:       .asciz "\n"
s_info_out: .asciz "gs_native_module_index cmds=info,clause-kind,geom-valid,tok-buf-min,compact-ws-len\n"
s_unknown:  .asciz "error: unknown command\n"
