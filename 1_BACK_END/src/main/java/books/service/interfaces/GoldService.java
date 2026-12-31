package books.service.interfaces;

import books.dto.GoldPurchaseDTO;
import books.response.GoldSummaryResponse;

public interface GoldService {
    GoldSummaryResponse getSummary() throws Exception;

    boolean insert(GoldPurchaseDTO purchase) throws Exception;

    boolean update(GoldPurchaseDTO purchase) throws Exception;

    boolean delete(int id) throws Exception;
}
