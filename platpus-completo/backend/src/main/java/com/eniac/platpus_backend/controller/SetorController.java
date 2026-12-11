package com.eniac.platpus_backend.controller;

import com.eniac.platpus_backend.dto.SetorResponse;
import com.eniac.platpus_backend.repository.ISetor;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

// Lista os setores (usado no formulário de cadastro de usuários)
@RestController
@RequestMapping("/api/setores")
public class SetorController {

    private final ISetor iSetor;

    public SetorController(ISetor iSetor) {
        this.iSetor = iSetor;
    }

    @GetMapping
    public List<SetorResponse> listarTodos() {
        return iSetor.findAll()
                .stream()
                .map(SetorResponse::fromEntity)
                .toList();
    }
}
