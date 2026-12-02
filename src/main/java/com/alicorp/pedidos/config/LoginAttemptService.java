package com.alicorp.pedidos.config;

import java.time.Duration;
import java.time.Instant;
import java.util.Locale;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import org.springframework.stereotype.Service;

/**
 * Protege el login contra fuerza bruta: tras {@link #MAX_INTENTOS} contraseñas
 * incorrectas, el usuario queda bloqueado durante {@link #BLOQUEO_SEGUNDOS}
 * segundos. El conteo es por nombre de usuario y se guarda en memoria.
 */
@Service
public class LoginAttemptService {
  public static final int MAX_INTENTOS = 3;
  public static final long BLOQUEO_SEGUNDOS = 30;

  private static final class Registro {
    int fallos;
    Instant bloqueadoHasta;
  }

  private final Map<String, Registro> registros = new ConcurrentHashMap<>();

  /** Segundos que faltan para poder reintentar; 0 si no está bloqueado. */
  public long segundosRestantes(String usuario) {
    Registro r = registros.get(clave(usuario));
    if (r == null || r.bloqueadoHasta == null) return 0;
    long millis = Duration.between(Instant.now(), r.bloqueadoHasta).toMillis();
    if (millis <= 0) {
      registros.remove(clave(usuario)); // el bloqueo terminó: se reinicia el conteo
      return 0;
    }
    return (long) Math.ceil(millis / 1000.0);
  }

  /** Registra un intento fallido y devuelve cuántos lleva acumulados. */
  public int registrarFallo(String usuario) {
    Registro r = registros.computeIfAbsent(clave(usuario), k -> new Registro());
    synchronized (r) {
      r.fallos++;
      if (r.fallos >= MAX_INTENTOS) {
        r.bloqueadoHasta = Instant.now().plusSeconds(BLOQUEO_SEGUNDOS);
      }
      return r.fallos;
    }
  }

  /** Un ingreso correcto borra el historial del usuario. */
  public void registrarExito(String usuario) {
    registros.remove(clave(usuario));
  }

  private String clave(String usuario) {
    return usuario == null ? "" : usuario.trim().toLowerCase(Locale.ROOT);
  }
}
