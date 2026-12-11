package com.eniac.platpus_backend.repository;

import com.eniac.platpus_backend.domain.Grupo;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.UUID;

public interface IGrupo extends JpaRepository<Grupo, UUID> {
}
