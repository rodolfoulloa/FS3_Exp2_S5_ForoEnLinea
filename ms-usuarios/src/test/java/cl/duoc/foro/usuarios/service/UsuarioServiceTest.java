package cl.duoc.foro.usuarios.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import cl.duoc.foro.usuarios.event.EventoEntidad;
import cl.duoc.foro.usuarios.event.TipoEvento;
import cl.duoc.foro.usuarios.exception.ConflictoException;
import cl.duoc.foro.usuarios.exception.CredencialesInvalidasException;
import cl.duoc.foro.usuarios.exception.RecursoNoEncontradoException;
import cl.duoc.foro.usuarios.exception.ReglaNegocioException;
import cl.duoc.foro.usuarios.model.Rol;
import cl.duoc.foro.usuarios.model.Usuario;
import cl.duoc.foro.usuarios.repository.RolRepository;
import cl.duoc.foro.usuarios.repository.UsuarioRepository;
import java.util.List;
import java.util.Optional;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;

/** Reglas de negocio de usuarios: unicidad, último admin, cambio de contraseña y eventos (Observer). */
@ExtendWith(MockitoExtension.class)
class UsuarioServiceTest {

    @Mock
    private UsuarioRepository usuarioRepository;

    @Mock
    private RolRepository rolRepository;

    @Mock
    private ApplicationEventPublisher publicador;

    private final PasswordEncoder encoder = new BCryptPasswordEncoder();
    private UsuarioService servicio;

    private final Rol rolAdmin = new Rol(Rol.ADMIN, "Admin");
    private final Rol rolUsuario = new Rol(Rol.USUARIO, "Usuario");

    @BeforeEach
    void setUp() {
        servicio = new UsuarioService(usuarioRepository, rolRepository, encoder, publicador);
    }

    private Usuario nuevo() {
        return Usuario.builder().nombre("Ana Prueba").alias("ana.prueba").email("ana@correo.cl")
                .passwordHash("hash").rol(rolUsuario).build();
    }

    @Test
    void crear_guardaYPublicaEventoCreado() {
        when(usuarioRepository.save(any(Usuario.class))).thenAnswer(inv -> {
            Usuario u = inv.getArgument(0);
            u.setId(7L);
            return u;
        });

        Usuario creado = servicio.crear(nuevo());

        assertThat(creado.getId()).isEqualTo(7L);
        ArgumentCaptor<EventoEntidad> captor = ArgumentCaptor.forClass(EventoEntidad.class);
        verify(publicador).publishEvent(captor.capture());
        assertThat(captor.getValue().tipo()).isEqualTo(TipoEvento.CREADO);
        assertThat(captor.getValue().recurso()).isEqualTo("usuario");
    }

    @Test
    void crear_conEmailRepetido_lanza409() {
        when(usuarioRepository.existsByEmailIgnoreCase("ana@correo.cl")).thenReturn(true);

        assertThatThrownBy(() -> servicio.crear(nuevo()))
                .isInstanceOf(ConflictoException.class)
                .hasMessage("El email ana@correo.cl ya está registrado");
        verify(usuarioRepository, never()).save(any());
    }

    @Test
    void crear_conAliasRepetido_lanza409() {
        when(usuarioRepository.existsByAliasIgnoreCase("ana.prueba")).thenReturn(true);

        assertThatThrownBy(() -> servicio.crear(nuevo())).hasMessage("El alias ana.prueba ya está en uso");
    }

    @Test
    void actualizar_soloCopiaLosDatosDelPerfil() {
        Usuario existente = Usuario.builder().id(3L).nombre("Vale").alias("vale").email("v@c.cl")
                .passwordHash("hash-original").rol(rolUsuario).build();
        when(usuarioRepository.findById(3L)).thenReturn(Optional.of(existente));
        when(usuarioRepository.save(existente)).thenReturn(existente);

        Usuario cambios = Usuario.builder().nombre("Valentina Soto").alias("vale.soto")
                .email("valentina@correo.cl").biografia("Nueva bio").passwordHash("otro").rol(rolAdmin).build();
        Usuario resultado = servicio.actualizar(3L, cambios);

        assertThat(resultado.getNombre()).isEqualTo("Valentina Soto");
        assertThat(resultado.getBiografia()).isEqualTo("Nueva bio");
        assertThat(resultado.getPasswordHash()).isEqualTo("hash-original");
        assertThat(resultado.getRol()).isSameAs(rolUsuario);
    }

    @Test
    void cambiarRol_alUltimoAdmin_lanzaReglaDeNegocio() {
        Usuario admin = Usuario.builder().id(1L).nombre("Camila").alias("camila").email("c@a.cl")
                .rol(rolAdmin).build();
        when(usuarioRepository.findById(1L)).thenReturn(Optional.of(admin));
        when(rolRepository.findByNombreIgnoreCase("USUARIO")).thenReturn(Optional.of(rolUsuario));
        when(usuarioRepository.findByRolNombreIgnoreCaseOrderByIdAsc(Rol.ADMIN)).thenReturn(List.of(admin));

        assertThatThrownBy(() -> servicio.cambiarRol(1L, "USUARIO"))
                .isInstanceOf(ReglaNegocioException.class)
                .hasMessageContaining("último administrador");
    }

    @Test
    void cambiarPassword_conActualIncorrecta_lanza401() {
        Usuario u = Usuario.builder().id(3L).passwordHash(encoder.encode("Foro#2025")).rol(rolUsuario).build();
        when(usuarioRepository.findById(3L)).thenReturn(Optional.of(u));

        assertThatThrownBy(() -> servicio.cambiarPassword(3L, "Mala#2025", "Nueva#2025"))
                .isInstanceOf(CredencialesInvalidasException.class);
    }

    @Test
    void cambiarPassword_ok_guardaElNuevoHash() {
        Usuario u = Usuario.builder().id(3L).passwordHash(encoder.encode("Foro#2025")).rol(rolUsuario).build();
        when(usuarioRepository.findById(3L)).thenReturn(Optional.of(u));

        servicio.cambiarPassword(3L, "Foro#2025", "Nueva#2025");

        assertThat(encoder.matches("Nueva#2025", u.getPasswordHash())).isTrue();
        verify(usuarioRepository).save(u);
    }

    // ===== Listado y búsqueda =====

    private Usuario usuario(Long id, String alias, Rol rol) {
        return Usuario.builder().id(id).nombre(alias).alias(alias).email(alias + "@correo.cl")
                .passwordHash("hash").rol(rol).build();
    }

    @Test
    void listar_sinFiltros_devuelveTodos() {
        List<Usuario> todos = List.of(usuario(1L, "camila", rolAdmin), usuario(3L, "vale", rolUsuario));
        when(usuarioRepository.findAll()).thenReturn(todos);

        assertThat(servicio.listar(null, null)).isEqualTo(todos);
    }

    @Test
    void listar_conFiltrosEnBlanco_devuelveTodos() {
        when(usuarioRepository.findAll()).thenReturn(List.of());

        assertThat(servicio.listar("  ", "  ")).isEmpty();
        verify(usuarioRepository).findAll();
    }

    @Test
    void listar_porTexto_buscaConElTextoSinEspacios() {
        Usuario vale = usuario(3L, "vale", rolUsuario);
        when(usuarioRepository.buscarPorTexto("vale")).thenReturn(List.of(vale));

        assertThat(servicio.listar(null, "  vale  ")).containsExactly(vale);
    }

    @Test
    void listar_porTextoYRol_filtraLosResultadosPorRol() {
        Usuario camila = usuario(1L, "camila", rolAdmin);
        Usuario vale = usuario(3L, "vale", rolUsuario);
        when(usuarioRepository.buscarPorTexto("a")).thenReturn(List.of(camila, vale));

        assertThat(servicio.listar("admin", "a")).containsExactly(camila);
        assertThat(servicio.listar(" ", "a")).containsExactly(camila, vale);
    }

    @Test
    void listar_soloPorRol_usaLaConsultaPorRol() {
        Usuario camila = usuario(1L, "camila", rolAdmin);
        when(usuarioRepository.findByRolNombreIgnoreCaseOrderByIdAsc("ADMIN")).thenReturn(List.of(camila));

        assertThat(servicio.listar(" ADMIN ", null)).containsExactly(camila);
        verify(usuarioRepository, never()).findAll();
    }

    @Test
    void obtenerPorId_inexistente_lanza404() {
        when(usuarioRepository.findById(99L)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> servicio.obtenerPorId(99L))
                .isInstanceOf(RecursoNoEncontradoException.class)
                .hasMessageContaining("99");
    }

    @Test
    void buscarRol_existente_devuelveElRol() {
        when(rolRepository.findByNombreIgnoreCase("admin")).thenReturn(Optional.of(rolAdmin));

        assertThat(servicio.buscarRol("admin")).isSameAs(rolAdmin);
    }

    @Test
    void buscarRol_inexistente_lanzaReglaDeNegocio() {
        when(rolRepository.findByNombreIgnoreCase("SUPERADMIN")).thenReturn(Optional.empty());

        assertThatThrownBy(() -> servicio.buscarRol("SUPERADMIN"))
                .isInstanceOf(ReglaNegocioException.class)
                .hasMessage("No existe el rol SUPERADMIN");
    }

    @Test
    void contarPorRol_devuelveLaCantidadDeUsuarios() {
        when(usuarioRepository.findByRolNombreIgnoreCaseOrderByIdAsc(Rol.USUARIO))
                .thenReturn(List.of(usuario(3L, "vale", rolUsuario), usuario(4L, "mati", rolUsuario)));

        assertThat(servicio.contarPorRol(Rol.USUARIO)).isEqualTo(2L);
    }

    @Test
    void cifrar_generaUnHashBCryptVerificable() {
        String hash = servicio.cifrar("Foro#2025");

        assertThat(hash).isNotEqualTo("Foro#2025");
        assertThat(encoder.matches("Foro#2025", hash)).isTrue();
    }

    // ===== Unicidad al actualizar (excluye al propio usuario) =====

    @Test
    void actualizar_conEmailDeOtroUsuario_lanza409() {
        Usuario existente = usuario(3L, "vale", rolUsuario);
        when(usuarioRepository.findById(3L)).thenReturn(Optional.of(existente));
        when(usuarioRepository.existsByEmailIgnoreCaseAndIdNot("camila@correo.cl", 3L)).thenReturn(true);

        Usuario cambios = Usuario.builder().nombre("Vale").alias("vale").email("camila@correo.cl").build();

        assertThatThrownBy(() -> servicio.actualizar(3L, cambios))
                .isInstanceOf(ConflictoException.class)
                .hasMessage("El email camila@correo.cl ya está registrado");
        verify(usuarioRepository, never()).save(any());
    }

    @Test
    void actualizar_conAliasDeOtroUsuario_lanza409() {
        Usuario existente = usuario(3L, "vale", rolUsuario);
        when(usuarioRepository.findById(3L)).thenReturn(Optional.of(existente));
        when(usuarioRepository.existsByAliasIgnoreCaseAndIdNot("camila", 3L)).thenReturn(true);

        Usuario cambios = Usuario.builder().nombre("Vale").alias("camila").email("vale@correo.cl").build();

        assertThatThrownBy(() -> servicio.actualizar(3L, cambios))
                .isInstanceOf(ConflictoException.class)
                .hasMessage("El alias camila ya está en uso");
    }

    @Test
    void actualizar_publicaEventoActualizado() {
        Usuario existente = usuario(3L, "vale", rolUsuario);
        when(usuarioRepository.findById(3L)).thenReturn(Optional.of(existente));
        when(usuarioRepository.save(existente)).thenReturn(existente);

        servicio.actualizar(3L, usuario(null, "vale.soto", rolUsuario));

        ArgumentCaptor<EventoEntidad> captor = ArgumentCaptor.forClass(EventoEntidad.class);
        verify(publicador).publishEvent(captor.capture());
        assertThat(captor.getValue().tipo()).isEqualTo(TipoEvento.ACTUALIZADO);
        assertThat(captor.getValue().id()).isEqualTo(3L);
    }

    // ===== Cambio de rol =====

    @Test
    void cambiarRol_deUsuarioAAdmin_guardaYPublicaEvento() {
        Usuario vale = usuario(3L, "vale", rolUsuario);
        when(usuarioRepository.findById(3L)).thenReturn(Optional.of(vale));
        when(rolRepository.findByNombreIgnoreCase("ADMIN")).thenReturn(Optional.of(rolAdmin));
        when(usuarioRepository.save(vale)).thenReturn(vale);

        Usuario resultado = servicio.cambiarRol(3L, "ADMIN");

        assertThat(resultado.getRol()).isSameAs(rolAdmin);
        ArgumentCaptor<EventoEntidad> captor = ArgumentCaptor.forClass(EventoEntidad.class);
        verify(publicador).publishEvent(captor.capture());
        assertThat(captor.getValue().tipo()).isEqualTo(TipoEvento.ACTUALIZADO);
    }

    @Test
    void cambiarRol_deAdminAUsuario_conOtroAdminActivo_sePermite() {
        Usuario camila = usuario(1L, "camila", rolAdmin);
        Usuario diego = usuario(2L, "diego", rolAdmin);
        when(usuarioRepository.findById(1L)).thenReturn(Optional.of(camila));
        when(rolRepository.findByNombreIgnoreCase("USUARIO")).thenReturn(Optional.of(rolUsuario));
        when(usuarioRepository.findByRolNombreIgnoreCaseOrderByIdAsc(Rol.ADMIN)).thenReturn(List.of(camila, diego));
        when(usuarioRepository.save(camila)).thenReturn(camila);

        assertThat(servicio.cambiarRol(1L, "USUARIO").getRol()).isSameAs(rolUsuario);
    }

    @Test
    void cambiarRol_alUltimoAdminActivo_ignoraAdminsDesactivados() {
        Usuario camila = usuario(1L, "camila", rolAdmin);
        Usuario diego = usuario(2L, "diego", rolAdmin);
        diego.setActivo(false);
        when(usuarioRepository.findById(1L)).thenReturn(Optional.of(camila));
        when(rolRepository.findByNombreIgnoreCase("USUARIO")).thenReturn(Optional.of(rolUsuario));
        when(usuarioRepository.findByRolNombreIgnoreCaseOrderByIdAsc(Rol.ADMIN)).thenReturn(List.of(camila, diego));

        assertThatThrownBy(() -> servicio.cambiarRol(1L, "USUARIO"))
                .isInstanceOf(ReglaNegocioException.class);
        assertThat(camila.getRol()).isSameAs(rolAdmin);
    }

    @Test
    void cambiarRol_deAdminAAdmin_noCuentaAdministradores() {
        Usuario camila = usuario(1L, "camila", rolAdmin);
        when(usuarioRepository.findById(1L)).thenReturn(Optional.of(camila));
        when(rolRepository.findByNombreIgnoreCase("ADMIN")).thenReturn(Optional.of(rolAdmin));
        when(usuarioRepository.save(camila)).thenReturn(camila);

        assertThat(servicio.cambiarRol(1L, "ADMIN").esAdmin()).isTrue();
        verify(usuarioRepository, never()).findByRolNombreIgnoreCaseOrderByIdAsc(any());
    }

    // ===== Cambio de estado =====

    @Test
    void cambiarEstado_desactivarUsuarioNormal_guardaYPublicaEvento() {
        Usuario vale = usuario(3L, "vale", rolUsuario);
        when(usuarioRepository.findById(3L)).thenReturn(Optional.of(vale));
        when(usuarioRepository.save(vale)).thenReturn(vale);

        Usuario resultado = servicio.cambiarEstado(3L, false);

        assertThat(resultado.getActivo()).isFalse();
        verify(publicador).publishEvent(any(EventoEntidad.class));
    }

    @Test
    void cambiarEstado_desactivarAlUltimoAdmin_lanzaReglaDeNegocio() {
        Usuario camila = usuario(1L, "camila", rolAdmin);
        when(usuarioRepository.findById(1L)).thenReturn(Optional.of(camila));
        when(usuarioRepository.findByRolNombreIgnoreCaseOrderByIdAsc(Rol.ADMIN)).thenReturn(List.of(camila));

        assertThatThrownBy(() -> servicio.cambiarEstado(1L, false))
                .isInstanceOf(ReglaNegocioException.class)
                .hasMessage("No se puede desactivar al último administrador activo");
        assertThat(camila.getActivo()).isTrue();
    }

    @Test
    void cambiarEstado_desactivarAdminConOtroAdminActivo_sePermite() {
        Usuario camila = usuario(1L, "camila", rolAdmin);
        Usuario diego = usuario(2L, "diego", rolAdmin);
        when(usuarioRepository.findById(2L)).thenReturn(Optional.of(diego));
        when(usuarioRepository.findByRolNombreIgnoreCaseOrderByIdAsc(Rol.ADMIN)).thenReturn(List.of(camila, diego));
        when(usuarioRepository.save(diego)).thenReturn(diego);

        assertThat(servicio.cambiarEstado(2L, false).getActivo()).isFalse();
    }

    @Test
    void cambiarEstado_activarAdmin_noValidaElUltimoAdmin() {
        Usuario camila = usuario(1L, "camila", rolAdmin);
        camila.setActivo(false);
        when(usuarioRepository.findById(1L)).thenReturn(Optional.of(camila));
        when(usuarioRepository.save(camila)).thenReturn(camila);

        assertThat(servicio.cambiarEstado(1L, true).getActivo()).isTrue();
        verify(usuarioRepository, never()).findByRolNombreIgnoreCaseOrderByIdAsc(any());
    }

    // ===== Eliminación =====

    @Test
    void eliminar_usuarioNormal_borraYPublicaEventoEliminado() {
        when(usuarioRepository.findById(3L)).thenReturn(Optional.of(usuario(3L, "vale", rolUsuario)));
        when(usuarioRepository.existsById(3L)).thenReturn(true);

        servicio.eliminar(3L);

        verify(usuarioRepository).deleteById(3L);
        ArgumentCaptor<EventoEntidad> captor = ArgumentCaptor.forClass(EventoEntidad.class);
        verify(publicador).publishEvent(captor.capture());
        assertThat(captor.getValue().tipo()).isEqualTo(TipoEvento.ELIMINADO);
        assertThat(captor.getValue().id()).isEqualTo(3L);
    }

    @Test
    void eliminar_alUltimoAdmin_lanzaReglaDeNegocio() {
        Usuario camila = usuario(1L, "camila", rolAdmin);
        when(usuarioRepository.findById(1L)).thenReturn(Optional.of(camila));
        when(usuarioRepository.findByRolNombreIgnoreCaseOrderByIdAsc(Rol.ADMIN)).thenReturn(List.of(camila));

        assertThatThrownBy(() -> servicio.eliminar(1L))
                .isInstanceOf(ReglaNegocioException.class)
                .hasMessage("No se puede eliminar al último administrador activo");
        verify(usuarioRepository, never()).deleteById(any());
    }

    @Test
    void eliminar_adminConOtroAdminActivo_sePermite() {
        Usuario camila = usuario(1L, "camila", rolAdmin);
        Usuario diego = usuario(2L, "diego", rolAdmin);
        when(usuarioRepository.findById(2L)).thenReturn(Optional.of(diego));
        when(usuarioRepository.findByRolNombreIgnoreCaseOrderByIdAsc(Rol.ADMIN)).thenReturn(List.of(camila, diego));
        when(usuarioRepository.existsById(2L)).thenReturn(true);

        servicio.eliminar(2L);

        verify(usuarioRepository).deleteById(2L);
    }

    @Test
    void eliminar_inexistente_lanza404() {
        when(usuarioRepository.findById(99L)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> servicio.eliminar(99L)).isInstanceOf(RecursoNoEncontradoException.class);
        verify(usuarioRepository, never()).deleteById(any());
    }

    @Test
    void eliminar_siOtraSolicitudLoBorroAntes_lanza404() {
        when(usuarioRepository.findById(3L)).thenReturn(Optional.of(usuario(3L, "vale", rolUsuario)));
        when(usuarioRepository.existsById(3L)).thenReturn(false);

        assertThatThrownBy(() -> servicio.eliminar(3L)).isInstanceOf(RecursoNoEncontradoException.class);
        verify(usuarioRepository, never()).deleteById(any());
        verify(publicador, never()).publishEvent(any());
    }

    // ===== El último administrador activo: un ADMIN inactivo no se protege =====

    private Usuario adminInactivo() {
        return Usuario.builder().id(4L).nombre("Diego").alias("diego").email("diego@correo.cl")
                .passwordHash("hash").rol(rolAdmin).activo(false).build();
    }

    @Test
    void eliminar_adminInactivo_sePermiteAunqueQuedeUnSoloAdminActivo() {
        when(usuarioRepository.findById(4L)).thenReturn(Optional.of(adminInactivo()));
        when(usuarioRepository.existsById(4L)).thenReturn(true);

        servicio.eliminar(4L);

        verify(usuarioRepository).deleteById(4L);
    }

    @Test
    void cambiarRol_adminInactivo_aUsuario_sePermite() {
        Usuario diego = adminInactivo();
        when(usuarioRepository.findById(4L)).thenReturn(Optional.of(diego));
        when(rolRepository.findByNombreIgnoreCase("USUARIO")).thenReturn(Optional.of(rolUsuario));
        when(usuarioRepository.save(diego)).thenReturn(diego);

        assertThat(servicio.cambiarRol(4L, "USUARIO").getRol()).isSameAs(rolUsuario);
    }

    @Test
    void cambiarEstado_desactivarAdminYaInactivo_sePermite() {
        Usuario diego = adminInactivo();
        when(usuarioRepository.findById(4L)).thenReturn(Optional.of(diego));
        when(usuarioRepository.save(diego)).thenReturn(diego);

        assertThat(servicio.cambiarEstado(4L, false).getActivo()).isFalse();
    }

    @Test
    void listar_conTextoYRolConEspacios_filtraPorElRolSinEspacios() {
        Usuario camila = usuario(1L, "camila", rolAdmin);
        Usuario vale = usuario(3L, "vale", rolUsuario);
        when(usuarioRepository.buscarPorTexto("a")).thenReturn(List.of(camila, vale));

        assertThat(servicio.listar(" ADMIN ", "a")).containsExactly(camila);
    }
}
