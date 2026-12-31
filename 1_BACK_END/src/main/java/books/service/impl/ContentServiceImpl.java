package books.service.impl;

import books.dao.interfaces.ContentAdapter;
import books.dao.interfaces.WordAdapter;
import books.dto.ContentDTO;
import books.entity.Content;
import books.request.InsertContentRequest;
import books.service.interfaces.ContentService;
import org.modelmapper.ModelMapper;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;

import java.util.*;
import java.util.stream.Collectors;

@Service
public class ContentServiceImpl implements ContentService {
    private ContentAdapter contentAdapter;
    private WordAdapter wordAdapter;
    private ModelMapper modelMapper;

    @Autowired
    public ContentServiceImpl(ContentAdapter contentAdapter, WordAdapter wordAdapter, ModelMapper modelMapper) {
        this.contentAdapter = contentAdapter;
        this.wordAdapter = wordAdapter;
        this.modelMapper = modelMapper;
    }

    @Override
    public List<ContentDTO> getContentByVolumeSlug(String volumeSlug) throws Exception {
        List<Content> contents = contentAdapter.getContentByVolumeSlug(volumeSlug);
        List<ContentDTO> contentDTOS = contents.stream()
                .map(content -> {
                    ContentDTO dto = modelMapper.map(content, ContentDTO.class);
                    dto.setIsLanguageApproved(content.getIsLanguageApproved());
                    dto.setIsReviewCompleted(content.getIsReviewCompleted());
                    return dto;
                })
                .collect(Collectors.toList());

        return contentDTOS;
    }

    @Override
    public Map<String, Object> getContents(String eng, String vi, String page, String size, String reviewStatus) throws Exception {
        Map<String, Object> result = contentAdapter.getContents(eng, vi, page, size, reviewStatus);
        List<Content> contents = (List<Content>) result.get("CONTENTS");
        List<ContentDTO> contentDTOS = contents.stream()
                .map(content -> {
                    ContentDTO dto = modelMapper.map(content, ContentDTO.class);
                    dto.setIsLanguageApproved(content.getIsLanguageApproved());
                    dto.setIsReviewCompleted(content.getIsReviewCompleted());
                    return dto;
                })
                .collect(Collectors.toList());

        result.put("CONTENTS", contentDTOS);
        return result;
    }

    @Override
    public boolean updateContent(Long id, String eng, String vi, String startTime, String endTime) throws Exception {
        return contentAdapter.updateContent(id, eng, vi, startTime, endTime);
    }

    @Override
    public boolean insertContentAfter(InsertContentRequest request) throws Exception {
        return contentAdapter.insertContentAfter(request);
    }

    @Override
    public Map<String, List<String>> getMissingWords(List<ContentDTO> contents) throws Exception {
        Map<String, List<String>> result = new HashMap<>();
        
        // Collect all unique words from all contents
        Set<String> allWords = new HashSet<>();
        for (ContentDTO content : contents) {
            if (content.getEng() != null) {
                String[] words = content.getEng().split("\\s+");
                for (String word : words) {
                    String cleanWord = word.replaceAll("[.,?!\";]", "").toLowerCase();
                    if (!cleanWord.isEmpty()) {
                        allWords.add(cleanWord);
                    }
                }
            }
        }
        
        // Check which words exist in dictionary (words table)
        Set<String> wordsInDictionary = findDictionaryWords(allWords);

        // Check which words exist in MISSING_WORDS table (words to skip highlighting)
        Set<String> wordsInMissingWordsTable = findSkippedWords(allWords);

        // For each content, find words NOT in dictionary AND NOT in MISSING_WORDS table
        for (ContentDTO content : contents) {
            List<String> missingWords = new ArrayList<>();
            if (content.getEng() != null) {
                String[] words = content.getEng().split("\\s+");
                for (String word : words) {
                    String cleanWord = word.replaceAll("[.,?!\";]", "").toLowerCase();
                    // Highlight if: NOT in dictionary AND NOT in MISSING_WORDS table
                    if (!cleanWord.isEmpty() && !wordsInDictionary.contains(cleanWord) && !wordsInMissingWordsTable.contains(cleanWord)) {
                        missingWords.add(cleanWord);
                    }
                }
            }
            result.put(String.valueOf(content.getId()), missingWords);
        }
        
        return result;
    }

    private Set<String> findDictionaryWords(Set<String> allWords) {
        try {
            return wordAdapter.findDictionaryWords(allWords);
        } catch (Exception batchError) {
            // Look up one by one so that a single bad word does not affect the others
            Set<String> found = new HashSet<>();
            for (String word : allWords) {
                try {
                    if (!wordAdapter.getEngWords(word).isEmpty()) {
                        found.add(word);
                    }
                } catch (Exception e) {
                    // If check fails, assume word is not in dictionary
                }
            }
            return found;
        }
    }

    private Set<String> findSkippedWords(Set<String> allWords) {
        try {
            return wordAdapter.findMissingWords(allWords);
        } catch (Exception batchError) {
            Set<String> found = new HashSet<>();
            for (String word : allWords) {
                try {
                    if (wordAdapter.isInMissingWords(word)) {
                        found.add(word);
                    }
                } catch (Exception e) {
                    // Ignore this word, same as if it is not in the table
                }
            }
            return found;
        }
    }
}
