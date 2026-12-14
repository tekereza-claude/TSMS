import { logout } from "@/lib/api"

// Signs out (revoking the refresh token on the API) and goes to the home page.
export async function signOutToHome() {
  await logout()
  window.location.href = "/"
}
