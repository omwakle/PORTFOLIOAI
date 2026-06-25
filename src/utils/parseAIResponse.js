/**
 * Parses an AI response that may contain embedded follow-up questions.
 *
 * Expected format at end of response:
 *   FOLLOW_UP_QUESTIONS: ["question 1", "question 2", "question 3"]
 *
 * Returns: { text: string, followUps: string[] }
 */
export function parseAIResponse(rawText) {
    if (!rawText) return { text: '', followUps: [] }
  
    const marker = 'FOLLOW_UP_QUESTIONS:'
    const markerIdx = rawText.lastIndexOf(marker)
  
    // No marker found — return as-is with empty follow-ups
    if (markerIdx === -1) {
      return { text: rawText.trim(), followUps: [] }
    }
  
    const text = rawText.substring(0, markerIdx).trim()
    const jsonStr = rawText.substring(markerIdx + marker.length).trim()
  
    let followUps = []
    try {
      const clean = jsonStr.replace(/```json|```/g, '').trim()
      const parsed = JSON.parse(clean)
      if (Array.isArray(parsed)) {
        followUps = parsed.slice(0, 3).map(q => String(q).trim()).filter(Boolean)
      }
    } catch {
      // If JSON parsing fails, try to extract manually
      const matches = jsonStr.match(/"([^"]+)"/g)
      if (matches) {
        followUps = matches.slice(0, 3).map(m => m.replace(/"/g, '').trim())
      }
    }
  
    return { text, followUps }
  }