package com.eniac.platpus_backend.repository;

import com.eniac.platpus_backend.domain.Sprint;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface ISprint extends JpaRepository<Sprint, UUID> {

    boolean existByProjetctIdAndNumero(UUID projetctId, Integer numero);

    List<Sprint> findByProjetoIdOrderByNumeroAsc(UUID projetoId);

    Optional<Sprint> findByProjetoIdAndNumero(UUID projetoId, Integer numero);

    boolean existsByProjetoIdAndNumeroAndIdNot(UUID projetctId, Integer numero, UUID id);

    boolean existsByProjetoIdAndNumero(UUID projetctId, Integer numero);
}
