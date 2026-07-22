package com.kanban.core.health;

import java.util.Map;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * Liveness for the dev proxy and the compose healthcheck. Deliberately not
 * Actuator: one endpoint is cheaper than a starter, and nothing here needs
 * component health detail.
 */
@RestController
@RequestMapping("/api/health")
public class HealthController {

    @GetMapping
    public Map<String, String> health() {
        return Map.of("status", "ok", "app", "kanban");
    }
}
