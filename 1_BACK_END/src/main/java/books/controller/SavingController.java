package books.controller;

import books.dto.SavingDTO;
import books.response.BaseResponse;
import books.service.interfaces.SavingService;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.concurrent.Callable;

@RestController
@CrossOrigin("*")
@RequestMapping("/saving")
public class SavingController {
    private static final Logger logger = LoggerFactory.getLogger(SavingController.class);
    private final SavingService savingService;

    @Autowired
    public SavingController(SavingService savingService) {
        this.savingService = savingService;
    }

    @GetMapping("/list")
    public ResponseEntity<?> list() {
        return handle(() -> ResponseEntity.ok(savingService.getAll()));
    }

    @PostMapping("/insert")
    public ResponseEntity<?> insert(@RequestBody SavingDTO saving) {
        return handle(() -> result(savingService.insert(saving), "Đã thêm sổ tiết kiệm"));
    }

    @PutMapping("/update")
    public ResponseEntity<?> update(@RequestBody SavingDTO saving) {
        return handle(() -> result(savingService.update(saving), "Đã sửa sổ tiết kiệm"));
    }

    @DeleteMapping("/delete/{id}")
    public ResponseEntity<?> delete(@PathVariable int id) {
        return handle(() -> result(savingService.delete(id), "Đã xóa sổ tiết kiệm"));
    }

    private ResponseEntity<?> result(boolean success, String message) {
        return success
                ? ResponseEntity.ok(new BaseResponse("00", message))
                : new ResponseEntity<>(new BaseResponse("99", "Không tìm thấy sổ tiết kiệm"), HttpStatus.NOT_FOUND);
    }

    private ResponseEntity<?> handle(Callable<ResponseEntity<?>> action) {
        try {
            return action.call();
        } catch (IllegalArgumentException e) {
            return new ResponseEntity<>(new BaseResponse("99", e.getMessage()), HttpStatus.BAD_REQUEST);
        } catch (Exception e) {
            logger.error("Loi xu ly so tiet kiem", e);
            return new ResponseEntity<>(new BaseResponse("99", "Lỗi máy chủ, xem log backend"), HttpStatus.INTERNAL_SERVER_ERROR);
        }
    }
}
