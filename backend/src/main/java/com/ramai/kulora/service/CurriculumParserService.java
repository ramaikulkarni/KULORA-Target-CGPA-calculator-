package com.ramai.kulora.service;

import org.springframework.stereotype.Service;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

@Service
public class CurriculumParserService {

    private static final Pattern CODE_PATTERN =
        Pattern.compile("(?i)Course\\s*Code\\s+([A-Z]{2,}[A-Z0-9-]*\\d[A-Z0-9-]*)");

    private static final Pattern TITLE_PATTERN =
        Pattern.compile("(?is)Course\\s*Title\\s+(.*?)\\s+Teaching\\s*Scheme");

    private static final Pattern CREDITS_PATTERN =
        Pattern.compile("(?is)Credits\\s+([0-9.]+(?:\\s+[-–—]?\\s*[0-9.]+)*)\\s+Assessment\\s*Schema");

    private static final Pattern NUMBER_PATTERN =
        Pattern.compile("[0-9]+(?:\\.[0-9]+)?");

    public List<Map<String, Object>> parseSubjects(String extractedText) {

        List<Map<String, Object>> candidates = new ArrayList<>();

        if (extractedText == null || extractedText.isBlank()) {
            return candidates;
        }

        String normalized = extractedText
            .replace('\u00A0', ' ')
            .replaceAll("[\\t\\r\\n]+", " ")
            .replaceAll("\\s+", " ")
            .trim();

        String[] sections = normalized.split("(?i)(?=COURSE\\s+STRUCTURE)");

        Set<String> seenCodes = new LinkedHashSet<>();

        for (String section : sections) {

            Matcher codeMatcher = CODE_PATTERN.matcher(section);
            Matcher titleMatcher = TITLE_PATTERN.matcher(section);
            Matcher creditsMatcher = CREDITS_PATTERN.matcher(section);

            if (!codeMatcher.find() || !titleMatcher.find() || !creditsMatcher.find()) {
                continue;
            }

            String code = codeMatcher.group(1).trim();
            String name = cleanTitle(titleMatcher.group(1));

            Matcher numberMatcher = NUMBER_PATTERN.matcher(creditsMatcher.group(1));
            Double credits = null;

            while (numberMatcher.find()) {
                credits = Double.parseDouble(numberMatcher.group());
            }

            if (credits == null || !isValidCandidate(name, credits)) {
                continue;
            }

            String uniqueKey = code.toUpperCase();

            if (!seenCodes.add(uniqueKey)) {
                continue;
            }

            String subjectType = inferSubjectType(name, section);

            Map<String, Object> candidate = createCandidate(
                code,
                name,
                credits,
                section.substring(0, Math.min(section.length(), 500)),
                candidates.size() + 1,
                "HIGH"
            );

            candidate.put("subjectType", subjectType);
            candidate.put("assessmentPattern",
                "PRACTICAL".equals(subjectType) ? "LCA" : "THEORY");

            candidates.add(candidate);
        }

        // Fallback: try simple line-based extraction if structured parsing found nothing.
        if (candidates.isEmpty()) {
            parseSimpleLines(extractedText, candidates);
        }

        return candidates;
    }

    private String cleanTitle(String title) {

        return title
            .replaceAll("\\s+", " ")
            .replaceAll("(?i)\\s+Teaching\\s+Scheme.*$", "")
            .trim();
    }

    private String inferSubjectType(String name, String section) {

        String value = name == null ? "" : name.toLowerCase().trim();

        if (value.matches(".*\\b(lab|laboratory|practical)\\b.*")) {
            return "PRACTICAL";
        }

        return "THEORY";
    }

    private boolean isValidCandidate(String name, Double credits) {

        if (name == null || name.length() < 3) {
            return false;
        }

        if (credits <= 0 || credits > 30) {
            return false;
        }

        String lowerName = name.toLowerCase();

        return !lowerName.equals("total")
            && !lowerName.equals("grand total")
            && !lowerName.equals("teaching scheme")
            && !lowerName.equals("course contents");
    }

    private void parseSimpleLines(
            String extractedText,
            List<Map<String, Object>> candidates) {

        String[] lines = extractedText.split("\\R");

        Pattern simplePattern = Pattern.compile(
            "^\\s*([A-Z]{2,}[A-Z0-9-]*\\d[A-Z0-9-]*)\\s+(.+?)\\s+(\\d+(?:\\.\\d+)?)\\s*$",
            Pattern.CASE_INSENSITIVE
        );

        Set<String> seen = new LinkedHashSet<>();

        for (int i = 0; i < lines.length; i++) {

            Matcher matcher = simplePattern.matcher(lines[i].trim());

            if (!matcher.matches()) {
                continue;
            }

            String code = matcher.group(1).trim();
            String name = matcher.group(2).trim();
            Double credits = Double.parseDouble(matcher.group(3));

            if (!isValidCandidate(name, credits)
                    || !seen.add(code.toUpperCase())) {
                continue;
            }

            candidates.add(createCandidate(
                code, name, credits, lines[i].trim(), i + 1, "REVIEW"
            ));
        }
    }

    private Map<String, Object> createCandidate(
            String code,
            String name,
            Double credits,
            String sourceLine,
            int lineNumber,
            String confidence) {

        Map<String, Object> candidate = new LinkedHashMap<>();

        candidate.put("subjectCode", code);
        candidate.put("subjectName", name);
        candidate.put("credits", credits);
        candidate.put("sourceLine", sourceLine);
        candidate.put("lineNumber", lineNumber);
        candidate.put("confidence", confidence);
        candidate.put("confirmed", false);

        return candidate;
    }
}