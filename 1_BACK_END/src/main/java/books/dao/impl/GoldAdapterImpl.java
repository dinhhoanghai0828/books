package books.dao.impl;

import books.dao.interfaces.GoldAdapter;
import books.dto.GoldPurchaseDTO;
import books.utils.DBUtils;
import org.springframework.stereotype.Repository;

import java.sql.Connection;
import java.sql.PreparedStatement;
import java.sql.ResultSet;
import java.util.ArrayList;
import java.util.List;

@Repository
public class GoldAdapterImpl implements GoldAdapter {
    private static final String SQL_PURCHASES = "SELECT ID, GOLD_TYPE, PURCHASE_DATE, GOLD_QUANTITY, GOLD_PRICE, COMMENT, OWNER FROM GOLD_INVESTMENTS ORDER BY PURCHASE_DATE DESC, ID DESC";
    private static final String SQL_LATEST_PRICE = "SELECT CREATED_AT, DOMESTIC_SALE_PRICE, DOMESTIC_RING_SALE_PRICE FROM CHARTS ORDER BY CREATED_AT DESC, ID DESC LIMIT 1";
    private static final String SQL_INSERT = "INSERT INTO GOLD_INVESTMENTS (GOLD_TYPE, PURCHASE_DATE, GOLD_QUANTITY, GOLD_PRICE, INITIAL_CAPITAL, COMMENT, OWNER) VALUES (?, ?, ?, ?, ?, ?, ?)";
    private static final String SQL_UPDATE = "UPDATE GOLD_INVESTMENTS SET GOLD_TYPE = ?, PURCHASE_DATE = ?, GOLD_QUANTITY = ?, GOLD_PRICE = ?, INITIAL_CAPITAL = ?, COMMENT = ?, OWNER = ? WHERE ID = ?";
    private static final String SQL_DELETE = "DELETE FROM GOLD_INVESTMENTS WHERE ID = ?";

    @Override
    public List<GoldPurchaseDTO> getPurchases() throws Exception {
        List<GoldPurchaseDTO> purchases = new ArrayList<>();
        try (Connection con = DBUtils.getDataSource().getConnection();
             PreparedStatement pstmt = con.prepareStatement(SQL_PURCHASES);
             ResultSet rs = pstmt.executeQuery()) {
            while (rs.next()) {
                GoldPurchaseDTO purchase = new GoldPurchaseDTO();
                purchase.setId(rs.getInt("ID"));
                purchase.setType(rs.getString("GOLD_TYPE"));
                purchase.setPurchaseDate(rs.getString("PURCHASE_DATE"));
                purchase.setQuantity(rs.getBigDecimal("GOLD_QUANTITY"));
                purchase.setPrice(rs.getBigDecimal("GOLD_PRICE"));
                purchase.setComment(rs.getString("COMMENT"));
                purchase.setOwner(rs.getString("OWNER"));
                purchases.add(purchase);
            }
        }
        return purchases;
    }

    @Override
    public LatestPrice getLatestPrice() throws Exception {
        try (Connection con = DBUtils.getDataSource().getConnection();
             PreparedStatement pstmt = con.prepareStatement(SQL_LATEST_PRICE);
             ResultSet rs = pstmt.executeQuery()) {
            if (!rs.next()) {
                return null;
            }
            String date = rs.getString("CREATED_AT");
            return new LatestPrice(date == null ? null : date.substring(0, 10),
                    rs.getBigDecimal("DOMESTIC_SALE_PRICE"), rs.getBigDecimal("DOMESTIC_RING_SALE_PRICE"));
        }
    }

    @Override
    public boolean insert(GoldPurchaseDTO p) throws Exception {
        return execute(SQL_INSERT, p.getType(), p.getPurchaseDate(), p.getQuantity(), p.getPrice(), p.getCapital(), p.getComment(), p.getOwner());
    }

    @Override
    public boolean update(GoldPurchaseDTO p) throws Exception {
        return execute(SQL_UPDATE, p.getType(), p.getPurchaseDate(), p.getQuantity(), p.getPrice(), p.getCapital(), p.getComment(), p.getOwner(), p.getId());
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
