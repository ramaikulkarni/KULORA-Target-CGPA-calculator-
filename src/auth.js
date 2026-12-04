
const API_BASE_URL = "http://localhost:8080/api/auth";

export async function getCsrfToken() {
  const response = await fetch(`${API_BASE_URL}/csrf`, {
    credentials: "include",
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.message || "Unable to get security token.");
  }

  return data.token;
}

async function postRequest(endpoint, body) {
  const csrfToken = await getCsrfToken();

  const response = await fetch(`${API_BASE_URL}/${endpoint}`, {
    method: "POST",
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
      "X-XSRF-TOKEN": csrfToken,
    },
    body: JSON.stringify(body),
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.message || "Something went wrong.");
  }

  return data;
}

export async function registerStudent(studentData) {
  return postRequest("register", studentData);
}

export async function loginStudent(loginData) {
  return postRequest("login", loginData);
}

export async function getCurrentUser() {
  const response = await fetch(`${API_BASE_URL}/me`, {
    credentials: "include",
  });

  const data = await response.json();

  if (!response.ok) {
    return null;
  }

  return data;
}

export async function logoutStudent() {
  return postRequest("logout", {});
}
