package com.alicorp.pedidos.web;

import org.springframework.stereotype.Controller;
import org.springframework.web.bind.annotation.GetMapping;

/**
 * Despliegue único: Angular se sirve desde /app/ dentro del mismo WAR. Las rutas
 * internas de Angular (/app/pedidos/5, /app/login…) se reenvían a index.html para que
 * el router de Angular las resuelva al recargar la página. Los archivos .js/.css/.ico
 * tienen punto en el nombre, no coinciden con estos patrones y los sirve Spring como
 * recursos estáticos.
 */
@Controller
public class FrontendController {
  @GetMapping({"/app", "/app/", "/app/{ruta:[a-z-]+}", "/app/{ruta:[a-z-]+}/**"})
  public String angular() {
    return "forward:/app/index.html";
  }
}
