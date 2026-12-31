package books.dto;

import java.math.BigDecimal;

// 1 dong tong ket: key la ngay (yyyy-MM-dd), thang (yyyy-MM), nam (yyyy) hoac ma loai chi tieu
public class ExpenseSummaryDTO {
    private final String key;
    private final BigDecimal amount;
    private final int count;

    public ExpenseSummaryDTO(String key, BigDecimal amount, int count) {
        this.key = key;
        this.amount = amount;
        this.count = count;
    }

    public String getKey() {
        return key;
    }

    public BigDecimal getAmount() {
        return amount;
    }

    public int getCount() {
        return count;
    }
}
