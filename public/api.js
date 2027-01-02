// Every backend call the page makes. S is the page state from app.js.
function request(url, body) {
  const headers = { "Content-Type": "application/json" };
  if (S.token) headers.Authorization = "Bearer " + S.token;
  
  const options = { method: body ? "POST" : "GET", headers };
  if (body) options.body = JSON.stringify(body);
  return fetch(url, options).then((res) =>
    res.json().then((data) => {
      if (res.ok) return data;
      const error = new Error(data.error || "Request failed");
      error.status = res.status;
      throw error;
    }),
  );
}

const API = {
  products: () => request("/api/products"),
  me: () => request("/api/auth"),
  login: () => {
    location.href = "/api/login";
  },
  loadBasket: () => request("/api/basket"),
  saveBasket: (items) => request("/api/basket", { items }),
};
