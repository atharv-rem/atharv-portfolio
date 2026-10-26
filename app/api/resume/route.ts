import { cacheLife } from "next/cache";
import { readFile } from "node:fs/promises";
import path from "node:path";

const DOC_ID = process.env.RESUME_DOC_ID ?? "1trnGjdHQw7s2p4K17gDL4oNjH6hoss7jxn0GLgpIr5k";

async function fetchResume(): Promise<string> {
  "use cache";
  cacheLife({ stale: 300, revalidate: 3600, expire: 86400 });

  const res = await fetch(`https://docs.google.com/document/d/${DOC_ID}/export?format=pdf`);
  const type = res.headers.get("content-type") ?? "";
  if (!res.ok || !type.includes("application/pdf")) {
    throw new Error(`Resume export failed: ${res.status} ${type}`);
  }
  return Buffer.from(await res.arrayBuffer()).toString("base64");
}

export async function GET() {
  let pdf: Buffer;
  try {
    pdf = Buffer.from(await fetchResume(), "base64");
  } catch {
    pdf = await readFile(path.join(process.cwd(), "data", "resume-fallback.pdf"));
  }

  return new Response(new Uint8Array(pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": 'inline; filename="Atharv_Remeshan_Resume.pdf"',
    },
  });
}
