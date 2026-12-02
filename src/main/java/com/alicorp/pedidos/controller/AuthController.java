package com.alicorp.pedidos.controller;

import com.alicorp.pedidos.config.LoginAttemptService;
import com.alicorp.pedidos.exception.BusinessException;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import java.time.Instant;
import java.util.List;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.security.authentication.*;
import org.springframework.security.core.AuthenticationException;
import org.springframework.security.oauth2.jose.jws.MacAlgorithm;
import org.springframework.security.oauth2.jwt.*;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/auth")
public class AuthController {
  private final AuthenticationManager manager;
  private final JwtEncoder encoder;
  private final LoginAttemptService intentos;
  private final long minutes;

  public AuthController(
      AuthenticationManager manager,
      JwtEncoder encoder,
      LoginAttemptService intentos,
      @Value("${app.jwt.minutes}") long minutes) {
    this.manager = manager;
    this.encoder = encoder;
    this.intentos = intentos;
    this.minutes = minutes;
  }

  public record LoginRequest(@NotBlank String username, @NotBlank String password) {}

  public record LoginResponse(String token, String tokenType, long expiresIn, List<String> roles) {}

  @PostMapping("/login")
  public LoginResponse login(@Valid @RequestBody LoginRequest request) {
    String usuario = request.username();
    long espera = intentos.segundosRestantes(usuario);
    if (espera > 0) throw bloqueado(espera);

    org.springframework.security.core.Authentication auth;
    try {
      auth =
          manager.authenticate(
              UsernamePasswordAuthenticationToken.unauthenticated(usuario, request.password()));
    } catch (AuthenticationException e) {
      int fallos = intentos.registrarFallo(usuario);
      if (fallos >= LoginAttemptService.MAX_INTENTOS)
        throw bloqueado(intentos.segundosRestantes(usuario));
      int quedan = LoginAttemptService.MAX_INTENTOS - fallos;
      throw new BusinessException(
          HttpStatus.UNAUTHORIZED,
          "Credenciales incorrectas. "
              + (quedan == 1 ? "Le queda 1 intento" : "Le quedan " + quedan + " intentos")
              + " antes del bloqueo.");
    }
    intentos.registrarExito(usuario);

    var roles =
        auth.getAuthorities().stream()
            .map(a -> a.getAuthority())
            .filter(a -> a.startsWith("ROLE_"))
            .map(a -> a.substring(5))
            .toList();
    var now = Instant.now();
    var claims =
        JwtClaimsSet.builder()
            .issuer("sistema-gestion-pedidos")
            .subject(auth.getName())
            .issuedAt(now)
            .expiresAt(now.plusSeconds(minutes * 60))
            .claim("roles", roles)
            .build();
    String token =
        encoder
            .encode(JwtEncoderParameters.from(JwsHeader.with(MacAlgorithm.HS256).build(), claims))
            .getTokenValue();
    return new LoginResponse(token, "Bearer", minutes * 60, roles);
  }

  private static BusinessException bloqueado(long segundos) {
    return new BusinessException(
        HttpStatus.TOO_MANY_REQUESTS,
        "Usuario bloqueado por "
            + LoginAttemptService.MAX_INTENTOS
            + " intentos fallidos. Espere "
            + segundos
            + " segundos para volver a intentar.");
  }
}
