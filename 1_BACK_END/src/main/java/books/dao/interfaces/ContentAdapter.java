package books.dao.interfaces;

import books.request.InsertContentRequest;
import books.entity.Content;

import java.util.List;
import java.util.Map;

public interface ContentAdapter {
    List<Content> getContentByVolumeSlug(String volumeSlug) throws Exception;

    Map<String, Object> getContents(String eng, String vi, String page, String size, String reviewStatus) throws Exception;

    boolean insertContentAfter(InsertContentRequest request) throws Exception;

    boolean updateContent(Long id, String eng, String vi, String startTime, String endTime) throws Exception;
}
