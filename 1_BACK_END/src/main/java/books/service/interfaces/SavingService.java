package books.service.interfaces;

import books.dto.SavingDTO;

import java.util.List;

public interface SavingService {
    List<SavingDTO> getAll() throws Exception;

    boolean insert(SavingDTO saving) throws Exception;

    boolean update(SavingDTO saving) throws Exception;

    boolean delete(int id) throws Exception;
}
