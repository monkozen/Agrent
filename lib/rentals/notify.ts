export async function notifyRental(
  reservationId: string,
  event: string
): Promise<boolean> {
  try {
    const response = await fetch(
      "/api/rentals/notify",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          reservationId,
          event,
        }),
      }
    );

    const result = await response
      .json()
      .catch(() => null);

    if (
      response.ok &&
      result?.sent === true
    ) {
      return true;
    }

    if (
      result?.reason === "already_attempted"
    ) {
      return false;
    }

    console.info(
      "Rental action saved. Email notification was not accepted."
    );

    return false;
  } catch {
    console.info(
      "Rental action saved. Email service is unavailable."
    );

    return false;
  }
}
