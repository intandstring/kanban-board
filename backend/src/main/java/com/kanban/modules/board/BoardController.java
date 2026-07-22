package com.kanban.modules.board;

import jakarta.validation.Valid;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
public class BoardController {

    private final BoardService boards;

    public BoardController(BoardService boards) {
        this.boards = boards;
    }

    // ---- boards ----------------------------------------------------------

    @GetMapping("/api/boards")
    public List<BoardSummaryDto> list() {
        return boards.listBoards();
    }

    /** The whole board — columns, cards, labels. Every view reads this. */
    @GetMapping("/api/boards/{id}")
    public BoardTreeDto get(@PathVariable Long id) {
        return boards.getTree(id);
    }

    @PostMapping("/api/boards")
    @ResponseStatus(HttpStatus.CREATED)
    public BoardSummaryDto create(@Valid @RequestBody BoardRequest request) {
        return boards.createBoard(request);
    }

    @PatchMapping("/api/boards/{id}")
    public BoardSummaryDto rename(@PathVariable Long id, @Valid @RequestBody BoardRequest request) {
        return boards.renameBoard(id, request);
    }

    @DeleteMapping("/api/boards/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@PathVariable Long id) {
        boards.deleteBoard(id);
    }

    // ---- columns ---------------------------------------------------------

    @PostMapping("/api/columns")
    @ResponseStatus(HttpStatus.CREATED)
    public ColumnDto createColumn(@Valid @RequestBody ColumnRequest request) {
        return boards.createColumn(request);
    }

    @PatchMapping("/api/columns/{id}")
    public ColumnDto updateColumn(@PathVariable Long id,
                                  @Valid @RequestBody ColumnUpdateRequest request) {
        return boards.updateColumn(id, request);
    }

    /** Returns every column on the board: a rebalance may have moved them all. */
    @PatchMapping("/api/columns/{id}/move")
    public List<ColumnDto> moveColumn(@PathVariable Long id,
                                      @Valid @RequestBody ColumnMoveRequest request) {
        return boards.moveColumn(id, request);
    }

    @DeleteMapping("/api/columns/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deleteColumn(@PathVariable Long id) {
        boards.deleteColumn(id);
    }

    // ---- labels ----------------------------------------------------------

    @GetMapping("/api/labels")
    public List<LabelDto> listLabels(@RequestParam Long boardId) {
        return boards.listLabels(boardId);
    }

    @PostMapping("/api/labels")
    @ResponseStatus(HttpStatus.CREATED)
    public LabelDto createLabel(@Valid @RequestBody LabelRequest request) {
        return boards.createLabel(request);
    }

    @PatchMapping("/api/labels/{id}")
    public LabelDto updateLabel(@PathVariable Long id, @Valid @RequestBody LabelRequest request) {
        return boards.updateLabel(id, request);
    }

    @DeleteMapping("/api/labels/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deleteLabel(@PathVariable Long id) {
        boards.deleteLabel(id);
    }

    // ---- lookups ---------------------------------------------------------

    @GetMapping("/api/card-priorities")
    public List<CardPriorityDto> listPriorities() {
        return boards.listPriorities();
    }
}
