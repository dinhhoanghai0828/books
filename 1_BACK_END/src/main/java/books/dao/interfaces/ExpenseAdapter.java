package books.dao.interfaces;

import books.dto.ExpenseSummaryDTO;
import books.entity.Expense;
import books.request.ExpenseSearchRequest;

import java.util.List;

public interface ExpenseAdapter {
    List<Expense> search(ExpenseSearchRequest request, int page, int size) throws Exception;

    int count(ExpenseSearchRequest request) throws Exception;

    List<ExpenseSummaryDTO> summary(ExpenseSearchRequest request, String groupBy) throws Exception;

    boolean insert(Expense expense) throws Exception;

    boolean update(Expense expense) throws Exception;

    boolean delete(int id) throws Exception;
}
