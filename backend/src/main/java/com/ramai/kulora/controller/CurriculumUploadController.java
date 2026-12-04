package com.ramai.kulora.controller;

import com.ramai.kulora.service.PdfExtractionService;
import com.ramai.kulora.service.CurriculumParserService;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpSession;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.nio.charset.StandardCharsets;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/curriculum")
public class CurriculumUploadController {

    private static final long MAX_FILE_SIZE = 10 * 1024 * 1024;

    private final PdfExtractionService pdfExtractionService;
    private final CurriculumParserService curriculumParserService;

    public CurriculumUploadController(
            PdfExtractionService pdfExtractionService,
            CurriculumParserService curriculumParserService) {

        this.pdfExtractionService = pdfExtractionService;
        this.curriculumParserService = curriculumParserService;
    }

    @PostMapping(value = "/upload", consumes = "multipart/form-data")
    public ResponseEntity<?> uploadPdf(
            @RequestParam("file") MultipartFile file,
            HttpServletRequest request) {

        HttpSession session = request.getSession(false);

        if (session == null || session.getAttribute("studentId") == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED)
                    .body(Map.of("message", "Please login first."));
        }

        Long studentId = (Long) session.getAttribute("studentId");

        try {
            if (file == null || file.isEmpty()) {
                return ResponseEntity.badRequest()
                        .body(Map.of("message", "Please select a PDF file."));
            }

            if (file.getSize() > MAX_FILE_SIZE) {
                return ResponseEntity.badRequest()
                        .body(Map.of("message", "PDF size must not exceed 10 MB."));
            }

            byte[] bytes = file.getBytes();

            if (bytes.length < 5 ||
                    !new String(bytes, 0, 5, StandardCharsets.US_ASCII)
                            .equals("%PDF-")) {
                return ResponseEntity.badRequest()
                        .body(Map.of("message", "Invalid PDF file."));
            }

            String extractedText = pdfExtractionService.extractText(file);

            if (extractedText == null || extractedText.isBlank()) {
                return ResponseEntity.status(HttpStatus.UNPROCESSABLE_ENTITY)
                        .body(Map.of(
                                "message",
                                "No readable text found. This may be a scanned PDF. OCR support will be added later."
                        ));
            }

            System.out.println("\n========== PDF EXTRACTED TEXT START ==========");
            System.out.println(extractedText);
            System.out.println("========== PDF EXTRACTED TEXT END ==========\n");

            List<Map<String, Object>> subjects =
                    curriculumParserService.parseSubjects(extractedText);

            Map<String, Object> response = new LinkedHashMap<>();

            response.put("message", "PDF processed. Review the extracted subjects.");
            response.put("studentId", studentId);
            response.put("extractedText", extractedText);
            response.put("characterCount", extractedText.length());
            response.put("subjects", subjects);
            response.put("subjectCount", subjects.size());
            response.put("requiresReview", true);
            response.put("curriculumSaved", false);

            return ResponseEntity.ok(response);

        } catch (IllegalArgumentException exception) {
            return ResponseEntity.badRequest()
                    .body(Map.of("message", exception.getMessage()));

        } catch (Exception exception) {
            return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR)
                    .body(Map.of("message", "Unable to process this PDF."));
        }
    }
}
