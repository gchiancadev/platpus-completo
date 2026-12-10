
package com.eniac.platpus_backend.services;

import com.eniac.platpus_backend.domain.Grupo;
import com.eniac.platpus_backend.domain.Projetos;
import com.eniac.platpus_backend.domain.Usuarios;
import com.eniac.platpus_backend.domain.enums.Perfil;
import com.eniac.platpus_backend.dto.GrupoRequest;
import com.eniac.platpus_backend.dto.GrupoResponse;
import com.eniac.platpus_backend.dto.ProjetosRequest;
import com.eniac.platpus_backend.dto.ProjetosResponse;
import com.eniac.platpus_backend.exception.ConflitoException;
import com.eniac.platpus_backend.exception.RecursoNaoEncontradoException;
import com.eniac.platpus_backend.repository.IGrupo;
import com.eniac.platpus_backend.repository.IProjetos;
import com.eniac.platpus_backend.repository.IUsuarios;
import jakarta.transaction.Transactional;
import org.springframework.stereotype.Service;

import java.util.HashSet;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;

@Service
public class GrupoService {

    private final IGrupo iGrupo;
    private final IUsuarios iUsuarios;

    public GrupoService(
            IGrupo iGrupo,
            IUsuarios iUsuarios
    ) {
        this.iGrupo = iGrupo;
        this.iUsuarios = iUsuarios;
    }

    // BUSCAR GRUPO
    private Grupo buscarGrupo(UUID grupoId) {

        if (grupoId == null) {
            return null;
        }

        return iGrupo.findById(grupoId)
                .orElseThrow(() ->
                        new RecursoNaoEncontradoException(
                                "Grupo não encontrado."
                        )
                );
    }

    // BUSCAR Grupo PELO ID
    private Grupo buscarGrupoId(UUID grupoId) {

        if (grupoId == null) {
            throw new IllegalArgumentException(
                    "O ID do Grupo é obrigatório."
            );
        }

        return iGrupo.findById(grupoId)
                .orElseThrow(() ->
                        new RecursoNaoEncontradoException(
                                "Grupo não encontrado."
                        )
                );
    }
    // BUSCAR Usuario PELO ID
    private Usuarios buscarUsuarioId(UUID usuarioId) {

        if (usuarioId == null) {
            throw new IllegalArgumentException(
                    "O ID do Usuario é obrigatório."
            );
        }

        return iUsuarios.findById(usuarioId)
                .orElseThrow(() ->
                        new RecursoNaoEncontradoException(
                                "Usuario não encontrado."
                        )
                );
    }


    // VALIDAR MENTOR
    private Usuarios validarLider(UUID liderId) {
            Usuarios lider = buscarUsuarioId(liderId);
            if (lider.getPerfil() != Perfil.ESTAGIARIO) {
                throw new ConflitoException("O Lider deve possuir perfil de Estagiario.");
            }
            return lider;
    }

    // CADASTRAR PROJETO
    @Transactional
    public GrupoResponse cadastrar(GrupoRequest request) {

        Usuarios lider = iUsuarios.findById(request.liderId())
                .orElseThrow(() -> new RecursoNaoEncontradoException("Lider não encontrado"));

        if (lider.getPerfil() != Perfil.ESTAGIARIO) {
            throw new ConflitoException("O lider do grupo deve ser um estagiario.");
        }

        int capacidade = request.capacidade() != null ? request.capacidade() : 4;

        Set<Usuarios> membros = new HashSet<>();

        if (request.mebroIds() != null && !request.mebroIds().isEmpty()) {
            List<Usuarios> encrontados = iUsuarios.findAllById(request.mebroIds());

            if (encrontados.size() != request.mebroIds().size()) {
                throw new ConflitoException("Um ou mais membro não foram encontrado.");
            }
            if (encrontados.size() > capacidade) {
                throw new ConflitoException("Quantidade de membro excede a capacidade.");
            }
            membros.addAll(encrontados);
        }
        Grupo grupo = new Grupo();

        grupo.setNome(request.nome());
        grupo.setLider(lider);
        grupo.setCapacidade(capacidade);
        grupo.setMembros(membros);

        Grupo grupoSalvo = iGrupo.save(grupo);

        return GrupoResponse.fromEntity(grupoSalvo);

    }
    // LISTAR TODOS
    @Transactional
    public List<GrupoResponse> listarTodos() {

        return iGrupo.findAll()
                .stream()
                .map(GrupoResponse::fromEntity)
                .toList();
    }

    // BUSCAR POR ID
    @Transactional
    public GrupoResponse buscarPorId(UUID id) {

        Grupo grupo = iGrupo.findById(id)
                .orElseThrow(() ->
                        new RecursoNaoEncontradoException(
                                "Grupo não encontrado."
                        )
                );

        return GrupoResponse.fromEntity(grupo);
    }
    private Set<Usuarios> buscarEValidarMembros(Set<UUID> membrosIds, int capacidade) {
        Set<Usuarios> membros = new HashSet<>();
        if (membrosIds != null && !membrosIds.isEmpty()) {
            List<Usuarios> encontrados = iUsuarios.findAllById(membrosIds);
            if (encontrados.size() != membrosIds.size()) {
                throw new RecursoNaoEncontradoException("Um ou mais membros não foram encontrados.");
            }
            if (encontrados.size() > capacidade) {
                throw new ConflitoException("Quantidade de membros excede a capacidade do grupo.");
            }
            membros.addAll(encontrados);
        }
        return membros;
    }

    // ATUALIZAR Grupo
    @Transactional
    public GrupoResponse atualizarGrupo(
            UUID id,
            GrupoRequest request
    ) {

        Grupo grupo = iGrupo.findById(id)
                .orElseThrow(() ->
                        new RecursoNaoEncontradoException(
                                "Grupo não encontrado."
                        )
                );

        Usuarios lider = validarLider(request.liderId());
        int capacidade = request.capacidade() != null ? request.capacidade() : grupo.getCapacidade();
        Set<Usuarios> membros = buscarEValidarMembros(request.mebroIds(), capacidade);

        grupo.setNome(request.nome());
        grupo.setLider(lider);
        grupo.setCapacidade(capacidade);
        grupo.setMembros(membros);


        return GrupoResponse.fromEntity(grupo);
    }

    // EXCLUIR Grupo
    @Transactional
    public void deleteGrupo(UUID id) {

        Grupo grupo = iGrupo.findById(id)
                .orElseThrow(() ->
                        new RecursoNaoEncontradoException(
                                "Grupo não encontrado."
                        )
                );

        iGrupo.delete(grupo);
    }
}
