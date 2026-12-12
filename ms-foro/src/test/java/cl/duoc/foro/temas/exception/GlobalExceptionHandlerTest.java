package cl.duoc.foro.temas.exception;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;

/** Cada excepción del dominio se traduce al código HTTP y cuerpo JSON correspondientes. */
class GlobalExceptionHandlerTest {

    private final GlobalExceptionHandler handler = new GlobalExceptionHandler();

    private void comprobar(ResponseEntity<ErrorResponse> respuesta, HttpStatus esperado, String mensaje) {
        assertThat(respuesta.getStatusCode()).isEqualTo(esperado);
        assertThat(respuesta.getBody()).isNotNull();
        assertThat(respuesta.getBody().status()).isEqualTo(esperado.value());
        assertThat(respuesta.getBody().error()).isEqualTo(mensaje);
        assertThat(respuesta.getBody().detalle()).isNull();
        assertThat(respuesta.getBody().timestamp()).isNotBlank();
    }

    @Test
    void conflicto_devuelve409() {
        comprobar(handler.manejarConflicto(new ConflictoException("La categoría ya existe")),
                HttpStatus.CONFLICT, "La categoría ya existe");
    }

    @Test
    void noEncontrado_devuelve404() {
        comprobar(handler.manejarNoEncontrado(new RecursoNoEncontradoException("tema", 7L)),
                HttpStatus.NOT_FOUND, "No existe un tema con ID 7");
    }

    @Test
    void contenidoNoDisponible_devuelve410() {
        comprobar(handler.manejarNoDisponible(new ContenidoNoDisponibleException("El tema fue removido")),
                HttpStatus.GONE, "El tema fue removido");
    }

    @Test
    void reglaDeNegocio_devuelve400() {
        comprobar(handler.manejarReglaNegocio(new ReglaNegocioException("No se puede comentar un tema baneado")),
                HttpStatus.BAD_REQUEST, "No se puede comentar un tema baneado");
    }

    @Test
    void accesoDenegado_devuelve403() {
        comprobar(handler.manejarAccesoDenegado(new AccesoDenegadoException("Solo el autor puede editar")),
                HttpStatus.FORBIDDEN, "Solo el autor puede editar");
    }

    @Test
    void servicioNoDisponible_devuelve503YConservaLaCausa() {
        RuntimeException causa = new RuntimeException("Connection refused");
        ServicioNoDisponibleException ex = new ServicioNoDisponibleException("ms-usuarios no responde", causa);

        comprobar(handler.manejarServicioNoDisponible(ex), HttpStatus.SERVICE_UNAVAILABLE, "ms-usuarios no responde");
        assertThat(ex.getCause()).isSameAs(causa);
    }
}
