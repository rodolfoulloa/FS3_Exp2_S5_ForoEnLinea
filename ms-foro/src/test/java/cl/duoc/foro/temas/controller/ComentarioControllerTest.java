package cl.duoc.foro.temas.controller;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import cl.duoc.foro.temas.dto.ForoDtos.ComentarioRequest;
import cl.duoc.foro.temas.exception.AccesoDenegadoException;
import cl.duoc.foro.temas.exception.RecursoNoEncontradoException;
import cl.duoc.foro.temas.exception.ReglaNegocioException;
import cl.duoc.foro.temas.factory.ForoFactory;
import cl.duoc.foro.temas.model.Categoria;
import cl.duoc.foro.temas.model.Comentario;
import cl.duoc.foro.temas.model.EstadoContenido;
import cl.duoc.foro.temas.model.Tema;
import cl.duoc.foro.temas.service.ComentarioService;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

/** Pruebas de /comentarios sin base de datos ni ms-usuarios (servicio simulado con Mockito). */
@WebMvcTest(ComentarioController.class)
@Import(ForoFactory.class)
class ComentarioControllerTest {

    @Autowired
    private MockMvc mockMvc;

    @MockitoBean
    private ComentarioService servicio;

    private Comentario comentario(String contenido) {
        Tema tema = Tema.builder().id(10L).titulo("Tema de prueba").contenido("Contenido del tema de prueba")
                .categoria(new Categoria("Tecnología", "Todo lo digital", "cpu", "#2F6F5E")).autor(3L, "vale.soto").build();
        return Comentario.builder().id(50L).tema(tema).autor(4L, "mati.gamer").contenido(contenido).build();
    }

    @Test
    void listar_porDefectoPideLosBaneados() throws Exception {
        Comentario c = comentario("Comentario con insultos");
        c.setEstado(EstadoContenido.BANEADO);
        c.setMotivoBaneo("Lenguaje ofensivo");
        when(servicio.listarPorEstado(EstadoContenido.BANEADO, 1L)).thenReturn(List.of(c));

        mockMvc.perform(get("/comentarios").header("X-Usuario-Id", 1))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].id").value(50))
                .andExpect(jsonPath("$[0].estado").value("BANEADO"))
                .andExpect(jsonPath("$[0].motivoBaneo").value("Lenguaje ofensivo"));
    }

    @Test
    void listar_porUsuarioNoAdmin_devuelve403() throws Exception {
        when(servicio.listarPorEstado(EstadoContenido.ACTIVO, 3L))
                .thenThrow(new AccesoDenegadoException("Esta operación requiere el rol ADMIN"));

        mockMvc.perform(get("/comentarios").header("X-Usuario-Id", 3).param("estado", "ACTIVO"))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.status").value(403))
                .andExpect(jsonPath("$.error").value("Esta operación requiere el rol ADMIN"));
    }

    @Test
    void listar_sinHeader_devuelve400ConMensaje() throws Exception {
        mockMvc.perform(get("/comentarios"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error").value("Falta el header obligatorio 'X-Usuario-Id'"));
        verifyNoInteractions(servicio);
    }

    @Test
    void obtener_devuelveElComentarioConSuTema() throws Exception {
        when(servicio.obtenerPorId(50L)).thenReturn(comentario("¡Buen tema!"));

        mockMvc.perform(get("/comentarios/50"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.temaId").value(10))
                .andExpect(jsonPath("$.contenido").value("¡Buen tema!"))
                .andExpect(jsonPath("$.estado").value("ACTIVO"));
    }

    @Test
    void obtener_inexistente_devuelve404() throws Exception {
        when(servicio.obtenerPorId(99L)).thenThrow(new RecursoNoEncontradoException("comentario", 99L));

        mockMvc.perform(get("/comentarios/99"))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.error").value("No existe un comentario con ID 99"));
    }

    @Test
    void obtener_conIdNoNumerico_devuelve400() throws Exception {
        mockMvc.perform(get("/comentarios/abc"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error").value("El parámetro 'id' no es válido"));
    }

    @Test
    void editar_porElAutor_devuelveElComentarioEditado() throws Exception {
        when(servicio.editar(eq(50L), any(ComentarioRequest.class), eq(4L))).thenReturn(comentario("Texto corregido"));

        mockMvc.perform(put("/comentarios/50").header("X-Usuario-Id", 4).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"contenido\":\"Texto corregido\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.contenido").value("Texto corregido"));
    }

    @Test
    void editar_comentarioBaneado_devuelve400() throws Exception {
        when(servicio.editar(eq(50L), any(ComentarioRequest.class), eq(4L)))
                .thenThrow(new ReglaNegocioException("No se puede editar un comentario baneado"));

        mockMvc.perform(put("/comentarios/50").header("X-Usuario-Id", 4).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"contenido\":\"Texto corregido\"}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error").value("No se puede editar un comentario baneado"));
    }

    @Test
    void editar_conJsonMalformado_devuelve400() throws Exception {
        mockMvc.perform(put("/comentarios/50").header("X-Usuario-Id", 4).contentType(MediaType.APPLICATION_JSON)
                        .content("{contenido:"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error").value("El cuerpo de la solicitud no es un JSON válido"));
        verifyNoInteractions(servicio);
    }

    @Test
    void eliminar_devuelve204() throws Exception {
        mockMvc.perform(delete("/comentarios/50").header("X-Usuario-Id", 4)).andExpect(status().isNoContent());
        verify(servicio).eliminar(50L, 4L);
    }

    @Test
    void eliminar_comentarioAjenoSinSerAdmin_devuelve403() throws Exception {
        doThrow(new AccesoDenegadoException("Esta operación requiere el rol ADMIN")).when(servicio).eliminar(50L, 3L);

        mockMvc.perform(delete("/comentarios/50").header("X-Usuario-Id", 3)).andExpect(status().isForbidden());
    }

    @Test
    void moderar_comoAdmin_baneaElComentario() throws Exception {
        Comentario baneado = comentario("Comentario con insultos");
        baneado.setEstado(EstadoContenido.BANEADO);
        baneado.setMotivoBaneo("Lenguaje ofensivo");
        when(servicio.moderar(50L, EstadoContenido.BANEADO, "Lenguaje ofensivo", 1L)).thenReturn(baneado);

        mockMvc.perform(patch("/comentarios/50/moderacion").header("X-Usuario-Id", 1).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"estado\":\"BANEADO\",\"motivo\":\"Lenguaje ofensivo\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.estado").value("BANEADO"))
                .andExpect(jsonPath("$.motivoBaneo").value("Lenguaje ofensivo"));
    }

    @Test
    void moderar_sinEstado_devuelve400() throws Exception {
        mockMvc.perform(patch("/comentarios/50/moderacion").header("X-Usuario-Id", 1).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"motivo\":\"Spam\"}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.detalle.estado").value("El estado es obligatorio"));
    }
}
