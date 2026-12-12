package cl.duoc.foro.usuarios.config;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;

/** El bean de cifrado debe usar BCrypt y nunca guardar la contraseña en texto plano. */
class SeguridadConfigTest {

    @Test
    void passwordEncoder_esBCryptYValidaLaClaveOriginal() {
        PasswordEncoder encoder = new SeguridadConfig().passwordEncoder();

        String hash = encoder.encode("Foro#2025");

        assertThat(encoder).isInstanceOf(BCryptPasswordEncoder.class);
        assertThat(hash).isNotEqualTo("Foro#2025").startsWith("$2");
        assertThat(encoder.matches("Foro#2025", hash)).isTrue();
        assertThat(encoder.matches("Otra#2025", hash)).isFalse();
    }
}
