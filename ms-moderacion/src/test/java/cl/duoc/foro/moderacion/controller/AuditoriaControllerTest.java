package cl.duoc.foro.moderacion.controller;

import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import cl.duoc.foro.moderacion.event.AuditoriaListener;
import cl.duoc.foro.moderacion.event.EventoEntidad;
import cl.duoc.foro.moderacion.event.TipoEvento;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

/** GET /auditoria expone los eventos que registró el observador (patrón Observer). */
@WebMvcTest(AuditoriaController.class)
class AuditoriaControllerTest {

    @Autowired
    private MockMvc mockMvc;

    @MockitoBean
    private AuditoriaListener auditoria;

    @Test
    void ultimosEventos_devuelveLosEventosRegistrados() throws Exception {
        when(auditoria.getUltimosEventos()).thenReturn(List.of(
                EventoEntidad.de(TipoEvento.CREADO, "reporte", 7L),
                EventoEntidad.de(TipoEvento.ACTUALIZADO, "reporte", 7L)));

        mockMvc.perform(get("/auditoria"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(2))
                .andExpect(jsonPath("$[0].tipo").value("CREADO"))
                .andExpect(jsonPath("$[0].recurso").value("reporte"))
                .andExpect(jsonPath("$[1].tipo").value("ACTUALIZADO"));
    }

    @Test
    void ultimosEventos_sinEventos_devuelveListaVacia() throws Exception {
        when(auditoria.getUltimosEventos()).thenReturn(List.of());

        mockMvc.perform(get("/auditoria"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$").isEmpty());
    }
}
