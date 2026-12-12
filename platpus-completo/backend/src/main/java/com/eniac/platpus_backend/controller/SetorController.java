package com.eniac.platpus_backend.controller;

import com.eniac.platpus_backend.dto.SetorRequest;
import com.eniac.platpus_backend.dto.SetorResponse;
import com.eniac.platpus_backend.services.SetorService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/setores")
public class SetorController {
    private final SetorService service;

    public SetorController(SetorService service) { this.service = service; }

    @GetMapping
    public List<SetorResponse> listarTodos() { return service.listar(); }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public SetorResponse criar(@Valid @RequestBody SetorRequest request) { return service.criar(request); }

    @PutMapping("/{id}")
    public SetorResponse atualizar(@PathVariable UUID id, @Valid @RequestBody SetorRequest request) {
        return service.atualizar(id, request);
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void excluir(@PathVariable UUID id) { service.excluir(id); }
}
