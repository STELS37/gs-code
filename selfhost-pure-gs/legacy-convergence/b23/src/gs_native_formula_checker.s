.intel_syntax noprefix
.global _start

.section .rodata
s_usage:     .asciz "USAGE: gs_native_formula_checker <limit <k>|workspace-cells <w> <n> <e> <b> <r>>\n"
s_err_cmd:   .asciz "unknown-command\n"
s_err_key:   .asciz "unknown-limit\n"
s_err_num:   .asciz "invalid-number\n"

c_limit:     .asciz "limit"
c_wc:        .asciz "workspace-cells"

k_nodes:     .asciz "nodes"
k_edges:     .asciz "edges"
k_branches:  .asciz "branches"
k_steps:     .asciz "steps"
k_maxin:     .asciz "maxInputCells"
k_maxws:     .asciz "maxWorkspaceCells"

v_nodes:     .asciz "4096\n"
v_edges:     .asciz "32768\n"
v_branches:  .asciz "65536\n"
v_steps:     .asciz "65536\n"
v_maxin:     .asciz "835596\n"
v_maxws:     .asciz "405543\n"

.section .bss
buf: .skip 64

.section .text

print_fd:
    push rbx
    push r12
    mov rbx, rdi
    mov r12, rsi
    mov rdi, rsi
    call gs_cstr_len
    mov rdx, rax
    mov rdi, rbx
    mov rsi, r12
    call gs_sys_write_all
    pop r12
    pop rbx
    ret

gs_cstr_eq:
.eq_l:
    mov al, [rdi]
    mov cl, [rsi]
    cmp al, cl
    jne .eq_no
    test al, al
    jz .eq_yes
    inc rdi
    inc rsi
    jmp .eq_l
.eq_yes:
    mov eax, 1
    ret
.eq_no:
    xor eax, eax
    ret

parse_u64:
    movzx eax, byte ptr [rdi]
    test al, al
    jz .pu_bad
    xor r8, r8
.pu_l:
    movzx eax, byte ptr [rdi]
    test al, al
    jz .pu_ok
    cmp al, '0'
    jb .pu_bad
    cmp al, '9'
    ja .pu_bad
    sub al, '0'
    movzx rcx, al
    imul r8, r8, 10
    add r8, rcx
    inc rdi
    jmp .pu_l
.pu_ok:
    mov rax, r8
    mov edx, 1
    ret
.pu_bad:
    xor edx, edx
    ret

print_u64_nl:
    lea rsi, [rip + buf + 63]
    mov byte ptr [rsi], 0
    dec rsi
    mov byte ptr [rsi], 10
    mov rax, rdi
    mov rcx, 10
    test rax, rax
    jnz .pu_fmt
    dec rsi
    mov byte ptr [rsi], '0'
    jmp .pu_out
.pu_fmt:
    xor edx, edx
    div rcx
    add dl, '0'
    dec rsi
    mov [rsi], dl
    test rax, rax
    jnz .pu_fmt
.pu_out:
    mov edi, 1
    call print_fd
    ret

_start:
    mov r12, [rsp]
    lea r13, [rsp + 8]
    cmp r12, 2
    jb .usage

    mov rdi, [r13 + 8]
    lea rsi, [rip + c_limit]
    call gs_cstr_eq
    test eax, eax
    jnz .do_limit

    mov rdi, [r13 + 8]
    lea rsi, [rip + c_wc]
    call gs_cstr_eq
    test eax, eax
    jnz .do_wc

    mov edi, 2
    lea rsi, [rip + s_err_cmd]
    call print_fd
    mov edi, 2
    call gs_sys_exit_group

.do_limit:
    cmp r12, 3
    jne .usage
    mov rdi, [r13 + 16]
    lea rsi, [rip + k_nodes]
    call gs_cstr_eq
    test eax, eax
    jnz .l_nodes
    mov rdi, [r13 + 16]
    lea rsi, [rip + k_edges]
    call gs_cstr_eq
    test eax, eax
    jnz .l_edges
    mov rdi, [r13 + 16]
    lea rsi, [rip + k_branches]
    call gs_cstr_eq
    test eax, eax
    jnz .l_branches
    mov rdi, [r13 + 16]
    lea rsi, [rip + k_steps]
    call gs_cstr_eq
    test eax, eax
    jnz .l_steps
    mov rdi, [r13 + 16]
    lea rsi, [rip + k_maxin]
    call gs_cstr_eq
    test eax, eax
    jnz .l_maxin
    mov rdi, [r13 + 16]
    lea rsi, [rip + k_maxws]
    call gs_cstr_eq
    test eax, eax
    jnz .l_maxws
    mov edi, 2
    lea rsi, [rip + s_err_key]
    call print_fd
    mov edi, 2
    call gs_sys_exit_group

.l_nodes:    lea rsi, [rip + v_nodes];    jmp .ok_print
.l_edges:    lea rsi, [rip + v_edges];    jmp .ok_print
.l_branches: lea rsi, [rip + v_branches]; jmp .ok_print
.l_steps:    lea rsi, [rip + v_steps];    jmp .ok_print
.l_maxin:    lea rsi, [rip + v_maxin];    jmp .ok_print
.l_maxws:    lea rsi, [rip + v_maxws];    jmp .ok_print

# workspace-cells <w> <n> <e> <b> <r> = 6 + r*(w+1) + 32 + 17*n + 2*b + 2*e + 1
.do_wc:
    cmp r12, 7
    jne .usage
    mov rdi, [r13 + 16]
    call parse_u64
    test edx, edx
    jz .bad_num
    lea r14, [rax + 1]        # w+1
    mov rdi, [r13 + 24]
    call parse_u64
    test edx, edx
    jz .bad_num
    imul r15, rax, 17         # 17*n
    add r15, 39               # 6 + 32 + 1
    mov rdi, [r13 + 32]
    call parse_u64
    test edx, edx
    jz .bad_num
    lea r15, [r15 + rax*2]    # + 2*e
    mov rdi, [r13 + 40]
    call parse_u64
    test edx, edx
    jz .bad_num
    lea r15, [r15 + rax*2]    # + 2*b
    mov rdi, [r13 + 48]
    call parse_u64
    test edx, edx
    jz .bad_num
    imul rax, r14             # r*(w+1)
    add r15, rax
    mov rdi, r15
    call print_u64_nl
    xor edi, edi
    call gs_sys_exit_group

.ok_print:
    mov edi, 1
    call print_fd
    xor edi, edi
    call gs_sys_exit_group

.bad_num:
    mov edi, 2
    lea rsi, [rip + s_err_num]
    call print_fd
    mov edi, 2
    call gs_sys_exit_group

.usage:
    mov edi, 2
    lea rsi, [rip + s_usage]
    call print_fd
    mov edi, 2
    call gs_sys_exit_group
