package com.eniac.platpus_backend.dto;

import com.eniac.platpus_backend.domain.enums.StatusSprint;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.time.LocalDateTime;
import java.util.UUID;

public record SprintRequest(

        @NotBlank(message = "O nome da sprint é obrigatório.")
        @Size(max = 150, message = "O nome deve ter no máximo 150 caracteres.")
        String sprintName,

        @NotNull(message = "O projeto da sprint é obrigatório.")
        UUID projetoId,

        @NotNull(message = "O número da sprint é obrigatório.")
        @Min(value = 1, message = "O número da sprint deve ser maior ou igual a 1.")
        Integer numero,

        StatusSprint statusSprint,

        LocalDateTime dataInicio,

        LocalDateTime dataFim
) {}
