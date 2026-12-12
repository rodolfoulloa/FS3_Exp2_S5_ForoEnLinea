package cl.duoc.foro.temas.controller;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import cl.duoc.foro.temas.event.AuditoriaListener;
import cl.duoc.foro.temas.event.EventoEntidad;
import cl.duoc.foro.temas.event.TipoEvento;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.test.web.servlet.MockMvc;

/** GET /auditoria muestra los eventos que recibió el observador real (patrón Observer). */
@WebMvcTest(AuditoriaController.class)
@Import(AuditoriaListener.class)
class AuditoriaControllerTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private AuditoriaListener auditoria;

    @Test
    void ultimosEventos_devuelveLosEventosRegistrados() throws Exception {
        auditoria.alCambiarEntidad(EventoEntidad.de(TipoEvento.CREADO, "tema", 10L));
        auditoria.alCambiarEntidad(EventoEntidad.de(TipoEvento.ELIMINADO, "comentario", 50L));

        mockMvc.perform(get("/auditoria"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[-2].tipo").value("CREADO"))
                .andExpect(jsonPath("$[-2].recurso").value("tema"))
                .andExpect(jsonPath("$[-1].tipo").value("ELIMINADO"))
                .andExpect(jsonPath("$[-1].id").value(50));
    }
}
