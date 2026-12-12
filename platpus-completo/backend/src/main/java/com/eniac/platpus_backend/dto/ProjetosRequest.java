package com.eniac.platpus_backend.dto;

import com.eniac.platpus_backend.domain.enums.SetorProjeto;
import com.eniac.platpus_backend.domain.enums.StatusProjeto;
import com.eniac.platpus_backend.domain.enums.TipoDeProjeto;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.Set;
import java.util.UUID;

public record ProjetosRequest(
        @Size(max = 20, message = "O código do projeto deve ter no máximo 20 caracteres.")
        String id_desafio,

        @NotBlank(message = "O nome do projeto é obrigatório.")
        @Size(max = 150, message = "O nome deve ter no máximo 150 caracteres.")
        String nome,

        @NotNull(message = "O setor do projeto é obrigatório.")
        UUID setorId,
        SetorProjeto setorProjeto,

        @NotNull(message = "A data de início é obrigatória.")
        LocalDate dataInicio,

        @NotNull(message = "O prazo é obrigatório.")
        LocalDateTime prazo,

        @NotNull(message = "O responsável é obrigatório.")
        UUID responsavelId,

        @NotNull(message = "O mentor é obrigatório.")
        UUID mentorId,

        UUID liderPmoId,
        UUID grupoId,
        Set<UUID> supervisoresIds,
        String descricao,
        String pastaDrive,
        String arquivosJson,

        @NotNull(message = "O tipo do projeto é obrigatório.")
        TipoDeProjeto tipoDeProjeto,

        @NotNull(message = "O status do projeto é obrigatório.")
        StatusProjeto status
) {}
