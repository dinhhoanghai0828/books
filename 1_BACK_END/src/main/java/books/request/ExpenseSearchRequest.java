package books.request;

// Dieu kien tim kiem chi tieu, truong nao de trong thi khong loc theo truong do
public class ExpenseSearchRequest {
    private String startDate; // yyyy-MM-dd
    private String endDate;   // yyyy-MM-dd
    private String category;
    private String keyword;

    public String getStartDate() {
        return startDate;
    }

    public void setStartDate(String startDate) {
        this.startDate = startDate;
    }

    public String getEndDate() {
        return endDate;
    }

    public void setEndDate(String endDate) {
        this.endDate = endDate;
    }

    public String getCategory() {
        return category;
    }

    public void setCategory(String category) {
        this.category = category;
    }

    public String getKeyword() {
        return keyword;
    }

    public void setKeyword(String keyword) {
        this.keyword = keyword;
    }
}
