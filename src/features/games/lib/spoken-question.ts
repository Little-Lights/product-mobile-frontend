/** Full sentence Pip should say. A short `speak` cue is added after the prompt. */
export function spokenQuestionLine(question: { prompt: string; speak?: string }): string {
  const prompt = question.prompt.trim();
  const extra = question.speak?.trim() ?? '';
  if (!prompt) return extra;
  if (!extra || extra === prompt) return prompt;
  const promptLower = prompt.toLowerCase();
  const extraLower = extra.toLowerCase();
  if (promptLower.includes(extraLower)) return prompt;
  if (extraLower.includes(promptLower)) return extra;
  const extraWords = extra.replace(/[!?.,]/g, ' ').trim().split(/\s+/).filter(Boolean);
  if (extraWords.length >= 4) return extra;
  const joiner = /[?!.]$/.test(prompt) ? ' ' : '. ';
  return `${prompt}${joiner}${extra}`.replace(/\s+/g, ' ').trim();
}
