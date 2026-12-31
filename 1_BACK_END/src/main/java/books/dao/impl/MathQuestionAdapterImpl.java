package books.dao.impl;

import books.dao.interfaces.MathQuestionAdapter;
import books.entity.MathAnswer;
import books.entity.MathQuestion;
import books.utils.DBUtils;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Repository;

import java.sql.Connection;
import java.sql.PreparedStatement;
import java.sql.ResultSet;
import java.util.*;

@Repository
public class MathQuestionAdapterImpl implements MathQuestionAdapter {
    private static final Logger logger = LoggerFactory.getLogger(MathQuestionAdapterImpl.class);
    private static final String SQL_GET_QUESTIONS_BY_CATEGORY =
        "SELECT Q.ID, Q.CATEGORY_CODE, Q.QUESTION_CODE, Q.QUESTION_TEXT, Q.DIFFICULTY, Q.STATUS " +
        "FROM MATH_QUESTIONS Q WHERE Q.CATEGORY_CODE = ? AND Q.STATUS = 'ACTIVE' ORDER BY Q.DIFFICULTY ASC, Q.ID ASC";
    private static final String SQL_GET_QUESTIONS_BY_PARENT_CATEGORY =
        "WITH RECURSIVE CategoryTree AS (" +
        "  SELECT CATEGORY_CODE FROM MATH_CATEGORIES WHERE PARENT_CODE = ? AND STATUS = 'ACTIVE' " +
        "  UNION ALL " +
        "  SELECT C.CATEGORY_CODE FROM MATH_CATEGORIES C " +
        "  INNER JOIN CategoryTree CT ON C.PARENT_CODE = CT.CATEGORY_CODE AND C.STATUS = 'ACTIVE' " +
        ") " +
        "SELECT Q.ID, Q.CATEGORY_CODE, Q.QUESTION_CODE, Q.QUESTION_TEXT, Q.DIFFICULTY, Q.STATUS " +
        "FROM MATH_QUESTIONS Q " +
        "WHERE Q.STATUS = 'ACTIVE' " +
        "AND Q.CATEGORY_CODE IN (SELECT CATEGORY_CODE FROM CategoryTree) " +
        "ORDER BY RAND()";
    private static final String SQL_GET_ALL_QUESTIONS =
        "SELECT Q.ID, Q.CATEGORY_CODE, Q.QUESTION_CODE, Q.QUESTION_TEXT, Q.DIFFICULTY, Q.STATUS " +
        "FROM MATH_QUESTIONS Q WHERE Q.STATUS = 'ACTIVE' ORDER BY RAND()";
    // Lấy đáp án của nhiều câu hỏi trong một lần; JOIN để việc so khớp QUESTION_CODE vẫn do DB thực hiện
    private static final String SQL_GET_ANSWERS_BY_QUESTION_IDS =
        "SELECT Q.ID AS QUESTION_ID, A.ID, A.QUESTION_CODE, A.ANSWER_CODE, A.ANSWER_TEXT, A.IS_CORRECT " +
        "FROM MATH_QUESTIONS Q INNER JOIN MATH_ANSWERS A ON A.QUESTION_CODE = Q.QUESTION_CODE " +
        "WHERE Q.ID IN (%s) ORDER BY Q.ID ASC, A.ANSWER_CODE ASC";
    private static final int ANSWER_BATCH_SIZE = 500;

    @Override
    public List<MathQuestion> getQuestionsByCategoryCode(String categoryCode) throws Exception {
        String thisMethod = "MathQuestionAdapterImpl.getQuestionsByCategoryCode";
        Connection con = null;
        PreparedStatement pstmt = null;
        ResultSet rs = null;
        List<MathQuestion> questions = new ArrayList<>();

        try {
            con = DBUtils.getConnection(thisMethod, true, Connection.TRANSACTION_READ_COMMITTED);
            
            // Lấy danh sách câu hỏi
            pstmt = DBUtils.prepareStatement(con, SQL_GET_QUESTIONS_BY_CATEGORY);
            pstmt.setString(1, categoryCode);
            rs = pstmt.executeQuery();

            while (rs.next()) {
                MathQuestion question = new MathQuestion();
                question.setId(rs.getInt("ID"));
                question.setCategoryCode(rs.getString("CATEGORY_CODE"));
                question.setQuestionCode(rs.getString("QUESTION_CODE"));
                question.setQuestionText(rs.getString("QUESTION_TEXT"));
                question.setDifficulty(rs.getInt("DIFFICULTY"));
                question.setStatus(rs.getString("STATUS"));
                question.setAnswers(new ArrayList<>());
                questions.add(question);
            }

            DBUtils.closeResultSet(rs);
            DBUtils.closeStatement(pstmt);

            // Lấy đáp án cho các câu hỏi
            loadAnswers(con, questions);

        } catch (Exception ex) {
            logger.error(thisMethod, ex);
            throw ex;
        } finally {
            DBUtils.closeAll(thisMethod, con, pstmt, rs);
        }

        return questions;
    }

    @Override
    public List<MathQuestion> getQuestionsByParentCategoryCode(String parentCategoryCode) throws Exception {
        String thisMethod = "MathQuestionAdapterImpl.getQuestionsByParentCategoryCode";
        Connection con = null;
        PreparedStatement pstmt = null;
        ResultSet rs = null;
        List<MathQuestion> questions = new ArrayList<>();

        try {
            con = DBUtils.getConnection(thisMethod, true, Connection.TRANSACTION_READ_COMMITTED);

            pstmt = DBUtils.prepareStatement(con, SQL_GET_QUESTIONS_BY_PARENT_CATEGORY);
            pstmt.setString(1, parentCategoryCode);
            rs = pstmt.executeQuery();

            while (rs.next()) {
                MathQuestion question = new MathQuestion();
                question.setId(rs.getInt("ID"));
                question.setCategoryCode(rs.getString("CATEGORY_CODE"));
                question.setQuestionCode(rs.getString("QUESTION_CODE"));
                question.setQuestionText(rs.getString("QUESTION_TEXT"));
                question.setDifficulty(rs.getInt("DIFFICULTY"));
                question.setStatus(rs.getString("STATUS"));
                question.setAnswers(new ArrayList<>());
                questions.add(question);
            }

            DBUtils.closeResultSet(rs);
            DBUtils.closeStatement(pstmt);

            // Lấy đáp án cho các câu hỏi
            loadAnswers(con, questions);

        } catch (Exception ex) {
            logger.error(thisMethod, ex);
            throw ex;
        } finally {
            DBUtils.closeAll(thisMethod, con, pstmt, rs);
        }

        return questions;
    }

    @Override
    public List<MathQuestion> getAllQuestions() throws Exception {
        String thisMethod = "MathQuestionAdapterImpl.getAllQuestions";
        Connection con = null;
        PreparedStatement pstmt = null;
        ResultSet rs = null;
        List<MathQuestion> questions = new ArrayList<>();

        try {
            con = DBUtils.getConnection(thisMethod, true, Connection.TRANSACTION_READ_COMMITTED);

            pstmt = DBUtils.prepareStatement(con, SQL_GET_ALL_QUESTIONS);
            rs = pstmt.executeQuery();

            while (rs.next()) {
                MathQuestion question = new MathQuestion();
                question.setId(rs.getInt("ID"));
                question.setCategoryCode(rs.getString("CATEGORY_CODE"));
                question.setQuestionCode(rs.getString("QUESTION_CODE"));
                question.setQuestionText(rs.getString("QUESTION_TEXT"));
                question.setDifficulty(rs.getInt("DIFFICULTY"));
                question.setStatus(rs.getString("STATUS"));
                question.setAnswers(new ArrayList<>());
                questions.add(question);
            }

            DBUtils.closeResultSet(rs);
            DBUtils.closeStatement(pstmt);

            // Lấy đáp án cho các câu hỏi
            loadAnswers(con, questions);

        } catch (Exception ex) {
            logger.error(thisMethod, ex);
            throw ex;
        } finally {
            DBUtils.closeAll(thisMethod, con, pstmt, rs);
        }

        return questions;
    }

    private void loadAnswers(Connection con, List<MathQuestion> questions) throws Exception {
        String thisMethod = "MathQuestionAdapterImpl.loadAnswers";
        Map<Integer, List<MathAnswer>> answersByQuestionId = new HashMap<>();
        for (MathQuestion question : questions) {
            answersByQuestionId.put(question.getId(), question.getAnswers());
        }

        for (int from = 0; from < questions.size(); from += ANSWER_BATCH_SIZE) {
            List<MathQuestion> batch = questions.subList(from, Math.min(from + ANSWER_BATCH_SIZE, questions.size()));
            String sql = String.format(SQL_GET_ANSWERS_BY_QUESTION_IDS,
                    String.join(",", Collections.nCopies(batch.size(), "?")));
            PreparedStatement pstmt = null;
            ResultSet rs = null;
            try {
                pstmt = DBUtils.prepareStatement(con, sql);
                int index = 1;
                for (MathQuestion question : batch) {
                    pstmt.setInt(index++, question.getId());
                }
                rs = pstmt.executeQuery();
                while (rs.next()) {
                    MathAnswer answer = new MathAnswer();
                    answer.setId(rs.getInt("ID"));
                    answer.setQuestionCode(rs.getString("QUESTION_CODE"));
                    answer.setAnswerCode(rs.getString("ANSWER_CODE"));
                    answer.setAnswerText(rs.getString("ANSWER_TEXT"));
                    answer.setIsCorrect(rs.getString("IS_CORRECT"));
                    answersByQuestionId.get(rs.getInt("QUESTION_ID")).add(answer);
                }
            } finally {
                DBUtils.closeAll(thisMethod, null, pstmt, rs);
            }
        }
    }
}
