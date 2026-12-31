package books.dao.impl;

import books.dao.interfaces.ExpenseAdapter;
import books.dto.ExpenseSummaryDTO;
import books.entity.Expense;
import books.request.ExpenseSearchRequest;
import books.utils.DBUtils;
import org.apache.commons.lang3.StringUtils;
import org.springframework.stereotype.Repository;

import java.sql.Connection;
import java.sql.PreparedStatement;
import java.sql.ResultSet;
import java.util.ArrayList;
import java.util.List;

@Repository
public class ExpenseAdapterImpl implements ExpenseAdapter {
    private static final String SQL_SEARCH = "SELECT ID, EXPENSE_DATE, CATEGORY, AMOUNT, COMMENT FROM EXPENSES";
    private static final String SQL_COUNT = "SELECT COUNT(*) FROM EXPENSES";
    private static final String SQL_INSERT = "INSERT INTO EXPENSES (EXPENSE_DATE, CATEGORY, AMOUNT, COMMENT, CREATED_AT) VALUES (?, ?, ?, ?, NOW(6))";
    private static final String SQL_UPDATE = "UPDATE EXPENSES SET EXPENSE_DATE = ?, CATEGORY = ?, AMOUNT = ?, COMMENT = ?, UPDATED_AT = NOW(6) WHERE ID = ?";
    private static final String SQL_DELETE = "DELETE FROM EXPENSES WHERE ID = ?";

    @Override
    public List<Expense> search(ExpenseSearchRequest request, int page, int size) throws Exception {
        List<Object> params = new ArrayList<>();
        String sql = SQL_SEARCH + where(request, params) + " ORDER BY EXPENSE_DATE DESC, ID DESC LIMIT ? OFFSET ?";
        params.add(size);
        params.add((long) page * size);

        List<Expense> expenses = new ArrayList<>();
        try (Connection con = DBUtils.getDataSource().getConnection();
             PreparedStatement pstmt = prepare(con, sql, params);
             ResultSet rs = pstmt.executeQuery()) {
            while (rs.next()) {
                Expense expense = new Expense();
                expense.setId(rs.getInt("ID"));
                expense.setExpenseDate(rs.getString("EXPENSE_DATE"));
                expense.setCategory(rs.getString("CATEGORY"));
                expense.setAmount(rs.getBigDecimal("AMOUNT"));
                expense.setComment(rs.getString("COMMENT"));
                expenses.add(expense);
            }
        }
        return expenses;
    }

    @Override
    public int count(ExpenseSearchRequest request) throws Exception {
        List<Object> params = new ArrayList<>();
        String sql = SQL_COUNT + where(request, params);
        try (Connection con = DBUtils.getDataSource().getConnection();
             PreparedStatement pstmt = prepare(con, sql, params);
             ResultSet rs = pstmt.executeQuery()) {
            return rs.next() ? rs.getInt(1) : 0;
        }
    }

    @Override
    public List<ExpenseSummaryDTO> summary(ExpenseSearchRequest request, String groupBy) throws Exception {
        // Chi nhan cac gia tri co dinh ben duoi, khong ghep du lieu nguoi dung vao SQL
        String column;
        switch (groupBy) {
            case "day":
                column = "DATE_FORMAT(EXPENSE_DATE, '%Y-%m-%d')";
                break;
            case "month":
                column = "DATE_FORMAT(EXPENSE_DATE, '%Y-%m')";
                break;
            case "year":
                column = "DATE_FORMAT(EXPENSE_DATE, '%Y')";
                break;
            case "category":
                column = "CATEGORY";
                break;
            default:
                throw new IllegalArgumentException("groupBy chỉ nhận day, month, year hoặc category");
        }
        List<Object> params = new ArrayList<>();
        String sql = "SELECT " + column + " AS GROUP_KEY, SUM(AMOUNT) AS TOTAL, COUNT(*) AS ITEMS FROM EXPENSES"
                + where(request, params)
                + " GROUP BY GROUP_KEY ORDER BY " + ("category".equals(groupBy) ? "TOTAL DESC" : "GROUP_KEY DESC");

        List<ExpenseSummaryDTO> rows = new ArrayList<>();
        try (Connection con = DBUtils.getDataSource().getConnection();
             PreparedStatement pstmt = prepare(con, sql, params);
             ResultSet rs = pstmt.executeQuery()) {
            while (rs.next()) {
                rows.add(new ExpenseSummaryDTO(rs.getString("GROUP_KEY"), rs.getBigDecimal("TOTAL"), rs.getInt("ITEMS")));
            }
        }
        return rows;
    }

    @Override
    public boolean insert(Expense expense) throws Exception {
        return execute(SQL_INSERT, expense.getExpenseDate(), expense.getCategory(), expense.getAmount(), expense.getComment());
    }

    @Override
    public boolean update(Expense expense) throws Exception {
        return execute(SQL_UPDATE, expense.getExpenseDate(), expense.getCategory(), expense.getAmount(), expense.getComment(), expense.getId());
    }

    @Override
    public boolean delete(int id) throws Exception {
        return execute(SQL_DELETE, id);
    }

    private boolean execute(String sql, Object... values) throws Exception {
        List<Object> params = new ArrayList<>();
        for (Object value : values) {
            params.add(value);
        }
        try (Connection con = DBUtils.getDataSource().getConnection();
             PreparedStatement pstmt = prepare(con, sql, params)) {
            return pstmt.executeUpdate() > 0;
        }
    }

    // Menh de WHERE dung chung cho tim kiem, dem va tong ket de so lieu luon khop nhau
    private String where(ExpenseSearchRequest request, List<Object> params) {
        StringBuilder sql = new StringBuilder(" WHERE 1=1");
        if (StringUtils.isNotBlank(request.getStartDate())) {
            sql.append(" AND EXPENSE_DATE >= ?");
            params.add(request.getStartDate());
        }
        if (StringUtils.isNotBlank(request.getEndDate())) {
            sql.append(" AND EXPENSE_DATE <= ?");
            params.add(request.getEndDate());
        }
        if (StringUtils.isNotBlank(request.getCategory())) {
            sql.append(" AND CATEGORY = ?");
            params.add(request.getCategory());
        }
        if (StringUtils.isNotBlank(request.getKeyword())) {
            sql.append(" AND COMMENT LIKE ? ESCAPE '!'");
            String keyword = request.getKeyword().trim().replace("!", "!!").replace("%", "!%").replace("_", "!_");
            params.add("%" + keyword + "%");
        }
        return sql.toString();
    }

    private PreparedStatement prepare(Connection con, String sql, List<Object> params) throws Exception {
        PreparedStatement pstmt = con.prepareStatement(sql);
        for (int i = 0; i < params.size(); i++) {
            pstmt.setObject(i + 1, params.get(i));
        }
        return pstmt;
    }
}
