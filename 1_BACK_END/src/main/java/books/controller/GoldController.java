package books.controller;

import books.dto.GoldPurchaseDTO;
import books.response.BaseResponse;
import books.service.interfaces.GoldService;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.concurrent.Callable;

@RestController
@CrossOrigin("*")
@RequestMapping("/gold")
public class GoldController {
    private static final Logger logger = LoggerFactory.getLogger(GoldController.class);
    private final GoldService goldService;

    @Autowired
    public GoldController(GoldService goldService) {
        this.goldService = goldService;
    }

    // Vang dang so huu (tu GOLD_INVESTMENTS) va gia tri theo gia moi nhat (CHARTS)
    @GetMapping("/summary")
    public ResponseEntity<?> summary() {
        return handle(() -> ResponseEntity.ok(goldService.getSummary()));
    }

    @PostMapping("/insert")
    public ResponseEntity<?> insert(@RequestBody GoldPurchaseDTO purchase) {
        return handle(() -> result(goldService.insert(purchase), "Đã thêm lần mua vàng"));
    }

    @PutMapping("/update")
    public ResponseEntity<?> update(@RequestBody GoldPurchaseDTO purchase) {
        return handle(() -> result(goldService.update(purchase), "Đã sửa lần mua vàng"));
    }

    @DeleteMapping("/delete/{id}")
    public ResponseEntity<?> delete(@PathVariable int id) {
        return handle(() -> result(goldService.delete(id), "Đã xóa lần mua vàng"));
    }

    private ResponseEntity<?> result(boolean success, String message) {
        return success
                ? ResponseEntity.ok(new BaseResponse("00", message))
                : new ResponseEntity<>(new BaseResponse("99", "Không tìm thấy lần mua vàng"), HttpStatus.NOT_FOUND);
    }

    private ResponseEntity<?> handle(Callable<ResponseEntity<?>> action) {
        try {
            return action.call();
        } catch (IllegalArgumentException e) {
            return new ResponseEntity<>(new BaseResponse("99", e.getMessage()), HttpStatus.BAD_REQUEST);
        } catch (Exception e) {
            logger.error("Loi xu ly vang", e);
            return new ResponseEntity<>(new BaseResponse("99", "Lỗi máy chủ, xem log backend"), HttpStatus.INTERNAL_SERVER_ERROR);
        }
    }
}
