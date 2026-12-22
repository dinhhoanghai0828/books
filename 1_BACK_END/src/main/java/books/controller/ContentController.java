package books.controller;

import books.dto.ContentDTO;
import books.request.InsertContentRequest;
import books.request.UpdateContentRequest;
import books.response.BaseResponse;
import books.response.ContentResponse;
import books.response.PaginationResponse;
import books.service.interfaces.ContentService;
import org.apache.commons.lang3.StringUtils;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.data.repository.query.Param;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@CrossOrigin("*")
@RequestMapping("/content")
public class ContentController {
    private ContentService contentService;

    @Autowired
    public ContentController(ContentService contentService) {
        this.contentService = contentService;
    }

    @GetMapping("/{volume-slug}")
    public ResponseEntity<?> getVolumeByBookId(@PathVariable("volume-slug") String volumeSlug) {
        try {
            // Lấy dữ liệu từ service
            List<ContentDTO> contentDTOS = contentService.getContentByVolumeSlug(volumeSlug);
            ContentResponse response = new ContentResponse();
            response.setData(contentDTOS);
            // Trả về response với mã thành công (HTTP 200)
            return new ResponseEntity<>(response, HttpStatus.OK);
        } catch (Exception e) {
            return new ResponseEntity<>(HttpStatus.BAD_REQUEST);
        }
    }

    @GetMapping("/search")
    public ResponseEntity<?> getContent(@Param("eng") String eng, @Param("vi") String vi, @Param("page") String page, @Param("size") String size, @Param("reviewStatus") String reviewStatus) {
        try {
            // Lấy dữ liệu từ service
            Map<String, Object> contentDTOS = contentService.getContents(eng, vi, page, size, reviewStatus);
            PaginationResponse<ContentDTO> response = new PaginationResponse<>();
            // Lấy thông tin phân trang
            response.setTotalElements((Integer) contentDTOS.get("TOTAL_ELEMENTS"));
            response.setTotalPages((Integer) contentDTOS.get("TOTAL_PAGES"));
            response.setSize((Integer) contentDTOS.get("SIZE"));
            response.setPage((Integer) contentDTOS.get("PAGE"));
            // Lấy danh sách sách và gán vào "items"
            List<ContentDTO> contentDTOList = (List<ContentDTO>) contentDTOS.get("CONTENTS");
            response.setData(contentDTOList);
            // Trả về response với mã thành công (HTTP 200)
            return new ResponseEntity<>(response, HttpStatus.OK);
        } catch (Exception e) {
            e.printStackTrace();
            return new ResponseEntity<>(HttpStatus.BAD_REQUEST);
        }
    }

    @PutMapping("/update")
    public ResponseEntity<?> updateContent(@RequestBody UpdateContentRequest request) {
        try {
            boolean success = contentService.updateContent(
                    request.getId(), request.getEng(), request.getVi(),
                    request.getStartTime(), request.getEndTime()
            );
            if (success) {
                return new ResponseEntity<>(new BaseResponse("00", "success"), HttpStatus.OK);
            } else {
                return new ResponseEntity<>(new BaseResponse("99", "failed"), HttpStatus.OK);
            }
        } catch (Exception e) {
            return new ResponseEntity<>(new BaseResponse("99", "failed"), HttpStatus.OK);
        }
    }

    @PostMapping("/insert-after")
    public ResponseEntity<?> insertContentAfter(@RequestBody InsertContentRequest request) {
        try {
            if (request.getAfterId() == null || StringUtils.isBlank(request.getEng()) || StringUtils.isBlank(request.getVi())) {
                return new ResponseEntity<>(new BaseResponse("99", "failed"), HttpStatus.OK);
            }
            boolean success = contentService.insertContentAfter(request);
            return new ResponseEntity<>(success ? new BaseResponse("00", "success") : new BaseResponse("99", "failed"), HttpStatus.OK);
        } catch (Exception e) {
            return new ResponseEntity<>(new BaseResponse("99", "failed"), HttpStatus.OK);
        }
    }

    @PostMapping("/missing-words")
    public ResponseEntity<?> getMissingWords(@RequestBody List<ContentDTO> contents) {
        try {
            Map<String, List<String>> missingWordsMap = contentService.getMissingWords(contents);
            return new ResponseEntity<>(missingWordsMap, HttpStatus.OK);
        } catch (Exception e) {
            return new ResponseEntity<>(HttpStatus.BAD_REQUEST);
        }
    }
}
