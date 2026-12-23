//package books.component;
//
//import ch.qos.logback.classic.Level;
//import ch.qos.logback.classic.Logger;
//import com.anthropic.client.AnthropicClient;
//import com.anthropic.client.okhttp.AnthropicOkHttpClient;
//import com.anthropic.models.beta.AnthropicBeta;
//import com.anthropic.models.beta.messages.*;
//import org.slf4j.LoggerFactory;
//
//import java.util.HashMap;
//import java.util.List;
//import java.util.Map;
//
///**
// * Gọi Claude API để dịch các câu tiếng Anh sang tiếng Việt.
// * Thông tin đăng nhập lấy từ biến môi trường ANTHROPIC_API_KEY (không ghi trong code).
// */
//public class ClaudeTranslator implements AutoCloseable {
//
//    private static final String MODEL = "claude-opus-5-6";
//
//    private static final String SYSTEM_PROMPT =
//            "Bạn là một phiên dịch viên Anh - Việt chuyên nghiệp, dịch tài liệu học tiếng Anh. "
//            + "Hãy dịch thật tự nhiên nhưng vẫn đúng ý nghĩa. "
//            + "Người dùng gửi các câu được đánh số, lấy liên tiếp từ phụ đề của một bài, "
//            + "nên hãy dùng các câu xung quanh làm ngữ cảnh để chọn từ và đại từ xưng hô cho nhất quán. "
//            + "Một số dòng là câu bị ngắt dở: chỉ dịch phần có trong dòng đó, không gộp hay chuyển ý sang dòng khác. "
//            + "Trả về đúng một bản dịch cho mỗi số thứ tự, chỉ gồm lời dịch, không chú thích.";
//
//    static {
//        // Ẩn log DEBUG của thư viện sinh JSON schema khi chạy bằng hàm main
//        ((Logger) LoggerFactory.getLogger("com.github.victools")).setLevel(Level.INFO);
//    }
//
//    public static class Translation {
//        public int id;
//        public String vi;
//    }
//
//    public static class Translations {
//        public List<Translation> translations;
//    }
//
//    private final AnthropicClient client = AnthropicOkHttpClient.fromEnv();
//
//    /**
//     * Dịch một nhóm câu.
//     *
//     * @return bản dịch theo vị trí (0-based) trong danh sách đầu vào; câu nào Claude bỏ sót thì không có trong map.
//     */
//    public Map<Integer, String> translate(List<String> sentences) {
//        StringBuilder input = new StringBuilder();
//        for (int i = 0; i < sentences.size(); i++) {
//            input.append(i + 1).append(". ").append(sentences.get(i)).append('\n');
//        }
//
//        StructuredMessageCreateParams<Translations> params = MessageCreateParams.builder()
//                .model(MODEL)
//                .maxTokens(16000L)
//                .system(SYSTEM_PROMPT)
//                .addUserMessage(input.toString())
//                .outputConfig(BetaOutputConfig.builder().effort(BetaOutputConfig.Effort.MEDIUM).build())
//                .outputConfig(Translations.class)
//                // Nếu bộ lọc an toàn từ chối, API tự chuyển sang model dự phòng
//                .addBeta(AnthropicBeta.SERVER_SIDE_FALLBACK_2026_07_01)
//                .fallbacksDefault()
//                .build();
//
//        StructuredMessage<Translations> response = client.beta().messages().create(params);
//
//        // Chỉ đọc kết quả khi trả lời đầy đủ (không bị cắt, từ chối hoặc sai định dạng)
//        if (!response.stopReason().map(BetaStopReason.END_TURN::equals).orElse(false)) {
//            throw new IllegalStateException("Claude stopped with reason: "
//                    + response.stopReason().map(Object::toString).orElse("unknown"));
//        }
//
//        Translations result = response.content().stream()
//                .flatMap(block -> block.text().stream())
//                .findFirst()
//                .orElseThrow(() -> new IllegalStateException("Claude returned no content"))
//                .text();
//
//        Map<Integer, String> byIndex = new HashMap<>();
//        for (Translation t : result.translations) {
//            if (t.id >= 1 && t.id <= sentences.size() && t.vi != null && !t.vi.trim().isEmpty()) {
//                byIndex.put(t.id - 1, t.vi.trim());
//            }
//        }
//        return byIndex;
//    }
//
//    @Override
//    public void close() {
//        client.close();
//    }
//}
