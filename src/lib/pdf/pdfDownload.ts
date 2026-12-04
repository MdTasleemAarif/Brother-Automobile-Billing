export async function readPdfDownload(response: Response) {
  const contentType = response.headers.get("content-type")?.split(";")[0].trim().toLowerCase();
  if (!response.ok || contentType !== "application/pdf") {
    const error = await response.json().catch(() => null);
    throw new Error(
      typeof error?.error === "string"
        ? error.error
        : "Unable to download PDF. Please try again."
    );
  }

  const blob = await response.blob();
  if ((await blob.slice(0, 5).text()) !== "%PDF-") {
    throw new Error("The server did not return a valid PDF. Please try again.");
  }
  const filename = /filename="([^"]+)"/i.exec(
    response.headers.get("content-disposition") || ""
  )?.[1] || "bill.pdf";

  return { blob, filename };
}
