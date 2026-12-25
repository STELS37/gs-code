.intel_syntax noprefix
.global _start

.section .rodata
s_usage:     .asciz "USAGE: gs_native_path <arity <kind>|coord-key <idx>|topology <seg ...>>\n"
s_cmd_arity: .asciz "arity"
s_cmd_ckey:  .asciz "coord-key"
s_cmd_topo:  .asciz "topology"
s_move:      .asciz "move"
s_line:      .asciz "line"
s_cubic:     .asciz "cubic"
s_close:     .asciz "close"
s_colon:     .asciz ":"
s_nl:        .asciz "\n"
s_err_seg:   .asciz "ERROR: Invalid path segment\n"
s_err_idx:   .asciz "ERROR: Invalid coordinate index\n"
s_err_empty: .asciz "ERROR: Expected nonempty path topology\n"
s_err_cl_mv: .asciz "ERROR: Expected close before move\n"
s_err_cl_em: .asciz "ERROR: Expected a nonempty contour before close\n"
s_err_no_mv: .asciz "ERROR: Expected move before segment\n"
s_err_open:  .asciz "ERROR: Expected closed path contour\n"

.section .bss
.align 16
num_buf: .skip 32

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

print_u64:
    # rdi = fd, rsi = value
    push rbx
    push r12
    mov rbx, rdi
    mov rax, rsi
    lea r12, [rip + num_buf + 31]
    mov byte ptr [r12], 0
    mov ecx, 10
    test rax, rax
    jnz .pu_l
    dec r12
    mov byte ptr [r12], '0'
    jmp .pu_out
.pu_l:
    test rax, rax
    jz .pu_out
    xor edx, edx
    div rcx
    add dl, '0'
    dec r12
    mov byte ptr [r12], dl
    jmp .pu_l
.pu_out:
    mov rdi, rbx
    mov rsi, r12
    call print_fd
    pop r12
    pop rbx
    ret

eq_cstr:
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
    # rdi = cstr -> rax = val, edx = 1 ok / 0 fail
    xor rax, rax
    xor r8d, r8d
.p_l:
    movzx ecx, byte ptr [rdi]
    test cl, cl
    jz .p_done
    sub ecx, '0'
    cmp ecx, 9
    ja .p_bad
    imul rax, rax, 10
    jo .p_bad
    movzx ecx, byte ptr [rdi]
    sub ecx, '0'
    add rax, rcx
    jc .p_bad
    inc rdi
    inc r8d
    jmp .p_l
.p_done:
    test r8d, r8d
    jz .p_bad
    mov edx, 1
    ret
.p_bad:
    xor edx, edx
    ret

seg_arity:
    # rdi = kind -> eax = count (0,2,6) or -1, ecx = type (0=move,1=close,2=draw)
    push rbx
    mov rbx, rdi
    lea rsi, [rip + s_move]
    call eq_cstr
    test eax, eax
    jnz .sa_move
    mov rdi, rbx
    lea rsi, [rip + s_line]
    call eq_cstr
    test eax, eax
    jnz .sa_line
    mov rdi, rbx
    lea rsi, [rip + s_cubic]
    call eq_cstr
    test eax, eax
    jnz .sa_cubic
    mov rdi, rbx
    lea rsi, [rip + s_close]
    call eq_cstr
    test eax, eax
    jnz .sa_close
    mov eax, -1
    pop rbx
    ret
.sa_move:
    mov eax, 2
    xor ecx, ecx
    pop rbx
    ret
.sa_line:
    mov eax, 2
    mov ecx, 2
    pop rbx
    ret
.sa_cubic:
    mov eax, 6
    mov ecx, 2
    pop rbx
    ret
.sa_close:
    xor eax, eax
    mov ecx, 1
    pop rbx
    ret

_start:
    mov r12, [rsp]          # argc
    lea r13, [rsp + 8]      # argv
    cmp r12, 2
    jl .usage

    mov r14, [r13 + 8]

    # arity <kind>
    mov rdi, r14
    lea rsi, [rip + s_cmd_arity]
    call eq_cstr
    test eax, eax
    jz .chk_ckey
    cmp r12, 3
    jne .usage
    mov rdi, [r13 + 16]
    call seg_arity
    test eax, eax
    js .bad_seg
    mov edi, 1
    mov esi, eax
    call print_u64
    mov edi, 1
    lea rsi, [rip + s_nl]
    call print_fd
    xor edi, edi
    call gs_sys_exit_group

.chk_ckey:
    # coord-key <index>
    mov rdi, r14
    lea rsi, [rip + s_cmd_ckey]
    call eq_cstr
    test eax, eax
    jz .chk_topo
    cmp r12, 3
    jne .usage
    mov rdi, [r13 + 16]
    call parse_u64
    test edx, edx
    jz .bad_idx
    mov rbx, rax
    mov byte ptr [rip + num_buf], 'p'
    mov edi, 1
    lea rsi, [rip + num_buf]
    mov edx, 1
    call gs_sys_write_all
    mov rsi, rbx
    shr rsi, 1
    mov edi, 1
    call print_u64
    test rbx, 1
    jnz .ck_y
    mov byte ptr [rip + num_buf], 'x'
    jmp .ck_xy
.ck_y:
    mov byte ptr [rip + num_buf], 'y'
.ck_xy:
    mov byte ptr [rip + num_buf + 1], 10
    mov edi, 1
    lea rsi, [rip + num_buf]
    mov edx, 2
    call gs_sys_write_all
    xor edi, edi
    call gs_sys_exit_group

.chk_topo:
    # topology <seg1> [seg2 ...]
    mov rdi, r14
    lea rsi, [rip + s_cmd_topo]
    call eq_cstr
    test eax, eax
    jz .usage
    cmp r12, 3
    jl .bad_empty

    # Pass 1: validate entire topology before emitting output (fail-closed)
    xor rbx, rbx            # open=0
    xor rbp, rbp            # drawing=0
    mov r14, 2              # argv index
.v_loop:
    cmp r14, r12
    je .v_done
    mov rdi, [r13 + r14 * 8]
    call seg_arity
    test eax, eax
    js .bad_seg
    test ecx, ecx
    jz .v_move
    cmp ecx, 1
    je .v_close
    # draw (line/cubic)
    test rbx, rbx
    jz .bad_no_mv
    mov rbp, 1
    jmp .v_next
.v_move:
    test rbx, rbx
    jnz .bad_cl_mv
    mov rbx, 1
    xor rbp, rbp
    jmp .v_next
.v_close:
    test rbx, rbx
    jz .bad_cl_em
    test rbp, rbp
    jz .bad_cl_em
    xor rbx, rbx
.v_next:
    inc r14
    jmp .v_loop
.v_done:
    test rbx, rbx
    jnz .bad_open

    # Pass 2: emit "<kind>:<offset>:<count>\n"
    xor r15, r15            # offset
    mov r14, 2
.e_loop:
    cmp r14, r12
    je .done
    mov rbx, [r13 + r14 * 8]
    mov rdi, rbx
    call seg_arity
    mov rbp, rax            # count
    mov edi, 1
    mov rsi, rbx
    call print_fd
    mov edi, 1
    lea rsi, [rip + s_colon]
    call print_fd
    mov edi, 1
    mov rsi, r15
    call print_u64
    mov edi, 1
    lea rsi, [rip + s_colon]
    call print_fd
    mov edi, 1
    mov rsi, rbp
    call print_u64
    mov edi, 1
    lea rsi, [rip + s_nl]
    call print_fd
    add r15, rbp
    inc r14
    jmp .e_loop

.done:
    xor edi, edi
    call gs_sys_exit_group

.bad_seg:
    mov edi, 2
    lea rsi, [rip + s_err_seg]
    call print_fd
    mov edi, 1
    call gs_sys_exit_group
.bad_idx:
    mov edi, 2
    lea rsi, [rip + s_err_idx]
    call print_fd
    mov edi, 1
    call gs_sys_exit_group
.bad_empty:
    mov edi, 2
    lea rsi, [rip + s_err_empty]
    call print_fd
    mov edi, 1
    call gs_sys_exit_group
.bad_cl_mv:
    mov edi, 2
    lea rsi, [rip + s_err_cl_mv]
    call print_fd
    mov edi, 1
    call gs_sys_exit_group
.bad_cl_em:
    mov edi, 2
    lea rsi, [rip + s_err_cl_em]
    call print_fd
    mov edi, 1
    call gs_sys_exit_group
.bad_no_mv:
    mov edi, 2
    lea rsi, [rip + s_err_no_mv]
    call print_fd
    mov edi, 1
    call gs_sys_exit_group
.bad_open:
    mov edi, 2
    lea rsi, [rip + s_err_open]
    call print_fd
    mov edi, 1
    call gs_sys_exit_group
.usage:
    mov edi, 2
    lea rsi, [rip + s_usage]
    call print_fd
    mov edi, 2
    call gs_sys_exit_group
