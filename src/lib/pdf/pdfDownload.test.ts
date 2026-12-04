import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { readPdfDownload } from "./pdfDownload.ts";

describe("PDF download responses", () => {
  it("keeps the filename supplied by the server", async () => {
    const body = "%PDF-1.3\nSample download";
    const response = new Response(body, {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": 'attachment; filename="Tax_Invoice_0017_AP04BV7560.pdf"',
      },
    });
    const download = await readPdfDownload(response);
    assert.equal(download.filename, "Tax_Invoice_0017_AP04BV7560.pdf");
    assert.equal(await download.blob.text(), body);
  });

  it("accepts a PDF media type with parameters", async () => {
    const download = await readPdfDownload(new Response("%PDF-1.3", {
      headers: { "Content-Type": "Application/PDF; charset=binary" },
    }));
    assert.equal(download.filename, "bill.pdf");
  });

  it("reports authentication failures instead of downloading JSON", async () => {
    await assert.rejects(readPdfDownload(new Response(JSON.stringify({ error: "Unauthorized" }), {
      status: 401, headers: { "Content-Type": "application/json" },
    })), /Unauthorized/);
  });

  it("rejects successful JSON and HTML responses", async () => {
    for (const [type, body] of [
      ["application/json", JSON.stringify({ error: "PDF generation failed" })],
      ["text/html", "<html>Login</html>"],
    ]) {
      await assert.rejects(readPdfDownload(new Response(body, {
        headers: { "Content-Type": type },
      })));
    }
  });

  it("rejects invalid data even when its headers claim it is a PDF", async () => {
    await assert.rejects(readPdfDownload(new Response('{"error":"invalid"}', {
      headers: { "Content-Type": "application/pdf" },
    })), /valid PDF/);
  });
});
