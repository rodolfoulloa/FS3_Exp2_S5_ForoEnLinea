package cl.duoc.foro.usuarios.controller;

import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import cl.duoc.foro.usuarios.event.AuditoriaListener;
import cl.duoc.foro.usuarios.event.EventoEntidad;
import cl.duoc.foro.usuarios.event.TipoEvento;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

/** GET /auditoria: últimos eventos registrados por el observador. */
@WebMvcTest(AuditoriaController.class)
class AuditoriaControllerTest {

    @Autowired
    private MockMvc mockMvc;

    @MockitoBean
    private AuditoriaListener auditoria;

    @Test
    void ultimosEventos_devuelveLosEventosDelObservador() throws Exception {
        when(auditoria.getUltimosEventos()).thenReturn(List.of(
                EventoEntidad.de(TipoEvento.CREADO, "usuario", 7L),
                EventoEntidad.de(TipoEvento.ELIMINADO, "usuario", 3L)));

        mockMvc.perform(get("/auditoria"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(2))
                .andExpect(jsonPath("$[0].tipo").value("CREADO"))
                .andExpect(jsonPath("$[0].recurso").value("usuario"))
                .andExpect(jsonPath("$[0].id").value(7))
                .andExpect(jsonPath("$[1].tipo").value("ELIMINADO"));
    }

    @Test
    void ultimosEventos_sinEventos_devuelveListaVacia() throws Exception {
        when(auditoria.getUltimosEventos()).thenReturn(List.of());

        mockMvc.perform(get("/auditoria"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(0));
    }
}
