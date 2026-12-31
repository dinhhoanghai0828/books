package books.controller;

import books.dto.ExpenseDTO;
import books.entity.ExpenseCategory;
import books.request.ExpenseSearchRequest;
import books.response.BaseResponse;
import books.service.interfaces.ExpenseService;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.LinkedHashMap;
import java.util.Map;
import java.util.concurrent.Callable;

@RestController
@CrossOrigin("*")
@RequestMapping("/expense")
public class ExpenseController {
    private static final Logger logger = LoggerFactory.getLogger(ExpenseController.class);
    private final ExpenseService expenseService;

    @Autowired
    public ExpenseController(ExpenseService expenseService) {
        this.expenseService = expenseService;
    }

    // Ma loai chi tieu -> ten hien thi, giu dung thu tu khai bao
    @GetMapping("/categories")
    public ResponseEntity<?> getCategories() {
        Map<String, String> categories = new LinkedHashMap<>();
        for (ExpenseCategory category : ExpenseCategory.values()) {
            categories.put(category.name(), category.getLabel());
        }
        return ResponseEntity.ok(categories);
    }

    @GetMapping("/search")
    public ResponseEntity<?> search(ExpenseSearchRequest request,
                                    @RequestParam(defaultValue = "0") int page,
                                    @RequestParam(defaultValue = "10") int size) {
        return handle(() -> ResponseEntity.ok(expenseService.search(request, page, size)));
    }

    // Tong tien theo ngay, thang, nam hoac loai chi tieu (groupBy = day | month | year | category)
    @GetMapping("/summary")
    public ResponseEntity<?> summary(ExpenseSearchRequest request, @RequestParam String groupBy) {
        return handle(() -> ResponseEntity.ok(expenseService.summary(request, groupBy)));
    }

    @PostMapping("/insert")
    public ResponseEntity<?> insert(@RequestBody ExpenseDTO expense) {
        return handle(() -> result(expenseService.insert(expense), "Đã thêm khoản chi"));
    }

    @PutMapping("/update")
    public ResponseEntity<?> update(@RequestBody ExpenseDTO expense) {
        return handle(() -> result(expenseService.update(expense), "Đã sửa khoản chi"));
    }

    @DeleteMapping("/delete/{id}")
    public ResponseEntity<?> delete(@PathVariable int id) {
        return handle(() -> result(expenseService.delete(id), "Đã xóa khoản chi"));
    }

    private ResponseEntity<?> result(boolean success, String message) {
        return success
                ? ResponseEntity.ok(new BaseResponse("00", message))
                : new ResponseEntity<>(new BaseResponse("99", "Không tìm thấy khoản chi"), HttpStatus.NOT_FOUND);
    }

    private ResponseEntity<?> handle(Callable<ResponseEntity<?>> action) {
        try {
            return action.call();
        } catch (IllegalArgumentException e) {
            return new ResponseEntity<>(new BaseResponse("99", e.getMessage()), HttpStatus.BAD_REQUEST);
        } catch (Exception e) {
            logger.error("Loi xu ly chi tieu", e);
            return new ResponseEntity<>(new BaseResponse("99", "Lỗi máy chủ, xem log backend"), HttpStatus.INTERNAL_SERVER_ERROR);
        }
    }
}
