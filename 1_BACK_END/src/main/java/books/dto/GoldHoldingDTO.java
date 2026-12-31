package books.dto;

import java.math.BigDecimal;

public class GoldHoldingDTO {
    private String type;
    private BigDecimal quantity; // so cay dang co
    private BigDecimal capital; // von da bo ra
    private BigDecimal sellPrice; // gia tiem mua lai 1 cay, null neu chua co gia
    private BigDecimal value; // gia tri hien tai

    public String getType() {
        return type;
    }

    public void setType(String type) {
        this.type = type;
    }

    public BigDecimal getQuantity() {
        return quantity;
    }

    public void setQuantity(BigDecimal quantity) {
        this.quantity = quantity;
    }

    public BigDecimal getCapital() {
        return capital;
    }

    public void setCapital(BigDecimal capital) {
        this.capital = capital;
    }

    public BigDecimal getSellPrice() {
        return sellPrice;
    }

    public void setSellPrice(BigDecimal sellPrice) {
        this.sellPrice = sellPrice;
    }

    public BigDecimal getValue() {
        return value;
    }

    public void setValue(BigDecimal value) {
        this.value = value;
    }
}
