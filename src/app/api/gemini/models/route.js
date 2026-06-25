export async function GET() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return Response.json({ error: 'No API key' }, { status: 400 });

  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1/models?key=${apiKey}`
  );
  const data = await res.json();

  if (!res.ok) return Response.json({ error: data }, { status: res.status });

  const generateContent = (data.models ?? [])
    .filter((m) => m.supportedGenerationMethods?.includes('generateContent'))
    .map((m) => m.name);

  return Response.json({ generateContent, all: data.models?.map((m) => m.name) });
}
