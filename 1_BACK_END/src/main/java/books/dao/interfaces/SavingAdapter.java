package books.dao.interfaces;

import books.entity.Saving;

import java.util.List;

public interface SavingAdapter {
    List<Saving> getAll() throws Exception;

    boolean insert(Saving saving) throws Exception;

    boolean update(Saving saving) throws Exception;

    boolean delete(int id) throws Exception;
}
