
package com.eniac.platpus_backend.dto;

import com.eniac.platpus_backend.domain.enums.SetorProjeto;
import com.eniac.platpus_backend.domain.enums.StatusProjeto;
import com.eniac.platpus_backend.domain.enums.TipoDeProjeto;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.time.LocalDateTime;
import java.util.Set;
import java.util.UUID;

public record GrupoRequest(


        @NotBlank(message = "O nome do Grupo é obrigatório.")
        @Size(max = 150, message = "O nome deve ter no máximo 150 caracteres.")
        String nome,

        @NotNull(message = "Definir o Lider do projeto é obrigatório.")
        UUID liderId,

        @Min(value = 1, message = "A capacidade do grupo deve ser de pelo menos 1 membro.")
        Integer capacidade,

        @NotNull(message = "O mentor é obrigatório.")
        Set<UUID> mebroIds
) {}
