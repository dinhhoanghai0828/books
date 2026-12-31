package books.dao.interfaces;

import books.dto.GoldPurchaseDTO;

import java.math.BigDecimal;
import java.util.List;

public interface GoldAdapter {
    List<GoldPurchaseDTO> getPurchases() throws Exception;

    LatestPrice getLatestPrice() throws Exception;

    boolean insert(GoldPurchaseDTO purchase) throws Exception;

    boolean update(GoldPurchaseDTO purchase) throws Exception;

    boolean delete(int id) throws Exception;

    // Gia tiem mua lai o ngay moi nhat trong bang CHARTS
    class LatestPrice {
        public final String date;
        public final BigDecimal bar;
        public final BigDecimal ring;

        public LatestPrice(String date, BigDecimal bar, BigDecimal ring) {
            this.date = date;
            this.bar = bar;
            this.ring = ring;
        }
    }
}
