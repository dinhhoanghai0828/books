package books.service.impl;

import books.dao.interfaces.ExpenseAdapter;
import books.dto.ExpenseDTO;
import books.dto.ExpenseSummaryDTO;
import books.entity.Expense;
import books.entity.ExpenseCategory;
import books.request.ExpenseSearchRequest;
import books.response.PaginationResponse;
import books.service.interfaces.ExpenseService;
import org.apache.commons.lang3.StringUtils;
import org.modelmapper.ModelMapper;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.format.DateTimeParseException;
import java.util.List;
import java.util.stream.Collectors;

// Du lieu khong hop le nem IllegalArgumentException, controller tra ve 400 kem thong bao
@Service
public class ExpenseServiceImpl implements ExpenseService {
    private static final BigDecimal MAX_AMOUNT = new BigDecimal("9999999999999"); // vua DECIMAL(15,2)
    private static final int MAX_COMMENT = 500;
    private static final int MAX_PAGE_SIZE = 200;

    private final ExpenseAdapter expenseAdapter;
    private final ModelMapper modelMapper;

    @Autowired
    public ExpenseServiceImpl(ExpenseAdapter expenseAdapter, ModelMapper modelMapper) {
        this.expenseAdapter = expenseAdapter;
        this.modelMapper = modelMapper;
    }

    @Override
    public PaginationResponse<ExpenseDTO> search(ExpenseSearchRequest request, int page, int size) throws Exception {
        checkDates(request);
        int safePage = Math.max(page, 0);
        int safeSize = Math.min(Math.max(size, 1), MAX_PAGE_SIZE);
        int total = expenseAdapter.count(request);

        PaginationResponse<ExpenseDTO> response = new PaginationResponse<>();
        response.setData(expenseAdapter.search(request, safePage, safeSize).stream()
                .map(expense -> modelMapper.map(expense, ExpenseDTO.class))
                .collect(Collectors.toList()));
        response.setTotalElements(total);
        response.setTotalPages((total + safeSize - 1) / safeSize);
        response.setSize(safeSize);
        response.setPage(safePage);
        return response;
    }

    @Override
    public List<ExpenseSummaryDTO> summary(ExpenseSearchRequest request, String groupBy) throws Exception {
        checkDates(request);
        return expenseAdapter.summary(request, groupBy);
    }

    @Override
    public boolean insert(ExpenseDTO expense) throws Exception {
        validate(expense);
        return expenseAdapter.insert(modelMapper.map(expense, Expense.class));
    }

    @Override
    public boolean update(ExpenseDTO expense) throws Exception {
        if (expense.getId() == null) {
            throw new IllegalArgumentException("Thiếu id khoản chi cần sửa");
        }
        validate(expense);
        return expenseAdapter.update(modelMapper.map(expense, Expense.class));
    }

    @Override
    public boolean delete(int id) throws Exception {
        return expenseAdapter.delete(id);
    }

    private void validate(ExpenseDTO expense) {
        if (StringUtils.isBlank(expense.getExpenseDate())) {
            throw new IllegalArgumentException("Chưa chọn ngày chi");
        }
        checkDate(expense.getExpenseDate());
        boolean knownCategory = false;
        for (ExpenseCategory category : ExpenseCategory.values()) {
            knownCategory |= category.name().equals(expense.getCategory());
        }
        if (!knownCategory) {
            throw new IllegalArgumentException("Loại chi tiêu không hợp lệ");
        }
        BigDecimal amount = expense.getAmount();
        if (amount == null || amount.signum() <= 0 || amount.compareTo(MAX_AMOUNT) > 0) {
            throw new IllegalArgumentException("Số tiền phải lớn hơn 0 và không quá " + MAX_AMOUNT.toPlainString());
        }
        String comment = StringUtils.trimToNull(expense.getComment());
        if (comment != null && comment.length() > MAX_COMMENT) {
            throw new IllegalArgumentException("Ghi chú tối đa " + MAX_COMMENT + " ký tự");
        }
        expense.setComment(comment);
    }

    private void checkDates(ExpenseSearchRequest request) {
        if (StringUtils.isNotBlank(request.getStartDate())) {
            checkDate(request.getStartDate());
        }
        if (StringUtils.isNotBlank(request.getEndDate())) {
            checkDate(request.getEndDate());
        }
    }

    private void checkDate(String date) {
        try {
            LocalDate.parse(date);
        } catch (DateTimeParseException e) {
            throw new IllegalArgumentException("Ngày phải có dạng yyyy-MM-dd");
        }
    }
}
