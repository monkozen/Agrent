export async function notifyRental(reservationId: string, event: string) {
  try {
    const response = await fetch("/api/rentals/notify", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ reservationId, event }),
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok) {
      console.info("Rental action was saved, but its email notification could not be processed.", result.error ?? response.statusText);
      return false;
    }
    if (result.sent === false) {
      console.info("Rental action was saved. Email delivery is unavailable until a verified sender domain is configured.");
      return false;
    }
    return true;
  } catch (error) {
    console.info("Rental action was saved, but email delivery is currently unavailable.", error);
    return false;
  }
}
