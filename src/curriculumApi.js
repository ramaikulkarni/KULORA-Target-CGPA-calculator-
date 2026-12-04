import { getCsrfToken } from "./auth";

const API_BASE_URL = "http://localhost:8080/api/curriculum";

async function readResponse(response) {
  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(
      data.message || data.error || `Request failed (${response.status})`
    );
  }

  return data;
}

// Upload student's syllabus PDF.
export async function uploadCurriculumPdf(file) {
  if (!file) {
    throw new Error("Please select a PDF file.");
  }

  const csrfToken = await getCsrfToken();
  const formData = new FormData();

  formData.append("file", file);

  const response = await fetch(`${API_BASE_URL}/upload`, {
    method: "POST",
    credentials: "include",
    headers: {
      "X-XSRF-TOKEN": csrfToken,
    },
    body: formData,
  });

  return readResponse(response);
}

// Confirm reviewed curriculum.
export async function confirmCurriculum(curriculumData) {
  const csrfToken = await getCsrfToken();

  const response = await fetch(`${API_BASE_URL}/confirm`, {
    method: "POST",
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
      "X-XSRF-TOKEN": csrfToken,
    },
    body: JSON.stringify(curriculumData),
  });

  return readResponse(response);
}

// Get logged-in student's curriculums.
export async function getMyCurriculums() {
  const response = await fetch(`${API_BASE_URL}/my`, {
    method: "GET",
    credentials: "include",
  });

  return readResponse(response);
}

// Get one curriculum and its saved subject marks.
export async function getCurriculum(curriculumId) {
  const response = await fetch(`${API_BASE_URL}/${curriculumId}`, {
    method: "GET",
    credentials: "include",
  });

  return readResponse(response);
}

// Save subject marks for one curriculum.
export async function saveSubjectMarks(curriculumId, subjects) {
  if (!curriculumId) {
    throw new Error("Curriculum ID is required.");
  }

  if (!Array.isArray(subjects) || subjects.length === 0) {
    throw new Error("Please provide subject marks.");
  }

  const csrfToken = await getCsrfToken();

  const response = await fetch(
    `${API_BASE_URL}/${curriculumId}/marks`,
    {
      method: "PUT",
      credentials: "include",
      headers: {
        "Content-Type": "application/json",
        "X-XSRF-TOKEN": csrfToken,
      },
      body: JSON.stringify({ subjects }),
    }
  );

  return readResponse(response);
}

// Get previous semester records.
export async function getPreviousRecords(currentSemester) {
  const response = await fetch(
    `${API_BASE_URL}/previous-records/${currentSemester}`,
    {
      method: "GET",
      credentials: "include",
    }
  );

  return readResponse(response);
}

// Save previous semester SGPA.
export async function savePreviousSemesterSgpa(
  currentSemester,
  curriculumId,
  sgpa
) {
  const csrfToken = await getCsrfToken();

  const response = await fetch(
    `${API_BASE_URL}/previous-records/${currentSemester}/${curriculumId}/sgpa`,
    {
      method: "PUT",
      credentials: "include",
      headers: {
        "Content-Type": "application/json",
        "X-XSRF-TOKEN": csrfToken,
      },
      body: JSON.stringify({ sgpa: Number(sgpa) }),
    }
  );

  return readResponse(response);
}