
package com.ramai.kulora.controller;

import com.ramai.kulora.dto.LoginRequest;
import com.ramai.kulora.dto.RegisterRequest;
import com.ramai.kulora.entity.Student;
import com.ramai.kulora.repository.StudentRepository;
import com.ramai.kulora.service.AuthService;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpSession;
import jakarta.validation.Valid;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.web.csrf.CsrfToken;
import org.springframework.web.bind.annotation.*;

import java.util.LinkedHashMap;
import java.util.Map;

@RestController
@RequestMapping("/api/auth")
public class AuthController {

    private final AuthService authService;
    private final StudentRepository studentRepository;

    public AuthController(
            AuthService authService,
            StudentRepository studentRepository) {
        this.authService = authService;
        this.studentRepository = studentRepository;
    }

    @GetMapping("/csrf")
    public Map<String, String> getCsrfToken(CsrfToken csrfToken) {
        return Map.of("token", csrfToken.getToken());
    }

    @PostMapping("/register")
    public ResponseEntity<?> register(
            @Valid @RequestBody RegisterRequest request,
            HttpServletRequest httpRequest) {

        try {
            Student student = authService.register(request);

            HttpSession session = httpRequest.getSession(true);
            session.setAttribute("studentId", student.getId());

            return ResponseEntity.status(HttpStatus.CREATED)
                    .body(createResponse("Registration successful", student));

        } catch (IllegalArgumentException exception) {
            return ResponseEntity.status(HttpStatus.CONFLICT)
                    .body(Map.of("message", exception.getMessage()));
        }
    }

    @PostMapping("/login")
    public ResponseEntity<?> login(
            @Valid @RequestBody LoginRequest request,
            HttpServletRequest httpRequest) {

        try {
            Student student = authService.login(request);

            HttpSession session = httpRequest.getSession(true);
            session.setAttribute("studentId", student.getId());

            return ResponseEntity.ok(
                    createResponse("Login successful", student)
            );

        } catch (IllegalArgumentException exception) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED)
                    .body(Map.of("message", exception.getMessage()));
        }
    }

    @GetMapping("/me")
    public ResponseEntity<?> currentUser(HttpServletRequest request) {

        HttpSession session = request.getSession(false);

        if (session == null || session.getAttribute("studentId") == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED)
                    .body(Map.of("message", "Please login first"));
        }

        Long studentId = (Long) session.getAttribute("studentId");

        return studentRepository.findById(studentId)
                .<ResponseEntity<?>>map(student ->
                        ResponseEntity.ok(
                                createResponse("User is logged in", student)
                        )
                )
                .orElseGet(() -> {
                    session.invalidate();
                    return ResponseEntity.status(HttpStatus.UNAUTHORIZED)
                            .body(Map.of("message", "Student account not found"));
                });
    }

    @PostMapping("/logout")
    public ResponseEntity<?> logout(HttpServletRequest request) {

        HttpSession session = request.getSession(false);

        if (session != null) {
            session.invalidate();
        }

        return ResponseEntity.ok(
                Map.of("message", "Logout successful")
        );
    }

    private Map<String, Object> createResponse(
            String message,
            Student student) {

        Map<String, Object> response = new LinkedHashMap<>();

        response.put("message", message);
        response.put("studentId", student.getId());
        response.put("fullName", student.getFullName());
        response.put("loginId", student.getLoginId());
        response.put("email", student.getEmail());
        response.put("role", student.getRole());

        return response;
    }
}
