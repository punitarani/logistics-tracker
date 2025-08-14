import { FEDEX_CLIENT_ID, FEDEX_CLIENT_SECRET } from "@/env";

const serverUrl = "https://apis.fedex.com";

// Test OAuth by getting a token directly (bypass OAuth2 library)
async function testOAuth() {
  try {
    console.log("Testing FedEx OAuth...");

    // Create form data for the OAuth request
    const formData = new URLSearchParams();
    formData.append("grant_type", "client_credentials");
    formData.append("client_id", FEDEX_CLIENT_ID);
    formData.append("client_secret", FEDEX_CLIENT_SECRET);

    console.log("Request body:", formData.toString());

    const response = await fetch(`${serverUrl}/oauth/token`, {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: formData.toString(),
    });

    console.log("Response status:", response.status);
    console.log("Content-Type:", response.headers.get("content-type"));

    if (!response.ok) {
      const text = await response.text();
      throw new Error(
        `FedEx OAuth failed: ${response.status} ${response.statusText} - ${text}`,
      );
    }

    const token = await response.json();
    console.log("OAuth successful!");
    console.log("Token:", token);
  } catch (error) {
    console.error("OAuth failed:", error);
  }
}

testOAuth();
