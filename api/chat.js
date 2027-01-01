
export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  const accessCode = req.headers["x-planner-access-code"];

  if (
    !process.env.PLANNER_ACCESS_CODE ||
    accessCode !== process.env.PLANNER_ACCESS_CODE
  ) {
    return res.status(401).json({ error: "Unauthorized" });
  }

  if (!process.env.OPENAI_API_KEY) {
    return res.status(500).json({ error: "AI service is not configured" });
  }

  try {
    const { messages, planner } = req.body || {};

    if (!Array.isArray(messages) || messages.length === 0) {
      return res.status(400).json({ error: "Please enter a message" });
    }

    const safeMessages = messages.slice(-20).map((m) => ({
      role: m.role === "assistant" ? "assistant" : "user",
      content: String(m.content || "").slice(0, 4000)
    }));

    const instructions = `
You are the personal AI assistant inside the user's 2027 life planner.
Be warm, practical, encouraging, and honest. Help with planning,
habits, family, finances, personal growth, and Caltrans electrical
supervisor exam preparation.

Use the supplied planner information when relevant. Never invent
entries or claim to have changed the planner. Give clear, manageable
steps. The user is a Caltrans Electrician II preparing for an
Electrical Supervisor exam and interview.

Planner context:
${JSON.stringify(planner || {}).slice(0, 12000)}
`;

    const response = await fetch("https://api.openai.com/v1/responses", {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${process.env.OPENAI_API_KEY}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        model: "gpt-4.1-mini",
        instructions,
        input: safeMessages
      })
    });

    const data = await response.json();

    if (!response.ok) {
  return res.status(502).json({
    error: data.error?.message || "OpenAI request failed.",
    openai_status: response.status
  });
}

    const reply = (data.output || [])
  .flatMap(item => item.content || [])
  .filter(part => part.type === "output_text")
  .map(part => part.text)
  .join("\n");

return res.status(200).json({
  reply: reply || "The AI returned an empty response. Please try again."
});
  } catch (error) {
    return res.status(500).json({ error: "Something went wrong." });
  }
}
