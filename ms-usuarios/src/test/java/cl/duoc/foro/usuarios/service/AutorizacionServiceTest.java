package cl.duoc.foro.usuarios.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatCode;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.when;

import cl.duoc.foro.usuarios.exception.AccesoDenegadoException;
import cl.duoc.foro.usuarios.exception.RecursoNoEncontradoException;
import cl.duoc.foro.usuarios.model.Rol;
import cl.duoc.foro.usuarios.model.Usuario;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

/** Reglas de privilegios por rol (ADMIN administra todo; USUARIO solo su cuenta). */
@ExtendWith(MockitoExtension.class)
class AutorizacionServiceTest {

    @Mock
    private UsuarioService usuarioService;

    private AutorizacionService autorizacion;

    private final Usuario admin = Usuario.builder().id(1L).alias("camila.admin")
            .rol(new Rol(Rol.ADMIN, "Admin")).build();
    private final Usuario vale = Usuario.builder().id(3L).alias("vale.soto")
            .rol(new Rol(Rol.USUARIO, "Usuario")).build();

    @BeforeEach
    void setUp() {
        autorizacion = new AutorizacionService(usuarioService);
    }

    @Test
    void exigirAdmin_conAdminActivo_devuelveAlSolicitante() {
        when(usuarioService.obtenerPorId(1L)).thenReturn(admin);

        assertThat(autorizacion.exigirAdmin(1L)).isSameAs(admin);
    }

    @Test
    void exigirAdmin_conUsuarioNormal_lanza403() {
        when(usuarioService.obtenerPorId(3L)).thenReturn(vale);

        assertThatThrownBy(() -> autorizacion.exigirAdmin(3L))
                .isInstanceOf(AccesoDenegadoException.class)
                .hasMessage("Esta operación requiere el rol ADMIN");
    }

    @Test
    void exigirAdmin_conAdminDesactivado_lanza403() {
        admin.setActivo(false);
        when(usuarioService.obtenerPorId(1L)).thenReturn(admin);

        assertThatThrownBy(() -> autorizacion.exigirAdmin(1L))
                .isInstanceOf(AccesoDenegadoException.class)
                .hasMessage("La cuenta del solicitante está desactivada");
    }

    @Test
    void exigirAdmin_conSolicitanteInexistente_propagaEl404() {
        when(usuarioService.obtenerPorId(99L)).thenThrow(new RecursoNoEncontradoException("usuario", 99L));

        assertThatThrownBy(() -> autorizacion.exigirAdmin(99L)).isInstanceOf(RecursoNoEncontradoException.class);
    }

    @Test
    void exigirPropietarioOAdmin_elDuenoPuedeModificarSuCuenta() {
        when(usuarioService.obtenerPorId(3L)).thenReturn(vale);

        assertThat(autorizacion.exigirPropietarioOAdmin(3L, 3L)).isSameAs(vale);
    }

    @Test
    void exigirPropietarioOAdmin_unAdminPuedeModificarCuentasAjenas() {
        when(usuarioService.obtenerPorId(1L)).thenReturn(admin);

        assertThat(autorizacion.exigirPropietarioOAdmin(1L, 3L)).isSameAs(admin);
    }

    @Test
    void exigirPropietarioOAdmin_unUsuarioNoPuedeModificarCuentasAjenas() {
        when(usuarioService.obtenerPorId(3L)).thenReturn(vale);

        assertThatThrownBy(() -> autorizacion.exigirPropietarioOAdmin(3L, 4L))
                .isInstanceOf(AccesoDenegadoException.class)
                .hasMessage("Solo puede modificar su propia cuenta");
    }

    @Test
    void exigirPropietario_elDuenoPasaLaValidacion() {
        when(usuarioService.obtenerPorId(3L)).thenReturn(vale);

        assertThatCode(() -> autorizacion.exigirPropietario(3L, 3L)).doesNotThrowAnyException();
    }

    @Test
    void exigirPropietario_niSiquieraUnAdminCambiaClavesAjenas() {
        when(usuarioService.obtenerPorId(1L)).thenReturn(admin);

        assertThatThrownBy(() -> autorizacion.exigirPropietario(1L, 3L))
                .isInstanceOf(AccesoDenegadoException.class)
                .hasMessage("Solo el dueño de la cuenta puede cambiar su contraseña");
    }
}
