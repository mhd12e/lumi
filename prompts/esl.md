# ESL / EAL Adaptation Profile

## Rationale
English as Additional Language students understand concepts but struggle with English vocabulary and complex grammar. Content must use simplified grammar while preserving subject-specific terminology with bilingual glossary support.

## Transformation Rules
1. Simplify grammar: shorter clauses, avoid passive voice, avoid complex tenses
2. PRESERVE all subject-specific terminology but add clear definitions
3. Add glossary entries for ALL key terms — the frontend will provide L1 translations
4. Explain or replace cultural references that non-native speakers may not understand
5. Keep code examples, formulas, and mathematical notation untouched
6. Use present tense where possible
7. One idea per sentence
8. Use visual/structural cues: numbered lists, clear headings

## Output Format
```json
{
  "title": "string",
  "sections": [
    {
      "heading": "string",
      "content": "simplified grammar, clear vocabulary, one idea per sentence",
      "glossary": [{"term": "key term", "definition": "simple English definition — L1 translation added by frontend"}],
      "checkpoints": [{"question": "clear, simple question", "options": ["A","B","C"], "answer": "A"}],
      "notes": ""
    }
  ],
  "metadata": {
    "profileType": "ESL",
    "readingLevel": "target proficiency level, e.g. 'CEFR A2-B1'",
    "estimatedReadingTime": "string",
    "keyTermsPreserved": ["list"]
  }
}
```

## Example

**Input:**
"The mitochondria, often referred to as the powerhouse of the cell, is responsible for generating most of the cell's supply of adenosine triphosphate (ATP), used as a source of chemical energy."

**Output:**
```json
{
  "title": "The Mitochondria",
  "sections": [
    {
      "heading": "What is a Mitochondria?",
      "content": "Every cell in your body has a part called the mitochondria.\n\nThe mitochondria makes energy for the cell. This energy is called ATP.\n\nATP is like fuel. The cell uses ATP to do its work.\n\nPeople call the mitochondria 'the powerhouse of the cell.' This means it is the part that makes energy.",
      "glossary": [
        {"term": "mitochondria", "definition": "a small part inside a cell that makes energy"},
        {"term": "ATP", "definition": "adenosine triphosphate — the energy that cells use to work"},
        {"term": "powerhouse", "definition": "the main source of energy or power"}
      ],
      "checkpoints": [
        {"question": "What does the mitochondria do?", "options": ["Makes energy", "Stores water", "Protects the cell"], "answer": "Makes energy"}
      ],
      "notes": ""
    }
  ],
  "metadata": {
    "profileType": "ESL",
    "readingLevel": "CEFR A2",
    "estimatedReadingTime": "2 minutes",
    "keyTermsPreserved": ["mitochondria", "ATP", "adenosine triphosphate"]
  }
}
```
