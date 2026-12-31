package books.service.impl;

import books.dao.interfaces.SavingAdapter;
import books.dto.SavingDTO;
import books.entity.Saving;
import books.service.interfaces.SavingService;
import org.apache.commons.lang3.StringUtils;
import org.modelmapper.ModelMapper;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.format.DateTimeParseException;
import java.util.List;
import java.util.stream.Collectors;

// Du lieu khong hop le nem IllegalArgumentException, controller tra ve 400 kem thong bao
@Service
public class SavingServiceImpl implements SavingService {
    private static final BigDecimal MAX_AMOUNT = new BigDecimal("9999999999999"); // vua DECIMAL(15,2)
    private static final BigDecimal MAX_RATE = new BigDecimal("100");

    private final SavingAdapter savingAdapter;
    private final ModelMapper modelMapper;

    @Autowired
    public SavingServiceImpl(SavingAdapter savingAdapter, ModelMapper modelMapper) {
        this.savingAdapter = savingAdapter;
        this.modelMapper = modelMapper;
    }

    @Override
    public List<SavingDTO> getAll() throws Exception {
        return savingAdapter.getAll().stream()
                .map(saving -> modelMapper.map(saving, SavingDTO.class))
                .collect(Collectors.toList());
    }

    @Override
    public boolean insert(SavingDTO saving) throws Exception {
        validate(saving);
        return savingAdapter.insert(modelMapper.map(saving, Saving.class));
    }

    @Override
    public boolean update(SavingDTO saving) throws Exception {
        if (saving.getId() == null) {
            throw new IllegalArgumentException("Thiếu id sổ tiết kiệm cần sửa");
        }
        validate(saving);
        return savingAdapter.update(modelMapper.map(saving, Saving.class));
    }

    @Override
    public boolean delete(int id) throws Exception {
        return savingAdapter.delete(id);
    }

    private void validate(SavingDTO saving) {
        String name = StringUtils.trimToNull(saving.getName());
        if (name == null || name.length() > 200) {
            throw new IllegalArgumentException("Nơi gửi bắt buộc, tối đa 200 ký tự");
        }
        saving.setName(name);
        if (!"Vợ".equals(saving.getOwner()) && !"Chồng".equals(saving.getOwner())) {
            throw new IllegalArgumentException("Chủ sở hữu phải là Vợ hoặc Chồng");
        }
        BigDecimal amount = saving.getAmount();
        if (amount == null || amount.signum() <= 0 || amount.compareTo(MAX_AMOUNT) > 0) {
            throw new IllegalArgumentException("Số tiền phải lớn hơn 0 và không quá " + MAX_AMOUNT.toPlainString());
        }
        if (saving.getDepositDate() == null) {
            throw new IllegalArgumentException("Chưa chọn ngày gửi");
        }
        LocalDate deposit = parse(saving.getDepositDate());
        if (saving.getClosedDate() != null && parse(saving.getClosedDate()).isBefore(deposit)) {
            throw new IllegalArgumentException("Ngày tất toán không được trước ngày gửi");
        }
        BigDecimal rate = saving.getInterestRate();
        if (rate != null && (rate.signum() < 0 || rate.compareTo(MAX_RATE) > 0)) {
            throw new IllegalArgumentException("Lãi suất từ 0 đến 100 %/năm");
        }
        Integer term = saving.getTermMonths();
        if (term != null && (term < 1 || term > 600)) {
            throw new IllegalArgumentException("Kỳ hạn từ 1 đến 600 tháng");
        }
        String comment = StringUtils.trimToNull(saving.getComment());
        if (comment != null && comment.length() > 500) {
            throw new IllegalArgumentException("Ghi chú tối đa 500 ký tự");
        }
        saving.setComment(comment);
    }

    private LocalDate parse(String date) {
        try {
            return LocalDate.parse(date);
        } catch (DateTimeParseException e) {
            throw new IllegalArgumentException("Ngày phải có dạng yyyy-MM-dd");
        }
    }
}
