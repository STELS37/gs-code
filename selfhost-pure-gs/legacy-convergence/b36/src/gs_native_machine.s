.section .note.GNU-stack,"",@progbits

.text
.global _start

# gs_native_machine.s
# Zero-libc x86-64 port of core constants & validators from src/native-machine.mjs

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

parse_u64:
    xor %rax, %rax
    xor %rdx, %rdx
    movzbl (%rdi), %ecx
    test %cl, %cl
    jz .nm_pu_fail
.nm_pu_loop:
    movzbl (%rdi), %ecx
    test %cl, %cl
    jz .nm_pu_ok
    cmp $'0', %cl
    jb .nm_pu_fail
    cmp $'9', %cl
    ja .nm_pu_fail
    sub $'0', %cl
    mov %rax, %r8
    movabs $100000000000000000, %r9
    cmp %r9, %r8
    ja .nm_pu_fail
    imul $10, %rax, %rax
    movzbl %cl, %ecx
    add %rcx, %rax
    inc %rdi
    jmp .nm_pu_loop
.nm_pu_ok:
    mov $1, %edx
    ret
.nm_pu_fail:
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
    mov $1, %edi
    lea s_true(%rip), %rsi
    call write_cstr
    jmp exit_ok

print_false:
    mov $1, %edi
    lea s_false(%rip), %rsi
    call write_cstr
    jmp exit_ok

_start:
    mov (%rsp), %r13
    lea 8(%rsp), %r14

    cmp $2, %r13
    jl .cmd_info

    mov 8(%r14), %r15

    mov %r15, %rdi
    lea s_info(%rip), %rsi
    call gs_cstr_eq
    test %rax, %rax
    jnz .cmd_info

    mov %r15, %rdi
    lea s_help(%rip), %rsi
    call gs_cstr_eq
    test %rax, %rax
    jnz .cmd_info

    mov %r15, %rdi
    lea s_schema(%rip), %rsi
    call gs_cstr_eq
    test %rax, %rax
    jnz .cmd_schema

    mov %r15, %rdi
    lea s_constants(%rip), %rsi
    call gs_cstr_eq
    test %rax, %rax
    jnz .cmd_constants

    mov %r15, %rdi
    lea s_comm_op(%rip), %rsi
    call gs_cstr_eq
    test %rax, %rax
    jnz .cmd_comm_op

    mov %r15, %rdi
    lea s_recipe_slot(%rip), %rsi
    call gs_cstr_eq
    test %rax, %rax
    jnz .cmd_recipe_slot

    mov %r15, %rdi
    lea s_max_states(%rip), %rsi
    call gs_cstr_eq
    test %rax, %rax
    jnz .cmd_max_states

    mov $2, %edi
    lea s_unknown(%rip), %rsi
    call write_cstr
    jmp exit_fail

.cmd_info:
    mov $1, %edi
    lea s_info_out(%rip), %rsi
    call write_cstr
    jmp exit_ok

.cmd_schema:
    mov $1, %edi
    lea s_schema_out(%rip), %rsi
    call write_cstr
    jmp exit_ok

.cmd_constants:
    mov $1, %edi
    lea s_consts_out(%rip), %rsi
    call write_cstr
    jmp exit_ok

.cmd_comm_op:
    cmp $3, %r13
    jne print_false
    mov 16(%r14), %r12
    mov %r12, %rdi
    lea s_add(%rip), %rsi
    call gs_cstr_eq
    test %rax, %rax
    jnz print_true
    mov %r12, %rdi
    lea s_mul(%rip), %rsi
    call gs_cstr_eq
    test %rax, %rax
    jnz print_true
    jmp print_false

.cmd_recipe_slot:
    cmp $3, %r13
    jne print_false
    mov 16(%r14), %rdi
    call parse_u64
    test %rdx, %rdx
    jz print_false
    cmp $31, %rax
    ja print_false
    jmp print_true

.cmd_max_states:
    cmp $3, %r13
    jne print_false
    mov 16(%r14), %rdi
    call parse_u64
    test %rdx, %rdx
    jz print_false
    cmp $1, %rax
    jb print_false
    cmp $32768, %rax
    ja print_false
    jmp print_true

.section .rodata
s_info:        .asciz "info"
s_help:        .asciz "--help"
s_schema:      .asciz "schema"
s_constants:   .asciz "constants"
s_comm_op:     .asciz "comm-op"
s_recipe_slot: .asciz "recipe-slot-valid"
s_max_states:  .asciz "max-states-valid"
s_add:         .asciz "add"
s_mul:         .asciz "mul"
s_true:        .asciz "true\n"
s_false:       .asciz "false\n"
s_schema_out:  .asciz "gs-code/machine-timing-v1\n"
s_consts_out:  .asciz "sampleCount=256 repeatCount=9 minGainBps=500 corpusCount=2 defaultMaxStates=32768\n"
s_info_out:    .asciz "gs_native_machine schema=gs-code/machine-timing-v1 cmds=info,schema,constants,comm-op,recipe-slot-valid,max-states-valid\n"
s_unknown:     .asciz "error: unknown command\n"
