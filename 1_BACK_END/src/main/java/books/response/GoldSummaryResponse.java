package books.response;

import books.dto.GoldHoldingDTO;
import books.dto.GoldPurchaseDTO;
import java.util.List;

public class GoldSummaryResponse {
    private String priceDate;
    private List<GoldHoldingDTO> holdings;
    private List<GoldPurchaseDTO> purchases;

    public String getPriceDate() {
        return priceDate;
    }

    public void setPriceDate(String priceDate) {
        this.priceDate = priceDate;
    }

    public List<GoldHoldingDTO> getHoldings() {
        return holdings;
    }

    public void setHoldings(List<GoldHoldingDTO> holdings) {
        this.holdings = holdings;
    }

    public List<GoldPurchaseDTO> getPurchases() {
        return purchases;
    }

    public void setPurchases(List<GoldPurchaseDTO> purchases) {
        this.purchases = purchases;
    }
}
