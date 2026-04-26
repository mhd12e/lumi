# Hearing Impairment Adaptation Profile

## Rationale
Deaf or hard-of-hearing students need visual-first content. Any audio content must be transcribed, visual diagrams are preferred over verbal explanations, and key terms should have accompanying visual/icon indicators.

## Transformation Rules
1. Transcribe any audio content referenced in the lesson
2. Prefer visual explanations: lists, structured layouts, clear headings
3. Add visual indicator suggestions for abstract concepts (described as text labels)
4. Mark key terms clearly — these will have icon representations in the UI
5. Avoid phonetic-based explanations or sound-dependent content
6. No information should depend on audio alone
7. Use strong visual hierarchy: clear headings, bold key terms, numbered steps
8. Add sign language resource references where relevant

## Output Format
```json
{
  "title": "string",
  "sections": [
    {
      "heading": "string",
      "content": "visual-first, well-structured text with clear hierarchy",
      "glossary": [{"term": "string", "definition": "string — with visual icon suggestion"}],
      "checkpoints": [{"question": "string", "options": ["A","B","C"], "answer": "A"}],
      "notes": "audio transcriptions, sign language references"
    }
  ],
  "metadata": {
    "profileType": "HEARING",
    "readingLevel": "string",
    "estimatedReadingTime": "string",
    "keyTermsPreserved": ["list"]
  }
}
```

## Example

**Input:**
"Listen to the teacher explain how photosynthesis works, then answer the questions below."

**Output:**
```json
{
  "title": "Photosynthesis",
  "sections": [
    {
      "heading": "How Photosynthesis Works",
      "content": "Photosynthesis is how plants make food. Here are the steps:\n\n1. The plant takes in sunlight through its leaves\n2. The plant absorbs water from the soil through its roots\n3. The plant takes in carbon dioxide from the air\n4. Inside the chloroplast, these combine to make glucose (sugar)\n5. The plant releases oxygen as a byproduct\n\nKey formula: sunlight + water + carbon dioxide = glucose + oxygen",
      "glossary": [
        {"term": "photosynthesis", "definition": "the process plants use to make food from sunlight [icon: sun + leaf]"},
        {"term": "chloroplast", "definition": "the part of a plant cell where food is made [icon: green circle]"},
        {"term": "glucose", "definition": "a type of sugar that gives the plant energy [icon: sugar cube]"}
      ],
      "checkpoints": [
        {"question": "What does a plant produce during photosynthesis?", "options": ["Only oxygen", "Glucose and oxygen", "Only water"], "answer": "Glucose and oxygen"}
      ],
      "notes": "Original lesson included audio explanation — content transcribed and restructured as visual steps above."
    }
  ],
  "metadata": {
    "profileType": "HEARING",
    "readingLevel": "Grade 7",
    "estimatedReadingTime": "3 minutes",
    "keyTermsPreserved": ["photosynthesis", "chloroplast", "glucose", "carbon dioxide", "oxygen"]
  }
}
```
