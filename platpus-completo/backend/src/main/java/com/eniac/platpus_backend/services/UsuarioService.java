
package com.eniac.platpus_backend.services;

import com.eniac.platpus_backend.domain.Setor;
import com.eniac.platpus_backend.domain.Projetos;
import com.eniac.platpus_backend.domain.Usuarios;
import com.eniac.platpus_backend.dto.UsuariosRequest;
import com.eniac.platpus_backend.dto.UsuariosResponse;
import com.eniac.platpus_backend.exception.ConflitoException;
import com.eniac.platpus_backend.exception.RecursoNaoEncontradoException;
import com.eniac.platpus_backend.repository.ISetor;
import com.eniac.platpus_backend.repository.IUsuarios;
import com.eniac.platpus_backend.repository.IProjetos;

import jakarta.transaction.Transactional;
import org.springframework.stereotype.Service;

import java.util.List;
import java.util.UUID;

@Service
public class UsuarioService {

    private final IUsuarios iUsuarios;
    private final ISetor iSetor;
    private final IProjetos iProjetos;

    public UsuarioService(IUsuarios iUsuarios, ISetor iSetor, IProjetos iProjetos) {
        this.iUsuarios = iUsuarios;
        this.iSetor = iSetor;
        this.iProjetos = iProjetos;
    }

    // BUSCAR SETOR
    private Setor buscarSetor(UUID setorId) {

        if (setorId == null) {
            return null;
        }

        return iSetor.findById(setorId)
                .orElseThrow(() ->
                        new RecursoNaoEncontradoException("Setor não encontrado.")
                );
    }

    private void validarEmailInstitucional(String email) {
        String normalizado = email == null ? "" : email.trim().toLowerCase(java.util.Locale.ROOT);
        if (!normalizado.endsWith("@eniac.edu.br") && !normalizado.endsWith("@eniac.br")) {
            throw new IllegalArgumentException("Utilize seu e-mail institucional @eniac.edu.br ou @eniac.br.");
        }
    }

    private java.util.Set<Projetos> buscarProjetos(java.util.Set<java.util.UUID> ids) {
        if (ids == null || ids.isEmpty()) return new java.util.HashSet<>();
        var encontrados = iProjetos.findAllById(ids);
        if (encontrados.size() != ids.size()) {
            throw new RecursoNaoEncontradoException("Um ou mais projetos não foram encontrados.");
        }
        return new java.util.HashSet<>(encontrados);
    }

    // CADASTRAR USUARIO
    @Transactional
    public UsuariosResponse cadastrar(UsuariosRequest usuariosRequest) {

        validarEmailInstitucional(usuariosRequest.email());

        if (iUsuarios.existsByRa(usuariosRequest.ra())) {
            throw new ConflitoException(
                    "Já existe um usuário cadastrado com esse RA."
            );
        }

        if (iUsuarios.existsByEmail(usuariosRequest.email())) {
            throw new ConflitoException(
                    "Já existe um usuário cadastrado com esse email."
            );
        }

        Setor setor = buscarSetor(usuariosRequest.setorId());
        java.util.Set<Projetos> projetos = buscarProjetos(usuariosRequest.projetoIds());

        Usuarios usuarios = usuariosRequest.toEntity(setor, projetos);

        Usuarios usuariosSalvo = iUsuarios.save(usuarios);

        return UsuariosResponse.fromEntity(usuariosSalvo);
    }

    // LISTAR TODOS
    @Transactional
    public List<UsuariosResponse> listarTodos() {

        return iUsuarios.findAll()
                .stream()
                .map(UsuariosResponse::fromEntity)
                .toList();
    }

    // BUSCAR POR RA
    @Transactional
    public UsuariosResponse buscarPorRA(String ra) {

        Usuarios usuarios = iUsuarios.findByRa(ra)
                .orElseThrow(() -> new RecursoNaoEncontradoException(
                        "Usuário não encontrado."
                ));

        return UsuariosResponse.fromEntity(usuarios);
    }

    // ATUALIZAR USUARIO
    @Transactional
    public UsuariosResponse atualizarUsuarios(
            String ra, UsuariosRequest request) {

        Usuarios usuarios = iUsuarios.findByRa(ra)
                .orElseThrow(() -> new RecursoNaoEncontradoException(
                        "Usuário não encontrado."
                ));

        validarEmailInstitucional(request.email());
        if (!usuarios.getEmail().equalsIgnoreCase(request.email())) {
            throw new ConflitoException(
                    "O e-mail institucional não pode ser alterado."
            );
        }

        Setor setor = buscarSetor(request.setorId());
        java.util.Set<Projetos> projetos = buscarProjetos(request.projetoIds());

        request.preencher(usuarios, setor, projetos);

        Usuarios usuariosAtualizado = iUsuarios.save(usuarios);

        return UsuariosResponse.fromEntity(usuariosAtualizado);
    }

    // EXCLUIR USUARIO
    @Transactional
    public void deleteUsuarios(String ra) {

        Usuarios usuarios = iUsuarios.findByRa(ra)
                .orElseThrow(() -> new RecursoNaoEncontradoException(
                        "Usuário não encontrado."
                ));

        iUsuarios.delete(usuarios);
    }
}
