import React from "react";
import ReactDOM from "react-dom/client";
import { RouterProvider } from "@tanstack/react-router";
import { getRouter } from "./router";
import "./styles.css";

// After a deploy, an old tab can ask for a file that no longer exists. Reload
// once to pick up the new version (guarded so it can never loop).
window.addEventListener("vite:preloadError", (event) => {
  event.preventDefault();
  try {
    const last = Number(sessionStorage.getItem("safwah_chunk_reload") ?? 0);
    if (Date.now() - last > 30_000) {
      sessionStorage.setItem("safwah_chunk_reload", String(Date.now()));
      window.location.reload();
    }
  } catch {
    /* storage unavailable — leave the page as is */
  }
});

// A magic sign-in link from an approval email arrives as ?auth=<token>. Store
// it before React renders, so AuthProvider's own mount check picks it up and
// loads the user through the path it already uses — then strip it from the URL
// so the token doesn't sit in the address bar or travel when the link is
// shared or forwarded.
try {
  const params = new URLSearchParams(window.location.search);
  const auth = params.get("auth");
  if (auth) {
    window.localStorage.setItem("safwah_token", auth);
    // The cached user belongs to whoever was signed in before. Drop it so the
    // provider refetches, instead of briefly showing the previous person.
    window.localStorage.removeItem("safwah_user");
    params.delete("auth");
    const query = params.toString();
    window.history.replaceState(
      {},
      "",
      `${window.location.pathname}${query ? `?${query}` : ""}${window.location.hash}`,
    );
  }
} catch {
  /* storage unavailable — the link still opens, they just sign in manually */
}

const router = getRouter();
ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <RouterProvider router={router} />
  </React.StrictMode>,
);
