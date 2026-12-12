package cl.duoc.foro.moderacion.client;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.method;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.requestTo;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withException;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withResourceNotFound;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withServerError;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withSuccess;

import cl.duoc.foro.moderacion.dto.ModeracionDtos.UsuarioRemoto;
import cl.duoc.foro.moderacion.exception.AccesoDenegadoException;
import cl.duoc.foro.moderacion.exception.RecursoNoEncontradoException;
import cl.duoc.foro.moderacion.exception.ServicioNoDisponibleException;
import java.net.ConnectException;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpMethod;
import org.springframework.http.MediaType;
import org.springframework.test.web.client.MockRestServiceServer;
import org.springframework.web.client.RestClient;

/** Comunicación con ms-usuarios con un servidor simulado (sin red). */
class UsuarioClientTest {

    private MockRestServiceServer servidor;
    private UsuarioClient cliente;

    @BeforeEach
    void setUp() {
        RestClient.Builder builder = RestClient.builder();
        servidor = MockRestServiceServer.bindTo(builder).build();
        cliente = new UsuarioClient(builder, "http://ms-usuarios");
    }

    private void responderUsuario(long id, String json) {
        servidor.expect(requestTo("http://ms-usuarios/usuarios/" + id))
                .andExpect(method(HttpMethod.GET))
                .andRespond(withSuccess(json, MediaType.APPLICATION_JSON));
    }

    @Test
    void obtener_devuelveElUsuarioIgnorandoCamposDesconocidos() {
        responderUsuario(3, "{\"id\":3,\"alias\":\"vale.soto\",\"rol\":\"USUARIO\",\"activo\":true,\"email\":\"v@duoc.cl\"}");

        UsuarioRemoto u = cliente.obtener(3L);

        assertThat(u.id()).isEqualTo(3L);
        assertThat(u.alias()).isEqualTo("vale.soto");
        assertThat(u.esAdmin()).isFalse();
        servidor.verify();
    }

    @Test
    void obtener_usuarioInexistente_lanza404() {
        servidor.expect(requestTo("http://ms-usuarios/usuarios/999")).andRespond(withResourceNotFound());

        assertThatThrownBy(() -> cliente.obtener(999L))
                .isInstanceOf(RecursoNoEncontradoException.class)
                .hasMessage("No existe un usuario con ID 999");
    }

    @Test
    void obtener_msUsuariosNoResponde_lanzaServicioNoDisponible() {
        servidor.expect(requestTo("http://ms-usuarios/usuarios/3"))
                .andRespond(withException(new ConnectException("Connection refused")));

        assertThatThrownBy(() -> cliente.obtener(3L))
                .isInstanceOf(ServicioNoDisponibleException.class)
                .hasMessage("El microservicio de usuarios no está disponible");
    }

    @Test
    void obtener_errorInternoDeMsUsuarios_lanzaServicioNoDisponible() {
        servidor.expect(requestTo("http://ms-usuarios/usuarios/3")).andRespond(withServerError());

        assertThatThrownBy(() -> cliente.obtener(3L))
                .isInstanceOf(ServicioNoDisponibleException.class)
                .hasMessage("Error al comunicarse con el microservicio de usuarios");
    }

    @Test
    void obtenerActivo_cuentaDesactivada_lanza403() {
        responderUsuario(8, "{\"id\":8,\"alias\":\"baneado.user\",\"rol\":\"USUARIO\",\"activo\":false}");

        assertThatThrownBy(() -> cliente.obtenerActivo(8L))
                .isInstanceOf(AccesoDenegadoException.class)
                .hasMessage("La cuenta baneado.user está desactivada");
    }

    @Test
    void obtenerActivo_sinIndicadorDeActividad_seConsideraDesactivada() {
        responderUsuario(8, "{\"id\":8,\"alias\":\"sin.estado\",\"rol\":\"USUARIO\"}");

        assertThatThrownBy(() -> cliente.obtenerActivo(8L)).isInstanceOf(AccesoDenegadoException.class);
    }

    @Test
    void exigirAdmin_usuarioSinRolAdmin_lanza403() {
        responderUsuario(3, "{\"id\":3,\"alias\":\"vale.soto\",\"rol\":\"USUARIO\",\"activo\":true}");

        assertThatThrownBy(() -> cliente.exigirAdmin(3L))
                .isInstanceOf(AccesoDenegadoException.class)
                .hasMessage("Esta operación requiere el rol ADMIN");
    }

    @Test
    void exigirAdmin_adminActivo_devuelveElUsuario() {
        responderUsuario(1, "{\"id\":1,\"alias\":\"camila.admin\",\"rol\":\"ADMIN\",\"activo\":true}");

        UsuarioRemoto admin = cliente.exigirAdmin(1L);

        assertThat(admin.esAdmin()).isTrue();
        assertThat(admin.alias()).isEqualTo("camila.admin");
    }
}
