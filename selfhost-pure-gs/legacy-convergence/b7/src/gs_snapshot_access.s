.intel_syntax noprefix
.global _start

.section .rodata
s_usage:    .asciz "USAGE: gs_snapshot_access <collections|fields <collection>>\n"
s_err_unk:  .asciz "ERROR: Unknown snapshot collection\n"
s_cmd_cols: .asciz "collections"
s_cmd_flds: .asciz "fields"

s_cols:
    .ascii "inputs\n"
    .ascii "nodes\n"
    .ascii "edges\n"
    .ascii "effects\n"
    .ascii "boundaries\n"
    .ascii "flow.ports\n"
    .ascii "flow.edges\n"
    .ascii "flow.boundaries\n"
    .ascii "interfaces.facts\n"
    .ascii "interfaces.links\n"
    .asciz "interfaces.checks\n"

c_inputs:   .asciz "inputs"
c_nodes:    .asciz "nodes"
c_edges:    .asciz "edges"
c_effects:  .asciz "effects"
c_bounds:   .asciz "boundaries"
c_fports:   .asciz "flow.ports"
c_fedges:   .asciz "flow.edges"
c_fbounds:  .asciz "flow.boundaries"
c_ifacts:   .asciz "interfaces.facts"
c_ilinks:   .asciz "interfaces.links"
c_ichecks:  .asciz "interfaces.checks"

f_inputs:   .asciz "file\n"
f_nodes:    .asciz "id\nname\nfile\nowner\n"
f_edges:    .asciz "from\nto\n"
f_owner:    .asciz "owner\n"
f_fports:   .asciz "id\nowner\n"
f_ifacts:   .asciz "owner\nid\n"
f_endp:     .asciz "endpoint\n"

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

_start:
    mov r12, [rsp]
    lea r13, [rsp + 8]
    cmp r12, 2
    jl .usage

    mov r14, [r13 + 8]
    mov rdi, r14
    lea rsi, [rip + s_cmd_cols]
    call eq_cstr
    test eax, eax
    jz .chk_flds
    cmp r12, 2
    jne .usage
    lea rsi, [rip + s_cols]
    jmp .ok

.chk_flds:
    mov rdi, r14
    lea rsi, [rip + s_cmd_flds]
    call eq_cstr
    test eax, eax
    jz .usage
    cmp r12, 3
    jne .usage

    mov r15, [r13 + 16]

    mov rdi, r15
    lea rsi, [rip + c_inputs]
    call eq_cstr
    test eax, eax
    jnz .ret_inputs

    mov rdi, r15
    lea rsi, [rip + c_nodes]
    call eq_cstr
    test eax, eax
    jnz .ret_nodes

    mov rdi, r15
    lea rsi, [rip + c_edges]
    call eq_cstr
    test eax, eax
    jnz .ret_edges

    mov rdi, r15
    lea rsi, [rip + c_effects]
    call eq_cstr
    test eax, eax
    jnz .ret_owner

    mov rdi, r15
    lea rsi, [rip + c_bounds]
    call eq_cstr
    test eax, eax
    jnz .ret_owner

    mov rdi, r15
    lea rsi, [rip + c_fports]
    call eq_cstr
    test eax, eax
    jnz .ret_fports

    mov rdi, r15
    lea rsi, [rip + c_fedges]
    call eq_cstr
    test eax, eax
    jnz .ret_edges

    mov rdi, r15
    lea rsi, [rip + c_fbounds]
    call eq_cstr
    test eax, eax
    jnz .ret_owner

    mov rdi, r15
    lea rsi, [rip + c_ifacts]
    call eq_cstr
    test eax, eax
    jnz .ret_ifacts

    mov rdi, r15
    lea rsi, [rip + c_ilinks]
    call eq_cstr
    test eax, eax
    jnz .ret_endp

    mov rdi, r15
    lea rsi, [rip + c_ichecks]
    call eq_cstr
    test eax, eax
    jnz .ret_endp

    mov edi, 2
    lea rsi, [rip + s_err_unk]
    call print_fd
    mov edi, 1
    call gs_sys_exit_group

.ret_inputs: lea rsi, [rip + f_inputs]; jmp .ok
.ret_nodes:  lea rsi, [rip + f_nodes];  jmp .ok
.ret_edges:  lea rsi, [rip + f_edges];  jmp .ok
.ret_owner:  lea rsi, [rip + f_owner];  jmp .ok
.ret_fports: lea rsi, [rip + f_fports]; jmp .ok
.ret_ifacts: lea rsi, [rip + f_ifacts]; jmp .ok
.ret_endp:   lea rsi, [rip + f_endp]

.ok:
    mov edi, 1
    call print_fd
    xor edi, edi
    call gs_sys_exit_group

.usage:
    mov edi, 2
    lea rsi, [rip + s_usage]
    call print_fd
    mov edi, 2
    call gs_sys_exit_group
