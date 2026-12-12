package cl.duoc.foro.moderacion.controller;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import cl.duoc.foro.moderacion.dto.ModeracionDtos.ReporteRequest;
import cl.duoc.foro.moderacion.dto.ModeracionDtos.ResumenResponse;
import cl.duoc.foro.moderacion.exception.AccesoDenegadoException;
import cl.duoc.foro.moderacion.exception.ConflictoException;
import cl.duoc.foro.moderacion.exception.RecursoNoEncontradoException;
import cl.duoc.foro.moderacion.exception.ReglaNegocioException;
import cl.duoc.foro.moderacion.exception.ServicioNoDisponibleException;
import cl.duoc.foro.moderacion.factory.ModeracionFactory;
import cl.duoc.foro.moderacion.model.AccionModeracion;
import cl.duoc.foro.moderacion.model.Enums.EstadoReporte;
import cl.duoc.foro.moderacion.model.Enums.MotivoReporte;
import cl.duoc.foro.moderacion.model.Enums.TipoAccion;
import cl.duoc.foro.moderacion.model.Enums.TipoContenido;
import cl.duoc.foro.moderacion.model.Reporte;
import cl.duoc.foro.moderacion.service.ModeracionService;
import cl.duoc.foro.moderacion.service.ReporteService;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

/** Pruebas de /reportes y /moderacion sin base de datos ni otros microservicios. */
@WebMvcTest({ReporteController.class, ModeracionController.class})
@Import(ModeracionFactory.class)
class ModeracionControllerTest {

    @Autowired
    private MockMvc mockMvc;

    @MockitoBean
    private ReporteService reporteService;

    @MockitoBean
    private ModeracionService moderacionService;

    private Reporte reporte() {
        Reporte r = Reporte.builder().contenido(TipoContenido.TEMA, 20L, "OFERTA: compra seguidores")
                .motivo(MotivoReporte.SPAM, "Vende seguidores").reportante(3L, "vale.soto").build();
        r.setId(7L);
        return r;
    }

    @Test
    void reportar_devuelve201() throws Exception {
        when(reporteService.reportar(any(ReporteRequest.class), eq(3L))).thenReturn(reporte());

        mockMvc.perform(post("/reportes").header("X-Usuario-Id", 3).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"tipoContenido\":\"TEMA\",\"contenidoId\":20,\"motivo\":\"SPAM\"}"))
                .andExpect(status().isCreated())
                .andExpect(header().string("Location", "/reportes/7"))
                .andExpect(jsonPath("$.estado").value("PENDIENTE"))
                .andExpect(jsonPath("$.reportanteAlias").value("vale.soto"));
    }

    @Test
    void reportar_motivoOtroSinDetalle_devuelve400() throws Exception {
        mockMvc.perform(post("/reportes").header("X-Usuario-Id", 3).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"tipoContenido\":\"TEMA\",\"contenidoId\":20,\"motivo\":\"OTRO\"}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.detalle.detalleSuficiente").exists());
    }

    @Test
    void reportar_tipoInvalido_devuelve400() throws Exception {
        mockMvc.perform(post("/reportes").header("X-Usuario-Id", 3).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"tipoContenido\":\"USUARIO\",\"contenidoId\":20,\"motivo\":\"SPAM\"}"))
                .andExpect(status().isBadRequest());
    }

    @Test
    void reportar_duplicado_devuelve409() throws Exception {
        when(reporteService.reportar(any(ReporteRequest.class), eq(3L)))
                .thenThrow(new ConflictoException("Ya reportó este contenido y está pendiente de revisión"));

        mockMvc.perform(post("/reportes").header("X-Usuario-Id", 3).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"tipoContenido\":\"TEMA\",\"contenidoId\":20,\"motivo\":\"SPAM\"}"))
                .andExpect(status().isConflict());
    }

    @Test
    void bandeja_comoUsuario_devuelve403() throws Exception {
        when(reporteService.listar(null, 3L)).thenThrow(new AccesoDenegadoException("Esta operación requiere el rol ADMIN"));

        mockMvc.perform(get("/reportes").header("X-Usuario-Id", 3)).andExpect(status().isForbidden());
    }

    @Test
    void descartar_conMotivoCorto_devuelve400() throws Exception {
        mockMvc.perform(patch("/reportes/7/descartar").header("X-Usuario-Id", 1).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"motivo\":\"no\"}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.detalle.motivo").value("El motivo debe tener entre 10 y 300 caracteres"));
    }

    @Test
    void banearTema_devuelve201ConLaAccion() throws Exception {
        AccionModeracion a = AccionModeracion.builder().contenido(TipoContenido.TEMA, 20L, "OFERTA")
                .accion(TipoAccion.BANEAR, "Spam: venta de seguidores").admin(1L, "camila.admin").reportesResueltos(2).build();
        when(moderacionService.banear(TipoContenido.TEMA, 20L, "Spam: venta de seguidores", 1L)).thenReturn(a);

        mockMvc.perform(post("/moderacion/temas/20/banear").header("X-Usuario-Id", 1).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"motivo\":\"Spam: venta de seguidores\"}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.accion").value("BANEAR"))
                .andExpect(jsonPath("$.reportesResueltos").value(2));
    }

    @Test
    void banearComentario_conMsForoCaido_devuelve503() throws Exception {
        when(moderacionService.banear(TipoContenido.COMENTARIO, 16L, "Lenguaje ofensivo", 1L))
                .thenThrow(new ServicioNoDisponibleException("El microservicio del foro no está disponible", null));

        mockMvc.perform(post("/moderacion/comentarios/16/banear").header("X-Usuario-Id", 1).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"motivo\":\"Lenguaje ofensivo\"}"))
                .andExpect(status().isServiceUnavailable())
                .andExpect(jsonPath("$.error").value("El microservicio del foro no está disponible"));
    }

    @Test
    void resumen_devuelveLosContadores() throws Exception {
        when(moderacionService.resumen(1L)).thenReturn(new ResumenResponse(1, 3, 1, 1, 1, 0));

        mockMvc.perform(get("/moderacion/resumen").header("X-Usuario-Id", 1))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.reportesPendientes").value(1))
                .andExpect(jsonPath("$.temasBaneados").value(1));
    }

    @Test
    void historial_conTipoInvalido_devuelve400() throws Exception {
        mockMvc.perform(get("/moderacion/acciones").param("tipo", "USUARIO").header("X-Usuario-Id", 1))
                .andExpect(status().isBadRequest());
    }

    @Test
    void resumen_sinHeader_devuelve400() throws Exception {
        mockMvc.perform(get("/moderacion/resumen")).andExpect(status().isBadRequest());
    }

    private AccionModeracion accion(TipoContenido tipo, Long contenidoId, TipoAccion tipoAccion, String motivo) {
        AccionModeracion a = AccionModeracion.builder().contenido(tipo, contenidoId, "Contenido " + contenidoId)
                .accion(tipoAccion, motivo).admin(1L, "camila.admin").build();
        a.setId(30L);
        return a;
    }

    @Test
    void bandeja_conEstado_devuelveLosReportesFiltrados() throws Exception {
        when(reporteService.listar(EstadoReporte.PENDIENTE, 1L)).thenReturn(List.of(reporte()));

        mockMvc.perform(get("/reportes").param("estado", "PENDIENTE").header("X-Usuario-Id", 1))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(1))
                .andExpect(jsonPath("$[0].id").value(7))
                .andExpect(jsonPath("$[0].tipoContenido").value("TEMA"))
                .andExpect(jsonPath("$[0].motivo").value("SPAM"))
                .andExpect(jsonPath("$[0].detalle").value("Vende seguidores"));
    }

    @Test
    void obtenerReporte_devuelve200() throws Exception {
        when(reporteService.obtener(7L, 1L)).thenReturn(reporte());

        mockMvc.perform(get("/reportes/7").header("X-Usuario-Id", 1))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.contenidoId").value(20))
                .andExpect(jsonPath("$.resumenContenido").value("OFERTA: compra seguidores"));
    }

    @Test
    void obtenerReporte_inexistente_devuelve404() throws Exception {
        when(reporteService.obtener(99L, 1L)).thenThrow(new RecursoNoEncontradoException("reporte", 99L));

        mockMvc.perform(get("/reportes/99").header("X-Usuario-Id", 1))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.status").value(404))
                .andExpect(jsonPath("$.error").value("No existe un reporte con ID 99"))
                .andExpect(jsonPath("$.timestamp").exists())
                .andExpect(jsonPath("$.detalle").doesNotExist());
    }

    @Test
    void obtenerReporte_conIdNoNumerico_devuelve400() throws Exception {
        mockMvc.perform(get("/reportes/abc").header("X-Usuario-Id", 1))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error").value("El parámetro 'id' no es válido"));
    }

    @Test
    void descartar_devuelveElReporteCerrado() throws Exception {
        Reporte r = reporte();
        r.cerrar(EstadoReporte.DESCARTADO, "camila.admin", "No incumple las normas");
        when(reporteService.descartar(7L, "No incumple las normas", 1L)).thenReturn(r);

        mockMvc.perform(patch("/reportes/7/descartar").header("X-Usuario-Id", 1).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"motivo\":\"No incumple las normas\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.estado").value("DESCARTADO"))
                .andExpect(jsonPath("$.resueltoPorAlias").value("camila.admin"))
                .andExpect(jsonPath("$.resolucion").value("No incumple las normas"));
    }

    @Test
    void descartar_reporteYaResuelto_devuelve400() throws Exception {
        when(reporteService.descartar(7L, "No incumple las normas", 1L))
                .thenThrow(new ReglaNegocioException("El reporte ya fue resuelto"));

        mockMvc.perform(patch("/reportes/7/descartar").header("X-Usuario-Id", 1).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"motivo\":\"No incumple las normas\"}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error").value("El reporte ya fue resuelto"));
    }

    @Test
    void reportar_conJsonMalFormado_devuelve400() throws Exception {
        mockMvc.perform(post("/reportes").header("X-Usuario-Id", 3).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"tipoContenido\":"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error").value("El cuerpo de la solicitud no es un JSON válido"));
    }

    @Test
    void reportar_sinHeader_indicaElHeaderFaltante() throws Exception {
        mockMvc.perform(post("/reportes").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"tipoContenido\":\"TEMA\",\"contenidoId\":20,\"motivo\":\"SPAM\"}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error").value("Falta el header obligatorio 'X-Usuario-Id'"));
    }

    @Test
    void restaurarTema_devuelve201() throws Exception {
        when(moderacionService.restaurar(TipoContenido.TEMA, 11L, "Apelación aceptada", 1L))
                .thenReturn(accion(TipoContenido.TEMA, 11L, TipoAccion.RESTAURAR, "Apelación aceptada"));

        mockMvc.perform(post("/moderacion/temas/11/restaurar").header("X-Usuario-Id", 1).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"motivo\":\"Apelación aceptada\"}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.id").value(30))
                .andExpect(jsonPath("$.tipoContenido").value("TEMA"))
                .andExpect(jsonPath("$.accion").value("RESTAURAR"));
    }

    @Test
    void banearComentario_devuelve201() throws Exception {
        when(moderacionService.banear(TipoContenido.COMENTARIO, 16L, "Lenguaje ofensivo", 1L))
                .thenReturn(accion(TipoContenido.COMENTARIO, 16L, TipoAccion.BANEAR, "Lenguaje ofensivo"));

        mockMvc.perform(post("/moderacion/comentarios/16/banear").header("X-Usuario-Id", 1).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"motivo\":\"Lenguaje ofensivo\"}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.tipoContenido").value("COMENTARIO"))
                .andExpect(jsonPath("$.contenidoId").value(16))
                .andExpect(jsonPath("$.adminAlias").value("camila.admin"));
    }

    @Test
    void restaurarComentario_devuelve201() throws Exception {
        when(moderacionService.restaurar(TipoContenido.COMENTARIO, 16L, "Apelación aceptada", 1L))
                .thenReturn(accion(TipoContenido.COMENTARIO, 16L, TipoAccion.RESTAURAR, "Apelación aceptada"));

        mockMvc.perform(post("/moderacion/comentarios/16/restaurar").header("X-Usuario-Id", 1).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"motivo\":\"Apelación aceptada\"}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.tipoContenido").value("COMENTARIO"))
                .andExpect(jsonPath("$.accion").value("RESTAURAR"));
    }

    @Test
    void restaurarComentario_noBaneado_devuelve400() throws Exception {
        when(moderacionService.restaurar(TipoContenido.COMENTARIO, 16L, "Apelación aceptada", 1L))
                .thenThrow(new ReglaNegocioException("El comentario no está baneado"));

        mockMvc.perform(post("/moderacion/comentarios/16/restaurar").header("X-Usuario-Id", 1).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"motivo\":\"Apelación aceptada\"}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error").value("El comentario no está baneado"));
    }

    @Test
    void historial_conTipo_devuelveLasAcciones() throws Exception {
        when(moderacionService.historial(TipoContenido.TEMA, 1L))
                .thenReturn(List.of(accion(TipoContenido.TEMA, 11L, TipoAccion.BANEAR, "Spam evidente")));

        mockMvc.perform(get("/moderacion/acciones").param("tipo", "TEMA").header("X-Usuario-Id", 1))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(1))
                .andExpect(jsonPath("$[0].motivo").value("Spam evidente"));
    }

    @Test
    void historial_sinSerAdmin_devuelve403() throws Exception {
        when(moderacionService.historial(null, 3L)).thenThrow(new AccesoDenegadoException("Esta operación requiere el rol ADMIN"));

        mockMvc.perform(get("/moderacion/acciones").header("X-Usuario-Id", 3))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.status").value(403))
                .andExpect(jsonPath("$.error").value("Esta operación requiere el rol ADMIN"));
    }
}
