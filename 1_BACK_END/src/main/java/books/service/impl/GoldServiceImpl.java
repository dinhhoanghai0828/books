package books.service.impl;

import books.dao.interfaces.GoldAdapter;
import books.dto.GoldHoldingDTO;
import books.dto.GoldPurchaseDTO;
import books.response.GoldSummaryResponse;
import books.service.interfaces.GoldService;
import org.apache.commons.lang3.StringUtils;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.format.DateTimeParseException;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@Service
public class GoldServiceImpl implements GoldService {
    private static final String RING = "Nhẫn";
    // Cung cach tinh voi trang bieu do (ChartAdapterImpl): tiem mua lai nhan thap hon gia niem yet 12 trieu/cay
    private static final BigDecimal RING_DISCOUNT = new BigDecimal("12000000");

    private static final String BAR = "Miếng";
    private static final BigDecimal MAX_QUANTITY = new BigDecimal("999.9"); // vua DECIMAL(4,1)
    private static final BigDecimal MAX_PRICE = new BigDecimal("9999999999"); // de von = gia x so cay van vua DECIMAL(15,2)

    private final GoldAdapter goldAdapter;

    @Autowired
    public GoldServiceImpl(GoldAdapter goldAdapter) {
        this.goldAdapter = goldAdapter;
    }

    @Override
    public GoldSummaryResponse getSummary() throws Exception {
        List<GoldPurchaseDTO> purchases = goldAdapter.getPurchases();
        GoldAdapter.LatestPrice latest = goldAdapter.getLatestPrice();

        // Cong don so cay va von theo tung loai vang
        Map<String, GoldHoldingDTO> holdings = new LinkedHashMap<>();
        for (GoldPurchaseDTO purchase : purchases) {
            BigDecimal quantity = orZero(purchase.getQuantity());
            purchase.setCapital(quantity.multiply(orZero(purchase.getPrice())));
            GoldHoldingDTO holding = holdings.computeIfAbsent(purchase.getType(), type -> {
                GoldHoldingDTO created = new GoldHoldingDTO();
                created.setType(type);
                created.setQuantity(BigDecimal.ZERO);
                created.setCapital(BigDecimal.ZERO);
                return created;
            });
            holding.setQuantity(holding.getQuantity().add(quantity));
            holding.setCapital(holding.getCapital().add(purchase.getCapital()));
            BigDecimal sell = sellPrice(latest, purchase.getType());
            purchase.setValue(sell == null ? null : sell.multiply(quantity));
        }

        for (GoldHoldingDTO holding : holdings.values()) {
            BigDecimal price = sellPrice(latest, holding.getType());
            holding.setSellPrice(price);
            holding.setValue(price == null ? null : price.multiply(holding.getQuantity()));
        }

        GoldSummaryResponse response = new GoldSummaryResponse();
        response.setPriceDate(latest == null ? null : latest.date);
        response.setHoldings(new ArrayList<>(holdings.values()));
        response.setPurchases(purchases);
        return response;
    }

    @Override
    public boolean insert(GoldPurchaseDTO purchase) throws Exception {
        validate(purchase);
        return goldAdapter.insert(purchase);
    }

    @Override
    public boolean update(GoldPurchaseDTO purchase) throws Exception {
        if (purchase.getId() == null) {
            throw new IllegalArgumentException("Thiếu id lần mua cần sửa");
        }
        validate(purchase);
        return goldAdapter.update(purchase);
    }

    @Override
    public boolean delete(int id) throws Exception {
        return goldAdapter.delete(id);
    }

    // Du lieu khong hop le nem IllegalArgumentException, controller tra ve 400 kem thong bao
    private void validate(GoldPurchaseDTO purchase) {
        if (!BAR.equals(purchase.getType()) && !RING.equals(purchase.getType())) {
            throw new IllegalArgumentException("Loại vàng phải là Miếng hoặc Nhẫn");
        }
        if (purchase.getPurchaseDate() == null) {
            throw new IllegalArgumentException("Chưa chọn ngày mua");
        }
        try {
            LocalDate.parse(purchase.getPurchaseDate());
        } catch (DateTimeParseException e) {
            throw new IllegalArgumentException("Ngày phải có dạng yyyy-MM-dd");
        }
        BigDecimal quantity = purchase.getQuantity();
        if (quantity == null || quantity.signum() <= 0 || quantity.compareTo(MAX_QUANTITY) > 0
                || quantity.stripTrailingZeros().scale() > 1) {
            throw new IllegalArgumentException("Số cây từ 0,1 đến 999,9 và chỉ lẻ đến 1 chữ số (1 chỉ = 0,1 cây)");
        }
        BigDecimal price = purchase.getPrice();
        if (price == null || price.signum() <= 0 || price.compareTo(MAX_PRICE) > 0) {
            throw new IllegalArgumentException("Giá mua 1 cây phải lớn hơn 0 và không quá " + MAX_PRICE.toPlainString());
        }
        String comment = StringUtils.trimToNull(purchase.getComment());
        if (comment != null && comment.length() > 500) {
            throw new IllegalArgumentException("Ghi chú tối đa 500 ký tự");
        }
        purchase.setComment(comment);
        purchase.setCapital(price.multiply(quantity));
    }

    private BigDecimal sellPrice(GoldAdapter.LatestPrice latest, String type) {
        if (latest == null) {
            return null;
        }
        if (RING.equals(type)) {
            return latest.ring == null ? null : latest.ring.subtract(RING_DISCOUNT);
        }
        return latest.bar;
    }

    private static BigDecimal orZero(BigDecimal value) {
        return value == null ? BigDecimal.ZERO : value;
    }
}
