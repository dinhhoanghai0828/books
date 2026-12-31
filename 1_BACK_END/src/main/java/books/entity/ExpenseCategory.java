package books.entity;

// Danh sach loai chi tieu. Muon them loai moi chi can them 1 dong o day
public enum ExpenseCategory {
    AN_UONG("Ăn uống"),
    DI_LAI("Đi lại"),
    DOI_NOI_DOI_NGOAI("Đối nội, đối ngoại"),
    NHA_O("Nhà ở, điện nước, internet"),
    MUA_SAM("Mua sắm"),
    SUC_KHOE("Sức khỏe"),
    HOC_TAP("Học tập"),
    CON_CAI("Con cái"),
    GIAI_TRI("Giải trí, du lịch"),
    KHAC("Khác");

    private final String label;

    ExpenseCategory(String label) {
        this.label = label;
    }

    public String getLabel() {
        return label;
    }
}
