package com.eniac.platpus_backend.repository;

import com.eniac.platpus_backend.domain.Usuarios;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;
import java.util.UUID;

public interface IUsuarios extends JpaRepository<Usuarios, UUID> {
    boolean existsByEmail(String email);
    boolean existsByRa(String ra);

    Optional<Usuarios> findByRa(String ra);

    Optional<Usuarios> findByEmail(String email);

    Optional<Usuarios> findByAuthUserId(UUID authUserId);


    boolean existsBySetorId(UUID setorId);
}
