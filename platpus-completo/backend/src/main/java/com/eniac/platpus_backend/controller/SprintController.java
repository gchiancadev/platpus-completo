
package com.eniac.platpus_backend.controller;

import com.eniac.platpus_backend.dto.*;
import com.eniac.platpus_backend.services.SprintService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/sprint")
public class SprintController {

    private final SprintService sprintServiceservice;

    public SprintController(SprintService sprintServiceservice) {
        this.sprintServiceservice = sprintServiceservice;
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public SprintResponse cadastrar(
            @Valid @RequestBody SprintRequest request) {

        return sprintServiceservice.cadastrar(request);
    }

    @GetMapping("/{id}")
    public SprintResponse buscarPorId(@PathVariable UUID id) {
        return sprintServiceservice.buscarPorId(id);
    }

    @GetMapping
    public List<SprintResponse> listarTodos() {
        return sprintServiceservice.listarTodos();
    }

    @PutMapping("/{id}")
    public SprintResponse atualizarSprint(
            @PathVariable UUID id,
            @Valid @RequestBody SprintRequest request) {

        return sprintServiceservice.atualizar(id, request);
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deletarSprint(@PathVariable UUID id) {
        sprintServiceservice.excluir(id);
    }

    @GetMapping("/projeto/{projetoId}")
    public List<SprintResponse> listarPorProjeto(
            @PathVariable UUID projetoId) {
        return sprintServiceservice.listarPorProjeto(projetoId);
    }
}
