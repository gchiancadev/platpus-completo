package com.eniac.platpus_backend.controller;


import com.eniac.platpus_backend.dto.ProjetosRequest;
import com.eniac.platpus_backend.dto.ProjetosResponse;
import com.eniac.platpus_backend.services.ProjetosService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/projetos")
public class ProjetosController {

    private final ProjetosService projetosService;

    public ProjetosController(ProjetosService projetosService) {
        this.projetosService = projetosService;
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public ProjetosResponse cadastrar(
            @Valid @RequestBody ProjetosRequest projetosRequest) {
        return projetosService.cadastrar(projetosRequest);
    }

    @GetMapping("/{id}")
    public ProjetosResponse buscarPorId(@PathVariable UUID id) {
        return projetosService.buscarPorId(id);
    }


    @GetMapping
    public List<ProjetosResponse> listarTodos() {
        return projetosService.listarTodos();
    }

    @PutMapping("/{id}")
    public ProjetosResponse atualizarProjeto(
            @PathVariable UUID id,
            @Valid @RequestBody ProjetosRequest request) {

        return projetosService.atualizarProjeto(id, request);
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deleteProjeto(@PathVariable UUID id) {
        projetosService.deleteProjeto(id);
    }
}

