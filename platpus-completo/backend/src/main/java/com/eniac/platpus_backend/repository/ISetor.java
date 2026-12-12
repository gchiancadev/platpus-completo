package com.eniac.platpus_backend.repository;

import com.eniac.platpus_backend.domain.Setor;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.UUID;

public interface ISetor extends JpaRepository<Setor, UUID> {
    boolean existsBySigla(String sigla);
    boolean existsBySiglaAndIdNot(String sigla, UUID id);
}
