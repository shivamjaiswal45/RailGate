package com.railgate.railgate.config;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Configuration;
import org.springframework.messaging.simp.config.MessageBrokerRegistry;
import org.springframework.web.socket.config.annotation.EnableWebSocketMessageBroker;
import org.springframework.web.socket.config.annotation.StompEndpointRegistry;
import org.springframework.web.socket.config.annotation.WebSocketMessageBrokerConfigurer;

import java.util.Arrays;

/**
 * Topics pushed to the browser:
 *   /topic/crossings/all        every gate change (map + home page)
 *   /topic/crossing/{id}        one gate (detail + operator pages)
 *   /topic/alerts/{userId}      personal alerts
 */
@Configuration
@EnableWebSocketMessageBroker
public class WebSocketConfig implements WebSocketMessageBrokerConfigurer {

    @Value("${railgate.cors.allowed-origins}")
    private String origins;

    @Override
    public void configureMessageBroker(MessageBrokerRegistry registry) {
        registry.enableSimpleBroker("/topic");
        registry.setApplicationDestinationPrefixes("/app");
    }

    @Override
    public void registerStompEndpoints(StompEndpointRegistry registry) {
        String[] allowed = Arrays.stream(origins.split(",")).map(String::trim).toArray(String[]::new);
        registry.addEndpoint("/ws").setAllowedOrigins(allowed);
    }
}
