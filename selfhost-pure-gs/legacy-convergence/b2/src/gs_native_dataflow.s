.intel_syntax noprefix
.global _start

.section .rodata
s_usage:    .asciz "USAGE: gs_native_dataflow <id:rank> [id:rank ...]\n"
s_err_fmt:  .asciz "ERROR: Expected id:rank pair\n"
s_err_cap:  .asciz "ERROR: Queue capacity exceeded (max 256)\n"
s_nl:       .asciz "\n"

.section .bss
.align 16
# Each heap node: 8 bytes ptr to id cstr, 8 bytes int64 rank
heap_nodes: .skip 256 * 16
# Seen id strings (pointers)
seen_ptrs:  .skip 256 * 8
# Storage for null-terminated id copies (256 * 64 B)
id_store:   .skip 256 * 64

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

parse_i64:
    # rdi = cstr -> rax = value, edx = 1 ok / 0 fail
    xor r10d, r10d
    movzx ecx, byte ptr [rdi]
    cmp cl, '-'
    jne .pi_p
    mov r10d, 1
    inc rdi
.pi_p:
    xor rax, rax
    xor r8d, r8d
.pi_l:
    movzx ecx, byte ptr [rdi]
    test cl, cl
    jz .pi_done
    sub ecx, '0'
    cmp ecx, 9
    ja .pi_bad
    imul rax, rax, 10
    jo .pi_bad
    movzx ecx, byte ptr [rdi]
    sub ecx, '0'
    add rax, rcx
    jo .pi_bad
    inc rdi
    inc r8d
    jmp .pi_l
.pi_done:
    test r8d, r8d
    jz .pi_bad
    test r10d, r10d
    jz .pi_ok
    neg rax
.pi_ok:
    mov edx, 1
    ret
.pi_bad:
    xor edx, edx
    ret

_start:
    mov r12, [rsp]          # argc
    lea r13, [rsp + 8]      # argv
    cmp r12, 2
    jl .usage

    xor r14, r14            # heap_len
    xor r15, r15            # seen_len
    mov rbx, 1              # argv index

.in_loop:
    cmp rbx, r12
    je .pop_loop
    mov rsi, [r13 + rbx * 8]
    # split on ':'
    cmp r15, 256
    jge .bad_cap
    imul rcx, r15, 64
    lea rdi, [rip + id_store]
    add rdi, rcx
    mov rbp, rdi            # id_ptr
    xor r8d, r8d            # len
.cp_id:
    mov al, [rsi]
    test al, al
    jz .bad_fmt
    cmp al, ':'
    je .got_colon
    cmp r8d, 63
    jge .bad_fmt
    mov [rdi], al
    inc rdi
    inc rsi
    inc r8d
    jmp .cp_id
.got_colon:
    test r8d, r8d
    jz .bad_fmt
    mov byte ptr [rdi], 0
    inc rsi                 # points to rank
    mov rdi, rsi
    call parse_i64
    test edx, edx
    jz .bad_fmt
    push rax                # save rank

    # check seen
    xor r9, r9
    lea r10, [rip + seen_ptrs]
.seen_l:
    cmp r9, r15
    je .not_seen
    mov rdi, [r10 + r9 * 8]
    mov rsi, rbp
    call eq_cstr
    test eax, eax
    jnz .already_seen
    inc r9
    jmp .seen_l

.already_seen:
    pop rax
    inc rbx
    jmp .in_loop

.not_seen:
    pop rax                 # rax = rank
    # record seen
    lea r10, [rip + seen_ptrs]
    mov [r10 + r15 * 8], rbp
    inc r15

    # heap push (sift up)
    lea r10, [rip + heap_nodes]
    mov rcx, r14            # i = heap_len
    inc r14
.sift_up:
    test rcx, rcx
    jz .sift_up_done
    mov rdx, rcx
    dec rdx
    shr rdx, 1              # parent = (i - 1) >> 1
    mov r8, rdx
    shl r8, 4
    mov r9, [r10 + r8 + 8]  # parent.rank
    cmp r9, rax
    jle .sift_up_done
    # heap[i] = heap[parent]
    mov r11, [r10 + r8]
    mov rdi, rcx
    shl rdi, 4
    mov [r10 + rdi], r11
    mov [r10 + rdi + 8], r9
    mov rcx, rdx
    jmp .sift_up
.sift_up_done:
    shl rcx, 4
    mov [r10 + rcx], rbp
    mov [r10 + rcx + 8], rax
    inc rbx
    jmp .in_loop

.pop_loop:
    test r14, r14
    jz .done
    lea r10, [rip + heap_nodes]
    mov rbx, [r10]          # first.id
    # print first.id + "\n"
    mov edi, 1
    mov rsi, rbx
    call print_fd
    mov edi, 1
    lea rsi, [rip + s_nl]
    call print_fd

    # pop last
    dec r14
    test r14, r14
    jz .done
    lea r10, [rip + heap_nodes]
    mov r8, r14
    shl r8, 4
    mov rbp, [r10 + r8]     # last.id
    mov rax, [r10 + r8 + 8] # last.rank

    # sift down from 0
    xor rcx, rcx            # i = 0
.sift_dn:
    mov rdx, rcx
    shl rdx, 1
    inc rdx                 # j = 2*i + 1
    cmp rdx, r14
    jge .sift_dn_done
    # check right child j+1
    mov r9, rdx
    inc r9
    cmp r9, r14
    jge .no_right
    mov r8, r9
    shl r8, 4
    mov rdi, [r10 + r8 + 8] # rank[j+1]
    mov r8, rdx
    shl r8, 4
    mov rsi, [r10 + r8 + 8] # rank[j]
    cmp rdi, rsi
    jge .no_right
    mov rdx, r9
.no_right:
    mov r8, rdx
    shl r8, 4
    mov r9, [r10 + r8 + 8]  # rank[j]
    cmp rax, r9
    jle .sift_dn_done
    mov r11, [r10 + r8]     # id[j]
    mov rdi, rcx
    shl rdi, 4
    mov [r10 + rdi], r11
    mov [r10 + rdi + 8], r9
    mov rcx, rdx
    jmp .sift_dn
.sift_dn_done:
    shl rcx, 4
    mov [r10 + rcx], rbp
    mov [r10 + rcx + 8], rax
    jmp .pop_loop

.done:
    xor edi, edi
    call gs_sys_exit_group

.bad_fmt:
    mov edi, 2
    lea rsi, [rip + s_err_fmt]
    call print_fd
    mov edi, 1
    call gs_sys_exit_group
.bad_cap:
    mov edi, 2
    lea rsi, [rip + s_err_cap]
    call print_fd
    mov edi, 1
    call gs_sys_exit_group
.usage:
    mov edi, 2
    lea rsi, [rip + s_usage]
    call print_fd
    mov edi, 2
    call gs_sys_exit_group
