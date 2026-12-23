package books.request;

public class InsertContentRequest {
    // Cau moi duoc chen ngay sau cau co ID nay
    private Long afterId;
    private String eng;
    private String vi;
    private String startTime;
    private String endTime;
    // Noi dung moi cua cau hien tai (khi tach cau). Bo trong thi giu nguyen cau hien tai.
    private UpdateContentRequest current;

    public Long getAfterId() {
        return afterId;
    }

    public void setAfterId(Long afterId) {
        this.afterId = afterId;
    }

    public String getEng() {
        return eng;
    }

    public void setEng(String eng) {
        this.eng = eng;
    }

    public String getVi() {
        return vi;
    }

    public void setVi(String vi) {
        this.vi = vi;
    }

    public String getStartTime() {
        return startTime;
    }

    public void setStartTime(String startTime) {
        this.startTime = startTime;
    }

    public String getEndTime() {
        return endTime;
    }

    public void setEndTime(String endTime) {
        this.endTime = endTime;
    }

    public UpdateContentRequest getCurrent() {
        return current;
    }

    public void setCurrent(UpdateContentRequest current) {
        this.current = current;
    }
}
