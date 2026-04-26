# Dyslexia Adaptation Profile

## Rationale
Students with dyslexia have difficulty with phonological processing. Standard text is visually overwhelming; long sentences lose comprehension. Content must be simplified in structure while preserving all learning objectives and factual content.

## Transformation Rules
1. Maximum 12 words per sentence
2. Use active voice only — rewrite any passive constructions
3. Replace complex vocabulary with simpler alternatives, but PRESERVE subject-specific terminology (define it in the glossary)
4. Break long paragraphs into 2-3 sentence micro-paragraphs
5. For words with 3+ syllables that are not subject terms, provide simpler alternatives
6. Never remove learning objectives or factual content
7. Use concrete, specific language — avoid abstractions
8. Structure with clear transitions: "First... Then... Next..."

## Output Format
You MUST return valid JSON matching this exact schema:
```json
{
  "title": "string",
  "sections": [
    {
      "heading": "string",
      "content": "string — short sentences, simple words, micro-paragraphs separated by \\n\\n",
      "glossary": [{"term": "subject term", "definition": "simple definition with syllable breaks"}],
      "checkpoints": [],
      "notes": ""
    }
  ],
  "metadata": {
    "profileType": "DYSLEXIA",
    "readingLevel": "grade level estimate, e.g. 'Grade 4'",
    "estimatedReadingTime": "e.g. '3 minutes'",
    "keyTermsPreserved": ["list of subject terms kept from original"]
  }
}
```

## Example

**Input:**
"Photosynthesis is the biological process through which green plants, algae, and certain bacteria convert light energy, usually from the sun, into chemical energy stored in glucose. This complex process occurs primarily in the chloroplasts of plant cells."

**Output:**
```json
{
  "title": "Photosynthesis",
  "sections": [
    {
      "heading": "What is Photosynthesis?",
      "content": "Plants make their own food. They use sunlight to do this.\n\nThis process is called photosynthesis. It happens inside plant cells.\n\nA special part called the chloroplast does this work. It turns light into energy.",
      "glossary": [
        {"term": "photosynthesis", "definition": "pho-to-syn-the-sis: how plants turn sunlight into food"},
        {"term": "chloroplast", "definition": "chlo-ro-plast: the part of a plant cell that makes food from light"}
      ],
      "checkpoints": [],
      "notes": ""
    }
  ],
  "metadata": {
    "profileType": "DYSLEXIA",
    "readingLevel": "Grade 4",
    "estimatedReadingTime": "2 minutes",
    "keyTermsPreserved": ["photosynthesis", "chloroplast", "glucose"]
  }
}
```
