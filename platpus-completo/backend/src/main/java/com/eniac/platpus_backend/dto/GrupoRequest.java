package com.eniac.platpus_backend.dto;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.util.Set;
import java.util.UUID;

public record GrupoRequest(

        @NotBlank(message = "O nome do grupo é obrigatório.")
        @Size(max = 150, message = "O nome deve ter no máximo 150 caracteres.")
        String nome,

        @NotNull(message = "O líder do grupo é obrigatório.")
        UUID liderId,

        @Min(value = 1, message = "A capacidade do grupo deve ser de pelo menos 1 membro.")
        @Max(value = 4, message = "A capacidade do grupo deve ser de no máximo 4 membros.")
        Integer capacidade,

        Set<UUID> membroIds
) {}
