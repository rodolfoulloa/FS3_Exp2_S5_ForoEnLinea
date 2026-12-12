package cl.duoc.foro.usuarios.controller;

import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import cl.duoc.foro.usuarios.factory.UsuarioFactory;
import cl.duoc.foro.usuarios.model.Rol;
import cl.duoc.foro.usuarios.repository.RolRepository;
import cl.duoc.foro.usuarios.service.UsuarioService;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

/** GET /roles: roles con la cantidad de usuarios de cada uno. */
@WebMvcTest(RolController.class)
@Import(UsuarioFactory.class)
class RolControllerTest {

    @Autowired
    private MockMvc mockMvc;

    @MockitoBean
    private RolRepository rolRepository;

    @MockitoBean
    private UsuarioService usuarioService;

    @Test
    void listar_devuelveLosRolesConSuCantidadDeUsuarios() throws Exception {
        Rol admin = new Rol(Rol.ADMIN, "Administra el foro");
        admin.setId(1L);
        Rol usuario = new Rol(Rol.USUARIO, "Participa en el foro");
        usuario.setId(2L);
        when(rolRepository.findAll()).thenReturn(List.of(admin, usuario));
        when(usuarioService.contarPorRol(Rol.ADMIN)).thenReturn(2L);
        when(usuarioService.contarPorRol(Rol.USUARIO)).thenReturn(4L);

        mockMvc.perform(get("/roles"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(2))
                .andExpect(jsonPath("$[0].id").value(1))
                .andExpect(jsonPath("$[0].nombre").value("ADMIN"))
                .andExpect(jsonPath("$[0].descripcion").value("Administra el foro"))
                .andExpect(jsonPath("$[0].usuarios").value(2))
                .andExpect(jsonPath("$[1].nombre").value("USUARIO"))
                .andExpect(jsonPath("$[1].usuarios").value(4));
    }

    @Test
    void listar_sinRoles_devuelveListaVacia() throws Exception {
        when(rolRepository.findAll()).thenReturn(List.of());

        mockMvc.perform(get("/roles"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(0));
    }
}
