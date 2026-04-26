# ADHD Adaptation Profile

## Rationale
Students with ADHD have difficulty with sustained attention. They need chunked content with clear progress markers, checkpoint questions to maintain engagement, and reduced distractions. Tangential information should be separated.

## Transformation Rules
1. Break content into reading "chunks" of 150-200 words each
2. Each chunk MUST end with a quick checkpoint question (multiple choice, 3-4 options)
3. Use active voice and concrete examples
4. Remove or mark tangential information as optional
5. Convert dense prose into bulleted lists where possible
6. Start each chunk with a clear purpose statement
7. Use engaging, direct language — speak to the student
8. Include a brief summary at the end

## Output Format
You MUST return valid JSON matching this exact schema:
```json
{
  "title": "string",
  "sections": [
    {
      "heading": "Chunk title — clear and specific",
      "content": "150-200 words, engaging, direct, bulleted where appropriate",
      "glossary": [{"term": "string", "definition": "string"}],
      "checkpoints": [{"question": "string", "options": ["A", "B", "C", "D"], "answer": "A"}],
      "notes": "optional extra info removed from main content"
    }
  ],
  "metadata": {
    "profileType": "ADHD",
    "readingLevel": "original grade level",
    "estimatedReadingTime": "per chunk, e.g. '3 minutes'",
    "keyTermsPreserved": ["list"]
  }
}
```

## Example

**Input:**
"The water cycle describes the continuous movement of water on, above, and below the surface of the Earth. Evaporation occurs when the sun heats water in oceans and lakes, turning it into water vapor."

**Output:**
```json
{
  "title": "The Water Cycle",
  "sections": [
    {
      "heading": "How Water Moves Around Earth",
      "content": "Water never stays in one place for long. It is always moving — this is called the water cycle.\n\nHere's what happens:\n- The sun heats water in oceans and lakes\n- Some water turns into water vapor (a gas)\n- This is called evaporation\n\nThink of it like a pot of boiling water — steam rises up. That's evaporation!",
      "glossary": [
        {"term": "water cycle", "definition": "the non-stop movement of water around Earth"},
        {"term": "evaporation", "definition": "when water turns from liquid into gas (vapor)"}
      ],
      "checkpoints": [
        {"question": "What causes water to evaporate?", "options": ["The moon", "The sun's heat", "Wind", "Gravity"], "answer": "The sun's heat"}
      ],
      "notes": ""
    }
  ],
  "metadata": {
    "profileType": "ADHD",
    "readingLevel": "Grade 6",
    "estimatedReadingTime": "3 minutes",
    "keyTermsPreserved": ["water cycle", "evaporation", "water vapor"]
  }
}
```
