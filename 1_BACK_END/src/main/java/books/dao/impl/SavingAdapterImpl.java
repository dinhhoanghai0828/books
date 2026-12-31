package books.dao.impl;

import books.dao.interfaces.SavingAdapter;
import books.entity.Saving;
import books.utils.DBUtils;
import org.springframework.stereotype.Repository;

import java.sql.Connection;
import java.sql.PreparedStatement;
import java.sql.ResultSet;
import java.util.ArrayList;
import java.util.List;

@Repository
public class SavingAdapterImpl implements SavingAdapter {
    // So dang gui len truoc, trong moi nhom thi moi nhat len truoc
    private static final String SQL_GET_ALL = "SELECT * FROM SAVINGS ORDER BY CLOSED_DATE IS NOT NULL, DEPOSIT_DATE DESC, ID DESC";
    private static final String SQL_INSERT = "INSERT INTO SAVINGS (NAME, AMOUNT, DEPOSIT_DATE, INTEREST_RATE, TERM_MONTHS, CLOSED_DATE, COMMENT, OWNER, CREATED_AT) VALUES (?, ?, ?, ?, ?, ?, ?, ?, NOW(6))";
    private static final String SQL_UPDATE = "UPDATE SAVINGS SET NAME = ?, AMOUNT = ?, DEPOSIT_DATE = ?, INTEREST_RATE = ?, TERM_MONTHS = ?, CLOSED_DATE = ?, COMMENT = ?, OWNER = ?, UPDATED_AT = NOW(6) WHERE ID = ?";
    private static final String SQL_DELETE = "DELETE FROM SAVINGS WHERE ID = ?";

    @Override
    public List<Saving> getAll() throws Exception {
        List<Saving> savings = new ArrayList<>();
        try (Connection con = DBUtils.getDataSource().getConnection();
             PreparedStatement pstmt = con.prepareStatement(SQL_GET_ALL);
             ResultSet rs = pstmt.executeQuery()) {
            while (rs.next()) {
                Saving saving = new Saving();
                saving.setId(rs.getInt("ID"));
                saving.setName(rs.getString("NAME"));
                saving.setAmount(rs.getBigDecimal("AMOUNT"));
                saving.setDepositDate(rs.getString("DEPOSIT_DATE"));
                saving.setInterestRate(rs.getBigDecimal("INTEREST_RATE"));
                int term = rs.getInt("TERM_MONTHS");
                saving.setTermMonths(rs.wasNull() ? null : term);
                saving.setClosedDate(rs.getString("CLOSED_DATE"));
                saving.setComment(rs.getString("COMMENT"));
                saving.setOwner(rs.getString("OWNER"));
                savings.add(saving);
            }
        }
        return savings;
    }

    @Override
    public boolean insert(Saving s) throws Exception {
        return execute(SQL_INSERT, s.getName(), s.getAmount(), s.getDepositDate(), s.getInterestRate(),
                s.getTermMonths(), s.getClosedDate(), s.getComment(), s.getOwner());
    }

    @Override
    public boolean update(Saving s) throws Exception {
        return execute(SQL_UPDATE, s.getName(), s.getAmount(), s.getDepositDate(), s.getInterestRate(),
                s.getTermMonths(), s.getClosedDate(), s.getComment(), s.getOwner(), s.getId());
    }

    @Override
    public boolean delete(int id) throws Exception {
        return execute(SQL_DELETE, id);
    }

    private boolean execute(String sql, Object... params) throws Exception {
        try (Connection con = DBUtils.getDataSource().getConnection();
             PreparedStatement pstmt = con.prepareStatement(sql)) {
            for (int i = 0; i < params.length; i++) {
                pstmt.setObject(i + 1, params[i]);
            }
            return pstmt.executeUpdate() > 0;
        }
    }
}
