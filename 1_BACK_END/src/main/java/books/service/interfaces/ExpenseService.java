package books.service.interfaces;

import books.dto.ExpenseDTO;
import books.dto.ExpenseSummaryDTO;
import books.request.ExpenseSearchRequest;
import books.response.PaginationResponse;

import java.util.List;

public interface ExpenseService {
    PaginationResponse<ExpenseDTO> search(ExpenseSearchRequest request, int page, int size) throws Exception;

    List<ExpenseSummaryDTO> summary(ExpenseSearchRequest request, String groupBy) throws Exception;

    boolean insert(ExpenseDTO expense) throws Exception;

    boolean update(ExpenseDTO expense) throws Exception;

    boolean delete(int id) throws Exception;
}
