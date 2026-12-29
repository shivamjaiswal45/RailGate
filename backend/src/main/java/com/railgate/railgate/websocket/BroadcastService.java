package com.railgate.railgate.websocket;

import com.railgate.railgate.dto.Dtos.AlertEvent;
import com.railgate.railgate.dto.Dtos.GateEvent;
import com.railgate.railgate.entity.Crossing;
import com.railgate.railgate.service.Consensus;
import lombok.RequiredArgsConstructor;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;

/** Pushes live events to browsers, but only after the database change is committed. */
@Service
@RequiredArgsConstructor
public class BroadcastService {

    private final SimpMessagingTemplate template;

    /** Push the status commuters should believe (official, or commuter-verified) to every open page. */
    public void gate(Crossing c, Consensus k) {
        GateEvent event = new GateEvent(c.getId(), c.getName(), c.getCode(), k.effective().name(),
                c.getStatus().name(), k.source(), k.support(), c.getStatusNote(), c.isAutoMode(),
                c.getLastStatusChange() == null ? null : c.getLastStatusChange().toString());
        afterCommit(() -> {
            template.convertAndSend("/topic/crossing/" + c.getId(), event);
            template.convertAndSend("/topic/crossings/all", event);
        });
    }

    public void alert(Long userId, AlertEvent n) {
        afterCommit(() -> template.convertAndSend("/topic/alerts/" + userId, n));
    }

    private void afterCommit(Runnable action) {
        if (TransactionSynchronizationManager.isSynchronizationActive()) {
            TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
                @Override
                public void afterCommit() { action.run(); }
            });
        } else {
            action.run();
        }
    }
}
