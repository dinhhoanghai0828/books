package books.dao.impl;

import books.dao.interfaces.ContentAdapter;
import books.entity.Content;
import books.request.InsertContentRequest;
import books.request.UpdateContentRequest;
import books.utils.DBUtils;
import org.apache.commons.lang3.StringUtils;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Repository;

import java.sql.Connection;
import java.sql.PreparedStatement;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.util.*;

@Repository
public class ContentAdapterImpl implements ContentAdapter {
    private static final Logger logger = LoggerFactory.getLogger(ContentAdapterImpl.class);
    private static final String SQL_GET_CONTENTS_BY_VOLUME_SLUG = "SELECT C.*, V.ENG AS VOLUME_ENG, V.VI AS VOLUME_VI, V.AUDIO AS AUDIO, V.VIDEO AS VIDEO FROM CONTENTS C JOIN VOLUMES V ON C.VOLUME_SLUG = V.SLUG WHERE V.SLUG = ? ORDER BY C.ID";
    private static final String SQL_GET_MISSING_WORDS = "SELECT * FROM MISSING_WORDS";
    private static final String SQL_COUNT_CONTENTS_SEARCH = "SELECT COUNT(*) FROM CONTENTS C INNER JOIN VOLUMES V ON C.VOLUME_SLUG = V.SLUG WHERE 1 = 1 ";
    private static final String SQL_GET_CONTENTS_SEARCH = "SELECT C.*, V.ENG AS VOLUME_ENG, V.VI AS VOLUME_VI, V.AUDIO AS AUDIO, V.VIDEO AS VIDEO, V.IS_LANGUAGE_APPROVED AS IS_LANGUAGE_APPROVED, V.IS_REVIEW_COMPLETED AS IS_REVIEW_COMPLETED, V.NUMBER AS NUMBER, B.ENG AS BOOK_ENG FROM CONTENTS C INNER JOIN VOLUMES V ON C.VOLUME_SLUG = V.SLUG  INNER JOIN BOOKS B ON B.SLUG = V.BOOK_SLUG WHERE 1 = 1 ";
    private static final String SQL_UPDATE_CONTENT = "UPDATE CONTENTS SET ENG = ?, VI = ?, START_TIME = ?, END_TIME = ? WHERE ID = ?";
    private static final String SQL_LOCK_CONTENT = "SELECT VOLUME_SLUG FROM CONTENTS WHERE ID = ? FOR UPDATE";
    private static final String SQL_LOCK_FOLLOWING_CONTENTS = "SELECT ID, ENG, VI, START_TIME, END_TIME, CREATED_AT, UPDATED_AT, CREATED_BY FROM CONTENTS WHERE VOLUME_SLUG = ? AND ID > ? ORDER BY ID FOR UPDATE";
    private static final String SQL_INSERT_CONTENT = "INSERT INTO CONTENTS (ENG, VI, START_TIME, END_TIME, CREATED_AT, UPDATED_AT, CREATED_BY, VOLUME_SLUG) VALUES (?, ?, ?, ?, ?, ?, ?, ?)";
    private static final String SQL_REWRITE_CONTENT = "UPDATE CONTENTS SET ENG = ?, VI = ?, START_TIME = ?, END_TIME = ?, CREATED_AT = ?, UPDATED_AT = ?, CREATED_BY = ? WHERE ID = ?";

    @Override
    public List<Content> getContentByVolumeSlug(String volumeSlug) throws Exception {
        String thisMethod = "CategoryAdapterImpl.getContentByVolumeSlug";
        Connection con = null;
        PreparedStatement pstmt = null;
        ResultSet rs = null;
        List<Content> contents = new ArrayList<>();
        Set<String> skipWords = new HashSet<>();
        try {
            con = DBUtils.getConnection(thisMethod, true, Connection.TRANSACTION_READ_COMMITTED);

            // Lấy danh sách skipWords
            pstmt = DBUtils.prepareStatement(con, SQL_GET_MISSING_WORDS);
            rs = DBUtils.executeQuery(pstmt, SQL_GET_MISSING_WORDS);
            while (rs.next()) {
                skipWords.add(rs.getString("ENG"));
            }
            DBUtils.closeAll(thisMethod, null, pstmt, rs);

            // Lấy nội dung theo volumeSlug
            pstmt = DBUtils.prepareStatement(con, SQL_GET_CONTENTS_BY_VOLUME_SLUG);
            pstmt.setString(1, volumeSlug);
            rs = DBUtils.executeQuery(pstmt, SQL_GET_CONTENTS_BY_VOLUME_SLUG);
            List<String> allWords = new ArrayList<>();  // Lưu tất cả từ trong nội dung

            while (rs.next()) {
                Content content = new Content();
                content.setId(rs.getString("ID"));
                content.setEng(rs.getString("ENG"));
                content.setVi(rs.getString("VI"));
                content.setStartTime(rs.getString("START_TIME"));
                content.setEndTime(rs.getString("END_TIME"));
                content.setVolumeViName(rs.getString("VOLUME_VI"));
                content.setVolumeEngName(rs.getString("VOLUME_ENG"));
                content.setAudio(rs.getString("AUDIO"));
                content.setVideo(rs.getString("VIDEO"));

                // Tách các từ trong nội dung và thêm vào danh sách allWords
                String[] words = content.getEng().replaceAll("[^a-zA-Z ]", " ").toLowerCase().split("\\s+");
                for (String word : words) {
                    if (word.length() >= 2 && !skipWords.contains(word)) {
                        allWords.add(word);
                    }
                }

                contents.add(content);
            }

            // Lấy tất cả các từ cần kiểm tra trong cơ sở dữ liệu một lần duy nhất
            if (!allWords.isEmpty()) {
                Set<String> foundWords = getWordsFromDB(allWords, con);  // Truy vấn cơ sở dữ liệu một lần
                for (Content content : contents) {
                    // Tìm các từ thiếu trong nội dung
                    List<String> missingWords = new ArrayList<>();
                    String[] words = content.getEng().replaceAll("[^a-zA-Z ]", " ").toLowerCase().split("\\s+");
                    for (String word : words) {
                        if (word.length() >= 2 && !skipWords.contains(word) && !foundWords.contains(word)) {
                            missingWords.add(word);
                        }
                    }
                    content.setMissingWords(missingWords);
                }
            }

        } catch (Exception ex) {
            logger.error(thisMethod, ex);
            throw ex;
        } finally {
            DBUtils.closeAll(thisMethod, con, pstmt, rs);
        }
        return contents;
    }

    private Set<String> getWordsFromDB(List<String> allWords, Connection con) throws Exception {
        String thisMethod = "CategoryAdapterImpl.getWordsFromDB";
        Set<String> foundWords = new HashSet<>();
        if (!allWords.isEmpty()) {
            // Tạo query với tất cả các từ cần kiểm tra (bỏ từ trùng)
            // Collation của ENG không phân biệt hoa thường nên không bọc LOWER(ENG) để còn dùng được index
            Set<String> uniqueWords = new LinkedHashSet<>(allWords);
            String placeholders = String.join(",", Collections.nCopies(uniqueWords.size(), "?"));
            String sql = "SELECT LOWER(ENG) AS ENG FROM WORDS WHERE ENG IN (" + placeholders + ")";
            PreparedStatement pstmt = null;
            ResultSet rs = null;
            try {
                pstmt = DBUtils.prepareStatement(con, sql);
                int i = 1;
                for (String word : uniqueWords) {
                    pstmt.setString(i++, word);
                }
                rs = pstmt.executeQuery();
                while (rs.next()) {
                    foundWords.add(rs.getString("ENG").toLowerCase());
                }
            } finally {
                DBUtils.closeAll(thisMethod, null, pstmt, rs);
            }
        }
        return foundWords;
    }



    public Map<String, Object> getContents(String eng, String vi, String page, String size, String reviewStatus) throws Exception {
        String thisMethod = "CategoryAdapterImpl.getContents";
        Connection con = null;
        PreparedStatement pstmt = null;
        ResultSet rs = null;
        Map<String, Object> result = new HashMap<>();
        int totalElements = 0;
        int totalPages = 0;
        List<Content> contents = new ArrayList<>();

        try {
            StringBuffer sql = new StringBuffer(SQL_COUNT_CONTENTS_SEARCH);
            if (StringUtils.isNotBlank(eng)) {
                sql.append(" AND UPPER(C.ENG) REGEXP CONCAT('\\\\b', UPPER(?), '\\\\b')");
            }
            if (StringUtils.isNotBlank(vi)) {
                sql.append(" AND UPPER(C.VI) REGEXP CONCAT('\\\\b', UPPER(?), '\\\\b')");
            }
            if (StringUtils.isNotBlank(reviewStatus)) {
                if ("approved".equals(reviewStatus)) {
                    sql.append(" AND V.IS_REVIEW_COMPLETED = 1");
                } else if ("not_approved".equals(reviewStatus)) {
                    sql.append(" AND V.IS_REVIEW_COMPLETED = 0");
                }
            }
            con = DBUtils.getConnection(thisMethod, true, Connection.TRANSACTION_READ_COMMITTED);
            pstmt = DBUtils.prepareStatement(con, sql.toString());

            int index = 1;
            if (StringUtils.isNotBlank(eng)) {
                pstmt.setString(index++, eng);
            }
            if (StringUtils.isNotBlank(vi)) {
                pstmt.setString(index++, vi);
            }
            rs = DBUtils.executeQuery(pstmt, sql.toString());
            if (rs.next()) {
                totalElements = rs.getInt(1);
            }
            // Tính tổng số trang
            totalPages = (int) Math.ceil((double) totalElements / Integer.parseInt(size));
            // Đưa thông tin phân trang vào Map
            result.put("TOTAL_ELEMENTS", totalElements);
            result.put("TOTAL_PAGES", totalPages);
            result.put("SIZE", Integer.parseInt(size));
            result.put("PAGE", Integer.parseInt(page));
            DBUtils.closeResultSet(rs);
            DBUtils.closeStatement(pstmt);

            // Tính toán offset tương ứng với trang hiện tại (page bắt đầu từ 0)
            int pageInt = Integer.parseInt(page);
            int sizeInt = Integer.parseInt(size);
            int offset = pageInt * sizeInt;

            // Truy vấn danh sách sách theo phân trang
            sql = new StringBuffer(SQL_GET_CONTENTS_SEARCH);
            if (StringUtils.isNotBlank(eng)) {
                sql.append(" AND UPPER(C.ENG) REGEXP CONCAT('\\\\b', UPPER(?), '\\\\b')");
            }
            if (StringUtils.isNotBlank(vi)) {
                sql.append(" AND UPPER(C.VI) REGEXP CONCAT('\\\\b', UPPER(?), '\\\\b')");
            }
            if (StringUtils.isNotBlank(reviewStatus)) {
                if ("approved".equals(reviewStatus)) {
                    sql.append(" AND V.IS_REVIEW_COMPLETED = 1");
                } else if ("not_approved".equals(reviewStatus)) {
                    sql.append(" AND V.IS_REVIEW_COMPLETED = 0");
                }
            }
            if (StringUtils.isNotBlank(eng) || StringUtils.isNotBlank(vi)) {
                sql.append(" ORDER BY V.IS_REVIEW_COMPLETED DESC, V.IS_LANGUAGE_APPROVED DESC");
            }
            sql.append(" LIMIT ? OFFSET ?");
            pstmt = DBUtils.prepareStatement(con, sql.toString());
            index = 1;
            if (StringUtils.isNotBlank(eng)) {
                pstmt.setString(index++, eng);
            }
            if (StringUtils.isNotBlank(vi)) {
                pstmt.setString(index++, vi);
            }
            pstmt.setInt(index++, sizeInt); // Số phần tử mỗi trang
            pstmt.setInt(index++, offset);  // Offset được tính từ trang và kích thước

            rs = DBUtils.executeQuery(pstmt, sql.toString());
            while (rs.next()) {
                Content content = new Content();
                content.setId(rs.getString("ID"));
                content.setEng(rs.getString("ENG"));
                content.setVi(rs.getString("VI"));
                content.setStartTime(rs.getString("START_TIME"));
                content.setEndTime(rs.getString("END_TIME"));
                content.setVolumeViName(rs.getString("VOLUME_VI"));
                content.setVolumeEngName(rs.getString("VOLUME_ENG"));
                content.setBookEngName(rs.getString("BOOK_ENG") + " " + rs.getString("NUMBER"));
                content.setAudio(rs.getString("AUDIO"));
                content.setVideo(rs.getString("VIDEO"));
                content.setIsLanguageApproved(rs.getInt("IS_LANGUAGE_APPROVED"));
                content.setIsReviewCompleted(rs.getInt("IS_REVIEW_COMPLETED"));
                contents.add(content);
            }
            result.put("CONTENTS", contents);
        } catch (Exception ex) {
            logger.error(thisMethod, ex);
            throw ex;
        } finally {
            DBUtils.closeAll(thisMethod, con, pstmt, rs);
        }
        return result;
    }

    @Override
    public boolean updateContent(Long id, String eng, String vi, String startTime, String endTime) throws Exception {
        String thisMethod = "ContentAdapterImpl.updateContent";
        Connection con = null;
        PreparedStatement pstmt = null;
        try {
            con = DBUtils.getConnection(thisMethod, false, Connection.TRANSACTION_READ_COMMITTED);
            pstmt = DBUtils.prepareStatement(con, SQL_UPDATE_CONTENT);
            pstmt.setString(1, eng);
            pstmt.setString(2, vi);
            pstmt.setString(3, startTime);
            pstmt.setString(4, endTime);
            pstmt.setLong(5, id);
            int rowsAffected = pstmt.executeUpdate();
            con.commit();
            return rowsAffected > 0;
        } catch (Exception ex) {
            if (con != null) {
                try { con.rollback(); } catch (SQLException ignored) {}
            }
            logger.error(thisMethod, ex);
            throw ex;
        } finally {
            DBUtils.closeAll(thisMethod, con, pstmt, null);
        }
    }

    /**
     * Chen mot cau ngay sau cau afterId. Thu tu cac cau trong tap la theo ID, nen de khong phai
     * them cot thu tu, noi dung cac cau phia sau duoc don xuong mot cho: cau cuoi chuyen sang
     * dong moi (ID lon nhat), cau moi nam o ID cua cau lien sau. Chi dong den cac dong cua tap nay.
     */
    @Override
    public boolean insertContentAfter(InsertContentRequest request) throws Exception {
        String thisMethod = "ContentAdapterImpl.insertContentAfter";
        Connection con = null;
        PreparedStatement pstmt = null;
        ResultSet rs = null;
        try {
            con = DBUtils.getConnection(thisMethod, false, Connection.TRANSACTION_REPEATABLE_READ);

            pstmt = DBUtils.prepareStatement(con, SQL_LOCK_CONTENT);
            pstmt.setLong(1, request.getAfterId());
            rs = pstmt.executeQuery();
            if (!rs.next()) {
                con.rollback();
                return false;
            }
            String volumeSlug = rs.getString("VOLUME_SLUG");
            DBUtils.closeAll(thisMethod, null, pstmt, rs);

            UpdateContentRequest current = request.getCurrent();
            if (current != null) {
                pstmt = DBUtils.prepareStatement(con, SQL_UPDATE_CONTENT);
                pstmt.setString(1, current.getEng());
                pstmt.setString(2, current.getVi());
                pstmt.setString(3, current.getStartTime());
                pstmt.setString(4, current.getEndTime());
                pstmt.setLong(5, request.getAfterId());
                pstmt.executeUpdate();
                DBUtils.closeAll(thisMethod, null, pstmt, null);
            }

            // Moi phan tu: ID, sau do 7 cot du lieu theo dung thu tu cua SQL_INSERT_CONTENT
            List<Object[]> rows = new ArrayList<>();
            pstmt = DBUtils.prepareStatement(con, SQL_LOCK_FOLLOWING_CONTENTS);
            pstmt.setString(1, volumeSlug);
            pstmt.setLong(2, request.getAfterId());
            rs = pstmt.executeQuery();
            while (rs.next()) {
                Object[] row = new Object[8];
                for (int i = 0; i < row.length; i++) {
                    row[i] = rs.getObject(i + 1);
                }
                rows.add(row);
            }
            DBUtils.closeAll(thisMethod, null, pstmt, rs);

            Object[] inserted = {null, request.getEng(), request.getVi(), request.getStartTime(), request.getEndTime(), null, null, null};

            // Them dong moi o cuoi: mang noi dung cau cuoi, hoac chinh cau moi neu chen sau cau cuoi
            Object[] last = rows.isEmpty() ? inserted : rows.get(rows.size() - 1);
            pstmt = DBUtils.prepareStatement(con, SQL_INSERT_CONTENT);
            for (int i = 1; i < last.length; i++) {
                pstmt.setObject(i, last[i]);
            }
            pstmt.setString(last.length, volumeSlug);
            pstmt.executeUpdate();
            DBUtils.closeAll(thisMethod, null, pstmt, null);

            if (!rows.isEmpty()) {
                pstmt = DBUtils.prepareStatement(con, SQL_REWRITE_CONTENT);
                for (int r = rows.size() - 1; r >= 0; r--) {
                    Object[] source = r == 0 ? inserted : rows.get(r - 1);
                    for (int i = 1; i < source.length; i++) {
                        pstmt.setObject(i, source[i]);
                    }
                    pstmt.setObject(source.length, rows.get(r)[0]);
                    pstmt.addBatch();
                }
                pstmt.executeBatch();
            }

            con.commit();
            return true;
        } catch (Exception ex) {
            if (con != null) {
                try { con.rollback(); } catch (SQLException ignored) {}
            }
            logger.error(thisMethod, ex);
            throw ex;
        } finally {
            DBUtils.closeAll(thisMethod, con, pstmt, rs);
        }
    }

}
