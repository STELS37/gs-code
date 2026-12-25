.section .note.GNU-stack,"",@progbits

.text
.global _start

# gs_native_physical_buffer.s
# Zero-libc x86-64 port of WASM opcode & aligned word-offset rules from src/native-physical-buffer.mjs

write_cstr:
    push %rbx; push %r12
    mov %edi, %ebx; mov %rsi, %r12
    mov %r12, %rdi; call gs_cstr_len
    mov %ebx, %edi; mov %r12, %rsi; mov %rax, %rdx
    call gs_sys_write_all
    pop %r12; pop %rbx; ret

parse_u64:
    xor %rax, %rax; xor %rdx, %rdx
    movzbl (%rdi), %ecx; test %cl, %cl; jz .pb_pu_f
.pb_pu_l:
    movzbl (%rdi), %ecx; test %cl, %cl; jz .pb_pu_o
    cmp $'0', %cl; jb .pb_pu_f; cmp $'9', %cl; ja .pb_pu_f
    sub $'0', %cl
    mov %rax, %r8; movabs $100000000000000000, %r9; cmp %r9, %r8; ja .pb_pu_f
    imul $10, %rax, %rax; movzbl %cl, %ecx; add %rcx, %rax; inc %rdi; jmp .pb_pu_l
.pb_pu_o: mov $1, %edx; ret
.pb_pu_f: xor %eax, %eax; xor %edx, %edx; ret

write_u64:
    push %rbx
    mov %rdi, %rax
    lea buf+31(%rip), %rsi
    movb $0, (%rsi)
    mov $10, %ecx
    test %rax, %rax
    jnz .wu_l
    dec %rsi; movb $'0', (%rsi); jmp .wu_w
.wu_l:
    test %rax, %rax; jz .wu_w
    xor %edx, %edx; div %rcx; add $'0', %dl; dec %rsi; mov %dl, (%rsi); jmp .wu_l
.wu_w:
    lea buf+31(%rip), %rdx; sub %rsi, %rdx; mov $1, %edi; call gs_sys_write_all
    pop %rbx; ret

exit_ok: xor %edi, %edi; mov $60, %eax; syscall
exit_fail: mov $1, %edi; mov $60, %eax; syscall

_start:
    mov (%rsp), %r13; lea 8(%rsp), %r14
    cmp $2, %r13; jl .cmd_info
    mov 8(%r14), %r15
    mov %r15, %rdi; lea s_info(%rip), %rsi; call gs_cstr_eq; test %rax, %rax; jnz .cmd_info
    mov %r15, %rdi; lea s_help(%rip), %rsi; call gs_cstr_eq; test %rax, %rax; jnz .cmd_info
    mov %r15, %rdi; lea s_ops(%rip), %rsi; call gs_cstr_eq; test %rax, %rax; jnz .cmd_ops
    mov %r15, %rdi; lea s_widx(%rip), %rsi; call gs_cstr_eq; test %rax, %rax; jnz .cmd_widx
    mov %r15, %rdi; lea s_op(%rip), %rsi; call gs_cstr_eq; test %rax, %rax; jnz .cmd_op
    mov $2, %edi; lea s_unknown(%rip), %rsi; call write_cstr; jmp exit_fail

.cmd_info: mov $1, %edi; lea s_info_out(%rip), %rsi; call write_cstr; jmp exit_ok
.cmd_ops:  mov $1, %edi; lea s_ops_out(%rip), %rsi; call write_cstr; jmp exit_ok

# word-index <byte_offset> -> byte_offset/4 if aligned to 4, else fail ("unaligned")
.cmd_widx:
    cmp $3, %r13; jne exit_fail
    mov 16(%r14), %rdi; call parse_u64; test %rdx, %rdx; jz exit_fail
    test $3, %rax; jnz .widx_err
    shr $2, %rax
    mov %rax, %rdi; call write_u64
    mov $1, %edi; lea s_nl(%rip), %rsi; mov $1, %rdx; call gs_sys_write_all
    jmp exit_ok
.widx_err:
    mov $2, %edi; lea s_unaligned(%rip), %rsi; call write_cstr; jmp exit_fail

# opcode <add|sub|mul|const|get|set> -> decimal WASM opcode byte
.cmd_op:
    cmp $3, %r13; jne exit_fail
    mov 16(%r14), %r12
    mov %r12, %rdi; lea s_add(%rip), %rsi; call gs_cstr_eq; test %rax, %rax; jnz .o_add
    mov %r12, %rdi; lea s_sub(%rip), %rsi; call gs_cstr_eq; test %rax, %rax; jnz .o_sub
    mov %r12, %rdi; lea s_mul(%rip), %rsi; call gs_cstr_eq; test %rax, %rax; jnz .o_mul
    mov %r12, %rdi; lea s_const(%rip), %rsi; call gs_cstr_eq; test %rax, %rax; jnz .o_const
    mov %r12, %rdi; lea s_get(%rip), %rsi; call gs_cstr_eq; test %rax, %rax; jnz .o_get
    mov %r12, %rdi; lea s_set(%rip), %rsi; call gs_cstr_eq; test %rax, %rax; jnz .o_set
    jmp exit_fail
.o_add:   mov $106, %rdi; jmp .o_out
.o_sub:   mov $107, %rdi; jmp .o_out
.o_mul:   mov $108, %rdi; jmp .o_out
.o_const: mov $65, %rdi; jmp .o_out
.o_get:   mov $32, %rdi; jmp .o_out
.o_set:   mov $33, %rdi; jmp .o_out
.o_out:
    call write_u64
    mov $1, %edi; lea s_nl(%rip), %rsi; mov $1, %rdx; call gs_sys_write_all
    jmp exit_ok

.section .bss
buf: .skip 64

.section .rodata
s_info:      .asciz "info"
s_help:      .asciz "--help"
s_ops:       .asciz "opcodes"
s_widx:      .asciz "word-index"
s_op:        .asciz "opcode"
s_add:       .asciz "add"
s_sub:       .asciz "sub"
s_mul:       .asciz "mul"
s_const:     .asciz "const"
s_get:       .asciz "get"
s_set:       .asciz "set"
s_nl:        .asciz "\n"
s_ops_out:   .asciz "get=32 set=33 const=65 add=106 sub=107 mul=108 align=4\n"
s_info_out:  .asciz "gs_native_physical_buffer cmds=info,opcodes,word-index,opcode\n"
s_unaligned: .asciz "error: unaligned\n"
s_unknown:   .asciz "error: unknown command\n"
