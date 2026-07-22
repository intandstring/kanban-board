package com.kanban.modules.board;

import jakarta.validation.Valid;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
public class CardController {

    private final CardService cards;

    public CardController(CardService cards) {
        this.cards = cards;
    }

    // ---- cards -----------------------------------------------------------

    @PostMapping("/api/cards")
    @ResponseStatus(HttpStatus.CREATED)
    public CardDto create(@Valid @RequestBody CardRequest request) {
        return cards.createCard(request);
    }

    @PatchMapping("/api/cards/{id}")
    public CardDto update(@PathVariable Long id, @Valid @RequestBody CardUpdateRequest request) {
        return cards.updateCard(id, request);
    }

    /** Returns the destination column's cards: a rebalance may have moved them all. */
    @PatchMapping("/api/cards/{id}/move")
    public List<CardDto> move(@PathVariable Long id, @Valid @RequestBody CardMoveRequest request) {
        return cards.moveCard(id, request);
    }

    @PatchMapping("/api/cards/{id}/schedule")
    public CardDto reschedule(@PathVariable Long id,
                              @Valid @RequestBody CardRescheduleRequest request) {
        return cards.rescheduleCard(id, request);
    }

    @DeleteMapping("/api/cards/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@PathVariable Long id) {
        cards.deleteCard(id);
    }

    // ---- labels ----------------------------------------------------------

    @PostMapping("/api/cards/{cardId}/labels/{labelId}")
    public CardDto attachLabel(@PathVariable Long cardId, @PathVariable Long labelId) {
        return cards.attachLabel(cardId, labelId);
    }

    @DeleteMapping("/api/cards/{cardId}/labels/{labelId}")
    public CardDto detachLabel(@PathVariable Long cardId, @PathVariable Long labelId) {
        return cards.detachLabel(cardId, labelId);
    }

    // ---- checklist -------------------------------------------------------

    @PostMapping("/api/cards/{cardId}/checklist")
    @ResponseStatus(HttpStatus.CREATED)
    public ChecklistItemDto addChecklistItem(@PathVariable Long cardId,
                                             @Valid @RequestBody ChecklistItemRequest request) {
        return cards.addChecklistItem(cardId, request);
    }

    @PatchMapping("/api/checklist/{id}")
    public ChecklistItemDto updateChecklistItem(@PathVariable Long id,
                                                @Valid @RequestBody ChecklistItemRequest request) {
        return cards.updateChecklistItem(id, request);
    }

    @DeleteMapping("/api/checklist/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deleteChecklistItem(@PathVariable Long id) {
        cards.deleteChecklistItem(id);
    }
}
