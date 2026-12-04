
package com.ramai.kulora.service;

import com.ramai.kulora.dto.LoginRequest;
import com.ramai.kulora.dto.RegisterRequest;
import com.ramai.kulora.entity.Student;
import com.ramai.kulora.repository.StudentRepository;

import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class AuthService {

    private final StudentRepository studentRepository;
    private final PasswordEncoder passwordEncoder;

    public AuthService(
            StudentRepository studentRepository,
            PasswordEncoder passwordEncoder) {
        this.studentRepository = studentRepository;
        this.passwordEncoder = passwordEncoder;
    }

    @Transactional
    public Student register(RegisterRequest request) {

        String loginId = request.getLoginId().trim();

        if (studentRepository.existsByLoginId(loginId)) {
            throw new IllegalArgumentException("Login ID already exists");
        }

        String email = request.getEmail();

        if (email != null && !email.isBlank()) {
            email = email.trim().toLowerCase();

            if (studentRepository.existsByEmail(email)) {
                throw new IllegalArgumentException("Email already exists");
            }
        } else {
            email = null;
        }

        Student student = new Student();

        student.setFullName(request.getFullName().trim());
        student.setLoginId(loginId);
        student.setEmail(email);

        // Password is stored as a BCrypt hash, never as plain text.
        student.setPassword(passwordEncoder.encode(request.getPassword()));

        return studentRepository.save(student);
    }

    public Student login(LoginRequest request) {

        String loginId = request.getLoginId().trim();

        Student student = studentRepository.findByLoginId(loginId)
                .orElseThrow(() ->
                        new IllegalArgumentException("Invalid Login ID or Password"));

        if (!passwordEncoder.matches(
                request.getPassword(),
                student.getPassword())) {

            throw new IllegalArgumentException("Invalid Login ID or Password");
        }

        return student;
    }
}
